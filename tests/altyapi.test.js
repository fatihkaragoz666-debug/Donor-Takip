/* Altyapı (1.0.104) testleri: veri yapısı denetimi (VD.semaOnar), Excel’e aktar dosyasındaki kaydedilme zamanı ve
 * “eski dosya” denetimi, otomatik yedek ve hata kaydı bağlantılarının yapısı. Yalnız uydurma veri kullanılır.
 * Çalıştırma: node tests/altyapi.test.js — kalite kapısındadır: biri tutmazsa telefon ve bilgisayar sürümü yayımlanmaz.
 */
'use strict';
var assert = require('assert');
var path = require('path');
var fs = require('fs');
global.window = global;
var W = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'www', 'js');
['defaults', 'logic', 'toplama', 'xlsx-io', 'denetim', 'ice-aktar', 'harcama'].forEach(function (f) { require(path.join(W, f + '.js')); });
var DT = global.DT, X = global.XLSXIO, IA = global.IA, VD = global.VD;
var BUGUN = DT.serial(2026, 12, 22);
var KOK = path.join(__dirname, '..');

var testler = [], gecen = 0;
function test(ad, fn) { testler.push([ad, fn]); }
var ab = function (u8) { return u8.buffer ? u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) : u8; };
var kopya = function (o) { return JSON.parse(JSON.stringify(o)); };

function durum(n) {
  var s = DT.newState(window.DT_DEFAULT_LISTS);
  for (var i = 1; i <= n; i++) {
    var d = DT.emptyDonor();
    d.id = 'A' + i; d.hk = 'KK9' + (7100 + i) + 'P'; d.dno = 'T49' + (9100 + i); d.ad = 'ÖRNEK DONÖR ' + i; d.tel = '0555 000 00 ' + (10 + i);
    d.ikamet = 'ÇANKAYA/ANKARA'; d.sk = BUGUN - 20 + i; d.top = BUGUN - 5 + i; d.yontem = 'PERİFERİK'; d.hastane = 'ONKOLOJİ'; d.personel = 'AYŞE ÖRNEK';
    s.donors.push(d);
  }
  s.harcama = [{ id: 'H1', donorId: 'A1', tarih: BUGUN - 3, tutar: 250, detay: 'Yemek' }];
  s.overrides = { 'A1|1': 'AYŞE ÖRNEK' };
  return s;
}
var base = function () { return DT.newState(window.DT_DEFAULT_LISTS); };

/* ---- 1. veri yapısı denetimi ---- */
test('yapı: sağlam veride onarım yok, veri değişmez', function () {
  var s = durum(5), once = JSON.stringify(s);
  assert.deepStrictEqual(VD.semaOnar(s, base()), []);
  assert.strictEqual(JSON.stringify(s), once);
});

test('yapı: liste yerine nesne, satır yerine boş değer, nesne yerine liste düzeltilir ve raporlanır', function () {
  var s = durum(3);
  s.ekKons = { a: 1 }; s.harcama.push(null, 5, 'x'); s.overrides = ['bozuk']; s.isTakip = 'metin';
  var on = VD.semaOnar(s, base());
  assert.ok(Array.isArray(s.ekKons) && s.ekKons.length === 0, 'ekKons boş liste');
  assert.strictEqual(s.harcama.length, 1, 'yalnız gerçek harcama satırı kalır');
  assert.ok(s.overrides && !Array.isArray(s.overrides) && typeof s.overrides === 'object');
  assert.ok(s.isTakip && typeof s.isTakip === 'object');
  assert.strictEqual(s.donors.length, 3, 'donörlere dokunulmaz');
  ['ekKons', 'harcama', 'overrides', 'isTakip'].forEach(function (k) { assert.ok(on.some(function (x) { return x.indexOf(k + ':') === 0; }), k + ' raporlanmalı: ' + on.join(' | ')); });
});

test('yapı: türü bozuk liste varsayılana döner (Listeler), sağlam listelere dokunulmaz', function () {
  var s = durum(1), b = base();
  s.lists.personel = ['AYŞE ÖRNEK', 'MEHMET ÖRNEK']; s.lists.hastane = 'ONKOLOJİ';
  var on = VD.semaOnar(s, b);
  assert.deepStrictEqual(s.lists.personel, ['AYŞE ÖRNEK', 'MEHMET ÖRNEK']);
  assert.deepStrictEqual(s.lists.hastane, b.lists.hastane);
  assert.ok(on.some(function (x) { return x.indexOf('lists.hastane') === 0; }));
});

