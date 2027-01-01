'use strict';
/*
 * Eşleşmenin sonucu ve nedenleri (1.0.135): tek başlık Vazgeçme, alt başlıklar, kamuoyu etkisinin sebebi, Vefat → Kalıcı Red; istatistik, rapor, Excel,
 * Power BI, bölge bildirimi ve Türkiye tablosuyla karşılaştırma.
 * Yalnız uydurma veri. Kurallar: docs/es-neden.md
 */
const assert = require('assert'), path = require('path');
global.window = global;
const W = path.join(__dirname, '../app/src/main/assets/www/js');
['defaults', 'logic', 'toplama', 'tckn', 'xlsx-io', 'xlsx-tablo', 'harcama', 'yemekkart', 'il-ilce', 'es-kisi', 'eslesme', 'es-red', 'es-neden', 'mesai', 'denetim', 'ice-aktar', 'gm', 'koor-tablo', 'koor-es', 'bolge-kur', 'profil', 'powerbi', 'pdf-font', 'pdf-logo',
  'pdf-rapor', 'rapor'].forEach((f) => require(path.join(W, f + '.js')));
const { DT, ES, ESN, ESR, KB, BK, RP, PB, DP, GM } = global, g = (y, a, d) => DT.serial(y, a, d), BUGUN = g(2026, 12, 30);
let ok = 0; const T = [], test = (ad, f) => T.push([ad, f]);
let no = 0;
const K = (o) => { no++; return Object.assign(ES.yeni(), { id: 'r' + no, no: no, unit: 'T00990000' + (1000 + no), ad: 'UYDURMA ' + no, cins: 'Erkek', gvm: 'Orta Anadolu GVM', kbm: ES.KBM[0], devir: 'Devir Yok', talep: g(2026, 6, 1) + no, nDurum: 'Alınmadı', tur: 'TC Vatandaşı' }, o); };
const veri = (L) => ({ kayitlar: L, bas: 2024 });
const VZ = ES.VAZGECME, IN = ES.INAKTIF, KO = ES.KAMUOYU;
const alfabetik = (L) => assert.deepStrictEqual(L, [...L].sort((a, b) => a.localeCompare(b, 'tr')));

