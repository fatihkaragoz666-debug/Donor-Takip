/* Veri kaynağı (js/veri-kaynagi.js) testleri: ana kaynak dosyasının tanınması, eksiksiz okunması, kaynakla denetimi, hesaplanan sütunların kuralları,
 * süreç olayları, kişi kartları, Türkiye istatistikleri, bölge paketleri ve Excel’e geri yazma.
 * Yalnız uydurma veri kullanılır (tests/vk-ornek.js: gerçek yapıdaki uydurma Türkiye dosyası ve 18 bölge dosyası; beklenenler orada düz sayımla çıkar).
 * Çalıştırma: node tests/veri-kaynagi.test.js
 */
'use strict';
var assert = require('assert');
var path = require('path');
global.window = global;
var W = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'www', 'js');
['defaults', 'logic', 'toplama', 'tckn', 'xlsx-io', 'xlsx-tablo', 'harcama', 'eslesme', 'denetim', 'ice-aktar', 'gm', 'koor-tablo', 'koor-es', 'koor-mih', 'koor-mali', 'bolge-kur', 'veri-kaynagi'].forEach(function (f) { require(path.join(W, f + '.js')); });
var DT = global.DT, X = global.XLSXIO, XT = global.XLSXTablo, GM = global.GM, KT = global.KT, BK = global.BK, VK = global.VK;
var VKOrnek = require('./vk-ornek.js'), BUGUN = DT.serial(2026, 12, 22), O = VKOrnek(DT, X, { bugun: BUGUN }), B = O.b, Md = B.model;
var testler = [], gecen = 0;
function test(ad, fn) { testler.push([ad, fn]); }
var ac = function (buf, o) { return X.openWorkbook(buf).then(function (wb) { return VK.oku(wb, Object.assign({ dosya: 'UYDURMA.xlsx', zaman: 1 }, o || {})); }); };
var ab = function (u8) { return u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength); };
var r2 = function (v) { return Math.round(v * 100) / 100; };
var sorunlar = function (R) { return R.L.filter(function (z) { return z.ok === false; }).map(function (z) { return z.g + ' › ' + z.ad; }); };
var sayac = 0, uid = function () { return 'k' + (++sayac); };
var V = null, tab = null;   // Türkiye dosyası (bütün testler aynı okumayı kullanır; tabloyu değiştiren test kendi kopyasını okur)
// sayfanın bütün hücreleri: { 'satır:sütun': değer } (yazma testinde önce / sonra karşılaştırması)
var hucreler = function (buf, sayfa) { return X.openWorkbook(buf).then(function (wb) { var M = {}; return wb.eachRow(sayfa, {}, function (r, c) { Object.keys(c).forEach(function (k) { if (c[k] != null && c[k] !== '') M[r + ':' + k] = c[k]; }); }).then(function () { return M; }); }); };

test('tanıma: veri kaynağı sayfa adlarından tanınır; klasik tablolar ve başka çalışma kitapları tanınmaz', function () {
  return X.openWorkbook(O.turkiye()).then(function (wb) {
    assert.strictEqual(VK.tani(wb.sheetNames), true);
    assert.strictEqual(VK.tani(['ANA TABLO', 'ANA SAYFA']), false); assert.strictEqual(VK.tani(['EŞLEŞME', 'ÜRÜN TAŞIMA', 'GİDER', 'BAĞIŞÇI']), false, 'DOSYA BİLGİSİ yoksa veri kaynağı değil');
    assert.strictEqual(VK.tani(null), false);
    assert.strictEqual(GM.tani(wb), null, 'klasik Türkiye okuyucusu veri kaynağını kendi tablosu sanmaz');
    var klasik = require('./tr-ornek.js')(DT, X, BUGUN);
    return X.openWorkbook(klasik.es).then(function (wb2) { assert.strictEqual(VK.tani(wb2.sheetNames), false); return VK.oku(wb2, {}).then(function () { assert.fail('hata bekleniyordu'); }, function (e) { assert.ok(/veri kaynağı değil/.test(e.message)); }); });
  });
});

test('okuma: Türkiye dosyası eksiksiz okunur (beş tablo, on sekiz küçük sayfa, künye, sayfa listesi, KONTROL)', function () {
  return ac(O.turkiye()).then(function (v) {
    V = v; tab = { es: V.es, mih: V.mih, mali: V.mali };
    assert.deepStrictEqual([V.es.n, V.mih.n, V.mali.n, V.bagisci.n, V.hasta.n], [Md.es.length, Md.mih.length, Md.gd.length, Md.don.length, Md.has.length]);
    assert.deepStrictEqual([V.es.nc, V.mih.nc, V.mali.nc, V.bagisci.nc, V.hasta.nc], [47, 67, 28, 41, 33], 'bütün sütunlar');
    ['es', 'mih', 'mali', 'bagisci', 'hasta'].forEach(function (t) { assert.deepStrictEqual(V.yapi[t], { eksik: [], eksikHesap: [], fazla: [] }, t + ' yapısı'); assert.deepStrictEqual(V[t].H, VK.SEMA[t].s.map(function (z) { return z[0]; })); });
    // künye
    var K = V.kunye;
    assert.deepStrictEqual([K.kapsam, K.bolge, K.yapi, K.surum, K.bolgeKod, K.uretimGun, K.uygulama], ['TÜRKİYE', -1, 2, '2.0', 'TR', BUGUN, '']);
    assert.deepStrictEqual(K.say, O.bilgi().say); assert.deepStrictEqual(K.giderYil, B.giderYillari); assert.strictEqual(K.ilkTalep, Md.es[0].talep); assert.strictEqual(K.kaynak.length, 4);
    assert.ok(/Türkiye dosyası · sürüm 2\.0 · 22\.12\.2026/.test(VK.kunyeYazi(K)));
    // küçük sayfalar olduğu gibi; ANA SAYFA listesi ve KONTROL satırları
    VK.EK.forEach(function (ad) { assert.ok(V.ek[ad], ad + ' sayfası okunmadı'); assert.strictEqual(V.ek[ad].R.length, O.bilgi().sayfa[ad], ad + ' satır sayısı'); });
    assert.deepStrictEqual(V.sayfalar, O.bilgi().sayfa, 'ANA SAYFA’daki sayfa listesi');
    assert.strictEqual(V.kontrol.filter(function (z) { return z.b === 1; }).length, O.bilgi().kontrol.length); assert.ok(V.kontrol.some(function (z) { return z.b === 2; }));
    assert.strictEqual(V.ek['BÖLGE'].R.length, 21); assert.deepStrictEqual(V.ek['GELİR'].R.map(function (r) { return r[9]; }), B.gelir.map(function (r) { return r[9]; }));
  });
});

