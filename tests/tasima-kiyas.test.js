/* Bakanlık taşıma tablosu karşılaştırması (js/tasima-kiyas.js) testleri. Çalıştırma: node tests/tasima-kiyas.test.js
 * Yalnız uydurma veri; il ve ilçe adları gerçek coğrafyadır. */
'use strict';
globalThis.window = globalThis;
var assert = require('assert'), path = require('path'), W = path.join(__dirname, '../app/src/main/assets/www/js');
['defaults', 'logic', 'tckn', 'il-ilce', 'xlsx-io', 'gm', 'koor-tablo', 'pdf-font', 'pdf-rapor', 'rapor', 'pdf-sifre', 'pdf-oku', 'kurye-belge', 'tasima-plani', 'tasima-kiyas'].forEach(function (f) { require(path.join(W, f + '.js')); });
var DT = globalThis.DT, X = globalThis.XLSXIO, UTP = globalThis.UTP, UTK = globalThis.UTK, G = DT.serial, BAS = G(2026, 12, 28), kuyruk = Promise.resolve(), n = 0;
function test(ad, f) { kuyruk = kuyruk.then(function () { return f(); }).then(function () { n++; console.log('  ✓ ' + ad); }, function (e) { console.log('  ✗ ' + ad); console.error(e); process.exit(1); }); }
var ab = function (u) { return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength); };
// bizim tablo: 12 uydurma taşıma
var TM = [['ÖRNEK KUZEYKENT TOPLAMA (AFEREZ) MERKEZİ', 'ANKARA'], ['ÖRNEK ÜMRANİYE TOPLAMA (AFEREZ) MERKEZİ', 'ANADOLU'], ['ÖRNEK DAĞKENT TOPLAMA (AFEREZ) MERKEZİ', 'ERZURUM']], NM = [['ÖRNEK BATIKENT ÜNİVERSİTESİ HASTANESİ ERİŞKİN HKHNM', 'İZMİR'], ['ÖZEL GÜNEYKENT HASTANESİ PEDİATRİK HKHNM', 'AVRUPA'], ['DENİZKENT ŞEHİR HASTANESİ ERİŞKİN HKHNM', 'ANTALYA']];
var biz = function () { var R = []; for (var i = 0; i < 12; i++) { var t = TM[i % 3], m = NM[(i * 2) % 3], g = BAS + i % 5; R.push({ sira: i + 1, gun: g, tarih: DT.fmt(g), hasta: 'XX' + (30000 + i * 11) + 'P', barkod: 'T00900000' + (200000 + i * 131), yontem: i % 4 === 1 ? 'Kemik İliği' : 'Periferik Kök Hücre', tm: t[0], tmIl: t[1], nm: m[0], nmIl: m[1], sisd: UTP.sisd(t[1], m[1]), yd: false, personel: 'Deneme Kişi ' + i, arac: i % 2 ? 'Karayolu' : 'Türk Hava Yolları TK2170', durum: 'Personel atandı', anahtar: '~' + i, kayit: i }); } return R; };
var bakan = function (O) { return O.map(function (r, i) { return { satir: i + 2, gun: r.gun, gunYazi: '', hasta: r.hasta, barkod: r.barkod, yontem: r.yontem, tm: r.tm, tmIl: r.tmIl, nm: r.nm, nmIl: r.nmIl, sisd: r.sisd, personel: '', arac: '', durum: '' }; }); };
var say = function (Z) { return UTK.GRUP.map(function (g) { return Z[g[0]].length; }); };   // [eksik, yanlış, fazla, yazım, aynı]
var alanlar = function (Z) { return Z.fark.concat(Z.yazim).map(function (z) { return z.f.map(function (f) { return f.alan; }).join('+'); }).sort(); };
var BASLIK = ['', 'HASTA KODU', 'BARKOD NUMARASI', 'YÖNTEM', 'Toplama Merkezi', 'tm il', 'Nakil Merkezi', 'nm il', 'TARİH', 'Şİ/ŞD', 'Personel', 'Ulaşım Aracı', 'durum'];
var kitap = function (B, o) { o = o || {}; return X.buildXlsx([{ name: 'Açıklama', cols: [20], rows: [['Bu sayfada tablo yok'], ['TARİH', '28.12.2026']] }, { name: 'Sayfa1', cols: BASLIK.map(function () { return 12; }), rows: [['UYDURMA HAFTALIK TAŞIMA'], [], o.baslik || BASLIK].concat(B.map(function (b, i) { return [i + 1, b.hasta, b.barkod, b.yontem, b.tm, b.tmIl, b.nm, b.nmIl, o.yazi ? o.yazi(b.gun) : { v: b.gun, s: 1 }, b.sisd, b.personel, b.arac, b.durum]; }), [[40, '', '', '', '', '', '', '', '', '', '', '', '']]) }]); };

