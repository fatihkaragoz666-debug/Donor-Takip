/* Koordinasyon · Mihmandarlık (js/koor-mih.js, KM) ve Mali İşler (js/koor-mali.js, KF) çalışma masaları testleri.
 * Yalnız uydurma veri kullanılır (tests/gm-ornek.js ve bu dosyada elle kurulan küçük tablolar).
 * Çalıştırma: node tests/koor-mih-mali.test.js
 */
'use strict';
var assert = require('assert');
var path = require('path');
global.window = global;
var W = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'www', 'js');
['defaults', 'logic', 'tckn', 'xlsx-io', 'xlsx-tablo', 'gm', 'koor-tablo', 'koor-mih', 'koor-mali'].forEach(function (f) { require(path.join(W, f + '.js')); });
var DT = global.DT, X = global.XLSXIO, GM = global.GM, KT = global.KT, KM = global.KM, KF = global.KF;
var BUGUN = DT.serial(2026, 12, 17), O = require('./gm-ornek.js')(DT, X, BUGUN), B = O.b;

var testler = [], gecen = 0;
function test(ad, fn) { testler.push([ad, fn]); }
var ab = function (u8) { return u8.buffer ? u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) : u8; };
var OA = GM.BOLGE.filter(function (b) { return b.ad === 'Orta Anadolu'; })[0], EGE = GM.BOLGE.filter(function (b) { return b.ad === 'Ege'; })[0];

/* ---- küçük Mihmandarlık tablosu: her aşamadan bir iş emri ---- */
var MH = ['SIRA NO', 'T00 BARKOD', 'AYNI BAĞIŞÇI SÜREÇ SIRASI', 'BAĞIŞÇI ADI SOYADI', 'HASTA KODU', 'YURT İÇİ/DIŞI', 'YÖNTEM', 'TALEBİN GELDİĞİ TARİH', 'TALEP ÇEŞİDİ', 'SÜRECİ TAKİP EDEN KHBM',
  'TOPLAMA (AFEREZ) MERKEZİ', 'SK TARİHİ', 'SK GİDİLDİ Mİ?', 'SK İPTAL/ERTELEME/VAZGEÇME', 'SK İPTAL/ERTELEME/VAZGEÇME NEDENİ', 'REVİZE SK TARİHİ', 'REVİZE SK GİDİLDİ Mİ?', 'REVİZE SK İPTAL/ERTELEME/VAZGEÇME',
  'SON SK TARİHİ', 'SAĞLIK DEĞERLENDİRME SONUCU', 'DURUMUN NEDENİ', 'GCSF BAŞLAMA TARİHİ', 'ÜRÜN TOPLAMA TARİHİ', 'ÜRÜN TOPLAMA ERTELEME/İPTAL', 'ÜRÜN TOPLAMA ERTELEME/İPTAL NEDENİ', 'REVİZE ÜRÜN TOPLAMA TARİHİ',
  'REVİZE ÜRÜN TOPLAMA ERTELEME/İPTAL', 'ÜRÜN TAŞIMA PLANI YAPILDI', 'ÜRÜN TAŞIMA TARİHİ', '1. KURYE', 'TOPLAMA DURUMU', 'TESLİM TARİHİ', 'TESLİM DURUMU', 'BAĞIŞÇI VAZGEÇME TARİHİ', 'NOTLAR'];
