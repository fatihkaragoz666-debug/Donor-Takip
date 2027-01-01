/* Koordinasyon · Eşleşme çalışma masası (js/koor-es.js) testleri: bağışçı sorgulama, bekleyenler, devam etmeyenler, izin yazıları.
 * Yalnız uydurma veri kullanılır (tests/gm-ornek.js ve bu dosyada elle kurulan küçük tablo).
 * Çalıştırma: node tests/koor-es.test.js
 */
'use strict';
var assert = require('assert');
var path = require('path');
global.window = global;
var W = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'www', 'js');
['defaults', 'logic', 'tckn', 'xlsx-io', 'xlsx-tablo', 'harcama', 'eslesme', 'gm', 'koor-tablo', 'koor-es'].forEach(function (f) { require(path.join(W, f + '.js')); });
var DT = global.DT, X = global.XLSXIO, GM = global.GM, KT = global.KT, KE = global.KE;
var BUGUN = DT.serial(2026, 12, 17), O = require('./gm-ornek.js')(DT, X, BUGUN), B = O.b;

var testler = [], gecen = 0;
function test(ad, fn) { testler.push([ad, fn]); }
var ab = function (u8) { return u8.buffer ? u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) : u8; };
var EH = ['Kayıt No', 'Bağışçı Unit No', 'Cinsiyet', 'Doğum Yılı', 'Nüfusa Kayıtlı İl', 'Bağışta Bulunulan il', 'Bağışta Bulunulan KHBM', 'Devir Durumu', 'Devir Yapılan KHBM', 'Devir Tarihi', 'Hasta Kodu', 'Hasta Türü',
  'Talep Tarihi', 'Konfirmasyon Numunesi Durumu', 'Konfirmasyon Numunesi Alım Tarihi', 'Konfirmasyon Numunesi Teslim Tarihi', 'Durum Nedenleri', 'Durum Tarih', 'Vazgeçme / Sistem İnaktivasyon Nedeni',
  'Vazgeçme / Sistem İnaktivasyon Durumu', 'Notlar'];
// küçük tablo: her satır bir durumu dener (bütün değerler uydurmadır)
function kucuk() {
  var t = BUGUN, s = function (o) {
    return [o.no, o.unit, 'Kadın', 1990, 'UYDURMA İL', 'UYDURMA İL', o.bolge || 'EGE KHBM', o.devir ? 'Devir' : 'Devredilmedi', o.devir || '', o.devir ? o.talep + 1 : '', o.hasta || 'UYD-H-' + o.no, 'T.C. Vatandaşı',
      o.talep, o.nd || '', o.alim == null ? '' : o.alim, o.teslim == null ? '' : o.teslim, o.durum || '', o.dt == null ? '' : o.dt, o.neden || '', o.red || '', o.not || ''];
  };
  var R = [['UYDURMA EŞLEŞME TABLOSU'], [''], ['Deneme verisi'], EH,
    s({ no: 1, unit: 'T00UYD000001', talep: t - 10, nd: 'Bekliyor' }),
    s({ no: 2, unit: 'T00UYD000002', talep: t - 20, nd: 'Alındı', alim: t - 5 }),
    s({ no: 3, unit: 'T00UYD000003', talep: t - 60, nd: 'Alındı', alim: t - 50, teslim: t - 40 }),
    s({ no: 4, unit: 'T00UYD000004', talep: t - 30, nd: 'Alındı', alim: t - 20, durum: 'DTL Teslim Edildi', dt: t - 7 }),
    s({ no: 5, unit: 'T00UYD000005', talep: t - 15, nd: 'Alınmadı' }),
    s({ no: 6, unit: 'T00UYD000006', talep: t - 90, nd: 'Alınmadı', durum: 'Bağışçı Vazgeçti', dt: t - 80, neden: 'Aile Baskısı', red: 'Kalıcı Red', bolge: 'ORTA ANADOLU KHBM' }),
    s({ no: 7, unit: 'T00UYD000007', talep: t - 500, durum: 'Sistem İnaktivasyonu', dt: t - 400, neden: 'Ulaşılamadı', red: 'Geçici Red' }),
    s({ no: 8, unit: 'T00UYD000001', talep: t - 700, nd: 'Alındı', alim: t - 690, teslim: t - 685, durum: 'Nakil', dt: t - 600, hasta: 'UYD-H-ESKI' }),
    s({ no: 9, unit: 'T00UYD000009', talep: t - 3, nd: 'Bekliyor', devir: 'ORTA ANADOLU KHBM' }),
    s({ no: 10, unit: 'T00 UYD 000 010', talep: t - 2 }),
    s({ no: 11, unit: 'T00UYD000011', talep: t - 45, nd: 'Alınmadı', durum: 'Bağışçı Kaynaklı İptal', dt: t - 44, neden: 'Aile Baskısı', red: 'Geçici Red', bolge: 'ORTA ANADOLU KHBM' })];
  var b = X.buildXlsx([{ name: 'ANA TABLO', cols: EH.map(function () { return 14; }), rows: R }]);
  return X.openWorkbook(ab(b)).then(function (wb) { return KT.oku(wb, 'es', { dosya: 'kucuk.xlsx' }); });
}
var T = null, TK = null, kayitNo = function (Tx, no) { for (var i = 0; i < Tx.n; i++) if (+KT.alan(Tx, i, 'no') === no) return i; return -1; };
var OA = GM.BOLGE.filter(function (b) { return b.ad === 'Orta Anadolu'; })[0], EGE = GM.BOLGE.filter(function (b) { return b.ad === 'Ege'; })[0];

