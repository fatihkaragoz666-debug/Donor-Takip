'use strict';
/*
 * Mesai koruması uçtan uca testi (gerçek tarayıcı, Chromium). Yalnız uydurma veri (kişiler “UYDURMA …”; Türkiye tabloları tests/tr-ornek.js).
 *
 * Bildirilen sorun (1.0.125’te düzeltildi): Koordinasyon’dan bölge sayfasında “Bölgeye gir” denince kullanıcının kendi bölgesi Türkiye
 * tablolarından kuruluyor, Personel Mesai boş ve yazılabilir açılıyordu (“bütün mesai saatleri silinmiş”); orada yazılan saat de çıkışta
 * atılıyordu. Asıl kayıtlar bölge profilinde duruyordu.
 *
 *  A. Kendi bölgesi: bölge profilinde 120 kişi-gün mesai varken Koordinasyon’dan kendi bölgesine girilince önce sorulur; Koordinasyon
 *     görünümünde Personel Mesai’nin yerinde açıklama ve kayıtların sayısı vardır, saat girilemez; “Kendi bölgeme geç” asıl kayıtları
 *     açar (üstte dönüş bandı); görünümde değişiklik yapıldıysa çıkarken söylenir; başka bölgede soru çıkmaz.
 *  B. Silme ve geri getirme: “Mesai kayıtlarını sil” önce geri dönüş noktası alır; “Kayıtları geri getir” hepsini aynen getirir.
 *  C. Bilinmeyen yoldan kayıp: kayıtlar bir hatayla boşalıp kaydedilirse önceki hâl kendiliğinden geri dönüş noktası olur; Personel
 *     Mesai boşken kart çıkar; geri getirilir. Donör kayıtları için de aynı koruma.
 *  D. Geri dönüş noktası yokken yalnız Değişiklik Kaydı’ndan geri getirme.
 *  E. Yedek dosyasından yalnız mesai (yedeğin öbür verisi yüklenmez); değişmiş yedek ve yedek olmayan dosya reddedilir.
 *  F. Personel rolü geri getirme sayfasını açamaz; bilgisayar görünümünde sayfa açılır.
 *
 * Çalıştırma: npm i playwright && npx playwright install chromium; node tests/mesai-koruma-arayuz.test.js
 * DT_EKRAN=<klasör> verilirse ekran görüntüleri oraya yazılır. Kalite kapısındadır.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

let chromium;
try { chromium = require('playwright').chromium; } catch (e) {
  console.error('playwright bulunamadı: npm i playwright && npx playwright install chromium'); process.exit(2);
}
const KOK = path.join(__dirname, '..');
const WWW = path.join(KOK, 'app/src/main/assets/www');
const ARAYUZ = path.join(KOK, 'masaustu/arayuz');
const TIP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff': 'font/woff', '.svg': 'image/svg+xml', '.json': 'application/json' };
const BUGUN = '2026-12-28', EKRAN = process.env.DT_EKRAN || '';

// uydurma Türkiye tabloları (Koordinasyon’un “Bölgeye gir” diyebilmesi için)
global.window = global;
['defaults', 'logic', 'toplama', 'tckn', 'xlsx-io', 'xlsx-tablo', 'harcama', 'eslesme', 'denetim', 'ice-aktar', 'gm', 'koor-tablo', 'koor-es', 'koor-mih', 'koor-mali', 'bolge-kur'].forEach((f) => require(path.join(WWW, 'js', f + '.js')));
const DT = global.DT;
const T = DT.serial(2026, 12, 28), O = require('./tr-ornek.js')(DT, global.XLSXIO, T);
const b64 = (u8) => Buffer.from(u8).toString('base64');
const KENDI = 'OABKM', BASKA = 'EBKM', KISI_GUN = 120;

function sunucu() {
  return http.createServer((q, r) => {
    let u = decodeURIComponent(q.url.split('?')[0]);
    if (u === '/') u = '/index.html';
    const pc = /[?&]pc=1/.test(q.url) || /[?&]pc=1/.test(q.headers.referer || '');
    const taban = u.startsWith('/_masaustu/') ? ARAYUZ : WWW;
    const f = path.normalize(path.join(taban, u.startsWith('/_masaustu/') ? u.slice(11) : u));
    if (!f.startsWith(taban) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end(); }
    let b = fs.readFileSync(f);
    if (u === '/index.html' && pc) {
      b = Buffer.from(b.toString().replace('</head>', '<link rel="stylesheet" href="_masaustu/masaustu.css">\n</head>')
        .replace('</body>', '<script src="_masaustu/arayuz.js"></script>\n</body>'));
    }
    r.setHeader('content-type', TIP[path.extname(f)] || 'application/octet-stream');
    r.end(b);
  });
}
// köprü taklidi: kaydedilen dosyalar ve uygulamanın bildirimleri (toast) toplanır
const KOPRU = () => {
  window.__dosya = [];
  window.AndroidBridge = {
    appVersion: () => '1.0.125', hasOutlook: () => false, sonHata: () => '', copyText: () => {}, shareText: () => {}, shareWhatsApp: () => {}, shareEmail: () => {},
    shareFile: (x, ad) => { window.__dosya.push({ b64: x, ad: ad, paylas: true }); },
    saveFile: (x, ad) => { window.__dosya.push({ b64: x, ad: ad }); setTimeout(() => window.onNativeFileSaved && window.onNativeFileSaved(true), 10); },
    ayarAc: () => {}, toast: () => {}, whatsappUygulamalari: () => '[]', panoOku: () => '', ocrSec: () => true, bildirimIzniIste: () => {},
    hatirlatmaKur: () => {}, hatirlatmaDurum: () => '{}', hatirlatmaDene: () => {}, giBildirimKur: () => {}, giBildirimDurum: () => '{}'
  };
};
// bölge profilinin uydurma verisi: 12 donör, 4 personel, 30 iş günü × 4 kişi = 120 kişi-gün (her gün ayrı kaydedilir: Değişiklik Kaydı’na gün gün yazılır)
const TOHUM = async (o) => {
  const T = DT.today(), s = JSON.parse(JSON.stringify(DTApp.state())), P = ['UYDURMA A', 'UYDURMA B', 'UYDURMA C', 'UYDURMA D'];
  s.settings.merkez = DT.merkezVarsayilan(o.kod); s.lists.personel = P.slice();
  s.donors = Array.from({ length: o.donor }, (_, i) => Object.assign(DT.emptyDonor(), { id: 'MK' + i, hk: 'UY9' + (6100 + i) + 'P', dno: 'T77' + (6100 + i), ad: 'UYDURMA DONÖR ' + (i + 1),
    ikamet: 'ÇANKAYA/ANKARA', sk: T - 20 + i, top: T - 6 + i, yontem: 'PERİFERİK', hastane: 'ETLİK', personel: P[i % 4] }));
  s.mesai = MS.yeni(s.lists); s.mesai.personel = P.slice();
  DTApp.replaceState(s, '');
  let g = T - 45, gun = 0;
  while (gun < o.gun) {
    g++; if (DT.weekday(g) >= 6) continue;
    P.forEach((ad, i) => MS.yaz(DTApp.state(), g, ad, { a: [[480, 1020 + (i === 1 && gun % 3 === 0 ? 150 : 0)]] }));
    DTApp.commit(); gun++;
  }
  if (o.gorev) { DTApp.state().mesai.gorev.push({ id: 'G1', p: 'UYDURMA C', bas: g - 3, bit: g - 2, tur: 'Ürün taşıma', yer: 'UYDURMA' }); DTApp.commit(); }
  for (let t0 = Date.now(); Date.now() - t0 < 20000;) {   // Değişiklik Kaydı satırları depoya yazılsın
    if ((await DTApp.degisiklik()).filter((e) => e.tur === 'mesai').length >= o.gun * P.length) break;
    await new Promise((r) => setTimeout(r, 150));
  }
  await new Promise((r) => setTimeout(r, 300));
  return JSON.stringify(DTApp.state().mesai.gun);
};

// anahtar sırasından bağımsız karşılaştırma (kayıtlar başka bir kopyadan gelince kişi sırası değişebilir)
const kanon = (j) => { const sirala = (x) => Array.isArray(x) ? x.map(sirala) : x && typeof x === 'object' ? Object.keys(x).sort().reduce((o, k) => { o[k] = sirala(x[k]); return o; }, {}) : x; return JSON.stringify(sirala(JSON.parse(j))); };
let gecen = 0; const hata = [];
function denet(ad, kosul, ayrinti) {
  if (kosul) { gecen++; console.log('  ✓ ' + ad); } else { hata.push(ad); console.log('  ✗ ' + ad + (ayrinti !== undefined ? ' → ' + (typeof ayrinti === 'string' ? ayrinti : JSON.stringify(ayrinti)).slice(0, 700) : '')); }
}

(async () => {
  const srv = sunucu(); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const TABAN = 'http://127.0.0.1:' + srv.address().port + '/index.html?today=' + BUGUN;
  const br = await chromium.launch(process.env.DT_CHROME ? { executablePath: process.env.DT_CHROME, args: ['--no-sandbox'] } : {});
  const sayfaHata = [];
  const baglam = async (masaustu) => {
    const ctx = await br.newContext(masaustu ? { viewport: { width: 1366, height: 820 }, locale: 'tr-TR', timezoneId: 'Europe/Istanbul' } : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'tr-TR', timezoneId: 'Europe/Istanbul' });
    await ctx.addInitScript(KOPRU);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => sayfaHata.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/favicon|ERR_FILE_NOT_FOUND|Failed to load resource/.test(m.text())) sayfaHata.push(m.text()); });
    await p.goto(TABAN + (masaustu ? '&pc=1' : ''));
    await p.waitForFunction(() => window.DTApp && document.querySelector('#view').children.length);
    return { ctx, p };
  };
  const hazir = (p) => p.waitForFunction(() => window.DTApp && document.querySelector('#view').children.length, null, { timeout: 30000 });
  const bekle = (p, ms) => p.waitForTimeout(ms);
  const git = async (p, h) => { await p.evaluate((x) => { location.hash = x; }, h); await bekle(p, 350); };
  const yenidenAc = async (p, h) => { await p.evaluate((x) => { location.hash = x || '#/'; location.reload(); }, h); await hazir(p); await bekle(p, 600); };
  const yuklemeBekle = async (p, tikla) => { await Promise.all([p.waitForEvent('load', { timeout: 30000 }), tikla()]); await hazir(p); await bekle(p, 700); };   // düğme sayfayı yeniden açar (profil ya da görünüm değişir)
  const metin = (p, s) => p.evaluate((q) => { const e = document.querySelector(q); return e ? e.innerText : ''; }, s || '#view');
  const sayfaAlt = (p) => p.evaluate(() => (document.querySelector('#sheet') || {}).hidden === false ? document.querySelector('#sheet').innerText : '');
  const durum = (p) => p.evaluate(() => { const k = DTApp.mesaiKoruma(); let rol = ''; try { rol = window.localStorage.getItem('donorTakip.rol') || ''; } catch (e) { rol = ''; }
    const b = document.querySelector('#onizbant'); return { n: k.simdi.n, gorev: k.simdi.gorev, donor: DTApp.state().donors.length, rol: rol, bant: b ? (b.className || 'oniz') : '', bantYazi: b ? b.innerText.replace(/\s+/g, ' ') : '', nokta: k.noktalar.map((x) => x.etiket), kendi: k.kendi, hash: location.hash, gun: JSON.stringify((DTApp.state().mesai || {}).gun || {}) }; });
  const rolKur = async (p, r) => { await p.evaluate((rol) => { if (rol) window.localStorage.setItem('donorTakip.rol', rol); else window.localStorage.removeItem('donorTakip.rol'); }, r); await yenidenAc(p, '#/'); };
  const tablolariAl = (p) => p.evaluate(async (o) => { const coz = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
    for (const a of ['es', 'mih', 'mali']) await DTApp.gmAl(coz(o[a]), 'UYDURMA_' + a + '.xlsx'); return ['es', 'mih', 'mali'].map((a) => DTApp.kt(a) ? DTApp.kt(a).n : 0); }, { es: b64(O.es), mih: b64(O.mih), mali: b64(O.mali) });
  const ekran = async (p, ad) => { if (EKRAN) { fs.mkdirSync(EKRAN, { recursive: true }); await p.screenshot({ path: path.join(EKRAN, ad + '.png') }); } };
  const dosyaSec = async (p, tikla, ad, icerik) => { await toastSil(p); const [fc] = await Promise.all([p.waitForEvent('filechooser'), tikla()]); await fc.setFiles({ name: ad, mimeType: 'application/json', buffer: Buffer.from(icerik) }); await bekle(p, 700); };
  const taramaBekle = (p) => p.waitForFunction(() => DTApp.mesaiKoruma().tarandi && !/taranıyor/.test(document.querySelector('#view').innerText), null, { timeout: 30000 });
  const toastlar = (p) => p.evaluate(() => (document.querySelector('#toast') || {}).textContent || '');
  const toastSil = (p) => p.evaluate(() => { const t = document.querySelector('#toast'); if (t) t.textContent = ''; });
  // sabit bekleme yerine koşul beklenir (yavaş koşucuda da aynı sonuç); koşul gelmezse arkadaki denetim söyler
  const kosul = async (p, fn, arg) => { try { await p.waitForFunction(fn, arg, { timeout: 15000 }); return true; } catch (e) { return false; } };
  const altBekle = async (p, re) => { await kosul(p, (k) => { const x = document.querySelector('#sheet'); return !!x && !x.hidden && new RegExp(k).test(x.innerText); }, re.source); return sayfaAlt(p); };
  const toastBekle = (p, re) => kosul(p, (k) => new RegExp(k).test((document.querySelector('#toast') || {}).textContent || ''), re.source);
  const noktaBekle = (p, re) => kosul(p, (k) => new RegExp(k).test((DTApp.mesaiKoruma().noktalar[0] || {}).etiket || ''), re.source);
  const olaylar = async (p, re) => { let L = []; for (let i = 0; i < 40; i++) { L = await p.evaluate(async () => (await DTApp.degisiklik()).filter((e) => e.is === 'olay').map((e) => e.et + ' · ' + ((e.f[0] || [])[2] || '')).slice(-8)); if (L.some((x) => re.test(x))) break; await bekle(p, 250); } return L; };

  try {
    /* ============ A. Kendi bölgesi ============ */
    console.log('A. Koordinasyon’dan kendi bölgesine giriş');
    const K = await baglam(false), p = K.p;
    const asil = await p.evaluate(TOHUM, { kod: KENDI, donor: 12, gun: 30, gorev: true });
    let d = await durum(p);
    denet('bölge profili kuruldu: 12 donör, ' + KISI_GUN + ' kişi-gün mesai, 1 görevlendirme; bölge rolünde “kendi bölge” sorgusu çalışmaz', d.n === KISI_GUN && d.gorev === 1 && d.donor === 12 && d.kendi === null && d.rol === '', d);
    await rolKur(p, 'koordinasyon');
    const n3 = await tablolariAl(p);
    d = await durum(p);
    denet('Koordinasyon rolü: kendi kayıtları ayrı (mesai yok); bu cihazın kendi bölgesi tanınır: Orta Anadolu, ' + KISI_GUN + ' kişi-gün', n3[0] > 0 && d.n === 0 && d.donor === 0 && d.kendi && d.kendi.kod === KENDI && d.kendi.mesai.n === KISI_GUN && d.kendi.donor === 12, [n3, d.kendi]);
    await git(p, '#/gm/bolge/' + KENDI); await bekle(p, 400);
    await p.click('[data-act=bkGir]');
    let alt = await altBekle(p, /kendi bölgesi/);
    denet('bölge sayfasında “Bölgeye gir”: görünüm açılmadan önce sorulur (kendi bölgesi, kayıtların sayısı, iki seçenek)', /bu cihazın kendi bölgesi/.test(alt) && alt.indexOf('12 donör süreci, ' + KISI_GUN + ' kişi-gün mesai') >= 0 && /Kendi bölgeme geç/.test(alt) && /Koordinasyon’un gördüğü hâliyle aç/.test(alt) && !(await durum(p)).bant, alt);
    if (EKRAN) await bekle(p, 500);
    await ekran(p, 'a1_kendi_bolge_sorusu');
    await yuklemeBekle(p, () => p.click('[data-act=bkGirKoor]'));
    d = await durum(p);
    denet('“Koordinasyon’un gördüğü hâliyle aç”: Koordinasyon görünümü açılır; cihazın rolü değişmez', d.bant === 'oniz' && /KOORDİNASYON GÖRÜNÜMÜ · ORTA ANADOLU/.test(d.bantYazi) && d.rol === 'koordinasyon' && d.n === 0, d);
    const ana = await p.evaluate(() => { const b = document.querySelector('[data-h="/mesai"]'); return b ? b.innerText.replace(/\s+/g, ' ') : ''; });
    denet('görünümde ana sayfadaki Personel Mesai düğmesi “bu görünümde yok” der', /Bölgenin kendi cihazında tutulur; bu görünümde yok/.test(ana), ana);
    await git(p, '#/mesai');
    let m = await metin(p);
    denet('görünümde Personel Mesai: boş sayfa yerine açıklama; kayıtların yerinde durduğu ve sayısı yazar; “Kendi bölgeme geç” düğmesi var',
      /Personel Mesai bu görünümde yok/.test(m) && /bölgenin kendi cihazında tutulur/.test(m) && /Mesai kayıtlarınız yerinde duruyor/.test(m) && m.indexOf(KISI_GUN + ' kişi-gün') >= 0 && !/Mesai kayıtlarını getirin/.test(m) && (await p.$('[data-act=kendiBolgeGec]')) !== null, m);
    await ekran(p, 'a2_gorunumde_mesai');
    const kapali = [];
    for (const y of ['#/mesai/gun', '#/mesai/hafta', '#/mesai/aylik', '#/mesai/gorev', '#/mesai/ayar', '#/mesai/wa', '#/mesai/ayar/kurtar']) { await git(p, y); kapali.push(await p.evaluate(() => [/Personel Mesai bu görünümde yok/.test(document.querySelector('#view').innerText), document.querySelectorAll('#view input, #view textarea, #view [data-act^=ms]').length])); }
    denet('görünümde mesai sayfalarının hiçbirinde saat girilemez, alınamaz, silinemez (7 sayfa)', kapali.every((x) => x[0] && x[1] === 0), kapali);
    // görünümde başka bir değişiklik: çıkarken söylenir
    await p.evaluate(() => { const s = DTApp.state(); s.harcama.push(HR.yeni({ id: 'GORUNUM1', tarih: DT.today(), detay: 'YEMEK', tutar: 100, ad: 'UYDURMA' })); DTApp.commit(); });
    await bekle(p, 500);
    await p.click('[data-act=bkOnizCik]');
    alt = await altBekle(p, /saklanmaz/);
    denet('görünümde değişiklik yapıldıysa çıkarken söylenir: “değişiklikler saklanmaz”, kaç değişiklik', /Bu görünümdeki değişiklikler saklanmaz/.test(alt) && /1 değişiklik \(1 harcama\)/.test(alt) && (await durum(p)).bant === 'oniz', alt);
    await p.click('#sheet [data-act=closeSheet]'); await bekle(p, 300);
    denet('“Vazgeç”: görünümde kalınır', (await durum(p)).bant === 'oniz' && (await sayfaAlt(p)) === '');
    await p.click('[data-act=bkOnizCik]'); await altBekle(p, /saklanmaz/);
    await yuklemeBekle(p, () => p.click('#cfOk'));
    d = await durum(p);
    denet('onaylanınca Koordinasyon’a dönülür; cihazda görünümden iz kalmaz', !d.bant && d.rol === 'koordinasyon' && (await p.evaluate(() => Object.keys(sessionStorage).filter((k) => /oniz/i.test(k)).length)) === 0, d);
    // değişiklik yapılmadan çıkış: soru çıkmaz
    await git(p, '#/gm/bolge/' + KENDI); await bekle(p, 300); await p.click('[data-act=bkGir]'); await bekle(p, 400);
    await yuklemeBekle(p, () => p.click('[data-act=bkGirKoor]'));
    await git(p, '#/donorler'); await git(p, '#/mesai');
    await yuklemeBekle(p, () => p.click('[data-act=bkOnizCik]'));
    denet('görünümde değişiklik yapılmadıysa çıkarken soru çıkmaz', !(await durum(p)).bant && (await sayfaAlt(p)) === '');
    // görünümden kendi bölgesine geçiş
    await git(p, '#/gm/bolge/' + KENDI); await bekle(p, 300); await p.click('[data-act=bkGir]'); await bekle(p, 400);
    await yuklemeBekle(p, () => p.click('[data-act=bkGirKoor]'));
    await p.evaluate(() => { const s = DTApp.state(); s.harcama.push(HR.yeni({ id: 'GORUNUM2', tarih: DT.today(), detay: 'YEMEK', tutar: 50, ad: 'UYDURMA' })); DTApp.commit(); }); await bekle(p, 500);
    await git(p, '#/mesai');
    await p.click('[data-act=kendiBolgeGec]');
    alt = await altBekle(p, /saklanmaz/);
    denet('görünümde değişiklik varken “Kendi bölgeme geç”: önce değişikliklerin saklanmayacağı söylenir', /Bu görünümdeki değişiklikler saklanmaz/.test(alt) && /1 değişiklik \(1 harcama\)/.test(alt) && (await durum(p)).bant === 'oniz', alt);
    await yuklemeBekle(p, () => p.click('#cfOk'));
    d = await durum(p); m = await metin(p);
    denet('görünümdeki “Kendi bölgeme geç”: bölgenin asıl kayıtları açılır (' + KISI_GUN + ' kişi-gün, aynı içerik), Personel Mesai sayfasında; rol Birim Yöneticisi',
      d.n === KISI_GUN && d.gun === asil && d.donor === 12 && d.rol === '' && d.hash === '#/mesai' && /PERSONEL MESAİ/.test(m) && !/Mesai kayıtlarını getirin/.test(m), [d.n, d.rol, d.hash, m.slice(0, 120)]);
    denet('üstte “KENDİ BÖLGENİZ” bandı: değişikliklerin saklandığını söyler, “Koordinasyon’a dön” düğmesi var', d.bant === 'kendi' && /KENDİ BÖLGENİZ · ORTA ANADOLU/.test(d.bantYazi) && /değişiklikler saklanır/.test(d.bantYazi) && (await p.$('#onizbant [data-act=koorDon]')) !== null, d.bantYazi);
    await ekran(p, 'a3_kendi_bolge');
    // kendi bölgesinde yazılan saat saklanır
    await p.evaluate(() => { MS.yaz(DTApp.state(), DT.today(), 'UYDURMA A', { a: [[480, 1110]] }); DTApp.commit(); });
    await yenidenAc(p, '#/mesai');
    d = await durum(p);
    denet('kendi bölgesinde yazılan saat saklanır; bant sayfa yenilenince de durur', d.n === KISI_GUN + 1 && d.bant === 'kendi', [d.n, d.bant]);
    await p.evaluate(() => { MS.yaz(DTApp.state(), DT.today(), 'UYDURMA A', null); DTApp.commit(); }); await bekle(p, 300);
    await yuklemeBekle(p, () => p.click('#onizbant [data-act=koorDon]'));
    d = await durum(p);
    denet('“Koordinasyon’a dön”: Koordinasyon rolüne dönülür, bant kalkar', d.rol === 'koordinasyon' && !d.bant && d.n === 0, d);
    // bölge sayfasındaki sorudan doğrudan geçiş
    await git(p, '#/gm/bolge/' + KENDI); await bekle(p, 300); await p.click('[data-act=bkGir]'); await bekle(p, 400);
    await yuklemeBekle(p, () => p.click('#sheet [data-act=kendiBolgeGec]'));
    d = await durum(p);
    denet('sorudaki “Kendi bölgeme geç”: asıl kayıtlar ana sayfada açılır', d.n === KISI_GUN && d.rol === '' && d.bant === 'kendi' && (d.hash === '#/' || d.hash === ''), [d.n, d.rol, d.bant, d.hash]);
    // Ayarlar’dan rol değişince bant kalkar
    await rolKur(p, 'koordinasyon'); await bekle(p, 200);
    await rolKur(p, ''); d = await durum(p);
    denet('rol başka yoldan değişip geri gelince bant kalmaz (oturum bilgisi rolle birlikte silinir ya da geçersiz sayılır)', d.rol === '' && d.n === KISI_GUN, [d.rol, d.bant]);
    // başka bölge: soru yok
    await rolKur(p, 'koordinasyon');
    await git(p, '#/gm/bolge/' + BASKA); await bekle(p, 300);
    await yuklemeBekle(p, () => p.click('[data-act=bkGir]'));
    d = await durum(p); await git(p, '#/mesai'); m = await metin(p);
    denet('başka bölgeye girerken soru çıkmaz; orada da Personel Mesai’nin yerinde açıklama var, “kendi bölgeniz” kartı yok', d.bant === 'oniz' && /EGE/.test(d.bantYazi) && /Personel Mesai bu görünümde yok/.test(m) && !/bu cihazın kendi bölgesi/.test(m) && (await p.$('[data-act=kendiBolgeGec]')) === null, [d.bantYazi, m.slice(0, 200)]);
    await yuklemeBekle(p, () => p.click('[data-act=bkOnizCik]'));

    /* ============ B. Silme ve geri getirme ============ */
    console.log('B. Mesai kayıtlarını silme ve geri getirme');
    await rolKur(p, '');
    await p.evaluate(() => { window.__dosya.length = 0; });
    await git(p, '#/ayarlar/yedek'); await bekle(p, 300);
    await p.evaluate(() => { const b = document.querySelector('[data-act=backup]'); if (b) b.click(); else throw new Error('Yedek al düğmesi yok'); });
    await p.waitForFunction(() => window.__dosya.length === 1, null, { timeout: 15000 });
    const yedek = await p.evaluate(() => { const x = window.__dosya[0], b = atob(x.b64), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return { ad: x.ad, metin: new TextDecoder('utf-8').decode(u) }; });
    denet('yedek alındı (E bölümü için): içinde ' + KISI_GUN + ' kişi-gün mesai', /^DonorTakip_yedek_/.test(yedek.ad) && Object.keys(JSON.parse(yedek.metin).mesai.gun).length === 30, yedek.ad);
    await git(p, '#/mesai/ayar'); await bekle(p, 200);
    denet('Mesai Ayarları › Veri: “Kayıtları geri getir” düğmesi', (await p.$('#view [data-h="/mesai/ayar/kurtar"]')) !== null);
    await p.click('[data-act=msSil]'); await bekle(p, 400);
    alt = await sayfaAlt(p);
    denet('“Mesai kayıtlarını sil”: kaç kişi-gün silineceğini ve önce geri dönüş noktası yazılacağını söyler', alt.indexOf('(' + KISI_GUN + ' kişi-gün)') >= 0 && /Silmeden önce geri dönüş noktası yazılır/.test(alt) && /Kayıtları geri getir/.test(alt), alt);
    await p.click('#cfOk'); await p.waitForFunction(() => DTApp.mesaiKoruma().simdi.n === 0, null, { timeout: 15000 }); await bekle(p, 600);
    d = await durum(p);
    denet('silindi; önce geri dönüş noktası alındı (“Mesai kayıtlarını silme öncesi”)', d.n === 0 && d.gorev === 0 && d.nokta[0] === 'Mesai kayıtlarını silme öncesi', d.nokta);
    await git(p, '#/mesai'); await bekle(p, 1500);
    denet('bilerek silindikten sonra Personel Mesai’de kart kendiliğinden çıkmaz; “Cihazda ara” bağlantısı vardır', (await p.$('.mskkart')) === null && (await p.$('.mskara')) !== null);
    await p.click('.mskara'); await bekle(p, 300); await taramaBekle(p);
    m = await metin(p);
    denet('“Kayıtları geri getir”: ' + KISI_GUN + ' kişi-gün ve 1 görevlendirme bulunur; ne olduğu (toplu silme) ve taranan kopyalar yazar',
      m.indexOf(KISI_GUN + ' kişi-gün ve 1 görevlendirme geri getirilebilir') >= 0 && /UYDURMA A, UYDURMA B, UYDURMA C, UYDURMA D/.test(m) && m.indexOf(KISI_GUN + ' mesai kaydı silindi') >= 0 && /Mesai kayıtlarını silme/.test(m) && /Geri dönüş noktası · /.test(m) && /Değişiklik Kaydı \(/.test(m), m);
    await ekran(p, 'b1_geri_getir');
    await p.click('[data-act=mskGetir]'); await bekle(p, 400);
    alt = await sayfaAlt(p);
    denet('onay penceresi: ne ekleneceği, şimdiki kayıtların değişmeyeceği ve önce geri dönüş noktası alınacağı', alt.indexOf(KISI_GUN + ' kişi-gün ve 1 görevlendirme eklenecek') >= 0 && /hiçbiri değişmez/.test(alt) && /Önce geri dönüş noktası alınır/.test(alt), alt);
    await p.click('#cfOk'); await p.waitForFunction((n) => DTApp.mesaiKoruma().simdi.n === n, KISI_GUN, { timeout: 15000 }); await bekle(p, 700);
    d = await durum(p); m = await metin(p);
    denet('geri geldi: ' + KISI_GUN + ' kişi-gün silinmeden öncekiyle aynı, görevlendirme yerinde; Personel Mesai açıldı; önce geri dönüş noktası alındı',
      d.n === KISI_GUN && d.gun === asil && d.gorev === 1 && d.hash === '#/mesai' && /fazla mesai/.test(m) && d.nokta[0] === 'Mesai geri getirme öncesi', [d.n, d.gorev, d.hash, d.nokta.slice(0, 2)]);
    const olay = await olaylar(p, /^Mesai kayıtları geri getirildi/);
    denet('Değişiklik Kaydı’nda silme ve geri getirme olayları', olay.some((x) => /^Mesai kayıtları silindi · .*120 kişi-gün, 1 görevlendirme/.test(x)) && olay.some((x) => /^Mesai kayıtları geri getirildi · Cihazdaki kopyalar · 120 kişi-gün, 1 görevlendirme/.test(x)), olay);
    await git(p, '#/mesai/ayar/kurtar'); await taramaBekle(p); m = await metin(p);
    denet('ikinci kez: geri getirilecek eksik yok', /geri getirilecek eksik yok/.test(m) && (await p.$('[data-act=mskGetir]')) === null, m.slice(0, 300));
    await git(p, '#/mesai/kurtar'); await taramaBekle(p);
    denet('kısa adres (/mesai/kurtar) de aynı sayfayı açar', /Mesai kayıtlarını geri getir/.test(await metin(p)));

    /* ============ C. Bilinmeyen yoldan kayıp ============ */
    console.log('C. Kayıtlar bir hatayla boşalırsa');
    await yenidenAc(p, '#/');
    const n0 = (await durum(p)).nokta.length;
    await toastSil(p);
    await p.evaluate(() => { DTApp.state().mesai.gun = {}; DTApp.commit(); });   // bir hata kayıtları boşalttı ve sıradan bir kaydetme geldi
    const bildirildi = await toastBekle(p, /Kayıtlar azaldı: önceki hâl geri dönüş noktası olarak saklandı/);
    await noktaBekle(p, /^Kendiliğinden/);
    d = await durum(p);
    denet('kaydetmeden önce önceki hâl kendiliğinden geri dönüş noktası oldu (“Kendiliğinden · büyük azalmadan önce (120 mesai kaydı → 0)”)',
      d.n === 0 && d.nokta.length === n0 + 1 && d.nokta[0] === 'Kendiliğinden · büyük azalmadan önce (120 mesai kaydı → 0)', d.nokta.slice(0, 2));
    denet('kullanıcıya bildirilir', bildirildi, await toastlar(p));
    await git(p, '#/mesai'); await p.waitForSelector('.mskkart', { timeout: 20000 });
    m = await metin(p, '.mskkart');
    denet('Personel Mesai boşken kart kendiliğinden çıkar: “Bu cihazda eski mesai kayıtları bulundu”, ' + KISI_GUN + ' kişi-gün', /Bu cihazda eski mesai kayıtları bulundu/.test(m) && m.indexOf(KISI_GUN + ' kişi-gün') >= 0 && /mesai kaydı silindi/.test(m), m);
    await ekran(p, 'c1_kart');
    await p.click('.mskkart [data-h="/mesai/ayar/kurtar"]'); await bekle(p, 300); await taramaBekle(p);
    await p.click('[data-act=mskGetir]'); await bekle(p, 400); await p.click('#cfOk');
    await p.waitForFunction((n) => DTApp.mesaiKoruma().simdi.n === n, KISI_GUN, { timeout: 15000 }); await bekle(p, 600);
    d = await durum(p);
    denet('geri getirildi: öncekiyle aynı ' + KISI_GUN + ' kişi-gün', d.n === KISI_GUN && d.gun === asil, d.n);
    // küçük silme koruma noktası üretmez; donör kayıtlarında da aynı koruma
    await yenidenAc(p, '#/');
    const n1 = (await durum(p)).nokta.length;
    await p.evaluate(() => { const s = DTApp.state(), g = Object.keys(s.mesai.gun)[0]; delete s.mesai.gun[g]; DTApp.commit(); }); await bekle(p, 800);
    d = await durum(p);
    denet('küçük silme (bir günün 4 kaydı) kendiliğinden nokta üretmez', d.n === KISI_GUN - 4 && d.nokta.length === n1, [d.n, d.nokta.length, n1]);
    await p.evaluate(() => { DTApp.state().donors = DTApp.state().donors.slice(0, 2); DTApp.commit(); }); await noktaBekle(p, /donör kaydı/);
    d = await durum(p);
    const noktaDonor = await p.evaluate(async () => { const x = DTApp.mesaiKoruma().noktalar[0]; const db = await new Promise((res) => { const r = indexedDB.open('donorTakip', 1); r.onsuccess = () => res(r.result); });
      const g = await new Promise((res) => { const q = db.transaction('dosya').objectStore('dosya').get(x.k); q.onsuccess = () => res(q.result); }); db.close(); const o = JSON.parse(g); return [o.sema, o.state.donors.length, x.donor, x.oto === true]; });
    denet('donör kayıtlarının çoğu bir kaydetmede giderse de önceki hâl saklanır (12 → 2): noktanın içinde 12 donör', d.donor === 2 && /^Kendiliğinden · büyük azalmadan önce \(12 donör kaydı → 2\)$/.test(d.nokta[0]) && noktaDonor[0] === 'donortakip-anlik/1' && noktaDonor[1] === 12 && noktaDonor[2] === 12 && noktaDonor[3], [d.nokta[0], noktaDonor]);

    /* ============ D. Yalnız Değişiklik Kaydı’ndan ============ */
    console.log('D. Geri dönüş noktası yokken Değişiklik Kaydı’ndan');
    const onceD = (await durum(p)).gun, KALAN = KISI_GUN - 4;   // C’de bir günün 4 kaydı tek tek silinmişti (bilerek silme): geri önerilmez
    await p.evaluate(async () => {
      const db = await new Promise((res) => { const r = indexedDB.open('donorTakip', 1); r.onsuccess = () => res(r.result); });
      await new Promise((res) => { const tx = db.transaction('dosya', 'readwrite'); tx.objectStore('dosya').delete(IDBKeyRange.bound('anlik:', 'anlik:\uffff')); tx.oncomplete = res; }); db.close();
      window.localStorage.removeItem('donorTakip.anlikDizin'); window.localStorage.removeItem('donorTakip.onceki');
      const s = DTApp.state(); s.mesai.gun = {}; s.mesai.gorev = []; window.localStorage.setItem('donorTakip.v1', JSON.stringify(s));   // kayıt uygulamanın dışında boşaldı
    });
    await yenidenAc(p, '#/mesai/ayar/kurtar'); await taramaBekle(p);
    d = await durum(p); m = await metin(p);
    denet('geri dönüş noktası ve önceki veri yok; Değişiklik Kaydı’ndaki girişlerden ' + KALAN + ' kişi-gün bulunur; bilerek silinen günün 4 kaydı önerilmez (görevlendirme kayıtta izlenmez)',
      d.n === 0 && d.nokta.length === 0 && m.indexOf(KALAN + ' kişi-gün geri getirilebilir') >= 0 && /Değişiklik Kaydı \(\d+ mesai satırı\)/.test(m) && !/Geri dönüş noktası · /.test(m), m.slice(0, 500));
    await p.click('[data-act=mskGetir]'); await bekle(p, 400); await p.click('#cfOk');
    await p.waitForFunction((n) => DTApp.mesaiKoruma().simdi.n === n, KALAN, { timeout: 15000 }); await bekle(p, 600);
    d = await durum(p);
    denet('Değişiklik Kaydı’ndan geri geldi: kayıt boşalmadan öncekiyle aynı ' + KALAN + ' kişi-gün', d.n === KALAN && kanon(d.gun) === kanon(onceD) && d.gorev === 0, [d.n, kanon(d.gun).slice(0, 200), kanon(onceD).slice(0, 200)]);

    /* ============ E. Yedek dosyasından ============ */
    console.log('E. Yedek dosyasından yalnız mesai');
    await p.evaluate(async () => { window.localStorage.clear(); sessionStorage.clear(); await new Promise((res) => { const q = indexedDB.deleteDatabase('donorTakip'); q.onsuccess = q.onerror = q.onblocked = () => res(); }); });
    await yenidenAc(p, '#/');
    await p.evaluate(TOHUM, { kod: KENDI, donor: 5, gun: 2, gorev: false });   // başka içerikli cihaz: 5 donör, 2 gün (8 kişi-gün)
    await git(p, '#/mesai/ayar/kurtar'); await taramaBekle(p);
    denet('boş cihazda tarama: eksik yok; “Yedek dosyası seç” düğmesi var', /geri getirilecek eksik yok|kopya bulunamadı/.test(await metin(p)) && (await p.$('[data-act=mskDosya]')) !== null);
    await dosyaSec(p, () => p.click('[data-act=mskDosya]'), 'UYDURMA_degismis.json', yedek.metin.replace('"a":[[480,1020]]', '"a":[[480,1021]]'));
    denet('içeriği değişmiş yedek reddedilir (bütünlük özeti tutmuyor)', (await toastBekle(p, /değişmiş ya da bozulmuş/)) && (await durum(p)).n === 8, await toastlar(p));
    await dosyaSec(p, () => p.click('[data-act=mskDosya]'), 'UYDURMA_paket.json', JSON.stringify({ tur: 'donortakip-kurulum', donors: [] }));
    denet('yedek olmayan dosya reddedilir; kurulum paketi gibi başka bir akış başlamaz', (await toastBekle(p, /Donör Takip yedeği değil/)) && (await sayfaAlt(p)) === '', await toastlar(p));
    // Excel dosyası seçilirse (uzantısı .xlsx, içeriği zip): Excel’den veri alma akışı başlamaz
    { await toastSil(p); const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-act=mskDosya]')]); await fc.setFiles({ name: 'UYDURMA_tablo.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from(O.es) }); }
    denet('Excel dosyası seçilirse reddedilir: Excel’den veri alma akışı başlamaz, kayıtlar değişmez', (await toastBekle(p, /Donör Takip yedeği değil/)) && (await bekle(p, 600), true) && (await sayfaAlt(p)) === '' && (await durum(p)).n === 8 && (await durum(p)).donor === 5 && /mesai\/ayar\/kurtar/.test((await durum(p)).hash), [await toastlar(p), (await durum(p)).hash]);
    await dosyaSec(p, () => p.click('[data-act=mskDosya]'), yedek.ad, yedek.metin);
    alt = await altBekle(p, /eklenecek/);
    const beklenen = KISI_GUN - (await p.evaluate((a) => { const y = JSON.parse(a), s = DTApp.state().mesai.gun; let n = 0; Object.keys(s).forEach((g) => { Object.keys(s[g]).forEach((k) => { if (y[g] && y[g][k]) n++; }); }); return n; }, asil));
    denet('yedek seçilince yalnız eksik kişi-günler önerilir (' + beklenen + '), görevlendirmeyle birlikte', alt.indexOf(beklenen + ' kişi-gün ve 1 görevlendirme eklenecek') >= 0, alt);
    await p.click('#cfOk'); await p.waitForFunction((n) => DTApp.mesaiKoruma().simdi.n >= n, KISI_GUN, { timeout: 15000 }); await bekle(p, 600);
    d = await durum(p);
    const olay2 = await olaylar(p, /^Mesai kayıtları geri getirildi · Yedek dosyası/);
    denet('yedekten yalnız mesai geldi: donör kayıtları cihazdaki gibi (5), yedeğin 12 donörü yüklenmedi; olay kaydedildi',
      d.donor === 5 && d.gorev === 1 && d.n === 8 + beklenen && olay2.some((x) => /^Mesai kayıtları geri getirildi · Yedek dosyası · DonorTakip_yedek_/.test(x)), [d.donor, d.n, d.gorev, olay2]);

    /* ============ F. Roller ve bilgisayar ============ */
    console.log('F. Personel rolü ve bilgisayar görünümü');
    await p.evaluate(() => { window.localStorage.setItem('donorTakip.rol', 'personel'); window.localStorage.setItem('donorTakip.ben', 'UYDURMA A'); }); await yenidenAc(p, '#/mesai/ayar/kurtar');
    m = await metin(p);
    denet('Personel rolü geri getirme sayfasını açamaz', !/Mesai kayıtlarını geri getir/.test(m) && (await p.$('[data-act=mskGetir]')) === null && (await p.$('[data-act=mskDosya]')) === null, [(await durum(p)).hash, m.slice(0, 120)]);
    await K.ctx.close();
    const M = await baglam(true), q = M.p;
    await q.evaluate(TOHUM, { kod: KENDI, donor: 12, gun: 6, gorev: false });
    await yenidenAc(q, '#/'); await q.evaluate(() => { DTApp.state().mesai.gun = {}; DTApp.commit(); }); await bekle(q, 1200);
    await git(q, '#/mesai/ayar/kurtar'); await taramaBekle(q); m = await metin(q);
    const solMenu = await q.evaluate(() => { const a = document.querySelector('a.dt-sayfa.on'); return [document.querySelectorAll('a.dt-sayfa').length, a ? a.getAttribute('data-yol') : '']; });
    denet('bilgisayar görünümünde sayfa açılır: 24 kişi-gün geri getirilebilir; sol menüde Personel Mesai › Ayarlar seçili', /24 kişi-gün geri getirilebilir/.test(m) && solMenu[0] > 5 && solMenu[1] === '/mesai/ayar', [m.slice(0, 200), solMenu]);
    if (EKRAN) await bekle(q, 3600);   // görüntüde bildirim balonu kalmasın
    await ekran(q, 'f1_bilgisayar');
    // bilgisayarda Koordinasyon’dan kendi bölgesine geçiş: soru, bant ve dönüş
    await q.evaluate(() => { window.localStorage.setItem('donorTakip.rol', 'koordinasyon'); }); await yenidenAc(q, '#/');
    await tablolariAl(q);
    await git(q, '#/gm/bolge/' + KENDI); await bekle(q, 400);
    await q.click('[data-act=bkGir]');
    alt = await altBekle(q, /kendi bölgesi/);
    if (EKRAN) await bekle(q, 500);
    await ekran(q, 'f2_bilgisayar_soru');
    await yuklemeBekle(q, () => q.click('#sheet [data-act=kendiBolgeGec]'));
    d = await durum(q);
    const kutu = await q.evaluate(() => { const b = document.querySelector('#onizbant'), r = b ? b.getBoundingClientRect() : null, g = document.querySelector('#view').getBoundingClientRect(); return r ? { sol: Math.round(r.left), ust: Math.round(r.top), en: Math.round(r.width), boy: Math.round(r.height), govdeSol: Math.round(g.left), govdeUst: Math.round(g.top) } : null; });
    denet('bilgisayarda da: kendi bölgesi sorulur, geçilince bant içerik alanının üstünde durur (sol menünün altına girmez, içeriği örtmez)',
      /bu cihazın kendi bölgesi/.test(alt) && d.rol === '' && d.bant === 'kendi' && d.donor === 12 && !!kutu && kutu.en > 400 && kutu.boy > 20 && kutu.boy < 120 && kutu.sol >= kutu.govdeSol - 40 && kutu.ust >= 0 && kutu.govdeUst >= kutu.ust + kutu.boy - 2, [alt.slice(0, 80), d.rol, d.bant, kutu]);
    await ekran(q, 'f3_bilgisayar_kendi_bolge');
    await yuklemeBekle(q, () => q.click('#onizbant [data-act=koorDon]'));
    d = await durum(q);
    denet('bilgisayarda “Koordinasyon’a dön”: Koordinasyon rolü, bant kalkar', d.rol === 'koordinasyon' && !d.bant, [d.rol, d.bant]);
    await M.ctx.close();
    denet('sayfa hatası yok', sayfaHata.length === 0, sayfaHata.slice(0, 5));
  } catch (e) { hata.push('test yarıda kaldı: ' + (e && e.message)); console.log('  ✗ test yarıda kaldı: ' + ((e && e.stack) || e)); }
  await br.close(); srv.close();
  console.log('Mesai koruması uçtan uca testi: ' + gecen + ' / ' + (gecen + hata.length) + ' geçti');
  if (hata.length) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
