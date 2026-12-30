'use strict';
/*
 * Bölgeye sabit yazı testi (gerçek tarayıcı, Chromium): uygulama Orta Anadolu’da doğdu; başka bir bölge kurulduğunda hiçbir ekranda ve
 * hiçbir raporda Orta Anadolu’nun adı, kodu, ili ya da hastaneleri yazı olarak kalmamalıdır (“OABKM Bağlıları”, “Ankara içi” gibi).
 *
 * Nasıl çalışır: yalnız uydurma veriyle bir bölge kurulur (tests/bolge-ornek.js; veride Orta Anadolu’ya ait hiçbir şey yoktur), sonra
 *   A. ana sayfadan başlayıp ekrandaki bütün bağlantılar izlenerek bölgenin açabildiği her sayfa gezilir (yeni sayfa eklenince kendiliğinden
 *      gezilir); her sayfanın görünen yazıları, ipuçları ve alan örnekleri okunur;
 *   B. bütün rapor türleri (PDF ve Excel’in kaynağı olan rapor modeli) özet ve ayrıntılı kurulur, içlerindeki bütün yazılar okunur;
 *   C. uygulama kapatılıp yeniden açılır (kayıtlı bölgeyle açılış) ve Eşleşme › Veri Kontrolü yeniden okunur;
 *   D. bilgisayar görünümünde sol menü, sayfa araması ve aynı sayfa okunur;
 *   E. Orta Anadolu kurulup kendi yazılarının yerinde durduğuna bakılır (“OABKM Bağlıları”, “Ankara içi”, hastanesine bağlı kural yazısı).
 * Yasak kelimelerden biri geçerse test kalır; sayfayı, yazıyı ve kelimeyi gösterir. Seçim listeleri (il listesi, 18 bölgenin listesi) ve giriş
 * alanlarının içindeki değerler veridir, yazı sayılmaz. İzin verilen yerler aşağıda IZIN’de gerekçesiyle durur.
 *
 * Çalıştırma: npm i playwright && npx playwright install chromium; node tests/bolge-yazi-arayuz.test.js
 * DT_BOLGE=<kod,kod> ile başka bölgeler (varsayılan EBKM ve DAKBKM: “İzmir’de”, “Gaziantep’te”), DT_DOK=1 ile gezilen sayfalar ve izin
 * verilen yazılar, DT_EKRAN=<klasör> ile ekran görüntüsü. Kalite kapısındadır.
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
const BUGUN = '2026-12-28', EKRAN = process.env.DT_EKRAN || '', DOK = !!process.env.DT_DOK;
// başlangıç sayfaları: ana sayfa ve bağlantıyla ulaşılmayan sayfalar; Windows öz testindeki sayfa listesi de eklenir (masaustu/oztest.js, ROTALAR)
const ROTALAR = JSON.parse(fs.readFileSync(path.join(KOK, 'masaustu/oztest.js'), 'utf8').match(/const ROTALAR = (\[[^\]]*\]);/)[1].replace(/'/g, '"'));
const BASLANGIC = ['/', '/bolumler', '/ayarlar', '/es/kontrol', '/es/kayitlar', '/rapor', '/donor/yeni', '/es/kayit/yeni', '/gunici', '/plan/al'].concat(ROTALAR.map((r) => '/' + r));
const BOLGELER = (process.env.DT_BOLGE || 'EBKM,DAKBKM').split(',').map((x) => x.trim()).filter(Boolean);

// Orta Anadolu’ya ait adlar (bölgenin adı ve kodu, merkez ili, ilçeleri, bağlı merkezleri, hazır listesindeki hastaneler) ve uydurma veri
const Ornek = require('./bolge-ornek.js'), 
  // bölge adı ekranda ve raporda KHBM ile yazılır (1.0.130); kayıtta saklanan değer GVM’lidir ve görünmemelidir
  GVM = '(?<![A-Za-zÇĞİÖŞÜçğıöşü])GVM(?![A-Za-zÇĞİÖŞÜçğıöşü])', YASAK = Ornek.YASAK + '|' + GVM;
const ORNEK = fs.readFileSync(path.join(__dirname, 'bolge-ornek.js'), 'utf8');
/* İzin verilen yerler: [sayfa (yol) deseni, yazı deseni, gerekçe]. Yasak kelimenin kendisi desenin eşleştiği parçanın içinde olmalıdır;
 * aynı yazıdaki başka bir yasak kelime ayrıca değerlendirilir. Buraya yalnız veri gösteren yerler eklenir, uygulamanın cümleleri eklenmez. */
