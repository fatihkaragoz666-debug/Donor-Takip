/* Koordinasyon kayıt tabloları (js/koor-tablo.js) ve Excel'e geri yazma (XLSXTablo.tabloYaz) testleri.
 * Yalnız uydurma veri kullanılır (tests/gm-ornek.js ve bu dosyada elle kurulan küçük çalışma kitabı).
 * Çalıştırma: node tests/koor-tablo.test.js
 */
'use strict';
var assert = require('assert');
var path = require('path');
global.window = global;
var W = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'www', 'js');
['defaults', 'logic', 'tckn', 'xlsx-io', 'xlsx-tablo', 'harcama', 'eslesme', 'gm', 'koor-tablo'].forEach(function (f) { require(path.join(W, f + '.js')); });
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
  // tutar: sıfır yazılamaz; eksi tutar (iade / düzeltme: kaynak dosyalarda vardır) uyarıyla, onaylanarak yazılır
  var M = {}; M[KT.C(T.mali, 'tutar')] = 0; assert.ok(/sıfır olamaz/.test(KT.denetle(T.mali, 0, M, BUGUN).hata.join()));
  M[KT.C(T.mali, 'tutar')] = -5; var eksi = KT.denetle(T.mali, 0, M, BUGUN); assert.strictEqual(eksi.hata.length, 0); assert.ok(/eksi/.test(eksi.uyari.join()));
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

