/* Donör Takip – Koordinasyon birimlerinin istatistikleri (KI, 1.0.114).
 * Eşleşme, Mihmandarlık ve Mali İşler’in bütün grafik ve tabloları tek yerden tanımlanır: her biri bir “kart”tır (KI.KART) ve seçilen
 * yıl, ay ve bölgeyle hesaplanır. Aynı sonuç ekranda (js/koor-ekran.js), PDF’te ve Excel’de kullanılır (KI.rapor).
 *
 * Kaynak: Türkiye verisi (GM deposu; ad soyad, hasta kodu ve not içermez). Kayıt tanımları (son durum, sorumlu bölge, toplanan ürün, sağlık
 * kontrolü, plan tarihi) js/gm.js ile ortaktır; dönem göstergeleri GM’nin toplama işlevlerinden gelir, burada yeniden tanımlanmaz.
 *
 * Dönem (KI.donem): yıl ve ay ayrı seçilir. Zaman grafiği seçime göre dilimlenir:
 *   yıl ve ay → ayın günleri · yalnız yıl → 12 ay · yalnız ay → o ayın bütün yıllardaki değeri · hiçbiri → yıllar
 * Bütün tarihler hesapta yyyyaagg sayısıdır (ymd); 0 “tarih yok” demektir. Giderde ay, dosyadaki AY sütunudur (Genel Müdürlüğün aylık
 * raporuyla ve Aylık Gider sayfasıyla aynı); yıl tarihten gelir.
 * DOM kullanmaz; Node’da da çalışır (tests/koor-ist.test.js).
 */