test('okuma: kayıtlar hücre hücre içerikle aynı; başlıklar dosyadaki adıyla durur, program kendi alan adlarıyla erişir', function () {
  var E = V.es, M = V.mih, F = V.mali;
  assert.strictEqual(E.H[0], 'EŞLEŞME NO'); assert.strictEqual(E.HK[0], 'Kayıt No'); assert.strictEqual(E.HK[E.H.indexOf('BAĞIŞ BÖLGESİ')], 'Bağışta Bulunulan GVM');
  assert.strictEqual(M.HK[M.H.indexOf('BAĞIŞÇI NO')], 'T00 BARKOD'); assert.strictEqual(F.HK[F.H.indexOf('GİDER TÜRÜ')], 'NOT'); assert.strictEqual(F.HK[F.H.indexOf('TUTAR (TL)')], 'TUTAR');
  assert.ok(KT.vkMi(E) && E.vk && !KT.vkMi({}), 'veri kaynağı tablosu işaretli');
  Md.es.forEach(function (e, i) {
    assert.deepStrictEqual([KT.alan(E, i, 'no'), KT.alan(E, i, 'unit'), KT.alan(E, i, 'ad'), KT.alan(E, i, 'hasta'), KT.alan(E, i, 'talep'), KT.alan(E, i, 'ndurum'), KT.alan(E, i, 'nalim'), KT.alan(E, i, 'nteslim'), KT.alan(E, i, 'durum') || '', KT.alan(E, i, 'red') || '',
      KT.alan(E, i, 'gecRed'), KT.alan(E, i, 'dy'), KT.alan(E, i, 'skod'), KT.alan(E, i, 'asama'), KT.alan(E, i, 'sonSurec'), KT.alan(E, i, 'genel')],
    [e.no, e.d.no, e.d.ad, e.h.kod, e.talep, e.nd, e.ntar, e.dtl, e.durum, e.red, e.sure, e.d.dy, B.kod[e.sorumlu], e.asama, e.sonSurec, e.genel], 'eşleşme ' + e.no);
    assert.strictEqual(KT.bolge(E, i), e.sorumlu, 'eşleşmenin bölgesi yürüten bölgedir');
  });
  Md.mih.forEach(function (p, i) {
    assert.deepStrictEqual([KT.alan(M, i, 'no'), KT.alan(M, i, 'barkod'), KT.alan(M, i, 'esNo'), KT.alan(M, i, 'hasta'), KT.alan(M, i, 'talep'), KT.alan(M, i, 'sk'), KT.alan(M, i, 'top'), KT.alan(M, i, 'rtop'), KT.alan(M, i, 'teslimT'), KT.alan(M, i, 'sonDurum'), KT.alan(M, i, 'sonGrup'), KT.alan(M, i, 'tkod'),
      KT.alan(M, i, 'gtm')], [p.no, p.d.no, p.e.no, p.h.kod, p.talep, p.sk, p.top, p.rtop, p.teslimT, p.son, p.grup, B.kod[p.b], p.rtm || p.tm], 'süreç ' + p.no);
    assert.strictEqual(KT.bolge(M, i), p.b);
  });
  Md.gd.forEach(function (g, i) {
    assert.deepStrictEqual([KT.alan(F, i, 'gno'), KT.alan(F, i, 'no'), KT.alan(F, i, 'tarih'), KT.alan(F, i, 'tutar'), KT.alan(F, i, 'not'), KT.alan(F, i, 'kisi'), KT.alan(F, i, 'bagNo') || '', KT.alan(F, i, 'surecNo'), KT.alan(F, i, 'hkod') || ''],
      [g.no, g.sira, g.tarih, g.tutar, g.tur, g.kisi, g.p ? g.p.d.no : '', g.p ? g.p.no : null, g.hkod], 'gider ' + g.no);
    assert.strictEqual(KT.bolge(F, i), g.b, 'giderin bölgesi (Genel Müdürlük dahil)');
  });
  assert.strictEqual(E.tip[KT.C(E, 'talep')], 'tarih'); assert.strictEqual(F.tip[KT.C(F, 'tutar')], 'sayi'); assert.strictEqual(M.per.length, O.bilgi().kurye, 'personel listesi KURYE sayfasından');
  // hesaplanan sütunlar kayıt kartında salt okunur; temel sütunlar yazılabilir
  ['skod', 'sorumlu', 'tyil', 'esSon', 'genel', 'asama', 'yas', 'nsure', 'iliski', 'sayim', 'vkon'].forEach(function (a) { assert.ok(KT.hesapMi(E, KT.C(E, a)), a + ' hesaplanan sütun'); });
  ['durum', 'ndurum', 'talep', 'not', 'unit', 'hasta'].forEach(function (a) { assert.ok(!KT.hesapMi(E, KT.C(E, a)), a + ' yazılabilir'); });
  var bolumler = KT.alanlar(E).map(function (b) { return b.ad; }); assert.deepStrictEqual(bolumler, VK.BOLUM.es.map(function (z) { return z[0]; }), 'kayıt kartının bölümleri');
  assert.strictEqual(KT.alanlar(E).reduce(function (n, b) { return n + b.alan.length; }, 0), 47, 'kartta bütün sütunlar');
});

test('T.C. Kimlik No yalnız bağışçı satırının yanında durur: hiçbir tablo sütununda, küçük sayfada ve özette geçmez', function () {
  var Bt = V.bagisci, c = Bt.H.indexOf('T.C. KİMLİK NO');
  assert.ok(c >= 0 && Bt.gz[c] === 1 && Bt.k[c] === null && Bt.d[c].length === 0, 'kimlik sütunu boş');
  assert.ok(VK.gizliMi('T.C. KİMLİK NO') && VK.gizliMi('TC Kimlik Numarası') && VK.gizliMi('Pasaport No') && !VK.gizliMi('BAĞIŞÇI NO') && !VK.gizliMi('KİMLİK DOĞRULAMA'));
  assert.ok(B.tc.length > 500 && /^99\d{9}$/.test(B.tc[0]));
  var TC = {}; B.tc.forEach(function (t) { TC[t] = 1; });
  var bak = function (v, yer) { if (v != null && TC[String(v)]) assert.fail('T.C. kimlik no bulundu: ' + yer); };
  ['es', 'mih', 'mali', 'bagisci', 'hasta'].forEach(function (t) { V[t].d.forEach(function (D, cc) { D.forEach(function (v) { bak(v, t + ' › ' + V[t].H[cc]); }); }); });
  Object.keys(V.ek).forEach(function (a) { V.ek[a].R.forEach(function (r) { r.forEach(function (v) { bak(v, a); }); }); });
  // satırın yanında: her bağışçının kendi numarası; kartta VK.bagisci ile gelir
  assert.strictEqual(Bt.tc.length, Bt.n); assert.deepStrictEqual(Bt.tc.filter(Boolean).slice().sort(), B.tc.slice().sort()); assert.strictEqual(Bt.tcHata || 0, 0);
  B.model.don.slice(0, 200).forEach(function (d) { assert.strictEqual(VK.bagisci(Bt, d.no).tc, d.tc, d.no); });
  assert.strictEqual(Bt.tcDolu, B.tc.length, 'yükleme penceresinde kaç numara okunduğu'); var z = VK.denetle(V);
  var saklanan = JSON.stringify([VK.ozet(V, z), KT.disa(V.es), KT.disa(V.mih), KT.disa(V.mali), Object.assign({}, V.bagisci, { tc: null }), V.hasta]);
  assert.ok(saklanan.length > 100000); B.tc.forEach(function (t) { if (saklanan.indexOf(t) >= 0) assert.fail('saklanan veride T.C. kimlik no: ' + t); });
  assert.ok(VK.kisiBilgi(Bt, 0).every(function (z) { return !/KİMLİK/.test(z[0]); }), 'kişi kartında kimlik alanı yok');
});

test('eksiksizlik denetimi: dosyanın künyesi, sayfa listesi, kaynak dosya sayıları, anahtarlar, bölgeler ve yıllar uygulamadaki tablolarla tutar', function () {
  var R = VK.denetle(V);
  assert.deepStrictEqual(sorunlar(R), []); assert.ok(R.ok && R.sorun === 0);
  assert.deepStrictEqual(R.L.filter(function (z) { return z.ok === null; }).map(function (z) { return z.ad; }), ['TARİH'], 'yalnız takvim sayfası karşılaştırılmaz');
  var grup = {}; R.L.forEach(function (z) { grup[z.g] = (grup[z.g] || 0) + 1; });
  assert.strictEqual(grup['Kayıt sayıları (dosyanın künyesi)'], 11); assert.strictEqual(grup['Kaynak dosyalarla mutabakat (KONTROL)'], O.bilgi().kontrol.length); assert.strictEqual(grup['Anahtarlar ve ilişkiler'], 14);
  assert.strictEqual(grup['Bölgeler (BÖLGE sayfası)'], 4); assert.strictEqual(grup['Yıllar (BÖLGE ÖZET)'], 3); assert.strictEqual(grup['Sayfalar (ANA SAYFA’daki liste)'], Object.keys(O.bilgi().sayfa).length);
  assert.strictEqual(R.n, R.tamam); assert.ok(R.tamam > 100, 'yüzden çok kontrol');
  // uygulamanın saydıkları içeriğin düz sayımıyla aynı (tutar kuruşu kuruşuna)
  var bul = function (ad) { return R.L.filter(function (z) { return z.ad === ad; })[0]; }, top = r2(Md.gd.reduce(function (t, g) { return t + g.tutar; }, 0));
  assert.strictEqual(bul('Gider: sayıma giren tutar (₺)').u, top); assert.strictEqual(bul('Gider: toplam tutar (TL, bütün yıllar)').u, top); assert.strictEqual(bul('Süreç olayı (kayıtlardan üretilen)').u, O.bilgi().olay.length);
  assert.strictEqual(bul('Eşleşme → bağışçı kartı').u, Md.es.length); assert.strictEqual(bul('Gider → ürün taşıma süreci').k, Md.gd.filter(function (g) { return g.p; }).length);
  assert.strictEqual(bul("Eşleşmede olup Bilgi İşlem'de olmayan bağışçı").u, Md.don.filter(function (d) { return d.bi === 'YOK'; }).length);
  // saklanan özet
  var oz = VK.ozet(V, R); assert.ok(VK.ozetDogrula(oz) && oz.denetim.ok && oz.say.es === Md.es.length && !('es' in oz) && !('bagisci' in oz), 'özet tabloları taşımaz');
  assert.ok(!VK.ozetDogrula({}) && !VK.ozetDogrula(null));
});

