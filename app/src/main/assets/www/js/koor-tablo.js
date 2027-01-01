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
   *    Dizi verilirse sırayla denenir (aynı alanın eski ve yeni dosyadaki adları; ilk bulunan alınır).
   * bolum: kayıt kartındaki bölümler; her bölüm verilen başlıklı sütundan başlar, sütunlar dosyadaki sırasıyla gelir.
   * bolumSec: dosyanın biçimine göre bölüm listesi (yoksa bolum) · bosluk: başlık satırında art arda bu kadar boş hücre tablonun bittiği yerdir
   *    (sağdaki açılır liste kaynakları ve sayaçlar kayıt sütunu sayılmaz).
   * Eşleşme tablosunun iki biçimi tanınır: Genel Müdürlük dosyası (Bağışta Bulunulan KHBM, Durum Nedenleri) ve Koordinasyon’un 2026
   *    TÜRKİYE EŞLEŞME TABLOSU (Bağışta Bulunulan GVM, Durum, DTL Teslim Tarihi, Red Durumu, Bilgi İşlem sütunları). */
  KT.TANIM = {
    es: {
      ad: 'Eşleşme tablosu', kisa: 'Eşleşme', sayfa: ['ANA TABLO'], isaret: ['Bağışçı Unit No', 'Talep Tarihi', 'Durum Nedenleri', 'Bağışta Bulunulan KHBM', 'Bağışta Bulunulan GVM'],
      a: { no: 'Kayıt No', unit: 'Bağışçı Unit No', ad: 'Bağışçının Adı-Soyadı', cins: 'Cinsiyet', il: 'Bağışta Bulunulan il', bolge: ['Bağışta Bulunulan KHBM', 'Bağışta Bulunulan GVM'], devir: 'Devir Durumu',
        dbolge: 'Devir Yapılan KHBM', devirT: 'Devir Tarihi', hasta: 'Hasta Kodu', hturu: 'Hasta Türü', talep: 'Talep Tarihi', ndurum: '^Konfirmasyon Numunesi Durum',
        nalim: ['^Konfirmasyon Numunesi Alım Tarih', '^Korfirmasyon Numunesi Alım Tarih', '^Konfirmasyon Numunesi Alındı'], nteslim: ['^Konfirmasyon Numunesi Teslim Tarih', 'DTL Teslim Tarihi'],
        durum: ['Durum Nedenleri', 'Durum'], dtarih: '^Durum Tarih', neden: ['^Vazgeçme / Sistem İnaktivasyon Neden', '^Vazgeçme / İnaktivasyon Neden'],
        red: ['^Vazgeçme / Sistem İnaktivasyon Durum', 'Red Durumu'], not: 'Notlar', son: 'Son Durum',
        // Donör Kartı ve Hasta Kartı için (dosyada yoksa yok sayılır)
        dy: 'Doğum Yılı', kbm: 'Bağlı KBM / BKM', devreden: 'Devreden KHBM', oran: 'Eşleşme Oranı', hyas: 'Hasta Yaş', alimYeri: 'Kök Hücre Alım Yeri', gecRed: '^Geçici Red Süresi',
        nufusIl: 'Nüfusa Kayıtlı İl', dogT: '^Doğum Tarihi', dogYer: '^Doğum Yeri', ogr: '^Öğrenim Durumu', meslek: '^Meslek', donasyon: '^Toplam Donasyon', sonKan: '^En Son Kan Bağış',
        yas: '^Bağışçı Yaşı', nsure: '^Numune Alım Süresi',
        // veri kaynağı (js/veri-kaynagi.js): yalnız o yapıda bulunan sütunlar
        skod: 'SORUMLU BÖLGE KODU', sorumlu: 'Sorumlu Bölge', tyil: 'Talep Yılı', esSon: 'EŞLEŞME SON DURUMU', genel: 'GENEL SON DURUM', asama: 'ULAŞILAN AŞAMA', sonSurec: 'SON SÜREÇ NO', utSon: 'ÜRÜN TAŞIMA SON DURUMU',
        redBitis: '^GEÇİCİ RED BİTİŞ', ndtl: '^NUMUNE-DTL SÜRESİ', iliski: 'BÖLGE İLİŞKİSİ', sayim: 'SAYIMA GİRER', vkon: 'VERİ KONTROL', kSatir: 'KAYNAK SATIR' },
      dolu: ['unit', 'talep', 'bolge'], zorunlu: ['unit', 'bolge', 'talep'], tarih: 'talep', sira: 'no', ara: ['unit', 'ad', 'hasta', 'il', 'bolge', 'dbolge', 'durum', 'neden', 'not'], uzun: ['not'], bosluk: 5,
      bolum: [['Bağışçı', 'Kayıt No'], ['Devir', 'Devir Durumu'], ['Hasta ve talep', 'Hasta Kodu'], ['Konfirmasyon numunesi', '^Konfirmasyon Numunesi Durum'], ['Durum', 'Durum Nedenleri'], ['Excel’in hesapladıkları', 'Talep Yılı']],
      // 2026 TÜRKİYE EŞLEŞME TABLOSU: sütunlar dosyanın kendi bölümleriyle (TÜRKİYE EK BİLGİLERİ, OTOMATİK HESAPLANAN) gruplanır
      bolum2: [['Bağışçı', 'Kayıt No'], ['Devir', 'Devir Durumu'], ['Hasta ve talep', 'Kök Hücre Alım Yeri'], ['Konfirmasyon numunesi', '^Konfirmasyon Numunesi Alındı'], ['Durum', 'Durum'],
        ['Türkiye ek bilgileri', 'Hasta Kodu'], ['Bilgi İşlem bağışçı kayıtları', '^T.C. Kimlik No'], ['Excel’in hesapladıkları', 'Sorumlu Bölge']],
      bolumSec: function (T) { return KT.C(T, 'bolge') >= 0 && baslikUyar(T.H[KT.C(T, 'bolge')], 'Bağışta Bulunulan GVM') ? this.bolum2 : this.bolum; },
      kat: [['acik', 'Açık (durum girilmemiş)'], ['nakil', 'Nakil'], ['hazir', 'Rezerve / Serbest'], ['vaz', 'Vazgeçme'], ['inak', 'Sistem İnaktivasyonu'], ['diger', 'Diğer']]
    },
    mih: {
      ad: 'Mihmandarlık – Ürün Taşıma', kisa: 'Mihmandarlık', sayfa: ['URUN_TASIMA', 'ÜRÜN TAŞIMA', 'ANA SAYFA'], baslik: mihBaslik, ustune: ['sonsk'], isaret: ['T00 BARKOD', 'SÜRECİ TAKİP EDEN KHBM', 'TOPLAMA DURUMU', 'TALEBİN GELDİĞİ TARİH'],
      a: { no: 'SIRA NO', barkod: 'T00 BARKOD', surec: 'AYNI BAĞIŞÇI SÜREÇ SIRASI', ad: 'BAĞIŞÇI ADI SOYADI', hasta: 'HASTA KODU', yurt: 'YURT İÇİ/DIŞI', yontem: 'YÖNTEM', talep: 'TALEBİN GELDİĞİ TARİH', cesit: 'TALEP ÇEŞİDİ',
        bolge: 'SÜRECİ TAKİP EDEN KHBM', tm: 'TOPLAMA (AFEREZ) MERKEZİ', sk: 'SK TARİHİ', skg: 'SK GİDİLDİ Mİ?', rsk: 'REVİZE SK TARİHİ', sonsk: 'SON SK TARİHİ', vazT: 'BAĞIŞÇI VAZGEÇME TARİHİ',
        sds: 'SAĞLIK DEĞERLENDİRME SONUCU', gcsf: 'GCSF BAŞLAMA TARİHİ', top: 'ÜRÜN TOPLAMA TARİHİ', tie: 'ÜRÜN TOPLAMA ERTELEME/İPTAL', rtop: 'REVİZE ÜRÜN TOPLAMA TARİHİ', rtie: 'REVİZE ÜRÜN TOPLAMA ERTELEME/İPTAL',
        tasPlan: 'ÜRÜN TAŞIMA PLANI YAPILDI', tast: 'ÜRÜN TAŞIMA TARİHİ', kurye: '1. KURYE', nm: 'TESLİM NAKİL MERKEZİ', toplandi: 'TOPLAMA DURUMU', teslimT: 'TESLİM TARİHİ', teslim: 'TESLİM DURUMU', not: 'NOTLAR',
        htur: 'HASTA TÜRÜ', il: 'BAĞIŞÇININ ADRES İLİ', tmIl: 'TOPLAMA (AFEREZ) MERKEZİ İLİ', ski: 'SK İPTAL/ERTELEME/VAZGEÇME', skiN: 'SK İPTAL/ERTELEME/VAZGEÇME NEDENİ', sdsN: 'DURUMUN NEDENİ', idm: 'IDM TEKRARI',
        gcsfYer: '^GCSF YAPTIRDIĞI YER', tieN: 'ÜRÜN TOPLAMA ERTELEME/İPTAL NEDENİ', top2: 'İKİNCİ GÜN ÜRÜN TOPLAMA TARİHİ', kurye2: '^2. KURYE', vasita: 'VASITA', nmIl: 'NAKİL MERKEZİ İLİ', sicak: 'ÜRÜN SICAKLIĞI', kBolge: 'BÖLGE ADI',
        esNo: 'EŞLEŞME NO', rtm: 'REVİZE TM', gtm: 'GEÇERLİ TOPLAMA MERKEZİ', rskg: 'REVİZE SK GİDİLDİ Mİ?', rski: 'REVİZE SK İPTAL/ERTELEME/VAZGEÇME', sonDurum: 'SON DURUM', sonGrup: 'SON DURUM GRUBU', tkod: 'TAKİP EDEN BÖLGE KODU',
        kkod: 'KURYE BÖLGE KODU', skod: 'BAĞIŞÇI SORUMLU BÖLGE KODU', tyil: 'TALEP YILI', iliski: 'BÖLGE İLİŞKİSİ', sayim: 'SAYIMA GİRER', vkon: 'VERİ KONTROL', kSatir: 'KAYNAK SATIR' },
      dolu: ['barkod', 'ad', 'bolge', 'talep'], zorunlu: ['barkod', 'bolge', 'talep'], tarih: 'talep', sira: 'no', ara: ['barkod', 'ad', 'hasta', 'bolge', 'tm', 'nm', 'kurye', 'not'], uzun: ['not'],
      bolum: [['Bağışçı ve talep', 'SIRA NO'], ['Sağlık kontrolü', 'SK TARİHİ'], ['Numune ve G-CSF', 'IDM TEKRARI'], ['Ürün toplama', 'ÜRÜN TOPLAMA TARİHİ'], ['Ürün taşıma', 'ÜRÜN TAŞIMA PLANI YAPILDI'], ['Notlar', 'NOTLAR']],
      kat: [['surec', 'Süreçte'], ['toplandi', 'Toplandı'], ['teslim', 'Teslim edildi'], ['olumsuz', 'İptal / red / vazgeçme']]
    },
    mali: {
      ad: 'Mali İşler Takip', kisa: 'Mali İşler', sayfa: ['GİDER', 'Gider.kök'], isaret: ['BÖLGE', 'FONKSİYON', 'HARCAMA KALEMİ', 'TUTAR'],
      a: { no: 'SIRA NO', bolge: 'BÖLGE', fonk: 'FONKSİYON', kalem: 'HARCAMA KALEMİ', kisi: 'KİŞİ', isim: 'BAĞIŞÇI İSMİ', ref: 'REFAKATÇİ DURUMU', gun: 'KONAKLAMA GÜN SAYISI', not: 'NOT', tutar: 'TUTAR', tarih: 'TARİH', ay: 'AY',
        gno: 'GİDER NO', yil: 'YIL', bkod: 'BÖLGE KODU', hkod: 'HESAP KODU', bagNo: 'BAĞIŞÇI NO', bagAd: 'BAĞIŞÇI ADI SOYADI', surecNo: 'SÜREÇ NO', esNo: 'EŞLEŞME NO', hasta: 'HASTA KODU', bag: 'BAĞ GÜVENİ', ekNot: 'EK NOT',
        iliski: 'BÖLGE İLİŞKİSİ', sayim: 'SAYIMA GİRER', vkon: 'VERİ KONTROL', kSatir: 'KAYNAK SATIR' },
      dolu: ['bolge', 'kalem', 'tutar', 'tarih', 'isim'], zorunlu: ['bolge', 'fonk', 'kalem', 'tutar', 'tarih'], tarih: 'tarih', sira: 'no', ara: ['bolge', 'fonk', 'kalem', 'kisi', 'isim', 'not'], uzun: [],
      bolum: [['Gider', 'SIRA NO']],
      kat: [['bagisci', 'Bağışçı gideri'], ['personel', 'Personel ve hizmet']]
    }
  };

  /* ---------------- başlıklar ----------------
   * Mihmandarlık'ın kendi çalışma kitabında (ANA SAYFA) bazı başlıklar tekrarlanır: “İPTAL/ERTELEME/VAZGEÇME” iki kez (SK ve revize SK için),
   * “ERTELEME/İPTAL” iki kez (toplama ve revize toplama için); numune teslimleri yalnız “NAKİL MERKEZİ, HALK SAĞLIĞI, KIZILAY” yazar.
   * Her sütuna ait olduğu adımın adı eklenir (Power BI dosyasındaki adlar): G görünen ad, K programın tanıdığı ad. */
  function mihBaslik(H) {
    var sahip = '', numune = false, K = [], G = [], ie1 = slashsiz('İPTAL/ERTELEME/VAZGEÇME'), ie2 = slashsiz('ERTELEME/İPTAL'), ned = ' ' + bk('NEDENİ');
    H.forEach(function (h0, c) {
      var h = S(h0).replace(/\s+/g, ' ').trim(), f = slashsiz(h), k = h;
      if (!h) { K[c] = ''; G[c] = ''; return; }
      if (f === bk('SK TARİHİ')) sahip = 'SK'; else if (f === bk('REVİZE SK TARİHİ')) sahip = 'REVİZE SK'; else if (f === bk('ÜRÜN TOPLAMA TARİHİ')) sahip = 'ÜRÜN TOPLAMA'; else if (f === bk('REVİZE ÜRÜN TOPLAMA TARİHİ')) sahip = 'REVİZE ÜRÜN TOPLAMA';
      if (f === bk('IDM TEKRARI')) numune = true; else if (f.indexOf('gcsf') === 0) numune = false;
      var nedenMi = f.length > ned.length && f.slice(-ned.length) === ned, govde = nedenMi ? f.slice(0, -ned.length) : f;
      if (govde === ie1 && sahip.indexOf('SK') >= 0) k = sahip + ' İPTAL/ERTELEME/VAZGEÇME' + (nedenMi ? ' NEDENİ' : '');
      else if (govde === ie2 && sahip.indexOf('TOPLAMA') >= 0) k = sahip + ' ERTELEME/İPTAL' + (nedenMi ? ' NEDENİ' : '');
      else if (numune && [bk('NAKİL MERKEZİ'), bk('HALK SAĞLIĞI'), bk('KIZILAY'), bk('KARGO')].indexOf(f) >= 0) k = 'NUMUNE TESLİMİ - ' + h;
      else if (f === bk('GCSF BAŞL. TARİHİ')) k = 'GCSF BAŞLAMA TARİHİ';
      else if (f.replace(/\s/g, '') === bk('1.KURYE')) k = '1. KURYE';
      K[c] = k; G[c] = k === 'GCSF BAŞLAMA TARİHİ' || k === '1. KURYE' ? h : k;
    });
    return { K: K, G: G };
  }
  function slashsiz(s) { return bk(s).replace(/\s*\/\s*/g, '/'); }
  // gizli sütunlar: tablonun sütunu olarak okunmaz, Excel’e yazılmaz, veritabanına ve istatistiğe girmez (Excel dosyasında olduğu gibi kalır).
  // Bağışçının T.C. Kimlik No’su bunlardan ayrı, satırın yanında T.tc’de durur (js/tckn.js); kartta ve aramada kullanılır.
  var GIZLI = [/k[iı]ml[iı]k\s*(no|numaras)/, /^t\.?\s*c\.?(\s|$)/, /(^|\s)t\.?\s*c\.?\s*(k\.?\s*n|no\b|numara)/, /pasaport/];
  function gizliMi(h) { var f = bk(h); return GIZLI.some(function (r) { return r.test(f); }); }

  /* ---------------- okuma ---------------- */
  function sayfaBul(N, adlar) { for (var j = 0; j < adlar.length; j++) for (var i = 0; i < N.length; i++) if (bk(N[i]) === bk(adlar[j])) return N[i]; return null; }
  function baslikUyar(h, ad) {
    if (Array.isArray(ad)) return ad.some(function (x) { return baslikUyar(h, x); });
    var k = bk(ad.replace(/^\^/, '')), g = bk(h); return ad.charAt(0) === '^' ? g.indexOf(k) === 0 : g === k;
  }
  /** alan adı → sütun (0'dan); yoksa -1 · birden çok aday adda öncelik dizideki sıradır */
  function sutunlar(T) {
    var tn = KT.TANIM[T.tur], C = {};
    var H = T.HK || T.H;
    Object.keys(tn.a).forEach(function (a) {
      var L = Array.isArray(tn.a[a]) ? tn.a[a] : [tn.a[a]];
      C[a] = -1;
      for (var j = 0; j < L.length && C[a] < 0; j++) for (var c = 0; c < T.nc; c++) if (H[c] && baslikUyar(H[c], L[j])) { C[a] = c; break; }
    });
    return C;
  }
  function hazirla(T) {
    var tn = KT.TANIM[T.tur], C = sutunlar(T), uy = {};
    (tn.ustune || []).forEach(function (a) { if (C[a] >= 0) uy[C[a]] = 1; });   // formüllü olsa da elle değer yazılabilen sütunlar
    if (!T._) Object.defineProperty(T, '_', { value: null, enumerable: false, writable: true });
    T._ = { C: C, m: (T._ && T._.m) || [], f: [], v: 0, on: {}, uy: uy };
    return T;
  }
  KT.C = function (T, a) { return T._.C[a] == null ? -1 : T._.C[a]; };

  /** Çalışma kitabından tabloyu okur. wb: XLSXIO.openWorkbook sonucu · Promise<T> */
  var SECINIZ = /^\s*(seçiniz|SEÇİNİZ|Seçiniz|FALSE|false|YANLIŞ)\s*$/;   // son üçü: karşılığını bulamayan formülün metne dönüşmüş hâli
  KT.oku = function (wb, tur, o) {
    o = o || {};
    var tn = KT.TANIM[tur];
    if (!tn) return Promise.reject(new Error('Bilinmeyen tablo türü'));
    // o.vk: veri kaynağı çalışma kitabı (js/veri-kaynagi.js › VK.ktSecenek): sayfa ve başlıklar o yapıdadır; programın tanıdığı adlar T.HK’ye yazılır
    var vk = o.vk || null, isaret = vk ? vk.isaret : tn.isaret;
    var sayfa = sayfaBul(wb.sheetNames, vk ? [vk.sayfa] : tn.sayfa);
    if (!sayfa) return Promise.reject(new Error((vk ? vk.sayfa : tn.sayfa[0]) + ' sayfası yok'));
    var bas = 0, H = [];
    return wb.eachRow(sayfa, { maxRow: 12, maxCol: 200 }, function (r, c) {
      var say = 0; Object.keys(c).forEach(function (k) { if (isaret.some(function (a) { return typeof c[k] === 'string' && baslikUyar(c[k], a); })) say++; });
      if (say >= 2) { bas = r; Object.keys(c).forEach(function (k) { if (typeof c[k] === 'string') H[+k - 1] = S(c[k]).replace(/\s+/g, ' ').trim(); }); return false; }
    }).then(function () {
      if (!bas) throw new Error(sayfa + ' sayfasında başlık satırı bulunamadı (' + isaret.slice(0, 3).join(', ') + ')');
      if (tn.bosluk && !vk) {   // tablo, başlık satırındaki ilk uzun boşlukta biter (sağdaki liste kaynakları ve sayaçlar alınmaz)
        for (var bc = 0, bos = 0, dolu0 = false; bc < H.length; bc++) {
          if (H[bc]) { dolu0 = true; bos = 0; continue; }
          if (dolu0 && ++bos >= tn.bosluk) { H.length = bc - bos + 1; break; }
        }
      }
      var nc = H.length, T = { surum: KT.SURUM, tur: tur, dosya: S(o.dosya), zaman: o.zaman || Date.now(), sayfa: sayfa, bas: bas, nc: nc, H: [], HK: null, tip: [], fm: [], fz: [], gz: [], n: 0, n0: 0, sat: [], k: [], d: [], sonSatir: bas, deg: {} };
      var M = [], sayi = [], yazi = [], tarihA = [], fmSay = [], FZ = [], c, hd = vk ? vk.baslik(H) : tn.baslik ? tn.baslik(H) : null;
      if (vk) { T.vk = vk.yapi || 1; T.hs = vk.hesap(H); }
      for (c = 0; c < nc; c++) { T.H.push(hd ? hd.G[c] || '' : H[c] || ''); T.gz.push(gizliMi(H[c] || '') ? 1 : 0); T.k.push([]); T.d.push([]); M.push(new Map()); sayi.push(0); yazi.push(0); tarihA.push(0); fmSay.push(0); FZ.push(null); }
      if (hd) T.HK = hd.K;
      T.tcC = root.TK && tur !== 'mali' ? root.TK.sutun(H) : -1; T.tc = T.tcC >= 0 ? [] : null;
      hazirla(T);
      var dolu = tn.dolu.map(function (a) { return KT.C(T, a); }).filter(function (x) { return x >= 0; }), hazir = {}, hazirSay = 0;
      return wb.eachRow(sayfa, { minRow: bas + 1, maxCol: nc, f: true }, function (r, hc, fm) {
        var var_ = false, j;
        // eşleşme tablosu: “Seçiniz” seçilmemiş hücredir (boş); YANLIŞ veren formül (ör. DTL TESLİM’de karşılığı olmayan teslim tarihi) değer değildir
        if (tur === 'es') for (var sk in hc) if (hc[sk] === false || SECINIZ.test(hc[sk])) delete hc[sk];
        for (j = 0; j < dolu.length; j++) { var dv = hc[dolu[j] + 1]; if (dv != null && dv !== '' && !(fm && fm[dolu[j] + 1])) { var_ = true; break; } }
        if (!var_) {   // kayıt değil: boş şablon satırı (yalnız formül) ya da önceden hazırlanmış satır (yalnız varsayılan değerler)
          var hz = null;
          for (var hk in hc) { var hq = +hk - 1; if (hq < nc && !T.gz[hq] && !(fm && fm[hk]) && hc[hk] !== '' && hc[hk] != null && typeof hc[hk] !== 'boolean') (hz = hz || {})[hq] = hc[hk]; }
          if (hz && hazirSay < 300) { hazir[r] = hz; hazirSay++; }
          return;
        }
        for (var q = 0; q < nc; q++) {
          var v = hc[q + 1], kod = -1;
          if (T.gz[q]) { T.k[q].push(-1); if (q === T.tcC) root.TK.ekle(T, v); continue; }   // kimlik sütunu tabloya girmez; bağışçının T.C. no’su T.tc’ye
          if (v !== undefined && v !== null && v !== '') {
            if (typeof v === 'boolean') v = v ? 'DOĞRU' : 'YANLIŞ';
            kod = M[q].get(v);
            if (kod === undefined) { kod = T.d[q].length; T.d[q].push(v); M[q].set(v, kod); }
            if (typeof v === 'number') { sayi[q]++; if (v > 20000 && v < 80000) tarihA[q]++; } else yazi[q]++;
          }
          T.k[q].push(kod);
        }
        if (fm) for (var fk in fm) { if (+fk > nc) continue; fmSay[+fk - 1]++; (FZ[+fk - 1] || (FZ[+fk - 1] = []))[T.n] = 1; }
        T.sat.push(r); T.n++;
      }).then(function () {
        if (!T.n) throw new Error(sayfa + ' sayfasında kayıt bulunamadı');
        for (c = 0; c < nc; c++) {
          var top = sayi[c] + yazi[c], tAd = bk(T.H[c]).indexOf('tarih') >= 0;
          T.tip.push(tAd && (!top || tarihA[c] >= top * 0.5) ? 'tarih' : top && sayi[c] >= top * 0.8 ? 'sayi' : 'metin');
          T.fm.push(fmSay[c] > T.n / 2 ? 1 : 0);
          // kimi satırda formül, kimi satırda elle yazılmış değer taşıyan sütun: hangi kayıtta formül olduğu saklanır
          var z = null; if (fmSay[c] > 0 && fmSay[c] < T.n) { z = []; for (var q2 = 0; q2 < T.n; q2++) z.push(FZ[c][q2] ? 1 : 0); }
          T.fz.push(z);
        }
        T.n0 = T.n; T.sonSatir = T.sat[T.n - 1];
        // son kayıttan sonraki hazır satırlar (ör. TALEP ÇEŞİDİ ve SK GİDİLDİ Mİ? önceden doldurulmuş): yeni kayıt o satıra yazılır, değerleri forma gelir
        T.hz = {}; Object.keys(hazir).forEach(function (r) { if (+r > T.sonSatir) T.hz[r] = hazir[r]; });
        // Mihmandarlık çalışma kitabı: “REVİZE SK TARİHİ” formülle geçerli SK tarihini verir (ayrı SON SK sütunu yoktur) → program onu SON SK sayar
        if (tur === 'mih' && T._.C.sonsk < 0 && T._.C.rsk >= 0 && (T.fm[T._.C.rsk] || T.fz[T._.C.rsk])) { T.HK = (T.HK || T.H).slice(); T.HK[T._.C.rsk] = 'SON SK TARİHİ'; }
        hazirla(T);
        T._.m = vk ? [] : M;   // veri kaynağı: sözlük haritaları gerekince kurulur (onlarca bin tekil değerli sütunlar bellekte iki kez durmasın)
        return tur === 'mih' && !vk ? mihPersonelOku(wb, T) : T;
      });
    });
  };

  /* ---------------- saklama ---------------- */
  /** IndexedDB'ye yazılacak temel tablo (dosyadaki hâli) · yalnız alınınca ve Excel'e yazılınca çağrılır */
  KT.disa = function (T) { return { surum: T.surum, tur: T.tur, dosya: T.dosya, zaman: T.zaman, sayfa: T.sayfa, bas: T.bas, nc: T.nc, H: T.H, HK: T.HK || null, tip: T.tip, fm: T.fm, fz: T.fz || null, gz: T.gz || null, tc: T.tc ? T.tc.slice(0, T.n0) : null, tcC: T.tcC == null ? -1 : T.tcC, hz: T.hz || null, per: T.per || null, n: T.n0, n0: T.n0, sat: T.sat.slice(0, T.n0), k: T.k, d: T.d, sonSatir: T.sonSatir, yazildi: T.yazildi || 0, vk: T.vk || 0, hs: T.hs || null }; };
  KT.dogrula = function (b) { return !!b && b.surum === KT.SURUM && !!KT.TANIM[b.tur] && Array.isArray(b.k) && Array.isArray(b.d) && b.k.length === b.nc && typeof b.n0 === 'number'; };
  /** uygulamada yapılan, Excel'e yazılmamış değişiklikler: { deg: { kayıt: { sütun: [eski, yeni] } }, yeni: [ { sütun: değer } ] } */
  KT.delta = function (T) {
    var yeni = [];
    for (var i = T.n0; i < T.n; i++) { var o = {}; for (var c = 0; c < T.nc; c++) { var v = KT.al(T, i, c); if (v != null && yazilir(T, c)) o[c] = v; } yeni.push(o); }
    return { surum: KT.SURUM, tur: T.tur, zaman: Date.now(), deg: T.deg, yeni: yeni };
  };
  /** saklanan temel tablo + değişiklikler → çalışılan tablo */
  KT.yukle = function (b, delta) {
    if (!KT.dogrula(b)) return null;
    var T = b; T.n = T.n0; T.deg = {}; T.fz = T.fz || []; T.gz = T.gz || []; T.hz = T.hz || {}; T.per = T.per || [];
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
  /** sıradaki yeni kaydın yazılacağı Excel satırında önceden duran değerler ({ sütun: değer }); yeni kayıt formu bunlarla açılır */
  KT.yeniVarsayilan = function (T) { return (T.hz && T.hz[T.sonSatir + 1 + (T.n - T.n0)]) || {}; };
  KT.degistiMi = function (T, i) { return i >= T.n0 || !!T.deg[i]; };
  KT.degisenler = function (T) { var L = Object.keys(T.deg).map(Number); for (var i = T.n0; i < T.n; i++) L.push(i); return L; };
  KT.degisimSay = function (T) { return { deg: Object.keys(T.deg).length, yeni: T.n - T.n0 }; };
  // hesaplanan sütun: dosyada formül (Excel hesaplar) ya da veri kaynağının üretirken hesapladığı değer (T.hs); kayıt kartında salt okunur
  KT.hesapMi = function (T, c) { return (T.fm[c] === 1 && !T._.uy[c]) || !!(T.hs && T.hs[c]); };
  KT.vkMi = function (T) { return !!(T && T.vk); };
  /** kaydın bağışçısının T.C. Kimlik No’su (dosyada varsa ve kurala uyuyorsa); yoksa '' */
  KT.tcAl = function (T, i) { return (T && T.tc && T.tc[i]) || ''; };
  KT.gizliMi = function (T, c) { return !!(T.gz && T.gz[c]); };
  function yazilir(T, c) { return !KT.gizliMi(T, c) && (!T.fm[c] || !!T._.uy[c]); }   // Excel'e yazılabilen sütun
  /** kaydın o hücresi dosyada formül mü (formüllü sütunda elle yazılmış değer olabilir) */
  KT.formulMu = function (T, i, c) { if (i >= T.n0) return !!T.fm[c]; return T.fz && T.fz[c] ? T.fz[c][i] === 1 : T.fm[c] === 1; };

  /* ---------------- alan bilgisi (kayıt kartı) ---------------- */
  var SEC_EN = 40, ONER_EN = 400;
  /** kartın bölümleri: [ { ad, alan: [ { c, ad, tip, hesap, uzun, sec, oner } ] } ] */
  KT.alanlar = function (T) {
    if (T._.on.alanlar) return T._.on.alanlar;
    var tn = KT.TANIM[T.tur], out = [], cur = null, uzun = {}, serbest = {}, BOL = T.vk && root.VK && root.VK.BOLUM[T.tur] ? root.VK.BOLUM[T.tur] : tn.bolumSec ? tn.bolumSec(T) : tn.bolum;
    tn.uzun.forEach(function (a) { if (KT.C(T, a) >= 0) uzun[KT.C(T, a)] = 1; });
    ['unit', 'barkod', 'ad', 'hasta', 'isim', 'no'].forEach(function (a) { if (KT.C(T, a) >= 0) serbest[KT.C(T, a)] = 1; });
    for (var c = 0; c < T.nc; c++) {
      if (!T.H[c]) continue;
      var b = null;
      BOL.forEach(function (z) { if (baslikUyar(T.H[c], z[1])) b = z[0]; });
      if ((b && (!cur || cur.ad !== b)) || !cur) { cur = { ad: b || BOL[0][0], alan: [] }; out.push(cur); }
      var al = { c: c, ad: T.H[c], tip: T.tip[c], hesap: KT.hesapMi(T, c), gizli: KT.gizliMi(T, c), tc: c === T.tcC, ustune: !!(T.fm[c] && T._.uy[c]), uzun: !!uzun[c], sec: null, oner: null };
      if (al.ustune && al.tip !== 'tarih' && bk(T.H[c]).indexOf('tarih') >= 0) al.tip = 'tarih';
      if (al.tip === 'metin' && !al.hesap && !al.gizli && !al.uzun && !serbest[c]) {
        var L = T.d[c].filter(function (x) { return typeof x === 'string'; });
        if (L.length && L.length <= ONER_EN) { L = L.slice().sort(function (x, y) { return x.localeCompare(y, 'tr'); }); if (L.length <= SEC_EN) al.sec = L; else al.oner = L; }
      }
      cur.alan.push(al);
    }
    return (T._.on.alanlar = out);
  };
  /** seçmeli alanın seçenekleri: [[tabloya yazılan, ekranda görünen]] · eşleşmede Durum ve Neden listedeki adıyla birleşir (Bağışçı Vazgeçti,
   *  Bağışçı Kaynaklı İptal, Bağışçı Kaynaklı İnaktivasyon → Vazgeçme); seçilince tabloda kullanılan yazılış yazılır, kaydın kendi yazılışı korunur
   *  (v: kayıttaki değer, i: kayıt; nedeni Tıbbi Red olan bağışçı kaynaklı kayıtta “Sistem İnaktivasyonu” seçili görünür) */
  KT.secim = function (T, a, v, i) {
    var ad = T.tur !== 'es' ? null : a.c === KT.C(T, 'durum') ? KT.sonucAd : a.c === KT.C(T, 'neden') ? KT.nedenAd : null;
    if (!ad) return a.sec.map(function (x) { return [x, x]; });
    var ES = root.ES, M = {}, son = ad === KT.sonucAd && i >= 0 && v != null && v === S(KT.al(T, i, a.c)) ? KT.sonuc(T, i) : null, kay = son != null && son !== ad(v), once = ES && ad === KT.sonucAd ? ES.DURUM_ESKI.map(bk) : [], puan = function (x, g) { var p = once.indexOf(bk(x)); return x === v ? (kay ? 20 : -1) : x === g ? 0 : p >= 0 ? 1 + p : 9; };
    a.sec.forEach(function (x) { var g = ad(x); if (g && (!M[g] || puan(x, g) < puan(M[g], g))) M[g] = x; });
    if (kay) { if (M[ad(v)] === v) M[ad(v)] = ES.DURUM_ESKI[0]; M[son] = v; }
    return Object.keys(M).sort(function (x, y) { return x.localeCompare(y, 'tr'); }).map(function (g) { return [M[g], g]; });
  };
  /** form: sonuç “Sistem İnaktivasyonu” göründüğü halde tabloda bağışçı kaynaklı yazılı kayıtta (nedeni Tıbbi Red) neden değiştirilirse sonuç aynı kalsın
   *  diye V’deki Durum, tabloda kullanılan “Sistem İnaktivasyonu” yazılışına çevrilir */
  KT.sonucKoru = function (T, i, V) {
    var ES = root.ES, c = KT.C(T, 'durum'), cn = KT.C(T, 'neden'); if (T.tur !== 'es' || !ES || !(i >= 0) || c < 0 || cn < 0 || !(c in V) || !(cn in V)) return;
    if (!ayni(V[c], KT.al(T, i, c)) || KT.sonuc(T, i) !== ES.INAKTIF || ES.sonuc({ durum: V[c], neden: V[cn] }) === ES.INAKTIF) return;
    V[c] = T.d[c].indexOf(ES.INAKTIF) >= 0 ? ES.INAKTIF : T.d[c].filter(function (x) { return KT.sonucAd(x) === ES.INAKTIF; })[0] || ES.INAKTIF;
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
  // numune durumu “Bekliyor” (Genel Müdürlük dosyası) ya da “Beklemede” (2026 Türkiye eşleşme tablosu)
  var bekliyorMu = function (v) { var f = fold(v).trim(); return f === fold('Bekliyor') || f === fold('Beklemede'); };
  KT.bekliyorMu = bekliyorMu;
  var ES_SON = { sonucYok: 'DTL Teslim Edildi – Sonuç Girilmemiş', bekT: 'Numune Alındı – Teslim Bekleniyor', bekN: 'Numune Bekleniyor', alinmadi: 'Numune Alınmadı – Durum Girilmemiş', yok: 'Durum Girilmemiş' };
  // sonuç ve neden listedeki adıyla gösterilir; tablodaki yazılış değişmez (docs/es-neden.md)
  KT.sonucAd = function (v) { return root.ES && root.ES.sonucAd ? root.ES.sonucAd(v) : S(v).trim(); };
  /** kaydın sonucu: nedeni Tıbbi Red olan bağışçı kaynaklı kayıt Sistem İnaktivasyonu’dur (ES.sonuc) */
  KT.sonuc = function (T, i) { var d = KT.alan(T, i, 'durum'); return root.ES && root.ES.sonuc ? root.ES.sonuc({ durum: d, neden: KT.alan(T, i, 'neden') }) : S(d).trim(); };
  KT.nedenAd = function (v) { return root.ES && root.ES.nedenAd ? root.ES.nedenAd(v) : S(v).trim(); };
  function esDurum(T, i) {
    var d = KT.sonuc(T, i), f = fold(d);
    if (d) {
      if (f === fold('Nakil')) return [d, 'p-top', 'nakil'];
      if (f === fold('Rezerve') || f === fold('Serbest')) return [d, 'p-pri', 'hazir'];
      if (f.indexOf('vazge') >= 0 || f.indexOf('iptal') >= 0 || f.indexOf(fold('Bağışçı Kaynaklı')) === 0) return [d, 'p-red', 'vaz'];
      if (f.indexOf('inaktiv') >= 0) return [d, 'p-grey', 'inak'];
      return [d, 'p-grey', 'diger'];
    }
    var n = fold(KT.alan(T, i, 'ndurum'));
    if (KT.alan(T, i, 'nteslim') != null) return [ES_SON.sonucYok, 'p-asi', 'acik'];
    if (n === fold('Alındı')) return [ES_SON.bekT, 'p-asi', 'acik'];
    if (bekliyorMu(n)) return [ES_SON.bekN, 'p-sk', 'acik'];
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
  function basHarf(s) {
    return S(s).toLocaleLowerCase('tr-TR').replace(/(^|[\s\/(–-])(\S)/g, function (a, b, c) { return b + c.toLocaleUpperCase('tr-TR'); })
      .replace(/(^|[\s\/(–-])Dl[ıi](?=$|[\s\/)–-])/g, '$1DLİ');   // kısaltma: kaynakta “DLI” yazar
  }
  KT.basHarf = basHarf;
  /** [ad, pill sınıfı, kategori] */
  KT.durum = function (T, i, today) { return T.tur === 'es' ? esDurum(T, i) : T.tur === 'mih' ? mihDurum(T, i, today) : maliDurum(T, i); };
  var tarihYaz = function (v) { return isNum(v) ? DT.fmt(Math.floor(v)) : S(v); };
  /** listede bir kayıt: { ad, alt, durum, rozet: [[yazı, sınıf]], tutar } */
  KT.ozet = function (T, i, today) {
    var a = function (k) { return KT.alan(T, i, k); }, st = function (k) { return S(a(k)).trim(); }, R = [], d = KT.durum(T, i, today);
    if (T.tur === 'es') {
      if (st('ndurum')) R.push(['Numune: ' + st('ndurum') + (isNum(a('nalim')) ? ' ' + tarihYaz(a('nalim')) : ''), esit(a('ndurum'), 'Alındı') ? 'p-top' : bekliyorMu(a('ndurum')) ? 'p-sk' : 'p-grey']);
      if (a('nteslim') != null) R.push(['DTL teslim ' + tarihYaz(a('nteslim')), 'p-pri']);
      if (esit(a('devir'), 'Devir') && st('dbolge')) R.push(['Devir: ' + st('dbolge'), 'p-or']);
      if (st('hturu')) R.push([st('hturu'), 'p-grey']);
      // 2026 tablosunda ad soyad var: başlık ad soyad, Unit No alt satırda (bölgedeki kayıtlar gibi)
      return { ad: st('ad') || st('unit') || '(unit no yok)', alt: [st('ad') ? st('unit') : '', st('bolge'), a('talep') != null ? 'Talep ' + tarihYaz(a('talep')) : '', st('hasta') ? 'Hasta ' + st('hasta') : ''].filter(Boolean).join(' · '), durum: d, rozet: R, not: st('not') };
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
  function devirKodlari(T) {   // eşleşme: “Devir” yazan sözlük kodları ve devir yapılan bölgenin sırası
    if (T._.on.devir) return T._.on.devir;
    var cv = KT.C(T, 'devir'), cd = KT.C(T, 'dbolge'), G = root.GM;
    return (T._.on.devir = cv < 0 || cd < 0 || !G ? null : { cv: cv, cd: cd, dv: T.d[cv].map(function (v) { return bk(v) === 'devir'; }), db: T.d[cd].map(function (v) { return G.bolgeIdx(v); }) });
  }
  /** kaydın bölgesi: 0–17 bölge kan merkezi, 18 Kan Hizmetleri (GM), 19 diğer / tanınmayan · -1 yazılmamış
   *  Eşleşmede bölge, eşleşmeyi yürüten (sorumlu) bölgedir: devredildiyse ve hedefi yazılıysa devir yapılan bölge, değilse bağışta bulunulan
   *  bölge (1.0.109: Türkiye istatistikleri, Eşleşme masası ve veri kaynağındaki SORUMLU BÖLGE ile aynı tanım). */
  KT.bolge = function (T, i) {
    var c = KT.C(T, 'bolge'); if (c < 0) return -1;
    if (T.tur === 'es') { var D = devirKodlari(T); if (D && T.k[D.cv][i] >= 0 && D.dv[T.k[D.cv][i]] && T.k[D.cd][i] >= 0) { var x = D.db[T.k[D.cd][i]]; if (x >= 0) return x; } }
    var k = T.k[c][i]; return k < 0 ? -1 : bolgeKodlari(T)[k];
  };
  KT.yillar = function (T) {
    if (T._.on.yillar) return T._.on.yillar;
    var c = KT.C(T, KT.TANIM[T.tur].tarih), Y = {};
    if (c >= 0) T.d[c].forEach(function (v) { if (isNum(v) && v > 20000 && v < 80000) Y[DT.year(Math.floor(v))] = 1; });
    return (T._.on.yillar = Object.keys(Y).map(Number).sort(function (a, b) { return b - a; }));
  };
  /** süzülmüş, sıralı kayıt numaraları (yeni tarih üstte; uygulamada eklenenler en üstte) · s: { ara, bolge, yil, ay, kat, degisen } */
  KT.liste = function (T, s, today) {
    s = s || {};
    var tn = KT.TANIM[T.tur], tc = KT.C(T, tn.tarih), out = [], i, c;
    var tcAra = root.TK && T.tc ? root.TK.oku(s.ara) : '', tib = null, tibI = null, tibC = -1;
    var terms = tcAra ? [] : fold(S(s.ara).trim()).split(/\s+/).filter(Boolean), isaret = null, AC = tn.ara.map(function (a) { return KT.C(T, a); }).filter(function (x) { return x >= 0; });
    if (terms.length) {
      isaret = terms.map(function (t) {
        return AC.map(function (cc) {
          var ek = T.tur !== 'es' ? null : cc === KT.C(T, 'durum') ? KT.sonucAd : cc === KT.C(T, 'neden') ? KT.nedenAd : null;   // tablodaki yazılışıyla da listedeki adıyla da bulunur
          var F = T._.f[cc] || (T._.f[cc] = T.d[cc].map(function (v) { return fold(v) + (ek ? ' ' + fold(ek(v)) : ''); })), hit = new Uint8Array(F.length);
          for (var j = 0; j < F.length; j++) if (F[j].indexOf(t) >= 0) hit[j] = 1;
          return hit;
        });
      });
      // nedeni Tıbbi Red olan kayıtta sonuç “Sistem İnaktivasyonu” adıyla bulunur
      if (T.tur === 'es' && root.ES && KT.C(T, 'neden') >= 0 && (tibC = AC.indexOf(KT.C(T, 'durum'))) >= 0) {
        tib = T.d[KT.C(T, 'neden')].map(function (v) { return KT.nedenAd(v) === root.ES.TIBBI; });
        var TF = T.d[AC[tibC]].map(function (v) { return fold(v) + ' ' + fold(root.ES.sonuc({ durum: v, neden: root.ES.TIBBI })); });
        tibI = terms.map(function (t) { return TF.map(function (x) { return x.indexOf(t) >= 0; }); });
      }
    }
    var bolge = s.bolge == null || s.bolge === '' ? null : +s.bolge, yil = s.yil ? +s.yil : null, ay = +s.ay || 0, kat = s.kat || '', arsiv = s.arsiv == null ? null : !!s.arsiv, acikKat = T.tur === 'es' ? 'acik' : 'surec';
    for (i = 0; i < T.n; i++) {
      if (tcAra && T.tc[i] !== tcAra) continue;
      if (s.degisen && !KT.degistiMi(T, i)) continue;
      if (bolge != null && KT.bolge(T, i) !== bolge) continue;
      if (yil != null || ay) { var tv = KT.al(T, i, tc), tp = isNum(tv) ? DT.parts(Math.floor(tv)) : null; if (!tp || (yil != null && tp.y !== yil) || (ay && tp.m !== ay)) continue; }
      if (isaret) {
        var hep = true, tk0 = tib ? T.k[KT.C(T, 'neden')][i] : -1, tb = tk0 >= 0 && tib[tk0];
        for (var q = 0; q < isaret.length && hep; q++) { var bir = false; for (c = 0; c < AC.length; c++) { var kk = T.k[AC[c]][i]; if (kk >= 0 && (tb && c === tibC ? tibI[q][kk] : isaret[q][c][kk])) { bir = true; break; } } hep = bir; }
        if (!hep) continue;
      }
      if (kat || arsiv != null) { var dk = KT.durum(T, i, today)[2]; if (kat && dk !== kat) continue; if (arsiv != null && (dk !== acikKat) !== arsiv) continue; }   // arşiv: süreci kapanmış kayıtlar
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
        else if (bekliyorMu(nd)) gN.L.push([i, isNum(ta) ? 'Talepten beri ' + gun(ta) + ' gün' : 'talep tarihi yok', isNum(ta) ? ta : 0]);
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

  /* ---------------- Mihmandarlık: personel (kurye) listesi ve haftalık ürün taşıma ataması ----------------
   * Çalışma kitabının LİSTE sayfasında bütün bölgelerin personeli bölgesiyle durur (BÖLGE ADI formülü kuryenin bölgesini oradan arar).
   * Sayfada başlık yoktur: yanındaki sütunu bölge adlarıyla dolu olan sütun personel sütunudur. */
  function mihPersonelOku(wb, T) {
    var sayfa = null, G = root.GM, col = {};
    T.per = [];
    wb.sheetNames.forEach(function (n) { var f = bk(n); if (!sayfa && (f === bk('LİSTE') || f === bk('LISTE') || f === bk('LİSTELER'))) sayfa = n; });
    if (!sayfa || !G) return Promise.resolve(T);
    return wb.eachRow(sayfa, { maxRow: 3000, maxCol: 40 }, function (r, c) {
      Object.keys(c).forEach(function (k) { if (typeof c[k] === 'string' && c[k].trim()) (col[k] = col[k] || {})[r] = c[k].replace(/\s+/g, ' ').trim(); });
    }).then(function () {
      var en = null, enSay = 0, bolgeMi = function (v) { var x = G.bolgeIdx(v); return x >= 0 && x < 18; };
      Object.keys(col).forEach(function (k) {
        var R = Object.keys(col[k]), B = col[+k + 1] || {}, say = 0, kendisi = 0;
        R.forEach(function (r) { if (B[r] && bolgeMi(B[r])) say++; if (bolgeMi(col[k][r])) kendisi++; });
        if (R.length >= 3 && say >= R.length * 0.5 && kendisi < R.length * 0.5 && say > enSay) { enSay = say; en = +k; }
      });
      if (en == null) return T;
      var B = col[en + 1] || {}, gor = {};
      Object.keys(col[en]).map(Number).sort(function (a, b) { return a - b; }).forEach(function (r) { var ad = col[en][r], f = bk(ad); if (!gor[f]) { gor[f] = 1; T.per.push([ad, B[r] || '']); } });
      return T;
    }, function () { return T; });
  }
  KT.adAnahtar = bk;
  /** bütün bölgelerin personeli: [ { ad, bolge } ] · LİSTE sayfasındakiler ve tabloda adı geçen kuryeler; bölgeye, sonra ada göre sıralı */
  KT.mihPersonel = function (T) {
    if (T._.on.per) return T._.on.per;
    var gor = {}, L = [], ekle = function (ad, bolge) { var f = bk(ad); if (!f || gor[f]) return; gor[f] = 1; L.push({ ad: S(ad).replace(/\s+/g, ' ').trim(), bolge: S(bolge).replace(/\s+/g, ' ').trim() }); };
    (T.per || []).forEach(function (p) { ekle(p[0], p[1]); });
    var c1 = KT.C(T, 'kurye'), c2 = KT.C(T, 'kurye2'), cb = KT.C(T, 'kBolge'), bol = {};
    if (c1 >= 0 && cb >= 0) for (var i = 0; i < T.n; i++) { var k = T.k[c1][i], b = T.k[cb][i]; if (k >= 0 && b >= 0 && bol[k] == null) bol[k] = T.d[cb][b]; }
    if (c1 >= 0) T.d[c1].forEach(function (v, k2) { if (typeof v === 'string') ekle(v, bol[k2] || ''); });
    if (c2 >= 0) T.d[c2].forEach(function (v) { if (typeof v === 'string') ekle(v, ''); });
    L.sort(function (x, y) { return (x.bolge ? 0 : 1) - (y.bolge ? 0 : 1) || x.bolge.localeCompare(y.bolge, 'tr') || x.ad.localeCompare(y.ad, 'tr'); });
    return (T._.on.per = L);
  };
  /** [from, to] aralığındaki ürün taşıma görevleri: { adAnahtar: [ { i, gun, rol: 1 | 2 } ] } */
  KT.mihGorevler = function (T, from, to) {
    var G = {}, c1 = KT.C(T, 'kurye'), c2 = KT.C(T, 'kurye2'), ekle = function (ad, i, g, rol) { var f = bk(ad); if (f) (G[f] = G[f] || []).push({ i: i, gun: g, rol: rol }); };
    for (var i = 0; i < T.n; i++) {
      var g = gunNo(KT.alan(T, i, 'tast'));
      if (g == null || g < from || g > to) continue;
      if (c1 >= 0) ekle(KT.al(T, i, c1), i, g, 1);
      if (c2 >= 0) ekle(KT.al(T, i, c2), i, g, 2);
    }
    return G;
  };
  /** haftanın ürün taşımaları: taşıma tarihi aralıkta olanlar ve taşıma tarihi girilmemiş, toplaması aralığa düşen (iptal edilmemiş) iş emirleri
   *  [ { i, gun, tarihli, top, atanan (0–2), teslim } ] */
  KT.mihTasimalar = function (T, from, to, bolge) {
    var out = [], b = bolge == null || bolge === '' ? null : +bolge;
    for (var i = 0; i < T.n; i++) {
      if (b != null && KT.bolge(T, i) !== b) continue;
      var a = function (k) { return KT.alan(T, i, k); }, tast = gunNo(a('tast')), teslim = !bosMu(a('teslim')), toplandi = !bosMu(a('toplandi'));
      var rt = gunNo(a('rtop')), top = rt != null ? rt : gunNo(a('top')), ie = rt != null ? ieKod(a('rtie')) : ieKod(a('tie')), t2 = gunNo(a('top2'));
      var gun = tast != null ? tast : (top != null && (toplandi || !ie) && !teslim ? (t2 != null ? t2 : top) : null);
      if (gun == null || gun < from || gun > to) continue;
      out.push({ i: i, gun: gun, tarihli: tast != null, top: top, atanan: (bosMu(a('kurye')) ? 0 : 1) + (bosMu(a('kurye2')) ? 0 : 1), teslim: teslim });
    }
    return out.sort(function (x, y) { return x.gun - y.gun || x.i - y.i; });
  };
  /** ürün taşıma ataması: o = { tast, kurye, kurye2, vasita } (verilmeyen alan değişmez) · personel atanınca ÜRÜN TAŞIMA PLANI YAPILDI = EVET */
  KT.mihAta = function (T, i, o) {
    var V = {}, C = function (a) { return KT.C(T, a); }, koy = function (a, v) { if (C(a) >= 0 && v !== undefined) V[C(a)] = bosMu(v) ? null : v; };
    koy('tast', o.tast); koy('kurye', o.kurye); koy('kurye2', o.kurye2); koy('vasita', o.vasita);
    var son = function (a, v) { return v !== undefined ? v : KT.alan(T, i, a); }, varMi = !bosMu(son('kurye', o.kurye)) || !bosMu(son('kurye2', o.kurye2)) || !bosMu(son('tast', o.tast));
    if (C('tasPlan') >= 0) { if (varMi && bosMu(KT.alan(T, i, 'tasPlan'))) V[C('tasPlan')] = 'EVET'; else if (!varMi && bosMu(KT.alan(T, i, 'toplandi'))) V[C('tasPlan')] = null; }
    // BÖLGE ADI: 1. kuryenin bölgesi (dosyada formülse Excel hesaplar, uygulamada hemen gösterilir; formül değilse yazılır)
    var cb = C('kBolge'), bolge, bolgeVar = false;
    if (cb >= 0 && o.kurye !== undefined) { bolgeVar = true; bolge = null; var f = bk(o.kurye); if (f) KT.mihPersonel(T).forEach(function (p) { if (bk(p.ad) === f && p.bolge) bolge = p.bolge; }); }
    var formul = cb >= 0 && (T.fm[cb] === 1 || KT.formulMu(T, i, cb));
    if (bolgeVar && !formul) V[cb] = bolge;
    var r = KT.kaydet(T, i, V);
    if (bolgeVar && formul) { T.k[cb][i] = bolge == null ? -1 : kod(T, cb, bolge); T._.v++; T._.on = {}; }
    return r;
  };

  /* ---------------- Mihmandarlık: haftalık plan, takvim, donör kartı ---------------- */
  var gunNo = function (v) { return isNum(v) && v > 20000 && v < 80000 ? Math.floor(v) : null; };
  /** [from, to] aralığındaki işler: { i, gun, tip: 'sk' | 'top' | 'top2' | 'tas' | 'teslim', durum, plansiz } · iptal edilen toplama ve SK alınmaz */
  KT.mihOlaylar = function (T, from, to, bolge) {
    var out = [], b = bolge == null || bolge === '' ? null : +bolge, ekle = function (i, g, tip, o) { if (g != null && g >= from && g <= to) { o = o || {}; o.i = i; o.gun = g; o.tip = tip; out.push(o); } };
    for (var i = 0; i < T.n; i++) {
      if (b != null && KT.bolge(T, i) !== b) continue;
      var a = function (k) { return KT.alan(T, i, k); }, toplandi = !bosMu(a('toplandi')), teslim = !bosMu(a('teslim'));
      // sağlık kontrolü: geçerli tarih (son SK; yoksa revize, yoksa ilk); iptal ya da vazgeçme işlenmişse alınmaz
      var sk = gunNo(a('sonsk')) != null ? gunNo(a('sonsk')) : gunNo(a('rsk')) != null ? gunNo(a('rsk')) : gunNo(a('sk')), skIe = ieKod(a('ski'));
      if (sk != null && skIe !== 1 && skIe !== 3) ekle(i, sk, 'sk', { durum: fold(a('skg')) === 'evet' ? 'tamam' : fold(a('skg')).indexOf('bekl') === 0 || bosMu(a('skg')) ? 'bekliyor' : 'diger' });
      // toplama: revize tarih varsa o; iptal edilmiş ya da ertelenip yeni tarihi girilmemişse alınmaz
      var rt = gunNo(a('rtop')), t0 = gunNo(a('top')), top = rt != null ? rt : t0, ie = rt != null ? ieKod(a('rtie')) : ieKod(a('tie'));
      if (top != null && (toplandi || !ie)) ekle(i, top, 'top', { durum: toplandi ? 'tamam' : 'bekliyor', plansiz: !toplandi && bosMu(a('tasPlan')) && gunNo(a('tast')) == null });
      if (gunNo(a('top2')) != null && (toplandi || !ie)) ekle(i, gunNo(a('top2')), 'top2', { durum: toplandi ? 'tamam' : 'bekliyor' });
      if (gunNo(a('tast')) != null) ekle(i, gunNo(a('tast')), 'tas', { durum: teslim ? 'tamam' : 'bekliyor' });
      var tt = gunNo(a('teslimT')); if (tt != null && tt !== gunNo(a('tast'))) ekle(i, tt, 'teslim', { durum: teslim ? 'tamam' : 'bekliyor' });
    }
    var SIRA = { sk: 0, top: 1, top2: 2, tas: 3, teslim: 4 };
    return out.sort(function (x, y) { return x.gun - y.gun || SIRA[x.tip] - SIRA[y.tip] || x.i - y.i; });
  };
  /** donör kartındaki süreç adımları: [ { k, ad, durum: 'tamam' | 'bekliyor' | 'sorun' | 'yok', ana, alt, bolum } ] · bolum: kayıt kartındaki bölüm sırası */
  KT.mihAdimlar = function (T, i, today) {
    var a = function (k) { return KT.alan(T, i, k); }, st = function (k) { return S(a(k)).trim(); }, tr = function (k) { var g = gunNo(a(k)); return g != null ? DT.fmt(g) : st(k); };
    var bol = {}, B = KT.alanlar(T); B.forEach(function (b, j) { b.alan.forEach(function (x) { bol[x.c] = j; }); });
    var bolum = function (k) { var c = KT.C(T, k); return c >= 0 && bol[c] != null ? bol[c] : 0; }, L = [], kat = function () { return Array.prototype.filter.call(arguments, Boolean).join(' · '); };
    L.push({ k: 'talep', ad: 'Talep', durum: a('talep') != null ? 'tamam' : 'yok', ana: a('talep') != null ? tr('talep') : 'tarih yok', alt: kat(st('cesit') && basHarf(st('cesit')), st('yontem') && basHarf(st('yontem')), st('yurt') && basHarf(st('yurt'))), bolum: bolum('talep') });
    var sk = a('sonsk') != null ? 'sonsk' : a('rsk') != null ? 'rsk' : 'sk', skIe = ieKod(a('ski')), skg = fold(a('skg'));
    L.push({ k: 'sk', ad: 'Sağlık kontrolü', durum: skIe === 1 || skIe === 3 ? 'sorun' : skg === 'evet' ? 'tamam' : a(sk) != null ? 'bekliyor' : 'yok', ana: a(sk) != null ? tr(sk) : 'tarih yok',
      alt: kat(st('skg') && 'Gidildi mi: ' + basHarf(st('skg')), st('ski') && basHarf(st('ski')), st('skiN') && basHarf(st('skiN')), st('tm')), bolum: bolum('sk') });
    var sds = st('sds'), sf = fold(sds);
    L.push({ k: 'sds', ad: 'Sağlık değerlendirme', durum: !sds ? 'yok' : sf === 'uygun' ? 'tamam' : sf.indexOf('ertele') >= 0 ? 'bekliyor' : 'sorun', ana: sds ? basHarf(sds) : 'sonuç girilmemiş', alt: kat(st('sdsN') && basHarf(st('sdsN')), st('idm') && 'IDM tekrarı: ' + basHarf(st('idm'))), bolum: bolum('sds') });
    if (KT.C(T, 'gcsf') >= 0) L.push({ k: 'gcsf', ad: 'G-CSF', durum: a('gcsf') != null ? (gunNo(a('gcsf')) != null && gunNo(a('gcsf')) > today ? 'bekliyor' : 'tamam') : 'yok', ana: a('gcsf') != null ? tr('gcsf') : 'başlama tarihi yok', alt: st('gcsfYer'), bolum: bolum('gcsf') });
    var rt = gunNo(a('rtop')), top = rt != null ? 'rtop' : 'top', ie = rt != null ? ieKod(a('rtie')) : ieKod(a('tie')), toplandi = !bosMu(a('toplandi'));
    L.push({ k: 'top', ad: 'Ürün toplama', durum: toplandi ? 'tamam' : ie === 1 || ie === 3 ? 'sorun' : a(top) != null ? 'bekliyor' : 'yok', ana: a(top) != null ? tr(top) + (rt != null ? ' (revize)' : '') : 'tarih yok',
      alt: kat(toplandi && 'Toplandı', st(rt != null ? 'rtie' : 'tie') && basHarf(st(rt != null ? 'rtie' : 'tie')), rt == null && st('tieN') && basHarf(st('tieN')), a('top2') != null && 'İkinci gün ' + tr('top2'), rt != null && a('top') != null && 'ilk tarih ' + tr('top')), bolum: bolum('top') });
    var teslim = !bosMu(a('teslim'));
    L.push({ k: 'tas', ad: 'Ürün taşıma', durum: teslim ? 'tamam' : a('tast') != null || !bosMu(a('tasPlan')) ? 'bekliyor' : 'yok', ana: a('tast') != null ? tr('tast') : !bosMu(a('tasPlan')) ? 'plan yapıldı, tarih yok' : 'plan yapılmadı',
      alt: kat(st('kurye') && 'Kurye: ' + st('kurye') + (st('kurye2') ? ' / ' + st('kurye2') : ''), st('vasita') && basHarf(st('vasita')), st('kBolge')), bolum: bolum('tast') });
    L.push({ k: 'teslim', ad: 'Teslim', durum: teslim ? 'tamam' : 'yok', ana: teslim ? (a('teslimT') != null ? tr('teslimT') : 'teslim edildi') : 'teslim edilmedi', alt: kat(st('nm'), st('nmIl'), st('sicak') && 'Ürün sıcaklığı ' + st('sicak')), bolum: bolum('teslim') });
    return L;
  };
  /** aynı alandaki (barkod, hasta kodu…) öbür kayıtlar, yeni tarih üstte */
  KT.ayniOlan = function (T, i, alan) {
    var c = KT.C(T, alan), k = c >= 0 ? T.k[c][i] : -1, out = [];
    if (k < 0) return out;
    for (var j = 0; j < T.n; j++) if (j !== i && T.k[c][j] === k) out.push(j);
    var tc = KT.C(T, KT.TANIM[T.tur].tarih);
    return out.sort(function (x, y) { return (KT.al(T, y, tc) || 0) - (KT.al(T, x, tc) || 0); });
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
      if (!bosMu(g('neden')) && bosMu(g('durum'))) uyari.push('Vazgeçme / inaktivasyon nedeni var, ' + (KT.C(T, 'durum') >= 0 ? T.H[KT.C(T, 'durum')] : 'Durum') + ' boş');
      var eS = root.ES, cS = { durum: g('durum'), neden: g('neden') };
      if (eS && eS.sonucAd(cS.durum) !== eS.sonuc(cS) && !(i >= 0 && ayni(KT.alan(T, i, 'durum'), cS.durum) && ayni(KT.alan(T, i, 'neden'), cS.neden))) uyari.push('Neden Tıbbi Red: kayıt Vazgeçme değil, Sistem İnaktivasyonu sayılır');
      if (esit(g('ndurum'), 'Alındı') && g('nalim') == null) uyari.push('Numune “Alındı” ama alım tarihi yok');
    } else if (T.tur === 'mih') {
      sira('talep', 'top', 'Ürün toplama tarihi talep tarihinden önce');
      sira('top', 'tast', 'Ürün taşıma tarihi toplama tarihinden önce');
      sira('tast', 'teslimT', 'Teslim tarihi taşıma tarihinden önce');
      if (!bosMu(g('toplandi')) && g('top') == null && g('rtop') == null) uyari.push('Toplama Durumu dolu ama toplama tarihi yok');
    } else {
      var tu = g('tutar');
      if (isNum(tu) && tu === 0) hata.push('TUTAR sıfır olamaz');
      else if (isNum(tu) && tu < 0 && !(i >= 0 && ayni(KT.alan(T, i, 'tutar'), tu))) uyari.push('TUTAR eksi: iade ya da düzeltme kaydı olarak yazılacak');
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
    if (T.vk && root.VK && root.VK.turet) { root.VK.turet(T, i, { yaz: function (c, v) { if (c >= 0) yazHucre(T, i, c, v, true); } }); T._.v++; T._.on = {}; return; }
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
      var sessiz, sessizVar = false;
      if (c3 >= 0) {
        var eskiT = KT.al(T, i, c2) != null ? KT.al(T, i, c2) : KT.al(T, i, c1), yeniSk = c2 in V ? V[c2] : KT.al(T, i, c2), yeniT = yeniSk != null ? yeniSk : (c1 in V ? V[c1] : KT.al(T, i, c1));
        var mevcut = KT.al(T, i, c3), elle = c3 in V && V[c3] != null && !ayni(V[c3], mevcut);
        if (!T.fm[c3]) { if ((c1 in V || c2 in V) && !elle && (mevcut == null || ayni(mevcut, eskiT))) V[c3] = yeniT; }
        else if (!elle) {   // formüllü geçerli SK tarihi: elle değiştirilmediyse Excel hesaplar; uygulamada SK tarihiyle birlikte gösterilir
          delete V[c3];
          if (c1 in V && KT.formulMu(T, i, c3) && !(T.deg[i] && T.deg[i][c3]) && (mevcut == null || ayni(mevcut, eskiT))) { sessiz = yeniT; sessizVar = true; }
        }
      }
    }
    Object.keys(V).forEach(function (c) { c = +c; if (c >= 0 && c < T.nc && yazilir(T, c) && !(T.fm[c] && V[c] == null) && yazHucre(T, i, c, V[c], true)) n++; });
    if (sessizVar) T.k[c3][i] = sessiz == null ? -1 : kod(T, c3, sessiz);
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
    var deg = {}, yeni = [], ustune = {};
    Object.keys(T._.uy).forEach(function (c) { if (T.fm[c] || (T.fz && T.fz[c])) ustune[+c + 1] = 1; });
    Object.keys(T.deg).forEach(function (i) { var o = {}; Object.keys(T.deg[i]).forEach(function (c) { if (yazilir(T, +c)) o[+c + 1] = T.deg[i][c][1]; }); deg[T.sat[i]] = o; });
    for (var i = T.n0; i < T.n; i++) {
      var y = {}, hz = (T.hz && T.hz[KT.satir(T, i)]) || null;
      for (var c = 0; c < T.nc; c++) { var v = KT.al(T, i, c); if (v != null && yazilir(T, c)) y[c + 1] = v; else if (v == null && hz && hz[c] != null && yazilir(T, c) && !T.fm[c]) y[c + 1] = null; }   // satırda önceden duran, kullanıcının sildiği değer boşaltılır
      yeni.push(y);
    }
    return { sayfa: T.sayfa, sonSatir: T.sonSatir, deg: deg, yeni: yeni, ustune: ustune };
  };
  /** Excel'e yazıldıktan sonra: yazılan dosya yeni temel olur (değişiklik listesi boşalır, yeni kayıtlar satır numarası alır) */
  KT.temelYap = function (T, dosyaAd) {
    var c, i;
    // elle değer yazılan formül hücreleri artık formül değil; yeni kayıtlar formüllü sütunda formül taşır (elle yazılmadıysa)
    if (T.fz) for (c = 0; c < T.nc; c++) if (T.fz[c]) { Object.keys(T.deg).forEach(function (k) { if (T.deg[k][c]) T.fz[c][+k] = 0; }); for (i = T.n0; i < T.n; i++) T.fz[c][i] = KT.al(T, i, c) != null && T._.uy[c] ? 0 : 1; }
    for (i = T.n0; i < T.n; i++) { T.sat[i] = T.sonSatir + 1 + (i - T.n0); if (T.hz) delete T.hz[T.sat[i]]; }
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
    // tablonun sayfası GM okuyucusuna bilinen adıyla verilir (ANA SAYFA → URUN_TASIMA) ve başlıklar programın tanıdığı adlarla
    var kanon = KT.TANIM[T.tur].sayfa[0], adlar = wb ? wb.sheetNames.filter(function (n) { return n !== T.sayfa && n !== kanon; }) : [], HB = T.HK || T.H;
    adlar.push(kanon);
    return {
      sheetNames: adlar,
      has: function (n) { return n === kanon || n === T.sayfa || !!(wb && wb.has(n)); },
      sheet: function (n, o) { return wb ? wb.sheet(n, o) : Promise.resolve(null); },
      eachRow: function (name, opt, cb) {
        if (name !== T.sayfa && name !== kanon) return wb ? wb.eachRow(name, opt, cb) : Promise.resolve(-1);
        opt = opt || {};
        var minR = opt.minRow || 1, maxR = opt.maxRow || Infinity, maxC = Math.min(opt.maxCol || T.nc, T.nc), say = 0, c;
        if (T.bas >= minR && T.bas <= maxR) { var hc = {}; for (c = 0; c < maxC; c++) if (HB[c]) hc[c + 1] = HB[c]; say++; if (cb(T.bas, hc) === false) return Promise.resolve(say); }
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
      if (!wb && eski) ['butce', 'aylikRapor', 'sarf', 'dosyaKontrol', 'yillik', 'vk'].forEach(function (a) { if (eski[a] != null && D[a] == null) D[a] = eski[a]; });
      if (ds.deg || ds.yeni || T.yazildi) D.uygulama = { deg: ds.deg, yeni: ds.yeni };
      return D;
    });
  };

  root.KT = KT;
})(typeof window !== 'undefined' ? window : globalThis);
