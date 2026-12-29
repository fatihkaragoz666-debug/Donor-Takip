'use strict';
/* Tekrar toplama ve DLİ (js/toplama.js, js/logic.js): 2., 3. toplama ayrı süreçtir, DLİ toplamada aşı yoktur. Yalnız uydurma veri. */
const assert = require('assert'), path = require('path');
global.window = global;
const W = path.join(__dirname, '../app/src/main/assets/www/js');
['defaults', 'logic', 'toplama', 'tckn', 'xlsx-io', 'xlsx-tablo', 'harcama', 'eslesme', 'denetim', 'ice-aktar', 'pdf-text', 'programal', 'gm', 'koor-tablo', 'koor-es', 'koor-mih', 'koor-mali', 'bolge-kur'].forEach((f) => require(path.join(W, f + '.js')));
const { DT, TPL, IA, BK, VD, XLSXIO: X, PDFText, KT, PA } = global, TALEP = require('./talep-ornek.js');
const g = (y, a, d) => DT.serial(y, a, d), BUGUN = g(2026, 12, 29), L0 = () => { const l = JSON.parse(JSON.stringify(global.DT_DEFAULT_LISTS)); l.personel = ['UYDURMA A', 'UYDURMA B']; return l; };
let n = 0, ok = 0; const T = [];
const test = (ad, f) => T.push([ad, f]);
let sira = 0;
const D = (o) => Object.assign(DT.emptyDonor(), { id: 'k' + (++sira), hk: 'AB12345C', dno: 'T00000000001234', ad: 'UYDURMA DONÖR', yontem: 'PERİFERİK', hastane: 'ETLİK', bolge: 'ÖRNEK NAKİL MERKEZİ İSTANBUL', personel: 'UYDURMA A' }, o);
const der = (L, bugun) => DT.derive({ lists: L0(), donors: L, settings: {} }, bugun || BUGUN);
const form = (o) => Object.assign({ hk: 'AB12345C', dno: 'T00000000001234', ad: 'UYDURMA DONÖR', yontem: 'PERİFERİK' }, o);

test('yöntem türü: DLI, DLİ, lenfosit tek yazılışta DLİ; periferik ve kemik iliği karışmaz; listeye bir kez eklenir', () => {
  ['DLI', 'DLİ', 'dli', 'Dlı', 'DLİ TOPLAMA', 'Donör Lenfosit İnfüzyonu', 'DONÖR LENFOSİT'].forEach((v) => { assert.strictEqual(DT.yontemTur(v), 'dli', v); assert.strictEqual(DT.yontemAd(v), 'DLİ'); });
  [['PERİFERİK', 'per'], ['Periferik Kök Hücre', 'per'], ['PBSC', 'per'], ['KEMİK İLİĞİ', 'kem'], ['', ''], [null, ''], ['SADLI', 'diger'], ['BAŞKA', 'diger']].forEach((z) => assert.strictEqual(DT.yontemTur(z[0]), z[1], String(z[0])));
  assert.strictEqual(DT.yontemAd('PERİFERİK'), 'PERİFERİK');
  const l = { yontem: ['KEMİK İLİĞİ', 'PERİFERİK'] }; assert.strictEqual(DT.yontemListe(l), true); assert.strictEqual(DT.yontemListe(l), false); assert.deepStrictEqual(l.yontem, ['KEMİK İLİĞİ', 'PERİFERİK', 'DLİ']);
  assert.strictEqual(KT.basHarf('DLI'), 'DLİ'); assert.strictEqual(KT.basHarf('KEMİK İLİĞİ'), 'Kemik İliği'); assert.strictEqual(KT.basHarf('PERİFERİK / DLI'), 'Periferik / DLİ');
});