function kucukMih() {
  var t = BUGUN, C = {}, R = [MH], no = 0;
  MH.forEach(function (h, j) { C[h] = j; });
  var s = function (bar, ad, bolge, talep, c, hasta) {
    var r = MH.map(function () { return ''; }); r[0] = ++no; r[1] = bar; r[2] = 1; r[3] = ad; r[4] = hasta || 'UYD-MK-' + no; r[5] = 'YURT İÇİ'; r[6] = 'PERİFERİK'; r[7] = talep; r[8] = 'TÜM SÜREÇ'; r[9] = bolge; r[10] = 'UYDURMA MERKEZ';
    Object.keys(c || {}).forEach(function (k) { r[C[k]] = c[k]; }); r[C['NOTLAR']] = 'UYDURMA NOT ' + no; R.push(r);
  };
  var oa = 'ORTA ANADOLU KHBM', ege = 'EGE KHBM';
  s('T00911000001', 'UYDURMA BİR', oa, t - 9);                                                                                     // 1 SK planlanacak
  s('T00911000002', 'UYDURMA İKİ', oa, t - 12, { 'SK TARİHİ': t + 2, 'SK GİDİLDİ Mİ?': 'BEKLİYOR' });                            // 2 SK yaklaşan
  s('T00911000003', 'UYDURMA ÜÇ', ege, t - 30, { 'SK TARİHİ': t - 6, 'SK GİDİLDİ Mİ?': 'BEKLİYOR' });                            // 3 SK tarihi geçti
  s('T00911000004', 'UYDURMA DÖRT', oa, t - 25, { 'SK TARİHİ': t - 10, 'SK GİDİLDİ Mİ?': 'EVET' });                              // 4 uygunluk bekleniyor
  s('T00911000005', 'UYDURMA BEŞ', ege, t - 40, { 'SK TARİHİ': t - 20, 'SK GİDİLDİ Mİ?': 'EVET', 'SAĞLIK DEĞERLENDİRME SONUCU': 'UYGUN' });   // 5 toplama planlanacak
  s('T00911000006', 'UYDURMA ALTI', oa, t - 35, { 'SK TARİHİ': t - 18, 'SK GİDİLDİ Mİ?': 'EVET', 'SAĞLIK DEĞERLENDİRME SONUCU': 'UYGUN', 'ÜRÜN TOPLAMA TARİHİ': t + 3 }, 'UYD-ÖZEL-6');  // 6 toplama yaklaşan
  s('T00911000007', 'UYDURMA YEDİ', oa, t - 50, { 'SK TARİHİ': t - 30, 'SK GİDİLDİ Mİ?': 'EVET', 'SAĞLIK DEĞERLENDİRME SONUCU': 'UYGUN', 'ÜRÜN TOPLAMA TARİHİ': t - 4 });   // 7 toplama tarihi geçti
  s('T00911000008', 'UYDURMA SEKİZ', ege, t - 60, { 'SK TARİHİ': t - 40, 'SK GİDİLDİ Mİ?': 'EVET', 'SAĞLIK DEĞERLENDİRME SONUCU': 'UYGUN', 'ÜRÜN TOPLAMA TARİHİ': t - 15, 'ÜRÜN TOPLAMA ERTELEME/İPTAL': 'ERTELEME' });   // 8 ertelendi
  s('T00911000009', 'UYDURMA DOKUZ', oa, t - 70, { 'SK TARİHİ': t - 50, 'SK GİDİLDİ Mİ?': 'EVET', 'SAĞLIK DEĞERLENDİRME SONUCU': 'TIBBİ RED', 'DURUMUN NEDENİ': 'KAN DEĞERLERİ' });   // 9 uygunlukta red
  s('T00911000010', 'UYDURMA ON', ege, t - 80, { 'SK TARİHİ': t - 60, 'SK GİDİLDİ Mİ?': 'EVET', 'SAĞLIK DEĞERLENDİRME SONUCU': 'UYGUN', 'BAĞIŞÇI VAZGEÇME TARİHİ': t - 45 });   // 10 vazgeçti
  s('T00911000011', 'UYDURMA ON BİR', oa, t - 20, { 'SK TARİHİ': t - 8, 'SK İPTAL/ERTELEME/VAZGEÇME': 'VAZGEÇME', 'SK İPTAL/ERTELEME/VAZGEÇME NEDENİ': 'AİLE BASKISI' });   // 11 SK’de vazgeçme
  s('T00911000012', 'UYDURMA ON İKİ', oa, t - 90, { 'SK TARİHİ': t - 70, 'SK GİDİLDİ Mİ?': 'EVET', 'SAĞLIK DEĞERLENDİRME SONUCU': 'UYGUN', 'ÜRÜN TOPLAMA TARİHİ': t - 40, 'TOPLAMA DURUMU': 'TOPLANDI',
    'ÜRÜN TAŞIMA TARİHİ': t - 40, '1. KURYE': 'UYDURMA KURYE', 'TESLİM TARİHİ': t - 40, 'TESLİM DURUMU': 'TESLİM EDİLDİ' });   // 12 teslim edildi
  s('T00911000012', 'UYDURMA ON İKİ', oa, t - 5, { 'SK TARİHİ': t + 6, 'SK GİDİLDİ Mİ?': 'BEKLİYOR' });                         // 13 aynı bağışçının ikinci süreci
  s('T00911000014', 'UYDURMA ON DÖRT', ege, t - 30, { 'SK TARİHİ': t - 15, 'SK GİDİLDİ Mİ?': 'EVET', 'SAĞLIK DEĞERLENDİRME SONUCU': 'BAĞIŞÇI VAZGEÇTİ' });   // 14 değerlendirmede vazgeçme
  s('T00911000015', 'UYDURMA ON BEŞ', oa, t - 45, { 'SK TARİHİ': t - 25, 'SK GİDİLDİ Mİ?': 'EVET', 'SAĞLIK DEĞERLENDİRME SONUCU': 'UYGUN', 'ÜRÜN TOPLAMA TARİHİ': t - 3, 'ÜRÜN TOPLAMA ERTELEME/İPTAL': 'İPTAL', 'ÜRÜN TOPLAMA ERTELEME/İPTAL NEDENİ': 'AFEREZ MERKEZİ' });   // 15 toplama iptali
  s('T00911000016', 'UYDURMA ON ALTI', ege, t - 40, { 'SK TARİHİ': t - 20, 'SK İPTAL/ERTELEME/VAZGEÇME': 'ERTELEME', 'REVİZE SK TARİHİ': t + 4, 'REVİZE SK GİDİLDİ Mİ?': 'BEKLİYOR' });   // 16 SK ertelendi, revize tarih
  s('T00911000017', 'UYDURMA ON YEDİ', ege, t - 40, { 'SK TARİHİ': t - 20, 'REVİZE SK TARİHİ': t - 10, 'REVİZE SK İPTAL/ERTELEME/VAZGEÇME': 'İPTAL' });   // 17 revize SK iptal
  var b = X.buildXlsx([{ name: 'URUN_TASIMA', cols: MH.map(function () { return 14; }), rows: R }]);
  return X.openWorkbook(ab(b)).then(function (wb) { return KT.oku(wb, 'mih', { dosya: 'kucuk.xlsx' }); });
}
var TM = null, no = function (T, n) { for (var i = 0; i < T.n; i++) if (+KT.alan(T, i, 'no') === n) return i; return -1; };

