# TÜRKÖK Bağışçı Kabul ve Ret Kriterleri: belgede arama

README’deki kısa bölümün ayrıntısı. Kod: `js/pdf-oku.js` (PDF okuyucu), `js/pdf-sifre.js` (korumalı PDF), `js/kriter.js` (maddeler ve arama),
`js/kriter-ekran.js` (sayfa); bağlantıları `js/app.js` › `KRE`.

## Ne yapar

Kullanıcı “TÜRKÖK Bağışçı Kabul ve Ret Kriterleri” belgesinin PDF’ini sayfaya bir kez yükler. Arama kutusuna hastalık, ilaç ya da durum
yazınca uygulama belgedeki ilgili bölümü bulur ve **belgenin kendi metniyle** gösterir: tablo satırıysa sütun adlarıyla, her zaman sayfa
numarasıyla; aranan kelimeler işaretlidir. Uygulama belgeyi yorumlamaz, özetlemez, “kabul / ret” kararı üretmez ve renklendirmez. Sayfanın
altında bu yazılıdır: karar için belgenin güncel hâli ve hekim değerlendirmesi esastır.

Belge uygulamayla gelmez ve depoda yoktur: Sağlık Bakanlığı’nın TÜRKÖK sitesinde yayımlanır (turkok.saglik.gov.tr › TÜRKÖK Bağışçı Kabul-Ret
Kriterleri); kullanıcı kendi kopyasını yükler. Belge yenilenince yenisi yüklenir (“Belge › Başka PDF yükle”).

## Nerede

| Görünüm | Yol | Yeri |
| --- | --- | --- |
| Bölge: Birim Yöneticisi, Personel | `/es/kriter` | EŞLEŞME sayfasında “Eşleşme Kayıtları” düğmesinin altında; bilgisayarda sol menüde Eşleşme › Kayıt ve Takip |
| Koordinasyon, Koordinasyon Eşleşme | `/kt/es/kriter` | Eşleşme masası › Kaynak belge; “Kriterler” sekmesi |

Mihmandarlık ve Mali İşler birimleriyle Genel Müdürlük görünümünde sayfa yoktur. Önizlemede (Koordinasyon bölgenin uygulamasını açtığında) belge
okunur ama yüklenmez ve kaldırılmaz. Uygulamaya paylaşılan (“Birlikte aç › Donör Takip”) ve Organizasyon Talebi formu olmayan bir PDF, kriter
belgesine benziyorsa yüklenmesi önerilir.

## Saklama

Belge yalnız cihazda durur: IndexedDB’de `kriter` anahtarı (bölge ve Koordinasyon görünümlerinde ortak), içinde PDF’in kendisi ve okunan maddeler.
Yedeğe, Excel’e, Power BI dosyasına, bölge bildirimine ve merkez paketine girmez; “Tüm verileri sil” belgeye dokunmaz. Her cihaza bir kez
yüklenir; “PDF’i paylaş” dosyayı olduğu gibi başka cihaza gönderir. Yükleme, değiştirme ve kaldırma Değişiklik Kaydı’na yazılır (dosya adı, sayfa
ve madde sayısı). Okuyucu ya da düzen sürümü değişince (`PDFOku.SURUM`, `KR.SURUM`) saklanan PDF kendiliğinden yeniden okunur.

## PDF okuyucu (`js/pdf-oku.js`)

Başka kitaplık ve internet kullanmaz. `PDFOku.oku(buf)` her sayfa için yazı parçalarını (konum, harf boyu, kalın mı) ve çizgileri (tablo
kenarlıkları) verir.

