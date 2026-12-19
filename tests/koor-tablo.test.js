/* Koordinasyon kayıt tabloları (js/koor-tablo.js) ve Excel'e geri yazma (XLSXTablo.tabloYaz) testleri.
 * Yalnız uydurma veri kullanılır (tests/gm-ornek.js ve bu dosyada elle kurulan küçük çalışma kitabı).
 * Çalıştırma: node tests/koor-tablo.test.js
 */
'use strict';
var assert = require('assert');
var path = require('path');
global.window = global;
var W = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'www', 'js');
['defaults', 'logic', 'xlsx-io', 'xlsx-tablo', 'gm', 'koor-tablo'].forEach(function (f) { require(path.join(W, f + '.js')); });
var DT = global.DT, X = global.XLSXIO, XT = global.XLSXTablo, GM = global.GM, KT = global.KT;
var BUGUN = DT.serial(2026, 12, 17), O = require('./gm-ornek.js')(DT, X, BUGUN), B = O.b;

var testler = [], gecen = 0;
function test(ad, fn) { testler.push([ad, fn]); }
var T = {}, WB = {};
var temiz = function (d) { return JSON.stringify(d, function (k, v) { return k === 'zaman' || k === 'uygulama' || k.charAt(0) === '_' ? undefined : v; }); };
var kopya = function (x) { return JSON.parse(JSON.stringify(x)); };
var ab = function (u8) { return u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength); };
function oku(tur) { return X.openWorkbook(O[tur]).then(function (wb) { WB[tur] = wb; return KT.oku(wb, tur, { dosya: tur + '.xlsx' }); }); }

test('okuma: üç tablo bütün sütunlarıyla, dosyadaki başlıklarla okunur', function () {
  return Promise.all(['es', 'mih', 'mali'].map(oku)).then(function (R) {
    T.es = R[0]; T.mih = R[1]; T.mali = R[2];
    assert.strictEqual(T.es.n, B.es.n); assert.strictEqual(T.mih.n, B.mih.n); assert.strictEqual(T.mali.n, B.mali.n);
    assert.strictEqual(T.es.bas, 4, 'eşleşmede başlık 4. satırda'); assert.strictEqual(T.mih.bas, 1);
    assert.strictEqual(T.mih.H[1], 'T00 BARKOD'); assert.strictEqual(T.mih.sonSatir, T.mih.n + 1);
    ['es', 'mih', 'mali'].forEach(function (t) { Object.keys(KT.TANIM[t].a).forEach(function (a) { if (['dy'].indexOf(a) < 0 && KT.C(T[t], a) < 0 && KT.TANIM[t].zorunlu.indexOf(a) >= 0) assert.fail(t + ': zorunlu alan bulunamadı ' + a); }); });
    assert.strictEqual(T.mih.tip[KT.C(T.mih, 'talep')], 'tarih'); assert.strictEqual(T.mali.tip[KT.C(T.mali, 'tutar')], 'sayi'); assert.strictEqual(T.mih.tip[KT.C(T.mih, 'ad')], 'metin');
  });
});

test('Türkiye istatistikleri tablodan üretilince doğrudan okumayla birebir aynı', function () {
  return Promise.all(['es', 'mih', 'mali'].map(function (t) {
    return Promise.all([GM.oku(O[t], { dosya: t + '.xlsx' }), KT.gmVeri(T[t], WB[t], null)]).then(function (r) {
      assert.strictEqual(temiz(r[1]), temiz(r[0].veri), t + ' istatistik verisi farklı');
      // çalışma kitabı olmadan (kayıt düzenlendikten sonraki yol): öbür sayfalardan gelen bölümler eskisinden taşınır
      return KT.gmVeri(T[t], null, r[0].veri).then(function (d2) { assert.strictEqual(temiz(d2), temiz(r[0].veri), t + ' (çalışma kitapsız) farklı'); });
    });
  }));
});

