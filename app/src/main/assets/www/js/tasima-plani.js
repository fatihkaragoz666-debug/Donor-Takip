/* Donör Takip – Haftalık ürün taşıma tablosu (UTP): Koordinasyon · Mihmandarlık › Planlama › Taşıma tablosu.
 *
 * Birim her hafta “28ARALIK-1OCAK TAŞIMA” gibi bir Excel tablosu hazırlıyordu: haftanın taşımaları sırayla (hasta kodu, barkod, yöntem, merkezler ve
 * illeri, tarih, şehir içi / dışı, personel, ulaşım aracı, durum) ve ikinci sayfada gün × toplama ili sayımı. Burada aynı tablo planlamadan dolar:
 *
 *   UTP.satirlar(L)     belgelerden (js/kurye-belge.js › KBL.belge: uygulamadaki planlama ile kitabın iş listesinin birleşimi) tablo satırları
 *   UTP.ozet(R)         gün × toplama ili × ŞD / Şİ sayımı (yurt içi) ve yurt dışı sayısı
 *   UTP.pdfModel(H, o)  haftalar → PDF (js/pdf-rapor.js): her hafta yeni sayfada, sütunlar birimin tablosundaki sırayla · UTP.xlsx(H): aynı tablo Excel
 *   UTP.Ekran(A)        Planlama sayfasındaki görünüm
 *
 * İstanbul’un iki yakası ayrı yazılır (ANADOLU, AVRUPA) ve yakalar arası taşıma şehir dışı (ŞD) sayılır: birimin tablosundaki kural budur. Yaka, merkezin
 * ilçesinden bulunur. Yurt dışına giden üründe il ve Şİ/ŞD boştur. İptal edilmiş ya da ertelenmiş iş emri tabloya girmez, sayısı yazılır. */
