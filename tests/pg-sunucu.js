'use strict';
/*
 * Testler için geçici PostgreSQL sunucusu. Bilgisayarda kurulu PostgreSQL ikililerini bulur, geçici bir dizinde boş bir küme kurar (initdb),
 * boş bir portta yalnız 127.0.0.1’i dinleyerek başlatır; iş bitince durdurur ve dizini siler. Kurulu bir sunucuya ya da veriye dokunmaz.
 * Linux, Windows ve macOS’ta; GitHub Actions koşucularında (PostgreSQL kurulu gelir) ve yerelde çalışır. Kök (root) kullanıcıyla
 * çalışılıyorsa sunucu “postgres” kullanıcısıyla başlatılır (PostgreSQL kök olarak çalışmaz).
 *
 *   const S = await require('./pg-sunucu').baslat();   // { sunucu, port, kullanici, sifre, veritabani, tls, ca, psql(sql), durdur() }
 *   PostgreSQL bulunamazsa baslat() null döner (test atlanmaz: çağıran hata sayar; DT_PG_YOK=1 ile bilerek atlanabilir).
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const cp = require('child_process');

const WIN = process.platform === 'win32';
const exe = (ad) => (WIN ? ad + '.exe' : ad);
const KOK = !WIN && typeof process.getuid === 'function' && process.getuid() === 0;

function ikiliDizini() {
  const adaylar = [];
  if (process.env.DT_PGBIN) adaylar.push(process.env.DT_PGBIN);
  if (process.env.PGBIN) adaylar.push(process.env.PGBIN);
  try { adaylar.push(cp.execFileSync(exe('pg_config'), ['--bindir'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()); } catch (e) { /* yolda yok */ }
  const tara = (kok, alt) => { try { fs.readdirSync(kok).sort().reverse().forEach((s) => adaylar.push(path.join(kok, s, alt))); } catch (e) { /* yok */ } };
  tara('/usr/lib/postgresql', 'bin'); tara('C:\\Program Files\\PostgreSQL', 'bin'); tara('/opt/homebrew/opt', 'bin'); tara('/usr/local/opt', 'bin'); tara('/Library/PostgreSQL', 'bin');
  (process.env.PATH || '').split(path.delimiter).forEach((d) => adaylar.push(d));
  for (const d of adaylar) { try { if (d && fs.existsSync(path.join(d, exe('initdb'))) && fs.existsSync(path.join(d, exe('pg_ctl')))) return d; } catch (e) { /* geç */ } }
  return null;
}
function bosPort() {
  return new Promise((tamam, red) => { const s = net.createServer(); s.unref(); s.on('error', red); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => tamam(p)); }); });
}
// kök kullanıcıysa komut “postgres” kullanıcısıyla çalışır
function calistir(dosya, arg, secenek) {
  const o = Object.assign({ encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }, secenek || {});
  if (KOK) return cp.execFileSync('runuser', ['-u', 'postgres', '--', dosya].concat(arg), o);
  return cp.execFileSync(dosya, arg, o);
}
function sertifika(dizin) {   // kendinden imzalı sunucu sertifikası (openssl varsa); CN ve SAN = localhost, 127.0.0.1
  try {
    const anahtar = path.join(dizin, 'server.key'), sert = path.join(dizin, 'server.crt');
    cp.execFileSync(exe('openssl'), ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', anahtar, '-out', sert, '-days', '3', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost,IP:127.0.0.1'],
      { stdio: ['ignore', 'ignore', 'ignore'] });
    if (!WIN) fs.chmodSync(anahtar, 0o600);
    return { anahtar, sert, ca: fs.readFileSync(sert, 'utf8') };
  } catch (e) { return null; }
}

