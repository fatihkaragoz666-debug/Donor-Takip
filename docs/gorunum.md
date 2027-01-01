# Görünüm (1.0.138)

Ana fikir: **porselen üstünde ışıklı Türk Kızılay amblemi.** Işık her yerde sol üstten gelir: amblem, madalyon, düğme ve simge ışığı
üstünden alır, gölgesini altına bırakır. Geri kalan her şey ambleme yer açar.

## Ortak öğeler

| Öğe | Nerede tanımlı | Ne işe yarar |
| --- | --- | --- |
| Porselen yüzey | `--kagit` | Ana Sayfa vitrini, bilgisayarda menünün başı, açılış ekranı, mesaj akışı. Pürüzsüz, üstten aydınlık; doku resmi yoktur (1.0.132’deki kâğıt dokusu duvar gibi göründüğü için kalktı) |
| Madalyon | `--madalyon` (`--porselen`, `--altin-halka`), `--halka` | Porselen kubbe, çevresinde altın çerçeve. Kartlarda içinde bölümün simgesi, bölüm başlığında hilal, kayıt başlığında baş harfler. Renkli madalyon (`--parilti`): ayarlar satırı, yuvarlak düğme, duyuru |
| Mine ışığı | `--cila` | Renkli kart ve düğmenin üst yarısındaki parlaklık. En çok %13’tür ve kartın alt yarısına inmez: beyaz yazı en parlak yerde de 4,5:1 kalır |
| İplik deseni | `--tel` | Bölüm renginin üstünde ince, soluk çizgiler (en çok %16); yazının okunmasını bozmaz |
| Gül deseni | `--gul` | Vitrinde amblemin arkasında ince altın çizgiler; ortası ve kenarı boştur |

Çizgiler: Ana Sayfa ve menü başında kırmızı ve altın çift çizgi, bölümlerde tek altın çizgi. Bölüm başlığından (`.sec-title`) sonra
satır sonuna kadar altın ince çizgi. Uyarı ve gösterge kartlarında renk **üst** kenardadır (`.ustc`, `.kpi`); sol şerit kullanılmaz.
Renkli katmanlı zeminde ışık en üst katmandır: konumu ya da boyutu ayrı yazan kural üç katmanı da sayar (`0 0, …, 0 0`).

## Amblem

- Bütün amblem dosyalarını `araclar/amblem-uret.py` kurumun görselinden (`img/kizilay-banner.jpg`) üretir: `img/kizilay-logo.webp`
  (960 × 1080), `img/hilal.webp` (780 × 912), açılış (`drawable-xxhdpi/acilis_logo.webp`), uygulama simgesi (`mipmap-*`,
  `masaustu/gorsel`) ve PDF başlığı (`js/pdf-logo.js`, beyaz zeminde JPEG; ekrana basılmaz).
- Biçim çizilmez, ölçülür: hilalin kenarı ve yazı görseldeki piksellerden çıkarılır; kenar yumuşatılır ve büyütülür. Önceki dosya
  görselin 2,5 katına büyütülmüş hâliydi, bulanıktı.
- Eklenen yalnız ışıktır: hilal kabartma mine gibidir (yuvarlatılmış kenar, hafif kubbe, parlak üst kat) ve zemine gölgesi düşer.
  Rengi Kızılay kırmızısıdır (arayüzdeki `--kizilay` ailesi). Yazı düz kalır. Kırpılmaz, eğilmez, üstüne yazı binmez.
- Ana Sayfa: telefonda 214 px (dar telefonda 188), bilgisayarda 226 px. Üst çubuk Kızılay kırmızısıdır (`html.anasayfa`).
- Bilgisayar menüsünün başında 132 px. Ana Sayfa’da büyük amblem içerikte olduğu için orada programın adı yazar; iki amblem yan yana durmaz.
- Kurye belgesi ve donör izin belgesi gibi resmî biçimler değişmez. Açılış: `drawable/acilis.xml`, `values-v31`, `#acilis`;
  zemin rengi `colors.xml › kagit`, `--kagit` ile aynıdır.
