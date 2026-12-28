/* Haftalık ürün taşıma tablosu (js/tasima-plani.js) testleri. Çalıştırma: node tests/tasima-plani.test.js
 * Yalnız uydurma veri (tests/kurye-belge-ornek.js); İstanbul’un ilçe adları gerçek coğrafyadır. */
'use strict';
globalThis.window = globalThis;
var assert = require('assert'), path = require('path'), W = path.join(__dirname, '../app/src/main/assets/www/js');
['defaults', 'logic', 'tckn', 'il-ilce', 'xlsx-io', 'gm', 'koor-tablo', 'pdf-font', 'pdf-rapor', 'pdf-sifre', 'pdf-oku', 'kurye-belge', 'tasima-plani'].forEach(function (f) { require(path.join(W, f + '.js')); });
var DT = globalThis.DT, X = globalThis.XLSXIO, KBL = globalThis.KBL, KT = globalThis.KT, UTP = globalThis.UTP, P = globalThis.PDFOku;
var O = require('./kurye-belge-ornek.js')(DT, X, globalThis.GM.BOLGE[1].ad), kuyruk = Promise.resolve(), n = 0, K, T, H1, H2, BAS = DT.serial(2026, 12, 28);
function test(ad, f) { kuyruk = kuyruk.then(function () { return f(); }).then(function () { n++; console.log('  ✓ ' + ad); }, function (e) { console.log('  ✗ ' + ad); console.error(e); process.exit(1); }); }
var ab = function (u) { return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength); };
var hafta = function (bas) {
  var b = KBL.bag(K, KT, T, BAS), q = KBL.haftaIs(K, b, bas, bas + 6);
  var L = q.liste.map(function (i) { var a = b.l2a.get(i); return KBL.belge(K, i, { atama: a != null ? b.kayit(a) : null }); }).concat(q.kayit.map(function (i) { return KBL.belge(K, -1, { atama: b.kayit(i) }); })).filter(function (B) { return B.gun >= bas && B.gun <= bas + 6; });
  return Object.assign({ bas: bas }, UTP.satirlar(L));
};