- Nesneler dosya taranarak bulunur (çapraz başvuru tablosu gerekmez); nesne akışları (ObjStm) açılır.
- Süzgeçler: Flate (PNG öngörücüsüyle), ASCII85, ASCIIHex, RunLength.
- Yazı tipleri: ToUnicode eşlemi; yoksa kodlama (WinAnsi, MacRoman, Standard, Differences ve harf adları); Type0 / CID yazı tipleri ve genişlikleri.
- İçerik: yazı matrisi her harften sonra ilerletilir (harf harf yazan üreticilerde de kelimeler doğru birleşir), form nesneleri, döndürülmüş sayfa.
- Geri çevrilenler: PDF olmayan dosya, yalnız resimden oluşan (taranmış) PDF, harfleri çözülemeyen PDF, açmak için şifre isteyen PDF, 40 MB’tan
  büyük dosya. Her birinde neden ve ne yapılacağı yazar; cihaza bir şey kaydedilmez.

### Korumalı PDF (`js/pdf-sifre.js`)

Kurum belgeleri çoğu kez “kısıtlı” yayımlanır: dosya şifrelidir ama açmak için şifre sorulmaz (yalnız düzenleme, kopyalama gibi izinler
kısıtlanmıştır). Böyle dosya, PDF okuyucuların yaptığı gibi boş kullanıcı şifresiyle çözülür: RC4 40 ve 128 bit (R2, R3), şifre süzgeçli RC4 ve
AES-128 (R4), AES-256 (R5, R6). MD5, SHA-256/384/512, RC4 ve AES burada hesaplanır. Açmak için gerçekten şifre isteyen dosya çözülmez: uygulama
şifre sormaz ve saklamaz. Sertifikayla korunan PDF desteklenmez.

## Maddelere ayırma (`KR.belgeKur`)

- **Tablo**: çizgilerden (tam kenarlık, yalnız yatay ya da yalnız dikey çizgi) ya da çizgi yoksa sütunlar arasındaki boşluklardan bulunur. Her
  satır bir maddedir. Sayfa sonunda bölünen satır birleştirilir; alt alta birleştirilmiş hücre satırlara dağıtılır.
- **Tablo aileleri**: aynı sütun düzenindeki tablolar bir ailedir (sayfalara bölünen tek tablo ya da aynı kalıpla yinelenen tablolar). Her ailenin
  kendi başlık satırı (sayfalarda yinelenen ilk satır; yoksa başlığa benzeyen ilk satır), sütun adları, başlık sütunu ve grup sütunları vardır.
  Farklı düzendeki bir tablonun hücresi başka tablonun sütun adını almaz (`belge.tablolar`, maddede `t`, `KR.tablo(belge, madde)`).
- **Başlık sütunu**: sıra numarası olmayan ve değerleri çoğunlukla birbirinden farklı olan ilk sütun; solundaki az değerli sütun maddenin bölümüdür.
- **Düz yazı**: başlıklar (kalın ya da büyük yazı) bölüm adı olur; paragraflar madde olur, kalın yazılmış ya da “Başlık: …” biçimindeki giriş maddenin başlığıdır.
- Sayfa üst ve alt bilgisi (yinelenen satırlar ve tablolar, sayfa numaraları) maddelere girmez.

## Arama (`KR.ara`)

- Büyük-küçük harf gözetilmez. Türkçe harfi yazılmadan aranan kelime Türkçe harflisini bulur (seker → şeker). Türkçe harfiyle yazılan kelime
  yalnız aynı yazımı bulur (diş, “yurt dışı”ndaki dışı bulmaz); harfsiz yazılan kelimenin aynı yazımı belgede varsa (sinir) yalnız o bulunur
  (sınır değil). Belgenin kendisi Türkçe harf kullanmadan yazılmışsa (kelimelerinin yüzde ikisinden azında ç, ğ, ı, ö, ş, ü varsa) Türkçe
  harfiyle yazılan soru da harfsiz yazımı bulur (dövme → dovme).
- Çekim ekleri gözetilmez (tansiyonu, tansiyonlu = tansiyon; kalbi = kalp; ilacı = ilaç); anlamı değiştiren yapım ekleri ek sayılmaz
  (kan ≠ kansızlık ≠ kanama). Bunun için kök kesilmez; iki kelimenin aynı gövdeden yalnız çekim ekleriyle ayrılıp ayrılmadığına bakılır
  (`KR.ayni`): ek ünlüsü gövdeye uymalıdır (kan-ın; “kanun” değil), üç harfli gövdede gövdenin belgede geçen bir kelime olması istenir.
