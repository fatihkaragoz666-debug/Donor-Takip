/* PostgreSQL modeli (js/postgres.js) testleri: gerçek bir PostgreSQL sunucusunda (tests/pg-sunucu.js geçici küme kurar; istemci: masaustu/pg.js).
 * Model (sözlükten türler, anahtarlar, ilişkiler), kurulum (doğrudan bağlantı ve psql paketi), veritabanındaki denetim, bozuk yüklemenin geri
 * alınması, veritabanından geri okuma (uygulamanın dosya okuyucusuyla), roller ve satır güvenliği, iz kaydı, veritabanına yazma ve çakışma,
 * T.C. Kimlik No’nun kısıtlı tablosu (model 3), model 1 ve 2’den yükseltme.
 * Yalnız uydurma veri kullanılır (tests/vk-ornek.js: gerçek yapıdaki uydurma Türkiye dosyası ve bölge dosyaları).
 * Çalıştırma: node tests/postgres.test.js   (PostgreSQL kurulu olmalı; yoksa test başarısız sayılır, DT_PG_YOK=1 ile bilerek atlanır)
 */
'use strict';
var assert = require('assert');
var path = require('path');
var fs = require('fs');
var os = require('os');
var crypto = require('crypto');
global.window = global;
var W = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'www', 'js');
['defaults', 'logic', 'toplama', 'tckn', 'xlsx-io', 'xlsx-tablo', 'harcama', 'eslesme', 'denetim', 'ice-aktar', 'gm', 'koor-tablo', 'koor-es', 'koor-mih', 'koor-mali', 'bolge-kur', 'veri-kaynagi', 'postgres'].forEach(function (f) { require(path.join(W, f + '.js')); });
var DT = global.DT, X = global.XLSXIO, KT = global.KT, VK = global.VK, PG = global.PG, BK = global.BK, TK = global.TK;
var pg = require(path.join(__dirname, '..', 'masaustu', 'pg.js')), Sunucu = require('./pg-sunucu.js');
var VKOrnek = require('./vk-ornek.js'), BUGUN = DT.serial(2026, 12, 22), O = VKOrnek(DT, X, { bugun: BUGUN }), Md = O.b.model;
var testler = [], gecen = 0;
function test(ad, fn) { testler.push([ad, fn]); }
var S = null, kok = null, acik = [], vtSay = 0;
var r2 = function (v) { return Math.round(v * 100) / 100; };
var reddet = function (p, kosul, ad) { return p.then(function () { assert.fail((ad || 'hata') + ' bekleniyordu'); }, function (e) { if (e && e.code === 'ERR_ASSERTION') throw e; assert.ok(kosul(e), (ad || '') + ' → ' + (e && (e.kod + ' ' + e.message))); return e; }); };

/* ---- kaynak: dosyadan okunan tablolar ve modelin girdisi (uygulamanın yaptığı gibi: saklanan özetten) ---- */
async function kaynakOku(buf, o) {
  var wb = await X.openWorkbook(buf), V = await VK.oku(wb, { dosya: 'UYDURMA.xlsx', zaman: 1 }), R = VK.denetle(V), K = PG.kaynakOzet(VK.ozet(V, R));
  ['es', 'mih', 'mali', 'bagisci', 'hasta'].forEach(function (a) { K[a] = V[a]; });
  if (!(o && o.olaysiz)) K.olay = await PG.sayfaOku(wb, 'SÜREÇ OLAYLARI');
  return { V: V, R: R, K: K };
}
/* ---- veritabanı yardımcıları ---- */
async function vtAc(ek) { var ad = 'dt_test_' + (++vtSay); await kok.sorgu('CREATE DATABASE ' + ad + " TEMPLATE template0 " + (ek || "ENCODING 'UTF8'")); return ad; }
async function bag(vt, kullanici, sifre) { var b = await pg.baglan({ sunucu: S.sunucu, port: S.port, kullanici: kullanici || S.kullanici, sifre: sifre == null ? S.sifre : sifre, veritabani: vt, tls: S.tls ? 'gerekli' : 'kapali', zamanAsimi: 15000 }); acik.push(b); return b; }
var satirlar = async function (b, sql) { return (await b.tek(sql)).satirlar; };
var sayi = async function (b, sql) { return +(await b.tek(sql)).satirlar[0][0]; };
/* ---- karşılaştırma: iki okuma hücre hücre aynı mı (başlığa göre) → farklı hücre sayısı ---- */
var es = function (a, b) { return a === b || (a == null && b == null) || (typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a))); };
function fark(V, V2) {
  var f = 0, hucre = 0;
  ['es', 'mih', 'mali'].forEach(function (t) {
    var A = V[t], B = V2[t]; if (!A || !B || A.n !== B.n) { f += 1e6; return; }
    A.H.forEach(function (h, c) { var c2 = B.H.indexOf(h); if (c2 < 0) { f += 1e6; return; } if (A.tip[c] !== B.tip[c2]) f++; for (var i = 0; i < A.n; i++) { var x = KT.al(A, i, c); if (x != null) hucre++; if (!es(x, KT.al(B, i, c2))) f++; } });
    for (var i = 0; i < A.n; i++) if (A.sat[i] !== B.sat[i]) f++;
  });
  ['bagisci', 'hasta'].forEach(function (t) {
    var A = V[t], B = V2[t]; if (!A || !B || A.n !== B.n) { f += 1e6; return; }
    A.H.forEach(function (h, c) { if (A.gz[c]) return; var c2 = B.H.indexOf(h); if (c2 < 0) { f += 1e6; return; } for (var i = 0; i < A.n; i++) { var x = VK.al(A, i, c); if (x != null) hucre++; if (!es(x, VK.al(B, i, c2))) f++; } });
  });
  Object.keys(V.ek).forEach(function (a) {
    var A = V.ek[a], B = V2.ek[a]; if (!B || A.R.length !== B.R.length || JSON.stringify(A.H) !== JSON.stringify(B.H)) { f += 1e6; return; }
    A.R.forEach(function (r, i) { if (A.sat[i] !== B.sat[i]) f++; r.forEach(function (x, c) { if (x != null && x !== '') hucre++; if (!es(x === '' ? null : x, B.R[i][c] === '' ? null : B.R[i][c])) f++; }); });
  });
  if (Object.keys(V2.ek).length !== Object.keys(V.ek).length) f += 1e6;
  return { fark: f, hucre: hucre };
}
/* ---- kaynaktaki bir sütunun bütün değerleri (beklenenleri bağımsız hesaplamak için) ---- */
function sutun(Kn, sayfa, baslik) {
  var t = { 'EŞLEŞME': 'es', 'ÜRÜN TAŞIMA': 'mih', 'GİDER': 'mali', 'BAĞIŞÇI': 'bagisci', 'HASTA': 'hasta' }[sayfa], out = [], i, c;
  if (t === 'es' || t === 'mih' || t === 'mali') { c = Kn[t].H.indexOf(baslik); assert.ok(c >= 0, sayfa + ' › ' + baslik); for (i = 0; i < Kn[t].n; i++) out.push(KT.al(Kn[t], i, c)); }
  else if (t) { c = VK.C(Kn[t], baslik); assert.ok(c >= 0, sayfa + ' › ' + baslik); for (i = 0; i < Kn[t].n; i++) out.push(VK.al(Kn[t], i, c)); }
  else if (sayfa === 'SÜREÇ OLAYLARI') { c = Kn.olay.H.indexOf(baslik); for (i = 0; i < Kn.olay.n; i++) out.push(Kn.olay.k[c][i] < 0 ? null : Kn.olay.d[c][Kn.olay.k[c][i]]); }
  else { c = Kn.ek[sayfa].H.indexOf(baslik); assert.ok(c >= 0, sayfa + ' › ' + baslik); Kn.ek[sayfa].R.forEach(function (r) { out.push(r[c] === '' || r[c] === undefined ? null : r[c]); }); }
  return out;
}
var TR = null, M = null, vt1 = null, b1 = null, kurulum1 = null;   // Türkiye kaynağı, modeli ve ilk kurulum (testler paylaşır)

test('özet ve adlar: MD5 PostgreSQL’inkiyle aynı; başlıktan ad; sayı ve değişmez yazımı', async function () {
  var L = ['', 'a', 'abc', 'ğüşıöç ĞÜŞİÖÇ', 'x'.repeat(55), 'y'.repeat(56), 'z'.repeat(63), 'w'.repeat(64), 'q'.repeat(119), 'k'.repeat(5000), '😀 çift \ud83d tek vekil', 'a\u001fb\u001e', 'satır\nsonu\tsekme\\ters'];
  L.forEach(function (s) { assert.strictEqual(PG.md5(s), crypto.createHash('md5').update(Buffer.from(s, 'utf8')).digest('hex'), JSON.stringify(s).slice(0, 30)); });
  var vt = await satirlar(kok, 'SELECT ' + L.filter(function (s) { return !/[\ud800-\udfff]/.test(s) || /😀/.test(s) && !/\ud83d tek/.test(s); }).slice(0, 10).map(function (s) { return 'md5(' + PG.d(s) + ')'; }).join(', '));
  assert.deepStrictEqual(vt[0], L.slice(0, 10).map(PG.md5), 'veritabanındaki md5() ile aynı');
  var parcali = new PG.Md5(), h = crypto.createHash('md5'), r = 12345;
  for (var i = 0; i < 2000; i++) { r = (r * 1103515245 + 12345) & 0x7fffffff; var u = new Uint8Array(r % 200); for (var j = 0; j < u.length; j++) u[j] = (r >> (j % 20)) & 255; parcali.ekle(u, u.length); h.update(u); }
  assert.strictEqual(parcali.bitir(), h.digest('hex'), 'parça parça beslenen özet');
  assert.deepStrictEqual(['BAĞIŞÇI NO', '1. KURYE', '2. KURYE (TESLİM EDEN)', '1 BAĞIŞÇI KAZANIM MALİYETİ (TL)', 'NOT', 'BAĞLI KBM / BKM', 'SK GİDİLDİ Mİ?', 'ÜRÜN TAŞIMA ŞEHİR İÇİ/DIŞI', 'IŞIK ığdır İL', 'ÇOK TARAF: TABLO', '2026', '', 'TABLE', 'dt sira', 'ORT. NUMUNE ALIM SÜRESİ (GÜN)'].map(PG.adYap),
    ['bagisci_no', 'kurye_1', 'kurye_2_teslim_eden', 'bir_bagisci_kazanim_maliyeti_tl', 'not_', 'bagli_kbm_bkm', 'sk_gidildi_mi', 'urun_tasima_sehir_ici_disi', 'isik_igdir_il', 'cok_taraf_tablo', 'n2026', 'sutun', 'table_', 'dt_sira_', 'ort_numune_alim_suresi_gun']);
  assert.ok(PG.adYap('ÇOK UZUN BİR BAŞLIK '.repeat(8)).length <= 55);
  assert.deepStrictEqual([0, -0, 12.5, 1e21, 1.5e-7, -3e-10, 0.1 + 0.2].map(PG.sayiYaz), ['0', '0', '12.5', '1000000000000000000000', '0.00000015', '-0.0000000003', '0.30000000000000004']);
  var D = ["O'Brien", "'); DROP SCHEMA dt; --", 'ters \\ bölü', 12.5, null, true];
  assert.deepStrictEqual((await satirlar(kok, 'SELECT ' + D.map(PG.d).join(', ')))[0], ["O'Brien", "'); DROP SCHEMA dt; --", 'ters \\ bölü', '12.5', null, 't']);
});

test('model: türler, anahtarlar ve ilişkiler kaynağın sözlüğünden; 24 tablo; T.C. Kimlik No tabloların sütunu değil, modelin yanında', async function () {
  TR = await kaynakOku(O.turkiye());
  assert.ok(TR.R.ok, 'dosya kendi denetiminden geçiyor');
  M = PG.model(TR.K, { uygulama: '1.0.110', zaman: 1 });
  assert.deepStrictEqual(M.tablolar.map(function (T) { return T.ad; }), ['bagisci', 'hasta', 'eslesme', 'urun_tasima', 'gider', 'surec_olaylari', 'bolge', 'kbm', 'bolge_ozet', 'aylik_gosterge', 'gelir', 'butce', 'tibbi_sarf', 'harcama_kalemi', 'toplama_merkezi',
    'nakil_merkezi', 'kurye', 'listeler', 'dosya_bilgisi', 'veri_uyarilari', 'degisiklik_kaydi', 'sozluk', 'tanimlar', 'iliskiler']);
  assert.deepStrictEqual([M.hatalar, M.notlar, M.olayKaynak], [[], [], 'dosya']);
  assert.deepStrictEqual(M.tablolar.slice(0, 6).map(function (T) { return [T.n, T.sutunlar.length]; }), [[Md.don.length, 40], [Md.has.length, 33], [Md.es.length, 47], [Md.mih.length, 67], [Md.gd.length, 28], [TR.K.olay.n, 14]], 'bağışçıda 41 sütunun 40’ı: kimlik numarası yok');
  assert.strictEqual(M.satir, M.tablolar.reduce(function (a, T) { return a + T.n; }, 0));
  // T.C. Kimlik No: sütun yok
  M.tablolar.forEach(function (T) { T.sutunlar.forEach(function (c) { assert.ok(!VK.gizliMi(c.baslik) && !/kimlik/.test(c.ad), T.ad + '.' + c.ad); }); });
  // numaralar modelin yanında: kısıtlı tabloya gidecek [bağışçı no, numara] satırları (kartların sırasıyla; yalnız numarası olan kartlar)
  assert.deepStrictEqual(M.kimlik, Md.don.filter(function (d) { return d.tc; }).map(function (d) { return [d.no, d.tc]; }));
  assert.ok(M.kimlik.length > 100 && M.kimlik.length < Md.don.length && PG.kimlikVar(M) && M.kimlik.every(function (z) { return TK.oku(z[1]) === z[1]; }), M.kimlik.length + ' / ' + Md.don.length);
  // türler: sözlükteki beyanla (m metin · t tarih · i tam sayı · p para · s sayı); beyanı olmayan yalnız sözlük sayfalarının kendisi
  var Sz = require('./vk-sozluk.js'), tur = { m: ['text'], t: ['date'], i: ['integer'], p: ['numeric(14,2)', 'numeric'], s: ['numeric'] }, beyanli = 0;
  Sz.tablolar().forEach(function (sayfa) {
    var T = PG.tablo(M, sayfa); if (sayfa === 'TARİH') { assert.strictEqual(T, null, 'takvim tablo değil, görünüm'); return; }
    assert.ok(T, sayfa);
    Sz.sutunlar(sayfa).forEach(function (z) { if (VK.gizliMi(z[0])) return; var c = T.sutun[DT.fold(z[0]).replace(/\s+/g, ' ').trim()]; assert.ok(c, sayfa + ' › ' + z[0]); assert.ok(tur[z[1]].indexOf(c.tur) >= 0, sayfa + ' › ' + z[0] + ': ' + c.tur); assert.strictEqual(c.beyan, PG.SINIF_AD[z[1]]); assert.strictEqual(c.aykiri, 0); beyanli++; });
  });
  assert.strictEqual(beyanli, 434 - 10 - 1, 'sözlükteki bütün sütunlar (takvimin 10 sütunu ve kimlik numarası dışında)');
  assert.deepStrictEqual(['SÖZLÜK', 'TANIMLAR', 'İLİŞKİLER'].map(function (a) { return PG.tablo(M, a).sutunlar.map(function (c) { return c.tur; }).join(','); }), ['text,text,integer,text,text,text,text,text', 'text,text', 'integer,text,text,text,text,text,text,text,integer'], 'sözlükte olmayan sütunun türü veriden');
  assert.deepStrictEqual([PG.sutun(M, 'ÜRÜN TAŞIMA', '1. KURYE').ad, PG.sutun(M, 'GİDER', 'TUTAR (TL)').tur, PG.sutun(M, 'EŞLEŞME', 'GEÇİCİ RED SÜRESİ (AY)').tur, PG.sutun(M, 'EŞLEŞME', 'TALEP TARİHİ').tur, PG.sutun(M, 'EŞLEŞME', 'EŞLEŞME NO').tur, PG.sutun(M, 'GİDER', 'GİDER NO').tur],
    ['kurye_1', 'numeric(14,2)', 'numeric', 'date', 'integer', 'text']);
  // birincil anahtarlar
  var pk = {}; M.tablolar.forEach(function (T) { if (T.pk) pk[T.ad] = T.pk.join('+'); });
  assert.deepStrictEqual(pk, { bagisci: 'bagisci_no', hasta: 'hasta_kodu', eslesme: 'eslesme_no', urun_tasima: 'surec_no', gider: 'gider_no', surec_olaylari: 'bagisci_no+bagisci_olay_sirasi', bolge: 'bolge_kodu', kbm: 'kbm_bkm', bolge_ozet: 'bolge_kodu+yil',
    aylik_gosterge: 'yil+ay', harcama_kalemi: 'gider_turu', toplama_merkezi: 'toplama_merkezi', nakil_merkezi: 'nakil_merkezi', kurye: 'kurye', dosya_bilgisi: 'anahtar', veri_uyarilari: 'uyari_no', degisiklik_kaydi: 'degisiklik_no' });
  // ilişkiler: kaynaktaki 33 bağlantı; takvime olan dördü dışında hepsi yabancı anahtar
  // (kayıtlardan üretilen özet tablolarına bağlantı denetlenir ama kısıt kurulmaz: yeni kayıt yeni bir merkez ya da kurye adı getirebilir)
  assert.strictEqual(M.iliskiler.length, 33);
  assert.deepStrictEqual(M.iliskiler.filter(function (R) { return !R.kur; }).map(function (R) { return R.tekSayfa; }), ['TARİH', 'TARİH', 'TARİH', 'TARİH']);
  assert.ok(M.iliskiler.filter(function (R) { return R.kur; }).every(function (R) { return R.yok === 0 && R.cok && R.tek; }));
  assert.deepStrictEqual(M.iliskiler.filter(function (R) { return R.kur && !R.kisit; }).map(function (R) { return R.cokSayfa + '→' + R.tekSayfa; }), ['EŞLEŞME→KBM', 'ÜRÜN TAŞIMA→TOPLAMA MERKEZİ', 'ÜRÜN TAŞIMA→NAKİL MERKEZİ', 'ÜRÜN TAŞIMA→KURYE', 'GİDER→HARCAMA KALEMİ', 'BAĞIŞÇI→KBM']);
  assert.strictEqual(M.iliskiler.filter(function (R) { return R.kisit; }).length, 23);
  var r = M.iliskiler.filter(function (R) { return R.cokSayfa === 'GİDER' && R.tekSayfa === 'ÜRÜN TAŞIMA'; })[0];
  assert.deepStrictEqual([r.cok, r.cokSutun, r.tek, r.tekSutun, r.n], ['gider', 'surec_no', 'urun_tasima', 'surec_no', sutun(TR.K, 'GİDER', 'SÜREÇ NO').filter(function (v) { return v != null; }).length]);
});

test('kurulum (doğrudan bağlantı): tek işlemde şema, veri, kısıtlar, denetim; içerik özeti her tabloda tutar', async function () {
  vt1 = await vtAc(); b1 = await bag(vt1);
  var adimlar = [], D = await PG.kur(M, b1, { ilerleme: function (y) { adimlar.push(y); } });
  kurulum1 = D;
  assert.ok(adimlar.length >= 27 && /Yükleniyor: BAĞIŞÇI \(1 \/ 24\)/.test(adimlar.join('|')) && /Yükleniyor: T\.C\. Kimlik No/.test(adimlar.join('|')));
  assert.deepStrictEqual([D.var, D.tablo, D.satir, D.kodlama, D.eski], [true, 24, M.satir, 'UTF8', 0]);
  assert.deepStrictEqual([D.kurulum.uygulama, D.kurulum.model_surumu, D.kurulum.kaynak_dosya, D.kurulum.kaynak_surumu, D.kurulum.yapi_surumu, D.kurulum.kapsam, D.kurulum.bolge_kodu, D.kurulum.tablo_sayisi, D.kurulum.satir_sayisi, D.kurulum.onceki_sema, D.kurulum.kuran],
    ['1.0.110', String(PG.SURUM), 'UYDURMA.xlsx', '2.0', '2', 'TÜRKİYE', 'TR', '24', String(M.satir), null, S.kullanici]);
  assert.strictEqual(PG.SURUM, 3); assert.deepStrictEqual(await satirlar(b1, 'SELECT olay, model_surumu, kullanici, aciklama FROM dt.kurulum_gecmis ORDER BY gecmis_no'), [['KURULUM', '3', S.kullanici, 'UYDURMA.xlsx'], ['T.C. KİMLİK NO', '3', S.kullanici, M.kimlik.length + ' numara eklendi']]);
  // denetim: 24 tablo × (satır sayısı + içerik özeti) + dt.denetim(); hepsi tutuyor
  assert.ok(D.denetim.length >= 48 + 50, D.denetim.length + ' kontrol'); assert.ok(D.denetim.every(function (z) { return z.sonuc === 'TAMAM'; }));
  assert.strictEqual(D.kurulum.denetim, D.denetim.length + ' kontrol tutuyor'); assert.ok(/^TAMAM: 7 rol/.test(D.kurulum.yetki));
  var ic = D.denetim.filter(function (z) { return /^İçerik/.test(z.grup); }); assert.strictEqual(ic.length, 50);
  // T.C. Kimlik No: kısıtlı tabloya yüklendi; satır sayısı ve içerik özeti veritabanında yeniden hesaplandı
  assert.deepStrictEqual(ic.slice(48).map(function (z) { return [z.ad, z.beklenen === z.bulunan, z.sonuc]; }), [['T.C. KİMLİK NO: satır sayısı', true, 'TAMAM'], ['T.C. KİMLİK NO: içerik özeti (MD5; bağışçı no ve numara)', true, 'TAMAM']]);
  assert.deepStrictEqual([D.kimlik, ic[48].beklenen, /^[0-9a-f]{32}$/.test(ic[49].beklenen)], [M.kimlik.length, String(M.kimlik.length), true]);
  assert.deepStrictEqual(await satirlar(b1, 'SELECT k.bagisci_no, k.tc_kimlik_no, k.yazan FROM dt.bagisci_kimlik k JOIN dt.bagisci c ON c.bagisci_no = k.bagisci_no ORDER BY c.dt_sira'), M.kimlik.map(function (z) { return [z[0], z[1], S.kullanici]; }));
  M.tablolar.forEach(function (T) { var z = ic.filter(function (x) { return x.ad === T.sayfa + ': içerik özeti (MD5; her satır, her hücre)'; })[0]; assert.ok(z && /^[0-9a-f]{32}$/.test(z.beklenen) && z.beklenen === z.bulunan && z.beklenen === T.md5, T.sayfa); });
  assert.deepStrictEqual(D.tablolar.map(function (t) { return [t.tablo, t.satir, t.icerik_md5]; }), M.tablolar.map(function (T) { return [T.ad, T.n, T.md5]; }));
  // veritabanındaki satır sayıları ve toplamlar, içeriğin düz sayımıyla
  for (var n = 0; n < M.tablolar.length; n++) assert.strictEqual(await sayi(b1, 'SELECT count(*) FROM dt.' + M.tablolar[n].ad), M.tablolar[n].n, M.tablolar[n].ad);
  assert.strictEqual(r2(await sayi(b1, 'SELECT sum(tutar_tl) FROM dt.gider')), r2(Md.gd.reduce(function (a, g) { return a + g.tutar; }, 0)));
  assert.strictEqual(await sayi(b1, "SELECT count(*) FROM dt.eslesme WHERE numune_durumu = 'Alındı'"), Md.es.filter(function (e) { return e.nd === 'Alındı'; }).length);
  // bir kayıt hücre hücre: Türkçe yazı, tarih, sayı, boş
  var e0 = Md.es[7], st = (await satirlar(b1, "SELECT bagisci_no, bagisci_adi_soyadi, hasta_kodu, to_char(talep_tarihi, 'YYYY-MM-DD'), talep_yili, devir_tarihi, dt_sira FROM dt.eslesme WHERE eslesme_no = " + e0.no))[0];
  assert.deepStrictEqual(st.slice(0, 5), [e0.d.no, e0.d.ad, e0.h.kod, DT.iso(e0.talep), String(DT.year(e0.talep))]); assert.strictEqual(st[6], String(TR.V.es.sat[7]));
  // yapı: birincil ve yabancı anahtarlar, satır sırası, yorumlar
  var kisit = {}; (await satirlar(b1, "SELECT contype, count(*) FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace WHERE n.nspname = 'dt' AND c.contype IN ('p', 'f', 'u') AND c.conrelid::regclass::text NOT LIKE 'dt.kurulum%' AND c.conrelid::regclass::text NOT IN ('dt.iz', 'dt.yetki_bolge', 'dt.kaynak_sayfa', 'dt.kaynak_kontrol', 'dt.bolge_bildirim', 'dt.bagisci_kimlik') GROUP BY 1")).forEach(function (z) { kisit[z[0]] = +z[1]; });
  assert.deepStrictEqual(kisit, { p: 17, f: 23, u: 24 }, '17 birincil anahtar, 23 yabancı anahtar, her tabloda tekil satır sırası');
  assert.ok(/^BAĞIŞÇI NO · /.test((await satirlar(b1, "SELECT col_description('dt.eslesme'::regclass, (SELECT attnum FROM pg_attribute WHERE attrelid = 'dt.eslesme'::regclass AND attname = 'bagisci_no'))"))[0][0]));
  assert.strictEqual(await sayi(b1, "SELECT count(*) FROM information_schema.columns WHERE table_schema = 'dt' AND table_name <> 'bagisci_kimlik' AND (column_name LIKE '%kimlik%' OR column_name LIKE 't_c%')"), 0, 'kaynağın tablolarında T.C. Kimlik No sütunu yok');
  assert.deepStrictEqual(await satirlar(b1, "SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_schema = 'dt' AND table_name = 'bagisci_kimlik' ORDER BY ordinal_position"),
    [['bagisci_no', 'text', 'NO'], ['tc_kimlik_no', 'text', 'NO'], ['zaman', 'timestamp with time zone', 'NO'], ['yazan', 'text', 'NO']], 'numara yalnız kısıtlı tabloda');
  assert.deepStrictEqual((await satirlar(b1, "SELECT contype, pg_get_constraintdef(oid) FROM pg_constraint WHERE conrelid = 'dt.bagisci_kimlik'::regclass AND contype IN ('p', 'f', 'c') ORDER BY 1")).map(function (z) { return z[0] + ' ' + z[1]; }),
    ['c CHECK (dt.tckn_gecerli(tc_kimlik_no))', 'f FOREIGN KEY (bagisci_no) REFERENCES dt.bagisci(bagisci_no) ON UPDATE CASCADE ON DELETE CASCADE', 'p PRIMARY KEY (bagisci_no)']);
  assert.strictEqual(await sayi(b1, 'SELECT count(*) FROM dt.iz'), 0, 'ilk yükleme iz kaydına yazılmaz');
  assert.strictEqual(await sayi(b1, 'SELECT count(*) FROM dt.kurulum_sutun'), M.tablolar.reduce(function (a, T) { return a + T.sutunlar.length; }, 0));
  assert.deepStrictEqual((await satirlar(b1, "SELECT baslik, tur, beyan, anahtar, aciklama FROM dt.kurulum_sutun WHERE tablo = 'gider' AND sutun = 'tutar_tl'"))[0], ['TUTAR (TL)', 'numeric(14,2)', 'Para (TL)', 'f', 'UYDURMA açıklama: TUTAR (TL)']);
  assert.strictEqual(await sayi(b1, 'SELECT count(*) FROM dt.kurulum_iliski WHERE kisit'), 23); assert.strictEqual(await sayi(b1, "SELECT count(*) FROM dt.kurulum_iliski WHERE NOT kisit AND notu LIKE 'özet tablosu%'"), 6);
  // takvim görünümü
  assert.deepStrictEqual((await satirlar(b1, "SELECT yil, ay, ay_adi, ceyrek, donem, hafta, gun, gun_adi, hafta_sonu FROM dt.tarih WHERE tarih = '2026-12-26'"))[0], ['2026', '12', 'Aralık', 'Ç4', '2026-12', '52', '26', 'Cumartesi', 'EVET']);
});

