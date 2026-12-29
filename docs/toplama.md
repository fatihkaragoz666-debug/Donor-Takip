# Tekrar toplama ve DLİ (1.0.128)

Kod: `js/toplama.js` (hangi süreç, eşleme), `js/logic.js` (yöntem türü, aşı, “kaçıncı toplama”), `js/app.js` (form, düğme, Veri Denetimi).

## Sorun

Bir donör kaydı bir **toplama süreci**dir; kişi donör numarasından tanınır. İkinci toplama ya da DLİ neredeyse her zaman aynı hastaya
yapılır: hasta kodu da donör numarası da aynıdır. Organizasyon Talebi PDF’i yalnız bu iki bilgiyle aranıyordu; ikinci form ilk kaydın
güncellemesi sayılıyor, ilk toplamanın tarihlerinin üzerine yazıyordu. Yöntem listesinde DLİ yoktu; DLİ’ye toplamadan dört gün önce
aşı planlanıyordu.

## Form hangi toplamanın? (`TPL.karar`)

| Kayıtlı süreç | Öneri |
| --- | --- |
| Toplama tarihi formdakiyle aynı | Güncelle |
| Toplama henüz yapılmadı ya da tarihi yok | Güncelle |
| Toplama günü geçti, yeni tarih en çok 7 gün farklı | Güncelle (gün kayması) |
| Süreç yalnız ertelenmişti | Güncelle |
| Toplama günü geçti, yeni tarih daha uzak | **Yeni süreç** |
| Süreç iptal, red, vazgeçme ya da hasta ex ile durdu | **Yeni süreç** |
| Biri DLİ, öbürü değil (tarih farklı) | **Yeni süreç** |
| Hasta kodu başka | **Yeni süreç** |

Birden çok süreç varsa en uygun olan seçilir. Öneri formun üstünde nedeniyle yazar; bütün süreçler ve “yeni süreç aç” seçenek olarak
durur, kullanıcı değiştirebilir. Yeni süreçte kişi bilgileri son süreçten gelir; tarih, yöntem, personel ve açıklama gelmez; önceki kayıt
değişmez. 7 gün sınırı Türkiye verisindendir: aynı donörün iki toplaması arasında en az 8 gün vardır.

PDF olmadan: donör sayfası ve Donör Kartı › **Yeni toplama süreci**. Personel rolünde yoktur.

## Kaçıncı toplama

`x.topSira`: durmamış süreçler arasında sıra. Adlar (`DT.surecAd`): “2. toplama”; arada duran süreç varsa “3. süreç · 2. toplama”;
duran süreç “2. süreç”.

## DLİ

- Yöntem listesinde **DLİ** vardır; “DLI”, “lenfosit” yazılışları da DLİ sayılır (`DT.yontemTur`), kayıtta tek biçim yazılır.
- DLİ’de aşı yoktur: aşı tarihi, görevi, uyarısı ve program satırı oluşmaz; Türkiye kaynağında yazılı G-CSF tarihi alınmaz. Görev adı
  “DLİ TOPLAMA” (Çalışma Programı’ndaki yazı Ayarlar › Listeler’den değişir).
- DLİ yalnız **açıklamada** yazıyorsa aşı kendiliğinden kalkmaz (açıklama “sonra DLİ yapılacak” anlamına da gelebilir): form ve Veri Denetimi
  yöntemi DLİ yapmayı önerir; toplu düğme önce geri dönüş noktası alır.
- Excel: şablonun aşı formülü yalnız kemik iliğini “Aşı yok” sayar; uygulama DLİ satırında bu koşula DLİ’yi ekler (formül kalır, yöntem
  değişirse yine doğru çalışır). DLİ’yi Excel’de elle girerseniz Excel aşı tarihi hesaplar, uygulama hesaplamaz.

## Excel, bölge paketi, mutabakat (`TPL.eslestir`)

Aynı anahtarlı birden çok kayıt dosyadaki sıraya göre değil tarihe göre eşlenir. Pakette ve mutabakatta kesin ayrı toplamalar
(`TPL.ayri`: talep ya da toplama ve sağlık kontrolü bir aydan fazla farklı; ya da biri DLİ) eşlenmez: Türkiye’de açılan 2. toplama bölgeye
yeni süreç olarak gelir.

## Testler

`tests/toplama.test.js` (14), `tests/toplama-arayuz.test.js` (36 denetim; PDF’in yazıya çevrilmesi taklittir, formun okunması gerçektir).
