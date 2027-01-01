# Donör Takip · Android uygulaması

OABKM Donör Takip Excel dosyasının telefon sürümü. Excel'deki gibi Ana Sayfa'da Kızılay görseli ve
dört grup (PLANLAMA, TAKİP, DONÖR KAYIT VE ARŞİV, DASHBOARD) vardır; her grubun altında Excel'deki sayfalar yer alır. Donör kaydı, kontrol uyarıları, geri sayım
uyarıları, takvim, WhatsApp'a gönderilecek Çalışma Programı, takip listeleri (sağlık kontrolü, aşı,
toplama, ürün taşıma, son izlem, IDM) ve Dashboard istatistikleri Excel'deki formüllerle aynı
kurallarla hesaplanır.

Veriler yalnızca telefonda saklanır; uygulamanın internet izni yoktur.

## APK nasıl derlenir?

1. Bilgisayara **Android Studio** kurun (https://developer.android.com/studio).
2. Bu klasörü (`DonorTakip`) zip'ten çıkarın.
3. Android Studio'da **File › Open** ile `DonorTakip` klasörünü açın. İlk açılışta Gradle gerekli
   bileşenleri internetten indirir (birkaç dakika sürebilir). "Upgrade" önerisi gelirse kabul
   etmeniz gerekmez.
4. **Build › Build App Bundle(s) / APK(s) › Build APK(s)** seçin.
5. Bitince sağ altta çıkan bildirimdeki **locate** bağlantısı APK'yı gösterir:
   `app/build/outputs/apk/debug/app-debug.apk`
6. APK'yı telefona gönderin (USB, e-posta, Drive) ve açın. Telefon "bilinmeyen kaynaklardan
   yükleme" izni isterse verin.

Telefon USB ile bağlıysa ve geliştirici seçeneklerinde USB hata ayıklama açıksa, Android Studio'daki
yeşil ▶ (Run) düğmesi uygulamayı doğrudan telefona kurar.

Komut satırından: `./gradlew assembleDebug` (Windows'ta `gradlew.bat assembleDebug`).

## Bilgisayarsız: GitHub ile APK

Proje GitHub'a yüklendiğinde `.github/workflows/apk.yml` APK'yı otomatik derler (5–10 dakika).
Hazır APK deponun **Releases** bölümünde `DonorTakip-1.0.N.apk` olarak görünür; telefondan indirip kurun.
Her yeni yüklemede sürüm numarası artar ve yeni APK eskisinin üzerine kurulur, veriler silinmez.

### İmza anahtarı

İmza anahtarı ve şifresi **depoda tutulmaz**; GitHub'da **Settings › Secrets and variables › Actions** bölümünde iki gizli değer olarak durur:

| Ad | İçerik |
|---|---|
| `DT_IMZA_ANAHTARI` | Anahtar dosyasının (`.jks`) base64 hâli |
| `DT_IMZA_SIFRESI` | Anahtarın şifresi |

İki değer 10 Aralık 2026'da depoya eklendi.
Excel şablonu telefonun belleğindedir (yedeğe girmez): yedek yüklenince ya da uygulama yeniden kurulunca bellekte şablon
yoksa ayarlardaki şablon bilgisi silinir, “Excel şablonunu seç” görünür.
Derleme bu değerleri geçici bir dosyaya açar, APK'yı imzalar ve yayınlamadan önce imzanın doğru anahtardan geldiğini
parmak iziyle denetler (`apk.yml` › İmzayı doğrula). Değerler eksik ya da hatalıysa derleme açık bir hata mesajıyla durur,
yanlış imzalı APK yayınlanmaz. Anahtarın yedeğini depo dışında güvenli bir yerde saklayın: kaybolursa yeni sürümler eskisinin
üzerine kurulamaz. Android Studio'da yerel derlemede bu değerler olmadığından APK hata ayıklama anahtarıyla imzalanır ve
GitHub'dan kurulan uygulamanın üzerine kurulmaz.

Anahtar Aralık 2026'da yenilendi. Telefonda **1.0.40 ya da daha eski** bir sürüm varsa yeni sürüm onun üzerine kurulmaz;
yalnız bir kereliğine: Ayarlar › **Yedek al** (dosyayı İndirilenler'e kaydedin) → eski uygulamayı kaldırın → yeni APK'yı kurun →
Ayarlar › **Yedekten yükle**. Yedek donörleri, programı, harcama, yemek kartı, mesai ve eşleşme kayıtlarını taşır; uygulama
isterse Excel tablosunu bir kez yeniden seçin ve bildirim iznini yeniden verin.

## Türkiye geneli kullanım (Aralık 2026)

Uygulama ve bilgisayar programı 18 bölge kan merkezinde kullanılacak biçimde düzenlendi; sunucu yoktur, veriler yine her merkezin
kendi cihazındadır.

- **Merkez ayarı** (`Ayarlar › Merkez`, `state.settings.merkez`, yedeğe girer): kod, ad, birim, merkez ili, ilçeler, GVM, bağlı KBM'ler.
  `DT.merkezAyarla` (logic.js) eskiden sabit olan değerleri buradan verir: “Ankara içi / dışı” artık “merkez ili içi / dışı”,
  eşleşmedeki `ES.KBM` ve bizim GVM, harcamada şehir içi, rapor başlıkları. Merkezi olmayan eski kurulum (veri var) kendiliğinden
  Orta Anadolu BKM olur; OABKM için hesaplar önceki sürümle birebir aynıdır. Yeni kurulumda ana sayfada “Merkezinizi seçin” çıkar.
- **Roller** (1.0.84’ten beri üç): Birim Yöneticisi, Personel, Genel Müdürlük. Rol cihazda saklanır, yetki değildir: verinin kime
  gideceğini ortak klasörün SharePoint izinleri belirler.
- **Merkez paketi** (`js/turkiye.js`, `TG.paket`): `DT_Merkez_<KOD>.json`. Kişisel bilgi yoktur (ad, telefon, açıklama, not,
  görüş, donör no, hasta kodu, unit no, kilo çıkarılır; personel takma adla). Bilgisayar programı ortak klasöre kendiliğinden yazar
  (`tgYaz`, önce geçici dosya); telefon Paylaş ile gönderir.
- **Genel Müdürlük**: ortak klasördeki paketleri okur (`tgListe`, `tgOku`; yalnız bu adlar, klasör dışına çıkılamaz). Türkiye Geneli
  ekranları (`#/turkiye`, merkezler, eşleşme, mali, veri) ve birleşik `DonorTakip_Turkiye_PowerBI.xlsx` (anahtarlar `KOD:` ile önlenir).
- Varsayılan listelerde kişi adı yoktur (personel, diğer bölge personeli); her merkez kendi listesini girer.

### Bölgeye göre yazılar (1.0.121)

Her bölge ekranlarında ve raporlarında kendi kodunu, ilini ve hastanelerini görür. Düzeltilen hata: Eşleşme › Veri Kontrolü başka
bölgelerde de “OABKM Bağlıları” yazıyordu (yazı dosya yüklenirken, bölge henüz okunmadan bir kez kuruluyordu); PDF ve Excel raporları
başka bölgede de “Ankara içi”, “Ankara’da doz” diyordu.

- Bölge adı, kodu, ili ya da hastanesi yazıya elle yazılmaz; kullanılırken üretilir: `DT.ilAd()`, `DT.ilDe()`, `DT.ilDen()`, `DT.ilDeki()`,
  `DT.ilIciAd()`, `DT.ilDisiAd()`, `ES.bagliAd()`, `YK.ikametEtiket()`; hastane adları bölgenin kendi listesinden.
- Dosya yüklenirken kurulan tabloya bölge yazısı konmaz (`ES.KONTROLLER` → `ES.kontroller()`).

Ayrıntı ve bilerek bırakılanlar: [docs/bolge-yazi.md](docs/bolge-yazi.md). Testler: `tests/bolge-yazi.test.js` (18 bölge, bütün raporlar,
kaynak kod), `tests/bolge-yazi-arayuz.test.js` (gerçek tarayıcı: başka bölgede bütün sayfalar, raporlar, yeniden açılış, bilgisayar).

## Mesajlaşma: bölgeler ve Koordinasyon birimleri (1.0.134)

Sürece bağlı yazışma: eşleşme kaydından, donör kartından ya da **Mesajlar**’dan açılır; bağışçı mesaja kendiliğinden eklenir. Kimden yanıt beklendiği,
son gün, okundu işareti, sorumlu kişi ve geciken yazışma görünür. Hazır konular ve tek dokunuşluk yanıtlar; yanıttaki numune, randevu ve DTL günü
onayla eşleşme kaydına da yazılır. Koordinasyon 18 bölgeye duyuru gönderir, kimin okuduğunu görür. İstatistik: Dashboard › Süreç › Yazışmalar.

- **Web** (`sunucu/mesaj-sunucu.js`): anında; **bilgisayar programı** merkez veritabanına bağlıyken 15 saniyede bir; **telefon** mesaj dosyasıyla (internet izni yoktur).
- Yetki veritabanındadır (`dt_mesaj`): birim yalnız kendi yazışmasını görür, başkası adına yazamaz; kayıt değiştirilemez ve silinemez.
- T.C. Kimlik No yazılan mesaj gönderilmez. Yazışmalar yedeğe, bildirime ve Power BI’a girmez.

BT’nin web’e geçiş adımları ve uçların sözleşmesi: [docs/mesajlasma.md](docs/mesajlasma.md).

## T.C. Kimlik No merkez veritabanında: bölgeler görür (veritabanı modeli 3)

Bölge veriyi merkez veritabanından alınca eşleşme kayıtlarına T.C. Kimlik No da gelir (dosyayla kurulan bölgede zaten geliyordu). Numara
kaynağın 24 tablosuna sütun olmaz: ayrı ve kısıtlı tabloda durur (`dt.bagisci_kimlik`), veritabanı numarayı kendi kuralıyla denetler.
Ayrıntı: [docs/tc-kimlik-veritabani.md](docs/tc-kimlik-veritabani.md).

- **Kim görür:** Koordinasyon, Eşleşme ve Mihmandarlık hepsini; bölge yalnız kendi bağışçılarınınkini (satır güvenliği: bölge dosyasındaki
  BAĞIŞÇI kartları). Rapor kullanıcısı, Mali İşler ve Genel Müdürlük göremez. Yalnız Koordinasyon yazar ve kaldırır.
- **Koordinasyon:** PostgreSQL sayfasında kurulum seçeneği (“T.C. Kimlik No veritabanına yüklensin”) ve “T.C. Kimlik No” kartı: önce plan (yeni,
  değişen, aynı), sonra yükleme; “Veritabanından kaldır”. Model 2 veritabanı “Veritabanını güncelle” ile model 3 olur (veriye dokunmaz).
- **Bölge:** “Bölge verisini veritabanından al” numaraları da okur; boş T.C. no alanları dolar, telefon paketi taşır. Numaralar yüklenince
  bölgede “yeni veri var” çıkar. Bölge bilgisayarındaki program da güncel olmalıdır (eski program “programı güncelleyin” der).
- **Gizlilik:** numara SQL metnine, ekrana, olay ve hata iletilerine yazılmaz (yalnız sayı). Geçici tabloya `COPY` ile gider, yazılan geri
  okunup özetle karşılaştırılır. Power BI, bölge bildirimi ve iz kaydı numara içermez; `dt.kurulum_gecmis` kaç numaranın yazıldığını tutar.
- **Yükseltme:** tablolar izinlerden önce kilitlenir (sunucunun otomatik bakımıyla kilitlenme olmaz); okuyan bir bağlantıyla kilitlenirse
  işlem geri alınır ve kendiliğinden yeniden denenir.

## PostgreSQL: bölgeler merkez veritabanında (1.0.113)

1.0.110 ana kaynağı PostgreSQL’e kurdu; bağlanan yalnız Koordinasyon’du, bölgeler dosyayla beslendi. Bu sürümde **18 bölge merkez
veritabanına kendi kullanıcısıyla bağlanır**: verisini veritabanından alır, bildirimini veritabanına gönderir. Dosya alışverişi
(bölge paketi, bildirim dosyası) veritabanına bağlı bölgede gerekmez; bağlı olmayan bölge ve telefon için aynen durur.

```
Türkiye verisi (dt.*)  ──satır güvenliği──►  bölge kullanıcısı  ──PG.bolgeDilim──►  BK.kur ► önizleme ► yalnız eksikler
                                                    │
Türkiye tabloları ◄── Veritabanına yaz ◄── mutabakat ◄── Koordinasyon ◄── dt.bolge_bildirim ◄── PG.bildirimGonder
```

**İlke: Türkiye verisine yine Koordinasyon yazar.** Bölgeye ana tablolarda yalnız okuma yetkisi verilir. Bölgenin işi bildirimle gider,
Koordinasyon mutabakatta görür ve işler. Tek yazar olduğu için iki tarafın aynı kaydı farklı yazması veritabanında çakışmaya dönüşmez;
fark mutabakatta görünür.

**Bölge ne görür: bölge dosyasında ne varsa o** (model 2). Satır güvenliği kuralları kaynağın 18 bölge dosyasından çıkarıldı ve
veritabanında küme karşılaştırmasıyla sınandı; `c` bölgenin kodudur:

| Tablo | Bölgenin gördüğü satırlar |
|---|---|
| EŞLEŞME | sorumlu bölge `c` · bağış bölgesi `c` (devrettiği) · bağışçının güncel bölgesi `c` · bölgenin gördüğü bir sürecin eşleşmesi |
| ÜRÜN TAŞIMA | takip eden `c` · kurye bölgesi `c` · bağışçının sorumlu ya da güncel bölgesi `c` · giderini bölgenin ödediği süreç · bölgenin gördüğü bir eşleşmenin süreçleri |
| GİDER | bölgenin gideri · bölgenin takip ettiği ya da bağışçısı bölgeden olan sürecin başka bölgece ödenen gideri |
| BAĞIŞÇI, HASTA | güncel bölgesi `c` olan bağışçılar · görülen eşleşme, süreç ve giderlerdeki bağışçılar ve hastalar |
| SÜREÇ OLAYLARI, VERİ UYARILARI | bağlı olduğu kayıt görülüyorsa |
| KURYE | bölgenin kuryeleri · görülen süreçlerde görev alanlar |
| BÖLGE ÖZET | bölgenin satırları ve Türkiye toplamı |

Kural SQL işlevlerindedir: `dt.b_eslesme(kodlar)`, `b_surec`, `b_gider`, `b_bagisci`, `b_hasta`, `b_kurye` (anahtar kümeleri; yalnız
bütün tabloları okuyan roller çağırır: Koordinasyon bir bölgenin ne göreceğini sorabilir) ve oturumdaki kullanıcının bölgeleriyle
çalışan `dt.bolgem_…()` (bölge kullanıcısı; başka bölgenin kodunu veremez). Politika `anahtar IN (SELECT dt.bolgem_…())` biçimindedir:
sorgu başına bir kez hesaplanır. Bölge GELİR, BÜTÇE, TIBBİ SARF, AYLIK GÖSTERGE, DEĞİŞİKLİK KAYDI ve iz kaydını okuyamaz. Kaynakta
gereken sütunlar yoksa yalın kural (model 1’deki) kurulur ve kurulum notuna yazılır.

**Bölge kullanıcıları** (`dt.yetki_bolge`; `PG.bolgeKullanicilar`, `bolgeKullaniciEkle`, `bolgeKullaniciSil`). Giriş kullanıcısını ve
şifresini **BT açar**; uygulama kullanıcı ve şifre üretmez, saklamaz. Koordinasyon (veritabanını kuran kullanıcıyla) var olan kullanıcıyı
bölgeye bağlar: `dt_bolge` üyeliği ve bölge eşlemesi tek işlemde. Paketteki `bolge_kullanicilari.sql` 18 bölgenin kullanıcısını şifresiz
tanımlar; şifreyi BT `\password` ile verir. Rolü olmayan kullanıcı bağlanınca hata değil durum görür (`PG.durum` → `yetkisiz`).

**Veriyi alma** (`PG.bolgeDilim`; Ayarlar › Merkez veritabanı › “Bölge verisini veritabanından al”). Okuma tek anlık görüntüdedir
(`REPEATABLE READ`, salt okunur). Okunan her tablonun satır sayısı ve içerik özeti (her satır, her hücre) cihazda gelen veriden,
veritabanında aynı anlık görüntüden hesaplanır ve karşılaştırılır: yolda değişen ya da eksik gelen satır varsa hiçbir şey alınmaz.
Dilimden bölge paketi kurulur (`BK.kur`) ve dosyadaki akışla aynı yerden geçer: önizleme, onay, geri dönüş noktası, yalnız eksik
kayıtlar. Yeni cihazda merkez de buradan ayarlanır. Son alımın **damgası** saklanır (`PG.bolgeDamga`; bölgenin kayıt tablolarının özeti,
künye girmez): sayfa “Cihazınız güncel” ya da “Merkezde bölgeniz için yeni veri var” der.

**Bildirim** (`dt.bolge_bildirim`; `PG.bildirimGonder`, `bildirimListe`, `bildirimOku`, `bildirimIsaret`). Bildirimin içeriği dosyadakiyle
aynıdır (kendi SHA-256 bütünlük özetiyle). Veritabanı kuralları tetikleyicide ve satır güvenliğindedir:

- bölge yalnız kendi bölgesi için gönderir ve yalnız kendi bildirimlerini görür; göndereni, zamanı ve boyutu veritabanı yazar;
- içeriğin özeti (MD5) veritabanında yeniden hesaplanır, tutmazsa ya da içerik bölge bildirimi değilse satır kabul edilmez;
- gönderilen bildirim **değişmez ve silinmez** (kuran kullanıcı için de); bölge başına son 3 bildirimin içeriği saklanır, öncekilerin
  künyesi kalır;
- Koordinasyon alınca `alindi` / `alan`, işleyince `islendi` / `isleyen` / `islenen` yazılır (zamanı ve kullanıcıyı veritabanı yazar).

Koordinasyon bildirimleri Türkiye Geneli › Veri akışı › “Veritabanındaki bildirimler”den alır; bildirim dosyadan alınanla aynı yerde
saklanır, **mutabakat aynıdır**. “İşlendi” işareti, mutabakatta işlenen bilgi merkezdeki tabloya gerçekten girince yazılır (kaynak
veritabanıysa “Veritabanına yaz”dan sonra; sayı tablodaki değerlerden yeniden sayılır): bölge yanlış bilgi görmez.

**Telefon çevrimdışı kalır.** İnternet izni yine yoktur. Bölgenin bilgisayarı telefon için kurulum paketini veritabanından üretir
(“Telefon için paketi kaydet”) ve telefonun kaydettiği bildirim dosyasını doğrulayıp veritabanına iletir.

**Kurulu veritabanı silinmez: yerinde yükseltme** (`PG.yukselt`; Veri Kaynağı › PostgreSQL › “Veritabanını güncelle”, ya da paketteki
`yukselt.sql`). Model 1 → 2 tek işlemdir ve **veriye dokunmaz**: bölge görünümü, bildirim tablosu ve kurulum geçmişi
(`dt.kurulum_gecmis`) eklenir. Veritabanının kendi denetimi yükseltmeden önce ve sonra çalışır; tutmayan kontrol artarsa işlem geri
alınır. Yükseltilmiş veritabanı yeni kurulumla aynıdır (testte tablolar, sütunlar, kısıtlar, dizinler, politikalar, işlevler,
tetikleyiciler ve izinler tek tek karşılaştırılır). Yükseltmeyi veritabanını kuran kullanıcı yapar.

Testler: `tests/postgres.test.js` 15 test oldu (18 bölgenin veritabanında gördüğü satırlar uydurma kaynağın 18 bölge dosyasıyla her
tabloda aynı; bölge dilimi ve paket eşitliği; bildirim kuralları; bölge kullanıcıları; yayımlanmış 1.0.110 üreticisiyle kurulan
veritabanının yükseltilmesi: `tests/eski/postgres-1.0.110.js`). `tests/postgres-bolge-arayuz.test.js` (gerçek tarayıcı ve gerçek sunucu,
52 denetim): yükseltme, bölge kullanıcıları, bölgenin bağlanması, veriyi alma, telefon paketi, bildirim, Koordinasyon’da alma,
mutabakat, veritabanına yazma, bölgenin “işlendi” ve “yeni veri var” bilgisini görmesi. Uydurma kaynak (`tests/vk-ornek.js`) bölge
dosyalarını gerçek kaynağın kurallarıyla üretir; bölge dosyasındaki her ilişki türü örnekte vardır.
## Donör Profili (1.0.111)

Eşleşen bağışçının profili, eşleşmeden nakle geçiş (dönüşüm) oranları ve bunların yıllara göre eğilimi. Tek hesap modülü (`js/profil.js` · `DP`),
iki yer:

| Adres | Kaynak | Roller |
| --- | --- | --- |
| `#/gm/profil` | Türkiye eşleşme tablosu (GM deposu) | Genel Müdürlük, Koordinasyon Birimi, Koordinasyon · Eşleşme |
| `#/es/profil` | Bölgenin kendi eşleşme kayıtları (devrettikleri hariç) | Birim Yöneticisi, Personel |

Sayfalar: Özet, Kırılımlar (12 boyut × 7 ölçü), Eğilimler, Nedenler, Tablolar (Excel’deki Eşleşme, BEKLEYENLER, Vazgeçme, Sistem İnak.), Nasıl
Okunur (tanımlar ve kullanım). Süzgeç bütün sayfalarda ortaktır; PDF ve Excel raporu vardır (Excel’de `Kırılımlar` sayfası düz tablodur, Power
BI’a alınabilir; oranların %95 güven aralığı da yazılır).

- **Tanımlar** Türkiye istatistikleriyle aynıdır (`GM.esHazirla`). Oranların paydası grubun bütün eşleşmeleridir; yaş = talep yılı − doğum yılı;
  30 kayıttan az grupta oran yazılmaz. Bölge, Excel’deki gibi bağışta bulunulan bölgedir; süzgeçten sorumlu bölgeye çevrilebilir.
- **Öne çıkanlar**: en az 200 eşleşmeli gruplarda iki oran farkı sınaması (|z| ≥ 3,29); ilişkiyi gösterir, sebebi göstermez.
- **Öğrenim, meslek, kan bağışı, nüfus ili**: eşleşme tablosunda varsa oradan, veri kaynağında BAĞIŞÇI sayfasından (`GM.profilEkle`). Türkiye
  deposunda ad soyad, hasta kodu ve not yine yoktur; ekran ve raporlar yalnız toplam sayı gösterir.
- **Özgün Genel Müdürlük dosyası** (`ANA TABLO`, başlık 4. satırda): açılır listede “Seçiniz” kalan hücre boş sayılır, yalnız “Seçiniz” yazan
  şablon satırları kayıt sayılmaz (önceki sürümler bunları kayıt sayıyordu); `Korfirmasyon Numunesi Alım Tarihi` yazımı tanınır; yaş yoksa doğum
  yılından hesaplanır. DTL teslim tarihi Excel’deki formülün değeridir: talepten önceki teslim tarihleri sayfada veri notu olarak yazılır.
- Bölgenin Power BI dosyasında `Eslesme` tablosuna Bağışçı Yaşı, Yaş Grubu, Öğrenim Durumu, Kan Bağışı Grubu, Nüfus İli sütunları eklendi.

Testler: `tests/profil.test.js` (beklenen sayılar modülden bağımsız sayılır), arayüz testinde iki kaynağın sayfaları.

## PostgreSQL: ana kaynağın veritabanı (1.0.110)

Ana kaynak (*Kök Hücre Veri Kaynağı*) bir **PostgreSQL veritabanına** kurulur; uygulama ve program bu veritabanının kurucusu ve
istemcisidir. Modül: `js/postgres.js` (`PG`; saf işlevler, arayüz `app.js`’te). Bilgisayar programı veritabanına doğrudan bağlanır
(`masaustu/pg.js`: PostgreSQL bağlantı protokolünün ek bağımlılığı olmayan istemcisi). **Telefon veritabanına bağlanmaz:** Android
uygulamasının internet izni yoktur ve eklenmemiştir; telefon kurulum paketini üretir.

**Model kaynağın kendi sözlüğünden kurulur.** `SÖZLÜK` her sütunun türünü (Metin → `text`, Tarih → `date`, Tam sayı → `integer`, Para (TL) →
`numeric(14,2)`, Sayı → `numeric`), birincil anahtarı ve açıklamasını; `İLİŞKİLER` tablolar arası bağlantıları verir. Beyan veriyle
sınanır: tür tutmuyorsa sütun veriyi bozmayacak türe genişler (tam sayı → sayı → metin) ve not edilir. Şema `dt`:

| | |
|---|---|
| Tablolar | kaynaktaki 27 sayfanın 24’ü tablo: `bagisci`, `hasta`, `eslesme`, `urun_tasima`, `gider`, `surec_olaylari` ve 18 küçük sayfa. `TARİH` görünümdür (`dt.tarih`); `ANA SAYFA` ve `KONTROL` `dt.kaynak_sayfa` / `dt.kaynak_kontrol` tablolarındadır |
| Adlar | başlıktan türetilir (küçük harf, Türkçe harfler düz, ayraçlar alt çizgi: `1. KURYE` → `kurye_1`); özgün başlık ve açıklama sütunun yorumunda ve `dt.kurulum_sutun` tablosundadır |
| Satır kimliği | her tabloda `dt_sira` (kaynaktaki satır sırası) |
| Anahtarlar | 17 birincil anahtar (sözlükteki `BİRİNCİL` beyanı; bileşik olanlar dahil), 23 yabancı anahtar. Kayıtlardan üretilen özet tablolarına (KBM, merkezler, kurye, harcama kalemi) bağlantı denetlenir ama kısıt kurulmaz: yeni kayıt yeni bir ad getirebilir |
| T.C. Kimlik No | kaynağın tablolarında sütun değildir; model 3’ten beri ayrı ve kısıtlı tabloda durur (`dt.bagisci_kimlik`, en üstteki bölüm) |
| Süreç olayları | kaynak dosyadaki sayfadan alınır (`PG.sayfaOku`; üretim günündeki hâl). Özgün dosya cihazda yoksa uygulamanın kurallarıyla üretilir ve not edilir |

**Yükleme her hücreyi denetler.** Veri `COPY` ile yüklenir. Her satırın ve her tablonun içerik özeti (MD5; uygulamada hesaplanır,
`PG.md5`) veritabanında aynı kuralla yeniden hesaplanır ve karşılaştırılır. Sonra `dt.denetim()` çalışır: uygulamadaki yükleme
denetiminin (`VK.denetle`) SQL karşılığıdır; künyedeki kayıt sayılarını, sayıma giren kayıtları ve tutarı, anahtarların tekilliğini,
ilişkileri, bölge ve yıl toplamlarını veritabanındaki kayıtlardan yeniden hesaplar. Kurulum **tek işlemdir**: bir kontrol tutmazsa
hiçbir şey kaydedilmez. `SELECT * FROM dt.denetim();` sonradan her zaman çalıştırılabilir. Sonuçlar `dt.kurulum_denetim` tablosundadır.

**İki kurulum yolu, aynı SQL.** (1) *Kurulum paketi* (`PG.paketDosyalari`; telefon ve bilgisayar): `kurulum.sql`, `OKU.md` ve `sql/`
altında şema, veri, kısıt, işlev, iz, yetki, denetim dosyaları; BT `psql -f kurulum.sql` ile kurar. (2) *Doğrudan bağlantı*
(`PG.kur`; bilgisayar): Veri Kaynağı › PostgreSQL › “Veritabanını kur ve kaynağı yükle”. Var olan kurulumun üstüne yazılmaz; yeniden
kurulum istenirse eski şema silinmez, `dt_eski_…` adıyla saklanır, iz kaydı ve bölge kullanıcıları yeni kuruluma taşınır.

**Veritabanından alma** (`PG.kitap`). Veritabanı, uygulamanın dosya okuyucusuna sanal bir çalışma kitabı olarak verilir: `VK.oku` ve
`VK.denetle` dosyadaki gibi çalışır, aynı onay penceresi açılır. Cihazın kaynağı veritabanı olur (`vk.pg`).

**Veritabanına yazma** (`PG.yazPlan`, `PG.yaz`; Koordinasyon › Dosya › “Veritabanına yaz”). Değişen her hücre, uygulamanın gördüğü eski
değerle birlikte gider: veritabanındaki değer o değilse (başka bir bilgisayar değiştirmişse) yazımın **tamamı geri alınır** ve çakışan
kayıtlar (sizdeki, veritabanındaki, yazılacak değer) gösterilir. Yeni kayıt satır sırasını veritabanında alır; numarası kullanılmışsa
çakışmadır. Kartı olmayan bağışçının ve hastanın kartı eklenir; bağışçı numarası ve hasta kodu kartındaki yazımla yazılır. Künyedeki
sayılar veritabanındaki kayıtlardan yeniden yazılır; işlem bitmeden `dt.denetim()` çalışır. Yazımdan sonra kaynak veritabanından
yeniden alınır. Özet tabloları (BAĞIŞÇI ve HASTA özet sütunları, SÜREÇ OLAYLARI, BÖLGE ÖZET, AYLIK GÖSTERGE) üretim günündeki hâliyle kalır.

**Roller ve satır güvenliği** (`dt.yetki_kur()`; roller giriş yapamaz, kullanıcılara üyelik verilir):

| Rol | Yetki |
|---|---|
| `dt_okur` | bütün tabloları okur (rapor) |
| `dt_koordinasyon` | okur; eşleşme, ürün taşıma, gider ve kişi kartlarına yazar |
| `dt_eslesme`, `dt_mihmandarlik`, `dt_mali` | okur; yalnız kendi kayıt tablosuna (ve gerekiyorsa kişi kartlarına) yazar |
| `dt_genel` | yalnız özet ve tanım tablolarını okur (kişi verisi yok) |
| `dt_bolge` | yalnız `dt.yetki_bolge`’de yazılı bölgelerinin kayıtlarını okur. 1.0.113’ten (model 2) beri bölge dosyasındaki kayıtların aynısı (yukarıdaki bölüm); bildirimini `dt.bolge_bildirim`’e gönderir. Model 3’te kendi bağışçılarının T.C. Kimlik No’sunu da okur |

Kayıt silme yetkisi hiçbir role verilmez (tek ayrık: Koordinasyon T.C. Kimlik No tablosundan numara kaldırabilir). Kuran kullanıcının rol oluşturma yetkisi yoksa tablolar yalnız sahibine açık kalır.

**İz kaydı** (`dt.iz`). Kurulumdan sonra tablolardaki her ekleme ve değişiklik tetikleyiciyle yazılır: zaman, kullanıcı, uygulama,
tablo, kayıt, eski ve yeni değer (yalnız değişen sütunlar). Hiçbir rol iz kaydını değiştiremez.

**Bağlantı.** Sunucu, port, veritabanı, kullanıcı ve şifreleme seçimi bilgisayarda saklanır; **şifre saklanmaz**, her oturumda sorulur.
Şifreleme varsayılanı TLS’tir; şifresiz bağlantı açıkça seçilir ve ekranda uyarılır. Kimlik doğrulama: SCRAM-SHA-256, MD5.
Bölge cihazları 1.0.110’da veritabanına bağlanmazdı; 1.0.113’te kendi kullanıcılarıyla bağlanır (yukarıdaki bölüm).

Testler (gerçek PostgreSQL sunucusu; `tests/pg-sunucu.js` geçici bir küme açar): `tests/pg-istemci.test.js` (13 test: kimlik doğrulama,
TLS, sorgu, hata alanları, COPY, sayfa köprüsü), `tests/postgres.test.js` (11 test: model, kurulum, veritabanındaki denetim, geri okuma,
psql paketi, bozuk yüklemenin geri alınması, roller ve satır güvenliği, iz kaydı, veritabanına yazma ve çakışma, bölge dosyası) ve
`tests/postgres-arayuz.test.js` (gerçek tarayıcı ve gerçek sunucu, 36 denetim). `tests/vk-sozluk.js`: kaynağın sözlük yapısı (yalnız
tablo, sütun, tür ve anahtar beyanı; veri yok).

## Veri kaynağı: ana kaynak (1.0.109)

Koordinasyon’un ve 18 bölgenin verisi artık **tek dosyadan** gelir: *Kök Hücre Veri Kaynağı* (yapı sürümü 2). Dosyada kayıt tabloları
(EŞLEŞME, ÜRÜN TAŞIMA, GİDER), kişi kartları (BAĞIŞÇI, HASTA), tanım ve özet sayfaları (BÖLGE, KBM, BÖLGE ÖZET, AYLIK GÖSTERGE, GELİR,
BÜTÇE, TIBBİ SARF, HARCAMA KALEMİ, TOPLAMA MERKEZİ, NAKİL MERKEZİ, KURYE, LİSTELER, VERİ UYARILARI, DEĞİŞİKLİK KAYDI, SÖZLÜK, TANIMLAR,
İLİŞKİLER), künye (DOSYA BİLGİSİ) ve dosyanın kendi mutabakatı (KONTROL) vardır. İki kapsamı olur: **Türkiye dosyası** (bütün kayıtlar)
ve **bölge dosyası** (bir bölgenin kayıtları ve o bölgeyle ilişkili bilgi satırları). Modül: `js/veri-kaynagi.js` (`VK`).

**Eksiksizlik.** Dosyadaki her sayfa ve her sütun alınır. **T.C. Kimlik No** tablo sütununa girmez, bağışçı satırının yanında durur (`T.tc`;
“T.C. Kimlik No ile kişi” bölümü). TARİH (takvim), ANA SAYFA ve KONTROL veri taşımaz. SÜREÇ OLAYLARI saklanmaz:
aynı 17 olay üç kayıt tablosundan aynı kurallarla üretilir (`VK.olayGez`, kartlardaki “Süreç günlüğü”).

**Yüklemeden önce denetim** (`VK.denetle`; biri tutmazsa dosya kaydedilmez, cihazdaki veri değişmez). Sayılar ve tutarlar uygulamanın
okuduğu tablolardan yeniden hesaplanır ve dosyanın kendi beyanlarıyla karşılaştırılır:

| Grup | Ne karşılaştırılır |
|---|---|
| Künye (DOSYA BİLGİSİ) | beş tablonun satır sayısı, sayıma giren kayıt ve gider tutarı, süreç olayı ve uyarı sayısı |
| Sayfa listesi (ANA SAYFA) | her sayfanın satır sayısı |
| Kaynak dosyalarla mutabakat (KONTROL 1. bölüm) | kaynak Excel dosyalarından bağımsız sayılmış değerler: yıl yıl talep, durumlar, süre ve yaş toplamları, süreç sonuçları, gider tutarları, gelir, tıbbi sarf; bölge dosyasında bölgenin kendi sayıları |
| Anahtarlar ve ilişkiler | her tabloda anahtar dolu ve tekil; eşleşme → bağışçı / hasta kartı, süreç → eşleşme, gider → süreç / eşleşme / kart |
| Bölgeler (BÖLGE) ve yıllar (BÖLGE ÖZET) | 18 bölge ve Genel Müdürlük: bağışçı, eşleşme, süreç, gider; yıl yıl eşleşme, süreç, gider |

**Program aynı tablolarla çalışır.** Üç kayıt sayfası `KT.oku` ile okunur; başlıklar dosyadaki adıyla durur (`T.H`), programın tanıdığı
ad ayrı tutulur (`T.HK`: `EŞLEŞME NO → Kayıt No`, `BAĞIŞ BÖLGESİ → Bağışta Bulunulan GVM`, `GİDER TÜRÜ → NOT`…). Böylece Koordinasyon
masaları, kayıt kartı, Türkiye istatistikleri (`GM`), bölge kurulum paketleri ve mutabakat (`BK`) değişmeden bu kaynaktan beslenir.
Kişi kartları (`vk:bagisci`, `vk:hasta`) Donör ve Hasta Kartı’na kimlik bilgilerini ve kaynaktaki özeti verir; bölge paketinde bağışçının
doğum tarihi, öğrenim, meslek, kan bağışı bilgisi karttan gelir, gider bağışçıya ad soyadla değil numarayla bağlanır.

**Hesaplanan sütunlar** (dosyanın TANIMLAR sayfasındaki kurallar: sorumlu bölge, eşleşme son durumu, ulaşılan aşama, genel son durum,
numune süreleri, geçici red bitişi; ürün taşımada son durum ve grubu, bölge kodları; giderde yıl, hesap kodu, gider no) kayıt kartında
salt okunurdur. Kayıt değişince aynı satırdan hesaplanabilenler aynı kuralla güncellenir (`VK.turet`); kurallar yüklemede dosyadaki
değerlerle karşılaştırılır (`VK.kuralDenetle`).

**Excel’e yazma.** Değişen hücreler ve yeni kayıtlar kaynağın kendi sayfasına işlenir (`XLSXTablo.tabloYaz`; Excel tablosunun aralığı
uzar, öbür sayfalar baytı baytına aynı kalır). Kartı olmayan bir bağışçıyla ya da hastayla kayıt eklendiyse kartı BAĞIŞÇI / HASTA
sayfasına eklenir (`VK.kartEksik`, `VK.kartYazim`; BİLGİ İŞLEM KAYDI = YOK). Künyedeki sayılar güncellenir ve dosya “UYGULAMADA
GÜNCELLENDİ” diye işaretlenir (`VK.kunyeYazim`). Böyle bir dosya yeniden yüklenebilir: künye ve ilişkiler denetlenir; üretim günündeki
özetler (ANA SAYFA listesi, KONTROL’deki kaynak dosya sayıları, BÖLGE, BÖLGE ÖZET, olay sayısı) bilgi olarak gösterilir. **Kaynağın özet
sayfaları yeniden üretilmez:** BAĞIŞÇI ve HASTA özet sütunları, SÜREÇ OLAYLARI, BÖLGE ÖZET, AYLIK GÖSTERGE üretildiği günkü hâliyle kalır
(uygulama bu özetleri kayıtlardan kendisi hesaplar).

**Roller.** Koordinasyon Türkiye dosyasını yükler (Ana Sayfa › Veri Kaynağı); birim rolleri yalnız kendi tablosunu ve kişi kartlarını
alır; Genel Müdürlük rolünde yalnız Türkiye istatistikleri üretilir (kayıt tablosu, kişi kartı ve dosya saklanmaz). Bölge dosyası
Koordinasyon’da yüklenmez. Bölgede Birim Yöneticisi, Ayarlar › Excel aktarma › “Excel’den içe aktar” ile bölge dosyasını (ya da Türkiye
dosyasını) seçer: dosya aynı denetimden geçer, bölgenin dilimi kurulum paketindeki gibi yüklenir (yalnız eksikler eklenir, dolu alan
değişmez); başka bölgenin dosyası ve Personel rolü reddedilir. Bölge dosyasından kurulan paket, Türkiye dosyasından ayrılan dilimle
kayıt kayıt aynıdır.

**Bu sürümde değişen iki tanım.** (1) Eşleşmenin bölgesi, Türkiye istatistiklerinde, kayıt listesinin bölge süzgecinde, uyarılarda ve
bekleyen listelerinde artık **yürüten bölgedir** (devir varsa devir yapılan bölge; kaynağın SORUMLU BÖLGE tanımı). “Devir verilen”
bağışın yapıldığı bölgeye, “devir alınan” hedef bölgeye sayılır. (2) Gider tutarı: sıfır tutar hatadır; **eksi tutar** (iade, düzeltme)
artık uyarıyla kaydedilir.

Saklama (IndexedDB, paylaşılmaz): `vk` (künye, küçük sayfalar, denetim sonucu), `vk:bagisci`, `vk:hasta`, `ktf:vk` (özgün dosya),
`kt:<tablo>` (kayıt tabloları). Testler: `tests/veri-kaynagi.test.js` (18 test; `tests/vk-ornek.js` gerçek yapıda uydurma Türkiye dosyası
ve 18 bölge dosyası üretir, beklenenler orada bağımsız düz sayımla çıkar) ve `tests/veri-kaynagi-arayuz.test.js` (gerçek tarayıcı, 61 denetim).

## Türkiye’de tek sistem: veri akışı (1.0.108)

Donör Takip artık tek bölgenin uygulaması değil, **Koordinasyon ve 18 bölgenin ortak sistemidir.** Kaynak tektir: Koordinasyon’un Türkiye
tabloları. Her bölge aynı uygulamayı kendi dilimiyle kullanır; bölgede yapılan iş Türkiye verisine döner. Sunucu yoktur: akışlar dosyayla
yürür (kurumun kullandığı kanal), biçimleri ortak klasöre ve sunucuya taşınabilir (aşağıda “Taşıma katmanı”).

```
Türkiye tabloları ──(1 kurulum / 2 güncelleme paketi)──▶ BÖLGE ──(3 bildirim)──▶ Koordinasyon ──(4 mutabakat → tabloya işle)──▶ Türkiye tabloları
        │                                                                                                                              ▲
        └────────────────────────── isimsiz özet (merkez paketi) ──▶ Genel Müdürlük                                    Excel’e yaz ───┘
```

| Akış | Yön | Dosya | Nerede |
|---|---|---|---|
| 1. Kurulum | Koordinasyon → bölge | `DonorTakip_Kurulum_<KOD>_<tarih>.json` | Türkiye Geneli › Veri akışı → bölgede Ana Sayfa / Ayarlar › Excel aktarma |
| 2. Güncelleme | Koordinasyon → bölge | aynı paket, yeniden | yalnız eksik kayıt eklenir, **boş alan dolar** (eşleşme ve donör süreci) |
| 3. Bildirim | bölge → Koordinasyon | `DonorTakip_Bildirim_<KOD>_<tarih>.json` | bölgede Ayarlar › Excel aktarma / Merkez → Koordinasyon’da “Bölge bildirimi al” |
| 4. Mutabakat | Koordinasyon | (hesap; isteğe bağlı `Mutabakat_<KOD>_<tarih>.xlsx`) | `/gm/mutabakat/<KOD>`; “Türkiye tablosuna işle” |

**Yeni cihaz: “Bölgenizi seçin”** (`ilkKurulumMu`, `ilkKurulumHtml`). Verisi ve merkezi olmayan cihaz Ana Sayfa’da 18 bölgeyi gösterir;
başlık “DONÖR TAKİP · TÜRKİYE”dir, hiçbir bölge varsayılmaz. Bölge seçilince merkez ili, ilçeler, bağlı merkezler hazır gelir
(`DT.merkezVarsayilan`), Orta Anadolu’ya özgü hastane listesi ve program başlığı temizlenir (`BK.bolgeListeleri`); ilk seçenek
“Kurulum paketini yükle” olur. Kurulum paketi bölge seçilmeden de yüklenebilir (bölgeyi paket ayarlar). Verisi olan eski kurulumlar
(Orta Anadolu) bu ekranı görmez.

**Güncelleme: var olan donör sürecinde boş alanlar dolar** (`donorDolacak`). 1.0.107’de var olan sürece dokunulmuyordu; Türkiye
tablosuna sonradan yazılan sağlık kontrolü ve toplama tarihi, yöntem, toplama merkezi, nakil merkezi bölgeye ulaşmıyordu. Artık cihazda
boş, pakette dolu olan bu alanlar dolar; dolu alan değişmez. G-CSF başlangıcı doldurulmaz (boşsa aşı takvimini uygulama toplama
tarihinden kurar). Sürecin durduğu bilgisi (iptal, red, vazgeçme, erteleme) yalnız cihazdaki Açıklama boşsa yazılır. Onay ekranı kaç
süreçte hangi alanların dolacağını ve kaç sürecin Türkiye tablosunda durmuş göründüğünü söyler.

**Bölge bildirimi** (`BK.bildirim`, `BK.bildirimDogrula`, `BK.bildirimDurum`; arayüz `bildirimAc`, `bildirimAl`):

- Kurulum paketinin ters yöndeki eşidir, aynı biçimdedir; türü (`BK.BILDIRIM`) ve bütünlük şeması (`BK.BILDIRIM_SEMA`) ayrıdır: biri
  öbürünün yerine yüklenemez, eski sürüm yedek sanmaz. Bölge cihazında bildirim, Koordinasyon’da kurulum paketi reddedilir.
- İçerik: eşleşme kayıtları, donör süreçleri, harcamalar, listeler, merkez ayarı ve `islem` altında günlük işleyiş (görev ve taşıma
  kayıtları, ek işler, ajanda, plan notları, gün içi takip, son izlem, yemek kartı). **Girmeyenler:** Personel Mesai, ayarlar (rol
  kilidi, hatırlatma, Power BI, Excel şablonu), içe aktarma kaydı, yedekler, Değişiklik Kaydı; eşleşme kaydındaki kişi bilgileri (`r.kb`: T.C. Kimlik No, telefon, adres, ilişkili kişi…).
- **Kullanıcı başlatır**, kendiliğinden gönderim yoktur. Önce ne içerdiği gösterilir; cihazdaki veri değişmez (yalnız “son bildirim”
  zamanı ve Değişiklik Kaydı yazılır). Ad soyad içerir: yalnız Koordinasyon’a gider.
- Koordinasyon’da doğrulanır, özeti gösterilir, onayla saklanır (IndexedDB `bb:<KOD>`, dizin `bbx`); Türkiye tablolarına dokunmaz.
  Daha eski tarihli bildirim alınırken uyarılır. “Bu bölgenin bildirimini cihazdan sil” mutabakat sayfasındadır.

**Mutabakat** (`BK.mutabakat`, `BK.mutabakatOzet`, `BK.mutabakatTablo`; sayfa `scrMutabakat`). Türkiye verisinin bölge dilimi (bölge
biçimine çevrilmiş) bildirimle kayıt kayıt karşılaştırılır; hiçbir şey değişmez. Sınıflar:

| Sınıf | Anlamı | Fark sayısına girer |
|---|---|---|
| Çelişki | iki tarafta da yazılı ve farklı | evet |
| Bölgede bilgi var | bölgede dolu, Türkiye’de boş (tabloya işlenecek) | evet |
| Yalnız bölgede | Türkiye tablosunda olmayan kayıt | evet |
| Yalnız Türkiye’de | bölgede olmayan kayıt (güncel paketle gelir) | evet |
| Gün farkı | aynı işlemin tarihi en çok 7 gün farklı (`MUT_GUN`) | hayır |
| Türkiye’de var | Türkiye’de dolu, bölgede boş (güncel paketle gider) | hayır |

Karşılaştırma kuralları: bağlı alan, bağlı olduğu alan çelişiyorsa ayrıca sayılmaz (numune ve DTL tarihi ← numune durumu, neden ← sonuç,
devir tarihi ← devir); devir durumu çelişen kayıtta yalnız devir, talep tarihi ve hasta kodu karşılaştırılır; bölgenin devrettiği kayıtta
numune ve sonuç karşılaştırılmaz (devralan bölgededir); devir olmayan kayıtta devir tarihi aranmaz; “Neden” serbest yazıdır, yalnız var
mı diye bakılır; hasta kodu yazılış farkı gözetmeden karşılaştırılır. Kurallar gerçek tablolardaki örüntülerden çıktı: numune
tarihlerinin çoğu iki tabloda bir iki gün farklıdır (bölge alındığı günü, Türkiye tablosu işlendiği günü yazar).

**Bölgede yapılan iş Türkiye tablosuna döner** (`BK.islePlan`, `BK.isle`, `BK.turkiyeSatir`):

- “Bölgede bilgi var” sınıfı **Türkiye eşleşme tablosuna işlenir**: yalnız boş hücre dolar. Tek ayrıcalık sonuç sütunundaki “DTL Teslim
  Edildi” adım yazısıdır; bölgedeki sonuç onun yerine yazılır. Numune durumu ve sonuç yalnız sütunda zaten kullanılan bir değerse
  yazılır (tabloya yeni kategori girmez); hasta kodu yalnız kod biçimindeyse; sonuç boş kalacaksa neden, devir olmayan satıra devir
  tarihi yazılmaz; tablo denetimi (`KT.denetle`) hata ya da uyarı veren kayıt atlanır. Önce ne yazılacağı gösterilir.
- Yazım `KT.kaydet` iledir: değişiklik tabloda “Excel’e yazılmadı” olarak izlenir, kayıt kayıt ya da topluca geri alınır, Türkiye
  dosyası Koordinasyon “Excel’e yaz” deyince değişir. Çelişkiler ve gün farkları kendiliğinden işlenmez.
- “Yalnız bölgede” kayıt için **“Türkiye tablosuna ekle”**: yeni kayıt formu bölgenin kaydıyla, tablonun yazılışıyla dolu açılır
  (`/kt/es/kayit/yeni/mut`); kayıt Koordinasyon formu kaydedince eklenir.
- “Mutabakat listesini Excel’e ver”: çelişkiler bölgeyle bu listeyle konuşulur (ad soyad içerir).
- Donör süreçleri ve harcamalarda farklar listelenir, kayda dokununca Türkiye kaydı açılır; tabloya toplu işleme bu sürümde yalnız
  eşleşme tablosundadır.

**Bölgeye gir** (`bkGir`; 1.0.107’nin “Uygulamasını aç”ı). Koordinasyon bölgenin uygulamasını bu cihazda açar; kalıcı veriye dokunulmaz
(önizleme profili aşağıda). Kaynak: bölgenin bildirimi varsa o (bölgenin kendi güncel hali, günlük işleyişiyle), yoksa Türkiye
tabloları. Haritanın altındaki listede her bölgenin yanında “Gir”, Veri akışı listesinde ve bölge sayfasında “Bölgeye gir”; bandda
“Bölge değiştir” (18 bölge) ve “Koordinasyon’a dön”. **Birim rolleri** (Eşleşme / Mihmandarlık / Mali İşler) bölgeye yalnız kendi
Türkiye tablosuyla girer; bildirim bölgenin bütün bölümlerini taşıdığı için bildirimle giriş Koordinasyon Birimi rolündedir.
Mutabakatta da her rol yalnız kendi tablosunu görür.

**Taşıma katmanı.** Paket ve bildirim aynı biçimde üç yoldan taşınabilir: (1) dosya, bugün; (2) kurumun vereceği ortak klasör,
bilgisayar programı kendiliğinden okur / yazar (adlı veri klasöre yazılacağı için **açıkça açılan bir ayar olmalıdır**; bu sürümde
yoktur); (3) kurumun sunucusu, Bilgi Teknolojileri kurduğunda canlı. Veri biçimi ve kurallar (eksik ekle, boş doldur, mutabakat) üç
yolda da aynıdır; değişen yalnız dosyanın nasıl gittiğidir.

**Doğrulama.** Gerçek tablolarla yalnız sayı denetimi yapıldı (depoya girmez): Türkiye eşleşme tablosundan kurulup değişmeden bildirilen
18 bölgenin hepsinde fark 0’dır; bir bölgenin kendi eşleşme tablosuyla mutabakatta kurallar çelişki sayısını yaklaşık beşte bire
indirdi (tarih farkları ayrı sınıfa geçti), “bölgede bilgi var” kayıtlarının tamamı tabloya işlenip geri alınabildi. **Mihmandarlık ve
Mali İşler tarafı (donör süreci ve harcama mutabakatı, donör alanlarının dolması) yalnız uydurma tablolarla sınandı.**

## Bölge kurulumu: tek model, 18 bölge (1.0.107)

Strateji: **bir bölgenin işleyişi (Orta Anadolu BKM) bütün bölgelerin ve Koordinasyon’un modelidir.** 18 bölge aynı bölümlerle çalışır
(Eşleşme, Mihmandarlık, Mali İşler, Donör Kayıt ve Arşiv, Dashboard); bölgelerin verisi Koordinasyon’un Türkiye tablolarında zaten
vardır. Bu sürüm o veriyi her bölge için bölge uygulamasının biçimine çevirir; bölge uygulamayı kurup paketini yükleyince hazırdır.
Sunucu yine yoktur: paket bir dosyadır, kurumun kullandığı kanaldan gönderilir.

**Çevirici** (`js/bolge-kur.js`, `BK`; saf işlevler, arayüz `app.js`’te):

| Türkiye tablosu (Koordinasyon) | Bölgede |
|---|---|
| Eşleşme tablosu (ANA TABLO) | bölgenin eşleşme kayıtları. Devir bölgenin gözünden yazılır: başka bölgeden gelen “Devreden GVM”, başka bölgeye verilen “Devir Yapılan GVM” (numune durumu “Devir”; sonucu izleyen bölgenindir, Türkiye’deki sonuç kayıtta bilgi olarak durur) |
| Mihmandarlık – Ürün Taşıma (URUN_TASIMA) | donör süreç kayıtları (Donör Kayıt): sağlık kontrolü, G-CSF, toplama, nakil merkezi, taşıyan. İptal / red / erteleme / vazgeçme Açıklama’ya bölgedeki sözcüklerle yazılır; durma sözcüğü geçen serbest not Açıklama’ya alınmaz (süreci yanlışlıkla durmuş göstermesin), “Türkiye tablosundaki not” olarak gösterilir |
| LİSTE sayfası (personel ve bölgesi) | bölgenin personel listesi, öbür bölgelerin personeli “diğer bölge personeli” |
| Mali İşler Takip (GİDER; kişi = bağışçı) | harcama satırları (tür, kategori, kalem), ad soyaddan ve en yakın süreç tarihinden donörüne bağlı |
| Bağlı KBM / BKM, toplama merkezleri | merkez ayarı (bağlı merkezler, bölgenin kendi yazımıyla: “Ankara BKM” → “Ankara KBM”), hastane listesi, nakil merkezi → şehir |

Bölge tablosunda sütunu olmayan Türkiye bilgileri (red durumu, doğum yılı, il, öğrenim, meslek, donasyon, talep çeşidi, vasıta…)
kayıtta `tr` altında durur; eşleşme kaydında ve donör sayfasında “Türkiye tablosundan” başlığıyla salt okunur gösterilir.
18 bölgenin hazır merkez bilgisi (merkez ili, ilçeler, bağlı merkezler) `DT.MERKEZ_ILCE` ve `DT.MERKEZ_KBM`’dedir (logic.js); bağlı merkez
listeleri Türkiye tablosundaki GVM → bağlı merkez eşlemesinden çıkarılmıştır, bölge `Ayarlar › Merkez`’den düzeltir.

**Koordinasyon: Türkiye Geneli › Veri akışı** (`/gm/kurulum`; 1.0.107’de adı “Bölge kurulumu”ydu; bölge sayfasında da aynı kart):

- Hangi Türkiye tablolarının alındığı ve 18 bölgenin sayıları (eşleşme, gelen / verilen devir, donör süreci, harcama, personel; `BK.sayim`).
- **Paketi kaydet / Paylaş:** `DonorTakip_Kurulum_<KOD>_<tarih>.json` (`BK.kur` → `BK.metin`). Bilgisayarda **“18 bölgenin paketini
  klasöre kaydet”**: `Belgeler\Donör Takip\Bölge kurulum paketleri\<gün>` (köprü `kurulumPaketYaz`: geçici dosya, fsync, geri okuma;
  yalnız bu adlardaki dosyalar, klasör dışına çıkılamaz). Paketin kaydedildiği ve paylaşıldığı Değişiklik Kaydı’na yazılır.
- **Bölgeye gir** (1.0.107’de “Uygulamasını aç”): Koordinasyon bölgenin uygulamasını aynı veriyle bu cihazda açar; bölge ne görecekse onu görür.
  Önizleme oturumluktur ve **cihazın kalıcı verisine dokunmaz**: `app.js` içindeki bütün `localStorage` çağrıları oturum kopyasına gider
  (dosyanın başındaki `ONIZ`), IndexedDB anahtarlarının hepsi `oniz/` ön eki alır, hatırlatma / bildirim / otomatik yedek / Power BI /
  merkez paketi yazımı kapalıdır. Her sayfanın üstünde “KOORDİNASYON GÖRÜNÜMÜ · bölge · kaynak · Değişiklikler saklanmaz” bandı, “Bölge değiştir” ve “Koordinasyon’a dön” durur;
  çıkınca oturum kopyası ve `oniz/` silinir (yarıda kapanan önizlemenin artığı sonraki açılışta temizlenir).
- Birim rolleri (Koordinasyon · Eşleşme / Mihmandarlık / Mali İşler) yalnız kendi tablosundan paket üretir.

**Kurulum paketi:**

- İçerik: bölge, merkez ayarı, listeler, eşleşme kayıtları, donör süreçleri, harcamalar, özet ve kaynak tabloların adı / zamanı.
  Yalnız o bölgenin (ve o bölgeye devredilenlerin) kayıtları; Türkiye dosyalarında varsa bağışçının T.C. Kimlik No’su ve doğum tarihi (`r.kb`). Paket ad soyad, hasta
  kodu, not ve T.C. Kimlik No içerir: yalnız kendi bölgesine gönderilir. Bölgelerin gönderdiği isimsiz **merkez paketi** (`DT_Merkez_<KOD>.json`) bundan ayrıdır.
- **Hasta kodu yalnız kod biçimindeyse gider** (`BK.hastaKod`): “Hasta Kodu” sütununa kod yerine ad soyad yazılmış eski kayıtlar
  (rakam içermeyen yazı) ve T.C. Kimlik No’ya benzeyen değerler pakete alınmaz; kayıt bölgeye hasta kodu boş gider. Bağışçı–hasta
  gizliliğinin gereğidir; sayısı Veri akışı sayfasında yazar.
- **Bütünlük:** her kümenin kayıt sayısı ve SHA-256’sı (`_butunluk`, yedekle aynı hesap, şema adı ayrı: `BK.SEMA`). Yolda değişen ya da
  özeti olmayan paket yüklenmez. Şema adı ayrı olduğu için paketi “Yedekten yükle” ile seçen **eski sürüm (1.0.102–1.0.106) dosyayı yedek
  sanıp verinin yerine koymaz**, “özet tanınmadı” diye reddeder; 1.0.107 hangi düğmeden seçilirse seçilsin kurulum akışını açar.

**Bölge cihazı: Kurulum paketini yükle** (Ana Sayfa’daki ilk kurulum kartı, `Ayarlar › Excel aktarma`, `Ayarlar › Merkez`):

1. Paket doğrulanır (`BK.dogrula`); başka bölgenin paketi, Personel görünümü ve Koordinasyon rolü reddedilir.
2. Etkisi gösterilir (`BK.plan`, hiçbir şeyi değiştirmez): eşleşme, donör süreci ve harcama için **pakette / eklenecek / cihazda var**;
   dolacak boş alanlar (alan alan), listelere eklenecekler.
3. Onaylanınca geri dönüş noktası alınır ve paket uygulanır (`BK.uygula`): **yalnız eksik kayıtlar eklenir; cihazdaki kayıt silinmez,
   dolu alan değişmez.** Aynı paket ikinci kez yüklenirse hiçbir şey eklenmez; bölgenin kendi değişiklikleri yerinde kalır. Güncel paket
   yalnız sonradan gelen kayıtları ekler. Yükleme Değişiklik Kaydı’na yazılır (dosya adı, sayılar, bütünlük).

Var olan kayıtla eşleştirme kuralları (`esEsle`, `esDolacak`, `donorEsle`):

- Eşleşme: aynı kayıt = aynı Unit No (ilk 12 hane; yoksa ad soyad) + aynı talep tarihi. Kalanlarda **Unit No aynı ve talep tarihi en
  çok 31 gün farklıysa** aynı kayıt sayılır (iki tabloda tarih birkaç gün farklı yazılabiliyor); en yakın tarihli çift, her kayıt en
  çok bir kez. Böylece aynı eşleşme ikinci kez eklenmez; tarih bölgedeki gibi kalır.
- **Bağlı alanlar tutarlıysa dolar:** numune tarihi, süreç adımı ve DTL teslim tarihi yalnız bölgedeki numune durumu paketle aynıysa;
  neden yalnız sonuç aynıysa; devir tarihi yalnız devir durumu aynıysa doldurulur. Devir durumu bölgenin kendi bilgisidir, paketle
  değişmez. Numune durumu, sonuç ya da devri farklı yazılmış kayıtların sayısı onay ekranında söylenir; bölgedeki bilgi korunur.
- Donör süreci: donör no + hasta kodu › ad soyad + hasta kodu › (hasta kodu birinde yoksa) donör no + aynı sağlık kontrolü / toplama tarihi.
  Var olan süreçte yalnız boş alanlar dolar (1.0.108; yukarıda). Harcama: aynı ad soyad + tarih + tutar + tür cihazda varsa eklenmez.
- Başka bölgeden devirle gelen kayıtlarda bağlı merkezi bölge seçer (Türkiye tablosunda bu bilgi yoktur): Eşleşme › Veri Kontrolü’nde listelenir.

**Türkiye tablosu bölge tablosunun yerine geçmez:** bölge, eşleşme içe aktarmasından Türkiye eşleşme tablosunu seçerse
(`BK.turkiyeTablosuMu`: hiçbir bölgenin payı yarıyı bulmuyorsa) dosyanın tamamı alınmaz; yalnız o bölgenin kayıtları ayrılır ve kurulum
paketiyle aynı yoldan, eksikler eklenerek alınır. Önceki sürümlerde bu dosya 18 bölgenin kayıtlarını bölge tablosunun yerine koyardı.

**Koordinasyon da aynı modelde: Donör Kayıt ve Arşiv** (`/kt/arsiv`, Ana Sayfa’nın bölümü; bilgisayarda sol menüde):

- Ana sayfa: EŞLEŞME · MİHMANDARLIK · MALİ İŞLER · DONÖR KAYIT VE ARŞİV · DASHBOARD (Personel Mesai Koordinasyon’da yoktur).
- Bölüm rolün gördüğü tabloya göre dolar: Eşleşme → **Donör Kartları**, **Hasta Kartları** · Mihmandarlık → Donör Kayıt, Arşiv ·
  Mali İşler → Bağışçı Giderleri. Kart düğmeleri Eşleşme bölümünden kalktı: kartlar tek yerdedir (eski yollar aynı sayfaları açar).
- **Donör Kartı tek sayfada:** eşleşmeler, **mihmandarlık süreçleri** (iş emirleri) ve **bağışçı giderleri** (`BK.kisiDizin`,
  `BK.bagisciBag`). İş emri bağışçıya barkoddan bağlanır (T00 barkodun ilk 12 hanesi = Unit No’nun ilk 12 hanesi; barkodu yazılmamış iş
  emrinde ad soyad + hasta kodu). Gider tablosunda numara yoktur: **gider yalnız mihmandarlık süreci bulunan bağışçıya**, sürecinin
  izlendiği bölgede aynı ad soyadla yazılmış satırlardan bağlanır; süreci olmayan bağışçıya ad benzerliğiyle gider bağlanmaz.
- **Hasta Kartı:** eşleşmelerin yanında hastanın mihmandarlık süreçleri (hasta kodundan). Rolün görmediği tablonun bilgisi kartta yer almaz.

Testler: `tests/bolge-kur.test.js` (20 test: sayım, devir çevirisi, donör ve harcama çevirisi, paket bütünlüğü, yeni ve verili bölgeye
yükleme, hasta kodu kuralı, yakın tarihli eşleştirme ve bağlı alanlar, Türkiye tablosu ayrımı, 18 paket, Koordinasyon kartları; 1.0.108:
bildirim, 18 bölgede farksız mutabakat, fark sınıfları ve kuralları, tabloya işleme ve geri alma, tabloya ekleme, donör alanlarının
dolması) ve `tests/bolge-kurulum.test.js` (gerçek tarayıcı; Koordinasyon görünümü boyunca `localStorage` ve IndexedDB’nin bir bayt
değişmediği, köprülerin çağrılmadığı, çıkınca iz kalmadığı; 1.0.108: ilk kurulum, bildirim, mutabakat, işleme, bölge değiştirme, birim
rolleri dahil; `DT_HIZLI=1` yalnız A ve F bölümlerini çalıştırır). İkisi de kalite kapısındadır; uydurma tablolar `tests/tr-ornek.js`’tedir.
Bilgisayar öz-testi kurulum paketini gerçek diske yazıp geri okur. Gerçek tablolarla yalnız sayı denetimi yapıldı (depoya girmez):
Türkiye eşleşme tablosundan 18 paket kurulur, bölgelerin kendi kayıtlarının toplamı tablo satır sayısına eşittir. **Mihmandarlık ve
Mali İşler çevirisi yalnız uydurma tablolarla sınandı**; gerçek tablolarla ilk denetim Koordinasyon’da “Bölgeye gir” ile yapılmalıdır.

## Türkiye Geneli · Genel Müdürlük Excel dosyalarından (Aralık 2026)

Bölge uygulaması bir bölgenin Excel dosyasından kuruldu; Türkiye Geneli de Genel Müdürlüğün üç Excel dosyasından kurulur
(`js/gm.js`, sayfalar `#/gm`):

| Dosya | Tanındığı sayfa | Ne alınır |
| --- | --- | --- |
| Eşleşme tablosu | `ANA TABLO` | talep, numune, DTL teslimi, durum, nedenler, devir (bölge: bağışta bulunulan KHBM) |
| Mihmandarlık – Ürün Taşıma | `URUN_TASIMA` | sağlık kontrolü, değerlendirme, G-CSF, toplama, taşıma, teslim |
| Mali İşler Takip | `GİDER` (+ `Gelir-Gider Raporu`, `Aylık Rapor`, `Aylık Tıbbi Sarf`) | giderler, bütçe, tüp hedefi, aylık sayılar |

- **Alma:** `Türkiye Geneli › Veri › Excel dosyası al` (telefon ve bilgisayar; üçü birlikte seçilebilir). Sütunlar başlık adından
  bulunur, sıra değişse de okunur. Büyük sayfa akışla okunur (`XLSXIO.eachRowStream`): 40 bin satırlık eşleşme tablosu
  (açılmış hâli ~80 MB) 50 MB bellekle alınır.
- **Kişisel veri:** bağışçı adı soyadı, hasta kodu, notlar ve serbest metinler **depoya alınmaz**; kurye ve gider bağışçısı adları
  sıra numarasına çevrilir. Kalan tek kimlik bağışçı barkodudur (bekleyen kaydı Excel'de bulmak için). Depo bu cihazda
  IndexedDB'dedir (anahtar `gm`); `DT_Turkiye_Verisi.json` olarak başka cihaza aktarılır.
- **Sayfalar:** yönetici özeti (göstergeler, önceki dönemle fark, süreç hunisi, bütçe), bölgeler (ölçüte göre sıralama, bölge
  karnesi, bölge ayrıntısı), eşleşme, mihmandarlık, mali işler (aylık birim maliyetler), uyarılar, veri (Excel'in kendi
  toplamlarıyla mutabakat) ve yönetici raporu (PDF, `GM.rapor`).
- **Tanımlar:** dönem göstergelerinde talep talep tarihine, numune alımı ve DTL teslimi kendi tarihine göre sayılır; oranlar
  dönemde talebi gelen kayıtların bugünkü durumudur. Toplanan ürün `TOPLAMA DURUMU = TOPLANDI`, ayı ürün taşıma tarihidir.
  Birim maliyetler Genel Müdürlüğün Aylık Rapor hesabıdır (gider ÷ sayı; ay, giderdeki `AY` sütunu).
- **Testler:** `node tests/gm.test.js` (uydurma dosyalar: `tests/gm-ornek.js`). Depoya **gerçek Genel Müdürlük dosyası, ondan
  alınmış veri ya da ekran görüntüsü konmaz.**
- Bölge paketleriyle çalışan ekranlar (`#/turkiye`, yukarıda) ayrıca durur.

### Koordinasyon Eşleşme: Donör Kartı ve Hasta Kartı (1.0.106)

Bölgedeki Donör Kartı ve Hasta Kartı gibi: bir bağışçının ya da hastanın her şeyi tek sayfada (`js/koor-es.js`: `KE.bagisci`,
`KE.bagisciBilgi`, `KE.hasta`, `KE.kartListe`).

- **Ad soyad her yerde:** tabloda ad soyad varsa (2026 tablosu) listelerin başlığı ad soyaddır, Unit No alt satırdadır (Tüm kayıtlar,
  Bekleyenler, Devam etmeyenler, Sorgula, Donör ve Hasta Kartları). Sorgu ve aramalar ad soyadla da yapılır.
- 1.0.107’den beri kartlar **Donör Kayıt ve Arşiv** bölümündedir (`/kt/arsiv/…`) ve mihmandarlık süreçleriyle bağışçı giderlerini de gösterir
  (yukarıda “Bölge kurulumu”); aşağıdaki eski yollar aynı sayfaları açar.
- **Donör Kartları** (`/kt/es/donorler`): her bağışçı bir kez (Unit No’dan). Süzgeçler: bekleyen var, birden çok eşleşme, nakil, devam
  etmeyen; arama ad soyad, Unit No ve hasta kodunda. **Donör Kartı** (`/kt/es/bagisci/<kayıt>`): kimlik ve Bilgi İşlem bilgileri (doğum
  tarihi ve yeri, nüfus ili, öğrenim, meslek, toplam donasyon, son kan bağışı, T.C. Kimlik No), hasta kodları (Hasta Kartı bağlantısı),
  bütün eşleşmeler (süreç izleği, hasta, bölge ve devir, KBM, sonuç, red ve süresi, neden, not, Excel satırı; “Düzenle” ve “Hasta kartı”),
  izin yazıları, durum metni.
- **Hasta Kartları** (`/kt/es/hastalar`): her hasta bir kez (hasta kodundan; büyük/küçük harf, boşluk ve tire fark etmez). **Hasta Kartı**
  (`/kt/es/hasta/<anahtar>`): bağışçıları (başka hastaları da), hasta bilgileri, bütün eşleşmeleri.
- Kayıtlar listesinde kayda dokununca Donör Kartı açılır; kayıt düzenleme kartın içindeki “Düzenle” ile.
- Kopyalanan / paylaşılan durum metnine ve bölgeye gönderilen metinlere ad soyad ve hasta kodu girmez.

### Koordinasyon Eşleşme: 2026 TÜRKİYE EŞLEŞME TABLOSU (1.0.105)

Koordinasyon Eşleşme, Genel Müdürlük dosyasının yanında birimin kendi 2026 tablosunu da alır (ANA TABLO sayfası; başlık 6. satırda).
Aynı alanın iki dosyadaki adları sırayla denenir:

| Alan | Genel Müdürlük dosyası | 2026 Türkiye eşleşme tablosu |
|---|---|---|
| Bölge | Bağışta Bulunulan KHBM | Bağışta Bulunulan GVM |
| Sonuç | Durum Nedenleri | Durum |
| Numune alım tarihi | Konfirmasyon Numunesi Alım Tarihi | Konfirmasyon Numunesi Alındı / Alınmadı Tarihi |
| DTL teslimi | Konfirmasyon Numunesi Teslim Tarihi | DTL Teslim Tarihi |
| Neden | Vazgeçme / Sistem İnaktivasyon Nedeni | Vazgeçme / İnaktivasyon Nedenleri |
| Red | Vazgeçme / Sistem İnaktivasyon Durumu | Red Durumu |
| Numune bekleniyor | Bekliyor | Beklemede |

- Tablo, başlık satırındaki ilk uzun boşlukta biter: sağdaki açılır liste kaynakları ve sayaçlar kayıt sütunu sayılmaz.
- **T.C. Kimlik No (Bilgi İşlem)** okunur, kartta ve aramada kullanılır; uygulama o sütuna yazmaz. Ad soyad ve Bilgi İşlem sütunları yalnız bu
  cihazdaki kayıt kartında görünür; Türkiye istatistiklerine ve paylaşılan özete girmez.
- Kayıt kartı dosyanın kendi bölümleriyle açılır: Bağışçı, Devir, Hasta ve talep, Konfirmasyon numunesi, Durum, Türkiye ek bilgileri,
  Bilgi İşlem bağışçı kayıtları, Excel’in hesapladıkları.
- Uygulamanın hesapladığı sayılar dosyanın kendi Dashboard’uyla aynıdır (bu yıl eşleşme, devir, ortalama numune süresi, bekleyen).
- Test: `node tests/koor-es-2026.test.js` (uydurma tablo).

### Koordinasyon rolleri ve 18 bölgenin haritası (1.0.87, 1.0.88)

- **Koordinasyon kayıt tabloları (1.0.90):** Koordinasyon rollerinde bölüm, birimin kendi Türkiye tablosudur
  (`/kt/es` ANA TABLO · `/kt/mih` URUN_TASIMA · `/kt/mali` GİDER). `js/koor-tablo.js` (`KT`) sayfanın bütün sütunlarını dosyadaki
  adlarıyla okur (sütun sütun, sözlük kodlu; 42 bin satırlık eşleşme tablosu ~7 MB saklanır): kayıt listesi, arama, bölge / yıl /
  durum süzgeci, kayıt kartı, yeni kayıt, takip listeleri. Değişiklikler `XLSXTablo.tabloYaz` ile **özgün dosyaya** geri yazılır:
  yalnız değişen hücreler ve yeni kayıtlar işlenir; öbür sayfalar, formüller, biçimler ve değişmeyen zip parçaları aynen kalır;
  formül hücresinin üstüne yazılmaz; yeni kayıt varsa hazır şablon satırına, yoksa son veri satırının biçimi ve formülleriyle yeni
  satıra yazılır; tablo (ListObject), süzgeç, koşullu biçim ve doğrulama aralıkları uzatılır; `fullCalcOnLoad` ile Excel yeniden
  hesaplar. Türkiye istatistikleri (GM) her değişiklikte tablodan yeniden üretilir (`KT.gmVeri`: tablo GM okuyucusuna çalışma
  kitabı gibi verilir; doğrudan okumayla birebir aynı sonuç test edilir).
  **Gizlilik:** kayıt tablosu ad soyad, hasta kodu ve not içerir; yalnız cihazda durur (IndexedDB `kt:`, `ktd:`, `ktf:`), Türkiye
  verisine (`gm`), paylaşılan özete ve bölge paketlerine girmez. Bölge biçimindeki bölümler (donör kayıt, planlama, bölge eşleşme
  tablosu, donör harcaması, mesai) Koordinasyon rollerinde kapalıdır. Testler: `node tests/koor-tablo.test.js`.
- **Koordinasyon Mihmandarlık: iş emri, donör kartı, haftalık plan (1.0.91):** Mihmandarlık'ın kendi çalışma kitabı da alınır
  (kayıtlar `ANA SAYFA`'da, başlık 2. satırda). Tekrarlanan başlıklar (“İPTAL/ERTELEME/VAZGEÇME”, “ERTELEME/İPTAL”) ait oldukları adımın
  adıyla ayrılır (`mihBaslik`); **kimlik numarası sütunu tabloya okunmaz, gösterilmez, yazılmaz** (dosyada olduğu gibi kalır).
  Kimi satırda formül, kimi satırda elle değer taşıyan sütun (geçerli SK tarihi) düzenlenebilir: elle tarih yazılırsa o kayıtta
  formülün yerine geçer; paylaşılan formülün ustası giderse bağlı hücrelere formül açık yazılır. Son kayıttan sonraki hazır satırların
  varsayılan değerleri yeni iş emri formuna gelir ve kayıt o satıra yazılır. Bu sayfadan beslenen pivot önbellekleri dosya açılınca
  yenilenir (`refreshOnLoad`). Ekranlar: Donör Kayıt (süreci süren iş emirleri), Arşiv, donör kartı (süreç adımları, adım adım
  düzenleme: red / erteleme / iptal), Takip (hafta görünümü, aylık takvim, bekleyen işler).
- **Koordinasyon Mihmandarlık · Planlama = personel ataması (1.0.93), haftalık planlayıcı görünümü (1.0.94):** planlayıcı bölgedeki
  Haftalık Plan (defter) görünümündedir: her gün bir sayfa; kök hücre toplama, kemik iliği toplama, sağlık kontrolü ve ürün taşıma
  satırları, sağda ürün taşıma personeli düğmesi (toplama ve sağlık kontrolünde izleyen bölge), altta hafta özeti (`ktDefterHtml`).
  haftanın ürün taşımaları listelenir (taşıma tarihi girilmemiş
  iş emirleri toplama gününde); taşımaya dokununca taşıma tarihi, 1. kurye, 2. kurye ve vasıta seçilir (`KT.mihAta`; plan işareti
  ve 1. kuryenin bölgesi birlikte işlenir). Personel listesi **bütün bölgelerin personelidir**: çalışma kitabının `LİSTE` sayfasındaki
  personel–bölge sütunlarından okunur (`mihPersonelOku`; başlıksız sayfada, yanındaki sütunu bölge adlarıyla dolu olan sütun), tabloda
  adı geçen kuryelerle birleştirilir. Seçim listesi bölgeye göre gruplanır, kişinin o haftaki görev sayısı ve aynı gün çakışması
  gösterilir; Personel görünümü bütün personeli haftalık görevleriyle listeler. Önceki “Planlama” (hafta ve takvim) “Takip” oldu.

- **Koordinasyon Eşleşme çalışma masası (1.0.97, 1.0.98):** Eşleşme bölümü (`/kt/es`) birimin dört işini düğmelerle açar
  (`keMasaHtml`). Masa Eşleşme bölümünün ilk sayfasıdır; 1.0.98'den beri Ana Sayfa'da durmaz (Ana Sayfa'daki Eşleşme düğmesi ve alttaki
  Eşleşme sekmesi masayı açar). İş mantığı `js/koor-es.js` (`KE`), ekranlar `app.js` (`scrKe…`), görünüm `css/app.css` (`ke…`). Tablo
  yalnız okunur; kayıt düzenleme kayıt kartındadır (`/kt/es/kayit/…`), kayıt listesi `/kt/es/kayitlar`a taşındı, eski `/kt/es/takip`
  Bekleyenler'i açar.
  - **Sonuç beklemek izlenmez (1.0.98):** “sonuç bekleyen” listesi, rozeti ve adımı yoktur. Numunesi DTL'ye teslim edilmiş, sonucu
    girilmemiş kayıt (Durum Nedenleri boş ya da “DTL Teslim Edildi”) `dtl` aşamasındadır: “DTL teslim edildi” diye görünür, bekleyen
    sayılmaz. Numunesi alınmayan, durumu yazılmamış kayıt `alinmadi` aşamasındadır: bekleyenlerde görünmez, süreç izleğinde DTL teslim
    adımı taşımaz. **Kayıtlarda son durum yok:** kayıt listesinde ve kayıt kartında durum rozeti yalnız Durum Nedenleri yazılmışsa
    görünür (`ktDurumPill`); Excel'in “Son Durum” sütunu kayıt kartında gösterilmez (sütun dosyada durur, Excel hesaplamayı sürdürür).
    Süzgeçler ve Türkiye istatistikleri değişmedi.
  - **Bağışçı Sorgula** (`/kt/es/sorgu`, `KE.ara`): Unit No'nun bir parçası ya da hasta kodu (en az 3 karakter; boşluk, tire ayırmaz).
    Bağışçının bütün eşleşmeleri tek kartta (`KE.bagisci`), her eşleşme süreç izleğiyle: Talep → Numune → DTL teslim; sonuç girilmişse
    Sonuç (`KE.kayit`; adım durumu `tamam`, `simdi`, `bekle`, `yok`, `atla`, `dur`). Bekleyen adımda bekleme günü yazar. “Durumu
    kopyala” soran kişiye gönderilecek metni üretir (`KE.durumMetni`); metne hasta kodu ve not girmez.
  - **Bekleyenler** (`/kt/es/bekleyen`, `KE.bekleyen`): numune bekleyen, DTL teslimi bekleyen, numune durumu girilmemiş; en uzun
    bekleyen üstte, bölge ve bekleme süresi (30 / 60 / 90 gün) süzgeci. Devredilen kayıt devir yapılan bölgede izlenir (`KE.bolge`).
    Bölge seçilince “Bölgeye hatırlatma metni” (`KE.bekleyenMetin`) o bölgenin bekleyenlerini e-postaya hazır listeler.
  - **Devam Etmeyenler** (`/kt/es/devam`, `KE.devam`): vazgeçme ve sistem inaktivasyonu; tür, kalıcı / geçici red, neden, bölge, yıl
    süzgeçleri ve arama. İlk açılışta içinde bulunulan yıl seçilidir.
  - **İzin Yazıları** (`/kt/es/izin`, `KE.izin…`): Sağlık Bakanlığından e-postayla gelen yazı kaydedilir (Unit No, bölge, geliş tarihi;
    isteğe bağlı yazı tarihi, sayısı, not), “Gönderilecek” listesinde bekler, bölgeye iletilince “Bölgeye gönderildi” ile işaretlenir.
    Unit No yazılınca bölge tablodan önerilir. Kayıt yalnız bu cihazdadır (IndexedDB `koor/keizin`); Türkiye istatistiklerine, Power BI
    dosyasına ve merkez paketine girmez. Birim içinde paylaşım ve yedek: Excel'e aktar / Excel'den al (`KE.izinXlsx`, `KE.izinOku`,
    `KE.izinKarsilastir`): yeni yazılar eklenir, boş gönderim tarihi işlenir, bu cihazdaki bilgi silinmez ve ezilmez; onay ekranından
    sonra alınır. TC Kimlik numarasına benzeyen değer (Unit No, not, yazı sayısı) kaydedilmez ve Excel'den alınmaz; ad soyad alanı yoktur.
  - Testler: `node tests/koor-es.test.js` (uydurma tablo; kalite kapısında).

- **Koordinasyon Mihmandarlık ve Mali İşler çalışma masaları (1.0.99):** iki bölüm de Eşleşme gibi düğmeli masayla açılır
  (`/kt/mih`, `/kt/mali`; `kbMasaHtml`). Düğmeler birimin Türkiye tablosundaki iş sırasından çıkarıldı. İş mantığı `js/koor-mih.js`
  (`KM`) ve `js/koor-mali.js` (`KF`), ekranlar `app.js` (`scrKb…`, `scrKm…`, `scrKf…`). Tablo yalnız okunur. Kayıt listeleri
  `/kt/mih/kayitlar` ve `/kt/mali/kayitlar`a taşındı; kayıt kartı, Takip, Planlama, Arşiv ve Dosya olduğu gibi duruyor. Dosya alınınca masa açılır.
  - **Mihmandarlık işleyişi:** talep → sağlık kontrolü (SK tarihi, gidildi mi, iptal / erteleme / vazgeçme, revize SK) → uygunluk
    (sağlık değerlendirme sonucu) → G-CSF → ürün toplama (tarih, erteleme / iptal, revize, 2. gün) → ürün taşıma (plan, tarih, kurye,
    vasıta) → teslim. `KM.durum` her iş emrinin yerini verir: süreçte (sıradaki adım: `skPlan` SK tarihi verilecek, `sk` sağlık
    kontrolü, `deg` uygunluk bekleniyor, `topPlan` toplama tarihi verilecek, `top` ürün toplama), durdurulan (`deg` uygunlukta red,
    `vaz` bağışçı vazgeçti, `top` toplama iptali / vazgeçmesi, `sk` SK iptali / vazgeçmesi; nedeni) ya da biten (toplandı, teslim
    edildi). KT'nin “süren” saydığı ama SK'de ya da toplamada iptal / vazgeçmeyle kapanmış iş emirleri burada durdurulandır.
  - **Mihmandarlık masası:** Bağışçı Sorgula (`/kt/mih/sorgu`, `KM.ara`: barkod parçası, ad soyad, hasta kodu; bağışçının bütün
    süreçleri altı adımlı izlekle; “Durumu kopyala” `KM.durumMetni`, ad / hasta kodu / not yazılmaz) · Süreçteki İşler (`/kt/mih/surec`,
    `KM.pano`: adımlara göre, planlı adımda tarihi geçen üstte) · Bu Hafta (`/kt/mih/takip`) · Kurye Ataması (`/kt/mih/plan`) ·
    Durdurulanlar (`/kt/mih/durdu`, `KM.durdu`: aşama, neden, bölge, yıl, arama).
  - **Mali İşler işleyişi:** bölgelerden gelen her harcama GİDER sayfasına bir satır (bölge, fonksiyon, kalem, kişi, bağışçı, refakatçi,
    konaklama günü, tutar, tarih, AY); aylık rapor AY sütununa göredir (Genel Müdürlüğün hesabı); yıl bütçesi, tahsilat dilimleri ve tüp
    Gelir-Gider Raporu sayfasındadır (GM deposundan okunur).
  - **Mali İşler masası:** Gider Ara (kayıt listesi, arama kutusu açık) · Aylık Gider (`/kt/mali/ay`, `KF.ay`: ay seçimi, fonksiyon,
    bölge, kalem, önceki ayla fark, yılbaşından bu yana; fonksiyon kutusu ve bölge çubuğu listeyi süzer; `KF.ayMetni` ay özeti) · Bütçe ve
    Gelir (`/kt/mali/butce`, `KF.butce`: harcanan / bütçe, kalan, aylık ortalama, bu gidişle yıl sonu, aylar, fonksiyonlar, gelir,
    tahsilat, tüp) · Bağışçı Giderleri (`/kt/mali/bagisci`, `KF.bagiscilar`, `KF.bagisci`: bağışçı başına toplam, satır, bölge,
    konaklama, refakatçi) · Kontrol (`/kt/mali/kontrol`, `KF.kontrol`: tarihi ya da tutarı eksik, bölgesi ya da fonksiyonu tanınmayan,
    olası mükerrer; bilgi olarak AY uyuşmazlığı ve eksi tutar). Eski `/kt/mali/takip` Kontrol'ü açar.
  - Testler: `node tests/koor-mih-mali.test.js` (uydurma tablolar; kalite kapısında).

- **Roller** (Ayarlar › rol kartı): `koordinasyon` (üç birim birlikte) ve birim rolleri `koor-es`, `koor-mih`, `koor-mali`
  (Koordinasyon · Eşleşme / Mihmandarlık / Mali İşler). Birim Yöneticisi gibi çalışırlar: aynı ana sayfa ve bölümler, kayıt aynı biçimde
  girilir; **Personel Mesai kapalıdır** (`KOOR_KAPALI`). Birim rolü yalnız kendi bölümünü, Dashboard'da kendi istatistik ve raporlarını,
  18 bölgenin haritasını ve Ayarlar'ı görür (`erisim`, `KOOR_BIRIM`, `KOOR_DASH`, `KOOR_RAPOR`); Türkiye Geneli'nde yalnız kendi alanı vardır.
- **Ayrı veri alanı (1.0.88):** Koordinasyon rolleri `PROFIL = 'koor'` ile açılır; kayıtlar bölgeninkinden ayrı anahtarlarda durur
  (`donorTakip.v1.koor`, IndexedDB'de `koor/eslesme`, `koor/dk:…`, `koor/sablon`). Türkiye verisi (`gm`) ve bölge paketleri (`turkiye`)
  ortaktır. Rol değişip profil değişince sayfa yeniden açılır (`rolUygula`). Dikkat: Birim Yöneticisi'nin anahtarı `koordinator`
  Koordinasyon rolü değildir. Koordinasyon profilinde merkez “Koordinasyon Birimi”dir (`DT.merkezVarsayilan('Koordinasyon')`: kod `KOOR`,
  merkez ili Ankara, bağlı birimler 18 bölge); merkez paketi ve Power BI dosyası kendiliğinden yazılmaz.
- **Harita** (`gmHarita`, veri `js/harita.js`): 18 bölge kan merkezi üç boyutlu görünümde (SVG: yatırılmış düzlem, yan yüzler, yer gölgesi),
  merkez şehirlerinde iğneler. Bölgeye ya da iğnesine dokununca bölge açılır (`#/gm/bolge/KOD`): iller, uyarı durumu, Genel Müdürlük
  dosyalarından sayılar, varsa bölgenin paketinden günlük işleyiş. Harita bölge renkleriyle ya da ölçüte göre renklenir.
- **Harita verisi** `araclar/harita-olustur.py` ile üretilir: Natural Earth 1:10m il sınırları (kamu malı) 18 bölgeye birleştirilir,
  ortak sınırlar iki komşuda aynı kalacak biçimde sadeleştirilir. Bölge – il eşlemesi betiğin başındaki `BOLGE` sözlüğündedir
  (Türk Kızılay bölge kan merkezleri haritasına göre; İstanbul iki yakaya ayrılır). Eşleme değişirse sözlük düzeltilip betik yeniden çalıştırılır.

## Bilgisayar sürümü (Windows)

`masaustu/` klasörü aynı sayfaları Windows programı olarak açar (Electron). `.github/workflows/masaustu.yml`
telefon sayfaları (`app/src/main/assets/www`) ya da `masaustu/` her değiştiğinde Windows'ta derler, programı açıp
kendini denetir (`--oztest`) ve hep aynı sayfaya yayımlar: **Releases › `masaustu-guncel`**
(https://github.com/fatihkaragoz666-debug/Donor-Takip/releases/tag/masaustu-guncel). Orada yalnızca son sürüm durur:

- `DonorTakip-Kurulum-1.0.N.exe`: **yönetici izni istemez**; program kullanıcının kendi klasörüne
  (`%LOCALAPPDATA%\Programs`) kurulur, masaüstüne ve Başlat menüsüne kısayol gelir.
- `DonorTakip-Tasinabilir-1.0.N.exe`: kurulumsuz çalışır; kendini güncelleyemez, yeni sürüm çıkınca haber verir.
- `latest.yml` ve `.blockmap`: otomatik güncelleme için.

**Otomatik güncelleme:** kurulu program açılışta (5 sn sonra), pencere açılınca ya da öne gelince (son denetimden 10 dakika
geçtiyse) ve 2 saatte bir `masaustu-guncel/latest.yml`'e bakar (electron-updater), yeni sürümü arka planda indirir,
“Şimdi yeniden başlat” diye sorar; “Sonra” denirse pencere kapanınca sessizce kurar (hatırlatmalar için arka planda çalışıyorsa
saatin yanında yeniden açılır ve “güncellendi” bildirimi verir; `ayar.gizliAc`). Kullanıcı klasörüne kurulum olduğu için yönetici
izni gerekmez. Elle: Ayarlar › Güncellemeleri denetle, saatin yanındaki simge ya da Alt › Yardım › Güncellemeleri denetle.
1.0.21 ve öncesinde pencere kapatılınca program arka planda kaldığından güncelleme yalnız açılışta, 4 saatte bir ya da Çıkış’ta geliyordu.
Böylece telefon uygulamasına yapılan her güncelleme bilgisayarlara da kendiliğinden gelir.

**Pencere görünmezse (1.0.32):** pencere görev çubuğunda seçili göründüğü hâlde ekranda masaüstü kalıyorsa ya pencere ekranın
dışındadır ya da çizilmemiştir. Program pencereyi gösterirken, ekran çıkarılınca ya da çözünürlük değişince pencerenin bir ekranda
olduğunu denetler, değilse birincil ekranın ortasına alır (`ekranaAl`). Büyütme gösterirken yapılır (Windows'ta gizli pencerede
`maximize()` pencereyi boş olarak hemen gösterir; saatin yanında başlarken de açardı); sayfa 12 sn içinde çizilmezse pencere yine
de gösterilir. İlk gösterilişte sayfa yüklenip pencere öne gelince çizilmiş kare alınır (`capturePage`); dört denemede kare yoksa
hata kaydına yazılır ve program ekran kartını kullanmadan (yazılımla çizerek) kendini yeniden başlatır (`ayar.yazilimCizim`, kalıcı;
`app.disableHardwareAcceleration`). Saatin yanındaki simgenin menüsünde ve Görünüm menüsünde: “Pencereyi ekranın ortasına getir”,
“ekran kartı olmadan yeniden başlat” / “Ekran kartını yeniden kullan”. Ekran kartı süreci kapanırsa hata kaydına yazılır.
Hata kaydı: `%APPDATA%\DonorTakip\hata.log`.

**Bilgisayar arayüzü:** program telefon sayfalarına yalnız bilgisayarda `masaustu/arayuz/` (masaustu.css, arayuz.js) ekler:
solda bölüm menüsü (uygulamanın `DTApp.nav` bölüm listesinden; telefona eklenen sayfa menüye de gelir; Türkiye Geneli 1.0.101’den beri
sol menüde yok, Ctrl+K aramasından açılır), üstte yol ve tarih,
Ctrl+K ile sayfa arama, geniş ekran yerleşimi (Donör Kayıt tablo, takvim + gün listesi yan yana, istatistikler iki sütun,
donör sayfası iki sütun). Pencere 1000 pikselden darsa telefon görünümü kalır. Telefon uygulaması bu dosyaları kullanmaz.

Veriler `%APPDATA%\DonorTakip` içinde, gönderilen / kaydedilen dosyalar `Belgeler\Donör Takip` içinde durur.
Telefondaki işlerin bilgisayar karşılıkları: tablo WhatsApp'a gönderilirken dosya panoya konur ve WhatsApp
(bilgisayardaki program ya da WhatsApp Web) açılır, sohbette Ctrl+V ile yapıştırılır; e-postada Outlook ekli iletiyle açılır;
ekran görüntüsü okuma programın içindeki Tesseract ile yapılır (panodaki Win+Shift+S görüntüsü de okunur);
PDF, Excel, yedek ve ekran görüntüleri pencereye sürüklenebilir; hatırlatmalar Windows bildirimiyle gelir.
Derlemedeki öz test sayfaları, veri saklamayı, köprüyü, ekran görüntüsü okumayı ve güncellemenin indirilmesini dener.

## İlk kullanım

1. Uygulamayı açın, **Excel dosyası seç** ile Donör Takip `.xlsx` dosyanızı seçin.
2. Donörler, Listeler sayfası (personel, hastaneler, resmi tatiller, anahtar kelimeler, programdaki
   yazılışlar), Haftalık Program / Haftalık Plan'da seçilmiş görev personeli ve Çalışma Programı'ndaki
   EK GÖREVLER aktarılır.
3. Sonraki değişiklikleri uygulamada yapın. Ayarlar'dan **Yedek al** ile düzenli yedek alın;
   **Excel'e aktar** Donör Kayıt sayfasını (KONTROL ve DURUM dahil) `.xlsx` olarak kaydeder.

## Ana sayfa

Üstte Kızılay görseli, birim adı ve günün tarihi (resmî tatil varsa adı). Altında altı bölüm, bu sırayla: Eşleşme (eşleşme tablosu),
Mihmandarlık (Planlama, Takip, Gün İçi Takip; günün görevleri, uyarılar, yeni donör), Mali İşler (donör harcaması, yemek kartı), Personel
Mesai (fazla mesai takibi), Donör Kayıt ve Arşiv (donör kayıt, donör ve hasta kartları, donör raporu, haftalık kapanış, kalite ve doğrulama)
ve Dashboard (bütün istatistikler ve raporlar). Sıra telefonda ve bilgisayarda aynıdır (`anaBtns`), Bölümler sayfasında da; bilgisayarda
kartlar üçer üçer, eşit genişlikte. Her bölüm kendi renginde bir düğme: simge, kısa açıklama ve canlı bilgi (ör. yarın atanmamış görev).
Alt sekmeler Ana Sayfa, Mihmandarlık, Eşleşme, Mali İşler ve Dashboard’dur.

**Donör Kayıt ve Arşiv Ana Sayfa’nın bölümüdür (1.0.96).** Eskiden Mihmandarlık’ın içindeydi (`MIH.gruplar`); artık Ana Sayfa’da kendi
düğmesi var. Sayfalarında alttaki Ana Sayfa sekmesi seçili kalır, geri düğmesi Ana Sayfa’ya döner; bilgisayarda sol menüde Dashboard’dan
önce kendi bölümüdür. Sayfa adresleri (`/g/arsiv`, `/donorler`, `/kartlar` …) ve rol kuralları değişmedi.

### Altyapı: veri yapısı, otomatik yedek, hata kaydı (1.0.104)

Görünüm değişmedi; uygulamanın verisini taşıyan altyapı sağlamlaştırıldı. Hepsi uydurma veriyle sınanır (`tests/altyapi.test.js`,
`tests/veri-guvenligi.test.js`) ve kalite kapısındadır.

- **Veri yapısı denetimi ve onarımı** (`VD.semaOnar`, `js/denetim.js`). Açılışta, yedekten dönüşte ve içe aktarmada kayıtlı verinin
  biçimi denetlenir: liste olması gereken alan liste, nesne olması gereken alan nesne olur; boş ya da bozuk satır atılır; kimliği
  olmayan veya başka bir kayıtla aynı kimliği taşıyan donöre yeni kimlik verilir. Hiçbir gerçek kayıt silinmez. Onarım olduysa
  onarım öncesi ham veri cihazda saklanır (`kurtarma:<zaman>`), Değişiklik Kaydı’na “Veri yapısı onarıldı” olarak yazılır ve
  kullanıcıya bildirilir. Okunamayan veri eskisi gibi kurtarma penceresine düşer (boş veriyle üzerine yazılmaz).
- **Otomatik yedek (bilgisayar).** Program açıkken günde bir kez `Belgeler\Donör Takip\Otomatik yedekler` klasörüne bütünlük
  özetli yedek yazar (`DonorTakip_otomatik_yedek_YYYY-AA-GG.json`). Dosya önce geçici adla yazılır, diske işlenir (fsync), geri okunup
  karşılaştırılır, sonra yerine konur; yarım dosya kalmaz. Son 30 gün tutulur, klasördeki başka dosyalara dokunulmaz. Ayarlar › Yedek
  ve geri yükleme’de son yedeğin zamanı, “Şimdi otomatik yedek al” ve “Otomatik yedek klasörünü aç” vardır. Yazılamazsa Ana Sayfa’da
  uyarı çıkar ve `hata.log`’a yazılır.
- **Yedek hatırlatması (telefon).** Birim Yöneticisi’nin Ana Sayfa’sında, hiç yedek alınmamışsa ya da son yedek 7 günden eskiyse
  “Yedek alın” uyarısı çıkar (“3 gün sonra hatırlat” ile ertelenir). Yedek alınınca kalkar.
- **Hata kaydı.** Sayfada oluşan beklenmedik hata (ve çizilemeyen sayfa) zaman, sayfa ve sürümle kaydedilir (son 100); Ayarlar ›
  Yardım › Hata kaydı’nda görünür, panoya kopyalanıp destek için gönderilebilir. Kayıtta donör verisi yoktur. Bilgisayarda aynı kayıt
  `hata.log`’a da düşer; `hata.log` 1 MB’ı geçince `hata.1.log` olarak saklanıp yenisi açılır.
- **Değişiklik Kaydı kaybolmaz.** Kayıt satırı yazılamazsa (dolu ya da kilitli depolama) bekleyen satırlar saklanır ve bir sonraki
  yazmada / açılışta yeniden denenir.
- **Yeni geri dönüş noktaları.** Excel’den veri al, Gelen programı al ve Önceki veriye dön işlemlerinden önce de geri dönüş noktası
  yazılır; bu işlemlerin her biri geri alınabilir.
- **Excel’e aktar dosyası kaydedilme zamanını taşır** (`docProps/core.xml`). Uygulamanın kendi aktardığı dosya daha sonra yeniden içe
  aktarılırken “bu dosya son aktarımdan eski” denetimi bu dosyada da çalışır.

### Veri bütünlüğü denetimi ve düzeltmeler (1.0.103)

Verinin yazıldığı her yol (açılış, kaydetme, içe aktarmalar, yedek, silme) denetlendi; doğru veriyi bozabilen yollar kapatıldı:

- **Dosyada olmayan sayfa veriyi silmez** (`IA.kumeTasi`): uygulamanın Excel’e aktar dosyasında yalnız Donör Kayıt vardır; önceden bu dosya
  geri yüklenince personel atamaları, ajanda, görev ve taşıma kayıtları, personel listesi ve plan notları siliniyordu. Artık sayfası olmayan
  küme cihazdakinden korunur (atamalar yeni kimliklere taşınır); yalnız uygulamada tutulan plan notları ve veri alma kayıtları hep korunur;
  ayarlar cihazdakidir (dosyadan yalnız Dashboard eşiği). Önizlemede “Donör dışı veriler” önce → sonra sayılarıyla; azalma ayrı onaya bağlı.
- **Bire bir yeniden bağlama**: `HR.relink` (ve onu kullanan takip işaretleri, durma tarihi vb.) içe aktarma kapısının eşleştirmesini
  (`IA.harita`) kullanır; önizleme ile uygulama aynıdır, iki eski kayıt aynı yeni kayda bağlanmaz.
- **Geri dönüş noktaları**: Donör Kayıt, eşleşme, harcama, yemek kartı, mesai, geçmiş kayıt ve düzeltme dosyası içe aktarmalarından, yedekten
  yüklemeden ve silmeden önce verinin tamamı (durum + eşleşme) IndexedDB’ye yazılır (`anlik:…`, son 10, dizin `donorTakip.anlikDizin`,
  her noktanın SHA-256’sı). Ayarlar › Yedek ve geri yükleme’den dönülür; dönüşten önce de nokta yazılır; olay Değişiklik Kaydı’nda.
- **Güvenli açılış**: kayıtlı veri okunamazsa boş veriyle üzerine yazılmaz; kaydetme durur, kurtarma penceresi (ham veriyi dosyaya kaydet,
  yedekten yükle, geri dönüş noktası, boş başla — ham veri IndexedDB’de `kurtarma:…` olarak saklanır).
- **Kaydedilemeyen değişiklik**: depolama dolunca uyarı penceresi ve “Yedek al” (yedek ekrandaki son hali içerir); %70 dolulukta uyarı;
  önceki veri kopyası (`donorTakip.onceki`) localStorage’a yalnız yer varsa yazılır. Ölçülen sınır ≈ 5,24 milyon karakter.

### Excel içe aktarma kapısı ve yedek bütünlük özeti (1.0.102)

Yeni Donör Kayıt tablosu yüklenince doğru veri fark edilmeden bozulmasın diye (validasyon isteği; BT’ye web geçişi için devir):

- **Başlık denetimi** (`js/xlsx-io.js`): ilk 12 satırda A sütununda `HASTA KODU` yoksa ya da dokuz zorunlu sütundan biri
  (HASTA KODU, DONÖR NUMARASI, AD SOYAD, SAĞLIK KONTROLÜ TARİHİ, KÖK HÜCRE TOPLAMA TARİHİ, YÖNTEMİ, HASTANE, AÇIKLAMA,
  İLGİLENEN PERSONEL) yoksa dosya reddedilir. Sütun sırasından tahmin kaldırıldı. KONTROL ve DURUM bilinir, okunmaz.
- **Fark önizlemesi** (`js/ice-aktar.js`, IA): yeni / değişen (alan alan eski → yeni) / aynı / çıkacak, boşalacak dolu alanlar.
  Eşleştirme sırası: hasta kodu + donör no › hasta kodu › donör no › ad soyad; birden çok adayda tarihler. Bire bir.
- **Eski dosya**: Excel’in `docProps/core.xml` kaydedilme zamanı son yüklenenden eskiyse ya da dosya aynıysa uyarı
  (`settings.sonAktarim`: ad, SHA-256, kaydedilme, zaman).
- **Ayrı onay**: kayıt çıkacak, alan boşalacak, sütun eksik ya da dosya eski ise onay kutusu işaretlenmeden içe aktarılmaz.
- **Kayıt**: her yükleme Değişiklik Kaydı’na dosya adı, dosya SHA-256’sı, sayılar ve onaylanan gerekçelerle yazılır.
- **Yedek bütünlük özeti**: yedeğin `_butunluk` alanı her kümenin kayıt sayısını ve SHA-256’sını (JSON.stringify, UTF-8) taşır;
  geri yüklemede tutmayan, eksik ya da fazla küme varsa yedek yüklenmez. BT için bağımsız araç: `node araclar/yedek-dogrula.js <yedek.json>`.
- **Veri sözlüğü**: `araclar/veri-sozlugu.json` (Donör Kayıt sütunları, zorunlular, eşleştirme sırası, yedek özeti); test kodla aynı olduğunu denetler.
- Testler: `node tests/ice-aktar.test.js` (uydurma veri; kalite kapısında). Excel’e aktar → içe aktar gidiş-dönüşünde hiçbir alan değişmez.

### Ayarlar: bölümlü ve düğmeli (1.0.100)

Ayarlar tek uzun sayfa değil; ana sayfanın dişlisinden açılan bir pano:

- **Rol kartı** en üstte: seçili rol ve açıklaması beyaz kutuda. Karta dokununca rol seçimi alttan açılır; roller
  *Bölge kan merkezi* (Birim Yöneticisi, Personel), *Koordinasyon Birimi* (dört rol) ve *Genel Müdürlük* başlıklarında.
  Seçilen rol hemen uygulanır (Personel’e geçişte ad ve şifre penceresi, Personel’den çıkışta rol şifresi eskisi gibi).
- **Bölüm düğmeleri** (Bölümler sayfasındaki renkli kartlar): Kullanım (Rol şifresi, Merkez), Veri ve paylaşım
  (Excel aktarma, Yedek ve geri yükleme, WhatsApp tablosu, Power BI), Listeler ve kalite (Listeler, Kalite ve doğrulama),
  Yardım (Kılavuz, Nasıl çalışır?, bilgisayarda Güncelleme). Düğmelerde canlı bilgi: şifre var/yok, merkez kodu, donör ve personel sayısı,
  hatırlatma saati.
- Her düğme kendi sayfasını açar: `/ayarlar/veri`, `/ayarlar/yedek`, `/ayarlar/tablo`, `/ayarlar/powerbi`, `/ayarlar/sifre`,
  `/ayarlar/kalite`, `/ayarlar/nasil` (Listeler, Merkez ve Kılavuz eskisi gibi). Sayfalarda işlemler açıklamalı düğme satırlarıdır;
  `data-act` adları değişmedi (import, backup, wipe, tabloWa …). Tüm verileri sil, Yedek ve geri yükleme’nin *Tehlikeli bölge*sinde.
- Personel görünümünde yalnız ad, görünümü değiştirme ve Kılavuz (ve bilgisayarda Güncelleme) vardır; bölüm sayfaları kapalıdır.
- Bilgisayarda bölüm sayfaları Ctrl+K aramasında adlarıyla bulunur; menüde Ayarlar seçili kalır.

### Roller: Birim Yöneticisi, Personel, Genel Müdürlük (1.0.84)

Ayarlar’daki rol kartından (dokununca rol seçimi açılır) bu cihazda uygulamanın kime göre açılacağı seçilir. Rol ve personelin adı yalnız o cihazda saklanır, yedeğe
girmez. 1.0.70’te Koordinatör, Personel ve Yönetici olarak başladı; 1.0.84’te üç role indi:

- **Birim Yöneticisi** (varsayılan; iç adı `koordinator`, eski adı Koordinatör): bütün bölümler ve sayfalar. Verileri yükler, Personel
  görünümünü ve rol şifresini yönetir.
- **Personel**: kısıtlı ve kişisel görünüm; aşağıda “Personel görünümü” (1.0.83).
- **Genel Müdürlük**: bütün bölge kan merkezlerinin Türkiye geneli ekranları (ortak klasörden; yukarıda “Türkiye geneli”).

Eski **Bölge Birim Yöneticisi** (Yönetici) rolü kaldırıldı: o rolle kaydedilmiş cihaz Birim Yöneticisi olarak açılır (`rolAl`). Onun
ana sayfası olan **ayın özeti** (bu ayın Genel dashboard göstergeleri geçen ayın aynı gün sayısıyla, öne çıkanlar, dikkat isteyen işler,
aşama şeridi, eşleşmede donör süreci ve tipi, tek dokunuşla bu ayın PDF raporu) Dashboard › Mihmandarlık › **Ayın Özeti**’ndedir (`/dash/ozet`).

### Dashboard: bütün istatistikler (1.0.71)

Bütün istatistik sayfaları DASHBOARD’dadır, yedi başlıkta (Donör Profili 1.0.111’de eklendi). İstatistik sayfalarının üstünde iki sıra düğme durur: başlıklar ve
başlığın sayfaları (bilgisayarda sol menüde Dashboard’un altında aynı başlıklar). Sayfaların adresleri değişmedi.

| Başlık | Sayfalar |
| --- | --- |
| Mihmandarlık (1.0.96’ya dek “Genel”) | Genel (donör ve görev istatistikleri, grafikler; `/dashboard`), Ayın Özeti (`/dash/ozet`, 1.0.84) |
| Süreç | Aşamalar, İptal · Red · Erteleme, Son İzlem, Şehir Dışı Aşı |
| Eşleşme | Özet, Süreç ve Tip, Yıllık, Bölge Devirleri, Hasta Türü, Aylık Bekleyen, Numune Süresi, Vazgeçme, Devir Vazgeçme, Personel |
| Donör Profili (1.0.111) | Özet, Kırılımlar, Eğilimler, Nedenler, Tablolar, Nasıl Okunur |
| Personel | İş Yükü, Gün İçi Saatler, Ürün Taşıma, Fazla Mesai, Mesai Dönemi |
| Harcama | Harcama, Süreç ve Harcama, DLİ Ödemeleri |
| Raporlar | Tarih aralığına göre PDF ve Excel rapor |

Gün İçi Takip, Eşleşme, Mali İşler ve Personel Mesai’de kayıt ve günlük iş sayfaları kalır; istatistiklerine oradaki
“Dashboard › …” bağlantısından da gidilir.

### Dashboard › Süreç › Aşamalar (1.0.75)

Eşleşmeden evrak arşivine altı aşamanın (Eşleşme, Sağlık kontrolü, Aşı, Toplama, Son izlem, Paylaşım ve arşiv) her birinde bugün kaç
donör olduğunu şerit hâlinde gösterir; altında aşamalar arası ortalama süreler ve Donör süreci raporunun bütün göstergeleri, öne
çıkanları ve tabloları (aylara ve hastaneye göre süreler, süreci biten donörler). Dönem seçilir, PDF ve Excel alınır. Hesap
Raporlar’daki Donör süreci raporuyla aynıdır (`surecRaporu`; `scrAsamalar`).

### Sekmeli sayfalar (1.0.74)

Aynı işin dağınık sayfaları tek başlıkta toplandı; menüdeki başlık sayısı 59’dan 32’ye indi. Sayfanın üstünde bölümün başlıkları,
altında başlığın sekmeleri durur. Adresler değişmedi, eski bağlantılar çalışır.

| Bölüm | Başlık | Sekmeler |
| --- | --- | --- |
| Planlama | Haftalık | Program, Plan |
| Takip | Aşama Takibi | Sağlık Kontrolü, Aşı, Toplama, Ek Konsültasyon, IDM |
| Takip | Ürün Taşıma | Bekleyen, Kayıtlar |
| Donör Kayıt ve Arşiv | Kartlar | Donör Kartları, Hasta Kartları |
| Donör Kayıt ve Arşiv | Haftalık Kapanış | Kapanış, Görev Kayıtları |
| Donör Kayıt ve Arşiv | Kalite ve Doğrulama | Veri Denetimi, Değişiklik Kaydı, Hesap Doğrulama |

Kılavuz ve Listeler menüden kalktı; Ayarlar’daki düğmelerinden açılır (`BIRLESIK`, `AYAR_SAYFA`, `baslikYolu`).

## Gün İçi Takip (MİHMANDARLIK)

Yönetici gün içinde yapılan işleri işaretler (`/gunici`, MİHMANDARLIK’taki dördüncü düğme; istatistiği DASHBOARD › Personel › Gün İçi Saatler’de, sayfadaki İstatistik düğmesinden de açılır).
Liste programdaki görevlerden gelir (`DT.gunIci`): Toplama, Ürün taşıma, Aşı, Sağlık kontrolü.

- **Aşı:** “Yapıldı”; sabah-akşam aşı yapılan hastanelerde “Sabah” ve “Akşam” ayrı düğme. Aşı alan (kemik iliği olmayan)
  donörde **toplama günü sabahı da aşı** satırı vardır (`DT.GI_TOPASI` = 13; yalnız gün içi takipte, programa yazılmaz).
- **Sağlık kontrolü ve toplama:** “Başladı” ve “Bitti”; geçen süre ve toplam süre yazılır.
- **Ürün taşıma:** “Ürün alındı” ve “Teslim edildi”; yoldaki süre yazılır. Yurt dışı ürünü (kurye) listede yoktur.
- Düğmeye dokununca o anın saati yazılır; geçmiş bir gün işaretlenirken saat sorulur; ileri tarihli işler işaretlenmez
  (saatleri ayarlanabilir). İşaretli düğmeye dokununca saat düzeltilir ya da işaret kaldırılır. Bitiş başlangıçtan önce
  olamaz; teslim saati alınış saatinden önceyse ertesi gün sayılır.
- **Saatler** (`state.settings.gi`, `DT.giAyar`): aşı sabah ya da tek doz (08:00), akşam (20:00), toplama günü (07:00),
  sağlık kontrolü (09:00), zamanında payı (±30 dk), yaklaşıyor (30 dk önce). **Donöre özel saat** satırdaki saat
  düğmesinden (`state.giPlan[donörId] = { s, a, t, sk }`, `DT.giPlanKaydet`); yalnız Saatler’den farklı olan yazılır ve o
  donörün işaretlenmiş dozlarının planlanan saati de yenilenir. İşaretlenen aşı ve sağlık kontrolünde o anki planlanan saat
  kayda girer (`p`); Saatler sonradan değişse de geçmişin gecikmesi değişmez.
- **Saat uyarıları:** yaklaşıyor (mavi), saati geldi (turuncu), pay geçince gecikti (kırmızı); işaretlenen doz planlanan
  saate göre zamanında / geç / erken yazılır.
- **Taşıma uyarıları** (son 7 gün): toplama bitti ama ürün alınmadı, ürün yolda, geçmiş günde ürün alındı ya da teslim
  edildi işaretlenmedi.
- Uyarılar (`DT.giUyarilar`) MİHMANDARLIK sayfasının üstünde, düğmesinde ve Ana Sayfa’da da görünür; “Bugünün görevleri”
  listesinde her işin saat ve işaret durumu yazar. Saatler’de: otomatik (bu telefonda son 14 günde işaret varsa;
  `DT.giAktif`), hep göster ya da gösterme — işaret yapılmayan ikinci telefonda uyarı çıkmaz. Açık işler varken sayfa
  dakikada bir yenilenir.
- **Telefona bildirim** (Saatler’de açılır, telefon başına): işaretlenmemiş aşı ve sağlık kontrolü için saatinden
  “yaklaşıyor” dk önce ve “pay” dk sonra; aynı saatteki işler tek bildirimde (`DT.giBildirimPlani`, bugün + 3 gün). Liste
  her değişiklikte, açılışta ve uygulamaya dönünce Android’e verilir (`AndroidBridge.giBildirimKur`); Android tek alarm
  kurar (`GunIciBildirim.kt`), telefon yeniden açılınca kurar. Bildirime dokununca Gün İçi Takip açılır.
- **İstatistik** (`/gunici/istatistik`; Dashboard › Raporlar’da “Gün içi takip raporu”, PDF ve Excel; `DT.giIstatistik`,
  `rapor.js › gunIciRaporu`): aşıda planlanan saate uyum (zamanında, geç, erken, işaretlenmedi; ortalama fark ve gecikme),
  doz, personel, hastane ve hafta/ay bazında; sağlık kontrolü başlama farkı ve süresi; toplama süresi ve ortalama
  başlama/bitiş saati; taşımada şehir içi/dışı yolda süre ve toplama bitişinden alınışa bekleme; donör bazında özet ve tüm
  kayıtlar (Excel’de ayrı sayfalar). İlk işaretten önceki günler ve bugünün vakti gelmemiş işleri sayılmaz.
- Kayıt: `state.isTakip['donörId|slot|tarih'] = { a, b, p }` — dakika, işin gününün 00:00’ından (ertesi gün 1440 ve üstü).
  Yalnız bu telefonda saklanır, yedeğe girer; Excel’den yeniden içe aktarınca işaretler ve donöre özel saatler yeni donör
  kayıtlarına bağlanır. `tests/gunici.js`, `tests/ui25.js` ve `tests/ui26.js` sınar.

## Çalışma Programı metni

WhatsApp’a giden program (`DT.program`): başlık, personel başlıkları ve altlarında görevleri, NOTLAR, taşıyanı atanmamış ürün
taşıma ve kargo satırları, hafta içi sabit satırlar (Listeler › Program metinleri: sabit satır 1 “OABKM”, sabit satır 2),
İYİ ÇALIŞMALAR.

- **Ürün taşıma** (1.0.55): taşıyan personel listedeyse satır onun başlığının altındadır, “ÜRÜN TAŞIMA”dan sonra diğer bölge
  personeli gelir: `PERSONEL` / `HASTANE-ANTALYA ÜRÜN TAŞIMA AD SOYAD` (iki kişi “A VE B”, üç ve fazlası “A, B VE C”).
  Taşıyanı olmayan taşıma eskisi gibi en alttadır; taşıyan listede yoksa adı sonda parantez içindedir.

- **Hafta içi** (Pazartesi–Cuma, tam gün tatil değil; arife hafta içi sayılır) **OABKM** (sabit satır 1) başlığının altında:
  1. OABKM’deki personel kendiliğinden (`DT.oabkmPersonel`): Personel listesindeki sırayla, o gün programda işi (görev, ek iş,
     not, ürün taşıma) olmayan ve Personel Mesai’de tam gün izinli ya da görevlendirmede görünmeyen kişiler, alt alta.
     Sabit satır 2 yalnız personel adlarından oluşuyorsa (ör. BÜŞRA) ayrıca yazılmaz, bu listeye katılır; başka bir yazıysa
     OABKM’nin hemen altında olduğu gibi yazılır.
  2. Personel atanmamış işler (görev, ek görev, ek konsültasyon).
  Sabit satır 1 boşsa ya da hafta sonu / tam gün tatilde OABKM bölümü yoktur, “PERSONEL ATANMAMIŞ” başlığı kalır.
- **Hafta sonu ve tam gün tatilde** sabah-akşam aşı yapılan hastanelerde aynı kişiye giden sabah ve akşam aşısı tek satırdır:
  “… AŞI (SABAH-AKŞAM)” (Listeler’de değiştirilebilir; Excel’in Listeler sayfasına yazılmaz). Akşam başka kişiye atanmışsa
  iki satır kalır. Hafta içi sabah ve akşam her zaman ayrı satırdır.
- **Şehir dışında aşı** (aşağıda): o günün şehir dışındaki dozları sağlık kontrolüne bakan personelin altında tek satırdır:
  “… AŞI TAKİP” (Listeler › Program metinleri; Excel’in Listeler sayfasına yazılmaz). Aynı gün Ankara’da yapılan doz
  (Bilkent / Etlik’te toplamadan önceki akşam) her zamanki gibi ayrı satırdır.
- Excel’in Çalışma Programı sayfası kendi formülleriyle eski düzende (PERSONEL ATANMAMIŞ başlığı, ayrı sabah/akşam) kalır;
  `tests/run.js` Excel’in programını yeni düzene çevirip karşılaştırır, `tests/program-oabkm.js` kuralları ve ikinci telefona
  aktarımı sınar.

## Şehir dışında aşı

Donör aşıları kendi ilinde yaptıracaksa aşı başlamadan önce donör formunda **Aşı yeri › Şehir dışında (kendi ilinde)** seçilir
(`d.asiDis`: `true` = varsayılan dozlar, `[slot…]` = seçilen dozlar; slot 2–5 sabah / tek doz, 9–12 akşam, 13 toplama günü).

- Varsayılan dozlar (`DT.asiDisVarsayilan`): aşı günlerinin hepsi. Sabah-akşam hastanelerinde (Listeler › asiCift: Bilkent,
  Etlik) toplamadan önceki akşamın aşısı ve toplama günü aşısı seçilmez; donör o akşam Ankara’dadır. Formda doz kutucukları
  tarihleriyle görünür, değiştirilebilir.
- Şehir dışındaki dozun varsayılan personeli sağlık kontrolüne bakan kişidir (aşı takip); sabahı şehir dışında kalan Ankara
  akşamı ilgilenen personeldedir. Görev adı “AŞI TAKİP (n. gün) · ŞEHİR DIŞI”; takvimde ve listelerde sabahı ile akşamı farklı
  yerde olan gün iki ayrı görevdir (`DT.asiAyri`, `DT.gorunur`). İş yükünde günde tek iş sayılır.
- Gün içi takipte saatsizdir: uyarı, bildirim ve “zamanında” hesabı yoktur; “Yapıldı” teyit işaretidir (planlanan saat
  saklanmaz). İstatistik ve raporda ayrı sayılır (`R.asiDis`).
- İkinci telefon “AŞI TAKİP” satırını o donörün o günkü aşı dozlarıyla eşleştirir (akşam satırı ayrıca yoksa akşamı da) ve
  donörü orada da şehir dışı işaretlemeyi önerir; Geri al işareti de kaldırır.
- Excel’e giden Haftalık Program seçim listesine bu dozların kişisi yazılır. `tests/asidis.js` sınar.
- **İstatistik:** DASHBOARD › Şehir Dışı Aşı (ve Raporlar › Şehir dışı aşı raporu; `asiDisRaporu`). Dönem aşı başlangıcına
  göredir. Göstergeler: şehir dışında aşılanan donör, aşı yapılan donörler ve Ankara dışından gelenler içindeki payı, il,
  şehir dışı / Ankara’daki doz, şehir dışı gün, teyit oranı (gün içi “Yapıldı”; gelecek dozlar hariç). Tablolar: dönemlere,
  ile, toplama hastanesine, takip personeline göre; donör listesi (Excel’de ayrı sayfa). Süreci duran donörler sayılmaz.
  “Şehir dışında aşılananları işaretle” listesi, dönemde aşıya başlayan Ankara dışı donörleri tek dokunuşla işaretler
  (geçmiş donörler için).

## Son izlem görevleri

Son izlem toplamadan 20 gün sonradır (formda elle de girilir). Her donörde üç görev vardır (`DT.izlem`):
**donör ile görüşme** son izlemden 10 gün önce; son izlemden sonra **sonucun hastane ile paylaşılması** ve **evrak arşivi**.
Görevler sağlık kontrolüne bakan personeldedir (`pers[1]`).

- İşaretler `state.izlem[donörId] = { g, p, a }` (işaretlenen gün). Ayarlar `settings.izlem = { once, bas }`: görüşme kaç gün önce
  (varsayılan 10) ve görev tutulan ilk son izlem tarihi (varsayılan 01.12.2026; daha önceki son izlemler listeye ve istatistiğe
  girmez, geçmiş donörler için daha eski tarih seçilir). Süreci duran donörler sayılmaz.
- TAKİP › Son İzlem Takip: Yapılacak (görüşme günü gelen, bugün son izlemi olan, son izlemi geçip paylaşılmayan ya da
  arşivlenmeyen), Yaklaşan, Tamamlanan (son 30 gün). Görüşme / Paylaşım / Arşiv düğmesi bugünün tarihini yazar; işaretli
  düğmede tarih düzeltilir ya da işaret kalkar; son izlem geçtiyse görüşme günü sorulur. Paylaşım ve arşiv son izlemden önce
  kapalıdır; son izlemden 7 gün (`DT.IZLEM_GEC`) sonra hâlâ bekleyen iş kırmızıdır.
- Donör sayfasında aynı düğmeler; Takvim’de görüşme günü, son izlem günü ve ertesi gün “SONUÇ PAYLAŞIMI · EVRAK ARŞİVİ”
  (`DT.izlemTakvim`, pembe). MİHMANDARLIK’ta TAKİP düğmesinde ve Ana Sayfa’da bekleyen iş sayısı. Çalışma Programı değişmez.
- Excel’den içe aktarmada işaretler ve ayarlar yeni kayıtlara bağlanır (yedekten yüklemede yedektekiler geçerlidir);
  şehir dışında aşı işareti de aynı biçimde korunur. Donör silinince işaretleri de silinir.
- **İstatistik:** DASHBOARD › Son İzlem (ve Raporlar › Son izlem raporu; `sonIzlemRaporu`). Dönem son izlem tarihine göredir.
  Göstergeler: donör, görüşme / paylaşım / arşiv yapılma oranı (zamanı gelenlerde), zamanında görüşme, ortalama görüşme ve
  paylaşım günü, bekleyen görev. Tablolar: dönemlere göre, görüşme (zamanında, geç, bekliyor, yapılmadı), son izlemden sonra
  (0–1, 2–3, 4–7, 8+ gün), takip eden personel, hastane, bekleyen görevler ve donör listesi (Excel’de ayrı sayfa).
  `tests/sonizlem.js` ve `tests/ui28.js` sınar.

## Donör süreci (eşleşmeden sona)

TAKİP › Donör Süreci her donörün hangi aşamada olduğunu gösterir: **Eşleşme → Sağlık kontrolü → Aşı (ya da hastane yatış) →
Toplama → Son izlem → Paylaşım ve arşiv** (`DT.SUREC`, `DT.surec`, `DT.surecListe`).

- Eşleşme bağı: donör numarasının (T + 14 rakam) ilk 12 rakamı eşleşme kaydının Bağışçı Unit No’su ile aynıdır (`ES.unitAnahtar`).
  Bir bağışçının birden çok talebi varsa sağlık kontrolünden (yoksa toplamadan, o da yoksa bugünden) önceki 365 gün içindeki en son
  talep alınır; yoksa sonraki ilk talep (`ES.donorKaydi`). Eşleşme tablosu yüklü değilse eşleşme adımı “yüklenmemiş” der.
- Eşleşme aşamasında son 90 günde talebi olan, numunesi alınan ya da beklenen, sonucu girilmemiş ya da rezerve olup henüz Donör
  Takip kaydı açılmamış eşleşmeler görünür (`ES.surecAdaylari`; devredilenler hariç). Dokununca eşleşme kaydı açılır.
- Aşama sırası: ilk bitmemiş aşama. Sağlık kontrolü günü geçince ya da toplama gelince biter; aşı son aşı gününden sonra; toplama
  ertesi gün; son izlem ertesi gün; paylaşım ve arşiv iki işaret de girilince (görev tutulmayan eski son izlemlerde son izlemden
  sonra) biter.
- **Süreci biten** düğmesi: süreci tamamlanan bütün donörler; dönem seçilir (bu ay, geçen ay, son 3 ay, bu yıl, geçen yıl, tümü
  ya da tarih aralığı; düğmelerde her dönemin sayısı), liste süreç sonu tarihine göre aylara ayrılır. Süreç sonu: evrak arşivi
  (görev tutulmayan eski son izlemlerde son izlem günü). Satırda toplama, son izlem, arşiv tarihleri ve sürecin kaç günde bittiği;
  altta o dönemde bitenlerin süreleri (eşleşme talebi / sağlık kontrolü → süreç sonu dahil). **Süreci duran** düğmesi aynı dönem
  seçimiyle, yapılmış son işin tarihine göre (`DT.surecListe` `tamamGun` / `durduGun`: null → hepsi; `r.kapanis`). Süreci duranda
  durma günü bilinmediği için geçmiş sağlık kontrolü yapılmış, sonrası (aşı, toplama, son izlem, arşiv) yapılmamış sayılır.
- Sayfada aşama kutuları (dokununca yalnız o aşama), personel süzgeci (sağlık kontrolüne bakan), her donörde 6 parçalı çubuk ve
  sıradaki iş; altta son 12 ayda toplananların süreleri (eşleşme talebi → numune → sağlık kontrolü → toplama, son izlem → arşiv;
  ortalama ve ortanca, `DT.surecSureler`).
- Donör sayfasındaki “Süreç · eşleşmeden sona” bölümü bütün adımları tarihleriyle gösterir (eşleşme talebi, devir, konfirmasyon
  numunesi, sonuç, sağlık kontrolü, IDM, aşı / şehir dışı dozlar, toplama, ürün taşıma, son izlem görüşmesi, son izlem, paylaşım,
  arşiv). Eşleşme kaydının sayfasında da bağışçının Donör Takip kaydına bağlantı vardır.
- Rapor: Raporlar › Donör süreci raporu (`surecRaporu`): bugünkü durum, aşamalara göre sayılar, dönemde toplananların süreleri,
  aylara ve toplama hastanesine göre, dönemde süreci biten donörler (aylara göre, süreler); Excel’de Donörler, Süreci bitenler ve
  Eşleşme aşaması sayfaları. `tests/surec.js`, `tests/ui30.js` ve `tests/ui31.js` sınar.

## İptal · red · erteleme (süreç durma) istatistiği

DASHBOARD › **İptal · Red · Erteleme** (`/dash/durma`; TAKİP › Donör Süreci › Süreci duran’dan ve Dashboard’dan da açılır) ve
Raporlar › İptal · red · erteleme raporu (`durmaRaporu`, PDF ve Excel). Süreci duran: açıklamasında iptal, red, ertele, vazgeç ya
da hasta ex geçen donörler (`DT.durmaBayrak`).

- Bir donörde tek durum sayılır (`DT.durmaDurum`): hasta ex > vazgeçme > red > erteleme > iptal (“3 AY GEÇİCİ RED · SÜREÇ İPTAL” → red).
  Kaynak (`DT.durmaKaynak`): hasta, bağışçı (red ve vazgeçme), nakil merkezi, ülke, belirtilmemiş. Red ve erteleme süresi
  (`DT.durmaSure`, `DT.DURMA_SURE`): “3 AY”, “6 HAFTA”, “2 YIL”, “KALICI / SÜRESİZ”.
- **Durma tarihi** (`d.durTarih`, 1.0.56+): durum Süreç durumu ekle / Mailden durum ekle ya da donör formunda açıklamaya yazılınca o
  gün (ya da seçilen “Durma tarihi”) saklanır, durum silinince silinir (`DT.durTarihAyarla`). Daha önce durmuş kayıtlarda tarih yoktur;
  yapılmış son iş (çoğunlukla sağlık kontrolü) kullanılır (`DT.surecKapanis`, Donör Süreci › Süreci duran ile aynı). Excel’de yoktur:
  Excel’den içe aktarmada yeni kayıtlara bağlanır. Durma tarihinden sonraki sağlık kontrolü yapılmamış sayılır.
- Göstergeler: süreci duran, durma oranı (duran / duran + toplama gerçekleşen), toplama gerçekleşen, eşleşme aşamasında duran, sonra
  yeniden sürece giren (aynı donör numarasıyla sonra açılan kayıt), iptal, red, erteleme, vazgeçme, hasta ex; önceki dönemle karşılaştırma
  (önceki dönem ilk donör kaydından önceyse donör göstergeleri karşılaştırılmaz).
- Bölümler: durum ve kaynak (çapraz tablo), red ve erteleme süreleri, yeniden sürece girenler, dönemlere göre (yığılmış sütun), durduğu aşama
  (`DT.durmaAsama`: sağlık kontrolünden önce / sonra, aşı sürecinde, toplama günü; son ikisi yalnız tarihi kayıtlılarda), toplama hastanesi,
  nakil merkezinin şehri ve en az 2 donörü duran nakil merkezleri, yöntem, ikamet; listeler (Excel’de “Süreci duran donörler” ve “Eşleşme
  aşamasında duran” sayfaları; PDF’te isteğe bağlı yalnız donörler).
- Eşleşme aşamasında duran (eşleşme tablosu yüklüyse): Donör Takip kaydı açılmamış bağışçıların eşleşme kaydında Durum = Bağışçı Vazgeçti,
  Sistem İnaktivasyonu, Bağışçı Kaynaklı İnaktivasyon / İptal, Nakil Merkezi Red, Hasta Ex (talep tarihine göre, büyük / küçük harf
  duyarsız; devrettiklerimiz hariç), nedenleriyle. Genel dashboard raporunda da özeti vardır. `tests/durma.js` ve `tests/ui34.js` sınar.

## Gelen programı al (ikinci telefon)

Programı başka bir telefon hazırlıyorsa, o telefonun WhatsApp’la gönderdiği Çalışma Programı bu telefona aktarılabilir
(`js/programal.js`): Çalışma Programı › **Gelen programı al**.

- **Ekran görüntüleri:** mesaj uzunsa WhatsApp’ta önce “Devamını oku”ya dokunun; başlıktan İYİ ÇALIŞMALAR’a kadar 2–3 ekran
  görüntüsü alıp hepsini birlikte seçin (ya da galeriden Paylaş › Donör Takip). Yazı telefonda ML Kit ile okunur; görüntüler
  ekranda kaydırma sırasına göre birleştirilir, satır sonunda bölünen donör satırları yeniden birleştirilir.
- **Metin:** mesajı basılı tutup Kopyala, sonra **Kopyalanan mesajı al** (ya da metni yapıştırın). Birden çok mesaj kopyalanırsa
  “[17:05, 03.12.2026] Ad:” önekleri atılır.
- Personel başlıkları, görev satırları (sağlık kontrolü, aşı sabah/akşam, toplama, yatış), ek konsültasyon, ek görev, notlar ve
  ürün taşıma satırları bu telefondaki o günün görevleriyle eşleştirilir (hasta kodu / donör no / ad; OCR hatalarına dayanıklı).
  Önizlemede değişecek atamalar, eklenecek ek işler ve notlar işaretli gelir; bu telefonda olmayan donörler ve personel
  listesinde olmayan kişiler ayrıca gösterilir. Yalnız işaretli satırlar yazılır; sonra **Geri al** ile önceki hâle dönülür.
- OABKM satırının altındaki işler personel atanmamış sayılır (bu telefonda atama kaldırılır); altındaki personel adları ve sabit
  satır 2 iş ya da not sayılmaz (başlığın hemen altında ya da 1.0.36’daki gibi işlerden sonra olabilir). Bu telefonun OABKM
  listesi kendi verisinden hesaplanır.
  Eski sürümlerin “PERSONEL ATANMAMIŞ” başlıklı metni de okunur. “AŞI (SABAH-AKŞAM)” satırı sabah ve akşam aşısını aynı kişiye yazar.
- Notlar o güne not olarak (`planNotlar`, `kaynak: 'wa'`) yazılır. Aynı program yeniden alınırsa yalnız farklar gelir; önceki
  aktarımdan kalıp artık programda olmayan notlar silinmek üzere önerilir. Kullanıcının kendi notlarına dokunulmaz.
- Ürün taşıma satırı personel başlığının altındaysa (1.0.55+; boş satırdan sonra değil, elle yazılmışsa adın hemen altında boş
  satır olabilir) taşıyan o kişidir ve sonraki ad(lar) diğer bölge personelidir; okuma bölümün sonuna atlamaz. En alttaki eski
  biçim (`… ÜRÜN TAŞIMA (PERSONEL)`) değişmeden okunur. Diğer bölge personeli farklıysa “Diğer bölge personeli” bölümünde önerilir
  (bölümün içindeki adsız satır “kaldırılır”; en alttaki adsız satır bu telefondakine dokunmaz). İki telefon da 1.0.55+ olmalı.

## Ürün taşımada diğer bölge personeli

Ürün taşımada birlikte çalışılan diğer bölgelerin personeli (`d.bolgePers`, programdaki yazılışıyla: “A VE B”).

- Seçim: taşıma görevinin personel düğmesi (Personel ata: üstte taşıyan bizim personel, altta bölgelere göre açılır listeler,
  birden çok kişi, listede olmayan ad; Kaydet ile) ya da donör formunda **Diğer bölge personeli (ürün taşıma) › Seç**.
  Taşımanın gittiği bölge (nakil merkezinin başlığı, Listeler › Başlık anahtar kelimesi) en üstte ve açık gelir.
- Liste: Ayarlar › Listeler › **Diğer bölge personeli** (`lists.bolgePersonel = [{ bolge, ad: [] }]`), her satıra bir bölge:
  `Antalya: AD SOYAD, AD SOYAD VE AD SOYAD` (`DT.bolgePersSatirlari` / `DT.bolgePersOku`). Varsayılan liste boştur; her merkez kendi listesini girer.
- Görünür: Çalışma Programı (yukarıda), görev kartı, donör bilgileri, TAKİP › Ürün Taşıma, donör sürecindeki ürün taşıma adımı.
- Excel’de yoktur: Excel’den içe aktarmada liste ve donörlerdeki seçim telefondakinden korunur (yeni kayıtlara bağlanır);
  yedekten yüklemede yedektekiler geçerlidir. `tests/bolgepers.js` ve `tests/ui33.js` sınar.

## Eşleşme

EŞLEŞME bölümü “YENİ EŞLEŞME TABLOSU OABKM” Excel’inden yapıldı (`js/eslesme.js`). Excel dosyası seçildiğinde ANA TABLO sayfası
okunur (Ayarlar’dan ya da Eşleşme › Excel’den yeniden al). Kayıt ve takip: Eşleşme Kayıtları (ara, süz, ekle, düzenle, sil),
Bekleyen Listesi (numune bekleyen, sonucu girilmemiş), Veri Kontrolü (istatistiğe girmeyen kayıtlar). Dashboard: Yıllık Eşleşme
(KBM/BKM), Bölge Devirleri, Hasta Türü ve Cinsiyet, Bekleyen Eşleşmeler, Numune Alım Süresi, Vazgeçme ve İnaktivasyon, Devir Vazgeçme ve
İnaktivasyon, Personel.

Devir Vazgeçme ve İnaktivasyon: devir aldığımız bağışçılar (Devir Durumu = Devreden GVM; bölge = Devreden KHBM, yıl = Talep Tarihi
yılı) için yıllara göre devir sayısı, bağışçı vazgeçme (Durum = Bağışçı Vazgeçti) ve sistem inaktivasyonu (Durum = Sistem
İnaktivasyonu) ile o yılın devirlerine oranları; seçilen yıl ya da tüm yıllar için devreden bölgeye göre tablo; nedenler (vazgeçme /
inaktivasyon türüyle) ve durum dağılımı. Eşleşme Dashboard’da grafiği, Excel’e aktarmada İstatistikler sayfasında tabloları vardır.
Hesap `ES.stats` içinde (`R.devir`); `tests/eslesme-devir.js` kayıtlardan ayrıca sayarak doğrular.
Hesaplar Excel’in formülleriyle aynıdır (COUNTIFS büyük/küçük harf ayırmaz, MATCH ayırır) ve Excel’in kayıtlı değerleriyle
karşılaştırılarak doğrulandı. Kayıtlar telefonda IndexedDB’de durur, yedeğe girer; “Excel’e aktar” ANA TABLO ve İstatistikler
sayfalarıyla .xlsx üretir.

### TÜRKÖK Bağışçı Kabul ve Ret Kriterleri: belgede arama (1.0.119)

EŞLEŞME bölümünde, “Eşleşme Kayıtları” düğmesinin altındaki **TÜRKÖK Bağışçı Kabul ve Ret Kriterleri** sayfası (`/es/kriter`; Koordinasyon’da
Eşleşme masası › Kaynak belge, `/kt/es/kriter`). Kullanıcı belgenin PDF’ini bir kez yükler; arama kutusuna hastalık, ilaç ya da durum
yazınca belgedeki ilgili bölüm **belgenin kendi metniyle**, sütun adları ve sayfa numarasıyla gelir. Uygulama yorum katmaz, karar üretmez.

- PDF’i uygulama kendisi okur (`js/pdf-oku.js`; internet ve başka kitaplık yok): yazı, konum, tablo çizgileri. İzinleri kısıtlı ama şifre
  sorulmadan açılan PDF çözülür (`js/pdf-sifre.js`); taranmış PDF ile açarken şifre isteyen PDF açık bir açıklamayla geri çevrilir.
- Belge maddelere ayrılır (`js/kriter.js`): tablo satırı (her tablonun kendi başlık satırı ve sütun adlarıyla), düz yazı maddesi, başlık;
  sayfa üst ve alt bilgisi ayıklanır, sayfaya bölünen satır birleştirilir.
- Arama Türkçeye göredir: harf ve ek fark etmez (seker = şeker, tansiyonu = tansiyon), halk arasındaki ad ile tıbbi ad birlikte aranır
  (şeker hastalığı ↔ diyabet), yazım hatasında yakın kelime bulunur ya da önerilir, soru cümlesi yazılabilir.
- Belge yalnız cihazda durur (IndexedDB `kriter`; görünümlerde ortak, yedeğe ve paylaşılan dosyalara girmez); “PDF’i paylaş” başka cihaza gönderir.

Ayrıntı: [docs/kriter-arama.md](docs/kriter-arama.md). Testler: `tests/kriter.test.js` (15 test), `tests/kriter-arayuz.test.js` (gerçek tarayıcı, 74 denetim).

### Kişi bilgileri, ilişkili kişi ve ikinci numune (1.0.115)

Eşleşme kaydında (`js/es-kisi.js`, `r.kb`) bağışçının T.C. kimlik no, doğum tarihi, cep telefonu, il, ilçe, adres, boy ve kilosu; ilişkili
kişinin ad soyadı, yakınlık derecesi, cep telefonu ve adresi. İl ve ilçe listesi `js/il-ilce.js` (81 il, 973 ilçe). Numune bölümünde numune alan
personel (`numPers`) ve ikinci numunenin nedeni (`num2`: eksik numune, lipemik, test tekrarı, 2. numune talebi) ile tarihi (`num2T`); ikinci
numune konfirmasyon numunesinin tarihini ve süreleri değiştirmez.

- T.C. no kuralıyla denetlenir (hatalıysa kaydedilmez), başka bağışçıda kayıtlıysa uyarılır; önceki eşleşmedeki bilgiler tek dokunuşla gelir.
- Kişi bilgileri cihazda ve yedekte durur. Bölge bildirimine, merkez veritabanına, Power BI’a ve raporlara yazılmaz; Excel’e yalnız aktarırken
  işaretlenirse ayrı sayfada yazılır. Değişiklik Kaydı’nda T.C. no’nun son 4 hanesi görünür. Doğum yılından yalnız yaş hesaplanır.

Testleri: `tests/es-kisi.test.js`, `tests/veri-guvenligi.test.js` 10. bölüm.

### Red durumu, kan grubu, doğum ve düşük, KHBM (1.0.130)

Eşleşme kaydında her bağışçının kan grubu, kadın bağışçının doğum ve düşük sayısı, hastanın yaşı (Erişkin, Pediatrik). Sonuç vazgeçme, iptal ya da
inaktivasyon olunca red durumu açılır: geçici ya da kalıcı, tarih, süre (ay) ve açıklama; Tıbbi Red’de geçici / kalıcı seçmek zorunludur. Kayıt hem
sonucunda hem red durumunda görünür, toplamda bir kez sayılır.

- İstatistik: Dashboard › Eşleşme › Red Durumu, Bağışçı Bilgileri, Hasta Türü ve Yaşı; Eşleşme raporu, Excel, Power BI (red durumu, bitişi).
- Ekranda, raporda ve Excel’de GVM yerine KHBM yazar; saklanan değer değişmez, eski dosyalar da okunur.
- Kartlarda tarihler eskiden yeniye sıralanır.
- Kan grubu, doğum / düşük ve red açıklaması cihazda ve yedekte durur; bildirime, veritabanına ve Power BI’a yazılmaz.

Ayrıntı: [docs/es-red.md](docs/es-red.md). Testleri: `tests/es-red.test.js`, `tests/es-red-arayuz.test.js`.

### Sonuç: Vazgeçme ve Sistem İnaktivasyonu alt başlıkları (1.0.135)

- Durum’da üç bağışçı kaynaklı sonuç tek başlıktır: **Vazgeçme** (18 alfabetik neden). **Sistem İnaktivasyonu** seçilince kendi 7 nedeni çıkar.
- **Kamuoyu Olumsuz Etkileri** seçilince sebep yazılır; sebepler Dashboard › Eşleşme › Vazgeçme’de, raporda ve Excel’de sayılır. **Vefat** doğrudan Kalıcı Red’dir.
- Eski kayıtların yazılışı değişmez, yeni adlarıyla gösterilir ve sayılır. Koordinasyon ve Türkiye sayfaları da
  tek başlıkla sayar (1.0.136); Excel’in Vazgeçme özetiyle fark “Bağışçı Kaynaklı İnaktivasyon” kayıtları kadardır.
- Bağışçı kaynaklı yazılmış ama nedeni Tıbbi Red olan kayıt Sistem İnaktivasyonu sayılır (1.0.137).

Ayrıntı: [docs/es-neden.md](docs/es-neden.md). Testleri: `tests/es-neden.test.js`, `tests/es-neden-arayuz.test.js`.

### T.C. Kimlik No ile kişi (1.0.116)

`js/tckn.js` (TK). Bağışçının T.C. no’su Türkiye dosyalarının kimlik no sütunundan (2026 eşleşme tablosu, Mihmandarlık çalışma kitabı, veri kaynağının
BAĞIŞÇI sayfası) okunur ve satırın yanında `T.tc`’de durur; sütunun kendisi gizli kalır. Kurala uymayan numara alınmaz.

- **Kayda gelir**: kurulum paketi, Türkiye tablosu ya da veri kaynağı alınınca bölgenin eşleşme kaydında boş olan T.C. no ve doğum tarihi dolar.
- **Bilgi doldurur**: formda kayıtlı bir numara yazılınca kişinin bilgileri boş alanlara gelir (`KB.kisiBul`).
- **Kişiyi tanır**: T.C. no’su aynı olan kayıtlar, bağışçı numaraları farklı olsa da aynı kişidir (`ES.kisiAnahtari`, `DT.TC_NO`).
- **Görünür ve aranır**: Donör Kartı (bölge ve Koordinasyon), izin belgesi, kayıt ve kart listelerinin araması.
- **Gitmez**: Power BI, Türkiye istatistikleri, bölge bildirimi, paylaşılan metinler. PostgreSQL’de yalnız kısıtlı tabloya, seçenekle gider (model 3). Değişiklik Kaydı’nda son 4 hane.
- **Geldi mi (1.0.117)**: yükleme penceresinde, Veri kaynağı sayfasında ve bölgede Excel aktarma sayfasında kaç kayıtta olduğu yazılır; gelmediyse
  nedeni (`TK.durum`, `TK.durumYazi`): sütun yok, boş, gizlenmiş (yıldızlı), hatalı.
- **Kendiliğinden tamamlanır**: kaynak 1.0.115 ve öncesiyle yüklenmişse numaralar cihazda saklı özgün dosyadan okunur (`vkTcTamamla`); saklı değilse
  “Yalnız T.C. Kimlik No’ları dosyadan al” (`vkTcAl`). Veritabanından alınca numaralar veritabanından gelir (model 3); orada olmayanlar için cihazdakiler kalır.
- **Bölgede kişi numarasıyla**: kaynakta eşi olmayan eski kayıtlar da dolar; eşleşme kaydı başka bölgede olan donörün numarası `esData.kimlik`’te durur.

### Mükerrer donör ve çok eşleşmeli hasta (1.0.85)

Aynı bağışçıya yeniden eşleşme gelebilir (mükerrer); bir hastaya da birden çok eşleşme gelebilir. Hesap `ES.mukerrer` (eslesme.js):

- **Aynı bağışçı** = aynı Bağışçı Unit No (ilk 12 rakam; rakamı eksikse yazıldığı gibi). Ad soyadla eşleştirme yapılmaz (adaş olabilir).
- **Hasta Kodu** (yeni alan, `hasta`): eşleşmenin yapıldığı hastanın TÜRKÖK kodu; Donör Kayıt’taki hasta koduyla aynı yazılır (harf ve boşluk
  fark etmez). Excel’de ANA TABLO’nun son sütunu; başlığıyla bulunur, eski tabloda yoksa uygulamadaki kod korunur (`ekKoru`).
  **TC kimlik numarası yazılmaz**: 11 rakamlı değer formda kaydedilmez, Excel’den alınmaz (`ES.hastaSorun`).
- **Mükerrer donör**: birden çok eşleşmesi olan bağışçı. **Çok eşleşmeli hasta**: aynı hasta koduyla birden çok eşleşme (birden çok bağışçı
  ya da aynı bağışçıdan yeni talep). **Çift kayıt**: aynı bağışçı aynı talep tarihiyle iki kez girilmiş; ikisinin de hasta kodu yazılı ve
  farklıysa çift sayılmaz. Çift kayıtların fazlası eşleşme sayılmaz.

Ekranlar:

- **Kayıt formu**: Unit No’nun altında bağışçının öbür eşleşmeleri (talep, sonuç, numune, neden; satıra dokununca kaydın özeti açılır,
  sayfa değişmez) ve önceki konfirmasyon numunesinin tarihi; Hasta kodu’nun altında hastanın öbür eşleşmeleri ve bağışçı sayısı. Hasta kodu
  boşsa Donör Takip’teki sürecin kodu önerilir. Aynı bağışçı aynı talep tarihiyle kaydedilirken “Çift kayıt olabilir” diye sorar.
- **EŞLEŞME › Mükerrer ve Çoklu** (`/es/mukerrer`): dört kutucuk ve üç liste (Mükerrer donör, Çok eşleşmeli hasta, Çift kayıt), arama,
  süzgeçler, yıllara göre mükerrer eşleşme tablosu. “Hasta kodlarını al”: hasta kodu boş olan ve bağışçısının Donör Takip’te süreci bulunan
  eşleşmelere sürecin hasta kodunu yazar (onayla; yazılı kodlar değişmez; Personel görünümünde yok).
- **Kayıt listesi**: “Mükerrer · 2. eşleşme”, “Hasta … · 3 eşleşme”, “Çift kayıt?” rozetleri; Mükerrer donör ve
  Çok eşleşmeli hasta süzgeçleri; arama hasta kodunu da arar. **Veri Kontrolü**’nde çift kayıt kuralı. **Dashboard › Eşleşme › Özet**’te kart.
- **Hasta Kartı**: hasta koduyla yazılmış eşleşmeler de listelenir (Donör Takip süreci açılmamış bağışçılar dahil).
- **Donör–eşleşme bağı** (`ES.donorKaydi`): donörün hasta kodu yazılıysa süreç önce aynı hasta kodunu taşıyan eşleşmeye bağlanır; başka bir
  hastanın kodu yazılı eşleşmeye bağlanmaz. Kodu boş eşleşmelerde kural eskisi gibidir.
- **Donör Süreci’nde eşleşme aşaması** (`ES.bagliEsler`, `ES.surecAdaylari`): eskiden bağışçının herhangi bir Donör Takip kaydı varsa eşleşmesi
  “süreci açılmış” sayılırdı; daha önce bağış yapmış bir bağışçının **yeni eşleşmesi** eşleşme aşamasında görünmüyordu. Artık yalnız bir sürece
  bağlanmış eşleşme dışarıda kalır; yeni eşleşme Takip › Donör Süreci’nde, Dashboard › Süreç › Aşamalar’da ve raporlarda eşleşme aşamasında sayılır.
  İptal · red · erteleme raporunda da eski süreci olan bağışçının eşleşme aşamasında duran yeni eşleşmesi sayılır.
- **Dışa aktarma**: Excel’e aktarınca Hasta Kodu sütunu, İstatistikler’de mükerrer göstergeleri ve “Mükerrer ve Çoklu” sayfası gelir. Eşleşme
  raporunda “Mükerrer ve çoklu eşleşme” tablosu. Power BI `Eslesme` tablosunda yalnız sayılar vardır (Bağışçının Eşleşme Sırası / Sayısı,
  Hastanın Eşleşme Sayısı, Çift Kayıt); **hasta kodu Power BI’a ve merkez paketine yazılmaz**.

### Eşleşmede sonuç (Durum) uyarısı yok (1.0.92)

Sonuç (Durum) boş kalan eşleşme için uyarı verilmez; sonuç yalnız girilince görünür:

- **Kartlarda** (Eşleşme Kayıtları, Bekleyen Listesi, Mükerrer ve Çoklu, Donör ve Hasta Kartı’ndaki eşleşmeler, Donör Süreci’nde eşleşme
  aşaması, kayıt formundaki “öbür eşleşmeler”) sağ üstteki sonuç rozeti yalnız Durum girilmişse çıkar (`esDurumPill`). Eskiden boşken
  kırmızı “Sonuç girilmemiş”, “Beklemede” ya da “Durum yok” yazardı; numune durumu kendi rozetinde durur.
- **Donör Kartı** süreç adımlarında “Eşleşme sonucu” adımı ve geçmişte “sonuç: …” yalnız sonuç girilmişse yazılır (`DT.surec`, `DT.esOlaylar`).
- **Mükerrer ve Çoklu**: “Önceki sonucu girilmemiş” kutucuğu, süzgeci ve rozetleri kalktı; üçüncü kutucuk “Son 12 ayda yeni talep” oldu.
  `ES.mukerrer` içindeki `onceki` alanı yalnız hesapta durur.
- **Rapor ve Excel**: Eşleşme raporundaki “Numunesi alınan N eşleşmenin sonucu girilmemiş” uyarı bulgusu ve mükerrer tablosundaki ilgili
  satır, Excel’deki gösterge ve not kalktı. Durum dağılımı tablolarındaki “Sonuç / Durum girilmemiş” satırı istatistik olarak durur.
- Uyarı olmayan listeler duruyor: Bekleyen Listesi’ndeki “Sonucu girilmemiş” sekmesi ve Eşleşme Kayıtları’ndaki aynı adlı süzgeç.

### Personel görünümü (1.0.83)

Ayarlar’daki rol kartında **Personel** seçilince personelin adı sorulur (zorunlu) ve birim yöneticisi isterse **rol şifresi** (4–8 rakam) koyar.
Personel yalnız şunları görür:

- **EŞLEŞME**: kayıtlar, nakil planlama, izin belgesi, bekleyen listesi, veri kontrolü ve eşleşme istatistikleri (personel bazlısı hariç).
  Tablonun Excel’den alınması / Excel’e aktarılması ve istatistik başlangıç yılı kapalı.
- **MİHMANDARLIK › DONÖR KAYIT VE ARŞİV**: donör kayıt (yeni donör, PDF’ten donör, mailden iptal / erteleme), donör ve hasta kartları,
  donör raporu. Kartlarda ve donör sayfasında harcama ile yemek kartı bilgisi yok; görev ataması salt okunur.
- **Kendine atanan işler ve görevler**: **Bugün** (bugünün işleri Gün İçi Takip düğmeleriyle, yarının işleri; yalnız kendisininkiler) ve
  **Görevlerim** (`/gorevlerim`, `scrGorevlerim`): Çalışma Programı’ndaki satırları gün gün (`DT.program`, önümüzdeki 14 gün; görevi
  yoksa merkezde), şehir dışı görevlendirmeleri (Personel Mesai) ve geçmiş (son 14 gün, arşivdeki görev kayıtları). Gelen Çalışma
  Programı buradan alınabilir (atamalar güncellensin).
- **Yalnız kendi mesaisi** (**Mesaim**): `msCtx` personel listesini ve görevlendirmeleri bu kişiye süzer; özet, günlük giriş (yalnız
  kendi kartı), haftalık, aylık fazla mesai, dönem özeti ve görevlendirme (salt okunur). Mesai Ayarları, WhatsApp / ekran görüntüsü /
  Excel’den alma, ay tarihleri, rapor ve toplu Excel kapalı.

Alt sekmeler: Bugün · Görevlerim · Eşleşme · Donörler · Mesaim. Kapalı sayfa (`erisim`, `PERS_ACIK` / `PERS_KAPALI`) bölüm sayfalarında,
sekme sıralarında, bilgisayarın sol menüsünde ve Ctrl+K aramasında görünmez; adresle açılırsa “Bu sayfa Personel görünümünde kapalı”
gelir. Mali İşler, Dashboard, raporlar, planlama, takip, gün içi takip sayfası, haftalık kapanış, kalite ve doğrulama, listeler, merkez,
Türkiye geneli, veri aktarma ve yedek kapalıdır. Gün içi uyarı ve bildirimleri yalnız kendi işleri; sabah tablosu hatırlatması, Power BI
ve merkez paketi bu görünümde çalışmaz; paylaşılan dosyalardan yalnız PDF (donör kaydı) alınır, mesai mesajları alınmaz. Değişiklik
kaydında kullanıcı adı yazılmamışsa personelin adı geçer.

**Rol kilidi**: şifre konduysa Personel görünümünden çıkmak ve personelin adını değiştirmek şifre ister. Şifre hiçbir yere yazılmaz;
cihazda yalnız tuzlu ve çok turlu özeti durur (`donorTakip.rolKilit`: SHA-256, 16 bayt tuz, 4000 tur). Kurulumda bir kez gösterilen
**kurtarma kodu** (XXXX-XXXX-XXXX) da açar. 5 yanlış denemede 30 sn bekleme; her 5 yanlışta ikiye katlanır (en çok 15 dk). Birim Yöneticisi
Ayarlar’ında şifre değiştirilir ya da kaldırılır. Kilit görünümü sınırlar, veriyi şifrelemez: veriler bu cihazda olduğu gibi durur.

### Donör süreci: Numune Alındı adımı (1.0.80)

Donör süreci dört adımdır: Beklemede → Donör Randevu Alındı → **Numune Alındı** → DTL Teslim Edildi (`ES.SUREC`). Kayıtta adımın adı
saklandığından eski kayıtlar değişmez (DTL Teslim Edildi olan kayıt DTL’de kalır).

- **Numune alındı tarihi ayrı bir alan değildir:** konfirmasyon numunesinin tarihidir (`numune`, durumu “Alındı” iken; `ES.numuneAlT`).
  Süreçte numune adımı ve sonrasında süreç tarihi olarak kullanılır (`ES.surecNumT`, `ES.adimTarih`). Formda süreç bölümündeki
  “Numune alındı tarihi” kutusu konfirmasyon numunesi tarihine bağlıdır; birini değiştirmek ötekini değiştirir.
- **Form birlikte yürütür** (kaydetmeden önce görünür): süreç Numune Alındı ya da DTL Teslim Edildi seçilince numune durumu “Alındı”
  olur (Alınmadı / Devir tarihi numune tarihi sayılmadığından silinir; Numune Alındı seçildiyse tarih bugünle dolar). Süreç geri alınırsa
  numune alanları açılıştaki değerlerine döner. Numune durumu “Alındı” seçilince süreç Beklemede ya da Randevu Alındı’daysa Numune
  Alındı’ya geçer; “Alındı” geri alınırsa süreç eski adımına döner. Kullanıcı ötekini elle değiştirdiyse geri alma yapılmaz.
- **Tarih sırası** (kaydı engeller): numune randevudan, DTL teslim numuneden önce olamaz. **Uyum** (Veri Kontrolü’nde, kaydı engellemez):
  süreç Numune Alındı / DTL Teslim Edildi ama numune durumu “Alındı” değil; numune alındı ama süreç Beklemede ya da Randevu Alındı.
- **İstatistik** (`ES.surecTip`): açık kayıt artık üç adımda (Beklemede, Randevu Alındı, Numune Alındı; sonucu girilmemiş). Bekleme o adımın
  tarihinden; yoksa bir önceki adımınkinden, o da yoksa talepten (`acik[].bas`). Süreler: talep → randevu, randevu → numune, numune → DTL,
  talep → DTL. Aylık eğilimde numune çizgisi; `ulasan` her adım için; `yas` üç açık adım.
- **Ekranlar:** aşama şeridi dört adım (adımlar arası ortalama gün), bekleyen işler üç adım, listede “numune alındı dd.aa” rozeti, Özet’te
  altı kutu (dört adım, açık kayıt, yüksek riskli açık). Renkler tek ton açıktan koyuya, sıralı ölçek denetiminden geçti
  (`#89BFC7, #4EA0AC, #1B7783, #0F4C5C`; dolgu içi yazı her adımda ≥ 4,5:1).
- **Rapor:** süreç hunisi dört basamak, tipe göre süreç tablosunda dört adım ve ayrıca “Konf. numunesi alındı”, süreler dört aralık,
  “Süreç ve Tip” sayfasında numune alındı tarihi. Power BI’da ayrı sütun gerekmez (Eslesme: Numune Tarihi ve Numune Durumu).

### Donör izin belgesi (1.0.79)

Nakil planlama satırının ⋯ menüsünde **İzin belgesi hazırla** (`/es/izin/<kayıt>/<satır>`, `scrEsIzin`): bağışçının iş yeri ya da
okulu için izin talebi, TÜRKÖKİS’teki DONÖR İZİN BELGESİ penceresinin düzeniyle.

- **Donör için izin belgesi** (`ES.IZIN_D`): İzin alınacak yer, izin alınacak makam/kişi, muayene izin başlama ve bitiş tarihi,
  GCSF ve ürün toplama izin başlama ve bitiş tarihi, adres, telefon. **Refakatçi** (`ES.IZIN_R`): başta ad soyad, sonra aynı alanlar;
  “Donörün tarihlerini al” donörün dört tarihini refakatçiye kopyalar. Etiketler büyük harf ve iki noktayla; bilgisayarda iki sütun.
- **Veri:** plan satırında `p.izin = { d: {…}, r: {…}, t }` (tarihler Excel gün sayısı). Refakatçi adı yoksa refakatçi bilgisi
  saklanmaz. Satırın kopyası izin belgesini almaz. Satırda “İZİN” etiketi, ⋯ menüsünde “İzin belgesi: Hazır (· refakatçi ile)”.
- **Doldurma:** yeni belgede muayene izni planın muayene gününden gelir. Bağışçının önceki bir izin belgesi varsa (`ES.izinSon`)
  izin alınacak yer, makam, adres, telefon ve refakatçi oradan gelir; G-CSF tarihleri boş kalır.
- **Denetim** (`ES.izinDenetle`): bitiş başlamadan önce olamaz; yıl 2000–2100. Bitişi boş izin tek gün sayılır (`ES.izinGun`, iki gün dahil).
- **PDF** (`RP.izinBelgesi` → `PDFR` `belge` bloğu): izin alınacak yere hitaben resmî yazı; kırmızı üst şerit, Türk Kızılay ve birim,
  tarih, makam/yer/adres/telefon, metin, izin tablosu (başlama, bitiş, gün), sağda imzalayan (Ayarlar › Raporlar’daki onaylayan, yoksa
  hazırlayan) ve imza/kaşe yeri. Donör için bir sayfa, refakatçi adı varsa ikinci sayfa. Kapak ve alt bilgi yok; T.C. kimlik numarası yazılmaz.
- **Excel:** Nakil Planlama sayfasında Giriş’ten sonra 17 sütun (`ES.IZIN_SUTUN`: Donör … ve Refakatçi …); geri alınınca belge satıra döner.
- **Power BI:** `NakilPlan` tablosunda “İzin Belgesi” (Evet/Hayır). **Nakil raporu:** satır tablosunda “İzin belgesi” sütunu.
- **Değişiklik Kaydı:** nakil planlama özetinde izin belgesi sayısı ve son giriş.

### Nakil planlama (1.0.77)

**EŞLEŞME › Nakil Planlama** (`/es/nakil`, `scrEsNakil`), TÜRKÖK’teki NAKİL PLANLAMA tablosunun düzeniyle: İŞLEM YAPAN (Aferez
Merkezi, Bakanlık, Kızılay), MUAYENE TARİHİ, 1., 2. ve 3. MUAYENE TARİHİ, HÜCRE KAYNAĞI (Periferik Kök Hücre, Kemik İliği), AFEREZ İLİ,
1. AFEREZ İLİ (`ES.NP_ALANLAR`). Değerler büyük harfle yazılır; uzun başlık ve değerler alt satıra geçer.

- **Veri:** eşleşme kaydının planları `r.nakil` dizisindedir: `{ id, yapan, muayene, m1, m2, m3, hucre, il, il1, iptal, not, t, d }`
  (tarihler Excel gün sayısı; `t` giriş, `d` son değişiklik, ms). İşlem yapan ve hücre kaynağı listedeki adla (`ES.npYapanAd`,
  `ES.npHucreAd`), il 81 ilin adıyla (`ES.npIl` → `HR.ilAd`; “Afyon” → AFYONKARAHİSAR) saklanır.
- **Güncel plan** (`ES.npSon`): kaydın iptal edilmemiş satırlarından en son girileni. Yeni satır (`ES.npYeni`) güncel plandan
  doldurulur, işlem yapan Kızılay. Sıra (`ES.npSirala`): muayene tarihi yeniden eskiye, aynı günde son girilen üstte.
- **Tablo:** başlık satırının solunda yeşil + (yeni satır; bölüm sayfasında önce eşleşme kaydı seçilir) ve sarı ⟳ (süzgeçleri
  temizler). Altında süzgeç satırı: yazı süzgeci içinde geçeni (büyük/küçük harf fark etmez), tarih süzgeci o günü gösterir; süzerken
  yalnız tablo gövdesi yenilenir. En sağda ⋯ menüsü: satırın bilgileri, düzenle, kopyala (aynı değerlerle yeni satır), iptal et /
  geçerli yap, sil (onaylı). İptal edilen satır silinmez: pembe zemin, koyu kırmızı yazı (6,7:1) ve “İPTAL” etiketiyle kalır.
- **Bölüm sayfası:** kutucuklar (planı olan bağışçı, geçerli satır, yaklaşan muayene, iptal edilen satır; dokununca süzer) ve sekmeler
  (Tümü, Geçerli, Yaklaşan muayene, İptal edilen). Yaklaşan muayene: her bağışçının güncel planı, muayene tarihi bugün ya da sonra,
  en yakını üstte. Bağışçı sütunu sabittir; adına dokununca eşleşme kaydı açılır. PDF ve Excel: Nakil planlama raporu.
- **Kayıt sayfası:** formun üstünde o bağışçının Nakil planlama kartı (aynı tablo, satır numaralı, güncel plan etiketi). Plan eklenince
  yalnız kart yenilenir; formda kaydedilmemiş değişiklik varsa kaybolmaz.
- Eşleşme Kayıtları’nda güncel planın muayene günü kaydın altında görünür.
- **Excel:** Eşleşme tablosu Excel’e aktarılınca planlar “Nakil Planlama” sayfasına yazılır (Unit No, ad, talep tarihi, sütunlar,
  durum, not, giriş zamanı saniyesiyle). Bu sayfası olan dosya geri alınınca satırlar kayıtlarına Unit No + talep tarihiyle bağlanır
  (`npOku`); kaydı bulunamayan satır alınmaz, onay penceresinde sayısı yazılır. Excel’den yeniden alırken dosyada planı olmayan
  kayıtların uygulamadaki planları korunur (`ES.ekKoru`); planı olan kayıt yeni dosyada yoksa uyarılır.
- **Rapor** (`RP` `nakil`, Raporlar’da da): dönem muayene tarihine göre (yoksa 1. muayene tarihi); geçerli satır, planı olan bağışçı,
  yaklaşan muayene, iptal; hücre kaynağı, aferez ili, işlemi yapan tabloları; yaklaşan muayeneler ve bütün satırlar.
- **Power BI:** `NakilPlan` tablosu (Eşleşme No ile Eslesme’ye bağlanır; İptal ve Güncel Plan sütunları; not yalnız kişisel veri açıkken).
- **Değişiklik Kaydı:** “Nakil planlama” alanı okunur özetle yazılır (satır sayısı, iptal, güncel plan: işlem yapan, muayene, il).
- Yedek dosyası eşleşme verisini olduğu gibi aldığından planlar yedekte vardır.

### Donör süreci, donör tipi ve görüş (1.0.74)

Eşleşme kaydının formunda “Donör süreci ve tipi” bölümü vardır (Konfirmasyon numunesi ile Sonuç arasında):

- **Donör süreci**: Beklemede → Donör Randevu Alındı → DTL Teslim Edildi (`ES.SUREC`; 1.0.80’de DTL’den önce Numune Alındı eklendi, yukarıya bakın). Yeni kayıt Beklemede açılır. Adım seçilince o
  adımın tarihi bugünle dolar, değiştirilebilir (Randevu alındı tarihi, DTL teslim tarihi). Adım geri alınırsa ulaşılmamış adımın
  tarihi silinir. Tarih sırası yanlışsa (DTL teslim randevudan ya da talepten önce, DTL teslim bugünden ileri) kayıt saklanmaz.
- **Donör tipi**: Düşük Riskli, Orta Riskli, Yüksek Riskli (`ES.TIP`).
- **Görüş**: bağışçıyla ilgili değerlendirme (serbest metin). Notlar alanı ayrıca durur.

Kayıt listesinde süreç ve tip rozet olarak görünür, iki süzgeçle süzülür; arama görüş metninde de arar. Değişiklikler Değişiklik
Kaydı’na alan adıyla yazılır. Veri Kontrolü’nde yeni kural: süreç tarihi hatalı ya da süreç / tip listede olmayan değerle yazılmış kayıt.

**Dashboard › Eşleşme › Süreç ve Tip** (`ES.surecTip`, `scrEsSurec`), aşama aşama okunur (1.0.75):

1. Göstergeler: süreci izlenen eşleşme, açık kayıt, yüksek riskli açık, DTL’ye teslim oranı, talepten DTL teslime ortalama gün, bu ay
   DTL’ye teslim.
2. **Süreç aşamaları** şeridi: her adımda kaç kayıt olduğu ve payı, kaçının açık olduğu, açıkların ortalama ve en uzun bekleme süresi,
   yüksek riskli sayısı; adımlar arasında ortalama gün (talepten randevuya, randevudan DTL teslime). Altında randevuya ulaşan ve
   DTL’ye teslim edilen oranı.
3. **Bekleyen işler**: açık kayıtların bekleme süresine göre dağılımı (0–7, 8–14, 15–30, 31–60, 61+ gün; yığılmış sütun ve tablo)
   ve açık kayıtlar listesi (yüksek riskli ve en uzun bekleyen üstte).
4. **Aylık eğilim**: randevu alınan ve DTL’ye teslim edilen, çizgi grafik; yıl seçilmediyse son 12 ay. Tablosu açılır.
5. **Donör tipi**: risk dağılımı (dilimli çubuk), tipe göre süreç (dilimli çubuklu liste ve tablo), tipe göre sonuç (numune, nakil,
   vazgeçme; oranlarıyla).
6. **Merkez ve personel**: KBM ve ilgilenen personel başına süreç dağılımı, DTL’ye teslim oranı, talepten ortalama gün, yüksek
   riskli açık; süreç ve tip tabloları.
7. Talep yılına göre tablolar.

Talep yılı süzgeci vardır; **PDF rapor** ve **Excel rapor** seçilen yılın Eşleşme raporunu üretir (rapora süreç hunisi ve tip
çubukları eklendi). Kapsam öteki eşleşme istatistikleriyle aynıdır: talebi başlangıç yılından bugüne olan, devretmediğimiz
eşleşmeler. Açık kayıt: süreci Beklemede ya da Donör Randevu Alındı olan, sonucu (Durum) girilmemiş eşleşme. Bekleme süresi:
Beklemede talepten, Randevu Alındı randevu tarihinden (yoksa talepten) bugüne. Oranlar süreci / tipi girilmiş kayıtlara göredir;
girilmemişler ayrıca yazılır. Aynı sayılar Eşleşme Özet’te bir kartta, Yönetici Özeti’nde dört kutuda, Eşleşme raporunda (“Donör
süreci ve tipi” bölümü ve Excel’de “Süreç ve Tip” sayfası), Excel’e aktarmanın İstatistikler sayfasında ve Power BI’ın Eslesme
tablosunda da vardır.

Grafik bileşenleri (`asamaSeridi`, `dilimCubuk`, `dilimListe`): süreç adımları sıralı olduğu için tek renk, açıktan koyuya; risk tipi
yeşil / turuncu / kırmızı ve hep adıyla birlikte. Renkler renk körlüğü denetiminden geçirildi; yazılar yazı renginde, dolgu içindeki
yazı dolgunun parlaklığına göre koyu ya da beyaz.

Excel: ANA TABLO’nun sonuna beş sütun eklenir (Donör Süreci, Randevu Alındı Tarihi, DTL Teslim Tarihi, Donör Tipi, Görüş). İçe
aktarmada bu sütunlar yalnız başlığıyla bulunur; eski tabloda yoktur, sorun olmaz. Tabloyu Excel’den yeniden alınca uygulamada
girilen süreç, tip ve görüş korunur (`ES.ekKoru`): aynı kayıt = aynı Bağışçı Unit No + aynı talep tarihi; Excel’de boş gelen alan
uygulamadaki değeriyle kalır, Excel’de dolu olan Excel’den alınır. Dosyada bulunmayan kayıtlar onay penceresinde sayıyla bildirilir.
`tests/es_surec_birim.js` hesabı ve Excel gidiş dönüşünü, `tests/ui44.js` ekranları uydurma veriyle sınar.

## Personel mesai

PERSONEL MESAİ bölümü Personel_Mesai_Takip.xlsx’ten yapıldı (`js/mesai.js`). Sayfalar: Özet (bu ay ve bu hafta), Günlük giriş,
Haftalık, Aylık fazla mesai, Dönem özeti (bir ay ya da seçilen tarih aralığı), Görevlendirme, personelin ayı ve Ayarlar.
Kayıt: `state.mesai.gun[tarih][PERSONEL] = { a: [[giriş, çıkış], …], iz, n }` (dakika).

- Ay tarihleri: aylık hesap kullanıcının belirlediği tarihlerle yapılır. Kural: ayın N’i – ertesi ayın N−1’i (varsayılan 20’si – 19’u)
  ya da takvim ayı; ay adı dönemin başladığı ya da bittiği ay. Her ayın başlangıç–bitiş tarihi ayrıca elle değiştirilebilir
  (`mesai.aylar['2026-11'] = { bas, bit }`); aylar arasında boşluk ya da çakışma varsa uyarılır. Aylık fazla mesai, Dönem özeti,
  ana sayfa, personelin ayı, rapor ve Excel’e aktarma bu ayları kullanır.

- Günlük giriş: günde 4 aralığa kadar giriş–çıkış (“0830”, “8.30”, “17:30” yazılabilir; 4 hane yazınca sonraki kutuya geçer),
  tam gün ya da saatlik izin, not; saat yazıldıkça kaydedilir. “08:00–17:00” düğmesi standart mesaiyi yazar; girilmemiş herkese ya da
  haftanın boş iş günlerine standart mesai tek dokunuşla yazılır.
- Kurallar Excel’deki gibidir: aralık çıkışı girişten önceyse ertesi gün (00:00–00:00 = 24 saat); hafta içi mola 3,5 saatin altında yok,
  3,5–7,5 saat 30 dk, daha uzunsa 1 saat; hafta sonu mola yok. Zorunlu: iş günü 8, arife 4 saat, izin düşülür. Fazla mesai =
  en çok(0, tatil dışı net − zorunlu) + resmi tatilde çalışılan saatin tamamı. Yemek: 3,5 saat 1, 10 saat 2; resmi tatilde ve şehir dışı
  görevde yok. 12 saat dinlenme, çakışan aralık ve haftalık 48 saat uyarısı.
- Saati girilmemiş iş günü hesaba girmez (1.0.129): önceden 8 saat borç sayılıyor, ayın fazla mesaisini siliyordu. Boş günlerin sayısı tabloda,
  tarihleri personelin ayında “Fazla mesai nasıl hesaplandı” kartındadır. Kısa günün eksiğinin neyi kapattığı (ayın bütünü, hafta hafta, gün gün)
  Mesai Ayarları’ndan seçilir; “Mesai karşılığı izin” o ayın fazla mesaisinden düşülür. Ayrıntı: [docs/mesai-hesabi.md](docs/mesai-hesabi.md).
- Excel’den al: “Mesai Takip” sayfasındaki haftalık bloklar (Giriş/Çıkış başlıkları, eski tek aralık + ARA düzeni de) ve
  “Görevlendirme” sayfası; yeni / değişecek / aynı sayıları önce gösterilir, dosyada olmayan günler korunur.
- WhatsApp’tan al: grubun dışa aktarılan sohbeti (.txt ya da .zip; WhatsApp’ta Sohbeti dışa aktar › Donör Takip ile doğrudan da
  gelir) ya da kopyalanan mesajlar. Gönderen personele, mesajdaki tarihe ve “08:00-17:00” aralıklarına göre günlere yazılır; çok günlük
  kesintisiz görev, mazeret / izin satırları ve tanınmayan gönderenler ayrı gösterilir; neyin yazılacağı işaretlenerek seçilir.
  Tanınmayan gönderen için seçilen personel kaydedilir (`mesai.harita`), sonraki alımlarda sorulmaz; Mesai Ayarları’ndan kaldırılır.
- Ekran görüntüsünden al: WhatsApp ekran görüntüsü Paylaş › Donör Takip ile gönderilir (bir ya da birden çok) ya da Mesai Ayarları /
  Özet’teki düğmeyle galeriden seçilir. Yazı telefonda okunur (Google ML Kit, model uygulamanın içinde; internet izni yok,
  görüntü saklanmaz). Okunan satırlardan gün ayracı (Bugün, Dün, Salı, 25 Kasım 2026), gönderen adı (balonun üstü), mesaj ve
  balon saati çıkarılır; alıntılar, iletilenler, sistem satırları ve durum çubuğu atlanır; kendi mesajlarınız “Siz” olur.
  “AHMET 08:00 17:00” gibi satırlar (liste / tablo) o kişiye yazılır; tiresiz iki saat aralık sayılır. Üstünde gün ayracı
  görünmeyen mesajların günü ayraçtan ya da ekran görüntüsünün tarihinden (dosya adı) tahmin edilir ve önizlemede görüntü başına
  düzeltilir. Kaydırarak alınmış üst üste binen görüntülerde aynı mesaj bir kez sayılır, günü / göndereni diğer görüntüden alınır;
  aynı kişi-gün için balon saatine göre sonraki mesaj geçerlidir. Sonra WhatsApp’tan al ile aynı önizleme (okunan yazı da görülür).
- Excel’e aktar: Mesai Takip (uygulamanın yeniden okuyabildiği düzende), Günlük, Aylık Fazla Mesai ve Görevlendirme sayfaları.
- Dönem özeti’nden ve Raporlar’dan “Personel mesai raporu” (PDF / Excel): personel bazında net, zorunlu, fazla, eksik, resmi tatil,
  yemek, hafta sonu, izin, görev; haftalara / aylara göre fazla mesai; görevlendirmeler; gün gün kayıtlar.

## Donör harcama

MALİ İŞLER bölümü (alt sekmede “Mali İşler”): Harcama Kayıtları, Donör Harcama, Yemek Kartı; harcama istatistikleri DASHBOARD › Harcama’da. Harcamalar donöre bağlı
satırlardır (tarih, tür, tutar; konaklamada refakatçi ve gece). Donor_Harcama_Dashboard.xlsx’teki Harcama Detay satırları
“Excel’den al” ile donörlere (hasta kodu + donör no) bağlanarak yüklenir. Dashboard hesapları Excel’deki dashboard’la
karşılaştırılarak doğrulandı; şehir içi = ikamet ili Ankara.

### Mali İşler’in bütün kayıtlarını silme (1.0.112)

Bölgenin MALİ İŞLER sayfasının altındaki “Bütün kayıtları sil” (Harcama Kayıtları, Yemek Kartı › Yüklemeler ve Ayarlar › Yedek ve geri yükleme’de de
vardır) harcama satırlarının (`state.harcama`), yemek kartı yüklemelerinin (`state.yemekKart`) ya da ikisinin tamamını siler. Yalnız Birim Yöneticisi
rolündedir; Personel ve Koordinasyon rollerinde yoktur.

- Önce satır sayısı, toplam tutar ve tarih aralığı gösterilir; ne silineceği seçilir ve ayrıca onaylanır.
- Donör, eşleşme, plan, mesai ve listelere dokunulmaz. Harcama istatistikleri, DLİ ödemeleri ve donör sayfasındaki tutarlar boşalır.
- Silmeden önce geri dönüş noktası yazılır. Yazılamazsa hiçbir şey silinmez, ayrıca sorulur.
- “Silinenleri geri getir” o noktadan yalnız mali kayıtları ekler (`HR.maliGeri`): silmeden sonra girilenler kalır, aynı satır ikinci kez eklenmez,
  kimliği değişen donörler hasta kodu / donör no / ad ile bulunur. Son 10 geri dönüş noktası tutulur; nokta düşünce bu yol da kapanır.
- Silme ve geri getirme Değişiklik Kaydı’na yazılır. Telefon ve bilgisayarın verisi ayrıdır; silme yalnız yapıldığı cihazda olur.

Testi: `tests/veri-guvenligi.test.js` 9. bölüm (telefon ve bilgisayar biçiminde).

## DLİ ödemeleri

DLİ bağışçısı: yöntemi DLİ olan ya da AÇIKLAMA’da ayrı kelime olarak DLİ geçen kayıt (`x.dli`). DASHBOARD › DLİ Ödemeleri (ve Raporlar › DLİ ödeme
raporu; `dliRaporu`) bu kayıtlara bağlı ödemeleri sayar: harcama satırları (`hrows`) ve yemek kartı yüklemeleri (`yrows`),
dönem ödeme tarihine göre (`RP.dliOdemeler`). Göstergeler: toplam, ödeme yapılan bağışçı, bağışçı başına, bütün ödemeler
içindeki pay, ulaşım (akaryakıt / otopark dahil), konaklama, yemek + yemek kartı, diğer bağışçılarda bağışçı başına.
Tablolar: ödeme türü ve harcama kalemi, dönemlere göre, DLİ / diğer karşılaştırması, hastane, ikamet, bağışçı listesi
(“İlk bağış ödemesi”: aynı hasta kodlu DLİ olmayan kayıttaki bütün ödemeler) ve ödeme satırları (Excel’de ayrı sayfalar).
Donöre bağlanmamış satırlar sayılmaz (bilgi satırında yazar). Dashboard’daki DLİ kartında ve Harcama Dashboard’da seçilen
yılın özeti vardır. `tests/dli.js` sınar.

## Yemek kartı

MALİ İŞLER › Yemek Kartı: MetropolCard “Yükleme Detay Raporu” Excel’i taranır (`js/yemekkart.js`). Yüklemeler ad soyaddan
(bulunamazsa telefondan) donöre bağlanır, tarihine göre Sağlık kontrolü · Aşı + toplama · Toplama süreci · Diğer olarak ayrılır;
aşama ve donör elle değiştirilebilir. Tekrar yüklemede aynı satır iki kez girmez. TCKN ve kart numarası saklanmaz (son 4 hane hariç).

- **Toplama süreci ikamete göre** (1.0.57): Özet’te Toplama süreci Ankara içi ve Ankara dışı olarak yazılır (donör, yükleme, tutar;
  Ankara dışında kemik iliği ve aşı kendi ilinde sayısı), altındaki donör listesi de bu iki başlıkla ayrılır (Ankara dışında il).
  Yemek kartı raporunda aşama tablosunda gri alt satırlar, aşama tablolarında ve Donör bazında sayfasında İkamet sütunu, öne
  çıkanlarda ve özette Toplama süreci ayrıntısı (`YK.ikamet`, `YK.ikametDagilim`; ikameti Ankara geçen donör Ankara içi).
  `tests/ui35.js` sınar.

## Raporlar (PDF ve Excel)

DASHBOARD › Raporlar: Donör raporu, Harcama raporu, İş yükü ve taşıma raporu, Genel dashboard, Yemek kartı raporu,
Personel mesai raporu, Gün içi takip raporu, Şehir dışı aşı raporu, Son izlem raporu, DLİ ödeme raporu,
Donör süreci raporu, Eşleşme raporu, İptal · red · erteleme raporu.
Tarih aralığı hazır seçeneklerle ya da başlangıç–bitiş tarihiyle seçilir; rapor sayfada önizlenir. PDF kütüphanesiz üretilir
(`js/pdf-rapor.js`): A4, tablolar, grafikler, Türkçe karakterler için gömülü “DT Rapor” yazı tipi (Carlito’dan türetilmiş alt küme,
SIL OFL; `tools/pdf-font.py`, lisans `fonts/OFL.txt`). Excel’de Dashboard sayfası ve uzun listeler (donörler, harcama satırları,
görev kayıtları) ayrı sayfalardadır. Hazır dosya açılır, telefona kaydedilir, Outlook ya da WhatsApp ile gönderilir.

Rapor düzeni (`RP.build`): her rapor fonksiyonu `blocks` (ilk blok KPI'lar), `dash` (grafikler) ve `bulgular` (öne çıkanlar) verir.
- **Kapak ve yönetici özeti:** lacivert bant (kurum, rapor adı, dönem, rapor tarihi, hazırlayan), KPI kutuları, öne çıkanlar ve grafikler
  (çizgi `line`, halka `donut`, oran çubukları `oran`, huni `huni`, yatay ve yığılmış sütun `hbars` / `bars` + `stack`).
- **Önceki dönemle karşılaştırma** (`RP.oncekiDonem`, `karsilastir`): aynı rapor önceki dönem için kurulur, KPI'ya `p` yazılır; tam aylar
  önceki aynı sayıda aya, öteki aralıklar aynı uzunluktaki önceki aralığa; dönem sürüyorsa önceki dönemin aynı gün sayısı. KPI'da
  `y` (1 artış iyi, -1 azalış iyi) rengi, `kars: false` (plan ya da bugünkü durum) karşılaştırmayı belirler; `k` değişen etiketlerde anahtar.
  %10 ya da 5 puandan büyük değişimler öne çıkanlara cümle olarak eklenir.
- **İçindekiler** (3 ve daha çok bölümde) ve numaralı bölümler; başlık bir sonraki bloğun başıyla aynı sayfada kalır. Sonda Açıklamalar
  ve imza alanı (Hazırlayan / Onaylayan; Raporlar › İmza alanı, `settings.rapor`). Altbilgide sayfa numarası ve “kişisel veri içerir” notu.
- **Genel dashboard** (`ozet`): dönemin sayıları ve grafikleri, ardından süreç, eşleşme, son izlem, gün içi, şehir dışı aşı, DLİ ve
  mesai raporlarının KPI'ları, öne çıkanları ve ilk grafiği (verisi olanlar).
- **Eşleşme raporu** (`eslesmeRaporu`, dönem talep tarihine göre): aylara göre talep / numune / devir, numune ve sonuç, hasta türü, yaş,
  eşleşme oranı, cinsiyet, OABKM bağlıları, devir bölgeleri, vazgeçme ve inaktivasyon nedenleri, personel, Donör Takip’e geçenler;
  Excel’de Eşleşmeler sayfası. Değerler Türkçe harf ve büyük/küçük harf duyarsız karşılaştırılır.
- Excel: Dashboard sayfasında göstergeler önceki dönem ve değişimle, öne çıkanlar ve grafiklerin verileri.
`tests/ui32.js` (önizleme, karşılaştırma, imza, Eşleşme ve Genel dashboard), rapor testleri (`surec`, `dli`, `sonizlem`, `gunici`).

## Kalite ve doğrulama (1.0.59)

DONÖR KAYIT VE ARŞİV menüsünde üç sayfa; Ayarlar › Kalite ve doğrulama’dan da açılır. Kod: `js/denetim.js` (`VD`).

- **Veri Denetimi** (`VD.denetle`): kayıtlar kurallarla taranır; her kural *hata* (büyük olasılıkla yanlış), *uyarı* (eksik ya da
  şüpheli) ya da *bilgi* (olağan olabilir) düzeyindedir, neden önemli olduğunu söyler ve etkilenen kayıtları verir (dokununca
  düzeltileceği sayfa açılır). Kurallar kayıtları değiştirmez. Donör kaydının ilk on bir kuralı Excel’deki KONTROL sütunudur (`x.issues`,
  Excel’le birebir sınanmış); eklenenler: olağan dışı tarih (2015 öncesi ya da 400 günden ileri), hasta kodu / ad soyad eksik, aynı
  donör numarası iki açık süreçte (DLİ hariç), hatalı telefon (Türkiye biçimi, alanda birden çok numara olabilir), aynı ad soyad (bilgi);
  süreç takibi: toplama yapılmış ama sağlık kontrolü yok, 60 günden uzun ilerlemeyen süreç, geciken son izlem işi, gün içi takipte yarım
  kalan iş (son 30 gün); mali işler: donöre bağlanmamış harcama, sıfır ya da eksi tutar, tarihsiz / olağan dışı tarihli harcama,
  eşleşmeyen yemek kartı yüklemesi; mesai: çakışan aralık, eksik giriş/çıkış, 16 saati aşan gün; eşleşme: Eşleşme › Veri Kontrolü’nün
  altı kuralı. Göstergeler: hata, uyarı, bilgi sayısı ve “temiz donör kaydı” oranı. PDF ve Excel: Veri Denetimi Raporu (`tur: 'denetim'`).
- **Kaydetmeden önce denetim** (`VD.formDenetle`, donör formu): olağan dışı tarih kaydı engeller; kayıtta olmayan yeni bir tarih sırası
  hatası (sağlık kontrolü toplamadan / aşıdan sonra, aşı toplamadan sonra, son izlem toplamadan önce, IDM ters), hatalı telefon ve
  aynı hasta kodu / donör numarasıyla açık başka kayıt kaydetmeden önce gösterilir; “Yine de kaydet” ile geçilir.
- **Değişiklik Kaydı**: her `save()` sonrasında önceki ve yeni veri karşılaştırılır (`VD.anlik`, `VD.farklar`): donör, son izlem ve gün
  içi işaretleri, personel atamaları, harcama, ek konsültasyon, mesai, listeler ve eşleşme (`esDegisti`). Satır: zaman, kullanıcı adı
  (Ayarlar; cihaza özgü, `donorTakip.kullanici`), cihaz kimliği (`donorTakip.cihaz`), kaynak (sayfa başlığı ya da işlem: donör formu,
  Excel’den içe aktarma, yedekten yükleme…), kayıt, işlem ve alan alan eski → yeni. Bir kaydetmede 60’tan çok satır çıkarsa (ör. Excel’den
  içe aktarma) yerine tür ve işlem sayılarını veren tek “toplu değişiklik” satırı yazılır. IndexedDB’de `dk:<cihaz>:<sıra>` anahtarıyla; her satır bir öncekinin SHA-256 özetini (`ph`) ve kendi
  özetini (`h`) taşır (`VD.ozet`, `VD.zincirDenetle`): sonradan değiştirilen ya da silinen satır “bütünlük bozulmuş” olarak görünür.
  Yedeğe `degisiklikKaydi` olarak girer; yedekten yüklemede bu cihazda olmayan satırlar eklenir. Excel’e aktarılır. Donör sayfasında
  o donörün geçmişi.
- **Hesap Doğrulama** (`VD.ozTest`): uydurma verilerle (sabit test günü 15.06.2026) aşı ve son izlem tarihleri, donör durumu, iptal·red·
  erteleme ve süreleri, kontrol notları, harcama toplamları, mesai süreleri, tarih / biçim ve SHA-256 hesapları çalıştırılır; beklenen
  değerler yazılı kurallardan elle çıkarılmıştır. PDF tutanak (imza alanlı, `tur: 'oztest'`). Bilgisayar sürümünün derleme öz-testi
  (`masaustu/oztest.js`) bu testi de çalıştırır: biri tutmazsa sürüm yayımlanmaz.

### Kalite kapısı: testler geçmezse sürüm yayımlanmaz (Aralık 2026)

Telefon (`apk.yml`) ve bilgisayar (`masaustu.yml`) derlemeleri, derlemeden önce aşağıdaki testleri çalıştırır; biri bile geçmezse
derleme durur, sürüm yayımlanmaz. Bütün testler uydurma veri kullanır; gerçek kayıt depoya girmez.

- `node tests/oztest.test.js` — Hesap öz-testi (`VD.ozTest`, uygulamadaki Hesap Doğrulama sayfasının aynısı; 9 grup).
- `node tests/powerbi.test.js` — Power BI veri dosyası.
- `node tests/veri-al.test.js` — Excel’den veri al.
- `node tests/gm.test.js` — Türkiye Geneli (Genel Müdürlük Excel dosyaları).
- `node tests/koor-tablo.test.js` — Koordinasyon kayıt tabloları.
- `node tests/koor-es.test.js` — Koordinasyon Eşleşme çalışma masası (sorgu, bekleyenler, devam etmeyenler, izin yazıları).
- `node tests/koor-mih-mali.test.js` — Koordinasyon Mihmandarlık ve Mali İşler çalışma masaları.
- `node tests/koor-ist.test.js` — Koordinasyon birim ana sayfaları ve istatistikleri: her kart, yıl ve ay seçimiyle, ham Excel satırlarından
  ayrıca sayılıp karşılaştırılır (1.0.114).
- `node tests/ice-aktar.test.js` — Excel içe aktarma kapısı, yedek bütünlük özeti, veri sözlüğü.
- `node tests/koor-es-2026.test.js` — Koordinasyon’un 2026 TÜRKİYE EŞLEŞME TABLOSU biçimi (okuma, istatistik, kimlik sütunu, Donör ve Hasta Kartı, Excel’e yazma).
- `node tests/altyapi.test.js` — veri yapısı onarımı, Excel’e aktar kaydedilme zamanı, otomatik yedek ve köprü adları (1.0.104).
- `node tests/bolge-kur.test.js` — bölge kurulumu: Türkiye tablolarından bölge verisi, kurulum paketi, yalnız eksikleri ekleyen yükleme,
  hasta kodu kuralı, Koordinasyon kartları (1.0.107).
- `node tests/bolge-kurulum.test.js` — gerçek tarayıcıda (Chromium) uçtan uca bölge kurulumu: paket, önizleme (kalıcı veriye dokunmaz),
  bölge cihazında yükleme, Türkiye tablosu koruması, 18 paketin klasöre yazılması, Koordinasyon Donör Kayıt ve Arşiv (1.0.107).
- `node tests/veri-kaynagi.test.js` — veri kaynağı (ana kaynak): tanıma, eksiksiz okuma, T.C. Kimlik No’nun yalnız kişinin yanında durması, kaynakla denetim
  ve bozuk dosyanın yakalanması, hesaplanan sütun kuralları, süreç olayları, kişi kartları, Türkiye istatistikleri, 18 bölge dosyası ve
  bölge paketleri, Excel’e yazma ve yeniden yükleme (1.0.109).
- `node tests/veri-kaynagi-arayuz.test.js` — gerçek tarayıcıda (Chromium) uçtan uca veri kaynağı: yükleme ve onay, kaynaktan beslenen
  masalar ve kartlar, Excel’e yazma, reddedilen dosyalar, roller, bölge cihazı, bilgisayar (1.0.109).
- `node tests/kriter.test.js` — belge araması: PDF okuyucu (yazı tipleri, nesne akışı, döndürülmüş sayfa), korumalı PDF (RC4, AES-128, AES-256;
  özet ve şifre işlevleri Node’un crypto kitaplığıyla karşılaştırılır), maddelere ayırma (kenarlıklı, yatay çizgili, çizgisiz tablolar, farklı
  düzende tablolar, düz yazı), Türkçe arama. PDF’ler testin içinde üretilir (`tests/kriter-ornek.js`); korumalı örnekler `tests/kriter-sifreli.js`.
- `node tests/kriter-arayuz.test.js` — gerçek tarayıcıda uçtan uca “TÜRKÖK Bağışçı Kabul ve Ret Kriterleri”: düğmenin yeri, geri çevrilen
  dosyalar, yükleme, arama ve yanıt, belgeyi değiştirme / paylaşma / kaldırma, roller, Chromium’un ürettiği PDF, bilgisayar.
- `node tests/bolge-yazi.test.js` ve `node tests/bolge-yazi-arayuz.test.js` — bölgeye göre yazılar: başka bölgede Orta Anadolu’nun adı, ili ya da
  hastanesi yazı olarak kalmaz (18 bölge, bütün raporlar, bütün sayfalar). Uydurma bölge verisi `tests/bolge-ornek.js` (1.0.121).
- `node tests/pg-istemci.test.js` — PostgreSQL istemcisi (`masaustu/pg.js`), gerçek sunucuda: SCRAM / MD5 / parolasız, TLS kipleri, sorgu ve
  hata alanları, COPY (200 bin satır, bozuk veri), ulaşılamayan sunucu, kopan bağlantı, sayfa köprüsü (1.0.110).
- `node tests/postgres.test.js` — PostgreSQL modeli (`js/postgres.js`), gerçek sunucuda: sözlükten model, kurulum ve içerik özeti,
  `dt.denetim()`, veritabanından geri okuma, psql paketi ve yeniden kurulum, bozuk yüklemenin geri alınması, roller ve satır güvenliği,
  iz kaydı, veritabanına yazma ve çakışma, bölge dosyası (1.0.110); 18 bölgenin veritabanındaki görünümünün bölge dosyalarıyla aynı
  olması, bölge dilimi, bölge bildirimi, bölge kullanıcıları, model yükseltmesi (1.0.113); T.C. Kimlik No’nun kısıtlı tablosu, model 1 → 3 ve
  2 → 3 yükseltmesi, bakımla yarış ve kilitlenmede yeniden deneme (model 3). 17 test.
- `node tests/postgres-arayuz.test.js` — gerçek tarayıcıda ve gerçek sunucuda uçtan uca PostgreSQL: telefonda paket (psql ile kurulur),
  bilgisayarda bağlantı, kurulum, veritabanına yazma, ikinci bilgisayar ve çakışma, yeniden kurulum (1.0.110); T.C. Kimlik No seçeneği,
  kartı, planı, yüklemesi ve kaldırması (model 3). 52 denetim.
- `node tests/postgres-bolge-arayuz.test.js` — gerçek tarayıcıda ve gerçek sunucuda uçtan uca bölgeler: eski modeldeki veritabanının
  güncellenmesi, bölge kullanıcıları, bölge bilgisayarının bağlanması ve verisini veritabanından alması, telefon paketi, bildirimin
  veritabanına gönderilmesi, Koordinasyon’da alma ve mutabakat, veritabanına yazma, bölgenin durumu görmesi (1.0.113); bölgenin
  T.C. Kimlik No’ları veritabanından alması, kayıt formu ve telefon paketi (model 3). 67 denetim.
- `node tests/veri-guvenligi.test.js` — gerçek tarayıcıda (Chromium) uçtan uca veri güvenliği: Excel’e aktar → içe aktar, geri
  dönüş noktaları, güvenli açılış, kaydedilemeyen değişiklik, yapı onarımı, hata kaydı, yedek hatırlatması, otomatik yedek (1.0.104).

Bilgisayar programı bunlara ek olarak derlenen programın kendi öz-testinden (`masaustu/oztest.js`) geçer; bu test otomatik yedeği
ve bölge kurulum paketini gerçek diske yazıp geri okur. Arayüz testi (`tests/arayuz.test.js`, gerçek tarayıcı) değişiklik isteklerinde ve ana dala her
gönderimde çalışır (sürüm yayınını durdurmaz).

### Aynı kişi: aynı ad soyad kararı (1.0.60)

- **Veri**: `d.kisi` kişi kodu (`K` + 6 harf/rakam, `DT.yeniKisiKod`). Aynı kodu taşıyan kayıtlar aynı kişinin süreçleridir (yeniden sürece
  giriş, DLİ, başka hastaya bağış, başka yöntemle ikinci toplama); aynı ad soyadlı kayıtlara farklı kod verilirse farklı kişilerdir. Kayıtlar
  birleştirilmez, silinmez. Kod Excel’de yoktur; Excel’den içe aktarmada ad soyad, hasta kodu, donör no ve tarihlerle yeni kayıtlara taşınır
  (`kisiRelink`, önce iki tarihi tutan, sonra tek aday; belirsizde taşınmaz). Yedekte donörle birlikte gider.
- **Türetme** (`DT.derive`): `x.dupAd` artık yalnız ad soyad grubunda kararı verilmemiş kayıt varken doğrudur (aynı adla yeni kayıt eklenince
  yeniden sorulur); `x.adN` grup büyüklüğü; `x.kisiN`, `x.kisiSira` aynı kişinin süreç sayısı ve sırası (sağlık kontrolü, yoksa toplama
  tarihine göre; `DT.kisiSirala`).
- **Ekran**: donör sayfasında uyarı ve “Aynı kişi mi? Seç” (her kayda kişi harfi; öneri `DT.kisiOner`: verilmiş karar korunur, kodsuz kayıt aynı
  donör numaralı kayıtla aynı kişi; kayıt `DT.kisiAta`: eski kod onu taşıyan ilk kaydın kişisinde kalır), “Aynı donörün süreçleri”; Donör Kayıt
  ve Donör Süreci satırlarında “2. süreç”.
- **Düzeltme dosyası** (Veri Denetimi › Düzeltme dosyası yükle; yedekten yükleme de tanır): `{ tur: 'donortakip-duzeltme', surum: 1, ad, not,
  gruplar: [{ ad, karar: 'ayni' | 'farkli', not, kayitlar: [{ hk, dno, sk, top, degistir: { alan: { eski, yeni } } }] }] }`. `DT.duzeltmePlan`
  kayıtları eşleştirir (ad soyad, hasta kodu, donör no ve iki tarih; yalnız biri tutarsa “tarih farklı”: karar uygulanır, veri değişmez), ne
  değişeceğini gösterir; işaretli gruplar `DT.duzeltmeUygula` ile uygulanır. Veri değişikliği yalnız tam eşleşmede ve alan dosyadaki “eski”
  değerdeyse yapılır; değiştirilebilen alanlar `DT.DUZ_ALAN` (açıklama, yöntem, süreç durma tarihi). Değişiklik Kaydı’na kaynağıyla yazılır.
  Kişisel veri içerdiği için düzeltme dosyaları depoya konmaz.

### Donör Kartı (1.0.61)

- **Donör Kartları** (`/kartlar`, DONÖR KAYIT VE ARŞİV): her donör bir kez (`DT.kisiler`: aynı kişi kodlu kayıtlar birlikte, kodsuz kayıt tek
  başına; boş kayıt alınmaz). En yeni süreç önce; süzgeçler: birden çok süreç, DLİ, süreçte, süreci durdu, aynı ad soyadda karar yok; arama
  bütün süreçlerin ad, donör no, hasta kodu, telefon (rakamla), ikamet, hastane ve açıklamasında.
- **Kart** (`/kart/<kayıt id>`, kişinin herhangi bir kaydıyla açılır): kimlik (en son süreçten; süreçlerde farklı yazılmış donör no, telefon,
  ikamet, hasta kodu, hastane en yeniden eskiye hepsi), sayılar (süreç, toplama: periferik / kemik iliği, DLİ, süreci duran ve türleri,
  harcama ve yemek kartı toplamı), süreçler sırayla: her biri altı aşama çubuğu, adımlar (`srAdimlar`), son izlem görevleri ve bilgiler
  (hasta kodu, hastane, yöntem, tarihler, nakil merkezi, personel, durum ve durma tarihi, açıklama, harcama, yemek kartı); en sonuncusu açık.
  Kararsız aynı ad soyadda uyarı ve “Aynı kişi mi? Seç”. Donör sayfasında “Donör kartı” düğmesi; bölüm rengi ve sekme donör sayfasıyla aynı.

### Donör geçmişi (1.0.66)

- **Her kaydın kendi geçmişi** (`d.gecmis`, kayıtla birlikte saklanır ve yedeğe girer, silinmez): her kaydetmede önceki hâlin izlenen
  alanlarıyla karşılaştırılır (`DT.gecmisAnlik`, `DT.gecmisFark`), fark varsa satır eklenir: yeni kayıt; süreç durumu eklendi (erteleme,
  iptal, red, vazgeçme, hasta ex; durma tarihiyle, süreç zaten durmuşsa durum sayfasında seçilen günle), durum kalktı ya da süreç yeniden
  başladı (önceki durum ve durma tarihi saklı); süreç tarihleri (sağlık kontrolü, IDM, aşı, toplama, son izlem, durma); yöntem, hastane,
  nakil merkezi, ilgilenen ve taşıyan personel; açıklama. Satırda kaydedildiği an, kullanıcı, cihaz ve nereden (Donör formu, Süreç durumu
  ekle, Mailden süreç durumu, Excel’den içe aktarma …). Geçmiş satırı ile değişiklik kaydı satırı aynı anı taşır.
- **Değişiklik kaydından aktarım:** 1.0.59’dan beri değişiklik kaydında olan donör değişiklikleri ilk açılışta bir kez geçmişe aktarılır
  (aynı satır iki kez girmez).
- **Excel’den yeniden yükleme:** telefondaki geçmiş eşleşen yeni kayda taşınır (ad, hasta kodu, donör no; gerekirse tarihler), Excel’in
  getirdiği farklar “Excel’den içe aktarma” olarak yazılır, Excel’de yeni olan kayda “Excel’den alındı”. Yedekten yüklemede geçmiş yedektekidir.
- **Donör Süreci’nde durma adımı:** süreç durduysa durmanın kendisi de adımdır (durduğu aşamada; tarih, kaynak, süre, açıklama).
- **Kartta Geçmiş:** kişinin bütün süreçlerinde her adım, eskiden yeniye (1.0.130), yıllara bölünmüş: kayıtlı geçmiş, verideki tarihli adımlar
  (eşleşme, sağlık kontrolü, IDM, aşı, toplama, ürün taşıma, son izlem, paylaşım ve arşiv), gün içi işaretleri (gün başına bir satır, saatleriyle),
  harcama (gün başına) ve yemek kartı yüklemeleri, ek konsültasyon ve ek görev. Excel’den gelen eski durmalar tarihi bilinmediği için “durma
  tarihi kayıtlı değil · son adımdan sonra”. Süzgeç: durum, süreç adımları, gün içi, harcama, kayıt değişiklikleri; ilk 15 satır, “Tümünü göster”.
- **Öz-test:** “Donör geçmişi” grubu (erteleme, yeniden başlama, ikinci durum, hasta ex, değişiklik yok, yeni kayıt).

### Donör numarası, eşleşme ve Hasta Kartı (1.0.67)

- **Kişi = donör numarası** (`DT.kisiBagla`, `DT.derive` sonunda): donör numarası kişiye özeldir. Kişi anahtarı numaranın ilk 12 rakamıdır
  (`DT.noAnahtar`; eşleşme tablosundaki Bağışçı Unit No da budur, `ES.unitAnahtar`). Aynı anahtarlı kayıtlar (ve eski kişi koduyla bağlı
  olanlar) aynı donörün süreçleridir: `x.kisiK`, `x.kisiN`, `x.kisiSira`. Karışma işaretleri: `x.noAdFarkli` (aynı numara başka adla),
  `x.noCakisma` (bir kişide birden çok numara), `x.noYazim` (aynı numara kayıtlarda farklı yazılmış, son haneler), `x.dupAd` (aynı ad soyad
  başka numarayla, karar verilmemiş). Biçim: bir harf ve 14 rakam (`DT.donorNoBicim`).
- **Mükerrer engeli:** aynı süreç (aynı numara — yoksa ad soyad —, hasta kodu, sağlık kontrolü ve toplama tarihi; `VD.mukerrerAnahtar`) ikinci
  kez kaydedilemez (formda “Kaydedilemedi”). Numara başka adla kayıtlıysa, aynı ad başka numarayla varsa, numara farklı yazılmışsa, biçimi
  yanlışsa ya da boşsa kaydetmeden önce sorulur (“Yine de kaydet”). Veri Denetimi kuralları: `mukerrer` (hata), `dnoAd` (hata), `kisiNo`,
  `dnoBicim`, `dnoBos` (uyarı), `ayniAd` (bilgi).
- **Formda kayıtlı donör:** numara yazılınca kayıtlı donör (ad, süreç sayısı, son süreç) ve eşleşme kaydı (sayı, son talep, sonuç) gösterilir;
  yeni kayıtta boş ad soyad, telefon ve ikamet kayıtlı donörden bir kez doldurulur. Aynı ad soyad başka numarayla ise “Kayıtları gör”
  penceresi kişileri numaraya göre ayırır; “Farklı kişiler, uyarıyı kapat” kişi kodu verir.
- **Durum tarihi = sistem tarihi:** Süreç durumu ekle, Mailden süreç durumu ve donör formunda durma tarihi seçilemez; durumun sisteme
  girildiği gün yazılır (`DT.durTarihAyarla`), süreç zaten durmuşsa değişmez, durum kalkınca silinir. Geçmiş satırı da o günü taşır.
- **Eşleşme Donör Kartı’nda:** kişinin eşleşme tablosundaki bütün kayıtları (anahtar: ilk 12 rakam; talep tarihi, oran, hasta türü ve yaşı,
  KBM, numune durumu ve tarihi, devir, sonuç ve nedeni, personel, not; bağlı olduğu süreç `ES.donorKaydi` ile). Geçmişte eşleşme olayları
  (`DT.esOlaylar`: talep — sonuç ve nedeniyle —, devir, konfirmasyon numunesi — talepten kaç gün sonra —); süreçteki eşleşme adımları
  ikinci kez yazılmaz; süzgeçte “Eşleşme”. Eşleşme kaydı sayfasında “Donör kartı” düğmesi; Donör Takip kaydı olmayan bağışçının kartı
  yalnız eşleşmeleriyle açılır (`/kartno/<ilk 12 rakam>`).
- **Hasta Kartları** (`/hastalar`, DONÖR KAYIT VE ARŞİV; `DT.hastalar`): hasta kodu aynı olan süreç kayıtları (`DT.hkAnahtar`: büyük/küçük
  harf ve boşluk fark etmez) bir hasta. Liste: süzgeçler (süreçte, toplama yapıldı, süreci durdu, birden çok süreç, DLİ), arama (hasta kodu,
  donör adı ve numarası, hastane, nakil merkezi). **Hasta Kartı** (`/hasta/<anahtar>`): donör ya da donörler (bu hastadaki süreç sayısı,
  başka hastaları), geçmiş (bütün süreçlerin adımları, durumları, ek konsültasyon ve ek görevleri, harcamaları, eşleşme olayları; donör adı
  ve süreç sırasıyla), hasta bilgileri (hasta türü ve yaşı, eşleşme oranı eşleşme kaydından; hastane, nakil merkezi, yöntem, toplama, DLİ,
  süreci duran, ek konsültasyon, harcama), eşleşme (eşleşme tablosunda hasta kodu olmadığı için donörün sürecinden bağlanır) ve süreçler.
  Donör sayfasında ve süreçlerde “Hasta kartı” düğmesi, Donör Kartı’nda hasta kodları bağlantı.
- **Öz-test:** “Donör numarası” grubu 8 sınama (anahtar, biçim, aynı numara, aynı ad başka numara, numara-ad karışması, mükerrer engeli,
  farklı yazılış, hasta kodu gruplama); “Donör geçmişi”ne eşleşme olayları. Toplam 63.

### Görünüm: porselen yüzey, ışıklı amblem, mine düğme ve simgeler (1.0.138)

Kurallar ve belirteçler: [docs/gorunum.md](docs/gorunum.md). 1.0.132’deki kâğıt dokusunun, amblem dosyalarının, düğme ve madalyon
biçimlerinin yerine geçer; yerleşim ve bölüm renkleri aynıdır.

- **Zemin:** kâğıt dokusu (duvar gibi görünüyordu) kalktı; pürüzsüz, üstten aydınlık porselen yüzey. Vitrinde amblemin arkasında ince altın gül deseni.
- **Amblem:** kurumun görselinden ölçülerek yüksek çözünürlükte yeniden üretildi (`araclar/amblem-uret.py`): keskin kenar, kabartma
  mine ışığı, zemine düşen gölge. Uygulama içi, açılış, uygulama simgesi (telefon ve Windows) ve PDF başlığı aynı kaynaktan.
- **Düğmeler:** üstten ışık alan, gölgeli, basınca gömülen düğme ailesi; ana düğmeler tek kuraldan (`--dk1`, `--dk2`). Seçili sekme, çip ve
  seçenekler aynı yüzeyde. Madalyonlar porselen kubbe ve altın çerçeve.
- **Simgeler:** madalyonda, düğmede, üst çubukta, seçili alt sekmede ve bilgisayar menüsünde dolu, ışıklı, altın vurgulu 47 simge
  (`js/simge.js`). Ayrıntılar gövdeden kesildiği için her zeminde doğru durur; çizgi simgeler satır içinde kalır.
- Karşıtlık korunur: beyaz yazı ışığın en parlak yerinde de 4,5:1 (`tests/gorunum.test.js`).

### Kurumsal görünüm (1.0.132)

Beyaz kâğıt üstünde büyük Türk Kızılay amblemi; telefon, Windows programı ve PDF raporları aynı dili konuşur. Ayrıntı ve kurallar:
[docs/gorunum.md](docs/gorunum.md). Aşağıdaki 1.0.62 ve 1.0.76 bölümlerindeki vitrin, kart ve düğme biçimlerinin yerine geçer.

- Ana Sayfa’da amblem telefonda 100 yerine 214 px, bilgisayarda 132 yerine 226 px; menünün başında, bölüm başlıklarında (altın halkalı
  madalyonda hilal), açılış ekranında, uygulama simgesinde ve PDF raporlarının başlığında da durur.
- Başlıklar ve büyük sayılar yeni başlık yazısıyla (“DT Baslik”). Kartlarda simge altın halkalı kâğıt madalyonda, canlı bilgi ayrı satırda.
- Amblem yeniden çizilmedi: `img/kizilay-banner.jpg`’den üretildi (`img/kizilay-logo.webp`, `img/hilal.webp`); 1.0.138’de aynı görselden
  yüksek çözünürlükte ve ışıklı yeniden üretildi (yukarıda).

### Görünüm (1.0.62)

- **Yazı tipi:** “DT Arayuz”, Source Sans 3’ün (SIL OFL 1.1) Türkçe harfler, ₺, ✓ ✗ ve arayüzde geçen işaretler için alt kümesi; OFL
  gereği yeniden adlandırıldı (`fonts/DTArayuz-VF.woff`, lisans `fonts/OFL.txt`). Uygulamanın içinde, internetsiz çalışır. Rakamlar eşit
  genişlikte (tablolarda sütunlar hizalı); I / l / 1 ve O / 0 ayrışır.
- **Renk ve ölçüler** `css/app.css` başındaki değişkenlerde (`--ink`, `--ink-2`, `--line`, `--radius`, `--golge-1/2`). Bölüm renkleri aynı.
- **Yazım:** bölüm adları renkli düğmelerde büyük harf (MİHMANDARLIK, TAKİP…); başlık, tablo ve form etiketleri cümle düzeninde. Excel ve
  WhatsApp’a giden adlar (ÜRÜN TAŞIMA vb.) değişmedi.
- **Renkli düğmeler (1.0.64):** ana sayfa, Mihmandarlık grupları ve bölüm sayfaları kendi renginde kartlar (telefonda iki sütun, bilgisayarda
  ızgara): renge sol üstten hafif ışık, sağ alta gölge, sağ altta sayfanın büyük soluk simgesi, cam görünümlü simge kutusu, canlı sayı sağ
  üstte (iş bekliyorsa beyaz zeminli: uyarı, son izlem). Bölüm sayfalarının başında bölüm renginde başlık şeridi (`gBaslik`). Sayfa
  simgeleri `SAYFA_IKON`’da.
- **Grafikler** (`barChart`, `rpLineSvg`): kartın gerçek genişliğinde çizilir (`grafikOlcekle`, pencere boyu değişince de), böylece yazılar
  telefonda da bilgisayarda da aynı boyda. Eksen yuvarlak adımlarla (0 · 50 · 100), sütun en çok 24 px ve ucu yuvarlak, yan yana sütunlar
  arasında 2 px boşluk, tek seride açıklama yok. Renkler renk körlüğü denetiminden geçmiş sırayla: mavi #2F6FB0, turuncu #C2410C,
  camgöbeği #008F99, mor #7350B8, hardal #B7791F; gri yalnız “Diğer” ve önceki yıl için. Sütuna dokununca (bilgisayarda üzerine gelince)
  o dönemin değerleri görünür. Tek dönemin kategorileri (ör. yalnız bir yılın harcaması) yatay çubukla, değer çubuğun ucunda.

### Renkli görünüm (1.0.76)

Bütün ekranlar tek bir görünüm dizgesine bağlıdır; telefon ve bilgisayar aynı dili konuşur. Amaç: kurumsal ama gösterişli, her
bölümün rengi baştan sona görünen bir arayüz.

- **Bölüm tonları.** Her bölümün dört tonu vardır: ana (`--g`, beyaz yazıyla en az 4,5:1), canlı (`--g1`), orta (`--gm`, beyaz
  yazıyla en az 4,6:1) ve derin (`--g2`). Canlı ve derin tonlar elle seçildi (`TON`, app.js); orta ton hesaplanır (`tonlar`).
  Sayfa açılırken `render` bunları köke yazar; kartlar kendi tonlarını satır içi alır (`renkStil`: `--bc`, `--b1`, `--bm`, `--b2`).
  Aynı bölümün kartları tek renk kalmasın diye aile içinde ton kaydırılır (0°, +9°, −9°; altın ailede yeşile kaçmasın diye
  0°, −8°, −15°) ve karşıtlık yeniden sağlanır.
- **Kural: yazı hep ana, orta ya da derin tonun üstünde durur.** Canlı ton yalnız köşe ışığı ve süstür; yazının uzanabildiği
  yerde (vitrin, bölüm başlığı) ışık orta tondadır.
- **Üst çubuk ve sekme şeridi** bölümün renginde geçişlidir (derin → ana → orta), altında altın ince çizgi (`--altin`).
  Bölümün sayfaları çubuğun devamı olan renkli şeritte; seçili sekme beyaz dolgulu (`.seg`). Alt sıra ve süzgeçlerde seçili
  düğme bölümün renginde dolu (`.seg.sub`, `.chip`). Bilgisayarda sekmeler beyaz yuvarlak şeritte, seçili sekme renkli.
- **Vitrin.** Ana sayfa (`.evbas`) ve bölüm sayfalarının başlığı (`.ghead`, sayfanın ilk öğesi ise) üst çubukla tek parçadır:
  kenardan kenara, alt köşeleri yuvarlak, alt kenarında altın çizgi (`html.vitrin`). Ana sayfada amblem beyaz levhada durur.
  Bilgisayarda vitrin yuvarlak köşeli geniş karttır.
- **Kartlar dolu renkli** (`.anabtn`, `.gbtn`, `.gcard`): ana renkten derin tona geçiş, sağ üstte canlı tonun ışığı, üst kenarda
  ince parlaklık, sağ altta büyük soluk simge, halka, cam görünümlü simge kutusu, altında kendi renginde gölge. Sayı etiketleri
  beyaz zeminlidir.
- **Gösterge kutuları** (`.tile`) dolu renklidir: olağan bölümün renginde, iş bekleyen kırmızı (`.warn`), temiz yeşil (`.ok`),
  uyarı turuncu (`.warnor`). **Gösterge kartlarında** (`.kpi`) üstte 5 px renkli şerit, açık renkli zemin; sayı bölümün renginde
  (`--kc` ile göstergenin kendi rengi verilir).
- **Tablo başlığı** bölümün renginde dolu, beyaz yazılı; toplam satırı bölümün açık tonunda.
- **Baş harf rozeti.** Donör, kart ve eşleşme listelerinde satırın solunda ad ve soyadın baş harfleri (`basHarfRozet`); renk
  addan türetilir, aynı kişi hep aynı renktedir. Donör sayfası, donör kartı ve hasta kartının başında bölüm renginde **kayıt
  vitrini** (`.dvit`): beyaz kutuda baş harfler, beyaz ad, durum etiketi.
- **Düğmeler:** ana düğme, yüzen ekle düğmesi ve alt sekmelerdeki seçili sekme bölümün renginde geçişli. Excel ve WhatsApp
  yeşili, Outlook mavisi yalnız o işin düğmesindedir. Dosyadan ekleme düğmelerinde simge renkli kutudadır.
- Sayfa zemininde bölümün renginde hafif ışık vardır (`--g-isik`); zemindeki Kızılay hilali soluk kalır.
- Başlıklar cümle düzenindedir; kart ve bölüm başlıklarının solunda bölüm renginde kısa çizgi durur.

Beyaz yazıların karşıtlığı ekran görüntüsünden ölçülerek denenir (yazı gizlenir, altındaki en açık nokta alınır): telefon ve
bilgisayarda yaklaşık 700 yazı kutusu, hepsi en az 4,5:1 (büyük başlıklar en az 3:1).

Aşağıdaki renk dizgesi, erişilebilirlik düzeltmeleri ve arayüz testi bu görünümün tabanıdır (öteki oturumun çalışması, #2).

### Renk dizgesi, erişilebilirlik ve arayüz testi (1.0.76)

- **Renk dizgesi** `css/app.css` başında: ana renk lacivert `--pri` #17325A, Kızılay kırmızısı `--kizilay` #C8102E, zemin #F3F5FA, yazı
  #101828 / #475467 / #5D6B7E, çizgi #E4E7EC. Bölüm renkleri bir ton koyulaştı ve beyaz yazıyla en az 4,5:1 karşıtlık verir (WCAG AA):
  Planlama #2A5D9A, Takip #1C5E3B, Arşiv #6A4F1F, Dashboard #4B3A86, Gün İçi #A3271F, Eşleşme #0B6B74, Harcama #9B1B30, Mesai #99500F,
  Mihmandarlık #17325A. Grafik renkleri (renk körlüğü denetimli) değişmedi.
- **Bileşenler:** kartlar ince çizgi ve katmanlı gölge; düz düğme beyaz zemin + çizgi; sayılar eşit genişlikte; alanlarda klavye
  odağı görünür halka. Ana düğme ve tablo başlığının rengi yukarıdaki “Renkli görünüm”dedir.
  Hareketi azalt ayarı açık cihazda geçişler kapanır.
- **Erişilebilirlik:** tarih okları “Önceki gün / Sonraki hafta” gibi adlarla okunur; etiketi `for` ile bağlı olmayan form alanları
  (`.field > label`) açılışta etiket adını alır (`etiketBagla`); ekran okuyucu her alanı adıyla söyler.
- **Düzeltmeler:** Gün İçi’nde dar telefonda gün adı taşıyordu; boş bildirim kutusu bir an görünüyordu; boş grafiklerde eksen
  “0 ₺ · 1 ₺ · 1 ₺” gibi tekrarlı yazıyordu (artık tam sayılı ölçek).
- **Arayüz testi** (`tests/arayuz.test.js`, `.github/workflows/arayuz-test.yml`): her sayfayı uydurma veriyle 360 px telefon ve 1366 px
  bilgisayar genişliğinde gerçek Chromium’da açar; JavaScript hatası, yatay taşma, adı olmayan düğme/bağlantı, ARIA hatası varsa başarısız
  olur, renk karşıtlığı ve etiket eksiklerini sayar. Ekran görüntüleri iş sonucunda “arayuz-ekranlari”. Yerelde:
  `npm i playwright axe-core && npx playwright install chromium && node tests/arayuz.test.js`.

## WhatsApp’ta güncel tablo

Excel’den içe aktarılan dosya telefonda şablon olarak saklanır (ya da Ayarlar’dan bir kez seçilir). “Şimdi gönder” ya da seçilen
saatteki günlük gönderim, bu dosyanın aynısını (bütün sayfalar, formüller, resim) uygulamadaki güncel verilerle hazırlar ve WhatsApp’ı açar.
Güncellenen alanlar: Donör Kayıt, personel seçimleri, ek görevler, ek konsültasyon, ajanda, görev ve taşıma kayıtları,
listeler, kapanış tarihi ve süre eşiği. Excel dosyayı açınca formüller yeniden hesaplanır.

**Sade tablo** (sabah varsayılanı; `XLSXTablo.build(…, { sade: true })`, `T.SADE`): aynı tablo, ama Ana Sayfa’da yalnız
PLANLAMA (Takvim, Çalışma Programı, Haftalık Plan), TAKİP (Takip menüsündeki bütün sayfalar) ve DONÖR KAYIT VE ARŞİV
(Donör Kayıt, Donör Raporu) görünür. Öteki sayfalar silinmez, gizlenir (Hesap ve formüller onlara bağlı); gizli sayfalara giden
düğmeler kaldırılır, kalanlar boşlukları kapatacak biçimde kaydırılır (menüde ızgara, sayfa üstündeki şeritte sola). Hücre
bağlantıları: Haftalık Program’a gidenler Haftalık Plan’a yönlenir, öteki gizli sayfalara gidenler kaldırılır; Ana Sayfa’da
geri sayım kutusunun yerine YENİ DONÖR EKLE kutusu geçer. Açılış sayfası Ana Sayfa. Dosya adına “(Sade)” eklenir.
Ayarlar › WhatsApp’ta güncel tablo › “Sabah gönderilen tablo” (sade / tam); “Şimdi gönder”de ikisi de ayrı düğme.

**Hafif sade** (`XLSXTablo.sadeHazirla`, `opt.hafif`): gizli sayfalar yalnız görünen sayfaların formüllerini besler. Formüllerden
sütun düzeyinde bağımlılık çıkarılır (tanımlı adlar çözülür; INDIRECT varsa hafifletme yapılmaz) ve görünen sayfaların dolaylı
da olsa kullanmadığı sütunlar atılır. Hesap’ta donör kapasitesi (3000 donör / 36 000 görev satırı) yerine kayıtlı donör + pay
(`hafifK`: +30, 50’lik adımlarla) kadar satır kalır; sütun türü (donör / görev satırı) sütunun son satırından anlaşılır. Kırpılmış
Hesap bir kez hazırlanır ve IndexedDB’de (`sadeHafif`) saklanır; şablon değişince ya da donör sayısı payı aşınca yenilenir
(yalnız kırpma). Donör Kayıt / Donör Raporu / Ek Konsültasyon / Görev Kayıtları’nda veri + pay kadar satır kalır; gizli
sayfalardaki boş biçimli hücreler atılır. Gerçek tabloda (552 donör) 23,7 MB → 4,8 MB; LibreOffice yeniden hesaplaması
2 dk 10 sn → 13 sn; görünen sayfaların değerleri tam tabloyla aynı.

Personel seçimleri Haftalık Program’ın altındaki gizli listeye (AA: görev kodu = donör sırası×12 + görev, AB: ad) yazılır;
`Haf_SecP` / `Haf_SecAd` adları bu listeyi de kapsayacak şekilde uzatılır. Böylece Excel’de hafta değiştirilince seçim satıra değil
göreve bağlı kalır, her görevin kişisi PROGRAMDA sütununda görünür (seçilmiş olanlar koyu yeşil); PERSONEL ▼ (K) hücreleri boş
bırakılır ve Excel’de elle yapılan seçim listeden önce gelir. Liste 8 hafta (kapatılmamış haftalar varsa en çok 26 hafta) geriye
ve ileri tarihlere kadar olan seçimleri içerir; içe aktarmada geri okunur.

Şablonun formül düzeltmeleri ilk gönderimde bir kez yapılır ve düzeltilmiş şablon telefonda saklanır (`XLSXTablo.yamala`,
sürüm `YAMA`): Hesap sayfasında toplama gününe ya da sonrasına düşen aşı günü görev oluşturmaz (ONKOLOJİ + 20 kg ve altı → 3 gün aşı),
Aşı Takip durumu ve kutuları son aşı gününe göre hesaplanır. Hesap ~200 MB olduğu için akışla (DecompressionStream /
CompressionStream) parça parça işlenir; tarayıcı desteklemiyorsa şablon olduğu gibi kullanılır.

Ayarlar › WhatsApp’ta güncel tablo: günlük hatırlatma (hafta içi tatiller hariç ya da her gün) tam saatinde çalışan alarmla
bildirim gösterir (`Hatirlatma.kt`); dokununca tablo hazırlanır, WhatsApp (numara yazılmışsa o sohbette) açılır, Gönder’e kullanıcı basar.
Durum satırları: bildirim izni, tam saat izni, pil kısıtlaması; sonraki ve son çalışma. “Dene: 1 dakika sonra çalıştır” bir kez dener.
**Gönderim uygulaması** (her telefonda ayrı): WhatsApp, WhatsApp Business ya da Paylaş menüsü (uygulama ve sohbet her seferinde
seçilir). Gönderimin her adımı (şablon, sayfalar, aktarım, Android’in WhatsApp’a verişi) kaydedilir; hata olursa kalıcı pencerede
gösterilir ve hazır dosya paylaş menüsüyle gönderilebilir ya da kaydedilebilir. **Gönderim bilgisi**: telefon, Android, WebView,
WhatsApp sürümleri, şablon ve son gönderimin adımları (takılırsa ya da uygulama kapanırsa hangi adımda kaldığı) — sorun bildirmek için.
WhatsApp’a verildikten sonra WhatsApp’ın gerçekten öne gelip gelmediği izlenir (ekran duraklamazsa ya da 2,5 sn içinde geri gelirse
“WhatsApp açılmadı” penceresi: sohbeti seçerek, paylaş menüsüyle ya da kaydederek gönderme; numarayı o telefonda kaldırma). Bazı
telefonlardaki WhatsApp, numaranın sohbetine doğrudan açmayı sessizce reddediyor. Ayarlar kartında Kaydet’e basılmadan “Şimdi gönder”e
basılırsa değişen numara / gönderim uygulaması önce kaydedilir.
Gönder’e uygulamanın basması erişilebilirlik hizmeti gerektirir; Google Play Protect, internetten kurulan ve erişilebilirlik hizmeti
içeren uygulamaların kurulumunu engellediği için uygulamada yoktur.

## Excel’den veri al

**MALİ İŞLER › Excel’den Veri Al.** Herhangi bir Excel dosyası seçilir ya da başka bir uygulamadan “Paylaş” ile gönderilir
(bilgisayarda pencereye sürüklenir). Dosya hiçbir şey eklenmeden önce incelenir:

1. **Sayfalar ve sütunlar.** Her sayfanın başlık satırı bulunur (başlık ilk satırda olmak zorunda değil). Her sütunun türü (tarih,
   sayı, metin), dolu ve boş hücre sayısı, okunamayan tarihleri satır numarasıyla gösterilir.
2. **Dosyanın türü.** Donör Takip çalışma kitabı, Eşleşme tablosu (ANA TABLO), Personel mesai tablosu, MetropolCard yükleme detayı,
   Donör harcama tablosu (Harcama Detay) ya da **tarih + tutar sütunu olan herhangi bir harcama listesi**. Sütun adları eş anlamlılarıyla
   tanınır (ör. “Fatura Tarihi”, “Ödenen Tutar”, “Gider Türü”, “Bağışçı (Standart)”, “Tutar (₺)”).
3. **Satır satır denetim.** Tarih yok ya da okunamıyor, 2000’den önce, tutar yok ya da sıfır olan satır **alınmaz**. Eksi tutar (iade),
   gelecek tarih, tanınmayan harcama türü (“Diğer” olarak alınır), bulunamayan donör (bağlanmadan alınır), aynı türdeki harcamaların
   5 katından büyük tutar **uyarıyla alınır**. Tutarlar “1.250,50 ₺”, “1,250.50”, “1250,5 TL” biçimlerinde; tarihler Excel tarihi,
   “16.11.2026”, “16/11/26”, “2026-11-16”, “16 Kasım 2026” biçimlerinde okunur. “TOPLAM / GENEL TOPLAM” satırı veri sayılmaz;
   dosyadaki toplam satırların toplamıyla karşılaştırılır.
4. **Donör bağlantısı.** Hasta kodu (+ donör no) → donör no → ad soyad. Aynı adla birden çok süreç varsa harcama tarihine en yakın
   süreç (sağlık kontrolünden 45 gün önce – toplamadan 45 gün sonra) seçilir.
5. **Mükerrer kayıt.** Aynı tarih, aynı tutar (kuruşuyla), aynı kategori ve aynı kişi: uygulamada olan satır tekrar eklenmez; dosyada
   iki kez geçen satır (ör. gidiş-dönüş bileti) eklenir, istenirse çıkarılır. Aynı dosya ikinci kez gönderilirse parmak izinden
   (SHA-256) tanınır ve hiçbir satır iki kez girmez.
6. **Önizleme ve onay.** Sorunlu / eklenecek / bütün satırlar, nedenleriyle görülür; denetim raporu Excel olarak indirilebilir.
   Onaylanınca satırlar mevcut harcamaların **yanına eklenir** (silinmez); her satırın kaynağı (dosya · sayfa · satır) saklanır,
   içe aktarma kaydına ve Değişiklik Kaydı’na yazılır. Donör, eşleşme ve mesai dosyaları uygulamanın kendi içe aktarmasına (kendi
   onay ekranıyla) devredilir.

**Dashboard › Harcama › Süreç ve Harcama.** Her donörün süreçteki yeri (Donör Süreci’ndeki aşama) ile ona bağlı bütün harcamalar
(harcama satırları + yemek kartı) bir arada: aşamalara göre donör ve harcama, kalemler, aylık dağılım, en yüksek 10 donör ve veri
kaynağının sağlığı (donöre bağlı olmayan ve tarihi olmayan satırlar, son alınan dosyalar).

Kod: `js/veri-al.js` (DOM kullanmaz). Testler: `node tests/veri-al.test.js` (yalnız uydurma veri).

## Power BI

Ayarlar › **Power BI**: uygulama ve bilgisayar programı, Power BI'ın doğrudan okuyacağı `DonorTakip_PowerBI.xlsx` dosyasını üretir.
Her konu ayrı bir Excel tablosudur: **Donorler, Gorevler, Harcama, YemekKarti, Mesai, Eslesme, NakilPlan, Takvim, Personel**, ayrıca **Bilgi**
(oluşturma zamanı, satır sayıları) ve **Sozluk** (her sütunun türü ve açıklaması).

- Tarihler gerçek tarih, tutarlar sayı; Power BI türleri kendisi tanır.
- Ortak sütun adları yalnız bağlantı anahtarlarıdır; Power BI ilişkileri kendiliğinden kurar:
  `Donorler[Kayıt No]` → Gorevler, Harcama, YemekKarti, Eslesme · `Takvim[Tarih]` → Gorevler, Harcama, YemekKarti, Mesai ·
  `Personel[Personel]` → Gorevler, Mesai · `Eslesme[Eşleşme No]` → NakilPlan. Anahtarlar benzersizdir, Takvim yılları boşluksuz kapsar.
- `Kişi No`: aynı kişinin bütün süreçlerinde aynı (kişi sayısı için Ayrı say).
- **Boş tablo** (ör. henüz mesai girilmemiş): Excel bir tabloda en az bir satır ister; bu satır Excel’in kendi boş tablo biçimiyle
  “ekleme satırı” olarak işaretlenir (`insertRow`), veri değildir. Hangi tabloların boş olduğu **Bilgi › Boş tablolar** satırında yazar;
  Power BI’daki satır sayısı Bilgi’deki “… satır sayısı” değerleriyle denetlenebilir.
- Tablo ve sütun adları sabittir; yeni sütun yalnız sona eklenir, kurulan rapor bozulmaz.
- KVKK: ad soyad, telefon ve serbest açıklamalar yalnız “Ad soyad, telefon ve açıklamalar da eklensin” seçilirse yazılır
  (seçim cihaza özeldir).
- **Bilgisayar programı**: seçilen klasördeki (OneDrive / SharePoint önerilir) dosya her kayıttan kısa süre sonra, açılışta ve gün
  değişince kendiliğinden yenilenir. Önce geçici dosya (`~$…yaziliyor.tmp`, OneDrive eşitlemez) yazılır, denetlenir, sonra tek adımda
  yerine konur: Power BI ve OneDrive yarım dosya görmez. Dosya Excel'de açıksa önceki sürüm korunur, dakikada bir yeniden denenir.
- Power BI'da dosya OneDrive / SharePoint web bağlantısıyla açılmalı (Veri al › Web, dosyanın yolu); bilgisayardaki eşitlenmiş
  yoldan açılırsa Power BI hizmeti zamanlanmış yenileme için ağ geçidi ister.
- **Telefon**: dosya hazırlanıp paylaşılır (OneDrive, Teams, e-posta) ya da kaydedilir; o anın kopyasıdır.
- Denetim: `masaustu/oztest.js` Windows'ta dosyayı yazar, uygulamanın Excel okuyucusuyla açar ve açık (kilitli) dosya durumunu dener.
- Test: `node tests/powerbi.test.js` (uydurma veri): tablo ve sütun adları, türler, benzersiz anahtarlar, ilişkilerin karşılığı,
  toplamlar (kuruşu kuruşuna), Bilgi satır sayıları, Sözlük, KVKK, boş tablo işareti ve dosyanın açılması.

## Koordinasyon birimleri: iş sırasına göre ana sayfa, yıl ve ay seçilen istatistikler (1.0.114)

Bölge ana sayfası günün sayıları, uyarılar ve yapılacak işlerle açılır; Koordinasyon birimleri de aynı sırayla çalışır, kapsam 18 bölgedir.

- **Ana sayfa** (`KOE.anaUst`, `KOE.anaAlt`): birimin dört sayısı (`KIS.kutular`) → bölüm düğmeleri → öncelikli işler (`KIS.gundem`) →
  “Türkiye · 18 bölge” (18 BÖLGE, VERİ KAYNAĞI, VERİ AKIŞI). Birim rolü yalnız kendi birimini görür.
- **Çalışma masaları** (`/kt/es`, `/kt/mih`, `/kt/mali`; `KOE.masa`): dört sayı, hızlı işlem, sorgu, “Günlük iş” ve “Kayıt ve denetim”
  düğmeleri, öncelikli işler, yıl ve ay seçilen bölge tablosu (`KIS.bolgeler`). Bölgeye dokununca hatırlatma metni (`KIS.hatirlat`);
  Mihmandarlık’ta günün / haftanın programı (`KIS.program`). Metinlere bağışçı adı ve hasta kodu yazılmaz. Donör ve hasta kartları
  yalnız Donör Kayıt ve Arşiv bölümündedir. Yukarıda anlatılan eski `keMasaHtml` / `kbMasaHtml` masalarının yerini aldı.
- **Veri Kontrolü** (`/kt/es/kontrol`, `/kt/mih/kontrol`; `KIS.kontrol`): eksik, tutarsız, çift kayıt; gri kutular bilgidir, sayıya girmez.
- **İstatistikler** (`/gm/eslesme`, `/gm/surec`, `/gm/mali` ve `/<bölüm>`; `KI.GRUP`, `KI.KART`, `KI.hesapla`): sayfanın üstünde yıl, ay,
  bölge; ayrıca her kartın kendi yıl ve ay seçimi. Yıl seçilince aylara, ay seçilince günlere bölünür (grafik haftalık sütun, tablo günlük).
  Süren dönem önceki dönemin aynı gününe kadar olan kısmıyla karşılaştırılır. Plan kartları bugün ve sonrasıyla açılır.
- **Öbür sayfalar**: Yönetici özeti, Bölgeler ve Bölge sayfasında dönem düğmelerinin yanında yıl ve ay; Bekleyenler, Devam Etmeyenler,
  Süreçteki İşler, Durdurulanlar, Bağışçı Giderleri, kayıt listeleri ve Donör Profili’nde yıl ve ay süzgeci.
- **Rapor** (`KI.rapor`): sayfanın ya da birimin bütün kartları, seçilen dönemle PDF ve Excel.
- Test: `node tests/koor-ist.test.js`; ekranlar `tests/arayuz.test.js` içindeki “birim istatistikleri” bölümünde.

## Kurye Belgesi: Hücresel Ürün Taşıma Belgesi kendiliğinden dolar

Koordinasyon Mihmandarlık’ta kuryenin belgesini (HÜCRESEL ÜRÜN TAŞIMA BELGESİ / COURIER DETAILS) personel “Organizasyon Talebi” Excel
kitabında elle hazırlıyordu. Kitap uygulamaya **bir kez** yüklenir (`/kt/mih/belge`; masada “Kurye Belgesi”); sonra her iş emrinin belgesi
iş listesinden, rehberden ve kurye kartından kendiliğinden dolar: ürün, barkodlar, kurye ve fotoğrafı, merkezler, uçuş ya da karayolu
ayakları, yedek seçenek. Kurye ve taşıma günü uygulamadaki Kurye Ataması’nda girilmişse oradan alınır.

- Haftanın listesi uygulamadaki planlama ile kitabın iş listesinin birleşimidir: kitapta henüz olmayan (gelecek hafta) iş emrinin belgesi de çıkar.
- Uçuş (şirket, kod, saat) Kurye Ataması ekranında yazılır; belgeye ve haftalık taşıma tablosuna kendiliğinden geçer (`js/ucus.js`).
- Belge “Hazır” ya da “n eksik”tir, eksik adıyla söylenir, her alan elle düzeltilebilir (düzeltme saklanır).
- Çıktı PDF’tir: tek belge ya da haftanın hazır belgeleri tek dosyada; yerleşim formun kendi ölçülerinden, barkod Code 128 (yazı tipi istemez).
- Kaynak yalnız cihazda durur (yedeğe, Power BI’a, veritabanına girmez); kimlik numarası yalnız belgenin üstünde yazar.
- Yalnız Koordinasyon Birimi ve Koordinasyon Mihmandarlık rollerinde. Ayrıntı, kurallar ve doğrulama: [docs/kurye-belgesi.md](docs/kurye-belgesi.md).
- Test: `node tests/kurye-belge.test.js`; ekranlar `tests/kurye-belge-arayuz.test.js`.

## Haftalık ürün taşıma tablosu (Planlama)

Koordinasyon Mihmandarlık’ın her hafta elle hazırladığı taşıma tablosu planlamadan kendiliğinden dolar: `/kt/mih/plan` › “Taşıma tablosu”.

- Sütunlar birimin tablosundaki sırayla; altında toplama ili × gün programı: her taşımanın nakil merkezi ve kuryesi. Kurye adına dokununca ad elle de yazılır.
- Planlanan bütün haftalar düğme olarak listelenir.
- Haftanın PDF’i ve Excel’i; planlanan bütün haftalar tek PDF’te. Personele dokununca atama açılır.
- İstanbul’un iki yakası ayrı yazılır, yakalar arası ŞD’dir. Ayrıntı: [docs/tasima-plani.md](docs/tasima-plani.md). Test: `node tests/tasima-plani.test.js`.

## Mihmandarlık: kartlar, Bakanlık tablosu, hastanelere göre ret

- **Donör ve Hasta Kartları** (`/kt/mih/donorler`, `/kt/mih/hastalar`): Mihmandarlık rolünde de vardır; iş emirlerinden kurulur. Eşleşme tablosu
  cihazdaysa bağışçının eşleşmesi kartta yalnız okunur; eşleşme ve gider sayfaları bu rolde kapalı kalır.
- **Bakanlık tablosu** (`/kt/mih/plan` › “Bakanlık”): Bakanlıktan gelen Excel ya da PDF yüklenir, kendi taşıma tablomuzla karşılaştırılır: bizde eksik,
  yanlış (hangi alan), Bakanlıkta olmayan, yalnız yazımı farklı. Rapor PDF ve Excel. Dosya yalnız cihazda durur, planlamayı değiştirmez.
- **İstatistik** (`/gm/surec`): ürün türü, birikimli gidiş, taleplerin sonucu, yıl takvimi; “Hastanelere göre ret” ve “Merkezler ve iller” bölümleri.
- Tanımlar ve doğrulama: [docs/tasima-plani.md](docs/tasima-plani.md), [docs/mih-istatistik.md](docs/mih-istatistik.md).
- Test: `mih-kart`, `tasima-kiyas`, `koor-ist`; ekranlar `tests/koor-mih-arayuz.test.js`.

## Mali İşler: SAP’den aktarma

Koordinasyon Mali İşler › **SAP**. SAP’den Excel olarak alınan gider listesi yüklenir; Türkiye gider tablosuyla satır satır eşlenir.

- **Yeni kayıtlar:** tabloda olmayanlar harcama türü, fonksiyon, kişi, bağışçı adı, gün ve refakatçi önerisiyle listelenir. Öneriler tablonun önceki kayıtlarından öğrenilir; kesin olmayan kayıt “Kontrol edilecek” grubuna düşer. Kullanıcı onaylayınca tabloya eklenir, Excel’e yazılana kadar geri alınır.
- **Mutabakat:** SAP toplamı, tablodaki toplam ve eklenecek tutar; farklı işlenmiş, yalnız tabloda olan, bölünmüş ve ters kayıtlar.
- **Power BI’ın okuduğu dosya** (`Gider.kök` sayfalı kitap): eksik satırlar aynı düzende eklenir; sayfa, sütun ve veri modeli değişmez.
- **Muhasebe denetimi:** yinelenen satır; kılavuz yüklenirse hesap, masraf yeri, mali merkez ve mali kalem.
- SAP’ye hiçbir şey yazılmaz. Liste, kılavuz ve öğrenilenler yalnız cihazda durur.

Ayrıntı: [docs/sap.md](docs/sap.md). Testleri: `tests/sap.test.js`, `tests/sap-arayuz.test.js`.

## Mesai koruması: kayıtlar ne yok görünür ne de sessizce kaybolur (1.0.125)

Personel Mesai yalnız bölgenin kendi cihazında durur. Koordinasyon’dan “Bölgeye gir” ile açılan görünüm Türkiye tablolarından kurulduğu için
mesaiyi göstermez; orada Personel Mesai boş ve yazılabilir açılıyor, kendi bölgesine bu yoldan giren kullanıcı kayıtlarını silinmiş
sanıyor, yazdığı saat de çıkışta atılıyordu.

- Koordinasyon görünümünde Personel Mesai’nin yerinde açıklama vardır (saat girilemez). Cihazın kendi bölgesine girerken önce sorulur:
  **Kendi bölgeme geç** (asıl kayıtlar) ya da Koordinasyon’un gördüğü hâl. Görünümde değişiklik yapıldıysa çıkarken söylenir.
- “Mesai kayıtlarını sil” önce geri dönüş noktası alır. Bir kaydetmede mesai, donör, harcama ya da yemek kartı kayıtlarının yarısı
  gidiyorsa önceki hâl kendiliğinden geri dönüş noktası olur.
- **Kayıtları geri getir** (Personel Mesai › Ayarlar): geri dönüş noktaları, Değişiklik Kaydı ve seçilen yedek dosyası taranır; yalnız eksik
  kişi-günler eklenir, şimdiki kayıtlar değişmez. Saat hiç yokken cihazda eski kayıt bulunursa Personel Mesai’de kart çıkar.
- Ayrıntı ve kurallar: [docs/mesai-koruma.md](docs/mesai-koruma.md). Test: `tests/mesai-koruma.test.js`, `tests/mesai-koruma-arayuz.test.js`.

## Tekrar toplama ve DLİ (1.0.128)

Bir donörün her toplaması ayrı süreçtir. İkinci toplama aynı hastaya yapıldığı için hasta kodu da donör numarası da aynıdır; form artık eski
kaydın üzerine yazmaz.

- Organizasyon Talebi PDF’i kayıtlı donöre aitse “form hangi toplamanın?” sorulur; öneri tarihten, yöntemden, hastadan ve sürecin durumundan çıkar.
- Donör sayfasında ve kartında **Yeni toplama süreci**; listelerde “2. toplama”, “3. toplama”.
- Toplama yöntemi **DLİ**: aşı planlanmaz. Açıklamasında DLİ yazan eski kayıtları Veri Denetimi bulur, tek dokunuşla düzeltir.
- Excel, bölge paketi ve mutabakat aynı donörün süreçlerini tarihe göre eşler; Türkiye’de açılan 2. toplama bölgeye yeni süreç olarak gelir.
- Kurallar: [docs/toplama.md](docs/toplama.md). Test: `tests/toplama.test.js`, `tests/toplama-arayuz.test.js`.

## Dosya yapısı

- `app/src/main/assets/www/` — uygulamanın kendisi (HTML/CSS/JavaScript)
  - `js/logic.js` — Excel formüllerinin karşılığı (aşı tarihi, görev havuzu, uyarılar, takip
    listeleri, Çalışma Programı metni, Dashboard)
  - `js/xlsx-io.js` — Excel dosyası okuma/yazma
  - `js/eslesme.js` — Eşleşme tablosu: içe aktarma, istatistikler, veri kontrolü, Excel’e aktarma, donörle bağ
  - `js/mesai.js` — Personel mesai: kurallar, haftalık / aylık / dönem hesapları, Excel ve WhatsApp’tan alma, Excel’e aktarma
  - `js/rapor.js` — Raporlar sayfasının raporları (model → önizleme, PDF, Excel; yönetici özeti ve karşılaştırma)
  - `js/denetim.js` — Veri denetimi kuralları, kaydetmeden önce denetim, değişiklik kaydı (fark, SHA-256 zinciri), hesap öz-testi
    ve veri yapısı onarımı (`VD.semaOnar`)
  - `js/programal.js` — Gelen Çalışma Programı’nı okuma (metin / ekran görüntüsü) ve bu telefonun görevleriyle eşleştirme
  - `js/powerbi.js` — Power BI veri dosyası (Excel tabloları, sözlük, takvim)
  - `js/veri-al.js` — Excel’den veri al: dosyayı tanıma, sütun eşleme, satır denetimi, mükerrer kayıt, önizleme; süreç ve harcama paneli
  - `js/pdf-rapor.js`, `js/pdf-font.js` — PDF yazıcı (kapak, KPI, tablo, çizgi / halka / oran / huni grafikleri, içindekiler, imza) ve gömülü yazı tipi
  - `js/koor-es.js` — Koordinasyon Eşleşme çalışma masası: bağışçı sorgulama, bekleyenler, devam etmeyenler, izin yazıları
  - `js/koor-mih.js`, `js/koor-mali.js` — Koordinasyon Mihmandarlık ve Mali İşler çalışma masaları
  - `js/koor-is.js` — Koordinasyon’un günlük işi: dört sayı, öncelikli işler, 18 bölgenin durumu, hatırlatma ve program metni, veri kontrolü
  - `js/koor-ist.js` — birim istatistikleri: kart tanımları, yıl / ay / bölge süzgeci, önceki dönem, öne çıkanlar, rapor modeli
  - `js/koor-ist-mih.js`, `js/grafik.js` — Mihmandarlık’ın ek istatistik kartları (hastanelere göre ret, merkezler) ve ek grafik biçimleri
  - `js/koor-ekran.js` — bunların ekranları (ana sayfa, çalışma masası, istatistik kartları)
  - `js/bolge-kur.js` — Bölge kurulumu: Türkiye tablolarından bölge verisi, kurulum paketi, bölge cihazında yalnız eksikleri ekleyen
    yükleme, Koordinasyon kartlarının öbür tablolarla bağı
  - `js/veri-kaynagi.js` — Veri kaynağı (ana kaynak): Türkiye ve bölge dosyasının okunması, kaynakla denetim, hesaplanan sütunların
    kuralları, süreç olayları, kişi kartları, Excel’e yazarken künye ve kart
  - `js/postgres.js` — PostgreSQL modeli: sözlükten şema, COPY verisi ve içerik özeti, kısıtlar, `dt.denetim()`, roller ve satır güvenliği,
    iz kaydı, kurulum paketi, doğrudan kurulum, veritabanından okuma (sanal çalışma kitabı), veritabanına yazma; bölge görünümü,
    bölge dilimi, bölge bildirimi, bölge kullanıcıları, model yükseltme (1.0.113); T.C. Kimlik No’nun kısıtlı tablosu (model 3)
  - `js/pg-kimlik.js` — PostgreSQL sayfasında T.C. Kimlik No: kurulum seçeneği, kart, plan, yükleme, kaldırma; bölgedeki bilgi satırı
  - `js/pdf-oku.js`, `js/pdf-sifre.js` — genel PDF okuyucu (yazı, konum, tablo çizgileri) ve korumalı PDF’in boş şifreyle açılması
  - `js/kriter.js`, `js/kriter-ekran.js` — yüklenen belgenin maddelere ayrılması, Türkçe arama; “TÜRKÖK Bağışçı Kabul ve Ret Kriterleri” sayfası
  - `js/kurye-belge.js`, `js/kurye-belge-ekran.js` — kurye belgesi: Organizasyon Talebi kitabını okuma, alanları doldurma, çizim, Code 128, PDF; sayfaları
  - `js/tasima-plani.js` — haftalık ürün taşıma tablosu: satırlar, toplama ili × gün programı, elle yazılan adlar, PDF, Excel ve Planlama’daki görünümü
  - `js/tasima-kiyas.js` — Bakanlık taşıma tablosu: Excel ve PDF okuma, eşleme, farklar, rapor, sayfası
  - `js/sap.js`, `js/sap-ekran.js` — SAP’den aktarma: liste okuma, eşleme, öneri, Power BI dosyası, denetim; sayfası
  - `js/mih-kart.js` — Koordinasyon Mihmandarlık’ın Donör ve Hasta Kartları
  - `js/ucus.js` — Personel ataması’nda havayolu şirketi, uçuş kodu, havalimanları ve saatler
  - `js/toplama.js` — tekrar toplama: gelen form hangi süreç, aynı donörün süreçlerini tarihe göre eşleme
  - `js/mesai-koruma.js` — mesai koruması: Koordinasyon görünümünde açıklama, kendi bölgesine geçiş, büyük azalma denetimi, kayıtları geri getirme
  - `js/app.js` — ekranlar
  - `css/app.css`, `fonts/` — görünüm (renk / ölçü değişkenleri) ve DT Arayuz yazı tipi; `fonts/OFL.txt` hem bunun hem PDF’teki DT Rapor
    yazı tipinin (`js/pdf-font.js`) lisansı
  - `js/defaults.js` — varsayılan listeler (Excel'deki Listeler sayfasından)
- `app/src/main/java/.../MainActivity.kt` — WebView kabuğu: dosya seçme/kaydetme, WhatsApp'ta
  paylaşma, panoya kopyalama, telefon araması, geri tuşu
- `Hatirlatma.kt` — günlük hatırlatma alarmı ve bildirimi
- Uygulama adı, paket adı ve sürüm: `app/build.gradle.kts` (`applicationId`, `versionName`)

## Excel ile farklar

- Görev personeli (Haftalık Program'daki seçim) uygulamada görevin kendisine kaydedilir; hafta
  değişse de kaybolmaz. Görevin yanındaki personel düğmesine dokunarak atanır.
- Aşı günleri toplamadan önceki günlerdir (en çok 4); toplama günü aşı görevi oluşmaz. ONKOLOJİ’de
  açıklamada 20 kg ve altı yazan donörde aşı 3 gün sürer.
- Görev Listesi, Aşı Takip ve Toplama Takip'te personel olarak görevin atanmış personeli gösterilir.
- Haftalık Kapanış tek dokunuşla yapılır (Excel'deki kopyala-yapıştır yerine).
- Uygulama simgesi Türk Kızılay hilalidir.