/* ---- Mihmandarlık'ın kendi çalışma kitabı biçimi: ANA SAYFA, tekrarlanan başlıklar, kimlik no, hazır satır ---- */
function anaSayfaKitap() {
  var Hh = ['SIRA NO', 'HASTA TÜRÜ ', 'BAĞIŞÇI KİMLİK NO ', 'T00 BARKOD', 'BAĞIŞÇI ADI SOYADI', 'HASTA KODU', 'YÖNTEM', 'TALEBİN GELDİĞİ TARİH', 'TALEP ÇEŞİDİ', 'SÜRECİ TAKİP EDEN KHBM', 'TOPLAMA (AFEREZ) MERKEZİ ', 'SK TARİHİ', 'SK GİDİLDİ Mİ?',
    'İPTAL/ ERTELEME/VAZGEÇME', 'İPTAL/ERTELEME/VAZGEÇME NEDENİ', 'REVİZE SK TARİHİ ', 'REVİZE SK GİDİLDİ Mİ?', 'İPTAL/ ERTELEME/VAZGEÇME', 'İPTAL/ERTELEME/VAZGEÇME NEDENİ', 'SAĞLIK DEĞERLENDİRME SONUCU', 'IDM TEKRARI', 'NAKİL MERKEZİ', 'HALK SAĞLIĞI', 'KIZILAY',
    'GCSF BAŞL. TARİHİ ', 'ÜRÜN TOPLAMA TARİHİ ', 'ERTELEME/İPTAL', 'ERTELEME/İPTAL NEDENİ', 'REVİZE ÜRÜN TOPLAMA TARİHİ', 'ERTELEME/İPTAL', 'ÜRÜN TAŞIMA PLANI YAPILDI', 'ÜRÜN TAŞIMA TARİHİ', '1.KURYE', 'NAKİL MERKEZİ İLİ ', 'TESLİM NAKİL MERKEZİ ', 'TOPLAMA DURUMU', 'TESLİM TARİHİ', 'TESLİM DURUMU ', 'NOTLAR'];
  var N = Hh.length, bos = function () { var r = []; for (var i = 0; i < N; i++) r.push(''); return r; }, rows = [['UYDURMA TAKİP DOSYASI'], Hh], t = BUGUN;
  var satir = function (o) { var r = bos(); Object.keys(o).forEach(function (h) { var c = Hh.indexOf(h); if (c < 0) throw new Error('başlık yok: ' + h); r[c] = o[h]; }); return r; };
  // 1: teslim edilmiş · 2: bu hafta toplaması planlı, taşıma planı yok · 3: toplaması iptal · 4: sağlık kontrolü bekliyor
  rows.push(satir({ 'SIRA NO': 1, 'BAĞIŞÇI KİMLİK NO ': 11111111110, 'T00 BARKOD': 'T00770000001', 'BAĞIŞÇI ADI SOYADI': 'UYDURMA ANA BİR', 'HASTA KODU': 'UYD-A1', 'YÖNTEM': 'PERİFERİK', 'TALEBİN GELDİĞİ TARİH': t - 60, 'TALEP ÇEŞİDİ': 'TÜM SÜREÇ', 'SÜRECİ TAKİP EDEN KHBM': 'EGE KHBM', 'SK TARİHİ': t - 40, 'SK GİDİLDİ Mİ?': 'EVET', 'REVİZE SK TARİHİ ': t - 40, 'SAĞLIK DEĞERLENDİRME SONUCU': 'UYGUN', 'NAKİL MERKEZİ': 'VAR', 'ÜRÜN TOPLAMA TARİHİ ': t - 10, 'ÜRÜN TAŞIMA PLANI YAPILDI': 'EVET', 'ÜRÜN TAŞIMA TARİHİ': t - 10, '1.KURYE': 'UYDURMA KURYE', 'NAKİL MERKEZİ İLİ ': 'UYDURMA İL', 'TOPLAMA DURUMU': 'TOPLANDI', 'TESLİM TARİHİ': t - 10, 'TESLİM DURUMU ': 'TESLİM EDİLDİ' }));
  rows.push(satir({ 'SIRA NO': 2, 'BAĞIŞÇI KİMLİK NO ': 22222222220, 'T00 BARKOD': 'T00770000002', 'BAĞIŞÇI ADI SOYADI': 'UYDURMA ANA İKİ', 'HASTA KODU': 'UYD-A2', 'YÖNTEM': 'PERİFERİK', 'TALEBİN GELDİĞİ TARİH': t - 30, 'TALEP ÇEŞİDİ': 'TÜM SÜREÇ', 'SÜRECİ TAKİP EDEN KHBM': 'ORTA ANADOLU KHBM', 'SK TARİHİ': t - 12, 'SK GİDİLDİ Mİ?': 'EVET', 'REVİZE SK TARİHİ ': t - 12, 'SAĞLIK DEĞERLENDİRME SONUCU': 'UYGUN', 'ÜRÜN TOPLAMA TARİHİ ': t + 1 }));
  rows.push(satir({ 'SIRA NO': 3, 'T00 BARKOD': 'T00770000003', 'BAĞIŞÇI ADI SOYADI': 'UYDURMA ANA ÜÇ', 'HASTA KODU': 'UYD-A2', 'YÖNTEM': 'KEMİK İLİĞİ', 'TALEBİN GELDİĞİ TARİH': t - 25, 'TALEP ÇEŞİDİ': 'TÜM SÜREÇ', 'SÜRECİ TAKİP EDEN KHBM': 'EGE KHBM', 'SK TARİHİ': t - 9, 'SK GİDİLDİ Mİ?': 'EVET', 'REVİZE SK TARİHİ ': t - 9, 'SAĞLIK DEĞERLENDİRME SONUCU': 'UYGUN', 'ÜRÜN TOPLAMA TARİHİ ': t + 2, 'ERTELEME/İPTAL': 'iptal ', 'ERTELEME/İPTAL NEDENİ': 'HASTA KAYNAKLI' }));
  rows.push(satir({ 'SIRA NO': 4, 'T00 BARKOD': 'T00770000004', 'BAĞIŞÇI ADI SOYADI': 'UYDURMA ANA DÖRT', 'HASTA KODU': 'UYD-A4', 'YÖNTEM': 'PERİFERİK', 'TALEBİN GELDİĞİ TARİH': t - 5, 'TALEP ÇEŞİDİ': 'TÜM SÜREÇ', 'SÜRECİ TAKİP EDEN KHBM': 'AVRUPA KHBM', 'SK TARİHİ': t + 3, 'SK GİDİLDİ Mİ?': 'BEKLİYOR', 'İPTAL/ ERTELEME/VAZGEÇME': '', 'REVİZE SK TARİHİ ': t + 3 }));
  rows.push(satir({ 'TALEP ÇEŞİDİ': 'TÜM SÜREÇ', 'SK GİDİLDİ Mİ?': 'BEKLİYOR' }));   // hazır satır: yalnız varsayılan değerler
  var b = X.buildXlsx([{ name: 'ANA SAYFA', cols: Hh.map(function () { return 14; }), rows: rows }, { name: 'LİSTE', cols: [14], rows: [['İL'], ['UYDURMA İL']] }]);
  return b instanceof Uint8Array ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b;
}
var TA = null;
test('Mihmandarlık çalışma kitabı (ANA SAYFA): tekrarlanan başlıklar ayrılır, kimlik no sütuna girmez (T.tc’de), hazır satır kayıt sayılmaz', function () {
  var buf = anaSayfaKitap();
  return X.openWorkbook(buf).then(function (wb) {
    assert.strictEqual(GM.tani(wb.sheetNames), null, 'sayfa adından tanınmaz; başlıklarla doğrulanır');
    return KT.oku(wb, 'mih', { dosya: 'takip.xlsx' }).then(function (T0) {
      TA = T0;
      assert.strictEqual(TA.sayfa, 'ANA SAYFA'); assert.strictEqual(TA.bas, 2); assert.strictEqual(TA.n, 4); assert.strictEqual(TA.sonSatir, 6);
      ['SK İPTAL/ERTELEME/VAZGEÇME', 'SK İPTAL/ERTELEME/VAZGEÇME NEDENİ', 'REVİZE SK İPTAL/ERTELEME/VAZGEÇME', 'ÜRÜN TOPLAMA ERTELEME/İPTAL', 'ÜRÜN TOPLAMA ERTELEME/İPTAL NEDENİ', 'REVİZE ÜRÜN TOPLAMA ERTELEME/İPTAL', 'NUMUNE TESLİMİ - NAKİL MERKEZİ', 'NUMUNE TESLİMİ - KIZILAY']
        .forEach(function (h) { assert.ok(TA.H.indexOf(h) >= 0, 'başlık ayrılmadı: ' + h); });
      assert.ok(TA.H.indexOf('NAKİL MERKEZİ İLİ') >= 0 && TA.H.indexOf('1.KURYE') >= 0 && KT.C(TA, 'kurye') >= 0 && KT.C(TA, 'gcsf') >= 0 && KT.C(TA, 'tie') >= 0 && KT.C(TA, 'nmIl') >= 0);
      var ck = TA.H.indexOf('BAĞIŞÇI KİMLİK NO');
      assert.ok(ck >= 0 && KT.gizliMi(TA, ck) && TA.d[ck].length === 0, 'kimlik no tabloya okunmamalı');
      assert.deepStrictEqual(TA.tc, ['11111111110', '22222222220', '', '']); assert.deepStrictEqual(KT.disa(TA).tc, TA.tc); assert.ok(JSON.stringify([TA.k, TA.d]).indexOf('1111111111') < 0, 'kimlik no sütun değerlerinde');
      assert.ok(KT.alanlar(TA).some(function (b) { return b.alan.some(function (a) { return a.gizli; }); }));
      assert.deepStrictEqual(Object.keys(TA.hz), ['7'], 'hazır satır'); var vs = KT.yeniVarsayilan(TA);
      assert.strictEqual(vs[KT.C(TA, 'cesit')], 'TÜM SÜREÇ'); assert.strictEqual(vs[KT.C(TA, 'skg')], 'BEKLİYOR');
      // Türkiye istatistikleri: tablo, okuyucuya bilinen sayfa adı ve bilinen başlıklarla verilir
      return KT.gmVeri(TA, wb, null).then(function (D) {
        assert.strictEqual(D.n, 4);
        var R = GM.model({ es: null, mih: D, mali: null }, null, null, BUGUN);
        assert.strictEqual(R.mih.T.top, 1, 'toplanan'); assert.strictEqual(R.mih.T.tasima, 1); assert.strictEqual(R.mih.T.topIptal, 1, 'toplama iptali (“iptal ” yazımıyla)');
      });
    });
  });
});