- Kurum başka bir görsel verirse dosya `img/kizilay-banner.jpg` yerine konur ve betik yeniden çalıştırılır.

## Düğmeler

Düğme bir nesnedir: üst kenarında ince parlak çizgi, altında kendi renginde gölge vardır; basınca içeri gömülür. İkincil düğme
porselendir. Ana düğmelerin hepsi tek kuraldan gelir (`.btn.pri, .btn.newdonor, …`): `--dk1` açık ton, `--dk2` derin ton; yeni renkli
düğme yalnız bu iki değeri yazar. Seçili sekme, çip ve seçenek aynı mineyi kullanır.

## Simgeler

- **Çizgi simge** (`app.js › I, IK`): satır içinde, arama kutusunda, seçili olmayan alt sekmede; ok, artı gibi yön ve işlem işaretleri.
- **Mine simge** (`js/simge.js`): madalyonda, düğmede, üst çubukta, seçili alt sekmede ve bilgisayar menüsünde. Dolu gövde yazı
  rengindedir (madalyonda bölümün rengi), üstünde ışık vardır; küçük vurgu altındır. Ayrıntılar (kapı, sayfa, satır) boyanmaz,
  gövdeden **kesilir**: arkadaki zemin görünür. Bu yüzden simge her zeminde doğrudur (porselen madalyon, lacivert düğme, kırmızı üst
  çubuk) ve zemine göre ayrı kural yazılmaz. Katmanlar `simge.js` başında anlatılır.
- Ortak tanımlar (ışık ve altın geçişleri, maskeler) `SIMGE.TANIM`’dadır; betik yüklenirken sayfanın başına bir kez eklenir. Tanım
  yoksa maskeli gövde çizilmez: simge başka bir belgeye (yeni pencere, çerçeve) taşınacaksa önce `SIMGE.tanimla(belge)` çağrılır.
- Çizgi simgenin adı `data-simge` özniteliğindedir (`data-i` uygulamada eylem özniteliğidir, kullanılmaz). `mine(simge)` aynı adın dolu
  karşılığını verir; yoksa çizgi simge kalır. Yeni madalyon `'<span class="ai">' + mine(simge) + '</span>'` diye yazılır.
- Düğmeye (`.btn`) ve üst çubuk düğmesine (`#top .icon`) çizgi simge yazılır; `SIMGE.izle()` (açılışta bir kez, `app.js`) adı olanı
  dolu karşılığıyla değiştirir, sonradan eklenen düğmeleri de. Kapsam `SIMGE.SECICI`’dedir.
- Yeni simge: `simge.js › S` içine katmanlarıyla eklenir; aynı adda çizgi simge `I` ya da `IK` içinde olmalıdır.

## Yazı

“DT Baslik” (Montserrat alt kümesi) sayfa, bölüm ve kart başlıklarında ve büyük sayılarda; “DT Arayuz” geri kalan her yerde.

## Renk

Bölüm renkleri aynıdır. Kartlar ana renkten derin tona geçer; üstlerinde mine ışığı ve iplik deseni vardır. Beyaz ve `--altin-yazi`
yazılar yalnız ana ve derin tonun üstünde durur; altın yazı kartın alt yarısındadır.

## Test

`tests/gorunum.test.js`: dosyalar, karşıtlık (4,5:1; yüzeyin en koyu, ışığın en parlak yerinde), amblem dosyalarının ölçüleri, mine
simgelerin kurulması, maskeleri ve ortak tanımlar, madalyonların dolu simge kullanması, düğme kuralları, açılış ekranı, PDF başlığı.
`tests/arayuz.test.js`: amblem yüklü ve bütün görünüyor mu, bölüm başlığı madalyona biniyor mu, telefonda taşma, gerçek karşıtlık (axe).
