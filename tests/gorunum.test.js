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
/* ---- 1.0.138: porselen yüzey, mine ışığı, ışıklı amblem, dolu simgeler ---- */
var katla = function (x, a) { return '#' + rgb(x).map(function (v) { return ('0' + Math.round((v + a * (1 - v)) * 255).toString(16)).slice(-2); }).join(''); };   // üstüne a saydamlığında beyaz
var bolumRenkleri = function () { var T = /var TON = \{([\s\S]*?)\};/.exec(app)[1]; return T.match(/'(#[0-9A-F]{6})': \['#[0-9A-F]{6}', '(#[0-9A-F]{6})'\]/g).map(function (s) { return s.match(/#[0-9A-F]{6}/g)[0]; }); };
test('porselen yüzey: doku resmi yok; yazılar yüzeyin en koyu yerinde de 4,5:1, madalyondaki simge 3:1', function () {
  assert(!fs.existsSync(path.join(W, 'img/kagit.jpg')) && !/kagit\.jpg/.test(css + pcss), 'doku resmi duruyor');
  var k = /\n  --kagit: (#[0-9A-F]{6}) radial-gradient\(([^;]+)\);/.exec(css), po = /\n  --porselen: radial-gradient\(([^;]+)\);/.exec(css); assert(k && po, 'belirteç');
  var koyu = function (t) { return t.match(/#[0-9A-F]{6}/g).sort(function (a, b) { return isik(a) - isik(b); })[0]; }, kz = koyu(k[2]), pz = koyu(po[1]);
  assert(isik(kz) > 0.82 && isik(pz) > 0.78, 'yüzey koyu: ' + kz + ' ' + pz);
  ['pri', 'ink-2', 'kizilay-koyu', 'ink-3'].forEach(function (b) { assert(karsit(belirtec(b), kz) >= 4.5, b + ' ' + karsit(belirtec(b), kz).toFixed(2)); });
  bolumRenkleri().forEach(function (r) { assert(karsit(r, pz) >= 3, r + ' madalyon ' + karsit(r, pz).toFixed(2)); });
  assert(/\n  --madalyon: var\(--porselen\) padding-box, var\(--altin-halka\) border-box;/.test(css) && /--altin-halka: conic-gradient\(/.test(css));
  assert(/<color name="kagit">#FF[0-9A-F]{6}<\/color>/.test(oku('app/src/main/res/values/colors.xml')) && oku('app/src/main/res/values/colors.xml').indexOf('#FF' + k[1].slice(1)) > 0, 'açılış rengi yüzeyle aynı değil');
});
test('mine ışığı (--cila): beyaz yazı kartın ve düğmenin en parlak yerinde de 4,5:1; ışık kartın alt yarısına inmez', function () {
  var c = /\n  --cila: linear-gradient\(180deg, ([^;]+)\);/.exec(css); assert(c, '--cila');
  var D = c[1].match(/rgba\(255,255,255,[.\d]+\) \d+%/g).map(function (x) { var m = /,([.\d]+)\) (\d+)%/.exec(x); return [+m[1], +m[2]]; }), en = Math.max.apply(null, D.map(function (d) { return d[0]; }));
  assert(en > 0 && en <= 0.14, 'ışık ' + en); assert(D[D.length - 1][0] === 0 && D[D.length - 1][1] <= 56, 'ışık aşağı iniyor');
  bolumRenkleri().concat([belirtec('pri'), belirtec('kizilay'), '#14683F', '#1B6E41', '#1163AB', '#B4232A']).forEach(function (r) { var k = karsit('#FFFFFF', katla(r, en)); assert(k >= 4.5, r + ' ışık altında ' + k.toFixed(2)); });
  // katman sırası: ışık en üstte; konumu ve boyutu ayrı yazan kurallar üç katmanı da sayar
  (css + pcss).split('\n').filter(function (l) { return /^\s*\.(gbtn, \.gcard|anabtn) \{/.test(l) && /background-position:/.test(l); }).forEach(function (l) { assert(/background-position: 0 0, [^;]+, 0 0;/.test(l) && /background-size: auto, [^;]+, auto;/.test(l), l.slice(0, 60)); });
});
test('düğmeler: ana düğmelerin hepsi aynı mine kuralından; ikincil düğme porselen; basılı ve devre dışı durumları var', function () {
  var ana = /\n\.btn\.pri, \.btn\.newdonor, \.btn\.wa, \.btn\.xls, \.btn\.outlook, \.btn\.msana \{([^}]*)\}/.exec(css); assert(ana && /background: var\(--cila\), linear-gradient\(180deg, var\(--dk1\) 0%, var\(--dk2\) 100%\)/.test(ana[1]) && /inset 0 1px 0 rgba\(255,255,255/.test(ana[1]));
  ['wa', 'xls', 'outlook'].forEach(function (k) { var m = new RegExp('\\n\\.btn\\.' + k + ' \\{ --dk1: (#[0-9A-F]{6}); --dk2: (#[0-9A-F]{6}); \\}').exec(css); assert(m, k); assert(isik(m[2]) < isik(m[1])); });
  assert(/\n\.btn \{ border: 1px solid #[0-9A-F]{6};[^}]*background: linear-gradient\(180deg, #FFFFFF 0%, #[0-9A-F]{6} 100%\)/.test(css) && /\n\.btn:active \{[^}]*inset/.test(css) && /\n\.btn\[disabled\] \{/.test(css));
});
globalThis.window = globalThis; require(path.join(W, 'js', 'simge.js'));
test('mine simgeler: hepsi kurulur, yalnız ortak tanımları kullanır; oyuklar maskeyle kesilir; adı olan her simge uygulamada vardır', function () {
  var S = globalThis.SIMGE, html = oku('app/src/main/assets/www/index.html'); assert(S.adlar.length >= 40, 'simge ' + S.adlar.length);
  assert(!/dt-tanim/.test(html), 'ortak tanımları betik ekler (SIMGE.tanimla); index.html’de durmaz');
  assert(html.indexOf('<script src="js/simge.js"></script>') > 0 && html.indexOf('js/simge.js') < html.indexOf('js/app.js') && html.indexOf('js/simge.js') < html.indexOf('js/mesaj-ekran.js'), 'simge.js kendisini kullananlardan önce yüklenmeli');
  var tanimli = (S.TANIM.match(/ id="[^"]+"/g) || []).map(function (x) { return x.slice(5, -1); }); assert.deepStrictEqual(tanimli.slice(0, 2), ['dt-isik', 'dt-altin']);
  assert.strictEqual(new Set(tanimli).size, tanimli.length, 'aynı kimlik iki kez'); assert(tanimli.length > 20 && tanimli.slice(2).every(function (k) { return /^dm-[a-z0-9]+-\d$/.test(k); }), 'maske kimlikleri');
  var kullanilan = {};
  S.adlar.forEach(function (ad) {
    var s = S.mine(ad); assert(/^<svg class="mn" viewBox="0 0 24 24" aria-hidden="true" focusable="false">/.test(s) && /<\/svg>$/.test(s), ad);
    assert(!/NaN|undefined|null/.test(s), ad + ' bozuk sayı'); (s.match(/url\(#([^)]+)\)/g) || []).forEach(function (u) { assert(tanimli.indexOf(u.slice(5, -1)) >= 0, ad + ' ' + u); kullanilan[u.slice(5, -1)] = 1; });
    assert(!/#fff|#FFF|dt-inci/.test(s), ad + ': oyuk boyanmamalı, kesilmeli (her zeminde doğru dursun)');
    ['g', 'svg'].forEach(function (t) { assert.strictEqual((s.match(new RegExp('<' + t + '[ >]', 'g')) || []).length, (s.match(new RegExp('</' + t + '>', 'g')) || []).length, ad + ' <' + t + '>'); });
    (s.match(/ d="[^"]*"/g) || []).forEach(function (d) { assert(/^ d="[MmLlHhVvCcSsAaZz0-9 .,\-]+"$/.test(d), ad + ' yol: ' + d.slice(0, 40)); });
    assert(/class="m[gah]"/.test(s), ad + ' gövdesiz');
    if (ad !== 'mesaj') assert(new RegExp('\\n    ' + ad + ": (svgIkon\\()?'<").test(app), ad + ' uygulamada çizgi simge olarak yok');
  });
  tanimli.forEach(function (k) { assert(kullanilan[k], 'kullanılmayan tanım: ' + k); });
  assert(/adla\(\{ mesaj: SIMGE \}\)/.test(oku('app/src/main/assets/www/js/mesaj-ekran.js')), 'mesaj simgesinin adı');
  // sahte belgeyle: tanımlar bir kez eklenir; düğmedeki adlı simge değişir, adsız olan ve düğme dışındaki kalır
  var eklenen = [], B = { insertAdjacentHTML: function (y, t) { eklenen.push(t); } }, D = { body: B, querySelector: function () { return eklenen.length ? {} : null; } };
  assert.strictEqual(S.tanimla(D), true); assert.strictEqual(S.tanimla(D), false); assert.deepStrictEqual(eklenen, [S.TANIM]);
  var dugme = { parentNode: {}, getAttribute: function () { return 'home'; } }, bilinmeyen = { parentNode: {}, getAttribute: function () { return 'yok'; } };
  assert.strictEqual(S.donat({ querySelectorAll: function (q) { assert.strictEqual(q, S.SECICI); return [dugme, bilinmeyen]; } }), 1); assert.strictEqual(dugme.outerHTML, S.mine('home')); assert(!('outerHTML' in bilinmeyen));
  assert(/^\.btn > svg\[data-simge\], #top \.icon > svg\[data-simge\]$/.test(S.SECICI) && /\n  SMG\.izle\(\);/.test(app));
  var I = S.adla({ home: '<svg viewBox="0 0 24 24"><path d="M1 1"/></svg>', yok: '<svg viewBox="0 0 24 24"></svg>', metin: 'x' });
  assert(/^<svg data-simge="home" viewBox/.test(I.home) && I.metin === 'x'); assert.strictEqual(S.zengin(I.home), S.mine('home')); assert.strictEqual(S.zengin(I.yok), I.yok); assert.strictEqual(S.zengin(''), ''); assert.strictEqual(S.mine('yok'), '');
  assert.strictEqual(S.adla(I).home, I.home, 'ad iki kez yazılmamalı');
  assert(!/data-i=/.test(oku('app/src/main/assets/www/js/simge.js')), 'data-i uygulamada eylem özniteliğidir; simge adı data-simge olmalı');
});
test('madalyon ve sekme dolu simgeyi kullanır: bütün madalyonlar mine() ile, alt sekme çift simgeli; zemine göre ayrı simge kuralı yok', function () {
  var js = app + oku('app/src/main/assets/www/js/koor-ekran.js'), tum = (js.match(/<span class="ai"( aria-hidden="true")?>' \+ /g) || []).length, dolu = (js.match(/<span class="ai"( aria-hidden="true")?>' \+ \(?(A\.mine \? A\.)?mine\(/g) || []).length;
  assert(tum >= 18 && tum === dolu, 'madalyon ' + dolu + ' / ' + tum);
  assert(/class="pill' \+ \(iki \? ' ikili' : ''\)/.test(app) && /#tabs button\.on \.pill\.ikili \.mn \{ display: block;/.test(css) && /#tabs \.pill \.mn \{ display: none; \}/.test(css));
  assert(!/\.mn \.m[kb]\b/.test(css + pcss) && !/--ters/.test(css + pcss), 'oyuklar kesik olduğu için zemine göre kural gerekmez');
  assert(/var mine = nav\.mine \|\| function/.test(oku('masaustu/arayuz/arayuz.js')));
});
var webpBoyut = function (f) { var b = fs.readFileSync(path.join(KOK, f)); assert(b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP', f); assert.strictEqual(b.toString('latin1', 12, 16), 'VP8X', f + ' saydamlık yok'); return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3), (b[20] & 0x10) !== 0]; };
var pngBoyut = function (f) { var b = fs.readFileSync(path.join(KOK, f)); assert(b.toString('latin1', 1, 4) === 'PNG', f); return [b.readUInt32BE(16), b.readUInt32BE(20), b[25]]; };
test('amblem dosyaları: yüksek çözünürlük ve saydam zemin; sayfadaki ölçüler dosyayla aynı; uygulama simgeleri ve üreten betik yerinde', function () {
  assert.deepStrictEqual(webpBoyut('app/src/main/assets/www/img/kizilay-logo.webp'), [960, 1080, true]); assert.deepStrictEqual(webpBoyut('app/src/main/assets/www/img/hilal.webp'), [780, 912, true]);
  assert.deepStrictEqual(webpBoyut('app/src/main/res/drawable-xxhdpi/acilis_logo.webp').slice(0, 2), [571, 642]);
  [oku('app/src/main/assets/www/index.html'), app, oku('masaustu/arayuz/arayuz.js')].forEach(function (s, i) { assert(/kizilay-logo\.webp" alt="[^"]*" width="960" height="1080"/.test(s), 'ölçü ' + i); });
  assert(/hilal\.webp" alt="[^"]*" width="780" height="912"/.test(oku('masaustu/arayuz/arayuz.js')));
  [['mdpi', 108], ['hdpi', 162], ['xhdpi', 216], ['xxhdpi', 324], ['xxxhdpi', 432]].forEach(function (k) { var o = pngBoyut('app/src/main/res/mipmap-' + k[0] + '/ic_launcher_foreground.png'); assert(o[0] === k[1] && o[1] === k[1] && o[2] === 6, k[0] + ' ' + o); });
  assert.deepStrictEqual(pngBoyut('masaustu/gorsel/icon.png').slice(0, 2), [512, 512]);
  var ico = fs.readFileSync(path.join(KOK, 'masaustu/gorsel/icon.ico')); assert(ico.readUInt16LE(2) === 1 && ico.readUInt16LE(4) >= 8, 'ico içindeki boy sayısı ' + ico.readUInt16LE(4));
  var betik = oku('araclar/amblem-uret.py'); assert(/kizilay-banner\.jpg/.test(betik) && /def hilal_ciz/.test(betik) && fs.existsSync(path.join(W, 'img/kizilay-banner.jpg')));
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
