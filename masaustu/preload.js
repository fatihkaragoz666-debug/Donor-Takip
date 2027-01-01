'use strict';
/*
 * Sayfaya telefondaki gibi window.AndroidBridge verilir; her işlev bilgisayar karşılığını main.js'te çağırır.
 * Ayrıca pencereye bırakılan dosyalar (PDF, Excel, yedek, WhatsApp dışa aktarımı, ekran görüntüsü) ve metinler alınır.
 */
const { contextBridge, ipcRenderer, webUtils } = require('electron');

const ISLER = [
  'shareText', 'shareWhatsApp', 'shareEmail', 'shareFile', 'hasOutlook',
  'fileBegin', 'fileAppend', 'sonHata', 'sonDosyayiPaylas', 'whatsappUygulamalari', 'cihazBilgisi', 'fileFinish',
  'hatirlatmaKur', 'hatirlatmaDurum', 'hatirlatmaDene', 'giBildirimKur', 'giBildirimDurum', 'bildirimIzniIste', 'ayarAc',
  'copyText', 'panoOku', 'saveFile', 'toast', 'mesajBildir', 'appVersion', 'ocrSec', 'guncellemeDenetle',
  'pbDurum', 'pbAyarla', 'pbKlasorSec', 'pbKlasorAc', 'pbBasla', 'pbEkle', 'pbBitir', 'pbHata',
  'otoYedekYaz', 'otoYedekKlasorAc', 'sayfaHatasi', 'kurulumPaketYaz', 'kurulumKlasorAc',
  'tgDurum', 'tgAyarla', 'tgKlasorSec', 'tgKlasorAc', 'tgYaz', 'tgListe', 'tgOku'
];
const kopru = {};
ISLER.forEach((ad) => {
  // Android'deki gibi bekleyerek çalışır ve değer döndürür; bağımsız değişkenler yazıya çevrilir
  kopru[ad] = function () {
    const a = Array.prototype.map.call(arguments, (v) => (v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)));
    return ipcRenderer.sendSync('nb', ad, a);
  };
});
contextBridge.exposeInMainWorld('AndroidBridge', kopru);
contextBridge.exposeInMainWorld('DTMasaustu', { bilgisayar: true });
// PostgreSQL’e doğrudan bağlantı (main.js › 'pg'): cagir(islem, veri) → Promise<{ ok, sonuc } | { ok: false, hata }>
// işlemler: baglan · kapat · durum · sorgu · kopyaYaz · kopyaOku
contextBridge.exposeInMainWorld('DTPg', { cagir: (islem, veri) => ipcRenderer.invoke('pg', String(islem), veri == null ? {} : veri) });

/* ---- Esc: açık pencereyi kapatır ---- */
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !e.ctrlKey && !e.altKey && !e.defaultPrevented) ipcRenderer.send('esc');
});

/* ---- sürükle bırak ---- */
function dosyaMi(e) { return !!(e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0); }
function yaziAlani(el) { return !!(el && el.closest && el.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]')); }
let say = 0;
function isaret(on) { if (document.body) document.body.classList.toggle('dt-birak', on); }
window.addEventListener('dragenter', (e) => { if (dosyaMi(e)) { say++; isaret(true); } }, true);
window.addEventListener('dragleave', (e) => { if (dosyaMi(e) && --say <= 0) { say = 0; isaret(false); } }, true);
window.addEventListener('dragover', (e) => {
  if (dosyaMi(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; return; }
  if (!yaziAlani(e.target)) e.preventDefault();
}, true);
window.addEventListener('drop', (e) => {
  say = 0;
  isaret(false);
  if (dosyaMi(e)) {
    e.preventDefault();
    e.stopPropagation();
    const yollar = Array.prototype.map.call(e.dataTransfer.files || [], (f) => { try { return webUtils.getPathForFile(f); } catch (x) { return ''; } }).filter(Boolean);
    if (yollar.length) ipcRenderer.send('birak', yollar);
    return;
  }
  if (yaziAlani(e.target)) return; // yazı alanına bırakılan metin olduğu gibi yazılır
  const t = e.dataTransfer ? e.dataTransfer.getData('text/plain') : '';
  e.preventDefault();
  if (t && t.trim()) ipcRenderer.send('birakMetin', t);
}, true);
