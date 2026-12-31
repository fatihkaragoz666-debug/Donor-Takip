/* Koordinasyon Mihmandarlık · Donör Kartları ve Hasta Kartları (js/mih-kart.js) testleri. Çalıştırma: node tests/mih-kart.test.js
 * Yalnız uydurma veri. */
'use strict';
globalThis.window = globalThis;
var assert = require('assert'), path = require('path'), W = path.join(__dirname, '../app/src/main/assets/www/js');
['defaults', 'logic', 'tckn', 'xlsx-io', 'xlsx-tablo', 'gm', 'koor-tablo', 'koor-mih', 'mih-kart'].forEach(function (f) { require(path.join(W, f + '.js')); });
var DT = globalThis.DT, X = globalThis.XLSXIO, KT = globalThis.KT, KM = globalThis.KM, MKR = globalThis.MKR, G = DT.serial, BUGUN = G(2026, 12, 28), n = 0, T;
var H = ['SIRA NO', 'T00 BARKOD', 'BAĞIŞÇI ADI SOYADI', 'HASTA KODU', 'HASTA TÜRÜ', 'YURT İÇİ/DIŞI', 'YÖNTEM', 'TALEBİN GELDİĞİ TARİH', 'SÜRECİ TAKİP EDEN KHBM', 'TOPLAMA (AFEREZ) MERKEZİ', 'SK TARİHİ', 'SK GİDİLDİ Mİ?', 'SAĞLIK DEĞERLENDİRME SONUCU', 'ÜRÜN TOPLAMA TARİHİ', 'ÜRÜN TAŞIMA TARİHİ', 'TESLİM NAKİL MERKEZİ', 'NAKİL MERKEZİ İLİ', 'TOPLAMA DURUMU', 'TESLİM DURUMU', 'TESLİM TARİHİ'];
var b = globalThis.GM.BOLGE[2].ad + ' KHBM', sat = function (o) { return H.map(function (k) { return o[k] == null ? '' : o[k]; }); };
var bas = function (i, no, ad, hk, talep, o) { return sat(Object.assign({ 'SIRA NO': i, 'T00 BARKOD': no, 'BAĞIŞÇI ADI SOYADI': ad, 'HASTA KODU': hk, 'YURT İÇİ/DIŞI': 'YURT İÇİ', 'YÖNTEM': 'PERİFERİK', 'TALEBİN GELDİĞİ TARİH': talep, 'SÜRECİ TAKİP EDEN KHBM': b, 'TOPLAMA (AFEREZ) MERKEZİ': 'UYDURMA AFEREZ' }, o)); };
var TOP = { 'SK TARİHİ': G(2025, 3, 1), 'SK GİDİLDİ Mİ?': 'EVET', 'SAĞLIK DEĞERLENDİRME SONUCU': 'UYGUN', 'ÜRÜN TOPLAMA TARİHİ': G(2025, 4, 1), 'TOPLAMA DURUMU': 'TOPLANDI', 'TESLİM DURUMU': 'TESLİM EDİLDİ', 'TESLİM TARİHİ': G(2025, 4, 1), 'TESLİM NAKİL MERKEZİ': 'UYDURMA NAKİL A', 'NAKİL MERKEZİ İLİ': 'İL A' };
var R = [H,
  bas(1, 'T00900000001101', 'UYDURMA BİR', 'UH-001', G(2025, 2, 1), TOP),                               // aynı bağışçı, aynı hasta: iki süreç
  bas(2, 'T00900000001101', 'Uydurma Bir', 'uh 001', G(2026, 12, 1), { 'SK TARİHİ': BUGUN + 3 }),        // barkod aynı, hasta kodu başka yazılmış
  bas(3, 'T00900000002202', 'UYDURMA İKİ', 'UH001', G(2026, 6, 1), { 'SK TARİHİ': G(2026, 6, 10), 'SK GİDİLDİ Mİ?': 'EVET', 'SAĞLIK DEĞERLENDİRME SONUCU': 'AFEREZ MERKEZİ REDDİ' }),   // aynı hastanın ikinci bağışçısı
  bas(4, '', 'UYDURMA ÜÇ', 'UH002', G(2026, 7, 1), { 'ÜRÜN TOPLAMA TARİHİ': BUGUN + 9 }), bas(5, '', 'uydurma üç', 'UH003', G(2026, 8, 1)),                               // barkod yok: ad soyaddan
  bas(6, 'T00900000003303', 'UYDURMA İKİ', '', G(2026, 9, 1))];                                          // ad aynı, barkod başka: ayrı kişi; hasta kodu yok
