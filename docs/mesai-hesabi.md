# Fazla mesai hesabı

`js/mesai.js`. Günün kuralları (mola, yemek, dinlenme) dosyanın başındadır; burada ayın nasıl toplandığı yazar.

## Bildirilen sorun (1.0.129)

“Fazla mesai aylık bazda yanlış hesaplıyor.” Zorunlu saat, takip başlangıcından saat girilen son güne kadar **her** iş günü için
sayılıyordu; “son gün” de bütün personelde ortaktı. Bu yüzden:

- bir personelin saati girilmemiş her iş günü ona 8 saat borç yazıyor, o ayın fazla mesaisini siliyordu (3 boş gün = 24 saat);
- bir kişinin girişi ayın 29’una geldiyse, girişi 23’ünde kalan öbür kişinin fazla mesaisi 0 çıkıyordu;
- saati yazılmamış şehir dışı görev günü de 8 saat borç sayılıyordu;
- personelin ayı sayfasında, bugünün saati yazılmadıysa gün listesi hiç görünmüyordu; hata oradan da anlaşılmıyordu.

## Kural

1. **Zorunlu saat yalnız saati girilmiş iş gününde sayılır** (`g.hes`): iş günü 8, arife 4 saat; hafta sonu ve resmi tatil 0; izin düşülür.
2. Saati ve tam gün izni olmayan iş günü `g.bos` olur: `'gir'` (girilmemiş) ya da `'gorev'` (görev günü, saati yok). Ne zorunluya ne fazla
   mesaiye girer; sayısı ve tarihleri gösterilir (`r.girilmemis`, `r.bosGunler`, `r.gorevBos`, `r.gorevGunler`). Yalnız not yazılmış gün de boştur.
   Bugün, saat girilen son günden sonrası ve takip başlangıcından öncesi boş sayılmaz.
3. Fazla mesai = en çok(0, resmi tatil dışındaki net − zorunlu) + resmi tatilde çalışılan net saatin tamamı.
4. Eksiğin neyi kapattığı ayardır (`mesai.fzKural`, Mesai Ayarları › Fazla mesai hesabı):

   | Değer | Anlamı |
   | --- | --- |
   | `ay` (varsayılan) | Ayın bütün günleri birlikte: kısa günün eksiği o ayın fazlasından düşülür. Önceki kural budur. |
   | `hafta` | Her hafta ayrı (ay sınırında bölünür), sonra toplanır. |
   | `gun` | Her gün ayrı, sonra toplanır. |

5. **Mesai karşılığı izin** (`iz.t = 'karsilik'`): zorunludan düşülmez, kendi ayının fazla mesaisinden düşülür (`g.kars`); üç kuralda da aynıdır.
   Yetmezse kalanı eksik olur. Fazla mesaisine karşılık izin kullanan personelin günü boş bırakılmaz, bununla yazılır.
6. 45 günden uzun aralık (yıl, seçilen tarihler) ay dönemlerine bölünür: yılın toplamı ayların toplamıdır.

Her durumda: net − tatil − zorunlu = (fazla − tatil) − eksik. `MS.dokum` bu satırları verir; personelin ayında “Fazla mesai nasıl hesaplandı”
kartında görünür.

Aynı hesabı kullananlar: Özet, Haftalık, Aylık fazla mesai, Dönem özeti, personelin ayı, ana sayfa düğmesi, mesai raporu, Excel’e aktarma,
Power BI (`Zorunlu Saat` = `g.hes`) ve merkez paketi (`turkiye.js`).

## Doğrulama

`tests/mesai.test.js` (12 test) ve `tests/mesai-arayuz.test.js`. Ayrıca 60 rasgele uydurma veri kümesinde (takvim ayı, 15 ve 20 dönemi; üç kural; izin,
görev, tatil, arife, gece geçen mesai) 34.325 değer, kuraldan yeniden yazılmış bağımsız bir Python hesabıyla karşılaştırıldı: fark yok.
Girişleri tam olan personelin sonucu “ayın bütünü” kuralında önceki sürümle aynıdır.