test('Mihmandarlık · her iş emri doğru adımda: süreçte, durdurulan, biten', function () {
  return kucukMih().then(function (T) {
    TM = T;
    var d = function (n) { return KM.durum(T, no(T, n), BUGUN); };
    assert.deepStrictEqual([1, 2, 3, 4, 5, 6, 7, 8].map(function (n) { return d(n).k; }), ['skPlan', 'sk', 'sk', 'deg', 'topPlan', 'top', 'top', 'topPlan']);
    [1, 2, 3, 4, 5, 6, 7, 8, 13, 16].forEach(function (n) { assert.strictEqual(d(n).grup, 'surec', 'iş emri ' + n); });
    assert.strictEqual(d(1).gun, 9, 'talepten beri'); assert.strictEqual(d(2).gun, -2, 'SK iki gün sonra'); assert.strictEqual(d(3).gun, 6, 'SK tarihi altı gün geçti'); assert.strictEqual(d(4).gun, 10, 'SK’den beri');
    assert.strictEqual(d(6).gun, -3); assert.strictEqual(d(7).gun, 4); assert.strictEqual(d(8).not, 'toplama ertelendi');
    assert.strictEqual(KM.gunYazi(d(2)), '2 gün sonra'); assert.strictEqual(KM.gunYazi(d(3)), '6 gün geçti'); assert.strictEqual(KM.gunYazi(d(4)), '10 gündür');
    assert.deepStrictEqual([d(9).k, d(10).k, d(11).k, d(14).k, d(15).k, d(17).k], ['deg', 'vaz', 'sk', 'vaz', 'top', 'sk']);
    [9, 10, 11, 14, 15, 17].forEach(function (n) { assert.strictEqual(d(n).grup, 'durdu', 'iş emri ' + n); });
    assert.strictEqual(d(9).neden, 'KAN DEĞERLERİ'); assert.strictEqual(d(11).neden, 'AİLE BASKISI'); assert.strictEqual(d(15).neden, 'AFEREZ MERKEZİ');
    assert.strictEqual(d(14).neden, '', 'neden yazılmadıysa değerlendirme sonucu neden sayılmaz');
    assert.strictEqual(d(16).k, 'sk', 'ertelenen SK revize tarihle sürer'); assert.strictEqual(d(16).gun, -4);
    assert.strictEqual(d(12).grup, 'bitti'); assert.strictEqual(d(12).k, 'teslim'); assert.strictEqual(d(13).k, 'sk');
  });
});