test('eksiksizlik denetimi bozuk dosyayı yakalar: eksik satır, değişmiş tutar, kopuk bağ, yinelenen anahtar', function () {
  var dene = function (boz) { return ac(VKOrnek(DT, X, { bugun: BUGUN, boz: boz }).turkiye()).then(function (v) { var R = VK.denetle(v); assert.ok(!R.ok && R.sorun > 0, boz + ': denetim geçmemeli'); return sorunlar(R); }); };
  return dene('satir').then(function (S) {
    assert.ok(S.indexOf('Kayıt sayıları (dosyanın künyesi) › Eşleşme') >= 0 && S.indexOf('Kayıt sayıları (dosyanın künyesi) › Eşleşme: sayıma giren') >= 0 && S.indexOf('Sayfalar (ANA SAYFA’daki liste) › EŞLEŞME') >= 0, S.join(' | '));
    assert.ok(S.indexOf('Kaynak dosyalarla mutabakat (KONTROL) › Eşleşme: kayıt sayısı') >= 0 && S.some(function (x) { return /Bölgeler .* Eşleşme sayısı/.test(x); }) && S.some(function (x) { return /Yıllar .* Eşleşme/.test(x); }), 'kaynak sayıları, bölge ve yıl');
    return dene('tutar');
  }).then(function (S) {
    assert.ok(S.indexOf('Kayıt sayıları (dosyanın künyesi) › Gider: sayıma giren tutar (₺)') >= 0 && S.indexOf('Kaynak dosyalarla mutabakat (KONTROL) › Gider: toplam tutar (TL, bütün yıllar)') >= 0, S.join(' | '));
    assert.ok(S.some(function (x) { return /Bölgeler .* Toplam gider/.test(x); }) && S.some(function (x) { return /Yıllar .* Toplam gider/.test(x); }));
    assert.ok(S.indexOf('Kayıt sayıları (dosyanın künyesi) › Gider kaydı') < 0, 'satır sayısı tutuyor, yalnız tutar tutmuyor');
    return dene('bag');
  }).then(function (S) {
    assert.deepStrictEqual(S, ['Anahtarlar ve ilişkiler › Ürün taşıma → eşleşme kaydı']);
    return dene('anahtar');
  }).then(function (S) {
    assert.deepStrictEqual(S, ['Anahtarlar ve ilişkiler › GİDER: GİDER NO dolu ve tekil']);
  });
});

test('yapı: temel sütunu eksik ya da yapı sürümü tanınmayan dosya okunmaz', function () {
  return ac(VKOrnek(DT, X, { bugun: BUGUN, boz: 'baslik' }).turkiye()).then(function () { assert.fail('hata bekleniyordu'); }, function (e) {
    assert.ok(/EŞLEŞME sayfasında sütun eksik: NUMUNE DURUMU/.test(e.message), e.message);
    return ac(VKOrnek(DT, X, { bugun: BUGUN, boz: 'yapi' }).turkiye());
  }).then(function () { assert.fail('hata bekleniyordu'); }, function (e) { assert.ok(/yapı sürümü 3/.test(e.message) && /güncelleyin/.test(e.message), e.message); });
});

test('rol: yalnız istenen tablolar okunur; okunmayan tablonun kontrolleri atlanır, okunanlar denetlenir', function () {
  return ac(O.turkiye(), { al: { mih: 1 } }).then(function (v) {
    assert.ok(v.mih && !v.es && !v.mali && !v.bagisci && !v.hasta && v.ek['KURYE'] && v.kunye.say.es === Md.es.length);
    var R = VK.denetle(v); assert.deepStrictEqual(sorunlar(R), []); assert.ok(R.ok && R.atlanan > 30 && R.tamam > 15);
    var z = R.L.filter(function (x) { return x.ad === 'Eşleşme'; })[0]; assert.ok(z.ok === null && /bu rolde okunmadı/.test(z.not));
    assert.strictEqual(R.L.filter(function (x) { return x.ad === 'Ürün taşıma süreci'; })[0].ok, true);
  });
});

test('hesaplanan sütunların kuralları: dosyadaki bütün değerleri verir; örnek kayıtlarda tek tek', function () {
  assert.deepStrictEqual(VK.kuralDenetle(V).filter(function (z) { return z.fark; }), [], 'kurallar dosyadaki değerlerle aynı');
  assert.strictEqual(VK.kuralDenetle(V).length, 10 + 6 + 4);
  var g = DT.serial, hesap = function (fn, o, t) { return fn(function (k) { return k in o ? o[k] : null; }, t); };
  // ay ekleme: tam aylar takvimle (ay sonuna sığdırılır), kesir 30,4 günle
  assert.strictEqual(VK.ayEkle(g(2026, 1, 31), 1), g(2026, 2, 28)); assert.strictEqual(VK.ayEkle(g(2025, 11, 30), 3), g(2026, 2, 28)); assert.strictEqual(VK.ayEkle(g(2024, 1, 31), 1), g(2024, 2, 29));
  assert.strictEqual(VK.ayEkle(g(2026, 3, 15), 6), g(2026, 9, 15)); assert.strictEqual(VK.ayEkle(g(2026, 3, 15), 1.5), g(2026, 4, 15) + 15); assert.strictEqual(VK.ayEkle(g(2026, 10, 10), 3), g(2027, 1, 10));
  // eşleşme
  var e1 = hesap(VK.esHesap, { talep: g(2026, 3, 10), dy: 1990, ndurum: 'Alındı', nalim: g(2026, 3, 14), nteslim: g(2026, 3, 20), bolge: 'EGE', devir: 'Devir Yok' });
  assert.deepStrictEqual([e1.tyil, e1.sorumlu, e1.skod, e1.yas, e1.nsure, e1.ndtl, e1.esSon, e1.genel, e1.asama, e1.redBitis], [2026, 'EGE', 'EGE', 36, 4, 6, 'DTL Teslim - Sonuç Bekleniyor', 'EŞLEŞME - DTL Teslim - Sonuç Bekleniyor', '3 - DTL teslim edildi', null]);
  var e2 = hesap(VK.esHesap, { talep: g(2026, 3, 10), ndurum: 'Alındı', nalim: g(2026, 3, 9), bolge: 'EGE', devir: 'Devir', dbolge: 'ORTA ANADOLU', durum: 'Sistem İnaktivasyonu', red: 'Geçici Red', gecRed: 6, dtarih: g(2026, 4, 1) });
  assert.deepStrictEqual([e2.sorumlu, e2.skod, e2.yas, e2.nsure, e2.esSon, e2.asama, e2.redBitis], ['ORTA ANADOLU', 'OAN', null, null, 'Sistem İnaktivasyonu', '2 - Numune alındı', g(2026, 10, 1)], 'devirde yürüten bölge; numune talepten önceyse süre yok');
  assert.strictEqual(hesap(VK.esHesap, { bolge: 'EGE', devir: 'Devir' }).skod, 'EGE', 'devir yapılan bölge yazılmamışsa bağışın yapıldığı bölge');
  assert.strictEqual(hesap(VK.esHesap, { ndurum: 'Beklemede' }).esSon, 'Numune Bekleniyor'); assert.strictEqual(hesap(VK.esHesap, { ndurum: 'Alınmadı' }).esSon, 'Numune Alınmadı - Sonuç Girilmemiş'); assert.strictEqual(hesap(VK.esHesap, {}).esSon, 'Veri Eksik');
  var e3 = hesap(VK.esHesap, { ndurum: 'Alındı', nteslim: 1, durum: 'Nakil', utSon: 'YURT DIŞINA GÖNDERİLDİ', sonSurec: 7 });
  assert.deepStrictEqual([e3.genel, e3.asama], ['ÜRÜN TAŞIMA - YURT DIŞINA GÖNDERİLDİ', '6 - Ürün teslim edildi']);
  assert.strictEqual(hesap(VK.esHesap, { durum: 'Nakil' }).asama, '4 - Nakil / ürün taşıma süreci'); assert.strictEqual(hesap(VK.esHesap, { asama: '6 - Ürün teslim edildi', utSon: 'İPTAL', sonSurec: 9 }).asama, '6 - Ürün teslim edildi', 'önceki süreçte ulaşılan aşama düşmez');
  assert.strictEqual(hesap(VK.esHesap, { red: 'Kalıcı Red', gecRed: 6, dtarih: g(2026, 4, 1) }).redBitis, null, 'bitiş yalnız geçici redde');
  // ürün taşıma: son durumun sırası
  var m = function (o, t) { return hesap(VK.mihHesap, o, t == null ? BUGUN : t); }, T1 = g(2026, 11, 1);
  assert.deepStrictEqual([m({ teslim: 'TESLİM EDİLDİ', toplandi: 'TOPLANDI', yurt: 'YURT DIŞI' }).sonDurum, m({ teslim: 'TESLİM EDİLDİ' }).sonGrup], ['TESLİM EDİLDİ', 'TAMAMLANDI']);
  assert.strictEqual(m({ toplandi: 'TOPLANDI', yurt: 'YURT DIŞI' }).sonDurum, 'YURT DIŞINA GÖNDERİLDİ'); assert.strictEqual(m({ toplandi: 'TOPLANDI', yurt: 'YURT İÇİ', nmIl: 'YURT DIŞI' }).sonDurum, 'YURT DIŞINA GÖNDERİLDİ');
  assert.deepStrictEqual([m({ toplandi: 'TOPLANDI', yurt: 'YURT İÇİ' }).sonDurum, m({ toplandi: 'TOPLANDI', yurt: 'YURT İÇİ' }).sonGrup], ['TESLİM BEKLENİYOR', 'DEVAM EDİYOR']);
  assert.deepStrictEqual([m({ sds: 'Aferez Merkezi Reddi', top: T1 }).sonDurum, m({ sds: 'BAĞIŞÇI VAZGEÇTİ' }).sonGrup], ['AFEREZ MERKEZİ REDDİ', 'TOPLANMADAN SONLANDI']);
  assert.strictEqual(m({ sds: 'UYGUN', top: T1, tie: 'İPTAL' }).sonDurum, 'İPTAL'); assert.strictEqual(m({ sds: 'UYGUN', top: T1, tie: 'İPTAL', rtop: T1 + 90, rtie: '' }).sonDurum, 'SÜREÇ DEVAM EDİYOR', 'revize plan varsa onun ertelemesi / iptali geçerli');
  assert.deepStrictEqual([m({ sds: 'UYGUN', top: T1, tie: 'ERTELEME' }).sonDurum, m({ sds: 'UYGUN', top: T1 }).sonGrup], ['SONUÇ GİRİLMEMİŞ', 'VERİ EKSİK'], 'plan tarihi geçmiş');
  assert.strictEqual(m({ top: BUGUN + 5 }).sonDurum, 'SÜREÇ DEVAM EDİYOR'); assert.strictEqual(m({ top: T1, rtop: T1 + 5, top2: BUGUN + 1 }).sonDurum, 'SÜREÇ DEVAM EDİYOR', 'üç toplama tarihinin en ilerisi'); assert.strictEqual(m({}).sonDurum, 'SÜREÇ DEVAM EDİYOR');
  var m2 = m({ talep: g(2025, 12, 30), sk: 5, rsk: 9, tm: 'A MERKEZİ', rtm: 'B MERKEZİ', bolge: 'ORTA ANADOLU KHBM', kBolge: 'EGE KHBM' });
  assert.deepStrictEqual([m2.tyil, m2.sonsk, m2.gtm, m2.tkod, m2.kkod], [2025, 9, 'B MERKEZİ', 'OAN', 'EGE']);
  assert.deepStrictEqual([m({ kBolge: 'FİRMA' }).kkod, m({ kBolge: 'SAĞLIK BAKANLIĞI' }).kkod, m({}).kkod, m({ tm: 'A' }).gtm], ['FRM', 'SBK', null, 'A']);
  // gider
  var f = hesap(VK.maliHesap, { tarih: g(2026, 5, 3), bolge: 'GENEL MÜDÜRLÜK (KAN HİZMETLERİ)', not: '213--bağışçı uçak bileti', no: 42 });
  assert.deepStrictEqual([f.yil, f.bkod, f.hkod, f.gno], [2026, 'GNM', '213', '2026-00042']);
  assert.deepStrictEqual([hesap(VK.maliHesap, { bolge: 'İÇ ANADOLU', not: 'personel ücreti' }).bkod, hesap(VK.maliHesap, { not: 'personel ücreti' }).hkod, hesap(VK.maliHesap, { no: 3 }).gno], ['IAN', null, null]);
  for (var b = 0; b < 18; b++) { assert.strictEqual(VK.bolgeIdx(B.kod[b]), b); assert.strictEqual(VK.bolgeKod(b), B.kod[b]); assert.strictEqual(VK.bolgeAd(b), B.ad[b]); assert.strictEqual(GM.bolgeIdx(B.ad[b]), b); assert.strictEqual(GM.bolgeIdx(B.ad[b] + ' KHBM'), b); }
  assert.deepStrictEqual([VK.bolgeIdx('GNM'), VK.bolgeIdx('FRM'), VK.bolgeIdx(''), VK.bolgeKod(18), VK.bolgeKod(19)], [18, 19, -1, 'GNM', '']);
});

