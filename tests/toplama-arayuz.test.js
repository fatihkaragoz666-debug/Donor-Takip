'use strict';
/*
 * Tekrar toplama ve DLİ uçtan uca testi (gerçek tarayıcı, Chromium). Yalnız uydurma veri.
 *
 * Bildirilen sorun (1.0.128’de düzeltildi): kayıtlı donörün ikinci toplaması için Organizasyon Talebi formu gelince uygulama bunu eski
 * kaydın güncellemesi sayıyor, ilk toplamanın tarihlerinin üzerine yazıyordu. Toplama yönteminde DLİ yoktu, DLİ’ye aşı planlanıyordu.
 *
 *  A. Toplaması yapılmış donöre yeni form: 2. toplama önerilir, kaydedilince yeni süreç eklenir, ilk kayıt bir harf değişmez; 3. toplama (DLİ).
 *  B. Aynı sürecin formu (tarih değişikliği): güncelleme önerilir; kullanıcı “yeni süreç” diyebilir, geri dönebilir.
 *  C. “Yeni toplama süreci” düğmesi (donör sayfası ve kartı); numarası olmayan donörde süreçler yine aynı kişide birleşir; Personel rolünde yoktur.
 *  D. Form: yöntem DLİ seçilince aşı alanları kapanır, görev ve uyarı çıkmaz; açıklamada DLİ yazınca öneri; Veri Denetimi’nden toplu düzeltme.
 *  E. Eski veri açılışı: “DLI” yazılışı DLİ olur, listeye DLİ eklenir, başka hiçbir alan değişmez. Bilgisayar görünümü.
 *
 * PDF’in yazıya çevrilmesi burada taklit edilir (PDFText.extract; satırlar tests/talep-ornek.js), formun okunması ve sonrası gerçektir.
 * Çalıştırma: node tests/toplama-arayuz.test.js · DT_EKRAN=<klasör> verilirse ekran görüntüleri yazılır. Kalite kapısındadır.
 */
