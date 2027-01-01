# Mesajlaşma: bölgeler, personel ve Koordinasyon birimleri (1.0.134)

Serbest sohbet değil, **sürece bağlı yazışma**: mesaj bağışçının kaydına bağlıdır, kimden yanıt beklendiği, son günü ve okunup okunmadığı görünür.
Web’e geçişte ekran ve kayıt değişmez; yalnız taşıma yolu değişir. Sunucu tarafı hazırdır ve sınanmıştır.

| Dosya | İş |
| --- | --- |
| `js/mesaj.js` (`MSJ`) | Olay biçimi ve kuralları, konular, kimde, geciken, arama, istatistik, mesaj dosyası. DOM yok |
| `js/mesaj-ekran.js` | `/mesaj`, `/mesaj/k/<konu>`, `/mesaj/yeni`, `/mesaj/baglanti`, `/mesaj/ist`; saklama ve eşitleme. Bağlandığı yer: `app.js` › `MSE` |
| `js/mesaj-pg.js` (`MSJPG`) | `dt_mesaj` şeması (SQL) ve bilgisayar programının istemcisi |
| `sunucu/mesaj-sunucu.js` | Web sunucusu: sayfalar ve mesaj uçları (Node.js 18+, ek bağımlılık yok) |

## Kavramlar

- **Birim:** `B:OAN` (bölge; veri kaynağındaki kod), `K:es`, `K:mih`, `K:mali`. Konu en çok iki birim arasındadır; birim içi konu tek birimlidir.
- **Duyuru:** Koordinasyon birimi → seçilen bölgeler. Cevaplanmaz; gönderen kimin okuduğunu görür, bölge başka bölgenin okumasını görmez.
- **Kimde** (`MSJ.kimde`): soran son yazdıysa karşı birimde; karşı birim yanıtladıysa kimsede değildir (“Yanıt geldi”), yanıtında soru (?) varsa sorandadır.
  Son günü geçen ve karşı birimde olan konu **gecikmiştir**.
- **Personel rolü:** yalnız kendine atanan, adına yazılan ya da yazdığı konuyu ve duyuruları görür. Bu, roldeki öbür kısıtlar gibi görünümdür; veri sınırı
  **birimdir** ve veritabanında denetlenir.
- **Yanıttaki gün** (numune, randevu, DTL teslimi) onayla eşleşme kaydına da yazılır; süreç yalnız ileri gider.
- T.C. Kimlik No yazılan mesaj gönderilmez (uygulamada ve veritabanında denetlenir). Ek dosya gönderilmez.

## Olay günlüğü

Her şey değişmez bir olaydır; konu olaylardan hesaplanır. Aynı olay iki yoldan gelirse kimliğinden tanınır. Düzeltme ve silme yoktur: geri alınan
mesajın metni gösterilmez, kaydı durur.

`{ id, konu, tip, birim, kisi, zaman, g, no, alindi }` · `tip`: `ac`, `yaz`, `oku`, `durum`, `sure`, `ata`, `geri` · alanlar `js/mesaj.js` başında.
Sıra `no` (sunucu) ile; gönderilmemiş olay cihaz saatiyle sona gelir.

## Taşıma yolları (kendiliğinden seçilir)

1. **Web:** sayfada `<meta name="dt-mesaj" content="/api/mesaj">` varsa. Yeni mesaj haberi anında gelir (EventSource).
2. **Bilgisayar programı:** merkez veritabanına bağlıysa 15 saniyede bir; ana bağlantıdan ayrı bir bağlantıyla (`masaustu/pg.js`, `mesaj:` ön eki).
3. **Dosya:** bağlı olmayan cihaz ve telefon (internet izni yoktur). `DonorTakip_Mesaj_<BİRİM>_<tarih>.json`, bütünlük özetiyle. Hedef kendi birimiyse
   bölge bilgisayarı aldığı mesajları veritabanına iletir.

Cihazdaki günlük IndexedDB’de `mesaj` anahtarındadır; uygulamanın yedeğine, bölge bildirimine ve Power BI’a girmez.

## Veritabanı (`dt_mesaj`)

Kaynağın şemasından (`dt`) ayrıdır: ana kaynak yeniden kurulunca yazışmalar durur. Kurulum: kurulum paketindeki `mesajlasma.sql` ya da bilgisayar
programında Mesajlar › Bağlantı › “Mesajlaşmayı veritabanına kur” (veritabanını kuran kullanıcıyla). Yeniden çalıştırılabilir.

- Uygulama rollerinin tablolara yetkisi yoktur; yalnız `dt_mesaj.gonder`, `al`, `birimlerim` çağrılır. Birim oturumdan belirlenir: `dt.yetki_bolge`,
  Koordinasyon rolleri, `dt_mesaj.yetki_birim`.
- Numaralar yazılış sırasındadır (danışma kilidi): imleçle okuyan hiçbir olayı atlamaz.
- Saklama süresi: `SELECT dt_mesaj.temizle(DATE '2026-01-01');` o günden önce kapanmış konuları ve duyuruları siler; yalnız şemanın sahibi çalıştırır.
  Süreyi kurum (KVKK birimi) belirler. Cihazlardaki kopyalar silinmez.

## Web’e geçiş: BT’nin yapacakları

1. `mesajlasma.sql` çalıştırılır. Sunucunun kullanıcısı: `CREATE ROLE dt_mesaj_sunucu LOGIN; GRANT dt_web TO dt_mesaj_sunucu;`
2. Kişiler: `INSERT INTO dt_mesaj.yetki_birim VALUES ('web', 'kullanici@kurum', 'B:OAN', 'AD SOYAD');` (kişi başına birim satırı; ad mesajda görünür).
3. Kurum girişi (Active Directory, Microsoft Entra ID) yapan ters vekil kurulur (IIS, nginx…); TLS oradadır. Vekil doğruladığı kullanıcı adını bir
   başlıkla iletir ve **dışarıdan gelen aynı adlı başlığı siler**.
4. `node sunucu/mesaj-sunucu.js`; ayarlar dosyanın başında (`DT_PG_…`, `DT_KIMLIK_BASLIK`, `DT_VEKIL`, `DT_PORT`). Sunucu yalnız vekilin eriştiği adresi dinler.

Kurum uçları kendi platformunda yazabilir; sözleşme:

| Uç | Yanıt |
| --- | --- |
| `GET /api/mesaj/ben` | `{ ad, birimler }` · 401 kimlik yok · 403 birim yok |
| `GET /api/mesaj/olaylar?sonra=N` | `{ olaylar, imlec, dahasi }` |
| `POST /api/mesaj/olaylar` `{ olaylar }` | `{ kabul: [{ id, no, alindi }], ret: [{ id, neden }] }` · `X-Donor-Takip: 1` başlığı ve aynı adres gerekir |
| `GET /api/mesaj/akis` | `text/event-stream`: yeni olayın numarası; içerik yoktur |

Bu adım yalnız mesajlaşmayı web’e taşır. Uygulamanın öbür kayıtları tarayıcıda, açılan cihazda durur; onların web’e geçişi ayrı iştir.

## Testler

`tests/mesaj.test.js` (kurallar), `tests/mesaj-pg.test.js` (gerçek PostgreSQL: yetki, değişmezlik, eşzamanlı yazma, kuralların uygulamayla aynı olması),
`tests/mesaj-arayuz.test.js` (ekranlar, roller, dosya), `tests/mesaj-web-arayuz.test.js` (sunucu ve üç tarayıcı arasında canlı yazışma).
