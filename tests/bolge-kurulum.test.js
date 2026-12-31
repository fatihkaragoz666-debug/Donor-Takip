'use strict';
/*
 * Bölge kurulumu uçtan uca testi (gerçek tarayıcı, Chromium). Yalnız uydurma veri kullanılır (tests/tr-ornek.js: birbirine bağlı üç Türkiye
 * tablosu; kişiler “UYDURMA …”). İşlemler ekrandaki düğmelerle yapılır.
 *
 *  A. Koordinasyon: Türkiye Geneli › Veri akışı (18 bölge, sayılar), kurulum paketini kaydetme ve paylaşma, bölge sayfasındaki kart.
 *  B. “Bölgeye gir” (Koordinasyon görünümü): bölgenin uygulaması aynı veriyle açılır; görünüm boyunca cihazın kalıcı verisi (localStorage,
 *     IndexedDB) bir bayt değişmez, hatırlatma / bildirim / otomatik yedek köprüleri çağrılmaz; çıkınca iz kalmaz.
 *  C. Bölge cihazı: paket seçilince etkisi gösterilir, onayla yüklenir (geri dönüş noktası, Değişiklik Kaydı); ikinci yükleme hiçbir şey
 *     eklemez, bölgenin kendi değişikliği korunur; başka bölgenin paketi, değişmiş paket, Personel ve Koordinasyon rolü reddedilir;
 *     “Yedekten yükle” ile seçilen paket verinin yerine geçmez.
 *  D. Bilgisayar: 18 bölgenin paketi klasöre yazılır.
 *  E. Koordinasyon · Donör Kayıt ve Arşiv (bölge modelindeki bölüm).
 *  F. Veri akışı (1.0.108): yeni cihazda “Bölgenizi seçin”; bölge bildirimi (bölge → Koordinasyon); mutabakat; bölgedeki bilginin Türkiye
 *     tablosuna işlenmesi; yalnız bölgede olan kaydın tabloya eklenmesi; bildirimle bölgeye giriş ve bölge değiştirme; güncelleme paketiyle
 *     var olan donör sürecinde boş alanların dolması.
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
const BUGUN = '2026-12-22', EKRAN = process.env.DT_EKRAN || '', HIZLI = !!process.env.DT_HIZLI;   // DT_HIZLI=1: yalnız A ve F bölümleri (geliştirirken)

// uydurma Türkiye tabloları ve beklenen sayılar (uygulamanın kendi modülleriyle, tarayıcı dışında üretilir)
global.window = global;
['defaults', 'logic', 'toplama', 'tckn', 'xlsx-io', 'xlsx-tablo', 'harcama', 'eslesme', 'denetim', 'ice-aktar', 'gm', 'koor-tablo', 'koor-es', 'koor-mih', 'koor-mali', 'bolge-kur'].forEach((f) => require(path.join(WWW, 'js', f + '.js')));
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
    appVersion: () => (masaustu ? '1.0.75' : '1.0.108'), hasOutlook: () => false, sonHata: () => '', copyText: () => {}, shareText: () => {}, shareWhatsApp: () => {}, shareEmail: () => {},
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
    console.log('A. Koordinasyon · Türkiye Geneli › Veri akışı');
    const K = await baglam(false), p = K.p;
    await rolKur(p, 'koordinasyon');
    const n3 = await tablolariAl(p);
    denet('üç Türkiye tablosu alındı', n3[0] === B.es && n3[1] === B.mih && n3[2] === B.mali, n3);
    await git(p, '#/gm/kurulum'); await bekle(p, 400);
    const kur = await p.evaluate(() => ({ seg: Array.from(document.querySelectorAll('.seg button')).map((x) => x.textContent.trim()), satir: document.querySelectorAll('.bklist .bkit').length,
      dugme: document.querySelectorAll('.bklist [data-act=bkGir]').length, baslik: document.querySelector('#title').textContent, kaynak: document.querySelectorAll('.gmdf.var').length,
      al: !!document.querySelector('[data-act=bildirimYukle]'), akis: (document.querySelector('.akis') || {}).textContent || '' }));
    denet('“Veri akışı” sayfası Türkiye Geneli sekmelerinde; 18 bölge, her birinde “Bölgeye gir”, üstte “Bölge bildirimi al”', kur.seg.indexOf('Veri akışı') >= 0 && kur.satir === 18 && kur.dugme === 18 && kur.kaynak === 3 && /Veri akışı/.test(kur.baslik) && kur.al && /Bildirim.*Mutabakat/.test(kur.akis), kur);
    const bb = B.bolge[BI], satir = await p.evaluate((i) => document.querySelectorAll('.bklist .bkit')[i].innerText, BI);
    denet('bölgenin sayıları Türkiye tablolarıyla aynı (eşleşme, gelen / verilen devir, süreç, harcama, personel)',
      satir.indexOf(bb.es + ' eşleşme') >= 0 && satir.indexOf(bb.gelen + ' gelen') >= 0 && satir.indexOf(bb.giden + ' verilen') >= 0 && satir.indexOf(bb.surec + ' donör süreci') >= 0 && satir.indexOf(bb.gider + ' harcama') >= 0 && satir.indexOf('3 personel') >= 0, satir);
    await ekran(p, 'a1_kurulum');
    await p.click('.bklist .bkit:nth-child(' + (BI + 1) + ') [data-act=bkKaydet]'); await p.waitForFunction(() => window.__dosya.length === 1); await bekle(p, 200);
    const d1 = await sonDosya(p), P1 = JSON.parse(d1.metin), v1 = BK.dogrula(P1);
    denet('“Paketi kaydet”: DonorTakip_Kurulum_' + KOD + '_' + BUGUN + '.json, bütünlük özeti tutuyor', d1.ad === 'DonorTakip_Kurulum_' + KOD + '_' + BUGUN + '.json' && v1.ok && P1.bolge.kod === KOD, [d1.ad, v1.hata]);
    denet('paket yalnız o bölgenin kayıtlarını taşır', P1.ozet.eslesme === bb.es && P1.ozet.donor === bb.surec && P1.ozet.harcama === bb.gider && P1.listeler.personel.length === 3 && P1.uygulama === '1.0.108', P1.ozet);
    denet('eski sürümün yedek denetimi paketi reddeder (yedek sanıp verinin yerine koymaz)', IA.dogrula(P1).ok === false);
    await p.click('.bklist .bkit:nth-child(' + (BASKA + 1) + ') [data-act=bkPaylas]'); await p.waitForFunction(() => window.__dosya.length === 2); await bekle(p, 200);
    const d2 = await sonDosya(p), P2 = JSON.parse(d2.metin);
    denet('“Paylaş”: paket dosya olarak paylaşılır, açıklamada nasıl yükleneceği yazar', d2.paylas && d2.ad.indexOf('_' + DT.MERKEZLER[BASKA][2] + '_') > 0 && /Kurulum paketini yükle/.test(d2.konu + ' ' + (await p.evaluate(() => window.__dosya[1].metin))) && BK.dogrula(P2).ok, d2.ad);
    await git(p, '#/gm/bolge/' + KOD); await bekle(p, 300);
    const bk = await p.evaluate(() => ({ kart: /Bölgenin uygulaması/.test(document.querySelector('#view').innerText) && /bildirim alınmadı/.test(document.querySelector('#view').innerText), dugme: document.querySelectorAll('[data-act=bkGir],[data-act=bkKaydet],[data-act=bkPaylas]').length }));
    denet('bölge sayfasında (Türkiye Geneli › Bölgeler) aynı üç düğme ve bildirim durumu', bk.kart && bk.dugme === 3, bk);
    await ekran(p, 'a2_bolge_sayfasi');
    // Koordinasyon cihazında paket yüklenmez
    await git(p, '#/ayarlar/yedek');
    await dosyaSec(p, () => p.click('[data-act=importJson]'), d1.ad, d1.metin);
    const kr = await metin(p, '#sheet');
    denet('Koordinasyon rolünde kurulum paketi yüklenmez (bölge cihazında yüklenir)', /Kurulum paketi yüklenmedi/.test(kr) && /bölge cihazında yüklenir/.test(kr), kr.slice(0, 200));
    await p.click('#sheet [data-act=closeSheet].btn'); await bekle(p, 200);

    if (!HIZLI) {
    /* ============ B. Bölgeye gir: Koordinasyon görünümü ============ */
    console.log('B. “Bölgeye gir”: Koordinasyon görünümü (Türkiye tablolarından)');
    await git(p, '#/gm/kurulum'); await bekle(p, 300);
    await p.evaluate(() => sessionStorage.removeItem('__cagri'));
    await p.click('.bklist .bkit:nth-child(' + (BI + 1) + ') [data-act=bkGir]');
    await p.waitForFunction(() => !!document.querySelector('#onizbant'), null, { timeout: 20000 });
    await p.waitForFunction(() => window.DTApp && document.querySelector('#view').children.length); await bekle(p, 1200);
    const S0 = await p.evaluate(ANLIK);
    const o1 = await p.evaluate(() => ({ bant: document.querySelector('#onizbant').innerText, cik: !!document.querySelector('#onizbant [data-act=bkOnizCik]'), degis: !!document.querySelector('#onizbant [data-act=bkBolgeDegis]'), rol: DTApp.nav.rol(), kod: DT.MERKEZ.kod, il: DT.MERKEZ.il, kbm: DT.MERKEZ.kbm.length, donor: DTApp.state().donors.length, harcama: DTApp.state().harcama.length,
      personel: DTApp.state().lists.personel.slice(), dugme: Array.from(document.querySelectorAll('.anabtn .gt')).map((x) => x.textContent), evad: (document.querySelector('.evad') || {}).textContent || '', hash: location.hash }));
    denet('görünüm bandı her sayfanın üstünde: bölge adı, kaynak (Türkiye tabloları) ve “değişiklikler saklanmaz”', o1.bant.indexOf('KOORDİNASYON GÖRÜNÜMÜ · ' + DT.MERKEZLER[BI][0].replace(' GVM', '').toLocaleUpperCase('tr-TR')) >= 0 && /saklanmaz/.test(o1.bant) && /Türkiye tablolarından/.test(o1.bant) && o1.cik && o1.degis, o1.bant);
    denet('bölgenin uygulaması Birim Yöneticisi görünümünde, bölgenin merkeziyle açılır', o1.rol === 'koordinator' && o1.kod === KOD && o1.il === DT.MERKEZLER[BI][3] && o1.kbm >= 1 && o1.evad.indexOf(KOD) >= 0, o1);
    denet('ana sayfa bölge modelinde: EŞLEŞME, MİHMANDARLIK, MALİ İŞLER, DONÖR KAYIT VE ARŞİV', ['EŞLEŞME', 'MİHMANDARLIK', 'MALİ İŞLER', 'DONÖR KAYIT VE ARŞİV'].every((x) => o1.dugme.indexOf(x) >= 0), o1.dugme);
    denet('donör süreçleri, harcamalar ve personel Türkiye tablolarından geldi', o1.donor === bb.surec && o1.harcama === bb.gider && o1.personel.length === 3 && o1.personel.every((x) => /^UYDURMA PERSONEL/.test(x)), [o1.donor, o1.harcama, o1.personel]);
    await ekran(p, 'b1_onizleme_ana');
    await git(p, '#/g/eslesme'); await bekle(p, 600);
    const esN = await p.evaluate(() => { const m = document.querySelector('#view').innerText; return { metin: m.slice(0, 400) }; });
    await ekran(p, 'b2_onizleme_eslesme');
    for (const h of ['#/es/kayitlar', '#/es/kontrol', '#/donorler', '#/kartlar', '#/hastalar', '#/takip/surec', '#/g/harcama', '#/dashboard', '#/plan/takvim', '#/ayarlar', '#/ayarlar/merkez', '#/ayarlar/listeler', '#/gm', '#/turkiye']) { await git(p, h); }
    // Eşleşme › Veri Kontrolü: kuralın yazısı girilen bölgenin koduyla gelir (1.0.121’den önce her bölgede “OABKM Bağlıları” yazıyordu)
    await git(p, '#/es/kontrol'); await bekle(p, 300);
    const vk = await p.evaluate(() => ({ metin: document.querySelector('#view').innerText, kural: document.querySelectorAll('.eskon').length, sutun: ES.bagliAd() }));
    denet('Eşleşme › Veri Kontrolü girilen bölgenin koduyla yazar (“' + KOD + ' Bağlıları”); Orta Anadolu’nun kodu kalmaz',
      KOD !== 'OABKM' && vk.kural === 9 && vk.sutun === KOD + ' Bağlıları' && vk.metin.indexOf('KBM (' + KOD + ' Bağlıları) seçilmemiş') >= 0 && vk.metin.indexOf(KOD + ' Bağlıları’ndan KBM seçin') >= 0 && !/OABKM Bağlıları/.test(vk.metin), vk.metin.slice(0, 260));
    await ekran(p, 'b2_onizleme_veri_kontrolu');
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
    denet('Koordinasyon görünümünde Koordinasyon rolü seçilmez', !!koorSec && o3.rol === 'koordinator' && /Koordinasyon görünümünde Koordinasyon rolü seçilmez/.test(o3.toast) && o3.bant, [o3, rolDugme.length]);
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
    // çıkış: görünümde değişiklik yapıldı (yeni donör), önce söylenir (1.0.125)
    await p.click('#onizbant [data-act=bkOnizCik]'); await bekle(p, 800);
    const cikSor = await p.evaluate(() => { const s = document.querySelector('#sheet'); return s && !s.hidden ? s.innerText : ''; });
    denet('görünümde değişiklik yapıldıysa çıkarken söylenir: “Bu görünümdeki değişiklikler saklanmaz”', /Bu görünümdeki değişiklikler saklanmaz/.test(cikSor) && /1 değişiklik/.test(cikSor) && !!(await p.$('#onizbant')), cikSor);
    await p.click('#cfOk');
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
      o6.dk.indexOf('Bölge kurulum paketi kaydedildi') >= 0 && o6.dk.indexOf('Bölge kurulum paketi paylaşıldı') >= 0 && o6.dk.indexOf('Bölgeye girildi (Koordinasyon görünümü)') >= 0, o6.dk);
    await K.ctx.close();

    /* ============ C. Bölge cihazı: kurulum paketini yükleme ============ */
    console.log('C. Bölge cihazı · kurulum paketi');
    const R = await baglam(false), q = R.p;
    await rolKur(q, '');
    await q.waitForFunction(() => !!document.querySelector('.bolgesec'), null, { timeout: 15000 });
    const c0 = await q.evaluate(() => ({ merkez: !!DTApp.nav.merkez(), metin: document.querySelector('#view').innerText, dugme: document.querySelectorAll('[data-act=kurulumYukle]').length, bolge: document.querySelectorAll('.bolgesec [data-act=bolgeSec]').length, evad: (document.querySelector('.evad') || {}).textContent || '' }));
    denet('yeni cihazda Ana Sayfa “Bölgenizi seçin” ile açılır (hiçbir bölge varsayılmaz); kurulum paketi de doğrudan yüklenebilir', !c0.merkez && /Bölgenizi seçin/.test(c0.metin) && c0.evad === 'DONÖR TAKİP · TÜRKİYE' && c0.bolge === 18 && c0.dugme >= 1, [c0.dugme, c0.bolge, c0.evad]);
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
    await m.click('.bklist .bkit:nth-child(' + (BI + 1) + ') [data-act=bkGir]');
    await m.waitForFunction(() => !!document.querySelector('#onizbant'), null, { timeout: 20000 }); await bekle(m, 1500);
    const mo = await m.evaluate(async () => { await DTApp.otoYedek(true); return { cagri: JSON.parse(sessionStorage.getItem('__cagri') || '{}'), kod: DT.MERKEZ.kod, menu: (document.querySelector('#dtYan') || document.body).innerText.slice(0, 600) }; });
    denet('bilgisayarda Koordinasyon görünümü: bölgenin menüsü açılır, otomatik yedek yazılmaz', mo.kod === KOD && !mo.cagri.otoYedekYaz && /MİHMANDARLIK/i.test(mo.menu), mo.cagri);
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
    const adlar = e1.map((x) => x[0]).filter((x) => x !== '18 BÖLGE' && x !== 'VERİ KAYNAĞI' && x !== 'VERİ AKIŞI'), ai = e1.findIndex((x) => x[0] === 'DONÖR KAYIT VE ARŞİV');
    denet('Koordinasyon ana sayfası: bölge modelindeki bölümler (EŞLEŞME, MİHMANDARLIK, MALİ İŞLER, DONÖR KAYIT VE ARŞİV, DASHBOARD), altında 18 BÖLGE, VERİ KAYNAĞI, VERİ AKIŞI (1.0.114)', adlar.join('|') === 'EŞLEŞME|MİHMANDARLIK|MALİ İŞLER|DONÖR KAYIT VE ARŞİV|DASHBOARD' &&
      e1[5][0] === '18 BÖLGE' && e1[6][0] === 'VERİ KAYNAĞI' && e1[6][1] === '/gm/kaynak' && e1[7][0] === 'VERİ AKIŞI' && e1[7][1] === '/gm/kurulum' &&
      e1[ai][1] === '/kt/arsiv' && /bağışçı · \d+ hasta/.test(e1[ai][2]), e1);
    await ekran(a, 'e1_koor_ana');
    await git(a, '#/kt/arsiv'); await bekle(a, 400);
    const e2 = await a.evaluate(() => ({ kart: Array.from(document.querySelectorAll('.gcards .gcard')).map((x) => [x.querySelector('.ct').textContent, x.getAttribute('data-h'), (x.querySelector('.cn') || {}).textContent || '']), sekme: (document.querySelector('#tabs button.on') || {}).textContent || '', baslik: document.querySelector('#title').textContent }));
    const bagisciN = new Set(B.kisi.map((x) => x.unit)).size;
    denet('bölüm sayfası: Donör Kartları, Hasta Kartları, Donör Kayıt, Arşiv, Bağışçı Giderleri; Ana Sayfa’nın bölümü', e2.kart.map((x) => x[0]).join('|') === 'Donör Kartları|Hasta Kartları|Donör Kayıt|Arşiv|Bağışçı Giderleri' && e2.kart[0][2] === String(bagisciN) &&
      e2.kart[0][1] === '/kt/arsiv/donorler' && /Ana Sayfa/.test(e2.sekme) && +e2.kart[2][2] + +e2.kart[3][2] === B.mih, e2);
    await ekran(a, 'e2_koor_arsiv');
    await git(a, '#/kt/es'); await bekle(a, 400);
    const e3 = await a.evaluate(() => ({ masa: Array.from(document.querySelectorAll('.kemasa .kebtn .gt, .kisg .gcard .ct')).map((x) => x.textContent.toLocaleUpperCase('tr-TR')), seg: Array.from(document.querySelectorAll('.seg.sub button')).map((x) => x.textContent.replace(/\d+$/, '').trim()) }));
    denet('Eşleşme bölümünde kart düğmeleri yok (kartlar tek yerde: Donör Kayıt ve Arşiv)', e3.masa.indexOf('DONÖR KARTLARI') < 0 && e3.masa.indexOf('HASTA KARTLARI') < 0 && e3.seg.indexOf('Donör kartları') < 0 && e3.masa.indexOf('BEKLEYEN EŞLEŞMELER') >= 0, e3);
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
    const e8 = await a.evaluate(() => ({ kart: Array.from(document.querySelectorAll('.gcards .gcard .ct')).map((x) => x.textContent), yol: Array.from(document.querySelectorAll('.gcards .gcard')).slice(0, 2).map((x) => x.getAttribute('data-h')).join() }));
    await git(a, '#/kt/arsiv/donorler'); await bekle(a, 300);
    const e8k = await a.evaluate(() => ({ kapali: /görünümünde kapalı|Erişim yok/.test(document.querySelector('#view').innerText + document.querySelector('#title').textContent), liste: !!document.querySelector('#kekq') }));
    await git(a, '#/'); await bekle(a, 300);
    const e8a = await a.evaluate(() => Array.from(document.querySelectorAll('.anabtn .gt')).map((x) => x.textContent));
    denet('Koordinasyon · Mihmandarlık rolü: kartlar iş emirlerinden (/kt/mih), Donör Kayıt ve Arşiv; eşleşmeden kurulan kartlar kapalı', e8.kart.join('|') === 'Donör Kartları|Hasta Kartları|Donör Kayıt|Arşiv' && e8.yol === '/kt/mih/donorler,/kt/mih/hastalar' && e8k.kapali && !e8k.liste && e8a.filter((x) => x !== '18 BÖLGE' && x !== 'VERİ KAYNAĞI' && x !== 'VERİ AKIŞI').join('|') === 'MİHMANDARLIK|DONÖR KAYIT VE ARŞİV|DASHBOARD', [e8, e8k, e8a]);
    await A.ctx.close();
    }

    /* ============ F. Veri akışı: ilk kurulum, bölge bildirimi, mutabakat, Türkiye tablosuna işleme, bölgeye giriş ============ */
    console.log('F. Veri akışı · bölge bildirimi ve mutabakat');
    const tabN = {}; for (const a2 of ['es', 'mih', 'mali']) tabN[a2] = await global.KT.oku(await global.XLSXIO.openWorkbook(O[a2]), a2, { dosya: 'UYDURMA_' + a2 + '.xlsx', zaman: 1 });
    const bugunS = DT.serial(2026, 12, 22);
    // ---- F1. yeni cihaz: bölge seçimi → kurulum paketi ----
    const F = await baglam(false), f = F.p;
    await rolKur(f, '');
    await f.waitForFunction(() => !!document.querySelector('.bolgesec'), null, { timeout: 15000 });
    await f.click('.bolgesec [data-act=bolgeSec][data-i="' + BI + '"]'); await bekle(f, 300);
    const f0 = await metin(f, '#sheet');
    await f.click('#cfOk'); await bekle(f, 700);
    const f1 = await f.evaluate(async () => ({ kod: DT.MERKEZ.kod, il: DT.MERKEZ.il, kbm: DT.MERKEZ.kbm.length, merkez: DTApp.state().settings.merkez.kod, hastane: DTApp.state().lists.hastane.length, sabit: DTApp.state().lists.prog.Sabit1, metin: document.querySelector('#view').innerText,
      birincil: (document.querySelector('.btn.pri[data-act=kurulumYukle]') || {}).textContent || '', dk: (await DTApp.degisiklik()).filter((x) => x.is === 'olay').map((x) => x.kay) }));
    denet('bölge seçilince cihaz o bölge olarak kurulur: merkez ili, bağlı merkezler; Orta Anadolu’ya özgü hastane listesi ve program başlığı gelmez',
      new RegExp(AD).test(f0) && f1.kod === KOD && f1.merkez === KOD && f1.il === DT.MERKEZLER[BI][3] && f1.kbm >= 1 && f1.hastane === 0 && f1.sabit === KOD && f1.dk.indexOf('Bölge seçildi') >= 0, f1);
    denet('veri yokken ilk seçenek “Kurulum paketini yükle” (bölgenin verisi Türkiye tablolarından gelir)', /Bölgenizin verisini yükleyin/.test(f1.metin) && /Kurulum paketini yükle/.test(f1.birincil) && f1.metin.indexOf(KOD + ' KÖK HÜCRE BİRİMİ') >= 0, f1.metin.slice(0, 200));
    await ekran(f, 'f1_bolge_kuruldu');
    await dosyaSec(f, () => f.click('.btn.pri[data-act=kurulumYukle]'), d1.ad, d1.metin);
    await f.click('#kpOk'); await f.waitForFunction(() => DTApp.state().donors.length > 0, null, { timeout: 30000 }); await esBekle(f, bb.es); await bekle(f, 500);
    // ---- F2. bölge kendi işini yapar ----
    const is = await f.evaluate(async () => {
      const es = DTApp.es(), K = es.kayitlar, kendi = K.filter((r) => r.devir === 'Devir Yok'), sec = [], al = (fn) => { const r = kendi.filter((x) => sec.indexOf(x) < 0 && fn(x))[0]; sec.push(r); return r; };
      const s1 = al((r) => !r.durum && r.nDurum === 'Alındı'), s2 = al((r) => !r.durum && r.nDurum === 'Alındı'), s3 = al((r) => !r.durum && r.nDurum === 'Alındı');
      s1.durum = 'Nakil'; s2.durum = 'Serbest'; s3.durum = 'Nakil';                                   // bölgede bilgi var (Türkiye’de sonuç boş)
      const c1 = al((r) => !!r.durum); const eskiSonuc = c1.durum; c1.durum = c1.durum === 'Nakil' ? 'Rezerve' : 'Nakil';   // çelişki: sonuç
      const c2 = al((r) => !!r.durum && typeof r.numune === 'number'); c2.numune += 20;               // çelişki: numune tarihi 20 gün farklı
      const g1 = al((r) => !!r.durum && typeof r.numune === 'number'); g1.numune -= 1;                // gün farkı
      const y = ES.yeni(); y.id = 'BOLGEYENI'; y.unit = 'T555000000001'; y.ad = 'UYDURMA BÖLGE KAYDI'; y.cins = 'Kadın'; y.gvm = DT.MERKEZ.gvm; y.kbm = DT.MERKEZ.kbm[0]; y.devir = 'Devir Yok'; y.talep = DT.today() - 2; y.nDurum = 'Beklemede'; K.push(y);   // yalnız bölgede
      const sil = al(() => true); K.splice(K.indexOf(sil), 1);                                        // yalnız Türkiye’de
      DTApp.esDegisti();
      const s = DTApp.state(), akt = s.donors.filter((d) => !DT.durmaBayrak(d.aciklama || '').stopped && d.top != null);
      akt[0].top += 12; akt[1].aciklama = 'TOPLAMA İPTAL';                                           // süreç: çelişki (toplama tarihi) ve bölgede bilgi var (iptal)
      s.mesai = s.mesai || {}; s.settings.tablo = { saat: '07:45' };
      DTApp.commit(); await new Promise((r) => setTimeout(r, 900));
      return { es: K.length, donor: s.donors.length, s1: s1.unit, s1talep: s1.talep, c1: c1.unit, eskiSonuc: eskiSonuc, yeniSonuc: c1.durum, sil: sil.unit, topAd: akt[0].ad, iptalAd: akt[1].ad };
    });
    await esBekle(f, bb.es);
    // ---- F3. bildirim: Ayarlar › Excel aktarma ----
    await git(f, '#/ayarlar/veri'); await bekle(f, 400);
    const fa = await f.evaluate(() => Array.from(document.querySelectorAll('.aysat')).map((x) => x.querySelector('b').textContent));
    await f.click('[data-act=bildirimAc]'); await bekle(f, 300);
    const fs1 = await metin(f, '#sheet'); await ekran(f, 'f2_bildirim');
    denet('Ayarlar › Excel aktarma’da “Koordinasyon ile veri akışı”: paketi yükle, bildirim gönder; bildirim önce ne içerdiğini söyler',
      fa.indexOf('Kurulum paketini yükle') >= 0 && fa.indexOf('Koordinasyon’a bildirim gönder') >= 0 && fs1.indexOf(bb.es + ' eşleşme · ' + bb.surec + ' donör süreci · ' + bb.gider + ' harcama · 3 personel') >= 0 &&
      /ad soyadlarını, hasta kodlarını, notları ve günlük işleyişi/.test(fs1) && /T\.C\. Kimlik No içermez/.test(fs1) && /Yalnız Koordinasyon’a/.test(fs1) && /Cihazınızdaki veri değişmez/.test(fs1), fs1.slice(0, 300));
    const onceF = await f.evaluate(ANLIK);
    await f.evaluate(() => { window.__dosya = []; });
    await f.click('#sheet [data-act=bildirimKaydet]'); await f.waitForFunction(() => window.__dosya.length === 1, null, { timeout: 20000 }); await bekle(f, 500);
    const bil = await sonDosya(f), BL = JSON.parse(bil.metin), vb = BK.bildirimDogrula(BL), sonraF = await f.evaluate(ANLIK);
    denet('bildirim dosyası: DonorTakip_Bildirim_' + KOD + '_' + BUGUN + '.json; bütünlük özeti tutuyor; bölgenin güncel kayıtlarını taşır', bil.ad === 'DonorTakip_Bildirim_' + KOD + '_' + BUGUN + '.json' && vb.ok && BL.bolge.kod === KOD &&
      BL.ozet.eslesme === bb.es && BL.ozet.donor === bb.surec && BL.ozet.harcama === bb.gider && BL.eslesme.kayitlar.some((r) => r.ad === 'UYDURMA BÖLGE KAYDI') && BL.uygulama === '1.0.108', [bil.ad, vb.hata, BL.ozet]);
    denet('bildirime Personel Mesai, ayarlar, kilit ve yedek girmez; kimlik numarası yoktur', bil.metin.indexOf('mesai') < 0 && bil.metin.indexOf('07:45') < 0 && bil.metin.indexOf('"settings"') < 0 && !/"tc"|kimlik/i.test(bil.metin) && !/\b\d{11}\b/.test(bil.metin.replace(/T\d{12,14}/g, '')), Object.keys(BL));
    denet('kurulum paketi sayılmaz, eski sürüm yedek sanmaz', !BK.dogrula(BL).ok && IA.dogrula(BL).ok === false);
    const farkLs = Object.keys(sonraF.ls).filter((k) => onceF.ls[k] !== sonraF.ls[k]), farkIdb = Object.keys(sonraF.idb).filter((k) => onceF.idb[k] !== sonraF.idb[k] && !/dk|degisiklik|anlik/i.test(k));
    const f3 = await f.evaluate(async () => ({ bildirim: DTApp.state().settings.bildirim, donor: DTApp.state().donors.length, es: DTApp.es().kayitlar.length, dk: (await DTApp.degisiklik()).filter((x) => x.is === 'olay').map((x) => x.kay) }));
    denet('bildirim cihazdaki veriyi değiştirmez (yalnız “son bildirim” zamanı ve Değişiklik Kaydı yazılır)', f3.donor === bb.surec && f3.es === bb.es && f3.bildirim && f3.bildirim.zaman === BL.olusturma && f3.dk.indexOf('Bölge bildirimi kaydedildi') >= 0 &&
      farkLs.every((k) => /^donorTakip\.v1$|dk|degisiklik/i.test(k)) && !farkIdb.length, { ls: farkLs, idb: farkIdb, f3: f3, ol: BL.olusturma });
    await git(f, '#/ayarlar/merkez'); await bekle(f, 300);
    await f.click('[data-act=bildirimAc]'); await bekle(f, 250); await f.click('#sheet [data-act=bildirimPaylas]'); await f.waitForFunction(() => window.__dosya.length === 2, null, { timeout: 20000 }); await bekle(f, 300);
    const pay = await f.evaluate(() => ({ paylas: !!window.__dosya[1].paylas, konu: window.__dosya[1].konu, metin: window.__dosya[1].metin, ad: window.__dosya[1].ad, sayfa: document.querySelector('#view').innerText }));
    denet('Merkez sayfasından da gönderilir; “Paylaş” dosyayı paylaşır, açıklamada nerede açılacağı yazar; son bildirim zamanı görünür', pay.paylas && /bölge bildirimi/.test(pay.konu) && /Bölge bildirimi al/.test(pay.metin) && pay.ad === bil.ad && /Son bildirim:/.test(pay.sayfa), [pay.konu, pay.ad]);
    await git(f, '#/ayarlar/yedek'); await dosyaSec(f, () => f.click('[data-act=importJson]'), bil.ad, bil.metin);
    const fr = await metin(f, '#sheet');
    denet('bölge cihazında bildirim dosyası yüklenmez (Koordinasyon’da alınır); veri değişmez', /Bölge bildirimi alınmadı/.test(fr) && /Koordinasyon cihazında alınır/.test(fr) && (await f.evaluate(() => DTApp.state().donors.length)) === bb.surec, fr.slice(0, 200));
    await f.click('#sheet .btn[data-act=closeSheet]'); await bekle(f, 200);

    // ---- F4. güncelleme paketi: var olan donör sürecinde boş alanlar dolar ----
    const gun = await f.evaluate(() => { const s = DTApp.state(), d = s.donors.filter((x) => !DT.durmaBayrak(x.aciklama || '').stopped && x.top != null && x.hastane)[2]; const eski = { id: d.id, top: d.top, hastane: d.hastane }; d.top = null; d.hastane = ''; d.asiManual = null; DTApp.commit(); return eski; });
    await bekle(f, 400); await git(f, '#/ayarlar/veri'); await bekle(f, 300);
    await dosyaSec(f, () => f.click('[data-act=kurulumYukle]'), d1.ad, d1.metin);
    const g1 = await f.evaluate(() => ({ metin: document.querySelector('#sheet').innerText, ok: !!document.querySelector('#kpOk') }));
    denet('güncelleme: paketteki toplama tarihi ve merkez, bölgede boş duran donör sürecine dolacak diye gösterilir', g1.ok && /1 donör sürecinde boş duran 2 alan paketten dolacak/.test(g1.metin) && /toplama tarihi 1/.test(g1.metin) && /toplama merkezi 1/.test(g1.metin) && /G-CSF başlangıcı değişmez/.test(g1.metin), g1.metin.slice(0, 600));
    await f.click('#kpOk'); await bekle(f, 1500);
    const g2 = await f.evaluate((id) => { const s = DTApp.state(), d = s.donors.filter((x) => x.id === id)[0]; return { top: d.top, hastane: d.hastane, asi: d.asiManual, donor: s.donors.length, es: DTApp.es().kayitlar.length, bolgeKaydi: DTApp.es().kayitlar.some((r) => r.id === 'BOLGEYENI') }; }, gun.id);
    denet('boş alanlar doldu; dolu alanlar, G-CSF başlangıcı ve bölgenin kendi kaydı olduğu gibi (silinen eşleşme paketten geri geldi)', g2.top === gun.top && g2.hastane === gun.hastane && g2.asi == null && g2.donor === bb.surec && g2.es === bb.es + 1 && g2.bolgeKaydi, g2);
    await F.ctx.close();

    // ---- F5. Koordinasyon: bildirimi al ----
    const K2 = await baglam(false), k = K2.p;
    await rolKur(k, 'koordinasyon'); await tablolariAl(k);
    await git(k, '#/gm/kurulum'); await bekle(k, 500);
    const bozukB = JSON.parse(bil.metin); bozukB.eslesme.kayitlar[0].ad = 'BAŞKA AD';
    await dosyaSec(k, () => k.click('[data-act=bildirimYukle]'), bil.ad, JSON.stringify(bozukB));
    const kb = await metin(k, '#sheet');
    denet('yolda değişmiş bildirim reddedilir', /Bölge bildirimi alınmadı/.test(kb) && /değişmiş ya da bozulmuş/.test(kb), kb.slice(0, 200));
    await k.click('#sheet .btn[data-act=closeSheet]'); await bekle(k, 200);
    await dosyaSec(k, () => k.click('[data-act=bildirimYukle]'), bil.ad, bil.metin);
    const ka = await metin(k, '#sheet'); await ekran(k, 'f3_bildirim_al');
    denet('bildirim alınmadan önce özeti gösterilir: bölge, tarih, sayılar; Türkiye tablolarına dokunmaz', ka.indexOf('Bölge bildirimi · ' + AD) === 0 && ka.indexOf(bb.es + ' eşleşme · ' + bb.surec + ' donör süreci') >= 0 && /Türkiye tablolarını ve hiçbir kaydı değiştirmez/.test(ka) && /Bütünlük özeti doğrulandı/.test(ka), ka.slice(0, 300));
    await k.click('#bbOk'); await k.waitForFunction((kod) => location.hash === '#/gm/mutabakat/' + kod, KOD, { timeout: 15000 });
    await k.waitForFunction(() => document.querySelectorAll('.kpis.k4 .kpi').length === 4, null, { timeout: 20000 }); await bekle(k, 400);
    // ---- F6. mutabakat ----
    const MN = BK.mutabakat(tabN, BI, BL, { today: bugunS }), ON = BK.mutabakatOzet(MN);
    const m1 = await k.evaluate(() => ({ seg: Array.from(document.querySelectorAll('.seg button')).map((x) => x.textContent.trim()), kutu: Array.from(document.querySelectorAll('.kpis.k4 .kpi')).map((x) => [x.querySelector('.l').textContent, x.querySelector('.n').textContent]),
      chip: Array.from(document.querySelectorAll('.chips .chip')).map((x) => x.textContent.trim()), metin: document.querySelector('#view').innerText, tabloDeg: JSON.stringify(KT.degisimSay(DTApp.kt('es'))), dk: null }));
    denet('mutabakat sayfası: eşleşme, donör süreçleri, harcama; sayılar hesapla aynı',
      m1.seg.join('|') === 'Eşleşme' + (ON.es.yalnizTurkiye + ON.es.yalnizBolge + ON.es.bolgede + ON.es.celiski) + '|Donör süreçleri' + (ON.donor.yalnizTurkiye + ON.donor.yalnizBolge + ON.donor.bolgede + ON.donor.celiski) + '|Harcama0' &&
      JSON.stringify(m1.kutu) === JSON.stringify([['Çelişki', String(ON.es.celiski)], ['Bölgede bilgi var', String(ON.es.bolgede)], ['Yalnız bölgede', String(ON.es.yalnizBolge)], ['Yalnız Türkiye’de', String(ON.es.yalnizTurkiye)]]), [m1.seg, m1.kutu]);
    denet('farklar sınıfına göre: çelişki 2 (sonuç, 20 gün farklı numune tarihi), bölgede bilgi var 3, yalnız bölgede 1, yalnız Türkiye’de 1; 1 günlük fark çelişki sayılmaz',
      ON.es.celiski === 2 && ON.es.bolgede === 3 && ON.es.yalnizBolge === 1 && ON.es.yalnizTurkiye === 1 && ON.es.gun === 1 && ON.donor.celiski === 1 && ON.donor.bolgede === 1 && ON.harcama.yalnizBolge + ON.harcama.yalnizTurkiye === 0 &&
      m1.chip.indexOf('Gün farkı1') >= 0 && m1.tabloDeg === '{"deg":0,"yeni":0}', [ON.es, ON.donor, m1.chip]);
    await ekran(k, 'f4_mutabakat');
    await git(k, '#/gm/mutabakat/' + KOD + '/es/celiski'); await bekle(k, 300);
    const m2 = await k.evaluate(() => Array.from(document.querySelectorAll('.mfl .mfi')).map((x) => ({ ad: x.querySelector('.name').textContent, yol: x.getAttribute('data-h') || '', alan: Array.from(x.querySelectorAll('.mfa:not(.bas)')).map((a) => Array.from(a.children).map((c) => c.textContent)) })));
    const cSonuc = m2.filter((x) => x.alan.some((a) => a[0] === 'Sonuç'))[0], cNum = m2.filter((x) => x.alan.some((a) => a[0] === 'Numune tarihi'))[0];
    denet('çelişkide iki tarafın değeri yan yana (Türkiye · Bölge); kayda dokununca Türkiye tablosundaki kayıt açılır', m2.length === 2 && !!cSonuc && cSonuc.alan[0][1] === is.eskiSonuc && cSonuc.alan[0][2] === is.yeniSonuc && /^\/kt\/es\/kayit\/\d+$/.test(cSonuc.yol) && !!cNum && /\+20 gün/.test(cNum.alan[0][2]), m2);
    await ekran(k, 'f5_celiski');
    await k.evaluate(() => { window.__dosya = []; });
    await k.click('[data-act=mutExcel]'); await k.waitForFunction(() => window.__dosya.length === 1, null, { timeout: 15000 }); await bekle(k, 300);
    const xl = await k.evaluate(() => ({ ad: window.__dosya[0].ad, b64: window.__dosya[0].b64 })), wbx = await global.XLSXIO.openWorkbook(new Uint8Array(Buffer.from(xl.b64, 'base64')));
    denet('mutabakat listesi Excel’e verilir (bölgeyle çelişkiler bu listeyle konuşulur): Özet, Eşleşme, Donör süreçleri, Harcama sayfaları', xl.ad === 'Mutabakat_' + KOD + '_' + BUGUN + '.xlsx' && wbx.sheetNames.join('|') === 'Özet|Eşleşme|Donör süreçleri|Harcama', [xl.ad, wbx.sheetNames]);
    await git(k, '#/gm/mutabakat/' + KOD + '/donor'); await bekle(k, 300);
    const m3 = await metin(k);
    denet('donör süreçlerinde: bölgenin iptal yazdığı süreç “bölgede bilgi var”, 12 gün farklı toplama tarihi çelişki', m3.indexOf(is.topAd) >= 0 && /Toplama tarihi/.test(m3) && /\+12 gün/.test(m3), m3.slice(-500));
    await git(k, '#/gm/mutabakat/' + KOD + '/donor/bolgede'); await bekle(k, 300);
    const m3b = await metin(k);
    denet('  süreç durumu: Türkiye boş · Bölge İptal', m3b.indexOf(is.iptalAd) >= 0 && /Süreç durumu/.test(m3b) && /İptal/.test(m3b) && !(await k.evaluate(() => !!document.querySelector('[data-act=mutIsle]'))), m3b.slice(-400));
    // ---- F7. bölgedeki bilgiyi Türkiye tablosuna işle ----
    await git(k, '#/gm/mutabakat/' + KOD + '/es/bolgede'); await bekle(k, 400);
    const i0 = await k.evaluate(() => ({ dugme: (document.querySelector('[data-act=mutIsle]') || {}).textContent || '', metin: document.querySelector('#view').innerText }));
    await k.click('[data-act=mutIsle]'); await bekle(k, 300);
    const i1 = await metin(k, '#sheet'); await ekran(k, 'f6_isle');
    denet('“Türkiye tablosuna işle”: önce ne yazılacağı gösterilir (3 kayıt; Sonuç: Nakil 2, Serbest 1); yalnız boş hücreler', /3 kaydı Türkiye tablosuna işle/.test(i0.dugme) && /3 kayıtta 3 boş hücre/.test(i0.metin) && /Sonuç\s*3/.test(i1) && /Sonuç: Nakil 2/.test(i1) && /Sonuç: Serbest 1/.test(i1) && /Yalnız boş hücreler dolar/.test(i1) && /geri alınabilir/.test(i1), i1.slice(0, 400));
    await k.click('#miOk'); await bekle(k, 1200);
    const i2 = await k.evaluate(async (o) => { const T = DTApp.kt('es'), cU = KT.C(T, 'unit'), cD = KT.C(T, 'durum'), cT = KT.C(T, 'talep'); let s1 = null, c1 = null;
      for (let j = 0; j < T.n; j++) { if (KT.al(T, j, cU) === o.s1 && KT.al(T, j, cT) === o.s1talep) s1 = KT.al(T, j, cD); if (KT.al(T, j, cU) === o.c1) c1 = KT.al(T, j, cD); }
      return { deg: JSON.stringify(KT.degisimSay(T)), s1: s1, c1: c1, toast: (document.querySelector('#toast') || {}).textContent || '', metin: document.querySelector('#view').innerText, kutu: Array.from(document.querySelectorAll('.kpis.k4 .kpi .n')).map((x) => x.textContent),
        dk: (await DTApp.degisiklik()).filter((x) => x.is === 'olay').map((x) => x.kay + ' · ' + ((x.f[0] || [])[2] || '')) }; }, is);
    denet('işlendi: 3 boş hücre doldu (Türkiye tablosunda sonuç artık yazılı), çelişen kayıt değişmedi; değişiklik “Excel’e yazılmadı” olarak izlenir', /3 kayıt işlendi/.test(i2.toast) && i2.deg === '{"deg":3,"yeni":0}' && i2.s1 === 'Nakil' && i2.c1 === is.eskiSonuc &&
      /Excel’e yazılmamış 3 değişiklik/.test(i2.metin) && i2.kutu.join('|') === '2|0|1|1' && i2.dk.some((x) => /^Bölgedeki bilgi Türkiye eşleşme tablosuna işlendi/.test(x) && /3 kayıt, 3 hücre/.test(x)), i2);
    await ekran(k, 'f7_islendi');
    // ---- F8. yalnız bölgede olan kaydı Türkiye tablosuna ekle ----
    await git(k, '#/gm/mutabakat/' + KOD + '/es/yalnizBolge'); await bekle(k, 400);
    await k.click('[data-act=mutEkle]'); await k.waitForFunction(() => location.hash === '#/kt/es/kayit/yeni/mut' && !!document.querySelector('#ktform'), null, { timeout: 10000 }); await bekle(k, 300);
    const e0 = await k.evaluate(() => { const T = DTApp.kt('es'), v = (a) => { const el = document.querySelector('#kt_c' + KT.C(T, a)); return el ? el.value : null; }; return { unit: v('unit'), ad: v('ad'), talep: v('talep'), bolge: v('bolge'), nd: v('ndurum'), not: document.querySelector('#view').innerText.slice(0, 300) }; });
    denet('“Türkiye tablosuna ekle”: yeni kayıt formu bölgenin kaydıyla dolu açılır (Unit No, ad, talep tarihi, bölge tablodaki yazılışla); kayıt kendiliğinden eklenmez',
      e0.unit === 'T555000000001' && e0.ad === 'UYDURMA BÖLGE KAYDI' && e0.talep === '2026-12-20' && global.GM.bolgeIdx(e0.bolge) === BI && /bildirimindeki kayıttan dolduruldu/.test(e0.not) && (await k.evaluate(() => DTApp.kt('es').n)) === B.es, e0);
    await ekran(k, 'f8_ekle');
    await k.click('#ktform button[type=submit]'); await bekle(k, 500);
    if (await k.evaluate(() => !!document.querySelector('#cfOk') && !document.querySelector('#sheet').hidden)) { await k.click('#cfOk'); await bekle(k, 500); }
    await k.waitForFunction((n) => DTApp.kt('es').n === n, B.es + 1, { timeout: 10000 });
    await git(k, '#/gm/mutabakat/' + KOD + '/es'); await k.waitForFunction(() => document.querySelectorAll('.kpis.k4 .kpi').length === 4, null, { timeout: 20000 }); await bekle(k, 400);
    const e1b = await k.evaluate(() => ({ kutu: Array.from(document.querySelectorAll('.kpis.k4 .kpi .n')).map((x) => x.textContent), deg: JSON.stringify(KT.degisimSay(DTApp.kt('es'))) }));
    denet('eklenen kayıt mutabakatta artık iki tarafta da var; tabloda 3 değişiklik ve 1 yeni kayıt Excel’e yazılmayı bekliyor', e1b.kutu.join('|') === '2|0|0|1' && e1b.deg === '{"deg":3,"yeni":1}', e1b);
    // ---- F9. durum satırları, kalıcılık, eski bildirim uyarısı ----
    await git(k, '#/gm/kurulum'); await k.waitForFunction((i) => /Mutabakat \d+ fark/.test(document.querySelectorAll('.bklist .bkit')[i].innerText), BI, { timeout: 20000 });
    const va1 = await k.evaluate((i) => ({ satir: document.querySelectorAll('.bklist .bkit')[i].innerText, mut: !!document.querySelectorAll('.bklist .bkit')[i].querySelector('[data-h^="/gm/mutabakat/"]'), sayac: (document.querySelector('.sec-title .cnt') || {}).textContent }), BI);
    denet('Veri akışı listesinde bölgenin satırı: Türkiye’den, Bölgeden (bildirim tarihi), Mutabakat (fark sayısı)', /Bölgeden bildirim/.test(va1.satir) && /Mutabakat 5 fark/.test(va1.satir) && va1.mut && /1 bildirim/.test(va1.sayac), va1);
    await ekran(k, 'f9_veri_akisi');
    await yenidenAc(k, '#/'); await k.waitForFunction(() => /bölgeden bildirim/.test((Array.from(document.querySelectorAll('.anabtn')).filter((x) => /VERİ AKIŞI/.test(x.innerText))[0] || {}).innerText || ''), null, { timeout: 20000 });
    const va2 = await k.evaluate(() => Array.from(document.querySelectorAll('.anabtn')).filter((x) => /VERİ AKIŞI/.test(x.innerText))[0].innerText);
    denet('bildirim cihazda saklanır (uygulama yeniden açılınca yerinde); ana sayfadaki VERİ AKIŞI düğmesi durumu gösterir', /1 bölgeden bildirim/.test(va2), va2);
    const eskiB = JSON.parse(bil.metin); delete eskiB._butunluk; eskiB.olusturma = '2026-12-01T08:00:00.000Z';
    await git(k, '#/gm/kurulum'); await bekle(k, 400);
    await dosyaSec(k, () => k.click('[data-act=bildirimYukle]'), 'DonorTakip_Bildirim_' + KOD + '_2026-12-01.json', BK.metin(eskiB));
    const va3 = await metin(k, '#sheet');
    denet('daha eski tarihli bildirim alınırken uyarılır (cihazda daha yenisi var)', /Bu cihazda daha yeni bir bildirim var/.test(va3), va3.slice(0, 300));
    await k.click('#sheet .btn[data-act=closeSheet]'); await bekle(k, 200);
    // ---- F10. bölgeye gir (bildirimle), bölge değiştir ----
    await git(k, '#/gm/bolgeler'); await bekle(k, 500);
    const h0 = await k.evaluate(() => ({ gir: document.querySelectorAll('.gmbl [data-act=bkGir]').length, satir: document.querySelectorAll('.gmbl .gmb').length }));
    const A0 = await k.evaluate(ANLIK);
    await k.click('.gmbl [data-act=bkGir][data-i="' + BI + '"]');
    await k.waitForFunction(() => !!document.querySelector('#onizbant') && window.DTApp && document.querySelector('#view').children.length, null, { timeout: 30000 }); await bekle(k, 1500);
    const h1 = await k.evaluate(() => ({ bant: document.querySelector('#onizbant').innerText, kod: DT.MERKEZ.kod, rol: DTApp.nav.rol(), donor: DTApp.state().donors.length, es: DTApp.es() ? DTApp.es().kayitlar.length : -1,
      bolgeKaydi: !!DTApp.es() && DTApp.es().kayitlar.some((r) => r.id === 'BOLGEYENI'), iptal: DTApp.state().donors.filter((d) => d.aciklama === 'TOPLAMA İPTAL').length }));
    denet('haritadaki listeden tek dokunuşla bölgeye girilir; bildirimi olan bölge kendi güncel haliyle açılır (bölgenin eklediği kayıt ve iptali görünür)', h0.gir === 18 && h0.satir === 18 && /KOORDİNASYON GÖRÜNÜMÜ/.test(h1.bant) && /Bölgenin bildirimi/.test(h1.bant) && /saklanmaz/.test(h1.bant) &&
      h1.kod === KOD && h1.rol === 'koordinator' && h1.donor === bb.surec && h1.es === bb.es && h1.bolgeKaydi && h1.iptal === 1, h1);
    await ekran(k, 'f10_bolgede');
    for (const hh of ['#/g/eslesme', '#/es/kayitlar', '#/donorler', '#/takip/surec', '#/g/harcama', '#/dashboard', '#/ayarlar/veri']) await git(k, hh);
    const h2 = await k.evaluate(() => { let t = ''; const b = document.querySelector('[data-act=bildirimAc]'); if (b) b.click(); t = (document.querySelector('#toast') || {}).textContent || ''; return t; });
    denet('Koordinasyon görünümünde bildirim hazırlanmaz', /Koordinasyon görünümünde bildirim hazırlanmaz/.test(h2), h2);
    await k.click('#onizbant [data-act=bkBolgeDegis]'); await bekle(k, 300);
    const h3 = await k.evaluate(() => ({ n: document.querySelectorAll('#sheet .bolgesec [data-act=bkBolgeGec]').length, on: (document.querySelector('#sheet .bolgesec button.on b') || {}).textContent || '' })); await ekran(k, 'f11_bolge_degis');
    await k.click('#sheet [data-act=bkBolgeGec][data-i="' + BASKA + '"]');
    await k.waitForFunction((kod) => !!document.querySelector('#onizbant') && window.DTApp && window.DT && DT.MERKEZ.kod === kod, DT.MERKEZLER[BASKA][2], { timeout: 40000 }); await bekle(k, 1200);
    const h4 = await k.evaluate(() => ({ bant: document.querySelector('#onizbant').innerText, kod: DT.MERKEZ.kod, donor: DTApp.state().donors.length, sonra: sessionStorage.getItem('donorTakip.onizSonra') }));
    denet('“Bölge değiştir”: 18 bölge listelenir, seçilen bölgenin uygulaması açılır (bildirimi yoksa Türkiye tablolarından)', h3.n === 18 && AD.indexOf(h3.on) === 0 && h4.kod === DT.MERKEZLER[BASKA][2] && /Türkiye tablolarından/.test(h4.bant) && h4.donor === B.bolge[BASKA].surec && h4.sonra == null, [h3, h4]);
    await k.click('#onizbant [data-act=bkOnizCik]');
    await k.waitForFunction(() => !document.querySelector('#onizbant') && window.DTApp && document.querySelector('#view').children.length, null, { timeout: 20000 }); await bekle(k, 1500);
    const A1 = await k.evaluate(ANLIK), h5 = await k.evaluate(() => ({ rol: DTApp.nav.rol(), hash: location.hash, es: 0 }));
    await git(k, '#/gm/kurulum'); await k.waitForFunction(() => !!DTApp.kt('es'), null, { timeout: 20000 }); h5.es = await k.evaluate(() => DTApp.kt('es').n);   // tablolar sayfa isteyince okunur
    const sade = (S) => { const o = {}; Object.keys(S.idb).forEach((x) => { if (x.indexOf('oniz/') !== 0 && !/dk|degisiklik/i.test(x)) o[x] = S.idb[x]; }); return JSON.stringify(o); }, sadeLs = (S) => { const o = {}; Object.keys(S.ls).forEach((x) => { if (!/dk|degisiklik/i.test(x)) o[x] = S.ls[x]; }); return JSON.stringify(o); };
    denet('dönünce Koordinasyon yerinde (harita sayfası); iki bölgeye girip çıkmak cihazın kalıcı verisini değiştirmez, iz bırakmaz', h5.rol === 'koordinasyon' && h5.hash === '#/gm/bolgeler' && h5.es === B.es + 1 && sade(A0) === sade(A1) && sadeLs(A0) === sadeLs(A1) &&
      !A1.ss.some((x) => /oniz/i.test(x)) && !Object.keys(A1.idb).some((x) => x.indexOf('oniz/') === 0), { h5: h5, idb: Object.keys(A1.idb).concat(Object.keys(A0.idb)).filter((x, j, L) => L.indexOf(x) === j && A0.idb[x] !== A1.idb[x]), ls: Object.keys(A1.ls).concat(Object.keys(A0.ls)).filter((x, j, L) => L.indexOf(x) === j && A0.ls[x] !== A1.ls[x]), ss: A1.ss });
    // ---- F11. birim rolü: yalnız kendi tablosu karşılaştırılır; eşleşme tablosuna işleyemez ----
    await k.evaluate(() => localStorage.setItem('donorTakip.rol', 'koor-mih')); await yenidenAc(k, '#/gm/mutabakat/' + KOD);
    await k.waitForFunction(() => document.querySelectorAll('.kpis.k4 .kpi').length === 4 || /bulunamadı|alınmadı/.test(document.querySelector('#view').innerText), null, { timeout: 20000 }); await bekle(k, 400);
    const r1 = await k.evaluate(() => ({ seg: Array.from(document.querySelectorAll('.seg button')).map((x) => x.textContent.replace(/\d+$/, '').trim()), metin: document.querySelector('#view').innerText, isle: !!document.querySelector('[data-act=mutIsle]') }));
    denet('Koordinasyon · Mihmandarlık rolü: mutabakatta yalnız donör süreçleri; öbür tabloların karşılaştırılmadığı yazılır', r1.seg.join('|') === 'Donör süreçleri' && /karşılaştırılmadı/.test(r1.metin) && !r1.isle, r1.seg);
    // birim rolü bölgeye bildirimle değil, kendi Türkiye tablosuyla girer (bildirim bölgenin bütün bölümlerini taşır)
    await git(k, '#/gm/kurulum'); await k.waitForFunction((i) => !!document.querySelectorAll('.bklist .bkit')[i] && !!document.querySelectorAll('.bklist .bkit')[i].querySelector('[data-act=bkGir]'), BI, { timeout: 20000 });
    await k.click('.bklist .bkit:nth-child(' + (BI + 1) + ') [data-act=bkGir]');
    await k.waitForFunction(() => !!document.querySelector('#onizbant') && window.DTApp && document.querySelector('#view').children.length, null, { timeout: 30000 }); await bekle(k, 1200);
    const r2 = await k.evaluate(() => ({ bant: document.querySelector('#onizbant').innerText, es: DTApp.es() ? DTApp.es().kayitlar.length : -1, donor: DTApp.state().donors.length, harcama: DTApp.state().harcama.length }));
    denet('birim rolü (Mihmandarlık) bölgeye kendi Türkiye tablosuyla girer: bölgenin bildirimindeki eşleşme kayıtları ve harcamalar görünmez', /Türkiye tablolarından/.test(r2.bant) && !/Bölgenin bildirimi/.test(r2.bant) && r2.es === 0 && r2.donor === bb.surec && r2.harcama === 0, r2);
    await k.click('#onizbant [data-act=bkOnizCik]');
    await k.waitForFunction(() => !document.querySelector('#onizbant') && window.DTApp && document.querySelector('#view').children.length, null, { timeout: 20000 }); await bekle(k, 800);
    await k.evaluate(() => localStorage.setItem('donorTakip.rol', 'koor-mali')); await yenidenAc(k, '#/gm/mutabakat/' + KOD);
    await k.waitForFunction(() => /karşılaştırılacak tablo yok|Karşılaştırılıyor/.test(document.querySelector('#view').innerText), null, { timeout: 20000 });
    await k.waitForFunction(() => !/Karşılaştırılıyor|yükleniyor/.test(document.querySelector('#view').innerText), null, { timeout: 20000 });
    const r3 = await metin(k);
    denet('Koordinasyon · Mali İşler rolü: harcama karşılaştırması Mihmandarlık tablosunu da gerektirir; sayfa bunu söyler, hata vermez', /Bu rolde karşılaştırılacak tablo yok/.test(r3) && /Mihmandarlık tablosunu da gerektirir/.test(r3), r3.slice(0, 300));
    // bildirimi cihazdan silme
    await k.evaluate(() => localStorage.setItem('donorTakip.rol', 'koordinasyon')); await yenidenAc(k, '#/gm/mutabakat/' + KOD);
    await k.waitForFunction(() => !!document.querySelector('[data-act=bildirimSil]'), null, { timeout: 20000 });
    await k.click('[data-act=bildirimSil]'); await bekle(k, 250); await k.click('#cfOk');
    await k.waitForFunction(() => location.hash === '#/gm/kurulum' && document.querySelectorAll('.bklist .bkit').length === 18, null, { timeout: 15000 }); await bekle(k, 500);
    const r4 = await k.evaluate(async (o) => { const db = await new Promise((res) => { const r = indexedDB.open('donorTakip', 1); r.onsuccess = () => res(r.result); });
      const anahtar = await new Promise((res) => { const g = db.transaction('dosya').objectStore('dosya').getAllKeys(); g.onsuccess = () => res(g.result); }); db.close();
      return { satir: document.querySelectorAll('.bklist .bkit')[o.i].innerText, bb: anahtar.filter((x) => /bb:/.test(x)), es: DTApp.kt('es').n, dk: (await DTApp.degisiklik()).filter((x) => x.is === 'olay').map((x) => x.kay) }; }, { i: BI });
    denet('“Bu bölgenin bildirimini cihazdan sil”: bildirim silinir, Türkiye tabloları ve tabloya işlenenler yerinde', /bildirim alınmadı/.test(r4.satir) && !r4.bb.length && r4.es === B.es + 1 && r4.dk.indexOf('Bölge bildirimi silindi') >= 0, r4);
    await K2.ctx.close();
    denet('hiçbir sayfada betik hatası yok', !sayfaHata.length, sayfaHata.slice(0, 4));
  } catch (e) { hata.push('test yarıda kaldı: ' + e.message); console.error(e); }
  await br.close(); srv.close();
  console.log('\nBölge kurulumu (uçtan uca) testleri: ' + gecen + ' / ' + (gecen + hata.length) + ' geçti');
  if (hata.length) { console.log('Tutmayanlar:\n  - ' + hata.join('\n  - ')); process.exit(1); }
})();
