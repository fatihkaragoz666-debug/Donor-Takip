'use strict';
/*
 * Ekran görüntüsünden yazı okuma (telefondaki ML Kit'in bilgisayar karşılığı): Tesseract, programın içinde çalışır,
 * internet gerekmez. Sonuç telefondakiyle aynı biçimde verilir:
 * { ad, zaman, w, h, satirlar: [{ t, x, y, w, h, e: [{ t, x, y, w, h }] }] }  (e: satırdaki kelimeler)
 */
const path = require('path');
const fs = require('fs');
const http = require('http');
const { nativeImage } = require('electron');

let isciP = null, sonIsciHatasi = '';
/*
 * Dil verileri programın içinden, yalnızca bu bilgisayarda açılan geçici bir adresten (127.0.0.1) okunur:
 * Tesseract Electron içinde dosya yolunu adres sanabildiği için iki durumda da çalışan yol budur.
 * Veriler yüklenince adres kapatılır.
 */
function veriSunucusu() {
  return new Promise((res, rej) => {
    const kok = path.join(__dirname, 'ocr-veri');
    const s = http.createServer((q, r) => {
      const ad = decodeURIComponent(String(q.url || '').split('?')[0]).replace(/^\/+/, '');
      if (!/^[a-z_]+\.traineddata(\.gz)?$/.test(ad)) { r.writeHead(404); r.end(); return; }
      fs.readFile(path.join(kok, ad), (e, d) => {
        if (e) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': d.length });
        r.end(d);
      });
    });
    s.on('error', rej);
    s.listen(0, '127.0.0.1', () => res({ adres: 'http://127.0.0.1:' + s.address().port, kapat: () => { try { s.close(); } catch (e) { /* kapalı */ } } }));
  });
}
function isci() {
  if (!isciP) {
    isciP = (async () => {
      const { createWorker, OEM } = require('tesseract.js');
      const sv = await veriSunucusu();
      try {
        return await createWorker(['tur', 'eng'], OEM.LSTM_ONLY, {
          langPath: sv.adres,
          cacheMethod: 'none',
          gzip: true,
          errorHandler: (e) => { sonIsciHatasi = String((e && e.message) || e).slice(0, 200); }
        });
      } finally { sv.kapat(); }
    })();
    isciP.catch(() => { isciP = null; });
  }
  return isciP;
}

/** Küçük görüntü büyütülür; gri tona çevrilir; koyu temalı ekran (açık yazı, koyu zemin) ters çevrilir */
function hazirla(img) {
  const ilk = img.getSize();
  const olcek = ilk.width < 500 ? 3 : ilk.width < 1000 ? 2 : 1;
  const calis = olcek > 1 ? img.resize({ width: ilk.width * olcek, height: ilk.height * olcek, quality: 'best' }) : img;
  const sz = calis.getSize();
  const bmp = Buffer.from(calis.toBitmap());
  let top = 0, n = 0;
  for (let i = 0; i < bmp.length; i += 4 * 9) { top += 0.114 * bmp[i] + 0.587 * bmp[i + 1] + 0.299 * bmp[i + 2]; n++; }
  const koyu = n > 0 && top / n < 115;
  for (let i = 0; i < bmp.length; i += 4) {
    let y = 0.114 * bmp[i] + 0.587 * bmp[i + 1] + 0.299 * bmp[i + 2];
    if (koyu) y = 255 - y;
    bmp[i] = bmp[i + 1] = bmp[i + 2] = y;
    bmp[i + 3] = 255;
  }
  return { png: nativeImage.createFromBitmap(bmp, { width: sz.width, height: sz.height }).toPNG(), olcek: olcek, w: ilk.width, h: ilk.height, koyu: koyu };
}

const HARF = /[0-9A-Za-zÇĞİÖŞÜçğıöşü]/;
/** simge ve çizgilerden çıkan anlamsız parçalar atılır */
function kelimeIyi(k) {
  const t = String(k.text || '').trim();
  if (!t) return false;
  if (!HARF.test(t) && t.length <= 2 && !/[-–—:/.]/.test(t)) return false;
  if (k.confidence < 15 && !/[0-9A-Za-zÇĞİÖŞÜçğıöşü]{2,}/.test(t)) return false;
  return true;
}

/** k: { yol | png, ad, zaman } */
async function oku(k) {
  const o = { ad: k.ad || 'ekran görüntüsü', zaman: Math.round(k.zaman || 0) };
  try {
    const img = k.png ? nativeImage.createFromBuffer(k.png) : nativeImage.createFromPath(k.yol);
    let girdi, olcek = 1;
    if (!img.isEmpty()) {
      const h = hazirla(img);
      girdi = h.png; olcek = h.olcek; o.w = h.w; o.h = h.h;
    } else if (k.yol) {
      girdi = fs.readFileSync(k.yol); // ör. webp: Tesseract kendisi açar
    } else throw new Error('Görsel açılamadı');
    const w = await isci();
    const r = await w.recognize(girdi, {}, { text: true, blocks: true });
    const d = r.data || {};
    const kutu = (t, b) => ({ t: t, x: Math.round(b.x0 / olcek), y: Math.round(b.y0 / olcek), w: Math.round((b.x1 - b.x0) / olcek), h: Math.round((b.y1 - b.y0) / olcek) });
    const satirlar = [];
    (d.blocks || []).forEach((bl) => (bl.paragraphs || []).forEach((p) => (p.lines || []).forEach((l) => {
      const e = (l.words || []).filter(kelimeIyi).map((x) => kutu(String(x.text).trim(), x.bbox));
      if (!e.length) return;
      const s = kutu(e.map((x) => x.t).join(' '), l.bbox);
      s.e = e;
      satirlar.push(s);
    })));
    o.satirlar = satirlar;
    if (!o.w && satirlar.length) {
      o.w = Math.max.apply(null, satirlar.map((s) => s.x + s.w));
      o.h = Math.max.apply(null, satirlar.map((s) => s.y + s.h));
    }
  } catch (err) {
    o.hata = (((err && err.message) || String(err)) + (sonIsciHatasi ? ' · ' + sonIsciHatasi : '')).slice(0, 300);
  }
  return o;
}

module.exports = { oku: oku };
