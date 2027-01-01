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
const GM_ORNEK = fs.readFileSync(path.join(__dirname, 'gm-ornek.js'), 'utf8'), PROFIL_ORNEK = fs.readFileSync(path.join(__dirname, 'profil-ornek.js'), 'utf8');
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
    // Görünüm (docs/gorunum.md): Ana Sayfa’da büyük amblem yüklü ve bütün görünür, açılış ekranı kalkmış; bölüm sayfasında madalyon yazının üstüne binmez
    rota = '(amblem)';
    await p.evaluate(() => { location.hash = '#/'; }); await p.waitForTimeout(500);
    const amb = await p.evaluate(() => { const i = document.querySelector('.evbas img'), r = i && i.getBoundingClientRect(); return { yuklu: !!i && i.complete && i.naturalWidth > 0, boy: r ? Math.round(r.height) : 0, gorunur: !!r && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, acilis: !!document.getElementById('acilis'), kirmizi: document.documentElement.classList.contains('anasayfa') }; });
    if (!(amb.yuklu && amb.boy >= (k.masaustu ? 200 : 180) && amb.gorunur && !amb.acilis && amb.kirmizi)) sonuc.hatalar.push(k.ad + ' ana sayfa amblemi: ' + JSON.stringify(amb));
    for (const y of ['g/arsiv', 'g/eslesme', 'g/harcama', 'g/dashboard', 'mihmandarlik', 'mesai', 'gm/surec', 'ayarlar']) {
      await p.evaluate((x) => { location.hash = '#/' + x; }, y); await p.waitForTimeout(250);
      const bin = await p.evaluate(() => { const g = document.querySelector('.page > .ghead:first-child'); if (!g) return ''; const m = g.querySelector('.wm').getBoundingClientRect(), a = document.createRange(); let o = ''; g.querySelectorAll('.gt, .gs').forEach((e) => { a.selectNodeContents(e); for (const q of a.getClientRects()) if (q.right > m.left && q.bottom > m.top && q.top < m.bottom) o = e.textContent.slice(0, 40); }); return o; });
      if (bin) sonuc.hatalar.push(k.ad + ' #/' + y + ': bölüm başlığı madalyonun üstüne biniyor: ' + bin);
    }
    // Mine simgeler (js/simge.js): ortak tanımlar bir kez; simgelerin maskeleri ve geçişleri sayfada; madalyon dolu simgeli; düğmedeki ve
    // üst çubuktaki adlı simge dolu karşılığıyla değişmiş; telefonda seçili sekme dolu, öbürleri çizgi
    rota = '(simgeler)';
    for (const y of ['', 'mihmandarlik', 'g/eslesme', 'ayarlar/yedek']) {
      await p.evaluate((x) => { location.hash = '#/' + x; }, y); await p.waitForTimeout(300);
      const sm = await p.evaluate(() => {
        const q = (s) => Array.from(document.querySelectorAll(s)), gor = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, eksik = [];
        q('svg.mn [mask]').forEach((e) => { const m = /url\(["']?#([^"')]+)/.exec(e.getAttribute('mask')); if (!m || !document.getElementById(m[1])) eksik.push(e.getAttribute('mask')); });
        q('svg.mn [fill^="url("], svg.mn [stroke^="url("]').forEach((e) => ['fill', 'stroke'].forEach((a) => { const m = /url\(#([^)]+)\)/.exec(e.getAttribute(a) || ''); if (m && !document.getElementById(m[1])) eksik.push(m[1]); }));
        return { tanim: q('svg.dt-tanim').length, eksik: eksik.slice(0, 3), madalyon: q('.ai').filter(gor).length, cizgiMadalyon: q('.ai > svg[data-simge]').filter((e) => gor(e) && SIMGE.mine(e.getAttribute('data-simge'))).length,
          dugme: q(SIMGE.SECICI).filter((e) => SIMGE.mine(e.getAttribute('data-simge'))).length, doluDugme: q('.btn > svg.mn, #top .icon > svg.mn').filter(gor).length,
          sekme: q('#tabs button').map((b) => [b.classList.contains('on'), !!b.querySelector('.mn') && gor(b.querySelector('.mn')), !!b.querySelector('svg:not(.mn)') && gor(b.querySelector('svg:not(.mn)'))]) };
      });
      const sekmeTamam = k.masaustu || (sm.sekme.length >= 4 && sm.sekme.every((x) => (x[0] ? x[1] && !x[2] : !x[1] && x[2])));
      if (!(sm.tanim === 1 && !sm.eksik.length && !sm.cizgiMadalyon && !sm.dugme && sekmeTamam && (y !== 'mihmandarlik' || (sm.doluDugme >= 2 && sm.madalyon >= 2)))) sonuc.hatalar.push(k.ad + ' #/' + y + ' simgeler: ' + JSON.stringify(sm));
    }
    const sayfaBak = async () => {
      await p.evaluate((h) => { location.hash = '#/' + h; }, rota);
      await p.waitForTimeout(350);
      sonuc.sayfa++;
      const yer = k.ad + ' #/' + rota;
      // bölge adı ekranda KHBM ile yazılır (1.0.130); saklanan GVM’li değer görünmez (değişiklik kaydı eski değeri de gösterir)
      if (!/degisiklik/.test(rota)) {
        const gvm = await p.evaluate(() => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), o = []; let n; while ((n = w.nextNode())) if (/(^|[^A-Za-zÇĞİÖŞÜçğıöşü])GVM(?![A-Za-zÇĞİÖŞÜçğıöşü])/.test(n.nodeValue) && !n.parentElement.closest('script,style')) o.push(n.nodeValue.replace(/\s+/g, ' ').trim().slice(0, 90)); return o; });
        if (gvm.length) sonuc.hatalar.push(yer + ': ekranda “GVM” × ' + gvm.length + ' · ' + gvm.slice(0, 3).join(' | '));
      }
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
    };
    for (rota of ROTALAR) await sayfaBak();
    // Donör Profili · bölge: bölgenin kendi eşleşme kayıtlarından (uydurma, Türkiye bilgileriyle); süzgeç, kırılım seçimi, öne çıkana dokunma, Excel raporu
    rota = '(donör profili)';
    await p.addScriptTag({ content: PROFIL_ORNEK });
    await p.evaluate(() => {
      const o = window.ProfilOrnek(DT, XLSXIO, DT.today(), { n: 2400, sablon: 0 }), E = DTApp.es();
      o.K.forEach((x, i) => E.kayitlar.push(Object.assign(ES.yeni(), { id: 'PR' + i, no: i + 1, unit: x.u, ad: 'UYDURMA BAĞIŞÇI ' + i, cins: x.c, gvm: ES.BIZIM, kbm: ES.KBM[i % ES.KBM.length], devir: i % 10 ? 'Devir Yok' : 'Devir Yapılan GVM', tur: x.ht.replace('T.C.', 'TC'), talep: x.talep,
        nDurum: x.nd === 'Bekliyor' ? 'Beklemede' : x.nd, numune: x.alim, durum: x.durum, neden: x.neden, dtlT: x.dtl ? x.alim + 3 : null, tr: { dy: x.yil - x.yas, ogr: x.ogr, donasyon: x.don, meslek: x.mes, nufusIl: x.il, red: x.red } })));
      DTApp.esDegisti();
    });
    for (rota of ['es/profil', 'es/profil/kirilim', 'es/profil/egilim', 'es/profil/neden', 'es/profil/tablo', 'es/profil/rehber']) await sayfaBak();
    rota = '(donör profili denetimi)';
    const dp = await p.evaluate(async () => {
      const bekle = (ms) => new Promise((r) => setTimeout(r, ms)), o = {}, sayi = (s) => +String(s || '').replace(/[^\d]/g, '');
      const P = DP.setES(DTApp.es()), sec = (k, v) => { const e = document.querySelector('[data-ui="' + k + '"]'); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); };
      location.hash = '#/es/profil'; await bekle(400); o.n = sayi(document.querySelector('.dpoz b').textContent) === P.n && P.n === 2160; o.kart = document.querySelectorAll('.gmh').length; o.bulgu = document.querySelectorAll('.dpbu').length; o.secili = Array.from(document.querySelectorAll('.dsub button.on')).map((b) => b.textContent).join(',');
      sec('dpYil', String(P.yillar[P.yillar.length - 1])); await bekle(300); document.querySelector('.dpek summary').click(); await bekle(150); sec('dpCins', '1'); await bekle(300);
      const L = DP.sec(P, { yil: P.yillar[P.yillar.length - 1], cins: 1 }); o.suz = sayi(document.querySelector('.dpoz b').textContent) === L.length && L.length > 50; o.fark = document.querySelectorAll('.gmh .gmd').length; o.puan = /puan/.test(document.querySelector('.gmhs').textContent);
      location.hash = '#/es/profil/kirilim'; await bekle(350); document.querySelector('[data-act="dpBoyut"][data-v="ogr"]').click(); await bekle(300); document.querySelector('[data-act="dpOlcu"][data-v="numune"]').click(); await bekle(300);
      const R = DP.kirilim(P, L, 'ogr'); o.satir = document.querySelectorAll('.dptb tr').length === R.L.length + (R.bilinmiyor ? 3 : 2); o.ilk = document.querySelector('.dptb tr:nth-child(2) td:nth-child(2)').textContent === R.L[0].m.n.toLocaleString('tr-TR');
      document.querySelector('[data-act="dpTemiz"]').click(); await bekle(300); o.temiz = sayi(document.querySelector('.dpoz b').textContent) === P.n;
      location.hash = '#/es/profil'; await bekle(350); const b = document.querySelector('.dpbu'); if (b) b.click(); await bekle(350); o.git = /^#\/es\/profil\/(egilim|kirilim)$/.test(location.hash);
      // Türkiye geneli: aynı sayılar Eşleşme istatistiğiyle (GM.model) tutar
      location.hash = '#/gm/profil'; await bekle(450); const G = await new Promise((res, rej) => { const q = indexedDB.open('donorTakip'); q.onsuccess = () => { const g = q.result.transaction('dosya').objectStore('dosya').get('gm'); g.onsuccess = () => res(g.result); g.onerror = rej; }; q.onerror = rej; });
      const Q = DP.setGM(G.es), m = DP.olc(Q, DP.sec(Q, {})), T = GM.model(G, null, null, DT.today(), null).es.T; o.gm = m.n === T.talep && m.al === T.nAlindi && m.dtl === T.dtl && m.nakil === T.nakil && m.vaz === T.vazTop && m.inak === T.inakTop && sayi(document.querySelector('.dpoz b').textContent) === m.n;
      return o;
    });
    if (!(dp.n && dp.kart === 6 && dp.bulgu >= 2 && dp.secili === 'Özet' && dp.suz && dp.fark >= 4 && dp.puan && dp.satir && dp.ilk && dp.temiz && dp.git && dp.gm)) sonuc.hatalar.push(k.ad + ' Donör Profili: ' + JSON.stringify(dp));
    await p.evaluate(async () => { location.hash = '#/es/profil/tablo'; await new Promise((r) => setTimeout(r, 350)); document.querySelector('[data-act="dpRapor"][data-v="xlsx"]').click(); });
    await p.waitForFunction(() => /Donör Profili Raporu hazır/.test((document.querySelector('.sheet') || document.body).textContent), null, { timeout: 15000 }).catch(() => sonuc.hatalar.push(k.ad + ' Donör Profili: Excel raporu hazırlanmadı'));
    await p.evaluate(async () => { const x = document.querySelector('[data-act="closeSheet"]'); if (x) x.click(); DTApp.es().kayitlar.length = 0; DTApp.esDegisti(); await new Promise((r) => setTimeout(r, 400)); });
    // Koordinasyon rolleri: ayrı veri alanı (bölgenin kayıtları karışmaz), bölge biçimindeki bölümler yok, 18 bölgenin haritası, bölgeye giriş;
    // bölümler birimlerin Türkiye kayıt tablolarıdır; birim rolleri (Eşleşme, Mihmandarlık, Mali İşler) yalnız kendi tablosunu görür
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
    if (!(kr.rol === 'koordinasyon' && kr.donor === 0 && kr.kod === 'KOOR' && kr.kbm === 18 && kr.harita && !kr.mesai && kr.bolum === 8 && /Erişim|kapalı/i.test(kr.mesaiSayfa) && !kr.mesaiBolum &&
        kr.bolge === 18 && kr.igne === 18 && kr.liste === 18 && kr.giris === '#/gm/bolge/EBKM' && /Ege/.test(kr.baslik) && kr.donorSonra === 2))
      sonuc.hatalar.push(k.ad + ' Koordinasyon Birimi rolü: ' + JSON.stringify(kr));
    if (EKRAN) { await p.evaluate(() => { location.hash = '#/gm/bolgeler'; }); await p.waitForTimeout(450); await p.screenshot({ path: path.join(EKRAN, k.ad + '_koordinasyon-harita.png') }); }
    // Koordinasyon kayıt tabloları (uydurma tablolar yukarıda alındı; tablolar bütün rollerde aynı depodadır): sayfalar öbür sayfalar gibi denetlenir
    for (rota of ['kt/es', 'kt/es/sorgu', 'kt/es/bagisci/2', 'kt/es/donorler', 'kt/es/hastalar', 'kt/es/hasta/uydhasta5', 'kt/es/bekleyen', 'kt/es/devam', 'kt/es/izin', 'kt/es/izin/yeni', 'kt/es/kayitlar', 'kt/es/takip', 'kt/es/kontrol', 'kt/es/kayit/2', 'kt/mih', 'kt/mih/sorgu', 'kt/mih/bagisci/3', 'kt/mih/donorler', 'kt/mih/hastalar', 'kt/mih/hasta/uydhk3', 'kt/mih/surec', 'kt/mih/durdu', 'kt/mih/kontrol', 'kt/mih/kayitlar', 'kt/mih/plan', 'kt/mih/belge', 'kt/mih/takip', 'kt/mih/arsiv', 'kt/mih/dosya', 'kt/mih/kart/3', 'kt/mih/ata/3', 'kt/mih/kayit/3', 'kt/mih/kayit/3/1', 'kt/mali', 'kt/mali/ay', 'kt/mali/butce', 'kt/mali/sap', 'kt/mali/bagisci', 'kt/mali/bagisci/1', 'kt/mali/kontrol', 'kt/mali/kayitlar', 'kt/mali/kayit/yeni',
      'kt/arsiv', 'kt/arsiv/donorler', 'kt/arsiv/hastalar', 'kt/arsiv/donor/2', 'kt/arsiv/hasta/uydhasta5', 'gm/kurulum', 'gm/kaynak', 'gm/kaynak/uyari', 'gm/kaynak/denetim', 'gm/kaynak/pg', 'gm/mutabakat/OABKM', 'gm/mutabakat/ABKM/es/celiski']) await sayfaBak();
    rota = '(koordinasyon tabloları)';
    const kt = await p.evaluate(async () => {
      const bekle = (ms) => new Promise((r) => setTimeout(r, ms)), o = {};
      location.hash = '#/'; await bekle(400); o.dugme = Array.from(document.querySelectorAll('.anabtn')).map((x) => x.getAttribute('data-h')).join(',');
      // Mihmandarlık bölümü çalışma masasıyla açılır (1.0.99); Donör Kayıt listesi /kt/mih/kayitlar’dadır
      location.hash = '#/kt/mih'; await bekle(400); o.masa = [document.querySelectorAll('.kisk .tile').length, document.querySelectorAll('.kisg .gcard').length, document.querySelectorAll('.kesor').length, document.querySelectorAll('.kisbt tbody tr').length, document.querySelectorAll('.kik select[data-ki="y"]').length].join();
      location.hash = '#/kt/mih/kayitlar'; await bekle(400);
      // Mihmandarlık: Donör Kayıt = süreci süren iş emirleri, Arşiv = kapananlar; kayıt donör kartını açar
      const Tm = DTApp.kt('mih'); o.aktif = KT.liste(Tm, { arsiv: false }, DT.today()).length; o.arsivN = KT.liste(Tm, { arsiv: true }, DT.today()).length;
      o.ozet = parseInt((document.querySelector('.summary') || {}).textContent || '', 10); o.oge = document.querySelectorAll('#ktlist .item').length; o.ilk = (document.querySelector('#ktlist .item') || { getAttribute() { return ''; } }).getAttribute('data-h');
      const ara = document.querySelector('[data-ui="ktAra"]'); ara.value = 'uyd-hk-21'; ara.dispatchEvent(new Event('input', { bubbles: true })); await bekle(450);
      o.arama = document.querySelectorAll('#ktlist .item').length; o.aramaB = Math.min(60, KT.liste(Tm, { ara: 'uyd-hk-21', arsiv: false }, DT.today()).length); ara.value = ''; ara.dispatchEvent(new Event('input', { bubbles: true })); await bekle(350);
      location.hash = '#/kt/mih/arsiv'; await bekle(400); o.arsivOzet = parseInt((document.querySelector('.summary') || {}).textContent || '', 10);
      // Takip: haftanın işleri, aylık takvim ve bekleyen işler
      location.hash = '#/kt/mih/takip'; await bekle(400); o.gun = document.querySelectorAll('.ktgr').length;
      document.querySelector('[data-act="ktPlanKip"][data-v="ay"]').click(); await bekle(350); o.ay = document.querySelectorAll('.cal .day').length;
      document.querySelector('.cal .day:not(.out)').click(); await bekle(350); o.haftaya = document.querySelectorAll('.ktgr').length;
      document.querySelector('[data-act="ktPlanKip"][data-v="bek"]').click(); await bekle(350); o.bek = document.querySelectorAll('.ktgr').length;
      document.querySelector('[data-act="ktPlanKip"][data-v="hafta"]').click(); await bekle(250);
      // Planlama: haftalık ürün taşıma planı ve personel ataması; bütün bölgelerin personeli (uydurma dosyanın LİSTE sayfasından 11 kişi)
      location.hash = '#/kt/mih/plan'; await bekle(400); o.planSekme = Array.from(document.querySelectorAll('.ktkip button')).map((x) => x.textContent).join(',');
      o.defter = document.querySelectorAll('.ktdefter .nb').length; o.ozetTablo = document.querySelectorAll('.ktdefter table.t').length;   // haftalık planlayıcı: yedi gün sayfası ve hafta özeti
      document.querySelector('[data-act="ktAtaKip"][data-v="per"]').click(); await bekle(350); o.per = document.querySelectorAll('#ktper .item').length; o.perGrup = document.querySelectorAll('#ktper .ktgr').length;
      document.querySelector('[data-act="ktAtaKip"][data-v="tas"]').click(); await bekle(250);
      location.hash = '#/kt/mih/ata/7'; await bekle(400); o.ataSecenek = document.querySelectorAll('#kta_kurye option').length; o.ataGrup = document.querySelectorAll('#kta_kurye optgroup').length;
      document.getElementById('kta_tast').value = DT.iso(DT.today() + 2); document.getElementById('kta_kurye').value = 'UYDURMA PERSONEL A'; document.getElementById('kta_kurye2').value = '';
      document.querySelector('#ktata button[type=submit]').click(); await bekle(500);
      const onayA = document.getElementById('cfOk'); if (onayA) { onayA.click(); await bekle(500); }
      o.atandi = KT.alan(Tm, 7, 'kurye'); o.atamaGorev = (KT.mihGorevler(Tm, DT.today() + 2, DT.today() + 2)[KT.adAnahtar('uydurma personel a')] || []).length; o.atamaYol = location.hash;
      KT.geriAl(Tm, 7);   // aşağıdaki sayımlar için atama geri alınır
      location.hash = '#/kt/mih/kart/5'; await bekle(400); o.adim = document.querySelectorAll('.ktad').length; o.bolumYol = (document.querySelector('.ktad .btn') || { getAttribute() { return ''; } }).getAttribute('data-h');
      location.hash = '#/kt/mih/kayit/5'; await bekle(400);
      o.alan = document.querySelectorAll('#ktform [name]').length; o.sutun = DTApp.kt('mih').nc;
      const not = Array.from(document.querySelectorAll('#ktform label')).find((x) => x.textContent === 'NOTLAR'), giris = document.getElementById(not.getAttribute('for'));
      giris.value = 'UYDURMA DÜZELTME'; document.querySelector('#ktform button[type=submit]').click(); await bekle(500);
      const onay = document.getElementById('cfOk'); if (onay) { onay.click(); await bekle(500); }
      o.deg = KT.degisimSay(DTApp.kt('mih')); o.yaziyor = KT.alan(DTApp.kt('mih'), 5, 'not');
      location.hash = '#/kt/mih/kayit/yeni'; await bekle(400);
      document.querySelector('#ktform button[type=submit]').click(); await bekle(350);
      o.bosHata = /boş bırakılamaz/.test((document.querySelector('.sheet') || document.body).textContent); const kapat = document.querySelector('[data-act="closeSheet"]'); if (kapat) kapat.click(); await bekle(250);
      location.hash = '#/kt/mih/kayitlar'; await bekle(400); o.bant = !!document.querySelector('.ktbant');
      document.querySelector('[data-act="ktDeg"]').click(); await bekle(350); o.rozet = document.querySelectorAll('#ktlist .item').length === 1 && !!document.querySelector('#ktlist .p-mk');
      return o;
    });
    if (!(kt.dugme === '/kt/es,/kt/mih,/kt/mali,/kt/arsiv,/gm,/gm/bolgeler,/gm/kaynak,/gm/kurulum' && kt.masa === '4,19,1,18,2' && kt.aktif > 0 && kt.aktif + kt.arsivN === 216 && kt.ozet === kt.aktif && kt.oge === Math.min(60, kt.aktif) && /^\/kt\/mih\/kart\/\d+$/.test(kt.ilk) && kt.arama === kt.aramaB && kt.arsivOzet === kt.arsivN &&
        kt.gun === 7 && kt.ay === 42 && kt.haftaya === 7 && kt.bek === 4 && kt.adim === 7 &&
        kt.planSekme === 'Planlayıcı,Taşıma tablosu,Bakanlık,Personel' && kt.defter === 7 && kt.ozetTablo === 2 && kt.per === 11 && kt.perGrup >= 2 && kt.ataSecenek === 12 && kt.ataGrup >= 2 && kt.atandi === 'UYDURMA PERSONEL A' && kt.atamaGorev === 1 && kt.atamaYol === '#/kt/mih/plan' && /^\/kt\/mih\/kayit\/5\/\d+$/.test(kt.bolumYol) && kt.alan === kt.sutun && kt.deg.deg === 1 && kt.deg.yeni === 0 && kt.yaziyor === 'UYDURMA DÜZELTME' && kt.bosHata && kt.bant && kt.rozet))
      sonuc.hatalar.push(k.ad + ' Koordinasyon kayıt tabloları: ' + JSON.stringify(kt));
    // birim istatistikleri (1.0.114): her kartın kendi yıl ve ay seçimi yalnız o kartı, sayfanınki bütün kartları değiştirir; grafik / tablo, bölge, rapor
    rota = '(birim istatistikleri)';
    const ki = await p.evaluate(async () => {
      const bekle = (ms) => new Promise((r) => setTimeout(r, ms)), o = {}, sec = (el, v) => { el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); }, D = DT.today(), dep = (s) => document.querySelector(s);
      const n = {}; for (const [y, g] of [['eslesme', ['', '/sure', '/bolge', '/neden', '/bagisci', '/bekleyen']], ['surec', ['', '/sure', '/bolge', '/saglik', '/hastane', '/merkez', '/tasima', '/plan']], ['mali', ['', '/butce', '/bolge', '/kalem', '/bagisci']]]) for (const z of g) {
        location.hash = '#/gm/' + y + z; await bekle(280); const K = document.querySelectorAll('.kik'); n[y + z] = K.length;
        K.forEach((k) => { if (!k.querySelector('select[data-ki="y"]') || !k.querySelector('select[data-ki="m"]')) o.secimsiz = (o.secimsiz || '') + ' ' + k.id; if (/Hesaplanamadı/.test(k.textContent)) o.hata = (o.hata || '') + ' ' + k.id; });
      }
      o.n = Object.values(n).reduce((a, b) => a + b, 0); o.enAz = Math.min(...Object.values(n));
      location.hash = '#/gm/eslesme'; await bekle(350); const Y = +dep('#kik-es-huni select[data-ki="y"]').value;   // kaydı olan en yeni yıl: yılbaşında bu yılın kaydı yoktur
      const ic = (k) => dep('#kik-es-' + k).innerHTML, a0 = ic('akis'), h0 = ic('huni'), g0 = ic('gecen');
      sec(dep('#kik-es-huni select[data-ki="y"]'), String(Y - 1)); await bekle(150); o.tekKart = ic('huni') !== h0 && ic('akis') === a0 && ic('gecen') === g0; o.esit = !!dep('#kik-es-huni .kiesit');
      dep('#kik-es-akis [data-act="kiGor"][data-v="t"]').click(); await bekle(120); o.tablo = dep('#kik-es-akis table') && dep('#kik-es-akis tbody').rows.length; sec(dep('#kik-es-akis select[data-ki="m"]'), '3'); await bekle(120); o.gun = dep('#kik-es-akis tbody').rows.length;
      const kn = dep('#kik-es-akis tfoot td:nth-child(2)').textContent, G = KT.liste(DTApp.kt('es'), { yil: Y, ay: 3 }, D).length; o.mart = +kn === G;
      sec(dep('[data-ki="sm"]'), '2'); await bekle(350); o.sayfaAy = Array.from(document.querySelectorAll('.kik select[data-ki="m"]')).every((s) => s.value === '2') && Array.from(document.querySelectorAll('.kik select[data-ki="y"]')).every((s) => s.value === String(Y));
      dep('[data-act="kiAdim"][data-v="-1"]').click(); await bekle(300); dep('[data-act="kiAdim"][data-v="-1"]').click(); await bekle(300); o.adim = dep('[data-ki="sy"]').value + '-' + dep('[data-ki="sm"]').value === (Y - 1) + '-12';
      sec(dep('[data-ki="sb"]'), '4'); await bekle(300); o.bolge = /Batı|Doğu|Ege|Anadolu|Marmara|Akdeniz|Karadeniz|Avrupa/.test(dep('.kiad').textContent); sec(dep('[data-ki="sb"]'), ''); await bekle(200);
      location.hash = '#/kt/mali'; await bekle(400); sec(dep('#kisb-mali [data-ki="bm"]'), '5'); await bekle(150); const A = KF.ay(DTApp.kt('mali'), Y, 5).toplam; o.bolgeAy = dep('#kisb-mali tfoot td:nth-child(2)').textContent.replace(/[^0-9]/g, '') === String(Math.round(A));
      sec(dep('#kisb-mali [data-ki="bm"]'), '12'); await bekle(150); dep('#kisb-mali [data-act="kisHatir"]').click(); await bekle(250); o.hatir = /iletmenizi rica/.test((dep('.sheet') || document.body).textContent); window.handleBack(); await bekle(200);
      location.hash = '#/kt/mih'; await bekle(400); dep('[data-act="kisProgram"]').click(); await bekle(250); o.program = /PROGRAM/.test(dep('.kemetin').textContent); window.handleBack(); await bekle(200);
      dep('.kisk .tile[data-v="kutu:gecmis"]').click(); await bekle(300); o.kutu = location.hash;
      location.hash = '#/gm'; await bekle(400); sec(dep('[data-ki="gm"]'), '4'); await bekle(400); o.ozetAy = new RegExp('Nisan ' + DT.year(D)).test(dep('.ghead').textContent); dep('[data-act="gmHz"][data-v="buyil"]').click(); await bekle(300);
      return o;
    });
    if (!(ki.n >= 60 && ki.enAz >= 2 && !ki.secimsiz && !ki.hata && ki.tekKart && ki.esit && ki.tablo === 12 && ki.gun === 31 && ki.mart && ki.sayfaAy && ki.adim && ki.bolge && ki.bolgeAy && ki.hatir && ki.program && ki.kutu === '#/kt/mih/surec' && ki.ozetAy)) sonuc.hatalar.push(k.ad + ' birim istatistikleri: ' + JSON.stringify(ki));
    await p.evaluate(() => { location.hash = '#/gm/mali/butce'; }); await p.waitForTimeout(350); await p.locator('[data-act="kiRapor"][data-v="pdf"]').click(); await p.locator('[data-act="kiRaporYap"][data-g="*"]').click();
    await p.waitForFunction(() => /Mali İşler İstatistikleri hazır/.test((document.querySelector('.sheet') || document.body).textContent), null, { timeout: 20000 }).catch(() => sonuc.hatalar.push(k.ad + ' birim istatistikleri: PDF raporu hazırlanmadı'));
    await p.evaluate(async () => { window.handleBack(); await new Promise((r) => setTimeout(r, 250)); location.hash = '#/kt/mih/kayitlar'; await new Promise((r) => setTimeout(r, 400)); });
    rota = '(koordinasyon tabloları)';
    // Excel’e yaz: dosya iner, değişiklik listesi boşalır; inen dosya yeniden okununca düzeltme içinde
    const [inen] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.locator('.ktbant [data-act="ktYaz"]').click()]);
    const inenYol = path.join(require('os').tmpdir(), 'dt_kt_' + k.ad + '.xlsx'); await inen.saveAs(inenYol); await p.waitForTimeout(600);
    const yz = await p.evaluate(async (b64) => {
      const u = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), wb = await XLSXIO.openWorkbook(u.buffer), T2 = await KT.oku(wb, 'mih', {});
      return { n: T2.n, not: KT.alan(T2, 5, 'not'), deg: KT.degisimSay(DTApp.kt('mih')), bant: !!document.querySelector('.ktbant') };
    }, fs.readFileSync(inenYol).toString('base64'));
    if (!(/_DonorTakip_\d\d\.\d\d\.\d{4}\.xlsx$/.test(inen.suggestedFilename()) && yz.n === 216 && yz.not === 'UYDURMA DÜZELTME' && yz.deg.deg === 0 && !yz.bant)) sonuc.hatalar.push(k.ad + ' Excel’e yazma: ' + inen.suggestedFilename() + ' ' + JSON.stringify(yz));
    try { fs.unlinkSync(inenYol); } catch (e) { /* geç */ }
    // birim rolleri: aynı Koordinasyon verisi, yalnız kendi bölümü
    const BIRIM = { 'koor-es': ['/kt/es', ['/g/eslesme', '/mihmandarlik', '/g/harcama', '/harcama', '/donorler', '/kt/mih', '/kt/mali', '/gm/surec', '/gm', '/g/dashboard', '/es/profil'], '/gm/eslesme', ['/gm/profil', '/gm/profil/egilim']],
      'koor-mih': ['/kt/mih', ['/mihmandarlik', '/g/eslesme', '/es/kayitlar', '/g/harcama', '/kt/es', '/gm/mali', '/gm/profil', '/bolumler', '/mesai'], '/gm/surec'],
      'koor-mali': ['/kt/mali', ['/g/harcama', '/harcama/veri', '/g/eslesme', '/mihmandarlik', '/donorler', '/kt/mih', '/gm/eslesme', '/gm/profil/kirilim', '/dash/raporlar'], '/gm/mali'] };
    for (const br of Object.keys(BIRIM)) {
      rota = '(' + br + ')';
      await rolAc(br);
      const u = await p.evaluate(async (B) => {
        const bekle = (ms) => new Promise((r) => setTimeout(r, ms)), o = { kapali: [], acik: [] };
        const baslik = async (h) => { location.hash = '#' + h; await bekle(300); return document.querySelector('#title').textContent; };
        o.donor = DTApp.state().donors.length; o.dugme = Array.from(document.querySelectorAll('.anabtn')).map((x) => x.getAttribute('data-h')).join(',');
        o.sekme = Array.from(document.querySelectorAll('#tabs button')).map((x) => x.getAttribute('data-h')).join(',');
        for (const y of B[1]) if (!/Erişim/.test(await baslik(y))) o.kapali.push(y);
        for (const y of [B[0], B[2] + '/bolge', B[0] + '/takip', B[0] + '/dosya', B[0] + '/kayit/0', B[2], '/gm/bolgeler', '/gm/bolge/OABKM', '/gm/veri', '/ayarlar'].concat(B[3] || [])) if (/Erişim/.test(await baslik(y))) o.acik.push(y);
        await baslik('/gm/bolge/OABKM'); o.kart = Array.from(document.querySelectorAll('.page.gm .kpi .l')).map((x) => x.textContent).join('|');
        return o;
      }, BIRIM[br]);
      const beklenenDugme = BIRIM[br][0] + ',/kt/arsiv,' + BIRIM[br][2] + ',/gm/bolgeler,/gm/kaynak,/gm/kurulum', digerAlan = br === 'koor-es' ? /Mihmandarlık talebi|Bağışçı gideri/ : br === 'koor-mih' ? /Eşleşme talebi|Bağışçı gideri/ : /Eşleşme talebi|Mihmandarlık talebi/;
      if (!(u.donor === 2 && u.dugme === beklenenDugme && u.sekme === '/,' + BIRIM[br][0] + ',' + BIRIM[br][2] + ',/gm/bolgeler' && !u.kapali.length && !u.acik.length && u.kart && !digerAlan.test(u.kart)))
        sonuc.hatalar.push(k.ad + ' ' + br + ' birim rolü: ' + JSON.stringify(u));
    }
    // bölge rolüne dönüş: bölgenin kayıtları olduğu gibi
    // Dosya birimin kendi sayfasından alınır (buraya gelindiğinde rol Koordinasyon · Mali İşler’dir): tablo ve istatistik birlikte yenilenir,
    // kayıtlar açılır; başka birimin dosyası bu rolde alınmaz
    rota = '(koordinasyon dosyası)';
    await p.addScriptTag({ content: GM_ORNEK });
    const dosyaYaz = async (alan) => {
      const b64 = await p.evaluate((a) => { const o = window.GMOrnek(DT, XLSXIO, DT.today()); let s2 = ''; const u = new Uint8Array(o[a]); for (let i = 0; i < u.length; i += 0x8000) s2 += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s2); }, alan);
      const yol = path.join(require('os').tmpdir(), 'dt_uydurma_' + alan + '_' + k.ad + '.xlsx'); fs.writeFileSync(yol, Buffer.from(b64, 'base64')); return yol;
    };
    const maliDosya = await dosyaYaz('mali'), mihDosya = await dosyaYaz('mih');
    await p.evaluate(() => { location.hash = '#/kt/mali/dosya'; });
    await p.waitForTimeout(500);
    await p.locator('[data-act="gmAl"]').first().click();
    await p.setInputFiles('#fileInput', maliDosya);
    await p.waitForFunction(() => location.hash === '#/kt/mali' && !document.getElementById('busy'), null, { timeout: 15000 }).catch(() => {});
    await p.waitForTimeout(400);
    // dosya alınınca bölümün çalışma masası açılır (1.0.99); kayıt listesi /kt/mali/kayitlar’dadır
    const kd = await p.evaluate(async () => { const o = { yol: location.hash, baslik: document.querySelector('#title').textContent, gs: (document.querySelector('.ghead .gs') || {}).textContent || '', masa: document.querySelectorAll('.kisk .tile').length, durum: DTApp.gmDurum() };
      location.hash = '#/kt/mali/kayitlar'; await new Promise((r) => setTimeout(r, 400)); o.ozet = (document.querySelector('.summary') || {}).textContent || ''; o.oge = document.querySelectorAll('#ktlist .item').length;
      location.hash = '#/kt/mali'; await new Promise((r) => setTimeout(r, 400)); return o; });
    if (!(kd.yol === '#/kt/mali' && /Mali/.test(kd.baslik) && /360 gider satırı/.test(kd.gs) && kd.masa === 4 && /360 kayıt/.test(kd.ozet) && kd.oge === 60 && kd.durum && kd.durum.mali === 360)) sonuc.hatalar.push(k.ad + ' Koordinasyon dosyası birim sayfasından alınamadı: ' + JSON.stringify(kd));
    await p.locator('[data-act="goto"][data-h="/kt/mali/dosya"]').first().click(); await p.waitForTimeout(350);
    await p.locator('[data-act="gmAl"]').first().click();
    await p.setInputFiles('#fileInput', mihDosya);
    await p.waitForTimeout(1500);
    const kd2 = await p.evaluate(() => ({ yol: location.hash, metin: document.getElementById('view').textContent, mih: DTApp.gmDurum().mih }));
    if (!(kd2.yol === '#/gm/veri' && /rolünde alınmaz/.test(kd2.metin))) sonuc.hatalar.push(k.ad + ' başka birimin dosyası reddedilmedi: ' + JSON.stringify({ yol: kd2.yol, mih: kd2.mih }));
    try { fs.unlinkSync(maliDosya); fs.unlinkSync(mihDosya); } catch (e) { /* geç */ }
    // Ayarlar’daki rol kartıyla (kullanıcının yolu): karta dokununca rol seçimi açılır; veri alanı değişir, sayfa yeniden açılır
    rota = '(bölgeye dönüş)';
    await p.evaluate(() => { location.hash = '#/ayarlar'; });
    await p.waitForTimeout(500);
    await p.locator('[data-act="rolSecAc"]').first().click();
    await p.waitForTimeout(300);
    await p.locator('#sheet [data-act="rolSec"][data-v="koordinator"]').first().click();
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
