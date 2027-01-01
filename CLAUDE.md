# Donör Takip: çalışma kılavuzu

Android uygulaması (WebView, çevrimdışı) ve Windows programı (Electron). İkisi de aynı sayfaları kullanır:
`app/src/main/assets/www`. Kullanıcıyla Türkçe konuş; kısa yaz, sonucu ve indirme bağlantısını ver.

## Okuma kuralları (kotayı en çok bunlar belirler)

- `www/js/app.js` (13.600+ satır, 1,4 MB) ve `README.md` (184 KB) **hiçbir zaman baştan sona okunmaz**.
- Önce bölüm başlığını bul, sonra yalnız o satır aralığını oku:
  - `grep -nE '/\* ?[-=]{4,} |// ?[-=]{4,} ' app/src/main/assets/www/js/app.js | grep -i 'nak'` (büyük “İ”, `-i` ile eşleşmez: kelimenin “i”siz parçasını ara)
  - `grep -nE '^## ' README.md`
- Tek satırı çok uzun dosyaları ekrana basma: `js/pdf-font.js`, `js/pdf-logo.js`, `js/harita.js`, `js/defaults.js`. Arama çıktısını `| cut -c1-200` ile kes.
- Uzun çıktıyı dosyaya yaz, yalnız hatayı oku: `node tests/X.test.js > /tmp/x.log 2>&1 || tail -40 /tmp/x.log`
- Bir dosyayı değişmedikçe ikinci kez okuma. Dosyayı baştan yazma, yalnız ilgili yeri düzenle.
- Ekran görüntüsünü yalnız değişen ekran için al: bir telefon, bir bilgisayar.
- Alt ajan (subagent) yalnız kullanıcı isterse.

## Nerede ne var (`app/src/main/assets/www/js/`)

