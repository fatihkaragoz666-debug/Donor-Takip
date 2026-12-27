/* Hesap öz-testi (js/denetim.js · VD.ozTest) — uygulamadaki “Hesap Doğrulama” sayfasının aynısı, Node’da.
 * Uydurma veriyle aşı ve son izlem tarihleri, donör durumu, donör numarası, donör geçmişi, kontrol notları, harcama, mesai,
 * tarih / biçim ve SHA-256 hesapları çalıştırılır; beklenen değerler yazılı kurallardan elle çıkarılmıştır.
 * Biri bile tutmazsa çıkış kodu 1 olur: telefon (apk.yml) ve bilgisayar sürümü yayımlanmaz.
 * Uygulamadaki gibi rapor.js de yüklenir (para ve yüzde biçimi denetimleri onu ister).
 * Çalıştırma: node tests/oztest.test.js
 */
'use strict';
var path = require('path');
global.window = global;
var W = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'www', 'js');
['defaults', 'logic', 'tckn', 'xlsx-io', 'xlsx-tablo', 'harcama', 'yemekkart', 'eslesme', 'mesai', 'veri-al', 'pdf-text', 'pdf-rapor', 'rapor', 'denetim']
  .forEach(function (f) { require(path.join(W, f + '.js')); });

var r = global.VD.ozTest(), gruplar = {}, kalan = r.sonuc.filter(function (s) { return !s.ok; });
r.sonuc.forEach(function (s) { gruplar[s.grup] = gruplar[s.grup] || [0, 0]; gruplar[s.grup][s.ok ? 0 : 1]++; });
Object.keys(gruplar).forEach(function (g) {
  console.log('  ' + (gruplar[g][1] ? '✗ ' : '✓ ') + g + ': ' + gruplar[g][0] + ' / ' + (gruplar[g][0] + gruplar[g][1]));
});
kalan.forEach(function (s) {
  console.log('    ✗ ' + s.grup + ' · ' + s.ad + ' — beklenen ' + JSON.stringify(s.beklenen) + ', bulunan ' + JSON.stringify(s.bulunan));
});
var gecen = r.sonuc.length - kalan.length;
console.log('Hesap öz-testi (VD.ozTest): ' + gecen + ' / ' + r.sonuc.length + ' geçti, ' + Object.keys(gruplar).length + ' grup');
if (!r.sonuc.length || kalan.length) process.exit(1);
