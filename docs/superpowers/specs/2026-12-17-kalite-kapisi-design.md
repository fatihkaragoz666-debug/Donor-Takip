# Kalite kapısı: tasarım (Proje 1/5)

Tarih: 17.12.2026 · Durum: onay bekliyor

Program: 1 Kalite kapısı → 2 Güvenlik → 3 Veri bütünlüğü ve paylaşım → 4 Mimari → 5 Cila.
Bu belge yalnız 1. projeyi anlatır. Öbür projeler sırası gelince ayrı tasarımla ele alınır.

## 1. Amaç ve neden

Kurumun validasyon yöneticisi uygulamayı inceliyor: kodun ve hesapların doğruluğuna, veri doğrulamanın ve izlenebilirliğin
gücüne bakıyor. Bugün bu soruların kanıtı dağınık:

- 40 test dosyası (yaklaşık 5.450 satır, 700'ü aşkın sınama) geliştirme makinesinde duruyor, depoda değil.
- Bu dosyaların en az 12'sinde 47 sınama, uygulama değiştiği hâlde güncellenmemiş eski beklentiler yüzünden kırmızı.
- 7 dosya gerçek veri dosyasına ya da makineye bağlı yollara dayanıyor.
- APK sürümünü hiçbir şey durdurmuyor; bozuk bir değişiklik de yayınlanabilir. Yalnız Windows derlemesinde öz-test kapısı var.

Sonraki projeler (şifreleme, eşitleme, kodun bölünmesi) verinin saklandığı yere dokunacak. Otomatik bir güvenlik ağı
olmadan bu işler veri kaybı riski taşır. Kalite kapısı bu yüzden ilk sırada.

**Başarı:**

- Her değişiklik GitHub'da kendiliğinden sınanır. Tek bir sınama bile geçmezse APK da Windows sürümü de yayınlanmaz.
- Her sürümün yanında okunur bir test raporu durur.
- Validasyon yöneticisi "hangi gereksinim, hangi sınamayla, hangi sürümde doğrulandı" sorusunun cevabını tek dosyada görür.

## 2. Hedefler

| Kod | Hedef |
| --- | --- |
| H1 | Bütün testler depoda (`tests/`) durur. Yalnız uydurma veri kullanılır, makineye bağlı yol olmaz. |
| H2 | Bütün testler yeşildir. Eski beklentiler bugünkü doğru davranışa göre güncellenir, her değişikliğin gerekçesi kayda geçer. |
| H3 | GitHub'daki "Testler" iş akışı her gönderimde çalışır. APK ve Windows iş akışları buna bağlanır: sınama geçmezse derleme yayınlanmaz. |
| H4 | Her sürümle bir test raporu yayınlanır: `test-raporu-1.0.N.pdf` ve aynı içerikte `.md`. |
| H5 | Gereksinim kataloğu (`docs/gereksinimler.md`) kurulur. Gereksinimlerin kimliği vardır, sınamalar bu kimlikleri taşır; rapor gereksinim–sınama tablosunu kendisi çıkarır. Sınaması olmayan gereksinim raporda "kapsanmadı" diye görünür. |
| H6 | Statik denetim kapıya girer: bütün JavaScript dosyalarında sözdizimi ve ESLint (tanımsız değişken, aynı adla iki fonksiyon, ulaşılmaz kod). Aynı adlı iki fonksiyon hatası 16.12'de rol çalışmasında gerçekten yaşandı ve öz-test raporunu yanlış göstermişti; bu kural onu yakalar. |
| H7 | `CHANGELOG.md` açılır: her sürümde ne değiştiği ve hangi gereksinimlerin etkilendiği. Sürüm sayfasına da eklenir. |

## 3. Hedef dışı

- Uygulamanın davranışını değiştirmek. Sınamalar bir hata ortaya çıkarırsa düzeltme ayrı bir değişiklik olur ve kullanıcıya ayrıca bildirilir.
- Güvenlik, eşitleme, kodun bölünmesi (Proje 2–4).
- Android cihazda ya da emülatörde test. Android köprüsü (`AndroidBridge`) tarayıcıda taklit edilir; WebView da Chromium tabanlıdır.
- Windows öz-testini değiştirmek. Olduğu gibi kalır ve Windows kapısı olarak çalışmaya devam eder.

## 4. Asla olmaması gerekenler

- **Testi geçirmek için iddiayı silmek ya da gevşetmek.** Her beklenti değişikliğinde eski davranış, yeni davranış ve yenisinin neden doğru olduğu yazılır.
- **Depoya gerçek veri ya da kişisel bilgi girmesi.** Depo herkese açık.
- **Kararsız sınama** (bir çalışmada kırmızı, ötekinde yeşil). Sabit beklemeler yerine duruma bağlı bekleme kullanılır; tarih ve saat sabitlenir. Kendiliğinden yeniden deneme yoktur: kararsız sınama düzeltilir, gizlenmez.
- **Kapının sessizce atlanabilmesi.** Yalnız `[skip ci]` ile yazılan belge değişiklikleri derlemeyi atlar; bunlar sürüm de çıkarmaz.
- **Kapının yayını 15 dakikadan fazla geciktirmesi.**

## 5. Kısıtlar

- Depo herkese açık. Testlerde yalnız `seed.js` uydurma verisi kullanılır. Gerçek veriyle yapılan toplu sayım denetimleri yerelde kalır, depoya girmez.
- Sürüm numaraları `apk.yml` ve `masaustu.yml` iş akışlarının çalıştırma sayısından gelir. Bu iki dosyanın adı ve tetikleyicisi korunur; yoksa numaralar sıfırlanır ve güncelleme bozulur.
- Windows otomatik güncellemesi (`masaustu-guncel` sürümü, `latest.yml`) bozulmaz.
- Tarih `?today=` ile, saat Playwright saatiyle sabitlenir. Saat dilimi Europe/Istanbul, dil tr-TR.

## 6. Yaklaşımlar

| Yol | Ne kazandırır | Bedeli |
| --- | --- | --- |
| **A. Mevcut testleri ortak bir çatıya taşımak (seçilen)** | Bugünkü davranışı kodlayan 700'ü aşkın sınama korunur, kapı en kısa yoldan anlam kazanır. | Eski dosyaların biçimi birbirine benzemez; ortak çatı bunu toparlar. |
| B. Playwright Test çatısına yeniden yazmak | Daha düzenli raporlar, paralel çalışma. | 5.450 satırın yeniden yazımı haftalar alır; bugünkü davranışı kodlayan iddiaların bir kısmı yolda kaybolabilir. |
| C. Yalnız tarayıcısız birim sınamaları | Çok hızlı. | İncelemenin baktığı ekran davranışını sınamaz; mevcut sınamaların çoğu ekran sınaması. |

Seçim A. Ortak çatı tek sunucu, tek veri tohumu ve tek `ok()` ile kurulur. İleride B'ye geçmek gerekirse dosyalar tek tek taşınabilir.

## 7. Tasarım

### 7.1 Klasör düzeni

```
tests/
  package.json          sabit sürümler: playwright, eslint
  eslint.config.js
  calistir.js           koşucu: dosyaları çalıştırır, sonuçları toplar, rapor yazar; bir ✗ varsa çıkış kodu 1
  ortak/
    sunucu.js           www'yi ve masaüstü arayüzünü sunar; boş port (0) açar, dosyalar çakışmaz
    kopru.js            AndroidBridge taklidi
    seed.js             uydurma veri (bugünkü dosya)
    kur.js              tarayıcı, telefon ve bilgisayar bağlamı, veri yükleme, sabit saat
    dogrula.js          ok(kosul, mesaj, bilgi): sonucu bir satır JSON olarak da yazar
  ekran/                ekran sınamaları (ui18…ui42, anlamlı adlarla: roller.js, dashboard.js …)
  mantik/               hesap sınamaları (denetim, kisi, durma, sonizlem, surec …)
  araclar/              kapıya girmeyen araçlar (ekran görüntüsü toplama: shots3.js, cek.js)
  rapor/                çıktılar; git'e girmez
docs/
  gereksinimler.md      gereksinim kataloğu
CHANGELOG.md
```

Yollar `__dirname`'den kurulur (`../app/src/main/assets/www`, `../masaustu/arayuz`). Hiçbir dosyada `/home/...` geçmez;
koşucu bunu ayrıca denetler.

### 7.2 Gerçek veriye dayanan 7 dosya

`sade.js`, `sade-hafif.js`, `tablo-hafta.js`, `ui18.js`, `ui20.js` ve `ui22.js` uydurma veriye geçirilir. Excel'e yazma
sınamalarının ihtiyaç duyduğu şablon çalışma kitabı, sınama sırasında kodla üretilir (yalnız sayfa adları ve başlık
satırları). Kullanıcının kendi Excel dosyası hiçbir biçimde depoya girmez. Bu dosyaların
ihtiyaç duyduğu özel durumlar `seed.js`'e eklenir (aynı ad soyad, çoklu süreç, eski tarihli kayıt gibi). `shots3.js` bir
ekran görüntüsü aracıdır; `araclar/`a taşınır ve kapıya girmez. Taşınan her dosya gerçek veriyle verdiği sonucu uydurma
veriyle de veriyor mu, yerelde bir kez karşılaştırılır. Bu karşılaştırmanın kendisi depoya girmez.

### 7.3 Kırmızı sınamalar

Her kırmızı sınama tek tek incelenir ve üç sınıftan birine ayrılır:

- **Uygulama doğru, beklenti eski:** Beklenti güncellenir. Eski davranış, yeni davranış ve hangi sürümde değiştiği `tests/DEGISIKLIK.md`'ye yazılır.
- **Uygulamada hata var:** Sınama olduğu gibi kalır, hata ayrı bir değişiklikle düzeltilir ve kullanıcıya bildirilir.
- **Özellik kaldırılmış:** Sınama silinir, gerekçesi `tests/DEGISIKLIK.md`'ye yazılır.

Taşıma sırasında bütün dosyalar 1.0.72 üzerinde bir kez çalıştırılır. Başlangıç tablosu (dosya, ✓, ✗) belgeye eklenir;
böylece hiçbir sınamanın sessizce kaybolmadığı görülür.

### 7.4 Gereksinim kataloğu ve izlenebilirlik

`docs/gereksinimler.md` alanlara göre yazılır. Her gereksinim bir cümledir; kimliği, kaynağı (kullanıcı isteği ya da sürüm) ve
sınayan sınamaları vardır. Alanlar:

| Kısaltma | Alan |
| --- | --- |
| KIM | Kimlik: donör numarası, kişi birleştirme |
| PLN | Planlama |
| TKP | Takip |
| GIT | Gün içi takip |
| ESL | Eşleşme |
| HRC | Harcama |
| MSI | Personel mesai |
| RPR | Raporlar |
| DNT | Veri denetimi ve değişiklik kaydı |
| ROL | Roller |
| NAV | Gezinme ve Dashboard |
| YDK | Yedek, içe ve dışa aktarma |
| PB | Power BI |
| MSU | Bilgisayar programı |

Sınama, gereksinim kimliğini iletisinin başında taşır: `ok(kosul, '[KIM-01] aynı numara aynı kişi')`. Koşucu kimlikleri
bu iletiden çıkarır. Böylece eski `ok()` çağrılarının biçimi değişmez. Kapının kuralları:

- Bir sınama kataloğda olmayan bir kimlik taşırsa kapı kırmızı olur.
- Sınaması olmayan gereksinim raporda "kapsanmadı" diye görünür. Bu kapıyı kırmızı yapmaz, ama sayısı raporun ilk sayfasında durur.

Hesap gereksinimleri (toplama tarihi, gecikme, durma oranı, numune süresi, fazla mesai, harcama toplamları) ilk sürümde
sınamaya tek tek bağlanır. Öbür alanlarda başlangıçta dosya düzeyinde bağlantı yeterlidir.

Power BI dosyası (başka bir çalışmada eklendi) için bu makinede sınama yok. En az bir sınama dosyası yazılır: üretilen
dosyanın sayfaları ve sütunları, TC kimlik numarası bulunmaması, boş veriyle davranış.

### 7.5 GitHub iş akışları

- `.github/workflows/testler.yml`: her dala gönderimde, çekme isteğinde ve başka bir iş akışından çağrıldığında çalışır.
  - Ortam: ubuntu-latest, Node 22.
  - Adımlar: `npm ci` (tests/), `npx playwright install --with-deps chromium`, sözdizimi ve ESLint, ardından `node tests/calistir.js`.
  - Koşucu dört dosyayı aynı anda çalıştırır. Rapor (md, pdf, json) ve sınamaların aldığı ekran görüntüleri yapıt (artifact) olarak saklanır.
- `testler.yml` kendi başına yalnız `main` dışındaki dallarda ve çekme isteklerinde çalışır. `main`'de, aynı gönderimde üç kez çalışmasın diye, yalnız derleme iş akışlarının içinden çağrılır.
- `apk.yml` ve `masaustu.yml`: başa `testler` işi eklenir (`uses: ./.github/workflows/testler.yml`), derleme işine `needs: testler` yazılır. Dosya adları ve tetikleyiciler aynı kalır.
- `apk.yml`'nin `paths-ignore` listesine `tests/**` ve `docs/**` eklenir: yalnız test ya da belge değişikliği yeni APK sürümü çıkarmaz, ama dal ve çekme isteği sınaması yine çalışır. `masaustu.yml` zaten yalnız kendi yollarında tetiklenir.
- Test raporu `testler` işinde yapıt olarak yüklenir (`upload-artifact`), sürüm adımında indirilir (`download-artifact`).
- Sürüm adımı `test-raporu-1.0.N.pdf` ve `.md` dosyalarını sürüm sayfasına ekler. `CHANGELOG.md`'deki ilgili bölüm sürüm açıklamasına yazılır.
- Testler iki iş akışında ayrı ayrı çalışır (yaklaşık 5–8 dakika, aynı anda). Toplam süre 15 dakikayı aşarsa sınamalar bir matrisle iki işe bölünür.

### 7.6 Statik denetim

`tests/eslint.config.js` şu dosyalara uygulanır:

- `app/src/main/assets/www/js/*.js`: tarayıcı ortamı, script dosyası, uygulamanın kendi genelleri (DT, VD, RP …) tanımlı.
- `masaustu/*.js`: Node ortamı.

Hata sayılan kurallar: `no-undef`, `no-redeclare`, `no-dupe-keys`, `no-unreachable`, `no-func-assign`.
`no-unused-vars` yalnız uyarıdır. İlk çalıştırmada çıkan gerçek hatalar düzeltilir. Kural kapatmak yalnız satır düzeyinde
ve gerekçeli yorumla yapılır.

### 7.7 Test raporu

Koşucu `tests/rapor/` altına `test-raporu.md`, `.html`, `.pdf` (HTML'den Chromium ile) ve `.json` yazar. Rapor Türkçedir ve
şunları içerir:

- Başlık: sürüm, commit, tarih, süre.
- Özet: dosya sayısı, sınama sayısı, geçen, kalan.
- Gereksinim tablosu: kimlik, cümle, sınama sayısı, durum; kapsanmayanlar ayrıca listelenir.
- Dosya tablosu.
- Kalan sınamaların ayrıntısı.
- Kullanılan ortam: tarayıcı sürümü, saat dilimi, sabit tarih.

### 7.8 Sürüm notları

`CHANGELOG.md` en yeniden eskiye yazılır. 1.0.67–1.0.72 bölümleri README'deki anlatımdan ve commit geçmişinden
çıkarılarak başlatılır. Bundan sonra her sürümde güncellenir. Sürüm iş akışı ilgili bölümü sürüm açıklamasına koyar.

## 8. Doğrulama: kapının kendisi nasıl kanıtlanır

1. `main` üzerinde bütün testler yeşil.
2. Ayrı bir dalda bir iddia bilerek bozulur. Testler iş akışı kırmızı olur. Bu dal `main` olmadığı için sürüm denemesi yapılmaz; dal silinir.
3. `main` üzerinde aynı bozukluk bir çekme isteğiyle denenir: birleştirilmeden önce kırmızı görünür.
4. Yeni sürümün sayfasında test raporu PDF'i durur ve gereksinim tablosu dolu.
5. Toplam süre ölçülür ve rapora yazılır.

## 9. Kararlarım (kullanıcının görmesi için)

- Testler yeniden yazılmıyor, taşınıyor (yaklaşım A).
- Rapor Türkçe ve PDF, ayrıca Markdown.
- Kararsız sınama için kendiliğinden yeniden deneme yok.
- Gereksinim kimliği iletinin başında taşınıyor; eski `ok()` biçimi değişmiyor.
- Hesap gereksinimleri sınamaya tek tek, öbürleri başlangıçta dosya düzeyinde bağlanıyor.
- Gerçek veriyle yapılan sayım denetimleri yerelde kalıyor.
- Excel şablonu sınamada kodla üretiliyor; kullanıcının dosyası depoya girmiyor.
- Yalnız test ya da belge değişikliği yeni APK sürümü çıkarmıyor.
- Kapıyı atlatan bir "acil yayın" düğmesi yok. Acil düzeltmede de sınamalar geçmeli; kırmızı sınama ya düzeltilir ya da gerekçesiyle güncellenir.
- Power BI için yeni sınama dosyası yazılıyor.

## 10. Uygulayıcıya kalanlar

- Gereksinim kataloğunun tam metni. Taslak uygulayıcı tarafından yazılır, ilk sürümle kullanıcıya gösterilir.
- Dosyaların yeni adları, koşucunun paralellik ayarı, raporun görsel düzeni.
- ESLint'in ilk çalıştırmada bulduğu her hatanın tek tek düzeltilmesi.