| İş | Dosya |
| --- | --- |
| Bütün ekranlar, yönlendirme (`route`, `render`), roller, ayarlar | `app.js` |
| Görev, aşı, uyarı, takip hesapları (Excel formülleri) | `logic.js` |
| Tekrar toplama (2., 3. toplama, DLİ): gelen form hangi süreç, süreçleri tarihe göre eşleme; ayrıntı `docs/toplama.md` | `toplama.js` |
| Eşleşme | `eslesme.js` |
| Eşleşme kaydında kişi bilgileri (T.C. no, adres, ilişkili kişi); il ve ilçe listesi | `es-kisi.js`; `il-ilce.js` |
| Red durumu (geçici, kalıcı, tıbbi), kan grubu, doğum / düşük, hasta yaşı istatistiği; sayfaları; ayrıntı `docs/es-red.md` | `es-red.js`; `es-red-ekran.js` |
| Eşleşmenin sonucu: Vazgeçme ve Sistem İnaktivasyonu nedenleri, kamuoyu sebepleri; formun Sonuç bölümü; kaydın sonucu hep `ES.sonuc(r)`, nedeni `ES.nedenAd` ile okunur; ayrıntı `docs/es-neden.md` | `es-neden.js`; `es-neden-ekran.js` |
| T.C. Kimlik No: denetim, dosyadan okuma, kişi dizini (`T.tc`; sütuna ve Power BI’a yazılmaz; veritabanında yalnız kısıtlı tabloda) | `tckn.js` |
| Donör Profili | `profil.js` |
| Harcama, yemek kartı | `harcama.js`, `yemekkart.js` |
| Personel mesai; ay hesabı `docs/mesai-hesabi.md` | `mesai.js` |
| Mesai koruması: Koordinasyon görünümünde mesai yok, kendi bölgesine geçiş, büyük azalma denetimi, kayıtları geri getirme; ayrıntı `docs/mesai-koruma.md` | `mesai-koruma.js` |
| Raporlar, PDF yazma; Organizasyon Talebi formunun PDF’ini okuma | `rapor.js`, `pdf-rapor.js`; `pdf-text.js` |
| Genel PDF okuyucu (yazı, konum, tablo çizgileri); korumalı PDF’i boş şifreyle açma | `pdf-oku.js`; `pdf-sifre.js` |
| TÜRKÖK Bağışçı Kabul ve Ret Kriterleri: belgeyi maddelere ayırma ve Türkçe arama; ekranı; ayrıntı `docs/kriter-arama.md` | `kriter.js`; `kriter-ekran.js` |
| Kurye belgesi (Hücresel Ürün Taşıma Belgesi): Organizasyon Talebi kitabını okuma, doldurma, çizim, barkod, PDF; ekranı; ayrıntı `docs/kurye-belgesi.md` | `kurye-belge.js`; `kurye-belge-ekran.js` |
| Haftalık ürün taşıma tablosu (Planlama › Taşıma tablosu): satırlar, toplama ili × gün programı, elle yazılan kurye adı, PDF, Excel, ekran; ayrıntı `docs/tasima-plani.md` | `tasima-plani.js` |
| Bakanlıktan gelen taşıma tablosunu okuma (Excel, PDF) ve kendi tablomuzla karşılaştırma (Planlama › Bakanlık) | `tasima-kiyas.js` |
| SAP’den aktarma (Koordinasyon Mali İşler › SAP): listeyi okuma, gider tablosuyla eşleme, öğrenme ve öneri, Power BI’a bağlı dosya (`Gider.kök`), muhasebe denetimi; ekranı; ayrıntı `docs/sap.md` | `sap.js`; `sap-ekran.js` |
| Koordinasyon Mihmandarlık’ta Donör Kartları ve Hasta Kartları (iş emirlerinden; eşleşme yalnız okunur) | `mih-kart.js` |
| Personel ataması’nda uçuş (şirket, kod, havalimanı, saat); kaydı `kurye-belge-ekran.js` › `seferYaz` | `ucus.js` |
| Excel okuma / yazma, kullanıcının şablonunu doldurma | `xlsx-io.js`, `xlsx-tablo.js` |
| Excel’den veri al, içe aktarma kapısı | `veri-al.js`, `ice-aktar.js` |
| Veri denetimi, değişiklik kaydı, hesap öz-testi | `denetim.js` |
| Gelen Çalışma Programı’nı okuma (WhatsApp) | `programal.js` |
| Power BI dosyası | `powerbi.js` |
| Türkiye geneli, harita, ortak klasör | `gm.js`, `harita.js`, `turkiye.js` |
| Koordinasyon tabloları ve üç birimin iş mantığı | `koor-tablo.js`, `koor-es.js`, `koor-mih.js`, `koor-mali.js` |
| Koordinasyon ana sayfası ve masaları (günün işi, veri kontrolü); birim istatistikleri; Mihmandarlık’ın ek kartları (hastanelere göre ret, merkezler); ek grafik biçimleri; ekranları | `koor-is.js`; `koor-ist.js`; `koor-ist-mih.js`; `grafik.js`; `koor-ekran.js` |
| 18 bölge kurulumu, paket, bildirim, mutabakat | `bolge-kur.js` |
| Ana kaynak (Türkiye veri kaynağı dosyası) | `veri-kaynagi.js` |
| PostgreSQL modeli; istemcisi | `postgres.js`; `masaustu/pg.js` |
| Mesajlaşma: olay günlüğü ve kurallar; ekranlar ve eşitleme; veritabanı şeması `dt_mesaj`; web sunucusu; ayrıntı `docs/mesajlasma.md` | `mesaj.js`; `mesaj-ekran.js`; `mesaj-pg.js`; `sunucu/mesaj-sunucu.js` |
| Mine simgeler: madalyon, düğme, seçili sekme ve menüdeki dolu, ışıklı simgeler (`mine(simge)`; ad `data-simge`; düğmedekini `SIMGE.izle` değiştirir); amblem dosyalarını kurumun görselinden üreten betik | `simge.js`; `araclar/amblem-uret.py` |
| T.C. Kimlik No veritabanında (`dt.bagisci_kimlik`): ekranı; ayrıntı `docs/tc-kimlik-veritabani.md` | `pg-kimlik.js` |

Görünüm `css/app.css`; yalnız bilgisayarın görünümü `masaustu/arayuz/`. Kurallar (amblem, porselen yüzey, madalyon, mine ışığı, düğme, simge, renk) `docs/gorunum.md`. Amblem dosyaları elle düzenlenmez: `araclar/amblem-uret.py` üretir. Windows kabuğu `masaustu/main.js`.
Android kabuğu `app/src/main/java/com/oabkm/donortakip/`. `transfer/` ayrı bir uygulamadır (Antalya Transfer).

**Yeni bölüm `app.js` içine değil, kendi dosyasına yazılır** (`js/<bolum>.js`); dosya `index.html`’e `app.js`’ten önce eklenir.

## Test

- Çalışırken yalnız değişen modülün testini çalıştır (`tests/<modül>.test.js`). Yayından önce hızlı testlerin tamamını bir kez.
- Hızlı testler tarayıcı istemez: oztest, powerbi, veri-al, gm, profil, es-kisi, koor-tablo, koor-es, koor-es-2026, koor-mih-mali, koor-ist,
  ice-aktar, altyapi, bolge-kur, veri-kaynagi, kriter, kurye-belge, tasima-plani, tasima-kiyas, sap, mih-kart, ucus, toplama, bolge-yazi, mesai-koruma, mesai, es-red, es-neden, gorunum, mesaj. PostgreSQL sunucusu isteyenler: pg-istemci, postgres, mesaj-pg.