test('veritabanındaki denetim (dt.denetim): künye, anahtarlar, ilişkiler, bölgeler ve yıllar SQL ile yeniden hesaplanır; bozulan veri FARK verir', async function () {
  var L = await satirlar(b1, 'SELECT grup, ad, beklenen, bulunan, sonuc FROM dt.denetim()'), ad = function (a) { return L.filter(function (z) { return z[1] === a; })[0]; };
  assert.strictEqual(L.length, kurulum1.denetim.length - 50); assert.ok(L.every(function (z) { return z[4] === 'TAMAM'; }));
  assert.deepStrictEqual(L.map(function (z) { return z[0]; }).filter(function (g, n, A) { return A.indexOf(g) === n; }), ['Kayıt sayıları (kaynağın künyesi)', 'Anahtarlar ve ilişkiler', 'Bölgeler (BÖLGE sayfası)', 'Yıllar (BÖLGE ÖZET)']);
  assert.deepStrictEqual([ad('Bağışçı').slice(2, 4), ad('Eşleşme').slice(2, 4), ad('Gider kaydı').slice(2, 4), ad('Süreç olayı').slice(2, 4)].map(String), [[Md.don.length, Md.don.length], [Md.es.length, Md.es.length], [Md.gd.length, Md.gd.length], [TR.K.olay.n, TR.K.olay.n]].map(String));
  assert.strictEqual(ad('Gider: sayıma giren tutar (₺)')[3], r2(Md.gd.reduce(function (a, g) { return a + g.tutar; }, 0)).toFixed(2));
  assert.deepStrictEqual(ad('Eşleşme sayısı (sorumlu bölge) · 18 bölge ve Genel Müdürlük').slice(2, 4), ['19', '19']);
  assert.deepStrictEqual(ad('Toplam gider (₺) · tutan yıl').slice(2, 4), [String(O.b.giderYillari.length), String(O.b.giderYillari.length)]);
  assert.strictEqual(L.filter(function (z) { return / → /.test(z[1]); }).length, 29, 'her ilişki sayılır (takvim dışında)');
  // bir tutar değişince, bir kayıt eklenince denetim yakalar (işlem geri alınır: veritabanı değişmez)
  await b1.sorgu('BEGIN'); await b1.sorgu("UPDATE dt.gider SET tutar_tl = tutar_tl + 1 WHERE dt_sira = 2");
  var k = (await satirlar(b1, "SELECT ad, sonuc FROM dt.denetim() WHERE sonuc <> 'TAMAM'")).map(function (z) { return z.join(' = '); });
  assert.deepStrictEqual(k.sort(), ['Gider: sayıma giren tutar (₺) = FARK', 'Toplam gider (₺) · 18 bölge ve Genel Müdürlük = FARK', 'Toplam gider (₺) · tutan yıl = FARK']);
  await b1.sorgu('ROLLBACK');
  await b1.sorgu('BEGIN'); await b1.sorgu('INSERT INTO dt.eslesme (dt_sira, eslesme_no, sayima_girer) VALUES (99999, 999999, \'EVET\')');
  assert.deepStrictEqual((await satirlar(b1, "SELECT ad FROM dt.denetim() WHERE sonuc = 'FARK' ORDER BY 1")).map(function (z) { return z[0]; }), ['Eşleşme', 'Eşleşme: sayıma giren']);
  await b1.sorgu('ROLLBACK');
  // yabancı anahtar: kartı silinen bağışçının kaydı kalamaz (kısıt işlem sonunda denetlenir)
  await b1.sorgu('BEGIN'); await b1.sorgu('DELETE FROM dt.surec_olaylari'); await b1.sorgu('DELETE FROM dt.veri_uyarilari'); await b1.sorgu("DELETE FROM dt.bagisci WHERE bagisci_no = " + PG.d(Md.es[0].d.no));
  await reddet(b1.sorgu('COMMIT'), function (e) { return e.kod === '23503' && /eslesme|urun_tasima|gider/.test(e.tablo); }, 'yabancı anahtar');
  assert.strictEqual(await sayi(b1, 'SELECT count(*) FROM dt.bagisci'), Md.don.length); assert.ok((await satirlar(b1, 'SELECT sonuc FROM dt.denetim()')).every(function (z) { return z[0] === 'TAMAM'; }));
});

test('veritabanından geri okuma: uygulamanın dosya okuyucusu veritabanını dosya gibi okur; her hücre aynı, aynı denetimden geçer', async function () {
  var wb = await PG.kitap(b1);
  assert.ok(VK.tani(wb.sheetNames)); assert.deepStrictEqual([wb.pg.kurulum.kaynak_dosya, wb.pg.sema], ['UYDURMA.xlsx', 'dt']);
  assert.deepStrictEqual(wb.sheetNames.slice().sort(), ['ANA SAYFA', 'KONTROL', 'TARİH'].concat(M.tablolar.map(function (T) { return T.sayfa; })).sort(), 'dosyadaki 27 sayfanın adı');
  var V2 = await VK.oku(wb, { dosya: 'veritabanı', zaman: 1 }), R2 = VK.denetle(V2), f = fark(TR.V, V2);
  assert.deepStrictEqual([f.fark, f.hucre > 60000], [0, true], f.hucre + ' dolu hücre');
  assert.deepStrictEqual(V2.kunye, TR.V.kunye); assert.deepStrictEqual(V2.sayfalar, TR.V.sayfalar);
  assert.strictEqual(V2.bagisci.H.filter(function (h) { return VK.gizliMi(h); }).length, 0, 'kimlik numarası sütunu veritabanından gelmez');
  // aynı denetim listesi: aynı kontroller, aynı sayılar, aynı sonuç
  assert.deepStrictEqual([R2.ok, R2.tamam, R2.sorun, R2.atlanan], [true, TR.R.tamam, 0, TR.R.atlanan]);
  assert.deepStrictEqual(R2.L.map(function (z) { return [z.g, z.ad, z.ok, z.k, z.u]; }), TR.R.L.map(function (z) { return [z.g, z.ad, z.ok, z.k, z.u]; }));
  assert.deepStrictEqual(VK.kuralDenetle(V2), VK.kuralDenetle(TR.V));
  // rol: yalnız istenen tablolar okunur
  var V3 = await VK.oku(await PG.kitap(b1), { dosya: 'veritabanı', al: { mali: 1 } });
  assert.deepStrictEqual([V3.es, V3.mih, V3.bagisci, V3.mali.n], [null, null, null, Md.gd.length]);
  // veritabanından okunan kaynaktan kurulan model, dosyadan kurulanla aynı içerik özetini verir (olay sayfası dosyadan)
  var K2 = PG.kaynakOzet(VK.ozet(V2, R2)); ['es', 'mih', 'mali', 'bagisci', 'hasta'].forEach(function (a) { K2[a] = V2[a]; }); K2.olay = TR.K.olay;
  var M2 = PG.model(K2, { uygulama: '1.0.110' }); M2.tablolar.forEach(function (T) { PG.veri(M2, T, function () { }); });
  assert.deepStrictEqual(M2.tablolar.map(function (T) { return [T.ad, T.md5]; }), M.tablolar.map(function (T) { return [T.ad, T.md5]; }));
});

