/* PostgreSQL istemcisi (masaustu/pg.js) testleri: gerçek bir PostgreSQL sunucusuna karşı (tests/pg-sunucu.js geçici küme kurar).
 * Kimlik doğrulama yolları, TLS kipleri, sorgu sonuçları, hata alanları, COPY (büyük veri, hatalı veri), yazı değişmezleri.
 * Çalıştırma: node tests/pg-istemci.test.js   (PostgreSQL kurulu olmalı; yoksa test başarısız sayılır, DT_PG_YOK=1 ile bilerek atlanır)
 */
'use strict';
const assert = require('assert');
const path = require('path');
const pg = require(path.join(__dirname, '..', 'masaustu', 'pg.js'));
const Sunucu = require('./pg-sunucu.js');

const testler = []; let gecen = 0;
function test(ad, fn) { testler.push([ad, fn]); }
const reddet = (p, kosul, ad) => p.then(() => assert.fail((ad || 'hata') + ' bekleniyordu'), (e) => { if (e && e.code === 'ERR_ASSERTION') throw e; assert.ok(kosul(e), (ad || '') + ' → ' + (e && (e.kod + ' ' + e.message))); return e; });
let S = null, S2 = null, B = null;
const ayar = (ek) => Object.assign({ sunucu: S.sunucu, port: S.port, kullanici: S.kullanici, sifre: S.sifre, veritabani: 'postgres', tls: S.tls ? 'gerekli' : 'kapali', zamanAsimi: 8000 }, ek || {});

test('bağlantı: SCRAM-SHA-256 ile (Türkçe harfli parola), sunucu bilgisi ve oturum ayarları', async () => {
  B = await pg.baglan(ayar());
  assert.strictEqual(B.tls, S.tls); assert.strictEqual(B.durum, 'I');
  assert.ok(/^\d+\.\d+/.test(B.parametreler.server_version)); assert.strictEqual(B.parametreler.client_encoding, 'UTF8'); assert.strictEqual(B.parametreler.standard_conforming_strings, 'on');
  const r = await B.tek("select current_user, current_setting('TimeZone'), current_setting('DateStyle'), current_setting('application_name')");
  assert.deepStrictEqual(r.satirlar, [['dt_yonetici', 'UTC', 'ISO, MDY', 'Donor Takip']]);
});

test('sorgu: çok komut, türler metin olarak, null, Türkçe ve özel karakterler, boş sonuç, komut etiketi', async () => {
  const r = await B.sorgu("select 1 as a, 'ğüşıöç ĞÜŞİÖÇ' as b, null::text as c, 12.50::numeric as d, date '2026-12-24' as e, true as f; select 'x' where false; create temp table t1 (a int, b text); insert into t1 values (1, 'bir'), (2, E'iki\\tsekme\\nsatır \\\\ ters'), (3, ''); update t1 set b = b || '!' where a < 3;");
  assert.strictEqual(r.sonuclar.length, 5);
  assert.deepStrictEqual(r.sonuclar[0].alanlar.map((x) => x.ad), ['a', 'b', 'c', 'd', 'e', 'f']); assert.deepStrictEqual(r.sonuclar[0].alanlar.map((x) => x.oid), [23, 25, 25, 1700, 1082, 16]);
  assert.deepStrictEqual(r.sonuclar[0].satirlar, [['1', 'ğüşıöç ĞÜŞİÖÇ', null, '12.50', '2026-12-24', 't']]);
  assert.deepStrictEqual([r.sonuclar[1].satirlar.length, r.sonuclar[1].komut, r.sonuclar[2].komut, r.sonuclar[3].komut, r.sonuclar[3].n, r.sonuclar[4].komut, r.sonuclar[4].n], [0, 'SELECT 0', 'CREATE TABLE', 'INSERT 0 3', 3, 'UPDATE 2', 2]);
  const t = await B.tek('select a, b from t1 order by a'); assert.deepStrictEqual(t.satirlar, [['1', 'bir!'], ['2', 'iki\tsekme\nsatır \\ ters!'], ['3', '']], 'boş yazı null değildir');
  const bos = await B.sorgu(''); assert.strictEqual(bos.sonuclar.length, 1); assert.strictEqual(bos.sonuclar[0].komut, '');
});

