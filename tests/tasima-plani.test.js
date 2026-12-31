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
test('program: toplama ili × gün; her taşıma bir kez, kendi hücresinde; hafta içi günler boş olsa da durur', function () {
  [H1, H2].forEach(function (H) {
    var Z = UTP.izgara(H.R, H.bas), say = 0; assert.deepStrictEqual(Z.gun.slice(0, 5), [0, 1, 2, 3, 4].map(function (i) { return H.bas + i; }));
    Z.il.forEach(function (q) { var t = 0; Object.keys(q.g).forEach(function (g) { q.g[g].forEach(function (r) { assert.deepStrictEqual([r.tmIl || 'İL YAZILMAMIŞ', r.gun], [q.il, +g]); assert.ok(Z.gun.indexOf(+g) >= 0); t++; }); }); assert.strictEqual(t, q.n); say += t; }); assert.deepStrictEqual([say, Z.genel], [H.R.length, H.R.length]);
    Z.gun.forEach(function (g, i) { var L = H.R.filter(function (r) { return r.gun === g; }); assert.deepStrictEqual(Z.top[i], { n: L.length, sd: L.filter(function (r) { return r.sisd === 'ŞD'; }).length, si: L.filter(function (r) { return r.sisd === 'Şİ'; }).length, yd: L.filter(function (r) { return r.yd; }).length }); });
  });
  assert.deepStrictEqual([UTP.gunYazi(BAS), UTP.topYazi({ sd: 2, si: 1, yd: 0 }), UTP.kuryeYazi({ personel: '', yd: false }), UTP.kuryeYazi({ personel: '', yd: true })], ['28 Aralık Pazartesi', '2 ŞD · 1 Şİ', 'Personel atanmadı', 'Yurt dışı kuryesi']);
});
test('elle yazılan kurye adı: tabloya geçer, kaldırılınca planlama döner; sonradan yapılan atama elle yazılanın yerine geçer', function () {
  var E = UTP.elleBos(), al = function (bas, E2, degis) { var b = KBL.bag(K, KT, T, BAS), q = KBL.haftaIs(K, b, bas, bas + 6), L = q.liste.map(function (i) { var a = b.l2a.get(i); return KBL.belge(K, i, { atama: a != null ? b.kayit(a) : null }); }).concat(q.kayit.map(function (i) { return KBL.belge(K, -1, { atama: b.kayit(i) }); })).filter(function (B) { return B.gun >= bas && B.gun <= bas + 6; }); if (degis) degis(L); return UTP.satirlar(L, { elle: E2 }).R; };
  var bos_ = al(BAS + 7, E).filter(function (r) { return r.hasta === 'XX16666P'; })[0]; assert.deepStrictEqual([bos_.personel, bos_.kuryesiz, bos_.plan], ['', true, '']);
  assert.strictEqual(UTP.elleKoy(E, bos_, { kurye: '  Elle   Yazılan ', nm: bos_.nm }, 5), true); var r = al(BAS + 7, E).filter(function (x) { return x.hasta === 'XX16666P'; })[0]; assert.deepStrictEqual([r.personel, r.elle, r.kuryesiz, r.durum, !!r.nmElle], ['Elle Yazılan', true, false, 'Personel atandı', false]); assert.strictEqual(UTP.say(al(BAS + 7, E)).kuryesiz, UTP.say(al(BAS + 7, null)).kuryesiz - 1);
  // planlamada adı olan taşımada elle yazılan geçerli; atama değişince atama geçerli, eski ad bilinir
  var a = al(BAS + 7, E).filter(function (x) { return x.hasta === 'XX18888P'; })[0]; assert.strictEqual(a.personel, 'Deneme Kurye BİR'); UTP.elleKoy(E, a, { kurye: 'Başka Kişi', nm: 'Elle Yazılan Merkez' }, 6); a = al(BAS + 7, E).filter(function (x) { return x.hasta === 'XX18888P'; })[0]; assert.deepStrictEqual([a.personel, a.plan, a.nm, a.nmElle], ['Başka Kişi', 'Deneme Kurye BİR', 'Elle Yazılan Merkez', true]);
  var d = Object.assign({}, E, { L: E.L.map(function (x) { return x.kurye === 'Başka Kişi' ? Object.assign({}, x, { plan: 'Önceki Kişi' }) : x; }) }), e = al(BAS + 7, d).filter(function (x) { return x.hasta === 'XX18888P'; })[0]; assert.deepStrictEqual([e.personel, !!e.elle, e.elleEski], ['Deneme Kurye BİR', false, 'Başka Kişi']);
  // planlamadaki adın aynısı ya da boş yazılırsa elle yazılan kalkar
  assert.strictEqual(UTP.elleKoy(E, a, { kurye: 'deneme kurye bir', nm: a.nmPlan }, 7), false); assert.strictEqual(UTP.elleKoy(E, r, { kurye: '', nm: '' }, 8), false); assert.strictEqual(E.L.length, 0);
  // iş emrinin anahtarı değişse de (Takip No verildi) aynı bağışçı ve gün bulunur; başka günün adı bulunmaz
  UTP.elleKoy(E, bos_, { kurye: 'Elle Yazılan', nm: '' }, 9); assert.ok(UTP.elleBul(E, Object.assign({}, bos_, { anahtar: 'UT-27-0999' })) && !UTP.elleBul(E, Object.assign({}, bos_, { anahtar: 'UT-27-0999', gun: bos_.gun + 1 })));
});
test('PDF: yatay A4, boş sayfa yok, bütün satırlar ve program okunur; çok haftada her hafta yeni sayfada; uzun hafta taşınca başlık yinelenir', function () {
  var m = UTP.pdfModel([H1, H2], { zaman: 'x' }), oku = function (m2) { return globalThis.PDFR.build(m2).then(function (b) { return P.oku(ab(b)); }).then(function (R) { return R.sayfa.map(function (s) { assert.deepStrictEqual([Math.round(s.w), Math.round(s.h)], [842, 595]); s.parca.forEach(function (q) { assert.ok(q.x0 >= 20 && q.x1 < 822, q.t); }); return s.parca.map(function (q) { return q.t; }).join(' | '); }); }); };
  assert.deepStrictEqual([m.dosya, m.period, m.ozet], ['Urun_Tasima_Plani_28-12-2026_10-01-2027', '28 Aralık 2026 – 10 Ocak 2027', '2 hafta · 25 taşıma']);
  return oku(m).then(function (Y) {
    var hepsi = Y.join('\n'); Y.forEach(function (y, i) { assert.ok(/HAFTALIK ÜRÜN TAŞIMA PLANI/.test(y) && y.length > 150, (i + 1) + '. sayfa boş'); });
    H1.R.concat(H2.R).forEach(function (r) { assert.ok(hepsi.indexOf(r.hasta) >= 0 && hepsi.indexOf(r.barkod) >= 0, r.hasta); }); assert.ok(!/Genel toplam|taşıma sayısı/.test(hepsi)); assert.strictEqual(hepsi.split('TOPLAMA İLİ').length - 1 >= 2, true); H1.R.concat(H2.R).forEach(function (r) { assert.ok(hepsi.split(r.hasta).length - 1 >= 2, r.hasta + ' programda da olmalı'); }); assert.ok(/ertelenmiş 2 iş emri tabloya alınmadı/.test(hepsi));
    var uzun = { bas: BAS, disi: 0, R: [] }; for (var i = 0; i < 60; i++) uzun.R.push(Object.assign({}, H1.R[i % 20], { sira: i + 1, gun: BAS + Math.floor(i / 10) }));
    return oku(UTP.pdfModel([uzun]));
  }).then(function (Y) { assert.ok(Y.length >= 4); Y.slice(1, 3).forEach(function (y) { assert.ok(/\(devam\)/.test(y) && /HASTA KODU|TOPLAMA İLİ/.test(y)); }); var s60 = Y.join('\n'); assert.ok(H1.R.every(function (r) { return s60.split(r.hasta).length - 1 === 6; }), 'uzun programda satır kaybolmaz'); return oku(UTP.pdfModel([{ bas: BAS + 70, R: [], disi: 0 }])); }).then(function (Y) { assert.ok(Y.length === 1 && /planlanmadı/.test(Y[0])); });
});
test('Excel: aynı satırlar ve gün programı; uygulamanın okuyucusuyla geri okunur', function () {
  return X.openWorkbook(ab(X.buildXlsx(UTP.xlsx([H2])))).then(function (wb) {
    assert.deepStrictEqual(wb.sheetNames, ['Taşıma', 'Program']);
    return wb.sheet('Taşıma');
  }).then(function (s) { var R = s.rows || s; assert.ok(JSON.stringify(R).indexOf('XX18888P') > 0 && JSON.stringify(R).indexOf('BARKOD NUMARASI') > 0); return X.openWorkbook(ab(X.buildXlsx(UTP.xlsx([H2])))).then(function (wb) { return wb.sheet('Program'); }); }).then(function (s) { var y = JSON.stringify(s.rows || s); H2.R.forEach(function (r) { assert.ok(y.indexOf(r.hasta) > 0 && y.indexOf(UTP.kuryeYazi(r)) > 0, r.hasta); }); });
});
kuyruk.then(function () { console.log(n + ' test geçti'); });
