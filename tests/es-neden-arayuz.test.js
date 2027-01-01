'use strict';
/*
 * Eşleşme kaydında Sonuç: Vazgeçme ve Sistem İnaktivasyonu alt başlıkları, kamuoyu etkisinin sebebi, Vefat → Kalıcı Red, istatistik (gerçek tarayıcı).
 * Yalnız uydurma veri. Kurallar: docs/es-neden.md
 * Çalıştırma: node tests/es-neden-arayuz.test.js · DT_EKRAN=<klasör> verilirse ekran görüntüleri yazılır. Kalite kapısındadır.
 */
const http = require('http'), fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; } catch (e) { console.error('playwright bulunamadı: npm i playwright && npx playwright install chromium'); process.exit(2); }
const KOK = path.join(__dirname, '..'), WWW = path.join(KOK, 'app/src/main/assets/www'), ARAYUZ = path.join(KOK, 'masaustu/arayuz');
const TIP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff': 'font/woff', '.svg': 'image/svg+xml', '.json': 'application/json' };
const BUGUN = '2026-12-30', EKRAN = process.env.DT_EKRAN || '';
function sunucu() {
  return http.createServer((q, r) => {
    let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') u = '/index.html';
    const pc = /[?&]pc=1/.test(q.url) || /[?&]pc=1/.test(q.headers.referer || ''), mas = u.startsWith('/_masaustu/'), taban = mas ? ARAYUZ : WWW, f = path.normalize(path.join(taban, mas ? u.slice(11) : u));
    if (!f.startsWith(taban) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end(); }
    let b = fs.readFileSync(f);
    if (u === '/index.html' && pc) b = Buffer.from(b.toString().replace('</head>', '<link rel="stylesheet" href="_masaustu/masaustu.css">\n</head>').replace('</body>', '<script src="_masaustu/arayuz.js"></script>\n</body>'));
    r.setHeader('content-type', TIP[path.extname(f)] || 'application/octet-stream'); r.end(b);
  });
}
const KOPRU = () => {
  window.AndroidBridge = { appVersion: () => '1.0.130', hasOutlook: () => false, sonHata: () => '', copyText: () => {}, shareText: () => {}, shareWhatsApp: () => {}, shareEmail: () => {}, shareFile: () => {},
    saveFile: () => { setTimeout(() => window.onNativeFileSaved && window.onNativeFileSaved(true), 10); }, ayarAc: () => {}, toast: () => {}, whatsappUygulamalari: () => '[]', panoOku: () => '', ocrSec: () => true,
    bildirimIzniIste: () => {}, hatirlatmaKur: () => {}, hatirlatmaDurum: () => '{}', hatirlatmaDene: () => {}, giBildirimKur: () => {}, giBildirimDurum: () => '{}' };
};
// devrettiğimiz dışında: 2025’te Bağışçı Vazgeçti, 2026’da Bağışçı Kaynaklı İptal ve Bağışçı Kaynaklı İnaktivasyon (Türkiye tablosundaki yazılışlar), bir eski neden
const TOHUM = () => {
  const s = JSON.parse(JSON.stringify(DTApp.state())), g = DT.serial; s.settings.merkez = DT.merkezVarsayilan('OABKM'); s.lists.personel = ['UYDURMA PERSONEL'];
  DTApp.replaceState(s, ''); DTApp.commit();
  const K = (o) => Object.assign(ES.yeni(), { gvm: 'Orta Anadolu GVM', kbm: ES.KBM[0], devir: 'Devir Yok', cins: 'Erkek', nDurum: 'Alınmadı', tur: 'TC Vatandaşı' }, o), E = DTApp.es(); E.bas = 2024; E.kayitlar.length = 0;
  [K({ id: 'k1', no: 1, unit: 'T00550000000101', ad: 'UYDURMA BİR', talep: g(2025, 3, 3), durum: 'Bağışçı Vazgeçti', neden: 'Zamanının Uygun Olmaması' }),
    K({ id: 'k2', no: 2, unit: 'T00550000000202', ad: 'UYDURMA İKİ', talep: g(2026, 4, 7), durum: 'Bağışçı Kaynaklı İptal', neden: 'Korku ( Ağrı , İğne, Anestezi vb )' }),
    K({ id: 'k3', no: 3, unit: 'T00550000000303', ad: 'UYDURMA ÜÇ', talep: g(2026, 6, 1), durum: 'Bağışçı Kaynaklı İnaktivasyon', neden: 'Kamuoyu Olumsuz Etkileri' }),
    K({ id: 'k4', no: 4, unit: 'T00550000000404', ad: 'UYDURMA DÖRT', talep: g(2026, 7, 1), durum: 'Sistem İnaktivasyonu', neden: 'Ulaşılamadı' }),
    K({ id: 'k5', no: 5, unit: 'T00550000000505', ad: 'UYDURMA BEŞ', talep: g(2026, 8, 1), durum: 'Nakil', nDurum: 'Alındı' })].forEach((r) => E.kayitlar.push(r));
  DTApp.esDegisti(); return true;
};
let gecen = 0; const hata = [];
const denet = (ad, k, a) => { if (k) { gecen++; console.log('  ✓ ' + ad); } else { hata.push(ad); console.log('  ✗ ' + ad + (a !== undefined ? ' → ' + (typeof a === 'string' ? a : JSON.stringify(a)).slice(0, 600) : '')); } };