(function (root) {
  'use strict';
  var DT = root.DT, UTP = {};
  var S = function (v) { return v == null ? '' : String(v); }, bos = function (v) { return S(v).replace(/\s+/g, ' ').trim(); }, ank = function (v) { return DT.normKey(bos(v)); };
  var buyuk = function (v) { return bos(v).toLocaleUpperCase('tr-TR'); };
  UTP.AD = 'Haftalık Ürün Taşıma Planı';
  // [anahtar, başlık, genişlik payı (birimin tablosundaki sütun oranları; durum daraltıldı, personel ve ulaşım aracı genişledi), ortalı mı]
  UTP.SUTUN = [['sira', '#', 4.6, 1], ['hasta', 'HASTA KODU', 14], ['barkod', 'BARKOD NUMARASI', 21.5], ['yontem', 'YÖNTEM', 16], ['tm', 'TOPLAMA MERKEZİ', 37], ['tmIl', 'TM İL', 14.5], ['nm', 'NAKİL MERKEZİ', 42], ['nmIl', 'NM İL', 14.5],
    ['tarih', 'TARİH', 14.5, 1], ['sisd', 'Şİ/ŞD', 7, 1], ['personel', 'PERSONEL', 27], ['arac', 'ULAŞIM ARACI', 24.5], ['durum', 'DURUM', 21]];
  var TEK = { sira: 1, hasta: 1, barkod: 1, tmIl: 1, nmIl: 1, tarih: 1, sisd: 1 };   // bölünmeyen sütunlar: sığmazsa yazı küçülür

  /* ---------------- il ve yaka ---------------- */
  var ANADOLU = {}; 'ADALAR ATASEHIR BEYKOZ CEKMEKOY KADIKOY KARTAL MALTEPE PENDIK SANCAKTEPE SULTANBEYLI SILE TUZLA UMRANIYE USKUDAR'.split(' ').forEach(function (x) { ANADOLU[x] = 1; });
  var ilceler = null;
  function yaka(ilce) {
    var a = ank(ilce); if (!a) return ''; if (ANADOLU[a]) return 'ANADOLU';
    if (!ilceler) { ilceler = {}; (root.IL ? root.IL.ilceler('İstanbul') : []).forEach(function (x) { ilceler[ank(x)] = 1; }); }
    return ilceler[a] ? 'AVRUPA' : '';
  }
  /** tablodaki il: İstanbul’da yaka (önce yazının kendisinden, sonra merkezin ilçesinden, sonra adındaki ilçeden); bulunamazsa İSTANBUL */
  UTP.il = function (il, ilce, ad, guz) {
    var a = ank(il); if (!a) return '';
    if (/ANADOLU/.test(a)) return 'ANADOLU'; if (/AVRUPA/.test(a)) return 'AVRUPA'; if (a !== 'ISTANBUL') return buyuk(il);
    var y = yaka(ilce); if (y) return y;
    ank(ad).split(/[^A-Z0-9]+/).some(function (w) { return (y = w === 'FATIH' ? '' : yaka(w)); }); if (y) return y;
    var m = /istanbul\s*\((avrupa|anadolu)\)/.exec(DT.fold(guz)); return m ? m[1].toUpperCase() : 'İSTANBUL';
  };
  UTP.sisd = function (a, b) { return !a || !b || (a === b && a === 'İSTANBUL') || (a !== b && (a === 'İSTANBUL' || b === 'İSTANBUL') && /^(İSTANBUL|ANADOLU|AVRUPA)$/.test(a) && /^(İSTANBUL|ANADOLU|AVRUPA)$/.test(b)) ? '' : a === b ? 'Şİ' : 'ŞD'; };

  /* ---------------- satırlar ---------------- */
  function arac(B) {
    var a = B.alan, tek = function (on, tur) { var k = bos(a[on + 'k']), s = a[on + 'ks'] && a[on + 'ks'] !== '-' ? a[on + 'ks'] + (a[on + 'vs'] && a[on + 'vs'] !== '-' ? '–' + a[on + 'vs'] : '') : ''; var f = bos(a[on + 'f']).replace(/^-$/, ''); if (k === '-') k = ''; if (!k && !(tur === 'ucak' && f)) return ''; return tur === 'kara' ? 'Karayolu' + (/–/.test(s) ? ' ' + s : '') : [tur === 'ucak' ? f : '', k, s].filter(Boolean).join(' '); };
    var L = [tek('a1', B.tur1), tek('a2', B.tur2)].filter(Boolean); if (L.length) return L.filter(function (x, i) { return L.indexOf(x) === i; }).join(' + ');
    var v = bos(B.is.vas) || bos(B.atama && B.atama.vas); return v ? v.charAt(0).toLocaleUpperCase('tr-TR') + v.slice(1).toLocaleLowerCase('tr-TR') : '';
  }
  /** L: [KBL.belge sonucu] → { R: [satır], disi: tabloya girmeyen iptal / erteleme sayısı } · gün, sonra yurt dışı, sonra Takip No sırasıyla */
  UTP.satirlar = function (L) {
    var disi = 0, KBL = root.KBL, R = [];
    L.forEach(function (B) {
      if (!B || B.gun == null) return; if (B.durum === 'iptal' || B.durum === 'ertele') { disi++; return; }
      var a = B.alan, at = B.atama, yd = B.yurtDisi, guz = bos(B.is.guz), gp = guz.split(/\s-\s/);
      var tmIl = UTP.il(a.tmIl || (KBL.guzergah(guz) || [])[0], a.tmIlce, a.tmAd, gp[0]), nmIl = yd ? '' : UTP.il(a.nmIl || (KBL.guzergah(guz) || [])[1], a.nmIlce, a.nmAd, gp[1]);
      var kisi = [B.ilkAd ? KBL.adYaz(B.ilkAd) : '', bos(a.kAd + ' ' + a.kSoyad)].filter(Boolean);
      R.push({ gun: B.gun, hasta: bos(a.hasta), barkod: bos(a.donor), yontem: bos(a.urun), tm: bos(a.tmAd), tmIl: tmIl, nm: bos(a.nmAd) || (yd ? 'YURT DIŞI' : ''), nmIl: nmIl, tarih: DT.fmt(B.gun), sisd: yd ? '' : UTP.sisd(tmIl, nmIl), yd: yd, personel: kisi.join(' / '), arac: arac(B),
        durum: B.durum === 'teslim' ? 'Teslim edildi' : at && at.toplandi ? 'Toplandı' : yd ? 'Yurt dışı' : kisi.length ? 'Personel atandı' : 'Personel atanmadı', bitti: B.durum === 'teslim', kuryesiz: !kisi.length && !yd && B.durum !== 'teslim', no: bos(B.no), kayit: at ? at.i : null, anahtar: B.anahtar, _s: (yd ? '0' : '1') + (bos(B.no) || '~' + bos(a.hasta)) });
    });
    R.sort(function (x, y) { return x.gun - y.gun || (x._s < y._s ? -1 : x._s > y._s ? 1 : 0); }); R.forEach(function (r, i) { r.sira = i + 1; });
    return { R: R, disi: disi };
  };
  UTP.say = function (R) { var n = function (f) { return R.filter(f).length; }; return { top: R.length, yi: n(function (r) { return !r.yd; }), yd: n(function (r) { return r.yd; }), sd: n(function (r) { return r.sisd === 'ŞD'; }), si: n(function (r) { return r.sisd === 'Şİ'; }), kuryesiz: n(function (r) { return r.kuryesiz; }) }; };
  /** gün × toplama ili × ŞD / Şİ (birimin ikinci sayfasındaki sayım) → { kol: [{ il, t }], gun: [{ gun, v: [sayı], top, yd }], top: [sayı], genel, yd } */
  UTP.ozet = function (R) {
    var K = {}, G = {}; R.forEach(function (r) { G[r.gun] = G[r.gun] || { gun: r.gun, k: {}, top: 0, yd: 0 }; if (r.yd) { G[r.gun].yd++; return; } var k = (r.tmIl || 'İL YAZILMAMIŞ') + '|' + r.sisd; K[k] = 1; G[r.gun].k[k] = (G[r.gun].k[k] || 0) + 1; G[r.gun].top++; });
    var kol = Object.keys(K).map(function (k) { var p = k.split('|'); return { k: k, il: p[0], t: p[1] }; }).sort(function (x, y) { return x.il.localeCompare(y.il, 'tr') || (x.t === 'ŞD' ? -1 : 1) - (y.t === 'ŞD' ? -1 : 1); });
    var gun = Object.keys(G).map(Number).sort(function (x, y) { return x - y; }).map(function (g) { var q = G[g]; return { gun: g, v: kol.map(function (c) { return q.k[c.k] || 0; }), top: q.top, yd: q.yd }; });
    var tp = function (f) { return gun.reduce(function (t, g) { return t + f(g); }, 0); };
    return { kol: kol, gun: gun, top: kol.map(function (c, i) { return tp(function (g) { return g.v[i]; }); }), genel: tp(function (g) { return g.top; }), yd: tp(function (g) { return g.yd; }) };
  };
  /** “28 Aralık 2026 – 3 Ocak 2027”, aynı yılda “4 – 10 Ocak 2027” */
  UTP.aralik = function (bas, bit) { var a = DT.parts(bas), b = DT.parts(bit), A = DT.AYLAR; return a.y !== b.y ? a.d + ' ' + A[a.m - 1] + ' ' + a.y + ' – ' + b.d + ' ' + A[b.m - 1] + ' ' + b.y : (a.m === b.m ? a.d : a.d + ' ' + A[a.m - 1]) + ' – ' + b.d + ' ' + A[b.m - 1] + ' ' + b.y; };
  UTP.sayYazi = function (s) { return s.top + ' taşıma · ' + s.yi + ' yurt içi (' + s.sd + ' ŞD, ' + s.si + ' Şİ)' + (s.yd ? ' · ' + s.yd + ' yurt dışı' : ''); };

  /* ---------------- PDF ---------------- */
  var RENK = { cizgi: '#3B4656', gun: '#101828', bas: '#1F3A5F', si: '#F4B183', siKoyu: '#7A3300', yd: '#EEF1F5', yazi: '#101828', gri: '#5D6B7E', top: '#E8EDF3' };
  function hafta(doc, H) {
    var F = root.PDFR, gen = F.width, X0 = 24, W = doc.W - 48, alt = doc.H - 40, top = UTP.SUTUN.reduce(function (t, c) { return t + c[2]; }, 0), cw = UTP.SUTUN.map(function (c) { return W * c[2] / top; }), pad = 3.2, fs = 7.4, lh = 9, say = UTP.say(H.R), sayfa = 0;
    var kutu = function (x, y, w, h, renk, kal) { doc.line(x, y, x + w, y, renk, kal); doc.line(x, y + h, x + w, y + h, renk, kal); doc.line(x, y, x, y + h, renk, kal); doc.line(x + w, y, x + w, y + h, renk, kal); };
    var yaz = function (t, x, w, y, boy, kalin, renk, ort) { var tw = gen(t, boy, kalin); while (tw > w - (ort ? 2 : pad * 2 - 1) && boy > 4.6) { boy -= 0.2; tw = gen(t, boy, kalin); } doc.text(t, ort ? x + (w - tw) / 2 : x + pad, y, boy, kalin, renk); };
    var sayfaAc = function () {
      if (sayfa++) doc.newPage(true);   // ilk sayfayı ‘ciz’ bloğu açar
      doc.rect(X0, 22, 3.5, 25, '#C8102E');
      doc.text(buyuk(UTP.AD), X0 + 11, 33, 13.5, true, RENK.bas); doc.text(UTP.aralik(H.bas, H.bas + 6) + (sayfa > 1 ? ' (devam)' : ''), X0 + 11, 45.5, 10, true, RENK.yazi);
      var sg = UTP.sayYazi(say); doc.text(sg, X0 + W - gen(sg, 8.4, true), 45.5, 8.4, true, RENK.yazi);
      doc.y = 55;
    };
    var baslik = function () {
      var x = X0, h = 19; doc.rect(X0, doc.y, W, h, RENK.bas);
      UTP.SUTUN.forEach(function (c, i) { yaz(c[1], x, cw[i], doc.y + 12.4, 7.2, true, '#ffffff', !!c[3]); if (i) doc.line(x, doc.y, x, doc.y + h, '#8FA3BF', 0.5); x += cw[i]; });
      kutu(X0, doc.y, W, h, RENK.cizgi, 0.7); doc.y += h;
    };
    sayfaAc(); baslik();
    if (!H.R.length) { doc.text('Bu hafta ürün taşıma planlanmadı.', X0 + pad, doc.y + 15, 9, false, RENK.gri); doc.y += 24; }
    H.R.forEach(function (r, ri) {
      var ic = UTP.SUTUN.map(function (c, i) { return TEK[c[0]] ? [S(r[c[0]])] : F.wrap(S(r[c[0]]), cw[i] - pad * 2, fs, c[0] !== 'durum', 4); }), n = Math.max.apply(null, ic.map(function (L) { return L.length; })), h = Math.max(23, n * lh + 7), x = X0;
      if (doc.y + h > alt) { doc.line(X0, doc.y, X0 + W, doc.y, RENK.cizgi, 0.7); sayfaAc(); baslik(); }
      UTP.SUTUN.forEach(function (c, i) {
        var L = ic[i], si = c[0] === 'sisd' && r.sisd === 'Şİ'; if (si) doc.rect(x, doc.y, cw[i], h, RENK.si); else if (r.yd && (c[0] === 'nmIl' || c[0] === 'sisd')) doc.rect(x, doc.y, cw[i], h, RENK.yd);
        L.forEach(function (t, k) { yaz(t, x, cw[i], doc.y + (h - L.length * lh) / 2 + (k + 1) * lh - 2.3, fs, c[0] !== 'durum', si ? RENK.siKoyu : c[0] === 'durum' ? RENK.gri : RENK.yazi, !!c[3]); });
        doc.line(x, doc.y, x, doc.y + h, RENK.cizgi, 0.6); x += cw[i];
      });
      doc.line(x, doc.y, x, doc.y + h, RENK.cizgi, 0.6);
      var yeniGun = ri && H.R[ri - 1].gun !== r.gun; doc.line(X0, doc.y, X0 + W, doc.y, yeniGun ? RENK.gun : RENK.cizgi, yeniGun ? 1.7 : 0.6);   // gün değişince kalın çizgi
      doc.y += h; doc.line(X0, doc.y, X0 + W, doc.y, RENK.cizgi, 0.6);
    });
    if (H.disi) { doc.text('İptal edilmiş ya da ertelenmiş ' + H.disi + ' iş emri tabloya alınmadı.', X0, doc.y + 11, 7.2, false, RENK.gri); doc.y += 13; }
    if (!H.R.length) return;
    // gün × toplama ili sayımı
    var Z = UTP.ozet(H.R), ilk = 92, son = 46, n = Z.kol.length, kw = n ? Math.min(46, (W - ilk - son * 2) / n) : 0, dik = Z.kol.some(function (c) { return gen(c.il, 6.8, true) > kw * (Z.kol.filter(function (q) { return q.il === c.il; }).length) - 4; }), bh = dik ? 58 : 16, rh = 17, gerek = 30 + bh + 14 + rh * (Z.gun.length + 1);
    if (doc.y + gerek > alt + 6) sayfaAc(); else doc.y += 14;
    doc.text('Günlere ve toplama iline göre taşıma sayısı', X0, doc.y + 9, 9.6, true, RENK.bas); doc.y += 15;
    var y0 = doc.y, TW = ilk + kw * n + son * 2, x = X0 + ilk; doc.rect(X0, y0, TW, bh + 14, RENK.bas); doc.text('TARİH', X0 + pad, y0 + bh + 9.6, 7.2, true, '#ffffff');
    for (var i = 0; i < n;) {
      var j = i; while (j < n && Z.kol[j].il === Z.kol[i].il) j++;
      var gw = kw * (j - i), t = Z.kol[i].il; if (dik) { var b = 7; while (gen(t, b, true) > bh - 8 && b > 5) b -= 0.2; doc.text(t, x + gw / 2 + b * 0.36, y0 + bh - 4, b, true, '#ffffff', 90); } else yaz(t, x, gw, y0 + 11, 6.8, true, '#ffffff', true);
      for (var k = i; k < j; k++) yaz(Z.kol[k].t || '–', x + (k - i) * kw, kw, y0 + bh + 9.6, 7, true, Z.kol[k].t === 'Şİ' ? RENK.si : '#ffffff', true);
      doc.line(x, y0, x, y0 + bh + 14, '#8FA3BF', 0.5); x += gw; i = j;
    }
    [x, x + son].forEach(function (q) { doc.line(q, y0, q, y0 + bh + 14, '#8FA3BF', 0.5); });
    yaz('YURT İÇİ', x, son, y0 + bh + 9.6, 6.8, true, '#ffffff', true); yaz('YURT DIŞI', x + son, son, y0 + bh + 9.6, 6.8, true, '#ffffff', true); doc.y = y0 + bh + 14;
    var sat = function (ad, v, tp, yd, kalin) {
      if (kalin) doc.rect(X0, doc.y, TW, rh, RENK.top); var y = doc.y + 11.6; doc.text(ad, X0 + pad, y, 7.4, true, RENK.yazi);
      v.forEach(function (q, i) { if (q && Z.kol[i].t === 'Şİ' && !kalin) doc.rect(X0 + ilk + i * kw, doc.y, kw, rh, RENK.si); if (q) yaz(S(q), X0 + ilk + i * kw, kw, y, 8, true, RENK.yazi, true); });
      yaz(S(tp), X0 + ilk + n * kw, son, y, 8, true, RENK.yazi, true); if (yd || kalin) yaz(S(yd), X0 + ilk + n * kw + son, son, y, 8, true, RENK.yazi, true);
      [0].concat(Z.kol.map(function (c, i) { return ilk + i * kw; }), [ilk + n * kw, ilk + n * kw + son, TW]).forEach(function (q) { doc.line(X0 + q, doc.y, X0 + q, doc.y + rh, RENK.cizgi, 0.5); }); doc.line(X0, doc.y, X0 + TW, doc.y, RENK.cizgi, 0.5); doc.y += rh; doc.line(X0, doc.y, X0 + TW, doc.y, RENK.cizgi, 0.5);
    };
    Z.gun.forEach(function (g) { sat(DT.fmt(g.gun) + ' ' + DT.GUNLER[DT.weekday(g.gun) - 1], g.v, g.top, g.yd); }); sat('Genel toplam', Z.top, Z.genel, Z.yd, true);
  }
  /** H: [{ bas (haftanın pazartesisi), R, disi }] → PDFR.build modeli */
  UTP.pdfModel = function (H, o) {
    o = o || {}; var ilk = H[0].bas, son = H[H.length - 1].bas + 6, n = H.reduce(function (t, h) { return t + h.R.length; }, 0);
    return { title: UTP.AD, period: UTP.aralik(ilk, son), ozet: (H.length > 1 ? H.length + ' hafta · ' : '') + (H.length > 1 ? n + ' taşıma' : UTP.sayYazi(UTP.say(H[0].R))), dosya: UTP.dosya(ilk, son), belge: true, landscape: true, footer: 'Donör Takip · Koordinasyon Mihmandarlık' + (o.zaman ? ' · ' + o.zaman : ''),
      blocks: H.map(function (h) { return { type: 'ciz', ciz: function (doc) { hafta(doc, h); } }; }), info: [], notlar: [] };
  };
  UTP.dosya = function (a, b) { var t = function (g) { var p = DT.parts(g), i = function (v) { return (v < 10 ? '0' : '') + v; }; return i(p.d) + '-' + i(p.m) + '-' + p.y; }; return 'Urun_Tasima_Plani_' + t(a) + '_' + t(b); };
  /** aynı tablo Excel: hafta başına iki sayfa (liste, sayım) → XLSXIO.buildXlsx sayfaları */
  UTP.xlsx = function (H) {
    var out = [], bas = function (v) { return { v: v, s: 2 }; }, met = function (v) { return { v: v, s: 4 }; };
    H.forEach(function (h) {
      var p = DT.parts(h.bas), ek = H.length > 1 ? ' ' + p.d + '.' + p.m : '', Z = UTP.ozet(h.R), hg = []; hg[0] = 24;
      out.push({ name: 'Taşıma' + ek, cols: UTP.SUTUN.map(function (c) { return Math.max(5, Math.round(c[2])); }), heights: hg, freezeRow: 1, filterRow: 1,
        rows: [UTP.SUTUN.map(function (c) { return bas(c[1]); })].concat(h.R.map(function (r) { return UTP.SUTUN.map(function (c) { return c[0] === 'tarih' ? { v: r.gun, s: 1 } : c[0] === 'sira' ? r.sira : met(r[c[0]]); }); })) });
      out.push({ name: 'Sayım' + ek, cols: [14].concat(Z.kol.map(function () { return 13; }), [11, 11]), rows: [[bas('TARİH')].concat(Z.kol.map(function (c) { return bas(c.il + (c.t ? ' ' + c.t : '')); }), [bas('YURT İÇİ'), bas('YURT DIŞI')])]
        .concat(Z.gun.map(function (g) { return [{ v: g.gun, s: 1 }].concat(g.v.map(function (q) { return q || ''; }), [g.top, g.yd || '']); }), [[{ v: 'Genel toplam', s: 9 }].concat(Z.top.map(function (q) { return { v: q, s: 13 }; }), [{ v: Z.genel, s: 13 }, { v: Z.yd, s: 13 }])]) });
    });
    return out;
  };

  /* ---------------- ekran: Planlama › Taşıma tablosu ----------------
   * A: { h, num, I, bas() (seçili haftanın pazartesisi), bugun(), haftaCubuk(bas), planBelgeler(from, to) → { L, kitap } | null (kaynak açılıyor), belgeYolu(anahtar), uret(model | null, sayfalar), toast } */
  UTP.Ekran = function (A) {
    var h = A.h, E = {};
    // seçili haftanın satırları; planlanan haftalar: bu haftadan başlayarak taşıması olan bütün haftalar (26 hafta ileriye)
    function haftaAl(bas) { var q = A.planBelgeler(bas, bas + 6); if (!q) return null; var s = UTP.satirlar(q.L); return { bas: bas, R: s.R, disi: s.disi, kitap: q.kitap }; }
    function planli() {
      var b = DT.weekStart(A.bugun()), q = A.planBelgeler(b, b + 26 * 7 - 1), G = {}; if (!q) return [];
      q.L.forEach(function (B) { if (B.gun == null) return; var w = DT.weekStart(B.gun); (G[w] = G[w] || []).push(B); });
      return Object.keys(G).map(Number).sort(function (x, y) { return x - y; }).map(function (w) { var s = UTP.satirlar(G[w]); return { bas: w, R: s.R, disi: s.disi }; }).filter(function (x) { return x.R.length; });
    }
    E.html = function (bas) {
      var H = haftaAl(bas), o = A.haftaCubuk(bas); if (!H) return o + '<div class="card pad muted">Tablo hazırlanıyor…</div>';
      var P = planli(), s = UTP.say(H.R), kisa = function (g) { var p = DT.parts(g); return p.d + ' ' + DT.AYLAR[p.m - 1].slice(0, 3); };
      if (P.length) o += '<div class="chips utph" role="group" aria-label="Planlanan haftalar">' + P.map(function (w) { return '<button type="button" class="chip' + (w.bas === bas ? ' on' : '') + '" data-act="utHafta" data-v="' + w.bas + '"' + (w.bas === bas ? ' aria-current="true"' : '') + '>' + kisa(w.bas) + ' – ' + kisa(w.bas + 6) + ' · ' + w.R.length + '</button>'; }).join('') + '</div>';
      if (!H.R.length) return o + '<div class="card pad"><b>Bu hafta ürün taşıma planlanmadı</b><div class="small muted" style="margin-top:4px">Taşıma ya da toplama tarihi bu haftaya düşen iş emri girilince tablo kendiliğinden dolar.</div></div>';
      o += '<div class="summary">' + UTP.sayYazi(s) + (s.kuryesiz ? ' · ' + s.kuryesiz + ' taşımaya personel atanmadı' : '') + '</div>' +
        '<div class="btns" style="margin-bottom:8px"><button class="btn pri" data-act="utPdf" data-v="' + bas + '">' + A.I.doc + 'PDF yap</button><button class="btn xls" data-act="utXls" data-v="' + bas + '">' + A.I.down + 'Excel yap</button></div>' +
        (P.length > 1 ? '<button class="btn block" data-act="utPdf" data-v="hepsi" style="margin-bottom:10px">' + A.I.doc + 'Planlanan ' + P.length + ' haftayı tek PDF yap</button>' : '');
      var once = null, hucre = function (r, c) {
        var v = h(S(r[c[0]]));
        if (c[0] === 'personel' && !r.yd) { var yol = r.kayit != null ? '/kt/mih/ata/' + r.kayit : A.belgeYolu(r.anahtar); if (yol) return '<td><button type="button" class="utpk' + (r.personel ? '' : ' none') + '" data-act="goto" data-h="' + h(yol) + '" aria-label="Personel: ' + (r.personel ? v : 'atanmadı') + ', ' + h(r.hasta) + '">' + (v || 'Ata') + '</button></td>'; }
        return '<td' + (c[0] === 'sisd' && r.sisd === 'Şİ' ? ' class="utsi"' : c[3] ? ' class="ort"' : '') + '>' + v + '</td>';
      };
      o += '<div class="utkap" tabindex="0" role="region" aria-label="Haftalık taşıma tablosu"><table class="uttab"><thead><tr>' + UTP.SUTUN.map(function (c) { return '<th' + (c[3] ? ' class="ort"' : '') + '>' + c[1] + '</th>'; }).join('') + '</tr></thead><tbody>' +
        H.R.map(function (r) { var y = once != null && once !== r.gun; once = r.gun; return '<tr class="' + (y ? 'utgun' : '') + (r.bitti ? ' utbitti' : '') + '">' + UTP.SUTUN.map(function (c) { return hucre(r, c); }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
      var Z = UTP.ozet(H.R), grup = []; Z.kol.forEach(function (c) { var g = grup[grup.length - 1]; if (g && g.il === c.il) g.n++; else grup.push({ il: c.il, n: 1 }); });
      o += '<div class="sec-title">Günlere ve toplama iline göre</div><div class="utkap" tabindex="0" role="region" aria-label="Gün ve il sayımı"><table class="uttab utoz"><thead><tr><th rowspan="2">TARİH</th>' + grup.map(function (g) { return '<th class="ort" colspan="' + g.n + '">' + h(g.il) + '</th>'; }).join('') + '<th class="ort" rowspan="2">YURT İÇİ</th><th class="ort" rowspan="2">YURT DIŞI</th></tr><tr>' +
        Z.kol.map(function (c) { return '<th class="ort">' + (c.t || '–') + '</th>'; }).join('') + '</tr></thead><tbody>' + Z.gun.map(function (g) { return '<tr><td>' + DT.fmtShort(g.gun) + ' ' + DT.GUNLER[DT.weekday(g.gun) - 1] + '</td>' + g.v.map(function (q, i) { return '<td class="ort' + (q && Z.kol[i].t === 'Şİ' ? ' utsi' : '') + '">' + (q || '') + '</td>'; }).join('') + '<td class="ort"><b>' + g.top + '</b></td><td class="ort">' + (g.yd || '') + '</td></tr>'; }).join('') +
        '<tr class="uttop"><td>Genel toplam</td>' + Z.top.map(function (q) { return '<td class="ort">' + q + '</td>'; }).join('') + '<td class="ort">' + Z.genel + '</td><td class="ort">' + Z.yd + '</td></tr></tbody></table></div>';
      return o + (H.disi ? '<div class="note">İptal edilmiş ya da ertelenmiş ' + H.disi + ' iş emri tabloya alınmadı.</div>' : '') +
        '<div class="note">Tablo planlamadan kendiliğinden dolar: iş emirleri, tarihler ve personel Kurye Ataması’ndan' + (H.kitap ? ', merkez bilgileri ve seferler Organizasyon Talebi kitabından' : '') + ' gelir. Personel sütununa dokununca atama açılır. İstanbul’un iki yakası ayrı yazılır; yakalar arası taşıma şehir dışı sayılır.' +
        (H.kitap ? '' : ' Organizasyon Talebi kitabı Kurye belgesi sayfasında yüklenirse kitabın iş listesi ve uçuşlar da tabloya gelir.') + '</div>';
    };
    var sec = function (v) { return v === 'hepsi' ? planli() : [haftaAl(+v)]; };
    E.ACT = {
      utHafta: function (el) { A.haftaSec(+el.dataset.v); },
      utPdf: function (el) { var H = sec(el.dataset.v); if (!H.length || !H[0]) { A.toast('Tablo hazırlanıyor'); return; } A.uret('pdf', UTP.pdfModel(H, { zaman: DT.fmt(A.bugun()) + ' tarihli plan' }), null); },
      utXls: function (el) { var H = sec(el.dataset.v); if (!H.length || !H[0]) { A.toast('Tablo hazırlanıyor'); return; } A.uret('xlsx', UTP.pdfModel(H), UTP.xlsx(H)); }
    };
    return E;
  };

  root.UTP = UTP;
  if (typeof module !== 'undefined' && module.exports) module.exports = UTP;
})(typeof window !== 'undefined' ? window : globalThis);
