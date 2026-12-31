/* Donör Takip – Haftalık ürün taşıma tablosu (UTP): Koordinasyon · Mihmandarlık › Planlama › Taşıma tablosu.
 *
 * Birim her hafta “28ARALIK-1OCAK TAŞIMA” gibi bir Excel tablosu hazırlıyordu: haftanın taşımaları sırayla (hasta kodu, barkod, yöntem, merkezler ve
 * illeri, tarih, şehir içi / dışı, personel, ulaşım aracı, durum) ve ikinci sayfada gün × toplama ili özeti. Burada aynı tablo planlamadan dolar:
 *
 *   UTP.satirlar(L)     belgelerden (js/kurye-belge.js › KBL.belge: uygulamadaki planlama ile kitabın iş listesinin birleşimi) tablo satırları
 *   UTP.ozet(R)         gün × toplama ili × ŞD / Şİ sayımı (yurt içi) ve yurt dışı sayısı
 *   UTP.izgara(R, bas)  toplama ili × gün programı: her taşımanın nakil merkezi, kuryesi, hasta kodu (ekran, PDF ve Excel’in ikinci bölümü)
 *   UTP.elleBul / elleKoy  programa elle yazılan kurye adı (ve nakil merkezi): son yazılan geçerlidir, sonradan yapılan atama elle yazılanın yerine geçer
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
  /* ---------------- elle yazılan ad ----------------
   * E: { v: 1, L: [{ k: anahtar (iş emri), d: bağışçı, g: gün, kurye, plan: yazıldığı andaki planlama adı, nm, nmPlan, t }] } · yalnız bu cihazda.
   * Planlamadaki ad sonradan değiştiyse planlama geçerlidir (elle yazılan “eski” olarak bilinir); planlamada ad yoksa elle yazılan hep geçerlidir. */
  var bagisci = function (r) { var n = DT.noAnahtar(r.barkod); return /^\d{12}$/.test(n) ? n : r.hasta ? 'h' + ank(r.hasta).replace(/[^A-Z0-9]/g, '') : ''; };
  UTP.elleBos = function () { return { v: 1, L: [] }; };
  UTP.elleBul = function (E, r) { var L = (E && E.L) || [], b = bagisci(r); return L.filter(function (x) { return x.k === r.anahtar; })[0] || L.filter(function (x) { return b && x.d === b && x.g === r.gun; })[0] || null; };
  /** r: tablo satırı · v: { kurye, nm } (boş: elle yazılan kalkar) · dönüş: elle yazılan kaldı mı */
  UTP.elleKoy = function (E, r, v, zaman) {
    var e = UTP.elleBul(E, r), kurye = bos(v.kurye), nm = bos(v.nm); if (e) E.L.splice(E.L.indexOf(e), 1); if (ank(kurye) === ank(r.plan)) kurye = ''; if (ank(nm) === ank(r.nmPlan)) nm = '';
    if (!kurye && !nm) return false; E.L.push({ k: r.anahtar, d: bagisci(r), g: r.gun, kurye: kurye, plan: r.plan, nm: nm, nmPlan: r.nmPlan, t: zaman || 0 }); return true;
  };
  function elleUygula(r, E) {
    r.plan = r.personel; r.nmPlan = r.nm; var e = E ? UTP.elleBul(E, r) : null; if (!e) return r;
    if (e.kurye) { if (!r.plan || ank(e.plan) === ank(r.plan)) { r.personel = e.kurye; r.elle = true; if (r.kuryesiz) { r.kuryesiz = false; r.durum = 'Personel atandı'; } } else r.elleEski = e.kurye; }
    if (e.nm && (!r.nmPlan || ank(e.nmPlan) === ank(r.nmPlan))) { r.nm = e.nm; r.nmElle = true; }
    return r;
  }
  /** L: [KBL.belge sonucu] · o: { elle: elle yazılanlar, hepsi: iptal ve ertelenenler de (r.iptal) } → { R: [satır], disi: iptal / erteleme sayısı } · gün, sonra yurt dışı, sonra Takip No sırasıyla */
  UTP.satirlar = function (L, o) {
    o = o || {}; var disi = 0, KBL = root.KBL, R = [];
    L.forEach(function (B) {
      var ipt = B && (B.durum === 'iptal' || B.durum === 'ertele') ? B.durum : ''; if (!B || B.gun == null) return; if (ipt) { disi++; if (!o.hepsi) return; }
      var a = B.alan, at = B.atama, yd = B.yurtDisi, guz = bos(B.is.guz), gp = guz.split(/\s-\s/);
      var tmIl = UTP.il(a.tmIl || (KBL.guzergah(guz) || [])[0], a.tmIlce, a.tmAd, gp[0]), nmIl = yd ? '' : UTP.il(a.nmIl || (KBL.guzergah(guz) || [])[1], a.nmIlce, a.nmAd, gp[1]);
      var kisi = [B.ilkAd ? KBL.adYaz(B.ilkAd) : '', bos(a.kAd + ' ' + a.kSoyad)].filter(Boolean);
      R.push(elleUygula({ iptal: ipt, gun: B.gun, hasta: bos(a.hasta), barkod: bos(a.donor), yontem: bos(a.urun), tm: bos(a.tmAd), tmIl: tmIl, nm: bos(a.nmAd) || (yd ? 'YURT DIŞI' : ''), nmIl: nmIl, tarih: DT.fmt(B.gun), sisd: yd ? '' : UTP.sisd(tmIl, nmIl), yd: yd, personel: kisi.join(' / '), arac: arac(B),
        durum: ipt ? (ipt === 'iptal' ? 'İptal edildi' : 'Ertelendi') : B.durum === 'teslim' ? 'Teslim edildi' : at && at.toplandi ? 'Toplandı' : yd ? 'Yurt dışı' : kisi.length ? 'Personel atandı' : 'Personel atanmadı', bitti: B.durum === 'teslim', kuryesiz: !kisi.length && !yd && B.durum !== 'teslim', no: bos(B.no), kayit: at ? at.i : null, anahtar: B.anahtar, _s: (yd ? '0' : '1') + (bos(B.no) || '~' + bos(a.hasta)) }, o.elle));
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
  /** toplama ili × gün programı → { gun: [seri gün: pazartesi–cuma hep, hafta sonu yalnız taşıma varsa], il: [{ il, n, g: { gün: [satır] } }], top: [{ n, sd, si, yd }] (günlere göre), genel } */
  UTP.izgara = function (R, bas) {
    var I = {}, G = {}, i; bas = bas != null ? bas : R.length ? DT.weekStart(R[0].gun) : null; if (bas != null) for (i = 0; i < 5; i++) G[bas + i] = 1;
    R.forEach(function (r) { var k = r.tmIl || 'İL YAZILMAMIŞ', o = I[k] || (I[k] = { il: k, n: 0, g: {} }); o.n++; (o.g[r.gun] = o.g[r.gun] || []).push(r); G[r.gun] = 1; });
    var gun = Object.keys(G).map(Number).sort(function (x, y) { return x - y; });
    return { gun: gun, il: Object.keys(I).sort(function (x, y) { return x.localeCompare(y, 'tr'); }).map(function (k) { return I[k]; }), genel: R.length, top: gun.map(function (g) { var L = R.filter(function (r) { return r.gun === g; }), n = function (f) { return L.filter(f).length; }; return { n: L.length, sd: n(function (r) { return r.sisd === 'ŞD'; }), si: n(function (r) { return r.sisd === 'Şİ'; }), yd: n(function (r) { return r.yd; }) }; }) };
  };
  UTP.gunYazi = function (g) { var p = DT.parts(g); return p.d + ' ' + DT.AYLAR[p.m - 1] + ' ' + DT.GUNLER[DT.weekday(g) - 1]; };
  UTP.kuryeYazi = function (r) { return r.personel || (r.yd ? 'Yurt dışı kuryesi' : 'Personel atanmadı'); };
  UTP.topYazi = function (t) { return [t.sd ? t.sd + ' ŞD' : '', t.si ? t.si + ' Şİ' : '', t.yd ? t.yd + ' YD' : ''].filter(Boolean).join(' · '); };
  var ekYazi = function (r) { return [r.hasta, r.yd ? 'YD' : r.sisd, r.arac].filter(Boolean).join(' · '); };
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
    program(doc, H, sayfaAc);
  }
  // toplama ili × gün programı: hücrede her taşımanın nakil merkezi, kuryesi ve hasta kodu; soldaki şerit ŞD (lacivert), Şİ (turuncu), yurt dışı (gri)
  function program(doc, H, sayfaAc) {
    var F = root.PDFR, gen = F.width, Z = UTP.izgara(H.R, H.bas), X0 = 24, W = doc.W - 48, alt = doc.H - 40, ilk = 70, son = 40, n = Z.gun.length, kw = (W - ilk - son) / n, ic = kw - 13, SER = { sd: '#1F3A5F', si: '#E07B39', yd: '#8A94A3' };
    var yaz = function (t, x, w, y, boy, kalin, renk, ort) { while (gen(t, boy, kalin) > w && boy > 4.8) boy -= 0.2; doc.text(t, ort ? x + (w - gen(t, boy, kalin)) / 2 : x, y, boy, kalin, renk); };
    var dik = function (y0, y1, renk) { var x = X0; doc.line(x, y0, x, y1, renk, 0.6); x += ilk; for (var i = 0; i <= n; i++) { doc.line(x, y0, x, y1, renk, 0.6); x += kw; } doc.line(X0 + W, y0, X0 + W, y1, renk, 0.6); };
    var blok = function (r) { var m = F.wrap(r.nm + (r.nmIl ? ' (' + r.nmIl + ')' : '') || 'Nakil merkezi yazılmamış', ic, 6.7, false, 4), k = F.wrap(UTP.kuryeYazi(r), ic, 7.6, true, 2), e = F.wrap(ekYazi(r), ic, 6.2, false, 3); return { r: r, m: m, k: k, e: e, h: m.length * 7.8 + k.length * 8.8 + e.length * 7.4 + 8 }; };
    var bas = function (devam) {
      doc.text('Günlere ve toplama iline göre taşıma programı' + (devam ? ' (devam)' : ''), X0, doc.y + 9, 10, true, RENK.bas);
      var x = X0 + W; [['Yurt dışı', SER.yd], ['Şehir içi', SER.si], ['Şehir dışı', SER.sd]].forEach(function (z) { x -= gen(z[0], 7, false) + 14; doc.rect(x, doc.y + 2.4, 3, 7.6, z[1]); doc.text(z[0], x + 6, doc.y + 8.8, 7, false, RENK.yazi); }); doc.y += 15;
      var h = 24, y = doc.y; doc.rect(X0, y, W, h, RENK.bas); doc.text('TOPLAMA İLİ', X0 + 5, y + 14.6, 7.4, true, '#ffffff');
      Z.gun.forEach(function (g, i) { var p = DT.parts(g); yaz(p.d + ' ' + DT.AYLAR[p.m - 1], X0 + ilk + i * kw, kw, y + 10.4, 7.8, true, '#ffffff', true); yaz(DT.GUNLER[DT.weekday(g) - 1], X0 + ilk + i * kw, kw, y + 19.4, 7, false, '#D5DEEA', true); });
      yaz('TOPLAM', X0 + ilk + n * kw, son, y + 14.6, 7, true, '#ffffff', true); dik(y, y + h, '#8FA3BF'); doc.y += h;
    };
    var yuk = function (L) { return L.reduce(function (t, b) { return t + b.h; }, 0); }, satirlar = Z.il.map(function (q) { return { il: q.il, n: q.n, h: Z.gun.map(function (g) { return (q.g[g] || []).map(blok); }) }; }), tam = 39 + 24 + satirlar.reduce(function (t, q) { return t + Math.max.apply(null, q.h.map(yuk)); }, 0), sayfaYer = alt - 55 - 39 - 4;
    if (doc.y + 14 + tam > alt) sayfaAc(); else doc.y += 14; bas(false);
    satirlar.forEach(function (q) {
      var kalan = q.h, ilkParca = true;
      while (kalan.some(function (L) { return L.length; })) {
        var gerek = Math.max.apply(null, kalan.map(yuk)); if (doc.y + Math.min(gerek, sayfaYer) > alt) { sayfaAc(); bas(true); }
        var yer = alt - doc.y, simdi = kalan.map(function (L) { var a = [], t = 0; while (L.length > a.length && t + L[a.length].h <= Math.max(yer, L[0].h)) { t += L[a.length].h; a.push(L[a.length]); } return a; }), y = doc.y, h = Math.max(20, Math.max.apply(null, simdi.map(yuk)));
        doc.rect(X0, y, ilk, h, RENK.top); F.wrap(q.il + (ilkParca ? '' : ' (devam)'), ilk - 9, 7.8, true, 3).forEach(function (t, k) { doc.text(t, X0 + 5, y + 11.5 + k * 9.4, 7.8, true, RENK.yazi); }); if (ilkParca) yaz(S(q.n), X0 + ilk + n * kw, son, y + 12, 9, true, RENK.yazi, true);
        simdi.forEach(function (L, i) {
          var yy = y, x = X0 + ilk + i * kw; L.forEach(function (b, bi) {
            var r = b.r, t = yy + 9.4; if (bi) doc.line(x + 4, yy, x + kw - 4, yy, '#C9D1DB', 0.5); doc.rect(x + 3.4, yy + 3.6, 2.4, b.h - 7, r.yd ? SER.yd : r.sisd === 'Şİ' ? SER.si : SER.sd);
            b.k.forEach(function (z) { doc.text(z, x + 9, t + 0.6, 7.6, true, r.personel || r.yd ? RENK.yazi : '#B42318'); t += 8.8; }); b.m.forEach(function (z) { doc.text(z, x + 9, t, 6.7, false, RENK.yazi); t += 7.8; }); b.e.forEach(function (z) { doc.text(z, x + 9, t, 6.2, false, RENK.gri); t += 7.4; }); yy += b.h;
          });
        });
        dik(y, y + h, RENK.cizgi); doc.line(X0, y, X0 + W, y, RENK.cizgi, 0.7); doc.line(X0, y + h, X0 + W, y + h, RENK.cizgi, 0.7); doc.y += h; ilkParca = false; kalan = kalan.map(function (L, i) { return L.slice(simdi[i].length); });
      }
    });
    if (doc.y + 25 > alt + 14) { sayfaAc(); bas(true); }
    var ty = doc.y, th = 24; doc.rect(X0, ty, W, th, RENK.top); doc.text('Taşıma', X0 + 5, ty + 14.6, 7.8, true, RENK.yazi);
    Z.top.forEach(function (t, i) { var x = X0 + ilk + i * kw; yaz(S(t.n), x, kw, ty + 10.6, 9, true, RENK.yazi, true); yaz(UTP.topYazi(t) || '–', x, kw, ty + 19.6, 6.4, false, RENK.gri, true); }); yaz(S(Z.genel), X0 + ilk + n * kw, son, ty + 14.8, 10, true, RENK.yazi, true);
    dik(ty, ty + th, RENK.cizgi); doc.line(X0, ty, X0 + W, ty, RENK.cizgi, 0.7); doc.line(X0, ty + th, X0 + W, ty + th, RENK.cizgi, 0.7); doc.y += th;
  }
  /** H: [{ bas (haftanın pazartesisi), R, disi }] → PDFR.build modeli */
  UTP.pdfModel = function (H, o) {
    o = o || {}; var ilk = H[0].bas, son = H[H.length - 1].bas + 6, n = H.reduce(function (t, h) { return t + h.R.length; }, 0);
    return { title: UTP.AD, period: UTP.aralik(ilk, son), ozet: (H.length > 1 ? H.length + ' hafta · ' : '') + (H.length > 1 ? n + ' taşıma' : UTP.sayYazi(UTP.say(H[0].R))), dosya: UTP.dosya(ilk, son), belge: true, landscape: true, footer: 'Donör Takip · Koordinasyon Mihmandarlık' + (o.zaman ? ' · ' + o.zaman : ''),
      blocks: H.map(function (h) { return { type: 'ciz', ciz: function (doc) { hafta(doc, h); } }; }), info: [], notlar: [] };
  };
  UTP.dosya = function (a, b) { var t = function (g) { var p = DT.parts(g), i = function (v) { return (v < 10 ? '0' : '') + v; }; return i(p.d) + '-' + i(p.m) + '-' + p.y; }; return 'Urun_Tasima_Plani_' + t(a) + '_' + t(b); };
  /** aynı tablo Excel: hafta başına iki sayfa (liste, gün programı) → XLSXIO.buildXlsx sayfaları */
  UTP.xlsx = function (H) {
    var out = [], bas = function (v) { return { v: v, s: 2 }; }, met = function (v) { return { v: v, s: 4 }; };
    H.forEach(function (h) {
      var p = DT.parts(h.bas), ek = H.length > 1 ? ' ' + p.d + '.' + p.m : '', Z = UTP.izgara(h.R, h.bas), hg = [], pg = []; hg[0] = pg[0] = 24;
      out.push({ name: 'Taşıma' + ek, cols: UTP.SUTUN.map(function (c) { return Math.max(5, Math.round(c[2])); }), heights: hg, freezeRow: 1, filterRow: 1,
        rows: [UTP.SUTUN.map(function (c) { return bas(c[1]); })].concat(h.R.map(function (r) { return UTP.SUTUN.map(function (c) { return c[0] === 'tarih' ? { v: r.gun, s: 1 } : c[0] === 'sira' ? r.sira : met(r[c[0]]); }); })) });
      var hucre = function (L) { return (L || []).map(function (r) { return UTP.kuryeYazi(r) + '\n' + (r.nm || 'Nakil merkezi yazılmamış') + (r.nmIl ? ' (' + r.nmIl + ')' : '') + '\n' + ekYazi(r); }).join('\n\n'); };
      Z.il.forEach(function (q, i) { pg[i + 1] = Math.min(400, Math.max(24, Math.max.apply(null, Z.gun.map(function (g) { return (q.g[g] || []).reduce(function (t, r) { return t + 13 * (3 + Math.floor((r.nm + r.nmIl).length / 34)); }, 0) + 13 * Math.max(0, (q.g[g] || []).length - 1); })) + 6)); });
      out.push({ name: 'Program' + ek, cols: [16].concat(Z.gun.map(function () { return 34; }), [10]), heights: pg, freezeRow: 1, rows: [[bas('TOPLAMA İLİ')].concat(Z.gun.map(function (g) { return bas(UTP.gunYazi(g)); }), [bas('TOPLAM')])]
        .concat(Z.il.map(function (q) { return [met(q.il)].concat(Z.gun.map(function (g) { return met(hucre(q.g[g])); }), [q.n]); }), [[{ v: 'Taşıma', s: 9 }].concat(Z.top.map(function (t) { return { v: t.n, s: 13 }; }), [{ v: Z.genel, s: 13 }])]) });
    });
    return out;
  };

  /* ---------------- ekran: Planlama › Taşıma tablosu ----------------
   * A: { h, num, I, bas() (seçili haftanın pazartesisi), bugun(), haftaCubuk(bas), planBelgeler(from, to) → { L, kitap } | null (kaynak açılıyor), belgeYolu(anahtar), uret(model | null, sayfalar), toast,
   *      elleOku() / elleYaz(E) (elle yazılan adların deposu), personel() → [ad], sheet, kapat, el, ciz() } */
  UTP.Ekran = function (A) {
    var h = A.h, E = {}, elle = null, elleHazir = 0;
    // elle yazılan adlar bir kez okunur; okununca tablo yeniden çizilir
    function elleAl() { if (!elleHazir) { elleHazir = 1; A.elleOku().then(function (v) { elle = v && Array.isArray(v.L) ? v : UTP.elleBos(); }, function () { elle = UTP.elleBos(); }).then(function () { elleHazir = 2; A.ciz(); }); } return elle; }
    E.elle = elleAl;
    // seçili haftanın satırları; planlanan haftalar: bu haftadan başlayarak taşıması olan bütün haftalar (26 hafta ileriye)
    function haftaAl(bas) { var e = elleAl(), q = A.planBelgeler(bas, bas + 6); if (!q || !e) return null; var s = UTP.satirlar(q.L, { elle: e }); return { bas: bas, R: s.R, disi: s.disi, kitap: q.kitap }; }
    function planli() {
      var b = DT.weekStart(A.bugun()), q = A.planBelgeler(b, b + 26 * 7 - 1), G = {}; if (!q || !elle) return [];
      q.L.forEach(function (B) { if (B.gun == null) return; var w = DT.weekStart(B.gun); (G[w] = G[w] || []).push(B); });
      return Object.keys(G).map(Number).sort(function (x, y) { return x - y; }).map(function (w) { var s = UTP.satirlar(G[w], { elle: elle }); return { bas: w, R: s.R, disi: s.disi }; }).filter(function (x) { return x.R.length; });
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
        if (c[0] === 'personel' && !r.yd) { var yol = r.kayit != null ? '/kt/mih/ata/' + r.kayit : A.belgeYolu(r.anahtar); if (yol) return '<td><button type="button" class="utpk' + (r.personel ? '' : ' none') + '" data-act="goto" data-h="' + h(yol) + '" aria-label="Personel: ' + (r.personel ? v : 'atanmadı') + ', ' + h(r.hasta) + '">' + (v || 'Ata') + '</button>' + (r.elle ? '<span class="utel" title="Elle yazıldı">elle</span>' : '') + '</td>'; }
        return '<td' + (c[0] === 'sisd' && r.sisd === 'Şİ' ? ' class="utsi"' : c[3] ? ' class="ort"' : '') + '>' + v + '</td>';
      };
      o += '<div class="utkap" tabindex="0" role="region" aria-label="Haftalık taşıma tablosu"><table class="uttab"><thead><tr>' + UTP.SUTUN.map(function (c) { return '<th' + (c[3] ? ' class="ort"' : '') + '>' + c[1] + '</th>'; }).join('') + '</tr></thead><tbody>' +
        H.R.map(function (r) { var y = once != null && once !== r.gun; once = r.gun; return '<tr class="' + (y ? 'utgun' : '') + (r.bitti ? ' utbitti' : '') + '">' + UTP.SUTUN.map(function (c) { return hucre(r, c); }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
      var Z = UTP.izgara(H.R, bas), blok = function (r) {
        var ad = UTP.kuryeYazi(r); return '<div class="utb ' + (r.yd ? 'yd' : r.sisd === 'Şİ' ? 'si' : 'sd') + (r.bitti ? ' bitti' : '') + '"><button type="button" class="utbk' + (r.personel || r.yd ? '' : ' none') + '" data-act="utElle" data-v="' + bas + '" data-i="' + r.sira + '" aria-label="Kurye: ' + h(ad) + ', ' + h(r.hasta || r.barkod) + ', değiştir">' + h(ad) + (r.elle ? '<span class="utel">elle</span>' : '') + '</button>' +
          '<div class="utbn">' + h(r.nm || 'Nakil merkezi yazılmamış') + (r.nmIl ? ' <b>' + h(r.nmIl) + '</b>' : '') + '</div><div class="utbe">' + h([r.hasta, r.yd ? 'Yurt dışı' : r.sisd === 'Şİ' ? 'Şehir içi' : r.sisd ? 'Şehir dışı' : '', r.arac].filter(Boolean).join(' · ')) + '</div></div>';
      };
      o += '<div class="sec-title">Günlere ve toplama iline göre program</div><div class="note" style="margin:0 6px 8px">Kurye adına dokunup adı elle yazabilirsiniz; PDF ve Excel’e de öyle geçer.</div><div class="utkap" tabindex="0" role="region" aria-label="Gün ve toplama ili programı"><table class="uttab utpr"><thead><tr><th>TOPLAMA İLİ</th>' +
        Z.gun.map(function (g) { var p = DT.parts(g); return '<th>' + p.d + ' ' + DT.AYLAR[p.m - 1] + '<span>' + DT.GUNLER[DT.weekday(g) - 1] + '</span></th>'; }).join('') + '<th class="ort">TOPLAM</th></tr></thead><tbody>' +
        Z.il.map(function (q) { return '<tr><td>' + h(q.il) + '</td>' + Z.gun.map(function (g) { return '<td>' + (q.g[g] || []).map(blok).join('') + '</td>'; }).join('') + '<td class="ort"><b>' + q.n + '</b></td></tr>'; }).join('') +
        '<tr class="uttop"><td>Taşıma</td>' + Z.top.map(function (t) { return '<td>' + (t.n ? '<b>' + t.n + ' taşıma</b><span>' + h(UTP.topYazi(t)) + '</span>' : '–') + '</td>'; }).join('') + '<td class="ort"><b>' + Z.genel + '</b></td></tr></tbody></table></div>';
      return o + (H.disi ? '<div class="note">İptal edilmiş ya da ertelenmiş ' + H.disi + ' iş emri tabloya alınmadı.</div>' : '') +
        '<div class="note">Tablo planlamadan kendiliğinden dolar: iş emirleri, tarihler ve personel Kurye Ataması’ndan' + (H.kitap ? ', merkez bilgileri ve seferler Organizasyon Talebi kitabından' : '') + ' gelir. Personel sütununa dokununca atama açılır. İstanbul’un iki yakası ayrı yazılır; yakalar arası taşıma şehir dışı sayılır.' +
        (H.kitap ? '' : ' Organizasyon Talebi kitabı Kurye belgesi sayfasında yüklenirse kitabın iş listesi ve uçuşlar da tabloya gelir.') + '</div>';
    };
    // elle ad penceresi: kurye (listeden öneri, istenirse serbest ad) ve nakil merkezi
    function elleAc(bas, sira) {
      var H = haftaAl(bas), r = H && H.R[sira - 1]; if (!r) return; var yol = r.kayit != null ? '/kt/mih/ata/' + r.kayit : A.belgeYolu(r.anahtar);
      A.sheet('<h3>Kurye ve nakil merkezi</h3><div class="sub">' + h([r.hasta, r.tarih, r.tm].filter(Boolean).join(' · ')) + '</div><form id="utelf" autocomplete="off"><div class="field"><label for="utel_k">KURYE</label><input class="inp" id="utel_k" name="kurye" maxlength="80" list="utel_l" value="' + h(r.personel) + '" placeholder="Ad soyad"><datalist id="utel_l">' + A.personel().map(function (p) { return '<option value="' + h(p) + '"></option>'; }).join('') + '</datalist>' +
        '<div class="hint">' + (r.plan ? 'Kurye Ataması’nda: ' + h(r.plan) : 'Kurye Ataması’nda personel yok.') + (r.elleEski ? ' Elle yazdığınız “' + h(r.elleEski) + '” sonradan yapılan atamayla değişti.' : '') + '</div></div><div class="field"><label for="utel_n">NAKİL MERKEZİ</label><input class="inp" id="utel_n" name="nm" maxlength="160" value="' + h(r.nm) + '">' + (r.nmElle ? '<div class="hint">İş emrinde: ' + h(r.nmPlan || 'boş') + '</div>' : '') + '</div>' +
        '<div class="note">Buraya yazdığınız ad yalnız taşıma tablosunda, PDF ve Excel’de görünür; iş emrini ve kurye belgesini değiştirmez. Kurye Ataması’ndan sonradan personel atanırsa atama geçerli olur.</div><div class="btns"><button class="btn pri" type="submit">Kaydet</button>' + (r.elle || r.nmElle ? '<button type="button" class="btn" id="utel_s">Elle yazılanı kaldır</button>' : '') + '</div>' + (yol ? '<button type="button" class="btn block" style="margin-top:8px" data-act="utAtaGit" data-h="' + h(yol) + '">Kurye Ataması’nı aç</button>' : '') + '</form>');
      var f = A.el('#utelf'), yaz = function (v, y) { var kaldi = UTP.elleKoy(elle, r, v, Date.now()); A.elleYaz(elle).then(function () { A.kapat(); A.toast(kaldi ? 'Tabloya yazıldı' : y); A.ciz(); }, function (e) { A.toast('Kaydedilemedi: ' + ((e && e.message) || e)); }); }; if (!f) return;
      f.addEventListener('submit', function (e) { e.preventDefault(); yaz({ kurye: f.elements.kurye.value, nm: f.elements.nm.value }, 'Planlamadaki ad geçerli'); }); var s = A.el('#utel_s'); if (s) s.addEventListener('click', function () { yaz({ kurye: '', nm: '' }, 'Elle yazılan ad kaldırıldı'); });
    }
    var sec = function (v) { return v === 'hepsi' ? planli() : [haftaAl(+v)]; };
    E.ACT = {
      utHafta: function (el) { A.haftaSec(+el.dataset.v); }, utElle: function (el) { elleAc(+el.dataset.v, +el.dataset.i); }, utAtaGit: function (el) { A.kapat(); A.git(el.dataset.h); },
      utPdf: function (el) { var H = sec(el.dataset.v); if (!H.length || !H[0]) { A.toast('Tablo hazırlanıyor'); return; } A.uret('pdf', UTP.pdfModel(H, { zaman: DT.fmt(A.bugun()) + ' tarihli plan' }), null); },
      utXls: function (el) { var H = sec(el.dataset.v); if (!H.length || !H[0]) { A.toast('Tablo hazırlanıyor'); return; } A.uret('xlsx', UTP.pdfModel(H), UTP.xlsx(H)); }
    };
    return E;
  };

  root.UTP = UTP;
  if (typeof module !== 'undefined' && module.exports) module.exports = UTP;
})(typeof window !== 'undefined' ? window : globalThis);
