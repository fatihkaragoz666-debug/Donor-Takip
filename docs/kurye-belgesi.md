# Kurye Belgesi: Hücresel Ürün Taşıma Belgesi kendiliğinden dolar

README’deki kısa bölümün ayrıntısı. Kod: `js/kurye-belge.js` (kitabı okuma, kurallar, çizim, barkod, PDF; `KBL`),
`js/kurye-belge-ekran.js` (sayfalar; `KuryeBelgeEkran`); bağlantıları `js/app.js` › `KBE`. PDF’te resim ve dik yazı `js/pdf-rapor.js`.

## Ne yapar

Koordinasyon Mihmandarlık birimi, ürün taşımaya giden kuryenin belgesini (“HÜCRESEL ÜRÜN TAŞIMA BELGESİ / COURIER DETAILS” formu)
“Organizasyon Talebi” Excel kitabındaki `KB-…` sayfalarında hazırlıyordu: personel Takip No’yu yazıyor, formüller iş listesinden ve
rehberden bir kısmını getiriyor; kuryenin adı, soyadı, telefonu, kimlik numarası ve fotoğrafı kurye kartları sayfasından elle
kopyalanıyor; aktarma, saatler ve yedek seçenek elle düzeltiliyor; taşımanın biçimine göre altı ayrı sayfadan biri seçiliyordu.

Uygulamada kitap **bir kez** yüklenir. Sonra her iş emrinin belgesi kendiliğinden dolar ve tek dokunuşla PDF olur (tek belge ya da
haftanın hazır belgeleri tek dosyada). Uygulamanın dolduramadığı yer “eksik” olarak adıyla söylenir; hiçbir şey uydurulmaz.

## Nerede

| Sayfa | Yol | Yeri |
| --- | --- | --- |
| Haftanın taşımaları, arama, kaynak | `/kt/mih/belge` | Mihmandarlık masası › Günlük iş › “Kurye Belgesi” (eksiği olan belge sayısıyla); “Kurye belgesi” sekmesi |
| Belge: durum, eksikler, önizleme, PDF, düzeltme | `/kt/mih/belge/<Takip No>` | listeden; ayrıca Kurye Ataması sayfasında “Kurye belgesi” düğmesi |

Yalnız Koordinasyon Birimi ve Koordinasyon Mihmandarlık rollerinde vardır; bölge rollerinde ve önizlemede sayfa yoktur. Kitap bu
sayfadan, Mihmandarlık masasındaki dosya düğmesinden ya da “Birlikte aç › Donör Takip” ile yüklenebilir: sayfa adlarından tanınır.

## Kitaptan okunanlar

Sayfalar adlarıyla ya da sıralarıyla değil **başlıklarıyla** bulunur; yıl değişince (“2027 İş Listesi”) kod değişmez.

| Sayfa (tanıma) | Okunan | Okunmayan |
| --- | --- | --- |
| İş listesi (“Takip No” başlıklı; birden çoksa hepsi) | Takip No, hasta ve donör numarası, ürün, toplama ve teslimat merkezi, toplama tarihi, taşıma periyodu, uçak / tren, tıbbi kurye; not sütunundan yalnız durum (iptal, erteleme, teslim edildi) | bağışçı adı, kan grubu, koordinatör, notun kendisi ve öbür sütunlar |
| Rehber (“TM/NM”, “ADRES” başlıklı) | merkezler (ad, adres, ilçe, il, ilgili kişi, telefon); seferler (kod ya da güzergâh, firma, nereden, nereye, kalkış, varış); kuryeler (ad, kimlik no, cep, e-posta) | |
| Kurye kartları | kartın alanları ve fotoğraf (kartın hücresine yerleştirilmiş resim) | |
| Form (`KB-…`) | doküman ve revizyon bilgisi, başlık, taşıma koşulu, çanta, saat, acil durum satırları, dipnotlar, alt bilgi, iki logo | formun o an doldurulmuş değerleri |

