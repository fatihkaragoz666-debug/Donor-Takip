/* Türkiye Geneli · Genel Müdürlük Excel dosyaları (js/gm.js) testleri. Yalnız uydurma veri kullanılır (tests/gm-ornek.js).
 * Çalıştırma: node tests/gm.test.js
 */
'use strict';
var assert = require('assert');
var path = require('path');
global.window = global;
var W = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'www', 'js');
['defaults', 'logic', 'xlsx-io', 'gm'].forEach(function (f) { require(path.join(W, f + '.js')); });
var DT = global.DT, X = global.XLSXIO, GM = global.GM;
var BUGUN = DT.serial(2026, 12, 17), O = require('./gm-ornek.js')(DT, X, BUGUN), B = O.b;

var testler = [], gecen = 0;
function test(ad, fn) { testler.push([ad, fn]); }
function yakin(a, b, ad) { assert.ok(Math.abs(a - b) < 0.01, (ad || '') + ' ' + a + ' ≠ ' + b); }
var depo = GM.bos(), M = null;
function bolge(R, ad) { var i = GM.bolgeIdx(ad); return R.bolgeler[i]; }

test('bölge adları: KHBM / BKM / GVM ekleri ve kısa yazımlar aynı bölgeye düşer', function () {
  assert.strictEqual(GM.bolgeIdx('EGE KHBM'), GM.bolgeIdx('Ege BKM'));
  assert.strictEqual(GM.bolgeIdx('Ege Bölge Kan Merkezi'), GM.bolgeIdx('EGE'));
  assert.strictEqual(GM.bolgeIdx('GÜNEY BATI KHBM'), GM.bolgeIdx('GÜNEY BATI ANADOLU BKM'));
  assert.strictEqual(GM.bolgeIdx('İÇ ANADOLU KHBM'), GM.bolgeIdx('iç anadolu'));
  assert.strictEqual(GM.bolgeIdx('KAN HİZMETLERİ'), GM.B_GM);
  assert.strictEqual(GM.bolgeIdx('FİRMA'), GM.B_DIGER);
  assert.strictEqual(GM.bolgeIdx(''), -1);
  assert.strictEqual(GM.BOLGE.length, 20);
  O.bolge.forEach(function (b) { var i = GM.bolgeIdx(b + ' KHBM'); assert.ok(i >= 0 && i < 18, b + ' tanınmadı'); });
});

test('dosya türü sayfa adından tanınır; yabancı dosya reddedilir', function () {
  assert.strictEqual(GM.tani(['ANA TABLO', 'Kontrol']), 'es');
  assert.strictEqual(GM.tani(['URUN_TASIMA']), 'mih');
  assert.strictEqual(GM.tani(['GİDER', 'Aylık Rapor']), 'mali');
  assert.strictEqual(GM.tani(['Sayfa1']), null);
  var b = X.buildXlsx([{ name: 'Sayfa1', cols: [10], rows: [['a']] }]);
  return GM.oku(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)).then(function () { assert.fail('yabancı dosya alındı'); }, function (e) { assert.ok(/Genel Müdürlük/.test(e.message)); });
});

test('üç dosya okunur: tür, kayıt sayısı, boş şablon satırları atlanır', function () {
  return GM.oku(O.es, { dosya: 'es.xlsx', zaman: 1000 }).then(function (r) {
    assert.strictEqual(r.tur, 'es'); assert.strictEqual(r.veri.n, B.es.n); assert.strictEqual(r.veri.dosyaKontrol, B.es.n);
    assert.ok(r.veri.sutunYok.indexOf('son') >= 0, 'Son Durum sütunu yokken de okunmalı');
    depo.es = r.veri;
    return GM.oku(O.mih, { dosya: 'mih.xlsx', zaman: 2000 });
  }).then(function (r) {
    assert.strictEqual(r.tur, 'mih'); assert.strictEqual(r.veri.n, B.mih.n); depo.mih = r.veri;
    return GM.oku(O.mali, { dosya: 'mali.xlsx', zaman: 3000 });
  }).then(function (r) {
    assert.strictEqual(r.tur, 'mali'); assert.strictEqual(r.veri.n, B.mali.n, 'boş şablon satırları sayılmamalı'); depo.mali = r.veri;
    assert.deepStrictEqual(GM.dogrula(depo), { ok: true });
  });
});