test('istatistik verisine ad soyad, hasta kodu ve not girmez; tabloda durur', function () {
  return KT.gmVeri(T.mih, WB.mih, null).then(function (d) {
    var j = JSON.stringify(GM.disa({ es: null, mih: d, mali: null }));
    assert.ok(j.indexOf('UYDURMA BAĞIŞÇI') < 0 && j.indexOf('UYD-HK-') < 0 && j.indexOf('UYDURMA MİH NOTU') < 0, 'kişisel bilgi istatistik verisinde');
    assert.ok(JSON.stringify(KT.disa(T.mih)).indexOf('UYDURMA BAĞIŞÇI 7') >= 0, 'ad tabloda yok');
  });
});

test('durum, liste, süzgeç ve arama', function () {
  var say = {}, i;
  for (i = 0; i < T.es.n; i++) { var k = KT.durum(T.es, i, BUGUN)[2]; say[k] = (say[k] || 0) + 1; }
  assert.strictEqual(say.nakil, B.es.nakil); assert.strictEqual(say.vaz, B.es.vaz); assert.strictEqual(say.inak, B.es.inak);
  assert.strictEqual(KT.liste(T.es, {}, BUGUN).length, T.es.n);
  assert.strictEqual(KT.liste(T.es, { kat: 'nakil' }, BUGUN).length, B.es.nakil);
  var ege = GM.bolgeIdx('EGE'), L = KT.liste(T.es, { bolge: ege }, BUGUN);
  assert.strictEqual(L.length, B.es.bolge.EGE);
  assert.strictEqual(KT.liste(T.mih, { ara: 'uyd-hk-213' }, BUGUN).length, 1);
  assert.strictEqual(KT.liste(T.mih, { ara: 'BAĞIŞÇI UYD-HK-213' }, BUGUN).length, 1, 'büyük harf ve iki sözcük (her sözcük bir alanda geçmeli)');
  assert.strictEqual(KT.liste(T.mih, { ara: 'yokböylebiri' }, BUGUN).length, 0);
  var Lm = KT.liste(T.mih, {}, BUGUN), tc = KT.C(T.mih, 'talep');
  for (i = 1; i < Lm.length; i++) assert.ok(KT.al(T.mih, Lm[i - 1], tc) >= KT.al(T.mih, Lm[i], tc), 'yeni tarih üstte değil');
  assert.ok(KT.yillar(T.mih).indexOf(2026) >= 0);
  var o = KT.ozet(T.mali, 0, BUGUN); assert.ok(o.ad && typeof o.tutar === 'number' && o.durum.length === 3);
});

test('takip listeleri: bekleyen numune / teslim, planlı ve ertelenmiş toplama', function () {
  var G = {}; KT.takip(T.es, BUGUN).forEach(function (g) { G[g.k] = g.L.length; });
  assert.strictEqual(G.bekN, B.es.bekN); assert.strictEqual(G.bekT, B.es.bekT); assert.strictEqual(G.sonucYok, B.es.sonucYok);
  var M = {}; KT.takip(T.mih, BUGUN).forEach(function (g) { M[g.k] = g.L; });
  assert.strictEqual(M.ertelendi.length, B.mih.ertelendi);
  M.plan30.forEach(function (z) { var p = KT.mihPlan(T.mih, z[0]); assert.ok(p >= BUGUN && p <= BUGUN + 30); });
  assert.ok(M.plan30.length > 0 && M.plan30.length <= B.mih.plan);
  var bir = KT.takip(T.es, BUGUN, GM.bolgeIdx('EGE')); bir.forEach(function (g) { g.L.forEach(function (z) { assert.strictEqual(KT.bolge(T.es, z[0]), GM.bolgeIdx('EGE')); }); });
});

