/* Donör Takip – Veri kaynağı (VK, 1.0.109): “KÖK HÜCRE VERİ KAYNAĞI” çalışma kitabı ana kaynaktır.
 * Tek dosyada eşleşme, mihmandarlık / ürün taşıma ve mali işler kayıtları, bağışçı ve hasta kartları, bölge ve merkez tanımları, gelir,
 * bütçe, tıbbi sarf, veri uyarıları ve değişiklik kaydı bulunur (Türkiye dosyası: bütün kayıtlar · bölge dosyası: tek bölge, aynı yapı).
 * Bütün birimler ve 18 bölge bu kaynaktan beslenir:
 *   EŞLEŞME, ÜRÜN TAŞIMA, GİDER   → Koordinasyon kayıt tabloları (KT: es · mih · mali). Sütunların hepsi dosyadaki adıyla okunur; programın
 *                                   tanıdığı ad (VK.SEMA’daki karşılık) T.HK’de durur: masalar, Türkiye istatistikleri (GM) ve bölge
 *                                   paketleri (BK) klasik tablolarla aynı kodla çalışır.
 *   BAĞIŞÇI, HASTA                → kişi kartları (sütun sütun, sözlük kodlu): donör ve hasta kartındaki kimlik ve özet bilgileri.
 *   küçük sayfalar                → olduğu gibi saklanır (VK.EK): bölge, KBM, bölge özeti, aylık gösterge, gelir, bütçe, tıbbi sarf,
 *                                   harcama kalemi, merkezler, kurye, listeler, veri uyarıları, değişiklik kaydı, sözlük, tanımlar, ilişkiler.
 *   SÜREÇ OLAYLARI                → saklanmaz: üç kayıt tablosundan aynı kurallarla üretilir (VK.olaylar); satır sayısı dosyanın künyesiyle
 *                                   karşılaştırılır. TARİH (takvim), ANA SAYFA ve KONTROL (sunum, formül) veri taşımaz.
 * BAĞIŞÇI sayfasındaki T.C. Kimlik No tablonun sütunlarına girmez, satırın yanında T.tc’de durur (js/tckn.js): donör kartı, arama ve bölgenin
 * eşleşme kaydı kullanır; veritabanına, Power BI’a ve istatistiklere gitmez. Başka hiçbir sütun dışarıda bırakılmaz.
 * Yükleme, dosyanın kendi künyesi (DOSYA BİLGİSİ), sayfa listesi (ANA SAYFA) ve kaynak dosyalarla mutabakat tablosuyla (KONTROL) denetlenir
 * (VK.denetle): sayılar ve tutarlar uygulamadaki tablolardan yeniden hesaplanır; biri tutmazsa yükleme kaydedilmez.
 * Saf işlevler; arayüz app.js’tedir. Testler: tests/veri-kaynagi.test.js (uydurma kaynak: tests/vk-ornek.js).
 */
