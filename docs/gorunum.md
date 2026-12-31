# Görünüm (1.0.132)

Ana fikir: **beyaz kâğıt üstünde Türk Kızılay amblemi.** Amblem bir kutunun içinde küçük durmaz; kurumun kendi görselindeki gibi
kâğıdın üstünde, büyük ve gölgesiyle durur. Geri kalan her şey ona yer açar.

## Üç ortak öğe

| Öğe | Nerede tanımlı | Ne işe yarar |
| --- | --- | --- |
| Kâğıt | `--kagit` (`img/kagit.jpg`) | Ana Sayfa vitrini, bilgisayarda menünün başı, açılış ekranı, madalyonların içi |
| Madalyon | `--halka` | Kâğıt daire, altın halka. Kartlarda içinde bölümün simgesi, bölüm başlığında hilal, kayıt başlığında baş harfler |
| İplik deseni | `--tel` | Bölüm renginin üstünde ince, soluk çizgiler (en çok %16); yazının okunmasını bozmaz |

Çizgiler: Ana Sayfa ve menü başında kırmızı ve altın çift çizgi, bölümlerde tek altın çizgi. Bölüm başlığından (`.sec-title`) sonra
satır sonuna kadar altın ince çizgi. Uyarı ve gösterge kartlarında renk **üst** kenardadır (`.ustc`, `.kpi`); sol şerit kullanılmaz.

## Amblem

- `img/kizilay-logo.webp` ve `img/hilal.webp`, `img/kizilay-banner.jpg`’den kâğıt zemini ayrılarak üretildi: kenarları temiz, gölgesi
  saydam. Çizilmedi, renkleri değiştirilmedi. Yeniden çizilmez, kırpılmaz, eğilmez, üstüne yazı binmez.
- Ana Sayfa: telefonda 214 px (dar telefonda 188), bilgisayarda 226 px. Üst çubuk Kızılay kırmızısıdır (`html.anasayfa`).
- Bilgisayar menüsünün başında 132 px. Ana Sayfa’da büyük amblem içerikte olduğu için orada programın adı yazar; iki amblem yan yana durmaz.
- PDF raporlarının başlığı: `js/pdf-logo.js` (JPEG, base64; ekrana basılmaz). Kurye belgesi ve donör izin belgesi gibi resmî biçimler değişmez.
- Uygulama simgesi (`mipmap-*`, `masaustu/gorsel`): hilal güvenli alanı doldurur. Açılış: `drawable/acilis.xml`, `values-v31`, `#acilis`.

## Yazı

“DT Baslik” (Montserrat alt kümesi) sayfa, bölüm ve kart başlıklarında ve büyük sayılarda; “DT Arayuz” geri kalan her yerde.

## Renk

Bölüm renkleri aynı; yalnız Donör Kayıt ve Arşiv hardaldan koyu bronza geçti (#6A4F1F). Kartlar ana renkten derin tona düz geçişlidir;
köşe ışığı, cam kutu, halka ve soluk büyük simge kaldırıldı. Beyaz ve `--altin-yazi` yazılar yalnız ana ve derin tonun üstünde durur.

## Test

`tests/gorunum.test.js`: dosyalar, karşıtlık (4,5:1), amblem ölçüleri, açılış ekranı, PDF başlığı. `tests/arayuz.test.js`: amblem yüklü
ve bütün görünüyor mu, bölüm başlığı madalyona biniyor mu, telefonda taşma, gerçek karşıtlık (axe).
