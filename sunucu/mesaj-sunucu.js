'use strict';
/*
 * Donör Takip – mesajlaşmanın web sunucusu (1.0.134). Uygulamanın sayfalarını ve mesaj uçlarını aynı adresten verir. Ayrıntı: docs/mesajlasma.md.
 * Ek bağımlılık yoktur: Node.js 18+ ve masaustu/pg.js. Kurum kendi sunucusunu (.NET, Java…) yazacaksa uçların sözleşmesi belgededir; bu dosya
 * çalışan örneğidir ve testi (tests/mesaj-web-arayuz.test.js) o sözleşmeyi sınar.
 *
 *   GET  api/mesaj/ben                  → { ad, birimler }            401: kimlik yok · 403: birim tanımlı değil
 *   GET  api/mesaj/olaylar?sonra=N      → { olaylar, imlec, dahasi }   N’den sonraki olaylar (en çok 500)
 *   POST api/mesaj/olaylar { olaylar }  → { kabul: [{ id, no, alindi }], ret: [{ id, neden }] }
 *   GET  api/mesaj/akis                 → text/event-stream: yeni olay yazılınca haber (içeriksiz; istemci olayları kendi yetkisiyle okur)
 *
 * KİMLİK BU SUNUCUDA DOĞRULANMAZ. Kurumun girişi (Active Directory, Microsoft Entra ID…) önündeki ters vekildedir; vekil, doğruladığı kullanıcı
 * adını DT_KIMLIK_BASLIK başlığıyla iletir. Başlık yalnız DT_VEKIL adreslerinden gelen istekte okunur; ayar yoksa sunucu açılmaz. Kim, hangi
 * birim adına yazar: dt_mesaj.yetki_birim (tur 'web'). Yetki veritabanında denetlenir; sunucunun rolü (dt_web) tabloları okuyamaz.
 *
 *   DT_PG_SUNUCU, DT_PG_PORT, DT_PG_VT, DT_PG_KULLANICI, DT_PG_SIFRE_DOSYA (ya da DT_PG_SIFRE), DT_PG_TLS (dogrula | gerekli | kapali), DT_PG_CA
 *   DT_DINLE (127.0.0.1), DT_PORT (8080), DT_KIMLIK_BASLIK (ör. x-kullanici), DT_VEKIL (127.0.0.1,::1), DT_WWW (uygulamanın sayfaları)
 */
const http = require('http'), fs = require('fs'), path = require('path');
const pg = require('../masaustu/pg.js');
const WWW = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'www'), ARAYUZ = path.join(__dirname, '..', 'masaustu', 'arayuz'), YOL = '/api/mesaj', ENCOK = 2 * 1024 * 1024, SINIR = 500;
const TIP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff': 'font/woff', '.woff2': 'font/woff2' };
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'";
const q = (s) => { s = String(s); let t = 'm'; while (s.includes('$' + t)) t += 'x'; return '$' + t + '$' + s + '$' + t + '$'; };
class Hata extends Error { constructor(durum, mesaj) { super(mesaj); this.durum = durum; } }

