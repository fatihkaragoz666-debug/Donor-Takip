'use strict';
/*
 * Donör Takip · bilgisayar (Windows) sürümü
 *
 * Telefon uygulamasının sayfaları (app/src/main/assets/www) aynen açılır. Android'in sağladığı işler
 * (dosya kaydetme, WhatsApp / e-posta ile gönderme, pano, ekran görüntüsü okuma, hatırlatma) burada
 * bilgisayara uyarlanır; sayfalar bunları telefondaki gibi window.AndroidBridge üzerinden çağırır.
 *
 * Kurulum yönetici izni istemez: program kullanıcının kendi klasörüne (%LOCALAPPDATA%\Programs) kurulur,
 * veriler %APPDATA%\DonorTakip içinde, gönderilen / kaydedilen dosyalar Belgeler\Donör Takip içinde durur.
 * Program internete çıkmaz; yalnızca WhatsApp / e-posta bağlantılarını Windows'a verir.
 */
const { app, BrowserWindow, protocol, ipcMain, dialog, shell, clipboard, Notification, Menu, Tray, nativeImage, screen, session, net } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFile, execFileSync, spawn } = require('child_process');

const KOK = __dirname;
const WWW = path.join(KOK, 'www');
const ARAYUZ = path.join(KOK, 'arayuz');
const HOST = 'donortakip';
const ADRES = 'app://' + HOST + '/';
const IKON = path.join(KOK, 'gorsel', process.platform === 'win32' ? 'icon.ico' : 'icon.png');
const BILDIRIM_IKON = path.join(KOK, 'gorsel', 'icon.png');
/** Her zaman en son sürümün bulunduğu sayfa; program güncellemeyi buradan (latest.yml) denetler */
const SURUMLER = 'https://github.com/fatihkaragoz666-debug/Donor-Takip/releases/tag/masaustu-guncel';
const GUNCELLEME_ADRESI = 'https://github.com/fatihkaragoz666-debug/Donor-Takip/releases/download/masaustu-guncel';

const argv = process.argv.slice(1);
const ti = argv.indexOf('--oztest');
const TEST = ti >= 0 ? path.resolve(argv[ti + 1] && !argv[ti + 1].startsWith('--') ? argv[ti + 1] : 'oztest') : null;
const ARKA = argv.indexOf('--arka-plan') >= 0;
const ESKI_PROTOKOL = argv.indexOf('--protokol=eski') >= 0;

// Veriler: %APPDATA%\DonorTakip (öz testte geçici klasör; gerçek verilere dokunmaz)
app.setPath('userData', TEST ? fs.mkdtempSync(path.join(os.tmpdir(), 'dt-oztest-')) : path.join(app.getPath('appData'), 'DonorTakip'));
app.commandLine.appendSwitch('lang', 'tr');
/*
 * Görünmez pencere önlemi: bazı bilgisayarlarda (ekran kartı sürücüsü, güncellemeden hemen sonra) pencere açılır, görev çubuğunda
 * seçili görünür ama hiç çizilmez; ekranda masaüstü kalır. Bu görülünce (cizimDenetle) ya da saatin yanındaki menüden istenince
 * program ekran kartını kullanmadan, yazılımla çizerek açılır (ayar.yazilimCizim, kalıcı). Ayar dosyası burada, hazır olmadan okunur.
 */
const YAZILIM_CIZIM = (() => {
  if (TEST) return false;
  try { return !!JSON.parse(fs.readFileSync(path.join(app.getPath('userData'), 'masaustu.json'), 'utf8')).yazilimCizim; } catch (e) { return false; }
})();
if (YAZILIM_CIZIM) app.disableHardwareAcceleration();
if (process.platform === 'win32') app.setAppUserModelId('com.oabkm.donortakip.masaustu');

/*
 * Tarayıcı kimliğinde (User-Agent) Türkçe harf olmamalı: Electron program adını ("DonörTakip") kimliğe yazar ve
 * sayfa dosyası isteklerinin başlığı geçersiz sayılıp sayfa boş açılır. Kimlik yalnızca İngilizce harflerle verilir.
 */
function asciiKimlik(ua) { return String(ua || '').replace(/Don\S*?Takip/g, 'DonorTakip').replace(/[^\x20-\x7e]/g, ''); }
function kimlikDuzelt() {
  try {
    if (app.userAgentFallback) app.userAgentFallback = asciiKimlik(app.userAgentFallback);
    if (app.isReady() && session.defaultSession.getUserAgent()) session.defaultSession.setUserAgent(asciiKimlik(session.defaultSession.getUserAgent()));
  } catch (e) { hataKaydi(e); }
}
kimlikDuzelt();

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }
]);

process.on('uncaughtException', (e) => hataKaydi(e));
process.on('unhandledRejection', (e) => hataKaydi(e));
// hata.log 1 MB’ı geçince hata.1.log olur (1.0.71): dosya sınırsız büyümez, son iki dosya kalır
function logYaz(satir) {
  try {
    const f = path.join(app.getPath('userData'), 'hata.log');
    try { if (fs.statSync(f).size > 1024 * 1024) fs.renameSync(f, path.join(app.getPath('userData'), 'hata.1.log')); } catch (x) { /* dosya yok */ }
    fs.appendFileSync(f, new Date().toISOString() + ' ' + satir + '\n');
  } catch (x) { /* yazılamazsa geç */ }
}
function hataKaydi(e) { logYaz((e && e.stack) || String(e)); }

/* ---------------- ayarlar (pencere, yakınlık, hatırlatmalar) ---------------- */
let ayar = {};
const ayarDosyasi = () => path.join(app.getPath('userData'), 'masaustu.json');
function ayarOku() { try { ayar = JSON.parse(fs.readFileSync(ayarDosyasi(), 'utf8')) || {}; } catch (e) { ayar = {}; } }
function ayarYaz() {
  try { const f = ayarDosyasi(); fs.writeFileSync(f + '.tmp', JSON.stringify(ayar)); fs.renameSync(f + '.tmp', f); } catch (e) { hataKaydi(e); }
}

