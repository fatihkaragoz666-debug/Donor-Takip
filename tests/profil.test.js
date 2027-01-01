/* Donör Profili (js/profil.js) testleri. Yalnız uydurma veri (tests/profil-ornek.js); beklenen sayılar burada, modülden bağımsız düz sayımla çıkarılır.
 * Çalıştırma: node tests/profil.test.js
 */
'use strict';
var assert = require('assert'), path = require('path');
global.window = global;
var W = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'www', 'js');
['defaults', 'logic', 'tckn', 'xlsx-io', 'harcama', 'eslesme', 'pdf-font', 'pdf-rapor', 'rapor', 'gm', 'xlsx-tablo', 'koor-tablo', 'koor-es', 'veri-kaynagi', 'profil'].forEach(function (f) { require(path.join(W, f + '.js')); });
var DT = global.DT, X = global.XLSXIO, GM = global.GM, KT = global.KT, KE = global.KE, ES = global.ES, DP = global.DP, VK = global.VK, RP = global.RP;
var BUGUN = DT.serial(2026, 12, 17), O = require('./profil-ornek.js')(DT, X, BUGUN, { n: 3000, ek: true }), S0 = require('./profil-ornek.js')(DT, X, BUGUN, { n: 400 });
var K = O.K, P = null, E = null, testler = [];
function test(ad, fn) { testler.push([ad, fn]); }
function say(L, f) { return L.filter(f).length; }
var BKI = 'Bağışçı Kaynaklı İnaktivasyon', VAZ = ['Bağışçı Vazgeçti', 'Bağışçı Kaynaklı İptal', BKI], INAK = ['Sistem İnaktivasyonu'];   // tek başlık: Vazgeçme (docs/es-neden.md)
var nakil = function (k) { return /^nakil$/i.test(k.durum); }, tibK = function (k) { return VAZ.indexOf(k.durum) >= 0 && /^tıbbi red$/i.test(k.neden || ''); },   // bağışçı kaynaklı yazılmış Tıbbi Red: Sistem İnaktivasyonu
  vaz = function (k) { return VAZ.indexOf(k.durum) >= 0 && !tibK(k); }, inak = function (k) { return INAK.indexOf(k.durum) >= 0 || tibK(k); };
var YG = function (y) { return y < 25 ? '18–24' : y < 35 ? '25–34' : y < 45 ? '35–44' : y < 55 ? '45–54' : '55+'; };
var DG = function (d) { return d == null ? null : d === 0 ? 'Hiç yok' : d === 1 ? '1' : d < 5 ? '2–4' : d < 10 ? '5–9' : '10+'; };
var HT = { 'T.C. Vatandaşı': 'T.C. vatandaşı', 'Yurt Dışı': 'Yurt dışı', 'Sağlık Turizmi': 'Sağlık turizmi' };
// bir gruptaki ölçüler, düz sayımla
function beklenen(L) {
  var s = L.filter(function (k) { return k.nd === 'Alındı' && k.alim >= k.talep; }), u = {}; L.forEach(function (k) { u[k.u] = 1; });
  return { n: L.length, al: say(L, function (k) { return k.nd === 'Alındı'; }), bek: say(L, function (k) { return k.nd === 'Bekliyor'; }), yok: say(L, function (k) { return k.nd === 'Alınmadı'; }), dtl: say(L, function (k) { return k.dtl; }), nakil: say(L, nakil), vaz: say(L, vaz), inak: say(L, inak),
    acik: say(L, function (k) { return !k.durum; }), kal: say(L, function (k) { return /^kalıcı/i.test(k.red); }), gec: say(L, function (k) { return /^geçici/i.test(k.red); }), sN: s.length, sT: s.reduce(function (a, k) { return a + k.alim - k.talep; }, 0), yT: L.reduce(function (a, k) { return a + k.yas; }, 0), e: say(L, function (k) { return k.c === 'Erkek'; }), k: say(L, function (k) { return k.c === 'Kadın'; }), bagisci: Object.keys(u).length };
}
function esit(m, b, ad) { Object.keys(b).forEach(function (a) { assert.strictEqual(m[a], b[a], (ad || '') + ' · ' + a); }); }
function oku(buf) { return X.openWorkbook(buf).then(function (wb) { return GM.esOku(wb, { dosya: 'uydurma.xlsx', zaman: 1 }); }); }

