'use strict';
/*
 * Veri güvenliği uçtan uca testi (gerçek tarayıcı, Chromium). Uygulama telefon ve bilgisayar biçiminde açılır, işlemler
 * düğmelerle yapılır; yalnız uydurma veri kullanılır (ÖRNEK DONÖR …).
 *
 *  1. Excel’e aktar → Excel’den içe aktar: donör dışı veri (atamalar, ajanda, plan notu, geçmiş kayıtlar, listeler) silinmez.
 *  2. Geri dönüş noktaları: içe aktarmadan ve silmeden önce yazılır; noktaya dönülür, dönüşün kendisi de geri alınabilir.
 *  3. Güvenli açılış: okunamayan kayıtlı veri boş veriyle silinmez; kurtarma seçenekleri.
 *  4. Kaydedilemeyen değişiklik: depolama dolunca kalıcı uyarı; yedek ekrandaki son hali içerir.
 *  5. Veri yapısı onarımı (1.0.104): türü bozuk alan ve tekrarlı kimlik açılışta düzeltilir, kayda geçer, ham veri saklanır.
 *  6. Hata kaydı (1.0.104): sayfada oluşan hata kaydedilir, Ayarlar › Hata kaydı’nda görünür.
 *  7. Yedek hatırlatması (1.0.104, telefon): yedeksiz ya da 7 günden eski yedekte Ana Sayfa’da; yedek alınca kalkar.
 *  8. Otomatik yedek (1.0.104, bilgisayar): günde bir kez, bütünlük özetli; yazılamazsa Ana Sayfa’da uyarı.
 *  9. Mali İşler bütün kayıtları sil (1.0.112): yalnız seçilen mali kayıtlar gider, gerisi aynı kalır; tek başına geri getirilir.
 * 10. Eşleşme kaydında kişi bilgileri (1.0.115): form, denetim, saklama; Excel’e yalnız istenirse yazılır, bildirime ve kayda T.C. no girmez.
 *
 * Çalıştırma: npm i playwright && npx playwright install chromium; node tests/veri-guvenligi.test.js
 * Kalite kapısındadır: biri tutmazsa telefon ve bilgisayar sürümü yayımlanmaz.
 */
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

let chromium;
try { chromium = require('playwright').chromium; } catch (e) {
  console.error('playwright bulunamadı: npm i playwright && npx playwright install chromium'); process.exit(2);
}
const KOK = path.join(__dirname, '..');
const WWW = path.join(KOK, 'app/src/main/assets/www');
const ARAYUZ = path.join(KOK, 'masaustu/arayuz');
const TIP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff': 'font/woff', '.svg': 'image/svg+xml', '.json': 'application/json' };
const BUGUN = '2026-12-22';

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

// köprü taklidi: telefonda (Android) otomatik yedek yoktur; bilgisayarda otoYedekYaz dosyayı bellekte tutar
const KOPRU = (masaustu) => {
  window.__kopya = []; window.__dosya = []; window.__oto = []; window.__sayfaHata = []; window.__otoBozuk = false;
  const b = {
    appVersion: () => (masaustu ? '1.0.71' : '1.0.104'), hasOutlook: () => false, sonHata: () => '', copyText: (t) => { window.__kopya.push(t); },
    shareText: () => {}, shareWhatsApp: () => {}, shareEmail: () => {}, shareFile: (x, ad) => { window.__dosya.push({ b64: x, ad: ad }); },
    saveFile: (x, ad) => { window.__dosya.push({ b64: x, ad: ad }); setTimeout(() => window.onNativeFileSaved && window.onNativeFileSaved(true), 10); },
    ayarAc: () => {}, hatirlatmaKur: () => {}, toast: () => {}, whatsappUygulamalari: () => '[]', panoOku: () => '', ocrSec: () => true,
    hatirlatmaDurum: () => '{}', giBildirimKur: () => {}, bildirimIzniIste: () => {}, giBildirimDurum: () => '{}'
  };
  if (masaustu) {
    b.otoYedekYaz = (ad, metin) => {
      if (window.__otoBozuk) return JSON.stringify({ ok: false, mesaj: 'Error: EACCES: klasöre yazılamıyor (deneme)' });
      window.__oto = window.__oto.filter((x) => x.ad !== ad).concat([{ ad: ad, metin: metin }]);
      return JSON.stringify({ ok: true, yol: 'C:\\Belgeler\\Donör Takip\\Otomatik yedekler\\' + ad, klasor: 'C:\\Belgeler\\Donör Takip\\Otomatik yedekler', boyut: metin.length, sayi: window.__oto.length, sha: 'deneme' });
    };
    b.otoYedekKlasorAc = () => true;
    b.sayfaHatasi = (m) => { window.__sayfaHata.push(m); return true; };
  }
  window.AndroidBridge = b;
};

