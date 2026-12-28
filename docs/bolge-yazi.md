# Bölgeye göre yazılar

Uygulama Orta Anadolu BKM’de doğdu; yazılarında bölgenin kodu (OABKM), merkez ili (Ankara) ve hastaneleri geçiyordu. 18 bölge aynı
uygulamayı kullanır: her bölge ekranlarında ve raporlarında **kendi** kodunu, ilini ve hastanelerini görmelidir.

## Hata neydi (1.0.121’de düzeltildi)

Eşleşme › Veri Kontrolü başka bölgelerde de “OABKM Bağlıları” yazıyordu. Kuralların yazıları `eslesme.js` yüklenirken bir kez kurulan bir
listedeydi (`ES.KONTROLLER`); o anda bölge henüz okunmamış, kod varsayılan (OABKM) olduğundan yazı öyle kalıyordu. Bölge sonradan
ayarlansa da (`ES.merkezAyarla`) liste yeniden kurulmuyordu. Aynı türden üç yer vardı: `ES.KONTROLLER`, `YK.IKAMET` (“Ankara içi / dışı”),
`RP.TURLER` (rapor açıklaması). Ayrıca raporlarda (`rapor.js`) il adı 20 yerde elle “Ankara” yazılmıştı; ekranlar `DT.ilAd()` kullanırken
PDF ve Excel raporları başka bölgede de “Ankara içi”, “Ankara’da doz” diyordu.

## Kural

- **Bölge adı, kodu, ili ya da hastanesi yazıya elle yazılmaz.** Yazı kullanılırken şunlardan üretilir:

  | İhtiyaç | Kaynak | Örnek (Ege) |
  | --- | --- | --- |
  | merkez ili | `DT.ilAd()` | İzmir |
  | ’de, ’den, ’deki | `DT.ilDe()`, `DT.ilDen()`, `DT.ilDeki()` | İzmir’de, İzmir’den, İzmir’deki |
  | içi, dışı | `DT.ilIciAd()`, `DT.ilDisiAd()` | İzmir içi, İzmir dışı |
  | bölge kodu | `DT.MERKEZ.kod`, `ES.KOD` | EBKM |
  | bağlı merkezler sütunu | `ES.bagliAd()` | EBKM Bağlıları |
  | yemek kartında ikamet adı | `YK.ikametEtiket(k)` | İzmir içi |
  | hastane adı | bölgenin listesi (`state.lists.hastane`, `asiCift`, `yatis`) | Ayarlar › Listeler’deki adlar |

- **Dosya yüklenirken kurulan tabloya bölge yazısı konmaz** (`XX.TABLO = [… + ES.KOD + …]` gibi). Yazı bir işlevin içinde üretilir
  (`ES.kontroller()`), ya da tabloda yalnız anahtar durur, adı işlev verir (`YK.IKAMET` ve `YK.ikametEtiket`).
- Ekler elle yazılmaz (“’da”, “’dan”): il adına göre değişir (Gaziantep’te, İzmir’de, Van’da). `DT.ilEk(ad, 'de' | 'den')`.
- Bir kural belirli bir hastaneye bağlıysa (20 kg kuralı: adında ONKOLOJİ geçen hastane, `logic.js` `x.onk`), kuralı anlatan cümle yalnız
  bölgenin listesinde öyle bir hastane varken gösterilir (`onkKural()`, `app.js`). Kılavuzdaki örnek hastane adları bölgenin listesinden
  alınır (`ornekHastane()`).

## Bilerek bırakılanlar

- 18 bölgenin, illerin ve bağlı merkezlerin listeleri (`DT.MERKEZLER`, `DT.MERKEZ_KBM` …) ve Türkiye Geneli ekranları: veridir.
- Varsayılanlar: merkezi seçilmemiş eski kurulum Orta Anadolu sayılır (`DT.merkezVarsayilan('OABKM')`).
- Ayarlar › Merkez’de ilk kurulumdaki açıklama (“Varsayılan liste Orta Anadolu BKM’nin hastaneleridir”): hazır listenin neden boşaltıldığını anlatır.
- Power BI dosyasındaki “Ankara İçi” sütunu: eski raporlar bozulmasın diye durur; bölgeden bağımsız bilgi “Şehir İçi” sütunundadır.
- 20 kg kuralının kendisi (hesap): adında ONKOLOJİ geçen hastanede çalışır. Bölgelere göre değişecekse bu bir kural kararıdır.
- Değişiklik kaydı (eski değeri gösterir) ve hesap öz-testi (kendi sabit örnekleriyle çalışır).
- Windows programının yayımcı adı (`masaustu/package.json`: “OABKM Kök Hücre Birimi”): programı hazırlayan birimdir, bölgeye göre değişmez.
- Hazır anahtar kelime listeleri (`tasAnahtar`, `basAnahtar`: nakil merkezi → şehir): Türkiye’deki nakil merkezlerinin listesidir, veridir;
  her bölge Ayarlar › Listeler’den kendi merkezlerini ekler.

## Testler

- `tests/bolge-yazi.test.js` (hızlı): 18 ilin ekleri; eşleşme yazıları bölge değişince değişir, geri dönünce geri gelir; bölge değiştikten
  sonra hiçbir modülün tablosunda Orta Anadolu’nun adı kalmaz; 17 bölgede 16 rapor türü özet ve ayrıntılı; Orta Anadolu’nun kendi yazıları
  eskisi gibi; kaynak kodda elle yazılmış kalıp yok.
- `tests/bolge-yazi-arayuz.test.js` (gerçek tarayıcı): uydurma veriyle başka bölge kurulur; ana sayfadan başlayıp bütün bağlantılar izlenerek
  her sayfa gezilir (yeni sayfa kendiliğinden gezilir), bütün rapor modelleri kurulur, uygulama yeniden açılır, bilgisayar görünümü okunur.
  İzin verilen yerler dosyadaki `IZIN` listesindedir; oraya yalnız veri gösteren yerler eklenir.
- `tests/bolge-kurulum.test.js`: Koordinasyon’un “Bölgeye gir” görünümünde Veri Kontrolü girilen bölgenin koduyla yazar.
- Uydurma bölge verisi: `tests/bolge-ornek.js` (içinde Orta Anadolu’ya ait hiçbir ad yoktur; yasak kelime listesi de buradadır).

Yeni bir yazı testte kalırsa: yazıyı yukarıdaki kaynaklardan üretin. İzin listesine eklemek yalnız gerçekten veri olan yerler içindir.