test('hata: SQLSTATE, konum, kısıt adı; çok komutta ilk hatada durur, önceki sonuçlar hatayla gelir; bağlantı kullanılır kalır', async () => {
  // yazım hatası bütün yazı çözülürken bulunur: hiçbir komut çalışmaz
  let e = await reddet(B.sorgu('select 1; selec 2; select 3'), (x) => x instanceof pg.PgHata && x.kod === '42601' && x.konum === 11 && /selec/.test(x.message), 'yazım hatası');
  assert.strictEqual(e.sonuclar.length, 0); assert.strictEqual(e.islem, 'sorgu'); assert.strictEqual(B.durum, 'I');
  // çalışma anındaki hata: önceki komutun sonucu hatayla birlikte gelir, sonraki komut çalışmaz
  e = await reddet(B.sorgu('select 1; select 1/0; select 3'), (x) => x.kod === '22012', 'sıfıra bölme');
  assert.strictEqual(e.sonuclar.length, 1, 'hatadan önceki sonuç'); assert.deepStrictEqual(e.sonuclar[0].satirlar, [['1']]);
  await B.sorgu('create temp table t2 (a int primary key, b text not null)');
  e = await reddet(B.sorgu("insert into t2 values (1, 'a'); insert into t2 values (1, 'b')"), (x) => x.kod === '23505' && x.kisit === 't2_pkey' && x.tablo === 't2' && /Key \(a\)=\(1\)/.test(x.ayrinti), 'tekil anahtar');
  // basit sorguda çok komut tek işlemdir: hata bütün yazıyı geri alır
  assert.deepStrictEqual((await B.tek('select count(*) from t2')).satirlar, [['0']]);
  // açık işlem: hata sonrası işlem “hatalı” durumda kalır, geri alınınca boşa döner
  await B.sorgu('begin'); assert.strictEqual(B.durum, 'T');
  await reddet(B.sorgu('select 1/0'), (x) => x.kod === '22012', 'sıfıra bölme'); assert.strictEqual(B.durum, 'E');
  await reddet(B.sorgu('select 1'), (x) => x.kod === '25P02', 'hatalı işlemde komut');
  await B.sorgu('rollback'); assert.strictEqual(B.durum, 'I');
  assert.deepStrictEqual((await B.tek('select 7')).satirlar, [['7']]);
});

test('COPY … FROM STDIN: 200 bin satır eksiksiz; kaçışlar (sekme, satır sonu, ters bölü, \\N); sıra korunur', async () => {
  await B.sorgu('create temp table k1 (no int, ad text, tutar numeric, gun date)');
  const P = [], N = 200000; let s = '', top = 0;
  for (let i = 1; i <= N; i++) {
    const t = (i * 37 % 100000) / 100; top += Math.round(t * 100);
    s += i + '\tUYDURMA KİŞİ ' + i + ' ğüşıöç\t' + t.toFixed(2) + '\t' + (i % 5 ? '2026-01-' + ('0' + (1 + i % 28)).slice(-2) : '\\N') + '\n';
    if (s.length > 300000) { P.push(s); s = ''; }
  }
  P.push(s);
  const r = await B.kopyaYaz('COPY k1 (no, ad, tutar, gun) FROM STDIN', P);
  assert.deepStrictEqual([r.komut, r.n], ['COPY ' + N, N]);
  const k = (await B.tek("select count(*), sum(tutar) * 100, count(gun), min(no), max(no), max(length(ad)) from k1")).satirlar[0];
  assert.deepStrictEqual([+k[0], Math.round(+k[1]), +k[2], +k[3], +k[4]], [N, top, N - N / 5, 1, N]);
  await B.sorgu('create temp table k2 (a text, b text)');
  await B.kopyaYaz('COPY k2 FROM STDIN', 'sekme\\there\tsatır\\nsonu\nters\\\\bölü\t\\N\n\tboş yazı solda\n\\\\N\tgerçekten ters bölü N\n');
  assert.deepStrictEqual((await B.tek('select a, b from k2')).satirlar, [['sekme\there', 'satır\nsonu'], ['ters\\bölü', null], ['', 'boş yazı solda'], ['\\N', 'gerçekten ters bölü N']]);
  const dis = await B.kopyaOku('COPY (select no, ad from k1 where no <= 3 order by no) TO STDOUT');
  assert.strictEqual(dis.toString('utf8'), '1\tUYDURMA KİŞİ 1 ğüşıöç\n2\tUYDURMA KİŞİ 2 ğüşıöç\n3\tUYDURMA KİŞİ 3 ğüşıöç\n');
});