test('alanlar ve değer çevirme', function () {
  var A = KT.alanlar(T.mih), hepsi = A.reduce(function (a, b) { return a.concat(b.alan); }, []);
  assert.strictEqual(hepsi.length, T.mih.nc); assert.ok(A.length >= 5, 'bölümler');
  var yontem = hepsi.filter(function (a) { return a.ad === 'YÖNTEM'; })[0]; assert.ok(yontem.sec && yontem.sec.indexOf('PERİFERİK') >= 0);
  assert.ok(!hepsi.filter(function (a) { return a.ad === 'BAĞIŞÇI ADI SOYADI'; })[0].sec, 'ad seçim listesi olmaz');
  var ct = KT.C(T.mih, 'talep'), cu = KT.C(T.mali, 'tutar');
  assert.strictEqual(KT.cevir(T.mih, ct, '2026-12-19'), DT.serial(2026, 12, 19)); assert.strictEqual(KT.cevir(T.mih, ct, '19.12.2026'), DT.serial(2026, 12, 19));
  assert.strictEqual(KT.cevir(T.mih, ct, 'yarın'), 'yarın'); assert.strictEqual(KT.cevir(T.mih, ct, '  '), null);
  assert.strictEqual(KT.cevir(T.mali, cu, '1.234,56'), 1234.56); assert.strictEqual(KT.cevir(T.mali, cu, '1234.5'), 1234.5); assert.strictEqual(KT.cevir(T.mali, cu, '750'), 750);
});

test('denetim: zorunlu alan, tarih, tutar, aynı kayıt', function () {
  var C = function (a) { return KT.C(T.mih, a); }, V = {};
  assert.strictEqual(KT.denetle(T.mih, -1, {}, BUGUN).hata.length, 3, 'barkod, bölge, talep');
  V[C('barkod')] = 'T009'; V[C('bolge')] = 'EGE KHBM'; V[C('talep')] = 'yarın';
  assert.ok(/tarih olarak okunamadı/.test(KT.denetle(T.mih, -1, V, BUGUN).hata.join()));
  V[C('talep')] = BUGUN; V[C('top')] = BUGUN - 5;
  var d = KT.denetle(T.mih, -1, V, BUGUN); assert.strictEqual(d.hata.length, 0); assert.ok(/talep tarihinden önce/.test(d.uyari.join()));
  var V2 = {}; ['barkod', 'surec', 'talep', 'bolge'].forEach(function (a) { V2[C(a)] = KT.alan(T.mih, 5, a); });
  assert.ok(/Aynı kayıt/.test(KT.denetle(T.mih, -1, V2, BUGUN).uyari.join()), 'aynı kayıt uyarısı');
  assert.ok(!/Aynı kayıt/.test(KT.denetle(T.mih, 5, V2, BUGUN).uyari.join()), 'kaydın kendisi sayılmaz');
  var M = {}; M[KT.C(T.mali, 'tutar')] = -5; assert.ok(/sıfırdan büyük/.test(KT.denetle(T.mali, 0, M, BUGUN).hata.join()));
});

var temelMih, iDeg = 7;
test('kaydetme: değişiklik izlenir, saklanıp yeniden yüklenince aynı tablo', function () {
  temelMih = kopya(KT.disa(T.mih));
  var C = function (a) { return KT.C(T.mih, a); }, V = {}, Y = {};
  V[C('not')] = 'Bağışçı arandı'; V[C('sk')] = BUGUN + 9;
  var r = KT.kaydet(T.mih, iDeg, V);
  assert.strictEqual(r.degisen, 3, 'not, SK ve onunla birlikte SON SK'); assert.strictEqual(KT.alan(T.mih, iDeg, 'sonsk'), BUGUN + 9);
  assert.deepStrictEqual(KT.degisimSay(T.mih), { deg: 1, yeni: 0 });
  Y[C('barkod')] = 'T009990000001'; Y[C('ad')] = 'UYDURMA YENİ KAYIT'; Y[C('bolge')] = 'EGE KHBM'; Y[C('talep')] = BUGUN; Y[C('top')] = BUGUN + 10;
  var y = KT.kaydet(T.mih, -1, Y);
  assert.ok(y.yeni && y.i === B.mih.n); assert.strictEqual(KT.alan(T.mih, y.i, 'no'), B.mih.n + 1, 'sıra no kendiliğinden');
  assert.strictEqual(KT.satir(T.mih, y.i), T.mih.sonSatir + 1); assert.strictEqual(KT.durum(T.mih, y.i, BUGUN)[0], 'Toplama planlı');
  assert.strictEqual(KT.liste(T.mih, { degisen: true }, BUGUN).length, 2); assert.strictEqual(KT.liste(T.mih, {}, BUGUN)[0], y.i, 'eklenen kayıt en üstte');
  var T2 = KT.yukle(kopya(temelMih), kopya(KT.delta(T.mih)));
  assert.strictEqual(T2.n, T.mih.n);
  for (var i = 0; i < T2.n; i++) for (var c = 0; c < T2.nc; c++) assert.strictEqual(KT.al(T2, i, c), KT.al(T.mih, i, c), 'satır ' + i + ' sütun ' + c);
  assert.deepStrictEqual(KT.degisimSay(T2), { deg: 1, yeni: 1 });
  // eski değerine dönen hücre değişmemiş sayılır
  var G = {}; G[C('not')] = KT.al(T2, iDeg, C('not')); var Vg = {}; Vg[C('not')] = temelMih.d[C('not')][temelMih.k[C('not')][iDeg]];
  KT.kaydet(T2, iDeg, Vg); assert.ok(!(C('not') in T2.deg[iDeg]), 'not eski değerine döndü');
  return KT.gmVeri(T.mih, null, null).then(function (d) { assert.strictEqual(d.n, B.mih.n + 1); assert.deepStrictEqual(d.uygulama, { deg: 1, yeni: 1 }); });
});