test('kayıt değişince hesaplanan sütunlar aynı kurallarla güncellenir; yeni kayıt anahtarını ve sayım alanlarını alır', function () {
  return ac(O.turkiye()).then(function (v) {
    var E = v.es, M = v.mih, F = v.mali, C = function (T, a) { return KT.C(T, a); };
    // numunesi alınmış, DTL’si bekleyen, devirsiz bir eşleşme: DTL teslim edilir, sonra devredilir
    var i = Md.es.filter(function (e) { return e.nd === 'Alındı' && e.dtl == null && !e.devir; })[0].i, e = Md.es[i], hedef = (e.bi + 3) % 18, deg = {};
    deg[C(E, 'nteslim')] = e.ntar + 4; KT.kaydet(E, i, deg);
    assert.deepStrictEqual([KT.alan(E, i, 'esSon'), KT.alan(E, i, 'asama'), KT.alan(E, i, 'ndtl'), KT.alan(E, i, 'genel')], ['DTL Teslim - Sonuç Bekleniyor', '3 - DTL teslim edildi', 4, 'EŞLEŞME - DTL Teslim - Sonuç Bekleniyor']);
    deg = {}; deg[C(E, 'devir')] = 'Devir'; deg[C(E, 'dbolge')] = B.ad[hedef]; deg[C(E, 'durum')] = 'Rezerve'; KT.kaydet(E, i, deg);
    assert.deepStrictEqual([KT.alan(E, i, 'skod'), KT.alan(E, i, 'sorumlu'), KT.alan(E, i, 'esSon'), KT.bolge(E, i)], [B.kod[hedef], B.ad[hedef], 'Rezerve', hedef]);
    assert.ok(E.deg[i][C(E, 'skod')] && E.deg[i][C(E, 'esSon')], 'hesaplanan sütundaki değişiklik de Excel’e yazılmak üzere izlenir');
    assert.ok(KT.geriAl(E, i)); assert.deepStrictEqual([KT.alan(E, i, 'skod'), KT.alan(E, i, 'esSon'), KT.alan(E, i, 'nteslim'), KT.alan(E, i, 'asama')], [B.kod[e.bi], e.esSon, null, e.asama], 'geri alınca dosyadaki hâl');
    assert.deepStrictEqual(KT.degisimSay(E), { deg: 0, yeni: 0 });
    // yeni eşleşme: numara, yıl, bölge kodu, son durum, sayım alanları
    var y = {}; y[C(E, 'unit')] = 'T009990000001'; y[C(E, 'ad')] = 'UYDURMA YENİ BAĞIŞÇI'; y[C(E, 'hasta')] = 'UY99001P'; y[C(E, 'bolge')] = 'EGE'; y[C(E, 'talep')] = BUGUN; y[C(E, 'devir')] = 'Devir Yok'; y[C(E, 'ndurum')] = 'Beklemede'; y[C(E, 'dy')] = 1996;
    var r = KT.kaydet(E, -1, y), j = r.i;
    assert.deepStrictEqual([KT.alan(E, j, 'no'), KT.alan(E, j, 'tyil'), KT.alan(E, j, 'skod'), KT.alan(E, j, 'yas'), KT.alan(E, j, 'esSon'), KT.alan(E, j, 'asama'), KT.alan(E, j, 'iliski'), KT.alan(E, j, 'sayim')],
      [Md.es.length + 1, 2026, 'EGE', 30, 'Numune Bekleniyor', '1 - Eşleşme talebi', 'TÜRKİYE GENELİ', 'EVET']);
    // süreç: toplama iptal edilince son durum; teslim edilince tamamlandı
    var p = Md.mih.filter(function (q) { return q.son === 'SÜREÇ DEVAM EDİYOR' && q.sds === 'UYGUN' && q.rtop == null; })[0], k = p.sira, d2 = {};
    d2[C(M, 'tie')] = 'İPTAL'; KT.kaydet(M, k, d2);   // revize planı olmayan süreç: ilk planın iptali geçerlidir
    assert.deepStrictEqual([KT.alan(M, k, 'sonDurum'), KT.alan(M, k, 'sonGrup')], ['İPTAL', 'TOPLANMADAN SONLANDI']);
    d2 = {}; d2[C(M, 'tie')] = null; d2[C(M, 'toplandi')] = 'TOPLANDI'; d2[C(M, 'teslim')] = 'TESLİM EDİLDİ'; d2[C(M, 'kBolge')] = 'EGE KHBM'; KT.kaydet(M, k, d2);
    assert.deepStrictEqual([KT.alan(M, k, 'sonDurum'), KT.alan(M, k, 'sonGrup'), KT.alan(M, k, 'kkod')], ['TESLİM EDİLDİ', 'TAMAMLANDI', 'EGE']);
    // gider: yeni kayıt numarasını alır (yıl + sıra no); tutar kuralı: sıfır hata, eksi uyarı
    var g = {}; g[C(F, 'tarih')] = DT.serial(2026, 12, 1); g[C(F, 'bolge')] = 'EGE'; g[C(F, 'fonk')] = 'MİHMANDARLIK'; g[C(F, 'kisi')] = 'PERSONEL'; g[C(F, 'not')] = '213--deneme'; g[C(F, 'tutar')] = 10.5;
    var s = KT.kaydet(F, -1, g), en = Math.max.apply(null, Md.gd.map(function (x) { return x.sira; }));
    assert.deepStrictEqual([KT.alan(F, s.i, 'no'), KT.alan(F, s.i, 'gno'), KT.alan(F, s.i, 'yil'), KT.alan(F, s.i, 'bkod'), KT.alan(F, s.i, 'hkod'), KT.alan(F, s.i, 'sayim')], [en + 1, '2026-' + ('00000' + (en + 1)).slice(-5), 2026, 'EGE', '213', 'EVET']);
    var sifir = {}; sifir[C(F, 'tutar')] = 0; assert.ok(KT.denetle(F, 0, sifir, BUGUN).hata.some(function (x) { return /sıfır olamaz/.test(x); }));
    var eksi = {}; eksi[C(F, 'tutar')] = -5; var de = KT.denetle(F, 0, eksi, BUGUN); assert.ok(!de.hata.length && de.uyari.some(function (x) { return /eksi/.test(x); }), 'iade eksi tutarla yazılabilir');
    var iade = Md.gd.filter(function (x) { return x.tutar < 0; })[0]; assert.ok(iade && KT.alan(F, Md.gd.indexOf(iade), 'tutar') === iade.tutar, 'dosyadaki eksi tutar olduğu gibi');
  });
});

