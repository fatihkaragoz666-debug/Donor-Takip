'use strict';
/*
 * PostgreSQL uçtan uca testi (gerçek tarayıcı, Chromium; gerçek PostgreSQL sunucusu). Yalnız uydurma veri kullanılır (tests/vk-ornek.js).
 * Sayfa veritabanına, bilgisayar programının kullandığı köprüyle (masaustu/pg.js › kopru) ulaşır; işlemler ekrandaki düğmelerle yapılır.
 *
 *  A. Telefon: PostgreSQL sayfası kurulum paketini üretir (.zip); doğrudan bağlantı yoktur. Paket psql ile boş bir veritabanına kurulur.
 *  B. Bilgisayar · Koordinasyon: bağlantı (yanlış şifre, doğru şifre), “Veritabanını kur ve kaynağı yükle”, kurulumun ekrandaki özeti;
 *     cihazın kaynağı veritabanı olur.
 *  C. Masadaki değişiklik “Veritabanına yaz” ile gider: veritabanındaki değer, iz kaydı, künye; kaynak yeniden alınır.
 *  D. İkinci bilgisayar · Koordinasyon Eşleşme (kendi kullanıcısıyla): “Kaynağı veritabanından al”; aynı kaydı iki bilgisayar değiştirince
 *     çakışma gösterilir, hiçbir şey yazılmaz; çakışan geri alınınca kalan yazılır.
 *  E. Yeniden kurulum: var olan kurulum sorulur; eski şema saklanır. Bağlantı kesilince yazma bağlanmayı ister.
 *
 * Çalıştırma: node tests/postgres-arayuz.test.js   (playwright ve PostgreSQL gerekir) · DT_EKRAN=<klasör> verilirse ekran görüntüleri yazılır.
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
const BUGUN = '2026-12-22', EKRAN = process.env.DT_EKRAN || '';
const XLSX_TIP = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

global.window = global;
['defaults', 'logic', 'tckn', 'xlsx-io', 'xlsx-tablo', 'harcama', 'eslesme', 'denetim', 'ice-aktar', 'gm', 'koor-tablo', 'koor-es', 'koor-mih', 'koor-mali', 'bolge-kur', 'veri-kaynagi', 'postgres'].forEach((f) => require(path.join(WWW, 'js', f + '.js')));
const DT = global.DT, X = global.XLSXIO;
const pg = require(path.join(KOK, 'masaustu', 'pg.js')), Sunucu = require('./pg-sunucu.js');
const VKOrnek = require('./vk-ornek.js'), GUN = DT.serial(2026, 12, 22), O = VKOrnek(DT, X, { bugun: GUN }), B = O.b, Md = B.model;
const TR = Buffer.from(O.turkiye());
const SURUM_PC = '1.0.81', SURUM_TEL = '1.0.113';   // köprü taklidinin bildirdiği program ve uygulama sürümleri

function sunucu() {
  return http.createServer((q, r) => {
    let u = decodeURIComponent(q.url.split('?')[0]);
    if (u === '/') u = '/index.html';
    const pc = /[?&]pc=1/.test(q.url) || /[?&]pc=1/.test(q.headers.referer || '');
    const taban = u.startsWith('/_masaustu/') ? ARAYUZ : WWW;
    const f = path.normalize(path.join(taban, u.startsWith('/_masaustu/') ? u.slice(11) : u));
    if (!f.startsWith(taban) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end(); }
    let b = fs.readFileSync(f);
    if (u === '/index.html' && pc) b = Buffer.from(b.toString().replace('</head>', '<link rel="stylesheet" href="_masaustu/masaustu.css">\n</head>').replace('</body>', '<script src="_masaustu/arayuz.js"></script>\n</body>'));
    r.setHeader('content-type', TIP[path.extname(f)] || 'application/octet-stream');
    r.end(b);
  });
}
const KOPRU = (o) => {   // tarayıcıda çalışır: Node’daki değişkenleri görmez, gerekenler o ile gelir
  const masaustu = o.masaustu;
  window.__dosya = [];
  const b = {
    appVersion: () => o.surum, hasOutlook: () => false, sonHata: () => '', copyText: () => {}, shareText: () => {}, shareWhatsApp: () => {}, shareEmail: () => {},
    shareFile: (x, ad) => { window.__dosya.push({ b64: x, ad: ad, paylas: true }); },
    saveFile: (x, ad) => { window.__dosya.push({ b64: x, ad: ad }); setTimeout(() => window.onNativeFileSaved && window.onNativeFileSaved(true), 10); },
    ayarAc: () => {}, toast: () => {}, whatsappUygulamalari: () => '[]', panoOku: () => '', ocrSec: () => true, bildirimIzniIste: () => {},
    hatirlatmaKur: () => {}, hatirlatmaDurum: () => '{}', hatirlatmaDene: () => {}, giBildirimKur: () => {}, giBildirimDurum: () => '{}'
  };
  if (masaustu) {
    b.otoYedekYaz = (ad) => JSON.stringify({ ok: true, yol: ad, klasor: 'C:\\Belgeler', boyut: 1, sayi: 1, sha: 'deneme' }); b.otoYedekKlasorAc = () => true; b.sayfaHatasi = () => true;
    // bilgisayar programındaki köprü: window.DTPg.cagir → ana süreçteki pg.js (burada sınama sürecindeki aynı kod)
    window.DTMasaustu = { bilgisayar: true };
    window.DTPg = { cagir: (islem, veri) => window.__dtPg(islem, veri) };
  }
  window.AndroidBridge = b;
};

let gecen = 0; const hata = [];
function denet(ad, kosul, ayrinti) {
  if (kosul) { gecen++; console.log('  ✓ ' + ad); } else { hata.push(ad); console.log('  ✗ ' + ad + (ayrinti !== undefined ? ' → ' + (typeof ayrinti === 'string' ? ayrinti : JSON.stringify(ayrinti)) : '')); }
}

(async () => {
  const S = await Sunucu.baslat({ tls: false });
  if (!S) {
    if (process.env.DT_PG_YOK === '1') { console.log('PostgreSQL uçtan uca testi: ATLANDI (PostgreSQL kurulu değil, DT_PG_YOK=1)'); process.exit(0); }
    console.log('PostgreSQL bulunamadı: bu test gerçek sunucu ister (yol: PGBIN ya da DT_PGBIN).'); process.exit(1);
  }
  const kok = await pg.baglan({ sunucu: S.sunucu, port: S.port, kullanici: S.kullanici, sifre: S.sifre, veritabani: 'postgres', tls: 'kapali' });
  await kok.sorgu("CREATE DATABASE dt_arayuz TEMPLATE template0 ENCODING 'UTF8'; ");
  await kok.sorgu("CREATE DATABASE dt_paket TEMPLATE template0 ENCODING 'UTF8'");
  const vt = await pg.baglan({ sunucu: S.sunucu, port: S.port, kullanici: S.kullanici, sifre: S.sifre, veritabani: 'dt_arayuz', tls: 'kapali' });
  const satirlar = async (b, sql) => (await b.tek(sql)).satirlar, sayi = async (b, sql) => +(await b.tek(sql)).satirlar[0][0];

  const srv = sunucu(); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const TABAN = 'http://127.0.0.1:' + srv.address().port + '/index.html?today=' + BUGUN;
  const br = await chromium.launch();
  const sayfaHata = [], kopruler = [];
  const baglam = async (masaustu) => {
    const ctx = await br.newContext(masaustu ? { viewport: { width: 1366, height: 820 }, locale: 'tr-TR' } : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'tr-TR' });
    if (masaustu) { const k = pg.kopru({ uygulama: 'Donor Takip ' + SURUM_PC, metin: true }); kopruler.push(k); await ctx.exposeFunction('__dtPg', (islem, veri) => k(islem, veri)); }
    await ctx.addInitScript(KOPRU, { masaustu: !!masaustu, surum: masaustu ? SURUM_PC : SURUM_TEL });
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
  const ekran = async (p, ad, tam) => { if (EKRAN) { fs.mkdirSync(EKRAN, { recursive: true }); await p.screenshot({ path: path.join(EKRAN, ad + '.png'), fullPage: !!tam }); } };
  const rolKur = async (p, r) => { await p.evaluate(async (o) => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('donorTakip.gecmisAktarim', '1'); if (o.rol) localStorage.setItem('donorTakip.rol', o.rol);
    await new Promise((res) => { const q = indexedDB.deleteDatabase('donorTakip'); q.onsuccess = q.onerror = q.onblocked = () => res(); }); }, { rol: r }); await yenidenAc(p, '#/'); };
  const pencere = (p) => p.evaluate(() => { const s = document.querySelector('#sheet'); return s && !s.hidden ? s.innerText : ''; });
  const pencereBekle = (p, re, ms) => p.waitForFunction((k) => { const s = document.querySelector('#sheet'); return s && !s.hidden && new RegExp(k).test(s.innerText); }, re, { timeout: ms || 60000 });
  const toastBekle = (p, re, ms) => p.waitForFunction((k) => new RegExp(k).test((document.querySelector('#toast') || {}).textContent || ''), re, { timeout: ms || 60000 });
  const kaynakYukle = async (p) => {
    await git(p, '#/gm/kaynak');
    const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-act=vkSec]')]); await fc.setFiles({ name: O.ad, mimeType: XLSX_TIP, buffer: TR });
    await pencereBekle(p, 'kontrolün tamamı tutuyor'); await bekle(p, 200); await p.click('#vkOk'); await toastBekle(p, 'Veri kaynağı yüklendi'); await bekle(p, 500);
  };
  const baglan = async (p, kullanici, sifre, vtAd) => {
    await git(p, '#/gm/kaynak/pg');
    await p.fill('#pgSunucu', S.sunucu); await p.fill('#pgPort', String(S.port)); await p.fill('#pgVt', vtAd || 'dt_arayuz'); await p.fill('#pgKullanici', kullanici); await p.fill('#pgSifre', sifre); await p.selectOption('#pgTls', 'kapali');
    await p.click('[data-act=pgBaglan]');
    await p.waitForFunction(() => { const u = DTApp.pg(); return u.bagli || !!u.hata; }, null, { timeout: 30000 }); await bekle(p, 300);
  };
  const durum = (p) => p.evaluate(() => { const v = DTApp.vk(), u = DTApp.pg(); return { pg: v && v.pg ? v.pg : null, dosya: v ? v.dosya : null, uygulama: v ? v.kunye.uygulama : null, tamam: v && v.denetim ? v.denetim.tamam : null, kt: ['es', 'mih', 'mali'].map((a) => (DTApp.kt(a) ? DTApp.kt(a).n : 0)),
    bekleyen: ['es', 'mih', 'mali'].map((a) => (DTApp.kt(a) ? KT.degisimSay(DTApp.kt(a)) : null)), bagli: u.bagli, tls: u.bilgi ? u.bilgi.tls : null, kurulu: u.durum ? u.durum.var : null }; });
  const dosyaSayfasi = async (p, tur) => { await git(p, '#/kt/' + tur); await git(p, '#/kt/' + tur + '/dosya'); };
  const degistir = (p, tur, i, alan, deger) => p.evaluate((o) => { const T = DTApp.kt(o.tur), d = {}; d[KT.C(T, o.alan)] = o.deger; return KT.kaydet(T, o.i, d).degisen; }, { tur, i, alan, deger });

  try {
    /* ============ A. Telefon: kurulum paketi ============ */
    console.log('A. Telefon · kurulum paketi');
    const Tl = await baglam(false), t = Tl.p;
    await rolKur(t, 'koordinasyon'); await kaynakYukle(t);
    const anaKart = await metin(t);
    denet('Veri Kaynağı sayfasında PostgreSQL kartı', /PostgreSQL veritabanı/.test(anaKart) && /doğrudan bağlantı bilgisayar programındadır/.test(anaKart), anaKart.slice(0, 200));
    await t.click('[data-h="/gm/kaynak/pg"]'); await bekle(t, 400);
    const tel = await metin(t);
    denet('telefonda: paket düğmesi var, bağlantı formu yok; neden yazılı', /PostgreSQL paketini oluştur/.test(tel) && !(await t.$('#pgSunucu')) && /internet izni yoktur/.test(tel) && /T\.C\. Kimlik No veritabanına alınmaz/.test(tel), tel.slice(0, 300));
    await ekran(t, 'pg-01-telefon');
    await t.click('[data-act=pgPaket]'); await t.waitForFunction(() => !!DTApp.pg().paket, null, { timeout: 120000 }); await bekle(t, 300);   // (bildirim “Dosya kaydedildi” ile değişebilir: sayfanın durumu beklenir)
    const pk = await t.evaluate(() => { const d = window.__dosya[window.__dosya.length - 1]; return { ad: d.ad, b64: d.b64 }; });
    const zip = X.readZip(Uint8Array.from(Buffer.from(pk.b64, 'base64')).buffer);
    denet('paket dosyası: ad ve içerik (kurulum.sql, OKU.md, şema, 24 veri dosyası, kısıt, işlev, iz, yetki, denetim; yükseltme ve bölge kullanıcıları dosyaları)', pk.ad === 'DonorTakip_PostgreSQL_Turkiye_' + BUGUN + '.zip' && zip.names.length === 34 && zip.names[0] === 'kurulum.sql' && zip.names[1] === 'OKU.md' &&
      zip.names.filter((n) => /^sql\/02_veri_\d\d_/.test(n)).length === 24 && zip.has('sql/07_denetim.sql') && zip.has('yukselt.sql') && zip.has('bolge_kullanicilari.sql'), zip.names.slice(0, 5));
    const dizin = fs.mkdtempSync(path.join(os.tmpdir(), 'dtarayuz-')); fs.mkdirSync(path.join(dizin, 'sql'));
    let hepsi = '';
    for (const n of zip.names) { const y = await zip.text(n); hepsi += y; fs.writeFileSync(path.join(dizin, n), y, 'utf8'); }
    denet('pakette T.C. Kimlik No yok (' + B.tc.length + ' uydurma numara arandı)', B.tc.length > 100 && B.tc.every((x) => hepsi.indexOf(String(x)) < 0));
    const ps = S.psql(['-f', path.join(dizin, 'kurulum.sql')], 'dt_paket');
    const vtP = await pg.baglan({ sunucu: S.sunucu, port: S.port, kullanici: S.kullanici, sifre: S.sifre, veritabani: 'dt_paket', tls: 'kapali' });
    denet('telefonda üretilen paket psql ile kurulur: denetimin tamamı tutuyor', ps.kod === 0 && /Kurulum tamamlandı/.test(ps.cikti) && !/FARK/.test(ps.cikti) && (await sayi(vtP, "SELECT count(*) FROM dt.kurulum_denetim WHERE sonuc = 'TAMAM'")) > 100 &&
      (await sayi(vtP, "SELECT count(*) FROM dt.kurulum_denetim WHERE sonuc <> 'TAMAM'")) === 0, ps.hata.slice(0, 300));
    denet('paketle kurulan veritabanı: kayıt sayıları ve uygulama sürümü', (await satirlar(vtP, 'SELECT (SELECT count(*) FROM dt.eslesme), (SELECT count(*) FROM dt.bagisci), (SELECT count(*) FROM dt.gider), uygulama, kaynak_dosya FROM dt.kurulum'))[0].join('|') === [Md.es.length, Md.don.length, Md.gd.length, SURUM_TEL, O.ad].join('|'));
    const telSon = await metin(t);
    denet('sayfada paketin özeti', /DonorTakip_PostgreSQL_Turkiye_.*kaydedildi: 24 tablo/.test(telSon) && /23 yabancı anahtar/.test(telSon), telSon.slice(0, 400));
    await vtP.kapat(); fs.rmSync(dizin, { recursive: true, force: true }); await Tl.ctx.close();

    /* ============ B. Bilgisayar · Koordinasyon: bağlantı ve kurulum ============ */
    console.log('B. Bilgisayar · bağlantı, kurulum');
    await kok.sorgu("CREATE ROLE dt_kurucu LOGIN PASSWORD 'Kurucu-Şifre-1' CREATEROLE; ALTER DATABASE dt_arayuz OWNER TO dt_kurucu");
    const A = await baglam(true), a = A.p;
    await rolKur(a, 'koordinasyon');
    await git(a, '#/gm/kaynak');
    denet('kaynak yokken bilgisayarda “PostgreSQL veritabanından al” yolu', /PostgreSQL veritabanından al/.test(await metin(a)));
    await kaynakYukle(a);
    await baglan(a, 'dt_kurucu', 'yanlış');
    let d = await durum(a), sf = await metin(a);
    denet('yanlış şifre: bağlanmaz, neden yazılır', !d.bagli && /Bağlanılamadı/.test(sf) && /Kullanıcı adı ya da şifre yanlış/.test(sf), sf.slice(0, 300));
    await baglan(a, 'dt_kurucu', 'Kurucu-Şifre-1');
    d = await durum(a); sf = await metin(a);
    denet('doğru şifre: bağlanır; sunucu, sürüm ve şifreleme durumu yazılı; şifresiz bağlantı uyarılır', d.bagli && d.kurulu === false && /PostgreSQL\s+\d+\.\d+ · UTF8/.test(sf) && /ŞİFRESİZ/.test(sf) && /Bağlantı şifresiz/.test(sf) && /Bu veritabanında Donör Takip kurulumu yok/.test(sf), sf.slice(0, 500));
    denet('şifre saklanmaz: ayarlarda ve cihazdaki veride yok', await a.evaluate(() => { const y = JSON.stringify(DTApp.state().settings) + Object.keys(localStorage).map((k) => localStorage.getItem(k)).join('|'); return y.indexOf('Kurucu-Şifre-1') < 0 && /"kullanici":"dt_kurucu"/.test(y); }));
    await ekran(a, 'pg-02-baglandi', true);
    await a.click('[data-act=pgKur]'); await pencereBekle(a, 'Veritabanı kuruldu', 120000);
    const kur = await pencere(a);
    denet('kurulum penceresi: tablo, satır, denetim, roller, kaynağın veritabanı olduğu', /24 tablo, [\d.]+ satır yüklendi/.test(kur) && /\d+ kontrol tutuyor/.test(kur) && /Roller ve satır güvenliği kuruldu/.test(kur) && /kaynağı artık veritabanıdır/.test(kur), kur.slice(0, 400));
    await bekle(a, 500); await ekran(a, 'pg-03-kuruldu');
    await a.click('#sheet .btn[data-act=closeSheet]'); await bekle(a, 300);
    const vtDurum = (await satirlar(vt, "SELECT (SELECT count(*) FROM dt.eslesme), (SELECT count(*) FROM dt.surec_olaylari), (SELECT count(*) FROM dt.kurulum_denetim WHERE sonuc <> 'TAMAM'), kuran, uygulama, kaynak_dosya, yetki FROM dt.kurulum"))[0];
    denet('veritabanı: kayıtlar yüklü, denetim tam, kuran kullanıcı ve sürüm kayıtlı', vtDurum.slice(0, 6).join('|') === [Md.es.length, O.bilgi().say.olay, 0, 'dt_kurucu', SURUM_PC, O.ad].join('|') && /^TAMAM/.test(vtDurum[6]), vtDurum);
    denet('veritabanında T.C. Kimlik No sütunu yok', (await sayi(vt, "SELECT count(*) FROM information_schema.columns WHERE table_schema = 'dt' AND column_name LIKE '%kimlik%'")) === 0);
    d = await durum(a);
    denet('cihazın kaynağı veritabanı oldu: aynı kayıt sayıları, aynı denetim, yazılmamış değişiklik yok', d.pg && d.pg.veritabani === 'dt_arayuz' && d.pg.kullanici === 'dt_kurucu' && /^PostgreSQL · dt_arayuz · /.test(d.dosya) &&
      d.kt.join() === [Md.es.length, Md.mih.length, Md.gd.length].join() && d.tamam > 100 && d.bekleyen.every((x) => x.deg === 0 && x.yeni === 0), d);
    const sayfa = await metin(a);
    denet('PostgreSQL sayfası: kurulum özeti, denetim grupları, tablo listesi', /Bu cihazın kaynağı veritabanı/.test(sayfa) && /Kuruldu/.test(sayfa) && /24 tablo · [\d.]+ satır/.test(sayfa) && /Kurulum anındaki denetim/.test(sayfa) && /İçerik \(uygulamadaki tabloyla\)/.test(sayfa) &&
      /dt\.surec_olaylari/.test(sayfa) && /Kaynağı veritabanından al/.test(sayfa), sayfa.slice(0, 600));
    await ekran(a, 'pg-04-kurulum-sayfasi', true);
    await a.click('[data-act=pgDenetle]'); await toastBekle(a, 'kontrol tutuyor'); await bekle(a, 300);
    denet('“Denetimi şimdi çalıştır”: veritabanındaki canlı denetim ekranda', /Denetim · \d\d\.\d\d\.\d{4}/.test(await metin(a)) && /^\d+ kontrol tutuyor$/.test(await sonToast(a)), await sonToast(a));
    await git(a, '#/gm/kaynak');
    denet('Veri Kaynağı sayfası kaynağın veritabanı olduğunu söyler', /Bu cihazın kaynağı veritabanı: dt_arayuz/.test(await metin(a)));

    /* ============ C. Veritabanına yazma ============ */
    console.log('C. Masadaki değişiklik veritabanına yazılır');
    const i1 = Md.es.filter((e) => e.nd === 'Alındı' && e.dtl == null && !e.devir)[0].i, no1 = Md.es[i1].no, i2 = i1 + 1, no2 = Md.es[i2].no;
    await degistir(a, 'es', i1, 'not', 'UYDURMA A notu');
    await dosyaSayfasi(a, 'es');
    let ds = await metin(a);
    denet('Dosya sayfası: kaynak veritabanı; yazılmamış değişiklik ve “Veritabanına yaz”', /PostgreSQL veritabanı \(ana kaynak\)/.test(ds) && /Veritabanına yazılmamış\s+1 kayıt değişti/.test(ds) && /Veritabanına yaz/.test(ds) && !/Excel’e yaz ve kaydet/.test(ds), ds.slice(0, 400));
    await ekran(a, 'pg-05-dosya', true);
    await a.click('[data-act=ktYaz]'); await toastBekle(a, 'Veritabanına yazıldı'); await bekle(a, 900);
    const yz = (await satirlar(vt, "SELECT e.notlar, (SELECT count(*) FROM dt.iz WHERE tablo = 'eslesme'), (SELECT kullanici || '|' || islem || '|' || anahtar || '|' || (yeni ->> 'notlar') FROM dt.iz WHERE tablo = 'eslesme' ORDER BY iz_no DESC LIMIT 1), dt.kunye('UYGULAMADA GÜNCELLENDİ') FROM dt.eslesme e WHERE e.eslesme_no = " + no1))[0];
    denet('veritabanında: değer, iz kaydı (kullanıcı, işlem, kayıt, yeni değer), künye', yz.join('~') === ['UYDURMA A notu', '1', 'dt_kurucu|DEĞİŞTİR|' + no1 + '|UYDURMA A notu', BUGUN].join('~'), yz);
    d = await durum(a);
    denet('yazımdan sonra kaynak veritabanından yeniden alındı: değişiklik yok, künye güncel, denetim tam', d.bekleyen[0].deg === 0 && d.uygulama === BUGUN && d.tamam > 80 && (await a.evaluate((i) => KT.alan(DTApp.kt('es'), i, 'not'), i1)) === 'UYDURMA A notu', d);
    ds = await metin(a);
    denet('Dosya sayfası: yazılacak değişiklik kalmadı', /Veritabanına yazılmamış\s+yok/.test(ds) && /Yazılacak değişiklik yok/.test(ds), ds.slice(0, 300));

    /* ============ D. İkinci bilgisayar: Koordinasyon Eşleşme, çakışma ============ */
    console.log('D. İkinci bilgisayar · veritabanından alma, çakışma');
    await vt.sorgu("CREATE ROLE ayse LOGIN PASSWORD 'Ayşe-Şifre-2' IN ROLE dt_eslesme");
    const Bx = await baglam(true), b = Bx.p;
    await rolKur(b, 'koor-es');
    await baglan(b, 'ayse', 'Ayşe-Şifre-2');
    let sb = await metin(b);
    denet('birim rolü: bağlanır, kurulumu görür; paket ve kurma düğmesi yok', (await durum(b)).bagli && /Kaynağı veritabanından al/.test(sb) && /Paket Koordinasyon rolünde oluşturulur/.test(sb) && !(await b.$('[data-act=pgKur]')) && !(await b.$('[data-act=pgPaket]')), sb.slice(0, 300));
    await b.click('[data-act=pgAl]'); await pencereBekle(b, 'kontrolün tamamı tutuyor');
    const onay = await pencere(b);
    denet('veritabanından alma: aynı onay penceresi, veritabanından okunduğu yazılı', /Veri kaynağı · Türkiye/.test(onay) && /veritabanından okunan kayıtlardan yeniden hesaplandı/.test(onay) && /“Veritabanına yaz” ile gönderilir/.test(onay), onay.slice(0, 300));
    await b.click('#vkOk'); await toastBekle(b, 'Veritabanından alındı'); await bekle(b, 500);
    d = await durum(b);
    denet('birim rolü yalnız kendi tablosunu alır; A’nın yazdığı değer gelir', d.kt.join() === [Md.es.length, 0, 0].join() && d.pg && d.pg.kullanici === 'ayse' && (await b.evaluate((i) => KT.alan(DTApp.kt('es'), i, 'not'), i1)) === 'UYDURMA A notu', d);
    // A ve B aynı kaydı değiştirir; önce A yazar
    await degistir(a, 'es', i1, 'not', 'A’nın ikinci notu'); await dosyaSayfasi(a, 'es'); await a.click('[data-act=ktYaz]'); await toastBekle(a, 'Veritabanına yazıldı'); await bekle(a, 900);
    await degistir(b, 'es', i1, 'not', 'B’nin notu'); await degistir(b, 'es', i2, 'not', 'B’nin öbür kayda notu');
    await dosyaSayfasi(b, 'es'); await b.click('[data-act=ktYaz]'); await pencereBekle(b, 'Veritabanındaki kayıtlar değişmiş');
    const ck = await pencere(b);
    denet('çakışma penceresi: kayıt, alan, sizdeki / veritabanındaki / yazılacak değer; hiçbir şey yazılmadı', /1 çakışma: hiçbir şey yazılmadı/.test(ck) && ck.indexOf(String(no1)) >= 0 && /NOTLAR/.test(ck) && /UYDURMA A notu/.test(ck) && /A’nın ikinci notu/.test(ck) && /B’nin notu/.test(ck), ck.slice(0, 500));
    denet('veritabanı değişmedi (B’nin öbür kaydı da yazılmadı)', (await satirlar(vt, 'SELECT notlar FROM dt.eslesme WHERE eslesme_no IN (' + no1 + ', ' + no2 + ') ORDER BY eslesme_no'))[0][0] === 'A’nın ikinci notu' && (await sayi(vt, "SELECT count(*) FROM dt.iz WHERE kullanici = 'ayse'")) === 0);
    await bekle(b, 500); await ekran(b, 'pg-06-cakisma');
    await b.click('#pgCakGeri'); await toastBekle(b, 'Veritabanına yazıldı'); await bekle(b, 900);
    const son = await satirlar(vt, "SELECT eslesme_no, notlar, (SELECT string_agg(kullanici || ':' || anahtar, ',' ORDER BY iz_no) FROM dt.iz WHERE tablo = 'eslesme') FROM dt.eslesme WHERE eslesme_no IN (" + no1 + ', ' + no2 + ') ORDER BY 1');
    denet('“Çakışanları geri al, kalanı yaz”: çakışmayan kayıt B’nin kullanıcısıyla yazılır, çakışan A’nın değerinde kalır', son.map((z) => z[1]).join('|') === (no1 < no2 ? ['A’nın ikinci notu', 'B’nin öbür kayda notu'] : ['B’nin öbür kayda notu', 'A’nın ikinci notu']).join('|') &&
      son[0][2] === ['dt_kurucu:' + no1, 'dt_kurucu:' + no1, 'ayse:' + no2].join(','), son);
    denet('B yeniden aldı: A’nın değeri ekranda, yazılmamış değişiklik yok', (await b.evaluate((i) => KT.alan(DTApp.kt('es'), i, 'not'), i1)) === 'A’nın ikinci notu' && (await durum(b)).bekleyen[0].deg === 0);
    // birim rolü başka tabloya yazamaz: veritabanı reddeder
    const red = await vt.sorgu('SELECT has_table_privilege(\'ayse\', \'dt.gider\', \'UPDATE\'), has_table_privilege(\'ayse\', \'dt.eslesme\', \'UPDATE\'), has_table_privilege(\'ayse\', \'dt.eslesme\', \'DELETE\')');
    denet('veritabanı yetkisi: eşleşme birimi gidere yazamaz, kayıt silemez', red.sonuclar[0].satirlar[0].join() === 'f,t,f');

    /* ============ E. Yeniden kurulum, bağlantının kesilmesi ============ */
    console.log('E. Yeniden kurulum · bağlantı kesilince');
    // program yeniden açılıp hiçbir kart açılmadan veritabanından alınırsa da dosyadan okunmuş T.C. no’lar cihazda kalır
    await yenidenAc(a, '#/ayarlar'); await baglan(a, 'dt_kurucu', 'Kurucu-Şifre-1');
    await git(a, '#/gm/kaynak/pg'); await a.click('[data-act=pgAl]'); await pencereBekle(a, 'kontrolün tamamı tutuyor'); await a.click('#vkOk'); await toastBekle(a, 'Veritabanından alındı'); await bekle(a, 500);
    const tcS = await a.evaluate(async () => { const db = await new Promise((r) => { const x = indexedDB.open('donorTakip', 1); x.onsuccess = () => r(x.result); }), T = await new Promise((r) => { const x = db.transaction('dosya').objectStore('dosya').get('vk:bagisci'); x.onsuccess = () => r(x.result); }); db.close(); return T.tc ? T.tc.filter(Boolean).length : 0; });
    denet('veritabanından yeniden alınca dosyadan okunmuş T.C. Kimlik No’lar kaybolmaz', tcS === B.tc.length, [tcS, B.tc.length]);
    await a.click('[data-act=pgKur]'); await pencereBekle(a, 'Bu veritabanında kurulum var');
    const vr = await pencere(a);
    denet('var olan kurulum sorulur: kim, ne zaman, kaç değişiklik; eski şemanın saklanacağı yazılı', /dt_kurucu kurdu/.test(vr) && /kurulumdan beri \d+ değişiklik/.test(vr) && /eski şema “dt_eski_…” adıyla veritabanında saklanır/.test(vr), vr.slice(0, 400));
    await a.click('#pgYenile'); await pencereBekle(a, 'Veritabanı kuruldu', 120000);
    const yk = await pencere(a);
    const eski = await satirlar(vt, "SELECT nspname FROM pg_namespace WHERE nspname LIKE 'dt\\_eski\\_%'");
    denet('yeniden kuruldu: eski şema saklandı, iz kaydı taşındı, B’nin yazdığı değer yeni kurulumda', /Önceki kurulum “dt_eski_\d+_\d+” adıyla saklandı/.test(yk) && eski.length === 1 && (await sayi(vt, 'SELECT count(*) FROM dt.iz')) >= 3 &&
      (await satirlar(vt, 'SELECT notlar FROM dt.eslesme WHERE eslesme_no = ' + no2))[0][0] === 'B’nin öbür kayda notu' && (await sayi(vt, "SELECT count(*) FROM dt.kurulum_denetim WHERE sonuc = 'FARK'")) === 0, yk.slice(0, 300));
    await a.click('#sheet .btn[data-act=closeSheet]'); await bekle(a, 300);
    await a.click('[data-act=pgKes]'); await bekle(a, 500);
    denet('bağlantı kesildi: form yeniden gelir, şifre alanı boş', !(await durum(a)).bagli && !!(await a.$('#pgSifre')) && (await a.$eval('#pgSifre', (e) => e.value + '|' + e.placeholder)) === '|');
    await degistir(a, 'es', i2, 'not', 'bağlantısız değişiklik'); await dosyaSayfasi(a, 'es'); await a.click('[data-act=ktYaz]'); await pencereBekle(a, 'Veritabanına bağlı değil');
    denet('bağlı değilken yazma: bağlanmayı ister, değişiklik cihazda bekler', /Değişiklikleri yazmak için önce bağlanın/.test(await pencere(a)) && (await durum(a)).bekleyen[0].deg === 1 && (await satirlar(vt, 'SELECT notlar FROM dt.eslesme WHERE eslesme_no = ' + no2))[0][0] === 'B’nin öbür kayda notu');
    await a.click('#sheet .btn[data-act=closeSheet]'); await bekle(a, 200);
    // bilgisayar menüsü ve araması
    const menu = await a.evaluate(() => Array.from(document.querySelectorAll('a,button')).some((e) => /PostgreSQL/.test(e.textContent || '') && (e.getAttribute('data-h') || e.getAttribute('href') || '').indexOf('/gm/kaynak/pg') >= 0) || /gm\/kaynak\/pg/.test(document.documentElement.innerHTML));
    denet('bilgisayar arayüzünde PostgreSQL sayfasına yol var', menu);
    denet('sayfa hatası yok', sayfaHata.length === 0, sayfaHata.slice(0, 5));
    await A.ctx.close(); await Bx.ctx.close();
  } catch (e) {
    hata.push('beklenmeyen hata'); console.log('  ✗ beklenmeyen hata → ' + ((e && e.stack) || e)); if (sayfaHata.length) console.log('    sayfa hataları: ' + JSON.stringify(sayfaHata.slice(0, 5)));
    // açık sayfalarda o an görünen pencere, bekleme yazısı ve bildirim (hatanın nedeni çoğu kez oradadır)
    for (const c of br.contexts()) for (const q of c.pages()) { try { console.log('    ekranda: ' + JSON.stringify(await q.evaluate(() => ({ adres: location.hash, pencere: (document.querySelector('#sheet') && !document.querySelector('#sheet').hidden ? document.querySelector('#sheet').innerText : '').slice(0, 500), bekleme: (document.querySelector('#busy') || {}).innerText || '', bildirim: (document.querySelector('#toast') || {}).textContent || '' })))); } catch (x) { /* sayfa kapalı */ } }
  }
  for (const k of kopruler) { try { await k.kapat(); } catch (e) { /* kapalı */ } }
  try { await vt.kapat(); await kok.kapat(); } catch (e) { /* kapalı */ }
  await br.close(); srv.close(); S.durdur();
  console.log('PostgreSQL uçtan uca testi: ' + gecen + ' geçti' + (hata.length ? ', ' + hata.length + ' başarısız: ' + hata.join(' | ') : ''));
  process.exit(hata.length ? 1 : 0);
})();
