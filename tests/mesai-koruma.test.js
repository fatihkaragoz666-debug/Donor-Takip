/* Mesai koruması (hızlı test; tarayıcı istemez): js/mesai-koruma.js’in saf mantığı. Yalnız uydurma veri.
 * Değişiklik Kaydı satırları uygulamanın kendi üreticisiyle (VD.anlik + VD.farklar) üretilir: kayıt biçimi değişirse test de görür.
 *   1. sayım · 2. Değişiklik Kaydı’ndan geri kurma (tek tek giriş, değişiklik, bilerek silme, toplu silme, 60’tan büyük toplu silme)
 *   3. eksikler: en yeni hâl kazanır, bilerek silinen gelmez, şimdiki kayda dokunulmaz · 4. geri getirme yalnız ekler, ikinci kez hiçbir şey eklemez
 *   5. bozuk ve kısaltılmış değerler · 6. büyük azalma denetimi
 * Çalıştırma: node tests/mesai-koruma.test.js
 */
'use strict';
var assert = require('assert');
var path = require('path');
global.window = global;
var W = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'www', 'js');
['defaults', 'logic', 'xlsx-io', 'xlsx-tablo', 'harcama', 'yemekkart', 'tckn', 'eslesme', 'mesai', 'denetim', 'mesai-koruma'].forEach(function (f) { require(path.join(W, f + '.js')); });
var DT = global.DT, MS = global.MS, VD = global.VD, MSK = global.MSK;
var T0 = DT.serial(2026, 11, 16);   // pazartesi
var P = ['UYDURMA A', 'UYDURMA B', 'UYDURMA C'];
var testler = [], gecen = 0;
function test(ad, fn) { testler.push([ad, fn]); }
var kopya = function (v) { return JSON.parse(JSON.stringify(v)); };
function bos() { var s = DT.newState(global.DT_DEFAULT_LISTS); s.lists.personel = P.slice(); s.mesai = MS.yeni(s.lists); s.mesai.personel = P.slice(); return s; }
// uygulamanın yaptığı gibi: her kaydetmede önceki ve yeni anlık karşılaştırılır, satırlar sıra numarası alır
function Kayitci() {
  var once = null, L = [], n = 0, t = 1700000000000;
  return {
    baslat: function (s) { once = VD.anlik(s, null); },
    kaydet: function (s, kay) { var y = VD.anlik(s, null); t += 60000; VD.farklar(once, y, { t: t, k: 'UYDURMA', c: 'cihaz1', kay: kay || 'Günlük giriş' }).forEach(function (e) { e.n = ++n; L.push(e); }); once = y; return t; },
    satirlar: function () { return L; }, an: function () { return t; }
  };
}
var isGunleri = function (n) { var out = []; for (var s = T0; out.length < n; s++) if (DT.weekday(s) < 6) out.push(s); return out; };
var gunYaz = function (s, g, saat) { P.forEach(function (p, i) { MS.yaz(s, g, p, { a: [[480, (saat || 1020) + i * 30]] }); }); };

test('sayım: kişi-gün, gün, ilk ve son gün, kişiler; boş ve bozuk durumda sıfır', function () {
  var s = bos(), G = isGunleri(10);
  G.forEach(function (g) { gunYaz(s, g); });
  s.mesai.gorev.push({ id: 'g1', p: 'UYDURMA A', bas: G[2], bit: G[3], tur: 'Ürün taşıma' });
  assert.deepStrictEqual(MSK.say(s.mesai), { n: 30, gun: 10, gorev: 1, ilk: G[0], son: G[9], kisi: P });
  assert.deepStrictEqual(MSK.say(null), { n: 0, gun: 0, gorev: 0, ilk: null, son: null, kisi: [] });
  assert.strictEqual(MSK.say({ gun: [1, 2], gorev: 'x' }).n, 0);
  assert.strictEqual(MSK.say({ gun: { 'abc': { X: { a: [[1, 2]] } }, '46000': { X: {} } } }).n, 0, 'tarihsiz anahtar ve boş kayıt sayılmaz');
});