test('aşamalar: uydurma Türkiye tablosunda bekleyen ve devam etmeyen sayıları istatistikle aynı', function () {
  return X.openWorkbook(O.es).then(function (wb) { return KT.oku(wb, 'es', { dosya: 'es.xlsx' }); }).then(function (t) {
    T = t;
    var R = KE.bekleyen(T, BUGUN, {}), g = {}; R.gruplar.forEach(function (x) { g[x.k] = x.n; });
    assert.strictEqual(g.numune, B.es.bekN); assert.strictEqual(g.teslim, B.es.bekT); assert.strictEqual(g.sonuc, undefined, '“sonuç bekleyen” grubu yok');
    assert.deepStrictEqual(R.gruplar.map(function (x) { return x.k; }), ['numune', 'teslim', 'girilmemis']); assert.strictEqual(R.toplam, g.numune + g.teslim + g.girilmemis);
    var D = KE.devam(T, BUGUN, {});
    assert.strictEqual(D.n, B.es.vaz + B.es.inak); assert.strictEqual(D.kalici + D.gecici, D.n);
    var o = KE.ozet(T, BUGUN);
    assert.strictEqual(o.n, B.es.n); assert.strictEqual(o.bek, R.toplam); assert.strictEqual(o.devam, D.n); assert.strictEqual(o.bagisci, KE.bagisciSay(T, BUGUN));
    // DTL’ye teslim edilmiş, sonucu girilmemiş kayıtlar bekleyen sayılmaz; ayrı aşamadadır
    assert.strictEqual(o.say[KE.ASAMA.map(function (x) { return x.k; }).indexOf('dtl')], B.es.sonucYok);
    // kategoriler KT.durum ile uyumlu: açık = bekleyen + süreçte; vaz / inak = devam etmeyen
    for (var i = 0; i < T.n; i++) {
      var kt = KT.durum(T, i, BUGUN)[2], ke = KE.durum(T, i, BUGUN).asama;
      assert.strictEqual(kt === 'acik', ke.grup === 'bek' || ke.grup === 'surec', 'kayıt ' + i + ': ' + kt + ' / ' + ke.k);
      assert.strictEqual(kt === 'vaz' || kt === 'inak', ke.grup === 'devam', 'kayıt ' + i);
    }
  });
});

test('aşamalar: küçük tabloda her durum doğru aşamaya düşer, bekleme günü doğru tarihten sayılır', function () {
  return kucuk().then(function (t) {
    TK = t;
    var d = function (no) { return KE.durum(TK, kayitNo(TK, no), BUGUN); };
    assert.strictEqual(d(1).asama.k, 'numune'); assert.strictEqual(d(1).gun, 10);
    assert.strictEqual(d(2).asama.k, 'teslim'); assert.strictEqual(d(2).gun, 5, 'alım tarihinden');
    assert.strictEqual(d(3).asama.k, 'dtl', 'DTL’ye teslim edilmiş, sonucu girilmemiş: bekleyen değil'); assert.strictEqual(d(3).gun, null); assert.strictEqual(d(3).ad, 'DTL teslim edildi'); assert.strictEqual(d(3).asama.grup, 'surec');
    assert.strictEqual(d(4).asama.k, 'dtl', '“DTL Teslim Edildi” kapanış değildir'); assert.strictEqual(d(4).gun, null); assert.strictEqual(d(4).ad, 'DTL Teslim Edildi');
    assert.strictEqual(d(5).asama.k, 'alinmadi', 'numune alınmadı: bekleyen değil'); assert.strictEqual(d(5).ad, 'Numune alınmadı'); assert.strictEqual(d(5).gun, null);
    assert.strictEqual(d(10).asama.k, 'girilmemis', 'numune durumu boş'); assert.strictEqual(d(10).gun, 2);
    assert.strictEqual(d(6).asama.k, 'vaz'); assert.strictEqual(d(6).ad, 'Vazgeçme', 'tablodaki üç ad tek başlıktır'); assert.strictEqual(d(11).ad, 'Vazgeçme'); assert.strictEqual(d(6).gun, null);
    assert.strictEqual(d(7).asama.k, 'inak'); assert.strictEqual(d(8).asama.k, 'nakil'); assert.strictEqual(d(11).asama.k, 'vaz');
    var R = KE.bekleyen(TK, BUGUN, {}), g = {}; R.gruplar.forEach(function (x) { g[x.k] = x.L.map(function (z) { return +KT.alan(TK, z[0], 'no'); }); });
    assert.deepStrictEqual(g.numune, [1, 9], 'en eski üstte'); assert.deepStrictEqual(g.teslim, [2]); assert.deepStrictEqual(g.girilmemis, [10]);
    assert.strictEqual(g.sonuc, undefined); assert.strictEqual(R.toplam, 4, 'numunesi alınmayan (5) ve DTL’ye teslim edilenler (3, 4) bekleyenlerde yok'); assert.strictEqual(R.enEski, 10); assert.strictEqual(R.uzun, 0);
    assert.strictEqual(KE.bekleyen(TK, BUGUN, { min: 5 }).toplam, 2);
  });
});

