/* Donör Takip – Koordinasyon · Mali İşler: SAP’den aktarma (SAP). Ayrıntı: docs/sap.md
 * İş yapışı: SAP’deki kök hücre giderleri Excel’e alınır (masraf yeri / hesap hareketleri listesi) ve GİDER tablosuna elle işlenirdi:
 * her satıra harcamanın türü (NOT: “213--bağışçı otobüs”), KİŞİ (bağışçı / personel), BAĞIŞÇI İSMİ, REFAKATÇİ ve KONAKLAMA GÜN SAYISI yazılır.
 * Bu modül: 1. listeyi okur ve ara toplamlarıyla sağlamasını yapar, 2. GİDER tablosuyla satır satır eşler (yalnız yeni olanlar kalır),
 * 3. yeni satırların alanlarını daha önce elle işlenmiş satırlardan öğrenerek önerir, 4. onaylananları KT kaydına çevirir.
 * SAP’ye hiçbir şey yazılmaz. Hesap ve masraf yeri kodları koda yazılmaz: eşlenmiş satırlardan ve (varsa) kurumun hesap kılavuzundan öğrenilir.
 */
(function (root) {
  'use strict';
  var DT = root.DT, SAP = { SURUM: 1 };
  var S = function (v) { return v == null ? '' : String(v); }, isNum = function (v) { return typeof v === 'number' && isFinite(v); }, r2 = function (v) { return Math.round(v * 100) / 100; };
  var kr = function (v) { return Math.round(v * 100); };   // kuruş: eşleme tam sayıyla
  var TR = { 'ı': 'i', 'İ': 'i', 'I': 'i', 'ş': 's', 'Ş': 's', 'ğ': 'g', 'Ğ': 'g', 'ü': 'u', 'Ü': 'u', 'ö': 'o', 'Ö': 'o', 'ç': 'c', 'Ç': 'c', 'â': 'a', 'Â': 'a', 'î': 'i', 'Î': 'i', 'û': 'u', 'Û': 'u' };
  /** sade yazım: küçük harf, Türkçe işaretsiz, harf ve rakam dışı boşluk */
  var sade = SAP.sade = function (s) { return S(s).replace(/[ıİIşŞğĞüÜöÖçÇâÂîÎûÛ]/g, function (c) { return TR[c]; }).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); };
  var bitisik = function (s) { return sade(s).replace(/ /g, ''); };
  var gunNo = function (v) {
    if (isNum(v)) return v > 20000 && v < 80000 ? Math.floor(v) : null;
    var m = /^\s*(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})/.exec(S(v)) || null, m2 = /^\s*(\d{4})-(\d{2})-(\d{2})/.exec(S(v));
    return m ? DT.serial(+m[3], +m[2], +m[1]) : m2 ? DT.serial(+m2[1], +m2[2], +m2[3]) : null;
  };
  var sayi = function (v) {   // SAP eksiyi sona yazabilir: 1.234,50-
    if (isNum(v)) return v;
    var t = S(v).replace(/\s|₺|TL|TRY/gi, ''), eksi = /-$/.test(t) || /^-/.test(t) || /^\(.*\)$/.test(t); t = t.replace(/[-()]/g, '');
    if (!t || !/\d/.test(t)) return null;
    if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, '');
    return /^\d+(\.\d+)?$/.test(t) ? (eksi ? -1 : 1) * +t : null;
  };
  SAP._ = { gunNo: gunNo, sayi: sayi };
  SAP.SURUM = 1;

  /* ================= 1. listeyi okuma ================= */
  // alan → olası başlıklar (sade yazım); aynı başlık iki kez geçerse (“Kâr merkezi: Uzun metin” ve “Kâr merkezi”) tam eşleşme aranır
  var ALAN = {
    bt: ['belge tarihi'], gt: ['giris tarihi', 'kayit tarihi', 'giris tarih'], kmAd: ['kar merkezi uzun metin', 'kar merkezi kisa metin', 'kar merkezi tanimi', 'kar merkezi adi'], myAd: ['masraf yeri kisa metin', 'masraf yeri uzun metin', 'masraf yeri tanimi', 'masraf yeri adi'],
    hs: ['ana hesap', 'hesap', 'maliyet unsuru', 'masraf cesidi', 'ana hesap hesabi'], hsAd: ['ana hesap uzun metin', 'ana hesap kisa metin', 'maliyet unsuru tanimi', 'masraf cesidi tanimi', 'hesap adi', 'hesap tanimi'],
    u: ['sirket kodu para birimi degeri', 'up cinsinden tutar', 'ulusal para birimi cinsinden tutar', 'tutar', 'kontrol kodu para birimi cinsinden deger', 'deger kkpb', 'rapor para birimi degeri', 'deger rpb'],
    b: ['belge basligi metni', 'belge baslik metni'], m: ['metin', 'kalem metni', 'tanim'], km: ['kar merkezi'], mm: ['mali merkez'], mk: ['mali kalem'], my: ['masraf yeri'], satici: ['satici hesabi ad 1', 'satici adi', 'satici hesabi ad'],
    ref: ['fatura referansi', 'belge numarasi', 'belge no', 'fi belge numarasi', 'referans belge no'], mik: ['miktar'], olcu: ['olcu birimi'], ters: ['ters kaydi yapildi'], tersB: ['ters kayit belgesi']
  };
  var ZOR = { bt: 'Belge tarihi', hs: 'Ana hesap', u: 'Tutar (Şirket kodu para birimi değeri)', my: 'Masraf yeri' };
  function basliklar(c) {
    var H = {}, C = {}; Object.keys(c).forEach(function (k) { if (typeof c[k] === 'string') { var g = sade(c[k]); if (g && !(g in H)) H[g] = +k; } });
    Object.keys(ALAN).forEach(function (a) { for (var i = 0; i < ALAN[a].length; i++) if (ALAN[a][i] in H) { C[a] = H[ALAN[a][i]]; break; } });
    return C;
  }
  /** çalışma kitabı SAP gider listesi mi (sayfa adı değil başlık satırı belirler) · Promise<{ sayfa, r, C } | null> */
  SAP.bul = function (wb) {
    var p = Promise.resolve(null);
    wb.sheetNames.slice(0, 12).forEach(function (n) {
      p = p.then(function (bulundu) {
        if (bulundu) return bulundu; var e = null;
        return wb.eachRow(n, { maxRow: 25, maxCol: 80 }, function (r, c) { var C = basliklar(c); if (Object.keys(ZOR).every(function (a) { return C[a]; })) { e = { sayfa: n, r: r, C: C }; return false; } }).then(function () { return e; });
      });
    });
    return p;
  };
  /** Promise<{ surum, dosya, zaman, sayfa, R: [satır], ara: [{ ad, u }], genel, bas, bit, gbas, gbit, denet: { ... } }>
   *  satır: { x (Excel satırı), bt, gt, bolge, fk (masraf yeri), fkAd, hs, hsAd, u, b, m, ref, mm, mk, satici, mik, olcu } */
  SAP.oku = function (wb, o) {
    o = o || {};
    return SAP.bul(wb).then(function (e) {
      if (!e) throw new Error('SAP gider listesi bulunamadı. Listede şu sütunlar olmalı: ' + Object.keys(ZOR).map(function (a) { return ZOR[a]; }).join(', ') + '.');
      var C = e.C, R = [], ara = [], tarihsiz = 0, tutarsiz = 0, sonuncu = 0;
      return wb.eachRow(e.sayfa, { minRow: e.r + 1, maxCol: 120 }, function (r, c) {
        var al = function (a) { return C[a] == null ? null : c[C[a]]; }, u = sayi(al('u')), bt = gunNo(al('bt')), hs = S(al('hs')).trim();
        if (!hs || !S(al('my')).trim()) {   // ara toplam, genel toplam, boş satır
          if (u != null) ara.push({ x: r, ad: S(al('kmAd') || al('myAd') || al('hsAd')).trim(), u: r2(u) });
          return;
        }
        if (u == null) { tutarsiz++; return; }
        if (bt == null) tarihsiz++;
        R.push({ x: r, bt: bt, gt: gunNo(al('gt')), bolge: S(al('kmAd') || al('km')).trim(), km: S(al('km')).trim(), fk: S(al('my')).trim(), fkAd: S(al('myAd')).trim(), hs: hs, hsAd: S(al('hsAd')).replace(/\s+/g, ' ').trim(), u: r2(u), b: S(al('b')).trim(), m: S(al('m')).replace(/\s+/g, ' ').trim(),
          ref: S(al('ref')).trim(), mm: S(al('mm')).trim(), mk: S(al('mk')).trim(), satici: S(al('satici')).trim(), mik: isNum(al('mik')) ? al('mik') : null, olcu: S(al('olcu')).trim() });
        sonuncu = r;
      }).then(function () {
        if (!R.length) throw new Error('SAP listesinde gider satırı yok');
        var D = { surum: SAP.SURUM, dosya: S(o.dosya), zaman: o.zaman || Date.now(), sayfa: e.sayfa, R: R, ara: ara, sonuncu: sonuncu, tarihsiz: tarihsiz, tutarsiz: tutarsiz };
        ['bt', 'gt'].forEach(function (a) { var L = R.map(function (r) { return r[a]; }).filter(isNum); D[a === 'bt' ? 'bas' : 'gbas'] = L.length ? L.reduce(function (x, y) { return x < y ? x : y; }) : null; D[a === 'bt' ? 'bit' : 'gbit'] = L.length ? L.reduce(function (x, y) { return x > y ? x : y; }) : null; });
        D.denet = SAP.saglama(D); return D;
      });
    });
  };
  /** SAP’nin kendi ara toplamları ve genel toplamı ile satırların toplamı · { toplam, genel, genelFark, grup, grupFark: [{ ad, dosya, satir }], tamam } */
  SAP.saglama = function (D) {
    var top = 0, G = {}, o = { toplam: 0, genel: null, genelFark: null, grup: 0, grupFark: [], tamam: null };
    D.R.forEach(function (r) { top += kr(r.u); var k = sade(r.bolge); G[k] = (G[k] || 0) + kr(r.u); }); o.toplam = top / 100;
    // genel toplam: adsız satırların en büyüğü (liste sonunda); öbür adsız satırlar (ör. kısmi toplam) sayılmaz
    D.ara.forEach(function (a) { var k = sade(a.ad); if (!k) { if (kr(a.u) === top) { o.genel = a.u; } else if (o.genel == null && a.x > D.sonuncu) o.genel = a.u; return; } if (k in G) { o.grup++; if (G[k] !== kr(a.u)) o.grupFark.push({ ad: a.ad, dosya: a.u, satir: G[k] / 100 }); } });
    if (o.genel != null) o.genelFark = r2(o.genel - o.toplam);
    o.tamam = o.grup || o.genel != null ? !o.grupFark.length && !o.genelFark : null;
    return o;
  };

  /* ================= 2. GİDER tablosuyla eşleme ================= */
  var hesapSon = function (hs) { var m = /(\d{3})\s*$/.exec(S(hs)); return m ? m[1] : ''; };   // hesabın son üç hanesi = NOT’un başındaki kod
  var kalemAd = function (r) { return S(r.hsAd).replace(/^\s*K[ÖO]K\s*H[ÜU]C(RE)?\.?\s*/i, '').trim(); };
  function bolgeNo(ad) { var G = root.GM; return G ? G.bolgeIdx(ad) : -1; }
  /** tablonun gider satırları: [{ i, b, kod, kalem, u (kuruş), t, f, kisi, isim, not, ref, gun }] (yalnız tutarı ve tarihi olanlar) */
  SAP.tabloSatir = function (T) {
    var K = root.KT, G = root.GM, L = [], bB = {}, i;
    for (i = 0; i < T.n; i++) {
      var a = function (k) { return K.alan(T, i, k); }, u = a('tutar'), t = gunNo(a('tarih')); if (!isNum(u) || t == null) continue;
      var bY = S(a('bolge')).trim(), n = S(a('not')).trim(), m = /^\s*(\d{3})/.exec(n); if (!(bY in bB)) bB[bY] = bolgeNo(bY);
      L.push({ i: i, b: bB[bY], bY: bY, kod: m ? m[1] : S(a('hkod')).trim(), kalem: S(a('kalem')).trim(), u: kr(u), t: t, f: G.fonkIdx(a('fonk')), fY: S(a('fonk')).trim(), kisi: S(a('kisi')).trim(), isim: S(a('isim')).replace(/\s+/g, ' ').trim(), not: n, ref: S(a('ref')).trim(), gun: isNum(a('gun')) ? a('gun') : null });
    }
    return L;
  };
  // masraf yerinin fonksiyonu: önce eşlenmiş satırlardan (çoğunluk), sonra kılavuzdan, sonra adından, en son kodun son iki hanesinden
  function fonkAd(ad) { var g = sade(ad); return /(kznm|kazn|kzn|yn|yon)$/.test(g) || /kazanim/.test(g) ? 0 : /(mihm|mih|mi)$/.test(g) || /mihmandar/.test(g) ? 1 : /(tasm|tas|ta)$/.test(g) || /tasima/.test(g) ? 2 : -1; }
  SAP.fonkAd = fonkAd;
  var enCok = function (o) { var L = Object.keys(o).sort(function (x, y) { return o[y] - o[x] || (x < y ? -1 : 1); }); return L.length ? L[0] : null; };

  /** D: SAP.oku sonucu · T: KT mali tablosu · o: { kilavuz }
   *  → { es: Map-benzeri dizi (SAP satırı → tablo satırı | null), yol: [neyle eşlendi], yeni: [SAP sıra no], atlanan: [], ters: [[…]], bol: [{ s: [..], t: [..] }], yalniz: [tablo satırı], kesim, sayi, tutar… } */
  SAP.esle = function (D, T, o) {
    o = o || {};
    var L = SAP.tabloSatir(T), R = D.R, n = R.length, es = new Array(n).fill(null), yol = new Array(n).fill(''), alindi = {}, bB = {}, i, KF = {}, kalemKod = {};
    L.forEach(function (z) { if (z.kod && z.kalem) { var k = bitisik(z.kalem); (kalemKod[k] = kalemKod[k] || {})[z.kod] = (kalemKod[k][z.kod] || 0) + 1; } });
    var B = R.map(function (r) { if (!(r.bolge in bB)) bB[r.bolge] = bolgeNo(r.bolge); return bB[r.bolge]; });
    var Kd = R.map(function (r) { return hesapSon(r.hs); }), kodT = function (z) { return z.kod || enCok(kalemKod[bitisik(z.kalem)] || {}) || ''; };
    function gec(ks, kt, ad, kos) {
      var A = new Map(), say = 0;
      L.forEach(function (z, q) { if (alindi[q]) return; var k = kt(z); if (k == null) return; var a = A.get(k); if (!a) A.set(k, a = []); a.push(q); });
      for (var j = 0; j < n; j++) {
        if (es[j] != null || (kos && !kos(j))) continue; var k = ks(R[j], j), a = k == null ? null : A.get(k); if (!a || !a.length) continue;
        var s = 0; if (a.length > 1) { var en = -1; for (var q = 0; q < a.length; q++) { var p = benzer(R[j], L[a[q]]); if (p > en) { en = p; s = q; } } }
        var t = a.splice(s, 1)[0]; es[j] = t; alindi[t] = 1; yol[j] = ad; say++;
      }
      return say;
    }
    // aynı anahtarda birden çok satır varsa bağışçı adı SAP metninde geçen satır seçilir
    var metinB = new Array(n); function benzer(r, z) { if (!z.isim) return 0; var k = metinB[r._j == null ? -1 : r._j]; var g = k || (' ' + sade(r.m + ' ' + r.b) + ' '), ad = sade(z.isim).split(' '), p = 0; ad.forEach(function (w) { if (w.length > 2 && g.indexOf(w) >= 0) p++; }); return ad.length ? p / ad.length : 0; }
    var gun0 = function (r) { return r.bt; };
    // 1. bölge + hesap + tutar + belge tarihi (fonksiyon sonra denetlenir) → önce fonksiyonu bilinen masraf yerleriyle
    gec(function (r, j) { return B[j] + '|' + Kd[j] + '|' + kr(r.u) + '|' + gun0(r) + '|' + fonkAd(r.fkAd); }, function (z) { return z.b + '|' + kodT(z) + '|' + z.u + '|' + z.t + '|' + z.f; }, 'tam');
    for (i = 0; i < n; i++) if (es[i] != null) { var kf = KF[R[i].fk] = KF[R[i].fk] || {}, f0 = L[es[i]].f; kf[f0] = (kf[f0] || 0) + 1; }
    gec(function (r, j) { return B[j] + '|' + Kd[j] + '|' + kr(r.u) + '|' + gun0(r); }, function (z) { return z.b + '|' + kodT(z) + '|' + z.u + '|' + z.t; }, 'tam');
    KF = {}; for (i = 0; i < n; i++) if (es[i] != null) { var k2 = KF[R[i].fk] = KF[R[i].fk] || {}, f1 = L[es[i]].f; k2[f1] = (k2[f1] || 0) + 1; }
    var son2 = {}; Object.keys(KF).forEach(function (k) { var e = k.slice(-2), f = enCok(KF[k]); son2[e] = son2[e] || {}; son2[e][f] = (son2[e][f] || 0) + 1; });
    var fonk = function (r) { if (KF[r.fk]) return +enCok(KF[r.fk]); if (o.kf && o.kf[r.fk]) return +enCok(o.kf[r.fk]); if (o.kilavuz && o.kilavuz.my[r.fk] != null) return o.kilavuz.my[r.fk]; var a = fonkAd(r.fkAd); if (a >= 0) return a; return son2[r.fk.slice(-2)] ? +enCok(son2[r.fk.slice(-2)]) : -1; };
    // aktarımın kaldığı gün: giriş tarihine göre, satırlarının çoğu tabloda olan son gün
    var Gn = {}, kesim = null; for (i = 0; i < n; i++) { var g = R[i].gt != null ? R[i].gt : R[i].bt; if (g == null) continue; (Gn[g] = Gn[g] || [0, 0])[es[i] != null ? 0 : 1]++; }
    Object.keys(Gn).map(Number).sort(function (a, b) { return b - a; }).some(function (g2) { if (Gn[g2][0] > Gn[g2][1]) { kesim = g2; return true; } return false; });
    var eski = function (j) { var g3 = R[j].gt != null ? R[j].gt : R[j].bt; return kesim != null && g3 != null && g3 <= kesim; };
    // 2. hesabı ya da tarihi tabloda değiştirilmiş satırlar (yalnız aktarılmış dönemde; yeni satır rastlantıyla eşlenmesin)
    gec(function (r, j) { return B[j] + '|' + kr(r.u) + '|' + gun0(r); }, function (z) { return z.b + '|' + z.u + '|' + z.t; }, 'hesap', eski);
    gec(function (r, j) { return B[j] + '|' + Kd[j] + '|' + kr(r.u); }, function (z) { return z.b + '|' + kodT(z) + '|' + z.u; }, 'tarih', eski);
    // 3. birbirini götüren kayıtlar (ters kayıt): aynı bölgede toplamı sıfır olan artı / eksi çiftler, sonra aynı belge tarihli sıfır toplamlı grup
    var ters = [], tersMi = {}, kalan = []; for (i = 0; i < n; i++) if (es[i] == null) kalan.push(i);
    var art = {}; kalan.forEach(function (j) { if (R[j].u > 0) { var k = B[j] + '|' + Kd[j] + '|' + kr(R[j].u); (art[k] = art[k] || []).push(j); } });
    kalan.forEach(function (j) {
      if (R[j].u >= 0) return; var a = art[B[j] + '|' + Kd[j] + '|' + (-kr(R[j].u))]; if (!a || !a.length) return;
      var en = 0, uz = Infinity; a.forEach(function (q, s) { var d = Math.abs((R[q].bt || 0) - (R[j].bt || 0)); if (d < uz) { uz = d; en = s; } });
      if (uz > 120) return; var q2 = a.splice(en, 1)[0]; ters.push([q2, j]); tersMi[q2] = tersMi[j] = 1;
    });
    var gr = {}; kalan.forEach(function (j) { if (!tersMi[j]) { var k = B[j] + '|' + R[j].bt; (gr[k] = gr[k] || []).push(j); } });
    Object.keys(gr).forEach(function (k) { var a = gr[k]; if (a.length > 1 && a.length < 7 && a.some(function (j) { return R[j].u < 0; }) && a.reduce(function (x, j) { return x + kr(R[j].u); }, 0) === 0) { ters.push(a); a.forEach(function (j) { tersMi[j] = 1; }); } });
    // 4. tabloda bölünmüş ya da birleştirilmiş satırlar (toplamı aynı olan iki–üç satır)
    var bol = [], bolS = {}, bosT = []; L.forEach(function (z, q) { if (!alindi[q]) bosT.push(q); });
    var tT = {}; bosT.forEach(function (q) { var z = L[q], k = z.b + '|' + kodT(z); (tT[k] = tT[k] || []).push(q); });
    kalan.forEach(function (j) {
      if (tersMi[j] || !eski(j)) return; var a = (tT[B[j] + '|' + Kd[j]] || []).filter(function (q) { return !alindi[q]; }), c = topla(a, function (q) { return L[q].u; }, kr(R[j].u), function (q) { return Math.abs(L[q].t - R[j].bt) <= 45; });
      if (c) { bol.push({ s: [j], t: c }); bolS[j] = 1; c.forEach(function (q) { alindi[q] = 1; }); }
    });
    bosT.forEach(function (q) {
      if (alindi[q]) return; var a = kalan.filter(function (j) { return !tersMi[j] && !bolS[j] && eski(j) && B[j] === L[q].b && Kd[j] === kodT(L[q]) && Math.abs(R[j].bt - L[q].t) <= 45; }), c = topla(a, function (j) { return kr(R[j].u); }, L[q].u);
      if (c) { bol.push({ s: c, t: [q] }); alindi[q] = 1; c.forEach(function (j) { bolS[j] = 1; }); }
    });
    var yeni = [], atlanan = []; kalan.forEach(function (j) { if (!tersMi[j] && !bolS[j]) (eski(j) ? atlanan : yeni).push(j); });
    // tabloda olup SAP listesinde bulunmayan satırlar: yalnız listenin kapsadığı tarihlerde
    var yalniz = []; L.forEach(function (z, q) { if (!alindi[q] && D.bas != null && z.t >= D.bas && z.t <= D.bit) yalniz.push(q); });
    var top = function (a, f) { return a.reduce(function (x, y) { return x + f(y); }, 0) / 100; }, su = function (j) { return kr(R[j].u); }, fark = [];
    for (i = 0; i < n; i++) if (es[i] != null && (yol[i] !== 'tam' || (fonk(R[i]) >= 0 && fonk(R[i]) !== L[es[i]].f))) fark.push({ s: i, t: es[i], ne: yol[i] !== 'tam' ? yol[i] : 'fonk' });
    var esN = es.reduce(function (x, y) { return x + (y != null ? 1 : 0); }, 0);
    return { L: L, es: es, yol: yol, B: B, Kd: Kd, fonk: fonk, KF: KF, kf0: o.kf || null, kesim: kesim, yeni: yeni, atlanan: atlanan, ters: ters, bol: bol, yalniz: yalniz, fark: fark, eslenen: esN,
      tutar: { sap: D.denet.toplam, tablo: top(L.filter(function (z) { return D.bas != null && z.t >= D.bas && z.t <= D.bit; }), function (z) { return z.u; }), yeni: top(yeni, su), atlanan: top(atlanan, su), yalniz: top(yalniz, function (q) { return L[q].u; }) } };
  };
  // a içinden toplamı hedefe eşit iki ya da üç öğe
  function topla(a, f, hedef, kos) {
    if (kos) a = a.filter(kos); if (a.length < 2 || a.length > 60) return null; var i, j, k;
    for (i = 0; i < a.length; i++) for (j = i + 1; j < a.length; j++) if (f(a[i]) + f(a[j]) === hedef) return [a[i], a[j]];
    if (a.length <= 25) for (i = 0; i < a.length; i++) for (j = i + 1; j < a.length; j++) for (k = j + 1; k < a.length; k++) if (f(a[i]) + f(a[j]) + f(a[k]) === hedef) return [a[i], a[j], a[k]];
    return null;
  }

  /* ================= 3. öğrenme ve öneri ================= */
  // ek anahtar kelimeler: eşlenmiş satır azken (yeni cihaz, yeni yıl) de makul öneri çıksın. Sıra önemlidir; ilk uyan alınır.
  var BAG = /\b(bagis|bag |bag\.|donor|refakat|ref |hcr bag|turkok aday|turkkok aday)/;
  var KURAL = {
    '110': [[/./, 'aylık']], '120': [[/./, 'destek personel gideri']], '140': [[/./, 'personel servis']], '150': [[/./, 'sosyal yardım']], '152': [[/./, 'personel yemek']], '160': [[/./, 'ek çalışma']], '177': [[/./, 'performans primi']], '178': [[/./, 'hedef primi']], '180': [[/./, 'kesenek']], '195': [[/./, 'kıdem tazminatı']],
    '211': [[/./, 'personel harcırah']], '212': [[BAG, 'bağışçı konaklama'], [/./, 'personel konaklama']],
    '213': [[/taksi/, '# taksi'], [/havas|havaist/, '# havaş'], [/tren|yht|tcdd/, '# tren'], [/otobus/, '# otobüs'], [/ucak|thy|pegasus|bilet ft|turizm/, '# uçak'], [/./, '# otobüs']],
    '320': [[/dahili/, 'dahili telefon'], [/./, 'data hattı']], '330': [[/otopark/, '# otopark'], [/./, 'hgs bedeli']], '331': [[/./, 'kargo gideri']], '395': [[/./, 'araç kiralama']], '399': [[/yikama/, 'araç yıkama'], [/kalibrasyon/, 'data logger kalibrasyonu'], [/./, 'özel hastane ödemesi']],
    '410': [[/./, 'kırtasiye']], '430': [[BAG, 'bağışçı akaryakıt'], [/./, 'akaryakıt giderleri']], '485': [[/./, 'bağışçı yemeği']]
  };
  function kuralNot(kod, g, bag) { var L = KURAL[kod], i; if (!L) return null; for (i = 0; i < L.length; i++) if (L[i][0].test(g)) return kod + '--' + L[i][1].replace('#', bag ? 'bağışçı' : 'personel'); return null; }
  var AYLAR = 'ocak subat mart nisan mayis haziran temmuz agustos eylul ekim kasim aralik'.split(' ');
  function kelimeler(r) { return sade(r.m + ' | ' + r.b).split(' ').filter(function (w) { return w.length > 1 && !/\d/.test(w) && AYLAR.indexOf(w) < 0; }); }

  /** Eşlenmiş satırlardan öğrenir. o: { adlar: [bağışçı adları (öbür tablolardan)], suz: fn(j) (sınamada: yalnız bu satırlardan öğren) } */
  SAP.ogren = function (D, E, o) {
    o = o || {};
    var R = D.R, L = E.L, M = { kod: {}, kisi: {}, adK: {}, ad: new Map(), kelime: new Map(), kalem: {}, bolge: {}, fY: {}, persAd: {}, refD: {}, n: 0 }, say = function (o2, k, v) { (o2[k] = o2[k] || {})[v] = (o2[k][v] || 0) + 1; };
    var adEkle = function (ad, n) { var g = sade(ad); if (g.indexOf(' ') < 0 || /\d/.test(g)) return; var x = M.ad.get(g); if (!x) M.ad.set(g, x = { yaz: S(ad).replace(/\s+/g, ' ').trim(), n: 0 }); x.n += n; };
    // tablodaki bütün satırlar (SAP listesi yılın bir bölümünü taşısa da): NOT → KİŞİ, kod → HARCAMA KALEMİ, bölge ve fonksiyonun yazılışı
    L.forEach(function (z) {
      if (z.not && z.kisi) say(M.kisi, z.not, z.kisi); if (z.kod && z.kalem) say(M.kalem, z.kod, z.kalem); if (z.b >= 0) say(M.bolge, z.b, z.bY); say(M.fY, z.f, z.fY);
      if (/ba[gğ][iı][sş][cç][iı]/i.test(z.kisi)) adEkle(z.isim, 1); else if (z.kisi) { say(M.persAd, 'x', z.isim); }
    });
    (o.adlar || []).forEach(function (a) { adEkle(a, 0); }); if (o.onceki && o.onceki.surum === SAP.SURUM) o.onceki.ad.forEach(function (a) { adEkle(a, 1); });
    M.ad.forEach(function (x, g) { g.split(' ').forEach(function (w) { if (w.length > 1) M.adK[w] = (M.adK[w] || 0) + 1; }); });
    var ku = 0, bu = 0; L.forEach(function (z) { if (z.isim) { if (z.isim === z.isim.toLocaleLowerCase('tr-TR')) ku++; else bu++; } }); M.kucuk = ku > bu;   // tablodaki adların yazılışı (hepsi küçük harf olabilir)
    // ad dizini: ilk kelimeden adlara
    M.dizin = {}; M.ad.forEach(function (x, g) { var w = g.split(' '); (M.dizin[w[0]] = M.dizin[w[0]] || []).push(w); });
    M.bagN = function (g) { return adBul(M, g); };
    for (var j = 0; j < R.length; j++) {
      if (E.es[j] == null || E.yol[j] !== 'tam' || (o.suz && !o.suz(j))) continue;
      var z = L[E.es[j]], kod = E.Kd[j], K = M.kod[kod] = M.kod[kod] || { sinif: {}, kel: {}, n: 0 }, ad = {}; if (!z.not) continue;
      K.sinif[z.not] = (K.sinif[z.not] || 0) + 1; K.n++; M.n++;
      ozellik(M, R[j], E, j).forEach(function (w) { var q = K.kel[w] = K.kel[w] || {}; q[z.not] = (q[z.not] || 0) + 1; });
      sade(z.isim).split(' ').forEach(function (w) { ad[w] = 1; });
      kelimeler(R[j]).forEach(function (w) { if (!ad[w]) M.kelime.set(w, (M.kelime.get(w) || 0) + 1); });
    }
    return o.onceki ? birlestir(M, o.onceki) : M;
  };
  /** Öğrenilenlerin saklanacak hâli (yalnız bu cihazda): sonraki liste tabloyla az eşleşse de (ör. yılın ilk listesi) öneriler sürer */
  SAP.model = function (M, E) { var o = { surum: SAP.SURUM, KF: Object.assign({}, E.kf0 || {}, E.KF) }; ['kod', 'kisi', 'kelime', 'kalem', 'bolge', 'fY', 'persAd', 'n', 'kucuk'].forEach(function (k) { o[k] = M[k]; }); o.ad = []; M.ad.forEach(function (x) { if (x.n) o.ad.push(x.yaz); }); return o; };
  // önceki listelerden öğrenilenler: hesap başına hangisi daha çok örnek görmüşse o kullanılır; tabloda hiç geçmeyen alan karşılıkları eklenir
  function birlestir(M, P) {
    if (P.surum !== SAP.SURUM) return M;
    Object.keys(P.kod).forEach(function (k) { if (!M.kod[k] || M.kod[k].n < P.kod[k].n) M.kod[k] = P.kod[k]; }); P.kelime.forEach(function (v, w) { if (!(M.kelime.get(w) >= v)) M.kelime.set(w, v); });
    ['kisi', 'kalem', 'bolge', 'fY', 'persAd'].forEach(function (a) { Object.keys(P[a]).forEach(function (k) { if (!M[a][k]) M[a][k] = P[a][k]; }); }); M.n = Math.max(M.n, P.n); return M;
  }
  // metinde geçen bilinen bağışçı adı (en uzun eşleşme) · g: sade metin
  function adBul(M, g) {
    var w = g.split(' '), en = null, i, k;
    for (i = 0; i < w.length; i++) { var L = M.dizin[w[i]]; if (!L) continue; for (k = 0; k < L.length; k++) { var a = L[k], j = 0; while (j < a.length && w[i + j] === a[j]) j++; if (j === a.length && (!en || a.length > en.length)) en = a; } }
    return en ? en.join(' ') : null;
  }
  // satırın özellikleri: metindeki kelimeler, bilinen bağışçı adı geçiyor mu, fonksiyon, satıcı
  function ozellik(M, r, E, j) {
    var o = {}, g = sade(r.m + ' ' + r.b), L = kelimeler(r); L.forEach(function (w) { if (!(M.adK[w] && !M.kelime.get(w))) o[w] = 1; });
    if (adBul(M, g)) o['#ad'] = 1; if (BAG.test(g + ' ')) o['#bag'] = 1; o['#f' + E.fonk(r)] = 1; if (r.satici) o['#s' + sade(r.satici).split(' ').slice(0, 2).join('_')] = 1; if (r.u < 0) o['#eksi'] = 1;
    return Object.keys(o);
  }
  SAP.YUM = 0.6;
  // çok sınıflı Bayes: sınıf olasılığı ile kelimelerin sınıftaki sıklığı; { ad, p, n }
  function sec(K, W) {
    var C = Object.keys(K.sinif), L = [], enb = -Infinity, top = 0; if (!C.length) return null; if (C.length === 1) return { ad: C[0], p: K.n >= 3 ? 1 : 0.8, tek: true };
    C.forEach(function (c) {
      var n = K.sinif[c], l = Math.log((n + 0.5) / (K.n + 0.5 * C.length));
      W.forEach(function (w) { var q = K.kel[w]; if (!q) return; var t = 0; for (var x in q) t += q[x]; if (t < 2) return; var g0 = t / K.n; l += Math.log(((q[c] || 0) + SAP.YUM * g0) / (n + SAP.YUM)) - Math.log(g0); });   // az örnekli sınıf genel sıklığa çekilir
      L.push([c, l]); if (l > enb) enb = l;
    });
    L.forEach(function (x) { x[1] = Math.exp(x[1] - enb); top += x[1]; }); L.sort(function (a, b) { return b[1] - a[1]; });
    return { ad: L[0][0], p: L[0][1] / top, iki: L[1] ? L[1][0] : null };
  }
  // metinde ad olamayacak sıradan kelimeler (öğrenilenlere ek; yeni cihazda da çalışsın)
  var DUR = {}; ('yemek yemegi yemekgideri konaklama konak kon otel otobus bus bilet bileti biletleri ucak tren yht taksi havas metro ulasim gidis donus akaryakit yakit mazot benzin lpg hgs otopark kopru gecis ucret ucreti bedel bedeli bed bd gider gideri gid gdr giderleri fis fisi fat fatura faturasi ftr ft fatr ' +
    'gida ikram kahvalti market su icecek restoran lokanta cafe kart karti metropol metropal ve ile icin ait no nolu nlu numarali sayili tarih tarihli trh tarh tr kok hucre hcr hcre huc kokhucre kokhcr turkok turkkok bkm kbm khbm abkm dabkm iabkm gmbkm egebkm gegebkm bagis bagisci bagiscisi bagiscisinin bagiscilar bag donor donoru donorun aday adayi ' +
    'ref refakatci refakatcisi refakatcisinin refakatciler refakat kisi kisilik adet ad gece gun gunluk gc mihmandarlik personel personeli pers gorev gorevli kendi araci araciyla arac hastane hastanesi has muayene tahlil ilac hizmet hizmeti hizm odeme odemesi is avans avansi avansindan mahsup iade iptal toplama urun tasima numune sehir ici disi ozel ltd sti as san tic turizm').split(' ').forEach(function (w) { DUR[w] = 1; });
  var DURU = Object.keys(DUR).filter(function (w) { return w.length > 4; });
  var ONCE = /^(bagis|bagisci|bagiscisi|bagiscisinin|bag|donor|donoru|donorun|adayi|aday)$/;
  function mesafe(a, b) { if (Math.abs(a.length - b.length) > 2) return 9; var p = [], i, j; for (j = 0; j <= b.length; j++) p[j] = j; for (i = 1; i <= a.length; i++) { var on = p[0]; p[0] = i; for (j = 1; j <= b.length; j++) { var t = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, on + (a[i - 1] === b[j - 1] ? 0 : 1)); on = t; } } return p[b.length]; }
  /** bağışçının adını metinden çıkarır · { ad, bilinen, benzer, refakatci } | null */
  SAP.adCikar = function (M, r) {
    var g = sade(r.m), b = adBul(M, g) || adBul(M, sade(r.b)); if (b) return { ad: M.ad.get(b).yaz, bilinen: true };
    // bilinmeyen ad: “bağışçı / bağ. / donör”den sonra gelen, yoksa metindeki en uzun sıradan olmayan kelime dizisi
    var P = [], cur = null, onceki = '';
    var bit = function () { if (cur && cur.w.length) P.push(cur); cur = null; };
    r.m.replace(/[A-Za-zÇĞİIÖŞÜçğıiöşüÂâÎîÛû]+|[^A-Za-zÇĞİIÖŞÜçğıiöşüÂâÎîÛû\s]+/g, function (w) {
      var k = sade(w); if (!k) { if (!/^[.'’]$/.test(w)) { bit(); onceki = ''; } return w; }   // “BAĞ.AD”: nokta diziyi başlatır, kesmez
      if (/\d/.test(k)) { bit(); onceki = ''; return w; }
      var sik = M.kelime.get(k) || 0, adS = M.adK[k] || 0, dur = DUR[k] || k.length < 2 || AYLAR.indexOf(k) >= 0 || (!(ONCE.test(onceki) || (cur && cur.once && cur.w.length < 2)) && ((sik >= 4 && adS === 0) || (adS > 0 && !cur && sik > adS * 30))) || (cur && cur.w.length > 1 && !adS && k.length > 4 && DURU.some(function (x) { return mesafe(x, k) <= 1; }));
      if (dur) { bit(); onceki = k; return w; }
      if (!cur) cur = { w: [], once: ONCE.test(onceki), ref: /^ref/.test(onceki), adS: 0 }; cur.w.push(w); if (adS) cur.adS++; onceki = ''; return w;
    }); bit();
    P = P.filter(function (p) { return p.w.length >= 2; }).map(function (p) { if (p.w.length > 4) p.w = p.w.slice(0, 4); p.puan = (p.once ? 8 : 0) - (p.ref ? 6 : 0) + p.adS * 2 + Math.min(p.w.length, 3); return p; }).sort(function (x, y) { return y.puan - x.puan; });
    if (!P.length) return null;
    var p = P[0], ad = p.w.join(' '), ka = sade(ad).split(' '), en = null, eu = 9;
    M.ad.forEach(function (x, k) { var q = k.split(' '); if (q.length !== ka.length || (q[0][0] !== ka[0][0] && q[q.length - 1][0] !== ka[ka.length - 1][0])) return; var u = 0; for (var i = 0; i < q.length && u < 3; i++) u += mesafe(q[i], ka[i]); if (u < eu) { eu = u; en = x; } });
    if (en && eu <= (ka.join('').length > 11 ? 2 : 1)) return { ad: en.yaz, bilinen: true, benzer: ad, refakatci: p.ref };
    return { ad: ad, bilinen: false, refakatci: p.ref };
  };
  var GECE = /(\d{1,2})\s*(gece|gc\b|gun|gn\b)/;
  /** SAP satırı için öneri: { b, bolge, f, fonk, kalem, not, kisi, isim, ref, gun, tutar, tarih, ay, p, neden: [kontrol nedeni] } — neden boşsa öneri kesin sayılır */
  SAP.oner = function (D, E, M, j) {
    var r = D.R[j], kod = E.Kd[j], g = sade(r.m + ' ' + r.b), K = M.kod[kod], q = K ? sec(K, ozellik(M, r, E, j)) : null, neden = [], f = E.fonk(r);
    var o = { s: j, b: E.B[j], f: f, kod: kod, tutar: r.u, tarih: r.bt, ay: r.bt != null ? DT.parts(r.bt).m : null, ref: '', gun: null, isim: '', p: q ? q.p : 0 };
    var bagMi = BAG.test(g + ' ') || !!adBul(M, g), kn = kuralNot(kod, g, bagMi);
    o.not = q ? q.ad : kn || (kod ? kod + '--' + kalemAd(r).toLocaleLowerCase('tr-TR') : '');
    if (!q) neden.push('Bu hesap tabloda daha önce işlenmemiş'); else if (q.p < 0.9) neden.push('Harcama türü kesin değil' + (q.iki ? ' (öbür olasılık: ' + q.iki.replace(/^\d+--/, '') + ')' : ''));
    o.kalem = M.kalem[kod] ? enCok(M.kalem[kod]) : kalemAd(r); o.bolge = M.bolge[o.b] ? enCok(M.bolge[o.b]) : r.bolge; o.fonk = M.fY[f] ? enCok(M.fY[f]) : f >= 0 ? root.GM.FONK[f].toLocaleUpperCase('tr-TR') : '';
    if (o.b < 0 || o.b === 19) neden.push('Bölge tanınmadı'); if (f < 0) neden.push('Fonksiyon bilinmiyor (masraf yeri ' + r.fk + ')'); if (r.bt == null) neden.push('Belge tarihi yok');
    var kisi = M.kisi[o.not] ? enCok(M.kisi[o.not]) : /ba[gğ][iı][sş][cç][iı]|hastane/i.test(o.not) ? 'BAĞIŞÇI' : 'PERSONEL', bag = /ba[gğ][iı][sş][cç][iı]/i.test(kisi); o.kisi = kisi; o.bag = bag;
    if (bag) {
      var a = SAP.adCikar(M, r); if (a) { o.isim = M.kucuk ? a.ad.toLocaleLowerCase('tr-TR') : a.ad; if (a.refakatci) neden.push('Metinde refakatçinin adı var, bağışçının adını yazın'); else if (a.benzer) neden.push('Ad SAP’de “' + a.benzer + '” yazılmış, tablodaki benzer ad önerildi'); if (!a.bilinen) { o.yeniAd = true; if (!a.refakatci) o.bilgi = 'Bağışçı tabloda ilk kez geçiyor'; } } else neden.push('Bağışçı adı bulunamadı');
    } else o.isim = M.persAd.x ? enCok(M.persAd.x) : 'personel';
    if (/ba[gğ][iı][sş][cç][iı] konaklama/i.test(o.not)) {
      var m = GECE.exec(sade(r.m)); o.gun = m ? +m[1] : r.mik > 0 && r.mik < 31 && /^(G|GÜN|GN|GEC)/i.test(r.olcu) ? r.mik : null; o.ref = /refakat|\bref\b|\bve ref|yakini|esi\b/.test(g) ? 'VAR' : '';
      if (o.gun == null) neden.push('Konaklama günü yazmıyor'); if (!o.ref) neden.push('Refakatçi bilgisi yazmıyor');
    }
    o.neden = neden; return o;
  };

  /* ================= 4. kılavuz ve denetim ================= */
  /** Kurumun hesap kırılımı kılavuzu (HESAP KODU · KÂR MERKEZİ · faaliyete göre MASRAF YERİ · MALİ MERKEZ · MALİ KALEM; bir hücrede alt alta kodlar)
   *  Promise<{ hs: { kod: ad }, my: { kod: fonksiyon }, km: { kod: ad }, mm: { kod: 1 }, mk: { kod: 1 } } | null> */
  SAP.kilavuzOku = function (wb, o) {
    var K = { hs: {}, my: {}, km: {}, mm: {}, mk: {}, dosya: S(o && o.dosya), n: 0 }, kodlar = function (v) { return S(isNum(v) ? String(Math.round(v)) : v).split(/[\r\n;]+/).map(function (x) { return x.trim(); }).filter(function (x) { return /^[A-Z]?\d{4,12}$/.test(x); }); };
    var p = Promise.resolve(null);
    wb.sheetNames.slice(0, 6).forEach(function (n) {
      p = p.then(function () {
        var C = null, F = null; return wb.eachRow(n, { maxRow: 400, maxCol: 40 }, function (r, c) {
          if (!C) { var c0 = {}; Object.keys(c).forEach(function (k) { var g = sade(c[k]); if (g === 'hesap kodu') c0.hs = +k; else if (g === 'hesap adi') c0.ad = +k; else if (/calisacagi? kar merkezi|^kar merkezi$/.test(g)) c0.km = +k; else if (/calisacak mali merkez|^mali merkez$/.test(g)) c0.mm = +k; else if (/calisacak mali kalem|^mali kalem$/.test(g)) c0.mk = +k; }); if (c0.hs && c0.ad) C = c0; return; }
          if (!F || Object.keys(c).some(function (k) { return /faaliyeti/.test(sade(c[k])); })) { var f0 = {}; Object.keys(c).forEach(function (k) { var g = sade(c[k]); if (/faaliyeti/.test(g)) f0[k] = /kazanim/.test(g) ? 0 : /mihmandar/.test(g) ? 1 : /tasima/.test(g) ? 2 : -1; }); if (Object.keys(f0).length) { F = f0; return; } }
          kodlar(c[C.hs]).forEach(function (k) { K.hs[k] = S(c[C.ad]).trim(); K.n++; }); kodlar(c[C.km]).forEach(function (k) { K.km[k] = 1; }); kodlar(c[C.mm]).forEach(function (k) { K.mm[k] = 1; }); kodlar(c[C.mk]).forEach(function (k) { K.mk[k] = 1; });
          Object.keys(F || {}).forEach(function (k) { if (F[k] >= 0) kodlar(c[k]).forEach(function (x) { K.my[x] = F[k]; }); });
        });
      });
    });
    return p.then(function () { return K.n ? K : null; });
  };
  /** Muhasebe denetimi: [{ k, ad, acik, L: [SAP sıra no], u }] · yalnız gösterilir, hiçbir satır değiştirilmez */
  SAP.denetle = function (D, E, K) {
    var G = [], R = D.R, gr = function (k, ad, acik, kos) { var L = [], u = 0; R.forEach(function (r, j) { if (kos(r, j)) { L.push(j); u += kr(r.u); } }); if (L.length) G.push({ k: k, ad: ad, acik: acik, L: L, u: u / 100 }); };
    var c = {}; R.forEach(function (r, j) { if (r.u <= 0) return; var k = [r.ref, r.fk, r.hs, kr(r.u), r.bt, sade(r.m)].join('|'); (c[k] = c[k] || []).push(j); });
    var cift = {}; Object.keys(c).forEach(function (k) { if (c[k].length > 1) c[k].slice(1).forEach(function (j) { cift[j] = 1; }); });
    gr('cift', 'Aynı belgede yinelenen satır', 'Belge, hesap, masraf yeri, tarih, tutar ve metin aynı; iki kez girilmiş olabilir', function (r, j) { return cift[j]; });
    gr('bagf', 'Bağışçı gideri kazanım masraf yerinde', 'Metin bağışçıyı gösteriyor, masraf yeri kazanım (yönetim) faaliyetine ait', function (r, j) { return E && E.fonk(r) === 0 && /^(485|212|213|430)$/.test(E.Kd[j]) && BAG.test(sade(r.m) + ' ') && !/personel/.test(sade(r.m)); });
    if (K) {
      var mmV = Object.keys(K.mm).length, mkV = Object.keys(K.mk).length;   // kılavuzda bu sütun boşsa denetlenmez
      gr('hs', 'Hesap kılavuzda yok', 'Ana hesap, kurumun hesap kırılımı kılavuzunda geçmiyor', function (r) { return !K.hs[r.hs]; });
      gr('my', 'Masraf yeri kılavuzda yok', 'Masraf yeri kılavuzdaki listede geçmiyor', function (r) { return K.my[r.fk] == null; });
      gr('mk', 'Mali merkez ya da mali kalem kılavuzdan farklı', 'Bütçe dışı ya da listede olmayan mali merkez / mali kalem', function (r) { return (mmV && r.mm && !K.mm[r.mm]) || (mkV && r.mk && !K.mk[r.mk]); });
    } else gr('mk', 'Bütçe dışı kayıt', 'Mali merkez “bütçe bağımsız”', function (r) { return /nonbudget|butcebagimsiz/.test(sade(r.mm).replace(/ /g, '')); });
    return G;
  };

  /* ================= 5. tabloya ekleme ================= */
  /** satırın kalıcı anahtarı (elle düzeltmeler bununla saklanır; liste yeniden yüklenince korunur) */
  SAP.anahtar = function (D) { var say = {}; return D.R.map(function (r) { var k = [r.ref, r.fk, r.hs, kr(r.u), r.bt, sade(r.m)].join('|'); say[k] = (say[k] || 0) + 1; return k + '#' + say[k]; }); };
  /** elle düzeltmeyi öneriye uygular · x: { not, kisi, isim, ref, gun, f, tamam } */
  SAP.duzelt = function (o, x, M) {
    if (!x) return o; ['not', 'kisi', 'isim', 'ref', 'gun'].forEach(function (k) { if (x[k] !== undefined) o[k] = x[k]; }); if (x.f != null) { o.f = x.f; o.fonk = M && M.fY[x.f] ? enCok(M.fY[x.f]) : root.GM.FONK[x.f].toLocaleUpperCase('tr-TR'); }
    o.bag = /ba[gğ][iı][sş][cç][iı]/i.test(o.kisi); o.elle = true; if (x.tamam) o.neden = SAP.eksik(o); return o;
  };
  /** eklenmesine engel olan eksikler (kullanıcı onaylasa da) */
  SAP.eksik = function (o) { var L = []; if (!o.not) L.push('Harcama türü boş'); if (o.b < 0 || o.b === 19) L.push('Bölge tanınmadı'); if (o.f < 0) L.push('Fonksiyon seçilmedi'); if (o.tarih == null) L.push('Belge tarihi yok'); if (o.bag && !S(o.isim).trim()) L.push('Bağışçı adı boş'); return L; };
  /** öneri → KT kaydının değerleri { sütun: değer } */
  SAP.degerler = function (T, o, ref) {
    var K = root.KT, V = {}, koy = function (a, v) { var c = K.C(T, a); if (c >= 0 && v != null && v !== '') V[c] = v; };
    koy('bolge', o.bolge); koy('fonk', o.fonk); koy('kalem', o.kalem); koy('kisi', o.kisi); koy('isim', o.isim); koy('ref', o.ref); koy('gun', o.gun); koy('not', o.not); koy('tutar', o.tutar); koy('tarih', o.tarih); if (ref) koy('ekNot', 'SAP ' + ref);
    return V;
  };
  /** önerileri tabloya ekler (KT.kaydet) · { bas, n, tutar } */
  SAP.ekle = function (T, D, L) { var K = root.KT, bas = T.n, u = 0; L.forEach(function (o) { K.kaydet(T, -1, SAP.degerler(T, o, D.R[o.s].ref)); u += kr(o.tutar); }); return { bas: bas, n: L.length, tutar: u / 100 }; };
  /** son eklenen kayıtları geri alır: yalnız hâlâ tablonun sonundaysa ve Excel’e yazılmadıysa */
  SAP.geriAlinir = function (T, s) { return !!(T && s && s.n && s.bas >= T.n0 && T.n === s.bas + s.n); };
  SAP.geriAl = function (T, s) { if (!SAP.geriAlinir(T, s)) return false; while (T.n > s.bas) root.KT.sil(T, T.n - 1); return true; };

  /* ================= 6. Power BI’ın okuduğu dosya (Kök Mali İşler) =================
   * Dosyanın Gider.kök sayfasına, uygulamanın tablosunda olup o dosyada bulunmayan SAP kayıtları eklenir. Sayfa ve sütun adları, sütun sırası,
   * hücre biçimleri, formüller, veri modeli ve öbür sayfalar aynen kalır (XLSXTablo.tabloYaz). gelir.gider.kök’teki GİDER hücresi tablonun
   * toplamına eşitse yeni toplamla, DURUM da GELİR − GİDER ile güncellenir; elle hazırlanan öbür sayfalara dokunulmaz. */
  /** tablo Power BI’a bağlı dosyadan mı (Gider.kök sayfası) */
  SAP.kokMu = function (T) { return !!T && bitisik(T.sayfa) === 'giderkok'; };
  /** tablonun gider toplamı */
  SAP.toplam = function (T) { return SAP.tabloSatir(T).reduce(function (a, z) { return a + z.u; }, 0) / 100; };
  /** Tk: dosyadan okunan tablo (KT.oku) · E, T: uygulamanın eşlemesi ve tablosu → { n, tutar, eksik (uygulamada da olmayan), once, sonra } ; Tk’ye eklenir */
  SAP.kokHazirla = function (D, E, Tk) {
    var Ek = SAP.esle(D, Tk), Mb = {}, Mf = {}, Mk = {}, kucuk = 0, buyuk = 0, say = function (o, k, v) { (o[k] = o[k] || {})[v] = (o[k][v] || 0) + 1; }, once = 0, L = [], eksik = 0, eksikU = 0, bolG = {}, K = root.KT;
    Ek.L.forEach(function (z) { say(Mb, z.b, z.bY); say(Mf, z.f, z.fY); if (z.kod) say(Mk, z.kod, z.kalem); if (z.isim) { if (z.isim === z.isim.toLocaleLowerCase('tr-TR')) kucuk++; else buyuk++; } once += z.u; });
    E.bol.forEach(function (b, q) { b.s.forEach(function (j) { bolG[j] = q; }); }); var bolV = {};
    var al = function (z) { L.push({ b: z.b, f: z.f, bolge: Mb[z.b] ? enCok(Mb[z.b]) : z.bY, fonk: Mf[z.f] ? enCok(Mf[z.f]) : z.fY, kalem: Mk[z.kod] ? enCok(Mk[z.kod]) : z.kalem, kisi: z.kisi, isim: kucuk > buyuk ? z.isim.toLocaleLowerCase('tr-TR') : z.isim, ref: z.ref, gun: z.gun, not: z.not, tutar: z.u / 100, tarih: z.t }); };
    Ek.atlanan.concat(Ek.yeni).forEach(function (j) { if (E.es[j] != null) al(E.L[E.es[j]]); else if (j in bolG) { if (!bolV[bolG[j]]) { bolV[bolG[j]] = 1; E.bol[bolG[j]].t.forEach(function (q) { al(E.L[q]); }); } } else { eksik++; eksikU += kr(D.R[j].u); } });
    var u = 0; L.forEach(function (o) { K.kaydet(Tk, -1, SAP.degerler(Tk, o, '')); u += kr(o.tutar); });
    return { n: L.length, tutar: u / 100, eksik: eksik, eksikTutar: eksikU / 100, once: once / 100, sonra: (once + u) / 100, yalniz: Ek.yalniz.length };
  };
  /** “Excel’e yaz” sonrası: özgün dosyanın GİDER’i kendi toplamına eşitse yeni toplam da yazılır · R: XLSXTablo.tabloYaz sonucu */
  SAP.kokTamam = function (buf, T, R) {
    return root.XLSXIO.openWorkbook(buf).then(function (wb) { return root.KT.oku(wb, 'mali').then(function (T0) { return SAP.kokGelir(wb, SAP.toplam(T0), SAP.toplam(T)); }); })
      .then(function (g) { return g ? root.XLSXTablo.tabloYaz(R.bytes, g).then(function (R2) { R.bytes = R2.bytes; return R; }) : R; });
  };
  /** gelir.gider.kök sayfasının güncellenecek hücreleri · Promise<{ sayfa, sonSatir, deg } | null> */
  SAP.kokGelir = function (wb, once, sonra) {
    var ad = wb.sheetNames.filter(function (n) { return bitisik(n) === 'gelirgiderkok'; })[0], H = null, hr = 0, bul = null; if (!ad) return Promise.resolve(null);
    return wb.eachRow(ad, { maxRow: 30, maxCol: 20, f: true }, function (r, c, fm) {
      if (!H) { var h = {}; Object.keys(c).forEach(function (k) { h[sade(c[k])] = +k; }); if (h.gider && h.gelir) { H = h; hr = r; } return; }
      if (!bul && isNum(c[H.gider]) && !(fm && fm[H.gider]) && Math.abs(c[H.gider] - once) < 0.01) { var o = {}; o[H.gider] = sonra; if (H.durum && isNum(c[H.durum]) && isNum(c[H.gelir]) && !(fm && fm[H.durum]) && Math.abs(c[H.durum] - (c[H.gelir] - c[H.gider])) < 0.01) o[H.durum] = r2(c[H.gelir] - sonra); bul = { r: r, o: o }; }
    }).then(function () { if (!bul) return null; var deg = {}; deg[bul.r] = bul.o; return { sayfa: ad, sonSatir: 1048576, deg: deg, yeni: [] }; });
  };

  root.SAP = SAP;
  if (typeof module !== 'undefined' && module.exports) module.exports = SAP;
})(typeof window !== 'undefined' ? window : globalThis);
