#!/usr/bin/env node
/* Donör Takip yedek dosyasının bütünlük özetini doğrular (BT ve validasyon için; uygulamaya bağlı değildir, yalnız Node.js gerekir).
 *
 *   node araclar/yedek-dogrula.js DonorTakip_yedek_YYYYAAGG_SSDD.json
 *
 * Yedek dosyası (1.0.102 ve sonrası) "_butunluk" alanında her veri kümesinin kayıt sayısını ve SHA-256 özetini taşır.
 * Özet, kümenin JSON.stringify metninin (alan sırası dosyadaki gibi, boşluksuz) UTF-8 baytları üzerinden hesaplanır.
 * Araç her kümeyi yeniden sayar ve özetler; tutmayan, eksik ya da fazla küme varsa çıkış kodu 1’dir.
 * Web sistemine aktarılan veri aynı biçimde dışa verilip bu araçla karşılaştırılırsa göçün kayıpsız olduğu kanıtlanır.
 * Ekrana yalnız küme adları, sayılar ve özetler yazılır; kişisel veri yazılmaz.
 */
'use strict';
var crypto = require('crypto');
var SEMA = 'donortakip-yedek/1';

function sayi(v) { return Array.isArray(v) ? v.length : v && typeof v === 'object' ? Object.keys(v).length : v == null ? 0 : 1; }
function ozet(v) { return crypto.createHash('sha256').update(JSON.stringify(v), 'utf8').digest('hex'); }

// metin: yedek dosyasının içeriği. Dönüş: { ok, var, hatalar, kumeler: { ad: { sayi, sha256, tutuyor } } }
function dogrula(metin) {
  var p = JSON.parse(metin), b = p && p._butunluk, H = [], K = {};
  if (!b) return { ok: false, var: false, hatalar: ['Dosyada bütünlük özeti (_butunluk) yok: 1.0.102’den önce alınmış yedek'], kumeler: K };
  if (b.sema !== SEMA || !b.kumeler) return { ok: false, var: true, hatalar: ['Bütünlük özeti tanınmadı: ' + b.sema], kumeler: K };
  Object.keys(b.kumeler).forEach(function (k) {
    var x = b.kumeler[k];
    if (!(k in p)) { H.push(k + ': dosyada yok'); K[k] = { sayi: null, sha256: null, tutuyor: false }; return; }
    var n = sayi(p[k]), h = ozet(p[k]), t = n === x.sayi && h === x.sha256;
    K[k] = { sayi: n, sha256: h, tutuyor: t };
    if (n !== x.sayi) H.push(k + ': kayıt sayısı ' + n + ', beklenen ' + x.sayi);
    else if (h !== x.sha256) H.push(k + ': içerik değişmiş (SHA-256 tutmuyor)');
  });
  Object.keys(p).forEach(function (k) { if (k !== '_butunluk' && !(k in b.kumeler)) H.push(k + ': özette olmayan veri'); });
  return { ok: !H.length, var: true, hatalar: H, kumeler: K, uygulama: b.uygulama, olusturma: b.olusturma };
}

if (require.main === module) {
  var fs = require('fs'), yol = process.argv[2];
  if (!yol) { console.error('Kullanım: node araclar/yedek-dogrula.js <yedek.json>'); process.exit(2); }
  var metin = fs.readFileSync(yol, 'utf8'), r = dogrula(metin);
  console.log('Dosya     : ' + yol);
  console.log('Dosya SHA-256: ' + crypto.createHash('sha256').update(fs.readFileSync(yol)).digest('hex'));
  if (r.var) console.log('Uygulama  : ' + (r.uygulama || '–') + ' · oluşturma ' + (r.olusturma || '–'));
  Object.keys(r.kumeler).forEach(function (k) { var x = r.kumeler[k]; console.log((x.tutuyor ? '  ✓ ' : '  ✗ ') + k + ' · ' + x.sayi + ' kayıt · ' + x.sha256); });
  r.hatalar.forEach(function (x) { console.log('  HATA: ' + x); });
  console.log(r.ok ? 'SONUÇ: bütünlük özeti tutuyor' : 'SONUÇ: bütünlük özeti TUTMUYOR');
  process.exit(r.ok ? 0 : 1);
}
module.exports = { dogrula: dogrula, SEMA: SEMA };
