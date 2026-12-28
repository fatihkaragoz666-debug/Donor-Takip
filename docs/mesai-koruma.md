# Mesai koruması

Personel Mesai kayıtları yalnız bölgenin **kendi cihazında** durur: Koordinasyon’a giden bildirime, Türkiye tablolarına, Power BI’a ve
merkez veritabanına girmez. Bu belge, kayıtların “yok” görünmesine yol açan hatayı, eklenen korumaları ve geri getirme kurallarını anlatır.

## Bildirilen sorun (1.0.125’te düzeltildi)

“Bölge sayfasında girdiğim bütün mesai saatleri silinmiş.”

Koordinasyon rolünde Türkiye Geneli › Bölgeler › bölge sayfasında **Bölgeye gir** denince bölgenin uygulaması Türkiye tablolarından (ya da
bölgenin bildiriminden) kurulur ve “Koordinasyon görünümü” olarak açılır. Bu kaynakların hiçbirinde mesai yoktur. Görünümde Personel Mesai
**boş ve yazılabilir** bir sayfa olarak açılıyordu:

- Aynı cihazda hem Koordinasyon hem kendi bölgesi kullanılıyorsa kullanıcı kendi bölgesine bu yoldan girdiğinde mesaisini silinmiş
  görüyordu. Asıl kayıtlar bölge profilinde (Rol: Birim Yöneticisi) yerinde duruyordu.
- Görünümde yazılan saat kabul ediliyor, “Koordinasyon’a dön” denince **sessizce atılıyordu** (görünümün hiçbir değişikliği saklanmaz).

Ayrıca Mesai Ayarları › “Mesai kayıtlarını sil” geri dönüş noktası almadan siliyordu (proje kuralına aykırı).

## Ne değişti

| # | Değişiklik | Yer |
| --- | --- | --- |
| 1 | Koordinasyon görünümünde Personel Mesai’nin yerinde açıklama vardır; saat girilemez, alınamaz, silinemez. Bölge cihazın kendi bölgesiyse kayıtların sayısı ve **Kendi bölgeme geç** düğmesi gösterilir. | `scrMs`, `MSKE.onizSayfa` |
| 2 | Cihazın kendi bölgesine “Bölgeye gir” denince önce sorulur: **Kendi bölgeme geç** (asıl kayıtlar, Birim Yöneticisi) ya da **Koordinasyon’un gördüğü hâliyle aç**. Kendi bölgesindeyken üstte “KENDİ BÖLGENİZ” bandı ve “Koordinasyon’a dön” düğmesi durur. | `bkGirSor`, `kendiBolge`, `kendiBolgeGec` |
| 3 | Koordinasyon görünümünde değişiklik yapıldıysa çıkarken (dön, bölge değiştir, kendi bölgeme geç) söylenir: kaç değişiklik var, hiçbiri saklanmaz. Değişiklik yoksa soru çıkmaz. | `onizCikSor` |
| 4 | “Mesai kayıtlarını sil” önce geri dönüş noktası alır ve Değişiklik Kaydı’na olay yazar. | `msSil` |
| 5 | **Büyük azalma koruması:** bir kaydetmede mesai kişi-günü, donör, harcama ya da yemek kartı kayıtlarının en az yarısı gidiyorsa ve az önce geri dönüş noktası alınmadıysa, üzerine yazılmak üzere olan hâl kendiliğinden geri dönüş noktası olur. | `korumaDenetle`, `anlikHam`, `MSK.azalma` |
| 6 | **Kayıtları geri getir** (Personel Mesai › Ayarlar; `/mesai/ayar/kurtar`): cihazdaki kopyalar ve seçilen yedek dosyası taranır, eksik kişi-günler geri eklenir. Saat hiç yokken ya da büyük azalmadan sonra Personel Mesai’de kart kendiliğinden çıkar. | `js/mesai-koruma.js` |

## Geri getirme kuralları

Taranan kopyalar: geri dönüş noktaları (son 10), son içe aktarmadan önceki veri, Değişiklik Kaydı, istenirse bir yedek dosyası.

- **Yalnız eksik olan eklenir.** Şimdiki kayıtlarda bulunan kişi-gün ve görevlendirme hiçbir kopyadan değiştirilmez.
- Aynı kişi-gün birkaç kopyada varsa **en yenisi** alınır (Değişiklik Kaydı’nda satırın zamanı, noktada ve yedekte dosyanın zamanı).
- **Bilerek silinen geri gelmez.** Değişiklik Kaydı’nda aynı kaydetmede 5’ten az kişi-gün silinmişse tek tek silme sayılır ve o kayıtlar
  önerilmez. 5 ve daha çoğu toplu silmedir: geri önerilir ve “Ne oldu” başlığında zamanı, ekranı ve sayısıyla gösterilir (`MSK.TOPLU`).