const KUR = `(() => { const s = JSON.parse(JSON.stringify(DTApp.state())), T = DT.today(), P = ['AYŞE ÖRNEK', 'MEHMET ÖRNEK', 'ZEYNEP ÖRNEK'];
  s.lists.personel = P.slice(); s.settings.merkez = DT.merkezVarsayilan('OABKM');
  s.donors = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => Object.assign(DT.emptyDonor(), { id: 'U' + i, hk: 'KK97' + (100 + i) + 'P', dno: 'T49' + (9100 + i), ad: 'ÖRNEK DONÖR ' + (i + 1),
    sk: T - 20 + i, top: T - 6 + i * 2, yontem: 'PERİFERİK', hastane: 'ETLİK', personel: P[i % 3], aciklama: '', ikamet: 'ÇANKAYA/ANKARA', bolge: 'ANKARA' }));
  s.overrides = { 'U0|1': 'AYŞE ÖRNEK', 'U1|2': 'MEHMET ÖRNEK', 'U2|3': 'ZEYNEP ÖRNEK', 'U3|1': 'AYŞE ÖRNEK' };
  s.ajanda = [{ id: 'A1', tarih: T + 1, saat: '09:00', not: 'ÖRNEK AJANDA', personel: '' }];
  s.planNotlar = [{ id: 'P1', tarih: T + 2, not: 'ÖRNEK PLAN NOTU', personel: '' }];
  s.gorevKayit = [{ tarih: T - 30, personel: 'AYŞE ÖRNEK', gorev: 'AŞI', hastane: 'ETLİK' }];
  DTApp.replaceState(s, ''); return s.donors.length; })()`;

let hata = 0, gecen = 0;
const ok = (c, m, ek) => { if (c) { gecen++; console.log('  ✓ ' + m); } else { hata++; console.log('  ✗ ' + m + (ek === undefined ? '' : '  → ' + JSON.stringify(ek).slice(0, 400))); } };

async function sayfa(tarayici, port, masaustu) {
  const ctx = await tarayici.newContext(masaustu ? { viewport: { width: 1366, height: 800 }, locale: 'tr-TR', timezoneId: 'Europe/Istanbul' }
    : { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'tr-TR', timezoneId: 'Europe/Istanbul' });
  await ctx.addInitScript(KOPRU, masaustu);
  const p = await ctx.newPage(), err = [];
  p.on('pageerror', (e) => { if (!/ÖRNEK HATA/.test(e.message)) err.push(e.message); });
  p.on('console', (m) => { if (m.type() === 'error' && !/ÖRNEK HATA/.test(m.text())) err.push(m.text()); });
  await p.goto('http://127.0.0.1:' + port + '/index.html?today=' + BUGUN + (masaustu ? '&pc=1' : ''));
  await p.waitForFunction(() => window.DTApp && document.querySelector('#view').children.length > 0, null, { timeout: 15000 });
  const temiz = async () => {
    await p.evaluate(async () => {
      localStorage.clear(); localStorage.setItem('donorTakip.gecmisAktarim', '1');
      await new Promise((r) => { const q = indexedDB.deleteDatabase('donorTakip'); q.onsuccess = q.onerror = q.onblocked = () => r(); });
    });
    await p.reload(); await p.waitForFunction(() => window.DTApp && document.querySelector('#view').children.length > 0); await p.waitForTimeout(500);
  };
  await temiz();
  return { ctx, p, err, temiz };
}
const git = async (p, h, ms) => { await p.evaluate((x) => { location.hash = x; }, h); await p.waitForTimeout(ms || 500); };
const sheet = (p) => p.evaluate(() => { const s = document.getElementById('sheet'); return { acik: !s.hidden, t: s.innerText.replace(/\s+/g, ' '), say: [...s.querySelectorAll('.iasay b')].map((b) => +b.textContent), kutu: !!s.querySelector('#iaOk') }; });
const metin = (p) => p.evaluate(() => document.getElementById('view').innerText.replace(/\s+/g, ' '));
const say = (p) => p.evaluate(() => { const s = DTApp.state(); return { d: s.donors.length, ov: Object.keys(s.overrides).length, aj: s.ajanda.length, pn: s.planNotlar.length, gk: s.gorevKayit.length, pe: s.lists.personel.length }; });
const idbAnahtar = (p, re) => p.evaluate((kaynak) => new Promise((r) => {
  const q = indexedDB.open('donorTakip'); q.onsuccess = () => { const g = q.result.transaction('dosya').objectStore('dosya').getAllKeys(); g.onsuccess = () => r(g.result.some((k) => new RegExp(kaynak).test(k))); };
}), re.source);

const MALI = `(() => { const s = JSON.parse(JSON.stringify(DTApp.state())), T = DT.today(), tur = ['Uçak bileti', 'Konaklama', 'Yemek', 'Otobüs bileti'];
  s.harcama = []; s.yemekKart = [];
  for (let i = 0; i < 20; i++) s.harcama.push(HR.yeni({ tarih: T - 200 + i * 9, detay: tur[i % 4], tutar: 1000 + i * 10.25, donorId: i === 19 ? null : 'U' + (i % 8), ad: i === 19 ? 'EŞLEŞMEYEN ÖRNEK' : '', gece: 2, refakatci: 'VAR' }));
  for (let i = 0; i < 12; i++) s.yemekKart.push({ id: 'Y' + i, tarih: T - 40 + i * 2, saat: '12:0' + (i % 10), kullanici: 'K' + (i % 8), ad: 'ÖRNEK DONÖR ' + (i % 8 + 1), siparis: 'S' + i, tutar: i === 3 ? -150 : 500 + i, tip: 'Yükleme', aciklama: '' });
  DTApp.replaceState(s, ''); return [s.harcama.length, s.yemekKart.length].join(); })()`;
