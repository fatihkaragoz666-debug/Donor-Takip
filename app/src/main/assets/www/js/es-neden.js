/* Donör Takip – Eşleşmenin kapanma nedenleri: Vazgeçme ve Sistem İnaktivasyonu alt başlıkları, kamuoyu etkisinin sebepleri (ESN).
 * Başlıklar ve listeler js/eslesme.js’te (ES.sonucAd, ES.nedenAd, ES.nedenListe). Kurallar: docs/es-neden.md
 *
 * Kapsam   öbür eşleşme istatistikleriyle aynı (ESR.kapsam): devrettiklerimiz hariç, talep yılına göre.
 * Nedenler sonucu Vazgeçme olan kayıtlar vazgeçme, Sistem İnaktivasyonu olanlar inaktivasyon tablosunda; her kayıt bir kez, nedeni yazılmamışlar ayrı satırda.
 * Kamuoyu  nedeni “Kamuoyu Olumsuz Etkileri” olan kayıtlar ve yazılan sebepler (nedenAc); büyük / küçük harf ve boşluk farkı gözetilmez. */
(function (root) {
  'use strict';
  var DT = root.DT, ES = root.ES, ESN = {};
  var S = function (v) { return v == null ? '' : String(v); }, bir = function (v) { return S(v).replace(/\s+/g, ' ').trim(); };
  ESN.NEDENSIZ = 'Neden girilmemiş';
  ESN.sebep = function (r) { return bir(r.nedenAc); };
  /** L: eşleşmeler, yilI: kaydın yıl sırası (yoksa hepsi 0), nY: yıl sayısı
   *  → { vaz: { L: [{ ad, n, v: [yıl] }], n, v, bos }, ina: {…}, kamu: { n, v, L: [{ ad, n, v, son: en yeni talep }], bos, kayit: [r] } } */
  ESN.hesap = function (L, yilI, nY) {
    nY = nY || 1;
    var sif = function () { var a = []; for (var i = 0; i < nY; i++) a.push(0); return a; };
    var kova = function () { return { M: {}, n: 0, v: sif(), bos: 0 }; }, V = kova(), I = kova(), K = { M: {}, n: 0, v: sif(), bos: 0, kayit: [] };
    var ekle = function (o, k, ad, i) { var x = o.M[k] || (o.M[k] = { ad: ad, n: 0, v: sif() }); x.n++; x.v[i]++; return x; };
    (L || []).forEach(function (r) {
      var i = yilI ? yilI(r) : 0, s = ES.sonucAd(r.durum), o = s === ES.VAZGECME ? V : s === ES.INAKTIF ? I : null, nd = ES.nedenAd(r.neden);
      if (o) { o.n++; o.v[i]++; if (nd) ekle(o, nd, nd, i); else { o.bos++; ekle(o, '', ESN.NEDENSIZ, i); } }
      if (nd !== ES.KAMUOYU) return;
      K.n++; K.v[i]++; K.kayit.push(r);
      var sb = ESN.sebep(r); if (!sb) { K.bos++; return; }
      var x = ekle(K, DT.fold(sb), sb, i); if (typeof r.talep === 'number' && !(x.son >= r.talep)) { x.son = r.talep; x.ad = sb; }   // gösterilen yazılış: en yeni kaydınki
    });
    var bitir = function (o) {
      o.L = Object.keys(o.M).map(function (k) { return o.M[k]; }).sort(function (a, b) { return (a.ad === ESN.NEDENSIZ) - (b.ad === ESN.NEDENSIZ) || b.n - a.n || a.ad.localeCompare(b.ad, 'tr'); }); delete o.M; return o;
    };
    K.kayit.sort(function (a, b) { return (b.talep || 0) - (a.talep || 0); });
    return { vaz: bitir(V), ina: bitir(I), kamu: bitir(K) };
  };
  /** yıllara göre, bütün tablo · Y: yıllar */
  ESN.stats = function (data, today) {
    var Y = ES.yillar(data, today), R = ESN.hesap(root.ESR.kapsam(data, today, 0), function (r) { return DT.year(r.talep) - Y[0]; }, Y.length);
    R.Y = Y; return R;
  };
  /** sebep kutusunun önerileri: daha önce yazılmış sebepler, en çok geçen üstte (aynı sebep aynı yazılsın, istatistikte birleşsin) */
  ESN.sebepler = function (kayitlar) { return ESN.hesap((kayitlar || []).filter(ES.kamuoyuMu)).kamu.L.map(function (x) { return x.ad; }); };
  var satir = function (x) { return { ad: x.ad, v: x.v, top: x.n }; };
  ESN.satirlar = function (o, ad) { return { L: o.L.map(satir), top: { ad: ad || 'TOPLAM', v: o.v, top: o.n } }; };
  /** Excel › İstatistikler (yt: yıl sütunlu tablo, liste: düz tablo; ES.exportXlsx verir) */
  ESN.excel = function (data, today, yt, liste) {
    var R = ESN.stats(data, today), out = [];
    [['Vazgeçme nedenleri', R.vaz], ['Sistem inaktivasyonu nedenleri', R.ina]].forEach(function (z) { if (!z[1].n) return; var t = ESN.satirlar(z[1]); out = out.concat(yt(z[0], t.L, t.top)); });
    if (R.kamu.n) out = out.concat(yt(ES.KAMUOYU, [{ ad: 'Eşleşme', v: R.kamu.v, top: R.kamu.n }]),
      liste(ES.KAMUOYU + ': yazılan sebepler', ['Sebep', 'Eşleşme', 'En yeni talep'], R.kamu.L.map(function (x) { return [x.ad, x.n, x.son != null ? { v: x.son, s: 1 } : '']; }).concat(R.kamu.bos ? [['Sebep yazılmamış', R.kamu.bos, '']] : [])));
    return out;
  };
  root.ESN = ESN;
  if (typeof module !== 'undefined' && module.exports) module.exports = ESN;
})(typeof window !== 'undefined' ? window : globalThis);
