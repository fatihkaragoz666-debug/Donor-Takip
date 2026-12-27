# T.C. Kimlik No merkez veritabanında (veritabanı modeli 3)

README’deki kısa bölümün ayrıntısı. Kod: `js/postgres.js` (“T.C. Kimlik No (model 3)” bölümü), ekran: `js/pg-kimlik.js`.

## Neden

Bölgeler veriyi merkez veritabanından alır. Model 2’de numara veritabanında yoktu: dosyayla kurulan bölgede eşleşme kaydına
T.C. Kimlik No geliyor, veritabanına bağlı bölgede gelmiyordu. Model 3 bu farkı kapatır: iki yol aynı bölge paketini üretir.

## Nerede durur

`dt.bagisci_kimlik`: `bagisci_no` (anahtar; `dt.bagisci` kartına bağlı, kart silinirse numara da gider), `tc_kimlik_no`, `zaman`, `yazan`.

- Kaynağın 24 tablosunun hiçbirinde sütun değildir; iz kaydı (`dt.iz`) bu tabloyu izlemez.
- Veritabanı numarayı kendi kuralıyla denetler: `dt.tckn_gecerli` (11 rakam, ilki 0 değil, 10. ve 11. hane denetim hanesi). Kural
  cihazdaki `TK.sorun` ile aynıdır; kurala uymayan numara tabloya yazılamaz.
- Power BI dosyası, Türkiye istatistikleri, bölge bildirimi ve paylaşılan metinler yine numara içermez.

## Kim görür, kim yazar

| Rol | Okur | Yazar |
|---|---|---|
| kuran kullanıcı, `dt_koordinasyon` | hepsini | ekler, değiştirir, siler |
| `dt_eslesme`, `dt_mihmandarlik` | hepsini | yazamaz |
| `dt_bolge` | yalnız kartını gördüğü bağışçılarınkini (satır güvenliği: `dt.bolgem_bagisci()`; bölge dosyasındaki BAĞIŞÇI kartları) | yazamaz |
| `dt_okur` (rapor), `dt_mali`, `dt_genel` | okuyamaz | yazamaz |

Numaraları kimin okuduğunu kaydetmek sunucu ayarıdır (ör. pgaudit); uygulama okuma kaydı tutmaz. Sunucunun yedekleri bu tabloyu içerir.

## Koordinasyon (Veri Kaynağı › PostgreSQL)

- **Kurulum seçeneği** “T.C. Kimlik No veritabanına yüklensin” (varsayılan açık; `settings.pgKimlik`). Kapalıyken tablo boş kurulur ve paket
  numara içermez. Pakette numaralar yalnız `sql/07_kimlik.sql` dosyasındadır; paketi buna göre saklayın.
- **“T.C. Kimlik No” kartı**: veritabanında kaç bağışçının numarası olduğu, son yazan ve zamanı. “T.C. Kimlik No’ları veritabanına
  yükle” önce planı gösterir (bu bilgisayardaki numara, yeni, değişen, aynı, kartı veritabanında olmayan), onaydan sonra yazar.
  “Veritabanından kaldır” onay ister; saklanan eski kurulumlardaki (`dt_eski_…`) numaraları da siler.
- **Yeniden kurulum**: kaynaktan gelmeyen numaralar, kartı duran bağışçılar için önceki kurulumdan taşınır (kaynak önceliklidir).
- **Model 2 → 3** (“Veritabanını güncelle” ya da paketteki `yukselt.sql`): tablo boş eklenir, kayıtlara dokunulmaz, yükseltilmiş
  veritabanı yeni kurulumla yapıca aynıdır. Numaralar ardından karttan yüklenir.
- Numarayı dosyadan almak için: Veri kaynağı sayfasında “Yalnız T.C. Kimlik No’ları dosyadan al”. İkinci bilgisayar dosyasız da
  çalışır: “Veritabanından al” numaraları veritabanından okur (rolü okuyabiliyorsa).

## Yükleme yolu ve gizlilik

