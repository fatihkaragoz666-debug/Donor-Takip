/* Donör Takip – EŞLEŞME: Kök hücre eşleşme takibi (YENİ EŞLEŞME TABLOSU OABKM'nin uygulamadaki karşılığı).
 * Kayıtlar (ANA TABLO) IndexedDB'de tutulur; istatistik sayfaları Excel formüllerinin aynısıyla hesaplanır.
 * Excel gibi metin karşılaştırmaları büyük/küçük harf duyarsızdır.
 */
(function (root) {
  'use strict';
  var DT = root.DT, ES = {};
  var S = function (v) { return v == null ? '' : String(v); };

  /* ---------------- listeler (Excel'deki açılır listeler) ---------------- */
  // KBM: merkeze bağlı kan bağış merkezleri; BIZIM: merkezin GVM'si. İkisi de merkez ayarından gelir (ES.merkezAyarla); varsayılan Orta Anadolu BKM.
  ES.KBM = DT.OABKM_KBM.slice();
  ES.KOD = 'OABKM';
  ES.GVM = ['Avrupa GVM', 'Batı Akdeniz GVM', 'Batı Anadolu GVM', 'Batı Karadeniz GVM', 'Doğu Akdeniz GVM', 'Doğu Anadolu GVM', 'Doğu Karadeniz GVM', 'Ege GVM',
    'Güney Anadolu GVM', 'Güney Batı Anadolu GVM', 'Güney Doğu GVM', 'Güney Ege GVM', 'Güney Marmara GVM', 'İç Anadolu GVM', 'Kuzey Marmara GVM', 'Orta Akdeniz GVM',
    'Orta Anadolu GVM', 'Orta Karadeniz GVM'];
  ES.BIZIM = 'Orta Anadolu GVM';
  ES.BOLGE = ES.GVM.filter(function (g) { return g !== ES.BIZIM; });   // devir bölgeleri (bizim bölge hariç)
  /** merkez ayarı: bağlı KBM'ler, GVM, kod (sütun ve başlık adlarında) */
  ES.merkezAyarla = function (m) {
    if (!m) return;
    ES.KBM = (m.kbm || []).slice();
    ES.BIZIM = m.gvm || ES.BIZIM;
    ES.KOD = m.kod || ES.KOD;
    ES.BOLGE = ES.GVM.filter(function (g) { return g !== ES.BIZIM; });
    ES.ALANLAR.forEach(function (a) { if (a[0] === 'kbm') a[1] = ES.bagliAd(); });
  };
  /** bağlı kan bağış merkezleri sütununun adı: “OABKM Bağlıları”, başka bölgede o bölgenin koduyla. Yazı her kullanımda buradan alınır. */
  ES.bagliAd = function () { return ES.KOD + ' Bağlıları'; };
  ES.CINSIYET = ['Erkek', 'Kadın'];
  ES.DEVIR = ['Devir Yok', 'Devreden GVM', 'Devir Yapılan GVM'];
  ES.ALIM = ['Ekip', 'Sabit'];
  ES.YAS = ['Erişkin', 'Pediatrik'];
  ES.TUR = ['TC Vatandaşı', 'Yurt Dışı', 'Sağlık Turizmi'];
  ES.NUMUNE = ['Alındı', 'Alınmadı', 'Beklemede', 'Devir'];
  /* Sonuç ve nedeni (1.0.135, docs/es-neden.md). “Bağışçı Vazgeçti”, “Bağışçı Kaynaklı İptal” ve “Bağışçı Kaynaklı İnaktivasyon” tek başlıktır:
   * Vazgeçme. Kayıtta eskiden yazılmış değer değiştirilmez; ekran, sayı, rapor ve Excel ES.sonucAd / ES.nedenAd ile okur. Listeler Türkçe alfabetik. */
  ES.VAZGECME = 'Vazgeçme'; ES.INAKTIF = 'Sistem İnaktivasyonu';
  ES.DURUM = ['Daha Önce CT Çalışıldı', 'Dış Merkez CT', 'Hasta Ex', 'Nakil', 'Nakil Merkezi Red', 'Reaktif', 'Rezerve', 'Serbest', ES.INAKTIF, ES.VAZGECME];
  ES.DURUM_ESKI = ['Bağışçı Vazgeçti', 'Bağışçı Kaynaklı İptal', 'Bağışçı Kaynaklı İnaktivasyon'];   // Türkiye tablosundaki yazılışlar
  ES.KAMUOYU = 'Kamuoyu Olumsuz Etkileri'; ES.VEFAT = 'Vefat';
  ES.NEDEN_VAZGECME = ['Aile Baskısı', 'Bulunduğu İlden Çıkmak İstememesi', 'Dini Etnik Nedenler', 'Hasta Adına Bağışçı Olmak', 'Hastanın İyileşme Şansının Olmadığını Düşünmesi',
    'Hastayı Tanıma İsteği', 'Hücresel Toplama Yöntemlerini Kabul Etmemesi', 'İğne ve Ağrı Korkusu', 'İşini Kaybetme Endişesi', ES.KAMUOYU, 'Kendini Hazır Hissetmemesi',
    'Maddi Beklenti (Para, Çıkar Beklentisi)', 'Maddi Kayıp Düşüncesi', 'Neden Belirtmeksizin Vazgeçme', 'Sağlığının Bozulma Endişesi', 'Sisteme İlişkin Güvensizlik',
    'Süreç Memnuniyetsizliği', 'Zamanın Uygun Olmaması'];
  /* Red durumu (1.0.130). Vazgeçen, iptal ya da inaktive edilen bağışçı aynı zamanda geçici ya da kalıcı reddedilmiştir: sonuç (durum) ile
   * red durumu ayrı bilgilerdir, ikisi birlikte yazılır (Türkiye tablosundaki “Red Durumu” sütunu). İstatistikte kayıt bir kez sayılır. */
  ES.RED = ['Geçici Red', 'Kalıcı Red'];
  ES.TIBBI = 'Tıbbi Red';
  ES.NEDEN_INAKTIVASYON = ['Askeri Görev Sebebiyle', ES.TIBBI, 'Tutuklu ve Hükümlü Olması', 'Ulaşılamadı', ES.VEFAT, 'Yaş Sınırının Dolması', 'Yurt Dışı Öğrenim ve İş Nedenleri'];
  // listeden çıkan nedenler: yeni kayıtta seçilmez, yazılı olduğu kayıtta ve istatistikte durur
  ES.NEDEN_ESKI = { vaz: ['Kişisel Vazgeçme Nedenleri'], ina: [] };
  // Türkiye tablosundaki ve eski listedeki yazılışlar → listedeki neden
  var NEDEN_ES = { 'Dini - Etnik Nedenler': 2, 'Bir Hasta Adına Bağışta Bulunmak': 3, 'Nakil Yönteminin Kabul Edilmemesi': 6, 'Nakil Yöntemini Kabul Etmemesi': 6, 'Korku (Ağrı, İğne, Anestezi vb)': 7,
    'Kendini İyi / Hazır Hissetmeme': 10, 'Maddi Beklenti': 11, 'Maddi Beklenti (Para Talebi)': 11, 'Zamanının Uygun Olmaması': 17 },
    NEDEN_ES_INA = { 'Tutuklu ve Hükümlüler': 2, 'Yurt Dışı Öğrenim, İş, İkamet': 6 };
  var nAnahtar = function (v) { return DT.fold(S(v)).replace(/[\s.,;:()\/\-–_'’"]+/g, ''); }, N_AD = {}, N_TUR = {}, S_AD = {};
  [['vaz', ES.NEDEN_VAZGECME, NEDEN_ES], ['ina', ES.NEDEN_INAKTIVASYON, NEDEN_ES_INA]].forEach(function (z) {
    z[1].concat(ES.NEDEN_ESKI[z[0]]).forEach(function (a) { N_AD[nAnahtar(a)] = a; N_TUR[a] = z[0]; });
    Object.keys(z[2]).forEach(function (a) { N_AD[nAnahtar(a)] = z[1][z[2][a]]; });
  });
  ES.DURUM.forEach(function (a) { S_AD[nAnahtar(a)] = a; }); ES.DURUM_ESKI.concat(['Vazgeçti']).forEach(function (a) { S_AD[nAnahtar(a)] = ES.VAZGECME; });
  /** sonucun listedeki adı; boşsa '', listede yoksa yazıldığı gibi */
  ES.sonucAd = function (v) { return ES.bos(v) ? '' : S_AD[nAnahtar(v)] || S(v).trim(); };
  ES.nedenAd = function (v) { return ES.bos(v) ? '' : N_AD[nAnahtar(v)] || S(v).replace(/\s+/g, ' ').trim(); };
  ES.nedenTur = function (v) { return N_TUR[ES.nedenAd(v)] || ''; };   // 'vaz' | 'ina' | '' (listede yok)
  ES.NEDEN_TUR_AD = { vaz: ES.VAZGECME, ina: 'İnaktivasyon', '': '' };
  /** kaydın sonucu (1.0.137): sonucun listedeki adı; bağışçı kaynaklı yazılmış ama nedeni Tıbbi Red olan kayıt Sistem İnaktivasyonu’dur (Tıbbi Red onun
   *  nedenidir). Kayıttaki yazı değişmez. Ekranda, sayıda ve raporda kaydın sonucu bununla okunur; yalnız sözcük çevrilecekse ES.sonucAd. r: { durum, neden } */
  ES.sonuc = function (r) { var a = ES.sonucAd(r.durum); return a === ES.VAZGECME && ES.nedenAd(r.neden) === ES.TIBBI ? ES.INAKTIF : a; };
  ES.vazgectiMi = function (r) { return ES.sonuc(r) === ES.VAZGECME; };
  ES.inaktifMi = function (r) { return ES.sonuc(r) === ES.INAKTIF; };
  ES.kamuoyuMu = function (r) { return ES.nedenAd(r.neden) === ES.KAMUOYU; };
  ES.vefatMi = function (r) { return ES.nedenAd(r.neden) === ES.VEFAT; };
  // sonuca göre seçilebilen nedenler (başka sonuçta neden sorulmaz)
  ES.nedenListe = function (durum) { var s = ES.sonucAd(durum); return s === ES.VAZGECME ? ES.NEDEN_VAZGECME : s === ES.INAKTIF ? ES.NEDEN_INAKTIVASYON : []; };
  ES.ORAN = ['10\\10', '9\\10', '8\\8', '7\\8'];
  ES.ALANLAR = [ // [alan, başlık (Excel sütunu)]
    ['unit', 'Bağışçı Unit No'], ['ad', 'Bağışçının Adı-Soyadı'], ['cins', 'Cinsiyet'], ['gvm', 'Bağışta Bulunulan KHBM'], ['kbm', ES.bagliAd()], ['devir', 'Devir Durumu'],
    ['devreden', 'Devreden KHBM'], ['devirYapilan', 'Devir Yapılan KHBM'], ['alim', 'Kök Hücre Alım Yeri'], ['oran', 'Eşleşme Oranı'], ['yas', 'Hasta Yaş'], ['tur', 'Hasta Türü'],
    ['talep', 'Talep Tarihi'], ['devirT', 'Devir Tarihi'], ['numune', 'Konfirmasyon Numunesi Alındı / Alınmadı Tarihi'], ['nDurum', 'Konfirmasyon Numunesi Durum'], ['durum', 'Durum'],
    ['neden', 'Vazgeçme / İnaktivasyon Nedenleri'], ['pers', 'İlgilenen Personel'], ['not', 'Notlar'],
    ['surec', 'Donör Süreci'], ['randevuT', 'Randevu Alındı Tarihi'], ['dtlT', 'DTL Teslim Tarihi'], ['tip', 'Donör Tipi'], ['gorus', 'Görüş'], ['hasta', 'Hasta Kodu'],
    ['numPers', 'Numune Alan Personel'], ['num2', 'İkinci Numune Nedeni'], ['num2T', 'İkinci Numune Tarihi'],
    ['red', 'Red Durumu'], ['redT', 'Red Tarihi'], ['redSure', 'Geçici Red Süresi (Ay)'], ['redAc', 'Red Açıklaması'],
    ['nedenAc', 'Kamuoyu Etkisinin Sebebi']];
  ES.TARIH = { talep: 1, devirT: 1, numune: 1, randevuT: 1, dtlT: 1, num2T: 1, redT: 1 };
  /* Donör süreci, donör tipi ve görüş: uygulamada eklenen alanlar. Excel'de ANA TABLO'nun sonundaki (Notlar'dan sonraki) sütunlardır;
   * eski tabloda bu sütunlar yoktur, o yüzden yalnız başlığıyla bulunur (sütun sırasından tahmin edilmez).
   * Süreç dört adımdır (1.0.80'den beri Numune Alındı da var). Adımların tarihi: Donör Randevu Alındı → randevuT, Numune Alındı →
   * konfirmasyon numunesinin tarihi (numune; durumu “Alındı” iken), DTL Teslim Edildi → dtlT. Numune için ayrı alan yoktur:
   * aynı bilgi iki yerde tutulmaz. Kayıtta adın kendisi saklandığından adım eklenmesi eski kayıtları değiştirmez. */
  ES.SUREC = ['Beklemede', 'Donör Randevu Alındı', 'Numune Alındı', 'DTL Teslim Edildi'];
  ES.TIP = ['Düşük Riskli', 'Orta Riskli', 'Yüksek Riskli'];
  // Hasta Kodu (1.0.85): eşleşmenin yapıldığı hastanın TÜRKÖK kodu; aynı hastaya gelen eşleşmeler bu kodla birlikte gösterilir (aşağıda, mukerrer)
  /* Numune alan personel ve ikinci numune (1.0.115): numPers konfirmasyon numunesini alan kişi (personel listesinden); num2 ikinci numunenin
   * nedeni (ES.NUM2), num2T alındığı gün. İkinci numune konfirmasyon numunesinin tarihini ve süreleri değiştirmez.
   * Kişi bilgileri (r.kb: T.C. no, doğum tarihi, telefon, adres, boy, kilo, ilişkili kişi) js/es-kisi.js’tedir. */
  ES.NUM2 = ['Eksik Numune', 'Lipemik', 'Test Tekrarı', '2. Numune Talebi'];
  ES.EK = ['surec', 'randevuT', 'dtlT', 'tip', 'gorus', 'hasta', 'numPers', 'num2', 'num2T', 'red', 'redT', 'redSure', 'redAc', 'nedenAc'];
  var EK = {}; ES.EK.forEach(function (k) { EK[k] = 1; });
  /* Nakil planlama (TÜRKÖK’teki NAKİL PLANLAMA tablosunun karşılığı). Eşleşme kaydının planları r.nakil dizisinde durur; bir satır:
   * işlemi yapan (aferez merkezi, bakanlık, Kızılay), muayene tarihi ve 1., 2., 3. muayene tarihleri, hücre kaynağı, aferez ili ve 1. aferez ili.
   * İptal edilen satır silinmez, işaretlenir (iptal: true) ve listede pembe görünür. t: giriş zamanı, d: son değişiklik (ms). */
  ES.NP_YAPAN = ['Aferez Merkezi', 'Bakanlık', 'Kızılay'];
  ES.NP_HUCRE = ['Periferik Kök Hücre', 'Kemik İliği'];
  ES.NP_ALANLAR = [['yapan', 'İşlem Yapan'], ['muayene', 'Muayene Tarihi'], ['m1', '1.Muayene Tarihi'], ['m2', '2.Muayene Tarihi'], ['m3', '3.Muayene Tarihi'],
    ['hucre', 'Hücre Kaynağı'], ['il', 'Aferez İli'], ['il1', '1.Aferez İli']];
  ES.NP_TARIH = { muayene: 1, m1: 1, m2: 1, m3: 1 };
  /* Donör izin belgesi (TÜRKÖKİS’teki DONÖR İZİN BELGESİ): plan satırına bağlı, p.izin = { d: donör, r: refakatçi, t: kayıt zamanı }.
   * Alanlar ve sıraları TÜRKÖKİS’teki gibi; refakatçide başta ad soyad vardır. Adres ve telefon izin alınacak yerin bilgisidir. */
  ES.IZIN_D = [['yer', 'İzin Alınacak Yer'], ['makam', 'İzin Alınacak Makam/Kişi'], ['mBas', 'Muayene İzin Başlama Tarihi'], ['mBit', 'Muayene İzin Bitiş Tarihi'],
    ['gBas', 'GCSF ve Ürün Toplama İzin Başlama Tarihi'], ['gBit', 'GCSF ve Ürün Toplama İzin Bitiş Tarihi'], ['adres', 'Adres'], ['tel', 'Telefon']];
  ES.IZIN_R = [['ad', 'Ad Soyad']].concat(ES.IZIN_D);
  ES.IZIN_TARIH = { mBas: 1, mBit: 1, gBas: 1, gBit: 1 };

  // Excel karşılaştırması büyük/küçük harf duyarsızdır: ÇOKEĞERSAY ve "=" büyük harfe çevirerek karşılaştırır
  // ("KADIN" = "Kadın", ama "SİStem" ≠ "Sistem"); KAÇINCI (Veri Kontrolü) küçük harfe çevirerek ("KADIN" ≠ "Kadın").
  // Excel'in hesapladığı değerlerle birebir doğrulandı.
  var up = function (s) { return S(s).toUpperCase(); };
  var low = function (s) { return S(s).toLowerCase(); };
  var eqx = function (a, b) { return up(a) === up(b); };
  ES.eqx = eqx;
  var isNum = function (v) { return typeof v === 'number' && !isNaN(v); };
  ES.bos = function (v) { return S(v).trim() === '' || eqx(S(v).trim(), 'Seçiniz'); };

  /* ---------------- donör süreci ve tipi: yazılan değeri listedeki adına çevirir ----------------
   * "beklemede", "Donör randevu alındı", "numune alındı", "DTL teslim", "yüksek" gibi yazımlar listedeki adla eşlenir; tanınmayan metin olduğu gibi kalır
   * (istatistikte "Girilmemiş" sayılır, Veri Kontrolü'nde görünür). */
  var tani = function (v, list, ip) {
    if (ES.bos(v)) return '';
    var t = S(v).replace(/\s+/g, ' ').trim(), f = DT.fold(t);
    for (var i = 0; i < list.length; i++) if (DT.fold(list[i]) === f) return list[i];
    for (var j = 0; j < ip.length; j++) if (ip[j].test(f)) return list[j];
    return t;
  };
  // “numune DTL’ye teslim edildi” DTL adımıdır: numune ancak ardından DTL / teslim gelmiyorsa Numune Alındı
  ES.surecAd = function (v) { return tani(v, ES.SUREC, [/^bekle/, /randevu/, /numune(?!.*(dtl|teslim))/, /dtl|teslim/]); };
  ES.tipAd = function (v) { return tani(v, ES.TIP, [/^d[uü][sş][uü]k/, /^orta/, /^y[uü]ksek/]); };
  // hasta yaşı: “Pediatri”, “çocuk”, “yetişkin” gibi yazımlar listedeki adla eşlenir. 1.0.81–1.0.129’da listenin yerine bekleme süresi aralıkları
  // geliyordu; o sırada seçilmiş “0,7,0–7 gün” gibi değerler yaş değildir, boş sayılır
  ES.yasAd = function (v) {   // tabloda yaş sayı olarak yazılmışsa: 18 yaşından küçük Pediatrik, değilse Erişkin
    var y = /^(\d{1,3})([.,]\d+)?(\s*ya[sş][ıi]?)?$/i.exec(S(v).trim()); if (y && +y[1] <= 120) return ES.YAS[+y[1] < 18 ? 1 : 0];
    return /^\d+,(\d+|Infinity),/.test(S(v).trim()) ? '' : tani(v, ES.YAS, [/^(eri|yeti)[sş]/, /^pedi|[cç]ocuk/]);
  };
  ES.redAd = function (v) { return tani(v, ES.RED, [/ge[cç]ici/, /kal[iı]c[iı]/]); };
  // kaydın red durumu: kayıtta yazılı olan; yoksa kurulum paketiyle Türkiye tablosundan gelen (r.tr)
  // bağışçının vefatı kalıcı reddir, ayrıca seçilmesi gerekmez
  ES.redDurum = function (r) { return ES.vefatMi(r) ? ES.RED[1] : ES.redAd(r.red) || (r.tr && !eqx(S(r.devir).trim(), 'Devir Yapılan GVM') ? ES.redAd(r.tr.red) : ''); };
  ES.redTur = function (r) { var i = ES.RED.indexOf(ES.redDurum(r)); return i === 0 ? 'gecici' : i === 1 ? 'kalici' : ''; };
  ES.tibbiMi = function (r) { return ES.nedenAd(r.neden) === ES.TIBBI; };
  ES.devamsizMi = function (r) { return ES.vazgectiMi(r) || ES.inaktifMi(r); };
  // red durumu yazılması beklenen kayıt: sonucu vazgeçme ya da sistem inaktivasyonu olan ya da nedeni tıbbi red olan
  ES.redBeklenir = function (r) { return ES.devamsizMi(r) || ES.tibbiMi(r); };
  ES.redSure = function (r) { var v = ES.redAd(r.red) ? r.redSure : ES.bos(r.redSure) && r.tr ? r.tr.gecRed : r.redSure, n = parseInt(S(v), 10); return n > 0 && n <= 600 ? n : null; };
  ES.redTarih = function (r) { return isNum(r.redT) ? r.redT : !ES.redAd(r.red) && r.tr && isNum(r.tr.durumT) ? r.tr.durumT : null; };
  /** geçici reddin bittiği gün: red tarihi + süre (ay); biri yoksa null */
  ES.redBitis = function (r) {
    var t = ES.redTarih(r), n = ES.redSure(r); if (ES.redTur(r) !== 'gecici' || t == null || n == null) return null;
    var p = DT.parts(t), ay = p.m - 1 + n, y = p.y + Math.floor(ay / 12), m = ay % 12 + 1, son = DT.serial(m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1, 1) - 1;
    return Math.min(DT.serial(y, m, 1) + p.d - 1, son);   // 31 Ağustos + 6 ay → ayın son günü
  };
  /** “Tıbbi red: geçici, 6 ay (12.06.2027’de bitiyor)” · red durumu yoksa '' */
  ES.redYazi = function (r, uzun) {
    var d = ES.redDurum(r), n = ES.redSure(r), b = ES.redBitis(r); if (!d) return '';
    return (ES.tibbiMi(r) ? 'Tıbbi · ' : '') + d.toLocaleLowerCase('tr').replace(/^./, function (c) { return ES.tibbiMi(r) ? c : c.toLocaleUpperCase('tr'); }) +
      (n != null && ES.redTur(r) === 'gecici' ? ' · ' + n + ' ay' : '') + (b != null ? ' · bitiş ' + DT.fmt(b) : '') + (uzun && !ES.bos(r.redAc) ? ' · ' + S(r.redAc).trim() : '');
  };
  ES.num2Ad = function (v) { return tani(v, ES.NUM2, [/eksik/, /lipem/, /tekrar/, /numune|talep/]); };
  ES.surecNo = function (r) { return ES.SUREC.indexOf(ES.surecAd(r && r.surec)); };   // 0..3; -1: girilmemiş ya da listede yok
  ES.NUMUNE_ADIM = 2;   // Numune Alındı adımının sırası
  // konfirmasyon numunesinin alındığı gün: durumu “Alındı” ve tarihi olan kayıtta numune tarihi (Alınmadı / Devir tarihi sayılmaz)
  ES.numuneAlT = function (r) { return r && isNum(r.numune) && eqx(S(r.nDurum).trim(), 'Alındı') ? r.numune : null; };
  // süreçteki numune tarihi: süreç Numune Alındı ya da sonrasındaysa konfirmasyon numunesinin alındığı gün
  ES.surecNumT = function (r) { return ES.surecNo(r) >= ES.NUMUNE_ADIM ? ES.numuneAlT(r) : null; };
  // adımın tarihi (1: randevu, 2: numune, 3: DTL teslim); 0 ya da tarihi yoksa null
  ES.adimTarih = function (r, i) { var v = i === 1 ? r.randevuT : i === 2 ? ES.surecNumT(r) : i === 3 ? r.dtlT : null; return isNum(v) ? v : null; };
  ES.tipNo = function (r) { return ES.TIP.indexOf(ES.tipAd(r && r.tip)); };

  /* ---------------- nakil planlama ---------------- */
  ES.npYapanAd = function (v) { return tani(v, ES.NP_YAPAN, [/aferez/, /bakanl/, /kizilay/]); };
  ES.npHucreAd = function (v) { return tani(v, ES.NP_HUCRE, [/periferik|^pkh/, /kemik|ili[gğ]/]); };
  ES.npIl = function (v) { var H = root.HR; return H && H.ilAd ? H.ilAd(v) : S(v).replace(/\s+/g, ' ').trim().toLocaleUpperCase('tr-TR'); };
  var npSira = function (p, i) { return p.t != null ? +p.t : i; };
  // kaydın güncel planı: iptal edilmemiş satırlardan en son girilen
  ES.npSon = function (r) {
    var L = r && r.nakil || [], son = null, sk = -Infinity;
    L.forEach(function (p, i) { if (p.iptal) return; var k = npSira(p, i); if (k >= sk) { sk = k; son = p; } });
    return son;
  };
  // yeni satır: güncel plandaki tarihler, hücre kaynağı ve iller; işlemi yapan Kızılay
  ES.npYeni = function (r) {
    var s = ES.npSon(r), p = { id: DT.uid(), yapan: 'Kızılay', muayene: null, m1: null, m2: null, m3: null, hucre: ES.NP_HUCRE[0], il: '', il1: '', iptal: false, not: '' };
    if (s) ['muayene', 'm1', 'm2', 'm3', 'hucre', 'il', 'il1'].forEach(function (k) { p[k] = s[k] == null ? p[k] : s[k]; });
    return p;
  };
  // gösterim sırası: muayene tarihi yeniden eskiye (tarihsiz sonda), aynı günde son girilen üstte
  ES.npSirala = function (L) {
    return L.map(function (z, i) { return [z, i]; }).sort(function (a, b) {
      var pa = a[0].p || a[0], pb = b[0].p || b[0], ma = isNum(pa.muayene) ? pa.muayene : null, mb = isNum(pb.muayene) ? pb.muayene : null;
      return (ma == null) - (mb == null) || (mb || 0) - (ma || 0) || npSira(pb, b[1]) - npSira(pa, a[1]);
    }).map(function (z) { return z[0]; });
  };
  // bütün kayıtların planları: [{ r, p }]
  ES.npHepsi = function (data) {
    var out = [];
    ((data && data.kayitlar) || []).forEach(function (r) { (r.nakil || []).forEach(function (p) { out.push({ r: r, p: p }); }); });
    return out;
  };
  /* ---------------- izin belgesi ---------------- */
  var izDolu = function (o, alanlar) { return !!o && alanlar.some(function (a) { return ES.IZIN_TARIH[a[0]] ? isNum(o[a[0]]) : S(o[a[0]]).trim() !== ''; }); };
  ES.izinDolu = function (iz) { return !!iz && (izDolu(iz.d, ES.IZIN_D) || izDolu(iz.r, ES.IZIN_R)); };
  ES.izinRefakatci = function (iz) { return !!iz && izDolu(iz.r, ES.IZIN_R); };
  // gün sayısı (iki gün dahil); biri yoksa öteki
  ES.izinGun = function (bas, bit) { if (!isNum(bas) && !isNum(bit)) return null; var a = isNum(bas) ? bas : bit, b = isNum(bit) ? bit : bas; return b >= a ? b - a + 1 : null; };
  // kayıttaki son izin belgesi (yeni belge yer, makam, adres, telefon ve refakatçi bilgileriyle bundan doldurulur); haric: o anki satır
  ES.izinSon = function (r, haric) {
    var son = null, sk = -Infinity;
    (r && r.nakil || []).forEach(function (p, i) { if (p === haric || !ES.izinDolu(p.izin)) return; var k = p.izin.t != null ? +p.izin.t : i; if (k >= sk) { sk = k; son = p.izin; } });
    return son;
  };
  ES.izinDenetle = function (iz) {
    var o = [], ad = { d: 'Donör', r: 'Refakatçi' };
    ['d', 'r'].forEach(function (k) {
      var x = iz && iz[k]; if (!x) return;
      [['mBas', 'mBit', 'muayene izni'], ['gBas', 'gBit', 'GCSF ve ürün toplama izni']].forEach(function (c) {
        if (isNum(x[c[0]]) && isNum(x[c[1]]) && x[c[1]] < x[c[0]]) o.push(ad[k] + ': ' + c[2] + ' bitişi başlamadan önce');
        [c[0], c[1]].forEach(function (t) { if (isNum(x[t]) && (DT.year(x[t]) < 2000 || DT.year(x[t]) > 2100)) o.push(ad[k] + ': tarih geçersiz (' + DT.fmt(x[t]) + ')'); });
      });
    });
    return o;
  };

  // kaydedilmeden önce: eksik ya da tutarsız alanlar
  ES.npDenetle = function (p) {
    var o = [];
    if (ES.bos(p.yapan)) o.push('İşlem yapanı seçin');
    if (!['muayene', 'm1', 'm2', 'm3'].some(function (k) { return isNum(p[k]); })) o.push('En az bir muayene tarihi girin');
    ['muayene', 'm1', 'm2', 'm3'].forEach(function (k) { if (isNum(p[k]) && (DT.year(p[k]) < 2000 || DT.year(p[k]) > 2100)) o.push('Tarih geçersiz: ' + DT.fmt(p[k])); });
    return o;
  };

  /* ---------------- veri ---------------- */
  ES.yeni = function () {
    var r = { id: DT.uid() };
    ES.ALANLAR.forEach(function (a) { r[a[0]] = ES.TARIH[a[0]] ? null : ''; });
    return r;
  };
  ES.yillar = function (data, today) {
    var bas = +data.bas || 2015, son = DT.year(today), out = [];
    for (var y = bas; y <= son && out.length < 40; y++) out.push(y);
    return out;
  };

  /* ---------------- Excel'den içe aktarma (ANA TABLO) ---------------- */
  ES.importWorkbook = function (buf) {
    var X = root.XLSXIO, wb0;
    return X.openWorkbook(buf).then(function (wb) {
      wb0 = wb;
      if (wb.sheetNames.indexOf('ANA TABLO') < 0) throw new Error("Bu dosyada 'ANA TABLO' sayfası yok.");
      return Promise.all([wb.sheet('ANA TABLO', { maxCol: 40 }), wb.sheetNames.indexOf('ANA SAYFA') >= 0 ? wb.sheet('ANA SAYFA', { minRow: 18, maxRow: 18, minCol: 8, maxCol: 8 }) : null,
        wb.sheetNames.indexOf(ES.NP_SAYFA) >= 0 ? wb.sheet(ES.NP_SAYFA, { maxCol: 30 }) : null,
        root.KB && wb.sheetNames.indexOf(root.KB.SAYFA) >= 0 ? wb.sheet(root.KB.SAYFA, { maxCol: 30 }) : null]);
    }).then(function (r) {
      var sh = r[0], as = r[1] || {};
      // başlık satırı: "Bağışçı Unit No" yazan satır
      var hr = 6;
      for (var k = 1; k <= 12; k++) if (sh[k] && sh[k][2] && /unit/i.test(X.cellText(sh[k][2]))) { hr = k; break; }
      var col = {};
      Object.keys(sh[hr] || {}).forEach(function (c) {
        var t = DT.fold(X.cellText(sh[hr][c])).replace(/\s+/g, ' ').trim();
        ES.ALANLAR.forEach(function (a) { if (col[a[0]] == null && (DT.fold(a[1]) === t || (a[0] === 'kbm' && /ba[gğ]l[iı]lar[iı]$/.test(t)) || (a[0] === 'gvm' && t === DT.fold('Bağışta Bulunulan GVM')))) col[a[0]] = +c; });
      });
      ES.ALANLAR.forEach(function (a, i) { if (col[a[0]] == null && !EK[a[0]]) col[a[0]] = i + 2; });   // B..U; ek alanlar yalnız başlığıyla
      var ekVar = {}; ES.EK.forEach(function (k) { ekVar[k] = col[k] != null; });
      var out = [], metin = 0, hastaTc = 0;
      Object.keys(sh).map(Number).filter(function (n) { return n > hr; }).sort(function (a, b) { return a - b; }).forEach(function (rn) {
        var row = sh[rn], rec = { id: DT.uid(), no: rn - hr, satir: rn }, dolu = false;
        ES.ALANLAR.forEach(function (a) {
          var cell = row[col[a[0]]];
          if (ES.TARIH[a[0]]) {
            var v = cell ? cell.v : null;
            if (typeof v === 'number') { rec[a[0]] = Math.floor(v); dolu = true; }
            else if (S(v).trim()) { rec[a[0]] = null; rec[a[0] + 'Tx'] = S(v).trim(); metin++; dolu = true; }
            else rec[a[0]] = null;
          } else {
            var t = cell ? X.cellText(cell) : '';
            if (cell && typeof cell.v === 'number' && a[0] === 'oran') t = String(cell.v);
            rec[a[0]] = t;
            if (t.trim() && !eqx(t.trim(), 'Seçiniz')) dolu = true;
          }
        });
        if (!dolu || (!S(rec.unit).trim() && !S(rec.ad).trim() && rec.talep == null && !rec.talepTx && rec.numune == null && !S(rec.not).trim())) return;
        if (eqx(S(rec.pers).trim(), 'Seçiniz')) rec.pers = '';
        rec.num2 = ES.num2Ad(rec.num2); if (ES.bos(rec.numPers)) rec.numPers = '';
        ['gvm', 'devir', 'devreden', 'devirYapilan'].forEach(function (k) { rec[k] = DT.gvm(rec[k]); });   // “Ege KHBM” → kayıtta “Ege GVM”
        rec.yas = ES.yasAd(rec.yas); rec.red = ES.redAd(rec.red);
        rec.surec = ES.surecAd(rec.surec); rec.tip = ES.tipAd(rec.tip);
        rec.hasta = ES.hastaYaz(rec.hasta);
        if (ES.hastaSorun(rec.hasta)) { rec.hasta = ''; hastaTc++; }
        out.push(rec);
      });
      var bas = as[18] && as[18][8] && typeof as[18][8].v === 'number' ? as[18][8].v : 2015;
      var np = r[2] ? npOku(r[2], out) : null;
      var kb = r[3] ? root.KB.sayfaOku(r[3], out, ES.ekAnahtar) : null;
      return { kayitlar: out, bas: bas, ek: ekVar, rapor: { kayit: out.length, metin: metin, nakil: np, hastaTc: hastaTc, kisi: kb } };
    });
  };

  /* ---------------- Nakil Planlama sayfası (uygulamanın Excel’e aktardığı tablo) ----------------
   * Satırlar kayda Bağışçı Unit No (yoksa ad soyad) + talep tarihiyle bağlanır (ekAnahtar). Tarih hücresi Excel tarihi ya da gg.aa.yyyy metni olabilir.
   * Dönüş: { satir, kayit (planı alınan eşleşme), eslesmeyen (kaydı bulunamayan satır) }. */
  ES.NP_SAYFA = 'Nakil Planlama';
  ES.NP_EK_BASLIK = [['unit', 'Bağışçı Unit No'], ['ad', 'Bağışçının Adı-Soyadı'], ['talep', 'Talep Tarihi'], ['durum', 'Durum'], ['not', 'Not'], ['giris', 'Giriş']];
  // izin belgesi sütunları: Durum, Not, Giriş’ten sonra; anahtar “d.yer”, “r.ad” …
  ES.IZIN_SUTUN = ES.IZIN_D.map(function (a) { return ['d.' + a[0], 'Donör ' + a[1]]; }).concat(ES.IZIN_R.map(function (a) { return ['r.' + a[0], 'Refakatçi ' + a[1]]; }));
  var tarihOku = function (cell) {
    var v = cell ? cell.v : null, m;
    if (isNum(v)) return Math.floor(v);
    v = S(v).trim();
    if ((m = v.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/))) return DT.serial(+m[3], +m[2], +m[1]);
    if ((m = v.match(/^(\d{4})-(\d{2})-(\d{2})/))) return DT.serial(+m[1], +m[2], +m[3]);
    return null;
  };
  var girisOku = function (cell) {
    var v = cell ? cell.v : null, m;
    if (isNum(v)) return Math.round((v - 25569) * 864e5);
    if ((m = S(v).trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/))) return new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)).getTime();
    return null;
  };
  // giriş zamanı: gg.aa.yyyy ss:dd (Excel’e saniyesiyle yazılır; geri alınınca satırların sırası korunur)
  ES.npGirisYaz = function (t, saniye) {
    if (t == null || !isFinite(t)) return '';
    var d = new Date(+t), iki = function (n) { return (n < 10 ? '0' : '') + n; };
    return iki(d.getDate()) + '.' + iki(d.getMonth() + 1) + '.' + d.getFullYear() + ' ' + iki(d.getHours()) + ':' + iki(d.getMinutes()) + (saniye ? ':' + iki(d.getSeconds()) : '');
  };
  function npOku(sh, kayitlar) {
    var X = root.XLSXIO, B = ES.NP_ALANLAR.concat(ES.NP_EK_BASLIK, ES.IZIN_SUTUN), hr = 0, col = {};
    for (var k = 1; k <= 10 && !hr; k++) if (sh[k] && Object.keys(sh[k]).some(function (c) { return DT.fold(X.cellText(sh[k][c])).replace(/\s+/g, '') === DT.fold('İşlem Yapan').replace(/\s+/g, ''); })) hr = k;
    if (!hr) return { satir: 0, kayit: 0, eslesmeyen: 0 };
    Object.keys(sh[hr]).forEach(function (c) {
      var t = DT.fold(X.cellText(sh[hr][c])).replace(/\s+/g, '');
      B.forEach(function (a) { if (col[a[0]] == null && DT.fold(a[1]).replace(/\s+/g, '') === t) col[a[0]] = +c; });
    });
    var dizin = {}, alinan = {}, n = 0, yok = 0;
    kayitlar.forEach(function (r) { var a = ES.ekAnahtar(r); if (!dizin[a]) dizin[a] = r; });
    Object.keys(sh).map(Number).filter(function (x) { return x > hr; }).sort(function (a, b) { return a - b; }).forEach(function (rn) {
      var row = sh[rn], tx = function (key) { var c = row[col[key]]; return c ? S(X.cellText(c)).trim() : ''; }, hc = function (key) { return row[col[key]]; };
      var talep = tarihOku(hc('talep')), anah = { unit: tx('unit'), ad: tx('ad'), talep: talep, talepTx: talep == null ? tx('talep') : '' };
      var p = { id: DT.uid(), yapan: ES.npYapanAd(tx('yapan')), muayene: tarihOku(hc('muayene')), m1: tarihOku(hc('m1')), m2: tarihOku(hc('m2')), m3: tarihOku(hc('m3')),
        hucre: ES.npHucreAd(tx('hucre')), il: ES.npIl(tx('il')), il1: ES.npIl(tx('il1')), iptal: /iptal/.test(DT.fold(tx('durum'))), not: tx('not') };
      if (!p.yapan && p.muayene == null && p.m1 == null && p.m2 == null && p.m3 == null) return;   // boş satır
      var g = girisOku(hc('giris')); if (g != null) p.t = g;
      var iz = { d: {}, r: {} };
      ES.IZIN_SUTUN.forEach(function (a) { var k = a[0].split('.'); iz[k[0]][k[1]] = ES.IZIN_TARIH[k[1]] ? tarihOku(hc(a[0])) : tx(a[0]); });
      if (ES.izinDolu(iz)) { iz.t = p.t != null ? p.t : null; p.izin = iz; }
      var r = (anah.unit || anah.ad) ? dizin[ES.ekAnahtar(anah)] : null;
      if (!r) { yok++; return; }
      (r.nakil = r.nakil || []).push(p); alinan[r.id] = 1; n++;
    });
    return { satir: n, kayit: Object.keys(alinan).length, eslesmeyen: yok };
  }

  /* ---------------- istatistikler (tek geçişte; Excel formülleriyle aynı sonuç) ---------------- */
  ES.stats = function (data, today) {
    var K = data.kayitlar || [], Y = ES.yillar(data, today), son = DT.year(today), y0 = Y.length ? Y[0] : son, nY = Y.length;
    var idx = function (list) { var m = {}; list.forEach(function (v, i) { m[up(v)] = i; }); return m; };
    var adOf = function (v, list, bos) { if (ES.bos(v)) return bos; var t = S(v).trim(); for (var i = 0; i < list.length; i++) if (eqx(t, list[i])) return list[i]; return t; };
    var KB = idx(ES.KBM), BO = idx(ES.BOLGE), TU = idx(ES.TUR), CI = idx(ES.CINSIYET);
    var U_GIDEN = up('Devir Yapılan GVM'), U_GELEN = up('Devreden GVM'), U_BEK = up('Beklemede'), U_ALINDI = up('Alındı'), U_VAZ = ES.VAZGECME, U_INA = ES.INAKTIF;
    var mat = function (n) { var o = []; for (var i = 0; i < n; i++) { var r = []; for (var j = 0; j < nY; j++) r.push(0); o.push(r); } return o; };
    var yil = mat(ES.KBM.length), gel = mat(ES.BOLGE.length), git = mat(ES.BOLGE.length), tur = mat(ES.TUR.length), bek = mat(12), vaz = mat(ES.KBM.length), ina = mat(ES.KBM.length);
    var gelTop = mat(1)[0], gitTop = mat(1)[0], cins = [0, 0];
    var nsS = mat(ES.KBM.length), nsN = mat(ES.KBM.length), nsKS = ES.KBM.map(function () { return 0; }), nsKN = ES.KBM.map(function () { return 0; });
    var nsYS = mat(1)[0], nsYN = mat(1)[0], nsT = 0, nsC = 0, ned = {};
    // devir aldığımız bağışçılar (Devir Durumu = Devreden GVM): vazgeçme, sistem inaktivasyonu, nedenler, durum
    var dvVaz = mat(1)[0], dvIna = mat(1)[0], dvVazB = mat(ES.BOLGE.length), dvInaB = mat(ES.BOLGE.length), dvNed = {}, dvDur = {};
    K.forEach(function (r) {
      var t = isNum(r.talep) ? r.talep : null;
      if (t == null) return;
      var p = DT.parts(t), yi = p.y >= y0 && p.y <= son ? p.y - y0 : -1;
      if (yi < 0) return;
      var dv = up(r.devir), giden = dv === U_GIDEN, ki = KB[up(r.kbm)], du = ES.sonuc(r), nk = ES.nedenAd(r.neden);
      if (dv === U_GELEN) {
        gelTop[yi]++; var b1 = BO[up(r.devreden)]; if (b1 != null) gel[b1][yi]++;
        if (du === U_VAZ) { dvVaz[yi]++; if (b1 != null) dvVazB[b1][yi]++; }
        if (du === U_INA) { dvIna[yi]++; if (b1 != null) dvInaB[b1][yi]++; }
        var dk = du || 'Durum girilmemiş'; dvDur[dk] = (dvDur[dk] || 0) + 1;
        if (nk) dvNed[nk] = (dvNed[nk] || 0) + 1;
      }
      if (giden) { gitTop[yi]++; var b2 = BO[up(r.devirYapilan)]; if (b2 != null) git[b2][yi]++; return; }
      if (ki != null) {
        yil[ki][yi]++;
        if (du === U_VAZ) vaz[ki][yi]++;
        if (du === U_INA) ina[ki][yi]++;
      }
      var ti = TU[up(r.tur)]; if (ti != null) tur[ti][yi]++;
      var ci = CI[up(r.cins)]; if (ci != null) cins[ci]++;
      var nd = up(r.nDurum);
      if (nd === U_BEK) bek[p.m - 1][yi]++;
      if (nd === U_ALINDI && isNum(r.numune) && r.numune >= t) {
        var d = r.numune - t;
        nsYS[yi] += d; nsYN[yi]++; nsT += d; nsC++;
        if (ki != null) { nsS[ki][yi] += d; nsN[ki][yi]++; nsKS[ki] += d; nsKN[ki]++; }
      }
      if (nk) ned[nk] = (ned[nk] || 0) + 1;
    });
    var sum = function (a) { return a.reduce(function (x, y) { return x + y; }, 0); };
    var rows = function (names, m) { return names.map(function (ad, i) { return { ad: ad, v: m[i], top: sum(m[i]) }; }); };
    var topla = function (rs, ad) { var v = Y.map(function (y, j) { return rs.reduce(function (a, r) { return a + r.v[j]; }, 0); }); return { ad: ad, v: v, top: sum(v) }; };
    var fark = function (tot, rs) { var v = tot.map(function (x, j) { return x - rs.reduce(function (a, r) { return a + r.v[j]; }, 0); }); return { ad: 'Bölge seçilmemiş', v: v, top: sum(v) }; };
    var R = { Y: Y, son: son };
    R.yillik = rows(ES.KBM, yil); R.yillikTop = topla(R.yillik, ES.KOD + ' (BKM toplamı)');
    R.gelen = rows(ES.BOLGE, gel); R.gelenSecilmemis = fark(gelTop, R.gelen); R.gelenTop = { ad: 'TOPLAM', v: gelTop, top: sum(gelTop) };
    R.giden = rows(ES.BOLGE, git); R.gidenSecilmemis = fark(gitTop, R.giden); R.gidenTop = { ad: 'TOPLAM', v: gitTop, top: sum(gitTop) };
    R.tur = rows(ES.TUR, tur); R.turTop = topla(R.tur, 'TOPLAM');
    var ct = cins[0] + cins[1];
    R.cinsiyet = ES.CINSIYET.map(function (c, i) { return { ad: c, n: cins[i], oran: ct ? cins[i] / ct : null }; });
    R.cinsiyetTop = ct;
    R.bekleyen = rows(DT.AYLAR, bek); R.bekleyenTop = topla(R.bekleyen, 'TOPLAM BEKLEYEN');
    var ort = function (s2, n) { return n ? s2 / n : null; };
    R.numune = ES.KBM.map(function (ad, i) { return { ad: ad, v: Y.map(function (y, j) { return ort(nsS[i][j], nsN[i][j]); }), top: ort(nsKS[i], nsKN[i]), n: nsN[i] }; });
    R.numuneTop = { ad: ES.KOD + ' (BKM geneli)', v: Y.map(function (y, j) { return ort(nsYS[j], nsYN[j]); }), top: ort(nsT, nsC), n: nsYN };
    R.vazgecme = rows(ES.KBM, vaz); R.vazgecmeTop = topla(R.vazgecme, ES.KOD + ' (BKM toplamı)');
    R.inaktivasyon = rows(ES.KBM, ina); R.inaktivasyonTop = topla(R.inaktivasyon, ES.KOD + ' (BKM toplamı)');
    R.nedenler = Object.keys(ned).map(function (k2) { return { ad: k2, tur: ES.NEDEN_TUR_AD[ES.nedenTur(k2)], n: ned[k2] }; }).sort(function (a, b) { return b.n - a.n; });
    // devir aldığımız bağışçılar: oranlar o yıl devir aldığımız eşleşmelere göre
    var oran = function (a, b) { return b ? a / b : null; };
    var orSat = function (ad, pay) { return { ad: ad, v: Y.map(function (y, j) { return oran(pay[j], gelTop[j]); }), top: oran(sum(pay), sum(gelTop)), pct: 1 }; };
    var D = { gelen: { ad: 'Devir aldığımız eşleşme', v: gelTop, top: sum(gelTop) } };
    D.vaz = { ad: 'Vazgeçme', v: dvVaz, top: sum(dvVaz) };
    D.ina = { ad: 'Sistem inaktivasyonu', v: dvIna, top: sum(dvIna) };
    D.vazOran = orSat('Vazgeçme oranı', dvVaz);
    D.inaOran = orSat('İnaktivasyon oranı', dvIna);
    D.bolge = ES.BOLGE.map(function (ad, i) { return { ad: ad, gel: gel[i], vaz: dvVazB[i], ina: dvInaB[i] }; });
    var kalan = function (tot, m) { return tot.map(function (x, j) { return x - m.reduce(function (a, r) { return a + r[j]; }, 0); }); };
    D.bolgeSecilmemis = { ad: 'Bölge seçilmemiş', gel: kalan(gelTop, gel), vaz: kalan(dvVaz, dvVazB), ina: kalan(dvIna, dvInaB) };
    D.nedenler = Object.keys(dvNed).map(function (k2) { return { ad: k2, tur: ES.NEDEN_TUR_AD[ES.nedenTur(k2)], n: dvNed[k2] }; })
      .sort(function (a, b) { return b.n - a.n; });
    var gt = sum(gelTop);
    D.durum = Object.keys(dvDur).map(function (k2) { return { ad: k2, n: dvDur[k2], oran: oran(dvDur[k2], gt) }; })
      .sort(function (a, b) { return (a.ad === 'Durum girilmemiş') - (b.ad === 'Durum girilmemiş') || b.n - a.n; });
    R.devir = D;
    return R;
  };
  // Personel: yıllık görüşme, seçilen yıl sonuçları ve aylık
  ES.personel = function (data, today, personel, yil) {
    var K = data.kayitlar || [], Y = ES.yillar(data, today), ys = function (y) { return DT.serial(y, 1, 1); };
    var inY = function (t, y) { return isNum(t) && t >= ys(y) && t < ys(y + 1); };
    var say = function (fn) { var n = 0; for (var i = 0; i < K.length; i++) if (fn(K[i])) n++; return n; };
    var P = personel.filter(function (p) { return S(p).trim(); });
    var R = { Y: Y, yil: yil };
    R.yillik = P.map(function (p) { var v = Y.map(function (y) { return say(function (r) { return eqx(r.pers, p) && inY(r.talep, y); }); }); return { ad: p, v: v, top: v.reduce(function (a, b) { return a + b; }, 0) }; });
    var tot = Y.map(function (y) { return say(function (r) { return inY(r.talep, y); }); });
    R.toplam = { ad: 'TOPLAM EŞLEŞME KAYDI', v: tot, top: tot.reduce(function (a, b) { return a + b; }, 0) };
    R.girilmemis = { ad: 'Personel girilmemiş', v: tot.map(function (t, i) { return t - R.yillik.reduce(function (a, r) { return a + r.v[i]; }, 0); }) };
    R.girilmemis.top = R.girilmemis.v.reduce(function (a, b) { return a + b; }, 0);
    var sonuc = function (fn) {
      var b = K.filter(function (r) { return fn(r) && inY(r.talep, yil); });
      var o = { gorusme: b.length, alindi: b.filter(function (r) { return eqx(r.nDurum, 'Alındı'); }).length, alinmadi: b.filter(function (r) { return eqx(r.nDurum, 'Alınmadı'); }).length,
        vazgecti: b.filter(ES.vazgectiMi).length, inaktivasyon: b.filter(ES.inaktifMi).length };
      o.oran = o.gorusme ? o.vazgecti / o.gorusme : null;
      var s = b.filter(function (r) { return eqx(r.nDurum, 'Alındı') && isNum(r.numune) && isNum(r.talep) && r.numune >= r.talep; });
      o.sure = s.length ? s.reduce(function (a, r) { return a + r.numune - r.talep; }, 0) / s.length : null;
      return o;
    };
    R.sonuc = P.map(function (p) { var o = sonuc(function (r) { return eqx(r.pers, p); }); o.ad = p; return o; });
    R.sonucTop = sonuc(function (r) { return P.some(function (p) { return eqx(r.pers, p); }); });
    R.aylik = P.map(function (p) {
      var v = DT.AYLAR.map(function (a, mi) { return say(function (r) { return eqx(r.pers, p) && isNum(r.talep) && r.talep >= DT.serial(yil, mi + 1, 1) && r.talep < DT.serial(yil, mi + 2, 1); }); });
      return { ad: p, v: v, top: v.reduce(function (a, b) { return a + b; }, 0) };
    });
    R.aylikHepsi = DT.AYLAR.map(function (a, mi) { return say(function (r) { return S(r.pers).trim() !== '' && isNum(r.talep) && r.talep >= DT.serial(yil, mi + 1, 1) && r.talep < DT.serial(yil, mi + 2, 1); }); });
    return R;
  };
  // Bekleyen listesi: numune bekleyen · sonucu girilmemiş (devrettiklerimiz hariç)
  ES.bekleyenListe = function (data, tur) {
    return (data.kayitlar || []).filter(function (r) {
      if (eqx(r.devir, 'Devir Yapılan GVM')) return false;
      if (tur === 'sonuc') return isNum(r.talep) && eqx(r.nDurum, 'Alındı') && (eqx(r.durum, 'Seçiniz') || S(r.durum) === '');
      return eqx(r.nDurum, 'Beklemede');
    });
  };
  /* ---------------- Donör Takip kaydıyla bağ (donör süreci) ----------------
   * Donör no (T + 14 rakam) ilk 12 rakamı, eşleşme kaydındaki Bağışçı Unit No’nun (T + 12 rakam) rakamlarıdır. */
  ES.unitAnahtar = function (v) { var d = S(v).replace(/\D/g, ''); return d.length >= 12 ? d.slice(0, 12) : ''; };
  ES.unitDizin = function (data) {
    var m = {};
    ((data && data.kayitlar) || []).forEach(function (r) { var k = ES.unitAnahtar(r.unit); if (k) (m[k] = m[k] || []).push(r); });
    return m;
  };
  // Donörün eşleşme kaydı (d: donör kaydı): sağlık kontrolünden (yoksa toplamadan, o da yoksa bugünden) önceki bir yıl içindeki en son
  // talep; yoksa sonraki ilk talep. Daha eski talepler başka bir hasta için yapılmış eşleşmedir, bağlanmaz.
  ES.BAG_GUN = 365;
  // Hasta kodu (1.0.85): donörün hasta kodu yazılıysa önce aynı hasta kodunu taşıyan eşleşmeye bağlanır (tarih sınırı aranmaz: referanstan
  // önceki en son talep, yoksa sonraki ilk talep); başka bir hastanın kodu yazılı eşleşme bu sürece bağlanmaz. Kodu boş eşleşmelerde kural eskisi gibi.
  ES.donorKaydi = function (dizin, d, today) {
    var k = ES.unitAnahtar(d.dno), L = k && dizin[k];
    if (!L || !L.length) return null;
    var ref = d.sk != null ? d.sk : d.top != null ? d.top : today;
    var hk = ES.hastaAnahtar(d.hk);
    if (hk) {
      var ayni = L.filter(function (r) { return ES.hastaAnahtar(r.hasta) === hk; });
      if (ayni.length) {
        var o1 = ayni.filter(function (r) { return isNum(r.talep) && r.talep <= ref; }).sort(function (a, b) { return b.talep - a.talep; });
        if (o1.length) return o1[0];
        var s1 = ayni.filter(function (r) { return isNum(r.talep); }).sort(function (a, b) { return a.talep - b.talep; });
        return s1[0] || ayni[0];
      }
      L = L.filter(function (r) { return !ES.hastaAnahtar(r.hasta); });
      if (!L.length) return null;
    }
    var once = L.filter(function (r) { return isNum(r.talep) && r.talep <= ref && r.talep >= ref - ES.BAG_GUN; }).sort(function (a, b) { return b.talep - a.talep; });
    if (once.length) return once[0];
    var sonra = L.filter(function (r) { return isNum(r.talep) && r.talep > ref; }).sort(function (a, b) { return a.talep - b.talep; });
    return sonra[0] || null;
  };
  ES.unitVar = function (dizin, d) { var k = ES.unitAnahtar(d.dno); return !!(k && dizin[k]); };
  // Donör Takip sürecine bağlanmış eşleşme kayıtları (id → 1; D: DT.derive çıktısı). 1.0.85: bağışçının Donör Takip kaydı olsa da o kayıt
  // başka bir eşleşmesine bağlıysa yeni (mükerrer) eşleşmesi bağlı sayılmaz; süreçte eşleşme aşamasında görünür.
  ES.bagliEsler = function (data, D, today, dizin) {
    var dz = dizin || ES.unitDizin(data), m = {};
    (D || []).forEach(function (x) { var r = ES.donorKaydi(dz, x.d, today); if (r) m[r.id] = 1; });
    return m;
  };
  // Süreçte eşleşme aşamasındakiler: son 90 günde talep, numune alındı ya da bekleniyor, sonucu girilmemiş ya da rezerve,
  // başka merkeze devredilmemiş ve henüz Donör Takip süreci açılmamış. bagliId (ES.bagliEsler) verilirse yalnız bir sürece bağlanmış
  // eşleşme dışarıda kalır; verilmezse eski kural: bağışçının herhangi bir Donör Takip kaydı varsa (bagli: donör no anahtarları).
  ES.SUREC_GUN = 90;
  ES.surecAdaylari = function (data, today, bagli, bagliId) {
    return ((data && data.kayitlar) || []).filter(function (r) {
      if (!isNum(r.talep) || r.talep < today - ES.SUREC_GUN || r.talep > today) return false;
      if (eqx(r.devir, 'Devir Yapılan GVM')) return false;
      if (!(eqx(r.nDurum, 'Alındı') || eqx(r.nDurum, 'Beklemede'))) return false;
      if (!(ES.bos(r.durum) || eqx(r.durum, 'Rezerve'))) return false;
      if (bagliId) return !bagliId[r.id];
      var k = ES.unitAnahtar(r.unit);
      return !(k && bagli && bagli[k]);
    }).sort(function (a, b) { return a.talep - b.talep; });
  };

  /* ---------------- Hasta kodu; mükerrer ve çoklu eşleşme (1.0.85) ----------------
   * Hasta Kodu (hasta): eşleşmenin yapıldığı hastanın TÜRKÖK kodu; Donör Kayıt’taki hasta koduyla aynı yazılır (büyük/küçük harf ve boşluk
   * fark etmez). TC kimlik numarası yazılmaz; 11 rakamlı değer kaydedilmez ve Excel’den alınmaz (hastaSorun).
   * Aynı bağışçı = aynı Bağışçı Unit No (ilk 12 rakam; rakamı eksikse yazıldığı gibi). Ad soyadla eşleştirme yapılmaz: adaş olabilir.
   * · Mükerrer donör: aynı bağışçının birden çok eşleşmesi (yeniden eşleşme: başka bir hasta için ya da aynı hasta için yeni talep).
   * · Çok eşleşmeli hasta: aynı hasta koduyla birden çok eşleşme (hastaya birden çok bağışçı eşleşmiş ya da aynı bağışçıdan yeniden talep).
   * · Çift kayıt: aynı bağışçı ve aynı talep tarihi; büyük olasılıkla iki kez girilmiş. İkisinin de hasta kodu yazılı ve farklıysa çift kayıt
   *   sayılmaz (aynı gün iki hasta için gelen iki ayrı eşleşmedir). Çift kayıtların ilki asıl kayıttır; ötekiler (fazla) eşleşme sayılmaz.
   * · Önceki sonucu girilmemiş (onceki): bağışçının daha sonraki bir talebi varken Durum’u boş kalmış eski eşleşme (devrettiklerimiz hariç).
   *   1.0.92’den beri yalnız hesapta durur: sonuç (Durum) boşken ekranda, raporda ve Excel’de uyarı verilmez.
   * sira[id]: { n: bağışçının kaçıncı eşleşmesi, top: bağışçının eşleşme sayısı, cift, fazla, onceki, hn: hastanın eşleşme sayısı, hd: hastanın
   * bağışçı sayısı, dk, hk }. Gruplar en son talebi yeni olan üstte. yil: talep yılına göre eşleşme ve mükerrer (bağışçının 2. ve sonraki eşleşmesi). */
  ES.hastaAnahtar = function (v) { return ES.bos(v) ? '' : DT.fold(S(v).trim()).replace(/\s+/g, ''); };
  ES.hastaYaz = function (v) { return ES.bos(v) ? '' : S(v).replace(/\s+/g, ' ').trim().toLocaleUpperCase('tr-TR'); };
  ES.hastaSorun = function (v) { return /^\d{11}$/.test(S(v).replace(/[\s.\-]/g, '')) ? 'Hasta kodu alanına TC kimlik numarası yazılmaz; TÜRKÖK hasta kodunu yazın' : ''; };
  ES.donorAnahtar = function (r) {
    var k = ES.unitAnahtar(r && r.unit);
    if (k) return k;
    var t = DT.fold(S(r && r.unit)).replace(/[^a-z0-9]/g, '');
    return t ? 'u:' + t : '';
  };
  /** kişi anahtarı veren işlev: bağışçı numarası; T.C. no’su aynı olan farklı numaralı (ya da numarasız) kayıtlar da aynı kişidir (js/tckn.js) */
  ES.kisiAnahtari = function (K) { return root.TK ? root.TK.kisiAnahtari(K, ES.donorAnahtar) : ES.donorAnahtar; };
  ES.acikMi = function (r) { return ES.bos(r.durum) && !eqx(S(r.devir).trim(), 'Devir Yapılan GVM'); };
  ES.mukerrer = function (data, today) {
    var K = (data && data.kayitlar) || [], dm = Object.create(null), hm = Object.create(null), sira = Object.create(null);
    var tal = function (r) { return isNum(r.talep) ? r.talep : null; };
    var sirala = function (L) { return L.sort(function (a, b) { var ta = tal(a.r), tb = tal(b.r); return (ta == null) - (tb == null) || (ta || 0) - (tb || 0) || a.i - b.i; }).map(function (z) { return z.r; }); };
    var sonTalep = function (L) { var m = null; L.forEach(function (r) { var t = tal(r); if (t != null && (m == null || t > m)) m = t; }); return m; };
    var yeniUstte = function (a, b) { return (b.sonT == null ? -1 : b.sonT) - (a.sonT == null ? -1 : a.sonT); };
    var kisiA = ES.kisiAnahtari(K);
    K.forEach(function (r, i) {
      var dk = kisiA(r), hk = ES.hastaAnahtar(r.hasta);
      sira[r.id] = { n: 1, top: 1, cift: false, fazla: false, onceki: false, hn: hk ? 1 : 0, hd: hk ? 1 : 0, dk: dk, hk: hk };
      if (dk) (dm[dk] = dm[dk] || []).push({ r: r, i: i });
      if (hk) (hm[hk] = hm[hk] || []).push({ r: r, i: i });
    });
    var donor = [], cift = [], onceki = [], nDonor = 0, mkKayit = 0, ciftFazla = 0;
    Object.keys(dm).forEach(function (dk) {
      nDonor++;
      var L = sirala(dm[dk]);
      if (L.length < 2) return;
      // çift kayıt: aynı talep tarihi (tarih metinse aynı metin); hasta kodları yazılı ve farklı olanlar ayrı eşleşmedir
      var bt = Object.create(null), cg = 0;
      L.forEach(function (r) { var t = tal(r) != null ? 't' + tal(r) : S(r.talepTx).trim() ? 'x' + DT.fold(S(r.talepTx).trim()) : ''; if (t) (bt[t] = bt[t] || []).push(r); });
      Object.keys(bt).forEach(function (t) {
        var B = bt[t];
        if (B.length < 2) return;
        var C = B.filter(function (r) { var h1 = sira[r.id].hk; return B.some(function (q) { var h2 = sira[q.id].hk; return q !== r && (!h1 || !h2 || h1 === h2); }); });
        if (C.length < 2) return;
        C.forEach(function (r, j) { sira[r.id].cift = true; if (j) { sira[r.id].fazla = true; ciftFazla++; } });
        cift.push({ k: dk, L: C, sonT: tal(C[0]), ad: S(C[0].ad).trim(), unit: S(C[0].unit).trim() }); cg++;
      });
      // sıra: fazla kayıt asıl kaydın sırasını taşır
      var G = L.filter(function (r) { return !sira[r.id].fazla; }), n = 0;
      L.forEach(function (r) { if (!sira[r.id].fazla) n++; sira[r.id].n = Math.max(n, 1); sira[r.id].top = G.length; });
      if (G.length < 2) return;
      mkKayit += G.length - 1;
      var sonT = sonTalep(G);
      var O = G.filter(function (r) { return tal(r) != null && sonT != null && tal(r) < sonT && ES.acikMi(r); });
      O.forEach(function (r) { sira[r.id].onceki = true; onceki.push(r); });
      var T = G.map(tal).filter(function (x) { return x != null; }), sonR = G[G.length - 1], adR = null, hs = Object.create(null), nh = 0;
      for (var a = G.length - 1; a >= 0; a--) { if (tal(G[a]) != null && tal(sonR) == null) sonR = G[a]; if (!adR && !ES.bos(G[a].ad)) adR = G[a]; }
      G.forEach(function (r) { var q = sira[r.id].hk; if (q && !hs[q]) { hs[q] = 1; nh++; } });
      donor.push({ k: dk, L: G, ad: adR ? S(adR.ad).trim() : '', unit: S(sonR.unit).trim(), son: sonR, sonT: sonT, ilkT: T.length ? T[0] : null,
        aralik: T.length > 1 ? T[T.length - 1] - T[T.length - 2] : null, cift: cg > 0, onceki: O.length, acik: G.filter(ES.acikMi).length, hasta: nh });
    });
    var hasta = [], nHasta = 0, hastaKodlu = 0, cokDonorlu = 0;
    Object.keys(hm).forEach(function (hk) {
      nHasta++; hastaKodlu += hm[hk].length;
      var L = sirala(hm[hk]).filter(function (r) { return !sira[r.id].fazla; }), ds = Object.create(null), nd = 0;
      L.forEach(function (r) { var d = sira[r.id].dk || 'ad:' + DT.fold(S(r.ad)).replace(/\s+/g, ' ').trim() || 'id:' + r.id; if (!ds[d]) { ds[d] = 1; nd++; } });
      hm[hk].forEach(function (z) { sira[z.r.id].hn = L.length; sira[z.r.id].hd = nd; });
      if (L.length < 2) return;
      if (nd > 1) cokDonorlu++;
      // gösterilen yazılış: en çok yazılan (eşitlikte en son talebinki)
      var ys = Object.create(null), en = 0, yaz = '';
      for (var i = L.length - 1; i >= 0; i--) { var v = ES.hastaYaz(L[i].hasta); ys[v] = (ys[v] || 0) + 1; }
      for (var j = L.length - 1; j >= 0; j--) { var w = ES.hastaYaz(L[j].hasta); if (ys[w] > en) { en = ys[w]; yaz = w; } }
      var say = { nakil: 0, rezerve: 0, serbest: 0, acik: 0, diger: 0 };
      L.forEach(function (r) {
        var d = DT.fold(S(r.durum).trim());
        if (ES.bos(r.durum)) { if (ES.acikMi(r)) say.acik++; else say.diger++; }
        else if (d === 'nakil') say.nakil++; else if (/rezerve/.test(d)) say.rezerve++; else if (/serbest/.test(d)) say.serbest++; else say.diger++;
      });
      hasta.push({ k: hk, hk: yaz, L: L, donor: nd, say: say, acik: say.acik, sonT: sonTalep(L) });
    });
    var Y = ES.yillar(data, today), ym = Object.create(null), top = { y: 'Toplam', kayit: 0, mk: 0 };
    Y.forEach(function (y) { ym[y] = { y: y, kayit: 0, mk: 0 }; });
    K.forEach(function (r) {
      var o = isNum(r.talep) ? ym[DT.year(r.talep)] : null, z = sira[r.id];
      if (!o || z.fazla) return;
      o.kayit++; top.kayit++;
      if (z.n > 1) { o.mk++; top.mk++; }
    });
    return {
      sira: sira, donor: donor.sort(yeniUstte), hasta: hasta.sort(yeniUstte), cift: cift.sort(yeniUstte), onceki: onceki,
      yil: Y.map(function (y) { return ym[y]; }), yilTop: top,
      ozet: { kayit: K.length, donor: nDonor, mkDonor: donor.length, mkKayit: mkKayit, ciftGrup: cift.length, ciftFazla: ciftFazla, onceki: onceki.length,
        hastaKodlu: hastaKodlu, hasta: nHasta, cokHasta: hasta.length, cokDonorlu: cokDonorlu }
    };
  };
  // yazılmakta olan kaydın (o: unit, talep, hasta, id) tablodaki benzerleri: aynı bağışçının ve aynı hastanın öbür eşleşmeleri (yeni talep üstte),
  // çift kayıt olacaklar (aynı bağışçı, aynı talep tarihi; hasta kodları yazılı ve farklı değilse)
  ES.benzer = function (data, o) {
    var K = (data && data.kayitlar) || [], kisiA = ES.kisiAnahtari(K.filter(function (r) { return r.id !== o.id; }).concat([o])), dk = kisiA(o), hk = ES.hastaAnahtar(o.hasta), t = isNum(o.talep) ? o.talep : null, D = [], H = [], C = [];
    K.forEach(function (r) {
      if (r.id === o.id) return;
      var rh = ES.hastaAnahtar(r.hasta);
      if (dk && kisiA(r) === dk) { D.push(r); if (t != null && r.talep === t && (!hk || !rh || hk === rh)) C.push(r); }
      if (hk && rh === hk) H.push(r);
    });
    var yeni = function (a, b) { return (isNum(b.talep) ? b.talep : -1) - (isNum(a.talep) ? a.talep : -1); };
    return { donor: D.sort(yeni), hasta: H.sort(yeni), cift: C };
  };

  // Veri kontrolü: istatistiklere girmeyen ya da düzeltilmesi gereken kayıtlar
  // donör süreci alanlarındaki sorunlar (metin listesi; boşsa sorun yok)
  // “tarihi” geçen sorunlar tarih sırası hatasıdır, kayıt formu bunlarla kaydetmez; ötekiler (numune durumuyla uyuşmazlık, listede olmayan
  // değer) Veri Kontrolü’nde gösterilir.
  ES.surecSorun = function (r, today) {
    var o = [], rT = isNum(r.randevuT) ? r.randevuT : null, dT = isNum(r.dtlT) ? r.dtlT : null, t = isNum(r.talep) ? r.talep : null;
    var s = ES.surecNo(r), nT = ES.surecNumT(r), alindi = eqx(S(r.nDurum).trim(), 'Alındı');
    if (r.randevuTTx || r.dtlTTx) o.push('tarih metin olarak yazılmış');
    if (t != null && rT != null && rT < t) o.push('randevu tarihi talepten önce');
    if (t != null && dT != null && dT < t) o.push('DTL teslim tarihi talepten önce');
    if (rT != null && nT != null && nT < rT) o.push('numune tarihi randevudan önce');
    if (nT != null && dT != null && dT < nT) o.push('DTL teslim tarihi numuneden önce');
    else if (rT != null && dT != null && dT < rT) o.push('DTL teslim tarihi randevudan önce');
    if (dT != null && dT > today) o.push('DTL teslim tarihi bugünden ileri');
    if (s >= ES.NUMUNE_ADIM && !alindi) o.push('süreç “' + ES.SUREC[s] + '” ama numune durumu ' + (ES.bos(r.nDurum) ? 'girilmemiş' : '“' + S(r.nDurum).trim() + '”'));
    if (s >= 0 && s < ES.NUMUNE_ADIM && alindi) o.push('numune alındı ama süreç “' + ES.SUREC[s] + '”');
    if (!ES.bos(r.surec) && s < 0) o.push('süreç listede yok: “' + S(r.surec).trim() + '”');
    if (!ES.bos(r.tip) && ES.tipNo(r) < 0) o.push('tip listede yok: “' + S(r.tip).trim() + '”');
    return o;
  };
  /* Kuralların yazıları kullanılırken üretilir. Eskiden dosya yüklenirken bir kez kurulan bir listeydi (ES.KONTROLLER): bölgenin kodu o anda
   * henüz varsayılan (OABKM) olduğundan başka bölgelerde de “OABKM Bağlıları” yazıyordu (1.0.121’de düzeltildi). */
  ES.kontroller = function () {
    var bag = ES.bagliAd();
    return [
    ['kbm', 'Talep tarihi olan ama KBM (' + bag + ') seçilmemiş / listede olmayan eşleşme', bag + '’ndan KBM seçin'],
    ['cins', 'Cinsiyeti boş ya da “Erkek” / “Kadın” dışında yazılmış eşleşme', 'Cinsiyeti listeden seçin'],
    ['tur', 'Hasta Türü seçilmemiş eşleşme', 'Hasta Türü’nü listeden seçin'],
    ['metin', 'Talep ya da numune tarihi tarih değil, metin olarak yazılmış kayıt', 'Tarihi yeniden girin'],
    ['once', 'Numune tarihi talep tarihinden önce girilmiş kayıt (süre hesabına girmez)', 'Tarihlerin yılını / gününü kontrol edin'],
    ['ileri', 'Talep ya da numune tarihi bugünden ileri girilmiş kayıt', 'Büyük olasılıkla yıl yanlış yazılmış'],
    ['surec', 'Donör süreci tarihi hatalı, konfirmasyon numunesiyle uyuşmayan ya da süreci / tipi listede olmayan değerle yazılmış kayıt',
      'Randevu, numune ve DTL teslim tarihini, numune durumunu, donör sürecini ve tipini kontrol edin'],
    ['cift', 'Aynı bağışçı aynı talep tarihiyle birden çok kez girilmiş kayıt (çift kayıt)',
      'Kayıtları karşılaştırıp fazla olanı silin; iki ayrı hasta içinse ikisine de Hasta Kodu yazın'],
    ['kan', 'Aynı bağışçının kayıtlarında farklı kan grubu yazılmış', 'Doğru kan grubunu bütün kayıtlarına yazın']
    ];
  };
  ES.kontrol = function (data, today) {
    var K = data.kayitlar || [], Y = ES.yillar(data, today), bas = DT.serial(Y[0] || DT.year(today), 1, 1), son = DT.serial(DT.year(today) + 1, 1, 1);
    var aralik = function (r) { return isNum(r.talep) && r.talep >= bas && r.talep < son && !eqx(r.devir, 'Devir Yapılan GVM'); };
    var inList = function (v, list) { return list.some(function (x) { return low(v) === low(x); }); };
    var sira = ES.mukerrer(data, today).sira, kan = {}, kA = null;
    if (K.some(function (r) { return r.kb && r.kb.kan; })) { kA = ES.kisiAnahtari(K); K.forEach(function (r) { var a = r.kb && r.kb.kan ? kA(r) : ''; if (a) (kan[a] = kan[a] || {})[r.kb.kan] = 1; }); }
    var fn = {
      kan: function (r) { var a = kA && r.kb && r.kb.kan ? kA(r) : ''; return !!a && Object.keys(kan[a]).length > 1; },
      kbm: function (r) { return aralik(r) && !inList(r.kbm, ES.KBM); },
      cins: function (r) { return aralik(r) && !inList(r.cins, ES.CINSIYET); },
      tur: function (r) { return aralik(r) && !inList(r.tur, ES.TUR); },
      metin: function (r) { return !!(r.talepTx || r.numuneTx); },
      once: function (r) { return isNum(r.numune) && isNum(r.talep) && r.numune < r.talep; },
      ileri: function (r) { return (isNum(r.talep) && r.talep > today) || (isNum(r.numune) && r.numune > today); },
      surec: function (r) { return ES.surecSorun(r, today).length > 0; },
      cift: function (r) { return !!(sira[r.id] && sira[r.id].cift); }
    };
    return ES.kontroller().map(function (k) { var list = K.filter(fn[k[0]]); return { k: k[0], ad: k[1], ne: k[2], n: list.length, list: list }; });
  };

  /* ---------------- Excel'den yeniden alırken donör süreci, tipi, görüş ve nakil planlarının korunması ----------------
   * Aynı kayıt = aynı Bağışçı Unit No (yoksa ad soyad) + aynı talep tarihi. Excel bu alanı boş getirdiyse uygulamadaki değer kalır;
   * Excel'de dolu olan değer Excel'den alınır (nakil planları: dosyanın Nakil Planlama sayfasında bu kaydın satırı varsa onlar).
   * kayip: uygulamada bu alanları dolu olup yeni tabloda bulunmayan kayıtlar. */
  ES.ekAnahtar = function (r) {
    var u = ES.unitAnahtar(r.unit) || DT.fold(S(r.unit)).replace(/\s+/g, '') || 'ad:' + DT.fold(S(r.ad)).replace(/\s+/g, ' ').trim();
    return u + '|' + (isNum(r.talep) ? r.talep : S(r.talepTx).trim());
  };
  var ekVarMi = function (r, k) { return ES.TARIH[k] ? isNum(r[k]) : !ES.bos(r[k]); };
  var npVar = function (r) { return !!(r && r.nakil && r.nakil.length); };
  var kbVar = function (r) { return !!(root.KB && r && root.KB.dolu(r.kb)); };
  ES.ekDolu = function (r) { return npVar(r) || kbVar(r) || ES.EK.some(function (k) { return ekVarMi(r, k); }); };
  ES.ekKoru = function (eski, yeni) {
    var m = {}, korunan = 0, kayip = [];
    (eski || []).forEach(function (r) { if (ES.ekDolu(r)) { var k = ES.ekAnahtar(r); (m[k] = m[k] || []).push(r); } });
    (yeni || []).forEach(function (r) {
      var L = m[ES.ekAnahtar(r)];
      if (!L || !L.length) return;
      var e = L.shift(), d = false;
      ES.EK.forEach(function (k) {
        if (ekVarMi(r, k) || r[k + 'Tx'] || !ekVarMi(e, k)) return;
        r[k] = e[k]; d = true;
      });
      // nakil planları: yeni dosyada bu kaydın planı yoksa uygulamadakiler kalır
      if (!npVar(r) && npVar(e)) { r.nakil = e.nakil; d = true; }
      if (!kbVar(r) && kbVar(e)) { r.kb = e.kb; d = true; }   // kişi bilgileri
      if (d) korunan++;
    });
    Object.keys(m).forEach(function (k) { m[k].forEach(function (r) { kayip.push(r); }); });
    return { korunan: korunan, kayip: kayip };
  };

  /* ---------------- Donör süreci ve donör tipi istatistikleri ----------------
   * Kapsam diğer eşleşme istatistikleriyle aynı: talep tarihi başlangıç yılından bugüne olan, devretmediğimiz eşleşmeler.
   * yil verilirse sayılar, çapraz tablolar ve KBM / personel tabloları o talep yılına süzülür; yıl sütunlu tablolar hep bütün yılları gösterir.
   * Adım tarihleri: randevu (randevuT), numune (süreç Numune Alındı ya da sonrasındaysa konfirmasyon numunesinin alındığı gün), DTL teslim (dtlT).
   * Süre (sure): talep → randevu, randevu → numune, numune → DTL teslim, talep → DTL teslim (gün; tarihi olan ve sırası doğru kayıtlar).
   * Açık kayıt: süreci DTL’ye teslimden önceki bir adımda olan (Beklemede, Donör Randevu Alındı, Numune Alındı), sonucu (Durum) henüz girilmemiş eşleşme.
   * Aşama (asama): her adımda şu an kaç kayıt var, kaçı açık, açıkların bekleme süresi: o adımın tarihinden bugüne; adımın tarihi yoksa bir
   * önceki adımınkinden, o da yoksa talepten (bas: hangi tarihten sayıldığı). ulasan[i]: süreci girilen ve i. adıma ya da sonrasına ulaşan
   * (ulasan[0] süreci girilen). yas: açık kayıtların bekleme süresine göre dağılımı (her açık adım için bir satır). son12: bu ay dahil son
   * 12 ay (yıl süzgecinden bağımsız). */
  // Adı ES.YAS idi ve hasta yaşı listesini (Erişkin, Pediatrik) eziyordu: formda yaş yerine gün aralıkları çıkıyordu (1.0.130’da düzeltildi)
  ES.BEKLEME = [[0, 7, '0–7 gün'], [8, 14, '8–14 gün'], [15, 30, '15–30 gün'], [31, 60, '31–60 gün'], [61, Infinity, '61+ gün']];
  ES.ADIM_TARIH = ['talep', 'randevu', 'numune', 'dtl'];   // adımın tarihinin adı (aylık sayılar ve bekleme süresinin kaynağı)
  ES.surecTip = function (data, today, yil) {
    var K = data.kayitlar || [], Y = ES.yillar(data, today), son = DT.year(today), y0 = Y.length ? Y[0] : son, nY = Y.length;
    var nS = ES.SUREC.length, nT = ES.TIP.length, nA = nS - 1;   // nA: açık kalabilen adım sayısı (son adım DTL teslim)
    yil = yil && yil >= y0 && yil <= son ? +yil : 0;
    var dizi = function (n) { var o = []; for (var i = 0; i < n; i++) o.push(0); return o; };
    var mat = function (n, m) { var o = []; for (var i = 0; i < n; i++) o.push(dizi(m)); return o; };
    var sY = mat(nS + 1, nY), tY = mat(nT + 1, nY), cap = mat(nT + 1, nS + 1);
    var sr = function () { return { t: dizi(nY), n: dizi(nY), T: 0, N: 0 }; }, sure = { tr: sr(), rn: sr(), nd: sr(), td: sr() };
    var ekle = function (o, yi, g, say) { o.t[yi] += g; o.n[yi]++; if (say) { o.T += g; o.N++; } };
    var ayYil = yil || son, ay = { yil: ayYil, talep: dizi(12), randevu: dizi(12), numune: dizi(12), dtl: dizi(12) };
    var aydan = function (t) { if (!isNum(t)) return -1; var p = DT.parts(t); return p.y === ayYil ? p.m - 1 : -1; };
    var sonuc = ES.TIP.concat(['Girilmemiş']).map(function (ad) { return { ad: ad, n: 0, alindi: 0, nakil: 0, vaz: 0, ina: 0, dtl: 0 }; });
    var kbm = {}, pers = {}, acik = [], n = 0, ulasan = dizi(nS);
    var grup = function (m, ad) { return m[ad] || (m[ad] = { ad: ad, n: 0, s: dizi(nS + 1), t: dizi(nT + 1), acik: 0, acikY: 0, gT: 0, gN: 0 }); };
    // son 12 ay (bu ay dahil): yeni talep, randevu alınan, numunesi alınan, DTL'ye teslim edilen
    var bp = DT.parts(today), bAy = bp.y * 12 + bp.m - 1, son12 = { ad: [], talep: dizi(12), randevu: dizi(12), numune: dizi(12), dtl: dizi(12) };
    for (var q = 11; q >= 0; q--) { var ky = bAy - q; son12.ad.push(DT.AYLAR[ky % 12].slice(0, 3)); }
    son12.donem = DT.AYLAR[(bAy - 11) % 12] + ' ' + Math.floor((bAy - 11) / 12) + ' – ' + DT.AYLAR[bAy % 12] + ' ' + Math.floor(bAy / 12);
    var ay12 = function (t) { if (!isNum(t)) return -1; var p = DT.parts(t), i = 11 - (bAy - (p.y * 12 + p.m - 1)); return i >= 0 && i < 12 ? i : -1; };
    K.forEach(function (r) {
      if (!isNum(r.talep)) return;
      var ty = DT.year(r.talep);
      if (ty < y0 || ty > son || eqx(r.devir, 'Devir Yapılan GVM')) return;
      var yi = ty - y0, s = ES.surecNo(r), t = ES.tipNo(r), icinde = !yil || ty === yil;
      if (s < 0) s = nS;
      if (t < 0) t = nT;
      sY[s][yi]++; tY[t][yi]++;
      var rT = isNum(r.randevuT) ? r.randevuT : null, mT = s < nS ? ES.surecNumT(r) : null, dT = isNum(r.dtlT) ? r.dtlT : null;
      if (rT != null && rT >= r.talep) ekle(sure.tr, yi, rT - r.talep, icinde);
      if (rT != null && mT != null && mT >= rT) ekle(sure.rn, yi, mT - rT, icinde);
      if (mT != null && dT != null && dT >= mT) ekle(sure.nd, yi, dT - mT, icinde);
      if (dT != null && dT >= r.talep) ekle(sure.td, yi, dT - r.talep, icinde);
      var tarihler = { talep: r.talep, randevu: rT, numune: mT, dtl: dT };
      ES.ADIM_TARIH.forEach(function (k) { var a = aydan(tarihler[k]), b = ay12(tarihler[k]); if (a >= 0) ay[k][a]++; if (b >= 0) son12[k][b]++; });
      if (!icinde) return;
      n++; cap[t][s]++;
      var so = sonuc[t]; so.n++;
      if (eqx(r.nDurum, 'Alındı')) so.alindi++;
      if (eqx(r.durum, 'Nakil')) so.nakil++;
      if (ES.vazgectiMi(r)) so.vaz++;
      if (ES.inaktifMi(r)) so.ina++;
      if (s === nS - 1) so.dtl++;
      var kAd = ES.bos(r.kbm) ? 'KBM girilmemiş' : S(r.kbm).trim();
      for (var i = 0; i < ES.KBM.length; i++) if (eqx(kAd, ES.KBM[i])) { kAd = ES.KBM[i]; break; }
      var g1 = grup(kbm, kAd), g2 = grup(pers, ES.bos(r.pers) ? 'Personel girilmemiş' : S(r.pers).trim());
      g1.n++; g1.s[s]++; g1.t[t]++; g2.n++; g2.s[s]++; g2.t[t]++;
      if (s < nS) for (var u = 0; u <= s; u++) ulasan[u]++;
      if (dT != null && dT >= r.talep) { g1.gT += dT - r.talep; g1.gN++; g2.gT += dT - r.talep; g2.gN++; }
      if (s < nA && ES.bos(r.durum)) {
        // bekleme: bu adımın tarihinden; yoksa önceki adımlarınkinden (en yakını), o da yoksa talepten
        var bas = 'talep', basT = r.talep;
        for (var z = s; z >= 1; z--) { var zt = tarihler[ES.ADIM_TARIH[z]]; if (zt != null) { bas = ES.ADIM_TARIH[z]; basT = zt; break; } }
        acik.push({ r: r, s: s, t: t, bas: bas, gun: Math.max(0, today - basT) });
        g1.acik++; g2.acik++;
        if (t === nT - 1) { g1.acikY++; g2.acikY++; }
      }
    });
    var top = function (a) { return a.reduce(function (x, y) { return x + y; }, 0); };
    var satir = function (ad, v) { return { ad: ad, v: v, top: top(v) }; };
    var kolon = function (M, j) { return M.map(function (row) { return row[j]; }); };
    var j = yil ? yil - y0 : -1, al = function (v) { return j >= 0 ? v[j] : top(v); };
    var ort = function (o, ad) {
      return { ad: ad, v: o.t.map(function (x, i) { return o.n[i] ? x / o.n[i] : null; }), top: o.N ? o.T / o.N : null, n: o.N, nY: o.n };
    };
    var liste = function (m, bosAd) {
      return Object.keys(m).map(function (k) { return m[k]; }).filter(function (g) { return g.n - g.s[nS] || g.n - g.t[nT]; })
        .sort(function (a, b) { return (a.ad === bosAd) - (b.ad === bosAd) || (b.n - b.s[nS]) - (a.n - a.s[nS]) || a.ad.localeCompare(b.ad, 'tr'); });
    };
    acik.sort(function (a, b) { return (b.t < nT ? b.t : -1) - (a.t < nT ? a.t : -1) || b.gun - a.gun; });
    var sSay = sY.map(al), tSay = tY.map(al);
    sonuc.forEach(function (o) { o.vazOran = o.n ? o.vaz / o.n : null; o.dtlOran = o.n ? o.dtl / o.n : null; });
    // aşamalar: şu anki sayı, açık kayıtlar ve bekleme süreleri; bekleme süresine göre dağılım
    var asama = ES.SUREC.map(function (ad, i) { return { ad: ad, n: sSay[i], acik: 0, bekTop: 0, bekMax: 0, yuksek: 0 }; });
    var yas = { ad: ES.BEKLEME.map(function (z) { return z[2]; }), v: mat(nA, ES.BEKLEME.length) };
    acik.forEach(function (a) {
      var A = asama[a.s]; A.acik++; A.bekTop += a.gun; if (a.gun > A.bekMax) A.bekMax = a.gun; if (a.t === nT - 1) A.yuksek++;
      for (var z = 0; z < ES.BEKLEME.length; z++) if (a.gun >= ES.BEKLEME[z][0] && a.gun <= ES.BEKLEME[z][1]) { yas.v[a.s][z]++; break; }
    });
    asama.forEach(function (A) { A.bekOrt = A.acik ? A.bekTop / A.acik : null; });
    [kbm, pers].forEach(function (m) { Object.keys(m).forEach(function (k) { var g = m[k], gir = g.n - g.s[nS]; g.gir = gir; g.dtlOran = gir ? g.s[nS - 1] / gir : null; g.ort = g.gN ? g.gT / g.gN : null; }); });
    return {
      Y: Y, son: son, yil: yil, n: n,
      surec: ES.SUREC.map(function (ad, i) { return satir(ad, sY[i]); }), surecBos: satir('Girilmemiş', sY[nS]),
      surecTop: satir('TOPLAM', Y.map(function (_, i) { return top(kolon(sY, i)); })),
      tip: ES.TIP.map(function (ad, i) { return satir(ad, tY[i]); }), tipBos: satir('Girilmemiş', tY[nT]),
      tipTop: satir('TOPLAM', Y.map(function (_, i) { return top(kolon(tY, i)); })),
      say: { surec: sSay.slice(0, nS), surecBos: sSay[nS], surecGirilen: top(sSay.slice(0, nS)), tip: tSay.slice(0, nT), tipBos: tSay[nT], tipGirilen: top(tSay.slice(0, nT)) },
      capraz: cap, sonuc: sonuc, kbm: liste(kbm, 'KBM girilmemiş'), pers: liste(pers, 'Personel girilmemiş'),
      sure: [ort(sure.tr, 'Talep → randevu alındı'), ort(sure.rn, 'Randevu alındı → numune alındı'), ort(sure.nd, 'Numune alındı → DTL teslim'), ort(sure.td, 'Talep → DTL teslim')],
      ay: ay, acik: acik, acikYuksek: acik.filter(function (a) { return a.t === nT - 1; }).length,
      ulasan: ulasan, asama: asama, yas: yas, son12: son12,
      buAy: { talep: son12.talep[11], randevu: son12.randevu[11], numune: son12.numune[11], dtl: son12.dtl[11] }
    };
  };

  /* ---------------- Excel'e aktarma ---------------- */
  ES.MK_SAYFA = 'Mükerrer ve Çoklu';
  // mükerrer / çoklu eşleşme göstergeleri (ekran, rapor ve Excel aynı satırları kullanır)
  ES.mukerrerOzetSatir = function (MK) {
    var o = MK.ozet;
    return [['Eşleşme kaydı', o.kayit], ['Bağışçı (tekil Unit No)', o.donor], ['Mükerrer donör (birden çok eşleşmesi olan bağışçı)', o.mkDonor], ['Mükerrer eşleşme (bağışçının 2. ve sonraki eşleşmesi)', o.mkKayit],
      ['Çift kayıt şüphesi (fazla kayıt)', o.ciftFazla], ['Hasta kodu yazılı eşleşme', o.hastaKodlu], ['Hasta (tekil hasta kodu)', o.hasta],
      ['Çok eşleşmeli hasta', o.cokHasta], ['Birden çok bağışçısı eşleşen hasta', o.cokDonorlu]];
  };
  // o.kisi: “Kişi Bilgileri” sayfası (T.C. no, telefon, adres, kan grubu…) ve red açıklaması da yazılır; belirtilmezse yazılmaz
  // (dosya geri alınırken boş gelen alanlarda uygulamadaki değer kalır: ES.ekKoru)
  ES.exportXlsx = function (data, today, personel, o) {
    var X = root.XLSXIO, R = ES.stats(data, today), P = ES.personel(data, today, personel, DT.year(today)), ST = ES.surecTip(data, today, 0), MK = ES.mukerrer(data, today);
    var hd = function (a) { return a.map(function (v) { return { v: v, s: 2 }; }); }, dt = function (v) { return v == null ? '' : { v: v, s: 1 }; };
    var ana = [hd(['Sıra'].concat(ES.ALANLAR.map(function (a) { return a[1]; })))];
    (data.kayitlar || []).forEach(function (r, i) {
      ana.push([i + 1].concat(ES.ALANLAR.map(function (a) { return ES.TARIH[a[0]] ? (r[a[0]] != null ? dt(r[a[0]]) : S(r[a[0] + 'Tx'])) : /^(gvm|devir|devreden|devirYapilan)$/.test(a[0]) ? DT.khbm(r[a[0]]) : a[0] === 'red' ? ES.redDurum(r) : a[0] === 'durum' ? ES.sonuc(r) : a[0] === 'neden' ? ES.nedenAd(r.neden) : a[0] === 'redAc' && !(o && o.kisi) ? '' : S(r[a[0]]); })));
    });
    var yt = function (baslik, rows, tot, fmt) {
      var out = [[{ v: DT.khbm(baslik), s: 3 }], [], hd([''].concat(R.Y.map(String), ['TOPLAM']))];
      rows.concat(tot ? [tot] : []).forEach(function (r) { out.push([DT.khbm(r.ad)].concat(r.v.map(function (v) { return v == null ? '–' : fmt ? Math.round(v * 10) / 10 : v; }), [r.top == null ? '–' : fmt ? Math.round(r.top * 10) / 10 : r.top])); });
      out.push([]);
      return out;
    };
    var topl = function (a) { return a.reduce(function (x, y) { return x + y; }, 0); };
    var yuzde = function (r) { return { ad: r.ad + ' (%)', v: r.v.map(function (v) { return v == null ? null : v * 100; }), top: r.top == null ? null : r.top * 100 }; };
    var dvBolge = function (k) {
      return R.devir.bolge.concat([R.devir.bolgeSecilmemis]).filter(function (b) { return topl(b.gel) || topl(b[k]); })
        .map(function (b) { return { ad: b.ad, v: b[k], top: topl(b[k]) }; });
    };
    var liste = function (baslik, head, rows) { return [[{ v: baslik, s: 3 }], [], hd(head)].concat(rows.length ? rows : [['(kayıt yok)']], [[]]); };
    var ist = [].concat(
      yt('Yıllık eşleşme sayıları (devirle gelenler dahil, devrettiklerimiz hariç)', R.yillik, R.yillikTop),
      yt('Bölgelerden bize gelen eşleşme devirleri', R.gelen.concat([R.gelenSecilmemis]), R.gelenTop),
      yt('Bizim diğer bölgelere devrettiğimiz eşleşmeler', R.giden.concat([R.gidenSecilmemis]), R.gidenTop),
      yt('Yurt içi / yurt dışı eşleşme sayıları (Hasta Türü)', R.tur, R.turTop),
      yt('Bekleyen eşleşmeler (numune bekleniyor)', R.bekleyen, R.bekleyenTop),
      yt('Ortalama numune alım süresi (gün)', R.numune, R.numuneTop, true),
      yt('Vazgeçme sayıları', R.vazgecme, R.vazgecmeTop),
      yt('Sistem inaktivasyon sayıları', R.inaktivasyon, R.inaktivasyonTop),
      yt('Devir aldığımız bağışçılar (Devreden GVM): vazgeçme ve sistem inaktivasyonu', [R.devir.gelen, R.devir.vaz, R.devir.ina]),
      yt('Devir aldığımız bağışçılar: vazgeçme ve inaktivasyon oranı (%)', [yuzde(R.devir.vazOran), yuzde(R.devir.inaOran)], null, true),
      yt('Devir aldığımız bağışçılar: devreden bölgeye göre vazgeçme', dvBolge('vaz'), Object.assign({}, R.devir.vaz, { ad: 'TOPLAM' })),
      yt('Devir aldığımız bağışçılar: devreden bölgeye göre sistem inaktivasyonu', dvBolge('ina'), Object.assign({}, R.devir.ina, { ad: 'TOPLAM' })),
      liste('Devir aldığımız bağışçılar: vazgeçme / inaktivasyon nedenleri', ['Neden', 'Tür', 'Eşleşme'], R.devir.nedenler.map(function (n) { return [n.ad, n.tur || '–', n.n]; })),
      liste('Devir aldığımız bağışçıların durumu', ['Durum', 'Eşleşme', 'Oran (%)'], R.devir.durum.map(function (d) { return [d.ad, d.n, d.oran == null ? '–' : Math.round(d.oran * 1000) / 10]; })),
      yt('Personel bazlı yıllık görüşme sayısı', P.yillik.concat([P.girilmemis]), P.toplam),
      yt('Donör süreci (talep yılına göre; devrettiklerimiz hariç)', ST.surec.concat([ST.surecBos]), ST.surecTop),
      yt('Donör tipi (talep yılına göre; devrettiklerimiz hariç)', ST.tip.concat([ST.tipBos]), ST.tipTop),
      yt('Donör süreci süreleri (ortalama gün)', ST.sure, null, true),
      liste('Donör tipine göre süreç', ['Donör tipi'].concat(ES.SUREC, ['Girilmemiş', 'Toplam']),
        ES.TIP.concat(['Girilmemiş']).map(function (ad, i) { return [ad].concat(ST.capraz[i], [topl(ST.capraz[i])]); })),
      liste('Donör tipine göre sonuç', ['Donör tipi', 'Eşleşme', 'Numune alındı', 'DTL teslim edildi', 'Nakil', 'Vazgeçme', 'Sistem inaktivasyonu', 'Vazgeçme oranı (%)'],
        ST.sonuc.filter(function (o) { return o.n; }).map(function (o) { return [o.ad, o.n, o.alindi, o.dtl, o.nakil, o.vaz, o.ina, o.vazOran == null ? '–' : Math.round(o.vazOran * 1000) / 10]; })),
      root.ESN ? root.ESN.excel(data, today, yt, liste) : [],
      root.ESR ? root.ESR.excel(data, today, liste) : [],
      liste('Mükerrer ve çoklu eşleşme', ['Gösterge', 'Sayı'], ES.mukerrerOzetSatir(MK)),
      liste('Yıllara göre mükerrer eşleşme (bağışçının 2. ve sonraki eşleşmesi; çift kayıtlar hariç)', ['Yıl', 'Eşleşme', 'Mükerrer', 'Oran (%)'],
        MK.yil.concat([MK.yilTop]).map(function (o) { return [o.y, o.kayit, o.mk, o.kayit ? Math.round(o.mk / o.kayit * 1000) / 10 : '–']; })));
    // Mükerrer ve Çoklu: grupların kayıtları (bağışçının eşleşmeleri eskiden yeniye)
    var mk = [hd(['Tür', 'Grup', 'Sıra', 'Bağışçı Unit No', 'Bağışçının Adı-Soyadı', 'Hasta Kodu', 'Talep Tarihi', 'Numune Durumu', 'Durum', 'İlgilenen Personel', 'Not'])];
    var mkSatir = function (tur, grup, L) {
      L.forEach(function (r, i) {
        var z = MK.sira[r.id] || {};
        mk.push([tur, grup, i + 1, S(r.unit), S(r.ad), S(r.hasta), r.talep != null ? dt(r.talep) : S(r.talepTx), ES.bos(r.nDurum) ? '' : S(r.nDurum), ES.sonuc(r), ES.bos(r.pers) ? '' : S(r.pers),
          z.cift ? 'çift kayıt' : '']);
      });
    };
    MK.donor.forEach(function (g) { mkSatir('Mükerrer donör', g.unit || g.ad, g.L); });
    MK.hasta.forEach(function (g) { mkSatir('Çok eşleşmeli hasta', g.hk, g.L); });
    MK.cift.forEach(function (g) { mkSatir('Çift kayıt', g.unit || g.ad, g.L); });
    if (mk.length === 1) mk.push(['(kayıt yok)']);
    var w = [40].concat(R.Y.map(function () { return 8; }), [10]);
    // Nakil Planlama: kayıt sırasıyla, kaydın içinde ekrandaki sırayla (geri alınabilir: içe aktarırken kayda bağlanır)
    var np = [hd(['Sıra', 'Bağışçı Unit No', 'Bağışçının Adı-Soyadı', 'Talep Tarihi'].concat(ES.NP_ALANLAR.map(function (a) { return a[1]; }), ['Durum', 'Not', 'Giriş'],
      ES.IZIN_SUTUN.map(function (a) { return a[1]; })))], ns = 0;
    (data.kayitlar || []).forEach(function (r) {
      ES.npSirala(r.nakil || []).forEach(function (p) {
        np.push([++ns, S(r.unit), S(r.ad), r.talep != null ? dt(r.talep) : S(r.talepTx)].concat(ES.NP_ALANLAR.map(function (a) { return ES.NP_TARIH[a[0]] ? (isNum(p[a[0]]) ? dt(p[a[0]]) : '') : S(p[a[0]]); }),
          [p.iptal ? 'İptal' : 'Geçerli', S(p.not), ES.npGirisYaz(p.t, true)], ES.IZIN_SUTUN.map(function (a) {
            var k = a[0].split('.'), x = p.izin && p.izin[k[0]], v = x ? x[k[1]] : null;
            return ES.IZIN_TARIH[k[1]] ? (isNum(v) ? dt(v) : '') : S(v);
          })));
      });
    });
    return X.buildXlsxZ([
      { name: 'ANA TABLO', rows: ana, freezeRow: 1, filterRow: 1, cols: [6, 16, 24, 9, 22, 16, 18, 20, 20, 12, 10, 10, 14, 12, 12, 14, 14, 26, 30, 16, 40, 22, 14, 14, 14, 40, 16, 22, 18, 14, 14, 12, 14, 40] },
      { name: 'İstatistikler', rows: ist, cols: w },
      { name: ES.MK_SAYFA, rows: mk, freezeRow: 1, filterRow: 1, cols: [22, 18, 6, 16, 24, 14, 12, 16, 22, 18, 30] },
      { name: ES.NP_SAYFA, rows: np, freezeRow: 1, filterRow: 1, cols: [6, 16, 24, 12, 16, 14, 14, 14, 14, 20, 14, 14, 9, 30, 18].concat(ES.IZIN_SUTUN.map(function (a) { return /Tarihi$/.test(a[1]) ? 14 : /Adres/.test(a[1]) ? 34 : 22; })) }
    ].concat(o && o.kisi && root.KB ? [root.KB.sayfa(data.kayitlar)] : []));
  };

  root.ES = ES;
  if (typeof module !== 'undefined' && module.exports) module.exports = ES;
})(typeof window !== 'undefined' ? window : globalThis);