test('Mihmandarlık: haftalık plan, donör kartı adımları, arşiv ve aynı hastanın kayıtları', function () {
  var O = KT.mihOlaylar(TA, BUGUN - 1, BUGUN + 6), ozet = O.map(function (e) { return e.tip + ':' + KT.alan(TA, e.i, 'no') + (e.plansiz ? ':plansız' : ''); }).join(' ');
  assert.strictEqual(ozet, 'top:2:plansız sk:4', 'iptal edilen toplama (3) plana girmez: ' + ozet);
  assert.strictEqual(KT.mihOlaylar(TA, BUGUN - 1, BUGUN + 6, GM.bolgeIdx('AVRUPA')).length, 1);
  assert.strictEqual(KT.mihOlaylar(TA, BUGUN - 10, BUGUN - 10).map(function (e) { return e.tip + ':' + e.durum; }).join(' '), 'top:tamam tas:tamam', 'teslim günü taşıma günüyle aynıysa tek iş');
  var A = {}; KT.mihAdimlar(TA, 2, BUGUN).forEach(function (d) { A[d.k] = d; });
  assert.strictEqual(A.top.durum, 'sorun'); assert.ok(/İptal/i.test(A.top.alt) && /Hasta Kaynaklı/i.test(A.top.alt)); assert.strictEqual(A.sk.durum, 'tamam'); assert.strictEqual(A.teslim.durum, 'yok');
  var B4 = {}; KT.mihAdimlar(TA, 3, BUGUN).forEach(function (d) { B4[d.k] = d; }); assert.strictEqual(B4.sk.durum, 'bekliyor'); assert.strictEqual(B4.sds.durum, 'yok');
  var bol = KT.alanlar(TA); assert.strictEqual(bol[A.top.bolum].ad, 'Ürün toplama'); assert.strictEqual(bol[A.sk.bolum].ad, 'Sağlık kontrolü'); assert.strictEqual(bol[A.tas.bolum].ad, 'Ürün taşıma');
  assert.deepStrictEqual(KT.liste(TA, { arsiv: false }, BUGUN).sort(), [1, 3], 'süreci süren iş emirleri'); assert.deepStrictEqual(KT.liste(TA, { arsiv: true }, BUGUN).sort(), [0, 2], 'arşiv');
  assert.deepStrictEqual(KT.ayniOlan(TA, 1, 'hasta'), [2]); assert.deepStrictEqual(KT.ayniOlan(TA, 0, 'barkod'), []);
});