async function baslat(o) {
  o = o || {};
  const bin = ikiliDizini();
  if (!bin) return null;
  const kok = fs.mkdtempSync(path.join(os.tmpdir(), 'dtpg-')), veri = path.join(kok, 'veri'), sifre = 'Deneme-' + Math.random().toString(36).slice(2, 10) + '-ğü';
  const pw = path.join(kok, 'pw'); fs.writeFileSync(pw, sifre + '\n');
  fs.chmodSync(kok, 0o755);
  if (KOK) cp.execFileSync('chown', ['-R', 'postgres', kok]);
  const port = await bosPort();
  calistir(path.join(bin, exe('initdb')), ['-D', veri, '-U', 'dt_yonetici', '--pwfile=' + pw, '--auth-host=scram-sha-256', '--auth-local=scram-sha-256', '-E', 'UTF8', '--locale=C', '--no-sync']);
  const tlsDosya = o.tls === false ? null : sertifika(kok);
  if (tlsDosya && KOK) cp.execFileSync('chown', ['-R', 'postgres', kok]);
  // kimlik doğrulama: adı dt_trust olan parolasız, dt_duz düz parolayla, ötekiler saklanan parola türüne göre (SCRAM ya da MD5)
  const hba = ['host all dt_trust 127.0.0.1/32 trust', 'host all dt_duz 127.0.0.1/32 password', 'host all all 127.0.0.1/32 md5', ''].join('\n');
  const ayar = ['', "listen_addresses = '127.0.0.1'", 'port = ' + port, "unix_socket_directories = ''", 'fsync = off', 'synchronous_commit = off', 'full_page_writes = off', 'max_connections = 30', "log_min_messages = warning"]
    .concat(tlsDosya ? ['ssl = on', "ssl_cert_file = '" + tlsDosya.sert.replace(/\\/g, '/') + "'", "ssl_key_file = '" + tlsDosya.anahtar.replace(/\\/g, '/') + "'"] : ['ssl = off']).join('\n') + '\n';
  const yaz = (ad, icerik, ekle) => { const f = path.join(veri, ad); if (KOK) { const g = path.join(kok, ad + '.yeni'); fs.writeFileSync(g, (ekle ? calistir('cat', [f]) : '') + icerik); cp.execFileSync('chown', ['postgres', g]); calistir('cp', [g, f]); } else if (ekle) fs.appendFileSync(f, icerik); else fs.writeFileSync(f, icerik); };
  yaz('pg_hba.conf', hba, false); yaz('postgresql.conf', ayar, true);
  const gunluk = path.join(kok, 'gunluk.txt');
  calistir(path.join(bin, exe('pg_ctl')), ['-D', veri, '-l', gunluk, '-w', '-t', '60', 'start'], { stdio: ['ignore', 'ignore', 'pipe'] });
  let durdu = false;
  const durdur = () => {
    if (durdu) return; durdu = true;
    try { calistir(path.join(bin, exe('pg_ctl')), ['-D', veri, '-m', 'immediate', '-w', '-t', '30', 'stop'], { stdio: ['ignore', 'ignore', 'ignore'] }); } catch (e) { /* zaten durmuş */ }
    try { if (KOK) cp.execFileSync('rm', ['-rf', kok]); else fs.rmSync(kok, { recursive: true, force: true }); } catch (e) { /* silinemedi: geçici dizin */ }
  };
  process.on('exit', durdur);
  const ortam = Object.assign({}, process.env, { PGPASSWORD: sifre, PGCLIENTENCODING: 'UTF8' });
  // psql ile dosya ya da komut çalıştırır (paketin BT’de çalışacağı yol): { kod, cikti, hata }
  const psql = (arg, vt) => { const r = cp.spawnSync(path.join(bin, exe('psql')), ['-h', '127.0.0.1', '-p', String(port), '-U', 'dt_yonetici', '-d', vt || 'postgres', '-X', '-q', '-v', 'ON_ERROR_STOP=1'].concat(arg), { encoding: 'utf8', env: ortam, maxBuffer: 1 << 28 }); return { kod: r.status, cikti: r.stdout || '', hata: r.stderr || '' }; };
  return { bin, kok, sunucu: '127.0.0.1', port, kullanici: 'dt_yonetici', sifre, veritabani: 'postgres', tls: !!tlsDosya, ca: tlsDosya ? tlsDosya.ca : null, gunluk, psql, durdur,
    surum: calistir(path.join(bin, exe('postgres')), ['--version']).trim() };
}
module.exports = { baslat, ikiliDizini };