- Halk arasındaki ad ile tıbbi ad birlikte aranır (şeker hastalığı ↔ diyabet, yüksek tansiyon ↔ hipertansiyon, verem ↔ tüberküloz); yalnız
  belgede geçen karşılıklar kullanılır ve hangisiyle arandığı sonuçların üstünde yazar. Karşılık da belgede kendi yazımıyla aranır (dental →
  diş; “yurt dışı” geçenler gelmez). Büyük harfle yazılmış yabancı kısaltma iki yazımıyla tanınır (HIV: hıv ve hiv).
- Yazılmakta olan kelimenin devamı ve yazım hatası (bir iki harf) bulunur; hiçbir şey bulunamazsa yakın yazım önerilir.
- Soru cümlesi yazılabilir (“… olan bağışçı olabilir mi?”): işlevsiz kelimeler aramaya girmez. Belgede geçmeyen kelime sonucu boşaltmaz, ne olduğu yazar.
- Sıralama: kelimelerin hepsini içeren maddeler önce; başlığında geçenler üstte; aynı başlıklı maddeler art arda ve belgedeki sırasıyla.
- Bulunamayan soruya yanıt uydurulmaz: “bulunamadı” yazar.

## Doğrulama

- `tests/kriter.test.js` (15 test): PDF’ler testin içinde üretilir (`tests/kriter-ornek.js`, uydurma içerik; her belgenin içeriği ve maddelerin
  sayfası bilindiği için okunan sonuç birebir karşılaştırılır). Korumalı örnekler `tests/kriter-sifreli.js` (qpdf ile üretildi). Özet ve şifre
  işlevleri Node’un `crypto` kitaplığıyla karşılaştırılır.
- `tests/kriter-arayuz.test.js` (gerçek tarayıcı, 74 denetim): düğmenin yeri, yükleme ve geri çevirme, arama ve yanıt, roller, bilgisayar;
  Chromium’un “PDF olarak kaydet” çıktısı da yüklenir (başka bir programın ürettiği PDF). Windows programının öz testindeki belge araması
  adımı (`masaustu/oztest.js`) burada da çalıştırılır: adım yalnız derlenen programda çalıştığı için telefon derlemesi de onu sınar.
- Geliştirme sırasında ayrıca denendi (dosyalar depoda yok): LibreOffice (dik, yatay, birleşik hücreli, çizgisiz, beş sütunlu tablolar; düz
  yazı), Chromium, reportlab ve qpdf’in ürettiği 22 uydurma belge. Hepsinde maddeler üretilen içerikle birebir çıktı; okunan kelimeler
  `pdftotext` (poppler) çıktısıyla aynı (tek fark: bir sayfa üst bilgisinde satır sonunda tireyle bölünen “ÖRN-002”yi pdftotext bitişik yazar).
  qpdf ile 9 ayrı yöntemle korunan 27 dosya korumasız aslıyla aynı okundu; açmak için şifre isteyen 12 dosya geri çevrildi.

## Sınırlar

- Gerçek TÜRKÖK belgesi geliştirme ortamında yoktu; okuyucu uydurma belgelerle sınandı. Gerçek dosyada bir pürüz çıkarsa belgenin yapısına göre düzen kuralı eklenir.
- Taranmış PDF aranamaz (yazı tanıma yok). Açmak için şifre isteyen PDF okunmaz.
- LZW süzgeci ve Type3 yazı tipi okunmaz (yazı belgelerinde ender); böyle bir dosya “harfleri çözülemedi” ya da “yazı bulunamadı” diye geri çevrilir.
- Satır sonunda tire ile bölünen kelime tablo hücresinde birleştirilmez (düz yazıda birleştirilir).
