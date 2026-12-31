'use strict';
/*
 * Koordinasyon · Mihmandarlık › Kurye Belgesi sayfasının uçtan uca testi (gerçek tarayıcı, Chromium). Çalışma kitapları testin içinde üretilir
 * (tests/kurye-belge-ornek.js: uydurma şehirler, kişiler, numaralar, resimler; gerçek kitap yok). İşlemler ekrandaki düğmelerle yapılır.
 *
 *  A. Mihmandarlık rolü (telefon): masadaki düğme ve sekme; boş durum; iş listesi olmayan kitap geri çevrilir, cihaza yazılmaz; kitap onayla
 *     kaynak olur (PNG logo ve fotoğraf tarayıcıda JPEG’e çevrilir).
 *  B. Liste: haftanın taşımaları, hazır / eksik / kuryesiz; arama; hafta değiştirme.
 *  C. Belge: önizleme, PDF (okunarak denetlenir); aktarma adayı seçme; rehberde olmayan güzergâhın saatini bir kez girip cihazdaki rehbere
 *     ekleme; kurye seçme; hatalı kimlik numarası kaydedilmez; düzeltmeleri kaldırma; hazır belgelerin tek PDF’i.
 *  D. Kalıcılık ve gizlilik: yeniden açılışta kaynak ve düzeltmeler durur; kitap yenilenince düzeltmeler korunur; kimlik numarası kaynağın
 *     dışında hiçbir kayda (olay kaydı, durum, yerel depo) yazılmaz.
 *  E. Uygulamadaki iş emri tablosu: kurye ve tarih atamadan; atama ekranından belgeye; atama yapılınca belge hazır olur; iki kuryede devir
 *     teslim; kitap Mihmandarlık’ın dosya düğmesinden seçilse de tanınır.
 *  F. Roller: Eşleşme birimine ve bölgeye kapalı. G. Bilgisayar.
 *
 * Çalıştırma: npm i playwright && npx playwright install chromium; node tests/kurye-belge-arayuz.test.js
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
const TIP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff': 'font/woff', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.json': 'application/json' };
const BUGUN = '2026-12-28', EKRAN = process.env.DT_EKRAN || '';

// uydurma kitaplar ve üretilen PDF’i okumak için uygulamanın kendi okuyucusu
globalThis.window = globalThis;
['defaults', 'logic', 'tckn', 'xlsx-io', 'gm', 'pdf-sifre', 'pdf-oku'].forEach((f) => require(path.join(WWW, 'js', f + '.js')));
const DT = globalThis.DT, X = globalThis.XLSXIO, PDFOku = globalThis.PDFOku;
const O = require('./kurye-belge-ornek.js')(DT, X, globalThis.GM.BOLGE[1].ad), V = O.V;
const buf = (u8) => Buffer.from(u8.buffer, u8.byteOffset, u8.byteLength);
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', XLSM = 'application/vnd.ms-excel.sheet.macroenabled.12';
const D_KITAP = { name: 'Ornek Organizasyon Talebi.xlsx', mimeType: XLSX, buffer: buf(O.kitap) }, D_BOS = { name: 'Is listesi yok.xlsx', mimeType: XLSX, buffer: buf(O.kitapBos) }, D_MIH = { name: 'Ornek Urun Tasima.xlsx', mimeType: XLSX, buffer: buf(O.mih) };

function sunucu() {
  return http.createServer((q, r) => {
    let u = decodeURIComponent(q.url.split('?')[0]);
    if (u === '/') u = '/index.html';
    if (u.indexOf('/paylasilan/') === 0) { r.setHeader('content-type', XLSM); return r.end(buf(O.kitap)); }   // Android’de paylaşılan (“Birlikte aç”) dosyanın okunduğu adres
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
    appVersion: () => (masaustu ? '1.0.87' : '1.0.122'), hasOutlook: () => false, sonHata: () => '', copyText: (t) => { window.__pano.push(t); }, shareText: () => {}, shareWhatsApp: () => {}, shareEmail: () => {},
    shareFile: (x, ad, tip) => { window.__dosya.push({ b64: x, ad: ad, tip: tip, paylas: true }); },
    saveFile: (x, ad) => { window.__dosya.push({ b64: x, ad: ad }); setTimeout(() => window.onNativeFileSaved && window.onNativeFileSaved(true), 10); },
    ayarAc: () => {}, toast: () => {}, whatsappUygulamalari: () => '[]', panoOku: () => '', ocrSec: () => true, bildirimIzniIste: () => {},
    hatirlatmaKur: () => {}, hatirlatmaDurum: () => '{}', hatirlatmaDene: () => {}, giBildirimKur: () => {}, giBildirimDurum: () => '{}'
  };
  if (masaustu) { b.otoYedekYaz = (ad) => JSON.stringify({ ok: true, yol: ad, klasor: 'C:\\Belgeler', boyut: 1, sayi: 1, sha: 'deneme' }); b.otoYedekKlasorAc = () => true; b.sayfaHatasi = () => true; }
  window.AndroidBridge = b;
};
// cihazdaki depo: anahtarlar; kaynağın özeti; kaynak dışındaki bütün kayıtların yazısı (kimlik numarası aranır)
const DEPO = async () => {
  const db = await new Promise((res, rej) => { const r = indexedDB.open('donorTakip', 1); r.onupgradeneeded = () => r.result.createObjectStore('dosya'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const o = await new Promise((res) => { const out = { anahtar: [], kaynak: null, duz: null, baska: '' }, c = db.transaction('dosya').objectStore('dosya').openCursor();
    c.onsuccess = () => { const x = c.result; if (!x) return res(out); const k = String(x.key); out.anahtar.push(k);
      if (k === 'kuryeBelge') { const v = x.value; out.kaynak = { surum: v.surum, dosya: v.dosya, is: v.is.length, kurye: v.kurye.length, foto: v.kurye.filter((q) => q.foto && q.foto.veri && q.foto.veri.length > 100).length, logo: Object.keys(v.logo).sort().join(','), duz: Object.keys(v.duz || {}).length }; }
      else if (k === 'kuryeBelgeDuz') out.duz = { duz: x.value.duz, ek: x.value.ek ? (x.value.ek.sefer || []).map((s) => s.kod + ' ' + s.kalkis + '-' + s.varis) : [] };
      else { try { out.baska += JSON.stringify(x.value, (a, v) => (v && v.byteLength !== undefined ? undefined : v)) || ''; } catch (e) { /* yazıya çevrilemeyen kayıt */ } }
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
  const git = async (p, h) => { await p.evaluate((x) => { location.hash = x; }, h); await bekle(p, 450); };
  const yenidenAc = async (p, h) => { await p.evaluate((x) => { location.hash = x || '#/'; location.reload(); }, h); await p.waitForFunction(() => window.DTApp && document.querySelector('#view').children.length); await bekle(p, 800); };
  const metin = (p, s) => p.evaluate((q) => { const e = document.querySelector(q); return e ? e.innerText : ''; }, s || '#view');
  const sonToast = (p) => p.evaluate(() => (document.querySelector('#toast') || {}).textContent || '');
  const ekran = async (p, ad, tam) => { if (EKRAN) { fs.mkdirSync(EKRAN, { recursive: true }); await bekle(p, 300); await p.screenshot({ path: path.join(EKRAN, ad + '.png'), fullPage: !!tam }); } };
  const rolKur = async (p, r, h) => { await p.evaluate(async (o) => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('donorTakip.gecmisAktarim', '1'); if (o.rol) localStorage.setItem('donorTakip.rol', o.rol);
    await new Promise((res) => { const q = indexedDB.deleteDatabase('donorTakip'); q.onsuccess = q.onerror = q.onblocked = () => res(); }); }, { rol: r }); await yenidenAc(p, h || '#/'); };
  const rolDegis = async (p, r, h) => { await p.evaluate((x) => { if (x) localStorage.setItem('donorTakip.rol', x); else localStorage.removeItem('donorTakip.rol'); }, r); await yenidenAc(p, h || '#/'); };
  const pencere = (p) => p.evaluate(() => { const s = document.querySelector('#sheet'); return s && !s.hidden ? s.innerText : ''; });
  const pencereKapat = async (p) => { await p.click('#sheet .btn[data-act=closeSheet]'); await bekle(p, 250); };
  const pencereBekle = (p, re) => p.waitForFunction((d) => { const s = document.querySelector('#sheet'); return s && !s.hidden && new RegExp(d).test(s.innerText); }, re, { timeout: 60000 });
  const toastBekle = (p, re) => p.waitForFunction((d) => new RegExp(d).test((document.querySelector('#toast') || {}).textContent || ''), re, { timeout: 30000 });
  const dosyaSec = async (p, secici, d, re) => { const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click(secici)]); await fc.setFiles(d); if (re) { await pencereBekle(p, re); await bekle(p, 250); } };
  const kaynakKaydet = async (p) => { await p.click('#kbKaydet'); await toastBekle(p, 'Kaynak kaydedildi'); await bekle(p, 600); };
  const durum = (p) => p.evaluate(() => window.DTApp.kuryeBelge());
  const satirlar = (p) => p.evaluate(() => Array.from(document.querySelectorAll('#kbliste .item')).map((x) => ({ no: x.querySelector('.name').textContent, d: x.querySelector('.pillx').textContent, alt: Array.from(x.querySelectorAll('.t2')).map((q) => q.textContent) })));
  const belgeAc = async (p, no) => { await git(p, '#/kt/mih/belge/' + no); await p.waitForSelector('.kbon svg', { timeout: 20000 }); await bekle(p, 200); };
  const belgeDurum = (p) => p.evaluate(() => ({ d: (document.querySelector('#view .kth .pillx') || {}).textContent || '', eksik: Array.from(document.querySelectorAll('.kbuy li')).map((x) => x.innerText.trim()), bilgi: Array.from(document.querySelectorAll('.kbbil li')).map((x) => x.textContent),
    resim: document.querySelectorAll('.kbon image').length, barkod: document.querySelectorAll('.kbon path').length, yazi: Array.from(document.querySelectorAll('.kbon text')).map((x) => x.textContent),
    bolum: Array.from(document.querySelectorAll('.kbbol')).map((x) => [x.querySelector('.name').textContent, (x.querySelector('.pillx') || {}).textContent || '', x.querySelector('.t2').textContent]) }));
  // erişilebilirlik (axe-core istemez; arayuz testinde hata sayılan kuralların karşılığı): adsız düğme ve bağlantı, metin karşılığı olmayan
  // görsel, etiketsiz alan, yinelenen kimlik
  const erisim = (p) => p.evaluate(() => {
    const gor = (e) => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && c.display !== 'none'; };
    const ad = (e) => (e.getAttribute('aria-label') || e.getAttribute('title') || (e.getAttribute('aria-labelledby') && (document.getElementById(e.getAttribute('aria-labelledby')) || {}).textContent) || e.textContent || '').trim();
    const kok = [document.getElementById('view'), document.getElementById('sheet')].filter(Boolean), S = [], tanim = (e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && e.className.baseVal == null ? '.' + String(e.className).split(' ')[0] : '');
    kok.forEach((k) => {
      k.querySelectorAll('button, [role=button], a[href]').forEach((e) => { if (gor(e) && !ad(e)) S.push('adsız: ' + tanim(e) + ' ' + (e.getAttribute('data-act') || '')); });
      k.querySelectorAll('img').forEach((e) => { if (!e.hasAttribute('alt')) S.push('alt yok: ' + tanim(e)); });
      k.querySelectorAll('svg[role=img]').forEach((e) => { if (!ad(e) && !e.querySelector('title')) S.push('adsız çizim: ' + tanim(e)); });
      k.querySelectorAll('input, select, textarea').forEach((e) => {
        if (e.type === 'hidden' || !gor(e)) return;
        const et = (e.id && k.querySelector('label[for="' + e.id + '"]')) || e.closest('label');
        if (!(et && et.textContent.trim()) && !e.getAttribute('aria-label') && !e.getAttribute('aria-labelledby') && !e.getAttribute('title')) S.push('etiketsiz: ' + tanim(e) + ' ' + (e.name || ''));
      });
    });
    const say = {}; document.querySelectorAll('[id]').forEach((e) => { say[e.id] = (say[e.id] || 0) + 1; });
    Object.keys(say).forEach((i) => { if (say[i] > 1) S.push('yinelenen kimlik: ' + i); });
    return S;
  });
  const bolumAc = async (p, b) => { await p.click('.kbbol[data-v=' + b + ']'); await p.waitForSelector('#sheet #kbf'); await bekle(p, 200); };
  const bolumKaydet = async (p) => { await p.click('#kbf button[type=submit]'); await toastBekle(p, 'Düzeltme kaydedildi'); await bekle(p, 500); };
  const sonDosya = (p) => p.evaluate(() => { const d = window.__dosya[window.__dosya.length - 1]; return d ? { ad: d.ad, b64: d.b64 } : null; });
  // PDF’i üretir, “Telefona kaydet” ile alır ve uygulamanın kendi PDF okuyucusuyla okur
  const pdfAl = async (p, secici) => {
    await p.click(secici); await pencereBekle(p, 'hazır');
    const pen = await pencere(p), once = await p.evaluate(() => window.__dosya.length);
    await p.click('#sheet [data-act=rpSend][data-v=save]'); await p.waitForFunction((n) => window.__dosya.length > n, once, { timeout: 60000 }); await bekle(p, 300);
    const d = await sonDosya(p), b = Buffer.from(d.b64, 'base64'), R = await PDFOku.oku(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); return { ad: d.ad, pen: pen, bayt: b, R: R, yazi: R.sayfa.map((s) => s.parca.map((x) => x.t).join(' | ')) }; };

  try {
    /* ============ A. Masa, boş durum, yükleme ============ */
    console.log('A. Koordinasyon · Mihmandarlık (telefon) · düğme, boş durum, kitabın yüklenmesi');
    const K = await baglam(false), p = K.p;
    await rolKur(p, 'koor-mih', '#/kt/mih');
    const kart = await p.evaluate(() => { const k = document.querySelector('.gcard[data-h="/kt/mih/belge"]'), s = Array.from(document.querySelectorAll('.seg.sub button')).map((b) => b.textContent.trim()); return { var: !!k, yazi: k ? k.innerText.replace(/\s+/g, ' ').trim() : '', sekme: s }; });
    denet('masada “Kurye Belgesi” düğmesi (Kurye Ataması’ndan sonra) ve sekmesi var', kart.var && /Kurye Belgesi/.test(kart.yazi) && kart.sekme.indexOf('Kurye belgesi') === kart.sekme.indexOf('Planlama') + 1, kart);
    await p.click('.gcard[data-h="/kt/mih/belge"]'); await bekle(p, 500);
    let t = await metin(p);
    denet('boş durum: kitabın yüklenmesi istenir; kişisel bilgilerin cihazda kaldığı yazılır', /Çalışma kitabını yükleyin/.test(t) && /yalnız bu cihazda durur/.test(t) && !!(await p.$('[data-act=kbSec]')) && (await durum(p)).durum === 'yok', t.slice(0, 200));
    await ekran(p, 'kb_bos');
    await dosyaSec(p, '[data-act=kbSec]', D_BOS, 'yüklenmedi');
    t = await pencere(p);
    denet('iş listesi olmayan kitap geri çevrilir; cihaza bir şey yazılmaz', /Bu kitap kurye belgesi kaynağı değil/.test(t) && /iş listesi bulunamadı/.test(t) && /Cihaza bir şey kaydedilmedi/.test(t) && (await p.evaluate(DEPO)).anahtar.filter((k) => /kurye/i.test(k)).length === 0, t);
    await pencereKapat(p);
    await dosyaSec(p, '[data-act=kbSec]', D_KITAP, 'Kitap okundu');
    t = bos(await pencere(p));
    denet('kitap okundu: iş emri, kurye, fotoğraf (PNG de çevrildi), merkez, sefer, form ve iki logo; sayfalar başlıklarından bulundu',
      /İş emri 25 · 22 tanesinde kurye yazılı/.test(t) && /Kurye 5 kişi · 3 fotoğraf · 5 kimlik numarası/.test(t) && /Merkez 6 toplama/.test(t) && /Sefer 13 uçuş/.test(t) && /Form ÖRNEK F 05 · revizyon 07 · 2 logo/.test(t) && /Sayfalar 2026 İş Listesi · Donoler · K · KB-U/.test(t) && !/Kitapta eksik var/.test(t), t);
    denet('onaylanmadan cihaza yazılmaz', (await p.evaluate(DEPO)).kaynak === null);
    await ekran(p, 'kb_okundu');
    await kaynakKaydet(p);
    let dp = await p.evaluate(DEPO);
    denet('onayla kaynak olur: cihazda iki anahtar (kaynak ve düzeltmeler), profil ön eki yok', dp.kaynak && dp.kaynak.is === 25 && dp.kaynak.kurye === 5 && dp.kaynak.foto === 3 && dp.kaynak.logo === 'sag,sol' && dp.anahtar.indexOf('kuryeBelge') >= 0 && dp.anahtar.indexOf('kuryeBelgeDuz') >= 0, dp);

    /* ============ B. Liste ============ */
    console.log('B. Liste · haftanın taşımaları, arama');
    let L = await satirlar(p), by = (no) => L.filter((x) => x.no === no)[0] || {};
    t = await metin(p, '#kbliste');
    denet('hafta 28 Aralık – 3 Ocak: 19 ürün taşıma (biri teslim edilmiş), 10 belge hazır, 7 belgede eksik, 1 taşımada kurye yok, 2 iptal ya da ertelenmiş',
      L.length === 21 && /19 ürün taşıma · 1 teslim edildi · 10 belge hazır · 7 belgede eksik var · 1 taşımada kurye yok · 2 iptal ya da ertelenmiş/.test(t) && /Hazır 10 belgeyi tek PDF yap/.test(t), t.slice(0, 260));
    const soluk = await p.evaluate(() => Array.from(document.querySelectorAll('#kbliste .item.kbdur')).map((x) => x.querySelector('.name').textContent).join());
    denet('hiçbir iş emri gizlenmez: iş listesinde iptal edilmiş ve ertelenmiş olanlar gününün sonunda üstü çizili yazılır; teslim edilen “Teslim edildi” yazar; hiçbiri eksik sayılmaz',
      by('UT-26-0021').d === 'İptal' && by('UT-26-0022').d === 'Ertelendi' && by('UT-26-0023').d === 'Teslim edildi' && soluk === 'UT-26-0022,UT-26-0021' && /üstü çizili yazılır; eksik sayılmaz ve toplu PDF’e girmez/.test(t) &&
      L.findIndex((x) => x.no === 'UT-26-0022') > L.findIndex((x) => x.no === 'UT-26-0017') && /Salı · 29\.12\s*3/.test(t.replace(/\n/g, ' ')), [soluk, L.map((x) => x.no + ':' + x.d)]);
    denet('kesin olmayan not (“iptal olabilir”) ve başka teslim (“numune teslim edildi”) durum sayılmaz', by('UT-26-0003').d === 'Hazır' && by('UT-26-0004').d === 'Hazır', [by('UT-26-0003').d, by('UT-26-0004').d]);
    denet('durumlar: eksiksiz “Hazır”, eksiği olan “n eksik”, kuryesiz “Kurye atanmamış”; gün başlıkları tarih sırasında',
      by('UT-26-0001').d === 'Hazır' && by('UT-26-0002').d === '1 eksik' && by('UT-26-0009').d === 'Kurye atanmamış' && by('UT-26-0016').d === 'Hazır' && L[0].no === 'UT-26-0005' && L[20].no === 'UT-26-0009' && /Pazartesi · 28\.12 · bugün/.test(t) && t.indexOf('Salı · 29.12') < t.indexOf('Cumartesi · 02.01'), L.map((x) => x.no + ':' + x.d));
    denet('satırda merkezler, tarih, kurye, taşımanın biçimi ve seferi yazar; kimlik numarası yazmaz', /KUZEYKENT → ÖRNEK GÜNEYKENT HASTANESİ/.test(by('UT-26-0001').alt[0]) && by('UT-26-0001').alt[1] === '30.12.2026 · Deneme Kurye BİR · Doğrudan uçuş · ZZ1001' && t.indexOf(V.TC.bir) < 0, by('UT-26-0001'));
    denet('liste: adsız düğme, etiketsiz alan, yinelenen kimlik yok', (await erisim(p)).length === 0, await erisim(p));
    await ekran(p, 'kb_liste');
    if (EKRAN) { await p.evaluate(() => document.querySelector('#kbliste .item.kbdur').scrollIntoView({ block: 'center' })); await ekran(p, 'kb_liste_iptal'); await p.evaluate(() => document.querySelector('#kbq').scrollIntoView({ block: 'center' })); }
    await p.click('[data-act=kbHafta][data-v="7"]'); await bekle(p, 300);
    L = await satirlar(p);
    denet('sonraki hafta: bir taşıma; “Bu hafta” düğmesi geri döndürür', L.length === 1 && L[0].no === 'UT-26-0015' && /4 Ocak – 10 Ocak 2027/.test(await metin(p, '#kbliste')));
    await p.click('[data-act=kbHafta][data-v="0"]'); await bekle(p, 300);
    await p.fill('#kbq', 'ut-26-0012'); await bekle(p, 400); L = await satirlar(p);
    denet('arama Takip No ile', L.length === 1 && L[0].no === 'UT-26-0012');
    await p.fill('#kbq', 'ut-26-0021'); await bekle(p, 400); L = await satirlar(p);
    denet('iptal edilmiş iş emri aranınca bulunur, durumu “İptal” yazar', L.length === 1 && L[0].no === 'UT-26-0021' && L[0].d === 'İptal', L);
    await p.click('#kbliste .item[data-h="/kt/mih/belge/UT-26-0021"]'); await p.waitForSelector('.kbon svg'); await bekle(p, 250);
    const ip = await p.evaluate(() => ({ d: (document.querySelector('#view .kth .pillx') || {}).textContent || '', not: Array.from(document.querySelectorAll('#view .issues b')).map((x) => x.textContent), pdf: !!document.querySelector('[data-act=kbPdf]') }));
    denet('iptal edilmiş iş emrinin belgesi: durum “İptal”, uyarı yazar; belge yine de hazırlanabilir', ip.d === 'İptal' && ip.not.some((x) => /iptal görünüyor/.test(x)) && ip.pdf, ip);
    await git(p, '#/kt/mih/belge'); await bekle(p, 300);
    await p.fill('#kbq', 'rehberde olan'); await bekle(p, 400); L = await satirlar(p);
    denet('arama kurye adıyla; iki harfle arama yapılmaz', L.length === 1 && L[0].no === 'UT-26-0017');
    await p.fill('#kbq', 'ut'); await bekle(p, 400);
    denet('en az üç harf istenir', /En az üç harf ya da rakam yazın/.test(await metin(p, '#kbliste')));
    await p.fill('#kbq', ''); await bekle(p, 400);

    /* ============ C. Belge ============ */
    console.log('C. Belge · önizleme, PDF, düzeltme');
    await p.click('#kbliste .item[data-h="/kt/mih/belge/UT-26-0001"]'); await p.waitForSelector('.kbon svg'); await bekle(p, 250);
    let B = await belgeDurum(p);
    denet('belge sayfası: “Hazır”; önizlemede iki logo ve fotoğraf, iki barkod; alanlar kitaptan', B.d === 'Hazır' && B.eksik.length === 0 && B.resim === 3 && B.barkod === 2 &&
      ['UT-26-0001', 'ÖRNEK F 05', 'Deneme Kurye', 'BİR', V.TC.bir, '90 500 000 00 01', 'T00900000000101', 'XX10001P', 'ZZ1001', '30 Aralık 2026 Çarşamba', '31 Aralık 2026 Perşembe', 'Deneme KİŞİ ÜÇ', 'banka@example.org'].every((x) => B.yazi.indexOf(x) >= 0), B.yazi.slice(0, 12));
    denet('bölümlerin özeti: kimlik numarası gizlenerek yazılır', B.bolum.length === 7 && /kimlik no •••••••\d{4} · fotoğraf var/.test(B.bolum[0][2]) && B.bolum[0][2].indexOf(V.TC.bir) < 0 && /ZZ1001 16:00–17:10 · yedek ertesi gün/.test(B.bolum[3][2]), B.bolum);
    denet('belge: adsız düğme, metin karşılığı olmayan çizim, yinelenen kimlik yok', (await erisim(p)).length === 0, await erisim(p));
    await ekran(p, 'kb_belge', true);
    let pdf = await pdfAl(p, '[data-act=kbPdf]');
    denet('PDF: tek sayfa A4, adı Takip No ve soyadla; yazılar okunur; iki logo ve fotoğraf gömülü', pdf.ad === 'Kurye_Belgesi_UT-26-0001_BIR.pdf' && pdf.R.sayfa.length === 1 && Math.round(pdf.R.sayfa[0].w) === 595 && /Kurye Belgesi · UT-26-0001 hazır/.test(pdf.pen) &&
      ['UT-26-0001', 'Deneme Kurye', V.TC.bir, 'T00900000000101', 'ZZ1001', '30 Aralık 2026 Çarşamba', 'ÖRNEK ÇANTA 4L'].every((x) => pdf.yazi[0].indexOf(x) >= 0) && (pdf.bayt.toString('latin1').match(/\/Subtype \/Image/g) || []).length === 3, [pdf.ad, pdf.yazi[0].slice(0, 200)]);
    if (EKRAN) fs.writeFileSync(path.join(EKRAN, 'kb_ornek.pdf'), pdf.bayt);

    // aktarma: adaydan seçilir
    await belgeAc(p, 'UT-26-0002'); B = await belgeDurum(p);
    denet('aktarma gereken belge: eksik söylenir, taşıma bölümünde işaretlenir', B.d === '1 eksik' && /Sefer nakil merkezinin iline ulaşmıyor \(Doğukent → Batıkent\): devam seferini seçin · 2 aday/.test(B.eksik[0]) && B.bolum[3][1] === '1 eksik', B);
    await p.click('.kbuyb'); await p.waitForSelector('#sheet #kbf'); await bekle(p, 200);
    let ad = await p.evaluate(() => Array.from(document.querySelectorAll('.kbaday .chip')).map((x) => x.textContent));
    denet('eksiğe dokununca taşıma bölümü açılır; adaylar bekleme süresiyle sıralı', ad.length === 2 && ad[0] === 'ZZ2002 · 23:55–01:05 · bekleme 45 dk' && ad[1] === 'ZZ2001 · 02:00–03:15 · bekleme 2 sa 50 dk', ad);
    await p.click('.kbaday .chip[data-v=ZZ2001]'); await bolumKaydet(p); B = await belgeDurum(p);
    denet('aday seçilince belge hazır: iki ayak, aktarma ertesi gün; bölümde düzeltme sayısı', B.d === 'Hazır' && B.yazi.indexOf('ZZ2001') >= 0 && B.yazi.indexOf('30 Aralık 2026 Çarşamba') >= 0 && B.bolum[3][1] === '1 düzeltme' && /ZZ1002 20:50–23:10 · ZZ2001 02:00–03:15/.test(B.bolum[3][2]), B.bolum[3]);

    // rehberde olmayan güzergâh: saat bir kez girilir, cihazdaki rehbere eklenir
    await belgeAc(p, 'UT-26-0005'); B = await belgeDurum(p);
    denet('şehir içi taşıma (vasıta boş, aynı il): karayolu; varış saati eksik', B.d === '1 eksik' && /1\. ayağın saatleri eksik \(güzergâh rehberde yok: KUZEYKENT - KUZEYKENT\)/.test(B.eksik[0]) && B.yazi.indexOf('Toplama Merkezi (Kuzeykent)') >= 0, B.eksik);
    await bolumAc(p, 'ana');
    denet('düzeltme penceresi (taşıma): etiketsiz alan, adsız düğme yok', (await erisim(p)).length === 0, await erisim(p));
    denet('eksik ayağın alanları açık gelir; kitaptan gelen değer soluk yazıyla görünür', await p.evaluate(() => { const d = document.querySelector('details.kbay'), g = document.querySelector('#kby_a1_kalkis'); return d.open && g.value === '' && g.placeholder === '15:00' && document.querySelector('#kbs_kod1').placeholder === 'KUZEYKENT - KUZEYKENT'; }));
    await p.fill('#kby_a1_varis', '25:99'); await p.click('#kbf button[type=submit]'); await bekle(p, 300);
    denet('geçersiz saat kaydedilmez', /Saatleri SS:DD biçiminde yazın/.test(await sonToast(p)) && !!(await p.$('#sheet #kbf')));
    await p.fill('#kby_a1_varis', '16.45'); await bolumKaydet(p); B = await belgeDurum(p);
    dp = await p.evaluate(DEPO);
    denet('saat girilince belge hazır; sefer cihazdaki rehbere eklendi (iş emrinde düzeltme kalmadı)', B.d === 'Hazır' && B.yazi.indexOf('16:45') >= 0 && dp.duz.ek.join() === 'KUZEYKENT - KUZEYKENT 15:00-16:45' && !dp.duz.duz['UT-26-0005'] && B.bolum[3][1] === '', [B.d, dp.duz]);

    // kurye seçme, kimlik numarası denetimi
    await belgeAc(p, 'UT-26-0009'); B = await belgeDurum(p);
    denet('kuryesi olmayan iş emri: “Kurye atanmamış”', B.d === 'Kurye atanmamış' && B.eksik[0] === 'Kurye atanmamış' && B.resim === 2, B);
    await bolumAc(p, 'kurye');
    denet('düzeltme penceresi (kurye): etiketsiz alan, adsız düğme yok', (await erisim(p)).length === 0, await erisim(p));
    denet('kurye listesi kitaptaki kuryelerdir', (await p.evaluate(() => Array.from(document.querySelectorAll('#kbs_kurye option')).map((o) => o.textContent))).join('|') === 'Kendiliğinden: atanmamış|Deneme Kurye BİR|Deneme Kurye İKİ|Fotoğrafsız ÜÇ|Png FOTOĞRAFLI|Yalnız Rehberde OLAN');
    await p.selectOption('#kbs_kurye', 'Png FOTOĞRAFLI'); await bolumKaydet(p); B = await belgeDurum(p);
    denet('kurye seçilince belge hazır: PNG fotoğraf da önizlemede; kaynağı “elle seçildi”', B.d === 'Hazır' && B.resim === 3 && B.yazi.indexOf('FOTOĞRAFLI') >= 0 && B.yazi.indexOf('İNGİLİZCE') >= 0 && /elle seçildi/.test(await metin(p)), B.d);
    await bolumAc(p, 'kurye');
    await p.fill('#kba_kTc', '12345678901'); await p.click('#kbf button[type=submit]'); await bekle(p, 300);
    denet('hatalı kimlik numarası kaydedilmez; iletide numara yazmaz', /T\.C\. Kimlik No hatalı/.test(await sonToast(p)) && (await sonToast(p)).indexOf('12345678901') < 0 && !!(await p.$('#sheet #kbf')));
    await p.fill('#kba_kTc', ''); await p.fill('#kba_kGsm', '90 500 111 22 33'); await bolumKaydet(p); B = await belgeDurum(p);
    denet('telefon düzeltmesi belgeye yansır; “Düzeltmeleri kaldır” görünür', B.yazi.indexOf('90 500 111 22 33') >= 0 && B.bolum[0][1] === '2 düzeltme' && /Düzeltmeleri kaldır \(2\)/.test(await metin(p)), B.bolum[0]);
    await p.click('[data-act=kbSifirla]'); await p.waitForFunction(() => { const s = document.querySelector('#sheet'); return s && !s.hidden; }); await bekle(p, 200);
    await p.click('#sheet .btn.danger'); await toastBekle(p, 'Düzeltmeler kaldırıldı'); await bekle(p, 400); B = await belgeDurum(p);
    denet('düzeltmeler kaldırılınca belge kitaptaki hâline döner', B.d === 'Kurye atanmamış' && (await p.evaluate(DEPO)).duz.duz['UT-26-0009'] === undefined);

    // kimlik numarası hatalı kurye; rehberde olmayan uçuş
    await belgeAc(p, 'UT-26-0014'); B = await belgeDurum(p);
    denet('kimlik numarası hatalı kurye: uyarılır, numara uyarıda yazmaz', B.d === '1 eksik' && B.eksik[0] === 'Kuryenin kimlik numarası hatalı görünüyor: rakamları kontrol edin' && B.bilgi.some((x) => /fotoğrafı yok/.test(x)));
    await belgeAc(p, 'UT-26-0006'); B = await belgeDurum(p);
    denet('rehberde olmayan uçuş söylenir; “Eksiğiyle PDF yap” yine de çalışır', B.eksik[0] === 'Sefer rehberde yok: ZZ9999' && /Eksiğiyle PDF yap/.test(await metin(p)));

    // toplu PDF
    await git(p, '#/kt/mih/belge'); await bekle(p, 300);
    t = await metin(p, '#kbliste');
    denet('liste güncel: 12 belge hazır (aktarması seçilen ve saati girilen eklendi)', /19 ürün taşıma · 1 teslim edildi · 12 belge hazır · 5 belgede eksik var · 1 taşımada kurye yok/.test(t), t.slice(0, 200));
    pdf = await pdfAl(p, '[data-act=kbToplu]');
    denet('hazır belgelerin tek PDF’i: belge başına bir sayfa, tarih sırasıyla; logolar ve her kuryenin fotoğrafı bir kez', pdf.R.sayfa.length === 12 && pdf.ad === 'Kurye_Belgeleri_2026-12-28.pdf' && pdf.yazi[0].indexOf('UT-26-0005') >= 0 && pdf.yazi[11].indexOf('UT-26-0012') >= 0 &&
      pdf.yazi.every((y) => y.indexOf('HÜCRESEL ÜRÜN TAŞIMA BELGESİ') >= 0) && (pdf.bayt.toString('latin1').match(/\/Subtype \/Image/g) || []).length === 5, [pdf.ad, pdf.R.sayfa.length]);

    /* ============ D. Kalıcılık, gizlilik ============ */
    console.log('D. Kalıcılık ve gizlilik');
    await yenidenAc(p, '#/kt/mih/belge/UT-26-0002'); await p.waitForSelector('.kbon svg', { timeout: 20000 }); B = await belgeDurum(p);
    denet('yeniden açılışta kaynak ve düzeltme durur', B.d === 'Hazır' && B.yazi.indexOf('ZZ2001') >= 0 && (await durum(p)).duz === 1);
    await git(p, '#/kt/mih/belge'); await p.click('[data-act=kbKaynak]'); await bekle(p, 300);
    t = bos(await pencere(p));
    denet('kaynak penceresi: dosya, sayılar, düzeltme ve cihazda eklenen sefer', /Ornek Organizasyon Talebi\.xlsx/.test(t) && /İş emri 25/.test(t) && /Düzeltme 1 iş emrinde elle düzeltme var/.test(t) && /Bu cihazda eklenen seferler KUZEYKENT - KUZEYKENT 15:00–16:45/.test(t), t);
    await dosyaSec(p, '#sheet [data-act=kbSec]', D_KITAP, 'Kitap okundu');
    t = bos(await pencere(p));
    denet('kitap yeniden yüklenirken düzeltmelerin korunacağı söylenir', /Şimdiki kaynağın yerine geçer/.test(t) && /1 iş emrindeki düzeltmeler korunur/.test(t), t.slice(-200));
    await kaynakKaydet(p);
    dp = await p.evaluate(DEPO);
    await belgeAc(p, 'UT-26-0005'); B = await belgeDurum(p);
    denet('yenilenen kaynakta düzeltme ve eklenen sefer duruyor', dp.duz.duz['UT-26-0002'].sec.kod2 === 'ZZ2001' && dp.duz.ek.length === 1 && B.d === 'Hazır', dp.duz);
    const ls = await p.evaluate(() => JSON.stringify(Object.keys(localStorage).map((k) => localStorage.getItem(k))) + JSON.stringify(window.DTApp.state()));
    denet('kimlik numaraları ve telefonlar yalnız kaynaktadır: olay kaydına, uygulama durumuna ve yerel depoya yazılmaz', [V.TC.bir, V.TC.iki, V.TC.png, '500 000 00 01'].every((x) => dp.baska.indexOf(x) < 0 && ls.indexOf(x) < 0) && /Kurye belgesi üretildi/.test(dp.baska) && /Kurye belgesi kaynağı yüklendi/.test(dp.baska), dp.baska.length);
    await git(p, '#/kt/mih/belge'); await p.click('[data-act=kbKaynak]'); await bekle(p, 250);
    await p.click('[data-act=kbSeferSil]'); await toastBekle(p, 'Sefer rehberden silindi'); await bekle(p, 400); await pencereKapat(p);
    await belgeAc(p, 'UT-26-0005');
    denet('eklenen sefer silinince belge yeniden eksik', (await belgeDurum(p)).d === '1 eksik');

    /* ============ E. Uygulamadaki iş emri tablosu ============ */
    console.log('E. Uygulamadaki iş emri tablosu (Kurye Ataması) ile birlikte');
    await git(p, '#/kt/mih');
    await dosyaSec(p, '[data-act=gmAl]', [D_MIH]); await toastBekle(p, 'Alındı'); await bekle(p, 900);
    await git(p, '#/kt/mih'); await bekle(p, 500);
    const kart2 = await p.evaluate(() => { const k = document.querySelector('.gcard[data-h="/kt/mih/belge"]'); return k ? k.innerText.replace(/\s+/g, ' ').trim() : ''; });
    denet('masadaki düğmede bu haftanın eksiği olan belge sayısı (kuryesiz dahil)', /8 eksik/.test(kart2) && /Kurye Belgesi/.test(kart2), kart2);
    await belgeAc(p, 'UT-26-0018'); B = await belgeDurum(p); t = await metin(p);
    denet('kurye ve taşıma tarihi uygulamadaki atamadan alınır; iş listesindeki değer bilgi olarak yazılır', B.d === 'Hazır' && B.yazi.indexOf('İKİ') >= 0 && B.yazi.indexOf('31 Aralık 2026 Perşembe') >= 0 && /uygulamadaki atamadan/.test(t) &&
      B.bilgi.join('|') === 'Kurye uygulamadaki atamadan alındı (iş listesinde: Deneme Kurye BİR)|Tarih uygulamadaki ürün taşıma tarihinden alındı (iş listesinde toplama: 30.12.2026)', B.bilgi);
    await belgeAc(p, 'UT-26-0019'); B = await belgeDurum(p);
    denet('iki kurye atanmış: belge teslim edenin adına, ilk kurye şoför, yedek seçeneğin yerinde devir teslim notu', B.d === 'Hazır' && B.yazi.indexOf('DEVİR TESLİM') >= 0 && B.yazi.indexOf('YEDEK SEÇENEK') < 0 && B.yazi.filter((x) => x === 'Deneme Kurye BİR').length >= 2 && /ilk kurye: Deneme Kurye BİR/.test(B.bolum[6][2]), B.bolum[6]);
    await ekran(p, 'kb_devir', true);
    await belgeAc(p, 'UT-26-0001');
    denet('aynı bağışçı ve hastanın altı ay önceki kaydı bu iş emrine bağlanmaz', (await belgeDurum(p)).yazi.indexOf('BİR') >= 0 && /iş listesinden/.test(await metin(p)));
    await git(p, '#/kt/mih/ata/0');
    t = await metin(p);
    denet('atama ekranında “Kurye belgesi · Takip No” düğmesi', /Kurye belgesi · UT-26-0018/.test(t) && !!(await p.$('[data-h="/kt/mih/belge/UT-26-0018"]')), t.slice(0, 300));
    await git(p, '#/kt/mih/ata/4');
    denet('iş listesinde olmayan iş emrinde de belge düğmesi: “Kurye belgesi oluştur”', /Kurye belgesi oluştur/.test(await metin(p)) && !!(await p.$('[data-h^="/kt/mih/belge/~"], [data-h^="/kt/mih/belge/%7E"]')), (await metin(p)).slice(0, 300));
    await git(p, '#/kt/mih/ata/3');
    await p.selectOption('#kta_kurye', 'DENEME KURYE BİR'); await p.click('#ktata button[type=submit]'); await toastBekle(p, 'Atama kaydedildi'); await bekle(p, 500);
    await belgeAc(p, 'UT-26-0009'); B = await belgeDurum(p);
    denet('uygulamada kurye atanınca belge kendiliğinden hazır olur', B.d === 'Hazır' && B.yazi.indexOf('BİR') >= 0 && B.resim === 3 && /uygulamadaki atamadan/.test(await metin(p)), [B.d, B.eksik]);

    /* ============ E2. Gelecek hafta: yalnız uygulamada planlı iş emirleri (kitabın iş listesinde yok) ============ */
    console.log('E2. Gelecek hafta: yalnız uygulamada planlı taşımalar');
    await git(p, '#/kt/mih/belge'); await p.click('[data-act=kbHafta][data-v="7"]'); await bekle(p, 350);
    L = await satirlar(p); t = await metin(p, '#kbliste');
    denet('kurye atanmış iş emri gelecek haftanın belge listesinde (kitapta olmasa da); kitaptaki de durur', L.length === 5 && L.map((x) => x.no + ':' + x.d).join() === 'UT-26-0015:' + L[0].d + ',Hasta XX18888P:2 eksik,Hasta XX18999P:Yurt dışı,Hasta XX19999P:1 eksik,Hasta XX16666P:Kurye atanmamış' && /4 taşıma yalnız uygulamada planlı/.test(t) && /1 taşımada kurye yok · 1 yurt dışı/.test(t), [L.map((x) => x.no + ':' + x.d), t.slice(0, 300)]);
    denet('liste: adsız düğme, etiketsiz alan yok', (await erisim(p)).length === 0, await erisim(p));
    await ekran(p, 'kb_gelecek_hafta');
    await p.evaluate(() => Array.from(document.querySelectorAll('#kbliste .item')).filter((x) => /XX18888P/.test(x.textContent))[0].click()); await p.waitForSelector('.kbon svg'); await bekle(p, 300);
    B = await belgeDurum(p); t = await metin(p);
    denet('belgesi uygulamadaki kayıttan dolar: kurye, tarih, ürün, merkezlerin adresi; eksik yalnız Takip No ve uçuş', B.d === '2 eksik' && ['Deneme Kurye', 'BİR', '6 Ocak 2027 Çarşamba', 'Periferik Kök Hücre', 'T00900000008888', 'XX18888P', 'Deneme Mah. 1. Sokak No:1 00001', 'Deneme KİŞİ ÜÇ'].every((x) => B.yazi.indexOf(x) >= 0) && /kitabın iş listesinde yok; belge uygulamadaki kayıttan/.test(t) &&
      /Takip No\) yok/.test(B.eksik[0]) && /rehberde 2 sefer var, seçin/.test(B.eksik[1]) && B.bilgi.filter((x) => /ile eşleştirildi/.test(x)).length === 2, [B.d, B.eksik, B.bilgi]);
    await ekran(p, 'kb_uygulamadan');
    await bolumAc(p, 'ana');
    denet('uçuş adayları rehberden; adsız düğme yok', (await p.evaluate(() => Array.from(document.querySelectorAll('.kbaday [data-g=kbs_kod1]')).map((x) => x.textContent))).join('|') === 'ZZ1001 · 16:00–17:10|ZZ1004 · 23:40–01:00' && (await erisim(p)).length === 0, await erisim(p));
    await p.click('.kbaday [data-g=kbs_kod1][data-v=ZZ1001]'); await bolumKaydet(p);
    await bolumAc(p, 'urun');
    await p.fill('#kba_no', 'UT-26-0001'); await p.click('#kbf button[type=submit]'); await bekle(p, 300);
    denet('başka bağışçının Takip No’su kaydedilmez', /başka bir bağışçının iş emri/.test(await sonToast(p)) && !!(await p.$('#sheet #kbf')), await sonToast(p));
    await p.fill('#kba_no', 'UT-27-0001'); await bolumKaydet(p); B = await belgeDurum(p);
    denet('Takip No yazılıp uçuş seçilince belge hazır', B.d === 'Hazır' && B.yazi.indexOf('UT-27-0001') >= 0 && B.yazi.indexOf('ZZ1001') >= 0 && B.resim === 3, [B.d, B.eksik]);
    pdf = await pdfAl(p, '[data-act=kbPdf]');
    denet('PDF’i Takip No ve soyadla', pdf.ad === 'Kurye_Belgesi_UT-27-0001_BIR.pdf' && ['UT-27-0001', '6 Ocak 2027 Çarşamba', V.TC.bir].every((x) => pdf.yazi[0].indexOf(x) >= 0), pdf.ad);
    await pencereKapat(p).catch(() => {});
    // merkez adı rehberde yoksa bir kez seçilir
    await git(p, '#/kt/mih/belge'); await p.evaluate(() => Array.from(document.querySelectorAll('#kbliste .item')).filter((x) => /XX16666P/.test(x.textContent))[0].click()); await p.waitForSelector('.kbon svg'); await bekle(p, 300);
    await bolumAc(p, 'merkez');
    denet('merkez penceresi: etiketsiz alan yok; rehberdeki merkezler seçilebilir', (await erisim(p)).length === 0 && (await p.evaluate(() => document.querySelectorAll('#kbm_tm option').length)) === 3, await erisim(p));
    await p.selectOption('#kbm_tm', V.MERKEZ[0][0]); await bolumKaydet(p); B = await belgeDurum(p); dp = await p.evaluate(DEPO);
    denet('seçilen merkezin adresi dolar, seçim ad için saklanır', B.yazi.indexOf('Deneme Mah. 1. Sokak No:1 00001') >= 0 && !B.eksik.some((x) => /^Toplama merkezi/.test(x)), B.eksik);
    // kurye atanınca hemen listede ve planlayıcıda
    await git(p, '#/kt/mih/ata/7'); await p.selectOption('#kta_kurye', 'DENEME KURYE İKİ'); await p.click('#ktata button[type=submit]'); await toastBekle(p, 'Atama kaydedildi'); await bekle(p, 500);
    await git(p, '#/kt/mih/belge'); L = await satirlar(p);
    denet('atama kaydedilince belge gelecek haftanın listesinde kuryesiyle', L.length === 5 && /Deneme Kurye İKİ/.test(L[4].alt[1]) && L[4].d !== 'Kurye atanmamış', L[4]);
    await git(p, '#/kt/mih/plan'); await p.evaluate(() => { const b = document.querySelector('[data-act=ktHafta][data-v="7"]') || document.querySelector('[data-act=ktHafta][aria-label*="onraki"]'); if (b) b.click(); }); await bekle(p, 500);
    const pl = await p.evaluate(() => Array.from(document.querySelectorAll('.ktdefter .ktbelge')).map((x) => x.getAttribute('aria-label') + ' ' + decodeURIComponent(x.getAttribute('data-h'))));
    denet('haftalık planlayıcıda kuryesi atanmış her taşımanın yanında belge düğmesi (durumuyla)', pl.length === 3 && /^Kurye belgesi: Hazır \/kt\/mih\/belge\/~/.test(pl[0]), pl);
    await p.evaluate(() => { const x = document.querySelector('.ktdefter .ktbelge'); if (x) x.scrollIntoView({ block: 'center' }); }); await ekran(p, 'kb_planlayici');
    await p.click('.ktdefter .ktbelge'); await p.waitForSelector('.kbon svg'); await bekle(p, 250);
    denet('planlayıcıdan belgeye geçilir', (await belgeDurum(p)).yazi.indexOf('UT-27-0001') >= 0);
    await git(p, '#/kt/mih/belge'); await p.fill('#kbq', 'ut-27-0001'); await bekle(p, 400); L = await satirlar(p);
    denet('arama yalnız uygulamada olan iş emrini de bulur (yazılan Takip No’suyla)', L.length === 1 && L[0].no === 'UT-27-0001', L);
    await p.fill('#kbq', ''); await bekle(p, 350); await p.click('[data-act=kbHafta][data-v="0"]'); await bekle(p, 300);

    /* ============ E3. Planlama › Taşıma tablosu (js/tasima-plani.js) ============ */
    console.log('E3. Planlama › Taşıma tablosu');
    await git(p, '#/kt/mih/plan'); await p.click('[data-act=ktAtaKip][data-v=tab]'); await bekle(p, 400);
    const tablo = (q) => q.evaluate(() => ({ bas: Array.from(document.querySelectorAll('.uttab:not(.utpr) th')).map((x) => x.textContent), R: Array.from(document.querySelectorAll('.uttab:not(.utpr) tbody tr')).map((r) => Array.from(r.children).map((c) => c.innerText.trim())), hafta: Array.from(document.querySelectorAll('.utph .chip')).map((x) => x.textContent), ozet: Array.from(document.querySelectorAll('.utpr tbody tr')).map((r) => Array.from(r.children).map((c) => c.innerText.replace(/\s+/g, ' ').trim()).join('|')), si: document.querySelectorAll('.uttab:not(.utpr) td.utsi').length }));
    let U = await tablo(p);
    denet('seçili hafta gelecek hafta: tablo planlamadan kendiliğinden dolu; sütunlar birimin tablosundaki sırayla', U.bas.join('|') === '#|HASTA KODU|BARKOD NUMARASI|YÖNTEM|TOPLAMA MERKEZİ|TM İL|NAKİL MERKEZİ|NM İL|TARİH|Şİ/ŞD|PERSONEL|ULAŞIM ARACI|DURUM' && U.R.length === 5 && U.R.map((r) => r[1]).join() === 'XX10015P,XX18999P,XX18888P,XX19999P,XX16666P', [U.bas, U.R.map((r) => r[1])]);
    denet('satır: merkezler rehberdeki adıyla, iller, şehir dışı, personel, uçuş', U.R[2].join('|') === '3|XX18888P|T00900000008888|Periferik Kök Hücre|ÖRNEK KUZEYKENT TOPLAMA (AFEREZ) MERKEZİ|KUZEYKENT|ÖRNEK GÜNEYKENT HASTANESİ ERİŞKİN HKHNM|GÜNEYKENT|06.01.2027|ŞD|Deneme Kurye BİR|Örnek Hava Yolları ZZ1001 16:00–17:10|Personel atandı', U.R[2]);
    denet('yurt dışı: il ve Şİ/ŞD boş, personel istenmez', U.R[1][7] === '' && U.R[1][9] === '' && U.R[1][10] === '' && U.R[1][12] === 'Yurt dışı', U.R[1]);
    denet('planlanan haftalar kendiliğinden listelenir', U.hafta.length >= 2 && /^28 Ara – 3 Oca · \d+$/.test(U.hafta[0]) && U.hafta[1] === '4 Oca – 10 Oca · 5', U.hafta);
    denet('program: toplama ili ve güne göre nakil merkezi ile kurye; altta günün taşıma sayısı', U.ozet.some((x) => /^KUZEYKENT\|/.test(x) && /Deneme Kurye BİR ÖRNEK GÜNEYKENT HASTANESİ/.test(x) && /Deneme Kurye İKİ/.test(x)) && /^Taşıma\|–\|/.test(U.ozet[U.ozet.length - 1]) && /\|5$/.test(U.ozet[U.ozet.length - 1]), U.ozet);
    denet('tablo: adsız düğme, etiketsiz alan, yana taşma yok', (await erisim(p)).length === 0 && await p.evaluate(() => { const v = document.getElementById('view'); return v.scrollWidth <= v.clientWidth + 1; }), await erisim(p));
    await ekran(p, 'ut_telefon');
    pdf = await pdfAl(p, '[data-act=utPdf]');
    denet('PDF: yatay A4, tek sayfa, tablo ve program okunur; adı tarihle', pdf.ad === 'Urun_Tasima_Plani_04-01-2027_10-01-2027.pdf' && pdf.R.sayfa.length === 1 && Math.round(pdf.R.sayfa[0].w) === 842 && ['HAFTALIK ÜRÜN TAŞIMA PLANI', '4 – 10 Ocak 2027', 'T00900000008888', 'Deneme Kurye BİR', 'ZZ1001 16:00–17:10', 'Örnek Hava Yolları', 'TOPLAMA İLİ', 'Günlere ve toplama iline göre taşıma programı', 'Kişisel veri içerir'].every((x) => pdf.yazi[0].indexOf(x) >= 0), [pdf.ad, pdf.yazi[0].slice(0, 300)]);
    if (EKRAN) fs.writeFileSync(path.join(EKRAN, 'ut_ornek.pdf'), pdf.bayt);
    await pencereKapat(p).catch(() => {});
    pdf = await pdfAl(p, '[data-act=utPdf][data-v=hepsi]');
    denet('planlanan haftaların hepsi tek PDF’te, her hafta yeni sayfada', pdf.R.sayfa.length >= 3 && /28 Aralık 2026 – 3 Ocak 2027/.test(pdf.yazi[0]) && pdf.yazi.some((y) => /4 – 10 Ocak 2027/.test(y)) && !pdf.yazi.some((y) => y.length < 120), pdf.yazi.map((y) => y.slice(0, 70)));
    await pencereKapat(p).catch(() => {});
    await p.click('.uttab .utpk.none, .uttab .utpk'); await bekle(p, 450);
    denet('personele dokununca atama ya da belge açılır', /^#\/kt\/mih\/(ata|belge)\//.test(await p.evaluate(() => location.hash)), await p.evaluate(() => location.hash));
    await git(p, '#/kt/mih/plan'); await p.click('.utph .chip'); await bekle(p, 400); U = await tablo(p);
    denet('hafta düğmesine dokununca o haftanın tablosu; iptal ve ertelenen iş emri girmez, sayısı yazılır; Şİ renkli', U.R.length === 20 && !U.R.some((r) => r[1] === 'XX10021P' || r[1] === 'XX10022P') && U.si > 0 && /ertelenmiş 2 iş emri tabloya alınmadı/.test(await metin(p)), [U.R.length, U.si]);
    await p.click('[data-act=ktAtaKip][data-v=tas]'); await bekle(p, 300);

    /* ============ E4. Personel ataması › uçuş (js/ucus.js) ============ */
    console.log('E4. Personel ataması: havayolu şirketi ve uçuş kodu');
    const ucD = () => p.evaluate(() => { const f = document.querySelector('#ktata'), v = (n) => (f.elements[n] || {}).value; return { hava: !document.querySelector('.uchava').hidden, kara: !document.querySelector('.uckara').hidden, firma: v('uc1_firma'), kod: v('uc1_kod'), ner: v('uc1_nereden'), nere: v('uc1_nereye'), kal: v('uc1_kalkis'), var: v('uc1_varis'), aday: Array.from(document.querySelectorAll('.ucb[data-n="1"] .ucaday .chip')).map((x) => x.textContent), not: document.querySelector('.ucb[data-n="1"] .ucnot').textContent }; });
    await git(p, '#/kt/mih/ata/7'); await p.selectOption('#kta_vasita', 'KARAYOLU').catch(() => {}); let u = await ucD(); const karaVar = u.kara;
    await p.selectOption('#kta_vasita', 'HAVAYOLU'); u = await ucD();
    denet('vasıta HAVAYOLU seçilince uçuş bölümü açılır (karayolunda yalnız saatler)', u.hava && !u.kara && karaVar, u);
    denet('atama ekranı: etiketsiz alan, adsız düğme, yana taşma yok', (await erisim(p)).length === 0 && await p.evaluate(() => { const v = document.getElementById('view'); return v.scrollWidth <= v.clientWidth + 1; }), await erisim(p));
    await git(p, '#/kt/mih/ata/5'); u = await ucD();
    denet('belgede yazılmış uçuş atama ekranında görünür; iki il arasındaki uçuşlar önerilir', u.hava && u.firma === 'ZZ' && u.kod === 'ZZ1001' && u.kal === '16:00' && u.aday.join('|') === 'ZZ1001 · 16:00–17:10|ZZ1004 · 23:40–01:00', u);
    await p.click('.ucaday [data-kod=ZZ1004]'); u = await ucD();
    denet('öneriye dokununca kod, havalimanları ve saatler dolar', u.kod === 'ZZ1004' && u.kal === '23:40' && u.var === '01:00' && /^KZK/.test(u.ner) && /^GNK/.test(u.nere) && /Rehberden dolduruldu/.test(u.not), u);
    await p.selectOption('#uc1_firma', 'TK'); u = await ucD(); const temiz = u.kod === '' && u.kal === '';
    await p.fill('#uc1_kod', '2222'); await p.dispatchEvent('#uc1_kod', 'change'); u = await ucD();
    denet('şirket seçilince yalnız sayı yazmak yeter (2222 → TK2222); rehberde yoksa saatler istenir', temiz && u.kod === 'TK2222' && /rehberde yok/.test(u.not), u);
    await p.fill('#uc1_kod', 'vf 77'); await p.dispatchEvent('#uc1_kod', 'change'); u = await ucD(); denet('koddan şirket kendiliğinden seçilir', u.firma === 'VF' && u.kod === 'VF77', u);
    await p.fill('#uc1_kod', 'TK2222'); await p.dispatchEvent('#uc1_kod', 'change');
    await p.selectOption('#uc1_nereden', { label: 'KZK - Kuzeykent, Kuzeykent Havalimanı' }); await p.selectOption('#uc1_nereye', { label: 'GNK - Güneykent, Güneykent Havalimanı' }); await p.fill('#uc1_kalkis', '19:00'); await p.fill('#uc1_varis', '20:05');
    await p.evaluate(() => document.querySelector('.uchava').scrollIntoView({ block: 'start' })); await ekran(p, 'uc_telefon');
    await p.click('#ktata button[type=submit]'); await toastBekle(p, 'uçuş belgeye ve taşıma tablosuna yazıldı|Uçuş kaydedildi'); await bekle(p, 500);
    await git(p, '#/kt/mih/belge/UT-27-0001').catch(() => {}); await git(p, '#/kt/mih/belge'); await p.fill('#kbq', 'ut-27-0001'); await bekle(p, 400); await p.click('#kbliste .item'); await p.waitForSelector('.kbon svg'); await bekle(p, 250); B = await belgeDurum(p);
    denet('Kurye Belgesi uçuşla kendiliğinden dolar ve hazır kalır', B.d === 'Hazır' && ['Türk Hava Yolları', 'TK2222', '19:00', '20:05'].every((x) => B.yazi.indexOf(x) >= 0) && B.yazi.indexOf('ZZ1001') < 0, [B.d, B.eksik]);
    await git(p, '#/kt/mih/belge'); await p.fill('#kbq', ''); await bekle(p, 350);
    await git(p, '#/kt/mih/plan'); await p.click('[data-act=ktAtaKip][data-v=tab]'); await bekle(p, 300); await p.click('.utph .chip:nth-child(2)'); await bekle(p, 400); U = await tablo(p);
    denet('taşıma tablosunun ULAŞIM ARACI sütunu da dolar', U.R.filter((r) => r[1] === 'XX18888P')[0][11] === 'Türk Hava Yolları TK2222 19:00–20:05', U.R.map((r) => r[11]));
    await git(p, '#/kt/mih/ata/7'); await p.selectOption('#kta_vasita', 'HAVAYOLU'); await p.fill('#uc1_kod', '2170'); await p.click('#ktata button[type=submit]'); await bekle(p, 300);
    denet('şirketsiz sayı kaydedilmez, ne yazılacağı söylenir', /şirketini seçin/.test(await sonToast(p)) && /ata\/7/.test(await p.evaluate(() => location.hash)), await sonToast(p));
    await git(p, '#/kt/mih/plan'); await p.click('[data-act=ktAtaKip][data-v=tas]'); await bekle(p, 300);

    // kitap Mihmandarlık’ın dosya düğmesinden seçilirse de tanınır
    await git(p, '#/kt/mih/dosya');
    await dosyaSec(p, '[data-act=gmAl]', [D_KITAP], 'Kitap okundu');
    denet('kitap “Excel dosyası” düğmesinden seçilse de kurye belgesi kaynağı olarak tanınır (iş emri tablosu yerine geçmez)', /Kaydedince kurye belgeleri bu kitaptan/.test(await pencere(p)));
    await pencereKapat(p);
    await git(p, '#/kt/mih/kayitlar');
    denet('iş emri tablosu yerinde', /9 kayıt/.test(await metin(p)), (await metin(p)).slice(0, 160));

    /* ============ F. Roller ============ */
    console.log('F. Roller');
    await rolDegis(p, 'koor-es', '#/kt/mih/belge');
    denet('Koordinasyon · Eşleşme rolüne kapalı', !(await p.$('#kbliste')) && !(await p.$('[data-act=kbSec]')));
    await rolDegis(p, 'koordinasyon', '#/kt/mih/belge'); await bekle(p, 500);
    denet('Koordinasyon Birimi rolünde açık; kaynak cihazda ortak', (await satirlar(p)).length === 22, (await satirlar(p)).length);
    // telefonda “Birlikte aç › Donör Takip” ile gelen makrolu kitap (.xlsm): Excel’den Veri Al’a değil kurye belgesinin kaynağına gider
    await git(p, '#/');
    await p.evaluate((m) => window.receiveSharedFile('Ornek Organizasyon Talebi.xlsm', m), XLSM);
    await p.waitForFunction(() => { const x = document.querySelector('#sheet'); return x && !x.hidden && /Kitap okundu/.test(x.textContent); }, null, { timeout: 30000 }); await bekle(p, 200);
    t = bos(await pencere(p));
    denet('uygulamaya paylaşılan .xlsm kitabı kurye belgesinin kaynağı olarak tanınır', /Kaydedince kurye belgeleri bu kitaptan/.test(t) && /Dosya Ornek Organizasyon Talebi\.xlsm/.test(t) && /İş emri 25/.test(t), t.slice(0, 200));
    await pencereKapat(p);
    await rolDegis(p, '', '#/kt/mih/belge');
    denet('bölge rolünde (Birim Yöneticisi) sayfa yok', !(await p.$('#kbliste')) && !(await p.$('[data-act=kbSec]')));
    await p.evaluate((m) => window.receiveSharedFile('Ornek Organizasyon Talebi.xlsm', m), XLSM); await toastBekle(p, 'kurye belgesinin kaynağı'); await bekle(p, 300);
    denet('bölge rolünde paylaşılan kitap yüklenmez, nerede yükleneceği söylenir; kaynağa dokunulmaz', (await pencere(p)) === '' && (await p.evaluate(DEPO)).kaynak.is === 25, await sonToast(p));
    await K.ctx.close();

    /* ============ G. Bilgisayar ============ */
    console.log('G. Bilgisayar');
    const M = await baglam(true), m = M.p;
    await rolKur(m, 'koor-mih', '#/kt/mih');
    await dosyaSec(m, '[data-act=gmAl]', [D_MIH]); await toastBekle(m, 'Alındı'); await bekle(m, 900);
    await git(m, '#/kt/mih/ata/5'); await bekle(m, 400);
    denet('kitap henüz yüklenmemişse atama ekranı bunu söyler (düğme kaybolmaz)', /Kurye belgesi için çalışma kitabını yükleyin/.test(await metin(m)) && !!(await m.$('.btn[data-h="/kt/mih/belge"]')), (await metin(m)).slice(0, 300));
    await git(m, '#/kt/mih/plan'); await m.click('[data-act=ktAtaKip][data-v=tab]'); await bekle(m, 400); await m.click('[data-act=ktHafta][data-v="7"]'); await bekle(m, 400);
    denet('kitap yüklenmeden de tablo uygulamadaki planlamadan dolar', (await m.evaluate(() => Array.from(document.querySelectorAll('.uttab:not(.utpr) tbody tr')).map((r) => r.children[1].innerText + ' ' + r.children[5].innerText + '-' + r.children[7].innerText + ' ' + r.children[9].innerText).join('|'))) === 'XX18999P KUZEYKENT- |XX18888P KUZEYKENT-GÜNEYKENT ŞD|XX19999P KUZEYKENT-BATIKENT ŞD|XX16666P UYDURMA İL-UYDURMA İL Şİ', await m.evaluate(() => Array.from(document.querySelectorAll('.uttab:not(.utpr) tbody tr')).map((r) => r.innerText).join('|')));
    await git(m, '#/kt/mih/belge');
    await dosyaSec(m, '[data-act=kbSec]', D_KITAP, 'Kitap okundu'); await kaynakKaydet(m);
    L = await satirlar(m);
    denet('bilgisayarda liste', L.length === 22 && !!(await m.$('.seg.sub button.on[data-h="/kt/mih/belge"]')));
    await ekran(m, 'kb_pc_liste');
    await m.click('[data-act=kbHafta][data-v="7"]'); await bekle(m, 350); denet('bilgisayarda gelecek hafta: uygulamada planlananlar listede', (await satirlar(m)).length === 5); await ekran(m, 'kb_pc_gelecek');
    await git(m, '#/kt/mih/ata/5'); await bekle(m, 300); await m.evaluate(() => document.querySelector('.uchava').scrollIntoView({ block: 'start' })); await ekran(m, 'uc_pc');
    await git(m, '#/kt/mih/plan'); await bekle(m, 400); denet('bilgisayarda taşıma tablosu', (await m.evaluate(() => document.querySelectorAll('.uttab:not(.utpr) tbody tr').length)) === 5); await ekran(m, 'ut_pc');
    await belgeAc(m, 'UT-26-0001'); B = await belgeDurum(m);
    const olcu = await m.evaluate(() => { const s = document.querySelector('.kbon svg').getBoundingClientRect(), k = document.querySelector('.kbon').getBoundingClientRect(); return { w: Math.round(s.width), kw: Math.round(k.width), oran: s.height / s.width }; });
    denet('bilgisayarda belge: önizleme A4 oranında, en çok 860 punto genişlikte ortalı', B.d === 'Hazır' && B.resim === 3 && olcu.w <= 860 && olcu.w > 600 && Math.abs(olcu.oran - 841.89 / 595.28) < 0.01, olcu);
    await ekran(m, 'kb_pc_belge', true);
    await m.click('[data-act=kbBuyut]'); await bekle(m, 400);
    denet('“Büyüt” önizlemeyi genişletir', await m.evaluate(() => document.querySelector('.kbon').classList.contains('buyuk') && document.querySelector('.kbon svg').getBoundingClientRect().width > document.querySelector('.kbon').getBoundingClientRect().width * 1.5));
    await M.ctx.close();

    denet('sayfada hata yok', sayfaHata.length === 0, sayfaHata.slice(0, 5));
  } catch (e) {
    hata.push('beklenmeyen hata: ' + (e && e.stack || e)); console.error(e);
  }
  await br.close(); srv.close();
  console.log('\n' + gecen + ' denetim geçti' + (hata.length ? ', ' + hata.length + ' KALDI:\n  - ' + hata.join('\n  - ') : ''));
  process.exit(hata.length ? 1 : 0);
})();
