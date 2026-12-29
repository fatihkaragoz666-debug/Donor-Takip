/* Excel içe aktarma kapısı ve yedek bütünlük özeti (js/ice-aktar.js, IA; xlsx-io.js başlık denetimi) testleri.
 * Yalnız uydurma veri kullanılır (ÖRNEK adlar, uydurma kodlar). Çalıştırma: node tests/ice-aktar.test.js
 * Kalite kapısındadır: biri tutmazsa telefon ve bilgisayar sürümü yayımlanmaz.
 */
'use strict';
var assert = require('assert');
var path = require('path');
var crypto = require('crypto');
global.window = global;
var W = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'www', 'js');
['defaults', 'logic', 'toplama', 'xlsx-io', 'denetim', 'ice-aktar', 'harcama'].forEach(function (f) { require(path.join(W, f + '.js')); });
var DT = global.DT, X = global.XLSXIO, IA = global.IA, VD = global.VD;
var BUGUN = DT.serial(2026, 12, 22);

var testler = [], gecen = 0;
function test(ad, fn) { testler.push([ad, fn]); }
var ab = function (u8) { return u8.buffer ? u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) : u8; };

// uydurma donör listesi
function ornek(n) {
  var P = ['AYŞE ÖRNEK', 'MEHMET ÖRNEK', 'ZEYNEP ÖRNEK'], H = ['ONKOLOJİ', 'ETLİK', 'BİLKENT ERİŞKİN'], out = [];
  for (var i = 1; i <= n; i++) {
    var d = DT.emptyDonor();
    d.id = 'E' + i; d.hk = 'KK9' + (6100 + i) + 'P'; d.dno = 'T49' + (8100 + i); d.ad = 'ÖRNEK DONÖR ' + i; d.tel = '0555 000 00 ' + (10 + i);
    d.ikamet = 'ÇANKAYA/ANKARA'; d.sk = BUGUN - 30 + i; d.top = i % 4 ? BUGUN - 15 + i : null; d.yontem = i % 5 ? 'PERİFERİK' : 'KEMİK İLİĞİ';
    d.hastane = H[i % 3]; d.personel = P[i % 3]; d.tasiyan = d.top != null ? P[(i + 1) % 3] : ''; d.bolge = 'ANKARA';
    out.push(d);
  }
  return out;
}
var kopya = function (L) { return JSON.parse(JSON.stringify(L)); };
// başlık satırı istenen biçimde bir Donör Kayıt sayfası (uydurma satırlarla)
function kitap(basliklar, satirlar, baslikSatiri) {
  var rows = [];
  for (var r = 1; r < (baslikSatiri || 5); r++) rows.push([]);
  rows.push(basliklar);
  (satirlar || []).forEach(function (s) { rows.push(s); });
  return ab(X.buildXlsx([{ name: 'Donör Kayıt', cols: [], rows: rows }]));
}
var TAM = Object.keys(X.HEADERS);
var satir = function (B, d) { return B.map(function (b) { var k = X.HEADERS[b]; return k === 'sk' || k === 'top' ? (d[k] == null ? '' : d[k]) : k ? (d[k] || '') : ''; }); };

