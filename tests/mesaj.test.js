'use strict';
/* Mesajlaşma modeli (js/mesaj.js) testleri: yalnız uydurma veri, tarayıcı ve veritabanı istemez. Kurallar: docs/mesajlasma.md */
const assert = require('assert'), path = require('path'); global.window = global;
const W = path.join(__dirname, '../app/src/main/assets/www/js'); ['logic', 'tckn', 'denetim', 'xlsx-io', 'gm', 'koor-tablo', 'veri-kaynagi', 'mesaj', 'mesaj-pg'].forEach((f) => require(path.join(W, f + '.js')));
const { DT, MSJ, MSJPG } = global, T = [], test = (ad, f) => T.push([ad, f]); let ok = 0;
const BUGUN = DT.serial(2027, 1, 20), an = (g, s, d) => Date.UTC(2027, 0, g, (s || 9) - 3, d || 0);   // Ocak 2027, İstanbul saati
const OAN = { birim: 'B:OAN', kisi: 'AYŞE ÖRNEK' }, OAN2 = { birim: 'B:OAN', kisi: 'CEM ÖRNEK' }, KES = { birim: 'K:es', kisi: 'DENİZ ÖRNEK' }, EGE = { birim: 'B:EGE', kisi: 'CAN ÖRNEK' };
const ben = (b, ek) => Object.assign({ birimler: [b.birim], kisi: b.kisi }, ek), ac = (b, birimler, o, z) => MSJ.olay('ac', null, b, Object.assign({ tur: 'konu', birimler, baslik: 'Numune tarihi', metin: 'Numune tarihi nedir?', sablon: 'numune', sonT: null }, o), z || an(10)), yaz = (b, k, m, z) => MSJ.olay('yaz', k.konu, b, { metin: m }, z);
const kur = (L) => MSJ.konular(L), G = (L) => { const g = MSJ.bosGunluk(); MSJ.birlestir(g, L); return g; };

