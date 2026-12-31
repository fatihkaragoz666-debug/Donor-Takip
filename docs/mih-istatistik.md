# Mihmandarlık istatistikleri: ek kartlar ve hastanelere göre ret

Kod: `js/koor-ist-mih.js` (hesap; ortak yardımcılar `KI._`), `js/grafik.js` (halka, parçalı çubuk, oran çubuğu, yıl takvimi), ekran `js/koor-ekran.js`.

## Tanımlar (Türkiye toplamlarıyla aynı: `js/gm.js` › `mihTopla`)

- **Hücresel ürün toplama**: toplama durumu “Toplandı”, ürün taşıma (yoksa toplama) tarihinde. Türü YÖNTEM sütunundan; boşsa periferik.
- **Değerlendirme**: sağlık değerlendirme sonucu girilmiş süreç, son sağlık kontrolü tarihinde (son SK → revize SK → SK).
- **Hastane reddi**: sonucu “Aferez merkezi reddi”. **Ret oranı** = hastane reddi / değerlendirme. Bağışçı vazgeçmesi, nakil merkezi iptali ayrı sayılır.
- **Beklenen ret** = hastanenin değerlendirmesi × dönemin ortalama oranı (bölge seçiliyse bölgenin); fark artıysa hastane ortalamadan çok reddediyor.
- **Oran sıralaması**: en az 5 değerlendirmesi olan hastane (az sayıda tek ret oranı çok oynatır); öbürleri sayılarıyla “ret sayısı” tablosundadır.
- **Hastane**: TOPLAMA (AFEREZ) MERKEZİ. Büyük / küçük harf ve boşluk farkı ayrı hastane yapmaz; ili, o hastane için en çok yazılan ildir.
- **Ret nedeni** (DURUMUN NEDENİ) Türkiye özetine girmez; yalnız iş emri tablosu bu cihazdaysa kart çıkar.
- **Taleplerin sonucu**: “tüm süreç” talepleri, talep ayına göre bugünkü durum; vazgeçme / iptal yazılmamış eski talep “sürüyor / sonuç girilmemiş”tir.

Kişi adı, numara ve hasta kodu kullanılmaz.

## Doğrulama

2.600 satırlık dağınık uydurma tabloda (yazım farkları, boş hücreler, revize tarihler) 18 kartın 132 sonucu ayrı bir Python programıyla dosyadan yeniden
sayıldı: 3.507 değer, fark 0. Birimin gerçek URUN_TASIMA tablosu bu ortamda olmadığından gerçek verinin yazılışları denenmedi.

Test: `node tests/koor-ist.test.js`; ekranlar `tests/koor-mih-arayuz.test.js` (D).