Kodda yalnız formun kendi etiketleri vardır (“Adı First Name :” gibi). Adres, telefon, ad, e-posta, logo ve fotoğrafın tamamı
kullanıcının kitabından gelir; bölge, il ya da hastane adı koda yazılmaz (`bolge-yazi` testi bu modülü de tarar).

## İki kaynak: kitabın iş listesi ve uygulamadaki planlama

Birim ileri haftaları önce uygulamada planlar (Kurye Ataması), kitaba sonra yazar; yüklenen kitap da o günün kopyasıdır. Bu yüzden haftanın
listesi ikisinin birleşimidir (`KBL.haftaIs`): Haftalık planlayıcıdaki bütün ürün taşımalar, iş listesinin tarihli satırları ve tarihi elle verilenler.

- **Bağ** (`KBL.bag`): satır ile kayıt aynı bağışçı ve en yakın tarihle bağlanır; 10 günden uzak tarih başka süreçtir. Hasta numarası iki kaynakta
  farklıysa eksik olarak söylenir. Bağlanan iş emri bir kez listelenir; satırda boş olan bilgi (merkez, ürün, vasıta, tarih) kayıttan dolar.
- **Yalnız uygulamada olan iş emri**: belge doğrudan kayıttan dolar. Takip No’yu uygulama üretmez (numara talep formundan gelir), kullanıcı yazar; başka
  bağışçının numarası kabul edilmez. Vasıta “Havayolu” ise iki il arasındaki rehber seferleri gösterilir, **kendiliğinden seçilmez**.
- **Kitap yenilenip satırı gelince** belge o satıra bağlanır; yazılmış düzeltmeler Takip No’suna taşınır (`KBL.duzBirlestir`).
- **Merkez adı** (`KBL.merkezCoz`): uygulamadaki ad kısa yazılmış olabilir. Ayırt edici bütün kelimeleri tek bir merkezde geçiyorsa eşlenir ve bilgi olarak
  yazılır; birden çok merkez uyuyorsa (erişkin / pediatrik gibi) adaylar gösterilir, seçim o ad için saklanır.
- Belgeye geçiş: haftalık planlayıcıda kuryesi atanmış taşımanın yanındaki düğme (rengi belgenin durumu) ve Kurye Ataması sayfası.

## Alanlar nasıl dolar

- **İş emri** Takip No ile bulunur (aynı numara iki satırdaysa ilki; Excel’deki DÜŞEYARA gibi).
- **Merkezler** adla rehberden: önce harfi harfine, sonra boşluk ve büyük-küçük harf farkı yok sayılarak.
- **Kurye**: seçim › uygulamadaki Kurye Ataması › iş listesi. Atamada iki kurye varsa belge teslim eden (2.) kurye için yazılır,
  ilk kurye “devir” notuna girer. İş listesindeki ad rehberde bir harf farkla tek bir kişiye uyuyorsa o kişi alınır ve bilgi olarak
  söylenir. Ad, soyad, cep (90 5XX XXX XX XX), kimlik no, uyruk, dil ve fotoğraf kurye kaydından gelir.
- **Taşıma günü**: seçim › atamadaki ürün taşıma tarihi › iş listesindeki toplama tarihi.
- **Taşımanın biçimi** “Uçak / Tren” sütunundan çıkar: sefer kodu rehberde aranır; “Karayolu” yazıyorsa güzergâh adıyla aranır;
  sütun boş ve iki merkez aynı ildeyse şehir içi karayolu. Sefer nakil merkezinin iline ulaşmıyorsa devamı için adaylar listelenir
  (tek aday varsa kendiliğinden seçilir). Ayak, önceki varıştan erken kalkıyorsa ya da gece yarısını geçiyorsa tarihi ertesi güne döner.
- **Yedek seçenek**: aynı ayaklar, ertesi gün. **Barkodlar**: donör ve hasta numarasının Code 128’i (yazı tipi istemez, çizilir).

