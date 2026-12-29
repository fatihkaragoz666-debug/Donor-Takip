/* Tekrar toplama: aynı donörün 2., 3. … toplaması (1.0.128) · ayrıntı docs/toplama.md
 *
 * Bir donör kaydı bir toplama sürecidir; kişi donör numarasından tanınır (DT.kisiBagla). Aynı hastaya ikinci kez toplama ya da DLİ istenince
 * hasta kodu da donör numarası da aynıdır: yalnız kimliğe bakan eşleştirme yeni süreci eski kaydın güncellemesi sanır ve ilk toplamanın
 * üzerine yazar. Bu dosya gelen kaydın HANGİ SÜREÇ olduğunu tarih, yöntem, hasta ve sürecin durumuna bakarak bulur.
 *
 *   TPL.karar(D, f, today)   → gelen form (PDF) hangi süreç: var olanın güncellemesi mi, yeni toplama mı; nedeni ve seçenekleri
 *   TPL.eslestir(E, Y, ayri) → aynı anahtarlı kayıtları bire bir, önce tarihi tutanı eşler (Excel içe aktarma, bölge paketi, mutabakat)
 *   TPL.ayri(o, d)           → iki kayıt kesin olarak ayrı toplama mı (paket: ayrıysa eşlenmez, yeni süreç eklenir)
 * Hiçbiri kaydı değiştirmez. */
