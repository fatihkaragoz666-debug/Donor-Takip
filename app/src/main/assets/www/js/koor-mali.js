/* Donör Takip – Koordinasyon · Mali İşler biriminin çalışma masası (KF).
 * İş yapışı (Mali İşler Takip dosyasından): bölgelerden gelen her harcama GİDER sayfasına bir satır olarak girilir (BÖLGE, FONKSİYON:
 * Kazanım / Mihmandarlık / Ürün Taşıma, HARCAMA KALEMİ, KİŞİ, BAĞIŞÇI İSMİ, REFAKATÇİ, KONAKLAMA GÜN SAYISI, TUTAR, TARİH, AY).
 * Ay sonunda aylık rapor çıkar (Aylık Rapor sayfası AY sütununa göredir); yıl bütçesi ve tahsilat Gelir-Gider Raporu’ndadır.
 * Birimin işleri: aylık gider (bölge, fonksiyon, kalem; önceki ayla fark), bütçe ve gelir (harcanan, kalan, yıl sonu gidişi, tahsilat,
 * tüp), bağışçı başına gider, girilen satırların kontrolü (eksik, tanınmayan bölge, AY uyuşmazlığı, eksi tutar, olası mükerrer).
 * Tablo yalnız okunur; düzenleme kayıt kartındadır. Ad soyad yalnız bu cihazda görünür; paylaşılan metne girmez.
 */
