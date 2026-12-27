/* Veri kaynağı (js/veri-kaynagi.js) testleri ve ekran görüntüleri için UYDURMA “KÖK HÜCRE VERİ KAYNAĞI” çalışma kitabı (yapı sürümü 2).
 * Türkiye dosyası ve 18 bölge dosyası aynı uydurma içerikten üretilir; kayıtlar birbirine bağlıdır:
 *   bağışçı kartı → eşleşme → ürün taşıma süreci → gider · hasta kartı → eşleşme, süreç
 * Bölge dosyasının kapsamı gerçek kaynağın kurallarıdır (bölgenin veritabanında gördüğü kayıtlar da bunlardır; js/postgres.js “bölge görünümü”):
 *   EŞLEŞME      SORUMLU · DEVREDEN (bağış bölgesi) · BAĞIŞÇININ GÜNCEL BÖLGESİ (kartındaki bölge) · BAĞLI SÜREÇ (bölgenin doğrudan gördüğü sürecin eşleşmesi)
 *   ÜRÜN TAŞIMA  TAKİP EDEN · KURYE · BAĞIŞÇININ BÖLGESİ · GİDERİNİ BÖLGENİN ÖDEDİĞİ SÜREÇ · BAĞLI EŞLEŞME (gördüğü eşleşmenin öbür süreci)
 *   GİDER        BÖLGENİN GİDERİ · BAĞLI SÜREÇ (takip ettiği ya da bağışçısı bölgeden olan sürecin başka bölgece ödenen gideri)
 *   bağışçı ve hasta kartları: bölgenin bağışçıları ve bu kayıtlarda geçenler · olaylar ve uyarılar: kaydı görülenler · kurye: bölgenin ve süreçlerde geçenler
 * Bu durumların her biri uydurma içerikte vardır: kartındaki bölgesi değişmiş bağışçı, başka bölgenin ödediği gider, başka bölgenin kuryesi, firma kuryesi.
 * Bütün adlar, numaralar ve tutarlar uydurmadır; T.C. kimlik numaraları kurala uyacak biçimde çalışırken hesaplanır (tcKur; uygulama kurala uymayanı almaz). Hesaplanan sütunlar, özet sayfaları, künye (DOSYA BİLGİSİ), ANA SAYFA
 * listesi, KONTROL sayfası, süreç olayları ve beklenen sayılar burada veri-kaynagi.js’ten bağımsız, düz kurallarla çıkarılır (dosyanın TANIMLAR
 * sayfasındaki tanımlar). Sayfa ve sütun adları gerçek veri kaynağının yapısıdır.
 * Node’da ve tarayıcıda kullanılır:
 *   VKOrnek(DT, XLSXIO, { bugun, boz }) → { turkiye(): ArrayBuffer, bolge(i): ArrayBuffer, ad, bolgeAd(i), b: beklenen, bugun }
 *   boz: 'satir' (eşleşmenin son satırı dosyada yok) · 'tutar' (bir gider tutarı değişmiş) · 'bag' (bir süreç olmayan eşleşmeye bağlı)
 *        'baslik' (temel bir sütunun adı farklı) · 'yapi' (yapı sürümü 3) · 'anahtar' (GİDER NO yineleniyor)
 */