test('kurulum paketi (psql): aynı veritabanını kurar; var olan kurulumun üstüne yazmaz; yeniden kurulumda eski şema saklanır, iz ve bölge kullanıcıları taşınır', async function () {
  var vt = await vtAc(), F = PG.paket(M, {}), dizin = fs.mkdtempSync(path.join(os.tmpdir(), 'dtpaket-')), b = await bag(vt);
  assert.deepStrictEqual(F.slice(0, 3).map(function (f) { return f.name; }), ['kurulum.sql', 'OKU.md', 'sql/01_sema.sql']);
  assert.deepStrictEqual(F.map(function (f) { return f.name; }).filter(function (a) { return /02_veri/.test(a); }).length, 24);
  assert.deepStrictEqual(F.slice(-8).map(function (f) { return f.name; }), ['sql/03_kisit.sql', 'sql/04_islev.sql', 'sql/05_iz.sql', 'sql/06_yetki.sql', 'sql/07_kimlik.sql', 'sql/08_denetim.sql', 'yukselt.sql', 'bolge_kullanicilari.sql']);
  assert.strictEqual(F.length, 35); assert.ok(!/yukselt|bolge_kullanicilari/.test(F[0].data) && /\\ir sql\/07_kimlik\.sql\n\\ir sql\/08_denetim\.sql\nCOMMIT;/.test(F[0].data), 'kurulum, yardımcı dosyaları çağırmaz; numaralar denetimden önce yüklenir');
  // T.C. Kimlik No: yalnız kendi dosyasında (sql/07_kimlik.sql); öbür dosyaların hiçbirinde yok. Numarasız paket: aynı dosyalar, o dosyada numara yok
  var kimlikD = F.filter(function (f) { return f.name === 'sql/07_kimlik.sql'; })[0].data, oburleri = F.filter(function (f) { return f.name !== 'sql/07_kimlik.sql'; }).map(function (f) { return f.data; }).join('\n');
  O.b.tc.forEach(function (t) { assert.ok(oburleri.indexOf(String(t)) < 0, 'numara öbür dosyalarda yok'); assert.ok(kimlikD.indexOf('\t' + t + '\n') > 0, 'numara kimlik dosyasında'); });
  assert.ok(O.b.tc.length > 100 && O.b.tc.length === M.kimlik.length && !/k[iİ]ml[iİ]k no/i.test(F.filter(function (f) { return /01_sema/.test(f.name); })[0].data) && /^COPY dt\.bagisci_kimlik \(bagisci_no, tc_kimlik_no\) FROM STDIN;$/m.test(kimlikD));
  var Fn = PG.paket(M, { kimlik: false }), hepsiN = Fn.map(function (f) { return f.data; }).join('\n');
  O.b.tc.forEach(function (t) { assert.ok(hepsiN.indexOf(String(t)) < 0, 'numarasız pakette numara yok'); });
  assert.ok(Fn.length === 35 && /paket numarasız oluşturuldu/.test(Fn.filter(function (f) { return f.name === 'sql/07_kimlik.sql'; })[0].data) && /Bu paket numara yüklemez \(numarasız oluşturuldu\)/.test(Fn[1].data) && !/T\.C\. KİMLİK NO/.test(Fn.filter(function (f) { return /08_denetim/.test(f.name); })[0].data));
  F = PG.paket(M, {});   // numaralı paket (seçenek modelde kalmasın)
  var oku = F[1].data; assert.ok(/psql -h SUNUCU -U KULLANICI -d donortakip -f kurulum.sql/.test(oku) && /`dt.eslesme` \| EŞLEŞME \| 540 \| 47 \| eslesme_no/.test(oku) && /dt_koordinasyon/.test(oku) && /-v yenile=1/.test(oku));
  assert.ok(/## Yükseltme/.test(oku) && /psql -h SUNUCU -U KURAN_KULLANICI -d donortakip -f yukselt\.sql/.test(oku) && /## Bölge kullanıcıları/.test(oku) && /bölge dosyasında bulunan kayıtların aynısını/.test(oku) && /## Bölge bildirimi/.test(oku) && /b_eslesme\(ARRAY\['OAN'\]\)/.test(oku), 'OKU.md: yükseltme, bölge kullanıcıları, bildirim');
  assert.ok(/## T\.C\. Kimlik No/.test(oku) && new RegExp('Bu paket ' + M.kimlik.length + ' bağışçının numarasını yükler').test(oku) && /`dt_okur` \(rapor\), `dt_mali`, `dt_genel`/.test(oku) && /DELETE FROM dt\.bagisci_kimlik;/.test(oku) && /model sürümü 3/.test(oku), 'OKU.md: T.C. Kimlik No');
  fs.mkdirSync(path.join(dizin, 'sql')); F.forEach(function (f) { fs.writeFileSync(path.join(dizin, f.name), f.data, 'utf8'); });
  var r = S.psql(['-f', path.join(dizin, 'kurulum.sql')], vt);
  assert.strictEqual(r.kod, 0, r.hata.slice(0, 600)); assert.ok(/Kurulum tamamlandı/.test(r.cikti) && /TAMAM/.test(r.cikti) && !/FARK/.test(r.cikti));
  // doğrudan kurulumla aynı sonuç: aynı içerik özetleri, aynı denetim satırları
  assert.deepStrictEqual(await satirlar(b, 'SELECT tablo, satir, icerik_md5 FROM dt.kurulum_tablo ORDER BY sira'), await satirlar(b1, 'SELECT tablo, satir, icerik_md5 FROM dt.kurulum_tablo ORDER BY sira'));
  assert.deepStrictEqual(await satirlar(b, 'SELECT grup, ad, beklenen, bulunan, sonuc FROM dt.kurulum_denetim ORDER BY sira'), kurulum1.denetim.map(function (z) { return [z.grup, z.ad, z.beklenen, z.bulunan, z.sonuc]; }));
  assert.deepStrictEqual(await satirlar(b, 'SELECT k.bagisci_no, k.tc_kimlik_no FROM dt.bagisci_kimlik k JOIN dt.bagisci c ON c.bagisci_no = k.bagisci_no ORDER BY c.dt_sira'), M.kimlik, 'psql ile kurulumda numaralar kısıtlı tabloda');
  // var olan kurulumun üstüne: durur, veri yerinde
  var zaman = (await satirlar(b, 'SELECT zaman FROM dt.kurulum'))[0][0];
  var r2_ = S.psql(['-f', path.join(dizin, 'kurulum.sql')], vt);
  assert.ok(r2_.kod !== 0 && /dt şeması bu veritabanında zaten var/.test(r2_.hata) && /yenile=1/.test(r2_.hata), r2_.hata.slice(0, 300));
  assert.strictEqual((await satirlar(b, 'SELECT zaman FROM dt.kurulum'))[0][0], zaman);
  var e = await reddet(PG.kur(M, b, {}), function (x) { return x.kod === 'DT001' && /zaten var/.test(x.message); }, 'var olan şema'); assert.ok(/saklanır/.test(e.ipucu));
  // yeniden kurulum: eski şema saklanır; iz kaydı ve bölge kullanıcıları yenisine taşınır
  await b.sorgu("INSERT INTO dt.yetki_bolge VALUES ('ayse', 'OAN'), ('mehmet', 'EGE'); UPDATE dt.eslesme SET notlar = 'UYDURMA not' WHERE dt_sira = 5");
  assert.strictEqual(await sayi(b, 'SELECT count(*) FROM dt.iz'), 1);
  // iki bölge bildirimi (biri alınmış): yeniden kurulumda numarası, zamanı, göndereni ve durumu ile taşınır
  var bm = function (n) { return JSON.stringify({ tur: 'donortakip-bolge-bildirimi', not: 'UYDURMA bildirim ' + n + ' ğüş' }); };
  var g1 = await PG.bildirimGonder(b, { bolge: 'OAN', metin: bm(1), olusturma: '2026-12-20T08:00:00.000Z', ozet: { eslesme: 3, donor: 2, harcama: 1, personel: 4 } }), g2 = await PG.bildirimGonder(b, { bolge: 'EGE', metin: bm(2), olusturma: '2026-12-21T08:00:00.000Z', ozet: {} });
  await PG.bildirimIsaret(b, g1.no, 'alindi'); var onceBil = await satirlar(b, 'SELECT bildirim_no, bolge_kodu, zaman, gonderen, olusturma, eslesme, boyut, icerik_md5, icerik, alindi, alan FROM dt.bolge_bildirim ORDER BY 1');
  assert.deepStrictEqual([g1.no, g2.no, onceBil.length, onceBil[0][10], onceBil[1][9]], [1, 2, 2, S.kullanici, null]);
  var r3 = S.psql(['-v', 'yenile=1', '-f', path.join(dizin, 'kurulum.sql')], vt); assert.strictEqual(r3.kod, 0, r3.hata.slice(0, 600));
  var eski = (await satirlar(b, "SELECT nspname FROM pg_namespace WHERE nspname LIKE 'dt\\_eski\\_%'")).map(function (z) { return z[0]; }); assert.strictEqual(eski.length, 1);
  assert.strictEqual((await satirlar(b, 'SELECT onceki_sema FROM dt.kurulum'))[0][0], eski[0]);
  assert.deepStrictEqual(await satirlar(b, 'SELECT bildirim_no, bolge_kodu, zaman, gonderen, olusturma, eslesme, boyut, icerik_md5, icerik, alindi, alan FROM dt.bolge_bildirim ORDER BY 1'), onceBil, 'bildirimler olduğu gibi taşındı');
  assert.strictEqual((await PG.bildirimGonder(b, { bolge: 'OAN', metin: bm(3), olusturma: '2026-12-22T08:00:00.000Z', ozet: {} })).no, 3, 'numara kaldığı yerden sürer');
  var gcm = await satirlar(b, 'SELECT olay, model_surumu, aciklama FROM dt.kurulum_gecmis ORDER BY zaman, gecmis_no'); assert.deepStrictEqual(gcm.map(function (z) { return z[0] + ' ' + z[1]; }), ['KURULUM 3', 'T.C. KİMLİK NO 3', 'YENİDEN KURULUM 3', 'T.C. KİMLİK NO 3']); assert.ok(gcm[2][2].indexOf('önceki şema ' + eski[0]) >= 0);
  assert.deepStrictEqual([gcm[1][2], gcm[3][2], await sayi(b, 'SELECT count(*) FROM dt.bagisci_kimlik'), await sayi(b, 'SELECT count(*) FROM ' + eski[0] + '.bagisci_kimlik')], [M.kimlik.length + ' numara eklendi', M.kimlik.length + ' numara eklendi', M.kimlik.length, M.kimlik.length], 'yeniden kurulumda numaralar kaynaktan; eski şemadaki tablo yerinde');
  assert.deepStrictEqual(await satirlar(b, 'SELECT kullanici, bolge_kodu FROM dt.yetki_bolge ORDER BY 1'), [['ayse', 'OAN'], ['mehmet', 'EGE']]);
  var ilkNot = KT.al(TR.V.es, TR.V.es.sat.indexOf(5), TR.V.es.H.indexOf('NOTLAR'));
  assert.deepStrictEqual((await satirlar(b, "SELECT tablo, islem, eski ->> 'notlar', yeni ->> 'notlar' FROM dt.iz")), [['eslesme', 'DEĞİŞTİR', ilkNot, 'UYDURMA not']]);
  assert.strictEqual((await satirlar(b, 'SELECT notlar FROM dt.eslesme WHERE dt_sira = 5'))[0][0], ilkNot, 'yeni kurulum kaynaktaki değeri taşır');
  assert.strictEqual((await satirlar(b, 'SELECT notlar FROM ' + eski[0] + '.eslesme WHERE dt_sira = 5'))[0][0], 'UYDURMA not', 'eski şemadaki veri yerinde');
  // saklanan şemada yazma izi kapalı: orada yapılan değişiklik yeni iz kaydına düşmez
  await b.sorgu('UPDATE ' + eski[0] + ".eslesme SET notlar = 'x' WHERE dt_sira = 6"); assert.strictEqual(await sayi(b, 'SELECT count(*) FROM dt.iz'), 1);
  var D = await PG.kur(M, b, { yenile: true }); assert.ok(D.eski === 2 && /^dt_eski_/.test(D.kurulum.onceki_sema) && D.iz.n === 1, 'programdan yeniden kurulum');
  // art arda (aynı saniyede) yeniden kurulumlar: saklanan şemaların adı çakışmaz
  var D2 = await PG.kur(M, b, { yenile: true }), D3 = await PG.kur(M, b, { yenile: true });
  assert.deepStrictEqual([D2.eski, D3.eski, D3.iz.n, new Set((await satirlar(b, "SELECT nspname FROM pg_namespace WHERE nspname LIKE 'dt\\_eski\\_%'")).map(function (z) { return z[0]; })).size], [3, 4, 1, 4]);
  fs.rmSync(dizin, { recursive: true, force: true });
});

test('bozuk yükleme kaydedilmez: değişen hücre, eksik satır, kopuk bağ, yinelenen anahtar, UTF8 olmayan veritabanı; işlem geri alınır', async function () {
  var vt = await vtAc(), b = await bag(vt), yok = async function () { assert.strictEqual((await satirlar(b, "SELECT to_regclass('dt.kurulum'), (SELECT count(*) FROM pg_namespace WHERE nspname LIKE 'dt%')"))[0].join(), ',0', 'hiçbir şey kaydedilmedi'); assert.strictEqual(b.durum, 'I'); };
  // yolda değişen tek hücre: içerik özeti tutmaz
  var bozuk = { sorgu: function (q) { return b.sorgu(q); }, kopyaYaz: function (q, P) { var t = P.join(''); if (/dt\.hasta /.test(q)) { var n = t.indexOf('Yurt'); assert.ok(n > 0); t = t.slice(0, n) + 'yurt' + t.slice(n + 4); } return b.kopyaYaz(q, [t]); } };
  var e = await reddet(PG.kur(M, bozuk, {}), function (x) { return x.kod === 'DT002' && /Yükleme doğrulanamadı: 1 kontrol tutmuyor/.test(x.message) && /HASTA: içerik özeti/.test(x.message); }, 'değişen hücre');
  assert.ok(/geri alındı/.test(e.ipucu)); await yok();
  // eksik satır
  var eksik = { sorgu: function (q) { return b.sorgu(q); }, kopyaYaz: function (q, P) { var t = P.join(''); if (/dt\.gider /.test(q)) t = t.slice(0, t.lastIndexOf('\n', t.length - 2) + 1); return b.kopyaYaz(q, [t]); } };
  await reddet(PG.kur(M, eksik, {}), function (x) { return x.message === 'GİDER: ' + Md.gd.length + ' satır gönderildi, veritabanı ' + (Md.gd.length - 1) + ' satır aldı'; }, 'eksik satır'); await yok();
  // kopuk bağ: kaynakta bir süreç olmayan eşleşmeye bağlı (uygulama bu dosyayı zaten yüklemez; model ilişkiyi kurmaz, veritabanı denetimi durdurur)
  var Kb = (await kaynakOku(VKOrnek(DT, X, { bugun: BUGUN, boz: 'bag' }).turkiye())), Mb = PG.model(Kb.K, {});
  assert.strictEqual(Kb.R.ok, false);
  var rb = Mb.iliskiler.filter(function (R) { return R.cokSayfa === 'ÜRÜN TAŞIMA' && R.tekSayfa === 'EŞLEŞME'; })[0]; assert.deepStrictEqual([rb.kur, rb.yok], [false, 1]); assert.ok(Mb.notlar.some(function (n) { return /İlişki kurulmadı: ÜRÜN TAŞIMA › EŞLEŞME NO → EŞLEŞME › EŞLEŞME NO \(1 kaydın karşılığı yok\)/.test(n); }));
  await reddet(PG.kur(Mb, b, {}), function (x) { return x.kod === 'DT002' && /ÜRÜN TAŞIMA › EŞLEŞME NO → EŞLEŞME › EŞLEŞME NO/.test(x.message); }, 'kopuk bağ'); await yok();
  // yinelenen anahtar: model kurulamaz
  var Ka = (await kaynakOku(VKOrnek(DT, X, { bugun: BUGUN, boz: 'anahtar' }).turkiye())), Ma = PG.model(Ka.K, {});
  assert.deepStrictEqual(Ma.hatalar, ['GİDER › GİDER NO: 1 anahtar yineleniyor']); assert.strictEqual(PG.tablo(Ma, 'GİDER').pk, null);
  await reddet(PG.kur(Ma, b, {}), function (x) { return /Model kurulamaz: GİDER › GİDER NO/.test(x.message); }, 'yinelenen anahtar'); assert.throws(function () { PG.paket(Ma); }, /Model kurulamaz/); await yok();
  // UTF8 olmayan veritabanı
  var vtL = await vtAc("ENCODING 'LATIN5' LC_COLLATE 'C' LC_CTYPE 'C'"), bL = await bag(vtL);
  await reddet(PG.kur(M, bL, {}), function (x) { return x.kod === 'DT003' && /kodlaması LATIN5 \(UTF8 olmalı\)/.test(x.message); }, 'kodlama');
  // sağlam kaynak aynı veritabanına sonradan kurulur
  var D = await PG.kur(M, b, {}); assert.ok(D.denetim.every(function (z) { return z.sonuc === 'TAMAM'; }));
});

test('roller ve satır güvenliği: birimler kendi tablosuna yazar, kimse silemez; bölge kullanıcısı veritabanında bölge dosyasındaki kayıtların aynısını görür (18 bölge)', async function () {
  var b = b1, K = TR.K, kod = 'OAN', kod2 = 'EGE';
  await b.sorgu(['okur', 'koordinasyon', 'eslesme', 'mihmandarlik', 'mali', 'genel'].map(function (r) { return "CREATE ROLE t_" + r + " LOGIN PASSWORD 'Parola-1' IN ROLE dt_" + r; }).join('; ') +
    "; CREATE ROLE t_bolge1 LOGIN PASSWORD 'Parola-1' IN ROLE dt_bolge; CREATE ROLE t_bolge2 LOGIN PASSWORD 'Parola-1' IN ROLE dt_bolge; CREATE ROLE t_bolge0 LOGIN PASSWORD 'Parola-1' IN ROLE dt_bolge; CREATE ROLE t_yabanci LOGIN PASSWORD 'Parola-1'" +
    "; INSERT INTO dt.yetki_bolge VALUES ('t_bolge1', '" + kod + "'), ('t_bolge2', '" + kod + "'), ('t_bolge2', '" + kod2 + "')");
  var gir = function (k) { return bag(vt1, 't_' + k, 'Parola-1'); }, yetkisiz = function (p, ad) { return reddet(p, function (e) { return e.kod === '42501'; }, ad); };
  // beklenen: uydurma kaynağın bölge dosyalarındaki kayıtlar (tests/vk-ornek.js: gerçek kaynağın bölge dosyası kuralları). Bölge, veritabanında
  // bölge dosyasındaki kayıtların aynısını görür: ne eksik ne fazla.
  var TABLO = [['eslesme', 'eslesme_no', 'es'], ['urun_tasima', 'surec_no', 'mih'], ['gider', 'gider_no', 'mali'], ['bagisci', 'bagisci_no', 'bagisci'], ['hasta', 'hasta_kodu', 'hasta'], ['kurye', 'kurye', 'kurye']];
  var UYARI_SQL = "SELECT tablo || '|' || kayit_no || '|' || uyari_turu FROM dt.veri_uyarilari";
  var OLAY_SQL = "SELECT concat_ws('|', coalesce(bagisci_no, ''), olay_kodu::text, coalesce((olay_tarihi - DATE '1899-12-30')::text, ''), coalesce(sonuc, ''), coalesce(bolge_kodu, ''), coalesce(eslesme_no::text, ''), coalesce(surec_no::text, ''), coalesce(gider_no, ''), coalesce(to_char(tutar_tl, 'FM9999999990.00'), '')) FROM dt.surec_olaylari";
  var liste = async function (c, sql) { return (await satirlar(c, sql)).map(function (z) { return z[0]; }).sort(); };
  var bolgeKodlari = sutun(K, 'BÖLGE', 'BÖLGE KODU'), ozetKod = sutun(K, 'BÖLGE ÖZET', 'BÖLGE KODU');
  var ozetBeklenen = function (L) { return ozetKod.filter(function (v) { return L.indexOf(v) >= 0 || bolgeKodlari.indexOf(v) < 0; }).length; };
  var birlesim = function (L, alan) { var s = {}; L.forEach(function (i) { O.bilgi(i).anahtar[alan].forEach(function (k) { s[k] = 1; }); }); return Object.keys(s).sort(); };
  var gorulen = async function (c) { var o = {}; for (var a of ['eslesme', 'urun_tasima', 'gider', 'bagisci', 'hasta', 'surec_olaylari', 'veri_uyarilari', 'bolge_ozet', 'kurye']) o[a] = await sayi(c, 'SELECT count(*) FROM dt.' + a); return o; };
  var beklenenSay = function (L) {
    var A = O.bilgi(L[0]).anahtar, o = {}; TABLO.forEach(function (t) { o[t[0]] = birlesim(L, t[2]).length; });
    o.surec_olaylari = L.length === 1 ? A.olay.length : null; o.veri_uyarilari = L.length === 1 ? A.uyari.length : null; o.bolge_ozet = ozetBeklenen(L.map(function (i) { return O.b.kod[i]; }));
    return o;
  };
  var i1 = O.b.kod.indexOf(kod), i2 = O.b.kod.indexOf(kod2);
  var c1 = await gir('bolge1'), c2 = await gir('bolge2'), c0 = await gir('bolge0'), B1 = beklenenSay([i1]), G1 = await gorulen(c1), G2 = await gorulen(c2), B2 = beklenenSay([i1, i2]);
  assert.deepStrictEqual(G1, B1, 'tek bölgeli kullanıcı');
  ['eslesme', 'urun_tasima', 'gider', 'bagisci', 'hasta', 'kurye', 'bolge_ozet'].forEach(function (a) { assert.strictEqual(G2[a], B2[a], 'iki bölgeli kullanıcı: ' + a); });
  assert.ok(B1.eslesme > 5 && B1.urun_tasima > 0 && B1.gider > 0 && B1.bagisci >= B1.eslesme / 2 && B2.eslesme > B1.eslesme && B1.eslesme < Md.es.length / 4, JSON.stringify(B1));
  // 18 bölgenin her biri: her tabloda görülen anahtarlar bölge dosyasındakilerle aynı; olaylar ve uyarılar da (çoklu küme olarak)
  var satirTop = 0, etiket = {}, tcNo = {}; M.kimlik.forEach(function (z) { tcNo[z[0]] = z[1]; });
  for (var bi = 0; bi < 18; bi++) {
    await b.sorgu("DELETE FROM dt.yetki_bolge WHERE kullanici = 't_bolge0'; INSERT INTO dt.yetki_bolge VALUES ('t_bolge0', " + PG.d(O.b.kod[bi]) + ')');
    var A = O.bilgi(bi).anahtar, ad = O.b.ad[bi];
    for (var t of TABLO) { var vtL = await liste(c0, 'SELECT ' + t[1] + '::text FROM dt.' + t[0]); assert.deepStrictEqual(vtL, A[t[2]].slice().sort(), ad + ' › ' + t[0]); satirTop += vtL.length; }
    assert.deepStrictEqual(await liste(c0, UYARI_SQL), A.uyari.slice().sort(), ad + ' › veri uyarıları');
    var ol = await liste(c0, OLAY_SQL); assert.deepStrictEqual(ol, A.olay.slice().sort(), ad + ' › süreç olayları'); satirTop += ol.length;
    assert.strictEqual(await sayi(c0, 'SELECT count(*) FROM dt.bolge_ozet'), ozetBeklenen([O.b.kod[bi]]), ad + ' › bölge özeti (bölgenin satırları ve Türkiye toplamı)');
    // T.C. Kimlik No: kartını gördüğü bağışçıların numarası; başkasınınki değil
    assert.deepStrictEqual(await liste(c0, "SELECT bagisci_no || '|' || tc_kimlik_no FROM dt.bagisci_kimlik"), A.bagisci.filter(function (no) { return tcNo[no]; }).map(function (no) { return no + '|' + tcNo[no]; }).sort(), ad + ' › T.C. Kimlik No');
    ['es', 'mih', 'mali'].forEach(function (x) { Object.keys(A.iliski[x]).forEach(function (e) { etiket[x + ' › ' + e] = (etiket[x + ' › ' + e] || 0) + A.iliski[x][e]; }); });
  }
  // bölge dosyasındaki her ilişki türü uydurma kaynakta var: kuralların hepsi sınanmış olur
  assert.deepStrictEqual(Object.keys(etiket).sort(), ['es › BAĞIŞÇININ GÜNCEL BÖLGESİ', 'es › BAĞLI SÜREÇ', 'es › DEVREDEN', 'es › SORUMLU', 'mali › BAĞLI SÜREÇ (başka bölgenin gideri)', 'mali › BÖLGENİN GİDERİ',
    'mih › BAĞIŞÇININ BÖLGESİ', 'mih › BAĞLI EŞLEŞME', 'mih › GİDERİNİ BÖLGENİN ÖDEDİĞİ SÜREÇ', 'mih › KURYE', 'mih › TAKİP EDEN'], JSON.stringify(etiket));
  assert.ok(satirTop > 5000 && etiket['es › SORUMLU'] === Md.es.length && etiket['mih › TAKİP EDEN'] === Md.mih.length, satirTop + ' satır karşılaştırıldı');
  // dosyanın kendisi: iki bölgenin .xlsx dosyasındaki EŞLEŞME NO’lar beklenen listeyle (ve böylece veritabanıyla) aynı
  for (var bj of [i1, 3]) { var wbB = await X.openWorkbook(O.bolge(bj)), Tb = await PG.sayfaOku(wbB, 'EŞLEŞME'), cn = Tb.H.indexOf('EŞLEŞME NO'), dosyaNo = []; for (var q = 0; q < Tb.n; q++) dosyaNo.push(String(Tb.d[cn][Tb.k[cn][q]])); assert.deepStrictEqual(dosyaNo.sort(), O.bilgi(bj).anahtar.es.slice().sort(), 'bölge dosyası ' + bj); }
  await b.sorgu("DELETE FROM dt.yetki_bolge WHERE kullanici = 't_bolge0'");
  assert.deepStrictEqual(await gorulen(c0), { eslesme: 0, urun_tasima: 0, gider: 0, bagisci: 0, hasta: 0, surec_olaylari: 0, veri_uyarilari: 0, bolge_ozet: ozetBeklenen([]), kurye: 0 }, 'bölgesi tanımlanmamış kullanıcı kayıt görmez (yalnız Türkiye toplamı)');
  assert.deepStrictEqual([await sayi(c0, 'SELECT count(*) FROM dt.bolge'), await sayi(c1, 'SELECT count(*) FROM dt.tarih WHERE yil = 2026')], [21, 365], 'tanım tabloları ve takvim açık');
  assert.strictEqual(await sayi(c1, "SELECT count(*) FROM dt.eslesme WHERE sorumlu_bolge_kodu = '" + kod + "'"), O.bilgi(i1).anahtar.iliski.es.SORUMLU, 'sorumlu olduğu kayıtlar');
  // bölge görünümü işlevleri: b_… yalnız bütün tabloları okuyanlara; bolgem_… yalnız bölge kullanıcısına ve yalnız kendi bölgesi için
  var coB = await gir('okur');
  assert.deepStrictEqual([await sayi(coB, "SELECT count(*) FROM dt.b_eslesme(ARRAY['" + kod + "'])"), await sayi(coB, "SELECT count(*) FROM dt.b_surec(ARRAY['" + kod + "'])"), await sayi(coB, "SELECT count(*) FROM dt.b_gider(ARRAY['" + kod + "'])"), await sayi(coB, "SELECT count(*) FROM dt.b_bagisci(ARRAY['" + kod + "'])"),
    await sayi(coB, "SELECT count(*) FROM dt.b_hasta(ARRAY['" + kod + "'])"), await sayi(coB, "SELECT count(*) FROM dt.b_eslesme(ARRAY['" + kod + "', '" + kod2 + "'])")], [B1.eslesme, B1.urun_tasima, B1.gider, B1.bagisci, B1.hasta, B2.eslesme], 'Koordinasyon bir bölgenin ne göreceğini sorabilir');
  await yetkisiz(c1.sorgu("SELECT count(*) FROM dt.b_eslesme(ARRAY['" + kod2 + "'])"), 'bölge başka bölgenin anahtarlarını soramaz'); await yetkisiz(c1.sorgu("SELECT count(*) FROM dt.b_bagisci(ARRAY['" + kod2 + "'])"), 'bölge başka bölgenin bağışçılarını soramaz');
  assert.strictEqual(await sayi(c1, 'SELECT count(*) FROM dt.bolgem_eslesme()'), B1.eslesme, 'bölge kendi anahtarlarını sorar');
  await yetkisiz(coB.sorgu('SELECT count(*) FROM dt.bolgem_eslesme()'), 'oturum işlevi bölge kullanıcısı içindir');
  await yetkisiz(c1.sorgu("UPDATE dt.eslesme SET notlar = 'x'"), 'bölge yazamaz'); await yetkisiz(c1.sorgu('SELECT count(*) FROM dt.degisiklik_kaydi'), 'bölge değişiklik kaydını okuyamaz'); await yetkisiz(c1.sorgu('SELECT * FROM dt.yetki_bolge'), 'bölge yetki tablosunu okuyamaz');
  await yetkisiz(c1.sorgu('SELECT count(*) FROM dt.iz'), 'bölge iz kaydını okuyamaz'); await yetkisiz(c1.sorgu('SELECT count(*) FROM dt.gelir'), 'bölge gelir tablosunu okuyamaz'); await yetkisiz(c1.sorgu('SELECT count(*) FROM dt.aylik_gosterge'), 'bölge aylık göstergeyi okuyamaz');
  await yetkisiz(c1.sorgu("INSERT INTO dt.yetki_bolge VALUES ('t_bolge1', '" + kod2 + "')"), 'bölge kendine bölge ekleyemez'); await yetkisiz(c1.sorgu("UPDATE dt.kurye SET bolge_kodu = '" + kod + "'"), 'bölge kurye tablosuna yazamaz');
  // rolü olmayan kullanıcı şemaya giremez
  var cy = await gir('yabanci'); await yetkisiz(cy.sorgu('SELECT count(*) FROM dt.bolge'), 'rolsüz'); await yetkisiz(cy.sorgu('SELECT * FROM dt.denetim()'), 'rolsüz işlev');
  // Genel Müdürlük: yalnız özet ve tanım tabloları
  var cg = await gir('genel');
  assert.deepStrictEqual([await sayi(cg, 'SELECT count(*) FROM dt.bolge_ozet'), await sayi(cg, 'SELECT count(*) FROM dt.aylik_gosterge'), await sayi(cg, 'SELECT count(*) FROM dt.butce')], [K.ek['BÖLGE ÖZET'].R.length, K.ek['AYLIK GÖSTERGE'].R.length, K.ek['BÜTÇE'].R.length]);
  for (var a of ['eslesme', 'bagisci', 'hasta', 'gider', 'urun_tasima', 'surec_olaylari', 'kurye', 'veri_uyarilari', 'iz']) await yetkisiz(cg.sorgu('SELECT count(*) FROM dt.' + a), 'genel: ' + a);
  // okur: her şeyi okur, yazamaz
  var co = await gir('okur'); assert.deepStrictEqual(await gorulen(co), { eslesme: Md.es.length, urun_tasima: Md.mih.length, gider: Md.gd.length, bagisci: Md.don.length, hasta: Md.has.length, surec_olaylari: K.olay.n, veri_uyarilari: K.ek['VERİ UYARILARI'].R.length, bolge_ozet: K.ek['BÖLGE ÖZET'].R.length, kurye: K.ek['KURYE'].R.length });
  assert.ok((await satirlar(co, 'SELECT sonuc FROM dt.denetim()')).every(function (z) { return z[0] === 'TAMAM'; }), 'okur denetimi çalıştırır');
  await yetkisiz(co.sorgu("UPDATE dt.gider SET ek_not = 'x' WHERE dt_sira = 2"), 'okur yazamaz');
  // birimler: kendi tablosuna yazar (işlem geri alınır), başkasına yazamaz, kimse silemez
  var dene = async function (k, yazar, yazamaz) {
    var c = await gir(k);
    for (var t of yazar) { await c.sorgu('BEGIN'); assert.strictEqual((await c.tek('UPDATE dt.' + t[0] + ' SET ' + t[1] + " = 'UYDURMA' WHERE dt_sira = 2")).n, 1, k + ' → ' + t[0]); await c.sorgu('ROLLBACK'); }
    for (var y of yazamaz) await yetkisiz(c.sorgu('UPDATE dt.' + y[0] + ' SET ' + y[1] + " = 'x' WHERE dt_sira = 2"), k + ' ↛ ' + y[0]);
    for (var s of ['eslesme', 'urun_tasima', 'gider', 'bagisci', 'hasta', 'bolge', 'dosya_bilgisi']) await yetkisiz(c.sorgu('DELETE FROM dt.' + s + ' WHERE dt_sira = 2'), k + ' silemez: ' + s);
    await yetkisiz(c.sorgu("INSERT INTO dt.iz (tablo, islem) VALUES ('x', 'EKLE')"), k + ' iz kaydına yazamaz'); await yetkisiz(c.sorgu('TRUNCATE dt.eslesme'), k + ' boşaltamaz');
    return c;
  };
  var E = ['eslesme', 'notlar'], Mh = ['urun_tasima', 'notlar'], G = ['gider', 'ek_not'], Bg = ['bagisci', 'meslek'], Bo = ['bolge', 'bolge'];
  await dene('koordinasyon', [E, Mh, G, Bg], [Bo]); await dene('eslesme', [E, Bg], [Mh, G, Bo]); await dene('mihmandarlik', [Mh, Bg], [E, G, Bo]); var cm = await dene('mali', [G], [E, Mh, Bg, Bo]);
  await yetkisiz(cm.sorgu('SELECT * FROM dt.yetki_bolge'), 'birim yetki tablosunu okuyamaz'); assert.strictEqual(await sayi(cm, 'SELECT count(*) FROM dt.iz'), 0);
  // yetki_kur yeniden çalıştırılabilir
  var yk = (await satirlar(b, 'SELECT dt.yetki_kur()'))[0][0]; assert.ok(/^TAMAM: 7 rol, 12 tabloda satır güvenliği, bölge görünümü bölge dosyasıyla aynı$/.test(yk), yk); assert.deepStrictEqual(await gorulen(c1), B1);
  // T.C. Kimlik No (izinler yeniden kurulduktan sonra da): rapor, Mali İşler ve Genel okuyamaz; bölgesi tanımsız bölge kullanıcısı hiçbirini görmez; birimler silemez
  await yetkisiz(co.sorgu('SELECT count(*) FROM dt.bagisci_kimlik'), 'okur numarayı okuyamaz'); await yetkisiz(cm.sorgu('SELECT count(*) FROM dt.bagisci_kimlik'), 'Mali İşler numarayı okuyamaz'); await yetkisiz(cg.sorgu('SELECT count(*) FROM dt.bagisci_kimlik'), 'Genel numarayı okuyamaz');
  await yetkisiz(cy.sorgu('SELECT count(*) FROM dt.bagisci_kimlik'), 'rolsüz numarayı okuyamaz'); assert.strictEqual(await sayi(c0, 'SELECT count(*) FROM dt.bagisci_kimlik'), 0, 'bölgesi tanımsız');
  await yetkisiz(c1.sorgu('DELETE FROM dt.bagisci_kimlik'), 'bölge numara silemez'); await yetkisiz(c1.sorgu("UPDATE dt.bagisci_kimlik SET tc_kimlik_no = '10000000146'"), 'bölge numara yazamaz');
  assert.ok(await sayi(c1, 'SELECT count(*) FROM dt.bagisci_kimlik') > 0 && await sayi(c1, 'SELECT count(*) FROM dt.bagisci_kimlik') < M.kimlik.length);
});

test('iz kaydı: kim, ne zaman, hangi kayıt, eski ve yeni değer; değişmeyen yazım iz bırakmaz', async function () {
  var vt = await vtAc(), b = await bag(vt); await PG.kur(M, b, {});
  await b.sorgu('GRANT dt_koordinasyon TO t_koordinasyon');
  var c = await bag(vt, 't_koordinasyon', 'Parola-1'), no = Md.es[3].no, onceki = (await satirlar(b, 'SELECT notlar, durum FROM dt.eslesme WHERE eslesme_no = ' + no))[0];
  await c.sorgu("UPDATE dt.eslesme SET notlar = 'UYDURMA iz notu', durum_tarihi = DATE '2026-12-01' WHERE eslesme_no = " + no);
  await c.sorgu('UPDATE dt.eslesme SET notlar = notlar WHERE eslesme_no = ' + no);
  await c.sorgu("INSERT INTO dt.bagisci (dt_sira, bagisci_no, ad_soyad) VALUES ((SELECT max(dt_sira) + 1 FROM dt.bagisci), 'T009990000009', 'UYDURMA İZ')");
  var L = await satirlar(b, "SELECT tablo, anahtar, islem, kullanici, uygulama, eski::text, yeni::text, dt_sira, zaman > now() - interval '1 minute' FROM dt.iz ORDER BY iz_no");
  assert.strictEqual(L.length, 2, 'iki iz: değişiklik ve ekleme (değişmeyen yazım iz bırakmaz)');
  assert.deepStrictEqual(L[0].slice(0, 5), ['eslesme', String(no), 'DEĞİŞTİR', 't_koordinasyon', 'Donor Takip']); assert.strictEqual(L[0][8], 't');
  assert.deepStrictEqual([JSON.parse(L[0][5]), JSON.parse(L[0][6])], [{ notlar: onceki[0], durum_tarihi: null }, { notlar: 'UYDURMA iz notu', durum_tarihi: '2026-12-01' }], 'yalnız değişen sütunlar');
  assert.deepStrictEqual(L[1].slice(0, 4), ['bagisci', 'T009990000009', 'EKLE', 't_koordinasyon']); assert.deepStrictEqual(JSON.parse(L[1][6]), { bagisci_no: 'T009990000009', ad_soyad: 'UYDURMA İZ' });
  assert.strictEqual(await sayi(c, 'SELECT count(*) FROM dt.iz'), 2, 'koordinasyon iz kaydını okur');
  await reddet(c.sorgu('DELETE FROM dt.iz'), function (e) { return e.kod === '42501'; }, 'iz silinemez'); await reddet(c.sorgu("UPDATE dt.iz SET kullanici = 'x'"), function (e) { return e.kod === '42501'; }, 'iz değiştirilemez');
});

test('veritabanına yazma: değişen hücreler, yeni kayıtlar ve kişi kartları tek işlemde; künye veritabanından; uygulamanın durumu veritabanıyla aynı kalır', async function () {
  var vt = await vtAc(), b = await bag(vt); await PG.kur(M, b, {});
  await b.sorgu('GRANT dt_koordinasyon TO t_koordinasyon; GRANT dt_eslesme TO t_eslesme; GRANT dt_mali TO t_mali');
  var cA = await bag(vt, 't_koordinasyon', 'Parola-1'), cB = await bag(vt, 't_eslesme', 'Parola-1'), cM = await bag(vt, 't_mali', 'Parola-1');
  var al = async function (c, o) { return VK.oku(await PG.kitap(c), Object.assign({ dosya: 'veritabanı', zaman: 1 }, o || {})); };
  var A = await al(cA), Bv = await al(cB, { al: { es: 1, bagisci: 1, hasta: 1 } }), E = A.es, C = function (a) { return KT.C(E, a); }, n0 = Md.es.length;
  var i = Md.es.filter(function (e) { return e.nd === 'Alındı' && e.dtl == null && !e.devir; })[0].i, e0 = Md.es[i], dg = {}, kisi = { bagisci: A.bagisci, hasta: A.hasta };
  assert.ok(PG.planBos(PG.yazPlan(E, null, {})), 'değişiklik yokken plan boş');
  assert.deepStrictEqual(await PG.yaz(PG.yazPlan(E, null, {}), cA), { degisen: 0, hucre: 0, eklenen: 0, kart: 0, siralar: [], denetim: null });
  dg[C('nteslim')] = e0.ntar + 4; dg[C('not')] = "UYDURMA düzeltme & <işaret> 'tırnak' \\ ters"; KT.kaydet(E, i, dg);
  var y = {}; y[C('unit')] = 'T009990000001'; y[C('ad')] = 'UYDURMA YENİ BAĞIŞÇI'; y[C('hasta')] = 'UY99001P'; y[C('hturu')] = 'Yurt Dışı'; y[C('bolge')] = 'EGE'; y[C('talep')] = BUGUN - 1; y[C('devir')] = 'Devir Yok'; y[C('ndurum')] = 'Beklemede'; y[C('dy')] = 1996;
  y[C('cins')] = 'Kadın'; y[C('kbm')] = 'UYDURMA KBM'; KT.kaydet(E, -1, y);
  var y2 = {}; y2[C('unit')] = Md.don[5].no; y2[C('ad')] = Md.don[5].ad; y2[C('hasta')] = 'uy99001p'; y2[C('bolge')] = 'EGE'; y2[C('talep')] = BUGUN - 1; y2[C('devir')] = 'Devir Yok'; y2[C('ndurum')] = 'Beklemede'; KT.kaydet(E, -1, y2);
  var eksik = VK.kartEksik({ es: E, mih: null }, kisi), nB = A.bagisci.n, nH = A.hasta.n;
  var P = PG.yazPlan(E, eksik, { today: BUGUN + 1, kisi: kisi, degisim: 'EŞLEŞME 1 kayıt değişti, 2 kayıt eklendi · 1 bağışçı kartı, 1 hasta kartı eklendi' });
  assert.deepStrictEqual([KT.alan(E, n0 + 1, 'hasta'), P.yeni[1]['HASTA KODU']], ['uy99001p', 'UY99001P'], 'hasta kodu kartındaki yazımla gider');
  // plan: saf veri; tabloya ve kişi tablolarına dokunmaz
  assert.deepStrictEqual([P.tur, P.sayfa, P.degisen.length, P.yeni.length, P.kart.map(function (k) { return [k.sayfa, k.yeni.length]; }), P.gun, A.bagisci.n, KT.degisimSay(E)], ['es', 'EŞLEŞME', 1, 2, [['BAĞIŞÇI', 1], ['HASTA', 1]], DT.iso(BUGUN + 1), nB, { deg: 1, yeni: 2 }]);
  assert.strictEqual(P.degisen[0].sira, E.sat[i]);
  var hc = {}; P.degisen[0].hucre.forEach(function (h) { hc[h.baslik] = [h.eski, h.yeni]; });
  assert.deepStrictEqual([hc['DTL TESLİM TARİHİ'], hc['NOTLAR'][1], hc['EŞLEŞME SON DURUMU'][1], hc['ULAŞILAN AŞAMA'][1]], [[null, e0.ntar + 4], "UYDURMA düzeltme & <işaret> 'tırnak' \\ ters", 'DTL Teslim - Sonuç Bekleniyor', '3 - DTL teslim edildi'], 'hesaplanan sütunlar da planda');
  assert.deepStrictEqual([P.yeni[0]['EŞLEŞME NO'], P.yeni[0]['BAĞIŞÇI NO'], P.yeni[0]['SORUMLU BÖLGE KODU'], P.yeni[0]['SAYIMA GİRER'], P.yeni[1]['EŞLEŞME NO'], P.kart[0].yeni[0]['BAĞIŞÇI NO'], P.kart[0].yeni[0]['BİLGİ İŞLEM KAYDI'], P.kart[1].yeni[0]],
    [n0 + 1, 'T009990000001', 'EGE', 'EVET', n0 + 2, 'T009990000001', 'YOK', { 'HASTA KODU': 'UY99001P', 'KOD TÜRÜ': 'KOD', 'HASTA TÜRÜ': 'Yurt Dışı', 'KAYNAK': 'EŞLEŞME' }]);
  JSON.parse(JSON.stringify(P));
  var R = await PG.yaz(P, cA);
  assert.deepStrictEqual([R.degisen, R.hucre, R.eklenen, R.kart, R.siralar, R.denetim.tamam > 50], [1, P.degisen[0].hucre.length, 2, 2, [E.sonSatir + 1, E.sonSatir + 2], true]);
  // veritabanı: değerler, kartlar, künye, denetim, iz
  assert.deepStrictEqual((await satirlar(b, "SELECT to_char(dtl_teslim_tarihi, 'YYYY-MM-DD'), notlar, eslesme_son_durumu FROM dt.eslesme WHERE dt_sira = " + E.sat[i]))[0], [DT.iso(e0.ntar + 4), "UYDURMA düzeltme & <işaret> 'tırnak' \\ ters", 'DTL Teslim - Sonuç Bekleniyor']);
  assert.deepStrictEqual(await satirlar(b, 'SELECT eslesme_no, dt_sira, bagisci_no, hasta_kodu, sorumlu_bolge_kodu, to_char(talep_tarihi, \'YYYY-MM-DD\') FROM dt.eslesme WHERE eslesme_no > ' + n0 + ' ORDER BY 1'),
    [[String(n0 + 1), String(E.sonSatir + 1), 'T009990000001', 'UY99001P', 'EGE', DT.iso(BUGUN - 1)], [String(n0 + 2), String(E.sonSatir + 2), Md.don[5].no, 'UY99001P', 'EGE', DT.iso(BUGUN - 1)]]);
  assert.deepStrictEqual((await satirlar(b, "SELECT ad_soyad, cinsiyet, dogum_yili, bagli_kbm_bkm, bolge_kodu, bilgi_islem_kaydi, dt_sira FROM dt.bagisci WHERE bagisci_no = 'T009990000001'"))[0], ['UYDURMA YENİ BAĞIŞÇI', 'Kadın', '1996', 'UYDURMA KBM', 'EGE', 'YOK', String(nB + 2)]);
  assert.deepStrictEqual((await satirlar(b, "SELECT kod_turu, hasta_turu, kaynak FROM dt.hasta WHERE hasta_kodu = 'UY99001P'"))[0], ['KOD', 'Yurt Dışı', 'EŞLEŞME']);
  var kn = {}; (await satirlar(b, 'SELECT anahtar, deger FROM dt.dosya_bilgisi')).forEach(function (z) { kn[z[0]] = z[1]; });
  assert.deepStrictEqual([kn['EŞLEŞME SATIRI'], kn['EŞLEŞME: SAYIMA GİREN'], kn['BAĞIŞÇI SATIRI'], kn['HASTA SATIRI'], kn['GİDER SATIRI'], kn['UYGULAMADA GÜNCELLENDİ'], kn['UYGULAMA DEĞİŞİKLİĞİ']],
    [String(n0 + 2), String(n0 + 2), String(nB + 1), String(nH + 1), String(Md.gd.length), DT.iso(BUGUN + 1), DT.iso(BUGUN + 1) + ': EŞLEŞME 1 kayıt değişti, 2 kayıt eklendi · 1 bağışçı kartı, 1 hasta kartı eklendi']);
  var dn = {}; (await satirlar(b, 'SELECT sonuc, count(*) FROM dt.denetim() GROUP BY 1')).forEach(function (z) { dn[z[0]] = +z[1]; }); assert.ok(!dn.FARK && dn.TAMAM > 50, JSON.stringify(dn));
  var iz = {}; (await satirlar(b, "SELECT tablo || ' ' || islem, count(*), min(kullanici) FROM dt.iz GROUP BY 1")).forEach(function (z) { iz[z[0]] = +z[1]; assert.strictEqual(z[2], 't_koordinasyon'); });
  assert.deepStrictEqual(iz, { 'eslesme DEĞİŞTİR': 1, 'eslesme EKLE': 2, 'bagisci EKLE': 1, 'hasta EKLE': 1, 'dosya_bilgisi DEĞİŞTİR': 4, 'dosya_bilgisi EKLE': 2 });
  assert.strictEqual(await sayi(b, 'SELECT count(DISTINCT islem_no) FROM dt.iz'), 1, 'hepsi tek işlem');
  // uygulama: yeni kayıtlar veritabanındaki satır sırasını alır, yazılan tablo yeni temel olur; veritabanından yeniden alınanla hücre hücre aynı
  R.siralar.forEach(function (s, k) { E.sat[E.n0 + k] = s; }); KT.temelYap(E, 'veritabanı'); VK.kartYazim(kisi, eksik);
  assert.deepStrictEqual(KT.degisimSay(E), { deg: 0, yeni: 0 });
  var A2 = await al(cA), R2 = VK.denetle(A2), fE = 0;
  assert.ok(R2.ok, JSON.stringify(R2.L.filter(function (z) { return z.ok === false; }).slice(0, 3))); assert.strictEqual(A2.kunye.uygulama, DT.iso(BUGUN + 1));
  assert.deepStrictEqual([A2.es.n, A2.bagisci.n, A2.hasta.n], [n0 + 2, nB + 1, nH + 1]);
  var farkli = []; E.H.forEach(function (h, c) { for (var k = 0; k < E.n; k++) if (!es(KT.al(E, k, c), KT.al(A2.es, k, A2.es.H.indexOf(h)))) { fE++; farkli.push(h + ': ' + KT.al(E, k, c) + ' / ' + KT.al(A2.es, k, A2.es.H.indexOf(h))); } }); for (var k = 0; k < E.n; k++) if (E.sat[k] !== A2.es.sat[k]) fE++;
  assert.deepStrictEqual(farkli, ['HASTA KODU: uy99001p / UY99001P'], 'bellekteki tablo = veritabanındaki tablo (tek fark: kartındaki yazıma eşitlenen hasta kodu)');
  // mali işler masası yalnız kendi tablosuna yazar: gider değişir, yeni gider numarasını alır
  var F = (await al(cM, { al: { mali: 1 } })).mali, CF = function (a) { return KT.C(F, a); }, gd = {}; gd[CF('tutar')] = 1234.56; KT.kaydet(F, 3, gd);
  var Pm = PG.yazPlan(F, null, { today: BUGUN + 1, degisim: 'GİDER 1 kayıt değişti' }), Rm = await PG.yaz(Pm, cM);
  assert.deepStrictEqual([Rm.degisen, Rm.eklenen, (await satirlar(b, 'SELECT tutar_tl FROM dt.gider WHERE dt_sira = ' + F.sat[3]))[0][0]], [1, 0, '1234.56']);
  assert.ok(/GİDER 1 kayıt değişti$/.test((await satirlar(b, "SELECT deger FROM dt.dosya_bilgisi WHERE anahtar = 'UYGULAMA DEĞİŞİKLİĞİ'"))[0][0]) && / \| /.test((await satirlar(b, "SELECT deger FROM dt.dosya_bilgisi WHERE anahtar = 'UYGULAMA DEĞİŞİKLİĞİ'"))[0][0]), 'değişiklik notu birikir');
  await reddet(PG.yaz(P, cM), function (x) { return x.kod === '42501'; }, 'mali işler eşleşmeye yazamaz');

  // ---- çakışma: B, A yazmadan önceki hâli görüyor ----
  var EB = Bv.es, CB = function (a) { return KT.C(EB, a); }, izOnce = await sayi(b, 'SELECT count(*) FROM dt.iz'), d1 = {}; d1[CB('not')] = 'B’nin notu'; KT.kaydet(EB, i, d1);
  var d2 = {}; d2[CB('not')] = 'B’nin öbür kayda notu'; KT.kaydet(EB, i + 1, d2);
  var x = await reddet(PG.yaz(PG.yazPlan(EB, null, { today: BUGUN + 2 }), cB), function (h) { return h.kod === 'CAKISMA' && /1 çakışma\. Hiçbir şey yazılmadı/.test(h.message); }, 'çakışma');
  assert.deepStrictEqual(x.cakisma, [{ sayfa: 'EŞLEŞME', sira: EB.sat[i], anahtar: String(e0.no), baslik: 'NOTLAR', sizdeki: PG.d(KT.al(TR.V.es, i, TR.V.es.H.indexOf('NOTLAR'))) === 'NULL' ? '(boş)' : KT.al(TR.V.es, i, TR.V.es.H.indexOf('NOTLAR')), veritabaninda: "UYDURMA düzeltme & <işaret> 'tırnak' \\ ters", yazilacak: 'B’nin notu', neden: 'değer değişmiş' }]);
  assert.strictEqual(await sayi(b, 'SELECT count(*) FROM dt.iz'), izOnce, 'çakışınca hiçbir şey yazılmaz (öbür kayıt da)'); assert.strictEqual(cB.durum, 'I');
  // çakışmayan kayıt tek başına yazılır
  KT.geriAl(EB, i);
  var Rb = await PG.yaz(PG.yazPlan(EB, null, { today: BUGUN + 2, degisim: 'EŞLEŞME 1 kayıt değişti' }), cB); assert.deepStrictEqual([Rb.degisen, Rb.eklenen], [1, 0]);
  assert.strictEqual((await satirlar(b, 'SELECT notlar, (SELECT kullanici FROM dt.iz ORDER BY iz_no DESC LIMIT 1) FROM dt.eslesme WHERE dt_sira = ' + EB.sat[i + 1]))[0].join('|'), 'B’nin öbür kayda notu|t_eslesme');
  // aynı plan yeniden gelirse (yazıldı ama uygulama haber alamadıysa): değer zaten yazılı, çakışma sayılmaz, iz bırakmaz
  var izAra = await sayi(b, "SELECT count(*) FROM dt.iz WHERE tablo = 'eslesme'"); var Rt = await PG.yaz(PG.yazPlan(EB, null, { today: BUGUN + 2 }), cB); assert.strictEqual(Rt.degisen, 1); assert.strictEqual(await sayi(b, "SELECT count(*) FROM dt.iz WHERE tablo = 'eslesme'"), izAra);
  // B’nin yeni kaydı: numarası A’nın eklediği kayıtta kullanılmış
  KT.temelYap(EB, 'veritabanı'); var yb = {}; yb[CB('unit')] = Md.don[9].no; yb[CB('ad')] = Md.don[9].ad; yb[CB('hasta')] = Md.has[4].kod; yb[CB('bolge')] = 'EGE'; yb[CB('talep')] = BUGUN; yb[CB('devir')] = 'Devir Yok'; yb[CB('ndurum')] = 'Beklemede'; KT.kaydet(EB, -1, yb);
  x = await reddet(PG.yaz(PG.yazPlan(EB, VK.kartEksik({ es: EB, mih: null }, { bagisci: Bv.bagisci, hasta: Bv.hasta }), { today: BUGUN + 2 }), cB), function (h) { return h.kod === 'CAKISMA'; }, 'numara çakışması');
  assert.deepStrictEqual([x.cakisma.length, x.cakisma[0].anahtar, x.cakisma[0].baslik, /bu numarayla veritabanında kayıt var/.test(x.cakisma[0].neden)], [1, String(n0 + 1), 'EŞLEŞME NO', true]);
  assert.strictEqual(await sayi(b, 'SELECT count(*) FROM dt.eslesme'), n0 + 2);
  // türe uymayan değer ve yapıda olmayan sütun: hiçbir şey gönderilmeden durur
  await reddet(PG.yaz({ tur: 'es', sayfa: 'EŞLEŞME', degisen: [{ sira: 2, hucre: [{ baslik: 'TALEP TARİHİ', eski: null, yeni: 'dün' }] }], yeni: [], kart: [], gun: '2026-12-25' }, cA), function (h) { return /TALEP TARİHİ: veritabanındaki sütun tarih; yazılan değer \(“dün”\) değil/.test(h.message); }, 'tür');
  await reddet(PG.yaz({ tur: 'es', sayfa: 'EŞLEŞME', degisen: [{ sira: 2, hucre: [{ baslik: 'OLMAYAN SÜTUN', eski: null, yeni: 'x' }] }], yeni: [], kart: [], gun: '2026-12-25' }, cA), function (h) { return /EŞLEŞME › OLMAYAN SÜTUN sütunu veritabanında yok/.test(h.message); }, 'sütun');
  await reddet(PG.yaz({ tur: 'es', sayfa: 'EŞLEŞME', degisen: [{ sira: 987654, hucre: [{ baslik: 'NOTLAR', eski: null, yeni: 'x' }] }], yeni: [], kart: [], gun: '2026-12-25' }, cA), function (h) { return h.kod === 'CAKISMA' && h.cakisma[0].neden === 'kayıt veritabanında yok'; }, 'olmayan kayıt');
  // kartı olmayan bağışçıyla kayıt (kart planda yoksa): veritabanındaki denetim yazımı durdurur
  var yk = Object.assign({}, P.yeni[0]); yk['EŞLEŞME NO'] = n0 + 50; yk['BAĞIŞÇI NO'] = 'T009990000777';
  x = await reddet(PG.yaz({ tur: 'es', sayfa: 'EŞLEŞME', degisen: [], yeni: [yk], kart: [], gun: '2026-12-25' }, cA), function (h) { return h.kod === 'DENETIM' && /EŞLEŞME › BAĞIŞÇI NO → BAĞIŞÇI › BAĞIŞÇI NO/.test(h.message); }, 'kartsız kayıt');
  assert.deepStrictEqual([await sayi(b, 'SELECT count(*) FROM dt.eslesme'), cA.durum], [n0 + 2, 'I']);
});

test('bölge dosyası ve değişik kaynaklar: bölgenin veritabanı kendi sayılarıyla denetlenir; olay sayfası yoksa kuralla üretilir; türe uymayan sütun veriyi bozmadan genişler', async function () {
  // bölge dosyası
  var bolge = 16, Kb = await kaynakOku(O.bolge(bolge)), Mb = PG.model(Kb.K, { uygulama: '1.0.110' }), vt = await vtAc(), b = await bag(vt);
  assert.ok(Kb.R.ok); assert.deepStrictEqual([Mb.kunye.kapsam, Mb.kunye.bolgeKod, Mb.hatalar], ['BÖLGE', 'OAN', []]);
  var D = await PG.kur(Mb, b, {}); assert.ok(D.denetim.every(function (z) { return z.sonuc === 'TAMAM'; }), JSON.stringify(D.denetim.filter(function (z) { return z.sonuc !== 'TAMAM'; }).slice(0, 3)));
  assert.deepStrictEqual([D.kurulum.kapsam, D.kurulum.bolge_kodu, D.denetim.some(function (z) { return /^Bölgeler/.test(z.grup); }), D.denetim.filter(function (z) { return /^Yıllar/.test(z.grup); }).length], ['BÖLGE', 'OAN', false, 3]);
  assert.strictEqual(await sayi(b, 'SELECT count(*) FROM dt.eslesme'), Kb.V.es.n); assert.ok(Kb.V.es.n < Md.es.length && Kb.V.es.n > 10);
  var V2 = await VK.oku(await PG.kitap(b), { dosya: 'veritabanı', zaman: 1 }); assert.strictEqual(fark(Kb.V, V2).fark, 0); assert.ok(VK.denetle(V2).ok);
  // olay sayfası okunamayan kaynak (özgün dosya yok): olaylar uygulamanın kurallarıyla üretilir, sayısı künyeyle tutar
  var Ko = await kaynakOku(O.turkiye(), { olaysiz: true }), Mo = PG.model(Ko.K, {}), To = PG.tablo(Mo, 'SÜREÇ OLAYLARI');
  assert.deepStrictEqual([Mo.olayKaynak, To.n, To.pk, Mo.hatalar], ['kural', TR.K.olay.n, ['bagisci_no', 'bagisci_olay_sirasi'], []]); assert.ok(Mo.notlar.length === 1 && /uygulamanın kurallarıyla üretildi/.test(Mo.notlar[0]));
  assert.deepStrictEqual(To.sutunlar.map(function (c) { return c.baslik; }), TR.K.olay.H);
  var vt2 = await vtAc(), b2 = await bag(vt2), Do = await PG.kur(Mo, b2, {}); assert.ok(Do.denetim.every(function (z) { return z.sonuc === 'TAMAM'; }));
  assert.ok(/uygulamanın kurallarıyla üretildi/.test((await satirlar(b2, "SELECT obj_description('dt.surec_olaylari'::regclass)"))[0][0]));
  // türe uymayan veri: tarih sütununda yazı, tam sayı sütununda kesir, metin sütununda sayı
  var Kt = await kaynakOku(O.turkiye()), Ky = Kt.K.ek['KURYE'], Gl = Kt.K.ek['GELİR'], cT = Gl.H.indexOf('TARİH'), cS = Ky.H.indexOf('1. KURYE OLARAK TAŞIMA'), cM = Ky.H.indexOf('BÖLGE'), tarih1 = Gl.R[1][cT];
  assert.strictEqual(typeof tarih1, 'number');
  Gl.R[0][cT] = 'bilinmiyor'; Ky.R[1][cS] = 2.5; Ky.R[2][cM] = 12345;
  var Mt0 = PG.model(Kt.K, {}), kT = PG.sutun(Mt0, 'GELİR', 'TARİH'), kS = PG.sutun(Mt0, 'KURYE', '1. KURYE OLARAK TAŞIMA'), kM = PG.sutun(Mt0, 'KURYE', 'BÖLGE');
  assert.deepStrictEqual([kT.tur, kT.oku, kT.aykiri, kS.tur, kS.aykiri, kM.tur, kM.aykiri], ['text', 'kt', 1, 'numeric', 1, 'text', 1]);
  assert.deepStrictEqual(Mt0.notlar, ['GELİR › TARİH: Tarih sütununda 1 hücre yazı: sütun metin olarak kuruldu', 'KURYE › BÖLGE: 1 hücrede sayı: metin olarak saklandı', 'KURYE › 1. KURYE OLARAK TAŞIMA: Tam sayı sütununda 1 hücre kesirli: sütun sayı olarak kuruldu']);
  // kaynaktan gelen adlar SQL’i bozamaz: başlıkta ve ilişki açıklamasında tırnak, dolar işaretli ayraç, komut
  var kotuBaslik = "BÖLGE $f$; DROP SCHEMA dt CASCADE; --'", kotuSayfa = Kt.K.ek['İLİŞKİLER'];
  Ky.H[cM] = kotuBaslik; kotuSayfa.R[0][kotuSayfa.H.indexOf('AÇIKLAMA')] = "açıklama $f$ '); DROP TABLE dt.eslesme; --"; kotuSayfa.R[12][kotuSayfa.H.indexOf('ÇOK TARAF: SÜTUN')] = "1. KURYE";
  Kt.K.ek['TANIMLAR'].R[0][1] = "tanım \\. $$ ' \\N \t sekme\nsatır";
  var Mt = PG.model(Kt.K, {}); kM = PG.sutun(Mt, 'KURYE', kotuBaslik);
  assert.strictEqual(kM.ad, 'bolge_f_drop_schema_dt_cascade');
  var vt3 = await vtAc(), b3 = await bag(vt3), Dt = await PG.kur(Mt, b3, {}); assert.ok(Dt.denetim.every(function (z) { return z.sonuc === 'TAMAM'; }));
  assert.deepStrictEqual((await satirlar(b3, "SELECT baslik, (SELECT count(*) FROM dt.eslesme), (SELECT aciklama FROM dt.kurulum_iliski WHERE iliski_no = 1), (SELECT tanim_ve_kural FROM dt.tanimlar ORDER BY dt_sira LIMIT 1) FROM dt.kurulum_sutun WHERE tablo = 'kurye' AND sutun = 'bolge_f_drop_schema_dt_cascade'"))[0],
    [kotuBaslik, String(Md.es.length), "açıklama $f$ '); DROP TABLE dt.eslesme; --", "tanım \\. $$ ' \\N \t sekme\nsatır"], 'başlık, açıklama ve hücre olduğu gibi saklanır; hiçbir komut çalışmaz');
  var dizinK = fs.mkdtempSync(path.join(os.tmpdir(), 'dtkotu-')), vtK = await vtAc(); fs.mkdirSync(path.join(dizinK, 'sql')); PG.paket(Mt).forEach(function (f) { fs.writeFileSync(path.join(dizinK, f.name), f.data, 'utf8'); });
  var rk = S.psql(['-f', path.join(dizinK, 'kurulum.sql')], vtK); assert.strictEqual(rk.kod, 0, rk.hata.slice(0, 400)); assert.ok(!/FARK/.test(rk.cikti), 'aynı kaynak psql paketiyle de kurulur'); fs.rmSync(dizinK, { recursive: true, force: true });
  assert.deepStrictEqual((await satirlar(b3, 'SELECT tarih FROM dt.gelir ORDER BY dt_sira LIMIT 2')).map(function (z) { return z[0]; }), ['bilinmiyor', DT.iso(tarih1)], 'metin sütununda tarih YYYY-AA-GG yazılır');
  assert.ok(/GELİR › TARİH/.test(PG.belge(Mt)), 'notlar paketin açıklamasında');
  var V3 = await VK.oku(await PG.kitap(b3), { dosya: 'veritabanı', zaman: 1 }), K3 = V3.ek['KURYE'], G3 = V3.ek['GELİR'];
  assert.deepStrictEqual([G3.R[0][cT], G3.R[1][cT], K3.R[1][cS], K3.R[2][cM], K3.R[0][cS]], ['bilinmiyor', tarih1, 2.5, '12345', Ky.R[0][cS]], 'yazı yazı, tarih tarih, kesir kesir döner; metin sütunundaki sayı metin olur');
});

/* ---- bölge paketlerini karşılaştırmak için: kimlikler (id) üretim sırasına bağlıdır; içerik karşılaştırılır.
 *      T.C. Kimlik No dâhil: veritabanından kurulan pakette de vardır (kısıtlı tablodan; model 3). tcsiz: numarasız karşılaştırma (numara yüklenmemiş veritabanı) ---- */
var sadePaket = function (p, tcsiz) {
  var dn = {}; p.donors.forEach(function (x) { dn[x.id] = [x.dno, x.hk, x.sk, x.top].join('|'); });
  var k = function (L, fn) { return L.map(function (r) { var o = JSON.parse(JSON.stringify(r)); delete o.id; delete o.no; if (fn) fn(o); return JSON.stringify(o); }).sort(); };
  var oz = JSON.parse(JSON.stringify(p.ozet)); if (tcsiz && oz.esSay) delete oz.esSay.tc;
  return { es: k(p.eslesme.kayitlar, function (o) { if (tcsiz && o.kb) { delete o.kb.tc; if (!Object.keys(o.kb).length) delete o.kb; } }), dn: k(p.donors), hr: k(p.harcama, function (o) { o.donorId = o.donorId ? dn[o.donorId] : null; }), liste: p.listeler, merkez: p.merkez, bas: p.eslesme.bas, ozet: oz,
    kimlik: tcsiz ? [] : (p.kimlik || []).map(function (z) { return JSON.stringify(z); }).sort(), tc: tcsiz ? 0 : p.eslesme.kayitlar.filter(function (r) { return r.kb && r.kb.tc; }).length };
};
var izinYok = function (p, ad) { return reddet(p, function (e) { return e.kod === '42501'; }, ad); };
/* ---- yolda bozulan veri: COPY çıktısını değiştiren bağlantı ---- */
var bozan = function (c, hangi, nasil) { return { sorgu: function (q) { return c.sorgu(q); }, kopyaOku: function (q) { return c.kopyaOku(q).then(function (h) { var t = Buffer.from(h).toString('utf8'); return hangi.test(q) ? nasil(t) : t; }); } }; };

test('bölge dilimi: bölge kullanıcısı veritabanından bölge dosyasındaki veriyi okur; kurulan bölge paketi T.C. Kimlik No dâhil dosyadan kurulanla aynı (18 bölge); yolda değişen veri alınmaz; damga merkezdeki değişikliği gösterir', async function () {
  var vt = await vtAc(), b = await bag(vt); await PG.kur(M, b, {});
  // 18 bölge kullanıcısı: var olan giriş kullanıcıları bölgelerine bağlanır (programdaki “Bölge kullanıcıları” kartının yaptığı)
  await b.sorgu(O.b.kod.map(function (k, i) { return 'CREATE ROLE d_b' + i + " LOGIN PASSWORD 'Parola-1'"; }).join('; '));
  for (var i = 0; i < 18; i++) { assert.strictEqual(VK.bolgeKod(i), O.b.kod[i]); await PG.bolgeKullaniciEkle(b, 'd_b' + i, O.b.kod[i]); }
  var KL = await PG.bolgeKullanicilar(b); assert.ok(KL.length === 18 && KL.every(function (z) { return z.var && z.giris && z.rol; }), JSON.stringify(KL.slice(0, 2)));
  var sayac = 0, uid = function () { return 'k' + (++sayac); }, opt = function (kisi) { sayac = 0; return { today: BUGUN, uid: uid, surum: 'test', zaman: '2026-12-22T10:00:00.000Z', kisi: kisi }; };
  var top = { es: 0, dn: 0, hr: 0, tc: 0, kimlik: 0 }, D16 = null, c16 = null, OA = O.b.kod.indexOf('OAN'), tcNo = {}; M.kimlik.forEach(function (z) { tcNo[z[0]] = z[1]; });
  for (i = 0; i < 18; i++) {
    var c = await bag(vt, 'd_b' + i, 'Parola-1'), A = O.bilgi(i).anahtar, adimlar = [], ad = O.b.ad[i];
    var D = await PG.bolgeDilim(c, { ilerleme: function (y) { adimlar.push(y); }, dosya: 'PostgreSQL · test', zaman: 5 });
    assert.deepStrictEqual([D.es.n, D.mih.n, D.mali.n, D.bagisci.n], [A.es.length, A.mih.length, A.mali.length, A.bagisci.length], ad + ' dilim');
    assert.ok(D.tamam === 7 && D.denetim.every(function (z) { return z.ok && z.n === z.vtN && z.md5 === z.vtMd5 && /^[0-9a-f]{32}$/.test(z.md5); }), JSON.stringify(D.denetim));
    assert.deepStrictEqual(D.denetim.map(function (z) { return z.ad; }).sort(), ['BAĞIŞÇI', 'DOSYA BİLGİSİ', 'EŞLEŞME', 'GİDER', 'KURYE', 'T.C. KİMLİK NO', 'ÜRÜN TAŞIMA'], 'okunan her tablo veritabanıyla karşılaştırılır');
    assert.deepStrictEqual([D.kunye.kapsam, D.kurulum.model_surumu, c.durum, /^[0-9a-f]{32}$/.test(D.damga)], ['TÜRKİYE', '3', 'I', true]);
    // T.C. Kimlik No: bölgenin kartını gördüğü bağışçıların numaraları karta yazılır (D.bagisci.tc); bölge dosyasındaki numaralarla aynı
    var tcBek = A.bagisci.filter(function (no) { return tcNo[no]; }).length;
    assert.deepStrictEqual([D.kimlik, PG.kimlikSatirlar(D.bagisci).length, D.bagisci.tc.length], [{ var: true, okur: true, n: tcBek, dolan: tcBek }, tcBek, D.bagisci.n], ad + ' numaralar');
    assert.ok(adimlar.length >= 5 && /EŞLEŞME okunuyor/.test(adimlar.join('|')) && /karşılaştırılıyor/.test(adimlar[adimlar.length - 1]), adimlar.join('|'));
    // bölge dosyasından kurulan paketle aynı: eşleşmeler, donör süreçleri, harcamalar, listeler
    var Vb = await VK.oku(await X.openWorkbook(O.bolge(i)), { dosya: 'bölge.xlsx', zaman: 1 });
    var Pv = sadePaket(BK.kur({ es: D.es, mih: D.mih, mali: D.mali }, i, opt(D.bagisci))), Pd = sadePaket(BK.kur({ es: Vb.es, mih: Vb.mih, mali: Vb.mali }, i, opt(Vb.bagisci)));
    assert.deepStrictEqual(Pv, Pd, ad + ': veritabanından kurulan paket bölge dosyasından kurulanla aynı (T.C. Kimlik No dâhil)');
    assert.deepStrictEqual(PG.kimlikSatirlar(D.bagisci), PG.kimlikSatirlar(Vb.bagisci), ad + ': karttaki numaralar bölge dosyasındakilerle aynı');
    top.es += Pv.es.length; top.dn += Pv.dn.length; top.hr += Pv.hr.length; top.tc += Pv.tc; top.kimlik += Pv.kimlik.length;
    if (i === OA) { D16 = D; c16 = c; } else await c.kapat();
  }
  assert.ok(top.es > Md.es.length && top.dn >= Md.mih.length && top.hr > 100 && top.tc > Md.es.length / 2, JSON.stringify(top));
  // yolda değişen tek hücre ya da eksik gelen satır: hiçbir şey alınmaz, bağlantı temiz kalır
  var e1 = await reddet(PG.bolgeDilim(bozan(c16, /dt\.eslesme /, function (t) { var n = t.indexOf('Nakil'); assert.ok(n > 0); return t.slice(0, n) + 'nakil' + t.slice(n + 5); })), function (x) { return x.kod === 'ICERIK'; }, 'değişen hücre');
  assert.ok(/^Veritabanından gelen veri veritabanındakiyle tutmuyor: EŞLEŞME \(\d+ satırın içeriği farklı\)\. Hiçbir şey alınmadı; yeniden deneyin\.$/.test(e1.message), e1.message); assert.strictEqual(c16.durum, 'I');
  var e2 = await reddet(PG.bolgeDilim(bozan(c16, /dt\.gider /, function (t) { return t.slice(0, t.lastIndexOf('\n', t.length - 2) + 1); })), function (x) { return x.kod === 'ICERIK'; }, 'eksik satır');
  assert.ok(new RegExp('GİDER \\(gelen ' + (D16.mali.n - 1) + ' satır, veritabanında ' + D16.mali.n + '\\)').test(e2.message), e2.message); assert.strictEqual(c16.durum, 'I');
  // damga: okumadan, bölgenin dilimi değişti mi
  var tablolar = D16.damgaTablolar, d0 = await PG.bolgeDamga(c16, tablolar);
  assert.deepStrictEqual(tablolar.slice().sort(), ['bagisci', 'eslesme', 'gider', 'kurye', 'urun_tasima'], 'damga bölgenin kayıt tablolarından; künye girmez');
  assert.deepStrictEqual([d0.damga, d0.tablolar], [D16.damga, D16.denetim.filter(function (z) { return z.tablo !== 'dosya_bilgisi'; }).map(function (z) { return { tablo: z.tablo, n: z.n }; })]);
  assert.deepStrictEqual([d0.tablolar[d0.tablolar.length - 1].tablo, d0.kimlik], ['bagisci_kimlik', { var: true, okur: true, n: D16.kimlik.n }], 'numara varken T.C. Kimlik No da damgada');
  await b.sorgu("UPDATE dt.dosya_bilgisi SET " + PG.tablo(M, 'DOSYA BİLGİSİ').sutunlar[1].ad + " = 'UYDURMA künye değişikliği' WHERE dt_sira = (SELECT max(dt_sira) FROM dt.dosya_bilgisi)");
  assert.strictEqual((await PG.bolgeDamga(c16, tablolar)).damga, D16.damga, 'künyedeki değişiklik bölgenin damgasını değiştirmez');
  var A16 = O.bilgi(OA).anahtar, disNo = Md.es.map(function (e) { return String(e.no); }).filter(function (n) { return A16.es.indexOf(n) < 0; })[0], icNo = A16.es[0];
  await b.sorgu("UPDATE dt.eslesme SET notlar = 'UYDURMA merkez notu' WHERE eslesme_no = " + disNo);
  assert.strictEqual((await PG.bolgeDamga(c16, tablolar)).damga, D16.damga, 'başka bölgenin kaydındaki değişiklik bölgenin damgasını değiştirmez');
  await b.sorgu("UPDATE dt.eslesme SET notlar = 'UYDURMA merkez notu' WHERE eslesme_no = " + icNo);
  var d2 = await PG.bolgeDamga(c16, tablolar); assert.notStrictEqual(d2.damga, D16.damga, 'bölgenin gördüğü kayıt değişince damga değişir');
  var Dy = await PG.bolgeDilim(c16, {}), cN = Dy.es.H.indexOf('NOTLAR'), cE = Dy.es.H.indexOf('EŞLEŞME NO'), notlar = [];
  for (i = 0; i < Dy.es.n; i++) if (String(KT.al(Dy.es, i, cE)) === icNo) notlar.push(KT.al(Dy.es, i, cN));
  assert.deepStrictEqual([Dy.damga, notlar], [d2.damga, ['UYDURMA merkez notu']], 'yeni okuma merkezdeki değişikliği getirir');
  // bütün tabloları okuyan kullanıcı Türkiye’nin tamamını okur (uygulama bu kullanıcıyla bölge verisi almaz)
  var Dt = await PG.bolgeDilim(b, {}); assert.deepStrictEqual([Dt.es.n, Dt.mih.n, Dt.mali.n, Dt.kimlik.n], [Md.es.length, Md.mih.length, Md.gd.length, M.kimlik.length]);
  // T.C. Kimlik No ve damga: başka bölgenin bağışçısındaki değişiklik bölgenin damgasını değiştirmez; bölgenin gördüğü numara değişince değişir
  var gorNo = A16.bagisci.filter(function (no) { return tcNo[no]; }), disB = M.kimlik.filter(function (z) { return A16.bagisci.indexOf(z[0]) < 0; })[0], baska = M.kimlik.filter(function (z) { return z[1] !== tcNo[gorNo[0]]; })[0][1];
  assert.ok(gorNo.length > 3 && disB, 'bölgenin gördüğü ve görmediği numaralar var');
  await b.sorgu('UPDATE dt.bagisci_kimlik SET tc_kimlik_no = ' + PG.d(tcNo[gorNo[0]]) + ' WHERE bagisci_no = ' + PG.d(disB[0]));
  assert.strictEqual((await PG.bolgeDamga(c16, tablolar)).damga, d2.damga, 'başka bölgenin bağışçısının numarası değişince bölgenin damgası değişmez');
  await b.sorgu('UPDATE dt.bagisci_kimlik SET tc_kimlik_no = ' + PG.d(baska) + ' WHERE bagisci_no = ' + PG.d(gorNo[0]));
  var d3 = await PG.bolgeDamga(c16, tablolar); assert.notStrictEqual(d3.damga, d2.damga, 'bölgenin gördüğü numara değişince damga değişir');
  assert.deepStrictEqual(d3.kimlik, { var: true, okur: true, n: gorNo.length });
  var D3 = await PG.bolgeDilim(c16, {}), cB = VK.C(D3.bagisci, 'BAĞIŞÇI NO'), yeniTc = null; for (i = 0; i < D3.bagisci.n; i++) if (VK.al(D3.bagisci, i, cB) === gorNo[0]) yeniTc = D3.bagisci.tc[i];
  assert.deepStrictEqual([D3.damga, yeniTc], [d3.damga, baska], 'yeni okuma değişen numarayı getirir');
  // yolda değişen numara: hiçbir şey alınmaz
  var e3 = await reddet(PG.bolgeDilim(bozan(c16, /bagisci_kimlik k JOIN/, function (t) { var n = t.indexOf('\t') + 3; return t.slice(0, n) + (t[n] === '5' ? '6' : '5') + t.slice(n + 1); })), function (x) { return x.kod === 'ICERIK'; }, 'değişen numara');
  assert.ok(/T\.C\. KİMLİK NO \(\d+ satırın içeriği farklı\)/.test(e3.message) && !/\d{11}/.test(e3.message), e3.message); assert.strictEqual(c16.durum, 'I');
  // numaralar kaldırılınca damga, numarasız (model 2’deki) damgaya döner: bölgenin beş kayıt tablosunun özeti
  var S5 = await PG.kimlikSil(b); assert.deepStrictEqual([S5.n, S5.eski, S5.kalan], [M.kimlik.length, [], []]);
  var d4 = await PG.bolgeDamga(c16, tablolar), D4 = await PG.bolgeDilim(c16, {});
  assert.deepStrictEqual([d4.kimlik, d4.tablolar.map(function (z) { return z.tablo; }).sort(), D4.damga, D4.kimlik, D4.tamam, D4.bagisci.tc], [{ var: true, okur: true, n: 0 }, ['bagisci', 'eslesme', 'gider', 'kurye', 'urun_tasima'], d4.damga, { var: true, okur: true, n: 0, dolan: 0 }, 7, undefined]);
  assert.strictEqual(d4.damga, PG.md5(D4.denetim.filter(function (z) { return ['bagisci', 'eslesme', 'gider', 'kurye', 'urun_tasima'].indexOf(z.tablo) >= 0; }).map(function (z) { return z.tablo + ':' + z.n + ':' + z.md5; }).join('|')), 'numarasız damga');
  var P4 = BK.kur({ es: D4.es, mih: D4.mih, mali: D4.mali }, OA, opt(D4.bagisci)), P3 = BK.kur({ es: D3.es, mih: D3.mih, mali: D3.mali }, OA, opt(D3.bagisci));
  assert.deepStrictEqual(sadePaket(P4, true), sadePaket(P3, true), 'numaralar kaldırılınca paketin geri kalanı aynı');
  assert.ok(sadePaket(P3).tc > 3 && sadePaket(P4).tc === 0 && !P4.kimlik, 'numaralı pakette ' + sadePaket(P3).tc + ' kayıtta numara; numarasızda hiç');
});

test('bölge bildirimi: bölge yalnız kendi bölgesi için gönderir ve kendi bildirimlerini görür; içerik veritabanında doğrulanır; gönderilen değişmez ve silinmez; son 3 bildirimin içeriği saklanır; Koordinasyon alındı ve işlendi yazar', async function () {
  var vt = await vtAc(), b = await bag(vt); await PG.kur(M, b, {});
  await b.sorgu("INSERT INTO dt.yetki_bolge VALUES ('t_bolge1', 'OAN'), ('t_bolge2', 'OAN'), ('t_bolge2', 'EGE'), ('t_bolge0', 'EGE')");
  var gir = function (k) { return bag(vt, 't_' + k, 'Parola-1'); };
  var c1 = await gir('bolge1'), c2 = await gir('bolge2'), ce = await gir('bolge0'), ck = await gir('koordinasyon'), cm = await gir('mali'), co = await gir('okur'), cg = await gir('genel');
  var OA = O.b.kod.indexOf('OAN'), VARS = global.DT_DEFAULT_LISTS, sayac = 0, uid = function () { return 'k' + (++sayac); };
  // gerçek bir bildirim: veritabanındaki dilim → bölge paketi → bölge cihazının durumu → bildirim
  var D = await PG.bolgeDilim(c1, {}), p = JSON.parse(BK.metin(BK.kur({ es: D.es, mih: D.mih, mali: D.mali }, OA, { today: BUGUN, uid: uid, surum: 'test', zaman: '2026-12-22T10:00:00.000Z', kisi: D.bagisci })));
  assert.ok(BK.dogrula(p).ok);
  var ilk = BK.uygula(DT.newState(VARS), null, p, { varsayilan: VARS, uid: uid }), bil = BK.bildirim(ilk.state, ilk.es, { surum: '1.0.113', zaman: '2026-12-22T12:00:00.000Z' }), metin = BK.metin(bil);
  assert.ok(bil.ozet.eslesme > 5 && bil.ozet.donor > 0 && metin.length > 5000 && /[ğüşıöçİ]/.test(metin), JSON.stringify(bil.ozet));
  var g = await PG.bildirimGonder(c1, { bolge: 'OAN', metin: metin, olusturma: bil.olusturma, ozet: bil.ozet });
  assert.deepStrictEqual([g.no, g.bolge, g.gonderen, g.uygulama, g.olusturma, g.ozet, g.boyut, g.md5, g.icerikVar, g.alindi, g.alan, g.islendi, g.isleyen, g.islenen],
    [1, 'OAN', 't_bolge1', 'Donor Takip', bil.olusturma, bil.ozet, Buffer.byteLength(metin, 'utf8'), crypto.createHash('md5').update(metin, 'utf8').digest('hex'), true, null, null, null, null, null]);
  assert.strictEqual((await satirlar(b, "SELECT zaman > now() - interval '1 minute' FROM dt.bolge_bildirim"))[0][0], 't', 'zamanı veritabanı yazar');
  // başka bölge adına gönderemez; göndereni, zamanı, alındı bilgisini yazamaz
  await izinYok(PG.bildirimGonder(c1, { bolge: 'EGE', metin: metin, olusturma: 'x', ozet: {} }), 'başka bölge adına');
  var bos = "'OAN', 'x', md5('{\"tur\":\"donortakip-bolge-bildirimi\"}'), '{\"tur\":\"donortakip-bolge-bildirimi\"}'";
  for (var sut of [['gonderen', "'t_koordinasyon'"], ['zaman', "TIMESTAMPTZ '2001-01-01'"], ['alindi', 'now()'], ['alan', "'x'"], ['islendi', 'now()'], ['boyut', '1'], ['uygulama', "'x'"]])
    await izinYok(c1.sorgu('INSERT INTO dt.bolge_bildirim (bolge_kodu, olusturma, icerik_md5, icerik, ' + sut[0] + ') VALUES (' + bos + ', ' + sut[1] + ')'), 'bölge ' + sut[0] + ' yazamaz');
  await izinYok(c1.sorgu('INSERT INTO dt.bolge_bildirim (bolge_kodu, olusturma, icerik_md5, icerik) VALUES (' + bos.replace("'OAN'", "'XXX'") + ')'), 'tanımsız bölge');
  // içerik: özeti tutmayan (yolda değişmiş) ya da bölge bildirimi olmayan içerik kabul edilmez
  var e4 = await reddet(c1.sorgu("INSERT INTO dt.bolge_bildirim (bolge_kodu, olusturma, icerik_md5, icerik) VALUES ('OAN', 'x', " + PG.d(PG.md5(metin)) + ', ' + PG.d(metin + ' ') + ')'), function (x) { return x.kod === 'DT004' && /özetle tutmuyor/.test(x.message); }, 'değişen içerik');
  assert.ok(/yeniden gönderin/.test(e4.ipucu));
  for (var kotu of [JSON.stringify({ tur: BK.TUR, bolge: { kod: 'OABKM' } }), 'bildirim değil', '[1, 2]', '{"tur": null}', '"donortakip-bolge-bildirimi"'])
    await reddet(PG.bildirimGonder(c1, { bolge: 'OAN', metin: kotu, olusturma: 'x', ozet: {} }), function (x) { return x.kod === 'DT004' && /bölge bildirimi değil/.test(x.message); }, kotu);
  await reddet(PG.bildirimGonder(c1, { bolge: 'OAN', metin: '', olusturma: 'x' }), function (x) { return /Bildirim boş/.test(x.message); }, 'boş');
  await reddet(PG.bildirimGonder(c1, { bolge: 'OAN', metin: '{"tur":"donortakip-bolge-bildirimi","a":"\u0000"}', olusturma: 'x' }), function (x) { return /saklanamayan karakter/.test(x.message); }, 'NUL');
  assert.strictEqual(await sayi(b, 'SELECT count(*) FROM dt.bolge_bildirim'), 1, 'reddedilenlerden hiçbiri kaydedilmedi'); assert.strictEqual(c1.durum, 'I');
  // görünürlük: bölge yalnız kendi bölgesinin bildirimlerini görür; Genel Müdürlük rolü bildirimleri okuyamaz
  var m2 = JSON.stringify({ tur: BK.BILDIRIM, not: "UYDURMA 'tırnak' \\ters $f$ dolar \u00e7 satır\nsonu", n: 2 }), gE = await PG.bildirimGonder(ce, { bolge: 'EGE', metin: m2, olusturma: '2026-12-22T13:00:00.000Z', ozet: { eslesme: 1.4, donor: null } });
  var n2 = gE.no;   // numara sıralıdır ama kesintisiz değildir: reddedilen denemeler numara tüketir
  assert.deepStrictEqual([n2 > 1, gE.bolge, gE.gonderen, gE.ozet], [true, 'EGE', 't_bolge0', { eslesme: 1, donor: 0, harcama: 0, personel: 0 }]);
  var nolar = async function (c, s) { return (await PG.bildirimListe(c, s)).map(function (z) { return z.no; }); };
  assert.deepStrictEqual([await nolar(c1), await nolar(ce), await nolar(c2), await nolar(ck), await nolar(co), await nolar(c2, { bolge: 'EGE' })], [[1], [n2], [n2, 1], [n2, 1], [n2, 1], [n2]]);
  await izinYok(cg.sorgu('SELECT count(*) FROM dt.bolge_bildirim'), 'Genel Müdürlük rolü');
  await reddet(PG.bildirimOku(c1, gE.no), function (x) { return x.message === 'Bildirim veritabanında bulunamadı (no ' + n2 + ')'; }, 'başka bölgenin bildirimi');
  assert.strictEqual((await PG.bildirimOku(ce, gE.no)).metin, m2, 'özel karakterler olduğu gibi saklanır');
  // gönderilmiş bildirim değişmez, silinmez: bölge, Koordinasyon ve kuran kullanıcı için de
  await izinYok(c1.sorgu("UPDATE dt.bolge_bildirim SET icerik = '{}'"), 'bölge değiştiremez'); await izinYok(c1.sorgu('DELETE FROM dt.bolge_bildirim'), 'bölge silemez'); await izinYok(c1.sorgu('UPDATE dt.bolge_bildirim SET alindi = now()'), 'bölge alındı yazamaz');
  for (var q of ["UPDATE dt.bolge_bildirim SET icerik = '{}'", "UPDATE dt.bolge_bildirim SET alan = 'x'", "UPDATE dt.bolge_bildirim SET isleyen = 'x'", "UPDATE dt.bolge_bildirim SET bolge_kodu = 'EGE'", 'DELETE FROM dt.bolge_bildirim', 'TRUNCATE dt.bolge_bildirim',
    'INSERT INTO dt.bolge_bildirim (bolge_kodu, olusturma, icerik_md5, icerik) VALUES (' + bos + ')']) await izinYok(ck.sorgu(q), 'Koordinasyon: ' + q);
  for (var q2 of ["icerik = '{}'", "bolge_kodu = 'EGE'", "gonderen = 'x'", "zaman = now()", "icerik_md5 = 'x'", "olusturma = 'y'", 'boyut = 1'])
    await reddet(b.sorgu('UPDATE dt.bolge_bildirim SET ' + q2 + ' WHERE bildirim_no = 1'), function (x) { return x.kod === 'DT005' && /değiştirilemez/.test(x.message); }, 'kuran kullanıcı: ' + q2);
  // Koordinasyon okur (özet cihazda yeniden hesaplanır), doğrular, mutabakat yapar: bölgenin veritabanından kurduğu durum Türkiye tablolarıyla tutuyor
  var B1 = await PG.bildirimOku(ck, 1), pb = JSON.parse(B1.metin), dg = BK.bildirimDogrula(pb);
  assert.deepStrictEqual([B1.metin === metin, B1.no, B1.bolge, dg.ok, pb.bolge.kod, VK.bolgeKod(BK.bolgeBul(pb.bolge.kod).i)], [true, 1, 'OAN', true, DT.MERKEZLER[OA][2], 'OAN'], dg.hata);
  var Mt = BK.mutabakat({ es: TR.V.es, mih: TR.V.mih, mali: TR.V.mali }, OA, pb, { today: BUGUN }); assert.strictEqual(Mt.fark, 0, 'mutabakat: fark yok');
  var bozukOku = { sorgu: function (s) { return ck.sorgu(s).then(function (r) { var S0 = r.sonuclar[r.sonuclar.length - 1]; if (/, icerik FROM/.test(s)) S0.satirlar[0][S0.satirlar[0].length - 1] += ' '; return r; }); } };
  await reddet(PG.bildirimOku(bozukOku, 1), function (x) { return x.kod === 'ICERIK' && /içerik özeti tutmuyor/.test(x.message); }, 'gelirken değişen bildirim');
  // alındı ve işlendi: zamanı ve kullanıcıyı veritabanı yazar; ilk alan kalır
  var a1 = await PG.bildirimIsaret(ck, 1, 'alindi'); assert.deepStrictEqual([a1.no, a1.alan, !!a1.alindi, a1.islendi, a1.icerikVar], [1, 't_koordinasyon', true, null, true]);
  assert.strictEqual(await PG.bildirimIsaret(cm, 1, 'alindi'), null, 'ikinci kez alınmaz');
  var i1 = await PG.bildirimIsaret(cm, 1, 'islendi', 7); assert.deepStrictEqual([i1.isleyen, i1.islenen, i1.alan, i1.alindi, !!i1.islendi], ['t_mali', 7, 't_koordinasyon', a1.alindi, true]);
  await izinYok(co.sorgu('UPDATE dt.bolge_bildirim SET alindi = now()'), 'salt okur rol işaretleyemez');
  await ck.sorgu("UPDATE dt.bolge_bildirim SET alindi = TIMESTAMPTZ '2001-01-01', islenen = 99 WHERE bildirim_no = " + n2);
  assert.deepStrictEqual((await satirlar(b, "SELECT alindi > now() - interval '1 minute', alan, islendi, islenen FROM dt.bolge_bildirim WHERE bildirim_no = " + n2))[0], ['t', 't_koordinasyon', null, null], 'elle yazılan zaman ve işlendi olmadan yazılan sayı geçmez');
  var L1 = await PG.bildirimListe(c1, { bolge: 'OAN' }); assert.deepStrictEqual([L1.length, L1[0].alan, L1[0].isleyen, L1[0].islenen], [1, 't_koordinasyon', 't_mali', 7], 'bölge bildiriminin alındığını ve işlendiğini görür');
  // bölge başına son 3 bildirimin içeriği saklanır; öncekilerin künyesi kalır; başka bölgenin bildirimine dokunulmaz
  var mN = function (n) { return JSON.stringify({ tur: BK.BILDIRIM, n: n }); };
  var N = {}; for (var n = 3; n <= 6; n++) N[n] = (await PG.bildirimGonder(n % 2 ? c1 : c2, { bolge: 'OAN', metin: mN(n), olusturma: '2026-12-23T0' + n + ':00:00.000Z', ozet: { eslesme: n } })).no;
  assert.ok(n2 < N[3] && N[3] < N[4] && N[4] < N[5] && N[5] < N[6], 'numaralar gönderim sırasında artar');
  var Ls = await PG.bildirimListe(ck, { bolge: 'OAN' });
  assert.deepStrictEqual(Ls.map(function (z) { return [z.no, z.icerikVar, z.gonderen, z.ozet.eslesme]; }), [[N[6], true, 't_bolge2', 6], [N[5], true, 't_bolge1', 5], [N[4], true, 't_bolge2', 4], [N[3], false, 't_bolge1', 3], [1, false, 't_bolge1', bil.ozet.eslesme]]);
  assert.deepStrictEqual([Ls[4].md5, Ls[4].boyut, Ls[4].alan, Ls[4].isleyen, Ls[4].islenen, Ls[4].alindi], [g.md5, g.boyut, 't_koordinasyon', 't_mali', 7, a1.alindi], 'içeriği silinen bildirimin künyesi ve durumu yerinde');
  await reddet(PG.bildirimOku(ck, 1), function (x) { return /içeriği saklanmıyor \(bölgenin daha yeni 3 bildirimi var\)/.test(x.message); }, 'eski bildirim');
  assert.deepStrictEqual([(await PG.bildirimOku(ck, n2)).metin, (await PG.bildirimOku(c1, N[6])).metin, (await PG.bildirimOku(ck, N[4])).metin], [m2, mN(6), mN(4)]);
  var son = await PG.bildirimListe(ck, { son: true }); assert.deepStrictEqual(son.map(function (z) { return [z.bolge, z.no]; }), [['EGE', n2], ['OAN', N[6]]], 'her bölgenin en yeni bildirimi');
  assert.deepStrictEqual([(await PG.bildirimListe(ck, { son: true, bolge: 'OAN' })).map(function (z) { return z.no; }), (await nolar(ck, { limit: 2 })), await nolar(c1, { son: true })], [[N[6]], [N[6], N[5]], [N[6]]]);
  // denetim ve yetki yeniden kurulunca bildirimler yerinde
  assert.ok(/^TAMAM/.test((await satirlar(b, 'SELECT dt.yetki_kur()'))[0][0])); assert.strictEqual(await sayi(b, 'SELECT count(*) FROM dt.bolge_bildirim'), 6);
  assert.ok((await satirlar(b, 'SELECT sonuc FROM dt.denetim()')).every(function (z) { return z[0] === 'TAMAM'; }));
});

test('bölge kullanıcıları ve oturum: paketteki dosya 18 bölgenin kullanıcısını açar (şifresiz); program var olan kullanıcıyı bölgeye bağlar ve kaldırır; oturum bilgisi kullanıcının ne olduğunu söyler', async function () {
  var vt = await vtAc(), b = await bag(vt);
  var O0 = await PG.oturum(b); assert.deepStrictEqual([O0.kullanici, O0.ustun, O0.tam, O0.bolge, O0.kurulu, O0.model, O0.bolgeler], [S.kullanici, true, true, false, false, null, []], 'boş veritabanı');
  await PG.kur(M, b, {});
  var Ok = await PG.oturum(b); assert.deepStrictEqual([Ok.ustun, Ok.sahip, Ok.tam, Ok.bolge, Ok.kurulu, Ok.model, Ok.bolgeler], [true, true, true, false, true, 3, []]);
  // paketteki dosya: şifre yazmaz; yeniden çalıştırılabilir
  var dosya = PG.paket(M).filter(function (f) { return f.name === 'bolge_kullanicilari.sql'; })[0].data, yol = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'dtbk-')), 'bolge_kullanicilari.sql');
  assert.ok(!/PASSWORD\s+'/i.test(dosya) && /\\password dt_bolge_oan/.test(dosya) && (dosya.match(/CREATE ROLE dt_bolge_[a-z]{3} LOGIN;/g) || []).length === 18, 'şifre yazılmaz, 18 kullanıcı');
  assert.deepStrictEqual(PG.bolgeListe(M).map(function (z) { return z.kod; }), O.b.kod, 'bölgeler kaynağın BÖLGE sayfasından (KBM’ler ve Türkiye satırı değil)');
  fs.writeFileSync(yol, dosya, 'utf8');
  for (var tur = 0; tur < 2; tur++) { var r = S.psql(['-v', 'ON_ERROR_STOP=1', '-f', yol], vt); assert.strictEqual(r.kod, 0, r.hata.slice(0, 500)); }
  fs.rmSync(path.dirname(yol), { recursive: true, force: true });
  var KL = await PG.bolgeKullanicilar(b);
  assert.deepStrictEqual(KL, O.b.kod.map(function (k) { return { kullanici: 'dt_bolge_' + k.toLowerCase(), bolge: k, var: true, giris: true, rol: true }; }));
  assert.strictEqual(await sayi(b, "SELECT count(*) FROM pg_authid WHERE rolname LIKE 'dt\\_bolge\\_%' AND rolpassword IS NOT NULL"), 0, 'şifreyi BT verir');
  // BT şifreyi verince bölge bağlanır: yalnız kendi bölgesi
  await b.sorgu("ALTER ROLE dt_bolge_oan PASSWORD 'Parola-1'");
  var cb = await bag(vt, 'dt_bolge_oan', 'Parola-1'), Ob = await PG.oturum(cb), OA = O.b.kod.indexOf('OAN');
  assert.deepStrictEqual([Ob.kullanici, Ob.ustun, Ob.sahip, Ob.roller, Ob.tam, Ob.bolge, Ob.bolgeler, Ob.kurulu, Ob.model], ['dt_bolge_oan', false, false, ['dt_bolge'], false, true, ['OAN'], true, 3]);
  assert.strictEqual(await sayi(cb, 'SELECT count(*) FROM dt.eslesme'), O.bilgi(OA).anahtar.es.length);
  // programdan: var olmayan kullanıcı ya da bölge eklenmez (yarım iş kalmaz); var olan eklenir, kaldırılır
  await b.sorgu("CREATE ROLE k_yeni LOGIN PASSWORD 'Parola-1'; CREATE ROLE \"k Özel\"\"ad\" LOGIN PASSWORD 'Parola-1'");
  var e1 = await reddet(PG.bolgeKullaniciEkle(b, 'yok_boyle_biri', 'OAN'), function (x) { return x.kod === 'KULLANICI_YOK'; }, 'olmayan kullanıcı'); assert.strictEqual(e1.message, '“yok_boyle_biri” adlı veritabanı kullanıcısı yok');
  await reddet(PG.bolgeKullaniciEkle(b, 'k_yeni', 'XXX'), function (x) { return x.kod === '23503'; }, 'olmayan bölge');
  assert.deepStrictEqual([(await satirlar(b, "SELECT pg_has_role('k_yeni', 'dt_bolge', 'MEMBER')"))[0][0], b.durum], ['f', 'I'], 'tutmayan eklemede rol üyeliği de geri alınır');
  await reddet(PG.bolgeKullaniciEkle(b, ' ', 'OAN'), function (x) { return /gerekli/.test(x.message); }, 'boş ad');
  await PG.bolgeKullaniciEkle(b, 'k_yeni', 'EGE'); await PG.bolgeKullaniciEkle(b, ' k_yeni ', 'EGE'); await PG.bolgeKullaniciEkle(b, 'k_yeni', 'OAN'); await PG.bolgeKullaniciEkle(b, 'k Özel"ad', 'OAN');
  var cy = await bag(vt, 'k_yeni', 'Parola-1'), Oy = await PG.oturum(cy);
  assert.deepStrictEqual([Oy.bolge, Oy.tam, Oy.bolgeler.slice().sort(), (await PG.bolgeKullanicilar(b)).filter(function (z) { return /^k/.test(z.kullanici); }).map(function (z) { return z.kullanici + ':' + z.bolge; })], [true, false, ['EGE', 'OAN'], ['k_yeni:EGE', 'k Özel"ad:OAN', 'k_yeni:OAN']]);
  await PG.bolgeKullaniciSil(b, 'k_yeni', 'EGE');
  assert.deepStrictEqual([(await PG.oturum(cy)).bolgeler, (await satirlar(b, "SELECT pg_has_role('k_yeni', 'dt_bolge', 'MEMBER')"))[0][0]], [['OAN'], 't'], 'bir bölgesi kalan kullanıcı bölge kullanıcısı kalır');
  await PG.bolgeKullaniciSil(b, 'k_yeni', 'OAN'); await PG.bolgeKullaniciSil(b, 'k Özel"ad', 'OAN'); await PG.bolgeKullaniciSil(b, 'yok_boyle_biri', 'OAN');
  assert.deepStrictEqual((await satirlar(b, "SELECT pg_has_role('k_yeni', 'dt_bolge', 'MEMBER'), pg_has_role('k Özel\"ad', 'dt_bolge', 'MEMBER'), (SELECT count(*) FROM dt.yetki_bolge WHERE kullanici LIKE 'k%')"))[0], ['f', 'f', '0'], 'son bölgesi kalkan kullanıcının rolü de kalkar');
  var Oy2 = await PG.oturum(cy), Dy2 = await PG.durum(cy); assert.deepStrictEqual([Oy2.bolge, Oy2.tam, Oy2.roller, Oy2.model, Oy2.kurulu, Oy2.bolgeler], [false, false, [], null, true, []], 'rolü kalkan kullanıcı şemayı okuyamaz');
  assert.deepStrictEqual([Dy2.var, Dy2.yetkisiz, Dy2.kurulum, Dy2.kullanici, Dy2.veritabani, cy.durum], [true, true, undefined, 'k_yeni', vt, 'I'], 'kurulum var, kullanıcının yetkisi yok: hata değil, durum');
  await izinYok(cy.sorgu('SELECT count(*) FROM dt.bolge'), 'yetkisiz kullanıcı');
  var Dk = await PG.durum(b), Db = await PG.durum(cb); assert.deepStrictEqual([Dk.var, Dk.yetkisiz, Dk.kurulum.model_surumu, Db.var, Db.yetkisiz, Db.kurulum.model_surumu, Db.iz], [true, undefined, '3', true, undefined, '3', null], 'bölge kullanıcısı kurulumu okur, iz kaydını okuyamaz');
  // bölge kullanıcılarını yalnız kuran kullanıcı yönetir: bölge listeyi göremez; Koordinasyon görür ama ekleyemez
  await izinYok(PG.bolgeKullanicilar(cb), 'bölge listeyi göremez'); await izinYok(PG.bolgeKullaniciEkle(cb, 'k_yeni', 'OAN'), 'bölge kullanıcı ekleyemez');
  var ck = await bag(vt, 't_koordinasyon', 'Parola-1'), Oc = await PG.oturum(ck);
  assert.deepStrictEqual([Oc.tam, Oc.sahip, Oc.ustun, Oc.bolge, Oc.roller, (await PG.bolgeKullanicilar(ck)).length], [true, false, false, false, ['dt_koordinasyon'], 18]);
  await izinYok(PG.bolgeKullaniciEkle(ck, 'k_yeni', 'OAN'), 'Koordinasyon kullanıcı ekleyemez'); assert.strictEqual(ck.durum, 'I');
  assert.strictEqual((await satirlar(b, "SELECT pg_has_role('k_yeni', 'dt_bolge', 'MEMBER')"))[0][0], 'f');
  await b.sorgu('DROP ROLE k_yeni; DROP ROLE "k Özel""ad"');
});