test('COPY hatası: bozuk veri hiçbir satırı yüklemez; hata satır numarasıyla gelir; bağlantı kullanılır kalır', async () => {
  await B.sorgu('create temp table k3 (no int, gun date)');
  const veri = []; for (let i = 1; i <= 50000; i++) veri.push(i + '\t' + (i === 31234 ? 'tarih değil' : '2026-05-01') + '\n');
  const e = await reddet(B.kopyaYaz('COPY k3 FROM STDIN', veri.join('')), (x) => x instanceof pg.PgHata && x.kod === '22007' && /line 31234/.test(x.nerede), 'bozuk tarih');
  assert.strictEqual(e.islem, 'COPY');
  assert.deepStrictEqual((await B.tek('select count(*) from k3')).satirlar, [['0']]);
  await reddet(B.kopyaYaz('select 1', 'x'), (x) => x.kod === 'COPY', 'COPY olmayan komut');
  await reddet(B.kopyaYaz('COPY yok_tablo FROM STDIN', 'x\n'), (x) => x.kod === '42P01', 'olmayan tablo');
  assert.deepStrictEqual((await B.tek('select 1')).satirlar, [['1']]);
});

test('büyük sonuç ve sıra: 150 bin satır okunur; art arda verilen işler sırayla yürür', async () => {
  const r = await B.tek("select g, 'satır ' || g, case when g % 7 = 0 then null else g * 1.5 end from generate_series(1, 150000) g");
  assert.strictEqual(r.satirlar.length, 150000); assert.deepStrictEqual(r.satirlar[149999], ['150000', 'satır 150000', '225000.0']); assert.strictEqual(r.satirlar[6][2], null);
  const P = []; for (let i = 0; i < 20; i++) P.push(B.tek('select ' + i + ', pg_sleep(0.01)').then((x) => +x.satirlar[0][0]));
  assert.deepStrictEqual(await Promise.all(P), Array.from({ length: 20 }, (x, i) => i));
});

test('yazı değişmezleri: değer ve ad güvenle yazılır (tek tırnak, ters bölü, enjeksiyon denemesi)', async () => {
  const D = ["O'Brien", "'); drop table t1; --", 'ters \\ bölü', 'çift " tırnak', 'satır\nsonu\tsekme', '', 'ğüşıöç İ', '$$ dolar $$', "E'\\x41'"];
  const r = await B.tek('select ' + D.map(pg.deger).join(', '));
  assert.deepStrictEqual(r.satirlar[0], D);
  assert.deepStrictEqual([pg.deger(null), pg.deger(undefined), pg.deger(12.5), pg.deger(-3), pg.deger(true), pg.deger(false)], ['NULL', 'NULL', '12.5', '-3', 'TRUE', 'FALSE']);
  assert.throws(() => pg.deger('a\0b'), /sıfır baytı/); assert.throws(() => pg.deger(NaN), /sonlu/); assert.throws(() => pg.ad(''), /Geçersiz/);
  await B.sorgu('create temp table ' + pg.ad('tuhaf "ad"; drop') + ' (' + pg.ad('sütun adı') + ' int)');
  assert.deepStrictEqual((await B.tek('select count(*) from ' + pg.ad('tuhaf "ad"; drop'))).satirlar, [['0']]);
  assert.deepStrictEqual((await B.tek('select count(*) from t1')).satirlar, [['3']], 'enjeksiyon denemesi tabloyu silmedi');
});