const http = require('http'), fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; } catch (e) { console.error('playwright bulunamadı: npm i playwright && npx playwright install chromium'); process.exit(2); }
const KOK = path.join(__dirname, '..'), WWW = path.join(KOK, 'app/src/main/assets/www'), ARAYUZ = path.join(KOK, 'masaustu/arayuz'), TALEP = require('./talep-ornek.js');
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
  window.AndroidBridge = { appVersion: () => '1.0.128', hasOutlook: () => false, sonHata: () => '', copyText: () => {}, shareText: () => {}, shareWhatsApp: () => {}, shareEmail: () => {}, shareFile: () => {},
    saveFile: () => { setTimeout(() => window.onNativeFileSaved && window.onNativeFileSaved(true), 10); }, ayarAc: () => {}, toast: () => {}, whatsappUygulamalari: () => '[]', panoOku: () => '', ocrSec: () => true,
    bildirimIzniIste: () => {}, hatirlatmaKur: () => {}, hatirlatmaDurum: () => '{}', hatirlatmaDene: () => {}, giBildirimKur: () => {}, giBildirimDurum: () => '{}' };
};
const TOHUM = () => {
  const s = JSON.parse(JSON.stringify(DTApp.state())), g = DT.serial, P = ['UYDURMA A', 'UYDURMA B'];
  const d = (o) => Object.assign(DT.emptyDonor(), { yontem: 'PERİFERİK', hastane: 'ETLİK', bolge: 'ÖRNEK NAKİL MERKEZİ İSTANBUL', personel: P[0], ikamet: 'ÖRNEKİLÇE/KONYA', tel: '0555 000 00 01' }, o);
  s.settings.merkez = DT.merkezVarsayilan('OABKM'); s.lists.personel = P;
  s.donors = [
    d({ id: 'TA', hk: 'XX00011P', dno: 'T00000000001234', ad: 'UYDURMA DONÖR BİR', sk: g(2026, 5, 20), top: g(2026, 6, 10), tasiyan: P[1], aciklama: 'ilk toplama notu' }),
    d({ id: 'TB', hk: 'XX00022P', dno: 'T00000000005678', ad: 'UYDURMA DONÖR İKİ', sk: g(2026, 12, 28), top: g(2027, 1, 12) }),
    d({ id: 'TC', hk: 'XX00033P', dno: '', ad: 'UYDURMA DONÖR ÜÇ', sk: g(2026, 3, 1), top: g(2026, 3, 20) }),
    d({ id: 'TD', hk: 'XX00044P', dno: 'T00000000009012', ad: 'UYDURMA DONÖR DÖRT', sk: g(2026, 12, 20), top: g(2027, 1, 8), aciklama: 'DLİ' })
  ];
  DTApp.replaceState(s, ''); DTApp.commit(); return true;   // ilk kaydetmede kayıtlara “eklendi” geçmiş satırı yazılır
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
  const donorlar = (p) => p.evaluate(() => DTApp.state().donors);
  const ekran = async (p, ad) => { if (EKRAN) { fs.mkdirSync(EKRAN, { recursive: true }); await p.screenshot({ path: path.join(EKRAN, ad + '.png') }); } };
  // PDF seçilir; dosyanın yazıya çevrilmiş hâli uydurma satırlardır
  const pdfAl = async (p, o) => {
    await git(p, '#/donorler'); await p.evaluate((I) => { PDFText.extract = () => Promise.resolve(PDFText.layout(I, 1)); }, TALEP(o));
    const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('#view [data-act="pdfPick"]')]);
    await fc.setFiles({ name: 'Organizasyon Talebi (uydurma).pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 uydurma') });
    await kosul(p, () => !!document.querySelector('.pdfcard')); await p.waitForTimeout(200);
  };
  const secili = (p) => p.evaluate(() => { const e = document.querySelector('.tplsec.on'); return e ? e.innerText.replace(/\s+/g, ' ') : ''; });
  const kaydet = async (p) => {
    await p.click('#dform button[type=submit]'); await p.waitForTimeout(350);
    if (await p.evaluate(() => { const s = document.querySelector('#sheet'); return !!s && !s.hidden && !!document.querySelector('#dfOnay'); })) { const t = await metin(p, '#sheet'); await p.click('#dfOnay'); await p.waitForTimeout(350); return t; }
    return '';
  };
  const gorev = (p, id) => p.evaluate((k) => {
    const st = DTApp.state(), X = DT.derive(st, DT.today()), P = DT.buildPool(st, X), x = X.filter((y) => y.d.id === k)[0]; if (!x) return null;
    return { asi: x.asi, sira: x.topSira, n: x.kisiN, ad: DT.surecAd(x), asiGorev: P.filter((t) => t.i === x.i && t.kind === 'asi').length, top: P.filter((t) => t.i === x.i && t.slot === 6).map((t) => t.islem) };
  }, id);

  const { p } = await ac(false);
  await p.evaluate(TOHUM); await hazir(p); await p.waitForTimeout(400);

  console.log('A. Toplaması yapılmış donöre yeni form');
  const ilk0 = JSON.stringify((await donorlar(p)).filter((d) => d.id === 'TA')[0]);
  await pdfAl(p, { hk: 'XX00011P', dno: 'T00000000001234', ad: 'UYDURMA DONÖR BİR', tel: '0555 000 00 01', yontem: 'PBSC', sk: '05.01.2027', top: '20.01.2027', izlem: '09.02.2027' });
  let t = await metin(p);
  denet('yeni süreç formu açılır (donör/yeni), eski kaydın düzenleme sayfası değil', /#\/donor\/yeni/.test(await p.evaluate(() => location.hash)), await p.evaluate(() => location.hash));
  denet('2. toplama önerilir ve nedeni yazar', /2\. toplama: yeni süreç aç/.test(await secili(p)) && /toplama yapıldı \(10\.06\.2026\)/.test(t), t.slice(0, 500));
  denet('“mevcut kayıt güncellenecek” yazmaz', !/mevcut kayıt güncellenecek/.test(t));
  denet('var olan süreç seçenek olarak durur', /1\. toplama|Kayıtlı süreç/.test(t) && await p.evaluate(() => document.querySelectorAll('.tplsec').length) === 2);
  await ekran(p, 'telefon-pdf-ikinci-toplama');
  denet('kaydederken engel yok', (await kaydet(p)) === '');
  let L = await donorlar(p), yeni = L[L.length - 1];
  denet('yeni süreç eklendi: 5 kayıt, tarihler formdan', L.length === 5 && yeni.top === await p.evaluate(() => DT.serial(2027, 1, 20)) && yeni.yontem === 'PERİFERİK' && yeni.dno === 'T00000000001234', yeni);
  const farkAlan = (a, b) => [...new Set(Object.keys(a).concat(Object.keys(b)))].filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])).map((k) => k + ': ' + JSON.stringify(a[k]) + ' → ' + JSON.stringify(b[k]));
  // geçmişte yalnız “kayıt eklendi” satırı olabilir (tohum verisi için uygulama yazar); alan değişikliği satırı olamaz
  const TA1 = L.filter((d) => d.id === 'TA')[0], ilkFark = farkAlan(JSON.parse(ilk0), Object.assign({}, TA1, { gecmis: (TA1.gecmis || []).filter((z) => z.tur !== 'kayit') })).filter((z) => !/^gecmis: undefined → \[\]$/.test(z));
  denet('ilk toplamanın kaydı hiç değişmedi', !ilkFark.length, ilkFark);
  denet('ilk sürecin notu ve personeli yeni sürece taşınmadı', !/ilk toplama notu/.test(yeni.aciklama) && !yeni.tasiyan && !yeni.personel, yeni);
  let G = await gorev(p, yeni.id);
  denet('2. toplama olarak görünür; periferikte aşı görevleri var', G.ad === '2. toplama' && G.n === 2 && G.asiGorev > 0, G);
  denet('donör sayfasında ve listede “2. toplama”', /2\. toplama/.test(await metin(p)));
  await git(p, '#/donorler'); denet('Donör Kayıt listesinde iki satır: 1. ve 2. toplama', /1\. toplama/.test(await metin(p, '#dlist')) && /2\. toplama/.test(await metin(p, '#dlist')));
  // aynı form ikinci kez: yeni süreç açılmaz
  await pdfAl(p, { hk: 'XX00011P', dno: 'T00000000001234', ad: 'UYDURMA DONÖR BİR', tel: '0555 000 00 01', yontem: 'PBSC', sk: '05.01.2027', top: '20.01.2027', izlem: '09.02.2027' });
  denet('aynı form yeniden yüklenince 2. toplamanın güncellemesi sayılır', new RegExp('#/donor/' + yeni.id + '/duzenle').test(await p.evaluate(() => location.hash)) && /2\. toplama: bu kaydı güncelle/.test(await secili(p)), await secili(p));
  // 3. toplama: DLİ (2. toplama açıkken)
  await pdfAl(p, { hk: 'XX00011P', dno: 'T00000000001234', ad: 'UYDURMA DONÖR BİR', tel: '0555 000 00 01', yontem: 'DLI', sk: '10.03.2027', top: '20.03.2027', izlem: '09.04.2027' });
  denet('DLİ formu 3. toplama olarak önerilir', /3\. toplama: yeni süreç aç/.test(await secili(p)), await secili(p));
  denet('formda yöntem DLİ, aşı alanları kapalı, açıklaması yazılı', await p.evaluate(() => { const f = document.querySelector('#dform'), g = (e) => !!e && !e.hidden && e.offsetParent !== null; return f.yontem.value === 'DLİ' && [...f.querySelectorAll('[data-asialan]')].every((e) => !g(e)) && g(document.querySelector('#asiYokDli')); }));
  await p.evaluate(() => document.querySelector('#asiYokDli').scrollIntoView({ block: 'center' })); await p.waitForTimeout(150); await ekran(p, 'telefon-dli-form');
  await kaydet(p); L = await donorlar(p); const dli = L[L.length - 1]; G = await gorev(p, dli.id);
  denet('3. toplama kaydedildi: DLİ, aşı tarihi ve görevi yok, görev adı DLİ TOPLAMA', L.length === 6 && G.ad === '3. toplama' && G.asi === null && G.asiGorev === 0 && G.top[0] === 'DLİ TOPLAMA', [L.length, G]);
  await git(p, '#/kart/TA'); t = await metin(p);
  denet('Donör Kartı: 3 süreç, her biri kendi adıyla', /3 süreç/.test(t) && /1\. toplama/.test(t) && /2\. toplama/.test(t) && /3\. toplama/.test(t));

  console.log('B. Aynı sürecin değişikliği');
  await pdfAl(p, { hk: 'XX00022P', dno: 'T00000000005678', ad: 'UYDURMA DONÖR İKİ', tel: '0555 000 00 01', yontem: 'PBSC', sk: '28.12.2026', top: '02.02.2027', izlem: '22.02.2027' });
  t = await metin(p);
  denet('toplaması yapılmamış süreçte güncelleme önerilir, fark yazılır', /#\/donor\/TB\/duzenle/.test(await p.evaluate(() => location.hash)) && /mevcut kayıt güncellenecek/.test(t) && /12\.01\.2027 → 02\.02\.2027/.test(t), t.slice(0, 500));
  await p.click('.tplsec[data-v="new"]'); await p.waitForTimeout(400); t = await metin(p);
  denet('kullanıcı “yeni süreç aç” diyebilir', /#\/donor\/yeni/.test(await p.evaluate(() => location.hash)) && /2\. toplama: yeni süreç aç/.test(await secili(p)) && !/mevcut kayıt güncellenecek/.test(t));
  await p.click('.tplsec[data-v="TB"]'); await p.waitForTimeout(400);
  denet('ve geri dönebilir', /#\/donor\/TB\/duzenle/.test(await p.evaluate(() => location.hash)) && await p.evaluate(() => document.querySelector('#dform').top.value) === '2027-02-02');
  await ekran(p, 'telefon-pdf-guncelleme'); await kaydet(p); L = await donorlar(p);
  denet('kaydedince kayıt sayısı değişmez, tarih güncellenir', L.length === 6 && L.filter((d) => d.id === 'TB')[0].top === await p.evaluate(() => DT.serial(2027, 2, 2)));

  console.log('C. “Yeni toplama süreci” düğmesi');
  await git(p, '#/donor/TC'); denet('donör sayfasında düğme: 2. toplama', /Yeni toplama süreci \(2\. toplama\)/.test(await metin(p)));
  await p.evaluate(() => document.querySelector('[data-act="yeniToplama"]').scrollIntoView({ block: 'center' })); await ekran(p, 'telefon-donor-sayfasi');
  await p.click('#view [data-act="yeniToplama"]'); await p.waitForTimeout(400); t = await metin(p);
  const al = await p.evaluate(() => { const f = document.querySelector('#dform'); return { hk: f.hk.value, ad: f.ad.value, ik: f.ikamet.value, y: f.yontem.value, sk: f.sk.value, top: f.top.value, per: f.personel.value }; });
  denet('kişi bilgisi dolu, yöntem, tarih ve personel boş', al.hk === 'XX00033P' && al.ad === 'UYDURMA DONÖR ÜÇ' && al.ik === 'ÖRNEKİLÇE/KONYA' && !al.y && !al.sk && !al.top && !al.per, al);
  await p.evaluate(() => { const f = document.querySelector('#dform'); f.yontem.value = 'DLİ'; f.top.value = '2027-01-25'; f.dispatchEvent(new Event('change', { bubbles: true })); f.yontem.dispatchEvent(new Event('change', { bubbles: true })); });
  await kaydet(p); L = await donorlar(p); G = await gorev(p, L[L.length - 1].id);
  denet('numarası olmayan donörde de süreçler aynı kişide birleşir', L.length === 7 && G.n === 2 && G.ad === '2. toplama' && L[L.length - 1].kisi && L[L.length - 1].kisi === L.filter((d) => d.id === 'TC')[0].kisi, G);
  await git(p, '#/kart/TB'); denet('donör kartında da düğme var', /Yeni toplama süreci/.test(await metin(p)));
  await p.click('#view [data-act="yeniToplama"]'); await p.waitForTimeout(300); await git(p, '#/donorler'); await p.click('[data-act="newDonor"]'); await p.waitForTimeout(300);
  denet('vazgeçilip “+” ile yeni donör açılınca önceki donörün bilgisi kalmaz', await p.evaluate(() => !document.querySelector('#dform').ad.value && !document.querySelector('.pdfcard')));

  console.log('D. DLİ: form ve Veri Denetimi');
  await git(p, '#/donor/TD/duzenle'); t = await metin(p, '#yonCalc');
  denet('açıklamada DLİ yazan periferik kayıtta uyarı ve düğme', /ama aşı planlanıyor/.test(t) && /Yöntemi DLİ yap/.test(t), t);
  await p.click('#yonCalc [data-act="yonDli"]'); await p.waitForTimeout(200);
  denet('düğme yöntemi DLİ yapar, aşı alanları kapanır', await p.evaluate(() => document.querySelector('#dform').yontem.value === 'DLİ' && document.querySelector('#yonCalc').hidden && !document.querySelector('#asiYokDli').hidden));
  await p.evaluate(() => { const f = document.querySelector('#dform'); f.yontem.value = 'PERİFERİK'; f.yontem.dispatchEvent(new Event('change', { bubbles: true })); });
  denet('periferiğe dönünce aşı alanları geri gelir', await p.evaluate(() => [...document.querySelectorAll('[data-asialan]')].every((e) => !e.hidden) && document.querySelector('#asiYokDli').hidden));
  await git(p, '#/arsiv/denetim'); t = await metin(p);
  denet('Veri Denetimi kuralı 1 kayıt bulur', /Açıklamada DLİ yazıyor, yöntem DLİ değil/.test(t));
  await p.evaluate(() => { const b = document.querySelector('[data-act="dliTopluYontem"]'); b.closest('details').open = true; b.scrollIntoView({ block: 'center' }); }); await ekran(p, 'telefon-denetim-dli');
  const td0 = (await donorlar(p)).filter((d) => d.id === 'TD')[0]; await p.click('[data-act="dliTopluYontem"]'); await p.waitForTimeout(200); await p.click('#cfOk');
  await kosul(p, () => DTApp.state().donors.filter((d) => d.id === 'TD')[0].yontem === 'DLİ');
  const td1 = (await donorlar(p)).filter((d) => d.id === 'TD')[0], fark = Object.keys(td1).filter((k) => k !== 'gecmis' && JSON.stringify(td1[k]) !== JSON.stringify(td0[k]));
  denet('onayla yöntem DLİ olur; başka alan değişmez; geri dönüş noktası alınır', td1.yontem === 'DLİ' && fark.join() === 'yontem' && await p.evaluate(() => /Yöntem DLİ yapılmadan önce/.test(localStorage.getItem('donorTakip.anlikDizin') || '')), fark);
  await p.waitForTimeout(300); denet('kural temizlendi', !(await p.evaluate(() => !!document.querySelector('[data-act="dliTopluYontem"]'))));
  await p.evaluate(() => localStorage.setItem('donorTakip.rol', 'personel')); await p.evaluate(() => { location.hash = '#/donor/TA'; location.reload(); }); await hazir(p); await p.waitForTimeout(500);
  denet('Personel rolünde “Yeni toplama süreci” yoktur', !/Yeni toplama süreci/.test(await metin(p)));

  console.log('E. Eski veri ve bilgisayar görünümü');
  const m = await ac(true), q = m.p;
  await q.evaluate(TOHUM); await hazir(q);
  await q.evaluate(() => { const s = JSON.parse(localStorage.getItem('donorTakip.v1')); s.lists.yontem = ['KEMİK İLİĞİ', 'PERİFERİK']; delete s.lists.prog.TopDli; s.donors[0].yontem = 'DLI'; s.donors[0].asiManual = null; localStorage.setItem('donorTakip.v1', JSON.stringify(s)); window.__eski = 1; });
  const once = JSON.parse(await q.evaluate(() => localStorage.getItem('donorTakip.v1'))).donors; await q.reload(); await hazir(q); await q.waitForTimeout(400);
  const sonra = await donorlar(q), df = []; once.forEach((d, i) => Object.keys(d).forEach((k) => { if (JSON.stringify(d[k]) !== JSON.stringify(sonra[i][k])) df.push(i + ':' + k); }));
  denet('eski veride yalnız “DLI” yazılışı düzelir; listeye DLİ eklenir', df.join() === '0:yontem' && sonra[0].yontem === 'DLİ' && (await q.evaluate(() => DTApp.state().lists.yontem.join())) === 'KEMİK İLİĞİ,PERİFERİK,DLİ', df);
  await pdfAl(q, { hk: 'XX00022P', dno: 'T00000000005678', ad: 'UYDURMA DONÖR İKİ', tel: '0555 000 00 01', yontem: 'DLI', sk: '28.12.2026', top: '15.02.2027', izlem: '07.03.2027' });
  denet('bilgisayar görünümünde DLİ formu ayrı toplama önerir', /yeni süreç aç/.test(await secili(q)), await secili(q)); await ekran(q, 'bilgisayar-pdf-dli');
  denet('yatay taşma yok', await q.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1) && await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  denet('sayfalarda hata yok', !sayfaHata.length, sayfaHata.slice(0, 4));
  await br.close(); srv.close();
  console.log((hata.length ? 'KALDI: ' + hata.length + ' · ' : '') + 'Tekrar toplama ve DLİ uçtan uca testi: ' + gecen + ' / ' + (gecen + hata.length) + ' geçti');
  process.exit(hata.length ? 1 : 0);
})().catch((e) => { console.error('HATA', e && e.stack || e); process.exit(1); });
