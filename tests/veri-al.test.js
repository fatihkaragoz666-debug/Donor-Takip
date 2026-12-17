/* Excel'den veri al (js/veri-al.js) testleri. Yalnız uydurma veri kullanılır.
 * Çalıştırma: node tests/veri-al.test.js
 */
'use strict';
var assert = require('assert');
var path = require('path');
global.window = global;
var W = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'www', 'js');
['defaults', 'logic', 'xlsx-io', 'harcama', 'yemekkart', 'veri-al'].forEach(function (f) { require(path.join(W, f + '.js')); });
var DT = global.DT, X = global.XLSXIO, VA = global.VA, HR = global.HR;
global.__TODAY = DT.serial(2026, 12, 17);

var testler = [], gecen = 0;
function test(ad, fn) { testler.push([ad, fn]); }
function kitap(sayfalar) {
  var b = X.buildXlsx(sayfalar.map(function (s) { return { name: s.ad, cols: s.satirlar[0].map(function () { return 14; }), rows: s.satirlar }; }));
  return b.buffer ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b;
}
function durum(over) {
  return Object.assign({
    lists: global.DT_DEFAULT_LISTS,
    donors: [
      { id: 'a1', hk: 'HK-9001', dno: 'T00000000000001', ad: 'DENEME KİŞİ BİR', sk: DT.serial(2026, 3, 2), top: DT.serial(2026, 4, 6) },
      { id: 'a2', hk: 'HK-9002', dno: 'T00000000000002', ad: 'ÖRNEK İKİNCİ KİŞİ', sk: DT.serial(2026, 5, 11), top: null },
      // aynı ad soyadla iki ayrı süreç (yıllar farklı)
      { id: 'a3', hk: 'HK-9003', dno: '', ad: 'TEKRAR EDEN AD', sk: DT.serial(2025, 2, 3), top: DT.serial(2025, 3, 10) },
      { id: 'a4', hk: 'HK-9004', dno: '', ad: 'TEKRAR EDEN AD', sk: DT.serial(2026, 9, 7), top: DT.serial(2026, 10, 12) }
    ],
    harcama: [], yemekKart: [], veriAlKaydi: []
  }, over || {});
}
var hd = function (a) { return a.map(function (v) { return { v: v, s: 2 }; }); };

/* ---------- hücre okuma ---------- */
test('sayı: Türkçe ve İngilizce yazımlar', function () {
  var s = function (v) { return VA.sayi({ v: v }); };
  assert.strictEqual(s('1.250,50 ₺'), 1250.5);
  assert.strictEqual(s('1,250.50'), 1250.5);
  assert.strictEqual(s('1250,5 TL'), 1250.5);
  assert.strictEqual(s('1.250'), 1250);
  assert.strictEqual(s('12.5'), 12.5);
  assert.strictEqual(s('-150'), -150);
  assert.strictEqual(s('(150)'), -150);
  assert.strictEqual(s(980), 980);
  assert.ok(isNaN(s('3 gece')));
  assert.ok(isNaN(s('yok')));
  assert.ok(isNaN(s('')));
});
test('tarih: seri, gg.aa.yyyy, ISO, ay adı; olmayan gün reddedilir', function () {
  var t = function (v) { return VA.tarih({ v: v }); };
  assert.strictEqual(t(46000), 46000);
  assert.strictEqual(t('16.11.2026'), DT.serial(2026, 11, 16));
  assert.strictEqual(t('16/11/26'), DT.serial(2026, 11, 16));
  assert.strictEqual(t('2026-11-16'), DT.serial(2026, 11, 16));
  assert.strictEqual(t('16.11.2026 14:35'), DT.serial(2026, 11, 16));
  assert.strictEqual(t('3 Şubat 2026'), DT.serial(2026, 2, 3));
  assert.strictEqual(t('31.02.2026'), null);
  assert.strictEqual(t('13.13.2026'), null);
  assert.strictEqual(t('yarın'), null);
});
test('harcama türü: anahtar kelimeler', function () {
  assert.strictEqual(VA.turBul(['THY İstanbul-Ankara']).detay, 'Uçak bileti');
  assert.strictEqual(VA.turBul(['Otel 2 gece']).detay, 'Konaklama');
  assert.strictEqual(VA.turBul(['', 'Kamil Koç bileti']).detay, 'Otobüs bileti');
  assert.strictEqual(VA.turBul(['Havaist']).detay, 'Havaş');
  assert.strictEqual(VA.turBul(['Benzin']).detay, 'Akaryakıt');
  assert.strictEqual(VA.turBul(['Taksi']).kesin, true);
  assert.strictEqual(VA.turBul(['taksi ücreti']).kesin, false);
  assert.strictEqual(VA.turBul(['Taksi'.toUpperCase()]).detay, 'Taksi');
  assert.strictEqual(VA.turBul(['Kırtasiye']), null);
});
test('sütun eşleme: eş anlamlı ve ekli başlıklar', function () {
  var row = {};
  ['Sıra', 'Fatura Tarihi', 'Bağışçı (Standart)', 'Hasta Kodu', 'Gider Türü', 'Tutar (₺)', 'Açıklama'].forEach(function (b, i) { row[i + 1] = { v: b }; });
  var m = VA.sutunEsle(row).sutun;
  assert.deepStrictEqual([m.tarih, m.ad, m.hk, m.tur, m.tutar, m.aciklama], [2, 3, 4, 5, 6, 7]);
});

