'use strict';
/*
 * Koordinasyon · Mali İşler › SAP’den aktarma, uçtan uca (gerçek tarayıcı, Chromium). Yalnız uydurma veri (tests/sap-ornek.js).
 *  A. Boş ekran, SAP listesinin yüklenmesi, sayılar ve gruplar, yanlış dosya.
 *  B. Kaydı düzeltme, bekletme; hazır kayıtların onayla eklenmesi, geri alma; sayfa yenilenince her şeyin yerinde kalması.
 *  C. Power BI dosyasının verilmesi (inen dosya okunur), kılavuz ve denetim; bilgisayar görünümü ve taşma.
 * Çalıştırma: node tests/sap-arayuz.test.js · DT_EKRAN=<klasör> verilirse ekran görüntüleri yazılır. Kalite kapısındadır. */
const http = require('http'), fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; } catch (e) { console.error('playwright bulunamadı: npm i playwright && npx playwright install chromium'); process.exit(2); }
const KOK = path.join(__dirname, '..'), WWW = path.join(KOK, 'app/src/main/assets/www'), ARAYUZ = path.join(KOK, 'masaustu/arayuz'), EKRAN = process.env.DT_EKRAN || '';
globalThis.window = globalThis; ['defaults', 'logic', 'xlsx-io', 'xlsx-tablo', 'gm', 'koor-tablo', 'sap'].forEach((f) => require(path.join(WWW, 'js', f + '.js'))); require('./sap-ornek.js');
const O = SAPOrnek(DT, XLSXIO), b = O.b, dosya = (ad, buf) => ({ name: ad, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from(buf) });
const TIP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff': 'font/woff', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.json': 'application/json' };
const srv = http.createServer((q, r) => {
  let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') u = '/index.html';
  const pc = /[?&]pc=1/.test(q.url), mas = u.startsWith('/_masaustu/'), taban = mas ? ARAYUZ : WWW, f = path.normalize(path.join(taban, mas ? u.slice(11) : u));
  if (!f.startsWith(taban) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end(); }
  let t = fs.readFileSync(f); if (u === '/index.html' && pc) t = Buffer.from(t.toString().replace('</head>', '<link rel="stylesheet" href="_masaustu/masaustu.css">\n</head>').replace('</body>', '<script src="_masaustu/arayuz.js"></script>\n</body>'));
  r.setHeader('content-type', TIP[path.extname(f)] || 'application/octet-stream'); r.end(t);
});
const KOPRU = () => { window.AndroidBridge = { appVersion: () => '1.0.0', hasOutlook: () => false, sonHata: () => '', copyText: () => {}, shareText: () => {}, shareWhatsApp: () => {}, shareEmail: () => {}, shareFile: () => {}, saveFile: (v, ad) => { window.__inen = { v: v, ad: ad }; setTimeout(() => window.onNativeFileSaved && window.onNativeFileSaved(true), 10); }, ayarAc: () => {}, toast: () => {}, whatsappUygulamalari: () => '[]', panoOku: () => '', ocrSec: () => true, bildirimIzniIste: () => {}, hatirlatmaKur: () => {}, hatirlatmaDurum: () => '{}', hatirlatmaDene: () => {}, giBildirimKur: () => {}, giBildirimDurum: () => '{}' }; };
let gecen = 0; const hata = [];
const denet = (ad, k, a) => { if (k) { gecen++; console.log('  ✓ ' + ad); } else { hata.push(ad); console.log('  ✗ ' + ad + (a !== undefined ? ' → ' + (typeof a === 'string' ? a : JSON.stringify(a)).slice(0, 600) : '')); } };

