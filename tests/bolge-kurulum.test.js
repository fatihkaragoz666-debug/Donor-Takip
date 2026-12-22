'use strict';
/*
 * Bölge kurulumu uçtan uca testi (gerçek tarayıcı, Chromium). Yalnız uydurma veri kullanılır (tests/tr-ornek.js: birbirine bağlı üç Türkiye
 * tablosu; kişiler “UYDURMA …”). İşlemler ekrandaki düğmelerle yapılır.
 *
 *  A. Koordinasyon: Türkiye Geneli › Bölge kurulumu (18 bölge, sayılar), kurulum paketini kaydetme ve paylaşma, bölge sayfasındaki kart.
 *  B. “Uygulamasını aç” (önizleme): bölgenin uygulaması aynı veriyle açılır; önizleme boyunca cihazın kalıcı verisi (localStorage,
 *     IndexedDB) bir bayt değişmez, hatırlatma / bildirim / otomatik yedek köprüleri çağrılmaz; çıkınca iz kalmaz.
 *  C. Bölge cihazı: paket seçilince etkisi gösterilir, onayla yüklenir (geri dönüş noktası, Değişiklik Kaydı); ikinci yükleme hiçbir şey
 *     eklemez, bölgenin kendi değişikliği korunur; başka bölgenin paketi, değişmiş paket, Personel ve Koordinasyon rolü reddedilir;
 *     “Yedekten yükle” ile seçilen paket verinin yerine geçmez.
 *  D. Bilgisayar: 18 bölgenin paketi klasöre yazılır.
 *
 * Çalıştırma: npm i playwright && npx playwright install chromium; node tests/bolge-kurulum.test.js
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
const BUGUN = '2026-12-22', EKRAN = process.env.DT_EKRAN || '';

// uydurma Türkiye tabloları ve beklenen sayılar (uygulamanın kendi modülleriyle, tarayıcı dışında üretilir)
global.window = global;
['defaults', 'logic', 'xlsx-io', 'xlsx-tablo', 'harcama', 'eslesme', 'denetim', 'ice-aktar', 'gm', 'koor-tablo', 'koor-es', 'koor-mih', 'koor-mali', 'bolge-kur'].forEach((f) => require(path.join(WWW, 'js', f + '.js')));
const DT = global.DT, BK = global.BK, IA = global.IA;
const O = require('./tr-ornek.js')(DT, global.XLSXIO, DT.serial(2026, 12, 22)), B = O.b;
const BI = 1, KOD = DT.MERKEZLER[BI][2], AD = DT.MERKEZLER[BI][1], BASKA = 5;   // sınanan bölge: Batı Akdeniz; başka bölge: Doğu Anadolu
const b64 = (u8) => Buffer.from(u8).toString('base64');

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

// köprü taklidi: çağrılar sayılır (önizlemede hatırlatma, bildirim, otomatik yedek, Power BI ve merkez paketi köprüsü çağrılmamalı)
const KOPRU = (masaustu) => {
  const say = (ad) => { const c = JSON.parse(sessionStorage.getItem('__cagri') || '{}'); c[ad] = (c[ad] || 0) + 1; sessionStorage.setItem('__cagri', JSON.stringify(c)); };
  window.__dosya = []; window.__kurulum = []; window.__toast = [];
  const b = {
    appVersion: () => (masaustu ? '1.0.74' : '1.0.107'), hasOutlook: () => false, sonHata: () => '', copyText: () => {}, shareText: () => {}, shareWhatsApp: () => {}, shareEmail: () => {},
    shareFile: (x, ad, mime, konu, metin) => { window.__dosya.push({ b64: x, ad: ad, konu: konu, metin: metin, paylas: true }); },
    saveFile: (x, ad) => { window.__dosya.push({ b64: x, ad: ad }); setTimeout(() => window.onNativeFileSaved && window.onNativeFileSaved(true), 10); },
    ayarAc: () => {}, toast: () => {}, whatsappUygulamalari: () => '[]', panoOku: () => '', ocrSec: () => true, bildirimIzniIste: () => {},
    hatirlatmaKur: () => { say('hatirlatmaKur'); }, hatirlatmaDurum: () => '{}', hatirlatmaDene: () => { say('hatirlatmaDene'); },
    giBildirimKur: () => { say('giBildirimKur'); }, giBildirimDurum: () => '{}'
  };
  if (masaustu) {
    b.otoYedekYaz = (ad) => { say('otoYedekYaz'); return JSON.stringify({ ok: true, yol: ad, klasor: 'C:\\Belgeler', boyut: 1, sayi: 1, sha: 'deneme' }); };
    b.otoYedekKlasorAc = () => true; b.sayfaHatasi = () => true;
    b.kurulumPaketYaz = (ad, metin) => { window.__kurulum.push({ ad: ad, metin: metin }); return JSON.stringify({ ok: true, yol: 'C:\\Belgeler\\Donör Takip\\Bölge kurulum paketleri\\2026-12-22\\' + ad, klasor: 'C:\\Belgeler\\Donör Takip\\Bölge kurulum paketleri\\2026-12-22', boyut: metin.length, sha: 'deneme' }); };
    b.kurulumKlasorAc = () => true;
  }
  window.AndroidBridge = b;
};

// cihazın kalıcı verisinin anlık görüntüsü: localStorage’ın tamamı ve IndexedDB’deki her anahtarın içerik özeti
const ANLIK = async () => {
  const ozet = (v) => {
    let h = 2166136261 >>> 0; const kat = (s) => { for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } };
    const yuru = (x) => {
      if (x == null || typeof x !== 'object') { kat(typeof x + ':' + String(x) + ';'); return; }
      if (x instanceof ArrayBuffer) x = new Uint8Array(x);
      if (ArrayBuffer.isView(x)) { kat('B' + x.length + ':'); const u = new Uint8Array(x.buffer, x.byteOffset, x.byteLength); for (let i = 0; i < u.length; i++) { h ^= u[i]; h = Math.imul(h, 16777619) >>> 0; } return; }
      if (Array.isArray(x)) { kat('[' + x.length); x.forEach(yuru); return; }
      Object.keys(x).sort().forEach((k) => { kat('{' + k + '='); yuru(x[k]); });
    };
    yuru(v); return h.toString(16);
  };
  const G = window.localStorage, ls = {};
  for (let i = 0; i < G.length; i++) { const k = G.key(i); ls[k] = G.getItem(k); }
  const ss = []; for (let i = 0; i < sessionStorage.length; i++) ss.push(sessionStorage.key(i));
  const db = await new Promise((res, rej) => { const r = indexedDB.open('donorTakip', 1); r.onupgradeneeded = () => r.result.createObjectStore('dosya'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const idb = await new Promise((res) => { const o = {}; const c = db.transaction('dosya').objectStore('dosya').openCursor(); c.onsuccess = () => { const x = c.result; if (!x) return res(o); o[x.key] = ozet(x.value); x.continue(); }; });
  db.close();
  return { ls: ls, idb: idb, ss: ss };
};

let gecen = 0; const hata = [];
function denet(ad, kosul, ayrinti) {
  if (kosul) { gecen++; console.log('  ✓ ' + ad); } else { hata.push(ad); console.log('  ✗ ' + ad + (ayrinti !== undefined ? ' → ' + (typeof ayrinti === 'string' ? ayrinti : JSON.stringify(ayrinti)) : '')); }
}

(async () => {
  const srv = sunucu(); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const TABAN = 'http://127.0.0.1:' + srv.address().port + '/index.html?today=' + BUGUN;
  const br = await chromium.launch();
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
  const git = async (p, h) => { await p.evaluate((x) => { location.hash = x; }, h); await bekle(p, 350); };
  const yenidenAc = async (p, h) => { await p.evaluate((x) => { location.hash = x || '#/'; location.reload(); }, h); await p.waitForFunction(() => window.DTApp && document.querySelector('#view').children.length); await bekle(p, 700); };
  const metin = (p, s) => p.evaluate((q) => { const e = document.querySelector(q); return e ? e.innerText : ''; }, s || '#view');
  const sonToast = (p) => p.evaluate(() => (document.querySelector('#toast') || {}).textContent || '');
  const ekran = async (p, ad) => { if (EKRAN) { fs.mkdirSync(EKRAN, { recursive: true }); await p.screenshot({ path: path.join(EKRAN, ad + '.png') }); } };
  const dosyaSec = async (p, tikla, ad, icerik) => { const [fc] = await Promise.all([p.waitForEvent('filechooser'), tikla()]); await fc.setFiles({ name: ad, mimeType: 'application/json', buffer: Buffer.from(icerik) }); await bekle(p, 500); };
  const rolKur = async (p, r) => { await p.evaluate(async (rol) => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('donorTakip.gecmisAktarim', '1'); if (rol) localStorage.setItem('donorTakip.rol', rol);
    await new Promise((res) => { const q = indexedDB.deleteDatabase('donorTakip'); q.onsuccess = q.onerror = q.onblocked = () => res(); }); }, r); await yenidenAc(p, '#/'); };
  const tablolariAl = (p) => p.evaluate(async (o) => { const coz = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
    for (const a of ['es', 'mih', 'mali']) await DTApp.gmAl(coz(o[a]), 'UYDURMA_' + a + '.xlsx'); return ['es', 'mih', 'mali'].map((a) => DTApp.kt(a) ? DTApp.kt(a).n : 0); }, { es: b64(O.es), mih: b64(O.mih), mali: b64(O.mali) });
  // IndexedDB’deki eşleşme kayıt sayısı beklenen değere gelene kadar bekler (kayıt kısa bir gecikmeyle yazılır)
  const esBekle = async (p, n) => { for (let k = 0; k < 60; k++) { const v = await p.evaluate(async () => { const db = await new Promise((res) => { const r = indexedDB.open('donorTakip', 1); r.onupgradeneeded = () => r.result.createObjectStore('dosya'); r.onsuccess = () => res(r.result); });
    const es = await new Promise((res) => { const g = db.transaction('dosya').objectStore('dosya').get('eslesme'); g.onsuccess = () => res(g.result); g.onerror = () => res(null); }); db.close(); return es && es.kayitlar ? es.kayitlar.length : -1; }); if (v === n) return true; await p.waitForTimeout(250); } return false; };
  const sonDosya = (p) => p.evaluate(() => { const d = window.__dosya[window.__dosya.length - 1]; if (!d) return null; const b = atob(d.b64), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    return { ad: d.ad, paylas: !!d.paylas, konu: d.konu || '', metin: new TextDecoder('utf-8').decode(u) }; });

  try {
    /* ============ A. Koordinasyon: Bölge kurulumu ============ */
    console.log('A. Koordinasyon · Türkiye Geneli › Bölge kurulumu');
    const K = await baglam(false), p = K.p;
    await rolKur(p, 'koordinasyon');
    const n3 = await tablolariAl(p);
    denet('üç Türkiye tablosu alındı', n3[0] === B.es && n3[1] === B.mih && n3[2] === B.mali, n3);
    await git(p, '#/gm/kurulum'); await bekle(p, 400);
    const kur = await p.evaluate(() => ({ seg: Array.from(document.querySelectorAll('.seg button')).map((x) => x.textContent.trim()), satir: document.querySelectorAll('.bklist .bkit').length,
      dugme: document.querySelectorAll('.bklist [data-act=bkOnizle]').length, baslik: document.querySelector('#title').textContent, kaynak: document.querySelectorAll('.gmdf.var').length }));
    denet('“Bölge kurulumu” sayfası Türkiye Geneli sekmelerinde; 18 bölge listelenir', kur.seg.indexOf('Bölge kurulumu') >= 0 && kur.satir === 18 && kur.kaynak === 3 && /Bölge kurulumu/.test(kur.baslik), kur);
    const bb = B.bolge[BI], satir = await p.evaluate((i) => document.querySelectorAll('.bklist .bkit')[i].innerText, BI);
    denet('bölgenin sayıları Türkiye tablolarıyla aynı (eşleşme, gelen / verilen devir, süreç, harcama, personel)',
      satir.indexOf(bb.es + ' eşleşme') >= 0 && satir.indexOf(bb.gelen + ' gelen') >= 0 && satir.indexOf(bb.giden + ' verilen') >= 0 && satir.indexOf(bb.surec + ' donör süreci') >= 0 && satir.indexOf(bb.gider + ' harcama') >= 0 && satir.indexOf('3 personel') >= 0, satir);
    await ekran(p, 'a1_kurulum');
    await p.click('.bklist .bkit:nth-child(' + (BI + 1) + ') [data-act=bkKaydet]'); await p.waitForFunction(() => window.__dosya.length === 1); await bekle(p, 200);
    const d1 = await sonDosya(p), P1 = JSON.parse(d1.metin), v1 = BK.dogrula(P1);
    denet('“Paketi kaydet”: DonorTakip_Kurulum_' + KOD + '_' + BUGUN + '.json, bütünlük özeti tutuyor', d1.ad === 'DonorTakip_Kurulum_' + KOD + '_' + BUGUN + '.json' && v1.ok && P1.bolge.kod === KOD, [d1.ad, v1.hata]);
    denet('paket yalnız o bölgenin kayıtlarını taşır', P1.ozet.eslesme === bb.es && P1.ozet.donor === bb.surec && P1.ozet.harcama === bb.gider && P1.listeler.personel.length === 3 && P1.uygulama === '1.0.107', P1.ozet);
    denet('eski sürümün yedek denetimi paketi reddeder (yedek sanıp verinin yerine koymaz)', IA.dogrula(P1).ok === false);
    await p.click('.bklist .bkit:nth-child(' + (BASKA + 1) + ') [data-act=bkPaylas]'); await p.waitForFunction(() => window.__dosya.length === 2); await bekle(p, 200);
    const d2 = await sonDosya(p), P2 = JSON.parse(d2.metin);
    denet('“Paylaş”: paket dosya olarak paylaşılır, açıklamada nasıl yükleneceği yazar', d2.paylas && d2.ad.indexOf('_' + DT.MERKEZLER[BASKA][2] + '_') > 0 && /Kurulum paketini yükle/.test(d2.konu + ' ' + (await p.evaluate(() => window.__dosya[1].metin))) && BK.dogrula(P2).ok, d2.ad);
    await git(p, '#/gm/bolge/' + KOD); await bekle(p, 300);
    const bk = await p.evaluate(() => ({ kart: /Bölgenin uygulaması · Türkiye tablolarından/.test(document.querySelector('#view').innerText), dugme: document.querySelectorAll('[data-act=bkOnizle],[data-act=bkKaydet],[data-act=bkPaylas]').length }));
    denet('bölge sayfasında (Türkiye Geneli › Bölgeler) aynı üç düğme', bk.kart && bk.dugme === 3, bk);
    await ekran(p, 'a2_bolge_sayfasi');
    // Koordinasyon cihazında paket yüklenmez
    await git(p, '#/ayarlar/yedek');
    await dosyaSec(p, () => p.click('[data-act=importJson]'), d1.ad, d1.metin);
    const kr = await metin(p, '#sheet');
    denet('Koordinasyon rolünde kurulum paketi yüklenmez (bölge cihazında yüklenir)', /Kurulum paketi yüklenmedi/.test(kr) && /bölge cihazında yüklenir/.test(kr), kr.slice(0, 200));
    await p.click('#sheet [data-act=closeSheet].btn'); await bekle(p, 200);

    /* ============ B. Önizleme: bölgenin uygulamasını aç ============ */
    console.log('B. “Uygulamasını aç”: önizleme');
    await git(p, '#/gm/kurulum'); await bekle(p, 300);
    await p.evaluate(() => sessionStorage.removeItem('__cagri'));
    await p.click('.bklist .bkit:nth-child(' + (BI + 1) + ') [data-act=bkOnizle]');
    await p.waitForFunction(() => !!document.querySelector('#onizbant'), null, { timeout: 20000 });
    await p.waitForFunction(() => window.DTApp && document.querySelector('#view').children.length); await bekle(p, 1200);
    const S0 = await p.evaluate(ANLIK);
    const o1 = await p.evaluate(() => ({ bant: document.querySelector('#onizbant').innerText, rol: DTApp.nav.rol(), kod: DT.MERKEZ.kod, il: DT.MERKEZ.il, kbm: DT.MERKEZ.kbm.length, donor: DTApp.state().donors.length, harcama: DTApp.state().harcama.length,
      personel: DTApp.state().lists.personel.slice(), dugme: Array.from(document.querySelectorAll('.anabtn .gt')).map((x) => x.textContent), evad: (document.querySelector('.evad') || {}).textContent || '', hash: location.hash }));
    denet('önizleme bandı her sayfanın üstünde: bölge adı ve “değişiklikler saklanmaz”', o1.bant.indexOf('ÖNİZLEME · ' + DT.MERKEZLER[BI][0].replace(' GVM', '')) >= 0 && /saklanmaz/.test(o1.bant) && /Koordinasyon’a dön/.test(o1.bant), o1.bant);
    denet('bölgenin uygulaması Birim Yöneticisi görünümünde, bölgenin merkeziyle açılır', o1.rol === 'koordinator' && o1.kod === KOD && o1.il === DT.MERKEZLER[BI][3] && o1.kbm >= 1 && o1.evad.indexOf(KOD) >= 0, o1);
    denet('ana sayfa bölge modelinde: EŞLEŞME, MİHMANDARLIK, MALİ İŞLER, DONÖR KAYIT VE ARŞİV', ['EŞLEŞME', 'MİHMANDARLIK', 'MALİ İŞLER', 'DONÖR KAYIT VE ARŞİV'].every((x) => o1.dugme.indexOf(x) >= 0), o1.dugme);
    denet('donör süreçleri, harcamalar ve personel Türkiye tablolarından geldi', o1.donor === bb.surec && o1.harcama === bb.gider && o1.personel.length === 3 && o1.personel.every((x) => /^UYDURMA PERSONEL/.test(x)), [o1.donor, o1.harcama, o1.personel]);
    await ekran(p, 'b1_onizleme_ana');
    await git(p, '#/g/eslesme'); await bekle(p, 600);
    const esN = await p.evaluate(() => { const m = document.querySelector('#view').innerText; return { metin: m.slice(0, 400) }; });
    await ekran(p, 'b2_onizleme_eslesme');
    for (const h of ['#/es/kayitlar', '#/es/kontrol', '#/donorler', '#/kartlar', '#/hastalar', '#/takip/surec', '#/g/harcama', '#/dashboard', '#/plan/takvim', '#/ayarlar', '#/ayarlar/merkez', '#/ayarlar/listeler', '#/gm', '#/turkiye']) { await git(p, h); }
    await git(p, '#/kartlar'); await bekle(p, 300); await ekran(p, 'b3_onizleme_kartlar');
    const hataVar = await p.evaluate(() => /Bir hata oluştu/.test(document.querySelector('#view').innerText));
    denet('bölgenin sayfaları (eşleşme, kontrol, donör kayıt, kartlar, süreç, harcama, dashboard, ayarlar) hatasız açılır', !hataVar && !sayfaHata.length, sayfaHata.slice(0, 3));
    // önizlemede değişiklik: yeni donör, rol denemesi
    const o2 = await p.evaluate(async () => { const s = DTApp.state(); s.donors.push(Object.assign(DT.emptyDonor(), { id: 'ONIZ1', ad: 'UYDURMA ÖNİZLEME DONÖRÜ', hk: 'UYD-HK-9999', dno: 'T990000000001' })); DTApp.commit(); await new Promise((r) => setTimeout(r, 400));
      return { donor: DTApp.state().donors.length }; });
    await git(p, '#/ayarlar'); await p.click('[data-act=rolSecAc]'); await bekle(p, 250);
    const rolDugme = await p.evaluate(() => Array.from(document.querySelectorAll('#sheet [data-act]')).map((x) => [x.getAttribute('data-act'), x.getAttribute('data-v') || x.getAttribute('data-rol') || '', x.textContent.trim().slice(0, 30)]));
    const koorSec = rolDugme.filter((x) => /Koordinasyon Birimi/.test(x[2]))[0], gmSec = rolDugme.filter((x) => /^Genel Müdürlük/.test(x[2]))[0];
    await p.evaluate(() => { const b = Array.from(document.querySelectorAll('#sheet [data-act]')).filter((x) => /Koordinasyon Birimi/.test(x.textContent))[0]; if (b) b.click(); }); await bekle(p, 500);
    const o3 = await p.evaluate(() => ({ rol: DTApp.nav.rol(), toast: (document.querySelector('#toast') || {}).textContent || '', bant: !!document.querySelector('#onizbant') }));
    denet('önizlemede Koordinasyon rolü seçilmez', !!koorSec && o3.rol === 'koordinator' && /Önizlemede Koordinasyon rolü seçilmez/.test(o3.toast) && o3.bant, [o3, rolDugme.length]);
    await p.evaluate(() => { const s = document.querySelector('#sheet'); if (s && !s.hidden) { const b = s.querySelector('[data-act=closeSheet]'); if (b) b.click(); } }); await bekle(p, 200);
    await git(p, '#/ayarlar'); await p.click('[data-act=rolSecAc]'); await bekle(p, 250);
    await p.evaluate(() => { const b = document.querySelector('#sheet [data-act=rolSec][data-v=genel]'); if (b) b.click(); }); await bekle(p, 600);
    const o4 = await p.evaluate(() => ({ rol: DTApp.nav.rol(), gercekRol: window.localStorage.getItem('donorTakip.rol'), bant: !!document.querySelector('#onizbant') }));
    denet('önizlemede başka görünüm denenebilir (Genel Müdürlük); cihazın rolü (Koordinasyon) değişmez', !!gmSec && o4.rol === 'genel' && o4.gercekRol === 'koordinasyon' && o4.bant, o4);
    await yenidenAc(p, '#/'); await bekle(p, 600);
    const o5 = await p.evaluate(() => ({ bant: !!document.querySelector('#onizbant'), donor: DTApp.state().donors.length, rol: DTApp.nav.rol(), cagri: JSON.parse(sessionStorage.getItem('__cagri') || '{}') }));
    denet('önizleme sayfa yenilenince sürer; önizlemedeki değişiklik oturum boyunca durur', o5.bant && o5.donor === bb.surec + 1 && o2.donor === bb.surec + 1 && o5.rol === 'genel', o5);
    denet('önizlemede hatırlatma, bildirim ve otomatik yedek köprüleri çağrılmaz', !o5.cagri.hatirlatmaKur && !o5.cagri.giBildirimKur && !o5.cagri.otoYedekYaz && !o5.cagri.hatirlatmaDene, o5.cagri);
    const S1 = await p.evaluate(ANLIK);
    const onizAnahtar = Object.keys(S1.idb).filter((k) => k.indexOf('oniz/') === 0), disIdb = (S) => { const o = {}; Object.keys(S.idb).forEach((k) => { if (k.indexOf('oniz/') !== 0) o[k] = S.idb[k]; }); return o; };
    denet('önizleme boyunca cihazın kalıcı verisi değişmez: localStorage ve IndexedDB (Koordinasyon tabloları dahil) aynı', JSON.stringify(S0.ls) === JSON.stringify(S1.ls) && JSON.stringify(disIdb(S0)) === JSON.stringify(disIdb(S1)),
      { ls: Object.keys(S1.ls).filter((k) => S0.ls[k] !== S1.ls[k]), idb: Object.keys(S1.idb).filter((k) => k.indexOf('oniz/') !== 0 && S0.idb[k] !== S1.idb[k]) });
    denet('önizlemenin verisi yalnız kendi alanında (IndexedDB “oniz/…”, oturum belleği)', onizAnahtar.indexOf('oniz/eslesme') >= 0 && Object.keys(S1.ls).every((k) => !/oniz/.test(k)) && S1.ss.some((k) => k.indexOf('donorTakip.oniz:') === 0), onizAnahtar);
    // çıkış
    await p.click('#onizbant [data-act=bkOnizCik]');
    await p.waitForFunction(() => !document.querySelector('#onizbant') && window.DTApp && document.querySelector('#view').children.length, null, { timeout: 20000 }); await bekle(p, 1500);
    const S2 = await p.evaluate(ANLIK);
    const o6 = await p.evaluate(async () => ({ rol: DTApp.nav.rol(), hash: location.hash, es: DTApp.kt('es') ? DTApp.kt('es').n : 0, donor: DTApp.state().donors.length, kod: DT.MERKEZ.kod,
      dk: (await DTApp.degisiklik()).filter((x) => x.is === 'olay').map((x) => x.kay) }));
    const dkHaric = (o) => { const y = {}; Object.keys(o).forEach((k) => { if (!/dk|degisiklik/i.test(k)) y[k] = o[k]; }); return y; };
    denet('“Koordinasyon’a dön”: Koordinasyon rolü, tabloları ve sayfası yerinde', o6.rol === 'koordinasyon' && o6.hash === '#/gm/kurulum' && o6.es === B.es && o6.donor === 0 && o6.kod !== KOD, o6);
    denet('çıkınca önizlemeden iz kalmaz (oturum belleği ve “oniz/” boş); cihazın verisi önizleme öncesiyle aynı',
      !S2.ss.some((k) => /oniz/.test(k)) && !Object.keys(S2.idb).some((k) => k.indexOf('oniz/') === 0) && JSON.stringify(dkHaric(S2.ls)) === JSON.stringify(dkHaric(S0.ls)) && JSON.stringify(dkHaric(disIdb(S2))) === JSON.stringify(dkHaric(disIdb(S0))),
      { ss: S2.ss, idb: Object.keys(S2.idb).filter((k) => S0.idb[k] !== S2.idb[k]), ls: Object.keys(S2.ls).filter((k) => S0.ls[k] !== S2.ls[k]) });
    denet('Değişiklik Kaydı: paketin kaydedildiği, paylaşıldığı ve bölgenin uygulamasının açıldığı yazılı',
      o6.dk.indexOf('Bölge kurulum paketi kaydedildi') >= 0 && o6.dk.indexOf('Bölge kurulum paketi paylaşıldı') >= 0 && o6.dk.indexOf('Bölgenin uygulaması açıldı (önizleme)') >= 0, o6.dk);
    await K.ctx.close();

    /* ============ C. Bölge cihazı: kurulum paketini yükleme ============ */
    console.log('C. Bölge cihazı · kurulum paketi');
    const R = await baglam(false), q = R.p;
    await rolKur(q, '');
    const c0 = await q.evaluate(() => ({ merkez: !!DTApp.nav.merkez(), metin: document.querySelector('#view').innerText, dugme: document.querySelectorAll('[data-act=kurulumYukle]').length }));
    denet('yeni cihazda Ana Sayfa “Kurulum paketini yükle” önerir', !c0.merkez && /Merkezinizi seçin/.test(c0.metin) && c0.dugme >= 1, c0.dugme);
    await ekran(q, 'c1_yeni_cihaz');
    // Personel görünümünde yüklenmez
    await q.evaluate(() => { localStorage.setItem('donorTakip.rol', 'personel'); }); await yenidenAc(q, '#/ayarlar/yedek');
    const persVar = await q.evaluate(() => !!document.querySelector('[data-act=importJson]'));
    if (persVar) { await dosyaSec(q, () => q.click('[data-act=importJson]'), d1.ad, d1.metin); const pm = await metin(q, '#sheet'); denet('Personel görünümünde kurulum paketi yüklenmez', /Birim Yöneticisi yükler/.test(pm), pm.slice(0, 160)); await q.evaluate(() => { const b = document.querySelector('#sheet [data-act=closeSheet].btn'); if (b) b.click(); }); }
    else denet('Personel görünümünde veri aktarma sayfası kapalı', true);
    await q.evaluate(() => { localStorage.removeItem('donorTakip.rol'); }); await yenidenAc(q, '#/');
    // değişmiş paket ve başka bölgenin paketi
    const bozuk = JSON.parse(d1.metin); bozuk.donors[0].ad = 'BAŞKA AD';
    await dosyaSec(q, () => q.click('[data-act=kurulumYukle]'), d1.ad, JSON.stringify(bozuk));
    const bz = await metin(q, '#sheet');
    denet('yolda değişmiş paket reddedilir; cihazdaki veriye dokunulmaz', /Kurulum paketi yüklenmedi/.test(bz) && /değişmiş ya da bozulmuş/.test(bz) && (await q.evaluate(() => DTApp.state().donors.length)) === 0, bz.slice(0, 200));
    await q.click('#sheet [data-act=closeSheet].btn'); await bekle(q, 200);
    // asıl yükleme
    await dosyaSec(q, () => q.click('[data-act=kurulumYukle]'), d1.ad, d1.metin);
    const pl = await q.evaluate(() => ({ metin: document.querySelector('#sheet').innerText, satir: Array.from(document.querySelectorAll('#sheet table.bkplan tr')).slice(1).map((tr) => Array.from(tr.children).map((td) => td.textContent.trim())), ok: !!document.querySelector('#kpOk') }));
    denet('yüklemeden önce paketin etkisi gösterilir: pakette / eklenecek / cihazda var', pl.ok && pl.satir.length === 3 && pl.satir[0][1] === String(bb.es) && pl.satir[0][2] === String(bb.es) && pl.satir[0][3] === '0' && pl.satir[1][2] === String(bb.surec) && pl.satir[2][2] === String(bb.gider) &&
      /merkezi .* olarak ayarlanacak/.test(pl.metin) && /hiçbir kayıt silinmez/.test(pl.metin) && /Bütünlük özeti doğrulandı/.test(pl.metin), pl);
    await ekran(q, 'c2_paket_onizleme');
    await q.click('#kpOk'); await q.waitForFunction(() => DTApp.state().donors.length > 0, null, { timeout: 30000 }); await esBekle(q, bb.es); await bekle(q, 400);
    const c1 = await q.evaluate(async () => { const s = DTApp.state(); await new Promise((r) => setTimeout(r, 400));
      const db = await new Promise((res) => { const r = indexedDB.open('donorTakip', 1); r.onsuccess = () => res(r.result); });
      const es = await new Promise((res) => { const g = db.transaction('dosya').objectStore('dosya').get('eslesme'); g.onsuccess = () => res(g.result); }); db.close();
      return { kod: DT.MERKEZ.kod, merkez: s.settings.merkez.kod, donor: s.donors.length, harcama: s.harcama.length, es: es && es.kayitlar ? es.kayitlar.length : -1, personel: s.lists.personel.slice(), hastane: s.lists.hastane.length, kurulum: s.settings.kurulum && s.settings.kurulum.kod,
        dk: (await DTApp.degisiklik()).filter((x) => x.is === 'olay').map((x) => x.kay + ' · ' + ((x.f[0] || [])[2] || '')), hash: location.hash, toast: (document.querySelector('#toast') || {}).textContent || '',
        gelen: es.kayitlar.filter((r) => r.devir === 'Devreden GVM').length, giden: es.kayitlar.filter((r) => r.devir === 'Devir Yapılan GVM').length }; });
    denet('paket yüklendi: merkez, eşleşme kayıtları, donör süreçleri, harcamalar ve personel hazır', c1.kod === KOD && c1.merkez === KOD && c1.donor === bb.surec && c1.harcama === bb.gider && c1.es === bb.es && c1.personel.length === 3 && c1.kurulum === KOD, c1);
    denet('devirler bölgenin gözünden: gelen “Devreden GVM”, verilen “Devir Yapılan GVM”', c1.gelen === bb.gelen && c1.giden === bb.giden, [c1.gelen, c1.giden]);
    denet('Değişiklik Kaydı’nda “Kurulum paketi yüklendi” (dosya adı, sayılar, bütünlük)', c1.dk.some((x) => /^Kurulum paketi yüklendi/.test(x) && x.indexOf(d1.ad) >= 0 && /bütünlük özeti doğrulandı/.test(x)), c1.dk);
    await git(q, '#/ayarlar/yedek'); await bekle(q, 300);
    const gd = await metin(q);
    denet('yüklemeden önce geri dönüş noktası alındı', /Kurulum paketi öncesi/.test(gd), gd.slice(0, 300));
    // bölge tablosunda sütunu olmayan Türkiye bilgileri kayıtta salt okunur görünür
    const trYol = await q.evaluate(async () => { const db = await new Promise((res) => { const r = indexedDB.open('donorTakip', 1); r.onsuccess = () => res(r.result); });
      const es = await new Promise((res) => { const g = db.transaction('dosya').objectStore('dosya').get('eslesme'); g.onsuccess = () => res(g.result); }); db.close();
      const r = es.kayitlar.filter((x) => x.tr && x.tr.meslek)[0], d = DTApp.state().donors.filter((x) => x.tr && x.tr.cesit)[0], dn = DTApp.state().donors.filter((x) => x.trNot)[0];
      return { es: r ? r.id : '', donor: d ? d.id : '', notlu: dn ? dn.id : '' }; });
    await git(q, '#/es/kayit/' + trYol.es); await bekle(q, 400);
    const tr1 = await metin(q);
    await git(q, '#/donor/' + trYol.donor); await bekle(q, 400);
    const tr2 = await metin(q);
    await git(q, '#/donor/' + trYol.notlu); await bekle(q, 400);
    const tr3 = await metin(q);
    denet('eşleşme kaydında ve donör sayfasında “Türkiye tablosundan” bilgileri (meslek, talep çeşidi, durma sözcüklü not ayrı)', !!trYol.es && !!trYol.donor && /Türkiye tablosundan/.test(tr1) && /UYDURMA MESLEK/.test(tr1) && /Doğum yılı/.test(tr1) &&
      /Türkiye tablosundan/.test(tr2) && /Talep çeşidi/.test(tr2) && /TÜM SÜREÇ/.test(tr2) && (!trYol.notlu || /Türkiye tablosundaki not/.test(tr3)), [trYol, tr1.length, tr2.length]);
    await git(q, '#/'); await bekle(q, 300); await ekran(q, 'c3_bolge_hazir');
    await git(q, '#/g/eslesme'); await bekle(q, 500); await ekran(q, 'c4_bolge_eslesme');
    await git(q, '#/takip/surec'); await bekle(q, 400); await ekran(q, 'c5_bolge_surec');
    await yenidenAc(q, '#/'); await bekle(q, 500);
    const c2 = await q.evaluate(() => ({ donor: DTApp.state().donors.length, kod: DT.MERKEZ.kod, hata: /Bir hata oluştu/.test(document.querySelector('#view').innerText) }));
    denet('uygulama yeniden açılınca veri yerinde', c2.donor === bb.surec && c2.kod === KOD && !c2.hata, c2);
    // bölge bir kaydı değiştirir; paket yeniden yüklenir
    const degAd = await q.evaluate(() => { const s = DTApp.state(), d = s.donors[0]; d.tel = '0500 000 00 00'; d.aciklama = 'BÖLGENİN KENDİ NOTU'; DTApp.commit(); return d.ad; });
    await bekle(q, 400);
    await git(q, '#/ayarlar/veri'); await bekle(q, 300);
    const veriDugme = await q.evaluate(() => !!document.querySelector('[data-act=kurulumYukle]'));
    await dosyaSec(q, () => q.click('[data-act=kurulumYukle]'), d1.ad, d1.metin);
    const p2 = await q.evaluate(() => ({ metin: document.querySelector('#sheet').innerText, ok: !!document.querySelector('#kpOk'), satir: Array.from(document.querySelectorAll('#sheet table.bkplan tr')).slice(1).map((tr) => Array.from(tr.children).map((td) => td.textContent.trim())) }));
    denet('aynı paket ikinci kez: eklenecek kayıt yok, “Yükle” düğmesi çıkmaz (Ayarlar › Excel aktarma)', veriDugme && !p2.ok && /Paketteki her şey bu cihazda var/.test(p2.metin) && p2.satir.every((s) => s[2] === '0'), p2);
    await q.click('#sheet [data-act=closeSheet].btn'); await bekle(q, 200);
    const c3 = await q.evaluate((ad) => { const d = DTApp.state().donors.filter((x) => x.ad === ad)[0]; return { tel: d.tel, not: d.aciklama, donor: DTApp.state().donors.length }; }, degAd);
    denet('bölgenin kendi değişikliği yerinde', c3.tel === '0500 000 00 00' && c3.not === 'BÖLGENİN KENDİ NOTU' && c3.donor === bb.surec, c3);
    // “Yedekten yükle” ile seçilen paket verinin yerine geçmez
    await git(q, '#/ayarlar/yedek'); await bekle(q, 200);
    await dosyaSec(q, () => q.click('[data-act=importJson]'), d1.ad, d1.metin);
    const yd = await metin(q, '#sheet');
    denet('“Yedekten yükle” ile seçilen paket yedek sayılmaz: kurulum önizlemesi açılır, veri değiştirilmez', /^Kurulum paketi · /.test(yd.trim()) && !/Yedekten yükle/.test(yd) && !/değiştirilecek/.test(yd), yd.slice(0, 160));
    await q.click('#sheet [data-act=closeSheet].btn'); await bekle(q, 200);
    // başka bölgenin paketi
    await dosyaSec(q, () => q.click('[data-act=importJson]'), d2.ad, d2.metin);
    const bs = await metin(q, '#sheet');
    denet('başka bölgenin paketi reddedilir', /Kurulum paketi yüklenmedi/.test(bs) && /başka bölgenin/.test(bs) && (await q.evaluate(() => DTApp.state().donors.length)) === bb.surec, bs.slice(0, 200));
    await q.click('#sheet [data-act=closeSheet].btn'); await bekle(q, 200);
    // güncellenmiş paket: Koordinasyon’da sonradan eklenen kayıtlar bölgeye yalnız eksik olarak gelir
    const yeniP = JSON.parse(d1.metin); delete yeniP._butunluk;
    yeniP.donors.push(Object.assign(DT.emptyDonor(), { id: 'YENI1', ad: 'UYDURMA SONRADAN EKLENEN', hk: 'UYD-HK-8888', dno: 'T990000000088', sk: DT.serial(2026, 12, 28) }));
    yeniP.olusturma = '2026-12-23T09:00:00.000Z';
    await dosyaSec(q, () => q.click('[data-act=importJson]'), 'DonorTakip_Kurulum_' + KOD + '_2026-12-23.json', BK.metin(yeniP));
    const p3 = await q.evaluate(() => ({ ok: !!document.querySelector('#kpOk'), satir: Array.from(document.querySelectorAll('#sheet table.bkplan tr')).slice(1).map((tr) => Array.from(tr.children).map((td) => td.textContent.trim())) }));
    denet('güncel paket: yalnız yeni gelen 1 donör süreci eklenecek', p3.ok && p3.satir[0][2] === '0' && p3.satir[1][2] === '1' && p3.satir[1][3] === String(bb.surec) && p3.satir[2][2] === '0', p3.satir);
    await q.click('#kpOk'); await q.waitForFunction((n) => DTApp.state().donors.length === n, bb.surec + 1, { timeout: 15000 }); await bekle(q, 500);
    const c4 = await q.evaluate((ad) => { const s = DTApp.state(), d = s.donors.filter((x) => x.ad === ad)[0]; return { donor: s.donors.length, harcama: s.harcama.length, tel: d.tel, yeni: s.donors.some((x) => x.ad === 'UYDURMA SONRADAN EKLENEN') }; }, degAd);
    denet('eksik eklendi; var olan kayıtlar ve bölgenin değişikliği olduğu gibi', c4.donor === bb.surec + 1 && c4.harcama === bb.gider && c4.tel === '0500 000 00 00' && c4.yeni, c4);
    await R.ctx.close();

    /* ---- C2. bölge, eşleşme içe aktarmasından Türkiye tablosunu seçerse: tamamı alınmaz, yalnız bölgenin kayıtları ---- */
    console.log('C2. Bölge cihazı · eşleşme içe aktarmasında Türkiye tablosu');
    const R2 = await baglam(false), q2 = R2.p;
    await rolKur(q2, '');
    const xlsxSec = async (tikla) => { const [fc] = await Promise.all([q2.waitForEvent('filechooser'), tikla()]); await fc.setFiles({ name: 'UYDURMA_TURKIYE_ESLESME.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from(O.es) }); };
    await git(q2, '#/ayarlar/veri'); await bekle(q2, 300);
    await xlsxSec(() => q2.click('[data-act=esPick]'));
    await q2.waitForFunction(() => !document.querySelector('#sheet').hidden, null, { timeout: 30000 }); await bekle(q2, 300);
    const t1 = await metin(q2, '#sheet');
    denet('merkezi seçilmemiş cihazda Türkiye tablosu alınmaz: önce merkez', /Türkiye eşleşme tablosu/.test(t1) && /540 kayıt · 18 bölge/.test(t1) && /Önce bu cihazın merkezini seçin/.test(t1) && !/değiştirilecek/.test(t1), t1.slice(0, 260));
    await q2.click('#sheet .btn[data-act=closeSheet]'); await bekle(q2, 200);
    await q2.evaluate((kod) => { DTApp.state().settings.merkez = DT.merkezVarsayilan(kod); DTApp.commit(); }, KOD); await bekle(q2, 400);
    await yenidenAc(q2, '#/ayarlar/veri'); await bekle(q2, 400);
    await xlsxSec(() => q2.click('[data-act=esPick]'));
    await q2.waitForFunction(() => !!document.querySelector('#sheet table.bkplan'), null, { timeout: 30000 }); await bekle(q2, 300);
    const t2 = await q2.evaluate(() => ({ metin: document.querySelector('#sheet').innerText, satir: Array.from(document.querySelectorAll('#sheet table.bkplan tr')).slice(1).map((tr) => Array.from(tr.children).map((td) => td.textContent.trim())), ok: !!document.querySelector('#kpOk') }));
    denet('Türkiye tablosu bölge tablosunun yerine geçmez: yalnız bölgenin ' + bb.es + ' kaydı ayrılır ve etkisi gösterilir', t2.ok && /^Türkiye tablosundan · /.test(t2.metin.trim()) && /bölge tablonuzun yerine geçmez/.test(t2.metin) &&
      t2.satir[0][1] === String(bb.es) && t2.satir[0][2] === String(bb.es) && t2.satir[1][1] === '0' && !/değiştirilecek/.test(t2.metin), t2);
    await q2.click('#kpOk'); await esBekle(q2, bb.es); await bekle(q2, 500);
    const t3 = await q2.evaluate(async () => { const db = await new Promise((res) => { const r = indexedDB.open('donorTakip', 1); r.onsuccess = () => res(r.result); });
      const es = await new Promise((res) => { const g = db.transaction('dosya').objectStore('dosya').get('eslesme'); g.onsuccess = () => res(g.result); }); db.close();
      return { n: es && es.kayitlar ? es.kayitlar.length : -1, kendi: es.kayitlar.filter((r) => r.devir !== 'Devreden GVM').every((r) => r.gvm === DT.MERKEZ.gvm), adli: es.kayitlar.filter((r) => /UYDURMA HASTA/.test(r.hasta || '')).length,
        dk: (await DTApp.degisiklik()).filter((x) => x.is === 'olay').map((x) => x.kay), kurulum: !!DTApp.state().settings.kurulum }; });
    denet('yalnız bölgenin kayıtları alındı (540 değil ' + bb.es + '); hasta adı gelmedi; Değişiklik Kaydı’nda yazılı', t3.n === bb.es && t3.kendi && t3.adli === 0 && t3.dk.indexOf('Türkiye tablosundan bölge kayıtları alındı') >= 0 && !t3.kurulum, t3);
    await git(q2, '#/ayarlar/veri'); await bekle(q2, 300);
    await xlsxSec(() => q2.click('[data-act=esPick]'));
    await q2.waitForFunction(() => !!document.querySelector('#sheet table.bkplan'), null, { timeout: 30000 }); await bekle(q2, 300);
    const t4 = await q2.evaluate(() => ({ metin: document.querySelector('#sheet').innerText, ok: !!document.querySelector('#kpOk') }));
    denet('aynı Türkiye tablosu ikinci kez: eklenecek kayıt yok', !t4.ok && /bütün kayıtları bu cihazda var/.test(t4.metin), t4.metin.slice(0, 300));
    await R2.ctx.close();

    /* ============ D. Bilgisayar: 18 paketin klasöre yazılması ============ */
    console.log('D. Bilgisayar · 18 bölgenin paketi');
    const M = await baglam(true), m = M.p;
    await rolKur(m, 'koordinasyon');
    await tablolariAl(m);
    await git(m, '#/gm/kurulum'); await bekle(m, 500);
    const dolu = B.bolge.filter((x) => x.es || x.surec || x.gider || x.personel).length;
    const hd = await m.evaluate(() => (document.querySelector('[data-act=bkHepsi]') || {}).textContent || '');
    denet('bilgisayarda “' + dolu + ' bölgenin paketini klasöre kaydet” düğmesi', hd.indexOf(dolu + ' bölgenin paketini klasöre kaydet') >= 0, hd);
    await ekran(m, 'd1_bilgisayar_kurulum');
    await m.click('[data-act=bkHepsi]');
    await m.waitForFunction(() => /kurulum paketi kaydedildi/.test((document.querySelector('#sheet') || {}).innerText || ''), null, { timeout: 60000 });
    const yz = await m.evaluate(() => ({ n: window.__kurulum.length, adlar: window.__kurulum.map((x) => x.ad), metin: document.querySelector('#sheet').innerText, paketler: window.__kurulum.map((x) => x.metin) }));
    const hepsiTamam = yz.paketler.every((t, i) => { const P = JSON.parse(t); return BK.dogrula(P).ok && yz.adlar[i] === 'DonorTakip_Kurulum_' + P.bolge.kod + '_' + BUGUN + '.json'; });
    const toplamEs = yz.paketler.reduce((a, t) => a + JSON.parse(t).eslesme.kayitlar.filter((r) => r.devir !== 'Devreden GVM').length, 0), toplamSurec = yz.paketler.reduce((a, t) => a + JSON.parse(t).donors.length, 0);
    denet(dolu + ' paket yazıldı; hepsinin bütünlük özeti tutuyor', yz.n === dolu && new Set(yz.adlar).size === dolu && hepsiTamam && yz.metin.indexOf(dolu + ' kurulum paketi kaydedildi') >= 0, [yz.n, yz.metin.slice(0, 120)]);
    denet('paketlerin toplamı Türkiye tablosuyla tutar: her eşleşme kaydı kendi bölgesinde bir kez, her süreç bir bölgede', toplamEs === B.es && toplamSurec === B.mih, [toplamEs, B.es, toplamSurec, B.mih]);
    const hkNot = await m.evaluate(() => document.querySelector('#view').innerText);
    denet('“Hasta Kodu” sütununa kod yerine yazılan ad hiçbir pakete girmez; sayısı Koordinasyon’a söylenir (' + B.hastaAd + ' kayıt)', yz.paketler.every((t) => t.indexOf('UYDURMA HASTA') < 0) && B.hastaAd > 0 &&
      hkNot.indexOf('eşleşme tablosunda ' + B.hastaAd + ' kayıtta “Hasta Kodu” sütununda kod yerine yazı') >= 0 && /paketlerine alınmaz/.test(hkNot), hkNot.slice(-420));
    await m.click('#sheet .btn[data-act=closeSheet]'); await bekle(m, 200);
    // bilgisayarda önizleme: otomatik yedek köprüsü çağrılmaz
    await m.evaluate(() => sessionStorage.removeItem('__cagri'));
    await m.click('.bklist .bkit:nth-child(' + (BI + 1) + ') [data-act=bkOnizle]');
    await m.waitForFunction(() => !!document.querySelector('#onizbant'), null, { timeout: 20000 }); await bekle(m, 1500);
    const mo = await m.evaluate(async () => { await DTApp.otoYedek(true); return { cagri: JSON.parse(sessionStorage.getItem('__cagri') || '{}'), kod: DT.MERKEZ.kod, menu: (document.querySelector('#dtYan') || document.body).innerText.slice(0, 600) }; });
    denet('bilgisayarda önizleme: bölgenin menüsü açılır, otomatik yedek yazılmaz', mo.kod === KOD && !mo.cagri.otoYedekYaz && /MİHMANDARLIK/i.test(mo.menu), mo.cagri);
    await ekran(m, 'd2_bilgisayar_onizleme');
    await m.click('#onizbant [data-act=bkOnizCik]');
    await m.waitForFunction(() => !document.querySelector('#onizbant') && window.DTApp && document.querySelector('#view').children.length, null, { timeout: 20000 }); await bekle(m, 800);
    denet('bilgisayarda “Koordinasyon’a dön” çalışır', (await m.evaluate(() => DTApp.nav.rol())) === 'koordinasyon');
    await M.ctx.close();

    /* ============ E. Koordinasyon · Donör Kayıt ve Arşiv (bölge modelindeki bölüm) ============ */
    console.log('E. Koordinasyon · Donör Kayıt ve Arşiv');
    const A = await baglam(false), a = A.p;
    await rolKur(a, 'koordinasyon');
    await tablolariAl(a);
    await git(a, '#/'); await bekle(a, 500);
    const e1 = await a.evaluate(() => Array.from(document.querySelectorAll('.anabtn')).map((x) => [x.querySelector('.gt').textContent, x.getAttribute('data-h'), (x.querySelector('.gc') || {}).textContent || '']));
    const adlar = e1.map((x) => x[0]).filter((x) => x !== '18 BÖLGE'), ai = e1.findIndex((x) => x[0] === 'DONÖR KAYIT VE ARŞİV');
    denet('Koordinasyon ana sayfası bölge modelinde: EŞLEŞME, MİHMANDARLIK, MALİ İŞLER, DONÖR KAYIT VE ARŞİV, DASHBOARD', adlar.join('|') === 'EŞLEŞME|MİHMANDARLIK|MALİ İŞLER|DONÖR KAYIT VE ARŞİV|DASHBOARD' &&
      e1[ai][1] === '/kt/arsiv' && /bağışçı · \d+ hasta/.test(e1[ai][2]), e1);
    await ekran(a, 'e1_koor_ana');
    await git(a, '#/kt/arsiv'); await bekle(a, 400);
    const e2 = await a.evaluate(() => ({ kart: Array.from(document.querySelectorAll('.gcards .gcard')).map((x) => [x.querySelector('.ct').textContent, x.getAttribute('data-h'), (x.querySelector('.cn') || {}).textContent || '']), sekme: (document.querySelector('#tabs button.on') || {}).textContent || '', baslik: document.querySelector('#title').textContent }));
    const bagisciN = new Set(B.kisi.map((x) => x.unit)).size;
    denet('bölüm sayfası: Donör Kartları, Hasta Kartları, Donör Kayıt, Arşiv, Bağışçı Giderleri; Ana Sayfa’nın bölümü', e2.kart.map((x) => x[0]).join('|') === 'Donör Kartları|Hasta Kartları|Donör Kayıt|Arşiv|Bağışçı Giderleri' && e2.kart[0][2] === String(bagisciN) &&
      e2.kart[0][1] === '/kt/arsiv/donorler' && /Ana Sayfa/.test(e2.sekme) && +e2.kart[2][2] + +e2.kart[3][2] === B.mih, e2);
    await ekran(a, 'e2_koor_arsiv');
    await git(a, '#/kt/es'); await bekle(a, 400);
    const e3 = await a.evaluate(() => ({ masa: Array.from(document.querySelectorAll('.kemasa .kebtn .gt')).map((x) => x.textContent), seg: Array.from(document.querySelectorAll('.seg.sub button')).map((x) => x.textContent.replace(/\d+$/, '').trim()) }));
    denet('Eşleşme bölümünde kart düğmeleri yok (kartlar tek yerde: Donör Kayıt ve Arşiv)', e3.masa.indexOf('DONÖR KARTLARI') < 0 && e3.masa.indexOf('HASTA KARTLARI') < 0 && e3.seg.indexOf('Donör kartları') < 0 && e3.masa.indexOf('BEKLEYENLER') >= 0, e3);
    // süreci ve gideri olan bağışçının kartı
    const sg = B.surecler.filter((x) => x.toplandi && x.sira % 2 === 0)[0], pg = B.kisi[sg.kisi], syok = B.kisi.findIndex((x, j) => !B.surecler.some((z) => z.kisi === j));
    await git(a, '#/kt/arsiv/donorler'); await bekle(a, 400);
    await a.fill('#kekq', pg.unit); await bekle(a, 500);
    const e4a = await a.evaluate(() => ({ n: document.querySelectorAll('#kekl .item').length, yol: (document.querySelector('#kekl .item') || { getAttribute: () => '' }).getAttribute('data-h'), seg: Array.from(document.querySelectorAll('.seg.sub button')).map((x) => x.textContent) }));
    denet('Donör Kartları listesi arşiv bölümünde; arama Unit No’dan bulur', e4a.n === 1 && /^\/kt\/arsiv\/donor\/\d+$/.test(e4a.yol) && e4a.seg.indexOf('Donör kartları') >= 0 && e4a.seg.indexOf('Bağışçı giderleri') >= 0, e4a);
    await a.click('#kekl .item'); await bekle(a, 500);
    const e4 = await a.evaluate(() => { const v = document.querySelector('#view'), bas = Array.from(v.querySelectorAll('.sec-title')).map((x) => x.textContent);
      const sonra = (ad) => { const t = Array.from(v.querySelectorAll('.sec-title')).filter((x) => x.textContent.indexOf(ad) === 0)[0]; return t && t.nextElementSibling ? t.nextElementSibling : null; };
      const mih = sonra('Mihmandarlık süreçleri'), mali = sonra('Bağışçı giderleri');
      return { bas: bas, mih: mih ? mih.querySelectorAll('.item').length : -1, mihYol: mih && mih.querySelector('.item') ? mih.querySelector('.item').getAttribute('data-h') : '', mali: mali ? mali.querySelectorAll('.item').length : -1, ad: (v.querySelector('.dvit .n') || {}).textContent, hash: location.hash, sekme: (document.querySelector('#tabs button.on') || {}).textContent || '' }; });
    const tutar = (3200.5 + sg.sira + 4100 + 850).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    denet('Donör Kartı tek sayfada: eşleşmeler, mihmandarlık süreci (iş emri) ve bağışçı giderleri (toplam ' + tutar + ' ₺)', e4.ad === pg.ad && e4.mih === 1 && /^\/kt\/mih\/kart\/\d+$/.test(e4.mihYol) && e4.mali === 3 &&
      e4.bas.some((x) => x.indexOf('Bağışçı giderleri') === 0 && x.indexOf(tutar) >= 0) && e4.bas.some((x) => /^Eşleşmeler/.test(x)) && /Ana Sayfa/.test(e4.sekme), e4);
    await ekran(a, 'e3_donor_karti'); await a.evaluate(() => { const t = Array.from(document.querySelectorAll('#view .sec-title')).filter((x) => /^Mihmandarlık süreçleri/.test(x.textContent))[0]; if (t) t.scrollIntoView(); }); await bekle(a, 200); await ekran(a, 'e4_donor_karti_surec');
    // hasta kartı
    await git(a, '#/kt/arsiv/hasta/' + encodeURIComponent(pg.hk.toLowerCase())); await bekle(a, 500);
    const e5 = await a.evaluate(() => { const v = document.querySelector('#view'); const t = Array.from(v.querySelectorAll('.sec-title')).filter((x) => x.textContent.indexOf('Mihmandarlık süreçleri') === 0)[0];
      return { baslik: document.querySelector('#title').textContent, mih: t && t.nextElementSibling ? t.nextElementSibling.querySelectorAll('.item').length : -1, gider: Array.from(v.querySelectorAll('.sec-title')).some((x) => /^Bağışçı giderleri/.test(x.textContent)) }; });
    denet('Hasta Kartı: hastanın mihmandarlık süreci hasta kodundan; gider bölümü yalnız Donör Kartı’nda', e5.baslik === 'Hasta Kartı' && e5.mih === 1 && !e5.gider, e5);
    // süreci olmayan bağışçı
    await git(a, '#/kt/arsiv/donor/' + syok); await bekle(a, 400);
    const e6 = await metin(a);
    denet('süreci olmayan bağışçının kartı: “iş emri yok”, gider bağlanmaz', /mihmandarlık iş emri yok/.test(e6) && /Gider yalnız mihmandarlık süreci olan bağışçıya bağlanır/.test(e6), e6.slice(-400));
    // eski yollar
    await git(a, '#/kt/es/bagisci/' + syok); const eski1 = await a.evaluate(() => document.querySelector('#title').textContent);
    await git(a, '#/kt/es/donorler'); const eski2 = await a.evaluate(() => !!document.querySelector('#kekq'));
    denet('eski kart yolları (/kt/es/bagisci, /kt/es/donorler) aynı sayfaları açar', eski1 === 'Donör Kartı' && eski2, [eski1, eski2]);
    // birim rolleri: yalnız kendi tablosu
    await a.evaluate(() => localStorage.setItem('donorTakip.rol', 'koor-es')); await yenidenAc(a, '#/kt/arsiv'); await bekle(a, 500);
    const e7 = await a.evaluate(() => Array.from(document.querySelectorAll('.gcards .gcard .ct')).map((x) => x.textContent));
    await git(a, '#/kt/arsiv/donor/' + sg.kisi); await bekle(a, 400);
    const e7k = await a.evaluate(() => Array.from(document.querySelectorAll('#view .sec-title')).map((x) => x.textContent));
    denet('Koordinasyon · Eşleşme rolü: bölümde yalnız kartlar; kartta mihmandarlık ve gider bilgisi yok', e7.join('|') === 'Donör Kartları|Hasta Kartları' && e7k.some((x) => /^Eşleşmeler/.test(x)) && !e7k.some((x) => /Mihmandarlık|gider/i.test(x)), [e7, e7k]);
    await a.evaluate(() => localStorage.setItem('donorTakip.rol', 'koor-mih')); await yenidenAc(a, '#/kt/arsiv'); await bekle(a, 500);
    const e8 = await a.evaluate(() => ({ kart: Array.from(document.querySelectorAll('.gcards .gcard .ct')).map((x) => x.textContent), ana: null }));
    await git(a, '#/kt/arsiv/donorler'); await bekle(a, 300);
    const e8k = await a.evaluate(() => ({ kapali: /görünümünde kapalı|Erişim yok/.test(document.querySelector('#view').innerText + document.querySelector('#title').textContent), liste: !!document.querySelector('#kekq') }));
    await git(a, '#/'); await bekle(a, 300);
    const e8a = await a.evaluate(() => Array.from(document.querySelectorAll('.anabtn .gt')).map((x) => x.textContent));
    denet('Koordinasyon · Mihmandarlık rolü: bölümde Donör Kayıt ve Arşiv; eşleşme kartları kapalı', e8.kart.join('|') === 'Donör Kayıt|Arşiv' && e8k.kapali && !e8k.liste && e8a.filter((x) => x !== '18 BÖLGE').join('|') === 'MİHMANDARLIK|DONÖR KAYIT VE ARŞİV|DASHBOARD', [e8, e8k, e8a]);
    await A.ctx.close();
    denet('hiçbir sayfada betik hatası yok', !sayfaHata.length, sayfaHata.slice(0, 4));
  } catch (e) { hata.push('test yarıda kaldı: ' + e.message); console.error(e); }
  await br.close(); srv.close();
  console.log('\nBölge kurulumu (uçtan uca) testleri: ' + gecen + ' / ' + (gecen + hata.length) + ' geçti');
  if (hata.length) { console.log('Tutmayanlar:\n  - ' + hata.join('\n  - ')); process.exit(1); }
})();
