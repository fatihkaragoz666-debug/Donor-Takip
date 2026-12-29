'use strict';
/*
 * Personel mesai hesabı (js/mesai.js; kurallar docs/mesai-hesabi.md). Yalnız uydurma veri.
 *
 * Bildirilen sorun (1.0.129’da düzeltildi): saati girilmemiş her iş günü 8 saat borç sayılıyor, o ayın fazla mesaisini siliyordu.
 */
const assert = require('assert'), path = require('path');
global.window = global;
const W = path.join(__dirname, '../app/src/main/assets/www/js');
['defaults', 'logic', 'tckn', 'xlsx-io', 'xlsx-tablo', 'harcama', 'yemekkart', 'eslesme', 'mesai', 'denetim', 'powerbi', 'pdf-font', 'pdf-rapor', 'rapor'].forEach((f) => require(path.join(W, f + '.js')));
const { DT, MS, RP, XLSXIO: X } = global, g = (y, a, d) => DT.serial(y, a, d), BUGUN = g(2026, 12, 29);
let ok = 0; const T = [], test = (ad, f) => T.push([ad, f]);
const A = 'UYDURMA A', B = 'UYDURMA B';
const TATIL = [{ tarih: g(2026, 12, 9), ad: 'Uydurma bayram arifesi' }, { tarih: g(2026, 12, 10), ad: 'Uydurma bayram' }];
/** kişi için aralıktaki iş günlerine 08:00–17:00 (net 8 saat); haric: girilmeyen günler */
function kur(o) {
  o = o || {};
  const st = { lists: Object.assign(JSON.parse(JSON.stringify(global.DT_DEFAULT_LISTS)), { personel: [A, B], tatiller: o.tatil || [] }), donors: [], settings: {}, overrides: {} };
  st.mesai = MS.yeni(st.lists); Object.assign(st.mesai, { personel: [A, B], donemGun: 1, bas: g(2026, 11, 1) }, o.m || {});
  for (let s = st.mesai.bas; s <= BUGUN; s++) if (DT.weekday(s) <= 5 && !(o.tatil || []).some((t) => t.tarih === s)) [A, B].forEach((p) => MS.yaz(st, s, p, { a: [[480, 1020]] }));
  return st;
}
const yaz = (st, d, p, a, ek) => MS.yaz(st, g(2026, 12, d), p, Object.assign({ a: a || [] }, ek || {}));
const sil = (st, gunler, p) => gunler.forEach((d) => MS.yaz(st, g(2026, 12, d), p, null));
const ARALIK = [g(2026, 12, 1), g(2026, 12, 31)];
const ay = (st, p, ar) => MS.donem(MS.ctx(st, BUGUN), (ar || ARALIK)[0], (ar || ARALIK)[1], { personel: [p || A], gunler: true })[0];
const S = (r) => [r.net / 60, r.zor / 60, r.fazla / 60, r.eksik / 60, r.girilmemis];