(function (root) {
  'use strict';
  var DT = root.DT, GM = root.GM, KI = {};
  var S = function (v) { return v == null ? '' : String(v); };
  var r2 = function (v) { return Math.round(v * 100) / 100; };
  var oran = function (a, b) { return b ? a / b : null; };
  var sifir = function (n) { var a = new Array(n), i; for (i = 0; i < n; i++) a[i] = 0; return a; };
  var topla = function (a) { var t = 0, i; for (i = 0; i < a.length; i++) t += a[i] || 0; return t; };
  var ortanca = function (a) { if (!a.length) return null; var b = a.slice().sort(function (x, y) { return x - y; }), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
  var sayi = function (v) { return (+v || 0).toLocaleString('tr-TR'); };
  var yuzde = function (v) { return v == null ? '–' : '%' + (Math.round(v * 1000) / 10).toLocaleString('tr-TR'); };
  var AY3 = DT.AYLAR.map(function (a) { return a.slice(0, 3); });

  // renkler: ilk dördü bütün ikililerde denetlendi (renk körlüğü ve beyaz zemin karşıtlığı, bkz. Donör Profili); gri: kıyas ya da “öbürü”
  var R = KI.RENK = { a: '#2563EB', b: '#0D9488', c: '#A21CAF', d: '#C2410C', gri: '#94A3B8', gri2: '#64748B', iyi: '#067647' };

  /* ================= tarih ve dönem ================= */
  var YMD = Object.create(null);
  function ymd(t) { if (t == null) return 0; var v = YMD[t]; if (v === undefined) { var p = DT.parts(t); v = YMD[t] = p.y * 10000 + p.m * 100 + p.d; } return v; }
  KI.ymd = ymd;
  function dizi(a, n) { var o = new Int32Array(n), i; for (i = 0; i < n; i++) o[i] = a[i] == null ? 0 : ymd(a[i]); return o; }

  /** y: yıl (0 ya da '' = bütün yıllar) · m: ay (0 = bütün aylar) · lim: yalnız aya / yıla bu güne kadar (süren dönemi öncekiyle eşitlemek için)
   *  { y, m, kip: 'gun' | 'ay' | 'yil', ad, tum, uyar(ymd), ic(seri gün) } */
  KI.donem = function (y, m, lim) {
    y = +y || 0; m = +m || 0;
    var P = { y: y, m: m, lim: lim || 0, tum: !y && !m, kip: y && m ? 'gun' : y ? 'ay' : 'yil', ad: y && m ? DT.AYLAR[m - 1] + ' ' + y : y ? String(y) : m ? 'Bütün yılların ' + DT.AYLAR[m - 1].toLocaleLowerCase('tr-TR') + ' ayları' : 'Bütün yıllar' };
    P.uyar = function (v) {
      if (!v) return false;
      if (y && Math.floor(v / 10000) !== y) return false;
      var md = v % 10000;
      if (m && Math.floor(md / 100) !== m) return false;
      return !P.lim || (m ? md % 100 : md) <= P.lim;
    };
    P.ic = function (t) { return P.uyar(ymd(t)); };
    return P;
  };
  /** karşılaştırma dönemi: ay seçiliyse önceki ay, yıl seçiliyse önceki yıl; dönem sürüyorsa aynı güne kadar · yoksa null */
  KI.onceki = function (P, today) {
    if (!P.y) return null;
    var b = DT.parts(today), O;
    if (P.m) {
      O = KI.donem(P.m === 1 ? P.y - 1 : P.y, P.m === 1 ? 12 : P.m - 1, P.y === b.y && P.m === b.m ? b.d : 0);
      O.kisa = O.lim ? 'önceki ayın ilk ' + b.d + ' gününe göre' : 'önceki aya göre';
    } else {
      O = KI.donem(P.y - 1, 0, P.y === b.y ? b.m * 100 + b.d : 0);
      O.kisa = O.lim ? 'geçen yılın aynı dönemine göre' : 'geçen yıla göre';
    }
    return O;
  };
  /** zaman dilimleri: { ad: [], uzun: [], sutun, ix(ymd) → sıra ya da -1, gelecek: [dilim bugünden sonra mı] } · yr: [ilk yıl, son yıl] */
  function kovalar(P, yr, today) {
    var K = { ad: [], uzun: [], gelecek: [] }, b = DT.parts(today), i, n;
    if (P.kip === 'gun') {
      n = DT.serial(P.y, P.m + 1, 1) - DT.serial(P.y, P.m, 1); K.sutun = 'Gün';
      for (i = 1; i <= n; i++) { K.ad.push(String(i)); K.uzun.push(i + ' ' + DT.AYLAR[P.m - 1] + ' ' + P.y); K.gelecek.push(DT.serial(P.y, P.m, i) > today); }
      K.ix = function (v) { return P.uyar(v) ? v % 100 - 1 : -1; };
    } else if (P.kip === 'ay') {
      K.sutun = 'Ay';
      for (i = 1; i <= 12; i++) { K.ad.push(AY3[i - 1]); K.uzun.push(DT.AYLAR[i - 1] + ' ' + P.y); K.gelecek.push(P.y > b.y || (P.y === b.y && i > b.m)); }
      K.ix = function (v) { return P.uyar(v) ? Math.floor(v % 10000 / 100) - 1 : -1; };
    } else {
      K.sutun = 'Yıl';
      for (i = yr[0]; i <= yr[1]; i++) { K.ad.push(String(i)); K.uzun.push((P.m ? DT.AYLAR[P.m - 1] + ' ' : '') + i); K.gelecek.push(i > b.y || (i === b.y && P.m > b.m)); }
      K.ix = function (v) { if (!P.uyar(v)) return -1; var x = Math.floor(v / 10000) - yr[0]; return x >= 0 && x <= yr[1] - yr[0] ? x : -1; };
    }
    return K;
  }
  // bölge × zaman tablosunda ayın günleri yerine haftalar: 1–7, 8–14, 15–21, 22–28, 29 ve sonrası
  function haftaKova(P, K) {
    if (P.kip !== 'gun') return K;
    var n = K.ad.length, H = { ad: ['1–7', '8–14', '15–21', '22–28'], sutun: 'Hafta', gelecek: [] };
    if (n > 28) H.ad.push(n > 29 ? '29–' + n : '29');
    H.uzun = H.ad.map(function (a) { return a + ' ' + DT.AYLAR[P.m - 1]; }); H.gelecek = H.ad.map(function (a, i) { return K.gelecek[i * 7]; });
    H.ix = function (v) { var x = K.ix(v); return x < 0 ? -1 : Math.min(4, Math.floor(x / 7)); };
    return H;
  }

  /* ================= kayıtların hesaba hazır hâli (tablo değişene kadar bir kez) ================= */
  var bol = function (v) { return v >= 0 ? v : GM.B_DIGER; };
  function yilAralik(h, L, today) {
    var Y = DT.year(today), a = 9999, b = 0, ys = {};
    L.forEach(function (d) { for (var i = 0; i < d.length; i++) { if (!d[i]) continue; var y = Math.floor(d[i] / 10000); if (y < 2000 || y > Y + 1) continue; ys[y] = 1; if (y < a) a = y; if (y > b) b = y; } });
    h.yillar = Object.keys(ys).map(Number).sort(function (x, y) { return y - x; }); h.yr = b ? [a, b] : [Y, Y];
    return h;
  }
  function esH(E, today) {
    if (E._ki) return E._ki;
    var K = E.k, H = GM.esHazirla(E), n = E.n, sor = GM.esSorumlu(E), h = { n: n, son: H.son, b: new Int8Array(n), nk: new Uint8Array(n), al: new Int32Array(n), sN: new Int32Array(n), sT: new Int32Array(n), sTT: new Int32Array(n), kap: new Int32Array(n), i: 0 }, i;
    h.talep = dizi(K.talep, n); h.nteslim = dizi(K.nteslim, n); h.dtar = dizi(K.dtar, n);
    for (i = 0; i < n; i++) {
      h.b[i] = bol(sor[i]); h.nk[i] = K.ndurum[i] >= 0 ? H.nd[K.ndurum[i]] : 0;
      if (h.nk[i] === 1) h.al[i] = ymd(K.nalim[i]);
      var t = K.talep[i], a = K.nalim[i], d = K.nteslim[i];
      h.sN[i] = h.nk[i] === 1 && t != null && a != null && a >= t ? a - t : -1;
      h.sT[i] = d != null && a != null && d >= a ? d - a : -1;
      h.sTT[i] = d != null && t != null && d >= t ? d - t : -1;
      h.kap[i] = ymd(K.dtarih[i] != null ? K.dtarih[i] : t);   // kapanış tarihi (Devam Etmeyenler sayfasıyla aynı kural)
    }
    h.red = K.red.map(function (r) { return r >= 0 ? H.redK[r] : 0; }); h.cins = K.cins.map(function (r) { return r >= 0 ? H.cinsK[r] : 0; }); h.ht = K.hturu.map(function (r) { return r >= 0 ? H.htK[r] : 0; });
    return (E._ki = yilAralik(h, [h.talep, h.al, h.nteslim], today));
  }
  function mihH(M, today) {
    if (M._ki && M._ki.today === today) return M._ki;
    var K = M.k, X = GM.mihTanim, H = X.hazirla(M), n = M.n, z = function () { return new Int32Array(n); }, h = { today: today, n: n, b: new Int8Array(n), kb: new Int8Array(n), oldu: new Uint8Array(n), sd: new Uint8Array(n), yon: new Uint8Array(n), vas: new Uint8Array(n), si: new Uint8Array(n),
      sk: z(), td: z(), ipt: z(), ert: z(), tas: z(), plan: z(), planSk: z(), sTS: z(), sST: z(), sTT: z(), tdS: [], tasS: [] }, i;
    h.talep = dizi(K.talep, n); h.gcsf = dizi(K.gcsf, n);
    for (i = 0; i < n; i++) {
      h.b[i] = bol(K.bolge[i]); h.kb[i] = bol(K.kbolge[i]);
      var sk = K.sonsk[i] != null ? K.sonsk[i] : K.rsk[i] != null ? K.rsk[i] : K.sk[i], oldu = X.skOldu(H, K, i), et = X.etkinTop(K, i);
      h.sk[i] = ymd(sk); h.oldu[i] = oldu ? 1 : 0; h.sd[i] = K.sds[i] >= 0 ? H.sds[K.sds[i]] : 0; h.yon[i] = K.yontem[i] >= 0 ? H.yon[K.yontem[i]] : 1;
      h.si[i] = K.rski[i] >= 0 ? H.rski[K.rski[i]] : K.ski[i] >= 0 ? H.ski[K.ski[i]] : 0;
      h.vas[i] = K.vasita[i] >= 0 ? H.vas[K.vasita[i]] : 3; h.tdS.push(null); h.tasS.push(null);
      h.sTS[i] = h.sST[i] = h.sTT[i] = -1;
      if (K.toplandi[i]) {
        var td = K.tast[i] != null ? K.tast[i] : et; h.td[i] = ymd(td); h.tdS[i] = td;
        if (td != null) { if (sk != null && K.talep[i] != null && sk >= K.talep[i]) h.sTS[i] = sk - K.talep[i]; if (sk != null && td >= sk) h.sST[i] = td - sk; if (K.talep[i] != null && td >= K.talep[i]) h.sTT[i] = td - K.talep[i]; }
      } else if (X.topIptal(H, K, i)) h.ipt[i] = ymd(et);
      if (K.tie[i] >= 0 && H.tie[K.tie[i]] === 2) h.ert[i] = ymd(K.top[i]);
      if (K.teslim[i]) { var ts = K.teslimt[i] != null ? K.teslimt[i] : K.tast[i]; h.tas[i] = ymd(ts); h.tasS[i] = ts; }
      var pt = X.planTarih(H, K, i); if (pt != null && pt >= today) h.plan[i] = ymd(pt);
      if (sk != null && sk >= today && !oldu && h.si[i] !== 1 && h.si[i] !== 3) h.planSk[i] = ymd(sk);
    }
    return (M._ki = yilAralik(h, [h.talep, h.sk, h.td, h.tas], today));
  }
  function maliH(F, today) {
    if (F._ki) return F._ki;
    var K = F.k, n = F.n, h = { n: n, b: new Int8Array(n), t: new Int32Array(n), u: K.tutar, f: K.fonk, bag: K.bagisci, ayFark: 0 }, i;
    for (i = 0; i < n; i++) {
      h.b[i] = bol(K.bolge[i]);
      var v = ymd(K.tarih[i]), m = Math.floor(v % 10000 / 100), a = K.ay ? K.ay[i] : m;
      // AY sütunu tarihten başka bir ayı gösteriyorsa kayıt o ayın ilk (tarih önceyse) ya da son gününe yazılır
      if (a !== m) { h.ayFark++; var y = Math.floor(v / 10000); v = y * 10000 + a * 100 + (m < a ? 1 : DT.serial(y, a + 1, 1) - DT.serial(y, a, 1)); }
      h.t[i] = v;
    }
    return (F._ki = yilAralik(h, [h.t], today));
  }
  var HAZIR = { es: esH, mih: mihH, mali: maliH };
  KI.hazir = function (depo, tur, today) { return depo && depo[tur] ? HAZIR[tur](depo[tur], today) : null; };
  /** verideki yıllar, yeni üstte */
  KI.yillar = function (depo, tur, today) { var h = KI.hazir(depo, tur, today); return h ? h.yillar.slice() : []; };
  /** varsayılan yıl: bu yılın kaydı varsa bu yıl, yoksa kaydı olan en yeni yıl */
  KI.varsayilanYil = function (depo, tur, today) { var L = KI.yillar(depo, tur, today), Y = DT.year(today); return L.indexOf(Y) >= 0 || !L.length ? Y : L.filter(function (y) { return y <= Y; })[0] || L[0]; };

  /* ================= hesap yardımcıları ================= */
  var bAd = function (i) { return GM.BOLGE[i].ad; };
  // zaman dizileri: L = [{ ad, r, g: ymd dizisi, s: süzgeç(i), v: değer(i), ort: ortalama mı, bol: bölge dizisi }] → [{ ad, r, v: [] }]
  // bugünden sonraki, kaydı olmayan dilim boş (null) kalır: çizgi sıfıra düşmüş gibi görünmez
  function seri(h, b, KV, L) {
    var m = KV.ad.length, T = L.map(function () { return sifir(m); }), N = L.map(function () { return sifir(m); }), i, q;
    for (i = 0; i < h.n; i++) for (q = 0; q < L.length; q++) {
      var z = L[q]; if (b >= 0 && (z.bol || h.b)[i] !== b) continue;
      var x = z.g[i]; if (!x) continue; x = KV.ix(x); if (x < 0 || (z.s && !z.s(i))) continue;
      T[q][x] += z.v ? z.v(i) : 1; N[q][x]++;
    }
    return L.map(function (z, k) { return { ad: z.ad, r: z.r, n: N[k], v: T[k].map(function (v, j) { return z.ort ? (N[k][j] ? v / N[k][j] : null) : !N[k][j] && KV.gelecek[j] ? null : v; }) }; });
  }
  // dönem toplamı (tek sayı); ort: ortalama
  function tek(h, P, b, z) {
    var t = 0, n = 0, i;
    for (i = 0; i < h.n; i++) { if (b >= 0 && (z.bol || h.b)[i] !== b) continue; if (!(P.uyar(z.g[i]) || (P.tum && z.tarihsiz && !z.g[i])) || (z.s && !z.s(i))) continue; t += z.v ? z.v(i) : 1; n++; }
    return z.ort ? (n ? t / n : null) : t;
  }
  // sözlüklü sütuna göre döküm: [[etiket, sayı]] çoktan aza · bosAd: etiketi olmayanların adı (verilmezse sayılmaz)
  function dagil(h, P, b, z, kod, etiket, bosAd) {
    var S0 = {}, bos = 0, i;
    for (i = 0; i < h.n; i++) {
      if (b >= 0 && (z.bol || h.b)[i] !== b) continue; if (!(P.uyar(z.g[i]) || (P.tum && !z.g[i])) || (z.s && !z.s(i))) continue;
      var k = kod[i], v = z.v ? z.v(i) : 1; if (k == null || k < 0) { bos += v; continue; } S0[k] = (S0[k] || 0) + v;
    }
    var L = Object.keys(S0).map(function (k) { return [okunur(etiket[k]), S0[k], +k]; }).sort(function (x, y) { return y[1] - x[1] || x[0].localeCompare(y[0], 'tr'); });
    if (bos && bosAd) L.push([bosAd, bos, -1]);
    return L;
  }
  // tamamı BÜYÜK HARF yazılmış etiket okunur hâle gelir
  function okunur(v) {
    v = S(v); if (!v || v !== v.toLocaleUpperCase('tr-TR') || !/[A-ZÇĞİÖŞÜ]{3}/.test(v)) return v;
    return v.toLocaleLowerCase('tr-TR').replace(/(^|[\s\-\/(.])([a-zçğıiöşü])/g, function (m, a, b) { return a + b.toLocaleUpperCase('tr-TR'); });
  }
  KI.okunur = okunur;
  var kol = function (t, f) { return { t: t, f: f || 'txt' }; };
  // zaman dizilerinden tablo: dilimler satır, diziler sütun; sayılarda alt toplam, birden çok dizide (yığın) Toplam sütunu
  function seriTablo(KV, SE, f, o) {
    o = o || {};
    var top = !o.ort, cok = o.yigin && SE.length > 1, L = KV.ad.map(function (a, j) { var r = [KV.uzun[j]].concat(SE.map(function (s) { return s.v[j]; })); if (cok) r.push(SE.every(function (s) { return s.v[j] == null; }) ? null : topla(SE.map(function (s) { return s.v[j]; }))); return r; });
    var tot = null;
    if (top) { tot = ['Toplam'].concat(SE.map(function (s) { return topla(s.v); })); if (cok) tot.push(topla(tot.slice(1))); }
    else if (o.genel) tot = [o.genelAd || 'Dönem ortalaması'].concat(o.genel);
    return { cols: [kol(KV.sutun)].concat(SE.map(function (s) { return kol(s.ad, f); }), cok ? [kol('Toplam', f)] : []), rows: L, tot: tot };
  }
  // [[ad, değer]] dökümünden tablo: değer, pay
  function dokumTablo(ad, L, f, deg) { var t = L.reduce(function (a, r) { return a + r[1]; }, 0); return { cols: [kol(ad), kol(deg || 'Sayı', f || 'int'), kol('Pay', 'pct')], rows: L.map(function (r) { return [r[0], r[1], oran(r[1], t)]; }), tot: ['Toplam', t, t ? 1 : null] }; }
  // aralık dağılımı: sinirlar [3, 7, 14] → 0–3, 4–7, 8–14, 15+
  function araliklar(sinir, birim) { var L = [], a = 0; sinir.forEach(function (s) { L.push((a === s ? a : a + '–' + s) + (birim ? ' ' + birim : '')); a = s + 1; }); L.push(a + '+' + (birim ? ' ' + birim : '')); return L; }
  var kacinci = function (sinir, v) { var q = 0; while (q < sinir.length && v > sinir[q]) q++; return q; };
  // bölge × zaman tablosu (ısı): satır bölge, sütun dilim · yalnız kaydı olan bölgeler
  function bolgeZaman(h, X, z, f) {
    var KV = haftaKova(X.P, X.KV), m = KV.ad.length, T = [], i, tot = sifir(m);
    for (i = 0; i < GM.NB; i++) T.push(sifir(m));
    var B = z.bol || h.b;
    for (i = 0; i < h.n; i++) { if (!z.g[i] || (z.s && !z.s(i))) continue; var x = KV.ix(z.g[i]); if (x < 0) continue; var v = z.v ? z.v(i) : 1; T[B[i]][x] += v; tot[x] += v; }
    var L = T.map(function (r, q) { return { q: q, r: r, t: topla(r) }; }).filter(function (o) { return o.r.some(function (v) { return v; }); }).sort(function (a, b) { return b.t - a.t || a.q - b.q; });
    return { cols: [kol('Bölge')].concat(KV.ad.map(function (a) { return kol(a, f === 'tl0' ? 'tlz' : 'intz'); }), [kol('Toplam', f)]), rows: L.map(function (o) { return [bAd(o.q)].concat(o.r, [o.t]); }), tot: ['Türkiye'].concat(tot, [topla(tot)]), kod: L.map(function (o) { return o.q; }), isi: [1, m] };
  }
  // önceki yıllarla karşılaştırma · z: ölçü · yıl seçiliyse ay ay üç yıl; ay seçiliyse o ay altı yılda; bütün yıllarda yıl yıl ve değişim
  function karsilastir(h, X, z) {
    var P = X.P, b = X.b, f = z.f || 'int', yr = h.yr, bu = DT.parts(X.today), SE, KV;
    if (P.kip === 'ay') {
      KV = X.KV; var RN = [R.gri, R.b, R.a], YL = [P.y - 2, P.y - 1, P.y].filter(function (y) { return y >= yr[0]; });
      SE = YL.map(function (y, q) { var Q = KI.donem(y, 0), kv = kovalar(Q, yr, X.today); return seri(h, b, kv, [Object.assign({}, z, { ad: String(y), r: RN[q + 3 - YL.length] })])[0]; });
      var son = SE[SE.length - 1], onc = SE.length > 1 ? SE[SE.length - 2] : null;
      var rows = KV.ad.map(function (a, j) { return [DT.AYLAR[j]].concat(SE.map(function (s) { return s.v[j]; }), onc ? [son.v[j] != null && onc.v[j] && !(P.y === bu.y && j + 1 === bu.m) ? (son.v[j] - onc.v[j]) / Math.abs(onc.v[j]) : null] : []); });
      var tops = SE.map(function (s) { return topla(s.v); }), O = onc ? KI.onceki(P, X.today) : null, on = O ? tek(h, O, b, z) : null;
      return { g: [{ tip: 'sutun', et: KV.ad, uzun: DT.AYLAR, se: SE, f: f }], t: [{ cols: [kol('Ay')].concat(SE.map(function (s) { return kol(s.ad, f); }), onc ? [kol('Değişim', 'pct')] : []), rows: rows, tot: ['Toplam'].concat(tops, onc ? [on ? (tops[tops.length - 1] - on) / Math.abs(on) : null] : []) }],
        not: onc ? 'Değişim ' + son.ad + ' ile ' + onc.ad + ' arasındadır' + (O && O.lim ? '; toplam satırında ' + onc.ad + ' yılı da bugünkü güne kadar sayılır (' + (f === 'int' ? sayi(on) : sayi(Math.round(on)) + ' ₺') + '). Süren ayın değişimi yazılmaz.' : '.') : '' };
    }
    var ilk = P.y ? Math.max(yr[0], P.y - 5) : yr[0], sonY = P.y || yr[1], Q2 = KI.donem(0, P.m);
    KV = kovalar(Q2, [ilk, sonY], X.today); SE = seri(h, b, KV, [Object.assign({}, z, { r: R.a })]);
    var V = SE[0].v;
    return { g: [{ tip: 'sutun', et: KV.ad, uzun: KV.uzun, se: SE, f: f }], t: [{ cols: [kol(P.m ? 'Dönem' : 'Yıl'), kol(z.ad, f), kol('Değişim', 'pct')], rows: KV.uzun.map(function (a, j) { return [a, V[j], j && V[j] != null && V[j - 1] ? (V[j] - V[j - 1]) / Math.abs(V[j - 1]) : null]; }), tot: null }],
      not: 'Değişim bir önceki yıla göredir.' + (sonY === DT.year(X.today) && !P.m ? ' ' + sonY + ' sürüyor: yılın bugüne kadarki bölümüdür.' : P.m && P.y === DT.year(X.today) && P.m === DT.parts(X.today).m ? ' Bu ay sürüyor.' : '') };
  }
  var bosMu = function (SE) { return !SE.some(function (s) { return s.v.some(function (v) { return v; }); }); };
  // zaman kartı: grafik ve tablosu
  function zaman(h, X, tip, L, f, o) {
    o = o || {}; var bu = DT.parts(X.today);
    var SE = seri(h, X.b, X.KV, L);
    if (bosMu(SE)) return { bos: true };
    // dönemde hiç kaydı olmayan dizi (ör. demiryolu) grafiğe ve tabloya yazılmaz
    if (!o.ort && SE.length > 1) { L = L.filter(function (z, q) { return SE[q].v.some(function (v) { return v; }); }); SE = SE.filter(function (s) { return s.v.some(function (v) { return v; }); }); }
    // tek ayda çizgi yerine hafta sütunları: günlük değerler küçük ve kesintilidir; tablo yine gün gündür
    var GS = SE, GK = X.KV, haf = tip === 'cizgi' && X.P.kip === 'gun'; if (haf) { GK = haftaKova(X.P, X.KV); GS = seri(h, X.b, GK, L); tip = 'sutun'; o = Object.assign({}, o, { not: ['Grafik haftalara, tablo günlere göredir.', o.not].filter(Boolean).join(' ') }); }
    return { g: [{ tip: tip, et: GK.ad, uzun: GK.uzun, se: GS, f: f || 'int' }], t: [seriTablo(X.KV, SE, f || 'int', { yigin: tip === 'yigin', ort: o.ort, genel: o.ort ? L.map(function (z) { return tek(h, X.P, X.b, z); }) : null, genelAd: o.genelAd })], not: [o.not, X.P.kip === 'ay' && X.P.y === bu.y ? DT.AYLAR[bu.m - 1] + ' ayı sürüyor.' : ''].filter(Boolean).join(' ') };
  }
  // bölge başına parçalı çubuk: L = [{ ad, r, g, s, v, bol }] → satır bölge
  function bolgeYigin(h, X, L, f) {
    var T = [], i, q; for (i = 0; i < GM.NB; i++) T.push(sifir(L.length));
    for (i = 0; i < h.n; i++) for (q = 0; q < L.length; q++) { var z = L[q]; if (!(X.P.uyar(z.g[i]) || (X.P.tum && !z.g[i] && z.tarihsiz)) || (z.s && !z.s(i))) continue; T[(z.bol || h.b)[i]][q] += z.v ? z.v(i) : 1; }
    var dolu = L.map(function (z, k) { return T.some(function (v) { return v[k]; }); }); if (dolu.some(Boolean)) { T = T.map(function (v) { return v.filter(function (x, k) { return dolu[k]; }); }); L = L.filter(function (z, k) { return dolu[k]; }); }
    var D = T.map(function (v, k) { return { q: k, v: v, t: topla(v) }; }).filter(function (o) { return o.v.some(function (v) { return v; }); }).sort(function (a, b) { return b.t - a.t || a.q - b.q; });
    if (!D.length) return { bos: true };
    var tot = L.map(function (z, k) { return topla(D.map(function (o) { return o.v[k]; })); }), gt = topla(tot);
    return { g: [{ tip: 'bolge', f: f || 'int', se: L.map(function (z) { return { ad: z.ad, r: z.r }; }), rows: D.map(function (o) { return { q: o.q, ad: bAd(o.q), v: o.v, t: o.t }; }) }],
      t: [{ cols: [kol('Bölge')].concat(L.map(function (z) { return kol(z.ad, f || 'int'); }), L.length > 1 ? [kol('Toplam', f || 'int')] : [], [kol('Pay', 'pct')]), rows: D.map(function (o) { return [bAd(o.q)].concat(o.v, L.length > 1 ? [o.t] : [], [oran(o.t, gt)]); }), tot: ['Türkiye'].concat(tot, L.length > 1 ? [gt] : [], [gt ? 1 : null]), kod: D.map(function (o) { return o.q; }) }] };
  }
  // sıralı yatay çubuk ve tablosu (en çok en satır çizilir, tabloda hepsi)
  function siraKart(L, ad, renk, o) {
    o = o || {};
    if (!L.length) return { bos: true };
    return { g: [{ tip: 'yatay', f: o.f || 'int', r: renk, rows: L.slice(0, o.en || 12).map(function (r) { return [r[0], r[1]]; }) }], t: [o.t || dokumTablo(ad, L, o.f, o.deg)], not: [L.length > (o.en || 12) ? 'Grafikte ilk ' + (o.en || 12) + ', tabloda ' + L.length + ' satırın tamamı.' : '', o.not || ''].filter(Boolean).join(' ') };
  }

  /* ================= kartlar ================= */
  KI.AD = { es: 'Eşleşme', mih: 'Mihmandarlık', mali: 'Mali İşler' };
  KI.GRUP = {
    es: [['', 'Genel', 'Göstergeler, akış, yıllarla karşılaştırma, son durum'], ['sure', 'Süreler', 'Talepten numuneye, numuneden DTL’ye'], ['bolge', 'Bölgeler', '18 bölgenin karnesi, bölge × ay, devirler'],
      ['neden', 'Kapanma nedenleri', 'Vazgeçme, sistem inaktivasyonu, kalıcı ve geçici red'], ['bagisci', 'Bağışçı ve hasta', 'Cinsiyet, yaş, hasta türü, il'], ['bekleyen', 'Bekleyenler', 'Ne kadardır bekliyor, hangi bölgede']],
    mih: [['', 'Genel', 'Göstergeler, akış, yıllarla karşılaştırma, huni'], ['sure', 'Süreler', 'Talep, sağlık kontrolü ve toplama arası'], ['bolge', 'Bölgeler', '18 bölgenin karnesi, bölge × ay'],
      ['saglik', 'Sağlık kontrolü ve iptal', 'Uygunluk, SK ve toplama iptalleri, nedenler'], ['tasima', 'Ürün taşıma', 'Vasıta, merkezler, nakil illeri, kurye yükü'], ['plan', 'Önümüzdeki işler', 'Planlı sağlık kontrolü ve toplama']],
    mali: [['', 'Genel', 'Göstergeler, aylık gider, yıllarla karşılaştırma'], ['butce', 'Bütçe ve birim maliyet', 'Bütçe, birikimli gider, tahsilat, birim maliyetler'], ['bolge', 'Bölgeler', '18 bölgenin karnesi, bölge × ay'],
      ['kalem', 'Harcama kalemleri', 'Kalem sıralaması, kalem × ay, tıbbi sarf'], ['bagisci', 'Bağışçı gideri', 'Kişi başı gider, konaklama, refakatçi']] };
  var K = KI.KART = { es: [], mih: [], mali: [] };
  var kart = function (tur, gr, k, ad, o, f) { o = o || {}; o.k = k; o.gr = gr; o.ad = ad; o.f = f; K[tur].push(o); };
  var fark = function (l, v, p, f, y, alt) { return { l: l, v: v, p: p, f: f || 'int', y: y || 0, alt: alt || '' }; };

  /* ---------------- EŞLEŞME ---------------- */
  var esOlcu = function (h) {
    var vaz = function (i) { return h.son[i] === 3; }, inak = function (i) { return h.son[i] === 5; };
    return { talep: { ad: 'Talep', g: h.talep }, numune: { ad: 'Numune alımı', g: h.al }, dtl: { ad: 'DTL teslimi', g: h.nteslim }, nakil: { ad: 'Nakil', g: h.talep, s: function (i) { return h.son[i] === 0; } }, vaz: { ad: 'Vazgeçme', g: h.talep, s: vaz }, inak: { ad: 'Sistem inaktivasyonu', g: h.talep, s: inak } };
  };
  var ES_OLCU = [['talep', 'Talep'], ['numune', 'Numune alımı'], ['dtl', 'DTL teslimi'], ['nakil', 'Nakil'], ['vaz', 'Vazgeçme'], ['inak', 'Sistem inaktivasyonu']];
  var esT = function (X, P) { var R0 = GM.topla.es(X.D, P.ic, null, P.tum); return X.b >= 0 ? R0.B[X.b] : R0.T; };

  kart('es', '', 'kpi', 'Dönemin göstergeleri', { tam: true }, function (X) {
    var T = esT(X, X.P), O = X.onc ? esT(X, X.onc) : null, p = function (k) { return O ? O[k] : null; };
    return { kpi: [fark('Eşleşme talebi', T.talep, p('talep'), 'int', 1), fark('Numune alımı', T.aNumune, p('aNumune'), 'int', 1), fark('DTL’ye teslim', T.aDtl, p('aDtl'), 'int', 1), fark('Nakil', T.nakil, p('nakil'), 'int', 1, 'talebin ' + yuzde(T.nakilOran)),
      fark('Vazgeçme', T.vazTop, p('vazTop'), 'int', -1, 'talebin ' + yuzde(T.vazOran)), fark('Sistem inaktivasyonu', T.inakTop, p('inakTop'), 'int', -1, 'kalıcı red ' + sayi(T.kalici)), fark('Numune alma oranı', T.nOran, p('nOran'), 'pct', 1, 'talep geldikten sonra'), fark('DTL teslim oranı', T.dtlOran, p('dtlOran'), 'pct', 1),
      fark('Talepten numuneye', T.nSure, p('nSure'), 'gun', -1, 'ortalama'), fark('Numuneden DTL’ye', T.atSure, p('atSure'), 'gun', -1, 'ortalama'), fark('Hâlâ bekleyen', T.bekleyen, null, 'int', 0, 'numune ' + sayi(T.bekN) + ' · teslim ' + sayi(T.bekT)), fark(X.b >= 0 ? 'Devir verilen' : 'Bölgeler arası devir', T.devirGiden, p('devirGiden'), 'int', 0, X.b >= 0 ? 'devir alınan ' + sayi(T.devirGelen) : '')],
      not: 'Talep, numune alımı ve DTL teslimi kendi tarihine göre sayılır. Nakil, vazgeçme, inaktivasyon, oranlar ve süreler dönemde talebi gelen kayıtların bugünkü durumudur.' };
  });
  kart('es', '', 'akis', 'Talep, numune ve DTL teslimi', {}, function (X) { var h = X.h; return zaman(h, X, 'cizgi', [{ ad: 'Talep', r: R.a, g: h.talep }, { ad: 'Numune alımı', r: R.b, g: h.al }, { ad: 'DTL teslimi', r: R.c, g: h.nteslim }], 'int', { not: 'Her olay kendi tarihine yazılır.' }); });
  kart('es', '', 'gecen', 'Yıllarla karşılaştırma', { olcu: ES_OLCU }, function (X) { return karsilastir(X.h, X, esOlcu(X.h)[X.olcu]); });
  kart('es', '', 'huni', 'Talepten nakle', {}, function (X) {
    var T = esT(X, X.P); if (!T.talep) return { bos: true };
    var L = [['Eşleşme talebi', T.talep], ['Numune alındı', T.nAlindi], ['DTL’ye teslim edildi', T.dtl], ['Nakil', T.nakil]];
    return { g: [{ tip: 'huni', f: 'int', rows: L }], t: [{ cols: [kol('Adım'), kol('Kayıt', 'int'), kol('Talebe oranı', 'pct'), kol('Önceki adıma oranı', 'pct')], rows: L.map(function (r, i) { return [r[0], r[1], oran(r[1], T.talep), i ? oran(r[1], L[i - 1][1]) : null]; }) }], not: 'Dönemde talebi gelen kayıtların bugünkü durumu.' };
  });
  kart('es', '', 'son', 'Son durum dağılımı', {}, function (X) {
    var h = X.h, c = {}, i; for (i = 0; i < h.n; i++) { if (X.b >= 0 && h.b[i] !== X.b) continue; if (X.P.uyar(h.talep[i]) || (X.P.tum && !h.talep[i])) c[h.son[i]] = (c[h.son[i]] || 0) + 1; }
    return siraKart(Object.keys(c).map(function (k) { return [GM.ES_SON_AD[k], c[k], +k]; }).sort(function (a, b) { return b[1] - a[1]; }), 'Son durum', R.a, { en: 15, not: 'Her kayıt tek bir son duruma düşer.' });
  });
  // süreler
  kart('es', 'sure', 'sureSeri', 'Ortalama süreler', {}, function (X) {
    var h = X.h, z = function (ad, r, d) { return { ad: ad, r: r, g: h.talep, s: function (i) { return d[i] >= 0; }, v: function (i) { return d[i]; }, ort: true }; };
    return zaman(h, X, 'cizgi', [z('Talep → numune', R.a, h.sN), z('Numune → DTL', R.b, h.sT), z('Talep → DTL', R.c, h.sTT)], 'dec1', { ort: true, not: 'Gün olarak; talep tarihine göre.' });
  });
  kart('es', 'sure', 'sureDag', 'Sürelerin dağılımı', {}, function (X) {
    var h = X.h, SN = [3, 7, 14, 30, 60], a = sifir(6), b = sifir(6), va = [], vb = [], i;
    for (i = 0; i < h.n; i++) { if ((X.b >= 0 && h.b[i] !== X.b) || !X.P.uyar(h.talep[i])) continue; if (h.sN[i] >= 0) { a[kacinci(SN, h.sN[i])]++; va.push(h.sN[i]); } if (h.sT[i] >= 0) { b[kacinci(SN, h.sT[i])]++; vb.push(h.sT[i]); } }
    if (!va.length && !vb.length) return { bos: true };
    var et = araliklar(SN), ta = topla(a), tb = topla(b);
    return { g: [{ tip: 'sutun', et: et, uzun: araliklar(SN, 'gün'), f: 'int', se: [{ ad: 'Talep → numune', r: R.a, v: a }, { ad: 'Numune → DTL', r: R.b, v: b }] }], t: [{ cols: [kol('Süre'), kol('Talep → numune', 'int'), kol('Pay', 'pct'), kol('Numune → DTL', 'int'), kol('Pay', 'pct')], rows: araliklar(SN, 'gün').map(function (e, q) { return [e, a[q], oran(a[q], ta), b[q], oran(b[q], tb)]; }), tot: ['Toplam', ta, ta ? 1 : null, tb, tb ? 1 : null] }],
      not: 'Ortanca: talepten numuneye ' + S(ortanca(va) == null ? '–' : ortanca(va)).replace('.', ',') + ' gün, numuneden DTL’ye ' + S(ortanca(vb) == null ? '–' : ortanca(vb)).replace('.', ',') + ' gün.' };
  });
  kart('es', 'sure', 'sureBolge', 'Bölgelere göre numune alım süresi', { tumBolge: true }, function (X) {
    var h = X.h, V = [], i; for (i = 0; i < GM.NB; i++) V.push([]);
    for (i = 0; i < h.n; i++) if (h.sN[i] >= 0 && X.P.uyar(h.talep[i])) V[h.b[i]].push(h.sN[i]);
    var L = V.map(function (v, q) { return { q: q, v: v, o: v.length ? topla(v) / v.length : null }; }).filter(function (o) { return o.v.length; }).sort(function (a, b) { return b.o - a.o; });
    if (!L.length) return { bos: true };
    var hep = [].concat.apply([], V), sat = function (ad, v) { return [ad, v.length, topla(v) / v.length, ortanca(v), v.reduce(function (x, y) { return y > x ? y : x; }, 0), oran(v.filter(function (x) { return x <= 7; }).length, v.length), oran(v.filter(function (x) { return x > 30; }).length, v.length)]; };
    return { g: [{ tip: 'yatay', f: 'dec1', r: R.b, rows: L.map(function (o) { return [bAd(o.q), o.o]; }) }], t: [{ cols: [kol('Bölge'), kol('Numune', 'int'), kol('Ortalama gün', 'dec1'), kol('Ortanca', 'dec1'), kol('En uzun', 'int'), kol('7 gün içinde', 'pct'), kol('30 günden uzun', 'pct')], rows: L.map(function (o) { return sat(bAd(o.q), o.v); }), tot: sat('Türkiye', hep), kod: L.map(function (o) { return o.q; }) }], not: 'Talepten numune alımına geçen gün; en uzun süre üstte.' };
  });
  // bölgeler
  kart('es', 'bolge', 'karne', 'Bölge karnesi', { tam: true, tumBolge: true, tabloAc: true }, function (X) {
    var R0 = GM.topla.es(X.D, X.P.ic, null, X.P.tum), L = R0.B.map(function (o, q) { return { q: q, o: o }; }).filter(function (z) { return z.o.talep || z.o.aNumune || z.o.aDtl; }).sort(function (a, b) { return b.o.talep - a.o.talep; });
    if (!L.length) return { bos: true };
    var sat = function (ad, o) { return [ad, o.talep, o.aNumune, o.nOran, o.aDtl, o.dtlOran, o.nakil, o.vazTop, o.vazOran, o.inakTop, o.nSure, o.bekleyen, o.devirGiden, o.devirGelen]; };
    return { g: [{ tip: 'bolge', f: 'int', se: [{ ad: 'Numune alındı', r: R.a }, { ad: 'Bekliyor', r: R.b }, { ad: 'Alınmadı ya da girilmemiş', r: R.gri }], rows: L.filter(function (z) { return z.o.talep; }).map(function (z) { var o = z.o; return { q: z.q, ad: bAd(z.q), t: o.talep, v: [o.nAlindi, o.nBekliyor, o.talep - o.nAlindi - o.nBekliyor] }; }) }],
      t: [{ cols: [kol('Bölge'), kol('Talep', 'int'), kol('Numune', 'int'), kol('Numune %', 'pct'), kol('DTL', 'int'), kol('DTL %', 'pct'), kol('Nakil', 'intz'), kol('Vazgeçme', 'intz'), kol('Vazg. %', 'pct'), kol('İnakt.', 'intz'), kol('Num. gün', 'dec1'), kol('Bekleyen', 'intz'), kol('Devir verilen', 'intz'), kol('Devir alınan', 'intz')],
        rows: L.map(function (z) { return sat(bAd(z.q), z.o); }), tot: sat('Türkiye', R0.T), kod: L.map(function (z) { return z.q; }), isi: 'sutun' }], not: 'Eşleşme, yürüten (sorumlu) bölgede sayılır: devredildiyse devir yapılan bölgede. Hücre rengi sütun içindeki sırayı gösterir; koyu yüksek değerdir.' };
  });
  kart('es', 'bolge', 'bolgeAy', 'Bölge ve zaman tablosu', { tam: true, tumBolge: true, olcu: ES_OLCU, tabloAc: true }, function (X) { var z = esOlcu(X.h)[X.olcu], t = bolgeZaman(X.h, X, z, 'int'); return t.rows.length ? { t: [t], g: [{ tip: 'bolge', f: 'int', se: [{ ad: z.ad, r: R.a }], rows: t.rows.map(function (r, i) { return { q: t.kod[i], ad: r[0], v: [r[r.length - 1]], t: r[r.length - 1] }; }) }] } : { bos: true }; });
  kart('es', 'bolge', 'devir', 'Bölgeler arası devir', { tam: true, tumBolge: true }, function (X) {
    var Kk = X.D.k, h = X.h, A = {}, V = sifir(GM.NB), G = sifir(GM.NB), i, n = 0, bosH = 0;
    for (i = 0; i < h.n; i++) { if (!Kk.devir[i] || !(X.P.uyar(h.talep[i]) || (X.P.tum && !h.talep[i]))) continue; n++; var a = bol(Kk.bolge[i]), b = Kk.dbolge[i]; V[a]++; if (b < 0) { bosH++; continue; } G[b]++; A[a + '>' + b] = (A[a + '>' + b] || 0) + 1; }
    if (!n) return { bos: true };
    var L = V.map(function (v, q) { return { q: q, v: v, g: G[q] }; }).filter(function (o) { return o.v || o.g; }).sort(function (a, b) { return b.v + b.g - a.v - a.g; });
    var Y = Object.keys(A).map(function (k) { var p = k.split('>'); return [bAd(+p[0]), bAd(+p[1]), A[k], oran(A[k], n)]; }).sort(function (a, b) { return b[2] - a[2]; });
    return { g: [{ tip: 'bolge', f: 'int', se: [{ ad: 'Devir verilen', r: R.a }, { ad: 'Devir alınan', r: R.b }], rows: L.map(function (o) { return { q: o.q, ad: bAd(o.q), v: [o.v, o.g], t: o.v + o.g }; }) }],
      t: [{ ad: 'Bölgelere göre', cols: [kol('Bölge'), kol('Devir verilen', 'int'), kol('Devir alınan', 'int'), kol('Fark (alınan − verilen)', 'int')], rows: L.map(function (o) { return [bAd(o.q), o.v, o.g, o.g - o.v]; }), tot: ['Türkiye', topla(V), topla(G), topla(G) - topla(V)], kod: L.map(function (o) { return o.q; }) },
        { ad: 'Devir yönleri', cols: [kol('Bağışta bulunulan bölge'), kol('Devir yapılan bölge'), kol('Kayıt', 'int'), kol('Pay', 'pct')], rows: Y }], not: 'Talep tarihine göre ' + sayi(n) + ' devir.' + (bosH ? ' ' + sayi(bosH) + ' kayıtta devir yapılan bölge yazılmamış.' : '') };
  });
  // kapanma nedenleri
  var ESAS = [['talep', 'Talep tarihine göre'], ['kap', 'Kapanış tarihine göre']];
  // Excel’in özet sayfası “Bağışçı Kaynaklı İnaktivasyon”u vazgeçmeye katmaz; fark ondandır
  var VAZ_NOT = 'Vazgeçme: tabloda Bağışçı Vazgeçti, Bağışçı Kaynaklı İptal ve Bağışçı Kaynaklı İnaktivasyon yazan kayıtlar; nedeni Tıbbi Red olanlar Sistem inaktivasyonundadır.';
  var ESAS_NOT = function (X) { return X.olcu === 'kap' ? 'Kapanış tarihi: Durum Tarihi, boşsa talep tarihi. Devam Etmeyenler sayfasıyla aynı kayıtlar.' : 'Dönemde talebi gelen kayıtlardan.'; };
  kart('es', 'neden', 'kapSeri', 'Vazgeçme ve sistem inaktivasyonu', { olcu: ESAS }, function (X) {
    var h = X.h, g = h[X.olcu], z = function (ad, r, k) { return { ad: ad, r: r, g: g, s: function (i) { return h.son[i] === k; } }; };
    return zaman(h, X, 'yigin', [z('Vazgeçme', R.d, 3), z('Sistem inaktivasyonu', R.c, 5)], 'int', { not: VAZ_NOT + ' ' + ESAS_NOT(X) });
  });
  kart('es', 'neden', 'kapOran', 'Vazgeçme ve inaktivasyon oranı', {}, function (X) {
    var h = X.h, z = function (ad, r, a) { return { ad: ad, r: r, g: h.talep, v: function (i) { return h.son[i] === a ? 1 : 0; }, ort: true }; };
    return zaman(h, X, 'cizgi', [z('Vazgeçme', R.d, 3), z('Sistem inaktivasyonu', R.c, 5)], 'pct', { ort: true, genelAd: 'Dönem', not: 'Dönemde gelen talepler içindeki payı. Yeni talepler henüz sonuçlanmadığı için son dilimler düşük görünür.' });
  });
  var nedenKart = function (k, ad, a, renk) {
    kart('es', 'neden', k, ad, { olcu: ESAS }, function (X) {
      var h = X.h, N = GM.esHazirla(X.D).ned, L = dagil(h, X.P, X.b, { g: h[X.olcu], s: function (i) { return h.son[i] === a; } }, N.k, N.s, 'Neden girilmemiş');
      return siraKart(L, 'Neden', renk, { not: ESAS_NOT(X), deg: 'Kayıt' });
    });
  };
  nedenKart('vazNeden', 'Vazgeçme nedenleri', 3, R.d); nedenKart('inakNeden', 'Sistem inaktivasyonu nedenleri', 5, R.c);
  kart('es', 'neden', 'red', 'Kalıcı ve geçici red', { olcu: ESAS }, function (X) { var h = X.h, g = h[X.olcu]; return zaman(h, X, 'yigin', [{ ad: 'Kalıcı red', r: R.d, g: g, s: function (i) { return h.red[i] === 1; } }, { ad: 'Geçici red', r: R.b, g: g, s: function (i) { return h.red[i] === 2; } }], 'int', { not: ESAS_NOT(X) }); });
  kart('es', 'neden', 'nedenAy', 'Neden ve zaman tablosu', { tam: true, olcu: ESAS, tabloAc: true }, function (X) {
    var h = X.h, KV = haftaKova(X.P, X.KV), m = KV.ad.length, T = {}, i, g = h[X.olcu], NS = GM.esHazirla(X.D).ned, N = NS.k, tot = sifir(m);
    for (i = 0; i < h.n; i++) { if (X.b >= 0 && h.b[i] !== X.b) continue; var sn = h.son[i]; if (sn !== 3 && sn !== 5) continue; var x = g[i] ? KV.ix(g[i]) : -1; if (x < 0) continue; var k = N[i]; if (!T[k]) T[k] = sifir(m); T[k][x]++; tot[x]++; }
    var L = Object.keys(T).map(function (k) { return [k < 0 ? 'Neden girilmemiş' : okunur(NS.s[k])].concat(T[k], [topla(T[k])]); }).sort(function (a, b) { return b[m + 1] - a[m + 1]; });
    if (!L.length) return { bos: true };
    return { t: [{ cols: [kol('Neden')].concat(KV.ad.map(function (a) { return kol(a, 'intz'); }), [kol('Toplam', 'int')]), rows: L, tot: ['Toplam'].concat(tot, [topla(tot)]), isi: [1, m] }], g: [{ tip: 'yatay', f: 'int', r: R.a, rows: L.slice(0, 12).map(function (r) { return [r[0], r[m + 1]]; }) }], not: 'Vazgeçme ve sistem inaktivasyonu birlikte. ' + ESAS_NOT(X) };
  });
  // bağışçı ve hasta
  kart('es', 'bagisci', 'cins', 'Bağışçının cinsiyeti', {}, function (X) { var h = X.h; return zaman(h, X, 'yigin', [{ ad: 'Erkek', r: R.a, g: h.talep, s: function (i) { return h.cins[i] === 1; } }, { ad: 'Kadın', r: R.c, g: h.talep, s: function (i) { return h.cins[i] === 2; } }], 'int', { not: 'Talep tarihine göre.' }); });
  kart('es', 'bagisci', 'hturu', 'Hasta türü', {}, function (X) { var h = X.h, z = function (ad, r, k) { return { ad: ad, r: r, g: h.talep, s: function (i) { return h.ht[i] === k; } }; }; return zaman(h, X, 'yigin', [z('T.C. vatandaşı', R.a, 1), z('Yurt dışı', R.b, 2), z('Sağlık turizmi', R.c, 3)], 'int', { not: 'Talep tarihine göre.' }); });
  kart('es', 'bagisci', 'yas', 'Yaş grubu ve sonuç', {}, function (X) {
    var h = X.h, Y = X.D.k.yas, SN = [24, 34, 44, 54], ET = ['18–24', '25–34', '35–44', '45–54', '55+'], a = [], i, bos = 0; ET.forEach(function () { a.push([0, 0, 0, 0]); });
    for (i = 0; i < h.n; i++) { if ((X.b >= 0 && h.b[i] !== X.b) || !(X.P.uyar(h.talep[i]) || (X.P.tum && !h.talep[i]))) continue; if (Y[i] == null) { bos++; continue; } var o = a[kacinci(SN, Y[i])], s = h.son[i]; o[0]++; if (h.nk[i] === 1) o[1]++; if (s === 3) o[2]++; if (s === 0) o[3]++; }
    var t = [0, 1, 2, 3].map(function (q) { return topla(a.map(function (o) { return o[q]; })); }); if (!t[0]) return { bos: true };
    var sat = function (ad, o) { return [ad, o[0], oran(o[0], t[0]), o[1], oran(o[1], o[0]), o[2], oran(o[2], o[0]), o[3]]; };
    return { g: [{ tip: 'sutun', et: ET, uzun: ET, f: 'int', se: [{ ad: 'Eşleşme', r: R.a, v: a.map(function (o) { return o[0]; }) }, { ad: 'Numune alındı', r: R.b, v: a.map(function (o) { return o[1]; }) }, { ad: 'Vazgeçti', r: R.d, v: a.map(function (o) { return o[2]; }) }] }],
      t: [{ cols: [kol('Yaş'), kol('Eşleşme', 'int'), kol('Pay', 'pct'), kol('Numune', 'int'), kol('Numune %', 'pct'), kol('Vazgeçme', 'int'), kol('Vazg. %', 'pct'), kol('Nakil', 'intz')], rows: a.map(function (o, q) { return sat(ET[q], o); }), tot: sat('Toplam', t) }], not: 'Talep tarihindeki yaş.' + (bos ? ' ' + sayi(bos) + ' kayıtta yaş yok.' : '') };
  });
  kart('es', 'bagisci', 'il', 'Bağışta bulunulan iller', {}, function (X) { return siraKart(dagil(X.h, X.P, X.b, { g: X.h.talep }, X.D.k.il, X.D.s.il, 'İl girilmemiş'), 'İl', R.b, { en: 15, deg: 'Eşleşme', not: 'Talep tarihine göre.' }); });
  // bekleyenler
  var bekL = function (h) { var z = function (ad, r, k) { return { ad: ad, r: r, g: h.talep, tarihsiz: true, s: function (i) { return h.son[i] === k; } }; }; return [z('Numune bekleniyor', R.a, 12), z('Numune alındı, teslim bekleniyor', R.b, 11), z('Numune durumu girilmemiş', R.gri2, 14)]; };
  kart('es', 'bekleyen', 'bekSeri', 'Talep dönemine göre hâlâ bekleyenler', {}, function (X) { return zaman(X.h, X, 'yigin', bekL(X.h), 'int', { not: 'Bugün hâlâ bekleyen kayıtlar, taleplerinin geldiği döneme yazılır.' }); });
  kart('es', 'bekleyen', 'bekYas', 'Ne kadardır bekliyorlar', {}, function (X) {
    var h = X.h, Kk = X.D.k, SN = [7, 14, 30, 60, 90], a = [sifir(6), sifir(6), sifir(6)], i, tz = 0;
    for (i = 0; i < h.n; i++) {
      var q = h.son[i] === 12 ? 0 : h.son[i] === 11 ? 1 : h.son[i] === 14 ? 2 : -1; if (q < 0 || (X.b >= 0 && h.b[i] !== X.b) || !(X.P.uyar(h.talep[i]) || (X.P.tum && !h.talep[i]))) continue;
      var t = q === 1 && Kk.nalim[i] != null ? Kk.nalim[i] : Kk.talep[i]; if (t == null) { tz++; continue; } a[q][kacinci(SN, Math.max(0, X.today - t))]++;
    }
    var et = araliklar(SN), SE = [{ ad: 'Numune bekleniyor', r: R.a, v: a[0] }, { ad: 'Numune alındı, teslim bekleniyor', r: R.b, v: a[1] }, { ad: 'Numune durumu girilmemiş', r: R.gri2, v: a[2] }]; if (bosMu(SE)) return { bos: true };
    return { g: [{ tip: 'yigin', et: et, uzun: araliklar(SN, 'gün'), f: 'int', se: SE }], t: [{ cols: [kol('Bekleme')].concat(SE.map(function (s) { return kol(s.ad, 'int'); }), [kol('Toplam', 'int')]), rows: araliklar(SN, 'gün').map(function (e, j) { return [e, a[0][j], a[1][j], a[2][j], a[0][j] + a[1][j] + a[2][j]]; }), tot: ['Toplam', topla(a[0]), topla(a[1]), topla(a[2]), topla(a[0]) + topla(a[1]) + topla(a[2])] }], not: 'Bugüne göre; seçilen dönemde talebi gelen kayıtlar.' + (tz ? ' ' + tz + ' kayıtta tarih yok.' : '') };
  });
  kart('es', 'bekleyen', 'bekBolge', 'Bölgelere göre bekleyenler', { tam: true, tumBolge: true }, function (X) {
    var h = X.h, Kk = X.D.k, B = [], i; for (i = 0; i < GM.NB; i++) B.push([0, 0, 0, 0, 0, null]);
    for (i = 0; i < h.n; i++) {
      var q = h.son[i] === 12 ? 0 : h.son[i] === 11 ? 1 : h.son[i] === 14 ? 2 : -1; if (q < 0 || !(X.P.uyar(h.talep[i]) || (X.P.tum && !h.talep[i]))) continue;
      var o = B[h.b[i]], t = q === 1 && Kk.nalim[i] != null ? Kk.nalim[i] : Kk.talep[i]; o[q]++; if (t != null) { var g = X.today - t; if (g > 30) o[3]++; if (g > 90) o[4]++; if (o[5] == null || g > o[5]) o[5] = g; }
    }
    var L = B.map(function (o, k) { return { q: k, o: o, t: o[0] + o[1] + o[2] }; }).filter(function (z) { return z.t; }).sort(function (a, b) { return b.t - a.t; }); if (!L.length) return { bos: true };
    var c = function (j) { return topla(L.map(function (z) { return z.o[j]; })); };
    return { g: [{ tip: 'bolge', f: 'int', se: [{ ad: 'Numune bekleniyor', r: R.a }, { ad: 'Teslim bekleniyor', r: R.b }, { ad: 'Durumu girilmemiş', r: R.gri2 }], rows: L.map(function (z) { return { q: z.q, ad: bAd(z.q), v: z.o.slice(0, 3), t: z.t }; }) }],
      t: [{ cols: [kol('Bölge'), kol('Numune', 'intz'), kol('Teslim', 'intz'), kol('Girilmemiş', 'intz'), kol('Toplam', 'int'), kol('30 günü geçen', 'intz'), kol('90 günü geçen', 'intz'), kol('En eski (gün)', 'int')], rows: L.map(function (z) { return [bAd(z.q)].concat(z.o.slice(0, 3), [z.t], z.o.slice(3)); }), tot: ['Türkiye', c(0), c(1), c(2), topla(L.map(function (z) { return z.t; })), c(3), c(4), Math.max.apply(null, L.map(function (z) { return z.o[5] || 0; }))], kod: L.map(function (z) { return z.q; }) }], not: 'Bugüne göre; seçilen dönemde talebi gelen kayıtlar.' };
  });

  /* ---------------- MİHMANDARLIK ---------------- */
  var MIH_OLCU = [['top', 'Hücresel ürün toplama'], ['talep', 'Talep'], ['sk', 'Sağlık kontrolü'], ['tas', 'Ürün taşıma'], ['ipt', 'Toplama iptali']];
  var mihOlcu = function (h) { return { top: { ad: 'Hücresel ürün toplama', g: h.td }, talep: { ad: 'Talep', g: h.talep }, sk: { ad: 'Sağlık kontrolü', g: h.sk, s: function (i) { return h.oldu[i]; } }, tas: { ad: 'Ürün taşıma', g: h.tas, bol: h.kb }, ipt: { ad: 'Toplama iptali', g: h.ipt } }; };
  var mihT = function (X, P) { var R0 = GM.topla.mih(X.D, P.ic, null, X.today); return X.b >= 0 ? R0.B[X.b] : R0.T; };
  /** toplanan ürünün türleri: “DLİ 4 · Periferik 61 · Kemik iliği 3” (T: GM.topla.mih toplamı) */
  KI.urunYazi = function (T) { return 'DLİ ' + sayi(T.dli) + ' · Periferik ' + sayi(T.top - T.kemik - T.dli) + ' · Kemik iliği ' + sayi(T.kemik); };
  kart('mih', '', 'kpi', 'Dönemin göstergeleri', { tam: true }, function (X) {
    var T = mihT(X, X.P), O = X.onc ? mihT(X, X.onc) : null, p = function (k) { return O ? O[k] : null; };
    return { kpi: [fark('Mihmandarlık talebi', T.talep, p('talep'), 'int', 1), fark('Sağlık kontrolü', T.sk, p('sk'), 'int', 1, 'uygun bulunan ' + yuzde(T.uygunOran)), fark('Hücresel ürün toplama', T.top, p('top'), 'int', 1, KI.urunYazi(T)), fark('Teslim edilen taşıma', T.tasima, p('tasima'), 'int', 1, 'hava ' + sayi(T.hava) + ' · kara ' + sayi(T.kara)),
      fark('Uygun bulunma oranı', T.uygunOran, p('uygunOran'), 'pct', 1, sayi(T.uygun) + ' / ' + sayi(T.deger) + ' değerlendirme'), fark('Toplama iptali', T.topIptal, p('topIptal'), 'int', -1, 'planların ' + yuzde(T.topIptalOran)), fark('Toplama ertelemesi', T.topErtele, p('topErtele'), 'int', -1), fark('İkinci gün toplama', T.ikinciGun, p('ikinciGun'), 'int', 0, 'toplamaların ' + yuzde(T.ikinciOran)),
      fark('Talepten toplamaya', T.talepTop, p('talepTop'), 'gun', -1, 'ortalama'), fark('Sağlık kontrolünden toplamaya', T.skTop, p('skTop'), 'gun', -1, 'ortalama'), fark('Görev alan kurye', T.kurye, p('kurye'), 'int', 0), fark('Yurt dışına giden ürün', T.topYD, p('topYD'), 'int', 0, 'yurt içi ' + sayi(T.topYI))],
      not: 'Her iş kendi tarihinde sayılır: talep geliş, sağlık kontrolü son SK, toplanan ürün taşıma (yoksa toplama), taşıma teslim tarihinde. Taşıma, kuryenin bölgesine yazılır.' };
  });
  kart('mih', '', 'akis', 'Talep, sağlık kontrolü, toplama ve taşıma', {}, function (X) { var o = mihOlcu(X.h); return zaman(X.h, X, 'cizgi', [Object.assign(o.talep, { r: R.a }), Object.assign(o.sk, { r: R.b }), Object.assign(o.top, { r: R.c }), Object.assign(o.tas, { r: R.d })]); });
  kart('mih', '', 'gecen', 'Yıllarla karşılaştırma', { olcu: MIH_OLCU }, function (X) { return karsilastir(X.h, X, mihOlcu(X.h)[X.olcu]); });
  kart('mih', '', 'huni', 'Talepten toplamaya', {}, function (X) {
    var h = X.h, M = X.D, H = GM.mihTanim.hazirla(M), n = [0, 0, 0, 0, 0], sur = 0, i;
    for (i = 0; i < h.n; i++) {
      if ((X.b >= 0 && h.b[i] !== X.b) || !X.P.uyar(h.talep[i]) || (M.k.cesit[i] >= 0 && !H.tum[M.k.cesit[i]])) continue;
      n[0]++; if (h.oldu[i]) n[1]++; if (h.sd[i] === 1) n[2]++; if (M.k.toplandi[i]) n[3]++; else if (h.plan[i]) sur++; if (M.k.teslim[i]) n[4]++;
    }
    if (!n[0]) return { bos: true };
    var L = ['Talep (tüm süreç)', 'Sağlık kontrolüne gitti', 'Uygun bulundu', 'Ürün toplandı'].map(function (a, q) { return [a, n[q]]; });
    return { g: [{ tip: 'huni', f: 'int', rows: L }], t: [{ cols: [kol('Adım'), kol('Süreç', 'int'), kol('Talebe oranı', 'pct'), kol('Önceki adıma oranı', 'pct')], rows: L.map(function (r, q) { return [r[0], r[1], oran(r[1], n[0]), q ? oran(r[1], L[q - 1][1]) : null]; }) }], not: 'Dönemde talebi gelen süreçlerin bugünkü durumu.' + (sur ? ' ' + sayi(sur) + ' sürecin toplaması ileri tarihte planlı.' : '') };
  });
  kart('mih', '', 'yurt', 'Hücresel ürün toplama · yurt içi ve yurt dışı', {}, function (X) { var h = X.h, Y = X.D.k.yurtDisi; return zaman(h, X, 'yigin', [{ ad: 'Yurt içi', r: R.a, g: h.td, s: function (i) { return !Y[i]; } }, { ad: 'Yurt dışı', r: R.b, g: h.td, s: function (i) { return !!Y[i]; } }]); });
  kart('mih', '', 'yontem', 'Hücresel ürün toplama · yönteme göre', {}, function (X) { var h = X.h, z = function (ad, r, k) { return { ad: ad, r: r, g: h.td, s: function (i) { return h.yon[i] === k; } }; }; return zaman(h, X, 'yigin', [z('Periferik', R.a, 1), z('Kemik iliği', R.b, 2), z('DLİ', R.c, 3)]); });
  kart('mih', '', 'ek', 'Toplama ve taşımanın ayrıntıları', { tam: true, tabloAc: true }, function (X) {
    var T = mihT(X, X.P), O = X.onc ? mihT(X, X.onc) : null, L = [['Hücresel ürün toplama', 'top'], ['DLİ', 'dli'], ['Periferik', null, function (t) { return t.top - t.kemik - t.dli; }], ['Kemik iliği', 'kemik'], ['İkinci gün toplama', 'ikinciGun'], ['Şehir dışında toplanan', 'topSehirDisi'], ['IDM tekrarı istenen', 'idm'], ['G-CSF başlayan', 'gcsf'],
      ['Teslim edilen taşıma', 'tasima'], ['Havayolu', 'hava'], ['Karayolu', 'kara'], ['Demiryolu', 'demir'], ['Şehir dışı taşıma', 'tasSehirDisi']].map(function (z) { var f = z[2] || function (t) { return t[z[1]]; }, v = f(T), p = O ? f(O) : null; return [z[0], v].concat(O ? [p, p ? (v - p) / p : null] : []); });
    if (!L.some(function (r) { return r[1]; })) return { bos: true };
    return { g: [{ tip: 'yatay', f: 'int', r: R.a, rows: L.map(function (r) { return [r[0], r[1]]; }) }], t: [{ cols: [kol('Gösterge'), kol(X.P.ad, 'int')].concat(O ? [kol(X.onc.ad + (X.onc.lim ? ' (aynı güne kadar)' : ''), 'int'), kol('Değişim', 'pct')] : []), rows: L }], not: O ? 'Karşılaştırılan dönem ' + X.onc.ad + (X.onc.lim ? ', bugünkü güne kadar' : '') + '.' : '' };
  });
  kart('mih', 'sure', 'sureSeri', 'Ortalama süreler', {}, function (X) {
    var h = X.h, z = function (ad, r, d) { return { ad: ad, r: r, g: h.td, s: function (i) { return d[i] >= 0; }, v: function (i) { return d[i]; }, ort: true }; };
    return zaman(h, X, 'cizgi', [z('Talep → SK', R.a, h.sTS), z('SK → toplama', R.b, h.sST), z('Talep → toplama', R.c, h.sTT)], 'dec1', { ort: true, not: 'Gün olarak; ürünü toplanan süreçler, toplama dönemine göre.' });
  });
  kart('mih', 'sure', 'sureDag', 'Talepten toplamaya geçen sürenin dağılımı', {}, function (X) {
    var h = X.h, SN = [30, 45, 60, 90, 120], a = sifir(6), v = [], i; for (i = 0; i < h.n; i++) if (h.sTT[i] >= 0 && X.P.uyar(h.td[i]) && (X.b < 0 || h.b[i] === X.b)) { a[kacinci(SN, h.sTT[i])]++; v.push(h.sTT[i]); }
    if (!v.length) return { bos: true };
    return { g: [{ tip: 'sutun', et: araliklar(SN), uzun: araliklar(SN, 'gün'), f: 'int', se: [{ ad: 'Süreç', r: R.c, v: a }] }], t: [{ cols: [kol('Süre'), kol('Süreç', 'int'), kol('Pay', 'pct')], rows: araliklar(SN, 'gün').map(function (e, q) { return [e, a[q], a[q] / v.length]; }), tot: ['Toplam', v.length, 1] }], not: 'Ortalama ' + S(Math.round(topla(v) / v.length * 10) / 10).replace('.', ',') + ' gün, ortanca ' + S(ortanca(v)).replace('.', ',') + ' gün.' };
  });
  kart('mih', 'sure', 'sureBolge', 'Bölgelere göre süreler', { tumBolge: true }, function (X) {
    var R0 = GM.topla.mih(X.D, X.P.ic, null, X.today), L = R0.B.map(function (o, q) { return { q: q, o: o }; }).filter(function (z) { return z.o.talepTop != null || z.o.skTop != null; }).sort(function (a, b) { return (b.o.talepTop || 0) - (a.o.talepTop || 0); }); if (!L.length) return { bos: true };
    var sat = function (ad, o) { return [ad, o.top, o.talepSk, o.skTop, o.talepTop]; };
    return { g: [{ tip: 'yatay', f: 'dec1', r: R.c, rows: L.map(function (z) { return [bAd(z.q), z.o.talepTop || 0]; }) }], t: [{ cols: [kol('Bölge'), kol('Toplanan', 'int'), kol('Talep → SK', 'dec1'), kol('SK → toplama', 'dec1'), kol('Talep → toplama', 'dec1')], rows: L.map(function (z) { return sat(bAd(z.q), z.o); }), tot: sat('Türkiye', R0.T), kod: L.map(function (z) { return z.q; }) }], not: 'Grafik: talepten toplamaya ortalama gün.' };
  });
  kart('mih', 'bolge', 'karne', 'Bölge karnesi', { tam: true, tumBolge: true, tabloAc: true }, function (X) {
    var R0 = GM.topla.mih(X.D, X.P.ic, null, X.today), L = R0.B.map(function (o, q) { return { q: q, o: o }; }).filter(function (z) { return z.o.talep || z.o.skPlan || z.o.top || z.o.tasima; }).sort(function (a, b) { return b.o.top - a.o.top || b.o.talep - a.o.talep; }); if (!L.length) return { bos: true };
    var sat = function (ad, o) { return [ad, o.talep, o.sk, o.uygunOran, o.top, o.topYI, o.topYD, o.topIptal, o.topIptalOran, o.topErtele, o.tasima, o.kurye, o.talepTop, o.plan30]; };
    return { g: [{ tip: 'bolge', f: 'int', se: [{ ad: 'Yurt içi', r: R.a }, { ad: 'Yurt dışı', r: R.b }], rows: L.filter(function (z) { return z.o.top; }).map(function (z) { return { q: z.q, ad: bAd(z.q), v: [z.o.topYI, z.o.topYD], t: z.o.top }; }) }],
      t: [{ cols: [kol('Bölge'), kol('Talep', 'int'), kol('SK', 'int'), kol('Uygun %', 'pct'), kol('Toplanan', 'int'), kol('Yurt içi', 'intz'), kol('Yurt dışı', 'intz'), kol('Top. iptali', 'intz'), kol('İptal %', 'pct'), kol('Erteleme', 'intz'), kol('Taşıma', 'intz'), kol('Kurye', 'intz'), kol('Talep→top. gün', 'dec1'), kol('30 günde plan', 'intz')], rows: L.map(function (z) { return sat(bAd(z.q), z.o); }), tot: sat('Türkiye', R0.T), kod: L.map(function (z) { return z.q; }), isi: 'sutun' }],
      not: 'Bölge: süreci takip eden bölge; taşıma ve kurye, kuryenin bölgesidir. “30 günde plan” bugünden sonraki 30 gündür, dönem seçiminden etkilenmez.' };
  });
  kart('mih', 'bolge', 'bolgeAy', 'Bölge ve zaman tablosu', { tam: true, tumBolge: true, olcu: MIH_OLCU, tabloAc: true }, function (X) { var z = mihOlcu(X.h)[X.olcu], t = bolgeZaman(X.h, X, z, 'int'); return t.rows.length ? { t: [t], g: [{ tip: 'bolge', f: 'int', se: [{ ad: z.ad, r: R.a }], rows: t.rows.map(function (r, i) { return { q: t.kod[i], ad: r[0], v: [r[r.length - 1]], t: r[r.length - 1] }; }) }] } : { bos: true }; });
  // sağlık kontrolü ve iptal
  kart('mih', 'saglik', 'skSeri', 'Sağlık kontrolünün sonucu', {}, function (X) { var h = X.h; return zaman(h, X, 'yigin', [{ ad: 'Gidildi', r: R.a, g: h.sk, s: function (i) { return h.oldu[i]; } }, { ad: 'İptal', r: R.d, g: h.sk, s: function (i) { return !h.oldu[i] && h.si[i] === 1; } }, { ad: 'Vazgeçme', r: R.c, g: h.sk, s: function (i) { return !h.oldu[i] && h.si[i] === 3; } }]); });
  kart('mih', 'saglik', 'uygunSeri', 'Uygun bulunma oranı', {}, function (X) { var h = X.h; return zaman(h, X, 'cizgi', [{ ad: 'Uygun bulunan', r: R.b, g: h.sk, s: function (i) { return h.sd[i] > 0; }, v: function (i) { return h.sd[i] === 1 ? 1 : 0; }, ort: true }], 'pct', { ort: true, genelAd: 'Dönem', not: 'Sağlık değerlendirme sonucu girilmiş süreçler içinde.' }); });
  kart('mih', 'saglik', 'sds', 'Sağlık değerlendirme sonuçları', {}, function (X) { return siraKart(dagil(X.h, X.P, X.b, { g: X.h.sk, s: function (i) { return X.h.sd[i] > 0; } }, X.D.k.sds, X.D.s.sds), 'Sonuç', R.b, { deg: 'Süreç', not: 'Sağlık kontrolü dönemde olan süreçler.' }); });
  kart('mih', 'saglik', 'skNeden', 'SK iptal, erteleme ve vazgeçme nedenleri', {}, function (X) { var k = X.D.k; return siraKart(dagil(X.h, X.P, X.b, { g: X.h.sk, s: function (i) { return k.ski[i] >= 0; } }, k.skn, X.D.s.skn, 'Neden girilmemiş'), 'Neden', R.c, { deg: 'Süreç' }); });
  kart('mih', 'saglik', 'topSeri', 'Toplama iptali ve ertelemesi', {}, function (X) { var h = X.h; return zaman(h, X, 'sutun', [{ ad: 'İptal', r: R.d, g: h.ipt }, { ad: 'Erteleme', r: R.a, g: h.ert }], 'int', { not: 'Planlanan toplama tarihine göre. Ertelenip sonra toplanan süreç de ertelemede sayılır.' }); });
  kart('mih', 'saglik', 'topNeden', 'Toplama iptal nedenleri', {}, function (X) { return siraKart(dagil(X.h, X.P, X.b, { g: X.h.ipt, s: function (i) { return X.h.ipt[i] > 0; } }, X.D.k.tien, X.D.s.tien, 'Neden girilmemiş'), 'Neden', R.d, { deg: 'Süreç' }); });
  // ürün taşıma
  kart('mih', 'tasima', 'vasita', 'Taşımalar · vasıtaya göre', {}, function (X) { var h = X.h, z = function (ad, r, k) { return { ad: ad, r: r, g: h.tas, bol: h.kb, s: function (i) { return h.vas[i] === k; } }; }; return zaman(h, X, 'yigin', [z('Havayolu', R.a, 0), z('Karayolu', R.b, 1), z('Demiryolu', R.c, 2), z('Girilmemiş', R.gri, 3)], 'int', { not: 'Teslim edilen taşımalar, teslim tarihine göre.' }); });
  kart('mih', 'tasima', 'tasBolge', 'Bölgelere göre taşıma', { tumBolge: true }, function (X) { var h = X.h, z = function (ad, r, k) { return { ad: ad, r: r, g: h.tas, bol: h.kb, s: function (i) { return h.vas[i] === k; } }; }; var o = bolgeYigin(h, X, [z('Havayolu', R.a, 0), z('Karayolu', R.b, 1), z('Demiryolu', R.c, 2), z('Girilmemiş', R.gri, 3)]); if (!o.bos) o.not = 'Bölge: 1. kuryenin bölgesi.'; return o; });
  kart('mih', 'tasima', 'gun', 'Haftanın günleri', {}, function (X) {
    var h = X.h, a = sifir(7), b = sifir(7), i; for (i = 0; i < h.n; i++) { if (h.tdS[i] != null && X.P.uyar(h.td[i]) && (X.b < 0 || h.b[i] === X.b)) a[DT.weekday(h.tdS[i]) - 1]++; if (h.tasS[i] != null && X.P.uyar(h.tas[i]) && (X.b < 0 || h.kb[i] === X.b)) b[DT.weekday(h.tasS[i]) - 1]++; }
    var ta = topla(a), tb = topla(b); if (!ta && !tb) return { bos: true };
    return { g: [{ tip: 'sutun', et: ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'], uzun: DT.GUNLER, f: 'int', se: [{ ad: 'Hücresel ürün toplama', r: R.a, v: a }, { ad: 'Teslim edilen taşıma', r: R.b, v: b }] }], t: [{ cols: [kol('Gün'), kol('Ürün toplama', 'int'), kol('Pay', 'pct'), kol('Taşıma', 'int'), kol('Pay', 'pct')], rows: DT.GUNLER.map(function (g, q) { return [g, a[q], oran(a[q], ta), b[q], oran(b[q], tb)]; }), tot: ['Toplam', ta, ta ? 1 : null, tb, tb ? 1 : null] }] };
  });
  kart('mih', 'tasima', 'merkez', 'Toplama merkezleri', {}, function (X) { return siraKart(dagil(X.h, X.P, X.b, { g: X.h.td, s: function (i) { return X.h.td[i] > 0; } }, X.D.k.tm, X.D.s.tm, 'Merkez girilmemiş'), 'Toplama merkezi', R.a, { en: 12, deg: 'Ürün' }); });
  kart('mih', 'tasima', 'nmil', 'Ürünün gittiği iller', {}, function (X) { return siraKart(dagil(X.h, X.P, X.b, { g: X.h.td, s: function (i) { return X.h.td[i] > 0; } }, X.D.k.nmil, X.D.s.nmil, 'İl girilmemiş'), 'Nakil merkezi ili', R.b, { en: 12, deg: 'Ürün' }); });
  kart('mih', 'tasima', 'yuk', 'Kurye iş yükünün dağılımı', {}, function (X) {
    var h = X.h, k = X.D.k, Y = {}, i, ek = function (z) { if (z >= 0) Y[z] = (Y[z] || 0) + 1; }; for (i = 0; i < h.n; i++) if (X.P.uyar(h.tas[i]) && (X.b < 0 || h.kb[i] === X.b)) { ek(k.k1[i]); ek(k.k2[i]); }
    var V = Object.keys(Y).map(function (z) { return Y[z]; }), SN = [2, 5, 10, 20], ET = ['1–2', '3–5', '6–10', '11–20', '21+'], a = sifir(5), g = sifir(5); if (!V.length) return { bos: true };
    V.forEach(function (v) { var q = kacinci(SN, v); a[q]++; g[q] += v; });
    return { g: [{ tip: 'sutun', et: ET, uzun: ET.map(function (e) { return e + ' görev'; }), f: 'int', se: [{ ad: 'Kurye sayısı', r: R.d, v: a }] }], t: [{ cols: [kol('Görev sayısı'), kol('Kurye', 'int'), kol('Pay', 'pct'), kol('Toplam görev', 'int'), kol('Görev payı', 'pct')], rows: ET.map(function (e, q) { return [e, a[q], a[q] / V.length, g[q], g[q] / topla(g)]; }), tot: ['Toplam', V.length, 1, topla(g), 1] }], not: 'Bir taşımada 1. ve 2. kurye ayrı görev sayılır. En yoğun kurye ' + sayi(Math.max.apply(null, V)) + ' görev, ortanca ' + S(ortanca(V)).replace('.', ',') + ' görev.' };
  });
  kart('mih', 'tasima', 'personel', 'Personele göre ürün taşıma', { tam: true, tablo: true, tabloAc: true }, function (X) {
    // kurye adı Türkiye verisinde yoktur; Koordinasyon’da bu cihazdaki kayıt tablosundan (X.T) okunur
    var KT = root.KT, T = X.T, G = {}, i, c1 = KT.C(T, 'kurye'), c2 = KT.C(T, 'kurye2'), PB = {}; if (c1 < 0 && c2 < 0) return { bos: true };
    var ad1 = function (v) { return S(v).replace(/\s+/g, ' ').trim(); }, gn = function (v) { return typeof v === 'number' && v > 20000 && v < 80000 ? Math.floor(v) : null; };
    KT.mihPersonel(T).forEach(function (p) { PB[DT.fold(ad1(p.ad))] = p.bolge; });
    var ek = function (v, q, hava, t) { var ad = ad1(v), k = DT.fold(ad); if (!k) return; var b = GM.bolgeIdx(PB[k]); if (X.b >= 0 && b !== X.b) return; var o = G[k] || (G[k] = { ad: ad, b: b, n: [0, 0], hava: 0, son: 0, gun: {} }); o.n[q]++; if (hava) o.hava++; o.gun[t] = 1; if (t > o.son) o.son = t; };
    for (i = 0; i < T.n; i++) {
      if (!/^teslim edildi/.test(DT.fold(ad1(KT.alan(T, i, 'teslim'))))) continue;   // GM ile aynı kural: teslim edilen taşıma, teslim (yoksa taşıma) tarihinde
      var t = gn(KT.alan(T, i, 'teslimT')); if (t == null) t = gn(KT.alan(T, i, 'tast')); if (t == null || !X.P.ic(t)) continue;
      var hv = DT.fold(ad1(KT.alan(T, i, 'vasita'))).indexOf('hava') === 0; if (c1 >= 0) ek(KT.al(T, i, c1), 0, hv, t); if (c2 >= 0) ek(KT.al(T, i, c2), 1, hv, t);
    }
    var L = Object.keys(G).map(function (k) { return G[k]; }).sort(function (a, b) { return b.n[0] + b.n[1] - a.n[0] - a.n[1] || a.ad.localeCompare(b.ad, 'tr'); }); if (!L.length) return { bos: true };
    var c = function (f) { return topla(L.map(f)); };
    return { g: [{ tip: 'yatay', f: 'int', r: R.a, rows: L.slice(0, 15).map(function (o) { return [okunur(o.ad), o.n[0] + o.n[1]]; }) }], t: [{ cols: [kol('Personel'), kol('Bölge'), kol('Görev', 'int'), kol('1. kurye', 'intz'), kol('2. kurye', 'intz'), kol('Havayolu', 'intz'), kol('Görevli gün', 'int'), kol('Son görev', 'date')], rows: L.map(function (o) { return [okunur(o.ad), o.b >= 0 ? bAd(o.b) : '', o.n[0] + o.n[1], o.n[0], o.n[1], o.hava, Object.keys(o.gun).length, o.son]; }), tot: ['Toplam', '', c(function (o) { return o.n[0] + o.n[1]; }), c(function (o) { return o.n[0]; }), c(function (o) { return o.n[1]; }), c(function (o) { return o.hava; }), null, null] }], not: 'Teslim edilen taşımalar; bu cihazdaki iş emri tablosundan.' + (L.length > 15 ? ' Grafikte ilk 15 kişi.' : '') };
  });
  // önümüzdeki işler
  // plan kartları bütün tarihlerle açılır (yıl sonunda gelecek yılın işleri de görünsün); dönem seçilmemişken grafik önümüzdeki sekiz haftadır
  kart('mih', 'plan', 'planSeri', 'Planlı sağlık kontrolü ve toplama', { bas: { y: 0, m: 0 } }, function (X) {
    var h = X.h, L = [{ ad: 'Planlı sağlık kontrolü', r: R.b, g: h.planSk }, { ad: 'Planlı toplama', r: R.a, g: h.plan }], nt = 'Bugün ve sonrası; iptal edilen ve ertelenip yeni tarihi girilmeyen işler alınmaz.', X2 = X;
    if (X.P.tum) {
      var KV = { ad: [], uzun: [], gelecek: [], sutun: 'Hafta' }, bas = [], w, q, M = {}; for (w = 0; w < 8; w++) { var g = DT.weekStart(X.today) + w * 7; bas.push(g); KV.ad.push(DT.fmtShort(g)); KV.uzun.push(DT.fmtShort(g) + ' – ' + DT.fmtShort(g + 6)); KV.gelecek.push(false); for (q = 0; q < 7; q++) M[ymd(g + q)] = w; }
      KV.ad.push('Sonrası'); KV.uzun.push(DT.fmt(bas[7] + 7) + ' ve sonrası'); KV.gelecek.push(false); KV.ix = function (v) { return M[v] != null ? M[v] : 8; }; X2 = Object.assign({}, X, { KV: KV }); nt = 'Haftanın ilk günü yazılıdır. ' + nt;
    }
    return zaman(h, X2, 'sutun', L, 'int', { not: nt });
  });
  kart('mih', 'plan', 'planBolge', 'Planlı işler · bölgelere göre', { tumBolge: true, bas: { y: 0, m: 0 } }, function (X) { var h = X.h; return bolgeYigin(h, X, [{ ad: 'Planlı sağlık kontrolü', r: R.b, g: h.planSk }, { ad: 'Planlı toplama', r: R.a, g: h.plan }]); });
  kart('mih', 'plan', 'planMerkez', 'Planlı toplamaların merkezleri', { bas: { y: 0, m: 0 } }, function (X) { return siraKart(dagil(X.h, X.P, X.b, { g: X.h.plan, s: function (i) { return X.h.plan[i] > 0; } }, X.D.k.tm, X.D.s.tm, 'Merkez girilmemiş'), 'Toplama merkezi', R.a, { deg: 'Toplama' }); });

  /* ---------------- MALİ İŞLER ---------------- */
  var FONK = ['Kazanım', 'Mihmandarlık', 'Ürün taşıma', 'Diğer'], FR = [R.a, R.b, R.c, R.gri];
  function maliT(X, P, b) {
    var h = X.h, k = X.D.k, o = { toplam: 0, fonk: [0, 0, 0, 0], bag: 0, per: 0, n: 0, gun: 0, ref: 0, yok: 0, kisi: {} }, i;
    for (i = 0; i < h.n; i++) { if ((b >= 0 && h.b[i] !== b) || !P.uyar(h.t[i])) continue; var u = h.u[i]; o.toplam += u; o.fonk[h.f[i]] += u; o.n++; o.gun += k.gun[i]; if (h.bag[i]) { o.bag += u; if (k.kid[i] >= 0) o.kisi[k.kid[i]] = 1; } else o.per += u; if (k.ref[i] === 1) o.ref++; else if (k.ref[i] === 0) o.yok++; }
    o.kisiN = Object.keys(o.kisi).length; o.kisiBasi = oran(o.bag, o.kisiN); return o;
  }
  KI.maliTopla = function (depo, P, b, today) { return maliT({ h: maliH(depo.mali, today), D: depo.mali }, P, b == null ? -1 : b); };
  var tutarZ = function (h, o) { return Object.assign({ g: h.t, v: function (i) { return h.u[i]; } }, o); };
  var MALI_OLCU = [['top', 'Toplam'], ['0', 'Kazanım'], ['1', 'Mihmandarlık'], ['2', 'Ürün taşıma'], ['bag', 'Bağışçı gideri']];
  var maliOlcu = function (h, k) { return k === 'top' ? tutarZ(h, { ad: 'Gider', f: 'tl0' }) : k === 'bag' ? tutarZ(h, { ad: 'Bağışçı gideri', f: 'tl0', s: function (i) { return h.bag[i]; } }) : tutarZ(h, { ad: FONK[+k], f: 'tl0', s: function (i) { return h.f[i] === +k; } }); };
  /** yılın bütçe, aylık rapor ve sarf bilgisi: veri kaynağında her yıl ayrı; Genel Müdürlük dosyasında yalnız dosyanın yılı · yoksa null */
  KI.yilEk = function (F, y) { if (!F) return null; if (F.yillik && F.yillik[y]) return F.yillik[y]; var by = F.butce && F.butce.yil ? +F.butce.yil : null; if (by == null) { var c = {}, i; for (i = 0; i < F.n; i++) { var q = DT.year(F.k.tarih[i]); c[q] = (c[q] || 0) + 1; } by = +Object.keys(c).sort(function (a, b) { return c[b] - c[a]; })[0]; } return by === y ? { butce: F.butce, aylikRapor: F.aylikRapor, sarf: F.sarf } : null; };

  kart('mali', '', 'kpi', 'Dönemin göstergeleri', { tam: true }, function (X) {
    var T = maliT(X, X.P, X.b), O = X.onc ? maliT(X, X.onc, X.b) : null, p = function (f) { return O ? f(O) : null; };
    return { kpi: [fark('Toplam gider', T.toplam, p(function (o) { return o.toplam; }), 'tl0', 0, sayi(T.n) + ' gider satırı')].concat([0, 1, 2].map(function (f) { return fark(FONK[f], T.fonk[f], p(function (o) { return o.fonk[f]; }), 'tl0', 0, 'giderin ' + yuzde(oran(T.fonk[f], T.toplam))); }),
      [fark('Bağışçı gideri', T.bag, p(function (o) { return o.bag; }), 'tl0', 0, sayi(T.kisiN) + ' bağışçı'), fark('Bağışçı başına', T.kisiBasi, p(function (o) { return o.kisiBasi; }), 'tl0', -1), fark('Personel ve hizmet', T.per, p(function (o) { return o.per; }), 'tl0', 0, 'giderin ' + yuzde(oran(T.per, T.toplam))), fark('Konaklama', T.gun, p(function (o) { return o.gun; }), 'int', 0, 'gün · refakatçili ' + sayi(T.ref) + ' satır')]), not: 'Ay, giderdeki AY sütunudur (aylık raporla aynı); yıl tarihten gelir.' };
  });
  kart('mali', '', 'akis', 'Gider · fonksiyona göre', {}, function (X) { var h = X.h, L = [0, 1, 2, 3].map(function (f) { return tutarZ(h, { ad: FONK[f], r: FR[f], s: function (i) { return h.f[i] === f; } }); }); if (!tek(h, X.P, X.b, L[3])) L.pop(); return zaman(h, X, 'yigin', L, 'tl0'); });
  kart('mali', '', 'gecen', 'Yıllarla karşılaştırma', { olcu: MALI_OLCU }, function (X) { return karsilastir(X.h, X, maliOlcu(X.h, X.olcu)); });
  kart('mali', '', 'fonk', 'Fonksiyonların payı', {}, function (X) { var T = maliT(X, X.P, X.b); if (!T.n) return { bos: true }; var L = FONK.map(function (a, f) { return [a, T.fonk[f], FR[f]]; }).filter(function (r) { return r[1]; }); return { g: [{ tip: 'pay', f: 'tl0', rows: L }], t: [dokumTablo('Fonksiyon', L, 'tl', 'Gider')] }; });
  kart('mali', '', 'kisi', 'Bağışçı gideri ile personel ve hizmet gideri', {}, function (X) { var h = X.h; return zaman(h, X, 'yigin', [tutarZ(h, { ad: 'Personel ve hizmet', r: R.a, s: function (i) { return !h.bag[i]; } }), tutarZ(h, { ad: 'Bağışçı', r: R.d, s: function (i) { return !!h.bag[i]; } })], 'tl0'); });
  // bütçe ve birim maliyet
  kart('mali', 'butce', 'birikim', 'Birikimli gider ve bütçe', {}, function (X) {
    var P = X.P, h = X.h, KV = X.KV, s = seri(h, X.b, KV, [tutarZ(h, { ad: P.y ? P.ad : 'Gider', r: R.a })])[0], SE = [], f = 'tl0', Ek = P.y ? KI.yilEk(X.D, P.y) : null, B = Ek && Ek.butce && Ek.butce.butce != null ? Ek.butce.butce : null, nt = [];
    if (P.kip === 'yil') {   // yıl yıl gider ve varsa bütçesi
      if (bosMu([s])) return { bos: true };
      var bt = KV.ad.map(function (y) { var e = P.m ? null : KI.yilEk(X.D, +y); return e && e.butce && e.butce.butce != null ? e.butce.butce : null; }), var_ = X.b < 0 && bt.some(function (v) { return v != null; }); SE = [s]; if (var_) SE.push({ ad: 'Bütçe', r: R.gri, v: bt });
      return { g: [{ tip: 'sutun', et: KV.ad, uzun: KV.uzun, se: SE, f: f }], t: [{ cols: [kol('Yıl'), kol('Gider', 'tl')].concat(var_ ? [kol('Bütçe', 'tl'), kol('Harcanan', 'pct')] : []), rows: KV.uzun.map(function (y, j) { return [y, s.v[j]].concat(var_ ? [bt[j], bt[j] ? oran(s.v[j], bt[j]) : null] : []); }) }], not: 'Birikimli grafik için bir yıl seçin.' };
    }
    var bir = function (v, gel) { var t = 0; return v.map(function (x, j) { if (gel && gel[j] && x == null) return null; t += x || 0; return r2(t); }); };
    var O = P.m ? KI.donem(P.m === 1 ? P.y - 1 : P.y, P.m === 1 ? 12 : P.m - 1) : KI.donem(P.y - 1, 0), ko = kovalar(O, h.yr, X.today), so = seri(h, X.b, ko, [tutarZ(h, { ad: O.ad, r: R.gri })])[0];
    var a = bir(s.v, KV.gelecek), b = bir(so.v, null).slice(0, KV.ad.length), oncV = !bosMu([so]); if (bosMu([s]) && bosMu([so])) return { bos: true };
    SE.push({ ad: P.ad, r: R.a, v: a }); if (oncV) SE.push({ ad: O.ad, r: R.gri, v: b });
    if (B != null && !P.m && X.b < 0) SE.push({ ad: P.y + ' bütçesi', r: R.d, v: KV.ad.map(function () { return B; }) });
    if (B != null && !P.m && X.b < 0) { var T0 = topla(s.v); nt.push(T0 > B ? 'Bütçe ' + sayi(Math.round(T0 - B)) + ' ₺ aşıldı (' + yuzde(T0 / B) + ').' : 'Bütçenin ' + yuzde(T0 / B) + ' kadarı harcandı, kalan ' + sayi(Math.round(B - T0)) + ' ₺.'); }
    else if (!P.m && X.b < 0) nt.push(P.y + ' yılının bütçesi alınan dosyada yok.');
    return { g: [{ tip: 'cizgi', et: KV.ad, uzun: KV.uzun, se: SE, f: f }], t: [{ cols: [kol(KV.sutun), kol('Gider', 'tl'), kol('Birikimli', 'tl')].concat(oncV ? [kol(O.ad + ' birikimli', 'tl')] : [], B != null && !P.m && X.b < 0 ? [kol('Bütçeye oranı', 'pct')] : []), rows: KV.uzun.map(function (e, j) { return [e, s.v[j], a[j]].concat(oncV ? [b[j] == null ? null : b[j]] : [], B != null && !P.m && X.b < 0 ? [a[j] != null ? a[j] / B : null] : []); }) }], not: nt.join(' ') };
  });
  kart('mali', 'butce', 'butceKart', 'Bütçe, gelir ve tüp', { tumBolge: true }, function (X) {
    var P = X.P, y = P.y || (X.D.butce && X.D.butce.yil) || X.h.yr[1], Ek = KI.yilEk(X.D, +y), B = Ek && Ek.butce; if (!B) return { bos: true, not: y + ' yılının bütçe ve gelir bilgisi alınan dosyada yok (Gelir-Gider Raporu sayfası).' };
    var G = maliT(X, KI.donem(y, 0), -1).toplam, D = (B.dilim || []).filter(function (d) { return !P.m || P.ic(d.tarih); }), dt = topla(D.map(function (d) { return d.tutar; })), gt = topla(D.map(function (d) { return d.tup; }));
    var L = []; if (B.butce) L.push([y + ' gideri', G, B.butce, G > B.butce ? '#B42318' : R.a]); if (B.butce && B.gelir != null) L.push(['Tahsil edilen gelir', B.gelir, B.butce, R.b]);
    var rows = [['Yıl bütçesi', B.butce], ['Yılın gideri', G], ['Bütçeden kalan', B.butce != null ? B.butce - G : null], ['Gelir (tahsilat)', B.gelir], ['Gelir − gider', B.gelir != null ? B.gelir - G : null], ['Bakanlıktan beklenen', B.beklenen], ['Tüp başı bedel', B.birim]].filter(function (r) { return r[1] != null; });
    var t = [{ ad: y + ' bütçesi', cols: [kol('Gösterge'), kol('Tutar', 'tl')], rows: rows }];
    if (B.tupHedef) t.push({ ad: 'Tüp', cols: [kol('Gösterge'), kol('Sayı', 'int')], rows: [['Yıl hedefi', B.tupHedef], ['Teslim edilen', B.tupTeslim], ['Kalan', B.tupKalan]].filter(function (r) { return r[1] != null; }) });
    if (D.length) t.push({ ad: 'Tahsilat dilimleri' + (P.m ? ' · ' + DT.AYLAR[P.m - 1] : ''), cols: [kol('Tarih', 'date'), kol('Tutar', 'tl'), kol('Tüp', 'int'), kol('Tüp başı', 'tl')], rows: D.map(function (d) { return [d.tarih, d.tutar, d.tup, d.birim]; }), tot: ['Toplam', dt, gt || null, null] });
    return { g: [{ tip: 'ilerle', f: 'tl0', rows: L.concat(B.tupHedef ? [['Teslim edilen tüp', B.tupTeslim || 0, B.tupHedef, R.c, 'int']] : []) }], t: t, not: 'Gelir-Gider Raporu sayfasından; bütçe yıllıktır.' + (P.m ? ' Ay seçimi tahsilat dilimlerini süzer.' : '') + (P.y ? '' : ' Yıl seçilmediği için ' + y + ' gösteriliyor.') };
  });
  /** bir yılın aylık birim maliyetleri (GM.birim ile aynı hesap; her yıl için) */
  KI.birimYil = function (depo, y, today) {
    var F = depo.mali, h = maliH(F, today), Ek = KI.yilEk(F, y), AR = Ek && Ek.aylikRapor, MA = depo.mih ? GM.mihAylik(depo.mih, y) : null, g = [], ks = [], i; for (i = 0; i < 12; i++) { g.push([0, 0, 0, 0]); ks.push({}); }
    for (i = 0; i < h.n; i++) { if (Math.floor(h.t[i] / 10000) !== y) continue; var m = Math.floor(h.t[i] % 10000 / 100) - 1; g[m][h.f[i]] += h.u[i]; if (h.bag[i] && F.k.kid[i] >= 0) ks[m][F.k.kid[i]] = 1; }
    return g.map(function (a, q) {
      var ar = AR ? AR[q] : null, yi = ar && ar.yi != null ? ar.yi : MA ? MA.yi[q] : null, yd = ar && ar.yd != null ? ar.yd : MA ? MA.yd[q] : null, mb = ar && ar.mb != null ? ar.mb : Object.keys(ks[q]).length || null, kz = ar && ar.kz != null ? ar.kz : null, top = topla(a), nk = yi != null && yd != null ? yi + yd : null;
      return { ay: q, gider: a, toplam: top, yi: yi, yd: yd, mb: mb, kz: kz, nakil: nk, tasBirim: oran(a[2], yi), mihBirim: oran(a[1], mb), kazBirim: oran(a[0], kz), nakilBasi: oran(top, nk), rapor: !!(ar && ar.yi != null), mihYi: MA ? MA.yi[q] : null, mihYd: MA ? MA.yd[q] : null };
    });
  };
  kart('mali', 'butce', 'birim', 'Birim maliyetler', { tam: true, tumBolge: true }, function (X) {
    var P = X.P, c = [kol('Dönem'), kol('Yurt içi taşıma', 'intz'), kol('Yurt dışı toplama', 'intz'), kol('Hizmet verilen bağışçı', 'intz'), kol('Kazanım', 'intz'), kol('Taşıma başına', 'tl0'), kol('Bağışçı başına mihm.', 'tl0'), kol('Kazanım başına', 'tl0'), kol('Nakil başına', 'tl0')], L = [], et = [], uz = [], kay = false, tut = [];
    var ekle = function (ad, uzun, A) { var s = function (f) { var v = A.map(f).filter(function (x) { return x != null; }); return v.length ? topla(v) : null; }, t = topla(A.map(function (a) { return a.toplam; })); if (A.some(function (a) { return a.rapor; })) kay = true; if (!t) return; if (A.length === 1 && A[0].rapor && A[0].mihYi != null && (A[0].mihYi !== A[0].yi || A[0].mihYd !== A[0].yd)) tut.push(uzun + ' (rapor ' + A[0].yi + ' / ' + A[0].yd + ', tablo ' + A[0].mihYi + ' / ' + A[0].mihYd + ')'); var yi = s(function (a) { return a.yi; }), yd = s(function (a) { return a.yd; }), mb = s(function (a) { return a.mb; }), kz = s(function (a) { return a.kz; }), g = function (f) { return topla(A.map(function (a) { return a.gider[f]; })); }; et.push(ad); uz.push(uzun); L.push([uzun, yi, yd, mb, kz, oran(g(2), yi), oran(g(1), mb), oran(g(0), kz), oran(t, yi != null && yd != null ? yi + yd : null)]); };
    var yil = function (y) { return KI.birimYil(X.depo, y, X.today); };
    if (P.kip === 'ay') yil(P.y).forEach(function (a) { ekle(AY3[a.ay], DT.AYLAR[a.ay] + ' ' + P.y, [a]); });
    else if (P.kip === 'gun') { var m = P.m, y = P.y; ekle(AY3[m - 1] + ' ' + (y - 1), DT.AYLAR[m - 1] + ' ' + (y - 1), [yil(y - 1)[m - 1]]); var om = m === 1 ? 12 : m - 1, oy = m === 1 ? y - 1 : y; ekle(AY3[om - 1] + ' ' + oy, DT.AYLAR[om - 1] + ' ' + oy, [yil(oy)[om - 1]]); ekle(AY3[m - 1] + ' ' + y, DT.AYLAR[m - 1] + ' ' + y, [yil(y)[m - 1]]); }
    else for (var q = X.h.yr[0]; q <= X.h.yr[1]; q++) ekle(String(q), (P.m ? DT.AYLAR[P.m - 1] + ' ' : '') + q, P.m ? [yil(q)[P.m - 1]] : yil(q));
    if (!L.length) return { bos: true };
    var sr = function (ad, r, j) { return { ad: ad, r: r, v: L.map(function (x) { return x[j]; }) }; };
    return { g: [{ tip: L.length < 4 ? 'sutun' : 'cizgi', et: et, uzun: uz, f: 'tl0', se: [sr('Bir ürün taşıma', R.a, 5), sr('Bir bağışçının mihmandarlığı', R.b, 6), sr('Bir bağışçının kazanımı', R.c, 7)] }], t: [{ cols: c, rows: L }],
      not: 'Ürün taşıma gideri ÷ yurt içi taşıma; mihmandarlık gideri ÷ hizmet verilen bağışçı; kazanım gideri ÷ kazanım sayısı; nakil başına bütün gider ÷ (yurt içi + yurt dışı). ' + (kay ? 'Sayılar Aylık Rapor sayfasından, yoksa mihmandarlık tablosundan.' : 'Sayılar mihmandarlık tablosundan; kazanım sayısı Aylık Rapor’da yok.') + (P.kip === 'gun' ? ' Seçili ay, önceki ay ve geçen yılın aynı ayı.' : '') + (tut.length ? ' Aylık Rapor’daki taşıma / yurt dışı sayıları mihmandarlık tablosuyla tutmuyor: ' + tut.slice(-3).join(', ') + (tut.length > 3 ? ' ve ' + (tut.length - 3) + ' dönem daha' : '') + '.' : '') };
  });
  // bölgeler
  kart('mali', 'bolge', 'karne', 'Bölge karnesi', { tam: true, tumBolge: true, tabloAc: true }, function (X) {
    var G = maliT(X, X.P, -1), O = X.onc ? X.onc : null, Mt = X.depo.mih ? GM.topla.mih(X.depo.mih, X.P.ic, null, X.today) : null, L = [], q;
    for (q = 0; q < GM.NB; q++) { var o = maliT(X, X.P, q); if (o.n) L.push({ q: q, o: o, p: O ? maliT(X, O, q).toplam : null }); }
    L.sort(function (a, b) { return b.o.toplam - a.o.toplam; }); if (!L.length) return { bos: true };
    var sat = function (ad, o, p, m) { return [ad, o.toplam, oran(o.toplam, G.toplam)].concat(O ? [p ? (o.toplam - p) / Math.abs(p) : null] : [], [o.fonk[0], o.fonk[1], o.fonk[2], o.bag, o.kisiN, o.kisiBasi, o.n], Mt ? [m && m.top ? o.fonk[1] / m.top : null, m && m.tasima ? o.fonk[2] / m.tasima : null] : []); };
    return { g: [{ tip: 'bolge', f: 'tl0', se: [0, 1, 2].map(function (f) { return { ad: FONK[f], r: FR[f] }; }), rows: L.map(function (z) { return { q: z.q, ad: bAd(z.q), v: z.o.fonk.slice(0, 3), t: z.o.toplam }; }) }],
      t: [{ cols: [kol('Bölge'), kol('Gider', 'tl0'), kol('Pay', 'pct')].concat(O ? [kol('Değişim', 'pct')] : [], [kol('Kazanım', 'tl0'), kol('Mihmandarlık', 'tl0'), kol('Ürün taşıma', 'tl0'), kol('Bağışçı gideri', 'tl0'), kol('Bağışçı', 'intz'), kol('Bağışçı başına', 'tl0'), kol('Satır', 'int')], Mt ? [kol('Ürün başına mihm.', 'tl0'), kol('Taşıma başına', 'tl0')] : []), rows: L.map(function (z) { return sat(bAd(z.q), z.o, z.p, Mt && Mt.B[z.q]); }), tot: sat('Türkiye', G, O ? maliT(X, O, -1).toplam : null, Mt && Mt.T), kod: L.map(function (z) { return z.q; }), isi: 'sutun' }],
      not: (O ? 'Değişim ' + O.kisa + '. ' : '') + (Mt ? 'Ürün başına: mihmandarlık gideri ÷ toplanan ürün; taşıma başına: ürün taşıma gideri ÷ teslim edilen taşıma. ' : '') + 'Hücre rengi sütun içindeki sırayı gösterir.' };
  });
  kart('mali', 'bolge', 'bolgeAy', 'Bölge ve zaman tablosu', { tam: true, tumBolge: true, olcu: MALI_OLCU, tabloAc: true }, function (X) { var z = maliOlcu(X.h, X.olcu), t = bolgeZaman(X.h, X, z, 'tl0'); return t.rows.length ? { t: [t], g: [{ tip: 'bolge', f: 'tl0', se: [{ ad: z.ad, r: R.a }], rows: t.rows.map(function (r, i) { return { q: t.kod[i], ad: r[0], v: [r[r.length - 1]], t: r[r.length - 1] }; }) }] } : { bos: true }; });
  // kalemler
  var KALEM_OLCU = [['top', 'Bütün fonksiyonlar'], ['0', 'Kazanım'], ['1', 'Mihmandarlık'], ['2', 'Ürün taşıma'], ['bag', 'Yalnız bağışçı']];
  kart('mali', 'kalem', 'kalem', 'Harcama kalemleri', { olcu: KALEM_OLCU }, function (X) {
    var h = X.h, z = maliOlcu(h, X.olcu), k = X.D.k.kalem, G = {}, i, t = 0; for (i = 0; i < h.n; i++) { if ((X.b >= 0 && h.b[i] !== X.b) || !X.P.uyar(h.t[i]) || (z.s && !z.s(i))) continue; var o = G[k[i]] || (G[k[i]] = [0, 0, 0]); o[0] += h.u[i]; o[1]++; if (h.u[i] > o[2]) o[2] = h.u[i]; t += h.u[i]; }
    var L = Object.keys(G).map(function (c) { return [c < 0 ? 'Kalem girilmemiş' : okunur(X.D.s.kalem[c]), G[c][0], G[c][1], G[c][2]]; }).sort(function (a, b) { return b[1] - a[1]; });
    return siraKart(L, 'Kalem', R.a, { f: 'tl0', en: 14, t: { cols: [kol('Kalem'), kol('Gider', 'tl'), kol('Pay', 'pct'), kol('Satır', 'int'), kol('Ortalama', 'tl'), kol('En yüksek', 'tl')], rows: L.map(function (r) { return [r[0], r[1], oran(r[1], t), r[2], r[1] / r[2], r[3]]; }), tot: ['Toplam', t, t ? 1 : null, topla(L.map(function (r) { return r[2]; })), null, null] } });
  });
  kart('mali', 'kalem', 'sarf', 'Tıbbi sarf', { tumBolge: true }, function (X) {
    var P = X.P, y = P.y || (X.D.butce && X.D.butce.yil) || X.h.yr[1], Ek = KI.yilEk(X.D, +y), s = Ek && Ek.sarf; if (!s) return { bos: true, not: y + ' yılının tıbbi sarf sayfası alınan dosyada yok.' };
    var A = s.aylik.map(function (v, m) { return [DT.AYLAR[m], v]; }).filter(function (r, m) { return !P.m || m === P.m - 1; }), t = [], g = [];
    if (A.some(function (r) { return r[1]; })) { g.push({ tip: 'sutun', et: A.map(function (r) { return r[0].slice(0, 3); }), uzun: A.map(function (r) { return r[0] + ' ' + y; }), f: 'tl0', se: [{ ad: 'Tıbbi sarf', r: R.b, v: A.map(function (r) { return r[1]; }) }] }); t.push({ ad: 'Aylar', cols: [kol('Ay'), kol('Tutar', 'tl')], rows: A, tot: ['Toplam', topla(A.map(function (r) { return r[1]; }))] }); }
    if (s.kalem.length) t.push({ ad: 'Kalemler (yıl toplamı)', cols: [kol('Kalem'), kol('Tutar', 'tl')], rows: s.kalem.map(function (k) { return [k.ad, k.toplam]; }), tot: ['Toplam', topla(s.kalem.map(function (k) { return k.toplam; }))] });
    return t.length ? { g: g, t: t, not: 'Aylık Tıbbi Sarf ve aylık sarf sayfalarından · ' + y + '.' } : { bos: true };
  });
  kart('mali', 'kalem', 'kalemAy', 'Kalem ve zaman tablosu', { tam: true, olcu: KALEM_OLCU, tabloAc: true }, function (X) {
    var h = X.h, z = maliOlcu(h, X.olcu), KV = haftaKova(X.P, X.KV), m = KV.ad.length, k = X.D.k.kalem, T = {}, tot = sifir(m), i;
    for (i = 0; i < h.n; i++) { if ((X.b >= 0 && h.b[i] !== X.b) || (z.s && !z.s(i))) continue; var x = KV.ix(h.t[i]); if (x < 0) continue; (T[k[i]] = T[k[i]] || sifir(m))[x] += h.u[i]; tot[x] += h.u[i]; }
    var L = Object.keys(T).map(function (c) { return [c < 0 ? 'Kalem girilmemiş' : okunur(X.D.s.kalem[c])].concat(T[c], [topla(T[c])]); }).sort(function (a, b) { return b[m + 1] - a[m + 1]; }); if (!L.length) return { bos: true };
    return { t: [{ cols: [kol('Kalem')].concat(KV.ad.map(function (a) { return kol(a, 'tlz'); }), [kol('Toplam', 'tl0')]), rows: L, tot: ['Toplam'].concat(tot, [topla(tot)]), isi: [1, m] }], g: [{ tip: 'yatay', f: 'tl0', r: R.a, rows: L.slice(0, 12).map(function (r) { return [r[0], r[m + 1]]; }) }] };
  });
  // bağışçı gideri
  var farkliKisi = function (X) { var h = X.h, k = X.D.k.kid, m = X.KV.ad.length, S0 = [], u = sifir(m), i; for (i = 0; i < m; i++) S0.push({}); for (i = 0; i < h.n; i++) { if (!h.bag[i] || (X.b >= 0 && h.b[i] !== X.b)) continue; var x = X.KV.ix(h.t[i]); if (x < 0) continue; u[x] += h.u[i]; if (k[i] >= 0) S0[x][k[i]] = 1; } return { n: S0.map(function (s, j) { var c = Object.keys(s).length; return !c && X.KV.gelecek[j] ? null : c; }), u: u }; };
  kart('mali', 'bagisci', 'kisiSay', 'Gider yapılan bağışçı sayısı', {}, function (X) { var F = farkliKisi(X), T = maliT(X, X.P, X.b); if (!T.kisiN) return { bos: true }; return { g: [{ tip: 'sutun', et: X.KV.ad, uzun: X.KV.uzun, f: 'int', se: [{ ad: 'Bağışçı', r: R.a, v: F.n }] }], t: [{ cols: [kol(X.KV.sutun), kol('Bağışçı', 'int'), kol('Bağışçı gideri', 'tl')], rows: X.KV.uzun.map(function (e, j) { return [e, F.n[j], F.u[j]]; }), tot: ['Dönem', T.kisiN, T.bag] }], not: 'Dönem satırı farklı bağışçıdır: birden çok dilimde gideri olan bir kez sayılır.' }; });
  kart('mali', 'bagisci', 'kisiBasi', 'Bağışçı başına gider', {}, function (X) { var F = farkliKisi(X), T = maliT(X, X.P, X.b), v = F.n.map(function (n, j) { return n ? F.u[j] / n : null; }); if (!T.kisiN) return { bos: true }; return { g: [{ tip: X.P.kip === 'gun' ? 'sutun' : 'cizgi', et: X.KV.ad, uzun: X.KV.uzun, f: 'tl0', se: [{ ad: 'Bağışçı başına gider', r: R.d, v: v }] }], t: [{ cols: [kol(X.KV.sutun), kol('Bağışçı', 'int'), kol('Bağışçı başına', 'tl')], rows: X.KV.uzun.map(function (e, j) { return [e, F.n[j], v[j]]; }), tot: ['Dönem', T.kisiN, T.kisiBasi] }] }; });
  kart('mali', 'bagisci', 'bagKalem', 'Bağışçı giderinin kalemleri', {}, function (X) { return siraKart(dagil(X.h, X.P, X.b, { g: X.h.t, s: function (i) { return X.h.bag[i]; }, v: function (i) { return X.h.u[i]; } }, X.D.k.kalem, X.D.s.kalem, 'Kalem girilmemiş'), 'Kalem', R.d, { f: 'tl0', deg: 'Gider' }); });
  kart('mali', 'bagisci', 'konak', 'Konaklama günü', {}, function (X) { var h = X.h, g = X.D.k.gun; return zaman(h, X, 'sutun', [{ ad: 'Konaklama günü', r: R.b, g: h.t, v: function (i) { return g[i]; }, s: function (i) { return g[i] > 0; } }]); });
  kart('mali', 'bagisci', 'ref', 'Refakatçi durumu', {}, function (X) { var h = X.h, r = X.D.k.ref; return zaman(h, X, 'yigin', [{ ad: 'Refakatçi var', r: R.c, g: h.t, s: function (i) { return h.bag[i] && r[i] === 1; } }, { ad: 'Refakatçi yok', r: R.gri, g: h.t, s: function (i) { return h.bag[i] && r[i] === 0; } }], 'int', { not: 'Bağışçı gideri satırlarında.' }); });
  kart('mali', 'bagisci', 'bagBolge', 'Bölgelere göre bağışçı gideri', { tumBolge: true }, function (X) {
    var L = [], q; for (q = 0; q < GM.NB; q++) { var o = maliT(X, X.P, q); if (o.bag) L.push({ q: q, o: o }); } L.sort(function (a, b) { return b.o.bag - a.o.bag; }); if (!L.length) return { bos: true }; var T = maliT(X, X.P, -1), sat = function (ad, o) { return [ad, o.bag, oran(o.bag, T.bag), o.kisiN, o.kisiBasi, o.gun, o.ref]; };
    return { g: [{ tip: 'bolge', f: 'tl0', se: [{ ad: 'Bağışçı gideri', r: R.d }], rows: L.map(function (z) { return { q: z.q, ad: bAd(z.q), v: [z.o.bag], t: z.o.bag }; }) }], t: [{ cols: [kol('Bölge'), kol('Bağışçı gideri', 'tl0'), kol('Pay', 'pct'), kol('Bağışçı', 'int'), kol('Bağışçı başına', 'tl0'), kol('Konaklama günü', 'intz'), kol('Refakatçili satır', 'intz')], rows: L.map(function (z) { return sat(bAd(z.q), z.o); }), tot: sat('Türkiye', T), kod: L.map(function (z) { return z.q; }) }] };
  });

  /* ================= kartı hesapla ================= */
  KI.kartBul = function (tur, k) { return KI.KART[tur].filter(function (c) { return c.k === k; })[0] || null; };
  /** o: { y, m, b (bölge sırası; -1 ya da '' = Türkiye), olcu, T (bu cihazdaki kayıt tablosu; isteğe bağlı) }
   *  → { kart, P, b, olcu, kpi | g: [grafik], t: [tablo], not, bos } */
  KI.hesapla = function (depo, tur, k, o, today) {
    var c = typeof k === 'string' ? KI.kartBul(tur, k) : k; o = o || {};
    var P = KI.donem(o.y, o.m), D = depo[tur], h = HAZIR[tur](D, today), b = o.b == null || o.b === '' ? -1 : +o.b;
    var X = { depo: depo, D: D, h: h, P: P, b: c.tumBolge ? -1 : b, today: today, T: o.T || null, onc: KI.onceki(P, today), KV: kovalar(P, h.yr, today) }, OL = typeof c.olcu === 'function' ? c.olcu(X) : c.olcu;   // ölçü listesi işlevse seçenekler veriden gelir (ör. hastane)
    X.olcu = OL && OL.length ? (OL.some(function (z) { return z[0] === o.olcu; }) ? o.olcu : OL[0][0]) : null;
    var r = c.f(X); r.kart = c; r.P = P; r.b = b; r.olcu = X.olcu; r.olculer = OL || null; r.onc = X.onc; r.g = r.g || []; r.t = r.t || [];
    return r;
  };
  /** bu veriyle gösterilebilen kartlar (grup verilirse yalnız o grubun) */
  KI.kartlar = function (tur, gr, T) { return KI.KART[tur].filter(function (c) { return (gr == null || c.gr === gr) && (!c.tablo || !!T); }); };

  /* ================= öne çıkanlar ================= */
  /** dönemin dikkat çeken sonuçları: [{ k: 'iyi' | 'kotu' | 'bilgi', t }] · küçük sayılarda oran yorumlanmaz */
  KI.bulgular = function (depo, tur, o, today) {
    var L = [], kp = KI.hesapla(depo, tur, 'kpi', o, today), F = {}, on = kp.onc; kp.kpi.forEach(function (z) { F[z.l] = z; });
    var ek = function (k, t) { L.push({ k: k, t: t }); }, fmt = function (z) { return z.f === 'tl0' ? sayi(Math.round(z.v)) + ' ₺' : z.f === 'pct' ? yuzde(z.v) : z.f === 'gun' ? sayi(Math.round(z.v * 10) / 10) + ' gün' : sayi(z.v); };
    if (on) kp.kpi.forEach(function (z) {
      if (z.p == null || z.v == null || !z.p) return;
      var d = (z.v - z.p) / Math.abs(z.p); if (Math.abs(d) < 0.1 || (z.f === 'int' && Math.max(z.v, z.p) < 20)) return;
      if (z.f === 'pct') { var pu = z.v - z.p; if (Math.abs(pu) < 0.03) return; ek(z.y ? (pu * z.y > 0 ? 'iyi' : 'kotu') : 'bilgi', z.l + ' ' + yuzde(z.v) + ': ' + on.kisa + ' ' + sayi(Math.round(Math.abs(pu) * 1000) / 10) + ' puan ' + (pu > 0 ? 'arttı.' : 'azaldı.')); return; }
      ek(z.y ? (d * z.y > 0 ? 'iyi' : 'kotu') : 'bilgi', z.l + ' ' + fmt(z) + ': ' + on.kisa + ' ' + yuzde(Math.abs(d)) + (d > 0 ? ' arttı.' : ' azaldı.'));
    });
    if (kp.b < 0) {
      var kr = KI.hesapla(depo, tur, 'karne', o, today);
      if (!kr.bos) {
        var t = kr.t[0], C = {}; t.cols.forEach(function (c, i) { C[c.t] = i; });
        var bol18 = t.rows.filter(function (r, i) { return t.kod[i] < 18; }), en = function (ad, tab, yon, taban) { var i = C[ad], q = C[tab], E = bol18.filter(function (r) { return r[i] != null && r[q] >= taban; }).sort(function (a, b) { return yon * (b[i] - a[i]); }); return E.length > 2 ? E[0] : null; }, x;
        if (tur === 'es') { x = bol18[0]; if (x) ek('bilgi', 'En çok talep ' + x[0] + ' bölgesinde: ' + sayi(x[1]) + ' (' + yuzde(oran(x[1], t.tot[1])) + ').'); x = en('Vazg. %', 'Talep', 1, 30); if (x && x[C['Vazg. %']] > t.tot[C['Vazg. %']] * 1.25) ek('kotu', x[0] + ' bölgesinde vazgeçme oranı ' + yuzde(x[C['Vazg. %']]) + '; Türkiye ' + yuzde(t.tot[C['Vazg. %']]) + '.'); x = en('Num. gün', 'Numune', 1, 20); if (x && x[C['Num. gün']] > t.tot[C['Num. gün']] * 1.25) ek('kotu', x[0] + ' bölgesinde numune ortalama ' + sayi(Math.round(x[C['Num. gün']] * 10) / 10) + ' günde alınıyor; Türkiye ' + sayi(Math.round(t.tot[C['Num. gün']] * 10) / 10) + ' gün.'); }
        if (tur === 'mih') { x = bol18[0]; if (x && x[C.Toplanan]) ek('bilgi', 'En çok ürün ' + x[0] + ' bölgesinde toplandı: ' + sayi(x[C.Toplanan]) + ' (' + yuzde(oran(x[C.Toplanan], t.tot[C.Toplanan])) + ').'); x = en('İptal %', 'Toplanan', 1, 10); if (x && x[C['İptal %']] > t.tot[C['İptal %']] * 1.25) ek('kotu', x[0] + ' bölgesinde planlanan toplamaların ' + yuzde(x[C['İptal %']]) + ' kadarı iptal; Türkiye ' + yuzde(t.tot[C['İptal %']]) + '.'); }
        if (tur === 'mali') { x = bol18[0]; if (x) ek('bilgi', 'En yüksek gider ' + x[0] + ' bölgesinde: ' + sayi(Math.round(x[1])) + ' ₺ (' + yuzde(x[2]) + ').'); }
      }
    }
    return L.slice(0, 7);
  };

  /* ================= PDF ve Excel raporu ================= */
  // kart sonucu → rapor blokları (js/rapor.js, js/pdf-rapor.js biçimi)
  function blok(r, o) {
    var B = [], F = function (f) { return f === 'gun' ? 'dec1' : f; }, tb = r.t.length;
    if (r.kpi) B.push({ type: 'kpis', items: r.kpi.map(function (z) { return { v: z.v, f: F(z.f), l: z.l + (z.f === 'gun' ? ' (gün)' : ''), p: z.p ? z.p : undefined, y: z.y, c: R.a }; }) });
    r.g.forEach(function (g) {
      if (g.tip === 'cizgi') B.push({ type: 'line', labels: g.et, uzun: g.uzun, f: g.f, xlsx: !tb, series: g.se.map(function (s) { return { name: s.ad, color: s.r, values: s.v }; }) });
      else if (g.tip === 'sutun' || g.tip === 'yigin') B.push({ type: 'bars', labels: g.et, uzun: g.uzun, f: g.f, stack: g.tip === 'yigin', xlsx: !tb, series: g.se.map(function (s) { return { name: s.ad, color: s.r, values: s.v.map(function (v) { return v || 0; }) }; }) });
      else if (g.tip === 'yatay') B.push({ type: 'hbars', f: g.f, color: g.r, xlsx: !tb, rows: g.rows.filter(function (x) { return x[1] > 0; }) });
      else if (g.tip === 'pay') B.push({ type: 'donut', f: g.f, xlsx: !tb, rows: g.rows.filter(function (x) { return x[1] > 0; }) });
      else if (g.tip === 'halka') B.push({ type: 'donut', f: g.f, xlsx: !tb, rows: g.rows.filter(function (x) { return x[1] > 0; }) });
      else if (g.tip === 'parcali') B.push({ type: 'parcali', f: g.f, yuz: !!g.yuz, xlsx: !tb, series: g.se.map(function (s) { return { name: s.ad, color: s.r }; }), rows: g.rows.slice(0, 20) });
      else if (g.tip === 'oran') B.push({ type: 'hbars', f: 'pct', xlsx: !tb, rows: [[g.ortAd || 'Ortalama', g.ort, R.gri2]].concat(g.rows.map(function (x) { return [x.ad, x.o, x.o > g.ort + 1e-9 ? R.d : R.a]; })) });
      else if (g.tip === 'huni') B.push({ type: 'huni', f: g.f, xlsx: !tb, rows: g.rows });
      else if (g.tip === 'bolge') B.push({ type: 'hbars', f: g.f, color: g.se[0].r, xlsx: !tb, rows: g.rows.map(function (x) { return [x.ad, x.t]; }).filter(function (x) { return x[1] > 0; }).slice(0, 20) });
    });
    r.t.forEach(function (t) { B.push({ type: 'table', title: t.ad || (o && o.tabloAd) || null, cols: t.cols, rows: t.rows, tot: t.tot && t.tot.length ? t.tot : null }); });
    if (r.not) B.push({ type: 'note', text: r.not });
    return B;
  }
  /** birimin raporu · o: { y, m, b, T, kart: { anahtar: { y, m, olcu } } (kartın kendi seçimi), grup (yalnız bu grup; verilmezse hepsi), kurum, kaynak } → rapor modeli */
  KI.rapor = function (depo, tur, o, today) {
    o = o || {};
    var P = KI.donem(o.y, o.m), b = o.b == null || o.b === '' ? -1 : +o.b, B = [], ad = KI.AD[tur] + ' İstatistikleri', kisiAdi = false, GR = KI.GRUP[tur].filter(function (g) { return o.grup == null || g[0] === o.grup; });
    var Bl = KI.bulgular(depo, tur, o, today); if (o.grup == null || o.grup === '') { B.push({ type: 'bulgular', title: 'Öne çıkanlar', items: Bl.length ? Bl.map(function (z) { return { t: z.t, k: z.k === 'kotu' ? 'uyari' : z.k }; }) : [{ t: 'Önceki döneme göre belirgin bir değişim yok.', k: 'bilgi' }] }); }
    GR.forEach(function (g, gi) {
      if (gi) B.push({ type: 'break' });
      KI.kartlar(tur, g[0], o.T).forEach(function (c) {
        var s = (o.kart && o.kart[c.k]) || {}, r = KI.hesapla(depo, tur, c, { y: s.y != null ? s.y : c.bas ? c.bas.y : o.y, m: s.m != null ? s.m : c.bas ? c.bas.m : o.m, b: b, olcu: s.olcu, T: o.T }, today); if (r.bos) return;
        if (c.tablo && !c.adsiz) kisiAdi = true;   // adsiz: kayıt tablosundan okunur ama personel adı içermez
        var ol = r.olculer && r.olculer.length ? r.olculer.filter(function (z) { return z[0] === r.olcu; })[0][1] : '';
        B.push({ type: 'h', text: c.ad, sub: [g[1], r.P.ad, ol, c.tumBolge || b < 0 ? '' : bAd(b)].filter(Boolean).join(' · ') }); B = B.concat(blok(r));
      });
    });
    var bolAd = b >= 0 ? bAd(b) + ' bölgesi' : '18 bölge', m = { tur: 'koorist', title: ad, kurum: o.kurum, kurumKisa: o.kurumKisa, period: P.ad + ' · ' + bolAd, landscape: true, gizlilik: false, ozet: KI.AD[tur] + ' biriminin istatistikleri: ' + GR.map(function (g) { return g[1].toLocaleLowerCase('tr-TR'); }).join(', '), blocks: B, raporTarihi: DT.fmt(today), aralik: P.ad,
      notlar: ['Kaynak: ' + (o.kaynak || (depo[tur].dosya || GM.AD[tur])), kisiAdi ? 'Personel adı içerir; bağışçı ve hasta bilgisi içermez.' : 'Kişisel bilgi içermez.'], onceki: null, footer: 'Donör Takip · ' + ad + ' · ' + DT.fmt(today),
      dosya: { es: 'Eslesme', mih: 'Mihmandarlik', mali: 'Mali_Isler' }[tur] + '_Istatistik_' + (P.y ? P.y + (P.m ? '-' + (P.m < 10 ? '0' : '') + P.m : '') : 'tum_yillar') + (b >= 0 ? '_' + GM.BOLGE[b].kod : '') + '_' + DT.iso(today) };
    m.info = [m.period + '  ·  Rapor tarihi: ' + m.raporTarihi].concat(m.notlar);
    var no = 0; B.forEach(function (z) { if (z.type === 'h') z.no = ++no; });
    return m;
  };

  // Mihmandarlık’ın ek kartları (js/koor-ist-mih.js) aynı yardımcıları kullanır
  KI._ = { kart: kart, kol: kol, fark: fark, seri: seri, tek: tek, zaman: zaman, siraKart: siraKart, dokumTablo: dokumTablo, kovalar: kovalar, haftaKova: haftaKova, ortanca: ortanca, oran: oran, topla: topla, sifir: sifir, sayi: sayi, yuzde: yuzde, bAd: bAd, mihT: mihT, olcu: MIH_OLCU, mihOlcu: mihOlcu, bol: bol, karsilastir: karsilastir };

  root.KI = KI;
  if (typeof module !== 'undefined' && module.exports) module.exports = KI;
})(typeof window !== 'undefined' ? window : globalThis);
