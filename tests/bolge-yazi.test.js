/* Bölgeye göre yazılar (hızlı test; tarayıcı istemez). Uygulama Orta Anadolu’da doğdu: yazılarında bölgenin kodu (OABKM), merkez ili (Ankara)
 * ve hastaneleri geçiyordu. 18 bölge aynı uygulamayı kullanır; her bölge kendi adını görmelidir. Bu test şunları denetler:
 *   1. Türkçe ekler: 18 merkez ilinin “’de / ’den / ’deki / içi / dışı” yazılışı elle yazılmış beklenenle aynı.
 *   2. Eşleşme: Veri Kontrolü kuralları ve “… Bağlıları” sütun adı etkin bölgenin koduyla yazılır; bölge değişince değişir, geri dönünce geri gelir.
 *   3. Dosya yüklenirken kurulan tablolar: bölge değiştikten sonra hiçbir modülün tablosunda Orta Anadolu’nun adı kalmaz (bildirilen hatanın
 *      türü buydu: yazı dosya yüklenirken, bölge henüz varsayılanken bir kez kuruluyordu). Veri tabloları (18 bölgenin listesi gibi) İZİNLİ’dedir.
 *   4. Raporlar: 17 bölgenin her birinde bütün rapor türleri (PDF ve Excel’in kaynağı olan model) özet ve ayrıntılı kurulur; içlerinde Orta
 *      Anadolu’ya ait yazı çıkmaz, bölgenin kendi ili çıkar. Veri uydurmadır (tests/bolge-ornek.js).
 *   5. Orta Anadolu’nun kendi yazıları değişmedi (“Ankara içi”, “OABKM Bağlıları” …).
 *   6. Kaynak kod: yazı içinde elle yazılmış “Ankara’da”, “Ankara içi”, “OABKM Bağlıları” gibi kalıp yok (ekrana gelmeyen dallar için).
 * Çalıştırma: node tests/bolge-yazi.test.js
 */
'use strict';
var assert = require('assert');
var fs = require('fs');
var path = require('path');
global.window = global;
var W = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'www', 'js');
// uygulamadaki sıra (index.html); ekran modülleri ve app.js dışında hepsi
var MODUL = ['defaults', 'logic', 'toplama', 'xlsx-io', 'xlsx-tablo', 'harcama', 'yemekkart', 'tckn', 'il-ilce', 'es-kisi', 'eslesme', 'mesai', 'mesai-koruma', 'mesaj', 'mesaj-pg', 'veri-al', 'pdf-text', 'pdf-font', 'pdf-rapor', 'rapor', 'denetim', 'ice-aktar',
  'programal', 'powerbi', 'turkiye', 'gm', 'profil', 'koor-tablo', 'koor-es', 'koor-mih', 'mih-kart', 'koor-mali', 'koor-is', 'koor-ist', 'koor-ist-mih', 'grafik', 'bolge-kur', 'veri-kaynagi', 'postgres', 'kriter', 'kurye-belge', 'tasima-plani', 'tasima-kiyas', 'ucus'];
var once = Object.keys(global);
MODUL.forEach(function (f) { require(path.join(W, f + '.js')); });
var ADLAR = Object.keys(global).filter(function (k) { return once.indexOf(k) < 0; });   // modüllerin kurduğu adlar: DT, ES, RP, YK …
var DT = global.DT, ES = global.ES, YK = global.YK, HR = global.HR, RP = global.RP;
var Ornek = require('./bolge-ornek.js'), YASAK = new RegExp(Ornek.YASAK);
var BUGUN = DT.serial(2026, 12, 28);
var bolge = function (kod) { return DT.merkezAyarla(DT.merkezVarsayilan(kod)); };
var testler = [], gecen = 0;
function test(ad, fn) { testler.push([ad, fn]); }