/* ---- veritabanının yapısı: tablolar, sütunlar, kısıtlar, dizinler, politikalar, işlevler (gövdesi ve izinleri), tetikleyiciler, tablo ve sütun izinleri, açıklamalar ---- */
var yapi = async function (c) {
  var S0 = {
    tablo: "SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity, obj_description(c.oid) FROM pg_class c WHERE c.relnamespace = 'dt'::regnamespace AND c.relkind = 'r' ORDER BY 1",
    sutun: "SELECT table_name, ordinal_position, column_name, data_type, is_nullable, column_default, is_identity FROM information_schema.columns WHERE table_schema = 'dt' ORDER BY 1, 2",
    kisit: "SELECT conrelid::regclass::text, conname, contype, pg_get_constraintdef(oid) FROM pg_constraint WHERE connamespace = 'dt'::regnamespace AND contype <> 'n' ORDER BY 1, 2",
    dizin: "SELECT tablename, indexname, indexdef FROM pg_indexes WHERE schemaname = 'dt' ORDER BY 1, 2",
    politika: "SELECT tablename, policyname, permissive, cmd, roles::text, qual, with_check FROM pg_policies WHERE schemaname = 'dt' ORDER BY 1, 2",
    islev: "SELECT p.proname, pg_get_function_identity_arguments(p.oid), pg_get_function_result(p.oid), p.prosecdef, p.provolatile, p.proconfig::text, md5(p.prosrc), obj_description(p.oid), (SELECT string_agg(a.x, ',' ORDER BY a.x) FROM (SELECT (aclexplode(coalesce(p.proacl, acldefault('f', p.proowner)))).grantee::regrole::text || ':' || (aclexplode(coalesce(p.proacl, acldefault('f', p.proowner)))).privilege_type AS x) a WHERE a.x NOT LIKE " + PG.d(S.kullanici + ':%') + ") FROM pg_proc p WHERE p.pronamespace = 'dt'::regnamespace ORDER BY 1, 2",
    tetik: "SELECT c.relname, t.tgname, t.tgtype, t.tgenabled, p.proname FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_proc p ON p.oid = t.tgfoid WHERE c.relnamespace = 'dt'::regnamespace AND NOT t.tgisinternal ORDER BY 1, 2",
    izin: "SELECT table_name, grantee, privilege_type FROM information_schema.role_table_grants WHERE table_schema = 'dt' AND grantee LIKE 'dt\\_%' ORDER BY 1, 2, 3",
    sutunIzin: "SELECT table_name, column_name, grantee, privilege_type FROM information_schema.column_privileges p WHERE table_schema = 'dt' AND grantee LIKE 'dt\\_%' AND NOT EXISTS (SELECT 1 FROM information_schema.role_table_grants g WHERE g.table_schema = 'dt' AND g.table_name = p.table_name AND g.grantee = p.grantee AND g.privilege_type = p.privilege_type) ORDER BY 1, 2, 3, 4",
    sema: "SELECT nspacl::text ~ 'dt_bolge=U', nspacl::text ~ 'dt_genel=U', obj_description('dt'::regnamespace) FROM pg_namespace WHERE nspname = 'dt'",
    gorunum: "SELECT viewname, md5(definition) FROM pg_views WHERE schemaname = 'dt' ORDER BY 1"
  }, o = {};
  for (var k of Object.keys(S0)) o[k] = await satirlar(c, S0[k]);
  return o;
};

