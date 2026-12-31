/* Donör Takip – Bakanlıktan gelen taşıma tablosunun kendi tablomuzla karşılaştırılması (UTK): Koordinasyon · Mihmandarlık › Planlama › Bakanlık tablosu.
 *
 *   UTK.oku(buf, ad)          Excel (.xlsx, .xlsm) ya da yazısı seçilebilen PDF → { dosya, sayfa, R: [satır], bas, bit, sutun, uyari }
 *   UTK.kiyasla(B, O, o)      B: Bakanlık satırları, O: bizim satırlar (js/tasima-plani.js › UTP.satirlar, iptaller dahil) → { eksik, fazla, fark, yazim, ayni }
 *   UTK.pdfModel / UTK.xlsx   karşılaştırma raporu · UTK.Ekran(A): sayfa
 *
 * Sütunlar başlık adından bulunur; sırası ve büyük / küçük harfi fark etmez. Satırlar önce barkodla (ilk 12 hane), yoksa hasta koduyla eşlenir; aynı
 * bağışçının birden çok taşıması varsa tarihi en yakın olan alınır. Yanlış sayılanlar: tarih, barkod, hasta kodu, yöntem, merkez, il, Şİ/ŞD, kurye, ulaşım.
 * Merkez adı iki tabloda başka yazılmış olabilir (kısaltma, kesilmiş ad): ayırt edici kelimeleri örtüşüyorsa “yanlış” değil “yazımı farklı” denir ve ayrı
 * listelenir. Boş hücre yanlış sayılmaz. Yüklenen tablo yalnız bu cihazda durur. */