var yasakMi = function (s) { return YASAK.test(String(s)); };
// bir değerin içindeki bütün yazılar (işlevler atlanır); yol: bulunduğu yer
function yazilar(v, yol, don, gorulen, derin) {
  if (typeof v === 'string') { don.push([yol, v]); return; }
  if (!v || typeof v !== 'object' || derin > 7 || gorulen.indexOf(v) >= 0) return;
  if (typeof Uint8Array !== 'undefined' && (v instanceof Uint8Array || v instanceof ArrayBuffer)) return;
  gorulen.push(v);
  if (Array.isArray(v)) { v.forEach(function (x, i) { yazilar(x, yol + '[' + (typeof x === 'object' ? i : '') + ']', don, gorulen, derin + 1); }); return; }
  Object.keys(v).forEach(function (k) { if (typeof v[k] !== 'function') yazilar(v[k], yol + '.' + k, don, gorulen, derin + 1); else if (/^[A-Z_0-9]+$/.test(k)) yazilar(Object.assign({}, v[k]), yol + '.' + k, don, gorulen, derin + 1); });
}

/* ---------- 1. Türkçe ekler ---------- */
// [kod, il, ’de, ’den, ’deki]: elle yazıldı (ünlü uyumu ve sertleşme: Gaziantep’te, İzmir’de, Van’da)
var EK = [['ABKM', 'İstanbul', 'İstanbul’da', 'İstanbul’dan', 'İstanbul’daki'], ['BAKBKM', 'Antalya', 'Antalya’da', 'Antalya’dan', 'Antalya’daki'], ['BANBKM', 'Eskişehir', 'Eskişehir’de', 'Eskişehir’den', 'Eskişehir’deki'],
  ['BKBKM', 'Düzce', 'Düzce’de', 'Düzce’den', 'Düzce’deki'], ['DAKBKM', 'Gaziantep', 'Gaziantep’te', 'Gaziantep’ten', 'Gaziantep’teki'], ['DANBKM', 'Erzurum', 'Erzurum’da', 'Erzurum’dan', 'Erzurum’daki'],
  ['DKBKM', 'Trabzon', 'Trabzon’da', 'Trabzon’dan', 'Trabzon’daki'], ['EBKM', 'İzmir', 'İzmir’de', 'İzmir’den', 'İzmir’deki'], ['GABKM', 'Diyarbakır', 'Diyarbakır’da', 'Diyarbakır’dan', 'Diyarbakır’daki'],
  ['GBABKM', 'Malatya', 'Malatya’da', 'Malatya’dan', 'Malatya’daki'], ['GDBKM', 'Van', 'Van’da', 'Van’dan', 'Van’daki'], ['GEBKM', 'Denizli', 'Denizli’de', 'Denizli’den', 'Denizli’deki'],
  ['GMBKM', 'Bursa', 'Bursa’da', 'Bursa’dan', 'Bursa’daki'], ['IABKM', 'Kayseri', 'Kayseri’de', 'Kayseri’den', 'Kayseri’deki'], ['KMBKM', 'İstanbul', 'İstanbul’da', 'İstanbul’dan', 'İstanbul’daki'],
  ['OAKBKM', 'Adana', 'Adana’da', 'Adana’dan', 'Adana’daki'], ['OABKM', 'Ankara', 'Ankara’da', 'Ankara’dan', 'Ankara’daki'], ['OKBKM', 'Samsun', 'Samsun’da', 'Samsun’dan', 'Samsun’daki']];
test('18 merkez ilinin yazılışı: ’de, ’den, ’deki, içi, dışı', function () {
  assert.strictEqual(EK.length, DT.MERKEZLER.length);
  assert.deepStrictEqual(EK.map(function (e) { return e[0]; }).sort(), DT.MERKEZLER.map(function (r) { return r[2]; }).sort(), 'tabloda 18 bölgenin hepsi var');
  EK.forEach(function (e) {
    bolge(e[0]);
    assert.deepStrictEqual([DT.MERKEZ.kod, DT.ilAd(), DT.ilDe(), DT.ilDen(), DT.ilDeki(), DT.ilIciAd(), DT.ilDisiAd()], [e[0], e[1], e[2], e[3], e[4], e[1] + ' içi', e[1] + ' dışı']);
  });
  // başka ekler: sertleşen son harfler ve ince / kalın ünlüler
  assert.deepStrictEqual(['Zonguldak', 'Sinop', 'Muş', 'Kars', 'Ağrı', 'Ordu', 'Bolu', 'Tokat'].map(function (a) { return DT.ilEk(a, 'de'); }),
    ['Zonguldak’ta', 'Sinop’ta', 'Muş’ta', 'Kars’ta', 'Ağrı’da', 'Ordu’da', 'Bolu’da', 'Tokat’ta']);
});