test('bölge: devredilen kayıt devir yapılan bölgede izlenir; bölge süzgeci buna göre çalışır', function () {
  var i9 = kayitNo(TK, 9), b = KE.bolge(TK, i9, BUGUN);
  assert.strictEqual(b.i, OA.i); assert.strictEqual(b.ad, 'Orta Anadolu'); assert.strictEqual(b.devir, true);
  assert.strictEqual(KE.bolge(TK, kayitNo(TK, 1), BUGUN).i, EGE.i);
  var oa = KE.bekleyen(TK, BUGUN, { bolge: OA.i }), ege = KE.bekleyen(TK, BUGUN, { bolge: EGE.i });
  assert.strictEqual(oa.toplam, 1); assert.strictEqual(ege.toplam, 3);
  assert.strictEqual(oa.bolgeler.length, 2, 'bölge listesi süzgeçten bağımsız'); assert.strictEqual(oa.bolgeler[0].ad, 'Ege'); assert.strictEqual(oa.bolgeler[0].n, 3);
});

test('bağışçı sorgulama: Unit No parçası, boşluklu yazım ve hasta koduyla bulunur; en az 3 karakter', function () {
  assert.strictEqual(KE.ara(TK, '01', BUGUN).yetersiz, true);
  var a = KE.ara(TK, '000001', BUGUN);
  assert.strictEqual(a.L[0].unit, 'T00UYD000001'); assert.strictEqual(a.L[0].n, 2, 'iki eşleşmesi var'); assert.strictEqual(+KT.alan(TK, a.L[0].i, 'no'), 1, 'son talebi gösterir');
  assert.strictEqual(KE.ara(TK, 't00uyd000010', BUGUN).L[0].unit, 'T00 UYD 000 010', 'boşluk ayırmaz');
  assert.strictEqual(KE.ara(TK, 'T00 UYD 000 003', BUGUN).toplam, 1);
  var h = KE.ara(TK, 'uyd-h-eski', BUGUN);
  assert.strictEqual(h.toplam, 1); assert.strictEqual(h.L[0].unit, 'T00UYD000001'); assert.strictEqual(h.L[0].hastaEsi, true);
  assert.strictEqual(KE.ara(TK, 'yokboyle', BUGUN).toplam, 0);
  assert.strictEqual(KE.unitKaydi(TK, 't00uyd000001', BUGUN), kayitNo(TK, 1)); assert.strictEqual(KE.unitKaydi(TK, 'T00YOK', BUGUN), -1);
  var b = KE.ara(T, '7919', BUGUN);
  assert.ok(b.toplam >= 1); assert.strictEqual(b.L[0].unit.slice(-4), '7919', 'sonu uyan önce gelir');
});