/** Belgeler\Donör Takip (alt klasörüyle) */
function klasor(alt) {
  const k = path.join(app.getPath('documents'), 'Donör Takip', alt || '');
  fs.mkdirSync(k, { recursive: true });
  return k;
}
const guvenliAd = (ad) => String(ad || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim() || 'dosya';
const hataYazi = (e) => (((e && e.name) || 'Hata') + ': ' + ((e && e.message) || String(e))).slice(0, 300);
const mbYazi = (n) => (n / 1048576).toFixed(1).replace('.', ',') + ' MB';
const iki = (n) => (n < 10 ? '0' : '') + n;

/* ---------------- pencere ---------------- */
let win = null, tray = null, cikiliyor = false, sayfaHazir = false, gizliBasla = false, bekleyenBuyut = false;
/** öz testte: sayfa iletileri, adres istekleri, yükleme hataları */
const testKaydi = { konsol: [], istek: [], yukleme: [], ana: [], ag: [] };
if (TEST) {
  // Electron'un kendi hataları da (ör. adres işleyicisi) kayda geçsin
  ['error', 'warn'].forEach((k) => {
    const asil = console[k].bind(console);
    console[k] = (...a) => { testKaydi.ana.push(k + ': ' + a.map((x) => (x && x.stack) || String(x)).join(' ').slice(0, 600)); asil(...a); };
  });
}
const bekleyenJs = [];

function calistir(js) {
  if (win && sayfaHazir && !win.isDestroyed()) win.webContents.executeJavaScript(js, true).catch(() => { /* sayfa yenileniyor */ });
  else bekleyenJs.push(js);
}
function sayfaToast(msg, ms) {
  calistir('(function(m,ms){var t=document.getElementById("toast");if(!t)return;t.textContent=m;t.classList.add("on");' +
    'clearTimeout(window.__dtT);window.__dtT=setTimeout(function(){t.classList.remove("on")},ms)})(' + JSON.stringify(String(msg)) + ',' + (ms || 3500) + ')');
}
function goster() {
  if (!win || win.isDestroyed()) { pencere(true); return; }
  if (win.isMinimized()) win.restore();
  if (!win.isVisible() && bekleyenBuyut) { bekleyenBuyut = false; win.maximize(); }
  ekranaAl();
  win.show();
  win.focus();
  if (typeof win.moveTop === 'function') win.moveTop();
}

/*
 * Pencere ekranda mı: başlık çubuğu ve en az 160×100'lük bir parçası bir ekranın çalışma alanında olmalı. Değilse (ekran çıkarılmış,
 * çözünürlük ya da ölçek değişmiş) birincil ekranın ortasına alınır; büyütülmüşse orada yeniden büyütülür.
 */
function ekrandaMi(b, alanlar) {
  return alanlar.some((a) => {
    const en = Math.min(b.x + b.width, a.x + a.width) - Math.max(b.x, a.x), boy = Math.min(b.y + b.height, a.y + a.height) - Math.max(b.y, a.y);
    return en >= 160 && boy >= 100 && b.y >= a.y - 40 && b.y < a.y + a.height - 40;
  });
}
function ortayaAl(buyut) {
  const wa = screen.getPrimaryDisplay().workArea, b = win.getNormalBounds ? win.getNormalBounds() : win.getBounds();
  const w = Math.max(420, Math.min(b.width || 1200, wa.width)), h = Math.max(560, Math.min(b.height || 880, wa.height));
  if (win.isMaximized()) win.unmaximize();
  if (win.isFullScreen()) win.setFullScreen(false);
  win.setBounds({ x: wa.x + Math.max(0, Math.round((wa.width - w) / 2)), y: wa.y + Math.max(0, Math.round((wa.height - h) / 2)), width: Math.min(w, wa.width), height: Math.min(h, wa.height) });
  if (buyut) win.maximize();
}
function ekranaAl() {
  if (!win || win.isDestroyed() || win.isMinimized()) return false;
  try {
    const b = win.getBounds();
    if (ekrandaMi(b, screen.getAllDisplays().map((d) => d.workArea))) return false;
    const max = win.isMaximized();
    ortayaAl(max);
    hataKaydi(new Error('Pencere ekran dışındaydı, ortaya alındı: ' + JSON.stringify(b)));
    return true;
  } catch (e) { hataKaydi(e); return false; }
}
/** Saatin yanındaki menüden: pencereyi her durumda ekranın ortasına getirir */
function pencereyiGetir() {
  if (!win || win.isDestroyed()) { pencere(true); return; }
  if (win.isMinimized()) win.restore();
  bekleyenBuyut = false;
  ortayaAl(false);
  win.show();
  win.focus();
}

/*
 * Çizim denetimi: pencere ilk kez göründükten, sayfa yüklendikten ve pencere öne geldikten sonra sayfanın çizilmiş bir karesi
 * alınır (capturePage). Kare yoksa ya da 5 sn'de gelmezse üç kez daha bakılır; hiç yoksa pencere görünmezdir: hata kaydına
 * yazılır, ayar.yazilimCizim açılır ve program yazılımla çizerek yeniden başlar. Bir oturumda bir kez; yazılımla çizerken yapılmaz.
 */
let cizimBakildi = false;
function kareVarMi() {
  return new Promise((bitti) => {
    const zaman = setTimeout(() => bitti(false), 5000);
    try {
      win.webContents.capturePage().then((img) => {
        clearTimeout(zaman);
        const s = img && !img.isEmpty() ? img.getSize() : null;
        bitti(!!(s && s.width > 0 && s.height > 0));
      }, (e) => { clearTimeout(zaman); hataKaydi(e); bitti(true); });
    } catch (e) { clearTimeout(zaman); hataKaydi(e); bitti(true); }
  });
}
function cizimDenetle() {
  if (TEST || YAZILIM_CIZIM || cizimBakildi || !win || win.isDestroyed()) return;
  cizimBakildi = true;
  let bekle = 0, bos = 0;
  const bak = () => {
    if (!win || win.isDestroyed() || cikiliyor) return;
    // görünür, simge durumunda değil, sayfası yüklü ve önde olana kadar beklenir (en çok 2 dakika)
    if (!win.isVisible() || win.isMinimized() || !sayfaHazir || !win.isFocused()) { if (++bekle < 40) setTimeout(bak, 3000); return; }
    kareVarMi().then((var_) => {
      if (var_ || !win || win.isDestroyed() || cikiliyor) return;
      if (++bos < 4) { setTimeout(bak, 3000); return; }
      hataKaydi(new Error('Pencere çizilmedi (görünmez pencere); ekran kartı kullanılmadan yeniden başlatılıyor'));
      yazilimlaYenidenBasla(true);
    });
  };
  setTimeout(bak, 4000);
}
/** ekran kartını kapatıp (ya da yeniden açıp) programı yeniden başlatır */
function yazilimlaYenidenBasla(ac) {
  ayar.yazilimCizim = !!ac;
  if (!ac) delete ayar.yazilimCizim;
  try { if (win && !win.isDestroyed()) ayar.pencere = Object.assign(win.getNormalBounds(), { max: win.isMaximized() }); } catch (e) { /* geç */ }
  ayarYaz();
  cikiliyor = true;
  app.relaunch({ args: process.argv.slice(1).filter((a) => a !== '--arka-plan' && a !== '--updated' && !/^--force-run/.test(a)) });
  app.exit(0);
}

function pencereKonumu() {
  const wa = screen.getPrimaryDisplay().workAreaSize;
  const p = ayar.pencere || {};
  const o = { width: Math.min(p.width || 1200, wa.width), height: Math.min(p.height || 880, wa.height) };
  if (p.x != null && p.y != null) {
    const gorunur = screen.getAllDisplays().some((d) => {
      const b = d.workArea;
      return p.x + 80 > b.x && p.x < b.x + b.width - 80 && p.y >= b.y - 10 && p.y < b.y + b.height - 80;
    });
    if (gorunur) { o.x = p.x; o.y = p.y; }
  }
  return o;
}

function pencere(hemenGoster) {
  sayfaHazir = false;
  win = new BrowserWindow(Object.assign(pencereKonumu(), {
    minWidth: 420, minHeight: 560, show: false, backgroundColor: '#FCFDFE', title: 'Donör Takip', icon: IKON,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(KOK, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false,
      spellcheck: false, backgroundThrottling: false
    }
  }));
  // Büyütme gösterirken yapılır: Windows'ta gizli pencerede maximize() pencereyi hemen (boş) gösterir; saatin yanında başlarken de açardı
  const buyuk = !!(ayar.pencere && ayar.pencere.max && !TEST), gizli = (ARKA || gizliBasla) && !hemenGoster && !TEST;
  const ilkGoster = () => {
    if (!win || win.isDestroyed() || win.isVisible()) return;
    if (gizli) { bekleyenBuyut = buyuk; return; }
    if (buyuk) win.maximize();
    ekranaAl();
    win.show();
  };
  // sayfa 12 sn içinde çizilmezse pencere yine de gösterilir (çizim denetimi gerekirse ekran kartı olmadan yeniden başlatır)
  const gosterZamani = setTimeout(() => { if (win && !win.isDestroyed() && !win.isVisible() && !gizli) { hataKaydi(new Error('Sayfa 12 sn içinde çizilmedi; pencere yine de gösteriliyor')); ilkGoster(); } }, 12000);
  win.once('ready-to-show', () => { clearTimeout(gosterZamani); ilkGoster(); });

  const wc = win.webContents;
  if (wc.getUserAgent()) wc.setUserAgent(asciiKimlik(wc.getUserAgent()));
  if (TEST) {
    wc.on('console-message', (e, level, message, line, kaynak) => testKaydi.konsol.push(level + ' ' + String(message).slice(0, 400) + ' @' + String(kaynak || '').split('/').pop() + ':' + line));
    wc.on('did-fail-load', (e, kod, ac, url) => testKaydi.yukleme.push('yüklenemedi ' + kod + ' ' + ac + ' ' + url));
    wc.on('preload-error', (e, yol, err) => testKaydi.yukleme.push('preload hatası ' + hataYazi(err)));
  }
  wc.setWindowOpenHandler(({ url }) => { if (!url.startsWith(ADRES)) disariAc(url); return { action: 'deny' }; });
  wc.on('will-navigate', (e, url) => { if (!url.startsWith(ADRES)) { e.preventDefault(); disariAc(url); } });
  wc.on('dom-ready', () => {
    if (ayar.zoom) wc.setZoomFactor(ayar.zoom);
  });
  // yalnızca başka bir sayfa yüklenirken beklet (# ile sayfa içi geçişlerde değil)
  wc.on('did-start-navigation', (e, url, yerinde, anaCerceve) => {
    const ayniSayfa = e && typeof e.isSameDocument === 'boolean' ? e.isSameDocument : !!yerinde;
    const ana = e && typeof e.isMainFrame === 'boolean' ? e.isMainFrame : anaCerceve !== false;
    if (ana && !ayniSayfa) sayfaHazir = false;
  });
  wc.on('did-finish-load', () => {
    sayfaHazir = true;
    calistir('window.setInsets && window.setInsets(0, 0)');
    const liste = bekleyenJs.splice(0);
    liste.forEach(calistir);
  });
  wc.on('render-process-gone', (e, d) => { hataKaydi(new Error('Sayfa kapandı: ' + d.reason)); if (d.reason !== 'clean-exit' && !TEST) setTimeout(() => { if (win && !win.isDestroyed()) wc.reload(); }, 800); });
  // Klavye: Alt+Sol geri, Ctrl + / - / 0 yakınlaştırma (Esc: preload.js)
  wc.on('before-input-event', (e, inp) => {
    if (inp.type !== 'keyDown') return;
    if (inp.alt && inp.key === 'ArrowLeft') { e.preventDefault(); geri(); return; }
    if (inp.key === 'BrowserBack') { e.preventDefault(); geri(); return; }
    if (inp.control && !inp.alt) {
      if (inp.key === '+' || inp.key === '=' || inp.code === 'NumpadAdd') { e.preventDefault(); yakinlik(0.1); }
      else if (inp.key === '-' || inp.code === 'NumpadSubtract') { e.preventDefault(); yakinlik(-0.1); }
      else if (inp.key === '0' || inp.code === 'Numpad0') { e.preventDefault(); yakinlik(0); }
    }
  });
  wc.on('zoom-changed', (e, yon) => yakinlik(yon === 'in' ? 0.1 : -0.1));
  win.on('app-command', (e, cmd) => { if (cmd === 'browser-backward') geri(); });
  win.on('focus', () => { win.flashFrame(false); calistir('window.onNativeResume && window.onNativeResume()'); otoDenetle(false); });
  win.on('show', () => { otoDenetle(false); cizimDenetle(); });
  win.on('close', (e) => {
    try { ayar.pencere = Object.assign(win.getNormalBounds(), { max: win.isMaximized() }); ayarYaz(); } catch (x) { /* geç */ }
    if (!cikiliyor && !TEST && hazirSurum && guncelleyici && !tasinabilir()) {
      // indirilmiş güncelleme pencere kapanınca kurulur; hatırlatmalar için arka planda çalışıyorsa sessizce yeniden açılır
      e.preventDefault();
      const arka = arkaPlanGerekli();
      if (arka) { ayar.gizliAc = true; ayarYaz(); }
      win.hide();
      cikiliyor = true;
      try { guncelleyici.quitAndInstall(true, arka); } catch (x) { hataKaydi(x); cikiliyor = false; if (!arka) app.quit(); }
      return;
    }
    if (!cikiliyor && !TEST && arkaPlanGerekli()) { e.preventDefault(); win.hide(); arkaPlanBilgisi(); }
  });
  win.on('closed', () => { win = null; sayfaHazir = false; });
  win.loadURL(ADRES + 'index.html');
}

function geri() {
  calistir('(window.handleBack && window.handleBack()) || ((location.hash && location.hash !== "#/") ? (history.back(), true) : false)');
}
function yakinlik(d) {
  if (!win) return;
  const wc = win.webContents;
  let z = d === 0 ? 1 : Math.round((wc.getZoomFactor() + d) * 10) / 10;
  z = Math.max(0.6, Math.min(2, z));
  wc.setZoomFactor(z);
  ayar.zoom = z;
  ayarYaz();
}
function disariAc(url) {
  if (/^(https?|mailto|tel|whatsapp):/i.test(String(url))) shell.openExternal(url).catch(() => sayfaToast('Bağlantıyı açacak program bulunamadı'));
}

/* ---------------- sayfaların adresi: app://donortakip/… ---------------- */
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.gif': 'image/gif', '.webp': 'image/webp',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.txt': 'text/plain; charset=utf-8', '.xlsx': 'application/octet-stream'
};
/** Bırakılan / açılan dosya: sayfa /paylasilan/ adresinden okur (telefondaki "Paylaş" gibi) */
let paylasilan = null;
async function cevapHazirla(adres) {
  const u = new URL(adres);
  if (u.host !== HOST) return { durum: 404 };
  let p = decodeURIComponent(u.pathname);
  if (p.startsWith('/paylasilan/')) {
    if (!paylasilan) return { durum: 404 };
    return { durum: 200, mime: paylasilan.mime, veri: await fs.promises.readFile(paylasilan.yol) };
  }
  // bilgisayar arayüzü (sol menü, geniş ekran düzeni): masaustu/arayuz klasöründen
  if (p.startsWith('/_masaustu/')) {
    const a = path.normalize(path.join(ARAYUZ, p.slice('/_masaustu/'.length)));
    if (!a.startsWith(ARAYUZ + path.sep)) return { durum: 403 };
    return { durum: 200, mime: MIME[path.extname(a).toLowerCase()] || 'application/octet-stream', veri: await fs.promises.readFile(a) };
  }
  if (p === '/' || p === '') p = '/index.html';
  const f = path.normalize(path.join(WWW, p));
  if (f !== WWW && !f.startsWith(WWW + path.sep)) return { durum: 403 };
  let veri = await fs.promises.readFile(f);
  if (p === '/index.html') {
    // telefon sayfasına yalnız bilgisayarda: arayüz CSS'i (app.css'ten sonra) ve betiği (app.js'ten sonra)
    veri = Buffer.from(String(veri)
      .replace('</head>', '<link rel="stylesheet" href="_masaustu/masaustu.css">\n</head>')
      .replace('</body>', '<script src="_masaustu/arayuz.js"></script>\n</body>'));
  }
  return { durum: 200, mime: MIME[path.extname(f).toLowerCase()] || 'application/octet-stream', veri: veri };
}
function protokol() {
  const kaydet = (adres, durum, not) => { if (TEST) testKaydi.istek.push(adres + ' → ' + durum + (not ? ' ' + not : '')); };
  if (ESKI_PROTOKOL && protocol.registerBufferProtocol) {
    protocol.registerBufferProtocol('app', (req, cb) => {
      cevapHazirla(req.url).then((c) => {
        kaydet(req.url, c.durum, 'eski');
        if (c.durum !== 200) { cb({ statusCode: c.durum, mimeType: 'text/plain', data: Buffer.alloc(0) }); return; }
        const m = /^([^;]+)(?:;\s*charset=([^;]+))?/.exec(c.mime);
        cb({ statusCode: 200, mimeType: m[1], charset: m[2], data: c.veri });
      }, (e) => { kaydet(req.url, 404, hataYazi(e)); cb({ statusCode: 404, mimeType: 'text/plain', data: Buffer.alloc(0) }); });
    });
    return;
  }
  protocol.handle('app', async (req) => {
    try {
      const c = await cevapHazirla(req.url);
      kaydet(req.url, c.durum);
      if (c.durum !== 200) return new Response('', { status: c.durum });
      return new Response(new Uint8Array(c.veri), { status: 200, headers: { 'content-type': c.mime, 'cache-control': 'no-cache' } });
    } catch (e) {
      kaydet(req.url, 404, hataYazi(e));
      if (e && e.code !== 'ENOENT') hataKaydi(e);
      return new Response('', { status: 404 });
    }
  });
}