test('Mihmandarlık · pano: adımlara göre gruplar, tarihi geçen üstte, bölge süzgeci', function () {
  var R = KM.pano(TM, BUGUN, {}), g = {}; R.gruplar.forEach(function (x) { g[x.k] = x.L.map(function (i) { return +KT.alan(TM, i, 'no'); }); });
  assert.deepStrictEqual(R.gruplar.map(function (x) { return x.k; }), ['skPlan', 'sk', 'deg', 'topPlan', 'top']);
  assert.deepStrictEqual(g.skPlan, [1]); assert.deepStrictEqual(g.sk, [3, 2, 16, 13], 'tarihi geçen üstte, sonra en yakın'); assert.deepStrictEqual(g.deg, [4]);
  assert.deepStrictEqual(g.topPlan.sort(), [5, 8]); assert.deepStrictEqual(g.top, [7, 6]);
  assert.strictEqual(R.toplam, 10); assert.strictEqual(R.gecmis, 2);
  var oa = KM.pano(TM, BUGUN, { bolge: OA.i });
  assert.strictEqual(oa.toplam, 6); assert.strictEqual(oa.bolgeler[0].ad, 'Orta Anadolu'); assert.strictEqual(oa.bolgeler.length, 2, 'bölge listesi süzgeçten bağımsız');
});

test('Mihmandarlık · durdurulanlar: aşama, neden, bölge, yıl ve arama süzgeçleri', function () {
  var R = KM.durdu(TM, BUGUN, {});
  assert.strictEqual(R.n, 6); assert.strictEqual(R.taban, 6);
  assert.deepStrictEqual(R.asamalar.map(function (a) { return a[2] + ':' + a[1]; }), ['deg:1', 'vaz:2', 'top:1', 'sk:2']);
  assert.ok(R.nedenler.some(function (n) { return n[0] === 'Kan Değerleri' && n[1] === 1; }), JSON.stringify(R.nedenler));
  assert.strictEqual(KM.durdu(TM, BUGUN, { asama: 'vaz' }).n, 2); assert.strictEqual(KM.durdu(TM, BUGUN, { asama: 'vaz' }).taban, 6, 'aşama süzgecinde kutu sayıları değişmez');
  assert.strictEqual(KM.durdu(TM, BUGUN, { bolge: EGE.i }).n, 3); assert.strictEqual(KM.durdu(TM, BUGUN, { ara: 'dokuz' }).n, 1); assert.strictEqual(KM.durdu(TM, BUGUN, { ara: '000015' }).n, 1);
  assert.strictEqual(KM.durdu(TM, BUGUN, { neden: R.nedenler.filter(function (n) { return n[0] === 'Aile Baskısı'; })[0][2] }).n, 1);
  assert.deepStrictEqual(R.yillar, [2026]); assert.strictEqual(R.buYil, 6); assert.strictEqual(KM.durdu(TM, BUGUN, { yil: 2025 }).n, 0);
});

