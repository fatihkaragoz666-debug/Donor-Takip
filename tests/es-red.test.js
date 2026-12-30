'use strict';
/*
 * Eşleşme kaydı (1.0.130): hasta yaşı, kan grubu, doğum / düşük sayısı, red durumu ve istatistikleri, KHBM yazılışı, kartta tarih sırası.
 * Yalnız uydurma veri. Kurallar: docs/es-red.md
 */
const assert = require('assert'), path = require('path');
global.window = global;
const W = path.join(__dirname, '../app/src/main/assets/www/js');
['defaults', 'logic', 'toplama', 'tckn', 'xlsx-io', 'xlsx-tablo', 'harcama', 'yemekkart', 'il-ilce', 'es-kisi', 'eslesme', 'es-red', 'mesai', 'denetim', 'ice-aktar', 'gm', 'koor-tablo', 'koor-es', 'bolge-kur', 'profil', 'powerbi', 'pdf-font',
  'pdf-rapor', 'rapor'].forEach((f) => require(path.join(W, f + '.js')));
const { DT, ES, ESR, KB, BK, RP, PB, DP } = global, g = (y, a, d) => DT.serial(y, a, d), BUGUN = g(2026, 12, 30);
let ok = 0; const T = [], test = (ad, f) => T.push([ad, f]);
let no = 0;
const K = (o) => { no++; const r = Object.assign(ES.yeni(), { id: 'r' + no, no: no, unit: 'T00990000' + (1000 + no), ad: 'UYDURMA ' + no, cins: 'Erkek', gvm: 'Orta Anadolu GVM', kbm: ES.KBM[0], devir: 'Devir Yok', talep: g(2026, 6, 1) + no }, o || {}); return r; };
const veri = (L) => ({ kayitlar: L, bas: 2024 });