/* ---------------- WhatsApp, e-posta, pano ---------------- */
function waMasaustuVar() { try { return !!app.getApplicationNameForProtocol('whatsapp://'); } catch (e) { return false; } }
function waUygulamalari() {
  const a = [];
  if (waMasaustuVar()) a.push({ paket: 'masaustu', ad: 'WhatsApp (bilgisayardaki program)', surum: '', etkin: true });
  a.push({ paket: 'web', ad: 'WhatsApp Web (tarayıcıda)', surum: '', etkin: true });
  return a;
}
/** 0532… / 532… / +90 532… → 90532… (WhatsApp'ın beklediği biçim); geçersizse boş */
function waNumara(tel) {
  let d = String(tel || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = '9' + d;
  if (d.length === 10 && d.startsWith('5')) d = '90' + d;
  return d.length >= 11 ? d : '';
}
/** WhatsApp'ı (bilgisayardaki program, yoksa WhatsApp Web) açar; numara verilmişse o sohbet */
async function waAc(tel, metin, webTercih) {
  const no = waNumara(tel), q = [];
  if (no) q.push('phone=' + no);
  if (metin) q.push('text=' + encodeURIComponent(metin));
  const web = webTercih || !waMasaustuVar();
  const url = web ? 'https://web.whatsapp.com/' + (q.length ? 'send?' + q.join('&') : '') : 'whatsapp://' + (q.length ? 'send?' + q.join('&') : '');
  try { await shell.openExternal(url); return web ? 'WhatsApp Web' : 'WhatsApp'; } catch (e) { return ''; }
}
/** Dosyayı Windows panosuna koyar: WhatsApp'ta ya da e-postada Ctrl+V ile yapıştırılır */
function panoyaDosya(yol) {
  return new Promise((res) => {
    if (process.platform !== 'win32') { res(false); return; }
    const ps = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    execFile(ps, ['-NoProfile', '-NonInteractive', '-Command', 'Set-Clipboard -LiteralPath $env:DT_DOSYA'],
      { env: Object.assign({}, process.env, { DT_DOSYA: yol }), windowsHide: true, timeout: 20000 }, (err) => res(!err));
  });
}
let outlookOnbellek;
function outlookYolu() {
  if (outlookOnbellek !== undefined) return outlookOnbellek;
  let yol = '';
  if (process.platform === 'win32') {
    for (const kok of ['HKLM', 'HKCU']) {
      try {
        const out = execFileSync('reg', ['query', kok + '\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\OUTLOOK.EXE', '/ve'], { encoding: 'utf8', windowsHide: true, timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'] });
        const m = /REG_(?:EXPAND_)?SZ\s+"?([^"\r\n]+?\.exe)"?\s*$/im.exec(out);
        if (m && fs.existsSync(m[1].trim())) { yol = m[1].trim(); break; }
      } catch (e) { /* kayıt yok ya da okunamadı */ }
    }
    if (!yol) {
      const pf = [process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean);
      const alt = ['Microsoft Office\\root\\Office16', 'Microsoft Office\\Office16', 'Microsoft Office\\root\\Office15', 'Microsoft Office\\Office15'];
      for (const a of pf) for (const b of alt) { const f = path.join(a, b, 'OUTLOOK.EXE'); if (!yol && fs.existsSync(f)) yol = f; }
    }
  }
  outlookOnbellek = yol;
  return yol;
}
function postaAc(konu, metin) {
  let govde = String(metin || '');
  if (govde.length > 1500) {
    clipboard.writeText(govde);
    govde = '(Metin panoda: buraya Ctrl+V ile yapıştırın.)';
    setTimeout(() => sayfaToast('Metin uzun: tamamı panoya kopyalandı, e-postaya Ctrl+V ile yapıştırın', 6000), 800);
  }
  return shell.openExternal('mailto:?subject=' + encodeURIComponent(String(konu || '')) + '&body=' + encodeURIComponent(govde)).then(() => true, () => false);
}
/** Dosyayı e-postaya ekler: Outlook varsa ekli yeni ileti açılır; yoksa klasörde gösterilir */
function postaDosya(yol, konu, metin) {
  const ol = outlookYolu();
  if (ol) {
    try {
      const c = spawn(ol, ['/a', yol], { detached: true, stdio: 'ignore' });
      c.on('error', (e) => { hataKaydi(e); shell.showItemInFolder(yol); postaAc(konu, metin); });
      c.unref();
      if (String(metin || '').trim()) {
        clipboard.writeText(String(metin));
        setTimeout(() => sayfaToast('Outlook’ta ekli e-posta açılıyor. İleti metni panoda: Ctrl+V ile yapıştırın.', 6000), 900);
      }
      return 'Outlook’ta ekli yeni e-posta açıldı';
    } catch (e) { hataKaydi(e); }
  }
  shell.showItemInFolder(yol);
  postaAc(konu, (metin ? metin + '\n\n' : '') + '(Ek: ' + path.basename(yol) + ' · Belgeler › Donör Takip)');
  return 'E-posta açıldı; dosya klasörde gösterildi, e-postaya sürükleyin';
}
async function kaydetPenceresi(ad, mime) {
  const uz = path.extname(ad).slice(1).toLowerCase();
  const tur = { xlsx: 'Excel dosyası', xlsm: 'Excel dosyası', pdf: 'PDF dosyası', json: 'Yedek dosyası', txt: 'Metin dosyası', csv: 'CSV dosyası' }[uz];
  const r = await dialog.showSaveDialog(win || undefined, {
    title: 'Kaydet', buttonLabel: 'Kaydet', defaultPath: path.join(klasor(), guvenliAd(ad)),
    filters: uz ? [{ name: tur || uz.toUpperCase() + ' dosyası', extensions: [uz] }, { name: 'Tüm dosyalar', extensions: ['*'] }] : []
  });
  return r.canceled ? null : r.filePath;
}
function paylasSonuc(target, ok, mesaj) {
  calistir('window.onNativeShare && window.onNativeShare(' + JSON.stringify({ target: target, ok: !!ok, mesaj: String(mesaj) }) + ')');
}
/**
 * Hazırlanan dosyayı hedefe verir (telefondaki gibi sonucu window.onNativeShare ile bildirir).
 * target: whatsapp | whatsapp:<tercih> (masaustu | web | secici | numarasiz; "|" ile birleşebilir) | email | save | open | share
 */
async function paylas(kaynak, target, o) {
  o = o || {};
  let boyut = '';
  try { boyut = ' · ' + mbYazi(fs.statSync(kaynak).size); } catch (e) { paylasSonuc(target, false, 'Dosya bulunamadı'); return; }
  const ad = path.basename(kaynak);
  try {
    if (target === 'save') {
      paylasSonuc(target, true, 'Kaydetme penceresi açıldı' + boyut);
      const yol = await kaydetPenceresi(ad, o.mime);
      let ok = false;
      if (yol) { fs.copyFileSync(kaynak, yol); ok = true; }
      calistir('window.onNativeFileSaved && window.onNativeFileSaved(' + ok + ')');
      return;
    }
    if (target === 'open') {
      const f = path.join(klasor('Raporlar'), ad);
      if (path.resolve(f) !== path.resolve(kaynak)) fs.copyFileSync(kaynak, f);
      const hata = await shell.openPath(f);
      if (hata) shell.showItemInFolder(f);
      paylasSonuc(target, !hata, (hata ? 'Dosyayı açacak program bulunamadı; klasörde gösterildi' : 'Dosya açıldı') + boyut);
      return;
    }
    const f = path.join(klasor('Gönderilenler'), ad);
    if (path.resolve(f) !== path.resolve(kaynak)) fs.copyFileSync(kaynak, f);
    if (target === 'email') { paylasSonuc(target, true, postaDosya(f, o.subject, o.text) + boyut); return; }
    const panoda = await panoyaDosya(f);
    const parca = target.indexOf(':') > 0 ? target.slice(target.indexOf(':') + 1).split('|') : [];
    if ((target === 'whatsapp' || target.startsWith('whatsapp:')) && parca.indexOf('secici') < 0) {
      const acilan = await waAc(parca.indexOf('numarasiz') >= 0 ? '' : o.phone, '', parca.indexOf('web') >= 0);
      if (!panoda) shell.showItemInFolder(f);
      const yer = panoda ? 'dosya panoda (Ctrl+V)' : 'dosya klasörde';
      if (!acilan) { paylasSonuc(target, false, 'WhatsApp açılamadı · ' + yer); return; }
      paylasSonuc(target, true, acilan + ' açıldı · ' + yer + boyut);
      setTimeout(() => sayfaToast(panoda
        ? 'Dosya panoya kopyalandı. WhatsApp’ta sohbeti açıp Ctrl+V ile yapıştırın ve gönderin.'
        : 'Dosyanın bulunduğu klasör açıldı. Dosyayı WhatsApp’taki sohbete sürükleyip gönderin.', 8000), 1400);
      return;
    }
    // paylaş menüsü yerine: dosya panoda ve klasörde
    shell.showItemInFolder(f);
    paylasSonuc(target, true, (panoda ? 'Dosya panoda (Ctrl+V) ve klasörde' : 'Dosya klasörde gösterildi') + boyut);
    setTimeout(() => sayfaToast(panoda ? 'Dosya panoya kopyalandı: istediğiniz yere Ctrl+V ile yapıştırın ya da klasörden sürükleyin.' : 'Dosya klasörde gösterildi: istediğiniz yere sürükleyin.', 7000), 900);
  } catch (e) {
    hataKaydi(e);
    paylasSonuc(target, false, hataYazi(e));
  }
}

/* ---------------- hatırlatma ve gün içi bildirimleri ---------------- */
const acikBildirimler = new Set();
function bildir(baslik, metin, eylem, tikla) {
  if (TEST) return;
  try {
    if (Notification.isSupported()) {
      const n = new Notification({ title: baslik, body: metin, icon: BILDIRIM_IKON });
      acikBildirimler.add(n);
      n.on('click', () => {
        acikBildirimler.delete(n);
        if (tikla) { tikla(); return; }
        goster();
        if (eylem) calistir('window.onNativeAction && window.onNativeAction(' + JSON.stringify(eylem) + ')');
      });
      n.on('close', () => acikBildirimler.delete(n));
      n.show();
    }
  } catch (e) { hataKaydi(e); }
  if (win && !win.isDestroyed()) win.flashFrame(true);
}
const gunAnahtari = (d) => d.getFullYear() + '-' + iki(d.getMonth() + 1) + '-' + iki(d.getDate());
function isGunu(d, h) {
  if (h.hergun) return true;
  const g = d.getDay();
  if (g === 0 || g === 6) return false;
  return String(h.tatil || '').split(',').map((s) => s.trim()).indexOf(gunAnahtari(d)) < 0;
}
function bugunSaati(h, d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate(), h.saat | 0, h.dakika | 0, 0, 0).getTime(); }
/** Hatırlatmanın sıradaki zamanı (bugün henüz gösterilmediyse bugün) */
function hatSonraki(h) {
  if (!h || !h.on) return 0;
  const now = Date.now(), d = new Date();
  if (isGunu(d, h) && h.sonGun !== gunAnahtari(d) && bugunSaati(h, d) > now) return bugunSaati(h, d);
  for (let i = 1; i <= 40; i++) {
    const c = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i);
    if (isGunu(c, h)) return bugunSaati(h, c);
  }
  return 0;
}
function tabloBildirimi() {
  const h = ayar.hat = ayar.hat || {};
  h.son = Date.now();
  h.sonSonuc = 'Bildirim gösterildi';
  ayarYaz();
  bildir('Güncel donör tablosu', 'WhatsApp’ta göndermek için tıklayın', 'tabloGonder');
}
/** 20 saniyede bir: saati gelen hatırlatma ve gün içi bildirimleri (bilgisayar uykudan uyanınca da yakalanır) */
function kontrol() {
  const now = Date.now(), h = ayar.hat;
  if (h) {
    if (h.deneme && now >= h.deneme) { h.deneme = 0; tabloBildirimi(); }
    if (h.on) {
      const d = new Date(), at = bugunSaati(h, d), k = gunAnahtari(d);
      if (now >= at && h.sonGun !== k && isGunu(d, h)) {
        h.sonGun = k;
        // bilgisayar o saatte kapalıydıysa: 4 saate kadar gecikmeli gösterilir
        if (now - at < 4 * 3600e3) tabloBildirimi(); else ayarYaz();
      }
    }
  }
  const g = ayar.gi;
  if (g && g.on && g.liste && g.liste.length) {
    const kalan = [];
    g.liste.forEach((o) => {
      if (o.at <= now + 30000) { if (o.at >= now - 3 * 3600e3) bildir(o.baslik || 'Gün içi takip', o.metin || '', 'gunici'); }
      else kalan.push(o);
    });
    if (kalan.length !== g.liste.length) { g.liste = kalan; g.son = now; ayarYaz(); }
  }
}
function arkaPlanGerekli() {
  return !!((ayar.hat && ayar.hat.on) || (ayar.gi && ayar.gi.on && ayar.gi.liste && ayar.gi.liste.length));
}
/** Hatırlatma açıksa Windows açılınca program arka planda başlar (yönetici izni gerekmez) */
function girisAyari() {
  if (TEST || process.platform !== 'win32' || !app.isPackaged) return;
  const ac = !!((ayar.hat && ayar.hat.on) || (ayar.gi && ayar.gi.on));
  const exe = process.env.PORTABLE_EXECUTABLE_FILE || process.execPath;
  try { app.setLoginItemSettings({ openAtLogin: ac, path: exe, args: ['--arka-plan'] }); } catch (e) { hataKaydi(e); }
}
function arkaPlanBilgisi() {
  if (ayar.arkaBilgi) return;
  ayar.arkaBilgi = true;
  ayarYaz();
  bildir('Donör Takip arka planda çalışıyor', 'Hatırlatmalar için açık kalır. Tamamen kapatmak için saatin yanındaki simgeye sağ tıklayıp Çıkış’ı seçin.');
}
/* ---------------- otomatik güncelleme ----------------
 * Telefon uygulaması güncellenince GitHub bilgisayar sürümünü de derleyip "masaustu-guncel" sayfasına koyar.
 * Kurulu program açılışta ve 4 saatte bir bakar; yeni sürümü arka planda indirir, sorup yeniden başlar
 * (ya da program kapanınca kendiliğinden kurulur). Kurulum kullanıcı klasörüne olduğu için yönetici izni gerekmez.
 * Taşınabilir sürüm kendini güncelleyemez: yeni sürüm çıkınca bildirir, indirme sayfasını açar.
 */
