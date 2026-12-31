/* Görünüm (docs/gorunum.md) testleri: dosyalar yerinde mi, renklerin karşıtlığı, PDF raporun başlığı. Çalıştırma: node tests/gorunum.test.js
 * Tarayıcı istemez; gerçek kişi bilgisi yoktur. */
'use strict';
var fs = require('fs'), path = require('path'), assert = require('assert'), KOK = path.join(__dirname, '..'), W = path.join(KOK, 'app/src/main/assets/www');
globalThis.window = globalThis;
['defaults', 'logic', 'pdf-font', 'pdf-logo', 'pdf-rapor'].forEach(function (f) { require(path.join(W, 'js', f + '.js')); });
var oku = function (p) { return fs.readFileSync(path.join(KOK, p), 'utf8'); }, css = oku('app/src/main/assets/www/css/app.css'), pcss = oku('masaustu/arayuz/masaustu.css'), app = oku('app/src/main/assets/www/js/app.js');
var n = 0, isler = []; function test(ad, f) { isler.push([ad, f]); }

var rgb = function (x) { x = x.replace('#', ''); return [0, 2, 4].map(function (i) { return parseInt(x.substr(i, 2), 16) / 255; }); };
var isik = function (x) { var c = rgb(x).map(function (v) { return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
var karsit = function (a, b) { var x = isik(a), y = isik(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
var belirtec = function (ad) { var m = new RegExp('--' + ad + ': (#[0-9A-Fa-f]{6})').exec(css); assert(m, ad); return m[1]; };

test('CSS ve sayfadaki bütün görsel ve yazı dosyaları yerinde', function () {
  var L = [];
  (css.match(/url\((\.\.\/[^)"']+)\)/g) || []).forEach(function (u) { L.push(path.join('css', u.slice(4, -1))); });
  [oku('app/src/main/assets/www/index.html'), app, oku('masaustu/arayuz/arayuz.js')].forEach(function (s) { (s.match(/src="(img|css|fonts)\/[^"]+"/g) || []).forEach(function (u) { L.push(u.slice(5, -1)); }); });
  assert(L.length >= 7, 'görsel sayısı ' + L.length);
  L.forEach(function (f) { assert(fs.existsSync(path.join(W, f)), 'yok: ' + f); });
  assert(!/https?:/.test(css.replace(/http:\/\/www\.w3\.org\/2000\/svg/g, '')), 'dış adres');
});
test('bölüm renkleri: beyaz ve altın yazı en az 4,5:1, iplik deseni soluk (en çok %16); madalyondaki simge en az 3:1', function () {
  var T = /var TON = \{([\s\S]*?)\};/.exec(app)[1], R = T.match(/'(#[0-9A-F]{6})': \['#[0-9A-F]{6}', '(#[0-9A-F]{6})'\]/g).map(function (s) { return s.match(/#[0-9A-F]{6}/g); });
  assert(R.length >= 9); var altin = belirtec('altin-yazi'), kagit = /--kagit: (#[0-9A-F]{6})/.exec(css)[1], tel = +/stroke-opacity='([.\d]+)'/.exec(css)[1];
  assert(tel > 0 && tel <= 0.16, 'desen çok belirgin: ' + tel);
  R.forEach(function (r) {
    assert(karsit('#FFFFFF', r[0]) >= 5.4, r[0] + ' beyaz ' + karsit('#FFFFFF', r[0]).toFixed(2)); assert(isik(r[2]) < isik(r[0]), r[0] + ' derin ton açık');
    assert(karsit(altin, r[0]) >= 4.5, r[0] + ' altın yazı ' + karsit(altin, r[0]).toFixed(2)); assert(karsit(r[0], kagit) >= 3, r[0] + ' madalyon');
  });
});
test('Kızılay kırmızısı üst çubuk: beyaz yazı en açık yerinde de 4,5:1; kâğıt üstündeki yazılar 4,5:1', function () {
  assert(karsit('#FFFFFF', belirtec('kizilay')) >= 4.5); var kagit = /--kagit: (#[0-9A-F]{6})/.exec(css)[1];
  ['pri', 'ink-2', 'kizilay-koyu', 'ink-3'].forEach(function (k) { assert(karsit(belirtec(k), kagit) >= 4.5, k + ' ' + karsit(belirtec(k), kagit).toFixed(2)); });
  assert(karsit('#A9B8CA', '#122747') >= 4.5, 'menü alt yazısı');
});
test('durum etiketleri: yazı kendi açık zemininde en az 4,5:1', function () {
  ['sk', 'asi', 'top', 'tas'].forEach(function (k) { var m = new RegExp('\\.p-' + k + ' \\{ background: var\\(--' + k + '-bg\\); color: (#[0-9A-Fa-f]{6})').exec(css), z = new RegExp('--' + k + '-bg: (#[0-9a-fA-F]{6})').exec(css); assert(m && z, k); assert(karsit(m[1], z[1]) >= 4.5, k + ' ' + karsit(m[1], z[1]).toFixed(2)); });
});
test('vitrin ve amblem ölçüleri: telefonda en az 180 px, bilgisayarda en az 200 px', function () {
  var o = function (s, re) { var m = re.exec(s); assert(m, String(re)); return +m[1]; };
  assert(o(css, /\n\.evbas img \{[^}]*height: (\d+)px/) >= 200); assert(o(css, /\n {2}\.evbas img \{ height: (\d+)px/) >= 180); assert(o(pcss, /\.evbas img \{ flex: none; height: (\d+)px/) >= 200); assert(o(pcss, /\.dt-amblem img \{[^}]*height: (\d+)px/) >= 120);
});
test('açılış ekranı ilk sayfadan sonra kalkar, takılırsa kendiliğinden; dokunmayı engellemez', function () {
  assert(/<div id="acilis" aria-hidden="true">/.test(oku('app/src/main/assets/www/index.html')) && /getElementById\('acilis'\)/.test(app));
  var a = /#acilis \{([^}]*)\}/.exec(css)[1]; assert(/pointer-events: none/.test(a) && /animation: acilisson 0s 8s forwards/.test(a));
});
var fmt = function (v) { return v == null ? '' : String(v); }, model = function (o) { return Object.assign({ title: 'Deneme Raporu', period: '2026', raporTarihi: '31.12.2026', hazirlayan: 'DENEME KİŞİ', blocks: [{ type: 'note', text: 'uydurma' }] }, o || {}); };
var ham = function (u) { return Buffer.from(u).toString('latin1'); };
test('PDF rapor başlığında amblem: JPEG gömülü, bir kez; modelin kendi resimleri durur', async function () {
  var L = globalThis.PDF_LOGO, b = Buffer.from(L.b64, 'base64'); assert(b[0] === 0xff && b[1] === 0xd8 && L.w > 300 && L.h > 300 && b.length < 90000);
  var m = model(), s = ham(await PDFR.build(m, fmt)); assert.strictEqual((s.match(/\/Subtype \/Image/g) || []).length, 1); assert(/\/KZLogo \d+ 0 R/.test(s));
  var k = { w: 2, h: 2, veri: new Uint8Array(b), renk: 'DeviceRGB' }, m2 = model({ resimler: { R1: k } }); s = ham(await PDFR.build(m2, fmt)); assert.strictEqual((s.match(/\/Subtype \/Image/g) || []).length, 2); assert(m2.resimler.R1 === k);
});
test('resmî belge biçiminde (kurye belgesi gibi) rapor başlığı ve amblem eklenmez', async function () {
  var s = ham(await PDFR.build(model({ belge: true }), fmt)); assert(!/\/KZLogo/.test(s));
});
test('çok uzun rapor adı küçülür, sığmazsa iki satıra iner; sayfa sayısı değişmez', async function () {
  for (var y of [false, true]) { var m = model({ landscape: y, title: 'Türkiye Geneli Hastanelere Göre Ret İstatistikleri ve Haftalık Ürün Taşıma Tablosu Ayrıntılı Raporu' }); await PDFR.build(m, fmt); assert.strictEqual(m.sayfa, 1); }
});
test('amblem modülü yoksa rapor yine üretilir', async function () {
  var cp = require('child_process').execFileSync(process.execPath, ['-e', "globalThis.window=globalThis;['defaults','logic','pdf-font','pdf-rapor'].forEach(f=>require(" + JSON.stringify(path.join(W, 'js') + path.sep) + "+f+'.js'));PDFR.build({title:'A',blocks:[{type:'note',text:'x'}]},String).then(u=>console.log(u.length>1000))"]);
  assert.strictEqual(String(cp).trim(), 'true');
});
(async function () {
  for (var t of isler) { try { await t[1](); n++; console.log('  ✓ ' + t[0]); } catch (e) { console.error('  ✗ ' + t[0] + '\n    ' + (e && e.message)); process.exitCode = 1; } }
  console.log(n + ' / ' + isler.length + ' test geçti');
})();