// mali kümeler dışındaki verinin tamamı (karşılaştırma için)
const gerisi = (p) => p.evaluate(() => { const s = JSON.parse(JSON.stringify(DTApp.state())); delete s.harcama; delete s.yemekKart; return JSON.stringify(s); });
const maliSay = (p) => p.evaluate(() => { const s = DTApp.state(), k = JSON.parse(localStorage.getItem('donorTakip.v1')); return [s.harcama.length, s.yemekKart.length, k.harcama.length, k.yemekKart.length].join(); });
async function T9(tarayici, port) {
  for (const masaustu of [false, true]) {
    const X = await sayfa(tarayici, port, masaustu), p = X.p, yer = masaustu ? 'bilgisayar: ' : 'telefon: ';
    await p.evaluate(KUR); await p.waitForTimeout(300);
    ok(await p.evaluate(MALI) === '20,12', yer + '20 harcama, 12 yemek kartı yüklemesi kuruldu'); await p.waitForTimeout(400);
    const once = await gerisi(p), kayit0 = await p.evaluate(() => JSON.stringify([DTApp.state().harcama, DTApp.state().yemekKart]));
    // vazgeçme: hiçbir şey değişmez
    await git(p, '/g/harcama'); await p.click('[data-act=maliSil]'); await p.waitForTimeout(250);
    let s = await sheet(p);
    ok(/Harcama kayıtları 20 satır/.test(s.t) && /Yemek kartı yüklemeleri 12 satır/.test(s.t) && await p.evaluate(() => document.querySelector('#ms_harcama').checked && document.querySelector('#ms_yemek').checked), yer + 'pencerede satır sayıları, ikisi de seçili', s.t);
    await p.click('#msDevam'); await p.waitForTimeout(250); await p.click('#sheet button[data-act=closeSheet]'); await p.waitForTimeout(250);
    ok(await maliSay(p) === '20,12,20,12', yer + 'onayda vazgeçilince hiçbir kayıt silinmez');
    // yalnız yemek kartı: Yüklemeler’deki düğme yalnız kendi kümesini seçer
    await git(p, '/harcama/yemek'); await p.click('[data-act=ykTab][data-v=liste]'); await p.waitForTimeout(200); await p.click('[data-act=maliSil]'); await p.waitForTimeout(250);
    ok(await p.evaluate(() => !document.querySelector('#ms_harcama').checked && document.querySelector('#ms_yemek').checked), yer + 'Yemek Kartı’ndaki düğme yalnız yemek kartını seçer');
    await p.click('#msDevam'); await p.waitForTimeout(250); await p.click('#cfOk'); await p.waitForTimeout(600);
    ok(await maliSay(p) === '20,0,20,0', yer + 'yalnız yemek kartı silindi, harcamalar duruyor', await maliSay(p));
    // hepsi (kalan harcama)
    await git(p, '/harcama/kayitlar'); await p.click('[data-act=maliSil]'); await p.waitForTimeout(250);
    ok(await p.evaluate(() => document.querySelector('#ms_yemek').disabled), yer + 'kaydı olmayan küme seçilemez');
    await p.click('#msDevam'); await p.waitForTimeout(250); await p.click('#cfOk'); await p.waitForTimeout(600);
    ok(await maliSay(p) === '0,0,0,0' && await gerisi(p) === once, yer + 'bütün mali kayıtlar silindi; donör, atama, plan, mesai ve listeler birebir aynı', await maliSay(p));
    ok(!(await p.$('[data-act=maliSil]')), yer + 'kayıt kalmayınca silme düğmesi görünmez');
    for (const y of ['/harcama', '/harcama/donorler', '/harcama/yemek', '/dash/dli', '/dash/surecharcama', '/donor/U1']) await git(p, y, 250);
    // sildikten sonra girilenler: yeni donör, yeni harcama ve silinenlerden birinin aynısı
    await p.evaluate(() => { const s = DTApp.state(), T = DT.today();
      s.donors.push(Object.assign(DT.emptyDonor(), { id: 'YENI', hk: 'KK98001P', dno: 'T500001', ad: 'SONRADAN ÖRNEK' }));
      s.harcama.push(HR.yeni({ tarih: T, detay: 'Yemek', tutar: 77, donorId: 'YENI' }));
      s.harcama.push(HR.yeni({ tarih: T - 200, detay: 'Uçak bileti', tutar: 1000, donorId: 'U0' })); DTApp.commit(); });
    await git(p, '/g/harcama');
    ok(await p.evaluate(() => document.querySelectorAll('[data-act=maliGeri]').length) === 2, yer + 'silinen iki küme geri getirilebilir görünür');
    for (let i = 0; i < 2; i++) { await p.click('[data-act=maliGeri]'); await p.waitForTimeout(250); await p.click('#cfOk'); await p.waitForTimeout(600); }
    ok(await maliSay(p) === '21,12,21,12', yer + 'geri geldi: 20 eski + 1 yeni harcama, 12 yükleme; aynı satır ikinci kez eklenmedi', await maliSay(p));
    ok(await p.evaluate((k) => { const [H, Y] = JSON.parse(k), s = DTApp.state(), a = (r) => [r.donorId, r.ad, r.tarih, r.tutar, r.detay, r.gece, r.refakatci].join('|');
      const v = s.harcama.map(a), y = s.yemekKart.map((r) => JSON.stringify(r));
      return H.every((r) => v.indexOf(a(r)) >= 0) && Y.every((r) => y.indexOf(JSON.stringify(r)) >= 0) && s.donors.some((d) => d.id === 'YENI') && s.donors.length === 9; }, kayit0), yer + 'geri gelen satırlar öncekiyle aynı, sonradan eklenen donör duruyor');
    ok(!(await p.$('[data-act=maliGeri]')), yer + 'geri getirilen küme listeden kalktı');
    // donörler yeniden alınmış olsa da (kimlikler değişir) silinen satır donörünü bulur
    ok(await p.evaluate((k) => { const [H, Y] = JSON.parse(k), E = DTApp.state().donors.filter((d) => d.id !== 'YENI'), N = E.map((d) => Object.assign({}, d, { id: 'N' + d.id })), st = { donors: N, harcama: [], yemekKart: [] };
      const r = HR.maliGeri(st, { donors: E, harcama: H, yemekKart: Y });
      return r.harcama === 20 && r.yemek === 12 && st.harcama.every((x, i) => x.donorId === (H[i].donorId ? 'N' + H[i].donorId : null)); }, kayit0), yer + 'kimlikleri değişen donörlere hasta kodu / donör no ile bağlanır');
    await git(p, '/arsiv/degisiklik', 900);
    const dk = await metin(p);
    ok(/Mali İşler kayıtları silindi/.test(dk) && /Silinen mali kayıtlar geri getirildi/.test(dk), yer + 'silme ve geri getirme Değişiklik Kaydı’nda');
    // geri dönüş noktası yazılamazsa silmez, ayrıca sorar
    await p.evaluate(() => { window.__sp = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (/anlikDizin/.test(k)) throw new Error('dolu'); return window.__sp.call(this, k, v); }; });
    await git(p, '/g/harcama'); await p.click('[data-act=maliSil]'); await p.waitForTimeout(250); await p.click('#msDevam'); await p.waitForTimeout(250); await p.click('#cfOk'); await p.waitForTimeout(600);
    s = await sheet(p);
    ok(s.acik && /Geri dönüş noktası yazılamadı/.test(s.t) && await maliSay(p) === '21,12,21,12', yer + 'geri dönüş noktası yazılamazsa hiçbir kayıt silinmez', s.t);
    await p.click('#sheet button[data-act=closeSheet]'); await p.evaluate(() => { Storage.prototype.setItem = window.__sp; });
    // personel rolünde yok
    await p.evaluate(() => { localStorage.setItem('donorTakip.rol', 'personel'); }); await p.reload(); await p.waitForTimeout(900);
    await git(p, '/g/harcama'); const v1 = await p.$('[data-act=maliSil]'); await git(p, '/harcama/kayitlar'); const v2 = await p.$('[data-act=maliSil]');
    ok(!v1 && !v2, yer + 'personel rolünde silme yok');
    ok(X.err.length === 0, yer + 'konsol hatası yok', X.err.slice(0, 3));
    await X.ctx.close();
  }
}