test('Değişiklik Kaydı’ndan: tek tek girilen saatler toplu silinince (5–60 kayıt) hepsi son hâliyle geri kurulur; bilerek silinen gelmez', function () {
  var s = bos(), K = Kayitci(), G = isGunleri(10);
  K.baslat(s);
  G.forEach(function (g) { gunYaz(s, g); K.kaydet(s); });
  MS.yaz(s, G[1], 'UYDURMA B', { a: [[480, 1200]], n: 'UYDURMA NOT' }); K.kaydet(s);          // değişiklik: saat uzadı, not eklendi
  MS.yaz(s, G[4], 'UYDURMA C', null); var tSil = K.kaydet(s);                                  // bilerek silme (tek kayıt)
  var once = kopya(s.mesai);
  s.mesai.gun = {}; var tToplu = K.kaydet(s, 'Mesai Ayarları');                                // toplu silme: 29 kayıt, satır satır
  var R = MSK.kayittan(K.satirlar());
  assert.strictEqual(Object.keys(R.kayit).length, 29);
  assert.deepStrictEqual(R.olay, [{ t: tToplu, kay: 'Mesai Ayarları', n: 29 }]);
  assert.deepStrictEqual(Object.keys(R.bilerek), [G[4] + '|UYDURMA C']); assert.strictEqual(R.bilerek[G[4] + '|UYDURMA C'], tSil);
  assert.deepStrictEqual([R.okunamayan, R.kismi], [0, 0]);
  var E = MSK.eksikler(s.mesai, [{ tur: 'kayit', K: R, ad: 'Değişiklik Kaydı' }]);
  assert.strictEqual(E.n, 29); assert.deepStrictEqual([E.ilk, E.son], [G[0], G[9]]); assert.deepStrictEqual(E.kisi, P);
  var r = MSK.geriGetir(s, E);
  assert.deepStrictEqual(r, { gun: 29, gorev: 0, personel: [] });
  assert.deepStrictEqual(s.mesai.gun, once.gun, 'silinmeden önceki kayıtların aynısı');
  assert.deepStrictEqual(s.mesai.gun[G[1]]['UYDURMA B'], { a: [[480, 1200]], n: 'UYDURMA NOT' });
  assert.strictEqual(s.mesai.gun[G[4]]['UYDURMA C'], undefined);
});

test('60’tan çok kayıt bir kerede silinince kayıtta tek “toplu” satır olur: olay bulunur, kayıtlar önceki girişlerden geri kurulur', function () {
  var s = bos(), K = Kayitci(), G = isGunleri(30);
  K.baslat(s);
  G.forEach(function (g) { gunYaz(s, g); K.kaydet(s); });
  var once = kopya(s.mesai.gun);
  s.mesai.gun = {}; var t = K.kaydet(s, 'Mesai Ayarları');
  var son = K.satirlar()[K.satirlar().length - 1];
  assert.strictEqual(son.is, 'toplu'); assert.ok(/^90 mesai silindi$/.test(son.f[0][2]), son.f[0][2]);
  var R = MSK.kayittan(K.satirlar());
  assert.deepStrictEqual(R.olay, [{ t: t, kay: 'Mesai Ayarları', n: 90 }]);
  var E = MSK.eksikler(s.mesai, [{ tur: 'kayit', K: R }]);
  assert.strictEqual(E.n, 90);
  MSK.geriGetir(s, E);
  assert.deepStrictEqual(s.mesai.gun, once);
});