test('bağışçı kartı: bütün eşleşmeler yeni talep üstte, adımlar sürece göre', function () {
  var Bg = KE.bagisci(TK, kayitNo(TK, 8), BUGUN);
  assert.strictEqual(Bg.kayit.length, 2); assert.strictEqual(+Bg.kayit[0].no, 1); assert.strictEqual(+Bg.kayit[1].no, 8); assert.strictEqual(Bg.acik, 1);
  var ad = function (no) { return KE.kayit(TK, kayitNo(TK, no), BUGUN).adim.map(function (x) { return x.k + ':' + x.d; }).join(','); };
  // Sonuç adımı yalnız sonuç girilmişse vardır; “sonuç bekleniyor” diye bir adım ya da durum yoktur
  assert.strictEqual(ad(1), 'talep:tamam,numune:simdi,teslim:bekle'); assert.strictEqual(ad(2), 'talep:tamam,numune:tamam,teslim:simdi'); assert.strictEqual(ad(3), 'talep:tamam,numune:tamam,teslim:tamam');
  assert.strictEqual(ad(4), 'talep:tamam,numune:tamam,teslim:tamam'); assert.strictEqual(KE.kayit(TK, kayitNo(TK, 4), BUGUN).adim[2].yazi, 'Teslim edildi');
  // numune alınmadıysa DTL teslim adımı görünmez
  assert.strictEqual(ad(5), 'talep:tamam,numune:yok'); assert.strictEqual(ad(6), 'talep:tamam,numune:yok,sonuc:dur');
  assert.strictEqual(ad(7), 'talep:tamam,numune:atla,teslim:atla,sonuc:dur'); assert.strictEqual(ad(8), 'talep:tamam,numune:tamam,teslim:tamam,sonuc:tamam'); assert.strictEqual(ad(10), 'talep:tamam,numune:bekle,teslim:bekle');
  for (var q = 1; q <= 11; q++) KE.kayit(TK, kayitNo(TK, q === 9 ? 9 : q), BUGUN).adim.forEach(function (x) { assert.ok(!/sonuç bekle/i.test(x.yazi) && !(x.k === 'sonuc' && x.d === 'simdi'), 'kayıt ' + q); });
  var r6 = KE.kayit(TK, kayitNo(TK, 6), BUGUN);
  assert.strictEqual(r6.redTur, 'kalici'); assert.strictEqual(r6.neden, 'Aile Baskısı'); assert.strictEqual(r6.adim[2].yazi, 'Vazgeçme'); assert.strictEqual(r6.adim[2].kisa, 'Vazgeçti');
  assert.strictEqual(KE.kayit(TK, kayitNo(TK, 9), BUGUN).devir.bolge, 'ORTA ANADOLU KHBM');
});

test('durum metni ve bölge hatırlatması: hasta kodu ve not yazılmaz', function () {
  var m = KE.durumMetni(TK, kayitNo(TK, 1), BUGUN, [{ gelis: BUGUN - 3, gonderim: BUGUN - 2 }, { gelis: BUGUN - 1, gonderim: null }]);
  assert.ok(/T00UYD000001/.test(m) && /1\. eşleşme/.test(m) && /2\. eşleşme/.test(m) && /Durum: Nakil/.test(m) && /Numune bekleniyor \(10 gündür\)/.test(m), m);
  assert.ok(/bölgeye gönderildi/.test(m) && /bölgeye gönderilecek/.test(m));
  assert.ok(!/UYD-H/.test(m), 'hasta kodu yok');
  var m3 = KE.durumMetni(TK, kayitNo(TK, 3), BUGUN), m5 = KE.durumMetni(TK, kayitNo(TK, 5), BUGUN);
  assert.ok(/DTL teslim: \d\d\.\d\d\.\d{4}/.test(m3) && !/Durum:/.test(m3) && !/bekleniyor/i.test(m3), 'DTL’ye teslim edilmiş kayıtta “sonuç bekleniyor” yazmaz: ' + m3);
  assert.ok(/Numune: alınmadı/.test(m5) && !/DTL/.test(m5) && !/bekleniyor/i.test(m5), m5);
  var m6 = KE.durumMetni(TK, kayitNo(TK, 6), BUGUN);
  assert.ok(/Numune: alınmadı/.test(m6) && /Kalıcı Red · Aile Baskısı/.test(m6) && /Bölge: Orta Anadolu/.test(m6), m6);
  var b = KE.bekleyenMetin(TK, BUGUN, EGE.i);
  assert.ok(/Ege Bölge Kan Merkezi/.test(b) && /Toplam 3 eşleşme/.test(b) && /Numune bekleyen \(1\)/.test(b) && /T00UYD000002 · talep .* · 5 gündür/.test(b), b);
  assert.ok(!/UYD-H/.test(b) && !/T00UYD000009/.test(b), 'hasta kodu ve başka bölgenin kaydı yok');
  assert.ok(!/T00UYD000003/.test(b) && !/T00UYD000004/.test(b) && !/T00UYD000005/.test(b) && !/Sonuç/.test(b), 'DTL’ye teslim edilen ve numunesi alınmayan kayıt hatırlatmada yok');
  assert.ok(/Numune bekleyen/.test(KE.bekleyenMetin(TK, BUGUN, EGE.i, 1)));
});