test('yapı: aynı kimlikli iki donörde ilki kimliğini korur, ikincisi yeni kimlik alır; kimliksiz kayda kimlik verilir', function () {
  var s = durum(3), i = 0;
  s.donors[1].id = 'A1'; s.donors[2].id = '';
  var on = VD.semaOnar(s, base(), { uid: function () { return 'YENI' + (++i); } });
  assert.deepStrictEqual(s.donors.map(function (d) { return d.id; }), ['A1', 'YENI1', 'YENI2']);
  assert.strictEqual(s.overrides['A1|1'], 'AYŞE ÖRNEK', 'ilk kaydın ataması yerinde');
  assert.ok(on.some(function (x) { return /aynı kimliği taşıyan 1 kayda/.test(x); }) && on.some(function (x) { return /kimliği olmayan 1 kayda/.test(x); }), on.join(' | '));
});

test('yapı: veri nesne değilse hata fırlatılır (güvenli açılışa geçilir)', function () {
  [null, [], 'metin', 5].forEach(function (v) { assert.throws(function () { VD.semaOnar(v, base()); }, /nesne değil/); });
});

test('yapı: yedek → yükleme gidiş-dönüşünde bütünlük özeti tutar ve onarım gerekmez', function () {
  var s = durum(8), metin = IA.yedekMetni(kopya(s), { surum: 'test', zaman: '2026-12-22T10:00:00.000Z' }), o = JSON.parse(metin);
  assert.ok(IA.dogrula(o).ok, 'özet tutmalı');
  delete o._butunluk;
  assert.deepStrictEqual(VD.semaOnar(o, base()), []);
  assert.strictEqual(o.donors.length, 8);
});

/* ---- 2. Excel’e aktar dosyasında kaydedilme zamanı ---- */
test('Excel’e aktar: docProps/core.xml yazılır, kaydedilme zamanı okunur ve şimdiye yakındır', function () {
  var s = durum(4), D = DT.derive(s, BUGUN), once = Date.now() - 2000;
  var buf = ab(X.exportDonors(s, D, BUGUN));
  return X.openWorkbook(buf).then(function (wb) { return wb.cekirdek(); }).then(function (core) {
    assert.ok(/<dcterms:modified/.test(core), 'core.xml yok');
    var z = Date.parse(IA.kaydedilme(core));
    assert.ok(z >= once && z <= Date.now() + 2000, 'zaman şimdiye yakın değil: ' + IA.kaydedilme(core));
    return X.importWorkbook(buf, window.DT_DEFAULT_LISTS);
  }).then(function (r) {
    assert.strictEqual(r.state.donors.length, 4, 'gidiş-dönüş bozulmamalı');
    assert.ok(r.report.kaydedilme, 'rapor kaydedilme zamanını taşımalı');
  });
});

test('Excel’e aktar: son yüklenenden önce aktarılmış dosya “eski” sayılır, sonra aktarılan sayılmaz', function () {
  var s = durum(2), D = DT.derive(s, BUGUN), buf = ab(X.exportDonors(s, D, BUGUN));
  return X.openWorkbook(buf).then(function (wb) { return wb.cekirdek(); }).then(function (core) {
    var k = IA.kaydedilme(core), sonra = new Date(Date.parse(k) + 3600e3).toISOString(), once = new Date(Date.parse(k) - 3600e3).toISOString();
    var eski = IA.eskiDosya({ ad: 'a.xlsx', sha: 'x', kaydedilme: sonra }, { sha: 'y', kaydedilme: k });
    assert.ok(eski && eski.tur === 'eski', 'eski dosya uyarısı beklenir: ' + JSON.stringify(eski));
    assert.strictEqual(IA.eskiDosya({ ad: 'a.xlsx', sha: 'x', kaydedilme: once }, { sha: 'y', kaydedilme: k }), null);
  });
});

