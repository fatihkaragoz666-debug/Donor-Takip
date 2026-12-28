/* Personel ataması › uçuş bilgisi (js/ucus.js) ve kaydı (js/kurye-belge-ekran.js › seferAl, seferYaz) testleri. Çalıştırma: node tests/ucus.test.js
 * Yalnız uydurma veri (tests/kurye-belge-ornek.js). */
'use strict';
globalThis.window = globalThis;
var assert = require('assert'), path = require('path'), W = path.join(__dirname, '../app/src/main/assets/www/js');
['defaults', 'logic', 'tckn', 'il-ilce', 'xlsx-io', 'gm', 'koor-tablo', 'pdf-font', 'pdf-rapor', 'kurye-belge', 'kurye-belge-ekran', 'tasima-plani', 'ucus'].forEach(function (f) { require(path.join(W, f + '.js')); });
var DT = globalThis.DT, X = globalThis.XLSXIO, KBL = globalThis.KBL, KT = globalThis.KT, UC = globalThis.UC, UTP = globalThis.UTP;
var O = require('./kurye-belge-ornek.js')(DT, X, globalThis.GM.BOLGE[1].ad), kuyruk = Promise.resolve(), n = 0, K, T, BAS = DT.serial(2026, 12, 28);
function test(ad, f) { kuyruk = kuyruk.then(function () { return f(); }).then(function () { n++; console.log('  ✓ ' + ad); }, function (e) { console.log('  ✗ ' + ad); console.error(e); process.exit(1); }); }
var ab = function (u) { return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength); }, bekle = function () { return new Promise(function (r) { setTimeout(r, 15); }); };
// ekran modülü sahte ev sahibiyle: depo bellekte
function ekran(kaynak, duz) {
  var dp = { K: kaynak, duz: duz || null }, bosF = function () {};
  var A = { h: String, num: String, I: {}, toast: bosF, sheet: bosF, kapat: bosF, olay: function (a, b) { dp.olay = a + ' ' + b; }, bos: String, busy: bosF, render: bosF, git: bosF, el: function () { return null; }, bugun: function () { return BAS; }, oniz: function () { return false; }, sayfada: function () { return false; }, masada: function () { return false; },
    onay: function (a, b, c, d, f) { f(); }, mih: function () { return { KT: KT, T: T }; }, oku: function () { return Promise.resolve(dp.K); }, duzOku: function () { return Promise.resolve(dp.duz); }, duzYaz: function (v) { dp.duz = JSON.parse(JSON.stringify(v)); return Promise.resolve(); }, sil: function () { dp.K = null; dp.duz = null; return Promise.resolve(); } };
  var E = globalThis.KuryeBelgeEkran(A); E.seferAl(0); E.dp = dp; return bekle().then(function () { return E; });
}
var satir = function (E, i) { var R = UTP.satirlar(E.planBelgeler(BAS, BAS + 13).L).R; return R.filter(function (r) { return r.kayit === i; })[0]; };
var hava = function (o) { return Object.assign({ vasita: 'HAVAYOLU' }, o); }, oku = function (E, i, o) { var v = UC.oku(function (k) { return o[k]; }, E.seferAl(i)); assert.ok(!v.hata, v.hata); return v; };