test('kişisel bilgi depoya girmez: ad soyad, hasta kodu, notlar, kurye adları', function () {
  var j = JSON.stringify(GM.disa(depo));
  ['UYDURMA BAĞIŞÇI', 'UYD-HASTA', 'UYD-HK', 'UYDURMA NOT', 'UYDURMA MİH NOTU', 'UYDURMA KURYE', 'UYDURMA GİDER BAĞIŞÇISI', 'UYDURMA HASTA ADI'].forEach(function (s) {
    assert.ok(j.indexOf(s) < 0, '“' + s + '” depoda bulundu');
  });
  assert.ok(j.indexOf('T00700000000') >= 0, 'barkod (Unit No) eşleştirme için saklanır');
  assert.strictEqual(depo.mih.kuryeSayisi, Object.keys(B.mih.kurye).length);
  assert.strictEqual(depo.mali.bagisciSayisi, Object.keys(B.mali.bagisci).length);
});

test('akışla okuma ile bütün metinle okuma aynı sonucu verir', function () {
  X.forceJsInflate = true;
  return GM.oku(O.es, { dosya: 'es.xlsx', zaman: 1000 }).then(function (r) {
    X.forceJsInflate = false;
    assert.deepStrictEqual(r.veri.k, depo.es.k);
    assert.deepStrictEqual(r.veri.s, depo.es.s);
  }, function (e) { X.forceJsInflate = false; throw e; });
});

test('eşleşme (tüm kayıtlar): toplamlar düz sayımla aynı', function () {
  M = GM.model(depo, null, null, BUGUN);
  var E = M.es.T;
  assert.strictEqual(E.talep, B.es.n);
  assert.strictEqual(E.nAlindi, B.es.numune); assert.strictEqual(E.dtl, B.es.dtl); assert.strictEqual(E.nakil, B.es.nakil);
  assert.strictEqual(E.vazTop, B.es.vaz); assert.strictEqual(E.sInak, B.es.inak);
  assert.strictEqual(E.sonucYok, B.es.sonucYok); assert.strictEqual(E.bekT, B.es.bekT); assert.strictEqual(E.bekN, B.es.bekN);
  assert.strictEqual(E.devirGiden, B.es.devir); assert.strictEqual(E.devirGelen, B.es.devir);
  assert.strictEqual(E.aNumune, B.es.numune, 'tüm kayıtlarda dönem işi = toplam'); assert.strictEqual(E.aDtl, B.es.dtl);
  assert.strictEqual(M.es.sonDurum.reduce(function (a, r) { return a + r[1]; }, 0), B.es.n, 'her kayıt tek bir son duruma düşer');
  assert.strictEqual(M.es.vazNeden.reduce(function (a, r) { return a + r[1]; }, 0), B.es.vaz);
  assert.strictEqual(M.es.inakNeden.reduce(function (a, r) { return a + r[1]; }, 0), B.es.inak);
});

test('eşleşme: bölgelere dağılım (kısa yazılan bölge adı dahil) ve yıllık dizi', function () {
  // her eşleşme, yürüten (sorumlu) bölgede sayılır; devir verilen bağışta bulunulan bölgeye, devir alınan devir yapılan bölgeye yazılır
  O.bolge.forEach(function (b) { assert.strictEqual(bolge(M, b).es.talep, B.es.bolge[b] || 0, b); assert.strictEqual(bolge(M, b).es.devirGiden, B.es.devirVeren[b] || 0, b + ' devir veren'); assert.strictEqual(bolge(M, b).es.devirGelen, B.es.devirAlan[b] || 0, b + ' devir alan'); });
  assert.strictEqual(O.bolge.reduce(function (a, b) { return a + bolge(M, b).es.talep; }, 0), B.es.n, 'her eşleşme tam bir bölgede');
  assert.strictEqual(M.bolgeler[GM.B_DIGER].es.talep, 0, 'tanınmayan bölge yok');
  var y = M.seri.es.yillik, i26 = y.yil.indexOf(2026);
  assert.strictEqual(y.talep[i26], B.es.y2026);
  assert.strictEqual(y.talep.reduce(function (a, v) { return a + v; }, 0), B.es.n);
  var bek = M.seri.es.bekYas;
  assert.strictEqual(bek.n.reduce(function (a, v) { return a + v; }, 0), B.es.bekN);
  assert.strictEqual(bek.t.reduce(function (a, v) { return a + v; }, 0), B.es.bekT);
});