test('listeler: tek “Vazgeçme”; 18 ve 7 alt başlık; hepsi Türkçe alfabetik', () => {
  assert.deepStrictEqual(ES.DURUM.filter((x) => /Vazge|Bağışçı Kaynaklı/.test(x)), ['Vazgeçme']); assert.strictEqual(ES.NEDEN_VAZGECME.length, 18);
  assert.deepStrictEqual(ES.NEDEN_INAKTIVASYON, ['Askeri Görev Sebebiyle', 'Tıbbi Red', 'Tutuklu ve Hükümlü Olması', 'Ulaşılamadı', 'Vefat', 'Yaş Sınırının Dolması', 'Yurt Dışı Öğrenim ve İş Nedenleri']);
  [ES.DURUM, ES.NEDEN_VAZGECME, ES.NEDEN_INAKTIVASYON].forEach(alfabetik);
  assert.strictEqual(ES.nedenListe('Bağışçı Kaynaklı İptal'), ES.NEDEN_VAZGECME); assert.strictEqual(ES.nedenListe(IN), ES.NEDEN_INAKTIVASYON); assert.deepStrictEqual(ES.nedenListe('Nakil'), []);
});
test('yazılışlar: üç eski sonuç Vazgeçme’dir; Türkiye tablosundaki nedenler listedeki adıyla eşlenir; bilinmeyen olduğu gibi kalır', () => {
  ['Bağışçı Vazgeçti', 'BAĞIŞÇI VAZGEÇTİ', 'bağışçı kaynaklı inaktivasyon', ' Bağışçı Kaynaklı İptal ', 'Vazgeçme', 'vazgeçti'].forEach((x) => assert.strictEqual(ES.sonucAd(x), VZ, x));
  [['Sİstem İnaktivasyonu', IN], ['nakil', 'Nakil'], ['', ''], ['Seçiniz', ''], ['Başka sonuç', 'Başka sonuç']].forEach((x) => assert.strictEqual(ES.sonucAd(x[0]), x[1]));
  [['Korku ( Ağrı , İğne, Anestezi vb )', 'İğne ve Ağrı Korkusu'], ['Kendini İyi / Hazır Hissetmeme', 'Kendini Hazır Hissetmemesi'], ['Maddi Beklenti ( Para Talebi )', 'Maddi Beklenti (Para, Çıkar Beklentisi)'], ['Zamanının Uygun Olmaması', 'Zamanın Uygun Olmaması'],
    ['Nakil Yöntemini Kabul Etmemesi', 'Hücresel Toplama Yöntemlerini Kabul Etmemesi'], ['Bir Hasta Adına Bağışta Bulunmak', 'Hasta Adına Bağışçı Olmak'], ['Dini - Etnik Nedenler', 'Dini Etnik Nedenler'], ['Tutuklu ve Hükümlüler', 'Tutuklu ve Hükümlü Olması'],
    ['Yurt Dışı Öğrenim, İş, İkamet', 'Yurt Dışı Öğrenim ve İş Nedenleri'], ['TIBBİ RED', 'Tıbbi Red'], ['Ulaşılamadı', 'Ulaşılamadı'], ['uydurma neden', 'uydurma neden']].forEach((x) => assert.strictEqual(ES.nedenAd(x[0]), x[1], x[0]));
  assert.deepStrictEqual(['Aile Baskısı', 'Ulaşılamadı', 'Kişisel Vazgeçme Nedenleri', 'uydurma'].map(ES.nedenTur), ['vaz', 'ina', 'vaz', '']);
});
test('Vefat kalıcı reddir (kayıtta başka türlü yazılmış olsa da); istatistikte kalıcı sayılır', () => {
  assert.strictEqual(ES.redTur(K({ durum: IN, neden: 'Vefat' })), 'kalici'); assert.strictEqual(ES.redTur(K({ durum: IN, neden: 'VEFAT', red: 'Geçici Red' })), 'kalici'); assert.strictEqual(ES.redTur(K({ durum: IN, neden: 'Askeri Görev Sebebiyle' })), '');
  const R = ESR.red(veri([K({ durum: IN, neden: 'Vefat' }), K({ durum: 'Bağışçı Kaynaklı İptal', neden: 'Aile Baskısı' }), K({ durum: VZ, neden: 'Aile Baskısı', red: 'Geçici Red' })]), BUGUN, 0);
  assert.deepStrictEqual([R.top.n, R.top.kalici, R.top.gecici, R.top.bos], [3, 1, 1, 1]); assert.deepStrictEqual(R.durum.map((x) => [x.ad, x.n]), [[VZ, 2], [IN, 1]]); assert.deepStrictEqual(R.neden.map((x) => [x.ad, x.n]), [['Aile Baskısı', 2], ['Vefat', 1]]);
});
test('istatistik: vazgeçme üç adı birden sayar; devrettiğimiz sayılmaz; kamuoyu sebepleri yazılış farkı gözetmeden birleşir', () => {
  const L = [K({ durum: 'Bağışçı Vazgeçti', neden: 'Zamanının Uygun Olmaması', talep: g(2025, 2, 1) }), K({ durum: 'Bağışçı Kaynaklı İptal', neden: KO, nedenAc: 'Uydurma haber', talep: g(2025, 3, 1) }), K({ durum: 'Bağışçı Kaynaklı İnaktivasyon', neden: KO, nedenAc: 'uydurma  HABER', talep: g(2026, 3, 1) }),
    K({ durum: VZ, neden: KO }), K({ durum: VZ, neden: '' }), K({ durum: IN, neden: 'Tıbbi Red' }), K({ durum: VZ, neden: 'Aile Baskısı', devir: 'Devir Yapılan GVM' }), K({ durum: 'Nakil' })];
  const R = ESN.stats(veri(L), BUGUN), a = (o) => o.L.map((x) => [x.ad, x.n]);
  assert.deepStrictEqual([R.vaz.n, R.vaz.v, R.vaz.bos, R.ina.n], [5, [0, 2, 3], 1, 1]); assert.deepStrictEqual(a(R.vaz), [[KO, 3], ['Zamanın Uygun Olmaması', 1], [ESN.NEDENSIZ, 1]]);
  assert.deepStrictEqual([R.kamu.n, R.kamu.bos, R.kamu.v], [3, 1, [0, 1, 2]]); assert.deepStrictEqual(R.kamu.L.map((x) => [x.ad, x.n, x.son]), [['uydurma HABER', 2, g(2026, 3, 1)]]); assert.deepStrictEqual(ESN.sebepler(L), ['uydurma HABER']);
  const S = ES.stats(veri(L), BUGUN); assert.strictEqual(S.vazgecmeTop.top, 5); assert.strictEqual(S.inaktivasyonTop.top, 1); assert.deepStrictEqual(S.nedenler.map((x) => [x.ad, x.tur, x.n])[0], [KO, VZ, 3]);
  assert.strictEqual(ES.surecTip(veri(L), BUGUN, 0).sonuc.reduce((t, x) => t + x.vaz, 0), 5); L.forEach((r) => { r.pers = 'UYDURMA PERSONEL'; }); assert.strictEqual(ES.personel(veri(L), BUGUN, ['UYDURMA PERSONEL'], 2026).sonuc[0].vazgecti, 4);
});
test('bağışçı kaynaklı yazılmış ama nedeni Tıbbi Red olan kayıt Sistem İnaktivasyonu’dur; kayıttaki yazı değişmez', async () => {
  const r = K({ durum: 'Bağışçı Kaynaklı İnaktivasyon', neden: 'Tıbbi Red', red: 'Kalıcı Red' }), L = [r, K({ durum: 'Bağışçı Kaynaklı İnaktivasyon', neden: 'Aile Baskısı' }), K({ durum: IN, neden: 'Vefat' }), K({ durum: 'Nakil', neden: 'Tıbbi Red' }), K({ durum: 'Bağışçı Kaynaklı İptal', neden: '' })];
  assert.deepStrictEqual(L.map(ES.sonuc), [IN, VZ, IN, 'Nakil', VZ]); assert.strictEqual(r.durum, 'Bağışçı Kaynaklı İnaktivasyon');
  const H = ESN.hesap(L); assert.deepStrictEqual([H.vaz.n, H.ina.n], [2, 2]); assert.ok(!H.vaz.L.some((x) => x.ad === 'Tıbbi Red'));
  const P = DP.setES(veri(L)), q = L.map((_, i) => i); assert.deepStrictEqual([DP.olc(P, q).vaz, DP.olc(P, q).inak], [2, 2]);
  assert.deepStrictEqual(ESR.red(veri(L), BUGUN, 0).durum.filter((x) => x.ad === IN)[0].n, 2);
});
test('Donör Profili (bölge): üç ad tek başlık; neden listedeki adıyla', () => {
  const P = DP.setES(veri([K({ durum: 'Bağışçı Kaynaklı İnaktivasyon', neden: 'Zamanının Uygun Olmaması' }), K({ durum: VZ, neden: 'Zamanın Uygun Olmaması' }), K({ durum: IN, neden: 'Vefat' })])), L = [0, 1, 2];
  assert.deepStrictEqual(DP.nedenler(P, L, 'vaz').L.map((x) => [x.ad, x.n]), [['Zamanın Uygun Olmaması', 2]]); assert.strictEqual(DP.nedenler(P, L, 'inak').L[0].kal, 1); assert.strictEqual(GM.esDurumKat(VZ), 3);
});
test('Excel: sonuç ve neden listedeki adıyla, sebep sütunu var; geri alınınca sebep korunur ve sayılar aynıdır', async () => {
  const L = [K({ durum: 'Bağışçı Vazgeçti', neden: KO, nedenAc: 'Uydurma haber' }), K({ durum: IN, neden: 'Vefat' })], X = global.XLSXIO, bas = ES.ALANLAR.map((a) => a[1]);
  const ab = (b) => b.buffer ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b, buf = ab(await ES.exportXlsx(veri(L), BUGUN, [], {})), k = (await ES.importWorkbook(buf)).kayitlar; assert.ok(bas.includes('Kamuoyu Etkisinin Sebebi'));
  const A = await X.openWorkbook(buf), ist = JSON.stringify(await A.sheet(A.sheetNames.filter((s) => /statistik/i.test(s))[0], { maxCol: 20 })); ['Vazgeçme nedenleri', 'Sistem inaktivasyonu nedenleri', KO + ': yazılan sebepler', 'Uydurma haber'].forEach((x) => assert.ok(ist.includes(x), x));
  assert.deepStrictEqual(k.map((r) => [r.durum, r.neden, r.nedenAc, r.red]), [[VZ, KO, 'Uydurma haber', ''], [IN, 'Vefat', '', 'Kalıcı Red']]);
  const eski = [K({ unit: 'T00990000999901', talep: g(2026, 1, 5), durum: VZ, neden: KO, nedenAc: 'Uydurma sebep' })], yeni = [K({ unit: 'T00990000999901', talep: g(2026, 1, 5), durum: 'Bağışçı Vazgeçti', neden: KO })]; ES.ekKoru(eski, yeni); assert.strictEqual(yeni[0].nedenAc, 'Uydurma sebep');
});
test('sebep cihazda kalır: bölge bildirimine ve veritabanı kaydına girmez', () => {
  const s = DT.newState(global.DT_DEFAULT_LISTS); s.settings.merkez = DT.merkezVarsayilan('OABKM'); const r = K({ durum: VZ, neden: KO, nedenAc: 'Uydurma gizli sebep' });
  const b = BK.metin(BK.bildirim(s, veri([r]), {})); assert.ok(!/gizli sebep/.test(b) && /Kamuoyu Olumsuz Etkileri/.test(b)); assert.strictEqual(KB.cikar(r).nedenAc, ''); assert.strictEqual(r.nedenAc, 'Uydurma gizli sebep');
});
test('rapor ve Power BI: sonuç, neden ve sayılar aynı; sebep Power BI’a yazılmaz', () => {
  const L = [K({ durum: 'Bağışçı Kaynaklı İptal', neden: KO, nedenAc: 'Uydurma haber' }), K({ durum: VZ, neden: 'Zamanının Uygun Olmaması' }), K({ durum: IN, neden: 'Vefat' })], st = DT.newState(global.DT_DEFAULT_LISTS), kap = { state: st, D: [], pool: [], hrows: [], yrows: [], today: BUGUN, es: veri(L) };
  const gez = (m) => { const tb = []; (function z(b) { if (Array.isArray(b)) b.forEach(z); else if (b && typeof b === 'object') { if (b.rows) tb.push(b); if (b.items) tb.push(b); Object.keys(b).forEach((k) => { if (k !== 'rows' && typeof b[k] === 'object') z(b[k]); }); } })(m.blocks); return tb; };
  const A = gez(RP.build(kap, { tur: 'eslesme', from: g(2026, 1, 1), to: g(2026, 12, 31) })), kpi = A.filter((b) => b.items)[0].items.filter((x) => x.l === 'Vazgeçme')[0]; assert.strictEqual(kpi.v, 2);
  assert.deepStrictEqual(A.filter((t) => t.title === KO + ': yazılan sebepler')[0].rows.map((r) => r.slice(0, 2)), [['Uydurma haber', 1]]); assert.ok(A.some((t) => t.rows && t.rows.some((r) => r[0] === 'Zamanın Uygun Olmaması' && r[1] === VZ)));
  const D = JSON.stringify(RP.build(kap, { tur: 'durma', from: g(2026, 1, 1), to: g(2026, 12, 31) }).blocks); assert.ok(/"Vazgeçme",2/.test(D) && !/Bağışçı Kaynaklı/.test(D));
  const E = PB.tablolar(kap, {}).filter((t) => t.ad === 'Eslesme')[0], sut = E.sutunlar.map((c) => c.ad); assert.deepStrictEqual(E.satirlar.map((r) => [r[sut.indexOf('Sonuç')], r[sut.indexOf('Neden')], r[sut.indexOf('Red Durumu')]]), [[VZ, KO, ''], [VZ, 'Zamanın Uygun Olmaması', ''], [IN, 'Vefat', 'Kalıcı Red']]); assert.ok(!/Uydurma haber/.test(JSON.stringify(E)));
});
(async () => {
  for (const [ad, f] of T) { try { await f(); ok++; console.log('  ✓ ' + ad); } catch (e) { console.log('  ✗ ' + ad + '\n    ' + (e.stack || e)); } }
  console.log('Eşleşme sonucu ve nedenleri (es-neden.js) testleri: ' + ok + ' / ' + T.length + ' geçti'); process.exit(ok === T.length ? 0 : 1);
})();