/* ---------- donör bağlantısı ---------- */
test('donör: hasta kodu, donör no, ad; aynı ad iki süreçte ise tarihe göre', function () {
  var D = durum().donors;
  assert.strictEqual(VA.donorBul(D, { hk: 'hk-9001' }).d.id, 'a1');
  assert.strictEqual(VA.donorBul(D, { dno: 'T00000000000002' }).d.id, 'a2');
  assert.strictEqual(VA.donorBul(D, { ad: 'Örnek İkinci Kişi' }).d.id, 'a2');
  var r = VA.donorBul(D, { ad: 'TEKRAR EDEN AD', tarih: DT.serial(2025, 3, 1) });
  assert.strictEqual(r.d.id, 'a3'); assert.strictEqual(r.aday, 2);
  assert.strictEqual(VA.donorBul(D, { ad: 'TEKRAR EDEN AD', tarih: DT.serial(2026, 10, 1) }).d.id, 'a4');
  assert.strictEqual(VA.donorBul(D, { ad: 'BİLİNMEYEN KİŞİ' }).d, null);
});

/* ---------- uçtan uca: herhangi bir harcama listesi ---------- */
function harcamaKitabi() {
  return kitap([{ ad: 'Masraflar', satirlar: [
    ['Kurum masraf listesi', '', '', '', '', ''],
    ['', '', '', '', '', ''],
    hd(['Tarih', 'Ad Soyad', 'Hasta Kodu', 'Gider Türü', 'Tutar', 'Açıklama']),
    ['10.03.2026', 'Deneme Kişi Bir', 'HK-9001', 'Uçak', '2.450,00', 'gidiş'],          // 4 yeni
    [{ v: DT.serial(2026, 3, 11), s: 1 }, 'Deneme Kişi Bir', '', 'Otel', 1800, ''],    // 5 yeni (addan)
    ['12.03.2026', 'Örnek İkinci Kişi', '', 'Yemek', '350', ''],                       // 6 yeni
    ['12.03.2026', 'Örnek İkinci Kişi', '', 'Yemek', '350', ''],                       // 7 dosyada tekrar
    ['', 'Deneme Kişi Bir', '', 'Taksi', '200', ''],                                    // 8 hata: tarih yok
    ['13.03.2026', 'Deneme Kişi Bir', '', 'Taksi', 'yok', ''],                          // 9 hata: tutar yok
    ['14.03.2026', 'Kimse Değil', '', 'Kırtasiye', '75', 'dosya'],                      // 10 uyarı: donör yok, tür yok
    ['15.03.2026', 'Deneme Kişi Bir', '', 'Taksi', '-120', 'iade'],                     // 11 uyarı: iade
    ['', '', '', '', '', ''],
    ['GENEL TOPLAM', '', '', '', 5105, '']
  ] }]);
}
test('harcama listesi: tanıma, doğrulama, mükerrer, toplam satırı', function () {
  var st = durum();
  return VA.analiz(harcamaKitabi(), { state: st, dosya: 'masraf.xlsx' }).then(function (R) {
    assert.strictEqual(R.tur, 'harcama');
    assert.strictEqual(R.harcama.length, 1);
    var sn = R.harcama[0], by = {};
    sn.satirlar.forEach(function (s) { by[s.satir] = s; });
    assert.strictEqual(sn.sayfa, 'Masraflar');
    assert.strictEqual(by[4].durum, 'yeni'); assert.strictEqual(by[4].donorId, 'a1'); assert.strictEqual(by[4].detay, 'Uçak bileti'); assert.strictEqual(by[4].tutar, 2450);
    assert.strictEqual(by[5].donorId, 'a1'); assert.ok(by[5].kodlar.indexOf('D3') >= 0); assert.strictEqual(by[5].kategori, 'Konaklama');
    assert.strictEqual(by[6].durum, 'yeni'); assert.strictEqual(by[7].durum, 'tekrar'); assert.ok(by[6].kodlar.indexOf('M1') >= 0);
    assert.strictEqual(by[8].durum, 'hata'); assert.ok(by[8].kodlar.indexOf('T1') >= 0);
    assert.strictEqual(by[9].durum, 'hata'); assert.ok(by[9].kodlar.indexOf('U1') >= 0);
    assert.strictEqual(by[10].durum, 'yeni'); assert.strictEqual(by[10].donorId, null); assert.ok(by[10].kodlar.indexOf('K1') >= 0 && by[10].kodlar.indexOf('D1') >= 0);
    assert.ok(by[11].kodlar.indexOf('U3') >= 0);
    assert.ok(!by[13], 'toplam satırı veri sayılmaz');
    assert.strictEqual(sn.toplamSatiri.tutar, 5105);
    assert.strictEqual(sn.toplam, 2450 + 1800 + 350 + 350 + 200 + 75 - 120);   // okunabilen bütün tutarlar (hatalı satırlar dahil): dosyanın kendi toplamıyla karşılaştırılır
    assert.strictEqual(sn.toplamTutuyor, true);
    assert.deepStrictEqual([sn.say.yeni, sn.say.tekrar, sn.say.hata, sn.say.mevcut], [5, 1, 2, 0]);
    assert.strictEqual(sn.say.bagsiz, 1);

    // onay: varsayılan seçimle ekle
    var e = VA.harcamaEkle(st, R);
    assert.strictEqual(e.ozet.eklenen, 6); assert.strictEqual(e.ozet.hatali, 2); assert.strictEqual(e.ozet.atlanan, 0);
    var ktr = e.eklenenler.filter(function (h) { return h.not === 'Kırtasiye · dosya'; })[0];
    assert.ok(ktr && ktr.kategori === 'Diğer' && ktr.detay === 'Kırtasiye');
    assert.ok(e.eklenenler.every(function (h) { return /^masraf\.xlsx · Masraflar · satır \d+$/.test(h.kaynak); }));
    var otel = e.eklenenler.filter(function (h) { return h.kategori === 'Konaklama'; })[0];
    assert.strictEqual(otel.donorId, 'a1');
    st.harcama = e.harcama;
    st.veriAlKaydi = VA.kayitEkle(st, R, e.ozet, 1);
    // aynı dosya ikinci kez: hiçbir satır yeniden eklenmez, önceki alım tanınır
    return VA.analiz(harcamaKitabi(), { state: st, dosya: 'masraf (1).xlsx' });
  }).then(function (R2) {
    var sn = R2.harcama[0];
    if (R2.sha) assert.ok(R2.oncekiAlim && R2.oncekiAlim.dosya === 'masraf.xlsx');
    assert.strictEqual(sn.say.yeni, 0);
    assert.strictEqual(sn.say.mevcut, 6);
    var e2 = VA.harcamaEkle(st, R2);
    assert.strictEqual(e2.ozet.eklenen, 0); assert.strictEqual(e2.harcama.length, 6);
  });
});
test('uygulamada bir, dosyada iki aynı satır varsa biri yeni sayılır', function () {
  var st = durum({ harcama: [HR.yeni({ tarih: DT.serial(2026, 3, 12), detay: 'Yemek', tutar: 350, donorId: 'a2', ad: 'ÖRNEK İKİNCİ KİŞİ' })] });
  return VA.analiz(harcamaKitabi(), { state: st, dosya: 'masraf.xlsx' }).then(function (R) {
    var by = {}; R.harcama[0].satirlar.forEach(function (s) { by[s.satir] = s; });
    assert.strictEqual(by[6].durum, 'mevcut');
    assert.strictEqual(by[7].durum, 'yeni');
  });
});
test('aykırı tutar uyarısı', function () {
  var rows = [hd(['Tarih', 'Ad Soyad', 'Tür', 'Tutar'])];
  for (var i = 1; i <= 6; i++) rows.push([i + '.06.2026', 'Deneme Kişi Bir', 'Taksi', 100 + i]);
  rows.push(['20.06.2026', 'Deneme Kişi Bir', 'Taksi', 9000]);
  return VA.analiz(kitap([{ ad: 'Sayfa1', satirlar: rows }]), { state: durum() }).then(function (R) {
    var s = R.harcama[0].satirlar;
    assert.ok(s[s.length - 1].kodlar.indexOf('U4') >= 0);
    assert.ok(s[0].kodlar.indexOf('U4') < 0);
  });
});
test('gelecek ve çok eski tarih', function () {
  var rows = [hd(['Tarih', 'Ad Soyad', 'Tür', 'Tutar']), ['01.01.2027', 'Deneme Kişi Bir', 'Taksi', 100], ['01.01.1999', 'Deneme Kişi Bir', 'Taksi', 100]];
  return VA.analiz(kitap([{ ad: 'Sayfa1', satirlar: rows }]), { state: durum() }).then(function (R) {
    var s = R.harcama[0].satirlar;
    assert.ok(s[0].kodlar.indexOf('T3') >= 0 && s[0].durum === 'yeni');
    assert.ok(s[1].kodlar.indexOf('T2') >= 0 && s[1].durum === 'hata');
  });
});