test('toplu alınan kayıtlar (Excel’den 60’tan çok) Değişiklik Kaydı’nda tek tek yoktur: geri dönüş noktasından gelir; ikisi birlikte en yeni hâli verir', function () {
  var s = bos(), K = Kayitci(), G = isGunleri(40);
  K.baslat(s);
  G.slice(0, 30).forEach(function (g) { gunYaz(s, g); });
  K.kaydet(s, 'Mesai tablosu · UYDURMA.xlsx');                                               // 90 kayıt tek satır
  assert.strictEqual(K.satirlar().length, 1); assert.strictEqual(K.satirlar()[0].is, 'toplu');
  var nokta1 = { mesai: kopya(s.mesai), zaman: K.an() + 1000 };                                // geri dönüş noktası: 90 kayıt
  G.slice(30).forEach(function (g) { gunYaz(s, g); K.kaydet(s); });                            // sonra 10 gün elle (30 kayıt)
  MS.yaz(s, G[0], 'UYDURMA A', { a: [[540, 1080]] }); K.kaydet(s);                             // toplu gelen bir kayıt sonradan değişti (temeli kayıtta yok)
  var tam = kopya(s.mesai.gun);
  s.mesai.gun = {}; K.kaydet(s);
  var R = MSK.kayittan(K.satirlar());
  assert.strictEqual(Object.keys(R.kayit).length, 31, 'kayıttan: elle girilen 30 + sonradan değişen 1');
  assert.strictEqual(R.kismi, 1);
  var yalnizKayit = MSK.eksikler(s.mesai, [{ tur: 'kayit', K: R }]), yalnizNokta = MSK.eksikler(s.mesai, [{ tur: 'nokta', zaman: nokta1.zaman, mesai: nokta1.mesai }]);
  assert.deepStrictEqual([yalnizKayit.n, yalnizNokta.n], [31, 90]);
  var E = MSK.eksikler(s.mesai, [{ tur: 'nokta', zaman: nokta1.zaman, mesai: nokta1.mesai, ad: 'nokta' }, { tur: 'kayit', K: R, ad: 'kayıt' }]);
  assert.strictEqual(E.n, 120);
  assert.deepStrictEqual(E.kaynak.map(function (q) { return [q.ad, q['var'], q.eksik, q.alinan]; }), [['nokta', 90, 90, 89], ['kayıt', 31, 31, 31]]);
  MSK.geriGetir(s, E);
  assert.deepStrictEqual(s.mesai.gun, tam, 'noktadaki eski saat değil, sonradan yazılan saat');
  assert.deepStrictEqual(s.mesai.gun[G[0]]['UYDURMA A'], { a: [[540, 1080]] });
});

test('en yeni hâl kazanır: nokta kayıttaki değişiklikten sonra alındıysa noktadaki hâl; bilerek silinip yeniden yazılan gelir', function () {
  var s = bos(), K = Kayitci(), G = isGunleri(6);
  K.baslat(s);
  G.forEach(function (g) { gunYaz(s, g); K.kaydet(s); });
  // kayıtta görünmeyen (toplu) bir değişiklikten sonraki nokta: A’nın ilk günü 07:00–19:00
  var sonraki = kopya(s.mesai); sonraki.gun[G[0]]['UYDURMA A'] = { a: [[420, 1140]] };
  var nokta = { tur: 'nokta', zaman: K.an() + 5000, mesai: sonraki };
  MS.yaz(s, G[2], 'UYDURMA B', null); K.kaydet(s);                                             // bilerek silindi
  MS.yaz(s, G[2], 'UYDURMA B', { a: [[600, 900]] }); K.kaydet(s);                              // sonra yeniden yazıldı
  MS.yaz(s, G[3], 'UYDURMA C', null); K.kaydet(s);                                             // bilerek silindi, yeniden yazılmadı
  var R = MSK.kayittan(K.satirlar());
  var E = MSK.eksikler({ gun: {} }, [nokta, { tur: 'kayit', K: R }]);
  assert.deepStrictEqual(E.gun[G[0]]['UYDURMA A'], { a: [[420, 1140]] }, 'nokta daha yeni');
  assert.deepStrictEqual(E.gun[G[2]]['UYDURMA B'], { a: [[600, 900]] }, 'yeniden yazılan');
  assert.strictEqual(E.gun[G[3]]['UYDURMA C'], undefined, 'bilerek silinen: nokta silmeden önce alındı, geri gelmez');
  assert.strictEqual(E.n, 17);
  // nokta silmeden SONRA alınmış olsaydı ve kaydı taşısaydı (kullanıcı başka yoldan geri koymuş): gelir
  var gec = kopya(nokta); gec.zaman = K.an() + 9000;
  assert.ok(MSK.eksikler({ gun: {} }, [gec, { tur: 'kayit', K: R }]).gun[G[3]]['UYDURMA C']);
});