let guncelleyici = null, hazirSurum = null, elleIstendi = false, soruAcik = false, sonDenetim = 0;
const tasinabilir = () => !!process.env.PORTABLE_EXECUTABLE_FILE;
function surumBuyuk(a, b) {
  const x = String(a || '').split('.').map((n) => parseInt(n, 10) || 0), y = String(b || '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(x.length, y.length, 3); i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); }
  return false;
}
function bilgiKutusu(mesaj, ayrinti, tur) {
  return dialog.showMessageBox(win && win.isVisible() ? win : undefined, { type: tur || 'info', title: 'Donör Takip', message: mesaj, detail: ayrinti || '', noLink: true });
}
function guncellemeyiKur() {
  if (!guncelleyici) return;
  cikiliyor = true;
  try { guncelleyici.quitAndInstall(true, true); } catch (e) { hataKaydi(e); cikiliyor = false; }
}
function guncellemeHazir(surum) {
  hazirSurum = surum;
  if (win && !win.isDestroyed() && win.isVisible()) {
    if (soruAcik) return;
    soruAcik = true;
    dialog.showMessageBox(win, {
      type: 'info', title: 'Güncelleme hazır', noLink: true, defaultId: 0, cancelId: 1,
      message: 'Donör Takip ' + surum + ' indirildi.',
      detail: 'Telefon uygulamasındaki son güncellemeler bilgisayar sürümüne de geldi. Şimdi yeniden başlatırsanız birkaç saniye içinde yeni sürümle açılır; verileriniz korunur.\n\n"Sonra" derseniz pencereyi kapattığınızda kendiliğinden kurulur.',
      buttons: ['Şimdi yeniden başlat', 'Sonra']
    }).then((r) => { soruAcik = false; if (r.response === 0) guncellemeyiKur(); }, () => { soruAcik = false; });
  } else {
    bildir('Donör Takip güncellemesi hazır', surum + ' sürümü indirildi. Kurmak için tıklayın (birkaç saniye sürer).', null, guncellemeyiKur);
  }
}
async function tasinabilirDenetle(elle) {
  try {
    const r = await net.fetch(GUNCELLEME_ADRESI + '/latest.yml', { cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const m = /^version:\s*['"]?([0-9.]+)/m.exec(await r.text());
    const yeni = m ? m[1] : '';
    if (yeni && surumBuyuk(yeni, app.getVersion())) {
      if (elle || ayar.bildirilenSurum !== yeni) {
        ayar.bildirilenSurum = yeni;
        ayarYaz();
        if (elle) {
          const c = await dialog.showMessageBox(win || undefined, { type: 'info', title: 'Donör Takip', noLink: true, message: 'Yeni sürüm var: ' + yeni,
            detail: 'Taşınabilir sürüm kendini güncelleyemez. İndirme sayfasından yenisini alın; kurulumlu sürüm ise kendini otomatik günceller.', buttons: ['İndirme sayfasını aç', 'Kapat'], defaultId: 0, cancelId: 1 });
          if (c.response === 0) shell.openExternal(SURUMLER);
        } else bildir('Donör Takip ' + yeni + ' çıktı', 'Taşınabilir sürümü yenilemek için tıklayın; indirme sayfası açılır.', null, () => shell.openExternal(SURUMLER));
      }
    } else if (elle) bilgiKutusu('En son sürümü kullanıyorsunuz.', 'Donör Takip ' + app.getVersion());
  } catch (e) {
    hataKaydi(e);
    if (elle) bilgiKutusu('Güncelleme denetlenemedi.', 'İnternet bağlantısı yok ya da kurum ağı GitHub’a erişimi engelliyor olabilir.\n(' + hataYazi(e) + ')', 'warning');
  }
}
/** Açılışta, pencere açılınca ya da öne gelince (son denetimden 10 dakika geçtiyse) ve 2 saatte bir bakılır */
function otoDenetle(zorla) {
  if (!guncelleyici || hazirSurum || tasinabilir()) return;
  if (!zorla && Date.now() - sonDenetim < 10 * 60e3) return;
  sonDenetim = Date.now();
  guncelleyici.checkForUpdates().catch((e) => hataKaydi(e));
}
function guncellemeBaslat() {
  if (TEST || !app.isPackaged || process.platform !== 'win32') return;
  if (tasinabilir()) {
    setTimeout(() => tasinabilirDenetle(false), 30000);
    setInterval(() => tasinabilirDenetle(false), 6 * 3600e3);
    return;
  }
  try { guncelleyici = require('electron-updater').autoUpdater; } catch (e) { hataKaydi(e); return; }
  const au = guncelleyici;
  au.autoDownload = true;
  au.autoInstallOnAppQuit = true;
  au.logger = { info() {}, debug() {}, warn(m) { hataKaydi(new Error('güncelleme: ' + m)); }, error(m) { hataKaydi(new Error('güncelleme: ' + ((m && m.stack) || m))); } };
  au.on('update-available', (i) => {
    elleIstendi = false;
    if (win && !win.isDestroyed() && win.isVisible()) sayfaToast('Yeni sürüm (' + i.version + ') indiriliyor; hazır olunca sorulacak', 6000);
  });
  au.on('update-not-available', () => { if (elleIstendi) { elleIstendi = false; bilgiKutusu('En son sürümü kullanıyorsunuz.', 'Donör Takip ' + app.getVersion()); } });
  au.on('update-downloaded', (i) => guncellemeHazir(i.version));
  au.on('error', (e) => {
    hataKaydi(e);
    if (elleIstendi) { elleIstendi = false; bilgiKutusu('Güncelleme denetlenemedi.', 'İnternet bağlantısı yok ya da kurum ağı GitHub’a erişimi engelliyor olabilir.', 'warning'); }
  });
  setTimeout(() => otoDenetle(true), 5000);
  setInterval(() => otoDenetle(true), 2 * 3600e3);
}
function elleDenetle() {
  if (!app.isPackaged) { bilgiKutusu('Bu kopya geliştirme kopyası; güncelleme denetlenmez.'); return; }
  if (tasinabilir() || !guncelleyici) { tasinabilirDenetle(true); return; }
  if (hazirSurum) { guncellemeHazir(hazirSurum); return; }
  elleIstendi = true;
  sonDenetim = Date.now();
  guncelleyici.checkForUpdates().catch((e) => { hataKaydi(e); });
}
/** Güncellemeden sonraki ilk açılışta kısa bilgi */
function surumNotu() {
  const once = ayar.sonSurum;
  if (once !== app.getVersion()) {
    ayar.sonSurum = app.getVersion();
    ayarYaz();
    if (once && surumBuyuk(app.getVersion(), once) && !TEST) {
      if (gizliBasla) bildir('Donör Takip güncellendi', app.getVersion() + ' sürümü kuruldu. Açmak için tıklayın.', null, goster);
      else setTimeout(() => sayfaToast('Donör Takip ' + app.getVersion() + ' sürümüne güncellendi', 6000), 1500);
    }
  }
}

function tepsi() {
  if (tray || TEST) return;
  try {
    tray = new Tray(nativeImage.createFromPath(IKON));
    tray.setToolTip('Donör Takip');
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Donör Takip’i aç', click: goster },
      { label: 'Pencereyi ekranın ortasına getir', click: pencereyiGetir },
      { label: 'Güncellemeleri denetle', click: elleDenetle },
      { type: 'separator' },
      YAZILIM_CIZIM ? { label: 'Ekran kartını yeniden kullan (yeniden başlar)', click: () => yazilimlaYenidenBasla(false) } :
        { label: 'Pencere boş ya da görünmüyorsa: ekran kartı olmadan yeniden başlat', click: () => yazilimlaYenidenBasla(true) },
      { type: 'separator' },
      { label: 'Çıkış', click: () => { cikiliyor = true; app.quit(); } }
    ]));
    tray.on('click', goster);
  } catch (e) { hataKaydi(e); }
}

/* ---------------- ekran görüntüsünden yazı okuma ---------------- */
let ocrMesgul = false;
function dosyaKaynak(yol) {
  let zaman = 0;
  try { zaman = fs.statSync(yol).mtimeMs; } catch (e) { /* bilinmiyor */ }
  return { yol: yol, ad: path.basename(yol), zaman: zaman };
}
async function ocrSec() {
  let kaynak = null;
  const img = clipboard.readImage();
  if (!img.isEmpty()) {
    const r = await dialog.showMessageBox(win || undefined, {
      type: 'question', title: 'Ekran görüntüsü', noLink: true, defaultId: 0, cancelId: 2,
      message: 'Panoda bir ekran görüntüsü var.',
      detail: 'Win+Shift+S ile aldığınız görüntüyü okuyabilir ya da bilgisayardan görsel dosyası seçebilirsiniz.',
      buttons: ['Panodaki görüntüyü oku', 'Dosyadan seç', 'Vazgeç']
    });
    if (r.response === 2) return;
    if (r.response === 0) kaynak = [{ png: img.toPNG(), ad: 'Pano görüntüsü', zaman: Date.now() }];
  }
  if (!kaynak) {
    const r = await dialog.showOpenDialog(win || undefined, {
      title: 'Ekran görüntülerini seçin (en çok 10)', properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Görseller', extensions: ['png', 'jpg', 'jpeg', 'bmp', 'webp'] }]
    });
    if (r.canceled || !r.filePaths.length) return;
    kaynak = r.filePaths.slice(0, 10).map(dosyaKaynak);
  }
  ocrCalistir(kaynak);
}
async function ocrCalistir(liste) {
  if (ocrMesgul) { sayfaToast('Önceki görüntü hâlâ okunuyor'); return; }
  ocrMesgul = true;
  const sonuc = [];
  try {
    calistir('window.ocrBasladi && window.ocrBasladi(' + liste.length + ')');
    const ocr = require('./ocr');
    for (let i = 0; i < liste.length; i++) {
      if (i > 0) calistir('window.ocrIlerleme && window.ocrIlerleme(' + (i + 1) + ', ' + liste.length + ')');
      sonuc.push(await ocr.oku(liste[i]));
    }
  } catch (e) {
    hataKaydi(e);
    if (!sonuc.length) sonuc.push({ ad: 'ekran görüntüsü', zaman: 0, hata: hataYazi(e) });
  } finally { ocrMesgul = false; }
  calistir('window.receiveOcr && window.receiveOcr(' + JSON.stringify(JSON.stringify(sonuc)) + ')');
}

/* ---------------- pencereye bırakılan dosyalar ---------------- */
const GORSEL = /\.(png|jpe?g|bmp|webp)$/i;
const DOSYA_TURU = {
  '.pdf': 'application/pdf', '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.xlsm': 'application/vnd.ms-excel.sheet.macroEnabled.12', '.json': 'application/json', '.txt': 'text/plain', '.zip': 'application/zip'
};
function dosyalariAl(yollar) {
  yollar = (yollar || []).filter((p) => { try { return fs.statSync(p).isFile(); } catch (e) { return false; } });
  if (!yollar.length) return;
  const gorseller = yollar.filter((p) => GORSEL.test(p));
  if (gorseller.length) { ocrCalistir(gorseller.slice(0, 10).map(dosyaKaynak)); return; }
  const f = yollar.find((p) => DOSYA_TURU[path.extname(p).toLowerCase()]);
  if (!f) { sayfaToast('Bu dosya açılamaz. PDF, Excel (.xlsx), yedek (.json), WhatsApp dışa aktarımı (.txt, .zip) ya da ekran görüntüsü bırakın.', 5000); return; }
  paylasilan = { yol: f, mime: DOSYA_TURU[path.extname(f).toLowerCase()] };
  calistir('window.receiveSharedFile && window.receiveSharedFile(' + JSON.stringify(path.basename(f)) + ', ' + JSON.stringify(paylasilan.mime) + ')');
}
function argumanDosyalari(liste) {
  return (liste || []).slice(1).filter((a) => a && !a.startsWith('--') && /\.(pdf|xlsx|xlsm|json|txt|zip|png|jpe?g|bmp|webp)$/i.test(a));
}

/* ---------------- Power BI veri dosyası ----------------
 * Sayfa dosyayı hazırlar (js/powerbi.js), program seçilen klasöre yazar: önce geçici dosya, sonra tek adımda yerine.
 * Power BI ve OneDrive hiçbir an yarım dosya görmez; dosya Excel'de açıksa önceki sürüm kalır, sonra yeniden denenir.
 */
const PB_DOSYA = 'DonorTakip_PowerBI.xlsx';
const PB_GECICI = '~$DonorTakip_PowerBI.yaziliyor.tmp';   // OneDrive ~$ ile başlayan dosyaları eşitlemez
let pbYazim = null;
const pbVarsayilan = () => path.join(app.getPath('documents'), 'Donör Takip', 'Power BI');
const pbKlasor = () => ((ayar.pb && ayar.pb.klasor) || pbVarsayilan());
let pbEsitlenen = null;   // OneDrive'ın eşitlediği klasörler (SharePoint kitaplıkları dahil), kayıt defterinden bir kez okunur
function pbEsitlenenOku() {
  if (pbEsitlenen || process.platform !== 'win32') return;
  pbEsitlenen = [];
  const ps = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const komut = "[Console]::OutputEncoding=[Text.Encoding]::UTF8; $l=@(); " +
    "Get-ChildItem 'HKCU:\\Software\\Microsoft\\OneDrive\\Accounts' -ErrorAction SilentlyContinue | ForEach-Object { " +
    "$a=$_.PSPath; $u=(Get-ItemProperty $a -ErrorAction SilentlyContinue).UserFolder; if($u){$l+=$u}; " +
    "$t=Join-Path $a 'Tenants'; if(Test-Path $t){ Get-ChildItem $t | ForEach-Object { $l+=@((Get-Item $_.PSPath).Property) } }; " +
    "$m=Join-Path $a 'ScopeIdToMountPointPathCache'; if(Test-Path $m){ $k=Get-Item $m; $k.Property | ForEach-Object { $l+=$k.GetValue($_) } } }; " +
    "ConvertTo-Json -Compress -InputObject @($l)";
  try {
    execFile(ps, ['-NoProfile', '-NonInteractive', '-Command', komut], { windowsHide: true, timeout: 20000 }, (err, out) => {
      if (err) return;
      try {
        const l = JSON.parse(String(out || '').trim() || '[]');
        pbEsitlenen = (Array.isArray(l) ? l : [l]).filter((x) => typeof x === 'string' && /^[a-z]:\\/i.test(x)).map((k) => path.resolve(k).toLowerCase());
      } catch (e) { /* okunamadı */ }
    });
  } catch (e) { /* PowerShell yok */ }
}
function pbBulutKokleri() {
  return [process.env.OneDriveCommercial, process.env.OneDrive, process.env.OneDriveConsumer].filter(Boolean).map((k) => path.resolve(k).toLowerCase())
    .concat(pbEsitlenen || []);
}
function pbBulutMu(k) {
  const a = path.resolve(k).toLowerCase();
  return pbBulutKokleri().some((r) => a === r || a.startsWith(r + path.sep)) || /[\\/](onedrive|sharepoint)[^\\/]*([\\/]|$)/i.test(a);
}
function pbKaydet(ok, sonuc, ek) {
  ayar.pb = Object.assign({}, ayar.pb || {}, { son: Date.now(), ok: !!ok, sonuc: S(sonuc) }, ek || {});
  ayarYaz();
}
function pbKapat() {
  if (pbYazim && pbYazim.fd != null) { try { fs.closeSync(pbYazim.fd); } catch (e) { /* geç */ } }
  if (pbYazim) { try { fs.unlinkSync(pbYazim.gecici); } catch (e) { /* yok */ } }
  pbYazim = null;
}
/** Windows'ta açık dosyanın yerine yazılamaz: kısa aralıklarla birkaç kez denenir */
function pbYerine(gecici, hedef) {
  let son = null;
  for (let i = 0; i < 5; i++) {
    try { fs.renameSync(gecici, hedef); return null; } catch (e) {
      son = e;
      if (!/EBUSY|EPERM|EACCES|UNKNOWN/.test(e.code || '')) break;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200);
    }
  }
  return son;
}
async function pbKlasorSec() {
  const p = ayar.pb || {};
  const bulut = process.env.OneDriveCommercial || process.env.OneDrive || '';
  const r = await dialog.showOpenDialog(win || undefined, {
    title: 'Power BI dosyasının yazılacağı klasör (OneDrive / SharePoint önerilir)',
    defaultPath: p.klasor || bulut || app.getPath('documents'),
    properties: ['openDirectory', 'createDirectory', 'dontAddToRecent']
  });
  if (r.canceled || !r.filePaths.length) { calistir('window.onPbKlasor && window.onPbKlasor(false)'); return; }
  const k = r.filePaths[0];
  try { fs.accessSync(k, fs.constants.W_OK); } catch (e) {
    bilgiKutusu('Bu klasöre yazılamıyor', k + '\n\nBaşka bir klasör seçin.', 'warning');
    calistir('window.onPbKlasor && window.onPbKlasor(false)');
    return;
  }
  ayar.pb = Object.assign({}, p, { klasor: k, oto: true }, k !== p.klasor ? { son: 0, ok: false, sonuc: '', boyut: 0, donor: 0 } : {});
  ayarYaz();
  calistir('window.onPbKlasor && window.onPbKlasor(true)');
}

