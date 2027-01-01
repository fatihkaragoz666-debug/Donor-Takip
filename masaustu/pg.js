'use strict';
/*
 * PostgreSQL istemcisi (bağımlılıksız). Ön uç / arka uç protokolü 3.0’ı yalnız Node’un net, tls ve crypto modülleriyle konuşur;
 * bilgisayar programının ana süreci (main.js) ve testler kullanır. Paket eklenmez: derleme ve imza zinciri değişmez.
 *
 * Desteklenenler: kimlik doğrulama (SCRAM-SHA-256, MD5, düz parola, trust), TLS (SSLRequest ile yükseltme), basit sorgu
 * (bir yazıda birden çok komut), COPY … FROM STDIN (büyük veri, geri basınçla), COPY … TO STDOUT, hata ve bildirim alanları.
 * Değerler metin biçiminde gelir: satır = dizi, hücre = yazı ya da null. Tür çevirisi çağıranın işidir (sütun türü oid’i verilir).
 *
 *   const pg = require('./pg');
 *   const b = await pg.baglan({ sunucu, port, veritabani, kullanici, sifre, tls: 'gerekli' | 'dogrula' | 'tercih' | 'kapali' });
 *   const r = await b.sorgu('select 1 as a; select now()');   // r.sonuclar[0].satirlar → [['1']]
 *   await b.kopyaYaz('COPY t (a, b) FROM STDIN', veri);        // veri: yazı, Buffer ya da bunların dizisi
 *   await b.kapat();
 *
 * Parola hiçbir yere yazılmaz, günlüğe düşmez; bağlantı kurulduktan sonra bellekte tutulmaz.
 */
const net = require('net');
const tls = require('tls');
const crypto = require('crypto');

const PROTOKOL = 196608;        // 3.0
const SSL_ISTEK = 80877103;
const PARCA = 1 << 16;          // COPY verisi bu boyutta parçalarla gönderilir

class PgHata extends Error {
  constructor(alan, neyapilirken) {
    super((alan && alan.M) || 'PostgreSQL hatası');
    this.name = 'PgHata';
    const a = alan || {};
    this.kod = a.C || '';            // SQLSTATE
    this.siddet = a.V || a.S || '';
    this.ayrinti = a.D || '';
    this.ipucu = a.H || '';
    this.konum = a.P ? +a.P : null;  // sorgu yazısındaki karakter konumu
    this.nerede = a.W || '';
    this.sema = a.s || ''; this.tablo = a.t || ''; this.sutun = a.c || ''; this.kisit = a.n || '';
    if (neyapilirken) this.islem = neyapilirken;
  }
}
class PgBaglantiHatasi extends Error {
  constructor(mesaj, kod) { super(mesaj); this.name = 'PgBaglantiHatasi'; this.kod = kod || 'BAGLANTI'; }
}

/* ---- ileti kurma ---- */
function cstr(s) { return Buffer.concat([Buffer.from(String(s), 'utf8'), Buffer.from([0])]); }
function ileti(tip, govde) {
  const g = govde || Buffer.alloc(0), b = Buffer.allocUnsafe(5 + g.length);
  b.write(tip, 0, 1, 'latin1'); b.writeInt32BE(4 + g.length, 1); g.copy(b, 5);
  return b;
}
function baslangic(par) {
  const p = [Buffer.allocUnsafe(4)];
  p[0].writeInt32BE(PROTOKOL, 0);
  Object.keys(par).forEach((k) => { p.push(cstr(k), cstr(par[k])); });
  p.push(Buffer.from([0]));
  const g = Buffer.concat(p), b = Buffer.allocUnsafe(4 + g.length);
  b.writeInt32BE(4 + g.length, 0); g.copy(b, 4);
  return b;
}
function alanlar(g) {   // ErrorResponse / NoticeResponse: (kod baytı, yazı\0)… \0
  const o = {}; let i = 0;
  while (i < g.length && g[i] !== 0) { const k = String.fromCharCode(g[i]); let j = g.indexOf(0, i + 1); if (j < 0) j = g.length; o[k] = g.toString('utf8', i + 1, j); i = j + 1; }
  return o;
}