test('yükseltme (model 1 → 3): 1.0.110 ile kurulmuş veritabanı veriye dokunmadan bu modele gelir; sonuç yeni kurulumla aynıdır; yarıda kalan yükseltme geri alınır; psql dosyası aynı işi yapar', async function () {
  // yayımlanmış 1.0.110 sürümünün model üreticisi (tests/eski): model 1 kurulumu, o sürümün yazdığı SQL ile yapılır
  var yeniPG = global.PG; require('./eski/postgres-1.0.110.js'); var PG1 = global.PG; global.PG = yeniPG;
  assert.ok(PG1 !== PG && PG1.SURUM === 1 && PG.SURUM === 3 && global.PG === PG);
  var M1 = PG1.model(TR.K, { uygulama: '1.0.110' }), vt = await vtAc(), b = await bag(vt), D1 = await PG1.kur(M1, b, {});
  assert.ok(D1.denetim.every(function (z) { return z.sonuc === 'TAMAM'; }));
  var yok = "SELECT model_surumu, to_regclass('dt.bolge_bildirim') IS NULL, to_regclass('dt.kurulum_gecmis') IS NULL, (SELECT count(*) FROM pg_proc WHERE pronamespace = 'dt'::regnamespace AND proname LIKE 'b\\_%'), (SELECT relrowsecurity FROM pg_class WHERE oid = 'dt.kurye'::regclass) FROM dt.kurulum";
  assert.deepStrictEqual((await satirlar(b, yok))[0], ['1', 't', 't', '0', 'f'], 'model 1');
  // kullanılan bir veritabanı: bölge kullanıcıları, birimlerin yazdığı değişiklik (iz kaydıyla)
  await b.sorgu("INSERT INTO dt.yetki_bolge VALUES ('t_bolge1', 'OAN'), ('t_bolge2', 'OAN'), ('t_bolge2', 'EGE')");
  var ck = await bag(vt, 't_koordinasyon', 'Parola-1'), c1 = await bag(vt, 't_bolge1', 'Parola-1'), OA = O.b.kod.indexOf('OAN'), A = O.bilgi(OA).anahtar;
  await ck.sorgu("UPDATE dt.eslesme SET notlar = 'UYDURMA yükseltme öncesi not' WHERE dt_sira = 7");
  var tablolar = (await satirlar(b, 'SELECT tablo FROM dt.kurulum_tablo ORDER BY sira')).map(function (z) { return z[0]; }).concat(['iz', 'yetki_bolge', 'kurulum_tablo', 'kurulum_sutun', 'kurulum_iliski', 'kurulum_denetim', 'kaynak_sayfa', 'kaynak_kontrol']);
  var icerik = async function (c) { var o = {}; for (var t of tablolar) o[t] = (await satirlar(c, 'SELECT count(*), md5(coalesce(string_agg(x::text, chr(10) ORDER BY x::text), \'\')) FROM dt.' + t + ' x'))[0].join(' '); return o; };
  var kunyeSql = 'SELECT ' + (await satirlar(b, "SELECT string_agg(column_name, ', ' ORDER BY ordinal_position) FROM information_schema.columns WHERE table_schema = 'dt' AND table_name = 'kurulum' AND column_name NOT IN ('model_surumu', 'yetki')"))[0][0] + ' FROM dt.kurulum';
  var once = await icerik(b), onceKunye = (await satirlar(b, kunyeSql))[0], onceGorulen = await sayi(c1, 'SELECT count(*) FROM dt.eslesme');
  assert.ok(tablolar.length === 32 && onceGorulen > 0 && onceGorulen < A.es.length, 'model 1’de bölge yalnız sorumlu olduğu kayıtları görürdü: ' + onceGorulen + ' / ' + A.es.length);
  var O1 = await PG.oturum(c1); assert.deepStrictEqual([O1.model, O1.bolge, O1.bolgeler, O1.kurulu], [1, true, ['OAN'], true], 'bu sürüm model 1’i tanır');
  await reddet(PG.bildirimListe(c1), function (x) { return x.kod === '42P01'; }, 'model 1’de bildirim tablosu yok');
  // yarıda kalan yükseltme: hiçbir şey değişmez
  var yarim = { sorgu: function (q) { return b.sorgu(/kurulum_gecmis/.test(q) && /yetki_kur\(\)/.test(q) ? q + '\nSELECT 1 / 0;' : q); } };
  await reddet(PG.yukselt(yarim), function (x) { return x.kod === '22012'; }, 'yarıda kalan yükseltme');
  assert.deepStrictEqual([(await satirlar(b, yok))[0], b.durum, await icerik(b)], [['1', 't', 't', '0', 'f'], 'I', once], 'geri alındı');
  // yalnız kuran kullanıcı yükseltir
  await izinYok(PG.yukselt(c1), 'bölge yükseltemez'); await izinYok(PG.yukselt(ck), 'Koordinasyon rolü yükseltemez'); assert.deepStrictEqual([c1.durum, ck.durum, (await satirlar(b, yok))[0][0]], ['I', 'I', '1']);
  // yükseltme
  // o anda veri okuyan bir bağlantıyla kilitlenme. Okuyan kurye tablosunu okumuş, eşleşmeyi okuyacak; yükseltme eşleşmeyi kilitlemiş, kurye tablosunu bekliyor:
  // sunucu yükseltmeyi durdurur (40P01), işlem bütünüyle geri alınır, okuyan işini bitirir; yükseltme kendiliğinden yeniden denenir ve tamamlanır.
  // Sunucu, kilitlenmeyi bekleme süresi (deadlock_timeout) dolan bağlantıda arar ve o bağlantıyı durdurur. Kimin durdurulacağı makinenin hızına kalmasın diye
  // yükseltmenin bağlantısı 3 saniyede, okuyanınki çok sonra bakar: okuyanın araya girmesi için bolca süre vardır ve durdurulan hep yükseltmedir.
  var okuyan = await bag(vt), gozcu = await bag(vt); await b.sorgu("SET deadlock_timeout = '3s'"); await okuyan.sorgu("SET deadlock_timeout = '60s'");
  await okuyan.sorgu('BEGIN'); await okuyan.sorgu('LOCK TABLE dt.kurye IN ACCESS SHARE MODE');
  var yuk = PG.yukselt(b, { bekle: 150 }), yukSonuc = yuk.then(function (D) { return D; }, function (e) { return e; });
  for (var bek = 0; bek < 400 && !(await sayi(gozcu, "SELECT count(*) FROM pg_locks WHERE relation = 'dt.kurye'::regclass AND mode = 'AccessExclusiveLock' AND NOT granted")); bek++) await new Promise(function (r) { setTimeout(r, 25); });
  assert.ok(bek < 400, 'yükseltme kurye tablosunun kilidini bekliyor');
  assert.ok(await sayi(okuyan, 'SELECT count(*) FROM dt.eslesme') > 0, 'okuyan işini bitirdi'); await okuyan.sorgu('COMMIT');
  var Dy = await yukSonuc; assert.ok(!(Dy instanceof Error), 'yükseltme kilitlenmeden sonra yeniden denendi → ' + (Dy && Dy.kod + ' ' + Dy.message));
  assert.strictEqual(Dy.yukseltme.deneme, 2, 'ilk deneme kilitlendi ve geri alındı, ikincisi tamamlandı');
  await b.sorgu('RESET deadlock_timeout');
  assert.deepStrictEqual([Dy.yukseltme, Dy.var, Dy.kurulum.model_surumu, Dy.kurulum.yetki, b.durum], [{ eski: 1, yeni: 3, fark: 0, ilk: '', deneme: 2 }, true, '3', 'TAMAM: 7 rol, 12 tabloda satır güvenliği, bölge görünümü bölge dosyasıyla aynı', 'I']);
  assert.deepStrictEqual((await satirlar(b, yok))[0], ['3', 'f', 'f', '6', 't']);
  // T.C. Kimlik No tablosu boş kurulur; numaralar ayrıca yüklenir
  var Kd = await PG.kimlikDurum(b); assert.deepStrictEqual([Kd.var, Kd.okur, Kd.yazar, Kd.n, Kd.eski], [true, true, true, 0, []]);
  // veri yerinde: 24 tablonun, iz kaydının, bölge kullanıcılarının ve kurulum kayıtlarının her satırı aynı; künye aynı; denetim tutuyor
  assert.deepStrictEqual(await icerik(b), once, 'yükseltme veriye dokunmaz'); assert.deepStrictEqual((await satirlar(b, kunyeSql))[0], onceKunye);
  assert.ok((await satirlar(b, 'SELECT sonuc FROM dt.denetim()')).every(function (z) { return z[0] === 'TAMAM'; }));
  assert.strictEqual((await satirlar(b, 'SELECT notlar FROM dt.eslesme WHERE dt_sira = 7'))[0][0], 'UYDURMA yükseltme öncesi not');
  var gcm = await satirlar(b, 'SELECT olay, model_surumu, kullanici, uygulama, aciklama, zaman FROM dt.kurulum_gecmis ORDER BY gecmis_no');
  assert.deepStrictEqual(gcm.map(function (z) { return z.slice(0, 5); }), [['KURULUM', '1', S.kullanici, D1.kurulum.uygulama, 'UYDURMA.xlsx'], ['YÜKSELTME', '3', S.kullanici, 'Donor Takip', 'model 1 → 3: bölge görünümü, bölge bildirimi, T.C. Kimlik No tablosu']]);
  assert.deepStrictEqual([gcm[0][5], D1.kurulum.uygulama], [D1.kurulum.zaman, '1.0.110'], 'ilk kurulumun zamanı ve sürümü geçmişe taşındı');
  // yükseltilmiş veritabanında bölge: bölge dosyasındaki kayıtlar; dilim, bildirim çalışır (açık bağlantıda bile)
  for (var t of [['eslesme', 'eslesme_no', 'es'], ['urun_tasima', 'surec_no', 'mih'], ['gider', 'gider_no', 'mali'], ['bagisci', 'bagisci_no', 'bagisci'], ['hasta', 'hasta_kodu', 'hasta'], ['kurye', 'kurye', 'kurye']])
    assert.deepStrictEqual((await satirlar(c1, 'SELECT ' + t[1] + '::text FROM dt.' + t[0])).map(function (z) { return z[0]; }).sort(), A[t[2]].slice().sort(), 'yükseltmeden sonra ' + t[0]);
  var Dl = await PG.bolgeDilim(c1, {}); assert.deepStrictEqual([Dl.es.n, Dl.tamam, Dl.kurulum.model_surumu, Dl.kimlik], [A.es.length, 7, '3', { var: true, okur: true, n: 0, dolan: 0 }]);
  var gb = await PG.bildirimGonder(c1, { bolge: 'OAN', metin: JSON.stringify({ tur: BK.BILDIRIM, n: 1 }), olusturma: 'x', ozet: {} }); assert.deepStrictEqual([gb.no, gb.gonderen], [1, 't_bolge1']);
  assert.strictEqual((await PG.bildirimIsaret(ck, 1, 'alindi')).alan, 't_koordinasyon');
  // ikinci kez: zaten güncel
  var e2 = await reddet(PG.yukselt(b), function (x) { return x.kod === 'DT006'; }, 'ikinci yükseltme'); assert.ok(/zaten güncel \(model 3\)/.test(e2.message), e2.message); assert.strictEqual(b.durum, 'I');
  // sonuç yeni kurulumla aynı: tablolar, sütunlar, kısıtlar, dizinler, politikalar, işlevler (gövdesi ve izinleri), tetikleyiciler, tablo ve sütun izinleri, açıklamalar
  var vtY = await vtAc(), bY = await bag(vtY); await PG.kur(PG.model(TR.K, { uygulama: '1.0.110' }), bY, {});
  var Yu = await yapi(b), Yy = await yapi(bY);
  assert.ok(Yy.politika.length >= 24 && Yy.islev.length >= 22 && Yy.sutunIzin.length === 20 && Yy.tablo.filter(function (z) { return z[1] === 't'; }).length === 12, JSON.stringify([Yy.politika.length, Yy.islev.length, Yy.sutunIzin.length]));
  assert.deepStrictEqual(Yy.tetik.filter(function (z) { return z[0] === 'bagisci_kimlik'; }).map(function (z) { return z[1]; }), ['dt_kimlik_bosalt', 'dt_kimlik_degis', 'dt_kimlik_ekle', 'dt_kimlik_sil']);
  assert.deepStrictEqual(Yy.izin.filter(function (z) { return z[0] === 'bagisci_kimlik' && z[1] !== S.kullanici; }).map(function (z) { return z[1] + ' ' + z[2]; }), ['dt_bolge SELECT', 'dt_eslesme SELECT', 'dt_koordinasyon DELETE', 'dt_koordinasyon INSERT', 'dt_koordinasyon SELECT', 'dt_koordinasyon UPDATE', 'dt_mihmandarlik SELECT'], 'numarayı kim okur, kim yazar');
  Object.keys(Yy).forEach(function (k) { assert.deepStrictEqual(Yu[k], Yy[k], 'yükseltilmiş veritabanı yeni kurulumla aynı: ' + k); });
  // psql ile: 1.0.110 paketinden kurulmuş veritabanı, bu sürümün paketindeki yukselt.sql ile yükselir
  var vtP = await vtAc(), bP = await bag(vtP), dizin = fs.mkdtempSync(path.join(os.tmpdir(), 'dtyuk-')); fs.mkdirSync(path.join(dizin, 'sql'));
  PG1.paket(M1, {}).forEach(function (f) { fs.writeFileSync(path.join(dizin, f.name), f.data, 'utf8'); });
  var r1 = S.psql(['-f', path.join(dizin, 'kurulum.sql')], vtP); assert.strictEqual(r1.kod, 0, r1.hata.slice(0, 500)); assert.deepStrictEqual((await satirlar(bP, yok))[0], ['1', 't', 't', '0', 'f']);
  var onceP = await icerik(bP), yuk = PG.paket(M).filter(function (f) { return f.name === 'yukselt.sql'; })[0].data; fs.writeFileSync(path.join(dizin, 'yukselt.sql'), yuk, 'utf8');
  var r2_ = S.psql(['-f', path.join(dizin, 'yukselt.sql')], vtP); assert.strictEqual(r2_.kod, 0, r2_.hata.slice(0, 800));
  assert.ok(/Yükseltme tamamlandı/.test(r2_.cikti) && /YÜKSELTME/.test(r2_.cikti) && /model 1 → 3/.test(r2_.cikti) && /Denetim: \d+ kontrol, tutmayan 0/.test(r2_.cikti), r2_.cikti.slice(-600));
  assert.deepStrictEqual(await icerik(bP), onceP, 'psql ile yükseltme veriye dokunmaz');
  var Yp = await yapi(bP); Object.keys(Yy).forEach(function (k) { assert.deepStrictEqual(Yp[k], Yy[k], 'psql ile yükseltilmiş veritabanı yeni kurulumla aynı: ' + k); });
  var r3 = S.psql(['-f', path.join(dizin, 'yukselt.sql')], vtP); assert.ok(r3.kod !== 0 && /zaten güncel \(model 3\)/.test(r3.hata), r3.hata.slice(0, 300));
  assert.strictEqual(await sayi(bP, 'SELECT count(*) FROM dt.kurulum_gecmis'), 2, 'ikinci çalıştırma iz bırakmaz');
  // kurulu olmayan veritabanında yükseltme dosyası durur
  var vtB = await vtAc(), r4 = S.psql(['-f', path.join(dizin, 'yukselt.sql')], vtB); assert.ok(r4.kod !== 0, 'boş veritabanı'); fs.rmSync(dizin, { recursive: true, force: true });
  await reddet(PG.yukselt(await bag(vtB)), function (x) { return x.kod === '3F000' || x.kod === '42P01'; }, 'kurulum yok');
});