test('hasta yaşı: liste Erişkin ve Pediatrik’tir (gün aralıkları değil); yazım farkları eşlenir, eski hatalı değer boş sayılır', () => {
  assert.deepStrictEqual(ES.YAS, ['Erişkin', 'Pediatrik']); assert.strictEqual(ES.BEKLEME.length, 5);
  [['Pediatri', 'Pediatrik'], ['PEDİATRİK', 'Pediatrik'], ['çocuk', 'Pediatrik'], ['erişkin', 'Erişkin'], ['Yetişkin', 'Erişkin'], ['17', 'Pediatrik'], ['18', 'Erişkin'], ['4,5', 'Pediatrik'], ['34 yaş', 'Erişkin'], ['250', '250'], ['0,7,0–7 gün', ''], ['61,Infinity,61+ gün', ''], ['Seçiniz', ''], ['', ''], ['Bebek', 'Bebek']]
    .forEach((x) => assert.strictEqual(ES.yasAd(x[0]), x[1], x[0]));
  // bekleme süresine göre dağılım eskisi gibi çalışır
  const S = ES.surecTip(veri([K({ talep: BUGUN - 3, surec: 'Beklemede' }), K({ talep: BUGUN - 40, surec: 'Beklemede' })]), BUGUN, 0); assert.deepStrictEqual(S.yas.v[0], [1, 0, 0, 1, 0]);
  const Y = ESR.hastaYas(veri([K({ yas: 'Pediatrik' }), K({ yas: 'Erişkin', talep: g(2025, 3, 1) }), K({ yas: '0,7,0–7 gün' }), K({ yas: 'Pediatrik', devir: 'Devir Yapılan GVM' })]), BUGUN);
  assert.deepStrictEqual(Y.L.map((x) => [x.ad, x.v]), [['Erişkin', [0, 1, 0]], ['Pediatrik', [0, 0, 1]], ['Girilmemiş', [0, 0, 1]]]); assert.strictEqual(Y.tot.top, 3);
});
test('kan grubu: yazım farkları tek yazılışa gelir; tanınmayan olduğu gibi kalır', () => {
  assert.strictEqual(KB.KAN.length, 8);
  [['A+', 'A Rh(+)'], ['a rh pozitif', 'A Rh(+)'], ['O Rh -', '0 Rh(−)'], ['0 RH (-)', '0 Rh(−)'], ['AB RH NEGATİF', 'AB Rh(−)'], ['B rh(+)', 'B Rh(+)'], ['A', 'A'], ['', ''], ['bilinmiyor', 'bilinmiyor']].forEach((x) => assert.strictEqual(KB.kanAd(x[0]), x[1], x[0]));
  KB.KAN.forEach((x) => assert.strictEqual(KB.kanAd(x), x));
});
test('doğum ve düşük: 0 bilgidir, boş sorulmamıştır; hatalı sayı kaydedilmez; değişiklik kaydına ve özete yazılır', () => {
  assert.deepStrictEqual(['0', '3', '', ' ', '12', '1,5', 'iki', '-1'].map(KB.adetOku), [0, 3, null, null, 12, NaN, NaN, NaN]);
  assert.strictEqual(KB.denetle({ dogum: 0, dusuk: 2 }, BUGUN), null); assert.strictEqual(KB.denetle({ dogum: NaN }, BUGUN)[0], 'dogum'); assert.strictEqual(KB.denetle({ dusuk: 40 }, BUGUN)[0], 'dusuk');
  assert.ok(KB.dolu({ dogum: 0 })); assert.ok(!KB.dolu({})); assert.strictEqual(KB.dogumYazi({ dogum: 0, dusuk: 1 }), 'doğum yok · 1 düşük');
  assert.strictEqual(KB.duz({ kb: { dogum: 0, kan: 'A Rh(+)' } })['kb.dogum'], 0);
  assert.ok(/hidden/.test(KB.kadinHtml({ cins: 'Erkek' }).split('>')[0])); assert.ok(!/hidden/.test(KB.kadinHtml({ cins: 'KADIN', kb: { dogum: 0 } }).split('>')[0])); assert.ok(/value="0"/.test(KB.kadinHtml({ cins: 'Kadın', kb: { dogum: 0 } })));
});
test('red durumu: yazılışlar; kurulum paketiyle gelen bilgi (tr) yedektir; devrettiğimiz kayıtta sayılmaz', () => {
  assert.deepStrictEqual(['geçici', 'KALICI RED', 'Kalıcı Red', '', 'Seçiniz'].map(ES.redAd), ['Geçici Red', 'Kalıcı Red', 'Kalıcı Red', '', '']);
  assert.strictEqual(ES.redTur(K({ red: 'Kalıcı Red', tr: { red: 'Geçici Red' } })), 'kalici'); assert.strictEqual(ES.redTur(K({ tr: { red: 'Geçici Red' } })), 'gecici');
  assert.strictEqual(ES.redTur(K({ devir: 'Devir Yapılan GVM', tr: { red: 'Kalıcı Red' } })), ''); assert.strictEqual(ES.redTur(K()), '');
});
test('geçici reddin bitişi: red tarihi + ay; ay sonu taşmaz; kalıcı redde ve eksik bilgide yoktur', () => {
  const b = (t, n, o) => { const v = ES.redBitis(K(Object.assign({ red: 'Geçici Red', redT: t, redSure: String(n) }, o))); return v == null ? null : DT.iso(v); };
  assert.strictEqual(b(g(2026, 8, 31), 6), '2027-02-28'); assert.strictEqual(b(g(2027, 8, 31), 6), '2028-02-29'); assert.strictEqual(b(g(2026, 1, 15), 3), '2026-04-15'); assert.strictEqual(b(g(2026, 12, 1), 1), '2027-01-01'); assert.strictEqual(b(g(2026, 11, 30), 12), '2027-11-30');
  assert.strictEqual(b(g(2026, 1, 15), ''), null); assert.strictEqual(b(null, 3), null); assert.strictEqual(b(g(2026, 1, 15), 3, { red: 'Kalıcı Red' }), null);
  assert.strictEqual(ES.redBitis(K({ tr: { red: 'Geçici Red', gecRed: 6, durumT: g(2026, 3, 10) } })), g(2026, 9, 10));
  assert.strictEqual(ES.redYazi(K({ neden: 'Tıbbi Red', red: 'Geçici Red', redT: g(2026, 1, 15), redSure: '3' })), 'Tıbbi · geçici red · 3 ay · bitiş 15.04.2026'); assert.strictEqual(ES.redYazi(K({ red: 'Kalıcı Red' })), 'Kalıcı red');
});
test('kayıt hem inaktivasyon hem reddir: iki açıdan görünür, toplamda bir kez sayılır', () => {
  const L = [K({ durum: 'Sistem İnaktivasyonu', neden: 'Tıbbi Red', red: 'Geçici Red', redAc: 'Uydurma gerekçe' }), K({ durum: 'Sistem İnaktivasyonu', neden: 'Tıbbi Red', red: 'Kalıcı Red', redAc: 'UYDURMA  gerekçe', cins: 'Kadın' }),
    K({ durum: 'Bağışçı Vazgeçti', neden: 'Aile Baskısı', red: 'Kalıcı Red' }), K({ durum: 'Sistem İnaktivasyonu', neden: 'Tıbbi Red' }), K({ durum: '', neden: 'Tıbbi Red', red: 'Geçici Red' }),
    K({ durum: 'Nakil' }), K({ durum: 'Sistem İnaktivasyonu', neden: 'Ulaşılamadı', red: 'Kalıcı Red', devir: 'Devir Yapılan GVM' }), K({ durum: 'Bağışçı Vazgeçti', red: 'Kalıcı Red', talep: g(2023, 1, 1) })];
  const R = ESR.red(veri(L), BUGUN, 0), v = (o) => [o.ad, o.n, o.gecici, o.kalici, o.bos];
  assert.deepStrictEqual(v(R.top), ['Toplam', 5, 2, 2, 1]); assert.deepStrictEqual(R.durum.map(v), [['Sistem İnaktivasyonu', 3, 1, 1, 1], ['Bağışçı Vazgeçti', 1, 0, 1, 0], ['Sonuç girilmemiş', 1, 1, 0, 0]]);
  assert.deepStrictEqual(v(R.tibbi.top), ['Toplam', 4, 2, 1, 1]); assert.deepStrictEqual(R.neden.map((x) => [x.ad, x.n]), [['Tıbbi Red', 4], ['Aile Baskısı', 1]]);
  assert.deepStrictEqual(R.tibbi.aciklama.map(v), [['Uydurma gerekçe', 2, 1, 1, 0]]); assert.strictEqual(R.tibbi.aciklamasiz, 2); assert.deepStrictEqual(R.yillar.map(v), [['2026', 5, 2, 2, 1]]);
  assert.strictEqual(ESR.red(veri(L), BUGUN, 2025).n, 0); assert.strictEqual(ES.stats(veri(L), BUGUN).inaktivasyonTop.top, 3, 'inaktivasyon sayısı değişmez');
});
test('geçici redlerin bitişi: süresi dolan, 90 gün içinde bitecek, bilgisi eksik', () => {
  const m = (t, s) => K({ durum: 'Sistem İnaktivasyonu', neden: 'Tıbbi Red', red: 'Geçici Red', redT: t, redSure: s });
  const B = ESR.red(veri([m(BUGUN - 100, '3'), m(BUGUN - 60, '3'), m(BUGUN - 10, '12'), m(BUGUN - 10, ''), m(null, '3')]), BUGUN, 0).bitis; assert.deepStrictEqual([B.dolan.length, B.yakin.length, B.suren, B.bilinmeyen], [1, 1, 2, 2]);
});
test('bağışçı bilgileri kişi başına bir kez, en yeni kayıttan; doğum ve düşük yalnız kadın bağışçıda', () => {
  const u = 'T00990000777701', L = [K({ unit: u, cins: 'Kadın', talep: g(2026, 1, 5), kb: { kan: 'A Rh(+)', dogum: 1 } }), K({ unit: u, cins: 'Kadın', talep: g(2026, 9, 5), kb: { kan: 'A Rh(+)', dogum: 2, dusuk: 0 } }), K({ kb: { kan: '0 Rh(+)' } }),
    K({ cins: 'Kadın', kb: { dogum: 0, dusuk: 0 } }), K({ cins: 'Kadın' }), K({ cins: 'Kadın', kb: { dogum: 7, dusuk: 1, kan: 'A Rh(+)' } })];
  const R = ESR.bagisci(veri(L), BUGUN, 0); assert.deepStrictEqual([R.bagisci, R.erkek, R.kadin, R.kan.n, R.kan.bos, R.gebelik, R.dogumBilinen], [5, 1, 4, 3, 2, 2, 3]);
  assert.deepStrictEqual(R.kan.L.filter((x) => x.n).map((x) => [x.ad, x.n, x.e, x.k]), [['0 Rh(+)', 1, 1, 0], ['A Rh(+)', 2, 0, 2]]);
  assert.deepStrictEqual([R.dogum.L.map((x) => x.n), R.dogum.bos, R.dogum.ort], [[1, 0, 1, 0, 1], 1, 3]); assert.deepStrictEqual([R.dusuk.L.map((x) => x.n), R.dusuk.bos], [[2, 1, 0, 0, 0], 1]);
});
test('Veri Kontrolü: aynı bağışçıda farklı kan grubu', () => {
  const u = 'T00990000888801', k = (L) => ES.kontrol(veri(L), BUGUN).filter((x) => x.k === 'kan')[0].n;
  assert.strictEqual(k([K({ unit: u, kb: { kan: 'A Rh(+)' } }), K({ unit: u, kb: { kan: '0 Rh(+)' } }), K({ kb: { kan: 'B Rh(+)' } })]), 2); assert.strictEqual(k([K({ unit: u, kb: { kan: 'A Rh(+)' } }), K({ unit: u })]), 0);
});
test('KHBM: gösterimde GVM yerine KHBM; Excel’e KHBM yazılır, geri okununca kayıttaki değer aynıdır; eski başlıklı tablo da okunur', async () => {
  assert.strictEqual(DT.khbm('Devir Yapılan GVM'), 'Devir Yapılan KHBM'); assert.strictEqual(DT.khbm('Ege GVM · “Devreden GVM”'), 'Ege KHBM · “Devreden KHBM”'); assert.strictEqual(DT.khbm('AGVMX'), 'AGVMX'); assert.strictEqual(DT.gvm('Ege KHBM'), 'Ege GVM'); assert.strictEqual(DT.gvm('Ege GVM'), 'Ege GVM');
  const L = [K({ devir: 'Devreden GVM', devreden: 'Ege GVM', gvm: 'Ege GVM', cins: 'Kadın', yas: 'Pediatrik', durum: 'Sistem İnaktivasyonu', neden: 'Tıbbi Red', red: 'Geçici Red', redT: g(2026, 7, 1), redSure: '6', redAc: 'Uydurma gerekçe', kb: { kan: 'AB Rh(−)', dogum: 0, dusuk: 3 } }), K({ devir: 'Devir Yapılan GVM', devirYapilan: 'Avrupa GVM' })];
  const X = global.XLSXIO, tam = await ES.exportXlsx(veri(L), BUGUN, [], { kisi: true }), sade = await ES.exportXlsx(veri(L), BUGUN, []), ab = (b) => b.buffer ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b;
  const oku = async (b) => { const wb = await X.openWorkbook(ab(b)), sh = await wb.sheet('ANA TABLO', { maxCol: 40 }), o = []; Object.keys(sh).forEach((r) => Object.keys(sh[r]).forEach((c) => o.push(X.cellText(sh[r][c])))); return o.join('|'); };
  const m = await oku(tam); assert.ok(/Bağışta Bulunulan KHBM/.test(m) && /Ege KHBM/.test(m) && /Devir Yapılan KHBM/.test(m) && !/GVM/.test(m)); assert.ok(/Uydurma gerekçe/.test(m)); assert.ok(!/Uydurma gerekçe/.test(await oku(sade)), 'red açıklaması yalnız kişi bilgileri istenince yazılır');
  const G = (await ES.importWorkbook(ab(tam))).kayitlar; ['gvm', 'devir', 'devreden', 'devirYapilan', 'yas', 'red', 'redT', 'redSure', 'redAc', 'durum', 'neden'].forEach((k) => L.forEach((r, i) => assert.strictEqual(G[i][k] || '', r[k] || '', k))); assert.deepStrictEqual(G[0].kb, L[0].kb);
  // kişi bilgisiz dosya geri alınınca uygulamadaki açıklama, kan grubu, doğum / düşük kalır
  const S = (await ES.importWorkbook(ab(sade))).kayitlar; ES.ekKoru(L, S); assert.strictEqual(S[0].redAc, 'Uydurma gerekçe'); assert.deepStrictEqual(S[0].kb, L[0].kb);
  const eski = await X.buildXlsxZ([{ name: 'ANA TABLO', rows: [[], [], [], [], [], ['Sıra', 'Bağışçı Unit No', 'Bağışçının Adı-Soyadı', 'Cinsiyet', 'Bağışta Bulunulan GVM', 'OABKM Bağlıları', 'Devir Durumu', 'Devreden KHBM', 'Devir Yapılan KHBM', 'Kök Hücre Alım Yeri', 'Eşleşme Oranı', 'Hasta Yaş', 'Hasta Türü', 'Talep Tarihi'], [1, 'T00990000123401', 'UYDURMA', 'Kadın', 'Ege GVM', '', 'Devreden GVM', 'Ege GVM', '', 'Ekip', '10\\10', 'Pediatri', 'TC Vatandaşı', { v: g(2026, 5, 5), s: 1 }]], cols: [6] }]);
  const E = (await ES.importWorkbook(ab(eski))).kayitlar[0]; assert.deepStrictEqual([E.gvm, E.devir, E.devreden, E.yas, E.red], ['Ege GVM', 'Devreden GVM', 'Ege GVM', 'Pediatrik', '']);
});
test('bölge bildirimi: red durumu gider; red açıklaması, kan grubu, doğum / düşük gitmez', () => {
  const st = DT.newState(global.DT_DEFAULT_LISTS); st.settings.merkez = DT.merkezVarsayilan('OABKM');
  const r = K({ durum: 'Sistem İnaktivasyonu', neden: 'Tıbbi Red', red: 'Kalıcı Red', redAc: 'GİZLİ GEREKÇE', kb: { kan: 'AB Rh(−)', dogum: 4 } }), m = JSON.stringify(BK.bildirim(st, veri([r]), { surum: 'test', zaman: '2026-12-30T00:00:00Z' }));
  assert.ok(/Kalıcı Red/.test(m)); assert.ok(!/GİZLİ GEREKÇE|AB Rh|dogum/.test(m)); assert.strictEqual(r.redAc, 'GİZLİ GEREKÇE', 'cihazdaki kayıt değişmez'); assert.strictEqual(KB.cikar(r).redAc, '');
});
test('kart geçmişi eskiden yeniye; eşleşmenin randevu, numune, DTL teslimi ve red adımları tarihleriyle', () => {
  const r = K({ talep: g(2026, 5, 1), randevuT: g(2026, 5, 6), numune: g(2026, 5, 10), nDurum: 'Alındı', dtlT: g(2026, 5, 14), durum: 'Sistem İnaktivasyonu', neden: 'Tıbbi Red', red: 'Geçici Red', redT: g(2026, 6, 2), redSure: '3', redAc: 'Uydurma gerekçe', devir: 'Devreden GVM', devreden: 'Ege GVM', devirT: g(2026, 5, 3) });
  const L = DT.gecmisListe({ lists: global.DT_DEFAULT_LISTS, donors: [], settings: {} }, [], BUGUN, { esYuklu: true, esler: [{ r: K({ talep: g(2026, 9, 1) }), sure: 0 }, { r: r, sure: 0 }] });
  assert.deepStrictEqual(L.map((e) => [e.tur, DT.iso(e.g)]), [['esTalep', '2026-05-01'], ['esDevir', '2026-05-03'], ['esRandevu', '2026-05-06'], ['esNumune', '2026-05-10'], ['esDtl', '2026-05-14'], ['esRed', '2026-06-02'], ['esTalep', '2026-09-01']]);
  assert.deepStrictEqual(L[1].ayr, ['Ege KHBM']); assert.deepStrictEqual(L[5].ayr, ['neden: Tıbbi Red', 'Uydurma gerekçe']);
});
test('rapor, Power BI ve Donör Profili aynı red sayılarını verir', () => {
  const L = [K({ durum: 'Sistem İnaktivasyonu', neden: 'Tıbbi Red', red: 'Geçici Red', redT: g(2026, 7, 1), redSure: '6', redAc: 'Uydurma gerekçe' }), K({ durum: 'Bağışçı Vazgeçti', tr: { red: 'Kalıcı Red' } }), K({ durum: 'Nakil', kb: { kan: 'A Rh(+)' } })];
  const st = DT.newState(global.DT_DEFAULT_LISTS), kap = { state: st, D: [], pool: [], hrows: [], yrows: [], today: BUGUN, es: veri(L) }, m = RP.build(kap, { tur: 'eslesme', from: g(2026, 1, 1), to: g(2026, 12, 31) });
  const tb = []; (function gez(b) { if (Array.isArray(b)) b.forEach(gez); else if (b && typeof b === 'object') { if (b.rows && b.title) tb.push(b); Object.keys(b).forEach((k) => { if (k !== 'rows' && typeof b[k] === 'object') gez(b[k]); }); } })(m.blocks);
  const bul = (ad) => tb.filter((t) => t.title === ad)[0]; assert.deepStrictEqual(bul('Sonuca göre').tot.slice(1), [2, 1, 1, 0]); assert.deepStrictEqual(bul('Tıbbi red açıklamaları').rows[0], ['Uydurma gerekçe', 1, 1, 0, 0]); assert.strictEqual(bul('Kan grubu').rows[0][0], 'A Rh(+)');
  const E = PB.tablolar(kap, {}).filter((t) => t.ad === 'Eslesme')[0], sut = E.sutunlar.map((c) => c.ad), al = (r, ad) => r[sut.indexOf(ad)]; assert.deepStrictEqual(E.satirlar.map((r) => [al(r, 'Red Durumu'), al(r, 'Tıbbi Red'), al(r, 'Geçici Red Bitişi')]), [['Geçici Red', 'Evet', g(2027, 1, 1)], ['Kalıcı Red', 'Hayır', null], ['', 'Hayır', null]]);
  assert.ok(!/Uydurma gerekçe|A Rh/.test(JSON.stringify(E)), 'açıklama ve kan grubu Power BI’a yazılmaz'); assert.deepStrictEqual(Array.from(DP.setES(veri(L)).red).slice(0, 3).sort(), [0, 1, 2]);
});

(async () => {
  for (const t of T) { try { await t[1](); ok++; console.log('  ✓ ' + t[0]); } catch (e) { console.log('  ✗ ' + t[0] + '\n    ' + String(e && e.stack || e).split('\n').slice(0, 14).join('\n    ')); } }
  console.log('Red durumu ve bağışçı bilgileri: ' + ok + ' / ' + T.length + ' geçti'); process.exit(ok === T.length ? 0 : 1);
})();