(async () => {
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const sayfaHata = [], TABAN = 'http://127.0.0.1:' + srv.address().port + '/index.html?today=2026-12-31';
  const br = await chromium.launch(process.env.DT_CHROME ? { executablePath: process.env.DT_CHROME, args: ['--no-sandbox'] } : {});
  const ac = async (pc) => {
    const ctx = await br.newContext(pc ? { viewport: { width: 1366, height: 900 }, locale: 'tr-TR', timezoneId: 'Europe/Istanbul' } : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'tr-TR', timezoneId: 'Europe/Istanbul' });
    await ctx.addInitScript(KOPRU); await ctx.addInitScript(() => { localStorage.setItem('donorTakip.rol', 'koor-mali'); }); const p = await ctx.newPage(); p.on('pageerror', (e) => sayfaHata.push(e.message));
    await p.goto(TABAN + (pc ? '&pc=1' : '')); await p.waitForFunction(() => window.DTApp && document.querySelector('#view').children.length);
    await p.evaluate((v) => DTApp.gmAl(Uint8Array.from(atob(v), (c) => c.charCodeAt(0)).buffer, 'kok.xlsx'), Buffer.from(O.kok).toString('base64')); await p.waitForTimeout(500); return p;
  };
  const git = async (p, y) => { await p.evaluate((h) => { location.hash = '#' + h; }, y); await p.waitForTimeout(450); }, yazi = (p, s) => p.evaluate((q) => { const e = document.querySelector(q); return e ? e.innerText : ''; }, s || '#view'), dok = async (p, s) => { await p.evaluate((q) => { const e = document.querySelector(q); if (!e) throw new Error('düğme yok: ' + q); e.click(); }, s); await p.waitForTimeout(350); };
  const sec = async (p, v, ad, buf) => { await dok(p, '[data-act="sapSec"][data-v="' + v + '"]'); await p.setInputFiles('#fileInput', dosya(ad, buf)); await p.waitForTimeout(900); }, foto = async (p, ad) => { if (EKRAN) { const v = p.viewportSize(), yuk = await p.evaluate(() => document.querySelector('#sheet').hidden ? document.querySelector('#view').scrollHeight : 0); fs.mkdirSync(EKRAN, { recursive: true }); if (yuk > v.height) await p.setViewportSize({ width: v.width, height: Math.min(yuk + 160, 3000) }); await p.waitForTimeout(250); await p.screenshot({ path: path.join(EKRAN, ad + '.png') }); await p.setViewportSize(v); } };
  const kutu = (p) => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.spkt .tile')].map((t) => [t.dataset.v, +t.querySelector('.n').textContent.replace(/\D/g, '')]))), tasma = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);

  console.log('A. Liste yükleme'); let p = await ac(false);
  await git(p, '/kt/mali'); denet('masada SAP’den Aktarma kartı var', /SAP’den Aktarma/i.test(await yazi(p)));
  await git(p, '/kt/mali/sap'); denet('liste yokken ne yapılacağı yazıyor', /SAP gider listesini yükleyin/.test(await yazi(p)) && /SAP’ye hiçbir şey yazılmaz/.test(await yazi(p))); await foto(p, '1_bos');
  await sec(p, 'sap', 'yanlis.xlsx', O.kok); denet('yanlış dosya açık iletiyle geri çevrilir', /SAP gider listesi bulunamadı/.test(await yazi(p, '#sheet'))); await dok(p, '#sheet [data-act="closeSheet"].btn');
  await sec(p, 'sap', 'sap.xlsx', O.sap); let K = await kutu(p); denet('gruplar: hazır, kontrol, farklı, bölünmüş, ters', JSON.stringify(K) === JSON.stringify({ kontrol: b.kontrol, hazir: b.hazir, fark: 1, bol: 1, ters: 1 }), K);
  let y = await yazi(p); denet('ekranda “undefined” ya da “NaN” yazmıyor', !/undefined|NaN|null/.test(y)); denet('özet: bekleyen kayıt, fark kalmayacağı ve toplam denetimi', y.includes(b.yeni + ' yeni kayıt tabloya eklenmeyi bekliyor') && /Bekleyenler eklenince fark kalmaz/.test(y) && /4 ara toplamı ve genel toplamı ile tutuyor/.test(y), y.slice(0, 700)); await foto(p, '2_liste'); denet('telefonda yana taşma yok', await tasma(p) <= 0, await tasma(p));
  for (const g of ['hazir', 'fark', 'bol', 'ters']) { await dok(p, '.spkt [data-v="' + g + '"]'); y = await yazi(p, '.utkl'); denet('grup açılıyor: ' + g, y.length > 40 && await tasma(p) <= 0, y.slice(0, 200)); }

  console.log('B. Düzeltme ve ekleme'); await dok(p, '.spkt [data-v="kontrol"]');
  const no = await p.evaluate(() => [...document.querySelectorAll('.utki')].filter((e) => /konaklama/i.test(e.innerText))[0].querySelector('[data-act="sapDuzelt"]').dataset.v); await dok(p, '[data-act="sapDuzelt"][data-v="' + no + '"]'); await foto(p, '3_duzelt');
  await p.fill('#sf_gun', '3'); await p.selectOption('#sf_ref', 'VAR'); await dok(p, '#sapform [type="submit"]'); K = await kutu(p); denet('düzeltilen kayıt hazır olur', K.kontrol === b.kontrol - 1 && K.hazir === b.hazir + 1, K);
  await dok(p, '.spkt [data-v="kontrol"]'); await dok(p, '.utki [data-act="sapDuzelt"]'); await dok(p, '#sheet [data-act="sapBekle"]'); K = await kutu(p); denet('bekletilen kayıt ayrılır', K.bekle === 1 && !K.kontrol, K);
  await dok(p, '[data-act="sapEkle"]'); y = await yazi(p, '#sheet'); denet('onay penceresinde sayı, fonksiyon dağılımı ve yeni bağışçı', y.includes((b.hazir + 1) + ' kayıt tabloya eklensin mi') && /Mihmandarlık/.test(y) && y.includes(b.yeniAd + ' bağışçı adı tabloda ilk kez'), y); await foto(p, '4_onay');
  await dok(p, '[data-act="sapEkleTamam"]'); await p.waitForTimeout(700); y = await yazi(p); denet('eklendi; yalnız bekletilen kaldı', y.includes((b.hazir + 1) + ' kayıt eklendi') && (await kutu(p)).bekle === 1 && !(await kutu(p)).hazir, y.slice(0, 500)); await foto(p, '5_eklendi');
  await git(p, '/kt/mali/kayitlar'); denet('kayıt listesi büyüdü', (await yazi(p)).replace(/\./g, '').includes((b.tablo + b.hazir + 1) + ' kayıt'), (await yazi(p)).slice(0, 200));
  await p.reload(); await p.waitForTimeout(900); await git(p, '/kt/mali/sap'); denet('sayfa yenilenince eklenen kayıtlar, liste ve bekletme yerinde', (await kutu(p)).bekle === 1 && /kayıt eklendi/.test(await yazi(p)), await kutu(p));
  await dok(p, '[data-act="sapGeri"]'); await dok(p, '#cfOk'); await p.waitForTimeout(500); K = await kutu(p); denet('geri alınınca kayıtlar düzeltmeleriyle yeniden bekler', K.hazir === b.hazir + 1 && K.bekle === 1, K);
  await dok(p, '.spkt [data-v="bekle"]'); await dok(p, '.utki [data-act="sapBekle"]'); await dok(p, '.spkt [data-v="kontrol"]'); await dok(p, '.utki [data-act="sapTamam"]'); await dok(p, '[data-act="sapEkle"]'); await dok(p, '[data-act="sapEkleTamam"]'); await p.waitForTimeout(700);
  y = await yazi(p); denet('hepsi eklenince tablo SAP ile kuruşu kuruşuna aynı', /kuruşu kuruşuna aynı/.test(y), y.slice(0, 400));

  console.log('C. Power BI dosyası ve denetim'); await dok(p, '.kepad.sap [data-act="ktYaz"].xls'); await p.waitForTimeout(1200);
  const inen = await p.evaluate(() => window.__inen && window.__inen.v), oku = async (sayfa) => { const L = [], u = Uint8Array.from(Buffer.from(inen || '', 'base64')); await (await XLSXIO.openWorkbook(u.buffer)).eachRow(sayfa, {}, (r, c) => { L[r] = c; }); return L; };
  const G = await oku('Gider.kök'), GG = await oku('gelir.gider.kök'); denet('inen dosyada yeni satırlar, sıra no ve güncel GİDER', G.length - 2 === b.tablo + b.yeni && G[G.length - 1][1] === b.tablo + b.yeni && GG[2][4] === b.sapTutar, [G.length, GG[2]]);
  await dok(p, '[data-act="sapSec"][data-v="sapKilavuz"]'); await p.setInputFiles('#fileInput', dosya('kilavuz.xlsx', O.kilavuz)); await p.waitForTimeout(600); y = await yazi(p); denet('kılavuz yüklenince hesap denetimi çıkar', /Hesap kılavuzda yok/.test(y) && /3 hesap/.test(y)); await dok(p, '[data-act="sapDenet"][data-v="hs"]'); denet('denetim satırı açılır', /Hesap 7709999/.test(await yazi(p, '.utkl')));
  await p.context().close(); p = await ac(true); await git(p, '/kt/mali/sap'); await sec(p, 'sap', 'sap.xlsx', O.sap); denet('bilgisayar: aynı sayılar, taşma yok', (await kutu(p)).hazir === b.hazir && await tasma(p) <= 0, [await kutu(p), await tasma(p)]); await dok(p, '.spkt [data-v="hazir"]'); await foto(p, '6_pc');
  await dok(p, '[data-act="sapKaldir"]'); await dok(p, '#cfOk'); denet('liste kaldırılır, tablo kalır', /SAP gider listesini yükleyin/.test(await yazi(p))); await p.context().close();
  denet('sayfada hata yok', !sayfaHata.length, sayfaHata); await br.close(); srv.close();
  console.log(gecen + ' denetim geçti' + (hata.length ? ', ' + hata.length + ' BAŞARISIZ' : '')); process.exit(hata.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