test('Mihmandarlık: yeni iş emri hazır satıra yazılır; kimlik no sütununa dokunulmaz', function () {
  var buf = anaSayfaKitap(), C = function (a) { return KT.C(TA, a); }, Y = Object.assign({}, KT.yeniVarsayilan(TA));
  Y[C('barkod')] = 'T00770000005'; Y[C('ad')] = 'UYDURMA ANA BEŞ'; Y[C('bolge')] = 'EGE KHBM'; Y[C('talep')] = BUGUN; Y[C('skg')] = null;   // hazır “BEKLİYOR” silindi
  var V = {}; V[C('tie')] = 'ERTELEME'; V[C('rtop')] = BUGUN + 9; V[TA.H.indexOf('BAĞIŞÇI KİMLİK NO')] = 999;
  var r = KT.kaydet(TA, 1, V), y = KT.kaydet(TA, -1, Y);
  assert.strictEqual(r.degisen, 2, 'kimlik no yazılmaz'); assert.strictEqual(KT.satir(TA, y.i), 7); assert.strictEqual(KT.durum(TA, 1, BUGUN)[0], 'Toplama planlı', 'revize tarihle yeniden planlı');
  var yz = KT.yazim(TA); assert.strictEqual(yz.yeni[0][C('skg') + 1], null, 'silinen hazır değer boşaltılır'); assert.strictEqual(yz.yeni[0][C('cesit') + 1], 'TÜM SÜREÇ');
  return XT.tabloYaz(buf, yz).then(function (R) {
    return X.openWorkbook(ab(R.bytes)).then(function (wb) {
      var kim = {}, ck = TA.H.indexOf('BAĞIŞÇI KİMLİK NO') + 1;
      return wb.eachRow('ANA SAYFA', { minRow: 3 }, function (rn, c) { kim[rn] = c[ck]; }).then(function () { return KT.oku(wb, 'mih', {}); }).then(function (T3) {
        assert.strictEqual(kim[3], 11111111110, 'dosyadaki kimlik no yerinde'); assert.strictEqual(kim[4], 22222222220); assert.strictEqual(kim[7], undefined);
        assert.strictEqual(T3.n, 5); assert.strictEqual(Object.keys(T3.hz).length, 0, 'hazır satır kayda dönüştü');
        for (var i = 0; i < T3.n; i++) for (var c = 0; c < T3.nc; c++) assert.strictEqual(KT.al(T3, i, c), KT.al(TA, i, c), 'satır ' + i + ' · ' + T3.H[c]);
      });
    });
  });
});