/* ---------- 2. Eşleşme yazıları ---------- */
test('eşleşme: Veri Kontrolü ve “… Bağlıları” etkin bölgenin koduyla yazılır; bölge değişince değişir, geri dönünce geri gelir', function () {
  var bos = { kayitlar: [], bas: 2025 };
  var bak = function (kod) {
    bolge(kod);
    var K = ES.kontrol(bos, BUGUN), kbm = K.filter(function (k) { return k.k === 'kbm'; })[0], sutun = ES.ALANLAR.filter(function (a) { return a[0] === 'kbm'; })[0][1];
    assert.strictEqual(K.length, 9, 'dokuz kural');
    assert.strictEqual(kbm.ad, 'Talep tarihi olan ama KBM (' + kod + ' Bağlıları) seçilmemiş / listede olmayan eşleşme');
    assert.strictEqual(kbm.ne, kod + ' Bağlıları’ndan KBM seçin');
    assert.strictEqual(sutun, kod + ' Bağlıları'); assert.strictEqual(ES.bagliAd(), kod + ' Bağlıları'); assert.strictEqual(ES.KOD, kod);
    if (kod !== 'OABKM') K.forEach(function (k) { assert.ok(!yasakMi(k.ad + ' ' + k.ne), kod + ' · ' + k.k + ': ' + k.ad); });
    return kbm.ad;
  };
  DT.MERKEZLER.forEach(function (r) { bak(r[2]); });
  // bildirilen hata: başka bölgede “OABKM Bağlıları”. Sıra önemli: önce Orta Anadolu, sonra başka bölge, sonra yine Orta Anadolu
  var a = bak('OABKM'), b = bak('EBKM'), c = bak('OABKM');
  assert.ok(/OABKM Bağlıları/.test(a) && /EBKM Bağlıları/.test(b) && !/OABKM/.test(b) && a === c);
  // kural bölgenin kendi bağlı merkezlerine bakar: İzmir’in merkezi Ege’de geçerli, Orta Anadolu’da listede yok
  var r = Object.assign(ES.yeni(), { id: 'x', ad: 'UYDURMA', cins: 'Erkek', tur: 'TC Vatandaşı', talep: BUGUN - 30, devir: 'Devir Yok', kbm: 'İzmir BKM' }), veri = { kayitlar: [r], bas: 2025 };
  bolge('EBKM'); assert.strictEqual(ES.kontrol(veri, BUGUN)[0].n, 0);
  bolge('OABKM'); assert.strictEqual(ES.kontrol(veri, BUGUN)[0].n, 1);
  assert.strictEqual(ES.KONTROLLER, undefined, 'dosya yüklenirken kurulan eski liste kaldırıldı');
});

test('yemek kartı ve harcama: ikamet adları ve şehir içi hesabı etkin bölgenin iline göre', function () {
  bolge('EBKM');
  assert.deepStrictEqual(YK.IKAMET.map(YK.ikametEtiket), ['İzmir içi', 'İzmir dışı', 'İkamet yazılmamış']);
  assert.deepStrictEqual([YK.ikametAd({ ankara: 1 }), YK.ikametAd({ ankara: 0 }), YK.ikametAd({ ankara: '' }), YK.ikametAd(null)], ['İzmir içi', 'İzmir dışı', 'İkamet yazılmamış', 'İkamet yazılmamış']);
  assert.deepStrictEqual([HR.konum(HR.ilOf('KONAK/İZMİR', {})), HR.konum(HR.ilOf('ÇANKAYA/ANKARA', {}))], ['Şehir İçi', 'Şehir Dışı']);
  bolge('OABKM');
  assert.deepStrictEqual(YK.IKAMET.map(YK.ikametEtiket), ['Ankara içi', 'Ankara dışı', 'İkamet yazılmamış']);
  assert.deepStrictEqual([HR.konum(HR.ilOf('KONAK/İZMİR', {})), HR.konum(HR.ilOf('ÇANKAYA/ANKARA', {}))], ['Şehir Dışı', 'Şehir İçi']);
  // dağılım: adlar etiketle aynı, sayılar değişmedi
  var rows = [{ x: { ankara: 1, d: { id: 'a' } }, r: {}, tutar: 100 }, { x: { ankara: 0, kem: true, d: { id: 'b' } }, r: {}, tutar: 250.5 }, { x: null, r: { ad: 'UYDURMA' }, tutar: 40 }];
  assert.deepStrictEqual(YK.ikametDagilim(rows), [{ k: 'ank', ad: 'Ankara içi', n: 1, t: 100, d: 1, kem: 0, asiDis: 0 }, { k: 'dis', ad: 'Ankara dışı', n: 1, t: 250.5, d: 1, kem: 1, asiDis: 0 }, { k: '', ad: 'İkamet yazılmamış', n: 1, t: 40, d: 1, kem: 0, asiDis: 0 }]);
});