test('dönem: 2026 talepleri ve önceki dönemle karşılaştırma', function () {
  var R = GM.model(depo, DT.serial(2026, 1, 1), DT.serial(2026, 12, 31), BUGUN);
  assert.strictEqual(R.es.T.talep, B.es.y2026);
  assert.ok(R.onceki && R.onceki.kismi, 'yıl sürerken önceki yılın aynı gün sayısı');
  assert.strictEqual(R.onceki.from, DT.serial(2025, 1, 1));
  assert.strictEqual(R.onceki.to, DT.serial(2025, 1, 1) + (BUGUN - DT.serial(2026, 1, 1)));
  assert.ok(R.on.es.talep > 0 && R.on.es.talep < B.es.n);
  var G = GM.model(depo, DT.serial(2025, 1, 1), DT.serial(2025, 12, 31), BUGUN);
  assert.deepStrictEqual(G.onceki, { from: DT.serial(2024, 1, 1), to: DT.serial(2024, 12, 31) });
});

test('mihmandarlık: sağlık kontrolü, toplanan, taşıma, kurye, plan ve erteleme', function () {
  var Q = M.mih.T;
  assert.strictEqual(Q.talep, B.mih.n); assert.strictEqual(Q.sk, B.mih.sk); assert.strictEqual(Q.uygun, B.mih.uygun);
  assert.strictEqual(Q.top, B.mih.top); assert.strictEqual(Q.topYI, B.mih.topYI); assert.strictEqual(Q.topYD, B.mih.topYD);
  assert.strictEqual(Q.tasima, B.mih.teslim); assert.strictEqual(Q.hava, B.mih.hava); assert.strictEqual(Q.kurye, Object.keys(B.mih.kurye).length);
  Object.keys(B.mih.bolgeTop).forEach(function (b) { assert.strictEqual(bolge(M, b).mih.top, B.mih.bolgeTop[b], b); });
  assert.strictEqual(M.mih.huni.talep, B.mih.n); assert.strictEqual(M.mih.huni.top, B.mih.top);
  assert.ok(M.mih.huni.sk >= M.mih.huni.uygun && M.mih.huni.uygun >= M.mih.huni.top, 'huni daralır');
  assert.strictEqual(GM.mihPlan(depo, BUGUN, 400, null).length, B.mih.plan, 'planlı toplama: iptal ve erteleme sayılmaz');
  var er = M.uyari.filter(function (u) { return /ertelenmiş/.test(u.baslik); })[0];
  assert.ok(er && er.sayi === B.mih.ertelendi, 'ertelenmiş, yeni tarihi olmayan süreçler uyarıya düşer');
  var ay = GM.mihAylik(depo.mih, 2026);
  assert.ok(ay.yi.reduce(function (a, v) { return a + v; }, 0) + ay.yd.reduce(function (a, v) { return a + v; }, 0) <= B.mih.top);
});

test('mali: toplam, fonksiyon, bölge (Kan Hizmetleri ayrı), bütçe ve tüp hedefi', function () {
  var F = M.mali.T;
  yakin(F.toplam, B.mali.toplam, 'toplam');
  [0, 1, 2].forEach(function (f) { yakin(F.fonk[f], B.mali.fonk[f], 'fonksiyon ' + f); });
  Object.keys(B.mali.bolge).forEach(function (b) { yakin(bolge(M, b).mali.toplam, B.mali.bolge[b], b); });
  assert.ok(M.bolgeler[GM.B_GM].mali.toplam > 0, 'Kan Hizmetleri bölgelere dağıtılmaz');
  assert.strictEqual(F.bagisciSayi, Object.keys(B.mali.bagisci).length);
  assert.strictEqual(F.negatif, 1);
  var Bt = depo.mali.butce;
  assert.strictEqual(Bt.butce, B.mali.butce); assert.strictEqual(Bt.gelir, B.mali.gelir); yakin(Bt.gider, B.mali.toplam);
  assert.strictEqual(Bt.dilim.length, 2); assert.strictEqual(Bt.tupHedef, 1200); assert.strictEqual(Bt.tupTeslim, B.mali.tup); assert.strictEqual(Bt.yil, 2026);
  assert.strictEqual(depo.mali.sarf.aylik[0], 10000); assert.strictEqual(depo.mali.sarf.kalem[0].toplam, 1000);
});

