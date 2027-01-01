# Eşleşme kaydı: red durumu, bağışçı bilgileri, KHBM

`js/eslesme.js` (`ES`: alanlar, kural), `js/es-red.js` (`ESR`: istatistik), `js/es-red-ekran.js` (sayfalar), `js/es-kisi.js` (`KB`: kan grubu, doğum, düşük).

## İstek (1.0.130)

- GVM yerine **KHBM** yazılsın.
- Bütün bağışçılarda **kan grubu**, kadın bağışçıda **doğum ve düşük sayısı** olsun; hasta yaşı **Erişkin / Pediatrik** seçilsin.
- Kartlarda süreç tarihleri **önce eski, sonra yeni** sıralansın.
- Vazgeçme ya da inaktivasyonla kapanan kayıt aynı zamanda reddir. Tıbbi redde **geçici / kalıcı** ve **açıklama** olsun; istatistiği çıksın.

## Red durumu

| Alan | Anlamı |
| --- | --- |
| `red` | `Geçici Red` ya da `Kalıcı Red` (`ES.RED`). Boşsa kurulum paketiyle gelen `tr.red` geçerlidir (`ES.redDurum`) |
| `redT`, `redSure` | Red tarihi; geçici redde süre (ay). Bitiş hesaplanır, saklanmaz: `ES.redBitis` (ay sonu taşmaz: 31.08 + 6 ay = 28.02) |
| `redAc` | Açıklama. Sağlık bilgisi olabilir: cihazda ve yedekte durur; bildirime, veritabanına, Power BI’a yazılmaz; Excel’e yalnız “Kişi Bilgileri” işaretlenince |

1. Red kaydı: devrettiğimiz dışında, sonucu vazgeçme ya da sistem inaktivasyonu olan ya da red durumu veya nedeni Tıbbi Red yazılmış kayıt (`ESR.redKaydiMi`).
2. Kayıt hem sonucunda hem red durumunda görünür, **toplamda bir kez** sayılır. Var olan vazgeçme ve inaktivasyon sayıları değişmez.
3. Tıbbi Red, Durum’da `Sistem İnaktivasyonu` seçilince çıkan nedenlerdendir (`docs/es-neden.md`); geçici / kalıcı seçilmeden kaydedilmez. Vefat her zaman kalıcı reddir. Eski kayıtlar eksik haliyle düzenlenebilir,
   “Red türü girilmemiş” kutusunda listelenir.
4. Sonuç vazgeçme, iptal, inaktivasyon ya da reaktif değilse ve neden boşsa bölüm kapalıdır, red bilgisi tutulmaz.

## Bağışçı bilgileri

- `r.kb.kan` (8 grup, `KB.KAN`; “A+”, “0 RH (-)” gibi yazılışlar `KB.kanAd` ile eşlenir), `r.kb.dogum`, `r.kb.dusuk`.
- **0 bilgidir, boş sorulmamıştır.** Cinsiyet Kadın değilse doğum ve düşük kaydedilmez.
- İstatistikte **kişi** sayılır (`ES.kisiAnahtari`), bilgi en yeni kayıttan alınır; numarası olmayan kayıt ayrı kişidir. Aynı kişide farklı kan
  grubu Veri Kontrolü’nde çıkar (`kan`).
- Hasta yaşı tabloda sayıysa 18’den küçük Pediatrik, değilse Erişkin sayılır. `ES.YAS` 1.0.81’den beri bekleme aralıklarıyla (“0–7 gün”…) eziliyordu; o liste artık `ES.BEKLEME`. O sırada kaydedilmiş hatalı
  değerler boş sayılır (`ES.yasAd`).

## KHBM

Ekranda, raporda ve Excel’de `DT.khbm(v)` ile yazılır. **Saklanan değer “… GVM” kalır**: eski kayıt, paket, bildirim ve veri kaynağı böyle eşleşir.
Excel’den okurken iki yazılış da kabul edilir (`DT.gvm`). Power BI’daki sütun adı (`GVM`) hazır raporlar bozulmasın diye değişmedi.

## Tarih sırası

Donör Kartı, Hasta Kartı ve Koordinasyon kartlarında Geçmiş, eşleşmeler, mihmandarlık süreçleri, giderler ve süreç günlüğü eskiden yeniyedir.
Uzun listede en yeniler gösterilir, öncekiler üstteki düğmeyle açılır. Kayıt **listesi** (Eşleşme › Kayıtlar) yeni talep üstte kalır.

## Testler

`tests/es-red.test.js` (birim), `tests/es-red-arayuz.test.js` (gerçek tarayıcı). Sayılar 40 rastgele uydurma veri kümesinde (8.800 kayıt) Python’la
yeniden hesaplanıp karşılaştırıldı.
