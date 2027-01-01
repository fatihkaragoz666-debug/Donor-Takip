/* Mesajlaşmanın veritabanı (js/mesaj-pg.js) testleri: gerçek bir PostgreSQL sunucusunda (tests/pg-sunucu.js). Yalnız uydurma veri.
 * Yetki (bölge yalnız kendi yazışmasını görür, başkası adına yazamaz), değişmezlik, yeniden gönderme, eşzamanlı yazma, biçim kurallarının
 * uygulamadakiyle aynı olması, web sunucusunun rolü, yeniden kurma, saklama süresi.
 * Çalıştırma: node tests/mesaj-pg.test.js (PostgreSQL kurulu olmalı; DT_PG_YOK=1 ile bilerek atlanır) */
'use strict';
var assert = require('assert'), path = require('path'), fs = require('fs'), os = require('os');
global.window = global;
var W = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'www', 'js');
['logic', 'tckn', 'denetim', 'xlsx-io', 'gm', 'koor-tablo', 'veri-kaynagi', 'mesaj', 'mesaj-pg'].forEach(function (f) { require(path.join(W, f + '.js')); });
var DT = global.DT, MSJ = global.MSJ, MP = global.MSJPG, pg = require(path.join(__dirname, '..', 'masaustu', 'pg.js')), Sunucu = require('./pg-sunucu.js');
var T = [], gecen = 0, S, kok, acik = []; function test(ad, f) { T.push([ad, f]); }
var bag = async function (vt, k, s) { var b = await pg.baglan({ sunucu: S.sunucu, port: S.port, kullanici: k || S.kullanici, sifre: s == null ? S.sifre : s, veritabani: vt, tls: S.tls === true ? 'gerekli' : 'kapali' }); acik.push(b); return b; };
var deger = async function (b, sql) { return (await b.tek(sql)).satirlar[0][0]; };
var reddet = function (p, re, ad) { return p.then(function () { assert.fail((ad || 'hata') + ' bekleniyordu'); }, function (e) { if (e.code === 'ERR_ASSERTION') throw e; assert.ok(re.test(e.message), (ad || '') + ': ' + e.message); }); };
var BUGUN = DT.serial(2027, 1, 1), VT = 'dt_mesaj_test';
var ben = function (birim, kisi) { return { birim: birim, kisi: kisi }; }, OAN = ben('B:OAN', 'AYŞE ÖRNEK'), EGE = ben('B:EGE', 'CAN ÖRNEK'), KES = ben('K:es', 'DENİZ ÖRNEK'), KMIH = ben('K:mih', 'EFE ÖRNEK');
var ac = function (b, birimler, o) { return MSJ.olay('ac', null, b, Object.assign({ tur: 'konu', birimler: birimler, baslik: 'Numune tarihi', metin: 'Numune tarihi nedir?', sablon: 'numune', kayit: { t: 'es', unit: 'T00990000000101', hk: 'AB12345C', g: BUGUN - 30 }, sonT: BUGUN + 2 }, o || {})); };
var yaz = function (b, k, metin, c) { return MSJ.olay('yaz', k.konu, b, c ? { metin: metin, cevap: c } : { metin: metin }); };
var oan, ege, es, mih, yab, web;