/* ---- SCRAM-SHA-256 (RFC 5802 / 7677); kanal bağlama kullanılmaz ---- */
function hmac(anahtar, veri) { return crypto.createHmac('sha256', anahtar).update(veri).digest(); }
function scramBasla() {
  const nonce = crypto.randomBytes(18).toString('base64');
  return { nonce, ilk: 'n=*,r=' + nonce };   // kullanıcı adı başlangıç iletisinden alınır; burada yer tutucu
}
function scramSurdur(durum, sunucuIlk, sifre) {
  const m = {}; sunucuIlk.split(',').forEach((x) => { m[x.charAt(0)] = x.slice(2); });
  if (!m.r || !m.s || !m.i || m.r.indexOf(durum.nonce) !== 0) throw new PgBaglantiHatasi('Sunucunun kimlik doğrulama yanıtı geçersiz (SCRAM)', 'SCRAM');
  const it = parseInt(m.i, 10);
  if (!(it >= 1 && it <= 10000000)) throw new PgBaglantiHatasi('Sunucunun kimlik doğrulama yanıtı geçersiz (SCRAM yineleme sayısı)', 'SCRAM');
  const tuzlu = crypto.pbkdf2Sync(Buffer.from(String(sifre).normalize('NFKC'), 'utf8'), Buffer.from(m.s, 'base64'), it, 32, 'sha256');
  const istemciAnahtar = hmac(tuzlu, 'Client Key'), sakli = crypto.createHash('sha256').update(istemciAnahtar).digest();
  const sonsuz = 'c=biws,r=' + m.r, kanit = durum.ilk + ',' + sunucuIlk + ',' + sonsuz;
  const imza = hmac(sakli, kanit), p = Buffer.allocUnsafe(32);
  for (let i = 0; i < 32; i++) p[i] = istemciAnahtar[i] ^ imza[i];
  durum.sunucuImza = hmac(hmac(tuzlu, 'Server Key'), kanit).toString('base64');
  return sonsuz + ',p=' + p.toString('base64');
}

class Baglanti {
  constructor(soket, bilgi) {
    this.soket = soket;
    this.parametreler = bilgi.parametreler;   // server_version, server_encoding, …
    this.tls = bilgi.tls;
    this.durum = bilgi.durum;                 // 'I' boşta · 'T' işlem içinde · 'E' hatalı işlem
    this.kapali = false;
    this._tampon = bilgi.artan || Buffer.alloc(0);
    this._is = null;                          // o anki işin ileti alıcısı
    this._sira = Promise.resolve();
    this.bildirimler = [];                    // NoticeResponse (son 50)
    soket.on('data', (d) => this._veri(d));
    soket.on('error', (e) => this._koptu(new PgBaglantiHatasi('Sunucuyla bağlantı kesildi: ' + e.message, e.code)));
    soket.on('close', () => this._koptu(new PgBaglantiHatasi('Sunucu bağlantıyı kapattı', 'KAPANDI')));
  }
  _koptu(h) { if (this.kapali) return; this.kapali = true; const is = this._is; this._is = null; if (is) is.red(h); }
  _veri(d) {
    this._tampon = this._tampon.length ? Buffer.concat([this._tampon, d]) : d;
    let b = this._tampon, i = 0;
    while (b.length - i >= 5) {
      const n = b.readInt32BE(i + 1);
      if (b.length - i < 1 + n) break;
      const tip = String.fromCharCode(b[i]), g = b.subarray(i + 5, i + 1 + n);
      i += 1 + n;
      try { this._ileti(tip, g); } catch (e) { const is = this._is; this._is = null; if (is) is.red(e); }
    }
    this._tampon = i ? b.subarray(i) : b;
  }
  _ileti(tip, g) {
    if (tip === 'N') { this.bildirimler.push(alanlar(g)); if (this.bildirimler.length > 50) this.bildirimler.shift(); return; }
    if (tip === 'S') { const j = g.indexOf(0); this.parametreler[g.toString('utf8', 0, j)] = g.toString('utf8', j + 1, g.length - 1); return; }
    if (tip === 'A') return;   // LISTEN / NOTIFY kullanılmıyor
    if (this._is) this._is.al(tip, g);
  }
  _yaz(b) { return new Promise((tamam, red) => { if (this.kapali) return red(new PgBaglantiHatasi('Bağlantı kapalı', 'KAPALI')); this.soket.write(b, (e) => (e ? red(e) : tamam())); }); }
  // işler sırayla yürür: bir iş bitmeden öbürü başlamaz
  _sirala(fn) { const s = this._sira.then(fn, fn); this._sira = s.then(() => {}, () => {}); return s; }