(function (root) {
  'use strict';
  var VKSozluk = require('./vk-sozluk.js');
  // T.C. kimlik no kuralına uyan numara (99 ile başlayan 9 haneden; çalışırken hesaplanır, depoda liste olarak durmaz)
  function tcKur(n9) { var t = 0, c = 0, i; for (i = 0; i < 9; i++) { if (i % 2) c += +n9[i]; else t += +n9[i]; } var on = ((7 * t - c) % 10 + 10) % 10; return n9 + on + (t + c + on) % 10; }
  var KOD = ['AVR', 'BAK', 'BAN', 'BKD', 'DAK', 'DAN', 'DKD', 'EGE', 'GAN', 'GBA', 'GDO', 'GEG', 'GMR', 'IAN', 'KMR', 'OAK', 'OAN', 'OKD'];
  var AD = ['AVRUPA', 'BATI AKDENİZ', 'BATI ANADOLU', 'BATI KARADENİZ', 'DOĞU AKDENİZ', 'DOĞU ANADOLU', 'DOĞU KARADENİZ', 'EGE', 'GÜNEY ANADOLU', 'GÜNEY BATI ANADOLU', 'GÜNEY DOĞU', 'GÜNEY EGE', 'GÜNEY MARMARA',
    'İÇ ANADOLU', 'KUZEY MARMARA', 'ORTA AKDENİZ', 'ORTA ANADOLU', 'ORTA KARADENİZ'];
  var GNM_AD = 'GENEL MÜDÜRLÜK (KAN HİZMETLERİ)';
  var AY_AD = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  // kayıt ve kişi sayfalarının sütunları (gerçek veri kaynağındaki sıra ve yazımla)
  var BASLIK = {
    es: ['EŞLEŞME NO', 'BAĞIŞÇI NO', 'BAĞIŞÇI ADI SOYADI', 'HASTA KODU', 'HASTA TÜRÜ', 'TALEP TARİHİ', 'TALEP YILI',
      'BAĞIŞ BÖLGESİ', 'BAĞLI KBM / BKM', 'BAĞIŞ MERKEZİ YERİ', 'DEVİR DURUMU', 'DEVREDEN BÖLGE', 'DEVİR YAPILAN BÖLGE', 'DEVİR TARİHİ',
      'SORUMLU BÖLGE KODU', 'SORUMLU BÖLGE', 'NUMUNE TARİHİ', 'NUMUNE DURUMU', 'DTL TESLİM TARİHİ', 'DURUM', 'VAZGEÇME / İNAKTİVASYON NEDENİ',
      'RED DURUMU', 'GEÇİCİ RED SÜRESİ (AY)', 'DURUM TARİHİ', 'GEÇİCİ RED BİTİŞ (HESAP)', 'NOTLAR', 'CİNSİYET (KAYIT)', 'DOĞUM YILI (KAYIT)',
      'NÜFUSA KAYITLI İL (KAYIT)', 'BAĞIŞÇI YAŞI', 'BAĞIŞÇININ KAÇINCI EŞLEŞMESİ', 'HASTANIN KAÇINCI EŞLEŞMESİ', 'NUMUNE ALIM SÜRESİ (GÜN)', 'NUMUNE-DTL SÜRESİ (GÜN)', 'EŞLEŞME SON DURUMU',
      'ÜRÜN TAŞIMA SÜREÇ SAYISI', 'SON SÜREÇ NO', 'ÜRÜN TAŞIMA SON DURUMU', 'YÖNTEM', 'ULAŞILAN AŞAMA', 'GENEL SON DURUM', 'SÜREÇ GİDERİ (TL)',
      'HASTA KODU (KAYNAKTAKİ YAZIM)', 'BÖLGE İLİŞKİSİ', 'SAYIMA GİRER', 'VERİ KONTROL', 'KAYNAK SATIR'],
    mih: ['SÜREÇ NO', 'BAĞIŞÇI NO', 'BAĞIŞÇI ADI SOYADI', 'HASTA KODU', 'EŞLEŞME NO', 'EŞLEŞME BAĞI', 'AYNI BAĞIŞÇI SÜREÇ SIRASI',
      'YURT İÇİ/DIŞI', 'YÖNTEM', 'BAĞIŞÇININ ADRES İLİ', 'TALEBİN GELDİĞİ TARİH', 'TALEP ÇEŞİDİ', 'SÜRECİ TAKİP EDEN KHBM', 'TOPLAMA (AFEREZ) MERKEZİ',
      'TOPLAMA (AFEREZ) MERKEZİ İLİ', 'REVİZE TM', 'ŞEHİR İÇİ/DIŞI', 'SK TARİHİ', 'SK GİDİLDİ Mİ?', 'SK İPTAL/ERTELEME/VAZGEÇME', 'SK İPTAL/ERTELEME/VAZGEÇME NEDENİ',
      'REVİZE SK TARİHİ', 'REVİZE SK GİDİLDİ Mİ?', 'REVİZE SK İPTAL/ERTELEME/VAZGEÇME', 'REVİZE SK İPTAL/ERTELEME/VAZGEÇME NEDENİ', 'SON SK TARİHİ', 'BAĞIŞÇI VAZGEÇME TARİHİ', 'SAĞLIK DEĞERLENDİRME SONUCU',
      'DURUMUN NEDENİ', 'IDM TEKRARI', 'NUMUNE TESLİMİ - NAKİL MERKEZİ', 'NUMUNE TESLİMİ - HALK SAĞLIĞI', 'NUMUNE TESLİMİ - KIZILAY', 'GCSF BAŞLAMA TARİHİ', 'ÜRÜN TOPLAMA TARİHİ',
      'ÜRÜN TOPLAMA ERTELEME/İPTAL', 'ÜRÜN TOPLAMA ERTELEME/İPTAL NEDENİ', 'REVİZE ÜRÜN TOPLAMA TARİHİ', 'REVİZE ÜRÜN TOPLAMA ERTELEME/İPTAL', 'İKİNCİ GÜN ÜRÜN TOPLAMA TARİHİ', 'ÜRÜN TAŞIMA TARİHİ', 'BÖLGE ADI',
      '1. KURYE', '2. KURYE (TESLİM EDEN)', 'NAKİL MERKEZİ İLİ', 'TESLİM NAKİL MERKEZİ', 'TOPLAMA DURUMU', 'TESLİM TARİHİ', 'TESLİM DURUMU',
      'ÜRÜN TAŞIMA ŞEHİR İÇİ/DIŞI', 'VASITA', 'NOTLAR', 'SON DURUM', 'SON DURUM GRUBU', 'TAKİP EDEN BÖLGE KODU', 'KURYE BÖLGE KODU',
      'BAĞIŞÇI SORUMLU BÖLGE KODU', 'GEÇERLİ TOPLAMA MERKEZİ', 'TALEP YILI', 'SÜREÇ GİDERİ (TL)', 'GİDER KAYIT SAYISI', 'HASTA KODU (KAYNAKTAKİ YAZIM)', 'BAĞIŞÇI NO (KAYNAKTAKİ YAZIM)',
      'BÖLGE İLİŞKİSİ', 'SAYIMA GİRER', 'VERİ KONTROL', 'KAYNAK SATIR'],
    mali: ['GİDER NO', 'KAYNAK SIRA NO', 'TARİH', 'YIL', 'AY', 'BÖLGE KODU', 'BÖLGE',
      'FONKSİYON', 'HARCAMA KALEMİ', 'GİDER TÜRÜ', 'HESAP KODU', 'KİŞİ', 'BAĞIŞÇI İSMİ (KAYNAK)', 'BAĞIŞÇI NO',
      'BAĞIŞÇI ADI SOYADI', 'SÜREÇ NO', 'EŞLEŞME NO', 'HASTA KODU', 'BAĞ GÜVENİ', 'BAĞ AÇIKLAMASI', 'REFAKATÇİ DURUMU',
      'KONAKLAMA GÜN SAYISI', 'TUTAR (TL)', 'EK NOT', 'BÖLGE İLİŞKİSİ', 'SAYIMA GİRER', 'VERİ KONTROL', 'KAYNAK SATIR'],
    bagisci: ['BAĞIŞÇI NO', 'AD SOYAD', 'T.C. KİMLİK NO', 'CİNSİYET', 'DOĞUM TARİHİ', 'DOĞUM YILI', 'DOĞUM YERİ',
      'NÜFUSA KAYITLI İL', 'ÖĞRENİM DURUMU', 'MESLEK', 'BAĞLI KBM / BKM', 'KBM İLİ', 'BÖLGE KODU', 'BÖLGE',
      'TOPLAM KAN BAĞIŞI (ADET)', 'SON KAN BAĞIŞI TARİHİ', 'BİLGİ İŞLEM KAYDI', 'EŞLEŞME SAYISI', 'EŞLEŞEN HASTA SAYISI', 'İLK TALEP TARİHİ', 'SON TALEP TARİHİ',
      'NUMUNE ALINAN EŞLEŞME', 'DTL TESLİM EDİLEN EŞLEŞME', 'SON EŞLEŞME NO', 'SON EŞLEŞME DURUMU', 'KALICI RED', 'SON RED DURUMU', 'SON RED TARİHİ',
      'GEÇİCİ RED BİTİŞ (HESAP)', 'ÜRÜN TAŞIMA SÜREÇ SAYISI', 'TOPLANAN ÜRÜN', 'TESLİM EDİLEN ÜRÜN', 'SON SÜREÇ NO', 'SON SÜREÇ DURUMU', 'SON ÜRÜN TESLİM TARİHİ',
      'GİDER KAYIT SAYISI', 'TOPLAM GİDER (TL)', 'KONAKLAMA GÜN SAYISI', 'ULAŞILAN AŞAMA', 'GENEL SON DURUM', 'UYARI SAYISI'],
    hasta: ['HASTA KODU', 'KOD TÜRÜ', 'HASTA TÜRÜ', 'KAYNAK', 'EŞLEŞME SAYISI', 'EŞLEŞEN BAĞIŞÇI SAYISI', 'İLK TALEP TARİHİ',
      'SON TALEP TARİHİ', 'NUMUNE ALINAN', 'DTL TESLİM EDİLEN', 'NAKİL SÜRECİNE ALINAN', 'REZERVE', 'SERBEST', 'BAĞIŞÇI VAZGEÇTİ',
      'İNAKTİVASYON / İPTAL', 'SONUCU GİRİLMEMİŞ EŞLEŞME', 'ÜRÜN TAŞIMA SÜREÇ SAYISI', 'ÜRÜN TESLİM EDİLDİ', 'YURT DIŞINA GÖNDERİLDİ', 'SÜREÇ DEVAM EDİYOR', 'TOPLANMADAN SONLANDI',
      'SÜREÇ SONUCU GİRİLMEMİŞ', 'YURT İÇİ/DIŞI', 'YÖNTEM', 'SON NAKİL MERKEZİ', 'NAKİL MERKEZİ İLİ', 'İLK ÜRÜN TESLİM TARİHİ', 'SON ÜRÜN TESLİM TARİHİ',
      'SORUMLU BÖLGE SAYISI', 'SORUMLU BÖLGELER', 'BAĞIŞÇI GİDERİ (TL)', 'ULAŞILAN AŞAMA', 'UYARI SAYISI']
  };
  var EK = {
    'BÖLGE': ['BÖLGE KODU', 'BÖLGE', 'TÜR', 'SIRA', 'EŞLEŞME TABLOSUNDAKİ ADI', 'ÜRÜN TAŞIMA TABLOSUNDAKİ ADI', 'MALİ İŞLER TABLOSUNDAKİ ADI', 'BÖLGE KAN MERKEZİ (BKM)', 'BAĞLI MERKEZ SAYISI', 'BAĞLI MERKEZLER', 'TOPLAMA MERKEZİ İLLERİ',
      'KAYITLARDA İLK YIL', 'BAĞIŞÇI SAYISI', 'EŞLEŞME SAYISI', 'ÜRÜN TAŞIMA SÜREÇ SAYISI', 'BAĞIŞÇISI BÖLGEDEN SÜREÇ SAYISI', 'TAŞINAN ÜRÜN (KURYE)', 'TOPLAM GİDER (TL)'],
    'KBM': ['KBM / BKM', 'TÜR', 'İL', 'BÖLGE KODU', 'BÖLGE', 'ÖNCEKİ BÖLGE', 'BÖLGE DEĞİŞİM YILI', 'EŞLEŞMEDEKİ YER ADI', 'BAĞIŞÇI SAYISI', 'EŞLEŞME SAYISI'],
    'BÖLGE ÖZET': ['SATIR TÜRÜ', 'BÖLGE KODU', 'BÖLGE', 'YIL', 'EŞLEŞME', 'NUMUNE ALINDI', 'NUMUNE ALINMADI', 'NUMUNE BEKLEYEN', 'DTL TESLİM', 'DEVİR ALINAN', 'DEVİR VERİLEN', 'NAKİL SÜRECİNE ALINAN', 'REZERVE', 'SERBEST', 'BAĞIŞÇI VAZGEÇTİ',
      'SİSTEM İNAKTİVASYONU', 'BAĞIŞÇI KAYNAKLI İPTAL / İNAKTİVASYON', 'ORT. NUMUNE ALIM SÜRESİ (GÜN)', 'ÜRÜN TAŞIMA SÜRECİ', 'ÜRÜN TESLİM EDİLDİ', 'YURT DIŞINA GÖNDERİLDİ', 'SÜREÇ DEVAM EDİYOR', 'TOPLANMADAN SONLANDI', 'SÜREÇ SONUCU GİRİLMEMİŞ',
      'TAŞINAN ÜRÜN (KURYE)', 'BAĞIŞÇISI BÖLGEDEN SÜREÇ', 'BAĞIŞÇISI BÖLGEDEN TOPLANAN ÜRÜN', 'TOPLAM GİDER (TL)', 'KAZANIM GİDERİ (TL)', 'MİHMANDARLIK GİDERİ (TL)', 'ÜRÜN TAŞIMA GİDERİ (TL)', 'BAĞIŞÇI GİDERİ (TL)', 'PERSONEL GİDERİ (TL)'],
    'AYLIK GÖSTERGE': ['YIL', 'AY', 'AY ADI', 'DÖNEM', 'EŞLEŞME TALEBİ', 'NUMUNE ALINAN', 'DTL TESLİM', 'ÜRÜN TAŞIMA TALEBİ', 'SAĞLIK KONTROLÜNE GİDEN BAĞIŞÇI', 'YURT İÇİ ÜRÜN TAŞIMA', 'YURT DIŞI ÜRÜN TOPLAMA', 'KAZANIM GİDERİ (TL)',
      'MİHMANDARLIK GİDERİ (TL)', 'ÜRÜN TAŞIMA GİDERİ (TL)', 'TOPLAM GİDER (TL)', 'TIBBİ SARF (TL)', 'RAPOR: YURT İÇİ ÜRÜN TAŞIMA', 'RAPOR: YURT DIŞI ÜRÜN TOPLAMA', 'RAPOR: MİHMANDARLIK BAĞIŞÇI', 'RAPOR: KAZANIM BAĞIŞÇI SAYISI', 'RAPOR: EŞLEŞME SAYISI',
      'FARK: YURT İÇİ', 'FARK: YURT DIŞI', 'FARK: MİHMANDARLIK', 'FARK: EŞLEŞME', '1 ÜRÜN TAŞIMA ORT. MALİYETİ (TL)', '1 BAĞIŞÇI MİHMANDARLIK ORT. MALİYETİ (TL)', '1 BAĞIŞÇI KAZANIM MALİYETİ (TL)'],
    'GELİR': ['GELİR NO', 'TARİH', 'YIL', 'AY', 'FONKSİYON', 'TÜP BAŞI BEDEL (TL)', 'TESLİM EDİLEN TÜP SAYISI', 'KAZANIM TUTARI (TL)', 'MİHMANDARLIK TUTARI (TL)', 'TUTAR (TL)', 'AÇIKLAMA'],
    'BÜTÇE': ['YIL', 'YILIN BÜTÇESİ (TL)', 'TOPLAM GELİR (TL)', 'KAZANIM GELİRİ (TL)', 'MİHMANDARLIK GELİRİ (TL)', 'TOPLAM GİDER (TL)', 'GELİR - GİDER (TL)', 'BAKANLIKTAN BEKLENEN TUTAR (TL)', 'TIBBİ SARF (TL)', 'TÜP HEDEFİ', 'TESLİM EDİLEN TÜP',
      'KALAN TÜP', 'TAHMİN: KAZANIM (TL)', 'TAHMİN: MİHMANDARLIK (TL)', 'TAHMİN: ÜRÜN TAŞIMA (TL)', 'TAHMİN: ÖNGÖRÜLEMEYEN (TL)', 'TAHMİN: TIBBİ SARF (TL)', 'TAHMİNİ GİDER (TL)', 'NOT'],
    'TIBBİ SARF': ['YIL', 'AY', 'AY ADI', 'MALZEME', 'BİRİM FİYAT', 'KUR CİNSİ', 'KUR', 'TL KARŞILIĞI', 'ADET', 'TOPLAM (TL)', 'AÇIKLAMA', 'KAZANIM BAĞIŞÇI SAYISI', 'EŞLEŞME SAYISI'],
    'HARCAMA KALEMİ': ['GİDER TÜRÜ', 'HESAP KODU', 'AÇIKLAMA', 'HARCAMA KALEMİ', 'FARKLI KALEMLE YAZILAN KAYIT', 'KİŞİ', 'FONKSİYONLAR', 'YILLAR', 'KAYIT SAYISI', 'TOPLAM TUTAR (TL)'],
    'TOPLAMA MERKEZİ': ['TOPLAMA MERKEZİ', 'İL', 'TAKİP EDEN BÖLGE KODU', 'TAKİP EDEN BÖLGE', 'SÜREÇ SAYISI', 'TOPLANAN ÜRÜN', 'İLK PLANDA SEÇİLEN SÜREÇ'],
    'NAKİL MERKEZİ': ['NAKİL MERKEZİ', 'İL', 'SÜREÇ SAYISI', 'TESLİM EDİLEN ÜRÜN', 'HASTA SAYISI'],
    'KURYE': ['KURYE', 'BÖLGE KODU', 'BÖLGE', '1. KURYE OLARAK TAŞIMA', '2. KURYE OLARAK TESLİM', 'İLK TAŞIMA TARİHİ', 'SON TAŞIMA TARİHİ'],
    'TARİH': ['TARİH', 'YIL', 'AY', 'AY ADI', 'ÇEYREK', 'DÖNEM', 'HAFTA', 'GÜN', 'GÜN ADI', 'HAFTA SONU'],
    'LİSTELER': ['TABLO', 'SÜTUN', 'DEĞER', 'KAYIT SAYISI'],
    'DOSYA BİLGİSİ': ['ANAHTAR', 'DEĞER', 'AÇIKLAMA'],
    'VERİ UYARILARI': ['UYARI NO', 'ÖNEM', 'TABLO', 'KAYIT NO', 'UYARI TÜRÜ', 'AÇIKLAMA', 'MEVCUT DEĞER', 'ÖNERİLEN DEĞER', 'BAĞIŞÇI NO', 'HASTA KODU', 'BÖLGE KODU', 'KAYNAK', 'KAYNAK SATIR'],
    'DEĞİŞİKLİK KAYDI': ['DEĞİŞİKLİK NO', 'TÜR', 'TABLO', 'KAYIT NO', 'SÜTUN', 'ESKİ DEĞER', 'YENİ DEĞER', 'KURAL', 'DAYANAK', 'BAĞIŞÇI NO', 'HASTA KODU', 'KAYNAK', 'KAYNAK SATIR'],
    'SÖZLÜK': ['TABLO', 'EXCEL TABLO ADI', 'SIRA', 'SÜTUN', 'VERİ TÜRÜ', 'ANAHTAR / BAĞLANTI', 'AÇIKLAMA', 'KAYNAK'],
    'TANIMLAR': ['KAVRAM', 'TANIM VE KURAL'],
    'İLİŞKİLER': ['İLİŞKİ NO', 'ÇOK TARAF: TABLO', 'ÇOK TARAF: SÜTUN', 'TEK TARAF: TABLO', 'TEK TARAF: SÜTUN', 'TÜR', 'POWER BI', 'AÇIKLAMA', 'KARŞILIĞI OLMAYAN DEĞER'],
    'SÜREÇ OLAYLARI': ['BAĞIŞÇI NO', 'HASTA KODU', 'BAĞIŞÇI OLAY SIRASI', 'OLAY TARİHİ', 'OLAY KODU', 'BÖLÜM', 'OLAY', 'SONUÇ', 'AYRINTI', 'TUTAR (TL)', 'BÖLGE KODU', 'EŞLEŞME NO', 'SÜREÇ NO', 'GİDER NO']
  };
  var OLAY = { 10: ['EŞLEŞME', 'Eşleşme talebi'], 15: ['EŞLEŞME', 'Bölge devri'], 20: ['EŞLEŞME', 'Konfirmasyon numunesi'], 30: ['EŞLEŞME', 'DTL teslimi'], 40: ['EŞLEŞME', 'Eşleşme durumu'], 50: ['MİHMANDARLIK', 'Ürün taşıma talebi'],
    60: ['MİHMANDARLIK', 'Sağlık kontrolü'], 62: ['MİHMANDARLIK', 'Revize sağlık kontrolü'], 68: ['MİHMANDARLIK', 'Bağışçı vazgeçti'], 70: ['MİHMANDARLIK', 'GCSF başlangıcı'], 80: ['MİHMANDARLIK', 'Ürün toplama (ilk plan)'],
    82: ['MİHMANDARLIK', 'Ürün toplama (revize plan)'], 84: ['MİHMANDARLIK', 'Ürün toplama 2. gün'], 90: ['ÜRÜN TAŞIMA', 'Ürün toplandı, yola çıktı'], 95: ['ÜRÜN TAŞIMA', 'Ürün teslimi'], 97: ['MİHMANDARLIK', 'Süreç toplanmadan sonlandı'],
    99: ['MALİ İŞLER', 'Bağışçı gideri'] };
  var ASAMA = ['', '1 - Eşleşme talebi', '2 - Numune alındı', '3 - DTL teslim edildi', '4 - Nakil / ürün taşıma süreci', '5 - Ürün toplandı', '6 - Ürün teslim edildi'];

  function VKOrnek(DT, X, o) {
    o = o || {};
    var bugun = o.bugun || DT.serial(2026, 12, 22), boz = o.boz || '', i, j;
    var yil = function (t) { return DT.parts(t).y; }, ayNo = function (t) { return DT.parts(t).m; };
    var r2 = function (v) { return Math.round(v * 100) / 100; };
    var tohum = 20261224, rnd = function (n) { tohum = (tohum * 1103515245 + 12345) % 2147483648; return Math.floor(tohum / 2147483648 * n); };
    var harf = function (n) { var t = ''; do { t = 'ABCDEFGHIJ'.charAt(n % 10) + t; n = Math.floor(n / 10); } while (n); return t; };
    var KBM = DT.MERKEZLER.map(function (r) { return (DT.MERKEZ_KBM[r[2]] || ['UYDURMA KBM']).slice(); });
    var pers = function (b, k) { return 'UYDURMA PERSONEL ' + (b + 1) + '-' + (k + 1); };
    var bolgeKod = function (b) { return b === 18 ? 'GNM' : KOD[b]; }, bolgeAd = function (b) { return b === 18 ? GNM_AD : AD[b]; };
    // t gününe ay ekler: tam aylar takvimle (ayın son gününe sığdırılır), kesir 30,4 günle (dosyanın GEÇİCİ RED BİTİŞ tanımı)
    var ayEkle = function (t, ay) {
      var tam = Math.floor(ay), p = DT.parts(t), y = p.y, m = p.m + tam; while (m > 12) { m -= 12; y++; }
      var son = [31, (y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
      return DT.serial(y, m, Math.min(p.d, son)) + Math.round((ay - tam) * 30.4);
    };

    /* ---------------- 1. içerik: bağışçılar, hastalar, eşleşmeler, süreçler, giderler ---------------- */
    var NE = 540, ND = 520, NH = 510, EKB = 60, don = [], has = [], es = [], mih = [], gd = [];
    // T.C. kimlik no: uydurma ve geçersiz (son hanesi tek: gerçek bir numara olamaz)
    for (i = 0; i < ND + EKB; i++) {
      var dy = 1975 + (i % 28), bi0 = i % 18, yokBI = i < ND && i % 53 === 5;   // yokBI: eşleşmede olup Bilgi İşlem listesinde olmayan bağışçı
      var guncel = i < ND && i % 23 === 6 ? (bi0 + 7) % 18 : bi0;   // taşınmış bağışçı: kartındaki (güncel) bölge, bağışın yapıldığı bölgeden başka
      don.push({ d: i, no: 'T00' + String(1220000000 + i * 7919), ad: 'UYDURMA BAĞIŞÇI ' + i, tc: yokBI ? '' : tcKur('99' + String(1000000 + i * 37).slice(-7)), cins: i % 3 ? 'Erkek' : 'Kadın', dy: dy,
        dogT: yokBI ? null : DT.serial(dy, 1 + (i % 12), 1 + (i % 27)), dogYer: yokBI ? '' : 'UYDURMA YER ' + (i % 9), nufus: 'UYDURMA İL ' + (i % 7), ogr: yokBI ? '' : ['Lise', 'Üniversite', 'İlköğretim'][i % 3],
        meslek: yokBI ? '' : 'UYDURMA MESLEK ' + (i % 11), b: guncel, bEs: bi0, kbm: KBM[bi0][Math.floor(i / 18) % KBM[bi0].length], kbmIl: DT.MERKEZLER[bi0][3], kan: yokBI ? null : 1 + (i % 14),
        sonKan: !yokBI && i % 5 ? DT.serial(2025, 1 + (i % 12), 3) : null, bi: yokBI ? 'YOK' : 'VAR', es: [], mih: [], gd: [], uyari: 0 });
    }
    for (i = 0; i < NH; i++) {
      var adli = i % 90 === 7;   // “hasta kodu” yerine ad soyad yazılmış eski kayıt (rakamsız yazı)
      has.push({ h: i, kod: adli ? 'UYDURMA HASTA ' + harf(i) : 'UY' + (10000 + i) + 'P', kodTur: adli ? 'AD SOYAD' : 'KOD', tur: ['TC Vatandaşı', 'Yurt Dışı', 'TC Vatandaşı', 'Sağlık Turizmi'][i % 4], es: [], mih: [], uyari: 0 });
    }
    for (i = 0; i < NE; i++) {
      var D = don[i < ND ? i : i - ND], P = has[i < NH ? i : i - NH], bi = D.bEs, talep = DT.serial(2024, 2, 1) + Math.floor(i * 1040 / NE), m = rnd(12);
      var nd = m < 7 ? 'Alındı' : i % 4 === 1 && talep > bugun - 120 ? 'Beklemede' : 'Alınmadı';   // son dört ayın bir bölümünde numune bekleniyor
      var ntar = nd === 'Alındı' ? talep + 2 + (i % 8) : nd === 'Alınmadı' ? talep + 10 : null, dtl = nd === 'Alındı' && rnd(5) ? ntar + 3 : null;
      var durum = '', neden = '', red = '', sure = null, devir = rnd(7) === 3, hedef = (bi + 1 + rnd(17)) % 18;
      if (dtl != null) durum = ['Nakil', 'Nakil', 'Nakil', 'Rezerve', 'Serbest', '', ''][rnd(7)];
      else if (nd === 'Alınmadı') {
        durum = ['Sistem İnaktivasyonu', 'Bağışçı Vazgeçti', 'Bağışçı Kaynaklı İptal'][i % 3]; neden = durum === 'Sistem İnaktivasyonu' ? 'Tıbbi Red' : 'Aile Baskısı';
        if (durum === 'Sistem İnaktivasyonu') { red = i % 2 ? 'Kalıcı Red' : 'Geçici Red'; if (red === 'Geçici Red') sure = i % 4 ? 6 : 1.5; }
      }
      var e = { i: i, no: i + 1, d: D, h: P, bi: bi, talep: talep, tyil: yil(talep), nd: nd, ntar: ntar, dtl: dtl, durum: durum, neden: neden, red: red, sure: sure, dtarih: durum ? talep + 25 : null, devir: devir, hedef: devir ? hedef : -1,
        sorumlu: devir ? hedef : bi, devirT: devir ? talep + 1 : null, not: 'UYDURMA NOT ' + i, mih: [], kontrol: i % 97 === 11 ? 'Numune tarihi hafta sonuna denk geliyor; Bağlı merkez kaynakta farklı yazılmış' : 'UYGUN' };
      e.esSon = durum ? durum : dtl != null ? 'DTL Teslim - Sonuç Bekleniyor' : nd === 'Alındı' ? 'Numune Alındı - DTL Teslim Bekleniyor' : nd === 'Beklemede' ? 'Numune Bekleniyor' : 'Numune Alınmadı - Sonuç Girilmemiş';
      e.redBitis = red === 'Geçici Red' ? ayEkle(e.dtarih, sure) : null;
      es.push(e); D.es.push(e); P.es.push(e);
    }
    // ürün taşıma süreçleri: durumu Nakil olan her eşleşmenin bir süreci (süreci, eşleşmeyi yürüten bölge takip eder)
    var sonDurum = function (p) {
      if (p.teslim) return 'TESLİM EDİLDİ';
      if (p.toplandi) return p.yd ? 'YURT DIŞINA GÖNDERİLDİ' : 'TESLİM BEKLENİYOR';
      if (p.sds && p.sds !== 'UYGUN') return p.sds;
      if ((p.rtop != null ? p.rtie : p.tie) === 'İPTAL') return 'İPTAL';
      var enb = Math.max(p.rtop || 0, p.top || 0);
      return enb && enb < bugun ? 'SONUÇ GİRİLMEMİŞ' : 'SÜREÇ DEVAM EDİYOR';
    };
    var grupAd = function (s) { return s === 'TESLİM EDİLDİ' || s === 'YURT DIŞINA GÖNDERİLDİ' ? 'TAMAMLANDI' : s === 'TESLİM BEKLENİYOR' || s === 'SÜREÇ DEVAM EDİYOR' ? 'DEVAM EDİYOR' : s === 'SONUÇ GİRİLMEMİŞ' ? 'VERİ EKSİK' : 'TOPLANMADAN SONLANDI'; };
    var sira = 0;
    // mt: talebin geldiği gün · kSabit: sürecin gidişi (verilmezse sıradan)
    var surecEkle = function (e, mt, kSabit) {
      var b = e.sorumlu, k = kSabit != null ? kSabit : sira % 8, sk = mt + 10 + (sira % 5), top = sk + 22 + (sira % 6), yd = sira % 6 === 5, skGecti = sk < bugun, gelecek = top >= bugun;
      // k: 0–4 toplanır · 5 aferez merkezi reddi · 6 toplama ertelendi · 7 bağışçı vazgeçti
      var toplandi = k <= 4 && !gelecek, kb = sira % 4 !== 3 ? b : (b + 1) % 18, firma = toplandi && yd && sira % 12 === 5;
      var p = { sira: sira, no: sira + 1, e: e, d: e.d, h: e.h, b: b, k: k, talep: mt, tyil: yil(mt), sk: sk, skGecti: skGecti, rsk: sira % 13 === 9 ? sk + 4 : null, yd: yd,
        sds: !skGecti ? '' : (k <= 4 || k === 6) ? 'UYGUN' : k === 5 ? 'AFEREZ MERKEZİ REDDİ' : 'BAĞIŞÇI VAZGEÇTİ', vazT: k === 7 && skGecti ? sk + 3 : null,
        top: top, tie: k === 5 || k === 7 ? 'İPTAL' : k === 6 ? 'ERTELEME' : '', rtop: k === 6 && sira % 16 === 6 ? top + 20 : null, rtie: '', top2: toplandi && sira % 9 === 2 ? top + 1 : null,
        toplandi: toplandi, gcsf: toplandi ? top - 4 : null, tasT: toplandi ? top : null, teslim: toplandi && !yd, teslimT: toplandi && !yd ? top + (sira % 3 === 2 ? 1 : 0) : null,
        kb: toplandi ? (firma ? 19 : kb) : -1, kurye: toplandi && !yd ? pers(kb, sira % 3) : firma ? 'UYDURMA FİRMA KURYESİ' : '', tm: 'UYDURMA AFEREZ MERKEZİ ' + (b + 1) + (sira % 2 ? 'B' : 'A'), rtm: sira % 17 === 4 ? 'UYDURMA AFEREZ MERKEZİ ' + (b + 1) + 'C' : '',
        nm: toplandi ? 'UYDURMA NAKİL MERKEZİ ' + (sira % 6) : '', nmIl: toplandi ? (yd ? 'YURT DIŞI' : 'UYDURMA ŞEHİR ' + (sira % 4)) : '', vasita: toplandi && !yd ? (sira % 2 ? 'KARAYOLU' : 'HAVAYOLU') : '',
        yontem: sira % 10 === 3 ? 'KEMİK İLİĞİ' : 'PERİFERİK', not: sira % 9 === 4 ? 'UYDURMA NOT: bağışçı arandı, ertelenmesini istemedi' : 'UYDURMA MİH NOTU ' + sira, gd: [], sirasi: e.d.mih.length + 1,
        kontrol: sira % 31 === 7 ? 'Teslim tarihi toplama tarihinden önce olamaz' : 'UYGUN' };
      p.son = sonDurum(p); p.grup = grupAd(p.son);
      mih.push(p); e.mih.push(p); e.d.mih.push(p); e.h.mih.push(p); sira++;
      return p;
    };
    es.forEach(function (e) { if (e.durum === 'Nakil') surecEkle(e, e.dtl + 6); });
    // aferez merkezinin reddettiği bazı süreçlerden sonra aynı eşleşme için yeni süreç açılır: bir eşleşmenin iki süreci olur
    mih.slice().forEach(function (p0) { if (p0.k === 5 && p0.skGecti && p0.sira % 16 === 5) surecEkle(p0.e, p0.top + 12, 1); });
    es.forEach(function (e) {
      var L = e.mih, son = L.length ? L[L.length - 1] : null, enIleri = 0;
      L.forEach(function (p) { var s = p.son === 'TESLİM EDİLDİ' || p.son === 'YURT DIŞINA GÖNDERİLDİ' ? 6 : p.son === 'TESLİM BEKLENİYOR' ? 5 : 4; if (s > enIleri) enIleri = s; });
      e.utSon = son ? son.son : ''; e.sonSurec = son ? son.no : null; e.yontem = son ? son.yontem : '';
      e.asamaNo = enIleri || (e.durum === 'Nakil' ? 4 : e.dtl != null ? 3 : e.nd === 'Alındı' ? 2 : 1); e.asama = ASAMA[e.asamaNo];
      e.genel = e.utSon ? 'ÜRÜN TAŞIMA - ' + e.utSon : 'EŞLEŞME - ' + e.esSon;
    });
    // giderler: yıl yıl ayrı sıra numarası (GİDER NO = yıl + kaynaktaki sıra no)
    var gSira = {}, giderEkle = function (b, fonk, kalem, tur, kisi, isim, p, ref, gunS, tutar, tarih) {
      var y = yil(tarih); gSira[y] = (gSira[y] || 0) + 1;
      var g = { sira: gSira[y], yil: y, ay: ayNo(tarih), no: y + '-' + ('00000' + gSira[y]).slice(-5), tarih: tarih, b: b, fonk: fonk, kalem: kalem, tur: tur, kisi: kisi, isim: isim, p: p || null, ref: ref, gun: gunS, tutar: tutar,
        hkod: /^\d{3}/.test(tur) ? tur.slice(0, 3) : '', guven: kisi !== 'BAĞIŞÇI' ? '' : p ? '1-TAM' : 'EŞLEŞMEDİ' };
      gd.push(g); if (p) { p.gd.push(g); p.d.gd.push(g); } return g;
    };
    mih.forEach(function (p) {
      if (!p.toplandi || p.sira % 2) return;
      var ad = p.d.ad.toLocaleLowerCase('tr-TR');
      giderEkle(p.b, 'MİHMANDARLIK', 'YURTİÇİ GEÇİCİ GÖREV ULAŞIM GİDERLERİ', '213--bağışçı uçak bileti', 'BAĞIŞÇI', ad, p, 'YOK', null, 3200.5 + p.sira, p.top - 5);
      giderEkle(p.b, 'MİHMANDARLIK', 'YURTİÇİ GEÇİCİ GÖREV KONAKLAMA GİDERLERİ', '212--bağışçı konaklama', 'BAĞIŞÇI', ad, p, p.sira % 4 ? 'YOK' : 'VAR', 2, 4100, p.top - 4);
      // bazı süreçlerde yemek giderini başka bölge öder (bağışçının bulunduğu bölge): o bölge süreci, takip eden bölge de bu gideri bilgi olarak görür
      giderEkle(p.sira % 10 === 6 ? (p.b + 2) % 18 : p.b, p.sira % 4 ? 'MİHMANDARLIK' : 'ÜRÜN TAŞIMA', 'BAĞIŞÇILARA VERİLEN İKRAM VE PROMOSYON GİDERLERİ', '485--bağışçı yemeği', 'BAĞIŞÇI', ad, p, 'YOK', null, 850.25, p.top);
    });
    for (i = 0; i < 18; i++) {
      giderEkle(i, 'KAZANIM', 'AYLIKLAR', 'personel ücreti', 'PERSONEL', '', null, '', null, 50000, DT.serial(2026, 6, 15));
      giderEkle(i, 'KAZANIM', 'AYLIKLAR', 'personel ücreti', 'PERSONEL', '', null, '', null, 48000.1, DT.serial(2025, 6, 15));
      giderEkle(i, 'MİHMANDARLIK', 'YURTİÇİ GEÇİCİ GÖREV ULAŞIM GİDERLERİ', '213--bağışçı otobüs', 'BAĞIŞÇI', 'uydurma tabloda olmayan bağışçı ' + i, null, 'YOK', null, 600, DT.serial(2026, 7, 1));
      if (i % 6 === 0) giderEkle(i, 'KAZANIM', 'DİĞER GİDERLER', 'iade', 'PERSONEL', '', null, '', null, -250.25, DT.serial(2026, 8, 10));   // iade: eksi tutar
    }
    giderEkle(18, 'KAZANIM', 'TIBBİ MALZEME ALIMLARI', '150--tıbbi sarf alımı', 'PERSONEL', '', null, '', null, 125000.4, DT.serial(2026, 3, 3));
    giderEkle(18, 'ÜRÜN TAŞIMA', 'KARGO GİDERLERİ', 'kargo', 'PERSONEL', '', null, '', null, 9000, DT.serial(2025, 11, 20));
    gd.forEach(function (g, n) { g.satir = n + 2; g.kontrol = n % 41 === 9 ? 'Harcama kalemi gider türünün olağan kalemiyle uyuşmuyor' : 'UYGUN'; });

    /* ---------------- 2. süreç olayları (TANIMLAR’daki 17 olay; kayıtlardan düz kuralla) ---------------- */
    var olayYap = function (esL, mihL, gdL) {
      var L = [], ekle = function (kod, d, h, tarih, sonuc, ayrinti, tutar, bkod, esNo, surecNo, gno) { L.push({ unit: d ? d.no : '', hasta: h ? h.kod : '', tarih: tarih, kod: kod, sonuc: sonuc || '', ayrinti: ayrinti || '', tutar: tutar, bkod: bkod, esNo: esNo, surecNo: surecNo, gno: gno || '' }); };
      esL.forEach(function (e) {
        var sk = KOD[e.sorumlu];
        ekle(10, e.d, e.h, e.talep, e.h.tur, '', null, KOD[e.bi], e.no, null);
        if (e.devir) ekle(15, e.d, e.h, e.devirT, AD[e.bi] + ' → ' + AD[e.hedef], '', null, sk, e.no, null);
        if (e.nd === 'Alındı' || e.nd === 'Alınmadı') ekle(20, e.d, e.h, e.ntar, e.nd, '', null, sk, e.no, null);
        if (e.dtl != null) ekle(30, e.d, e.h, e.dtl, 'Teslim edildi', '', null, sk, e.no, null);
        if (e.durum) ekle(40, e.d, e.h, e.dtarih, e.durum, [e.neden, e.red].filter(Boolean).join(' · '), null, sk, e.no, null);
      });
      mihL.forEach(function (p) {
        var tk = KOD[p.b], kk = p.kb < 0 ? tk : p.kb === 19 ? 'FRM' : KOD[p.kb], en = p.e.no;
        ekle(50, p.d, p.h, p.talep, 'TÜM SÜREÇ', [p.yontem, p.yd ? 'YURT DIŞI' : 'YURT İÇİ'].join(' · '), null, tk, en, p.no);
        ekle(60, p.d, p.h, p.sk, (p.skGecti ? 'GİDİLDİ' : 'BEKLİYOR') + (p.rsk != null ? ' - ERTELEME' : ''), p.tm, null, tk, en, p.no);
        if (p.rsk != null) ekle(62, p.d, p.h, p.rsk, p.rsk < bugun ? 'GİDİLDİ' : '', '', null, tk, en, p.no);
        if (p.vazT != null) ekle(68, p.d, p.h, p.vazT, 'BAĞIŞÇI VAZGEÇTİ', '', null, tk, en, p.no);
        if (p.gcsf != null) ekle(70, p.d, p.h, p.gcsf, '', '', null, tk, en, p.no);
        ekle(80, p.d, p.h, p.top, p.tie || 'PLANLANDI', '', null, tk, en, p.no);
        if (p.rtop != null) ekle(82, p.d, p.h, p.rtop, p.rtie || 'PLANLANDI', '', null, tk, en, p.no);
        if (p.top2 != null) ekle(84, p.d, p.h, p.top2, '', '', null, tk, en, p.no);
        if (p.tasT != null) ekle(90, p.d, p.h, p.tasT, 'TOPLANDI', '', null, kk, en, p.no);
        if (p.teslimT != null) ekle(95, p.d, p.h, p.teslimT, 'TESLİM EDİLDİ', '', null, kk, en, p.no);
        if (p.grup === 'TOPLANMADAN SONLANDI' && p.vazT == null) ekle(97, p.d, p.h, null, p.son, '', null, tk, en, p.no);
      });
      gdL.forEach(function (g) { if (g.p) ekle(99, g.p.d, g.p.h, g.tarih, g.tur.replace(/^\d{3}-+/, ''), g.kalem, g.tutar, bolgeKod(g.b), g.p.e.no, g.p.no, g.no); });
      return L;
    };
    var olayAnahtar = function (e) { return [e.unit, e.kod, e.tarih == null ? '' : e.tarih, e.sonuc || '', e.bkod || '', e.esNo == null ? '' : e.esNo, e.surecNo == null ? '' : e.surecNo, e.gno || '', typeof e.tutar === 'number' ? e.tutar.toFixed(2) : ''].join('|'); };

    /* ---------------- 3. dosya: Türkiye (b = -1) ya da bir bölge (b = 0…17) ---------------- */
    var hucre = function (v) { return v == null ? '' : v; };
    var satir = function (H, z) { return H.map(function (h) { return hucre(z[h]); }); };
    var kitap = function (S) { var b = X.buildXlsx(S.map(function (s) { return { name: s[0], cols: (s[2] || s[1][0]).map(function () { return 14; }), rows: s[1] }; })); return b.buffer ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b; };
    var say = function (L, fn) { var n = 0; L.forEach(function (x) { if (fn(x)) n++; }); return n; };
    var topla = function (L, fn) { var t = 0; L.forEach(function (x) { t += fn(x) || 0; }); return t; };
    var tekil = function (L, fn) { var M = {}; L.forEach(function (x) { M[fn(x)] = 1; }); return Object.keys(M).length; };
    var yillar = function (L, fn) { var M = {}; L.forEach(function (x) { M[yil(fn(x))] = 1; }); return Object.keys(M).map(Number).sort(); };

    // BÖLGE ÖZET: bölge × yıl (eşleşme: yürüten bölge ve talep yılı · devir verilen: bağışın yapıldığı bölge · süreç: takip eden bölge ve talep yılı · gider: bölge ve yıl)
    var ozetBos = function () { return { es: 0, alindi: 0, alinmadi: 0, bekleyen: 0, dtl: 0, devirAlan: 0, devirVeren: 0, nakil: 0, rezerve: 0, serbest: 0, vazgecti: 0, sInak: 0, bkIptal: 0, nsT: 0, nsN: 0, surec: 0, teslim: 0, yd: 0, devam: 0, sonlandi: 0, sonucYok: 0,
      kurye: 0, bagSurec: 0, bagToplanan: 0, gider: 0, kaz: 0, mihG: 0, ut: 0, bagG: 0, perG: 0 }; };
    var OZ = {}, oz = function (b, y) { var k = b + '|' + y; return OZ[k] || (OZ[k] = ozetBos()); };
    es.forEach(function (e) {
      var z = oz(e.sorumlu, e.tyil); z.es++;
      if (e.nd === 'Alındı') { z.alindi++; z.nsT += e.ntar - e.talep; z.nsN++; } else if (e.nd === 'Alınmadı') z.alinmadi++; else z.bekleyen++;
      if (e.dtl != null) z.dtl++;
      if (e.devir) { z.devirAlan++; oz(e.bi, e.tyil).devirVeren++; }
      if (e.durum === 'Nakil') z.nakil++; else if (e.durum === 'Rezerve') z.rezerve++; else if (e.durum === 'Serbest') z.serbest++; else if (e.durum === 'Bağışçı Vazgeçti') z.vazgecti++;
      else if (e.durum === 'Sistem İnaktivasyonu') z.sInak++; else if (e.durum === 'Bağışçı Kaynaklı İptal') z.bkIptal++;
    });
    mih.forEach(function (p) {
      var z = oz(p.b, p.tyil); z.surec++; z.bagSurec++;
      if (p.son === 'TESLİM EDİLDİ') z.teslim++; else if (p.son === 'YURT DIŞINA GÖNDERİLDİ') z.yd++; else if (p.grup === 'DEVAM EDİYOR') z.devam++; else if (p.grup === 'VERİ EKSİK') z.sonucYok++; else z.sonlandi++;
      if (p.toplandi) { z.bagToplanan++; if (p.kb >= 0 && p.kb < 18) oz(p.kb, p.tyil).kurye++; }
    });
    gd.forEach(function (g) {
      var z = oz(g.b, g.yil); z.gider += g.tutar;
      if (g.fonk === 'KAZANIM') z.kaz += g.tutar; else if (g.fonk === 'MİHMANDARLIK') z.mihG += g.tutar; else z.ut += g.tutar;
      if (g.kisi === 'BAĞIŞÇI') z.bagG += g.tutar; else z.perG += g.tutar;
    });
    var ozetSatir = function (tur, kod, ad, y, z) {
      return [tur, kod, ad, y, z.es, z.alindi, z.alinmadi, z.bekleyen, z.dtl, z.devirAlan, z.devirVeren, z.nakil, z.rezerve, z.serbest, z.vazgecti, z.sInak, z.bkIptal, z.nsN ? r2(z.nsT / z.nsN) : '', z.surec, z.teslim, z.yd, z.devam, z.sonlandi, z.sonucYok,
        z.kurye, z.bagSurec, z.bagToplanan, r2(z.gider), r2(z.kaz), r2(z.mihG), r2(z.ut), r2(z.bagG), r2(z.perG)];
    };
    var ozetYillar = Object.keys(OZ).map(function (k) { return +k.split('|')[1]; }).filter(function (y, n, A) { return A.indexOf(y) === n; }).sort();
    var ozetTR = {}; ozetYillar.forEach(function (y) { var T = ozetBos(); Object.keys(OZ).forEach(function (k) { if (+k.split('|')[1] === y) Object.keys(T).forEach(function (a) { T[a] += OZ[k][a]; }); }); ozetTR[y] = T; });
    var ozetSatirlari = function (b) {   // b < 0: bütün bölgeler, Genel Müdürlük ve Türkiye toplamı · bölge dosyasında: o bölge ve Türkiye toplamı
      var R = [];
      for (var x = 0; x <= 18; x++) { if (b >= 0 && x !== b) continue; ozetYillar.forEach(function (y) { if (OZ[x + '|' + y]) R.push(ozetSatir(x === 18 ? 'GENEL MÜDÜRLÜK' : 'BÖLGE', bolgeKod(x), bolgeAd(x), y, OZ[x + '|' + y])); }); }
      ozetYillar.forEach(function (y) { R.push(ozetSatir('TÜRKİYE TOPLAMI', 'TR', 'TÜRKİYE GENELİ', y, ozetTR[y])); });
      return R;
    };
    // BÖLGE: 18 bölge, Genel Müdürlük ve iki dış birim (sayılar bütün yılların toplamıdır)
    var bolgeSatirlari = function () {
      var R = [];
      for (var x = 0; x < 18; x++) (function (x) {
        R.push([KOD[x], AD[x], 'BÖLGE', x + 1, AD[x], AD[x] + ' KHBM', AD[x], DT.MERKEZLER[x][1], KBM[x].length, KBM[x].join(', '), DT.MERKEZLER[x][3], 2024, say(don, function (d) { return d.b === x; }), say(es, function (e) { return e.sorumlu === x; }),
          say(mih, function (p) { return p.b === x; }), say(mih, function (p) { return p.e.sorumlu === x; }), say(mih, function (p) { return p.toplandi && p.kb === x; }), r2(topla(gd, function (g) { return g.b === x ? g.tutar : 0; }))]);
      })(x);
      R.push(['GNM', GNM_AD, 'GENEL MÜDÜRLÜK', 19, '', '', GNM_AD, '', 0, '', '', 2025, 0, 0, 0, 0, 0, r2(topla(gd, function (g) { return g.b === 18 ? g.tutar : 0; }))]);
      R.push(['FRM', 'FİRMA', 'DIŞ BİRİM', 20, '', 'FİRMA', '', '', 0, '', '', 2024, 0, 0, 0, 0, say(mih, function (p) { return p.kb === 19; }), 0]);
      R.push(['SBK', 'SAĞLIK BAKANLIĞI', 'DIŞ BİRİM', 21, '', 'SAĞLIK BAKANLIĞI', '', '', 0, '', '', 2024, 0, 0, 0, 0, 0, 0]);
      return R;
    };
    // gelir, bütçe, tıbbi sarf (yalnız Türkiye dosyasında)
    var gelir = [], gNo = 0, gelirEkle = function (y, ay, fonk, birim, tup, kaz, mihT) { gelir.push([y + '-' + ('00' + (++gNo)).slice(-3), DT.serial(y, ay, 20), y, ay, fonk, birim, tup, kaz, mihT, r2(kaz + mihT), 'UYDURMA gelir dilimi']); };
    gelirEkle(2025, 4, 'KAZANIM', 9000, 90, 810000, 0); gelirEkle(2025, 10, 'KAZANIM VE MİHMANDARLIK', 9000, 110, 990000, 425000.5);
    gelirEkle(2026, 3, 'KAZANIM', 11000, 80, 880000, 0); gelirEkle(2026, 7, 'KAZANIM', 11000, 95, 1045000, 0); gelirEkle(2026, 11, 'MİHMANDARLIK', '', '', 0, 615250.75);
    var sarf = [], sarfEkle = function (y, ay, ad, birim, kur, adet) { sarf.push([y, ay, AY_AD[ay - 1], ad, birim, kur === 1 ? 'TL' : 'USD', kur, r2(birim * kur), adet, r2(birim * kur * adet), '', 10 + ay, 20 + ay]); };
    [2025, 2026].forEach(function (y) { for (var a = 1; a <= 12; a++) { if (y === 2026 && a === 12) continue; sarfEkle(y, a, 'UYDURMA HLA KİTİ', 42.5, y === 2025 ? 36.2 : 41.8, 30 + a); if (a % 3 === 0) sarfEkle(y, a, 'UYDURMA SWAB ÇUBUĞU', 18.75, 1, 400); } });
    var giderYillari = yillar(gd, function (g) { return g.tarih; });
    var butce = giderYillari.map(function (y) {
      var gl = gelir.filter(function (r) { return r[2] === y; }), tg = r2(topla(gl, function (r) { return r[9]; })), gid = r2(topla(gd, function (g) { return g.yil === y ? g.tutar : 0; })), tup = topla(gl, function (r) { return r[6] || 0; });
      var sf = r2(topla(sarf, function (r) { return r[0] === y ? r[9] : 0; })), hedef = y === 2026 ? 260 : y === 2025 ? 220 : '';
      return [y, y === 2026 ? 12500000 : y === 2025 ? 9800000 : '', tg, r2(topla(gl, function (r) { return r[7]; })), r2(topla(gl, function (r) { return r[8]; })), gid, r2(tg - gid), y === 2026 ? 300000 : '', sf, hedef, tup, hedef === '' ? '' : hedef - tup,
        '', '', '', '', '', '', 'UYDURMA bütçe notu ' + y];
    });
    // aylık gösterge: 2026’nın ilk 11 ayında Aylık Rapor sayıları (elle girilen) hesaplananla aynıdır
    var aylik = [], ilkAy = DT.parts(es[0].talep), sonAy = DT.parts(bugun);
    for (var yy = ilkAy.y; yy <= sonAy.y; yy++) for (var aa = 1; aa <= 12; aa++) (function (y, a) {
      if ((y === ilkAy.y && a < ilkAy.m) || (y === sonAy.y && a > sonAy.m)) return;
      var ic = function (t) { return t != null && yil(t) === y && ayNo(t) === a; };
      var eT = say(es, function (e) { return ic(e.talep); }), nA = say(es, function (e) { return e.nd === 'Alındı' && ic(e.ntar); }), dT = say(es, function (e) { return ic(e.dtl); }), uT = say(mih, function (p) { return ic(p.talep); });
      var skG = say(mih, function (p) { return p.skGecti && ic(p.sk); }) + say(mih, function (p) { return p.rsk != null && p.rsk < bugun && ic(p.rsk); });
      var yi = say(mih, function (p) { return p.son === 'TESLİM EDİLDİ' && ic(p.tasT); }), ydS = say(mih, function (p) { return p.son === 'YURT DIŞINA GÖNDERİLDİ' && ic(p.tasT); });
      var gF = function (f) { return r2(topla(gd, function (g) { return g.yil === y && g.ay === a && (!f || g.fonk === f) ? g.tutar : 0; })); }, sf = r2(topla(sarf, function (r) { return r[0] === y && r[1] === a ? r[9] : 0; }));
      var rapor = y === 2026 && a <= 11;
      aylik.push([y, a, AY_AD[a - 1], y + '-' + ('0' + a).slice(-2), eT, nA, dT, uT, skG, yi, ydS, gF('KAZANIM'), gF('MİHMANDARLIK'), gF('ÜRÜN TAŞIMA'), gF(''), sf, rapor ? yi : '', rapor ? ydS : '', rapor ? skG : '', rapor ? 10 + a : '', rapor ? eT : '',
        rapor ? 0 : '', rapor ? 0 : '', rapor ? 0 : '', rapor ? 0 : '', yi ? r2(gF('ÜRÜN TAŞIMA') / yi) : '', skG ? r2(gF('MİHMANDARLIK') / skG) : '', '']);
    })(yy, aa);
    var bolgePersonel = function (b) { return [0, 1, 2].map(function (k) { return [pers(b, k), KOD[b], AD[b], say(mih, function (p) { return p.kurye === pers(b, k); }), 0, '', '']; }); };

    var dosya = function (b) {
      var tr = b < 0, esL = [], mihL = [], gdL = [], eB = {}, uB = {};
      if (tr) {
        es.forEach(function (e) { esL.push([e, 'TÜRKİYE GENELİ', 'EVET']); }); mih.forEach(function (p) { mihL.push([p, 'TÜRKİYE GENELİ', 'EVET']); }); gd.forEach(function (g) { gdL.push([g, 'TÜRKİYE GENELİ', 'EVET']); });
      } else {
        // bölge dosyasının kapsamı (başlıktaki kurallar). Yalnız bölgenin yürüttüğü kayıtlar sayıma girer; ötekiler bilgi satırıdır.
        es.forEach(function (e) { var il = e.sorumlu === b ? 'SORUMLU' : e.bi === b ? 'DEVREDEN' : e.d.b === b ? 'BAĞIŞÇININ GÜNCEL BÖLGESİ' : ''; if (il) eB[e.no] = il; });
        mih.forEach(function (p) {
          var il = p.b === b ? 'TAKİP EDEN' : p.kb === b ? 'KURYE' : (p.e.sorumlu === b || p.d.b === b || p.e.bi === b) ? 'BAĞIŞÇININ BÖLGESİ' : p.gd.some(function (g) { return g.b === b; }) ? 'GİDERİNİ BÖLGENİN ÖDEDİĞİ SÜREÇ' : '';
          if (il) uB[p.no] = il;
        });
        mih.forEach(function (p) { if (uB[p.no] && !eB[p.e.no]) eB[p.e.no] = 'BAĞLI SÜREÇ'; });       // doğrudan görülen sürecin eşleşmesi
        mih.forEach(function (p) { if (!uB[p.no] && eB[p.e.no]) uB[p.no] = 'BAĞLI EŞLEŞME'; });       // görülen eşleşmenin öbür süreci
        es.forEach(function (e) { if (eB[e.no]) esL.push([e, eB[e.no], eB[e.no] === 'SORUMLU' ? 'EVET' : 'HAYIR']); });
        mih.forEach(function (p) { if (uB[p.no]) mihL.push([p, uB[p.no], uB[p.no] === 'TAKİP EDEN' ? 'EVET' : 'HAYIR']); });
        gd.forEach(function (g) {
          if (g.b === b) gdL.push([g, 'BÖLGENİN GİDERİ', 'EVET']);
          else if (g.p && (uB[g.p.no] === 'TAKİP EDEN' || uB[g.p.no] === 'BAĞIŞÇININ BÖLGESİ')) gdL.push([g, 'BAĞLI SÜREÇ (başka bölgenin gideri)', 'HAYIR']);
        });
      }
      if (boz === 'satir') esL.pop();
      var donVar = {}, hasVar = {};
      esL.forEach(function (z) { donVar[z[0].d.d] = 1; hasVar[z[0].h.h] = 1; }); mihL.forEach(function (z) { donVar[z[0].d.d] = 1; hasVar[z[0].h.h] = 1; }); gdL.forEach(function (z) { if (z[0].p) { donVar[z[0].p.d.d] = 1; hasVar[z[0].p.h.h] = 1; } });
      var donL = don.filter(function (d) { return tr || d.b === b || donVar[d.d]; }), hasL = has.filter(function (h) { return tr || hasVar[h.h]; });
      var H = BASLIK, S = [];

      /* kayıt ve kişi sayfaları */
      var esR = esL.map(function (z) {
        var e = z[0], dN = 0, hN = 0;
        e.d.es.forEach(function (x) { if (x.talep < e.talep || (x.talep === e.talep && x.no <= e.no)) dN++; }); e.h.es.forEach(function (x) { if (x.talep < e.talep || (x.talep === e.talep && x.no <= e.no)) hN++; });
        return satir(H.es, { 'EŞLEŞME NO': e.no, 'BAĞIŞÇI NO': e.d.no, 'BAĞIŞÇI ADI SOYADI': e.d.ad, 'HASTA KODU': e.h.kod, 'HASTA TÜRÜ': e.h.tur, 'TALEP TARİHİ': e.talep, 'TALEP YILI': e.tyil, 'BAĞIŞ BÖLGESİ': AD[e.bi], 'BAĞLI KBM / BKM': e.d.kbm,
          'BAĞIŞ MERKEZİ YERİ': e.d.kbmIl, 'DEVİR DURUMU': e.devir ? 'Devir' : 'Devir Yok', 'DEVREDEN BÖLGE': e.devir ? AD[e.bi] : '', 'DEVİR YAPILAN BÖLGE': e.devir ? AD[e.hedef] : '', 'DEVİR TARİHİ': e.devirT, 'SORUMLU BÖLGE KODU': KOD[e.sorumlu],
          'SORUMLU BÖLGE': AD[e.sorumlu], 'NUMUNE TARİHİ': e.ntar, 'NUMUNE DURUMU': e.nd, 'DTL TESLİM TARİHİ': e.dtl, 'DURUM': e.durum, 'VAZGEÇME / İNAKTİVASYON NEDENİ': e.neden, 'RED DURUMU': e.red, 'GEÇİCİ RED SÜRESİ (AY)': e.sure, 'DURUM TARİHİ': e.dtarih,
          'GEÇİCİ RED BİTİŞ (HESAP)': e.redBitis, 'NOTLAR': e.not, 'CİNSİYET (KAYIT)': e.d.cins, 'DOĞUM YILI (KAYIT)': e.d.dy, 'NÜFUSA KAYITLI İL (KAYIT)': e.d.nufus, 'BAĞIŞÇI YAŞI': e.tyil - e.d.dy, 'BAĞIŞÇININ KAÇINCI EŞLEŞMESİ': dN, 'HASTANIN KAÇINCI EŞLEŞMESİ': hN,
          'NUMUNE ALIM SÜRESİ (GÜN)': e.nd === 'Alındı' ? e.ntar - e.talep : '', 'NUMUNE-DTL SÜRESİ (GÜN)': e.dtl != null ? e.dtl - e.ntar : '', 'EŞLEŞME SON DURUMU': e.esSon, 'ÜRÜN TAŞIMA SÜREÇ SAYISI': e.mih.length, 'SON SÜREÇ NO': e.sonSurec, 'ÜRÜN TAŞIMA SON DURUMU': e.utSon,
          'YÖNTEM': e.yontem, 'ULAŞILAN AŞAMA': e.asama, 'GENEL SON DURUM': e.genel, 'SÜREÇ GİDERİ (TL)': r2(topla(e.mih, function (p) { return topla(p.gd, function (g) { return g.tutar; }); })), 'HASTA KODU (KAYNAKTAKİ YAZIM)': e.h.kod, 'BÖLGE İLİŞKİSİ': z[1],
          'SAYIMA GİRER': z[2], 'VERİ KONTROL': e.kontrol, 'KAYNAK SATIR': e.i + 7 });
      });
      var mihR = mihL.map(function (z) {
        var p = z[0];
        return satir(H.mih, { 'SÜREÇ NO': p.no, 'BAĞIŞÇI NO': p.d.no, 'BAĞIŞÇI ADI SOYADI': p.d.ad, 'HASTA KODU': p.h.kod, 'EŞLEŞME NO': boz === 'bag' && p.sira === 3 ? 999999 : p.e.no, 'EŞLEŞME BAĞI': 'BAĞIŞÇI + HASTA KODU', 'AYNI BAĞIŞÇI SÜREÇ SIRASI': p.sirasi,
          'YURT İÇİ/DIŞI': p.yd ? 'YURT DIŞI' : 'YURT İÇİ', 'YÖNTEM': p.yontem, 'BAĞIŞÇININ ADRES İLİ': 'UYDURMA İL ' + (p.d.d % 7), 'TALEBİN GELDİĞİ TARİH': p.talep, 'TALEP ÇEŞİDİ': 'TÜM SÜREÇ', 'SÜRECİ TAKİP EDEN KHBM': AD[p.b] + ' KHBM', 'TOPLAMA (AFEREZ) MERKEZİ': p.tm,
          'TOPLAMA (AFEREZ) MERKEZİ İLİ': 'UYDURMA İL', 'REVİZE TM': p.rtm, 'ŞEHİR İÇİ/DIŞI': 'ŞEHİR İÇİ', 'SK TARİHİ': p.sk, 'SK GİDİLDİ Mİ?': p.skGecti ? 'EVET' : 'BEKLİYOR', 'SK İPTAL/ERTELEME/VAZGEÇME': p.rsk != null ? 'ERTELEME' : '',
          'SK İPTAL/ERTELEME/VAZGEÇME NEDENİ': p.rsk != null ? 'BAĞIŞÇI KAYNAKLI' : '', 'REVİZE SK TARİHİ': p.rsk, 'REVİZE SK GİDİLDİ Mİ?': p.rsk != null && p.rsk < bugun ? 'EVET' : '', 'SON SK TARİHİ': p.rsk != null ? p.rsk : p.sk, 'BAĞIŞÇI VAZGEÇME TARİHİ': p.vazT,
          'SAĞLIK DEĞERLENDİRME SONUCU': p.sds, 'DURUMUN NEDENİ': p.sds && p.sds !== 'UYGUN' ? 'UYDURMA NEDEN' : '', 'GCSF BAŞLAMA TARİHİ': p.gcsf, 'ÜRÜN TOPLAMA TARİHİ': p.top, 'ÜRÜN TOPLAMA ERTELEME/İPTAL': p.tie, 'ÜRÜN TOPLAMA ERTELEME/İPTAL NEDENİ': p.tie ? 'BAĞIŞÇI KAYNAKLI' : '',
          'REVİZE ÜRÜN TOPLAMA TARİHİ': p.rtop, 'REVİZE ÜRÜN TOPLAMA ERTELEME/İPTAL': p.rtie, 'İKİNCİ GÜN ÜRÜN TOPLAMA TARİHİ': p.top2, 'ÜRÜN TAŞIMA TARİHİ': p.tasT, 'BÖLGE ADI': p.kb < 0 ? '' : p.kb === 19 ? 'FİRMA' : AD[p.kb] + ' KHBM', '1. KURYE': p.kurye,
          'NAKİL MERKEZİ İLİ': p.nmIl, 'TESLİM NAKİL MERKEZİ': p.nm, 'TOPLAMA DURUMU': p.toplandi ? 'TOPLANDI' : '', 'TESLİM TARİHİ': p.teslimT, 'TESLİM DURUMU': p.teslim ? 'TESLİM EDİLDİ' : '', 'ÜRÜN TAŞIMA ŞEHİR İÇİ/DIŞI': p.toplandi ? 'ŞEHİR DIŞI' : '', 'VASITA': p.vasita,
          'NOTLAR': p.not, 'SON DURUM': p.son, 'SON DURUM GRUBU': p.grup, 'TAKİP EDEN BÖLGE KODU': KOD[p.b], 'KURYE BÖLGE KODU': p.kb < 0 ? '' : p.kb === 19 ? 'FRM' : KOD[p.kb], 'BAĞIŞÇI SORUMLU BÖLGE KODU': KOD[p.e.sorumlu], 'GEÇERLİ TOPLAMA MERKEZİ': p.rtm || p.tm,
          'TALEP YILI': p.tyil, 'SÜREÇ GİDERİ (TL)': r2(topla(p.gd, function (g) { return g.tutar; })), 'GİDER KAYIT SAYISI': p.gd.length, 'HASTA KODU (KAYNAKTAKİ YAZIM)': p.h.kod, 'BAĞIŞÇI NO (KAYNAKTAKİ YAZIM)': p.d.no, 'BÖLGE İLİŞKİSİ': z[1], 'SAYIMA GİRER': z[2],
          'VERİ KONTROL': p.kontrol, 'KAYNAK SATIR': p.sira + 2 });
      });
      var gdR = gdL.map(function (z, n) {
        var g = z[0], p = g.p;
        return satir(H.mali, { 'GİDER NO': boz === 'anahtar' && n === 1 ? gdL[0][0].no : g.no, 'KAYNAK SIRA NO': g.sira, 'TARİH': g.tarih, 'YIL': g.yil, 'AY': g.ay, 'BÖLGE KODU': bolgeKod(g.b), 'BÖLGE': bolgeAd(g.b), 'FONKSİYON': g.fonk, 'HARCAMA KALEMİ': g.kalem, 'GİDER TÜRÜ': g.tur,
          'HESAP KODU': g.hkod, 'KİŞİ': g.kisi, 'BAĞIŞÇI İSMİ (KAYNAK)': g.isim, 'BAĞIŞÇI NO': p ? p.d.no : '', 'BAĞIŞÇI ADI SOYADI': p ? p.d.ad : '', 'SÜREÇ NO': p ? p.no : '', 'EŞLEŞME NO': p ? p.e.no : '', 'HASTA KODU': p ? p.h.kod : '', 'BAĞ GÜVENİ': g.guven,
          'BAĞ AÇIKLAMASI': p ? 'ad soyad, bölge ve tarih tutuyor' : g.guven ? 'bu adla ürün taşıma süreci olan bağışçı yok' : '', 'REFAKATÇİ DURUMU': g.ref, 'KONAKLAMA GÜN SAYISI': g.gun, 'TUTAR (TL)': boz === 'tutar' && n === 4 ? g.tutar + 100 : g.tutar, 'EK NOT': '',
          'BÖLGE İLİŞKİSİ': z[1], 'SAYIMA GİRER': z[2], 'VERİ KONTROL': g.kontrol, 'KAYNAK SATIR': g.satir });
      });
      var donR = donL.map(function (d) {
        var E = d.es, M = d.mih, sonE = E.length ? E[E.length - 1] : null, sonM = M.length ? M[M.length - 1] : null, redli = E.filter(function (e) { return e.red; }), sonRed = redli.length ? redli[redli.length - 1] : null;
        var teslimT = M.filter(function (p) { return p.teslimT != null; }).map(function (p) { return p.teslimT; });
        return satir(H.bagisci, { 'BAĞIŞÇI NO': d.no, 'AD SOYAD': d.ad, 'T.C. KİMLİK NO': d.tc, 'CİNSİYET': d.cins, 'DOĞUM TARİHİ': d.dogT, 'DOĞUM YILI': d.dy, 'DOĞUM YERİ': d.dogYer, 'NÜFUSA KAYITLI İL': d.nufus, 'ÖĞRENİM DURUMU': d.ogr, 'MESLEK': d.meslek, 'BAĞLI KBM / BKM': d.kbm,
          'KBM İLİ': d.kbmIl, 'BÖLGE KODU': KOD[d.b], 'BÖLGE': AD[d.b], 'TOPLAM KAN BAĞIŞI (ADET)': d.kan, 'SON KAN BAĞIŞI TARİHİ': d.sonKan, 'BİLGİ İŞLEM KAYDI': d.bi, 'EŞLEŞME SAYISI': E.length, 'EŞLEŞEN HASTA SAYISI': tekil(E, function (e) { return e.h.h; }),
          'İLK TALEP TARİHİ': E.length ? E[0].talep : '', 'SON TALEP TARİHİ': sonE ? sonE.talep : '', 'NUMUNE ALINAN EŞLEŞME': say(E, function (e) { return e.nd === 'Alındı'; }), 'DTL TESLİM EDİLEN EŞLEŞME': say(E, function (e) { return e.dtl != null; }),
          'SON EŞLEŞME NO': sonE ? sonE.no : '', 'SON EŞLEŞME DURUMU': sonE ? sonE.esSon : '', 'KALICI RED': !E.length ? '' : say(E, function (e) { return e.red === 'Kalıcı Red'; }) ? 'EVET' : 'HAYIR', 'SON RED DURUMU': sonRed ? sonRed.red : '',
          'SON RED TARİHİ': sonRed ? sonRed.dtarih : '', 'GEÇİCİ RED BİTİŞ (HESAP)': sonRed ? sonRed.redBitis : '', 'ÜRÜN TAŞIMA SÜREÇ SAYISI': M.length, 'TOPLANAN ÜRÜN': say(M, function (p) { return p.toplandi; }), 'TESLİM EDİLEN ÜRÜN': say(M, function (p) { return p.teslim; }),
          'SON SÜREÇ NO': sonM ? sonM.no : '', 'SON SÜREÇ DURUMU': sonM ? sonM.son : '', 'SON ÜRÜN TESLİM TARİHİ': teslimT.length ? Math.max.apply(null, teslimT) : '', 'GİDER KAYIT SAYISI': d.gd.length, 'TOPLAM GİDER (TL)': r2(topla(d.gd, function (g) { return g.tutar; })),
          'KONAKLAMA GÜN SAYISI': topla(d.gd, function (g) { return g.gun; }), 'ULAŞILAN AŞAMA': E.length ? ASAMA[Math.max.apply(null, E.map(function (e) { return e.asamaNo; }))] : 'Eşleşme kaydı yok', 'GENEL SON DURUM': sonE ? sonE.genel : '', 'UYARI SAYISI': d.uyari });
      });
      var hasR = hasL.map(function (h) {
        var E = h.es, M = h.mih, sonM = M.length ? M[M.length - 1] : null, sb = {}, teslimT = M.filter(function (p) { return p.teslimT != null; }).map(function (p) { return p.teslimT; });
        E.forEach(function (e) { sb[KOD[e.sorumlu]] = 1; });
        var dur = function (L) { return say(E, function (e) { return L.indexOf(e.durum) >= 0; }); }, sn = function (s) { return say(M, function (p) { return p.son === s; }); };
        return satir(H.hasta, { 'HASTA KODU': h.kod, 'KOD TÜRÜ': h.kodTur, 'HASTA TÜRÜ': h.tur, 'KAYNAK': M.length ? 'EŞLEŞME + ÜRÜN TAŞIMA' : 'EŞLEŞME', 'EŞLEŞME SAYISI': E.length, 'EŞLEŞEN BAĞIŞÇI SAYISI': tekil(E, function (e) { return e.d.d; }), 'İLK TALEP TARİHİ': E[0].talep,
          'SON TALEP TARİHİ': E[E.length - 1].talep, 'NUMUNE ALINAN': say(E, function (e) { return e.nd === 'Alındı'; }), 'DTL TESLİM EDİLEN': say(E, function (e) { return e.dtl != null; }), 'NAKİL SÜRECİNE ALINAN': dur(['Nakil']), 'REZERVE': dur(['Rezerve']), 'SERBEST': dur(['Serbest']),
          'BAĞIŞÇI VAZGEÇTİ': dur(['Bağışçı Vazgeçti']), 'İNAKTİVASYON / İPTAL': dur(['Sistem İnaktivasyonu', 'Bağışçı Kaynaklı İptal']), 'SONUCU GİRİLMEMİŞ EŞLEŞME': dur(['']), 'ÜRÜN TAŞIMA SÜREÇ SAYISI': M.length, 'ÜRÜN TESLİM EDİLDİ': sn('TESLİM EDİLDİ'),
          'YURT DIŞINA GÖNDERİLDİ': sn('YURT DIŞINA GÖNDERİLDİ'), 'SÜREÇ DEVAM EDİYOR': say(M, function (p) { return p.grup === 'DEVAM EDİYOR'; }), 'TOPLANMADAN SONLANDI': say(M, function (p) { return p.grup === 'TOPLANMADAN SONLANDI'; }),
          'SÜREÇ SONUCU GİRİLMEMİŞ': say(M, function (p) { return p.grup === 'VERİ EKSİK'; }), 'YURT İÇİ/DIŞI': sonM ? (sonM.yd ? 'YURT DIŞI' : 'YURT İÇİ') : '', 'YÖNTEM': sonM ? sonM.yontem : '', 'SON NAKİL MERKEZİ': sonM ? sonM.nm : '', 'NAKİL MERKEZİ İLİ': sonM ? sonM.nmIl : '',
          'İLK ÜRÜN TESLİM TARİHİ': teslimT.length ? Math.min.apply(null, teslimT) : '', 'SON ÜRÜN TESLİM TARİHİ': teslimT.length ? Math.max.apply(null, teslimT) : '', 'SORUMLU BÖLGE SAYISI': Object.keys(sb).length, 'SORUMLU BÖLGELER': Object.keys(sb).sort().join(', '),
          'BAĞIŞÇI GİDERİ (TL)': r2(topla(M, function (p) { return topla(p.gd, function (g) { return g.tutar; }); })), 'ULAŞILAN AŞAMA': ASAMA[Math.max.apply(null, E.map(function (e) { return e.asamaNo; }))], 'UYARI SAYISI': h.uyari });
      });
      var esBas = H.es.slice(); if (boz === 'baslik') esBas[esBas.indexOf('NUMUNE DURUMU')] = 'NUMUNE SONUCU';

      /* süreç olayları (bağışçının olay sırası: tarih, sonra olay kodu) */
      var olay = olayYap(esL.map(function (z) { return z[0]; }), mihL.map(function (z) { return z[0]; }), gdL.map(function (z) { return z[0]; }));
      var sirali = olay.map(function (e, n) { return { e: e, n: n }; }).sort(function (x, y) { return x.e.unit < y.e.unit ? -1 : x.e.unit > y.e.unit ? 1 : (x.e.tarih == null ? 1e9 : x.e.tarih) - (y.e.tarih == null ? 1e9 : y.e.tarih) || x.e.kod - y.e.kod || x.n - y.n; });
      var oSira = {}, olayR = sirali.map(function (z) { var e = z.e; oSira[e.unit] = (oSira[e.unit] || 0) + 1; return [e.unit, e.hasta, oSira[e.unit], hucre(e.tarih), e.kod, OLAY[e.kod][0], OLAY[e.kod][1], e.sonuc, e.ayrinti, hucre(e.tutar), e.bkod, hucre(e.esNo), hucre(e.surecNo), e.gno]; });

      /* küçük sayfalar */
      var kbmR = [], kbmGor = {};
      for (var x = 0; x < 18; x++) KBM[x].forEach(function (k) { if (kbmGor[k]) return; kbmGor[k] = 1; kbmR.push([k, / BKM$/.test(k) ? 'BKM' : 'KBM', DT.MERKEZLER[x][3], KOD[x], AD[x], '', '', k, say(don, function (d) { return d.kbm === k; }), say(es, function (e) { return e.d.kbm === k; })]); });
      var kuryeR = [], gorev = {}; mihL.forEach(function (z) { if (z[0].kurye) gorev[z[0].kurye] = 1; });
      for (x = 0; x < 18; x++) bolgePersonel(x).forEach(function (r) { if (tr || x === b || gorev[r[0]]) kuryeR.push(r); });
      if (tr || gorev['UYDURMA FİRMA KURYESİ']) kuryeR.push(['UYDURMA FİRMA KURYESİ', 'FRM', 'FİRMA', say(mih, function (p) { return p.kurye === 'UYDURMA FİRMA KURYESİ'; }), 0, '', '']);
      var tmM = {}, nmM = {}, hkM = {};
      mihL.forEach(function (z) { var p = z[0], t = p.rtm || p.tm, q = tmM[t] || (tmM[t] = [t, 'UYDURMA İL', KOD[p.b], AD[p.b], 0, 0, 0]); q[4]++; if (p.toplandi) q[5]++; if (!p.rtm) q[6]++; if (p.nm) { var w = nmM[p.nm] || (nmM[p.nm] = [p.nm, p.nmIl, 0, 0, 0]); w[2]++; if (p.teslim) w[3]++; w[4]++; } });
      gdL.forEach(function (z) { var g = z[0], q = hkM[g.tur] || (hkM[g.tur] = [g.tur, g.hkod, g.tur.replace(/^\d{3}-+/, ''), g.kalem, 0, g.kisi, g.fonk, String(g.yil), 0, 0]); q[8]++; q[9] = r2(q[9] + g.tutar); });
      var uyari = [], uNo = 0, uEkle = function (onem, tablo, kayit, tur, acik, mevcut, onerilen, d, h, bk2, kaynak, sat) { uyari.push([++uNo, onem, tablo, String(kayit), tur, acik, mevcut, onerilen, d ? d.no : '', h ? h.kod : '', bk2, kaynak, sat]); };
      mihL.forEach(function (z) { var p = z[0]; if (p.kontrol !== 'UYGUN') uEkle(p.sira % 62 === 7 ? 'KRİTİK' : 'ORTA', 'ÜRÜN TAŞIMA', p.no, 'Teslim tarihi toplamadan önce', p.kontrol, '', '', p.d, p.h, KOD[p.b], 'UYDURMA_ÜRÜN_TAŞIMA.xlsx › URUN_TASIMA', p.sira + 2); });
      esL.forEach(function (z) { var e = z[0]; if (e.kontrol !== 'UYGUN') e.kontrol.split('; ').forEach(function (t, n) { uEkle('ORTA', 'EŞLEŞME', e.no, n ? 'Bağlı merkez yazımı' : 'Numune tarihi hafta sonu', t, '', n ? e.d.kbm : '', e.d, e.h, KOD[e.sorumlu], 'UYDURMA_EŞLEŞME.xlsx › ANA TABLO', e.i + 7); }); });
      gdL.forEach(function (z) { var g = z[0]; if (g.kontrol !== 'UYGUN') uEkle('ORTA', 'GİDER', g.no, 'Harcama kalemi uyuşmuyor', g.kontrol, g.kalem, '', g.p ? g.p.d : null, g.p ? g.p.h : null, bolgeKod(g.b), 'UYDURMA_MALİ_İŞLER_' + g.yil + '.xlsx › GİDER', g.satir); });
      donL.forEach(function (d) { if (d.bi === 'YOK') uEkle('BİLGİ', 'BAĞIŞÇI', d.no, 'Bilgi İşlem listesinde yok', 'Bağışçı eşleşme tablosunda var, Bilgi İşlem listesinde yok', '', '', d, null, KOD[d.b], 'UYDURMA_BİLGİ_İŞLEM.xlsx › Sayfa1', ''); });
      hasL.forEach(function (h) { if (h.kodTur === 'AD SOYAD') uEkle('BİLGİ', 'HASTA', h.kod, 'Hasta kodu yerine ad soyad', 'Kod yerine hastanın adı yazılmış', h.kod, '', null, h, '', 'UYDURMA_EŞLEŞME.xlsx › ANA TABLO', ''); });
      if (tr) uEkle('BİLGİ', 'AYLIK GÖSTERGE', '2026-12', 'Aylık Rapor sayısı girilmemiş', 'Aralık ayının rapor sayıları henüz yok', '', '', null, null, '', 'UYDURMA_MALİ_İŞLER_2026.xlsx › Aylık Rapor', '');
      var liste = [], lEkle = function (tablo, sutun, L, fn) { var M = {}; L.forEach(function (z) { var v = fn(z); if (v !== '' && v != null) M[v] = (M[v] || 0) + 1; }); Object.keys(M).sort().forEach(function (v) { liste.push([tablo, sutun, v, M[v]]); }); };
      lEkle('EŞLEŞME', 'NUMUNE DURUMU', esL, function (z) { return z[0].nd; }); lEkle('EŞLEŞME', 'DURUM', esL, function (z) { return z[0].durum; }); lEkle('EŞLEŞME', 'RED DURUMU', esL, function (z) { return z[0].red; });
      lEkle('EŞLEŞME', 'DEVİR DURUMU', esL, function (z) { return z[0].devir ? 'Devir' : 'Devir Yok'; }); lEkle('ÜRÜN TAŞIMA', 'SON DURUM', mihL, function (z) { return z[0].son; }); lEkle('ÜRÜN TAŞIMA', 'YÖNTEM', mihL, function (z) { return z[0].yontem; });
      lEkle('GİDER', 'FONKSİYON', gdL, function (z) { return z[0].fonk; }); lEkle('GİDER', 'KİŞİ', gdL, function (z) { return z[0].kisi; });
      // sözlük ve ilişkiler: gerçek kaynağın yapı beyanları (tests/vk-sozluk.js: sütun, veri türü, anahtar / bağlantı; 33 ilişki)
      var sozluk = VKSozluk.sozluk();
      var tanim = [['BAĞIŞÇI NO', 'Bağışçının ISBT barkodu (T00 + 10 rakam = 13 karakter).'], ['SORUMLU BÖLGE', 'Eşleşmeyi yürüten bölge: devir varsa devir yapılan bölge, yoksa bağışın yapıldığı bölge.'],
        ['EŞLEŞME SON DURUMU', 'Durum doluysa o; değilse DTL teslim tarihi varsa "DTL Teslim - Sonuç Bekleniyor"; numune Alındı ise "Numune Alındı - DTL Teslim Bekleniyor"; Beklemede ise "Numune Bekleniyor"; Alınmadı ise "Numune Alınmadı - Sonuç Girilmemiş".'],
        ['GİDER NO', 'Dosya yılı + kaynaktaki SIRA NO (ör. 2025-00001).'], ['BÖLGE İLİŞKİSİ ve SAYIMA GİRER', 'Türkiye dosyasında bütün kayıtlar sayıma girer. Bölge dosyasında yalnız bölgenin yürüttüğü kayıtlar sayılır.']];
      var iliski = VKSozluk.iliski();
      var degisiklik = [[1, 'KAYIT DÜZELTME', 'BAĞIŞÇI', donL[0].no, 'DOĞUM YERİ', 'uydurma yer 0', 'UYDURMA YER 0', 'büyük harf', 'Bilgi İşlem listesi', donL[0].no, '', 'UYDURMA_BİLGİ_İŞLEM.xlsx › Sayfa1', 2],
        [2, 'TOPLU KURAL', 'TÜM TABLOLAR', '', '', '', '', 'Boş hücre yer tutucusuz bırakıldı', '', '', '', '', ''], [3, 'YAPI', 'EŞLEŞME', '', 'SORUMLU BÖLGE KODU', '', '', 'Sütun eklendi', '', '', '', '', '']];
      var tarihR = []; for (var t = bugun - 9; t <= bugun; t++) { var tp = DT.parts(t); tarihR.push([t, tp.y, tp.m, AY_AD[tp.m - 1], 'Ç' + Math.ceil(tp.m / 3), tp.y + '-' + ('0' + tp.m).slice(-2), 51, tp.d, '', 'HAYIR']); }

      /* künye, ANA SAYFA, KONTROL */
      var sayim = function (L) { return say(L, function (z) { return z[2] === 'EVET'; }); }, sayimTutar = r2(topla(gdL, function (z) { return z[2] === 'EVET' ? z[0].tutar : 0; }));
      var kunye = [['VERİ KAYNAĞI SÜRÜMÜ', '2.0', 'Bu veri kaynağının sürümü. Her yeniden üretimde artar.'], ['YAPI SÜRÜMÜ', boz === 'yapi' ? '3' : '2', 'Sayfa ve sütun yapısının sürümü.'], ['ÜRETİM TARİHİ', DT.iso(bugun), 'Dosyanın üretildiği gün.'],
        ['KAPSAM', tr ? 'TÜRKİYE' : 'BÖLGE', 'TÜRKİYE: bütün kayıtlar. BÖLGE: tek bölgenin dosyası.'], ['BÖLGE KODU', tr ? 'TR' : KOD[b], 'Bölge dosyasında bölgenin kodu; Türkiye dosyasında TR.'], ['BÖLGE', tr ? 'TÜRKİYE GENELİ' : AD[b], 'Bölgenin adı.'],
        ['KAYNAK 1 · EŞLEŞME', 'UYDURMA_EŞLEŞME.xlsx › ANA TABLO', 'Eşleşme kayıtlarının kaynağı.'], ['KAYNAK 2 · BİLGİ İŞLEM', 'UYDURMA_BİLGİ_İŞLEM.xlsx › Sayfa1', 'Bağışçı kimlik bilgilerinin kaynağı.'],
        ['KAYNAK 3 · ÜRÜN TAŞIMA', 'UYDURMA_ÜRÜN_TAŞIMA.xlsx › URUN_TASIMA', 'Mihmandarlık ve ürün taşıma süreçlerinin kaynağı (son durumlar ' + DT.fmt(bugun) + ' itibarıyla).'],
        ['KAYNAK 4 · MALİ İŞLER', 'UYDURMA_MALİ_İŞLER.xlsx › GİDER', 'Gider kayıtlarının kaynağı.'], ['GİDER YILLARI', giderYillari.join(', '), 'GİDER tablosunun kapsadığı yıllar.'],
        ['EŞLEŞME: İLK TALEP TARİHİ', DT.iso(es[0].talep), 'Dosyadaki en eski eşleşme talebi.'], ['EŞLEŞME: SON TALEP TARİHİ', DT.iso(es[es.length - 1].talep), 'Dosyadaki en yeni eşleşme talebi.'],
        ['BAĞIŞÇI SATIRI', String(donL.length), 'BAĞIŞÇI tablosundaki satır sayısı.'], ['HASTA SATIRI', String(hasL.length), 'HASTA tablosundaki satır sayısı.'], ['EŞLEŞME SATIRI', String(esL.length + (boz === 'satir' ? 1 : 0)), 'EŞLEŞME tablosundaki satır sayısı.'],
        ['EŞLEŞME: SAYIMA GİREN', String(sayim(esL) + (boz === 'satir' ? 1 : 0)), 'İstatistiğe giren eşleşme sayısı.'], ['ÜRÜN TAŞIMA SATIRI', String(mihL.length), 'ÜRÜN TAŞIMA tablosundaki satır sayısı.'], ['ÜRÜN TAŞIMA: SAYIMA GİREN', String(sayim(mihL)), 'İstatistiğe giren süreç sayısı.'],
        ['GİDER SATIRI', String(gdL.length), 'GİDER tablosundaki satır sayısı.'], ['GİDER: SAYIMA GİREN', String(sayim(gdL)), 'İstatistiğe giren gider kaydı sayısı.'], ['GİDER: SAYIMA GİREN TUTAR (TL)', sayimTutar.toFixed(2), 'İstatistiğe giren giderlerin toplamı (ondalık ayırıcı nokta).'],
        ['SÜREÇ OLAYI SATIRI', String(olayR.length), 'SÜREÇ OLAYLARI tablosundaki satır sayısı.'], ['VERİ UYARISI SATIRI', String(uyari.length), 'VERİ UYARILARI tablosundaki satır sayısı.']];
      var E0 = esL.map(function (z) { return z[0]; }), M0 = mihL.map(function (z) { return z[0]; }), G0 = gdL.map(function (z) { return z[0]; }), K1 = [];
      if (boz === 'satir') E0 = E0.concat([es[es.length - 1]]);   // kaynak dosyalardaki sayım: eksilen satır da sayılmıştı
      if (tr) {
        K1.push(['Eşleşme: kayıt sayısı', E0.length], ['Eşleşme: tekil bağışçı', tekil(E0, function (e) { return e.d.d; })]);
        yillar(E0, function (e) { return e.talep; }).forEach(function (y) { K1.push(['Eşleşme: ' + y + ' yılı talebi', say(E0, function (e) { return e.tyil === y; })]); });
        K1.push(['Eşleşme: numune bekleyen', say(E0, function (e) { return e.nd === 'Beklemede'; })], ['Eşleşme: numunesi alınan', say(E0, function (e) { return e.nd === 'Alındı'; })], ['Eşleşme: DTL teslim tarihi dolu', say(E0, function (e) { return e.dtl != null; })],
          ['Eşleşme: devir', say(E0, function (e) { return e.devir; })]);
        ['Nakil', 'Rezerve', 'Serbest', 'Bağışçı Vazgeçti', 'Sistem İnaktivasyonu', 'Bağışçı Kaynaklı İptal'].forEach(function (dr) { K1.push(['Eşleşme: durumu ' + dr, say(E0, function (e) { return e.durum === dr; })]); });
        K1.push(['Eşleşme: numune alım süresi dolu kayıt', say(E0, function (e) { return e.nd === 'Alındı'; })], ['Eşleşme: numune alım sürelerinin toplamı (gün)', topla(E0, function (e) { return e.nd === 'Alındı' ? e.ntar - e.talep : 0; })],
          ['Eşleşme: bağışçı yaşlarının toplamı', topla(E0, function (e) { return e.tyil - e.d.dy; })], ['Bilgi İşlem: bağışçı sayısı', say(donL, function (d) { return d.bi === 'VAR'; })],
          ["Bilgi İşlem'de olup eşleşmesi olmayan bağışçı", say(donL, function (d) { return d.bi === 'VAR' && !d.es.length; })], ["Eşleşmede olup Bilgi İşlem'de olmayan bağışçı", say(donL, function (d) { return d.bi === 'YOK' && d.es.length; })],
          ['Bağışçı: toplam (eşleşme ve Bilgi İşlem birleşimi)', donL.length], ['Bilgi İşlem: toplam kan bağışı adedi', topla(donL, function (d) { return d.kan; })],
          ['Ürün taşıma: süreç sayısı', M0.length], ['Ürün taşıma: tekil bağışçı', tekil(M0, function (p) { return p.d.d; })], ['Ürün taşıma: TESLİM EDİLDİ', say(M0, function (p) { return p.teslim; })],
          ['Ürün taşıma: YURT DIŞINA GÖNDERİLDİ', say(M0, function (p) { return p.toplandi && p.yd; })], ['Ürün taşıma: toplama durumu TOPLANDI', say(M0, function (p) { return p.toplandi; })], ['Ürün taşıma: SK gidildi = EVET', say(M0, function (p) { return p.skGecti; })],
          ['Ürün taşıma: YURT DIŞI süreç', say(M0, function (p) { return p.yd; })], ['Gider: kayıt sayısı (bütün yıllar)', G0.length], ['Gider: toplam tutar (TL, bütün yıllar)', r2(topla(G0, function (g) { return g.tutar; }))]);
        giderYillari.forEach(function (y) {
          var Y = G0.filter(function (g) { return g.yil === y; }), f = function (a) { return r2(topla(Y, function (g) { return g.fonk === a ? g.tutar : 0; })); }, Bg = Y.filter(function (g) { return g.kisi === 'BAĞIŞÇI'; });
          K1.push(['Gider ' + y + ': kayıt sayısı', Y.length], ['Gider ' + y + ': toplam tutar (TL)', r2(topla(Y, function (g) { return g.tutar; }))], ['Gider ' + y + ': kazanım (TL)', f('KAZANIM')], ['Gider ' + y + ': mihmandarlık (TL)', f('MİHMANDARLIK')],
            ['Gider ' + y + ': ürün taşıma (TL)', f('ÜRÜN TAŞIMA')], ['Gider ' + y + ': bağışçı gideri kayıt sayısı', Bg.length], ['Gider ' + y + ': bağışçı gideri tutarı (TL)', r2(topla(Bg, function (g) { return g.tutar; }))],
            ['Gider ' + y + ': bağışçı konaklama gün sayısı', topla(Bg, function (g) { return g.gun; })]);
        });
        [2025, 2026].forEach(function (y) {
          K1.push(['Gelir ' + y + ': toplam (TL)', r2(topla(gelir, function (r) { return r[2] === y ? r[9] : 0; }))], ['Gelir ' + y + ': teslim edilen tüp sayısı', topla(gelir, function (r) { return r[2] === y ? r[6] || 0 : 0; })],
            ['Tıbbi sarf ' + y + ': toplam (TL)', r2(topla(sarf, function (r) { return r[0] === y ? r[9] : 0; }))]);
        });
      } else {
        var kendi = function (g) { return g.b === b; };
        K1.push(['Eşleşme: sorumlu bölgesi bu bölge olan kayıt', say(E0, function (e) { return e.sorumlu === b; })], ['Ürün taşıma: bu bölgenin takip ettiği süreç', say(M0, function (p) { return p.b === b; })],
          ['Ürün taşıma: bağışçısı bu bölgeden olan süreç', say(M0, function (p) { return p.e.sorumlu === b; })], ['Gider: bu bölgenin gider kaydı', say(G0, kendi)], ['Gider: bu bölgenin gider tutarı (TL)', r2(topla(G0, function (g) { return kendi(g) ? g.tutar : 0; }))]);
        giderYillari.forEach(function (y) { K1.push(['Gider ' + y + ': bu bölgenin gider tutarı (TL)', r2(topla(G0, function (g) { return kendi(g) && g.yil === y ? g.tutar : 0; }))]); });
        K1.push(['Bağışçı: güncel bölgesi bu bölge olan', say(donL, function (d) { return d.b === b; })], ['Bağışçı: T.C. kimlik no dolu kart', say(donL, function (d) { return !!d.tc; })]);
      }
      var kontrol = [['KONTROL · UYDURMA veri kaynağı'], [''], ['1. Kaynak dosyalarla mutabakat'], ['Kontrol', 'Kaynak dosyada', 'Bu dosyada', 'Sonuç']].concat(K1.map(function (z) { return [z[0], z[1], z[1], 'TUTUYOR']; }))
        .concat([[''], ['2. Anahtar ve ilişki bütünlüğü'], ['Kontrol', 'Beklenen', 'Bu dosyada', 'Sonuç'], ['EŞLEŞME: EŞLEŞME NO tekrar eden anahtar', 0, 0, 'TUTUYOR'], ['EŞLEŞME[BAĞIŞÇI NO] → BAĞIŞÇI[BAĞIŞÇI NO] karşılığı olmayan değer', 0, 0, 'TUTUYOR']]);

      var EKS = {
        'BÖLGE': bolgeSatirlari(), 'KBM': kbmR, 'BÖLGE ÖZET': ozetSatirlari(b), 'AYLIK GÖSTERGE': aylik, 'HARCAMA KALEMİ': Object.keys(hkM).sort().map(function (k) { return hkM[k]; }), 'TOPLAMA MERKEZİ': Object.keys(tmM).sort().map(function (k) { return tmM[k]; }),
        'NAKİL MERKEZİ': Object.keys(nmM).sort().map(function (k) { return nmM[k]; }), 'KURYE': kuryeR, 'TARİH': tarihR, 'LİSTELER': liste, 'DOSYA BİLGİSİ': kunye, 'VERİ UYARILARI': uyari, 'DEĞİŞİKLİK KAYDI': degisiklik, 'SÖZLÜK': sozluk, 'TANIMLAR': tanim, 'İLİŞKİLER': iliski };
      if (tr) { EKS['GELİR'] = gelir; EKS['BÜTÇE'] = butce; EKS['TIBBİ SARF'] = sarf; }
      var sayfaSay = { 'BAĞIŞÇI': donR.length, 'HASTA': hasR.length, 'EŞLEŞME': esR.length + (boz === 'satir' ? 1 : 0), 'ÜRÜN TAŞIMA': mihR.length, 'GİDER': gdR.length, 'SÜREÇ OLAYLARI': olayR.length };
      Object.keys(EKS).forEach(function (a) { sayfaSay[a] = EKS[a].length; });
      var sira2 = ['BAĞIŞÇI', 'HASTA', 'EŞLEŞME', 'ÜRÜN TAŞIMA', 'GİDER', 'SÜREÇ OLAYLARI', 'BÖLGE', 'KBM', 'BÖLGE ÖZET', 'AYLIK GÖSTERGE', 'GELİR', 'BÜTÇE', 'TIBBİ SARF', 'HARCAMA KALEMİ', 'TOPLAMA MERKEZİ', 'NAKİL MERKEZİ', 'KURYE', 'TARİH', 'LİSTELER', 'DOSYA BİLGİSİ',
        'VERİ UYARILARI', 'DEĞİŞİKLİK KAYDI', 'SÖZLÜK', 'TANIMLAR', 'İLİŞKİLER'].filter(function (a) { return a in sayfaSay; });
      var ana = [['KÖK HÜCRE VERİ KAYNAĞI · UYDURMA deneme verisi'], [tr ? 'TÜRKİYE GENELİ' : AD[b] + ' BÖLGESİ'], [''], ['', 'SAYFA', 'SATIR', 'İÇERİK']].concat(sira2.map(function (a) { return ['', a, sayfaSay[a], 'UYDURMA açıklama']; }));

      S.push(['ANA SAYFA', ana, [1, 2, 3, 4]], ['BAĞIŞÇI', [H.bagisci].concat(donR)], ['HASTA', [H.hasta].concat(hasR)], ['EŞLEŞME', [esBas].concat(esR)], ['ÜRÜN TAŞIMA', [H.mih].concat(mihR)], ['GİDER', [H.mali].concat(gdR)], ['SÜREÇ OLAYLARI', [EK['SÜREÇ OLAYLARI']].concat(olayR)]);
      ['BÖLGE', 'KBM', 'BÖLGE ÖZET', 'AYLIK GÖSTERGE', 'GELİR', 'BÜTÇE', 'TIBBİ SARF', 'HARCAMA KALEMİ', 'TOPLAMA MERKEZİ', 'NAKİL MERKEZİ', 'KURYE', 'TARİH', 'LİSTELER', 'DOSYA BİLGİSİ', 'VERİ UYARILARI', 'DEĞİŞİKLİK KAYDI'].forEach(function (a) { if (EKS[a]) S.push([a, [EK[a]].concat(EKS[a])]); });
      S.push(['KONTROL', kontrol, [1, 2, 3, 4]]);
      ['SÖZLÜK', 'TANIMLAR', 'İLİŞKİLER'].forEach(function (a) { S.push([a, [EK[a]].concat(EKS[a])]); });
      var ilis = function (L) { var M = {}; L.forEach(function (z) { M[z[1]] = (M[z[1]] || 0) + 1; }); return M; };
      var anahtar = { es: esL.map(function (z) { return String(z[0].no); }), mih: mihL.map(function (z) { return String(z[0].no); }), mali: gdL.map(function (z) { return z[0].no; }), bagisci: donL.map(function (d) { return d.no; }), hasta: hasL.map(function (h) { return h.kod; }),
        kurye: kuryeR.map(function (r) { return r[0]; }), uyari: uyari.map(function (r) { return [r[2], r[3], r[4]].join('|'); }), olay: olay.map(olayAnahtar), iliski: { es: ilis(esL), mih: ilis(mihL), mali: ilis(gdL) } };
      return { buf: kitap(S), anahtar: anahtar, say: { bagisci: donR.length, hasta: hasR.length, es: esR.length, esSayim: sayim(esL), mih: mihR.length, mihSayim: sayim(mihL), mali: gdR.length, maliSayim: sayim(gdL), maliTutar: sayimTutar, olay: olayR.length, uyari: uyari.length },
        olay: olay.map(olayAnahtar).sort(), kontrol: K1, sayfa: sayfaSay, kurye: kuryeR.length };
    };

    /* ---------------- 4. beklenenler (düz sayımla) ---------------- */
    var B = { bugun: bugun, kod: KOD, ad: AD, model: { don: don, has: has, es: es, mih: mih, gd: gd }, tc: don.map(function (d) { return d.tc; }).filter(Boolean), ozet: OZ, ozetTR: ozetTR, ozetYillar: ozetYillar, giderYillari: giderYillari,
      gelir: gelir, sarf: sarf, butce: butce, aylik: aylik,
      bolge: KOD.map(function (k, b) {
        var kendi = es.filter(function (e) { return e.bi === b; }), gelen = es.filter(function (e) { return e.devir && e.hedef === b; });
        return { kod: k, ad: AD[b], bagisci: say(don, function (d) { return d.b === b; }), sorumlu: say(es, function (e) { return e.sorumlu === b; }), kendi: kendi.length, gelen: gelen.length, giden: say(kendi, function (e) { return e.devir; }),
          hastaAd: say(kendi.concat(gelen), function (e) { return e.h.kodTur === 'AD SOYAD'; }), surec: say(mih, function (p) { return p.b === b; }), kuryeBaska: say(mih, function (p) { return p.toplandi && p.kb === b && p.b !== b; }),
          giderN: say(gd, function (g) { return g.b === b; }), gider: r2(topla(gd, function (g) { return g.b === b ? g.tutar : 0; })), bagisciGideri: say(gd, function (g) { return g.b === b && g.kisi === 'BAĞIŞÇI'; }), bagliGider: say(gd, function (g) { return g.b === b && !!g.p && g.p.b === b; }), personel: 3 };   // donöre bağlı gider: süreci de bu bölgenin (başka bölgenin sürecine ödenen gider bölgede donöre bağlanmaz)
      }) };
    var onbellek = {};
    var uret = function (b) { return onbellek[b] || (onbellek[b] = dosya(b)); };
    return { turkiye: function () { return uret(-1).buf; }, bolge: function (b) { return uret(b).buf; }, bilgi: function (b) { var z = uret(b == null ? -1 : b); return { say: z.say, olay: z.olay, kontrol: z.kontrol, sayfa: z.sayfa, kurye: z.kurye, anahtar: z.anahtar }; },
      ad: 'UYDURMA_TÜRKİYE_VERİ_KAYNAĞI.xlsx', bolgeAd: function (b) { return ('0' + (b + 1)).slice(-2) + '_UYDURMA_' + AD[b].replace(/ /g, '_') + '_VERİ_KAYNAĞI.xlsx'; }, b: B, bugun: bugun };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = VKOrnek;
  root.VKOrnek = VKOrnek;
})(typeof window !== 'undefined' ? window : this);