test('devam etmeyenler: tür, red, neden, yıl, bölge ve arama süzgeçleri; dağılımlar', function () {
  var D = KE.devam(TK, BUGUN, {});
  assert.strictEqual(D.n, 3); assert.strictEqual(D.kalici, 1); assert.strictEqual(D.gecici, 2);
  assert.deepStrictEqual(D.L.map(function (i) { return +KT.alan(TK, i, 'no'); }), [11, 6, 7], 'yeni durum tarihi üstte');
  assert.deepStrictEqual(D.turler.map(function (x) { return x[0] + ':' + x[1]; }).sort(), ['Sistem İnaktivasyonu:1', 'Vazgeçme:2']);
  assert.strictEqual(KE.devam(TK, BUGUN, { tur: D.turler[0][2] }).n, 2);
  assert.deepStrictEqual(D.nedenler[0].slice(0, 2), ['Aile Baskısı', 2]);
  assert.strictEqual(KE.devam(TK, BUGUN, { red: 'gecici' }).n, 2); assert.strictEqual(KE.devam(TK, BUGUN, { red: 'kalici' }).n, 1);
  assert.strictEqual(KE.devam(TK, BUGUN, { tur: D.turler.filter(function (x) { return x[0] === 'Sistem İnaktivasyonu'; })[0][2] }).n, 1);
  assert.strictEqual(KE.devam(TK, BUGUN, { neden: D.nedenler[0][2] }).n, 2);
  assert.strictEqual(KE.devam(TK, BUGUN, { bolge: OA.i }).n, 2); assert.strictEqual(KE.devam(TK, BUGUN, { bolge: EGE.i }).n, 1);
  var y = DT.year(BUGUN - 400);
  assert.strictEqual(KE.devam(TK, BUGUN, { yil: y }).n, 1); assert.ok(D.yillar.indexOf(y) >= 0);
  assert.strictEqual(KE.devam(TK, BUGUN, { ara: '000011' }).n, 1); assert.strictEqual(KE.devam(TK, BUGUN, { ara: 'uyd-h-6' }).n, 1);
  // tür seçiliyken tür dağılımı tabandan sayılır (düğmelerdeki sayılar değişmez)
  assert.strictEqual(KE.devam(TK, BUGUN, { red: 'kalici' }).turler.length, 2);
});

test('tek başlık Vazgeçme: listede ve aramada öyle görünür; formda kaydın kendi yazılışı korunur, yeni seçimde tablonun terimi yazılır', function () {
  var cD = KT.C(TK, 'durum'), al = function (c) { var r = null; KT.alanlar(TK).forEach(function (b) { b.alan.forEach(function (a) { if (a.c === c) r = a; }); }); return r; };
  var i6 = kayitNo(TK, 6), i11 = kayitNo(TK, 11), sec = function (v) { return KT.secim(TK, al(cD), v); }, vaz = function (v) { return sec(v).filter(function (z) { return z[1] === 'Vazgeçme'; }); };
  assert.ok(!sec(null).some(function (z) { return /Bağışçı/.test(z[1]); })); assert.strictEqual(vaz(null).length, 1);
  assert.strictEqual(vaz(null)[0][0], 'Bağışçı Vazgeçti', 'Excel’deki liste bozulmaz'); assert.strictEqual(vaz('Bağışçı Kaynaklı İptal')[0][0], 'Bağışçı Kaynaklı İptal');
  assert.strictEqual(KT.al(TK, i11, cD), 'Bağışçı Kaynaklı İptal', 'tablodaki değer değişmez');
  [i6, i11].forEach(function (i) { assert.deepStrictEqual(KT.durum(TK, i, BUGUN), ['Vazgeçme', 'p-red', 'vaz']); });
  assert.deepStrictEqual(KT.liste(TK, { kat: 'vaz' }, BUGUN).sort(), [i6, i11].sort());
  // “Bağışçı Kaynaklı İnaktivasyon” da vazgeçmedir (1.0.136’ya kadar inaktivasyon sayılırdı)
  var V = {}; V[cD] = 'Bağışçı Kaynaklı İnaktivasyon'; KT.kaydet(TK, i11, V); assert.strictEqual(KE.durum(TK, i11, BUGUN).asama.k, 'vaz'); assert.strictEqual(KT.durum(TK, i11, BUGUN)[2], 'vaz');
  V = {}; V[cD] = 'Bağışçı Kaynaklı İptal'; KT.kaydet(TK, i11, V);
});

