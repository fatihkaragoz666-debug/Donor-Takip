# Eşleşmenin sonucu ve nedenleri

`js/eslesme.js` (`ES`: başlıklar, listeler, eşleme), `js/es-neden.js` (`ESN`: istatistik), `js/es-neden-ekran.js` (formun Sonuç bölümü, neden kartları).

## İstek (Ocak 2027)

- “Bağışçı Kaynaklı İptal”, “Bağışçı Vazgeçti” ve “Bağışçı Kaynaklı İnaktivasyon” tek başlık olsun: **Vazgeçme**. Seçilince alfabetik alt başlıkları çıksın.
- “Sistem İnaktivasyonu” seçilince kendi alt başlıkları çıksın.
- “Kamuoyu Olumsuz Etkileri” seçilince sebep yazılsın, istatistiği tutulsun. “Vefat” seçilince kayıt doğrudan **Kalıcı Red** olsun.

## Kurallar

1. Kayıtta eskiden yazılmış sonuç ve neden **değiştirilmez**. Okuyan her yer adı `ES.sonucAd(r.durum)` ve `ES.nedenAd(r.neden)` ile alır;
   `eqx(r.durum, 'Bağışçı Vazgeçti')` yazılmaz, `ES.vazgectiMi(r)` / `ES.inaktifMi(r)` kullanılır. Formda o alan değişmedikçe eski yazılış korunur.
2. Listeler Türkçe alfabetiktir (test denetler). Türkiye tablosundaki yazılışlar (`NEDEN_ES`) listedeki ada eşlenir: “Korku (Ağrı, İğne, Anestezi vb)” → “İğne ve Ağrı Korkusu”.
3. Listeden çıkan nedenler (`ES.NEDEN_ESKI`: Ulaşılamadı, Yaş Sınırının Dolması, Kişisel Vazgeçme Nedenleri) yeni kayıtta seçilmez; yazılı olduğu kayıtta ve istatistikte durur.
4. Neden yalnız Vazgeçme ve Sistem İnaktivasyonu’nda sorulur; sonuç değişince öncekinin nedeni kalmaz.
5. `nedenAc` (kamuoyu etkisinin sebebi) serbest yazıdır: cihazda, yedekte ve Excel’de durur; bildirime, veritabanına, Power BI’a yazılmaz. Aynı sebep
   büyük / küçük harf ve boşluk farkı gözetmeden birlikte sayılır; formda önceki sebepler öneri olarak gelir.
6. Vefat: `ES.redDurum` her zaman Kalıcı Red verir (kayıtta başka türlü yazılmış olsa da).

## Türkiye tablosu ve Koordinasyon

Koordinasyon ve Genel Müdürlük sayfaları Türkiye tablosunu Excel’deki adlarıyla sayar (Excel’in özet sayfalarıyla aynı kalsın diye): orada üç ad ayrıdır ve
“Bağışçı Kaynaklı İnaktivasyon” inaktivasyondadır. Bölge bildirimiyle karşılaştırmada yazılış farkı çelişki sayılmaz; bölgenin “Vazgeçme”si tabloya sütunda
kullanılan adıyla (önce “Bağışçı Vazgeçti”) işlenir (`BK.islePlan`, `BK.turkiyeSatir`).

## Testler

`tests/es-neden.test.js` (birim), `tests/es-neden-arayuz.test.js` (gerçek tarayıcı). Sayılar 40 rastgele uydurma veri kümesinde (10.000 kayıt) Python’la yeniden hesaplanıp karşılaştırıldı.