  /** Basit sorgu. Yazıda birden çok komut olabilir; ilk hatada kalanı çalışmaz ve hata fırlatılır (işlem içindeyse işlem hatalı kalır).
   *  → { sonuclar: [{ alanlar: [{ ad, oid }], satirlar: [[yazı | null]], komut, n }] } */
  sorgu(sql) {
    return this._sirala(() => new Promise((tamam, red) => {
      if (this.kapali) return red(new PgBaglantiHatasi('Bağlantı kapalı', 'KAPALI'));
      const sonuclar = []; let su = null, hata = null;
      const yeni = () => { su = { alanlar: [], satirlar: [], komut: '', n: 0 }; };
      this._is = {
        red: red,
        al: (tip, g) => {
          if (tip === 'T') {
            yeni(); const n = g.readInt16BE(0); let i = 2;
            for (let k = 0; k < n; k++) { const j = g.indexOf(0, i); su.alanlar.push({ ad: g.toString('utf8', i, j), oid: g.readInt32BE(j + 7) }); i = j + 19; }
          } else if (tip === 'D') {
            if (!su) yeni();
            const n = g.readInt16BE(0), r = new Array(n); let i = 2;
            for (let k = 0; k < n; k++) { const u = g.readInt32BE(i); i += 4; if (u < 0) r[k] = null; else { r[k] = g.toString('utf8', i, i + u); i += u; } }
            su.satirlar.push(r);
          } else if (tip === 'C') {
            if (!su) yeni();
            su.komut = g.toString('utf8', 0, g.length - 1);
            const m = /(\d+)$/.exec(su.komut); su.n = m ? +m[1] : 0;
            sonuclar.push(su); su = null;
          } else if (tip === 'I') { sonuclar.push({ alanlar: [], satirlar: [], komut: '', n: 0 }); su = null;
          } else if (tip === 'E') { hata = new PgHata(alanlar(g), 'sorgu');
          } else if (tip === 'G' || tip === 'W') {   // COPY FROM STDIN beklenmiyordu: kopyaYaz kullanılmalı
            this.soket.write(ileti('f', cstr('COPY FROM STDIN için kopyaYaz kullanılmalı')));
          } else if (tip === 'H' || tip === 'd' || tip === 'c') { /* COPY TO STDOUT: kopyaOku kullanılmalı; veriyi yok say */
          } else if (tip === 'Z') {
            this.durum = String.fromCharCode(g[0]); this._is = null;
            if (hata) { hata.sonuclar = sonuclar; red(hata); } else tamam({ sonuclar: sonuclar });
          }
        }
      };
      this.soket.write(ileti('Q', cstr(sql)));
    }));
  }
  /** Tek sonuçlu sorgu kısaltması → { alanlar, satirlar, komut, n } (son sonucu verir) */
  tek(sql) { return this.sorgu(sql).then((r) => r.sonuclar[r.sonuclar.length - 1] || { alanlar: [], satirlar: [], komut: '', n: 0 }); }