test('geri getirme yalnız ekler: var olan kişi-gün değişmez, ad yazılışı listedekiyle eşlenir, eksik kişi takip listesine girer, ikinci kez hiçbir şey eklemez', function () {
  var s = bos(), G = isGunleri(5);
  MS.yaz(s, G[0], 'UYDURMA A', { a: [[600, 660]] });                                           // şimdiki kayıt (kaynaktakinden farklı)
  s.mesai.gorev.push({ id: 'g1', p: 'UYDURMA A', bas: G[1], bit: G[2], tur: 'Ürün taşıma' });
  s.mesai.bas = G[3];
  var kay = { gun: {}, gorev: [{ id: 'g1', p: 'uydurma a', bas: G[1], bit: G[2], tur: 'Ürün taşıma' }, { id: 'g1', p: 'UYDURMA B', bas: G[3], bit: G[3], tur: 'Eğitim / toplantı' }, { p: '', bas: G[0] }, null] };
  G.forEach(function (g) { kay.gun[g] = { 'Uydurma A': { a: [[480, 1020]] }, 'UYDURMA D': { a: [[480, 1020]], iz: { t: 'yillik', s: '4' } }, 'BOZUK': { a: 'x' } }; });
  var E = MSK.eksikler(s.mesai, [{ tur: 'yedek', zaman: 5, mesai: kay, ad: 'yedek' }]);
  assert.deepStrictEqual([E.n, E.gorev.length, E.kaynak[0]['var'], E.kaynak[0].eksik], [9, 1, 10, 9]);
  var r = MSK.geriGetir(s, E, function () { return 'yeni-id'; });
  assert.deepStrictEqual(r, { gun: 9, gorev: 1, personel: ['UYDURMA D'] });
  assert.deepStrictEqual(s.mesai.gun[G[0]]['UYDURMA A'], { a: [[600, 660]] }, 'şimdiki kayıt değişmedi');
  assert.deepStrictEqual(Object.keys(s.mesai.gun[G[1]]).sort(), ['UYDURMA A', 'UYDURMA D'], 'ad listedeki yazılışıyla yazıldı');
  assert.deepStrictEqual(s.mesai.gun[G[1]]['UYDURMA D'], { a: [[480, 1020]], iz: { t: 'yillik', s: 4 } });
  assert.deepStrictEqual(s.mesai.personel, P.concat(['UYDURMA D']));
  assert.deepStrictEqual(s.mesai.gorev.map(function (g) { return [g.id, g.p, g.bas]; }), [['g1', 'UYDURMA A', G[1]], ['yeni-id', 'UYDURMA B', G[3]]]);
  assert.strictEqual(s.mesai.bas, G[0], 'takip başlangıcı geri gelen ilk güne çekildi');
  var E2 = MSK.eksikler(s.mesai, [{ tur: 'yedek', zaman: 5, mesai: kay }]);
  assert.deepStrictEqual([E2.n, E2.gorev.length], [0, 0]);
  assert.deepStrictEqual(MSK.geriGetir(s, E2), { gun: 0, gorev: 0, personel: [] });
});

