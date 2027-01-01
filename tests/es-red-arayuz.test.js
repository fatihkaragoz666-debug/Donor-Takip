'use strict';
/*
 * Eşleşme kaydı uçtan uca testi (gerçek tarayıcı, Chromium): kan grubu, doğum / düşük, hasta yaşı, red durumu, istatistikleri, tarih sırası, KHBM.
 * Yalnız uydurma veri. Kurallar: docs/es-red.md
 *
 *  A. Yeni kayıt formu: kan grubu her bağışçıda; doğum ve düşük yalnız Kadın seçilince; hasta yaşı Erişkin / Pediatrik; KHBM yazar, GVM saklanır.
 *  B. Tıbbi Red: sonuç Sistem İnaktivasyonu olur, geçici / kalıcı seçilmeden kaydedilmez; süre, bitiş ve açıklama; kayıt yeniden açılınca durur.
 *  C. İstatistik sayfaları, kutudan süzülmüş liste, Vazgeçme sayfasındaki özet.
 *  D. Donör Kartı ve Hasta Kartı: eskiden yeniye.
 *  E. Bilgisayar görünümü.
 *
 * Çalıştırma: node tests/es-red-arayuz.test.js · DT_EKRAN=<klasör> verilirse ekran görüntüleri yazılır. Kalite kapısındadır.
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
// donör numarası bir harf ve 14 rakam; ilk 12 rakam kişidir. Bir bağışçının iki eşleşmesi (2025 ve 2026), aynı hastaya iki bağışçı; red durumu yazılmamış eski bir inaktivasyon
const TOHUM = () => {
  const s = JSON.parse(JSON.stringify(DTApp.state())), g = DT.serial; s.settings.merkez = DT.merkezVarsayilan('OABKM'); s.lists.personel = ['UYDURMA PERSONEL'];
  const d = DT.emptyDonor(); Object.assign(d, { id: 'd1', hk: 'AB12345C', dno: 'T00550000000101', ad: 'UYDURMA BİR', sk: g(2026, 11, 2), top: g(2026, 12, 10), hastane: s.lists.hastane[0] && s.lists.hastane[0].ad }); s.donors = [d];
  DTApp.replaceState(s, ''); DTApp.commit();
  const K = (o) => Object.assign(ES.yeni(), { gvm: 'Orta Anadolu GVM', kbm: ES.KBM[0], devir: 'Devir Yok', cins: 'Erkek' }, o), E = DTApp.es(); E.bas = 2024; E.kayitlar.length = 0;
  [K({ id: 'k1', no: 1, unit: 'T00550000000101', ad: 'UYDURMA BİR', talep: g(2025, 3, 3), hasta: 'AB12345C', numune: g(2025, 3, 12), nDurum: 'Alındı', yas: 'Erişkin' }),
    K({ id: 'k2', no: 2, unit: 'T00550000000101', ad: 'UYDURMA BİR', talep: g(2026, 9, 7), hasta: 'AB12345C', randevuT: g(2026, 9, 9), numune: g(2026, 9, 14), nDurum: 'Alındı', dtlT: g(2026, 9, 18), surec: 'DTL Teslim Edildi', yas: 'Pediatrik', kb: { kan: 'A Rh(+)' } }),
    K({ id: 'k3', no: 3, unit: 'T00550000000202', ad: 'UYDURMA İKİ', talep: g(2026, 6, 1), hasta: 'AB12345C', durum: 'Sistem İnaktivasyonu', neden: 'Tıbbi Red' })].forEach((r) => E.kayitlar.push(r));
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
    console.log('A. Kayıt formu');
    let { ctx, p } = await ac(false), m, r; await git(p, '#/es/kayit/yeni');
    denet('kan grubu kutusu her bağışçıda görünür (8 grup)', (await gorunur(p, '#esform [name=kb_kan]')) && (await p.evaluate(() => [...document.querySelector('#esform').kb_kan.options].filter((o) => o.value).length)) === 8);
    denet('doğum ve düşük kutuları cinsiyet seçilmeden görünmez', !(await gorunur(p, '#kbKadin'))); await yaz(p, 'cins', 'Erkek'); denet('Erkek: görünmez', !(await gorunur(p, '#kbKadin')));
    await yaz(p, 'cins', 'Kadın'); denet('Kadın: doğum ve düşük sayısı görünür', await gorunur(p, '#kbKadin'));
    denet('hasta yaşı seçenekleri Erişkin ve Pediatrik', JSON.stringify(await p.evaluate(() => [...document.querySelector('#esform').yas].map((x) => x.value).filter(Boolean))) === '["Erişkin","Pediatrik"]');
    m = await metin(p, '#esform'); denet('form KHBM yazar, GVM yazmaz', /Bağışta bulunulan KHBM/.test(m) && /Devreden KHBM/.test(m) && !/GVM/.test(m) && !(await p.evaluate(() => /GVM/.test([...document.querySelectorAll('#esform option')].map((o) => o.textContent).join()))));
    denet('red bölümü sonuç seçilmeden kapalıdır', !(await gorunur(p, '#esRed')));
    await yaz(p, 'unit', 'T00550000000909'); await yaz(p, 'ad', 'UYDURMA DOKUZ'); await yaz(p, 'talep', '2026-12-01'); await yaz(p, 'kb_kan', '0 Rh(−)'); await yaz(p, 'kb_dogum', '0'); await yaz(p, 'kb_dusuk', '1'); await yaz(p, 'yas', 'Pediatrik');
    await yaz(p, 'devir', 'Devreden GVM'); await yaz(p, 'devreden', 'Ege GVM');

    console.log('B. Tıbbi Red');
    await yaz(p, 'durum', 'Sistem İnaktivasyonu'); await yaz(p, 'neden', 'Tıbbi Red'); denet('Sistem İnaktivasyonu › Tıbbi Red seçilince red bölümü açılır', (await deger(p, 'neden')) === 'Tıbbi Red' && await gorunur(p, '#esRed'));
    await kaydet(p); denet('geçici / kalıcı seçilmeden kaydedilmez', !(await kayit(p, 'UYDURMA DOKUZ')) && await gorunur(p, '#esRed'));
    denet('süre kutusu geçici redde çıkar', !(await gorunur(p, '#esRedSr'))); await yaz(p, 'red', 'Geçici Red'); denet('Geçici Red: süre kutusu görünür', await gorunur(p, '#esRedSr'));
    await yaz(p, 'redT', '2026-12-05'); await yaz(p, 'redSure', '6'); await yaz(p, 'redAc', 'Uydurma gerekçe'); denet('bitiş günü hesaplanır: 05.06.2027', /05\.06\.2027/.test(await metin(p, '#esRedB')), await metin(p, '#esRedB')); await ekran(p, 'b1_form');
    await kaydet(p); r = await kayit(p, 'UYDURMA DOKUZ');
    denet('kayıt: sonuç, neden, red, süre ve açıklama birlikte', r && r.durum === 'Sistem İnaktivasyonu' && r.neden === 'Tıbbi Red' && r.red === 'Geçici Red' && r.redSure === '6' && r.redAc === 'Uydurma gerekçe', r && [r.durum, r.neden, r.red, r.redSure]);
    denet('kayıt: kan grubu, doğum 0, düşük 1, hasta yaşı; bölge GVM yazılışıyla saklanır', r && r.kb && r.kb.kan === '0 Rh(−)' && r.kb.dogum === 0 && r.kb.dusuk === 1 && r.yas === 'Pediatrik' && r.devir === 'Devreden GVM' && r.devreden === 'Ege GVM');
    await git(p, '#/es/kayit/' + r.id); denet('yeniden açılınca bütün alanlar yerinde', (await deger(p, 'kb_dogum')) === '0' && (await deger(p, 'red')) === 'Geçici Red' && (await deger(p, 'redAc')) === 'Uydurma gerekçe' && (await deger(p, 'redT')) === '2026-12-05' && await gorunur(p, '#kbKadin'));
    await yaz(p, 'cins', 'Erkek'); await yaz(p, 'red', 'Kalıcı Red'); await kaydet(p); r = await kayit(p, 'UYDURMA DOKUZ');
    denet('cinsiyet Erkek yapılınca doğum / düşük tutulmaz; Kalıcı Red’de süre tutulmaz', r.kb.kan === '0 Rh(−)' && r.kb.dogum == null && r.kb.dusuk == null && r.red === 'Kalıcı Red' && !r.redSure, [r.kb.dogum, r.red, r.redSure]);
    await git(p, '#/es/kayit/k3'); await yaz(p, 'pers', 'UYDURMA PERSONEL'); await kaydet(p); r = await kayit(p, 'UYDURMA İKİ'); denet('eski tıbbi red kaydı, red türü yazılmadan da düzenlenebilir', r.pers === 'UYDURMA PERSONEL');

    console.log('C. İstatistikler');
    await git(p, '#/es/red'); m = await metin(p); denet('Red Durumu: 2 tıbbi red, 1 kalıcı, 1 girilmemiş; açıklama tablosu', /1 Kalıcı red/.test(m) && /2 Tıbbi red/.test(m) && /1 Red türü girilmemiş/.test(m) && /Uydurma gerekçe/.test(m), m.slice(0, 700)); await ekran(p, 'c1_red');
    denet('aynı kayıt sonuç tablosunda bir kez sayılır (Sistem İnaktivasyonu 2, toplam 2)', /Sistem İnaktivasyonu 2 0 1 1/.test(m), m.slice(200, 900));
    await p.evaluate(() => document.querySelector('[data-act=esRedListe][data-v=redbos]').click()); await p.waitForTimeout(500); m = await metin(p); denet('“Red türü girilmemiş” kutusu yalnız eksik kaydı listeler', /UYDURMA İKİ/.test(m) && !/UYDURMA DOKUZ|UYDURMA BİR/.test(m), m.slice(0, 400));
    await git(p, '#/es/bagisci'); m = await metin(p); denet('Bağışçı Bilgileri: 3 bağışçı, kan grubu 2’sinde', /3 Bağışçı 3 erkek/.test(m) && /2 Kan grubu girilen/.test(m), m.slice(250, 800));
    await git(p, '#/es/tur'); m = await metin(p); denet('Hasta yaşı kartı: Erişkin ve Pediatrik', /Hasta yaşı/.test(m) && /Pediatrik/.test(m) && !/0–7 gün/.test(m));
    await git(p, '#/es/vazgecme'); denet('Vazgeçme ve İnaktivasyon sayfasında red durumu özeti', /Red durumu: sonuca göre/.test(await metin(p)));

    console.log('D. Kartlarda tarih sırası');
    const sira = (m, L) => { const I = L.map((x) => m.indexOf(x)); return I.every((x, i) => x >= 0 && (!i || x > I[i - 1])); };
    await git(p, '#/kart/d1'); m = await metin(p); await ekran(p, 'd1_kart');
    const ge = m.slice(m.indexOf('Tümü'), m.indexOf('Donör bilgileri')), es = m.slice(m.indexOf('Donör bilgileri'));
    denet('Donör Kartı › Geçmiş: 2025 önce, 2026 sonra; talep, randevu, numune, DTL ve sağlık kontrolü sırayla', sira(ge, ['2025', '03.03', '12.03', '2026', '07.09', '09.09', '14.09', '18.09', '02.11']), ge);
    denet('Donör Kartı › Eşleşme: önce 03.03.2025, sonra 07.09.2026', sira(es, ['Talep 03.03.2025', 'Talep 07.09.2026']), es.slice(0, 500));
    denet('Donör Kartı: kan grubu yazar', /Kan grubu A Rh\(\+\)/.test(es), es.slice(0, 300));
    await git(p, '#/hasta/AB12345C'); m = await metin(p); denet('Hasta Kartı: eşleşmeler eskiden yeniye (iki bağışçı)', sira(m, ['Talep 03.03.2025', 'Talep 01.06.2026', 'Talep 07.09.2026']), m.slice(0, 900));
    await ctx.close();

    console.log('E. Bilgisayar görünümü');
    ({ ctx, p } = await ac(true)); await git(p, '#/es/red'); m = await metin(p); denet('Red Durumu bilgisayarda açılır', /Tıbbi red/.test(m)); await ekran(p, 'e1_red_pc');
    denet('yan menüde Red Durumu ve Bağışçı Bilgileri', await p.evaluate(() => !!document.querySelector('[data-h="#/es/red"],[data-h="/es/red"],[href="#/es/red"]') || /Red Durumu/.test(document.body.innerText)));
    for (const h of ['#/es/red', '#/es/bagisci', '#/es/tur', '#/es/kayit/k3']) { await git(p, h); denet('yana taşmıyor: ' + h, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); }
    await ctx.close();
    denet('sayfa hatası yok', !sayfaHata.length, sayfaHata.slice(0, 3));
  } catch (e) { hata.push('beklenmeyen hata'); console.error(e); }
  await br.close(); srv.close();
  console.log('Eşleşme red durumu ve bağışçı bilgileri (tarayıcı): ' + gecen + ' geçti, ' + hata.length + ' kaldı' + (hata.length ? '\n  ' + hata.join('\n  ') : ''));
  process.exit(hata.length ? 1 : 0);
})();