test('Excel yazıcı: kaydedilme verilmezse core.xml yazılmaz (öteki dışa aktarmalar değişmez)', function () {
  var b = X.buildXlsx([{ name: 'Sayfa1', cols: [10], rows: [['a']] }]);
  return X.openWorkbook(ab(b)).then(function (wb) { return wb.cekirdek(); }).then(function (core) { assert.strictEqual(core, ''); });
});

/* ---- 3. bağlantıların yapısı ---- */
test('bilgisayar: otomatik yedek ve sayfa hatası köprüsü preload ile main.js’te aynı adla tanımlı', function () {
  var pre = fs.readFileSync(path.join(KOK, 'masaustu', 'preload.js'), 'utf8'), main = fs.readFileSync(path.join(KOK, 'masaustu', 'main.js'), 'utf8');
  ['otoYedekYaz', 'otoYedekKlasorAc', 'sayfaHatasi'].forEach(function (ad) {
    assert.ok(pre.indexOf("'" + ad + "'") >= 0, 'preload: ' + ad);
    assert.ok(new RegExp('\\n  ' + ad + '\\(').test(main), 'main.js NB: ' + ad);
  });
});

test('bilgisayar: otomatik yedek yalnız kendi dosya adlarına yazar (klasör dışına çıkılamaz)', function () {
  var main = fs.readFileSync(path.join(KOK, 'masaustu', 'main.js'), 'utf8');
  var m = /const OY_AD = (\/.*\/);/.exec(main);
  assert.ok(m, 'OY_AD bulunamadı');
  var re = eval(m[1]);   // yalnız depodaki düzenli ifade
  ['DonorTakip_otomatik_yedek_2026-12-22.json', 'DonorTakip_otomatik_yedek_koor_2026-12-22.json'].forEach(function (a) { assert.ok(re.test(a), a); });
  ['../DonorTakip_otomatik_yedek_2026-12-22.json', 'DonorTakip_otomatik_yedek_2026-12-22.json.exe', 'DonorTakip_yedek_2026-12-22.json',
    'DonorTakip_otomatik_yedek_..\\x_2026-12-22.json', 'DonorTakip_otomatik_yedek_2026-12-22.json/../a'].forEach(function (a) { assert.ok(!re.test(a), 'reddedilmeli: ' + a); });
  assert.ok(/const OY_EN = 30;/.test(main), 'son 30 gün');
  assert.ok(/fsyncSync/.test(main) && /readFileSync\(gecici\)\.equals\(b\)/.test(main), 'diske işleme ve geri okuma denetimi');
});

test('sayfa: hata kaydı, yedek hatırlatması ve Değişiklik Kaydı bekleme kuyruğu bağlı', function () {
  var src = fs.readFileSync(path.join(W, 'app.js'), 'utf8');
  assert.ok(/window\.addEventListener\('error'/.test(src) && /window\.addEventListener\('unhandledrejection'/.test(src), 'genel hata yakalama');
  assert.ok(/hataKaydet\('Sayfa çizilemedi/.test(src), 'sayfa çizim hatası kaydı');
  assert.ok(/merkezUyari\(\) \+ yedekUyari\(\)/.test(src), 'Ana Sayfa yedek hatırlatması');
  assert.ok(/dkBekleyen\(\)\.concat\(satir/.test(src), 'Değişiklik Kaydı bekleyen satırlar önce yazılır');
  assert.ok(/VD\.semaOnar\(s, base/.test(src), 'migrate yapı denetimi');
  ['vaYaz(V, R, e)', 'Gelen programı al öncesi', 'Önceki veriye dönüş öncesi'].forEach(function (k) { assert.ok(src.indexOf(k) >= 0, 'geri dönüş noktası: ' + k); });
});

(function calistir(i) {
  if (i >= testler.length) {
    console.log('Altyapı (1.0.104) testleri: ' + gecen + ' / ' + testler.length + ' geçti');
    process.exit(gecen === testler.length ? 0 : 1);
  }
  var t = testler[i];
  Promise.resolve().then(t[1]).then(function () { gecen++; console.log('  ✓ ' + t[0]); }, function (e) { console.log('  ✗ ' + t[0] + '\n    ' + (e && e.stack || e)); })
    .then(function () { calistir(i + 1); });
})(0);
