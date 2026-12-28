'use strict';
/*
 * “TÜRKÖK Bağışçı Kabul ve Ret Kriterleri” sayfasının uçtan uca testi (gerçek tarayıcı, Chromium). Belgeler testin içinde üretilir
 * (tests/kriter-ornek.js: uydurma içerik, gerçek belge yok); bir belge de Chromium’un kendi “PDF olarak kaydet” çıktısıdır (başka bir
 * programın ürettiği PDF). İşlemler ekrandaki düğmelerle yapılır.
 *
 *  A. Bölge (Birim Yöneticisi, telefon): Eşleşme sayfasında düğme “Eşleşme Kayıtları”nın tam altında; boş durum; geri çevrilen dosyalar
 *     (PDF değil, taranmış, açmak için şifre isteyen, yazısız) cihaza yazılmaz; izinleri kısıtlı ama şifresiz açılan PDF okunur; yükleme onayla kaydedilir.
 *  B. Arama: başlıklar ve harfler, ekli ve yanlış yazılmış kelime, halk arasındaki ad, soru cümlesi; yanıt belgenin kendi metni (sütun
 *     adları, sayfa numarası, işaretli kelime); aç-kapa, daha fazla, sayfayı göster, kopyala; bulunamayan ve öneri.
 *  C. Belge: yeniden açılışta durur; başka belgeyle değiştirme, paylaşma, kaldırma. Uygulamaya paylaşılan PDF.
 *  D. Roller: Personel; Koordinasyon (Eşleşme masasında düğme ve sekme; belge cihazda ortak); öbür birimlere kapalı.
 *  E. Chromium’un ürettiği PDF. F. Bilgisayar: sol menü, sayfa araması, sayfa; Windows öz testindeki belge araması adımı.
 *
 * Çalıştırma: npm i playwright && npx playwright install chromium; node tests/kriter-arayuz.test.js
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
const AD = 'TÜRKÖK Bağışçı Kabul ve Ret Kriterleri';

// uydurma belgeler
const O = require('./kriter-ornek.js'), SF = require('./kriter-sifreli.js');
const buf = (u8) => Buffer.from(u8.buffer, u8.byteOffset, u8.byteLength);
const T = O.tabloBelgesi(), PR = O.paragrafBelgesi();
const GRUP = [{ ad: 'Deri ve işlem', n: 9 }, { ad: 'Solunum ve alerji', n: 12 }, { ad: 'Kan ve dolaşım', n: 16 }, { ad: 'Diğer durumlar', n: 19 }], TG = O.tabloBelgesi({ grup: GRUP, ustTablo: true });
const D_TABLO = { ad: 'Ornek Kabul Ret Kriterleri.pdf', b: buf(T.buf) }, D_YAZI = { ad: 'Ornek Kriterler (duz yazi).pdf', b: buf(PR.buf) }, D_GRUP = { ad: 'Ornek Kriterler (bolumlu).pdf', b: buf(TG.buf) };
const TC = O.cokTabloBelgesi(), D_COK = { ad: 'Ornek Kriterler (cok tablo).pdf', b: buf(TC.buf) };
// aynı başlığın birden çok satırda geçtiği tablo (Astım: üç ayrı satır)
const CIFT = O.SATIRLAR.slice(0, 6).concat([['Astım', 'Örnek karar A', 'Hafif: belirti yoksa değerlendirilir.'], ['Astım', 'Örnek karar B (süreli)', 'Orta: son ataktan sonra örnek süre beklenir.'], ['Astım', 'Örnek karar C', 'Ağır: uzman hekim raporu istenir.']]).concat(O.SATIRLAR.slice(7, 12));
const D_CIFT = { ad: 'Ornek Kriterler (ayni baslik).pdf', b: buf(O.tabloBelgesi({ satir: CIFT }).buf) };
const D_TARAMA = { ad: 'Taranmis.pdf', b: buf(O.taramaBelgesi()) }, D_SIFRELI = { ad: 'Sifre isteyen.pdf', b: buf(SF.sifreIster) }, D_KORUMA = { ad: 'Taninmayan koruma.pdf', b: buf(O.tabloBelgesi({ ek: { sifreli: true } }).buf) };
const D_KISITLI = { ad: 'Kisitli (AES-256).pdf', b: buf(SF.korumali[4][1]) }, D_KISITLI2 = { ad: 'Kisitli (RC4).pdf', b: buf(SF.korumali[1][1]) };
const D_DEGIL = { ad: 'Liste.pdf', b: Buffer.from('PK\x03\x04 bu dosya bir PDF değil', 'latin1') };
const D_BOS = (() => { const d = new O.MiniPdf(); d.sayfa(); return { ad: 'Bos.pdf', b: buf(d.bitir()) }; })();
const D_BASKA = (() => { const d = new O.MiniPdf(); d.sayfa(); d.yazi(60, 90, 'Toplantı notları', { boy: 14, kalin: true }); d.yazi(60, 120, 'Gündem: haftalık plan ve araç durumu.'); return { ad: 'Toplanti notlari.pdf', b: buf(d.bitir()) }; })();
const satir = (b) => O.SATIRLAR.filter((r) => r[0] === b)[0], bekl = (b) => T.beklenen.filter((e) => e.b === b)[0];
const PAYLASILAN = { 'Paylasilan kriterler.pdf': D_TABLO.b, 'Toplanti notlari.pdf': D_BASKA.b };
// Chromium’un “PDF olarak kaydet” çıktısı için sayfa (aynı uydurma içerik, kenarlıklı tablo)
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const YAZDIR = '<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>body{font:10pt Arial,Helvetica,sans-serif;margin:0}h1{font-size:15pt}table{border-collapse:collapse;width:100%}thead{display:table-header-group}' +
  'th,td{border:1px solid #333;padding:4px 6px;vertical-align:top;text-align:left}tr{break-inside:avoid}td:first-child{width:26%;font-weight:bold}td:nth-child(2){width:20%}</style></head><body><h1>' + esc(O.UNVAN) + '</h1><p>' + esc(O.GIRIS) + '</p><table><thead><tr>' +
  O.BASLIK.map((x) => '<th>' + esc(x) + '</th>').join('') + '</tr></thead><tbody>' + O.SATIRLAR.map((r) => '<tr>' + r.map((x) => '<td>' + esc(x) + '</td>').join('') + '</tr>').join('') + '</tbody></table></body></html>';

function sunucu() {
  return http.createServer((q, r) => {
    let u = decodeURIComponent(q.url.split('?')[0]);
    if (u === '/') u = '/index.html';
    if (u.indexOf('/paylasilan/') === 0) {   // Android’de paylaşılan dosyanın okunduğu adres
      const d = PAYLASILAN[u.slice(12)]; if (!d) { r.statusCode = 404; return r.end(); }
      r.setHeader('content-type', 'application/pdf'); return r.end(d);
    }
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
const KOPRU = (masaustu) => {
  window.__dosya = []; window.__pano = [];
  const b = {
    appVersion: () => (masaustu ? '1.0.87' : '1.0.119'), hasOutlook: () => false, sonHata: () => '', copyText: (t) => { window.__pano.push(t); }, shareText: () => {}, shareWhatsApp: () => {}, shareEmail: () => {},
    shareFile: (x, ad, tip) => { window.__dosya.push({ b64: x, ad: ad, tip: tip, paylas: true }); },
    saveFile: (x, ad) => { window.__dosya.push({ b64: x, ad: ad }); setTimeout(() => window.onNativeFileSaved && window.onNativeFileSaved(true), 10); },
    ayarAc: () => {}, toast: () => {}, whatsappUygulamalari: () => '[]', panoOku: () => '', ocrSec: () => true, bildirimIzniIste: () => {},
    hatirlatmaKur: () => {}, hatirlatmaDurum: () => '{}', hatirlatmaDene: () => {}, giBildirimKur: () => {}, giBildirimDurum: () => '{}'
  };
  if (masaustu) { b.otoYedekYaz = (ad) => JSON.stringify({ ok: true, yol: ad, klasor: 'C:\\Belgeler', boyut: 1, sayi: 1, sha: 'deneme' }); b.otoYedekKlasorAc = () => true; b.sayfaHatasi = () => true; }
  window.AndroidBridge = b;
};
// cihazda saklanan belge kaydı (ikili içerik yerine boyutu)
const SAKLANAN = async () => {
  const db = await new Promise((res, rej) => { const r = indexedDB.open('donorTakip', 1); r.onupgradeneeded = () => r.result.createObjectStore('dosya'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const o = await new Promise((res) => { const out = { anahtar: [], kriter: null }, c = db.transaction('dosya').objectStore('dosya').openCursor();
    c.onsuccess = () => { const x = c.result; if (!x) return res(out); out.anahtar.push(String(x.key));
      if (/kriter/.test(String(x.key))) { const v = x.value; out.kriter = { ad: v.ad, boyut: v.boyut, pdf: v.pdf && v.pdf.byteLength, madde: v.belge && v.belge.madde.length, duzen: v.duzen, okuyucu: v.okuyucu, v: v.v }; }
      x.continue(); }; });
  db.close();
  return o;
};

let gecen = 0; const hata = [];
function denet(ad, kosul, ayrinti) {
  if (kosul) { gecen++; console.log('  ✓ ' + ad); } else { hata.push(ad); console.log('  ✗ ' + ad + (ayrinti !== undefined ? ' → ' + (typeof ayrinti === 'string' ? ayrinti : JSON.stringify(ayrinti)) : '')); }
}
const bos = (t) => String(t).replace(/\s+/g, ' ').trim();

(async () => {
  const srv = sunucu(); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const TABAN = 'http://127.0.0.1:' + srv.address().port + '/index.html?today=' + BUGUN;
  const br = await chromium.launch(process.env.DT_CHROME ? { executablePath: process.env.DT_CHROME } : {});
  const sayfaHata = [];
  const baglam = async (masaustu) => {
    const ctx = await br.newContext(masaustu ? { viewport: { width: 1366, height: 820 }, locale: 'tr-TR' } : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'tr-TR' });
    await ctx.addInitScript(KOPRU, masaustu);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => sayfaHata.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/favicon|ERR_FILE_NOT_FOUND|Failed to load resource/.test(m.text())) sayfaHata.push(m.text()); });
    await p.goto(TABAN + (masaustu ? '&pc=1' : ''));
    await p.waitForFunction(() => window.DTApp && document.querySelector('#view').children.length);
    return { ctx, p };
  };
  const bekle = (p, ms) => p.waitForTimeout(ms);
  const git = async (p, h) => { await p.evaluate((x) => { location.hash = x; }, h); await bekle(p, 400); };
  const yenidenAc = async (p, h) => { await p.evaluate((x) => { location.hash = x || '#/'; location.reload(); }, h); await p.waitForFunction(() => window.DTApp && document.querySelector('#view').children.length); await bekle(p, 700); };
  const metin = (p, s) => p.evaluate((q) => { const e = document.querySelector(q); return e ? e.innerText : ''; }, s || '#view');
  const sonToast = (p) => p.evaluate(() => (document.querySelector('#toast') || {}).textContent || '');
  const ekran = async (p, ad, tam) => { if (EKRAN) { fs.mkdirSync(EKRAN, { recursive: true }); await bekle(p, 250); await p.screenshot({ path: path.join(EKRAN, ad + '.png'), fullPage: !!tam }); } };
  const rolKur = async (p, r) => { await p.evaluate(async (o) => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('donorTakip.gecmisAktarim', '1'); if (o.rol) localStorage.setItem('donorTakip.rol', o.rol);
    await new Promise((res) => { const q = indexedDB.deleteDatabase('donorTakip'); q.onsuccess = q.onerror = q.onblocked = () => res(); }); }, { rol: r }); await yenidenAc(p, '#/'); };
  const rolDegis = async (p, r, h) => { await p.evaluate((x) => { if (x) localStorage.setItem('donorTakip.rol', x); else localStorage.removeItem('donorTakip.rol'); }, r); await yenidenAc(p, h || '#/'); };
  const pencere = (p) => p.evaluate(() => { const s = document.querySelector('#sheet'); return s && !s.hidden ? s.innerText : ''; });
  const pencereKapat = async (p) => { await p.click('#sheet .btn[data-act=closeSheet]'); await bekle(p, 250); };
  // düğmeyle PDF seçer; pencere (onay ya da ret) açılana kadar bekler
  const dosyaSec = async (p, secici, d) => { const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click(secici)]); await fc.setFiles({ name: d.ad, mimeType: 'application/pdf', buffer: d.b });
    await p.waitForFunction(() => { const s = document.querySelector('#sheet'); return s && !s.hidden && s.innerText.length > 40; }, null, { timeout: 60000 }); await bekle(p, 250); };
  const kaydet = async (p) => { await p.click('#krKaydet'); await p.waitForFunction(() => /Belge kaydedildi/.test((document.querySelector('#toast') || {}).textContent || ''), null, { timeout: 30000 }); await bekle(p, 500); };
  const durum = (p) => p.evaluate(() => window.DTApp.kriter());
  const ara = async (p, q) => { await p.fill('#krq', q); await bekle(p, 320); };
  // sonuç kartları: başlık, sayfa, açık mı, işaretli kelimeler, sütun adlarıyla gövde
  const kartlar = (p) => p.evaluate(() => Array.from(document.querySelectorAll('#krsonuc .krm')).map((k) => ({
    b: (k.querySelector('.krt') || {}).innerText || '', s: (k.querySelector('.krs') || {}).innerText || '', acik: k.classList.contains('acik'), en: !!k.querySelector('.kren'), g: (k.querySelector('.krg') || {}).innerText || '',
    isaret: Array.from(k.querySelectorAll('mark')).map((m) => m.textContent), ad: Array.from(k.querySelectorAll('.krgov .krad')).map((x) => x.textContent), v: Array.from(k.querySelectorAll('.krgov .krv')).map((x) => x.innerText.replace(/\s+/g, ' ').trim()),
    kisa: (k.querySelector('.krkisa') || {}).innerText || '' })));
  const ozet = (p) => metin(p, '#krsonuc .krozet');
  const basliklar = (p) => p.evaluate(() => Array.from(document.querySelectorAll('#krsonuc .krliste .krsatir')).map((x) => x.querySelector('.krsb2').textContent));
  const baslikEk = (p) => p.evaluate(() => Array.from(document.querySelectorAll('#krsonuc .krliste .krsatir')).map((x) => [x.querySelector('.krsb2').textContent, (x.querySelector('.krek') || {}).textContent || '']));

  try {
    /* ============ A. Bölge · düğme, boş durum, yükleme ============ */
    console.log('A. Bölge (Birim Yöneticisi, telefon) · düğme ve belgenin yüklenmesi');
    const K = await baglam(false), p = K.p;
    await rolKur(p, '');
    await git(p, '#/g/eslesme');
    const kart = await p.evaluate(() => Array.from(document.querySelectorAll('.gcards .gcard')).map((b) => { const r = b.getBoundingClientRect(); return { h: b.dataset.h, ad: b.querySelector('.ct').textContent, alt: b.querySelector('.cs').textContent, x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), yuk: Math.round(r.height) }; }));
    const k0 = kart.filter((k) => k.h === '/es/kayitlar')[0], kk = kart.filter((k) => k.h === '/es/kriter')[0];
    denet('Eşleşme sayfasında “' + AD + '” düğmesi var', !!kk && kk.ad === AD && /belgede arayın/.test(kk.alt), kart.map((k) => k.h));
    denet('düğme “Eşleşme Kayıtları”nın tam altında (aynı sütun, bir alt sıra)', !!k0 && !!kk && kart[0].h === '/es/kayitlar' && kk.x === k0.x && kk.w === k0.w && kk.y >= k0.y + k0.yuk && kk.y - (k0.y + k0.yuk) < 30 && !kart.some((k) => k.x === k0.x && k.y > k0.y && k.y < kk.y), [k0, kk]);
    await ekran(p, 'kr-01-eslesme');
    await p.click('.gcard[data-h="/es/kriter"]'); await bekle(p, 500);
    const bosSayfa = await metin(p);
    denet('belge yokken: ne yükleneceği, nerede saklandığı ve nereden bulunacağı yazar', (await p.evaluate(() => location.hash)) === '#/es/kriter' && /Belgeyi yükleyin/.test(bosSayfa) && /bu cihazda saklanır/.test(bosSayfa) && /internetsiz/.test(bosSayfa) && /turkok\.saglik\.gov\.tr/.test(bosSayfa) && !!(await p.$('[data-act=krSec]')) && !(await p.$('#krq')), bosSayfa.slice(0, 300));
    denet('sayfa Eşleşme sekmelerinde seçili', await p.evaluate(() => { const b = document.querySelector('.seg button.on'); return !!b && b.dataset.h === '/es/kriter'; }));
    await ekran(p, 'kr-02-bos');
    // geri çevrilen dosyalar
    const RET = [[D_DEGIL, /Seçilen dosya bir PDF değil/], [D_TARAMA, /taranmış sayfalardan oluşuyor/], [D_SIFRELI, /açılırken şifre istiyor/], [D_KORUMA, /koruması açılamadı/], [D_BOS, /yazı bulunamadı/]];
    for (const [d, re] of RET) {
      await dosyaSec(p, '[data-act=krSec]', d);
      const ret = await pencere(p);
      denet('geri çevrilir · ' + d.ad + ': neden ve ne yapılacağı yazar', /Belge yüklenmedi/.test(ret) && re.test(ret) && ret.indexOf(d.ad) >= 0 && /Cihaza bir şey kaydedilmedi/.test(ret), ret.slice(0, 260));
      if (d === D_TARAMA) await ekran(p, 'kr-03-tarama');
      await pencereKapat(p);
    }
    const s0 = await p.evaluate(SAKLANAN);
    denet('geri çevrilen dosyalardan cihaza hiçbir şey yazılmadı', s0.kriter === null && (await durum(p)).durum === 'yok', s0.anahtar);
    // izinleri kısıtlı (korumalı) ama şifre sorulmadan açılan PDF okunur
    for (const d of [D_KISITLI, D_KISITLI2]) {
      await dosyaSec(p, '[data-act=krSec]', d);
      const ko = await pencere(p);
      denet('korumalı ama şifresiz açılan PDF okunur · ' + d.ad, /Belge okundu/.test(ko) && /tablo satırı 8\)/.test(ko) && new RegExp('Koruma\\s*İzinleri kısıtlı PDF \\(' + (d === D_KISITLI ? 'AES-256' : 'RC4') + '\\); şifre sorulmadan açıldı').test(ko) && /Örnek başlıklar\s*Akne tedavisi/.test(ko), ko.slice(0, 400));
      await pencereKapat(p);
    }
    // yükleme: önce özet, onayla kaydedilir
    await dosyaSec(p, '[data-act=krSec]', D_TABLO);
    const onay = await pencere(p);
    denet('onay penceresi: sayfa, madde, tablo satırı, sütun adları, örnek başlıklar', /Belge okundu/.test(onay) && onay.indexOf(D_TABLO.ad) >= 0 && new RegExp('Sayfa\\s*' + T.sayfa + '\\b').test(onay) && /Madde\s*58 \(tablo satırı 56\)/.test(onay) && onay.indexOf(O.BASLIK.join(' · ')) >= 0 && /Örnek başlıklar\s*Akne tedavisi/.test(onay), onay.slice(0, 420));
    await ekran(p, 'kr-04-onay');
    await pencereKapat(p);
    denet('vazgeçilirse kaydedilmez', (await p.evaluate(SAKLANAN)).kriter === null && (await durum(p)).durum === 'yok');
    await dosyaSec(p, '[data-act=krSec]', D_TABLO); await kaydet(p);
    const d1 = await durum(p), s1 = await p.evaluate(SAKLANAN);
    denet('belge kaydedildi: ' + T.sayfa + ' sayfa, 58 madde, 56 tablo satırı, üç sütun', d1.durum === 'var' && d1.ad === D_TABLO.ad && d1.sayfa === T.sayfa && d1.madde === 58 && d1.satir === 56 && JSON.stringify(d1.sutun) === JSON.stringify(O.BASLIK), d1);
    denet('cihazda tek kayıt: PDF’in kendisi ve okunan maddeler (görünümlerde ortak anahtar)', s1.anahtar.filter((k) => /kriter/.test(k)).join() === 'kriter' && s1.kriter && s1.kriter.pdf === D_TABLO.b.length && s1.kriter.boyut === D_TABLO.b.length && s1.kriter.madde === 59 && s1.kriter.v === 1, s1.kriter);
    const olay = await p.evaluate(async () => (await DTApp.degisiklik()).filter((x) => x.is === 'olay').map((x) => x.kay + ' · ' + ((x.f[0] || [])[2] || '')));
    denet('yükleme Değişiklik Kaydı’na yazıldı (dosya adı, sayfa ve madde sayısı)', olay.indexOf('Kabul ve Ret Kriterleri belgesi yüklendi · ' + D_TABLO.ad + ' · ' + T.sayfa + ' sayfa · 58 madde') >= 0, olay);

    /* ============ B. Arama ============ */
    console.log('B. Arama · başlıklar, sorular, yanıtın gösterimi');
    const ust = await metin(p, '.ghead');
    denet('başlıkta belgenin künyesi; arama kutusu odakta', ust.indexOf(AD) >= 0 && ust.indexOf(T.sayfa + ' sayfa · 58 madde · ' + D_TABLO.ad) >= 0 && await p.evaluate(() => document.activeElement && document.activeElement.id === 'krq'), ust);
    const L0 = await basliklar(p), harf = await p.evaluate(() => Array.from(document.querySelectorAll('.krharf .chip')).map((x) => x.textContent));
    denet('boş kutuda 56 başlık Türkçe sırayla; harf düğmeleri', L0.length === 56 && L0[0] === 'Akne tedavisi' && L0[55] === 'Zona' && L0.indexOf('Çölyak hastalığı') < L0.indexOf('Diş çekimi') && L0.indexOf('Şeker hastalığı (bkz. Diyabet)') > L0.indexOf('Sigara kullanımı') && harf.join('') === 'ABÇDEFGHİKMOPRSŞTUÜVYZ', [L0.length, harf.join('')]);
    await ekran(p, 'kr-05-basliklar');
    await p.click('.krharf .chip:has-text("H")'); await bekle(p, 200);
    const LH = await basliklar(p);
    denet('harf düğmesi başlıkları süzer; ikinci dokunuş süzgeci kaldırır', LH.join('|') === 'Hemoroid|Hepatit A|Hepatit B|Hepatit C|Hipertansiyon|Hipotiroidi' && await (async () => { await p.click('.krharf .chip.on'); await bekle(p, 200); return (await basliklar(p)).length === 56; })(), LH);
    await p.click('.krsatir:has-text("Gebelik")'); await bekle(p, 300);
    const mp = await pencere(p), rG = satir('Gebelik');
    denet('başlığa dokununca madde açılır: sütun adlarıyla belgenin metni ve sayfası', bos(mp).indexOf('Gebelik') === 0 && bos(mp).indexOf('s. ' + bekl('Gebelik').s) > 0 && bos(mp).indexOf('Karar ' + rG[1]) > 0 && bos(mp).indexOf('Açıklama ' + rG[2]) > 0 && /Sayfayı göster/.test(mp) && /Kopyala/.test(mp), bos(mp).slice(0, 300));
    await pencereKapat(p);
    // tam arama
    await ara(p, 'tansiyon');
    const rH = satir('Hipertansiyon'), eH = bekl('Hipertansiyon'), kH = await kartlar(p), oH = await ozet(p);
    denet('“tansiyon” → Hipertansiyon: en ilgili bölüm açık, sütun adlarıyla belgenin kendi metni, sayfa numarası', kH.length === 1 && kH[0].b === 'Hipertansiyon' && kH[0].acik && kH[0].en && kH[0].s === 's. ' + eH.s && kH[0].ad.join('|') === 'Karar|Açıklama' && kH[0].v[0] === rH[1] && kH[0].v[1] === rH[2], kH);
    denet('aranan kelime işaretli; birlikte aranan terim söylenir', kH[0].isaret.join('|') === 'Hipertansiyon' && /1 bölüm/.test(oH) && /“hipertansiyon” olarak da arandı/.test(oH) && await p.evaluate(() => !document.querySelector('#krsil').hidden), [kH[0].isaret, oH]);
    await ekran(p, 'kr-06-sonuc');
    for (const [q, b] of [['tansiyonu', 'Hipertansiyon'], ['TANSİYONLU', 'Hipertansiyon'], ['hipertansyon', 'Hipertansiyon'], ['hamile', 'Gebelik'], ['dövmesi olan', 'Dövme ve piercing'], ['verem', 'Tüberküloz'], ['astim', 'Astım'], ['kansızlık', 'Anemi'], ['böbreği', 'Böbrek taşı'], ['hepatit c taşıyıcısı', 'Hepatit C']]) {
      await ara(p, q); const k = await kartlar(p);
      denet('“' + q + '” → ' + b, k.length >= 1 && k[0].b === b && k[0].acik, k.map((x) => x.b).slice(0, 4));
    }
    await ara(p, 'Şeker hastalığı olan bağışçı olabilir mi?');
    const kS = await kartlar(p), oS = await ozet(p);
    denet('soru cümlesi: “Şeker hastalığı olan bağışçı olabilir mi?” → şeker hastalığı ve diyabet maddeleri', kS.map((x) => x.b).join('|') === 'Şeker hastalığı (bkz. Diyabet)|Diyabet (tip 1)|Diyabet (tip 2)' && kS[0].acik && !kS[1].acik && kS[1].kisa.length > 20 && /3 bölüm/.test(oS) && /“diyabet”/.test(oS), [kS.map((x) => x.b), oS]);
    await ekran(p, 'kr-07-soru');
    // aç-kapa
    await p.locator('#krsonuc .krm').nth(1).locator('.krmb').click(); await bekle(p, 200);
    let kA = await kartlar(p);
    const ikinciAcik = kA[1].acik && !kA[0].acik && kA[1].v[0] === satir('Diyabet (tip 1)')[1];
    await p.locator('#krsonuc .krm').nth(1).locator('.krmb').click(); await bekle(p, 200); kA = await kartlar(p);
    denet('başka sonuca dokununca o açılır, yeniden dokununca kapanır', ikinciAcik && !kA.some((x) => x.acik), kA.map((x) => x.acik));
    // çok sonuç
    await ara(p, 'ilaç');
    const kI = await kartlar(p), daha = await metin(p, '.krdaha');
    await p.click('.krdaha'); await bekle(p, 200);
    const kI2 = await kartlar(p);
    denet('çok sonuçta önce 12 bölüm; “Daha fazla göster” kalanını açar; başlığında geçenler üstte', kI.length === 12 && /Daha fazla göster \(\d+\)/.test(daha) && kI2.length === 12 + +daha.replace(/\D/g, '') && kI2.length >= 14 && /^İlaç kullanımı/.test(kI[0].b) && /^İlaç kullanımı/.test(kI[1].b) && !(await p.$('.krdaha')), [kI.length, daha, kI2.length]);
    // sayfayı göster, kopyala
    await ara(p, 'tansiyon');
    await p.click('#krsonuc .krm.acik [data-act=krSayfa]'); await bekle(p, 350);
    const sp = await p.evaluate(() => ({ h: document.querySelector('#sheet h3').textContent, n: document.querySelectorAll('#sheet .krsm').length, vurgu: (document.querySelector('#krvurgu') || {}).innerText || '', isaret: Array.from(document.querySelectorAll('#krvurgu mark')).map((m) => m.textContent), ilk: Array.from(document.querySelectorAll('#sheet .krsm .krt')).map((x) => x.textContent) }));
    const s3 = T.beklenen.filter((e) => e.s === eH.s || (e.s < eH.s && e.s2 >= eH.s)).map((e) => e.b);
    denet('“Sayfayı göster”: o sayfanın bütün maddeleri, aranan madde işaretli', sp.h === 'Sayfa ' + eH.s + ' / ' + T.sayfa && sp.n === s3.length && sp.ilk.join('|') === s3.join('|') && sp.vurgu.indexOf('Hipertansiyon') === 0 && sp.isaret.join() === 'Hipertansiyon', sp);
    await ekran(p, 'kr-08-sayfa');
    await p.click('#sheet [data-act=krSayfa]:has-text("Sonraki")'); await bekle(p, 300);
    const sp2 = await p.evaluate(() => document.querySelector('#sheet h3').textContent);
    await p.click('#sheet [data-act=krSayfa]:has-text("Önceki")'); await bekle(p, 200); await p.click('#sheet [data-act=krSayfa]:has-text("Önceki")'); await bekle(p, 200);
    denet('sayfalar arasında önceki ve sonraki', sp2 === 'Sayfa ' + (eH.s + 1) + ' / ' + T.sayfa && (await p.evaluate(() => document.querySelector('#sheet h3').textContent)) === 'Sayfa ' + (eH.s - 1) + ' / ' + T.sayfa, sp2);
    await pencereKapat(p);
    await p.click('#krsonuc .krm.acik [data-act=krKopya]'); await bekle(p, 200);
    const pano = await p.evaluate(() => window.__pano[window.__pano.length - 1] || '');
    denet('“Kopyala”: maddenin metni, dosya adı ve sayfasıyla', bos(pano) === bos('Hipertansiyon\nKarar: ' + rH[1] + '\nAçıklama: ' + rH[2] + '\n(' + D_TABLO.ad + ', s. ' + eH.s + ')') && pano.split('\n').length === 4, pano);
    // bir iki harf, bulunamayan, öneri, temizle
    await ara(p, 'he');
    denet('bir iki harf yazılınca o harflerle başlayan başlıklar', (await basliklar(p)).join('|') === 'Hemoroid|Hepatit A|Hepatit B|Hepatit C' && /“he” ile başlayan/.test(await metin(p, '#krsonuc')));
    await ara(p, 'qqqzzz');
    const yok = await metin(p, '#krsonuc');
    denet('belgede olmayan kelime: bulunamadığı söylenir, uydurma yanıt çıkmaz', /ile ilgili bölüm bulunamadı/.test(yok) && (await kartlar(p)).length === 0 && /Başlıklara göz at/.test(yok), yok.slice(0, 200));
    await ara(p, 'zina');
    const oneri = await p.evaluate(() => Array.from(document.querySelectorAll('#krsonuc [data-act=krOneri]')).map((x) => x.textContent));
    await p.click('#krsonuc [data-act=krOneri]'); await bekle(p, 300);
    denet('yakın yazım önerilir; öneriye dokununca o aranır', oneri.join() === 'zona' && (await kartlar(p))[0].b === 'Zona' && (await p.inputValue('#krq')) === 'zona', oneri);
    await p.click('#krsil'); await bekle(p, 250);
    denet('× düğmesi aramayı temizler, başlıklar geri gelir', (await p.inputValue('#krq')) === '' && (await basliklar(p)).length === 56 && await p.evaluate(() => document.querySelector('#krsil').hidden));
    denet('sayfada not: yanıt belgenin metnidir, yorum katılmaz', /belgenin kendi metnidir; uygulama yorum katmaz/.test(await metin(p)));

    /* ============ C. Belge ============ */
    console.log('C. Belge · kalıcılık, değiştirme, paylaşma, kaldırma, paylaşılan PDF');
    await yenidenAc(p, '#/es/kriter'); await p.waitForFunction(() => window.DTApp.kriter().durum !== 'yukleniyor'); await bekle(p, 300);
    await ara(p, 'gebelik');
    denet('uygulama yeniden açılınca belge yerinde, arama çalışır', (await durum(p)).durum === 'var' && (await kartlar(p))[0].b === 'Gebelik');
    await ara(p, '');
    await p.click('[data-act=krBelge]'); await bekle(p, 300);
    const bp = await pencere(p);
    denet('“Belge” penceresi: dosya, boyut, sayfa, madde, sütunlar, hazırlayan program', bos(bp).indexOf('Dosya ' + D_TABLO.ad) >= 0 && /Sayfa\s*5/.test(bp) && /Madde\s*58 \(tablo satırı 56\)/.test(bp) && bp.indexOf(O.BASLIK.join(' · ')) >= 0 && /Hazırlayan program\s*MiniPdf test/.test(bp) && /yalnız bu cihazda durur/.test(bp), bos(bp).slice(0, 400));
    await ekran(p, 'kr-09-belge');
    await p.click('#sheet [data-act=krPaylas]'); await bekle(p, 300);
    const pay = await p.evaluate(() => window.__dosya[window.__dosya.length - 1] || null);
    denet('“PDF’i paylaş”: yüklenen dosyanın kendisi gönderilir (bayt bayt aynı)', !!pay && pay.paylas && pay.ad === D_TABLO.ad && pay.tip === 'application/pdf' && pay.b64 === D_TABLO.b.toString('base64'), pay && [pay.ad, pay.tip, pay.b64.length]);
    // başka belgeyle değiştirme
    await p.click('[data-act=krBelge]'); await bekle(p, 300);
    await dosyaSec(p, '#sheet [data-act=krSec]', D_YAZI);
    const dg = await pencere(p);
    denet('başka PDF seçilince: şimdiki belgenin yerine geçeceği yazar', /Belge okundu/.test(dg) && /Şimdiki belgenin yerine geçer/.test(dg) && dg.indexOf(D_TABLO.ad) >= 0 && /Madde\s*\d+/.test(dg) && !/tablo satırı/.test(dg), dg.slice(0, 400));
    await kaydet(p);
    const d2 = await durum(p);
    await ara(p, 'hamile');
    const kY = await kartlar(p), eG = PR.beklenen.filter((e) => e.b === 'Gebelik')[0];
    denet('düz yazı belgesi: madde başlığı ve metni, sütun adı olmadan', d2.ad === D_YAZI.ad && d2.satir === 0 && d2.sutun === null && d2.sayfa === PR.sayfa && kY[0].b === 'Gebelik' && kY[0].ad.length === 0 && kY[0].v.length === 1 && kY[0].v[0] === bos(eG.m) && kY[0].s === 's. ' + eG.s && kY[0].g === eG.g, [d2, kY[0]]);
    await ekran(p, 'kr-10-duzyazi');
    // bozuk dosya şimdiki belgeye dokunmaz
    await ara(p, ''); await p.click('[data-act=krBelge]'); await bekle(p, 300);
    await dosyaSec(p, '#sheet [data-act=krSec]', D_TARAMA);
    const ret2 = await pencere(p);
    await pencereKapat(p);
    denet('geri çevrilen dosya cihazdaki belgeye dokunmaz', /Cihazdaki belgeye dokunulmadı/.test(ret2) && (await durum(p)).ad === D_YAZI.ad && (await p.evaluate(SAKLANAN)).kriter.ad === D_YAZI.ad, ret2.slice(0, 200));
    // kaldırma
    await p.click('[data-act=krBelge]'); await bekle(p, 300);
    await p.click('#sheet [data-act=krKaldir]'); await bekle(p, 300);
    const ks = await pencere(p);
    await pencereKapat(p);
    const kalmis = (await durum(p)).durum === 'var';
    await p.click('[data-act=krBelge]'); await bekle(p, 300); await p.click('#sheet [data-act=krKaldir]'); await bekle(p, 300); await p.click('#cfOk'); await bekle(p, 500);
    const s3k = await p.evaluate(SAKLANAN);
    const olay2 = await p.evaluate(async () => (await DTApp.degisiklik()).filter((x) => x.is === 'olay').map((x) => x.kay + ' · ' + ((x.f[0] || [])[2] || '')));
    denet('değiştirme ve kaldırma da Değişiklik Kaydı’nda', olay2.filter((x) => /belgesi yüklendi/.test(x)).length === 2 && olay2.indexOf('Kabul ve Ret Kriterleri belgesi kaldırıldı · ' + D_YAZI.ad) >= 0, olay2);
    denet('“Belgeyi kaldır” onay ister; vazgeçilirse durur, onaylanırsa cihazdan silinir', /Belge kaldırılsın mı\?/.test(ks) && /Kayıtlarınıza dokunulmaz/.test(ks) && kalmis && (await durum(p)).durum === 'yok' && s3k.kriter === null && s3k.anahtar.every((k) => !/kriter/.test(k)) && /Belgeyi yükleyin/.test(await metin(p)), [ks.slice(0, 120), s3k.anahtar]);
    // uygulamaya paylaşılan PDF
    await git(p, '#/');
    await p.evaluate(() => window.receiveSharedFile('Toplanti notlari.pdf', 'application/pdf')); await bekle(p, 1500);
    const t1 = await sonToast(p);
    denet('paylaşılan PDF kriter belgesine benzemiyorsa önerilmez (eski ileti)', (await pencere(p)) === '' && /PDF/.test(t1) && (await durum(p)).durum === 'yok', t1);
    await p.evaluate(() => window.receiveSharedFile('Paylasilan kriterler.pdf', 'application/pdf'));
    await p.waitForFunction(() => { const s = document.querySelector('#sheet'); return s && !s.hidden && s.innerText.length > 40; }, null, { timeout: 30000 }); await bekle(p, 250);
    const po = await pencere(p);
    await kaydet(p);
    denet('paylaşılan PDF kriter belgesine benziyorsa yüklemesi önerilir; kaydedince sayfası açılır', /Organizasyon Talebi formu değil; kabul ve ret kriterleri belgesine benziyor/.test(po) && /Madde\s*58/.test(po) && (await p.evaluate(() => location.hash)) === '#/es/kriter' && (await durum(p)).ad === 'Paylasilan kriterler.pdf', po.slice(0, 200));

    /* ============ D. Roller ============ */
    console.log('D. Roller · Personel, Koordinasyon, öbür birimler');
    await rolDegis(p, 'personel', '#/g/eslesme');
    const pk = await p.evaluate(() => Array.from(document.querySelectorAll('.gcards .gcard')).map((b) => b.dataset.h));
    await p.click('.gcard[data-h="/es/kriter"]'); await bekle(p, 600);
    await ara(p, 'dövme');
    denet('Personel: düğme Eşleşme’de, sayfa açık, aynı belgede arar', pk.indexOf('/es/kriter') >= 0 && (await kartlar(p))[0].b === 'Dövme ve piercing' && !/görünümünde kapalı/.test(await metin(p)), pk);
    await ara(p, ''); await p.click('[data-act=krBelge]'); await bekle(p, 300);
    denet('Personel: belgeyi değiştirebilir (her cihaz kendi belgesini yükler)', !!(await p.$('#sheet [data-act=krSec]')) && !!(await p.$('#sheet [data-act=krPaylas]')));
    await pencereKapat(p);
    await rolDegis(p, 'koordinasyon', '#/kt/es');
    await p.waitForFunction(() => document.querySelector('.kisg .gcard'), null, { timeout: 20000 }); await bekle(p, 300);
    const km = await p.evaluate(() => ({ kart: Array.from(document.querySelectorAll('.kisg .gcard')).map((b) => b.dataset.h + ' ' + b.querySelector('.ct').textContent), seg: Array.from(document.querySelectorAll('.seg.sub button')).map((x) => x.textContent.replace(/\d+$/, '').trim()), bolum: Array.from(document.querySelectorAll('.sec-title')).map((x) => x.textContent) }));
    denet('Koordinasyon · Eşleşme masası: “Kaynak belge” başlığında düğme ve “Kriterler” sekmesi', km.kart.indexOf('/kt/es/kriter ' + AD) >= 0 && km.seg.indexOf('Kriterler') >= 0 && km.bolum.indexOf('Kaynak belge') >= 0, km);
    await ekran(p, 'kr-11-koor-masa', true);
    await p.click('.kisg .gcard[data-h="/kt/es/kriter"]'); await bekle(p, 600);
    await ara(p, 'astım');
    const kk1 = await kartlar(p), kb = await p.evaluate(() => ({ gt: document.querySelector('.ghead .gt').textContent, on: (document.querySelector('.seg.sub button.on') || {}).textContent, hash: location.hash }));
    denet('Koordinasyon: sayfa masanın sekmeleriyle açılır; belge cihazda ortak (bölge görünümünde yüklenen belge)', kb.hash === '#/kt/es/kriter' && kb.gt === AD.toLocaleUpperCase('tr-TR') && kb.on === 'Kriterler' && (await durum(p)).ad === 'Paylasilan kriterler.pdf' && kk1[0].b === 'Astım' && kk1[0].ad.join('|') === 'Karar|Açıklama', [kb, kk1[0]]);
    await ekran(p, 'kr-12-koor-sayfa');
    // Koordinasyon’da değiştirme: kaydedince aynı sayfada kalır
    await ara(p, ''); await p.click('[data-act=krBelge]'); await bekle(p, 300);
    await dosyaSec(p, '#sheet [data-act=krSec]', D_GRUP); await kaydet(p);
    await ara(p, 'solunum');
    const kg = await kartlar(p);
    denet('bölümlü tablo: bölüm adıyla arama o bölümün maddelerini getirir, bölüm maddede yazar', (await p.evaluate(() => location.hash)) === '#/kt/es/kriter' && (await durum(p)).ad === D_GRUP.ad && /12 bölüm/.test(await ozet(p)) && kg.length === 12 && kg.every((x) => x.g === 'Solunum ve alerji') && kg[0].ad.join('|') === 'Karar|Açıklama', [await ozet(p), kg.map((x) => x.g)]);
    // farklı düzende tablolar: her madde kendi tablosunun sütun adlarıyla
    await ara(p, ''); await p.click('[data-act=krBelge]'); await bekle(p, 300);
    await dosyaSec(p, '#sheet [data-act=krSec]', D_COK);
    const co2 = await pencere(p);
    await kaydet(p);
    await ara(p, 'nabız'); const kN = (await kartlar(p))[0];
    await p.click('#krsonuc .krm.acik [data-act=krKopya]'); await bekle(p, 200);
    const panoN = await p.evaluate(() => window.__pano[window.__pano.length - 1] || '');
    await ara(p, 'kanser'); const kK = (await kartlar(p))[0];
    await ara(p, 'onam formu'); const kO = (await kartlar(p))[0];
    denet('dört ayrı düzende tablo: özet ana tablodan, öbür tablolar sayılır', /Sütunlar\s*Durum · Bekleme süresi · Açıklama \(ve 3 tablo daha\)/.test(co2) && /Madde\s*45 \(tablo satırı 43\)/.test(co2), co2.slice(0, 300));
    denet('her madde kendi tablosunun sütun adlarıyla okunur (ölçüm, gerekçe, belge tabloları)', !!kN && kN.b === 'Nabız (örnek)' && kN.ad.join('|') === 'En az|En çok|Birim' && kN.v.join('|') === '22|88|atım' && kN.g === '3. Ölçüm sınırları' &&
      !!kK && kK.b === 'Kanser' && kK.ad.join('|') === 'Gerekçe' && kK.g === '2. Kalıcı durumlar' && !!kO && kO.b === 'Örnek onam formu' && kO.ad.join('|') === 'Kimden|Geçerlilik' && kO.v.join('|') === 'Bağışçı|Süresiz', [kN, kK, kO]);
    denet('kopyalanan metinde de kendi sütun adları', bos(panoN) === bos('Nabız (örnek)\nEn az: 22\nEn çok: 88\nBirim: atım\n(' + D_COK.ad + ', s. ' + TC.tablo[2].s[1] + ')'), panoN);
    // aynı başlık birden çok satırda
    await ara(p, ''); await p.click('[data-act=krBelge]'); await bekle(p, 300);
    await dosyaSec(p, '#sheet [data-act=krSec]', D_CIFT); await kaydet(p);
    const LE = await baslikEk(p), as = LE.filter((x) => x[0] === 'Astım');
    await ara(p, 'astım'); const kAs = await kartlar(p);
    denet('aynı başlık birden çok satırdaysa listede altına maddenin başı yazılır; aramada hepsi gelir', as.length === 3 && as.every((x) => /^Örnek karar [ABC]/.test(x[1])) && as.map((x) => x[1].split(' · ')[1].split(':')[0]).sort().join() === 'Ağır,Hafif,Orta' && LE.filter((x) => x[0] !== 'Astım').every((x) => x[1] === '') && kAs.length === 3 && kAs.every((x) => x.b === 'Astım'), [as, kAs.map((x) => x.b)]);
    await ekran(p, 'kr-12b-ayni-baslik');
    await git(p, '#/es/kriter');
    denet('Koordinasyon’da bölge yolu kapalı (sayfa masadadır)', /görünümünde kapalı/.test(await metin(p)) && !(await p.$('#krq')));
    await rolDegis(p, 'koor-mih', '#/kt/es/kriter');
    const mih = await metin(p);
    await rolDegis(p, 'koor-es', '#/kt/es/kriter'); await bekle(p, 400);
    denet('Mihmandarlık birimine kapalı; Eşleşme birimine açık', /görünümünde kapalı/.test(mih) && !!(await p.$('#krq')) && (await durum(p)).durum === 'var', mih.slice(0, 120));
    await rolDegis(p, 'genel', '#/kt/es/kriter');
    denet('Genel Müdürlük görünümünde yok', !(await p.$('#krq')));
    await K.ctx.close();

    /* ============ E. Başka programın ürettiği PDF ============ */
    console.log('E. Chromium’un ürettiği PDF (PDF olarak kaydet)');
    const M = await baglam(true), m = M.p;
    const yz = await M.ctx.newPage();
    await yz.setContent(YAZDIR);
    const D_CHROME = { ad: 'Chromium ciktisi.pdf', b: await yz.pdf({ format: 'A4', printBackground: true, margin: { top: '14mm', bottom: '14mm', left: '12mm', right: '12mm' } }) };
    await yz.close();
    await rolKur(m, '');

    /* ============ F. Bilgisayar ============ */
    const menu = await m.evaluate(() => Array.from(document.querySelectorAll('.dt-menu a[data-yol^="/es/"]')).map((x) => x.dataset.yol + ' ' + x.textContent.trim()));
    const im = menu.findIndex((x) => x.indexOf('/es/kriter ') === 0);
    denet('bilgisayar: sol menüde Eşleşme’nin altında, Eşleşme Kayıtları’ndan sonra', im > 0 && menu[im] === '/es/kriter ' + AD && menu.findIndex((x) => x.indexOf('/es/kayitlar ') === 0) < im, menu.slice(0, 6));
    await m.fill('#dt-ara', 'kriter'); await bekle(m, 300);
    const bul = await m.evaluate(() => Array.from(document.querySelectorAll('.dt-sonuc .dt-bul')).map((x) => x.getAttribute('href') + ' ' + x.innerText.replace(/\s+/g, ' ')));
    await m.fill('#dt-ara', 'kabul ret'); await bekle(m, 300);
    const bul2 = await m.evaluate(() => Array.from(document.querySelectorAll('.dt-sonuc .dt-bul')).map((x) => x.getAttribute('href')));
    await m.fill('#dt-ara', '');
    denet('bilgisayar: sayfa aramasında “kriter” ve “kabul ret” sayfayı bulur', bul.some((x) => x.indexOf('#/es/kriter ' + AD) === 0) && bul2.indexOf('#/es/kriter') >= 0 && !bul.some((x) => /\/kt\/es\/kriter/.test(x)), [bul, bul2]);
    await git(m, '#/es/kriter'); await bekle(m, 300);
    await dosyaSec(m, '#view [data-act=krSec]', D_CHROME);
    const co = await pencere(m);
    await kaydet(m);
    const dc = await durum(m);
    denet('Chromium çıktısı okunur: 56 tablo satırı, üç sütun adı, birden çok sayfa', dc.durum === 'var' && dc.satir === 56 && JSON.stringify(dc.sutun) === JSON.stringify(O.BASLIK) && dc.sayfa >= 2 && /Hazırlayan program|Madde/.test(co), [dc, co.slice(0, 200)]);
    const LC = await basliklar(m);
    denet('Chromium çıktısı: 56 başlığın tamamı belgedeki yazımıyla', LC.length === 56 && O.SATIRLAR.every((r) => LC.indexOf(r[0]) >= 0), LC.length);
    let tamam = 0; const eksik = [];
    for (const r of O.SATIRLAR.filter((x, i) => i % 5 === 0)) { await ara(m, r[0]); const k = (await kartlar(m))[0]; if (k && k.b === r[0] && k.v[0] === r[1] && k.v[1] === r[2]) tamam++; else eksik.push([r[0], k && k.b, k && k.v]); }
    denet('Chromium çıktısı: aranan her madde kendi satırının metniyle gelir (12 örnek)', tamam === 12, eksik.slice(0, 2));
    await ara(m, 'şeker hastalığı');
    const kc = await kartlar(m);
    denet('bilgisayar: arama ve yanıt', kc.map((x) => x.b).join('|') === 'Şeker hastalığı (bkz. Diyabet)|Diyabet (tip 1)|Diyabet (tip 2)' && kc[0].acik && /^s\. \d+$/.test(kc[0].s), kc.map((x) => x.b));
    await ekran(m, 'kr-13-bilgisayar');
    // Windows programının öz testindeki “belge araması” adımı (masaustu/oztest.js) sayfada aynı sonucu veriyor mu: adım yalnız derlenen
    // programda çalıştığı için burada da çalıştırılır (ifade o dosyadan alınır; beklenen değerler oradakiyle aynıdır)
    // (Windows’ta dosya CRLF satır sonlarıyla gelir: ifade satır sonundan bağımsız aranır)
    const ozt = fs.readFileSync(path.join(KOK, 'masaustu/oztest.js'), 'utf8'), ifade = /const krK = JSON\.parse\(await js\(([\s\S]*?)\)\);\r?\n\s*adim\('belge araması/.exec(ozt);
    let krK = { yok: 'ifade bulunamadı' };
    if (ifade) krK = JSON.parse(await m.evaluate(new Function('return ' + ifade[1])()));
    denet('Windows öz testindeki belge araması adımı sayfada geçiyor', !krK.yok && krK.madde === 3 && krK.ilk === 'Dovme' && krK.md5 === '900150983cd24fb0d6963f7d28e17f72' && krK.sha === 'cb00753f45a35e8b' && krK.sayfa === 'function' &&
      /krK\.madde === 3 && krK\.ilk === 'Dovme' && krK\.md5 === '900150983cd24fb0d6963f7d28e17f72' && krK\.sha === 'cb00753f45a35e8b' && krK\.sayfa === 'function'/.test(ozt), krK);
    await rolDegis(m, 'koordinasyon', '#/');
    await m.fill('#dt-ara', 'kriter'); await bekle(m, 300);
    const bulK = await m.evaluate(() => Array.from(document.querySelectorAll('.dt-sonuc .dt-bul')).map((x) => x.getAttribute('href')));
    await m.fill('#dt-ara', '');
    denet('bilgisayar · Koordinasyon: sayfa aramasında masadaki sayfa', bulK.indexOf('#/kt/es/kriter') >= 0 && bulK.indexOf('#/es/kriter') < 0, bulK);
    await M.ctx.close();

    console.log('SONUÇ: ' + gecen + ' denetim geçti' + (hata.length ? ', ' + hata.length + ' denetim geçmedi' : ''));
    if (sayfaHata.length) console.log('SAYFA HATALARI:\n  ' + sayfaHata.slice(0, 10).join('\n  '));
  } catch (e) {
    console.log('TEST DURDU: ' + (e && e.stack || e)); hata.push('test durdu');
    if (sayfaHata.length) console.log('SAYFA HATALARI:\n  ' + sayfaHata.slice(0, 10).join('\n  '));
  }
  await br.close(); srv.close();
  process.exit(hata.length || sayfaHata.length ? 1 : 0);
})();