test('kod: boşluk, küçük harf, yalnız sayı; şirket kodundan şirket, şirketten kod', function () {
  assert.deepStrictEqual([UC.kodDuz('tk 2170'), UC.kodDuz('2170', 'TK'), UC.kodDuz('TK2170', 'PC'), UC.kodDuz(' pc-34 '), UC.onek('vf 3309'), UC.onek('2170'), UC.onek('Kuzeykent - Batıkent')], ['TK2170', 'TK2170', 'TK2170', 'PC34', 'VF', '', '']);
  assert.deepStrictEqual(['TK2170', 'TK1', 'XQ7647A', '2170', 'TKK217', 'TK'].map(UC.gecerli), [true, true, true, false, false, false]);
  assert.deepStrictEqual([UC.tur('HAVAYOLU'), UC.tur('Karayolu'), UC.tur('ARAÇ'), UC.tur('')], ['hava', 'kara', 'kara', '']);
});
test('şirket ve havalimanı listesi: rehberdeki yazım öncelikli; rehber yokken bilinenler; aynı havalimanı bir kez', function () {
  var S = [{ kod: 'TK1', firma: 'THY', nereden: 'ESB- Ankara, Esenboğa', nereye: 'QQQ - Kuzeykent, Deneme' }, { kod: 'TK2', firma: 'THY', nereden: 'ESB- Ankara, Esenboğa', nereye: 'ESB - Ankara,Esenboğa' }, { kod: 'TK3', firma: 'TYH', nereden: '', nereye: '' }, { kod: 'ZZ1', firma: 'Örnek', nereden: '', nereye: '' }];
  assert.deepStrictEqual(UC.sirketler(S).map(function (x) { return x.kod + '=' + x.ad; }), ['TK=THY', 'VF=Ajet Hava Yolları', 'PC=Pegasus Hava Yolları', 'XQ=SunExpress Hava Yolları', 'ZZ=Örnek']); assert.strictEqual(UC.sirketler([])[0].ad, 'Türk Hava Yolları');
  var H = UC.havalimanlari(S); assert.deepStrictEqual(H.filter(function (x) { return x.kod === 'ESB'; }).map(function (x) { return x.ad; }), ['ESB- Ankara, Esenboğa']); assert.ok(H.some(function (x) { return x.kod === 'QQQ' && x.sehir === 'Kuzeykent'; }));
  var kodlar = UC.HAVALIMANI.map(function (x) { return x.kod; }); assert.strictEqual(new Set(kodlar).size, kodlar.length); UC.HAVALIMANI.forEach(function (x) { assert.ok(/^[A-Z]{3}$/.test(x.kod) && globalThis.IL.ilceler(x.sehir).length > 0, x.ad + ': il listesinde yok'); assert.strictEqual(KBL.sehir(x.ad), x.sehir); });
});
test('hazırlık', function () { return KBL.oku(ab(O.kitap), { dosya: 'x.xlsx' }).then(function (k) { K = k; return X.openWorkbook(ab(O.mih)); }).then(function (wb) { return KT.oku(wb, 'mih', { dosya: 'm.xlsx' }); }).then(function (t) { T = t; }); });
test('form denetimi: şirketsiz sayı, bozuk kod, aynı aktarma; şirket koddan', function () {
  var s = { S: K.sefer, tmIl: 'KUZEYKENT', nmIl: 'GÜNEYKENT' }, o = function (x) { return UC.oku(function (k) { return x[k]; }, s); };
  assert.ok(/şirketini seçin/.test(o(hava({ uc1_kod: '2170' })).hata) && /şirket kodu ve sayıyla/.test(o(hava({ uc1_kod: 'ABC' })).hata) && /aynı olamaz/.test(o(hava({ uc1_kod: 'ZZ1001', uc2_kod: 'zz 1001' })).hata) && /Önce 1\. uçuşun/.test(o(hava({ uc2_kod: 'ZZ1001' })).hata));
  assert.deepStrictEqual(o(hava({ uc1_kod: '9001', uc1_firma: 'TK' })).bacak[0], { kod: 'TK9001', firma: 'Türk Hava Yolları', kalkis: '', varis: '', nereden: '', nereye: '' }); assert.strictEqual(o(hava({ uc1_kod: 'pc77', uc1_firma: 'TK' })).bacak[0].firma, 'Pegasus Hava Yolları');
  assert.strictEqual(o(hava({ uc1_kod: 'QX12', uc1_firma: '__baska', uc1_ad: 'Deneme Havacılık' })).bacak[0].firma, 'Deneme Havacılık'); assert.deepStrictEqual(o({ vasita: 'KARAYOLU', uck_kalkis: '15:00' }).kalkis, '15:00');
  assert.deepStrictEqual(UC.adaylar(K.sefer, 'KUZEYKENT', 'GÜNEYKENT').L.map(function (x) { return x.kod; }), ['ZZ1001', 'YHT 90001', 'ZZ1004'].filter(function (k) { return k !== 'YHT 90001'; }).concat([]).sort(), 'yalnız iki il arası');
});
test('rehberdeki uçuş seçilince belge ve taşıma tablosu kendiliğinden dolar; aynısı yeniden kaydedilince değişiklik yok', function () {
  return ekran(JSON.parse(JSON.stringify(Object.assign({}, K, { duz: undefined, ek: undefined })))).then(function (E) {
    var s = E.seferAl(5); assert.deepStrictEqual([s.tmIl, s.nmIl, s.b1, s.tur, s.S.some(function (x) { return /^YHT| - /.test(x.kod); })], ['KUZEYKENT', 'GÜNEYKENT', null, '', false]);
    var v = oku(E, 5, hava({ uc1_firma: 'ZZ', uc1_kod: '1001' })); assert.strictEqual(E.seferYaz(5, v), true); var r = satir(E, 5); assert.strictEqual(r.arac, 'Örnek Hava Yolları ZZ1001 16:00–17:10'); assert.strictEqual(E.seferYaz(5, v), false);
    assert.deepStrictEqual(Object.keys(E.dp.duz.duz).map(function (k) { return [k.charAt(0), E.dp.duz.duz[k].sec]; }), [['~', { kod1: 'ZZ1001' }]], 'rehberde olan bilgi yeniden yazılmaz');
    // saati değişen uçuş: yalnız bu taşımada
    E.seferYaz(5, oku(E, 5, hava({ uc1_kod: 'ZZ1001', uc1_kalkis: '16:20', uc1_varis: '17:10' }))); assert.strictEqual(satir(E, 5).arac, 'Örnek Hava Yolları ZZ1001 16:20–17:10'); assert.strictEqual(E.seferAl(5).S.filter(function (x) { return x.kod === 'ZZ1001'; })[0].kalkis, '16:00');
    // rehberde olmayan uçuş: bilgileri tamsa rehbere girer, sonraki taşımada önerilir
    var y = { kod: 'TK2222', firma: 'Türk Hava Yolları', nereden: 'KZK - Kuzeykent, Kuzeykent Havalimanı', nereye: 'GNK - Güneykent, Güneykent Havalimanı', kalkis: '19:00', varis: '20:05' };
    E.seferYaz(5, { tur: 'hava', bacak: [y] }); assert.strictEqual(satir(E, 5).arac, 'Türk Hava Yolları TK2222 19:00–20:05'); assert.ok(E.seferAl(7).S.some(function (x) { return x.kod === 'TK2222'; }) && /TK2222/.test(E.dp.olay)); assert.strictEqual(E.dp.duz.ek.sefer.length, 1);
    // yalnız şirket: kod sonra yazılır; belgede eksik olarak söylenir
    E.seferYaz(5, oku(E, 5, hava({ uc1_firma: 'PC' }))); assert.strictEqual(satir(E, 5).arac, 'Pegasus Hava Yolları'); var B = E.planBelgeler(BAS + 7, BAS + 13).L.filter(function (b) { return b.atama && b.atama.i === 5; })[0]; assert.ok(B.uyari.some(function (u) { return u.s === 2 && /^Uçuş kodu yok: Pegasus/.test(u.y); }));
    // aktarma: iki uçuş
    E.seferYaz(6, { tur: 'hava', bacak: [{ kod: 'ZZ1001' }, { kod: 'ZZ3001' }] }); assert.strictEqual(satir(E, 6).arac, 'Örnek Hava Yolları ZZ1001 16:00–17:10 + Deneme Hava Yolları ZZ3001 13:00–14:00');
    // karayoluna dönünce uçuş kalkar; güzergâh rehberden
    E.seferYaz(6, { tur: 'kara', bacak: [], kalkis: '', varis: '' }); assert.strictEqual(satir(E, 6).arac, 'Karayolu 15:00–19:00'); E.seferYaz(6, { tur: 'kara', bacak: [], kalkis: '15:30', varis: '19:40' }); assert.strictEqual(satir(E, 6).arac, 'Karayolu 15:30–19:40');
  });
});
test('kitaptaki sefer korunur: dokunulmadan kaydedilirse değişiklik yok; karayoluyla devam silinmez', function () {
  var k = JSON.parse(JSON.stringify(Object.assign({}, K, { duz: undefined, ek: undefined }))); k.sefer.push({ kod: 'Doğukent - Batıkent', firma: 'Türk Kızılay Aracı', nereden: 'Doğukent', nereye: 'Batıkent', kalkis: '23:30', varis: '03:00' });
  var r9 = k.is.filter(function (r) { return r[0] === 'UT-26-0009'; })[0]; r9[8] = 'ZZ1002'; r9[5] = O.V.MERKEZ[4][0]; r9[7] = 'Kuzeykent - Batıkent';   // uçuş Doğukent’e, oradan karayoluyla
  return ekran(k, { duz: { 'UT-26-0009': { sec: { kod2: 'Doğukent - Batıkent' }, alan: {} } }, ek: null }).then(function (E) {
    var s = E.seferAl(3); assert.deepStrictEqual([s.b1.kod, s.b2, s.devam], ['ZZ1002', null, 'Doğukent - Batıkent']);
    assert.strictEqual(E.seferYaz(3, { tur: 'hava', bacak: [Object.assign({}, s.b1)] }), false); assert.strictEqual(satir(E, 3).arac, 'Örnek Hava Yolları ZZ1002 20:50–23:10 + Karayolu 23:30–03:00');
    E.seferYaz(3, { tur: 'kara', bacak: [], kalkis: '', varis: '' }); assert.ok(/^Karayolu/.test(satir(E, 3).arac) && satir(E, 3).arac.indexOf('ZZ1002') < 0, 'uygulamada karayolu seçilince kitaptaki uçuşun yerine geçer');
  });
});
test('kitap yüklenmeden yazılan uçuş durur, kitap yüklenince ve kaldırılınca kaybolmaz', function () {
  return ekran(null, null).then(function (E) {
    assert.deepStrictEqual(E.seferAl(5).S, []); E.seferYaz(5, { tur: 'hava', bacak: [{ kod: 'TK2222', firma: 'Türk Hava Yolları', nereden: 'A - Kuzeykent', nereye: 'B - Güneykent', kalkis: '19:00', varis: '20:05' }] }); assert.strictEqual(satir(E, 5).arac, 'Türk Hava Yolları TK2222 19:00–20:05');
    return ekran(null, E.dp.duz).then(function (E2) { assert.strictEqual(satir(E2, 5).arac, 'Türk Hava Yolları TK2222 19:00–20:05', 'yeniden açılışta'); return E2.dp.duz; });
  }).then(function (duz) {
    var k = Object.assign({}, K, { duz: {}, ek: undefined }); KBL.duzTasi(k, { duz: duz.duz, ek: duz.ek }); assert.ok(Object.keys(k.duz).length === 1 && k.ek.sefer.length === 1, 'kitap yüklenince taşınır');
    k.duz['UT-26-0018'] = { sec: { kod1: 'ZZ1004', kurye: 'X' }, alan: { kTc: '1', no: '' } }; k.duz['UT-26-0002'] = { sec: { kurye: 'X' }, alan: { kGsm: '2' } };
    var b = KBL.bag(k, KT, T, BAS), q = KBL.seferSakla(k, b), key = b.kayit(0).anahtar; assert.deepStrictEqual(q.duz[key], { sec: { kod1: 'ZZ1004' }, alan: { no: 'UT-26-0018' } }); assert.strictEqual(Object.keys(q.duz).length, 2); assert.ok(!/kTc|kGsm|kurye/.test(JSON.stringify(q)), 'kişisel düzeltme kalmaz');
  });
});
kuyruk.then(function () { console.log(n + ' test geçti'); });
