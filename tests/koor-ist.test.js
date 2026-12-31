'use strict';
/* Koordinasyon birimlerinin istatistikleri (js/koor-ist.js) ve günlük işi (js/koor-is.js) testleri. UYDURMA dosyalar (tests/gm-ornek.js).
 * Beklenen sayılar uygulamanın hesabından bağımsız çıkarılır: Excel sayfasının satırları doğrudan okunur ve düz sayımla toplanır.
 * Çalıştırma: node tests/koor-ist.test.js */
const assert = require('assert'), path = require('path');
global.window = global;
const W = path.join(__dirname, '../app/src/main/assets/www/js');
['defaults', 'logic', 'tckn', 'xlsx-io', 'xlsx-tablo', 'harcama', 'yemekkart', 'eslesme', 'mesai', 'pdf-font', 'pdf-rapor', 'rapor', 'gm', 'koor-tablo', 'koor-es', 'koor-mih', 'koor-mali', 'koor-is', 'koor-ist', 'koor-ist-mih', 'grafik'].forEach((f) => require(path.join(W, f + '.js')));
const { DT, XLSXIO: X, GM, KT, KE, KM, KF, KI, KIS, RP, KGR } = global;
const BUGUN = DT.serial(2026, 12, 17), O = require('./gm-ornek.js')(DT, X, BUGUN);
let n = 0; const t = (ad, f) => Promise.resolve().then(f).then(() => { n++; console.log('✓ ' + ad); }, (e) => { console.error('✗ ' + ad + '\n  ' + (e.stack || e)); process.exitCode = 1; });
const yakin = (a, b, m) => assert.ok(Math.abs(a - b) < 0.01, (m || '') + ' ' + a + ' ≠ ' + b);

// sayfayı satır nesnelerine çevirir (başlık satırındaki adlarla) — gm.js kullanılmaz
async function satirlar(buf, sayfa, bas) {
  const wb = await X.openWorkbook(buf); let H = null; const L = [];
  await wb.eachRow(sayfa, { maxRow: 5000, maxCol: 60 }, (r, c) => { if (!H) { if (Object.values(c).indexOf(bas) >= 0) H = Object.assign({}, c); return; } const o = {}; Object.keys(H).forEach((k) => { if (o[H[k]] === undefined) o[H[k]] = c[k]; }); L.push(o); });
  return L;
}
const BOL = (v) => { const s = String(v || '').replace(/ (KHBM|BKM|GVM)$/, ''); if (!s) return -1; if (s === 'KAN HİZMETLERİ') return 18; if (s === 'GÜNEY BATI') return O.bolge.indexOf('GÜNEY BATI ANADOLU'); return O.bolge.indexOf(s); };
// uydurma dosyadaki bölge adı → GM bölge sırası (gösterilen ad üzerinden)
const gmSira = {}; O.bolge.forEach((b, i) => { gmSira[i] = GM.bolgeIdx(b); });
const B = (v) => { const i = BOL(v); return i === 18 ? 18 : i < 0 ? 19 : gmSira[i]; };
const P = (s) => (typeof s === 'number' ? DT.parts(s) : null);
const uyar = (s, y, m) => { const p = P(s); return !!p && (!y || p.y === y) && (!m || p.m === m); };
const SECIM = [[2026, 0], [2026, 11], [2026, 2], [2025, 0], [2025, 7], [0, 3], [0, 0]];