test('Excel’e yazma: yalnız değişen hücreler ve yeni kayıt; yeniden okununca uygulamadaki tabloyla aynı', function () {
  return XT.tabloYaz(O.mih, KT.yazim(T.mih)).then(function (R) {
    assert.strictEqual(R.eklenen, 1); assert.strictEqual(R.degisen, 3 + 6, 'üç değişen hücre + yeni kayıtta altı dolu hücre'); assert.strictEqual(R.formulAtlandi, 0);
    return X.openWorkbook(ab(R.bytes)).then(function (wb) { return KT.oku(wb, 'mih', {}); }).then(function (T3) {
      assert.strictEqual(T3.n, T.mih.n);
      for (var i = 0; i < T3.n; i++) for (var c = 0; c < T3.nc; c++) assert.strictEqual(KT.al(T3, i, c), KT.al(T.mih, i, c), 'satır ' + i + ' sütun ' + T3.H[c]);
      KT.temelYap(T.mih, 'yeni.xlsx');
      assert.deepStrictEqual(KT.degisimSay(T.mih), { deg: 0, yeni: 0 }); assert.strictEqual(T.mih.sonSatir, T3.sonSatir); assert.strictEqual(KT.yazim(T.mih).yeni.length, 0);
    });
  });
});

test('geri alma ve silme', function () {
  var C = function (a) { return KT.C(T.es, a); }, V = {}, Y = {}, once = kopya(KT.disa(T.es));
  V[C('durum')] = 'Nakil'; V[C('not')] = 'deneme'; KT.kaydet(T.es, 3, V);
  assert.strictEqual(KT.durum(T.es, 3, BUGUN)[0], 'Nakil'); assert.strictEqual(KT.durum(T.es, 3, BUGUN)[2], 'nakil');
  Y[C('unit')] = 'T009990000002'; Y[C('bolge')] = KT.alan(T.es, 0, 'bolge'); Y[C('talep')] = BUGUN; var y = KT.kaydet(T.es, -1, Y);
  assert.strictEqual(KT.durum(T.es, y.i, BUGUN)[2], 'acik');
  assert.ok(!KT.sil(T.es, 3), 'dosyadan gelen kayıt silinmez'); assert.ok(KT.sil(T.es, y.i)); assert.strictEqual(T.es.n, B.es.n);
  assert.ok(KT.geriAl(T.es, 3)); assert.deepStrictEqual(KT.degisimSay(T.es), { deg: 0, yeni: 0 });
  KT.kaydet(T.es, 9, V); KT.kaydet(T.es, -1, Y); KT.hepsiniGeriAl(T.es);
  var simdi = KT.disa(T.es);
  for (var c = 0; c < simdi.nc; c++) for (var i = 0; i < simdi.n0; i++) assert.strictEqual(KT.al(T.es, i, c), once.k[c][i] < 0 ? null : once.d[c][once.k[c][i]], 'geri alınmadı: ' + T.es.H[c]);
});