1. Numaralar SQL metnine yazılmaz: geçici tabloya `COPY` ile gider, karşılaştırma ve yazma o tablodan yapılır. Sunucu deyimleri
   günlüğe yazsa da numara günlüğe düşmez.
2. Kurala uymayan numara varsa hiçbir şey yazılmaz (`KIMLIK_GECERSIZ`). Kartı veritabanında olmayan bağışçının numarası atlanır ve
   planda sayılır.
3. Yazılanlar aynı işlemde geri okunur ve gönderilenle özet (MD5) karşılaştırılır; tutmazsa işlem geri alınır (`ICERIK`).
4. Sunucunun ham hata iletisi satır içeriği taşıyabilir: uygulama hatanın ayrıntısını göstermez ve kaydetmez.
5. Ekranda, olay kaydında ve Değişiklik Kaydı’nda yalnız sayı görünür. `dt.kurulum_gecmis` “N numara eklendi / değişti / silindi”
   satırını kim ve ne zaman bilgisiyle tutar; numaranın kendisi yazılmaz.

## Bölge

- “Bölge verisini veritabanından al” bölgenin gördüğü numaraları aynı anlık görüntüde okur ve içerik özetini karşılaştırır (7. tablo).
  Numara bağışçı kartına ve eşleşme kayıtlarının **boş** T.C. no alanına yazılır; dolu alan değişmez. Telefon paketi numaraları taşır.
- Koordinasyon numaraları yükleyince bölgede “yeni veri var” çıkar; model yükseltmesi tek başına bu uyarıyı çıkarmaz.
- Bölgenin gönderdiği bildirim numara içermez.
- **Uyum**: veritabanı model 3 olduktan sonra eski program veriyi okur ama “programı güncelleyin” der; bölge bilgisayarları da
  güncellenmelidir. Yeni program model 2 veritabanında numarasız çalışır.

## Yükseltmenin sağlamlığı

- Satır güvenliği açılan tablolar izinlerden **önce** kilitlenir. İzin vermek tablonun katalog satırını günceller; sunucunun otomatik
  bakımı (autovacuum) o satırı beklerken yükseltme de bakımın tuttuğu kilidi isterse sunucu birini “kilitlenme” diye durdurur
  (model 1 → 2 yükseltmesinde bu olabiliyordu). Kilit baştan alınınca yükseltme en çok bakımın bitmesini bekler.
- O anda veri okuyan bir bağlantıyla kilitlenirse (`40P01`) işlem bütünüyle geri alınır ve kısa aralarla en çok üç kez denenir.

## İşlevler (`PG`)

`kimlikDurum` (sayı, son yazan, yetkiler), `kimlikOku` (numaralar ve özet), `kimlikDoldur` (karta yazar), `kimlikPlan`, `kimlikYukle`,
`kimlikSil`; kurulumda `PG.kur(M, bag, { kimlik })`, pakette `PG.paket(M, { kimlik })`; bölgede `PG.bolgeDilim` ve `PG.bolgeDamga`.

## Testler

- `tests/postgres.test.js`: veritabanındaki kural ile `TK.sorun` aynı sonucu verir; CHECK ve kart bağı; plan, yükleme, değişiklik,
  geri okuma; SQL metinlerinde numara yok; hata iletisi temiz; roller; 18 bölgenin gördüğü numaralar bölge dosyalarıyla aynı; yeniden
  kurulumda taşıma; kaldırma; model 1 → 3 ve 2 → 3 yükseltmesi (bakımla yarış, okuyanla kilitlenme ve yeniden deneme dâhil).
  Model 2 üreticisi: `tests/eski/postgres-1.0.113.js`.
- `tests/postgres-arayuz.test.js`, `tests/postgres-bolge-arayuz.test.js`: gerçek tarayıcı ve gerçek sunucuda seçenek, paket, kart,
  plan ve yükleme, kaldırma, ikinci bilgisayar, bölgenin numaraları alması, kayıt formu, telefon paketi, bildirimin numarasız gitmesi.