/* ---------------- Türkiye geneli: ortak klasör ----------------
 * Merkez paketi (DT_Merkez_KOD.json) ve Türkiye Power BI dosyası seçilen ortak klasöre (Kızılay OneDrive / SharePoint) yazılır;
 * Genel Müdürlük paketleri oradan okur. Yalnız bu adlardaki dosyalar okunur / yazılır: sayfa klasör dışına çıkamaz.
 * Yazım Power BI dosyasındaki gibidir: önce geçici dosya (~$ ile başlar, OneDrive eşitlemez), sonra tek adımda yerine. */
const TG_PAKET = /^DT_Merkez_[A-Z0-9]{1,12}\.json$/;
const TG_AD = /^(DT_Merkez_[A-Z0-9]{1,12}\.json|DonorTakip_Turkiye_PowerBI\.xlsx)$/;
const tgKlasor = () => (ayar.tg && ayar.tg.klasor) || '';
function tgPaketler(k) { return fs.readdirSync(k).filter((a) => TG_PAKET.test(a)); }
async function tgKlasorSec() {
  const p = ayar.tg || {};
  const bulut = process.env.OneDriveCommercial || process.env.OneDrive || '';
  const r = await dialog.showOpenDialog(win || undefined, {
    title: 'Türkiye geneli ortak klasör (Kızılay OneDrive / SharePoint)',
    defaultPath: p.klasor || bulut || app.getPath('documents'),
    properties: ['openDirectory', 'createDirectory', 'dontAddToRecent']
  });
  if (r.canceled || !r.filePaths.length) { calistir('window.onTgKlasor && window.onTgKlasor(false)'); return; }
  const k = r.filePaths[0];
  try { fs.accessSync(k, fs.constants.R_OK | fs.constants.W_OK); } catch (e) {
    bilgiKutusu('Bu klasöre yazılamıyor', k + '\n\nBaşka bir klasör seçin.', 'warning');
    calistir('window.onTgKlasor && window.onTgKlasor(false)');
    return;
  }
  ayar.tg = Object.assign({}, p, { klasor: k }, p.oto == null ? { oto: true } : {}, k !== p.klasor ? { son: 0, ok: false, sonuc: '', dosya: '' } : {});
  ayarYaz();
  calistir('window.onTgKlasor && window.onTgKlasor(true)');
}
const tgSonuc = (o) => JSON.stringify(o);