/* ---- formüllü, tablolu, şablon satırlı küçük çalışma kitabı (elle) ---- */
var NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
function kucukKitap() {
  var is = function (ref, t, s) { return '<c r="' + ref + '"' + (s ? ' s="' + s + '"' : '') + ' t="inlineStr"><is><t>' + t + '</t></is></c>'; };
  var sayfa = '<?xml version="1.0" encoding="UTF-8"?><worksheet ' + NS + '><dimension ref="A1:D5"/><sheetData>' +
    '<row r="1">' + is('A1', 'UYDURMA TABLO') + '</row>' +
    '<row r="2" spans="1:4">' + is('A2', 'AD') + is('B2', 'TUTAR') + is('C2', 'İKİ KATI') + is('D2', 'NOT') + '</row>' +
    '<row r="3" spans="1:4">' + is('A3', 'a', 1) + '<c r="B3" s="2"><v>10</v></c><c r="C3" s="3"><f t="shared" ref="C3:C5" si="0">B3*2+$B$3</f><v>30</v></c><c r="D3" s="1"/></row>' +
    '<row r="4" spans="1:4" ht="18" customHeight="1">' + is('A4', 'b', 1) + '<c r="B4" s="2"><v>20</v></c><c r="C4" s="3"><f t="shared" si="0"/><v>50</v></c><c r="D4" s="1"/></row>' +
    '<row r="5" spans="1:4"><c r="A5" s="1"/><c r="C5" s="3"><f t="shared" si="0"/><v>10</v></c></row>' +
    '</sheetData><conditionalFormatting sqref="B3:B4"><cfRule type="expression" priority="1"><formula>$B3&gt;0</formula></cfRule></conditionalFormatting><tableParts count="1"><tablePart r:id="rId1"/></tableParts></worksheet>';
  return X.zip([
    { name: '[Content_Types].xml', data: '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>' },
    { name: 'xl/workbook.xml', data: '<?xml version="1.0"?><workbook ' + NS + '><sheets><sheet name="VERİ" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">VERİ!$A$2:$D$4</definedName></definedNames><calcPr calcId="191028" /></workbook>' },
    { name: 'xl/_rels/workbook.xml.rels', data: '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>' },
    { name: 'xl/worksheets/sheet1.xml', data: sayfa },
    { name: 'xl/worksheets/_rels/sheet1.xml.rels', data: '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/table" Target="../tables/table1.xml"/></Relationships>' },
    { name: 'xl/tables/table1.xml', data: '<?xml version="1.0"?><table xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" id="1" name="T1" displayName="T1" ref="A2:D4"><autoFilter ref="A2:D4"/><tableColumns count="4"><tableColumn id="1" name="AD"/><tableColumn id="2" name="TUTAR"/><tableColumn id="3" name="İKİ KATI"/><tableColumn id="4" name="NOT"/></tableColumns></table>' }
  ]);
}
test('Excel’e yazma: formül hücresine dokunulmaz, şablon satırı doldurulur, yeni satır formülüyle eklenir, tablo aralığı uzar', function () {
  var k = kucukKitap();
  return XT.tabloYaz(ab(k), { sayfa: 'VERİ', sonSatir: 4, deg: { 3: { 2: 15, 3: 999, 4: 'not <yazıldı> & kaldı' } }, yeni: [{ 1: 'c', 2: 30, 4: 'şablon satırına' }, { 1: 'd', 2: 40, 3: 7 }] }).then(function (R) {
    assert.strictEqual(R.eklenen, 2); assert.strictEqual(R.formulAtlandi, 2, 'C3 ve yeni satırın C hücresi');
    var zip = X.readZip(ab(R.bytes));
    return Promise.all([zip.text('xl/worksheets/sheet1.xml'), zip.text('xl/tables/table1.xml'), zip.text('xl/workbook.xml'), X.openWorkbook(ab(R.bytes))]).then(function (r) {
      var s = r[0], satirlar = {};
      assert.ok(s.indexOf('<f t="shared" ref="C3:C5" si="0">B3*2+$B$3</f>') > 0, 'paylaşılan formülün ustası duruyor');
      assert.ok(/<c r="C5" s="3"><f t="shared" si="0"\/>/.test(s), 'şablon satırının formülü duruyor');
      assert.ok(s.indexOf('<c r="C6" s="3"><f>B6*2+$B$3</f></c>') > 0, 'yeni satırın formülü kaydırılmış: ' + (/<row r="6"[\s\S]*?<\/row>/.exec(s) || [''])[0]);
      assert.ok(/<row r="6" ht="18" customHeight="1">/.test(s), 'yeni satır son veri satırının biçimini alır');
      assert.ok(s.indexOf('not &lt;yazıldı&gt; &amp; kaldı') > 0, 'özel karakterler kaçırılır');
      assert.ok(s.indexOf('<dimension ref="A1:D6"/>') > 0 && s.indexOf('sqref="B3:B6"') > 0, 'boyut ve koşullu biçim aralığı uzadı');
      assert.ok(s.indexOf('</row></sheetData>') > 0 && s.lastIndexOf('<row r="6"') > s.lastIndexOf('<row r="5"'), 'satır sırası');
      assert.ok(r[1].indexOf('ref="A2:D6"') > 0 && r[1].indexOf('<autoFilter ref="A2:D6"/>') > 0, 'tablo aralığı');
      assert.ok(r[2].indexOf('fullCalcOnLoad="1"') > 0 && r[2].indexOf('VERİ!$A$2:$D$6') > 0, 'yeniden hesaplama ve tanımlı ad');
      return r[3].eachRow('VERİ', { minRow: 3, f: true }, function (rn, c, f) { satirlar[rn] = { c: c, f: f }; }).then(function () {
        assert.strictEqual(satirlar[3].c[2], 15); assert.strictEqual(satirlar[3].c[4], 'not <yazıldı> & kaldı'); assert.strictEqual(satirlar[3].c[3], 30, 'formülün eski sonucu yerinde');
        assert.strictEqual(satirlar[4].c[2], 20, 'dokunulmayan satır');
        assert.strictEqual(satirlar[5].c[1], 'c'); assert.strictEqual(satirlar[5].c[2], 30); assert.strictEqual(satirlar[5].c[4], 'şablon satırına'); assert.ok(satirlar[5].f[3]);
        assert.strictEqual(satirlar[6].c[1], 'd'); assert.strictEqual(satirlar[6].c[2], 40); assert.ok(satirlar[6].f && satirlar[6].f[3]);
      });
    });
  });
});

