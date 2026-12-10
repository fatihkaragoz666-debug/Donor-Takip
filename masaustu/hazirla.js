'use strict';
/*
 * Derlemeden önce: telefon uygulamasının sayfaları (app/src/main/assets/www) buraya kopyalanır; böylece bilgisayar
 * sürümü her zaman telefondakiyle aynı sayfaları kullanır. Ekran görüntüsü okuma için Türkçe ve İngilizce
 * dil verileri ocr-veri klasörüne alınır.
 */
const fs = require('fs');
const path = require('path');

const kok = __dirname;
const kaynak = path.join(kok, '..', 'app', 'src', 'main', 'assets', 'www');
const hedef = path.join(kok, 'www');
fs.rmSync(hedef, { recursive: true, force: true });
fs.cpSync(kaynak, hedef, { recursive: true });
console.log('Sayfalar kopyalandı:', fs.readdirSync(path.join(hedef, 'js')).length, 'js dosyası');

function bul(dizin, ad, liste) {
  liste = liste || [];
  let ogeler = [];
  try { ogeler = fs.readdirSync(dizin, { withFileTypes: true }); } catch (e) { return liste; }
  for (const o of ogeler) {
    const p = path.join(dizin, o.name);
    if (o.isDirectory()) bul(p, ad, liste);
    else if (o.name === ad) liste.push(p);
  }
  return liste;
}
const veri = path.join(kok, 'ocr-veri');
fs.rmSync(veri, { recursive: true, force: true });
fs.mkdirSync(veri, { recursive: true });
for (const dil of ['tur', 'eng']) {
  const adaylar = bul(path.join(kok, 'node_modules', '@tesseract.js-data', dil), dil + '.traineddata.gz');
  // LSTM (best_int) verisi tercih edilir
  const sec = adaylar.find((p) => /best_int/.test(p)) || adaylar[0];
  if (!sec) throw new Error(dil + '.traineddata.gz bulunamadı (@tesseract.js-data/' + dil + ')');
  fs.copyFileSync(sec, path.join(veri, dil + '.traineddata.gz'));
  console.log('Dil verisi:', dil, (fs.statSync(sec).size / 1048576).toFixed(1) + ' MB', path.relative(kok, sec));
}