test('kimlik doğrulama yolları: MD5, düz parola, parolasız (trust); yanlış parola ve olmayan veritabanı anlaşılır hata verir', async () => {
  await B.sorgu("set password_encryption = 'md5'; create role dt_md5 login password 'md5-Parola-ş'; set password_encryption = 'scram-sha-256'; create role dt_duz login password 'düz parola'; create role dt_trust login; create role dt_scram login password 'scram-Parola-ğ'");
  const kim = async (ek) => { const b = await pg.baglan(ayar(ek)); const r = (await b.tek('select current_user')).satirlar[0][0]; await b.kapat(); return r; };
  assert.strictEqual(await kim({ kullanici: 'dt_md5', sifre: 'md5-Parola-ş' }), 'dt_md5');
  assert.strictEqual(await kim({ kullanici: 'dt_scram', sifre: 'scram-Parola-ğ' }), 'dt_scram');
  assert.strictEqual(await kim({ kullanici: 'dt_trust', sifre: '' }), 'dt_trust');
  if (S.tls) assert.strictEqual(await kim({ kullanici: 'dt_duz', sifre: 'düz parola' }), 'dt_duz', 'düz parola yalnız şifreli bağlantıda');
  // “şifresiz”i kullanıcı bilerek seçtiyse düz parola gönderilir
  assert.strictEqual(await kim({ kullanici: 'dt_duz', sifre: 'düz parola', tls: 'kapali' }), 'dt_duz');
  await reddet(pg.baglan(ayar({ sifre: 'yanlış' })), (x) => x instanceof pg.PgHata && x.kod === '28P01', 'yanlış parola');
  await reddet(pg.baglan(ayar({ kullanici: 'dt_md5', sifre: 'yanlış' })), (x) => x.kod === '28P01', 'yanlış parola (md5)');
  await reddet(pg.baglan(ayar({ veritabani: 'yok_veritabani' })), (x) => x.kod === '3D000', 'olmayan veritabanı');
  await reddet(pg.baglan(ayar({ kullanici: 'yok_kullanici' })), (x) => x.kod === '28P01' || x.kod === '28000', 'olmayan kullanıcı');
  await reddet(pg.baglan({ sunucu: '', kullanici: 'x' }), (x) => x.kod === 'AYAR', 'boş adres'); await reddet(pg.baglan({ sunucu: 'x', kullanici: '' }), (x) => x.kod === 'AYAR', 'boş kullanıcı');
  await reddet(pg.baglan(ayar({ tls: 'bilinmeyen' })), (x) => x.kod === 'AYAR', 'tanınmayan TLS seçeneği');
});

test('TLS kipleri: şifresiz, tercih, gerekli, doğrula (kök sertifikayla); doğrulanamayan sertifika reddedilir', async () => {
  if (!S.tls) { console.log('    (openssl yok: TLS testi yapılamadı)'); assert.ok(process.env.DT_TLS_YOK === '1', 'openssl bulunamadı; TLS testi atlanamaz (bilerek atlamak için DT_TLS_YOK=1)'); return; }
  const dene = async (ek) => { const b = await pg.baglan(ayar(ek)); const r = (await b.tek("select ssl from pg_stat_ssl where pid = pg_backend_pid()")).satirlar[0][0]; const t = b.tls; await b.kapat(); return [t, r]; };
  assert.deepStrictEqual(await dene({ tls: 'kapali' }), [false, 'f']);
  assert.deepStrictEqual(await dene({ tls: 'tercih' }), [true, 't']);
  assert.deepStrictEqual(await dene({ tls: 'gerekli' }), [true, 't']);
  assert.deepStrictEqual(await dene({ tls: 'dogrula', ca: S.ca }), [true, 't'], 'kök sertifika verilince doğrulanır');
  assert.deepStrictEqual(await dene({ tls: 'dogrula', ca: S.ca, sunucu: 'localhost' }), [true, 't'], 'sunucu adıyla');
  await reddet(pg.baglan(ayar({ tls: 'dogrula' })), (x) => x instanceof pg.PgBaglantiHatasi && /sertifikası doğrulanamadı/.test(x.message), 'kök sertifikasız doğrulama');
});

test('TLS’siz sunucu: “gerekli” bağlanmaz ve ne yapılacağını söyler; “tercih” ve “şifresiz” bağlanır', async () => {
  S2 = await Sunucu.baslat({ tls: false });
  const a2 = (ek) => Object.assign({ sunucu: S2.sunucu, port: S2.port, kullanici: S2.kullanici, sifre: S2.sifre, veritabani: 'postgres', zamanAsimi: 8000 }, ek);
  const e = await reddet(pg.baglan(a2({ tls: 'gerekli' })), (x) => x.kod === 'TLS_YOK' && /ssl = on/.test(x.message), 'TLS kapalı sunucu');
  assert.ok(/şifresiz/.test(e.message));
  await reddet(pg.baglan(a2({ tls: 'dogrula' })), (x) => x.kod === 'TLS_YOK', 'doğrula');
  for (const kip of ['tercih', 'kapali']) { const b = await pg.baglan(a2({ tls: kip })); assert.strictEqual(b.tls, false); assert.deepStrictEqual((await b.tek('select 1')).satirlar, [['1']]); if (kip === 'kapali') await b.sorgu("create role dt_duz login password 'düz parola'"); await b.kapat(); }
  // sunucu düz parola isterse: “tercih” şifresiz kalan bağlantıda parolayı göndermez
  await reddet(pg.baglan(a2({ tls: 'tercih', kullanici: 'dt_duz', sifre: 'düz parola' })), (x) => x.kod === 'PAROLA' && /düz yazı/.test(x.message), 'şifresiz bağlantıda düz parola');
});