- Tarayıcı isteyenler: arayuz, veri-guvenligi, bolge-kurulum, veri-kaynagi-arayuz, kriter-arayuz, kurye-belge-arayuz, koor-mih-arayuz, bolge-yazi-arayuz, mesai-koruma-arayuz, toplama-arayuz, mesai-arayuz, es-red-arayuz, es-neden-arayuz, sap-arayuz, mesaj-arayuz,
  mesaj-web-arayuz (PostgreSQL de ister), postgres-arayuz, postgres-bolge-arayuz.
  Claude ortamında: `NODE_PATH=/opt/node-tools/node_modules DT_CHROME=/usr/bin/google-chrome node tests/veri-guvenligi.test.js`
  `arayuz` ayrıca `axe-core` ister; yoksa GitHub’da çalıştır: `gh workflow run arayuz-test.yml`.
- Tarayıcı testlerinin tamamını GitHub Actions zaten çalıştırır; burada yalnız ilgili olanı çalıştır.

## Yayın

- `main`’e gönderim APK’yı derler ve `v1.0.<sıra>` olarak yayımlar (`apk.yml`). `www/` ya da `masaustu/` değiştiyse Windows programı da
  `masaustu-guncel` etiketine çıkar (`masaustu.yml`). Testlerden biri geçmezse APK yayımlanmaz. Sürüm numarası elle yazılmaz.
- Yalnız belge değiştiyse gönderim iletisine `[skip ci]` ekle; yoksa boş yere yeni sürüm çıkar.
- Göndermeden önce `git fetch origin main` ve rebase: başka sohbetler de bu depoya gönderiyor.
- İlgili düzeltmeleri tek sürümde topla.

## Değişmez kurallar

- Depo herkese açık. Gerçek Excel, ekran görüntüsü, ad, telefon, TC ya da hasta kodu **depoya girmez**; testler yalnız uydurma veri kullanır.
- Telefon uygulamasının internet izni yoktur ve eklenmez.
- T.C. Kimlik No’nun kendisi SQL metnine, olay ve hata iletisine, günlüğe ve test çıktısına yazılmaz (yalnız sayı); Power BI’a ve bölge bildirimine girmez.
- Mesaj kuralı iki yerdedir ve aynı olmalıdır: `MSJ.dogrula` ve `dt_mesaj.sorun` (`tests/mesaj-pg.test.js` karşılaştırır). Mesaj metni günlüğe ve bildirime yazılmaz.
- Kullanıcının verisi silinmez: önce geri dönüş noktası, sonra onay.
- Donör kaydı kişi değil süreçtir: hasta kodu ve donör numarası aynı diye kayıt güncellenmez; hangi süreç olduğu `TPL` ile bulunur (`docs/toplama.md`).
- Koordinasyon görünümü (“Bölgeye gir”) kalıcı değildir: orada veri girilen yeni bir sayfa açılacaksa ya kapalı olmalı ya da çıkışta
  saklanmadığını söylemelidir (`docs/mesai-koruma.md`).
- Uygulamayı 18 bölge kullanır: bölge adı, kodu (OABKM), ili (Ankara) ya da hastanesi yazıya elle yazılmaz ve dosya yüklenirken kurulan
  tabloya konmaz. Yazı kullanılırken üretilir: `DT.ilAd()`, `DT.ilDe()`, `DT.ilIciAd()`, `ES.bagliAd()` … (ayrıntı `docs/bolge-yazi.md`;
  `bolge-yazi` ve `bolge-yazi-arayuz` testleri başka bölgede bütün sayfaları ve raporları tarar).
- “GVM” ekranda, raporda ve Excel’de yazılmaz: `DT.khbm(v)` ile KHBM gösterilir; saklanan değer “… GVM” kalır (`docs/es-red.md`).
- Hesap değiştiyse sonucu bağımsız bir yolla (Python) doğrula. Sınanamayanı açıkça söyle.

## README

Yeni özellik için en çok 15 satır ekle. Ayrıntı gerekiyorsa `docs/<bolum>.md` aç ve README’den bağla.

## Sohbet özetlenirken (compact)

Şunları koru: yapılan işin amacı, değişen dosyalar, geçen ve kalan testler, son sürüm numarası, kullanıcının verdiği kararlar.
