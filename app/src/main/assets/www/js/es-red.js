/* Donör Takip – Eşleşme istatistikleri: red durumu ve bağışçı bilgileri (1.0.130). Yalnız hesap; ekranı js/es-red-ekran.js, ayrıntı docs/es-red.md.
 *
 * Red durumu   Vazgeçen, iptal ya da inaktive edilen bağışçı aynı zamanda geçici ya da kalıcı reddedilmiştir. Aynı kayıt iki açıdan sayılır:
 *              sonucuna göre (vazgeçme, sistem inaktivasyonu…) ve red durumuna göre (geçici, kalıcı, girilmemiş). Toplamda bir kez geçer.
 *              Kapsam: red durumu yazılmış, sonucu vazgeçme / iptal / inaktivasyon ya da nedeni Tıbbi Red olan eşleşmeler; tarihi talep yılıdır.
 * Bağışçı      Kan grubu, kadın bağışçıda doğum ve düşük sayısı: kişi başına bir kez (aynı bağışçı = ES.kisiAnahtari), en yeni kaydındaki değer.
 * Kapsam bütün eşleşme istatistikleriyle aynıdır: talep tarihi başlangıç yılından bugüne olan, başka bölgeye devredilmemiş eşleşmeler. */
(function (root) {
  'use strict';
  var DT = root.DT, ES = root.ES, ESR = {};
  var S = function (v) { return v == null ? '' : String(v); }, isNum = function (v) { return typeof v === 'number' && isFinite(v); };
  var bir = function (v) { return S(v).replace(/\s+/g, ' ').trim(); };
  var adBul = function (v, L) { for (var i = 0; i < L.length; i++) if (ES.eqx(bir(v), L[i])) return L[i]; return bir(v); };

  /** istatistik kapsamındaki kayıtlar; yil verilirse yalnız o talep yılı */
  ESR.kapsam = function (data, today, yil) {
    var Y = ES.yillar(data, today), y0 = Y[0] || DT.year(today), y1 = DT.year(today);
    return (data.kayitlar || []).filter(function (r) {
      if (!isNum(r.talep) || ES.eqx(bir(r.devir), 'Devir Yapılan GVM')) return false;
      var y = DT.year(r.talep); return y >= y0 && y <= y1 && (!yil || y === yil);
    });
  };
  ESR.redKaydiMi = function (r) { return !!ES.redTur(r) || ES.redBeklenir(r); };

  var satir = function (ad) { return { ad: ad, n: 0, gecici: 0, kalici: 0, bos: 0 }; };
  var ekle = function (o, tur) { o.n++; o[tur || 'bos']++; };
  var grupla = function (L, adi, bosAd) {
    var M = {}, sira = [];
    L.forEach(function (r) { var a = adi(r) || bosAd; if (!M[a]) { M[a] = satir(a); sira.push(a); } ekle(M[a], ES.redTur(r)); });
    return sira.map(function (a) { return M[a]; }).sort(function (a, b) { return (a.ad === bosAd) - (b.ad === bosAd) || b.n - a.n || a.ad.localeCompare(b.ad, 'tr'); });
  };
  /** L: kapsamdaki eşleşmeler → { n: red kaydı, top, durum: sonuca göre, neden, tibbi: { top, kbm, cins, aciklama, aciklamasiz } }
   *  her satır { ad, n, gecici, kalici, bos }: n = gecici + kalici + bos */
  ESR.redHesap = function (L) {
    var K = (L || []).filter(ESR.redKaydiMi), top = satir('Toplam'), tib = K.filter(ES.tibbiMi), tT = satir('Toplam');
    K.forEach(function (r) { ekle(top, ES.redTur(r)); }); tib.forEach(function (r) { ekle(tT, ES.redTur(r)); });
    var durum = grupla(K, function (r) { return ES.bos(r.durum) ? '' : adBul(r.durum, ES.DURUM); }, 'Sonuç girilmemiş');
    // red açıklamaları: büyük / küçük harf ve boşluk farkı gözetmeden aynı yazılanlar birlikte
    var ac = {}, acs = 0;
    tib.forEach(function (r) { var a = bir(r.redAc), k = DT.fold(a); if (!a) { acs++; return; } ekle(ac[k] || (ac[k] = satir(a)), ES.redTur(r)); });
    return { n: K.length, top: top, durum: durum, neden: grupla(K, function (r) { return ES.bos(r.neden) ? '' : adBul(r.neden, ES.NEDEN_VAZGECME.concat(ES.NEDEN_INAKTIVASYON)); }, 'Neden girilmemiş'),
      tibbi: { top: tT, kbm: grupla(tib, function (r) { return ES.bos(r.kbm) ? '' : adBul(r.kbm, ES.KBM); }, 'KBM girilmemiş'),
        cins: grupla(tib, function (r) { return ES.bos(r.cins) ? '' : adBul(r.cins, ES.CINSIYET); }, 'Cinsiyet girilmemiş'),
        aciklama: Object.keys(ac).map(function (k) { return ac[k]; }).sort(function (a, b) { return b.n - a.n || a.ad.localeCompare(b.ad, 'tr'); }), aciklamasiz: acs } };
  };
  /** yıl süzgeçli red istatistiği; Y ve yıllık diziler hep bütün yılları gösterir · bitis: geçici redlerin bitişi (yıl süzgecinden bağımsız) */
  ESR.red = function (data, today, yil) {
    var hep = ESR.kapsam(data, today, 0), Y = ES.yillar(data, today), H = ESR.redHesap(yil ? hep.filter(function (r) { return DT.year(r.talep) === yil; }) : hep);
    var sif = function () { return Y.map(function () { return 0; }); }, v = { gecici: sif(), kalici: sif(), bos: sif() }, t = { gecici: sif(), kalici: sif(), bos: sif() };
    var B = { dolan: [], yakin: [], suren: 0, bilinmeyen: 0 };
    hep.forEach(function (r) {
      if (!ESR.redKaydiMi(r)) return;
      var i = DT.year(r.talep) - Y[0], k = ES.redTur(r) || 'bos'; v[k][i]++; if (ES.tibbiMi(r)) t[k][i]++;
      if (k !== 'gecici') return;
      var b = ES.redBitis(r); if (b == null) { B.bilinmeyen++; return; }
      if (b <= today) B.dolan.push(r); else { B.suren++; if (b <= today + 90) B.yakin.push(r); }
    });
    var bit = function (a, b) { return ES.redBitis(a) - ES.redBitis(b); }; B.dolan.sort(bit); B.yakin.sort(bit);
    var yl = function (o) { return Y.map(function (y, i) { return { ad: String(y), n: o.gecici[i] + o.kalici[i] + o.bos[i], gecici: o.gecici[i], kalici: o.kalici[i], bos: o.bos[i] }; }).filter(function (s) { return s.n; }); };
    return Object.assign(H, { Y: Y, yil: yil || 0, v: v, yillar: yl(v), tibbiV: t, tibbiYillar: yl(t), bitis: B });
  };

  var DGRUP = ['0', '1', '2', '3', '4 ve üstü'];
  var dagit = function (L, alan) {
    var o = DGRUP.map(function (a) { return { ad: a, n: 0 }; }), bos = 0, top = 0, n = 0;
    L.forEach(function (b) { var v = b[alan]; if (!isNum(v)) { bos++; return; } n++; top += v; o[Math.min(v, 4)].n++; });
    return { L: o, n: n, bos: bos, ort: n ? top / n : null };
  };
  /** kişi başına bağışçı bilgileri → { bagisci, kan: { L: [{ ad, n, e, k }], n, bos }, kadin, dogum: { L, n, bos, ort }, dusuk, gebelik } */
  ESR.bagisciHesap = function (L) {
    var KB = root.KB, A = ES.kisiAnahtari(L), M = {}, sira = [];
    L.map(function (r, i) { return [r, i]; }).sort(function (a, b) { return b[0].talep - a[0].talep || b[1] - a[1]; }).forEach(function (z) {
      var r = z[0], k = A(r) || 'kayit:' + r.id, b = M[k], kb = r.kb || {};
      if (!b) { b = M[k] = { cins: '', kan: '', dogum: null, dusuk: null }; sira.push(k); }
      if (!b.cins && !ES.bos(r.cins)) b.cins = adBul(r.cins, ES.CINSIYET);
      if (!b.kan && kb.kan) b.kan = KB ? KB.kanAd(kb.kan) : kb.kan;
      if (b.dogum == null && isNum(kb.dogum)) b.dogum = kb.dogum;
      if (b.dusuk == null && isNum(kb.dusuk)) b.dusuk = kb.dusuk;
    });
    var X = sira.map(function (k) { return M[k]; }), kanL = (KB ? KB.KAN : []).map(function (a) { return { ad: a, n: 0, e: 0, k: 0 }; }), diger = {}, kn = 0;
    X.forEach(function (b) {
      if (!b.kan) return; kn++;
      var s = kanL.filter(function (x) { return x.ad === b.kan; })[0] || diger[b.kan]; if (!s) { s = diger[b.kan] = { ad: b.kan, n: 0, e: 0, k: 0 }; kanL.push(s); }
      s.n++; if (b.cins === 'Erkek') s.e++; else if (b.cins === 'Kadın') s.k++;
    });
    var kd = X.filter(function (b) { return b.cins === 'Kadın'; });
    return { bagisci: X.length, erkek: X.filter(function (b) { return b.cins === 'Erkek'; }).length, kan: { L: kanL, n: kn, bos: X.length - kn }, kadin: kd.length, dogum: dagit(kd, 'dogum'), dusuk: dagit(kd, 'dusuk'),
      gebelik: kd.filter(function (b) { return (b.dogum || 0) + (b.dusuk || 0) > 0; }).length, dogumBilinen: kd.filter(function (b) { return isNum(b.dogum) || isNum(b.dusuk); }).length };
  };
  ESR.bagisci = function (data, today, yil) { return Object.assign(ESR.bagisciHesap(ESR.kapsam(data, today, yil)), { Y: ES.yillar(data, today), yil: yil || 0 }); };

  /** hasta yaşı (Erişkin, Pediatrik) yıllara göre · satır { ad, v: [yıllar], top } */
  ESR.hastaYas = function (data, today) {
    var Y = ES.yillar(data, today), adlar = ES.YAS.concat(['Girilmemiş']), V = adlar.map(function () { return Y.map(function () { return 0; }); });
    ESR.kapsam(data, today, 0).forEach(function (r) { var i = ES.YAS.indexOf(ES.yasAd(r.yas)); V[i < 0 ? ES.YAS.length : i][DT.year(r.talep) - Y[0]]++; });
    var top = function (a) { return a.reduce(function (x, y) { return x + y; }, 0); }, L = adlar.map(function (a, i) { return { ad: a, v: V[i], top: top(V[i]) }; });
    var g = L[0].top + L[1].top;
    return { Y: Y, L: L, tot: { ad: 'TOPLAM', v: Y.map(function (y, j) { return top(V.map(function (r) { return r[j]; })); }), top: top(L.map(function (s) { return s.top; })) }, girilen: g };
  };

  /** Excel’e aktarmanın İstatistikler sayfasına giden bölümler · liste: (başlık, sütunlar, satırlar) → satırlar */
  ESR.excel = function (data, today, liste) {
    var R = ESR.red(data, today, 0), B = ESR.bagisci(data, today, 0), Y = ESR.hastaYas(data, today), ST = ['Toplam', 'Geçici red', 'Kalıcı red', 'Girilmemiş'], out = [];
    var sr = function (o) { return [o.ad, o.n, o.gecici, o.kalici, o.bos]; }, ek = function (L) { L.forEach(function (x) { out.push(x); }); };
    ek(liste('Hasta yaşı (talep yılına göre)', [''].concat(Y.Y.map(String), ['TOPLAM']), Y.L.concat([Y.tot]).map(function (s) { return [s.ad].concat(s.v, [s.top]); })));
    if (R.n) {
      ek(liste('Red durumu: sonuca göre (her eşleşme bir kez)', ['Sonuç'].concat(ST), R.durum.concat([R.top]).map(sr)));
      ek(liste('Red durumu: nedene göre', ['Neden'].concat(ST), R.neden.concat([R.top]).map(sr)));
      ek(liste('Red durumu: talep yılına göre', ['Yıl'].concat(ST), R.yillar.concat([R.top]).map(sr)));
      ek(liste('Tıbbi red: talep yılına göre', ['Yıl'].concat(ST), R.tibbiYillar.concat([R.tibbi.top]).map(sr)));
      if (R.tibbi.aciklama.length) ek(liste('Tıbbi red açıklamaları', ['Açıklama'].concat(ST), R.tibbi.aciklama.map(sr)));
    }
    if (B.kan.n) ek(liste('Bağışçı kan grubu (kişi başına bir kez)', ['Kan grubu', 'Bağışçı', 'Erkek', 'Kadın'], B.kan.L.filter(function (x) { return x.n; }).map(function (x) { return [x.ad, x.n, x.e, x.k]; }).concat([['Girilmemiş', B.kan.bos, '', '']])));
    if (B.dogumBilinen) ek(liste('Kadın bağışçılarda doğum ve düşük sayısı', ['Sayı', 'Doğum', 'Düşük'], DGRUP.map(function (a, i) { return [a, B.dogum.L[i].n, B.dusuk.L[i].n]; }).concat([['Girilmemiş', B.dogum.bos, B.dusuk.bos]])));
    return out;
  };

  root.ESR = ESR;
  if (typeof module !== 'undefined' && module.exports) module.exports = ESR;
})(typeof window !== 'undefined' ? window : globalThis);