test('T.C. Kimlik No: kısıtlı tabloda; numara veritabanında da denetlenir; Koordinasyon yükler ve kaldırır, yükleme geri okunarak doğrulanır; Eşleşme ve Mihmandarlık okur; rapor, Mali İşler ve Genel okuyamaz; bölge yalnız kendi bağışçılarınınkini görür (18 bölge); yeniden kurulumda taşınır', async function () {
  var vt = await vtAc(), b = await bag(vt), beklenen = Md.don.filter(function (d) { return d.tc; }).map(function (d) { return [d.no, d.tc]; }), N = beklenen.length, i;
  var tablo = function (c) { return satirlar(c, 'SELECT k.bagisci_no, k.tc_kimlik_no FROM dt.bagisci_kimlik k JOIN dt.bagisci x ON x.bagisci_no = k.bagisci_no ORDER BY x.dt_sira'); };
  var gecmis = async function () { return (await satirlar(b, "SELECT kullanici, aciklama FROM dt.kurulum_gecmis WHERE olay = 'T.C. KİMLİK NO' ORDER BY gecmis_no")).map(function (z) { return z.join(': '); }); };
  // 1. numarasız kurulum: tablo kurulur, boştur; denetimde satırı yoktur
  var D0 = await PG.kur(M, b, { kimlik: false });
  assert.deepStrictEqual([D0.kimlik, await sayi(b, 'SELECT count(*) FROM dt.bagisci_kimlik'), D0.denetim.filter(function (z) { return /KİMLİK/.test(z.ad); }).length, D0.denetim.every(function (z) { return z.sonuc === 'TAMAM'; })], [0, 0, 0, true]);
  var Kd = await PG.kimlikDurum(b); assert.deepStrictEqual(Kd, { var: true, okur: true, yazar: true, siler: true, n: 0, son: null, yazan: null, eski: [] });
  // 2. numara denetimi veritabanında: uygulamadaki kuralla (TK.sorun) aynı sonuç
  var ornek = beklenen.slice(0, 40).map(function (z) { return z[1]; }), bozuk = [];
  ornek.forEach(function (t) { bozuk.push(t.slice(0, 10) + ((+t[10] + 1) % 10), t.slice(0, 9) + ((+t[9] + 1) % 10) + t[10], t.slice(0, 10), t + '1', '0' + t.slice(1), t.slice(0, 5) + 'a' + t.slice(6), ' ' + t, t.slice(0, 4) + ((+t[4] + 3) % 10) + t.slice(5)); });
  var hepsi = ornek.concat(bozuk, ['', '00000000000', '11111111110', '12345678901', '10000000146', '99999999990', '١٢٣٤٥٦٧٨٩٠١']);
  var vtS = (await satirlar(b, 'SELECT ' + hepsi.map(function (t) { return 'dt.tckn_gecerli(' + PG.d(t) + ')'; }).join(', ')))[0], gecerli = 0;
  hepsi.forEach(function (t, k) { var uyg = /^[0-9]{11}$/.test(t) && TK.sorun(t) === ''; if (uyg) gecerli++; assert.strictEqual(vtS[k], uyg ? 't' : 'f', JSON.stringify(t)); });
  assert.ok(gecerli >= 41 && gecerli < hepsi.length / 2, gecerli + ' / ' + hepsi.length); assert.strictEqual((await satirlar(b, 'SELECT dt.tckn_gecerli(NULL)'))[0][0], null);
  await reddet(b.sorgu('INSERT INTO dt.bagisci_kimlik (bagisci_no, tc_kimlik_no) VALUES (' + PG.d(beklenen[0][0]) + ", '12345678901')"), function (e) { return e.kod === '23514'; }, 'kurala uymayan numara');
  await reddet(b.sorgu("INSERT INTO dt.bagisci_kimlik (bagisci_no, tc_kimlik_no) VALUES ('T00YOKBOYLEBIRI', " + PG.d(beklenen[0][1]) + ')'), function (e) { return e.kod === '23503'; }, 'kartı olmayan bağışçı');
  // 3. Koordinasyon yükler: önce plan (yazmaz), sonra yükleme; kartı veritabanında olmayan numara atlanır ve sayılır; yazılan geri okunur
  var ck = await bag(vt, 't_koordinasyon', 'Parola-1'), L = PG.kimlikSatirlar(TR.K.bagisci), fazla = L.concat([['T00YOKBOYLEBIRI', beklenen[1][1]]]);
  assert.deepStrictEqual(L, beklenen, 'cihazdaki kart tablosundan satırlar');
  assert.deepStrictEqual(await PG.kimlikPlan(ck, fazla), { gelen: N + 1, kartli: N, kartsiz: 1, yeni: N, degisen: 0, ayni: 0, gecersiz: 0, once: 0 });
  assert.strictEqual(await sayi(b, 'SELECT count(*) FROM dt.bagisci_kimlik'), 0, 'plan yazmaz');
  assert.deepStrictEqual(await PG.kimlikYukle(ck, fazla), { gelen: N + 1, kartli: N, kartsiz: 1, yeni: N, degisen: 0, ayni: 0, gecersiz: 0, once: 0, yazilan: N, sonra: N }); assert.strictEqual(ck.durum, 'I');
  assert.deepStrictEqual(await tablo(b), beklenen);
  assert.deepStrictEqual((await satirlar(b, 'SELECT DISTINCT yazan FROM dt.bagisci_kimlik')), [['t_koordinasyon']]);
  var Kd1 = await PG.kimlikDurum(ck); assert.deepStrictEqual([Kd1.n, Kd1.yazan, /^20\d\d-/.test(Kd1.son), Kd1.yazar, Kd1.siler], [N, 't_koordinasyon', true, true, true]);
  // aynı numaralar yeniden: hiçbir satır yazılmaz; biri değişince yalnız o yazılır (aynı numara iki bağışçıda olabilir: iki numarayla kayıtlı kişi)
  var zamanSql = 'SELECT bagisci_no, zaman FROM dt.bagisci_kimlik ORDER BY 1', zamanlar = await satirlar(b, zamanSql), Y2 = await PG.kimlikYukle(ck, L);
  assert.deepStrictEqual([Y2.yeni, Y2.degisen, Y2.ayni, Y2.yazilan, Y2.once, Y2.sonra], [0, 0, N, 0, N, N]); assert.deepStrictEqual(await satirlar(b, zamanSql), zamanlar, 'aynı numara yeniden yazılmaz');
  var L2 = L.map(function (z) { return z.slice(); }); L2[3][1] = beklenen[4][1];
  var Y3 = await PG.kimlikYukle(ck, L2); assert.deepStrictEqual([Y3.yeni, Y3.degisen, Y3.ayni, Y3.yazilan], [0, 1, N - 1, 1]);
  assert.strictEqual((await satirlar(b, 'SELECT tc_kimlik_no FROM dt.bagisci_kimlik WHERE bagisci_no = ' + PG.d(L[3][0])))[0][0], beklenen[4][1]);
  var Y4 = await PG.kimlikYukle(b, L); assert.deepStrictEqual([Y4.degisen, Y4.yazilan, (await satirlar(b, 'SELECT yazan FROM dt.bagisci_kimlik WHERE bagisci_no = ' + PG.d(L[3][0])))[0][0]], [1, 1, S.kullanici], 'kuran kullanıcı da yazar');
  // gönderilenlerden biri kurala uymuyorsa hiçbiri yazılmaz
  var Lb = L.slice(0, 6).map(function (z) { return z.slice(); }); Lb[2][1] = '12345678901';
  await b.sorgu('DELETE FROM dt.bagisci_kimlik WHERE bagisci_no IN (' + Lb.map(function (z) { return PG.d(z[0]); }).join(', ') + ')');
  assert.strictEqual((await PG.kimlikPlan(ck, Lb)).gecersiz, 1);
  var eG = await reddet(PG.kimlikYukle(ck, Lb), function (e) { return e.kod === 'KIMLIK_GECERSIZ'; }, 'kurala uymayan numara yüklenmez'); assert.deepStrictEqual([ck.durum, await sayi(b, 'SELECT count(*) FROM dt.bagisci_kimlik')], ['I', N - 6]);
  assert.ok(/^1 numara T\.C\. Kimlik No kuralına uymuyor: hiçbiri yazılmadı/.test(eG.message) && !/\d{11}/.test(eG.message + (eG.ayrinti || '') + (eG.nerede || '')), eG.message);
  // yazılan, geri okununca tutmuyorsa (yolda değişmişse) yükleme geri alınır
  var eB = await reddet(PG.kimlikYukle(Object.assign(bozan(ck, /bagisci_kimlik k JOIN/, function (t) { var n = t.indexOf('\t') + 3; return t.slice(0, n) + (t[n] === '5' ? '6' : '5') + t.slice(n + 1); }), { kopyaYaz: function (q, P) { return ck.kopyaYaz(q, P); } }), L), function (e) { return e.kod === 'ICERIK'; }, 'geri okuma tutmuyor');
  assert.ok(/geri okununca tutmadı/.test(eB.message) && !/\d{11}/.test(eB.message), eB.message); assert.deepStrictEqual([ck.durum, await sayi(b, 'SELECT count(*) FROM dt.bagisci_kimlik')], ['I', N - 6]);
  await reddet(PG.kimlikYukle(ck, []), function (e) { return e.kod === 'KIMLIK_BOS'; }, 'boş liste');
  // numaralar SQL metnine girmez (sunucunun sorgu günlüğüne düşmez): COPY ile geçici tabloya gider; hata ayrıntısında da satır içeriği kalmaz
  var sqller = [], izleyen = { sorgu: function (q) { sqller.push(q); return ck.sorgu(q); }, kopyaYaz: function (q, P) { sqller.push(q); return ck.kopyaYaz(q, P); }, kopyaOku: function (q) { sqller.push(q); return ck.kopyaOku(q); } };
  await PG.kimlikPlan(izleyen, L); await PG.kimlikYukle(izleyen, L); assert.deepStrictEqual(await tablo(b), beklenen);
  var sqlMetin = sqller.join('\n'); assert.ok(sqller.length >= 12 && /COPY pg_temp\.dt_kimlik_gelen \(no, tc\) FROM STDIN/.test(sqlMetin) && /ON COMMIT DROP/.test(sqlMetin) && !/\d{11}/.test(sqlMetin) && beklenen.every(function (z) { return sqlMetin.indexOf(z[0]) < 0; }), 'sorgu metinlerinde numara ve bağışçı no yok');
  assert.strictEqual(await sayi(ck, "SELECT count(*) FROM pg_class WHERE relname = 'dt_kimlik_gelen'"), 0, 'geçici tablo işlemle birlikte silinir');
  var eK = await reddet(b.kopyaYaz('COPY dt.bagisci_kimlik (bagisci_no, tc_kimlik_no) FROM STDIN', [beklenen[0][0] + '\t12345678901\n']), function (e) { return e.kod === '23514' || e.kod === '23505'; }, 'doğrudan COPY');
  assert.ok(/12345678901|Failing row|COPY bagisci_kimlik/.test((eK.ayrinti || '') + (eK.nerede || '')), 'sunucunun ham hatası satır içeriği taşır: uygulama bu yüzden ayrıntıyı gizler ve kurala uymayanı önceden ayıklar');
  // geçmiş: kim, kaç numara (numaranın kendisi hiçbir kayıtta yok); iz kaydı bu tabloyu izlemez
  assert.deepStrictEqual(await gecmis(), ['t_koordinasyon: ' + N + ' numara eklendi', 't_koordinasyon: 1 numara değişti', S.kullanici + ': 1 numara değişti', S.kullanici + ': 6 numara silindi', 't_koordinasyon: 6 numara eklendi']);
  assert.deepStrictEqual([await sayi(b, "SELECT count(*) FROM dt.iz WHERE tablo = 'bagisci_kimlik'"), await sayi(b, "SELECT count(*) FROM dt.kurulum_gecmis WHERE aciklama ~ '[0-9]{9}'"), await sayi(b, "SELECT count(*) FROM dt.kurulum_denetim WHERE beklenen ~ '^[0-9]{11}$' OR bulunan ~ '^[0-9]{11}$'")], [0, 0, 0]);
  // okunan numaralar karta yazılır; veritabanında numarası olmayan kartın cihazdaki numarası kalır
  var Zk = await PG.kimlikOku(ck), Tk = Object.assign({}, TR.K.bagisci); delete Tk.tc;
  assert.deepStrictEqual([Zk.ok, Zk.n, Zk.vtN, Zk.md5 === Zk.vtMd5, Zk.harita.size, PG.kimlikDoldur(Tk, Zk.harita), Tk.tc], [true, N, N, true, N, N, TR.K.bagisci.tc]);
  var Tk2 = Object.assign({}, TR.K.bagisci, { tc: TR.K.bagisci.tc.map(function (t) { return t ? '' : 'CİHAZDAKİ'; }) }), bosVardi = Tk2.tc.filter(Boolean).length;
  assert.deepStrictEqual([PG.kimlikDoldur(Tk2, Zk.harita), Tk2.tc.filter(function (t) { return t === 'CİHAZDAKİ'; }).length, bosVardi > 0], [N, bosVardi, true]);
  // 4. kim okur, kim okuyamaz
  for (var r of ['eslesme', 'mihmandarlik']) {
    var cr = await bag(vt, 't_' + r, 'Parola-1'), Kr = await PG.kimlikDurum(cr);
    assert.deepStrictEqual([await sayi(cr, 'SELECT count(*) FROM dt.bagisci_kimlik'), Kr.okur, Kr.yazar, Kr.siler, Kr.n, (await PG.kimlikOku(cr)).harita.size], [N, true, false, false, N, N], r + ' okur');
    await izinYok(cr.sorgu('DELETE FROM dt.bagisci_kimlik'), r + ' silemez'); await izinYok(cr.sorgu("UPDATE dt.bagisci_kimlik SET tc_kimlik_no = '10000000146'"), r + ' yazamaz'); await izinYok(PG.kimlikYukle(cr, L.slice(0, 2)), r + ' yükleyemez'); await izinYok(PG.kimlikSil(cr), r + ' kaldıramaz');
    assert.strictEqual(cr.durum, 'I'); await cr.kapat();
  }
  for (var rx of ['okur', 'mali', 'genel']) {
    var cx = await bag(vt, 't_' + rx, 'Parola-1'), Kx = await PG.kimlikDurum(cx), Zx = await PG.kimlikOku(cx);
    await izinYok(cx.sorgu('SELECT count(*) FROM dt.bagisci_kimlik'), rx + ' okuyamaz'); await izinYok(cx.sorgu('SELECT tc_kimlik_no FROM dt.bagisci_kimlik LIMIT 1'), rx + ' okuyamaz');
    assert.deepStrictEqual([Kx.var, Kx.okur, Kx.yazar, Kx.siler, Kx.n, Zx.okur, Zx.n, Zx.harita.size, cx.durum], [true, false, false, false, null, false, 0, 0, 'I'], rx + ' okuyamaz');
    await izinYok(PG.kimlikPlan(cx, L.slice(0, 2)), rx + ' plan soramaz'); await cx.kapat();
  }
  await izinYok(ck.sorgu('TRUNCATE dt.bagisci_kimlik'), 'Koordinasyon boşaltamaz (silme sayılarak yapılır)');
  // 5. bölge: yalnız kartını gördüğü bağışçıların numarası; bölge dosyasının BAĞIŞÇI sayfasındaki numaralarla aynı küme (18 bölge)
  var tcNo = {}, gorTop = 0; beklenen.forEach(function (z) { tcNo[z[0]] = z[1]; });
  for (i = 0; i < 18; i++) {
    await PG.bolgeKullaniciEkle(b, 'd_b' + i, O.b.kod[i]);
    var c = await bag(vt, 'd_b' + i, 'Parola-1'), A = O.bilgi(i).anahtar, bek = A.bagisci.filter(function (no) { return tcNo[no]; }).map(function (no) { return no + '|' + tcNo[no]; }).sort(), ad = O.b.ad[i];
    assert.deepStrictEqual((await satirlar(c, "SELECT bagisci_no || '|' || tc_kimlik_no FROM dt.bagisci_kimlik")).map(function (z) { return z[0]; }).sort(), bek, ad + ': görülen numaralar');
    var Z = await PG.kimlikOku(c); assert.deepStrictEqual([Z.var, Z.okur, Z.yazar, Z.siler, Z.ok, Z.n, Z.vtN, Z.harita.size, c.durum], [true, true, false, false, true, bek.length, bek.length, bek.length, 'I'], ad);
    var Vb = await VK.oku(await X.openWorkbook(O.bolge(i)), { dosya: 'bölge.xlsx', zaman: 1, al: { bagisci: true } });
    assert.deepStrictEqual(PG.kimlikSatirlar(Vb.bagisci).map(function (z) { return z.join('|'); }).sort(), bek, ad + ': bölge dosyasındaki numaralar');
    await izinYok(c.sorgu('DELETE FROM dt.bagisci_kimlik'), 'bölge silemez'); await izinYok(PG.kimlikYukle(c, L.slice(0, 2)), 'bölge yükleyemez');
    gorTop += bek.length; await c.kapat();
  }
  assert.ok(gorTop > N, 'bir bağışçının numarasını, kartını gören her bölge görür: ' + gorTop + ' / ' + N);
  var c0 = await bag(vt, 't_bolge0', 'Parola-1'); assert.strictEqual(await sayi(c0, 'SELECT count(*) FROM dt.bagisci_kimlik'), 0, 'bölgesi tanımsız bölge kullanıcısı numara görmez'); await c0.kapat();
  // 6. yeniden kurulum: kaynaktan gelen numara geçerlidir; kaynakta numarası olmayan bağışçının önceki kurulumdaki numarası taşınır (zamanı ve yazanıyla)
  var K2 = Object.assign({}, TR.K, { bagisci: Object.assign({}, TR.K.bagisci, { tc: TR.K.bagisci.tc.slice() }) }), bosalan = [];
  for (i = 0; i < K2.bagisci.n && bosalan.length < 3; i++) if (K2.bagisci.tc[i]) { bosalan.push(i); K2.bagisci.tc[i] = ''; }
  var M2 = PG.model(K2, { uygulama: 'test', zaman: 2 }); assert.deepStrictEqual(M2.kimlik, beklenen.slice(3));
  await b.sorgu('UPDATE dt.bagisci_kimlik SET tc_kimlik_no = ' + PG.d(beklenen[9][1]) + ' WHERE bagisci_no = ' + PG.d(beklenen[8][0]));   // veritabanındaki farklı: kaynaktaki geçerli olacak
  var ilkUcSql = 'SELECT bagisci_no, tc_kimlik_no, zaman, yazan FROM dt.bagisci_kimlik WHERE bagisci_no IN (' + beklenen.slice(0, 3).map(function (z) { return PG.d(z[0]); }).join(', ') + ') ORDER BY 1', ilkUc = await satirlar(b, ilkUcSql);
  var D2 = await PG.kur(M2, b, { yenile: true }), eskiSema = D2.kurulum.onceki_sema;
  assert.deepStrictEqual([D2.kimlik, D2.denetim.filter(function (z) { return z.ad === 'T.C. KİMLİK NO: satır sayısı'; }).map(function (z) { return [z.beklenen, z.bulunan, z.sonuc]; })], [N - 3, [[String(N - 3), String(N - 3), 'TAMAM']]]);
  assert.deepStrictEqual(await tablo(b), beklenen, 'kaynaktan gelenler ve taşınanlar: her numara yerinde, kaynaktaki geçerli');
  assert.deepStrictEqual(await satirlar(b, ilkUcSql), ilkUc, 'taşınan numaranın zamanı ve yazanı korunur');
  var g6 = await gecmis(); assert.deepStrictEqual([g6[0], g6[g6.length - 1], g6.length], [S.kullanici + ': ' + (N - 3) + ' numara eklendi', S.kullanici + ': 3 numara önceki kurulumdan taşındı', 8], 'bu kurulumun yüklediği, önceki kurulumun geçmişi, taşınanlar');
  assert.strictEqual(await sayi(b, 'SELECT count(*) FROM ' + eskiSema + '.bagisci_kimlik'), N, 'saklanan eski şemadaki tablo yerinde');
  // 7. kaldırma: Koordinasyon kendi kurulumundakileri kaldırır; saklanan eski şemadakine yetkisi yetmez. Kuran kullanıcı ikisini de kaldırır
  var Ke = await PG.kimlikDurum(ck), Kb = await PG.kimlikDurum(b);
  assert.deepStrictEqual([Ke.eski, Kb.eski, Ke.n], [[{ sema: eskiSema, okur: false, siler: false, n: null }], [{ sema: eskiSema, okur: true, siler: true, n: N }], N]);
  var S1 = await PG.kimlikSil(ck); assert.deepStrictEqual([S1, await sayi(b, 'SELECT count(*) FROM dt.bagisci_kimlik'), await sayi(b, 'SELECT count(*) FROM ' + eskiSema + '.bagisci_kimlik'), ck.durum], [{ n: N, eski: [], kalan: [eskiSema] }, 0, N, 'I']);
  var cb = await bag(vt, 'd_b3', 'Parola-1'); assert.strictEqual(await sayi(cb, 'SELECT count(*) FROM dt.bagisci_kimlik'), 0, 'kaldırılınca bölge de görmez'); await cb.kapat();
  await PG.kimlikYukle(b, L);
  var S2 = await PG.kimlikSil(b); assert.deepStrictEqual([S2, await sayi(b, 'SELECT count(*) FROM dt.bagisci_kimlik'), await sayi(b, 'SELECT count(*) FROM ' + eskiSema + '.bagisci_kimlik')], [{ n: N, eski: [{ sema: eskiSema, n: N }], kalan: [] }, 0, 0]);
  assert.deepStrictEqual((await gecmis()).slice(-4), ['t_koordinasyon: ' + N + ' numara silindi', S.kullanici + ': ' + N + ' numara eklendi', S.kullanici + ': ' + N + ' numara silindi', S.kullanici + ': ' + N + ' numara saklanan eski şemalardan silindi']);
  assert.deepStrictEqual(await PG.kimlikSil(b), { n: 0, eski: [{ sema: eskiSema, n: 0 }], kalan: [] }, 'boş tabloda kaldırma: iş yok, hata yok');
  // 8. numarasız yeniden kurulum: yeni tabloya ne yüklenir ne taşınır
  await PG.kimlikYukle(b, L);
  var D3 = await PG.kur(M, b, { yenile: true, kimlik: false }); assert.deepStrictEqual([D3.kimlik, await sayi(b, 'SELECT count(*) FROM dt.bagisci_kimlik'), await sayi(b, 'SELECT count(*) FROM ' + D3.kurulum.onceki_sema + '.bagisci_kimlik')], [0, 0, N]);
  // kimlik tablosu olmayan (eski modeldeki) veritabanında: durum okunur, yükleme açık bir hatayla durur
  var vtB = await vtAc(), bB = await bag(vtB), Kyok = await reddet(PG.kimlikDurum(bB), function () { return true; }, 'kurulum yok');
  assert.ok(Kyok, 'kurulumu olmayan veritabanında durum sorulmaz (uygulama önce PG.durum’a bakar)');  // kurulumda kurala uymayan numara (uygulama ayıklar; yine de olursa): kurulumun tamamı geri alınır, hata ayrıntısında satır içeriği kalmaz
  var Mb = PG.model(TR.K, { uygulama: 'test', zaman: 3 }); Mb.kimlik = Mb.kimlik.slice(); Mb.kimlik[5] = [Mb.kimlik[5][0], '12345678901'];
  var eKur = await reddet(PG.kur(Mb, bB, {}), function (e) { return e.kod === '23514'; }, 'kurulumda kurala uymayan numara');
  assert.deepStrictEqual([eKur.ayrinti, eKur.nerede, /12345678901/.test(eKur.message), (await PG.durum(bB)).var, bB.durum], ['', '', false, false, 'I'], 'kurulum geri alındı; iletide numara yok');
});

