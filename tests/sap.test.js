/* SAP’den aktarma (js/sap.js) testleri. Çalıştırma: node tests/sap.test.js · Yalnız uydurma veri (tests/sap-ornek.js) */
'use strict';
globalThis.window = globalThis;
var assert = require('assert'), path = require('path'), W = path.join(__dirname, '../app/src/main/assets/www/js');
['defaults', 'logic', 'xlsx-io', 'xlsx-tablo', 'gm', 'koor-tablo', 'sap'].forEach(function (f) { require(path.join(W, f + '.js')); }); require('./sap-ornek.js');
var DT = globalThis.DT, X = globalThis.XLSXIO, GM = globalThis.GM, KT = globalThis.KT, SAP = globalThis.SAP, O = globalThis.SAPOrnek(DT, X), b = O.b, kuyruk = Promise.resolve(), n = 0;
function test(ad, f) { kuyruk = kuyruk.then(function () { return f(); }).then(function () { n++; console.log('  ✓ ' + ad); }, function (e) { console.log('  ✗ ' + ad); console.error(e); process.exit(1); }); }
var ab = function (u) { return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength); }, ac = function (buf) { return X.openWorkbook(buf); }, yuvar = function (v) { return Math.round(v * 100) / 100; };
var kur = async function () { var D = await SAP.oku(await ac(O.sap), { dosya: 'sap.xlsx' }), T = await KT.oku(await ac(O.kok), 'mali', { dosya: 'kok.xlsx' }), E = SAP.esle(D, T), M = SAP.ogren(D, E, {}); return { D: D, T: T, E: E, M: M, L: E.yeni.map(function (j) { return SAP.oner(D, E, M, j); }) }; };
var kitap = function (rows, ad) { return ab(X.buildXlsx([{ name: ad || 'Data', cols: rows[0].map(function () { return 12; }), rows: rows }])); };
var satirlar = async function (buf, ad) { var L = []; await (await ac(buf)).eachRow(ad, {}, function (r, c) { L[r] = c; }); return L; };