test('süreç olayları: üç tablodan üretilir; dosyadaki SÜREÇ OLAYLARI ile olay olay aynı (17 olay türü)', function () {
  var say = VK.olaySay(tab), beklenen = O.bilgi().olay, A = [];
  VK.olayGez(tab, function (e) { A.push([e.unit, e.kod, e.tarih == null ? '' : e.tarih, e.sonuc || '', e.bkod || '', e.esNo == null ? '' : e.esNo, e.surecNo == null ? '' : e.surecNo, e.gno || '', typeof e.tutar === 'number' ? e.tutar.toFixed(2) : ''].join('|')); });
  assert.strictEqual(say.toplam, beklenen.length); assert.deepStrictEqual(A.sort(), beklenen, 'bağışçı, olay, tarih, sonuç, bölge, eşleşme, süreç, gider ve tutar');
  var turler = Object.keys(say.kod).map(Number).sort(function (x, y) { return x - y; }); assert.deepStrictEqual(turler, VK.OLAY_KOD, 'on yedi olay türünün hepsi örnekte var');
  assert.strictEqual(say.kod[10], Md.es.length); assert.strictEqual(say.kod[50], Md.mih.length); assert.strictEqual(say.kod[99], Md.gd.filter(function (g) { return g.p; }).length);
  // bir bağışçının günlüğü: ürünü teslim edilmiş, gideri olan süreç
  var p = Md.mih.filter(function (q) { return q.teslim && q.gd.length === 3; })[0], L = VK.olaylar(tab, { unit: p.d.no });
  assert.deepStrictEqual(L.map(function (e) { return e.kod; }).filter(function (k) { return k >= 50; }).sort(function (x, y) { return x - y; }), [50, 60].concat(p.rsk != null ? [62] : []).concat([70, 80]).concat(p.top2 != null ? [84] : []).concat([90, 95, 99, 99, 99]));
  for (var i = 1; i < L.length; i++) assert.ok(L[i].yer >= L[i - 1].yer, 'tarih sırasıyla');
  assert.ok(L.every(function (e) { return e.bolum && e.ad && VK.OLAY[e.kod][1] === e.ad; }));
  assert.strictEqual(r2(L.filter(function (e) { return e.kod === 99; }).reduce(function (t, e) { return t + e.tutar; }, 0)), r2(p.gd.reduce(function (t, g) { return t + g.tutar; }, 0)));
  assert.deepStrictEqual(VK.olaylar(tab, { unit: p.d.no.toLowerCase() + ' ' }).length, L.length, 'numara yazımı (harf, boşluk) fark etmez');
  // hastanın günlüğü: hastanın bütün eşleşmeleri ve süreçleri
  var h = Md.has.filter(function (x) { return x.es.length === 2 && x.kodTur === 'KOD'; })[0], H = VK.olaylar(tab, { hasta: h.kod });
  assert.strictEqual(H.filter(function (e) { return e.kod === 10; }).length, 2); assert.ok(H.every(function (e) { return e.hasta === h.kod; }));
  // toplanmadan sonlanan süreç: tarihsiz olay sürecin son tarihli olayından sonra gelir
  var q = Md.mih.filter(function (x) { return x.grup === 'TOPLANMADAN SONLANDI' && x.vazT == null; })[0], Q = VK.olaylar(tab, { unit: q.d.no }), i97 = Q.map(function (e) { return e.kod; }).indexOf(97);
  assert.ok(i97 > 0 && Q[i97].tarih == null && Q[i97].sonuc === q.son && Q[i97 - 1].surecNo === q.no, 'tarihsiz olay kendi sürecinin ardında');
  // rol: yalnız görülen tablonun olayları
  assert.ok(VK.olaylar({ es: tab.es, mih: null, mali: null }, { unit: p.d.no }).every(function (e) { return e.kod < 50; })); assert.deepStrictEqual(VK.olaylar(tab, { unit: '' }), []);
});

test('kişi kartları: bağışçı ve hasta numarasıyla bulunur; kimlik bilgileri Bilgi İşlem listesinden', function () {
  var Bt = V.bagisci, Ht = V.hasta, d = Md.don[3], k = VK.bagisci(Bt, d.no);
  assert.deepStrictEqual([k.ad, k.cins, k.dogT, k.dy, k.dogYer, k.nufusIl, k.ogr, k.meslek, k.kbm, k.kbmIl, k.bolgeKod, k.bolge, k.donasyon, k.sonKan, k.bilgiIslem], [d.ad, d.cins, d.dogT, d.dy, d.dogYer, d.nufus, d.ogr, d.meslek, d.kbm, d.kbmIl, B.kod[d.b], B.ad[d.b], d.kan, d.sonKan, true]);
  assert.strictEqual(VK.bagisci(Bt, ' ' + d.no.toLowerCase() + ' ').i, 3); assert.strictEqual(VK.bagisci(Bt, 'T000000000000'), null); assert.strictEqual(VK.bagisci(null, d.no), null);
  var yok = Md.don.filter(function (x) { return x.bi === 'YOK'; })[0], ky = VK.bagisci(Bt, yok.no); assert.ok(ky && ky.bilgiIslem === false && ky.dogT === null && ky.ad === yok.ad, 'Bilgi İşlem’de olmayan bağışçının kartı da var');
  assert.ok(VK.kisiDogrula(Bt) && VK.kisiDogrula(Ht) && !VK.kisiDogrula({}));
  var hi = VK.bul(Ht, Md.has[20].kod); assert.strictEqual(hi, 20); assert.strictEqual(VK.alan(Ht, hi, 'EŞLEŞME SAYISI'), Md.has[20].es.length); assert.strictEqual(VK.alan(Ht, hi, 'KOD TÜRÜ'), 'KOD');
  var adli = Md.has.filter(function (h) { return h.kodTur === 'AD SOYAD'; })[0]; assert.strictEqual(VK.alan(Ht, VK.bul(Ht, adli.kod), 'KOD TÜRÜ'), 'AD SOYAD');
  var ozet = VK.kisiBilgi(Bt, 3, { hesap: 1 }), temel = VK.kisiBilgi(Bt, 3, { hesap: 0 });
  assert.ok(ozet.length > 8 && ozet.every(function (z) { return z[2] === 1; }) && temel.every(function (z) { return z[2] === 0; }) && temel.some(function (z) { return z[0] === 'DOĞUM TARİHİ' && /^\d\d\.\d\d\.\d{4}$/.test(z[1]); }));
  assert.ok(ozet.some(function (z) { return z[0] === 'EŞLEŞME SAYISI' && z[1] === String(d.es.length); }));
});

test('mali işlerin ekleri küçük sayfalardan: bütçe, gelir dilimleri, aylık rapor sayıları, tıbbi sarf (yıl yıl)', function () {
  var m = VK.maliEk(V.ek), b26 = B.butce.filter(function (r) { return r[0] === 2026; })[0];
  assert.strictEqual(m.yil, 2026); assert.deepStrictEqual(Object.keys(m.yillik).map(Number), B.giderYillari.filter(function (y) { return y >= 2024; }));
  assert.deepStrictEqual([m.butce.butce, m.butce.gelir, m.butce.gider, m.butce.durum, m.butce.tupHedef, m.butce.tupTeslim, m.butce.tupKalan, m.butce.birim], [b26[1], b26[2], b26[5], b26[6], b26[9], b26[10], b26[11], 11000]);
  assert.strictEqual(m.butce.dilim.length, B.gelir.filter(function (r) { return r[2] === 2026; }).length); assert.ok(m.butce.dilim[0].tarih < m.butce.dilim[1].tarih);
  assert.strictEqual(m.aylikRapor.length, 12); assert.strictEqual(m.aylikRapor.filter(function (x) { return x.yi != null; }).length, 11, 'aralık ayının rapor sayısı yok');
  var a3 = B.aylik.filter(function (r) { return r[0] === 2026 && r[1] === 3; })[0]; assert.deepStrictEqual(m.aylikRapor[2], { yd: a3[17], yi: a3[16], mb: a3[18], kz: a3[19] });
  assert.strictEqual(r2(m.sarf.aylik.reduce(function (t, x) { return t + (x || 0); }, 0)), r2(B.sarf.reduce(function (t, r) { return t + (r[0] === 2026 ? r[9] : 0); }, 0))); assert.strictEqual(m.sarf.kalem.length, 2); assert.ok(m.sarf.kalem[0].toplam >= m.sarf.kalem[1].toplam);
  assert.strictEqual(m.yillik[2025].butce.butce, 9800000); assert.strictEqual(VK.maliEk({}), null);
  assert.deepStrictEqual(VK.personel(V.ek).slice(0, 2), [['UYDURMA PERSONEL 1-1', 'AVRUPA KHBM'], ['UYDURMA PERSONEL 1-2', 'AVRUPA KHBM']]);
});

