/*
 * Donör Takip · Genel Müdürlük (Türkiye geneli) – Genel Müdürlük Excel dosyalarından
 *
 * Bölge uygulaması bir bölgenin Excel dosyasından kuruldu; Türkiye Geneli de Genel Müdürlüğün üç dosyasından kurulur:
 *   1. Eşleşme tablosu (ANA TABLO): bütün Türkiye'nin eşleşme talepleri, numune, DTL teslimi ve sonuç.
 *   2. Mihmandarlık – Ürün Taşıma (URUN_TASIMA): sağlık kontrolü, G-CSF, toplama, ürün taşıma ve teslim.
 *   3. Mali İşler Takip (GİDER; Gelir-Gider Raporu, Aylık Rapor, Aylık Tıbbi Sarf): giderler, bütçe, birim maliyetler.
 * Her dosya başlık adlarından tanınır (sütun sırası değişse de okunur), bölgelere ayrılır ve sıkı bir sütun deposuna yazılır.
 *
 * KVKK · veri en aza indirme: bağışçı adı soyadı, hasta kodu, notlar ve serbest metin açıklamalar DEPOYA ALINMAZ.
 * Giderdeki bağışçı adı yalnız “kaç farklı bağışçı” sayımı için sıra numarasına çevrilir; kurye adları da sıra numarasıdır.
 * Kalan tek kimlik bağışçının barkodudur (Unit No): eşleşme ile mihmandarlık kaydını bağlamak için gerekir.
 *
 * Depo (GM.TUR, surum 1): { tur, surum, es, mih, mali } · her bölüm: { dosya, zaman, n, k: { sütun: [değerler] }, s: { sütun: [etiketler] }, … }
 * Sözlüklü sütunlarda değer etiketin sıra numarasıdır (-1: boş); tarihler Excel seri günüdür (DT ile aynı).
 * Bu dosya DOM kullanmaz; Node'da da çalışır (tests/gm.test.js).
 */