(async () => {
  const srv = sunucu(); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const TABAN = 'http://127.0.0.1:' + srv.address().port + '/index.html?today=' + BUGUN, sayfaHata = [];
  const br = await chromium.launch(process.env.DT_CHROME ? { executablePath: process.env.DT_CHROME, args: ['--no-sandbox'] } : {});
  const ac = async (pc) => {
    const ctx = await br.newContext(pc ? { viewport: { width: 1366, height: 900 }, locale: 'tr-TR', timezoneId: 'Europe/Istanbul' } : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'tr-TR', timezoneId: 'Europe/Istanbul' });
    await ctx.addInitScript(KOPRU); const p = await ctx.newPage();
    p.on('pageerror', (e) => sayfaHata.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/favicon|ERR_FILE_NOT_FOUND|Failed to load resource/.test(m.text())) sayfaHata.push(m.text()); });
    await p.goto(TABAN + (pc ? '&pc=1' : '')); await hazir(p); await p.evaluate(TOHUM); await p.waitForTimeout(500); return { ctx, p };
  };
  const hazir = (p) => p.waitForFunction(() => window.DTApp && document.querySelector('#view').children.length, null, { timeout: 30000 });
  const git = async (p, h) => { await p.evaluate((x) => { location.hash = x; }, h); await p.waitForTimeout(450); };
  const metin = (p, s) => p.evaluate((q) => { const e = document.querySelector(q); return e ? e.innerText.replace(/\s+/g, ' ') : ''; }, s || '#view');
  const ekran = async (p, ad) => { if (EKRAN) { fs.mkdirSync(EKRAN, { recursive: true }); await p.screenshot({ path: path.join(EKRAN, ad + '.png') }); } };
  const yaz = (p, ad, v) => p.evaluate((o) => { const f = document.querySelector('#esform'), e = f[o.ad]; if (e instanceof RadioNodeList) { const r = [...e].filter((x) => x.value === o.v)[0]; r.click(); return; }
    e.value = o.v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, { ad, v });
  const kaydet = async (p) => { await p.evaluate(() => document.querySelector('#esform .btn.pri').click()); await p.waitForTimeout(600); };
  const gorunur = (p, s) => p.evaluate((q) => { const e = document.querySelector(q); return !!(e && e.offsetParent); }, s);
  const deger = (p, ad) => p.evaluate((a) => document.querySelector('#esform')[a].value, ad);
  const kayit = (p, ad) => p.evaluate((a) => { const r = DTApp.es().kayitlar.filter((x) => x.ad === a)[0]; return r ? JSON.parse(JSON.stringify(r)) : null; }, ad);
  try {
    const secenek = (p, ad) => p.evaluate((a) => [...document.querySelector('#esform')[a].options].map((o) => o.value).filter(Boolean), ad), alfabetik = (L) => JSON.stringify([...L].sort((a, b) => a.localeCompare(b, 'tr'))) === JSON.stringify(L);
    const yeni = async (p, no, ad) => { await git(p, '#/es/kayit/yeni'); await yaz(p, 'unit', 'T005500000' + no); await yaz(p, 'ad', ad); await yaz(p, 'talep', '2026-12-01'); };
    console.log('A. Durum ve alt başlıkları');
    let { ctx, p } = await ac(false), m, r, L; await git(p, '#/es/kayit/yeni'); L = await secenek(p, 'durum');
    denet('Durum’da tek “Vazgeçme” var; üç eski ad seçenek değil; liste alfabetik', L.filter((x) => /Vazge|Bağışçı Kaynaklı/.test(x)).join() === 'Vazgeçme' && alfabetik(L), L);
    denet('sonuç seçilmeden neden sorulmaz', !(await gorunur(p, '#esNeden')));
    await yaz(p, 'durum', 'Vazgeçme'); L = await secenek(p, 'neden'); denet('Vazgeçme: 18 alt başlık, Türkçe alfabetik', L.length === 18 && alfabetik(L) && L[0] === 'Aile Baskısı' && L[17] === 'Zamanın Uygun Olmaması' && await gorunur(p, '#esNeden'), L);
    denet('başlık “Vazgeçme nedeni”, red durumu bölümü açık', (await metin(p, '#esNedenL')) === 'Vazgeçme nedeni' && await gorunur(p, '#esRed')); await ekran(p, 'n1_vazgecme');
    await yaz(p, 'neden', 'Aile Baskısı'); await yaz(p, 'durum', 'Sistem İnaktivasyonu'); L = await secenek(p, 'neden');
    denet('Sistem İnaktivasyonu: 7 alt başlık, alfabetik; önceki neden kalmaz', L.join('|') === 'Askeri Görev Sebebiyle|Tıbbi Red|Tutuklu ve Hükümlü Olması|Ulaşılamadı|Vefat|Yaş Sınırının Dolması|Yurt Dışı Öğrenim ve İş Nedenleri' && (await deger(p, 'neden')) === '', L);
    await yaz(p, 'durum', 'Vazgeçme'); denet('geri dönülünce seçilmiş neden gelir', (await deger(p, 'neden')) === 'Aile Baskısı');
    await yaz(p, 'durum', 'Nakil'); denet('başka sonuçta neden kapalı ve boş', !(await gorunur(p, '#esNeden')) && (await deger(p, 'neden')) === '');

    console.log('B. Kamuoyu etkisi: sebep');
    await yeni(p, '00606', 'UYDURMA ALTI'); await yaz(p, 'durum', 'Vazgeçme'); denet('sebep kutusu başka nedende yok', !(await gorunur(p, '#esKamu'))); await yaz(p, 'neden', 'Kamuoyu Olumsuz Etkileri');
    denet('Kamuoyu Olumsuz Etkileri seçilince sebep yazma kutusu çıkar', await gorunur(p, '#esKamu')); await yaz(p, 'nedenAc', '  Uydurma   haber '); await ekran(p, 'n2_kamuoyu'); await kaydet(p); r = await kayit(p, 'UYDURMA ALTI');
    denet('kayıt: Vazgeçme, neden ve sebep', r && r.durum === 'Vazgeçme' && r.neden === 'Kamuoyu Olumsuz Etkileri' && r.nedenAc === 'Uydurma haber', r && [r.durum, r.neden, r.nedenAc]);
    await git(p, '#/es/kayit/k3'); denet('önceki sebep öneri olarak gelir', await p.evaluate(() => [...document.querySelectorAll('#esNedenD option')].some((o) => o.value === 'Uydurma haber'))); await yaz(p, 'nedenAc', 'uydurma haber'); await kaydet(p); r = await kayit(p, 'UYDURMA ÜÇ');
    denet('eski kaydın tablodaki sonucu değiştirilmez, sebep eklenir', r.durum === 'Bağışçı Kaynaklı İnaktivasyon' && r.nedenAc === 'uydurma haber', [r.durum, r.nedenAc]);
    await git(p, '#/es/kayit/' + (await kayit(p, 'UYDURMA ALTI')).id); await yaz(p, 'neden', 'Aile Baskısı'); denet('neden değişince kutu kapanır', !(await gorunur(p, '#esKamu'))); await yaz(p, 'neden', 'Kamuoyu Olumsuz Etkileri'); await kaydet(p);

    console.log('C. Vefat: doğrudan kalıcı red');
    await yeni(p, '00707', 'UYDURMA YEDİ'); await yaz(p, 'durum', 'Sistem İnaktivasyonu'); await yaz(p, 'neden', 'Vefat');
    denet('Kalıcı Red kendiliğinden seçilir, başka seçenek kapalıdır, tarih bugün', (await deger(p, 'red')) === 'Kalıcı Red' && (await deger(p, 'redT')) === BUGUN && await p.evaluate(() => [...document.querySelector('#esform').red].filter((x) => x.value !== 'Kalıcı Red').every((x) => x.disabled))); await p.evaluate(() => document.querySelector('#esRed').scrollIntoView({ block: 'center' })); await ekran(p, 'n3_vefat');
    await yaz(p, 'neden', 'Askeri Görev Sebebiyle'); denet('neden değişince kendiliğinden konan seçim geri alınır', (await deger(p, 'red')) === ''); await yaz(p, 'neden', 'Vefat'); await kaydet(p); r = await kayit(p, 'UYDURMA YEDİ');
    denet('kayıt: Sistem İnaktivasyonu, Vefat, Kalıcı Red', r && r.durum === 'Sistem İnaktivasyonu' && r.neden === 'Vefat' && r.red === 'Kalıcı Red' && !r.redSure, r && [r.durum, r.neden, r.red]);

    console.log('D. Eski kayıtlar');
    await git(p, '#/es/kayit/k1'); denet('“Bağışçı Vazgeçti” formda Vazgeçme, nedeni listedeki adıyla seçili', (await deger(p, 'durum')) === 'Vazgeçme' && (await deger(p, 'neden')) === 'Zamanın Uygun Olmaması'); await yaz(p, 'pers', 'UYDURMA PERSONEL'); await kaydet(p); r = await kayit(p, 'UYDURMA BİR');
    denet('başka alan düzenlenince eski yazılışlar korunur', r.durum === 'Bağışçı Vazgeçti' && r.neden === 'Zamanının Uygun Olmaması' && r.pers === 'UYDURMA PERSONEL', [r.durum, r.neden]);
    await git(p, '#/es/kayit/k4'); denet('Ulaşılamadı yazılı eski kayıtta neden listeden seçilidir', (await deger(p, 'neden')) === 'Ulaşılamadı' && (await secenek(p, 'neden')).length === 7);
    await git(p, '#/es/kayitlar'); m = await metin(p); denet('kayıt listesinde rozetler: Vazgeçme; eski adlar yazmaz', /Vazgeçme/.test(m) && !/Bağışçı Vazgeçti|Bağışçı Kaynaklı/.test(m));

    console.log('E. İstatistik');
    await git(p, '#/es/vazgecme'); m = await metin(p); await ekran(p, 'n4_istatistik'); denet('4 vazgeçme, 2 inaktivasyon, 2 kamuoyu etkisi', /4 Vazgeçme/.test(m) && /2 Sistem inaktivasyonu/.test(m) && /2 Kamuoyu etkisi/.test(m), m.slice(0, 500));
    denet('neden tabloları: yıl sütunlarıyla', /Zamanın Uygun Olmaması 0 1 0 1/.test(m) && /Kamuoyu Olumsuz Etkileri 0 0 2 2/.test(m) && /Ulaşılamadı 0 0 1 1/.test(m), m.slice(500, 1800));
    denet('kamuoyu sebepleri: aynı sebep birlikte sayılır', /(Uydurma|uydurma) haber 2 %100/.test(m.replace(/100%|% ?100/g, '%100')), m.slice(m.indexOf('Kamuoyu olumsuz etkileri'), m.indexOf('Kamuoyu olumsuz etkileri') + 400));
    denet('merkezi seçilmemiş kayıt tablonun notunda', /Merkezi \(KBM\) seçilmemiş 1 kayıt bu tabloda yok/.test(m)); await p.evaluate(() => { const c = [...document.querySelectorAll('.card h2')].find((x) => /^Vazgeçme nedenleri/.test(x.textContent)); c.scrollIntoView(); }); await p.waitForTimeout(2500); await ekran(p, 'n4b_nedenler');
    await p.evaluate(() => { const c = [...document.querySelectorAll('.card h2')].find((x) => /^Kamuoyu olumsuz/.test(x.textContent)); c.scrollIntoView(); }); await ekran(p, 'n5_kamuoyu');
    await p.evaluate(() => document.querySelector('[data-act=esNedenListe][data-v=kamu]').click()); await p.waitForTimeout(500); m = await metin(p); denet('kutuya dokununca yalnız o kayıtlar', /UYDURMA ÜÇ/.test(m) && /UYDURMA ALTI/.test(m) && !/UYDURMA (BİR|İKİ|DÖRT|BEŞ|YEDİ)/.test(m), m.slice(0, 500));
    await git(p, '#/es/red'); m = await metin(p); denet('Red Durumu: Vefat kalıcı sayılır', /1 Kalıcı red/.test(m) && /Vefat 1 0 1 0/.test(m), m.slice(0, 900));
    denet('yana taşmıyor', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); await ctx.close();

    console.log('F. Bilgisayar görünümü');
    ({ ctx, p } = await ac(true)); await git(p, '#/es/vazgecme'); await ekran(p, 'n6_pc'); m = await metin(p); denet('sayfa bilgisayarda açılır, taşmaz', /Vazgeçme nedenleri/.test(m) && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await git(p, '#/es/kayit/k3'); denet('form bilgisayarda açılır; sebep kutusu görünür', await gorunur(p, '#esKamu')); await p.evaluate(() => document.querySelector('#esNeden').scrollIntoView({ block: 'center' })); await ekran(p, 'n7_pc_form');
    await p.evaluate(() => { const x = DTApp.es().kayitlar.filter((z) => z.id === 'k2')[0]; x.durum = 'Bağışçı Kaynaklı İnaktivasyon'; x.neden = 'Tıbbi Red'; x.red = 'Kalıcı Red'; DTApp.esDegisti(); });
    await git(p, '#/es/kayit/k2'); L = await secenek(p, 'neden'); denet('bağışçı kaynaklı yazılmış Tıbbi Red: formda Sistem İnaktivasyonu seçili', (await deger(p, 'durum')) === 'Sistem İnaktivasyonu' && (await deger(p, 'neden')) === 'Tıbbi Red' && L.length === 7 && (await metin(p, '#esNedenL')) === 'İnaktivasyon nedeni', L);
    await yaz(p, 'pers', 'UYDURMA PERSONEL'); await kaydet(p); r = await kayit(p, 'UYDURMA İKİ'); denet('başka alan düzenlenince kayıttaki yazı korunur', r.durum === 'Bağışçı Kaynaklı İnaktivasyon' && r.pers === 'UYDURMA PERSONEL', r.durum);
    await git(p, '#/es/kayit/k2'); await yaz(p, 'neden', 'Ulaşılamadı'); await kaydet(p); r = await kayit(p, 'UYDURMA İKİ'); denet('neden değişince seçili sonuç (Sistem İnaktivasyonu) yazılır, kayıt vazgeçmeye düşmez', r.durum === 'Sistem İnaktivasyonu' && r.neden === 'Ulaşılamadı', [r.durum, r.neden]);
    await ctx.close();
    denet('sayfa hatası yok', !sayfaHata.length, sayfaHata.slice(0, 3));
  } catch (e) { hata.push('beklenmeyen hata'); console.error(e); }
  await br.close(); srv.close();
  console.log('Eşleşme sonucu ve nedenleri (tarayıcı): ' + gecen + ' geçti, ' + hata.length + ' kaldı' + (hata.length ? '\n  ' + hata.join('\n  ') : ''));
  process.exit(hata.length ? 1 : 0);
})();