const TC10 = '10000000146';   // herkesçe bilinen örnek numara (Atatürk’e verilen)
async function T10(tarayici, port, gecici) {
  for (const masaustu of [false, true]) {
    const X = await sayfa(tarayici, port, masaustu), p = X.p, yer = masaustu ? 'bilgisayar: ' : 'telefon: ';
    await p.evaluate(KUR); await p.evaluate(() => { DTApp.state().lists.bolgePersonel = [{ bolge: 'Antalya', ad: ['VELİ DENEME'] }]; DTApp.commit(); }); await p.waitForTimeout(300);
    const son = () => p.evaluate(() => { const k = DTApp.es().kayitlar; return JSON.parse(JSON.stringify(k[k.length - 1] || null)); });
    const kaydet = async () => { await p.click('#esform .btn.pri'); await p.waitForTimeout(500); };
    const bildirim = () => p.evaluate(() => document.getElementById('toast').innerText);
    await git(p, '/es/kayit/yeni');
    await p.fill('[name=unit]', 'T001300000011'); await p.fill('[name=ad]', 'ÖRNEK BAĞIŞÇI'); await p.fill('[name=talep]', '2026-12-01');
    const il = await p.evaluate(() => [document.querySelector('#kb_il').options.length, document.querySelector('#kb_ilce').disabled]);
    await p.selectOption('#kb_il', 'Konya'); const konya = await p.evaluate(() => [...document.querySelector('#kb_ilce').options].map((o) => o.text));
    await p.selectOption('#kb_il', 'Ankara'); const ankara = await p.evaluate(() => [...document.querySelector('#kb_ilce').options].map((o) => o.text));
    ok(il[0] === 82 && il[1] === true && konya.length === 32 && konya.includes('Meram') && ankara.length === 26 && ankara.includes('Çankaya') && !ankara.includes('Meram'), yer + '81 il; ilçeler seçilen ile göre', [il, konya.length, ankara.length]);
    await p.selectOption('#kb_ilce', 'Çankaya'); await p.fill('#kb_adres', 'UYDURMA MAH. 1/2'); await p.fill('#kb_dogT', '1994-05-12'); await p.fill('#kb_tel', '5320000001'); await p.fill('#kb_boy', '1,75'); await p.fill('#kb_kilo', '72,5');
    await p.fill('#kb_yAd', 'UYDURMA YAKIN'); await p.selectOption('#kb_yDer', 'Kardeşi'); await p.fill('#kb_yTel', '05330000002'); await p.click('#kbAdresAl');
    await p.selectOption('[name=nDurum]', 'Alındı'); await p.fill('[name=numune]', '2026-12-10');
    ok(await p.evaluate(() => [...document.querySelector('[name=numPers]').options].map((o) => o.text).join()) === '— seçin —,AYŞE ÖRNEK,MEHMET ÖRNEK,ZEYNEP ÖRNEK,VELİ DENEME' && await p.evaluate(() => [...document.querySelectorAll('[name=num2]')].map((o) => o.value).join()) === ',Eksik Numune,Lipemik,Test Tekrarı,2. Numune Talebi' && !(await p.isVisible('[name=num2T]')), yer + 'numune alan personel ve ikinci numune seçmeli; tarih neden seçilince açılır');
    await p.selectOption('[name=numPers]', 'AYŞE ÖRNEK'); await p.evaluate(() => document.querySelector('[name=num2][value=Lipemik]').click()); await p.fill('[name=num2T]', '2026-12-05');
    await p.fill('#kb_tc', '10000000147'); await kaydet();
    ok((await p.evaluate(() => DTApp.es() ? DTApp.es().kayitlar.length : 0)) === 0 && /T\.C\. Kimlik No hatalı/.test(await bildirim()) && await p.evaluate(() => document.activeElement.id === 'kb_tc'), yer + 'hatalı T.C. Kimlik No ile kaydedilmez, alana gidilir', await bildirim());
    await p.fill('#kb_tc', TC10); await kaydet();
    ok((await p.evaluate(() => DTApp.es().kayitlar.length)) === 0 && /İkinci numune tarihi ilk numuneden önce/.test(await bildirim()), yer + 'ikinci numune ilkinden önce olamaz', await bildirim());
    await p.fill('[name=num2T]', '2026-12-18'); await kaydet();
    let r = await son();
    ok(r && r.kb && JSON.stringify(Object.assign({}, r.kb, { dogT: 0 })) === JSON.stringify({ tc: TC10, dogT: 0, tel: '0532 000 00 01', il: 'Ankara', ilce: 'Çankaya', adres: 'UYDURMA MAH. 1/2', boy: 175, kilo: 72.5, yAd: 'UYDURMA YAKIN', yDer: 'Kardeşi', yTel: '0533 000 00 02', yIl: 'Ankara', yIlce: 'Çankaya', yAdres: 'UYDURMA MAH. 1/2' }) &&
      await p.evaluate((v) => DT.iso(v), r.kb.dogT) === '1994-05-12' && r.numPers === 'AYŞE ÖRNEK' && r.num2 === 'Lipemik' && await p.evaluate((v) => DT.iso(v), r.num2T) === '2026-12-18', yer + 'bütün alanlar kaydedildi', r);
    // yeniden açılınca aynen gelir; uygulama kapanıp açılınca durur
    await p.reload(); await p.waitForTimeout(900); await git(p, '/es/kayit/' + r.id, 700);
    ok(await p.evaluate(() => ['tc', 'dogT', 'tel', 'il', 'ilce', 'boy', 'kilo', 'yDer', 'yIlce'].map((a) => document.querySelector('#kb_' + a).value).join('|')) === TC10 + '|1994-05-12|0532 000 00 01|Ankara|Çankaya|175|72,5|Kardeşi|Çankaya', yer + 'yeniden açılınca form aynı değerlerle dolu');
    await kaydet(); ok(JSON.stringify(await son()) === JSON.stringify(r), yer + 'değiştirmeden kaydetmek kaydı değiştirmez');
    // aynı bağışçının yeni eşleşmesi: bilgiler getirilir; başka bağışçıda aynı T.C. uyarılır
    await git(p, '/es/kayit/yeni'); await p.fill('[name=unit]', 'T001300000011'); await p.fill('[name=ad]', 'ÖRNEK BAĞIŞÇI'); await p.fill('[name=talep]', '2026-12-20'); await p.click('#kbGetir'); await p.waitForTimeout(150);
    ok(await p.inputValue('#kb_tc') === TC10 && await p.inputValue('#kb_ilce') === 'Çankaya' && await p.inputValue('#kb_yDer') === 'Kardeşi' && !(await p.isVisible('#kbTcUy')), yer + 'bağışçının önceki eşleşmesindeki bilgiler getirildi');
    await p.fill('[name=unit]', 'T001300000099'); await p.dispatchEvent('[name=unit]', 'change'); await p.waitForTimeout(200);
    ok(/başka bir bağışçı numarasıyla da kayıtlı/.test(await p.evaluate(() => document.querySelector('#kbTcUy').hidden ? '' : document.querySelector('#kbTcUy').innerText)), yer + 'aynı T.C. başka bağışçı numarasıyla kayıtlıysa bildirir; o eşleşmeler birlikte görünür');
    ok(/1 eşleşmesi daha var/.test(await p.evaluate(() => document.querySelector('#esUnitUy').innerText)), yer + 'numarası farklı olsa da aynı T.C. no’lu eşleşme “bu bağışçının” sayılır');
    // yalnız T.C. no yazınca: kayıtlı kişinin bilgileri boş alanlara dolar, yazılmış alan değişmez
    await git(p, '/es/kayitlar'); await git(p, '/es/kayit/yeni'); await p.fill('#kb_yAd', 'ELLE YAZILAN'); await p.fill('#kb_tc', TC10); await p.waitForTimeout(250);
    ok(await p.evaluate(() => ['[name=unit]', '[name=ad]', '#kb_dogT', '#kb_tel', '#kb_il', '#kb_ilce', '#kb_boy', '#kb_kilo', '#kb_yDer', '#kb_yAd'].map((a) => document.querySelector(a).value).join('|')) === 'T001300000011|ÖRNEK BAĞIŞÇI|1994-05-12|0532 000 00 01|Ankara|Çankaya|175|72,5|Kardeşi|ELLE YAZILAN' &&
      /bu numarayla kayıtlı/.test(await p.evaluate(() => document.querySelector('#kbTcOk').innerText)), yer + 'T.C. no yazınca kayıtlı bilgiler boş alanlara doldu; elle yazılan kaldı', await p.evaluate(() => document.querySelector('#kbTcOk').innerText));
    // Donör Kartı: T.C. no ve doğum tarihi görünür; kart listesinde T.C. no ile bulunur
    await p.evaluate(() => { const s = DTApp.state(); s.donors.push(Object.assign(DT.emptyDonor(), { id: 'TCD', hk: 'KK98123P', dno: 'T001300000011', ad: 'ÖRNEK BAĞIŞÇI', sk: DT.today() - 3 })); DTApp.commit(); });
    await git(p, '/kart/TCD'); ok(/T\.C\. Kimlik No 10000000146/.test(await metin(p)) && /Doğum tarihi 12\.05\.1994/.test(await metin(p)), yer + 'Donör Kartı’nda T.C. no ve doğum tarihi');
    await git(p, '/kartlar'); await p.fill('[data-ui=kartAra]', TC10); await p.waitForTimeout(400); ok(/^1 donör/.test(await p.evaluate(() => document.querySelector('#klist').innerText.trim())), yer + 'Donör Kartları’nda T.C. no ile bulunur');
    // arama T.C. no ile bulur; Değişiklik Kaydı’nda yalnız son 4 hane
    await git(p, '/es/kayitlar'); await p.fill('[data-ui=esAra]', TC10); await p.waitForTimeout(600);
    ok(/ÖRNEK BAĞIŞÇI/.test(await p.evaluate(() => document.querySelector('#eslist').innerText)) && /İkinci numune: lipemik/i.test(await metin(p)), yer + 'T.C. no ile bulunur; listede ikinci numune rozeti');
    const dk = JSON.stringify(await p.evaluate(() => DTApp.degisiklik()));
    ok(dk.indexOf(TC10) < 0 && dk.indexOf('•••••••0146') > 0, yer + 'Değişiklik Kaydı’nda T.C. no’nun yalnız son 4 hanesi');
    // Excel: sorulur, işaretlenmezse kişi bilgileri yazılmaz
    const excel = async (isaret) => {
      await p.evaluate(() => { window.__dosya = []; }); await git(p, '/g/eslesme'); await p.click('[data-act=esExcel]'); await p.waitForTimeout(250);
      const acik = await p.evaluate(() => document.querySelector('#esExKisi').checked); if (isaret) await p.click('#esExKisi'); await p.click('#sheet [data-act=esExcel]'); await p.waitForTimeout(1500);
      return p.evaluate(async (a) => { const f = window.__dosya.pop(), b = Uint8Array.from(atob(f.b64), (c) => c.charCodeAt(0)), wb = await XLSXIO.openWorkbook(b.buffer); let t = ''; for (const s of wb.sheetNames) t += JSON.stringify(await wb.sheet(s, { maxCol: 60 })); return [a, wb.sheetNames.includes('Kişi Bilgileri'), t.includes('10000000146'), t.includes('UYDURMA MAH')].join(); }, acik);
    };
    const e1 = await excel(false), e2 = await excel(true);
    ok(e1 === 'false,false,false,false' && e2 === 'false,true,true,true', yer + 'Excel’e kişi bilgileri yalnız işaretlenirse yazılır', [e1, e2]);
    ok(await p.evaluate(() => { const m = BK.metin(BK.bildirim(DTApp.state(), DTApp.es(), {})); return !/10000000146|UYDURMA|0532 000 00 01/.test(m) && /Lipemik/.test(m); }), yer + 'Koordinasyon bildiriminde kişi bilgisi yok');
    ok(X.err.length === 0, yer + 'konsol hatası yok', X.err.slice(0, 3));
    await X.ctx.close();
  }
}

