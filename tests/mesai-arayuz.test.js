'use strict';
/*
 * Fazla mesai hesabı uçtan uca testi (gerçek tarayıcı, Chromium). Yalnız uydurma veri. Kurallar: docs/mesai-hesabi.md
 *
 * Bildirilen sorun (1.0.129’da düzeltildi): “Fazla mesai aylık bazda yanlış hesaplıyor.” Saati girilmemiş iş günü 8 saat borç sayılıyordu;
 * bugünün saati yazılmadıysa personelin ayında gün listesi de görünmüyordu.
 *
 *  A. Aylık tablo: boş günler fazla mesaiyi silmez, hücrede “n gün boş” yazar. Hücreden personelin ayı: hesap dökümü, boş günler, gün listesi.
 *  B. Boş güne dokununca o günün girişi açılır; saat yazılınca hesaba girer. Mesai karşılığı izin fazla mesaiden düşer.
 *  C. Mesai Ayarları › Fazla mesai hesabı: seçilen kural kaydedilir, yeniden açılışta kalır, bütün sayfalarda geçerlidir.
 *  D. Bilgisayar görünümü.
 *
 * Çalıştırma: node tests/mesai-arayuz.test.js · DT_EKRAN=<klasör> verilirse ekran görüntüleri yazılır. Kalite kapısındadır.
 */
const http = require('http'), fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; } catch (e) { console.error('playwright bulunamadı: npm i playwright && npx playwright install chromium'); process.exit(2); }
const KOK = path.join(__dirname, '..'), WWW = path.join(KOK, 'app/src/main/assets/www'), ARAYUZ = path.join(KOK, 'masaustu/arayuz');
const TIP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff': 'font/woff', '.svg': 'image/svg+xml', '.json': 'application/json' };
const BUGUN = '2026-12-29', EKRAN = process.env.DT_EKRAN || '';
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
  window.AndroidBridge = { appVersion: () => '1.0.129', hasOutlook: () => false, sonHata: () => '', copyText: () => {}, shareText: () => {}, shareWhatsApp: () => {}, shareEmail: () => {}, shareFile: () => {},
    saveFile: () => { setTimeout(() => window.onNativeFileSaved && window.onNativeFileSaved(true), 10); }, ayarAc: () => {}, toast: () => {}, whatsappUygulamalari: () => '[]', panoOku: () => '', ocrSec: () => true,
    bildirimIzniIste: () => {}, hatirlatmaKur: () => {}, hatirlatmaDurum: () => '{}', hatirlatmaDene: () => {}, giBildirimKur: () => {}, giBildirimDurum: () => '{}' };
};
// Aralık 2026 (takvim ayı): A’nın 3 günü boş, B’nin girişi 23’ünde kalmış, bugün (29) kimseye yazılmamış; ilk 4 iş günü 08:00–21:00 (+4 saat)
const TOHUM = () => {
  const s = JSON.parse(JSON.stringify(DTApp.state())), g = DT.serial, P = ['UYDURMA A', 'UYDURMA B'];
  s.settings.merkez = DT.merkezVarsayilan('OABKM'); s.lists.personel = P; s.lists.tatiller = [];
  s.mesai = MS.yeni(s.lists); s.mesai.personel = P.slice(); s.mesai.donemGun = 1;
  for (let d = g(2026, 12, 1); d <= g(2026, 12, 28); d++) if (DT.weekday(d) <= 5) P.forEach((p, i) => {
    if (i === 0 && d >= g(2026, 12, 15) && d <= g(2026, 12, 17)) return;
    if (i === 1 && d > g(2026, 12, 23)) return;
    MS.yaz(s, d, p, { a: [[480, d <= g(2026, 12, 4) ? 1260 : d === g(2026, 12, 21) ? 960 : 1020]] });   // 21’i 1 saat kısa
  });
  DTApp.replaceState(s, ''); DTApp.commit(); return true;
};
let gecen = 0; const hata = [];
const denet = (ad, k, a) => { if (k) { gecen++; console.log('  ✓ ' + ad); } else { hata.push(ad); console.log('  ✗ ' + ad + (a !== undefined ? ' → ' + (typeof a === 'string' ? a : JSON.stringify(a)).slice(0, 600) : '')); } };