/* ---- 1. başlık ---- */
test('tam başlıklı tablo okunur; başlık bilgisi ve tanınmayan sütun raporlanır', function () {
  var L = ornek(3), B = TAM.concat(['NOTLAR']);
  return X.importWorkbook(kitap(B, L.map(function (d) { return satir(B, d); })), window.DT_DEFAULT_LISTS).then(function (r) {
    assert.strictEqual(r.state.donors.length, 3);
    assert.strictEqual(r.report.baslik.satir, 5);
    assert.strictEqual(r.report.baslik.bulunan.length, 20);
    var b = IA.baslikDenetle(r.report.baslik.bulunan, r.report.baslik.tum);
    assert.deepStrictEqual(b.eksikZorunlu, []); assert.deepStrictEqual(b.eksikDiger, []); assert.deepStrictEqual(b.taninmayan, ['NOTLAR']);
  });
});
test('başlık satırı yoksa dosya reddedilir (sütun sırasından tahmin yapılmaz)', function () {
  var L = ornek(2), B = TAM.slice(); B[0] = 'HASTA NO';
  return X.importWorkbook(kitap(B, L.map(function (d) { return satir(TAM, d); })), window.DT_DEFAULT_LISTS).then(function () { assert.fail('reddedilmeliydi'); }, function (e) {
    assert.ok(e.kapi, e.message); assert.ok(/başlık satırı bulunamadı/.test(e.message), e.message);
  });
});
test('zorunlu sütun yoksa dosya reddedilir ve eksikler adıyla söylenir', function () {
  var B = TAM.filter(function (b) { return b !== 'AD SOYAD' && b !== 'KÖK HÜCRE TOPLAMA TARİHİ'; });
  return X.importWorkbook(kitap(B, ornek(2).map(function (d) { return satir(B, d); })), window.DT_DEFAULT_LISTS).then(function () { assert.fail('reddedilmeliydi'); }, function (e) {
    assert.ok(e.kapi); assert.deepStrictEqual(e.ayrinti, ['AD SOYAD', 'KÖK HÜCRE TOPLAMA TARİHİ']);
    assert.ok(/Zorunlu sütun yok: AD SOYAD, KÖK HÜCRE TOPLAMA TARİHİ/.test(e.message), e.message);
  });
});
test('zorunlu olmayan sütun eksikse okunur; eksik sütun ve boşalacak alanlar onaya bağlanır', function () {
  var L = ornek(4), B = TAM.filter(function (b) { return b !== 'TELEFON NO'; });
  return X.importWorkbook(kitap(B, L.map(function (d) { return satir(B, d); })), window.DT_DEFAULT_LISTS).then(function (r) {
    var b = IA.baslikDenetle(r.report.baslik.bulunan, r.report.baslik.tum);
    assert.deepStrictEqual(b.eksikDiger, ['tel']); assert.strictEqual(IA.baslikAdi('tel'), 'TELEFON NO');
    var F = IA.fark(L, r.state.donors);
    assert.strictEqual(F.degisen.length, 4); assert.strictEqual(F.bosalan, 4); assert.strictEqual(F.bosAlanSay.tel, 4);
    var g = IA.onayGerekce(F, b, null);
    assert.ok(g.some(function (x) { return /4 dolu alan boşalacak/.test(x); }), g.join(' | '));
    assert.ok(g.some(function (x) { return /1 sütun dosyada yok: TELEFON NO/.test(x); }), g.join(' | '));
  });
});