test('Excel’e yazma: değişiklik yokken dosya bozulmadan yeniden üretilir; olmayan sayfa hata verir', function () {
  var k = kucukKitap();
  return XT.tabloYaz(ab(k), { sayfa: 'VERİ', sonSatir: 4, deg: {}, yeni: [] }).then(function (R) {
    assert.strictEqual(R.degisen, 0);
    return X.readZip(ab(R.bytes)).text('xl/worksheets/sheet1.xml').then(function (s) { assert.ok(s.indexOf('<dimension ref="A1:D5"/>') > 0 && s.indexOf('sqref="B3:B4"') > 0 && s.indexOf('<row r="6"') < 0); });
  }).then(function () {
    return XT.tabloYaz(ab(k), { sayfa: 'YOK', sonSatir: 4, deg: {}, yeni: [] }).then(function () { assert.fail('hata bekleniyordu'); }, function (e) { assert.ok(/sayfası yok/.test(e.message)); });
  });
});

(function calistir(i) {
  if (i >= testler.length) { console.log('Koordinasyon kayıt tabloları (koor-tablo.js) testleri: ' + gecen + ' / ' + testler.length + ' geçti'); if (gecen !== testler.length) process.exit(1); return; }
  var t = testler[i];
  Promise.resolve().then(t[1]).then(function () { gecen++; console.log('  ✓ ' + t[0]); }, function (e) { console.log('  ✗ ' + t[0] + '\n    ' + ((e && e.message) || e)); })
    .then(function () { calistir(i + 1); });
})(0);
