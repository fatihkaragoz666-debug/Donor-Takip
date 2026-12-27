'use strict';
/* Eşleşme kaydında kişi bilgileri (js/es-kisi.js), il / ilçe listesi (js/il-ilce.js), numune alan personel ve ikinci numune.
 * Çalıştırma: node tests/es-kisi.test.js · yalnız uydurma veri. */
var assert = require('assert'), path = require('path'), W = path.join(__dirname, '../app/src/main/assets/www/js');
globalThis.window = globalThis;
['defaults', 'logic', 'xlsx-io', 'xlsx-tablo', 'harcama', 'yemekkart', 'il-ilce', 'es-kisi', 'eslesme', 'mesai', 'denetim', 'ice-aktar', 'gm', 'koor-tablo', 'koor-es', 'koor-mih', 'koor-mali', 'bolge-kur', 'veri-kaynagi', 'profil', 'powerbi']
  .forEach(function (f) { require(path.join(W, f + '.js')); });
var DT = globalThis.DT, ES = globalThis.ES, KB = globalThis.KB, IL = globalThis.IL, VD = globalThis.VD, BK = globalThis.BK, PB = globalThis.PB, DP = globalThis.DP, X = globalThis.XLSXIO;
var BUGUN = DT.serial(2026, 12, 22), n = 0, kuyruk = Promise.resolve();
function test(ad, f) { kuyruk = kuyruk.then(function () { return f(); }).then(function () { n++; console.log('  ✓ ' + ad); }, function (e) { console.log('  ✗ ' + ad); console.error(e); process.exit(1); }); }
var ab = function (u8) { return u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength); };

// geçerli numarayı kuralın kendisinden kurar (uygulamanın koduna bakmadan): 10. rakam = (7·tekler − çiftler) mod 10, 11. = ilk 10’un toplamı mod 10
function tcKur(ilk9) {
  var t = 0, c = 0; for (var i = 0; i < 9; i++) { if (i % 2) c += +ilk9[i]; else t += +ilk9[i]; }
  var on = (((7 * t - c) % 10) + 10) % 10; return ilk9 + on + ((t + c + on) % 10);
}
var TC = tcKur('123456789'), TC2 = tcKur('987654321');
function kisi(ek) {
  return Object.assign({ tc: TC, dogT: DT.serial(1994, 5, 12), tel: '0532 000 00 01', il: 'Ankara', ilce: 'Çankaya', adres: 'UYDURMA MAH. DENEME SOK. 1/2', boy: 175, kilo: 72.5,
    yAd: 'UYDURMA YAKIN', yDer: 'Kardeşi', yTel: '0533 000 00 02', yIl: 'Konya', yIlce: 'Meram', yAdres: 'UYDURMA CAD. 3' }, ek || {});
}
function kayit(i, ek) { return Object.assign(ES.yeni(), { no: i, unit: 'T0013000000' + (10 + i), ad: 'ÖRNEK BAĞIŞÇI ' + i, cins: 'Kadın', kbm: 'Ankara KBM', talep: BUGUN - 30 - i, nDurum: 'Alındı', numune: BUGUN - 20 - i }, ek || {}); }
var GIZLI = [TC, TC2, '0532 000 00 01', '05320000001', '0533 000 00 02', 'UYDURMA MAH', 'UYDURMA CAD', 'UYDURMA YAKIN'];
function sizmaz(metin, nerede) { GIZLI.forEach(function (g) { assert.ok(metin.indexOf(g) < 0, nerede + ': “' + g + '” yazılmış'); }); }