test('ulaşılamayan sunucu: kapalı port, bulunamayan ad, yanıt vermeyen ve PostgreSQL olmayan sunucu anlaşılır hata verir', async () => {
  const net = require('net');
  await reddet(pg.baglan({ sunucu: '127.0.0.1', port: 1, kullanici: 'x', tls: 'kapali', zamanAsimi: 3000 }), (x) => x instanceof pg.PgBaglantiHatasi && x.kod === 'ECONNREFUSED' && /kabul etmedi/.test(x.message), 'kapalı port');
  await reddet(pg.baglan({ sunucu: 'boyle-bir-sunucu-yok.invalid', kullanici: 'x', zamanAsimi: 5000 }), (x) => x instanceof pg.PgBaglantiHatasi && (x.kod === 'ENOTFOUND' || x.kod === 'EAI_AGAIN' || x.kod === 'ZAMAN'), 'bulunamayan ad');
  const sessiz = net.createServer(() => {}); await new Promise((r) => sessiz.listen(0, '127.0.0.1', r));
  await reddet(pg.baglan({ sunucu: '127.0.0.1', port: sessiz.address().port, kullanici: 'x', zamanAsimi: 600 }), (x) => x.kod === 'ZAMAN' && /yanıt vermedi/.test(x.message), 'yanıt vermeyen');
  sessiz.close();
  const baska = net.createServer((s) => { s.on('data', () => s.write('HTTP/1.1 400 Bad Request\r\n\r\n')); s.on('error', () => {}); }); await new Promise((r) => baska.listen(0, '127.0.0.1', r));
  await reddet(pg.baglan({ sunucu: '127.0.0.1', port: baska.address().port, kullanici: 'x', zamanAsimi: 3000 }), (x) => x.kod === 'PROTOKOL', 'PostgreSQL olmayan sunucu (TLS isteği)');
  await reddet(pg.baglan({ sunucu: '127.0.0.1', port: baska.address().port, kullanici: 'x', tls: 'kapali', zamanAsimi: 3000 }), (x) => x.kod === 'PROTOKOL' || x.kod === 'KAPANDI', 'PostgreSQL olmayan sunucu');
  baska.close();
});