/* ---------------- Otomatik yedek (1.0.71) ----------------
 * Sayfa günde bir kez yedek metnini verir (elle alınan yedeğin aynısı, bütünlük özetli). Belgeler\Donör Takip\Otomatik yedekler’e
 * önce geçici dosyaya yazılır, diske işlenir (fsync), geri okunup karşılaştırılır, sonra tek adımda yerine konur. Profil başına
 * (bölge, koor) son 30 gün tutulur; yalnız bu adlardaki dosyalara dokunulur. */
const OY_AD = /^DonorTakip_otomatik_yedek_(?:[a-z]{2,12}_)?\d{4}-\d{2}-\d{2}\.json$/;
const OY_GUN = /^\d{4}-\d{2}-\d{2}\.json$/;
const OY_EN = 30;
function otoYedekYaz(ad, metin) {
  let gecici = '';
  try {
    if (!OY_AD.test(ad)) throw new Error('Geçersiz dosya adı');
    if (metin.length < 50 || metin.charAt(0) !== '{') throw new Error('Yedek metni boş ya da bozuk');
    const k = klasor('Otomatik yedekler'), hedef = path.join(k, ad), b = Buffer.from(metin, 'utf8');
    gecici = path.join(k, '~$' + ad + '.yaziliyor.tmp');
    const fd = fs.openSync(gecici, 'w');
    try { fs.writeSync(fd, b); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    if (!fs.readFileSync(gecici).equals(b)) throw new Error('Geri okunan yedek yazılanla aynı değil');
    const e = pbYerine(gecici, hedef);
    if (e) throw e;
    gecici = '';
    const onek = ad.slice(0, ad.length - 15);   // tarih ve .json çıkınca kalan: profilin dosya öneki
    const dosyalar = fs.readdirSync(k).filter((a) => a.startsWith(onek) && OY_GUN.test(a.slice(onek.length))).sort();
    const sil = dosyalar.slice(0, Math.max(0, dosyalar.length - OY_EN));
    sil.forEach((a) => { try { fs.unlinkSync(path.join(k, a)); } catch (x) { /* geç */ } });
    const sha = require('crypto').createHash('sha256').update(b).digest('hex');
    return { ok: true, yol: hedef, klasor: k, boyut: b.length, sayi: dosyalar.length - sil.length, silinen: sil.length, sha: sha };
  } catch (e) {
    if (gecici) { try { fs.unlinkSync(gecici); } catch (x) { /* yok */ } }
    hataKaydi(e);
    return { ok: false, mesaj: hataYazi(e) };
  }
}

/* ---------------- Bölge kurulum paketleri (1.0.74) ----------------
 * Koordinasyon, Türkiye tablolarından 18 bölgenin kurulum paketini üretir; sayfa her paketin metnini verir, burada
 * Belgeler\Donör Takip\Bölge kurulum paketleri\<gün> klasörüne yazılır (geçici dosya, fsync, geri okuma, yerine koyma).
 * Yalnız bu adlardaki dosyalar yazılır; klasör dışına çıkılamaz. Paket kişisel veri içerir: her dosya yalnız kendi bölgesine gönderilir. */
const KP_AD = /^DonorTakip_Kurulum_[A-Z0-9]{2,12}_(\d{4}-\d{2}-\d{2})\.json$/;
function kurulumPaketYaz(ad, metin) {
  let gecici = '';
  try {
    const m = KP_AD.exec(ad);
    if (!m) throw new Error('Geçersiz dosya adı');
    if (metin.length < 50 || metin.charAt(0) !== '{') throw new Error('Paket metni boş ya da bozuk');
    const k = klasor(path.join('Bölge kurulum paketleri', m[1])), hedef = path.join(k, ad), b = Buffer.from(metin, 'utf8');
    gecici = path.join(k, '~$' + ad + '.yaziliyor.tmp');
    const fd = fs.openSync(gecici, 'w');
    try { fs.writeSync(fd, b); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    if (!fs.readFileSync(gecici).equals(b)) throw new Error('Geri okunan paket yazılanla aynı değil');
    const e = pbYerine(gecici, hedef);
    if (e) throw e;
    gecici = '';
    return { ok: true, yol: hedef, klasor: k, boyut: b.length, sha: require('crypto').createHash('sha256').update(b).digest('hex') };
  } catch (e) {
    if (gecici) { try { fs.unlinkSync(gecici); } catch (x) { /* yok */ } }
    hataKaydi(e);
    return { ok: false, mesaj: hataYazi(e) };
  }
}

/* ---------------- sayfanın çağırdığı işler: window.AndroidBridge ---------------- */
let sonHata = '', buyuk = null, sonDosya = null;
const S = (v) => (v == null ? '' : String(v));
const NB = {
  shareText(text) {
    clipboard.writeText(S(text));
    sayfaToast('Metin panoya kopyalandı: istediğiniz yere Ctrl+V ile yapıştırın', 4500);
  },
  shareWhatsApp(text) {
    clipboard.writeText(S(text));
    waAc('', S(text), false).then((a) => sayfaToast(a ? a + ' açılıyor · metin ayrıca panoda' : 'WhatsApp açılamadı · metin panoda, Ctrl+V ile yapıştırın', 5000));
  },
  shareEmail(subject, text) { postaAc(S(subject), S(text)); },
  shareFile(b64, name, mime, subject, text) {
    try {
      const f = path.join(klasor('Gönderilenler'), guvenliAd(name));
      fs.writeFileSync(f, Buffer.from(S(b64), 'base64'));
      sayfaToast(postaDosya(f, S(subject), S(text)), 4000);
    } catch (e) { hataKaydi(e); sayfaToast('Dosya hazırlanamadı'); }
  },
  hasOutlook() { return !!outlookYolu(); },
  fileBegin(name) {
    sonHata = '';
    try {
      if (buyuk && buyuk.fd != null) { try { fs.closeSync(buyuk.fd); } catch (e) { /* geç */ } }
      const dir = path.join(os.tmpdir(), 'DonorTakip', 'paylas');
      fs.mkdirSync(dir, { recursive: true });
      const eski = Date.now() - 3600e3;
      fs.readdirSync(dir).forEach((a) => { try { const p = path.join(dir, a); if (fs.statSync(p).mtimeMs < eski) fs.unlinkSync(p); } catch (e) { /* geç */ } });
      const yol = path.join(dir, guvenliAd(name));
      buyuk = { yol: yol, fd: fs.openSync(yol, 'w') };
      return true;
    } catch (e) { sonHata = hataYazi(e); buyuk = null; return false; }
  },
  fileAppend(b64) {
    try {
      if (!buyuk || buyuk.fd == null) { sonHata = 'Dosya açık değil'; return false; }
      fs.writeSync(buyuk.fd, Buffer.from(S(b64), 'base64'));
      return true;
    } catch (e) { sonHata = hataYazi(e); return false; }
  },
  sonHata() { return sonHata; },
  fileFinish(target, mime, subject, text, phone) {
    target = S(target);
    if (buyuk && buyuk.fd != null) { try { fs.closeSync(buyuk.fd); } catch (e) { sonHata = hataYazi(e); } buyuk.fd = null; }
    if (!buyuk) { setImmediate(() => paylasSonuc(target, false, 'Dosya bulunamadı' + (sonHata ? ' (' + sonHata + ')' : ''))); return; }
    sonDosya = { yol: buyuk.yol, mime: S(mime), subject: S(subject), text: S(text), phone: S(phone) };
    setImmediate(() => paylas(sonDosya.yol, target, sonDosya));
  },
  sonDosyayiPaylas(target) {
    target = S(target);
    if (!sonDosya || !fs.existsSync(sonDosya.yol)) { setImmediate(() => paylasSonuc(target, false, 'Hazır dosya yok; tabloyu yeniden gönderin')); return; }
    setImmediate(() => paylas(sonDosya.yol, target, sonDosya));
  },
  whatsappUygulamalari() { return JSON.stringify(waUygulamalari()); },
  cihazBilgisi() {
    let bos = null;
    try { const s = fs.statfsSync(app.getPath('userData')); bos = Math.floor((s.bavail * s.bsize) / 1048576); } catch (e) { /* bilinmiyor */ }
    return JSON.stringify({
      android: '-', sdk: 0, cihaz: 'Bilgisayar · ' + (os.version ? os.version() : os.type()) + ' ' + os.release(),
      webview: 'Electron ' + process.versions.electron + ' · Chrome ' + process.versions.chrome, bosMB: bos
    });
  },
  hatirlatmaKur(json) {
    let o = {};
    try { o = JSON.parse(S(json)); } catch (e) { return; }
    const eski = ayar.hat || {};
    const h = {
      on: !!o.on, saat: Math.max(0, Math.min(23, parseInt(o.saat, 10) || 0)), dakika: Math.max(0, Math.min(59, parseInt(o.dakika, 10) || 0)),
      tatil: S(o.tatil), hergun: !!o.hergun, son: eski.son || 0, sonSonuc: eski.sonSonuc || '', deneme: eski.deneme || 0, sonGun: eski.sonGun
    };
    if (o.saat == null) h.saat = 8;
    if (o.dakika == null) h.dakika = 30;
    // yeni açıldıysa ya da saati değiştiyse bugünün geçmiş saati için hemen bildirim gelmesin
    if (h.on && (!eski.on || eski.saat !== h.saat || eski.dakika !== h.dakika) && Date.now() >= bugunSaati(h, new Date())) h.sonGun = gunAnahtari(new Date());
    ayar.hat = h;
    ayarYaz();
    girisAyari();
  },
  hatirlatmaDurum() {
    const h = ayar.hat || {};
    return JSON.stringify({ bildirim: Notification.isSupported(), tamAlarm: true, pil: true, sonraki: hatSonraki(h), son: h.son || 0, sonSonuc: h.sonSonuc || '', sdk: 0 });
  },
  hatirlatmaDene() {
    const h = ayar.hat = ayar.hat || {};
    h.deneme = Date.now() + 60000;
    h.son = Date.now();
    h.sonSonuc = 'Deneme 1 dakika sonra';
    ayarYaz();
  },
  giBildirimKur(json) {
    let o = {};
    try { o = JSON.parse(S(json)); } catch (e) { return; }
    const liste = (Array.isArray(o.liste) ? o.liste : []).filter((x) => x && +x.at > 0)
      .map((x) => ({ at: +x.at, id: x.id, baslik: S(x.baslik), metin: S(x.metin) })).sort((a, b) => a.at - b.at).slice(0, 120);
    const onceAcik = !!(ayar.gi && ayar.gi.on);
    ayar.gi = { on: !!o.on, liste: liste, son: (ayar.gi && ayar.gi.son) || 0 };
    ayarYaz();
    if (onceAcik !== !!o.on) girisAyari();
  },
  giBildirimDurum() {
    const g = ayar.gi || {}, l = g.liste || [], now = Date.now();
    const sonraki = l.filter((x) => x.at > now).reduce((m, x) => (m === 0 || x.at < m ? x.at : m), 0);
    return JSON.stringify({ on: !!g.on, adet: l.length, sonraki: sonraki, son: g.son || 0, bildirim: Notification.isSupported(), tamAlarm: true });
  },
  bildirimIzniIste() { /* Windows'ta ayrıca izin istenmez */ },
  ayarAc() { shell.openExternal('ms-settings:notifications').catch(() => { /* yok */ }); },
  copyText(text) { clipboard.writeText(S(text)); },
  panoOku() { return clipboard.readText() || ''; },
  saveFile(b64, name, mime) {
    const buf = Buffer.from(S(b64), 'base64');
    kaydetPenceresi(S(name), S(mime)).then((yol) => {
      if (!yol) return false;
      fs.writeFileSync(yol, buf);
      return true;
    }).catch((e) => { hataKaydi(e); return false; })
      .then((ok) => calistir('window.onNativeFileSaved && window.onNativeFileSaved(' + ok + ')'));
  },
  toast(m) { sayfaToast(S(m)); },
  // yeni mesaj haberi (js/mesaj-ekran.js); pencere öndeyken sayfanın kendi iletisi yeter. Tıklanınca Mesajlar açılır
  mesajBildir(baslik, metin) { if (!win || win.isDestroyed() || win.isFocused()) return; bildir(S(baslik).slice(0, 80), S(metin).slice(0, 160), null, () => { goster(); calistir("location.hash = '#/mesaj'"); }); },
  appVersion() { return app.getVersion() + ' · bilgisayar'; },
  guncellemeDenetle() { setImmediate(elleDenetle); return true; },
  ocrSec() { setImmediate(() => ocrSec().catch((e) => { hataKaydi(e); sayfaToast('Görsel seçilemedi'); })); return true; },
  // Power BI veri dosyası
  pbDurum() {
    pbEsitlenenOku();
    const p = ayar.pb || {}, k = pbKlasor(), yol = path.join(k, PB_DOSYA);
    let varMi = false;
    try { varMi = fs.statSync(yol).isFile(); } catch (e) { /* yok */ }
    return JSON.stringify({ klasor: k, yol: yol, secildi: !!p.klasor, oto: !!p.oto, bulut: pbBulutMu(k), var: varMi,
      son: p.son || 0, ok: !!p.ok, sonuc: p.sonuc || '', boyut: p.boyut || 0, donor: p.donor || 0 });
  },
  pbAyarla(json) {
    let o = {};
    try { o = JSON.parse(S(json)); } catch (e) { return false; }
    ayar.pb = Object.assign({}, ayar.pb || {});
    if (o.oto != null) ayar.pb.oto = !!o.oto;
    ayarYaz();
    return true;
  },
  pbKlasorSec() { setImmediate(() => pbKlasorSec().catch((e) => { hataKaydi(e); sayfaToast('Klasör seçilemedi'); })); return true; },
  pbKlasorAc() {
    const k = pbKlasor(), yol = path.join(k, PB_DOSYA);
    if (fs.existsSync(yol)) shell.showItemInFolder(yol);
    else { try { fs.mkdirSync(k, { recursive: true }); } catch (e) { /* geç */ } shell.openPath(k); }
    return true;
  },
  pbBasla() {
    sonHata = '';
    pbKapat();
    try {
      const k = pbKlasor();
      fs.mkdirSync(k, { recursive: true });
      const gecici = path.join(k, PB_GECICI);
      pbYazim = { gecici: gecici, fd: fs.openSync(gecici, 'w'), bayt: 0 };
      return true;
    } catch (e) { sonHata = hataYazi(e); pbKapat(); return false; }
  },
  pbEkle(b64) {
    try {
      if (!pbYazim || pbYazim.fd == null) { sonHata = 'Dosya açık değil'; return false; }
      const b = Buffer.from(S(b64), 'base64');
      fs.writeSync(pbYazim.fd, b);
      pbYazim.bayt += b.length;
      return true;
    } catch (e) { sonHata = hataYazi(e); pbKapat(); return false; }
  },
  pbBitir(json) {
    let o = {};
    try { o = JSON.parse(S(json)) || {}; } catch (e) { /* bilgi yok */ }
    const sonuc = (ok, mesaj, ek) => { pbKaydet(ok, mesaj, ek); return JSON.stringify(Object.assign({ ok: ok, mesaj: mesaj }, ek || {})); };
    if (!pbYazim || pbYazim.fd == null) return sonuc(false, 'Dosya açık değil');
    const y = pbYazim;
    try { fs.fsyncSync(y.fd); fs.closeSync(y.fd); } catch (e) { pbKapat(); return sonuc(false, hataYazi(e)); }
    y.fd = null;
    // geçerli bir Excel dosyası mı (zip başı ve sonu)
    let saglam = false;
    try {
      const b = fs.readFileSync(y.gecici);
      saglam = b.length > 200 && b.length === y.bayt && b[0] === 0x50 && b[1] === 0x4b && b.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06])) > b.length - 200;
    } catch (e) { /* okunamadı */ }
    if (!saglam) { pbKapat(); return sonuc(false, 'Hazırlanan dosya eksik; önceki dosya korundu'); }
    const hedef = path.join(pbKlasor(), PB_DOSYA);
    const e = pbYerine(y.gecici, hedef);
    if (e) {
      pbKapat();
      const acik = /EBUSY|EPERM|EACCES/.test(e.code || '');
      return sonuc(false, acik ? 'Dosya başka bir programda açık (Excel?). Önceki sürüm korundu; kapatınca yeniden yazılır.' : hataYazi(e));
    }
    pbYazim = null;
    return sonuc(true, 'Yazıldı', { boyut: y.bayt, donor: +o.donor || 0, yol: hedef });
  },
  pbHata(m) { pbKapat(); pbKaydet(false, S(m).slice(0, 300)); return true; },
  // otomatik yedek ve sayfa hataları (1.0.71)
  otoYedekYaz(ad, metin) { return JSON.stringify(otoYedekYaz(S(ad), S(metin))); },
  otoYedekKlasorAc() { shell.openPath(klasor('Otomatik yedekler')); return true; },
  sayfaHatasi(m) { logYaz('[sayfa] ' + S(m).slice(0, 1000)); return true; },
  kurulumPaketYaz(ad, metin) { return JSON.stringify(kurulumPaketYaz(S(ad), S(metin))); },
  kurulumKlasorAc(gun) { const g = /^\d{4}-\d{2}-\d{2}$/.test(S(gun)) ? S(gun) : ''; shell.openPath(klasor(g ? path.join('Bölge kurulum paketleri', g) : 'Bölge kurulum paketleri')); return true; },
  // Türkiye geneli ortak klasör
  tgDurum() {
    pbEsitlenenOku();
    const t = ayar.tg || {}, k = tgKlasor();
    let paket = 0;
    if (k) { try { paket = tgPaketler(k).length; } catch (e) { /* okunamadı */ } }
    return JSON.stringify({ klasor: k, secildi: !!k, oto: t.oto !== false, bulut: k ? pbBulutMu(k) : false, son: t.son || 0, ok: !!t.ok, sonuc: t.sonuc || '', dosya: t.dosya || '', paket: paket });
  },
  tgAyarla(json) {
    let o = {};
    try { o = JSON.parse(S(json)); } catch (e) { return false; }
    ayar.tg = Object.assign({}, ayar.tg || {});
    if (o.oto != null) ayar.tg.oto = !!o.oto;
    ayarYaz();
    return true;
  },
  tgKlasorSec() { setImmediate(() => tgKlasorSec().catch((e) => { hataKaydi(e); sayfaToast('Klasör seçilemedi'); })); return true; },
  tgKlasorAc() { const k = tgKlasor(); if (k) shell.openPath(k); return !!k; },
  tgYaz(ad, veri, ikili) {
    ad = S(ad);
    const paketMi = TG_PAKET.test(ad);
    const kaydet = (ok, sonuc) => { if (paketMi) { ayar.tg = Object.assign({}, ayar.tg || {}, { son: Date.now(), ok: ok, sonuc: sonuc, dosya: ad }); ayarYaz(); } };
    if (!TG_AD.test(ad)) return tgSonuc({ ok: false, mesaj: 'Geçersiz dosya adı' });
    const k = tgKlasor();
    if (!k) return tgSonuc({ ok: false, mesaj: 'Ortak klasör seçilmedi' });
    const hedef = path.join(k, ad), gecici = path.join(k, '~$' + ad + '.yaziliyor.tmp');
    try {
      const b = S(ikili) === '1' ? Buffer.from(S(veri), 'base64') : Buffer.from(S(veri), 'utf8');
      if (b.length < 20) throw new Error('Boş dosya');
      fs.writeFileSync(gecici, b);
      const e = pbYerine(gecici, hedef);
      if (e) { try { fs.unlinkSync(gecici); } catch (x) { /* yok */ } throw e; }
      kaydet(true, 'Yazıldı');
      return tgSonuc({ ok: true, yol: hedef, boyut: b.length });
    } catch (e) {
      try { fs.unlinkSync(gecici); } catch (x) { /* yok */ }
      const m = /EBUSY|EPERM|EACCES/.test(e.code || '') ? 'Dosya başka bir programda açık; önceki sürüm korundu' : hataYazi(e);
      kaydet(false, m);
      return tgSonuc({ ok: false, mesaj: m });
    }
  },
  tgListe() {
    const k = tgKlasor();
    if (!k) return '[]';
    try {
      return JSON.stringify(tgPaketler(k).map((a) => { const st = fs.statSync(path.join(k, a)); return { ad: a, boyut: st.size, zaman: st.mtimeMs }; }));
    } catch (e) { sonHata = hataYazi(e); return '[]'; }
  },
  tgOku(ad) {
    ad = S(ad);
    const k = tgKlasor();
    if (!k || !TG_PAKET.test(ad)) return '';
    try {
      const f = path.join(k, ad);
      if (fs.statSync(f).size > 64 * 1024 * 1024) return '';
      return fs.readFileSync(f, 'utf8');
    } catch (e) { sonHata = hataYazi(e); return ''; }
  }
};