/* ---- 2. fark ---- */
test('Excel’e aktar → Excel’den içe aktar gidiş-dönüşünde hiçbir alan değişmez', function () {
  var s = DT.newState(window.DT_DEFAULT_LISTS); s.donors = ornek(12); s.donors[3].aciklama = 'İPTAL - ÖRNEK'; s.donors[5].idm = true;
  s.donors[5].idmBas = BUGUN - 3; s.donors[5].idmBit = BUGUN + 2; s.donors[7].asiManual = 'YOK'; s.donors[8].sonIzlemManual = BUGUN + 40;
  var D = DT.derive(s, BUGUN);
  return X.importWorkbook(ab(X.exportDonors(s, D, BUGUN)), window.DT_DEFAULT_LISTS).then(function (r) {
    var b = IA.baslikDenetle(r.report.baslik.bulunan, r.report.baslik.tum), F = IA.fark(s.donors, r.state.donors);
    assert.deepStrictEqual(b.eksikDiger, []); assert.deepStrictEqual(b.taninmayan, []);
    assert.strictEqual(F.ayni, 12, JSON.stringify(F.degisen.map(function (x) { return x.f; }))); assert.strictEqual(F.yeni.length + F.cikan.length + F.degisen.length, 0);
  });
});
test('fark: yeni, değişen (alan alan), aynı, çıkacak ve boşalan doğru sayılır', function () {
  var eski = ornek(6), yeni = kopya(eski).map(function (d) { d.id = 'N' + d.id; return d; });
  yeni[0].top = BUGUN + 9;                          // değişen: toplama
  yeni[1].aciklama = 'ERTELEME - ÖRNEK';            // değişen: açıklama
  yeni[2].tel = '';                                 // değişen + boşalan
  yeni.splice(4, 1);                                // çıkacak: 5. kayıt
  var y = DT.emptyDonor(); y.hk = 'KK96999P'; y.dno = 'T499999'; y.ad = 'ÖRNEK YENİ'; yeni.push(y);   // yeni
  var F = IA.fark(eski, yeni);
  assert.strictEqual(F.yeni.length, 1); assert.strictEqual(F.cikan.length, 1); assert.strictEqual(F.cikan[0].id, 'E5');
  assert.strictEqual(F.degisen.length, 3); assert.strictEqual(F.ayni, 2); assert.strictEqual(F.bosalan, 1);
  var t = F.degisen.filter(function (x) { return x.o.id === 'E1'; })[0].f[0];
  assert.strictEqual(t.k, 'top'); assert.strictEqual(t.eski, DT.fmt(eski[0].top)); assert.strictEqual(t.yeni, DT.fmt(BUGUN + 9));
});
test('eşleştirme: hasta kodu düzeltilen kayıt donör no ile bulunur, değişiklik alan olarak görünür', function () {
  var eski = ornek(3), yeni = kopya(eski); yeni[1].id = 'X'; yeni[1].hk = 'KK96102Q';
  var F = IA.fark(eski, yeni);
  assert.strictEqual(F.yeni.length, 0); assert.strictEqual(F.cikan.length, 0);
  assert.deepStrictEqual(F.degisen[0].f.map(function (f) { return f.k; }), ['hk']);
});
test('eşleştirme: aynı donörün iki süreci (iki hasta) karışmaz; aynı ad soyadlı iki kişi tarihle ayrılır', function () {
  var a = ornek(1)[0], b = kopya([a])[0]; b.id = 'E1b'; b.hk = 'KK96777P'; b.sk = BUGUN - 5; b.top = BUGUN + 10;   // aynı donör, başka hasta
  var c = DT.emptyDonor(); c.id = 'C1'; c.ad = 'ÖRNEK AYNI AD'; c.sk = BUGUN - 50; var d = DT.emptyDonor(); d.id = 'C2'; d.ad = 'ÖRNEK AYNI AD'; d.sk = BUGUN - 2;
  var eski = [a, b, c, d], yeni = kopya([d, c, b, a]).map(function (x) { x.id = 'Y' + x.id; return x; });
  var F = IA.fark(eski, yeni);
  assert.strictEqual(F.ayni, 4, JSON.stringify(F.degisen.map(function (x) { return [x.o.id, x.d.id, x.f]; })));
});
test('dosyada aynı hasta kodu + donör no ile birden çok satır bulunur', function () {
  var L = ornek(3), y = kopya(L); y.push(kopya([L[0]])[0]);
  assert.strictEqual(IA.tekrar(y).length, 1); assert.strictEqual(IA.tekrar(L).length, 0);
});

/* ---- 3. eski dosya ---- */
test('eski dosya: son yüklenenden önce kaydedilmişse ya da aynı dosyaysa uyarır', function () {
  var son = { ad: 'Donor_A.xlsx', sha: 'aa', kaydedilme: '2026-12-20T10:00:00.000Z', zaman: '2026-12-20T11:00:00.000Z' };
  assert.strictEqual(IA.eskiDosya(son, { sha: 'bb', kaydedilme: '2026-12-19T09:00:00.000Z' }).tur, 'eski');
  assert.strictEqual(IA.eskiDosya(son, { sha: 'aa', kaydedilme: '2026-12-20T10:00:00.000Z' }).tur, 'ayni');
  assert.strictEqual(IA.eskiDosya(son, { sha: 'cc', kaydedilme: '2026-12-21T09:00:00.000Z' }), null);
  assert.strictEqual(IA.eskiDosya(son, { sha: 'cc', kaydedilme: '' }), null);
  assert.strictEqual(IA.eskiDosya(null, { sha: 'cc', kaydedilme: '2026-01-01T00:00:00Z' }), null);
  assert.ok(/eski|önce/.test(IA.onayGerekce({ cikan: [], bosalan: 0 }, null, { tur: 'eski' }).join()));
  assert.strictEqual(IA.kaydedilme('<cp:coreProperties><dcterms:modified xsi:type="dcterms:W3CDTF">2026-12-21T08:15:00Z</dcterms:modified></cp:coreProperties>'), '2026-12-21T08:15:00.000Z');
});
test('Excel dosyasının kaydedilme zamanı docProps/core.xml’den okunur; yoksa boş kalır', function () {
  var B = TAM.slice(), L = ornek(1), buf = kitap(B, L.map(function (d) { return satir(B, d); })), z = X.readZip(buf);
  // Excel’in kaydettiği gibi: aynı dosyaya docProps/core.xml eklenir (uygulamanın Excel’e aktar dosyasında yoktur)
  return Promise.all(z.names.map(function (n) { return z.get(n).then(function (b) { return { name: n, data: b }; }); })).then(function (dosyalar) {
    dosyalar.push({ name: 'docProps/core.xml', data: '<?xml version="1.0"?><cp:coreProperties xmlns:dcterms="http://purl.org/dc/terms/"><dcterms:modified xsi:type="dcterms:W3CDTF">2026-12-21T08:15:00Z</dcterms:modified></cp:coreProperties>' });
    return Promise.all([X.importWorkbook(ab(X.zip(dosyalar)), window.DT_DEFAULT_LISTS), X.importWorkbook(buf, window.DT_DEFAULT_LISTS)]);
  }).then(function (r) {
    assert.strictEqual(r[0].report.kaydedilme, '2026-12-21T08:15:00.000Z');
    assert.strictEqual(r[1].report.kaydedilme, '');
  });
});