(function (root) {
  'use strict';
  var DT = root.DT, VK = {};
  var S = function (v) { return v == null ? '' : String(v); };
  var fold = function (s) { return DT.fold(S(s)); };
  var bk = function (s) { return fold(s).replace(/\s+/g, ' ').trim(); };
  var yaz = function (v) { return S(v).replace(/\s+/g, ' ').trim(); };
  var isNum = function (v) { return typeof v === 'number' && isFinite(v); };
  var bosMu = function (v) { return v == null || v === '' || (typeof v === 'string' && v.trim() === ''); };
  var gun = function (v) { return isNum(v) && v > 20000 && v < 80000 ? Math.floor(v) : null; };
  var r2 = function (v) { return Math.round(v * 100) / 100; };
  var esit = function (a, b) { return bk(a) === bk(b); };

  VK.TUR = 'donortakip-veri-kaynagi';
  VK.SURUM = 1;
  VK.YAPI = [2];   // tanınan yapı sürümleri (DOSYA BİLGİSİ › YAPI SÜRÜMÜ)
  VK.AD = 'Veri kaynağı';

  /* ---------------- bölgeler ----------------
   * Veri kaynağındaki üç harfli bölge kodları, DT.MERKEZLER (= GM.BOLGE) sırasıyla. GNM: Genel Müdürlük (Kan Hizmetleri) · FRM, SBK: dış birim */
  VK.BOLGE_KOD = ['AVR', 'BAK', 'BAN', 'BKD', 'DAK', 'DAN', 'DKD', 'EGE', 'GAN', 'GBA', 'GDO', 'GEG', 'GMR', 'IAN', 'KMR', 'OAK', 'OAN', 'OKD'];
  var KOD_SIRA = {}; VK.BOLGE_KOD.forEach(function (k, i) { KOD_SIRA[k] = i; });
  /** bölge kodu → 0–17 bölge · 18 Genel Müdürlük · 19 dış birim / tanınmayan · -1 boş */
  VK.bolgeIdx = function (kod) { var k = yaz(kod).toUpperCase(); return !k ? -1 : k in KOD_SIRA ? KOD_SIRA[k] : k === 'GNM' ? 18 : 19; };
  VK.bolgeKod = function (i) { return i >= 0 && i < 18 ? VK.BOLGE_KOD[i] : i === 18 ? 'GNM' : ''; };
  /** veri kaynağındaki bölge adı (BAĞIŞ BÖLGESİ: “ORTA ANADOLU”) → kod; tanınmazsa '' */
  var adKod = function (v) { var G = root.GM, i = G ? G.bolgeIdx(v) : -1; return VK.bolgeKod(i); };
  VK.bolgeAd = function (i) { var G = root.GM; return G && G.BOLGE[i] ? G.BOLGE[i].ad.toLocaleUpperCase('tr-TR') : ''; };

  /* ---------------- yapı (YAPI SÜRÜMÜ 2) ----------------
   * Her sütun: [veri kaynağındaki başlık, programın tanıdığı başlık (yoksa ''), hesaplanan mı (1: kaynak dosyadan değil, üretimde hesaplanmış)]
   * Hesaplanan sütun kayıt kartında salt okunur; uygulamada kayıt değişince aynı kuralla yeniden hesaplanabilenler güncellenir (VK.turet). */
  var s = function (L) { return L.map(function (x) { var p = x.split('|'); return [p[0], p[1] || '', p[2] === 'h' ? 1 : 0]; }); };
  VK.SEMA = {
    es: { sayfa: 'EŞLEŞME', anahtar: 'EŞLEŞME NO', isaret: ['EŞLEŞME NO', 'BAĞIŞÇI NO', 'TALEP TARİHİ', 'SORUMLU BÖLGE KODU'],
      s: s(['EŞLEŞME NO|Kayıt No', 'BAĞIŞÇI NO|Bağışçı Unit No', 'BAĞIŞÇI ADI SOYADI|Bağışçının Adı-Soyadı', 'HASTA KODU|Hasta Kodu', 'HASTA TÜRÜ|Hasta Türü', 'TALEP TARİHİ|Talep Tarihi', 'TALEP YILI|Talep Yılı|h',
        'BAĞIŞ BÖLGESİ|Bağışta Bulunulan GVM', 'BAĞLI KBM / BKM|Bağlı KBM / BKM', 'BAĞIŞ MERKEZİ YERİ|Bağışta Bulunulan il', 'DEVİR DURUMU|Devir Durumu', 'DEVREDEN BÖLGE|Devreden KHBM', 'DEVİR YAPILAN BÖLGE|Devir Yapılan KHBM',
        'DEVİR TARİHİ|Devir Tarihi', 'SORUMLU BÖLGE KODU||h', 'SORUMLU BÖLGE|Sorumlu Bölge|h', 'NUMUNE TARİHİ|Konfirmasyon Numunesi Alındı / Alınmadı Tarihi', 'NUMUNE DURUMU|Konfirmasyon Numunesi Durum', 'DTL TESLİM TARİHİ|DTL Teslim Tarihi',
        'DURUM|Durum', 'VAZGEÇME / İNAKTİVASYON NEDENİ|Vazgeçme / İnaktivasyon Nedenleri', 'RED DURUMU|Red Durumu', 'GEÇİCİ RED SÜRESİ (AY)|Geçici Red Süresi (ay)', 'DURUM TARİHİ|Durum Tarihi', 'GEÇİCİ RED BİTİŞ (HESAP)||h', 'NOTLAR|Notlar',
        'CİNSİYET (KAYIT)|Cinsiyet', 'DOĞUM YILI (KAYIT)|Doğum Yılı', 'NÜFUSA KAYITLI İL (KAYIT)|Nüfusa Kayıtlı İl', 'BAĞIŞÇI YAŞI|Bağışçı Yaşı (talep yılı)|h', 'BAĞIŞÇININ KAÇINCI EŞLEŞMESİ||h', 'HASTANIN KAÇINCI EŞLEŞMESİ||h',
        'NUMUNE ALIM SÜRESİ (GÜN)|Numune Alım Süresi (gün)|h', 'NUMUNE-DTL SÜRESİ (GÜN)||h', 'EŞLEŞME SON DURUMU||h', 'ÜRÜN TAŞIMA SÜREÇ SAYISI||h', 'SON SÜREÇ NO||h', 'ÜRÜN TAŞIMA SON DURUMU||h', 'YÖNTEM||h', 'ULAŞILAN AŞAMA||h',
        'GENEL SON DURUM||h', 'SÜREÇ GİDERİ (TL)||h', 'HASTA KODU (KAYNAKTAKİ YAZIM)||h', 'BÖLGE İLİŞKİSİ||h', 'SAYIMA GİRER||h', 'VERİ KONTROL||h', 'KAYNAK SATIR||h']) },
    mih: { sayfa: 'ÜRÜN TAŞIMA', anahtar: 'SÜREÇ NO', isaret: ['SÜREÇ NO', 'BAĞIŞÇI NO', 'SÜRECİ TAKİP EDEN KHBM', 'TAKİP EDEN BÖLGE KODU'],
      s: s(['SÜREÇ NO|SIRA NO', 'BAĞIŞÇI NO|T00 BARKOD', 'BAĞIŞÇI ADI SOYADI|BAĞIŞÇI ADI SOYADI', 'HASTA KODU|HASTA KODU', 'EŞLEŞME NO||h', 'EŞLEŞME BAĞI||h', 'AYNI BAĞIŞÇI SÜREÇ SIRASI|AYNI BAĞIŞÇI SÜREÇ SIRASI', 'YURT İÇİ/DIŞI|YURT İÇİ/DIŞI',
        'YÖNTEM|YÖNTEM', 'BAĞIŞÇININ ADRES İLİ|BAĞIŞÇININ ADRES İLİ', 'TALEBİN GELDİĞİ TARİH|TALEBİN GELDİĞİ TARİH', 'TALEP ÇEŞİDİ|TALEP ÇEŞİDİ', 'SÜRECİ TAKİP EDEN KHBM|SÜRECİ TAKİP EDEN KHBM', 'TOPLAMA (AFEREZ) MERKEZİ|TOPLAMA (AFEREZ) MERKEZİ',
        'TOPLAMA (AFEREZ) MERKEZİ İLİ|TOPLAMA (AFEREZ) MERKEZİ İLİ', 'REVİZE TM', 'ŞEHİR İÇİ/DIŞI|ŞEHİR İÇİ/DIŞI', 'SK TARİHİ|SK TARİHİ', 'SK GİDİLDİ Mİ?|SK GİDİLDİ Mİ?', 'SK İPTAL/ERTELEME/VAZGEÇME|SK İPTAL/ERTELEME/VAZGEÇME',
        'SK İPTAL/ERTELEME/VAZGEÇME NEDENİ|SK İPTAL/ERTELEME/VAZGEÇME NEDENİ', 'REVİZE SK TARİHİ|REVİZE SK TARİHİ', 'REVİZE SK GİDİLDİ Mİ?|REVİZE SK GİDİLDİ Mİ?', 'REVİZE SK İPTAL/ERTELEME/VAZGEÇME|REVİZE SK İPTAL/ERTELEME/VAZGEÇME',
        'REVİZE SK İPTAL/ERTELEME/VAZGEÇME NEDENİ', 'SON SK TARİHİ|SON SK TARİHİ', 'BAĞIŞÇI VAZGEÇME TARİHİ|BAĞIŞÇI VAZGEÇME TARİHİ', 'SAĞLIK DEĞERLENDİRME SONUCU|SAĞLIK DEĞERLENDİRME SONUCU', 'DURUMUN NEDENİ|DURUMUN NEDENİ', 'IDM TEKRARI|IDM TEKRARI',
        'NUMUNE TESLİMİ - NAKİL MERKEZİ', 'NUMUNE TESLİMİ - HALK SAĞLIĞI', 'NUMUNE TESLİMİ - KIZILAY', 'GCSF BAŞLAMA TARİHİ|GCSF BAŞLAMA TARİHİ', 'ÜRÜN TOPLAMA TARİHİ|ÜRÜN TOPLAMA TARİHİ', 'ÜRÜN TOPLAMA ERTELEME/İPTAL|ÜRÜN TOPLAMA ERTELEME/İPTAL',
        'ÜRÜN TOPLAMA ERTELEME/İPTAL NEDENİ|ÜRÜN TOPLAMA ERTELEME/İPTAL NEDENİ', 'REVİZE ÜRÜN TOPLAMA TARİHİ|REVİZE ÜRÜN TOPLAMA TARİHİ', 'REVİZE ÜRÜN TOPLAMA ERTELEME/İPTAL|REVİZE ÜRÜN TOPLAMA ERTELEME/İPTAL',
        'İKİNCİ GÜN ÜRÜN TOPLAMA TARİHİ|İKİNCİ GÜN ÜRÜN TOPLAMA TARİHİ', 'ÜRÜN TAŞIMA TARİHİ|ÜRÜN TAŞIMA TARİHİ', 'BÖLGE ADI|BÖLGE ADI', '1. KURYE|1. KURYE', '2. KURYE (TESLİM EDEN)|2. KURYE (TESLİM EDEN)', 'NAKİL MERKEZİ İLİ|NAKİL MERKEZİ İLİ',
        'TESLİM NAKİL MERKEZİ|TESLİM NAKİL MERKEZİ', 'TOPLAMA DURUMU|TOPLAMA DURUMU', 'TESLİM TARİHİ|TESLİM TARİHİ', 'TESLİM DURUMU|TESLİM DURUMU', 'ÜRÜN TAŞIMA ŞEHİR İÇİ/DIŞI|ÜRÜN TAŞIMA ŞEHİR İÇİ/DIŞI', 'VASITA|VASITA', 'NOTLAR|NOTLAR',
        'SON DURUM||h', 'SON DURUM GRUBU||h', 'TAKİP EDEN BÖLGE KODU||h', 'KURYE BÖLGE KODU||h', 'BAĞIŞÇI SORUMLU BÖLGE KODU||h', 'GEÇERLİ TOPLAMA MERKEZİ||h', 'TALEP YILI||h', 'SÜREÇ GİDERİ (TL)||h', 'GİDER KAYIT SAYISI||h',
        'HASTA KODU (KAYNAKTAKİ YAZIM)||h', 'BAĞIŞÇI NO (KAYNAKTAKİ YAZIM)||h', 'BÖLGE İLİŞKİSİ||h', 'SAYIMA GİRER||h', 'VERİ KONTROL||h', 'KAYNAK SATIR||h']) },
    mali: { sayfa: 'GİDER', anahtar: 'GİDER NO', isaret: ['GİDER NO', 'KAYNAK SIRA NO', 'BÖLGE KODU', 'TUTAR (TL)'],
      s: s(['GİDER NO||h', 'KAYNAK SIRA NO|SIRA NO', 'TARİH|TARİH', 'YIL||h', 'AY|AY', 'BÖLGE KODU||h', 'BÖLGE|BÖLGE', 'FONKSİYON|FONKSİYON', 'HARCAMA KALEMİ|HARCAMA KALEMİ', 'GİDER TÜRÜ|NOT', 'HESAP KODU||h', 'KİŞİ|KİŞİ',
        'BAĞIŞÇI İSMİ (KAYNAK)|BAĞIŞÇI İSMİ', 'BAĞIŞÇI NO||h', 'BAĞIŞÇI ADI SOYADI||h', 'SÜREÇ NO||h', 'EŞLEŞME NO||h', 'HASTA KODU||h', 'BAĞ GÜVENİ||h', 'BAĞ AÇIKLAMASI||h', 'REFAKATÇİ DURUMU|REFAKATÇİ DURUMU',
        'KONAKLAMA GÜN SAYISI|KONAKLAMA GÜN SAYISI', 'TUTAR (TL)|TUTAR', 'EK NOT', 'BÖLGE İLİŞKİSİ||h', 'SAYIMA GİRER||h', 'VERİ KONTROL||h', 'KAYNAK SATIR||h']) },
    bagisci: { sayfa: 'BAĞIŞÇI', anahtar: 'BAĞIŞÇI NO',
      s: s(['BAĞIŞÇI NO', 'AD SOYAD', 'T.C. KİMLİK NO', 'CİNSİYET', 'DOĞUM TARİHİ', 'DOĞUM YILI||h', 'DOĞUM YERİ', 'NÜFUSA KAYITLI İL', 'ÖĞRENİM DURUMU', 'MESLEK', 'BAĞLI KBM / BKM', 'KBM İLİ', 'BÖLGE KODU||h', 'BÖLGE||h',
        'TOPLAM KAN BAĞIŞI (ADET)', 'SON KAN BAĞIŞI TARİHİ', 'BİLGİ İŞLEM KAYDI||h', 'EŞLEŞME SAYISI||h', 'EŞLEŞEN HASTA SAYISI||h', 'İLK TALEP TARİHİ||h', 'SON TALEP TARİHİ||h', 'NUMUNE ALINAN EŞLEŞME||h', 'DTL TESLİM EDİLEN EŞLEŞME||h',
        'SON EŞLEŞME NO||h', 'SON EŞLEŞME DURUMU||h', 'KALICI RED||h', 'SON RED DURUMU||h', 'SON RED TARİHİ||h', 'GEÇİCİ RED BİTİŞ (HESAP)||h', 'ÜRÜN TAŞIMA SÜREÇ SAYISI||h', 'TOPLANAN ÜRÜN||h', 'TESLİM EDİLEN ÜRÜN||h', 'SON SÜREÇ NO||h',
        'SON SÜREÇ DURUMU||h', 'SON ÜRÜN TESLİM TARİHİ||h', 'GİDER KAYIT SAYISI||h', 'TOPLAM GİDER (TL)||h', 'KONAKLAMA GÜN SAYISI||h', 'ULAŞILAN AŞAMA||h', 'GENEL SON DURUM||h', 'UYARI SAYISI||h']) },
    hasta: { sayfa: 'HASTA', anahtar: 'HASTA KODU',
      s: s(['HASTA KODU', 'KOD TÜRÜ||h', 'HASTA TÜRÜ', 'KAYNAK||h', 'EŞLEŞME SAYISI||h', 'EŞLEŞEN BAĞIŞÇI SAYISI||h', 'İLK TALEP TARİHİ||h', 'SON TALEP TARİHİ||h', 'NUMUNE ALINAN||h', 'DTL TESLİM EDİLEN||h', 'NAKİL SÜRECİNE ALINAN||h',
        'REZERVE||h', 'SERBEST||h', 'BAĞIŞÇI VAZGEÇTİ||h', 'İNAKTİVASYON / İPTAL||h', 'SONUCU GİRİLMEMİŞ EŞLEŞME||h', 'ÜRÜN TAŞIMA SÜREÇ SAYISI||h', 'ÜRÜN TESLİM EDİLDİ||h', 'YURT DIŞINA GÖNDERİLDİ||h', 'SÜREÇ DEVAM EDİYOR||h',
        'TOPLANMADAN SONLANDI||h', 'SÜREÇ SONUCU GİRİLMEMİŞ||h', 'YURT İÇİ/DIŞI', 'YÖNTEM', 'SON NAKİL MERKEZİ', 'NAKİL MERKEZİ İLİ', 'İLK ÜRÜN TESLİM TARİHİ||h', 'SON ÜRÜN TESLİM TARİHİ||h', 'SORUMLU BÖLGE SAYISI||h', 'SORUMLU BÖLGELER||h',
        'BAĞIŞÇI GİDERİ (TL)||h', 'ULAŞILAN AŞAMA||h', 'UYARI SAYISI||h']) }
  };
  VK.KT_TUR = ['es', 'mih', 'mali'];
  VK.KISI_TUR = ['bagisci', 'hasta'];
  VK.SAYFA_AD = { es: 'Eşleşme', mih: 'Ürün taşıma', mali: 'Gider', bagisci: 'Bağışçı', hasta: 'Hasta' };
  // olduğu gibi saklanan küçük sayfalar (Türkiye dosyasında hepsi; bölge dosyasında GELİR, BÜTÇE, TIBBİ SARF yoktur)
  VK.EK = ['BÖLGE', 'KBM', 'BÖLGE ÖZET', 'AYLIK GÖSTERGE', 'GELİR', 'BÜTÇE', 'TIBBİ SARF', 'HARCAMA KALEMİ', 'TOPLAMA MERKEZİ', 'NAKİL MERKEZİ', 'KURYE', 'LİSTELER', 'DOSYA BİLGİSİ', 'VERİ UYARILARI', 'DEĞİŞİKLİK KAYDI',
    'SÖZLÜK', 'TANIMLAR', 'İLİŞKİLER'];
  VK.EK_SINIR = 60000;   // küçük sayfa satır sınırı (uyarı listesi büyürse belleği doldurmasın)
  // uygulamaya veri olarak alınmayan sayfalar ve nedeni
  VK.ALINMAYAN = { 'SÜREÇ OLAYLARI': 'kayıtlardan üretilir', 'TARİH': 'takvim tablosu', 'ANA SAYFA': 'sunum', 'KONTROL': 'formül; uygulama aynı denetimi kendi yapar' };
  // kayıt kartındaki bölümler: [ad, bölümün ilk sütununun başlığı]
  VK.BOLUM = {
    es: [['Bağışçı ve hasta', 'EŞLEŞME NO'], ['Bölge ve devir', 'BAĞIŞ BÖLGESİ'], ['Konfirmasyon numunesi', 'NUMUNE TARİHİ'], ['Durum', 'DURUM'], ['Bağışçı (kayıttaki bilgi)', 'CİNSİYET (KAYIT)'],
      ['Veri kaynağının hesapladıkları', 'BAĞIŞÇI YAŞI']],
    mih: [['Bağışçı ve talep', 'SÜREÇ NO'], ['Sağlık kontrolü', 'SK TARİHİ'], ['Numune ve G-CSF', 'IDM TEKRARI'], ['Ürün toplama', 'ÜRÜN TOPLAMA TARİHİ'], ['Ürün taşıma', 'ÜRÜN TAŞIMA TARİHİ'], ['Notlar', 'NOTLAR'],
      ['Veri kaynağının hesapladıkları', 'SON DURUM']],
    mali: [['Gider', 'GİDER NO'], ['Bağışçı bağı', 'BAĞIŞÇI NO'], ['Konaklama ve tutar', 'REFAKATÇİ DURUMU'], ['Veri kaynağının hesapladıkları', 'BÖLGE İLİŞKİSİ']]
  };
  var semaBul = function (tur, h) { var L = VK.SEMA[tur].s, k = bk(h); for (var j = 0; j < L.length; j++) if (bk(L[j][0]) === k) return L[j]; return null; };
  /** KT.oku’ya verilen seçenek: sayfa, başlık işaretleri, başlık çevirisi (G: dosyadaki ad · K: programın tanıdığı ad), hesaplanan sütunlar */
  VK.ktSecenek = function (tur, yapi) {
    var sm = VK.SEMA[tur];
    return { yapi: yapi || VK.YAPI[VK.YAPI.length - 1], sayfa: sm.sayfa, isaret: sm.isaret,
      baslik: function (H) { var K = [], G = []; H.forEach(function (h, c) { var z = h ? semaBul(tur, h) : null; G[c] = h || ''; K[c] = z && z[1] ? z[1] : (h || ''); }); return { K: K, G: G }; },
      hesap: function (H) { return H.map(function (h) { var z = h ? semaBul(tur, h) : null; return z && z[2] ? 1 : 0; }); } };
  };
  /** dosyadaki başlıklar yapıyla karşılaştırılır → { eksik: [temel sütun], eksikHesap: [hesaplanan sütun], fazla: [yapıda olmayan sütun] } */
  VK.yapiFarki = function (tur, H) {
    var var_ = {}, L = VK.SEMA[tur].s, o = { eksik: [], eksikHesap: [], fazla: [] };
    H.forEach(function (h) { if (h) var_[bk(h)] = 1; });
    L.forEach(function (z) { if (!var_[bk(z[0])]) (z[2] ? o.eksikHesap : o.eksik).push(z[0]); });
    H.forEach(function (h) { if (h && !semaBul(tur, h)) o.fazla.push(h); });
    return o;
  };

  /* ---------------- tanıma ve künye ---------------- */
  var sayfaBul = function (N, ad) { var k = bk(ad); for (var i = 0; i < N.length; i++) if (bk(N[i]) === k) return N[i]; return null; };
  /** sayfa adlarına göre: bu çalışma kitabı veri kaynağı mı (kesin karar künye okununca verilir) */
  VK.tani = function (N) { return !!(N && sayfaBul(N, 'DOSYA BİLGİSİ') && sayfaBul(N, 'EŞLEŞME') && sayfaBul(N, 'ÜRÜN TAŞIMA') && sayfaBul(N, 'GİDER') && sayfaBul(N, 'BAĞIŞÇI')); };
  var sayiOku = function (v) { if (isNum(v)) return v; var t = yaz(v).replace(/\s/g, ''); if (!t) return null; if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); else if (/^-?\d+,\d+$/.test(t)) t = t.replace(',', '.'); return /^-?\d+(\.\d+)?$/.test(t) ? +t : null; };
  var isoGun = function (v) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(yaz(v)); return m ? DT.serial(+m[1], +m[2], +m[3]) : gun(v); };
  var KUNYE_SAY = { bagisci: 'BAĞIŞÇI SATIRI', hasta: 'HASTA SATIRI', es: 'EŞLEŞME SATIRI', esSayim: 'EŞLEŞME: SAYIMA GİREN', mih: 'ÜRÜN TAŞIMA SATIRI', mihSayim: 'ÜRÜN TAŞIMA: SAYIMA GİREN', mali: 'GİDER SATIRI',
    maliSayim: 'GİDER: SAYIMA GİREN', maliTutar: 'GİDER: SAYIMA GİREN TUTAR (TL)', olay: 'SÜREÇ OLAYI SATIRI', uyari: 'VERİ UYARISI SATIRI' };
  VK.KUNYE_UYG = ['UYGULAMADA GÜNCELLENDİ', 'UYGULAMA DEĞİŞİKLİĞİ'];
  /** DOSYA BİLGİSİ satırlarından ([[anahtar, değer]]) künye; veri kaynağı değilse null */
  VK.kunye = function (R) {
    var M = {}; (R || []).forEach(function (r) { var k = bk(r[0]); if (k) M[k] = r[1]; });
    var al = function (a) { var v = M[bk(a)]; return v == null ? '' : v; };
    if (bosMu(al('YAPI SÜRÜMÜ')) || bosMu(al('KAPSAM'))) return null;
    var kapsam = bk(al('KAPSAM')).indexOf('bölge') === 0 || bk(al('KAPSAM')).indexOf('bolge') === 0 ? 'BÖLGE' : 'TÜRKİYE', kod = yaz(al('BÖLGE KODU')).toUpperCase();
    var K = { surum: yaz(al('VERİ KAYNAĞI SÜRÜMÜ')), yapi: sayiOku(al('YAPI SÜRÜMÜ')), uretim: yaz(al('ÜRETİM TARİHİ')), uretimGun: isoGun(al('ÜRETİM TARİHİ')), kapsam: kapsam, bolgeKod: kod, bolgeAd: yaz(al('BÖLGE')),
      bolge: kapsam === 'BÖLGE' ? VK.bolgeIdx(kod) : -1, kaynak: [], giderYil: yaz(al('GİDER YILLARI')).split(/[,;\s]+/).map(Number).filter(function (y) { return y > 1990 && y < 2200; }),
      ilkTalep: isoGun(al('EŞLEŞME: İLK TALEP TARİHİ')), sonTalep: isoGun(al('EŞLEŞME: SON TALEP TARİHİ')), say: {} };
    (R || []).forEach(function (r) { if (/^kaynak\s*\d/.test(bk(r[0])) && !bosMu(r[1])) K.kaynak.push([yaz(r[0]).replace(/^KAYNAK\s*\d+\s*·\s*/i, ''), yaz(r[1]), yaz(r[2])]); });
    Object.keys(KUNYE_SAY).forEach(function (a) { K.say[a] = sayiOku(al(KUNYE_SAY[a])); });
    // uygulamada kayıt değiştirilip Excel’e yazılmış kaynak: künyedeki satır sayıları güncellenmiştir; kaynak dosyalarla mutabakat üretim günündeki hâldir
    K.uygulama = yaz(al(VK.KUNYE_UYG[0])); K.uygulamaNot = yaz(al(VK.KUNYE_UYG[1]));
    return K;
  };
  VK.kunyeYazi = function (K) { return (K.kapsam === 'BÖLGE' ? (K.bolgeAd || K.bolgeKod) + ' bölge dosyası' : 'Türkiye dosyası') + ' · sürüm ' + (K.surum || '–') + (K.uretimGun != null ? ' · ' + DT.fmt(K.uretimGun) : '') + (K.uygulama ? ' · uygulamada güncellendi' : ''); };

  /* ---------------- okuma ---------------- */
  // gizli sütun: kimlik numarası tablo sütunu olarak okunmaz (KT’deki kuralla aynı); bağışçının T.C. no’su T.tc’dedir
  var GIZLI = [/k[iı]ml[iı]k\s*(no|numaras)/, /^t\.?\s*c\.?(\s|$)/, /(^|\s)t\.?\s*c\.?\s*(k\.?\s*n|no\b|numara)/, /pasaport/];
  VK.gizliMi = function (h) { var f = bk(h); return GIZLI.some(function (r) { return r.test(f); }); };
  /** küçük sayfa olduğu gibi: { H: [başlık], R: [[değer]] } · başlık 1. satırdadır; yoksa null */
  VK.ekOku = function (wb, ad, o) {
    var sayfa = sayfaBul(wb.sheetNames, ad); if (!sayfa) return Promise.resolve(null);
    var H = null, R = [], sat = [], nc = 0, sinir = (o && o.sinir) || VK.EK_SINIR, tasti = false;
    return wb.eachRow(sayfa, { maxCol: 80 }, function (r, c) {
      var k = Object.keys(c).map(Number);
      if (!H) { H = []; k.forEach(function (j) { H[j - 1] = yaz(c[j]); }); for (var q = 0; q < H.length; q++) if (H[q] == null) H[q] = ''; nc = H.length; return; }
      if (R.length >= sinir) { tasti = true; return false; }
      var row = []; for (var j = 0; j < nc; j++) { var v = c[j + 1]; row.push(v == null || v === '' ? null : VK.gizliMi(H[j]) ? null : v); }
      R.push(row); sat.push(r);
    }).then(function () { return H ? { H: H, R: R, sat: sat, tasti: tasti } : null; });
  };
  /** kişi kartı tablosu (BAĞIŞÇI, HASTA): sütun sütun, sözlük kodlu · { tur, sayfa, H, nc, n, k: [[kod]], d: [[değer]], tip, gz, hs } */
  VK.kisiOku = function (wb, tur) {
    var sm = VK.SEMA[tur], sayfa = sayfaBul(wb.sheetNames, sm.sayfa); if (!sayfa) return Promise.resolve(null);
    var T = null, M = [], sayi = [], yazi = [], tarihA = [], tcC = -1;
    return wb.eachRow(sayfa, { maxCol: 120 }, function (r, hc) {
      var q;
      if (!T) {
        var H = []; Object.keys(hc).forEach(function (k) { H[+k - 1] = yaz(hc[k]); });
        T = { surum: VK.SURUM, tur: tur, sayfa: sayfa, H: [], nc: H.length, n: 0, sonSatir: 0, k: [], d: [], tip: [], gz: [], hs: [] };
        for (q = 0; q < H.length; q++) { var h = H[q] || '', z = h ? semaBul(tur, h) : null; T.H.push(h); T.gz.push(VK.gizliMi(h) ? 1 : 0); T.hs.push(z && z[2] ? 1 : 0); T.k.push(T.gz[q] ? null : []); T.d.push([]); M.push(new Map()); sayi.push(0); yazi.push(0); tarihA.push(0); }
        tcC = root.TK && tur === 'bagisci' ? root.TK.sutun(H) : -1; if (tcC >= 0) T.tc = [];
        return;
      }
      if (tcC >= 0) root.TK.ekle(T, hc[tcC + 1]);
      for (q = 0; q < T.nc; q++) {
        if (T.gz[q]) continue;   // kimlik sütunu tabloya girmez
        var v = hc[q + 1], kod = -1;
        if (v !== undefined && v !== null && v !== '') {
          if (typeof v === 'boolean') v = v ? 'DOĞRU' : 'YANLIŞ';
          kod = M[q].get(v);
          if (kod === undefined) { kod = T.d[q].length; T.d[q].push(v); M[q].set(v, kod); }
          if (typeof v === 'number') { sayi[q]++; if (v > 20000 && v < 80000) tarihA[q]++; } else yazi[q]++;
        }
        T.k[q].push(kod);
      }
      T.n++; T.sonSatir = r;
    }).then(function () {
      if (!T) return null;
      if (!T.sonSatir) T.sonSatir = 1;
      for (var c = 0; c < T.nc; c++) { var top = sayi[c] + yazi[c], tAd = bk(T.H[c]).indexOf('tarih') >= 0; T.tip.push(tAd && (!top || tarihA[c] >= top * 0.5) ? 'tarih' : top && sayi[c] >= top * 0.8 ? 'sayi' : 'metin'); }
      return T;
    });
  };
  VK.kisiDogrula = function (T) { return !!T && T.surum === VK.SURUM && !!VK.SEMA[T.tur] && Array.isArray(T.k) && Array.isArray(T.d) && T.k.length === T.nc && typeof T.n === 'number'; };
  // tablonun üstünde saklanan sütun ve anahtar dizini (KT tablolarının kendi gizli alanı “_” ile karışmasın diye ayrı adla; kayda yazılmaz)
  var gizliOz = function (T) { if (!T._vk) Object.defineProperty(T, '_vk', { value: { c: {}, dz: null }, enumerable: false, writable: true }); return T._vk; };
  /** başlıktan sütun (0’dan); yoksa -1 */
  VK.C = function (T, ad) { var z = gizliOz(T); if (!(ad in z.c)) { z.c[ad] = -1; for (var c = 0; c < T.nc; c++) if (bk(T.H[c]) === bk(ad)) { z.c[ad] = c; break; } } return z.c[ad]; };
  VK.al = function (T, i, c) { if (c < 0 || !T.k[c]) return null; var k = T.k[c][i]; return k == null || k < 0 ? null : T.d[c][k]; };
  VK.alan = function (T, i, ad) { return VK.al(T, i, VK.C(T, ad)); };
  /** anahtar sütunundan satır (bağışçı no / hasta kodu; büyük küçük harf ve boşluk ayrımı yok); yoksa -1 */
  VK.anahtar = function (v) { return fold(v).replace(/[^0-9a-zçğöşü]/g, ''); };
  VK.bul = function (T, v) {
    var z = gizliOz(T), a = VK.anahtar(v); if (!a) return -1;
    if (!z.dz) { z.dz = new Map(); var c = VK.C(T, VK.SEMA[T.tur].anahtar); if (c >= 0) for (var i = 0; i < T.n; i++) { var x = VK.anahtar(VK.al(T, i, c)); if (x && !z.dz.has(x)) z.dz.set(x, i); } }
    var r = z.dz.get(a); return r == null ? -1 : r;
  };
  /** kartta gösterilecek alanlar: [[başlık, yazı, hesaplanan mı]] (boşlar ve kimlik numarası hariç) */
  VK.kisiBilgi = function (T, i, o) {
    var out = [], K = root.KT;
    if (!T || i < 0) return out;
    for (var c = 0; c < T.nc; c++) {
      if (T.gz[c] || !T.H[c]) continue;
      if (o && o.hesap != null && !!T.hs[c] !== !!o.hesap) continue;
      var v = VK.al(T, i, c); if (v == null || yaz(v) === '') continue;
      out.push([T.H[c], isNum(v) ? (T.tip[c] === 'tarih' && gun(v) != null ? DT.fmt(gun(v)) : /YIL|NO$| NO /.test(T.H[c]) ? String(v) : (Math.round(v * 100) / 100).toLocaleString('tr-TR')) : S(v), T.hs[c] ? 1 : 0]);
    }
    return out;
  };
  /** bağışçının kimlik bilgileri (Bilgi İşlem listesinden): bölge paketleri ve donör kartı için · yoksa null */
  VK.bagisci = function (T, unit) {
    var i = T ? VK.bul(T, unit) : -1; if (i < 0) return null;
    var a = function (ad) { return VK.alan(T, i, ad); }, t = function (ad) { return yaz(a(ad)); };
    return { i: i, tc: (T.tc && T.tc[i]) || '', ad: t('AD SOYAD'), cins: t('CİNSİYET'), dogT: gun(a('DOĞUM TARİHİ')), dy: isNum(a('DOĞUM YILI')) ? Math.round(a('DOĞUM YILI')) : null, dogYer: t('DOĞUM YERİ'), nufusIl: t('NÜFUSA KAYITLI İL'), ogr: t('ÖĞRENİM DURUMU'),
      meslek: t('MESLEK'), kbm: t('BAĞLI KBM / BKM'), kbmIl: t('KBM İLİ'), bolgeKod: t('BÖLGE KODU'), bolge: t('BÖLGE'), donasyon: isNum(a('TOPLAM KAN BAĞIŞI (ADET)')) ? a('TOPLAM KAN BAĞIŞI (ADET)') : null,
      sonKan: gun(a('SON KAN BAĞIŞI TARİHİ')), bilgiIslem: esit(a('BİLGİ İŞLEM KAYDI'), 'VAR') };
  };

  /** ANA SAYFA’daki sayfa listesi: { sayfa adı: satır sayısı } (dosyanın kendi beyanı) */
  VK.sayfaListesi = function (wb) {
    var sayfa = sayfaBul(wb.sheetNames, 'ANA SAYFA'), M = {}; if (!sayfa) return Promise.resolve(M);
    var N = {}; wb.sheetNames.forEach(function (n) { N[bk(n)] = n; });
    return wb.eachRow(sayfa, { maxRow: 200, maxCol: 8 }, function (r, c) {
      var k = Object.keys(c).map(Number).sort(function (a, b) { return a - b; });
      for (var j = 0; j < k.length - 1; j++) { var ad = typeof c[k[j]] === 'string' ? N[bk(c[k[j]])] : null, v = c[k[j] + 1]; if (ad && isNum(v) && !(ad in M)) { M[ad] = v; break; } }
    }).then(function () { return M; }, function () { return M; });
  };
  /** KONTROL sayfasının satırları: [{ b: bölüm no, ad, kaynak, dosya, sonuc }] (1. bölüm: kaynak dosyalarla mutabakat) */
  VK.kontrolOku = function (wb) {
    var sayfa = sayfaBul(wb.sheetNames, 'KONTROL'), L = [], b = 0; if (!sayfa) return Promise.resolve(L);
    return wb.eachRow(sayfa, { maxRow: 2000, maxCol: 10 }, function (r, c) {
      var k = Object.keys(c).map(Number).sort(function (a, b2) { return a - b2; }); if (!k.length) return;
      var ilk = c[k[0]], bm = typeof ilk === 'string' ? /^\s*(\d+)\.\s+\S/.exec(ilk) : null;
      if (bm && k.length === 1) { b = +bm[1]; return; }
      if (!b || typeof ilk !== 'string' || bk(ilk) === 'kontrol' || bk(ilk) === 'gösterge' || bk(ilk) === 'gosterge' || bk(ilk) === 'uyarı' || bk(ilk) === 'uyari') return;
      L.push({ b: b, ad: yaz(ilk), kaynak: c[k[0] + 1] == null ? null : c[k[0] + 1], dosya: c[k[0] + 2] == null ? null : c[k[0] + 2], sonuc: yaz(c[k[0] + 3]) });
    }).then(function () { return L; }, function () { return L; });
  };

  /** Veri kaynağını okur. wb: XLSXIO.openWorkbook · o: { dosya, zaman, al: { es, mih, mali, bagisci, hasta } (verilmezse hepsi), ilerleme: fn(yazı) }
   *  Promise<V> · V: { tur, surum, dosya, zaman, kunye, es, mih, mali (KT tabloları), bagisci, hasta (kişi tabloları), ek: { sayfa: {H, R} }, sayfalar, kontrol, yapi } */
  VK.oku = function (wb, o) {
    o = o || {};
    var K = root.KT, al = o.al || { es: 1, mih: 1, mali: 1, bagisci: 1, hasta: 1 }, ilerle = o.ilerleme || function () { };
    var V = { tur: VK.TUR, surum: VK.SURUM, dosya: S(o.dosya), zaman: o.zaman || Date.now(), kunye: null, es: null, mih: null, mali: null, bagisci: null, hasta: null, ek: {}, sayfalar: {}, kontrol: [], yapi: {}, sayfaAdlari: wb.sheetNames.slice() };
    if (!VK.tani(wb.sheetNames)) return Promise.reject(new Error('Bu dosya veri kaynağı değil (DOSYA BİLGİSİ, EŞLEŞME, ÜRÜN TAŞIMA, GİDER, BAĞIŞÇI sayfaları yok)'));
    var p = VK.ekOku(wb, 'DOSYA BİLGİSİ').then(function (B) {
      V.kunye = B ? VK.kunye(B.R) : null;
      if (!V.kunye) throw new Error('DOSYA BİLGİSİ sayfasında künye bulunamadı (YAPI SÜRÜMÜ, KAPSAM)');
      if (VK.YAPI.indexOf(V.kunye.yapi) < 0) throw new Error('Bu veri kaynağının yapı sürümü ' + V.kunye.yapi + '; bu sürüm ' + VK.YAPI.join(', ') + ' yapısını tanır. Uygulamayı güncelleyin');
      if (V.kunye.kapsam === 'BÖLGE' && !(V.kunye.bolge >= 0 && V.kunye.bolge < 18)) throw new Error('Bölge dosyasının bölge kodu tanınmadı: ' + (V.kunye.bolgeKod || '(boş)'));
      return VK.sayfaListesi(wb);
    }).then(function (M) { V.sayfalar = M; return VK.kontrolOku(wb); }).then(function (L) { V.kontrol = L; });
    VK.EK.forEach(function (ad) { p = p.then(function () { return VK.ekOku(wb, ad); }).then(function (E) { if (E) V.ek[ad] = E; }); });
    VK.KISI_TUR.forEach(function (tur) {
      if (!al[tur]) return;
      p = p.then(function () { ilerle(VK.SEMA[tur].sayfa + ' sayfası okunuyor…'); return VK.kisiOku(wb, tur); }).then(function (T) { if (!T || !T.n) throw new Error(VK.SEMA[tur].sayfa + ' sayfasında kayıt bulunamadı'); V[tur] = T; V.yapi[tur] = VK.yapiFarki(tur, T.H); });
    });
    VK.KT_TUR.forEach(function (tur) {
      if (!al[tur]) return;
      p = p.then(function () { ilerle(VK.SEMA[tur].sayfa + ' sayfası okunuyor…'); return K.oku(wb, tur, { dosya: V.dosya, zaman: V.zaman, vk: VK.ktSecenek(tur, V.kunye.yapi) }); }).then(function (T) {
        V[tur] = T; V.yapi[tur] = VK.yapiFarki(tur, T.H);
        if (V.yapi[tur].eksik.length) throw new Error(VK.SEMA[tur].sayfa + ' sayfasında sütun eksik: ' + V.yapi[tur].eksik.slice(0, 6).join(', '));
        if (tur === 'mih') T.per = VK.personel(V.ek);
      });
    });
    return p.then(function () { return V; });
  };

  /* ---------------- küçük sayfalardan türetilenler ---------------- */
  var ekC = function (E, ad) { if (!E) return -1; for (var c = 0; c < E.H.length; c++) if (bk(E.H[c]) === bk(ad)) return c; return -1; };
  VK.ekC = ekC;
  /** KURYE sayfasından personel: [[ad, bölge adı (… KHBM)]] (mihmandarlık tablosunun personel listesi; BK ve kurye ataması kullanır) */
  VK.personel = function (ek) {
    var E = ek && ek['KURYE'], G = root.GM, cA = ekC(E, 'KURYE'), cK = ekC(E, 'BÖLGE KODU'), cB = ekC(E, 'BÖLGE'), out = [];
    if (!E || cA < 0) return out;
    E.R.forEach(function (r) {
      var ad = yaz(r[cA]); if (!ad) return;
      var bi = cK >= 0 ? VK.bolgeIdx(r[cK]) : -1, b = bi >= 0 && bi < 18 && G ? G.BOLGE[bi].ad.toLocaleUpperCase('tr-TR') + ' KHBM' : cB >= 0 ? yaz(r[cB]) : '';
      out.push([ad, b]);
    });
    return out;
  };
  /** Mali İşler’in Türkiye istatistiklerindeki ekleri (GM.maliOku’nun bütçe, aylık rapor ve tıbbi sarf alanları), yıl yıl:
   *  { butce, aylikRapor, sarf (en yeni bütçe yılı), yillik: { yıl: { butce, aylikRapor, sarf } } } · yoksa null */
  VK.maliEk = function (ek) {
    var Bt = ek && ek['BÜTÇE'], Gl = ek && ek['GELİR'], Sf = ek && ek['TIBBİ SARF'], Ay = ek && ek['AYLIK GÖSTERGE'], Y = {}, yil = function (y) { return Y[y] || (Y[y] = { butce: null, aylikRapor: null, sarf: null }); };
    var n = function (v) { return isNum(v) ? v : null; };
    if (Bt) {
      var c = function (ad) { return ekC(Bt, ad); };
      Bt.R.forEach(function (r) {
        var y = n(r[c('YIL')]); if (y == null) return;
        yil(y).butce = { butce: n(r[c('YILIN BÜTÇESİ (TL)')]), gelir: n(r[c('TOPLAM GELİR (TL)')]), gider: n(r[c('TOPLAM GİDER (TL)')]), durum: n(r[c('GELİR - GİDER (TL)')]), beklenen: n(r[c('BAKANLIKTAN BEKLENEN TUTAR (TL)')]), yil: y,
          tupHedef: n(r[c('TÜP HEDEFİ')]), tupTeslim: n(r[c('TESLİM EDİLEN TÜP')]), tupKalan: n(r[c('KALAN TÜP')]), birim: null, dilim: [], sarfToplam: n(r[c('TIBBİ SARF (TL)')]), not: yaz(r[c('NOT')]) };
      });
    }
    if (Gl) {
      var g = function (ad) { return ekC(Gl, ad); };
      Gl.R.forEach(function (r) {
        var y = n(r[g('YIL')]), t = gun(r[g('TARİH')]), u = n(r[g('TUTAR (TL)')]); if (y == null || u == null) return;
        var B = yil(y).butce || (yil(y).butce = { butce: null, gelir: null, gider: null, durum: null, beklenen: null, yil: y, tupHedef: null, tupTeslim: null, tupKalan: null, birim: null, dilim: [] });
        var birim = n(r[g('TÜP BAŞI BEDEL (TL)')]);
        B.dilim.push({ tarih: t, tutar: r2(u), birim: birim, tup: n(r[g('TESLİM EDİLEN TÜP SAYISI')]) });
        if (B.birim == null && birim != null) B.birim = birim;
      });
    }
    if (Ay) {
      var a = function (ad) { return ekC(Ay, ad); }, cYd = a('RAPOR: YURT DIŞI ÜRÜN TOPLAMA'), cYi = a('RAPOR: YURT İÇİ ÜRÜN TAŞIMA'), cMb = a('RAPOR: MİHMANDARLIK BAĞIŞÇI'), cKz = a('RAPOR: KAZANIM BAĞIŞÇI SAYISI');
      if (cYd >= 0 || cYi >= 0 || cMb >= 0 || cKz >= 0) Ay.R.forEach(function (r) {
        var y = n(r[a('YIL')]), m = n(r[a('AY')]); if (y == null || m == null || m < 1 || m > 12) return;
        var v = function (cc) { var x = cc < 0 ? null : n(r[cc]); return x != null && x >= 0 ? x : null; }, o = { yd: v(cYd), yi: v(cYi), mb: v(cMb), kz: v(cKz) };
        if (o.yd == null && o.yi == null && o.mb == null && o.kz == null) return;
        var A = yil(y).aylikRapor || (yil(y).aylikRapor = []); A[m - 1] = o;
      });
    }
    if (Sf) {
      var f = function (ad) { return ekC(Sf, ad); }, kal = {};
      Sf.R.forEach(function (r) {
        var y = n(r[f('YIL')]), m = n(r[f('AY')]), u = n(r[f('TOPLAM (TL)')]), ad = yaz(r[f('MALZEME')]); if (y == null || u == null) return;
        var Z = yil(y).sarf || (yil(y).sarf = { aylik: [null, null, null, null, null, null, null, null, null, null, null, null], kalem: [] }), kk = (kal[y] = kal[y] || {});
        if (m >= 1 && m <= 12) Z.aylik[m - 1] = r2((Z.aylik[m - 1] || 0) + u);
        if (ad) { if (!kk[fold(ad)]) { kk[fold(ad)] = { ad: ad, toplam: 0 }; Z.kalem.push(kk[fold(ad)]); } kk[fold(ad)].toplam += u; }
      });
    }
    var yillar = Object.keys(Y).map(Number).sort(function (x, y2) { return x - y2; });
    if (!yillar.length) return null;
    yillar.forEach(function (y) {
      var z = Y[y];
      if (z.aylikRapor) for (var i = 0; i < 12; i++) if (!z.aylikRapor[i]) z.aylikRapor[i] = { yd: null, yi: null, mb: null, kz: null };
      if (z.sarf) z.sarf.kalem = z.sarf.kalem.map(function (k) { return { ad: k.ad, toplam: r2(k.toplam) }; }).sort(function (p, q) { return q.toplam - p.toplam; });
      if (z.butce && z.butce.dilim) z.butce.dilim.sort(function (p, q) { return (p.tarih || 0) - (q.tarih || 0); });
    });
    var butceli = yillar.filter(function (y) { return Y[y].butce && Y[y].butce.butce != null; }), son = butceli.length ? butceli[butceli.length - 1] : yillar[yillar.length - 1];
    return { butce: Y[son].butce, aylikRapor: Y[son].aylikRapor, sarf: Y[son].sarf, yillik: Y, yil: son };
  };

  /* ---------------- kayıt tablolarında sütun erişimi (KT tabloları ve kişi tabloları aynı kodlamadadır) ---------------- */
  var sutun = function (T, ad) { if (!T) return -1; var k = bk(ad); for (var c = 0; c < T.nc; c++) if (bk(T.H[c]) === k) return c; return -1; };
  var deger = function (T, i, c) { if (c < 0 || !T.k[c]) return null; var k = T.k[c][i]; return k == null || k < 0 ? null : T.d[c][k]; };
  /** sözlükteki değerlerden koşulu sağlayanların işareti (sütundaki her farklı değer bir kez sınanır) */
  var isaretle = function (T, c, fn) { var D = T.d[c], u = new Uint8Array(D.length); for (var j = 0; j < D.length; j++) if (fn(D[j])) u[j] = 1; return u; };
  var say = function (T, c, fn, ek) { if (!T || c < 0 || !T.k[c]) return null; var u = isaretle(T, c, fn), K = T.k[c], n = 0; for (var i = 0; i < T.n; i++) { var k = K[i]; if (k >= 0 && u[k] && (!ek || ek(i))) n++; } return n; };
  var sayEsit = function (T, ad, v, ek) { var f = bk(v); return say(T, sutun(T, ad), function (x) { return bk(x) === f; }, ek); };
  var dolu = function (T, ad, ek) { return say(T, sutun(T, ad), function (x) { return !bosMu(x); }, ek); };
  var tekil = function (T, ad) { var c = sutun(T, ad); if (!T || c < 0) return null; var g = new Uint8Array(T.d[c].length), K = T.k[c], n = 0; for (var i = 0; i < T.n; i++) { var k = K[i]; if (k >= 0 && !g[k]) { g[k] = 1; n++; } } return n; };
  var topla = function (T, ad, ek) { var c = sutun(T, ad); if (!T || c < 0) return null; var K = T.k[c], D = T.d[c], t = 0; for (var i = 0; i < T.n; i++) { var k = K[i]; if (k >= 0 && typeof D[k] === 'number' && (!ek || ek(i))) t += D[k]; } return t; };
  var yilSuz = function (T, ad, y) { var c = sutun(T, ad); if (c < 0) return function () { return false; }; var u = isaretle(T, c, function (x) { var g = gun(x); return g != null && DT.year(g) === y; }), K = T.k[c]; return function (i) { var k = K[i]; return k >= 0 && u[k] === 1; }; };
  var esitSuz = function (T, ad, v) { var c = sutun(T, ad); if (c < 0) return function () { return false; }; var f = bk(v), u = isaretle(T, c, function (x) { return bk(x) === f; }), K = T.k[c]; return function (i) { var k = K[i]; return k >= 0 && u[k] === 1; }; };
  var ve = function (a, b) { return function (i) { return a(i) && b(i); }; };

  /* ---------------- hesaplanan sütunların kuralları (veri kaynağının TANIMLAR sayfasındaki tanımlar) ----------------
   * Uygulamada bir kayıt değişince aynı satırdan hesaplanabilen sütunlar bu kurallarla güncellenir; kurallar gerçek veri kaynağının bütün
   * satırlarında dosyadaki değeri verir (yayın öncesi sınanır). Başka tablolara bağlı özetler (süreç sayısı, kaçıncı eşleşme, veri kontrol…)
   * dosyanın üretildiği günkü hâliyle kalır. */
  /** t gününe ay ekler: tam aylar takvimle (ayın son gününe sığdırılır), kesir 30,4 günle */
  VK.ayEkle = function (t, ay) {
    var tam = Math.floor(ay), p = DT.parts(t), mo = p.m - 1 + tam, y = p.y + Math.floor(mo / 12); mo = ((mo % 12) + 12) % 12;
    var son = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
    return DT.serial(y, mo + 1, Math.min(p.d, son)) + Math.round((ay - tam) * 30.4);
  };
  VK.ES_SON = { dtl: 'DTL Teslim - Sonuç Bekleniyor', alindi: 'Numune Alındı - DTL Teslim Bekleniyor', bekliyor: 'Numune Bekleniyor', alinmadi: 'Numune Alınmadı - Sonuç Girilmemiş', eksik: 'Veri Eksik' };
  VK.ASAMA = ['', '1 - Eşleşme talebi', '2 - Numune alındı', '3 - DTL teslim edildi', '4 - Nakil / ürün taşıma süreci', '5 - Ürün toplandı', '6 - Ürün teslim edildi'];
  VK.MIH_GRUP = { 'TESLİM EDİLDİ': 'TAMAMLANDI', 'YURT DIŞINA GÖNDERİLDİ': 'TAMAMLANDI', 'TESLİM BEKLENİYOR': 'DEVAM EDİYOR', 'SÜREÇ DEVAM EDİYOR': 'DEVAM EDİYOR', 'SONUÇ GİRİLMEMİŞ': 'VERİ EKSİK' };
  var MIH_BITEN = ['BAĞIŞÇI VAZGEÇTİ', 'AFEREZ MERKEZİ REDDİ', 'NAKİL MERKEZİ REDDİ', 'NAKİL MERKEZİ İPTALİ', 'İPTAL'].map(bk);
  var disMi = function (v) { return /d[iı][sş]/.test(bk(v)); };
  /** eşleşme kaydının hesaplanan alanları · a(alan): kaydın değeri (KT alan adlarıyla) */
  VK.esHesap = function (a) {
    var talep = gun(a('talep')), dy = a('dy'), nd = bk(a('ndurum')), nt = gun(a('nalim')), dtl = gun(a('nteslim')), durum = yaz(a('durum')), o = {};
    o.tyil = talep == null ? null : DT.year(talep);
    var devir = bk(a('devir')) === 'devir', dyap = yaz(a('dbolge')), sor = devir && dyap ? dyap : yaz(a('bolge'));
    o.sorumlu = sor || null; o.skod = adKod(sor) || null;
    o.yas = talep != null && isNum(dy) ? o.tyil - dy : null;
    o.nsure = nd === bk('Alındı') && talep != null && nt != null && nt >= talep && nt - talep <= 365 ? nt - talep : null;
    o.ndtl = dtl != null && nt != null && dtl >= nt && dtl - nt <= 365 ? dtl - nt : null;
    o.esSon = durum ? durum : a('nteslim') != null ? VK.ES_SON.dtl : nd === bk('Alındı') ? VK.ES_SON.alindi : nd === bk('Beklemede') || nd === bk('Bekliyor') ? VK.ES_SON.bekliyor : nd === bk('Alınmadı') ? VK.ES_SON.alinmadi : VK.ES_SON.eksik;
    var ut = yaz(a('utSon')); o.genel = ut ? 'ÜRÜN TAŞIMA - ' + ut : 'EŞLEŞME - ' + o.esSon;
    // ulaşılan aşama: 5 ve 6 bağlı ürün taşıma süreçlerinden gelir (bağlı süreçlerin en ilerisi); kayıttan hesaplanan bunun altına inmez
    var utf = bk(ut), sev = utf === bk('TESLİM EDİLDİ') || utf === bk('YURT DIŞINA GÖNDERİLDİ') ? 6 : (isNum(a('sonSurec')) || ut || bk(durum) === 'nakil') ? 4 : a('nteslim') != null ? 3 : nd === bk('Alındı') ? 2 : 1;
    var onceki = /^\s*([56])\b/.exec(S(a('asama'))); if (onceki && +onceki[1] > sev) sev = +onceki[1];
    o.asama = VK.ASAMA[sev];
    var sure = a('gecRed'), dt = gun(a('dtarih')); o.redBitis = bk(a('red')) === bk('Geçici Red') && isNum(sure) && dt != null ? VK.ayEkle(dt, sure) : null;
    return o;
  };
  /** ürün taşıma sürecinin hesaplanan alanları · today: “plan tarihi geçmiş mi” için gün */
  VK.mihHesap = function (a, today) {
    var o = {}, G = root.GM, talep = gun(a('talep')), rsk = a('rsk'), rtm = yaz(a('rtm'));
    o.tyil = talep == null ? null : DT.year(talep);
    o.sonsk = rsk != null ? rsk : a('sk');
    o.gtm = rtm || yaz(a('tm')) || null;
    o.tkod = adKod(a('bolge')) || null;
    var kb = a('kBolge'), ki = bosMu(kb) || !G ? -1 : G.bolgeIdx(kb); o.kkod = bosMu(kb) ? null : ki >= 0 && ki < 18 ? VK.bolgeKod(ki) : bk(kb) === bk('FİRMA') ? 'FRM' : bk(kb) === bk('SAĞLIK BAKANLIĞI') ? 'SBK' : ki === 18 ? 'GNM' : null;
    var sds = bk(a('sds')), rt = gun(a('rtop')), t0 = gun(a('top')), t2 = gun(a('top2')), ie = bk(rt != null ? a('rtie') : a('tie')), enb = Math.max(rt || 0, t0 || 0, t2 || 0), sd;
    if (!bosMu(a('teslim'))) sd = 'TESLİM EDİLDİ';
    else if (!bosMu(a('toplandi'))) sd = disMi(a('yurt')) || bk(a('nmIl')) === bk('YURT DIŞI') ? 'YURT DIŞINA GÖNDERİLDİ' : 'TESLİM BEKLENİYOR';
    else if (MIH_BITEN.indexOf(sds) >= 0) sd = yaz(a('sds')).toLocaleUpperCase('tr-TR');
    else if (ie.indexOf('iptal') === 0) sd = 'İPTAL';
    else sd = enb && enb < today ? 'SONUÇ GİRİLMEMİŞ' : 'SÜREÇ DEVAM EDİYOR';
    o.sonDurum = sd; o.sonGrup = VK.MIH_GRUP[sd] || 'TOPLANMADAN SONLANDI';
    return o;
  };
  /** gider kaydının hesaplanan alanları */
  VK.maliHesap = function (a) {
    var o = {}, t = gun(a('tarih')), G = root.GM, b = a('bolge'), bi = bosMu(b) || !G ? -1 : G.bolgeIdx(b), m = /^\s*(\d{3})/.exec(S(a('not'))), no = a('no');
    o.yil = t == null ? null : DT.year(t);
    o.bkod = bi >= 0 && bi < 18 ? VK.bolgeKod(bi) : bi === 18 ? 'GNM' : null;
    o.hkod = m ? m[1] : null;
    o.gno = o.yil != null && isNum(no) ? o.yil + '-' + ('00000' + Math.round(no)).slice(-5) : null;
    return o;
  };
  var TURET = { es: ['tyil', 'sorumlu', 'skod', 'yas', 'nsure', 'ndtl', 'esSon', 'genel', 'asama', 'redBitis'], mih: ['tyil', 'gtm', 'tkod', 'kkod', 'sonDurum', 'sonGrup'], mali: ['yil', 'bkod', 'hkod'] };
  /** KT kaydı değişince (KT.kaydet, geri alma): hesaplanan sütunları günceller · o.yaz(sütun, değer): izlenerek yazar */
  VK.turet = function (T, i, o) {
    var K = root.KT, a = function (k) { return K.alan(T, i, k); }, h = T.tur === 'es' ? VK.esHesap(a) : T.tur === 'mih' ? VK.mihHesap(a, (o && o.today) || DT.today()) : VK.maliHesap(a);
    TURET[T.tur].forEach(function (k) { var c = K.C(T, k); if (c >= 0 && T.hs && T.hs[c]) o.yaz(c, h[k]); });
    if (T.tur === 'mali') { var cg = K.C(T, 'gno'); if (cg >= 0 && bosMu(K.al(T, i, cg)) && h.gno) o.yaz(cg, h.gno); }   // GİDER NO yalnız yeni kayıtta verilir (anahtar değişmez)
    if (K.yeniMi(T, i)) {   // uygulamada eklenen kayıt: dosyanın sayım sütunları
      [['iliski', (T.kapsam || 'TÜRKİYE GENELİ')], ['sayim', 'EVET']].forEach(function (z) { var c = K.C(T, z[0]); if (c >= 0 && bosMu(K.al(T, i, c)) && T.d[c].length) o.yaz(c, T.d[c].length === 1 ? T.d[c][0] : z[1]); });
    }
  };
  /** kuralların dosyadaki değerleri verip vermediği (yayın öncesi ve yükleme denetimi): { alan: farklı kayıt sayısı } · today: dosyanın üretildiği gün */
  VK.turetSina = function (T, today) {
    var K = root.KT, R = {}, L = TURET[T.tur].concat(T.tur === 'mali' ? ['gno'] : []);
    L.forEach(function (k) { if (K.C(T, k) >= 0) R[k] = 0; });
    var ayni = function (x, y) { return (bosMu(x) && bosMu(y)) || x === y || (isNum(x) && isNum(y) && Math.abs(x - y) < 1e-6) || (typeof x === 'string' && typeof y === 'string' && bk(x) === bk(y)); };
    for (var i = 0; i < T.n; i++) {
      var a = (function (i0) { return function (k) { return K.alan(T, i0, k); }; })(i), h = T.tur === 'es' ? VK.esHesap(a) : T.tur === 'mih' ? VK.mihHesap(a, today) : VK.maliHesap(a);
      for (var j = 0; j < L.length; j++) { var k = L[j]; if (k in R && !ayni(K.alan(T, i, k), h[k])) R[k]++; }
    }
    return R;
  };

  /* ---------------- süreç olayları (dosyadaki SÜREÇ OLAYLARI sayfası saklanmaz; üç kayıt tablosundan aynı kurallarla üretilir) ---------------- */
  VK.OLAY = { 10: ['EŞLEŞME', 'Eşleşme talebi'], 15: ['EŞLEŞME', 'Bölge devri'], 20: ['EŞLEŞME', 'Konfirmasyon numunesi'], 30: ['EŞLEŞME', 'DTL teslimi'], 40: ['EŞLEŞME', 'Eşleşme durumu'], 50: ['MİHMANDARLIK', 'Ürün taşıma talebi'],
    60: ['MİHMANDARLIK', 'Sağlık kontrolü'], 62: ['MİHMANDARLIK', 'Revize sağlık kontrolü'], 68: ['MİHMANDARLIK', 'Bağışçı vazgeçti'], 70: ['MİHMANDARLIK', 'GCSF başlangıcı'], 80: ['MİHMANDARLIK', 'Ürün toplama (ilk plan)'],
    82: ['MİHMANDARLIK', 'Ürün toplama (revize plan)'], 84: ['MİHMANDARLIK', 'Ürün toplama 2. gün'], 90: ['ÜRÜN TAŞIMA', 'Ürün toplandı, yola çıktı'], 95: ['ÜRÜN TAŞIMA', 'Ürün teslimi'], 97: ['MİHMANDARLIK', 'Süreç toplanmadan sonlandı'],
    99: ['MALİ İŞLER', 'Bağışçı gideri'] };
  VK.OLAY_KOD = Object.keys(VK.OLAY).map(Number);
  var OLAY_ILK = DT.serial(2010, 1, 1), ogun = function (v) { var g = gun(v); return g != null && g >= OLAY_ILK ? g : null; };   // eşleşme kayıtları 2015’te başlar: daha eski tarih yazım hatasıdır
  var skSonuc = function (gidildi, ie) { var g = bk(gidildi), b = g === 'evet' ? 'GİDİLDİ' : g === bk('FİRMA') ? 'FİRMA' : g === bk('HAYIR') ? 'GİDİLMEDİ' : g === bk('BEKLİYOR') ? 'BEKLİYOR' : yaz(gidildi).toLocaleUpperCase('tr-TR'); return [b, yaz(ie).toLocaleUpperCase('tr-TR')].filter(Boolean).join(' - ') || null; };
  /** tabloların olayları tek tek cb’ye verilir: cb({ kod, unit, hasta, tarih, sonuc, ayrinti, tutar, bkod, esNo, surecNo, gno, tur, i })
   *  suz: { es: fn(i), mih: fn(i), mali: fn(i) } verilirse yalnız o kayıtların olayları üretilir · tab: { es, mih, mali } (olmayan null) */
  VK.olayGez = function (tab, cb, suz) {
    var K = root.KT, i, o = function (kod, T, i2, e) { e.kod = kod; e.tur = T.tur; e.i = i2; cb(e); };
    var E = tab.es, M = tab.mih, F = tab.mali;
    if (E) for (i = 0; i < E.n; i++) {
      if (suz && suz.es && !suz.es(i)) continue;
      var a = (function (i0) { return function (k) { return K.alan(E, i0, k); }; })(i), unit = yaz(a('unit')), hk = yaz(a('hasta')), no = a('no'), sk = yaz(a('skod')) || adKod(bk(a('devir')) === 'devir' && yaz(a('dbolge')) ? a('dbolge') : a('bolge'));
      var b = function (e) { e.unit = unit; e.hasta = hk; e.esNo = no; e.bkod = e.bkod || sk; return e; }, nd = bk(a('ndurum')), durum = yaz(a('durum'));
      o(10, E, i, b({ tarih: gun(a('talep')), sonuc: yaz(a('hturu')) || null, bkod: adKod(a('bolge')) }));   // talep, bağışın yapıldığı bölgeye gelir; sonraki adımlar yürüten bölgenindir
      if (bk(a('devir')) === 'devir') o(15, E, i, b({ tarih: ogun(a('devirT')), sonuc: [yaz(a('devreden')) || '?', yaz(a('dbolge')) || '?'].join(' → ') }));
      if (nd === bk('Alındı') || nd === bk('Alınmadı')) o(20, E, i, b({ tarih: gun(a('nalim')), sonuc: yaz(a('ndurum')) }));
      if (a('nteslim') != null) o(30, E, i, b({ tarih: gun(a('nteslim')), sonuc: 'Teslim edildi' }));
      if (durum) o(40, E, i, b({ tarih: gun(a('dtarih')), sonuc: durum, ayrinti: [yaz(a('neden')), yaz(a('red'))].filter(Boolean).join(' · ') }));
    }
    if (M) for (i = 0; i < M.n; i++) {
      if (suz && suz.mih && !suz.mih(i)) continue;
      var q = (function (i0) { return function (k) { return K.alan(M, i0, k); }; })(i), mu = yaz(q('barkod')), mh = yaz(q('hasta')), sn = q('no'), en = q('esNo'), tk = yaz(q('tkod')) || adKod(q('bolge'));
      var c = function (e) { e.unit = mu; e.hasta = mh; e.surecNo = sn; e.esNo = en; e.bkod = e.bkod || tk; return e; }, toplandi = !bosMu(q('toplandi')), teslim = !bosMu(q('teslim'));
      var h = VK.mihHesap(q, DT.today()), sd = yaz(q('sonDurum')) || h.sonDurum, sg = yaz(q('sonGrup')) || h.sonGrup;
      o(50, M, i, c({ tarih: gun(q('talep')), sonuc: yaz(q('cesit')) || null, ayrinti: [yaz(q('yontem')), yaz(q('yurt'))].filter(Boolean).join(' · ') }));
      if (q('sk') != null) o(60, M, i, c({ tarih: gun(q('sk')), sonuc: skSonuc(q('skg'), q('ski')), ayrinti: [yaz(q('skiN')), yaz(q('tm'))].filter(Boolean).join(' · ') }));
      if (q('rsk') != null) o(62, M, i, c({ tarih: gun(q('rsk')), sonuc: skSonuc(q('rskg'), q('rski')) }));
      if (q('vazT') != null) o(68, M, i, c({ tarih: gun(q('vazT')), sonuc: 'BAĞIŞÇI VAZGEÇTİ', ayrinti: yaz(q('sdsN')) }));
      if (q('gcsf') != null) o(70, M, i, c({ tarih: gun(q('gcsf')), sonuc: null }));
      if (q('top') != null) o(80, M, i, c({ tarih: gun(q('top')), sonuc: yaz(q('tie')).toLocaleUpperCase('tr-TR') || 'PLANLANDI', ayrinti: [yaz(q('tieN')), h.gtm].filter(Boolean).join(' · ') }));
      if (q('rtop') != null) o(82, M, i, c({ tarih: gun(q('rtop')), sonuc: yaz(q('rtie')).toLocaleUpperCase('tr-TR') || 'PLANLANDI' }));
      if (q('top2') != null) o(84, M, i, c({ tarih: gun(q('top2')), sonuc: null }));
      if (q('tast') != null) o(90, M, i, c({ tarih: gun(q('tast')), sonuc: toplandi ? 'TOPLANDI' : null, ayrinti: [yaz(q('kurye')), yaz(q('vasita'))].filter(Boolean).join(' · '), bkod: yaz(q('kkod')) || h.kkod || '' }));
      if (q('teslimT') != null) o(95, M, i, c({ tarih: gun(q('teslimT')), sonuc: teslim ? 'TESLİM EDİLDİ' : sd, ayrinti: [yaz(q('nm')), yaz(q('nmIl'))].filter(Boolean).join(' · '), bkod: yaz(q('kkod')) || h.kkod || '' }));
      if (bk(sg) === bk('TOPLANMADAN SONLANDI') && q('vazT') == null) o(97, M, i, c({ tarih: null, sonuc: sd, ayrinti: yaz(q('sdsN')) }));
    }
    if (F && K.C(F, 'bagNo') >= 0) for (i = 0; i < F.n; i++) {
      if (suz && suz.mali && !suz.mali(i)) continue;
      var f = (function (i0) { return function (k) { return K.alan(F, i0, k); }; })(i), bn = yaz(f('bagNo')); if (!bn) continue;
      var gt = yaz(f('not')), ac = gt.replace(/^\s*\d{3}\s*-+\s*/, '');
      o(99, F, i, { unit: bn, hasta: yaz(f('hasta')), tarih: gun(f('tarih')), sonuc: ac || gt || null, ayrinti: yaz(f('kalem')), tutar: isNum(f('tutar')) ? f('tutar') : null, bkod: yaz(f('bkod')) || VK.maliHesap(f).bkod || '', esNo: f('esNo'), surecNo: f('surecNo'), gno: yaz(f('gno')) });
    }
  };
  /** olay sayıları: { toplam, kod: { olay kodu: adet } } */
  VK.olaySay = function (tab) { var R = { toplam: 0, kod: {} }; VK.olayGez(tab, function (e) { R.toplam++; R.kod[e.kod] = (R.kod[e.kod] || 0) + 1; }); return R; };
  /** bir bağışçının ya da hastanın olayları, tarih sırasıyla (tarihsiz olay bağlı olduğu kaydın son bilinen tarihinden sonra gelir)
   *  s: { unit } ya da { hasta } → [{ kod, bolum, ad, tarih, sonuc, ayrinti, tutar, bkod, esNo, surecNo, gno, tur, i }] */
  VK.olaylar = function (tab, s) {
    var K = root.KT, L = [], suz = {}, anahtar = VK.anahtar(s.unit != null ? s.unit : s.hasta), alan = s.unit != null ? { es: 'unit', mih: 'barkod', mali: 'bagNo' } : { es: 'hasta', mih: 'hasta', mali: 'hasta' };
    if (!anahtar) return L;
    ['es', 'mih', 'mali'].forEach(function (t) {
      var T = tab[t]; if (!T) return;
      var c = K.C(T, alan[t]); if (c < 0) { suz[t] = function () { return false; }; return; }
      var u = isaretle(T, c, function (x) { return VK.anahtar(x) === anahtar; }), Kc = T.k[c];
      suz[t] = function (i) { var k = Kc[i]; return k >= 0 && u[k] === 1; };
    });
    VK.olayGez(tab, function (e) { e.bolum = VK.OLAY[e.kod][0]; e.ad = VK.OLAY[e.kod][1]; L.push(e); }, suz);
    // tarihsiz olay: aynı kaydın (eşleşme / süreç) tarihli olaylarının en sonuncusuna yerleşir
    var son = {}, kayit = function (e) { return e.tur + ':' + e.i; };
    L.forEach(function (e) { if (e.tarih != null && (son[kayit(e)] == null || e.tarih > son[kayit(e)])) son[kayit(e)] = e.tarih; });
    L.forEach(function (e, j) { e.sira = j; e.yer = e.tarih != null ? e.tarih : son[kayit(e)] != null ? son[kayit(e)] : -1; });
    return L.sort(function (x, y) { return x.yer - y.yer || x.kod - y.kod || x.sira - y.sira; });
  };

  /* ---------------- yükleme denetimi: dosya eksiksiz mi, uygulamadaki tablolar kaynakla tutuyor mu ----------------
   * Sayılar ve tutarlar uygulamanın okuduğu tablolardan yeniden hesaplanır ve dosyanın kendi beyanlarıyla karşılaştırılır:
   *   1 künye (DOSYA BİLGİSİ) ve sayfa listesi (ANA SAYFA): satır sayıları, sayıma giren kayıt ve tutar, süreç olayı sayısı
   *   2 kaynak dosyalarla mutabakat (KONTROL 1. bölüm, “Kaynak dosyada” sütunu: beş kaynak Excel dosyasından bağımsız sayılmış değerler)
   *   3 anahtarlar ve ilişkiler: her tabloda anahtar dolu ve tekil; kayıtların bağışçısı, hastası, eşleşmesi, süreci yerinde
   *   4 bölgeler (BÖLGE sayfası) ve yıllar (BÖLGE ÖZET)
   * → { L: [{ g, ad, k (kaynak), u (uygulama), ok: true | false | null (karşılaştırılmadı), para, not }], n, tamam, sorun, atlanan, ok } */
  var tutar = function (a, b, para) { return isNum(a) && isNum(b) && Math.abs(a - b) <= (para ? 0.005 : 1e-9); };
  var etiket = function (v) { return bk(v).replace(/[’'`´]/g, "'"); };
  var anahtarKume = function (T, ad) { var c = sutun(T, ad), M = new Map(); if (!T || c < 0) return null; var K = T.k[c], D = T.d[c]; for (var i = 0; i < T.n; i++) { var k = K[i]; if (k >= 0) M.set(typeof D[k] === 'string' ? D[k].trim() : D[k], 1); } return M; };
  // eşleşme kayıtlarının kuralla hesaplanan alanları (bir kez): [{ nsure, yas, skod }]
  function esTum(d) {
    if (d._es) return d._es;
    var K = root.KT, E = d.es, X = [];
    for (var j = 0; j < E.n; j++) { var h = VK.esHesap((function (j0) { return function (k) { return K.alan(E, j0, k); }; })(j)); X.push({ nsure: h.nsure, yas: h.yas, skod: h.skod }); }
    return (d._es = X);
  }
  // KONTROL 1. bölümündeki satırın uygulamadaki karşılığı; tablo okunmadıysa null, satır tanınmıyorsa undefined
  function kontrolHesap(ad, d) {
    var e = etiket(ad), m, E = d.es, M = d.mih, F = d.mali, B = d.bagisci, K = root.KT, i;
    var gerek = function (T, fn) { return T ? fn() : null; };
    var esKural = function (fn) { return gerek(E, function () { var X = esTum(d), t = 0; for (var j = 0; j < E.n; j++) t += fn(X[j]); return t; }); };
    // bölge dosyası: 1. bölüm bölgenin kendi sayılarıdır (dosyada başka bölgelerin bilgi amaçlı satırları da vardır)
    var kod = d.kunye && d.kunye.kapsam === 'BÖLGE' ? d.kunye.bolgeKod : '';
    if (kod) {
      if (e === etiket('Eşleşme: sorumlu bölgesi bu bölge olan kayıt')) return gerek(E, function () { return sayEsit(E, 'SORUMLU BÖLGE KODU', kod); });
      if (e === etiket('Ürün taşıma: bu bölgenin takip ettiği süreç')) return gerek(M, function () { return sayEsit(M, 'TAKİP EDEN BÖLGE KODU', kod); });
      if (e === etiket('Ürün taşıma: bağışçısı bu bölgeden olan süreç')) return gerek(M, function () { return sayEsit(M, 'BAĞIŞÇI SORUMLU BÖLGE KODU', kod); });
      if (e === etiket('Gider: bu bölgenin gider kaydı')) return gerek(F, function () { return sayEsit(F, 'BÖLGE KODU', kod); });
      if (e === etiket('Gider: bu bölgenin gider tutarı (TL)')) return gerek(F, function () { return topla(F, 'TUTAR (TL)', esitSuz(F, 'BÖLGE KODU', kod)); });
      if ((m = /^gider (\d{4}): bu bölgenin gider tutari \(tl\)$/.exec(e))) return gerek(F, function () { return topla(F, 'TUTAR (TL)', ve(yilSuz(F, 'TARİH', +m[1]), esitSuz(F, 'BÖLGE KODU', kod))); });
      if (e === etiket('Bağışçı: güncel bölgesi bu bölge olan')) return gerek(B, function () { return sayEsit(B, 'BÖLGE KODU', kod); });
    }
    if (e === etiket('Eşleşme: kayıt sayısı')) return gerek(E, function () { return E.n; });
    if (e === etiket('Eşleşme: tekil bağışçı')) return gerek(E, function () { return tekil(E, 'BAĞIŞÇI NO'); });
    if ((m = /^eşleşme: (\d{4}) yili talebi$/.exec(e))) return gerek(E, function () { var f = yilSuz(E, 'TALEP TARİHİ', +m[1]), n = 0; for (i = 0; i < E.n; i++) if (f(i)) n++; return n; });
    if (e === etiket('Eşleşme: numune bekleyen')) return gerek(E, function () { return sayEsit(E, 'NUMUNE DURUMU', 'Beklemede'); });
    if (e === etiket('Eşleşme: numunesi alınan')) return gerek(E, function () { return sayEsit(E, 'NUMUNE DURUMU', 'Alındı'); });
    if (e === etiket('Eşleşme: DTL teslim tarihi dolu')) return gerek(E, function () { return dolu(E, 'DTL TESLİM TARİHİ'); });
    if (e === etiket('Eşleşme: devir')) return gerek(E, function () { return sayEsit(E, 'DEVİR DURUMU', 'Devir'); });
    if ((m = /^eşleşme: durumu (.+)$/.exec(e))) return gerek(E, function () { return sayEsit(E, 'DURUM', m[1]); });
    if (e === etiket('Eşleşme: numune alım süresi dolu kayıt')) return esKural(function (h) { return h.nsure != null ? 1 : 0; });
    if (e === etiket('Eşleşme: numune alım sürelerinin toplamı (gün)')) return esKural(function (h) { return h.nsure || 0; });
    if (e === etiket('Eşleşme: bağışçı yaşlarının toplamı')) return esKural(function (h) { return h.yas || 0; });
    if (e === etiket('Bilgi İşlem: bağışçı sayısı')) return gerek(B, function () { return sayEsit(B, 'BİLGİ İŞLEM KAYDI', 'VAR'); });
    if (e === etiket("Bilgi İşlem'de olup eşleşmesi olmayan bağışçı")) return B && E ? (function () { var S0 = anahtarKume(E, 'BAĞIŞÇI NO'), c = sutun(B, 'BAĞIŞÇI NO'), f = esitSuz(B, 'BİLGİ İŞLEM KAYDI', 'VAR'), n = 0; for (i = 0; i < B.n; i++) if (f(i) && !S0.has(S(deger(B, i, c)).trim())) n++; return n; })() : null;
    if (e === etiket("Eşleşmede olup Bilgi İşlem'de olmayan bağışçı")) return B && E ? (function () { var S0 = anahtarKume(E, 'BAĞIŞÇI NO'), c = sutun(B, 'BAĞIŞÇI NO'), f = esitSuz(B, 'BİLGİ İŞLEM KAYDI', 'VAR'), V0 = new Map(), n = 0; for (i = 0; i < B.n; i++) if (f(i)) V0.set(S(deger(B, i, c)).trim(), 1); S0.forEach(function (x, k) { if (!V0.has(k)) n++; }); return n; })() : null;
    if (e.indexOf(etiket('Bağışçı: toplam')) === 0) return gerek(B, function () { return B.n; });
    if (e === etiket('Bilgi İşlem: toplam kan bağışı adedi')) return gerek(B, function () { return topla(B, 'TOPLAM KAN BAĞIŞI (ADET)'); });
    if (e === etiket('Ürün taşıma: süreç sayısı')) return gerek(M, function () { return M.n; });
    if (e === etiket('Ürün taşıma: tekil bağışçı')) return gerek(M, function () { return tekil(M, 'BAĞIŞÇI NO'); });
    if (e === etiket('Ürün taşıma: TESLİM EDİLDİ')) return gerek(M, function () { return sayEsit(M, 'TESLİM DURUMU', 'TESLİM EDİLDİ'); });
    if (e === etiket('Ürün taşıma: YURT DIŞINA GÖNDERİLDİ')) return gerek(M, function () { var n = 0; for (i = 0; i < M.n; i++) if (VK.mihHesap((function (j0) { return function (k) { return K.alan(M, j0, k); }; })(i), 0).sonDurum === 'YURT DIŞINA GÖNDERİLDİ') n++; return n; });   // kuralla: toplandı, teslim durumu boş, yurt dışı
    if (e === etiket('Ürün taşıma: toplama durumu TOPLANDI')) return gerek(M, function () { return sayEsit(M, 'TOPLAMA DURUMU', 'TOPLANDI'); });
    if (e === etiket('Ürün taşıma: SK gidildi = EVET')) return gerek(M, function () { return sayEsit(M, 'SK GİDİLDİ Mİ?', 'EVET'); });
    if (e === etiket('Ürün taşıma: YURT DIŞI süreç')) return gerek(M, function () { return sayEsit(M, 'YURT İÇİ/DIŞI', 'YURT DIŞI'); });
    if (e === etiket('Gider: kayıt sayısı (bütün yıllar)')) return gerek(F, function () { return F.n; });
    if (e === etiket('Gider: toplam tutar (TL, bütün yıllar)')) return gerek(F, function () { return topla(F, 'TUTAR (TL)'); });
    if ((m = /^gider (\d{4}): (.+)$/.exec(e))) return gerek(F, function () {
      var y = yilSuz(F, 'TARİH', +m[1]), n = 0, bag = esitSuz(F, 'KİŞİ', 'BAĞIŞÇI'), ne = m[2], fm;
      if (ne === etiket('kayıt sayısı')) { for (i = 0; i < F.n; i++) if (y(i)) n++; return n; }
      if (ne === etiket('toplam tutar (TL)')) return topla(F, 'TUTAR (TL)', y);
      if ((fm = /^(kazanim|mihmandarlik|ürün taşima) \(tl\)$/.exec(ne))) return topla(F, 'TUTAR (TL)', ve(y, esitSuz(F, 'FONKSİYON', fm[1])));
      if (ne === etiket('bağışçı gideri kayıt sayısı')) { for (i = 0; i < F.n; i++) if (y(i) && bag(i)) n++; return n; }
      if (ne === etiket('bağışçı gideri tutarı (TL)')) return topla(F, 'TUTAR (TL)', ve(y, bag));
      if (ne === etiket('bağışçı konaklama gün sayısı')) return topla(F, 'KONAKLAMA GÜN SAYISI', ve(y, bag));
      return undefined;
    });
    var ekTop = function (sayfa, alan, yil) { var Ek = d.ek && d.ek[sayfa], cY = ekC(Ek, 'YIL'), cA = ekC(Ek, alan); if (!Ek || cY < 0 || cA < 0) return null; var t = 0; Ek.R.forEach(function (r) { if (r[cY] === yil && isNum(r[cA])) t += r[cA]; }); return t; };
    if ((m = /^gelir (\d{4}): toplam \(tl\)$/.exec(e))) return ekTop('GELİR', 'TUTAR (TL)', +m[1]);
    if ((m = /^gelir (\d{4}): teslim edilen tüp sayisi$/.exec(e))) return ekTop('GELİR', 'TESLİM EDİLEN TÜP SAYISI', +m[1]);
    if ((m = /^tibbi sarf (\d{4}): toplam \(tl\)$/.exec(e))) return ekTop('TIBBİ SARF', 'TOPLAM (TL)', +m[1]);
    return undefined;
  }
  VK.denetle = function (V) {
    var L = [], K = root.KT, G = root.GM, Ku = V.kunye, say0 = Ku.say, E = V.es, M = V.mih, F = V.mali, B = V.bagisci, H = V.hasta, turkiye = Ku.kapsam !== 'BÖLGE', i;
    // uygulamada güncellenmiş kaynak (Excel’e yazılmış değişiklikler): künyedeki sayılar güncellenir ve denetlenir; üretim günündeki özetler
    // (ANA SAYFA listesi, KONTROL’deki kaynak dosya sayıları, BÖLGE ve BÖLGE ÖZET, süreç olayı sayısı) bilgi olarak gösterilir, yüklemeyi durdurmaz
    var guncel = !!Ku.uygulama, GNOT = 'kaynak uygulamada güncellendi: bu sayı üretim günündeki hâldir';
    var ekle = function (g, ad, k, u, o) {
      o = o || {};
      var ok = k == null || u == null ? null : typeof k === 'number' && typeof u === 'number' ? tutar(k, u, o.para) : bk(k) === bk(u);
      if (o.eski && guncel && ok === false) { L.push({ g: g, ad: ad, k: k, u: u, ok: null, para: !!o.para, not: GNOT }); return; }
      L.push({ g: g, ad: ad, k: k == null ? null : k, u: u == null ? null : u, ok: ok, para: !!o.para, not: o.not || (k == null ? 'dosyada bu sayı yok' : u == null ? (o.neden || 'bu rolde okunmadı') : '') });
    };
    var sayimEvet = function (T) { var c = T ? sutun(T, 'SAYIMA GİRER') : -1; return c < 0 ? null : esitSuz(T, 'SAYIMA GİRER', 'EVET'); };
    var sayimSay = function (T) { var f = sayimEvet(T); if (!T) return null; if (!f) return T.n; var n = 0; for (var j = 0; j < T.n; j++) if (f(j)) n++; return n; };
    // 1. künye ve sayfa listesi
    var g1 = 'Kayıt sayıları (dosyanın künyesi)';
    ekle(g1, 'Bağışçı', say0.bagisci, B ? B.n : null); ekle(g1, 'Hasta', say0.hasta, H ? H.n : null); ekle(g1, 'Eşleşme', say0.es, E ? E.n : null); ekle(g1, 'Ürün taşıma süreci', say0.mih, M ? M.n : null); ekle(g1, 'Gider kaydı', say0.mali, F ? F.n : null);
    ekle(g1, 'Eşleşme: sayıma giren', say0.esSayim, sayimSay(E)); ekle(g1, 'Ürün taşıma: sayıma giren', say0.mihSayim, sayimSay(M)); ekle(g1, 'Gider: sayıma giren', say0.maliSayim, sayimSay(F));
    ekle(g1, 'Gider: sayıma giren tutar (₺)', say0.maliTutar, F ? r2(topla(F, 'TUTAR (TL)', sayimEvet(F) || undefined)) : null, { para: true });
    var olay = E && M && F ? VK.olaySay({ es: E, mih: M, mali: F }) : null;
    ekle(g1, 'Süreç olayı (kayıtlardan üretilen)', say0.olay, olay ? olay.toplam : null, { neden: 'üç kayıt tablosu birlikte okununca üretilir', eski: true });
    ekle(g1, 'Veri uyarısı', say0.uyari, V.ek['VERİ UYARILARI'] ? V.ek['VERİ UYARILARI'].R.length : null, { neden: 'sayfa yok' });
    var g1b = 'Sayfalar (ANA SAYFA’daki liste)', TB = { 'BAĞIŞÇI': B, 'HASTA': H, 'EŞLEŞME': E, 'ÜRÜN TAŞIMA': M, 'GİDER': F };
    Object.keys(V.sayfalar || {}).forEach(function (ad) {
      var f = bk(ad), u = null, neden = '';
      Object.keys(TB).forEach(function (a) { if (bk(a) === f) { u = TB[a] ? TB[a].n : null; neden = 'bu rolde okunmadı'; } });
      Object.keys(V.ek).forEach(function (a) { if (bk(a) === f) u = V.ek[a].R.length; });
      if (f === bk('SÜREÇ OLAYLARI')) { u = olay ? olay.toplam : null; neden = 'üç kayıt tablosu birlikte okununca üretilir'; }
      if (VK.ALINMAYAN[ad] && f !== bk('SÜREÇ OLAYLARI')) { L.push({ g: g1b, ad: ad, k: V.sayfalar[ad], u: null, ok: null, para: false, not: 'veri değil: ' + VK.ALINMAYAN[ad] }); return; }
      ekle(g1b, ad, V.sayfalar[ad], u, { neden: neden || 'sayfa okunmadı', eski: true });
    });
    // 2. kaynak dosyalarla mutabakat
    var g2 = 'Kaynak dosyalarla mutabakat (KONTROL)', d = { es: E, mih: M, mali: F, bagisci: B, hasta: H, ek: V.ek, kunye: Ku };
    (V.kontrol || []).forEach(function (z) {
      if (z.b !== 1 || !isNum(z.kaynak)) return;
      if (/kiml[iı]k no/.test(etiket(z.ad))) { L.push({ g: g2, ad: z.ad, k: z.kaynak, u: null, ok: null, para: false, not: B && B.tc ? 'okunan T.C. Kimlik No: ' + (B.tcDolu || 0) + (B.tcHata ? ' (' + B.tcHata + ' tanesi kurala uymuyor, alınmadı)' : '') : 'bu kaynakta T.C. Kimlik No okunmadı' }); return; }
      var u = kontrolHesap(z.ad, d), para = /\(tl|tutar/.test(bk(z.ad));
      if (u === undefined) { L.push({ g: g2, ad: z.ad, k: z.kaynak, u: null, ok: null, para: para, not: 'uygulamada karşılığı tanımlı değil' }); return; }
      ekle(g2, z.ad, z.kaynak, u == null ? null : para ? r2(u) : u, { para: para, eski: true });
    });
    // 3. anahtarlar ve ilişkiler
    var g3 = 'Anahtarlar ve ilişkiler';
    [['bagisci', B], ['hasta', H], ['es', E], ['mih', M], ['mali', F]].forEach(function (z) {
      var T = z[1]; if (!T) return;
      var an = VK.SEMA[z[0]].anahtar, c = sutun(T, an), bos = 0, tk = tekil(T, an); for (i = 0; i < T.n; i++) if (bosMu(deger(T, i, c))) bos++;
      ekle(g3, VK.SEMA[z[0]].sayfa + ': ' + an + ' dolu ve tekil', T.n, bos ? T.n - bos : tk, { not: bos ? bos + ' kayıtta anahtar boş' : tk !== T.n ? (T.n - tk) + ' anahtar yineleniyor' : '' });
    });
    // karşılık aranırken numara ve kod yazımı (büyük küçük harf, boşluk) ayırt edilmez: uygulamanın kartı bulduğu kural (VK.bul) ile aynı
    var norm = function (v) { return typeof v === 'string' ? VK.anahtar(v) : v; };
    var bagli = function (ad, T, alan, Hd, hAlan) {
      if (!T || !Hd) return;
      var c = sutun(T, alan), ch = sutun(Hd, hAlan), q; if (c < 0 || ch < 0 || !T.k[c] || !Hd.k[ch]) return;
      var S0 = new Map(), Dh = Hd.d[ch], Kh = Hd.k[ch], gor = new Uint8Array(Dh.length);
      for (q = 0; q < Hd.n; q++) { var kq = Kh[q]; if (kq >= 0 && !gor[kq]) { gor[kq] = 1; S0.set(norm(Dh[kq]), 1); } }
      var D = T.d[c], st = new Uint8Array(D.length), K2 = T.k[c], n = 0, yok = 0;   // sütundaki her farklı değer bir kez aranır: 0 boş · 1 karşılığı var · 2 yok
      for (q = 0; q < D.length; q++) st[q] = bosMu(D[q]) ? 0 : S0.has(norm(D[q])) ? 1 : 2;
      for (i = 0; i < T.n; i++) { var k2 = K2[i]; if (k2 < 0 || !st[k2]) continue; n++; if (st[k2] === 2) yok++; }
      ekle(g3, ad, n, n - yok, { not: yok ? yok + ' kaydın karşılığı yok' : '' });
    };
    bagli('Eşleşme → bağışçı kartı', E, 'BAĞIŞÇI NO', B, 'BAĞIŞÇI NO'); bagli('Eşleşme → hasta kartı', E, 'HASTA KODU', H, 'HASTA KODU');
    bagli('Ürün taşıma → bağışçı kartı', M, 'BAĞIŞÇI NO', B, 'BAĞIŞÇI NO'); bagli('Ürün taşıma → hasta kartı', M, 'HASTA KODU', H, 'HASTA KODU'); bagli('Ürün taşıma → eşleşme kaydı', M, 'EŞLEŞME NO', E, 'EŞLEŞME NO');
    bagli('Gider → bağışçı kartı', F, 'BAĞIŞÇI NO', B, 'BAĞIŞÇI NO'); bagli('Gider → ürün taşıma süreci', F, 'SÜREÇ NO', M, 'SÜREÇ NO'); bagli('Gider → eşleşme kaydı', F, 'EŞLEŞME NO', E, 'EŞLEŞME NO'); bagli('Gider → hasta kartı', F, 'HASTA KODU', H, 'HASTA KODU');
    // 4. bölgeler (yalnız Türkiye dosyası: BÖLGE sayfasındaki sayılar 18 bölgenin kendi kayıtlarıdır)
    var Bl = V.ek['BÖLGE'];
    if (turkiye && Bl && G) {
      var g4 = 'Bölgeler (BÖLGE sayfası)', cK = ekC(Bl, 'BÖLGE KODU'), sat = {}; Bl.R.forEach(function (r) { sat[yaz(r[cK])] = r; });
      var olc = function (ad, alan, say18, para, yok) {
        var c = ekC(Bl, alan), tamam = 0, top = 0, fark = [];
        if (c < 0 || !say18) { if (!say18) ekle(g4, ad, 18, null, { neden: yok }); return; }
        for (var b = 0; b < 19; b++) { var r = sat[VK.bolgeKod(b)], k = r && isNum(r[c]) ? r[c] : 0, u = say18[b] || 0; top++; if (tutar(k, para ? r2(u) : u, para)) tamam++; else fark.push(VK.bolgeKod(b)); }
        ekle(g4, ad + ' · 18 bölge ve Genel Müdürlük', top, tamam, { not: fark.length ? 'tutmayan: ' + fark.join(', ') : '', eski: true });
      };
      var dizi = function () { var a = []; for (var j = 0; j < 20; j++) a.push(0); return a; };
      var bS = null, eS = null, mS = null, fS = null;
      if (B) { bS = dizi(); var cb = sutun(B, 'BÖLGE KODU'); for (i = 0; i < B.n; i++) { var x = VK.bolgeIdx(deger(B, i, cb)); if (x >= 0) bS[x]++; } }
      if (E) { eS = dizi(); var EX = esTum(d); for (i = 0; i < E.n; i++) { var xe = VK.bolgeIdx(EX[i].skod); if (xe >= 0) eS[xe]++; } }
      if (M) { mS = dizi(); for (i = 0; i < M.n; i++) { var xm = K.bolge(M, i); if (xm >= 0) mS[xm]++; } }
      if (F) { fS = dizi(); var ct = K.C(F, 'tutar'); for (i = 0; i < F.n; i++) { var xf = K.bolge(F, i), tu = K.al(F, i, ct); if (xf >= 0 && isNum(tu)) fS[xf] += tu; } }
      olc('Bağışçı sayısı', 'BAĞIŞÇI SAYISI', bS, false, 'bu rolde okunmadı'); olc('Eşleşme sayısı (sorumlu bölge)', 'EŞLEŞME SAYISI', eS, false, 'bu rolde okunmadı');
      olc('Ürün taşıma süreci (takip eden bölge)', 'ÜRÜN TAŞIMA SÜREÇ SAYISI', mS, false, 'bu rolde okunmadı'); olc('Toplam gider (₺)', 'TOPLAM GİDER (TL)', fS, true, 'bu rolde okunmadı');
    }
    // 5. yıllar (BÖLGE ÖZET: Türkiye dosyasında TÜRKİYE TOPLAMI satırları, bölge dosyasında bölgenin satırları)
    var Oz = V.ek['BÖLGE ÖZET'];
    if (Oz) {
      var g5 = 'Yıllar (BÖLGE ÖZET)', oK = ekC(Oz, 'BÖLGE KODU'), oY = ekC(Oz, 'YIL'), hedef = turkiye ? 'TR' : Ku.bolgeKod, satirlar = Oz.R.filter(function (r) { return yaz(r[oK]) === hedef && isNum(r[oY]); });
      var yilOlc = function (ad, alan, T, tarihAd, tutarAd, para) {
        var c = ekC(Oz, alan); if (c < 0) return;
        if (!T) { ekle(g5, ad, satirlar.length, null); return; }
        var se = sayimEvet(T), ct2 = sutun(T, tarihAd), cu = tutarAd ? sutun(T, tutarAd) : -1, Y = {};
        for (i = 0; i < T.n; i++) { if (se && !se(i)) continue; var g = gun(deger(T, i, ct2)); if (g == null) continue; var y = DT.year(g); Y[y] = (Y[y] || 0) + (cu >= 0 ? (isNum(deger(T, i, cu)) ? deger(T, i, cu) : 0) : 1); }
        var tamam = 0, fark = [];
        satirlar.forEach(function (r) { var k = isNum(r[c]) ? r[c] : 0, u = Y[r[oY]] || 0; if (tutar(k, para ? r2(u) : u, para)) tamam++; else fark.push(r[oY]); });
        ekle(g5, ad + ' · ' + satirlar.length + ' yıl', satirlar.length, tamam, { not: fark.length ? 'tutmayan yıl: ' + fark.join(', ') : '', eski: true });
      };
      if (satirlar.length) { yilOlc('Eşleşme (talep yılı)', 'EŞLEŞME', E, 'TALEP TARİHİ'); yilOlc('Ürün taşıma süreci (talep yılı)', 'ÜRÜN TAŞIMA SÜRECİ', M, 'TALEBİN GELDİĞİ TARİH'); yilOlc('Toplam gider (₺)', 'TOPLAM GİDER (TL)', F, 'TARİH', 'TUTAR (TL)', true); }
    }
    var R = { L: L, n: 0, tamam: 0, sorun: 0, atlanan: 0, olay: olay };
    L.forEach(function (z) { if (z.ok === true) { R.n++; R.tamam++; } else if (z.ok === false) { R.n++; R.sorun++; } else R.atlanan++; });
    R.ok = R.sorun === 0 && R.tamam > 0;
    return R;
  };
  /** uygulamanın türetme kuralları dosyadaki hesaplanan sütunları veriyor mu (bilgi; yüklemeyi durdurmaz) · [{ tur, alan, ad, fark }] */
  VK.kuralDenetle = function (V) {
    var K = root.KT, out = [], ref = V.kunye.uretimGun || DT.today();
    (V.kunye.kaynak || []).forEach(function (z) { var m = /son durumlar\s+(\d{1,2})\.(\d{1,2})\.(\d{4})/i.exec(z[2] || ''); if (m) ref = DT.serial(+m[3], +m[2], +m[1]); });
    VK.KT_TUR.forEach(function (t) { var T = V[t]; if (!T) return; var R = VK.turetSina(T, ref); Object.keys(R).forEach(function (a) { var c = K.C(T, a); out.push({ tur: t, alan: a, ad: c >= 0 ? T.H[c] : a, fark: R[a] }); }); });
    return out;
  };
  /** saklanacak özet (IndexedDB · tablolar ayrı anahtarlarda durur): künye, küçük sayfalar, denetim sonucu */
  VK.ozet = function (V, R) {
    var say = {}; ['es', 'mih', 'mali', 'bagisci', 'hasta'].forEach(function (a) { say[a] = V[a] ? V[a].n : null; });
    return { tur: VK.TUR, surum: VK.SURUM, dosya: V.dosya, zaman: V.zaman, kunye: V.kunye, ek: V.ek, sayfalar: V.sayfalar, yapi: V.yapi, say: say,
      denetim: R ? { n: R.n, tamam: R.tamam, sorun: R.sorun, atlanan: R.atlanan, ok: R.ok, L: R.L, olay: R.olay } : null };
  };
  VK.ozetDogrula = function (o) { return !!o && o.tur === VK.TUR && o.surum === VK.SURUM && !!o.kunye && !!o.ek; };

  /* ---------------- Türkiye istatistikleri (GM) ---------------- */
  /** veri kaynağından okunan KT tablosunun Türkiye verisindeki bölümü: tablo GM okuyucusuna verilir; bütçe, gelir dilimleri, aylık rapor sayıları
   *  ve tıbbi sarf küçük sayfalardan eklenir (yıl yıl) · ek: saklanan küçük sayfalar · kunye · eski: önceki bölüm (yoksa null) */
  VK.gmVeri = function (T, ek, kunye, eski) {
    return root.KT.gmVeri(T, null, eski).then(function (D) {
      if (T.tur === 'mali' && ek) { var m = VK.maliEk(ek); if (m) { D.butce = m.butce; D.aylikRapor = m.aylikRapor; D.sarf = m.sarf; D.yillik = m.yillik; } }
      if (T.tur === 'es' && kunye && kunye.say && kunye.say.es != null) D.dosyaKontrol = kunye.say.es;
      if (kunye) D.vk = { surum: kunye.surum, uretim: kunye.uretim, kapsam: kunye.kapsam };
      return D;
    });
  };

  /* ---------------- uygulamada eklenen kaydın kişi kartı ----------------
   * Kaynakta her eşleşmenin ve sürecin bağışçısı BAĞIŞÇI, hastası HASTA sayfasında bir satırdır (dosyanın ilişkileri ve Power BI modeli buna dayanır).
   * Uygulamada kartı olmayan bir bağışçıyla ya da hastayla kayıt eklenirse (ya da numara değiştirilirse) Excel’e yazarken kartı da eklenir:
   * kimlik alanları kayıtta yazdığı kadarıyla, BİLGİ İŞLEM KAYDI = YOK. Özet sütunları boş kalır (kaynak yeniden üretilince hesaplanır). */
  /** tablolarda geçip kişi tablosunda kartı olmayanlar · tab: { es, mih } · kisi: { bagisci, hasta } (olmayan kişi tablosu için liste boş kalır)
   *  → { bagisci: [{ no, ad, cins, dy, nufusIl, kbm, kbmIl, bolgeKod, bolge }], hasta: [{ kod, tur, kaynak }] } */
  VK.kartEksik = function (tab, kisi) {
    var K = root.KT, out = { bagisci: [], hasta: [] }, gB = {}, gH = {}, Bt = kisi && kisi.bagisci, Ht = kisi && kisi.hasta;
    var bak = function (T, alanU, kaynak) {
      if (!T) return;
      var cu = K.C(T, alanU), ch = K.C(T, 'hasta');
      var uVar = Bt && cu >= 0 ? isaretle(T, cu, function (x) { return !VK.anahtar(x) || VK.bul(Bt, x) >= 0; }) : null, hVar = Ht && ch >= 0 ? isaretle(T, ch, function (x) { return !VK.anahtar(x) || VK.bul(Ht, x) >= 0; }) : null;
      for (var i = 0; i < T.n; i++) {
        var a = (function (i0) { return function (k) { return K.alan(T, i0, k); }; })(i), ku = uVar ? T.k[cu][i] : -1, kh = hVar ? T.k[ch][i] : -1;
        if (ku >= 0 && !uVar[ku]) {
          var no = yaz(a(alanU)), an = VK.anahtar(no);
          if (!gB[an]) {
            var es = T.tur === 'es', bi = es && root.GM ? root.GM.bolgeIdx(a('bolge')) : -1, bolgeli = bi >= 0 && bi < 18;
            gB[an] = 1; out.bagisci.push({ no: no, ad: yaz(a('ad')), cins: es ? yaz(a('cins')) : '', dy: es && isNum(a('dy')) ? a('dy') : null, nufusIl: es ? yaz(a('nufusIl')) : '', kbm: es ? yaz(a('kbm')) : '', kbmIl: es ? yaz(a('il')) : '',
              bolgeKod: bolgeli ? VK.bolgeKod(bi) : '', bolge: bolgeli ? VK.bolgeAd(bi) : '' });
          }
        }
        if (kh >= 0 && !hVar[kh]) { var kod = yaz(a('hasta')), ah = VK.anahtar(kod); if (!gH[ah]) { gH[ah] = 1; out.hasta.push({ kod: kod, tur: T.tur === 'es' ? yaz(a('hturu')) : '', kaynak: kaynak }); } }
      }
    };
    bak(tab.es, 'unit', 'EŞLEŞME'); bak(tab.mih, 'barkod', 'YALNIZ ÜRÜN TAŞIMA');
    return out;
  };
  // kişi tablosuna satır ekler · o: { başlık: değer } → Excel’e yazılacak satır { sütun no (1’den): değer }
  var kisiEkle = function (T, o) {
    var y = {};
    for (var c = 0; c < T.nc; c++) {
      var v = T.gz[c] ? null : o[T.H[c]], kod = -1;
      if (v != null && v !== '') { kod = T.d[c].indexOf(v); if (kod < 0) { kod = T.d[c].length; T.d[c].push(v); } y[c + 1] = v; }
      if (T.k[c]) T.k[c].push(kod);
    }
    T.n++; if (T._vk) T._vk.dz = null;
    return y;
  };
  VK.hastaKodTuru = function (kod) { var t = yaz(kod); return /^[A-Za-zÇĞİÖŞÜçğıöşü]{1,3}\s*\d+\s*[Pp]$/.test(t) ? 'KOD' : /\d/.test(t) ? 'DİĞER KOD' : 'AD SOYAD'; };
  /** eksik kartları bellekteki kişi tablolarına ekler ve sayfalara yazılacak satırları verir
   *  → { bagisci, hasta }: XLSXTablo.tabloYaz girdisi { sayfa, sonSatir, deg, yeni } ya da null (eklenecek kart yoksa) */
  VK.kartYazim = function (kisi, eksik) {
    var out = { bagisci: null, hasta: null };
    var yap = function (tur, L, fn) {
      var T = kisi && kisi[tur]; if (!T || !L || !L.length) return;
      var son = T.sonSatir || T.n + 1, yeni = L.map(function (z) { return kisiEkle(T, fn(z)); });
      out[tur] = { sayfa: T.sayfa, sonSatir: son, deg: {}, yeni: yeni }; T.sonSatir = son + yeni.length;
    };
    yap('bagisci', eksik.bagisci, function (z) { return VK.kartSatir('bagisci', z); });
    yap('hasta', eksik.hasta, function (z) { return VK.kartSatir('hasta', z); });
    return out;
  };
  /** eksik kartın satırı: { başlık: değer } (VK.kartEksik’in verdiği bağışçı ya da hastadan; Excel’e ve veritabanına aynı satır yazılır) */
  VK.kartSatir = function (tur, z) {
    return tur === 'bagisci' ? { 'BAĞIŞÇI NO': z.no, 'AD SOYAD': z.ad, 'CİNSİYET': z.cins, 'DOĞUM YILI': z.dy, 'NÜFUSA KAYITLI İL': z.nufusIl, 'BAĞLI KBM / BKM': z.kbm, 'KBM İLİ': z.kbmIl, 'BÖLGE KODU': z.bolgeKod, 'BÖLGE': z.bolge, 'BİLGİ İŞLEM KAYDI': 'YOK' }
      : { 'HASTA KODU': z.kod, 'KOD TÜRÜ': VK.hastaKodTuru(z.kod), 'HASTA TÜRÜ': z.tur, 'KAYNAK': z.kaynak };
  };

  /* ---------------- Excel’e yazınca künye (DOSYA BİLGİSİ) ----------------
   * Uygulamada değişen kayıtlar kaynağın kendi sayfasına yazılır (KT.yazim → XLSXTablo.tabloYaz). Künyedeki satır sayıları, sayıma giren
   * sayılar ve gider tutarı da güncellenir; dosya “uygulamada güncellendi” diye işaretlenir. Böylece dosya yeniden yüklenebilir: künye
   * tablolarla tutar; üretim günündeki özet sayfaları (BAĞIŞÇI / HASTA özet sütunları, SÜREÇ OLAYLARI, BÖLGE ÖZET, AYLIK GÖSTERGE, KONTROL’deki
   * kaynak dosya sayıları) o günkü hâliyle kalır ve yüklemeyi durdurmaz.
   * ozet: saklanan özet (ek['DOSYA BİLGİSİ'] bellekte de güncellenir) · tab: { es, mih, mali, bagisci, hasta } (bellekteki, yazımdan sonraki tablolar; olmayan null)
   * degisim: bu yazımın özeti (yazı) · today → XLSXTablo.tabloYaz girdisi: { sayfa, sonSatir, deg, yeni } */
  VK.kunyeYazim = function (ozet, tab, degisim, today) {
    var E = ozet.ek['DOSYA BİLGİSİ']; if (!E) return null;
    var sat = E.sat || E.R.map(function (r, i) { return i + 2; }), sonSatir = sat.length ? sat[sat.length - 1] : 1, deg = {}, yeni = [];
    var bul = function (a) { for (var i = 0; i < E.R.length; i++) if (bk(E.R[i][0]) === bk(a)) return i; return -1; };
    var koy = function (a, v, aciklama) {
      var i = bul(a), y = v == null ? '' : S(v);
      if (i >= 0) { if (S(E.R[i][1] == null ? '' : E.R[i][1]) !== y) { deg[sat[i]] = { 2: y }; E.R[i][1] = y; } }
      else { yeni.push({ 1: a, 2: y, 3: aciklama || '' }); E.R.push([a, y, aciklama || '']); if (E.sat) E.sat.push(sonSatir + yeni.length); }
    };
    var sayim = function (T) { var c = sutun(T, 'SAYIMA GİRER'); return c < 0 ? T.n : sayEsit(T, 'SAYIMA GİRER', 'EVET'); };
    [['es', 'es', 'esSayim'], ['mih', 'mih', 'mihSayim'], ['mali', 'mali', 'maliSayim']].forEach(function (z) {
      var T = tab[z[0]]; if (!T) return;
      koy(KUNYE_SAY[z[1]], T.n); koy(KUNYE_SAY[z[2]], sayim(T));
      if (z[0] === 'mali') { var f = sutun(T, 'SAYIMA GİRER') >= 0 ? esitSuz(T, 'SAYIMA GİRER', 'EVET') : undefined; koy(KUNYE_SAY.maliTutar, r2(topla(T, 'TUTAR (TL)', f)).toFixed(2)); }
    });
    if (tab.bagisci) koy(KUNYE_SAY.bagisci, tab.bagisci.n);
    if (tab.hasta) koy(KUNYE_SAY.hasta, tab.hasta.n);
    var iso = DT.iso(today), i0 = bul(VK.KUNYE_UYG[1]), onceki = i0 >= 0 ? yaz(E.R[i0][1]) : '', not = (onceki ? onceki + ' | ' : '') + iso + ': ' + degisim;
    if (not.length > 900) not = '… ' + not.slice(not.length - 880);
    koy(VK.KUNYE_UYG[0], iso, 'Donör Takip’te kayıt değiştirilip bu dosyaya yazıldığı son gün. Özet sayfaları (BAĞIŞÇI ve HASTA özet sütunları, SÜREÇ OLAYLARI, BÖLGE ÖZET, AYLIK GÖSTERGE) ve KONTROL’deki kaynak dosya sayıları üretim günündeki hâliyle kalır.');
    koy(VK.KUNYE_UYG[1], not, 'Uygulamadan yazılan değişikliklerin özeti (gün: tablo, değişen ve eklenen kayıt sayısı).');
    ozet.kunye = VK.kunye(E.R);
    return { sayfa: 'DOSYA BİLGİSİ', sonSatir: sonSatir, deg: deg, yeni: yeni };
  };

  root.VK = VK;
})(typeof window !== 'undefined' ? window : globalThis);
