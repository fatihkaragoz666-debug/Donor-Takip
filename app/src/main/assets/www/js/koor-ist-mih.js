/* Donör Takip – Mihmandarlık istatistiklerinin ek kartları (KI’ye eklenir): ürün türleri, birikimli toplama, yıl takvimi, merkez karneleri, il akışı ve
 * hastanelere (toplama / aferez merkezlerine) göre ret istatistikleri. Hesap yardımcıları ve dönem kuralları js/koor-ist.js’tedir (KI._).
 *
 * Tanımlar (Türkiye toplamlarıyla aynı, js/gm.js › mihTopla):
 *   değerlendirme   sağlık değerlendirme sonucu girilmiş süreç, son sağlık kontrolü tarihinde
 *   hastane reddi   sonucu “Aferez merkezi reddi” olan · oran = hastane reddi / değerlendirme
 *   vazgeçme, nakil merkezi iptali, erteleme, diğer: aynı sütunun öbür sonuçları · toplama iptali: planlanan toplama tarihinde iptal edilen
 * Hastane adı büyük / küçük harf ve boşluk farkıyla iki kez yazılmışsa tek hastane sayılır. Bağışçı adı, hasta kodu ve numara kullanılmaz. */
(function (root) {
  'use strict';
  var DT = root.DT, GM = root.GM, KI = root.KI, Y = KI._, R = KI.RENK, kart = Y.kart, kol = Y.kol, oran = Y.oran, topla = Y.topla, sifir = Y.sifir, sayi = Y.sayi, yuzde = Y.yuzde, fark = Y.fark;
  var S = function (v) { return v == null ? '' : String(v); }, EN_AZ = 5;   // ret oranı sıralamasına giren hastanede en az değerlendirme sayısı
  var URUN = [['DLİ', 3, R.c], ['Periferik', 1, R.a], ['Kemik iliği', 2, R.b]];   // [ad, h.yon kodu, renk]: türün rengi her kartta aynıdır
  var SONUC = [['Uygun', [1], R.b], ['Hastane reddi', [2], R.d], ['Bağışçı vazgeçti', [3], R.c], ['Nakil merkezi iptali', [4], R.a], ['Erteleme ve diğer', [5, 6], R.gri]];
  KI.GRUP.mih.splice(4, 0, ['hastane', 'Hastanelere göre ret', 'Ret sayısı ve oranı, nedenler, zamanla değişim'], ['merkez', 'Merkezler ve iller', 'Toplama ve nakil merkezlerinin karnesi, iller arası akış']);
  // uzun adlı sıralama (hastane, güzergâh): ad çubuğun üstünde / solunda tam yazılır · L: [[ad, değer, ek]]
  var sira = function (L, renk, f) { return { tip: 'parcali', f: f || 'int', se: [{ ad: '', r: renk }], rows: L.map(function (r) { return { ad: r[0], alt: r[2] || '', v: [r[1]] }; }) }; };
  // kartı, adı verilen kartın arkasına koyar (sayfadaki sıra)
  function arkasina(k, once) { var L = KI.KART.mih, i = L.map(function (c) { return c.k; }).indexOf(k), c = L.splice(i, 1)[0]; L.splice(L.map(function (q) { return q.k; }).indexOf(once) + 1, 0, c); }

  /* ---------------- merkezler ---------------- */
  /** alan 'tm' | 'nm' → { ix: süreç → merkez sırası (-1: girilmemiş), ad: [], il: [], anahtar: [] } */
  function merkez(D, alan) {
    var ck = '_mk_' + alan; if (D[ck]) return D[ck];
    var K = D.k, L = D.s[alan] || [], ilK = K[alan + 'il'] || [], ilL = D.s[alan + 'il'] || [], M = { ix: new Int32Array(D.n), ad: [], il: [], anahtar: [] }, G = {}, say = [], ils = [], lab = L.map(function (a) { var k = DT.normKey(S(a).replace(/\s+/g, ' ').trim()); if (!k) return -1; if (G[k] == null) { G[k] = M.anahtar.length; M.anahtar.push(k); say.push({}); ils.push({}); } return G[k]; }), i;
    for (i = 0; i < D.n; i++) { var c = K[alan][i], q = c >= 0 ? lab[c] : -1; M.ix[i] = q; if (q < 0) continue; say[q][c] = (say[q][c] || 0) + 1; if (ilK[i] >= 0) ils[q][ilK[i]] = (ils[q][ilK[i]] || 0) + 1; }
    var cok = function (o) { return Object.keys(o).sort(function (a, b) { return o[b] - o[a] || a - b; })[0]; };
    say.forEach(function (o, q) { var a = cok(o), b = cok(ils[q]); M.ad.push(a == null ? M.anahtar[q] : KI.okunur(S(L[a]).replace(/\s+/g, ' ').trim())); M.il.push(b == null ? '' : KI.okunur(ilL[b])); });
    return (D[ck] = M);
  }
  KI.mihMerkez = merkez;
  var bosT = function () { return { deger: 0, s: [0, 0, 0, 0, 0, 0, 0], sk: 0, skI: 0, skV: 0, top: 0, yd: 0, yon: [0, 0, 0, 0], ipt: 0, st: 0, stN: 0, tt: 0, ttN: 0 }; };
  function ekle(o, h, D, P, i) {
    if (P.uyar(h.sk[i])) { if (h.oldu[i]) o.sk++; else if (h.si[i] === 1) o.skI++; else if (h.si[i] === 3) o.skV++; if (h.sd[i]) { o.deger++; o.s[h.sd[i]]++; } }
    if (P.uyar(h.td[i])) { o.top++; o.yon[h.yon[i]]++; if (D.k.yurtDisi[i]) o.yd++; if (h.sST[i] >= 0) { o.st += h.sST[i]; o.stN++; } if (h.sTT[i] >= 0) { o.tt += h.sTT[i]; o.ttN++; } }
    if (P.uyar(h.ipt[i])) o.ipt++;
  }
  /** dönemin merkez toplamları: { L: [{ q, ad, il, o }], T: toplam (merkezi girilmemişler dahil), yok: merkezi girilmemiş } · alan 'tm' | 'nm' */
  function merkezTopla(X, P, alan) {
    var h = X.h, D = X.D, M = merkez(D, alan || 'tm'), G = M.ad.map(bosT), T = bosT(), yok = bosT(), i;
    for (i = 0; i < h.n; i++) { if (X.b >= 0 && h.b[i] !== X.b) continue; ekle(T, h, D, P, i); ekle(M.ix[i] >= 0 ? G[M.ix[i]] : yok, h, D, P, i); }
    return { L: G.map(function (o, q) { return { q: q, ad: M.ad[q], il: M.il[q], o: o }; }), T: T, yok: yok };
  }
  KI.mihHastane = function (depo, o, today) { var P = KI.donem(o.y, o.m), X = { D: depo.mih, h: KI.hazir(depo, 'mih', today), b: o.b == null || o.b === '' ? -1 : +o.b }; return merkezTopla(X, P, 'tm'); };
  var ret = function (o) { return oran(o.s[2], o.deger); }, uy = function (a, i) { return a.reduce(function (t, k) { return t + i[k]; }, 0); };
  var ada = function (a, b) { return a.ad.localeCompare(b.ad, 'tr'); }, bolgeYazi = function (X) { return X.b >= 0 ? Y.bAd(X.b) + ' ortalaması' : 'Türkiye ortalaması'; };

  /* ---------------- genel: ürün türleri, birikim, sonuç, takvim ---------------- */
  kart('mih', '', 'urun', 'Hücresel ürün toplama · ürün türü', {}, function (X) {
    var h = X.h, K = X.D.k, say = function (P) { return URUN.map(function (u) { var o = { n: 0, yd: 0, g2: 0, st: 0, stN: 0 }, i; for (i = 0; i < h.n; i++) { if (!P.uyar(h.td[i]) || h.yon[i] !== u[1] || (X.b >= 0 && h.b[i] !== X.b)) continue; o.n++; if (K.yurtDisi[i]) o.yd++; if (K.top2[i] != null) o.g2++; if (h.sST[i] >= 0) { o.st += h.sST[i]; o.stN++; } } return o; }); };
    var A = say(X.P), O = X.onc ? say(X.onc) : null, t = topla(A.map(function (o) { return o.n; })); if (!t) return { bos: true }; var to = O ? topla(O.map(function (o) { return o.n; })) : 0, tp = function (k) { return topla(A.map(function (o) { return o[k]; })); };
    var sat = function (ad, n, yd, g2, st, stN, p) { return [ad, n, oran(n, t), n - yd, yd, g2, oran(st, stN)].concat(O ? [p, p ? (n - p) / p : null] : []); };
    return { g: [{ tip: 'halka', f: 'int', merkez: 'ürün', rows: URUN.map(function (u, q) { return [u[0], A[q].n, u[2]]; }) }], t: [{ cols: [kol('Ürün türü'), kol('Ürün', 'int'), kol('Pay', 'pct'), kol('Yurt içi', 'int'), kol('Yurt dışı', 'int'), kol('İkinci gün', 'intz'), kol('SK → toplama gün', 'dec1')].concat(O ? [kol(X.onc.ad + (X.onc.lim ? ' (aynı güne kadar)' : ''), 'int'), kol('Değişim', 'pct')] : []),
      rows: URUN.map(function (u, q) { var o = A[q]; return sat(u[0], o.n, o.yd, o.g2, o.st, o.stN, O ? O[q].n : 0); }), tot: sat('Toplam', t, tp('yd'), tp('g2'), tp('st'), tp('stN'), to) }], not: 'Yöntemi girilmemiş ürün periferik sayılır.' };
  });
  kart('mih', '', 'birikim', 'Yıl içinde birikimli gidiş', { olcu: Y.olcu }, function (X) {
    var h = X.h, bu = DT.parts(X.today), y = X.P.y || Math.min(bu.y, h.yr[1]), YL = [y - 2, y - 1, y].filter(function (q) { return q >= h.yr[0]; }), z = Y.mihOlcu(h)[X.olcu], RN = [R.gri, R.b, R.a];
    var SE = YL.map(function (yy, q) { var s = Y.seri(h, X.b, Y.kovalar(KI.donem(yy, 0), h.yr, X.today), [Object.assign({}, z, { ad: String(yy), r: RN[q + 3 - YL.length] })])[0], t = 0; return { ad: s.ad, r: s.r, v: s.v.map(function (v, m) { if (yy > bu.y || (yy === bu.y && m + 1 > bu.m)) return null; t += v || 0; return t; }) }; });
    if (!SE.some(function (s) { return s.v.some(function (v) { return v; }); })) return { bos: true }; var son = SE[SE.length - 1], onc = SE.length > 1 ? SE[SE.length - 2] : null;
    return { g: [{ tip: 'cizgi', f: 'int', et: DT.AYLAR.map(function (a) { return a.slice(0, 3); }), uzun: DT.AYLAR.map(function (a) { return a + ' sonuna kadar'; }), se: SE }],
      t: [{ cols: [kol('Ay sonuna kadar')].concat(SE.map(function (s) { return kol(s.ad, 'int'); }), onc ? [kol('Fark', 'int')] : []), rows: DT.AYLAR.map(function (a, m) { return [a].concat(SE.map(function (s) { return s.v[m]; }), onc ? [son.v[m] != null && onc.v[m] != null && !(y === bu.y && m + 1 === bu.m) ? son.v[m] - onc.v[m] : null] : []); }) }],
      not: z.ad + ', yılbaşından o ayın sonuna kadar toplam.' + (y === bu.y ? ' ' + DT.AYLAR[bu.m - 1] + ' ayı sürüyor; süren ayın farkı yazılmaz.' : '') };
  });
  // sürecin bugünkü sonucu: 0 toplandı · 1 sürüyor ya da sonucu girilmemiş · 2 hastane reddi · 3 bağışçı vazgeçti · 4 iptal ve diğer
  var AKIBET = [['Ürün toplandı', R.b], ['Sürüyor / sonuç girilmemiş', R.a], ['Hastane reddi', R.d], ['Bağışçı vazgeçti', R.c], ['İptal ve diğer', R.gri]];
  function akibet(X, i) { var h = X.h, sd = h.sd[i]; return X.D.k.toplandi[i] ? 0 : sd === 2 ? 2 : sd === 3 || (!h.oldu[i] && h.si[i] === 3) ? 3 : sd === 4 || sd === 6 || h.ipt[i] || (!h.oldu[i] && h.si[i] === 1) ? 4 : 1; }
  kart('mih', '', 'sonuc', 'Taleplerin bugünkü sonucu', {}, function (X) {
    var h = X.h, K = X.D.k, H = GM.mihTanim.hazirla(X.D), a = new Int8Array(h.n), i; for (i = 0; i < h.n; i++) a[i] = K.cesit[i] >= 0 && !H.tum[K.cesit[i]] ? -1 : akibet(X, i);
    var r = Y.zaman(h, X, 'yigin', AKIBET.map(function (z, q) { return { ad: z[0], r: z[1], g: h.talep, s: function (j) { return a[j] === q; } }; })); if (r.bos) return r;
    var t = r.t[0], tb = t.tot[t.tot.length - 1], ix = t.cols.map(function (c) { return c.t; }).indexOf(AKIBET[0][0]); t.cols.push(kol('Toplanan %', 'pct')); t.rows.forEach(function (q) { q.push(ix > 0 ? oran(q[ix], q[q.length - 1]) : null); }); t.tot.push(ix > 0 ? oran(t.tot[ix], tb) : null);
    r.not = ['Dönemde talebi gelen “tüm süreç” talepleri, talep tarihine göre.', r.not].filter(Boolean).join(' '); return r;
  });
  kart('mih', '', 'takvim', 'Yıl takvimi', { tam: true, olcu: Y.olcu }, function (X) {
    var h = X.h, bu = DT.parts(X.today), y = X.P.y || Math.min(bu.y, h.yr[1]), z = Y.mihOlcu(h)[X.olcu], G = {}, W = DT.AYLAR.map(function () { return sifir(7); }), B = z.bol || h.b, i, t = 0;
    for (i = 0; i < h.n; i++) { var v = z.g[i]; if (!v || Math.floor(v / 10000) !== y || (X.b >= 0 && B[i] !== X.b) || (z.s && !z.s(i))) continue; G[v] = (G[v] || 0) + 1; t++; W[Math.floor(v % 10000 / 100) - 1][DT.weekday(DT.serial(y, Math.floor(v % 10000 / 100), v % 100)) - 1]++; }
    if (!t) return { bos: true, not: y + ' yılında kayıt yok.' };
    var gn = Object.keys(G), mx = Math.max.apply(null, gn.map(function (k) { return G[k]; })), en = gn.filter(function (k) { return G[k] === mx; }).map(function (k) { return +k; }).sort(function (p, q) { return p - q; });
    return { g: [{ tip: 'takvim', y: y, aylar: DT.AYLAR, say: function (k) { return G[k] || 0; }, gun: function (m, d) { return DT.weekday(DT.serial(y, m, d)); } }],
      t: [{ cols: [kol('Ay')].concat(DT.GUNLER.map(function (g) { return kol(g.slice(0, 3), 'intz'); }), [kol('Toplam', 'int')]), rows: W.map(function (w, m) { return [DT.AYLAR[m]].concat(w, [topla(w)]); }), tot: ['Toplam'].concat(DT.GUNLER.map(function (g, d) { return topla(W.map(function (w) { return w[d]; })); }), [t]), isi: [1, 7] }],
      not: z.ad + ' · ' + y + '. ' + sayi(gn.length) + ' günde kayıt var; en yoğun gün ' + (en.length > 1 ? sayi(en.length) + ' ayrı günde ' : (en[0] % 100) + ' ' + DT.AYLAR[Math.floor(en[0] % 10000 / 100) - 1] + ', ') + sayi(mx) + ' kayıt.' };
  });
  arkasina('urun', 'kpi'); arkasina('sonuc', 'huni'); arkasina('birikim', 'gecen'); arkasina('takvim', 'yontem');

  /* ---------------- süreler: toplama merkezine göre ---------------- */
  kart('mih', 'sure', 'sureMerkez', 'Toplama merkezine göre süreler', {}, function (X) {
    var h = X.h, M = merkez(X.D, 'tm'), G = {}, A = { st: [], tt: [] }, i; for (i = 0; i < h.n; i++) { if (M.ix[i] < 0 || !X.P.uyar(h.td[i]) || (X.b >= 0 && h.b[i] !== X.b)) continue; var o = G[M.ix[i]] || (G[M.ix[i]] = { n: 0, st: [], tt: [] }); o.n++; if (h.sST[i] >= 0) { o.st.push(h.sST[i]); A.st.push(h.sST[i]); } if (h.sTT[i] >= 0) { o.tt.push(h.sTT[i]); A.tt.push(h.sTT[i]); } }
    var ort = function (a) { return a.length ? topla(a) / a.length : null; }, L = Object.keys(G).map(function (q) { var o = G[q]; return { ad: M.ad[q], n: o.n, st: ort(o.st), so: Y.ortanca(o.st), sx: o.st.length ? Math.max.apply(null, o.st) : null, tt: ort(o.tt), to: Y.ortanca(o.tt) }; }).filter(function (x) { return x.st != null || x.tt != null; }).sort(function (a, b) { return (b.st || 0) - (a.st || 0) || ada(a, b); });
    if (!L.length) return { bos: true };
    return { g: [sira(L.slice(0, 15).map(function (x) { return [x.ad, x.st || 0]; }), R.b, 'dec1')], t: [{ cols: [kol('Toplama merkezi'), kol('Ürün', 'int'), kol('SK → toplama', 'dec1'), kol('Ortanca', 'dec1'), kol('En uzun', 'int'), kol('Talep → toplama', 'dec1'), kol('Ortanca', 'dec1')], rows: L.map(function (x) { return [x.ad, x.n, x.st, x.so, x.sx, x.tt, x.to]; }), tot: ['Toplam', topla(L.map(function (x) { return x.n; })), ort(A.st), Y.ortanca(A.st), A.st.length ? Math.max.apply(null, A.st) : null, ort(A.tt), Y.ortanca(A.tt)] }], not: 'Grafik: sağlık kontrolünden toplamaya ortalama gün' + (L.length > 15 ? '; en uzun 15 merkez' : '') + '.' };
  });

  /* ---------------- hastanelere göre ret ---------------- */
  kart('mih', 'hastane', 'hKpi', 'Dönemin ret göstergeleri', { tam: true }, function (X) {
    var A = merkezTopla(X, X.P), O = X.onc ? merkezTopla(X, X.onc) : null, T = A.T, P = O ? O.T : null, say = function (Z) { return Z.L.filter(function (z) { return z.o.s[2]; }).length; }, dg = A.L.filter(function (z) { return z.o.deger; }), en = dg.filter(function (z) { return z.o.deger >= EN_AZ && z.o.s[2]; }).sort(function (a, b) { return ret(b.o) - ret(a.o) || b.o.deger - a.o.deger; })[0];
    if (!T.deger && !T.ipt) return { bos: true };
    return { kpi: [fark('Değerlendirilen bağışçı', T.deger, P && P.deger, 'int', 0, 'uygun bulunan ' + sayi(T.s[1])), fark('Hastane reddi', T.s[2], P && P.s[2], 'int', -1, 'aferez merkezi reddi'), fark('Hastane ret oranı', ret(T), P && ret(P), 'pct', -1, sayi(T.s[2]) + ' / ' + sayi(T.deger) + ' değerlendirme'), fark('Ret veren hastane', say(A), O && say(O), 'int', 0, 'değerlendirme yapan ' + sayi(dg.length) + ' hastane'),
      fark('Bağışçı vazgeçmesi', T.s[3], P && P.s[3], 'int', -1, 'değerlendirmelerin ' + yuzde(oran(T.s[3], T.deger))), fark('Nakil merkezi iptali', T.s[4], P && P.s[4], 'int', -1, 'değerlendirmelerin ' + yuzde(oran(T.s[4], T.deger))), fark('Toplama iptali', T.ipt, P && P.ipt, 'int', -1, 'planların ' + yuzde(oran(T.ipt, T.top + T.ipt))), fark('En yüksek ret oranı', en ? ret(en.o) : null, null, 'pct', 0, en ? en.ad + ' · ' + en.o.s[2] + ' / ' + en.o.deger : 'en az ' + EN_AZ + ' değerlendirmesi olan hastanede ret yok')],
      not: 'Hastane: toplama (aferez) merkezi. Ret, sağlık değerlendirme sonucu “Aferez merkezi reddi” olan süreçtir ve son sağlık kontrolü tarihinde sayılır.' };
  });
  kart('mih', 'hastane', 'hRet', 'Hastanelere göre ret sayısı', { tam: true }, function (X) {
    var A = merkezTopla(X, X.P), O = X.onc ? merkezTopla(X, X.onc) : null, T = A.T, ort = ret(T) || 0, L = A.L.filter(function (z) { return z.o.deger; }).sort(function (a, b) { return b.o.s[2] - a.o.s[2] || (ret(b.o) || 0) - (ret(a.o) || 0) || b.o.deger - a.o.deger || ada(a, b); }); if (!L.length) return { bos: true };
    var sat = function (ad, il, o, p) { return [ad, il, o.deger, o.s[1], oran(o.s[1], o.deger), o.s[2], ret(o), o.deger * ort, o.s[2] - o.deger * ort].concat(O ? [p.s[2], ret(p)] : []); }, rl = L.filter(function (z) { return z.o.s[2]; });
    return { g: rl.length ? [sira(rl.slice(0, 15).map(function (z) { return [z.ad, z.o.s[2]]; }), R.d)] : [], t: [{ cols: [kol('Hastane'), kol('İl'), kol('Değerlendirme', 'int'), kol('Uygun', 'int'), kol('Uygun %', 'pct'), kol('Ret', 'int'), kol('Ret %', 'pct'), kol('Beklenen ret', 'dec1'), kol('Fark', 'dec1')].concat(O ? [kol(X.onc.ad + ' ret', 'int'), kol(X.onc.ad + ' ret %', 'pct')] : []),
      rows: L.map(function (z) { return sat(z.ad, z.il, z.o, O ? O.L[z.q].o : null); }).concat(A.yok.deger ? [sat('Hastane girilmemiş', '', A.yok, O ? O.yok : null)] : []), tot: sat('Toplam', '', T, O ? O.T : null) }],
      not: (rl.length ? rl.length > 15 ? 'Grafikte ret veren ilk 15 hastane. ' : '' : 'Bu dönemde hastane reddi yok. ') + 'Beklenen ret: hastane, ' + bolgeYazi(X) + 'ndaki oranla (' + yuzde(ort) + ') reddetseydi kaç ret olurdu; fark artıysa hastane ortalamadan çok reddediyor.' + (X.onc && X.onc.lim ? ' ' + X.onc.ad + ' sütunları bugünkü güne kadardır.' : '') };
  });
  kart('mih', 'hastane', 'hOran', 'Ret oranı · ortalamayla karşılaştırma', {}, function (X) {
    var A = merkezTopla(X, X.P), ort = ret(A.T), H = A.L.filter(function (z) { return z.o.deger; }), L = H.filter(function (z) { return z.o.deger >= EN_AZ; }).sort(function (a, b) { return ret(b.o) - ret(a.o) || b.o.deger - a.o.deger || ada(a, b); }), az = H.length - L.length; if (!L.length) return { bos: true, not: H.length ? 'En az ' + EN_AZ + ' değerlendirmesi olan hastane yok; daha uzun bir dönem seçin.' : '' };
    return { g: [{ tip: 'oran', f: 'pct', ort: ort || 0, ortAd: bolgeYazi(X), rows: L.slice(0, 18).map(function (z) { return { ad: z.ad, o: ret(z.o), k: z.o.s[2], n: z.o.deger }; }) }], t: [{ cols: [kol('Hastane'), kol('Ret %', 'pct'), kol('Ret', 'int'), kol('Değerlendirme', 'int'), kol('Vazgeçme %', 'pct'), kol('Uygun %', 'pct')], rows: L.map(function (z) { return [z.ad, ret(z.o), z.o.s[2], z.o.deger, oran(z.o.s[3], z.o.deger), oran(z.o.s[1], z.o.deger)]; }), tot: ['Toplam (bütün hastaneler)', ort, A.T.s[2], A.T.deger, oran(A.T.s[3], A.T.deger), oran(A.T.s[1], A.T.deger)] }],
      not: 'En az ' + EN_AZ + ' değerlendirmesi olan hastaneler' + (az ? '; daha az değerlendirmesi olan ' + az + ' hastane sıralamaya alınmaz (tek ret oranı çok oynatır)' : '') + '.' + (L.length > 18 ? ' Grafikte ilk 18.' : '') };
  });
  kart('mih', 'hastane', 'hDag', 'Hastanelerin değerlendirme sonuçları', {}, function (X) {
    var A = merkezTopla(X, X.P), L = A.L.filter(function (z) { return z.o.deger; }).sort(function (a, b) { return b.o.deger - a.o.deger || ada(a, b); }), v = function (o) { return SONUC.map(function (z) { return uy(z[1], o.s); }); }; if (!L.length) return { bos: true };
    return { g: [{ tip: 'parcali', yuz: true, f: 'int', se: SONUC.map(function (z) { return { ad: z[0], r: z[2] }; }), rows: L.slice(0, 15).map(function (z) { return { ad: z.ad, v: v(z.o) }; }) }], t: [{ cols: [kol('Hastane'), kol('Değerlendirme', 'int')].concat(SONUC.map(function (z) { return kol(z[0], 'intz'); })), rows: L.map(function (z) { return [z.ad, z.o.deger].concat(v(z.o)); }).concat(A.yok.deger ? [['Hastane girilmemiş', A.yok.deger].concat(v(A.yok))] : []), tot: ['Toplam', A.T.deger].concat(v(A.T)) }], not: 'Her çubuk hastanenin kendi değerlendirmelerinin yüzdesidir; sağdaki sayı değerlendirme sayısıdır.' + (L.length > 15 ? ' Grafikte en çok değerlendirme yapan 15 hastane.' : '') };
  });
  var hastaneSec = function (X) { var M = merkez(X.D, 'tm'), n = M.ad.map(function () { return 0; }), i; for (i = 0; i < X.h.n; i++) if (X.h.sd[i] && M.ix[i] >= 0 && (X.b < 0 || X.h.b[i] === X.b)) n[M.ix[i]]++; return [['', 'Bütün hastaneler']].concat(M.ad.map(function (a, q) { return [M.anahtar[q], a + ' (' + n[q] + ')', n[q], a]; }).filter(function (z) { return z[2]; }).sort(function (a, b) { return a[3].localeCompare(b[3], 'tr'); }).map(function (z) { return [z[0], z[1]]; })); };
  kart('mih', 'hastane', 'hZaman', 'Hastanenin sonuçları · zamanla', { tam: true, olcu: hastaneSec, olcuAd: 'Hastane' }, function (X) {
    var h = X.h, M = merkez(X.D, 'tm'), q = X.olcu ? M.anahtar.indexOf(X.olcu) : -1, r = Y.zaman(h, X, 'yigin', SONUC.map(function (z) { return { ad: z[0], r: z[2], g: h.sk, s: function (i) { return z[1].indexOf(h.sd[i]) >= 0 && (q < 0 || M.ix[i] === q); } }; })); if (r.bos) return { bos: true };
    var t = r.t[0], ix = t.cols.map(function (c) { return c.t; }).indexOf('Hastane reddi'), son = t.cols.length > 2 ? t.cols.length - 1 : 1; t.cols.push(kol('Ret %', 'pct')); t.rows.forEach(function (z) { z.push(z[son] ? oran(ix > 0 ? z[ix] : 0, z[son]) : null); }); t.tot.push(oran(ix > 0 ? t.tot[ix] : 0, t.tot[son]));
    r.not = ['Hastaneyi üstteki kutudan seçin. Son sağlık kontrolü tarihine göre.', r.not].filter(Boolean).join(' '); return r;
  });
  var HAY = [['red', 'Hastane reddi'], ['vaz', 'Bağışçı vazgeçmesi'], ['nm', 'Nakil merkezi iptali'], ['ipt', 'Toplama iptali'], ['ski', 'Sağlık kontrolü iptali']];
  function merkezZaman(X, alan, z, ad) {
    var h = X.h, M = merkez(X.D, alan), KV = Y.haftaKova(X.P, X.KV), m = KV.ad.length, T = M.ad.map(function () { return sifir(m); }), yok = sifir(m), tot = sifir(m), i;
    for (i = 0; i < h.n; i++) { if (!z.g[i] || (z.s && !z.s(i)) || (X.b >= 0 && h.b[i] !== X.b)) continue; var x = KV.ix(z.g[i]); if (x < 0) continue; (M.ix[i] >= 0 ? T[M.ix[i]] : yok)[x]++; tot[x]++; }
    var L = T.map(function (r, q) { return { ad: M.ad[q], r: r, t: topla(r) }; }).filter(function (o) { return o.t; }).sort(function (a, b) { return b.t - a.t || ada(a, b); }); if (topla(yok)) L.push({ ad: 'Girilmemiş', r: yok, t: topla(yok) }); if (!L.length) return null;
    return { cols: [kol(ad)].concat(KV.ad.map(function (a) { return kol(a, 'intz'); }), [kol('Toplam', 'int')]), rows: L.map(function (o) { return [o.ad].concat(o.r, [o.t]); }), tot: ['Toplam'].concat(tot, [topla(tot)]), isi: [1, m] };
  }
  kart('mih', 'hastane', 'hAy', 'Hastane ve zaman tablosu', { tam: true, olcu: HAY, tabloAc: true }, function (X) {
    var h = X.h, z = { red: { g: h.sk, s: function (i) { return h.sd[i] === 2; } }, vaz: { g: h.sk, s: function (i) { return h.sd[i] === 3; } }, nm: { g: h.sk, s: function (i) { return h.sd[i] === 4; } }, ipt: { g: h.ipt }, ski: { g: h.sk, s: function (i) { return !h.oldu[i] && h.si[i] === 1; } } }[X.olcu], t = merkezZaman(X, 'tm', z, 'Hastane');
    return t ? { t: [t], g: [sira(t.rows.slice(0, 15).map(function (r) { return [r[0], r[r.length - 1]]; }), R.d)], not: 'Renk koyulaştıkça sayı artar.' } : { bos: true };
  });
  // ret nedeni (DURUMUN NEDENİ) Türkiye özetinde yoktur; Koordinasyon’da bu cihazdaki iş emri tablosundan okunur
  kart('mih', 'hastane', 'hNeden', 'Hastane reddinin nedenleri', { tam: true, tablo: true, adsiz: true }, function (X) {
    var KT = root.KT, T = X.T, G = {}, H = {}, i, n = 0, tek = function (v) { return S(v).replace(/\s+/g, ' ').trim(); }, gn = function (v) { return typeof v === 'number' && v > 20000 && v < 80000 ? Math.floor(v) : null; };
    for (i = 0; i < T.n; i++) {
      if (DT.fold(tek(KT.alan(T, i, 'sds'))).indexOf('aferez') < 0) continue; var t = gn(KT.alan(T, i, 'sonsk')); if (t == null) t = gn(KT.alan(T, i, 'rsk')); if (t == null) t = gn(KT.alan(T, i, 'sk')); if (t == null || !X.P.ic(t) || (X.b >= 0 && Y.bol(KT.bolge(T, i)) !== X.b)) continue;
      var nd = tek(KT.alan(T, i, 'sdsN')), nk = DT.normKey(nd) || '-', tm = tek(KT.alan(T, i, 'tm')), hk = DT.normKey(tm) || '-'; n++;
      var o = G[nk] || (G[nk] = { ad: nd ? KI.okunur(nd) : 'Neden girilmemiş', n: 0, h: {} }); o.n++; o.h[hk] = (o.h[hk] || 0) + 1; (H[hk] = H[hk] || { ad: tm ? KI.okunur(tm) : 'Girilmemiş', n: 0 }).n++;
    }
    if (!n) return { bos: true }; var L = Object.keys(G).map(function (k) { return G[k]; }).sort(function (a, b) { return b.n - a.n || ada(a, b); }), HL = Object.keys(H).sort(function (a, b) { return H[b].n - H[a].n || ada(H[a], H[b]); }), GOS = HL.slice(0, 10), kalan = HL.slice(10), tp = function (o) { return topla(kalan.map(function (k) { return o.h[k] || 0; })); };
    return { g: [sira(L.slice(0, 15).map(function (o) { return [o.ad, o.n]; }), R.d)], t: [{ cols: [kol('Neden'), kol('Ret', 'int'), kol('Pay', 'pct')].concat(GOS.map(function (k) { return kol(H[k].ad, 'intz'); }), kalan.length ? [kol('Öbür ' + kalan.length + ' hastane', 'intz')] : []), rows: L.map(function (o) { return [o.ad, o.n, o.n / n].concat(GOS.map(function (k) { return o.h[k] || 0; }), kalan.length ? [tp(o)] : []); }), tot: ['Toplam', n, 1].concat(GOS.map(function (k) { return H[k].n; }), kalan.length ? [topla(kalan.map(function (k) { return H[k].n; }))] : []), isi: [3, GOS.length] }], not: 'Neden, bu cihazdaki iş emri tablosunun “Durumun nedeni” sütunundan gelir.' };
  });
  kart('mih', 'hastane', 'hIptal', 'Hastanelere göre toplama iptali ve nedenleri', { tam: true }, function (X) {
    var h = X.h, K = X.D.k, M = merkez(X.D, 'tm'), A = merkezTopla(X, X.P), N = {}, G = {}, i, nb = 'Neden girilmemiş'; for (i = 0; i < h.n; i++) { if (!X.P.uyar(h.ipt[i]) || (X.b >= 0 && h.b[i] !== X.b)) continue; var nd = K.tien[i] >= 0 ? KI.okunur(X.D.s.tien[K.tien[i]]) : nb, q = M.ix[i]; N[nd] = (N[nd] || 0) + 1; (G[q] = G[q] || {})[nd] = (G[q][nd] || 0) + 1; }
    var NL = Object.keys(N).sort(function (a, b) { return (a === nb) - (b === nb) || N[b] - N[a] || a.localeCompare(b, 'tr'); }); if (!NL.length) return { bos: true }; var GS = NL.slice(0, 7), KL = NL.slice(7), L = Object.keys(G).map(function (q) { var o = +q >= 0 ? A.L[q].o : A.yok; return { ad: +q >= 0 ? M.ad[q] : 'Hastane girilmemiş', o: o, g: G[q] }; }).sort(function (a, b) { return b.o.ipt - a.o.ipt || ada(a, b); });
    var sat = function (ad, o, g) { return [ad, o.top + o.ipt, o.ipt, oran(o.ipt, o.top + o.ipt)].concat(GS.map(function (n) { return g[n] || 0; }), KL.length ? [topla(KL.map(function (n) { return g[n] || 0; }))] : []); };
    return { g: [sira(L.slice(0, 15).map(function (z) { return [z.ad, z.o.ipt]; }), R.d)], t: [{ cols: [kol('Hastane'), kol('Planlanan', 'int'), kol('İptal', 'int'), kol('İptal %', 'pct')].concat(GS.map(function (n) { return kol(n, 'intz'); }), KL.length ? [kol('Öbür nedenler', 'intz')] : []), rows: L.map(function (z) { return sat(z.ad, z.o, z.g); }), tot: sat('Toplam', A.T, N), isi: [4, GS.length] }], not: 'Planlanan: toplanan ve iptal edilen toplamalar. İptal, planlanan toplama tarihinde sayılır; tabloda yalnız iptali olan hastaneler vardır.' };
  });
  var oranKart = function (X, L, ad, T) {   // L: [{ ad, o }] → oran grafiği ve tablosu
    L = L.filter(function (z) { return z.o.deger; }).sort(function (a, b) { return ret(b.o) - ret(a.o) || b.o.deger - a.o.deger || ada(a, b); }); if (!L.length) return { bos: true }; var sat = function (a, o) { return [a, o.deger, o.s[2], ret(o), o.s[3], oran(o.s[3], o.deger), o.s[4], oran(o.s[1], o.deger)]; };
    return { g: [{ tip: 'oran', f: 'pct', ort: ret(T) || 0, ortAd: bolgeYazi(X), rows: L.slice(0, 20).map(function (z) { return { ad: z.ad, o: ret(z.o), k: z.o.s[2], n: z.o.deger }; }) }], t: [{ cols: [kol(ad), kol('Değerlendirme', 'int'), kol('Hastane reddi', 'int'), kol('Ret %', 'pct'), kol('Vazgeçme', 'intz'), kol('Vazgeçme %', 'pct'), kol('Nakil m. iptali', 'intz'), kol('Uygun %', 'pct')], rows: L.map(function (z) { return sat(z.ad, z.o); }), tot: sat('Toplam', T), kod: L[0].q != null ? L.map(function (z) { return z.q; }) : null }] };
  };
  kart('mih', 'hastane', 'hIl', 'Hastanenin iline göre ret', {}, function (X) {
    var A = merkezTopla(X, X.P), G = {}; A.L.forEach(function (z) { var k = z.il || 'İl girilmemiş', o = G[k] || (G[k] = { ad: k, o: bosT() }); o.o.deger += z.o.deger; z.o.s.forEach(function (v, i) { o.o.s[i] += v; }); }); return oranKart(X, Object.keys(G).map(function (k) { return G[k]; }), 'İl', A.T);
  });
  kart('mih', 'hastane', 'hBolge', 'Takip eden bölgeye göre ret', { tumBolge: true }, function (X) {
    var h = X.h, G = [], T = bosT(), i; for (i = 0; i < GM.NB; i++) G.push({ q: i, ad: Y.bAd(i), o: bosT() }); for (i = 0; i < h.n; i++) if (h.sd[i] && X.P.uyar(h.sk[i])) { [G[h.b[i]].o, T].forEach(function (o) { o.deger++; o.s[h.sd[i]]++; }); } var r = oranKart(X, G, 'Bölge', T); if (!r.bos) r.not = 'Bölge: süreci takip eden bölge.'; return r;
  });

  /* ---------------- merkezler ve iller ---------------- */
  var urunSe = URUN.map(function (u) { return { ad: u[0], r: u[2] }; }), urunV = function (o) { return URUN.map(function (u) { return o.yon[u[1]]; }); };
  kart('mih', 'merkez', 'mkKarne', 'Toplama merkezi karnesi', { tam: true }, function (X) {
    var A = merkezTopla(X, X.P), L = A.L.filter(function (z) { return z.o.top || z.o.deger || z.o.ipt; }).sort(function (a, b) { return b.o.top - a.o.top || b.o.deger - a.o.deger || ada(a, b); }); if (!L.length) return { bos: true };
    var sat = function (ad, il, o) { return [ad, il, o.top].concat(urunV(o), [o.yd, o.ipt, oran(o.ipt, o.top + o.ipt), o.deger, ret(o), oran(o.st, o.stN), oran(o.tt, o.ttN)]); }, tl = L.filter(function (z) { return z.o.top; });
    return { g: tl.length ? [{ tip: 'parcali', f: 'int', se: urunSe, rows: tl.slice(0, 15).map(function (z) { return { ad: z.ad, alt: z.il, v: urunV(z.o) }; }) }] : [], t: [{ cols: [kol('Toplama merkezi'), kol('İl'), kol('Ürün', 'int')].concat(URUN.map(function (u) { return kol(u[0], 'intz'); }), [kol('Yurt dışı', 'intz'), kol('Top. iptali', 'intz'), kol('İptal %', 'pct'), kol('Değerlendirme', 'int'), kol('Ret %', 'pct'), kol('SK → toplama gün', 'dec1'), kol('Talep → toplama gün', 'dec1')]), rows: L.map(function (z) { return sat(z.ad, z.il, z.o); }).concat(A.yok.top || A.yok.deger ? [sat('Merkez girilmemiş', '', A.yok)] : []), tot: sat('Toplam', '', A.T), isi: 'sutun' }], not: tl.length > 15 ? 'Grafikte ilk 15 merkez, tabloda ' + L.length + ' merkezin tamamı.' : '' };
  });
  kart('mih', 'merkez', 'mkAy', 'Toplama merkezi ve zaman tablosu', { tam: true, tabloAc: true }, function (X) { var t = merkezZaman(X, 'tm', { g: X.h.td }, 'Toplama merkezi'); return t ? { t: [t], g: [sira(t.rows.slice(0, 15).map(function (r) { return [r[0], r[r.length - 1]]; }), R.a)], not: 'Toplanan hücresel ürün sayısı.' } : { bos: true }; });
  kart('mih', 'merkez', 'nmKarne', 'Nakil merkezi karnesi', { tam: true }, function (X) {
    var A = merkezTopla(X, X.P, 'nm'), L = A.L.filter(function (z) { return z.o.top; }).sort(function (a, b) { return b.o.top - a.o.top || ada(a, b); }); if (!L.length) return { bos: true }; var sat = function (ad, il, o) { return [ad, il, o.top, oran(o.top, A.T.top)].concat(urunV(o), [o.yd]); };
    return { g: [{ tip: 'parcali', f: 'int', se: urunSe, rows: L.slice(0, 15).map(function (z) { return { ad: z.ad, alt: z.il, v: urunV(z.o) }; }) }], t: [{ cols: [kol('Nakil merkezi'), kol('İl'), kol('Ürün', 'int'), kol('Pay', 'pct')].concat(URUN.map(function (u) { return kol(u[0], 'intz'); }), [kol('Yurt dışı', 'intz')]), rows: L.map(function (z) { return sat(z.ad, z.il, z.o); }).concat(A.yok.top ? [sat('Merkez girilmemiş', '', A.yok)] : []), tot: sat('Toplam', '', A.T) }], not: 'Ürünün teslim edileceği merkez; ürünün toplandığı dönemde.' + (L.length > 15 ? ' Grafikte ilk 15 merkez.' : '') };
  });
  kart('mih', 'merkez', 'ilAkis', 'Toplama ilinden nakil iline', { tam: true }, function (X) {
    var h = X.h, K = X.D.k, s = X.D.s, F = {}, TA = {}, NA = {}, YO = {}, i, n = 0, il = function (L, c) { return c >= 0 ? KI.okunur(L[c]) : ''; };
    for (i = 0; i < h.n; i++) { if (!X.P.uyar(h.td[i]) || (X.b >= 0 && h.b[i] !== X.b)) continue; var a = il(s.tmil, K.tmil[i]) || 'Girilmemiş', b = K.yurtDisi[i] ? 'Yurt dışı' : il(s.nmil, K.nmil[i]) || 'Girilmemiş'; (F[a] = F[a] || {})[b] = (F[a][b] || 0) + 1; TA[a] = (TA[a] || 0) + 1; NA[b] = (NA[b] || 0) + 1; YO[a + ' → ' + b] = (YO[a + ' → ' + b] || 0) + 1; n++; }
    if (!n) return { bos: true }; var sr = function (o) { return Object.keys(o).sort(function (x, y) { return o[y] - o[x] || x.localeCompare(y, 'tr'); }); }, NL = sr(NA), G = NL.slice(0, 12), KL = NL.slice(12), AL = sr(TA), YL = sr(YO);
    return { g: [sira(YL.slice(0, 15).map(function (k) { return [k, YO[k]]; }), R.a)], t: [{ cols: [kol('Toplama ili')].concat(G.map(function (b) { return kol(b, 'intz'); }), KL.length ? [kol('Öbür ' + KL.length + ' il', 'intz')] : [], [kol('Toplam', 'int')]), rows: AL.map(function (a) { return [a].concat(G.map(function (b) { return F[a][b] || 0; }), KL.length ? [topla(KL.map(function (b) { return F[a][b] || 0; }))] : [], [TA[a]]); }), tot: ['Toplam'].concat(G.map(function (b) { return NA[b]; }), KL.length ? [topla(KL.map(function (b) { return NA[b]; }))] : [], [n]), isi: [1, G.length] }], not: 'Satır ürünün toplandığı il, sütun gittiği il.' + (YL.length > 15 ? ' Grafikte en çok kullanılan 15 güzergâh.' : '') };
  });

  if (typeof module !== 'undefined' && module.exports) module.exports = KI;
})(typeof window !== 'undefined' ? window : globalThis);