/* ---- 6. yedek bütünlük özeti ---- */
test('SHA-256: bayt ve metin özeti Node crypto ile aynı', function () {
  var s = 'Donör Takip · ÖRNEK ĞÜŞİÖÇ ğüşıöç 😀', u = new Uint8Array(100000).map(function (_, i) { return (i * 31) & 255; });
  assert.strictEqual(VD.sha256(s), crypto.createHash('sha256').update(s, 'utf8').digest('hex'));
  assert.strictEqual(VD.sha256Bayt(u), crypto.createHash('sha256').update(u).digest('hex'));
});
test('yedek: bütünlük özeti doğrulanır; araçla (Node crypto) aynı özet çıkar', function () {
  var s = DT.newState(window.DT_DEFAULT_LISTS); s.donors = ornek(5); s.eslesme = { kayitlar: [{ id: 'ES1', hk: 'KK96101P' }] };
  var p = JSON.parse(IA.yedekMetni(s, { surum: '1.0.102', zaman: '2026-12-22T09:00:00.000Z' }));
  var v = IA.dogrula(p);
  assert.ok(v.var && v.ok, v.hatalar.join()); assert.strictEqual(p._butunluk.kumeler.donors.sayi, 5); assert.strictEqual(v.kume, Object.keys(p).length - 1);
  assert.strictEqual(p._butunluk.kumeler.donors.sha256, crypto.createHash('sha256').update(JSON.stringify(p.donors), 'utf8').digest('hex'));
  assert.strictEqual(Object.keys(p).pop(), '_butunluk');
});
test('yedek: değişen, silinen ya da eklenen veri reddedilir; özetsiz eski yedek kabul edilir', function () {
  var s = DT.newState(window.DT_DEFAULT_LISTS); s.donors = ornek(3);
  var metin = IA.yedekMetni(s, { surum: 'x', zaman: 'y' });
  var p1 = JSON.parse(metin); p1.donors[1].top = BUGUN; var v1 = IA.dogrula(p1);
  assert.ok(!v1.ok && /donors: içerik değişmiş/.test(v1.hatalar.join()), v1.hatalar.join());
  var p2 = JSON.parse(metin); p2.donors.pop(); assert.ok(/donors: kayıt sayısı 2, beklenen 3/.test(IA.dogrula(p2).hatalar.join()));
  var p3 = JSON.parse(metin); delete p3.lists; assert.ok(/lists: dosyada yok/.test(IA.dogrula(p3).hatalar.join()));
  var p4 = JSON.parse(metin); p4.fazla = [1]; assert.ok(/fazla: özette olmayan veri/.test(IA.dogrula(p4).hatalar.join()));
  var p5 = JSON.parse(metin); delete p5._butunluk; var v5 = IA.dogrula(p5); assert.ok(!v5.var && v5.ok);
});
test('doğrulama aracı (araclar/yedek-dogrula.js) aynı sonucu verir', function () {
  var arac = require(path.join(__dirname, '..', 'araclar', 'yedek-dogrula.js'));
  var s = DT.newState(window.DT_DEFAULT_LISTS); s.donors = ornek(4);
  var metin = IA.yedekMetni(s, { surum: 'x', zaman: 'y' });
  var r = arac.dogrula(metin); assert.ok(r.ok, r.hatalar.join()); assert.strictEqual(r.kumeler.donors.sayi, 4);
  var bozuk = JSON.parse(metin); bozuk.donors[0].ad = 'ÖRNEK DEĞİŞTİ'; assert.ok(!arac.dogrula(JSON.stringify(bozuk)).ok);
});

