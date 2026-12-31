# Haftalık ürün taşıma tablosu (Planlama › Taşıma tablosu)

README’deki kısa bölümün ayrıntısı. Kod: `js/tasima-plani.js` (`UTP`: satırlar, program, elle yazılan adlar, PDF, Excel, ekran); bağlantısı `js/app.js` › `UTE`.

## Ne yapar

Koordinasyon Mihmandarlık her hafta elle bir Excel tablosu hazırlıyordu: haftanın taşımaları (hasta kodu, barkod, yöntem, toplama ve nakil merkezi,
illeri, tarih, Şİ/ŞD, personel, ulaşım aracı, durum) ve ikinci sayfada gün × toplama ili özeti. Tablo artık planlamadan kendiliğinden dolar.
Yeri: `/kt/mih/plan` › “Taşıma tablosu”. Haftanın PDF’i ve Excel’i; planlanan bütün haftalar tek PDF’te.

## Kaynak ve kurallar

- Satırlar Kurye Belgesi’yle aynı birleşik listeden gelir (`KBE.planBelgeler`): uygulamadaki planlama ve, yüklüyse, Organizasyon Talebi kitabının iş
  listesi. Kitap yüklü değilken de çalışır (merkez adı ve il uygulamadaki tablodan). Planlanan haftalar: bugünün haftasından 26 hafta ileriye, taşıması olanlar.
- **İl**: İstanbul iki yakaya ayrılır (ANADOLU, AVRUPA); yaka merkezin ilçesinden, yoksa adındaki ilçeden, yoksa güzergâhtan. **Şİ/ŞD**: iller aynıysa Şİ;
  yakalar arası ŞD. Yaka bilinmiyorsa boş bırakılır. Birimin tablosundaki kural budur.
- **Yurt dışı**: il ve Şİ/ŞD boş, personel istenmez; sayımda ayrı sütun. Kurye Belgesi listesinde de “Yurt dışı” yazar, eksik sayılmaz.
- **Personel**: atanan kurye (devir teslimde ikisi sırayla). **Ulaşım aracı**: sefer ve saati, karayolu ya da yalnız vasıta. **Durum**: kayıttan (Personel
  atandı / atanmadı, Toplandı, Teslim edildi, Yurt dışı). İptal ve erteleme tabloya girmez, sayısı altına yazılır.
- PDF yatay A4’tür; gün değişince kalın çizgi, Şİ turuncu, başlık her sayfada, alt bilgide “Kişisel veri içerir”.

## Toplama ili × gün programı

Özet sayı değil addır: satır toplama ili, sütun gün; hücrede her taşımanın kuryesi, nakil merkezi (ili), hasta kodu, Şİ/ŞD ve ulaşımı. Şerit rengi
şehir dışı (lacivert), şehir içi (turuncu), yurt dışı (gri). Son satır günün, son sütun ilin taşıma sayısı. Hafta sonu yalnız taşıma varsa yazılır.
PDF’te uzun il satırı sonraki sayfaya bölünür, hiçbir taşıma düşmez.

**Elle ad**: kurye adına dokununca ad (istenirse nakil merkezi de) serbest yazılır; yalnız bu tabloda, PDF’te ve Excel’de görünür, iş emrini ve kurye
belgesini değiştirmez. Son yapılan geçerlidir: Kurye Ataması’ndaki personel sonradan değişirse atama yazılır. Saklama: IndexedDB `utElle`, yalnız bu cihaz.

## Bakanlık tablosu (Planlama › Bakanlık, `js/tasima-kiyas.js`)

- Excel (.xlsx, .xlsm) ya da yazısı seçilebilen PDF. Sütunlar başlık adından bulunur (sıra fark etmez); tarih ile barkod ya da hasta kodu şarttır.
- Eşleme: barkodun ilk 12 hanesi, yoksa hasta kodu; önce aynı gün, sonra en yakın tarih (en çok 21 gün). Barkodu ya da hasta kodu birkaç hane yanlış
  yazılmış satır, gün ve merkezler tutuyorsa “eksik” değil “yanlış” çıkar.
- Yanlış sayılan: tarih, barkod, hasta kodu, yöntem, merkez, il, Şİ/ŞD, kurye, ulaşım; bizde iptal edilmiş iş emri. Boş hücre yanlış sayılmaz.
- Merkez adı: kesilmiş ya da rehberde aynı merkeze çıkan ad aynıdır; ayırt edici kelimesi örtüşen ad “yazımı farklı” (gözle denetlenir), örtüşmeyen “yanlış”.
- “Bakanlıkta yok” yalnız tablonun kapsadığı haftalarda aranır. Eksik satırda iş emrinin durumu yazar (iş emri yok, tarih girilmemiş…).
- Yüklenen tablo IndexedDB `utBakanlik` anahtarında, yalnız bu cihazda durur; planlamada hiçbir şey değişmez.

## Doğrulama

Bakanlık karşılaştırması birimin gerçek haftalık tablosu ve gerçek kitabıyla denendi (depoya girmedi): 29 satırın 25’i aynı, 4 yurt dışı satır kitapta
olmadığından eksik; 25 satırın her alanı tek tek bozulunca 175 bozmanın tamamı doğru alanla yakalandı; 746 farklı merkez çiftinin hiçbiri “aynı” denmedi.
Bakanlığın kendi PDF biçimi elde olmadığından PDF okuma uygulamanın ürettiği PDF ve çizgisiz uydurma tabloyla sınandı.


Birimin 28 Aralık – 1 Ocak haftası için elle hazırladığı tablo (depoya girmedi) uygulamanın kurduğuyla hücre hücre karşılaştırıldı: 25 yurt içi satırın
barkod, yöntem, merkez, il ve Şİ/ŞD hücrelerinin tamamı aynı; ikinci sayfadaki sayım da aynı (12, 4, 8, 1; genel 25). 4 yurt dışı satır kitapta yok,
uygulamadaki planlamadan gelir; birimin gerçek URUN_TASIMA tablosu bu ortamda olmadığından onlar yalnız uydurma veriyle sınandı.

Test: `node tests/tasima-plani.test.js`, `node tests/tasima-kiyas.test.js`; ekranlar `tests/koor-mih-arayuz.test.js` ve `tests/kurye-belge-arayuz.test.js` (E3).