test('Mihmandarlık · sorgu: barkod parçası, ad soyad (sırasız) ve hasta koduyla; aynı bağışçının süreçleri bir arada', function () {
  assert.strictEqual(KM.ara(TM, '12', BUGUN).yetersiz, true);
  var a = KM.ara(TM, '000012', BUGUN);
  assert.strictEqual(a.toplam, 1); assert.strictEqual(a.L[0].n, 2); assert.strictEqual(+KT.alan(TM, a.L[0].i, 'no'), 13, 'son talep');
  assert.strictEqual(KM.ara(TM, 'on iki uydurma', BUGUN).toplam, 1, 'ad soyad sırasız');
  assert.strictEqual(KM.ara(TM, 'uyd-özel-6', BUGUN).L[0].barkod, 'T00911000006');
  assert.strictEqual(KM.ara(TM, 'uydurma', BUGUN).toplam, 16, 'iki süreçli bağışçı bir kez');
  assert.strictEqual(KM.ara(TM, 'yokboyle', BUGUN).toplam, 0);
  var Bg = KM.bagisci(TM, no(TM, 12), BUGUN);
  assert.deepStrictEqual(Bg.L.map(function (i) { return +KT.alan(TM, i, 'no'); }), [13, 12]);
});

test('Mihmandarlık · süreç izleği ve durum metni (ad, hasta kodu ve not yazılmaz)', function () {
  var iz = function (n) { return KM.izlek(TM, no(TM, n), BUGUN).map(function (x) { return x.ad + ':' + x.d; }).join(','); };
  assert.strictEqual(iz(12), 'Talep:tamam,SK:tamam,Uygunluk:tamam,Toplama:tamam,Taşıma:tamam,Teslim:tamam');
  assert.strictEqual(iz(6), 'Talep:tamam,SK:tamam,Uygunluk:tamam,Toplama:simdi,Taşıma:bekle,Teslim:bekle');
  assert.strictEqual(iz(1), 'Talep:tamam,SK:simdi,Uygunluk:bekle,Toplama:bekle,Taşıma:bekle,Teslim:bekle');
  assert.strictEqual(iz(9), 'Talep:tamam,SK:tamam,Uygunluk:dur,Toplama:atla,Taşıma:atla,Teslim:atla');
  assert.ok(!/simdi/.test(iz(15)), 'kapanmış süreçte sıradaki adım yok: ' + iz(15));
  var m = KM.durumMetni(TM, no(TM, 12), BUGUN);
  assert.ok(/Bağışçı durumu · T00911000012/.test(m) && /1\. süreç/.test(m) && /2\. süreç/.test(m) && /Durum: Sağlık kontrolü \(6 gün sonra\)/.test(m) && /Teslim: /.test(m) && /Durum: Teslim edildi/.test(m), m);
  assert.ok(!/UYDURMA ON İKİ/.test(m) && !/UYD-MK/.test(m) && !/UYDURMA NOT/.test(m), 'ad, hasta kodu, not yok');
  var m9 = KM.durumMetni(TM, no(TM, 9), BUGUN);
  assert.ok(/Sağlık değerlendirme: Tıbbi Red/.test(m9) && /Durum: Uygunlukta red/.test(m9), m9);
});