test('Mihmandarlık planlama: bütün bölgelerin personeli LİSTE sayfasından, haftalık ürün taşıma ve personel ataması', function () {
  return X.openWorkbook(O.mih).then(function (wb) { return KT.oku(wb, 'mih', {}); }).then(function (Tp) {
    assert.strictEqual(Tp.per.length, 11, 'LİSTE sayfasındaki personel');
    var P = KT.mihPersonel(Tp), ad = P.map(function (p) { return p.ad; });
    assert.strictEqual(P.length, 11); assert.ok(ad.indexOf('UYDURMA PERSONEL A') >= 0 && ad.indexOf('UYDURMA PERSONEL B') >= 0, 'hiç görev almamış personel de listede');
    assert.ok(P.every(function (p) { return !!p.bolge; }) && P.filter(function (p) { return p.bolge === 'FİRMA'; }).length === 1);
    for (var q = 1; q < P.length; q++) assert.ok(P[q - 1].bolge.localeCompare(P[q].bolge, 'tr') <= 0, 'bölgeye göre sıralı');
    assert.ok(JSON.stringify(KT.disa(Tp)).indexOf('UYDURMA PERSONEL B') > 0, 'personel listesi tabloyla saklanır');
    // toplaması bu haftaya düşen, taşıma tarihi girilmemiş bir iş emri: plana toplama gününde girer
    var C = function (a) { return KT.C(Tp, a); }, hb = DT.weekStart(BUGUN), V = {}, i0 = -1, j;
    for (j = 0; j < Tp.n; j++) if (KT.durum(Tp, j, BUGUN)[2] === 'surec' && KT.alan(Tp, j, 'tast') == null && KT.mihPlan(Tp, j) != null) { i0 = j; break; }
    assert.ok(i0 >= 0, 'uydurma veride planlı toplama yok');
    V[C('top')] = hb + 2; V[C('rtop')] = null; V[C('tie')] = null; V[C('rtie')] = null; KT.kaydet(Tp, i0, V);
    var L = KT.mihTasimalar(Tp, hb, hb + 6), e = L.filter(function (x) { return x.i === i0; })[0];
    assert.ok(e && e.gun === hb + 2 && !e.tarihli && e.atanan === 0, 'taşıma tarihi yokken toplama gününde');
    var once = (KT.mihGorevler(Tp, hb, hb + 6)[KT.adAnahtar('UYDURMA PERSONEL A')] || []).length;
    var r = KT.mihAta(Tp, i0, { tast: hb + 3, kurye: 'UYDURMA PERSONEL A', kurye2: 'UYDURMA KURYE 2', vasita: 'KARAYOLU' });
    assert.ok(r.degisen >= 4, 'tarih, iki kurye, vasıta'); assert.strictEqual(KT.alan(Tp, i0, 'tasPlan'), 'EVET'); assert.strictEqual(KT.alan(Tp, i0, 'kBolge'), P.filter(function (p) { return p.ad === 'UYDURMA PERSONEL A'; })[0].bolge, 'BÖLGE ADI 1. kuryenin bölgesi');
    var G = KT.mihGorevler(Tp, hb, hb + 6), g = G[KT.adAnahtar('uydurma personel a')];
    assert.strictEqual(g.length, once + 1); assert.ok(g.some(function (x) { return x.i === i0 && x.gun === hb + 3 && x.rol === 1; }));
    assert.ok(G[KT.adAnahtar('UYDURMA KURYE 2')].some(function (x) { return x.i === i0 && x.rol === 2; }));
    e = KT.mihTasimalar(Tp, hb, hb + 6).filter(function (x) { return x.i === i0; })[0];
    assert.ok(e.tarihli && e.gun === hb + 3 && e.atanan === 2);
    KT.mihAta(Tp, i0, { kurye: null, kurye2: null });
    assert.strictEqual(KT.alan(Tp, i0, 'kurye'), null); assert.strictEqual(KT.alan(Tp, i0, 'tast'), hb + 3, 'tarih yerinde'); assert.strictEqual(KT.alan(Tp, i0, 'tasPlan'), 'EVET', 'tarih varken plan sürer');
    KT.mihAta(Tp, i0, { tast: null }); assert.strictEqual(KT.alan(Tp, i0, 'tasPlan'), null, 'atama tümüyle kalkınca plan işareti de kalkar');
  });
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

test('Excel’e yazma: izin verilen sütunda formülün yerine elle değer geçer; ustası giden paylaşılan formül bağlı hücrelere açık yazılır', function () {
  var k = kucukKitap();
  return XT.tabloYaz(ab(k), { sayfa: 'VERİ', sonSatir: 4, deg: { 3: { 3: 99 } }, yeni: [{ 1: 'c', 3: 55 }], ustune: { 3: 1 } }).then(function (R) {
    assert.strictEqual(R.formulAtlandi, 0);
    return X.readZip(ab(R.bytes)).text('xl/worksheets/sheet1.xml').then(function (s) {
      assert.ok(s.indexOf('<c r="C3" s="3"><v>99</v></c>') > 0, 'C3 değer oldu');
      assert.ok(s.indexOf('<f>B4*2+$B$3</f>') > 0, 'C4 formülü açık yazıldı: ' + (/<row r="4"[\s\S]*?<\/row>/.exec(s) || [''])[0]);
      assert.ok(s.indexOf('<c r="C5" s="3"><v>55</v></c>') > 0, 'yeni kayıtta elle değer formülün yerine geçti');
      assert.ok(s.indexOf('t="shared"') < 0, 'bağlı paylaşılan formül kalmadı');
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