test('DLİ toplamada aşı yoktur: tarih, görev, uyarı, liste ve program satırı oluşmaz; elle yazılmış aşı tarihi de sayılmaz', () => {
  const top = BUGUN + 3;
  [null, 'YOK', top - 4].forEach((am) => {
    const st = { lists: L0(), donors: [D({ yontem: 'DLİ', top: top, sk: BUGUN - 5, asiManual: am })], settings: {}, overrides: {} }, X1 = DT.derive(st, BUGUN), x = X1[0], pool = DT.buildPool(st, X1);
    assert.strictEqual(x.asi, null); assert.strictEqual(x.asiYok, true); assert.strictEqual(x.asiGun, 0); assert.strictEqual(x.dli, true); assert.strictEqual(x.dliY, true);
    assert.strictEqual(pool.filter((t) => t.kind === 'asi').length, 0); assert.deepStrictEqual(pool.map((t) => t.slot).sort(), [1, 6, 7]);
    assert.strictEqual(pool.filter((t) => t.slot === 6)[0].islem, 'DLİ TOPLAMA');
    assert.strictEqual(DT.listAsi(X1, BUGUN).length, 0); assert.ok(!DT.alerts(X1, BUGUN).some((a) => /Aşı/.test(a.text)));
    const hz = DT.surec(st, x, BUGUN, null, {}).adimlar.filter((a) => a.a === 'hz'); assert.deepStrictEqual(hz.map((a) => [a.ad, a.durum, a.not]), [['Aşı yok', 'yok', 'DLİ toplama']]);
    assert.strictEqual(DT.islemProg(st.lists, x, 6), 'DLİ TOPLAMA');
  });
  // aynı kayıt periferikken aşı dört gün önce başlar; kemik iliği değişmedi
  assert.strictEqual(der([D({ top: top })])[0].asi, top - 4); assert.strictEqual(der([D({ top: top, yontem: 'KEMİK İLİĞİ' })])[0].asi, null);
});

test('açıklamada DLİ yazan periferik kayıtta aşı kendiliğinden kalkmaz; Veri Denetimi yöntemi DLİ yapmayı söyler', () => {
  const L = [D({ top: BUGUN + 10, aciklama: 'DLİ' }), D({ dno: 'T00000000005678', hk: 'AB99999C', ad: 'UYDURMA İKİ', yontem: 'DLİ', top: BUGUN + 10, aciklama: 'DLİ' }), D({ dno: 'T00000000009999', hk: 'AB77777C', ad: 'UYDURMA ÜÇ', yontem: 'KEMİK İLİĞİ', top: BUGUN + 10, aciklama: 'DLİ' })];
  const X1 = der(L); assert.strictEqual(X1[0].asi, BUGUN + 6); assert.ok(X1[0].dli && !X1[0].dliY && X1[1].dli);
  const k = VD.denetle({ state: { lists: L0(), donors: L, harcama: [], settings: {} }, D: X1, today: BUGUN, pool: [], hrows: [], yrows: [] }).kurallar.filter((z) => z.id === 'dliYontem')[0];
  assert.deepStrictEqual(k.kayitlar.map((r) => r.ref), [L[0].id]);
});

test('kaçıncı toplama: duran süreç sayılmaz; adlar “2. toplama”, “3. süreç · 2. toplama”', () => {
  const L = [D({ top: g(2026, 3, 10), sk: g(2026, 2, 20) }), D({ sk: g(2026, 6, 1), top: g(2026, 6, 20), aciklama: 'İPTAL' }), D({ yontem: 'DLİ', sk: g(2026, 11, 1), top: g(2026, 11, 20) }), D({ dno: 'T00000000005678', ad: 'BAŞKA DONÖR', hk: 'AB1' })];
  const x = der(L); assert.deepStrictEqual(x.map((y) => y.topSira), [1, 0, 2, 1]);
  assert.deepStrictEqual(x.map((y) => DT.surecAd(y)), ['1. toplama', '2. süreç', '3. süreç · 2. toplama', '']);
});

test('karar: toplama yapılmışsa yeni form yeni süreçtir (aynı hasta, aynı numara); 3. toplama da öyle', () => {
  const ilk = D({ sk: g(2026, 5, 20), top: g(2026, 6, 10) });
  let k = TPL.karar(der([ilk]), form({ sk: g(2026, 12, 20), top: g(2027, 1, 12) }), BUGUN);
  assert.deepStrictEqual([k.tur, k.hedef, k.sira], ['yeniSurec', null, 2]); assert.ok(/toplama yapıldı \(10\.06\.2026\)/.test(k.neden), k.neden);
  k = TPL.karar(der([ilk, D({ yontem: 'DLİ', sk: g(2026, 9, 1), top: g(2026, 9, 15) })]), form({ yontem: 'DLİ', sk: g(2026, 12, 20), top: g(2027, 1, 12) }), BUGUN);
  assert.deepStrictEqual([k.tur, k.sira], ['yeniSurec', 3]);
  // aynı sağlık kontrolü tarihi yazılsa da (DLİ’de eski kontrol geçerli olabilir) toplama yapılmışsa yenidir
  assert.strictEqual(TPL.karar(der([ilk]), form({ yontem: 'DLİ', sk: ilk.sk, top: g(2027, 1, 5) }), BUGUN).tur, 'yeniSurec');
});