test('birimler: üç Koordinasyon birimi ve 18 bölge; kodlar veri kaynağındakilerle aynı, adlar tekil', () => {
  const B = MSJ.birimler(); assert.strictEqual(B.length, 21); assert.strictEqual(new Set(B.map((b) => b.ad)).size, 21); assert.deepStrictEqual(MSJ.bolgeler().map((b) => b.id.slice(2)), global.VK.BOLGE_KOD);
  MSJ.bolgeler().forEach((b, i) => assert.ok(DT.MERKEZLER[i][0] === b.kisa + ' GVM' && MSJ.bolgeBirim(i) === b.id)); assert.ok(!B.some((b) => /GVM/.test(b.ad))); assert.strictEqual(MSJ.bolgeBirim(18), '');
});
test('hazır konular geçerlidir: her yönde ve birimde en az bir konu, yazıları kurallara uyar', () => {
  MSJ.SABLON.forEach((s) => { assert.ok(s.ad.length <= 40 && s.cevap.length, s.k); s.cevap.forEach((c) => assert.ok((c.metin != null) + (c.yaz != null) + (c.tarih != null) === 1, s.k + ' ' + c.ad)); if (s.metin) assert.strictEqual(MSJ.dogrula(ac(KES, ['K:es', 'B:OAN'], { metin: s.metin, baslik: s.ad, sablon: s.k })), ''); });
  ['K:es', 'K:mih', 'K:mali'].forEach((k) => { assert.ok(MSJ.sablonlar(k, 'B:OAN').length >= 2); assert.ok(MSJ.sablonlar('B:OAN', k).length >= 2); }); assert.deepStrictEqual(MSJ.sablonlar('B:OAN', 'B:OAN').map((s) => s.k), ['gorev']); assert.deepStrictEqual(MSJ.sablonlar('B:OAN', 'B:EGE').map((s) => s.k), ['devir']);
  MSJ.SABLON.forEach((s) => s.cevap.forEach((c) => { if (c.tarih) assert.ok(MSJ.ALAN[c.tarih]); }));
});
test('T.C. Kimlik No yazılamaz; donör numarası, telefon ve tarih engellenmez; denetim karakteri ve yarım simge atılır', () => {
  ['10000000146', 'No:10000000146.', '100 000 001 46', '100.000.001.46'].forEach((x) => assert.ok(MSJ.tcVar(x), x)); ['T00100000001465', '05321234567', '0532 123 45 67', '12345678901', '01.01.2027 10000', '110000000146'].forEach((x) => assert.ok(!MSJ.tcVar(x), x));
  assert.ok(/T\.C\. Kimlik No yazılmaz/.test(MSJ.dogrula(yaz(KES, { konu: 'abcdefgh' }, 'x 10000000146', an(1)))));
  assert.strictEqual(MSJ.temiz('a\u0000b\r\nc\td\u0007 😀\uD83D e\uDE00'), 'ab\nc\td 😀 e'); assert.strictEqual(MSJ.dogrula(yaz(KES, { konu: 'abcdefgh' }, 'a\u0000', an(1))), 'Mesaj içinde okunamayan karakter var');
});
test('birleştirme: aynı olay bir kez; sunucu numarası işlenir; içerik değişmez; hatalı olay alınmaz; sıra gelişten bağımsız', () => {
  const a = ac(KES, ['K:es', 'B:OAN']), b = yaz(OAN, a, 'Yarın', an(10, 11)), c = yaz(KES, a, 'Teşekkürler', an(10, 12)), g = G([a, b]); let R = MSJ.birlestir(g, [b, c, { id: 'x' }]); assert.deepStrictEqual([R.yeni.length, R.ayni, R.hatali.length], [1, 1, 1]); assert.strictEqual(MSJ.bekleyen(g).length, 3); assert.strictEqual(MSJ.bekleyen(g, ['B:OAN']).length, 1);
  const rev = g.rev; R = MSJ.birlestir(g, [Object.assign({}, a, { no: 7, alindi: '2027-01-10T09:00:00.000Z', g: { sonT: null, metin: a.g.metin, tur: 'konu', baslik: a.g.baslik, sablon: 'numune', birimler: a.g.birimler } })]); assert.deepStrictEqual([R.ayni, R.hatali.length, g.olaylar[0].no, g.rev > rev], [1, 0, 7, true], 'alan sırası farkı içerik farkı değildir');
  assert.strictEqual(MSJ.birlestir(g, [Object.assign({}, b, { g: { metin: 'Bugün' } })]).hatali[0].neden, 'Aynı kimlikle başka içerik'); assert.strictEqual(g.olaylar[1].g.metin, 'Yarın');
  const S = (L) => JSON.stringify(kur(L).map((k) => k.mesaj.map((m) => m.metin))); assert.strictEqual(S([a, b, c]), S([c, a, b])); assert.deepStrictEqual(kur([b, c]), [], 'açılışı gelmemiş konu gösterilmez');
});
test('okunmayan, okundu ve iletim işareti kişi bazındadır; yazan öncekileri okumuştur', () => {
  const a = ac(KES, ['K:es', 'B:OAN']), L = [a], K = () => kur(L)[0]; assert.deepStrictEqual([MSJ.okunmayan(K(), ben(OAN)), MSJ.okunmayan(K(), ben(KES)), MSJ.iletim(K(), 0)], [1, 0, 'bekliyor']); a.no = 1; assert.strictEqual(MSJ.iletim(K(), 0), 'gitti');
  L.push(MSJ.olay('oku', a.konu, OAN, { kadar: a.id }, an(10, 10))); assert.deepStrictEqual([MSJ.okunmayan(K(), ben(OAN)), MSJ.okunmayan(K(), ben(OAN2)), MSJ.iletim(K(), 0)], [0, 1, 'okundu']);
  L.push(yaz(OAN2, a, 'Ben yazdım', an(10, 11))); assert.deepStrictEqual([MSJ.okunmayan(K(), ben(OAN2)), MSJ.okunmayan(K(), ben(OAN)), MSJ.okunmayan(K(), ben(KES))], [0, 1, 1]);
});
test('geri alınan ya da sunucunun kabul etmediği yanıt, yanıt sayılmaz: iş bekleyende kalır, süre sonraki yanıttan hesaplanır', () => {
  const a = ac(KES, ['K:es', 'B:OAN'], { sonT: BUGUN - 2 }), y = yaz(OAN, a, 'Yarın', an(11)), K = (L) => kur(L)[0], durum = (k) => [MSJ.kimde(k), MSJ.yanitlandi(k), MSJ.gecikti(k, BUGUN), !!MSJ.ilkYanit(k)];
  assert.deepStrictEqual(durum(K([a, y])), ['', true, false, true]); assert.deepStrictEqual(durum(K([a, y, MSJ.olay('geri', a.konu, OAN, { olay: y.id }, an(12))])), ['B:OAN', false, true, false]);
  assert.deepStrictEqual(durum(K([a, Object.assign({}, y, { ret: 'Yetki yok' })])), ['B:OAN', false, true, false]);
  const z = yaz(OAN, a, 'Cuma', an(13)); assert.strictEqual(MSJ.ilkYanit(K([a, y, MSJ.olay('geri', a.konu, OAN, { olay: y.id }, an(12)), z])).id, z.id);
});
test('kimden bekleniyor ve geciken: soran yanıt alınca konu gecikmiş sayılmaz; kapanınca kimsede değildir; yazılınca yeniden açılır', () => {
  const a = ac(KES, ['K:es', 'B:OAN'], { sonT: BUGUN - 2 }), L = [a], K = () => kur(L)[0]; assert.deepStrictEqual([MSJ.kimde(K()), MSJ.bende(K(), ben(OAN)), MSJ.gecikti(K(), BUGUN), MSJ.sonYazi(K(), BUGUN)], ['B:OAN', true, true, ['2 gün geçti', 'gec']]);
  L.push(yaz(OAN, a, 'Yarın', an(11))); assert.deepStrictEqual([MSJ.kimde(K()), MSJ.yanitlandi(K()), MSJ.bende(K(), ben(KES)), MSJ.gecikti(K(), BUGUN), MSJ.sonYazi(K(), BUGUN)], ['', true, false, false, null]); assert.strictEqual(MSJ.kimde(kur(L.concat(yaz(OAN, a, 'Hangi bağışçı?', an(11, 10))))[0]), 'K:es', 'karşı soru: sıra soranda'); L.push(MSJ.olay('durum', a.konu, KES, { durum: 'kapandi' }, an(12))); assert.deepStrictEqual([K().durum, MSJ.kimde(K()), K().kapayan.kisi], ['kapandi', '', 'DENİZ ÖRNEK']);
  L.push(yaz(OAN, a, 'Bir şey daha', an(13))); assert.strictEqual(K().durum, 'acik'); L.push(MSJ.olay('sure', a.konu, KES, { sonT: BUGUN }, an(14))); L.push(yaz(KES, a, 'Bekliyoruz', an(15))); assert.deepStrictEqual(MSJ.sonYazi(K(), BUGUN), ['Son gün bugün', 'bugun']);
});
test('Personel yalnız kendine atananı, adına yazılanı ve yazdığını görür; duyuruyu görür; başka bölgeninkini kimse görmez', () => {
  const a = ac(KES, ['K:es', 'B:OAN']), p = ben(OAN2, { personel: true }), g = (L, b) => MSJ.gorur(kur(L)[0], b); assert.deepStrictEqual([g([a], ben(OAN)), g([a], p), g([a], ben(EGE))], [true, false, false]);
  assert.ok(g([a, MSJ.olay('ata', a.konu, OAN, { kisi: 'Cem Örnek' }, an(11))], p)); assert.ok(g([a, yaz(OAN2, a, 'x', an(11))], p)); assert.ok(!g([a, yaz(OAN, a, 'x', an(11))], p)); assert.ok(g([ac(OAN, ['B:OAN'], { kime: 'CEM ÖRNEK' })], p));
  assert.ok(g([ac(KES, ['K:es', 'B:OAN', 'B:EGE'], { tur: 'duyuru' })], p)); assert.ok(!g([a], ben({ birim: 'B:OAN', kisi: '' }, { personel: true })));
});
test('duyuru: bölge cevap yazamaz; okuyan ve okumayan bölgeler; dosyada başka bölgenin okuması yoktur', () => {
  const d = ac(KES, ['K:es', 'B:OAN', 'B:EGE'], { tur: 'duyuru' }), L = [d, yaz(OAN, d, 'cevap', an(11)), MSJ.olay('oku', d.konu, EGE, { kadar: d.id }, an(12)), MSJ.olay('durum', d.konu, OAN, { durum: 'kapandi' }, an(12))], k = kur(L)[0]; assert.deepStrictEqual([k.mesaj.length, k.durum], [1, 'acik']);
  assert.deepStrictEqual([MSJ.duyuruOkuma(k).okuyan.map((x) => x.birim), MSJ.duyuruOkuma(k).okumayan], [['B:EGE'], ['B:OAN']]); const p = MSJ.paket(G(L), KES, 'B:OAN'); assert.ok(!p.olaylar.some((o) => o.birim === 'B:EGE')); assert.strictEqual(MSJ.paket(G(L), KES, 'K:es').olaylar.filter((o) => o.birim === 'B:EGE').length, 1); assert.strictEqual(MSJ.paket(G(L.concat(ac(KES, ['K:es', 'B:GMR']))), OAN, 'K:es').olaylar.filter((o) => o.tip === 'ac').length, 1, 'aynı cihazdaki başka bölgenin yazışması dosyaya girmez');
  assert.strictEqual(MSJ.dogrula(ac(OAN, ['B:OAN', 'B:EGE'], { tur: 'duyuru' })), 'Duyuruyu Koordinasyon birimleri gönderir');
});
test('geri alma: yalnız yazan kendi mesajını; metin görünmez, kayıt günlükte durur', () => {
  const a = ac(KES, ['K:es', 'B:OAN']), b = yaz(OAN, a, 'yanlış', an(11)), L = [a, b]; assert.strictEqual(kur(L.concat(MSJ.olay('geri', a.konu, OAN2, { olay: b.id }, an(12))))[0].mesaj[1].geri, false); const k = kur(L.concat(MSJ.olay('geri', a.konu, OAN, { olay: b.id }, an(12))))[0]; assert.deepStrictEqual([k.mesaj[1].geri, k.mesaj[1].metin], [true, '']); assert.strictEqual(MSJ.okunmayan(k, ben(KES)), 0); assert.strictEqual(b.g.metin, 'yanlış');
});
test('dosya: hedef birimin konuları, bütünlük özeti; değişen, başkasına ait ve yeni sürümlü dosya alınmaz; gidiş dönüş kayıpsız', () => {
  const a = ac(KES, ['K:es', 'B:OAN']), e = ac(KES, ['K:es', 'B:EGE']), c = ac(OAN, ['B:OAN']), g = G([a, e, c, yaz(OAN, a, 'Yarın 😀 “tırnak”', an(11))]), p = JSON.parse(JSON.stringify(MSJ.paket(g, KES, 'B:OAN', '2027-01-20T09:00:00Z'))); assert.deepStrictEqual([p.olaylar.length, p.olaylar.some((o) => o.konu === e.konu || o.konu === c.konu)], [2, false], 'yalnız iki birimin taraf olduğu konu');
  assert.strictEqual(MSJ.paketSorun(p, ben(OAN)), ''); assert.ok(/Ege|Orta Anadolu/.test(MSJ.paketSorun(p, ben(EGE)))); assert.ok(/değişmiş/.test(MSJ.paketSorun(Object.assign({}, p, { olaylar: p.olaylar.slice(1) }), ben(OAN)))); assert.ok(/güncelleyin/.test(MSJ.paketSorun(Object.assign({}, p, { surum: 2 }), ben(OAN)))); assert.ok(/mesaj dosyası değil/.test(MSJ.paketSorun({}, ben(OAN))));
  const h = MSJ.bosGunluk(); assert.strictEqual(MSJ.birlestir(h, p.olaylar).yeni.length, 2); assert.strictEqual(MSJ.birlestir(h, p.olaylar).yeni.length, 0); assert.strictEqual(kur(h.olaylar).filter((k) => k.id === a.konu)[0].mesaj[1].metin, 'Yarın 😀 “tırnak”'); assert.strictEqual(MSJ.dosyaAdi('B:OAN', BUGUN), 'DonorTakip_Mesaj_BOAN_2027-01-20.json');
});
test('süzgeç, arama ve sayılar', () => {
  const a = ac(KES, ['K:es', 'B:OAN'], { sonT: BUGUN - 1 }), b = ac(OAN, ['B:OAN', 'K:es'], { baslik: 'İzin yazısı' }), c = ac(KES, ['K:es', 'B:OAN'], { baslik: 'Eski' }), d = ac(KES, ['K:es', 'B:OAN'], { tur: 'duyuru', baslik: 'Form' }), L = [a, b, c, MSJ.olay('oku', c.konu, OAN, { kadar: c.id }, an(11)), MSJ.olay('durum', c.konu, KES, { durum: 'kapandi' }, an(12)), d], K = kur(L), s = (f, q) => MSJ.suz(K, f, q || '', ben(OAN), BUGUN).map((k) => k.baslik).sort();
  assert.deepStrictEqual([s(''), s('bende'), s('karsida'), s('gec'), s('duyuru'), s('kapali')], [['Form', 'Numune tarihi', 'İzin yazısı'], ['Numune tarihi'], ['İzin yazısı'], ['Numune tarihi'], ['Form'], ['Eski']]); assert.deepStrictEqual([s('', 'IZIN'), s('', 'deniz form'), s('', 'koordinasyon eski')], [['İzin yazısı'], ['Form'], ['Eski']], 'arama bütün yazışmalarda');
  assert.deepStrictEqual(MSJ.sayilar(K, ben(OAN), BUGUN), { okunmayan: 2, konu: 2, acik: 3, bende: 1, karsida: 1, gec: 1, bendeGec: 1, duyuru: 1, kapali: 1 });
});
test('istatistik: yanıt süresi, ortanca, zamanında; duyuru ve birim içi sayılmaz', () => {
  const L = [], ek = (b, birimler, o, g, yanit) => { const a = ac(b, birimler, o, an(g)); L.push(a); if (yanit) L.push(yaz({ birim: birimler.filter((x) => x !== b.birim)[0], kisi: 'X' }, a, 'y', an(g) + yanit * 3600000)); return a; };
  ek(KES, ['K:es', 'B:OAN'], { sonT: DT.serial(2027, 1, 11) }, 10, 2); ek(KES, ['K:es', 'B:OAN'], { sonT: DT.serial(2027, 1, 11) }, 10, 50); ek(KES, ['K:es', 'B:EGE'], { sonT: DT.serial(2027, 1, 12), sablon: 'dtl' }, 11); ek(OAN, ['B:OAN', 'K:es'], {}, 12, 10); ek(OAN, ['B:OAN'], {}, 12); ek(KES, ['K:es', 'B:OAN'], { tur: 'duyuru' }, 12); ek(KES, ['K:es', 'B:OAN'], { sonT: BUGUN + 5 }, 19);
  const R = MSJ.istatistik(kur(L), BUGUN), t = R.top; assert.deepStrictEqual([t.n, t.acik, t.gec, t.yanit, t.ortanca, Math.round(t.ort * 100) / 100, t.sureli, t.zamaninda], [5, 5, 1, 3, 10, 20.67, 3, 1]);
  assert.deepStrictEqual(R.birim.map((x) => [x.k, x.n, x.ortanca]), [['B:OAN', 3, 26], ['B:EGE', 1, null], ['K:es', 1, 10]]); assert.strictEqual(MSJ.istatistik(kur(L), BUGUN, { bas: DT.serial(2027, 1, 12) }).top.n, 2); assert.deepStrictEqual([null, 0.4, 10, 47.96, 60].map(MSJ.sureYazi), ['–', '24 dk', '10 sa', '48 sa', '2,5 gün']);
});
test('30.000 olayda hesap hızlıdır; veritabanı yazısı tırnaktan kaçamaz', () => {
  const L = []; for (let i = 0; i < 6000; i++) { const a = ac(KES, ['K:es', 'B:OAN'], {}, an(1) + i * 1000); L.push(a); for (let j = 0; j < 4; j++) L.push(yaz(j % 2 ? KES : OAN, a, 'm' + j, an(1) + i * 1000 + j)); } L.forEach((o, i) => { o.no = i + 1; o.alindi = o.zaman; });
  const t = Date.now(), K = kur(L); MSJ.sayilar(K, ben(OAN), BUGUN); MSJ.istatistik(K, BUGUN); assert.ok(Date.now() - t < 2500, (Date.now() - t) + ' ms'); assert.strictEqual(K.length, 6000);
  ["a'b", '$m$; DROP', '$mx$ $m', '\\'].forEach((s) => { const y = MSJPG.yazi(s), e = /^\$(mx*)\$/.exec(y)[0]; assert.ok(y.endsWith(e) && y.slice(e.length, -e.length) === s && s.indexOf(e) < 0, y); }); const q = MSJPG.sql(); assert.ok(!/GRANT (SELECT|INSERT|ALL)/.test(q), 'tablolara doğrudan yetki verilmez'); assert.ok(!/SECURITY DEFINER(?! SET search_path)/.test(q));
});
(async () => { for (const t of T) { try { await t[1](); ok++; console.log('  ✓ ' + t[0]); } catch (e) { console.log('  ✗ ' + t[0] + '\n    ' + String((e && e.stack) || e).split('\n').slice(0, 14).join('\n    ')); } } console.log('Mesajlaşma modeli: ' + ok + ' / ' + T.length + ' geçti'); process.exit(ok === T.length ? 0 : 1); })();