test('veri sözlüğü (araclar/veri-sozlugu.json) koddaki kurallarla aynı', function () {
  var V = require(path.join(__dirname, '..', 'araclar', 'veri-sozlugu.json')), H = X.HEADERS;
  var ad = function (k) { return Object.keys(H).filter(function (b) { return H[b] === k; })[0]; };
  assert.deepStrictEqual(V.donorKayitSayfasi.zorunluSutunlar, X.ZORUNLU.map(ad));
  assert.deepStrictEqual(V.donorKayitSayfasi.okunmayanSutunlar, Object.keys(X.YOKSAY));
  assert.deepStrictEqual(V.donorAlanlari.map(function (a) { return a.alan; }), IA.ALANLAR.map(function (a) { return a[0]; }));
  assert.deepStrictEqual(V.donorAlanlari.map(function (a) { return a.excelBasligi; }), IA.ALANLAR.map(function (a) { return ad(a[3]); }));
  assert.strictEqual(V.yedekButunlugu.sema, IA.SEMA);
  assert.strictEqual(DT.fmt(46023), '01.01.2026');
});

/* ---- 1.0.103: donör dışı veriler, bire bir yeniden bağlama ---- */
function dolu(n) {
  var s = DT.newState(window.DT_DEFAULT_LISTS); s.donors = ornek(n);
  s.lists.personel = ['AYŞE ÖRNEK', 'MEHMET ÖRNEK', 'ZEYNEP ÖRNEK'];
  s.overrides[s.donors[0].id + '|1'] = 'AYŞE ÖRNEK'; s.overrides[s.donors[1].id + '|3'] = 'MEHMET ÖRNEK'; s.overrides[s.donors[2].id + '|2'] = '';
  s.ajanda = [{ id: 'A1', tarih: BUGUN, saat: '10:00', not: 'ÖRNEK NOT', personel: 'AYŞE ÖRNEK' }];
  s.gorevKayit = [{ tarih: BUGUN - 40, personel: 'AYŞE ÖRNEK', gorev: 'AŞI', hastane: 'ETLİK' }, { tarih: BUGUN - 39, personel: 'ZEYNEP ÖRNEK', gorev: 'TOPLAMA', hastane: 'ONKOLOJİ' }];
  s.tasimaKayit = [{ tarih: BUGUN - 38, personel: 'MEHMET ÖRNEK', nereden: 'ANKARA', nereye: 'İSTANBUL' }];
  s.planNotlar = [{ id: 'P1', tarih: BUGUN + 1, not: 'ÖRNEK PLAN NOTU', personel: '' }];
  s.veriAlKaydi = [{ id: 'V1', tarih: BUGUN, ozet: 'ÖRNEK' }];
  s.settings.esik = 7; s.settings.tablo = { on: true, saat: '08:30' };
  return s;
}
test('KRİTİK: yalnız Donör Kayıt sayfası olan dosya (Excel’e aktar) atamaları, ajandayı, kayıtları ve listeleri silmez', function () {
  var s = dolu(6), D = DT.derive(s, BUGUN);
  return X.importWorkbook(ab(X.exportDonors(s, D, BUGUN)), window.DT_DEFAULT_LISTS).then(function (r) {
    var y = r.state, kor = IA.kumeTasi(s, y, r.report.sayfalar, IA.harita(s.donors, y.donors)), kz = IA.kumeOzet(s, y);
    assert.ok(kor.length >= 8, JSON.stringify(kor.map(function (x) { return x.k; })));
    ['ajanda', 'gorevKayit', 'tasimaKayit', 'planNotlar', 'veriAlKaydi'].forEach(function (k) { assert.deepStrictEqual(y[k], s[k], k); });
    assert.deepStrictEqual(y.lists.personel, s.lists.personel);
    assert.strictEqual(Object.keys(y.overrides).length, 3);
    var adIle = function (st) { var o = {}; Object.keys(st.overrides).forEach(function (k) { var d = st.donors.filter(function (x) { return x.id === k.split('|')[0]; })[0]; o[d.hk + '|' + k.split('|')[1]] = st.overrides[k]; }); return o; };
    assert.deepStrictEqual(adIle(y), adIle(s), 'atamalar aynı donörlere bağlandı');
    assert.strictEqual(y.settings.esik, 7); assert.deepStrictEqual(y.settings.tablo, s.settings.tablo);
    assert.ok(!kz.some(function (z) { return z.azalan; }), JSON.stringify(kz));
  });
});
test('dosyada sayfası olan küme dosyadakini alır; azalma sayıyla onaya bağlanır', function () {
  var s = dolu(4), y = JSON.parse(JSON.stringify(s)); y.ajanda = []; y.lists.personel = ['AYŞE ÖRNEK'];
  var kor = IA.kumeTasi(s, y, ['Donör Kayıt', 'Ajanda', 'Listeler'], IA.harita(s.donors, y.donors));
  assert.ok(!kor.some(function (x) { return x.k === 'ajanda' || x.k === 'lists'; }));
  assert.strictEqual(y.ajanda.length, 0);
  var kz = IA.kumeOzet(s, y), g = IA.onayGerekce({ cikan: [], bosalan: 0 }, null, null, kz);
  assert.ok(g.some(function (x) { return /Ajanda notu 1 → 0 \(1 azalıyor\)/.test(x); }), g.join(' | '));
  assert.ok(g.some(function (x) { return /Personel listesi 3 → 1/.test(x); }), g.join(' | '));
});
test('yeniden bağlama bire birdir: iki eski kayıt aynı yeni kayda bağlanmaz (HR.relink da aynı eşleştirmeyi kullanır)', function () {
  var a = ornek(1)[0], b = kopya([a])[0]; b.id = 'E1b'; b.sk = BUGUN - 2; b.top = BUGUN + 12;   // aynı donör, aynı hasta: iki süreç
  var y = kopya([a])[0]; y.id = 'Y1'; y.sk = BUGUN - 7; y.top = BUGUN + 3;                       // dosyada tek süreç kaldı, tarihleri değişmiş
  var m = IA.harita([a, b], [y]);
  assert.strictEqual(Object.keys(m).length, 1);
  var rel = HR.relink([{ donorId: a.id, tutar: 10 }, { donorId: b.id, tutar: 20 }], [a, b], [y]);
  assert.strictEqual(rel.filter(function (r) { return r.donorId === 'Y1'; }).length, 1, JSON.stringify(rel));
  assert.deepStrictEqual(IA.anahtarTasi({ 'E1|3': 'X', 'E1b|1': 'Y', 'Z|2': 'Q' }, m), m.E1 ? { 'Y1|3': 'X' } : { 'Y1|1': 'Y' });
});