(function (root) {
  'use strict';
  var DT = root.DT, KF = {};
  var S = function (v) { return v == null ? '' : String(v); };
  var fold = function (s) { return DT.fold(S(s)); };
  var bk = function (s) { return fold(s).replace(/\s+/g, ' ').trim(); };
  var bos = function (v) { return v == null || (typeof v === 'string' && v.trim() === ''); };
  var isNum = function (v) { return typeof v === 'number' && isFinite(v); };
  var gunNo = function (v) { return isNum(v) && v > 20000 && v < 80000 ? Math.floor(v) : null; };
  var r2 = function (v) { return Math.round(v * 100) / 100; };
  var KTm = function () { return root.KT; }, GMm = function () { return root.GM; };
  KF.FONK = ['Kazanım', 'Mihmandarlık', 'Ürün Taşıma', 'Diğer'];
  var fonkIdx = function (v) { var G = GMm(); if (G && G.fonkIdx) return G.fonkIdx(v); var f = fold(v); return f.indexOf('kazan') >= 0 ? 0 : f.indexOf('mihman') >= 0 ? 1 : /ta[sş][iı]ma/.test(f) ? 2 : 3; };
  var bagisciMi = function (v) { return /ba[gğ][iı][sş][cç][iı]/.test(fold(v)); };
  KF.ayAd = function (y, m) { return DT.AYLAR[m - 1] + ' ' + y; };

  /* ---------------- tarama: satır başına tarih, yıl, ay (AY sütunu; Genel Müdürlüğün aylık raporlarıyla aynı), tutar, bölge, fonksiyon ---------------- */
  function tara(T) {
    var on = T._.on;
    if (on.kf) return on.kf;
    var K = KTm(), G = GMm(), n = T.n, R = [], i;
    for (i = 0; i < n; i++) {
      var a = function (k) { return K.alan(T, i, k); };
      var t = gunNo(a('tarih')), u = isNum(a('tutar')) ? a('tutar') : null, bY = S(a('bolge')).trim(), b = !bY ? -1 : G ? G.bolgeIdx(bY) : -1, fY = S(a('fonk')).trim();
      var p = t != null ? DT.parts(t) : null, ay = isNum(a('ay')) && a('ay') >= 1 && a('ay') <= 12 ? Math.round(a('ay')) : p ? p.m : null;
      var isim = S(a('isim')).replace(/\s+/g, ' ').trim();
      R.push({ t: t, y: p ? p.y : null, m: ay, tm: p ? p.m : null, u: u, b: b, bY: bY, f: fY ? fonkIdx(fY) : -1, kalem: S(a('kalem')).replace(/\s+/g, ' ').trim(),
        bag: bagisciMi(a('kisi')) || (!!isim && bos(a('kisi'))), isim: isim, ik: bk(isim), gun: isNum(a('gun')) && a('gun') > 0 ? a('gun') : 0, ref: fold(a('ref')).trim() === 'var' });
    }
    return (on.kf = { R: R });
  }
  KF.tara = tara;
  var gecerli = function (r) { return r.t != null && r.u != null; };   // Türkiye istatistiklerine giren satır
  var bolgeAd = function (bi) { var G = GMm(); return G && bi >= 0 && bi < 18 ? G.BOLGE[bi].ad : bi === 18 ? 'Kan Hizmetleri (GM)' : bi === 19 ? 'Diğer / tanınmayan' : 'Bölge yazılmamış'; };
  KF.bolgeAd = bolgeAd;

  /** verideki aylar, yeni üstte: [{ y, m, toplam, n }] */
  KF.aylar = function (T) {
    var on = T._.on; if (on.kfAy) return on.kfAy;
    var M = {}, L = [];
    tara(T).R.forEach(function (r) { if (!gecerli(r)) return; var k = r.y * 100 + r.m; if (!M[k]) { M[k] = { y: r.y, m: r.m, toplam: 0, n: 0 }; L.push(M[k]); } M[k].toplam += r.u; M[k].n++; });
    L.forEach(function (x) { x.toplam = r2(x.toplam); });
    return (on.kfAy = L.sort(function (a, b) { return (b.y * 100 + b.m) - (a.y * 100 + a.m); }));
  };
  /** varsayılan ay: bugünün ayında kayıt varsa o, yoksa en yeni kayıtlı ay */
  KF.varsayilanAy = function (T, today) {
    var p = DT.parts(today), L = KF.aylar(T);
    if (L.some(function (x) { return x.y === p.y && x.m === p.m; })) return { y: p.y, m: p.m };
    var son = L.filter(function (x) { return x.y * 100 + x.m <= p.y * 100 + p.m; })[0] || L[0];
    return son ? { y: son.y, m: son.m } : { y: p.y, m: p.m };
  };
  /** ayın giderleri · s: { bolge, fonk } yalnız listeyi süzer (toplamlar ayın tamamıdır)
   *  → { y, m, toplam, n, fonk[4], bagisci, personel, bagisciSayi, bolge: [{ i, ad, toplam, n }], kalem: [[ad, tutar, n]], L, onceki: { y, m, toplam } | null, yil (yılbaşından bu aya) } */
  KF.ay = function (T, y, m, s) {
    s = s || {};
    var R = tara(T).R, o = { y: y, m: m, toplam: 0, n: 0, fonk: [0, 0, 0, 0], bagisci: 0, personel: 0, bagisciSayi: 0, bolge: [], kalem: [], L: [], yil: 0 }, B = {}, Kl = {}, kisi = {};
    var py = m === 1 ? y - 1 : y, pm = m === 1 ? 12 : m - 1, onceki = 0, oncekiVar = false;
    var sb = s.bolge == null || s.bolge === '' ? null : +s.bolge, sf = s.fonk == null || s.fonk === '' ? null : +s.fonk;
    R.forEach(function (r, i) {
      if (!gecerli(r)) return;
      if (r.y === py && r.m === pm) { onceki += r.u; oncekiVar = true; }
      if (r.y === y && r.m <= m) o.yil += r.u;
      if (r.y !== y || r.m !== m) return;
      o.toplam += r.u; o.n++; o.fonk[r.f < 0 ? 3 : r.f] += r.u;
      if (r.bag) { o.bagisci += r.u; if (r.ik) kisi[r.ik] = 1; } else o.personel += r.u;
      var bi = r.b < 0 ? 19 : r.b; (B[bi] = B[bi] || { i: bi, ad: bolgeAd(bi), toplam: 0, n: 0 }); B[bi].toplam += r.u; B[bi].n++;
      var kk = bk(r.kalem) || '—'; (Kl[kk] = Kl[kk] || [r.kalem || '(kalem yok)', 0, 0]); Kl[kk][1] += r.u; Kl[kk][2]++;
      if ((sb == null || (r.b < 0 ? 19 : r.b) === sb) && (sf == null || (r.f < 0 ? 3 : r.f) === sf)) o.L.push(i);
    });
    o.toplam = r2(o.toplam); o.yil = r2(o.yil); o.bagisci = r2(o.bagisci); o.personel = r2(o.personel); o.fonk = o.fonk.map(r2); o.bagisciSayi = Object.keys(kisi).length;
    o.bolge = Object.keys(B).map(function (k) { B[k].toplam = r2(B[k].toplam); return B[k]; }).sort(function (a, b) { return b.toplam - a.toplam || a.i - b.i; });
    o.kalem = Object.keys(Kl).map(function (k) { Kl[k][1] = r2(Kl[k][1]); return Kl[k]; }).sort(function (a, b) { return b[1] - a[1]; });
    o.L.sort(function (a, b) { return R[b].t - R[a].t || b - a; });
    o.onceki = oncekiVar ? { y: py, m: pm, toplam: r2(onceki) } : null;
    return o;
  };
  /** ay özeti metni (aylık rapor için; ad soyad yazılmaz) */
  KF.ayMetni = function (T, y, m, today) {
    var A = KF.ay(T, y, m), tl = function (v) { return v.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ₺'; };
    var o = ['Mali İşler · ' + KF.ayAd(y, m) + ' giderleri', 'Toplam: ' + tl(A.toplam) + ' · ' + A.n + ' satır' + (A.onceki ? ' · önceki ay ' + tl(A.onceki.toplam) : '')];
    o.push('', 'Fonksiyona göre');
    A.fonk.forEach(function (v, f) { if (v) o.push('• ' + KF.FONK[f] + ': ' + tl(v)); });
    o.push('', 'Bağışçı gideri: ' + tl(A.bagisci) + ' (' + A.bagisciSayi + ' bağışçı) · personel ve hizmet: ' + tl(A.personel));
    o.push('', 'Bölgeye göre');
    A.bolge.forEach(function (b) { o.push('• ' + b.ad + ': ' + tl(b.toplam)); });
    o.push('', 'Yılbaşından bu yana: ' + tl(A.yil), '', 'Donör Takip · ' + DT.fmt(today));
    return o.join('\n');
  };

  /** bütçe ve gelir · B: Gelir-Gider Raporu’ndan okunan (GM deposu, yoksa null) · secYil: gösterilecek yıl (B o yılın bilgisidir; verilmezse bütçenin yılı)
   *  → { yil, aylik[12], fonk[4], toplam, butce, kalan, oran, gecenAy, ortalama, tahmin, gelir, dilim, tup: { hedef, teslim, kalan }, birim } */
  KF.butce = function (T, B, today, secYil) {
    var R = tara(T).R, Y = DT.year(today), ys = {};
    R.forEach(function (r) { if (gecerli(r)) ys[r.y] = (ys[r.y] || 0) + 1; });
    var yil = +secYil ? +secYil : B && B.yil ? +B.yil : ys[Y] ? Y : +(Object.keys(ys).sort(function (a, b) { return ys[b] - ys[a]; })[0] || Y);
    var o = { yil: yil, aylik: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], fonk: [0, 0, 0, 0], toplam: 0 };
    R.forEach(function (r) { if (!gecerli(r) || r.y !== yil) return; o.aylik[r.m - 1] += r.u; o.fonk[r.f < 0 ? 3 : r.f] += r.u; o.toplam += r.u; });
    o.aylik = o.aylik.map(r2); o.fonk = o.fonk.map(r2); o.toplam = r2(o.toplam);
    o.butce = B && isNum(B.butce) ? B.butce : null;
    o.kalan = o.butce != null ? r2(o.butce - o.toplam) : null;
    o.oran = o.butce ? o.toplam / o.butce : null;
    // yıl sonu gidişi: bu yılsa geçen ay sayısıyla (içinde bulunulan ay dahil), geçmiş yılsa 12 ay
    var p = DT.parts(today);
    o.gecenAy = yil === p.y ? p.m : yil < p.y ? 12 : 0;
    o.ortalama = o.gecenAy ? r2(o.toplam / o.gecenAy) : null;
    o.tahmin = o.gecenAy && yil === p.y ? r2(o.ortalama * 12) : null;
    o.gelir = B && isNum(B.gelir) ? B.gelir : null;
    o.dilim = B && Array.isArray(B.dilim) ? B.dilim.slice() : [];
    o.tup = B ? { hedef: isNum(B.tupHedef) ? B.tupHedef : null, teslim: isNum(B.tupTeslim) ? B.tupTeslim : null, kalan: isNum(B.tupKalan) ? B.tupKalan : null } : null;
    o.birim = B && isNum(B.birim) ? B.birim : null;
    o.dosyaGider = B && isNum(B.gider) ? B.gider : null;
    return o;
  };

  /** bağışçı başına gider · s: { yil, ay, ara } → { L: [{ key, ad, i (ilk satır), toplam, n, bolgeler, gun, ref, son, fonk[4] }], toplam, n } (çok harcanan üstte) */
  KF.bagiscilar = function (T, s) {
    s = s || {};
    var R = tara(T).R, yil = s.yil ? +s.yil : null, ay = +s.ay || 0, terms = fold(S(s.ara).trim()).split(/\s+/).filter(Boolean), M = {}, L = [];
    R.forEach(function (r, i) {
      if (!r.bag || !r.ik || r.u == null) return;
      if (yil != null && r.y !== yil) return;
      if (ay && r.m !== ay) return;   // AY sütunu (aylık raporla aynı)
      if (terms.length && !terms.every(function (t) { return r.ik.indexOf(t) >= 0; })) return;
      var o = M[r.ik];
      if (!o) { o = M[r.ik] = { key: r.ik, ad: r.isim, i: i, toplam: 0, n: 0, bolgeler: {}, gun: 0, ref: false, son: null, fonk: [0, 0, 0, 0] }; L.push(o); }
      o.toplam += r.u; o.n++; o.gun += r.gun; if (r.ref) o.ref = true; o.fonk[r.f < 0 ? 3 : r.f] += r.u;
      if (r.bY) o.bolgeler[bolgeAd(r.b < 0 ? 19 : r.b)] = 1;
      if (r.t != null && (o.son == null || r.t > o.son)) o.son = r.t;
    });
    var top = 0;
    L.forEach(function (o) { o.toplam = r2(o.toplam); o.fonk = o.fonk.map(r2); o.bolgeler = Object.keys(o.bolgeler); top += o.toplam; });
    L.sort(function (a, b) { return b.toplam - a.toplam || (a.key < b.key ? -1 : 1); });
    return { L: L, n: L.length, toplam: r2(top), ortalama: L.length ? r2(top / L.length) : null };
  };
  /** bir bağışçının gider satırları (yeni tarih üstte) ve kalem toplamları */
  KF.bagisci = function (T, i) {
    var R = tara(T).R, key = R[i] && R[i].ik, L = [], Kl = {}, top = 0;
    if (!key) return null;
    R.forEach(function (r, j) {
      if (r.ik !== key || !r.bag) return;
      L.push(j); if (r.u != null) { top += r.u; var kk = bk(r.kalem) || '—'; (Kl[kk] = Kl[kk] || [r.kalem || '(kalem yok)', 0, 0]); Kl[kk][1] += r.u; Kl[kk][2]++; }
    });
    L.sort(function (a, b) { return (R[b].t || 0) - (R[a].t || 0) || b - a; });
    return { key: key, ad: R[i].isim, L: L, toplam: r2(top), kalem: Object.keys(Kl).map(function (k) { Kl[k][1] = r2(Kl[k][1]); return Kl[k]; }).sort(function (a, b) { return b[1] - a[1]; }) };
  };

  /* ---------------- kontrol listesi ---------------- */
  /** [{ k, ad, acik, cls, onem (1 düzeltilmeli · 0 bilgi), L: [[satır, ek yazı]] }] */
  KF.kontrol = function (T) {
    var on = T._.on; if (on.kfK) return on.kfK;
    var R = tara(T).R, G = [], grup = function (k, ad, acik, cls, onem) { var g = { k: k, ad: ad, acik: acik, cls: cls, onem: onem, L: [] }; G.push(g); return g; };
    var gE = grup('eksik', 'Tarihi ya da tutarı eksik', 'Bu satırlar Türkiye istatistiklerine ve aylık rapora girmez', 'p-red', 1),
      gB = grup('bolge', 'Bölgesi boş ya da tanınmıyor', 'BÖLGE sütununda 18 bölge kan merkezi ve Kan Hizmetleri dışında bir yazı var', 'p-or', 1),
      gF = grup('fonk', 'Fonksiyonu boş ya da tanınmıyor', 'Kazanım, Mihmandarlık, Ürün Taşıma dışında; fonksiyon dağılımında “Diğer”e girer', 'p-or', 1),
      gC = grup('cift', 'Olası mükerrer satır', 'Aynı tarih, bölge, kalem, tutar ve kişi · biri yanlışlıkla iki kez girilmiş olabilir', 'p-asi', 1),
      gA = grup('ay', 'AY sütunu tarihle uyuşmuyor', 'Aylık rapor AY sütununa göredir; tarih başka bir ayı gösteriyor', 'p-grey', 0),
      gN = grup('eksi', 'Eksi tutarlı satır', 'İade ya da düzeltme · toplamlara dahildir', 'p-grey', 0);
    var es = {};
    R.forEach(function (r, i) {
      if (r.t == null || r.u == null) gE.L.push([i, r.t == null && r.u == null ? 'tarih ve tutar yok' : r.t == null ? 'tarih yok' : 'tutar yok']);
      if (r.b < 0) gB.L.push([i, 'bölge boş']); else if (r.b === 19) gB.L.push([i, 'tanınmayan: ' + r.bY]);
      if (r.f === -1) gF.L.push([i, 'fonksiyon boş']); else if (r.f === 3) gF.L.push([i, 'tanınmayan fonksiyon']);
      if (r.t != null && r.m != null && r.tm !== r.m) gA.L.push([i, 'AY ' + r.m + ', tarih ' + DT.fmt(r.t)]);
      if (r.u != null && r.u < 0) gN.L.push([i, '']);
      if (r.t != null && r.u != null) { var key = [r.t, r.b, bk(r.kalem), r.u, r.ik].join('|'); (es[key] = es[key] || []).push(i); }
    });
    Object.keys(es).forEach(function (k) { var L = es[k]; if (L.length > 1) L.forEach(function (i, q) { gC.L.push([i, L.length + ' aynı satırdan ' + (q + 1) + '.']); }); });
    var tR = function (i) { return R[i].t || 0; };
    G.forEach(function (g) { g.L.sort(function (a, b) { return tR(b[0]) - tR(a[0]) || a[0] - b[0]; }); g.n = g.L.length; });
    gC.L.sort(function (a, b) { return tR(b[0]) - tR(a[0]) || a[0] - b[0]; });
    return (on.kfK = G);
  };
  /** düzeltilmesi gereken satır sayısı (bilgi grupları hariç; bir satır bir kez sayılır) */
  KF.kontrolSay = function (T) { var M = {}; KF.kontrol(T).forEach(function (g) { if (g.onem) g.L.forEach(function (z) { M[z[0]] = 1; }); }); return Object.keys(M).length; };

  /** masadaki canlı sayılar */
  KF.ozet = function (T, B, today) {
    var a = KF.varsayilanAy(T, today), A = KF.ay(T, a.y, a.m), Bt = KF.butce(T, B, today), Bg = KF.bagiscilar(T, { yil: Bt.yil });
    return { ay: a, ayToplam: A.toplam, ayN: A.n, onceki: A.onceki, butce: Bt, bagisci: Bg.n, bagisciToplam: Bg.toplam, kontrol: KF.kontrolSay(T) };
  };

  root.KF = KF;
  if (typeof module !== 'undefined' && module.exports) module.exports = KF;
})(typeof window !== 'undefined' ? window : globalThis);