test('bağışçı kaynaklı yazılmış ama nedeni Tıbbi Red olan kayıt Sistem İnaktivasyonu’dur; tablodaki yazı değişmez', function () {
  var cD = KT.C(TK, 'durum'), cN = KT.C(TK, 'neden'), i = kayitNo(TK, 11), al = null, V = {}, INA = 'Sistem İnaktivasyonu', BKI = 'Bağışçı Kaynaklı İnaktivasyon', say = function () { return KE.devam(TK, BUGUN, {}).turler.map(function (x) { return x[0] + ':' + x[1]; }).sort(); };
  KT.alanlar(TK).forEach(function (b) { b.alan.forEach(function (a) { if (a.c === cD) al = a; }); });
  V[cD] = BKI; V[cN] = 'Tıbbi Red'; KT.kaydet(TK, i, V); KT.alanlar(TK).forEach(function (b) { b.alan.forEach(function (a) { if (a.c === cD) al = a; }); });
  assert.strictEqual(KT.al(TK, i, cD), BKI); assert.deepStrictEqual(KT.durum(TK, i, BUGUN).slice(0, 1).concat(KT.durum(TK, i, BUGUN)[2]), [INA, 'inak']);
  assert.strictEqual(KE.durum(TK, i, BUGUN).asama.k, 'inak'); assert.strictEqual(KE.durum(TK, i, BUGUN).ad, INA); assert.deepStrictEqual(say(), ['Sistem İnaktivasyonu:2', 'Vazgeçme:1']);
  assert.ok(KT.liste(TK, { ara: 'sistem inaktivasyonu' }, BUGUN).indexOf(i) >= 0); assert.ok(KT.liste(TK, { ara: 'vazgeçme' }, BUGUN).indexOf(i) < 0); assert.ok(KT.liste(TK, { ara: 'bağışçı kaynaklı' }, BUGUN).indexOf(i) >= 0, 'tablodaki yazılışıyla da bulunur');
  // form: Sistem İnaktivasyonu seçili görünür, değeri tablodaki yazıdır; Vazgeçme ayrı seçenektir
  var S = KT.secim(TK, al, BKI, i), de = function (ad) { return S.filter(function (z) { return z[1] === ad; }).map(function (z) { return z[0]; }); };
  assert.deepStrictEqual(de(INA), [BKI]); assert.deepStrictEqual(de('Vazgeçme'), ['Bağışçı Vazgeçti']); assert.strictEqual(new Set(S.map(function (z) { return z[0]; })).size, S.length);
  // neden değişince görünen sonuç değişmez; neden aynı kalınca tablodaki yazı korunur
  V = {}; V[cD] = BKI; V[cN] = 'Vefat'; KT.sonucKoru(TK, i, V); assert.strictEqual(V[cD], INA); V = {}; V[cD] = BKI; V[cN] = 'Tıbbi Red'; KT.sonucKoru(TK, i, V); assert.strictEqual(V[cD], BKI);
  assert.ok(!KT.denetle(TK, i, V, BUGUN).uyari.some(function (x) { return /Tıbbi Red/.test(x); }), 'değişmeyen kayıtta uyarı yok');
  V = {}; V[cD] = 'Bağışçı Vazgeçti'; V[cN] = 'Tıbbi Red'; assert.ok(KT.denetle(TK, kayitNo(TK, 6), V, BUGUN).uyari.some(function (x) { return /Sistem İnaktivasyonu sayılır/.test(x); }));
  V = {}; V[cD] = 'Bağışçı Kaynaklı İptal'; V[cN] = 'Aile Baskısı'; KT.kaydet(TK, i, V); assert.deepStrictEqual(say(), ['Sistem İnaktivasyonu:1', 'Vazgeçme:2']);
});

test('tablo değişince sonuçlar yenilenir (bellekteki tarama eskimez)', function () {
  var i1 = kayitNo(TK, 1), V = {}; V[KT.C(TK, 'durum')] = 'Bağışçı Vazgeçti'; V[KT.C(TK, 'dtarih')] = BUGUN;
  assert.strictEqual(KE.durum(TK, i1, BUGUN).asama.k, 'numune');
  KT.kaydet(TK, i1, V);
  assert.strictEqual(KE.durum(TK, i1, BUGUN).asama.k, 'vaz'); assert.strictEqual(KE.bekleyen(TK, BUGUN, {}).toplam, 3); assert.strictEqual(KE.devam(TK, BUGUN, {}).n, 4);
  assert.strictEqual(KE.ozet(TK, BUGUN).bek, 3);
});