const IZIN = [
  [/^\/(gm|turkiye)(\/|$)/, /.*/, 'Türkiye Geneli: 18 bölgenin kendi adları, kodları ve illeri veridir'],
  [/^\/arsiv\/oztest$|^rapor:oztest/, /.*/, 'hesap öz-testi kendi sabit örnekleriyle çalışır (uygulamanın verisi değildir)'],
  [/^\/arsiv\/degisiklik$/, /.*/, 'değişiklik kaydı eski değeri de gösterir (kurulumda Orta Anadolu’nun hazır listeleri değişti)']
];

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

/* Sayfanın içinde çalışan araçlar (window.__by).
 *   kur(kod): uydurma bölgeyi kurar · topla(desen): sayfadaki yazılar ve bağlantılar · git(yol, desen): sayfaya gidip toplar ·
 *   rapor(desen): bütün rapor modellerindeki yazılar.
 * Okunan yazı: seçim listeleri ve giriş alanlarının içi dışında bütün yazı düğümleri; ipucu, alan örneği ve erişilebilirlik adı.
 * Bir yazıdaki her yasak kelime ayrı bulgudur: [çevresiyle yazı, kelimenin kesitteki yeri, kelimenin boyu]. */
const ARAC = `window.__by = (function () {
  var ATLA = 'select,datalist,textarea,script,style,option,noscript';
  function kes(t, D) {
    var o = [], m; t = String(t).replace(/\\s+/g, ' ').trim(); D.lastIndex = 0;
    while ((m = D.exec(t))) { var a = Math.max(0, m.index - 70), on = a ? '…' : ''; o.push([on + t.slice(a, m.index + 120) + (t.length > m.index + 120 ? '…' : ''), m.index - a + on.length, m[0].length]); if (!m[0].length) D.lastIndex++; }
    return o;
  }
  function topla(desen) {
    var D = new RegExp(desen, 'g'), o = { yazi: [], bag: [] }, w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) { var t = n.nodeValue; if (!t || t.search(D) < 0) continue; if (n.parentElement && n.parentElement.closest(ATLA)) continue; kes(t, D).forEach(function (x) { o.yazi.push(x); }); }
    ['placeholder', 'title', 'aria-label', 'data-tip'].forEach(function (a) {
      Array.prototype.forEach.call(document.body.querySelectorAll('[' + a + ']'), function (el) { var v = el.getAttribute(a); if (v && v.search(D) >= 0) kes(v, D).forEach(function (x) { o.yazi.push(['[' + a + '] ' + x[0], x[1] + a.length + 3, x[2]]); }); });
    });
    Array.prototype.forEach.call(document.body.querySelectorAll('[data-h]'), function (el) { var hh = el.getAttribute('data-h'); if (hh && hh.charAt(0) === '/') o.bag.push(hh.split('?')[0]); });
    o.metin = document.querySelector('#view').textContent;
    return o;
  }
  function git(yol, desen, ms) { location.hash = '#' + yol; return new Promise(function (r) { setTimeout(function () { r(topla(desen)); }, ms || 140); }); }
  function rapor(desen) {
    var D = new RegExp(desen, 'g'), o = { tur: 0, yazi: [], hata: [] };
    var gez = function (v, yer) { if (typeof v === 'string') { if (v.search(D) >= 0) kes(v, D).forEach(function (x) { o.yazi.push([yer, x]); }); } else if (v && typeof v === 'object') { if (Array.isArray(v)) v.forEach(function (x) { gez(x, yer); }); else Object.keys(v).forEach(function (k) { gez(v[k], yer); }); } };
    if (!DTApp.raporModel) { o.hata.push('DTApp.raporModel yok'); return o; }
    RP.TURLER.map(function (t) { return t[0]; }).concat(['surec', 'eslesme', 'durma', 'nakil', 'denetim', 'oztest']).forEach(function (tur) {
      [false, true].forEach(function (ayr) { try { gez(DTApp.raporModel(tur, ayr), 'rapor:' + tur + (ayr ? ' (ayrıntılı)' : '')); o.tur++; } catch (e) { o.hata.push(tur + ': ' + e.message); } });
    });
    RP.TURLER.forEach(function (t) { gez([t[1], t[2]], 'rapor listesi'); });
    return o;
  }
  function durum() { return { kod: DT.MERKEZ.kod, il: DT.ilAd(), donor: DTApp.state().donors.length, es: DTApp.es().kayitlar.length, kontrol: ES.kontrol(DTApp.es(), DT.today()).map(function (k) { return k.n; }) }; }
  function kur(kod) {
    var o = window.BolgeOrnek(window, kod, DT.today(), DTApp.state());
    DTApp.replaceState(o.state, '');
    var E = DTApp.es(); E.kayitlar.length = 0; o.es.kayitlar.forEach(function (r) { E.kayitlar.push(r); }); E.bas = o.es.bas;
    DTApp.esDegisti();
    return new Promise(function (r) { setTimeout(function () { r(durum()); }, 1400); });   // eşleşme kayıtları cihaza yazılsın (yeniden açılışta okunur)
  }
  return { topla: topla, git: git, rapor: rapor, kur: kur, durum: durum };
})();`;