test('il: İstanbul’da yaka merkezin ilçesinden, adından ya da güzergâhtan; bilinmezse İSTANBUL', function () {
  assert.deepStrictEqual([UTP.il('İstanbul', 'Ümraniye'), UTP.il('İSTANBUL', 'ŞİŞLİ'), UTP.il('istanbul', '', 'ÖRNEK BAŞAKŞEHİR HASTANESİ'), UTP.il('İSTANBUL', '', 'ÖRNEK PENDİK MERKEZİ'), UTP.il('İstanbul', '', 'ÖRNEK', 'İstanbul (Avrupa)'), UTP.il('İSTANBUL (ANADOLU)')], ['ANADOLU', 'AVRUPA', 'AVRUPA', 'ANADOLU', 'AVRUPA', 'ANADOLU']);
  assert.deepStrictEqual([UTP.il('İSTANBUL', '', 'ÖRNEK FATİH HASTANESİ'), UTP.il('İSTANBUL', 'Fatih'), UTP.il('kayseri', 'Merkez'), UTP.il('')], ['İSTANBUL', 'AVRUPA', 'KAYSERİ', ''], 'kişi adı olabilen “Fatih” yalnız ilçe sütunundan');
});
test('Şİ / ŞD: aynı il şehir içi; iki yaka arası şehir dışı; bilinmeyen boş', function () {
  assert.deepStrictEqual([['ADANA', 'ADANA'], ['ADANA', 'BURSA'], ['ANADOLU', 'AVRUPA'], ['ANADOLU', 'ANADOLU'], ['İSTANBUL', 'AVRUPA'], ['İSTANBUL', 'İSTANBUL'], ['İSTANBUL', 'BURSA'], ['', 'BURSA']].map(function (x) { return UTP.sisd(x[0], x[1]); }), ['Şİ', 'ŞD', 'ŞD', 'Şİ', '', '', 'ŞD', '']);
});
test('satırlar: planlamadan ve iş listesinden; gün, yurt dışı, Takip No sırası; iptal ve erteleme dışarıda', function () {
  return KBL.oku(ab(O.kitap), { dosya: 'x.xlsx' }).then(function (k) { K = k; return X.openWorkbook(ab(O.mih)); }).then(function (wb) { return KT.oku(wb, 'mih', { dosya: 'm.xlsx' }); }).then(function (t) {
    T = t; H1 = hafta(BAS); H2 = hafta(BAS + 7);
    assert.deepStrictEqual([H1.R.length, H1.disi, H2.R.length, H2.disi], [20, 2, 5, 0]);
    assert.deepStrictEqual(H2.R.map(function (r) { return [r.sira, r.hasta, r.tarih, r.yd]; }), [[1, 'XX10015P', '05.01.2027', false], [2, 'XX18999P', '06.01.2027', true], [3, 'XX18888P', '06.01.2027', false], [4, 'XX19999P', '07.01.2027', false], [5, 'XX16666P', '08.01.2027', false]]);
    var r = H2.R[3]; assert.deepStrictEqual([r.tm, r.tmIl, r.nmIl, r.sisd, r.personel, r.arac, r.durum], [O.V.MERKEZ[0][0], 'KUZEYKENT', 'BATIKENT', 'ŞD', 'Deneme Kurye İKİ', 'Karayolu 15:00–19:00', 'Personel atandı']);
    assert.deepStrictEqual([H2.R[4].durum, H2.R[4].kuryesiz, H2.R[1].durum, H2.R[1].kuryesiz, H2.R[2].arac], ['Personel atanmadı', true, 'Yurt dışı', false, 'Havayolu']);
    var iki = H1.R.filter(function (x) { return x.hasta === 'XX10019P'; })[0], teslim = H1.R.filter(function (x) { return x.hasta === 'XX10023P'; })[0], ic = H1.R.filter(function (x) { return x.hasta === 'XX10005P'; })[0];
    assert.deepStrictEqual([iki.personel, teslim.durum, ic.sisd, ic.arac], ['Deneme Kurye BİR / Deneme Kurye İKİ', 'Teslim edildi', 'Şİ', 'Karayolu'], 'devir teslimde iki kurye sırasıyla');
    H1.R.forEach(function (x, i) { assert.ok(!i || H1.R[i - 1].gun <= x.gun); });
  });
});
test('sayım: gün × toplama ili × ŞD/Şİ, bağımsız sayımla aynı; yurt dışı ayrı', function () {
  [H1, H2].forEach(function (H) {
    var Z = UTP.ozet(H.R); Z.gun.forEach(function (g) { g.v.forEach(function (v, i) { assert.strictEqual(v, H.R.filter(function (r) { return !r.yd && r.gun === g.gun && r.tmIl === Z.kol[i].il && r.sisd === Z.kol[i].t; }).length); }); });
    assert.strictEqual(Z.genel, H.R.filter(function (r) { return !r.yd; }).length); assert.strictEqual(Z.genel, Z.top.reduce(function (a, b) { return a + b; }, 0)); assert.strictEqual(Z.yd, H.R.length - Z.genel);
  });
  assert.strictEqual(UTP.sayYazi(UTP.say(H2.R)), '5 taşıma · 4 yurt içi (3 ŞD, 1 Şİ) · 1 yurt dışı');
  assert.deepStrictEqual([UTP.aralik(BAS, BAS + 6), UTP.aralik(BAS + 7, BAS + 13), UTP.aralik(DT.serial(2027, 1, 25), DT.serial(2027, 1, 31) + 1)], ['28 Aralık 2026 – 3 Ocak 2027', '4 – 10 Ocak 2027', '25 Ocak – 1 Şubat 2027']);
});
test('PDF: yatay A4, boş sayfa yok, bütün satırlar ve sayım okunur; çok haftada her hafta yeni sayfada; uzun hafta taşınca başlık yinelenir', function () {
  var m = UTP.pdfModel([H1, H2], { zaman: 'x' }), oku = function (m2) { return globalThis.PDFR.build(m2).then(function (b) { return P.oku(ab(b)); }).then(function (R) { return R.sayfa.map(function (s) { assert.deepStrictEqual([Math.round(s.w), Math.round(s.h)], [842, 595]); s.parca.forEach(function (q) { assert.ok(q.x0 >= 20 && q.x1 < 822, q.t); }); return s.parca.map(function (q) { return q.t; }).join(' | '); }); }); };
  assert.deepStrictEqual([m.dosya, m.period, m.ozet], ['Urun_Tasima_Plani_28-12-2026_10-01-2027', '28 Aralık 2026 – 10 Ocak 2027', '2 hafta · 25 taşıma']);
  return oku(m).then(function (Y) {
    var hepsi = Y.join('\n'); Y.forEach(function (y, i) { assert.ok(/HAFTALIK ÜRÜN TAŞIMA PLANI/.test(y) && y.length > 150, (i + 1) + '. sayfa boş'); });
    H1.R.concat(H2.R).forEach(function (r) { assert.ok(hepsi.indexOf(r.hasta) >= 0 && hepsi.indexOf(r.barkod) >= 0, r.hasta); }); assert.strictEqual(hepsi.split('Genel toplam').length - 1, 2); assert.ok(/ertelenmiş 2 iş emri tabloya alınmadı/.test(hepsi));
    var uzun = { bas: BAS, disi: 0, R: [] }; for (var i = 0; i < 60; i++) uzun.R.push(Object.assign({}, H1.R[i % 20], { sira: i + 1, gun: BAS + Math.floor(i / 10) }));
    return oku(UTP.pdfModel([uzun]));
  }).then(function (Y) { assert.ok(Y.length >= 4); Y.slice(1, 3).forEach(function (y) { assert.ok(/\(devam\)/.test(y) && /HASTA KODU/.test(y)); }); return oku(UTP.pdfModel([{ bas: BAS + 70, R: [], disi: 0 }])); }).then(function (Y) { assert.ok(Y.length === 1 && /planlanmadı/.test(Y[0])); });
});
test('Excel: aynı satırlar ve sayım; uygulamanın okuyucusuyla geri okunur', function () {
  return X.openWorkbook(ab(X.buildXlsx(UTP.xlsx([H2])))).then(function (wb) {
    assert.deepStrictEqual(wb.sheetNames, ['Taşıma', 'Sayım']);
    return wb.sheet('Taşıma');
  }).then(function (s) { var R = s.rows || s; assert.ok(JSON.stringify(R).indexOf('XX18888P') > 0 && JSON.stringify(R).indexOf('BARKOD NUMARASI') > 0); });
});
kuyruk.then(function () { console.log(n + ' test geçti'); });
