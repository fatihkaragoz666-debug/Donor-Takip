# SAP’den aktarma (Koordinasyon · Mali İşler)

Hesap `js/sap.js`, ekran `js/sap-ekran.js`. SAP ile bağlantı yoktur: kullanıcı gider listesini Excel olarak alıp yükler. SAP’ye bir şey yazılmaz.

## Liste

Sayfa adına değil başlık satırına bakılır (`SAP.bul`). Zorunlu sütunlar: belge tarihi, ana hesap, tutar, masraf yeri. Hesabı ya da masraf yeri boş satır ara toplam
sayılır. Satırların toplamı, dosyanın kâr merkezi ara toplamları ve genel toplamıyla karşılaştırılır (`SAP.saglama`); tutmuyorsa ekranda yazar.

## Eşleme (`SAP.esle`)

Tablodaki NOT “213--bağışçı otobüs” biçimindedir: baştaki üç hane ana hesabın son üç hanesidir. Tutarlar kuruş (tam sayı) olarak karşılaştırılır.

1. Bölge + hesap + tutar + belge tarihi (önce fonksiyonu da aynı olan). Aynı anahtarda birden çok satır varsa bağışçı adı metinde geçen seçilir.
2. Hesabı ya da tarihi tabloda değiştirilmiş satırlar: yalnız aktarılmış dönemde (`kesim`: giriş tarihine göre çoğu tabloda olan son gün) aranır. Yeni satır eski kayda rastlantıyla bağlanmasın diye.
3. Ters kayıt: toplamı sıfır olan artı / eksi satırlar. Tabloya eklenmez.
4. Bölünmüş ya da birleştirilmiş: toplamı aynı olan iki ya da üç satır.

Kalanlar: `yeni` (kesimden sonra), `atlanan` (kesimden önce girilmiş ama tabloda yok), `yalniz` (tabloda olup SAP’de olmayan).

## Öneri (`SAP.ogren`, `SAP.oner`)

Eşlenmiş satırlardan, hesap başına metindeki kelimelerle harcama türü öğrenilir (Bayes). Kişi NOT’tan, fonksiyon masraf yerinden, kalem ve bölge yazılışı tablodan gelir.
Bağışçı adı metinden çıkarılır; tablodaki, iş emirlerindeki ve eşleşme tablosundaki adlarla karşılaştırılır. Konaklamada gün ve refakatçi metinde yazıyorsa alınır.
`neden` boş değilse kayıt “Kontrol edilecek”tir ve toplu eklemeye girmez.

Öğrenilenler `sapModel` olarak cihazda saklanır (`SAP.model`): yılın ilk listesi tabloyla hiç eşleşmese de öneriler sürer.

Doğruluk (gerçek veri, 31 Ekim’e kadar öğrenip sonraki 1.496 satırda sınama): harcama türü %95,5; kişi %99,3; fonksiyon %99,6; bağışçı adı %91,9.
“Hazır” sayılanların %96,0’ı bütün alanlarıyla doğrudur. Bu yüzden ekleme her zaman kullanıcının onayıyladır.

## Power BI’a bağlı dosya

`Gider.kök` (gider satırları), `gelir.gider.kök` (yıl, bütçe, gelir, gider, durum), `teslim.edilen.tüp.kök` (tahsilat). `GM.maliOku` ve `KT.oku` bu kitabı da okur.

- Uygulamanın tablosu bu kitapsa “Excel’e yaz” yeterlidir. Değilse kitap seçilir; `SAP.kokHazirla` uygulamada olup kitapta olmayan SAP kayıtlarını ekler.
- GİDER hücresi tablonun toplamına eşitse yeni toplam ve DURUM yazılır; değilse dokunulmaz ve söylenir. Elle hazırlanan aylık sayfaya dokunulmaz.
- SIRA NO formülünün değeri de yazılır: Power BI dosyayı Excel açmadan okur.
- Sayfa, sütun, özet tablo ve veri modeli parçaları değişmez.

## Saklama

`sapListe`, `sapKilavuz`, `sapDuzen` (elle düzeltmeler), `sapSon` (geri alma), `sapModel`: yalnız cihazda; yedeğe, Power BI’a ve paylaşılan dosyalara girmez.
Kurumun hesap, masraf yeri ve mali merkez kodları koda yazılmaz; kılavuz dosyasından okunur.

## Sınanmayan

Yazılan dosyayla gerçek Power BI yenilemesi ve SAP’nin başka rapor düzenleri.