test('birim maliyet: Aylık Rapor sayıları kullanılır, oranlar gider ÷ sayı', function () {
  var a = M.birim.ay[0], g = M.seri.mali.ay[0];
  assert.strictEqual(M.birim.yil, 2026);
  assert.strictEqual(a.yi, 8); assert.strictEqual(a.yd, 2); assert.strictEqual(a.mb, 12); assert.strictEqual(a.kz, 100);
  yakin(a.tasBirim, g[2] / 8); yakin(a.mihBirim, g[1] / 12); yakin(a.kazBirim, g[0] / 100); yakin(a.nakilBasi, (g[0] + g[1] + g[2]) / 10);
  var d = JSON.parse(JSON.stringify(GM.disa(depo))); d.mali.aylikRapor = null;
  var b2 = GM.birim(d).ay[0], ma = GM.mihAylik(depo.mih, 2026);
  assert.strictEqual(b2.yi, ma.yi[0], 'Aylık Rapor yoksa mihmandarlık dosyasından');
});

test('mutabakat ve uyarılar', function () {
  assert.ok(M.mutabakat.length >= 3 && M.mutabakat.every(function (r) { return r.ok; }), JSON.stringify(M.mutabakat));
  var eksi = M.uyari.filter(function (u) { return /Eksi tutarlı/.test(u.baslik); })[0];
  assert.ok(eksi && eksi.sayi === 1);
  var d = GM.bos(); d.es = depo.es;
  var R = GM.model(d, null, null, BUGUN);
  assert.ok(!R.mih && !R.mali && R.es, 'tek dosyayla da çalışır');
  assert.strictEqual(R.uyari.filter(function (u) { return /yüklenmedi/.test(u.baslik); }).length, 2);
  var bek = GM.esBekleyen(depo, BUGUN, null);
  assert.strictEqual(bek.length, B.es.bekN + B.es.bekT);
  assert.ok(bek.every(function (r) { return Object.keys(r).join(',') === 'unit,bolge,talep,alim,tur,gun'; }), 'listede yalnız barkod, bölge, tarihler');
});

test('veri dosyası: dışa aktarılan depo doğrulanır, bozuk dosya reddedilir', function () {
  var d = JSON.parse(JSON.stringify(GM.disa(depo)));
  assert.deepStrictEqual(GM.dogrula(d), { ok: true });
  assert.strictEqual(GM.model(d, null, null, BUGUN).es.T.talep, B.es.n);
  d.es.k.talep.pop();
  assert.strictEqual(GM.dogrula(d).ok, false);
  assert.strictEqual(GM.dogrula({ tur: 'baska' }).ok, false);
  assert.strictEqual(GM.dogrula({ tur: GM.TUR, surum: GM.SURUM + 1 }).ok, false);
});

test('yönetici raporu: model kişisel bilgi taşımaz, PDF üretilir', function () {
  ['xlsx-tablo', 'harcama', 'yemekkart', 'eslesme', 'mesai', 'pdf-font', 'pdf-rapor', 'rapor'].forEach(function (f) { require(path.join(W, f + '.js')); });
  var RP = global.RP, from = DT.serial(2026, 1, 1), to = DT.serial(2026, 12, 31);
  var R = GM.model(depo, from, to, BUGUN, RP.oncekiDonem(from, to, BUGUN)), m = GM.rapor(R, depo, from, to, BUGUN, RP.donemAd(from, to));
  var j = JSON.stringify(m);
  ['UYDURMA BAĞIŞÇI', 'UYD-HASTA', 'UYD-HK', 'UYDURMA NOT', 'UYDURMA KURYE', 'T00700', 'T00800'].forEach(function (s) { assert.ok(j.indexOf(s) < 0, '“' + s + '” raporda bulundu'); });
  assert.strictEqual(m.period, '2026'); assert.strictEqual(m.gizlilik, false);
  var tablo = m.blocks.filter(function (b) { return b.type === 'table'; });
  assert.strictEqual(tablo.length, 4, 'eşleşme, mihmandarlık, mali, birim maliyet tabloları');
  assert.strictEqual(tablo[0].tot[1], R.es.T.talep); assert.strictEqual(tablo[0].rows.reduce(function (a, r) { return a + r[1]; }, 0), R.es.T.talep);
  yakin(tablo[2].rows.reduce(function (a, r) { return a + r[4]; }, 0), R.mali.T.toplam, 'mali tablo toplamı');
  return RP.toPdf(m).then(function (b) {
    assert.strictEqual(String.fromCharCode.apply(null, b.subarray(0, 5)), '%PDF-');
    assert.ok(m.sayfa >= 4 && b.length > 20000, m.sayfa + ' sayfa, ' + b.length + ' bayt');
  });
});