function test(ad, f) { try { f(); n++; console.log('  ✓ ' + ad); } catch (e) { console.log('  ✗ ' + ad); console.error(e); process.exit(1); } }
var u = X.buildXlsx([{ name: 'URUN_TASIMA', cols: H.map(function () { return 12; }), rows: R }]);
X.openWorkbook(u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength)).then(function (wb) { return KT.oku(wb, 'mih', { dosya: 'x.xlsx' }); }).then(function (t) {
  T = t;
  test('bağışçı barkoddan (yoksa ad soyaddan), hasta hasta kodundan tekilleşir; yazım farkı ayırmaz', function () {
    assert.deepStrictEqual([MKR.say(T, BUGUN, 'donor'), MKR.say(T, BUGUN, 'hasta')], [4, 3]);
    var D = MKR.kartListe(T, BUGUN, 'donor', {}), H2 = MKR.kartListe(T, BUGUN, 'hasta', {}); assert.deepStrictEqual(D.L.map(function (o) { return [o.i, o.n]; }), [[1, 2], [5, 1], [4, 2], [2, 1]], 'son talep üstte');
    assert.deepStrictEqual(D.say, { hepsi: 4, surec: 3, cok: 2, bitti: 1, durdu: 1 }); assert.deepStrictEqual(H2.L.map(function (o) { return [o.key, o.n, o.bn]; }), [['uh001', 3, 2], ['uh003', 1, 1], ['uh002', 1, 1]]); assert.strictEqual(H2.say.cok, 1);
  });
  test('arama: ad, barkodun son haneleri, hasta kodu, nakil merkezi; tam numara en üstte; süzgeç', function () {
    var ara = function (tur, q, f) { return MKR.kartListe(T, BUGUN, tur, { ara: q, f: f }).L.map(function (o) { return o.i; }); };
    assert.deepStrictEqual([ara('donor', 'uydurma iki'), ara('donor', '002202'), ara('donor', 'uh-001'), ara('hasta', 'nakil a'), ara('donor', 'yok böyle'), ara('donor', '', 'durdu'), ara('donor', '', 'bitti')], [[5, 2], [2], [1, 2], [1], [], [2], [1]]);
  });
  test('Donör Kartı: bütün süreçler, hasta kodları, sayılar', function () {
    var d = MKR.donor(T, 0, BUGUN); assert.deepStrictEqual([d.L, d.i, d.no, d.hastalar.length, d.bolge], [[1, 0], 1, 'T00900000001101', 2, [globalThis.GM.BOLGE[2].ad]]); assert.deepStrictEqual([d.ozet.surec, d.ozet.bitti, d.ozet.durdu], [1, 1, 0]);
    assert.deepStrictEqual(MKR.donor(T, 3, BUGUN).L, [4, 3], 'barkodsuz: ad soyaddan'); assert.deepStrictEqual(MKR.donor(T, 5, BUGUN).L, [5], 'aynı adlı başka bağışçı karışmaz');
  });
  test('Hasta Kartı: bağışçıları, öbür hastaları, nakil merkezi; bilinmeyen kod boş', function () {
    var h = MKR.hasta(T, 'uh001', BUGUN); assert.deepStrictEqual([h.L, h.bagiscilar.map(function (x) { return [x.i, x.L.length]; }), h.nm, h.nmIl], [[1, 2, 0], [[1, 2], [2, 1]], ['UYDURMA NAKİL A'], ['İL A']]);
    var u3 = MKR.hasta(T, 'UH-002', BUGUN); assert.deepStrictEqual(u3.bagiscilar[0].diger, ['UH003']); assert.strictEqual(MKR.hasta(T, 'UH999', BUGUN), null); assert.strictEqual(MKR.hasta(T, '', BUGUN), null);
  });
  test('kayıt değişince kartlar yeniden hesaplanır', function () {
    var V = {}; V[KT.C(T, 'hasta')] = 'UH002'; KT.kaydet(T, 5, V); assert.strictEqual(MKR.hasta(T, 'uh002', BUGUN).L.length, 2); KT.geriAl(T, 5); assert.strictEqual(MKR.hasta(T, 'uh002', BUGUN).L.length, 1);
  });
  test('Bakanlık tablosundaki satırın iş emri: barkod ya da hasta kodundan en yeni süreç; durumu yazıyla', function () {
    assert.deepStrictEqual([MKR.bul(T, 'T00900000001101', '', BUGUN), MKR.bul(T, 'T 0090 0000 0022 02', '', BUGUN), MKR.bul(T, '', 'uh-002', BUGUN), MKR.bul(T, 'T00999999999999', 'yok', BUGUN)], [1, 2, 3, -1]);
    assert.ok(/^İş emri var · .* · toplama 06\.01\.2027$/.test(MKR.durumYazi(T, 3, BUGUN)) && /taşıma tarihi girilmemiş$/.test(MKR.durumYazi(T, 1, BUGUN)), MKR.durumYazi(T, 3, BUGUN)); assert.ok(KM.etiket(KM.durum(T, 3, BUGUN))[0]);
  });
  console.log(n + ' test geçti');
}).catch(function (e) { console.error(e); process.exit(1); });