test('karar: aynı sürecin değişikliği güncellemedir (aynı tarih, henüz yapılmamış toplama, bir hafta içindeki kayma, erteleme)', () => {
  const s = (o, f) => { const d = D(o), k = TPL.karar(der([d]), form(f), BUGUN); return [k.tur, k.hedef && k.hedef.d.id === d.id]; }, G = ['guncelle', true], Y = ['yeniSurec', null];
  assert.deepStrictEqual(s({ top: g(2026, 6, 10) }, { top: g(2026, 6, 10) }), G);                                  // aynı form ikinci kez
  assert.deepStrictEqual(s({ top: g(2026, 6, 10), aciklama: 'İPTAL' }, { top: g(2026, 6, 10) }), G);
  assert.deepStrictEqual(s({ top: g(2027, 1, 10), sk: BUGUN }, { top: g(2027, 2, 20), sk: BUGUN }), G);            // toplama ileride: tarih değişti
  assert.deepStrictEqual(s({ sk: BUGUN - 3 }, { sk: BUGUN - 3, top: g(2027, 1, 20) }), G);                         // toplama tarihi yeni belli oldu
  assert.deepStrictEqual(s({ top: BUGUN - 2 }, { top: BUGUN + 3 }), G);                                            // günü geçti, birkaç gün kaydı
  assert.deepStrictEqual(s({ top: BUGUN - 2 }, { top: BUGUN + 6 }), Y);
  assert.deepStrictEqual(s({ top: g(2026, 11, 1), aciklama: 'ERTELENDİ' }, { top: g(2027, 1, 20) }), G);
  assert.deepStrictEqual(s({ top: g(2026, 11, 1), aciklama: 'TOPLAMA İPTAL' }, { top: g(2027, 1, 20) }), Y);       // iptal edilen süreç kapanmıştır
  assert.deepStrictEqual(s({ top: g(2027, 1, 10) }, { top: g(2027, 2, 20), yontem: 'KEMİK İLİĞİ' }), G);           // yöntem değişti (periferik → kemik iliği)
  assert.deepStrictEqual(s({ top: g(2027, 1, 10) }, { top: g(2027, 2, 20), yontem: 'DLİ' }), Y);                   // DLİ ayrı toplamadır
  assert.deepStrictEqual(s({ top: g(2027, 1, 10), aciklama: 'DLİ' }, { top: g(2027, 1, 20), yontem: 'DLİ' }), G);  // eski kayıt biçimi: DLİ açıklamada
  assert.deepStrictEqual(s({ top: g(2027, 1, 10) }, { hk: 'ZZ00001Z', top: g(2027, 2, 20) }), Y);                  // aynı donör, başka hasta
});

test('karar: birden çok açık ve kapalı süreçte doğru olan bulunur; kişi numaradan, numara yoksa hasta kodu ve addan tanınır', () => {
  const a = D({ top: g(2026, 6, 10) }), b = D({ yontem: 'DLİ', top: g(2027, 1, 15) }), X1 = der([a, b]);
  assert.strictEqual(TPL.karar(X1, form({ yontem: 'DLİ', top: g(2027, 1, 25) }), BUGUN).hedef.d.id, b.id);
  assert.strictEqual(TPL.karar(X1, form({ top: g(2026, 6, 10) }), BUGUN).hedef.d.id, a.id);
  assert.strictEqual(TPL.karar(X1, form({ dno: 'T00000000007777', hk: 'YY1', ad: 'YENİ KİŞİ' }), BUGUN).tur, 'kisiYok');
  const c = D({ dno: '', top: g(2027, 1, 15) });
  assert.strictEqual(TPL.karar(der([c]), form({ top: g(2027, 1, 15) }), BUGUN).hedef.d.id, c.id);
  assert.strictEqual(TPL.karar(der([c]), form({ ad: 'BAŞKA DONÖR', top: g(2027, 1, 15) }), BUGUN).tur, 'kisiYok');   // aynı hastanın başka donörü
});