test('aynı tablo: hiçbir fark yok; kesilmiş merkez adı, İSTANBUL yazan il ve küçük harf yanlış sayılmaz', function () {
  var O = biz(), B = bakan(O); assert.deepStrictEqual(say(UTK.kiyasla(B, O, {})), [0, 0, 0, 0, 12]);
  B.forEach(function (b) { b.tm = b.tm.slice(0, 34); b.nm = b.nm.toLocaleLowerCase('tr-TR'); if (b.tmIl === 'ANADOLU') b.tmIl = 'İSTANBUL'; if (b.nmIl === 'AVRUPA') b.nmIl = 'İstanbul (Avrupa)'; b.sisd = b.sisd === 'ŞD' ? 'Şehir dışı' : 'ŞEHİR İÇİ'; b.yontem = b.yontem.toUpperCase(); }); assert.deepStrictEqual(say(UTK.kiyasla(B, O, {})), [0, 0, 0, 0, 12]);
});
test('her alan tek tek bozulunca yalnız o alan yanlış çıkar', function () {
  var boz = { tarih: function (b) { b.gun += 2; }, barkod: function (b) { b.barkod = b.barkod.slice(0, -1) + (b.barkod.slice(-1) === '7' ? '3' : '7'); }, hasta: function (b) { b.hasta = 'XX99999P'; }, yontem: function (b) { b.yontem = /Kemik/.test(b.yontem) ? 'Periferik Kök Hücre' : 'DLİ'; }, tm: function (b) { b.tm = 'BAMBAŞKA GÖLKENT TOPLAMA MERKEZİ'; }, nm: function (b) { b.nm = 'BAMBAŞKA GÖLKENT HASTANESİ'; }, tmIl: function (b) { b.tmIl = 'MARDİN'; }, nmIl: function (b) { b.nmIl = 'MARDİN'; }, sisd: function (b) { b.sisd = b.sisd === 'ŞD' ? 'Şİ' : 'ŞD'; }, personel: function (b) { b.personel = 'Başka Biri'; }, arac: function (b) { b.arac = 'DEMİRYOLU'; } };
  Object.keys(boz).forEach(function (k) { for (var i = 0; i < 12; i++) { var O = biz(), B = bakan(O); boz[k](B[i]); var Z = UTK.kiyasla(B, O, {}); assert.deepStrictEqual([say(Z), alanlar(Z), Z.fark[0].b.satir], [[0, 1, 0, 0, 11], [k], i + 2], k + ' ' + i); assert.ok(Z.fark[0].f[0].ad === UTK.ALAN[k] && Z.fark[0].f[0].biz !== Z.fark[0].f[0].bak); } });
});
test('eksik ve fazla: Bakanlıkta olup bizde olmayan; bizde olup Bakanlıkta olmayan yalnız tablonun haftalarında aranır', function () {
  var O = biz(), B = bakan(O); B.splice(3, 1); O.splice(7, 1); O.push(Object.assign({}, O[0], { hasta: 'XX70001P', barkod: 'T00900000700001', gun: BAS + 6 }), Object.assign({}, O[0], { hasta: 'XX70002P', barkod: 'T00900000700002', gun: BAS + 7 }), Object.assign({}, O[0], { hasta: 'XX70003P', barkod: 'T00900000700003', gun: BAS + 1, iptal: 'iptal' }));
  var Z = UTK.kiyasla(B, O, {}); assert.deepStrictEqual(say(Z), [1, 0, 2, 0, 10]); assert.strictEqual(Z.eksik[0].hasta, 'XX30077P'); assert.deepStrictEqual(Z.fazla.map(function (o) { return o.hasta; }), ['XX30033P', 'XX70001P'], 'sonraki hafta ve iptal edilen yazılmaz'); assert.deepStrictEqual([Z.bas, Z.bit], [BAS, BAS + 6]);
});
test('eşleme: barkod yoksa hasta kodu; tarih uzaksa başka taşıma; iptal edilmiş iş emri söylenir; iki süreçli bağışçı tarihe göre', function () {
  var O = biz(), B = bakan(O); B[2].barkod = ''; B[5].barkod = 'T0090000'; assert.deepStrictEqual(say(UTK.kiyasla([B[2]], O.slice(2, 3), {})), [0, 0, 0, 0, 1]);
  assert.deepStrictEqual(say(UTK.kiyasla([Object.assign({}, B[0], { gun: BAS + 40 })], [O[0]], {})), [1, 0, 0, 0, 0], '21 günden uzak: aynı taşıma sayılmaz');
  var Z = UTK.kiyasla([B[1]], [Object.assign({}, O[1], { iptal: 'iptal', durum: 'İptal edildi' })], {}); assert.deepStrictEqual([say(Z), alanlar(Z), Z.fark[0].f[0].biz], [[0, 1, 0, 0, 0], ['durum'], 'İptal edildi']);
  var iki = [Object.assign({}, O[0], { gun: BAS + 1, anahtar: 'b' }), Object.assign({}, O[0], { gun: BAS, anahtar: 'a' })], y = UTK.kiyasla([B[0], Object.assign({}, B[0], { gun: BAS + 1, satir: 9 })], iki, {}); assert.deepStrictEqual([say(y), y.ayni.map(function (z) { return z.o.anahtar; })], [[0, 0, 0, 0, 2], ['a', 'b']]);
  assert.deepStrictEqual(say(UTK.kiyasla([Object.assign({}, B[1], { iptal: '' })], [Object.assign({}, O[1], { iptal: 'ertele' }), O[1]], {})), [0, 0, 0, 0, 1], 'geçerli iş emri iptal edilenden önce');
});
test('yazım yanlışı olan barkod ve hasta kodu: aynı gün, aynı merkezler → eksik değil yanlış', function () {
  var O = biz(), B = bakan(O); B[4].barkod = B[4].barkod.slice(0, 7) + '9' + B[4].barkod.slice(8); B[4].hasta = ''; var Z = UTK.kiyasla(B, O, {}); assert.deepStrictEqual([say(Z), alanlar(Z)], [[0, 1, 0, 0, 11], ['barkod']]);
  O = biz(); B = bakan(O); B[4].barkod = 'T00900000999901'; B[4].hasta = 'XX30045P'; assert.deepStrictEqual(say(UTK.kiyasla(B, O, {})), [1, 0, 1, 0, 11], 'hasta kodu yakın ama barkod bambaşka: ayrı taşıma');
});
test('merkez adı: aynı / yazımı farklı / farklı; erişkin ve pediatrik ayrıdır', function () {
  var m = function (a, b2) { return UTK.merkez(a, b2, 'nm', '', null); };
  assert.deepStrictEqual([m('ÖRNEK KENT HASTANESİ', 'örnek  kent hastanesi'), m('ÖZEL GÜNEYKENT HASTANESİ ERİŞKİN HKHNM', 'GÜNEYKENT HASTANESİ ERİŞKİN'), m('GÜNEYKENT HASTANESİ ERİŞKİN', 'GÜNEYKENT HASTANESİ PEDİATRİK'), m('GÜNEYKENT HASTANESİ ERİŞKİN', 'GÜNEYKENT HASTANESİ'), m('GÜNEYKENT ŞEHİR HASTANESİ', 'GÜNEYKENT ÜNİVERSİTESİ HASTANESİ'), m('BATIKENT HASTANESİ', 'GÜNEYKENT HASTANESİ'), m('ÖRNEK BATIKENT HASTANESİ', 'ÖRNEK KUZEYKENT HASTANESİ'), m('', 'X')], ['ayni', 'ayni', 'fark', 'yazim', 'yazim', 'fark', 'yazim', 'ayni']);
  var O = biz(), B = bakan(O); B[0].nm = 'BATIKENT ÜNİ. HASTANESİ'; var Z = UTK.kiyasla(B, O, {}); assert.deepStrictEqual([say(Z), Z.yazim[0].f[0].agir], [[0, 0, 0, 1, 11], false]);
});
test('sütunlar başlıktan; tarih biçimleri', function () {
  var C = function (L) { return UTK.basliklar(L.map(function (x, i) { return [i, x]; })); };
  assert.deepStrictEqual(C(BASLIK), { hasta: 1, barkod: 2, yontem: 3, tm: 4, tmIl: 5, nm: 6, nmIl: 7, tarih: 8, sisd: 9, personel: 10, arac: 11, durum: 12 });
  assert.deepStrictEqual(C(['Sıra', 'Toplama Tarihi', 'Ürün Taşıma Tarihi', 'Donör No', 'Hasta Kodu', 'Ürün Türü', 'Aferez Merkezi', 'Aferez Merkezi İli', 'Nakil Merkezi', 'Nakil Merkezi İli', 'Kurye']), { barkod: 3, hasta: 4, yontem: 5, tm: 6, tmIl: 7, nm: 8, nmIl: 9, personel: 10, tarih: 2 });
  assert.deepStrictEqual(['28.12.2026', '28/12/26', '2026-12-28', '28 Aralık 2026 Pazartesi', 'Pazartesi 28.12.2026', BAS, String(BAS), '31.02.2026', '', 'yarın', 12].map(UTK.gun), [BAS, BAS, BAS, BAS, BAS, BAS, BAS, null, null, null, null]);
});
test('Excel: tablo doğru sayfadan okunur, başlık üstte değilse de; yazıyla tarih; tablo yoksa ve eski biçimde anlaşılır hata', function () {
  var O = biz(), B = bakan(O); return UTK.oku(ab(kitap(B)), 'bakan.xlsx').then(function (K) {
    assert.deepStrictEqual([K.sayfa, K.R.length, K.bas, K.bit, K.uyari.length, K.R[0].satir, K.sutun.tm], ['Sayfa1', 12, BAS, BAS + 4, 0, 4, 'Toplama Merkezi']); assert.deepStrictEqual(say(UTK.kiyasla(K.R, O, {})), [0, 0, 0, 0, 12]);
    return UTK.oku(ab(kitap(B.concat([Object.assign({}, B[0])]), { yazi: function (g) { return g === BAS ? '' : DT.fmt(g); } })), 'b.xlsx');
  }).then(function (K) { assert.deepStrictEqual([K.R.length, K.bas], [13, BAS + 1]); assert.ok(/tarihi boş/.test(K.uyari[0]) && /ikinci kez/.test(K.uyari[1]), K.uyari.join()); var Z = UTK.kiyasla(K.R, O, {}); assert.deepStrictEqual([Z.ayni.length, Z.eksik.length, Z.eksik[0].cift > 0], [12, 1, true]);
    return UTK.oku(ab(X.buildXlsx([{ name: 'A', cols: [10], rows: [['BAŞKA', 'BİR', 'TABLO'], [1, 2, 3]] }])), 'y.xlsx').then(function () { assert.fail(); }, function (e) { assert.ok(/Taşıma tablosu bulunamadı/.test(e.message)); });
  }).then(function () { return UTK.oku(new Uint8Array([0xD0, 0xCF, 0x11, 0xE0, 1, 2, 3, 4]).buffer, 'e.xls').then(function () { assert.fail(); }, function (e) { assert.ok(/\.xlsx/.test(e.message)); }); }).then(function () { return UTK.oku(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]).buffer, 'e.bin').then(function () { assert.fail(); }, function (e) { assert.ok(/Excel \(\.xlsx\) ya da PDF değil/.test(e.message)); }); });
});
test('PDF: çizgili tablo sütunlarıyla okunur; ikinci sayfadaki gün programı satır sayılmaz; çizgisiz tablo', function () {
  var O = biz(); return globalThis.PDFR.build(UTP.pdfModel([{ bas: BAS, R: O, disi: 0 }])).then(function (b) { return UTK.oku(ab(b), 'plan.pdf'); }).then(function (K) {
    assert.strictEqual(K.R.length, 12); var Z = UTK.kiyasla(K.R, O, {}); assert.deepStrictEqual(say(Z), [0, 0, 0, 0, 12], JSON.stringify(alanlar(Z)));
    var m = { title: 'Uydurma', period: 'x', landscape: true, info: [], notlar: [], belge: true, blocks: [{ type: 'ciz', ciz: function (doc) { var x = [30, 60, 150, 270, 380, 520, 600, 740], y = 60; ['NO', 'HASTA KODU', 'BARKOD NUMARASI', 'YÖNTEM', 'TOPLAMA MERKEZİ', 'TM İL', 'NAKİL MERKEZİ', 'TARİH'].forEach(function (t, i) { doc.text(t, x[i], y, 7, true, '#000000'); }); O.slice(0, 5).forEach(function (r, k) { y += 18; [String(k + 1), r.hasta, r.barkod, r.yontem, r.tm.slice(0, 26), r.tmIl, r.nm.slice(0, 26), DT.fmt(r.gun)].forEach(function (t, i) { doc.text(t, x[i], y, 6.5, false, '#000000'); }); }); } }] };
    return globalThis.PDFR.build(m);
  }).then(function (b) { return UTK.oku(ab(b), 'cizgisiz.pdf'); }).then(function (K) { assert.deepStrictEqual(K.R.map(function (r) { return [r.hasta, r.barkod, r.gun]; }), O.slice(0, 5).map(function (r) { return [r.hasta, r.barkod, r.gun]; })); var z5 = UTK.kiyasla(K.R, O.slice(0, 5), {}); assert.deepStrictEqual(say(z5), [0, 0, 0, 0, 5], JSON.stringify(z5.yazim.map(function (q) { return q.f; }))); });
});
test('rapor: PDF ve Excel’de her grup, iki tablonun değerleri ve açıklama', function () {
  var O = biz(), B = bakan(O); B[0].gun += 1; B[1].nm = 'ÖZEL GÜNEYKENT HASTANESİ'; B.push({ satir: 40, gun: BAS + 2, gunYazi: '', hasta: 'XX80001P', barkod: 'T00900000800101', yontem: 'DLİ', tm: 'X MERKEZİ', tmIl: 'BURSA', nm: 'Y HASTANESİ', nmIl: 'BURSA', sisd: '', personel: '', arac: '', durum: '' }); var F = O.concat([Object.assign({}, O[0], { hasta: 'XX80002P', barkod: 'T00900000900202' })]), Z = UTK.kiyasla(B, F, {}), K = { dosya: 'uydurma.xlsx', R: B };
  var d = say(Z); assert.deepStrictEqual([d[0], d[1], d[2], d[1] + d[3] + d[4]], [1, 2 - d[3], 1, 12]); var o = { bilgi: function () { return 'İş emri yok'; }, zaman: 'x' }, m = UTK.pdfModel(K, Z, o); assert.deepStrictEqual([m.dosya, m.period], ['Bakanlik_Karsilastirma_2026-12-28', '28 Aralık 2026 – 3 Ocak 2027']);
  return globalThis.PDFR.build(m, globalThis.RP.fmt).then(function (b) { return globalThis.PDFOku.oku(ab(b)); }).then(function (R) { var y = R.sayfa.map(function (s) { return s.parca.map(function (q) { return q.t; }).join(' '); }).join(' '); ['Bizde eksik (1)', 'Bakanlıkta yok (1)', 'XX80001P', 'XX80002P', 'İş emri yok', '28.12.2026', '29.12.2026'].forEach(function (t) { assert.ok(y.indexOf(t) >= 0, t); });
    return X.openWorkbook(ab(X.buildXlsx(UTK.xlsx(Z, o)))); }).then(function (wb) { assert.deepStrictEqual(wb.sheetNames, ['Farklar', 'Karşılaştırma']); return Promise.all([wb.sheet('Farklar'), wb.sheet('Karşılaştırma')]); }).then(function (s) { var a = JSON.stringify(s[0].rows || s[0]), b = JSON.stringify(s[1].rows || s[1]); assert.ok(a.indexOf('Tarih') > 0 && b.indexOf('XX80001P') > 0 && b.indexOf('XX80002P') > 0 && b.indexOf('İş emri yok') > 0); });
});
kuyruk.then(function () { console.log(n + ' test geçti'); });