  /** COPY … FROM STDIN. veri: yazı | Buffer | (yazı | Buffer) dizisi. → { komut, n } */
  kopyaYaz(sql, veri) {
    return this._sirala(() => new Promise((tamam, red) => {
      if (this.kapali) return red(new PgBaglantiHatasi('Bağlantı kapalı', 'KAPALI'));
      let hata = null, komut = '', basladi = false, bitti = false;
      const parcalar = Array.isArray(veri) ? veri : [veri];
      const gonder = async () => {
        try {
          for (let p = 0; p < parcalar.length && !hata; p++) {
            const b = Buffer.isBuffer(parcalar[p]) ? parcalar[p] : Buffer.from(String(parcalar[p]), 'utf8');
            for (let i = 0; i < b.length && !hata; i += PARCA) await this._yaz(ileti('d', b.subarray(i, Math.min(b.length, i + PARCA))));
          }
          await this._yaz(ileti('c'));
        } catch (e) { if (!bitti) { bitti = true; this._is = null; red(e); } }
      };
      this._is = {
        red: (e) => { bitti = true; red(e); },
        al: (tip, g) => {
          if (tip === 'G') { basladi = true; gonder();
          } else if (tip === 'C') { komut = g.toString('utf8', 0, g.length - 1);
          } else if (tip === 'E') { hata = new PgHata(alanlar(g), 'COPY');
          } else if (tip === 'Z') {
            this.durum = String.fromCharCode(g[0]); this._is = null; bitti = true;
            if (hata) return red(hata);
            if (!basladi) return red(new PgBaglantiHatasi('Komut COPY … FROM STDIN değil', 'COPY'));
            const m = /(\d+)$/.exec(komut); tamam({ komut: komut, n: m ? +m[1] : 0 });
          }
        }
      };
      this.soket.write(ileti('Q', cstr(sql)));
    }));
  }
  /** COPY … TO STDOUT → Buffer (bütün veri) */
  kopyaOku(sql) {
    return this._sirala(() => new Promise((tamam, red) => {
      if (this.kapali) return red(new PgBaglantiHatasi('Bağlantı kapalı', 'KAPALI'));
      const p = []; let hata = null;
      this._is = {
        red: red,
        al: (tip, g) => {
          if (tip === 'd') p.push(Buffer.from(g));
          else if (tip === 'E') hata = new PgHata(alanlar(g), 'COPY');
          else if (tip === 'Z') { this.durum = String.fromCharCode(g[0]); this._is = null; if (hata) red(hata); else tamam(Buffer.concat(p)); }
        }
      };
      this.soket.write(ileti('Q', cstr(sql)));
    }));
  }
  kapat() {
    if (this.kapali) return Promise.resolve();
    return this._sirala(() => new Promise((tamam) => {
      this.kapali = true;
      this.soket.once('close', () => tamam());
      try { this.soket.end(ileti('X')); } catch (e) { tamam(); }
      setTimeout(() => { try { this.soket.destroy(); } catch (e) { /* kapalı */ } tamam(); }, 1500).unref();
    }));
  }
}

/** Bağlantı kurar. o: { sunucu, port (5432), veritabani, kullanici, sifre, tls ('gerekli'), zamanAsimi (10000 ms), uygulama, ca }
 *  tls: 'kapali' şifresiz · 'tercih' sunucu destekliyorsa şifreli · 'gerekli' şifreli olmazsa bağlanmaz (sertifika doğrulanmaz)
 *       'dogrula' şifreli ve sunucu sertifikası doğrulanır (ca verilirse o kök sertifikayla) */