test('sayfa köprüsü (kopru): tek bağlantı; sonuç ve hata zarfla döner, hatanın alanları korunur; bağlı değilken ve koptuktan sonra anlaşılır yanıt', async () => {
  const k = pg.kopru({ uygulama: () => 'Donor Takip sinama', metin: true }), a = ayar();
  assert.deepStrictEqual(await k('durum', {}), { ok: true, sonuc: { bagli: false, tls: false } });
  let r = await k('sorgu', { sql: 'select 1' }); assert.deepStrictEqual([r.ok, r.hata.baglanti, r.hata.kod, /bağlı değil/.test(r.hata.mesaj)], [false, true, 'KAPALI', true]);
  r = await k('baglan', Object.assign({}, a, { sifre: 'yanlış' })); assert.deepStrictEqual([r.ok, r.hata.kod, r.hata.baglanti], [false, '28P01', false]);
  r = await k('baglan', a); assert.deepStrictEqual([r.ok, r.sonuc.tls, r.sonuc.veritabani, r.sonuc.kullanici, /^\d+/.test(r.sonuc.surum)], [true, S.tls, 'postgres', S.kullanici, true]);
  assert.deepStrictEqual((await k('durum', {})).sonuc, { bagli: true, tls: S.tls });
  r = await k('sorgu', { sql: "select current_setting('application_name'), 'ğüş'; create temp table kp (a int primary key, b text)" });
  assert.deepStrictEqual([r.ok, r.sonuc.sonuclar[0].satirlar, r.sonuc.sonuclar[1].komut], [true, [['Donor Takip sinama', 'ğüş']], 'CREATE TABLE']);
  JSON.stringify(r);   // süreçler arasında taşınabilir (düz veri)
  r = await k('kopyaYaz', { sql: 'COPY kp FROM STDIN', veri: ['1\tbir\n2\t', 'iki ğ\n', '3\t\\N\n'] }); assert.deepStrictEqual(r, { ok: true, sonuc: { komut: 'COPY 3', n: 3 } });
  r = await k('kopyaOku', { sql: 'COPY (select * from kp order by a) TO STDOUT' }); assert.deepStrictEqual(r, { ok: true, sonuc: '1\tbir\n2\tiki ğ\n3\t\\N\n' });
  r = await k('sorgu', { sql: "insert into kp values (1, 'yine')" });
  assert.deepStrictEqual([r.ok, r.hata.kod, r.hata.kisit, r.hata.tablo, r.hata.baglanti, /Key \(a\)=\(1\)/.test(r.hata.ayrinti)], [false, '23505', 'kp_pkey', 'kp', false, true], 'sorgu hatası bağlantıyı düşürmez, alanları taşır');
  assert.strictEqual((await k('sorgu', { sql: 'select count(*) from kp' })).sonuc.sonuclar[0].satirlar[0][0], '3');
  r = await k('bilinmeyen', {}); assert.ok(!r.ok && /Bilinmeyen işlem/.test(r.hata.mesaj));
  // bayt olarak okuma (programdaki yol)
  const k2 = pg.kopru({}); await k2('baglan', a); r = await k2('kopyaOku', { sql: "COPY (select 'ş') TO STDOUT" }); assert.ok(r.sonuc instanceof Uint8Array && Buffer.from(r.sonuc).toString('utf8') === 'ş\n'); await k2.kapat();
  // yeniden bağlanınca önceki bağlantı kapanır (geçici tablo yok); kapat sonrası bağlı değil
  await k('baglan', a); r = await k('sorgu', { sql: 'select count(*) from kp' }); assert.deepStrictEqual([r.ok, r.hata.kod], [false, '42P01']);
  assert.deepStrictEqual(await k('kapat', {}), { ok: true, sonuc: null }); assert.strictEqual((await k('durum', {})).sonuc.bagli, false); await k.kapat();
});

test('kopan bağlantı: sunucu oturumu sonlandırırsa bekleyen ve sonraki işler hata verir; kapat iki kez çağrılabilir', async () => {
  const b = await pg.baglan(ayar()), pid = (await b.tek('select pg_backend_pid()')).satirlar[0][0];
  const bekleyen = reddet(b.tek('select pg_sleep(30)'), (x) => (x instanceof pg.PgHata && x.kod === '57P01') || x instanceof pg.PgBaglantiHatasi, 'sonlandırılan oturum');
  await new Promise((r) => setTimeout(r, 200)); await B.tek('select pg_terminate_backend(' + pid + ')'); await bekleyen;
  await new Promise((r) => setTimeout(r, 200));
  await reddet(b.tek('select 1'), (x) => x instanceof pg.PgBaglantiHatasi, 'kapalı bağlantıda sorgu');
  await b.kapat(); await b.kapat();
  await B.kapat(); await B.kapat(); assert.ok(B.kapali);
});

(async () => {
  S = await Sunucu.baslat();
  if (!S) {
    if (process.env.DT_PG_YOK === '1') { console.log('PostgreSQL istemcisi (pg.js) testleri: ATLANDI (PostgreSQL kurulu değil, DT_PG_YOK=1)'); process.exit(0); }
    console.log('PostgreSQL bulunamadı: bu test gerçek sunucu ister (yol: PGBIN ya da DT_PGBIN). Bilerek atlamak için DT_PG_YOK=1.'); process.exit(1);
  }
  console.log('  sunucu: ' + S.surum + (S.tls ? ' · TLS açık' : ' · TLS yok'));
  for (const t of testler) {
    try { await t[1](); gecen++; console.log('  ✓ ' + t[0]); } catch (e) { console.log('  ✗ ' + t[0] + '\n    ' + (e && e.stack || e)); }
  }
  try { if (B && !B.kapali) await B.kapat(); } catch (e) { /* kapalı */ }
  S.durdur(); if (S2) S2.durdur();
  console.log('PostgreSQL istemcisi (pg.js) testleri: ' + gecen + ' / ' + testler.length + ' geçti');
  process.exit(gecen === testler.length ? 0 : 1);
})();