test('yükseltme (model 2 → 3): 1.0.113 ile kurulmuş veritabanına T.C. Kimlik No tablosu eklenir; veri, bölge kullanıcıları ve bildirimler yerinde; sonuç yeni kurulumla aynı; bölgenin damgası değişmez; numaralar yüklenince bölgeye ulaşır; psql dosyası aynı işi yapar', async function () {
  // yayımlanmış 1.0.113 sürümünün model üreticisi (tests/eski; 1.0.117’ye kadar aynı): model 2 kurulumu o sürümün yazdığı SQL ile yapılır
  var yeniPG = global.PG; require('./eski/postgres-1.0.113.js'); var PG2 = global.PG; global.PG = yeniPG;
  assert.ok(PG2 !== PG && PG2.SURUM === 2 && PG.SURUM === 3 && global.PG === PG);
  var Mo = PG2.model(TR.K, { uygulama: '1.0.113' }), vt = await vtAc(), b = await bag(vt), D1 = await PG2.kur(Mo, b, {}), OA = O.b.kod.indexOf('OAN'), A = O.bilgi(OA).anahtar;
  assert.ok(D1.denetim.every(function (z) { return z.sonuc === 'TAMAM'; }) && Mo.kimlik === undefined, 'model 2: numara modele girmezdi');
  var yok = "SELECT model_surumu, to_regclass('dt.bagisci_kimlik') IS NULL, to_regprocedure('dt.tckn_gecerli(text)') IS NULL, (SELECT count(*) FROM pg_class WHERE relnamespace = 'dt'::regnamespace AND relkind = 'r' AND relrowsecurity) FROM dt.kurulum";
  assert.deepStrictEqual((await satirlar(b, yok))[0], ['2', 't', 't', '11'], 'model 2');
  // kullanılan bir veritabanı: bölge kullanıcısı, birimin yazdığı değişiklik (iz kaydıyla), alınmış bir bölge bildirimi
  await PG2.bolgeKullaniciEkle(b, 'd_b' + OA, 'OAN');
  var ck = await bag(vt, 't_koordinasyon', 'Parola-1'), c1 = await bag(vt, 'd_b' + OA, 'Parola-1');
  await ck.sorgu("UPDATE dt.eslesme SET notlar = 'UYDURMA yükseltme öncesi not' WHERE dt_sira = 9");
  var gb = await PG2.bildirimGonder(c1, { bolge: 'OAN', metin: JSON.stringify({ tur: BK.BILDIRIM, n: 1 }), olusturma: 'x', ozet: { eslesme: 2 } }); await PG2.bildirimIsaret(ck, gb.no, 'alindi');
  var tablolar = (await satirlar(b, 'SELECT tablo FROM dt.kurulum_tablo ORDER BY sira')).map(function (z) { return z[0]; }).concat(['iz', 'yetki_bolge', 'bolge_bildirim', 'kurulum_tablo', 'kurulum_sutun', 'kurulum_iliski', 'kurulum_denetim', 'kaynak_sayfa', 'kaynak_kontrol']);
  var icerik = async function (c) { var o = {}; for (var t of tablolar) o[t] = (await satirlar(c, 'SELECT count(*), md5(coalesce(string_agg(x::text, chr(10) ORDER BY x::text), \'\')) FROM dt.' + t + ' x'))[0].join(' '); return o; };
  var once = await icerik(b), DlOnce = await PG2.bolgeDilim(c1, {}), gcmOnce = await satirlar(b, 'SELECT olay, model_surumu, aciklama FROM dt.kurulum_gecmis ORDER BY gecmis_no');
  assert.deepStrictEqual([tablolar.length, DlOnce.tamam, DlOnce.es.n, gcmOnce.length], [33, 6, A.es.length, 1]);
  // bu sürüm model 2 veritabanını tanır: bölge verisini alır (numarasız), kimlik tablosu yok der; yükleme açık bir hatayla durur
  var Dl2 = await PG.bolgeDilim(c1, {}), Kd2 = await PG.kimlikDurum(b);
  assert.deepStrictEqual([Dl2.tamam, Dl2.damga, Dl2.kimlik, Dl2.bagisci.tc, Kd2.var, (await PG.bolgeDamga(c1, Dl2.damgaTablolar)).damga], [6, DlOnce.damga, { var: false, okur: false, n: 0, dolan: 0 }, undefined, false, DlOnce.damga], 'model 2 veritabanında bölge: numarasız, damga eski sürümdekiyle aynı');
  var L = PG.kimlikSatirlar(TR.K.bagisci), N = L.length;
  var eY = await reddet(PG.kimlikYukle(b, L), function (x) { return x.kod === 'KIMLIK_YOK'; }, 'model 2’de yükleme'); assert.ok(/önce veritabanını güncelleyin \(model 3\)/.test(eY.message), eY.message);
  // yalnız kuran kullanıcı yükseltir
  await izinYok(PG.yukselt(c1), 'bölge yükseltemez'); await izinYok(PG.yukselt(ck), 'Koordinasyon rolü yükseltemez');
  // otomatik bakımla (autovacuum) yarış. Bakım bir tabloyu işlerken yükseltme o tablonun kilidini bekler, bakım bitince sürer. İzinler tablo kilitlenmeden
  // verilseydi bakım katalog satırı için yükseltmeyi, yükseltme de kilit için bakımı beklerdi: sunucu birini “kilitlenme” (40P01) diye durdururdu.
  var yk = PG.yetki(M), ilkIzin = yk.indexOf('GRANT SELECT ON ALL TABLES'), sonKilit = yk.lastIndexOf('ENABLE ROW LEVEL SECURITY');
  assert.ok(ilkIzin > 0 && sonKilit > 0 && sonKilit < ilkIzin && (yk.match(/ENABLE ROW LEVEL SECURITY/g) || []).length === 12, 'satır güvenliği açılan 12 tablo izinlerden önce kilitlenir');
  var cx = await bag(vt); await cx.sorgu('BEGIN'); await cx.sorgu('LOCK TABLE dt.eslesme IN SHARE UPDATE EXCLUSIVE MODE');   // bakımın tabloda tuttuğu kilit
  var bitti = false, bekleyen = PG.yukselt(b); bekleyen.then(function () { bitti = true; }, function () { bitti = true; });
  await new Promise(function (r) { setTimeout(r, 1600); });   // sunucunun kilitlenme denetimi süresinden (1 sn) uzun
  assert.strictEqual(bitti, false, 'yükseltme tablonun kilidini bekliyor: yarıda kesilmedi');
  await cx.sorgu('GRANT SELECT ON dt.eslesme TO dt_okur'); await cx.sorgu('COMMIT');   // bakımın tablonun katalog satırını güncellemesi gibi: yükseltme o satıra henüz dokunmadı, beklenmez
  var Dy = await bekleyen; assert.strictEqual(Dy.yukseltme.deneme, 1, 'bakımı bekleyen yükseltme ilk denemede tamamlandı');
  assert.deepStrictEqual([Dy.yukseltme, Dy.kurulum.model_surumu, Dy.kurulum.yetki, b.durum], [{ eski: 2, yeni: 3, fark: 0, ilk: '', deneme: 1 }, '3', 'TAMAM: 7 rol, 12 tabloda satır güvenliği, bölge görünümü bölge dosyasıyla aynı', 'I']);
  assert.deepStrictEqual((await satirlar(b, yok))[0], ['3', 'f', 'f', '12']);
  // veri yerinde: 24 tablo, iz kaydı, bölge kullanıcıları, bildirimler, kurulum kayıtları satır satır aynı; denetim tutuyor; geçmişe bir satır eklendi
  assert.deepStrictEqual(await icerik(b), once, 'yükseltme veriye dokunmaz'); assert.ok((await satirlar(b, 'SELECT sonuc FROM dt.denetim()')).every(function (z) { return z[0] === 'TAMAM'; }));
  assert.deepStrictEqual(await satirlar(b, 'SELECT olay, model_surumu, aciklama FROM dt.kurulum_gecmis ORDER BY gecmis_no'), gcmOnce.concat([['YÜKSELTME', '3', 'model 2 → 3: T.C. Kimlik No tablosu']]));
  // sonuç yeni kurulumla aynı yapıda (numarasız yeni kurulum: tablolar boş kimlik tablosuyla)
  var vtY = await vtAc(), bY = await bag(vtY); await PG.kur(PG.model(TR.K, { uygulama: '1.0.113' }), bY, { kimlik: false });
  var Yu = await yapi(b), Yy = await yapi(bY); Object.keys(Yy).forEach(function (k) { assert.deepStrictEqual(Yu[k], Yy[k], 'yükseltilmiş veritabanı yeni kurulumla aynı: ' + k); });
  // yükseltme bölgede “yeni veri var” dedirtmez: tablo boşken bölgenin damgası öncekiyle aynı; açık bağlantı da çalışır
  var Dl3 = await PG.bolgeDilim(c1, {}), Kd3 = await PG.kimlikDurum(b);
  assert.deepStrictEqual([Dl3.tamam, Dl3.damga, Dl3.kimlik, Dl3.kurulum.model_surumu, (await PG.bolgeDamga(c1, DlOnce.damgaTablolar)).damga, Kd3.var, Kd3.n], [7, DlOnce.damga, { var: true, okur: true, n: 0, dolan: 0 }, '3', DlOnce.damga, true, 0]);
  // eski program (1.0.113–1.0.117) model 3 veritabanını okuyabilir: kimlik tablosunu görmez, kayıtları aynen alır (program yine de güncelleme ister)
  var DlEski = await PG2.bolgeDilim(c1, {}); assert.deepStrictEqual([DlEski.tamam, DlEski.damga, DlEski.kurulum.model_surumu], [6, DlOnce.damga, '3']);
  // numaralar yüklenir: Koordinasyon rolü yükler; bölgenin damgası değişir (“yeni veri var”), yeni dilim numaraları getirir, paket bölge dosyasındakiyle aynı olur
  var Y = await PG.kimlikYukle(ck, L); assert.deepStrictEqual([Y.yeni, Y.kartsiz, Y.sonra], [N, 0, N]);
  var dYeni = await PG.bolgeDamga(c1, DlOnce.damgaTablolar), Dl4 = await PG.bolgeDilim(c1, {}), tcBek = A.bagisci.filter(function (no) { return L.some(function (z) { return z[0] === no; }); }).length;
  assert.ok(dYeni.damga !== DlOnce.damga && Dl4.damga === dYeni.damga && tcBek > 3, 'numaralar yüklenince damga değişir');
  assert.deepStrictEqual([Dl4.kimlik, dYeni.kimlik], [{ var: true, okur: true, n: tcBek, dolan: tcBek }, { var: true, okur: true, n: tcBek }]);
  var sayac = 0, opt = function (kisi) { sayac = 0; return { today: BUGUN, uid: function () { return 'k' + (++sayac); }, surum: 'test', zaman: '2026-12-22T10:00:00.000Z', kisi: kisi }; };
  var Vb = await VK.oku(await X.openWorkbook(O.bolge(OA)), { dosya: 'bölge.xlsx', zaman: 1 }), Pv = sadePaket(BK.kur({ es: Dl4.es, mih: Dl4.mih, mali: Dl4.mali }, OA, opt(Dl4.bagisci))), Pd = sadePaket(BK.kur({ es: Vb.es, mih: Vb.mih, mali: Vb.mali }, OA, opt(Vb.bagisci)));
  assert.deepStrictEqual(Pv, Pd, 'yükseltilmiş veritabanından kurulan bölge paketi, T.C. Kimlik No dâhil bölge dosyasından kurulanla aynı'); assert.ok(Pv.tc > 3, Pv.tc + ' eşleşme kaydında numara');
  assert.deepStrictEqual(await icerik(b), once, 'numara yüklemek kaynağın tablolarına dokunmaz');
  // ikinci kez: zaten güncel
  var e2 = await reddet(PG.yukselt(b), function (x) { return x.kod === 'DT006'; }, 'ikinci yükseltme'); assert.ok(/zaten güncel \(model 3\)/.test(e2.message), e2.message);
  // psql ile: 1.0.113 paketinden kurulmuş veritabanı, bu sürümün paketindeki yukselt.sql ile yükselir
  var vtP = await vtAc(), bP = await bag(vtP), dizin = fs.mkdtempSync(path.join(os.tmpdir(), 'dtyuk3-')); fs.mkdirSync(path.join(dizin, 'sql'));
  PG2.paket(Mo, {}).forEach(function (f) { fs.writeFileSync(path.join(dizin, f.name), f.data, 'utf8'); });
  var r1 = S.psql(['-f', path.join(dizin, 'kurulum.sql')], vtP); assert.strictEqual(r1.kod, 0, r1.hata.slice(0, 500)); assert.deepStrictEqual((await satirlar(bP, yok))[0], ['2', 't', 't', '11']);
  var onceP = await icerik(bP); fs.writeFileSync(path.join(dizin, 'yukselt.sql'), PG.paket(M).filter(function (f) { return f.name === 'yukselt.sql'; })[0].data, 'utf8');
  var r2_ = S.psql(['-f', path.join(dizin, 'yukselt.sql')], vtP); assert.strictEqual(r2_.kod, 0, r2_.hata.slice(0, 800));
  assert.ok(/Yükseltme tamamlandı/.test(r2_.cikti) && /model 2 → 3: T\.C\. Kimlik No tablosu/.test(r2_.cikti) && /Denetim: \d+ kontrol, tutmayan 0/.test(r2_.cikti), r2_.cikti.slice(-600));
  assert.deepStrictEqual(await icerik(bP), onceP, 'psql ile yükseltme veriye dokunmaz');
  var Yp = await yapi(bP); Object.keys(Yy).forEach(function (k) { assert.deepStrictEqual(Yp[k], Yy[k], 'psql ile yükseltilmiş veritabanı yeni kurulumla aynı: ' + k); });
  fs.rmSync(dizin, { recursive: true, force: true });
});