test('izin yazıları: denetim (TC Kimlik numarası kaydedilmez), ekleme, gönderme, sıralama, özet', function () {
  var D = KE.izinBos(), k = { unit: ' t00uyd000001 ', bolge: EGE.kod, gelis: BUGUN - 4, yaziT: BUGUN - 5, sayi: 'E-UYD-1', kim: 'bagisci', not: 'deneme', gonderim: null };
  assert.deepStrictEqual(KE.izinDenetle(D, k, BUGUN), { hata: [], uyari: [] });
  assert.ok(/TC Kimlik/.test(KE.izinDenetle(D, Object.assign({}, k, { unit: '12345678901' }), BUGUN).hata.join(' ')));
  assert.ok(/TC Kimlik/.test(KE.izinDenetle(D, Object.assign({}, k, { not: 'kimlik 12345678901' }), BUGUN).hata.join(' ')));
  assert.strictEqual(KE.izinDenetle(D, Object.assign({}, k, { unit: '', bolge: '', gelis: null }), BUGUN).hata.length, 3);
  assert.ok(/bugünden sonra/.test(KE.izinDenetle(D, Object.assign({}, k, { gelis: BUGUN + 1 }), BUGUN).hata.join(' ')));
  assert.ok(/önce olamaz/.test(KE.izinDenetle(D, Object.assign({}, k, { gonderim: BUGUN - 6 }), BUGUN).hata.join(' ')));
  assert.ok(/Yazı tarihi/.test(KE.izinDenetle(D, Object.assign({}, k, { yaziT: BUGUN - 1 }), BUGUN).uyari.join(' ')));
  var a = KE.izinEkle(D, k), b = KE.izinEkle(D, Object.assign({}, k, { unit: 'T00UYD000002', gelis: BUGUN - 9, sayi: '' })), c = KE.izinEkle(D, Object.assign({}, k, { unit: 'T00UYD000006', bolge: OA.kod, gelis: BUGUN - 1, kim: 'ikisi' }));
  assert.strictEqual(a.unit, 'T00UYD000001'); assert.ok(a.id && a.id !== b.id);
  assert.ok(/zaten kayıtlı/.test(KE.izinDenetle(D, k, BUGUN).uyari.join(' '))); assert.strictEqual(KE.izinDenetle(D, k, BUGUN, a.id).uyari.length, 0, 'kendisiyle karşılaştırılmaz');
  assert.deepStrictEqual(KE.izinListe(D, {}).map(function (x) { return x.id; }), [b.id, a.id, c.id], 'gönderilecekler: en eski geliş üstte');
  KE.izinGonder(D, b.id, BUGUN - 2);
  assert.deepStrictEqual(KE.izinListe(D, {}).map(function (x) { return x.id; }), [a.id, c.id, b.id], 'gönderilen sona iner');
  assert.strictEqual(KE.izinListe(D, { durum: 'bekleyen' }).length, 2); assert.strictEqual(KE.izinListe(D, { durum: 'gonderilen' }).length, 1);
  assert.strictEqual(KE.izinListe(D, { bolge: OA.kod }).length, 1); assert.strictEqual(KE.izinListe(D, { ara: '000002' }).length, 1); assert.strictEqual(KE.izinListe(D, { ara: 'e-uyd' }).length, 2);
  var o = KE.izinOzet(D, BUGUN);
  assert.strictEqual(o.n, 3); assert.strictEqual(o.bekleyen, 2); assert.strictEqual(o.gonderilen, 1); assert.strictEqual(o.enEski, 4); assert.strictEqual(o.buAy, 1); assert.strictEqual(o.bolge[EGE.kod], 1);
  KE.izinGonder(D, b.id, null); assert.strictEqual(KE.izinOzet(D, BUGUN).bekleyen, 3, 'gönderim geri alınır');
  KE.izinGuncelle(D, c.id, Object.assign({}, c, { not: 'yeni not' })); assert.strictEqual(KE.izinBul(D, c.id).not, 'yeni not');
  assert.strictEqual(KE.izinBagisci(D, 't00 uyd 000001').length, 1);
  var mt = KE.izinMetin(c);
  assert.ok(/T00UYD000006/.test(mt.konu) && /bağışçı ve refakatçisi/.test(mt.metin) && /E-UYD-1 sayılı/.test(mt.metin) && /Sağlık Bakanlığından/.test(mt.metin));
  assert.strictEqual(KE.unitBolge(TK, 'T00UYD000009', BUGUN), OA.kod, 'bölge tablodan önerilir (devir yapılan bölge)'); assert.strictEqual(KE.unitBolge(TK, 'T00YOK', BUGUN), '');
  assert.strictEqual(KE.izinSil(D, a.id), true); assert.strictEqual(D.L.length, 2);
});

test('izin yazıları: Excel’e aktarılır, geri okunur; birleştirme yeni yazıyı ekler, gönderim tarihini işler, bu cihazdakini ezmez', function () {
  var D = KE.izinBos(), k = { bolge: EGE.kod, gelis: BUGUN - 4, yaziT: BUGUN - 5, sayi: 'E-UYD-1', kim: 'refakatci', not: 'iki satır\nnot' };
  var a = KE.izinEkle(D, Object.assign({ unit: 'T00UYD000001' }, k)), b = KE.izinEkle(D, Object.assign({ unit: 'T00UYD000002', gonderim: BUGUN - 1 }, k));
  var bytes = KE.izinXlsx(D, BUGUN);
  assert.ok(/^Izin_Yazilari_\d{2}\.\d{2}\.\d{4}\.xlsx$/.test(KE.izinDosyaAdi(BUGUN)));
  return X.openWorkbook(ab(bytes)).then(function (wb) {
    assert.strictEqual(wb.sheetNames[0], 'İzin Yazıları');
    return KE.izinOku(wb);
  }).then(function (R) {
    assert.strictEqual(R.hata, ''); assert.strictEqual(R.L.length, 2); assert.strictEqual(R.atlanan, 0);
    var x = R.L.filter(function (z) { return z.unit === 'T00UYD000001'; })[0], y = R.L.filter(function (z) { return z.unit === 'T00UYD000002'; })[0];
    assert.strictEqual(x.id, a.id); assert.strictEqual(x.bolge, EGE.kod); assert.strictEqual(x.gelis, BUGUN - 4); assert.strictEqual(x.yaziT, BUGUN - 5); assert.strictEqual(x.sayi, 'E-UYD-1'); assert.strictEqual(x.kim, 'refakatci');
    assert.strictEqual(x.gonderim, null); assert.strictEqual(y.gonderim, BUGUN - 1);
    // başka cihaz: ilk yazı orada gönderilmiş, bir yazı yeni
    var D2 = KE.izinBos(); KE.izinEkle(D2, Object.assign({ unit: 'T00UYD000001', id: a.id }, k, { not: 'bu cihazın notu' }));
    var K1 = KE.izinKarsilastir(D2, R.L);
    assert.strictEqual(K1.yeni.length, 1); assert.strictEqual(K1.gonderim.length, 0); assert.strictEqual(K1.ayni, 1);
    x.gonderim = BUGUN - 2;
    var K2 = KE.izinKarsilastir(D2, R.L), S2 = KE.izinBirlestir(D2, K2);
    assert.deepStrictEqual(S2, { eklenen: 1, gonderim: 1 }); assert.strictEqual(D2.L.length, 2);
    assert.strictEqual(KE.izinBul(D2, a.id).gonderim, BUGUN - 2); assert.strictEqual(KE.izinBul(D2, a.id).not, 'bu cihazın notu', 'bu cihazdaki not ezilmez');
    var K3 = KE.izinKarsilastir(D2, R.L);
    assert.strictEqual(K3.yeni.length + K3.gonderim.length, 0, 'ikinci alışta değişiklik yok'); assert.strictEqual(K3.ayni, 2);
  });
});