test('yeni süreçte kişi bilgisi son süreçten, orada boşsa öncekinden gelir; tarih, yöntem, personel ve aşı gelmez', () => {
  const X1 = der([D({ top: g(2026, 3, 1), tel: '0555 000 00 01', ikamet: 'ÖRNEK/KONYA' }), D({ top: g(2026, 9, 1), tel: '', ikamet: 'YENİ/KONYA' })]), k = TPL.kimlik(X1);
  assert.deepStrictEqual(k, { hk: 'AB12345C', dno: 'T00000000001234', ad: 'UYDURMA DONÖR', tel: '0555 000 00 01', ikamet: 'YENİ/KONYA', hastane: 'ETLİK', bolge: 'ÖRNEK NAKİL MERKEZİ İSTANBUL' });
});

test('Excel içe aktarma: iki süreç dosyada hangi sırada olursa olsun kendi kaydıyla eşlenir (kimlik ve personel ataması yer değiştirmez)', () => {
  const a = D({ top: g(2026, 6, 10), sk: g(2026, 5, 20) }), b = D({ yontem: 'DLİ', top: g(2026, 11, 10), sk: g(2026, 10, 20) }), y = (d, o) => Object.assign({}, d, { id: 'y' + d.id }, o);
  [[y(a), y(b)], [y(b), y(a)], [y(b, { top: g(2026, 11, 13) }), y(a, { personel: 'UYDURMA B' })]].forEach((yeni) => { const h = IA.harita([a, b], yeni); assert.deepStrictEqual([h[a.id], h[b.id]], ['y' + a.id, 'y' + b.id]); });
  // uygulamada yalnız ilk toplama varken dosyada ikincisi üstte: ilk kayıt ilkinde kalır, öbürü yeni gelir
  const f = IA.fark([a], [y(b), y(a)]); assert.deepStrictEqual([f.yeni.length, f.degisen.length, f.ayni, f.cikan.length], [1, 0, 1, 0]); assert.strictEqual(f.yeni[0].id, 'y' + b.id);
});

test('bölge paketi: Türkiye’de açılan 2. toplama yeni süreç olarak eklenir; var olan kayıt ona dönüşmez, tersi de olmaz', () => {
  const a = D({ top: g(2026, 6, 10), sk: g(2026, 5, 20) }), b = D({ yontem: 'DLİ', top: g(2026, 11, 10), sk: g(2026, 10, 20) }), p = (d, o) => Object.assign({}, d, { id: 'p' + d.id }, o);
  let e = BK.donorEsle([a], [p(b), p(a)]); assert.deepStrictEqual([e.cift.map((c) => c[1].id), e.yeniler.map((d) => d.id)], [['p' + a.id], ['p' + b.id]]);
  e = BK.donorEsle([b], [p(a)]); assert.deepStrictEqual([e.cift.length, e.yeniler.length], [0, 1]);
  // aynı sürecin iki tabloda farklı yazılmış tarihi (sağlık kontrolü aynı) eşlenir; talep tarihi aynıysa da eşlenir
  assert.strictEqual(BK.donorEsle([a], [p(a, { top: a.top + 45 })]).cift.length, 1);
  assert.strictEqual(BK.donorEsle([Object.assign({}, a, { tr: { talep: 100 } })], [p(a, { top: a.top + 90, sk: a.sk + 90, tr: { talep: 100 } })]).cift.length, 1);
  assert.strictEqual(BK.donorEsle([a], [p(a, { top: null, sk: null })]).cift.length, 1);
});

test('Türkiye kaynağından bölge kaydı: yöntem DLİ yazılır, G-CSF tarihi alınmaz, aşı planlanmaz', async () => {
  const eskiAlan = KT.alan, eskiBolge = KT.bolge, kayit = { hasta: 'AB12345C', barkod: 'T00000000001234', ad: 'Uydurma Donör', yontem: 'DLI', top: g(2027, 1, 20), sk: BUGUN, gcsf: g(2027, 1, 16), tm: 'ETLİK', nm: 'ÖRNEK MERKEZ', nmIl: 'İSTANBUL', cesit: 'TÜM SÜREÇ' };
  try {
    KT.alan = (T, i, k) => (kayit[k] == null ? '' : kayit[k]); KT.bolge = () => 3; const eskiP = BK.personel; BK.personel = () => ({ kendi: [], diger: [], bilinen: {} }); const KM = global.KM; global.KM = null;
    const R = BK.donorler({ n: 1, tur: 'mih' }, 3, { today: BUGUN }).donors[0]; BK.personel = eskiP; global.KM = KM;
    assert.strictEqual(R.yontem, 'DLİ'); assert.strictEqual(R.asiManual, null); assert.strictEqual(der([R])[0].asi, null);
  } finally { KT.alan = eskiAlan; KT.bolge = eskiBolge; }
});