test('Türkiye istatistikleri veri kaynağından: bölge × yıl sayıları dosyanın BÖLGE ÖZET’i ve içeriğin düz sayımıyla aynı', function () {
  var depo = GM.bos();
  return Promise.all(['es', 'mih', 'mali'].map(function (t) { return VK.gmVeri(V[t], V.ek, V.kunye, null).then(function (D) { depo[t] = D; }); })).then(function () {
    assert.deepStrictEqual([depo.es.n, depo.mih.n, depo.mali.n], [Md.es.length, Md.mih.length, Md.gd.length]); assert.strictEqual(depo.es.dosyaKontrol, Md.es.length);
    assert.deepStrictEqual(depo.es.vk, { surum: '2.0', uretim: DT.iso(BUGUN), kapsam: 'TÜRKİYE' }); assert.ok(depo.mali.butce && depo.mali.yillik && depo.mali.aylikRapor && depo.mali.sarf);
    var n = 0;
    B.ozetYillar.forEach(function (y) {
      var R = GM.model(depo, DT.serial(y, 1, 1), DT.serial(y, 12, 31), BUGUN);
      for (var b = -1; b <= 18; b++) {
        var z = b < 0 ? B.ozetTR[y] : B.ozet[b + '|' + y]; if (!z) continue;
        var es = b < 0 ? R.es.T : R.es.B[b], mih = b < 0 ? R.mih.T : R.mih.B[b], mali = b < 0 ? R.mali.T : R.mali.B[b], ad = y + ' ' + (b < 0 ? 'TR' : b === 18 ? 'GNM' : B.kod[b]);
        // Türkiye toplamında devir alınan = devir verilen (uydurma içerikte her devrin hedefi yazılıdır)
        assert.deepStrictEqual([es.talep, es.nAlindi, es.nAlinmadi, es.nBekliyor, es.dtl, es.devirGelen, es.devirGiden, es.nakil || 0, es.rezerve || 0, es.serbest || 0, es.vazgecti || 0, es.sInak || 0],
          [z.es, z.alindi, z.alinmadi, z.bekleyen, z.dtl, z.devirAlan, z.devirVeren, z.nakil, z.rezerve, z.serbest, z.vazgecti + z.bkIptal, z.sInak], ad + ' eşleşme');   // BÖLGE ÖZET’te iki sütun, uygulamada tek başlık: Vazgeçme
        assert.strictEqual(mih.talep, z.surec, ad + ' ürün taşıma süreci');
        assert.deepStrictEqual([mali.toplam, mali.fonk[0], mali.fonk[1], mali.fonk[2], mali.bagisci, mali.personel].map(r2), [z.gider, z.kaz, z.mihG, z.ut, z.bagG, z.perG].map(r2), ad + ' gider');
        n += 20;
      }
    });
    assert.ok(n > 800, 'karşılaştırılan ölçü: ' + n);
    var Mt = GM.model(depo, null, null, BUGUN).mutabakat; assert.ok(Mt.length >= 3 && Mt.every(function (z) { return z.ok; }), JSON.stringify(Mt.map(function (z) { return [z.ad, z.alinan, z.dosya, z.ok]; })));
    // veri kaynağının “UYGUN” yazdığı kayıt uyarı sayılmaz; uyarı yazılan kayıtlar sayılır
    var T = GM.model(depo, null, null, BUGUN).es.T; assert.strictEqual(T.vk, Md.es.filter(function (e) { return e.kontrol !== 'UYGUN'; }).length);
  });
});

test('bölge paketleri veri kaynağından: 18 bölgenin kayıtları içeriğin düz sayımıyla aynı; kimlik bilgileri bağışçı kartından, gider numarayla bağlı', function () {
  var S = BK.sayim(tab);
  var paket = function (t, b, kisi) { return JSON.parse(BK.metin(BK.kur(t, b, { today: BUGUN, uid: uid, surum: 'test', zaman: '2026-12-22T10:00:00.000Z', kisi: kisi }))); };
  for (var b = 0; b < 18; b++) {
    var z = B.bolge[b], p = paket(tab, b, V.bagisci);
    assert.deepStrictEqual([S[b].es, S[b].gelen, S[b].giden, S[b].surec, S[b].personel], [z.kendi + z.gelen, z.gelen, z.giden, z.surec, z.personel], z.ad + ' sayım');
    assert.deepStrictEqual([p.eslesme.kayitlar.length, p.donors.length, p.harcama.length, p.ozet.personel], [z.kendi + z.gelen, z.surec, z.bagisciGideri, z.personel], z.ad + ' paket');
    assert.strictEqual(p.eslesme.kayitlar.filter(function (x) { return !x.hasta; }).length, z.hastaAd, z.ad + ': hasta kodu yerine ad yazılmış kayıtta ad taşınmaz');
    assert.ok(JSON.stringify(p).indexOf('UYDURMA HASTA') < 0, 'hasta adı pakete girmez');
    assert.strictEqual(p.harcama.filter(function (h) { return h.donorId; }).length, z.bagliGider, z.ad + ' donöre bağlı gider');
    assert.ok(p.kaynak.es.vk && p.kaynak.mih.vk && p.kaynak.mali.vk, 'paket kaynağı veri kaynağı');
  }
  // örnek bölge: kayıt alanları
  var OA = 16, P = paket(tab, OA, V.bagisci), kendi = Md.es.filter(function (e) { return e.bi === OA && !e.devir && e.h.kodTur === 'KOD' && e.d.bi === 'VAR'; })[0], r = P.eslesme.kayitlar.filter(function (x) { return x.unit === kendi.d.no && x.hasta === kendi.h.kod; })[0];
  assert.ok(r, 'bölgenin kendi kaydı pakette');
  assert.deepStrictEqual([r.ad, r.talep, r.tr.esNo, r.tr.genel, r.tr.asama, r.tr.dogT, r.tr.dogYer, r.tr.ogr, r.tr.meslek, r.tr.donasyon], [kendi.d.ad, kendi.talep, kendi.no, kendi.genel, kendi.asama, kendi.d.dogT, kendi.d.dogYer, kendi.d.ogr, kendi.d.meslek, kendi.d.kan]);
  var surec = Md.mih.filter(function (q) { return q.b === OA && q.gd.length; })[0], dn = P.donors.filter(function (x) { return x.dno === surec.d.no; })[0];
  assert.ok(dn && dn.tr.surecNo === surec.no && dn.tr.esNo === surec.e.no && dn.tr.sonDurum === surec.son && dn.ad === surec.d.ad, 'donör süreci eşleşmesine ve bağışçısına numarayla bağlı');
  var hr = P.harcama.filter(function (h) { return h.donorId === dn.id; }); assert.strictEqual(hr.length, surec.gd.length); assert.strictEqual(r2(hr.reduce(function (t, h) { return t + h.tutar; }, 0)), r2(surec.gd.reduce(function (t, g) { return t + g.tutar; }, 0)));
  assert.ok(P.harcama.some(function (h) { return !h.donorId; }), 'tabloda olmayan bağışçının gideri bağsız kalır');
  // kişi kartı verilmezse kimlik alanları boş kalır (uydurulmaz)
  var Pk = paket(tab, OA, null), rk = Pk.eslesme.kayitlar.filter(function (x) { return x.unit === kendi.d.no && x.hasta === kendi.h.kod; })[0]; assert.ok(rk && rk.tr.dogT == null && !rk.tr.meslek);
});