test('yapı: app.js’in üst düzeyinde aynı adla iki işlev yok (sonraki öncekini sessizce ezer)', function () {
  var src = require('fs').readFileSync(path.join(W, 'app.js'), 'utf8'), say = {};
  (src.match(/^  function ([A-Za-z0-9_$]+)\s*\(/gm) || []).forEach(function (m) { var n = m.replace(/^  function /, '').replace(/\s*\($/, ''); say[n] = (say[n] || 0) + 1; });
  var cift = Object.keys(say).filter(function (n) { return say[n] > 1; });
  assert.deepStrictEqual(cift, [], 'aynı adlı işlevler: ' + cift.join(', '));
  assert.ok(Object.keys(say).length > 300, 'işlevler okunamadı');
});

(function calistir(i) {
  if (i >= testler.length) {
    console.log('İçe aktarma kapısı ve yedek bütünlüğü (ice-aktar.js) testleri: ' + gecen + ' / ' + testler.length + ' geçti');
    process.exit(gecen === testler.length ? 0 : 1);
  }
  var t = testler[i];
  Promise.resolve().then(t[1]).then(function () { gecen++; console.log('  ✓ ' + t[0]); }, function (e) { console.log('  ✗ ' + t[0] + '\n    ' + (e && e.stack || e)); })
    .then(function () { calistir(i + 1); });
})(0);