test('Organizasyon Talebi: DLI yazan formdan yöntem DLİ okunur; PBSC ve BM değişmedi; iki yöntem yazıyorsa denetlenmesi istenir', () => {
  const oku = (y) => PDFText.parseTalep(PDFText.layout(TALEP({ hk: 'XX00011P', dno: 'T00000000001234', ad: 'UYDURMA DONÖR', yontem: y, sk: '20.12.2026', top: '12.01.2027', izlem: '01.02.2027' }), 1), L0());
  let p = oku('DLI'); assert.strictEqual(p.fields.yontem, 'DLİ'); assert.strictEqual(p.fields.top, g(2027, 1, 12)); assert.strictEqual(p.fields.hk, 'XX00011P'); assert.strictEqual(p.warn.length, 0);
  assert.strictEqual(oku('Donör Lenfosit İnfüzyonu').fields.yontem, 'DLİ');
  assert.strictEqual(oku('PBSC').fields.yontem, 'PERİFERİK'); assert.strictEqual(oku('BM / Kemik İliği').fields.yontem, 'KEMİK İLİĞİ'); assert.strictEqual(oku('').fields.yontem, undefined);
  p = oku('Periferik (DLI)'); assert.strictEqual(p.fields.yontem, 'DLİ'); assert.strictEqual(p.warn.length, 1);
});

test('Excel’e yazma ve geri okuma: DLİ satırında “Aşı yok”; dönüşte kayıt değişmez, fark çıkmaz', async () => {
  const L = [D({ yontem: 'DLİ', top: g(2026, 11, 10), sk: g(2026, 10, 20) }), D({ dno: 'T00000000005678', hk: 'AB99999C', ad: 'UYDURMA İKİ', top: g(2026, 11, 20) })], st = { lists: L0(), donors: L, settings: {} };
  const u8 = await X.exportDonors(st, DT.derive(st, BUGUN), BUGUN), im = await X.importWorkbook(u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.length), global.DT_DEFAULT_LISTS), Y = (im.state || im).donors;
  assert.deepStrictEqual(Y.map((d) => [d.yontem, d.asiManual]), [['DLİ', null], ['PERİFERİK', null]]);
  assert.strictEqual(IA.fark(L, Y).degisen.length, 0);
  assert.strictEqual(IA.fark([L[0]], [Object.assign({}, L[0], { id: 'z', asiManual: 'YOK' })]).degisen.length, 0);
  assert.strictEqual(IA.fark([L[1]], [Object.assign({}, L[1], { id: 'z', asiManual: 'YOK' })]).degisen.length, 1);
});

test('Çalışma Programı: DLİ toplama satırı yazılır ve öbür telefonda okunur', () => {
  const st = { lists: L0(), donors: [D({ yontem: 'DLİ', top: BUGUN + 1, bolge: '' })], settings: {}, overrides: {}, ekKons: [], ekGorevler: [], ajanda: [], planNotlar: [] };
  const X1 = DT.derive(st, BUGUN), pool = DT.buildPool(st, X1), r = DT.program(st, X1, pool, BUGUN + 1), metin = typeof r === 'string' ? r : r.text || r.metin || JSON.stringify(r);
  assert.ok(/DLİ TOPLAMA/.test(metin), metin.slice(0, 300));
  assert.ok(PA.ctx(st).islem.some((e) => e[0] === 'TOP' && e[1].indexOf('DLI TOPLAMA') >= 0));
  // öbür telefonda satır bu donörün toplama göreviyle eşlenir (tanınmayan satır kalmaz)
  const o = PA.oneri(st, X1, pool, PA.oku(st, { metin: metin }).coz, BUGUN + 1);
  assert.strictEqual(o.eslesmeyen.length, 0); assert.ok(o.ayniSay >= 1 || o.atama.length >= 1, JSON.stringify([o.ayniSay, o.atama.length]));
});

(async () => {
  for (const [ad, f] of T) { n++; try { await f(); ok++; console.log('  ✓ ' + ad); } catch (e) { console.log('  ✗ ' + ad + '\n    ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n    ')); } }
  console.log('Tekrar toplama ve DLİ (toplama.js) testleri: ' + ok + ' / ' + n + ' geçti'); process.exit(ok === n ? 0 : 1);
})();