## Uçuş, Personel ataması ekranından

Kurye Ataması’nda vasıta HAVAYOLU seçilince uçuş bölümü açılır (`js/ucus.js`; kaydı `E.seferAl`, `E.seferYaz`): havayolu şirketi, uçuş kodu, havalimanları,
saatler ve isteğe bağlı aktarma uçuşu. KARAYOLU’nda yalnız saatler. Kaydedilen sefer belgenin ana ve yedek seçeneğine ve taşıma tablosuna yazılır.

- Şirket seçiliyken yalnız sayı yazmak yeter (2170 → TK2170); koddan şirket kendiliğinden seçilir. İki il arasındaki rehber uçuşları düğme olarak çıkar.
- Kod rehberdeyse havalimanı ve saatler dolar; saat değiştirilirse yalnız o taşımada geçerlidir. Rehberde olmayan uçuş, bilgileri tamsa rehbere girer.
- Yalnız şirket de kaydedilebilir; belgede “Uçuş kodu yok” diye söylenir. Uçuştan sonra karayoluyla devam varsa korunur.
- Uçuş URUN_TASIMA tablosunda sütunu olmadığından Excel’e yazılmaz; düzeltmelerle aynı yerde, yalnız cihazda durur. Kitap yüklenmeden yazılan uçuş kitap
  yüklenince taşınır; kaynak kaldırılınca yazılmış uçuşlar ve Takip No’lar kalır (`KBL.seferSakla`), kişisel düzeltmeler silinir.
- Doğrulama: gerçek kitaptaki 193 taşımada dokunmadan kaydetmek hiçbir alanı değiştirmedi; 106 uçuşlu taşımada yalnız kod girilerek kurulan belgenin
  ayakları kitaptan dolanla aynı. Test: `node tests/ucus.test.js`.

## Eksikler ve düzeltme

Belgenin durumu “Hazır” ya da “n eksik”tir. Eksikler adıyla yazılır (sefer rehberde yok, ayağın saati eksik, merkez rehberde yok,
kurye atanmamış, kimlik numarası denetimden geçmiyor …) ve dokununca ilgili bölüm açılır. Her alan elle düzeltilebilir; düzeltme
iş emrine (Takip No) bağlı saklanır, kitap yeniden yüklenince korunur, “Düzeltmeleri kaldır” ile geri alınır. Rehberde olmayan bir
sefer elle yazılırken “bu cihazdaki rehbere de kaydet” seçilirse aynı sefer sonraki belgelerde kendiliğinden gelir.

Hiçbir iş emri gizlenmez. İş listesindeki notta iptal ya da erteleme yazanlar gününün sonunda üstü çizili görünür (“İptal”, “Ertelendi”),
ürünü teslim edilmiş olanlar “Teslim edildi” yazar; üçü de eksik sayılmaz ve toplu PDF’e girmez, belgeleri yine de tek tek alınabilir.
Kesin olmayan not (“iptal olabilir”, soru işareti) durum sayılmaz.

## Çıktı

A4, belge başına bir sayfa. Yerleşim formun kendi sütun genişliklerinden ve satır yüksekliklerinden hesaplanır (Excel’de %66
ölçekle yazdırılan sayfanın aynısı). Logolar ve her kuryenin fotoğrafı dosyaya bir kez gömülür. Ekrandaki önizleme aynı çizimin
SVG’sidir; yazıların genişliği PDF’tekiyle aynı tutulur. Dosya adı `Kurye_Belgesi_<Takip No>_<SOYAD>.pdf`.

## Saklama ve gizlilik