test('bozuk ve kısaltılmış değerler geri getirilmez; sağlam kayıt mesai biçimine indirgenir', function () {
  assert.deepStrictEqual(MSK.temiz({ a: [[480, 1020], [1080, 1200]], ara: 30.4, iz: { t: 'rapor', s: '2.5', x: 1 }, n: '  not  ', baska: { y: 1 } }), { a: [[480, 1020], [1080, 1200]], ara: 30, iz: { t: 'rapor', s: 2.5 }, n: 'not' });
  [null, 'x', [], {}, { a: '[[480,1020],[1080…' }, { a: [[480]] }, { a: [[480, 1500]] }, { a: [[-1, 60]] }, { a: [['480', '1020']] }, { a: [[480.5, 600]] }, { n: '   ' }, { iz: { t: '' } }, { ara: -5 }].forEach(function (r) { assert.strictEqual(MSK.temiz(r), null, JSON.stringify(r)); });
  assert.deepStrictEqual(MSK.temiz({ iz: { t: 'yillik' } }), { iz: { t: 'yillik' } });
  assert.deepStrictEqual(MSK.temiz({ a: [], n: 'yalnız not' }), { n: 'yalnız not' });
  // kayıtta saatleri bilinmeyen (yalnız notu değişmiş) kısmi kayıt alınmaz; satır sırası karışık gelse de zamanla dizilir
  var L = [{ t: 20, n: 2, tur: 'mesai', is: 'degis', id: '46000|UYDURMA A', f: [['n', null, 'not']] }, { t: 10, n: 1, tur: 'mesai', is: 'ekle', id: '46001|UYDURMA A', f: [['a', null, [[480, 1020]]]] },
    { t: 30, n: 3, tur: 'mesai', is: 'ekle', id: 'bozuk', f: [] }, { t: 40, n: 4, tur: 'donor', is: 'sil', id: 'x', f: [] }, { t: 50, n: 5, tur: 'mesai', is: 'ekle', id: '46002|UYDURMA A', f: [['a', null, '[[480,1020]…']] }, null];
  var R = MSK.kayittan(L);
  assert.deepStrictEqual(Object.keys(R.kayit), ['46001|UYDURMA A']); assert.deepStrictEqual([R.satir, R.okunamayan], [3, 2]);
  assert.deepStrictEqual(MSK.kayittan([]).kayit, {}); assert.deepStrictEqual(MSK.kayittan(null).olay, []);
});

test('büyük azalma denetimi: en az 10 kayıt varken yarısı ya da daha çoğu giderse; küçük silmeler ve artışlar sayılmaz', function () {
  var s = bos(), G = isGunleri(10);
  G.forEach(function (g) { gunYaz(s, g); });
  s.donors = [1, 2, 3].map(function (i) { return { id: 'd' + i }; });
  var once = MSK.sayim(s);
  assert.deepStrictEqual(once, { mesai: 30, donor: 3, harcama: 0, yemek: 0 });
  assert.deepStrictEqual(MSK.azalma(once, { mesai: 0, donor: 0, harcama: 0, yemek: 0 }), [{ k: 'mesai', ad: 'mesai kaydı', once: 30, simdi: 0 }], '3 donör 10’un altında: sayılmaz');
  assert.deepStrictEqual(MSK.azalma(once, { mesai: 15, donor: 3 }).length, 1);
  assert.deepStrictEqual(MSK.azalma(once, { mesai: 16, donor: 3 }), []);
  assert.deepStrictEqual(MSK.azalma(once, { mesai: 45, donor: 9 }), []);
  assert.deepStrictEqual(MSK.azalma(null, once), []);
  assert.deepStrictEqual(MSK.azalma({ mesai: 200, donor: 40, harcama: 30, yemek: 12 }, { mesai: 200, donor: 20, harcama: 16, yemek: 0 }).map(function (x) { return x.k; }), ['donor', 'yemek']);
});

(async function () {
  for (var i = 0; i < testler.length; i++) {
    try { await testler[i][1](); gecen++; console.log('  ✓ ' + testler[i][0]); }
    catch (e) { console.log('  ✗ ' + testler[i][0] + '\n      ' + String(e && e.message || e).split('\n').slice(0, 24).join('\n      ')); }
  }
  console.log('Mesai koruması: ' + gecen + ' / ' + testler.length + ' geçti');
  if (gecen !== testler.length) process.exit(1);
})();
