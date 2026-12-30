'use strict';
/*
 * Veri kaynağı uçtan uca testi (gerçek tarayıcı, Chromium). Yalnız uydurma veri kullanılır (tests/vk-ornek.js: gerçek yapıdaki uydurma Türkiye
 * dosyası ve bölge dosyaları; kişiler “UYDURMA …”, T.C. kimlik numaraları uydurma). İşlemler ekrandaki düğmelerle yapılır.
 *
 *  A. Koordinasyon: ana sayfadaki düğme, dosyanın seçilmesi, onay penceresi (kontrollerin tamamı), yükleme; saklanan veride T.C. kimlik no yok;
 *     Veri kaynağı sayfası, eksiksizlik denetimi, veri uyarıları, kaynaktaki sayfalar.
 *  B. Kaynaktan beslenenler: Koordinasyon masaları ve kayıt kartı (hesaplanan alanlar salt okunur), Donör ve Hasta Kartı (kimlik bilgileri,
 *     süreç günlüğü), Türkiye istatistikleri, Veri akışı ve bölge kurulum paketi.
 *  C. Excel’e yazma: değişen kayıt ve yeni bağışçıyla yeni kayıt kaynağa yazılır (kişi kartı ve künye dahil); yazılan dosya yeniden yüklenir.
 *     Bozuk dosya, bölge dosyası ve eski yoldan seçilen kaynak reddedilir; cihazdaki veri değişmez.
 *  D. Roller: Koordinasyon birim rolü yalnız kendi tablosunu alır; Genel Müdürlük rolü yalnız istatistikleri.
 *  E. Bölge cihazı (Birim Yöneticisi): bölge dosyası ve Türkiye dosyası bölgenin verisi olarak yüklenir (yalnız eksikler); başka bölgenin
 *     dosyası ve Personel rolü reddedilir.
 *  F. Bilgisayar: menüde ve aramada Veri Kaynağı.
 *
 * Çalıştırma: npm i playwright && npx playwright install chromium; node tests/veri-kaynagi-arayuz.test.js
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
const XLSX_TIP = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

// uydurma veri kaynağı ve beklenen sayılar (uygulamanın kendi modülleriyle, tarayıcı dışında üretilir)
global.window = global;
['defaults', 'logic', 'toplama', 'tckn', 'xlsx-io', 'xlsx-tablo', 'harcama', 'eslesme', 'denetim', 'ice-aktar', 'gm', 'koor-tablo', 'koor-es', 'koor-mih', 'koor-mali', 'bolge-kur', 'veri-kaynagi'].forEach((f) => require(path.join(WWW, 'js', f + '.js')));
const DT = global.DT, X = global.XLSXIO, KT = global.KT, VK = global.VK;
const VKOrnek = require('./vk-ornek.js'), GUN = DT.serial(2026, 12, 22), O = VKOrnek(DT, X, { bugun: GUN }), B = O.b, Md = B.model;
const TR = Buffer.from(O.turkiye()), BILGI = O.bilgi();
const BI = 16, BASKA = 5, KOD = DT.MERKEZLER[BI][2];   // sınanan bölge: Orta Anadolu; başka bölge: Doğu Anadolu
const ab = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
const dosyaOku = (buf) => X.openWorkbook(ab(buf)).then((wb) => VK.oku(wb, { dosya: 'x.xlsx', zaman: 1 }));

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
const KOPRU = (masaustu) => {
  window.__dosya = [];
  const b = {
    appVersion: () => (masaustu ? '1.0.76' : '1.0.109'), hasOutlook: () => false, sonHata: () => '', copyText: () => {}, shareText: () => {}, shareWhatsApp: () => {}, shareEmail: () => {},
    shareFile: (x, ad) => { window.__dosya.push({ b64: x, ad: ad, paylas: true }); },
    saveFile: (x, ad) => { window.__dosya.push({ b64: x, ad: ad }); setTimeout(() => window.onNativeFileSaved && window.onNativeFileSaved(true), 10); },
    ayarAc: () => {}, toast: () => {}, whatsappUygulamalari: () => '[]', panoOku: () => '', ocrSec: () => true, bildirimIzniIste: () => {},
    hatirlatmaKur: () => {}, hatirlatmaDurum: () => '{}', hatirlatmaDene: () => {}, giBildirimKur: () => {}, giBildirimDurum: () => '{}'
  };
  if (masaustu) { b.otoYedekYaz = (ad) => JSON.stringify({ ok: true, yol: ad, klasor: 'C:\\Belgeler', boyut: 1, sayi: 1, sha: 'deneme' }); b.otoYedekKlasorAc = () => true; b.sayfaHatasi = () => true; }
  window.AndroidBridge = b;
};
// cihazda saklanan her şeyin yazı hâli (IndexedDB’deki bütün değerler, ikili dosyalar hariç, ve localStorage): içinde arama yapmak için
const SAKLANAN = async () => {
  const db = await new Promise((res, rej) => { const r = indexedDB.open('donorTakip', 1); r.onupgradeneeded = () => r.result.createObjectStore('dosya'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const o = await new Promise((res) => { const out = { anahtar: [], yazi: '' }, c = db.transaction('dosya').objectStore('dosya').openCursor();
    c.onsuccess = () => { const x = c.result; if (!x) return res(out); out.anahtar.push(String(x.key)); out.yazi += '\n' + x.key + ':' + JSON.stringify(x.value, (k, v) => (v instanceof ArrayBuffer || ArrayBuffer.isView(v) ? '[ikili ' + v.byteLength + ']' : v)); x.continue(); }; });
  db.close();
  for (let i = 0; i < localStorage.length; i++) o.yazi += '\n' + localStorage.key(i) + ':' + localStorage.getItem(localStorage.key(i));
  return o;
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
  const git = async (p, h) => { await p.evaluate((x) => { location.hash = x; }, h); await bekle(p, 400); };
  const yenidenAc = async (p, h) => { await p.evaluate((x) => { location.hash = x || '#/'; location.reload(); }, h); await p.waitForFunction(() => window.DTApp && document.querySelector('#view').children.length); await bekle(p, 700); };
  // metinde geçen her T.C. no, adı da o metinde geçen bir bağışçınındır (başka bölgenin kişisinin numarası yoktur)
  const tcKendi = (y) => { const L = Md.don.filter((d) => d.tc && y.indexOf(d.tc) >= 0); return L.length > 5 && L.length < B.tc.length / 2 && L.every((d) => y.indexOf('"' + d.ad + '"') >= 0); };
  const metin = (p, s) => p.evaluate((q) => { const e = document.querySelector(q); return e ? e.innerText : ''; }, s || '#view');
  const sonToast = (p) => p.evaluate(() => (document.querySelector('#toast') || {}).textContent || '');
  const ekran = async (p, ad, tam) => { if (EKRAN) { fs.mkdirSync(EKRAN, { recursive: true }); await p.screenshot({ path: path.join(EKRAN, ad + '.png'), fullPage: !!tam }); } };
  const rolKur = async (p, r, merkez) => { await p.evaluate(async (o) => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('donorTakip.gecmisAktarim', '1'); if (o.rol) localStorage.setItem('donorTakip.rol', o.rol);
    await new Promise((res) => { const q = indexedDB.deleteDatabase('donorTakip'); q.onsuccess = q.onerror = q.onblocked = () => res(); }); }, { rol: r }); await yenidenAc(p, '#/');
    if (merkez) { await p.evaluate((kod) => { const s = JSON.parse(JSON.stringify(DTApp.state())); s.settings.merkez = DT.merkezVarsayilan(kod); DTApp.replaceState(s, ''); DTApp.commit(); }, merkez); await yenidenAc(p, '#/'); } };
  // düğmeyle dosya seçer; pencere (onay ya da ret) açılana kadar bekler
  const dosyaSec = async (p, secici, ad, buf) => { const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click(secici)]); await fc.setFiles({ name: ad, mimeType: XLSX_TIP, buffer: buf });
    await p.waitForFunction(() => { const s = document.querySelector('#sheet'); return s && !s.hidden && s.innerText.length > 40; }, null, { timeout: 60000 }); await bekle(p, 250); };
  const pencere = (p) => p.evaluate(() => { const s = document.querySelector('#sheet'); return s && !s.hidden ? s.innerText : ''; });
  const yukle = async (p) => { await p.click('#vkOk'); await p.waitForFunction(() => /Veri kaynağı yüklendi/.test((document.querySelector('#toast') || {}).textContent || ''), null, { timeout: 60000 }); await bekle(p, 600); };
  const durum = (p) => p.evaluate(() => ({ vk: DTApp.vk() ? { dosya: DTApp.vk().dosya, kapsam: DTApp.vk().kunye.kapsam, say: DTApp.vk().say, tamam: DTApp.vk().denetim.tamam, sorun: DTApp.vk().denetim.sorun, uygulama: DTApp.vk().kunye.uygulama } : null,
    kt: ['es', 'mih', 'mali'].map((a) => (DTApp.kt(a) ? DTApp.kt(a).n : 0)), gm: DTApp.gmDurum() }));
  const sonDosya = (p) => p.evaluate(() => { const d = window.__dosya[window.__dosya.length - 1]; return d ? { ad: d.ad, b64: d.b64, n: window.__dosya.length } : null; });

  try {
    /* ============ A. Koordinasyon: yükleme ============ */
    console.log('A. Koordinasyon · veri kaynağının yüklenmesi');
    const K = await baglam(false), p = K.p;
    await rolKur(p, 'koordinasyon');
    const ana = await p.evaluate(() => { const b = document.querySelector('.anabtn[data-h="/gm/kaynak"]'); return b ? b.innerText : ''; });
    denet('ana sayfada VERİ KAYNAĞI düğmesi', /VERİ KAYNAĞI/i.test(ana), ana);
    await p.click('.anabtn[data-h="/gm/kaynak"]'); await bekle(p, 400);
    const bos = await metin(p);
    denet('kaynak yokken: ne yükleneceği ve denetim anlatılır', /Veri kaynağı yüklenmedi/.test(bos) && /Bağışçıların T\.C\. Kimlik No’su da okunur/.test(bos) && /tutmazsa kaydedilmez/.test(bos), bos.slice(0, 200));
    await ekran(p, 'vk-01-bos');
    await dosyaSec(p, '[data-act=vkSec]', O.ad, TR);
    const onay = await pencere(p);
    denet('onay penceresi: kontrollerin tamamı tutuyor, dosya ve sürüm yazılı', new RegExp('\\b' + (Object.keys(BILGI.sayfa).length + BILGI.kontrol.length + 11 + 14 + 4 + 3 - 1) + ' kontrolün tamamı tutuyor').test(onay) && onay.indexOf(O.ad) >= 0 && /Türkiye dosyası · sürüm 2\.0 · 22\.12\.2026/.test(onay), onay.slice(0, 260));
    denet('onay penceresi: beş tablo kaynaktaki ve uygulamadaki sayısıyla; T.C. Kimlik No notu', ['BAĞIŞÇI', 'HASTA', 'EŞLEŞME', 'ÜRÜN TAŞIMA', 'GİDER'].every((a) => onay.indexOf(a) >= 0) && onay.indexOf(String(Md.es.length)) >= 0 && onay.indexOf(String(Md.don.length)) >= 0 && onay.replace(/\./g, '').indexOf('TC Kimlik No: ' + B.tc.length + ' / ' + Md.don.length + ' bağışçı') >= 0 && /Power BI dosyasına girmez; merkez veritabanına yalnız PostgreSQL sayfasındaki seçenekle, ayrı ve kısıtlı tabloya yüklenir/.test(onay));
    await ekran(p, 'vk-02-onay');
    const once = await durum(p);
    denet('onaylanmadan hiçbir şey kaydedilmez', once.vk === null && once.kt.join() === '0,0,0', once);
    await yukle(p);
    const d1 = await durum(p);
    denet('yüklendi: üç kayıt tablosu ve özet', d1.kt.join() === [Md.es.length, Md.mih.length, Md.gd.length].join() && d1.vk && d1.vk.kapsam === 'TÜRKİYE' && d1.vk.sorun === 0 && d1.vk.say.bagisci === Md.don.length && d1.vk.say.hasta === Md.has.length, d1);
    denet('Türkiye istatistikleri kaynaktan', d1.gm && d1.gm.es === Md.es.length && d1.gm.mih === Md.mih.length && d1.gm.mali === Md.gd.length, d1.gm);
    const sak = await p.evaluate(SAKLANAN);
    denet('cihazda saklananlar: özet, kişi kartları, üç tablo, özgün dosya', ['vk', 'vk:bagisci', 'vk:hasta', 'ktf:vk', 'kt:es', 'kt:mih', 'kt:mali', 'gm'].every((k) => sak.anahtar.indexOf(k) >= 0), sak.anahtar);
    denet('saklanan veride her T.C. kimlik no yalnız bir yerde: bağışçı kartının yanında (' + B.tc.length + ' numara arandı)', sak.yazi.length > 500000 && B.tc.every((t) => sak.yazi.split(t).length === 2) && sak.yazi.indexOf(Md.don[3].no) >= 0, sak.yazi.length);
    const sayfa = await metin(p);
    denet('Veri kaynağı sayfası: künye, denetim, uygulamaya alınanlar, uyarılar, sayfalar', /Ana kaynak · Türkiye veri kaynağı/.test(sayfa) && /kontrol tutuyor/.test(sayfa) && /Uygulamaya alınanlar/.test(sayfa) && /Veri uyarıları/.test(sayfa) && /Kaynaktaki sayfalar/.test(sayfa) && /Kaynak dosyalar/.test(sayfa), sayfa.slice(0, 300));
    denet('Veri kaynağı sayfası: T.C. Kimlik No kaç bağışçıda, kaçı boş', sayfa.replace(/\./g, '').indexOf('TC Kimlik No: ' + B.tc.length + ' / ' + Md.don.length + ' bağışçı · ' + (Md.don.length - B.tc.length) + ' boş') >= 0 && !(await p.$('[data-act=vkTcSec]')), sayfa.slice(0, 500));
    await ekran(p, 'vk-03-sayfa', true);
    // kaydı düzenleme sayfaları: tabloda sütunu olmasa da kaydın kendi bağışçısının numarası
    for (const [t, alan] of [['es', 'unit'], ['mih', 'barkod']]) {
      const ki = await p.evaluate((o) => { const T = DTApp.kt(o.t); for (let i = 0; i < T.n; i++) { const no = String(KT.alan(T, i, o.alan) || ''); if (o.nolar.some((n) => n.slice(0, 13) === no.slice(0, 13))) return [i, no]; } return null; }, { t, alan, nolar: Md.don.filter((d) => d.tc).map((d) => d.no) });
      await git(p, '#/kt/' + t + '/kayit/' + ki[0]); await bekle(p, 300);
      const km = await metin(p), kd = Md.don.find((d) => d.no.slice(0, 13) === ki[1].slice(0, 13));
      denet('Koordinasyon ' + (t === 'es' ? 'eşleşme kaydı' : 'iş emri') + ' sayfasında bağışçının T.C. kimlik no’su (yalnız kendisininki)', !!kd && km.indexOf(kd.tc) >= 0 && B.tc.filter((x) => km.indexOf(x) >= 0).length === 1, km.slice(0, 300));
    }
    await git(p, '#/gm/kaynak'); await bekle(p, 300);
    // 1.0.115 ve öncesiyle yüklenmiş kaynak: kart tablosu numarasız; numaralar cihazda saklı dosyadan kendiliğinden okunur
    await p.evaluate(async () => {
      const db = await new Promise((r) => { const x = indexedDB.open('donorTakip', 1); x.onsuccess = () => r(x.result); }), dp = (m) => db.transaction('dosya', m).objectStore('dosya');
      const T = await new Promise((r) => { const x = dp('readonly').get('vk:bagisci'); x.onsuccess = () => r(x.result); }); ['tc', 'tcDolu', 'tcHata', 'tcMaske'].forEach((k) => { delete T[k]; });
      await new Promise((r) => { const x = dp('readwrite').put(T, 'vk:bagisci'); x.onsuccess = () => r(); }); db.close();
    });
    await yenidenAc(p, '#/gm/kaynak'); await p.waitForFunction(() => /cihazdaki kaynak dosyadan okundu/.test((document.querySelector('#toast') || {}).textContent || ''), null, { timeout: 30000 }).catch(() => {}); await bekle(p, 400);
    const iyi = await metin(p), sak2 = await p.evaluate(SAKLANAN);
    denet('eski sürümle yüklenmiş kaynakta T.C. no’lar cihazdaki dosyadan kendiliğinden tamamlanır ve saklanır', iyi.replace(/\./g, '').indexOf('TC Kimlik No: ' + B.tc.length + ' / ') >= 0 && B.tc.every((t) => sak2.yazi.split(t).length === 2), [iyi.slice(0, 400), await sonToast(p)]);
    await git(p, '#/gm/kaynak/denetim');
    const den = await metin(p);
    denet('eksiksizlik denetimi sayfası: bütün gruplar', ['Kayıt sayıları', 'Sayfalar', 'Kaynak dosyalarla mutabakat', 'Anahtarlar ve ilişkiler', 'Bölgeler', 'Yıllar'].every((g) => den.indexOf(g) >= 0), den.slice(0, 200));
    await ekran(p, 'vk-04-denetim', true);
    await git(p, '#/gm/kaynak/uyari');
    const uy = await p.evaluate(() => ({ n: document.querySelectorAll('#view .item').length, yazi: document.querySelector('#view').innerText }));
    denet('veri uyarıları: ' + BILGI.say.uyari + ' uyarı, önem ve tabloya göre süzülür', uy.yazi.indexOf(String(BILGI.say.uyari)) >= 0 && /KRİTİK|Kritik/.test(uy.yazi) && uy.n > 10, uy.yazi.slice(0, 200));
    await ekran(p, 'vk-05-uyari');
    await git(p, '#/gm/kaynak/sayfa/' + encodeURIComponent('BÖLGE'));
    const bs = await p.evaluate(() => ({ satir: document.querySelectorAll('#view table tbody tr').length, yazi: document.querySelector('#view').innerText }));
    denet('kaynaktaki sayfa olduğu gibi: BÖLGE (21 satır)', bs.satir === 22 && /ORTA ANADOLU/.test(bs.yazi) && /GNM/.test(bs.yazi), bs.satir);
    await yenidenAc(p, '#/gm/kaynak');
    const d2 = await durum(p);
    denet('uygulama yeniden açılınca kaynak ve tablolar yerinde', d2.vk && d2.vk.say.es === Md.es.length && (await metin(p)).indexOf('Ana kaynak · Türkiye veri kaynağı') >= 0, d2);

    /* ============ B. Kaynaktan beslenenler ============ */
    console.log('B. Kaynaktan beslenenler: masalar, kartlar, istatistikler, bölge paketleri');
    // formdaki alanı programın alan adıyla doldurur (seçmeli alanda seçenek yoksa hata verir)
    const alanYaz = (p2, tur, V) => p2.evaluate((o) => { const T = DTApp.kt(o.tur), yok = []; Object.keys(o.V).forEach((a) => { const el = document.querySelector('#ktform [name=c' + KT.C(T, a) + ']'); if (!el) { yok.push(a); return; }
      if (el.tagName === 'SELECT' && !Array.from(el.options).some((x) => x.value === o.V[a] || x.textContent === o.V[a])) { yok.push(a + ' (seçenek yok)'); return; } el.value = o.V[a]; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }); return yok; }, { tur: tur, V: V });
    const kaydet = async (p2) => { await p2.click('#ktform button[type=submit]'); await bekle(p2, 350); const sh = await pencere(p2); if (/Kaydetmeden önce bakın/.test(sh)) { await p2.click('#sheet .btn.pri'); await bekle(p2, 350); } return sh; };
    const teslimli = Md.mih.filter((q) => q.teslim && q.gd.length === 3 && q.d.bi === 'VAR' && q.d.es.length === 1 && q.h.es.length === 1)[0], eT = teslimli.e, dT = teslimli.d;   // tek eşleşmeli bağışçı: günlüğün başı sürecin son olayıdır
    await git(p, '#/kt/es/kayit/' + eT.i); await bekle(p, 300);
    const kart = await p.evaluate(() => ({ bolum: Array.from(document.querySelectorAll('#ktform .formsec')).map((x) => x.textContent), salt: document.querySelectorAll('#ktform .ktro').length, giris: document.querySelectorAll('#ktform [name^=c]').length,
      etiket: Array.from(document.querySelectorAll('#ktform .field > label')).map((x) => x.textContent), yazi: document.querySelector('#view').innerText }));
    denet('eşleşme kaydı: kaynağın başlıkları ve bölümleriyle; 47 sütunun hepsi kartta', kart.bolum.join('|') === VK.BOLUM.es.map((z) => z[0]).join('|') && kart.salt + kart.giris === 47 && kart.etiket.indexOf('SORUMLU BÖLGE KODU') >= 0 && kart.etiket.indexOf('BAĞIŞ BÖLGESİ') >= 0, [kart.bolum, kart.salt, kart.giris]);
    denet('hesaplanan alanlar salt okunur (' + VK.SEMA.es.s.filter((z) => z[2]).length + ' alan), temel alanlar yazılabilir', kart.salt === VK.SEMA.es.s.filter((z) => z[2]).length && kart.yazi.indexOf(eT.genel) >= 0 && kart.yazi.indexOf(eT.asama) >= 0, [kart.salt]);
    await ekran(p, 'vk-06-kayit');
    await git(p, '#/kt/arsiv/donor/' + eT.i); await bekle(p, 700);
    const dk = await metin(p);
    denet('Donör Kartı: kimlik bilgileri bağışçı kartından (doğum yeri, öğrenim, meslek, kan bağışı)', dk.indexOf(dT.dogYer) >= 0 && dk.indexOf(dT.meslek) >= 0 && dk.indexOf(dT.ogr) >= 0 && dk.indexOf(DT.fmt(dT.dogT)) >= 0 && /Bilgi İşlem kaydı\s*Var/.test(dk), dk.slice(0, 400));
    denet('Donör Kartı: süreç günlüğü (eşleşme, mihmandarlık, ürün taşıma, gider) ve kaynaktaki özet', /Süreç günlüğü/.test(dk) && /Konfirmasyon numunesi/.test(dk) && /Sağlık kontrolü/.test(dk) && /Ürün teslimi/.test(dk) && /Bağışçı gideri/.test(dk) && /Kaynaktaki özet/.test(dk), dk.slice(dk.indexOf('Süreç günlüğü'), dk.indexOf('Süreç günlüğü') + 300));
    denet('Donör Kartında bağışçının T.C. kimlik no’su (yalnız kendisininki)', dT.tc && dk.indexOf('T.C. Kimlik No') >= 0 && dk.indexOf(dT.tc) >= 0 && B.tc.filter((t) => dk.indexOf(t) >= 0).length === 1, dk.slice(0, 400));
    const gunluk = await p.evaluate(() => ({ n: document.querySelectorAll('.vkgun').length, son: (Array.from(document.querySelectorAll('.vkgun')).pop() || {}).innerText || '' }));
    denet('süreç günlüğü eskiden yeniye (son 12 olay, en yeni en altta), gider tutarıyla', gunluk.n === 12 && /Ürün teslimi/.test(gunluk.son) && /₺/.test(dk), gunluk);
    await p.click('[data-act=vkGunAc]'); await bekle(p, 300);
    const gunTam = await p.evaluate(() => ({ n: document.querySelectorAll('.vkgun').length, ilk: document.querySelector('.vkgun').innerText }));
    denet('“Önceki olayları da göster”: bağışçının bütün olayları, en üstte eşleşme talebi', gunTam.n === 13 && /Eşleşme talebi/.test(gunTam.ilk), gunTam);
    await ekran(p, 'vk-07-donor-karti', true);
    await p.evaluate(() => { const g = document.querySelector('.vkgun'); if (g) g.scrollIntoView({ block: 'start' }); }); await bekle(p, 200); await ekran(p, 'vk-08-surec-gunlugu');
    // Koordinasyon kartlarında eşleşmeler eskiden yeniye (1.0.130): hastanın ya da bağışçının birden çok eşleşmesi varsa 1. eşleşme en eskisidir
    const cokEs = await p.evaluate(() => { const T = DTApp.kt('es'), say = {}; for (let i = 0; i < T.n; i++) { const r = KE.kayit(T, i, DT.today()); if (r && r.hasta && r.talep != null) (say[r.hasta] = say[r.hasta] || new Set()).add(r.talep); } return Object.keys(say).filter((k) => say[k].size > 1)[0] || ''; });
    if (cokEs) {
      await git(p, '#/kt/arsiv/hasta/' + encodeURIComponent(cokEs)); await bekle(p, 600);
      const sr = await p.evaluate(() => Array.from(document.querySelectorAll('.kebag .kekyt .kekb b')).map((e) => (e.innerText.match(/(\d{2})\.(\d{2})\.(\d{4})/) || []).slice(1).reverse().join('')).filter(Boolean));
      denet('Koordinasyon Hasta Kartı: eşleşmeler eskiden yeniye', sr.length > 1 && sr.every((x, i) => !i || x >= sr[i - 1]), sr);
    } else denet('Koordinasyon Hasta Kartı: birden çok eşleşmesi olan uydurma hasta bulunur', false);
    // T.C. no ile arama: Donör Kartları, Donör Sorgula ve kayıt listesi aynı kişiyi getirir
    await git(p, '#/kt/arsiv/donorler'); await bekle(p, 300); await p.fill('#kekq', dT.tc); await bekle(p, 450);
    const tl1 = await p.evaluate(() => [document.querySelectorAll('#kekl .item').length, document.querySelector('#kekl').innerText]);
    await git(p, '#/kt/es/sorgu'); await bekle(p, 300); await p.fill('#keq', dT.tc); await bekle(p, 450); const tl2 = await metin(p, '#kesonuc');
    await git(p, '#/kt/es/kayitlar'); await bekle(p, 300); await p.fill('[data-ui=ktAra]', dT.tc); await bekle(p, 450); const tl3 = await p.evaluate(() => [document.querySelectorAll('#ktlist .item').length, document.querySelector('#ktlist').innerText]); await p.fill('[data-ui=ktAra]', ''); await bekle(p, 300);
    denet('T.C. no ile arama: Donör Kartları, Donör Sorgula ve kayıt listesi', tl1[0] === 1 && tl1[1].indexOf(dT.ad) >= 0 && tl2.indexOf(dT.ad) >= 0 && tl3[0] === dT.es.length && tl3[1].indexOf(dT.ad) >= 0, [tl1, tl2.slice(0, 120), tl3]);
    await git(p, '#/kt/arsiv/hasta/' + encodeURIComponent(DT.fold(teslimli.h.kod))); await bekle(p, 600);
    const hk = await metin(p);
    denet('Hasta Kartı: hastanın eşleşmeleri, süreç günlüğü ve kaynaktaki özet', hk.indexOf(teslimli.h.kod) >= 0 && /Süreç günlüğü/.test(hk) && /Kaynaktaki özet/.test(hk) && hk.indexOf(dT.no) >= 0, hk.slice(0, 300));
    await git(p, '#/kt/mih/kart/' + teslimli.sira); await bekle(p, 400);
    const mk = await metin(p);
    denet('Mihmandarlık donör kartı kaynaktan (bağışçı, toplama merkezi, son durum)', mk.indexOf(dT.ad) >= 0 && mk.indexOf(teslimli.tm) >= 0 && /T\.C\. Kimlik No\s+(\d{11})/.test(mk) && RegExp.$1 === dT.tc, mk.slice(0, 300));
    await git(p, '#/kt/mali/kayitlar'); await bekle(p, 400);
    const ml = await p.evaluate(() => ({ n: document.querySelectorAll('#ktlist .item').length, yazi: document.querySelector('#view').innerText }));
    denet('Mali İşler kayıtları kaynaktan', ml.n > 20 && /bağışçı|personel/i.test(ml.yazi), ml.n);
    await git(p, '#/gm/eslesme'); await bekle(p, 500);
    const ge = await metin(p);
    denet('Türkiye istatistikleri: eşleşme sayfası kaynaktan (bu yıl ' + B.ozetTR[2026].es + ' talep), başlıkta kaynağın günü', ge.indexOf(String(B.ozetTR[2026].es)) >= 0 && /Veri kaynağı 22\.12\.2026/.test(await metin(p, '#app')), ge.slice(0, 200));
    await git(p, '#/gm/veri'); await bekle(p, 400);
    const gv = await metin(p);
    denet('Türkiye › Veri: üç tablonun kaynağı veri kaynağı, mutabakat tutuyor', /Veri kaynağı|veri kaynağı/.test(gv) && !/tutmuyor/i.test(gv), gv.slice(0, 300));
    await git(p, '#/gm/kurulum'); await bekle(p, 900);
    const bz = B.bolge[BI], satir = await p.evaluate((i) => { const L = document.querySelectorAll('.bklist .bkit'); return { n: L.length, yazi: L[i] ? L[i].innerText : '' }; }, BI);
    denet('Veri akışı: 18 bölge kaynaktan; ' + bz.ad + ' sayıları içeriğin düz sayımıyla aynı', satir.n === 18 && satir.yazi.indexOf((bz.kendi + bz.gelen) + ' eşleşme') >= 0 && satir.yazi.indexOf(bz.gelen + ' gelen') >= 0 && satir.yazi.indexOf(bz.giden + ' verilen') >= 0 && satir.yazi.indexOf(bz.surec + ' donör süreci') >= 0 && satir.yazi.indexOf(bz.bagisciGideri + ' harcama') >= 0, satir.yazi);
    await p.click('.bklist .bkit:nth-child(' + (BI + 1) + ') [data-act=bkKaydet]'); await p.waitForFunction(() => window.__dosya.length === 1, null, { timeout: 30000 }); await bekle(p, 200);
    const pk = await sonDosya(p), P1 = JSON.parse(Buffer.from(pk.b64, 'base64').toString('utf8')), kendi = Md.es.filter((e) => e.bi === BI && !e.devir && e.h.kodTur === 'KOD' && e.d.bi === 'VAR')[0], kr = P1.eslesme.kayitlar.filter((x) => x.unit === kendi.d.no && x.hasta === kendi.h.kod)[0];
    denet('bölge kurulum paketi kaynaktan: bütünlüğü tutuyor, kayıtlar bölgenin', global.BK.dogrula(P1).ok && P1.bolge.kod === KOD && P1.eslesme.kayitlar.length === bz.kendi + bz.gelen && P1.donors.length === bz.surec && P1.harcama.length === bz.bagisciGideri && !!P1.kaynak.es.vk, [P1.ozet, P1.kaynak]);
    denet('pakette kimlik bilgileri ve T.C. kimlik no bağışçı kartından, yalnız o bölgenin bağışçılarının; hasta adı yok', kr && kr.kb.tc === kendi.d.tc && kr.kb.dogT === kendi.d.dogT && kr.tr.dogT === kendi.d.dogT && kr.tr.meslek === kendi.d.meslek && kr.tr.esNo === kendi.no && JSON.stringify(P1).indexOf('UYDURMA HASTA') < 0 && tcKendi(JSON.stringify(P1)), kr && [kr.kb, kr.tr]);

    /* ============ C. Excel’e yazma, yeniden yükleme, reddedilen dosyalar ============ */
    console.log('C. Excel’e yazma ve yeniden yükleme');
    const bekleyen = Md.es.filter((e) => e.nd === 'Alındı' && e.dtl == null && !e.devir)[0];
    await git(p, '#/kt/es/kayit/' + bekleyen.i); await bekle(p, 300);
    const y1 = await alanYaz(p, 'es', { nteslim: DT.iso(bekleyen.ntar + 4), not: 'UYDURMA düzeltme' }); await kaydet(p);
    const deg1 = await p.evaluate((i) => { const T = DTApp.kt('es'); return { son: KT.alan(T, i, 'esSon'), asama: KT.alan(T, i, 'asama'), ds: KT.degisimSay(T), yazi: document.querySelector('#view').innerText }; }, bekleyen.i);
    denet('kayıt değişti: hesaplanan alanlar kaynağın kuralıyla güncellendi', y1.length === 0 && deg1.son === 'DTL Teslim - Sonuç Bekleniyor' && deg1.asama === '3 - DTL teslim edildi' && deg1.ds.deg === 1 && deg1.yazi.indexOf('DTL Teslim - Sonuç Bekleniyor') >= 0, [y1, deg1.son, deg1.ds]);
    await git(p, '#/kt/es/kayit/yeni'); await bekle(p, 300);
    const yeniMetin = await metin(p);
    const y2 = await alanYaz(p, 'es', { unit: 'T009990000001', ad: 'UYDURMA YENİ BAĞIŞÇI', hasta: 'UY99001P', hturu: 'Yurt Dışı', bolge: 'EGE', talep: BUGUN, devir: 'Devir Yok', ndurum: 'Beklemede', dy: '1996', cins: 'Kadın' }); await kaydet(p);
    const deg2 = await p.evaluate(() => { const T = DTApp.kt('es'), j = T.n - 1; return { n: T.n, no: KT.alan(T, j, 'no'), skod: KT.alan(T, j, 'skod'), son: KT.alan(T, j, 'esSon'), sayim: KT.alan(T, j, 'sayim'), ds: KT.degisimSay(T) }; });
    denet('yeni eşleşme (kartı olmayan bağışçı ve hastayla): numarasını ve hesaplanan alanlarını aldı', y2.length === 0 && /kartı Excel’e yazarken eklenir/.test(yeniMetin) && deg2.n === Md.es.length + 1 && deg2.no === Md.es.length + 1 && deg2.skod === 'EGE' && deg2.son === 'Numune Bekleniyor' && deg2.sayim === 'EVET' && deg2.ds.yeni === 1, [y2, deg2]);
    await git(p, '#/kt/es/dosya'); await bekle(p, 300);
    const dos = await metin(p);
    denet('Dosya sayfası: kaynak veri kaynağı, yazılmamış değişiklikler, ne yazılacağı', /Veri kaynağı \(ana kaynak\)/.test(dos) && /1 kayıt değişti, 1 kayıt eklendi/.test(dos) && /BAĞIŞÇI ve HASTA sayfalarına eklenir/.test(dos), dos.slice(0, 300));
    const n0 = (await sonDosya(p)).n;
    await p.click('[data-act=ktYaz]:not([data-m])'); await p.waitForFunction((n) => window.__dosya.length > n, n0, { timeout: 60000 }); await bekle(p, 500);
    const yz = await sonDosya(p), yazilan = Buffer.from(yz.b64, 'base64'), tYaz = await p.evaluate(async () => { const L = await DTApp.degisiklik(); return JSON.stringify(L.slice(-3)); });
    const V2 = await dosyaOku(yazilan), R2 = VK.denetle(V2), jj = Md.es.length;
    denet('Excel’e yazıldı: dosya adı; Değişiklik Kaydı’nda ne yazıldığı (kayıt, kişi kartları)', /\.xlsx$/.test(yz.ad) && /Veri kaynağı Excel’e yazıldı/.test(tYaz) && /1 kayıt değişti, 1 kayıt eklendi/.test(tYaz) && /1 bağışçı kartı, 1 hasta kartı eklendi/.test(tYaz), [yz.ad, tYaz.slice(-400)]);
    denet('yazılan dosya: kayıt bir arttı, değişen ve eklenen değerler yerinde', V2.es.n === jj + 1 && KT.alan(V2.es, bekleyen.i, 'nteslim') === bekleyen.ntar + 4 && KT.alan(V2.es, bekleyen.i, 'not') === 'UYDURMA düzeltme' && KT.alan(V2.es, jj, 'unit') === 'T009990000001' && KT.alan(V2.es, jj, 'talep') === GUN && KT.alan(V2.es, jj, 'esSon') === 'Numune Bekleniyor',
      [V2.es.n, KT.alan(V2.es, jj, 'unit'), KT.alan(V2.es, jj, 'talep')]);
    const kb2 = VK.bagisci(V2.bagisci, 'T009990000001');
    denet('yazılan dosya: yeni bağışçının ve hastanın kartı eklendi; künye güncel', V2.bagisci.n === Md.don.length + 1 && V2.hasta.n === Md.has.length + 1 && kb2 && kb2.ad === 'UYDURMA YENİ BAĞIŞÇI' && kb2.bilgiIslem === false && kb2.bolgeKod === 'EGE' && VK.bul(V2.hasta, 'UY99001P') >= 0 &&
      V2.kunye.say.es === jj + 1 && V2.kunye.say.bagisci === Md.don.length + 1 && V2.kunye.uygulama === BUGUN, [V2.bagisci.n, V2.hasta.n, V2.kunye.say, V2.kunye.uygulama]);
    denet('yazılan dosya denetimden geçer (öbür sayfalar yerinde: ' + V2.mih.n + ' süreç, ' + V2.mali.n + ' gider)', R2.ok && R2.sorun === 0 && V2.mih.n === Md.mih.length && V2.mali.n === Md.gd.length && B.tc.length > 0, R2.L.filter((z) => z.ok === false).map((z) => z.ad));
    const d3 = await durum(p);
    denet('uygulamada: değişiklik listesi boşaldı, özet ve kişi kartı güncel', d3.kt[0] === jj + 1 && d3.vk.uygulama === BUGUN && (await p.evaluate(() => { const T = DTApp.kt('es'), K = DTApp.vkKisi('bagisci'); return KT.degisimSay(T).deg + KT.degisimSay(T).yeni === 0 && !!K && VK.bul(K, 'T009990000001') >= 0; })), d3);
    await ekran(p, 'vk-09-dosya');
    // yazılan dosya yeniden yüklenir: üretim günündeki özetler bilgi olarak kalır
    await git(p, '#/gm/kaynak'); await bekle(p, 300);
    await dosyaSec(p, '[data-act=vkSec]', yz.ad, yazilan);
    const on2 = await pencere(p);
    denet('yazılan dosya yeniden yüklenir: kontroller tutuyor, “uygulamada güncellendi” yazılı', /kontrolün tamamı tutuyor/.test(on2) && /uygulamada güncellendi/.test(on2) && !!(await p.$('#vkOk')), on2.slice(0, 260));
    await yukle(p);
    const d4 = await durum(p);
    denet('yeniden yüklenen kaynak: ' + (jj + 1) + ' eşleşme, ' + (Md.don.length + 1) + ' bağışçı kartı', d4.kt[0] === jj + 1 && d4.vk.say.bagisci === Md.don.length + 1 && d4.vk.uygulama === BUGUN && d4.vk.sorun === 0, d4);
    // bozuk dosya: yüklenmez, cihazdaki veri değişmez
    const bozuk = Buffer.from(VKOrnek(DT, X, { bugun: GUN, boz: 'tutar' }).turkiye());
    await dosyaSec(p, '[data-act=vkSec]', 'BOZUK.xlsx', bozuk);
    const rd = await pencere(p), d5 = await durum(p);
    denet('tutarı değişmiş dosya yüklenmez: hangi kontrolün tutmadığı gösterilir, yükle düğmesi yok', /Veri kaynağı yüklenmedi/.test(rd) && /Dosya kaynakla tutmuyor/.test(rd) && /Gider: sayıma giren tutar/.test(rd) && !(await p.$('#vkOk')), rd.slice(0, 300));
    denet('reddedilen dosyadan sonra cihazdaki kaynak aynı', JSON.stringify(d5) === JSON.stringify(d4), d5);
    await ekran(p, 'vk-10-red');
    await p.click('#sheet [data-act=closeSheet].btn'); await bekle(p, 200);
    // bölge dosyası Koordinasyon’da yüklenmez
    await dosyaSec(p, '[data-act=vkSec]', O.bolgeAd(BI), Buffer.from(O.bolge(BI)));
    const rb = await pencere(p);
    denet('bölge dosyası Koordinasyon’da yüklenmez (bölgenin cihazında yüklenir)', /ORTA ANADOLU bölge dosyası/.test(rb) && /Türkiye dosyası yüklenir/.test(rb) && !(await p.$('#vkOk')), rb.slice(0, 260));
    await p.click('#sheet [data-act=closeSheet].btn'); await bekle(p, 200);
    // Excel’e yazılmamış değişiklik varken yeni kaynak yüklenmez
    await git(p, '#/kt/es/kayit/3'); await bekle(p, 300); await alanYaz(p, 'es', { not: 'UYDURMA bekleyen değişiklik' }); await kaydet(p);
    await git(p, '#/gm/kaynak'); await bekle(p, 300);
    await dosyaSec(p, '[data-act=vkSec]', O.ad, TR);
    const bk = await pencere(p);
    denet('Excel’e yazılmamış değişiklik varken yeni kaynak yüklenmez (önce yazın ya da geri alın)', /Yazılmamış değişiklik var/.test(bk) && /“Excel’e yaz”/.test(bk) && !(await p.$('#vkOk')), bk.slice(-300));
    await p.click('#sheet [data-act=closeSheet].btn'); await bekle(p, 200);

    /* ============ D. Roller ============ */
    console.log('D. Koordinasyon birim rolü ve Genel Müdürlük rolü');
    await rolKur(p, 'koor-mih');
    await git(p, '#/gm/kaynak'); await bekle(p, 300);
    await dosyaSec(p, '[data-act=vkSec]', O.ad, TR);
    const om = await pencere(p);
    denet('Mihmandarlık birimi: yalnız kendi tablosu okunur, öbürleri “bu rolde okunmadı”', /kontrolün tamamı tutuyor/.test(om) && /bu rolde okunmadı/.test(om), om.slice(0, 200));
    await yukle(p);
    const dm = await durum(p), sm = await p.evaluate(SAKLANAN);
    denet('Mihmandarlık birimi: mihmandarlık tablosu ve kişi kartları saklanır; eşleşme ve gider tablosu saklanmaz', dm.kt.join() === [0, Md.mih.length, 0].join() && sm.anahtar.indexOf('kt:mih') >= 0 && sm.anahtar.indexOf('kt:es') < 0 && sm.anahtar.indexOf('kt:mali') < 0 && sm.anahtar.indexOf('vk:bagisci') >= 0, [dm.kt, sm.anahtar]);
    await git(p, '#/gm/kaynak/uyari'); await bekle(p, 300);
    const um = await metin(p);
    denet('Mihmandarlık birimi yalnız kendi tablosunun uyarılarını görür', /Ürün taşıma/.test(um) && !/Eşleşme \d|Gider \d/.test(um), um.slice(0, 400));
    await rolKur(p, 'genel');
    await git(p, '#/gm/veri'); await bekle(p, 400);
    await dosyaSec(p, '[data-act=gmAl]', O.ad, TR);
    const og = await pencere(p);
    denet('Genel Müdürlük rolü: kaynak yalnız Türkiye istatistikleri için alınır', /kontrolün tamamı tutuyor/.test(og) && /yalnız Türkiye istatistikleri alınır/.test(og), og.slice(-400));
    await yukle(p);
    const dg = await durum(p), sg = await p.evaluate(SAKLANAN);
    denet('Genel Müdürlük rolü: istatistikler var; kayıt tabloları, kişi kartları ve özgün dosya saklanmaz', dg.gm && dg.gm.es === Md.es.length && dg.kt.join() === '0,0,0' && ['kt:es', 'kt:mih', 'kt:mali', 'vk', 'vk:bagisci', 'vk:hasta', 'ktf:vk'].every((k) => sg.anahtar.indexOf(k) < 0), [dg, sg.anahtar]);
    denet('Genel Müdürlük rolünde saklanan istatistik verisinde ad soyad, hasta kodu ve T.C. kimlik no yok', sg.yazi.indexOf('UYDURMA BAĞIŞÇI') < 0 && sg.yazi.indexOf(Md.has[3].kod) < 0 && sg.yazi.indexOf('UYDURMA HASTA') < 0 && B.tc.every((t) => sg.yazi.indexOf(t) < 0),
      [sg.yazi.indexOf('UYDURMA BAĞIŞÇI'), sg.yazi.indexOf(Md.has[3].kod), sg.yazi.slice(Math.max(0, sg.yazi.indexOf(Md.has[3].kod) - 300), sg.yazi.indexOf(Md.has[3].kod) + 60)]);
    await K.ctx.close();

    /* ============ E. Bölge cihazı ============ */
    console.log('E. Bölge cihazı (Birim Yöneticisi): bölge dosyası ve Türkiye dosyası');
    const Bc = await baglam(false), q = Bc.p;
    await rolKur(q, 'koordinator', KOD);
    const bolgeDosya = Buffer.from(O.bolge(BI)), bb = O.bilgi(BI);
    await git(q, '#/ayarlar/veri'); await bekle(q, 300);
    await dosyaSec(q, '[data-act=import]', O.bolgeAd(BI), bolgeDosya);
    const ob = await pencere(q);
    denet('bölge dosyası seçildi: “Veri kaynağından · ' + DT.MERKEZLER[BI][1] + '”, eklenecekler gösterilir', /Veri kaynağından ·/.test(ob) && /ORTA ANADOLU bölge dosyası · sürüm 2\.0/.test(ob) && ob.indexOf(String(bz.kendi + bz.gelen)) >= 0 && !!(await q.$('#kpOk')), ob.slice(0, 400));
    denet('bölge onay penceresi: T.C. Kimlik No’nun geldiği ve kaç kayda yazılacağı yazılı', /T\.C\. Kimlik No: \d+ \/ \d+ eşleşme kaydında var\.\s+\d+ kayda yazılacak/.test(ob), ob.slice(0, 700));
    await ekran(q, 'vk-11-bolge-onay');
    await q.click('#kpOk'); await q.waitForFunction(() => /Veri kaynağından alındı/.test((document.querySelector('#toast') || {}).textContent || ''), null, { timeout: 60000 }); await bekle(q, 900);
    const bd = await q.evaluate(() => ({ es: DTApp.es() ? DTApp.es().kayitlar.length : -1, donor: DTApp.state().donors.length, harcama: (DTApp.state().harcama || []).length, kaynak: DTApp.state().settings.kaynak || null, merkez: DTApp.state().settings.merkez.kod,
      adli: DTApp.es().kayitlar.filter((r) => !r.hasta).length }));
    denet('bölgenin verisi yüklendi: ' + (bz.kendi + bz.gelen) + ' eşleşme, ' + bz.surec + ' donör süreci, ' + bz.bagisciGideri + ' harcama', bd.es === bz.kendi + bz.gelen && bd.donor === bz.surec && bd.harcama === bz.bagisciGideri && bd.merkez === KOD && bd.adli === bz.hastaAd, bd);
    denet('cihazda son yüklenen kaynak kayıtlı (dosya, sürüm, kapsam, kontrol sayısı)', bd.kaynak && bd.kaynak.dosya === O.bolgeAd(BI) && bd.kaynak.surum === '2.0' && bd.kaynak.kapsam === 'BÖLGE' && bd.kaynak.kontrol > 40, bd.kaynak);
    const sb = await q.evaluate(SAKLANAN);
    denet('bölge cihazında yalnız kendi bağışçılarının T.C. kimlik no’su; hasta adı yok', tcKendi(sb.yazi) && sb.yazi.indexOf('UYDURMA HASTA') < 0 && sb.yazi.indexOf('UYDURMA BAĞIŞÇI') >= 0, sb.yazi.length);
    await ekran(q, 'vk-12-bolge-ana');
    const dn = await q.evaluate(() => { const E = DTApp.es(), M = {}; E.kayitlar.forEach((r) => { if (r.kb && r.kb.tc) M[TK.no(r.unit)] = r.kb.tc; }); Object.assign(M, E.kimlik || {}); const L = DTApp.state().donors, d = L.find((x) => M[TK.no(x.dno)]); return { id: d.id, tc: M[TK.no(d.dno)], var: L.filter((x) => M[TK.no(x.dno)]).length, n: L.length }; });
    const dTcli = await q.evaluate((nolar) => DTApp.state().donors.filter((d) => nolar.indexOf(TK.no(d.dno)) >= 0).length, Md.don.filter((d) => d.tc).map((d) => d.no.replace(/\D/g, '').slice(0, 12)));
    denet('numarası kaynakta olan her donör sürecinin T.C. no’su cihazda (eşleşme kaydı başka bölgede olan da)', dn.var === dTcli && dn.var > 0, [dn.var, dTcli, dn.n]);
    await git(q, '#/donor/' + dn.id); await bekle(q, 300); const ds1 = await metin(q); await git(q, '#/donor/' + dn.id + '/duzenle'); await bekle(q, 300); const ds2 = await metin(q);
    denet('donör kaydında ve düzenleme formunda T.C. Kimlik No', ds1.indexOf(dn.tc) >= 0 && ds2.indexOf(dn.tc) >= 0, ds1.slice(0, 200));
    // ikinci yükleme: aynı dosya hiçbir şey eklemez
    await git(q, '#/ayarlar/veri'); await bekle(q, 300);
    denet('Excel aktarma sayfasında son kaynağın T.C. no sayısı', /T\.C\. Kimlik No \d+ \/ \d+ kayıtta/.test(await metin(q)), (await metin(q)).slice(-400));
    await dosyaSec(q, '[data-act=import]', O.bolgeAd(BI), bolgeDosya);
    const ob2 = await pencere(q);
    denet('aynı dosya ikinci kez: eklenecek kayıt yok', /eklenecek|değişiklik yok|Hepsi cihazda/i.test(ob2) && !(await q.$('#kpOk')), ob2.slice(0, 400));
    await q.click('#sheet [data-act=closeSheet].btn'); await bekle(q, 200);
    // Türkiye dosyası bölge cihazında: yalnız bölgenin dilimi (aynı kayıtlar: eklenecek yok)
    await dosyaSec(q, '[data-act=import]', O.ad, TR);
    const ot = await pencere(q);
    denet('Türkiye dosyası bölge cihazında: yalnız bölgenin kayıtları ayrılır; kayıtların hepsi cihazda (eklenecek 0)', /Veri kaynağından ·/.test(ot) && /Türkiye dosyası · sürüm 2\.0/.test(ot) && /yalnız bölgenizin kayıtları ayrıldı/.test(ot) &&
      new RegExp('Eşleşme kaydı\\s+' + (bz.kendi + bz.gelen) + '\\s+0\\s+' + (bz.kendi + bz.gelen)).test(ot) && new RegExp('Donör süreci\\s+' + bz.surec + '\\s+0\\s+' + bz.surec).test(ot) && new RegExp('Harcama satırı\\s+' + bz.bagisciGideri + '\\s+0\\s+' + bz.bagisciGideri).test(ot), ot.slice(0, 500));
    await q.click('#sheet [data-act=closeSheet].btn'); await bekle(q, 200);
    // başka bölgenin dosyası
    await dosyaSec(q, '[data-act=import]', O.bolgeAd(BASKA), Buffer.from(O.bolge(BASKA)));
    const ox = await pencere(q);
    denet('başka bölgenin dosyası yüklenmez', /Bu dosya başka bölgenin/.test(ox) && /DOĞU ANADOLU|Doğu Anadolu/.test(ox) && !(await q.$('#kpOk')), ox.slice(0, 300));
    await q.click('#sheet [data-act=closeSheet].btn'); await bekle(q, 200);
    const bd2 = await q.evaluate(() => ({ es: DTApp.es().kayitlar.length, donor: DTApp.state().donors.length }));
    denet('reddedilen dosyalardan sonra bölgenin verisi aynı', bd2.es === bd.es && bd2.donor === bd.donor, bd2);
    // Personel rolü
    await q.evaluate(() => { localStorage.setItem('donorTakip.rol', 'personel'); }); await yenidenAc(q, '#/');
    await q.evaluate((o) => { const b = atob(o.b64), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return DTApp.vkAl(u.buffer, o.ad); }, { b64: bolgeDosya.toString('base64'), ad: O.bolgeAd(BI) }); await bekle(q, 400);
    const op = await pencere(q);
    denet('Personel rolünde veri kaynağı yüklenmez', /Birim Yöneticisi ya da Koordinasyon yükler/.test(op), op.slice(0, 200));
    await Bc.ctx.close();

    /* ============ E2. T.C. Kimlik No okunamayan kaynak ============ */
    console.log('E2. Numaraları gizlenmiş kaynak: neden gelmediği yazılır, sonradan yalnız numaralar alınır');
    const O2 = VKOrnek(DT, X, { bugun: GUN }); O2.b.model.don.forEach((d) => { if (d.tc) d.tc = d.tc.slice(0, 3) + '******' + d.tc.slice(-2); }); const GIZLI = Buffer.from(O2.turkiye());
    const Gc = await baglam(false), g = Gc.p; await rolKur(g, 'koordinasyon'); await git(g, '#/gm/kaynak');
    await dosyaSec(g, '[data-act=vkSec]', O.ad, GIZLI); const g1 = await metin(g, '#sheet .tcsat'); await yukle(g); const g2 = await metin(g, '.tcsat');
    denet('numara gelmediyse yükleme penceresinde ve sayfada nedeni yazılı', [g1, g2].every((x) => /T\.C\. Kimlik No gelmedi/.test(x) && /gizlenmiş/.test(x)), [g1, g2]);
    const [gf] = await Promise.all([g.waitForEvent('filechooser'), g.click('[data-act=vkTcSec]')]); await gf.setFiles({ name: O.ad, mimeType: XLSX_TIP, buffer: TR });
    await g.waitForFunction(() => /T\.C\. Kimlik No alındı/.test((document.querySelector('#toast') || {}).textContent || ''), null, { timeout: 30000 }).catch(() => {}); await bekle(g, 400);
    denet('“Yalnız T.C. Kimlik No’ları dosyadan al”: numaralar gelir, tablolar aynı kalır', (await metin(g, '.tcsat')).replace(/\./g, '').indexOf('TC Kimlik No: ' + B.tc.length + ' / ') >= 0 && (await durum(g)).kt.join() === [Md.es.length, Md.mih.length, Md.gd.length].join(), await sonToast(g));
    await rolKur(g, 'koordinator', KOD); await git(g, '#/ayarlar/veri'); await dosyaSec(g, '[data-act=import]', O.ad, GIZLI); const g3 = await metin(g, '#sheet .tcsat');
    denet('bölge cihazında da neden gelmediği yazılı; kayıtlar yine alınabilir', /T\.C\. Kimlik No gelmedi/.test(g3) && /gizlenmiş/.test(g3) && !!(await g.$('#kpOk')), g3);
    await Gc.ctx.close();

    /* ============ F. Bilgisayar ============ */
    console.log('F. Bilgisayar: menü ve arama');
    const M = await baglam(true), m = M.p;
    await rolKur(m, 'koordinasyon');
    await bekle(m, 400);
    const menu = await m.evaluate(() => Array.from(document.querySelectorAll('[data-h="/gm/kaynak"]')).map((x) => x.textContent.trim()).filter(Boolean));
    denet('bilgisayar: sol menüde Veri Kaynağı', menu.some((t) => /Veri Kaynağı/i.test(t)), menu);
    await m.evaluate(() => { location.hash = '#/gm/kaynak'; }); await bekle(m, 500);
    await dosyaSec(m, '#view [data-act=vkSec]', O.ad, TR); await yukle(m);
    const md = await durum(m);
    denet('bilgisayar: kaynak yüklenir', md.vk && md.kt.join() === [Md.es.length, Md.mih.length, Md.gd.length].join(), md);
    await ekran(m, 'vk-13-bilgisayar');
    await git(m, '#/kt/arsiv/donor/' + eT.i); await bekle(m, 800);
    denet('bilgisayar: Donör Kartında süreç günlüğü', /Süreç günlüğü/.test(await metin(m)) && /Kaynaktaki özet/.test(await metin(m)));
    await ekran(m, 'vk-14-bilgisayar-kart');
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