(function (root) {
  'use strict';
  var DT = root.DT, TPL = {}, S = function (v) { return v == null ? '' : String(v); }, isNum = function (v) { return typeof v === 'number' && isFinite(v); };

  TPL.YAKIN = 7;    // geçmiş toplama gününden en çok bu kadar gün sonrası: gün değişikliği sayılır (Türkiye verisinde iki toplama arası en az 8 gün)
  TPL.AYRI = 30;    // iki tabloda aynı sürecin tarihleri en çok bu kadar farklı yazılır; fazlası ayrı toplamadır

  /** toplamanın türü: 'per' | 'kem' | 'dli' | 'diger' | '' · eski kayıtta DLİ açıklamada yazar (yöntem periferik ya da boş) */
  TPL.tur = function (d) {
    var t = DT.yontemTur(d.yontem);
    return (t === '' || t === 'per') && /(^|[^a-zçğöşü])dli([^a-zçğöşü]|$)/.test(DT.fold(S(d.aciklama))) ? 'dli' : t;
  };
  TPL.TUR_AD = { per: 'periferik', kem: 'kemik iliği', dli: 'DLİ' };
  var dliFark = function (a, b) { var x = TPL.tur(a), y = TPL.tur(b); return !!x && !!y && (x === 'dli') !== (y === 'dli'); };

  /** gelen formdaki kişinin kayıtlı süreçleri, eskiden yeniye: donör numarası; numara iki yandan birinde yoksa hasta kodu (ad çelişmiyorsa) */
  TPL.kisi = function (D, f) {
    var no = DT.noAnahtar(f.dno), hk = DT.hkAnahtar(f.hk), ad = DT.adAnahtar(f.ad);
    var X = no ? D.filter(function (x) { return x.noK === no; }) : [];
    if (!X.length && hk) X = D.filter(function (x) { var a = DT.adAnahtar(x.d.ad); return DT.hkAnahtar(x.d.hk) === hk && (!no || !x.noK) && (!ad || !a || ad === a); });
    if (!X.length) return [];
    var k = {}; X.forEach(function (x) { if (x.kisiK) k[x.kisiK] = 1; });
    return D.filter(function (x) { return X.indexOf(x) >= 0 || (x.kisiK && k[x.kisiK]); }).sort(DT.kisiSirala);
  };

  /** kayıtlı bir süreç (y) gelen form (f) için: { puan, neden } · puan 0: ayrı süreç */
  TPL.tart = function (y, f, today) {
    var d = y.d, h1 = DT.hkAnahtar(d.hk), h2 = DT.hkAnahtar(f.hk), g = function (v) { return DT.fmt(v); };
    if (h1 && h2 && h1 !== h2) return { puan: 0, neden: 'başka hasta (' + S(d.hk).trim() + ')' };
    if (isNum(f.top) && d.top === f.top) return { puan: 100, neden: 'toplama tarihi aynı (' + g(f.top) + ')' };
    if (dliFark(d, f)) return { puan: 0, neden: 'yöntem farklı (' + (TPL.TUR_AD[TPL.tur(d)] || S(d.yontem)) + ')' };
    var skAyni = isNum(f.sk) && d.sk === f.sk;
    if (y.stopped) {
      if (y.ertele && !y.iptal && !y.red && !y.vazgec) return { puan: 60 + (skAyni ? 10 : 0), neden: 'süreç ertelenmişti' };
      return { puan: 0, neden: 'süreç durmuş' };
    }
    if (d.top == null || d.top >= today) return { puan: 80 + (skAyni ? 10 : 0), neden: d.top == null ? 'toplama tarihi henüz yoktu' : 'toplama henüz yapılmadı (' + g(d.top) + ')' };
    // toplama günü geçmiş
    if (!isNum(f.top)) return isNum(f.sk) && f.sk > d.top ? { puan: 0, neden: 'toplama yapıldı (' + g(d.top) + ')' } : { puan: 40, neden: 'formda toplama tarihi yok' };
    var fark = f.top - d.top;
    if (Math.abs(fark) <= TPL.YAKIN) return { puan: 50, neden: 'toplama günü ' + Math.abs(fark) + ' gün farklı (' + g(d.top) + ')' };
    return fark > 0 ? { puan: 0, neden: 'toplama yapıldı (' + g(d.top) + ')' } : { puan: 0, neden: 'daha sonraki toplama (' + g(d.top) + ')' };
  };
  /** D: DT.derive çıktısı · f: formdan okunan alanlar
   *  → { tur: 'kisiYok' | 'guncelle' | 'yeniSurec', hedef: x | null, neden, X: [x…], T: [{ x, puan, neden }…], sira: yeni süreç açılırsa kaçıncı toplama } */
  TPL.karar = function (D, f, today) {
    var X = TPL.kisi(D, f);
    if (!X.length) return { tur: 'kisiYok', hedef: null, neden: '', X: [], T: [], sira: 1 };
    var T = X.map(function (x) { var t = TPL.tart(x, f, today); return { x: x, puan: t.puan, neden: t.neden }; }), en = null;
    T.forEach(function (t) { if (t.puan > 0 && (!en || t.puan >= en.puan)) en = t; });   // eşitlikte sonraki süreç
    var son = T[T.length - 1];
    return { tur: en ? 'guncelle' : 'yeniSurec', hedef: en ? en.x : null, neden: (en || son).neden, X: X, T: T, sira: TPL.yeniSira(X, f.top) };
  };
  /** yeni süreç için kişi bilgileri: en son süreçten, orada boşsa önceki süreçlerden */
  TPL.KIMLIK = ['hk', 'dno', 'ad', 'tel', 'ikamet', 'hastane', 'bolge'];
  TPL.kimlik = function (X) {
    var f = {};
    TPL.KIMLIK.forEach(function (k) { for (var i = X.length - 1; i >= 0; i--) { var v = S(X[i].d[k]).trim(); if (v) { f[k] = v; return; } } });
    return f;
  };
  /** kişinin süreçlerine bir yenisi eklenirse kaçıncı toplama olur (duran süreç sayılmaz) */
  TPL.yeniSira = function (X, top) {
    return X.filter(function (x) { return !x.stopped && (!isNum(top) || x.d.top == null || x.d.top <= top); }).length + 1;
  };

  /* ---- iki tablodaki kayıtların eşlenmesi ---- */
  var gunFark = function (a, b) { return isNum(a) && isNum(b) ? Math.abs(a - b) : null; };
  /** iki kayıt kesin olarak ayrı toplama mı: talep tarihi (Türkiye verisi) bir aydan fazla farklı; ya da toplama (ve sağlık kontrolü) tarihleri
   *  bir aydan fazla farklı; ya da biri DLİ, öbürü değil ve toplama günleri tutmuyor. Bilgi eksikse “ayrı” denmez. */
  TPL.ayri = function (o, d) {
    var tl = gunFark(o.tr && o.tr.talep, d.tr && d.tr.talep), tp = gunFark(o.top, d.top), sk = gunFark(o.sk, d.sk);
    if (tl != null) return tl > TPL.AYRI + 1;
    if (tp == null) return false;
    if (tp <= TPL.YAKIN) return false;
    if (dliFark(o, d)) return true;
    return tp > TPL.AYRI && (sk == null || sk > TPL.AYRI);
  };
  var uzak = function (o, d) {
    var tp = gunFark(o.top, d.top), sk = gunFark(o.sk, d.sk), ayni = function (a, b) { return a === b || (a == null && b == null); };
    if (ayni(o.top, d.top) && ayni(o.sk, d.sk)) return 0;
    if (tp === 0) return 1;
    if (o.tr && d.tr && o.tr.talep != null && o.tr.talep === d.tr.talep) return 2;
    if (sk === 0) return 3;
    return 10 + Math.min(tp == null ? 5000 : tp, sk == null ? 5000 : sk) + (dliFark(o, d) ? 10000 : 0);
  };
  /** aynı anahtarlı kayıtlar (E: eski, Y: yeni) bire bir eşlenir: önce tarihi tutan, sonra tarihi en yakın olan; eşitlikte sıra korunur
   *  ayri: true ise kesin ayrı toplamalar eşlenmez · kos(eski, yeni): ek koşul · → [[eski, yeni]…] */
  TPL.eslestir = function (E, Y, ayri, kos) {
    var A = [], ke = {}, ky = {}, out = [];
    Y.forEach(function (d, j) { E.forEach(function (o, i) { if (!(ayri && TPL.ayri(o, d)) && (!kos || kos(o, d))) A.push([uzak(o, d), j, i]); }); });
    A.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1] || a[2] - b[2]; });
    A.forEach(function (a) { if (ky[a[1]] || ke[a[2]]) return; ky[a[1]] = 1; ke[a[2]] = 1; out.push([E[a[2]], Y[a[1]]]); });
    return out;
  };

  root.TPL = TPL;
  if (typeof module !== 'undefined' && module.exports) module.exports = TPL;
})(typeof window !== 'undefined' ? window : globalThis);