/* ---------- tanıma: diğer dosya türleri ---------- */
test('tanınmayan dosya: sayfa ve sütun profili', function () {
  var rows = [hd(['Ürün', 'Adet', 'Teslim tarihi']), ['Kalem', 3, '01.02.2026'], ['Defter', 5, 'bilinmiyor'], ['', '', '']];
  return VA.analiz(kitap([{ ad: 'Stok', satirlar: rows }]), { state: durum() }).then(function (R) {
    assert.strictEqual(R.tur, 'bilinmiyor');
    var p = R.sayfalar[0].profil, k = {};
    p.sutunlar.forEach(function (c) { k[c.baslik] = c; });
    assert.strictEqual(p.satir, 2);
    assert.strictEqual(k['Adet'].tur, 'sayı');
    assert.strictEqual(k['Teslim tarihi'].tarihHatali, 1);
    assert.deepStrictEqual(k['Teslim tarihi'].hataliSatir, [3]);
  });
});
test('çalışma kitabı adına göre devredilen türler', function () {
  var bos = function (ad) { return kitap([{ ad: ad, satirlar: [hd(['A', 'B']), ['x', 'y']] }]); };
  return Promise.all([VA.analiz(bos('Donör Kayıt'), {}), VA.analiz(bos('ANA TABLO'), {}), VA.analiz(bos('Mesai Takip'), {})]).then(function (r) {
    assert.deepStrictEqual(r.map(function (x) { return x.devret; }), ['donor', 'eslesme', 'mesai']);
  });
});
test('MetropolCard yükleme detayı yemek kartı olarak tanınır', function () {
  var rows = [hd(['Kullanıcı No', 'Ad Soyad', 'Tutar', 'İşlem Tarihi', 'İşlem Tipi']),
    ['1001', 'Deneme Kişi Bir', 500, '02.03.2026 10:15', 'Yükleme'],
    ['1002', 'Örnek İkinci Kişi', 300, '11.05.2026 09:00', 'Yükleme']];
  var st = durum();
  return VA.analiz(kitap([{ ad: 'Rapor', satirlar: rows }]), { state: st }).then(function (R) {
    assert.strictEqual(R.tur, 'yemek');
    assert.ok(R.yemek, 'yemek önizlemesi');
    assert.strictEqual(R.yemek.eklenen, R.yemek.satirlar.length);
    assert.ok(R.yemek.satirlar.length >= 1);
  });
});
test('Harcama Detay (uygulamanın kendi dışa aktarımı) aynı doğrulamadan geçer', function () {
  var rows = [hd(['Sıra No', 'Tarih', 'Ay', 'Bağışçı (Kaynak)', 'Bağışçı (Standart)', 'Eşleşen Donör ID', 'Kalem', 'Kategori', 'Ulaşım', 'Detay', 'Refakatçi', 'Not', 'Tutar']),
    [1, { v: DT.serial(2026, 3, 10), s: 1 }, 3, 'Deneme Kişi Bir', 'DENEME KİŞİ BİR', '', '', '', '', 'Uçak bileti', '', '', 1500],
    [2, { v: DT.serial(2026, 3, 11), s: 1 }, 3, 'X', 'BAŞKA BİRİ', '', '', '', '', 'Taksi', '', '', 90]];
  return VA.analiz(kitap([{ ad: 'Harcama Detay', satirlar: rows }]), { state: durum() }).then(function (R) {
    assert.strictEqual(R.tur, 'harcamaDetay');
    var s = R.harcama[0].satirlar;
    assert.strictEqual(s.length, 2);
    assert.strictEqual(s[0].donorId, 'a1'); assert.strictEqual(s[1].donorId, null);
    var e = VA.harcamaEkle(durum(), R);
    assert.strictEqual(e.ozet.eklenen, 2);
    assert.strictEqual(e.eklenenler[0].donorId, 'a1');
  });
});