test('Mihmandarlık · masa sayıları; tablo değişince yenilenir', function () {
  var o = KM.ozet(TM, BUGUN);
  assert.strictEqual(o.surec, 10); assert.strictEqual(o.gecmis, 2); assert.strictEqual(o.durdu, 6); assert.strictEqual(o.durduBuYil, 6);
  assert.ok(o.hafta.is >= 2, 'bu haftanın işleri: ' + JSON.stringify(o.hafta));
  var i1 = no(TM, 1), V = {}; V[KT.C(TM, 'sk')] = BUGUN + 1; V[KT.C(TM, 'skg')] = 'BEKLİYOR';
  KT.kaydet(TM, i1, V);
  assert.strictEqual(KM.durum(TM, i1, BUGUN).k, 'sk'); assert.strictEqual(KM.pano(TM, BUGUN, {}).gruplar[0].n, 0);
  KT.geriAl(TM, i1); assert.strictEqual(KM.durum(TM, i1, BUGUN).k, 'skPlan');
});

test('Mihmandarlık · uydurma Türkiye tablosu: süren iş emirleri pano ile durdurulanlara ayrılır, toplam KT ile tutar', function () {
  return X.openWorkbook(O.mih).then(function (wb) { return KT.oku(wb, 'mih', {}); }).then(function (T) {
    var sur = KT.liste(T, { arsiv: false }, BUGUN), o = KM.ozet(T, BUGUN), P = KM.pano(T, BUGUN, {});
    assert.strictEqual(o.n, B.mih.n);
    // KT’nin “süren” listesi = panodakiler + süreci durdurulmuş ama KT’nin kapanmamış saydıkları (SK ya da toplamada iptal / vazgeçme)
    var fazla = sur.filter(function (i) { return KM.durum(T, i, BUGUN).grup !== 'surec'; });
    assert.strictEqual(P.toplam + fazla.length, sur.length);
    fazla.forEach(function (i) { assert.strictEqual(KM.durum(T, i, BUGUN).grup, 'durdu'); });
    for (var i = 0; i < T.n; i++) { var k = KT.durum(T, i, BUGUN)[2], d = KM.durum(T, i, BUGUN); if (k === 'teslim' || k === 'toplandi') assert.strictEqual(d.grup, 'bitti'); if (k === 'olumsuz') assert.strictEqual(d.grup, 'durdu'); }
  });
});

/* ---- Mali İşler ---- */
var TF = null, BT = null;
test('Mali İşler · uydurma Türkiye tablosu: toplamlar Türkiye istatistikleriyle aynı', function () {
  return Promise.all([X.openWorkbook(O.mali).then(function (wb) { return KT.oku(wb, 'mali', {}); }), GM.oku(O.mali, {})]).then(function (r) {
    TF = r[0]; BT = r[1].veri.butce;
    var top = KF.aylar(TF).reduce(function (s, x) { return s + x.toplam; }, 0);
    assert.strictEqual(Math.round(top * 100) / 100, B.mali.toplam);
    var Bt = KF.butce(TF, BT, BUGUN);
    assert.strictEqual(Bt.yil, 2026); assert.strictEqual(Bt.toplam, B.mali.toplam); assert.strictEqual(Bt.butce, B.mali.butce); assert.strictEqual(Bt.gelir, B.mali.gelir);
    assert.deepStrictEqual(Bt.fonk.slice(0, 3), B.mali.fonk.map(function (v) { return Math.round(v * 100) / 100; }));
    assert.strictEqual(Bt.kalan, Math.round((B.mali.butce - B.mali.toplam) * 100) / 100); assert.strictEqual(Bt.dilim.length, 2); assert.strictEqual(Bt.tup.teslim, B.mali.tup);
    var bg = KF.bagiscilar(TF, {});
    assert.strictEqual(bg.n, Object.keys(B.mali.bagisci).length, 'farklı bağışçı sayısı');
    var gmT = GM.model({ tur: GM.TUR, surum: GM.SURUM, es: null, mih: null, mali: r[1].veri }, null, null, BUGUN);
    assert.strictEqual(bg.n, gmT.mali.T.bagisciSayi);
  });
});