- Kaynak (iş listesi, rehber, kurye bilgileri, fotoğraflar) ve düzeltmeler **yalnız cihazda** durur: IndexedDB’de `kuryeBelge` ve
  `kuryeBelgeDuz` anahtarları. Yedeğe, paylaşılan dosyalara, Power BI’a, bölge bildirimine ve veritabanına girmez. “Tüm verileri
  sil” kaynağa dokunmaz; kaynak sayfadaki “Kaynak › Kaynağı kaldır” ile, onayla silinir. Excel dosyasına hiçbir zaman yazılmaz.
- Kimlik numarası yalnız belgenin üstünde ve düzeltme alanında yazar. Listeye, uyarıya, olay kaydına, bildirime ve hata iletisine
  girmez; kaynak özetinde yalnız sayısı vardır. Kimlik numarası denetimi `tckn.js` ile yapılır, sonuç numarasız söylenir.
- Depoda gerçek kitap, ad, telefon, fotoğraf ya da logo yoktur; testler `tests/kurye-belge-ornek.js` ile üretilen uydurma kitabı kullanır.

## Doğrulama

- **Excel’in kendi sonuçlarıyla**: birimin gerçek kitabı çalışma ortamında okundu (depoya girmedi). Altı `KB-…` sayfasında formülle
  dolan alanların tamamı uygulamanın doldurduğuyla aynıdır; farklar yalnız personelin elle yazdığı hücrelerdedir (elle girilmiş
  varış saati, elle kurulmuş devir ayakları).
- **Barkod, bağımsız yolla (Python)**: simge tablosu ReportLab’in Code 128 tablosuyla aynı (0–106). Kitaptaki numaralar ve üretilmiş
  dizilerden 6.980’i uygulamanın çubuk diziliminden bağımsız bir çözücüyle geri okundu: hepsi doğru (denetim simgesi mod 103 dahil).
  PDF 600 dpi’ye çevrilip çubuklar görüntüden ölçülerek de çözüldü; modül genişliği 0,28–0,30 mm.
- **Yalnız uygulamada planlı iş emri**: gerçek kitapta bir haftanın 25 iş emri listeden çıkarılıp uygulama tablosu biçiminde yazıldı: 25’i de listelendi;
  kurye, ürün, tarih ve merkez alanlarının tamamı kitaptan dolan belgeyle aynı. Merkez adları rehberdeki 155 merkezin beş ayrı kısaltmasıyla
  (775 yazım) sınandı: yanlış eşleme yok. Birimin gerçek URUN_TASIMA tablosu bu ortamda yoktu; oradaki yazımlar sınanamadı.
- **Tarihler**: gün adları ve ertesi güne dönüş testte JavaScript `Date` ile ayrıca hesaplanır.
- **Sınanamayanlar**: barkodun el tipi okuyucuyla kâğıttan okunması; yazıcı çıktısı; gerçek telefonda ve Windows’ta elle deneme
  (tarayıcı testi aynı sayfaları Chromium’da çalıştırır). Harfli numara (ASCII dışı) barkoda yazılamaz: yazı olarak basılır, eksik sayılır.

## Okuyucudaki düzeltme

Bu iş sırasında `xlsx-io.js` okuyucusunda eski bir hata bulundu: Excel, başında ya da sonunda boşluk olan formül sonucunu
`<v xml:space="preserve">` olarak yazar; okuyucu bu hücreyi boş sayıyordu. Düzeltme uygulamadaki bütün Excel okumalarını kapsar.

## Test

- `node tests/kurye-belge.test.js`: kitabın okunması ve geri çevrilen kitaplar, sayfaların başlıktan bulunması, alanların
  dolması, taşıma biçimleri, adaylar, eksikler, düzeltmelerin taşınması, atamayla birleşme, Code 128, çizim, PDF’in geri okunması.
- `tests/kurye-belge-arayuz.test.js` (gerçek tarayıcı): yükleme ve onay, hafta listesi ve arama, belge, düzeltme, tek ve toplu PDF,
  kalıcılık, gizlilik (kimlik numarası ve telefon hiçbir kayda yazılmaz), masa düğmesi, roller, bilgisayar görünümü.