test('özgün dosya biçimi: “Seçiniz” yazan boş şablon satırları kayıt sayılmaz, seçilmemiş hücre boştur', function () {
  return oku(O.buf).then(function (D) {
    E = D; assert.ok(O.sablon > 0); assert.strictEqual(D.n, K.length, 'şablon satırları sayılmamalı');
    ['cins', 'durum', 'neden', 'red', 'ndurum', 'hturu'].forEach(function (a) { assert.ok(!D.s[a].some(function (v) { return /seçiniz/i.test(v); }), a + ' sözlüğünde “Seçiniz” olmamalı'); });
    assert.strictEqual(D.uyari.length, 0, D.uyari.join(' | '));
    assert.ok(GM.secilmemis('Seçiniz') && GM.secilmemis(' SEÇİNİZ ') && !GM.secilmemis('Seçim') && !GM.secilmemis(null) && !GM.secilmemis(0));
  });
});
test('“Korfirmasyon Numunesi Alım Tarihi” yazımı tanınır; yaş dosyada yoksa talep yılı − doğum yılı', function () {
  assert.strictEqual(say(E.k.nalim, function (v) { return v != null; }), say(K, function (k) { return k.alim != null; }));
  assert.ok(E.sutunYok.indexOf('nalim') < 0);
  K.forEach(function (k, i) { assert.strictEqual(E.k.yas[i], k.yas); });
});
test('Koordinasyon kayıt tablosu (KT) aynı dosyada aynı kayıtları sayar; masa bekleyenleri doğru bulur', function () {
  return X.openWorkbook(O.buf).then(function (wb) { return KT.oku(wb, 'es', { dosya: 'u.xlsx' }); }).then(function (T) {
    assert.strictEqual(T.n, K.length); assert.ok(KT.C(T, 'nalim') >= 0);
    var m = KE.tara(T, BUGUN), s = {}; KE.ASAMA.forEach(function (a, i) { s[a.k] = m.say[i]; });
    assert.strictEqual(s.numune, say(K, function (k) { return k.nd === 'Bekliyor' && !k.durum; }));
    assert.strictEqual(s.teslim, say(K, function (k) { return k.nd === 'Alındı' && !k.dtl && !k.durum; }), 'YANLIŞ yazan teslim tarihi teslim edilmiş sayılmamalı');
    assert.strictEqual(s.vaz, say(K, vaz)); assert.strictEqual(s.inak, say(K, inak)); assert.strictEqual(s.diger, 0);
  });
});
test('veri kümesi: bütün kayıtlar; bilinen kayıt sayıları; bağışçı bir kez sayılır', function () {
  P = DP.setGM(E); assert.strictEqual(P.n, K.length);
  assert.strictEqual(P.dolu.ogr, say(K, function (k) { return k.ogr; })); assert.strictEqual(P.dolu.don, say(K, function (k) { return k.don != null; })); assert.strictEqual(P.dolu.mes, say(K, function (k) { return k.mes; }));
  esit(DP.olc(P, DP.sec(P, {})), beklenen(K), 'toplam'); assert.strictEqual(P.bagisci, beklenen(K).bagisci);
});
test('kırılımlar: her boyutta her grubun bütün ölçüleri düz sayımla aynı; grupların toplamı seçime eşit', function () {
  var A = { cins: function (k) { return k.c; }, yas: function (k) { return YG(k.yas); }, ogr: function (k) { return k.ogr || null; }, don: function (k) { return DG(k.don); }, hturu: function (k) { return HT[k.ht]; }, devir: function (k) { return k.devir ? 'Devredildi' : 'Devredilmedi'; },
    mes: function (k) { return k.mes || null; }, bolge: function (k) { return GM.BOLGE[GM.bolgeIdx(O.BOLGE[k.b])].ad; }, sorumlu: function (k) { return GM.BOLGE[GM.bolgeIdx(O.BOLGE[k.sor])].ad; } };
  [{}, { yil: 2026 }, { yil: 2025, cins: 1 }, { yas: 0, hturu: 1 }].forEach(function (f) {
    var L = DP.sec(P, f), B = K.filter(function (k) { return (!f.yil || k.yil === f.yil) && (f.cins == null || k.c === DP.CINS[f.cins]) && (f.yas == null || YG(k.yas) === DP.YAS[f.yas]) && (f.hturu == null || HT[k.ht] === DP.HTUR[f.hturu]); });
    assert.strictEqual(L.length, B.length);
    Object.keys(A).forEach(function (a) {
      var R = DP.kirilim(P, L, a === 'sorumlu' ? 'bolge' : a, a === 'sorumlu' ? 'sorumlu' : ''), t = 0;
      R.L.forEach(function (r) { esit(r.m, beklenen(B.filter(function (k) { return A[a](k) === r.ad; })), a + ' › ' + r.ad); t += r.m.n; });
      assert.strictEqual(t + (R.bilinmiyor ? R.bilinmiyor.n : 0), B.length, a + ' toplamı'); esit(R.top, beklenen(B), a + ' toplam satırı');
    });
  });
});
test('kaçıncı eşleşme: talep tarihi sırasıyla ilk, 2., 3. ve sonrası', function () {
  var M = {}; K.forEach(function (k, i) { (M[k.u] = M[k.u] || []).push(i); });
  var b = [0, 0, 0]; Object.keys(M).forEach(function (u) { M[u].forEach(function (_, j) { b[Math.min(j, 2)]++; }); });
  var R = DP.kirilim(P, DP.sec(P, {}), 'sira'); assert.deepStrictEqual(R.L.map(function (r) { return r.m.n; }), b); assert.ok(b[1] > 20);
});
test('il adları: eski ad, boşluk ve ilçe kendi iline; tanınmayan yazı Bilinmiyor; “Diğer” kalanların toplamı', function () {
  assert.strictEqual(DP.ilAd('AFYON'), 'AFYONKARAHİSAR'); assert.strictEqual(DP.ilAd('İçel'), 'MERSİN'); assert.strictEqual(DP.ilAd('KAYSERİ '), 'KAYSERİ'); assert.strictEqual(DP.ilAd('YURTDIŞI'), 'YURT DIŞI'); assert.strictEqual(DP.ilAd('iskenderun'), 'HATAY'); assert.strictEqual(DP.ilAd('Da'), '');
  var R = DP.kirilim(P, DP.sec(P, {}), 'nil'), hatay = R.L.filter(function (r) { return r.ad === 'HATAY'; })[0];
  assert.strictEqual(hatay.m.n, say(K, function (k) { return k.il === 'HATAY' || k.il === 'İSKENDERUN'; }));
  assert.strictEqual(R.bilinmiyor.n, say(K, function (k) { return !k.il || k.il === 'Da'; }));
  assert.strictEqual(R.L.reduce(function (a, r) { return a + r.m.n; }, 0), R.bilinen); assert.ok(R.L[R.L.length - 1].diger);
});
test('öğrenim düzeyine göre sıralanır; bağış sayısı grupları', function () {
  assert.deepStrictEqual(P.ad.ogr, ['İlkokul', 'Ortaokul', 'Lise', 'Ön Lisans', 'Lisans', 'Yüksek Lisans', 'Doktora']);
  assert.ok(DP.ogrSira('Okur Yazar Değil') < DP.ogrSira('Okur Yazar') && DP.ogrSira('Okur Yazar') < DP.ogrSira('İLKOKUL') && DP.ogrSira('İlköğretim') < DP.ogrSira('Meslek Lisesi') && DP.ogrSira('YÜKSEKOKUL') < DP.ogrSira('ÜNİVERSİTE') && DP.ogrSira('Lisansüstü') === 8 && DP.ogrSira('Bilinmiyor') === -1);
  assert.deepStrictEqual([null, -1, 0, 1, 2, 4, 5, 9, 10, 60].map(DP.donGrup), [-1, -1, 0, 1, 2, 2, 3, 3, 4, 4]); assert.deepStrictEqual([17, 18, 24, 25, 54, 55, 70, 71, null].map(DP.yasGrup), [-1, 0, 0, 1, 3, 4, 4, -1, -1]);
});
test('yıllar ve ortanca; grup × yıl; az kayıtta oran verilmez', function () {
  var Y = DP.yillik(P, DP.sec(P, {})); assert.deepStrictEqual(Y.map(function (r) { return r.yil; }), [2020, 2021, 2022, 2023, 2024, 2025, 2026]);
  Y.forEach(function (r) { var B = K.filter(function (k) { return k.yil === r.yil; }), s = B.filter(function (k) { return k.nd === 'Alındı'; }).map(function (k) { return k.alim - k.talep; }).sort(function (a, b) { return a - b; }), n = s.length; esit(r.m, beklenen(B), String(r.yil)); assert.strictEqual(r.ortanca, n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2); });
  var o = DP.olcu('vaz'), G = DP.boyutYil(P, DP.sec(P, {}), 'yas', o, 9), g = G.L[0], j = G.yil.indexOf(2026), B = K.filter(function (k) { return k.yil === 2026 && YG(k.yas) === '18–24'; });
  assert.strictEqual(g.ad, '18–24'); assert.strictEqual(g.v[j], say(B, vaz) / B.length);
  G.L.forEach(function (x) { x.v.forEach(function (v, i) { assert.strictEqual(v == null, x.n[i] < DP.AZ); }); });
  assert.strictEqual(o.al(Object.assign(beklenen(K.slice(0, 29)))), null); assert.ok(o.al(beklenen(K.slice(0, 30))) != null);
});
test('nedenler ve Excel’deki özet sayfalar: vazgeçme, sistem inaktivasyonu, bölge × hasta türü, numune durumu', function () {
  var L = DP.sec(P, {}), V = DP.nedenler(P, L, 'vaz'), KV = K.filter(vaz);
  assert.strictEqual(V.n, KV.length); assert.strictEqual(V.L[V.L.length - 1].ad, 'Neden girilmemiş');
  V.L.forEach(function (r) { var B = KV.filter(function (k) { return r.girilmemis ? !k.neden : ES.nedenAd(k.neden) === r.ad; }); assert.deepStrictEqual([r.n, r.e, r.k, r.yas], [B.length, say(B, function (k) { return k.c === 'Erkek'; }), say(B, function (k) { return k.c === 'Kadın'; }), DP.YAS.map(function (y) { return say(B, function (k) { return YG(k.yas) === y; }); })], r.ad); });
  assert.strictEqual(DP.nedenler(P, L, 'inak').n, say(K, inak)); assert.deepStrictEqual(Object.keys(DP.NEDEN_TUR), ['vaz', 'inak']);
  var bki = say(K, function (k) { return k.durum === BKI && !tibK(k); }), tib = say(K, tibK); assert.ok(bki > 0 && tib > 0); assert.deepStrictEqual([DP.bkiSay(P, L), DP.tibSay(P, L)], [bki, tib]);   // Excel’in özet sayfasıyla fark notu
  assert.ok(!V.L.some(function (r) { return r.ad === 'Tıbbi Red'; }), 'Tıbbi Red vazgeçme nedeni olarak çıkmaz');
  var T = DP.tablo(P, L, ''); assert.strictEqual(T.L.length, 18); assert.strictEqual(T.top.n, K.length);
  T.L.forEach(function (r) { var B = K.filter(function (k) { return GM.BOLGE[GM.bolgeIdx(O.BOLGE[k.b])].ad === r.ad; }); assert.deepStrictEqual([r.n, r.h, r.al, r.yok, r.bek], [B.length, Object.keys(HT).map(function (h) { return say(B, function (k) { return k.ht === h; }); }), beklenen(B).al, beklenen(B).yok, beklenen(B).bek], r.ad); });
});
test('önceki yıl: süren yıl aynı güne kadar karşılaştırılır', function () {
  var o = DP.onceki(P, { yil: 2026 }), son = P.sonTalep, d = DT.parts(son), sinir = DT.serial(2025, d.m, d.d);
  assert.ok(o.kismi && o.yil === 2025); assert.strictEqual(o.L.length, say(K, function (k) { return k.yil === 2025 && k.talep <= sinir; }));
  assert.strictEqual(DP.onceki(P, { yil: 2025 }).kismi, false); assert.strictEqual(DP.onceki(P, { yil: 2020 }), null); assert.strictEqual(DP.onceki(P, {}), null);
});
test('öne çıkanlar: veride kurulu farkları bulur, rastlantıyı yazmaz', function () {
  var L = DP.sec(P, {}), B = DP.bulgular(P, L, {}, L);
  assert.ok(B.some(function (b) { return b.tip === 'zaman' && b.olcu === 'inak' && b.k === 'kotu'; }), 'artan inaktivasyon'); 
  // zaman bulgusu ancak ve ancak fark sınamayı geçince yazılır (2026, önceki üç yılın toplamıyla)
  [['numune', function (k) { return k.nd === 'Alındı'; }], ['vaz', vaz], ['inak', inak]].forEach(function (z) {
    var A = K.filter(function (k) { return k.yil >= 2023 && k.yil <= 2025; }), C = K.filter(function (k) { return k.yil === 2026; }), x1 = say(C, z[1]), x2 = say(A, z[1]), p1 = x1 / C.length, p2 = x2 / A.length, p = (x1 + x2) / (A.length + C.length), zz = (p1 - p2) / Math.sqrt(p * (1 - p) * (1 / A.length + 1 / C.length));
    assert.strictEqual(B.some(function (b) { return b.tip === 'zaman' && b.olcu === z[0]; }), Math.abs(zz) >= DP.Z && Math.abs(p1 - p2) >= 0.01, z[0] + ' z=' + zz.toFixed(2));
  });
  assert.ok(B.some(function (b) { return b.tip === 'grup' && b.boyut === 'yas' && /18–24/.test(b.baslik) && b.k === 'kotu'; }), 'gençlerde vazgeçme');
  assert.deepStrictEqual(DP.bulgular(P, L.slice(0, 150), {}, L), [], 'az kayıtta bulgu yazılmaz');
  var a = DP.aralik(10, 100); assert.ok(Math.abs(a[0] - 0.0552) < 0.0005 && Math.abs(a[1] - 0.1744) < 0.0005, 'Wilson aralığı'); assert.ok(Math.abs(DP.z(30, 100, 20, 100) - 1.633) < 0.001);
});
test('Bilgi İşlem sütunları olmayan dosya: profil sütunu saklanmaz, sayfalar yine kurulur', function () {
  return oku(S0.buf).then(function (D) {
    assert.strictEqual(D.n, S0.K.length); assert.ok(!D.k.ogr && !D.k.mes && !D.k.don && D.k.nil); assert.deepStrictEqual(GM.dogrula({ tur: GM.TUR, surum: GM.SURUM, es: D }), { ok: true });
    var Q = DP.setGM(D); assert.ok(!Q.boyutlar.some(function (b) { return b.k === 'ogr' || b.k === 'don' || b.k === 'mes'; })); assert.ok(Q.boyutlar.some(function (b) { return b.k === 'yas'; }));
    // veri kaynağının BAĞIŞÇI tablosundan tamamlanır
    var sz = {}, sat = S0.K.filter(function (k) { if (sz[k.u]) return false; sz[k.u] = 1; return true; }).slice(0, 300), H = ['BAĞIŞÇI NO', 'NÜFUSA KAYITLI İL', 'ÖĞRENİM DURUMU', 'MESLEK', 'TOPLAM KAN BAĞIŞI (ADET)'];
    var kisi = { surum: 1, tur: 'bagisci', H: H, nc: 5, n: sat.length, d: [sat.map(function (k) { return k.u; }), sat.map(function (k) { return k.il; }), sat.map(function (k) { return k.ogr; }), sat.map(function (k) { return k.mes; }), sat.map(function (k) { return k.don; })], k: [0, 1, 2, 3, 4].map(function () { return sat.map(function (_, i) { return i; }); }), gz: [0, 0, 0, 0, 0], hs: [0, 0, 0, 0, 0], tip: [] };
    GM.profilEkle(D, kisi); var Z = DP.setGM(D), var_ = {}; sat.forEach(function (k) { var_[k.u] = k; });
    var R = DP.kirilim(Z, DP.sec(Z, {}), 'ogr'); R.L.forEach(function (r) { assert.strictEqual(r.m.n, say(S0.K, function (k) { return var_[k.u] && var_[k.u].ogr === r.ad; }), r.ad); }); assert.ok(R.L.length > 3);
  });
});
test('kişisel bilgi: depoda ve raporda not, hasta kodu, bağışçı no yok (depoda barkod dışında)', function () {
  var j = JSON.stringify(GM.disa({ es: E })); ['UYDURMA NOT', 'UYDHASTA'].forEach(function (s) { assert.ok(j.indexOf(s) < 0, s); });
  var m = JSON.stringify(DP.rapor(P, {}, BUGUN, {})); ['UYDURMA NOT', 'UYDHASTA', 'T008000'].forEach(function (s) { assert.ok(m.indexOf(s) < 0, 'raporda ' + s); });
});
test('bölge kayıtları: devrettiklerimiz hariç, aynı tanımlar; bilgi olmayan alan boş kalır', function () {
  var R = K.slice(0, 900).map(function (k, i) { return Object.assign(ES.yeni(), { id: 'k' + i, unit: k.u, cins: k.c, kbm: ES.KBM[i % ES.KBM.length], devir: i % 10 === 0 ? 'Devir Yapılan GVM' : i % 7 === 0 ? 'Devreden GVM' : 'Devir Yok', tur: k.ht.replace('T.C.', 'TC'), talep: k.talep, nDurum: k.nd === 'Bekliyor' ? 'Beklemede' : k.nd, numune: k.alim, durum: k.durum || 'Seçiniz', neden: k.neden,
    dtlT: k.dtl ? k.alim + 2 : null, tr: i % 2 ? { dy: k.yil - k.yas, ogr: k.ogr, donasyon: k.don, meslek: k.mes, nufusIl: k.il, red: k.red } : undefined }); });
  var Q = DP.setES({ kayitlar: R }), KB = K.slice(0, 900).filter(function (_, i) { return i % 10 !== 0; }), b = beklenen(KB), m = DP.olc(Q, DP.sec(Q, {}));
  assert.strictEqual(DP.bkiSay(Q, DP.sec(Q, {})), 0);
  assert.strictEqual(Q.haric, 90); ['n', 'al', 'bek', 'yok', 'dtl', 'nakil', 'vaz', 'inak', 'acik', 'sN', 'sT', 'e', 'k', 'bagisci'].forEach(function (a) { assert.strictEqual(m[a], b[a], a); });
  assert.strictEqual(Q.dolu.yas, say(R, function (r, i) { return r.tr && !ES.eqx(r.devir, 'Devir Yapılan GVM'); }));
  var T = DP.tablo(Q, DP.sec(Q, {}), ''); assert.strictEqual(T.boyut.k, 'kbm'); assert.strictEqual(T.L.reduce(function (a, r) { return a + r.n; }, 0), KB.length);
});
test('rapor: PDF ve Excel üretilir; Excel’deki kırılım satırları hesapla aynı', function () {
  var mk = function (f) { return DP.rapor(P, f, BUGUN, { kaynak: 'uydurma' }); };
  return Promise.all([RP.toPdf(mk({})), RP.toXlsxZ(mk({ yil: 2026 })), RP.toPdf(mk({ yil: 2026, bolge: 7, cins: 1 }))]).then(function (r) {
    assert.ok(r[0].length > 20000 && r[2].length > 10000);
    var b = r[1]; return X.openWorkbook(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  }).then(function (wb) {
    ['Kırılımlar', 'Yıllar', 'Vazgeçme', 'Sistem İnaktivasyonu', 'Eşleşme'].forEach(function (s) { assert.ok(wb.sheetNames.indexOf(s) >= 0, s); });
    var n = 0, B = K.filter(function (k) { return k.yil === 2026; });
    return wb.eachRow('Kırılımlar', { minRow: 5 }, function (r, c) { if (c[1] === 'Yaş grubu') { n++; assert.strictEqual(c[3], say(B, function (k) { return YG(k.yas) === c[2]; })); assert.strictEqual(c[9], say(B, function (k) { return YG(k.yas) === c[2] && vaz(k); })); } }).then(function () { assert.ok(n >= 4); });
  });
});

(function kos(i, gecen) {
  if (i === testler.length) { console.log('Donör Profili (profil.js) testleri: ' + gecen + ' / ' + testler.length + ' geçti'); if (gecen !== testler.length) process.exit(1); return; }
  Promise.resolve().then(testler[i][1]).then(function () { console.log('  ✓ ' + testler[i][0]); kos(i + 1, gecen + 1); }, function (e) { console.log('  ✗ ' + testler[i][0] + '\n    ' + (e && e.stack || e)); kos(i + 1, gecen); });
})(0, 0);