test('Mali İşler · aylık gider: AY sütununa göre; fonksiyon, bölge, kalem; önceki ay; süzgeç yalnız listeyi daraltır', function () {
  var GH = ['SIRA NO', 'BÖLGE', 'FONKSİYON', 'HARCAMA KALEMİ', 'KİŞİ', 'BAĞIŞÇI İSMİ', 'REFAKATÇİ DURUMU', 'KONAKLAMA GÜN SAYISI', 'NOT', 'TUTAR', 'TARİH', 'AY'];
  var d = function (m, g) { return DT.serial(2026, m, g); }, R = [GH,
    [1, 'EGE BKM', 'KAZANIM', 'UÇAK BİLETİ', 'PERSONEL', '', '', '', '', 1000, d(11, 3), 11],
    [2, 'EGE BKM', 'MİHMANDARLIK', 'KONAKLAMA', 'BAĞIŞÇI', 'UYDURMA AYŞE', 'VAR', 2, '', 2500.5, d(11, 10), 11],
    [3, 'ORTA ANADOLU BKM', 'ÜRÜN TAŞIMA', 'AKARYAKIT', 'PERSONEL', '', '', '', '', 700, d(11, 20), 11],
    [4, 'ORTA ANADOLU BKM', 'MİHMANDARLIK', 'BAĞIŞÇI YEMEĞİ', 'BAĞIŞÇI', 'uydurma  ayşe', 'YOK', '', '', 300, d(10, 30), 11],   // AY 11, tarih ekim
    [5, 'EGE BKM', 'KAZANIM', 'UÇAK BİLETİ', 'PERSONEL', '', '', '', '', 4000, d(10, 5), 10],
    [6, 'UYDURMA YER', 'MİHMANDARLIK', 'KONAKLAMA', 'BAĞIŞÇI', 'UYDURMA ALİ', '', 1, '', 1200, d(10, 8), 10],
    [7, 'EGE BKM', '', 'KONAKLAMA', 'PERSONEL', '', '', '', '', 800, d(9, 8), 9],
    [8, 'EGE BKM', 'KAZANIM', 'UÇAK BİLETİ', 'PERSONEL', '', '', '', '', 650, d(9, 9), 9],
    [9, 'EGE BKM', 'KAZANIM', 'UÇAK BİLETİ', 'PERSONEL', '', '', '', '', 650, d(9, 9), 9],
    [10, 'EGE BKM', 'KAZANIM', 'UÇAK BİLETİ', 'PERSONEL', '', '', '', 'iade', -150, d(9, 12), 9],
    [11, 'EGE BKM', 'KAZANIM', 'UÇAK BİLETİ', 'PERSONEL', '', '', '', 'tarihsiz', 999, '', ''],
    [12, '', 'KAZANIM', 'UÇAK BİLETİ', 'PERSONEL', '', '', '', 'bölgesiz', 111, d(9, 13), 9]];
  var b = X.buildXlsx([{ name: 'GİDER', cols: GH.map(function () { return 12; }), rows: R }]);
  return X.openWorkbook(ab(b)).then(function (wb) { return KT.oku(wb, 'mali', {}); }).then(function (T) {
    var A = KF.ay(T, 2026, 11);
    assert.strictEqual(A.toplam, 4500.5); assert.strictEqual(A.n, 4, 'AY sütunu 11 olan ekim tarihli satır kasımdadır');
    assert.deepStrictEqual(A.fonk, [1000, 2800.5, 700, 0]); assert.strictEqual(A.bagisci, 2800.5); assert.strictEqual(A.bagisciSayi, 1, 'aynı ad (boşluk ve harf farkı) bir kişi');
    assert.deepStrictEqual(A.bolge.map(function (x) { return x.ad + ':' + x.toplam; }), ['Ege:3500.5', 'Orta Anadolu:1000']);
    assert.strictEqual(A.kalem[0][0], 'KONAKLAMA'); assert.deepStrictEqual(A.onceki, { y: 2026, m: 10, toplam: 5200 });
    assert.strictEqual(A.yil, 4500.5 + 5200 + 800 + 650 + 650 - 150 + 111);
    assert.strictEqual(KF.ay(T, 2026, 11, { bolge: OA.i }).L.length, 2); assert.strictEqual(KF.ay(T, 2026, 11, { fonk: 1 }).L.length, 2); assert.strictEqual(KF.ay(T, 2026, 11, { bolge: OA.i }).toplam, 4500.5);
    assert.deepStrictEqual(KF.aylar(T).map(function (x) { return x.m; }), [11, 10, 9]);
    assert.deepStrictEqual(KF.varsayilanAy(T, BUGUN), { y: 2026, m: 11 }, 'bu ayda kayıt yoksa en yeni ay');
    var m = KF.ayMetni(T, 2026, 11, BUGUN);
    assert.ok(/Kasım 2026/.test(m) && /4\.500,50 ₺/.test(m) && /Mihmandarlık: 2\.800,50 ₺/.test(m) && /Ege: 3\.500,50 ₺/.test(m) && !/AYŞE/i.test(m), m);
    // bağışçılar
    var bg = KF.bagiscilar(T, {});
    assert.deepStrictEqual(bg.L.map(function (x) { return x.ad + ':' + x.toplam + ':' + x.n + ':' + x.gun + ':' + x.ref; }), ['UYDURMA AYŞE:2800.5:2:2:true', 'UYDURMA ALİ:1200:1:1:false']);
    assert.strictEqual(KF.bagiscilar(T, { ara: 'ali' }).n, 1); assert.strictEqual(KF.bagiscilar(T, { yil: 2025 }).n, 0);
    var k = KF.bagisci(T, bg.L[0].i); assert.strictEqual(k.L.length, 2); assert.strictEqual(k.toplam, 2800.5);
    // kontrol
    var G = {}; KF.kontrol(T).forEach(function (g) { G[g.k] = g.L.map(function (z) { return +KT.alan(T, z[0], 'no'); }).sort(function (x, y) { return x - y; }); });
    assert.deepStrictEqual(G.eksik, [11]); assert.deepStrictEqual(G.bolge, [6, 12]); assert.deepStrictEqual(G.fonk, [7]); assert.deepStrictEqual(G.cift, [8, 9]);
    assert.deepStrictEqual(G.ay, [4]); assert.deepStrictEqual(G.eksi, [10]);
    assert.strictEqual(KF.kontrolSay(T), 6, 'bilgi grupları (AY, eksi tutar) sayılmaz; satır bir kez');
    // bütçe kaynağı yokken harcanan tablodan
    var Bt = KF.butce(T, null, BUGUN);
    assert.strictEqual(Bt.butce, null); assert.strictEqual(Bt.kalan, null); assert.strictEqual(Bt.toplam, A.yil); assert.strictEqual(Bt.aylik[10], 4500.5); assert.strictEqual(Bt.gecenAy, 12);
  });
});

(function calistir(i) {
  if (i >= testler.length) { console.log('Koordinasyon Mihmandarlık ve Mali İşler masaları (koor-mih.js, koor-mali.js) testleri: ' + gecen + ' / ' + testler.length + ' geçti'); if (gecen !== testler.length) process.exit(1); return; }
  var t = testler[i];
  Promise.resolve().then(t[1]).then(function () { gecen++; console.log('  ✓ ' + t[0]); }, function (e) { console.log('  ✗ ' + t[0] + '\n    ' + ((e && e.message) || e)); })
    .then(function () { calistir(i + 1); });
})(0);