test('liste okunur; ara toplamlar satır sayılmaz, satırların toplamı ara toplamlarla ve genel toplamla tutar', async function () {
  var K = await kur(), D = K.D; assert.deepStrictEqual([D.R.length, D.denet.toplam, D.denet.genel, D.denet.grup, D.denet.tamam], [b.sap, b.sapTutar, b.sapTutar, 4, true]);
});
test('toplamı tutmayan liste bildirilir; SAP listesi olmayan dosya açık bir iletiyle geri çevrilir', async function () {
  var B = ['Belge tarihi', 'Ana hesap', 'Tutar', 'Masraf yeri', 'Kâr merkezi: Uzun metin', 'Metin'], G = DT.serial(2026, 5, 1);
  var D = await SAP.oku(await ac(kitap([['GİDER LİSTESİ', '', '', '', '', ''], B, [G, '7709110', 100.1, '9100010', 'EGE BKM', 'a'], [G, '7709110', 50, '9100010', 'EGE BKM', 'b'], ['', '', 151, '', 'EGE BKM', ''], ['', '', 150.1, '', '', '']])), {});
  assert.deepStrictEqual([D.R.length, D.denet.tamam, D.denet.grupFark], [2, false, [{ ad: 'EGE BKM', dosya: 151, satir: 150.1 }]]);
  await assert.rejects(async function () { return SAP.oku(await ac(O.kok), {}); }, /SAP gider listesi bulunamadı.*Masraf yeri/);
});
test('eşleme: işlenmiş satırlar bulunur; yeni, ters ve bölünmüş kayıtlar ile fonksiyonu farklı satır ayrılır; toplam tutar', async function () {
  var K = await kur(), E = K.E; assert.deepStrictEqual([E.eslenen, E.yeni.length, E.atlanan.length, E.ters.length, E.bol.length, E.yalniz.length], [240, b.yeni, 0, 1, 1, 0]);
  assert.deepStrictEqual(E.fark.map(function (f) { return [f.ne, f.t]; }), [['fonk', 41]]); assert.strictEqual(yuvar(E.tutar.sap - E.tutar.tablo), E.tutar.yeni); assert.strictEqual(E.tutar.yeni, b.yeniTutar); assert.ok(E.kesim <= b.kesim);
});
test('tabloda silinen satır “atlanan”, SAP’de olmayan satır “yalnız tabloda” görünür', async function () {
  var K = await kur(), T = K.T, V = {}; V[KT.C(T, 'tutar')] = KT.alan(T, 10, 'tutar') + 1; KT.kaydet(T, 10, V); var E = SAP.esle(K.D, T);
  assert.deepStrictEqual([E.atlanan.length, E.yalniz.length, E.L[E.yalniz[0]].i], [1, 1, 10]);
});
test('öneriler: tür, fonksiyon, kişi, bağışçı adı, gün ve refakatçi; bilinmeyen kontrol listesine düşer', async function () {
  var K = await kur(), bul = function (re) { return K.L.filter(function (o) { return re.test(K.D.R[o.s].m); })[0]; }, al = function (o) { return [o.not, o.fonk, o.kisi, o.isim, o.gun, o.ref]; };
  assert.strictEqual(K.L.filter(function (o) { return !o.neden.length; }).length, b.hazir);
  assert.deepStrictEqual(al(bul(/ve refakatçi 2 gece/)), ['212--bağışçı konaklama', 'MİHMANDARLIK', 'BAĞIŞÇI', 'ceyda denemecioğlu', 2, 'VAR']); assert.deepStrictEqual(al(bul(/kurye uçak/)), ['485--personel uçak', 'ÜRÜN TAŞIMA', 'PERSONEL', 'personel', null, '']);
  var y = bul(/NEVZAT/); assert.deepStrictEqual([y.isim, y.yeniAd, y.not], ['nevzat yenikişi', true, '485--bağışçı uçak']); assert.deepStrictEqual(bul(/bağışçı konaklama$/).neden, ['Konaklama günü yazmıyor', 'Refakatçi bilgisi yazmıyor']); assert.ok(/daha önce işlenmemiş/.test(bul(/ilk kez/).neden[0]));
  assert.strictEqual(K.L.filter(function (o) { return o.b === 9 || /G[ÜU]NEY/.test(o.bolge); })[0].bolge, 'GÜNEY BATI BKM', 'bölge adı tablodaki yazılışıyla');
});
test('elle düzeltme: tamamlanınca hazır olur; bağışçı adı boşsa eklenmez; anahtarlar listede tekildir', async function () {
  var K = await kur(), o = K.L.filter(function (x) { return x.neden.length === 2; })[0], an = SAP.anahtar(K.D); assert.strictEqual(new Set(an).size, an.length);
  assert.deepStrictEqual(SAP.duzelt(Object.assign({}, o), { gun: 3, ref: 'YOK', f: 1, tamam: true }, K.M).neden, []); assert.deepStrictEqual(SAP.duzelt(Object.assign({}, o), { isim: '', tamam: true }, K.M).neden, ['Bağışçı adı boş']);
});
test('tabloya ekleme: tutar kuruşu kuruşuna tutar, aynı liste ikinci kez yüklenince yeni kayıt çıkmaz; geri alınabilir', async function () {
  var K = await kur(), s = SAP.ekle(K.T, K.D, K.L), E = SAP.esle(K.D, K.T); assert.deepStrictEqual([s.n, s.tutar, K.T.n], [b.yeni, b.yeniTutar, b.tablo + b.yeni]); assert.deepStrictEqual([E.yeni.length, E.atlanan.length, E.tutar.tablo], [0, 0, b.sapTutar]);
  assert.strictEqual(SAP.geriAl(K.T, s), true); assert.strictEqual(K.T.n, b.tablo); assert.strictEqual(SAP.esle(K.D, K.T).yeni.length, b.yeni); assert.strictEqual(SAP.geriAl(K.T, s), false);
});
test('Power BI dosyası: aynı sayfa ve sütunlar, sıra no değeri yazılı, GİDER ve DURUM güncel; ikinci kez eklenmez', async function () {
  var K = await kur(); SAP.ekle(K.T, K.D, K.L); var E = SAP.esle(K.D, K.T), wb = await ac(O.kok), Tk = await KT.oku(wb, 'mali', {}), H = SAP.kokHazirla(K.D, E, Tk);
  assert.deepStrictEqual([H.n, H.tutar, H.once, H.sonra, H.eksik], [b.yeni, b.yeniTutar, b.tabloTutar, b.sapTutar, 0]);
  var R = await globalThis.XLSXTablo.tabloYaz(O.kok, KT.yazim(Tk)), g = await SAP.kokGelir(wb, H.once, H.sonra), son = ab((await globalThis.XLSXTablo.tabloYaz(R.bytes, g)).bytes);
  var A = await satirlar(O.kok, 'Gider.kök'), Y = await satirlar(son, 'Gider.kök'); assert.deepStrictEqual((await ac(son)).sheetNames, wb.sheetNames); assert.deepStrictEqual(Y.slice(0, A.length), A, 'eski satırlar aynı'); assert.strictEqual(Y.length - A.length, b.yeni);
  for (var i = A.length; i < Y.length; i++) assert.strictEqual(Y[i][1], i - 1, 'sıra no ' + i);
  var gg = (await satirlar(son, 'gelir.gider.kök'))[2]; assert.deepStrictEqual([gg[2], gg[3], gg[4], gg[5]], [30000000, 20000000, b.sapTutar, yuvar(20000000 - b.sapTutar)]);
  assert.strictEqual(SAP.kokHazirla(K.D, E, await KT.oku(await ac(son), 'mali', {})).n, 0);
});
test('Power BI dosyası uygulamanın kendi tablosuysa “Excel’e yaz” GİDER’i de günceller; elle değişmiş GİDER’e dokunulmaz', async function () {
  var K = await kur(); assert.strictEqual(SAP.kokMu(K.T), true); SAP.ekle(K.T, K.D, K.L); var R = await SAP.kokTamam(O.kok, K.T, await globalThis.XLSXTablo.tabloYaz(O.kok, KT.yazim(K.T)));
  assert.strictEqual((await satirlar(ab(R.bytes), 'gelir.gider.kök'))[2][4], b.sapTutar); assert.strictEqual(await SAP.kokGelir(await ac(O.kok), b.tabloTutar + 5, b.sapTutar), null);
});
test('Türkiye istatistiği aynı dosyayı tanır: gider, bütçe, gelir ve tahsilat', async function () {
  var wb = await ac(O.kok); assert.strictEqual(GM.tani(wb.sheetNames), 'mali'); var g = await GM.maliOku(wb, {}); assert.strictEqual(g.n, b.tablo); assert.deepStrictEqual([g.butce.butce, g.butce.gelir, g.butce.gider, g.butce.dilim.length], [30000000, 20000000, b.tabloTutar, 1]);
});
test('yeni yılın ilk listesi: tabloyla hiç eşleşmese de saklanan öğrenmeyle öneri yapılır; saklanan yoksa hepsi kontrole düşer', async function () {
  var K = await kur(), P = structuredClone(SAP.model(K.M, K.E)), D = await SAP.oku(await ac(O.sap), {}), G = DT.serial(2027, 1, 4), j2 = K.E.yeni; D.R = j2.map(function (j, q) { return Object.assign({}, D.R[j], { bt: G + q, gt: G + q + 1, u: D.R[j].u + 1 }); }); D.bas = G; D.bit = G + D.R.length; D.denet = SAP.saglama(D);
  var dene = function (o) { var E = SAP.esle(D, K.T, { kf: o && o.KF }), M = SAP.ogren(D, E, { onceki: o }); return { E: E, L: E.yeni.map(function (j) { return SAP.oner(D, E, M, j); }) }; }, y = dene(P), z = dene(null);
  assert.deepStrictEqual([y.E.eslenen, y.L.length, y.L.filter(function (o) { return !o.neden.length; }).length, z.L.filter(function (o) { return !o.neden.length; }).length], [0, b.yeni, b.hazir, 0]);
  y.L.forEach(function (o, q) { ['not', 'fonk', 'kisi', 'isim', 'gun', 'ref', 'bolge'].forEach(function (a) { assert.strictEqual(o[a], K.L[q][a], a); }); });
});
test('muhasebe denetimi: yinelenen satır, kılavuzda olmayan hesap ve masraf yeri; kılavuzsuz da çalışır', async function () {
  var K = await kur(), KL = await SAP.kilavuzOku(await ac(O.kilavuz), { dosya: 'k.xlsx' }), G = function (D, k) { return SAP.denetle(D, SAP.esle(D, K.T), k).map(function (g) { return [g.k, g.L.length]; }); };
  assert.deepStrictEqual([KL.n, KL.my['9100020'], KL.my['9100030']], [3, 1, 2]); assert.deepStrictEqual(G(K.D, KL), [['hs', 1], ['mk', 1]]); assert.deepStrictEqual(G(K.D, null), []);
  K.D.R.push(Object.assign({}, K.D.R[5])); K.D.R[7].fk = '9199999'; assert.deepStrictEqual(G(K.D, KL), [['cift', 1], ['hs', 1], ['my', 1], ['mk', 1]]); assert.strictEqual(await SAP.kilavuzOku(await ac(O.kok), {}), null);
});
kuyruk.then(function () { console.log(n + ' test geçti'); });