(async function () {
  S = await Sunucu.baslat({ tls: false });
  if (!S) {
    if (process.env.DT_PG_YOK === '1') { console.log('PostgreSQL modeli (postgres.js) testleri: ATLANDI (PostgreSQL kurulu değil, DT_PG_YOK=1)'); process.exit(0); }
    console.log('PostgreSQL bulunamadı: bu test gerçek sunucu ister (yol: PGBIN ya da DT_PGBIN). Bilerek atlamak için DT_PG_YOK=1.'); process.exit(1);
  }
  console.log('  sunucu: ' + S.surum);
  kok = await pg.baglan({ sunucu: S.sunucu, port: S.port, kullanici: S.kullanici, sifre: S.sifre, veritabani: 'postgres', tls: 'kapali' });
  for (var t of testler) {
    var t0 = Date.now();
    try { await t[1](); gecen++; console.log('  ✓ ' + t[0] + ' (' + (Date.now() - t0) + ' ms)'); } catch (e) { console.log('  ✗ ' + t[0] + '\n    ' + ((e && e.stack) || e) + (e && e.ayrinti ? '\n    ayrıntı: ' + e.ayrinti : '') + (e && e.nerede ? '\n    nerede: ' + String(e.nerede).slice(0, 400) : '')); }
    // testin açtığı bağlantılar kapanır (sunucunun bağlantı sınırı dar); testlerin paylaştığı ilk kurulumun bağlantısı açık kalır
    for (var a of acik.splice(0)) { if (a === b1) { acik.push(a); continue; } try { await a.kapat(); } catch (e2) { /* kapalı */ } }
  }
  for (var c of acik) { try { await c.kapat(); } catch (e) { /* kapalı */ } }
  try { await kok.kapat(); } catch (e) { /* kapalı */ }
  S.durdur();
  console.log('PostgreSQL modeli (postgres.js) testleri: ' + gecen + ' / ' + testler.length + ' geçti');
  process.exit(gecen === testler.length ? 0 : 1);
})();