(function (root) {
  'use strict';
  var DT = root.DT, GM = {};
  var S = function (v) { return v == null ? '' : String(v); };
  var fold = DT.fold, xtrim = DT.xtrim;
  var bk = function (s) { return fold(xtrim(S(s))).replace(/\s+/g, ' '); };
  var isNum = function (v) { return typeof v === 'number' && isFinite(v); };
  var r2 = function (v) { return Math.round(v * 100) / 100; };

  GM.SURUM = 1;
  GM.TUR = 'DonorTakip.TurkiyeVerisi';
  GM.DOSYA = 'DT_Turkiye_Verisi.json';
  GM.AD = { es: 'Eşleşme tablosu', mih: 'Mihmandarlık – Ürün Taşıma', mali: 'Mali İşler Takip' };

  /* ---------------- bölgeler ---------------- */
  // 0–17: 18 bölge kan merkezi (DT.MERKEZLER sırası) · 18: Kan Hizmetleri (Genel Müdürlük) · 19: diğer (firma, bakanlık, tanınmayan)
  GM.BOLGE = DT.MERKEZLER.map(function (r, i) { return { i: i, kod: r[2], ad: r[1].replace(' Bölge Kan Merkezi', ''), tam: r[1] }; });
  GM.B_GM = 18; GM.B_DIGER = 19; GM.NB = 20;
  GM.BOLGE.push({ i: 18, kod: 'GM', ad: 'Kan Hizmetleri', tam: 'Kan Hizmetleri (Genel Müdürlük)' }, { i: 19, kod: 'DIGER', ad: 'Diğer', tam: 'Diğer (firma, bakanlık)' });
  var bAnahtar = {};
  GM.BOLGE.slice(0, 18).forEach(function (b) { bAnahtar[fold(b.ad)] = b.i; });
  bAnahtar[fold('Güney Batı')] = bAnahtar[fold('Güney Batı Anadolu')];
  bAnahtar[fold('Güneydoğu')] = bAnahtar[fold('Güney Doğu')];
  bAnahtar[fold('Güneybatı')] = bAnahtar[fold('Güney Batı Anadolu')];
  ['Güneybatı Anadolu', 'G.Batı Anadolu', 'G. Batı Anadolu'].forEach(function (a) { bAnahtar[fold(a)] = bAnahtar[fold('Güney Batı Anadolu')]; });   // SAP’deki kâr merkezi adları
  /** “EGE KHBM”, “Ege BKM”, “Ege GVM”, “Ege Bölge Kan Merkezi” → bölge sırası; boşsa -1 */
  GM.bolgeIdx = function (v) {
    var t = fold(xtrim(S(v))).replace(/bölge kan merkezi/g, ' ').replace(/(^|\s)(khbm|bkm|gvm|kbm)(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();
    if (!t) return -1;
    if (t in bAnahtar) return bAnahtar[t];
    if (t === fold('kan hizmetleri') || t === fold('genel müdürlük') || t === fold('genel müdürlük (kan hizmetleri)')) return GM.B_GM;   // son yazım: veri kaynağındaki ad
    return GM.B_DIGER;
  };

  /* ---------------- sözlük ve başlık yardımcıları ---------------- */
  function Sozluk() { this.L = []; this.M = Object.create(null); }
  Sozluk.prototype.i = function (v) {
    v = xtrim(S(v)).replace(/\s+/g, ' ');
    if (!v) return -1;
    var k = fold(v);
    if (k in this.M) return this.M[k];
    this.L.push(v);
    return (this.M[k] = this.L.length - 1);
  };
  // başlık satırı → { anahtar: sütunNo }; anahtar bk(başlık)
  function baslikHaritasi(hucre) { var m = {}; Object.keys(hucre).forEach(function (c) { var k = bk(hucre[c]); if (k && !(k in m)) m[k] = +c; }); return m; }
  // adaylardan ilk uyan sütun; aday '^' ile başlarsa “şununla başlar” anlamına gelir
  function sutunBul(H, adaylar) {
    for (var q = 0; q < adaylar.length; q++) {
      var a = adaylar[q], on = a.charAt(0) === '^', k = bk(on ? a.slice(1) : a);
      if (!on) { if (k in H) return H[k]; continue; }
      var ks = Object.keys(H);
      for (var j = 0; j < ks.length; j++) if (ks[j].indexOf(k) === 0) return H[ks[j]];
    }
    return null;
  }
  function esle(H, tanim) { var o = {}, eksik = []; Object.keys(tanim).forEach(function (a) { o[a] = sutunBul(H, tanim[a]); if (o[a] == null) eksik.push(a); }); o._eksik = eksik; return o; }
  var tarih = function (v) { return isNum(v) ? (v >= 1 && v < 110000 ? Math.floor(v) : null) : (v == null || v === '' ? null : DT.parseDateText(S(v))); };
  var sayi = function (v) { return isNum(v) ? v : (v == null || v === '' ? null : (isFinite(+S(v).replace(',', '.')) ? +S(v).replace(',', '.') : null)); };
  var esit = function (v, t) { return fold(xtrim(S(v))) === fold(t); };
  // başlık satırını bulur: ilk 12 satırda verilen başlıklardan en az ikisini taşıyan satır
  function baslikSatiri(wb, sayfa, isaretler) {
    var bulunan = null;
    return wb.eachRow(sayfa, { maxRow: 12, maxCol: 80 }, function (r, c) {
      var H = baslikHaritasi(c), say = isaretler.filter(function (a) { return sutunBul(H, [a]) != null; }).length;
      if (say >= Math.min(2, isaretler.length)) { bulunan = { r: r, H: H }; return false; }
    }).then(function () { return bulunan; });
  }

  /* ---------------- dosyayı tanıma ---------------- */
  var sayfaBul = function (N, ad) { var k = bk(ad); for (var i = 0; i < N.length; i++) if (bk(N[i]) === k) return N[i]; return null; };
  /** çalışma kitabı hangi Genel Müdürlük dosyası · 'es' | 'mih' | 'mali' | null (yalnız sayfa adlarına bakar; kesin karar okurken verilir) */
  GM.tani = function (sayfaAdlari) {
    if (root.VK && root.VK.tani(sayfaAdlari)) return null;   // veri kaynağı çalışma kitabı üç tabloyu birden taşır: ayrı yoldan alınır (js/veri-kaynagi.js)
    if (sayfaBul(sayfaAdlari, 'URUN_TASIMA') || sayfaBul(sayfaAdlari, 'ÜRÜN TAŞIMA')) return 'mih';
    if (sayfaBul(sayfaAdlari, 'GİDER') || sayfaBul(sayfaAdlari, 'Gider.kök')) return 'mali';   // Gider.kök: Mali İşler’in Power BI’a bağlı çalışma kitabı
    if (sayfaBul(sayfaAdlari, 'ANA TABLO')) return 'es';
    return null;
  };

  /* ================= 1. EŞLEŞME (ANA TABLO) ================= */
  // İki biçim tanınır (adaylar sırayla denenir): Genel Müdürlük dosyası ve Koordinasyon’un 2026 TÜRKİYE EŞLEŞME TABLOSU
  // (Bağışta Bulunulan GVM, Durum, Konfirmasyon Numunesi Alındı / Alınmadı Tarihi, DTL Teslim Tarihi, Vazgeçme / İnaktivasyon Nedenleri, Red Durumu).
  var ES_SUTUN = {
    unit: ['Bağışçı Unit No', 'Barkod Numarası', 'Unit No'], bolge: ['Bağışta Bulunulan KHBM', '^Bağışta Bulunulan KHBM', 'KHBM', 'Bağışta Bulunulan GVM', '^Bağışta Bulunulan GVM'],
    cins: ['Cinsiyet'], dy: ['Doğum Yılı'], il: ['Bağışta Bulunulan il'], devir: ['Devir Durumu'], dbolge: ['Devir Yapılan KHBM'], dtar: ['Devir Tarihi'],
    hturu: ['Hasta Türü'], talep: ['Talep Tarihi'], ndurum: ['^Konfirmasyon Numunesi Durum'], nalim: ['^Konfirmasyon Numunesi Alım Tarih', '^Korfirmasyon Numunesi Alım Tarih', '^Konfirmasyon Numunesi Alındı'],
    nteslim: ['^Konfirmasyon Numunesi Teslim Tarih', 'DTL Teslim Tarihi'], durum: ['Durum Nedenleri', 'Durum'], dtarih: ['Durum Tarih', 'Durum Tarihi'],
    neden: ['^Vazgeçme / Sistem İnaktivasyon Neden', '^Vazgeçme / İnaktivasyon Neden'], red: ['^Vazgeçme / Sistem İnaktivasyon Durum', 'Red Durumu'],
    yas: ['Bağışçı Yaşı', '^Bağışçı Yaşı'], vk: ['Veri Kontrol'], son: ['Son Durum']
  };
  var ES_ZORUNLU = ['unit', 'bolge', 'talep', 'ndurum', 'durum'];
  // Donör Profili (js/profil.js) için bağışçının kişisel olmayan özellikleri: nüfusa kayıtlı il, öğrenim, meslek, toplam kan bağışı.
  // Dosyada olmayan sütun saklanmaz; veri kaynağında bunlar BAĞIŞÇI sayfasındadır (GM.profilEkle).
  var ES_PROFIL = { nil: ['Nüfusa Kayıtlı İl', '^Nüfusa Kayıtlı İl'], ogr: ['^Öğrenim Durumu'], mes: ['^Meslek'], don: ['^Toplam Donasyon', '^Toplam Bağış', '^Toplam Kan Bağışı'] };
  // “Seçiniz”: açılır listenin seçilmemiş hâli. Boş hücre demektir; yalnız “Seçiniz” yazan şablon satırları kayıt sayılmaz.
  GM.secilmemis = function (v) { return typeof v === 'string' && /^\s*seçiniz\s*$/i.test(v.replace(/İ/g, 'i').replace(/I/g, 'ı').replace(/ı/g, 'i')); };
  GM.ES_SON = { sonucYok: 'DTL Teslim Edildi – Sonuç Girilmemiş', bekT: 'Numune Alındı – Teslim Bekleniyor', bekN: 'Numune Bekleniyor', alinmadi: 'Numune Alınmadı – Durum Girilmemiş', yok: 'Durum Girilmemiş' };

  GM.esOku = function (wb, o) {
    o = o || {};
    var sayfa = sayfaBul(wb.sheetNames, 'ANA TABLO');
    if (!sayfa) return Promise.reject(new Error('ANA TABLO sayfası yok'));
    var D = { dosya: S(o.dosya), zaman: o.zaman || Date.now(), n: 0, k: {}, s: {}, uyari: [], dosyaKontrol: null };
    var K = D.k, sz = {};
    ['unit', 'bolge', 'dbolge', 'devir', 'cins', 'dy', 'yas', 'il', 'hturu', 'talep', 'ndurum', 'nalim', 'nteslim', 'durum', 'dtarih', 'neden', 'red', 'dtar', 'vk', 'son'].forEach(function (a) { K[a] = []; });
    ['cins', 'il', 'hturu', 'ndurum', 'durum', 'neden', 'red', 'vk', 'son'].forEach(function (a) { sz[a] = new Sozluk(); });
    var taninmayan = {};
    return baslikSatiri(wb, sayfa, ['Bağışçı Unit No', 'Talep Tarihi', 'Durum Nedenleri', 'Bağışta Bulunulan KHBM', 'Bağışta Bulunulan GVM']).then(function (bs) {
      if (!bs) throw new Error('ANA TABLO’da başlık satırı bulunamadı (Bağışçı Unit No, Talep Tarihi, Durum Nedenleri)');
      var C = esle(bs.H, ES_SUTUN), eksik = C._eksik.filter(function (a) { return ES_ZORUNLU.indexOf(a) >= 0; });
      if (eksik.length) throw new Error('ANA TABLO’da gerekli sütun yok: ' + eksik.map(function (a) { return ES_SUTUN[a][0].replace('^', ''); }).join(', '));
      D.sutunYok = C._eksik.filter(function (a) { return ES_ZORUNLU.indexOf(a) < 0; });
      var P = esle(bs.H, ES_PROFIL), pv = Object.keys(ES_PROFIL).filter(function (a) { return P[a] != null; });
      pv.forEach(function (a) { K[a] = []; if (a !== 'don') sz[a] = new Sozluk(); });
      var al = function (c, a) { var v = C[a] == null ? null : c[C[a]]; return GM.secilmemis(v) ? null : v; };
      return wb.eachRow(sayfa, { minRow: bs.r + 1, maxCol: 60 }, function (r, c) {
        var unit = xtrim(S(al(c, 'unit'))), talep = tarih(al(c, 'talep')), bolgeY = al(c, 'bolge');
        if (!unit && talep == null && !xtrim(S(bolgeY))) return;   // boş şablon satırı
        var b = GM.bolgeIdx(bolgeY);
        if (b === GM.B_DIGER) taninmayan[xtrim(S(bolgeY))] = 1;
        K.unit.push(unit); K.bolge.push(b);
        var db = GM.bolgeIdx(al(c, 'dbolge'));
        K.dbolge.push(db);
        K.devir.push(esit(al(c, 'devir'), 'Devir') ? 1 : 0);
        K.cins.push(sz.cins.i(al(c, 'cins')));
        var dy = sayi(al(c, 'dy')); K.dy.push(dy != null && dy > 1900 && dy < 2100 ? Math.round(dy) : null);
        // yaş: dosyada yoksa talep yılı − doğum yılı (veri kaynağındaki “Bağışçı Yaşı (talep yılı)” ile aynı tanım)
        var yas = sayi(al(c, 'yas')); if (yas == null && talep != null && K.dy[D.n] != null) yas = DT.year(talep) - K.dy[D.n];
        K.yas.push(yas != null && yas >= 0 && yas < 120 ? Math.round(yas) : null);
        K.il.push(sz.il.i(al(c, 'il')));
        K.hturu.push(sz.hturu.i(al(c, 'hturu')));
        K.talep.push(talep);
        K.ndurum.push(sz.ndurum.i(al(c, 'ndurum')));
        K.nalim.push(tarih(al(c, 'nalim')));
        K.nteslim.push(tarih(al(c, 'nteslim')));
        K.durum.push(sz.durum.i(al(c, 'durum')));
        K.dtarih.push(tarih(al(c, 'dtarih')));
        K.neden.push(sz.neden.i(al(c, 'neden')));
        K.red.push(sz.red.i(al(c, 'red')));
        K.dtar.push(tarih(al(c, 'dtar')));
        var vkv = al(c, 'vk'); K.vk.push(sz.vk.i(esit(vkv, 'UYGUN') ? '' : vkv));   // veri kaynağı temiz kayda “UYGUN” yazar: uyarı sayılmaz
        K.son.push(sz.son.i(al(c, 'son')));
        pv.forEach(function (a) { var v = c[P[a]]; if (GM.secilmemis(v)) v = null; if (a === 'don') { v = sayi(v); K.don.push(v != null && v >= 0 ? Math.round(v) : null); } else K[a].push(sz[a].i(v)); });
        D.n++;
      });
    }).then(function () {
      Object.keys(sz).forEach(function (a) { D.s[a] = sz[a].L; });
      if (!D.n) throw new Error('ANA TABLO’da kayıt bulunamadı');
      var tn = Object.keys(taninmayan).filter(Boolean);
      if (tn.length) D.uyari.push('Tanınmayan bölge adı: ' + tn.slice(0, 5).join(', '));
      // dosyanın kendi Kontrol sayfası varsa oradaki kayıt sayısı (mutabakat için)
      var ks = sayfaBul(wb.sheetNames, 'Kontrol');
      if (!ks) return D;
      return wb.eachRow(ks, { maxRow: 80, maxCol: 3 }, function (r, c) {
        if (esit(c[1], 'ANA TABLO kayıt sayısı') && sayi(c[2]) != null) D.dosyaKontrol = sayi(c[2]);
      }).then(function () { return D; });
    });
  };

  /** veri kaynağının BAĞIŞÇI tablosundan (VK) eşleşme bölümüne profil sütunlarını ekler: nüfus ili, öğrenim, meslek, toplam kan bağışı.
   *  Bağ bağışçı numarasıyla kurulur; ad soyad ve doğum tarihi alınmaz. Eşleşme tablosunda bu sütunlar zaten doluysa dokunmaz. */
  GM.profilEkle = function (D, kisi) {
    var V = root.VK; if (!D || !kisi || !V || D.k.ogr) return D;
    var c = { nil: V.C(kisi, 'NÜFUSA KAYITLI İL'), ogr: V.C(kisi, 'ÖĞRENİM DURUMU'), mes: V.C(kisi, 'MESLEK'), don: V.C(kisi, 'TOPLAM KAN BAĞIŞI (ADET)') }, sz = {}, K = D.k, i;
    ['nil', 'ogr', 'mes'].forEach(function (a) { sz[a] = new Sozluk(); K[a] = new Array(D.n); }); K.don = new Array(D.n);
    for (i = 0; i < D.n; i++) {
      var r = V.bul(kisi, K.unit[i]), d = r < 0 ? null : V.al(kisi, r, c.don);
      ['nil', 'ogr', 'mes'].forEach(function (a) { K[a][i] = r < 0 ? -1 : sz[a].i(V.al(kisi, r, c[a])); });
      K.don[i] = isNum(d) && d >= 0 ? Math.round(d) : null;
    }
    ['nil', 'ogr', 'mes'].forEach(function (a) { D.s[a] = sz[a].L; });
    return D;
  };

  /* ================= 2. MİHMANDARLIK – ÜRÜN TAŞIMA ================= */
  var MIH_SUTUN = {
    barkod: ['T00 BARKOD', 'BARKOD'], sira: ['AYNI BAĞIŞÇI SÜREÇ SIRASI'], yurt: ['YURT İÇİ/DIŞI'], yontem: ['YÖNTEM'], il: ['BAĞIŞÇININ ADRES İLİ'],
    talep: ['TALEBİN GELDİĞİ TARİH'], cesit: ['TALEP ÇEŞİDİ'], bolge: ['SÜRECİ TAKİP EDEN KHBM'], tm: ['TOPLAMA (AFEREZ) MERKEZİ'], tmil: ['TOPLAMA (AFEREZ) MERKEZİ İLİ'],
    sehir: ['ŞEHİR İÇİ/DIŞI'], sk: ['SK TARİHİ'], skg: ['SK GİDİLDİ Mİ?'], ski: ['SK İPTAL/ERTELEME/VAZGEÇME'], skn: ['SK İPTAL/ERTELEME/VAZGEÇME NEDENİ'],
    rsk: ['REVİZE SK TARİHİ'], rskg: ['REVİZE SK GİDİLDİ Mİ?'], rski: ['REVİZE SK İPTAL/ERTELEME/VAZGEÇME'], sonsk: ['SON SK TARİHİ'], sds: ['SAĞLIK DEĞERLENDİRME SONUCU'],
    idm: ['IDM TEKRARI'], gcsf: ['GCSF BAŞLAMA TARİHİ'], top: ['ÜRÜN TOPLAMA TARİHİ'], tie: ['ÜRÜN TOPLAMA ERTELEME/İPTAL'], tien: ['ÜRÜN TOPLAMA ERTELEME/İPTAL NEDENİ'],
    rtop: ['REVİZE ÜRÜN TOPLAMA TARİHİ'], rtie: ['REVİZE ÜRÜN TOPLAMA ERTELEME/İPTAL'], top2: ['İKİNCİ GÜN ÜRÜN TOPLAMA TARİHİ'], tast: ['ÜRÜN TAŞIMA TARİHİ'],
    kbolge: ['BÖLGE ADI'], k1: ['1. KURYE'], k2: ['2. KURYE (TESLİM EDEN)', '^2. KURYE'], nmil: ['NAKİL MERKEZİ İLİ'], nm: ['TESLİM NAKİL MERKEZİ'],
    tdurum: ['TOPLAMA DURUMU'], teslimt: ['TESLİM TARİHİ'], tesd: ['TESLİM DURUMU'], tsehir: ['ÜRÜN TAŞIMA ŞEHİR İÇİ/DIŞI'], vasita: ['VASITA']
  };
  var MIH_ZORUNLU = ['barkod', 'bolge', 'talep', 'tdurum'];
  var MIH_SOZLUK = ['yontem', 'il', 'cesit', 'tm', 'tmil', 'skg', 'ski', 'skn', 'rskg', 'rski', 'sds', 'tie', 'tien', 'rtie', 'nmil', 'nm', 'vasita'];
  var MIH_TARIH = ['talep', 'sk', 'rsk', 'sonsk', 'gcsf', 'top', 'rtop', 'top2', 'tast', 'teslimt'];

  GM.mihOku = function (wb, o) {
    o = o || {};
    var sayfa = sayfaBul(wb.sheetNames, 'URUN_TASIMA') || sayfaBul(wb.sheetNames, 'ÜRÜN TAŞIMA');
    if (!sayfa) return Promise.reject(new Error('URUN_TASIMA sayfası yok'));
    var D = { dosya: S(o.dosya), zaman: o.zaman || Date.now(), n: 0, k: {}, s: {}, uyari: [], kuryeSayisi: 0 };
    var K = D.k, sz = {}, kurye = new Sozluk(), taninmayan = {};
    Object.keys(MIH_SUTUN).forEach(function (a) { K[a] = []; });
    ['yurtDisi', 'sehirDisi', 'toplandi', 'teslim', 'tasSehirDisi'].forEach(function (a) { K[a] = []; });
    ['yurt', 'sehir', 'tdurum', 'tesd', 'tsehir'].forEach(function (a) { delete K[a]; });
    MIH_SOZLUK.forEach(function (a) { sz[a] = new Sozluk(); });
    return baslikSatiri(wb, sayfa, ['T00 BARKOD', 'SÜRECİ TAKİP EDEN KHBM', 'TOPLAMA DURUMU', 'TALEBİN GELDİĞİ TARİH']).then(function (bs) {
      if (!bs) throw new Error('URUN_TASIMA’da başlık satırı bulunamadı (T00 BARKOD, SÜRECİ TAKİP EDEN KHBM, TOPLAMA DURUMU)');
      var C = esle(bs.H, MIH_SUTUN), eksik = C._eksik.filter(function (a) { return MIH_ZORUNLU.indexOf(a) >= 0; });
      if (eksik.length) throw new Error('URUN_TASIMA’da gerekli sütun yok: ' + eksik.map(function (a) { return MIH_SUTUN[a][0]; }).join(', '));
      D.sutunYok = C._eksik.filter(function (a) { return MIH_ZORUNLU.indexOf(a) < 0; });
      var al = function (c, a) { return C[a] == null ? null : c[C[a]]; };
      return wb.eachRow(sayfa, { minRow: bs.r + 1, maxCol: 90 }, function (r, c) {
        var barkod = xtrim(S(al(c, 'barkod'))), talep = tarih(al(c, 'talep'));
        if (!barkod && talep == null) return;
        var b = GM.bolgeIdx(al(c, 'bolge'));
        if (b === GM.B_DIGER) taninmayan[xtrim(S(al(c, 'bolge')))] = 1;
        K.barkod.push(barkod); K.bolge.push(b);
        var sr = sayi(al(c, 'sira')); K.sira.push(sr != null ? Math.round(sr) : 1);
        K.kbolge.push(GM.bolgeIdx(al(c, 'kbolge')));
        MIH_TARIH.forEach(function (a) { K[a].push(tarih(al(c, a))); });
        MIH_SOZLUK.forEach(function (a) { K[a].push(sz[a].i(al(c, a))); });
        K.yurtDisi.push(/di[sş]/.test(fold(al(c, 'yurt'))) ? 1 : 0);
        K.sehirDisi.push(xtrim(S(al(c, 'sehir'))) ? (/di[sş]/.test(fold(al(c, 'sehir'))) ? 1 : 0) : -1);
        K.toplandi.push(/^toplandi/.test(fold(xtrim(S(al(c, 'tdurum'))))) ? 1 : 0);
        K.teslim.push(/^teslim edildi/.test(fold(xtrim(S(al(c, 'tesd'))))) ? 1 : 0);
        K.tasSehirDisi.push(xtrim(S(al(c, 'tsehir'))) ? (/di[sş]/.test(fold(al(c, 'tsehir'))) ? 1 : 0) : -1);
        K.idm.push(xtrim(S(al(c, 'idm'))) ? 1 : 0);
        // kurye adı depoya girmez: sıra numarası
        K.k1.push(kurye.i(al(c, 'k1')));
        K.k2.push(kurye.i(al(c, 'k2')));
        D.n++;
      });
    }).then(function () {
      MIH_SOZLUK.forEach(function (a) { D.s[a] = sz[a].L; });
      D.kuryeSayisi = kurye.L.length;
      if (!D.n) throw new Error('URUN_TASIMA’da kayıt bulunamadı');
      var tn = Object.keys(taninmayan).filter(Boolean);
      if (tn.length) D.uyari.push('Tanınmayan bölge adı: ' + tn.slice(0, 5).join(', '));
      return D;
    });
  };

  /* ================= 3. MALİ İŞLER ================= */
  var MALI_SUTUN = { bolge: ['BÖLGE'], fonk: ['FONKSİYON'], kalem: ['HARCAMA KALEMİ'], kisi: ['KİŞİ'], isim: ['BAĞIŞÇI İSMİ', '^BAĞIŞÇI İSM', 'AD SOYAD'],
    ref: ['REFAKATÇİ DURUMU'], gun: ['KONAKLAMA GÜN SAYISI'], not: ['NOT'], tutar: ['TUTAR'], tarih: ['TARİH'], ay: ['AY'] };
  var MALI_ZORUNLU = ['bolge', 'fonk', 'kalem', 'tutar', 'tarih'];
  GM.FONK = ['Kazanım', 'Mihmandarlık', 'Ürün Taşıma', 'Diğer'];
  GM.fonkIdx = function (v) { var f = fold(v); return f.indexOf('kazan') >= 0 ? 0 : f.indexOf('mihman') >= 0 ? 1 : /ta[sş][iı]ma/.test(f) ? 2 : 3; };
  var AY_ADI = {}; DT.AYLAR.forEach(function (a, i) { AY_ADI[fold(a)] = i; });

  GM.maliOku = function (wb, o) {
    o = o || {};
    var sayfa = sayfaBul(wb.sheetNames, 'GİDER') || sayfaBul(wb.sheetNames, 'Gider.kök');
    if (!sayfa) return Promise.reject(new Error('GİDER sayfası yok'));
    var D = { dosya: S(o.dosya), zaman: o.zaman || Date.now(), n: 0, k: {}, s: {}, uyari: [], butce: null, aylikRapor: null, sarf: null, bagisciSayisi: 0 };
    var K = D.k, sz = { kalem: new Sozluk(), not: new Sozluk() }, kisiler = new Sozluk(), taninmayan = {};
    ['bolge', 'fonk', 'kalem', 'bagisci', 'kid', 'ref', 'gun', 'not', 'tutar', 'tarih', 'ay'].forEach(function (a) { K[a] = []; });
    D.ayFarki = 0;
    return baslikSatiri(wb, sayfa, ['BÖLGE', 'FONKSİYON', 'HARCAMA KALEMİ', 'TUTAR']).then(function (bs) {
      if (!bs) throw new Error('GİDER’de başlık satırı bulunamadı (BÖLGE, FONKSİYON, HARCAMA KALEMİ, TUTAR)');
      var C = esle(bs.H, MALI_SUTUN), eksik = C._eksik.filter(function (a) { return MALI_ZORUNLU.indexOf(a) >= 0; });
      if (eksik.length) throw new Error('GİDER’de gerekli sütun yok: ' + eksik.map(function (a) { return MALI_SUTUN[a][0]; }).join(', '));
      var al = function (c, a) { return C[a] == null ? null : c[C[a]]; }, tarihsiz = 0;
      return wb.eachRow(sayfa, { minRow: bs.r + 1, maxCol: 40 }, function (r, c) {
        var tutar = sayi(al(c, 'tutar')), bolgeY = xtrim(S(al(c, 'bolge')));
        if (tutar == null || !bolgeY) return;   // boş şablon satırı (yalnız sıra no / ay formülü)
        var t = tarih(al(c, 'tarih'));
        if (t == null) { tarihsiz++; return; }
        var b = GM.bolgeIdx(bolgeY);
        if (b === GM.B_DIGER) taninmayan[bolgeY] = 1;
        var bag = /ba[gğ][iı][sş][cç][iı]/.test(fold(al(c, 'kisi'))) ? 1 : 0;
        K.bolge.push(b); K.fonk.push(GM.fonkIdx(al(c, 'fonk'))); K.kalem.push(sz.kalem.i(al(c, 'kalem')));
        K.bagisci.push(bag);
        K.kid.push(bag ? kisiler.i(al(c, 'isim')) : -1);   // ad depoya girmez: farklı bağışçı sayımı için sıra numarası
        var ref = fold(xtrim(S(al(c, 'ref')))); K.ref.push(ref === 'var' ? 1 : ref === 'yok' ? 0 : -1);
        var g = sayi(al(c, 'gun')); K.gun.push(g != null && g > 0 ? g : 0);
        K.not.push(sz.not.i(al(c, 'not')));
        K.tutar.push(r2(tutar)); K.tarih.push(t);
        // AY sütunu: Genel Müdürlüğün aylık raporları bu sütuna göredir; yoksa ya da geçersizse tarihin ayı
        var tm = DT.parts(t).m, ay = sayi(al(c, 'ay')); ay = ay != null && ay >= 1 && ay <= 12 ? Math.round(ay) : tm;
        if (ay !== tm) D.ayFarki++;
        K.ay.push(ay);
        D.n++;
      }).then(function () { if (tarihsiz) D.uyari.push(tarihsiz + ' gider satırında tarih yok; alınmadı'); });
    }).then(function () {
      D.s.kalem = sz.kalem.L; D.s.not = sz.not.L; D.bagisciSayisi = kisiler.L.length;
      if (!D.n) throw new Error('GİDER’de kayıt bulunamadı');
      var tn = Object.keys(taninmayan).filter(Boolean);
      if (tn.length) D.uyari.push('Tanınmayan bölge adı: ' + tn.slice(0, 5).join(', '));
      return maliButce(wb, D);
    }).then(function () { return maliAylikRapor(wb, D); }).then(function () { return maliSarf(wb, D); }).then(function () { return D; });
  };
  // Gelir-Gider Raporu: etiketin altındaki hücre değerdir (YILIN BÜTÇESİ, GELİR, GİDER, DURUM…); soldaki tablo tahsilat dilimleri
  function maliButce(wb, D) {
    var sayfa = sayfaBul(wb.sheetNames, 'Gelir-Gider Raporu'), kok = sayfa ? null : sayfaBul(wb.sheetNames, 'gelir.gider.kök'), tup = kok && sayfaBul(wb.sheetNames, 'teslim.edilen.tüp.kök');
    if (!sayfa && !kok) return Promise.resolve();
    var satirlar = {};
    // Power BI’a bağlı kitapta bütçe (gelir.gider.kök) ve tahsilat dilimleri (teslim.edilen.tüp.kök) ayrı sayfalardadır: alt alta okunur
    return wb.eachRow(sayfa || kok, { maxRow: 60, maxCol: 20 }, function (r, c) { satirlar[r] = c; }).then(function () { return tup ? wb.eachRow(tup, { maxRow: 60, maxCol: 20 }, function (r, c) { satirlar[r + 100] = c; }) : null; }).then(function () {
      var B = { butce: null, gelir: null, gider: null, durum: null, beklenen: null, yil: null, tupHedef: null, tupTeslim: null, tupKalan: null, birim: null, dilim: [] };
      var alt = function (r, c) { var a = satirlar[r + 1]; return a ? sayi(a[c]) : null; };
      var H = null, hr = null;
      Object.keys(satirlar).map(Number).sort(function (a, b) { return a - b; }).forEach(function (r) {
        var c = satirlar[r];
        Object.keys(c).forEach(function (cc) {
          var k = bk(c[cc]), v = alt(r, +cc);
          if (k === bk('YILIN BÜTÇESİ')) B.butce = v;
          else if (k === bk('GELİR')) B.gelir = v;
          else if (k === bk('GİDER')) B.gider = v;
          else if (k === bk('DURUM')) B.durum = v;
          else if (k.indexOf(bk('BAKANLIKTAN BEKLENEN')) === 0) B.beklenen = v;
          else if (k === bk('YIL') && v != null) B.yil = v;
          else if (k === bk('TÜP SAYISI')) B.tupHedef = v;
          else if (k.indexOf(bk('MEVCUT TESLİM EDİLEN')) === 0) B.tupTeslim = v;
          else if (k.indexOf(bk('KALAN TÜP')) === 0) B.tupKalan = v;
        });
        if (!H) { var hh = baslikHaritasi(c); if (sutunBul(hh, ['TARİH']) != null && sutunBul(hh, ['TUTAR']) != null) { H = hh; hr = r; } }
      });
      if (H) {
        var ct = sutunBul(H, ['TARİH']), cu = sutunBul(H, ['TUTAR']), cb = sutunBul(H, ['TÜP BAŞI BEDEL']), cs = sutunBul(H, ['^TESLİM EDİLEN TÜP']);
        // tahsilat dilimleri başlığın hemen altındaki kesintisiz satırlardır (2000 yılından sonraki tarih + tutar); ilk boş satırda biter
        var bitti = false;
        Object.keys(satirlar).map(Number).filter(function (r) { return r > hr; }).sort(function (a, b) { return a - b; }).forEach(function (r, q, hepsi) {
          var c = satirlar[r], t = tarih(c[ct]), u = sayi(c[cu]);
          if (bitti || t == null || t < 36526 || u == null || (q && r !== hepsi[q - 1] + 1 && B.dilim.length)) { if (B.dilim.length) bitti = true; return; }
          B.dilim.push({ tarih: t, tutar: r2(u), birim: cb != null ? sayi(c[cb]) : null, tup: cs != null ? sayi(c[cs]) : null });
          if (B.birim == null && cb != null && sayi(c[cb]) != null) B.birim = sayi(c[cb]);
        });
      }
      if (B.butce != null || B.dilim.length) D.butce = B;
    });
  }
  // Aylık Rapor: Genel Müdürlüğün elle girdiği aylık sayılar (yurt dışı ürün toplama, yurt içi ürün taşıma, mihmandarlık bağışçı, kazanım)
  function maliAylikRapor(wb, D) {
    var sayfa = sayfaBul(wb.sheetNames, 'Aylık Rapor');
    if (!sayfa) return Promise.resolve();
    var H = null, A = [];
    return wb.eachRow(sayfa, { maxRow: 40, maxCol: 40 }, function (r, c) {
      if (!H) {
        var hh = baslikHaritasi(c);
        if (sutunBul(hh, ['^YURTDIŞI ÜRÜN', '^YURT DIŞI ÜRÜN']) != null) H = { yd: sutunBul(hh, ['^YURTDIŞI ÜRÜN', '^YURT DIŞI ÜRÜN']), yi: sutunBul(hh, ['^YURTİÇİ ÜRÜN', '^YURT İÇİ ÜRÜN']),
          mb: sutunBul(hh, ['^MİHMANDARLIK HİZ']), kz: sutunBul(hh, ['^SADECE KÖK HÜCRE']) };
        return;
      }
      var ay = -1;
      Object.keys(c).forEach(function (cc) { var k = fold(xtrim(S(c[cc]))); if (typeof c[cc] === 'string' && k in AY_ADI) ay = AY_ADI[k]; });
      if (ay < 0) return;
      var v = function (cc) { var x = cc == null ? null : sayi(c[cc]); return x != null && x >= 0 ? x : null; };
      A[ay] = { yd: v(H.yd), yi: v(H.yi), mb: v(H.mb), kz: v(H.kz) };
    }).then(function () { if (A.length) { for (var i = 0; i < 12; i++) if (!A[i]) A[i] = { yd: null, yi: null, mb: null, kz: null }; D.aylikRapor = A; } });
  }
  // Aylık Tıbbi Sarf (ay → tutar) ve aylık sarf sayfalarından kalem toplamları
  function maliSarf(wb, D) {
    var sayfa = sayfaBul(wb.sheetNames, 'Aylık Tıbbi Sarf'), aylik = [], kalem = {}, sira = [];
    var p = !sayfa ? Promise.resolve() : wb.eachRow(sayfa, { maxRow: 30, maxCol: 4 }, function (r, c) {
      var k = fold(xtrim(S(c[1]))); if (k in AY_ADI && sayi(c[2]) != null) aylik[AY_ADI[k]] = r2(sayi(c[2]));
    });
    var sayfalar = wb.sheetNames.filter(function (n) { return /t[iı]bbi sarf malz/.test(fold(n)); });
    sayfalar.forEach(function (n) {
      p = p.then(function () {
        var ct = null;
        return wb.eachRow(n, { maxRow: 60, maxCol: 12 }, function (r, c) {
          if (ct == null) { var hh = baslikHaritasi(c); if (sutunBul(hh, ['Toplam']) != null && sutunBul(hh, ['Adet']) != null) ct = sutunBul(hh, ['Toplam']); return; }
          var ad = xtrim(S(c[1])), v = sayi(c[ct]);
          if (!ad || v == null || esit(ad, 'TOPLAM') || typeof c[1] !== 'string') return;
          var kk = fold(ad); if (!(kk in kalem)) { kalem[kk] = { ad: ad, toplam: 0 }; sira.push(kk); }
          kalem[kk].toplam += v;
        });
      });
    });
    return p.then(function () {
      if (!aylik.length && !sira.length) return;
      for (var i = 0; i < 12; i++) if (aylik[i] == null) aylik[i] = null;
      D.sarf = { aylik: aylik, kalem: sira.map(function (k) { return { ad: kalem[k].ad, toplam: r2(kalem[k].toplam) }; }).sort(function (a, b) { return b.toplam - a.toplam; }) };
    });
  }

  /* ---------------- dosyayı oku (tür kendiliğinden) ---------------- */
  /** buf: ArrayBuffer · { tur: 'es'|'mih'|'mali', veri } ya da hata */
  GM.oku = function (buf, o) {
    o = o || {};
    return root.XLSXIO.openWorkbook(buf).then(function (wb) {
      var tur = GM.tani(wb.sheetNames);
      if (!tur) throw new Error('Bu dosya Genel Müdürlük dosyalarından biri değil (ANA TABLO, URUN_TASIMA ya da GİDER sayfası yok)');
      var oo = { dosya: o.dosya, zaman: o.zaman };
      return (tur === 'es' ? GM.esOku(wb, oo) : tur === 'mih' ? GM.mihOku(wb, oo) : GM.maliOku(wb, oo)).then(function (veri) { return { tur: tur, veri: veri }; });
    });
  };
  GM.bos = function () { return { tur: GM.TUR, surum: GM.SURUM, es: null, mih: null, mali: null }; };
  GM.dogrula = function (d) {
    if (!d || typeof d !== 'object' || d.tur !== GM.TUR) return { ok: false, hata: 'Türkiye verisi değil' };
    if (!(d.surum >= 1) || d.surum > GM.SURUM) return { ok: false, hata: d.surum > GM.SURUM ? 'Dosya daha yeni bir sürümle hazırlanmış; uygulamayı güncelleyin' : 'Sürüm okunamadı' };
    var bad = ['es', 'mih', 'mali'].filter(function (a) { var x = d[a]; return x && (!x.k || !(x.n >= 0) || Object.keys(x.k).some(function (c) { return !Array.isArray(x.k[c]) || x.k[c].length !== x.n; })); });
    return bad.length ? { ok: false, hata: 'Bozuk bölüm: ' + bad.join(', ') } : { ok: true };
  };

  /* ================= MODEL ================= */
  // önceki dönem: tam ay / yıl seçiliyse aynı sayıda önceki ay; dönem sürüyorsa önceki dönemin aynı gün sayısı (rapor motoruyla aynı kural)
  GM.onceki = function (from, to, today) {
    if (from == null || to == null) return null;
    var a = DT.parts(from), b = DT.parts(to), r;
    if (a.d === 1 && DT.serial(b.y, b.m, b.d + 1) === DT.serial(b.y, b.m + 1, 1)) { var n = (b.y - a.y) * 12 + b.m - a.m + 1; r = { from: DT.serial(a.y, a.m - n, 1), to: DT.serial(a.y, a.m, 1) - 1 }; }
    else r = { from: from - (to - from + 1), to: from - 1 };
    if (today != null && today >= from && today < to) { r.to = Math.min(r.to, r.from + (today - from)); r.kismi = true; }
    return r;
  };
  // dönem: [a, b] tarih aralığı ya da (birim istatistikleri, js/koor-ist.js) tarihi seçen bir işlev; “her yılın kasımı” gibi aralık olmayan seçimler böyle sayılır
  var ic = function (t, a, b) { return t != null && (typeof a === 'function' ? a(t) : t >= a && t <= b); };
  var ort = function (t, n) { return n ? t / n : null; };
  var oran = function (a, b) { return b ? a / b : null; };
  function sirala(sayac, etiket, en) {
    var L = Object.keys(sayac).map(function (k) { return [etiket ? (etiket[k] != null ? etiket[k] : '(boş)') : k, sayac[k]]; }).sort(function (x, y) { return y[1] - x[1]; });
    return en ? L.slice(0, en) : L;
  }
  var art = function (o, k, v) { o[k] = (o[k] || 0) + (v == null ? 1 : v); };

  /* ---- eşleşme ---- */
  /* Üç bağışçı kaynaklı sonuç tek başlıktır: Vazgeçme (1.0.136, docs/es-neden.md). 4 ve 6 boştur: “Bağışçı Kaynaklı İptal” ve “Bağışçı Kaynaklı
   * İnaktivasyon” ayrı sayılırken kullanılırdı; sıra numaraları değişmesin diye atlanır. Tablodaki yazılış değişmez. */
  GM.ES_KAT = ['nakil', 'rezerve', 'serbest', 'vazgecti', null, 'sInak', null, 'ct', 'dtlE', 'diger'];
  var VAZ_AD = ['Vazgeçme', 'Vazgeçti', 'Bağışçı Vazgeçti', 'Bağışçı Kaynaklı İptal', 'Bağışçı Kaynaklı İnaktivasyon'].map(fold), BKI = VAZ_AD[4];
  var nedenAd = function (v) { return root.ES && root.ES.nedenAd ? root.ES.nedenAd(v) : S(v).trim(); };
  function esDurumKat(etiket) {
    var f = fold(etiket);
    if (f === fold('Nakil')) return 0; if (f === fold('Rezerve')) return 1; if (f === fold('Serbest')) return 2;
    if (VAZ_AD.indexOf(f.trim()) >= 0) return 3; if (f === fold('Sistem İnaktivasyonu')) return 5;
    if (f.indexOf('ct') >= 0) return 7; if (f === fold('DTL Teslim Edildi')) return 8;
    return 9;
  }
  function esBos() {
    return { talep: 0, nAlindi: 0, nBekliyor: 0, nAlinmadi: 0, dtl: 0, nakil: 0, rezerve: 0, serbest: 0, vazgecti: 0, sInak: 0, ct: 0, sonucYok: 0,
      bekN: 0, bekT: 0, aNumune: 0, aDtl: 0, devirGiden: 0, devirGelen: 0, nsT: 0, nsN: 0, ttT: 0, ttN: 0, atT: 0, atN: 0, kalici: 0, gecici: 0, erkek: 0, kadin: 0, yasT: 0, yasN: 0, hTC: 0, hYD: 0, hST: 0, vk: 0 };
  }
  function esBitir(o) {
    o.nOran = oran(o.nAlindi, o.talep); o.dtlOran = oran(o.dtl, o.talep); o.nakilOran = oran(o.nakil, o.talep);
    o.vazTop = o.vazgecti; o.vazOran = oran(o.vazTop, o.talep); o.inakTop = o.sInak; o.inakOran = oran(o.inakTop, o.talep);
    o.nSure = ort(o.nsT, o.nsN); o.ttSure = ort(o.ttT, o.ttN); o.atSure = ort(o.atT, o.atN); o.yasOrt = ort(o.yasT, o.yasN);
    o.bekleyen = o.bekN + o.bekT;
    return o;
  }
  // her kaydın “son durumu” (dosyada Son Durum sütunu olmasa da aynı kuralla): 0–9 durum kategorisi, 10 sonuç girilmemiş, 11 teslim bekleniyor,
  // 12 numune bekleniyor, 13 alınmadı-durum yok, 14 durum yok
  function esHazirla(E) {
    if (E._h) return E._h;
    var dk = E.s.durum.map(esDurumKat), nd = E.s.ndurum.map(function (e) { var f = fold(e); return f === fold('Alındı') ? 1 : f === fold('Bekliyor') || f === fold('Beklemede') ? 2 : f === fold('Alınmadı') ? 3 : 0; });
    var son = new Array(E.n), K = E.k;
    for (var i = 0; i < E.n; i++) {
      var d = K.durum[i], n = K.ndurum[i] >= 0 ? nd[K.ndurum[i]] : 0;
      son[i] = d >= 0 ? dk[d] : K.nteslim[i] != null ? 10 : n === 1 ? 11 : n === 2 ? 12 : n === 3 ? 13 : 14;
    }
    var redK = E.s.red.map(function (e) { return fold(e).indexOf(fold('Kalıcı')) >= 0 ? 1 : fold(e).indexOf(fold('Geçici')) >= 0 ? 2 : 0; });
    var cinsK = E.s.cins.map(function (e) { var f = fold(e); return f.charAt(0) === 'e' ? 1 : f.charAt(0) === 'k' ? 2 : 0; });
    var htK = E.s.hturu.map(function (e) { var f = fold(e); return f.indexOf('turizm') >= 0 ? 3 : /di[sş]/.test(f) ? 2 : 1; });
    // nedenler listedeki adıyla (yazılış farkları birleşir): ned.k kayıt → ned.s
    var nS = [], nM = {}, nI = E.s.neden.map(function (v) { var a = nedenAd(v); if (!a) return -1; if (nM[a] == null) { nM[a] = nS.length; nS.push(a); } return nM[a]; }), nK = K.neden.map(function (x) { return x >= 0 ? nI[x] : -1; });
    // bağışçı kaynaklı yazılmış ama nedeni Tıbbi Red olan kayıt Sistem İnaktivasyonu’dur (ES.sonuc, 1.0.137)
    // bki: Excel’in özet sayfasından farklı sayılanlar · 1 vazgeçmede sayılan “Bağışçı Kaynaklı İnaktivasyon” · 2 inaktivasyonda sayılan, bağışçı kaynaklı yazılmış Tıbbi Red
    var tib = nM['Tıbbi Red'], bk = E.s.durum.map(function (e) { return fold(e).trim() === BKI; }), bki = new Uint8Array(E.n);
    for (i = 0; i < E.n; i++) if (son[i] === 3) { if (tib != null && nK[i] === tib) { son[i] = 5; bki[i] = 2; } else if (bk[K.durum[i]]) bki[i] = 1; }
    return (E._h = { ned: { k: nK, s: nS }, bki: bki, dk: dk, nd: nd, son: son, redK: redK, cinsK: cinsK, htK: htK });
  }
  /* Eşleşmenin bölgesi = eşleşmeyi yürüten (sorumlu) bölge: devredildiyse ve hedefi yazılıysa devir yapılan bölge, değilse bağışta bulunulan
   * bölge (1.0.109). Veri kaynağındaki SORUMLU BÖLGE tanımı ve Koordinasyon Eşleşme masasındaki “süreci izleyen bölge” ile aynıdır: numune,
   * DTL teslimi ve sonuç işi yapan bölgeye yazılır; her eşleşme tam bir bölgede sayılır. Devir verilen, bağışta bulunulan bölgeye; devir
   * alınan, devir yapılan bölgeye ayrıca yazılır. Saklı eski Türkiye verisinde de aynı dizilerden hesaplanır (yeniden okumak gerekmez). */
  function esSorumlu(E) {
    var Hh = esHazirla(E); if (Hh.sor) return Hh.sor;
    var K = E.k, sor = new Array(E.n);
    for (var i = 0; i < E.n; i++) sor[i] = K.devir[i] && K.dbolge[i] >= 0 ? K.dbolge[i] : K.bolge[i];
    return (Hh.sor = sor);
  }
  GM.esSorumlu = esSorumlu;
  GM.esHazirla = esHazirla; GM.esDurumKat = esDurumKat;   // Donör Profili aynı durum tanımlarını kullanır
  GM.ES_SON_AD = ['Nakil', 'Rezerve', 'Serbest', 'Vazgeçme', 'Vazgeçme', 'Sistem İnaktivasyonu', 'Vazgeçme', 'Daha Önce CT Çalışıldı',
    'DTL Teslim Edildi', 'Diğer durum', GM.ES_SON.sonucYok, GM.ES_SON.bekT, GM.ES_SON.bekN, GM.ES_SON.alinmadi, GM.ES_SON.yok];
  function esTopla(E, from, to, tumu) {
    var Hh = esHazirla(E), K = E.k, B = [], T = esBos(), i, SOR = esSorumlu(E);
    for (i = 0; i < GM.NB; i++) B.push(esBos());
    var neden = { vaz: {}, inak: {} }, sonS = {};
    for (i = 0; i < E.n; i++) {
      var t = K.talep[i], b = SOR[i] >= 0 ? SOR[i] : GM.B_DIGER, o = B[b], sn = Hh.son[i], nk = K.ndurum[i] >= 0 ? Hh.nd[K.ndurum[i]] : 0;
      // dönemde yapılan iş: numune alımı ve DTL teslimi kendi tarihine göre (talebi önceki dönemde gelmiş olabilir)
      if (nk === 1 && (ic(K.nalim[i], from, to) || (tumu && K.nalim[i] == null))) o.aNumune++;
      if (K.nteslim[i] != null && ic(K.nteslim[i], from, to)) o.aDtl++;
      if (!ic(t, from, to) && !(tumu && t == null)) continue;
      o.talep++;
      if (nk === 1) o.nAlindi++; else if (nk === 2) o.nBekliyor++; else if (nk === 3) o.nAlinmadi++;
      if (K.nteslim[i] != null) {
        o.dtl++;
        if (t != null && K.nteslim[i] >= t) { o.ttT += K.nteslim[i] - t; o.ttN++; }
        if (K.nalim[i] != null && K.nteslim[i] >= K.nalim[i]) { o.atT += K.nteslim[i] - K.nalim[i]; o.atN++; }
      }
      if (nk === 1 && t != null && K.nalim[i] != null && K.nalim[i] >= t) { o.nsT += K.nalim[i] - t; o.nsN++; }
      if (sn < 10) o[GM.ES_KAT[sn]] = (o[GM.ES_KAT[sn]] || 0) + 1;
      else if (sn === 10) o.sonucYok++; else if (sn === 11) o.bekT++; else if (sn === 12) o.bekN++;
      art(sonS, sn);
      if (K.devir[i]) { B[K.bolge[i] >= 0 ? K.bolge[i] : GM.B_DIGER].devirGiden++; if (K.dbolge[i] >= 0) B[K.dbolge[i]].devirGelen++; }
      var rk = K.red[i] >= 0 ? Hh.redK[K.red[i]] : 0; if (rk === 1) o.kalici++; else if (rk === 2) o.gecici++;
      var ck = K.cins[i] >= 0 ? Hh.cinsK[K.cins[i]] : 0; if (ck === 1) o.erkek++; else if (ck === 2) o.kadin++;
      if (K.yas[i] != null) { o.yasT += K.yas[i]; o.yasN++; }
      var hk = K.hturu[i] >= 0 ? Hh.htK[K.hturu[i]] : 0; if (hk === 1) o.hTC++; else if (hk === 2) o.hYD++; else if (hk === 3) o.hST++;
      if (K.vk[i] >= 0) o.vk++;
      if (Hh.ned.k[i] >= 0) { if (sn === 3) art(neden.vaz, Hh.ned.k[i]); else if (sn === 5) art(neden.inak, Hh.ned.k[i]); }
    }
    B.forEach(function (o) { Object.keys(T).forEach(function (k) { T[k] += o[k]; }); esBitir(o); });
    esBitir(T);
    // Türkiye toplamında devir alınan = hedefi yazılmış devirler (hedefi boş bırakılan devir kaydı “alınan”da sayılmaz; veri uyarısıdır)
    var bosEkle = function (L, top) { var v = top - L.reduce(function (x, y) { return x + y[1]; }, 0); if (v > 0) L.push(['Neden girilmemiş', v]); return L; };
    return { B: B, T: T, vazNeden: bosEkle(sirala(neden.vaz, Hh.ned.s), T.vazTop), inakNeden: bosEkle(sirala(neden.inak, Hh.ned.s), T.inakTop),
      sonDurum: Object.keys(sonS).map(function (k) { return [GM.ES_SON_AD[k], sonS[k], +k]; }).sort(function (x, y) { return y[1] - x[1]; }) };
  }
  // dönemden bağımsız diziler: yıllık (talep yılına göre), son 24 ay (olay tarihine göre), bekleyenlerin yaşı, devir akışı, yaş grupları
  function esSeri(E, today) {
    var Hh = esHazirla(E), K = E.k, y0 = 9999, y1 = 0, i;
    for (i = 0; i < E.n; i++) if (K.talep[i] != null) { var y = DT.year(K.talep[i]); if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (y1 < y0) { y0 = y1 = DT.year(today); }
    var ny = y1 - y0 + 1, Y = { yil: [], talep: [], numune: [], dtl: [], nakil: [], vaz: [], nSure: [] }, nsT = [], nsN = [];
    for (i = 0; i < ny; i++) { Y.yil.push(y0 + i); Y.talep.push(0); Y.numune.push(0); Y.dtl.push(0); Y.nakil.push(0); Y.vaz.push(0); nsT.push(0); nsN.push(0); }
    var bp = DT.parts(today), bAy = bp.y * 12 + bp.m - 1, NA = 24, A = { ad: [], talep: [], numune: [], dtl: [] };
    for (i = NA - 1; i >= 0; i--) { var ky = bAy - i; A.ad.push(DT.AYLAR[ky % 12].slice(0, 3) + ' ' + String(Math.floor(ky / 12)).slice(2)); A.talep.push(0); A.numune.push(0); A.dtl.push(0); }
    var ai = function (t) { if (t == null) return -1; var p = DT.parts(t), x = NA - 1 - (bAy - (p.y * 12 + p.m - 1)); return x >= 0 && x < NA ? x : -1; };
    var bek = { n: [0, 0, 0, 0], t: [0, 0, 0, 0] }, kova = function (g) { return g <= 7 ? 0 : g <= 30 ? 1 : g <= 90 ? 2 : 3; };
    var akis = {}, yasG = [0, 0, 0, 0, 0], sonucYokYil = {};
    for (i = 0; i < E.n; i++) {
      var t = K.talep[i], sn = Hh.son[i], nk = K.ndurum[i] >= 0 ? Hh.nd[K.ndurum[i]] : 0;
      if (t != null) {
        var yi = DT.year(t) - y0;
        Y.talep[yi]++; if (nk === 1) Y.numune[yi]++; if (K.nteslim[i] != null) Y.dtl[yi]++; if (sn === 0) Y.nakil[yi]++; if (sn === 3) Y.vaz[yi]++;
        if (nk === 1 && K.nalim[i] != null && K.nalim[i] >= t) { nsT[yi] += K.nalim[i] - t; nsN[yi]++; }
        if (sn === 10) art(sonucYokYil, DT.year(t));
      }
      var x = ai(t); if (x >= 0) A.talep[x]++;
      if (nk === 1) { x = ai(K.nalim[i]); if (x >= 0) A.numune[x]++; }
      x = ai(K.nteslim[i]); if (x >= 0) A.dtl[x]++;
      if (sn === 12 && t != null) bek.n[kova(today - t)]++;
      if (sn === 11) bek.t[kova(today - (K.nalim[i] != null ? K.nalim[i] : t != null ? t : today))]++;
      if (K.devir[i] && K.bolge[i] >= 0 && K.dbolge[i] >= 0) art(akis, K.bolge[i] + '>' + K.dbolge[i]);
      if (K.yas[i] != null) yasG[K.yas[i] < 25 ? 0 : K.yas[i] < 35 ? 1 : K.yas[i] < 45 ? 2 : K.yas[i] < 55 ? 3 : 4]++;
    }
    Y.nSure = nsT.map(function (v, q) { return nsN[q] ? Math.round(v / nsN[q] * 10) / 10 : 0; });
    return { yillik: Y, aylik: A, bekYas: bek, yasGrup: yasG, sonucYokYil: sirala(sonucYokYil).sort(function (a, b) { return a[0] - b[0]; }),
      devirAkis: Object.keys(akis).map(function (k) { var p = k.split('>'); return [+p[0], +p[1], akis[k]]; }).sort(function (a, b) { return b[2] - a[2]; }).slice(0, 12) };
  }

  /* ---- mihmandarlık – ürün taşıma ---- */
  function mihHazirla(M) {
    if (M._h) return M._h;
    var f = function (L) { return L.map(function (e) { return fold(e); }); };
    var evet = f(M.s.skg).map(function (e) { return e === 'evet' ? 1 : e.indexOf('bekl') === 0 ? 2 : e === 'firma' ? 3 : 0; });
    var revet = f(M.s.rskg).map(function (e) { return e === 'evet' ? 1 : 0; });
    var ie = function (L) { return f(L).map(function (e) { return e.indexOf('iptal') === 0 ? 1 : e.indexOf('ertele') === 0 ? 2 : e.indexOf('vazge') >= 0 ? 3 : e.indexOf('öne') === 0 ? 4 : e ? 5 : 0; }); };
    // sağlık değerlendirme: 1 uygun · 2 aferez merkezi reddi · 3 bağışçı vazgeçti · 4 nakil merkezi iptali / reddi · 5 erteleme · 6 diğer
    var sds = f(M.s.sds).map(function (e) { return e === 'uygun' ? 1 : e.indexOf('vazge') >= 0 ? 3 : e.indexOf('ertele') >= 0 ? 5 : e.indexOf('aferez') >= 0 ? 2 : e.indexOf('nakil') >= 0 ? 4 : 6; });
    var yon = f(M.s.yontem).map(function (e) { return e.indexOf('kemik') >= 0 ? 2 : e.indexOf('dli') >= 0 ? 3 : 1; });
    var vas = f(M.s.vasita).map(function (e) { return e.indexOf('hava') === 0 ? 0 : e.indexOf('kara') === 0 ? 1 : e.indexOf('demir') === 0 ? 2 : 3; });
    var tum = f(M.s.cesit).map(function (e) { return e.indexOf('tüm') === 0 ? 1 : 0; });
    return (M._h = { evet: evet, revet: revet, ski: ie(M.s.ski), rski: ie(M.s.rski), tie: ie(M.s.tie), rtie: ie(M.s.rtie), sds: sds, yon: yon, vas: vas, tum: tum });
  }
  function mihBos() {
    return { talep: 0, skPlan: 0, sk: 0, skIptal: 0, skErtele: 0, skVaz: 0, deger: 0, uygun: 0, aferezRed: 0, vazgecti: 0, nmIptal: 0, sdsErtele: 0, gcsf: 0,
      top: 0, topYI: 0, topYD: 0, kemik: 0, dli: 0, ikinciGun: 0, topSehirDisi: 0, topIptal: 0, topErtele: 0, idm: 0,
      tsT: 0, tsN: 0, stT: 0, stN: 0, ttT: 0, ttN: 0,
      tasima: 0, hava: 0, kara: 0, demir: 0, tasSehirDisi: 0, kurye: 0, plan30: 0 };
  }
  function mihBitir(o) {
    o.uygunOran = oran(o.uygun, o.deger); o.aferezRedOran = oran(o.aferezRed, o.deger); o.vazOran = oran(o.vazgecti, o.deger);
    o.topIptalOran = oran(o.topIptal, o.top + o.topIptal); o.talepSk = ort(o.tsT, o.tsN); o.skTop = ort(o.stT, o.stN); o.talepTop = ort(o.ttT, o.ttN);
    o.havaOran = oran(o.hava, o.tasima); o.ikinciOran = oran(o.ikinciGun, o.top);
    return o;
  }
  var mihSkOldu = function (Hh, K, i) { return (K.skg[i] >= 0 && Hh.evet[K.skg[i]] === 1) || (K.rskg[i] >= 0 && Hh.revet[K.rskg[i]] === 1); };
  var mihEtkinTop = function (K, i) { return K.rtop[i] != null ? K.rtop[i] : K.top[i]; };
  var mihTopIptal = function (Hh, K, i) { return !K.toplandi[i] && ((K.rtie[i] >= 0 ? Hh.rtie[K.rtie[i]] : (K.tie[i] >= 0 ? Hh.tie[K.tie[i]] : 0)) === 1); };
  // toplaması hâlâ planlı olan sürecin tarihi: toplanmamış ve geçerli tarihe iptal / erteleme işlenmemiş (revize tarih varsa o geçerlidir); değilse null
  function mihPlanTarih(Hh, K, i) {
    if (K.toplandi[i]) return null;
    if (K.rtop[i] != null) return K.rtie[i] >= 0 ? null : K.rtop[i];
    return K.top[i] != null && K.tie[i] < 0 ? K.top[i] : null;
  }
  // ertelenmiş, yeni tarihi girilmemiş: geçerli tarihe “erteleme” işlenmiş, arkasından yeni tarih gelmemiş
  function mihErtelendi(Hh, K, i) {
    if (K.toplandi[i]) return false;
    return K.rtop[i] != null ? (K.rtie[i] >= 0 && Hh.rtie[K.rtie[i]] === 2) : (K.tie[i] >= 0 && Hh.tie[K.tie[i]] === 2);
  }
  function mihTopla(M, from, to, today) {
    var Hh = mihHazirla(M), K = M.k, B = [], T = mihBos(), i;
    for (i = 0; i < GM.NB; i++) B.push(mihBos());
    var skN = {}, topN = {}, tm = {}, nmil = {}, kuryeB = [], kuryeYuk = {}, sdsS = {};
    for (i = 0; i < GM.NB; i++) kuryeB.push({});
    for (i = 0; i < M.n; i++) {
      var b = K.bolge[i] >= 0 ? K.bolge[i] : GM.B_DIGER, o = B[b];
      if (ic(K.talep[i], from, to)) o.talep++;
      var sk = K.sonsk[i] != null ? K.sonsk[i] : (K.rsk[i] != null ? K.rsk[i] : K.sk[i]);
      if (ic(sk, from, to)) {
        o.skPlan++;
        var oldu = mihSkOldu(Hh, K, i);
        if (oldu) o.sk++;
        var si = K.rski[i] >= 0 ? Hh.rski[K.rski[i]] : (K.ski[i] >= 0 ? Hh.ski[K.ski[i]] : 0);
        if (!oldu) { if (si === 1) o.skIptal++; else if (si === 3) o.skVaz++; }
        if (K.ski[i] >= 0 && Hh.ski[K.ski[i]] === 2) o.skErtele++;
        if (K.ski[i] >= 0 && K.skn[i] >= 0) art(skN, K.skn[i]);
        var sd = K.sds[i] >= 0 ? Hh.sds[K.sds[i]] : 0;
        if (sd) { o.deger++; art(sdsS, K.sds[i]); if (sd === 1) o.uygun++; else if (sd === 2) o.aferezRed++; else if (sd === 3) o.vazgecti++; else if (sd === 4) o.nmIptal++; else if (sd === 5) o.sdsErtele++; }
      }
      if (ic(K.gcsf[i], from, to)) o.gcsf++;
      var et = mihEtkinTop(K, i);
      if (K.toplandi[i]) {
        var td = K.tast[i] != null ? K.tast[i] : et;
        if (ic(td, from, to)) {
          o.top++; if (K.yurtDisi[i]) o.topYD++; else o.topYI++;
          var yk = K.yontem[i] >= 0 ? Hh.yon[K.yontem[i]] : 1; if (yk === 2) o.kemik++; else if (yk === 3) o.dli++;
          if (K.top2[i] != null) o.ikinciGun++;
          if (K.sehirDisi[i] === 1) o.topSehirDisi++;
          if (K.idm[i]) o.idm++;
          if (K.tm[i] >= 0) art(tm, K.tm[i]);
          if (K.nmil[i] >= 0) art(nmil, K.nmil[i]);
          if (sk != null && K.talep[i] != null && sk >= K.talep[i]) { o.tsT += sk - K.talep[i]; o.tsN++; }
          if (sk != null && td >= sk) { o.stT += td - sk; o.stN++; }
          if (K.talep[i] != null && td >= K.talep[i]) { o.ttT += td - K.talep[i]; o.ttN++; }
        }
      } else if (ic(et, from, to)) {
        if (mihTopIptal(Hh, K, i)) { o.topIptal++; if (K.tien[i] >= 0) art(topN, K.tien[i]); }
      }
      if (K.tie[i] >= 0 && Hh.tie[K.tie[i]] === 2 && ic(K.top[i], from, to)) o.topErtele++;
      // taşıma: kuryenin bölgesine yazılır (BÖLGE ADI); teslim tarihi dönemde
      if (K.teslim[i] && ic(K.teslimt[i] != null ? K.teslimt[i] : K.tast[i], from, to)) {
        var kb = K.kbolge[i] >= 0 ? K.kbolge[i] : GM.B_DIGER, ko = B[kb];
        ko.tasima++;
        var v = K.vasita[i] >= 0 ? Hh.vas[K.vasita[i]] : 3; if (v === 0) ko.hava++; else if (v === 1) ko.kara++; else if (v === 2) ko.demir++;
        if (K.tasSehirDisi[i] === 1) ko.tasSehirDisi++;
        if (K.k1[i] >= 0) { kuryeB[kb][K.k1[i]] = 1; art(kuryeYuk, K.k1[i]); }
        if (K.k2[i] >= 0) { kuryeB[kb][K.k2[i]] = 1; art(kuryeYuk, K.k2[i]); }
      }
      // önümüzdeki 30 gün: planlanan toplama (iptal edilmemiş, henüz toplanmamış)
      var pt = mihPlanTarih(Hh, K, i);
      if (pt != null && pt >= today && pt <= today + 30) o.plan30++;
    }
    B.forEach(function (o, q) { o.kurye = Object.keys(kuryeB[q]).length; Object.keys(T).forEach(function (k) { T[k] += o[k]; }); mihBitir(o); });
    T.kurye = Object.keys(kuryeYuk).length;
    mihBitir(T);
    var yuk = Object.keys(kuryeYuk).map(function (k) { return kuryeYuk[k]; }).sort(function (a, b) { return b - a; });
    return { B: B, T: T, skNeden: sirala(skN, M.s.skn, 10), topNeden: sirala(topN, M.s.tien).filter(function (x) { return x[1] >= 3; }).slice(0, 10), merkez: sirala(tm, M.s.tm, 30),
      nmil: sirala(nmil, M.s.nmil, 12), sds: sirala(sdsS, M.s.sds), kuryeYuk: yuk };
  }
  // talep kohortu: dönemde talebi gelen süreçlerden (tüm süreç) kaçı sağlık kontrolüne gitti, uygun bulundu, toplandı
  function mihHuni(M, from, to, today) {
    var Hh = mihHazirla(M), K = M.k, h = { talep: 0, sk: 0, uygun: 0, top: 0, suruyor: 0 };
    for (var i = 0; i < M.n; i++) {
      if (!ic(K.talep[i], from, to) || (K.cesit[i] >= 0 && !Hh.tum[K.cesit[i]])) continue;
      h.talep++;
      if (mihSkOldu(Hh, K, i)) h.sk++;
      if (K.sds[i] >= 0 && Hh.sds[K.sds[i]] === 1) h.uygun++;
      if (K.toplandi[i]) h.top++;
      else { var pt = mihPlanTarih(Hh, K, i); if (pt != null && pt >= today) h.suruyor++; }
    }
    return h;
  }
  function mihSeri(M, today) {
    var Hh = mihHazirla(M), K = M.k, bp = DT.parts(today), bAy = bp.y * 12 + bp.m - 1, NA = 24, A = { ad: [], talep: [], sk: [], topYI: [], topYD: [], iptal: [] }, i;
    for (i = NA - 1; i >= 0; i--) { var ky = bAy - i; A.ad.push(DT.AYLAR[ky % 12].slice(0, 3) + ' ' + String(Math.floor(ky / 12)).slice(2)); A.talep.push(0); A.sk.push(0); A.topYI.push(0); A.topYD.push(0); A.iptal.push(0); }
    var ai = function (t) { if (t == null) return -1; var p = DT.parts(t), x = NA - 1 - (bAy - (p.y * 12 + p.m - 1)); return x >= 0 && x < NA ? x : -1; };
    var plan = [0, 0, 0, 0, 0], planSk = [0, 0, 0, 0, 0];   // önümüzdeki 5 hafta
    for (i = 0; i < M.n; i++) {
      var x = ai(K.talep[i]); if (x >= 0) A.talep[x]++;
      var sk = K.sonsk[i] != null ? K.sonsk[i] : K.sk[i];
      if (mihSkOldu(Hh, K, i)) { x = ai(sk); if (x >= 0) A.sk[x]++; }
      var et = mihEtkinTop(K, i);
      if (K.toplandi[i]) { x = ai(K.tast[i] != null ? K.tast[i] : et); if (x >= 0) { if (K.yurtDisi[i]) A.topYD[x]++; else A.topYI[x]++; } }
      else if (mihTopIptal(Hh, K, i)) { x = ai(et); if (x >= 0) A.iptal[x]++; }
      var pt = mihPlanTarih(Hh, K, i);
      if (pt != null && pt >= today && pt < today + 35) plan[Math.floor((pt - today) / 7)]++;
      if (sk != null && sk >= today && sk < today + 35 && !mihSkOldu(Hh, K, i) && !(K.ski[i] >= 0 && Hh.ski[K.ski[i]] === 1)) planSk[Math.floor((sk - today) / 7)]++;
    }
    return { aylik: A, planTop: plan, planSk: planSk };
  }
  // belirli bir yılın ayları: yurt içi ürün taşıma ve yurt dışı ürün toplama (Genel Müdürlüğün Aylık Rapor tanımı: toplanan ürün, taşıma tarihine göre)
  GM.mihAylik = function (M, yil) {
    var K = M.k, yi = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], yd = yi.slice();
    for (var i = 0; i < M.n; i++) {
      if (!K.toplandi[i]) continue;
      var t = K.tast[i] != null ? K.tast[i] : mihEtkinTop(K, i); if (t == null) continue;
      var p = DT.parts(t); if (p.y !== yil) continue;
      if (K.yurtDisi[i]) yd[p.m - 1]++; else yi[p.m - 1]++;
    }
    return { yi: yi, yd: yd };
  };

  // birim istatistikleri (js/koor-ist.js) aynı tanımları ve aynı toplamları kullanır
  GM.topla = { es: esTopla, mih: mihTopla, huni: mihHuni };
  GM.mihTanim = { hazirla: mihHazirla, skOldu: mihSkOldu, etkinTop: mihEtkinTop, topIptal: mihTopIptal, planTarih: mihPlanTarih, ertelendi: mihErtelendi };

  /* ---- mali ---- */
  function maliBos() { return { toplam: 0, fonk: [0, 0, 0, 0], personel: 0, bagisci: 0, bagisciSayi: 0, gun: 0, refVar: 0, refYok: 0, satir: 0, negatif: 0 }; }
  function maliTopla(F, from, to) {
    var K = F.k, B = [], T = maliBos(), i, kisiB = [], kisiT = {}, kalem = {}, kalemF = [{}, {}, {}, {}], notS = {};
    for (i = 0; i < GM.NB; i++) { B.push(maliBos()); kisiB.push({}); }
    for (i = 0; i < F.n; i++) {
      if (!ic(K.tarih[i], from, to)) continue;
      var b = K.bolge[i] >= 0 ? K.bolge[i] : GM.B_DIGER, o = B[b], v = K.tutar[i];
      o.toplam += v; o.fonk[K.fonk[i]] += v; o.satir++;
      if (K.bagisci[i]) { o.bagisci += v; if (K.kid[i] >= 0) { kisiB[b][K.kid[i]] = 1; kisiT[K.kid[i]] = 1; } } else o.personel += v;
      o.gun += K.gun[i]; if (K.ref[i] === 1) o.refVar++; else if (K.ref[i] === 0) o.refYok++;
      if (v < 0) o.negatif++;
      art(kalem, K.kalem[i], v); art(kalemF[K.fonk[i]], K.kalem[i], v); if (K.not[i] >= 0) art(notS, K.not[i], v);
    }
    B.forEach(function (o, q) {
      o.bagisciSayi = Object.keys(kisiB[q]).length;
      ['toplam', 'personel', 'bagisci', 'gun', 'refVar', 'refYok', 'satir', 'negatif'].forEach(function (k) { T[k] += o[k]; });
      o.fonk.forEach(function (x, f) { T.fonk[f] += x; });
      o.bagisciBasi = oran(o.bagisci, o.bagisciSayi);
    });
    T.bagisciSayi = Object.keys(kisiT).length; T.bagisciBasi = oran(T.bagisci, T.bagisciSayi);
    return { B: B, T: T, kalem: sirala(kalem, F.s.kalem), kalemF: kalemF.map(function (x) { return sirala(x, F.s.kalem, 8); }), not: sirala(notS, F.s.not, 15) };
  }
  // verinin ağırlıklı yılı (en çok satırı olan yıl) ve o yılın ay × fonksiyon giderleri, aylık farklı bağışçı sayısı
  function maliSeri(F) {
    var K = F.k, ys = {}, i;
    for (i = 0; i < F.n; i++) art(ys, DT.year(K.tarih[i]));
    var yil = +Object.keys(ys).sort(function (a, b) { return ys[b] - ys[a]; })[0];
    if (F.yillik && F.butce && F.butce.yil && ys[F.butce.yil]) yil = +F.butce.yil;   // veri kaynağı: yıllar tek tabloda; bütçesi olan en yeni yıl
    var ay = [], kisi = [], disYil = 0;
    for (i = 0; i < 12; i++) { ay.push([0, 0, 0, 0]); kisi.push({}); }
    for (i = 0; i < F.n; i++) {
      var p = DT.parts(K.tarih[i]), m = K.ay ? K.ay[i] : p.m;
      if (p.y !== yil) { disYil++; continue; }
      ay[m - 1][K.fonk[i]] += K.tutar[i];
      if (K.bagisci[i] && K.kid[i] >= 0) kisi[m - 1][K.kid[i]] = 1;
    }
    return { yil: yil, ay: ay, bagisci: kisi.map(function (x) { return Object.keys(x).length; }), disYil: disYil };
  }

  /* ---- birleşik model ---- */
  /** depo: GM deposu · from, to: dönem (seri gün; null = tümü) · today · onc: karşılaştırma dönemi (verilmezse GM.onceki)
   *  { donem, onceki, var: {es, mih, mali}, es, mih, mali (dönem toplamları ve dökümler), bolgeler: [18 bölge: es, mih, mali, birim], digerB, on: önceki dönem toplamları,
   *    seri: {es, mih, mali}, birim: aylık birim maliyetler, uyari: [], mutabakat: [] } */
  GM.model = function (depo, from, to, today, onc) {
    var a = from == null ? -1e9 : from, b = to == null ? 1e9 : to;
    if (onc === undefined) onc = GM.onceki(from, to, today);
    var R = { donem: { from: from, to: to }, onceki: onc, today: today, var: { es: !!depo.es, mih: !!depo.mih, mali: !!depo.mali }, on: {}, seri: {} };
    if (depo.es) { R.es = esTopla(depo.es, a, b, from == null && to == null); R.seri.es = esSeri(depo.es, today); if (onc) R.on.es = esTopla(depo.es, onc.from, onc.to).T; }
    if (depo.mih) {
      R.mih = mihTopla(depo.mih, a, b, today); R.mih.huni = mihHuni(depo.mih, a, b, today); R.seri.mih = mihSeri(depo.mih, today);
      if (onc) R.on.mih = mihTopla(depo.mih, onc.from, onc.to, today).T;
    }
    if (depo.mali) { R.mali = maliTopla(depo.mali, a, b); R.seri.mali = maliSeri(depo.mali); R.mali.butce = depo.mali.butce; R.mali.sarf = depo.mali.sarf; if (onc) R.on.mali = maliTopla(depo.mali, onc.from, onc.to).T; }
    R.bolgeler = GM.BOLGE.map(function (bl) {
      var o = { i: bl.i, kod: bl.kod, ad: bl.ad, tam: bl.tam, es: R.es ? R.es.B[bl.i] : null, mih: R.mih ? R.mih.B[bl.i] : null, mali: R.mali ? R.mali.B[bl.i] : null };
      // bölgenin birim maliyetleri: mihmandarlık gideri / toplanan ürün, ürün taşıma gideri / taşıma
      o.topBasi = o.mali && o.mih ? oran(o.mali.fonk[1], o.mih.top) : null;
      o.tasBasi = o.mali && o.mih ? oran(o.mali.fonk[2], o.mih.tasima) : null;
      o.veri = !!((o.es && o.es.talep) || (o.mih && (o.mih.talep || o.mih.top || o.mih.tasima || o.mih.skPlan)) || (o.mali && o.mali.satir));
      return o;
    });
    R.birim = GM.birim(depo);
    R.uyari = GM.uyarilar(depo, R, today);
    R.mutabakat = GM.mutabakat(depo);
    return R;
  };
  /** aylık birim maliyetler (mali verinin yılı): Genel Müdürlüğün Aylık Rapor hesabı.
   *  ürün taşıma: ürün taşıma gideri / yurt içi ürün taşıma · mihmandarlık: mihmandarlık gideri / hizmet verilen bağışçı · kazanım: kazanım gideri / kazanım sayısı
   *  nakil başına: bütün giderler / (yurt içi + yurt dışı). Sayılar önce Aylık Rapor sayfasından, yoksa mihmandarlık dosyasından ve giderdeki farklı bağışçıdan. */
  GM.birim = function (depo) {
    if (!depo.mali) return null;
    var Sr = maliSeri(depo.mali), AR = depo.mali.aylikRapor, MA = depo.mih ? GM.mihAylik(depo.mih, Sr.yil) : null, L = [];
    for (var m = 0; m < 12; m++) {
      var g = Sr.ay[m], ar = AR ? AR[m] : null;
      var yi = ar && ar.yi != null ? ar.yi : (MA ? MA.yi[m] : null), yd = ar && ar.yd != null ? ar.yd : (MA ? MA.yd[m] : null);
      var mb = ar && ar.mb != null ? ar.mb : (Sr.bagisci[m] || null), kz = ar && ar.kz != null ? ar.kz : null;
      var top = g[0] + g[1] + g[2] + g[3], nakil = yi != null && yd != null ? yi + yd : null;
      L.push({ ay: m, gider: g, toplam: top, yi: yi, yd: yd, mb: mb, kz: kz, nakil: nakil,
        kaynak: { yi: ar && ar.yi != null ? 'rapor' : MA ? 'mih' : null, mb: ar && ar.mb != null ? 'rapor' : 'gider' },
        mihYi: MA ? MA.yi[m] : null, mihYd: MA ? MA.yd[m] : null,
        tasBirim: oran(g[2], yi), mihBirim: oran(g[1], mb), kazBirim: oran(g[0], kz), nakilBasi: oran(top, nakil) });
    }
    return { yil: Sr.yil, ay: L };
  };

  /* ---- uyarılar ---- */
  /** [{ alan: 'es'|'mih'|'mali'|'veri', onem: 2 (kırmızı) | 1 (turuncu) | 0 (bilgi), baslik, metin, sayi, bolge: [[bölge sırası, sayı]] } ] */
  GM.uyarilar = function (depo, R, today) {
    var U = [], ekle = function (alan, onem, baslik, sayi, metin, bolge) { if (sayi) U.push({ alan: alan, onem: onem, baslik: baslik, sayi: sayi, metin: metin, bolge: bolge || null }); };
    var bol = function (sayac) { return Object.keys(sayac).map(function (k) { return [+k, sayac[k]]; }).sort(function (x, y) { return y[1] - x[1]; }); };
    if (depo.es) {
      var E = depo.es, Hh = esHazirla(E), K = E.k, n30 = {}, t14 = {}, vk = {}, vkB = {}, vkN = 0, i, SORu = esSorumlu(E);
      for (i = 0; i < E.n; i++) {
        var sn = Hh.son[i], bb = SORu[i] >= 0 ? SORu[i] : GM.B_DIGER;
        if (sn === 12 && K.talep[i] != null && today - K.talep[i] > 30) art(n30, bb);
        if (sn === 11 && K.nalim[i] != null && today - K.nalim[i] > 14) art(t14, bb);
        if (K.vk[i] >= 0) { vkN++; art(vkB, bb); S(E.s.vk[K.vk[i]]).split(S(E.s.vk[K.vk[i]]).indexOf(';') >= 0 ? /\s*;\s*/ : /\s*,\s*/).forEach(function (p) { if (p) art(vk, p); }); }
      }
      var top = function (s) { return Object.keys(s).reduce(function (x, k) { return x + s[k]; }, 0); };
      ekle('es', 2, 'Numune 30 günden uzun süredir bekleniyor', top(n30), 'Talebi 30 günden eski olup numunesi hâlâ “Bekliyor” olan eşleşmeler.', bol(n30));
      ekle('es', 1, 'Numune alındı, 14 gündür DTL’ye teslim edilmedi', top(t14), 'Numunesi alınmış ama 14 günden uzun süredir teslim tarihi girilmemiş kayıtlar.', bol(t14));
      var syT = R.seri.es.sonucYokYil.reduce(function (x, y) { return x + (y[0] < DT.year(today) - 1 ? y[1] : 0); }, 0);
      ekle('es', 0, 'DTL’ye teslim edilmiş, sonucu girilmemiş eski kayıt', syT, 'Talebi iki yıldan eski olup “Durum Nedenleri” boş kalan kayıtlar. Yıllara göre: ' +
        R.seri.es.sonucYokYil.map(function (y) { return y[0] + ': ' + y[1].toLocaleString('tr-TR'); }).join(' · '));
      ekle('es', 1, 'Eşleşme tablosunda veri kontrol uyarısı', vkN, sirala(vk).slice(0, 6).map(function (x) { return x[0] + ' (' + x[1].toLocaleString('tr-TR') + ')'; }).join(' · '), bol(vkB));
      if (vkN) U[U.length - 1].kalite = true;   // veri kalitesi: bölgenin işleyiş durumuna (harita iğnesi) sayılmaz
    }
    if (depo.mih) {
      var M = depo.mih, Mh = mihHazirla(M), Q = M.k, skB = {}, tpB = {}, sdB = {}, erB = {}, sor = 0, j;
      for (j = 0; j < M.n; j++) {
        var b2 = Q.bolge[j] >= 0 ? Q.bolge[j] : GM.B_DIGER, sk = Q.sonsk[j] != null ? Q.sonsk[j] : Q.sk[j], oldu = mihSkOldu(Mh, Q, j);
        if (Q.skg[j] >= 0 && Mh.evet[Q.skg[j]] === 2 && sk != null && sk < today) art(skB, b2);
        var et = mihPlanTarih(Mh, Q, j), sd = Q.sds[j] >= 0 ? Mh.sds[Q.sds[j]] : 0;
        if (et != null && et < today - 3 && (sd === 1 || sd === 0) && oldu) art(tpB, b2);
        if (mihErtelendi(Mh, Q, j) && (sd === 1 || sd === 5 || sd === 0)) art(erB, b2);
        if (oldu && !sd && sk != null && sk < today - 14) art(sdB, b2);
        if (Q.tie[j] >= 0 && Mh.tie[Q.tie[j]] === 5) sor++;
      }
      var tp2 = function (s) { return Object.keys(s).reduce(function (x, k) { return x + s[k]; }, 0); };
      ekle('mih', 2, 'Toplama tarihi geçmiş, sonucu girilmemiş süreç', tp2(tpB), 'Planlanan toplama tarihi geçtiği hâlde “Toplandı” ya da iptal / erteleme işlenmemiş süreçler.', bol(tpB));
      ekle('mih', 1, 'Toplama ertelenmiş, yeni tarih girilmemiş', tp2(erB), 'Bağışçısı uygun bulunmuş (ya da değerlendirmesi ertelenmiş), toplaması ertelenmiş ve arkasından yeni toplama tarihi yazılmamış süreçler.', bol(erB));
      ekle('mih', 1, 'Sağlık kontrolü tarihi geçmiş, hâlâ “Bekliyor”', tp2(skB), 'Sağlık kontrolü günü geçtiği hâlde gidildi / gidilmedi bilgisi girilmemiş süreçler.', bol(skB));
      ekle('mih', 1, 'Sağlık kontrolü yapılmış, değerlendirme sonucu yok', tp2(sdB), 'Sağlık kontrolünün üzerinden 14 gün geçtiği hâlde Sağlık Değerlendirme Sonucu boş olan süreçler.', bol(sdB));
      ekle('mih', 0, 'Toplama erteleme / iptal sütununda belirsiz değer', sor, 'ERTELEME / İPTAL dışında yazılmış değerler; Excel’de düzeltilmelidir.');
    }
    if (depo.mali) {
      var F = depo.mali, neg = {}, negT = 0, dg = 0, k2;
      for (k2 = 0; k2 < F.n; k2++) { if (F.k.tutar[k2] < 0) { art(neg, F.k.bolge[k2] >= 0 ? F.k.bolge[k2] : GM.B_DIGER); negT += F.k.tutar[k2]; } if (F.k.bolge[k2] === GM.B_DIGER) dg++; }
      var negN = Object.keys(neg).reduce(function (x, k) { return x + neg[k]; }, 0);
      ekle('mali', 0, 'Eksi tutarlı gider satırı (iade / düzeltme)', negN, 'Toplamı ' + Math.round(negT).toLocaleString('tr-TR') + ' ₺. Toplamlara dahildir.', bol(neg));
      ekle('mali', 1, 'Bölgesi tanınmayan gider satırı', dg, 'BÖLGE sütununda 18 bölge kan merkezi ve Kan Hizmetleri dışında bir ad var.');
      ekle('mali', 0, 'AY sütunu tarihiyle uyuşmayan gider satırı', F.ayFarki || 0, 'Aylık raporlar AY sütununa göre hesaplanır; bu satırlarda TARİH başka bir ayı gösteriyor.');
      if (R.seri.mali.disYil) ekle('mali', 0, 'Bütçe yılı dışında tarihli gider', R.seri.mali.disYil, R.seri.mali.yil + ' dışındaki tarihler aylık grafiklere girmez.');
      var Bt = F.butce;
      if (Bt && Bt.butce && Bt.gider != null && Bt.gider > Bt.butce) ekle('mali', 2, 'Gider yıl bütçesini aştı', 1, 'Gider ' + Math.round(Bt.gider).toLocaleString('tr-TR') + ' ₺, bütçe ' + Math.round(Bt.butce).toLocaleString('tr-TR') + ' ₺.');
    }
    ['es', 'mih', 'mali'].forEach(function (a) {
      var d = depo[a];
      if (!d) { U.push({ alan: 'veri', onem: 1, baslik: GM.AD[a] + ' yüklenmedi', sayi: 1, metin: 'Bu dosya alınınca ilgili ekranlar ve birleşik göstergeler dolar.', bolge: null }); return; }
      var gun = Math.floor((Date.now() - d.zaman) / 864e5);
      if (gun > 10) U.push({ alan: 'veri', onem: gun > 35 ? 2 : 1, baslik: GM.AD[a] + ' ' + gun + ' gün önce yüklendi', sayi: 1, metin: 'Güncel Excel dosyasını yeniden alın.', bolge: null });
      (d.uyari || []).forEach(function (u) { U.push({ alan: 'veri', onem: 1, baslik: GM.AD[a] + ': ' + u, sayi: 1, metin: '', bolge: null }); });
    });
    return U.sort(function (x, y) { return y.onem - x.onem || y.sayi - x.sayi; });
  };

  /* ---- mutabakat: alınan sayılar Excel'in kendi toplamlarıyla tutuyor mu ---- */
  var UYG_NOT = 'Uygulamada kayıt düzenlendi; dosyadaki sayı Excel’de yeniden hesaplanınca güncellenir';
  GM.mutabakat = function (depo) {
    var L = [];
    if (depo.es) {
      var E = depo.es, Hh = esHazirla(E), fark = 0, dosyada = E.s.son.length > 0;
      if (dosyada) for (var i = 0; i < E.n; i++) { if (E.k.son[i] < 0 || fold(E.s.son[E.k.son[i]]) !== fold(Hh.son[i] < 10 ? E.s.durum[E.k.durum[i]] : GM.ES_SON_AD[Hh.son[i]])) fark++; }
      // uygulamada kayıt düzenlendiyse (KT) dosyanın kendi sayısı eskidir: Excel dosyayı açıp yeniden hesaplayınca güncellenir
      L.push({ alan: 'es', ad: 'Eşleşme kayıt sayısı', alinan: E.n, dosya: E.dosyaKontrol, ok: !!E.uygulama || E.dosyaKontrol == null || E.dosyaKontrol === E.n, not: E.uygulama ? UYG_NOT : E.dosyaKontrol == null ? 'Dosyada Kontrol sayfası yok' : 'Dosyanın Kontrol sayfasıyla karşılaştırıldı' });
      if (dosyada) L.push({ alan: 'es', ad: 'Son Durum (hesaplanan = dosyadaki)', alinan: E.n - fark, dosya: E.n, ok: fark === 0, not: fark ? fark + ' kayıtta dosyadaki Son Durum farklı' : 'Her kayıt tek bir son duruma düşüyor' });
    }
    if (depo.mih) L.push({ alan: 'mih', ad: 'Mihmandarlık süreç sayısı', alinan: depo.mih.n, dosya: null, ok: true, not: 'URUN_TASIMA sayfasındaki dolu satırlar' });
    if (depo.mali) {
      var F = depo.mali, top = 0, yilTop = {}; for (var j = 0; j < F.n; j++) { top += F.k.tutar[j]; var yj = DT.year(F.k.tarih[j]); yilTop[yj] = (yilTop[yj] || 0) + F.k.tutar[j]; }
      var g = F.butce && F.butce.gider != null ? F.butce.gider : null;
      // veri kaynağı: gider tablosu yıl yıl BÜTÇE sayfasındaki toplamla karşılaştırılır
      if (F.yillik) Object.keys(F.yillik).sort().forEach(function (y) { var by = F.yillik[y].butce, gy = by && by.gider != null ? by.gider : null; if (gy == null && !yilTop[y]) return;
        L.push({ alan: 'mali', ad: y + ' gider toplamı (₺)', alinan: r2(yilTop[y] || 0), dosya: gy, ok: !!F.uygulama || gy == null || Math.abs(gy - (yilTop[y] || 0)) < 1, not: F.uygulama ? UYG_NOT : gy == null ? 'BÜTÇE sayfasında bu yılın gideri yok' : 'Veri kaynağının BÜTÇE sayfasıyla karşılaştırıldı', para: true }); });
      else L.push({ alan: 'mali', ad: 'Gider toplamı (₺)', alinan: r2(top), dosya: g, ok: !!F.uygulama || g == null || Math.abs(g - top) < 1, not: F.uygulama ? UYG_NOT : g == null ? 'Gelir-Gider Raporu’nda GİDER hücresi yok' : 'Gelir-Gider Raporu’ndaki GİDER ile karşılaştırıldı', para: true });
    }
    return L;
  };

  /* ---- kayıt listeleri (Uyarılar ve bölge ayrıntısı): kişisel bilgi yok, yalnız barkod, bölge, tarihler ---- */
  GM.esBekleyen = function (depo, today, bolge) {
    if (!depo.es) return [];
    var E = depo.es, Hh = esHazirla(E), K = E.k, L = [], SOR = esSorumlu(E);
    for (var i = 0; i < E.n; i++) {
      var sn = Hh.son[i];
      if (sn !== 11 && sn !== 12) continue;
      if (bolge != null && SOR[i] !== bolge) continue;
      L.push({ unit: K.unit[i], bolge: SOR[i], talep: K.talep[i], alim: K.nalim[i], tur: sn === 12 ? 'Numune bekleniyor' : 'Teslim bekleniyor', gun: today - (sn === 12 ? K.talep[i] : (K.nalim[i] != null ? K.nalim[i] : K.talep[i])) });
    }
    return L.sort(function (a, b) { return b.gun - a.gun; });
  };
  GM.mihPlan = function (depo, today, gun, bolge) {
    if (!depo.mih) return [];
    var M = depo.mih, Hh = mihHazirla(M), K = M.k, L = [];
    for (var i = 0; i < M.n; i++) {
      var et = mihPlanTarih(Hh, K, i);
      if (et == null || et < today || et > today + gun) continue;
      if (bolge != null && K.bolge[i] !== bolge) continue;
      L.push({ barkod: K.barkod[i], bolge: K.bolge[i], top: et, gcsf: K.gcsf[i], merkez: K.tm[i] >= 0 ? M.s.tm[K.tm[i]] : '', nmil: K.nmil[i] >= 0 ? M.s.nmil[K.nmil[i]] : '', yurtDisi: !!K.yurtDisi[i] });
    }
    return L.sort(function (a, b) { return a.top - b.top; });
  };

  /* ---- yönetici raporu: rapor motorunun (rapor.js, pdf-rapor.js) blok biçimiyle model; PDF'i rapor motoru üretir ---- */
  GM.rapor = function (M, depo, from, to, today, donemAd) {
    var GM_S = ['#2563EB', '#0D9488', '#7C3AED'], B = [], E = M.es && M.es.T, Q = M.mih && M.mih.T, F = M.mali && M.mali.T, kp = [];
    var num = function (v) { return v == null ? '–' : v.toLocaleString('tr-TR'); };
    var zaman = function (ms) { var d = new Date(ms), z = function (x) { return (x < 10 ? '0' : '') + x; }; return z(d.getDate()) + '.' + z(d.getMonth() + 1) + '.' + d.getFullYear(); };
    var col = function (t, f) { return { t: t, f: f || 'txt' }; }, H = function (t, s2) { return { type: 'h', text: t, sub: s2 }; };
    if (E) kp.push({ v: E.talep, f: 'int', l: 'Eşleşme talebi', c: GM_S[0] }, { v: E.nOran, f: 'pct', l: 'Numune alma oranı', c: GM_S[1] }, { v: E.dtlOran, f: 'pct', l: 'DTL teslim oranı', c: GM_S[2] }, { v: E.nakil, f: 'int', l: 'Nakil', c: '#15803d' });
    if (Q) kp.push({ v: Q.sk, f: 'int', l: 'Sağlık kontrolü', c: GM_S[1] }, { v: Q.top, f: 'int', l: 'Hücresel ürün toplama', c: GM_S[0] }, { v: Q.tasima, f: 'int', l: 'Ürün taşıma', c: GM_S[2] });
    if (F) kp.push({ v: F.toplam, f: 'tl0', l: 'Toplam gider', c: '#A3262A' });
    B.push({ type: 'kpis', items: kp });
    var U = M.uyari.filter(function (u) { return u.onem >= 1 && u.alan !== 'veri'; }).slice(0, 6);
    B.push({ type: 'bulgular', title: 'Dikkat gerektirenler', items: U.length ? U.map(function (u) { return { t: u.baslik + ': ' + num(u.sayi), k: u.onem === 2 ? 'kotu' : 'uyari' }; }) : [{ t: 'Açık uyarı yok.', k: 'bilgi' }] });
    if (Q) B.push({ type: 'huni', title: 'Süreç hunisi · talepten toplamaya', f: 'int', rows: [['Talep (tüm süreç)', M.mih.huni.talep], ['Sağlık kontrolüne gitti', M.mih.huni.sk], ['Uygun bulundu', M.mih.huni.uygun], ['Ürün toplandı', M.mih.huni.top]] });
    var Bl = M.bolgeler.slice(0, 18).filter(function (b) { return b.veri; });
    if (E) {
      B.push({ type: 'break' }, H('Eşleşme', 'bölgelere göre · bağışta bulunulan KHBM · dönemde talebi gelen kayıtların bugünkü durumu'));
      B.push({ type: 'table', cols: [col('Bölge'), col('Talep', 'int'), col('Numune alındı', 'int'), col('Numune %', 'pct'), col('DTL teslim', 'int'), col('DTL %', 'pct'), col('Nakil', 'intz'), col('Vazgeçme %', 'pct'), col('Numune süresi (gün)', 'dec1'), col('Bekleyen', 'intz')],
        rows: Bl.filter(function (b) { return b.es.talep; }).map(function (b) { var e = b.es; return [b.ad, e.talep, e.nAlindi, e.nOran, e.dtl, e.dtlOran, e.nakil, e.vazOran, e.nSure, e.bekleyen]; }),
        tot: ['Türkiye', E.talep, E.nAlindi, E.nOran, E.dtl, E.dtlOran, E.nakil, E.vazOran, E.nSure, E.bekleyen] });
      // sayfaya sığsın: ilk yedi durum, kalanı “Diğer”
      var sd = M.es.sonDurum.slice(0, 7).map(function (x) { return [x[0], x[1], GM_S[0]]; }), kalan = M.es.sonDurum.slice(7).reduce(function (t, x) { return t + x[1]; }, 0);
      if (kalan) sd.push(['Diğer durumlar', kalan, '#94A3B8']);
      B.push({ type: 'hbars', title: 'Son durum dağılımı', f: 'int', rows: sd });
    }
    if (Q) {
      B.push({ type: 'break' }, H('Mihmandarlık ve ürün taşıma', 'bölgelere göre · toplama: süreci takip eden KHBM, taşıma: kuryenin bölgesi'));
      B.push({ type: 'table', cols: [col('Bölge'), col('Talep', 'intz'), col('Sağlık kontrolü', 'intz'), col('Uygun %', 'pct'), col('Toplanan', 'intz'), col('Yurt dışı', 'intz'), col('Toplama iptali', 'intz'), col('Taşıma', 'intz'), col('Havayolu', 'intz'), col('Kurye', 'intz')],
        rows: M.bolgeler.filter(function (b) { return b.mih && (b.mih.talep || b.mih.top || b.mih.tasima); }).map(function (b) { var q = b.mih; return [b.ad, q.talep, q.sk, q.uygunOran, q.top, q.topYD, q.topIptal, q.tasima, q.hava, q.kurye]; }),
        tot: ['Türkiye', Q.talep, Q.sk, Q.uygunOran, Q.top, Q.topYD, Q.topIptal, Q.tasima, Q.hava, Q.kurye] });
    }
    if (F) {
      B.push({ type: 'break' }, H('Mali işler', 'bölge ve fonksiyona göre gider'));
      B.push({ type: 'table', cols: [col('Bölge'), col('Kazanım', 'tl0'), col('Mihmandarlık', 'tl0'), col('Ürün taşıma', 'tl0'), col('Toplam', 'tl0'), col('Pay', 'pct')],
        rows: M.bolgeler.filter(function (b) { return b.mali && b.mali.toplam; }).map(function (b) { var f = b.mali; return [b.ad, f.fonk[0], f.fonk[1], f.fonk[2], f.toplam, F.toplam ? f.toplam / F.toplam : null]; }),
        tot: ['Türkiye', F.fonk[0], F.fonk[1], F.fonk[2], F.toplam, 1] });
      if (M.birim) {
        var dolu = M.birim.ay.filter(function (a) { return a.toplam > 0; });
        B.push({ type: 'break' }, H('Birim maliyetler · ' + M.birim.yil, 'aylık · gider ÷ sayı'));
        B.push({ type: 'table', cols: [col('Ay'), col('Yurt içi taşıma', 'intz'), col('Yurt dışı toplama', 'intz'), col('Mihm. bağışçı', 'intz'), col('Kazanım', 'intz'), col('Taşıma birim', 'tl0'), col('Mihm. birim', 'tl0'), col('Kazanım birim', 'tl0'), col('Nakil başına', 'tl0')],
          rows: dolu.map(function (a) { return [DT.AYLAR[a.ay], a.yi, a.yd, a.mb, a.kz, a.tasBirim, a.mihBirim, a.kazBirim, a.nakilBasi]; }) });
      }
    }
    var m = { tur: 'gm', title: 'Türkiye Geneli · Yönetici Raporu', kurum: 'KAN HİZMETLERİ GENEL MÜDÜRLÜĞÜ', kurumKisa: 'Genel Müdürlük ·', period: donemAd || (from == null ? 'Tüm kayıtlar' : DT.fmt(from) + ' – ' + DT.fmt(to)), landscape: true, gizlilik: false, ozet: 'Eşleşme, mihmandarlık ve mali işler · bölgelere göre', blocks: B, raporTarihi: DT.fmt(today),
      aralik: from == null ? 'Bütün kayıtlar' : DT.fmt(from) + ' – ' + DT.fmt(to),
      notlar: ['Kaynak: ' + ['es', 'mih', 'mali'].filter(function (a) { return depo[a]; }).map(function (a) { return GM.AD[a] + ' (' + zaman(depo[a].zaman) + ')'; }).join(' · '), 'Kişisel bilgi içermez.'],
      footer: 'Donör Takip · Türkiye Geneli · ' + DT.fmt(today), dosya: 'Turkiye_Geneli_' + (from == null ? 'tum_kayitlar' : DT.iso(from) + '_' + DT.iso(to)) };
    m.info = [m.aralik + '  ·  Rapor tarihi: ' + m.raporTarihi].concat(m.notlar);
    var no = 0; B.forEach(function (b) { if (b.type === 'h') b.no = ++no; });
    return m;
  };

  /* ---- dışa / içe aktarma (başka cihaza, ör. yöneticinin telefonuna) ---- */
  GM.disa = function (depo) {
    var o = { tur: GM.TUR, surum: GM.SURUM, olusturma: new Date().toISOString() };
    ['es', 'mih', 'mali'].forEach(function (a) { if (depo[a]) { o[a] = {}; Object.keys(depo[a]).forEach(function (k) { if (k.charAt(0) !== '_') o[a][k] = depo[a][k]; }); } else o[a] = null; });
    return o;
  };

  root.GM = GM;
})(typeof window !== 'undefined' ? window : this);
