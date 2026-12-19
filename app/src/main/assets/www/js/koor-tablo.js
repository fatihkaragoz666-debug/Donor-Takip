/* Donör Takip – Koordinasyon kayıt tabloları (KT).
 * Koordinasyon Birimi'nin üç Türkiye tablosu bölgedeki işleyiş gibi kayıt kayıt işlenir:
 *   es   · Eşleşme tablosu            (ANA TABLO sayfası)
 *   mih  · Mihmandarlık – Ürün Taşıma (URUN_TASIMA sayfası)
 *   mali · Mali İşler Takip           (GİDER sayfası)
 * Sayfanın bütün sütunları dosyadaki adlarıyla okunur (sütun sütun, sözlük kodlu: 42 bin satır belleği yormaz), kayıtlar listelenir,
 * aranır, düzenlenir, yeni kayıt eklenir; değişiklikler özgün dosyaya geri yazılır (XLSXT.tabloYaz).
 * Bu tablo ad soyad, hasta kodu ve not içerir: yalnız bu cihazda durur, Türkiye verisine (GM, paylaşılan özet) girmez.
 * Türkiye istatistikleri düzenlenmiş tablodan yeniden üretilir (KT.gmVeri): tablo, GM okuyucusuna bir çalışma kitabı gibi verilir.
 */