const izinli = (yer, b) => {
  if (b[0].substr(b[1], b[2]) === 'GVM' && !/^\/arsiv\/degisiklik$/.test(yer)) return '';
  for (const z of IZIN) {
    if (!z[0].test(yer)) continue;
    if (String(z[1]) === '/.*/') return z[2];
    const R = new RegExp(z[1].source, 'g'); let m;
    while ((m = R.exec(b[0]))) { if (m.index <= b[1] && m.index + m[0].length >= b[1] + b[2]) return z[2]; if (!m[0].length) R.lastIndex++; }
  }
  return '';
};

(async () => {
  const tarayici = await chromium.launch(process.env.DT_CHROME ? { executablePath: process.env.DT_CHROME, args: ['--no-sandbox'] } : {});
  const hatalar = [], ozet = [];
  const hazir = async (p) => {
    await p.waitForFunction(() => window.DTApp && document.querySelector('#view').children.length > 0, null, { timeout: 15000 });
    await p.addScriptTag({ content: ORNEK }); await p.addScriptTag({ content: ARAC });
  };
  const ac = async (masaustu) => {
    const s = sunucu(masaustu);
    await new Promise((r) => s.listen(0, '127.0.0.1', r));
    const ctx = await tarayici.newContext(masaustu ? { viewport: { width: 1366, height: 800 }, locale: 'tr-TR', timezoneId: 'Europe/Istanbul' }
      : { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'tr-TR', timezoneId: 'Europe/Istanbul' });
    const p = await ctx.newPage(), err = [];
    p.on('pageerror', (e) => err.push(e.message));
    await p.goto('http://127.0.0.1:' + s.address().port + '/index.html?today=' + BUGUN + (masaustu ? '&pc=1' : ''));
    await hazir(p);
    return { s, ctx, p, err };
  };
  for (const kod of BOLGELER) {
    const A = await ac(false), p = A.p, bul = [], izin = {}, izinYazi = [];
    const say = (yer, yazilar) => yazilar.forEach((y) => { const g = izinli(yer, y); if (g) { izin[g] = (izin[g] || 0) + 1; izinYazi.push(yer + '  →  ' + y[0]); } else bul.push(yer + '  →  ' + y[0] + '   [' + y[0].substr(y[1], y[2]) + ']'); });
    const kur = await p.evaluate((k) => window.__by.kur(k), kod);
    if (!(kur.kod === kod && kur.donor === 10 && kur.es === 30 && kur.kontrol.length === 9 && kur.kontrol.every((n) => n > 0))) hatalar.push(kod + ': uydurma bölge kurulamadı ' + JSON.stringify(kur));
    // A. bütün sayfalar: ana sayfadan başlayıp ekrandaki bağlantılar izlenir; aynı biçimdeki kayıt sayfalarından (donör, kart…) ikişer tane
    const sira = BASLANGIC.slice(), gorulen = new Set(), bicim = {}; let sayfa = 0;
    while (sira.length && sayfa < 600) {
      const yol = sira.shift(); if (gorulen.has(yol)) continue; gorulen.add(yol);
      const b = yol.replace(/[^/]*\d[^/]*/g, '*'); bicim[b] = (bicim[b] || 0) + 1; if (bicim[b] > 2) continue;
      const r = await p.evaluate((a) => window.__by.git(a.yol, a.desen), { yol: yol, desen: YASAK });
      sayfa++; say(yol, r.yazi);
      r.bag.forEach((x) => { if (!gorulen.has(x)) sira.push(x); });
    }
    // seçim listeleri (yukarıdaki tarama listelere bakmaz): bölge adları KHBM ile, saklanan değer GVM ile
    const sl = await p.evaluate(async () => { await window.__by.git('/es/kayit/BE4', '$^', 400); const f = document.querySelector('#esform'), O = [...f.querySelectorAll('option')]; return { g: O.filter((o) => /GVM/.test(o.textContent)).length, k: O.filter((o) => /KHBM/.test(o.textContent)).length, d: f.devir.value, y: [...f.querySelectorAll('[name=yas]')].map((e) => e.value) }; });
    if (sl.g || sl.k < 40 || sl.d !== 'Devreden GVM') hatalar.push(kod + ': eşleşme formunun listelerinde KHBM yazılışı ' + JSON.stringify(sl));
    if (sl.y.join() !== ',Erişkin,Pediatrik') hatalar.push(kod + ': hasta yaşı seçenekleri ' + sl.y.join());
    // Veri Kontrolü: bildirilen hata tam burada; kuralın yazısı bölgenin koduyla gelmeli
    const vkBak = async (pp, ad) => {
      const r = await pp.evaluate((a) => window.__by.git('/es/kontrol', a, 400), YASAK);
      if (r.metin.indexOf('KBM (' + kod + ' Bağlıları) seçilmemiş') < 0 || r.metin.indexOf(kod + ' Bağlıları’ndan KBM seçin') < 0) hatalar.push(kod + ': ' + ad + ' Eşleşme › Veri Kontrolü’nde “' + kod + ' Bağlıları” yazmıyor');
      say(ad + ' /es/kontrol', r.yazi);
    };
    await vkBak(p, 'telefon');
    if (EKRAN) await p.screenshot({ path: path.join(EKRAN, kod + '_veri-kontrolu_telefon.png') });
    // B. bütün rapor türleri (PDF ve Excel bu modelden yazılır): özet ve ayrıntılı
    const rp = await p.evaluate((d) => window.__by.rapor(d), YASAK);
    rp.hata.forEach((h) => hatalar.push(kod + ': rapor kurulamadı: ' + h));
    rp.yazi.forEach((y) => say(y[0], [y[1]]));
    // C. uygulama yeniden açılır: kayıtlı bölgeyle açılışta da aynı (yazı açılışta, bölge okunmadan önce kurulmamalı)
    await p.reload(); await hazir(p);
    const ac2 = await p.evaluate(() => window.__by.durum());
    if (!(ac2.kod === kod && ac2.donor === 10 && ac2.es === 30)) hatalar.push(kod + ': yeniden açılışta bölge ya da veri gelmedi ' + JSON.stringify(ac2));
    await vkBak(p, 'yeniden açılış');
    for (const y of ['/harcama/yemek', '/dash/asidis', '/dash/raporlar', '/ayarlar/merkez', '/ayarlar/listeler', '/arsiv/kilavuz']) say('yeniden açılış ' + y, (await p.evaluate((a) => window.__by.git(a.yol, a.desen), { yol: y, desen: YASAK })).yazi);
    if (A.err.length) hatalar.push(kod + ': sayfa hatası: ' + A.err.slice(0, 3).join(' | '));
    await A.ctx.close(); A.s.close();
    // D. bilgisayar: sol menü, sayfa araması ve Veri Kontrolü
    const B = await ac(true);
    await B.p.evaluate((k) => window.__by.kur(k), kod);
    await vkBak(B.p, 'bilgisayar');
    const ms = await B.p.evaluate(async (desen) => {
      const o = { menu: document.querySelectorAll('a.dt-sayfa').length, yazi: [] }, a = document.querySelector('#dt-ara');
      if (a) { a.value = 'kontrol'; a.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 300)); o.sonuc = document.querySelectorAll('.dt-sonuc .dt-bul').length; o.yazi = window.__by.topla(desen).yazi; }
      return o;
    }, YASAK);
    if (!(ms.menu > 5 && ms.sonuc > 0)) hatalar.push(kod + ': bilgisayar görünümünde sol menü ya da sayfa araması bulunamadı ' + JSON.stringify({ menu: ms.menu, sonuc: ms.sonuc }));
    say('bilgisayar sayfa araması', ms.yazi);
    if (EKRAN) { await B.p.evaluate(() => { const a = document.querySelector('#dt-ara'); if (a) { a.value = ''; a.dispatchEvent(new Event('input', { bubbles: true })); } }); await B.p.waitForTimeout(300); await B.p.screenshot({ path: path.join(EKRAN, kod + '_veri-kontrolu_bilgisayar.png') }); }
    if (B.err.length) hatalar.push(kod + ': bilgisayar sayfa hatası: ' + B.err.slice(0, 3).join(' | '));
    await B.ctx.close(); B.s.close();
    const tek = Array.from(new Set(bul));
    if (DOK) { console.log(kod + ' gezilen sayfalar: ' + Array.from(gorulen).join(' ')); Array.from(new Set(izinYazi)).forEach((y) => console.log(kod + ' izinli · ' + y)); }
    ozet.push(kod + ' (' + kur.il + '): ' + sayfa + ' sayfa, ' + rp.tur + ' rapor; kalan yazı ' + tek.length + (Object.keys(izin).length ? '; izinli ' + Object.keys(izin).map((g) => izin[g] + ' × ' + g).join(' · ') : ''));
    if (sayfa < 100) hatalar.push(kod + ': yalnız ' + sayfa + ' sayfa gezildi (bağlantılar izlenemedi)');
    if (rp.tur < 30) hatalar.push(kod + ': yalnız ' + rp.tur + ' rapor kuruldu');
    tek.slice(0, DOK ? 2000 : 30).forEach((y) => hatalar.push(kod + ' · ' + y));
    if (!DOK && tek.length > 30) hatalar.push(kod + ': … ' + (tek.length - 30) + ' yazı daha (DT_DOK=1 ile tamamı)');
  }
  // E. Orta Anadolu’nun kendi ekranları eskisi gibi: kendi kodu, kendi ili, kendi hastanelerine bağlı kural yazısı
  {
    const A = await ac(false), p = A.p, oa = await p.evaluate((k) => window.__by.kur(k), 'OABKM');
    const bak = async (yol, parcalar) => { const m = (await p.evaluate((a) => window.__by.git(a, '$^', 300), yol)).metin; parcalar.forEach((x) => { if (m.indexOf(x) < 0) hatalar.push('OABKM: ' + yol + ' sayfasında “' + x + '” yazmıyor'); }); };
    if (!(oa.kod === 'OABKM' && oa.il === 'Ankara' && oa.kontrol.every((n) => n > 0))) hatalar.push('OABKM: uydurma bölge kurulamadı ' + JSON.stringify(oa));
    await bak('/es/kontrol', ['KBM (OABKM Bağlıları) seçilmemiş', 'OABKM Bağlıları’ndan KBM seçin']);
    await bak('/harcama/yemek', ['Ankara içi', 'Ankara dışı']);
    await bak('/donor/yeni', ['ONKOLOJİ’de “18 kg” gibi 20 kg ve altı kilo yazılırsa aşı 3 gün önce başlar.']);
    await bak('/arsiv/kilavuz', ['20 kg ve altı ONKOLOJİ donöründe 3 gün', '(ör. ONKOLOJİ-AVRUPA)', 'Yatış hastaneleri’nde (ör. BİLKENT PEDİATRİ) olan donörde']);
    await bak('/dash/asidis', ['Ankara’da doz', 'Ankara dışından gelenler içinde']);
    if (A.err.length) hatalar.push('OABKM: sayfa hatası: ' + A.err.slice(0, 3).join(' | '));
    await A.ctx.close(); A.s.close();
    ozet.push('OABKM (Ankara): kendi yazıları yerinde (5 sayfa)');
  }
  await tarayici.close();
  ozet.forEach((o) => console.log(o));
  if (hatalar.length) { console.log('\n✗ Başka bölgede Orta Anadolu’ya ait yazı kaldı ya da test kurulamadı (' + hatalar.length + '):'); hatalar.forEach((h) => console.log('  ' + h)); process.exit(1); }
  console.log('✓ Başka bölgede Orta Anadolu’ya ait yazı yok: ekranlar, raporlar, yeniden açılış, bilgisayar görünümü (' + BOLGELER.join(', ') + ')');
})().catch((e) => { console.error(e); process.exit(1); });