/* ---------- 3. Dosya yüklenirken kurulan tablolar ---------- */
/* Veri tabloları: Orta Anadolu’nun adı burada veridir (18 bölgenin, illerin, bağlı merkezlerin listeleri; uygulamanın hazır listeleri).
 * Buraya yalnız veri eklenir; ekrana ya da rapora yazılan bir cümle eklenmez (o cümle kullanılırken üretilmelidir: DT.ilAd(), ES.bagliAd()). */
var IZINLI = [
  /^UC\.HAVALIMANI\[/,   // Türkiye’deki havalimanlarının listesi (il listesi gibi ülke geneli veri; bölge değişince değişmez)
 /^DT_DEFAULT_LISTS\./, /^DT\.(MERKEZLER|OABKM_KBM|MERKEZ_KBM|MERKEZ_ILCE|ANKARA_ILCE)\b/, /^ES\.(GVM|BOLGE)\b/, /^HR\.ILLER\b/, /^IL\./, /^GM\./, /^TG\./, /^PB\./, /^DP\./, /^KT\./, /^KE\./, /^KM\./, /^KF\./, /^KIS\./, /^KI\./,
  /^BK\./, /^VK\./, /^PG\./, /^PDF_FONT\b/, /^KR\./];
test('bölge değişince hiçbir modülün tablosunda Orta Anadolu’nun adı yazı olarak kalmaz', function () {
  var tara = function () { var don = []; ADLAR.forEach(function (ad) { yazilar(global[ad], ad, don, [], 0); }); return don; };
  bolge('EBKM');
  var T = tara(), kalan = T.filter(function (y) { return yasakMi(y[1]) && !IZINLI.some(function (z) { return z.test(y[0]); }); });
  assert.ok(T.length > 3000, 'tablolar okunabildi: ' + T.length + ' yazı');
  assert.deepStrictEqual(kalan.map(function (y) { return y[0] + ' = ' + y[1].slice(0, 90); }), [], 'Ege kurulunca kalan Orta Anadolu yazıları');
  // tarama gerçekten yakalıyor mu: eski hatanın aynısı kurulursa bulunur
  ES.DENEME = [['kbm', 'OABKM Bağlıları’ndan KBM seçin']];
  var yakala = tara().filter(function (y) { return yasakMi(y[1]) && !IZINLI.some(function (z) { return z.test(y[0]); }); });
  delete ES.DENEME;
  assert.strictEqual(yakala.length, 1); assert.ok(/^ES\.DENEME/.test(yakala[0][0]));
  // etkin merkez tabloları bölgeyle birlikte değişti
  assert.deepStrictEqual([DT.MERKEZ.kod, DT.MERKEZ.il, ES.BIZIM, ES.KBM[0], ES.BOLGE.indexOf('Ege GVM')], ['EBKM', 'İZMİR', 'Ege GVM', 'İzmir BKM', -1]);
  bolge('OABKM');
});

/* ---------- 4. Raporlar ---------- */
var TURLER = ['donor', 'harcama', 'isyuku', 'ozet', 'yemek', 'mesai', 'gunici', 'asidis', 'sonizlem', 'dli', 'surec', 'eslesme', 'durma', 'nakil', 'denetim', 'oztest'];
function raporlar(kod) {
  var o = Ornek(global, kod, BUGUN), s = o.state, D = DT.derive(s, BUGUN), c = { state: s, D: D, pool: DT.buildPool(s, D), hrows: HR.derive(s, D), yrows: YK.derive(s, D), today: BUGUN, es: o.es };
  var out = [];
  TURLER.forEach(function (tur) { [false, true].forEach(function (ayr) { var m = RP.build(c, { tur: tur, from: null, to: null, ayrinti: ayr, filtre: {} }), don = []; yazilar(m, '', don, [], 0); out.push({ tur: tur, ayr: ayr, y: don.map(function (x) { return x[1]; }) }); }); });
  return { o: o, c: c, r: out };
}
test('raporlar: 17 bölgede bütün rapor türlerinde (özet ve ayrıntılı) Orta Anadolu’ya ait yazı yok; bölgenin kendi ili yazıyor', function () {
  assert.deepStrictEqual(RP.TURLER.map(function (t) { return t[0]; }).filter(function (t) { return TURLER.indexOf(t) < 0; }), [], 'rapor listesindeki her tür deneniyor');
  var say = 0;
  DT.MERKEZLER.filter(function (r) { return r[2] !== 'OABKM'; }).forEach(function (r) {
    var R = raporlar(r[2]), il = R.o.il, kalan = [];
    assert.strictEqual(DT.MERKEZ.kod, r[2]);
    R.r.forEach(function (x) { say++; if (x.tur !== 'oztest') x.y.forEach(function (y) { if (yasakMi(y)) kalan.push(r[2] + ' · ' + x.tur + (x.ayr ? ' (ayrıntılı)' : '') + ': ' + y.slice(0, 110)); }); });   // öz test kendi sabit örnekleriyle çalışır
    assert.deepStrictEqual(kalan.slice(0, 12), [], r[2] + ' raporlarında kalan yazı');
    // bölgenin ili gerçekten yazılıyor (dallar çalıştı)
    var hepsi = function (tur) { return R.r.filter(function (x) { return x.tur === tur; }).map(function (x) { return x.y.join('\n'); }).join('\n'); };
    assert.ok(hepsi('donor').indexOf(il + ' içi') >= 0 && hepsi('donor').indexOf(il + ' dışından gelen donör') >= 0, r[2] + ' donör raporu');
    assert.ok(hepsi('yemek').indexOf(il + ' içi') >= 0 && hepsi('yemek').indexOf('aşıyı ' + DT.ilDe() + ' yapmayan') >= 0, r[2] + ' yemek kartı raporu');
    assert.ok(hepsi('asidis').indexOf(DT.ilDe() + ' doz') >= 0 && hepsi('asidis').indexOf('Bu donörlerin ' + DT.ilDeki() + ' dozu') >= 0 && hepsi('asidis').indexOf('hastanelerde (ÖRNEK HASTANE B) toplamadan') >= 0, r[2] + ' şehir dışı aşı raporu');
    assert.ok(hepsi('harcama').indexOf('ikamet ili ' + il + ' olan') >= 0 && hepsi('dli').indexOf('ikameti ' + il + ' olan bağışçı') >= 0, r[2] + ' harcama ve DLİ raporu');
    assert.ok(hepsi('denetim').indexOf(r[2] + ' Bağlıları') >= 0 && hepsi('durma').indexOf(il + ' dışı') >= 0, r[2] + ' denetim ve durma raporu');
    assert.ok(hepsi('eslesme').indexOf(r[2] + ' bağlıları') >= 0, r[2] + ' eşleşme raporu');
  });
  assert.strictEqual(say, 17 * TURLER.length * 2);
  // rapor listesinin açıklamaları (dosya yüklenirken kurulur): il adı taşımaz
  RP.TURLER.forEach(function (t) { assert.ok(!yasakMi(t[1] + ' ' + t[2]), t[0] + ': ' + t[2]); });
});

/* ---------- 5. Orta Anadolu’nun kendi yazıları ---------- */
test('Orta Anadolu’da yazılar eskisi gibi: “Ankara içi”, “Ankara’da doz”, “OABKM Bağlıları”, hazır listedeki hastaneler', function () {
  var R = raporlar('OABKM'), hepsi = function (tur) { return R.r.filter(function (x) { return x.tur === tur; }).map(function (x) { return x.y.join('\n'); }).join('\n'); };
  ['Ankara içi', 'Ankara dışı', 'Ankara dışından gelen donör: '].forEach(function (y) { assert.ok(hepsi('donor').indexOf(y) >= 0, 'donör raporu: ' + y); });
  ['Ankara’da doz', 'Bu donörlerin Ankara’daki dozu', 'Ankara dışından gelenler içinde', 'aşısı Ankara’da yapılır.', 'hastanelerde (ETLİK, BİLKENT PEDİATRİ, BİLKENT ERİŞKİN) toplamadan'].forEach(function (y) { assert.ok(hepsi('asidis').indexOf(y) >= 0, 'şehir dışı aşı raporu: ' + y); });
  ['Toplama süreci ikamete göre ayrılır: Ankara içi ve Ankara dışı (aşıyı Ankara’da yapmayan: kemik iliği, aşı kendi ilinde)', '(Ankara içi '].forEach(function (y) { assert.ok(hepsi('yemek').indexOf(y) >= 0, 'yemek kartı raporu: ' + y); });
  assert.ok(hepsi('harcama').indexOf('ikamet ili Ankara olan donör şehir içi sayılır') >= 0);
  assert.ok(hepsi('ozet').indexOf('İkametinde “Ankara” geçen donör şehir içi sayılır.') >= 0);
  assert.ok(hepsi('denetim').indexOf('Talep tarihi olan ama KBM (OABKM Bağlıları) seçilmemiş / listede olmayan eşleşme') >= 0);
  assert.ok(hepsi('eslesme').indexOf('OABKM bağlıları') >= 0);
});

/* ---------- 6. Kaynak kod ---------- */
test('kaynak kod: yazı içinde elle yazılmış bölge kalıbı yok (“Ankara’da”, “Ankara içi”, “OABKM Bağlıları” …)', function () {
  // açıklama satırları sayılmaz; kalıp yazıda geçiyorsa yakalanır. İl ve bölge adını yazı yerine DT.ilAd(), DT.ilDe(), DT.ilIciAd(), ES.bagliAd() verir.
  var KALIP = /Ankara[’'](?:d[ae]|n[ıi]n|ya)|Ankara (?:içi|dışı|olan|geçen)|“Ankara”|\(Ankara\)|ANKARA olan|placeholder=\\?"ANKARA|ör\. (?:Ankara|ANKARA|KEÇİÖREN|ONKOLOJİ|BİLKENT|ETLİK)|OABKM Bağlıları|OABKM bağlıları|Bilkent|Etlik/;
  var DOSYA = fs.readdirSync(W).filter(function (f) { return /\.js$/.test(f) && ['defaults.js', 'harita.js', 'pdf-font.js', 'il-ilce.js'].indexOf(f) < 0; });
  var MAS = path.join(__dirname, '..', 'masaustu'), kalan = [], satir = 0;
  var bak = function (ad, metin) {
    metin.replace(/\/\*[\s\S]*?\*\//g, function (m) { return m.replace(/[^\n]/g, ' '); }).split(/\r?\n/).forEach(function (s, i) {
      var kod = s.replace(/^\s*\/\/.*$/, '').replace(/(^|[\s;{}(,])\/\/ .*$/, '$1'); satir++;
      if (KALIP.test(kod)) kalan.push(ad + ':' + (i + 1) + ': ' + kod.trim().slice(0, 120));
    });
  };
  DOSYA.forEach(function (f) { bak('js/' + f, fs.readFileSync(path.join(W, f), 'utf8')); });
  ['main.js', 'arayuz/arayuz.js'].forEach(function (f) { bak('masaustu/' + f, fs.readFileSync(path.join(MAS, f), 'utf8')); });
  assert.ok(DOSYA.length > 30 && satir > 30000, DOSYA.length + ' dosya, ' + satir + ' satır');
  assert.deepStrictEqual(kalan, [], 'elle yazılmış bölge kalıbı');
  assert.ok(KALIP.test("'Ankara’da doz'") && KALIP.test("['Ankara içi', 1]") && KALIP.test("'OABKM Bağlıları’ndan'") && KALIP.test('placeholder="ANKARA">') && KALIP.test("'(ör. ONKOLOJİ-AVRUPA)'") &&
    !KALIP.test("['Ankara KBM', 'Ankara Batı KBM']") && !KALIP.test("DT.merkezVarsayilan('OABKM')"), 'kalıp denetimi');
});

(async function () {
  for (var i = 0; i < testler.length; i++) {
    try { await testler[i][1](); gecen++; console.log('  ✓ ' + testler[i][0]); }
    catch (e) { console.log('  ✗ ' + testler[i][0] + '\n      ' + String(e && e.message || e).split('\n').slice(0, 30).join('\n      ')); }
  }
  console.log('Bölgeye göre yazılar: ' + gecen + ' / ' + testler.length + ' geçti');
  if (gecen !== testler.length) process.exit(1);
})();
