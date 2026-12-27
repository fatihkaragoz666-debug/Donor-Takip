/* Donör Takip – T.C. Kimlik No (TK, 1.0.116): denetim, dosyadan okuma ve kişi dizini.
 * Bağışçının T.C. no’su Türkiye dosyalarındaki kimlik no sütunundan okunur: eşleşme tablosu (2026), Mihmandarlık çalışma kitabı, veri kaynağının
 * BAĞIŞÇI sayfası. Tablonun sütunlarına yazılmaz, yanında ayrı dizide durur (T.tc[satır]); kimlik sütununun kendisi eskisi gibi gizlidir (T.gz).
 * Bu yüzden Excel’e yazma, PostgreSQL, Power BI ve Türkiye istatistikleri onu görmez; yalnız kişi kartları, arama, kişi tanıma ve bölgenin
 * eşleşme kaydı (kurulum paketi: r.kb.tc) kullanır. Kurala uymayan değer alınmaz. */
(function (root) {
  'use strict';
  var DT = root.DT, TK = {};
  var S = function (v) { return v == null ? '' : String(v); };
  var duz = function (v) { return S(v).replace(/\s+/g, ''); };

  // 11 rakam, ilki 0 değil; 10. ve 11. rakam öncekilerden hesaplanır. Dönüş: sorun metni ('' = geçerli ya da boş)
  TK.sorun = function (v) {
    var t = duz(v);
    if (!t) return '';
    if (/\D/.test(t)) return 'T.C. Kimlik No yalnız rakamdan oluşur';
    if (t.length !== 11) return 'T.C. Kimlik No 11 rakam olmalı (' + t.length + ' yazıldı)';
    var d = t.split('').map(Number), tek = d[0] + d[2] + d[4] + d[6] + d[8], cift = d[1] + d[3] + d[5] + d[7];
    var on = ((tek * 7 - cift) % 10 + 10) % 10, onbir = (tek + cift + on) % 10;
    return d[0] === 0 || d[9] !== on || d[10] !== onbir ? 'T.C. Kimlik No hatalı: rakamları kontrol edin' : '';
  };
  // dosyadaki yazılış farkları: görünmeyen karakter, kesme işareti, nokta/çizgiyle ayrılmış rakamlar, “12345678901.0”, “1.2345678901E+10” (basamağı eksilmemişse)
  var GORUNMEZ = /[\s\u00ad\u200b-\u200f\u2028-\u202e\u2060\ufeff'’‘`´"]+/g;
  var sade = function (v) {
    var t = S(v).replace(GORUNMEZ, ''), m;
    if (/^\d{11}[.,]0+$/.test(t)) return t.slice(0, 11);
    if ((m = /^(\d)[.,](\d{9,10})e\+?10$/i.exec(t))) return m[1] + (m[2] + '0').slice(0, 10);
    return /^[\d.\-]+$/.test(t) ? t.replace(/[.\-]/g, '') : t;
  };
  /** geçerli numara (yalnız rakam) ya da '' */
  TK.oku = function (v) { var t = sade(v); return t && !TK.sorun(t) ? t : ''; };
  TK.maske = function (v) { var t = duz(v); return t ? '•••••••' + t.slice(-4) : ''; };
  /** bağışçının kimlik no sütunu mu (başlık): “T.C. Kimlik No (Bilgi İşlem)”, “BAĞIŞÇI KİMLİK NO”, “TCKN”, “TC No”; kurye, hasta, refakatçi, pasaport değil */
  TK.baslik = function (h) { return /^((ba[gğ][iı][sş][cç][iı]|don[oö]r)\s*)?((t\.?\s*c\.?\s*)?k[iı]ml[iı]k\s*(no|numaras)|t\.?\s*c\.?\s*(k\.?\s*n|no\b|numara|$))/.test(DT.fold(S(h)).trim()); };
  TK.sutun = function (H) { for (var c = 0; c < H.length; c++) if (H[c] && TK.baslik(H[c])) return c; return -1; };
  /** okunan satırın değeri T.tc’ye eklenir; dolu ama kurala uymayan değer T.tcHata’da sayılır */
  TK.ekle = function (T, v) { var t = TK.oku(v); T.tc.push(t); if (duz(v)) { T.tcDolu = (T.tcDolu || 0) + 1; if (!t) { T.tcHata = (T.tcHata || 0) + 1; if (/[*x•#]/i.test(S(v))) T.tcMaske = (T.tcMaske || 0) + 1; } } };
  /** okuma sonucu → { sutun: sütun var mı, n: satır, dolu, iyi, hatali, maskeli, bos } */
  TK.durum = function (T) {
    var L = (T && T.tc) || null, iyi = L ? L.filter(Boolean).length : 0, ht = (T && T.tcHata) || 0, n = (T && T.n) || 0;
    return { sutun: !!L, n: n, dolu: iyi + ht, iyi: iyi, hatali: ht, maskeli: (T && T.tcMaske) || 0, bos: Math.max(0, n - iyi - ht) };
  };
  /** sonuç cümlesi (numara yazılmaz) · neden okunmadığı da söylenir */
  TK.durumYazi = function (D, kim) {
    kim = kim || 'bağışçı'; var sy = function (x) { return DT.num ? DT.num(x) : String(x).replace(/\B(?=(\d{3})+$)/g, '.'); };
    if (!D || !D.sutun) return 'dosyada T.C. Kimlik No sütunu bulunamadı';
    if (!D.dolu) return 'T.C. Kimlik No sütunu var ama boş';
    if (!D.iyi) return D.maskeli > D.dolu / 2 ? 'numaralar dosyada gizlenmiş (yıldızlı) yazılmış; ' + sy(D.dolu) + ' değerin hiçbiri alınamadı' : sy(D.dolu) + ' değerin hiçbiri geçerli bir T.C. Kimlik No değil';
    return sy(D.iyi) + ' / ' + sy(D.n) + ' ' + kim + (D.hatali ? ' · ' + sy(D.hatali) + ' numara hatalı, alınmadı' : '') + (D.bos ? ' · ' + sy(D.bos) + ' boş' : '');
  };
  TK.al = function (T, i) { return (T && T.tc && T.tc[i]) || ''; };
  /** bağışçı numarasının anahtarı: ilk 12 rakam (Unit No, T00 barkod, donör no aynı kişide aynıdır) */
  TK.no = function (v) { var d = S(v).replace(/\D/g, ''); return d.length >= 12 ? d.slice(0, 12) : ''; };
  /** kaynaklar: [{ tc: [numara], no: (i) => bağışçı no, n }] → { tc: Map(no → T.C.), no: Map(T.C. → [no]) } · önce gelen kaynak geçerlidir */
  TK.dizin = function (kaynaklar) {
    var a = new Map(), b = new Map();
    kaynaklar.forEach(function (K) {
      if (!K || !K.tc) return;
      for (var i = 0; i < K.tc.length; i++) {
        var t = K.tc[i]; if (!t) continue;
        var no = TK.no(K.no(i)); if (!no) continue;
        if (!a.has(no)) a.set(no, t);
        var L = b.get(t); if (!L) b.set(t, [no]); else if (L.indexOf(no) < 0) L.push(no);
      }
    });
    return { tc: a, no: b };
  };
  /** aynı T.C. no’yu taşıyan kayıtlar aynı kişidir: K’daki her kaydın kişi anahtarını veren işlev (anahtar: numaradan gelen kişi anahtarı).
   *  Numarası boş ama T.C. no’su yazılı kayıt da kişisine bağlanır. T.C. no yoksa sonuç anahtar(r) ile aynıdır. */
  TK.kisiAnahtari = function (K, anahtar) {
    var ana = Object.create(null), var_ = false;
    var bul = function (k) { while (ana[k] && ana[k] !== k) k = ana[k]; return k; };
    (K || []).forEach(function (r) {
      var t = r && r.kb && r.kb.tc; if (!t) return;
      var k = anahtar(r) || '', tk = 't:' + t;
      if (!ana[tk]) { ana[tk] = k || tk; if (k && !ana[k]) ana[k] = k; var_ = true; if (!k) ana[tk] = tk; return; }
      if (!k) return;
      var x = bul(tk), y = bul(k); if (!ana[k]) ana[k] = k;
      if (x === y) return;
      if (/^t:/.test(x)) ana[x] = y; else ana[y] = x;
    });
    if (!var_) return anahtar;
    return function (r) { var k = anahtar(r), t = r && r.kb && r.kb.tc; return k ? bul(k) : t ? bul('t:' + t) : ''; };
  };
  /** cihazdaki kişi tablosunun boş numaraları dizinden dolar (numara yazılı olan değişmez) · dönüş: dolan sayı */
  TK.tamamla = function (T, no, tcMap) {
    if (!T || !tcMap || !tcMap.size) return 0;
    var L = T.tc || [], n = 0;
    for (var i = 0; i < T.n; i++) { if (L[i]) continue; L[i] = tcMap.get(TK.no(no(i))) || ''; if (L[i]) n++; }
    if (n) T.tc = L; return n;
  };
  /** yeniden alınan tabloda T.C. no yoksa (merkez veritabanından) cihazdaki dizinden numarayla taşınır · dönüş: taşınan sayı */
  TK.tasi = function (T, no, tcMap) {
    if (!T || T.tc || !tcMap || !tcMap.size) return 0;
    var n = 0, L = []; for (var i = 0; i < T.n; i++) { var t = tcMap.get(TK.no(no(i))) || ''; L.push(t); if (t) n++; }
    if (n) T.tc = L; return n;
  };

  root.TK = TK;
  if (typeof module !== 'undefined' && module.exports) module.exports = TK;
})(typeof window !== 'undefined' ? window : globalThis);