(async () => {
  const srv = sunucu();
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const tarayici = await chromium.launch(process.env.DT_CHROME ? { executablePath: process.env.DT_CHROME, args: ['--no-sandbox'] } : {});
  const gecici = fs.mkdtempSync(path.join(os.tmpdir(), 'dt-vg-'));
  const T = await sayfa(tarayici, port, false), p = T.p;

  console.log('1) Excel’e aktar → Excel’den içe aktar: donör dışı veri silinmez');
  ok(await p.evaluate(KUR) === 8, 'uydurma veri kuruldu'); await p.waitForTimeout(400);
  const once = await say(p);
  await git(p, '/ayarlar/veri'); await p.click('[data-act=exportXlsx]'); await p.waitForTimeout(1800);
  const f = await p.evaluate(() => (window.__dosya || []).filter((x) => /\.xlsx$/.test(x.ad)).pop());
  const xlsx = path.join(gecici, 'disari.xlsx');
  fs.writeFileSync(xlsx, Buffer.from(f.b64, 'base64'));
  ok(Buffer.from(f.b64, 'base64').indexOf('docProps/core.xml') > 0, 'Excel’e aktar dosyası kaydedilme zamanını taşır (docProps/core.xml)');
  await git(p, '/ayarlar/veri');
  let [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-act=import]')]);
  await fc.setFiles(xlsx); await p.waitForTimeout(1500);
  await p.evaluate(() => { document.querySelectorAll('#sheet details').forEach((d) => { d.open = true; }); });
  let s = await sheet(p);
  ok(s.say.join() === '0,0,8,0' && !s.kutu && /Personel ataması: 4 → 4/.test(s.t) && /dosyada yok, cihazdaki korunur/.test(s.t) && /Plan notu: 1 → 1/.test(s.t),
    'önizleme: 8 aynı; atama, ajanda, plan notu korunuyor; ayrı onay gerekmiyor', s.t.slice(0, 500));
  await p.click('#cfOk'); await p.waitForTimeout(1800);
  ok(JSON.stringify(await say(p)) === JSON.stringify(once), 'içe aktarmadan sonra hiçbir küme azalmadı', { once, sonra: await say(p) });

  console.log('2) Geri dönüş noktaları');
  await git(p, '/ayarlar/yedek', 600);
  let t = await metin(p);
  ok(/Geri dönüş noktaları/.test(t) && /Excel’den içe aktarma öncesi · disari\.xlsx/.test(t), 'içe aktarmadan önce nokta yazıldı', t.slice(0, 400));
  await p.click('[data-act=wipe]'); await p.waitForTimeout(300); await p.click('#cfOk'); await p.waitForTimeout(1500);
  ok((await say(p)).d === 0, 'tüm veriler silindi');
  await git(p, '/ayarlar/yedek', 600);
  ok(/Tüm verileri silme öncesi/.test(await metin(p)), 'silmeden önce nokta yazıldı');
  await p.click('[data-act=anlikDon]'); await p.waitForTimeout(400);
  ok(/Geri dönüş noktasına dön/.test((await sheet(p)).t), 'dönüş onayı soruldu');
  await p.click('#cfOk'); await p.waitForTimeout(2000);
  ok(JSON.stringify(await say(p)) === JSON.stringify(once), 'silme öncesi noktaya dönüldü: bütün kümeler geri geldi', await say(p));
  await git(p, '/ayarlar/yedek', 600);
  ok(/Geri dönüş öncesi/.test(await metin(p)), 'geri dönüşün kendisi de geri alınabilir (nokta yazıldı)');
  await git(p, '/arsiv/degisiklik', 900);
  ok(/Geri dönüş noktasına dönüldü/.test(await metin(p)), 'Değişiklik Kaydı’nda geri dönüş olayı var');

  console.log('3) Güvenli açılış: okunamayan veri boş veriyle silinmez');
  const bozuk = '{"donors":[{"id":"X1","ad":"ÖRNEK BOZUK"';
  await p.evaluate((b) => localStorage.setItem('donorTakip.v1', b), bozuk);
  await p.reload(); await p.waitForTimeout(1600);
  s = await sheet(p);
  ok(s.acik && /Kayıtlı veri okunamadı/.test(s.t) && /Boş veriyle başla/.test(s.t) && /Geri dönüş noktasına dön/.test(s.t), 'kurtarma penceresi açıldı', s.t.slice(0, 200));
  await p.evaluate(() => { document.getElementById('sheet').hidden = true; DTApp.commit(); }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => localStorage.getItem('donorTakip.v1')) === bozuk, 'kaydetme denendi ama okunamayan veri üzerine yazılmadı');
  await p.click('#sheet [data-act=kurtarmaBos]'); await p.waitForTimeout(300); await p.click('#cfOk'); await p.waitForTimeout(900);
  const sonLS = await p.evaluate(() => localStorage.getItem('donorTakip.v1'));
  ok(sonLS !== bozuk && JSON.parse(sonLS).donors.length === 0, 'boş başlandı, kaydetme açıldı');
  ok(await idbAnahtar(p, /^kurtarma:/), 'ham veri cihazda saklandı');

  console.log('4) Kaydedilemeyen değişiklik');
  await p.evaluate(KUR); await p.waitForTimeout(400);
  await p.evaluate(() => {
    const asil = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'donorTakip.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } return asil.call(this, k, v); };
    DTApp.state().ajanda.push({ id: 'A2', tarih: DT.today() + 3, saat: '10:00', not: 'ÖRNEK EK NOT', personel: '' }); DTApp.commit();
  });
  await p.waitForTimeout(400);
  s = await sheet(p);
  ok(/Değişiklik kaydedilemedi/.test(s.t) && /Yedek al/.test(s.t), 'kaydedilemedi penceresi ve Yedek al düğmesi', s.t.slice(0, 200));
  await p.click('#sheet [data-act=backup]'); await p.waitForTimeout(1200);
  const y = await p.evaluate(() => (window.__dosya || []).filter((x) => /yedek/.test(x.ad)).pop());
  ok(y && JSON.parse(Buffer.from(y.b64, 'base64').toString('utf8')).ajanda.length === 2, 'yedek ekrandaki son hali (kaydedilemeyen değişiklik dahil) içeriyor');

  console.log('5) Veri yapısı onarımı');
  await T.temiz();
  await p.evaluate(KUR); await p.waitForTimeout(300);
  await p.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('donorTakip.v1'));
    s.ekKons = { bozuk: true }; s.donors[3].id = s.donors[1].id; s.harcama = [null, { id: 'H1', donorId: 'U0', tarih: DT.today() - 2, tutar: 100, detay: 'Yemek' }];
    localStorage.setItem('donorTakip.v1', JSON.stringify(s));
  });
  await p.reload(); await p.waitForTimeout(1800);
  s = await sheet(p);
  const st = await p.evaluate(() => { const s = DTApp.state(); return { kons: Array.isArray(s.ekKons), d: s.donors.length, tekil: new Set(s.donors.map((d) => d.id)).size, h: s.harcama.length }; });
  ok(!s.acik || !/okunamadı/.test(s.t), 'uygulama kurtarma penceresine düşmeden açıldı');
  ok(st.kons && st.d === 8 && st.tekil === 8 && st.h === 1, 'türü bozuk alan düzeltildi, kimlikler tekil, gerçek kayıtların hepsi duruyor', st);
  await git(p, '/arsiv/degisiklik', 900);
  ok(/Veri yapısı onarıldı/.test(await metin(p)), 'onarım Değişiklik Kaydı’nda');
  ok(await idbAnahtar(p, /^kurtarma:/), 'onarım öncesi ham veri cihazda saklandı');
  ok((await p.evaluate(() => DTApp.hatalar())).some((x) => /Veri yapısı onarıldı/.test(x.m)), 'onarım hata kaydına da yazıldı');

  console.log('6) Hata kaydı');
  await p.evaluate(() => { setTimeout(() => { throw new Error('ÖRNEK HATA (test)'); }, 0); }); await p.waitForTimeout(300);
  const hl = await p.evaluate(() => DTApp.hatalar());
  ok(hl.length && /ÖRNEK HATA/.test(hl[0].m) && hl[0].v === '1.0.104', 'yakalanmamış hata zaman, sayfa ve sürümle kaydedildi', hl[0]);
  await git(p, '/ayarlar', 500);
  ok(/Hata kaydı/.test(await metin(p)), 'Ayarlar’da Hata kaydı düğmesi');
  await git(p, '/ayarlar/hata', 500);
  t = await metin(p);
  ok(/ÖRNEK HATA/.test(t) && /Panoya kopyala/.test(t), 'Hata kaydı sayfası kaydı gösteriyor');
  await p.click('[data-act=hataKopyala]'); await p.waitForTimeout(200);
  ok((await p.evaluate(() => window.__kopya.pop() || '')).indexOf('ÖRNEK HATA') > 0, 'kayıt panoya kopyalandı');

  console.log('7) Yedek hatırlatması (telefon)');
  await git(p, '/', 600);
  ok(/Yedek alın/.test(await metin(p)) && /yedek alındığı görünmüyor/.test(await metin(p)), 'yedeksiz cihazda Ana Sayfa’da hatırlatma');
  await p.click('.yedekuyari [data-act=backup]'); await p.waitForTimeout(1200);
  ok(!/Yedek alın/.test(await metin(p)), 'yedek alınca hatırlatma kalktı');
  await p.evaluate(() => { localStorage.setItem('donorTakip.sonYedek', JSON.stringify({ zaman: new Date(Date.now() - 9 * 86400000).toISOString(), tur: 'elle' })); DTApp.render(); });
  await p.waitForTimeout(300);
  ok(/Son yedek 9 gün önce/.test(await metin(p)), '9 gün önceki yedekte yeniden hatırlatıyor');
  await p.click('.yedekuyari [data-act=yedekErtele]'); await p.waitForTimeout(300);
  ok(!/Yedek alın/.test(await metin(p)), '“3 gün sonra hatırlat” ile kalktı');
  ok(T.err.length === 0, 'telefonda konsol hatası yok', T.err.slice(0, 3));
  await T.ctx.close();

  console.log('8) Otomatik yedek (bilgisayar)');
  const B = await sayfa(tarayici, port, true), q = B.p;
  await q.evaluate(KUR); await q.waitForTimeout(300);
  ok(await q.evaluate(() => DTApp.otoYedek()), 'otomatik yedek yazıldı');
  const oto = await q.evaluate(() => window.__oto);
  ok(oto.length === 1 && /^DonorTakip_otomatik_yedek_\d{4}-\d{2}-\d{2}\.json$/.test(oto[0].ad), 'dosya adı günlük', oto.map((x) => x.ad));
  ok(await q.evaluate((m) => { const o = JSON.parse(m); return IA.dogrula(o).ok && o.donors.length === 8; }, oto[0].metin), 'otomatik yedek bütünlük özetli ve tam (8 donör)');
  ok(!(await q.evaluate(() => DTApp.otoYedek())) && (await q.evaluate(() => window.__oto.length)) === 1, 'aynı gün ikinci kez yazılmaz');
  await git(q, '/ayarlar/yedek', 600);
  t = await metin(q);
  ok(/Otomatik yedek:/.test(t) && /Otomatik yedek klasörünü aç/.test(t) && /Son yedek:/.test(t), 'Yedek sayfasında otomatik yedek durumu ve klasör düğmesi', t.slice(0, 300));
  await git(q, '/arsiv/degisiklik', 900);
  ok(/Otomatik yedek alındı/.test(await metin(q)), 'otomatik yedek Değişiklik Kaydı’nda');
  await git(q, '/', 500);
  ok(!/Yedek alın|yazılamadı/.test(await metin(q)), 'otomatik yedek varken Ana Sayfa’da hatırlatma yok');
  await q.evaluate(() => { window.__otoBozuk = true; });
  ok(!(await q.evaluate(() => DTApp.otoYedek(true))), 'yazılamayan otomatik yedek başarısız döner');
  await git(q, '/ayarlar', 200); await git(q, '/', 600);
  ok(/Otomatik yedek yazılamadı/.test(await metin(q)), 'yazılamayınca Ana Sayfa’da uyarı');
  ok((await q.evaluate(() => window.__sayfaHata)).some((m) => /Otomatik yedek yazılamadı/.test(m)), 'hata bilgisayarın hata.log’una da gönderildi');
  ok(B.err.length === 0, 'bilgisayarda konsol hatası yok', B.err.slice(0, 3));

  console.log('9) Mali İşler: bütün kayıtları sil ve geri getir');
  await T9(tarayici, port);
  console.log('10) Eşleşme kaydında kişi bilgileri, ilişkili kişi, ikinci numune');
  await T10(tarayici, port, gecici);

  await tarayici.close(); srv.close();
  fs.rmSync(gecici, { recursive: true, force: true });
  console.log('Veri güvenliği uçtan uca testi: ' + gecen + ' / ' + (gecen + hata) + ' geçti');
  process.exit(hata ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
