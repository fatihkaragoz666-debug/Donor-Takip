/* Donör Takip – iş mantığı.
 * Excel dosyasındaki (Hesap sayfası ve takip sayfaları) formüllerin JavaScript karşılığı.
 * Tarihler Excel seri numarası olarak tutulur (1899-12-30 = 0), böylece hesaplar Excel ile birebir aynı olur.
 */
(function (root) {
  'use strict';
  var DT = {};

  /* ---------------- Tarih ---------------- */
  var MS = 86400000, EPOCH = Date.UTC(1899, 11, 30);
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  DT.serial = function (y, m, d) { return Math.round((Date.UTC(y, m - 1, d) - EPOCH) / MS); };
  DT.parts = function (s) { var t = new Date(EPOCH + s * MS); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }; };
  DT.weekday = function (s) { var w = new Date(EPOCH + s * MS).getUTCDay(); return w === 0 ? 7 : w; }; // Pzt=1 … Paz=7
  DT.today = function () {
    if (root.__TODAY) return root.__TODAY;
    var n = new Date(); return DT.serial(n.getFullYear(), n.getMonth() + 1, n.getDate());
  };
  DT.fmt = function (s) { if (s == null || s === '') return ''; var p = DT.parts(s); return pad(p.d) + '.' + pad(p.m) + '.' + p.y; };
  DT.fmtShort = function (s) { if (s == null || s === '') return ''; var p = DT.parts(s); return pad(p.d) + '.' + pad(p.m); };
  DT.iso = function (s) { if (s == null || s === '') return ''; var p = DT.parts(s); return p.y + '-' + pad(p.m) + '-' + pad(p.d); };
  DT.fromIso = function (str) {
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(str || '');
    return m ? DT.serial(+m[1], +m[2], +m[3]) : null;
  };
  DT.parseDateText = function (str) {
    str = String(str == null ? '' : str).trim();
    var m = /^(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4})$/.exec(str);
    if (m) return DT.serial(+m[3], +m[2], +m[1]);
    return DT.fromIso(str);
  };
  DT.year = function (s) { return DT.parts(s).y; };
  DT.month = function (s) { return DT.parts(s).m; };
  DT.weekStart = function (s) { return s - DT.weekday(s) + 1; };

  DT.AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  DT.AYLAR_B = ['OCAK', 'ŞUBAT', 'MART', 'NİSAN', 'MAYIS', 'HAZİRAN', 'TEMMUZ', 'AĞUSTOS', 'EYLÜL', 'EKİM', 'KASIM', 'ARALIK'];
  DT.GUNLER = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
  DT.GUNLER_B = ['PAZARTESİ', 'SALI', 'ÇARŞAMBA', 'PERŞEMBE', 'CUMA', 'CUMARTESİ', 'PAZAR'];
  DT.gun = function (s) { return DT.GUNLER[DT.weekday(s) - 1]; };

  /* ---------------- Metin ---------------- */
  function S(v) { return v == null ? '' : String(v); }
  // Excel SEARCH büyük/küçük harf duyarsız: Türkçe İ/I/ı farkını da yok sayıyoruz.
  function fold(v) { return S(v).replace(/[İIı]/g, 'i').toLowerCase(); }
  function has(text) {
    var f = fold(text);
    for (var i = 1; i < arguments.length; i++) if (f.indexOf(fold(arguments[i])) >= 0) return true;
    return false;
  }
  function xtrim(v) { return S(v).replace(/ +/g, ' ').trim(); } // Excel TRIM
  function eqi(a, b) { return fold(xtrim(a)) === fold(xtrim(b)); }
  function normKey(v) {
    return xtrim(v).toUpperCase().replace(/İ/g, 'I').replace(/Ş/g, 'S').replace(/Ğ/g, 'G')
      .replace(/Ü/g, 'U').replace(/Ö/g, 'O').replace(/Ç/g, 'C');
  }
  DT.S = S; DT.fold = fold; DT.has = has; DT.xtrim = xtrim; DT.eqi = eqi; DT.normKey = normKey;

  /* ---------------- Merkez (Türkiye geneli kullanım) ----------------
   * Uygulama her bölge kan merkezinde kullanılır. Merkeze özgü bilgiler (kod, ad, birim, merkez ili, ilçeler, GVM, bağlı KBM'ler)
   * state.settings.merkez'de durur ve DT.merkezAyarla ile DT.MERKEZ olur. Hesaplar “merkez ili” üzerinden yapılır:
   * eskiden sabit olan “Ankara içi / dışı” artık “<merkez ili> içi / dışı”dır. Orta Anadolu BKM (OABKM) için sonuçlar aynıdır.
   * Merkez listesi TÜRKÖK GVM'leridir (18 bölge kan merkezi); il ancak kaynakla doğrulandıysa dolu gelir, gerisini merkez yazar. */
  DT.MERKEZLER = [
    ['Avrupa GVM', 'Avrupa Bölge Kan Merkezi', 'ABKM', 'İSTANBUL'], ['Batı Akdeniz GVM', 'Batı Akdeniz Bölge Kan Merkezi', 'BAKBKM', 'ANTALYA'],
    ['Batı Anadolu GVM', 'Batı Anadolu Bölge Kan Merkezi', 'BANBKM', 'ESKİŞEHİR'], ['Batı Karadeniz GVM', 'Batı Karadeniz Bölge Kan Merkezi', 'BKBKM', 'DÜZCE'],
    ['Doğu Akdeniz GVM', 'Doğu Akdeniz Bölge Kan Merkezi', 'DAKBKM', 'GAZİANTEP'], ['Doğu Anadolu GVM', 'Doğu Anadolu Bölge Kan Merkezi', 'DANBKM', 'ERZURUM'],
    ['Doğu Karadeniz GVM', 'Doğu Karadeniz Bölge Kan Merkezi', 'DKBKM', 'TRABZON'], ['Ege GVM', 'Ege Bölge Kan Merkezi', 'EBKM', 'İZMİR'],
    ['Güney Anadolu GVM', 'Güney Anadolu Bölge Kan Merkezi', 'GABKM', 'DİYARBAKIR'], ['Güney Batı Anadolu GVM', 'Güney Batı Anadolu Bölge Kan Merkezi', 'GBABKM', 'MALATYA'],
    ['Güney Doğu GVM', 'Güney Doğu Bölge Kan Merkezi', 'GDBKM', 'VAN'], ['Güney Ege GVM', 'Güney Ege Bölge Kan Merkezi', 'GEBKM', 'DENİZLİ'],
    ['Güney Marmara GVM', 'Güney Marmara Bölge Kan Merkezi', 'GMBKM', 'BURSA'], ['İç Anadolu GVM', 'İç Anadolu Bölge Kan Merkezi', 'IABKM', 'KAYSERİ'],
    ['Kuzey Marmara GVM', 'Kuzey Marmara Bölge Kan Merkezi', 'KMBKM', 'İSTANBUL'], ['Orta Akdeniz GVM', 'Orta Akdeniz Bölge Kan Merkezi', 'OAKBKM', 'ADANA'],
    ['Orta Anadolu GVM', 'Orta Anadolu Bölge Kan Merkezi', 'OABKM', 'ANKARA'], ['Orta Karadeniz GVM', 'Orta Karadeniz Bölge Kan Merkezi', 'OKBKM', 'SAMSUN']];
  DT.ANKARA_ILCE = ['ALTINDAĞ', 'AYAŞ', 'BALA', 'BEYPAZARI', 'ÇAMLIDERE', 'ÇANKAYA', 'ÇUBUK', 'ELMADAĞ', 'ETİMESGUT', 'EVREN', 'GÖLBAŞI', 'GÜDÜL', 'HAYMANA',
    'KAHRAMANKAZAN', 'KAZAN', 'KALECİK', 'KEÇİÖREN', 'KIZILCAHAMAM', 'MAMAK', 'NALLIHAN', 'POLATLI', 'PURSAKLAR', 'SİNCAN', 'ŞEREFLİKOÇHİSAR', 'YENİMAHALLE', 'AKYURT'];
  DT.OABKM_KBM = ['Ankara KBM', 'Ankara Batı KBM', 'Çorum KBM', 'Kastamonu KBM', 'Kırıkkale KBM', 'Konya KBM'];
  /* 18 bölgenin hazır ayarı (1.0.107): bölge seçilince bağlı kan bağış merkezleri ve merkez ilinin ilçeleri dolu gelir.
   * Bağlı merkezler Türkiye eşleşme tablosundaki “Bağışta Bulunulan GVM – Bağlı KBM / BKM” eşlemesinden çıkarıldı (kurum adlarıdır, kişisel
   * veri değildir); bölge kendi listesini Ayarlar › Merkez’den düzeltir. Bölge paketi yüklenince pakettekilerle birleşir. */
  DT.MERKEZ_KBM = {
    ABKM: ['Çapa KBM', 'Başakşehir KBM', 'Çorlu KBM', 'Lüleburgaz KBM', 'Edirne KBM'],
    BAKBKM: ['Antalya BKM', 'Isparta KBM', 'Burdur KBM'],
    BANBKM: ['Eskişehir BKM', 'Kütahya KBM', 'Afyon KBM'],
    BKBKM: ['Düzce BKM', 'Kocaeli KBM', 'Sakarya KBM', 'Karabük KBM', 'Zonguldak KBM'],
    DAKBKM: ['Gaziantep BKM', 'Şanlıurfa KBM', 'Kahramanmaraş KBM', 'Kilis KBM'],
    DANBKM: ['Erzurum BKM', 'Erzincan KBM', 'Kars KBM', 'Ağrı KBM'],
    DKBKM: ['Trabzon BKM', 'Rize KBM', 'Giresun KBM', 'Artvin KBM', 'Gümüşhane KBM'],
    EBKM: ['İzmir BKM', 'Manisa KBM', 'Aydın KBM', 'Ödemiş KBM'],
    GABKM: ['Diyarbakır BKM', 'Batman KBM', 'Mardin KBM', 'Siirt KBM'],
    GBABKM: ['Malatya BKM', 'Elazığ KBM', 'Adıyaman KBM'],
    GDBKM: ['Van BKM', 'Muş KBM'],
    GEBKM: ['Denizli BKM', 'Marmaris KBM', 'Uşak KBM'],
    GMBKM: ['Bursa BKM', 'Balıkesir KBM', 'Çanakkale KBM', 'Yalova KBM'],
    IABKM: ['Kayseri BKM', 'Sivas KBM', 'Nevşehir KBM', 'Yozgat KBM', 'Kırşehir KBM'],
    KMBKM: ['Kuzey Marmara BKM', 'Zeynep Kamil KBM', 'Çekmeköy KBM'],
    OAKBKM: ['Adana BKM', 'İskenderun KBM', 'Mersin KBM'],
    OABKM: DT.OABKM_KBM,
    OKBKM: ['Samsun BKM', 'Ordu KBM', 'Tokat KBM', 'Amasya KBM']
  };
  // merkez illerinin ilçeleri: yalnız ilçe yazılan ikamet de merkez ili (şehir içi) sayılır
  DT.MERKEZ_ILCE = {
    'İSTANBUL': 'ADALAR ARNAVUTKÖY ATAŞEHİR AVCILAR BAĞCILAR BAHÇELİEVLER BAKIRKÖY BAŞAKŞEHİR BAYRAMPAŞA BEŞİKTAŞ BEYKOZ BEYLİKDÜZÜ BEYOĞLU BÜYÜKÇEKMECE ÇATALCA ÇEKMEKÖY ESENLER ESENYURT EYÜPSULTAN FATİH GAZİOSMANPAŞA GÜNGÖREN KADIKÖY KAĞITHANE KARTAL KÜÇÜKÇEKMECE MALTEPE PENDİK SANCAKTEPE SARIYER SİLİVRİ SULTANBEYLİ SULTANGAZİ ŞİLE ŞİŞLİ TUZLA ÜMRANİYE ÜSKÜDAR ZEYTİNBURNU',
    'ANTALYA': 'AKSEKİ AKSU ALANYA DEMRE DÖŞEMEALTI ELMALI FİNİKE GAZİPAŞA GÜNDOĞMUŞ İBRADI KAŞ KEMER KEPEZ KONYAALTI KORKUTELİ KUMLUCA MANAVGAT MURATPAŞA SERİK',
    'ESKİŞEHİR': 'ALPU BEYLİKOVA ÇİFTELER GÜNYÜZÜ HAN İNÖNÜ MAHMUDİYE MİHALGAZİ MİHALIÇÇIK ODUNPAZARI SARICAKAYA SEYİTGAZİ SİVRİHİSAR TEPEBAŞI',
    'DÜZCE': 'AKÇAKOCA CUMAYERİ ÇİLİMLİ GÖLYAKA GÜMÜŞOVA KAYNAŞLI YIĞILCA',
    'GAZİANTEP': 'ARABAN İSLAHİYE KARKAMIŞ NİZİP NURDAĞI OĞUZELİ ŞAHİNBEY ŞEHİTKAMİL YAVUZELİ',
    'ERZURUM': 'AŞKALE AZİZİYE ÇAT HINIS HORASAN İSPİR KARAÇOBAN KARAYAZI KÖPRÜKÖY NARMAN OLTU OLUR PALANDÖKEN PASİNLER PAZARYOLU ŞENKAYA TEKMAN TORTUM UZUNDERE YAKUTİYE',
    'TRABZON': 'AKÇAABAT ARAKLI ARSİN BEŞİKDÜZÜ ÇARŞIBAŞI ÇAYKARA DERNEKPAZARI DÜZKÖY HAYRAT KÖPRÜBAŞI MAÇKA OF ORTAHİSAR SÜRMENE ŞALPAZARI TONYA VAKFIKEBİR YOMRA',
    'İZMİR': 'ALİAĞA BALÇOVA BAYINDIR BAYRAKLI BERGAMA BEYDAĞ BORNOVA BUCA ÇEŞME ÇİĞLİ DİKİLİ FOÇA GAZİEMİR GÜZELBAHÇE KARABAĞLAR KARABURUN KARŞIYAKA KEMALPAŞA KINIK KİRAZ KONAK MENDERES MENEMEN NARLIDERE ÖDEMİŞ SEFERİHİSAR SELÇUK TİRE TORBALI URLA',
    'DİYARBAKIR': 'BAĞLAR BİSMİL ÇERMİK ÇINAR ÇÜNGÜŞ DİCLE EĞİL ERGANİ HANİ HAZRO KAYAPINAR KOCAKÖY KULP LİCE SİLVAN SUR YENİŞEHİR',
    'MALATYA': 'AKÇADAĞ ARAPGİR ARGUVAN BATTALGAZİ DARENDE DOĞANŞEHİR DOĞANYOL HEKİMHAN KALE KULUNCAK PÜTÜRGE YAZIHAN YEŞİLYURT',
    'VAN': 'BAHÇESARAY BAŞKALE ÇALDIRAN ÇATAK EDREMİT ERCİŞ GEVAŞ GÜRPINAR İPEKYOLU MURADİYE ÖZALP SARAY TUŞBA',
    'DENİZLİ': 'ACIPAYAM BABADAĞ BAKLAN BEKİLLİ BEYAĞAÇ BOZKURT BULDAN ÇAL ÇAMELİ ÇARDAK ÇİVRİL GÜNEY HONAZ KALE MERKEZEFENDİ PAMUKKALE SARAYKÖY SERİNHİSAR TAVAS',
    'BURSA': 'BÜYÜKORHAN GEMLİK GÜRSU HARMANCIK İNEGÖL İZNİK KARACABEY KELES KESTEL MUDANYA MUSTAFAKEMALPAŞA NİLÜFER ORHANELİ ORHANGAZİ OSMANGAZİ YENİŞEHİR YILDIRIM',
    'KAYSERİ': 'AKKIŞLA BÜNYAN DEVELİ FELAHİYE HACILAR İNCESU KOCASİNAN MELİKGAZİ ÖZVATAN PINARBAŞI SARIOĞLAN SARIZ TALAS TOMARZA YAHYALI YEŞİLHİSAR',
    'ADANA': 'ALADAĞ CEYHAN ÇUKUROVA FEKE İMAMOĞLU KARAİSALI KARATAŞ KOZAN POZANTI SAİMBEYLİ SARIÇAM SEYHAN TUFANBEYLİ YUMURTALIK YÜREĞİR',
    'SAMSUN': 'ALAÇAM ASARCIK ATAKUM AYVACIK BAFRA CANİK ÇARŞAMBA HAVZA İLKADIM KAVAK LADİK ONDOKUZMAYIS SALIPAZARI TEKKEKÖY TERME VEZİRKÖPRÜ YAKAKENT'
  };
  function ilBuyuk(v) { return xtrim(v).toLocaleUpperCase('tr-TR'); }
  // “İSTANBUL” → “İstanbul” (yazılarda)
  function ilBaslik(v) { return xtrim(v).toLocaleLowerCase('tr-TR').replace(/(^|[\s\-\/])(\S)/g, function (m, a, b) { return a + b.toLocaleUpperCase('tr-TR'); }); }
  DT.ilBaslik = ilBaslik;
  /** listedeki bir merkezin varsayılan profili (gvm adıyla ya da koduyla) */
  /** Koordinasyon Birimi bir bölge değildir: merkez ili Ankara, “bağlı birimler” 18 bölge kan merkezi (eşleşmede bölge seçimi) */
  DT.KOORDINASYON = 'Koordinasyon';
  DT.merkezVarsayilan = function (anahtar) {
    if (eqi(anahtar, DT.KOORDINASYON) || eqi(anahtar, 'KOOR')) return { kod: 'KOOR', ad: 'Koordinasyon Birimi', birim: 'Koordinasyon Birimi', il: 'ANKARA', ilceler: DT.ANKARA_ILCE.slice(), gvm: DT.KOORDINASYON,
      kbm: DT.MERKEZLER.map(function (r) { return r[1].replace(' Bölge Kan Merkezi', ' BKM'); }) };
    var m = DT.MERKEZLER.filter(function (r) { return eqi(r[0], anahtar) || eqi(r[2], anahtar); })[0] || DT.MERKEZLER[16];
    var oa = m[2] === 'OABKM';
    return { kod: m[2], ad: m[1], birim: 'Kök Hücre Birimi', il: m[3], ilceler: oa ? DT.ANKARA_ILCE.slice() : S(DT.MERKEZ_ILCE[m[3]]).split(' ').filter(Boolean), gvm: m[0],
      kbm: (DT.MERKEZ_KBM[m[2]] || []).slice() };
  };
  /** eksik alanları tamamlar, yazımları düzeltir; kurulmamışsa null */
  DT.merkezNormal = function (m) {
    if (!m || typeof m !== 'object' || !xtrim(m.gvm)) return null;
    var v = DT.merkezVarsayilan(m.gvm);
    var liste = function (a) { return (Array.isArray(a) ? a : S(a).split(/[\n,;]+/)).map(xtrim).filter(Boolean); };
    var kod = xtrim(m.kod).toLocaleUpperCase('tr-TR').replace(/[^A-ZÇĞİÖŞÜ0-9]/g, '').replace(/[ÇĞİÖŞÜ]/g, function (c) { return { Ç: 'C', Ğ: 'G', İ: 'I', Ö: 'O', Ş: 'S', Ü: 'U' }[c]; }).slice(0, 12);
    if (eqi(m.gvm, DT.KOORDINASYON)) kod = 'KOOR';
    return { kod: kod || v.kod, ad: xtrim(m.ad) || v.ad, birim: xtrim(m.birim) || v.birim, il: ilBuyuk(m.il != null ? m.il : v.il),
      ilceler: liste(m.ilceler).map(ilBuyuk), gvm: v.gvm, kbm: liste(m.kbm) };
  };
  DT.MERKEZ = DT.merkezVarsayilan('OABKM');
  /** kemik iliğinde toplamadan bir gün önce hastane yatışı olan hastane mi (Listeler › Yatış hastaneleri; liste yoksa eski kural: BİLKENT PEDİATRİ) */
  DT.yatisMi = function (L, hastane) { return (L && Array.isArray(L.yatis) ? L.yatis : ['BİLKENT PEDİATRİ']).some(function (y) { return eqi(y, hastane); }); };
  /** etkin merkezi ayarlar (eşleşme ve harcama modülleri de güncellenir) */
  DT.merkezAyarla = function (m) {
    DT.MERKEZ = DT.merkezNormal(m) || DT.merkezVarsayilan('OABKM');
    var R = typeof window !== 'undefined' ? window : {};
    if (R.ES && R.ES.merkezAyarla) R.ES.merkezAyarla(DT.MERKEZ);
    if (R.HR && R.HR.merkezAyarla) R.HR.merkezAyarla(DT.MERKEZ);
    return DT.MERKEZ;
  };
  /** merkez ilinin yazıdaki adı: “Ankara”; il girilmemişse “Merkez ili” */
  /** Türkçe ek: ilAd + ’da/’de/’ta/’te (tur 'de') ya da ’dan/’den/’tan/’ten (tur 'den'); ünlü uyumu ve sertleşme */
  DT.ilEk = function (ad, tur) {
    var k = S(ad).toLocaleLowerCase('tr-TR').replace(/[^a-zçğıöşüâîû]/g, '');
    var v = (k.match(/[aıoueiöüâîû]/g) || ['a']).pop(), son = k.slice(-1);
    var e = (/[aıouâû]/.test(v) ? 'a' : 'e'), d = /[fstkçşhp]/.test(son) ? 't' : 'd';
    return S(ad) + '’' + d + e + (tur === 'den' ? 'n' : '');
  };
  DT.ilDe = function () { return DT.ilEk(DT.ilAd(), 'de'); };
  /** merkez iline göre hazır yazılar: “Ankara’dan”, “Ankara’daki”, “Ankara içi”, “Ankara dışı”. Ekran ve rapor yazıları ili buradan alır;
   *  il adı yazıya elle yazılmaz ve dosya yüklenirken sabitlenmez (başka bölgede yanlış kalır: tests/bolge-yazi.test.js). */
  DT.ilDen = function () { return DT.ilEk(DT.ilAd(), 'den'); };
  DT.ilDeki = function () { return DT.ilDe() + 'ki'; };
  DT.ilIciAd = function () { return DT.ilAd() + ' içi'; };
  DT.ilDisiAd = function () { return DT.ilAd() + ' dışı'; };
  DT.ilAd = function () { return DT.MERKEZ.il ? ilBaslik(DT.MERKEZ.il) : 'Merkez ili'; };
  /** ikamet merkez ilinde mi (eskiden: ikamette “ankara” geçiyor mu). İl girilmemişse hiçbiri içeride sayılmaz. */
  DT.ilIci = function (ikamet) { return !!DT.MERKEZ.il && has(ikamet, DT.MERKEZ.il); };
  /** nakil merkezinin şehri merkez ili mi (taşıma listesindeki şehir adı) */
  DT.sehirIci = function (sehir) { return !!DT.MERKEZ.il && eqi(sehir, DT.MERKEZ.il); };

  function excelValue(s) {
    if (/^[+-]?\d+$/.test(s)) return parseInt(s, 10);
    if (/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s)) return parseFloat(s);
    return null;
  }
  // AÇIKLAMA'daki "18 kg", "19,5 KG" gibi kilo yazısı (Hesap!CJ/CK)
  DT.parseKg = function (aciklama) {
    var t = S(aciklama), i = fold(t).indexOf('kg');
    if (i < 0) return null;
    var left = xtrim(t.slice(0, i).replace(/\(/g, '').replace(/[:\-]/g, ' '));
    var parts = left.split(' '), tok = (parts[parts.length - 1] || '').replace(/,/g, '.');
    if (tok === '') return null;
    var dot = tok.indexOf('.');
    if (dot >= 0) {
      var a = excelValue(tok.slice(0, dot)); if (a == null) return null;
      var b = tok.slice(dot + 1); if (b.length === 0) return a;
      var bv = excelValue(b); if (bv == null) return null;
      return a + bv / Math.pow(10, b.length);
    }
    return excelValue(tok);
  };

  /* ---------------- Listeler ---------------- */
  DT.PROG_KEYS = [
    ['SK', 'SAĞLIK KONTROLÜ'], ['Asi', 'AŞI'], ['TopPer', 'TOPLAMA (PERİFERİK)'], ['TopKem', 'TOPLAMA (KEMİK İLİĞİ)'],
    ['Yat', 'HASTANE YATIŞ'], ['Tasima', 'ÜRÜN TAŞIMA'], ['KargoTK', 'KARGO · PZT, ÇAR, CUMA'], ['KargoAse', 'KARGO · SALI, PERŞEMBE'],
    ['EkKons', 'EK KONSÜLTASYON'], ['Sabit1', 'HAFTA İÇİ SABİT SATIR 1'], ['Sabit2', 'HAFTA İÇİ SABİT SATIR 2'],
    ['AsiSabah', 'AŞI · SABAH (sabah-akşam hastaneleri)'], ['AsiAksam', 'AŞI · AKŞAM (sabah-akşam hastaneleri)'],
    ['AsiSabahAksam', 'AŞI · SABAH-AKŞAM (hafta sonu, aynı kişide tek satır)'],
    ['AsiTakip', 'AŞI TAKİP (şehir dışında aşılanan donör, günde tek satır)'], ['TopDli', 'TOPLAMA (DLİ)']
  ];
  DT.PROG_KEYS_EXCEL = 13;   // Excel’in Listeler sayfasında W3:W15 (Prog_ adları); sonrakiler yalnız uygulamada
  DT.hospProg = function (L, h) {
    for (var i = 0; i < L.hastane.length; i++) {
      var e = L.hastane[i];
      if (eqi(e.ad, h)) return S(e.prog) === '' ? S(h) : S(e.prog);
    }
    return S(h);
  };
  /* ---------------- diğer bölge personeli (ürün taşıma) ----------------
   * d.bolgePers: programdaki yazılışıyla ad(lar): "AD SOYAD", "A VE B", "A, B VE C".
   * Liste: L.bolgePersonel = [{ bolge: 'Antalya', ad: ['AD SOYAD', …] }, …] */
  DT.bolgePersDizi = function (v) {
    return S(v).split(/\s*,\s*|\s+ve\s+/i).map(function (z) { return xtrim(z).replace(/^ve\s+/i, ''); }).filter(Boolean);
  };
  DT.bolgePersYazi = function (a) {
    a = (Array.isArray(a) ? a : DT.bolgePersDizi(a)).map(xtrim).filter(Boolean);
    return a.length <= 1 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' VE ' + a[a.length - 1];
  };
  DT.bolgeOf = function (L, ad) {
    var r = '';
    ((L && L.bolgePersonel) || []).some(function (b) { if ((b.ad || []).some(function (n) { return eqi(n, ad); })) { r = b.bolge; return true; } return false; });
    return r;
  };
  // Listeler'deki yazılış: "Bölge: AD, AD VE AD" (her satıra bir bölge)
  DT.bolgePersSatirlari = function (L) { return ((L && L.bolgePersonel) || []).map(function (b) { return b.bolge + ': ' + DT.bolgePersYazi(b.ad || []); }); };
  DT.bolgePersOku = function (metin) {
    var out = [];
    S(metin).split('\n').forEach(function (l) {
      l = xtrim(l); if (!l) return;
      var k = l.indexOf(':'), b = k > 0 ? xtrim(l.slice(0, k)) : '', ad = DT.bolgePersDizi(k > 0 ? l.slice(k + 1) : l);
      if (!ad.length) return;
      var v = out.filter(function (z) { return eqi(z.bolge, b); })[0];
      if (v) ad.forEach(function (n) { if (!v.ad.some(function (m) { return eqi(m, n); })) v.ad.push(n); });
      else out.push({ bolge: b || 'Diğer', ad: ad });
    });
    return out;
  };

  DT.inPersonel = function (L, name) {
    for (var i = 0; i < L.personel.length; i++) if (eqi(L.personel[i], name)) return L.personel[i];
    return null;
  };
  DT.holidayMap = function (L) {
    var m = {};
    (L.tatiller || []).forEach(function (t) { if (t.tarih != null) m[t.tarih] = m[t.tarih] ? m[t.tarih] + ' · ' + t.ad : S(t.ad); });
    return m;
  };
  DT.fullHoliday = function (L, s) {
    return (L.tatiller || []).some(function (t) { return t.tarih === s && fold(t.ad).indexOf('arife') < 0; });
  };
  // Programın “hafta içi” günü: Pazartesi–Cuma ve tam gün tatil değil (arife hafta içi sayılır). Sabit satırlar yalnız bu günlerde yazılır.
  DT.haftaIci = function (L, s) { return DT.weekday(s) <= 5 && !DT.fullHoliday(L, s); };
  function prepKeywords(list, field) {
    return (list || []).map(function (e) { return { k: normKey(e.kelime), v: S(e[field]) }; })
      .filter(function (e) { return e.k !== ''; });
  }
  function lastMatch(kw, text) {
    var r = null;
    for (var i = 0; i < kw.length; i++) if (text.indexOf(kw[i].k) >= 0) r = kw[i].v;
    return r;
  }

  /* ---------------- Donör türetilmiş alanları ---------------- */
  DT.derive = function (state, today) {
    var L = state.lists;
    var ctx = { L: L, today: today, tas: prepKeywords(L.tasAnahtar, 'sehir'), bas: prepKeywords(L.basAnahtar, 'baslik') };
    // aynı ad soyad: gruptaki her kayıtta kişi kararı (d.kisi) varsa uyarı kalkar. Aynı kişi kodunu taşıyan kayıtlar bir donörün
    // süreçleridir; süreç başına (sağlık kontrolü, yoksa toplama) göre sıralanır: x.kisiSira / x.kisiN
    var X = state.donors.map(function (d, i) {
      var x = deriveOne(d, i, ctx);
      x.kisiN = 0; x.kisiSira = 0; x.topSira = 0;
      return x;
    });
    DT.kisiBagla(X);
    return X;
  };

  /* ---- Kişi: donör numarası ----
   * Donör numarası (T + 14 rakam) kişiye özeldir. İlk 12 rakamı (eşleşme tablosundaki Bağışçı Unit No) aynı olan kayıtlar aynı kişinin
   * süreçleridir; ayrıca karar gerekmez. Numarası olmayan ya da numarası yanlış yazılmış kayıt aynı kişi kararıyla (d.kisi) bağlanabilir.
   * Kişi: numara ve kişi kodu üzerinden birbirine bağlı kayıtlar (x.kisiK; x.kisiN ≥ 2 ise süreç sırası x.kisiSira).
   * Karışma: aynı numara farklı ad soyadla (x.noAdFarkli), bir kişide birden çok numara (x.noCakisma); aynı ad soyad başka numarayla ve
   * karar verilmemiş (x.dupAd). */
  DT.noAnahtar = function (dno) {
    var r = S(dno).replace(/\D/g, '');
    if (r.length >= 12) return r.slice(0, 12);
    var t = fold(xtrim(dno)).replace(/\s+/g, '');
    return t ? 'x' + t : '';
  };
  DT.donorNoBicim = function (dno) { return /^[A-ZÇĞİÖŞÜ]\d{14}$/.test(xtrim(dno).replace(/\s+/g, '').toLocaleUpperCase('tr')); };
  DT.adAnahtar = function (ad) { return fold(xtrim(ad)).replace(/\s+/g, ' '); };
  DT.noTam = function (dno) { return xtrim(dno).replace(/\s+/g, '').toLocaleUpperCase('tr'); };   // numaranın yazılışı (boşluksuz, büyük harf)
  // bağışçı numarası → T.C. Kimlik No (eşleşme kayıtlarından; app.js kurar). Aynı T.C. no’lu farklı numaralar aynı kişidir
  DT.TC_NO = null;
  DT.kisiBagla = function (X) {
    var ana = X.map(function (x, i) { return i; }), ilk = Object.create(null);
    var bul = function (i) { while (ana[i] !== i) { ana[i] = ana[ana[i]]; i = ana[i]; } return i; };
    var bag = function (k, i) { if (ilk[k] == null) ilk[k] = i; else { var a = bul(ilk[k]), b = bul(i); if (a !== b) ana[b] = a; } };
    var noAd = Object.create(null), adG = Object.create(null), noYaz = Object.create(null);
    X.forEach(function (x, i) {
      x.noK = DT.noAnahtar(x.d.dno); x.tc = (DT.TC_NO && x.noK && DT.TC_NO[x.noK]) || '';
      var k = DT.kisiKod(x.d), ad = DT.adAnahtar(x.d.ad);
      if (x.noK) { bag('n' + x.noK, i); if (ad) (noAd[x.noK] = noAd[x.noK] || {})[ad] = 1; (noYaz[x.noK] = noYaz[x.noK] || {})[DT.noTam(x.d.dno)] = 1; }
      if (k) bag('k' + k, i);
      if (x.tc) bag('t' + x.tc, i);
      if (ad) (adG[ad] = adG[ad] || []).push(x);
    });
    var G = Object.create(null);
    X.forEach(function (x, i) { var r = bul(i); (G[r] = G[r] || []).push(x); });
    Object.keys(G).forEach(function (r) {
      var L = G[r], no = Object.create(null), kod = '';
      L.forEach(function (x) { if (x.noK) no[x.noK] = 1; if (!kod && DT.kisiKod(x.d)) kod = DT.kisiKod(x.d); });
      var NL = Object.keys(no).sort(), key = NL.length ? 'n:' + NL[0] : kod ? 'k:' + kod : 'd:' + L[0].d.id;
      L.sort(DT.kisiSirala);
      var topN = 0;
      L.forEach(function (x, n) {
        x.kisiK = key; x.noCakisma = NL.length > 1;
        x.noAdFarkli = !!(x.noK && Object.keys(noAd[x.noK] || {}).length > 1);
        x.noYazim = !!(x.noK && Object.keys(noYaz[x.noK] || {}).length > 1);   // aynı numara (ilk 12 rakam) kayıtlarda farklı yazılmış
        x.kisiN = L.length > 1 ? L.length : 0; x.kisiSira = L.length > 1 ? n + 1 : 0;
        x.topSira = x.stopped ? 0 : ++topN;   // kaçıncı toplama: süreci durmuş (toplanmamış) kayıtlar sayılmaz
      });
    });
    // aynı ad soyad başka kişide (başka numarayla) ve her kayıtta karar yoksa uyarı
    X.forEach(function (x) {
      var g = adG[DT.adAnahtar(x.d.ad)] || [];
      x.adN = g.length;
      var kisi = Object.create(null);
      g.forEach(function (y) { kisi[y.kisiK] = 1; });
      x.dupAd = Object.keys(kisi).length > 1 && g.some(function (y) { return !DT.kisiKod(y.d); });
    });
    return X;
  };

  /* ---- Aynı kişi (aynı ad soyad kararı) ----
   * d.kisi: kişi kodu. Aynı kodu taşıyan kayıtlar aynı kişinin süreçleri (yeniden sürece giriş, DLİ, başka hastaya bağış); aynı ad soyadlı
   * kayıtlara farklı kod verilirse farklı kişilerdir. Kod yalnız telefonda tutulur (Excel’de sütunu yok; içe aktarmada yeni kayıtlara taşınır). */
  DT.kisiKod = function (d) { return d && typeof d.kisi === 'string' ? d.kisi.trim() : ''; };
  // süreç sırası: sağlık kontrolü (yoksa toplama) tarihi, sonra toplama tarihi, sonra kayıt sırası
  DT.kisiSirala = function (a, b) {
    var ta = a.d.sk != null ? a.d.sk : a.d.top, tb = b.d.sk != null ? b.d.sk : b.d.top;
    return (ta == null ? 9e9 : ta) - (tb == null ? 9e9 : tb) || (a.d.top == null ? 9e9 : a.d.top) - (b.d.top == null ? 9e9 : b.d.top) || a.i - b.i;
  };
  // sürecin adı: “2. toplama”; duran süreçte ya da arada duran süreç varsa “3. süreç · 2. toplama”. Tek süreçli donörde boş
  DT.surecAd = function (x) {
    if (!(x.kisiN > 1)) return '';
    return !x.topSira ? x.kisiSira + '. süreç' : x.topSira === x.kisiSira ? x.topSira + '. toplama' : x.kisiSira + '. süreç · ' + x.topSira + '. toplama';
  };
  // K[i]: i. kaydın kişi numarası (aynı numara → aynı kişi). Eski bir kod, onu taşıyan ilk kaydın kişisinde kalır (her kişiye tek kod,
  // her kod tek kişiye); kodu olmayan kişiye yeni kod verilir. Dönüş: kodu değişen kayıt sayısı.
  DT.kisiAta = function (donors, K, yeniKod) {
    var kod = Object.create(null), alinan = Object.create(null), n = 0;
    donors.forEach(function (d, i) {
      var k = DT.kisiKod(d);
      if (k && kod[K[i]] == null && !alinan[k]) { kod[K[i]] = k; alinan[k] = 1; }
    });
    donors.forEach(function (d, i) {
      if (kod[K[i]] == null) kod[K[i]] = yeniKod();
      if (d.kisi !== kod[K[i]]) { d.kisi = kod[K[i]]; n++; }
    });
    return n;
  };
  // Donör kartları: her kişi bir kez. Aynı kişi kodunu taşıyan kayıtlar birlikte, kodsuz kayıt tek başına; süreçler sırayla (X),
  // son: en son süreç. Hasta kodu ve ad soyadı olmayan boş kayıtlar alınmaz.
  DT.kisiler = function (D) {
    var m = Object.create(null), out = [];
    D.forEach(function (x) {
      if ((S(x.d.hk) + S(x.d.ad)).trim().length === 0) return;
      var key = x.kisiK || 'd:' + x.d.id;
      if (!m[key]) { m[key] = { key: key, X: [] }; out.push(m[key]); }
      m[key].X.push(x);
    });
    out.forEach(function (p) { p.X.sort(DT.kisiSirala); p.son = p.X[p.X.length - 1]; });
    return out;
  };
  // Hastalar: hasta kodundan (büyük/küçük harf ve boşluk fark etmez). Her hasta: { k, hk (gösterilen yazılış), X (süreçler, eskiden yeniye), son, kisiler: [[x…] kişi başına] }
  DT.hkAnahtar = function (hk) { return fold(xtrim(hk)).replace(/\s+/g, ''); };
  DT.hastalar = function (D) {
    var m = Object.create(null), out = [];
    D.forEach(function (x) {
      var k = DT.hkAnahtar(x.d.hk);
      if (!k) return;
      if (!m[k]) { m[k] = { k: k, X: [] }; out.push(m[k]); }
      m[k].X.push(x);
    });
    out.forEach(function (p) {
      p.X.sort(DT.kisiSirala); p.son = p.X[p.X.length - 1];
      // gösterilen hasta kodu: en çok yazılan biçim (eşitlikte son süreçteki), büyük harfle
      var say = Object.create(null), en = 0;
      for (var i = p.X.length - 1; i >= 0; i--) { var v = xtrim(p.X[i].d.hk).toLocaleUpperCase('tr'); say[v] = (say[v] || 0) + 1; }
      for (var j = p.X.length - 1; j >= 0; j--) { var w = xtrim(p.X[j].d.hk).toLocaleUpperCase('tr'); if (say[w] > en) { en = say[w]; p.hk = w; } }
      var km = Object.create(null); p.kisiler = [];
      p.X.forEach(function (x) { var kk = x.kisiK || 'd:' + x.d.id; if (!km[kk]) { km[kk] = []; p.kisiler.push(km[kk]); } km[kk].push(x); });
    });
    return out;
  };
  // yeni kişi kodu üreticisi: K + 6 harf ya da rakam; telefondaki kodlarla çakışmaz
  DT.yeniKisiKod = function (donors) {
    var var_ = Object.create(null);
    (donors || []).forEach(function (d) { var k = DT.kisiKod(d); if (k) var_[k] = 1; });
    return function () {
      var k = '';
      while (k.length !== 7 || var_[k]) k = 'K' + Math.random().toString(36).slice(2, 8).toUpperCase();
      var_[k] = 1;
      return k;
    };
  };
  // aynı ad soyadlı kayıtlar için önerilen kişi numaraları (1, 2, …): kodu olan kayıt koduna göre (verilmiş karar korunur);
  // kodsuz kayıt, aynı donör numaralı bir kayıtla aynı kişi sayılır, yoksa yeni kişi
  DT.kisiOner = function (donors) {
    var no = Object.create(null), dn = Object.create(null), n = 0;
    return donors.map(function (d) {
      var k = DT.kisiKod(d), dk = fold(xtrim(d.dno)), p;
      if (k) p = no[k] != null ? no[k] : (no[k] = ++n);
      else p = dk && dn[dk] != null ? dn[dk] : ++n;
      if (dk && dn[dk] == null) dn[dk] = p;
      return p;
    });
  };

  /* ---- Düzeltme dosyası: kayıtlara dokunmadan önce önizlenir ----
   * { tur: 'donortakip-duzeltme', surum: 1, ad, gruplar: [{ ad, karar: 'ayni' | 'farkli', not, kayitlar: [{ hk, dno, sk, top,
   *   degistir: { alan: { eski, yeni } } }] }] }  (tarihler YYYY-AA-GG)
   * Kayıt: ad soyad, hasta kodu, donör numarası ve iki tarih aynıysa tam eşleşir; tarihlerden yalnız biri tutuyor ve tek aday varsa
   * “tarih farklı” eşleşir (karar uygulanır, veri değişikliği uygulanmaz). Veri değişikliği yalnız tam eşleşmede ve alanın telefondaki
   * değeri dosyadaki “eski” ile aynıysa yapılır. Değiştirilebilen alanlar DT.DUZ_ALAN. */
  DT.DUZ_ALAN = { aciklama: 'Açıklama', yontem: 'Yöntemi', durTarih: 'Süreç durma tarihi' };
  DT.duzeltmeMi = function (o) { return !!(o && o.tur === 'donortakip-duzeltme' && Array.isArray(o.gruplar)); };
  DT.duzeltmePlan = function (donors, o) {
    var tarih = function (v) { return v == null || v === '' ? null : typeof v === 'number' ? v : DT.fromIso(String(v)); };
    var deger = function (a, v) { return a === 'durTarih' ? tarih(v) : xtrim(v); };
    return o.gruplar.map(function (g) {
      var kul = Object.create(null);
      var R = (g.kayitlar || []).map(function (k) {
        var sk = tarih(k.sk), top = tarih(k.top), ad = k.ad || g.ad;
        var C = donors.filter(function (d) { return !kul[d.id] && eqi(d.ad, ad) && eqi(d.hk, k.hk) && eqi(d.dno, k.dno); });
        var tam = C.filter(function (d) { return d.sk === sk && d.top === top; }), d = null, es = 'yok';
        if (tam.length === 1) { d = tam[0]; es = 'tam'; }
        else if (tam.length > 1) es = 'coklu';
        else {
          var yak = C.filter(function (q) { return (top != null && q.top === top) || (sk != null && q.sk === sk); });
          if (yak.length === 1) { d = yak[0]; es = 'tarih'; } else if (yak.length > 1) es = 'coklu';
        }
        if (d) kul[d.id] = 1;
        var Dg = Object.keys(k.degistir || {}).map(function (a) {
          var z = k.degistir[a] || {};
          if (!DT.DUZ_ALAN[a]) return { alan: a, durum: 'izinsiz' };
          var eski = deger(a, z.eski), yeni = deger(a, z.yeni), simdi = d ? deger(a, d[a]) : null;
          var durum = !d ? 'yok' : es !== 'tam' ? 'tarih' : simdi === yeni ? 'zaten' : simdi === eski ? 'uygula' : 'farkli';
          return { alan: a, eski: eski, yeni: yeni, simdi: simdi, durum: durum };
        });
        return { k: k, d: d, es: es, degisiklik: Dg };
      });
      var B = R.filter(function (r) { return r.d; }), kod = B.map(function (r) { return DT.kisiKod(r.d); });
      // donör numarası kişiye özel: numarası aynı kayıtlar zaten aynı kişidir (karar gerekmez), farklı kişi de sayılamaz
      var no = B.map(function (r) { return DT.noAnahtar(r.d.dno); }), ayniNo = B.length > 1 && no.every(function (q) { return q && q === no[0]; });
      var noCift = g.karar !== 'ayni' && no.some(function (q, i) { return q && no.indexOf(q) !== i; });
      var kararVar = B.length > 1 && (g.karar === 'ayni' ? ayniNo || (kod.every(Boolean) && kod.every(function (q) { return q === kod[0]; })) :
        kod.every(Boolean) && kod.every(function (q, i) { return kod.indexOf(q) === i; }));
      var uygula = R.reduce(function (n, r) { return n + r.degisiklik.filter(function (z) { return z.durum === 'uygula'; }).length; }, 0);
      var karar = B.length > 1 && !kararVar && !noCift;
      return { g: g, R: R, bulunan: B.length, kararVar: kararVar, ayniNo: ayniNo, noCift: noCift, karar: karar, uygula: uygula, is: karar || uygula > 0 };
    });
  };
  // planı uygular (seçilen gruplar): kişi kararı ve izin verilen veri değişiklikleri. Dönüş: { karar: grup sayısı, degisiklik: alan sayısı }
  DT.duzeltmeUygula = function (P, donors) {
    var yeniKod = DT.yeniKisiKod(donors), out = { karar: 0, degisiklik: 0 };
    P.forEach(function (p) {
      if (p.karar) {
        var B = p.R.filter(function (r) { return r.d; });
        DT.kisiAta(B.map(function (r) { return r.d; }), B.map(function (r, i) { return p.g.karar === 'ayni' ? 1 : i + 1; }), yeniKod);
        out.karar++;
      }
      p.R.forEach(function (r) {
        var uyg = r.degisiklik.filter(function (z) { return z.durum === 'uygula'; });
        if (!uyg.length) return;
        var dt;
        uyg.forEach(function (z) { if (z.alan === 'durTarih') dt = z.yeni; else { r.d[z.alan] = z.yeni; out.degisiklik++; } });
        // durma tarihi yalnız süreci duran kayıtta tutulur; dosya tarih vermediyse bilinmiyor sayılır (bugün yazılmaz)
        if (!DT.durmaBayrak(S(r.d.aciklama)).stopped) r.d.durTarih = null;
        else if (dt !== undefined) { r.d.durTarih = dt; out.degisiklik++; }
      });
    });
    return out;
  };

  // Açıklamadaki süreç durumu: iptal, erteleme, red, vazgeçme, hasta ex (Excel’deki gibi; hasta ex iptal sayılır)
  DT.durmaBayrak = function (ac) {
    var r = { hastaEx: has(ac, 'hasta ex', 'hastası ex', 'hastasi ex', 'ex oldu', 'exitus') };
    r.iptal = has(ac, 'iptal') || r.hastaEx; r.ertele = has(ac, 'ertele'); r.red = has(ac, 'red'); r.vazgec = has(ac, 'vazgeç', 'vazgec');
    r.stopped = r.iptal || r.ertele || r.red || r.vazgec;
    return r;
  };
  /* ---- toplama yöntemi (1.0.128) ----
   * kem: kemik iliği · per: periferik · dli: DLİ (donör lenfosit infüzyonu) toplaması · '': girilmemiş · diger. Türkiye kaynağında ve formlarda
   * “DLI” yazılır; uygulamada tek yazılış “DLİ”dir. DLİ toplamada aşı (G-CSF) yapılmaz. */
  DT.YONTEM_DLI = 'DLİ';
  DT.yontemTur = function (v) {
    var f = fold(xtrim(v));
    if (!f) return '';
    if (f.indexOf('kem') >= 0) return 'kem';
    if (/(^|[^a-zçğöşü])dli([^a-zçğöşü]|$)|lenfosit|lymphocyte/.test(f)) return 'dli';
    return /perifer|pbsc|pkh|pksh|aferez/.test(f) ? 'per' : 'diger';
  };
  DT.yontemAd = function (v) { return DT.yontemTur(v) === 'dli' ? DT.YONTEM_DLI : S(v); };
  // yöntem listesinde DLİ yoksa eklenir (eski kurulumlar ve Excel’in Listeler sayfası) · dönüş: eklendi mi
  DT.yontemListe = function (L) {
    if (!L) return false;
    L.yontem = Array.isArray(L.yontem) ? L.yontem : [];
    if (L.yontem.some(function (y) { return DT.yontemTur(y) === 'dli'; })) return false;
    L.yontem.push(DT.YONTEM_DLI); return true;
  };
  function deriveOne(d, i, c) {
    var L = c.L, today = c.today;
    var x = { i: i, idx: i + 1, d: d };
    var ac = S(d.aciklama), fb = DT.durmaBayrak(ac);
    x.hastaEx = fb.hastaEx; x.iptal = fb.iptal; x.ertele = fb.ertele; x.red = fb.red; x.vazgec = fb.vazgec; x.stopped = fb.stopped;
    x.yt = DT.yontemTur(d.yontem); x.kem = x.yt === 'kem'; x.dliY = x.yt === 'dli';
    x.kg = DT.parseKg(ac);
    x.onk = has(d.hastane, 'ONKOLOJ');
    x.asiYok = false;
    if (x.dliY || d.asiManual === 'YOK') { x.asi = null; x.asiYok = true; }   // DLİ toplamada aşı yoktur: elle yazılmış tarih de sayılmaz
    else if (d.asiManual != null) x.asi = d.asiManual;
    else if (d.top == null) x.asi = null;
    else if (x.kem) { x.asi = null; x.asiYok = true; }
    else x.asi = d.top - ((x.onk && x.kg != null && x.kg <= 20) ? 3 : 4);
    // Aşı günleri: toplamadan önceki günler, en çok 4 (toplama günü aşı yazılmaz; ONKOLOJİ + 20 kg ve altı → 3 gün)
    x.asiGun = x.asi == null ? 0 : d.top == null ? 4 : Math.max(0, Math.min(4, d.top - x.asi));
    x.sonIzlem = d.sonIzlemManual != null ? d.sonIzlemManual : (d.top != null ? d.top + 20 : null);

    var ik = S(d.ikamet);
    x.ankara = ik.length === 0 ? '' : (DT.ilIci(ik) ? 1 : 0);   // merkez ili içi (adı eski: Ankara)
    var b = S(d.bolge);
    x.yd = b.length === 0 ? '' : (has(b, 'DIŞI', 'dışı', 'yurt dis', 'yurtdis') ? 1 : 0);
    var ea = xtrim(b) === '' ? '' : normKey(b);
    if (ea === '') { x.sehir = ''; x.baslik = ''; }
    else if (x.yd === 1) { x.sehir = 'Yurt dışı'; x.baslik = xtrim(b); }
    else {
      var s1 = lastMatch(c.tas, ea); x.sehir = s1 == null ? 'Diğer' : s1;
      // Başlığı merkez ili çıkan (merkez ilindeki) nakil merkezleri başlık yerine NAKİL MERKEZİ adıyla yazar
      var s2 = lastMatch(c.bas, ea); x.baslik = s2 == null || DT.sehirIci(s2) ? xtrim(b) : s2;
    }
    x.sabahAksam = (L.asiCift || []).some(function (h) { return eqi(h, d.hastane); });
    // Şehir dışında aşı (donör kendi ilinde aşılanır): d.asiDis = true (varsayılan dozlar) ya da [slot…] (seçilen dozlar).
    // x.asiDis = { slot: true }: şehir dışındaki dozlar (işaretli değilse null)
    x.asiDisVar = !!d.asiDis;
    x.asiDis = null;
    if (d.asiDis) {
      var dozVar = {}, dozSec = Array.isArray(d.asiDis) ? d.asiDis : DT.asiDisVarsayilan(x);
      DT.asiDozlari(x).forEach(function (z) { dozVar[z.slot] = true; });
      x.asiDis = {};
      dozSec.forEach(function (s) { if (dozVar[+s]) x.asiDis[+s] = true; });
    }
    var slash = ik.indexOf('/');
    x.il = xtrim(slash >= 0 ? ik.substr(slash + 1, 60) : ik);
    // Ülke (yurt dışı nakil merkezi parantezinden)
    x.ulke = '';
    if (x.yd === 1) {
      var p = b.indexOf('(');
      if (p < 0) x.ulke = 'Belirtilmemiş';
      else {
        var mid = b.substr(p + 1, 99);
        var a1 = mid.indexOf('-'), a2 = mid.indexOf(')');
        var k = Math.min(a1 >= 0 ? a1 + 1 : 99, a2 >= 0 ? a2 + 1 : 99);
        x.ulke = xtrim(mid.substr(0, k - 1)).split('USA').join('AMERİKA');
      }
    }
    x.dliSoz = has(' ' + ac.replace(/[-\/]/g, ' '), ' DLİ', ' DLI', ' dli');   // açıklamada ayrı kelime olarak DLİ (1.0.128’den önceki kayıt biçimi)
    x.dli = x.dliY || x.dliSoz;
    x.skYapilmadi = has(ac, 'kontrol') && has(ac, 'yapılmad', 'YAPILMAD', 'yapilmad');

    // KONTROL sütunu
    var issues = [];
    if ((S(d.hk) + S(d.ad)).length > 0 && !x.stopped) {
      if (!S(d.yontem)) issues.push('Yöntem yok');
      if (!S(d.hastane)) issues.push('Hastane yok');
      if (d.top != null && !b) issues.push('Nakil merkezi yok');
      if (S(d.personel) && !DT.inPersonel(L, d.personel)) issues.push('Personel listede yok');
      if (S(d.tasiyan) && !DT.inPersonel(L, d.tasiyan)) issues.push('Taşıyan personel listede yok');
      if (d.sk != null && d.top != null) {
        if (d.sk > d.top) issues.push('Sağlık kontrolü toplamadan sonra');
        else if (x.asi != null && d.sk >= x.asi) issues.push('Sağlık kontrolü aşıdan sonra');
      }
      if (x.asi != null && d.top != null && x.asi >= d.top) issues.push('Aşı toplamadan sonra');
      if (x.sonIzlem != null && d.top != null && x.sonIzlem < d.top) issues.push('Son izlem toplamadan önce');
      if (d.idmBas != null && d.idmBit != null && d.idmBit < d.idmBas) issues.push('IDM bitişi başlangıçtan önce');
      if (!d.idm && (d.idmBas != null || d.idmBit != null)) issues.push('IDM tarihi var, işaret yok');
    }
    x.kontrol = issues.join('  ·  ').slice(0, 200);
    x.issues = issues;

    // Donör Raporu · DURUM
    if ((S(d.hk) + S(d.ad)).length === 0) x.durum = '';
    else if (x.hastaEx) x.durum = 'Süreç durdu · hasta ex';
    else if (x.vazgec) x.durum = 'Süreç durdu · vazgeçti';
    else if (x.red) x.durum = 'Süreç durdu · red';
    else if (x.ertele) x.durum = 'Süreç durdu · erteleme';
    else if (x.iptal) x.durum = 'Süreç durdu · iptal';
    else if (d.top != null) {
      if (d.top <= today) x.durum = 'Toplama yapıldı';
      else if (x.asi != null && today >= x.asi) x.durum = 'Aşı sürecinde';
      else x.durum = 'Toplama planlandı';
    } else if (d.sk != null) x.durum = d.sk <= today ? 'Sağlık kontrolü yapıldı' : 'Sağlık kontrolü planlandı';
    else x.durum = 'Kayıt açıldı';
    return x;
  }

  /* ---------------- Görev havuzu (Hesap sayfası: donör başına 12 satır) ----------------
   * slot 1 sağlık kontrolü · 2-5 aşı (1.-4. gün, sabah) · 6 toplama · 7 ürün taşıma · 8 hastane yatış · 9-12 aşı akşam
   */
  DT.SLOT_TIP = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 8: 8, 9: 2, 10: 3, 11: 4, 12: 5 };
  DT.taskKind = function (slot) {
    if (slot === 1) return 'sk';
    if ((slot >= 2 && slot <= 5) || slot >= 9) return 'asi';
    if (slot === 6) return 'top';
    if (slot === 7) return 'tas';
    return 'yat';
  };

  // Aşı dozları: [{ slot, date, gun, ad }] · sabah (günde tek doz) 2–5, akşam 9–12 (sabah-akşam hastaneleri), toplama günü 13
  DT.asiDozlari = function (x) {
    var out = [], d = x.d;
    if (x.asi == null || x.kem) return out;
    for (var n = 0; n < x.asiGun; n++) {
      out.push({ slot: 2 + n, date: x.asi + n, gun: n + 1, ad: x.sabahAksam ? 'Sabah' : 'Aşı' });
      if (x.sabahAksam) out.push({ slot: 9 + n, date: x.asi + n, gun: n + 1, ad: 'Akşam' });
    }
    if (d.top != null && x.asi <= d.top) out.push({ slot: 13, date: d.top, gun: null, ad: 'Toplama günü' });
    return out;
  };
  // Şehir dışında aşıda varsayılan dozlar: aşı günlerinin hepsi. Sabah-akşam hastanelerinde (Bilkent, Etlik) toplamadan önceki
  // akşamın aşısı ve toplama günü aşısı seçilmez: donör o akşam Ankara’dadır.
  DT.asiDisVarsayilan = function (x) {
    var top = x.d.top;
    return DT.asiDozlari(x).filter(function (z) { return z.slot !== 13 && !(z.slot >= 9 && top != null && z.date === top - 1); })
      .map(function (z) { return z.slot; });
  };
  // Sabah-akşam hastanesinde o günün bir dozu şehir dışında, öbürü Ankara’da: akşam görevi ayrı görünür (s: akşam slotu)
  DT.asiAyri = function (x, s) { var a = x && x.asiDis; return !!a && s >= 9 && s <= 12 && !!a[s] !== !!a[s - 7]; };
  // Takvim, listeler ve planlarda görünen görev: akşam aşısı sabahla birleşir, ayrılan akşam ayrıca görünür
  DT.gorunur = function (x, t) { return t.slot < 9 || DT.asiAyri(x, t.slot); };
  DT.asiDisMi = function (x, slot) { return !!(x && x.asiDis && x.asiDis[slot]); };
  // Şehir dışındaki dozların kısa yazısı: “1.–3. gün sabah ve akşam, 4. gün sabah”, tek dozda “1.–4. gün”
  DT.asiDisYazi = function (x) {
    var a = x.asiDis || {}, parca = [], gr = null;
    for (var n = 1; n <= x.asiGun; n++) {
      var sb = !!a[1 + n], ak = !!(x.sabahAksam && a[8 + n]);
      var k = sb && ak ? 'sabah ve akşam' : sb ? (x.sabahAksam ? 'sabah' : '') : ak ? 'akşam' : null;
      if (k == null) { gr = null; continue; }
      if (gr && gr.k === k && gr.son === n - 1) gr.son = n;
      else { gr = { bas: n, son: n, k: k }; parca.push(gr); }
    }
    var out = parca.map(function (g) { return (g.bas === g.son ? g.bas + '. gün' : g.bas + '.–' + g.son + '. gün') + (g.k ? ' ' + g.k : ''); });
    if (a[13]) out.push('toplama günü');
    return out.length ? out.join(', ') : 'doz seçilmedi';
  };

  DT.resolvePersonnel = function (state, D) {
    var ov = state.overrides || {};
    D.forEach(function (x) {
      var d = x.d, M = S(d.personel), dis = x.asiDis || {};
      var get = function (slot, def) { var k = d.id + '|' + slot; return Object.prototype.hasOwnProperty.call(ov, k) ? S(ov[k]) : def; };
      var P = {};
      [1, 6, 8].forEach(function (s) { P[s] = get(s, M); });
      // şehir dışındaki aşı dozları (aşı takip) sağlık kontrolüne bakan personelde
      [2, 3, 4, 5].forEach(function (s) { P[s] = get(s, dis[s] ? P[1] : M); });
      P[7] = x.yd === 1 ? '' : get(7, S(d.tasiyan) !== '' ? S(d.tasiyan) : M);
      // akşam: sabahın kişisi; sabahı şehir dışında kalan Ankara akşamı ilgilenen personelde
      [9, 10, 11, 12].forEach(function (s) { P[s] = get(s, dis[s] ? P[1] : dis[s - 7] ? M : P[s - 7]); });
      P[13] = dis[13] ? P[1] : P[6];   // toplama günü aşısı (yalnız gün içi takipte)
      x.pers = P;
      x.persOverridden = {};
      for (var s = 1; s <= 12; s++) x.persOverridden[s] = Object.prototype.hasOwnProperty.call(ov, d.id + '|' + s);
    });
  };

  DT.buildPool = function (state, D) {
    DT.resolvePersonnel(state, D);
    var tasks = [];
    D.forEach(function (x) {
      var d = x.d, idx = x.idx;
      if (x.stopped) return;
      function T(slot, date, islem, g, sub, prio, extra) {
        var t = {
          i: x.i, idx: idx, slot: slot, tip: DT.SLOT_TIP[slot], kind: DT.taskKind(slot), date: date, islem: islem,
          key: date * 1e6 + g * 1e5 + idx * 10 + sub, cd: prio * 1e6 + idx * 100 + slot, prio: prio,
          pers: x.pers[slot], yd: false, aksam: false
        };
        if (extra) for (var k in extra) t[k] = extra[k];
        tasks.push(t);
      }
      var dis = x.asiDis || {};
      // şehir dışındaki doz: aşı takip (sağlık kontrolüne bakan personel telefonla izler)
      var takipAd = function (n, ak) { return 'AŞI TAKİP (' + n + '. gün)' + (x.sabahAksam ? (ak ? ' · AKŞAM' : ' · SABAH') : '') + ' · ŞEHİR DIŞI'; };
      var asiEk = function (o, s) { if (dis[s]) o.dis = true; return o; };
      if (d.sk != null) T(1, d.sk, 'SAĞLIK KONTROLÜ', 1, 0, 4);
      if (x.asi != null && !x.kem) {
        for (var n = 0; n < x.asiGun; n++) T(2 + n, x.asi + n, dis[2 + n] ? takipAd(n + 1, false) : 'AŞI (' + (n + 1) + '. gün)' + (x.sabahAksam ? ' · SABAH' : ''), 2, 0, 5, asiEk({ gun: n + 1 }, 2 + n));
      }
      if (d.top != null) {
        T(6, d.top, x.dliY ? 'DLİ TOPLAMA' : 'TOPLAMA', 3, 0, x.kem ? 1 : 2);
        if (S(d.bolge) !== '') T(7, d.top, S(d.hastane) + '-' + x.baslik, 3, 1, x.kem ? 1 : 2, { yd: x.yd === 1 });
        if (x.kem && DT.yatisMi(state.lists, d.hastane)) T(8, d.top - 1, 'HASTANE YATIŞ', 3, 2, 3);
      }
      if (x.sabahAksam && x.asi != null && !x.kem) {
        for (var m = 0; m < x.asiGun; m++) T(9 + m, x.asi + m, dis[9 + m] ? takipAd(m + 1, true) : 'AŞI (' + (m + 1) + '. gün) · AKŞAM', 2, 1, 5, asiEk({ aksam: true, gun: m + 1 }, 9 + m));
      }
    });
    tasks.sort(function (a, b) { return a.key - b.key; });
    return tasks;
  };

  // Takvim kutusundaki 3 satır
  DT.taskLabel = function (x, t) {
    var d = x.d;
    if (t.slot === 7) return [t.islem];
    var l1;
    if (t.slot >= 2 && t.slot <= 5 && x.sabahAksam && !DT.asiAyri(x, t.slot + 7)) {
      var ak = x.pers[t.slot + 7];
      l1 = (t.dis ? 'AŞI TAKİP (' + t.gun + '. gün) · ŞEHİR DIŞI' : 'AŞI (' + t.gun + '. gün) · SABAH-AKŞAM') + (t.pers ? ' · ' + t.pers : '') + (ak && ak !== t.pers ? ' / ' + ak : '');
    } else l1 = t.islem + (t.pers ? ' · ' + t.pers : '');
    var l2 = (S(d.hk) ? d.hk + ' · ' : '') + S(d.ad);
    var l3 = S(d.hastane) + (S(d.tel) ? (S(d.hastane) ? ' · ' : '') + d.tel : '');
    return [l1, l2, l3];
  };

  // Takvimde görünen görevler (akşam satırları sabah satırıyla birleşir)
  DT.calendarTasks = function (pool, D, from, to, persFilter) {
    return pool.filter(function (t) {
      if (t.date < from || t.date >= to) return false;
      var x = D[t.i];
      if (!DT.gorunur(x, t)) return false;
      if (!persFilter) return true;
      if (eqi(t.pers, persFilter)) return true;
      return t.slot >= 2 && t.slot <= 5 && x.sabahAksam && !DT.asiAyri(x, t.slot + 7) && eqi(x.pers[t.slot + 7], persFilter);
    });
  };

  /* ---------------- Geri sayım uyarıları (Görev Listesi) ---------------- */
  DT.alerts = function (D, base, persFilter) {
    var rows = [];
    D.forEach(function (x) {
      if (x.stopped) return;
      var d = x.d, ik = S(d.ikamet), ank = DT.ilIci(ik), ilA = DT.ilAd();
      var ok = function (ao) { return (ik !== '' && !ank && ao >= 1 && ao <= 10) || (ank && ao >= 1 && ao <= 5); };
      var where = ank ? ilA + ' içi' : ilA + ' dışı';
      function add(ah, grp, ao, text, onem, pers) {
        rows.push({ x: x, i: x.i, ah: ah, grp: grp, ao: ao, date: base + ao, text: text, onem: onem, pers: pers,
          key: grp * 1e10 + ao * 1e6 + x.idx * 10 + (ah - 1) });
      }
      var ao;
      if (d.sk != null) { ao = d.sk - base; if (ok(ao)) add(1, 2, ao, 'Sağlık kontrolüne ' + ao + ' gün kaldı  ·  ' + where, ank ? 2 : 1, x.pers[1]); }
      if (x.asi != null) { ao = x.asi - base; if (ok(ao)) add(2, 1, ao, 'Aşı başlangıcına ' + ao + ' gün kaldı  ·  ' + where + (DT.asiDisMi(x, 2) ? '  ·  aşı şehir dışında (takip)' : ''), ank ? 2 : 1, x.pers[2]); }
      if (d.top != null) { ao = d.top - base; if (ok(ao)) add(3, 3, ao, 'Toplamaya ' + ao + ' gün kaldı  ·  ' + where, ank ? 2 : 1, x.pers[6]); }
      if (d.top != null && x.yd !== 1) {
        ao = d.top - base;
        var c = x.sehir, near = DT.sehirIci(c) || c === 'Yurt dışı' || c === '';
        if ((!near && ao >= 1 && ao <= 10) || (near && ao >= 1 && ao <= 5)) {
          var w = c === 'Yurt dışı' ? 'Yurt dışı' : DT.sehirIci(c) ? ilA + ' içi' : c === '' ? 'Nakil merkezi yok' : 'Şehir dışı: ' + c;
          add(4, 4, ao, 'Ürün taşımaya ' + ao + ' gün kaldı  ·  ' + w, near ? 2 : 1, x.pers[7]);
        }
      }
    });
    return rows.filter(function (r) { return !persFilter || eqi(r.pers, persFilter); })
      .sort(function (a, b) { return a.key - b.key; });
  };

  /* ---------------- Takip listeleri ---------------- */
  function pf(name, f) { return !f || eqi(name, f); }
  function byKey(a, b) { return a.key - b.key; }

  DT.listSaglik = function (D, today, f, L) {
    var r = [];
    D.forEach(function (x) {
      var d = x.d; if (x.stopped || d.sk == null || d.sk < today || !pf(x.pers[1], f)) return;
      r.push({ x: x, date: d.sk, durum: d.sk === today ? 2 : 1, key: (d.sk - today) * 1e5 + x.idx, pers: x.pers[1],
        kargo: x.yd === 1 ? kargoFor(L, d.sk) : '' });
    });
    return r.sort(byKey);
  };
  function kargoFor(L, s) {
    var w = DT.weekday(s), P = (L && L.prog) || {};
    if (w === 1 || w === 3 || w === 5) return P.KargoTK || 'TURKISH CARGO';
    if (w === 2 || w === 4) return P.KargoAse || 'ASE CARGO';
    return '';
  }
  DT.kargoFor = kargoFor;

  DT.listAsi = function (D, today, f) {
    var r = [];
    D.forEach(function (x) {
      var d = x.d; if (x.stopped || x.asi == null || x.kem) return;
      var U = x.asi, son = U + x.asiGun - 1;   // son aşı günü (toplamadan önceki gün; en çok 4. gün)
      if (!pf(x.pers[2], f)) return;
      if (today > U + 3 && (d.top == null || today > d.top)) return;
      var w = (today < U ? U - today : today > U + 3 ? today - U - 3 : 0) * 1e5 + (today > U + 3 ? 50000 : 0) + x.idx;
      var durum = today < U ? 1 : today <= son ? 2 : (d.top != null && today <= d.top) ? 3 : 4;
      var txt;
      if (durum === 1) txt = U - today === 1 ? 'Yarın başlıyor' : (U - today) + ' gün sonra başlıyor';
      else if (durum === 2) txt = 'AŞIDA · ' + (today - U + 1) + '. gün' + (today === son ? ' (son gün)' : '');
      else if (durum === 3) txt = d.top === today ? 'Bugün toplama' : 'Aşı bitti · toplama ' + (d.top - today) + ' gün sonra';
      else txt = 'Tamamlandı';
      r.push({ x: x, bas: U, gun: x.asiGun, durum: durum, text: txt, key: w, pers: x.pers[2] });
    });
    return r.sort(byKey);
  };

  DT.listToplama = function (D, today, f) {
    var r = [];
    D.forEach(function (x) {
      var d = x.d; if (x.stopped || d.top == null || d.top < today || !pf(x.pers[6], f)) return;
      var diff = d.top - today;
      var durum = d.top > today ? 1 : 2;
      r.push({ x: x, date: d.top, durum: durum, key: Math.abs(diff) * 1e5 + x.idx, pers: x.pers[6],
        text: durum === 2 ? 'BUGÜN TOPLAMA' : (diff === 1 ? 'Yarın toplama' : diff + ' gün sonra toplama') });
    });
    return r.sort(byKey);
  };

  DT.listTasima = function (D, today, f) {
    var r = [];
    D.forEach(function (x) {
      var d = x.d; if (x.stopped || d.top == null || x.yd === 1 || d.top < today || !pf(x.pers[7], f)) return;
      var diff = d.top - today, bolge = xtrim(d.bolge);
      r.push({ x: x, date: d.top, durum: diff > 0 ? 1 : 2, key: Math.abs(diff) * 1e5 + x.idx, pers: x.pers[7], bolgePers: DT.bolgePersYazi(d.bolgePers),
        bolge: bolge, eslesme: bolge === '' ? 'Nakil merkezi girilmemiş' : S(d.hastane) + '-' + bolge,
        text: diff === 0 ? 'BUGÜN TAŞIMA' : (diff === 1 ? 'Yarın taşıma' : diff + ' gün sonra taşıma') });
    });
    return r.sort(byKey);
  };

  // Ürün Taşıma · hastane × bölge eşleştirme tablosu
  DT.tasimaMatrix = function (state, D, year) {
    var ok = D.filter(function (x) {
      var d = x.d;
      return d.top != null && xtrim(d.bolge) !== '' && !x.stopped && x.yd !== 1 && (!year || DT.year(d.top) === year);
    });
    var cnt = {}, order = [];
    ok.forEach(function (x) { var b = xtrim(x.d.bolge); if (!(b in cnt)) { cnt[b] = 0; order.push(b); } cnt[b]++; });
    var cols = order.slice().sort(function (a, b) { return cnt[b] - cnt[a] || order.indexOf(a) - order.indexOf(b); }).slice(0, 8);
    var rows = state.lists.hastane.map(function (h) {
      var mine = ok.filter(function (x) { return eqi(x.d.hastane, h.ad); });
      return { hastane: h.ad, cells: cols.map(function (c) { return mine.filter(function (x) { return eqi(xtrim(x.d.bolge), c); }).length; }), toplam: mine.length };
    });
    return { cols: cols, rows: rows };
  };

  DT.listSonIzlem = function (D, today, f) {
    var r = [];
    D.forEach(function (x) {
      var s = x.sonIzlem; if (x.stopped || s == null || s < today || !pf(x.pers[1], f)) return;
      var diff = s - today;
      r.push({ x: x, date: s, durum: diff === 0 ? 2 : 1, key: diff * 1e5 + x.idx, pers: x.pers[1],
        gun: x.d.top != null ? (s - x.d.top) + '. gün' : '',
        text: diff === 0 ? 'BUGÜN SON İZLEM' : diff === 1 ? 'Yarın' : diff + ' gün sonra' });
    });
    return r.sort(byKey);
  };

  /* ---------------- Son izlem görevleri ----------------
   * Donör ile görüşme: son izlemden 10 gün önce (gün sayısı Son İzlem Takip › Ayarlar’da) · son izlem ·
   * son izlemden sonra: sonuç hastane ile paylaşıldı, evrak arşivlendi. Görevler sağlık kontrolüne bakan personelde (pers[1]).
   * İşaretler state.izlem[donörId] = { g, p, a }: işaretlenen gün. Görevler takip başlangıcından (bas) sonraki son izlemlerde tutulur.
   */
  DT.IZLEM_ADIM = [{ k: 'g', ad: 'Donör ile görüşme', kisa: 'Görüşme' }, { k: 'p', ad: 'Sonuç hastane ile paylaşıldı', kisa: 'Sonuç paylaşımı' },
    { k: 'a', ad: 'Evrak arşivlendi', kisa: 'Evrak arşivi' }];
  DT.IZLEM_BAS = DT.serial(2026, 12, 1);
  DT.izlemAyar = function (state) {
    var o = (state.settings && state.settings.izlem) || {}, once = parseInt(o.once, 10);
    return { once: isNaN(once) || once < 1 ? 10 : Math.min(60, once), bas: o.bas != null && !isNaN(+o.bas) ? +o.bas : DT.IZLEM_BAS };
  };
  DT.izlemIsaret = function (state, id) { return (state.izlem && state.izlem[id]) || {}; };
  // görev tutulan donör: süreci durmayan, son izlemi takip başlangıcından sonra olan
  DT.izlemTakipte = function (state, x, ay) {
    ay = ay || DT.izlemAyar(state);
    return !x.stopped && x.sonIzlem != null && x.sonIzlem >= ay.bas && (S(x.d.hk) + S(x.d.ad)).length > 0;
  };
  // tarih null: işaret kalkar
  DT.izlemIsaretle = function (state, id, k, tarih) {
    state.izlem = state.izlem || {};
    var m = Object.assign({}, state.izlem[id] || {});
    if (tarih == null) delete m[k]; else m[k] = tarih;
    if (Object.keys(m).length) state.izlem[id] = m; else delete state.izlem[id];
  };
  // Donörün son izlem görevleri: adım durumları, listedeki yeri (yap: yapılacak · yak: yaklaşan · tamam), etiket
  // g: ileri · bugun · gecikti (son izlem gelmedi) · yapilmadi (son izlem geçti) · zamaninda · gec
  // p, a: ileri (son izlem gelmedi) · hazir (son izlem günü, işaretlenebilir) · bekliyor · tamam
  DT.izlem = function (state, x, today, ay) {
    ay = ay || DT.izlemAyar(state);
    var t = today, son = x.sonIzlem, G = son - ay.once, m = DT.izlemIsaret(state, x.d.id);
    var r = { x: x, son: son, gPlan: G, once: ay.once, g: m.g != null ? m.g : null, p: m.p != null ? m.p : null, a: m.a != null ? m.a : null,
      pers: (x.pers && x.pers[1]) || '' };
    r.gDurum = r.g != null ? (r.g <= G ? 'zamaninda' : 'gec') : t < G ? 'ileri' : t === G ? 'bugun' : t <= son ? 'gecikti' : 'yapilmadi';
    var sonra = function (v) { return v != null ? 'tamam' : t < son ? 'ileri' : t === son ? 'hazir' : 'bekliyor'; };
    r.pDurum = sonra(r.p); r.aDurum = sonra(r.a);
    var gecen = t - son;
    if (r.gDurum === 'bugun') { r.grup = 'yap'; r.metin = 'BUGÜN GÖRÜŞME'; r.cls = 'p-izl'; r.sira = G; }
    else if (r.gDurum === 'gecikti') { r.grup = 'yap'; r.metin = 'Görüşme ' + (t - G) + ' gün gecikti'; r.cls = 'p-red'; r.sira = G; }
    else if (t < son) {
      r.grup = 'yak';
      if (r.gDurum === 'ileri') { r.metin = G - t === 1 ? 'Yarın görüşme' : 'Görüşme ' + (G - t) + ' gün sonra'; r.sira = G; }
      else { r.metin = son - t === 1 ? 'Yarın son izlem' : 'Son izlem ' + (son - t) + ' gün sonra'; r.sira = son; }
      r.cls = 'p-grey';
    } else if (r.p != null && r.a != null) { r.grup = 'tamam'; r.metin = 'Tamamlandı'; r.cls = 'p-top'; r.sira = -son; }
    else if (t === son) { r.grup = 'yap'; r.metin = 'BUGÜN SON İZLEM'; r.cls = 'p-izl'; r.sira = son; }
    else { r.grup = 'yap'; r.metin = r.p == null ? 'Sonuç paylaşılacak' : 'Evrak arşivlenecek'; r.cls = gecen > DT.IZLEM_GEC ? 'p-red' : 'p-or'; r.sira = son; }
    r.gecen = gecen;
    r.bekleyen = (r.gDurum === 'bugun' || r.gDurum === 'gecikti' ? 1 : 0) + (r.pDurum === 'bekliyor' ? 1 : 0) + (r.aDurum === 'bekliyor' ? 1 : 0);
    return r;
  };
  DT.IZLEM_GEC = 7;   // son izlemden bu kadar gün sonra hâlâ paylaşılmamış ya da arşivlenmemişse kırmızı
  DT.listIzlem = function (state, D, today, f) {
    var ay = DT.izlemAyar(state), r = [];
    D.forEach(function (x) {
      if (!DT.izlemTakipte(state, x, ay) || !pf(x.pers[1], f)) return;
      var o = DT.izlem(state, x, today, ay); o.key = o.sira * 1e5 + x.idx; r.push(o);
    });
    return r.sort(byKey);
  };
  // Takvim: görüşme günü, son izlem günü, ertesi gün sonuç paylaşımı ve evrak arşivi
  DT.IZLEM_TAKVIM = { g: 'SON İZLEM GÖRÜŞME', s: 'SON İZLEM', pa: 'SONUÇ PAYLAŞIMI · EVRAK ARŞİVİ' };
  DT.izlemTakvim = function (state, D, from, to, f) {
    var ay = DT.izlemAyar(state), out = [];
    D.forEach(function (x) {
      if (!DT.izlemTakipte(state, x, ay) || (f && !eqi(x.pers[1], f))) return;
      var son = x.sonIzlem, m = DT.izlemIsaret(state, x.d.id), add = function (tur, date, yapildi) {
        if (date >= from && date < to) out.push({ x: x, i: x.i, tur: tur, date: date, yapildi: yapildi, pers: x.pers[1] || '', ad: DT.IZLEM_TAKVIM[tur] });
      };
      add('g', son - ay.once, m.g != null); add('s', son, false); add('pa', son + 1, m.p != null && m.a != null);
    });
    var sira = { g: 0, s: 1, pa: 2 };
    return out.sort(function (a, b) { return a.date - b.date || sira[a.tur] - sira[b.tur] || a.x.idx - b.x.idx; });
  };

  /* ---------------- Donör süreci: eşleşmeden sona ----------------
   * Aşamalar: eşleşme (talep, devir, konfirmasyon numunesi, sonuç) · sağlık kontrolü (ve IDM) · aşı ya da hastane yatış ·
   * toplama (ve ürün taşıma) · son izlem (görüşme ve son izlem) · paylaşım ve arşiv.
   * es: donörün eşleşme kaydı (ES.donorKaydi) ya da null; o.esYuklu: eşleşme tablosu yüklü mü.
   * Adım durumu: tamam · bugun · ileri · suruyor · bekliyor · gecikti · eksik · yok (uygulanmaz) · bilgi
   */
  DT.SUREC = [{ k: 'es', ad: 'Eşleşme' }, { k: 'sk', ad: 'Sağlık kontrolü' }, { k: 'hz', ad: 'Aşı' }, { k: 'top', ad: 'Toplama' },
    { k: 'si', ad: 'Son izlem' }, { k: 'ar', ad: 'Paylaşım ve arşiv' }];
  DT.SUREC_AD = { es: 'Eşleşme', sk: 'Sağlık kontrolü', hz: 'Aşı', top: 'Toplama', si: 'Son izlem', ar: 'Paylaşım ve arşiv', bitti: 'Tamamlandı' };
  var esUp = function (v) { return S(v).trim().toLocaleUpperCase('tr'); };
  var esBos = function (v) { var s = S(v).trim(); return s === '' || esUp(s) === 'SEÇİNİZ'; };
  DT.surec = function (state, x, today, es, o) {
    o = o || {};
    var d = x.d, t = today, A = [];
    var adim = function (a, ad, tarih, durum, not, bit) { A.push({ a: a, ad: ad, tarih: tarih != null ? tarih : null, bit: bit != null ? bit : null, durum: durum, not: not || '' }); };
    var dz = function (v) { return v == null ? 'bekliyor' : v < t ? 'tamam' : v === t ? 'bugun' : 'ileri'; };
    var fs = DT.fmtShort;
    // 1 · eşleşme
    var esV = function (v) { return esBos(v) ? '' : S(v).trim(); };
    if (es) {
      if (es.talep != null) adim('es', 'Eşleşme talebi', es.talep, es.talep <= t ? 'tamam' : 'ileri', [esV(es.oran) ? esV(es.oran).replace('\\', '/') + ' eşleşme' : '', esV(es.tur), esV(es.yas)].filter(Boolean).join(' · '));
      if (esUp(es.devir) === 'DEVREDEN GVM') adim('es', 'Devirle geldi', es.devirT, 'tamam', esV(es.devreden));
      else if (esUp(es.devir) === 'DEVİR YAPILAN GVM') adim('es', 'Başka merkeze devredildi', es.devirT, 'bilgi', esV(es.devirYapilan));
      var nd = esUp(es.nDurum);
      adim('es', 'Konfirmasyon numunesi', es.numune, nd === 'ALINDI' ? 'tamam' : nd === 'BEKLEMEDE' ? 'bekliyor' : nd ? 'bilgi' : 'eksik',
        nd === 'ALINDI' ? (es.numune != null && es.talep != null && es.numune >= es.talep ? 'talepten ' + (es.numune - es.talep) + ' gün sonra alındı' : 'alındı') : esV(es.nDurum) || 'durum girilmemiş');
      if (esV(es.durum)) adim('es', 'Eşleşme sonucu', null, 'bilgi', esV(es.durum));   // sonuç yalnız girilmişse görünür (1.0.92)
    } else adim('es', 'Eşleşme', null, 'yok', o.esYuklu ? 'Eşleşme tablosunda bu donör no yok' : 'Eşleşme tablosu yüklenmemiş');
    // 2 · sağlık kontrolü
    adim('sk', 'Sağlık kontrolü', d.sk, d.sk != null ? dz(d.sk) : (d.top != null && d.top <= t ? 'eksik' : 'bekliyor'),
      d.sk == null ? 'tarih girilmedi' : x.skYapilmadi ? 'açıklamada: sağlık kontrolü yapılmadı' : S(d.hastane));
    if (d.idmBas != null || d.idmBit != null) {
      var ib = d.idmBas != null ? d.idmBas : d.idmBit, ie = d.idmBit != null ? d.idmBit : ib;
      adim('sk', 'IDM', ib, ie < t ? 'tamam' : ib <= t ? 'suruyor' : 'ileri', '', ie !== ib ? ie : null);
    }
    // 3 · aşı ya da hastane yatış
    var hzVar = false, hzSon = null;
    var yatis = x.kem && d.top != null && DT.yatisMi(state && state.lists, d.hastane);
    if (x.kem) {
      if (yatis) { hzVar = true; hzSon = d.top - 1; adim('hz', 'Hastane yatış', d.top - 1, dz(d.top - 1), 'kemik iliği'); }
      else adim('hz', 'Aşı yok', null, 'yok', 'kemik iliği');
    } else if (x.asiYok) adim('hz', 'Aşı yok', null, 'yok', x.dliY ? 'DLİ toplama' : 'formda “aşı yok” seçili');
    else if (x.asi != null && x.asiGun > 0) {
      hzVar = true; hzSon = x.asi + x.asiGun - 1;
      adim('hz', 'Aşı', x.asi, t > hzSon ? 'tamam' : t >= x.asi ? 'suruyor' : 'ileri',
        x.asiGun + ' gün' + (x.sabahAksam ? ', sabah ve akşam' : '') + (d.asiManual != null ? ' · elle girildi' : '') + (t >= x.asi && t <= hzSon ? ' · bugün ' + (t - x.asi + 1) + '. gün' : '') + (x.asiDisVar ? ' · şehir dışında: ' + DT.asiDisYazi(x) : ''),
        x.asiGun > 1 ? hzSon : null);
    } else if (d.top == null && !x.kem) { hzVar = true; adim('hz', 'Aşı', null, 'bekliyor', 'toplama tarihi girilince hesaplanır'); }
    else adim('hz', 'Aşı', null, 'yok', 'toplamadan önce aşı günü yok');
    // 4 · toplama ve ürün taşıma
    adim('top', 'Toplama', d.top, d.top != null ? dz(d.top) : 'bekliyor', d.top == null ? 'tarih girilmedi' : (x.kem ? 'kemik iliği' : S(d.yontem)) + (S(d.hastane) ? ' · ' + S(d.hastane) : ''));
    if (d.top != null && S(d.bolge) !== '') adim('top', 'Ürün taşıma', d.top, dz(d.top), (x.yd === 1 ? 'yurt dışı · ' + x.baslik : x.baslik) + (x.pers && x.pers[7] ? ' · ' + x.pers[7] : '') +
      (xtrim(d.bolgePers) && x.yd !== 1 ? ' · ' + DT.bolgePersYazi(d.bolgePers) : ''));
    // 5 · son izlem ve 6 · paylaşım, arşiv (görevler takip başlangıcından sonraki son izlemlerde)
    var takip = x.sonIzlem != null && DT.izlemTakipte(state, x), ir = takip ? DT.izlem(state, x, t) : null;
    if (ir) {
      adim('si', 'Son izlem görüşmesi', ir.g != null ? ir.g : ir.gPlan, ir.g != null ? 'tamam' : ir.gDurum === 'yapilmadi' ? 'eksik' : ir.gDurum === 'gecikti' ? 'gecikti' : ir.gDurum,
        ir.g != null ? (ir.gDurum === 'gec' ? 'geç yapıldı' : 'yapıldı') + ' · son izlemden ' + (ir.son - ir.g) + ' gün önce' : ir.gDurum === 'yapilmadi' ? 'işaretlenmedi' : 'son izlemden ' + ir.once + ' gün önce');
    }
    adim('si', 'Son izlem', x.sonIzlem, x.sonIzlem != null ? dz(x.sonIzlem) : 'bekliyor', x.sonIzlem == null ? 'toplamadan 20 gün sonra' : d.sonIzlemManual != null ? 'elle girildi' : 'toplamadan 20 gün sonra');
    if (ir) {
      [['p', 'Sonuç hastane ile paylaşıldı'], ['a', 'Evrak arşivlendi']].forEach(function (z) {
        var v = ir[z[0]], du = z[0] === 'p' ? ir.pDurum : ir.aDurum;
        adim('ar', z[1], v, v != null ? 'tamam' : du === 'bekliyor' ? 'bekliyor' : du === 'hazir' ? 'bugun' : 'ileri',
          v != null ? (v > ir.son ? 'son izlemden ' + (v - ir.son) + ' gün sonra' : 'son izlem günü') : du === 'bekliyor' ? 'son izlemden bu yana ' + (t - ir.son) + ' gün' : 'son izlemden sonra');
      });
    } else if (x.sonIzlem != null && !x.stopped) {
      adim('ar', 'Sonuç paylaşımı ve evrak arşivi', null, x.sonIzlem < t ? 'bilgi' : 'ileri', 'görev takibi ' + DT.fmt(DT.izlemAyar(state).bas) + ' ve sonrasındaki son izlemlerde');
    } else adim('ar', 'Sonuç paylaşımı ve evrak arşivi', null, 'bekliyor', 'son izlemden sonra');
    // süreci durduysa (vazgeçme, iptal, erteleme, red, hasta ex): geçmiş sağlık kontrolü yapılmış, sonrası (aşı, toplama, son izlem,
    // arşiv) yapılmamış sayılır. Durma tarihi (1.0.56+, durum uygulamada girilince) biliniyorsa ondan sonraki sağlık kontrolü yapılmamıştır.
    var skYapildi = d.sk != null && d.sk < t && !(x.stopped && x.skYapilmadi) && !(x.stopped && d.durTarih != null && d.sk > d.durTarih);
    if (x.stopped) A.forEach(function (a) {
      if (a.a === 'es' || a.durum === 'yok' || a.durum === 'bilgi' || (a.a === 'sk' && a.durum === 'tamam' && skYapildi)) return;
      a.durum = 'durdu'; a.not = (a.tarih != null ? 'planlanmıştı · ' : '') + 'süreç durdu';
    });
    // aşamalar: biten, uygulanmayan; şu anki aşama ilk bitmemiş olan
    var bitti = x.stopped ? { es: true, sk: skYapildi, hz: false, top: false, si: false, ar: false } : {
      es: true,
      sk: (d.sk != null && d.sk < t) || (d.top != null && d.top <= t),
      hz: !hzVar || (hzSon != null && t > hzSon) || (d.top != null && d.top <= t),
      top: d.top != null && d.top < t,
      si: x.sonIzlem != null && x.sonIzlem < t,
      ar: ir ? (ir.p != null && ir.a != null) : (x.sonIzlem != null && x.sonIzlem < t)
    };
    var uygulanir = { es: true, sk: true, hz: hzVar, top: true, si: true, ar: true };
    var asama = 'bitti';
    for (var i = 0; i < DT.SUREC.length; i++) { var k = DT.SUREC[i].k; if (uygulanir[k] && !bitti[k]) { asama = k; break; } }
    // süreç durduysa durmanın kendisi de bir adımdır: durduğu aşamada, yapılmış adımlardan sonra; tarihi durma tarihi
    // (uygulamada girildiyse), notu kaynağı, süresi ve açıklama
    if (x.stopped) {
      var dKod = DT.durmaDurum(x), dKay = DT.durmaKaynak(x), dSr = DT.durmaSure(x), dKayAd = '';
      DT.DURMA_KAYNAK.forEach(function (z) { if (dKay && z[0] === dKay) dKayAd = z[1].toLocaleLowerCase('tr'); });
      var dAs = asama === 'bitti' ? 'ar' : asama;
      var dNot = [dKayAd, dSr.kalici ? 'kalıcı' : dSr.ay != null ? String(dSr.ay).replace('.', ',') + ' ay' : '', d.durTarih == null ? 'durma tarihi kayıtlı değil' : '',
        S(d.aciklama).trim()].filter(Boolean).join(' · ');
      var dAdim = { a: dAs, ad: DT.DURMA_AD[dKod] || 'Süreç durdu', tarih: d.durTarih != null ? d.durTarih : null, bit: null, durum: 'durma', not: dNot, dur: dKod };
      var yer = -1;
      for (var q = 0; q < A.length; q++) if (A[q].a === dAs && A[q].durum === 'durdu') { yer = q; break; }
      if (yer < 0) for (q = A.length - 1; q >= 0; q--) if (A[q].a === dAs) { yer = q + 1; break; }
      A.splice(yer < 0 ? A.length : yer, 0, dAdim);
    }
    // sıradaki iş: şu anki aşamanın ilk bitmemiş adımı
    var sonraki = null;
    for (var j = 0; j < A.length && asama !== 'bitti' && !x.stopped; j++) if (A[j].a === asama && ['tamam', 'yok', 'bilgi'].indexOf(A[j].durum) < 0) { sonraki = A[j]; break; }
    // etiket
    var metin, cls;
    if (x.stopped) { metin = x.durum || 'Süreç durdu'; cls = 'p-grey'; }
    else if (asama === 'bitti') { metin = 'Tamamlandı'; cls = 'p-top'; }
    else if (asama === 'sk') { metin = d.sk == null ? 'Sağlık kontrolü tarihi yok' : d.sk === t ? 'BUGÜN SAĞLIK KONTROLÜ' : 'Sağlık kontrolü ' + fs(d.sk); cls = d.sk === t ? 'p-sk' : 'p-grey'; }
    else if (asama === 'hz') {
      if (yatis) { metin = hzSon === t ? 'BUGÜN HASTANE YATIŞ' : 'Hastane yatış ' + fs(hzSon); cls = 'p-yat'; }
      else if (x.asi == null) { metin = 'Toplama tarihi bekleniyor'; cls = 'p-grey'; }
      else if (t >= x.asi) { metin = 'Aşıda · ' + (t - x.asi + 1) + '. gün'; cls = 'p-asi'; }
      else { metin = 'Aşı ' + fs(x.asi) + '’de başlıyor'; cls = 'p-grey'; }
    } else if (asama === 'top') { metin = d.top == null ? 'Toplama tarihi yok' : d.top === t ? 'BUGÜN TOPLAMA' : 'Toplama ' + fs(d.top); cls = d.top === t ? 'p-top' : 'p-grey'; }
    else if (asama === 'si') {
      if (ir && (ir.gDurum === 'bugun' || ir.gDurum === 'gecikti')) { metin = ir.metin; cls = ir.cls; }
      else { metin = x.sonIzlem === t ? 'BUGÜN SON İZLEM' : 'Son izlem ' + fs(x.sonIzlem); cls = x.sonIzlem === t ? 'p-izl' : 'p-grey'; }
    } else { metin = ir ? ir.metin : 'Paylaşım ve arşiv'; cls = ir ? ir.cls : 'p-or'; }
    // süreler (gün)
    var Z = {}, tl = es && es.talep != null ? es.talep : null, nm = es && es.numune != null && esUp(es.nDurum) === 'ALINDI' ? es.numune : null;
    var fark = function (a, b) { return a != null && b != null && b >= a ? b - a : null; };
    Z.talepNumune = fark(tl, nm); Z.numuneSk = fark(nm, d.sk); Z.talepSk = fark(tl, d.sk); Z.skTop = fark(d.sk, d.top); Z.talepTop = fark(tl, d.top);
    Z.sonArsiv = ir && ir.a != null ? fark(ir.son, ir.a) : null;
    var basT = tl != null ? tl : d.sk != null ? d.sk : d.top;
    var bitT = asama === 'bitti' ? (ir && ir.a != null ? Math.max(ir.a, ir.p != null ? ir.p : ir.a) : x.sonIzlem) : null;
    Z.bas = basT; Z.bitis = bitT; Z.toplam = basT != null ? Math.max(0, (bitT != null ? bitT : t) - basT) : null; Z.suruyor = bitT == null && !x.stopped;
    Z.basK = tl != null ? 'talep' : d.sk != null ? 'sk' : d.top != null ? 'top' : null;   // sürecin başı: eşleşme talebi, yoksa sağlık kontrolü
    Z.talepBitis = fark(tl, bitT); Z.skBitis = fark(d.sk, bitT);
    var sira = 0;
    DT.SUREC.forEach(function (s, n) { if (s.k === asama) sira = n; });
    return { x: x, es: es || null, adimlar: A, asama: asama, asamaAd: DT.SUREC_AD[asama], bitti: bitti, uygulanir: uygulanir, sira: asama === 'bitti' ? DT.SUREC.length : sira,
      sonraki: sonraki, metin: metin, cls: cls, durdu: !!x.stopped, sure: Z, izlem: ir };
  };
  // Süreç sonu: tamamlananda evrak arşivi (sure.bitis); süreci duranda durma tarihi (uygulamada girildiyse), yoksa yapılmış son iş
  // (eşleşme talebi, sağlık kontrolü), hiçbiri yoksa planlanan ilk tarih
  DT.surecKapanis = function (r, t) {
    var d = r.x.d;
    if (!r.durdu) return r.sure.bitis;
    if (d.durTarih != null) return d.durTarih;
    var gc = [r.es ? r.es.talep : null, r.bitti.sk ? d.sk : null].filter(function (v) { return v != null && v <= t; });
    var pl = [d.sk, d.top].filter(function (v) { return v != null; });
    return gc.length ? Math.max.apply(null, gc) : pl.length ? Math.min.apply(null, pl) : null;
  };
  // Süreç listesi: Donör Takip kayıtları aşamalarına göre. Tamamlanan ve süreci duranlardan yalnız son günlerdekiler
  // (o.tamamGun: 30, o.durduGun: 60; null verilirse hepsi). r.kapanis: süreç sonu (tamam) ya da yapılmış son iş (durdu).
  // esBul(x): eşleşme kaydı ya da null · f: personel (sağlık kontrolüne bakan)
  DT.surecListe = function (state, D, today, esBul, f, o) {
    o = o || {};
    var out = [], t = today, tg = o.tamamGun === undefined ? 30 : o.tamamGun, dg = o.durduGun === undefined ? 60 : o.durduGun;
    D.forEach(function (x) {
      if ((S(x.d.hk) + S(x.d.ad)).length === 0 || !pf(x.pers && x.pers[1], f)) return;
      var r = DT.surec(state, x, t, esBul ? esBul(x) : null, o), d = x.d;
      if (r.durdu || r.asama === 'bitti') {
        var g = r.durdu ? dg : tg;
        r.kapanis = DT.surecKapanis(r, t);
        if (g != null && (r.kapanis == null || r.kapanis < t - g)) return;
        r.grup = r.durdu ? 'durdu' : 'tamam'; r.key = r.kapanis != null ? -r.kapanis : 9e9;
      } else {
        r.grup = r.asama;
        var sd = r.sonraki && r.sonraki.tarih != null ? r.sonraki.tarih : 9e9;
        r.key = sd;
      }
      r.key = r.key * 1e4 + x.idx;
      out.push(r);
    });
    return out.sort(function (a, b) { return a.key - b.key; });
  };
  // Ortalama süreler (gün): talep→numune, numune→sağlık kontrolü, sağlık kontrolü→toplama, talep→toplama, son izlem→arşiv
  DT.SURE_AD = [['talepNumune', 'Eşleşme talebi → numune'], ['numuneSk', 'Numune → sağlık kontrolü'], ['skTop', 'Sağlık kontrolü → toplama'],
    ['talepTop', 'Eşleşme talebi → toplama'], ['sonArsiv', 'Son izlem → evrak arşivi']];
  DT.SURE_EK = [['talepBitis', 'Eşleşme talebi → süreç sonu'], ['skBitis', 'Sağlık kontrolü → süreç sonu']];
  DT.surecSureler = function (L, anahtar) {
    return (anahtar || DT.SURE_AD).map(function (z) {
      var v = L.map(function (r) { return r.sure[z[0]]; }).filter(function (n) { return n != null; }).sort(function (a, b) { return a - b; });
      var n = v.length, ort = n ? v.reduce(function (a, b) { return a + b; }, 0) / n : null;
      var med = n ? (n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2) : null;
      return { k: z[0], ad: z[1], n: n, ort: ort, med: med, min: n ? v[0] : null, max: n ? v[n - 1] : null };
    });
  };

  DT.listIdm = function (D, today, f) {
    var r = [];
    D.forEach(function (x) {
      var d = x.d;
      if ((S(d.ad) + S(d.hk)).length === 0 || x.stopped) return;
      if (!(d.idm || d.idmBas != null || d.idmBit != null)) return;
      if (!pf(d.personel, f)) return;
      var T = d.idmBas, U = d.idmBit, end = U != null ? U : T;
      var ex = T == null ? 3 : T > today ? 2 : end < today ? 4 : 1;
      var key = ex * 1e5 + (ex === 4 ? 99999 - Math.min(99999, Math.max(0, end - 40000)) : (T != null ? T - 40000 : 0)) + x.idx / 10000;
      var txt;
      if (ex === 1) txt = 'Sürüyor · ' + (today - T + 1) + '. gün' + (end === today ? ' · bugün bitiyor' : ' · ' + (end - today) + ' gün kaldı');
      else if (ex === 2) txt = T - today === 1 ? 'Yarın başlıyor' : (T - today) + ' gün sonra başlıyor';
      else if (ex === 3) txt = 'Tarih girilmedi';
      else txt = 'Bitti · ' + (today - end === 1 ? 'dün' : (today - end) + ' gün önce');
      var sure = (T != null && U != null) ? (U < T ? 'tarih hatalı' : (U - T + 1) + ' gün') : '';
      r.push({ x: x, durum: ex, key: key, text: txt, sure: sure, pers: S(d.personel) });
    });
    return r.sort(byKey);
  };

  /* ---------------- Çalışma Programı (WhatsApp metni) ---------------- */
  DT.UNASSIGNED = 'PERSONEL ATANMAMIŞ';
  DT.donorLine = function (L, x) {
    var d = x.d;
    var s = S(d.hk) === '' ? S(d.ad) : S(d.hk) + (S(d.dno) === '' ? '' : '-' + S(d.dno)) + ' ' + S(d.ad);
    if (!(S(d.tel) === '' && S(d.ikamet) === '')) s += ' (' + S(d.tel) + (S(d.ikamet) === '' ? '' : ' -' + S(d.ikamet)) + ')';
    if (S(d.hastane) !== '') s += ' ' + DT.hospProg(L, d.hastane);
    return s;
  };
  DT.islemProg = function (L, x, slot) {
    var P = L.prog || {};
    if (DT.asiDisMi(x, slot)) return xtrim(P.AsiTakip) || 'AŞI TAKİP';
    if (slot === 1) return S(P.SK);
    if (slot >= 2 && slot <= 5) return S(x.sabahAksam ? P.AsiSabah : P.Asi);
    if (slot >= 9) return S(P.AsiAksam);
    if (slot === 6) return x.dliY ? xtrim(P.TopDli) || 'DLİ TOPLAMA' : S(x.kem ? P.TopKem : P.TopPer);
    if (slot === 8) return S(P.Yat);
    return S(P.Tasima);
  };
  // Ek Konsültasyon: hasta kodu Donör Kayıt'ta en alttaki eşleşen kayıt; personel = seçilen ya da sağlık kontrolüne bakan
  DT.konsDonor = function (D, hk) {
    var k = xtrim(hk), r = null;
    if (!k) return null;
    D.forEach(function (x) { if (xtrim(x.d.hk) === k) r = x; });
    return r;
  };
  DT.konsPersonel = function (D, e) {
    if (xtrim(e.personel)) return xtrim(e.personel);
    var x = DT.konsDonor(D, e.hastaKodu);
    return x ? S(x.pers[1]) : '';
  };
  DT.konsDurum = function (D, e, today) {
    if (!xtrim(e.hastaKodu) && e.tarih == null) return '';
    if (xtrim(e.hastaKodu) && !DT.konsDonor(D, e.hastaKodu)) return 'Hasta kodu Donör Kayıt\'ta yok';
    if (e.tarih == null) return 'Tarih yazın';
    if (e.tarih === today) return 'BUGÜN';
    if (e.tarih > today) return e.tarih - today === 1 ? 'Yarın' : (e.tarih - today) + ' gün sonra';
    return 'Yapıldı · ' + (today - e.tarih) + ' gün önce';
  };
  DT.AJANDA_SAATLER = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00'];
  DT.ajandaProgramda = function (a) { return xtrim(a.not) !== '' && (a.durum === 'PROGRAMA EKLE' || a.durum === 'EVET'); };

  // OABKM’deki personel: Personel listesindeki sırayla, o gün programda işi (görev, ek iş, not, ürün taşıma) olmayan ve
  // Personel Mesai’de tam gün izinli ya da görevlendirmede görünmeyen kişiler
  DT.oabkmPersonel = function (state, date, mesgul) {
    var L = state.lists, m = state.mesai || {}, gun = (m.gun || {})[date] || {}, gorev = m.gorev || [];
    var yok = function (p) {
      for (var k in gun) if (eqi(k, p) && gun[k] && gun[k].iz && !(gun[k].iz.s > 0)) return true;   // saatlik izin gün boyu yokluk değil
      return gorev.some(function (g) { return eqi(g.p, p) && g.bas != null && date >= g.bas && date <= (g.bit != null ? g.bit : g.bas); });
    };
    return L.personel.map(xtrim).filter(function (p, i, a) {
      return p && a.indexOf(p) === i && !mesgul.some(function (x) { return eqi(x, p); }) && !yok(p);
    });
  };

  DT.program = function (state, D, pool, date) {
    var L = state.lists, P = L.prog || {};
    var persList = L.personel.filter(function (p) { return xtrim(p) !== ''; });
    function canon(name) { var n = xtrim(name); if (!n) return DT.UNASSIGNED; var f = DT.inPersonel(L, n); return f || DT.UNASSIGNED; }
    var groups = {}, gorder = [];
    function grp(name) {
      if (!groups[name]) { groups[name] = { name: name, items: [], ek: [], prio: 6 }; gorder.push(name); }
      return groups[name];
    }
    var dayTasks = pool.filter(function (t) { return t.date === date; });
    var kargo = false, haftaIci = DT.haftaIci(L, date);
    // hafta sonu (ve tam gün tatil): aynı kişiye giden sabah ve akşam aşısı tek satır, “AŞI (SABAH-AKŞAM)”
    var sabahAsi = {}, asiSA = xtrim(P.AsiSabahAksam) || 'AŞI (SABAH-AKŞAM)';
    // şehir dışında aşılanan donör: o günün şehir dışı dozları aynı kişideyse tek satır “AŞI TAKİP”
    var takipAsi = {};
    // ürün taşıma: “HASTANE-BAŞLIK ÜRÜN TAŞIMA” + diğer bölge personeli; taşıyan listedeki personelse onun altında
    var tasMetin = function (t) { var bp = DT.bolgePersYazi(D[t.i].d.bolgePers); return t.islem + ' ' + S(P.Tasima) + (bp ? ' ' + bp : ''); };
    var tasGrupta = function (t) { return t.slot === 7 && !t.yd && canon(t.pers) !== DT.UNASSIGNED; };
    dayTasks.forEach(function (t) {
      if (t.slot === 7) {
        if (!tasGrupta(t)) return;
        var gT = grp(canon(t.pers));
        gT.items.push({ cd: t.cd, text: tasMetin(t), t: t, tasima: true });
        gT.prio = Math.min(gT.prio, t.prio);
        return;
      }
      var x = D[t.i], who = canon(t.pers);
      if (t.dis) {
        var tk = takipAsi[t.i];
        if (tk && tk.who === who) { tk.it.ek = (tk.it.ek || []).concat([t]); return; }
      } else if (!haftaIci && x.sabahAksam && t.slot >= 9) {
        var sb = sabahAsi[t.i];
        if (sb && sb.who === who) { sb.it.text = DT.donorLine(L, x) + ' ' + asiSA; sb.it.aksam = t; return; }
      }
      var g = grp(who), it = { cd: t.cd, text: DT.donorLine(L, x) + ' ' + DT.islemProg(L, x, t.slot), t: t };
      g.items.push(it);
      g.prio = Math.min(g.prio, t.prio);
      if (t.dis) takipAsi[t.i] = { it: it, who: who };
      else if (x.sabahAksam && t.slot >= 2 && t.slot <= 5) sabahAsi[t.i] = { it: it, who: who };
      if (t.slot === 1 && x.yd === 1) kargo = true;
    });
    var ekByCode = {};
    D.forEach(function (x) { var k = xtrim(x.d.hk); if (k && !(k in ekByCode)) ekByCode[k] = x; });
    (state.ekGorevler || []).forEach(function (e) {
      if (e.tarih !== date || !(S(e.personel) || S(e.hastaKodu) || S(e.islem))) return;
      var x = ekByCode[xtrim(e.hastaKodu)];
      var text = x ? DT.donorLine(L, x) + ' ' + S(e.islem) : xtrim(S(e.hastaKodu) + ' ' + S(e.islem));
      grp(canon(e.personel)).ek.push({ text: text, e: e });
    });
    (state.ekKons || []).forEach(function (e) {
      if (e.tarih !== date) return;
      var x = DT.konsDonor(D, e.hastaKodu); if (!x) return;
      var text = DT.donorLine(L, x) + ' ' + S(P.EkKons) + (xtrim(e.bolum) ? ' (' + xtrim(e.bolum) + ')' : '');
      grp(canon(DT.konsPersonel(D, e))).ek.push({ text: text, kons: e });
    });
    var notlar = [];
    (state.ajanda || []).filter(function (a) { return a.tarih === date && DT.ajandaProgramda(a); })
      .sort(function (a, b) { return S(a.saat || '99').localeCompare(S(b.saat || '99')); })
      .forEach(function (a) {
        var text = (a.saat ? a.saat + ' ' : '') + xtrim(a.not), who = xtrim(a.personel) && DT.inPersonel(L, a.personel);
        if (who) grp(who).ek.push({ text: text, ajanda: a }); else notlar.push(text);
      });
    (state.planNotlar || []).filter(function (n) { return n.tarih === date && xtrim(n.not) !== ''; }).forEach(function (n) {
      var who = xtrim(n.personel) && DT.inPersonel(L, n.personel);
      if (who) grp(who).ek.push({ text: xtrim(n.not), plan: n }); else notlar.push(xtrim(n.not));
    });
    var posOf = function (name) { var i = persList.indexOf(name); return i >= 0 ? i + 1 : persList.length + 1; };
    // hafta içi personel atanmamış işler OABKM (sabit satır 1) başlığının altına, sabit satır 2’den (personel adları) sonra yazılır
    var sabit1 = xtrim(P.Sabit1), sabit2 = xtrim(P.Sabit2);
    var oabkm = haftaIci && sabit1 !== '' && groups[DT.UNASSIGNED] ? groups[DT.UNASSIGNED] : null;
    var ordered = gorder.map(function (n) { return groups[n]; }).filter(function (g) { return g !== oabkm; })
      .sort(function (a, b) { return (a.prio * 100 + posOf(a.name)) - (b.prio * 100 + posOf(b.name)); });
    var lines = [];
    var p = DT.parts(date);
    lines.push(pad(p.d) + '.' + pad(p.m) + '.' + p.y + ' (' + DT.GUNLER_B[DT.weekday(date) - 1] + ') ÇALIŞMA PROGRAMIMIZ');
    ordered.forEach(function (g) {
      g.items.sort(function (a, b) { return a.cd - b.cd; });
      lines.push(g.name);
      g.items.forEach(function (it) { lines.push(it.text); });
      g.ek.forEach(function (it) { lines.push(it.text); });
      lines.push('');
    });
    if (notlar.length) { lines.push('NOTLAR'); notlar.forEach(function (n) { lines.push(n); }); lines.push(''); }
    var tasLines = dayTasks.filter(function (t) { return t.slot === 7 && !t.yd; });
    // taşıyanı olmayan (ya da listede olmayan kişideki) ürün taşıma: eskisi gibi en altta, kişi parantez içinde
    tasLines.filter(function (t) { return !tasGrupta(t); }).forEach(function (t) { lines.push(tasMetin(t) + (xtrim(t.pers) ? ' (' + xtrim(t.pers) + ')' : '')); });
    var wd = DT.weekday(date);
    if (kargo) {
      var k = (wd === 1 || wd === 3 || wd === 5) ? S(P.KargoTK) : (wd === 2 || wd === 4) ? S(P.KargoAse) : '';
      if (k) lines.push(k);
    }
    var oabkmKisi = [];
    if (haftaIci) {
      // OABKM, hemen altında OABKM’deki personel (kendiliğinden, listedeki sırayla), sonra personel atanmamış işler.
      // Sabit satır 2 yalnız personel adlarından oluşuyorsa (ör. BÜŞRA) listeye katılır; başka bir yazıysa olduğu gibi yazılır.
      if (sabit1) {
        var mesgul = ordered.map(function (g) { return g.name; }).concat(tasLines.map(function (t) { return xtrim(t.pers); }).filter(Boolean));
        oabkmKisi = DT.oabkmPersonel(state, date, mesgul);
      }
      var s2Kisi = sabit2 !== '' && sabit2.split(/[\s,;\/+&-]+/).filter(Boolean).every(function (w) { return DT.inPersonel(L, w); });
      if (sabit1) lines.push(sabit1);
      if (sabit2 && !(sabit1 && s2Kisi)) lines.push(sabit2);
      oabkmKisi.forEach(function (p) { lines.push(p); });
      if (oabkm) {
        oabkm.items.sort(function (a, b) { return a.cd - b.cd; });
        oabkm.items.forEach(function (it) { lines.push(it.text); });
        oabkm.ek.forEach(function (it) { lines.push(it.text); });
      }
    }
    lines.push('İYİ ÇALIŞMALAR');
    return { lines: lines, text: lines.join('\n'), groups: ordered, oabkm: oabkm, oabkmKisi: oabkmKisi, tasks: dayTasks, tasima: tasLines, notlar: notlar };
  };

  /* ---------------- Dashboard ---------------- */
  DT.dashboard = function (state, D, pool, opts) {
    var L = state.lists, today = opts.today, Y = opts.year || '', GY = Y || DT.year(today);
    var esik = opts.esik != null ? opts.esik : 35;
    // tarih aralığı (Raporlar): from–to verilirse yıl yerine bu aralık kullanılır
    var rng = opts.from != null && opts.to != null ? [opts.from, opts.to] : null;
    var inY = rng ? function (s) { return s != null && s >= rng[0] && s <= rng[1]; } : function (s) { return !Y || DT.year(s) === Y; };
    var R = { year: Y, gy: GY, rng: rng };
    D.forEach(function (x) {
      var d = x.d;
      x._skYap = d.sk != null && !x.skYapilmadi && d.sk <= today && inY(d.sk);
      x._skPlan = d.sk != null && !x.skYapilmadi && d.sk > today && inY(d.sk);
      x._topGer = d.top != null && !x.stopped && d.top <= today && inY(d.top);
      x._topPlan = d.top != null && !x.stopped && d.top > today && inY(d.top);
      x._topGerTum = d.top != null && !x.stopped && d.top <= today;
      x._topPlanTum = d.top != null && !x.stopped && d.top > today;
      var sy = d.top != null ? DT.year(d.top) : d.sk != null ? DT.year(d.sk) : '';
      x._surecTarih = d.top != null ? d.top : d.sk;
      x._surecOK = (S(d.hk) + S(d.ad)).length > 0 && (rng ? inY(x._surecTarih) : (!Y || sy === Y));
      x._sure = (x._topGer && d.sk != null && d.top - d.sk >= 0) ? d.top - d.sk : null;
    });
    var cnt = function (fn) { var n = 0; D.forEach(function (x) { if (fn(x)) n++; }); return n; };
    R.kayitli = cnt(function (x) { return x._surecOK; });
    R.skYap = cnt(function (x) { return x._skYap; });
    R.topGer = cnt(function (x) { return x._topGer; });
    R.topPlan = cnt(function (x) { return x._topPlan; });
    R.durdu = cnt(function (x) { return x.stopped && x._surecOK; });
    R.oran = R.topGer + R.durdu === 0 ? null : R.topGer / (R.topGer + R.durdu);
    R.skAnk = cnt(function (x) { return x.ankara === 1 && x._skYap; });
    R.skDis = cnt(function (x) { return x.ankara === 0 && x._skYap; });
    R.topAnk = cnt(function (x) { return x.ankara === 1 && x._topGer; });
    R.topDis = cnt(function (x) { return x.ankara === 0 && x._topGer; });
    R.iptal = cnt(function (x) { return x.iptal && x._surecOK; });
    R.ertele = cnt(function (x) { return x.ertele && x._surecOK; });
    R.red = cnt(function (x) { return x.red && x._surecOK; });
    R.vazgec = cnt(function (x) { return x.vazgec && x._surecOK; });
    var mStart = function (y, m) { return DT.serial(y, m, 1); };
    var inMonth = function (s, y, m) { return s != null && s >= mStart(y, m) && s < mStart(y, m + 1); };
    R.aylik = DT.AYLAR.map(function (ad, k) {
      return { ad: ad,
        ger: cnt(function (x) { return x._topGerTum && inMonth(x.d.top, GY, k + 1); }),
        plan: cnt(function (x) { return x._topPlanTum && inMonth(x.d.top, GY, k + 1); }) };
    });
    // İl bazlı sağlık kontrolü
    var il = {}, ilOrder = [];
    D.forEach(function (x) {
      if (!x.il || !(x._skYap || x._skPlan)) return;
      if (!(x.il in il)) { il[x.il] = { il: x.il, yap: 0, plan: 0, first: ilOrder.length }; ilOrder.push(x.il); }
      if (x._skYap) il[x.il].yap++; if (x._skPlan) il[x.il].plan++;
    });
    R.iller = ilOrder.map(function (k) { return il[k]; })
      .sort(function (a, b) { return b.yap - a.yap || b.plan - a.plan || a.first - b.first; });
    R.hastane = L.hastane.map(function (h) {
      return { ad: h.ad, sk: cnt(function (x) { return eqi(x.d.hastane, h.ad) && x._skYap; }), top: cnt(function (x) { return eqi(x.d.hastane, h.ad) && x._topGer; }) };
    });
    function byList(list, field) {
      var rows = list.map(function (v) { return { ad: v, n: cnt(function (x) { return eqi(x.d[field], v) && x._surecOK; }) }; });
      rows.push({ ad: 'Belirtilmemiş', n: cnt(function (x) { return S(x.d[field]).length === 0 && x._surecOK; }) });
      return rows;
    }
    R.yontem = byList(L.yontem, 'yontem');
    R.ulasim = byList(L.ulasim, 'ulasim');
    R.konaklama = byList(L.konaklama, 'konaklama');
    R.nakil = {
      yiGer: cnt(function (x) { return x.yd === 0 && x._topGer; }), yiPlan: cnt(function (x) { return x.yd === 0 && x._topPlan; }),
      ydGer: cnt(function (x) { return x.yd === 1 && x._topGer; }), ydPlan: cnt(function (x) { return x.yd === 1 && x._topPlan; }),
      yokGer: cnt(function (x) { return x.yd === '' && x._topGer; }), yokPlan: cnt(function (x) { return x.yd === '' && x._topPlan; })
    };
    var ul = {}, ulOrder = [];
    D.forEach(function (x) {
      if (x.yd !== 1 || !x._topGer) return;
      if (!(x.ulke in ul)) { ul[x.ulke] = { ad: x.ulke, n: 0, first: ulOrder.length }; ulOrder.push(x.ulke); }
      ul[x.ulke].n++;
    });
    R.ulkeler = ulOrder.map(function (k) { return ul[k]; }).sort(function (a, b) { return b.n - a.n || a.first - b.first; });
    // Kargo (yurt dışı nakil merkezli donörün hafta içi sağlık kontrolü günü, gün başına bir kargo)
    var kargoDays = {};
    D.forEach(function (x) {
      var d = x.d;
      if (x.yd !== 1 || d.sk == null || DT.weekday(d.sk) > 5) return;
      if (x.stopped && d.sk > today) return;
      if (!(d.sk in kargoDays)) kargoDays[d.sk] = [1, 3, 5].indexOf(DT.weekday(d.sk)) >= 0 ? 'TK' : 'ASE';
    });
    R.kargo = DT.AYLAR.map(function (ad, k) {
      var tk = 0, ase = 0;
      Object.keys(kargoDays).forEach(function (s) { s = +s; if (inMonth(s, GY, k + 1)) { if (kargoDays[s] === 'TK') tk++; else ase++; } });
      return { ad: ad, tk: tk, ase: ase };
    });
    // Süreç süresi
    function stats(arr) {
      if (!arr.length) return { n: 0, ort: null, min: null, max: null };
      var s = 0, mn = Infinity, mx = -Infinity; arr.forEach(function (v) { s += v; mn = Math.min(mn, v); mx = Math.max(mx, v); });
      return { n: arr.length, ort: Math.round(s / arr.length * 10) / 10, min: mn, max: mx };
    }
    var sureAll = D.filter(function (x) { return x._sure != null; });
    R.sureHastane = L.hastane.map(function (h) {
      var st = stats(sureAll.filter(function (x) { return eqi(x.d.hastane, h.ad); }).map(function (x) { return x._sure; })); st.ad = h.ad; return st;
    });
    R.sureTum = stats(sureAll.map(function (x) { return x._sure; }));
    R.esik = esik;
    R.esikAsan = sureAll.filter(function (x) { return x._sure > esik; }).length;
    R.sureAylik = DT.AYLAR.map(function (ad, k) {
      var a = sureAll.filter(function (x) { return inMonth(x.d.top, GY, k + 1); }).map(function (x) { return x._sure; });
      var st = stats(a); st.ad = ad; return st;
    });
    // Durma nedenleri
    var neden = { 'Hasta kaynaklı': 0, 'Nakil merkezi kaynaklı': 0, 'Bağışçı · sağlık / red': 0, 'Bağışçı · vazgeçme / kişisel': 0, 'Diğer / belirtilmemiş': 0 };
    D.forEach(function (x) {
      if (!x.stopped || !x._surecOK) return;
      var ac = x.d.aciklama, k;
      if (has(ac, 'hasta ex', 'hastası ex', 'hastasi ex', 'ex oldu', 'exitus', 'hasta kaynak', 'hastası', 'hastasi')) k = 'Hasta kaynaklı';
      else if (has(ac, 'merkez')) k = 'Nakil merkezi kaynaklı';
      else if (has(ac, 'red', 'muayene')) k = 'Bağışçı · sağlık / red';
      else if (has(ac, 'bağışçı', 'bagisci', 'vazgeç', 'vazgec')) k = 'Bağışçı · vazgeçme / kişisel';
      else k = 'Diğer / belirtilmemiş';
      neden[k]++;
    });
    R.nedenler = Object.keys(neden).map(function (k) { return { ad: k, n: neden[k] }; });
    R.durmaAylik = DT.AYLAR.map(function (ad, k) {
      var dur = cnt(function (x) { return x.stopped && x._surecTarih != null && inMonth(x._surecTarih, GY, k + 1) && x._surecTarih <= today; });
      var ger = cnt(function (x) { return x._topGerTum && inMonth(x.d.top, GY, k + 1); });
      return { ad: ad, durdu: dur, ger: ger, oran: dur + ger === 0 ? null : dur / (dur + ger) };
    });
    // Yıl karşılaştırması
    R.yilKars = DT.AYLAR.map(function (ad, k) {
      var once = cnt(function (x) { return x._topGerTum && inMonth(x.d.top, GY - 1, k + 1); });
      var bu = mStart(GY, k + 1) > today ? null : cnt(function (x) { return x._topGerTum && inMonth(x.d.top, GY, k + 1); });
      return { ad: ad, once: once, bu: bu };
    });
    var tp = DT.parts(today);
    var ytdEnd = function (y) { return DT.serial(y, tp.m, tp.d); };
    R.ytd = {
      once: cnt(function (x) { return x._topGerTum && x.d.top >= mStart(GY - 1, 1) && x.d.top <= ytdEnd(GY - 1); }),
      bu: cnt(function (x) { return x._topGerTum && x.d.top >= mStart(GY, 1) && x.d.top <= ytdEnd(GY); })
    };
    // Önümüzdeki 4 hafta
    var ws = DT.weekStart(today);
    R.dortHafta = [0, 1, 2, 3].map(function (w) {
      var a = ws + w * 7, b = a + 7, inW = function (t) { return t.date >= a && t.date < b; };
      var r = { bas: a, sk: 0, asi: 0, top: 0, tas: 0, yat: 0 };
      pool.forEach(function (t) {
        if (!inW(t)) return;
        if (t.slot === 1) r.sk++; else if (t.slot === 2) r.asi++; else if (t.slot === 6) r.top++;
        else if (t.slot === 7 && !t.yd) r.tas++; else if (t.slot === 8) r.yat++;
      });
      r.toplam = r.sk + r.asi + r.top + r.tas + r.yat; return r;
    });
    R.gunler = DT.GUNLER.map(function (g, k) {
      return { ad: g, sk: cnt(function (x) { return x._skYap && DT.weekday(x.d.sk) === k + 1; }), top: cnt(function (x) { return x._topGer && DT.weekday(x.d.top) === k + 1; }) };
    });
    R.ikamet = [[DT.ilAd() + ' içi', 1], [DT.ilAd() + ' dışı', 0], ['İkamet girilmemiş', '']].map(function (e) {
      return { ad: e[0], donor: cnt(function (x) { return x.ankara === e[1] && x._surecOK; }), sk: cnt(function (x) { return x.ankara === e[1] && x._skYap; }), top: cnt(function (x) { return x.ankara === e[1] && x._topGer; }) };
    });
    // Personel iş yükü
    var persList = L.personel.filter(function (p) { return xtrim(p) !== ''; });
    var PY = Y || DT.year(today), PM = opts.month || DT.month(today);
    function persRows(from, to) {
      var rows = persList.map(function (p) { return { ad: p, sk: 0, asi: 0, top: 0, yat: 0, tas: 0, ek: 0, yapilan: 0 }; });
      var other = { ad: 'Atanmamış / listede yok', sk: 0, asi: 0, top: 0, yat: 0, tas: 0, ek: 0, yapilan: 0 };
      pool.forEach(function (t) {
        if (t.date < from || t.date >= to) return;
        if (t.slot === 7 && t.yd) return;
        var r = null;
        for (var i = 0; i < persList.length; i++) if (eqi(persList[i], t.pers)) { r = rows[i]; break; }
        r = r || other;
        if (t.slot === 1) r.sk++; else if (t.kind === 'asi') r.asi++; else if (t.slot === 6) r.top++;
        else if (t.slot === 8) r.yat++; else if (t.slot === 7) r.tas++;
        if (t.date <= today) r.yapilan++;
      });
      (state.ekKons || []).forEach(function (e) {
        if (e.tarih == null || e.tarih < from || e.tarih >= to) return;
        var nm = DT.konsPersonel(D, e); if (!nm && !xtrim(e.hastaKodu)) return;
        var r = null;
        for (var i = 0; i < persList.length; i++) if (eqi(persList[i], nm)) { r = rows[i]; break; }
        r = r || other; r.ek++; if (e.tarih <= today) r.yapilan++;
      });
      rows.push(other);
      rows.forEach(function (r) { r.toplam = r.sk + r.asi + r.top + r.yat + r.tas + r.ek; r.plan = r.toplam - r.yapilan; });
      return rows;
    }
    R.persAy = { y: PY, m: PM, rows: persRows(mStart(PY, PM), mStart(PY, PM + 1)) };
    var pyRows = persRows(mStart(PY, 1), mStart(PY + 1, 1));
    var pyTotal = pyRows.reduce(function (s, r) { return s + r.toplam; }, 0);
    pyRows.forEach(function (r) { r.pay = pyTotal ? r.toplam / pyTotal : null; });
    var named = pyRows.slice(0, -1), active = named.filter(function (r) { return r.toplam > 0; });
    var other = pyRows[pyRows.length - 1];
    var mx = named.reduce(function (m, r) { return r.toplam > (m ? m.toplam : 0) ? r : m; }, null);
    var mnAct = active.reduce(function (m, r) { return !m || r.toplam < m.toplam ? r : m; }, null);
    R.persYil = { y: PY, rows: pyRows, toplam: pyTotal, atanan: pyTotal - other.toplam,
      oran: pyTotal ? (pyTotal - other.toplam) / pyTotal : null, aktif: active.length,
      ort: active.length ? Math.round((pyTotal - other.toplam) / active.length * 10) / 10 : null,
      enCok: mx ? mx.ad + ' (' + mx.toplam + ')' : '–', enAz: mnAct ? mnAct.ad + ' (' + mnAct.toplam + ')' : '–' };
    R.persHafta = persList.concat(['Atanmamış / listede yok']).map(function (p, i) {
      var isOther = i === persList.length;
      var weeks = [0, 1, 2, 3].map(function (w) {
        var a = ws + w * 7, b = a + 7;
        var match = function (name) { var n2 = DT.inPersonel(L, name); return isOther ? !n2 : eqi(n2 || '', p); };
        return pool.filter(function (t) {
          if (t.date < a || t.date >= b || (t.slot === 7 && t.yd)) return false;
          return match(t.pers);
        }).length + (state.ekKons || []).filter(function (e) {
          return e.tarih != null && e.tarih >= a && e.tarih < b && (xtrim(e.hastaKodu) || xtrim(e.personel)) && match(DT.konsPersonel(D, e));
        }).length;
      });
      return { ad: p, weeks: weeks, toplam: weeks.reduce(function (s, v) { return s + v; }, 0) };
    });
    // DLİ
    var dli = D.filter(function (x) { return x.dli && x._surecOK; });
    R.dli = {
      kayit: dli.length, kayitPay: R.kayitli ? dli.length / R.kayitli : null,
      ger: dli.filter(function (x) { return x._topGer; }).length, plan: dli.filter(function (x) { return x._topPlan; }).length,
      durdu: dli.filter(function (x) { return x.stopped; }).length,
      hastane: L.hastane.map(function (h) {
        return { ad: h.ad, kayit: dli.filter(function (x) { return eqi(x.d.hastane, h.ad); }).length,
          ger: dli.filter(function (x) { return eqi(x.d.hastane, h.ad) && x._topGer; }).length };
      })
    };
    R.dli.gerPay = R.topGer ? R.dli.ger / R.topGer : null;
    R.dli.planPay = R.topPlan ? R.dli.plan / R.topPlan : null;
    R.dli.durduPay = R.dli.kayit ? R.dli.durdu / R.dli.kayit : null;
    return R;
  };

  /* ---------------- Durum / yeni kayıt ---------------- */
  DT.emptyDonor = function () {
    return { id: DT.uid(), hk: '', dno: '', ad: '', tel: '', ikamet: '', sk: null, yontem: '', hastane: '', aciklama: '',
      asiManual: null, top: null, bolge: '', personel: '', sonIzlemManual: null, ulasim: '', konaklama: '', tasiyan: '', bolgePers: '',
      idm: false, idmBas: null, idmBit: null, durTarih: null };
  };
  DT.uid = function () { return 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); };
  DT.newState = function (lists) {
    return { version: 1, donors: [], overrides: {}, ekGorevler: [], ekKons: [], ajanda: [], planNotlar: [], gorevKayit: [], tasimaKayit: [], kapanis: { kesim: null },
      isTakip: {}, giPlan: {}, izlem: {}, lists: JSON.parse(JSON.stringify(lists)), settings: { esik: 35 } };
  };

  /* ---------------- Haftalık Plan sırası ---------------- */
  DT.planGroup = function (x, t) {   // 1 kök hücre toplama · 2 kemik iliği · 3 yatış · 4 aşı · 5 sağlık kontrolü · 6 ürün taşıma
    if (t.slot === 6) return x.kem ? 2 : 1;
    if (t.slot === 8) return 3;
    if (t.slot === 1) return 5;
    if (t.slot === 7) return 6;
    return 4;
  };
  DT.planName = function (x) {
    var d = x.d, il = x.ankara === 1 || !S(d.ikamet).trim() ? '' : ' (' + (x.il || xtrim(d.ikamet)) + ')';
    return S(d.ad) + il + (S(d.hastane) ? ' · ' + S(d.hastane).replace('PEDİATRİ', 'PED.').replace('ERİŞKİN', 'ERİŞ.') : '');
  };

  /* ---------------- Görev arşivi, haftalık kapanış, iş yükü ---------------- */
  DT.IS_TURU = ['Sağlık muayenesi', 'Aşı', 'Toplama', 'Ek test / izlem / diğer bağışçı işi', 'Transfer', 'Ürün taşıma – şehir içi',
    'Ürün taşıma – şehir dışı', 'Bağışçı kazanımı (saha)', 'Kargo / numune gönderimi', 'Ofis / lab / koordinasyon', 'Eğitim / sınav / diğer', 'İzin'];
  DT.ANA_GRUP = { 'Sağlık muayenesi': 'Bağışçı takibi', 'Aşı': 'Bağışçı takibi', 'Toplama': 'Bağışçı takibi', 'Ek test / izlem / diğer bağışçı işi': 'Bağışçı takibi',
    'Transfer': 'Transfer', 'Ürün taşıma – şehir içi': 'Ürün taşıma', 'Ürün taşıma – şehir dışı': 'Ürün taşıma', 'Bağışçı kazanımı (saha)': 'Bağışçı kazanımı',
    'Kargo / numune gönderimi': 'Kargo, eğitim ve diğer', 'Ofis / lab / koordinasyon': 'Ofis / lab / koordinasyon', 'Eğitim / sınav / diğer': 'Kargo, eğitim ve diğer', 'İzin': 'İzin' };
  // Programdaki görevlerden kayıt satırları (kapanışta arşive yazılır; kapatılmamış haftalar için canlı sayılır)
  DT.liveRecords = function (state, D, pool, from, to) {
    var L = state.lists, out = [], eksik = 0;
    pool.forEach(function (t) {
      if (t.date < from || t.date > to || (t.slot === 7 && t.yd)) return;
      var who = DT.inPersonel(L, t.pers), x = D[t.i], d = x.d;
      // şehir dışında aşı: sabah ve akşam takibi aynı kişideyse günde tek iş (programdaki tek satır gibi)
      if (t.dis && t.slot >= 9 && DT.asiDisMi(x, t.slot - 7) && eqi(x.pers[t.slot - 7], t.pers)) return;
      if (!who) { eksik++; return; }
      var r = { tarih: t.date, personel: who, kaynak: 'Program', aciklama: t.islem + ' – ' + S(d.hastane) + ' – ' + (S(d.hk) ? d.hk + ' ' : '') + S(d.ad) };
      if (t.slot === 1) r.tur = 'Sağlık muayenesi';
      else if (t.kind === 'asi') r.tur = 'Aşı';
      else if (t.slot === 6) r.tur = 'Toplama';
      else if (t.slot === 8) r.tur = 'Ek test / izlem / diğer bağışçı işi';
      else {
        var ic = DT.sehirIci(x.sehir);
        r.tur = ic ? 'Ürün taşıma – şehir içi' : 'Ürün taşıma – şehir dışı';
        r.nereden = S(d.hastane); r.nereye = S(d.bolge); r.yon = ic ? DT.ilIciAd() : DT.ilDen() + ' çıkış'; r.sehir = x.sehir || 'Diğer';
        r.yontem = ic ? 'Şehir içi' : (has(d.aciklama, 'kurye') ? 'Kurye karşılama / teslim' : 'Bizzat gitti');
      }
      out.push(r);
    });
    (state.ekKons || []).forEach(function (e) {
      if (e.tarih == null || e.tarih < from || e.tarih > to) return;
      var who = DT.inPersonel(L, DT.konsPersonel(D, e));
      if (!who) { eksik++; return; }
      out.push({ tarih: e.tarih, personel: who, kaynak: 'Program', tur: 'Ek test / izlem / diğer bağışçı işi', aciklama: S(L.prog.EkKons || 'EK KONSÜLTASYON') + ' – ' + S(e.hastaKodu) + (e.bolum ? ' – ' + e.bolum : '') });
    });
    (state.ajanda || []).forEach(function (a) {
      if (a.tarih == null || a.tarih < from || a.tarih > to || !xtrim(a.personel)) return;
      if (['PROGRAMA EKLE', 'YAPILDI', 'EVET'].indexOf(a.durum) < 0) return;
      var who = DT.inPersonel(L, a.personel); if (!who) return;
      out.push({ tarih: a.tarih, personel: who, kaynak: 'Program', tur: a.tur || 'Eğitim / sınav / diğer', aciklama: (a.saat ? a.saat + ' ' : '') + xtrim(a.not) });
    });
    out.sort(function (a, b) { return a.tarih - b.tarih || S(a.personel).localeCompare(S(b.personel), 'tr'); });
    return { rows: out, eksik: eksik };
  };
  // Kapatılmayı bekleyen haftalar: kesim gününden başlayıp pazar biten pencereler, içinde bulunulan haftaya kadar
  // Kapanış kesim tarihi; kaydedilmemişse arşivin son gününden sonrası (arşiv de yoksa null)
  DT.kesimOf = function (state) {
    var k = state.kapanis && state.kapanis.kesim;
    if (k != null) return k;
    var mx = null;
    (state.gorevKayit || []).forEach(function (r) { if (r.tarih != null && (mx == null || r.tarih > mx)) mx = r.tarih; });
    return mx != null ? mx + 1 : null;
  };
  DT.pendingWeeks = function (state, today) {
    var k = DT.kesimOf(state), out = [];
    if (k == null) return out;
    var cur = DT.weekStart(today);
    while (k < cur && out.length < 60) { var end = DT.weekStart(k) + 6; out.push({ bas: k, son: end }); k = end + 1; }
    return out;
  };
  DT.workRecords = function (state, D, pool, from, to) {
    // Arşiv (Görev Kayıtları) + kesimden sonrası programdan canlı sayım; arşiv hiç yoksa bütün dönem programdan sayılır
    var kesim = DT.kesimOf(state);
    var arc = (state.gorevKayit || []).filter(function (r) { return r.tarih != null && r.tarih >= from && r.tarih <= to; })
      .map(function (r) { return Object.assign({ canli: false }, r); });
    var live = [], lf = kesim != null ? Math.max(from, kesim) : from;
    if (lf <= to) live = DT.liveRecords(state, D, pool, lf, to).rows.map(function (r) { r.canli = true; return r; });
    return arc.concat(live);
  };
  // Excel'deki arşivi uygulamadakiyle birleştirir (aynı kayıt iki kez girmez)
  DT.mergeArchive = function (state, ex) {
    var gk = function (r) { return [r.tarih, xtrim(r.personel), r.tur, xtrim(r.aciklama), r.kaynak].join('|'); };
    var tk = function (r) { return [r.tarih, xtrim(r.personel), xtrim(r.nereden), xtrim(r.nereye), xtrim(r.ifade)].join('|'); };
    // Excel'deki kayıtların hepsi + uygulamada Excel'dekinden fazla olanlar (aynı gün aynı iş iki kez yapılmış olabilir)
    var union = function (ex, app, key) {
      var cnt = {}, seen = {}, out = ex.slice();
      ex.forEach(function (r) { var k = key(r); cnt[k] = (cnt[k] || 0) + 1; });
      app.forEach(function (r) { var k = key(r); seen[k] = (seen[k] || 0) + 1; if (seen[k] > (cnt[k] || 0)) out.push(r); });
      return out.sort(function (x, y) { return (x.tarih || 0) - (y.tarih || 0); });
    };
    var g0 = (state.gorevKayit || []).length, t0 = (state.tasimaKayit || []).length;
    state.gorevKayit = union(ex.gorevKayit || [], state.gorevKayit || [], gk);
    state.tasimaKayit = union(ex.tasimaKayit || [], state.tasimaKayit || [], tk);
    var a = state.kapanis && state.kapanis.kesim, b = ex.kapanis && ex.kapanis.kesim;
    state.kapanis = state.kapanis || {};
    state.kapanis.kesim = a == null ? (b == null ? null : b) : (b == null ? a : Math.max(a, b));
    return { gorev: state.gorevKayit.length - g0, tasima: state.tasimaKayit.length - t0 };
  };
  DT.isYuku = function (state, D, pool, from, to) {
    var L = state.lists, persList = L.personel.filter(function (p) { return xtrim(p) !== ''; });
    var recs = DT.workRecords(state, D, pool, from, to);
    var mk = function (ad) { var r = { ad: ad, tur: {}, kayit: 0, canli: 0, toplam: 0, gun: {}, hsonu: {}, izin: {}, ana: {} }; DT.IS_TURU.forEach(function (t) { r.tur[t] = 0; }); return r; };
    var rows = persList.map(mk), other = mk('Diğer / listede yok');
    recs.forEach(function (rec) {
      var r = null;
      for (var i = 0; i < persList.length; i++) if (eqi(persList[i], rec.personel)) { r = rows[i]; break; }
      r = r || other;
      var tur = DT.IS_TURU.indexOf(rec.tur) >= 0 ? rec.tur : 'Eğitim / sınav / diğer';
      if (tur === 'İzin') { r.izin[rec.tarih] = 1; return; }
      r.tur[tur]++; r.toplam++; if (rec.canli) r.canli++; else r.kayit++;
      r.gun[rec.tarih] = 1; if (DT.weekday(rec.tarih) >= 6) r.hsonu[rec.tarih] = 1;
      var g = DT.ANA_GRUP[tur] || 'Kargo, eğitim ve diğer'; r.ana[g] = (r.ana[g] || 0) + 1;
    });
    rows.push(other);
    rows.forEach(function (r) { r.gunN = Object.keys(r.gun).length; r.hsonuN = Object.keys(r.hsonu).length; r.izinN = Object.keys(r.izin).length; });
    return { rows: rows.filter(function (r, i) { return i < rows.length - 1 || r.toplam || r.izinN; }), recs: recs };
  };
  DT.tasimaStats = function (state, D, pool, from, to) {
    var L = state.lists, persList = L.personel.filter(function (p) { return xtrim(p) !== ''; });
    var recs = [];
    (state.tasimaKayit || []).forEach(function (t) {
      if (t.tarih == null || t.tarih < from || t.tarih > to) return;
      recs.push({ tarih: t.tarih, personel: t.personel, ic: fold(t.kapsam).indexOf('içi') >= 0 || fold(t.kapsam).indexOf('ici') >= 0, sehir: S(t.sehir), yontem: S(t.yontem), benzersiz: S(t.benzersiz) !== '0', kaynak: 'Belge' });
    });
    DT.workRecords(state, D, pool, from, to).forEach(function (r) {
      if (r.kaynak === 'Belge' || S(r.tur).indexOf('Ürün taşıma') !== 0) return;
      recs.push({ tarih: r.tarih, personel: r.personel, ic: r.tur === 'Ürün taşıma – şehir içi', sehir: S(r.sehir), yontem: S(r.yontem), benzersiz: true, kaynak: r.canli ? 'Canlı' : r.kaynak });
    });
    var mk = function (ad) { return { ad: ad, ic: 0, dis: 0, bizzat: 0, kurye: 0, toplam: 0, benzersiz: 0, ay: {} }; };
    var rows = persList.map(mk), other = mk('Diğer / listede yok'), sehir = {};
    recs.forEach(function (rec) {
      var r = null;
      for (var i = 0; i < persList.length; i++) if (eqi(persList[i], rec.personel)) { r = rows[i]; break; }
      r = r || other;
      r.toplam++; if (rec.benzersiz) r.benzersiz++;
      if (rec.ic) r.ic++; else { r.dis++; if (fold(rec.yontem).indexOf('kurye') >= 0) r.kurye++; else r.bizzat++; var c = rec.sehir || 'Belirtilmemiş'; sehir[c] = (sehir[c] || 0) + 1; }
      var m = DT.parts(rec.tarih); var key = m.y + '-' + (m.m < 10 ? '0' : '') + m.m; r.ay[key] = (r.ay[key] || 0) + 1;
    });
    rows.push(other);
    return { rows: rows.filter(function (r, i) { return i < rows.length - 1 || r.toplam; }), sehirler: Object.keys(sehir).map(function (k) { return { ad: k, n: sehir[k] }; }).sort(function (a, b) { return b.n - a.n; }), n: recs.length };
  };

  /* ---- Mailden süreç durumu: iptal / red / erteleme / vazgeçme / hasta ex ---- */
  var HARF = 'a-z0-9çğöşüâîû';
  DT.DURUMLAR = [ // [anahtar, düğme, açıklamaya yazılan, mailde aranan]
    ['hastaex', 'Hasta ex', 'HASTA EX', new RegExp('exitus|ex oldu|hasta(si)? ex(?![' + HARF + '])|kaybedil|vefat')],
    ['vazgec', 'Vazgeçti', 'VAZGEÇTİ', /vazge[cç]|onamini geri|geri çekil/],
    ['red', 'Red', 'RED', new RegExp('(^|[^' + HARF + '])(redd?[' + HARF + ']*|ret)(?![' + HARF + '])|uygun bulunmad')],
    ['ertele', 'Ertelendi', 'ERTELENDİ', /ertele|ileri (bir )?tarihe|beklemeye al/],
    ['iptal', 'İptal', 'İPTAL', /iptal/]
  ];
  DT.parseDurumMail = function (text, D, subject) {
    var body = S(text).replace(/\r/g, ''), konu = S(subject).replace(/\r/g, '');
    var raw = (konu ? konu + '\n' : '') + body, f = fold(raw).replace(/[ \t\u00a0]+/g, ' ');
    var r = { cands: [], durum: null, cumle: '', kodlar: [] };
    // durum: listedeki sırayla ilk eşleşen (hasta ex > vazgeçti > red > ertelendi > iptal)
    for (var k = 0; k < DT.DURUMLAR.length; k++) if (DT.DURUMLAR[k][3].test(f)) { r.durum = DT.DURUMLAR[k][0]; break; }
    // durumun geçtiği cümle (açıklamaya kısa not olarak)
    if (r.durum) {
      var re = DT.DURUMLAR.filter(function (z) { return z[0] === r.durum; })[0][3];
      var BASLIK = /^(kimden|gönderen|kime|konu|tarih|gönderildi|from|to|subject|sent|date|cc|bilgi)\s*:/i;
      var lines = body.split(/\n+/).filter(function (l) { return !BASLIK.test(l.trim()); }).join('\n');
      var parts = lines.split(/\n+|(?:[.!?])\s+/).concat([konu.replace(BASLIK, '')]);
      for (var j = 0; j < parts.length; j++) {
        var c = xtrim(parts[j].replace(/\s+/g, ' '));
        if (c && re.test(fold(c))) {
          c = c.replace(/^(merhaba|sayın|selam|iyi çalışmalar|bilgilerinize)[^,:]*[,:]\s*/i, '');
          r.cumle = c.length > 140 ? c.slice(0, 137).replace(/\s+\S*$/, '') + '…' : c;
          break;
        }
      }
    }
    // donör: hasta kodu / donör numarası (kesin) ya da ad soyad
    var bound = function (w) { var i = f.indexOf(w); while (i >= 0) { var a = f.charAt(i - 1), b = f.charAt(i + w.length); if (!new RegExp('[' + HARF + ']').test(a || ' ') && !new RegExp('[' + HARF + ']').test(b || ' ')) return true; i = f.indexOf(w, i + 1); } return false; };
    (D || []).forEach(function (x) {
      var d = x.d, sc = 0, hk = fold(xtrim(d.hk)), dno = fold(xtrim(d.dno)), ad = fold(xtrim(d.ad));
      if (hk.length >= 4 && bound(hk)) sc += 10;
      if (dno.length >= 6 && bound(dno)) sc += 10;
      if (ad.indexOf(' ') > 0 && bound(ad)) sc += 5;
      if (sc) r.cands.push({ x: x, sc: sc });
    });
    r.cands.sort(function (a, b) { return b.sc - a.sc || (S(b.x.d.top) ? b.x.d.top : 0) - (S(a.x.d.top) ? a.x.d.top : 0); });
    if (r.cands.length && r.cands[0].sc >= 10) r.cands = r.cands.filter(function (c) { return c.sc >= 10; });
    var known = {};
    (D || []).forEach(function (x) { known[fold(xtrim(x.d.hk))] = 1; known[fold(xtrim(x.d.dno))] = 1; });
    (raw.match(/\b(?:[A-Z]{2}\d{4,}[A-Z]?|T\d{14})\b/g) || []).forEach(function (c) { if (!known[fold(c)] && r.kodlar.indexOf(c) < 0) r.kodlar.push(c); });
    return r;
  };
  // Açıklamaya yalnızca anahtar kelime yazılır (ör. ERTELENDİ); elle not girilirse yanına eklenir
  DT.durumNotu = function (durum, sebep) {
    var z = DT.DURUMLAR.filter(function (q) { return q[0] === durum; })[0];
    if (!z) return '';
    return z[2] + (xtrim(sebep) ? ': ' + xtrim(sebep) : '');
  };

  /* ---- Süreç durma istatistiği: durum, kaynak, süre, aşama (açıklamadan) ----
   * Bir donörde tek durum sayılır: hasta ex > vazgeçme > red > erteleme > iptal (ör. “3 AY GEÇİCİ RED SÜREÇ İPTAL” → red).
   * Kaynak: hasta, bağışçı, nakil merkezi, ülke; yazılmamışsa belirtilmemiş (red ve vazgeçme bağışçı kaynaklıdır). */
  DT.DURMA = [['iptal', 'İptal', '#A3262A'], ['red', 'Red', '#9D174D'], ['ertele', 'Erteleme', '#c2410c'], ['vazgec', 'Vazgeçme', '#5B3A8C'], ['hastaex', 'Hasta ex', '#1F3A5F']];
  DT.DURMA_AD = {}; DT.DURMA.forEach(function (z) { DT.DURMA_AD[z[0]] = z[1]; });
  DT.DURMA_KAYNAK = [['hasta', 'Hasta kaynaklı', '#1F3A5F'], ['bagisci', 'Bağışçı kaynaklı', '#D99A2B'], ['merkez', 'Nakil merkezi kaynaklı', '#0E7C86'], ['ulke', 'Ülke kaynaklı', '#2F6FB0'], ['', 'Belirtilmemiş', '#b8c0c8']];
  DT.durmaDurum = function (x) { return !x.stopped ? null : x.hastaEx ? 'hastaex' : x.vazgec ? 'vazgec' : x.red ? 'red' : x.ertele ? 'ertele' : 'iptal'; };
  DT.durmaKaynak = function (x) {
    var f = fold(x.d.aciklama);
    if (x.hastaEx || /hasta(si|sinin|nin)?\s*(kaynak|nedeni|durumu|ex\b)|hastasi|ex oldu|exitus|vefat/.test(f)) return 'hasta';
    if (/merkez/.test(f)) return 'merkez';
    if (/ülke|ulke/.test(f)) return 'ulke';
    if (x.vazgec || x.red || /bağişçi|bagisci|donör|donor|muayene|sağlik|saglik|yan etki|istemedi|kişisel|kisisel|uygunsuz|yasakli|tibbi|gebe/.test(f)) return 'bagisci';
    return '';
  };
  // red ve erteleme süresi: “3 AY”, “6 HAFTA”, “2 YIL”; kalıcı / süresiz red
  DT.durmaSure = function (x) {
    var f = fold(x.d.aciklama), m = f.match(/(\d+(?:[.,]\d+)?)\s*(ay|hafta|yil|gün|gun)(lik|lük|luk)?(?![a-zçğöşü])/), kalici = /kalici|süresiz|suresiz/.test(f);
    if (!m) return { ay: null, kalici: kalici };
    var n = parseFloat(m[1].replace(',', '.')), b = m[2] === 'gun' ? 'gün' : m[2];
    return { ay: Math.round((b === 'ay' ? n : b === 'hafta' ? n * 7 / 30 : b === 'yil' ? n * 12 : n / 30) * 10) / 10, kalici: kalici };
  };
  DT.DURMA_SURE = [['1', '1 aya kadar', 1], ['3', '2–3 ay', 3], ['6', '4–6 ay', 6], ['12', '7–12 ay', 12], ['12+', '1 yıldan uzun', 1e9], ['kalici', 'Kalıcı / süresiz'], ['yok', 'Süre yazılmamış']];
  DT.durmaKova = function (sr) {
    if (sr.kalici) return 'kalici';
    if (sr.ay == null) return 'yok';
    for (var i = 0; i < 5; i++) if (sr.ay <= DT.DURMA_SURE[i][2]) return DT.DURMA_SURE[i][0];
    return '12+';
  };
  // durduğu aşama: durma tarihi biliniyorsa aşı ve toplama günüyle karşılaştırılır; bilinmiyorsa sağlık kontrolünden önce / sonra
  DT.DURMA_ASAMA = [['es', 'Eşleşme aşamasında'], ['skOnce', 'Sağlık kontrolünden önce'], ['skSonra', 'Sağlık kontrolünden sonra'], ['asi', 'Aşı sürecinde'], ['top', 'Toplama günü']];
  DT.durmaAsama = function (r) {
    var x = r.x, d = x.d, dt = d.durTarih;
    if (!r.bitti.sk) return 'skOnce';
    if (dt != null && d.top != null && dt >= d.top) return 'top';
    if (dt != null && x.asi != null && !x.kem && dt >= x.asi) return 'asi';
    return 'skSonra';
  };
  // Durma tarihi: durum (iptal, red, erteleme, vazgeçme, hasta ex) uygulamada açıklamaya yazılınca o gün (ya da seçilen gün) saklanır;
  // durum kalkınca silinir. Daha önce durmuş kayıtta (tarihi bilinmeyen) yeni durum eklenince tarih yazılmaz.
  DT.durTarihAyarla = function (d, onceDurdu, tarih, today) {
    var simdi = DT.durmaBayrak(S(d.aciklama)).stopped;
    if (!simdi) { d.durTarih = null; return; }
    if (tarih != null) d.durTarih = tarih;
    else if (!onceDurdu && d.durTarih == null) d.durTarih = today;
  };

  /* ---------------- Donör geçmişi ----------------
   * Her kaydın kendi geçmişi (d.gecmis): uygulamada kaydedilen her değişiklikte önceki hâliyle karşılaştırılıp yazılır, silinmez:
   * yeni kayıt; süreç durumu (erteleme, iptal, red, vazgeçme, hasta ex) eklendi, kalktı ya da süreç yeniden başladı; süreç tarihleri
   * (sağlık kontrolü, IDM, aşı, toplama, son izlem, durma); yöntem, hastane, nakil merkezi, ilgilenen ve taşıyan personel; açıklama.
   * Satır: { z: kaydedildiği an (ms), k: kullanıcı, c: cihaz, kay: nereden (Donör formu, Süreç durumu ekle, Excel ...), tur, g: gün, ... }.
   * Donör Kartı’ndaki Geçmiş bu satırları verideki tarihli adımlarla (Donör Süreci), gün içi işaretleriyle ve harcamalarla birleştirir. */
  DT.GC_TARIH = [['sk', 'Sağlık kontrolü'], ['idmBas', 'IDM başlangıcı'], ['idmBit', 'IDM bitişi'], ['asiManual', 'Aşı başlangıcı'], ['top', 'Toplama'],
    ['sonIzlemManual', 'Son izlem'], ['durTarih', 'Süreç durma']];
  DT.GC_BILGI = [['yontem', 'Yöntem'], ['hastane', 'Hastane'], ['bolge', 'Nakil merkezi'], ['personel', 'İlgilenen personel'], ['tasiyan', 'Taşıyan personel']];
  DT.GC_SINIR = 400;   // bir kayıtta en çok bu kadar satır (aşılırsa en eskiler düşer)
  DT.gecmisAnlik = function (d) {
    var o = { aciklama: xtrim(d && d.aciklama) };
    DT.GC_TARIH.forEach(function (z) { var v = d ? d[z[0]] : null; o[z[0]] = v == null || v === '' ? null : v; });
    DT.GC_BILGI.forEach(function (z) { o[z[0]] = xtrim(d && d[z[0]]); });
    return o;
  };
  // açıklamadaki durumlar (hasta ex varken ayrıca iptal sayılmaz)
  DT.gecmisDurumlar = function (ac) {
    var b = DT.durmaBayrak(S(ac)), out = [];
    if (b.hastaEx) out.push('hastaex');
    if (b.vazgec) out.push('vazgec');
    if (b.red) out.push('red');
    if (b.ertele) out.push('ertele');
    if (b.iptal && !b.hastaEx) out.push('iptal');
    return out;
  };
  // açıklamaya eklenen kısım: eski metin yenisinin başındaysa yalnız ek, değilse yeni metnin tamamı
  function gcEk(eski, yeni) {
    eski = xtrim(eski); yeni = xtrim(yeni);
    if (eski && yeni.indexOf(eski) === 0) return yeni.slice(eski.length).replace(/^[\s·,;:\/-]+/, '') || yeni;
    return yeni;
  }
  /** a: önceki anlık (DT.gecmisAnlik; yeni kayıtta null), b: şimdiki, gun: bugün, ipucu: durumun bildirildiği gün (süreç zaten durmuşken
   *  eklenen ikinci durum için). Dönüş: yazılacak satırlar (z, k, c, kay DT.gecmisEkle’de eklenir) */
  DT.gecmisFark = function (a, b, gun, ipucu) {
    var out = [];
    if (!b) return out;
    var B = DT.gecmisDurumlar(b.aciklama);
    if (!a) {
      out.push({ tur: 'kayit', g: gun });
      B.forEach(function (k) { out.push({ tur: 'durum', durum: k, g: b.durTarih != null ? b.durTarih : ipucu != null ? ipucu : gun, not: b.aciklama }); });
      return out;
    }
    var A = DT.gecmisDurumlar(a.aciklama);
    var ek = B.filter(function (k) { return A.indexOf(k) < 0; }), kalk = A.filter(function (k) { return B.indexOf(k) < 0; }), degisti = ek.length || kalk.length;
    ek.forEach(function (k) {
      var g = A.length ? (ipucu != null ? ipucu : gun) : (b.durTarih != null ? b.durTarih : ipucu != null ? ipucu : gun);
      out.push({ tur: 'durum', durum: k, g: g, not: gcEk(a.aciklama, b.aciklama) });
    });
    if (kalk.length && !B.length) out.push({ tur: 'devam', g: gun, eski: kalk, durTarih: a.durTarih, not: b.aciklama });
    else kalk.forEach(function (k) { out.push({ tur: 'durumKalkti', durum: k, g: gun }); });
    if (!degisti && a.aciklama !== b.aciklama) out.push({ tur: 'not', g: gun, eski: a.aciklama, yeni: b.aciklama });
    DT.GC_TARIH.forEach(function (z) {
      var f = z[0];
      if (a[f] === b[f] || (f === 'durTarih' && degisti)) return;   // durma tarihi durumla birlikte yazıldı
      out.push({ tur: 'tarih', alan: f, eski: a[f], yeni: b[f], g: gun });
    });
    DT.GC_BILGI.forEach(function (z) { var f = z[0]; if (a[f] !== b[f]) out.push({ tur: 'bilgi', alan: f, eski: a[f], yeni: b[f], g: gun }); });
    return out;
  };
  DT.gecmisEkle = function (d, E, m) {
    if (!d || !E || !E.length) return;
    var L = Array.isArray(d.gecmis) ? d.gecmis : (d.gecmis = []);
    m = m || {};
    E.forEach(function (e) { L.push(Object.assign({ z: m.z != null ? m.z : Date.now(), k: m.k || '', c: m.c || '', kay: m.kay || '' }, e)); });
    if (L.length > DT.GC_SINIR) L.splice(0, L.length - DT.GC_SINIR);
  };
  // satırın kimliği (aynı satır iki kez eklenmesin: değişiklik kaydından aktarım, yedekler)
  DT.gecmisAnahtar = function (e) { return [e.z, e.tur, e.alan || e.durum || ''].join('|'); };

  function gcZaman(z) {
    var t = new Date(z);
    return isNaN(t) ? '' : pad(t.getDate()) + '.' + pad(t.getMonth() + 1) + '.' + t.getFullYear() + ' ' + pad(t.getHours()) + ':' + pad(t.getMinutes());
  }
  DT.gecmisZaman = gcZaman;
  function gcDeger(f, v) {
    if (v == null || v === '') return '(boş)';
    if (f === 'asiManual' && v === 'YOK') return 'aşı yok';
    return typeof v === 'number' ? DT.fmt(v) : String(v);
  }
  DT.gecmisDeger = gcDeger;
  var gcRenk = function (k) { var r = '#A3262A'; DT.DURMA.forEach(function (z) { if (z[0] === k) r = z[2]; }); return r; };
  // durum notundan kaynak ve süre: “hasta kaynaklı · 3 ay”
  function gcDurumAyr(not) {
    var x = Object.assign({ d: { aciklama: S(not) } }, DT.durmaBayrak(S(not))), k = DT.durmaKaynak(x), sr = DT.durmaSure(x), o = [];
    DT.DURMA_KAYNAK.forEach(function (z) { if (k && z[0] === k) o.push(z[1].toLocaleLowerCase('tr')); });
    if (sr.kalici) o.push('kalıcı'); else if (sr.ay != null) o.push(String(sr.ay).replace('.', ',') + ' ay');
    return o;
  }
  // kayıtlı geçmiş satırından gösterilecek olay
  DT.gecmisOlay = function (e, sn, id) {
    var ad = {}, o = { id: id, sure: sn, g: e.g != null ? e.g : null, z: e.z, kat: 'duzen', tur: e.tur, baslik: '', ayr: [], kayitli: true,
      kim: [e.k, gcZaman(e.z), e.kay].filter(Boolean).join(' · ') };
    DT.GC_TARIH.concat(DT.GC_BILGI).forEach(function (z) { ad[z[0]] = z[1]; });
    if (e.tur === 'kayit') o.baslik = /excel/i.test(S(e.kay)) ? 'Excel’den alındı' : 'Kayıt açıldı';
    else if (e.tur === 'durum') {
      o.kat = 'durum'; o.durum = e.durum; o.renk = gcRenk(e.durum); o.baslik = DT.DURMA_AD[e.durum] || 'Süreç durdu';
      o.ayr = [gcDurumAyr(e.not).join(' · '), xtrim(e.not)].filter(Boolean);
    } else if (e.tur === 'devam') {
      o.kat = 'durum'; o.renk = '#1E6B3A'; o.baslik = 'Süreç yeniden başladı';
      o.ayr = ['önceki durum: ' + (e.eski || []).map(function (k) { return DT.DURMA_AD[k] || k; }).join(', ') + (e.durTarih != null ? ' (durma ' + DT.fmt(e.durTarih) + ')' : '')];
      if (xtrim(e.not)) o.ayr.push('açıklama: ' + xtrim(e.not));
    } else if (e.tur === 'durumKalkti') { o.kat = 'durum'; o.renk = '#66727F'; o.baslik = (DT.DURMA_AD[e.durum] || e.durum) + ' kaldırıldı'; }
    else if (e.tur === 'not') { o.baslik = 'Açıklama değişti'; o.ayr = [xtrim(e.yeni) || '(boş)']; }
    else if (e.tur === 'tarih') {
      o.baslik = (ad[e.alan] || e.alan) + ' tarihi ' + (e.eski == null ? 'girildi' : e.yeni == null ? 'silindi' : 'değişti');
      o.ayr = [e.eski == null ? gcDeger(e.alan, e.yeni) : gcDeger(e.alan, e.eski) + ' → ' + gcDeger(e.alan, e.yeni)];
    } else if (e.tur === 'bilgi') {
      o.baslik = (ad[e.alan] || e.alan) + (e.eski === '' ? ' girildi' : e.yeni === '' ? ' silindi' : ' değişti');
      o.ayr = [e.eski === '' ? gcDeger(e.alan, e.yeni) : gcDeger(e.alan, e.eski) + ' → ' + gcDeger(e.alan, e.yeni)];
    } else o.baslik = S(e.tur);
    return o;
  };
  // Eşleşme tablosu kayıtlarından olaylar: talep (oran, hasta türü ve yaşı, KBM; sonuç ve nedeni, personel, not), devir, randevu, konfirmasyon
  // numunesi, ikinci numune, DTL teslimi, red (tarihi yazılmışsa).
  // E: [{ r: eşleşme kaydı, sure: bağlı olduğu süreç no (0: bağlı değil) }], id: kartın kaydı
  /** Bölge kan merkezinin adı ekranda, raporda ve Excel’de KHBM ile yazılır (“Ege KHBM”, “Devreden KHBM”). Kayıtta saklanan değer kaynak
   *  tablolardaki gibi GVM’lidir ve değişmez: eski kayıtlar, bölge paketleri, bildirimler ve veri kaynağı aynı değerle eşleşmeye devam eder. */
  DT.khbm = function (v) { return S(v).replace(/(^|[^A-Za-zÇĞİÖŞÜçğıöşü])GVM(?![A-Za-zÇĞİÖŞÜçğıöşü])/g, '$1KHBM'); };
  /** okunan değer: “Ege KHBM” → kayıtta saklanan yazılışı “Ege GVM” */
  DT.gvm = function (v) { return S(v).replace(/(^|\s)KHBM(?=\s*$)/i, '$1GVM'); };
  var esBosMu = function (v) { var s = fold(xtrim(v)); return !s || s === 'seçiniz' || s === 'seciniz'; };
  DT.esOlaylar = function (E) {
    var L = [];
    (E || []).forEach(function (o) {
      var r = o.r, v = function (k) { return esBosMu(r[k]) ? '' : root.ES && k === 'durum' ? root.ES.sonucAd(r[k]) : root.ES && k === 'neden' ? root.ES.nedenAd(r[k]) : xtrim(r[k]); }, n = L.length;
      var ek = function (g, tur, baslik, ayr) { L.push({ id: o.id || '', es: r.id, sure: o.sure || 0, g: typeof g === 'number' ? g : null, kat: 'eslesme', tur: tur, baslik: baslik, ayr: ayr.filter(Boolean), esDurum: v('durum') }); };
      var bilgi = [v('oran') ? v('oran').replace('\\', '/') + ' eşleşme' : '', v('tur'), v('yas'), v('kbm') || DT.khbm(v('gvm')), v('alim') ? 'alım: ' + v('alim') : ''].filter(Boolean).join(' · ');
      var alindi = fold(v('nDurum')) === fold('Alındı');
      var red = root.ES ? root.ES.redYazi(r) : '', redT = typeof r.redT === 'number' ? r.redT : null;
      var sonuc = [v('durum') ? 'sonuç: ' + v('durum') : '', v('neden') ? 'neden: ' + v('neden') : '', red && redT == null ? red.toLocaleLowerCase('tr') : ''].filter(Boolean).join(' · ');
      if (typeof r.talep === 'number') ek(r.talep, 'esTalep', 'Eşleşme talebi', [bilgi, sonuc, v('pers') ? 'personel: ' + v('pers') : '', v('not')]);
      var dv = fold(xtrim(r.devir));
      if (dv === fold('Devreden GVM')) ek(r.devirT, 'esDevir', 'Devirle geldi', [DT.khbm(v('devreden'))]);
      else if (dv === fold('Devir Yapılan GVM')) ek(r.devirT, 'esDevir', 'Başka merkeze devredildi', [DT.khbm(v('devirYapilan'))]);
      if (typeof r.randevuT === 'number') ek(r.randevuT, 'esRandevu', 'Donör randevusu alındı', []);
      if (typeof r.numune === 'number') ek(r.numune, 'esNumune', 'Konfirmasyon numunesi' + (v('nDurum') ? ': ' + v('nDurum').toLocaleLowerCase('tr') : ''),
        [alindi && typeof r.talep === 'number' && r.numune >= r.talep ? 'talepten ' + (r.numune - r.talep) + ' gün sonra' : '']);
      if (typeof r.num2T === 'number') ek(r.num2T, 'esNumune2', 'İkinci numune', [v('num2')]);
      if (typeof r.dtlT === 'number') ek(r.dtlT, 'esDtl', 'DTL’ye teslim edildi', []);
      if (redT != null && red) ek(redT, 'esRed', red, [v('neden') ? 'neden: ' + v('neden') : '', v('redAc')]);
      if (L.length === n) ek(null, 'esTalep', 'Eşleşme kaydı', [bilgi, sonuc, v('not')]);   // hiç tarihi olmayan kayıt da görünsün
    });
    return L;
  };
  /** Donör Kartı geçmişi: kişinin bütün süreçleri (X: türetilmiş kayıtlar, ilk süreçten sona), eskiden yeniye; tarihi bilinmeyenler en başta.
   *  o: { es: x → eşleşme kaydı, esYuklu, esler: kişinin bütün eşleşme kayıtları [{ r, sure }] (verilirse süreçteki eşleşme adımları yerine),
   *       ek: [olay] (harcama, yemek kartı: uygulama ekler) } */
  DT.gecmisListe = function (state, X, today, o) {
    o = o || {};
    var L = [], IT = state.isTakip || {}, sonHk = {};
    X.forEach(function (x, i) { var k = fold(xtrim(x.d.hk)); if (k) sonHk[k] = i; });   // ek konsültasyon / ek görev: o hasta kodlu son süreç
    X.forEach(function (x, i) {
      var d = x.d, sn = i + 1, yazili = {}, son = null;
      (d.gecmis || []).forEach(function (e) {
        if (e.tur === 'durum') yazili[e.durum] = 1;
        L.push(DT.gecmisOlay(e, sn, d.id));
      });
      var sr = DT.surec(state, x, today, o.es ? o.es(x) : null, { esYuklu: o.esYuklu });
      sr.adimlar.forEach(function (a) {
        if (a.durum === 'durma' || a.tarih == null || a.tarih > today || ['tamam', 'bugun', 'suruyor', 'bilgi'].indexOf(a.durum) < 0) return;
        if (o.esler && a.a === 'es') return;   // eşleşme olayları kişinin bütün eşleşme kayıtlarından ayrıca gelir
        var ayr = [];
        if (a.bit != null && a.bit !== a.tarih) ayr.push(DT.fmt(a.tarih) + ' – ' + DT.fmt(a.bit));
        if (a.not) ayr.push(a.not);
        L.push({ id: d.id, sure: sn, g: a.tarih, kat: 'adim', tur: a.a, baslik: a.ad, ayr: ayr, durum: a.durum });
        if (son == null || a.tarih > son) son = a.tarih;
      });
      // şimdiki durum geçmişe yazılmamışsa (uygulamadan önceki kayıtlar): durma tarihiyle, yoksa son yapılan adımın hemen ardından
      if (x.stopped) {
        var k = DT.durmaDurum(x);
        if (!yazili[k]) {
          var ayr2 = [gcDurumAyr(d.aciklama).join(' · '), xtrim(d.aciklama)].filter(Boolean);
          var ev = { id: d.id, sure: sn, g: d.durTarih != null ? d.durTarih : null, kat: 'durum', tur: 'durum', durum: k, renk: gcRenk(k), baslik: DT.DURMA_AD[k] || 'Süreç durdu', ayr: ayr2 };
          if (d.durTarih == null) { ev.tarihYok = true; ev.sira = son != null ? son + 0.5 : null; ev.ayr.unshift('durma tarihi kayıtlı değil' + (son != null ? ' · ' + DT.fmt(son) + ' sonrası' : '')); }
          L.push(ev);
        }
      }
      // gün içi işaretleri: gün başına bir satır
      var gun = {};
      Object.keys(IT).forEach(function (key) {
        if (key.indexOf(d.id + '|') !== 0) return;
        var p = key.split('|'), slot = +p[1], g = +p[2], r = IT[key] || {};
        ['a', 'b'].forEach(function (ad) {
          if (r[ad] == null) return;
          (gun[g] = gun[g] || []).push({ dk: r[ad], ad: DT.giAdimAd(x, slot, ad) + ' ' + DT.dkSaat(r[ad]) });
        });
      });
      Object.keys(gun).forEach(function (g) {
        var a = gun[g].sort(function (p, q) { return p.dk - q.dk; });
        L.push({ id: d.id, sure: sn, g: +g, dk: a[0].dk, kat: 'gunici', tur: 'gunici', baslik: 'Gün içi takip', ayr: [a.map(function (q) { return q.ad; }).join(' · ')] });
      });
      // ek konsültasyon ve ek görev (hasta kodundan)
      var hk = fold(xtrim(d.hk));
      if (hk && sonHk[hk] === i) {
        (state.ekKons || []).forEach(function (e) {
          if (fold(xtrim(e.hastaKodu)) !== hk) return;
          L.push({ id: d.id, sure: sn, g: e.tarih != null ? e.tarih : null, kat: 'adim', tur: 'ekkons', baslik: 'Ek konsültasyon', ayr: [S(e.bolum), S(e.personel)].filter(function (v) { return xtrim(v); }) });
        });
        (state.ekGorevler || []).forEach(function (e) {
          if (fold(xtrim(e.hastaKodu)) !== hk) return;
          L.push({ id: d.id, sure: sn, g: e.tarih != null ? e.tarih : null, kat: 'adim', tur: 'ekgorev', baslik: 'Ek görev', ayr: [S(e.islem), S(e.personel)].filter(function (v) { return xtrim(v); }) });
        });
      }
    });
    DT.esOlaylar(o.esler).forEach(function (e) { L.push(e); });
    (o.ek || []).forEach(function (e) { L.push(e); });
    var sk = function (e) { return e.g != null ? e.g : e.sira != null ? e.sira : -1e9; };
    return L.sort(function (p, q) {
      return sk(p) - sk(q) || (p.dk != null ? p.dk : -1) - (q.dk != null ? q.dk : -1) || (p.z || 0) - (q.z || 0) || p.sure - q.sure;
    });
  };


  /* ---------------- Gün içi takip (MİHMANDARLIK) ----------------
   * Yönetici gün içinde yapılan işleri işaretler: state.isTakip['donörId|slot|tarih'] = { a: dk, b: dk, p: dk }
   * dk: işin gününün 00:00'ından geçen dakika (gece yarısından sonrası 1440 ve üstü).
   * Aşı: a = yapıldı (sabah-akşam hastanelerinde sabah ve akşam ayrı; toplama günü sabahı da aşı) · Sağlık kontrolü ve toplama:
   * a = başladı, b = bitti · Ürün taşıma: a = ürün alındı, b = teslim edildi. Yurt dışı ürününü personel taşımadığı için listede yok.
   * Planlanan saat: Saatler (state.settings.gi) ya da donöre özel (state.giPlan[donörId] = { s, a, t, sk }).
   * p: aşı ve sağlık kontrolü işaretlendiği andaki planlanan saat; Saatler sonradan değişse de geçmiş doğru kalır.
   */
  DT.GI_TUR = {
    top: { ad: 'Toplama', adim: [['a', 'Başladı'], ['b', 'Bitti']] },
    tas: { ad: 'Ürün taşıma', adim: [['a', 'Ürün alındı'], ['b', 'Teslim edildi']] },
    asi: { ad: 'Aşı', adim: [['a', 'Yapıldı']] },
    sk: { ad: 'Sağlık kontrolü', adim: [['a', 'Başladı'], ['b', 'Bitti']] }
  };
  DT.GI_SIRA = ['top', 'tas', 'asi', 'sk'];
  DT.GI_GUN = 7;        // taşıma uyarılarında geriye bakılan gün sayısı
  DT.GI_AKTIF = 14;     // “otomatik” uyarı: bu telefonda son 14 günde işaret yapıldıysa
  DT.GI_TOPASI = 13;    // toplama günü aşısı: yalnız gün içi takipte (programa yazılmaz)
  // Saatler (dakika): aşı sabah ya da günde tek doz s, akşam a, toplama günü t, sağlık kontrolü sk;
  // pay: zamanında sayılan sapma (dk), once: “yaklaşıyor” uyarısı kaç dk önce (0: yok)
  DT.GI_AYAR = { s: 480, a: 1200, t: 420, sk: 540, pay: 30, once: 30 };
  DT.giAyar = function (state) {
    var g = (state.settings && state.settings.gi) || {}, o = {};
    Object.keys(DT.GI_AYAR).forEach(function (k) { var v = g[k]; o[k] = v != null && v !== '' && !isNaN(v) ? +v : DT.GI_AYAR[k]; });
    o.bildirim = g.bildirim === true;
    o.uyari = g.uyari === true || g.uyari === false ? g.uyari : null;   // null: otomatik
    return o;
  };
  DT.giAlan = function (slot) { return slot === 1 ? 'sk' : slot === DT.GI_TOPASI ? 't' : slot >= 9 && slot <= 12 ? 'a' : slot >= 2 && slot <= 5 ? 's' : null; };
  DT.giPlanDk = function (state, id, slot) {
    var al = DT.giAlan(slot); if (!al) return null;
    var p = state.giPlan && state.giPlan[id];
    return p && p[al] != null ? p[al] : DT.giAyar(state)[al];
  };
  DT.giKey = function (id, slot, date) { return id + '|' + slot + '|' + date; };
  DT.simdiDk = function () { if (root.__NOW_DK != null) return root.__NOW_DK; var n = new Date(); return n.getHours() * 60 + n.getMinutes(); };
  DT.dkSaat = function (dk) { var m = ((Math.round(dk) % 1440) + 1440) % 1440; return pad(Math.floor(m / 60)) + ':' + pad(m % 60); };
  DT.saatDk = function (str) {
    var m = /^(\d{1,2})[:.](\d{2})/.exec(xtrim(str));
    return !m || +m[1] > 23 || +m[2] > 59 ? null : +m[1] * 60 + +m[2];
  };
  DT.sureYazi = function (dk) {
    dk = Math.max(0, Math.round(dk || 0));
    if (dk < 60) return dk + ' dk';
    var g = Math.floor(dk / 1440), s = Math.floor(dk % 1440 / 60), m = dk % 60;
    if (g) return g + ' gün' + (s ? ' ' + s + ' sa' : '');
    return s + ' sa' + (m ? ' ' + m + ' dk' : '');
  };
  // planlanan saate göre: “zamanında”, “12 dk geç”, “40 dk erken”
  DT.farkYazi = function (f, pay) {
    if (f == null) return '';
    return Math.abs(f) <= (pay == null ? DT.GI_AYAR.pay : pay) ? 'zamanında' : f > 0 ? DT.sureYazi(f) + ' geç' : DT.sureYazi(-f) + ' erken';
  };
  DT.giDozAd = function (x, slot) { return slot === DT.GI_TOPASI ? 'Toplama günü' : slot >= 9 ? 'Akşam' : x && x.sabahAksam ? 'Sabah' : 'Tek doz'; };
  // İşaretin adı: “Toplama başladı”, “Akşam aşı yapıldı”, “Ürün alındı”
  DT.giAdimAd = function (x, slot, adim) {
    var tur = DT.taskKind(slot);
    if (tur === 'asi') return (slot === DT.GI_TOPASI ? 'Toplama günü aşı' : slot >= 9 ? 'Akşam aşı' : x && x.sabahAksam ? 'Sabah aşı' : 'Aşı') + ' yapıldı' + (DT.asiDisMi(x, slot) ? ' (şehir dışı)' : '');
    if (tur === 'tas') return adim === 'b' ? 'Teslim edildi' : 'Ürün alındı';
    return DT.GI_TUR[tur].ad + ' ' + (adim === 'b' ? 'bitti' : 'başladı');
  };
  var buyuk = function (s) { return s.charAt(0).toLocaleUpperCase('tr') + s.slice(1); };
  // Bir günün görevlerinden takip satırları; simdi = { gun: bugün, dk: şimdiki dakika }
  function giSatirlar(state, D, tasks, date, simdi) {
    var IT = state.isTakip || {}, AY = DT.giAyar(state), items = [], topBitis = {};
    var now = (simdi.gun - date) * 1440 + simdi.dk, gecmis = date < simdi.gun, gelecek = date > simdi.gun;
    var yeni = function (tur, t, x) { var it = { tur: tur, t: t, x: x, date: date, btn: [], gecmis: gecmis, gelecek: gelecek }; items.push(it); return it; };
    var ekle = function (it, slot, adim, etiket, pers) {
      var key = DT.giKey(it.x.d.id, slot, date), r = IT[key] || {}, al = adim === 'a' ? DT.giAlan(slot) : null;
      var b = { key: key, slot: slot, adim: adim, etiket: etiket, pers: xtrim(pers), dk: r[adim] != null ? r[adim] : null };
      if (al && DT.asiDisMi(it.x, slot)) {
        // şehir dışındaki doz: saati bilinmez, uyarı ve bildirim yok; “yapıldı” teyit işaretidir
        b.alan = al; b.dis = true; b.plan = null;
        b.pd = b.dk != null ? 'yapildi' : gecmis ? 'eksik' : 'plan';
      } else if (al) {
        b.alan = al;
        b.plan = b.dk != null && r.p != null ? r.p : DT.giPlanDk(state, it.x.d.id, slot);
        if (b.dk != null) { b.pd = 'yapildi'; b.fark = b.dk - b.plan; }
        else if (gecmis) b.pd = 'eksik';
        else if (gelecek) b.pd = 'plan';
        else { b.gecen = now - b.plan; b.pd = b.gecen >= AY.pay ? 'gecikti' : b.gecen >= 0 ? 'saat' : -b.gecen <= AY.once ? 'yaklasti' : 'plan'; }
      }
      it.btn.push(b);
    };
    tasks.forEach(function (t) {
      if (t.date !== date || t.slot === 8 || t.slot >= 9 || (t.slot === 7 && t.yd)) return;
      var x = D[t.i];
      if (t.kind === 'top' && x.asi != null && !x.kem && x.asi <= date) {
        // toplama günü sabahı aşı (aşı alan donörde)
        ekle(yeni('asi', { i: t.i, slot: DT.GI_TOPASI, date: date, kind: 'asi', key: t.key, gun: date - x.asi + 1, topGunu: true }, x), DT.GI_TOPASI, 'a', 'Yapıldı', x.pers[13] != null ? x.pers[13] : x.pers[6]);
      }
      var it = yeni(t.kind, t, x);
      if (t.kind === 'asi') {
        if (x.sabahAksam) { ekle(it, t.slot, 'a', 'Sabah', x.pers[t.slot]); ekle(it, t.slot + 7, 'a', 'Akşam', x.pers[t.slot + 7]); }
        else ekle(it, t.slot, 'a', 'Yapıldı', x.pers[t.slot]);
      } else DT.GI_TUR[t.kind].adim.forEach(function (a) { ekle(it, t.slot, a[0], a[1], x.pers[t.slot]); });
      if (t.kind === 'top' && it.btn[1].dk != null) topBitis[t.i] = it.btn[1].dk;
    });
    items.forEach(function (it) {
      var b = it.btn, A = b[0].dk, B = it.tur !== 'asi' && b.length > 1 ? b[1].dk : null, iki = it.tur === 'asi' && b.length > 1, d, sev = null, um = '';
      var pp = [];
      b.forEach(function (z) { if (z.pers && pp.indexOf(z.pers) < 0) pp.push(z.pers); });
      it.pers = pp.join(' / ');
      var isAd = function (z) { return it.tur === 'sk' ? 'Sağlık kontrolü' : iki ? z.etiket + ' aşı' : it.t.topGunu ? 'Toplama günü aşı' : 'Aşı'; };
      var on = function (z) { return iki ? z.etiket + ' ' : ''; };
      if (it.tur === 'asi' || (it.tur === 'sk' && A == null && B == null)) {
        // açık dozlar: saatli olanlar ve şehir dışındakiler (saatsiz, uyarısız)
        var acik = b.filter(function (z) { return (z.plan != null || z.dis) && z.dk == null; });
        var ilk = function (pd) { return acik.filter(function (z) { return z.pd === pd; })[0]; };
        var gk = ilk('gecikti'), sa = ilk('saat'), yk = ilk('yaklasti');
        var tumDis = b.every(function (z) { return z.dis; }), disAcik = acik.filter(function (z) { return z.dis; }), saatli = acik.filter(function (z) { return !z.dis; });
        if (gk) { d = ['gecikti', buyuk(on(gk) + 'gecikti · ' + DT.sureYazi(gk.gecen)), 'p-red']; sev = 2; um = isAd(gk) + ' ' + DT.dkSaat(gk.plan) + ' · ' + DT.sureYazi(gk.gecen) + ' gecikti'; }
        else if (sa) { d = ['saat', buyuk(on(sa) + 'saati geldi · ' + DT.sureYazi(sa.gecen)), 'p-or']; sev = 1; um = isAd(sa) + ' ' + DT.dkSaat(sa.plan) + ' · saati geldi'; }
        else if (it.tur === 'asi' && !acik.length) {
          var gec = b.filter(function (z) { return z.fark > AY.pay; }).length;
          d = ['tamam', iki ? 'Sabah ve akşam yapıldı' + (gec ? ' · gecikmeli' : '') + (tumDis ? ' · şehir dışı' : '') : 'Yapıldı · ' + (b[0].dis ? 'şehir dışı' : DT.farkYazi(b[0].fark, AY.pay)), gec ? 'p-asi' : 'p-top'];
        } else if (yk) { d = ['yaklasti', buyuk(on(yk) + DT.sureYazi(-yk.gecen) + ' sonra'), 'p-sk']; sev = 0; um = isAd(yk) + ' ' + DT.dkSaat(yk.plan) + ' · ' + DT.sureYazi(-yk.gecen) + ' sonra'; }
        else if (it.tur === 'asi' && acik.length < b.length) {
          var y0 = b.filter(function (z) { return z.dk != null; })[0], a0 = acik[0];
          d = [gecmis ? 'eksik' : 'kismen', y0.etiket + ' yapıldı · ' + a0.etiket.toLocaleLowerCase('tr') + ' ' + (gecmis ? 'işaretlenmedi' : a0.dis ? 'şehir dışında' : DT.dkSaat(a0.plan)), gecmis ? 'p-or' : 'p-asi'];
        } else if (gecmis) d = ['eksik', 'İşaretlenmedi', 'p-grey'];
        else if (it.tur === 'asi' && !saatli.length) d = ['bekliyor', 'Şehir dışında · teyit bekleniyor', 'p-grey'];
        else d = ['bekliyor', (it.tur === 'sk' ? 'Randevu ' : 'Saat ') + saatli.map(function (z) { return DT.dkSaat(z.plan); }).join(' · ') +
          (disAcik.length ? ' · ' + disAcik.map(function (z) { return z.etiket.toLocaleLowerCase('tr'); }).join(', ') + ' şehir dışında' : ''), 'p-grey'];
      } else if (it.tur === 'tas') {
        var tb = topBitis[it.t.i];
        it.topBitis = tb;
        if (B != null) d = ['tamam', 'Teslim edildi' + (A != null ? ' · yolda ' + DT.sureYazi(B - A) : ''), 'p-top'];
        else if (A != null) d = gecmis ? ['uyari', 'Teslim edildi işaretlenmedi', 'p-red'] : ['yolda', 'Yolda · ' + DT.sureYazi(now - A), 'p-or'];
        else if (tb != null) d = gecmis ? ['uyari', 'Ürün alındı işaretlenmedi', 'p-red'] : ['hazir', 'Ürün alınmadı · ' + DT.sureYazi(now - tb), 'p-or'];
        else d = gecmis ? ['eksik', 'İşaretlenmedi', 'p-grey'] : ['bekliyor', gelecek ? 'Planlandı' : 'Toplama bekleniyor', 'p-grey'];
        sev = d[0] === 'uyari' ? 2 : d[0] === 'yolda' || d[0] === 'hazir' ? 1 : null;
        if (sev) um = d[0] === 'yolda' ? 'Ürün yolda · ' + DT.sureYazi(now - A) : d[0] === 'hazir' ? 'Toplama bitti, ürün alınmadı · ' + DT.sureYazi(now - tb) : d[1];
      } else {
        if (B != null) d = ['tamam', 'Bitti' + (A != null ? ' · ' + DT.sureYazi(B - A) : ''), 'p-top'];
        else if (A != null) d = gecmis ? ['eksik', 'Bitiş işaretlenmedi', 'p-or'] : ['suruyor', 'Sürüyor · ' + DT.sureYazi(now - A), 'p-sk'];
        else d = gecmis ? ['eksik', 'İşaretlenmedi', 'p-grey'] : ['bekliyor', gelecek ? 'Planlandı' : 'Başlamadı', 'p-grey'];
      }
      it.durum = d[0]; it.metin = d[1]; it.cls = d[2]; it.sev = sev; it.uyari = sev != null && sev >= 1;
      if (um) it.uyariMetin = um;
    });
    items.sort(function (p, q) { return DT.GI_SIRA.indexOf(p.tur) - DT.GI_SIRA.indexOf(q.tur) || giIlkPlan(p) - giIlkPlan(q) || p.t.key - q.t.key || (p.t.topGunu ? -1 : 0); });
    return items;
  }
  function giIlkPlan(it) { var m = 99999; it.btn.forEach(function (z) { if (z.plan != null && z.plan < m) m = z.plan; }); return m; }
  DT.gunIci = function (state, D, pool, date, simdi) {
    var items = giSatirlar(state, D, pool.filter(function (t) { return t.date === date; }), date, simdi);
    var O = { toplam: items.length, tamam: 0, uyari: 0, yakin: 0, tur: {} };
    DT.GI_SIRA.forEach(function (k) { O.tur[k] = { n: 0, tamam: 0 }; });
    items.forEach(function (it) {
      O.tur[it.tur].n++;
      if (it.durum === 'tamam') { O.tamam++; O.tur[it.tur].tamam++; }
      if (it.uyari) O.uyari++;
      if (it.sev === 0) O.yakin++;
    });
    return { items: items, ozet: O };
  };
  // Bu telefonda gün içi takip kullanılıyor mu (uyarılar için): Saatler’de açık / kapalı, otomatikse son 14 günde işaret var mı
  DT.giAktif = function (state, simdi) {
    var u = DT.giAyar(state).uyari;
    if (u != null) return u;
    var IT = state.isTakip || {}, sinir = simdi.gun - DT.GI_AKTIF;
    for (var k in IT) if (+k.split('|')[2] >= sinir) return true;
    return false;
  };
  DT.giIlkIsaret = function (state) {
    var m = null;
    Object.keys(state.isTakip || {}).forEach(function (k) { var g = +k.split('|')[2]; if (!isNaN(g) && (m == null || g < m)) m = g; });
    return m;
  };
  // Uyarılar: bugünün aşı ve sağlık kontrolü (saati geldi, gecikti; sev 0: yaklaşıyor) ve
  // açık ürün taşımaları (son DT.GI_GUN gün ve bugün): toplama bitti alınmadı, yolda, teslim işaretlenmedi
  DT.giUyarilar = function (state, D, pool, simdi) {
    var from = simdi.gun - DT.GI_GUN, by = {}, out = [];
    if (!DT.giAktif(state, simdi)) return out;
    pool.forEach(function (t) {
      if (t.date < from || t.date > simdi.gun || (t.date < simdi.gun ? t.slot !== 6 && t.slot !== 7 : t.slot > 7)) return;
      (by[t.date] = by[t.date] || []).push(t);
    });
    Object.keys(by).map(Number).forEach(function (g) {
      giSatirlar(state, D, by[g], g, simdi).forEach(function (it) {
        if (it.sev == null) return;
        if (it.tur === 'tas' ? it.sev >= 1 : g === simdi.gun && (it.tur === 'asi' || it.tur === 'sk')) out.push(it);
      });
    });
    out.sort(function (p, q) { return q.sev - p.sev || q.date - p.date || giIlkPlan(p) - giIlkPlan(q) || p.t.key - q.t.key; });
    return out;
  };
  // İşaret yaz / sil. Saat tutarlı değilse hata metni döner. Aşı ve sağlık kontrolünde planlanan saat (p) saklanır
  // (planYok: şehir dışındaki doz, saati bilinmez).
  DT.giIsaret = function (state, key, adim, dk, planYok) {
    var IT = state.isTakip = state.isTakip || {}, r = Object.assign({}, IT[key]), p = String(key).split('|'), slot = +p[1], tas = DT.taskKind(slot) === 'tas';
    if (dk == null) { delete r[adim]; if (adim === 'a') delete r.p; }
    else {
      if (adim === 'b' && r.a != null && dk < r.a) return tas ? 'Teslim saati alınış saatinden önce olamaz' : 'Bitiş saati başlangıçtan önce olamaz';
      if (adim === 'a' && r.b != null && dk > r.b) return tas ? 'Alınış saati teslim saatinden sonra olamaz' : 'Başlangıç saati bitişten sonra olamaz';
      r[adim] = dk;
      if (planYok) delete r.p;
      else if (adim === 'a' && DT.giAlan(slot) && r.p == null) r.p = DT.giPlanDk(state, p[0], slot);
    }
    if (r.a == null && r.b == null) delete IT[key]; else IT[key] = r;
    return '';
  };
  // Donöre özel saatler: v = { s, a, t, sk } (dakika; null ya da boş: Saatler’deki). Bu alanlardaki işaretlerin planlanan saati de yenilenir.
  // dis: şehir dışındaki dozlar ({ slot: true }); onların işaretinde planlanan saat tutulmaz
  DT.giPlanKaydet = function (state, id, v, dis) {
    var P = state.giPlan = state.giPlan || {}, cur = Object.assign({}, P[id]), IT = state.isTakip || {};
    Object.keys(v).forEach(function (k) { if (v[k] == null || v[k] === '' || isNaN(v[k])) delete cur[k]; else cur[k] = +v[k]; });
    if (Object.keys(cur).length) P[id] = cur; else delete P[id];
    Object.keys(IT).forEach(function (key) {
      var p = key.split('|'), al = DT.giAlan(+p[1]);
      if (p[0] === id && al && v.hasOwnProperty(al) && IT[key].a != null && !(dis && dis[+p[1]])) IT[key] = Object.assign({}, IT[key], { p: DT.giPlanDk(state, id, +p[1]) });
    });
  };

  /* ---- Gün içi takip istatistiği ---- */
  // Dönemin kayıtları: her aşı dozu, sağlık kontrolü, toplama ve ürün taşıma bir kayıt.
  // Bugünün henüz vakti geçmemiş (aşı, sağlık kontrolü) ya da hiç işaretlenmemiş (toplama, taşıma) işleri sayılmaz.
  DT.giKayitlar = function (state, D, pool, from, to, simdi) {
    var by = {}, out = [], AY = DT.giAyar(state);
    to = Math.min(to, simdi.gun);
    pool.forEach(function (t) { if (t.date >= from && t.date <= to && t.slot <= 7) (by[t.date] = by[t.date] || []).push(t); });
    var durum = function (f) { return f == null ? 'İşaretlenmedi' : Math.abs(f) <= AY.pay ? 'Zamanında' : f > 0 ? 'Geç' : 'Erken'; };
    Object.keys(by).map(Number).sort(function (a, b) { return a - b; }).forEach(function (g) {
      giSatirlar(state, D, by[g], g, simdi).forEach(function (it) {
        var x = it.x, d = x.d, bugun = g === simdi.gun;
        var temel = { tarih: g, tur: it.tur, x: x, ad: S(d.ad), hk: S(d.hk), hastane: S(d.hastane) };
        if (it.tur === 'asi') {
          it.btn.forEach(function (b) {
            if (bugun && b.dk == null && b.pd !== 'gecikti') return;
            if (b.dis) { out.push(Object.assign({}, temel, { doz: DT.giDozAd(x, b.slot), gun: it.t.gun, plan: null, a: b.dk, b: null, fark: null, pers: b.pers, dis: true, durum: b.dk != null ? 'Şehir dışında yapıldı' : 'İşaretlenmedi' })); return; }
            out.push(Object.assign({}, temel, { doz: DT.giDozAd(x, b.slot), gun: it.t.gun, plan: b.plan, a: b.dk, b: null, fark: b.dk != null ? b.fark : null, pers: b.pers, durum: durum(b.dk != null ? b.fark : null) }));
          });
          return;
        }
        var A = it.btn[0], B = it.btn[1];
        if (bugun && A.dk == null && B.dk == null && !(it.tur === 'sk' && A.pd === 'gecikti')) return;
        var k = Object.assign({}, temel, { pers: it.pers, a: A.dk, b: B.dk, sure: A.dk != null && B.dk != null ? B.dk - A.dk : null });
        if (it.tur === 'sk') { k.plan = A.plan; k.fark = A.dk != null ? A.fark : null; k.durum = A.dk == null ? (B.dk == null ? 'İşaretlenmedi' : 'Başlangıç işaretlenmedi') : durum(k.fark) + (B.dk == null ? (bugun ? ' · sürüyor' : ' · bitiş yok') : ''); }
        else if (it.tur === 'top') { k.yontem = S(d.yontem); k.durum = k.sure != null ? 'Tamam' : A.dk == null && B.dk == null ? 'İşaretlenmedi' : B.dk == null ? (bugun ? 'Sürüyor' : 'Bitiş işaretlenmedi') : 'Başlangıç işaretlenmedi'; }
        else {
          k.nereye = x.baslik || S(d.bolge); k.sehir = x.sehir || ''; k.ic = DT.sehirIci(x.sehir);
          k.bekleme = A.dk != null && it.topBitis != null ? A.dk - it.topBitis : null;
          k.durum = B.dk != null ? 'Teslim edildi' : A.dk != null ? (bugun ? 'Yolda' : 'Teslim işaretlenmedi') : 'İşaretlenmedi';
        }
        out.push(k);
      });
    });
    return out;
  };
  DT.giIstatistik = function (state, D, pool, from, to, simdi) {
    var AY = DT.giAyar(state), pay = AY.pay, K = DT.giKayitlar(state, D, pool, from, to, simdi);
    var ort = function (a) { return a.length ? a.reduce(function (s, v) { return s + v; }, 0) / a.length : null; };
    var enAz = function (a) { return a.length ? Math.min.apply(null, a) : null; }, enCok = function (a) { return a.length ? Math.max.apply(null, a) : null; };
    var al = function (list, f) { return list.map(f).filter(function (v) { return v != null; }); };
    var grup = function (list, kf, oz) {
      var m = {}, sira = [];
      list.forEach(function (k) { var g = kf(k) || '—'; if (!m[g]) { m[g] = []; sira.push(g); } m[g].push(k); });
      return sira.map(function (g) { return Object.assign({ ad: g }, oz(m[g])); }).sort(function (p, q) { return q.n - p.n || S(p.ad).localeCompare(S(q.ad), 'tr'); });
    };
    var tur = function (t) { return K.filter(function (k) { return k.tur === t; }); };
    var uyum = function (list) {   // aşı ve sağlık kontrolü: planlanan saate uyum
      var f = al(list, function (k) { return k.fark; }), gec = f.filter(function (v) { return v > pay; });
      return { n: list.length, yap: f.length, isaretsiz: list.length - f.length, zam: f.filter(function (v) { return Math.abs(v) <= pay; }).length, gec: gec.length,
        erk: f.filter(function (v) { return v < -pay; }).length, zamOran: f.length ? f.filter(function (v) { return Math.abs(v) <= pay; }).length / f.length : null,
        farkOrt: ort(f), gecOrt: ort(gec), gecMax: enCok(gec) };
    };
    var sure = function (list, f) { var s = al(list, f || function (k) { return k.sure; }); return { sureN: s.length, sureOrt: ort(s), sureMin: enAz(s), sureMax: enCok(s) }; };
    var R = { from: from, to: Math.min(to, simdi.gun), pay: pay, kayitlar: K };
    // şehir dışındaki dozlar saate uyumda sayılmaz (saati bilinmez); ayrıca sayılır
    var asiDis = tur('asi').filter(function (k) { return k.dis; });
    var asi = tur('asi').filter(function (k) { return !k.dis; }), sk = tur('sk'), top = tur('top'), tas = tur('tas');
    R.asiDis = { n: asiDis.length, yap: asiDis.filter(function (k) { return k.a != null; }).length,
      donor: asiDis.reduce(function (m, k) { m[k.x.d.id] = 1; return m; }, {}) };
    R.asiDis.isaretsiz = R.asiDis.n - R.asiDis.yap;
    R.asiDis.donor = Object.keys(R.asiDis.donor).length;
    R.asi = uyum(asi);
    R.asiDoz = ['Sabah', 'Tek doz', 'Akşam', 'Toplama günü'].map(function (dz) { return Object.assign({ ad: dz }, uyum(asi.filter(function (k) { return k.doz === dz; }))); }).filter(function (r) { return r.n; });
    R.asiPers = grup(asi, function (k) { return k.pers || 'Atanmamış'; }, uyum);
    R.asiHast = grup(asi, function (k) { return k.hastane; }, uyum);
    var f = al(asi, function (k) { return k.fark; });
    R.asiDag = [['Erken (' + pay + ' dk’dan çok)', f.filter(function (v) { return v < -pay; }).length, '#2F6FB0'], ['Zamanında (±' + pay + ' dk)', R.asi.zam, '#15803d']];
    if (pay < 60) R.asiDag.push([pay + '–60 dk geç', f.filter(function (v) { return v > pay && v <= 60; }).length, '#D99A2B']);
    R.asiDag.push([(pay < 60 ? '1–2 sa' : pay + ' dk–2 sa') + ' geç', f.filter(function (v) { return v > Math.max(pay, 60) && v <= 120; }).length, '#c2410c'],
      ['2 saatten çok geç', f.filter(function (v) { return v > Math.max(pay, 120); }).length, '#A3262A'], ['İşaretlenmedi', R.asi.isaretsiz, '#8a8f98']);
    R.sk = Object.assign(uyum(sk), sure(sk), { bit: al(sk, function (k) { return k.b; }).length });
    var skOz = function (l) { return Object.assign(uyum(l), sure(l)); };
    R.skHast = grup(sk, function (k) { return k.hastane; }, skOz);
    R.skPers = grup(sk, function (k) { return k.pers || 'Atanmamış'; }, skOz);
    var topOz = function (l) { return Object.assign({ n: l.length, isaretli: l.filter(function (k) { return k.a != null || k.b != null; }).length }, sure(l)); };
    R.top = Object.assign(topOz(top), { basOrt: ort(al(top, function (k) { return k.a; })), bitOrt: ort(al(top, function (k) { return k.b; })) });
    R.topHast = grup(top, function (k) { return k.hastane; }, topOz);
    R.topYon = grup(top, function (k) { return k.yontem; }, topOz);
    var tasOz = function (l) {
      return Object.assign({ n: l.length, alindi: al(l, function (k) { return k.a; }).length, teslim: al(l, function (k) { return k.b; }).length,
        bekOrt: ort(al(l, function (k) { return k.bekleme; })) }, sure(l));
    };
    R.tas = tasOz(tas);
    R.tasIc = tasOz(tas.filter(function (k) { return k.ic; }));
    R.tasDis = tasOz(tas.filter(function (k) { return !k.ic; }));
    R.tasYer = grup(tas, function (k) { return k.nereye; }, tasOz);
    R.tasPers = grup(tas, function (k) { return k.pers || 'Atanmamış'; }, tasOz);
    // donör bazında
    R.donor = grup(K, function (k) { return k.x.d.id; }, function (l) {
      var x = l[0].x, a = l.filter(function (k) { return k.tur === 'asi' && !k.dis; }), u = uyum(a);
      var bir = function (t) { return l.filter(function (k) { return k.tur === t; })[0] || {}; };
      var ad = l.filter(function (k) { return k.tur === 'asi' && k.dis; });
      var o = { x: x, n: l.length, asi: u, sk: bir('sk'), top: bir('top'), tas: bir('tas') };
      if (ad.length) o.asiDis = { n: ad.length, yap: ad.filter(function (k) { return k.a != null; }).length };
      return o;
    }).sort(function (p, q) { return (p.top.tarih || p.x.d.top || 0) - (q.top.tarih || q.x.d.top || 0) || S(p.x.d.ad).localeCompare(S(q.x.d.ad), 'tr'); });
    return R;
  };

  /* ---- Telefona bildirim (Android): işaretlenmemiş aşı ve sağlık kontrolü ----
   * Saatinden “once” dk önce (yaklaşıyor) ve “pay” dk sonra hâlâ işaretlenmemişse (gecikti); aynı saatteki işler tek bildirimde.
   * Liste bugünden başlayarak gunSay günü kapsar; vakti geçmiş bildirim eklenmez. */
  DT.giBildirimPlani = function (state, D, pool, simdi, gunSay) {
    var AY = DT.giAyar(state), son = simdi.gun + (gunSay || 4) - 1, by = {}, out = [];
    pool.forEach(function (t) { if (t.date >= simdi.gun && t.date <= son && t.slot >= 1 && t.slot <= 6) (by[t.date] = by[t.date] || []).push(t); });
    Object.keys(by).map(Number).sort(function (a, b) { return a - b; }).forEach(function (g) {
      var grp = {}, sira = [];
      giSatirlar(state, D, by[g], g, simdi).forEach(function (it) {
        if (it.tur !== 'asi' && it.tur !== 'sk') return;
        if (it.tur === 'sk' && it.btn[1].dk != null) return;
        it.btn.forEach(function (b) {
          if (b.plan == null || b.dk != null) return;
          var k = it.tur + '|' + b.plan;
          if (!grp[k]) { grp[k] = { tur: it.tur, plan: b.plan, list: [] }; sira.push(k); }
          grp[k].list.push(S(it.x.d.ad) + (it.tur === 'asi' ? ' · ' + DT.giDozAd(it.x, b.slot).toLocaleLowerCase('tr') + ' aşı' : '') + (b.pers ? ' (' + b.pers + ')' : ''));
        });
      });
      sira.forEach(function (k) {
        var G = grp[k], saat = DT.dkSaat(G.plan), asi = G.tur === 'asi', liste = G.list.join('\n');
        var ek = function (tip, dk, baslik, metin) {
          if ((g - simdi.gun) * 1440 + dk <= simdi.dk) return;
          out.push({ g: g, dk: dk, plan: G.plan, id: giBildirimId(g + '|' + k + '|' + tip), baslik: baslik, metin: metin });
        };
        if (AY.once > 0) ek('y', G.plan - AY.once, (asi ? 'Aşı saati yaklaşıyor' : 'Sağlık kontrolü yaklaşıyor') + ' · ' + saat, liste);
        ek('g', G.plan + AY.pay, (asi ? 'Aşı “yapıldı” işaretlenmedi' : 'Sağlık kontrolü “başladı” işaretlenmedi') + ' · ' + saat, liste + '\nSaatinden ' + AY.pay + ' dk geçti.');
      });
    });
    return out.sort(function (a, b) { return a.g - b.g || a.dk - b.dk || a.plan - b.plan || a.id - b.id; });
  };
  function giBildirimId(s) { var hs = 0; for (var i = 0; i < s.length; i++) hs = (hs * 31 + s.charCodeAt(i)) % 100000; return 2000 + hs; }

  root.DT = DT;
  if (typeof module !== 'undefined' && module.exports) module.exports = DT;
})(typeof window !== 'undefined' ? window : globalThis);