/** o: { baglan: () => Promise<pg bağlantısı>, kimlik: (istek) => kullanıcı adı ya da '', www, aralik (ms), kayit } → http.Server (kapat() ile durur) */
function olustur(o) {
  const www = o.www || WWW, kayit = o.kayit || (() => { });
  // tek bağlantı, sıralı sorgu; koparsa sonraki istekte yeniden kurulur
  let bag = null, sira = Promise.resolve();
  const sorgu = (sql) => { const p = sira.then(async () => { if (!bag) bag = await o.baglan(); try { const r = await bag.sorgu(sql); return r.sonuclar[r.sonuclar.length - 1].satirlar; } catch (e) { if (!(e instanceof pg.PgHata)) { try { bag.kapat(); } catch (x) { /* kopuk */ } bag = null; } throw e; } }); sira = p.catch(() => { }); return p; };
  const ben = async (ist) => {
    const k = String(o.kimlik(ist) || '').trim(); if (!k) throw new Hata(401, 'Oturum açın');
    const r = await sorgu('SELECT ad, array_to_json(birimler)::text FROM dt_mesaj.web_ben(' + q(k) + ')'); if (!r.length || !r[0][0]) throw new Hata(403, 'Kullanıcınıza birim tanımlanmamış');
    return { kim: k, ad: r[0][0], birimler: JSON.parse(r[0][1]) };
  };
  const govde = (ist) => new Promise((tamam, red) => { const P = []; let n = 0; ist.on('data', (d) => { n += d.length; if (n > ENCOK) { red(new Hata(413, 'Gönderi çok büyük')); ist.destroy(); return; } P.push(d); }); ist.on('end', () => tamam(Buffer.concat(P).toString('utf8'))); ist.on('error', red); });
  const json = (yn, durum, v) => { yn.writeHead(durum, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); yn.end(JSON.stringify(v)); };

  const akan = new Set(); let son = null, saat = null;
  const bak = async () => { try { const n = +(await sorgu('SELECT dt_mesaj.son()'))[0][0]; if (son != null && n > son) akan.forEach((y) => y.write('data: ' + n + '\n\n')); son = n; } catch (e) { kayit('akış: ' + e.message); } };
  const akisBasla = () => { if (!saat) { son = null; bak(); saat = setInterval(bak, o.aralik || 1000); saat.unref(); } }, akisDur = () => { if (!akan.size && saat) { clearInterval(saat); saat = null; } };

  async function uc(ist, yn, u) {
    const ad = u.pathname.slice(YOL.length), b = await ben(ist);
    if (ad === '/ben' && ist.method === 'GET') return json(yn, 200, { ad: b.ad, birimler: b.birimler });
    if (ad === '/akis' && ist.method === 'GET') {
      yn.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no' }); yn.write(': hazir\n\n'); akan.add(yn); akisBasla();
      const kalp = setInterval(() => yn.write(': .\n\n'), 25000); kalp.unref(); return void ist.on('close', () => { clearInterval(kalp); akan.delete(yn); akisDur(); });
    }
    if (ad === '/olaylar' && ist.method === 'GET') {
      const n = /^\d{1,15}$/.test(u.searchParams.get('sonra') || '0') ? +(u.searchParams.get('sonra') || 0) : 0, r = await sorgu('SELECT no, olay FROM dt_mesaj.web_al(' + q(b.kim) + ', ' + n + ', ' + SINIR + ')');
      return json(yn, 200, { olaylar: r.map((s) => JSON.parse(s[1])), imlec: r.length ? +r[r.length - 1][0] : n, dahasi: r.length === SINIR });
    }
    if (ad === '/olaylar' && ist.method === 'POST') {
      // başka siteden gönderilemez: özel başlık ve JSON türü gerekir; Origin varsa bu sunucunun adresi olmalıdır
      if (ist.headers['x-donor-takip'] !== '1' || !/^application\/json\b/.test(ist.headers['content-type'] || '')) throw new Hata(403, 'İstek uygulamadan gelmiyor');
      if (ist.headers.origin) { let h = ''; try { h = new URL(ist.headers.origin).host; } catch (e) { /* geçersiz */ } if (h !== (ist.headers['x-forwarded-host'] && o.vekilMi && o.vekilMi(ist) ? ist.headers['x-forwarded-host'] : ist.headers.host)) throw new Hata(403, 'İstek başka bir adresten geliyor'); }
      let v; try { v = JSON.parse(await govde(ist)); } catch (e) { if (e instanceof Hata) throw e; throw new Hata(400, 'Gönderi okunamadı'); }
      if (!v || !Array.isArray(v.olaylar) || !v.olaylar.length || v.olaylar.length > SINIR) throw new Hata(400, 'Gönderi 1–' + SINIR + ' olay içermeli');
      const r = await sorgu('SELECT id, no, alindi, neden FROM dt_mesaj.web_gonder(' + q(b.kim) + ', ' + q(JSON.stringify(v.olaylar)) + '::jsonb)'); bak();
      return json(yn, 200, { kabul: r.filter((s) => s[3] == null).map((s) => ({ id: s[0], no: +s[1], alindi: s[2] })), ret: r.filter((s) => s[3] != null).map((s) => ({ id: s[0], neden: s[3] })) });
    }
    throw new Hata(404, 'Böyle bir uç yok');
  }
  function sayfa(ist, yn, u) {
    if (ist.method !== 'GET' && ist.method !== 'HEAD') throw new Hata(405, 'Yalnız okunur');
    let a; try { a = decodeURIComponent(u.pathname); } catch (e) { throw new Hata(400, 'Adres okunamadı'); }
    if (a === '/') a = '/index.html'; const mas = a.startsWith('/_masaustu/'), kok = mas ? o.arayuz || ARAYUZ : www, f = path.normalize(path.join(kok, mas ? a.slice(11) : a));
    if (!f.startsWith(kok + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) throw new Hata(404, 'Sayfa yok');
    let d = fs.readFileSync(f);
    if (a === '/index.html') {   // uygulama web yolunu etiketten tanır; bilgisayar tarayıcısında programın geniş görünümü (sol menü) açılır
      let t = d.toString('utf8').replace('</title>', '</title>\n<meta name="dt-mesaj" content="' + YOL + '">');
      if (!/Mobi|Android|iPhone|iPad/i.test(ist.headers['user-agent'] || '') && fs.existsSync(o.arayuz || ARAYUZ)) t = t.replace('</head>', '<link rel="stylesheet" href="_masaustu/masaustu.css">\n</head>').replace('</body>', '<script src="_masaustu/arayuz.js"></script>\n</body>');
      d = Buffer.from(t);
    }
    yn.writeHead(200, { 'content-type': TIP[path.extname(f)] || 'application/octet-stream', 'content-length': d.length, 'cache-control': 'no-cache', vary: 'user-agent', 'content-security-policy': CSP, 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin' }); yn.end(ist.method === 'HEAD' ? undefined : d);
  }
  const S = http.createServer((ist, yn) => {
    Promise.resolve().then(() => { const u = new URL(ist.url, 'http://x'); return u.pathname === YOL || u.pathname.startsWith(YOL + '/') ? uc(ist, yn, u) : sayfa(ist, yn, u); }).catch((e) => {
      const d = e instanceof Hata ? e.durum : 500; if (d === 500) kayit('hata: ' + e.message);   // mesaj içeriği günlüğe yazılmaz; istemciye ayrıntı verilmez
      if (yn.headersSent) yn.destroy(); else json(yn, d, { hata: d === 500 ? 'Sunucu işlemi yapamadı' : e.message });
    });
  });
  S.kapatHepsi = () => { clearInterval(saat); akan.forEach((y) => y.end()); try { if (bag) bag.kapat(); } catch (e) { /* kapalı */ } return new Promise((t) => { S.close(t); if (S.closeAllConnections) S.closeAllConnections(); }); };
  return S;
}
/** ters vekilin doğruladığı kullanıcı: başlık yalnız güvenilen adresten gelen istekte okunur */
function vekilKimligi(baslik, adresler) {
  const ad = String(baslik).toLowerCase(), A = new Set(adresler.map((x) => x.trim()).filter(Boolean)), vekilMi = (ist) => A.has(String(ist.socket.remoteAddress || '').replace(/^::ffff:/, ''));
  return { vekilMi, kimlik: (ist) => { const v = ist.headers[ad]; return vekilMi(ist) && typeof v === 'string' ? Buffer.from(v, 'latin1').toString('utf8') : ''; } };
}
module.exports = { olustur, vekilKimligi, YOL };

if (require.main === module) {
  const E = process.env, eksik = ['DT_PG_SUNUCU', 'DT_PG_VT', 'DT_PG_KULLANICI', 'DT_KIMLIK_BASLIK'].filter((a) => !E[a]); if (eksik.length) { console.error('Eksik ayar: ' + eksik.join(', ') + ' (docs/mesajlasma.md)'); process.exit(1); }
  const sifre = E.DT_PG_SIFRE_DOSYA ? fs.readFileSync(E.DT_PG_SIFRE_DOSYA, 'utf8').trim() : E.DT_PG_SIFRE || '', V = vekilKimligi(E.DT_KIMLIK_BASLIK, (E.DT_VEKIL || '127.0.0.1,::1').split(','));
  const S = olustur({ kimlik: V.kimlik, vekilMi: V.vekilMi, www: E.DT_WWW ? path.resolve(E.DT_WWW) : undefined, kayit: (m) => console.log(new Date().toISOString() + ' ' + m),
    baglan: () => pg.baglan({ sunucu: E.DT_PG_SUNUCU, port: +E.DT_PG_PORT || 5432, veritabani: E.DT_PG_VT, kullanici: E.DT_PG_KULLANICI, sifre, tls: E.DT_PG_TLS || 'dogrula', ca: E.DT_PG_CA ? fs.readFileSync(E.DT_PG_CA) : undefined, uygulama: 'Donor Takip mesaj sunucusu' }) });
  S.listen(+E.DT_PORT || 8080, E.DT_DINLE || '127.0.0.1', () => console.log('Mesaj sunucusu: http://' + (E.DT_DINLE || '127.0.0.1') + ':' + S.address().port));
}