test('kurulum: şema, roller, yeniden çalıştırma; kurulu olmayan veritabanının durumu', async function () {
  assert.deepStrictEqual(await MP.durum(kok), { var: false, yetkili: false, kurabilir: true, surum: 0, birimler: [] });
  await kok.sorgu("CREATE SCHEMA dt; CREATE TABLE dt.yetki_bolge (kullanici name, bolge_kodu text); INSERT INTO dt.yetki_bolge VALUES ('u_oan', 'OAN'), ('u_ege', 'EGE');" +
    "DO $$ DECLARE r text; BEGIN FOREACH r IN ARRAY ARRAY['dt_koordinasyon','dt_eslesme','dt_mihmandarlik','dt_mali','dt_bolge'] LOOP EXECUTE 'CREATE ROLE ' || r || ' NOLOGIN'; END LOOP; END $$;" +
    "CREATE ROLE u_oan LOGIN PASSWORD 'p1' IN ROLE dt_bolge; CREATE ROLE u_ege LOGIN PASSWORD 'p1' IN ROLE dt_bolge; CREATE ROLE u_es LOGIN PASSWORD 'p1' IN ROLE dt_eslesme; CREATE ROLE u_mih LOGIN PASSWORD 'p1' IN ROLE dt_mihmandarlik; CREATE ROLE u_yab LOGIN PASSWORD 'p1';");
  await MP.kur(kok); await MP.kur(kok);
  await kok.sorgu("CREATE ROLE u_web LOGIN PASSWORD 'p1' IN ROLE dt_web");
  var D = await MP.durum(kok); assert.ok(D.var && D.sahip && D.surum === 1); assert.deepStrictEqual(D.birimler, ['K:es', 'K:mali', 'K:mih']);
  oan = await bag(VT, 'u_oan', 'p1'); ege = await bag(VT, 'u_ege', 'p1'); es = await bag(VT, 'u_es', 'p1'); mih = await bag(VT, 'u_mih', 'p1'); yab = await bag(VT, 'u_yab', 'p1'); web = await bag(VT, 'u_web', 'p1');
  assert.deepStrictEqual([(await MP.durum(oan)).birimler, (await MP.durum(es)).birimler, (await MP.durum(mih)).birimler], [['B:OAN'], ['K:es'], ['K:mih']]); assert.strictEqual((await MP.durum(yab)).yetkili, false);
});
var k1;
test('yazışma iki tarafa da ulaşır; başka bölge ve başka birim görmez; olay günlüğü gidip gelince aynıdır', async function () {
  k1 = ac(KES, ['K:es', 'B:OAN']); var R = await MP.gonder(es, [k1]); assert.deepStrictEqual([R.kabul.length, R.ret.length, R.kabul[0].id], [1, 0, k1.id]); assert.ok(R.kabul[0].no > 0 && !isNaN(Date.parse(R.kabul[0].alindi)));
  var c = yaz(OAN, k1, 'Numune “05.01.2027” günü $m$ \'tırnak\' \\ters 😀\nikinci satır', { alan: 'numune', deger: BUGUN + 4 }); assert.strictEqual((await MP.gonder(oan, [MSJ.olay('oku', k1.konu, OAN, { kadar: k1.id }), c])).kabul.length, 2);
  for (var b of [es, oan]) { var A = await MP.al(b, 0), G = MSJ.bosGunluk(), Q = MSJ.birlestir(G, A.olaylar); assert.deepStrictEqual([Q.yeni.length, Q.hatali.length], [3, 0]); var K = MSJ.konular(G.olaylar)[0]; assert.strictEqual(K.mesaj[1].metin, c.g.metin); assert.deepStrictEqual(K.mesaj[1].cevap, c.g.cevap); assert.strictEqual(MSJ.iletim(K, 0), 'okundu'); }
  // gönderen kendi günlüğünde: aynı olay bir kez, numarası yazılır
  var G2 = MSJ.bosGunluk(); MSJ.birlestir(G2, [k1]); var Q2 = MSJ.birlestir(G2, (await MP.al(es, 0)).olaylar); assert.deepStrictEqual([Q2.yeni.length, Q2.ayni, Q2.hatali.length, MSJ.bekleyen(G2).length], [2, 1, 0, 0]);
  assert.deepStrictEqual([(await MP.al(ege, 0)).olaylar.length, (await MP.al(mih, 0)).olaylar.length], [0, 0]);
  assert.strictEqual((await MP.al(es, A.imlec)).olaylar.length, 0, 'imleçten sonrası');
});
test('başka birim adına yazılamaz; görülmeyen konuya yazılamaz; yetkisiz kullanıcı hiçbir şey yapamaz', async function () {
  var r = async function (b, L) { return (await MP.gonder(b, L)).ret.map(function (x) { return x.neden; }); };
  assert.deepStrictEqual(await r(ege, [yaz(OAN, k1, 'sahte')]), ['Bu birim adına yazma yetkiniz yok']); assert.deepStrictEqual(await r(ege, [yaz(EGE, k1, 'merak ettim')]), ['Konu bulunamadı']); assert.deepStrictEqual(await r(oan, [ac(KES, ['K:es', 'B:OAN'])]), ['Bu birim adına yazma yetkiniz yok']);
  assert.deepStrictEqual(await r(ege, [MSJ.olay('ac', k1.konu, EGE, ac(EGE, ['B:EGE', 'K:es']).g)]), ['Bu konu zaten açılmış']); assert.deepStrictEqual(await r(oan, [MSJ.olay('geri', k1.konu, OAN, { olay: k1.id })]), ['Mesaj bulunamadı'], 'karşının mesajı geri alınamaz');
  await reddet(MP.gonder(yab, [ac(OAN, ['B:OAN', 'K:es'])]), /permission denied|izni? yok/i, 'yetkisiz gönderme');
  for (var x of ['SELECT * FROM dt_mesaj.olay', "SELECT dt_mesaj.isle(ARRAY['K:es'], 'x', NULL, '[]')", "SELECT dt_mesaj.ver(ARRAY['K:es','B:EGE'], 0, 10)", "SELECT dt_mesaj.web_al('a', 0, 10)", "INSERT INTO dt_mesaj.yetki_birim VALUES ('vt', 'u_oan', 'K:es', '')", 'SELECT dt_mesaj.temizle(current_date)']) await reddet(oan.tek(x), /permission denied|izni? yok/i, x);
});
test('günlük değişmez: sahibi bile düzeltemez ve silemez; aynı kimlikle başka içerik alınmaz; yeniden gönderme bir kez yazar', async function () {
  await reddet(kok.tek("UPDATE dt_mesaj.olay SET g = '{}'"), /değiştirilemez/); await reddet(kok.tek('DELETE FROM dt_mesaj.olay'), /değiştirilemez/); await reddet(kok.tek("UPDATE dt_mesaj.konu SET birimler = ARRAY['B:EGE']"), /değiştirilemez/);
  var n = await deger(kok, 'SELECT count(*) FROM dt_mesaj.olay'), a = await MP.gonder(es, [k1]), b = await MP.gonder(es, [k1]); assert.deepStrictEqual(a, b); assert.strictEqual(await deger(kok, 'SELECT count(*) FROM dt_mesaj.olay'), n);
  assert.deepStrictEqual((await MP.gonder(es, [Object.assign({}, k1, { g: Object.assign({}, k1.g, { metin: 'değişti' }) })])).ret[0].neden, 'Aynı kimlikle başka içerik');
});
test('duyuru: 18 bölgeye gider, cevaplanmaz; bölge başka bölgenin okumasını görmez, gönderen hepsini görür', async function () {
  var H = MSJ.bolgeler().map(function (b) { return b.id; }), d = MSJ.olay('ac', null, KES, { tur: 'duyuru', birimler: ['K:es'].concat(H), baslik: 'Yeni form', metin: 'Yeni form yayımlandı.' }), im = (await MP.al(oan, 0)).imlec;
  assert.strictEqual((await MP.gonder(es, [d])).kabul.length, 1); assert.strictEqual((await MP.gonder(ege, [MSJ.olay('oku', d.konu, EGE, { kadar: d.id })])).kabul.length, 1);
  assert.deepStrictEqual((await MP.gonder(oan, [yaz(OAN, d, 'Teşekkürler')])).ret[0].neden, 'Duyuru cevaplanmaz');
  var gO = (await MP.al(oan, im)).olaylar, gE = (await MP.al(es, im)).olaylar; assert.deepStrictEqual([gO.length, gE.length], [1, 2]);
  assert.strictEqual(MSJ.duyuruOkuma(MSJ.konular((await MP.al(es, 0)).olaylar).filter(function (k) { return k.id === d.konu; })[0]).okuyan.length, 1);
  assert.deepStrictEqual((await MP.gonder(oan, [MSJ.olay('ac', null, OAN, { tur: 'duyuru', birimler: ['B:OAN', 'B:EGE'], baslik: 'x', metin: 'y' })])).ret[0].neden, 'Duyuruyu Koordinasyon birimleri gönderir');
});
test('biçim kuralları uygulamadakiyle aynı sonucu verir (T.C. Kimlik No dahil); hatalı olay öbürlerini durdurmaz', async function () {
  var tc = '10000000146', o = function (g, x) { return Object.assign(ac(KES, ['K:es', 'B:OAN'], g), x || {}); }, y = function (g) { return MSJ.olay('yaz', k1.konu, KES, g); }, L = [o(), o({ baslik: '' }), o({ baslik: '  ' }), o({ metin: 'x'.repeat(4001) }), o({ metin: 'No ' + tc + ' idi' }), o({ metin: '100 000 001 46' }), o({ metin: 'Donör T00' + tc + '5, tel 05321234567' }), o({ baslik: 'TC' + tc }),
    o({ birimler: ['K:es'] }), o({ birimler: ['B:OAN'] }), o({ birimler: ['K:es', 'K:es'] }), o({ birimler: ['K:es', 'B:OAN', 'B:EGE'] }), o({ birimler: ['K:es', 'B:oan'] }), o({ birimler: 'K:es' }), o({ birimler: [] }), o({ tur: 'sohbet' }), o({ tur: 'duyuru', birimler: ['K:es'] }), o({ sonT: 12.5 }), o({ sonT: '46000' }), o({ sonT: 5 }), o({ sonT: null }), o({ kayit: { unit: tc } }), o({ kayit: 'x' }), o({ kayit: { g: 'x' } }), o({ kayit: null }), o({ sablon: 'x'.repeat(21) }), o({ kime: 7 }),
    o({}, { id: 'KISA' }), o({}, { konu: '' }), o({}, { birim: 'X' }), o({}, { kisi: '' }), o({}, { kisi: 'x'.repeat(81) }), o({}, { zaman: 'dün' }), o({}, { tip: 'sil' }), o({}, { g: null }), y({ metin: 'tamam' }), y({ metin: '' }), y({ metin: 5 }), y({ metin: 'a', cevap: { alan: 'numune' } }), y({ metin: 'a', cevap: { alan: 'numune', deger: 46400 } }), y({ metin: 'a', cevap: [] }),
    MSJ.olay('durum', k1.konu, KES, { durum: 'bitti' }), MSJ.olay('durum', k1.konu, KES, { durum: 'acik' }), MSJ.olay('sure', k1.konu, KES, { sonT: 'x' }), MSJ.olay('sure', k1.konu, KES, { sonT: null }), MSJ.olay('ata', k1.konu, KES, { kisi: 'DENİZ ÖRNEK' }), MSJ.olay('ata', k1.konu, KES, { kisi: tc }), MSJ.olay('oku', k1.konu, KES, { kadar: '?' }), MSJ.olay('oku', k1.konu, KES, { kadar: k1.id })];
  var R = await MP.gonder(es, L), D = {}; R.ret.forEach(function (x) { D[x.id] = x.neden; }); assert.strictEqual(R.kabul.length + R.ret.length, L.length);
  var fark = L.map(function (x, i) { return [i, MSJ.dogrula(x), R.ret.filter(function (r) { return r.id === String(x.id).slice(0, 64); }).map(function (r) { return r.neden; })[0] || '']; }).filter(function (x) { return x[1] !== x[2]; }); assert.deepStrictEqual(fark, []);
  assert.ok(R.kabul.length >= 9 && R.ret.length >= 30, R.kabul.length + ' kabul');
  assert.strictEqual(await deger(kok, "SELECT count(*) FROM dt_mesaj.olay WHERE g::text LIKE '%" + tc + "%' AND g::text NOT LIKE '%T00" + tc + "5%'"), '0');
});
test('aynı anda yazan iki bağlantı: numaralar yazılış sırasında; imleçle okuyan hiçbir olayı kaçırmaz', async function () {
  var o2 = await bag(VT, 'u_oan', 'p1'), e2 = await bag(VT, 'u_es', 'p1'), okuyan = await bag(VT, 'u_es', 'p1'), im = (await MP.al(okuyan, 0)).imlec, bas = im, gor = [], bitti = false;
  // açık kalan işlem: numarasını alıp bekleyen yazar, sonraki yazarın önüne geçemez
  await o2.sorgu('BEGIN'); await MP.gonder(o2, [yaz(OAN, k1, 'önce')]); var ikinci = MP.gonder(e2, [yaz(KES, k1, 'sonra')]); await new Promise(function (r) { setTimeout(r, 150); });
  var ara = await MP.al(okuyan, im); assert.strictEqual(ara.olaylar.length, 0); await o2.sorgu('COMMIT'); await ikinci;
  var y = async function (b, kim) { for (var i = 0; i < 25; i++) await MP.gonder(b, [yaz(kim, k1, kim.birim + i)]); }, oku = async function () { while (true) { var son = bitti, A = await MP.al(okuyan, im, 7); im = A.imlec; A.olaylar.forEach(function (o) { gor.push(o.no); }); if (son && !A.olaylar.length) return; } };
  var p = oku(); await Promise.all([y(o2, OAN), y(e2, KES)]); bitti = true; await p;
  assert.strictEqual(gor.length, 52); assert.ok(gor.every(function (n, i) { return !i || n > gor[i - 1]; })); assert.strictEqual(+(await deger(kok, 'SELECT count(*) FROM dt_mesaj.olay WHERE olay_no > ' + bas)), 52);
});
test('web sunucusunun rolü: kişi, tanımlandığı birim ve adla yazar; tanımsız kişi ve sahte ad reddedilir; veritabanı kullanıcısının yolları kapalıdır', async function () {
  await kok.sorgu("INSERT INTO dt_mesaj.yetki_birim VALUES ('web', 'ayse@ornek', 'B:OAN', 'AYŞE ÖRNEK'), ('web', 'adsiz@ornek', 'B:EGE', ''), ('vt', 'u_ege', 'B:GMR', '')");
  var w = function (kim, L) { return web.tek('SELECT id, no, alindi, neden FROM dt_mesaj.web_gonder(' + MP.yazi(kim) + ', ' + MP.yazi(JSON.stringify(L)) + '::jsonb)').then(function (r) { return MP.sonucAyir(r.satirlar); }); };
  assert.deepStrictEqual((await web.tek("SELECT ad, birimler FROM dt_mesaj.web_ben('ayse@ornek')")).satirlar, [['AYŞE ÖRNEK', '{B:OAN}']]); assert.strictEqual((await web.tek("SELECT * FROM dt_mesaj.web_ben('yok@ornek')")).satirlar.length, 0);
  assert.strictEqual((await w('ayse@ornek', [yaz(OAN, k1, 'web’den')])).kabul.length, 1); assert.deepStrictEqual((await w('ayse@ornek', [yaz(ben('B:OAN', 'BAŞKASI'), k1, 'x'), yaz(EGE, k1, 'x')])).ret.map(function (x) { return x.neden; }), ['Mesajdaki ad oturumun adıyla aynı değil', 'Bu birim adına yazma yetkiniz yok']);
  await reddet(w('yok@ornek', [yaz(OAN, k1, 'x')]), /birim ya da ad tanımlanmamış/); await reddet(w('adsiz@ornek', [yaz(EGE, k1, 'x')]), /birim ya da ad tanımlanmamış/);
  var n = +(await deger(web, "SELECT count(*) FROM dt_mesaj.web_al('ayse@ornek', 0, 1000)")); assert.strictEqual(n, (await MP.al(oan, 0, 1000)).olaylar.length); assert.strictEqual(await deger(web, "SELECT count(*) FROM dt_mesaj.web_al('yok@ornek', 0, 1000)"), '0');
  await reddet(web.tek('SELECT * FROM dt_mesaj.al(0, 10)'), /permission denied|izni? yok/i); assert.strictEqual(await deger(kok, "SELECT kullanici FROM dt_mesaj.olay ORDER BY olay_no DESC LIMIT 1"), 'web:ayse@ornek'); assert.deepStrictEqual((await MP.durum(ege)).birimler, ['B:EGE', 'B:GMR']);
});
test('kaynağın şeması yeniden kurulunca (dt adı değişir) mesajlar durur; saklama süresi: yalnız kapanmış eski konular silinir', async function () {
  var n = +(await deger(kok, 'SELECT count(*) FROM dt_mesaj.olay')); await kok.sorgu('ALTER SCHEMA dt RENAME TO dt_eski; CREATE SCHEMA dt; CREATE TABLE dt.yetki_bolge (LIKE dt_eski.yetki_bolge); INSERT INTO dt.yetki_bolge SELECT * FROM dt_eski.yetki_bolge;'); await MP.kur(kok);
  assert.strictEqual(+(await deger(kok, 'SELECT count(*) FROM dt_mesaj.olay')), n); assert.ok((await MP.al(oan, 0)).olaylar.length > 50);
  var e = ac(KES, ['K:es', 'B:OAN']); await MP.gonder(es, [e, MSJ.olay('durum', e.konu, KES, { durum: 'kapandi' })]); assert.strictEqual(await deger(kok, 'SELECT dt_mesaj.temizle(current_date - 1)'), '0');
  var k = +(await deger(kok, 'SELECT dt_mesaj.temizle(current_date + 2)')); assert.strictEqual(k, 2, 'kapanan konu ve duyuru'); assert.strictEqual(await deger(kok, "SELECT count(*) FROM dt_mesaj.konu WHERE konu_id = '" + k1.konu + "'"), '1', 'açık konu durur'); await reddet(kok.tek('DELETE FROM dt_mesaj.olay'), /silinemez/);
});
test('kurulum paketindeki mesajlasma.sql psql ile çalışır', async function () {
  await kok.sorgu('CREATE DATABASE dt_mesaj_psql TEMPLATE template0 ENCODING \'UTF8\''); var d = fs.mkdtempSync(path.join(os.tmpdir(), 'dtmsj-')), f = path.join(d, 'mesajlasma.sql'); fs.writeFileSync(f, MP.dosya(), 'utf8');
  for (var i = 0; i < 2; i++) { var r = S.psql(['-f', f], 'dt_mesaj_psql'); assert.strictEqual(r.kod, 0, r.hata.slice(0, 500)); assert.ok(/Mesajlaşma kuruldu/.test(r.cikti)); } fs.rmSync(d, { recursive: true, force: true });
});

(async function () {
  if (process.env.DT_PG_YOK === '1') { console.log('mesaj-pg: atlandı (DT_PG_YOK=1)'); return; }
  S = await Sunucu.baslat(); if (!S) { console.error('PostgreSQL bulunamadı'); process.exit(1); }
  var k0 = await bag(S.veritabani); await k0.sorgu('CREATE DATABASE ' + VT + " TEMPLATE template0 ENCODING 'UTF8'"); kok = await bag(VT);
  for (var t of T) { try { await t[1](); gecen++; console.log('  ✓ ' + t[0]); } catch (e) { console.log('  ✗ ' + t[0] + '\n    ' + String((e && e.stack) || e).split('\n').slice(0, 12).join('\n    ')); } }
  acik.forEach(function (b) { try { b.kapat(); } catch (e) { /* kapalı */ } }); await S.durdur();
  console.log('Mesajlaşma veritabanı testleri: ' + gecen + ' / ' + T.length + ' geçti'); process.exit(gecen === T.length ? 0 : 1);
})();