- Değişiklik Kaydı bir kaydetmedeki 60’tan çok değişikliği tek satırda özetler; o kayıtların içeriği kayıtta yoktur (Excel’den toplu alma
  gibi). Bunlar yalnız geri dönüş noktasından ya da yedekten gelir. Görevlendirmeler de kayıtta izlenmez.
- Kopyadan gelen her kayıt mesai biçimine indirgenir (`MSK.temiz`): saat aralıkları, ara, izin, not. Bozuk değer alınmaz.
- Takip listesinde olmayan kişi listeye eklenir; kayıt başlangıcı gerekiyorsa geri çekilir.
- İşlemden önce geri dönüş noktası alınır (“Mesai geri getirme öncesi”), onay istenir, Değişiklik Kaydı’na olay yazılır.
- **Yedek dosyası:** yalnız Donör Takip yedeği kabul edilir; bütünlük özeti tutmayan (alındıktan sonra değişmiş) dosya kullanılmaz. Yedeğin
  yalnız mesai kayıtları okunur; donör, harcama, eşleşme ve ayarları yüklenmez. Başka türden dosya (Excel, PDF, paket) hiçbir akış başlatmaz.
- Personel rolü sayfayı açamaz. Koordinasyon görünümünde sayfa yoktur.

## Büyük azalma koruması

Koşul: sayı en az 10’du (`MSK.AZALMA_EN_AZ`), tek kaydetmede yarısına ya da daha aşağıya indi ve son 30 saniyede geri dönüş noktası
alınmadı. Bilerek yapılan silme, içe aktarma ve yedek yükleme noktayı kendisi aldığından koruma devreye girmez. Nokta bellekteki değil,
depoda duran (üzerine yazılacak) hâlden kurulur; adı “Kendiliğinden · büyük azalmadan önce (120 mesai kaydı → 0)” biçimindedir, eşleşme
kayıtlarını içermez. Kullanıcıya bildirilir, Değişiklik Kaydı’na olay yazılır; azalan mesaiyse Personel Mesai’de geri getirme kartı çıkar.
Koordinasyon görünümünde çalışmaz (orada kalıcı veri yoktur).

## Sınırlar

- Bu sürümden önce Koordinasyon görünümünde yazılan saatler hiç saklanmadığı için geri getirilemez.
- Telefon ile bilgisayar ayrı cihazlardır; birinde girilen saat öbüründe görünmez. Taşımak için: girilen cihazda Yedek al, öbüründe
  Kayıtları geri getir › Yedek dosyası seç (yalnız eksik mesai eklenir).
- Geri dönüş noktalarının yalnız son 10’u durur. Bilgisayar ayrıca her gün yedek yazar (Belgeler › Donör Takip › Otomatik yedekler, 30 gün).
- “Kendi bölgeme geç” cihazın rolünü Birim Yöneticisi yapar; uygulama kapatılıp açılınca bant kalkar, rol kalır (Ayarlar › Rol’den değişir).

## Testler

- `tests/mesai-koruma.test.js`: sayım, temizleme, Değişiklik Kaydı’ndan geri kurma (uygulamanın kendi `VD.anlik` ve `VD.farklar`
  işlevleriyle üretilen satırlardan), bilerek ve toplu silme ayrımı, eksik bulma, geri getirme, büyük azalma eşiği (8 test).
- `tests/mesai-koruma-arayuz.test.js`: gerçek tarayıcıda bildirilen akış ve bütün geri getirme yolları (49 denetim): kendi bölgesine giriş
  sorusu, görünümde kapalı mesai sayfaları, çıkış uyarısı, kendi bölgesine geçiş ve dönüş, silme ve geri getirme, hatayla boşalma,
  yalnız Değişiklik Kaydı’ndan geri getirme, yedek dosyası, reddedilen dosyalar, roller, bilgisayar görünümü (sayfa, soru, bant).
- `tests/bolge-kurulum.test.js`: görünümde değişiklik yapılmışsa çıkışta uyarı (1 denetim eklendi).

Mesai **hesapları** değişmedi. Geri getirmenin doğruluğu, geri kurulan kayıtların asıl kayıtlarla birebir karşılaştırılmasıyla sınanır.
Gerçek bir cihazdaki kayıp bu ortamdan görülemez; testler yalnız uydurma veriyle çalışır.