function baglan(o) {
  o = o || {};
  const sunucu = String(o.sunucu || '').trim(), port = +o.port || 5432, kip = o.tls || 'gerekli', sure = +o.zamanAsimi || 10000;
  const kullanici = String(o.kullanici || '').trim(), veritabani = String(o.veritabani || '').trim() || kullanici;
  if (!sunucu) return Promise.reject(new PgBaglantiHatasi('Sunucu adresi boş', 'AYAR'));
  if (!kullanici) return Promise.reject(new PgBaglantiHatasi('Kullanıcı adı boş', 'AYAR'));
  if (['kapali', 'tercih', 'gerekli', 'dogrula'].indexOf(kip) < 0) return Promise.reject(new PgBaglantiHatasi('TLS seçeneği tanınmıyor: ' + kip, 'AYAR'));
  return new Promise((tamam, red) => {
    let soket = net.connect({ host: sunucu, port: port }), bitti = false, tampon = Buffer.alloc(0), sifreli = false, asama = 'baglaniyor', scram = null;
    const par = {};
    const son = (e, v) => { if (bitti) return; bitti = true; clearTimeout(zaman); if (e) { try { soket.destroy(); } catch (x) { /* kapalı */ } red(e); } else tamam(v); };
    const zaman = setTimeout(() => son(new PgBaglantiHatasi('Sunucu ' + (sure / 1000) + ' saniyede yanıt vermedi (' + sunucu + ':' + port + ')', 'ZAMAN')), sure);
    const hataCevir = (e) => {
      const k = e && e.code;
      if (k === 'ECONNREFUSED') return new PgBaglantiHatasi('Sunucu bağlantıyı kabul etmedi (' + sunucu + ':' + port + '). Adres ve port doğru mu, PostgreSQL çalışıyor mu?', k);
      if (k === 'ENOTFOUND' || k === 'EAI_AGAIN') return new PgBaglantiHatasi('Sunucu adı bulunamadı: ' + sunucu, k);
      if (k === 'ETIMEDOUT' || k === 'EHOSTUNREACH' || k === 'ENETUNREACH') return new PgBaglantiHatasi('Sunucuya ulaşılamıyor (' + sunucu + ':' + port + '). Ağ ya da güvenlik duvarı engelliyor olabilir.', k);
      if (k === 'DEPTH_ZERO_SELF_SIGNED_CERT' || k === 'SELF_SIGNED_CERT_IN_CHAIN' || k === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE' || k === 'CERT_HAS_EXPIRED' || k === 'ERR_TLS_CERT_ALTNAME_INVALID' || k === 'UNABLE_TO_GET_ISSUER_CERT_LOCALLY')
        return new PgBaglantiHatasi('Sunucunun sertifikası doğrulanamadı (' + k + '). Kurumun kök sertifikası gerekir ya da “şifreli (sertifika doğrulanmaz)” seçilir.', k);
      return e instanceof PgBaglantiHatasi || e instanceof PgHata ? e : new PgBaglantiHatasi('Bağlantı kurulamadı: ' + (e && e.message || e), k);
    };
    const baslangicGonder = () => {
      asama = 'kimlik';
      soket.write(baslangic({ user: kullanici, database: veritabani, client_encoding: 'UTF8', application_name: String(o.uygulama || 'Donor Takip'), DateStyle: 'ISO', TimeZone: 'UTC', standard_conforming_strings: 'on' }));
    };
    const ileriIlet = (tip, g) => {
      if (tip === 'E') return son(new PgHata(alanlar(g), 'bağlantı'));
      if (tip === 'N') return;
      if (tip === 'S') { const j = g.indexOf(0); par[g.toString('utf8', 0, j)] = g.toString('utf8', j + 1, g.length - 1); return; }
      if (tip === 'K') return;
      if (tip === 'R') {
        const kod = g.readInt32BE(0);
        if (kod === 0) return;
        if (kod === 3) { if (!sifreli && kip !== 'kapali') return son(new PgBaglantiHatasi('Sunucu parolayı şifresiz bağlantıda düz yazı istiyor; bağlantı kurulmadı', 'PAROLA')); soket.write(ileti('p', cstr(o.sifre == null ? '' : o.sifre))); return; }
        if (kod === 5) {
          const ic = crypto.createHash('md5').update(String(o.sifre == null ? '' : o.sifre) + kullanici, 'utf8').digest('hex');
          soket.write(ileti('p', cstr('md5' + crypto.createHash('md5').update(Buffer.concat([Buffer.from(ic, 'latin1'), g.subarray(4, 8)])).digest('hex')))); return;
        }
        if (kod === 10) {
          const mek = g.toString('utf8', 4).split('\0').filter(Boolean);
          if (mek.indexOf('SCRAM-SHA-256') < 0) return son(new PgBaglantiHatasi('Sunucunun kimlik doğrulama yöntemi desteklenmiyor: ' + mek.join(', '), 'KIMLIK'));
          scram = scramBasla();
          const ilk = Buffer.from('n,,' + scram.ilk, 'utf8'), u = Buffer.allocUnsafe(4); u.writeInt32BE(ilk.length, 0);
          soket.write(ileti('p', Buffer.concat([cstr('SCRAM-SHA-256'), u, ilk]))); return;
        }
        if (kod === 11) { try { soket.write(ileti('p', Buffer.from(scramSurdur(scram, g.toString('utf8', 4), o.sifre == null ? '' : o.sifre), 'utf8'))); } catch (e) { son(e); } return; }
        if (kod === 12) { const m = /(?:^|,)v=([^,]+)/.exec(g.toString('utf8', 4)); if (!m || m[1] !== scram.sunucuImza) son(new PgBaglantiHatasi('Sunucu kimliğini kanıtlayamadı (SCRAM imzası tutmuyor)', 'SCRAM')); return; }
        return son(new PgBaglantiHatasi('Sunucunun kimlik doğrulama yöntemi desteklenmiyor (kod ' + kod + ')', 'KIMLIK'));
      }
      if (tip === 'Z') {
        soket.removeAllListeners('data'); soket.removeAllListeners('error'); soket.removeAllListeners('close');
        son(null, { durum: String.fromCharCode(g[0]) });
      }
    };
    let sonuc = null;
    const veri = (d) => {
      tampon = tampon.length ? Buffer.concat([tampon, d]) : d;
      if (asama === 'ssl') {
        if (!tampon.length) return;
        const yanit = String.fromCharCode(tampon[0]); tampon = tampon.subarray(1);
        if (yanit === 'S') {
          if (tampon.length) return son(new PgBaglantiHatasi('TLS başlamadan veri geldi; bağlantı güvenli değil', 'TLS'));   // araya girme koruması (CVE-2021-23222 benzeri)
          soket.removeAllListeners('data');
          const ham = soket;
          const ayar = { socket: ham, rejectUnauthorized: kip === 'dogrula' };
          if (kip === 'dogrula') { if (!net.isIP(sunucu)) ayar.servername = sunucu; if (o.ca) ayar.ca = o.ca; }
          soket = tls.connect(ayar, () => { sifreli = true; baslangicGonder(); });
          soket.on('data', veri); soket.on('error', (e) => son(hataCevir(e))); soket.on('close', () => son(new PgBaglantiHatasi('Sunucu bağlantıyı kapattı', 'KAPANDI')));
          return;
        }
        if (yanit === 'N') {
          if (kip === 'gerekli' || kip === 'dogrula') return son(new PgBaglantiHatasi('Sunucuda şifreli bağlantı (TLS) kapalı. BT sunucuda ssl = on yapmalı; ya da bağlantı “şifresiz” seçilerek kurulur (yalnız güvenli iç ağda).', 'TLS_YOK'));
          return baslangicGonder();
        }
        return son(new PgBaglantiHatasi('Sunucu PostgreSQL gibi yanıt vermedi (TLS isteğine “' + yanit + '”)', 'PROTOKOL'));
      }
      let i = 0;
      while (!bitti && tampon.length - i >= 5) {
        const n = tampon.readInt32BE(i + 1);
        if (n < 4 || n > (1 << 30)) return son(new PgBaglantiHatasi('Sunucu PostgreSQL gibi yanıt vermedi', 'PROTOKOL'));
        if (tampon.length - i < 1 + n) break;
        const tip = String.fromCharCode(tampon[i]), g = tampon.subarray(i + 5, i + 1 + n);
        i += 1 + n;
        if (tip === 'Z') { sonuc = { artan: Buffer.from(tampon.subarray(i)) }; }
        ileriIlet(tip, g);
      }
      tampon = i ? tampon.subarray(i) : tampon;
    };
    soket.on('data', veri);
    soket.on('error', (e) => son(hataCevir(e)));
    soket.on('close', () => son(new PgBaglantiHatasi('Sunucu bağlantıyı kapattı' + (asama === 'kimlik' ? ' (kullanıcı, parola ya da pg_hba.conf izinleri)' : ''), 'KAPANDI')));
    soket.on('connect', () => {
      soket.setNoDelay(true); soket.setKeepAlive(true, 30000);
      if (kip === 'kapali') return baslangicGonder();
      asama = 'ssl';
      const b = Buffer.allocUnsafe(8); b.writeInt32BE(8, 0); b.writeInt32BE(SSL_ISTEK, 4); soket.write(b);
    });
    // son(null, …) çağrıldığında Baglanti nesnesi kurulur
    const tamam0 = tamam;
    tamam = (v) => tamam0(new Baglanti(soket, { parametreler: par, tls: sifreli, durum: v.durum, artan: sonuc ? sonuc.artan : null }));
  });
}

/* ---- SQL yazısı yardımcıları (basit sorgu protokolünde değerler yazının içine konur) ---- */
/** metin değişmezi: standard_conforming_strings = on varsayılır (PostgreSQL 9.1’den beri varsayılan; bağlantıda da açılır) */
function deger(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') { if (!isFinite(v)) throw new Error('Sayı sonlu değil'); return String(v); }
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  const s = String(v);
  if (s.indexOf('\0') >= 0) throw new Error('Metinde sıfır baytı olamaz');
  return "'" + s.replace(/'/g, "''") + "'";
}
/** tanımlayıcı (şema, tablo, sütun adı) */
function ad(s) { const t = String(s); if (!t || t.indexOf('\0') >= 0) throw new Error('Geçersiz ad'); return '"' + t.replace(/"/g, '""') + '"'; }

/* ---------------- sayfa köprüsü ----------------
 * Programın sayfası veritabanına tek bir bağlantı üzerinden ulaşır; köprü o bağlantıyı tutar. Yanıt bir zarftır ki hatanın alanları
 * (SQLSTATE, ayrıntı, ipucu) süreçler arasında kaybolmasın: { ok: true, sonuc } ya da { ok: false, hata: { mesaj, kod, baglanti, … } }.
 *   const cagir = kopru({ uygulama: () => 'Donor Takip 1.0.77' });   await cagir('baglan', { sunucu, port, veritabani, kullanici, sifre, tls })
 *   işlemler: baglan · kapat · durum · sorgu { sql } · kopyaYaz { sql, veri } · kopyaOku { sql }   ·   cagir.kapat(): bağlantıyı bırakır
 *   'mesaj:' ön ekli işlemler (js/mesaj-ekran.js) ikinci bir bağlantıdadır: mesajların eşitlenmesi, ana bağlantıda süren çok adımlı okuma ya da
 *   yazma işleminin arasına girmez. cagir.kapat() ikisini de bırakır.
 *   o.metin: kopyaOku sonucu bayt yerine yazı döner (sınama köprüsü için) */
function kopru(o) {
  o = o || {};
  const ana = tekKopru(o), ad = () => (typeof o.uygulama === 'function' ? o.uygulama() : o.uygulama) || 'Donor Takip';
  let mesaj = null;
  const cagir = (islem, veri) => {
    const s = String(islem == null ? '' : islem);
    if (!s.startsWith('mesaj:')) return ana(islem, veri);
    mesaj = mesaj || tekKopru(Object.assign({}, o, { uygulama: () => ad() + ' mesaj' }));
    return mesaj(s.slice(6), veri);
  };
  cagir.kapat = async () => { await ana.kapat(); if (mesaj) await mesaj.kapat(); };
  return cagir;
}
function tekKopru(o) {
  let bag = null;
  const S = (v) => (v == null ? '' : String(v));
  const hataZarfi = (e) => {
    const h = { mesaj: (e && e.message) || String(e), baglanti: e instanceof PgBaglantiHatasi };
    ['kod', 'siddet', 'ayrinti', 'ipucu', 'konum', 'nerede', 'sema', 'tablo', 'sutun', 'kisit', 'islem'].forEach((k) => { if (e && e[k] != null) h[k] = e[k]; });
    return h;
  };
  const kapat = async () => { const b = bag; bag = null; if (b) { try { await b.kapat(); } catch (e) { /* zaten kapalı */ } } };
  const cagir = async (islem, veri) => {
    try {
      veri = veri || {};
      if (islem === 'baglan') {
        await kapat();
        bag = await baglan({ sunucu: S(veri.sunucu), port: +veri.port || 5432, veritabani: S(veri.veritabani), kullanici: S(veri.kullanici), sifre: S(veri.sifre), tls: S(veri.tls) || 'gerekli', ca: o.ca, zamanAsimi: o.zamanAsimi,
          uygulama: typeof o.uygulama === 'function' ? o.uygulama() : o.uygulama });
        return { ok: true, sonuc: { tls: bag.tls, surum: S(bag.parametreler.server_version), veritabani: S(veri.veritabani), kullanici: S(veri.kullanici) } };
      }
      if (islem === 'kapat') { await kapat(); return { ok: true, sonuc: null }; }
      if (islem === 'durum') return { ok: true, sonuc: { bagli: !!(bag && !bag.kapali), tls: !!(bag && bag.tls) } };
      if (!bag || bag.kapali) throw new PgBaglantiHatasi('Veritabanına bağlı değil: PostgreSQL sayfasından yeniden bağlanın', 'KAPALI');
      if (islem === 'sorgu') return { ok: true, sonuc: await bag.sorgu(S(veri.sql)) };
      if (islem === 'kopyaYaz') return { ok: true, sonuc: await bag.kopyaYaz(S(veri.sql), Array.isArray(veri.veri) ? veri.veri.map(S) : S(veri.veri)) };
      if (islem === 'kopyaOku') { const b = await bag.kopyaOku(S(veri.sql)); return { ok: true, sonuc: o.metin ? b.toString('utf8') : new Uint8Array(b.buffer, b.byteOffset, b.byteLength) }; }
      throw new Error('Bilinmeyen işlem: ' + S(islem));
    } catch (e) {
      // sorgu hatası olağandır (yetki, çakışma, denetim): sayfaya döner; kopan bağlantı bırakılır
      if (bag && bag.kapali) bag = null;
      return { ok: false, hata: hataZarfi(e) };
    }
  };
  cagir.kapat = kapat;
  return cagir;
}

module.exports = { baglan, deger, ad, kopru, PgHata, PgBaglantiHatasi };
