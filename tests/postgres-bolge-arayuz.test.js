'use strict';
/*
 * PostgreSQL · bölgeler uçtan uca testi (gerçek tarayıcı, Chromium; gerçek PostgreSQL sunucusu). Yalnız uydurma veri kullanılır (tests/vk-ornek.js).
 * Sayfalar veritabanına, bilgisayar programının kullandığı köprüyle (masaustu/pg.js › kopru) ulaşır; işlemler ekrandaki düğmelerle yapılır.
 * Veritabanı önce yayımlanmış 1.0.110 sürümünün modeliyle (model 1; tests/eski) kurulur: sahadaki kurulumun yükseltilmesi de sınanır.
 *
 *  A. Koordinasyon bilgisayarı: eski modeldeki veritabanı uyarılır (bölge bilgisayarı da bekler); birim rolü güncelleyemez, kuran kullanıcı “Veritabanını güncelle” ile
 *     bu sürümün modeline (3) getirir (kayıtlara dokunulmaz). Bölge kullanıcıları: var olan kullanıcı bölgeye bağlanır, olmayan reddedilir, yetki kaldırılır;
 *     BT için SQL dosyası. Kaynak veritabanından alınır.
 *  B. Bölge bilgisayarı (yeni cihaz): rolü olmayan ve bütün kayıtları gören kullanıcıyla bölge işlemi yapılmaz. Bölge kullanıcısı bağlanır:
 *     veritabanında gördüğü kayıtlar, “Bölge verisini veritabanından al” (önizleme, onay; cihaz bölgesine kurulur), telefon için paket,
 *     telefonun bildirim dosyasının iletilmesi (başka bölgenin dosyası reddedilir), bölgenin işi ve “Bildirimi veritabanına gönder”.
 *  C. Koordinasyon: Veri akışı’nda veritabanındaki bildirimler; alma (özetler doğrulanır), mutabakat, bölgedeki bilginin Türkiye tablosuna
 *     işlenmesi ve “Veritabanına yaz”. Bildirim veritabanında alındı ve işlendi olur.
 *  D. Bölge: bildiriminin alındığını ve işlendiğini görür; merkezde bölgesi için yeni veri olduğunu görür; yeniden alınca cihaz güncel olur.
 *  E. T.C. Kimlik No: yükseltilmiş veritabanında numara yoktur, bölge bunu görür. Koordinasyon numaraları dosyadan alır ve veritabanına yükler
 *     (önce plan, sonra yazım); bölge “yeni veri var” uyarısını görür, verisini alınca kendi bağışçılarının numarası eşleşme kaydına gelir
 *     (bölge dosyasından kurulan paketteki numaraların aynısı). Telefon paketi numaraları taşır; bölgenin bildirimi taşımaz.
 *     Başka bölgenin kullanıcısı bu cihazda reddedilir. Telefonda sayfa bağlantının bilgisayarda olduğunu söyler.
 *
 * Çalıştırma: node tests/postgres-bolge-arayuz.test.js   (playwright ve PostgreSQL gerekir) · DT_EKRAN=<klasör> verilirse ekran görüntüleri yazılır.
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
const BUGUN = '2026-12-22', EKRAN = process.env.DT_EKRAN || '', BOY = +process.env.DT_EKRAN_BOY || 820;   // DT_EKRAN_BOY: ekran görüntüsü için pencere yüksekliği

global.window = global;
['defaults', 'logic', 'toplama', 'tckn', 'xlsx-io', 'xlsx-tablo', 'harcama', 'eslesme', 'denetim', 'ice-aktar', 'gm', 'koor-tablo', 'koor-es', 'koor-mih', 'koor-mali', 'bolge-kur', 'veri-kaynagi', 'postgres'].forEach((f) => require(path.join(WWW, 'js', f + '.js')));
const DT = global.DT, X = global.XLSXIO, VK = global.VK, BK = global.BK, PG = global.PG, KT = global.KT;
// yayımlanmış 1.0.110 sürümünün model üreticisi: sahadaki (model 1) kurulum bununla yapılır
require('./eski/postgres-1.0.110.js'); const PG1 = global.PG; global.PG = PG;
const pg = require(path.join(KOK, 'masaustu', 'pg.js')), Sunucu = require('./pg-sunucu.js');
const VKOrnek = require('./vk-ornek.js'), GUN = DT.serial(2026, 12, 22), O = VKOrnek(DT, X, { bugun: GUN }), B = O.b, Md = B.model;
const OA = B.kod.indexOf('OAN'), EG = B.kod.indexOf('EGE'), KOD = DT.MERKEZLER[OA][2], AD = BK.bolge(OA).ad, VARS = global.DT_DEFAULT_LISTS;
const SURUM_PC = '1.0.86', SURUM_TEL = '1.0.118';   // köprü taklidinin bildirdiği program ve uygulama sürümleri
const VT = 'dt_bolgeler', SIFRE = { kurucu: 'Kurucu-Şifre-1', oan: 'Bölge-Şifre-1', ege: 'Bölge-Şifre-2', ayse: 'Ayşe-Şifre-2', rolsuz: 'Rolsüz-Şifre-3' };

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
    if (process.env.DT_PG_YOK === '1') { console.log('PostgreSQL · bölgeler uçtan uca testi: ATLANDI (PostgreSQL kurulu değil, DT_PG_YOK=1)'); process.exit(0); }
    console.log('PostgreSQL bulunamadı: bu test gerçek sunucu ister (yol: PGBIN ya da DT_PGBIN).'); process.exit(1);
  }
  const ac = (kullanici, sifre, vtAd) => pg.baglan({ sunucu: S.sunucu, port: S.port, kullanici: kullanici, sifre: sifre, veritabani: vtAd || VT, tls: 'kapali' });
  const kok = await ac(S.kullanici, S.sifre, 'postgres');
  await kok.sorgu("CREATE ROLE dt_kurucu LOGIN PASSWORD '" + SIFRE.kurucu + "' CREATEROLE");
  await kok.sorgu('CREATE DATABASE ' + VT + " TEMPLATE template0 ENCODING 'UTF8' OWNER dt_kurucu");
  // BT’nin açtığı giriş kullanıcıları (rol ve bölge verilmemiş)
  await kok.sorgu("CREATE ROLE bolge_oan LOGIN PASSWORD '" + SIFRE.oan + "'; CREATE ROLE bolge_ege LOGIN PASSWORD '" + SIFRE.ege + "'; CREATE ROLE rolsuz LOGIN PASSWORD '" + SIFRE.rolsuz + "'");
  const vt = await ac('dt_kurucu', SIFRE.kurucu);
  const satirlar = async (b, sql) => (await b.tek(sql)).satirlar, sayi = async (b, sql) => +(await b.tek(sql)).satirlar[0][0];
  // sahadaki kurulum: 1.0.110’un modeli (model 1), uydurma Türkiye kaynağıyla
  const wbT = await X.openWorkbook(O.turkiye()), Vt = await VK.oku(wbT, { dosya: O.ad, zaman: 1 }), Kt = PG.kaynakOzet(VK.ozet(Vt, VK.denetle(Vt)));
  ['es', 'mih', 'mali', 'bagisci', 'hasta'].forEach((a) => { Kt[a] = Vt[a]; }); Kt.olay = await PG.sayfaOku(wbT, 'SÜREÇ OLAYLARI');
  await PG1.kur(PG1.model(Kt, { uygulama: '1.0.110' }), vt, {});
  await vt.sorgu("CREATE ROLE ayse LOGIN PASSWORD '" + SIFRE.ayse + "' IN ROLE dt_eslesme");
  // beklenenler: bölge dosyasından kurulan paket (veritabanından kurulanla aynı olmalı), bölgenin veritabanında göreceği kayıtlar
  const Vb = await VK.oku(await X.openWorkbook(O.bolge(OA)), { dosya: 'bölge.xlsx', zaman: 1 });
  const pDosya = BK.kur({ es: Vb.es, mih: Vb.mih, mali: Vb.mali }, OA, { today: GUN, surum: 't', kisi: Vb.bagisci }), bb = pDosya.ozet, An = O.bilgi(OA).anahtar;
  // telefonların bildirim dosyaları (bölge cihazının durumundan): Orta Anadolu’nun ve başka bir bölgenin
  let sayac = 0; const uid = () => 'k' + (++sayac);
  const bildirimDosyasi = async (i, zaman) => {
    const V = i === OA ? Vb : await VK.oku(await X.openWorkbook(O.bolge(i)), { dosya: 'bölge.xlsx', zaman: 1 });
    const p = JSON.parse(BK.metin(BK.kur({ es: V.es, mih: V.mih, mali: V.mali }, i, { today: GUN, uid: uid, surum: 't', zaman: '2026-12-22T08:00:00.000Z', kisi: V.bagisci })));
    const ilk = BK.uygula(DT.newState(VARS), null, p, { varsayilan: VARS, uid: uid }), bil = BK.bildirim(ilk.state, ilk.es, { surum: SURUM_TEL, zaman: zaman });
    return { ad: BK.bildirimAdi(DT.MERKEZLER[i][2], GUN), metin: BK.metin(bil), ozet: bil.ozet };
  };
  const telOA = await bildirimDosyasi(OA, '2026-12-22T09:00:00.000Z'), telEG = await bildirimDosyasi(EG, '2026-12-22T09:05:00.000Z');

  const srv = sunucu(); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const TABAN = 'http://127.0.0.1:' + srv.address().port + '/index.html?today=' + BUGUN;
  const br = await chromium.launch();
  const sayfaHata = [], kopruler = [];
  const baglam = async (masaustu) => {
    const ctx = await br.newContext(masaustu ? { viewport: { width: 1366, height: BOY }, locale: 'tr-TR' } : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'tr-TR' });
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
  const ekran = async (p, ad, tam) => { if (EKRAN) { fs.mkdirSync(EKRAN, { recursive: true }); await p.waitForTimeout(500); await p.screenshot({ path: path.join(EKRAN, ad + '.png'), fullPage: !!tam }); } };
  const rolKur = async (p, r) => { await p.evaluate(async (o) => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('donorTakip.gecmisAktarim', '1'); if (o.rol) localStorage.setItem('donorTakip.rol', o.rol);
    await new Promise((res) => { const q = indexedDB.deleteDatabase('donorTakip'); q.onsuccess = q.onerror = q.onblocked = () => res(); }); }, { rol: r }); await yenidenAc(p, '#/'); };
  const pencere = (p) => p.evaluate(() => { const s = document.querySelector('#sheet'); return s && !s.hidden ? s.innerText : ''; });
  const pencereBekle = (p, re, ms) => p.waitForFunction((k) => { const s = document.querySelector('#sheet'); return s && !s.hidden && new RegExp(k).test(s.innerText); }, re, { timeout: ms || 60000 });
  const pencereKapat = async (p) => { await p.click('#sheet .btn[data-act=closeSheet]'); await bekle(p, 300); };
  const toastBekle = (p, re, ms) => p.waitForFunction((k) => new RegExp(k).test((document.querySelector('#toast') || {}).textContent || ''), re, { timeout: ms || 60000 });
  const baglan = async (p, sayfa, kullanici, sifre) => {
    await git(p, sayfa);
    if (await p.$('[data-act=pgKes]')) { await p.click('[data-act=pgKes]'); await p.waitForFunction(() => !DTApp.pg().bagli && !!document.querySelector('#pgSunucu'), null, { timeout: 15000 }); }
    await p.fill('#pgSunucu', S.sunucu); await p.fill('#pgPort', String(S.port)); await p.fill('#pgVt', VT); await p.fill('#pgKullanici', kullanici); await p.fill('#pgSifre', sifre); await p.selectOption('#pgTls', 'kapali');
    await p.click('[data-act=pgBaglan]');
    await p.waitForFunction(() => { const u = DTApp.pg(); return (u.bagli && !!u.oturum) || !!u.hata; }, null, { timeout: 30000 }); await bekle(p, 400);
  };
  const dosyaSec = async (p, tikla, ad, icerik) => { const [fc] = await Promise.all([p.waitForEvent('filechooser'), tikla()]); await fc.setFiles({ name: ad, mimeType: 'application/json', buffer: Buffer.from(icerik) }); await bekle(p, 500); };
  const sonDosya = (p) => p.evaluate(() => { const d = window.__dosya[window.__dosya.length - 1]; if (!d) return null; const b = atob(d.b64), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    return { ad: d.ad, n: window.__dosya.length, metin: new TextDecoder('utf-8').decode(u) }; });
  const bolgeHazir = (p) => p.waitForFunction(() => { const u = DTApp.pg(); return !!(u.bolge && (u.bolge.say || u.bolge.hata)) && !u.bolgeOkunuyor; }, null, { timeout: 30000 });
  const bolgeDurum = (p) => p.evaluate(() => { const u = DTApp.pg(), s = DTApp.state(); return { say: u.bolge && u.bolge.say, guncel: u.bolge ? u.bolge.guncel : null, bildirim: u.bolge ? u.bolge.bildirim.map((z) => [z.no, !!z.alindi, !!z.islendi, z.islenen, z.gonderen]) : null,
    es: DTApp.es() ? DTApp.es().kayitlar.length : -1, donor: s.donors.length, harcama: (s.harcama || []).length, personel: (s.lists.personel || []).length, merkez: s.settings.merkez ? s.settings.merkez.kod : null, kaynak: s.settings.kaynak || null, son: s.settings.bildirim || null }; });
  const esBekle = (p, n) => p.waitForFunction((k) => DTApp.es() && DTApp.es().kayitlar.length === k, n, { timeout: 30000 });

  try {
    /* ============ A. Koordinasyon: model yükseltme, bölge kullanıcıları ============ */
    console.log('A. Koordinasyon bilgisayarı · veritabanını güncelleme, bölge kullanıcıları');
    const onceVeri = (await satirlar(vt, "SELECT (SELECT count(*) FROM dt.eslesme), (SELECT md5(string_agg(e::text, '|' ORDER BY dt_sira)) FROM dt.eslesme e), (SELECT md5(string_agg(g::text, '|' ORDER BY dt_sira)) FROM dt.gider g), model_surumu, zaman FROM dt.kurulum"))[0];
    const A = await baglam(true), a = A.p;
    await rolKur(a, 'koor-es');
    await baglan(a, '#/gm/kaynak/pg', 'ayse', SIFRE.ayse);
    let sf = await metin(a);
    denet('eski modeldeki veritabanı uyarılır; birim rolündeki kullanıcı güncelleyemez (kuran kullanıcı yapar)', /Veritabanı eski modelde \(1\)/.test(sf) && /model 3 gerekir/.test(sf) && /Güncellemeyi veritabanını kuran kullanıcı \(dt_kurucu\) yapar/.test(sf) && !(await a.$('[data-act=pgYukselt]')) && !/Bölge kullanıcıları/.test(sf), sf.slice(0, 500));
    // eski modelde bölge kullanıcısı (1.0.110’da da tanımlanabiliyordu): bölge bilgisayarı güncellemeyi bekler
    await vt.sorgu("GRANT dt_bolge TO bolge_ege; INSERT INTO dt.yetki_bolge VALUES ('bolge_ege', 'EGE')");
    await rolKur(a, 'koordinator');
    await baglan(a, '#/ayarlar/veritabani', 'bolge_ege', SIFRE.ege);
    sf = await metin(a);
    denet('eski modeldeki veritabanında bölge işlemi yapılmaz: Koordinasyon’un güncellemesi gerektiği yazılır', /Bu bağlantıyla bölge işlemi yapılamıyor/.test(sf) && /Veritabanı eski modelde\. Koordinasyon veritabanını güncellemeli/.test(sf) && !(await a.$('[data-act=bolgeVtAl]')), sf.slice(0, 700));
    await vt.sorgu("DELETE FROM dt.yetki_bolge; REVOKE dt_bolge FROM bolge_ege");
    await rolKur(a, 'koordinasyon');
    await baglan(a, '#/gm/kaynak/pg', 'dt_kurucu', SIFRE.kurucu);
    sf = await metin(a);
    denet('kuran kullanıcıda “Veritabanını güncelle (model 1 → 3)” düğmesi; bölge bölümleri henüz yok', /Veritabanı eski modelde \(1\)/.test(sf) && /Veritabanını güncelle \(model 1 → 3\)/.test(sf) && /T\.C\. Kimlik No’yu alması için model 3 gerekir/.test(sf) && /kuran kullanıcı/.test(sf) && !/Bölge kullanıcıları/.test(sf) && !/Bölgeler veritabanında/.test(sf), sf.slice(0, 600));
    await ekran(a, 'bolge-01-eski-model', true);
    await a.click('[data-act=pgYukselt]'); await pencereBekle(a, 'Veritabanını güncelle');
    const yo = await pencere(a);
    denet('güncelleme önce ne yapacağını söyler: kayıtlara dokunulmaz, tek işlem; T.C. Kimlik No tablosu boş eklenir', /modeli 1 → 3 olur/.test(yo) && /Kayıtlara dokunulmaz/.test(yo) && /Tek işlemdir/.test(yo) && /T\.C\. Kimlik No için ayrı ve kısıtlı bir tablo eklenir \(boş\)/.test(yo), yo);
    await a.click('#cfOk'); await pencereBekle(a, 'Veritabanı güncellendi', 60000);
    const ys = await pencere(a);
    await ekran(a, 'bolge-02-guncellendi');
    const sonraVeri = (await satirlar(vt, "SELECT (SELECT count(*) FROM dt.eslesme), (SELECT md5(string_agg(e::text, '|' ORDER BY dt_sira)) FROM dt.eslesme e), (SELECT md5(string_agg(g::text, '|' ORDER BY dt_sira)) FROM dt.gider g), model_surumu, zaman FROM dt.kurulum"))[0];
    denet('güncellendi: model 1 → 3, kayıtlar aynı (içerik özeti), kurulum zamanı aynı; geçmişe yazıldı; sıradaki adımlar yazılı', /Model 1 → 3\./.test(ys) && /Kayıtlara dokunulmadı/.test(ys) && /12 tabloda satır güvenliği/.test(ys) && /T\.C\. Kimlik No’ları yükleyin/.test(ys) && sonraVeri[3] === '3' && onceVeri[3] === '1' &&
      sonraVeri.slice(0, 3).join() === onceVeri.slice(0, 3).join() && sonraVeri[4] === onceVeri[4] && (await satirlar(vt, 'SELECT olay, model_surumu, kullanici FROM dt.kurulum_gecmis ORDER BY gecmis_no')).join('|') === 'KURULUM,1,dt_kurucu|YÜKSELTME,3,dt_kurucu', [ys.slice(0, 200), sonraVeri]);
    await pencereKapat(a);
    await a.waitForFunction(() => !!document.querySelector('#pgBkKul'), null, { timeout: 20000 });
    sf = await metin(a);
    denet('güncellemeden sonra sayfa: model 3, “Bölgeler veritabanında”, “Bölge kullanıcıları” (0 / 18)', /Model\s+sürüm 3/.test(sf) && !/eski modelde/.test(sf) && /Bölgeler veritabanında/.test(sf) && /Bölge kullanıcıları/.test(sf) && /0 \/ 18 bölgenin kullanıcısı tanımlı/.test(sf), sf.slice(0, 900));
    // bölge kullanıcıları
    await a.fill('#pgBkKul', 'yok_kullanici'); await a.selectOption('#pgBkBol', 'OAN'); await a.click('[data-act=pgKullaniciEkle]'); await pencereBekle(a, 'Kullanıcı veritabanında yok');
    const yk = await pencere(a);
    denet('veritabanında olmayan kullanıcı bölgeye bağlanmaz; BT’nin açacağı söylenir (uygulama kullanıcı ve şifre üretmez)', /“yok_kullanici” adlı bir veritabanı kullanıcısı bulunamadı/.test(yk) && /CREATE ROLE yok_kullanici LOGIN/.test(yk) && (await sayi(vt, 'SELECT count(*) FROM dt.yetki_bolge')) === 0, yk);
    await pencereKapat(a);
    const kullaniciEkle = async (ku, kod) => { await a.fill('#pgBkKul', ku); await a.selectOption('#pgBkBol', kod); await a.click('[data-act=pgKullaniciEkle]'); await a.waitForFunction((o) => (DTApp.pg().bkl || { L: [] }).L.some((z) => z.kullanici === o.ku && z.bolge === o.kod), { ku, kod }, { timeout: 20000 }); await bekle(a, 300); };
    await kullaniciEkle('bolge_oan', 'OAN'); await kullaniciEkle('bolge_ege', 'EGE'); await kullaniciEkle('bolge_ege', 'OAN');
    sf = await metin(a);
    denet('var olan kullanıcı bölgeye bağlanır: tabloda “hazır”; sayaç 2 / 18', /bolge_oan\s+hazır/.test(sf) && /bolge_ege\s+hazır/.test(sf) && /2 \/ 18 bölgenin kullanıcısı tanımlı/.test(sf) &&
      (await satirlar(vt, "SELECT string_agg(kullanici || ':' || bolge_kodu, ',' ORDER BY kullanici, bolge_kodu) FROM dt.yetki_bolge"))[0][0] === 'bolge_ege:EGE,bolge_ege:OAN,bolge_oan:OAN' && (await satirlar(vt, "SELECT pg_has_role('bolge_oan', 'dt_bolge', 'MEMBER')"))[0][0] === 't', sf.slice(sf.indexOf('Bölge kullanıcıları'), sf.indexOf('Bölge kullanıcıları') + 500));
    await ekran(a, 'bolge-03-kullanicilar', true);
    await a.click('[data-act=pgKullaniciSil][data-k=bolge_ege][data-b=OAN]'); await pencereBekle(a, 'Bölge yetkisini kaldır'); await a.click('#cfOk'); await toastBekle(a, 'Yetki kaldırıldı');
    await a.waitForFunction(() => (DTApp.pg().bkl || { L: [] }).L.length === 2, null, { timeout: 20000 });
    denet('“Kaldır”: yalnız o bölgenin yetkisi kalkar', (await satirlar(vt, "SELECT string_agg(kullanici || ':' || bolge_kodu, ',' ORDER BY kullanici, bolge_kodu) FROM dt.yetki_bolge"))[0][0] === 'bolge_ege:EGE,bolge_oan:OAN');
    await a.click('[data-act=pgKullaniciSql]'); await a.waitForFunction(() => window.__dosya.length === 1, null, { timeout: 10000 });
    const sqlD = await sonDosya(a);
    denet('BT için SQL dosyası: 18 bölgenin kullanıcısı, rolü, bölgesi; şifre yazılmaz', sqlD.ad === 'bolge_kullanicilari.sql' && (sqlD.metin.match(/CREATE ROLE dt_bolge_[a-z]{3} LOGIN;/g) || []).length === 18 && (sqlD.metin.match(/GRANT dt_bolge TO /g) || []).length === 18 && !/PASSWORD\s+'/i.test(sqlD.metin) && /\\password/.test(sqlD.metin), sqlD.metin.slice(0, 300));
    // Koordinasyon kaynağını veritabanından alır (mutabakat Türkiye tablolarıyla yapılır)
    await a.click('[data-act=pgAl]'); await pencereBekle(a, 'kontrolün tamamı tutuyor'); await a.click('#vkOk'); await toastBekle(a, 'Veritabanından alındı'); await bekle(a, 500);
    await git(a, '#/gm/kurulum'); await a.waitForFunction(() => !!DTApp.pg().vtBil, null, { timeout: 20000 }); await bekle(a, 300);
    const va0 = await metin(a);
    denet('Veri akışı sayfasında “Veritabanındaki bildirimler”: henüz bildirim yok, alma düğmesi kapalı', /Veritabanındaki bildirimler/.test(va0) && /0 bölgeden bildirim var/.test(va0) && /Yeni bildirim yok/.test(va0) && (await a.$eval('[data-act=pgBildirimleriAl]', (e) => e.disabled)), va0.slice(va0.indexOf('Veritabanındaki bildirimler'), va0.indexOf('Veritabanındaki bildirimler') + 300));

    /* ============ B. Bölge bilgisayarı ============ */
    console.log('B. Bölge bilgisayarı · bağlantı, veriyi alma, telefonlar, bildirim');
    const Bx = await baglam(true), b = Bx.p;
    await rolKur(b, '');
    await b.waitForFunction(() => !!document.querySelector('.bolgesec'), null, { timeout: 15000 });
    const ilk = await metin(b);
    denet('yeni bilgisayarda ilk ekranda “Merkez veritabanına bağlan” yolu', /Bölgenizi seçin/.test(ilk) && /Merkez veritabanına bağlan/.test(ilk) && !!(await b.$('[data-act=goto][data-h="/ayarlar/veritabani"]')), ilk.slice(0, 300));
    await b.click('[data-act=goto][data-h="/ayarlar/veritabani"]'); await bekle(b, 400);
    let bs = await metin(b);
    denet('Merkez veritabanı sayfası: akış, bölgenin doğrudan yazmadığı, T.C. Kimlik No’yu yalnız kendi bağışçıları için göreceği; bağlantı formu', /Merkez veritabanı/.test(bs) && /bölge dosyanızda ne varsa o/.test(bs) && /Türkiye verisine bölge doğrudan yazmaz/.test(bs) && /T\.C\. Kimlik No’yu veritabanı size yalnız kendi bağışçılarınız için gösterir; bildiriminizle gitmez/.test(bs) && !!(await b.$('#pgSunucu')) && /BT, bölgeniz için bir veritabanı kullanıcısı verir/.test(bs), bs.slice(0, 500));
    await ekran(b, 'bolge-04-bolge-sayfasi', true);
    await baglan(b, '#/ayarlar/veritabani', 'bolge_oan', 'yanlış');
    bs = await metin(b);
    denet('yanlış şifre: bağlanmaz, neden yazılır', !(await b.evaluate(() => DTApp.pg().bagli)) && /Kullanıcı adı ya da şifre yanlış/.test(bs), bs.slice(0, 400));
    await baglan(b, '#/ayarlar/veritabani', 'rolsuz', SIFRE.rolsuz);
    bs = await metin(b);
    denet('rolü olmayan kullanıcı: bağlanır ama bölge işlemi yapılamaz; neden ve kimin çözeceği yazılı', (await b.evaluate(() => DTApp.pg().bagli)) && /Bu bağlantıyla bölge işlemi yapılamıyor/.test(bs) && /Bu kullanıcıya veritabanında yetki verilmemiş/.test(bs) && !(await b.$('[data-act=bolgeVtAl]')), bs.slice(0, 600));
    await baglan(b, '#/ayarlar/veritabani', 'dt_kurucu', SIFRE.kurucu);
    bs = await metin(b);
    denet('bütün kayıtları gören kullanıcıyla bölge verisi alınmaz', /Bu kullanıcı bütün bölgelerin kayıtlarını görüyor/.test(bs) && !(await b.$('[data-act=bolgeVtAl]')), bs.slice(0, 600));
    await baglan(b, '#/ayarlar/veritabani', 'bolge_oan', SIFRE.oan); await bolgeHazir(b); await bekle(b, 300);
    bs = await metin(b); let bd = await bolgeDurum(b);
    denet('bölge kullanıcısı bağlanır: bölgesi tanınır, veritabanında gördüğü kayıtlar bölge dosyasındakiler (' + An.es.length + ' eşleşme, ' + An.mih.length + ' süreç, ' + An.mali.length + ' gider, ' + An.bagisci.length + ' bağışçı kartı)',
      bs.indexOf(AD) >= 0 && /Veritabanındaki bölge kodu\s+OAN/.test(bs) && JSON.stringify(bd.say) === JSON.stringify({ es: An.es.length, mih: An.mih.length, mali: An.mali.length, bagisci: An.bagisci.length }) && /henüz alınmadı/.test(bs) &&
      bs.indexOf('veri alınınca ' + AD + ' olarak ayarlanır') >= 0 && An.es.length < Md.es.length / 4, [bd.say, bs.slice(0, 700)]);
    denet('veritabanına numara yüklenmemişken bölge sayfası bunu söyler', /T\.C\. Kimlik No\s+veritabanında yok: Koordinasyon yükleyince gelir/.test(bs), bs.slice(0, 700));
    denet('veri alınmadan bildirim gönderilemez (düğme kapalı)', await b.$eval('[data-act=bolgeVtBildirimAc]', (e) => e.disabled) && /Önce bölge verisini alın/.test(bs));
    await ekran(b, 'bolge-05-baglandi', true);
    await b.click('[data-act=bolgeVtAl]'); await pencereBekle(b, 'Veritabanından · ');
    const on = await pencere(b);
    denet('alma önizlemesi: içerik veritabanıyla karşılaştırılmış; ' + bb.eslesme + ' eşleşme, ' + bb.donor + ' donör süreci, ' + bb.harcama + ' harcama eklenecek; cihazın merkezi ayarlanacak',
      on.indexOf('Veritabanından · ' + AD) === 0 && /7 tablonun içeriği veritabanıyla tutuyor/.test(on) && /Veritabanı size yalnız bölgenizin kayıtlarını gösterir/.test(on) && new RegExp('Eşleşme kaydı\\s+' + bb.eslesme + '\\s+' + bb.eslesme + '\\s+0').test(on) &&
      new RegExp('Donör süreci\\s+' + bb.donor + '\\s+' + bb.donor + '\\s+0').test(on) && new RegExp('Harcama satırı\\s+' + bb.harcama + '\\s+' + bb.harcama + '\\s+0').test(on) && on.indexOf('Bu cihazın merkezi ' + AD + ' olarak ayarlanacak') >= 0 && /Cihazdaki hiçbir kayıt silinmez/.test(on), on.slice(0, 900));
    denet('alma önizlemesi: T.C. Kimlik No’nun neden gelmediği yazılı (veritabanına henüz yüklenmemiş)', /T\.C\. Kimlik No gelmedi/.test(on) && /Merkez veritabanına T\.C\. Kimlik No henüz yüklenmemiş/.test(on) && /“yeni veri var” uyarısı çıkar/.test(on), on.slice(0, 900));
    await ekran(b, 'bolge-06-onizleme');
    await b.click('#kpOk'); await toastBekle(b, 'Veritabanından alındı'); await esBekle(b, bb.eslesme); await bekle(b, 600);
    const alT = await sonToast(b); bd = await bolgeDurum(b);
    denet('alındı: cihaz ' + KOD + ' olarak kuruldu; kayıt sayıları bölge dosyasından kurulan paketle aynı; son alım veritabanı', alT === 'Veritabanından alındı: ' + bb.eslesme + ' eşleşme, ' + bb.donor + ' donör süreci, ' + bb.harcama + ' harcama' &&
      bd.es === bb.eslesme && bd.donor === bb.donor && bd.harcama === bb.harcama && bd.personel === bb.personel && bd.merkez === KOD && bd.kaynak && bd.kaynak.pg && bd.kaynak.pg.veritabani === VT && bd.kaynak.pg.kullanici === 'bolge_oan' && bd.kaynak.kapsam === 'BÖLGE' && bd.kaynak.kontrol === 7 && bd.kaynak.tc === 0, [alT, bd]);
    // içerik: veritabanından kurulan kayıtlar, bölge dosyasından kurulan paketteki kayıtlarla aynı
    const cihaz = await b.evaluate(() => ({ es: DTApp.es().kayitlar.map((r) => [r.unit, r.hasta, r.talep, r.durum, r.nDurum, r.devir].join('|')).sort(), dn: DTApp.state().donors.map((d) => [d.dno, d.hk, d.sk, d.top].join('|')).sort(), hr: (DTApp.state().harcama || []).map((x) => [x.tarih, x.tutar, x.kalem].join('|')).sort() }));
    denet('cihazdaki kayıtlar bölge dosyasından kurulan paketle aynı (eşleşme, donör süreci, harcama)', JSON.stringify(cihaz.es) === JSON.stringify(pDosya.eslesme.kayitlar.map((r) => [r.unit, r.hasta, r.talep, r.durum, r.nDurum, r.devir].join('|')).sort()) &&
      JSON.stringify(cihaz.dn) === JSON.stringify(pDosya.donors.map((d) => [d.dno, d.hk, d.sk, d.top].join('|')).sort()) && JSON.stringify(cihaz.hr) === JSON.stringify(pDosya.harcama.map((x) => [x.tarih, x.tutar, x.kalem].join('|')).sort()), [cihaz.es.length, cihaz.dn.length, cihaz.hr.length]);
    const dk1 = await b.evaluate(async () => (await DTApp.degisiklik()).filter((x) => x.is === 'olay').map((x) => x.kay + ' · ' + ((x.f[0] || [])[2] || '')));
    denet('Değişiklik Kaydı: veritabanından alındığı, içerik denetimi ve eklenen kayıt sayıları', dk1.some((x) => /^Veritabanından bölge kayıtları alındı/.test(x) && /7 tablonun içeriği veritabanıyla tutuyor/.test(x) && new RegExp(bb.eslesme + ' eşleşme, ' + bb.donor + ' donör süreci, ' + bb.harcama + ' harcama eklendi').test(x)), dk1.slice(0, 3));
    await git(b, '#/ayarlar/veritabani'); await bolgeHazir(b); await b.waitForFunction(() => DTApp.pg().bolge.guncel === true, null, { timeout: 20000 }); await bekle(b, 300);
    bs = await metin(b);
    denet('sayfa: “Cihazınız güncel”; son alım veritabanından', /Cihazınız güncel/.test(bs) && new RegExp('Son alım\\s+.*' + VT).test(bs) && !(await b.$eval('[data-act=bolgeVtBildirimAc]', (e) => e.disabled)), bs.slice(0, 900));
    await ekran(b, 'bolge-07-guncel', true);
    // yeniden alma: eklenecek kayıt yok
    await b.click('[data-act=bolgeVtAl]'); await pencereBekle(b, 'Veritabanından · ');
    const on2 = await pencere(b);
    denet('yeniden alınca: bütün kayıtlar cihazda, eklenecek kayıt yok (çift kayıt olmaz)', /Bölgenizin veritabanındaki bütün kayıtları bu cihazda var/.test(on2) && /Eklenecek kayıt yok/.test(on2) && /Cihazınız merkezle aynı/.test(on2) && !(await b.$('#kpOk')), on2.slice(0, 500));
    await pencereKapat(b);
    // telefonlar: kurulum paketi ve telefonun bildirim dosyası
    await b.click('[data-act=bolgeVtPaket]'); await b.waitForFunction(() => window.__dosya.length === 1, null, { timeout: 30000 }); await bekle(b, 300);
    const tp = await sonDosya(b), tpP = JSON.parse(tp.metin), tpV = BK.dogrula(tpP);
    denet('“Telefon için paketi kaydet”: ' + BK.dosyaAdi(KOD, GUN) + '; bütünlük özeti tutuyor; içeriği bölge dosyasından kurulan paketle aynı sayılarda; cihazdaki veri değişmez', tp.ad === BK.dosyaAdi(KOD, GUN) && tpV.ok && tpP.bolge.kod === KOD &&
      tpP.eslesme.kayitlar.length === bb.eslesme && tpP.donors.length === bb.donor && tpP.harcama.length === bb.harcama && (await bolgeDurum(b)).es === bb.eslesme && !/"tc"|kimlik/i.test(tp.metin), [tp.ad, tpV.hata]);
    await dosyaSec(b, () => b.click('[data-act=bolgeVtDosya]'), telEG.ad, telEG.metin); await pencereBekle(b, 'Bildirim gönderilmedi');
    const br1 = await pencere(b);
    denet('başka bölgenin bildirim dosyası veritabanına iletilmez', /Bu bildirim başka bölgenin/.test(br1) && br1.indexOf(BK.bolge(EG).ad) >= 0 && (await sayi(vt, 'SELECT count(*) FROM dt.bolge_bildirim')) === 0, br1);
    await pencereKapat(b);
    const bozuk = JSON.parse(telOA.metin); bozuk.eslesme.kayitlar[0].not = 'yolda değişti';
    await dosyaSec(b, () => b.click('[data-act=bolgeVtDosya]'), telOA.ad, JSON.stringify(bozuk)); await pencereBekle(b, 'Bildirim gönderilmedi');
    denet('yolda değişmiş bildirim dosyası iletilmez', /değişmiş ya da bozulmuş/.test(await pencere(b)) && (await sayi(vt, 'SELECT count(*) FROM dt.bolge_bildirim')) === 0, await pencere(b));
    await pencereKapat(b);
    await dosyaSec(b, () => b.click('[data-act=bolgeVtDosya]'), telOA.ad, telOA.metin); await pencereBekle(b, 'Bildirim dosyasını veritabanına gönder');
    const bt = await pencere(b);
    denet('telefonun bildirim dosyası: önce özeti gösterilir (bütünlük özeti doğrulanmış)', bt.indexOf(telOA.ad) >= 0 && bt.indexOf(telOA.ozet.eslesme + ' eşleşme · ' + telOA.ozet.donor + ' donör süreci') >= 0 && /Bütünlük özeti doğrulandı/.test(bt) && /Dosya olduğu gibi gönderilir/.test(bt), bt);
    await b.click('#bvdOk'); await toastBekle(b, 'Bildirim gönderildi · no \\d+'); await bekle(b, 500);
    const v1 = (await satirlar(vt, "SELECT bildirim_no, bolge_kodu, gonderen, olusturma, eslesme, donor, harcama, personel, md5(icerik) = icerik_md5, boyut = octet_length(icerik), icerik::jsonb ->> 'tur', icerik = " + PG.d(telOA.metin) + ', alindi FROM dt.bolge_bildirim'))[0];
    denet('veritabanında: dosya olduğu gibi (bayt bayt), bölge ve gönderen veritabanınca yazılmış, içerik özeti tutuyor', v1.slice(1, 12).join('|') === ['OAN', 'bolge_oan', '2026-12-22T09:00:00.000Z', telOA.ozet.eslesme, telOA.ozet.donor, telOA.ozet.harcama, telOA.ozet.personel, 't', 't', BK.BILDIRIM, 't'].join('|') && v1[12] == null &&
      (await bolgeDurum(b)).son == null, v1.slice(0, 11));
    const no1 = +v1[0];
    // bölgenin işi: sonucu yazılan üç eşleşme (Türkiye’de boş), yeni bir kayıt
    const is = await b.evaluate(async () => {
      const es = DTApp.es(), K = es.kayitlar, bos = K.filter((r) => r.devir === 'Devir Yok' && !r.durum && r.nDurum === 'Alındı');
      bos[0].durum = 'Nakil'; bos[1].durum = 'Serbest'; bos[2].durum = 'Nakil';
      const y = ES.yeni(); y.id = 'BOLGEYENI'; y.unit = 'T555000000001'; y.ad = 'UYDURMA BÖLGE KAYDI'; y.cins = 'Kadın'; y.gvm = DT.MERKEZ.gvm; y.kbm = DT.MERKEZ.kbm[0]; y.devir = 'Devir Yok'; y.talep = DT.today() - 2; y.nDurum = 'Beklemede'; K.push(y);
      DTApp.esDegisti(); DTApp.commit(); await new Promise((r) => setTimeout(r, 900));
      return { es: K.length, unit: bos.slice(0, 3).map((r) => r.unit), talep: bos.slice(0, 3).map((r) => r.talep) };
    });
    await git(b, '#/ayarlar/veritabani'); await bekle(b, 300);
    await b.click('[data-act=bolgeVtBildirimAc]'); await pencereBekle(b, 'Bildirimi veritabanına gönder');
    const bg = await pencere(b);
    denet('bildirim penceresi: ne gideceği, kimin göreceği, T.C. Kimlik No içermediği', bg.indexOf((bb.eslesme + 1) + ' eşleşme · ' + bb.donor + ' donör süreci · ' + bb.harcama + ' harcama · ' + bb.personel + ' personel') >= 0 && /Yalnız Koordinasyon görür; öbür bölgeler göremez/.test(bg) && /T\.C\. Kimlik No içermez/.test(bg) && /gönderilen bildirim değiştirilemez/.test(bg), bg);
    await ekran(b, 'bolge-08-bildirim');
    await b.click('#sheet [data-act=bolgeVtBildirimGonder]'); await toastBekle(b, 'Bildirim gönderildi · no \\d+'); await bolgeHazir(b); await bekle(b, 500);
    const v2 = (await satirlar(vt, "SELECT bildirim_no, gonderen, eslesme, donor, harcama, md5(icerik) = icerik_md5, icerik::jsonb -> 'bolge' ->> 'kod', jsonb_array_length(icerik::jsonb -> 'eslesme' -> 'kayitlar'), uygulama, (SELECT count(*) FROM dt.bolge_bildirim) FROM dt.bolge_bildirim ORDER BY bildirim_no DESC LIMIT 1"))[0], no2 = +v2[0];
    bd = await bolgeDurum(b); bs = await metin(b);
    denet('bildirim veritabanında: bölgenin güncel kayıtları (' + (bb.eslesme + 1) + ' eşleşme), gönderen bölge kullanıcısı; cihazdaki veri değişmedi', no2 > no1 && v2.slice(1, 8).join('|') === ['bolge_oan', bb.eslesme + 1, bb.donor, bb.harcama, 't', KOD, bb.eslesme + 1].join('|') && v2[8] === 'Donor Takip ' + SURUM_PC && v2[9] === '2' &&
      bd.es === bb.eslesme + 1 && bd.son && bd.son.pg && bd.son.pg.no === no2, [v2, bd.son]);
    denet('sayfada bölgenin bildirimleri: ikisi de “Gönderildi”; son bildirim “veritabanına (no ' + no2 + ')”', JSON.stringify(bd.bildirim) === JSON.stringify([[no2, false, false, null, 'bolge_oan'], [no1, false, false, null, 'bolge_oan']]) && new RegExp('veritabanına \\(no ' + no2 + '\\)').test(bs) && (bs.match(/Gönderildi/g) || []).length >= 2, [bd.bildirim, bs.slice(-700)]);
    await ekran(b, 'bolge-09-gonderildi', true);
    const dk2 = await b.evaluate(async () => (await DTApp.degisiklik()).filter((x) => x.is === 'olay').map((x) => x.kay + ' · ' + ((x.f[0] || [])[2] || '')));
    denet('Değişiklik Kaydı: telefon paketi, telefonun bildirimi, bölge bildirimi', dk2.some((x) => /^Telefonlar için kurulum paketi kaydedildi/.test(x)) && dk2.some((x) => /^Telefonun bildirimi veritabanına gönderildi/.test(x)) && dk2.some((x) => /^Bölge bildirimi veritabanına gönderildi/.test(x) && /içerik özeti veritabanında doğrulandı/.test(x)), dk2.slice(0, 4));
    // bölge kullanıcısı veritabanında başka bölgeyi göremez, ana tablolara yazamaz (köprüden doğrudan)
    const sinir = await b.evaluate(async () => { const c = (sql) => window.DTPg.cagir('sorgu', { sql }); const r1 = await c("SELECT count(*) FROM dt.eslesme WHERE sorumlu_bolge_kodu = 'EGE' AND bagis_bolgesi <> 'ORTA ANADOLU'"), r2 = await c("UPDATE dt.eslesme SET notlar = 'x'"), r3 = await c('SELECT count(*) FROM dt.bolge_bildirim'), r4 = await c('DELETE FROM dt.bolge_bildirim');
      return { baska: r1.ok ? r1.sonuc.sonuclar[0].satirlar[0][0] : r1.hata.kod, yaz: r2.ok ? 'yazdı' : r2.hata.kod, bil: r3.ok ? r3.sonuc.sonuclar[0].satirlar[0][0] : r3.hata.kod, sil: r4.ok ? 'sildi' : r4.hata.kod }; });
    denet('veritabanı sınırı: bölge ana tabloya yazamaz, bildirim silemez; yalnız kendi bildirimlerini görür', sinir.yaz === '42501' && sinir.sil === '42501' && sinir.bil === '2', sinir);

    /* ============ C. Koordinasyon: bildirimi alma, mutabakat, veritabanına yazma ============ */
    console.log('C. Koordinasyon · bildirimi veritabanından alma, mutabakat');
    await git(a, '#/gm/kurulum'); await a.click('[data-act=pgBildirimYenile]'); await a.waitForFunction(() => { const v = DTApp.pg().vtBil; return v && v.L.length === 1; }, null, { timeout: 20000 }); await bekle(a, 300);
    const va1 = await metin(a), kart = va1.slice(va1.indexOf('Veritabanındaki bildirimler'), va1.indexOf('Veritabanındaki bildirimler') + 500);
    denet('Veri akışı: bölgenin en yeni bildirimi “YENİ”; gönderen ve sayılar yazılı', /1 bölgeden bildirim var, 1 tanesi henüz alınmadı/.test(kart) && kart.indexOf(AD) >= 0 && new RegExp('bolge_oan · no ' + no2).test(kart) && /YENİ/.test(kart) && /1 yeni bildirimi al/.test(kart), kart);
    await ekran(a, 'bolge-10-veri-akisi', true);
    await a.click('[data-act=pgBildirimleriAl]'); await pencereBekle(a, 'Bildirimleri veritabanından al');
    const al = await pencere(a);
    denet('alma penceresi: hangi bölge, ne zaman, kaç kayıt; Türkiye tablolarını değiştirmez', /1 bölgenin yeni bildirimi var/.test(al) && al.indexOf(AD) >= 0 && new RegExp(String(bb.eslesme + 1)).test(al) && /Türkiye tablolarını ve hiçbir kaydı değiştirmez/.test(al), al);
    await a.click('#pbaOk'); await toastBekle(a, '1 bildirim alındı'); await bekle(a, 600);
    const v3 = (await satirlar(vt, 'SELECT alindi IS NOT NULL, alan, islendi FROM dt.bolge_bildirim WHERE bildirim_no = ' + no2))[0], bbx = await a.evaluate((k) => DTApp.bildirimler()[k], KOD);
    denet('bildirim alındı: veritabanında “alındı” (kim aldı), cihazda dosyadan alınanla aynı yerde saklı', v3.join('|') === 't|dt_kurucu|' && bbx && bbx.pg && bbx.pg.no === no2 && bbx.pg.gonderen === 'bolge_oan' && bbx.ozet.eslesme === bb.eslesme + 1 && /PostgreSQL · bildirim no/.test(bbx.dosya), [v3, bbx]);
    const va2 = await metin(a);
    denet('alınınca kart “alındı” der, yeni bildirim kalmaz; bölge satırında bildirim görünür', /alındı · /.test(va2) && /Yeni bildirim yok/.test(va2) && /Bölgeden bildirim/.test(va2), va2.slice(va2.indexOf('Veritabanındaki bildirimler'), va2.indexOf('Veritabanındaki bildirimler') + 400));
    // mutabakat
    await git(a, '#/gm/mutabakat/' + KOD + '/es'); await a.waitForFunction(() => document.querySelectorAll('.kpis.k4 .kpi').length === 4, null, { timeout: 30000 }); await bekle(a, 400);
    const mk = await a.evaluate(() => Array.from(document.querySelectorAll('.kpis.k4 .kpi')).map((x) => x.innerText.replace(/\s+/g, ' ')));
    denet('mutabakat (eşleşme): 3 kayıtta bölgede bilgi var, 1 kayıt yalnız bölgede; çelişki yok', mk.length === 4 && /3/.test(mk.join(' ')) && (await a.evaluate(() => { const M = DTApp.mutabakat(); return M && M.M && M.M.es ? [M.M.es.bolgede.length, M.M.es.yalnizBolge.length, M.M.es.celiski.length, M.M.es.yalnizTurkiye.length].join() : ''; })) === '3,1,0,0', mk);
    await ekran(a, 'bolge-11-mutabakat', true);
    await git(a, '#/gm/mutabakat/' + KOD + '/es/bolgede'); await bekle(a, 400);
    await a.click('[data-act=mutIsle]'); await pencereBekle(a, 'Türkiye tablosuna işle');
    const mi = await pencere(a);
    denet('“Türkiye tablosuna işle”: değişiklik “Veritabanına yazılmadı” olarak izlenir', /Sonuç: Nakil 2/.test(mi) && /Sonuç: Serbest 1/.test(mi) && /veritabanı siz “Veritabanına yaz” deyince değişir/.test(mi), mi);
    await a.click('#miOk'); await toastBekle(a, '3 kayıt işlendi · Veritabanına yazılmadı'); await bekle(a, 800);
    const v4 = (await satirlar(vt, 'SELECT islendi, islenen FROM dt.bolge_bildirim WHERE bildirim_no = ' + no2))[0];
    denet('işlenen bilgi veritabanına yazılmadan bildirim “işlendi” olmaz (bölge yanlış bilgi görmez)', v4[0] == null && v4[1] == null && (await a.evaluate(() => JSON.stringify(KT.degisimSay(DTApp.kt('es'))))) === '{"deg":3,"yeni":0}', v4);
    await git(a, '#/kt/es'); await git(a, '#/kt/es/dosya'); await a.click('[data-act=ktYaz]'); await toastBekle(a, 'Veritabanına yazıldı'); await a.waitForFunction(() => KT.degisimSay(DTApp.kt('es')).deg === 0, null, { timeout: 30000 });
    await a.waitForFunction(() => !(DTApp.state().settings.pgIslenen && Object.keys(DTApp.state().settings.pgIslenen).length), null, { timeout: 30000 }); await bekle(a, 400);
    const v5 = (await satirlar(vt, 'SELECT islendi IS NOT NULL, isleyen, islenen, alan FROM dt.bolge_bildirim WHERE bildirim_no = ' + no2))[0];
    const yazilan = await satirlar(vt, 'SELECT e.bagisci_no, e.durum, (SELECT count(*) FROM dt.iz) FROM dt.eslesme e WHERE e.bagisci_no IN (' + is.unit.map(PG.d).join(', ') + ") AND e.sorumlu_bolge_kodu = 'OAN' ORDER BY 1");
    denet('“Veritabanına yaz”: üç kaydın sonucu merkezde yazılı (iz kaydıyla); bildirim “işlendi · 3 kayıt” (kim işledi)', v5.join('|') === 't|dt_kurucu|3|dt_kurucu' && yazilan.length === 3 && yazilan.map((z) => z[1]).sort().join() === 'Nakil,Nakil,Serbest' && +yazilan[0][2] >= 3, [v5, yazilan]);
    await git(a, '#/gm/kurulum'); await a.click('[data-act=pgBildirimYenile]'); await a.waitForFunction(() => { const v = DTApp.pg().vtBil; return v && v.L.length === 1 && !!v.L[0].islendi; }, null, { timeout: 20000 }); await bekle(a, 300);
    denet('Veri akışı kartı: bildirim “işlendi”', /işlendi · /.test(await metin(a)));

    /* ============ D. Bölge: alındı / işlendi, merkezde yeni veri, başka bölgenin kullanıcısı; telefon ============ */
    console.log('D. Bölge · bildirimin durumu, merkezde yeni veri');
    await baglan(b, '#/ayarlar/veritabani', 'bolge_oan', SIFRE.oan); await bolgeHazir(b); await b.waitForFunction(() => DTApp.pg().bolge.guncel === false, null, { timeout: 20000 }); await bekle(b, 300);
    bs = await metin(b); bd = await bolgeDurum(b);
    denet('bölge sayfası: bildirimi Koordinasyon almış ve Türkiye tablosuna işlemiş (3 kayıt)', JSON.stringify(bd.bildirim) === JSON.stringify([[no2, true, true, 3, 'bolge_oan'], [no1, false, false, null, 'bolge_oan']]) && /İşlendi/.test(bs) && /Koordinasyon aldı: .* · dt_kurucu/.test(bs) && /Türkiye tablosuna işlendi: .* · 3 kayıt/.test(bs), [bd.bildirim, bs.slice(-800)]);
    denet('merkezde bölgenin kayıtları değişti: “Merkezde bölgeniz için yeni veri var”', bd.guncel === false && /Merkezde bölgeniz için yeni veri var/.test(bs), bs.slice(0, 800));
    await ekran(b, 'bolge-12-islendi', true);
    await b.click('[data-act=bolgeVtAl]'); await pencereBekle(b, 'Veritabanından · ');
    const on3 = await pencere(b);
    denet('yeniden alma: bölgenin girdiği sonuçlar merkezdekiyle aynı; eklenecek kayıt yok, bölgenin kendi kaydı yerinde', /Eklenecek kayıt yok/.test(on3) && new RegExp('Eşleşme kaydı\\s+' + bb.eslesme + '\\s+0\\s+' + bb.eslesme).test(on3), on3.slice(0, 600));
    await pencereKapat(b); await b.waitForFunction(() => DTApp.pg().bolge && DTApp.pg().bolge.guncel === true, null, { timeout: 20000 }); await bekle(b, 300);
    bd = await bolgeDurum(b);
    denet('alımdan sonra cihaz yeniden güncel; bölgenin eklediği kayıt silinmedi', bd.guncel === true && /Cihazınız güncel/.test(await metin(b)) && bd.es === bb.eslesme + 1 && (await b.evaluate(() => DTApp.es().kayitlar.some((r) => r.id === 'BOLGEYENI'))), bd);

    /* ============ E. T.C. Kimlik No: Koordinasyon yükler, bölge kendi bağışçılarınınkini alır ============ */
    console.log('E. T.C. Kimlik No · merkez veritabanından bölgeye');
    const tcBek = {}; pDosya.eslesme.kayitlar.forEach((r) => { if (r.kb && r.kb.tc) tcBek[r.unit] = r.kb.tc; });
    const nTc = Object.keys(tcBek).length, nKayit = pDosya.eslesme.kayitlar.filter((r) => r.kb && r.kb.tc).length, nGor = An.bagisci.filter((no) => Md.don.some((d) => d.no === no && d.tc)).length, tcler = B.tc;
    const cihazTc = (p) => p.evaluate(() => { const o = {}; DTApp.es().kayitlar.forEach((r) => { if (r.kb && r.kb.tc) o[r.unit] = r.kb.tc; }); return o; });
    denet('numara yüklenmeden: bölgenin cihazında hiçbir eşleşme kaydında T.C. Kimlik No yok (beklenen ' + nTc + ')', nTc > 5 && Object.keys(await cihazTc(b)).length === 0 && (await sayi(vt, 'SELECT count(*) FROM dt.bagisci_kimlik')) === 0, nTc);
    // Koordinasyon: bu bilgisayarın kaynağı veritabanı, dosya hiç yüklenmedi → numara yok; kart ne yapılacağını söyler
    await git(a, '#/gm/kaynak/pg'); await a.waitForFunction(() => /Bu bilgisayarda/.test((document.querySelector('#pgKimlikKart') || {}).innerText || ''), null, { timeout: 30000 });
    let kk = await metin(a, '#pgKimlikKart');
    denet('Koordinasyon kartı: veritabanında numara yok; bu bilgisayarda da yok, nereden alınacağı yazılı; yükleme düğmesi yok', /Veritabanında\s+numara yok/.test(kk) && /Bu bilgisayarda\s+numara yok/.test(kk) && /Yalnız T\.C\. Kimlik No’ları dosyadan al/.test(kk) && !(await a.$('[data-act=pgKimlikYukle]')), kk.slice(0, 600));
    // numaralar veri kaynağı dosyasından alınır (kayıtlar ve veritabanı bağlantısı değişmez)
    await git(a, '#/gm/kaynak'); await a.waitForFunction(() => !!document.querySelector('[data-act=vkTcSec]'), null, { timeout: 20000 });
    { const [fc] = await Promise.all([a.waitForEvent('filechooser'), a.click('[data-act=vkTcSec]')]); await fc.setFiles({ name: O.ad, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from(O.turkiye()) }); }
    await toastBekle(a, 'T\\.C\\. Kimlik No alındı: ' + tcler.length + ' bağışçı'); await bekle(a, 400);
    await git(a, '#/gm/kaynak/pg'); await a.waitForFunction(() => !!document.querySelector('[data-act=pgKimlikYukle]'), null, { timeout: 30000 });
    kk = await metin(a, '#pgKimlikKart');
    denet('dosyadan alınınca kart: bu bilgisayarda ' + tcler.length + ' numara; bölgelerin alamadığı uyarısı ve yükleme düğmesi', new RegExp('Bu bilgisayarda\\s+' + tcler.length + ' / ' + Md.don.length + ' bağışçının numarası').test(kk) && /Bölgeler veritabanından T\.C\. Kimlik No alamıyor/.test(kk), kk.slice(0, 600));
    await ekran(a, 'bolge-14-kimlik-kart', true);
    await a.click('[data-act=pgKimlikYukle]'); await pencereBekle(a, 'T.C. Kimlik No’ları veritabanına yükle');
    const kp = await pencere(a);
    denet('yükleme planı: ' + tcler.length + ' numara eklenecek; numaranın kendisi ekranda yok', new RegExp('Eklenecek\\s+' + tcler.length).test(kp) && /Veritabanında şimdi\s+0/.test(kp) && /Yüklemeden sonra bölgeler “yeni veri var” uyarısını görür/.test(kp) && !/\d{11}/.test(kp), kp.slice(0, 500));
    await ekran(a, 'bolge-15-kimlik-plan');
    await a.click('#pgKimlikOk'); await pencereBekle(a, 'T.C. Kimlik No yüklendi');
    const ky = await pencere(a), vk1 = (await satirlar(vt, "SELECT count(*), count(DISTINCT yazan), min(yazan), (SELECT string_agg(aciklama, '|' ORDER BY gecmis_no) FROM dt.kurulum_gecmis WHERE olay = 'T.C. KİMLİK NO') FROM dt.bagisci_kimlik"))[0];
    denet('yüklendi: veritabanında ' + tcler.length + ' numara (yazan kuran kullanıcı); geri okunarak doğrulandı; geçmişte yalnız sayı', new RegExp(tcler.length + ' numara yazıldı').test(ky) && /geri okundu/.test(ky) && vk1.join('~') === [tcler.length, 1, 'dt_kurucu', tcler.length + ' numara eklendi'].join('~'), [ky.slice(0, 200), vk1]);
    await pencereKapat(a);
    // bölge: “yeni veri var”; veritabanı yalnız kendi bağışçılarının numarasını gösterir
    await baglan(b, '#/ayarlar/veritabani', 'bolge_oan', SIFRE.oan); await bolgeHazir(b); await b.waitForFunction(() => DTApp.pg().bolge.guncel === false, null, { timeout: 20000 }); await bekle(b, 300);
    bs = await metin(b);
    denet('bölge sayfası: “yeni veri var”; veritabanında bölgenin ' + nGor + ' bağışçısının numarası (Türkiye’deki ' + tcler.length + ' numaranın tamamı değil)', /Merkezde bölgeniz için yeni veri var/.test(bs) && new RegExp('T\\.C\\. Kimlik No\\s+bölgenizin ' + nGor + ' bağışçısının numarası veritabanında').test(bs) && nGor < tcler.length / 4 &&
      (await b.evaluate(async () => { const r = await window.DTPg.cagir('sorgu', { sql: 'SELECT count(*) FROM dt.bagisci_kimlik' }); return r.ok ? +r.sonuc.sonuclar[0].satirlar[0][0] : -1; })) === nGor, bs.slice(0, 900));
    await ekran(b, 'bolge-16-yeni-veri', true);
    await b.click('[data-act=bolgeVtAl]'); await pencereBekle(b, 'Veritabanından · ');
    const on4 = await pencere(b);
    denet('alma önizlemesi: T.C. Kimlik No ' + nKayit + ' eşleşme kaydına yazılacak; başka kayıt eklenmez', new RegExp('T\\.C\\. Kimlik No: ' + nKayit + ' / ' + bb.eslesme + ' eşleşme kaydında var\\.').test(on4) && new RegExp(nKayit + ' kayda yazılacak').test(on4) && new RegExp('Eşleşme kaydı\\s+' + bb.eslesme + '\\s+0\\s+' + bb.eslesme).test(on4) &&
      /7 tablonun içeriği veritabanıyla tutuyor/.test(on4) && /dolu hiçbir alan değişmez/.test(on4), on4.slice(0, 900));
    await ekran(b, 'bolge-17-kimlik-onizleme');
    await b.click('#kpOk'); await toastBekle(b, 'Veritabanından alındı'); await bekle(b, 800);
    const ct = await cihazTc(b); bd = await bolgeDurum(b);
    denet('alındı: bölgenin ' + nKayit + ' eşleşme kaydında (' + nTc + ' bağışçı) numara; her biri bölge dosyasından kurulan paketteki numarayla aynı; bölgenin eklediği kayıt ve girdiği sonuçlar yerinde', JSON.stringify(Object.keys(ct).sort().map((k) => k + ':' + ct[k])) === JSON.stringify(Object.keys(tcBek).sort().map((k) => k + ':' + tcBek[k])) &&
      bd.es === bb.eslesme + 1 && bd.kaynak.tc === nKayit && (await b.evaluate(() => DTApp.es().kayitlar.filter((r) => r.kb && r.kb.tc).length)) === nKayit && (await b.evaluate(() => { const K = DTApp.es().kayitlar; return K.some((r) => r.id === 'BOLGEYENI' && !(r.kb && r.kb.tc)) && K.filter((r) => r.durum === 'Nakil' || r.durum === 'Serbest').length >= 3; })), [Object.keys(ct).length, nTc, bd.kaynak]);
    // ekranda: eşleşme kaydının Kişi bilgileri’nde numara; T.C. no ile arama kaydı bulur
    const ornekUnit = Object.keys(tcBek)[0], ornekId = await b.evaluate((u) => DTApp.es().kayitlar.filter((r) => r.unit === u)[0].id, ornekUnit);
    await git(b, '#/es/kayit/' + ornekId); await b.waitForFunction(() => !!document.querySelector('[name=kb_tc]'), null, { timeout: 15000 });
    denet('eşleşme kaydında Kişi bilgileri › T.C. kimlik no dolu', (await b.$eval('[name=kb_tc]', (e) => e.value)) === tcBek[ornekUnit]);
    await ekran(b, 'bolge-18-kayit', true);
    await git(b, '#/ayarlar/veritabani'); await bolgeHazir(b); await b.waitForFunction(() => DTApp.pg().bolge.guncel === true, null, { timeout: 20000 });
    denet('alımdan sonra cihaz güncel', /Cihazınız güncel/.test(await metin(b)));
    // telefon paketi numaraları taşır; bölgenin bildirimi taşımaz
    const dOnce = await b.evaluate(() => window.__dosya.length);
    await b.click('[data-act=bolgeVtPaket]'); await b.waitForFunction((n) => window.__dosya.length > n, dOnce, { timeout: 30000 }); await bekle(b, 300);
    const tp2 = JSON.parse((await sonDosya(b)).metin), tp2Tc = {}; tp2.eslesme.kayitlar.forEach((r) => { if (r.kb && r.kb.tc) tp2Tc[r.unit] = r.kb.tc; });
    denet('telefon paketi: ' + nTc + ' eşleşme kaydında numara (bölge dosyasından kurulan paketle aynı); bütünlük özeti tutuyor', BK.dogrula(tp2).ok && JSON.stringify(Object.keys(tp2Tc).sort().map((k) => k + ':' + tp2Tc[k])) === JSON.stringify(Object.keys(tcBek).sort().map((k) => k + ':' + tcBek[k])) &&
      JSON.stringify((tp2.kimlik || []).map((z) => z.join(':')).sort()) === JSON.stringify((pDosya.kimlik || []).map((z) => z.join(':')).sort()), [Object.keys(tp2Tc).length, (tp2.kimlik || []).length, (pDosya.kimlik || []).length]);
    await b.click('[data-act=bolgeVtBildirimAc]'); await pencereBekle(b, 'Bildirimi veritabanına gönder'); await b.click('#sheet [data-act=bolgeVtBildirimGonder]'); await toastBekle(b, 'Bildirim gönderildi · no \\d+'); await bolgeHazir(b); await bekle(b, 400);
    const sonBil = (await satirlar(vt, 'SELECT icerik FROM dt.bolge_bildirim ORDER BY bildirim_no DESC LIMIT 1'))[0][0];
    denet('numaralar cihazdayken gönderilen bildirim: T.C. Kimlik No içermez (' + nTc + ' numara arandı)', Object.keys(tcBek).every((u) => sonBil.indexOf(tcBek[u]) < 0) && !/"tc"/.test(sonBil) && JSON.parse(sonBil).eslesme.kayitlar.length === bb.eslesme + 1);
    // başka bölgenin kullanıcısı kendi bağışçılarını görür: Orta Anadolu’nunkileri değil (veritabanı sınırı)
    const egeGor = await (async () => { const c = await ac('bolge_ege', SIFRE.ege), L = (await satirlar(c, 'SELECT bagisci_no FROM dt.bagisci_kimlik')).map((z) => z[0]).sort(); await c.kapat(); return L; })();
    const egeBek = O.bilgi(EG).anahtar.bagisci.filter((no) => Md.don.some((d) => d.no === no && d.tc)).sort();
    denet('Ege kullanıcısı veritabanında yalnız Ege’nin bağışçılarının numarasını görür (' + egeBek.length + '); yükleyemez, silemez', JSON.stringify(egeGor) === JSON.stringify(egeBek) && egeBek.length > 0 && egeBek.length < tcler.length / 4 &&
      (await b.evaluate(async () => { const c = (sql) => window.DTPg.cagir('sorgu', { sql }); const r1 = await c('DELETE FROM dt.bagisci_kimlik'), r2 = await c("UPDATE dt.bagisci_kimlik SET tc_kimlik_no = '10000000146'"); return (r1.ok ? 'sildi' : r1.hata.kod) + ',' + (r2.ok ? 'yazdı' : r2.hata.kod); })) === '42501,42501', [egeGor.length, egeBek.length]);
    await baglan(b, '#/ayarlar/veritabani', 'bolge_ege', SIFRE.ege);
    bs = await metin(b);
    denet('başka bölgenin kullanıcısı bu cihazda bölge işlemi yapamaz', /Bu bağlantıyla bölge işlemi yapılamıyor/.test(bs) && bs.indexOf('Bu kullanıcı ' + BK.bolge(EG).ad + ' için; bu cihaz ' + AD) >= 0 && !(await b.$('[data-act=bolgeVtAl]')), bs.slice(0, 700));
    denet('şifre saklanmaz: ayarlarda ve cihazdaki veride yok', await b.evaluate((L) => { const y = JSON.stringify(DTApp.state().settings) + Object.keys(localStorage).map((k) => localStorage.getItem(k)).join('|'); return L.every((x) => y.indexOf(x) < 0) && /"kullanici":"bolge_ege"/.test(y); }, Object.values(SIFRE)));
    // bilgisayar menüsü ve araması
    await git(b, '#/ayarlar'); const ayr = await b.evaluate(() => { const e = document.querySelector('[data-h="/ayarlar/veritabani"]'); return e ? e.innerText.replace(/\s+/g, ' ') : ''; });
    await b.fill('#dt-ara', 'veritabanı'); await bekle(b, 300);
    const bul = await b.evaluate(() => Array.from(document.querySelectorAll('.dt-sonuc .dt-bul')).map((x) => x.getAttribute('href') + ' ' + x.innerText.replace(/\s+/g, ' ')));
    denet('bilgisayar arayüzünde “Merkez veritabanı” sayfasına yol var: Ayarlar’da kart (bağlantı durumuyla), aramada sayfa', /Merkez veritabanı/.test(ayr) && /Bağlı/.test(ayr) && bul.some((x) => x.indexOf('#/ayarlar/veritabani Merkez veritabanı') === 0), [ayr, bul]);
    await b.fill('#dt-ara', '');
    // telefon: sayfa bağlantının bilgisayarda olduğunu söyler
    const Tl = await baglam(false), t = Tl.p;
    await rolKur(t, 'koordinator'); await git(t, '#/ayarlar/veritabani');
    const tel = await metin(t);
    denet('telefonda: bağlantı formu yok; neden ve telefonun nasıl beslendiği yazılı', !(await t.$('#pgSunucu')) && /Bağlantı bilgisayar programındadır/.test(tel) && /internet izni yoktur/.test(tel) && /kurulum paketiyle beslenir/.test(tel), tel.slice(0, 500));
    await ekran(t, 'bolge-13-telefon', true);
    denet('sayfa hatası yok', sayfaHata.length === 0, sayfaHata.slice(0, 5));
    await A.ctx.close(); await Bx.ctx.close(); await Tl.ctx.close();
  } catch (e) {
    hata.push('beklenmeyen hata'); console.log('  ✗ beklenmeyen hata → ' + ((e && e.stack) || e)); if (sayfaHata.length) console.log('    sayfa hataları: ' + JSON.stringify(sayfaHata.slice(0, 5)));
    for (const c of br.contexts()) for (const q of c.pages()) { try { console.log('    ekranda: ' + JSON.stringify(await q.evaluate(() => ({ adres: location.hash, pencere: (document.querySelector('#sheet') && !document.querySelector('#sheet').hidden ? document.querySelector('#sheet').innerText : '').slice(0, 500), bekleme: (document.querySelector('#busy') || {}).innerText || '', bildirim: (document.querySelector('#toast') || {}).textContent || '' })))); } catch (x) { /* sayfa kapalı */ } }
  }
  for (const k of kopruler) { try { await k.kapat(); } catch (e) { /* kapalı */ } }
  try { await vt.kapat(); await kok.kapat(); } catch (e) { /* kapalı */ }
  await br.close(); srv.close(); S.durdur();
  console.log('PostgreSQL · bölgeler uçtan uca testi: ' + gecen + ' geçti' + (hata.length ? ', ' + hata.length + ' başarısız: ' + hata.join(' | ') : ''));
  process.exit(hata.length ? 1 : 0);
})();