test('bölge dosyası: tanınır, bölgenin kendi sayılarıyla denetlenir; bölge paketi Türkiye dosyasından ayrılan dilimle aynı', function () {
  var sade = function (p) {   // kimlikler (uid) dışında paketin içeriği; harcama donörüne numarasıyla bağlanır
    var dn = {}; p.donors.forEach(function (d) { dn[d.id] = [d.dno, d.hk, d.sk, d.top].join('|'); });
    var k = function (L, fn) { return L.map(function (r) { var o = JSON.parse(JSON.stringify(r)); delete o.id; delete o.no; if (fn) fn(o); return JSON.stringify(o); }).sort(); };
    return { es: k(p.eslesme.kayitlar), dn: k(p.donors), hr: k(p.harcama, function (o) { o.donorId = o.donorId ? dn[o.donorId] : null; }), personel: JSON.stringify(p.listeler.personel || null), bas: p.eslesme.bas };
  };
  var o = { today: BUGUN, uid: uid, surum: 'test', zaman: '2026-12-22T10:00:00.000Z' }, sira = Promise.resolve(), top = 0;
  for (var b = 0; b < 18; b++) (function (b) {
    sira = sira.then(function () { return ac(O.bolge(b)); }).then(function (v) {
      var K = v.kunye, bl = O.bilgi(b);
      assert.deepStrictEqual([K.kapsam, K.bolge, K.bolgeKod, K.bolgeAd], ['BÖLGE', b, B.kod[b], B.ad[b]]); assert.deepStrictEqual(K.say, bl.say); assert.ok(/bölge dosyası/.test(VK.kunyeYazi(K)));
      assert.ok(!v.ek['GELİR'] && !v.ek['BÜTÇE'] && !v.ek['TIBBİ SARF'], 'bölge dosyasında gelir, bütçe, tıbbi sarf yok');
      var R = VK.denetle(v); assert.deepStrictEqual(sorunlar(R), [], B.ad[b]); assert.ok(R.ok);
      assert.deepStrictEqual(R.L.filter(function (z) { return z.ok === null; }).map(function (z) { return z.ad; }).sort(), ['Bağışçı: T.C. kimlik no dolu kart', 'TARİH'], 'kimlik sayısı ve takvim dışında her şey karşılaştırılır');
      assert.strictEqual(R.L.filter(function (z) { return z.g === 'Kaynak dosyalarla mutabakat (KONTROL)' && z.ok === true; }).length, bl.kontrol.length - 1, 'bölgenin kendi sayıları');
      assert.ok(K.say.es > K.say.esSayim || b < 0 || K.say.es === K.say.esSayim); assert.deepStrictEqual(VK.kuralDenetle(v).filter(function (z) { return z.fark; }), []);
      var p1 = BK.kur(tab, b, Object.assign({ kisi: V.bagisci }, o)), p2 = BK.kur({ es: v.es, mih: v.mih, mali: v.mali }, b, Object.assign({ kisi: v.bagisci }, o)), s1 = sade(JSON.parse(BK.metin(p1))), s2 = sade(JSON.parse(BK.metin(p2)));
      assert.deepStrictEqual(s2.es, s1.es, B.ad[b] + ' eşleşme kayıtları'); assert.deepStrictEqual(s2.dn, s1.dn, B.ad[b] + ' donör süreçleri'); assert.deepStrictEqual(s2.hr, s1.hr, B.ad[b] + ' harcamalar');
      assert.strictEqual(s2.personel, s1.personel); assert.strictEqual(s2.bas, s1.bas);
      top += s2.es.length;
    });
  })(b);
  return sira.then(function () { assert.strictEqual(top, B.bolge.reduce(function (t, z) { return t + z.kendi + z.gelen; }, 0), 'devredilen kayıt iki bölgenin paketinde'); });
});