ipcMain.on('nb', (e, ad, args) => {
  let r = null;
  try {
    const f = Object.prototype.hasOwnProperty.call(NB, ad) ? NB[ad] : null;
    r = f ? f.apply(NB, Array.isArray(args) ? args : []) : null;
  } catch (err) { hataKaydi(err); sonHata = hataYazi(err); r = null; }
  e.returnValue = r === undefined ? null : r;
});
/* ---------------- PostgreSQL: doğrudan bağlantı ----------------
 * Sayfa (www/js/app.js › PostgreSQL) veritabanına bu köprüyle ulaşır: tek bağlantı ana süreçte durur (pg.js; ek bağımlılık yok).
 * Şifre yalnız bağlanırken gelir; hiçbir yere yazılmaz. Yalnız programın kendi sayfası çağırabilir. Zarf ve işlemler: pg.js › kopru. */
const pgKopru = require('./pg.js').kopru({ uygulama: () => 'Donor Takip ' + app.getVersion() });
ipcMain.handle('pg', async (e, islem, veri) => {
  const cerceve = e.senderFrame;
  if (!cerceve || cerceve !== e.sender.mainFrame || !S(cerceve.url).startsWith(ADRES)) return { ok: false, hata: { mesaj: 'Bu işlem yalnız programın kendi sayfasından yapılır' } };
  return pgKopru(S(islem), veri);
});
ipcMain.on('esc', () => calistir('window.handleBack && window.handleBack()'));
ipcMain.on('birak', (e, yollar) => dosyalariAl(Array.isArray(yollar) ? yollar.map(String) : []));
ipcMain.on('birakMetin', (e, t) => calistir('window.receiveSharedText && window.receiveSharedText("", ' + JSON.stringify(S(t)) + ')'));