(async () => {
  const depo = GM.bos(), T = {};
  for (const a of ['es', 'mih', 'mali']) { depo[a] = (await GM.oku(O[a], { dosya: a + '.xlsx' })).veri; T[a] = await KT.oku(await X.openWorkbook(O[a]), a, {}); }
  const ES = (await satirlar(O.es, 'ANA TABLO', 'Bağışçı Unit No')).filter((r) => r['Bağışçı Unit No']), MH = (await satirlar(O.mih, 'URUN_TASIMA', 'T00 BARKOD')).filter((r) => r['T00 BARKOD']), GD = (await satirlar(O.mali, 'GİDER', 'BÖLGE')).filter((r) => r['BÖLGE'] && typeof r['TUTAR'] === 'number');
  assert.deepStrictEqual([ES.length, MH.length, GD.length], [540, 216, 360]);
  const hes = (tur, k, y, m, b, o) => KI.hesapla(depo, tur, k, Object.assign({ y, m, b, T: T[tur] }, o), BUGUN);
  const kp = (r, l) => r.kpi.filter((z) => z.l === l)[0].v, sut = (t, ad) => t.cols.findIndex((c) => c.t === ad), topS = (a) => a.reduce((x, y) => x + (y || 0), 0);
  const esB = (r) => (r['Devir Durumu'] === 'Devir' ? B(r['Devir Yapılan KHBM']) : B(r['Bağışta Bulunulan KHBM']));

  await t('dönem: yıl, ay, her yılın ayı, bütün yıllar; süren dönem öncekiyle aynı güne kadar karşılaştırılır', () => {
    assert.strictEqual(KI.donem(2026, 11).ad, 'Kasım 2026'); assert.strictEqual(KI.donem(2026, 11).kip, 'gun'); assert.strictEqual(KI.donem(2026, 0).kip, 'ay'); assert.strictEqual(KI.donem(0, 3).kip, 'yil'); assert.ok(KI.donem('', '').tum);
    const o = KI.onceki(KI.donem(2026, 0), BUGUN); assert.ok(o.uyar(20251217) && !o.uyar(20251218) && o.uyar(20250101) && !o.uyar(20241231));
    const a = KI.onceki(KI.donem(2026, 12), BUGUN); assert.ok(a.y === 2026 && a.m === 11 && a.uyar(20261117) && !a.uyar(20261118));
    const c = KI.onceki(KI.donem(2026, 1), BUGUN); assert.ok(c.y === 2025 && c.m === 12 && c.uyar(20251231)); assert.strictEqual(KI.onceki(KI.donem(0, 5), BUGUN), null);
  });
  await t('eşleşme göstergeleri Excel satırlarından düz sayımla aynı (7 dönem, Türkiye ve bir bölge)', () => {
    for (const [y, m] of SECIM) for (const b of ['', gmSira[4]]) {
      const L = ES.filter((r) => b === '' || esB(r) === b), D = L.filter((r) => uyar(r['Talep Tarihi'], y, m)), r = hes('es', 'kpi', y, m, b), ad = y + '/' + m + '/' + b, say = (f) => D.filter(f).length;
      assert.strictEqual(kp(r, 'Eşleşme talebi'), D.length, ad);
      assert.strictEqual(kp(r, 'Numune alımı'), L.filter((z) => z['Konfirmasyon Numunesi Durumu'] === 'Alındı' && uyar(z['Konfirmasyon Numunesi Alım Tarihi'], y, m)).length, ad);
      assert.strictEqual(kp(r, 'DTL’ye teslim'), L.filter((z) => uyar(z['Konfirmasyon Numunesi Teslim Tarihi'], y, m)).length, ad);
      assert.strictEqual(kp(r, 'Nakil'), say((z) => z['Durum Nedenleri'] === 'Nakil'), ad); assert.strictEqual(kp(r, 'Vazgeçme ve iptal'), say((z) => /Vazgeçti|İptal/.test(z['Durum Nedenleri'] || '')), ad);
      const s = D.filter((z) => z['Konfirmasyon Numunesi Durumu'] === 'Alındı').map((z) => z['Konfirmasyon Numunesi Alım Tarihi'] - z['Talep Tarihi']); if (s.length) yakin(kp(r, 'Talepten numuneye'), topS(s) / s.length, ad); else assert.strictEqual(kp(r, 'Talepten numuneye'), null);
    }
  });
  await t('mihmandarlık göstergeleri Excel satırlarından düz sayımla aynı', () => {
    for (const [y, m] of SECIM) for (const b of ['', gmSira[3]]) {
      const L = MH.filter((r) => b === '' || B(r['SÜRECİ TAKİP EDEN KHBM']) === b), r = hes('mih', 'kpi', y, m, b), ad = y + '/' + m + '/' + b, U = (s) => uyar(s, y, m) || (!y && !m && typeof s === 'number');
      assert.strictEqual(kp(r, 'Mihmandarlık talebi'), L.filter((z) => U(z['TALEBİN GELDİĞİ TARİH'])).length, ad); assert.strictEqual(kp(r, 'Sağlık kontrolü'), L.filter((z) => z['SK GİDİLDİ Mİ?'] === 'EVET' && U(z['SON SK TARİHİ'])).length, ad);
      assert.strictEqual(kp(r, 'Hücresel ürün toplama'), L.filter((z) => z['TOPLAMA DURUMU'] === 'TOPLANDI' && U(z['ÜRÜN TAŞIMA TARİHİ'])).length, ad);
      assert.strictEqual(kp(r, 'Toplama iptali'), L.filter((z) => z['ÜRÜN TOPLAMA ERTELEME/İPTAL'] === 'İPTAL' && z['TOPLAMA DURUMU'] !== 'TOPLANDI' && U(z['ÜRÜN TOPLAMA TARİHİ'])).length, ad);
      assert.strictEqual(kp(r, 'Teslim edilen taşıma'), MH.filter((z) => (b === '' || B(z['BÖLGE ADI']) === b) && z['TESLİM DURUMU'] === 'TESLİM EDİLDİ' && U(z['TESLİM TARİHİ'])).length, ad);
    }
  });
  await t('gider göstergeleri, fonksiyonlar ve bağışçı sayısı AY sütununa göre düz toplamla aynı', () => {
    for (const [y, m] of SECIM) for (const b of ['', gmSira[6]]) {
      const L = GD.filter((r) => (b === '' || B(r['BÖLGE']) === b) && (!y || P(r['TARİH']).y === y) && (!m || r['AY'] === m)), r = hes('mali', 'kpi', y, m, b), u = (f) => topS(L.filter(f).map((z) => z['TUTAR'])), ad = y + '/' + m + '/' + b;
      yakin(kp(r, 'Toplam gider'), u(() => true), ad); yakin(kp(r, 'Kazanım'), u((z) => z['FONKSİYON'] === 'KAZANIM'), ad); yakin(kp(r, 'Ürün taşıma'), u((z) => z['FONKSİYON'] === 'ÜRÜN TAŞIMA'), ad);
      yakin(kp(r, 'Bağışçı gideri'), u((z) => z['KİŞİ'] === 'BAĞIŞÇI'), ad); const k = new Set(L.filter((z) => z['KİŞİ'] === 'BAĞIŞÇI').map((z) => z['BAĞIŞÇI İSMİ'])); if (k.size) yakin(kp(r, 'Bağışçı başına'), u((z) => z['KİŞİ'] === 'BAĞIŞÇI') / k.size, ad);
    }
  });
  await t('gösterge, dönem toplamı ve Aylık Gider sayfası (KF) ile Türkiye Geneli (GM.model) aynı sayıyı verir', () => {
    for (let m = 1; m <= 12; m++) { yakin(kp(hes('mali', 'kpi', 2026, m, ''), 'Toplam gider'), KF.ay(T.mali, 2026, m).toplam, 'KF ' + m); }
    const G = GM.model(depo, DT.serial(2026, 1, 1), DT.serial(2026, 12, 31), BUGUN); assert.strictEqual(kp(hes('es', 'kpi', 2026, 0, ''), 'Eşleşme talebi'), G.es.T.talep); assert.strictEqual(kp(hes('mih', 'kpi', 2026, 0, ''), 'Hücresel ürün toplama'), G.mih.T.top); yakin(kp(hes('mali', 'kpi', 2026, 0, ''), 'Toplam gider'), G.mali.T.toplam);
    const N = GM.model(depo, null, null, BUGUN); assert.strictEqual(kp(hes('es', 'kpi', 0, 0, ''), 'Hâlâ bekleyen'), N.es.T.bekleyen);
    KI.birimYil(depo, 2026, BUGUN).forEach((a, i) => { const q = N.birim.ay[i]; ['yi', 'yd', 'mb', 'kz'].forEach((k) => assert.strictEqual(a[k], q[k], k + i)); ['tasBirim', 'mihBirim', 'kazBirim', 'nakilBasi'].forEach((k) => (q[k] == null ? assert.strictEqual(a[k], null) : yakin(a[k], q[k], k + i))); });
  });
  await t('zaman tabloları: günler ayı, aylar yılı, yıllar bütünü verir; her dilim Excel sayımıyla aynı', () => {
    const g = hes('es', 'akis', 2026, 11, '').t[0]; assert.strictEqual(g.rows.length, 30); assert.strictEqual(g.cols[0].t, 'Gün'); g.rows.forEach((r, i) => assert.strictEqual(r[1], ES.filter((z) => z['Talep Tarihi'] === DT.serial(2026, 11, i + 1)).length));
    const a = hes('es', 'akis', 2026, 0, '').t[0]; assert.strictEqual(a.rows.length, 12); a.rows.forEach((r, i) => assert.strictEqual(r[1] || 0, ES.filter((z) => uyar(z['Talep Tarihi'], 2026, i + 1)).length)); assert.strictEqual(a.rows[10][1], topS(g.rows.map((r) => r[1])));
    const y = hes('es', 'akis', 0, 0, '').t[0]; assert.deepStrictEqual(y.rows.map((r) => r[0]), ['2024', '2025', '2026']); assert.strictEqual(y.tot[1], 540); const k = hes('es', 'akis', 0, 11, '').t[0]; assert.strictEqual(k.rows[2][1], a.rows[10][1]); assert.strictEqual(k.rows[2][0], 'Kasım 2026');
    const f = hes('mali', 'akis', 2026, 5, '').t[0]; f.rows.forEach((r, i) => yakin(r[r.length - 1], topS(GD.filter((z) => z['TARİH'] === DT.serial(2026, 5, i + 1)).map((z) => z['TUTAR'])), 'gün ' + (i + 1)));
  });
  await t('ay seçilince grafik haftalıdır ve tabloyla aynı toplamı verir; gelecek aylar boş kalır', () => {
    const r = hes('es', 'akis', 2026, 11, ''); assert.strictEqual(r.g[0].tip, 'sutun'); assert.deepStrictEqual(r.g[0].et, ['1–7', '8–14', '15–21', '22–28', '29–30']); r.g[0].se.forEach((s, q) => assert.strictEqual(topS(s.v), r.t[0].tot[q + 1]));
    const erken = KI.hesapla(depo, 'es', 'akis', { y: 2026, m: 0 }, DT.serial(2026, 6, 10)); assert.strictEqual(erken.t[0].rows[4][1] != null, true);
    const bosAy = hes('mali', 'akis', 2026, 0, '').t[0].rows[11]; assert.strictEqual(bosAy[1], 0);   // aralık sürüyor: kayıt yoksa 0
  });
  await t('karşılaştırma: üç yılın ayları, süren yılda toplam değişimi aynı güne kadar', () => {
    const r = hes('es', 'gecen', 2026, 0, '', { olcu: 'talep' }), tb = r.t[0]; assert.deepStrictEqual(tb.cols.map((c) => c.t), ['Ay', '2024', '2025', '2026', 'Değişim']);
    tb.rows.forEach((q, i) => [2024, 2025, 2026].forEach((y, j) => assert.strictEqual(q[j + 1] || 0, ES.filter((z) => uyar(z['Talep Tarihi'], y, i + 1)).length))); assert.strictEqual(tb.rows[11][4], null);
    const g = ES.filter((z) => P(z['Talep Tarihi']).y === 2025 && z['Talep Tarihi'] <= DT.serial(2025, 12, 17)).length; yakin(tb.tot[4], (tb.tot[3] - g) / g);
    const ay = hes('mih', 'gecen', 2026, 5, '', { olcu: 'talep' }).t[0]; assert.deepStrictEqual(ay.rows.map((q) => q[0]), ['Mayıs 2025', 'Mayıs 2026']);
  });
  await t('bölge karneleri: satırlar Türkiye toplamını verir, her bölge Excel sayımıyla aynı', () => {
    for (let [y, m] of [[2026, 0], [2025, 7], [0, 0]]) {
      const k = hes('es', 'karne', y, m, gmSira[2]).t[0]; k.rows.forEach((r, i) => assert.strictEqual(r[1], ES.filter((z) => esB(z) === k.kod[i] && uyar(z['Talep Tarihi'], y, m)).length)); assert.strictEqual(topS(k.rows.map((r) => r[1])), k.tot[1]);
      const c = hes('mali', 'karne', y === 2025 ? 2026 : y, m, '').t[0]; if (y === 2025) y = 2026; c.rows.forEach((r, i) => yakin(r[1], topS(GD.filter((z) => B(z['BÖLGE']) === c.kod[i] && (!y || P(z['TARİH']).y === y) && (!m || z['AY'] === m)).map((z) => z['TUTAR'])), c.kod[i] + ''));
    }
    ['es', 'mih', 'mali'].forEach((tur) => { const r = hes(tur, 'bolgeAy', 2026, 0, '').t[0]; r.rows.forEach((q) => yakin(topS(q.slice(1, 13)), q[13])); yakin(topS(r.rows.map((q) => q[13])), r.tot[13]); });
  });
  await t('nedenler, kalemler, süre ve bekleyen dökümleri dönem toplamını verir', () => {
    const v = hes('es', 'vazNeden', 2026, 0, '', { olcu: 'talep' }).t[0]; assert.strictEqual(v.tot[1], kp(hes('es', 'kpi', 2026, 0, ''), 'Vazgeçme ve iptal'));
    const kap = hes('es', 'vazNeden', 2026, 0, '', { olcu: 'kap' }).t[0].tot[1] + hes('es', 'inakNeden', 2026, 0, '', { olcu: 'kap' }).t[0].tot[1]; assert.strictEqual(kap, KE.devam(T.es, BUGUN, { yil: 2026 }).n);   // Devam Etmeyenler listesiyle aynı
    const kl = hes('mali', 'kalem', 2026, 11, '', { olcu: '1' }).t[0]; yakin(kl.tot[1], topS(GD.filter((z) => z['AY'] === 11 && z['FONKSİYON'] === 'MİHMANDARLIK').map((z) => z['TUTAR'])));
    const bk = hes('es', 'bekBolge', 0, 0, '').t[0]; assert.strictEqual(bk.tot[4], KE.bekleyen(T.es, BUGUN, {}).toplam); assert.strictEqual(hes('es', 'son', 2025, 0, '').t[0].tot[1], ES.filter((z) => P(z['Talep Tarihi']).y === 2025).length);
    const sd = hes('mih', 'sureDag', 2026, 0, '').t[0]; assert.strictEqual(sd.tot[1], kp(hes('mih', 'kpi', 2026, 0, ''), 'Hücresel ürün toplama'));
  });
  await t('personele göre taşıma: görev sayıları Excel’deki 1. ve 2. kuryeyle aynı; tablo yoksa kart çıkmaz', () => {
    const r = hes('mih', 'personel', 2026, 0, '').t[0], S0 = {}; MH.forEach((z) => { if (z['TESLİM DURUMU'] === 'TESLİM EDİLDİ' && uyar(z['TESLİM TARİHİ'], 2026, 0)) ['1. KURYE', '2. KURYE (TESLİM EDEN)'].forEach((k) => { S0[z[k]] = (S0[z[k]] || 0) + 1; }); });
    assert.strictEqual(r.rows.length, Object.keys(S0).length); r.rows.forEach((q) => assert.strictEqual(q[2], S0[q[0].toLocaleUpperCase('tr-TR')], q[0])); assert.ok(!KI.kartlar('mih', 'tasima', null).some((c) => c.k === 'personel') && KI.kartlar('mih', 'tasima', T.mih).some((c) => c.k === 'personel'));
  });
  await t('bütün kartlar bütün seçimlerde hesaplanır: sütun sayısı tutar, geçersiz sayı yok', () => {
    let say = 0;
    for (const tur of ['es', 'mih', 'mali']) for (const c of KI.kartlar(tur, null, T[tur])) for (const [y, m] of SECIM.concat([[2027, 1], [2019, 0]])) for (const b of ['', 7, 18]) for (const o of (typeof c.olcu === 'function' ? hes(tur, c, y, m, b).olculer.slice(0, 3) : c.olcu) || [['']]) {
      const r = hes(tur, c, y, m, b, { olcu: o[0] }); say++; if (r.bos) continue; assert.ok(r.kpi || r.t.length, c.k);
      r.t.forEach((tb) => { tb.rows.concat(tb.tot ? [tb.tot] : []).forEach((q) => { assert.strictEqual(q.length, tb.cols.length, tur + ' ' + c.k); q.forEach((v) => assert.ok(v !== undefined && (typeof v !== 'number' || isFinite(v)), tur + ' ' + c.k + ' ' + JSON.stringify(q))); }); if (tb.kod) assert.strictEqual(tb.kod.length, tb.rows.length); });
      r.g.forEach((g) => (g.se && g.et ? g.se.forEach((s) => assert.strictEqual(s.v.length, g.et.length, c.k)) : assert.ok(g.rows || g.tip === 'takvim', c.k)));
    }
    assert.ok(say > 1500);
  });
  await t('hiçbir kartta “undefined” ya da NaN yazmaz; karşılaştırma sütunu dönemin adını taşır', () => {
    for (const tur of ['es', 'mih', 'mali']) for (const c of KI.kartlar(tur, null, T[tur])) for (const [y, m] of SECIM.concat([[2026, 12], [2025, 1]])) {
      const r = hes(tur, c, y, m, ''), bak = (o, yol) => { if (typeof o === 'string') assert.ok(!/undefined|NaN/.test(o), c.k + ' ' + yol + ': ' + o); else if (Array.isArray(o)) o.forEach((x, i) => bak(x, yol + '.' + i)); else if (o && typeof o === 'object') Object.keys(o).forEach((k) => bak(o[k], yol + '.' + k)); }; ['kpi', 't', 'g', 'not', 'olculer'].forEach((k) => bak(r[k], k));
    }
    assert.deepStrictEqual(hes('mih', 'ek', 2026, 0, '').t[0].cols.map((c) => c.t), ['Gösterge', '2026', '2025 (aynı güne kadar)', 'Değişim']); assert.deepStrictEqual(hes('mih', 'ek', 2025, 7, '').t[0].cols.map((c) => c.t), ['Gösterge', 'Temmuz 2025', 'Haziran 2025', 'Değişim']);
  });
  await t('hücresel ürün toplama: başlığın altında DLİ, Periferik ve Kemik iliği; ürün türü kartı aynı sayıları verir', () => {
    const TD = MH.filter((z) => z['TOPLAMA DURUMU'] === 'TOPLANDI' && uyar(z['ÜRÜN TAŞIMA TARİHİ'], 2026, 0)), n3 = (f) => TD.filter(f).length, kem = n3((z) => z['YÖNTEM'] === 'KEMİK İLİĞİ'), k = hes('mih', 'kpi', 2026, 0, '').kpi.filter((z) => z.l === 'Hücresel ürün toplama')[0];
    assert.strictEqual(k.alt, 'DLİ 0 · Periferik ' + (TD.length - kem) + ' · Kemik iliği ' + kem); const u = hes('mih', 'urun', 2026, 0, ''); assert.deepStrictEqual(u.t[0].rows.map((r) => [r[0], r[1], r[4]]), [['DLİ', 0, 0], ['Periferik', TD.length - kem, n3((z) => z['YÖNTEM'] !== 'KEMİK İLİĞİ' && z['YURT İÇİ/DIŞI'] === 'YURT DIŞI')], ['Kemik iliği', kem, n3((z) => z['YÖNTEM'] === 'KEMİK İLİĞİ' && z['YURT İÇİ/DIŞI'] === 'YURT DIŞI')]]); assert.strictEqual(u.g[0].tip, 'halka');
  });
  await t('hastanelere göre ret: Excel satırlarından düz sayımla aynı (dönemler, Türkiye ve bir bölge)', () => {
    const TMk = 'TOPLAMA (AFEREZ) MERKEZİ', SD = 'SAĞLIK DEĞERLENDİRME SONUCU';
    for (const [y, m] of SECIM) for (const b of ['', gmSira[2]]) {
      const D = MH.filter((r) => (b === '' || B(r['SÜRECİ TAKİP EDEN KHBM']) === b) && r[SD] && uyar(r['SON SK TARİHİ'], y, m)), G = {}, ad = y + '/' + m + '/' + b; D.forEach((r) => { const o = G[r[TMk]] || (G[r[TMk]] = { n: 0, red: 0, vaz: 0, uy: 0 }); o.n++; if (r[SD] === 'AFEREZ MERKEZİ REDDİ') o.red++; else if (r[SD] === 'UYGUN') o.uy++; else o.vaz++; });
      const r = hes('mih', 'hRet', y, m, b); if (!D.length) { assert.ok(r.bos, ad); continue; } const red = D.filter((z) => z[SD] === 'AFEREZ MERKEZİ REDDİ').length; assert.strictEqual(r.t[0].rows.length, Object.keys(G).length, ad);
      r.t[0].rows.forEach((q) => { const o = G[Object.keys(G).filter((k) => k.toLocaleLowerCase('tr-TR') === q[0].toLocaleLowerCase('tr-TR'))[0]]; assert.deepStrictEqual([q[2], q[3], q[5]], [o.n, o.uy, o.red], ad + q[0]); yakin(q[6], o.red / o.n); yakin(q[7], o.n * red / D.length); }); assert.deepStrictEqual([r.t[0].tot[2], r.t[0].tot[5]], [D.length, red], ad);
      const kpi = hes('mih', 'hKpi', y, m, b).kpi, al = (l) => kpi.filter((z) => z.l === l)[0].v; assert.deepStrictEqual([al('Değerlendirilen bağışçı'), al('Hastane reddi'), al('Ret veren hastane')], [D.length, red, Object.keys(G).filter((k) => G[k].red).length], ad); const TT = GM.topla.mih(depo.mih, KI.donem(y, m).ic, null, BUGUN); assert.strictEqual(al('Hastane reddi'), (b === '' ? TT.T : TT.B[b]).aferezRed, ad);
      const or = hes('mih', 'hOran', y, m, b); if (!or.bos) assert.ok(or.g[0].rows.every((z) => z.n >= 5) && Math.abs(or.g[0].ort - red / D.length) < 1e-9, ad);
    }
    const sec = hes('mih', 'hZaman', 2026, 0, ''); assert.strictEqual(sec.olculer[0][1], 'Bütün hastaneler'); assert.strictEqual(sec.olculer.length, 6); const bir = hes('mih', 'hZaman', 2026, 0, '', { olcu: sec.olculer[2][0] }), hd = sec.olculer[2][1].replace(/ \(\d+\)$/, ''); assert.strictEqual(topS(bir.g[0].se.map((s) => topS(s.v))), hes('mih', 'hRet', 2026, 0, '').t[0].rows.filter((q) => q[0] === hd)[0][2]);
    assert.ok(!KI.kartlar('mih', 'hastane', null).some((c) => c.k === 'hNeden') && KI.kartlar('mih', 'hastane', T.mih).some((c) => c.k === 'hNeden')); assert.strictEqual(hes('mih', 'hNeden', 2026, 0, '').t[0].tot[1], hes('mih', 'hRet', 2026, 0, '').t[0].tot[5]);
  });
  await t('aynı hastanenin farklı yazılışı tek hastane sayılır; merkezin ili en çok yazılan ildir', () => {
    const D = { n: 5, k: { tm: [0, 1, 2, 3, -1], tmil: [0, 0, 1, 0, -1] }, s: { tm: ['UYDURMA HASTANESİ', 'uydurma  hastanesi', ' Uydurma Hastanesi', 'BAŞKA HASTANE'], tmil: ['BİR İL', 'İKİ İL'] } }, M = KI.mihMerkez(D, 'tm'); assert.deepStrictEqual([Array.from(M.ix), M.ad.length, M.il], [[0, 0, 0, 1, -1], 2, ['Bir İl', 'Bir İl']]);
  });
  await t('ek grafikler: bütün parçaların adı ve sayısı yazılı, geçersiz değer yok, metin kaçışlı', () => {
    const f = (v) => String(v), yz = (v) => '%' + Math.round(v * 100), h = KGR.halka({ rows: [['A<b>', 3, '#2563EB'], ['B', 1, '#0D9488'], ['C', 0, '#A21CAF']], merkez: 'ürün' }, f, yz); assert.ok(/A&lt;b&gt;/.test(h) && !/A<b>/.test(h) && /%75/.test(h) && !/>C</.test(h) && !/NaN|undefined/.test(h)); assert.ok(/kayıt yok/.test(KGR.halka({ rows: [] }, f, yz)));
    const p = KGR.parcali({ yuz: true, se: [{ ad: 'X', r: '#2563EB' }, { ad: 'Y', r: '#94A3B8' }], rows: [{ ad: 'H', v: [1, 3] }] }, f, yz); assert.ok(/%25/.test(p) && /%75/.test(p) && !/NaN|undefined/.test(p)); assert.strictEqual(KGR.yazi('#94A3B8'), '#101828'); assert.strictEqual(KGR.yazi('#2563EB'), '#ffffff');
    const o = KGR.oran({ ort: 0.2, ortAd: 'Ort', rows: [{ ad: 'K', o: 0.5, k: 1, n: 2 }, { ad: 'L', o: 0, k: 0, n: 5 }] }, yz); assert.ok(/▲ %50/.test(o) && /0 \/ 5/.test(o)); const tk = KGR.takvim({ y: 2026, aylar: DT.AYLAR, say: (k) => (k === 20260105 ? 4 : 0), gun: (m, d) => DT.weekday(DT.serial(2026, m, d)) }); assert.strictEqual((tk.match(/<i style="background:[^"]+" title=/g) || []).length, 365); assert.ok(/5 Ocak: 4/.test(tk)); assert.deepStrictEqual(KGR.basamak(12), [3, 5, 8, 10, 12]);
  });
  await t('rapor: PDF ve Excel üretilir, başlıklar numaralı, kartın kendi dönemi yazar, bağışçı adı ve hasta kodu yoktur', async () => {
    for (const tur of ['es', 'mih', 'mali']) {
      const m = KI.rapor(depo, tur, { y: 2026, m: 0, b: '', T: T[tur], kart: { akis: { y: 2026, m: 3 } }, kurum: 'DENEME' }, BUGUN), s = JSON.stringify(m); assert.ok(m.blocks.filter((z) => z.type === 'h').length > 12 && /Mart 2026/.test(s)); assert.ok(!/UYDURMA BAĞIŞÇI|UYD-HK|UYD-HASTA|GİDER BAĞIŞÇISI/i.test(s), tur);
      const pdf = await RP.toPdf(m), xl = await RP.toXlsxZ(m); assert.ok(pdf.length > 20000 && xl.length > 5000); const wb = await X.openWorkbook(xl.buffer.slice(xl.byteOffset, xl.byteOffset + xl.byteLength)); assert.ok(wb.sheetNames.length >= 1);
    }
    assert.ok(/kişisel bilgi içermez/i.test(KI.rapor(depo, 'mih', { y: 2026, m: 0 }, BUGUN).notlar[1]) && /Personel adı içerir/.test(KI.rapor(depo, 'mih', { y: 2026, m: 0, T: T.mih }, BUGUN).notlar[1]));
  });

  /* ---- günlük iş (KIS) ---- */
  await t('listelerde yıl ve ay: devam etmeyenler, durdurulanlar, bekleyenler, bağışçı giderleri, kayıtlar', () => {
    const ayT = (f) => { let s = 0; for (let m = 1; m <= 12; m++) s += f(m); return s; };
    assert.strictEqual(ayT((m) => KE.devam(T.es, BUGUN, { yil: 2026, ay: m }).n), KE.devam(T.es, BUGUN, { yil: 2026 }).n); assert.strictEqual(ayT((m) => KM.durdu(T.mih, BUGUN, { yil: 2026, ay: m }).n), KM.durdu(T.mih, BUGUN, { yil: 2026 }).n);
    assert.strictEqual(ayT((m) => KE.bekleyen(T.es, BUGUN, { ay: m }).toplam), KE.bekleyen(T.es, BUGUN, {}).toplam); assert.strictEqual(ayT((m) => KM.pano(T.mih, BUGUN, { ay: m }).toplam), KM.pano(T.mih, BUGUN, {}).toplam);
    yakin(ayT((m) => KF.bagiscilar(T.mali, { yil: 2026, ay: m }).toplam), KF.bagiscilar(T.mali, { yil: 2026 }).toplam); assert.strictEqual(KT.liste(T.es, { yil: 2026, ay: 11 }, BUGUN).length, ES.filter((z) => uyar(z['Talep Tarihi'], 2026, 11)).length);
    assert.strictEqual(KF.butce(T.mali, null, BUGUN, 2025).toplam, 0);
  });
  await t('durum kutuları ve öncelikli işler Excel sayımıyla aynı', () => {
    const bek = ES.filter((z) => !z['Durum Nedenleri'] && !z['Konfirmasyon Numunesi Teslim Tarihi']), nm = bek.filter((z) => z['Konfirmasyon Numunesi Durumu'] === 'Bekliyor'), al = bek.filter((z) => z['Konfirmasyon Numunesi Durumu'] === 'Alındı');
    const K = KIS.kutular('es', T.es, BUGUN, {}); assert.strictEqual(+K[0].n, nm.length); assert.strictEqual(+K[1].n, al.length); assert.strictEqual(+K[3].n, ES.filter((z) => uyar(z['Talep Tarihi'], 2026, 12) && z['Talep Tarihi'] <= BUGUN).length);
    const G = KIS.gundem('es', T.es, BUGUN, {}); const g = (k) => (G.filter((z) => z.k === k)[0] || { n: 0 }).n; assert.strictEqual(g('n30'), nm.filter((z) => BUGUN - z['Talep Tarihi'] > 30).length); assert.strictEqual(g('t14'), al.filter((z) => BUGUN - z['Konfirmasyon Numunesi Alım Tarihi'] > 14).length);
    const M = KIS.kutular('mih', T.mih, BUGUN, {}); assert.strictEqual(+M[0].n, KT.mihOlaylar(T.mih, BUGUN, BUGUN, null).length); assert.strictEqual(+M[2].n, KM.pano(T.mih, BUGUN, {}).gecmis);
    const F = KIS.kutular('mali', T.mali, BUGUN, { B: depo.mali.butce }), A = KIS.maliAy(T.mali, BUGUN); assert.strictEqual(A.ay.m, 11); assert.strictEqual(+F[2].n, 18 - new Set(GD.filter((z) => z['AY'] === 11 && B(z['BÖLGE']) < 18).map((z) => B(z['BÖLGE']))).size); assert.ok(/aşımı/.test(F[1].l));
  });
  await t('bölge durumu: 18 bölge sırada, toplamlar bütünle aynı, dönem süzer', () => {
    const e = KIS.bolgeler('es', T.es, BUGUN, {}); assert.strictEqual(e.rows.filter((r) => r.q < 18).length, 18); assert.strictEqual(e.tot[2], KE.bekleyen(T.es, BUGUN, {}).toplam); assert.strictEqual(KIS.bolgeler('es', T.es, BUGUN, { y: 2025, m: 0 }).tot[2], KE.bekleyen(T.es, BUGUN, { yil: 2025 }).toplam);
    const m = KIS.bolgeler('mih', T.mih, BUGUN, {}); assert.strictEqual(m.tot[5], KM.pano(T.mih, BUGUN, {}).toplam); const f = KIS.bolgeler('mali', T.mali, BUGUN, { y: 2026, m: 11 }); yakin(f.tot[0], KF.ay(T.mali, 2026, 11).toplam); yakin(f.tot[1], KF.ay(T.mali, 2026, 10).toplam); assert.ok(f.rows.every((r) => r.uyari === (r.q < 18 && !r.v[3])));
    const h = KIS.bolgeler('mali', T.mali, BUGUN, { y: 2026, m: 12 }); assert.strictEqual(h.rows.filter((r) => r.uyari).length, 18); assert.ok(h.rows.every((r) => r.v.length === h.cols.length)); assert.strictEqual(KIS.bolgeler('mali', T.mali, BUGUN, {}).cols.length, 4);
  });
  await t('program ve hatırlatma metinleri: işler tam, bağışçı adı ve hasta kodu yok', () => {
    const bas = DT.weekStart(BUGUN), p = KIS.program(T.mih, bas, bas + 6, null), n2 = KT.mihOlaylar(T.mih, bas, bas + 6, null).length; assert.strictEqual((p.match(/^• /gm) || []).length, n2); assert.ok(/HAFTALIK PROGRAM/.test(p));
    const D = [p]; for (let b = 0; b < 18; b++) ['es', 'mih', 'mali'].forEach((tur) => { const m = KIS.hatirlat(tur, T[tur], BUGUN, b, tur === 'mali' ? { y: 2026, m: 11 } : null); assert.ok(m.konu && m.metin.length > 40); D.push(m.metin); }); assert.ok(!/UYDURMA BAĞIŞÇI|UYD-H/i.test(D.join('\n')));
    assert.ok(/Kasım 2026/.test(D[D.length - 1]));
  });
  await t('veri kontrolü: temiz tabloda uyarı yok; bozulan alan kendi grubunda çıkar, düzelince kalkar', () => {
    assert.strictEqual(KIS.kontrolSay('mih', T.mih, BUGUN), 0); const ilk = KIS.kontrolSay('es', T.es, BUGUN);
    const boz = (tur, i, a, v, g) => { const V = {}; V[KT.C(T[tur], a)] = v; KT.kaydet(T[tur], i, V); const G = KIS.kontrol(tur, T[tur], BUGUN).filter((z) => z.k === g)[0]; assert.ok(G.L.some((z) => z[0] === i), tur + ' ' + g); KT.geriAl(T[tur], i); assert.ok(!KIS.kontrol(tur, T[tur], BUGUN).filter((z) => z.k === g)[0].L.some((z) => z[0] === i), g + ' geri'); };
    boz('es', 0, 'nalim', DT.serial(2023, 1, 1), 'sira'); boz('es', 1, 'talep', null, 'talep'); boz('es', 2, 'nalim', BUGUN + 5, 'gelecek'); boz('es', 0, 'nalim', null, 'alim');
    const td = MH.findIndex((z) => z['TESLİM DURUMU'] === 'TESLİM EDİLDİ'); boz('mih', td, 'sds', 'AFEREZ MERKEZİ REDDİ', 'uygunsuz'); boz('mih', 3, 'talep', null, 'zorunlu'); const V = {}; V[KT.C(T.mih, 'kurye')] = null; V[KT.C(T.mih, 'kurye2')] = null; KT.kaydet(T.mih, td, V); assert.ok(KIS.kontrol('mih', T.mih, BUGUN).filter((z) => z.k === 'kurye')[0].L.some((z) => z[0] === td)); KT.geriAl(T.mih, td);
    assert.strictEqual(KIS.kontrolSay('es', T.es, BUGUN), ilk); assert.strictEqual(KIS.kontrolSay('mih', T.mih, BUGUN), 0);
  });
  console.log((process.exitCode ? 'HATA VAR · ' : '') + n + ' test geçti');
})().catch((e) => { console.error(e); process.exit(1); });