test('bildirilen durum: girilmemiş 3 iş günü ayın fazla mesaisini silmez; günler ayrıca sayılır', () => {
  const st = kur(); [1, 2, 3, 4].forEach((d) => yaz(st, d, A, [[480, 1260]]));   // 4 gün 08:00–21:00: her biri +4 saat
  assert.deepStrictEqual(S(ay(st)), [184, 168, 16, 0, 0]);
  sil(st, [15, 16, 17], A); const r = ay(st);
  assert.deepStrictEqual(S(r), [160, 144, 16, 0, 3]); assert.deepStrictEqual(r.bosGunler, [15, 16, 17].map((d) => g(2026, 12, d)));
  // saat yazılınca hesaba girer
  yaz(st, 15, A, [[480, 1140]]); assert.deepStrictEqual(S(ay(st)), [170, 152, 18, 0, 2]);
});
test('bir personelin geç kalan girişi, başka personelin girişine bakılarak borca dönmez', () => {
  const st = kur(); yaz(st, 1, A, [[480, 1200]]); sil(st, [24, 25, 28, 29], A);   // B 29’una kadar girilmiş, A 23’ünde kalmış
  const r = ay(st); assert.strictEqual(r.fazla, 180); assert.strictEqual(r.eksik, 0); assert.strictEqual(r.girilmemis, 3);   // bugün (29) sayılmaz
  assert.strictEqual(ay(st, B).girilmemis, 0);
});
test('girişleri tam olan personelin ayı değişmez: kısa günün eksiği aynı ayın fazlasından düşülür', () => {
  const st = kur(); yaz(st, 1, A, [[480, 1200]]); yaz(st, 2, A, [[480, 960]]); yaz(st, 5, A, [[600, 840]]);   // +3 · −1 · cumartesi 4 (mola yok)
  const r = ay(st); assert.deepStrictEqual([r.fazla, r.gunFazla, r.gunEksik, r.eksik], [360, 420, 60, 0]);
  yaz(st, 1, A, [[480, 1020]]); yaz(st, 5, A, []); assert.deepStrictEqual([ay(st).fazla, ay(st).eksik], [0, 60]);
});
test('şehir dışı görev günü saatsizse borç yazılmaz, ayrı sayılır; saati yazılınca hesaba girer, yemek yok', () => {
  const st = kur(); yaz(st, 1, A, [[480, 1200]]); sil(st, [15, 16], A); st.mesai.gorev.push({ id: 'g', p: A, bas: g(2026, 12, 15), bit: g(2026, 12, 16), tur: 'Ürün taşıma' });
  let r = ay(st); assert.deepStrictEqual([r.fazla, r.eksik, r.girilmemis, r.gorevBos], [180, 0, 0, 2]); assert.deepStrictEqual(r.gorevGunler, [g(2026, 12, 15), g(2026, 12, 16)]);
  const yemek = r.yemek; yaz(st, 15, A, [[360, 1440 % 1440]]); r = ay(st);   // 06:00–24:00 = 18 sa, 1 sa mola
  assert.deepStrictEqual([r.fazla, r.gorevBos, r.yemek], [180 + 540, 1, yemek]);
});
test('izin: tam gün zorunludan düşer; saatlik izin kalan saati bırakır; saatlik izinli ama saatsiz gün girilmemiştir; yalnız not hesaba girmez', () => {
  const st = kur(); yaz(st, 1, A, [[480, 1200]]); yaz(st, 15, A, [], { iz: { t: 'yillik' } }); yaz(st, 16, A, [[600, 1020]], { iz: { t: 'mazeret', s: 2 } });
  yaz(st, 17, A, [], { iz: { t: 'mazeret', s: 2 } }); yaz(st, 18, A, [], { n: 'saati sorulacak' });
  const r = ay(st); assert.deepStrictEqual([r.izinGun, r.girilmemis, r.eksik], [3, 2, 0]);
  assert.strictEqual(r.zor, (21 - 3) * 480 - 120); assert.strictEqual(r.fazla, 180 + 30);   // 10:00–17:00 = 7 sa, 30 dk mola → 6,5; zorunlu 6
});
test('mesai karşılığı izin o ayın fazla mesaisinden düşer; yetmezse eksik kalır; üç hesap kuralında da aynıdır', () => {
  ['ay', 'hafta', 'gun'].forEach((k) => {
    const st = kur({ m: { fzKural: k } }); [1, 2, 3, 4].forEach((d) => yaz(st, d, A, [[480, 1260]])); yaz(st, 22, A, [], { iz: { t: 'karsilik' } });
    let r = ay(st); assert.deepStrictEqual([r.fazla, r.eksik, r.kars, r.girilmemis], [480, 0, 480, 0], k);
    yaz(st, 23, A, [[480, 870]], { iz: { t: 'karsilik', s: 2 } });   // 6,5 saat − 30 dk mola = 6 saat + 2 saat izin
    r = ay(st); assert.deepStrictEqual([r.fazla, r.eksik], [360, 0], k);
    [24, 25, 28].forEach((d) => yaz(st, d, A, [], { iz: { t: 'karsilik' } }));
    r = ay(st); assert.deepStrictEqual([r.fazla, r.eksik], [0, 1080], k);
  });
});
test('resmi tatil ve arife: tatilde çalışılanın tamamı fazla mesai, kısa gün onu silmez; arife zorunlusu 4 saat', () => {
  const st = kur({ tatil: TATIL }); yaz(st, 10, A, [[480, 780]]); yaz(st, 9, A, [[480, 1020]]); yaz(st, 1, A, [[480, 780]]);   // tatil 5 sa − 30 dk · arife 8 net · 1 Aralık 4,5 net
  const r = ay(st); assert.strictEqual(r.netTatil, 270); assert.strictEqual(r.zor, 19 * 480 + 240); assert.deepStrictEqual([r.fazla, r.eksik], [270 + 30, 0]);
});
test('hesap kuralı: ayın bütünü, hafta hafta, gün gün; bozuk ayar “ayın bütünü” olur', () => {
  const st = kur(); yaz(st, 1, A, [[480, 1200]]); yaz(st, 3, A, [[480, 900]]); yaz(st, 15, A, [[480, 780]]);   // 1. hafta +3 ve −1,5 · 3. hafta −3,5
  const fark = (d) => MS.gun(MS.ctx(st, BUGUN), g(2026, 12, d), A).net - 480; assert.deepStrictEqual([fark(1), fark(3), fark(15)], [180, -90, -210]);
  const fz = (k) => { st.mesai.fzKural = k; const r = ay(st); return [r.fazla, r.eksik]; };
  assert.deepStrictEqual(fz('ay'), [0, 120]); assert.deepStrictEqual(fz('hafta'), [90, 210]); assert.deepStrictEqual(fz('gun'), [180, 300]);
  st.mesai.fzKural = 'uydurma'; MS.hazirla(st); assert.strictEqual(st.mesai.fzKural, 'ay'); assert.strictEqual(MS.yeni(st.lists).fzKural, 'ay');
  // kural ne olursa olsun: net − tatil − zorunlu = (fazla − tatil) − eksik ve döküm satırlarının toplamı fazla mesaidir
  MS.FZ_KURAL.forEach((q) => { st.mesai.fzKural = q[0]; const r = ay(st); assert.strictEqual(r.net - r.zor, r.fazla - r.eksik); assert.strictEqual(MS.dokum(st.mesai, r).reduce((t, x) => t + x[1], 0), r.fazla); });
});
test('yılın toplamı ayların toplamıdır (tablo, Dönem özeti ve rapor aynı); takvim ayı ve 20–19 döneminde, üç kuralda', () => {
  const st = kur(); for (let s = g(2026, 11, 2), i = 0; s <= BUGUN; s += 3, i++) if (DT.weekday(s) <= 5) MS.yaz(st, s, A, { a: [[480, 1020 + (i % 4 ? 75 : -170)]] });
  sil(st, [8, 21], A);
  [1, 20].forEach((d) => MS.FZ_KURAL.forEach((q) => {
    st.mesai.donemGun = d; st.mesai.fzKural = q[0]; const c = MS.ctx(st, BUGUN), Y = MS.aylik(c, 2026)[0], D = MS.donem(c, MS.ayDonemi(st.mesai, 2026, 1).from, MS.ayDonemi(st.mesai, 2026, 12).to)[0];
    assert.strictEqual(D.fazla, Y.yil, d + q[0]); assert.strictEqual(Y.ay.filter((v) => v != null).length, d === 1 ? 2 : 3); assert.strictEqual(Y.bos.reduce((t, v) => t + v, 0), 2);
  }));
});
test('hafta: aynı kural; girilmemiş gün “eksik” değil “girilmemiş” yazar; haftaların toplamı “hafta hafta” kuralında ayın toplamıdır', () => {
  const st = kur({ m: { fzKural: 'hafta', donemGun: 1 } }); yaz(st, 8, A, [[480, 1200]]); yaz(st, 9, A, [[480, 960]]); sil(st, [10], A);
  const c = MS.ctx(st, BUGUN), h = MS.hafta(c, g(2026, 12, 7))[0];
  assert.deepStrictEqual([h.zor, h.fazla, h.eksik, h.girilmemis], [4 * 480, 120, 0, 1]); assert.strictEqual(MS.durum(c, h), '1 gün girilmemiş');
  let t = 0; for (let ws = g(2026, 11, 30); ws <= BUGUN; ws += 7) t += MS.hafta(c, ws)[0].fazla; assert.strictEqual(t, ay(st).fazla);
  const bu = MS.hafta(c, g(2026, 12, 28))[0]; assert.strictEqual(bu.girilmemis, 0); assert.strictEqual(MS.durum(c, bu), '');   // haftanın gelmemiş günleri borç değildir
});
test('takip başlangıcından öncesi, bugünden sonrası ve henüz yazılmamış bugün hesaba ve “girilmemiş”e girmez', () => {
  const st = kur({ m: { bas: g(2026, 12, 14) } }); MS.yaz(st, g(2026, 12, 1), A, { a: [[480, 1260]] }); sil(st, [29], A); MS.yaz(st, BUGUN + 1, A, { a: [[480, 1260]] });
  const r = ay(st); assert.deepStrictEqual([r.fazla, r.zor / 480, r.girilmemis], [0, 11, 0]);
  sil(st, [29], A); MS.yaz(st, BUGUN, A, { a: [], n: 'not' }); assert.strictEqual(ay(st).girilmemis, 0);
});
test('rapor, Excel ve Power BI aynı sayıyı verir; girilmemiş güne zorunlu yazılmaz; Excel yeniden okununca kayıt aynıdır', async () => {
  const st = kur(); [1, 2].forEach((d) => yaz(st, d, A, [[480, 1260]])); sil(st, [15, 16], A); yaz(st, 22, A, [], { iz: { t: 'karsilik' } });
  const c = MS.ctx(st, BUGUN), r = ay(st); assert.deepStrictEqual([r.fazla, r.girilmemis], [0, 2]);
  yaz(st, 3, A, [[480, 1260]]); const f = ay(st).fazla; assert.strictEqual(f, 240);
  const kap = { state: st, D: [], pool: [], today: BUGUN }, m = RP.build(kap, { tur: 'mesai', from: ARALIK[0], to: ARALIK[1], ayrinti: true }), yazi = JSON.stringify(m);
  assert.ok(/Saati girilmemiş 2 kişi-gün hesaba girmedi/.test(yazi)); assert.ok(/Hesap: ayın bütünü/.test(yazi));
  const tablo = (M2, bas) => M2.blocks.filter((b) => b.rows && b.cols && b.cols.some((k) => k.t === bas))[0];
  const tb = tablo(m, 'Girilmemiş'), sat = tb.rows.filter((x) => x[0] === A)[0]; assert.deepStrictEqual([sat[1], sat[2], sat[3], sat[11]], [156, 152, 4, 2]);   // 18 gün × 8 + 3 × 4 · 18 gün + 1 gün mesai karşılığı izin
  // uzun dönem raporunda ayların toplamı dönemin toplamıdır
  const yil = RP.build(kap, { tur: 'mesai', from: g(2026, 11, 1), to: g(2026, 12, 31) }), Y = MS.aylik(MS.ctx(st, BUGUN), 2026)[0];
  assert.strictEqual(tablo(yil, 'Girilmemiş').rows.filter((x) => x[0] === A)[0][3], Y.yil / 60);
  // Power BI: girilmemiş günün zorunlusu 0; toplamlardan aynı fazla mesai çıkar
  const ms = global.PB.tablolar(Object.assign({ hrows: [], yrows: [] }, kap), {}).filter((t) => t.ad === 'Mesai')[0], ix = (ad) => ms.sutunlar.map((x) => x.ad || x[0]).indexOf(ad);
  const L = ms.satirlar.filter((x) => x[ix('Personel')] === A && x[ix('Tarih')] >= ARALIK[0]), top = (ad) => L.reduce((t, x) => t + (x[ix(ad)] || 0), 0);
  assert.strictEqual(Math.max(0, top('Net Saat') - top('Tatil Mesaisi Saat') - top('Zorunlu Saat')) + top('Tatil Mesaisi Saat'), 4);
  const buf = await MS.exportXlsx(st, BUGUN), geri = await MS.importWorkbook(buf.buffer ? buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) : buf);
  Object.keys(st.mesai.gun).forEach((s) => Object.keys(st.mesai.gun[s]).forEach((p) => { const x = st.mesai.gun[s][p], y = (geri.gun[s] || {})[p]; assert.ok(y, DT.iso(+s) + ' ' + p); assert.deepStrictEqual(y.a || [], x.a || []); assert.deepStrictEqual(y.iz || null, x.iz || null); }));
});

(async () => {
  for (const t of T) { try { await t[1](); ok++; console.log('  ✓ ' + t[0]); } catch (e) { console.log('  ✗ ' + t[0] + '\n    ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n    ')); } }
  console.log('Personel mesai hesabı: ' + ok + ' / ' + T.length + ' geçti'); process.exit(ok === T.length ? 0 : 1);
})();