/* ---------------- menü ---------------- */
function menu() {
  const kisayol = (a) => ({ accelerator: a, registerAccelerator: false });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Dosya', submenu: [
      { label: 'Kayıt klasörünü aç (Belgeler › Donör Takip)', click: () => shell.openPath(klasor()) },
      { label: 'Ekran görüntüsünden mesai / program oku…', click: () => ocrSec() },
      { type: 'separator' },
      { label: 'Çıkış', accelerator: 'Ctrl+Q', click: () => { cikiliyor = true; app.quit(); } }
    ] },
    { label: 'Düzen', submenu: [
      { role: 'undo', label: 'Geri al' }, { role: 'redo', label: 'Yinele' }, { type: 'separator' },
      { role: 'cut', label: 'Kes' }, { role: 'copy', label: 'Kopyala' }, { role: 'paste', label: 'Yapıştır' }, { role: 'selectAll', label: 'Tümünü seç' }
    ] },
    { label: 'Görünüm', submenu: [
      Object.assign({ label: 'Yakınlaştır', click: () => yakinlik(0.1) }, kisayol('Ctrl+=')),
      Object.assign({ label: 'Uzaklaştır', click: () => yakinlik(-0.1) }, kisayol('Ctrl+-')),
      Object.assign({ label: 'Gerçek boyut', click: () => yakinlik(0) }, kisayol('Ctrl+0')),
      { type: 'separator' },
      { role: 'togglefullscreen', label: 'Tam ekran' },
      { role: 'reload', label: 'Sayfayı yenile' },
      { label: 'Pencereyi ekranın ortasına getir', click: pencereyiGetir },
      YAZILIM_CIZIM ? { label: 'Ekran kartını yeniden kullan (yeniden başlar)', click: () => yazilimlaYenidenBasla(false) } :
        { label: 'Görüntü bozuksa: ekran kartı olmadan yeniden başlat', click: () => yazilimlaYenidenBasla(true) },
      { role: 'toggleDevTools', label: 'Geliştirici araçları' }
    ] },
    { label: 'Yardım', submenu: [
      { label: 'Donör Takip ' + app.getVersion() + ' (bilgisayar)', enabled: false },
      { label: 'Güncellemeleri denetle', click: elleDenetle },
      { label: 'İndirme sayfası (GitHub)', click: () => shell.openExternal(SURUMLER) }
    ] }
  ]));
}

/* ---------------- başlangıç ---------------- */
function basla() {
  if (!TEST && !app.requestSingleInstanceLock()) { app.quit(); return; }
  app.on('second-instance', (e, args) => {
    goster();
    const d = argumanDosyalari(args);
    if (d.length) dosyalariAl(d);
  });
  app.on('before-quit', () => { cikiliyor = true; pgKopru.kapat(); });
  app.on('child-process-gone', (e, d) => { if (d && d.type === 'GPU') hataKaydi(new Error('Ekran kartı süreci kapandı: ' + d.reason + ' (' + d.exitCode + ')')); });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(() => {
    kimlikDuzelt();
    if (TEST) {
      session.defaultSession.webRequest.onErrorOccurred((d) => testKaydi.ag.push(d.resourceType + ' ' + d.url + ' ' + d.error));
    }
    ayarOku();
    // pencere kapanınca kurulan güncellemeden sonra arka planda (saatin yanında) açılır
    if (ayar.gizliAc) { gizliBasla = true; delete ayar.gizliAc; ayarYaz(); }
    session.defaultSession.setPermissionRequestHandler((wc, izin, cb) => cb(izin === 'clipboard-sanitized-write'));
    protokol();
    menu();
    pencere(false);
    // ekran çıkarılınca ya da çözünürlük değişince pencere görünür alanda kalsın
    ['display-removed', 'display-metrics-changed'].forEach((o) => screen.on(o, () => setTimeout(ekranaAl, 500)));
    tepsi();
    surumNotu();
    guncellemeBaslat();
    setInterval(kontrol, 20000);
    setTimeout(kontrol, 4000);
    const d = argumanDosyalari(process.argv);
    if (d.length) dosyalariAl(d);
    if (TEST) {
      require('./oztest')({ dizin: TEST, win: win, NB: NB, testKaydi: testKaydi, panoyaDosya: panoyaDosya, paylasilanAyarla: (p) => { paylasilan = p; }, hataKaydi: hataKaydi,
        ekranaAl: ekranaAl, ekrandaMi: ekrandaMi, kareVarMi: kareVarMi,
        pbKlasorAyarla: (k) => { ayar.pb = Object.assign({}, ayar.pb || {}, { klasor: k, oto: true }); ayarYaz(); },
        tgKlasorAyarla: (k) => { ayar.tg = Object.assign({}, ayar.tg || {}, { klasor: k, oto: false }); ayarYaz(); } });
    }
  });
}
basla();

// Denetim için (Electron bunu kullanmaz)
module.exports = { surumBuyuk: surumBuyuk, NB: NB, kontrol: kontrol, waNumara: waNumara, hatSonraki: hatSonraki, paylas: paylas, dosyalariAl: dosyalariAl, ekrandaMi: ekrandaMi,
  ic: () => ({ ayar: ayar, bekleyenJs: bekleyenJs, paylasilan: paylasilan }) };