test('harita verisi: 18 bölge, 81 il (İstanbul iki yakada), kapalı sınırlar', function () {
  require(path.join(W, 'harita.js'));
  var H = global.DT_HARITA, kodlar = Object.keys(H.bolge), iller = {};
  assert.strictEqual(kodlar.length, 18);
  GM.BOLGE.slice(0, 18).forEach(function (b) { assert.ok(H.bolge[b.kod], b.kod + ' haritada yok'); });
  DT.MERKEZLER.forEach(function (m) { assert.ok(m[3], m[2] + ' merkez ili boş'); });
  kodlar.forEach(function (k) {
    var o = H.bolge[k];
    assert.ok(/^M-?\d+ -?\d+(l-?\d+ ?-?\d+)+z/.test(o.d) && /z$/.test(o.d), k + ' sınırı bozuk');
    assert.ok(o.m[0] > 0 && o.m[0] < H.gen && o.m[1] > 0 && o.m[1] < H.yuk && o.c[0] > 0 && o.c[0] < H.gen, k + ' merkez / ağırlık merkezi düzlemin dışında');
    assert.ok(o.a > 300 && o.il.length >= 1, k);
    o.il.forEach(function (il) { assert.ok(!iller[il], il + ' iki bölgede'); iller[il] = k; });
  });
  assert.strictEqual(Object.keys(iller).length, 82, '80 il + İstanbul’un iki yakası');
  assert.strictEqual(iller['İstanbul (Avrupa yakası)'], 'ABKM'); assert.strictEqual(iller['İstanbul (Anadolu yakası)'], 'KMBKM');
  assert.strictEqual(iller['Ankara'], 'OABKM'); assert.strictEqual(iller['Van'], 'GDBKM'); assert.strictEqual(iller['Kayseri'], 'IABKM'); assert.strictEqual(iller['Denizli'], 'GEBKM');
});

test('Koordinasyon Birimi merkezi: bölge değildir, bağlı birimleri 18 bölgedir', function () {
  var m = DT.merkezVarsayilan('Koordinasyon');
  assert.strictEqual(m.kod, 'KOOR'); assert.strictEqual(m.gvm, 'Koordinasyon'); assert.strictEqual(m.il, 'ANKARA'); assert.strictEqual(m.kbm.length, 18);
  assert.ok(m.kbm.indexOf('Orta Anadolu BKM') >= 0);
  var n = DT.merkezNormal({ gvm: 'Koordinasyon', kod: 'baska', ad: '', birim: '', il: 'Ankara', ilceler: 'Çankaya, Mamak', kbm: 'Ege BKM\nAvrupa BKM' });
  assert.strictEqual(n.kod, 'KOOR'); assert.strictEqual(n.gvm, 'Koordinasyon'); assert.deepStrictEqual(n.kbm, ['Ege BKM', 'Avrupa BKM']); assert.strictEqual(n.ad, 'Koordinasyon Birimi');
  assert.strictEqual(DT.merkezNormal({ gvm: 'Ege GVM' }).kod, 'EBKM', 'bölge merkezleri eskisi gibi');
  assert.strictEqual(DT.merkezAyarla(m).kod, 'KOOR');
  DT.merkezAyarla(DT.merkezVarsayilan('OABKM'));
});

(function calistir(i) {
  if (i >= testler.length) { console.log('Türkiye Geneli (gm.js) testleri: ' + gecen + ' / ' + testler.length + ' geçti'); if (gecen !== testler.length) process.exit(1); return; }
  var t = testler[i];
  Promise.resolve().then(t[1]).then(function () { gecen++; console.log('  ✓ ' + t[0]); }, function (e) { console.log('  ✗ ' + t[0] + '\n    ' + ((e && e.message) || e)); })
    .then(function () { calistir(i + 1); });
})(0);