(function (root) {
  'use strict';
  var DT = root.DT, KT = {};
  var S = function (v) { return v == null ? '' : String(v); };
  var fold = function (s) { return DT.fold(S(s)); };
  var bk = function (s) { return fold(s).replace(/\s+/g, ' ').trim(); };
  var isNum = function (v) { return typeof v === 'number' && isFinite(v); };
  var bosMu = function (v) { return v == null || v === '' || (typeof v === 'string' && v.trim() === ''); };
  var esit = function (a, b) { return bk(a) === bk(b); };

  KT.SURUM = 1;
  KT.TURLER = ['es', 'mih', 'mali'];

  /* ---------------- tablo tanımları ----------------
   * a: programın tanıdığı alanlar → dosyadaki sütun başlığı (^ ile başlayan: başlığın başı). Sütun dosyada yoksa o alan yok sayılır.
   * bolum: kayıt kartındaki bölümler; her bölüm verilen başlıklı sütundan başlar, sütunlar dosyadaki sırasıyla gelir. */
  KT.TANIM = {
    es: {
      ad: 'Eşleşme tablosu', kisa: 'Eşleşme', sayfa: ['ANA TABLO'], isaret: ['Bağışçı Unit No', 'Talep Tarihi', 'Durum Nedenleri', 'Bağışta Bulunulan KHBM'],
      a: { no: 'Kayıt No', unit: 'Bağışçı Unit No', cins: 'Cinsiyet', il: 'Bağışta Bulunulan il', bolge: 'Bağışta Bulunulan KHBM', devir: 'Devir Durumu', dbolge: 'Devir Yapılan KHBM', devirT: 'Devir Tarihi',
        hasta: 'Hasta Kodu', hturu: 'Hasta Türü', talep: 'Talep Tarihi', ndurum: '^Konfirmasyon Numunesi Durum', nalim: '^Konfirmasyon Numunesi Alım Tarih', nteslim: '^Konfirmasyon Numunesi Teslim Tarih',
        durum: 'Durum Nedenleri', dtarih: '^Durum Tarih', neden: '^Vazgeçme / Sistem İnaktivasyon Neden', red: '^Vazgeçme / Sistem İnaktivasyon Durum', not: 'Notlar', son: 'Son Durum' },
      dolu: ['unit', 'talep', 'bolge'], zorunlu: ['unit', 'bolge', 'talep'], tarih: 'talep', sira: 'no', ara: ['unit', 'hasta', 'il', 'bolge', 'dbolge', 'durum', 'neden', 'not'], uzun: ['not'],
      bolum: [['Bağışçı', 'Kayıt No'], ['Devir', 'Devir Durumu'], ['Hasta ve talep', 'Hasta Kodu'], ['Konfirmasyon numunesi', '^Konfirmasyon Numunesi Durum'], ['Durum', 'Durum Nedenleri'], ['Excel’in hesapladıkları', 'Talep Yılı']],
      kat: [['acik', 'Açık (durum girilmemiş)'], ['nakil', 'Nakil'], ['hazir', 'Rezerve / Serbest'], ['vaz', 'Vazgeçme / İptal'], ['inak', 'İnaktivasyon'], ['diger', 'Diğer']]
    },
    mih: {
      ad: 'Mihmandarlık – Ürün Taşıma', kisa: 'Mihmandarlık', sayfa: ['URUN_TASIMA', 'ÜRÜN TAŞIMA'], isaret: ['T00 BARKOD', 'SÜRECİ TAKİP EDEN KHBM', 'TOPLAMA DURUMU', 'TALEBİN GELDİĞİ TARİH'],
      a: { no: 'SIRA NO', barkod: 'T00 BARKOD', surec: 'AYNI BAĞIŞÇI SÜREÇ SIRASI', ad: 'BAĞIŞÇI ADI SOYADI', hasta: 'HASTA KODU', yurt: 'YURT İÇİ/DIŞI', yontem: 'YÖNTEM', talep: 'TALEBİN GELDİĞİ TARİH', cesit: 'TALEP ÇEŞİDİ',
        bolge: 'SÜRECİ TAKİP EDEN KHBM', tm: 'TOPLAMA (AFEREZ) MERKEZİ', sk: 'SK TARİHİ', skg: 'SK GİDİLDİ Mİ?', rsk: 'REVİZE SK TARİHİ', sonsk: 'SON SK TARİHİ', vazT: 'BAĞIŞÇI VAZGEÇME TARİHİ',
        sds: 'SAĞLIK DEĞERLENDİRME SONUCU', gcsf: 'GCSF BAŞLAMA TARİHİ', top: 'ÜRÜN TOPLAMA TARİHİ', tie: 'ÜRÜN TOPLAMA ERTELEME/İPTAL', rtop: 'REVİZE ÜRÜN TOPLAMA TARİHİ', rtie: 'REVİZE ÜRÜN TOPLAMA ERTELEME/İPTAL',
        tasPlan: 'ÜRÜN TAŞIMA PLANI YAPILDI', tast: 'ÜRÜN TAŞIMA TARİHİ', kurye: '1. KURYE', nm: 'TESLİM NAKİL MERKEZİ', toplandi: 'TOPLAMA DURUMU', teslimT: 'TESLİM TARİHİ', teslim: 'TESLİM DURUMU', not: 'NOTLAR' },
      dolu: ['barkod', 'ad', 'bolge', 'talep'], zorunlu: ['barkod', 'bolge', 'talep'], tarih: 'talep', sira: 'no', ara: ['barkod', 'ad', 'hasta', 'bolge', 'tm', 'nm', 'kurye', 'not'], uzun: ['not'],
      bolum: [['Bağışçı ve talep', 'SIRA NO'], ['Sağlık kontrolü', 'SK TARİHİ'], ['Numune ve G-CSF', 'IDM TEKRARI'], ['Ürün toplama', 'ÜRÜN TOPLAMA TARİHİ'], ['Ürün taşıma', 'ÜRÜN TAŞIMA PLANI YAPILDI'], ['Notlar', 'NOTLAR']],
      kat: [['surec', 'Süreçte'], ['toplandi', 'Toplandı'], ['teslim', 'Teslim edildi'], ['olumsuz', 'İptal / red / vazgeçme']]
    },
    mali: {
      ad: 'Mali İşler Takip', kisa: 'Mali İşler', sayfa: ['GİDER'], isaret: ['BÖLGE', 'FONKSİYON', 'HARCAMA KALEMİ', 'TUTAR'],
      a: { no: 'SIRA NO', bolge: 'BÖLGE', fonk: 'FONKSİYON', kalem: 'HARCAMA KALEMİ', kisi: 'KİŞİ', isim: 'BAĞIŞÇI İSMİ', ref: 'REFAKATÇİ DURUMU', gun: 'KONAKLAMA GÜN SAYISI', not: 'NOT', tutar: 'TUTAR', tarih: 'TARİH', ay: 'AY' },
      dolu: ['bolge', 'kalem', 'tutar', 'tarih', 'isim'], zorunlu: ['bolge', 'fonk', 'kalem', 'tutar', 'tarih'], tarih: 'tarih', sira: 'no', ara: ['bolge', 'fonk', 'kalem', 'kisi', 'isim', 'not'], uzun: [],
      bolum: [['Gider', 'SIRA NO']],
      kat: [['bagisci', 'Bağışçı gideri'], ['personel', 'Personel ve hizmet']]
    }
  };

  /* ---------------- okuma ---------------- */
  function sayfaBul(N, adlar) { for (var j = 0; j < adlar.length; j++) for (var i = 0; i < N.length; i++) if (bk(N[i]) === bk(adlar[j])) return N[i]; return null; }
  function baslikUyar(h, ad) { var k = bk(ad.replace(/^\^/, '')), g = bk(h); return ad.charAt(0) === '^' ? g.indexOf(k) === 0 : g === k; }
  /** alan adı → sütun (0'dan); yoksa -1 */
  function sutunlar(T) {
    var tn = KT.TANIM[T.tur], C = {};
    Object.keys(tn.a).forEach(function (a) { C[a] = -1; for (var c = 0; c < T.nc; c++) if (T.H[c] && baslikUyar(T.H[c], tn.a[a])) { C[a] = c; break; } });
    return C;
  }
  function hazirla(T) {
    Object.defineProperty(T, '_', { value: { C: sutunlar(T), m: [], f: [], v: 0, on: {} }, enumerable: false, writable: true });
    return T;
  }
  KT.C = function (T, a) { return T._.C[a] == null ? -1 : T._.C[a]; };

  /** Çalışma kitabından tabloyu okur. wb: XLSXIO.openWorkbook sonucu · Promise<T> */
  KT.oku = function (wb, tur, o) {
    o = o || {};
    var tn = KT.TANIM[tur];
    if (!tn) return Promise.reject(new Error('Bilinmeyen tablo türü'));
    var sayfa = sayfaBul(wb.sheetNames, tn.sayfa);
    if (!sayfa) return Promise.reject(new Error(tn.sayfa[0] + ' sayfası yok'));
    var bas = 0, H = [];
    return wb.eachRow(sayfa, { maxRow: 12, maxCol: 200 }, function (r, c) {
      var say = 0; Object.keys(c).forEach(function (k) { if (tn.isaret.some(function (a) { return typeof c[k] === 'string' && baslikUyar(c[k], a); })) say++; });
      if (say >= 2) { bas = r; Object.keys(c).forEach(function (k) { H[+k - 1] = S(c[k]).replace(/\s+/g, ' ').trim(); }); return false; }
    }).then(function () {
      if (!bas) throw new Error(sayfa + ' sayfasında başlık satırı bulunamadı (' + tn.isaret.slice(0, 3).join(', ') + ')');
      var nc = H.length, T = { surum: KT.SURUM, tur: tur, dosya: S(o.dosya), zaman: o.zaman || Date.now(), sayfa: sayfa, bas: bas, nc: nc, H: [], tip: [], fm: [], n: 0, n0: 0, sat: [], k: [], d: [], sonSatir: bas, deg: {} };
      var M = [], sayi = [], yazi = [], tarihA = [], fmSay = [], c;
      for (c = 0; c < nc; c++) { T.H.push(H[c] || ''); T.k.push([]); T.d.push([]); M.push(new Map()); sayi.push(0); yazi.push(0); tarihA.push(0); fmSay.push(0); }
      hazirla(T);
      var dolu = tn.dolu.map(function (a) { return KT.C(T, a); }).filter(function (x) { return x >= 0; });
      return wb.eachRow(sayfa, { minRow: bas + 1, maxCol: nc, f: true }, function (r, hc, fm) {
        var var_ = false, j;
        for (j = 0; j < dolu.length; j++) { var dv = hc[dolu[j] + 1]; if (dv != null && dv !== '' && !(fm && fm[dolu[j] + 1])) { var_ = true; break; } }
        if (!var_) return;   // boş şablon satırı (yalnız formül)
        for (var q = 0; q < nc; q++) {
          var v = hc[q + 1], kod = -1;
          if (v !== undefined && v !== null && v !== '') {
            if (typeof v === 'boolean') v = v ? 'DOĞRU' : 'YANLIŞ';
            kod = M[q].get(v);
            if (kod === undefined) { kod = T.d[q].length; T.d[q].push(v); M[q].set(v, kod); }
            if (typeof v === 'number') { sayi[q]++; if (v > 20000 && v < 80000) tarihA[q]++; } else yazi[q]++;
          }
          T.k[q].push(kod);
        }
        if (fm) for (var fk in fm) fmSay[+fk - 1]++;
        T.sat.push(r); T.n++;
      }).then(function () {
        if (!T.n) throw new Error(sayfa + ' sayfasında kayıt bulunamadı');
        for (c = 0; c < nc; c++) {
          var top = sayi[c] + yazi[c], tAd = bk(T.H[c]).indexOf('tarih') >= 0;
          T.tip.push(tAd && (!top || tarihA[c] >= top * 0.5) ? 'tarih' : top && sayi[c] >= top * 0.8 ? 'sayi' : 'metin');
          T.fm.push(fmSay[c] > T.n / 2 ? 1 : 0);
        }
        T.n0 = T.n; T.sonSatir = T.sat[T.n - 1];
        T._.m = M;
        return T;
      });
    });
  };

  /* ---------------- saklama ---------------- */
  /** IndexedDB'ye yazılacak temel tablo (dosyadaki hâli) · yalnız alınınca ve Excel'e yazılınca çağrılır */
  KT.disa = function (T) { return { surum: T.surum, tur: T.tur, dosya: T.dosya, zaman: T.zaman, sayfa: T.sayfa, bas: T.bas, nc: T.nc, H: T.H, tip: T.tip, fm: T.fm, n: T.n0, n0: T.n0, sat: T.sat.slice(0, T.n0), k: T.k, d: T.d, sonSatir: T.sonSatir, yazildi: T.yazildi || 0 }; };
  KT.dogrula = function (b) { return !!b && b.surum === KT.SURUM && !!KT.TANIM[b.tur] && Array.isArray(b.k) && Array.isArray(b.d) && b.k.length === b.nc && typeof b.n0 === 'number'; };
  /** uygulamada yapılan, Excel'e yazılmamış değişiklikler: { deg: { kayıt: { sütun: [eski, yeni] } }, yeni: [ { sütun: değer } ] } */
  KT.delta = function (T) {
    var yeni = [];
    for (var i = T.n0; i < T.n; i++) { var o = {}; for (var c = 0; c < T.nc; c++) { var v = KT.al(T, i, c); if (v != null && !T.fm[c]) o[c] = v; } yeni.push(o); }
    return { surum: KT.SURUM, tur: T.tur, zaman: Date.now(), deg: T.deg, yeni: yeni };
  };
  /** saklanan temel tablo + değişiklikler → çalışılan tablo */
  KT.yukle = function (b, delta) {
    if (!KT.dogrula(b)) return null;
    var T = b; T.n = T.n0; T.deg = {};
    hazirla(T);
    if (delta && delta.tur === T.tur) {
      Object.keys(delta.deg || {}).forEach(function (i) {
        if (+i >= T.n0) return;
        Object.keys(delta.deg[i]).forEach(function (c) { if (+c < T.nc) yazHucre(T, +i, +c, delta.deg[i][c][1], true); });
      });
      (delta.yeni || []).forEach(function (o) { var i = satirEkle(T); Object.keys(o).forEach(function (c) { if (+c < T.nc) yazHucre(T, i, +c, o[c], false); }); });
      KT.degisenler(T).forEach(function (i) { turet(T, i); });
    }
    return T;
  };

  /* ---------------- hücre erişimi ---------------- */
  KT.al = function (T, i, c) { if (c < 0) return null; var k = T.k[c][i]; return k == null || k < 0 ? null : T.d[c][k]; };
  KT.alan = function (T, i, a) { return KT.al(T, i, KT.C(T, a)); };
  function harita(T, c) {
    var m = T._.m[c];
    if (!m) { m = T._.m[c] = new Map(); T.d[c].forEach(function (x, j) { m.set(x, j); }); }
    return m;
  }
  function kod(T, c, v) {
    var m = harita(T, c), k = m.get(v);
    if (k === undefined) { k = T.d[c].length; T.d[c].push(v); m.set(v, k); T._.f[c] = null; }
    return k;
  }
  var ayni = function (a, b) { return (a == null ? null : a) === (b == null ? null : b) || (typeof a === 'string' && typeof b === 'string' && a.trim() === b.trim()); };
  // izle: dosyadan gelen kayıtta eski değer saklanır (Excel'e yalnız değişen hücreler yazılır; eski değerine dönen hücre değişmemiş sayılır)
  function yazHucre(T, i, c, v, izle) {
    if (bosMu(v)) v = null; else if (typeof v === 'string') v = v.trim();
    var eski = KT.al(T, i, c);
    if (ayni(eski, v)) return false;
    if (izle && i < T.n0) {
      var d = T.deg[i] || (T.deg[i] = {});
      if (d[c]) { if (ayni(d[c][0], v)) { delete d[c]; if (!Object.keys(d).length) delete T.deg[i]; } else d[c][1] = v; }
      else d[c] = [eski, v];
    }
    T.k[c][i] = v == null ? -1 : kod(T, c, v);
    T._.v++; T._.on = {};
    return true;
  }
  function satirEkle(T) { for (var c = 0; c < T.nc; c++) T.k[c].push(-1); T.sat.push(null); T._.v++; T._.on = {}; return T.n++; }
  /** kaydın Excel'deki satırı (uygulamada eklenen kayıt: son veri satırından sonra, eklenme sırasıyla) */
  KT.satir = function (T, i) { return i < T.n0 ? T.sat[i] : T.sonSatir + 1 + (i - T.n0); };
  KT.yeniMi = function (T, i) { return i >= T.n0; };
  KT.degistiMi = function (T, i) { return i >= T.n0 || !!T.deg[i]; };
  KT.degisenler = function (T) { var L = Object.keys(T.deg).map(Number); for (var i = T.n0; i < T.n; i++) L.push(i); return L; };
  KT.degisimSay = function (T) { return { deg: Object.keys(T.deg).length, yeni: T.n - T.n0 }; };
  KT.hesapMi = function (T, c) { return T.fm[c] === 1; };

  /* ---------------- alan bilgisi (kayıt kartı) ---------------- */
  var SEC_EN = 40, ONER_EN = 400;
  /** kartın bölümleri: [ { ad, alan: [ { c, ad, tip, hesap, uzun, sec, oner } ] } ] */
  KT.alanlar = function (T) {
    if (T._.on.alanlar) return T._.on.alanlar;
    var tn = KT.TANIM[T.tur], out = [], cur = null, uzun = {}, serbest = {};
    tn.uzun.forEach(function (a) { if (KT.C(T, a) >= 0) uzun[KT.C(T, a)] = 1; });
    ['unit', 'barkod', 'ad', 'hasta', 'isim', 'no'].forEach(function (a) { if (KT.C(T, a) >= 0) serbest[KT.C(T, a)] = 1; });
    for (var c = 0; c < T.nc; c++) {
      if (!T.H[c]) continue;
      var b = null;
      tn.bolum.forEach(function (z) { if (baslikUyar(T.H[c], z[1])) b = z[0]; });
      if (b || !cur) { cur = { ad: b || tn.bolum[0][0], alan: [] }; out.push(cur); }
      var al = { c: c, ad: T.H[c], tip: T.tip[c], hesap: KT.hesapMi(T, c), uzun: !!uzun[c], sec: null, oner: null };
      if (al.tip === 'metin' && !al.hesap && !al.uzun && !serbest[c]) {
        var L = T.d[c].filter(function (x) { return typeof x === 'string'; });
        if (L.length && L.length <= ONER_EN) { L = L.slice().sort(function (x, y) { return x.localeCompare(y, 'tr'); }); if (L.length <= SEC_EN) al.sec = L; else al.oner = L; }
      }
      cur.alan.push(al);
    }
    return (T._.on.alanlar = out);
  };
  /** formdan gelen yazıyı sütunun türüne çevirir: tarih → Excel gün numarası, sayı → sayı; çevrilemeyen yazı olarak kalır */
  KT.cevir = function (T, c, s) {
    s = S(s).trim();
    if (!s) return null;
    if (T.tip[c] === 'tarih') {
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s) || null, m2 = /^(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})$/.exec(s);
      if (m) return DT.serial(+m[1], +m[2], +m[3]);
      if (m2) return DT.serial(+m2[3], +m2[2], +m2[1]);
      return s;
    }
    if (T.tip[c] === 'sayi') {
      var t = s.replace(/\s|₺|TL/gi, '');
      if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); else t = t.replace(',', '.');
      return /^-?\d+(\.\d+)?$/.test(t) ? +t : s;
    }
    return s;
  };
  KT.goster = function (T, c, v) {
    if (v == null) return '';
    if (typeof v === 'number') return T.tip[c] === 'tarih' && v > 20000 && v < 80000 ? DT.fmt(Math.floor(v)) : (Math.round(v * 100) / 100).toLocaleString('tr-TR');
    return S(v);
  };

  /* ---------------- durum ---------------- */
  var ES_SON = { sonucYok: 'DTL Teslim Edildi – Sonuç Girilmemiş', bekT: 'Numune Alındı – Teslim Bekleniyor', bekN: 'Numune Bekleniyor', alinmadi: 'Numune Alınmadı – Durum Girilmemiş', yok: 'Durum Girilmemiş' };
  function esDurum(T, i) {
    var d = S(KT.alan(T, i, 'durum')).trim(), f = fold(d);
    if (d) {
      if (f === fold('Nakil')) return [d, 'p-top', 'nakil'];
      if (f === fold('Rezerve') || f === fold('Serbest')) return [d, 'p-pri', 'hazir'];
      if (f.indexOf('vazge') >= 0 || f.indexOf('iptal') >= 0) return [d, 'p-red', 'vaz'];
      if (f.indexOf('inaktiv') >= 0) return [d, 'p-grey', 'inak'];
      return [d, 'p-grey', 'diger'];
    }
    var n = fold(KT.alan(T, i, 'ndurum'));
    if (KT.alan(T, i, 'nteslim') != null) return [ES_SON.sonucYok, 'p-asi', 'acik'];
    if (n === fold('Alındı')) return [ES_SON.bekT, 'p-asi', 'acik'];
    if (n === fold('Bekliyor')) return [ES_SON.bekN, 'p-sk', 'acik'];
    if (n === fold('Alınmadı')) return [ES_SON.alinmadi, 'p-or', 'acik'];
    return [ES_SON.yok, 'p-or', 'acik'];
  }
  var ieKod = function (v) { var e = fold(v).trim(); return !e ? 0 : e.indexOf('iptal') === 0 ? 1 : e.indexOf('ertele') === 0 ? 2 : e.indexOf('vazge') >= 0 ? 3 : e.indexOf('öne') === 0 ? 4 : 5; };
  /** toplaması hâlâ planlı olan sürecin tarihi (Türkiye istatistikleriyle aynı kural); değilse null */
  KT.mihPlan = function (T, i) {
    if (!bosMu(KT.alan(T, i, 'toplandi'))) return null;
    var rt = KT.alan(T, i, 'rtop'), t = KT.alan(T, i, 'top');
    if (isNum(rt)) return ieKod(KT.alan(T, i, 'rtie')) ? null : rt;
    return isNum(t) && !ieKod(KT.alan(T, i, 'tie')) ? t : null;
  };
  function mihErtelendi(T, i) {
    if (!bosMu(KT.alan(T, i, 'toplandi'))) return false;
    return isNum(KT.alan(T, i, 'rtop')) ? ieKod(KT.alan(T, i, 'rtie')) === 2 : ieKod(KT.alan(T, i, 'tie')) === 2;
  }
  function mihDurum(T, i, today) {
    if (!bosMu(KT.alan(T, i, 'teslim'))) return ['Teslim edildi', 'p-top', 'teslim'];
    if (!bosMu(KT.alan(T, i, 'toplandi'))) return ['Toplandı', 'p-top', 'toplandi'];
    var sds = S(KT.alan(T, i, 'sds')).trim(), sf = fold(sds);
    if (sds && sf !== 'uygun' && sf.indexOf('ertele') < 0) return [basHarf(sds), 'p-red', 'olumsuz'];
    if (KT.alan(T, i, 'vazT') != null) return ['Bağışçı vazgeçti', 'p-red', 'olumsuz'];
    var gecerliIe = isNum(KT.alan(T, i, 'rtop')) ? ieKod(KT.alan(T, i, 'rtie')) : ieKod(KT.alan(T, i, 'tie'));
    if (gecerliIe === 1) return ['Toplama iptal', 'p-grey', 'olumsuz'];
    if (mihErtelendi(T, i)) return ['Toplama ertelendi', 'p-or', 'surec'];
    var p = KT.mihPlan(T, i);
    if (p != null) return p >= today ? ['Toplama planlı', 'p-pri', 'surec'] : ['Toplama tarihi geçti', 'p-asi', 'surec'];
    if (fold(KT.alan(T, i, 'skg')).indexOf('bekl') === 0) return ['Sağlık kontrolü bekliyor', 'p-sk', 'surec'];
    return ['Süreçte', 'p-grey', 'surec'];
  }
  function maliDurum(T, i) {
    var k = fold(KT.alan(T, i, 'kisi')), f = S(KT.alan(T, i, 'fonk')).trim();
    return [f ? basHarf(f) : 'Fonksiyon yok', fold(f).indexOf('kazan') >= 0 ? 'p-pri' : fold(f).indexOf('mihman') >= 0 ? 'p-top' : 'p-mk', /ba[gğ][iı][sş][cç][iı]/.test(k) ? 'bagisci' : 'personel'];
  }
  function basHarf(s) { return S(s).toLocaleLowerCase('tr-TR').replace(/(^|[\s\/(–-])(\S)/g, function (a, b, c) { return b + c.toLocaleUpperCase('tr-TR'); }); }
  KT.basHarf = basHarf;
  /** [ad, pill sınıfı, kategori] */
  KT.durum = function (T, i, today) { return T.tur === 'es' ? esDurum(T, i) : T.tur === 'mih' ? mihDurum(T, i, today) : maliDurum(T, i); };
  var tarihYaz = function (v) { return isNum(v) ? DT.fmt(Math.floor(v)) : S(v); };
  /** listede bir kayıt: { ad, alt, durum, rozet: [[yazı, sınıf]], tutar } */
  KT.ozet = function (T, i, today) {
    var a = function (k) { return KT.alan(T, i, k); }, st = function (k) { return S(a(k)).trim(); }, R = [], d = KT.durum(T, i, today);
    if (T.tur === 'es') {
      if (st('ndurum')) R.push(['Numune: ' + st('ndurum') + (isNum(a('nalim')) ? ' ' + tarihYaz(a('nalim')) : ''), esit(a('ndurum'), 'Alındı') ? 'p-top' : esit(a('ndurum'), 'Bekliyor') ? 'p-sk' : 'p-grey']);
      if (a('nteslim') != null) R.push(['DTL teslim ' + tarihYaz(a('nteslim')), 'p-pri']);
      if (esit(a('devir'), 'Devir') && st('dbolge')) R.push(['Devir: ' + st('dbolge'), 'p-or']);
      if (st('hturu')) R.push([st('hturu'), 'p-grey']);
      return { ad: st('unit') || '(unit no yok)', alt: [st('bolge'), a('talep') != null ? 'Talep ' + tarihYaz(a('talep')) : '', st('hasta') ? 'Hasta ' + st('hasta') : ''].filter(Boolean).join(' · '), durum: d, rozet: R, not: st('not') };
    }
    if (T.tur === 'mih') {
      var sk = a('sonsk') != null ? a('sonsk') : a('rsk') != null ? a('rsk') : a('sk'), top = isNum(a('rtop')) ? a('rtop') : a('top');
      if (sk != null) R.push(['SK ' + tarihYaz(sk), 'p-sk']);
      if (top != null) R.push(['Toplama ' + tarihYaz(top), 'p-top']);
      if (a('tast') != null) R.push(['Taşıma ' + tarihYaz(a('tast')), 'p-tas']);
      if (st('yontem')) R.push([basHarf(st('yontem')), 'p-grey']);
      if (fold(st('yurt')).indexOf('dış') >= 0 || fold(st('yurt')).indexOf('dis') >= 0) R.push(['Yurt dışı', 'p-mk']);
      return { ad: st('ad') || st('barkod') || '(adsız)', alt: [st('barkod'), st('bolge'), a('talep') != null ? 'Talep ' + tarihYaz(a('talep')) : ''].filter(Boolean).join(' · '), durum: d, rozet: R, not: st('not') };
    }
    var isim = st('isim');
    if (st('kisi')) R.push([basHarf(st('kisi')) + (isim && fold(isim) !== fold(st('kisi')) ? ': ' + isim : ''), 'p-grey']);
    if (esit(a('ref'), 'VAR')) R.push(['Refakatçi var', 'p-or']);
    if (isNum(a('gun')) && a('gun') > 0) R.push([a('gun') + ' gün konaklama', 'p-grey']);
    return { ad: st('kalem') || '(harcama kalemi yok)', alt: [st('bolge'), a('tarih') != null ? tarihYaz(a('tarih')) : 'tarih yok'].filter(Boolean).join(' · '), durum: d, rozet: R, not: st('not'), tutar: isNum(a('tutar')) ? a('tutar') : null };
  };

  /* ---------------- liste, süzgeç, arama ---------------- */
  function bolgeKodlari(T) {   // sözlük kodu → 18 bölgedeki sıra (GM.bolgeIdx)
    if (T._.on.bolge) return T._.on.bolge;
    var c = KT.C(T, 'bolge'), G = root.GM;
    return (T._.on.bolge = c < 0 || !G ? [] : T.d[c].map(function (v) { return G.bolgeIdx(v); }));
  }
  /** kaydın bölgesi: 0–17 bölge kan merkezi, 18 Kan Hizmetleri (GM), 19 diğer / tanınmayan · -1 yazılmamış */
  KT.bolge = function (T, i) { var c = KT.C(T, 'bolge'); if (c < 0) return -1; var k = T.k[c][i]; return k < 0 ? -1 : bolgeKodlari(T)[k]; };
  KT.yillar = function (T) {
    if (T._.on.yillar) return T._.on.yillar;
    var c = KT.C(T, KT.TANIM[T.tur].tarih), Y = {};
    if (c >= 0) T.d[c].forEach(function (v) { if (isNum(v) && v > 20000 && v < 80000) Y[DT.year(Math.floor(v))] = 1; });
    return (T._.on.yillar = Object.keys(Y).map(Number).sort(function (a, b) { return b - a; }));
  };
  /** süzülmüş, sıralı kayıt numaraları (yeni tarih üstte; uygulamada eklenenler en üstte) · s: { ara, bolge, yil, kat, degisen } */
  KT.liste = function (T, s, today) {
    s = s || {};
    var tn = KT.TANIM[T.tur], tc = KT.C(T, tn.tarih), out = [], i, c;
    var terms = fold(S(s.ara).trim()).split(/\s+/).filter(Boolean), isaret = null, AC = tn.ara.map(function (a) { return KT.C(T, a); }).filter(function (x) { return x >= 0; });
    if (terms.length) {
      isaret = terms.map(function (t) {
        return AC.map(function (cc) {
          var F = T._.f[cc] || (T._.f[cc] = T.d[cc].map(function (v) { return fold(v); })), hit = new Uint8Array(F.length);
          for (var j = 0; j < F.length; j++) if (F[j].indexOf(t) >= 0) hit[j] = 1;
          return hit;
        });
      });
    }
    var bolge = s.bolge == null || s.bolge === '' ? null : +s.bolge, yil = s.yil ? +s.yil : null, kat = s.kat || '';
    for (i = 0; i < T.n; i++) {
      if (s.degisen && !KT.degistiMi(T, i)) continue;
      if (bolge != null && KT.bolge(T, i) !== bolge) continue;
      if (yil != null) { var tv = KT.al(T, i, tc); if (!(isNum(tv) && DT.year(Math.floor(tv)) === yil)) continue; }
      if (isaret) {
        var hep = true;
        for (var q = 0; q < isaret.length && hep; q++) { var bir = false; for (c = 0; c < AC.length; c++) { var kk = T.k[AC[c]][i]; if (kk >= 0 && isaret[q][c][kk]) { bir = true; break; } } hep = bir; }
        if (!hep) continue;
      }
      if (kat && KT.durum(T, i, today)[2] !== kat) continue;
      out.push(i);
    }
    var tk = tc >= 0 ? T.k[tc] : null, td = tc >= 0 ? T.d[tc] : null, n0 = T.n0;
    var tarihi = function (x) { if (!tk) return -1; var k2 = tk[x]; return k2 >= 0 && typeof td[k2] === 'number' ? td[k2] : -1; };
    out.sort(function (a, b) { return (b >= n0) - (a >= n0) || tarihi(b) - tarihi(a) || b - a; });
    return out;
  };

  /* ---------------- takip ---------------- */
  /** izlenecek işler: [ { k, ad, acik, cls, L: [ [kayıt, ek yazı] ] } ] · bolge: yalnız o bölge (boşsa hepsi) */
  KT.takip = function (T, today, bolge) {
    var G = [], i, b = bolge == null || bolge === '' ? null : +bolge, gun = function (t) { return today - Math.floor(t); };
    var grup = function (k, ad, acik, cls) { var g = { k: k, ad: ad, acik: acik, cls: cls, L: [] }; G.push(g); return g; };
    var sirala = function (g, artan) { g.L.sort(function (x, y) { return artan ? x[2] - y[2] : y[2] - x[2]; }); };
    if (T.tur === 'es') {
      var gN = grup('bekN', 'Numune bekleyen', 'Numune durumu “Bekliyor”, durumu girilmemiş · en eski talep üstte', 'p-sk'),
        gT = grup('bekT', 'Numunesi alınmış, DTL teslimi bekleyen', 'Numune alındı, teslim tarihi yok · en eski alım üstte', 'p-asi'),
        gS = grup('sonucYok', 'DTL teslim edilmiş, sonucu girilmemiş', 'Teslim tarihi var, Durum Nedenleri boş · en eski teslim üstte', 'p-or');
      for (i = 0; i < T.n; i++) {
        if (b != null && KT.bolge(T, i) !== b) continue;
        if (!bosMu(KT.alan(T, i, 'durum'))) continue;
        var nt = KT.alan(T, i, 'nteslim'), nd = fold(KT.alan(T, i, 'ndurum')), ta = KT.alan(T, i, 'talep'), na = KT.alan(T, i, 'nalim');
        if (nt != null) gS.L.push([i, isNum(nt) ? gun(nt) + ' gündür sonuç bekliyor' : '', isNum(nt) ? nt : 0]);
        else if (nd === fold('Alındı')) gT.L.push([i, isNum(na) ? 'Alımdan beri ' + gun(na) + ' gün' : 'alım tarihi yok', isNum(na) ? na : 0]);
        else if (nd === fold('Bekliyor')) gN.L.push([i, isNum(ta) ? 'Talepten beri ' + gun(ta) + ' gün' : 'talep tarihi yok', isNum(ta) ? ta : 0]);
      }
      G.forEach(function (g) { sirala(g, true); });
    } else if (T.tur === 'mih') {
      var gY = grup('plan30', 'Önümüzdeki 30 gün: planlı toplama', 'Toplanmamış, tarihi geçerli süreçler · en yakın üstte', 'p-pri'),
        gG = grup('gecmis', 'Toplama tarihi geçmiş, sonucu girilmemiş', 'Toplama Durumu boş, iptal ya da erteleme işlenmemiş', 'p-red'),
        gE = grup('ertelendi', 'Toplama ertelenmiş, yeni tarih girilmemiş', 'Erteleme işlenmiş, revize tarih yok', 'p-or'),
        gK = grup('skBek', 'Sağlık kontrolü bekleyen', 'SK gidildi mi: Bekliyor', 'p-sk');
      for (i = 0; i < T.n; i++) {
        if (b != null && KT.bolge(T, i) !== b) continue;
        if (!bosMu(KT.alan(T, i, 'toplandi'))) continue;
        var p = KT.mihPlan(T, i);
        if (p != null) { if (p >= today && p <= today + 30) gY.L.push([i, p === today ? 'bugün' : (p - today) + ' gün sonra', p]); else if (p < today) gG.L.push([i, gun(p) + ' gün geçti', p]); }
        else if (mihErtelendi(T, i)) gE.L.push([i, '', KT.alan(T, i, 'rtop') || KT.alan(T, i, 'top') || 0]);
        var sk = KT.alan(T, i, 'sonsk') != null ? KT.alan(T, i, 'sonsk') : KT.alan(T, i, 'sk');
        if (fold(KT.alan(T, i, 'skg')).indexOf('bekl') === 0 && bosMu(KT.alan(T, i, 'sds'))) gK.L.push([i, isNum(sk) ? 'SK ' + DT.fmt(Math.floor(sk)) : '', isNum(sk) ? sk : 0]);
      }
      sirala(gY, true); sirala(gG, false); sirala(gE, false); sirala(gK, true);
    } else {
      var gZ = grup('tarihsiz', 'Tarihi ya da tutarı eksik gider satırı', 'Bu satırlar Türkiye istatistiklerine girmez', 'p-red'),
        gA = grup('son30', 'Son 30 günün giderleri', 'En yeni üstte', 'p-pri');
      for (i = 0; i < T.n; i++) {
        if (b != null && KT.bolge(T, i) !== b) continue;
        var tt = KT.alan(T, i, 'tarih'), tu = KT.alan(T, i, 'tutar');
        if (!isNum(tt) || !isNum(tu)) gZ.L.push([i, !isNum(tt) ? 'tarih yok' : 'tutar yok', i]);
        else if (tt <= today && tt > today - 30) gA.L.push([i, '', tt]);
      }
      sirala(gA, false);
    }
    return G;
  };

  /* ---------------- denetim ve kayıt ---------------- */
  /** V: { sütun: değer } (kaydın düzenlenebilir bütün alanları) → { hata: [], uyari: [] } */
  KT.denetle = function (T, i, V, today) {
    var tn = KT.TANIM[T.tur], hata = [], uyari = [], g = function (a) { var c = KT.C(T, a); return c < 0 ? null : (Object.prototype.hasOwnProperty.call(V, c) ? V[c] : (i >= 0 ? KT.al(T, i, c) : null)); };
    tn.zorunlu.forEach(function (a) { var c = KT.C(T, a); if (c >= 0 && !T.fm[c] && bosMu(g(a))) hata.push(T.H[c] + ' boş bırakılamaz'); });
    Object.keys(V).forEach(function (c) {
      var v = V[c];
      if (v == null) return;
      if (T.tip[c] === 'tarih') {
        if (typeof v !== 'number') (i >= 0 && ayni(KT.al(T, i, +c), v) ? uyari : hata).push(T.H[c] + ': tarih olarak okunamadı (“' + S(v).slice(0, 20) + '”)');
        else if (v < DT.serial(2000, 1, 1) || v > today + 3660) hata.push(T.H[c] + ': tarih 2000 yılından önce ya da çok ileride');
      } else if (T.tip[c] === 'sayi' && typeof v !== 'number') (i >= 0 && ayni(KT.al(T, i, +c), v) ? uyari : hata).push(T.H[c] + ': sayı olarak okunamadı (“' + S(v).slice(0, 20) + '”)');
    });
    var sira = function (a, b2, msg) { var x = g(a), y = g(b2); if (isNum(x) && isNum(y) && y < x) uyari.push(msg); };
    if (T.tur === 'es') {
      sira('talep', 'nalim', 'Numune alım tarihi talep tarihinden önce');
      sira('talep', 'dtarih', 'Durum tarihi talep tarihinden önce');
      if (!bosMu(g('neden')) && bosMu(g('durum'))) uyari.push('Vazgeçme / inaktivasyon nedeni var, Durum Nedenleri boş');
      if (esit(g('ndurum'), 'Alındı') && g('nalim') == null) uyari.push('Numune “Alındı” ama alım tarihi yok');
    } else if (T.tur === 'mih') {
      sira('talep', 'top', 'Ürün toplama tarihi talep tarihinden önce');
      sira('top', 'tast', 'Ürün taşıma tarihi toplama tarihinden önce');
      sira('tast', 'teslimT', 'Teslim tarihi taşıma tarihinden önce');
      if (!bosMu(g('toplandi')) && g('top') == null && g('rtop') == null) uyari.push('Toplama Durumu dolu ama toplama tarihi yok');
    } else {
      var tu = g('tutar');
      if (isNum(tu) && tu <= 0) hata.push('TUTAR sıfırdan büyük olmalı');
      if (isNum(g('tarih')) && g('tarih') > today) uyari.push('Gider tarihi ileri bir tarih');
    }
    // aynı kayıt bir daha girilmiş olmasın
    var anahtar = T.tur === 'es' ? ['unit', 'hasta', 'talep'] : T.tur === 'mih' ? ['barkod', 'surec', 'talep'] : null;
    if (anahtar && anahtar.every(function (a) { return KT.C(T, a) < 0 || !bosMu(g(a)); })) {
      var c0 = KT.C(T, anahtar[0]), k0 = c0 >= 0 ? harita(T, c0).get(g(anahtar[0])) : undefined;
      if (k0 !== undefined) for (var j = 0; j < T.n; j++) {
        if (j === i || T.k[c0][j] !== k0) continue;
        if (anahtar.every(function (a) { return ayni(KT.alan(T, j, a), g(a)); })) { uyari.push('Aynı kayıt tabloda var (Excel satırı ' + KT.satir(T, j) + ')'); break; }
      }
    }
    return { hata: hata, uyari: uyari };
  };
  // dosyada formülle hesaplanan ama programın da kullandığı değerler: izlenmeden (Excel'e yazılmadan) güncellenir
  function turet(T, i) {
    if (T.tur === 'es') {
      var cs = KT.C(T, 'son'); if (cs >= 0) { var ds = esDurum(T, i)[0]; if (T.fm[cs]) T.k[cs][i] = kod(T, cs, ds); else if (!bosMu(KT.al(T, i, cs)) || i >= T.n0) yazHucre(T, i, cs, ds, true); }
    } else if (T.tur === 'mali') {
      var ca = KT.C(T, 'ay'), t = KT.alan(T, i, 'tarih');
      if (ca >= 0) { var ay = isNum(t) ? DT.parts(Math.floor(t)).m : null; if (T.fm[ca]) T.k[ca][i] = ay == null ? -1 : kod(T, ca, ay); else yazHucre(T, i, ca, ay, true); }
    }
    T._.v++; T._.on = {};
  }
  /** kaydı yazar (i < 0: yeni kayıt) · V: { sütun: değer } · { i, degisen } */
  KT.kaydet = function (T, i, V) {
    var tn = KT.TANIM[T.tur], yeni = i < 0, n = 0;
    if (yeni) {
      i = satirEkle(T);
      var cn = KT.C(T, tn.sira);
      if (cn >= 0 && !T.fm[cn] && bosMu(V[cn])) { var mx = 0; T.d[cn].forEach(function (v) { if (isNum(v) && v > mx) mx = v; }); V[cn] = mx + 1; }
    }
    if (T.tur === 'mih') {   // SON SK TARİHİ: revize varsa revize, yoksa ilk SK (elle değiştirilmediyse birlikte güncellenir)
      var c1 = KT.C(T, 'sk'), c2 = KT.C(T, 'rsk'), c3 = KT.C(T, 'sonsk');
      if (c3 >= 0 && !T.fm[c3] && (c1 in V || c2 in V)) {
        var eskiT = KT.al(T, i, c2) != null ? KT.al(T, i, c2) : KT.al(T, i, c1), yeniSk = c2 in V ? V[c2] : KT.al(T, i, c2), yeniT = yeniSk != null ? yeniSk : (c1 in V ? V[c1] : KT.al(T, i, c1));
        var mevcut = KT.al(T, i, c3), elle = c3 in V && !ayni(V[c3], mevcut);
        if (!elle && (mevcut == null || ayni(mevcut, eskiT))) V[c3] = yeniT;
      }
    }
    Object.keys(V).forEach(function (c) { c = +c; if (c >= 0 && c < T.nc && !T.fm[c] && yazHucre(T, i, c, V[c], true)) n++; });
    turet(T, i);
    return { i: i, degisen: n, yeni: yeni };
  };
  /** uygulamada eklenen (Excel'e henüz yazılmamış) kaydı siler; dosyadan gelen kayıt silinmez */
  KT.sil = function (T, i) {
    if (i < T.n0 || i >= T.n) return false;
    for (var c = 0; c < T.nc; c++) T.k[c].splice(i, 1);
    T.sat.splice(i, 1); T.n--; T._.v++; T._.on = {};
    return true;
  };
  /** dosyadan gelen kayıttaki değişiklikleri geri alır */
  KT.geriAl = function (T, i) {
    var d = T.deg[i]; if (!d) return false;
    Object.keys(d).forEach(function (c) { T.k[+c][i] = d[c][0] == null ? -1 : kod(T, +c, d[c][0]); });
    delete T.deg[i]; turet(T, i);
    return true;
  };

  /** uygulamadaki bütün değişiklikler ve eklenen kayıtlar geri alınır: tablo dosyadaki hâline döner */
  KT.hepsiniGeriAl = function (T) {
    Object.keys(T.deg).forEach(function (i) { KT.geriAl(T, +i); });
    while (T.n > T.n0) KT.sil(T, T.n - 1);
    return T;
  };

  /* ---------------- Excel'e yazma ---------------- */
  /** XLSXT.tabloYaz girdisi: yalnız değişen hücreler ve yeni kayıtlar (sütun numaraları 1'den) */
  KT.yazim = function (T) {
    var deg = {}, yeni = [];
    Object.keys(T.deg).forEach(function (i) { var o = {}; Object.keys(T.deg[i]).forEach(function (c) { o[+c + 1] = T.deg[i][c][1]; }); deg[T.sat[i]] = o; });
    for (var i = T.n0; i < T.n; i++) { var y = {}; for (var c = 0; c < T.nc; c++) { var v = KT.al(T, i, c); if (v != null && !T.fm[c]) y[c + 1] = v; } yeni.push(y); }
    return { sayfa: T.sayfa, sonSatir: T.sonSatir, deg: deg, yeni: yeni };
  };
  /** Excel'e yazıldıktan sonra: yazılan dosya yeni temel olur (değişiklik listesi boşalır, yeni kayıtlar satır numarası alır) */
  KT.temelYap = function (T, dosyaAd) {
    for (var i = T.n0; i < T.n; i++) T.sat[i] = T.sonSatir + 1 + (i - T.n0);
    T.sonSatir += T.n - T.n0; T.n0 = T.n; T.deg = {}; T.yazildi = Date.now();
    if (dosyaAd) T.dosya = dosyaAd;
    T._.v++; T._.on = {};
    return T;
  };
  KT.dosyaAdi = function (T, today) {
    var p = DT.parts(today), z = function (x) { return (x < 10 ? '0' : '') + x; }, kok = S(T.dosya).replace(/\.xls[xm]?$/i, '').replace(/[ _-]*DonorTakip_\d{2}\.\d{2}\.\d{4}$/i, '').trim() || KT.TANIM[T.tur].kisa;
    return kok + '_DonorTakip_' + z(p.d) + '.' + z(p.m) + '.' + p.y + '.xlsx';
  };

  /* ---------------- Türkiye istatistikleri (GM) tablodan ---------------- */
  /** tabloyu GM okuyucusuna çalışma kitabı gibi verir; öbür sayfalar (bütçe, Kontrol…) gerçek çalışma kitabından (varsa) okunur */
  KT.vekil = function (T, wb) {
    return {
      sheetNames: wb ? wb.sheetNames : [T.sayfa],
      has: function (n) { return n === T.sayfa || !!(wb && wb.has(n)); },
      sheet: function (n, o) { return wb ? wb.sheet(n, o) : Promise.resolve(null); },
      eachRow: function (name, opt, cb) {
        if (name !== T.sayfa) return wb ? wb.eachRow(name, opt, cb) : Promise.resolve(-1);
        opt = opt || {};
        var minR = opt.minRow || 1, maxR = opt.maxRow || Infinity, maxC = Math.min(opt.maxCol || T.nc, T.nc), say = 0, c;
        if (T.bas >= minR && T.bas <= maxR) { var hc = {}; for (c = 0; c < maxC; c++) if (T.H[c]) hc[c + 1] = T.H[c]; say++; if (cb(T.bas, hc) === false) return Promise.resolve(say); }
        for (var i = 0; i < T.n; i++) {
          var r = KT.satir(T, i);
          if (r < minR) continue;
          if (r > maxR) break;
          var o = {}, dolu = false;
          for (c = 0; c < maxC; c++) { var k = T.k[c][i]; if (k >= 0) { o[c + 1] = T.d[c][k]; dolu = true; } }
          if (!dolu) continue;
          say++;
          if (cb(r, o) === false) break;
        }
        return Promise.resolve(say);
      }
    };
  };
  /** Türkiye verisinin bu tabloya ait bölümünü yeniden üretir · wb: özgün çalışma kitabı (öbür sayfalar için; yoksa eski bölümden taşınır) */
  KT.gmVeri = function (T, wb, eski) {
    var G = root.GM, v = KT.vekil(T, wb), o = { dosya: T.dosya, zaman: T.zaman };
    return (T.tur === 'es' ? G.esOku(v, o) : T.tur === 'mih' ? G.mihOku(v, o) : G.maliOku(v, o)).then(function (D) {
      var ds = KT.degisimSay(T);
      if (!wb && eski) ['butce', 'aylikRapor', 'sarf', 'dosyaKontrol'].forEach(function (a) { if (eski[a] != null && D[a] == null) D[a] = eski[a]; });
      if (ds.deg || ds.yeni || T.yazildi) D.uygulama = { deg: ds.deg, yeni: ds.yeni };
      return D;
    });
  };

  root.KT = KT;
})(typeof window !== 'undefined' ? window : globalThis);