(function (root) {
  'use strict';
  var DT = root.DT, UTK = {};
  var S = function (v) { return v == null ? '' : String(v); }, bos = function (v) { return S(v).replace(/\s+/g, ' ').trim(); }, ank = function (v) { return DT.normKey(bos(v)); }, sade = function (v) { return ank(v).replace(/[^A-Z0-9]/g, ''); };
  UTK.AD = 'Bakanlık Taşıma Tablosu Karşılaştırması'; UTK.YAKIN = 21;   // aynı bağışçının başka tarihteki taşıması en çok bu kadar gün uzaktaysa aynı taşıma sayılır

  /* ---------------- sütunlar ---------------- */
  // sıra önemlidir: önce özel (il) sonra genel başlık; başlık DT.normKey ile büyük harfe ve Türkçesiz hâle çevrilir
  var BASLIK = [['tarih', /TARIH|^GUN$/], ['tmIl', /^(TM|T M) ?IL|TOPLAMA.*\bILI?\b|TOPLANDIGI IL|AFEREZ.*\bILI?\b/], ['nmIl', /^(NM|N M) ?IL|NAKIL.*\bILI?\b|TESLIM.*\bILI?\b|GIDECEGI IL|VARIS ILI?/], ['tm', /^TM$|TOPLAMA.*(MERKEZ|YER|HASTANE)|AFEREZ|ALINDIGI (MERKEZ|YER|HASTANE)|TOPLANDIGI/],
    ['nm', /^NM$|NAKIL.*(MERKEZ|YER|HASTANE)|TESLIM.*(MERKEZ|YER|HASTANE)|GIDECEGI (MERKEZ|YER|HASTANE)/], ['sisd', /^SI ?[\/\\-]? ?SD|SEHIR ?(ICI|DISI)/], ['hasta', /HASTA.*(KOD|NO|NUMARA)|^HASTA$|^ALICI/], ['barkod', /BARKOD|DONOR.*(NO|KOD|ID|NUMARA)|BAGISCI.*(NO|KOD|NUMARA)|VERICI.*(NO|KOD)|UNIT|^T00/],
    ['yontem', /YONTEM|URUN|KAYNAK/], ['personel', /PERSONEL|KURYE|TASIYAN|GOREVLI/], ['arac', /ULASIM|ARAC|VASITA/], ['durum', /DURUM/]];
  UTK.ALAN = { tarih: 'Tarih', barkod: 'Barkod', hasta: 'Hasta kodu', yontem: 'Yöntem', tm: 'Toplama merkezi', tmIl: 'Toplama ili', nm: 'Nakil merkezi', nmIl: 'Nakil ili', sisd: 'Şİ/ŞD', personel: 'Kurye', arac: 'Ulaşım', durum: 'Durum' };
  /** başlık hücreleri [[sütun, yazı]] → { alan: sütun }; tarih sütunu birden çoksa taşıma, sonra toplama tarihi, sonra ilki */
  UTK.basliklar = function (L) {
    var C = {}, tar = [];
    L.forEach(function (x) { var a = ank(x[1]).replace(/[.:]+/g, ' ').replace(/\s+/g, ' ').trim(); if (!a || a.length > 60) return; BASLIK.some(function (z) { if (!z[1].test(a)) return false; if (z[0] === 'tarih') { tar.push([x[0], a]); return true; } if (C[z[0]] == null) C[z[0]] = x[0]; return true; }); });
    if (tar.length) { var bul = function (re) { return tar.filter(function (t) { return re.test(t[1]); })[0]; }, t = bul(/TASIMA|SEVK|TESLIM/) || bul(/TOPLA/) || tar[0]; C.tarih = t[0]; }
    return C;
  };
  var baslikMi = function (C) { return C.tarih != null && (C.barkod != null || C.hasta != null) && Object.keys(C).length >= 4; };
  /** hücre → seri gün (Excel sayısı, “28.12.2026”, “28/12/26”, “2026-12-28”, “28 Aralık 2026”); okunamazsa null */
  UTK.gun = function (v) {
    if (typeof v === 'number') return v > 20000 && v < 80000 ? Math.floor(v) : null; if (v instanceof Date) return DT.serial(v.getFullYear(), v.getMonth() + 1, v.getDate());
    var t = bos(v), m = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(t), g; if (m) g = [+m[1], +m[2], +m[3]]; else if ((m = /(\d{1,2})\s*[.\/-]\s*(\d{1,2})\s*[.\/-]\s*(\d{2,4})/.exec(t))) g = [+m[3] < 100 ? 2000 + +m[3] : +m[3], +m[2], +m[1]];
    else if ((m = /(\d{1,2})\s+([A-ZÇĞİÖŞÜa-zçğıöşü]+)\s+(\d{4})/.exec(t))) { var ay = DT.AYLAR.map(ank).indexOf(ank(m[2])) + 1; if (ay) g = [+m[3], ay, +m[1]]; } else if (/^\d{5}(\.\d+)?$/.test(t)) return UTK.gun(+t);
    if (!g || g[1] < 1 || g[1] > 12 || g[2] < 1 || g[2] > 31) return null; var s = DT.serial(g[0], g[1], g[2]), p = DT.parts(s); return p.m === g[1] && p.d === g[2] ? s : null;
  };
  var donor = function (v) { var d = S(v).replace(/\D/g, ''); return d.length >= 12 ? d.slice(0, 12) : ''; };
  UTK.yontemTur = function (v) { var f = DT.fold(bos(v)); return !f ? '' : /\bdl[iıi̇]\b|lenfosit/.test(f) ? 'dli' : /kemik|\bk[iı]t\b/.test(f) ? 'kemik' : /perifer|aferez|\bpkh\b/.test(f) ? 'periferik' : '?'; };
  UTK.sisd = function (v) { var a = ank(v).replace(/[^A-Z]/g, ''); return !a ? '' : /^SD|DISI/.test(a) && !/ICI/.test(a) ? 'ŞD' : /^SI|ICI/.test(a) ? 'Şİ' : ''; };
  var aracTur = function (v) { var f = DT.fold(bos(v)); return !f ? '' : /hava|u[cç]ak|\b[a-z]{2}\s?\d{3,4}\b/.test(f) ? 'hava' : /tren|demir|yht/.test(f) ? 'tren' : /kara|ara[cç]|otob|oto/.test(f) ? 'kara' : '?'; };

  /* ---------------- okuma ---------------- */
  function satirYap(al, C, no) {
    var v = function (k) { return C[k] == null ? null : al(C[k]); }, r = { satir: no, gun: UTK.gun(v('tarih')), gunYazi: bos(typeof v('tarih') === 'number' ? '' : v('tarih')) };
    ['hasta', 'barkod', 'yontem', 'tm', 'tmIl', 'nm', 'nmIl', 'sisd', 'personel', 'arac', 'durum'].forEach(function (k) { r[k] = bos(v(k)).replace(/^[-–]$/, ''); }); return r;
  }
  var dolu = function (r) { return !!(donor(r.barkod) || (/\d/.test(r.hasta) && sade(r.hasta).length >= 4 && r.hasta.length <= 16)); };
  function bitir(K) {
    var gn = K.R.map(function (r) { return r.gun; }).filter(function (g) { return g != null; }), gor = {}; K.uyari = K.uyari || [];
    K.bas = gn.length ? Math.min.apply(null, gn) : null; K.bit = gn.length ? Math.max.apply(null, gn) : null; if (gn.length < K.R.length) K.uyari.push((K.R.length - gn.length) + ' satırın tarihi boş ya da okunamadı');
    K.R.forEach(function (r) { var k = (donor(r.barkod) || sade(r.hasta)) + '|' + r.gun; if (gor[k]) { r.cift = gor[k]; } else gor[k] = r.satir; }); var c = K.R.filter(function (r) { return r.cift; }).length; if (c) K.uyari.push(c + ' satır tabloda ikinci kez yazılmış'); return K;
  }
  var bosHata = function () { return new Error('Taşıma tablosu bulunamadı: başlıklarda tarih ile barkod ya da hasta kodu olmalı (HASTA KODU, BARKOD NUMARASI, TARİH, TOPLAMA MERKEZİ, NAKİL MERKEZİ).'); };
  function okuExcel(buf, ad) {
    return root.XLSXIO.openWorkbook(buf).then(function (wb) {
      var K = { dosya: S(ad), sayfa: '', R: [], sutun: null }, en = Promise.resolve();
      wb.sheetNames.forEach(function (sn) { en = en.then(function () {
        var C = null, R = [], H = null; return wb.eachRow(sn, { maxRow: 5000, maxCol: 60 }, function (rn, c) {
          var L = Object.keys(c).filter(function (k) { return typeof c[k] === 'string' && bos(c[k]); }).map(function (k) { return [k, c[k]]; });
          if (L.length >= 3) { var C2 = UTK.basliklar(L); if (baslikMi(C2) && !(c[C2.barkod] != null && donor(c[C2.barkod]))) { C = C2; H = c; return; } }   // başlık satırı sayfada yinelenebilir (her gün için ayrı tablo)
          if (!C) return; var r = satirYap(function (k) { return c[k]; }, C, rn); if (dolu(r)) R.push(r);
        }).then(function () { if (R.length > K.R.length) { K.R = R; K.sayfa = sn; K.sutun = Object.keys(C).reduce(function (o, k) { o[k] = bos(H[C[k]]); return o; }, {}); } });
      }); });
      return en.then(function () { if (!K.R.length) throw bosHata(); return bitir(K); });
    });
  }
  // PDF: sütunlar dikey çizgilerden (yoksa başlık yazılarının ortasından), satırlar yatay çizgilerden (yoksa barkodun satırından) bulunur
  function okuPdf(buf, ad) {
    return root.PDFOku.oku(buf).then(function (D) {
      var K = { dosya: S(ad), sayfa: 'PDF', R: [], sutun: null }, C = null, X = null, no = 0, H = null, cizgili = false;
      if (!D.bilgi.harf) throw new Error('PDF taranmış resimden oluşuyor; içindeki yazı okunamaz. Tablonun Excel dosyasını ya da yazısı seçilebilen PDF’ini yükleyin.');
      D.sayfa.forEach(function (s) {
        var birlestir = function (L, esik) { L = L.slice().sort(function (a, b) { return a - b; }); return L.filter(function (v, i) { return !i || v - L[i - 1] > esik; }); };
        var Yx = birlestir(s.yatay.filter(function (z) { return z.x1 - z.x0 > s.w * 0.3; }).map(function (z) { return z.y; }), 2), orta = function (p) { return (p.x0 + p.x1) / 2; }, P = s.parca.filter(function (p) { return bos(p.t); });
        var bant = function (p) { var y = p.y - (p.b || 7) * 0.35, i = 0; while (i < Yx.length && Yx[i] < y) i++; return i; }, B = {};
        if (Yx.length > 3) P.forEach(function (p) { (B[bant(p)] = B[bant(p)] || []).push(p); });
        else { var an = P.filter(function (p) { return donor(p.t); }).map(function (p) { return p.y; }).sort(function (a, b) { return a - b; }); var ara = an.length > 1 ? Math.min.apply(null, an.slice(1).map(function (y, i) { return y - an[i]; }).filter(function (q) { return q > 3; }).concat([40])) * 0.7 : 14; P.forEach(function (p) { var en = 0; an.forEach(function (y, i) { if (Math.abs(y - p.y) < Math.abs(an[en] - p.y)) en = i; }); if (an.length && p.y > an[an.length - 1] + ara) return; var k = an.length && p.y > an[0] - Math.min(14, ara) ? 'a' + (1000 + en) : 'b' + (1000 + Math.round(p.y / 14)); (B[k] = B[k] || []).push(p); }); }
        Object.keys(B).sort(function (a, b) { return isNaN(a) ? (a.charAt(0) === b.charAt(0) ? (a < b ? -1 : 1) : a.charAt(0) === 'b' ? -1 : 1) : a - b; }).forEach(function (k) {
          var L = B[k], y0 = Math.min.apply(null, L.map(function (p) { return p.y; })) - 8, y1 = Math.max.apply(null, L.map(function (p) { return p.y; })), dik = birlestir(s.dikey.filter(function (d) { return Math.min(d.y0, d.y1) <= y0 + 6 && Math.max(d.y0, d.y1) >= y1 - 6; }).map(function (d) { return d.x; }), 3);
          var kutu = function (sinir) { var o = {}; L.slice().sort(function (a, b) { return a.y - b.y || a.x0 - b.x0; }).forEach(function (p) { var i = 0; while (i < sinir.length && sinir[i] < orta(p)) i++; o[i] = (o[i] ? o[i] + ' ' : '') + bos(p.t); }); return o; };
          var sinir = dik.length > 3 ? dik : null, c = kutu(sinir || L.map(orta).sort(function (a, b) { return a - b; }).map(function (x, i, a) { return i ? (x + a[i - 1]) / 2 : -1; }).slice(1)), C2 = UTK.basliklar(Object.keys(c).map(function (q) { return [q, c[q]]; }));
          if (baslikMi(C2) && !donor(c[C2.barkod])) { C = C2; H = c; cizgili = !!sinir; X = sinir || L.map(orta).sort(function (a, b) { return a - b; }).map(function (x, i, a) { return i ? (x + a[i - 1]) / 2 : -1; }).slice(1); return; }
          if (!C || (cizgili && dik.length < X.length * 0.7)) return;   // sütunları başka olan ikinci bir tablo (ör. gün programı) satır sayılmaz
          var h = kutu(X), r = satirYap(function (q) { return h[q]; }, C, ++no); r.barkod = r.barkod.replace(/\s+/g, ''); if (dolu(r)) K.R.push(r); else no--;
        });
      });
      if (!K.R.length) throw bosHata(); K.sutun = Object.keys(C).reduce(function (o, k) { o[k] = H[C[k]]; return o; }, {}); return bitir(K);
    });
  }
  UTK.oku = function (buf, ad) {
    var u = new Uint8Array(buf.buffer || buf, buf.byteOffset || 0, Math.min(8, buf.byteLength)); if (u[0] === 0x25 && u[1] === 0x50) return okuPdf(buf, ad); if (u[0] === 0xD0 && u[1] === 0xCF) return Promise.reject(new Error('Eski Excel biçimi (.xls) okunamaz. Dosyayı Excel’de açıp “Farklı kaydet › Excel Çalışma Kitabı (.xlsx)” ile kaydedin.')); if (u[0] !== 0x50 || u[1] !== 0x4B) return Promise.reject(new Error('Dosya Excel (.xlsx) ya da PDF değil.')); return okuExcel(buf, ad);
  };

  /* ---------------- merkez adı ---------------- */
  /** 'ayni' | 'yazim' (aynı merkez olabilir, adı farklı yazılmış) | 'fark' */
  UTK.merkez = function (a, b, tip, il, K) {
    var x = ank(a), y = ank(b), KBL = root.KBL; if (!x || !y || x === y || sade(a) === sade(b)) return 'ayni';
    var kisa = x.length < y.length ? x : y, uzun = kisa === x ? y : x; if (kisa.length >= 20 && uzun.indexOf(kisa) === 0) return 'ayni';   // hücreye sığmayıp kesilmiş ad
    if (K && KBL) { var p = KBL.merkezCoz(K, a, tip, il), q = KBL.merkezCoz(K, b, tip, il); if (p.m && q.m) return ank(p.m.ad) === ank(q.m.ad) ? 'ayni' : 'fark'; }
    var A = KBL.sozler(a), B = KBL.sozler(b), var_ = function (L, w) { return L.some(function (z) { return z === w || (Math.min(z.length, w.length) >= 4 && (z.indexOf(w) === 0 || w.indexOf(z) === 0)); }); }, ort = A.s.filter(function (w) { return var_(B.s, w); }).length, yas = function (L) { return L.y.some(function (w) { return /PEDIATRIK|COCUK/.test(w); }) ? 'c' : L.y.some(function (w) { return /ERISKIN|YETISKIN/.test(w); }) ? 'e' : ''; };
    if (yas(A) && yas(B) && yas(A) !== yas(B)) return 'fark'; if (!ort) return A.s.length && B.s.length ? 'fark' : 'yazim';
    return ort === A.s.length && ort === B.s.length && A.y.slice().sort().join() === B.y.slice().sort().join() && /UNIVERSITE/.test(x) === /UNIVERSITE/.test(y) ? 'ayni' : 'yazim';
  };
  var istanbul = /^(İSTANBUL|ANADOLU|AVRUPA)$/;
  function ilAyni(a, b) { var UTP = root.UTP, x = UTP.il(a, '', ''), y = UTP.il(b, '', ''); return x === y || (x === 'İSTANBUL' && istanbul.test(y)) || (y === 'İSTANBUL' && istanbul.test(x)); }

  /* ---------------- karşılaştırma ---------------- */
  /** b: Bakanlık satırı, o: bizim satır → [{ alan, ad, biz, bak, agir }] */
  UTK.farklar = function (b, o, K) {
    var F = [], ek = function (alan, biz, bak, agir) { F.push({ alan: alan, ad: UTK.ALAN[alan], biz: biz, bak: bak, agir: agir !== false }); }, t = function (g) { return g == null ? '' : DT.fmt(g); };
    if (o.iptal) ek('durum', o.durum, b.durum || 'Taşıma tablosunda');
    if (b.gun != null && b.gun !== o.gun) ek('tarih', t(o.gun), t(b.gun)); if (b.barkod && o.barkod && sade(b.barkod) !== sade(o.barkod)) ek('barkod', o.barkod, b.barkod); if (b.hasta && o.hasta && sade(b.hasta) !== sade(o.hasta)) ek('hasta', o.hasta, b.hasta);
    var y1 = UTK.yontemTur(o.yontem), y2 = UTK.yontemTur(b.yontem); if (y1 && y2 && y1 !== y2) ek('yontem', o.yontem, b.yontem, y1 !== '?' && y2 !== '?');
    [['tm', o.tmIl], ['nm', o.nmIl]].forEach(function (z) { if (!b[z[0]] || !o[z[0]]) return; if (z[0] === 'nm' && o.yd && /YURT ?DISI/.test(ank(o.nm + b.nm))) return; var m = UTK.merkez(o[z[0]], b[z[0]], z[0], z[1], K); if (m !== 'ayni') ek(z[0], o[z[0]], b[z[0]], m === 'fark'); });
    ['tmIl', 'nmIl'].forEach(function (k) { if (b[k] && o[k] && !ilAyni(b[k], o[k])) ek(k, o[k], b[k]); }); var s = UTK.sisd(b.sisd); if (s && o.sisd && s !== o.sisd) ek('sisd', o.sisd, s);
    if (b.personel) { var ad = function (v) { return ank(v).split(/\s*[\/,;+]\s*/).filter(Boolean).sort().join('/'); }; if (ad(b.personel) !== ad(o.personel)) ek('personel', o.personel || 'atanmadı', b.personel); }
    var a1 = aracTur(o.arac), a2 = aracTur(b.arac); if (a1 && a2 && a1 !== a2 && a1 !== '?' && a2 !== '?') ek('arac', o.arac, b.arac);
    return F;
  };
  /** O geniş aralıktan (tablonun haftalarından önceki ve sonraki haftalar dahil) gelir; “Bakanlıkta yok” yalnız tablonun haftalarında aranır.
   *  → { bas, bit (haftanın ilk ve son günü), eksik: [b], fazla: [o], fark: [{ b, o, f }], yazim: [{ b, o, f }], ayni: [{ b, o }] } */
  UTK.kiyasla = function (B, O, s) {
    s = s || {}; var gn = B.map(function (b) { return b.gun; }).filter(function (g) { return g != null; }), bas = gn.length ? DT.weekStart(Math.min.apply(null, gn)) : null, bit = gn.length ? DT.weekStart(Math.max.apply(null, gn)) + 6 : null, kul = [], es = B.map(function () { return null; });
    O = O.slice().sort(function (x, y) { return (x.iptal ? 1 : 0) - (y.iptal ? 1 : 0); });   // geçerli iş emri iptal edilenden önce eşlenir
    var bagla = function (uyar, puan) { B.forEach(function (b, i) { if (es[i]) return; var en = null, ep = null; O.forEach(function (o, j) { if (kul[j] || !uyar(b, o)) return; var p = puan ? puan(b, o) : 0; if (en == null || p < ep) { en = j; ep = p; } }); if (en != null) { kul[en] = true; es[i] = O[en]; } }); };
    var dn = function (b, o) { return donor(b.barkod) && donor(b.barkod) === donor(o.barkod); }, hk = function (b, o) { return sade(b.hasta) && sade(b.hasta) === sade(o.hasta); }, ayniGun = function (b, o) { return b.gun != null && b.gun === o.gun; }, yakin = function (b, o) { return b.gun == null || Math.abs(b.gun - o.gun) <= UTK.YAKIN; }, uz = function (b, o) { return (b.gun == null ? 0 : Math.abs(b.gun - o.gun)) + (o.iptal ? 0.5 : 0); };
    bagla(function (b, o) { return dn(b, o) && ayniGun(b, o); }); bagla(function (b, o) { return hk(b, o) && ayniGun(b, o); }); bagla(function (b, o) { return dn(b, o) && yakin(b, o); }, uz); bagla(function (b, o) { return hk(b, o) && yakin(b, o); }, uz);
    // yazım yanlışı: aynı gün, barkod ya da hasta kodu birkaç hane farklı (öbürü boş ya da o da yakın; ikisi de dolu ve biri bambaşkaysa ayrı taşımadır) ve iki merkez de uyuyor
    bagla(function (b, o) { var x = [[sade(b.barkod), sade(o.barkod)], [sade(b.hasta), sade(o.hasta)]], yk = x.map(function (z) { return yakinYazi(z[0], z[1]); }); return ayniGun(b, o) && (yk[0] || yk[1]) && x.every(function (z, i) { return yk[i] || !z[0] || !z[1]; }) && UTK.merkez(o.tm, b.tm, 'tm', o.tmIl, s.K) !== 'fark' && UTK.merkez(o.nm, b.nm, 'nm', o.nmIl, s.K) !== 'fark'; });
    var Z = { bas: bas, bit: bit, eksik: [], fazla: [], fark: [], yazim: [], ayni: [] };
    B.forEach(function (b, i) { var o = es[i]; if (!o) { Z.eksik.push(b); return; } var f = UTK.farklar(b, o, s.K), z = { b: b, o: o, f: f }; Z[f.some(function (q) { return q.agir; }) ? 'fark' : f.length ? 'yazim' : 'ayni'].push(z); });
    Z.fazla = O.filter(function (o, j) { return !kul[j] && !o.iptal && bas != null && o.gun >= bas && o.gun <= bit; }).sort(function (x, y) { return x.gun - y.gun; });
    return Z;
  };
  function yakinYazi(a, b) { if (!a || !b || a.length < 6 || a.length !== b.length || a === b) return false; var n = 0; for (var i = 0; i < a.length; i++) if (a.charAt(i) !== b.charAt(i)) n++; return n <= (a.length > 9 ? 2 : 1); }
  UTK.sayYazi = function (Z) { return Z.eksik.length + ' eksik · ' + Z.fark.length + ' yanlış · ' + Z.fazla.length + ' Bakanlıkta yok · ' + Z.yazim.length + ' yazımı farklı · ' + Z.ayni.length + ' aynı'; };

  /* ---------------- rapor ---------------- */
  var GRUP = [['eksik', 'Bizde eksik', 'Bakanlık tablosunda var, bizim tabloda yok'], ['fark', 'Yanlış', 'İki tabloda da var, bilgileri tutmuyor'], ['fazla', 'Bakanlıkta yok', 'Bizim tabloda var, Bakanlık tablosunda yok'], ['yazim', 'Yazımı farklı', 'Merkez ya da ürün adı başka yazılmış; aynı olduğunu gözle denetleyin'], ['ayni', 'Aynı', 'Bütün bilgiler tutuyor']];
  UTK.GRUP = GRUP;
  var taraf = function (r) { return r.gun != null ? DT.fmt(r.gun) : r.gunYazi || 'tarihsiz'; };
  UTK.pdfModel = function (K, Z, o) {
    o = o || {}; var kol = function (t, w) { return { t: t, f: 'txt', w: w }; }, B = [{ type: 'kpis', items: GRUP.map(function (g) { return { v: Z[g[0]].length, f: 'int', l: g[1], c: { eksik: '#B42318', fark: '#C2410C', fazla: '#6E2A63', yazim: '#475467', ayni: '#067647' }[g[0]] }; }) }], no = 0;
    var bas = function (g) { B.push({ type: 'h', no: ++no, text: g[1] + ' (' + Z[g[0]].length + ')', sub: g[2] }); }, tek = function (g, L, son) { bas(g); B.push({ type: 'table', cols: [kol('Tarih'), kol('Hasta kodu'), kol('Barkod'), kol('Yöntem'), kol('Toplama merkezi'), kol('Nakil merkezi'), kol(son[0])], rows: L.map(function (r) { return [taraf(r), r.hasta, r.barkod, r.yontem, r.tm + (r.tmIl ? ' (' + r.tmIl + ')' : ''), r.nm + (r.nmIl ? ' (' + r.nmIl + ')' : ''), son[1](r)]; }) }); };
    var cift = function (g) { bas(g); B.push({ type: 'table', cols: [kol('Tarih'), kol('Hasta kodu'), kol('Barkod'), kol('Alan'), kol('Bizim tablo'), kol('Bakanlık tablosu')], rows: Z[g[0]].reduce(function (L, z) { return L.concat(z.f.map(function (f, i) { return [i ? '' : taraf(z.o), i ? '' : z.o.hasta || z.b.hasta, i ? '' : z.o.barkod || z.b.barkod, f.ad, f.biz, f.bak]; })); }, []) }); };
    if (Z.eksik.length) tek(GRUP[0], Z.eksik, ['Açıklama', function (r) { return [r.cift ? 'Tabloda ikinci kez yazılmış' : '', o.bilgi ? o.bilgi(r) : ''].filter(Boolean).join('; '); }]); if (Z.fark.length) cift(GRUP[1]); if (Z.fazla.length) tek(GRUP[2], Z.fazla, ['Kurye', function (r) { return r.personel || 'atanmadı'; }]); if (Z.yazim.length) cift(GRUP[3]);
    if (!no) B.push({ type: 'note', text: 'İki tablo birbirini tutuyor: ' + Z.ayni.length + ' taşımanın bütün bilgileri aynı.' });
    return { title: UTK.AD, period: Z.bas != null ? root.UTP.aralik(Z.bas, Z.bit) : '', landscape: true, blocks: B, ozet: UTK.sayYazi(Z), kurum: 'KOORDİNASYON · MİHMANDARLIK', kurumKisa: 'Koordinasyon ·', info: [K.dosya + ' ile planlamadaki taşıma tablosu karşılaştırıldı.'], notlar: ['Bakanlık tablosu: ' + K.dosya + ' · ' + K.R.length + ' satır', 'Hasta kodu, barkod ve kurye adı içerir.'], footer: 'Donör Takip · Koordinasyon Mihmandarlık' + (o.zaman ? ' · ' + o.zaman : ''), dosya: 'Bakanlik_Karsilastirma_' + (Z.bas != null ? DT.iso(Z.bas) : 'tarihsiz') };
  };
  UTK.xlsx = function (Z, o) {
    var bas = function (v) { return { v: v, s: 2 }; }, m = function (v) { return { v: S(v), s: 4 }; }, tar = function (g) { return g == null ? '' : { v: g, s: 1 }; }, AL = ['barkod', 'hasta', 'yontem', 'tm', 'tmIl', 'nm', 'nmIl', 'sisd', 'personel'], R = [], F = []; o = o || {};
    GRUP.forEach(function (g) { Z[g[0]].forEach(function (z) { var b = g[0] === 'fazla' ? null : z.b || z, r = g[0] === 'eksik' ? null : z.o || z; R.push([m(g[1]), r ? tar(r.gun) : '', b ? tar(b.gun) : ''].concat(AL.reduce(function (L, a) { return L.concat([m(r ? r[a] : ''), m(b ? b[a] : '')]); }, []), [m(z.f ? z.f.map(function (f) { return f.ad; }).join(', ') : g[0] === 'eksik' && o.bilgi ? o.bilgi(z) : '')])); if (z.f) z.f.forEach(function (f) { F.push([m(g[1]), tar(z.o.gun), m(z.o.hasta || z.b.hasta), m(z.o.barkod || z.b.barkod), m(f.ad), m(f.biz), m(f.bak)]); }); }); });
    return [{ name: 'Farklar', cols: [14, 12, 14, 20, 18, 44, 44], freezeRow: 1, filterRow: 1, rows: [['Sonuç', 'Tarih', 'Hasta kodu', 'Barkod', 'Alan', 'Bizim tablo', 'Bakanlık tablosu'].map(bas)].concat(F) },
      { name: 'Karşılaştırma', cols: [14, 12, 12].concat(AL.reduce(function (L, a) { var w = /^(tm|nm|personel)$/.test(a) ? 34 : 16; return L.concat([w, w]); }, []), [30]), freezeRow: 1, filterRow: 1, rows: [['Sonuç', 'Tarih (biz)', 'Tarih (Bakanlık)'].concat(AL.reduce(function (L, a) { return L.concat([UTK.ALAN[a] + ' (biz)', UTK.ALAN[a] + ' (Bakanlık)']); }, []), ['Açıklama']).map(bas)].concat(R) }];
  };

  /* ---------------- ekran ----------------
   * A: { h, num, I, bugun(), ui, planBelgeler(a, b), elle() (UTP’nin elle yazdıkları), kitapK() (merkez rehberi ya da null), sec(), oku() / yaz(v) / sil(), busy, toast, onay, ciz(), uret(biçim, model, sayfalar), isEmri(b) → { yol, yazi } | null, bosKutu, olay } */
  UTK.Ekran = function (A) {
    var h = A.h, I = A.I, ui = A.ui, E = {}, K = null, hazir = 0, onb = null;
    function al() { if (!hazir) { hazir = 1; A.oku().then(function (v) { K = v && Array.isArray(v.R) ? v : null; }, function () { K = null; }).then(function () { hazir = 2; A.ciz(); }); } return hazir === 2; }
    function hesap() {   // null: planlama kaynağı açılıyor
      var e = A.elle(), q = K.bas != null ? A.planBelgeler(DT.weekStart(K.bas) - UTK.YAKIN, K.bit + 6 + UTK.YAKIN) : { L: [] }; if (!q || !e) return null;
      return UTK.kiyasla(K.R, root.UTP.satirlar(q.L, { hepsi: true, elle: e }).R, { K: A.kitapK() });
    }
    var bilgi = function (b) { var x = A.isEmri(b); return x ? x.yazi : 'Bu bağışçının iş emri yok'; };
    var satirAlt = function (r) { return [r.yontem, [r.tm, r.tmIl ? '(' + r.tmIl + ')' : ''].filter(Boolean).join(' ') + ' → ' + ([r.nm, r.nmIl ? '(' + r.nmIl + ')' : ''].filter(Boolean).join(' ') || '–')].filter(Boolean).join(' · '); };
    function kart(g, z) {
      var r = z.o || z, b = z.b, git = '', yol = z.o || g === 'fazla' ? r.kayit != null ? '/kt/mih/kart/' + r.kayit : '' : ''; if (g === 'eksik') { var x = A.isEmri(z); if (x) yol = x.yol; git = '<div class="utkb">' + (z.cift ? '<b>Bakanlık tablosunda ikinci kez yazılmış (satır ' + z.cift + ').</b> ' : '') + h(bilgi(z)) + '</div>'; }
      return '<div class="utki ' + g + '"><div class="t"><b>' + h(r.hasta || r.barkod || '–') + '</b><span>' + h(taraf(r)) + '</span></div><div class="s">' + h([r.hasta ? r.barkod : '', r.personel && g !== 'eksik' ? 'Kurye ' + r.personel : ''].filter(Boolean).join(' · ')) + '</div><div class="s">' + h(satirAlt(r)) + '</div>' + git +
        (z.f && z.f.length ? '<table class="utkf"><thead><tr><th></th><th>Bizim tablo</th><th>Bakanlık</th></tr></thead><tbody>' + z.f.map(function (f) { return '<tr class="' + (f.agir ? 'agir' : '') + '"><th>' + f.ad + '</th><td>' + h(f.biz || 'boş') + '</td><td>' + h(f.bak || 'boş') + '</td></tr>'; }).join('') + '</tbody></table>' : '') +
        (yol || g === 'eksik' || b ? '<div class="d">' + (yol ? '<button class="btn sm" data-act="goto" data-h="' + h(yol) + '">İş emrini aç</button>' : '') + '<span>' + h(g === 'fazla' ? '' : 'Bakanlık satırı ' + (b || z).satir) + '</span></div>' : '') + '</div>';
    }
    E.html = function () {
      if (!al()) return '<div class="card pad muted">Açılıyor…</div>';
      var yukle = '<button class="btn pri" data-act="ukSec">' + I.up + (K ? 'Yeni tablo yükle' : 'Bakanlık tablosunu yükle') + '</button>';
      if (!K) return '<div class="card pad"><h2>Bakanlık taşıma tablosu</h2><div class="small muted">Bakanlıktan gelen haftalık taşıma tablosunu seçin: Excel (.xlsx, .xlsm) ya da yazısı seçilebilen PDF. Kendi taşıma tablonuzla karşılaştırılır; bizde eksik olanlar, yanlış olanlar ve Bakanlık tablosunda olmayanlar ayrı ayrı gösterilir.</div><div class="btns" style="margin-top:12px">' + yukle + '</div><div class="note">Sütunlar başlık adından bulunur: hasta kodu, barkod, yöntem, toplama merkezi, nakil merkezi, tarih. Dosya yalnız bu cihazda durur; planlamanızda hiçbir şey değişmez.</div></div>';
      var o = '<div class="card pad"><h2>Bakanlık taşıma tablosu</h2><div class="small">' + h(K.dosya) + '</div><div class="small muted">' + K.R.length + ' satır' + (K.bas != null ? ' · ' + DT.fmt(K.bas) + ' – ' + DT.fmt(K.bit) : '') + (K.zaman ? ' · ' + h(K.zaman) + ' yüklendi' : '') + '</div>' + (K.uyari.length ? '<div class="issues" style="margin-top:10px">' + K.uyari.map(h).join('<br>') + '</div>' : '') + '<div class="btns" style="margin-top:12px">' + yukle + '<button class="btn" data-act="ukSil">Kaldır</button></div></div>';
      var Z = onb = hesap(); if (!Z) return o + '<div class="card pad muted">Karşılaştırılıyor…</div>'; var sec = ui.ukG && Z[ui.ukG] && Z[ui.ukG].length ? ui.ukG : '', dz = !Z.eksik.length && !Z.fark.length && !Z.fazla.length;
      o += '<div class="tiles utkt">' + GRUP.map(function (g) { var n = Z[g[0]].length; return '<button class="tile ' + g[0] + (n ? '' : ' sifir') + (sec === g[0] ? ' on' : '') + '" data-act="ukGrup" data-v="' + g[0] + '" aria-pressed="' + (sec === g[0]) + '"><div class="n">' + n + '</div><div class="l">' + g[1] + '</div></button>'; }).join('') + '</div>' +
        (dz ? '<div class="card pad utko"><b>Eksik ya da yanlış taşıma yok</b><div class="small muted" style="margin-top:3px">' + (Z.yazim.length ? Z.yazim.length + ' taşımada yalnız ad yazımı farklı.' : 'Bakanlık tablosundaki ' + Z.ayni.length + ' taşımanın tamamı bizim tabloyla aynı.') + '</div></div>' : '') +
        '<div class="btns" style="margin-bottom:10px"><button class="btn pri" data-act="ukRapor" data-v="pdf">' + I.doc + 'PDF rapor</button><button class="btn xls" data-act="ukRapor" data-v="xlsx">' + I.down + 'Excel rapor</button></div>';
      GRUP.forEach(function (g) { var L = Z[g[0]]; if (!L.length || (sec ? sec !== g[0] : g[0] === 'ayni')) return; o += '<div class="sec-title">' + g[1] + '<span class="cnt">' + L.length + '</span></div><div class="note" style="margin:0 6px 8px">' + g[2] + '.</div><div class="utkl">' + L.map(function (z) { return kart(g[0], z); }).join('') + '</div>'; });
      return o + '<div class="note">Karşılaştırma ' + (Z.bas != null ? h(root.UTP.aralik(Z.bas, Z.bit)) + ' haftalarını kapsar. ' : '') + 'Satırlar barkodla, barkod yoksa hasta koduyla eşlenir. Boş hücre yanlış sayılmaz. Planlama değişince sonuç kendiliğinden güncellenir.' + (A.kitapK() ? '' : ' Organizasyon Talebi kitabı Kurye belgesi sayfasında yüklenirse merkez adları rehberden de eşlenir.') + '</div>';
    };
    /** dosya seçilince (app.js) */
    E.yukle = function (buf, ad) {
      A.busy(true, 'Bakanlık tablosu okunuyor…');
      return UTK.oku(buf, ad).then(function (y) { y.zaman = A.zaman(); return A.yaz(y).then(function () { K = y; hazir = 2; ui.ukG = ''; A.busy(false); A.olay('Bakanlık taşıma tablosu yüklendi', y.R.length + ' satır'); A.toast(y.R.length + ' satır okundu'); A.ciz(); return true; }); }).catch(function (e) { A.busy(false); A.hata(ad, (e && e.message) || String(e)); return false; });
    };
    E.durum = function () { return { hazir: hazir, n: K ? K.R.length : 0, Z: onb ? GRUP.reduce(function (o, g) { o[g[0]] = onb[g[0]].length; return o; }, {}) : null }; };
    E.ACT = {
      ukSec: function () { A.sec(); }, ukGrup: function (el) { ui.ukG = ui.ukG === el.dataset.v ? '' : el.dataset.v; A.ciz(); },
      ukSil: function () { A.onay('Bakanlık tablosu kaldırılsın mı?', 'Yüklediğiniz tablo bu cihazdan silinir. Planlamanız ve kendi taşıma tablonuz değişmez.', 'Kaldır', true, function () { A.sil().then(function () { K = null; onb = null; A.toast('Bakanlık tablosu kaldırıldı'); A.ciz(); }); }); },
      ukRapor: function (el) { if (!K) return; var Z = hesap(); if (!Z) { A.toast('Karşılaştırma hazırlanıyor'); return; } A.uret(el.dataset.v, UTK.pdfModel(K, Z, { bilgi: bilgi, zaman: DT.fmt(A.bugun()) }), UTK.xlsx(Z, { bilgi: bilgi })); }
    };
    return E;
  };

  root.UTK = UTK;
  if (typeof module !== 'undefined' && module.exports) module.exports = UTK;
})(typeof window !== 'undefined' ? window : globalThis);