/* ---------- panel ---------- */
test('süreç ve harcama paneli: aşama, kalem, bağlanmamış tutar', function () {
  var st = durum({ harcama: [
    HR.yeni({ tarih: DT.serial(2026, 3, 10), detay: 'Uçak bileti', tutar: 1000, donorId: 'a1' }),
    HR.yeni({ tarih: DT.serial(2026, 5, 12), detay: 'Konaklama', tutar: 600, donorId: 'a2' }),
    HR.yeni({ tarih: DT.serial(2026, 6, 1), detay: 'Taksi', tutar: 50, ad: 'KİMSE' }),
    HR.yeni({ tarih: DT.serial(2025, 3, 1), detay: 'Taksi', tutar: 70, donorId: 'a3' })
  ] });
  var D = st.donors.map(function (d) { return { d: d }; });
  var hrows = HR.derive(st, D);
  var yrows = [{ r: { tarih: DT.serial(2026, 3, 3) }, x: D[0], tutar: 400 }];
  var asama = { a1: 'bitti', a2: 'sk', a3: 'bitti', a4: 'top' };
  var P = VA.panel(st, D, hrows, yrows, DT.serial(2026, 12, 17), { yil: 2026, asamaOf: function (x) { return { k: asama[x.d.id] }; } });
  assert.strictEqual(P.harcama, 1650); assert.strictEqual(P.yemek, 400); assert.strictEqual(P.toplam, 2050);
  assert.strictEqual(P.bagsizTutar, 50); assert.strictEqual(P.bagsizSatir, 1);
  assert.strictEqual(P.donor, 3);   // a1, a2, a4 (a3 2025)
  assert.strictEqual(P.tamam, 1); assert.strictEqual(P.surecte, 2);
  var by = {}; P.asamalar.forEach(function (a) { by[a.k] = a; });
  assert.strictEqual(by.bitti.toplam, 1400); assert.strictEqual(by.sk.toplam, 600); assert.strictEqual(by.top.n, 1);
  assert.strictEqual(P.donorBasi, 1000);   // (2050 - 50) / 2 harcamalı donör
  assert.strictEqual(P.enYuksek[0].id, 'a1');
  assert.strictEqual(P.aylik[2].harcama, 1000); assert.strictEqual(P.aylik[2].yemek, 400);
  var kal = {}; P.kalemler.forEach(function (k) { kal[k.ad] = k.tutar; });
  assert.deepStrictEqual(kal, { 'Ulaşım': 1050, 'Konaklama': 600, 'Yemek kartı': 400 });
  var T = VA.panel(st, D, hrows, yrows, DT.serial(2026, 12, 17), { yil: '', asamaOf: function (x) { return { k: asama[x.d.id] }; } });
  assert.strictEqual(T.harcama, 1720); assert.strictEqual(T.aylik, null); assert.strictEqual(T.donor, 4);
});

(function calistir(i) {
  if (i >= testler.length) { console.log('\n' + gecen + '/' + testler.length + ' test geçti'); process.exit(gecen === testler.length ? 0 : 1); }
  var t = testler[i];
  Promise.resolve().then(t[1]).then(function () { gecen++; console.log('✓ ' + t[0]); }, function (e) { console.log('✗ ' + t[0] + '\n   ' + (e && e.stack || e)); })
    .then(function () { calistir(i + 1); });
})(0);
