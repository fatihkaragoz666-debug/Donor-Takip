'use strict';
/*
 * Arayüz duman testi: uygulamanın bütün sayfaları gerçek bir tarayıcıda (Chromium), telefon ve bilgisayar
 * genişliğinde açılır. Uydurma deneme verisi kullanılır; gerçek kişi bilgisi yoktur.
 *
 * Her sayfada denetlenen:
 *   1. JavaScript hatası yok (sayfa hatası ya da konsola yazılan hata).
 *   2. Telefonda sayfa yana taşmıyor (yatay kaydırma çıkmıyor).
 *   3. Erişilebilirlik (axe-core): adsız düğme ve bağlantı yok, görsellerin metin karşılığı var, yazı ile zemin
 *      arasındaki karşıtlık yeterli (WCAG 2.1 AA, 4.5:1). Karşıtlık sorunları rapora yazılır; adsız düğme hatadır.
 *
 * Çalıştırma:  npm i playwright axe-core && npx playwright install chromium
 *              node tests/arayuz.test.js            (DT_CHROME=/yol/chromium ile başka tarayıcı,
 *                                                     DT_EKRAN=klasör ile her sayfanın ekran görüntüsü)
 * Sayfa listesi Windows öz testiyle (masaustu/oztest.js, ROTALAR) aynıdır; yeni sayfa oraya eklenince burada da denenir.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const KOK = path.join(__dirname, '..');
const WWW = path.join(KOK, 'app/src/main/assets/www');
const ARAYUZ = path.join(KOK, 'masaustu/arayuz');
const EKRAN = process.env.DT_EKRAN || '';
const RAPOR = process.env.DT_RAPOR || '';

let chromium, AXE;
try { chromium = require('playwright').chromium; } catch (e) {
  console.error('playwright bulunamadı: npm i playwright axe-core && npx playwright install chromium'); process.exit(2);
}
try { AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'); } catch (e) {
  console.error('axe-core bulunamadı: npm i axe-core'); process.exit(2);
}

// sayfa listesi: Windows öz testindeki ROTALAR (tek kaynak)
const ozt = fs.readFileSync(path.join(KOK, 'masaustu/oztest.js'), 'utf8');
const ROTALAR = JSON.parse(ozt.match(/const ROTALAR = (\[[^\]]*\]);/)[1].replace(/'/g, '"'));

const TIP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.woff': 'font/woff', '.svg': 'image/svg+xml', '.json': 'application/json' };

// Bilgisayar programındaki gibi: index.html'e masaustu.css ve arayuz.js eklenir (masaustu/main.js)
function sunucu(masaustu) {
  return http.createServer((q, r) => {
    let u = decodeURIComponent(q.url.split('?')[0]);
    if (u === '/') u = '/index.html';
    const taban = u.startsWith('/_masaustu/') ? ARAYUZ : WWW;
    const f = path.normalize(path.join(taban, u.startsWith('/_masaustu/') ? u.slice(11) : u));
    if (!f.startsWith(taban) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end(); }
    let b = fs.readFileSync(f);
    if (u === '/index.html' && masaustu) {
      b = Buffer.from(b.toString().replace('</head>', '<link rel="stylesheet" href="_masaustu/masaustu.css">\n</head>')
        .replace('</body>', '<script src="_masaustu/arayuz.js"></script>\n</body>'));
    }
    r.setHeader('content-type', TIP[path.extname(f)] || 'application/octet-stream');
    r.end(b);
  });
}

// uydurma deneme verisi (öz testtekiyle aynı biçim): sayfalar dolu görünsün
const GM_ORNEK = fs.readFileSync(path.join(__dirname, 'gm-ornek.js'), 'utf8');
const TOHUM = '(function(){ var s = JSON.parse(JSON.stringify(DTApp.state())), t = DT.today(), ' +
  'ad = ["AHMET KAYA", "FATMA DEMİR", "MUSTAFA ÇELİK", "EMİNE ŞAHİN", "ALİ YILDIZ", "ZEHRA ÖZTÜRK", "HASAN AYDIN", "ELİF KOÇ"]; ' +
  's.lists.personel = ["AYŞE", "MEHMET", "EMRE", "ZEYNEP"]; s.settings.merkez = DT.merkezVarsayilan("OABKM"); s.donors = ad.map(function (a, i) { return { id: "OZ" + i, dno: "T48" + (2300 + i), ' +
  'hk: "KK9" + (2100 + i) + "P", ad: a, tel: "0 53" + i + " 100 10 1" + i, ikamet: i % 2 ? "MELİKGAZİ/KAYSERİ" : "ÇANKAYA/ANKARA", ' +
  'hastane: ["BİLKENT ERİŞKİN", "ONKOLOJİ", "ETLİK"][i % 3], yontem: "PERİFERİK", sk: t - 14 + i * 3, top: t - 4 + i * 3, bolge: "ANKARA HACETTEPE", ' +
  'personel: s.lists.personel[i % 4], tasiyan: s.lists.personel[(i + 1) % 4], aciklama: "" }; }); DTApp.replaceState(s, ""); return s.donors.length; })()';

const KIPLER = [
  { ad: 'telefon', masaustu: false, ctx: { viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
  { ad: 'bilgisayar', masaustu: true, ctx: { viewport: { width: 1366, height: 768 } } }
];
// hata sayılan erişilebilirlik kuralları; öbürleri (karşıtlık dahil) rapora yazılır
const AXE_HATA = new Set(['button-name', 'link-name', 'image-alt', 'input-button-name', 'aria-valid-attr', 'aria-valid-attr-value', 'duplicate-id-aria']);
const AXE_KURAL = ['button-name', 'link-name', 'image-alt', 'input-button-name', 'aria-valid-attr', 'aria-valid-attr-value', 'duplicate-id-aria', 'color-contrast', 'label'];

(async () => {
  const tarayici = await chromium.launch(process.env.DT_CHROME ? { executablePath: process.env.DT_CHROME, args: ['--no-sandbox'] } : {});
  const sonuc = { hatalar: [], uyarilar: [], sayfa: 0, karsitlik: {} };
  if (EKRAN) fs.mkdirSync(EKRAN, { recursive: true });
  for (const k of KIPLER) {
    const s = sunucu(k.masaustu);
    await new Promise((r) => s.listen(0, '127.0.0.1', r));
    const ctx = await tarayici.newContext(k.ctx);
    const p = await ctx.newPage();
    let rota = '(açılış)';
    p.on('pageerror', (e) => sonuc.hatalar.push(k.ad + ' #/' + rota + ': sayfa hatası: ' + e.message));
    p.on('console', (c) => { if (c.type() === 'error') sonuc.hatalar.push(k.ad + ' #/' + rota + ': konsol hatası: ' + c.text()); });
    await p.goto('http://127.0.0.1:' + s.address().port + '/');
    await p.waitForFunction(() => window.DTApp && document.querySelector('#view').children.length > 0, null, { timeout: 15000 });
    await p.evaluate(TOHUM);
    await p.waitForTimeout(400);
    // Türkiye Geneli (#/gm): uydurma Genel Müdürlük dosyaları sayfanın içinde üretilip alınır
    await p.addScriptTag({ content: GM_ORNEK });
    const gmDurum = await p.evaluate(async () => {
      const o = window.GMOrnek(DT, XLSXIO, DT.today());
      for (const a of ['es', 'mih', 'mali']) await DTApp.gmAl(o[a], a + '.xlsx');
      return DTApp.gmDurum();
    });
    if (!gmDurum || !gmDurum.es || !gmDurum.mih || !gmDurum.mali) sonuc.hatalar.push(k.ad + ': uydurma Genel Müdürlük dosyaları alınamadı ' + JSON.stringify(gmDurum));
    for (rota of ROTALAR) {
      await p.evaluate((h) => { location.hash = '#/' + h; }, rota);
      await p.waitForTimeout(350);
      sonuc.sayfa++;
      const yer = k.ad + ' #/' + rota;
      if (!k.masaustu) {
        const tasma = await p.evaluate(() => {
          const v = document.getElementById('view');
          if (v.scrollWidth <= v.clientWidth + 1) return null;
          // taşan ilk öğe (yatay kaydırılan tablo kutuları sayılmaz)
          const el = Array.prototype.find.call(v.querySelectorAll('*'), (e) => {
            const r = e.getBoundingClientRect();
            return r.right > innerWidth + 1 && !e.closest('.tscroll, .seg, [style*="overflow"]') && getComputedStyle(e).position !== 'fixed';
          });
          return (v.scrollWidth - v.clientWidth) + ' px' + (el ? ' (' + el.tagName.toLowerCase() + '.' + String(el.className).split(' ')[0] + ')' : '');
        });
        if (tasma) sonuc.hatalar.push(yer + ': sayfa yana taşıyor ' + tasma);
      }
      await p.addScriptTag({ content: AXE }).catch(() => {});
      const ax = await p.evaluate((kurallar) => window.axe.run(document, { runOnly: { type: 'rule', values: kurallar }, resultTypes: ['violations'] })
        .then((r) => r.violations.map((v) => ({ id: v.id, n: v.nodes.length, ornek: v.nodes.slice(0, 2).map((x) => x.target.join(' ') + (x.any[0] && x.any[0].data && x.any[0].data.contrastRatio ? ' (' + x.any[0].data.contrastRatio + ':1, ' + x.any[0].data.fgColor + ' / ' + x.any[0].data.bgColor + ')' : '')) }))), AXE_KURAL);
      for (const v of ax) {
        const satir = yer + ': ' + v.id + ' × ' + v.n + ' · ' + v.ornek.join(' | ');
        if (AXE_HATA.has(v.id)) sonuc.hatalar.push(satir); else sonuc.uyarilar.push(satir);
        if (v.id === 'color-contrast') sonuc.karsitlik[yer] = v.n;
      }
      if (EKRAN) await p.screenshot({ path: path.join(EKRAN, k.ad + '_' + (rota || 'ana').replace(/\//g, '-') + '.png') });
    }
    // Koordinasyon rolleri: ayrı veri alanı (bölgenin kayıtları karışmaz), Personel Mesai yok, 18 bölgenin haritası, bölgeye giriş;
    // birim rolleri (Eşleşme, Mihmandarlık, Mali İşler) yalnız kendi bölümünü görür
    rota = '(koordinasyon)';
    const rolAc = async (r) => {
      await p.evaluate((x) => { if (x) localStorage.setItem('donorTakip.rol', x); else localStorage.removeItem('donorTakip.rol'); location.hash = '#/'; location.reload(); }, r);
      await p.waitForFunction(() => window.DTApp && document.querySelector('#view').children.length > 0, null, { timeout: 15000 });
      await p.waitForTimeout(700);
    };
    const bolgeDonor = await p.evaluate(() => DTApp.state().donors.length);
    await rolAc('koordinasyon');
    const kr = await p.evaluate(async () => {
      const bekle = (ms) => new Promise((r) => setTimeout(r, ms)), o = {};
      o.rol = DTApp.nav.rol(); o.donor = DTApp.state().donors.length; o.kod = DT.MERKEZ.kod; o.kbm = DT.MERKEZ.kbm.length;
      o.harita = !!document.querySelector('.anabtn.gmah'); o.mesai = !!document.querySelector('[data-h="/mesai"]'); o.bolum = document.querySelectorAll('.anabtn').length;
      location.hash = '#/mesai'; await bekle(350); o.mesaiSayfa = document.querySelector('#title').textContent;
      location.hash = '#/bolumler'; await bekle(350); o.mesaiBolum = !!document.querySelector('[data-h="/mesai"], [data-h="/g/mesai"]');
      location.hash = '#/gm/bolgeler'; await bekle(500); o.bolge = document.querySelectorAll('svg.gmhr .hb').length; o.igne = document.querySelectorAll('svg.gmhr .hi').length; o.liste = document.querySelectorAll('.gmbl .gmb').length;
      const b = document.querySelector('svg.gmhr .hb[data-h="/gm/bolge/EBKM"]'); if (b) b.dispatchEvent(new MouseEvent('click', { bubbles: true })); await bekle(450);
      o.giris = location.hash; o.baslik = (document.querySelector('.gmbb .ad') || {}).textContent || '';
      // Koordinasyon'un kendi kaydı: iki donör (bölgenin sekiz donörüne dokunmaz)
      const s2 = JSON.parse(JSON.stringify(DTApp.state())), t = DT.today();
      s2.donors = ['KOORDİNASYON DENEME BİR', 'KOORDİNASYON DENEME İKİ'].map((a, i) => ({ id: 'KR' + i, dno: 'T49' + (100 + i), hk: 'KR9' + i + 'P', ad: a, sk: t - 3 + i, top: t + 20 + i, hastane: 'DENEME', yontem: 'PERİFERİK' }));
      DTApp.replaceState(s2, ''); await bekle(300); o.donorSonra = DTApp.state().donors.length;
      return o;
    });
    if (!(kr.rol === 'koordinasyon' && kr.donor === 0 && kr.kod === 'KOOR' && kr.kbm === 18 && kr.harita && !kr.mesai && kr.bolum === 5 && /Erişim|kapalı/i.test(kr.mesaiSayfa) && !kr.mesaiBolum &&
        kr.bolge === 18 && kr.igne === 18 && kr.liste === 18 && kr.giris === '#/gm/bolge/EBKM' && /Ege/.test(kr.baslik) && kr.donorSonra === 2))
      sonuc.hatalar.push(k.ad + ' Koordinasyon Birimi rolü: ' + JSON.stringify(kr));
    if (EKRAN) { await p.evaluate(() => { location.hash = '#/gm/bolgeler'; }); await p.waitForTimeout(450); await p.screenshot({ path: path.join(EKRAN, k.ad + '_koordinasyon-harita.png') }); }
    // birim rolleri: aynı Koordinasyon verisi, yalnız kendi bölümü
    const BIRIM = { 'koor-es': ['/g/eslesme', ['/mihmandarlik', '/g/harcama', '/harcama', '/donorler', '/gm/surec', '/gm'], '/gm/eslesme'],
      'koor-mih': ['/mihmandarlik', ['/g/eslesme', '/es/kayitlar', '/g/harcama', '/gm/mali'], '/gm/surec'], 'koor-mali': ['/g/harcama', ['/g/eslesme', '/mihmandarlik', '/donorler', '/gm/eslesme'], '/gm/mali'] };
    for (const br of Object.keys(BIRIM)) {
      rota = '(' + br + ')';
      await rolAc(br);
      const u = await p.evaluate(async (B) => {
        const bekle = (ms) => new Promise((r) => setTimeout(r, ms)), o = { kapali: [], acik: [] };
        const baslik = async (h) => { location.hash = '#' + h; await bekle(300); return document.querySelector('#title').textContent; };
        o.donor = DTApp.state().donors.length; o.dugme = Array.from(document.querySelectorAll('.anabtn')).map((x) => x.getAttribute('data-h')).join(',');
        o.sekme = Array.from(document.querySelectorAll('#tabs button')).map((x) => x.getAttribute('data-h')).join(',');
        for (const y of B[1]) if (!/Erişim/.test(await baslik(y))) o.kapali.push(y);
        for (const y of [B[0], B[2], '/gm/bolgeler', '/gm/bolge/OABKM', '/g/dashboard', '/ayarlar', '/dash/raporlar']) if (/Erişim/.test(await baslik(y))) o.acik.push(y);
        await baslik('/gm/bolge/OABKM'); o.kart = Array.from(document.querySelectorAll('.page.gm .kpi .l')).map((x) => x.textContent).join('|');
        return o;
      }, BIRIM[br]);
      const beklenenDugme = '/gm/bolgeler,' + BIRIM[br][0] + ',/g/dashboard', digerAlan = br === 'koor-es' ? /Mihmandarlık talebi|Bağışçı gideri/ : br === 'koor-mih' ? /Eşleşme talebi|Bağışçı gideri/ : /Eşleşme talebi|Mihmandarlık talebi/;
      if (!(u.donor === 2 && u.dugme === beklenenDugme && u.sekme === '/,' + BIRIM[br][0] + ',/g/dashboard,/gm/bolgeler' && !u.kapali.length && !u.acik.length && u.kart && !digerAlan.test(u.kart)))
        sonuc.hatalar.push(k.ad + ' ' + br + ' birim rolü: ' + JSON.stringify(u));
    }
    // bölge rolüne dönüş: bölgenin kayıtları olduğu gibi
    // Koordinasyon dosyası (uydurma Mali İşler Takip) bölge düğmesinden (Mali İşler › Excel’den veri al) seçilince reddedilmez:
    // Türkiye verisine alınır, Türkiye · Mali işler açılır. (Buraya gelindiğinde rol Koordinasyon · Mali İşler’dir.)
    rota = '(koordinasyon dosyası)';
    await p.addScriptTag({ content: GM_ORNEK });
    const b64 = await p.evaluate(() => { const o = window.GMOrnek(DT, XLSXIO, DT.today()); let s2 = ''; const u = new Uint8Array(o.mali); for (let i = 0; i < u.length; i += 0x8000) s2 += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s2); });
    const gecici = path.join(require('os').tmpdir(), 'dt_uydurma_mali_' + k.ad + '.xlsx');
    fs.writeFileSync(gecici, Buffer.from(b64, 'base64'));
    await p.evaluate(() => { location.hash = '#/harcama/veri'; });
    await p.waitForTimeout(500);
    await p.locator('[data-act="veriAlSec"]').first().click();
    await p.setInputFiles('#fileInput', gecici);
    await p.waitForFunction(() => location.hash === '#/gm/mali' && !document.getElementById('busy'), null, { timeout: 15000 }).catch(() => {});
    await p.waitForTimeout(400);
    const kd = await p.evaluate(() => ({ yol: location.hash, baslik: document.querySelector('#title').textContent, gosterge: document.querySelectorAll('.page.gm .gmh').length, durum: DTApp.gmDurum() }));
    if (!(kd.yol === '#/gm/mali' && /Mali/.test(kd.baslik) && kd.gosterge >= 3 && kd.durum && kd.durum.mali === 360)) sonuc.hatalar.push(k.ad + ' Koordinasyon dosyası bölge düğmesinden alınamadı: ' + JSON.stringify(kd));
    try { fs.unlinkSync(gecici); } catch (e) { /* geç */ }
    // Ayarlar › Kullanım’daki rol düğmesiyle (kullanıcının yolu): veri alanı değişir, sayfa yeniden açılır
    rota = '(bölgeye dönüş)';
    await p.evaluate(() => { location.hash = '#/ayarlar'; });
    await p.waitForTimeout(500);
    await p.locator('[data-act="rolSec"][data-v="koordinator"]').first().click();
    await p.waitForTimeout(1500);
    await p.waitForFunction(() => window.DTApp && document.querySelector('#view').children.length > 0 && !document.getElementById('busy'), null, { timeout: 15000 });
    await p.waitForTimeout(500);
    const geri = await p.evaluate(() => ({ donor: DTApp.state().donors.length, kod: DT.MERKEZ.kod, rol: DTApp.nav.rol() }));
    if (!(geri.donor === bolgeDonor && bolgeDonor === 8 && geri.kod === 'OABKM' && geri.rol === 'koordinator')) sonuc.hatalar.push(k.ad + ' bölgeye dönüş: ' + JSON.stringify(geri) + ' (önce ' + bolgeDonor + ')');
    await ctx.close();
    s.close();
  }
  await tarayici.close();
  const kars = Object.values(sonuc.karsitlik).reduce((a, b) => a + b, 0);
  console.log('Arayüz duman testi: ' + sonuc.sayfa + ' sayfa (' + ROTALAR.length + ' rota × ' + KIPLER.length + ' genişlik)');
  console.log('  hata: ' + sonuc.hatalar.length + ' · uyarı: ' + sonuc.uyarilar.length + ' · karşıtlığı yetersiz öğe: ' + kars);
  sonuc.uyarilar.forEach((u) => console.log('  uyarı  ' + u));
  sonuc.hatalar.forEach((h) => console.log('  HATA   ' + h));
  if (RAPOR) fs.writeFileSync(RAPOR, JSON.stringify(sonuc, null, 2));
  process.exit(sonuc.hatalar.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