test('Excel’e yazma: değişen hücreler ve yeni kayıt kaynağın kendi sayfasına, yeni bağışçının ve hastanın kartı kişi sayfalarına yazılır; künye güncellenir, dosya yeniden yüklenir ve denetimden geçer', function () {
  var buf0 = O.turkiye();
  return ac(buf0).then(function (v) {
    var E = v.es, C = function (a) { return KT.C(E, a); }, i = Md.es.filter(function (e) { return e.nd === 'Alındı' && e.dtl == null && !e.devir; })[0].i, e = Md.es[i], deg = {}, kisi = { bagisci: v.bagisci, hasta: v.hasta };
    assert.deepStrictEqual(VK.kartEksik({ es: E, mih: v.mih }, kisi), { bagisci: [], hasta: [] }, 'dosyadaki her kaydın kartı var');
    deg[C('nteslim')] = e.ntar + 4; deg[C('not')] = 'UYDURMA düzeltme & <işaret>'; KT.kaydet(E, i, deg);
    // yeni kayıt: kartı olmayan bağışçı ve hasta; ikinci yeni kayıt: kartı olan bağışçı, aynı yeni hasta
    var y = {}; y[C('unit')] = 'T009990000001'; y[C('ad')] = 'UYDURMA YENİ BAĞIŞÇI'; y[C('hasta')] = 'UY99001P'; y[C('hturu')] = 'Yurt Dışı'; y[C('bolge')] = 'EGE'; y[C('talep')] = BUGUN - 1; y[C('devir')] = 'Devir Yok'; y[C('ndurum')] = 'Beklemede'; y[C('dy')] = 1996;
    y[C('cins')] = 'Kadın'; y[C('kbm')] = 'UYDURMA KBM'; KT.kaydet(E, -1, y);
    var y2 = {}; y2[C('unit')] = Md.don[5].no; y2[C('ad')] = Md.don[5].ad; y2[C('hasta')] = 'uy99001p'; y2[C('bolge')] = 'EGE'; y2[C('talep')] = BUGUN - 1; y2[C('devir')] = 'Devir Yok'; y2[C('ndurum')] = 'Beklemede'; KT.kaydet(E, -1, y2);
    var ds = KT.degisimSay(E), yz = KT.yazim(E), oz = VK.ozet(v, VK.denetle(v)), nB = v.bagisci.n, nH = v.hasta.n;
    assert.deepStrictEqual(ds, { deg: 1, yeni: 2 }); assert.strictEqual(yz.sayfa, 'EŞLEŞME'); assert.strictEqual(yz.sonSatir, Md.es.length + 1); assert.strictEqual(yz.yeni.length, 2);
    return XT.tabloYaz(buf0, yz).then(function (R) {
      assert.strictEqual(R.eklenen, 2); assert.ok(R.degisen >= 2);
      KT.temelYap(E, 'YENİ.xlsx');
      var eksik = VK.kartEksik({ es: E, mih: null }, kisi);
      assert.deepStrictEqual(eksik, { bagisci: [{ no: 'T009990000001', ad: 'UYDURMA YENİ BAĞIŞÇI', cins: 'Kadın', dy: 1996, nufusIl: '', kbm: 'UYDURMA KBM', kbmIl: '', bolgeKod: 'EGE', bolge: 'EGE' }], hasta: [{ kod: 'UY99001P', tur: 'Yurt Dışı', kaynak: 'EŞLEŞME' }] }, 'bir bağışçı, bir hasta (aynı hasta iki kayıtta bir kart)');
      var kart = VK.kartYazim(kisi, eksik);
      assert.deepStrictEqual([kart.bagisci.sayfa, kart.bagisci.sonSatir, kart.bagisci.yeni.length, kart.hasta.sayfa, kart.hasta.sonSatir, kart.hasta.yeni.length], ['BAĞIŞÇI', nB + 1, 1, 'HASTA', nH + 1, 1]);
      assert.deepStrictEqual([v.bagisci.n, v.hasta.n, VK.bagisci(v.bagisci, 'T009990000001').bilgiIslem, VK.alan(v.hasta, VK.bul(v.hasta, 'UY99001P'), 'KOD TÜRÜ')], [nB + 1, nH + 1, false, 'KOD'], 'bellekteki kişi tabloları da güncel');
      assert.deepStrictEqual(VK.kartEksik({ es: E, mih: v.mih }, kisi), { bagisci: [], hasta: [] }); assert.deepStrictEqual(VK.kartYazim(kisi, { bagisci: [], hasta: [] }), { bagisci: null, hasta: null });
      return XT.tabloYaz(ab(R.bytes), kart.bagisci).then(function (Rb) { return XT.tabloYaz(ab(Rb.bytes), kart.hasta); }).then(function (Rh) {
        var ky = VK.kunyeYazim(oz, { es: E, mih: null, mali: null, bagisci: v.bagisci, hasta: v.hasta }, 'EŞLEŞME 1 kayıt değişti, 2 kayıt eklendi · 1 bağışçı kartı, 1 hasta kartı eklendi', BUGUN + 1);
        assert.ok(ky && ky.sayfa === 'DOSYA BİLGİSİ' && ky.yeni.length === 2 && Object.keys(ky.deg).length === 4, 'künyede dört sayı değişir (eşleşme, sayıma giren, bağışçı, hasta), iki satır eklenir');
        assert.deepStrictEqual([oz.kunye.say.es, oz.kunye.say.esSayim, oz.kunye.say.bagisci, oz.kunye.say.hasta, oz.kunye.uygulama], [Md.es.length + 2, Md.es.length + 2, nB + 1, nH + 1, DT.iso(BUGUN + 1)], 'bellekteki künye de güncel');
        return XT.tabloYaz(ab(Rh.bytes), ky);
      });
    }).then(function (R2) {
      var buf1 = ab(R2.bytes);
      return Promise.all([ac(buf1), hucreler(buf0, 'EŞLEŞME'), hucreler(buf1, 'EŞLEŞME'), hucreler(buf0, 'GİDER'), hucreler(buf1, 'GİDER'), hucreler(buf0, 'BAĞIŞÇI'), hucreler(buf1, 'BAĞIŞÇI'), hucreler(buf0, 'DOSYA BİLGİSİ'), hucreler(buf1, 'DOSYA BİLGİSİ'),
        hucreler(buf0, 'HASTA'), hucreler(buf1, 'HASTA'), hucreler(buf0, 'ÜRÜN TAŞIMA'), hucreler(buf1, 'ÜRÜN TAŞIMA')]);
    }).then(function (r) {
      var v2 = r[0], E2 = v2.es, j = Md.es.length;
      // yeniden okunan dosya: kayıt sayısı iki artmış, değişen ve eklenen değerler yerinde, hesaplananlar da yazılmış
      assert.strictEqual(E2.n, j + 2); assert.deepStrictEqual([KT.alan(E2, i, 'nteslim'), KT.alan(E2, i, 'not'), KT.alan(E2, i, 'esSon'), KT.alan(E2, i, 'asama')], [e.ntar + 4, 'UYDURMA düzeltme & <işaret>', 'DTL Teslim - Sonuç Bekleniyor', '3 - DTL teslim edildi']);
      assert.deepStrictEqual([KT.alan(E2, j, 'no'), KT.alan(E2, j, 'unit'), KT.alan(E2, j, 'talep'), KT.alan(E2, j, 'skod'), KT.alan(E2, j, 'esSon'), KT.alan(E2, j, 'sayim'), KT.alan(E2, j, 'iliski'), KT.alan(E2, j + 1, 'no')], [j + 1, 'T009990000001', BUGUN - 1, 'EGE', 'Numune Bekleniyor', 'EVET', 'TÜRKİYE GENELİ', j + 2]);
      // yeni bağışçının ve hastanın kartı dosyada: kimlik alanları kayıttaki kadarıyla, Bilgi İşlem kaydı yok
      var kb = VK.bagisci(v2.bagisci, 'T009990000001'); assert.deepStrictEqual([v2.bagisci.n, kb.ad, kb.cins, kb.dy, kb.kbm, kb.bolgeKod, kb.bolge, kb.bilgiIslem, kb.dogT], [Md.don.length + 1, 'UYDURMA YENİ BAĞIŞÇI', 'Kadın', 1996, 'UYDURMA KBM', 'EGE', 'EGE', false, null]);
      var hi = VK.bul(v2.hasta, 'UY99001P'); assert.deepStrictEqual([v2.hasta.n, VK.alan(v2.hasta, hi, 'KOD TÜRÜ'), VK.alan(v2.hasta, hi, 'HASTA TÜRÜ'), VK.alan(v2.hasta, hi, 'KAYNAK')], [Md.has.length + 1, 'KOD', 'Yurt Dışı', 'EŞLEŞME']);
      // yalnız dokunulan hücreler değişti: eşleşme sayfasında değişen satır ve iki yeni satır; kişi sayfalarında birer yeni satır; öbür sayfalar aynı
      var fark = function (once, sonra) { assert.deepStrictEqual(Object.keys(once).filter(function (k) { return !(k in sonra); }), [], 'silinen hücre yok'); return Object.keys(sonra).filter(function (k) { return once[k] !== sonra[k]; }); };
      var fE = fark(r[1], r[2]); assert.ok(fE.length > 20 && fE.every(function (k) { var s = +k.split(':')[0]; return s === i + 2 || s === j + 2 || s === j + 3; }), 'eşleşmede değişen hücreler yalnız üç satırda');
      var fB = fark(r[5], r[6]); assert.ok(fB.length === 8 && fB.every(function (k) { return +k.split(':')[0] === Md.don.length + 2; }), 'bağışçı sayfasında tek yeni satır: ' + fB.join(','));
      var fH = fark(r[9], r[10]); assert.ok(fH.length === 4 && fH.every(function (k) { return +k.split(':')[0] === Md.has.length + 2; }), 'hasta sayfasında tek yeni satır');
      assert.deepStrictEqual(r[4], r[3], 'GİDER sayfası aynı'); assert.deepStrictEqual(r[12], r[11], 'ÜRÜN TAŞIMA sayfası aynı');
      assert.strictEqual(fark(r[7], r[8]).length, 4 + 6, 'künyede dört sayı ve iki yeni satır (üçer hücre)');
      // yeniden yükleme: künye tablolarla, ilişkiler kartlarla tutar; üretim günündeki özetler bilgi olarak kalır, yüklemeyi durdurmaz
      assert.deepStrictEqual([v2.kunye.say.es, v2.kunye.say.bagisci, v2.kunye.say.hasta, v2.kunye.uygulama], [j + 2, Md.don.length + 1, Md.has.length + 1, DT.iso(BUGUN + 1)]);
      assert.ok(/EŞLEŞME 1 kayıt değişti/.test(v2.kunye.uygulamaNot) && /uygulamada güncellendi/.test(VK.kunyeYazi(v2.kunye)));
      var R = VK.denetle(v2); assert.deepStrictEqual(sorunlar(R), []); assert.ok(R.ok);
      var bul = function (ad) { return R.L.filter(function (z) { return z.ad === ad; })[0]; };
      assert.deepStrictEqual([bul('Eşleşme').ok, bul('Bağışçı').ok, bul('Hasta').ok, bul('Eşleşme → bağışçı kartı').ok, bul('Eşleşme → hasta kartı').ok, bul('EŞLEŞME: EŞLEŞME NO dolu ve tekil').ok], [true, true, true, true, true, true], 'künyedeki güncel sayılar ve ilişkiler tutuyor');
      var bilgi = R.L.filter(function (z) { return z.ok === null && /üretim günündeki/.test(z.not); }).map(function (z) { return z.ad; });
      assert.ok(bilgi.indexOf('EŞLEŞME') >= 0 && bilgi.indexOf('BAĞIŞÇI') >= 0 && bilgi.indexOf('Eşleşme: kayıt sayısı') >= 0 && bilgi.some(function (a) { return /^Eşleşme sayısı \(sorumlu bölge\)/.test(a); }), 'üretim günündeki sayılar bilgi: ' + bilgi.join(' | '));
      // ikinci yazım: değişiklik notu birikir
      var oz2 = VK.ozet(v2, R); VK.kunyeYazim(oz2, { es: E2, mih: null, mali: null }, 'EŞLEŞME 2 kayıt değişti', BUGUN + 2);
      assert.ok(oz2.kunye.uygulama === DT.iso(BUGUN + 2) && oz2.kunye.uygulamaNot.split(' | ').length === 2);
    });
  });
});

test('kişi kartı: ürün taşıma sürecinden gelen yeni bağışçı ve hasta; kişi tablosu yoksa kart aranmaz; hasta kodunun türü', function () {
  return ac(O.turkiye()).then(function (v) {
    var M = v.mih, C = function (a) { return KT.C(M, a); }, y = {};
    y[C('barkod')] = 'T009990000002'; y[C('ad')] = 'UYDURMA SÜREÇ BAĞIŞÇISI'; y[C('hasta')] = 'UY99002P'; y[C('bolge')] = 'EGE KHBM'; y[C('talep')] = BUGUN; KT.kaydet(M, -1, y);
    var ek = VK.kartEksik({ es: v.es, mih: M }, { bagisci: v.bagisci, hasta: v.hasta });
    assert.deepStrictEqual(ek, { bagisci: [{ no: 'T009990000002', ad: 'UYDURMA SÜREÇ BAĞIŞÇISI', cins: '', dy: null, nufusIl: '', kbm: '', kbmIl: '', bolgeKod: '', bolge: '' }], hasta: [{ kod: 'UY99002P', tur: '', kaynak: 'YALNIZ ÜRÜN TAŞIMA' }] });
    assert.deepStrictEqual(VK.kartEksik({ es: v.es, mih: M }, { bagisci: null, hasta: null }), { bagisci: [], hasta: [] }, 'kişi tablosu bu rolde yoksa kart eklenmez');
    assert.deepStrictEqual(['UY10007P', 'uy 10008 p', 'ABC-778', 'UYDURMA HASTA ABC', '12345'].map(VK.hastaKodTuru), ['KOD', 'KOD', 'DİĞER KOD', 'AD SOYAD', 'DİĞER KOD']);
  });
});

(function calis(k) {
  if (k >= testler.length) { console.log('Veri kaynağı (veri-kaynagi.js) testleri: ' + gecen + ' / ' + testler.length + ' geçti'); process.exit(gecen === testler.length ? 0 : 1); return; }
  var t = testler[k];
  Promise.resolve().then(t[1]).then(function () { gecen++; console.log('  ✓ ' + t[0]); }, function (e) { console.log('  ✗ ' + t[0] + '\n    ' + (e && e.stack || e)); }).then(function () { calis(k + 1); });
})(0);
