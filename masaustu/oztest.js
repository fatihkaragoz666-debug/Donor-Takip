'use strict';
/*
 * Öz test: DonorTakip.exe --oztest <klasör>
 * GitHub'da derlenen program Windows'ta açılır, sayfalar, veri saklama, köprü, dosya aktarma ve ekran görüntüsü
 * okuma denenir; sayfaların ekran görüntüleri ve sonuc.json klasöre yazılır. Hepsi geçerse çıkış kodu 0.
 * Geçici veri klasörü kullanılır; kullanıcının verilerine dokunulmaz.
 */
const { app, Notification, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const { execFile } = require('child_process');

const ROTALAR = ['', 'mihmandarlik', 'plan', 'plan/hplan', 'takip', 'takip/asi', 'donorler', 'donor/OZ2', 'kartlar', 'kart/OZ2', 'hastalar', 'hasta/kk92102p', 'donor/yeni', 'gunici', 'g/eslesme', 'es/surec', 'mesaj', 'mesaj/yeni', 'mesaj/baglanti', 'mesaj/ist', 'dash/mesaj', 'es/red', 'es/bagisci', 'es/tur', 'es/nakil', 'es/kriter', 'es/mukerrer', 'es/kayit/yeni', 'es/profil', 'es/profil/egilim', 'mesai', 'mesai/ayar/kurtar', 'harcama', 'dashboard', 'dash/ozet', 'dash/asidis', 'takip/sonizlem', 'takip/surec', 'dash/asamalar', 'dash/durma', 'dash/sonizlem', 'dash/dli', 'dash/surecharcama', 'harcama/veri', 'arsiv/denetim', 'arsiv/degisiklik', 'arsiv/oztest', 'ayarlar', 'bolumler', 'ayarlar/merkez', 'ayarlar/veri', 'ayarlar/veritabani', 'ayarlar/yedek', 'ayarlar/tablo', 'ayarlar/powerbi', 'ayarlar/sifre', 'ayarlar/kalite', 'ayarlar/nasil', 'ayarlar/hata', 'turkiye', 'turkiye/merkezler', 'turkiye/merkez/OABKM', 'turkiye/eslesme', 'turkiye/mali', 'turkiye/veri', 'gm', 'gm/bolgeler', 'gm/bolge/OABKM', 'gm/eslesme', 'gm/eslesme/sure', 'gm/eslesme/bolge', 'gm/eslesme/neden', 'gm/eslesme/bagisci', 'gm/eslesme/bekleyen', 'gm/profil', 'gm/profil/kirilim', 'gm/profil/egilim', 'gm/profil/neden', 'gm/profil/tablo', 'gm/profil/rehber', 'gm/surec', 'gm/surec/sure', 'gm/surec/bolge', 'gm/surec/saglik', 'gm/surec/tasima', 'gm/surec/plan', 'gm/mali', 'gm/mali/butce', 'gm/mali/bolge', 'gm/mali/kalem', 'gm/mali/bagisci', 'gm/uyari', 'gm/veri'];
// ortama bağlı (sunucuda olmayabilir): sonuca yazılır, başarısızlık sayılmaz
const BILGI = new Set(['dosyayı panoya koyma', 'bildirim destekleniyor', 'WhatsApp seçenekleri', 'Outlook',
  'Power BI: dosya açıkken önceki sürüm korunuyor', 'Power BI: dosya kapanınca yeniden yazılıyor']);
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = async function oztest(ctx) {
  const { dizin, win, NB } = ctx;
  fs.mkdirSync(dizin, { recursive: true });
  const sonuc = { surum: app.getVersion(), electron: process.versions.electron, chrome: process.versions.chrome, adimlar: [] };
  const adim = (ad, ok, ek) => { sonuc.adimlar.push({ ad: ad, ok: !!ok, ek: ek == null ? '' : String(ek).slice(0, 1500) }); };
  const yaz = () => {
    const k = ctx.testKaydi || {};
    sonuc.sayfaIletileri = (k.konsol || []).slice(-60);
    sonuc.yukleme = k.yukleme || [];
    sonuc.anaSurec = (k.ana || []).slice(0, 30);
    sonuc.agHatalari = (k.ag || []).slice(0, 30);
    sonuc.istekler = (k.istek || []).slice(0, 40).concat((k.istek || []).length > 40 ? ['… ' + k.istek.length + ' istek'] : []);
    try { sonuc.hataLog = fs.readFileSync(path.join(app.getPath('userData'), 'hata.log'), 'utf8').slice(-3000); } catch (e) { /* yok */ }
    fs.writeFileSync(path.join(dizin, 'sonuc.json'), JSON.stringify(sonuc, null, 2));
  };
  const bitir = (kod) => { yaz(); setTimeout(() => app.exit(kod), 300); };
  const zaman = setTimeout(() => { adim('zaman aşımı (5 dk)', false); bitir(3); }, 300000);
  const wc = win.webContents;
  const js = (s) => wc.executeJavaScript(s, true);
  const yuklendi = () => new Promise((r) => { if (!wc.isLoading()) r(); else wc.once('did-finish-load', () => r()); });
  const resim = async (ad) => { const img = await wc.capturePage(); fs.writeFileSync(path.join(dizin, ad + '.png'), img.toPNG()); };

  try {
    await yuklendi();
    await bekle(2500);
    await resim('ilk_acilis');
    // deneme verisi (uydurma isimler): sayfalar dolu görünsün; geçici veri klasöründe kalır
    await js('(function(){ var s = JSON.parse(JSON.stringify(DTApp.state())), t = DT.today(), ad = ["AHMET KAYA", "FATMA DEMİR", "MUSTAFA ÇELİK", "EMİNE ŞAHİN", "ALİ YILDIZ", "ZEHRA ÖZTÜRK"]; ' +
      's.lists.personel = ["AYŞE", "MEHMET", "EMRE", "ZEYNEP"]; s.settings.merkez = DT.merkezVarsayilan("OABKM"); s.donors = ad.map(function (a, i) { return { id: "OZ" + i, dno: "T48" + (2300 + i), hk: "KK9" + (2100 + i) + "P", ad: a, tel: "0 53" + i + " 100 10 1" + i, ' +
      'ikamet: i % 2 ? "MELİKGAZİ/KAYSERİ" : "ÇANKAYA/ANKARA", hastane: ["BİLKENT ERİŞKİN", "ONKOLOJİ", "ETLİK"][i % 3], yontem: "PERİFERİK", sk: t - 14 + i * 3, top: t - 4 + i * 3, bolge: "ANKARA HACETTEPE", ' +
      'personel: s.lists.personel[i % 4], tasiyan: s.lists.personel[(i + 1) % 4], aciklama: "" }; }); DTApp.replaceState(s, ""); return s.donors.length; })()');
    await bekle(800);
    const tani = await js('(async function(){ var o = { adres: location.href, koken: location.origin, goreli: new URL("css/app.css", location.href).href, betik: document.scripts.length, stil: document.styleSheets.length, ' +
      'kaynaklar: performance.getEntriesByType("resource").map(function(e){ return e.name + " " + (e.responseStatus || "") }).slice(0, 20), ua: navigator.userAgent }; ' +
      'try { var r = await fetch(location.origin + "/css/app.css"); o.fetchMutlak = r.status; } catch (e) { o.fetchMutlak = String(e); } ' +
      'try { var r2 = await fetch("css/app.css"); o.fetchGoreli = r2.status; } catch (e) { o.fetchGoreli = String(e); } return JSON.stringify(o); })()');
    adim('tanı', true, tani);
    const ua = await js('navigator.userAgent');
    adim('tarayıcı kimliği yalnız İngilizce harf', /^[\x20-\x7e]+$/.test(ua), ua);
    adim('sayfa açıldı', await js('!!window.DTApp && document.querySelector("#view").children.length > 0'), await js('document.querySelector("#title").textContent'));
    adim('köprü (AndroidBridge)', await js('typeof AndroidBridge === "object" && typeof AndroidBridge.fileBegin === "function"'));
    adim('sürüm', true, await js('AndroidBridge.appVersion()'));
    const arayuz = JSON.parse(await js('JSON.stringify({ menu: !!document.getElementById("dt-yan"), bag: document.querySelectorAll("#dt-yan a[data-yol]").length, ' +
      'gorunur: getComputedStyle(document.getElementById("dt-yan") || document.body).display, gen: innerWidth, css: !!Array.prototype.find.call(document.styleSheets, function (x) { return /_masaustu/.test(x.href || ""); }) })'));
    adim('bilgisayar arayüzü (sol menü, geniş ekran CSS)', arayuz.menu && arayuz.bag > 30 && arayuz.css && (arayuz.gen < 1000 || arayuz.gorunur !== 'none'), JSON.stringify(arayuz));
    const arama = await js('(function(){ var i = document.getElementById("dt-ara"); i.value = "aşı tak"; i.dispatchEvent(new Event("input", { bubbles: true })); ' +
      'var ilk = document.querySelector(".dt-sonuc .dt-bul b"); var ad = ilk ? ilk.textContent : ""; i.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); return ad; })()');
    await bekle(600);
    const aramaYer = await js('location.hash');
    adim('sayfa arama (Ctrl+K kutusu)', arama === 'Aşama Takibi › Aşı' && aramaYer === '#/takip/asi', arama + ' → ' + aramaYer);
    await js('location.hash = "#/donorler"');
    await bekle(700);
    adim('Donör Kayıt tablo başlığı ve menüde seçili sayfa', await js('!!document.querySelector("#dlist a.item") && !!document.querySelector("#dlist .dt-liste-bas") && (document.querySelector("#dt-yan .dt-menu a.on") || {}).textContent === "Donör Kayıt"'),
      await js('(document.querySelector("#dt-yan .dt-menu a.on") || {}).textContent + " · " + document.getElementById("dt-yol").textContent'));
    adim('pano yaz / oku', await js('AndroidBridge.copyText("dt öz test ğüşıöç 123"), AndroidBridge.panoOku() === "dt öz test ğüşıöç 123"'));
    // PostgreSQL köprüsü: sayfa → ana süreç (pg.js). Sunucu gerekmez: bağlı değilken durum ve sorgu, kapalı bir porta bağlanma denemesi
    const pgK = JSON.parse(await js('(async function(){ if (!window.DTPg || !window.PG) return JSON.stringify({ yok: true }); var d = await DTPg.cagir("durum", {}), q = await DTPg.cagir("sorgu", { sql: "select 1" }), ' +
      'b = await DTPg.cagir("baglan", { sunucu: "127.0.0.1", port: 1, veritabani: "x", kullanici: "x", sifre: "x", tls: "kapali" }); return JSON.stringify({ d: d, q: q, b: b, model: typeof PG.model, md5: PG.md5("ğüşıöç"), surum: PG.SURUM, bolge: [typeof PG.bolgeDilim, typeof PG.bildirimGonder, typeof PG.yukselt].join(), kimlik: [typeof PG.kimlikYukle, typeof PG.kimlikOku, typeof PG.kimlikSil, typeof PgKimlik].join() }); })()'));
    adim('PostgreSQL köprüsü (bağlı değilken durum, sorgu ve bağlantı hatası sayfaya ulaşıyor)', !pgK.yok && pgK.d.ok && pgK.d.sonuc.bagli === false && !pgK.q.ok && pgK.q.hata.baglanti === true && !pgK.b.ok && pgK.b.hata.baglanti === true && /kabul etmedi|yanıt vermedi/.test(pgK.b.hata.mesaj) &&
      pgK.model === 'function' && pgK.md5 === 'a85d0af1b4e6f496544091f74389b2ad' && pgK.surum === 3 && pgK.bolge === 'function,function,function' && pgK.kimlik === 'function,function,function,function', JSON.stringify(pgK).slice(0, 600));
    // Belge araması (EŞLEŞME › TÜRKÖK Bağışçı Kabul ve Ret Kriterleri): PDF okuyucu, korumalı PDF çözücü, maddelere ayırma ve Türkçe arama
    // programın içinde çalışıyor mu (uydurma, üç satırlık PDF sayfada kurulur; cihazdaki belgeye dokunulmaz)
    const krK = JSON.parse(await js('(async function(){ if (!window.PDFOku || !window.PDFSifre || !window.KR || !window.KriterEkran) return JSON.stringify({ yok: true }); ' +
      'var ic = "BT /F1 12 Tf 60 760 Td (Astim: Ornek karar A. Belirti yoksa degerlendirilir.) Tj 0 -30 Td (Dovme: Ornek karar B. Alti ay beklenir.) Tj 0 -30 Td (Gebelik: Ornek karar C. Hekim degerlendirir.) Tj ET"; ' +
      'var pdf = "%PDF-1.4\\n1 0 obj\\n<< /Type /Catalog /Pages 2 0 R >>\\nendobj\\n2 0 obj\\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\\nendobj\\n3 0 obj\\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\\nendobj\\n' +
      '4 0 obj\\n<< /Length " + ic.length + " >>\\nstream\\n" + ic + "\\nendstream\\nendobj\\n5 0 obj\\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\\nendobj\\ntrailer\\n<< /Root 1 0 R >>\\n%%EOF"; ' +
      'var u = new Uint8Array(pdf.length); for (var i = 0; i < pdf.length; i++) u[i] = pdf.charCodeAt(i); ' +
      'var R = await PDFOku.oku(u.buffer), B = KR.belgeKur(R), X = KR.dizinKur(B), A = KR.ara(X, "dövmesi olan"), hx = function (b) { return Array.prototype.map.call(b, function (x) { return (x < 16 ? "0" : "") + x.toString(16); }).join(""); }; ' +
      'return JSON.stringify({ madde: B.madde.length, ilk: A.sonuc.length ? B.madde[A.sonuc[0].i].b : "", md5: hx(PDFSifre._.md5(PDFSifre._.bayt("abc"))), sha: hx(PDFSifre._.sha512(PDFSifre._.bayt("abc"), 384)).slice(0, 16), sayfa: typeof DTApp.kriter }); })()'));
    adim('belge araması (PDF okuyucu, korumalı PDF çözücü, Türkçe arama) programın içinde çalışıyor', !krK.yok && krK.madde === 3 && krK.ilk === 'Dovme' && krK.md5 === '900150983cd24fb0d6963f7d28e17f72' && krK.sha === 'cb00753f45a35e8b' && krK.sayfa === 'function', JSON.stringify(krK));
    // Kurye belgesi (Koordinasyon · Mihmandarlık › Hücresel Ürün Taşıma Belgesi): belgenin doldurulması, Code 128, çizim ve PDF yazıcı
    // programın içinde çalışıyor mu (uydurma, tek iş emirli kaynak sayfada kurulur; cihazdaki kaynağa dokunulmaz)
    const kbK = JSON.parse(await js('(async function(){ if (!window.KBL || !window.KuryeBelgeEkran || !window.PDFR || !window.PDFOku) return JSON.stringify({ yok: true }); ' +
      'var K = { surum: KBL.SURUM, form: {}, logo: {}, duz: {}, ' +
      'merkez: [{ ad: "ORNEK TOPLAMA MERKEZI", adres: "Deneme Sok. No:1", ilce: "Merkez", il: "KUZEYKENT", kisi: "Deneme Kisi", tel: "0500 000 00 11", eposta: "" }, ' +
      '{ ad: "ORNEK NAKIL MERKEZI", adres: "Deneme Cad. No:2", ilce: "Guney", il: "GUNEYKENT", kisi: "Deneme Kisi Iki", tel: "0500 000 00 12", eposta: "" }], ' +
      'sefer: [{ kod: "ZZ1001", firma: "Ornek Hava Yollari", nereden: "KZK - Kuzeykent, Kuzeykent Havalimani", nereye: "GNK - Guneykent, Guneykent Havalimani", kalkis: "16:00", varis: "17:10" }], ' +
      'kurye: [{ ad: "Deneme", soyad: "KURYE", gsm: "90 500 000 00 01", tc: "", uyruk: "TR", lisan: "TURKCE", sofor: "", grup: "", eposta: "", bolge: "", foto: null }], ' +
      'is: [["OZ-0001", "XX10001P", "T00900000000101", "Periferik Kok Hucre", "ORNEK TOPLAMA MERKEZI", "ORNEK NAKIL MERKEZI", 46386, "Kuzeykent - Guneykent", "ZZ1001", "DENEME KURYE", ""]] }; ' +
      'var B = KBL.belge(K, 0), c = KBL.code128("T00900000000101"), P = await KBL.pdf(K, [B]), R = await PDFOku.oku(P.bytes.buffer.slice(P.bytes.byteOffset, P.bytes.byteOffset + P.bytes.byteLength)), ' +
      't = R.sayfa[0].parca.map(function (x) { return x.t; }).join(" | "); ' +
      'return JSON.stringify({ eksik: B.uyari.filter(function (u) { return u.s === 2; }).map(function (u) { return u.y; }), bicim: KBL.bicim(B), kod: B.kod1, gun: KBL.uzunTarih(B.gun), barkod: [c.n, c.kod.length, c.kod[0], c.kod[c.kod.length - 2]], ' +
      'pdf: [R.sayfa.length, Math.round(R.sayfa[0].w), P.ad], yazi: ["OZ-0001", "T00900000000101", "ZZ1001", "Deneme", "KURYE", "17:10", "COURIER DETAILS"].filter(function (x) { return t.indexOf(x) < 0; }), svg: KBL.svg(KBL.cizim(B, K)).slice(0, 4), sayfa: typeof DTApp.kuryeBelge }); })()'));
    adim('kurye belgesi (doldurma, Code 128, çizim, PDF) programın içinde çalışıyor', !kbK.yok && kbK.eksik.join() === 'Kuryenin kimlik numarası yok' && kbK.kod === 'ZZ1001' && kbK.gun === '30 Aralık 2026 Çarşamba' && kbK.barkod.join() === '134,12,104,10' &&
      kbK.pdf.join() === '1,595,Kurye_Belgesi_OZ-0001_KURYE.pdf' && kbK.yazi.length === 0 && kbK.svg === '<svg' && kbK.sayfa === 'function', JSON.stringify(kbK));
    const bd = await js('(function(){ if (!AndroidBridge.fileBegin("Öz test tablosu.xlsx")) return "başlatılamadı " + AndroidBridge.sonHata(); ' +
      'if (!AndroidBridge.fileAppend(btoa("PK deneme 1"))) return "yazılamadı"; if (!AndroidBridge.fileAppend(btoa(" 2"))) return "yazılamadı 2"; return "ok"; })()');
    adim('büyük dosya parça parça yazma', bd === 'ok', bd);

    // veri saklama: yeniden açılınca kalıyor mu
    await js('localStorage.setItem("dt_oztest", "kalıcı")');
    const idb = await js('new Promise(function(r){var q=indexedDB.open("dtoz",1);q.onupgradeneeded=function(){q.result.createObjectStore("x")};' +
      'q.onsuccess=function(){var t=q.result.transaction("x","readwrite");t.objectStore("x").put(new Uint8Array([1,2,3]).buffer,"k");t.oncomplete=function(){r(true)};t.onerror=function(){r(false)}};q.onerror=function(){r(false)}})');
    wc.reload();
    await bekle(500);
    await yuklendi();
    await bekle(1500);
    adim('yerel depo (localStorage) yeniden açılışta kalıyor', (await js('localStorage.getItem("dt_oztest")')) === 'kalıcı');
    adim('dosya deposu (IndexedDB)', idb && (await js('new Promise(function(r){var q=indexedDB.open("dtoz",1);q.onsuccess=function(){var g=q.result.transaction("x").objectStore("x").get("k");g.onsuccess=function(){r(!!g.result&&g.result.byteLength===3)};g.onerror=function(){r(false)}};q.onerror=function(){r(false)}})')));

    // bırakılan dosya: sayfa /paylasilan/ adresinden okuyabiliyor mu
    const pf = path.join(dizin, 'paylasilan deneme.json');
    fs.writeFileSync(pf, '{"deneme":"çalışıyor"}');
    ctx.paylasilanAyarla({ yol: pf, mime: 'application/json' });
    adim('bırakılan dosyayı okuma', (await js('fetch("/paylasilan/x").then(function(r){return r.json()}).then(function(o){return o.deneme})')) === 'çalışıyor');

    // hesapların öz-testi (uydurma verilerle, yazılı kurallardan çıkarılmış beklenen değerler): biri bile tutmazsa sürüm yayımlanmaz
    const oz = JSON.parse(await js('JSON.stringify((function(){ var r = VD.ozTest(); return { n: r.n, b: r.basarili, hata: r.sonuc.filter(function (s) { return !s.ok; }).map(function (s) { return s.grup + ": " + s.ad + " (beklenen " + JSON.stringify(s.beklenen) + ", bulunan " + JSON.stringify(s.bulunan) + ")"; }) }; })())'));
    adim('hesap öz-testi', oz.n >= 40 && oz.b === oz.n, oz.b + '/' + oz.n + (oz.hata.length ? ' · ' + oz.hata.join(' · ') : ''));
    // değişiklik kaydı: deneme verisinin yüklenmesi kayda geçti mi, zincir sağlam mı
    const dk = JSON.parse(await js('DTApp.degisiklik().then(function (a) { return JSON.stringify({ n: a.length, zincir: VD.zincirDenetle(a.slice().sort(function (x, y) { return x.n - y.n; })).tamam }); })'));
    adim('değişiklik kaydı', dk.n >= 1 && dk.zincir, dk.n + ' satır · zincir ' + (dk.zincir ? 'sağlam' : 'BOZUK'));
    // sayfalar
    // Türkiye Geneli (Genel Müdürlük Excel dosyaları): uydurma üç küçük çalışma kitabı sayfada üretilir, alınır; ad soyad depoya girmez
    try {
      const gm = JSON.parse(await js('(async function(){ var X = XLSXIO, t = DT.today(), kitap = function (s) { var b = X.buildXlsx(s.map(function (z) { return { name: z[0], cols: z[1][0].map(function () { return 14; }), rows: z[1] }; })); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); }; ' +
        'var es = [["UYDURMA"], [""], [""], ["Bağışçı Unit No", "Bağışta Bulunulan KHBM", "Talep Tarihi", "Konfirmasyon Numunesi Durumu", "Konfirmasyon Numunesi Alım Tarihi", "Konfirmasyon Numunesi Teslim Tarihi", "Durum Nedenleri", "Hasta Kodu", "Notlar"]]; ' +
        'for (var i = 0; i < 40; i++) es.push(["T00" + (900000000 + i), ["EGE KHBM", "ORTA ANADOLU KHBM", "AVRUPA KHBM", "GÜNEY BATI KHBM"][i % 4], t - 200 + i * 4, i % 3 ? "Alındı" : "Alınmadı", i % 3 ? t - 195 + i * 4 : "", i % 3 === 1 ? t - 190 + i * 4 : "", i % 6 === 1 ? "Nakil" : "", "OZTEST-HASTA-" + i, "OZTEST NOTU"]); ' +
        'var mih = [["T00 BARKOD", "BAĞIŞÇI ADI SOYADI", "YURT İÇİ/DIŞI", "TALEBİN GELDİĞİ TARİH", "TALEP ÇEŞİDİ", "SÜRECİ TAKİP EDEN KHBM", "SK TARİHİ", "SK GİDİLDİ Mİ?", "SAĞLIK DEĞERLENDİRME SONUCU", "ÜRÜN TOPLAMA TARİHİ", "ÜRÜN TAŞIMA TARİHİ", "BÖLGE ADI", "1. KURYE", "TOPLAMA DURUMU", "TESLİM TARİHİ", "TESLİM DURUMU", "VASITA"]]; ' +
        'for (i = 0; i < 20; i++) mih.push(["T00" + (910000000 + i), "OZTEST BAĞIŞÇI " + i, "YURT İÇİ", t - 120 + i * 3, "TÜM SÜREÇ", "EGE KHBM", t - 110 + i * 3, "EVET", "UYGUN", t - 80 + i * 3, t - 80 + i * 3, "ORTA ANADOLU KHBM", "OZTEST KURYE", "TOPLANDI", t - 80 + i * 3, "TESLİM EDİLDİ", "HAVAYOLU"]); ' +
        'var gd = [["BÖLGE", "FONKSİYON", "HARCAMA KALEMİ", "KİŞİ", "BAĞIŞÇI İSMİ", "TUTAR", "TARİH", "AY"]]; ' +
        'for (i = 0; i < 30; i++) gd.push([i % 5 ? "EGE BKM" : "KAN HİZMETLERİ", ["KAZANIM", "MİHMANDARLIK", "ÜRÜN TAŞIMA"][i % 3], "AYLIKLAR", i % 2 ? "BAĞIŞÇI" : "PERSONEL", i % 2 ? "OZTEST GİDER KİŞİSİ" : "", 1000 + i, t - 30 - i, DT.parts(t - 30 - i).m]); ' +
        'var ad = []; ad.push(await DTApp.gmAl(kitap([["ANA TABLO", es]]), "es.xlsx")); ad.push(await DTApp.gmAl(kitap([["URUN_TASIMA", mih]]), "mih.xlsx")); ad.push(await DTApp.gmAl(kitap([["GİDER", gd]]), "mali.xlsx")); ' +
        'var d = await new Promise(function (r) { var q = indexedDB.open("donorTakip"); q.onsuccess = function () { try { var g = q.result.transaction(q.result.objectStoreNames[0]).objectStore(q.result.objectStoreNames[0]).get("gm"); g.onsuccess = function () { r(JSON.stringify(g.result || null)); }; g.onerror = function () { r("null"); }; } catch (e) { r("null"); } }; q.onerror = function () { r("null"); }; }); ' +
        'location.hash = "#/gm"; await new Promise(function (r) { setTimeout(r, 500); }); ' +
        'return JSON.stringify({ durum: DTApp.gmDurum(), ad: ad, sizinti: ["OZTEST-HASTA", "OZTEST NOTU", "OZTEST BAĞIŞÇI", "OZTEST KURYE", "OZTEST GİDER"].filter(function (s) { return d.indexOf(s) >= 0; }), saklandi: d.indexOf("T00900000000") >= 0, ' +
        'ekran: document.querySelectorAll(".page.gm .gmh").length, baslik: document.querySelector("#title").textContent }); })()'));
      adim('Türkiye Geneli: Genel Müdürlük Excel dosyaları alınıyor', gm.durum && gm.durum.es === 40 && gm.durum.mih === 20 && gm.durum.mali === 30, JSON.stringify(gm.durum) + ' · ' + gm.ad.join(' · '));
      adim('Türkiye Geneli: ad soyad, hasta kodu, not ve kurye adı depoya girmiyor', gm.saklandi && gm.sizinti.length === 0, gm.saklandi ? gm.sizinti.join(', ') : 'depo okunamadı');
      adim('Türkiye Geneli: yönetici özeti açılıyor', gm.ekran >= 4, gm.ekran + ' gösterge · ' + gm.baslik);
    } catch (e) { adim('Türkiye Geneli: Genel Müdürlük Excel dosyaları alınıyor', false, e && e.stack); }
    // Türkiye haritası: 18 bölge çiziliyor, bölgeye tıklayınca bölge sayfası açılıyor
    try {
      const hr = JSON.parse(await js('(async function(){ location.hash = "#/gm/bolgeler"; await new Promise(function (r) { setTimeout(r, 700); }); var o = { bolge: document.querySelectorAll("svg.gmhr .hb").length, igne: document.querySelectorAll("svg.gmhr .hi").length, liste: document.querySelectorAll(".gmbl .gmb").length }; ' +
        'var b = document.querySelector("svg.gmhr .hb[data-h=\\"/gm/bolge/OABKM\\"]"); if (b) b.dispatchEvent(new MouseEvent("click", { bubbles: true })); await new Promise(function (r) { setTimeout(r, 600); }); ' +
        'o.yol = location.hash; o.ad = (document.querySelector(".gmbb .ad") || {}).textContent || ""; o.il = document.querySelectorAll(".gmbb .il span").length; return JSON.stringify(o); })()'));
      adim('Türkiye haritası: 18 bölge ve merkez iğneleri', hr.bolge === 18 && hr.igne === 18 && hr.liste === 18, JSON.stringify(hr));
      adim('Türkiye haritası: bölgeye tıklayınca bölge açılıyor', hr.yol === '#/gm/bolge/OABKM' && /Orta Anadolu/.test(hr.ad) && hr.il === 7, hr.yol + ' · ' + hr.ad + ' · ' + hr.il + ' il');
    } catch (e) { adim('Türkiye haritası: 18 bölge ve merkez iğneleri', false, e && e.stack); }
    // Koordinasyon kayıt tablosu (yukarıda alınan uydurma Ürün Taşıma tablosu): kayıt düzenlenir, özgün dosyaya yazılır, yazılan dosya yeniden
    // okunur. Akışla sıkıştırma (CompressionStream) bu bilgisayarda çalışmıyorsa Excel’e yazma çalışmaz; adım bunu yakalar.
    try {
      const kt = JSON.parse(await js('(async function(){ var T = DTApp.kt("mih"); if (!T) return JSON.stringify({ yok: true }); var c = KT.C(T, "barkod"), V = {}; V[c] = "T00900000999Z"; ' +
        'var f = await new Promise(function (res, rej) { var q = indexedDB.open("donorTakip"); q.onsuccess = function () { var g = q.result.transaction("dosya").objectStore("dosya").get("ktf:mih"); g.onsuccess = function () { res(g.result); }; g.onerror = function () { rej(g.error); }; }; q.onerror = function () { rej(q.error); }; }); ' +
        'if (!f || !f.buf) return JSON.stringify({ dosyaYok: true }); var r = KT.kaydet(T, 2, V), R = await XLSXTablo.tabloYaz(f.buf, KT.yazim(T)), wb = await XLSXIO.openWorkbook(R.bytes.buffer.slice(R.bytes.byteOffset, R.bytes.byteOffset + R.bytes.byteLength)), T2 = await KT.oku(wb, "mih", {}); ' +
        'var o = { n: T.n, n2: T2.n, deg: r.degisen, hucre: R.degisen, barkod: KT.alan(T2, 2, "barkod"), sutun: T.nc }; KT.geriAl(T, 2); o.geri = KT.degisimSay(T).deg; ' +
        'location.hash = "#/kt/mih"; await new Promise(function (r2) { setTimeout(r2, 500); }); o.kapali = /Erişim/.test(document.querySelector("#title").textContent); return JSON.stringify(o); })()'));
      adim('Koordinasyon kayıt tablosu: kayıt düzenleniyor, Excel’e yazılıp yeniden okunuyor', !kt.yok && !kt.dosyaYok && kt.n === 20 && kt.n2 === 20 && kt.deg === 1 && kt.hucre === 1 && kt.barkod === 'T00900000999Z' && kt.geri === 0, JSON.stringify(kt));
      adim('Koordinasyon kayıt tabloları bölge rolünde kapalı', kt.kapali === true, 'Türkiye kayıt tabloları yalnız Koordinasyon rollerinde açılır');
    } catch (e) { adim('Koordinasyon kayıt tablosu: kayıt düzenleniyor, Excel’e yazılıp yeniden okunuyor', false, e && e.stack); }
    for (const r of ROTALAR) {
      await js('location.hash = "#/' + r + '"');
      await bekle(900);
      const ad = (r || 'anasayfa').replace(/\//g, '_');
      const hata = await js('(document.querySelector("#view").innerText || "").indexOf("Bir hata oluştu") >= 0');
      adim('sayfa ' + (r || 'ana sayfa'), !hata, await js('document.querySelector("#title").textContent'));
      await resim(ad);
    }
    // görünmez pencere önlemleri: sayfa çiziliyor mu (çizim denetiminin kullandığı kare), ekran dışına kaçan pencere ortaya geliyor mu
    if (ctx.kareVarMi) adim('pencere çiziliyor (görünmez pencere denetimi)', await ctx.kareVarMi());
    if (ctx.ekranaAl && ctx.ekrandaMi) {
      const ilk = win.getBounds();
      win.setBounds({ x: -6000, y: -6000, width: ilk.width, height: ilk.height });
      await bekle(400);
      const tasindi = ctx.ekranaAl(), b2 = win.getBounds();
      adim('ekran dışındaki pencere ortaya alınıyor', tasindi && ctx.ekrandaMi(b2, screen.getAllDisplays().map((d) => d.workArea)), JSON.stringify(b2));
      adim('ekrandaki pencereye dokunulmuyor', !ctx.ekranaAl(), JSON.stringify(win.getBounds()));
      win.setBounds(ilk);
      await bekle(300);
    }
    // sayfa içi geçişlerden sonra programdan sayfaya bildirim gidiyor mu
    await js('AndroidBridge.toast("öz test bildirimi")');
    await bekle(400);
    const tt = await js('document.getElementById("toast").textContent');
    adim('programdan sayfaya bildirim (sayfa geçişlerinden sonra)', tt === 'öz test bildirimi', tt);
    // bir pencere (yedek / mail) açıkken ve Esc ile kapanınca
    await js('location.hash = "#/mihmandarlik"');
    await bekle(700);
    const acildi = await js('(function(){var b=Array.prototype.find.call(document.querySelectorAll("[data-act]"),function(x){return /Mailden/.test(x.textContent)});if(!b)return false;b.click();return !document.querySelector("#sheet").hidden})()');
    await bekle(500);
    if (acildi) await resim('pencere');
    win.focus();
    wc.focus();
    wc.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' });
    wc.sendInputEvent({ type: 'keyUp', keyCode: 'Escape' });
    await bekle(500);
    // pencere odakta değilse (sunucuda) tuş sayfaya ulaşmaz: aynı tuş sayfanın içinden gönderilir
    if (acildi && !(await js('document.querySelector("#sheet").hidden'))) {
      await js('document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))');
      await bekle(500);
    }
    adim('pencere açılıp Esc ile kapanıyor', acildi && (await js('document.querySelector("#sheet").hidden')), acildi ? '' : 'pencere düğmesi bulunamadı');

    // ekran görüntüsü okuma: sayfada yazı çizilen görüntüler (açık ve koyu tema)
    const ocr = require('./ocr');
    const ciz = (zemin, yazi) => js('(function(){var c=document.createElement("canvas");c.width=880;c.height=420;var x=c.getContext("2d");' +
      'x.fillStyle="' + zemin + '";x.fillRect(0,0,880,420);x.fillStyle="' + yazi + '";x.font="bold 34px Arial";x.fillText("Ahmet Yılmaz",40,80);' +
      'x.font="34px Arial";x.fillText("Mesai 08:00-17:00 giriş çıkış",40,160);x.fillText("Bugün",380,250);x.font="22px Arial";x.fillText("10:45",760,330);' +
      'return c.toDataURL("image/png").split(",")[1]})()');
    for (const [ad, z, y] of [['açık', '#ffffff', '#111111'], ['koyu', '#0b141a', '#e9edef']]) {
      const t0 = Date.now();
      const o = await ocr.oku({ png: Buffer.from(await ciz(z, y), 'base64'), ad: 'oztest', zaman: Date.now() });
      const metin = (o.satirlar || []).map((s) => s.t).join(' | ');
      const kelime = (o.satirlar || []).reduce((n, s) => n + (s.e || []).length, 0);
      adim('ekran görüntüsü okuma (' + ad + ' tema)', !o.hata && /08:00/.test(metin) && /Ahmet/.test(metin) && /17:00/.test(metin) && kelime >= 5,
        metin + ' · ' + kelime + ' kelime · ' + (Date.now() - t0) + ' ms' + (o.hata ? ' · HATA ' + o.hata : ''));
    }
    // sayfanın ekran görüntüsü sonucunu işlemesi (telefondaki gibi receiveOcr → mesai ekranı)
    const o2 = await ocr.oku({ png: Buffer.from(await ciz('#ffffff', '#111111'), 'base64'), ad: 'Ekran görüntüsü 2026-12-10 101500.png', zaman: Date.now() });
    await js('window.receiveOcr(' + JSON.stringify(JSON.stringify([o2])) + ')');
    await bekle(1200);
    adim('okunan görüntü mesai ekranında açılıyor', (await js('location.hash')).indexOf('#/mesai/wa') === 0, await js('location.hash'));
    await resim('mesai_ekran_goruntusu');

    // WhatsApp için dosyayı panoya koyma (Windows)
    const f = path.join(dizin, 'pano deneme ü.xlsx');
    fs.writeFileSync(f, 'x');
    const pd = await ctx.panoyaDosya(f);
    const liste = await new Promise((r) => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', '(Get-Clipboard -Format FileDropList | ForEach-Object { $_.FullName }) -join ";"'],
      { windowsHide: true, timeout: 20000 }, (e, out) => r(e ? 'okunamadı: ' + e.message : String(out).trim())));
    adim('dosyayı panoya koyma', pd && liste.indexOf('pano deneme') >= 0, liste);
    adim('WhatsApp seçenekleri', true, NB.whatsappUygulamalari());
    adim('Outlook', true, NB.hasOutlook() ? 'var' : 'yok');
    adim('bildirim destekleniyor', Notification.isSupported());

    // otomatik güncelleme: bu bilgisayarda açılan geçici bir adreste "yeni sürüm" yayınlanır; program bulup indirebiliyor mu
    try {
      const http = require('http'), crypto = require('crypto');
      const { autoUpdater } = require('electron-updater');
      const dosya = Buffer.alloc(400000, 7);
      const sha = crypto.createHash('sha512').update(dosya).digest('base64');
      const ad = 'DonorTakip-Kurulum-99.0.0.exe';
      const yml = 'version: 99.0.0\nfiles:\n  - url: ' + ad + '\n    sha512: ' + sha + '\n    size: ' + dosya.length + '\npath: ' + ad + '\nsha512: ' + sha + "\nreleaseDate: '2026-12-11T00:00:00.000Z'\n";
      const sv = http.createServer((q, r) => {
        if (q.url.indexOf('/latest.yml') === 0) { r.writeHead(200, { 'content-type': 'text/yaml' }); r.end(yml); }
        else if (q.url.indexOf('/' + ad) === 0) { r.writeHead(200, { 'content-length': dosya.length }); r.end(dosya); }
        else { r.writeHead(404); r.end(); }
      });
      await new Promise((res) => sv.listen(0, '127.0.0.1', res));
      autoUpdater.setFeedURL({ provider: 'generic', url: 'http://127.0.0.1:' + sv.address().port });
      autoUpdater.autoDownload = true;
      autoUpdater.autoInstallOnAppQuit = false;
      autoUpdater.disableDifferentialDownload = true;
      const sonucP = new Promise((res) => {
        autoUpdater.once('update-downloaded', (i) => res('indirildi ' + i.version + ' → ' + (i.downloadedFile || '')));
        autoUpdater.once('error', (e) => res('hata ' + ((e && e.message) || e)));
        setTimeout(() => res('zaman aşımı'), 90000);
      });
      const kontrol = await autoUpdater.checkForUpdates();
      const gs = await sonucP;
      sv.close();
      adim('otomatik güncelleme: yeni sürüm bulunup indiriliyor', /^indirildi 99\.0\.0/.test(gs), gs + ' · bulunan: ' + (kontrol && kontrol.updateInfo ? kontrol.updateInfo.version : 'yok'));
    } catch (e) { adim('otomatik güncelleme: yeni sürüm bulunup indiriliyor', false, e && e.stack); }
    adim('güncelleme ayarı (app-update.yml)', fs.existsSync(path.join(process.resourcesPath, 'app-update.yml')),
      fs.existsSync(path.join(process.resourcesPath, 'app-update.yml')) ? fs.readFileSync(path.join(process.resourcesPath, 'app-update.yml'), 'utf8') : 'yok');

    // Power BI veri dosyası: seçilen klasöre yazılıyor; dosya açıkken (Excel gibi) önceki sürüm korunuyor
    try {
      const pbk = path.join(dizin, 'powerbi'), pbYol = path.join(pbk, 'DonorTakip_PowerBI.xlsx');
      ctx.pbKlasorAyarla(pbk);
      const pbYaz = async () => JSON.parse(await js('DTApp.pbYaz().then(function (r) { return JSON.stringify(r); })'));
      const r1 = await pbYaz();
      const b = fs.existsSync(pbYol) ? fs.readFileSync(pbYol) : Buffer.alloc(0);
      const pd = JSON.parse(NB.pbDurum()), donor = await js('DTApp.state().donors.length');
      adim('Power BI dosyası yazılıyor', r1.ok && b.length > 5000 && pd.ok && pd.donor === donor && pd.boyut === b.length, JSON.stringify(r1) + ' · ' + b.length + ' bayt');
      // yazılan dosya sayfanın Excel okuyucusuyla açılıyor: 10 sayfa, donör satırları
      const ic = await js('(function(){ var s = atob(' + JSON.stringify(b.toString('base64')) + '), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);' +
        ' return XLSXIO.openWorkbook(u.buffer).then(function (w) { return w.sheet("Donörler").then(function (r) { return JSON.stringify({ sayfa: w.sheetNames, satir: r ? Object.keys(r).length : -1 }); }); }); })()');
      const io = JSON.parse(ic), kayitli = await js('DTApp.state().donors.filter(function (d) { return ((d.hk || "") + (d.ad || "")).trim(); }).length');
      // 11 sayfa: Donörler … Eşleşme, Nakil Planlama (1.0.77), Takvim, Personel, Bilgi, Sözlük
      adim('Power BI dosyası okunuyor (tablolar ve donör satırları)', io.sayfa.length === 11 && io.sayfa[0] === 'Donörler' && io.sayfa[io.sayfa.length - 1] === 'Sözlük' &&
        io.sayfa.indexOf('Nakil Planlama') === io.sayfa.indexOf('Eşleşme') + 1 && io.satir === kayitli + 1, ic + ' · kayıtlı donör ' + kayitli);
      adim('Power BI geçici dosyası kalmıyor', !fs.readdirSync(pbk).some((n) => /yaziliyor/.test(n)), fs.readdirSync(pbk).join(', '));
      if (process.platform === 'win32') {
        const ps = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
        const kilit = require('child_process').spawn(ps, ['-NoProfile', '-NonInteractive', '-Command',
          '$f=[IO.File]::Open($env:DT_DOSYA,"Open","ReadWrite","Read"); Write-Output acik; Start-Sleep -Seconds 6; $f.Close()'],
        { env: Object.assign({}, process.env, { DT_DOSYA: pbYol }), windowsHide: true });
        const acildi = await new Promise((r) => { kilit.stdout.once('data', () => r(true)); kilit.once('exit', () => r(false)); setTimeout(() => r(false), 15000); });
        // Excel gibi: okumaya izin verir, silme / yerine koymaya izin vermez
        const r2 = await pbYaz();
        await new Promise((r) => { if (kilit.exitCode != null) r(); else { kilit.once('exit', r); setTimeout(r, 15000); } });
        await bekle(300);
        let ayni = false;
        try { ayni = fs.readFileSync(pbYol).equals(b); } catch (e) { /* okunamadı */ }
        adim('Power BI: dosya açıkken önceki sürüm korunuyor', acildi && !r2.ok && /açık/.test(r2.mesaj) && ayni, (acildi ? '' : 'kilit açılamadı · ') + JSON.stringify(r2) + (ayni ? '' : ' · dosya değişti'));
        const r3 = await pbYaz();
        adim('Power BI: dosya kapanınca yeniden yazılıyor', r3.ok && JSON.parse(NB.pbDurum()).ok, JSON.stringify(r3));
      }
      NB.pbAyarla(JSON.stringify({ oto: false }));
    } catch (e) { adim('Power BI dosyası yazılıyor', false, e && e.stack); }

    // Otomatik yedek (1.0.71): günlük dosya Belgeler\Donör Takip\Otomatik yedekler’e yazılıyor, geri okunuyor, bütünlük özeti tutuyor;
    // profil başına son 30 gün kalıyor, başka profilin ve başka adlı dosyalara dokunulmuyor
    try {
      const k = path.join(app.getPath('documents'), 'Donör Takip', 'Otomatik yedekler');
      fs.mkdirSync(k, { recursive: true });
      const eski = [];
      for (let i = 1; i <= 32; i++) eski.push('DonorTakip_otomatik_yedek_2025-01-' + String(i <= 31 ? i : 31).padStart(2, '0') + (i === 32 ? '.json.bak' : '.json'));
      const yabanci = ['DonorTakip_otomatik_yedek_koor_2025-01-01.json', 'notlar.txt'];
      eski.concat(yabanci).forEach((a) => fs.writeFileSync(path.join(k, a), '{"deneme":1}'));
      if (!(await js('DTApp.state().donors.length'))) await js('(function(){ var s = DTApp.state(); var d = DT.emptyDonor(); d.ad = "ÖZ TEST DONÖR"; d.hk = "OZ1"; s.donors.push(d); DTApp.commit(); return 1; })()');
      const ok1 = await js('DTApp.otoYedek(true)');
      const adlar = fs.readdirSync(k).filter((a) => /^DonorTakip_otomatik_yedek_\d{4}-\d{2}-\d{2}\.json$/.test(a)).sort();
      const bugun = adlar[adlar.length - 1], icerik = fs.readFileSync(path.join(k, bugun), 'utf8');
      const dogru = await js('(function (o) { return IA.dogrula(o).ok && o.donors.length === DTApp.state().donors.length; })(' + icerik + ')');
      adim('otomatik yedek yazılıyor ve bütünlük özeti tutuyor', ok1 === true && dogru === true && !/^DonorTakip_otomatik_yedek_2025/.test(bugun), bugun + ' · ' + icerik.length + ' karakter');
      adim('otomatik yedekte son 30 gün kalıyor, öteki dosyalara dokunulmuyor', adlar.length === 30 && yabanci.every((a) => fs.existsSync(path.join(k, a))) &&
        fs.existsSync(path.join(k, 'DonorTakip_otomatik_yedek_2025-01-31.json.bak')) && !fs.readdirSync(k).some((a) => /yaziliyor/.test(a)), adlar.length + ' dosya');
      fs.readdirSync(k).filter((a) => /^DonorTakip_otomatik_yedek_2025|^notlar\.txt$/.test(a)).forEach((a) => { try { fs.unlinkSync(path.join(k, a)); } catch (x) { /* geç */ } });
    } catch (e) { adim('otomatik yedek yazılıyor ve bütünlük özeti tutuyor', false, e && e.stack); }

    // Bölge kurulum paketleri (1.0.74): Belgeler\Donör Takip\Bölge kurulum paketleri\<gün> klasörüne yazılıyor, geri okunuyor;
    // adı uymayan dosya, klasör dışı yol ve boş içerik reddediliyor
    try {
      const gun = '2026-12-22', ad = 'DonorTakip_Kurulum_OZTEST_' + gun + '.json';
      const metin = await js('(function () { return BK.metin({ tur: BK.TUR, surum: BK.SURUM, bolge: { kod: "OABKM", gvm: "Orta Anadolu GVM", ad: "ÖZ TEST" }, olusturma: "2026-12-22T10:00:00.000Z", uygulama: "oztest", kaynak: {}, ' +
        'merkez: DT.merkezVarsayilan("OABKM"), listeler: { personel: [], bolgePersonel: [], hastane: [], nakil: [] }, eslesme: { kayitlar: [], bas: 2015 }, donors: [], harcama: [], ozet: {} }); })()');
      const r = JSON.parse(NB.kurulumPaketYaz(ad, metin));
      const f = path.join(app.getPath('documents'), 'Donör Takip', 'Bölge kurulum paketleri', gun, ad);
      const geri = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
      const dogru = geri ? await js('BK.dogrula(' + geri + ').ok') : false;
      adim('bölge kurulum paketi klasöre yazılıyor, geri okunan paketin bütünlük özeti tutuyor', r.ok && geri === metin && dogru === true && r.yol === f, JSON.stringify(r).slice(0, 300));
      const k1 = JSON.parse(NB.kurulumPaketYaz('..\\..\\kotu.json', metin)), k2 = JSON.parse(NB.kurulumPaketYaz('DonorTakip_Kurulum_OABKM_' + gun + '.json.exe', metin)), k3 = JSON.parse(NB.kurulumPaketYaz(ad, ''));
      adim('bölge kurulum paketi: adı uymayan dosya, klasör dışı yol ve boş içerik reddediliyor', !k1.ok && !k2.ok && !k3.ok && fs.readFileSync(f, 'utf8') === metin && !fs.readdirSync(path.dirname(f)).some((x) => /yaziliyor|kotu|\.exe$/.test(x)),
        [k1.mesaj, k2.mesaj, k3.mesaj].join(' | '));
      try { fs.unlinkSync(f); fs.rmdirSync(path.dirname(f)); } catch (x) { /* geç */ }
    } catch (e) { adim('bölge kurulum paketi klasöre yazılıyor, geri okunan paketin bütünlük özeti tutuyor', false, e && e.stack); }

    // Türkiye geneli: merkez paketi ortak klasöre yazılıyor, geri okunuyor; pakette donör adı yok (KVKK)
    try {
      const tgk = path.join(dizin, 'ortak');
      fs.mkdirSync(tgk, { recursive: true });
      ctx.tgKlasorAyarla(tgk);
      await js('(function(){ var s = DTApp.state(); if (!s.settings.merkez) s.settings.merkez = DT.merkezVarsayilan("OABKM"); DTApp.recompute(); return 1; })()');
      const r = JSON.parse(await js('DTApp.tgYaz().then(function (r) { return JSON.stringify(r); })'));
      const f = path.join(tgk, 'DT_Merkez_OABKM.json');
      const metin = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
      let p = null;
      try { p = JSON.parse(metin); } catch (e) { /* bozuk */ }
      const adlar = JSON.parse(await js('JSON.stringify(DTApp.state().donors.map(function (d) { return d.ad; }).filter(Boolean))'));
      const sizinti = adlar.filter((a) => a && metin.indexOf(a) >= 0);
      adim('Türkiye geneli: merkez paketi ortak klasöre yazılıyor', r.ok && !!p && p.tur === 'DonorTakip.MerkezPaketi' && p.merkez.kod === 'OABKM' && p.tablolar.Donorler.satirlar.length > 0,
        JSON.stringify(r) + ' · ' + metin.length + ' bayt');
      adim('Türkiye geneli: pakette donör adı yok', !!p && sizinti.length === 0, sizinti.slice(0, 3).join(', '));
      const liste = JSON.parse(NB.tgListe());
      adim('Türkiye geneli: klasör okunuyor, klasör dışı okunmuyor', liste.length === 1 && NB.tgOku('DT_Merkez_OABKM.json') === metin && NB.tgOku('..\\sonuc.json') === '' && NB.tgOku('../sonuc.json') === '',
        JSON.stringify(liste));
      adim('Türkiye geneli: geçici dosya kalmıyor', !fs.readdirSync(tgk).some((n) => /yaziliyor/.test(n)), fs.readdirSync(tgk).join(', '));
      NB.tgAyarla(JSON.stringify({ oto: false }));
    } catch (e) { adim('Türkiye geneli: merkez paketi ortak klasöre yazılıyor', false, e && e.stack); }

    NB.hatirlatmaKur(JSON.stringify({ on: true, saat: 8, dakika: 30, tatil: '', hergun: false }));
    const d = JSON.parse(NB.hatirlatmaDurum());
    adim('hatırlatma planı', d.sonraki > Date.now(), d.sonraki ? new Date(d.sonraki).toString() : 'yok');
    NB.giBildirimKur(JSON.stringify({ on: true, liste: [{ at: Date.now() + 3600e3, id: 1, baslik: 'Aşı', metin: 'deneme' }] }));
    adim('gün içi bildirim planı', JSON.parse(NB.giBildirimDurum()).adet === 1);
  } catch (e) {
    adim('beklenmeyen hata', false, e && e.stack);
  }
  clearTimeout(zaman);
  const kalan = sonuc.adimlar.filter((a) => !a.ok && !BILGI.has(a.ad));
  sonuc.basarili = kalan.length === 0;
  bitir(sonuc.basarili ? 0 : 1);
};