test('izin yazıları: Excel’den alırken TC’ye benzeyen, bölgesiz ya da tarihsiz satır alınmaz; kayıt numarasız satır içeriğiyle eşlenir', function () {
  var bas = KE.IZIN_BASLIK.map(function (x) { return { v: x, s: 2 }; });
  var R = [[{ v: 'İzin Yazıları', s: 3 }], [], bas,
    ['T00UYD000021', 'Ege', 'Bağışçı', { v: BUGUN - 3, s: 1 }, 'E-UYD-9', { v: BUGUN - 2, s: 1 }, '', 'Gönderilecek', '', ''],
    ['12345678901', 'Ege', 'Bağışçı', '', '', { v: BUGUN - 2, s: 1 }, '', '', '', ''],
    ['T00UYD000022', 'Bilinmeyen Yer', 'Bağışçı', '', '', { v: BUGUN - 2, s: 1 }, '', '', '', ''],
    ['T00UYD000023', 'ORTA ANADOLU KHBM', 'Refakatçi', '', '', '16.12.2026', '', '', '', ''],
    ['T00UYD000024', 'Ege', 'Bağışçı', '', '', '', '', '', '', ''],
    ['T00UYD000021', 'Ege', 'Bağışçı', { v: BUGUN - 3, s: 1 }, 'E-UYD-9', { v: BUGUN - 2, s: 1 }, '', '', '', '']];
  var b = X.buildXlsx([{ name: 'Sayfa1', cols: KE.IZIN_BASLIK.map(function () { return 14; }), rows: R }]);
  return X.openWorkbook(ab(b)).then(KE.izinOku).then(function (r) {
    assert.strictEqual(r.hata, ''); assert.strictEqual(r.L.length, 3); assert.strictEqual(r.atlanan, 3);
    assert.strictEqual(r.L[1].bolge, OA.kod); assert.strictEqual(r.L[1].gelis, DT.serial(2026, 12, 16), 'yazıyla girilmiş tarih okunur'); assert.strictEqual(r.L[1].kim, 'refakatci');
    var D = KE.izinBos(), K = KE.izinKarsilastir(D, r.L);
    assert.strictEqual(K.yeni.length, 2, 'dosyada iki kez geçen yazı bir kez alınır'); assert.strictEqual(K.ayni, 1);
    KE.izinBirlestir(D, K);
    assert.strictEqual(KE.izinKarsilastir(D, r.L).yeni.length, 0);
    return X.openWorkbook(ab(X.buildXlsx([{ name: 'Başka', cols: [10], rows: [['İlgisiz'], ['veri']] }]))).then(KE.izinOku);
  }).then(function (r) { assert.ok(/bulunamadı/.test(r.hata)); assert.strictEqual(r.L.length, 0); });
});

(function calistir(i) {
  if (i >= testler.length) { console.log('Koordinasyon Eşleşme çalışma masası (koor-es.js) testleri: ' + gecen + ' / ' + testler.length + ' geçti'); if (gecen !== testler.length) process.exit(1); return; }
  var t = testler[i];
  Promise.resolve().then(t[1]).then(function () { gecen++; console.log('  ✓ ' + t[0]); }, function (e) { console.log('  ✗ ' + t[0] + '\n    ' + ((e && e.message) || e)); })
    .then(function () { calistir(i + 1); });
})(0);
