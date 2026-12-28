# Haftalık ürün taşıma tablosu (Planlama › Taşıma tablosu)

README’deki kısa bölümün ayrıntısı. Kod: `js/tasima-plani.js` (`UTP`: satırlar, sayım, PDF, Excel, ekran); bağlantısı `js/app.js` › `UTE`.

## Ne yapar

Koordinasyon Mihmandarlık her hafta elle bir Excel tablosu hazırlıyordu: haftanın taşımaları (hasta kodu, barkod, yöntem, toplama ve nakil merkezi,
illeri, tarih, Şİ/ŞD, personel, ulaşım aracı, durum) ve ikinci sayfada gün × toplama ili sayımı. Tablo artık planlamadan kendiliğinden dolar.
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

## Doğrulama

Birimin 28 Aralık – 1 Ocak haftası için elle hazırladığı tablo (depoya girmedi) uygulamanın kurduğuyla hücre hücre karşılaştırıldı: 25 yurt içi satırın
barkod, yöntem, merkez, il ve Şİ/ŞD hücrelerinin tamamı aynı; ikinci sayfadaki sayım da aynı (12, 4, 8, 1; genel 25). 4 yurt dışı satır kitapta yok,
uygulamadaki planlamadan gelir; birimin gerçek URUN_TASIMA tablosu bu ortamda olmadığından onlar yalnız uydurma veriyle sınandı.

Test: `node tests/tasima-plani.test.js`; ekranlar `tests/kurye-belge-arayuz.test.js` içindeki E3 bölümünde.