test('il ve ilçe listesi: 81 il, 973 ilçe; tekrar yok, alfabetik; merkez ilçeleriyle uyumlu', function () {
  var L = IL.iller(), t = L.reduce(function (a, x) { return a + IL.ilceler(x).length; }, 0);
  assert.strictEqual(L.length, 81); assert.strictEqual(t, 973);
  L.forEach(function (x, i) {
    if (i) assert.ok(L[i - 1].localeCompare(x, 'tr') < 0, x + ' sırası');
    var I = IL.ilceler(x), M = I.filter(function (y) { return y !== 'Merkez'; });
    assert.strictEqual(new Set(I).size, I.length, x + ' tekrar'); assert.deepStrictEqual(M, M.slice().sort(function (a, b) { return a.localeCompare(b, 'tr'); }), x + ' ilçe sırası');
  });
  assert.strictEqual(IL.ilAd('ANKARA'), 'Ankara'); assert.strictEqual(IL.ilAd('istanbul'), 'İstanbul'); assert.strictEqual(IL.ilAd('Hakkari'), 'Hakkâri'); assert.strictEqual(IL.ilAd('Yok'), '');
  var duz = function (s) { return DT.fold(s).replace(/\s+/g, ''); };
  Object.keys(DT.MERKEZ_ILCE).forEach(function (il) {
    var I = IL.ilceler(il).map(duz);
    DT.MERKEZ_ILCE[il].split(' ').forEach(function (x) { assert.ok(I.indexOf(duz(x)) >= 0 || x === 'ONDOKUZMAYIS', il + ' / ' + x); });
  });
});
test('T.C. Kimlik No: kuraldan üretilen 2000 numara geçer, tek rakamı değişen hiçbiri geçmez', function () {
  var s = 12345;
  for (var i = 0; i < 2000; i++) {
    var r = ''; for (var j = 0; j < 9; j++) { s = (s * 1103515245 + 12345) % 2147483648; r += j ? s % 10 : 1 + s % 9; }
    var t = tcKur(r); assert.strictEqual(KB.tcSorun(t), '', t);
    var y = i % 11, b = t.slice(0, y) + ((+t[y] + 1 + i % 9) % 10) + t.slice(y + 1); assert.notStrictEqual(KB.tcSorun(b), '', t + ' → ' + b);
  }
  assert.strictEqual(KB.tcSorun(''), ''); assert.ok(/11 rakam/.test(KB.tcSorun('123'))); assert.ok(/yalnız rakam/.test(KB.tcSorun('1234567890A'))); assert.ok(KB.tcSorun('00000000000'));
  assert.strictEqual(KB.tcMaske(TC), '•••••••' + TC.slice(-4));
});
test('telefon, boy, kilo, yaş ve denetim', function () {
  ['5320000001', '05320000001', '+90 532 000 00 01', '0090 532 000 0001', '0 (532) 000-00-01'].forEach(function (v) { assert.strictEqual(KB.telYaz(v), '0532 000 00 01', v); assert.strictEqual(KB.telSorun(v, 'Tel'), '', v); });
  assert.strictEqual(KB.telSorun('+49 151 23456789', 'Tel'), ''); assert.ok(KB.telSorun('0532 000', 'Tel')); assert.ok(KB.telSorun('0312 000 00 00', 'Tel')); assert.ok(KB.telSorun('yok', 'Tel'));
  assert.deepStrictEqual(['1,78', '1.78', '178', '178 cm', '', 'abc'].map(KB.boyOku).map(String), ['178', '178', '178', '178', 'null', 'NaN']); assert.strictEqual(KB.kiloOku('72,54'), 72.5);
  assert.strictEqual(KB.yas(DT.serial(1994, 12, 22), BUGUN), 32); assert.strictEqual(KB.yas(DT.serial(1994, 12, 23), BUGUN), 31); assert.strictEqual(KB.vki(175, 72.5), 23.7);
  assert.strictEqual(KB.denetle(kisi(), BUGUN), null); assert.strictEqual(KB.denetle({}, BUGUN), null);
  assert.deepStrictEqual([{ tc: '123' }, { dogT: BUGUN + 1 }, { tel: '12' }, { boy: 20 }, { boy: NaN }, { kilo: 7 }, { yTel: '12' }].map(function (k) { return KB.denetle(k, BUGUN)[0]; }), ['tc', 'dogT', 'tel', 'boy', 'boy', 'kilo', 'yTel']);
});
test('Excel: kişi bilgileri belirtilmezse yazılmaz; yazılırsa geri alınınca aynısı gelir; numune alanları ana tabloda', async function () {
  var K = [kayit(1, { kb: kisi(), numPers: 'AYŞE ÖRNEK', num2: 'Lipemik', num2T: BUGUN - 5 }), kayit(2), kayit(3, { kb: { tel: '0532 000 00 01' }, num2: '2. Numune Talebi' })], d = { kayitlar: K, bas: 2024 };
  var A = await X.openWorkbook(ab(await ES.exportXlsx(d, BUGUN, ['AYŞE ÖRNEK'])));
  assert.ok(A.sheetNames.indexOf(KB.SAYFA) < 0);
  for (var s of A.sheetNames) sizmaz(JSON.stringify(await A.sheet(s, { maxCol: 60 })), 'Excel ' + s);
  var B = await ES.exportXlsx(d, BUGUN, ['AYŞE ÖRNEK'], { kisi: true }), g = await ES.importWorkbook(ab(B));
  assert.strictEqual(g.kayitlar.length, 3); assert.deepStrictEqual(g.rapor.kisi, { kayit: 2, eslesmeyen: 0, hatali: 0 });
  assert.deepStrictEqual(g.kayitlar[0].kb, K[0].kb); assert.strictEqual(g.kayitlar[1].kb, undefined); assert.deepStrictEqual(g.kayitlar[2].kb, K[2].kb);
  assert.deepStrictEqual(g.kayitlar.map(function (r) { return [r.numPers, r.num2, r.num2T]; }), [['AYŞE ÖRNEK', 'Lipemik', BUGUN - 5], ['', '', null], ['', '2. Numune Talebi', null]]);
});
test('Excel’den yeniden almada kişi bilgileri, numune alan personel ve ikinci numune korunur', async function () {
  var eski = [kayit(1, { kb: kisi(), numPers: 'AYŞE ÖRNEK', num2: 'Eksik Numune', num2T: BUGUN - 3 }), kayit(9, { kb: kisi() })];
  var g = await ES.importWorkbook(ab(await ES.exportXlsx({ kayitlar: [kayit(1), kayit(2)], bas: 2024 }, BUGUN, []))), kr = ES.ekKoru(eski, g.kayitlar);
  assert.strictEqual(kr.korunan, 1); assert.strictEqual(kr.kayip.length, 1);
  assert.deepStrictEqual([g.kayitlar[0].kb, g.kayitlar[0].numPers, g.kayitlar[0].num2, g.kayitlar[0].num2T], [kisi(), 'AYŞE ÖRNEK', 'Eksik Numune', BUGUN - 3]);
  assert.deepStrictEqual(['lipemik', 'EKSİK NUMUNE', 'test tekrarı', '2.numune talebi', 'ikinci numune', ''].map(ES.num2Ad), ['Lipemik', 'Eksik Numune', 'Test Tekrarı', '2. Numune Talebi', '2. Numune Talebi', '']);
});
test('Bölge bildirimine kişi bilgileri girmez; bölgenin kendi kaydı değişmez; kurulum paketi yüklenince silinmez', function () {
  var s = DT.newState(window.DT_DEFAULT_LISTS); s.settings.merkez = DT.merkezVarsayilan('OABKM');
  var es = { kayitlar: [kayit(1, { kb: kisi(), numPers: 'AYŞE ÖRNEK', num2: 'Lipemik' }), kayit(2)], bas: 2024 }, once = JSON.stringify(es), p = BK.bildirim(s, es, { zaman: '2026-12-22T10:00:00Z' });
  sizmaz(BK.metin(p), 'bildirim'); assert.ok(p.eslesme.kayitlar.every(function (r) { return !('kb' in r); })); assert.strictEqual(p.eslesme.kayitlar[0].num2, 'Lipemik'); assert.strictEqual(JSON.stringify(es), once);
  // aynı kayıt Koordinasyon’un kurulum paketiyle yeniden gelirse: yalnız boş alan dolar, kişi bilgileri kalır
  var q = JSON.parse(JSON.stringify(p)); q.tur = BK.TUR; q.eslesme.kayitlar[0].id = 'baska'; q.eslesme.kayitlar[0].tur = 'TC Vatandaşı'; q = JSON.parse(BK.metin(q));
  var R = BK.uygula(s, es, q, { varsayilan: window.DT_DEFAULT_LISTS }); assert.strictEqual(R.es.kayitlar.length, 2);
  assert.deepStrictEqual([R.es.kayitlar[0].kb, R.es.kayitlar[0].tur, R.es.kayitlar[0].numPers], [kisi(), 'TC Vatandaşı', 'AYŞE ÖRNEK']);
});
test('Değişiklik Kaydı: alan alan yazılır, T.C. Kimlik No yalnız son 4 hanesiyle', function () {
  var o = { t: 1, k: '', c: '', kay: '' }, a = { kayitlar: [kayit(1)] }, r1 = Object.assign({}, a.kayitlar[0], { kb: kisi() }), r2 = Object.assign({}, r1, { kb: kisi({ tc: TC2, ilce: 'Mamak' }) });
  var F1 = VD.farklar({ eslesme: VD.anlikEs(a) }, { eslesme: VD.anlikEs({ kayitlar: [r1] }) }, o), F2 = VD.farklar({ eslesme: VD.anlikEs({ kayitlar: [r1] }) }, { eslesme: VD.anlikEs({ kayitlar: [r2] }) }, o);
  var m = JSON.stringify([F1, F2]); assert.ok(m.indexOf(TC) < 0 && m.indexOf(TC2) < 0);
  assert.deepStrictEqual(F2[0].f, [['kb.tc', KB.tcMaske(TC), KB.tcMaske(TC2)], ['kb.ilce', 'Çankaya', 'Mamak']]);
  assert.strictEqual(VD.alanAd('eslesme', 'kb.tc'), 'T.C. Kimlik No'); assert.ok(F1[0].f.some(function (z) { return z[0] === 'kb.dogT' && z[2] === '12.05.1994'; }));
});
test('Donör Profili ve Power BI: doğum tarihinden yalnız yaş kullanılır; kişi bilgileri yazılmaz, yeni numune sütunları dolar', function () {
  var es = { kayitlar: [kayit(1, { kb: kisi(), numPers: 'AYŞE ÖRNEK', num2: 'Test Tekrarı', num2T: BUGUN - 5 }), kayit(2, { tr: { dy: 1980 } }), kayit(3)], bas: 2024 };
  assert.deepStrictEqual(Array.from(DP.setES(es).yas), [32, 46, -1]);
  var s = DT.newState(window.DT_DEFAULT_LISTS), M = PB.tablolar({ state: s, D: [], pool: [], hrows: [], yrows: [], es: es, today: BUGUN }, { adlar: true }), T = M.filter(function (t) { return t.ad === 'Eslesme'; })[0];
  sizmaz(JSON.stringify(M), 'Power BI');
  var sut = T.sutunlar.map(function (c) { return c.ad; }), al = function (r, ad) { return r[sut.indexOf(ad)]; };
  assert.deepStrictEqual(T.satirlar.map(function (r) { assert.strictEqual(r.length, sut.length); return [al(r, 'Bağışçı Yaşı'), al(r, 'Numune Alan Personel'), al(r, 'İkinci Numune Nedeni'), al(r, 'İkinci Numune Tarihi')]; }),
    [[32, 'AYŞE ÖRNEK', 'Test Tekrarı', BUGUN - 5], [46, '', '', null], [null, '', '', null]]);
});
test('formda değerler kaçışlı yazılır; Koordinasyon görünümünde kişi alanları yoktur', function () {
  var h = KB.formHtml(kayit(1, { kb: kisi({ adres: '"><script>x</script>', yDer: 'Komşusu', ilce: 'Eski İlçe' }) }), {});
  assert.ok(h.indexOf('<script>') < 0 && /&lt;script&gt;/.test(h)); assert.ok(/<option selected>Komşusu</.test(h) && /<option selected>Eski İlçe</.test(h), 'listede olmayan değer kaybolmaz');
  var k = KB.formHtml(kayit(1, { kb: kisi() }), { kapali: true }); assert.ok(!/<input|<select/.test(k)); sizmaz(k, 'kapalı form');
  assert.ok(KB.ozet(kisi(), BUGUN).every(function (r) { return r[1].indexOf(TC) < 0; }));
});
kuyruk.then(function () { console.log('Eşleşme kişi bilgileri (es-kisi.js) testleri: ' + n + ' / ' + n + ' geçti'); });