(async () => {
  const srv = sunucu(); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const TABAN = 'http://127.0.0.1:' + srv.address().port + '/index.html?today=' + BUGUN, sayfaHata = [];
  const br = await chromium.launch(process.env.DT_CHROME ? { executablePath: process.env.DT_CHROME, args: ['--no-sandbox'] } : {});
  const ac = async (masaustu) => {
    const ctx = await br.newContext(masaustu ? { viewport: { width: 1366, height: 900 }, locale: 'tr-TR', timezoneId: 'Europe/Istanbul' } : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'tr-TR', timezoneId: 'Europe/Istanbul' });
    await ctx.addInitScript(KOPRU); const p = await ctx.newPage();
    p.on('pageerror', (e) => sayfaHata.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/favicon|ERR_FILE_NOT_FOUND|Failed to load resource/.test(m.text())) sayfaHata.push(m.text()); });
    await p.goto(TABAN + (masaustu ? '&pc=1' : '')); await hazir(p); return { ctx, p };
  };
  const hazir = (p) => p.waitForFunction(() => window.DTApp && document.querySelector('#view').children.length, null, { timeout: 30000 });
  const kosul = async (p, fn, a) => { try { await p.waitForFunction(fn, a, { timeout: 15000 }); return true; } catch (e) { return false; } };
  const git = async (p, h) => { await p.evaluate((x) => { location.hash = x; }, h); await kosul(p, (x) => location.hash === x, h); await p.waitForTimeout(250); };
  const metin = (p, s) => p.evaluate((q) => { const e = document.querySelector(q); return e ? e.innerText.replace(/\s+/g, ' ') : ''; }, s || '#view');
  const ekran = async (p, ad) => { if (EKRAN) { fs.mkdirSync(EKRAN, { recursive: true }); await p.screenshot({ path: path.join(EKRAN, ad + '.png') }); } };
  const yaz = (p, sel, v) => p.evaluate((o) => { const e = document.querySelector(o.sel); e.value = o.v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, { sel, v });
  const kisiAy = (p, i) => p.evaluate((n) => { const m = DTApp.state().mesai, c = MS.ctx(DTApp.state(), DT.today()), r = MS.donem(c, DT.serial(2026, 12, 1), DT.serial(2026, 12, 31), { personel: [m.personel[n]] })[0]; return [r.fazla / 60, r.zor / 60, r.girilmemis]; }, i);
  try {
    console.log('A. Aylık tablo ve personelin ayı');
    let { ctx, p } = await ac(false); await p.evaluate(TOHUM); await p.waitForTimeout(400);
    await git(p, '#/mesai/aylik');
    const satir = (n) => p.evaluate((k) => { const r = document.querySelectorAll('table.msaylik tr')[k + 1]; return [...r.children].map((x) => x.innerText.replace(/\s+/g, ' ').trim()); }, n);
    let s = await satir(0); denet('A: 3 boş gün fazla mesaiyi silmez: 4 × 4 − 1 = 15 saat, hücrede “3 gün boş”', s[1] === '15 3 gün boş' && s[2] === '15', s);
    s = await satir(1); denet('B: girişi 23’ünde kaldı, fazla mesaisi 0’a düşmez: 15 saat, “3 gün boş” (24, 25, 28)', s[1] === '15 3 gün boş', s);
    denet('sayfa kuralı söyler: hesap “ayın bütünü”, boş gün hesaba girmez', /Hesap: ayın bütünü/.test(await metin(p)) && /Boş: saati girilmemiş iş günü/.test(await metin(p)));
    await ekran(p, 'a1_aylik');
    await p.click('table.msaylik tr:nth-child(2) td.msc'); await kosul(p, () => /mesai\/kisi\/0/.test(location.hash)); await p.waitForTimeout(250);
    let m = await metin(p);
    denet('hücreden personelin ayı: hesabın dökümü, sonucu 15 saat', /Net çalışma \d+ Zorunlu: saati girilen \d+ iş günü −\d+ Fazla mesai 15/.test(m), m.slice(0, 500));
    denet('dökümdeki net − zorunlu, yazan fazla mesaidir', (() => { const z = /Net çalışma (\d+) Zorunlu: saati girilen (\d+) iş günü −(\d+)/.exec(m); return z && +z[1] - +z[3] === 15 && +z[2] * 8 === +z[3]; })());
    denet('boş günler tarihiyle yazar', /Saati girilmemiş 3 iş günü hesaba girmedi/.test(m) && /15\.12 Sal 16\.12 Çar 17\.12 Per/.test(m), m.slice(300, 900));
    const gunSay = await p.evaluate(() => document.querySelectorAll('#view .msgs').length);
    denet('bugünün saati yazılmadığı hâlde gün listesi görünür (28 gün)', gunSay === 28, gunSay); await ekran(p, 'a2_kisi');

    console.log('B. Boş günü doldurma, mesai karşılığı izin');
    await p.click('#view .msbosg .chip'); await kosul(p, () => /mesai\/gun\/2026-12-15/.test(location.hash)); await p.waitForTimeout(250);
    denet('boş güne dokununca o günün girişi açılır', /mesai\/gun\/2026-12-15/.test(await p.evaluate(() => location.hash)));
    const once = await kisiAy(p, 0); await p.click('#msk-0 [data-act="msStd"]'); await p.waitForTimeout(500); const sonra = await kisiAy(p, 0);
    denet('08:00–17:00 yazılınca gün hesaba girer: zorunlu +8, fazla aynı, boş gün 2', once[0] === 15 && sonra[0] === 15 && sonra[1] === once[1] + 8 && sonra[2] === 2, [once, sonra]);
    await git(p, '#/mesai/gun/2026-12-16'); await yaz(p, '#msk-0 [data-ms=izt]', 'karsilik'); await p.waitForTimeout(500); m = await metin(p, '#msk-0');
    const iz = await kisiAy(p, 0); denet('“Mesai karşılığı izin”: kartta yazar, 8 saat fazla mesaiden düşer', /Mesai karşılığı izin · tam gün · fazla mesaiden 8 sa düşülür/.test(m) && iz[0] === 7 && iz[2] === 1, [iz, m]);
    await git(p, '#/mesai/kisi/0/2026-12'); m = await metin(p); denet('dökümde mesai karşılığı izin ayrıca söylenir', /mesai karşılığı izin 8 saat/.test(m) && /Fazla mesai 7 /.test(m), m.slice(200, 700));
    await git(p, '#/mesai/hafta/2026-12-14'); m = await metin(p); denet('haftalık tabloda boş gün “eksik” değil “girilmemiş” yazar', /1 gün girilmemiş/.test(m), m.slice(0, 500));

    console.log('C. Hesap kuralı');
    await git(p, '#/mesai/ayar'); await yaz(p, '[data-act-change=msFzKural]', 'gun'); await p.waitForTimeout(500);
    denet('seçilen kural kaydedilir ve açıklaması görünür', (await p.evaluate(() => DTApp.state().mesai.fzKural)) === 'gun' && /kısa çalışılan gün başka günün fazlasını azaltmaz/.test(await metin(p)));
    await p.reload(); await hazir(p); await git(p, '#/mesai/aylik'); s = await satir(1);
    denet('yeniden açılınca kalır; aylık tablo ona göre: B 16 saat (1 saatlik eksik düşülmez)', /Hesap: gün gün/.test(await metin(p)) && s[1] === '16 3 gün boş', s);
    await git(p, '#/mesai/kisi/1/2026-12'); m = await metin(p); denet('döküm yine tutar: “Kısa günlerin eksiği (fazladan düşülmez) 1”', /Kısa günlerin eksiği \(fazladan düşülmez\) 1 Fazla mesai 16/.test(m), m.slice(200, 700));
    await ctx.close();

    console.log('D. Bilgisayar görünümü');
    ({ ctx, p } = await ac(true)); await p.evaluate(TOHUM); await p.waitForTimeout(400); await git(p, '#/mesai/kisi/0/2026-12'); m = await metin(p);
    denet('bilgisayarda personelin ayı: döküm, boş günler ve gün listesi', /Fazla mesai nasıl hesaplandı/.test(m) && /15\.12 Sal/.test(m) && (await p.evaluate(() => document.querySelectorAll('#view .msgs').length)) === 28); await ekran(p, 'd1_kisi_pc');
    denet('sayfa yana taşmıyor', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await ctx.close();
    denet('sayfa hatası yok', !sayfaHata.length, sayfaHata.slice(0, 3));
  } catch (e) { hata.push('beklenmeyen hata'); console.error(e); }
  await br.close(); srv.close();
  console.log('Fazla mesai hesabı (tarayıcı): ' + gecen + ' geçti, ' + hata.length + ' kaldı' + (hata.length ? '\n  ' + hata.join('\n  ') : ''));
  process.exit(hata.length ? 1 : 0);
})();
