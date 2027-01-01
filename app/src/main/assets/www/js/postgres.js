/* Donör Takip – PostgreSQL modeli (PG, 1.0.110): ana kaynak (KÖK HÜCRE VERİ KAYNAĞI) bir PostgreSQL veritabanına dönüşür.
 * Model, kaynağın kendi sözlüğünden kurulur: SÖZLÜK her sütunun türünü (Metin, Tarih, Tam sayı, Para, Sayı), birincil anahtarı ve açıklamasını;
 * İLİŞKİLER tablolar arası bağlantıları verir. Beyan veriyle sınanır: tür tutmuyorsa sütun veriyi bozmayacak türe genişler (tam sayı → sayı → metin)
 * ve bu not edilir; anahtar tekil değilse ya da ilişkinin karşılığı olmayan değeri varsa kısıt kurulmaz, denetim satırında görünür.
 *   tablolar   : BAĞIŞÇI, HASTA, EŞLEŞME, ÜRÜN TAŞIMA, GİDER, SÜREÇ OLAYLARI ve küçük sayfalar (kaynaktaki 27 sayfanın 24’ü; TARİH görünümdür).
 *                Her tabloda dt_sira (kaynaktaki satır sırası) vardır. T.C. Kimlik No bu tablolara sütun olarak girmez: ayrı ve kısıtlı
 *                tablodadır (dt.bagisci_kimlik, model 3; aşağıda “T.C. Kimlik No”).
 *   veri       : COPY ile yüklenir. Her satırın ve her tablonun içerik özeti (MD5) uygulamada hesaplanır; aynı özet veritabanında yeniden
 *                hesaplanır. Biri tutmazsa kurulumun tamamı geri alınır (tek işlem).
 *   denetim    : dt.denetim() künyedeki sayıları, anahtarları, ilişkileri, bölge ve yıl toplamlarını veritabanındaki kayıtlardan SQL ile
 *                yeniden hesaplar (uygulamadaki VK.denetle’nin SQL karşılığı); kurulumda ve sonradan her zaman çalıştırılabilir.
 *   yetki      : birim rolleri (okur, koordinasyon, eşleşme, mihmandarlık, mali, genel, bölge) ve bölge kullanıcıları için satır güvenliği.
 *   iz kaydı   : kayıt tablolarındaki her ekleme ve değişiklik dt.iz tablosuna yazılır (kim, ne zaman, eski ve yeni değer).
 * Aynı model iki yoldan kurulur: kurulum paketi (psql ile çalışan .sql dosyaları; telefon ve bilgisayar) ve bilgisayar programının doğrudan
 * bağlantısı (masaustu/pg.js). Veritabanından geri okuma (PG.kitap) uygulamanın dosya okuyucusuna sanal bir çalışma kitabı verir: veritabanından
 * alınan kaynak, dosyadan alınanla aynı okuyucudan ve aynı denetimden geçer.
 * SÜREÇ OLAYLARI uygulamada saklanmaz: kurulumda özgün dosyadan okunur (PG.sayfaOku); dosya yoksa uygulamanın kurallarıyla üretilir ve not edilir.
 * Saf işlevler; arayüz app.js’tedir. Testler: tests/postgres.test.js (gerçek PostgreSQL; uydurma kaynak: tests/vk-ornek.js).
 */
(function (root) {
  'use strict';
  var DT = root.DT, PG = {};
  var S = function (v) { return v == null ? '' : String(v); };
  var fold = function (s) { return DT.fold(S(s)); };
  var bk = function (s) { return fold(s).replace(/\s+/g, ' ').trim(); };
  var yaz = function (v) { return S(v).replace(/\s+/g, ' ').trim(); };
  var isNum = function (v) { return typeof v === 'number' && isFinite(v); };

  PG.SURUM = 3;          // model sürümü (dt.kurulum.model_surumu) · 2: bölge görünümü bölge dosyasıyla aynı, bölge bildirimi, kurulum geçmişi · 3: T.C. Kimlik No kısıtlı tabloda
  PG.SEMA = 'dt';
  PG.ROLLER = ['dt_okur', 'dt_koordinasyon', 'dt_eslesme', 'dt_mihmandarlik', 'dt_mali', 'dt_genel', 'dt_bolge'];
  PG.ROL_AD = { dt_okur: 'bütün tabloları okur (rapor); T.C. Kimlik No’yu okuyamaz', dt_koordinasyon: 'bütün tabloları okur, kayıt tablolarına yazar; T.C. Kimlik No’yu okur ve yükler',
    dt_eslesme: 'okur; eşleşme kayıtlarına yazar; T.C. Kimlik No’yu okur', dt_mihmandarlik: 'okur; ürün taşıma kayıtlarına yazar; T.C. Kimlik No’yu okur',
    dt_mali: 'okur; gider kayıtlarına yazar; T.C. Kimlik No’yu okuyamaz', dt_genel: 'yalnız özet ve tanım tablolarını okur (kişi verisi yok)',
    dt_bolge: 'bölge dosyasındaki kayıtlarını ve o bağışçıların T.C. Kimlik No’sunu okur (dt.yetki_bolge); bildirimini gönderir; ana tablolara yazamaz' };

  /* ---------------- MD5 (içerik özeti; PostgreSQL’deki md5() ile aynı sonucu verir) ---------------- */
  var MK = new Int32Array(64), MS = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21], HEX = '0123456789abcdef';
  (function () { for (var i = 0; i < 64; i++) MK[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0; })();
  function Md5() { this.s = new Int32Array(4); this.b = new Uint8Array(64); this.x = new Int32Array(16); this.sifirla(); }
  Md5.prototype.sifirla = function () { var s = this.s; s[0] = 0x67452301; s[1] = 0xEFCDAB89; s[2] = 0x98BADCFE; s[3] = 0x10325476; this.nb = 0; this.len = 0; return this; };
  Md5.prototype.blok = function (u, o) {
    var X = this.x, s = this.s, a = s[0], b = s[1], c = s[2], d = s[3], f, g, t, r, i, j;
    for (j = 0; j < 16; j++) { i = o + (j << 2); X[j] = u[i] | (u[i + 1] << 8) | (u[i + 2] << 16) | (u[i + 3] << 24); }
    for (j = 0; j < 64; j++) {
      if (j < 16) { f = (b & c) | (~b & d); g = j; } else if (j < 32) { f = (d & b) | (~d & c); g = (5 * j + 1) & 15; } else if (j < 48) { f = b ^ c ^ d; g = (3 * j + 5) & 15; } else { f = c ^ (b | ~d); g = (7 * j) & 15; }
      t = d; d = c; c = b; f = (f + a + MK[j] + X[g]) | 0; r = MS[((j >> 4) << 2) | (j & 3)]; b = (b + ((f << r) | (f >>> (32 - r)))) | 0; a = t;
    }
    s[0] = (s[0] + a) | 0; s[1] = (s[1] + b) | 0; s[2] = (s[2] + c) | 0; s[3] = (s[3] + d) | 0;
  };
  Md5.prototype.ekle = function (u, n) {
    var p = 0, k; this.len += n;
    if (this.nb) { k = Math.min(64 - this.nb, n); this.b.set(u.subarray(0, k), this.nb); this.nb += k; p = k; if (this.nb < 64) return this; this.blok(this.b, 0); this.nb = 0; }
    for (; p + 64 <= n; p += 64) this.blok(u, p);
    if (p < n) { this.b.set(u.subarray(p, n), 0); this.nb = n - p; }
    return this;
  };
  Md5.prototype.bitir = function () {
    var b = this.b, n = this.nb, bit = this.len * 8, ust = Math.floor(this.len / 536870912), h = '', i, k, w, y;
    b[n++] = 0x80; if (n > 56) { while (n < 64) b[n++] = 0; this.blok(b, 0); n = 0; } while (n < 56) b[n++] = 0;
    b[56] = bit & 255; b[57] = (bit >>> 8) & 255; b[58] = (bit >>> 16) & 255; b[59] = (bit >>> 24) & 255; b[60] = ust & 255; b[61] = (ust >>> 8) & 255; b[62] = (ust >>> 16) & 255; b[63] = 0;
    this.blok(b, 0);
    for (i = 0; i < 4; i++) { w = this.s[i]; for (k = 0; k < 4; k++) { y = (w >>> (k * 8)) & 255; h += HEX[y >> 4] + HEX[y & 15]; } }
    return h;
  };
  var U8 = new Uint8Array(8192);
  // yazı → UTF-8 (U8’e; eşi olmayan vekil kod U+FFFD olur: tarayıcının ve Node’un kodlayıcısıyla aynı) · bayt sayısı döner
  function utf8(s) {
    var n = s.length, p = 0, i, c, c2;
    if (U8.length < n * 3 + 8) U8 = new Uint8Array(n * 3 + 4096);
    for (i = 0; i < n; i++) {
      c = s.charCodeAt(i);
      if (c < 0x80) U8[p++] = c;
      else if (c < 0x800) { U8[p++] = 0xC0 | (c >> 6); U8[p++] = 0x80 | (c & 63); }
      else if (c >= 0xD800 && c <= 0xDFFF) {
        c2 = c <= 0xDBFF && i + 1 < n ? s.charCodeAt(i + 1) : 0;
        if (c <= 0xDBFF && c2 >= 0xDC00 && c2 <= 0xDFFF) { c = 0x10000 + ((c - 0xD800) << 10) + (c2 - 0xDC00); i++; U8[p++] = 0xF0 | (c >> 18); U8[p++] = 0x80 | ((c >> 12) & 63); U8[p++] = 0x80 | ((c >> 6) & 63); U8[p++] = 0x80 | (c & 63); }
        else { U8[p++] = 0xEF; U8[p++] = 0xBF; U8[p++] = 0xBD; }
      } else { U8[p++] = 0xE0 | (c >> 12); U8[p++] = 0x80 | ((c >> 6) & 63); U8[p++] = 0x80 | (c & 63); }
    }
    return p;
  }
  var M1 = new Md5();
  /** yazının (UTF-8) MD5 özeti, onaltılık */
  PG.md5 = function (s) { s = S(s); var n = utf8(s); return M1.sifirla().ekle(U8, n).bitir(); };
  PG.Md5 = Md5;

  /* ---------------- adlar ve SQL yazımı ---------------- */
  var TRH = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u', 'é': 'e' };
  var RAKAM = ['sifir', 'bir', 'iki', 'uc', 'dort', 'bes', 'alti', 'yedi', 'sekiz', 'dokuz'];
  var REZERVE = {};
  ('all analyse analyze and any array as asc asymmetric authorization between both case cast check collate column constraint create cross current_catalog current_date current_role current_schema current_time current_timestamp ' +
    'current_user default deferrable desc distinct do else end except false fetch for foreign freeze from full grant group having ilike in initially inner intersect into is isnull join lateral leading left like limit localtime ' +
    'localtimestamp natural not notnull null offset on only or order outer overlaps placing primary references returning right select session_user similar some symmetric system_user table tablesample then to trailing true union ' +
    'unique user using variadic verbose when where window with oid tableoid xmin cmin xmax cmax ctid dt_sira').split(' ').forEach(function (k) { REZERVE[k] = 1; });
  /** başlık → PostgreSQL adı: küçük harf, Türkçe harfler düz, ayraçlar alt çizgi; ayrılmış sözcük sonuna alt çizgi alır (tırnak hiç gerekmez)
   *  “1. KURYE” → kurye_1 · “1 BAĞIŞÇI KAZANIM MALİYETİ (TL)” → bir_bagisci_kazanim_maliyeti_tl */
  PG.adYap = function (baslik) {
    var s = S(baslik).replace(/[İI]/g, 'i').toLowerCase().replace(/[çğıöşüâîûé]/g, function (c) { return TRH[c]; });
    var m = /^\s*(\d+)\.\s*([a-z0-9]+)(.*)$/.exec(s);
    if (m) s = m[2] + ' ' + m[1] + ' ' + m[3]; else { m = /^\s*(\d)\s+(.*)$/.exec(s); if (m) s = RAKAM[+m[1]] + ' ' + m[2]; }
    s = s.replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    if (!s) s = 'sutun';
    if (/^\d/.test(s)) s = 'n' + s;
    if (s.length > 55) s = s.slice(0, 55).replace(/_+$/, '');
    if (REZERVE[s]) s += '_';
    return s;
  };
  var tekilAd = function (ad, var_) { var a = ad, n = 1; while (var_[a]) a = ad + '_' + (++n); var_[a] = 1; return a; };
  /** sayı → ondalık yazı (üstel gösterim açılır; PostgreSQL numeric yazımıyla aynı) */
  var sayiYaz = PG.sayiYaz = function (v) {
    if (v === 0) return '0';
    var s = String(v); if (s.indexOf('e') < 0) return s;
    var m = /^(-?)(\d)(?:\.(\d+))?e([+-]\d+)$/.exec(s); if (!m) return s;
    var dg = m[2] + (m[3] || ''), nk = 1 + (+m[4]);
    if (nk <= 0) return m[1] + '0.' + new Array(1 - nk).join('0') + dg;
    if (nk >= dg.length) return m[1] + dg + new Array(nk - dg.length + 1).join('0');
    return m[1] + dg.slice(0, nk) + '.' + dg.slice(nk);
  };
  /** SQL değişmezi (standard_conforming_strings = on) */
  var d = PG.d = function (v) {
    if (v == null) return 'NULL';
    if (typeof v === 'number') return isFinite(v) ? sayiYaz(v) : 'NULL';
    if (typeof v === 'boolean') return v ? 'true' : 'false';
    return "'" + String(v).replace(/\u0000/g, '').replace(/'/g, "''") + "'";
  };
  var kacis = function (s) { return /[\\\t\n\r]/.test(s) ? s.replace(/\\/g, '\\\\').replace(/\t/g, '\\t').replace(/\n/g, '\\n').replace(/\r/g, '\\r') : s; };

  /* ---------------- sütun türleri ----------------
   * sınıf: m metin · t tarih · i tam sayı · p para · s sayı (SÖZLÜK › VERİ TÜRÜ). Beyan yoksa veriden çıkarılır. */
  PG.SINIF_AD = { m: 'Metin', t: 'Tarih', i: 'Tam sayı', p: 'Para (TL)', s: 'Sayı' };
  var sinifOku = function (t) { var f = bk(t); return f === 'metin' ? 'm' : f === 'tarih' ? 't' : /^tam say/.test(f) ? 'i' : /^para/.test(f) ? 'p' : /^say/.test(f) ? 's' : null; };
  var gunMu = function (v) { return v > 20000 && v < 80000 && Math.floor(v) === v; };
  var Y = {
    m: function (v) { return typeof v === 'number' ? sayiYaz(v) : typeof v === 'boolean' ? (v ? 'DOĞRU' : 'YANLIŞ') : String(v).replace(/\u0000/g, ''); },
    t: function (v) { return DT.iso(v); },
    i: function (v) { return v === 0 ? '0' : String(v); },
    p: function (v) { return v === 0 ? '0.00' : v.toFixed(2); },
    s: function (v) { return sayiYaz(v); }
  };
  // karışık sütun (beyanı tutmayan veri): metin olarak saklanır; tarihler YYYY-AA-GG, sayılar ondalık yazıyla. Okurken geri çevrilir.
  var karisikYaz = function (sinif) { return function (v) { return typeof v === 'number' ? (sinif === 't' && gunMu(v) ? DT.iso(v) : sayiYaz(v)) : Y.m(v); }; };
  /** beyan edilen sınıf ve verideki sayım → { tur (PostgreSQL), yaz, oku, aykiri, not } */
  function turBelirle(sinif, st, baslik) {
    var n = st.n, r = { sinif: sinif, tur: 'text', yaz: Y.m, oku: 'm', aykiri: 0, not: '' };
    if (!sinif) {   // sözlükte yok: veriden
      if (!n) sinif = /tar[iı]h/.test(bk(baslik)) ? 't' : 'm';
      else if (st.yazi === n) sinif = 'm';
      else if (st.sayi === n) sinif = st.gun === n && /tar[iı]h/.test(bk(baslik)) ? 't' : st.tam === n ? 'i' : 's';
      else sinif = 'm';
      r.sinif = sinif;
    }
    if (sinif === 'm') { r.aykiri = st.sayi; if (st.sayi) r.not = st.sayi + ' hücrede sayı: metin olarak saklandı'; return r; }
    if (st.sayi !== n) { r.aykiri = st.yazi; r.yaz = karisikYaz(sinif); r.oku = sinif === 't' ? 'kt' : 'ks'; r.not = PG.SINIF_AD[sinif] + ' sütununda ' + st.yazi + ' hücre yazı: sütun metin olarak kuruldu'; return r; }
    if (sinif === 't') {
      if (st.gun === n) { r.tur = 'date'; r.yaz = Y.t; r.oku = 't'; return r; }
      r.aykiri = n - st.gun; r.yaz = karisikYaz('t'); r.oku = 'kt'; r.not = 'Tarih sütununda ' + r.aykiri + ' hücre tarih değil: sütun metin olarak kuruldu'; return r;
    }
    if (sinif === 'i' && st.tam === n) { r.tur = st.enb <= 2147483647 ? 'integer' : 'bigint'; r.yaz = Y.i; r.oku = 's'; return r; }
    if (sinif === 'p' && st.iki === n && st.enb < 1e12) { r.tur = 'numeric(14,2)'; r.yaz = Y.p; r.oku = 's'; return r; }
    r.tur = 'numeric'; r.yaz = Y.s; r.oku = 's';
    if (sinif === 'i') { r.aykiri = n - st.tam; r.not = 'Tam sayı sütununda ' + r.aykiri + ' hücre kesirli: sütun sayı olarak kuruldu'; }
    return r;
  }

  /* ---------------- model ---------------- */
  PG.OLAY_SAYFA = 'SÜREÇ OLAYLARI';
  PG.OLAY_H = ['BAĞIŞÇI NO', 'HASTA KODU', 'BAĞIŞÇI OLAY SIRASI', 'OLAY TARİHİ', 'OLAY KODU', 'BÖLÜM', 'OLAY', 'SONUÇ', 'AYRINTI', 'TUTAR (TL)', 'BÖLGE KODU', 'EŞLEŞME NO', 'SÜREÇ NO', 'GİDER NO'];
  var OLAY_SINIF = 'mmitimmmmpmiim', OLAY_ANH = { 0: 1, 2: 1 };
  // sözlüğü olmayan kaynak için: uygulamanın denetlediği bağlantılar
  var ILISKI_VARSAYILAN = [['EŞLEŞME', 'BAĞIŞÇI NO', 'BAĞIŞÇI', 'BAĞIŞÇI NO'], ['EŞLEŞME', 'HASTA KODU', 'HASTA', 'HASTA KODU'], ['ÜRÜN TAŞIMA', 'BAĞIŞÇI NO', 'BAĞIŞÇI', 'BAĞIŞÇI NO'], ['ÜRÜN TAŞIMA', 'HASTA KODU', 'HASTA', 'HASTA KODU'],
    ['ÜRÜN TAŞIMA', 'EŞLEŞME NO', 'EŞLEŞME', 'EŞLEŞME NO'], ['GİDER', 'BAĞIŞÇI NO', 'BAĞIŞÇI', 'BAĞIŞÇI NO'], ['GİDER', 'SÜREÇ NO', 'ÜRÜN TAŞIMA', 'SÜREÇ NO'], ['GİDER', 'EŞLEŞME NO', 'EŞLEŞME', 'EŞLEŞME NO'], ['GİDER', 'HASTA KODU', 'HASTA', 'HASTA KODU']];
  var SISTEM_TABLO = ['kurulum', 'kurulum_tablo', 'kurulum_sutun', 'kurulum_iliski', 'kurulum_denetim', 'kurulum_gecmis', 'kaynak_sayfa', 'kaynak_kontrol', 'iz', 'yetki_bolge', 'bolge_bildirim', 'bagisci_kimlik', 'tarih'];
  var ekSutun = function (E, ad) { if (!E) return -1; for (var j = 0; j < E.H.length; j++) if (bk(E.H[j]) === bk(ad)) return j; return -1; };

  /** bütün süreç olayları, kaynaktaki SÜREÇ OLAYLARI sayfasının düzeninde: bağışçıya göre, zaman sırasıyla numaralı (VK.olaylar ile aynı sıra kuralı) */
  PG.olaylar = function (K) {
    var VK = root.VK, L = [], son = {}, B = K.bagisci, H = K.hasta, kartB = {}, kartH = {};
    VK.olayGez({ es: K.es, mih: K.mih, mali: K.mali }, function (e) { L.push(e); });
    L.forEach(function (e, j) { var k = e.tur + ':' + e.i; e.sira = j; if (e.tarih != null && (son[k] == null || e.tarih > son[k])) son[k] = e.tarih; });
    L.forEach(function (e) {
      var k = e.tur + ':' + e.i, u = yaz(e.unit), hk = yaz(e.hasta), bi, hi;
      e.yer = e.tarih != null ? e.tarih : son[k] != null ? son[k] : -1; e.ank = VK.anahtar(u);
      // bağışçı ve hasta, kartındaki yazımla (kart yoksa kayıttaki yazımla)
      if (u && B) { if (!(u in kartB)) { bi = VK.bul(B, u); kartB[u] = bi >= 0 ? yaz(VK.alan(B, bi, 'BAĞIŞÇI NO')) || u : u; } u = kartB[u]; }
      if (hk && H) { if (!(hk in kartH)) { hi = VK.bul(H, hk); kartH[hk] = hi >= 0 ? yaz(VK.alan(H, hi, 'HASTA KODU')) || hk : hk; } hk = kartH[hk]; }
      e.unit = u; e.hasta = hk;
    });
    L.sort(function (x, y) { return (x.ank < y.ank ? -1 : x.ank > y.ank ? 1 : 0) || x.yer - y.yer || x.kod - y.kod || x.sira - y.sira; });
    var onceki = null, n = 0; L.forEach(function (e) { if (e.ank !== onceki) { onceki = e.ank; n = 0; } e.no = ++n; });
    return L;
  };
  /** çalışma kitabındaki bir sayfa, sütun sütun ve sözlük kodlu: uygulamanın saklamadığı büyük sayfa (SÜREÇ OLAYLARI) kurulumda özgün dosyadan okunur
   *  → Promise<{ sayfa, H, n, k: [[kod]], d: [[değer]], sat: [satır no] }> · sayfa yoksa null */
  PG.sayfaOku = function (wb, sayfa) {
    var ad = null, T = null, Mp = [];
    wb.sheetNames.forEach(function (a) { if (bk(a) === bk(sayfa)) ad = a; });
    if (!ad) return Promise.resolve(null);
    return wb.eachRow(ad, { maxCol: 200 }, function (r, c) {
      var q, v, kod;
      if (!T) {
        var H = []; Object.keys(c).forEach(function (x) { H[+x - 1] = yaz(c[x]); });
        for (q = 0; q < H.length; q++) { if (H[q] == null) H[q] = ''; Mp.push(new Map()); }
        T = { sayfa: ad, H: H, n: 0, k: H.map(function () { return []; }), d: H.map(function () { return []; }), sat: [] };
        return;
      }
      for (q = 0; q < T.H.length; q++) {
        v = c[q + 1]; kod = -1;
        if (v !== undefined && v !== null && v !== '') { if (typeof v === 'boolean') v = v ? 'DOĞRU' : 'YANLIŞ'; kod = Mp[q].get(v); if (kod === undefined) { kod = T.d[q].length; T.d[q].push(v); Mp[q].set(v, kod); } }
        T.k[q].push(kod);
      }
      T.sat.push(r); T.n++;
    }).then(function () { return T; });
  };
  var bosNull = function (v) { return v == null || v === '' ? null : v; };
  var olayDeger = function (e, j) {
    var VK = root.VK;
    switch (j) {
      case 0: return bosNull(e.unit); case 1: return bosNull(e.hasta); case 2: return e.no; case 3: return e.tarih == null ? null : e.tarih; case 4: return e.kod; case 5: return VK.OLAY[e.kod][0]; case 6: return VK.OLAY[e.kod][1];
      case 7: return bosNull(e.sonuc); case 8: return bosNull(e.ayrinti); case 9: return isNum(e.tutar) ? e.tutar : null; case 10: return bosNull(e.bkod); case 11: return bosNull(e.esNo); case 12: return bosNull(e.surecNo); default: return bosNull(e.gno);
    }
  };

  /** Kaynaktan model. K: { kunye, ek, es, mih, mali (KT tabloları), bagisci, hasta (kişi tabloları), sayfalar: { sayfa: satır }, kontrol: [{ ad, kaynak }], dosya }
   *  o: { uygulama: '1.0.110', zaman }
   *  → M: { tablolar: [{ ad, sayfa, tip, n, sutunlar: [{ ad, baslik, tur, sinif, … }], pk, k }], tablo: { sayfa: T }, iliskiler, notlar, hatalar, … } */
  PG.model = function (K, o) {
    o = o || {};
    var VK = root.VK, KT = root.KT, ek = K.ek || {}, notlar = [], hatalar = [], kaynaklar = [], i, j;
    var M = { surum: PG.SURUM, sema: PG.SEMA, uygulama: S(o.uygulama), zaman: o.zaman || Date.now(), dosya: S(K.dosya), kunye: K.kunye || {}, tablolar: [], tablo: {}, iliskiler: [], notlar: notlar, hatalar: hatalar,
      sayfalar: K.sayfalar || {}, kontrol: (K.kontrol || []).filter(function (z) { return z && z.ad && isNum(z.kaynak); }).map(function (z) { return { ad: S(z.ad), kaynak: z.kaynak }; }) };
    // sözlük: { 'sayfa|sütun': { tur, anahtar, aciklama, kaynak } }
    var soz = {}, Sz = ek['SÖZLÜK'];
    if (Sz) {
      var cT = ekSutun(Sz, 'TABLO'), cS = ekSutun(Sz, 'SÜTUN'), cV = ekSutun(Sz, 'VERİ TÜRÜ'), cA = ekSutun(Sz, 'ANAHTAR / BAĞLANTI'), cC = ekSutun(Sz, 'AÇIKLAMA'), cK = ekSutun(Sz, 'KAYNAK');
      if (cT >= 0 && cS >= 0) Sz.R.forEach(function (r) { soz[bk(r[cT]) + '|' + bk(r[cS])] = { tur: cV >= 0 ? r[cV] : null, anahtar: cA >= 0 ? yaz(r[cA]) : '', aciklama: cC >= 0 ? yaz(r[cC]) : '', kaynak: cK >= 0 ? yaz(r[cK]) : '' }; });
    }
    M.sozluk = Object.keys(soz).length;
    // kayıtlardaki bağışçı numarası ve hasta kodu kartındaki yazımla yazılır (uygulama büyük küçük harf ve boşluk ayırt etmeden aynı kişi sayar;
    // veritabanındaki bağlantı ise birebir yazım ister)
    var kartci = function (tur, sayfa, baslik) {
      var Kt = K[tur]; if (!Kt) return null;
      // yazımı birebir aynı kart varsa dokunulmaz (iki kartın numarası yalnız yazımda ayrılıyor olabilir); yoksa uygulamanın bulduğu kartın yazımı
      var onb = new Map(), an = VK.SEMA[tur].anahtar, n = 0, ca = VK.C(Kt, an), tam = new Set();
      if (ca >= 0 && Kt.d[ca]) Kt.d[ca].forEach(function (v) { tam.add(v); });
      var f = function (v) { if (typeof v !== 'string') return v; var r = onb.get(v); if (r === undefined) { r = v; if (!tam.has(v)) { var x = VK.bul(Kt, v); if (x >= 0) { r = VK.alan(Kt, x, an); if (typeof r !== 'string' || !r) r = v; } } onb.set(v, r); if (r !== v) { n++; f.n = n; } } return r; };
      f.n = 0; f.not = function () { if (f.n) notlar.push(sayfa + ' › ' + baslik + ': ' + f.n + ' farklı yazım, kartındaki yazıma eşitlendi'); };
      return f;
    };
    var kartciler = [];
    var kayit = function (tur) {
      var T = K[tur]; if (!T) return;
      var H = [], C = [], Kc = []; for (var c = 0; c < T.nc; c++) if (T.H[c] && !KT.gizliMi(T, c)) {
        H.push(T.H[c]); C.push(c);
        var kf = bk(T.H[c]) === bk('BAĞIŞÇI NO') ? kartci('bagisci', VK.SEMA[tur].sayfa, T.H[c]) : bk(T.H[c]) === bk('HASTA KODU') ? kartci('hasta', VK.SEMA[tur].sayfa, T.H[c]) : null; Kc.push(kf); if (kf) kartciler.push(kf);
      }
      kaynaklar.push({ sayfa: VK.SEMA[tur].sayfa, tip: 'kayit', kt: tur, H: H, n: T.n, an: VK.SEMA[tur].anahtar, al: function (r, q) { var v = KT.al(T, r, C[q]); return Kc[q] && v != null ? Kc[q](v) : v; },
        sira: function (r) { return T.sat[r] != null ? T.sat[r] : T.sonSatir + 1 + (r - T.n0); }, hesap: function (q) { return KT.hesapMi(T, C[q]) ? 1 : 0; } });
    };
    var kisi = function (tur) {
      var T = K[tur]; if (!T) return;
      var H = [], C = []; for (var c = 0; c < T.nc; c++) if (T.H[c] && !T.gz[c] && T.k[c]) { H.push(T.H[c]); C.push(c); }
      kaynaklar.push({ sayfa: VK.SEMA[tur].sayfa, tip: 'kisi', kt: tur, H: H, n: T.n, an: VK.SEMA[tur].anahtar, al: function (r, q) { return VK.al(T, r, C[q]); }, sira: function (r) { return r + 2; }, hesap: function (q) { return T.hs[C[q]] ? 1 : 0; } });
    };
    kisi('bagisci'); kisi('hasta'); kayit('es'); kayit('mih'); kayit('mali');
    // süreç olayları: kaynak dosyadaki sayfa (PG.sayfaOku ile okunmuşsa); özgün dosya yoksa uygulamanın kurallarıyla üretilir
    if (K.olay && K.olay.H && K.olay.k) {
      var Oy = K.olay, OH = [], OC = []; Oy.H.forEach(function (h, c) { if (h && !VK.gizliMi(h)) { OH.push(h); OC.push(c); } });
      kaynaklar.push({ sayfa: PG.OLAY_SAYFA, tip: 'olay', H: OH, n: Oy.n, al: function (r, q) { var kd = Oy.k[OC[q]][r]; return kd < 0 ? null : Oy.d[OC[q]][kd]; }, sira: function (r) { return Oy.sat[r]; }, hesap: function () { return 1; } });
      M.olayKaynak = 'dosya';
    } else if (K.es && K.mih && K.mali) {
      var OL = PG.olaylar(K);
      kaynaklar.push({ sayfa: PG.OLAY_SAYFA, tip: 'olay', H: PG.OLAY_H, n: OL.length, sinif: OLAY_SINIF, anh: OLAY_ANH, al: function (r, q) { return olayDeger(OL[r], q); }, sira: function (r) { return r + 2; }, hesap: function () { return 1; } });
      M.olayKaynak = 'kural';
      notlar.push('Süreç olayları kaynak dosyadaki sayfadan alınamadı (özgün dosya bu cihazda yok): uygulamanın kurallarıyla üretildi. Olay sayısı aynıdır; AYRINTI ve aynı günkü olayların sırası kaynaktaki sayfadan farklı olabilir');
    } else notlar.push('Süreç olayları alınmadı: kaynak dosyadaki sayfa ya da eşleşme, ürün taşıma ve gider tablolarının üçü birlikte gerekir');
    VK.EK.forEach(function (ad) {
      var E = ek[ad]; if (!E || !E.H) return;
      var H = [], C = []; E.H.forEach(function (h, c) { if (h && !VK.gizliMi(h)) { H.push(h); C.push(c); } });
      if (!H.length) return;
      kaynaklar.push({ sayfa: ad, tip: 'ek', H: H, n: E.R.length, al: function (r, q) { var v = E.R[r][C[q]]; return v === '' || v === undefined ? null : typeof v === 'boolean' ? (v ? 'DOĞRU' : 'YANLIŞ') : v; },
        sira: function (r) { return E.sat && E.sat[r] != null ? E.sat[r] : r + 2; }, hesap: function () { return 0; } });
      if (E.tasti) notlar.push(ad + ': sayfa satır sınırını aştı; yalnız ilk ' + E.R.length + ' satır alındı');
    });
    // tablolar: ad, sütunlar, türler
    var tabloAd = {}; SISTEM_TABLO.forEach(function (a) { tabloAd[a] = 1; });
    kaynaklar.forEach(function (Kn) {
      var var_ = {}, T = { ad: tekilAd(PG.adYap(Kn.sayfa), tabloAd), sayfa: Kn.sayfa, tip: Kn.tip, kt: Kn.kt || null, n: Kn.n, k: Kn, sutunlar: [], pk: null, pkNot: '', degerler: null, aciklama: '' };
      var St = Kn.H.map(function () { return { n: 0, sayi: 0, tam: 0, gun: 0, yazi: 0, iki: 0, enb: 0 }; }), nc = Kn.H.length, v, st, a;
      for (i = 0; i < Kn.n; i++) for (j = 0; j < nc; j++) {
        v = Kn.al(i, j); if (v == null) continue;
        st = St[j]; st.n++;
        if (typeof v === 'number') { st.sayi++; if (Math.floor(v) === v) st.tam++; if (gunMu(v)) st.gun++; a = Math.abs(v); if (a > st.enb) st.enb = a; if (parseFloat(v.toFixed(2)) === v) st.iki++; } else st.yazi++;
      }
      Kn.H.forEach(function (h, q) {
        var z = soz[bk(Kn.sayfa) + '|' + bk(h)] || {}, beyan = sinifOku(z.tur) || (Kn.sinif ? Kn.sinif.charAt(q) : null), tb = turBelirle(beyan, St[q], h);
        var anh = /b[iı]r[iı]nc[iı]l/.test(bk(z.anahtar)) || bk(z.anahtar) === 'anahtar' || !!(Kn.anh && Kn.anh[q]);
        T.sutunlar.push({ ad: tekilAd(PG.adYap(h), var_), baslik: h, j: q, tur: tb.tur, sinif: tb.sinif, beyan: beyan ? PG.SINIF_AD[beyan] : '', yaz: tb.yaz, oku: tb.oku, aykiri: tb.aykiri, not: tb.not, anahtar: anh, hesaplanan: Kn.hesap(q) ? 1 : 0,
          aciklama: z.aciklama || '', kaynak: z.kaynak || '', bag: /→/.test(z.anahtar || '') ? z.anahtar.replace(/^.*?→\s*/, '') : '', dolu: St[q].n });
        if (tb.not) notlar.push(Kn.sayfa + ' › ' + h + ': ' + tb.not);
      });
      // birincil anahtar: sözlükteki beyan (yoksa yapıdaki anahtar sütunu); dolu ve tekil değilse kurulmaz
      var P = T.sutunlar.filter(function (c) { return c.anahtar; });
      if (!P.length && Kn.an) { P = T.sutunlar.filter(function (c) { return bk(c.baslik) === bk(Kn.an); }); P.forEach(function (c) { c.anahtar = true; }); }
      if (P.length) {
        var gor = new Set(), bos = 0, cift = 0, tek = P.length === 1, deg = tek ? new Set() : null;
        for (i = 0; i < Kn.n; i++) {
          var anahtar = '', eksik = false;
          for (j = 0; j < P.length; j++) { v = Kn.al(i, P[j].j); if (v == null) { eksik = true; break; } anahtar += (j ? '\u001f' : '') + (typeof v === 'number' ? 'n' : 's') + v; }
          if (eksik) { bos++; continue; }
          if (gor.has(anahtar)) cift++; else { gor.add(anahtar); if (tek) deg.add(Kn.al(i, P[0].j)); }
        }
        T.pkBeyan = P.map(function (c) { return c.ad; }); T.pkBos = bos; T.pkCift = cift;
        if (!bos && !cift) { T.pk = T.pkBeyan; T.degerler = deg; }
        else { T.pkNot = (bos ? bos + ' satırda anahtar boş' : '') + (bos && cift ? ', ' : '') + (cift ? cift + ' anahtar yineleniyor' : ''); notlar.push(Kn.sayfa + ': birincil anahtar kurulmadı (' + P.map(function (c) { return c.baslik; }).join(' + ') + ': ' + T.pkNot + ')'); if (Kn.tip === 'kayit' || Kn.tip === 'kisi') hatalar.push(Kn.sayfa + ' › ' + P.map(function (c) { return c.baslik; }).join(' + ') + ': ' + T.pkNot); }
      }
      T.sutun = {}; T.sutunlar.forEach(function (c) { T.sutun[bk(c.baslik)] = c; });
      M.tablolar.push(T); M.tablo[bk(Kn.sayfa)] = T;
    });
    // ilişkiler: İLİŞKİLER sayfası (yoksa sözlükteki bağlantılar, o da yoksa uygulamanın denetlediği bağlantılar)
    var Il = ek['İLİŞKİLER'], HL = [];
    if (Il && ekSutun(Il, 'ÇOK TARAF: TABLO') >= 0) {
      var c1 = ekSutun(Il, 'ÇOK TARAF: TABLO'), c2 = ekSutun(Il, 'ÇOK TARAF: SÜTUN'), c3 = ekSutun(Il, 'TEK TARAF: TABLO'), c4 = ekSutun(Il, 'TEK TARAF: SÜTUN'), c5 = ekSutun(Il, 'AÇIKLAMA'), c6 = ekSutun(Il, 'POWER BI');
      Il.R.forEach(function (r) { HL.push([yaz(r[c1]), yaz(r[c2]), yaz(r[c3]), yaz(r[c4]), c5 >= 0 ? yaz(r[c5]) : '', c6 >= 0 ? yaz(r[c6]) : '']); });
    } else {
      M.tablolar.forEach(function (T) { T.sutunlar.forEach(function (c) { var m = /^(.+?)\s*›\s*(.+)$/.exec(c.bag); if (m) HL.push([T.sayfa, c.baslik, yaz(m[1]), yaz(m[2]), '', '']); }); });
      if (!HL.length) ILISKI_VARSAYILAN.forEach(function (z) { HL.push(z.concat(['', ''])); });
    }
    var gorulen = {};
    HL.forEach(function (z, no) {
      var R = { no: no + 1, cokSayfa: z[0], cokBaslik: z[1], tekSayfa: z[2], tekBaslik: z[3], aciklama: z[4], rapor: z[5], cok: null, tek: null, cokSutun: null, tekSutun: null, n: 0, yok: 0, kur: false, kisit: false, ozet: false, not: '' };
      var Tc = M.tablo[bk(z[0])], Tt = M.tablo[bk(z[2])], cc = Tc ? Tc.sutun[bk(z[1])] : null, ct = Tt ? Tt.sutun[bk(z[3])] : null, anh = bk(z[0]) + '|' + bk(z[1]) + '|' + bk(z[2]) + '|' + bk(z[3]);
      if (gorulen[anh]) return; gorulen[anh] = 1;
      M.iliskiler.push(R);
      if (bk(z[2]) === bk('TARİH')) { R.not = 'takvim bağı: veritabanında kısıt gerekmez (dt.tarih görünümü her günü verir)'; return; }
      if (!Tc || !Tt || !cc || !ct) { R.not = 'tablo ya da sütun bu kaynakta yok'; return; }
      R.cok = Tc.ad; R.tek = Tt.ad; R.cokSutun = cc.ad; R.tekSutun = ct.ad;
      var sayiMi = function (c) { return c.tur !== 'text' && c.tur !== 'date'; };
      if (!(Tt.pk && Tt.pk.length === 1 && Tt.pk[0] === ct.ad)) { R.not = 'tek taraftaki sütun tekil anahtar değil'; return; }
      if (cc.tur !== ct.tur && !(sayiMi(cc) && sayiMi(ct))) { R.not = 'sütun türleri farklı (' + cc.tur + ' / ' + ct.tur + ')'; R.uyumsuz = true; return; }
      var D = Tt.degerler, Kc = Tc.k, v;
      for (var r = 0; r < Kc.n; r++) { v = Kc.al(r, cc.j); if (v == null) continue; R.n++; if (!D.has(v)) R.yok++; }
      // tek taraf kayıtlardan üretilen bir özet tablosuysa (KBM, merkezler, kurye, harcama kalemi) kısıt kurulmaz: yeni kayıt yeni bir ad getirebilir
      R.ozet = Tt.tip === 'ek' && bk(Tt.sayfa) !== bk('BÖLGE');
      if (R.yok) { R.not = R.yok + ' kaydın karşılığı yok'; notlar.push('İlişki kurulmadı: ' + z[0] + ' › ' + z[1] + ' → ' + z[2] + ' › ' + z[3] + ' (' + R.not + ')'); }
      else { R.kur = true; R.kisit = !R.ozet; if (R.ozet) R.not = 'özet tablosu (kayıtlardan üretilir): bağlantı denetlenir, kısıt kurulmaz'; }
    });
    M.tablolar.forEach(function (T) { T.degerler = null; });
    kartciler.forEach(function (f) { f.not(); });
    M.satir = M.tablolar.reduce(function (a, T) { return a + T.n; }, 0);
    // T.C. Kimlik No: BAĞIŞÇI tablosunun yanındaki dizi (K.bagisci.tc; js/tckn.js). Tabloya sütun olarak girmez; kısıtlı tabloya ayrı yüklenir (PG.kimlikVeri)
    var Kim = kimlikTanim(M);
    M.kimlik = Kim && K.bagisci ? PG.kimlikSatirlar(K.bagisci, Kim.c.yaz) : [];
    return M;
  };
  /** tablo ve sütun: sayfa ve başlıktan (yoksa null) */
  PG.tablo = function (M, sayfa) { return M.tablo[bk(sayfa)] || null; };
  PG.sutun = function (M, sayfa, baslik) { var T = M.tablo[bk(sayfa)]; return T ? T.sutun[bk(baslik)] || null : null; };
  var sa = function (M, sayfa, baslik) { var c = PG.sutun(M, sayfa, baslik); return c ? c.ad : null; };

  /* ---------------- SQL: şema ---------------- */
  /** saklanan özetten (VK.ozet) modelin girdisi: künye, küçük sayfalar, sayfa listesi ve kaynak dosya sayıları (KONTROL 1. bölüm; yükleme denetiminden)
   *  → { dosya, kunye, ek, sayfalar, kontrol } · tablolar (es, mih, mali, bagisci, hasta) ve olay sayfası çağıran tarafından eklenir */
  PG.kaynakOzet = function (oz) {
    var L = (oz && oz.denetim && oz.denetim.L) || [];
    return { dosya: oz.dosya, kunye: oz.kunye, ek: oz.ek, sayfalar: oz.sayfalar || {},
      kontrol: L.filter(function (z) { return /mutabakat \(KONTROL\)/.test(S(z.g)) && isNum(z.k); }).map(function (z) { return { ad: z.ad, kaynak: z.k }; }) };
  };
  var kunyeYazi = function (M) { var Ku = M.kunye || {}; return (Ku.kapsam === 'BÖLGE' ? (Ku.bolgeAd || Ku.bolgeKod || '') + ' bölge dosyası' : 'Türkiye dosyası') + (Ku.surum ? ' · sürüm ' + Ku.surum : '') + (Ku.uretim ? ' · üretim ' + Ku.uretim : ''); };
  PG.sema = function (M) {
    var sm = M.sema, o = [], Ku = M.kunye || {};
    o.push('-- Donör Takip · PostgreSQL modeli ' + PG.SURUM + ' · ' + kunyeYazi(M));
    o.push('CREATE SCHEMA ' + sm + ';');
    o.push('COMMENT ON SCHEMA ' + sm + ' IS ' + d('Donör Takip · kök hücre veri kaynağı · ' + kunyeYazi(M) + ' · tablolar: ' + sm + '.kurulum_tablo, sütunlar: ' + sm + '.kurulum_sutun, denetim: SELECT * FROM ' + sm + '.denetim()') + ';');
    M.tablolar.forEach(function (T) {
      o.push('CREATE TABLE ' + sm + '.' + T.ad + ' (\n  dt_sira integer NOT NULL' + T.sutunlar.map(function (c) { return ',\n  ' + c.ad + ' ' + c.tur; }).join('') + '\n);');
      o.push('COMMENT ON TABLE ' + sm + '.' + T.ad + ' IS ' + d(T.sayfa + (T.tip === 'olay' ? (M.olayKaynak === 'dosya' ? ' · kaynak dosyadaki sayfa: üretim günündeki hâl' : ' · kayıt tablolarından uygulamanın kurallarıyla üretildi') : '')) + ';');
      o.push('COMMENT ON COLUMN ' + sm + '.' + T.ad + '.dt_sira IS ' + d('Kaynaktaki satır sırası (Excel satır numarası). Uygulama satırı bununla tanır.') + ';');
      T.sutunlar.forEach(function (c) { o.push('COMMENT ON COLUMN ' + sm + '.' + T.ad + '.' + c.ad + ' IS ' + d(c.baslik + (c.aciklama ? ' · ' + c.aciklama : '')) + ';'); });
    });
    o.push('CREATE TABLE ' + sm + '.kurulum (\n  kurulum_no integer PRIMARY KEY DEFAULT 1 CHECK (kurulum_no = 1),\n  zaman timestamptz NOT NULL DEFAULT now(),\n  kuran text NOT NULL DEFAULT session_user,\n  uygulama text,\n  model_surumu integer NOT NULL,\n' +
      '  kaynak_dosya text,\n  kaynak_surumu text,\n  yapi_surumu integer,\n  uretim_tarihi text,\n  kapsam text,\n  bolge_kodu text,\n  tablo_sayisi integer,\n  satir_sayisi bigint,\n  onceki_sema text,\n  denetim text,\n  yetki text\n);');
    o.push('COMMENT ON TABLE ' + sm + '.kurulum IS ' + d('Bu veritabanının kurulumu: ne zaman, kim, hangi kaynaktan. Tek satır.') + ';');
    o.push('CREATE TABLE ' + sm + '.kurulum_tablo (\n  sira integer PRIMARY KEY,\n  tablo name NOT NULL UNIQUE,\n  sayfa text NOT NULL,\n  tur text NOT NULL,\n  satir integer NOT NULL,\n  sutun integer NOT NULL,\n  anahtar text,\n  anahtar_notu text,\n  icerik_md5 text\n);');
    o.push('COMMENT ON TABLE ' + sm + '.kurulum_tablo IS ' + d('Tablolar: kaynaktaki sayfa adı, kurulumdaki satır sayısı ve içerik özeti (MD5).') + ';');
    o.push('CREATE TABLE ' + sm + '.kurulum_sutun (\n  tablo name NOT NULL,\n  sira integer NOT NULL,\n  sutun name NOT NULL,\n  baslik text NOT NULL,\n  tur text NOT NULL,\n  beyan text,\n  okuma text NOT NULL,\n  anahtar boolean NOT NULL,\n  hesaplanan boolean NOT NULL,\n' +
      '  dolu integer NOT NULL,\n  aykiri integer NOT NULL,\n  notu text,\n  aciklama text,\n  kaynak text,\n  PRIMARY KEY (tablo, sira),\n  UNIQUE (tablo, sutun)\n);');
    o.push('COMMENT ON TABLE ' + sm + '.kurulum_sutun IS ' + d('Sütunlar: kaynaktaki başlık, PostgreSQL türü, sözlükteki beyan, açıklama. aykiri: beyan edilen türe uymayan hücre sayısı.') + ';');
    o.push('CREATE TABLE ' + sm + '.kurulum_iliski (\n  iliski_no integer PRIMARY KEY,\n  cok_sayfa text NOT NULL,\n  cok_baslik text NOT NULL,\n  tek_sayfa text NOT NULL,\n  tek_baslik text NOT NULL,\n  cok_tablo name,\n  cok_sutun name,\n  tek_tablo name,\n  tek_sutun name,\n' +
      '  dolu integer NOT NULL,\n  karsiliksiz integer NOT NULL,\n  kisit boolean NOT NULL,\n  notu text,\n  aciklama text\n);');
    o.push('COMMENT ON TABLE ' + sm + '.kurulum_iliski IS ' + d('Tablolar arası bağlantılar (kaynaktaki İLİŞKİLER). kisit: yabancı anahtar kısıtı kuruldu mu.') + ';');
    o.push('CREATE TABLE ' + sm + '.kurulum_denetim (\n  sira integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n  grup text NOT NULL,\n  ad text NOT NULL,\n  beklenen text,\n  bulunan text,\n  sonuc text,\n  aciklama text\n);');
    o.push('COMMENT ON TABLE ' + sm + '.kurulum_denetim IS ' + d('Kurulum anındaki denetim: uygulamadaki tablolarla içerik karşılaştırması ve ' + sm + '.denetim() sonuçları.') + ';');
    o.push('CREATE TABLE ' + sm + '.kaynak_sayfa (\n  sira integer PRIMARY KEY,\n  sayfa text NOT NULL,\n  satir integer NOT NULL\n);');
    o.push('COMMENT ON TABLE ' + sm + '.kaynak_sayfa IS ' + d('Kaynak dosyanın kendi sayfa listesi (ANA SAYFA): sayfa ve satır sayısı.') + ';');
    o.push('CREATE TABLE ' + sm + '.kaynak_kontrol (\n  sira integer PRIMARY KEY,\n  ad text NOT NULL,\n  kaynak numeric NOT NULL\n);');
    o.push('COMMENT ON TABLE ' + sm + '.kaynak_kontrol IS ' + d('Kaynak dosyalarla mutabakat (KONTROL sayfasının 1. bölümü): kaynak Excel dosyalarındaki sayılar.') + ';');
    o.push('INSERT INTO ' + sm + '.kurulum (uygulama, model_surumu, kaynak_dosya, kaynak_surumu, yapi_surumu, uretim_tarihi, kapsam, bolge_kodu, tablo_sayisi, satir_sayisi) VALUES (' +
      [d(M.uygulama || null), PG.SURUM, d(M.dosya || null), d(Ku.surum || null), isNum(Ku.yapi) ? Math.round(Ku.yapi) : 'NULL', d(Ku.uretim || null), d(Ku.kapsam || null), d(Ku.bolgeKod || null), M.tablolar.length, M.satir].join(', ') + ');');
    o.push(PG.gecmisSql(sm));
    o.push('INSERT INTO ' + sm + ".kurulum_gecmis (olay, model_surumu, aciklama) VALUES ('KURULUM', " + PG.SURUM + ', ' + d(M.dosya || null) + ');');
    var satirlar = function (tablo, sutunlar, L) { for (var p = 0; p < L.length; p += 200) o.push('INSERT INTO ' + sm + '.' + tablo + ' (' + sutunlar + ') VALUES\n' + L.slice(p, p + 200).join(',\n') + ';'); };
    satirlar('kurulum_tablo', 'sira, tablo, sayfa, tur, satir, sutun, anahtar, anahtar_notu', M.tablolar.map(function (T, n) {
      return '(' + [n + 1, d(T.ad), d(T.sayfa), d(T.tip), T.n, T.sutunlar.length, d(T.pk ? T.pk.join(', ') : null), d(T.pkNot || null)].join(', ') + ')'; }));
    var SL = []; M.tablolar.forEach(function (T) { T.sutunlar.forEach(function (c, n) {
      SL.push('(' + [d(T.ad), n + 1, d(c.ad), d(c.baslik), d(c.tur), d(c.beyan || null), d(c.oku), c.anahtar ? 'true' : 'false', c.hesaplanan ? 'true' : 'false', c.dolu, c.aykiri, d(c.not || null), d(c.aciklama || null), d(c.kaynak || null)].join(', ') + ')'); }); });
    satirlar('kurulum_sutun', 'tablo, sira, sutun, baslik, tur, beyan, okuma, anahtar, hesaplanan, dolu, aykiri, notu, aciklama, kaynak', SL);
    if (M.iliskiler.length) satirlar('kurulum_iliski', 'iliski_no, cok_sayfa, cok_baslik, tek_sayfa, tek_baslik, cok_tablo, cok_sutun, tek_tablo, tek_sutun, dolu, karsiliksiz, kisit, notu, aciklama', M.iliskiler.map(function (R) {
      return '(' + [R.no, d(R.cokSayfa), d(R.cokBaslik), d(R.tekSayfa), d(R.tekBaslik), d(R.cok), d(R.cokSutun), d(R.tek), d(R.tekSutun), R.n, R.yok, R.kisit ? 'true' : 'false', d(R.not || null), d(R.aciklama || null)].join(', ') + ')'; }));
    var SY = Object.keys(M.sayfalar).filter(function (a) { return isNum(M.sayfalar[a]); });
    if (SY.length) satirlar('kaynak_sayfa', 'sira, sayfa, satir', SY.map(function (a, n) { return '(' + [n + 1, d(a), Math.round(M.sayfalar[a])].join(', ') + ')'; }));
    if (M.kontrol.length) satirlar('kaynak_kontrol', 'sira, ad, kaynak', M.kontrol.map(function (z, n) { return '(' + [n + 1, d(z.ad), sayiYaz(z.kaynak)].join(', ') + ')'; }));
    return o.join('\n') + '\n';
  };

  /* ---------------- SQL: veri (COPY) ----------------
   * Her satırın özeti: md5(dt_sira ␟ alan ␟ alan …), boş alan ␞ · tablonun özeti: satır özetlerinin sırayla birleşiminin md5’i. */
  var BOS = '\u001e', AYR = '\u001f';
  PG.kopyaSql = function (M, T) { return 'COPY ' + M.sema + '.' + T.ad + ' (dt_sira, ' + T.sutunlar.map(function (c) { return c.ad; }).join(', ') + ') FROM STDIN'; };
  /** tablonun verisi parça parça (COPY metin biçimi) parca(yazı)’ya verilir → { sql, n, md5 } · o: { parca: bayt eşiği } */
  PG.veri = function (M, T, parca, o) {
    var C = T.sutunlar, nc = C.length, Kn = T.k, buf = [], boy = 0, esik = (o && o.parca) || 262144, ozet = new Md5(), h32 = new Uint8Array(32), i, j, v, s, ham, kop, hx, sira, gor = {};
    for (i = 0; i < Kn.n; i++) {
      sira = Kn.sira(i);
      if (gor[sira]) throw new Error(T.sayfa + ': satır sırası yineleniyor (' + sira + ')');
      gor[sira] = 1;
      ham = String(sira); kop = ham;
      for (j = 0; j < nc; j++) {
        v = Kn.al(i, C[j].j);
        if (v == null) { ham += AYR + BOS; kop += '\t\\N'; } else { s = C[j].yaz(v); ham += AYR + s; kop += '\t' + kacis(s); }
      }
      hx = PG.md5(ham); for (j = 0; j < 32; j++) h32[j] = hx.charCodeAt(j);
      ozet.ekle(h32, 32);
      buf.push(kop); boy += kop.length + 1;
      if (boy >= esik) { parca(buf.join('\n') + '\n'); buf = []; boy = 0; }
    }
    if (buf.length) parca(buf.join('\n') + '\n');
    T.md5 = ozet.bitir(); T.yazilan = Kn.n;
    return { sql: PG.kopyaSql(M, T), n: Kn.n, md5: T.md5 };
  };
  // veritabanında aynı özet
  var satirOzetSql = function (T, x) {
    return "md5(concat_ws(E'\\x1f', " + x + '.dt_sira::text' + T.sutunlar.map(function (c) {
      return ', coalesce(' + (c.tur === 'text' ? x + '.' + c.ad : c.tur === 'date' ? 'to_char(' + x + '.' + c.ad + ", 'YYYY-MM-DD')" : x + '.' + c.ad + '::text') + ", E'\\x1e')"; }).join('') + '))';
  };
  PG.ozetSql = function (M, T) { return "(SELECT md5(coalesce(string_agg(" + satirOzetSql(T, 'x') + ", '' ORDER BY x.dt_sira), '')) FROM " + M.sema + '.' + T.ad + ' x)'; };

  /* ---------------- SQL: anahtarlar, ilişkiler, dizinler ---------------- */
  PG.kisit = function (M) {
    var sm = M.sema, o = [], dizin = {};
    M.tablolar.forEach(function (T) {
      if (T.pk) o.push('ALTER TABLE ' + sm + '.' + T.ad + ' ADD PRIMARY KEY (' + T.pk.join(', ') + ');');
      o.push('ALTER TABLE ' + sm + '.' + T.ad + ' ADD UNIQUE (dt_sira);');
    });
    M.iliskiler.forEach(function (R) {
      if (!R.cok) return;
      var Tc = null; M.tablolar.forEach(function (T) { if (T.ad === R.cok) Tc = T; });
      if (R.kisit) o.push('ALTER TABLE ' + sm + '.' + R.cok + ' ADD FOREIGN KEY (' + R.cokSutun + ') REFERENCES ' + sm + '.' + R.tek + ' (' + R.tekSutun + ') DEFERRABLE INITIALLY DEFERRED;');
      var a = R.cok + '.' + R.cokSutun;
      if (!dizin[a] && !(Tc.pk && Tc.pk[0] === R.cokSutun)) { dizin[a] = 1; o.push('CREATE INDEX ON ' + sm + '.' + R.cok + ' (' + R.cokSutun + ');'); }
    });
    M.tablolar.forEach(function (T) { o.push('ANALYZE ' + sm + '.' + T.ad + ';'); });
    return o.join('\n') + '\n';
  };

  /* ---------------- SQL: işlevler, denetim, takvim ---------------- */
  var BOLGE19 = function () { return root.VK.BOLGE_KOD.concat(['GNM']); };
  PG.islev = function (M) {
    var sm = M.sema, o = [], Ku = M.kunye || {}, L = [], VK = root.VK;
    var dA = sa(M, 'DOSYA BİLGİSİ', 'ANAHTAR'), dD = sa(M, 'DOSYA BİLGİSİ', 'DEĞER'), dosya = PG.tablo(M, 'DOSYA BİLGİSİ'), kunyeVar = !!(dosya && dA && dD);
    o.push('CREATE FUNCTION ' + sm + ".sayi(v text) RETURNS numeric LANGUAGE sql IMMUTABLE AS $f$\n  SELECT CASE\n    WHEN t ~ '^-?[0-9]{1,3}(\\.[0-9]{3})+(,[0-9]+)?$' THEN replace(replace(t, '.', ''), ',', '.')::numeric\n" +
      "    WHEN t ~ '^-?[0-9]+,[0-9]+$' THEN replace(t, ',', '.')::numeric\n    WHEN t ~ '^-?[0-9]+(\\.[0-9]+)?$' THEN t::numeric END\n  FROM (SELECT regexp_replace(coalesce(v, ''), '\\s', '', 'g') AS t) x\n$f$;");
    o.push('COMMENT ON FUNCTION ' + sm + '.sayi(text) IS ' + d('Yazıdaki sayı (1.234,56 ve 1234.56 yazımları); sayı değilse NULL.') + ';');
    o.push('CREATE FUNCTION ' + sm + '.kunye(a text) RETURNS text LANGUAGE sql STABLE AS $f$\n  SELECT ' + (kunyeVar ? 'k.' + dD + ' FROM ' + sm + '.' + dosya.ad + ' k WHERE k.' + dA + ' = a' : 'NULL::text') + '\n$f$;');
    o.push('COMMENT ON FUNCTION ' + sm + '.kunye(text) IS ' + d('Kaynağın künyesindeki (DOSYA BİLGİSİ) değer.') + ';');
    o.push('CREATE FUNCTION ' + sm + '.denetim_satir(g text, a text, k numeric, u numeric, para boolean, eski boolean, guncel boolean)\nRETURNS TABLE (grup text, ad text, beklenen text, bulunan text, sonuc text, aciklama text) LANGUAGE sql IMMUTABLE AS $f$\n' +
      "  SELECT g, a,\n    CASE WHEN k IS NULL THEN NULL WHEN para THEN to_char(round(k, 2), 'FM9999999999999990.00') WHEN k = trunc(k) THEN trunc(k)::bigint::text ELSE k::text END,\n" +
      "    CASE WHEN u IS NULL THEN NULL WHEN para THEN to_char(round(u, 2), 'FM9999999999999990.00') WHEN u = trunc(u) THEN trunc(u)::bigint::text ELSE u::text END,\n" +
      "    CASE WHEN k IS NULL OR u IS NULL THEN 'BİLGİ' WHEN (para AND abs(k - u) < 0.005) OR (NOT para AND k = u) THEN 'TAMAM' WHEN eski AND guncel THEN 'BİLGİ' ELSE 'FARK' END,\n" +
      "    CASE WHEN k IS NULL THEN 'kaynakta bu sayı yok' WHEN u IS NULL THEN 'hesaplanamadı' WHEN (para AND abs(k - u) < 0.005) OR (NOT para AND k = u) THEN ''\n" +
      "      WHEN eski AND guncel THEN 'kaynak uygulamada güncellendi: bu sayı üretim günündeki hâldir' ELSE '' END\n$f$;");
    // dt.denetim(): uygulamadaki yükleme denetiminin SQL karşılığı
    // işlev gövdesi $f$ … $f$ arasındadır: kaynaktan gelen adlardaki dolar işareti gövdeyi kapatamasın diye atılır
    var dz = function (y) { return S(y).replace(/\$/g, ''); };
    var ekle = function (grup, ad, k, u, para, eski) { L.push('  RETURN QUERY SELECT * FROM ' + sm + '.denetim_satir(' + [d(dz(grup)), d(dz(ad)), '(' + k + ')::numeric', '(' + u + ')::numeric', para ? 'true' : 'false', eski ? 'true' : 'false', 'guncel'].join(', ') + ');'); };
    var kn = function (a) { return 'SELECT ' + sm + '.sayi(' + sm + '.kunye(' + d(a) + '))'; };
    var T = function (sayfa) { return PG.tablo(M, sayfa); }, say = function (t, kosul) { return 'SELECT count(*) FROM ' + sm + '.' + t.ad + ' x' + (kosul ? ' WHERE ' + kosul : ''); };
    var sayim = function (t) { var c = t ? t.sutun[bk('SAYIMA GİRER')] : null; return c ? "upper(btrim(x." + c.ad + ")) = 'EVET'" : null; };
    var B = T('BAĞIŞÇI'), H = T('HASTA'), E = T('EŞLEŞME'), Mi = T('ÜRÜN TAŞIMA'), F = T('GİDER'), Ol = T(PG.OLAY_SAYFA), Uy = T('VERİ UYARILARI'), Bl = T('BÖLGE'), Oz = T('BÖLGE ÖZET');
    var g1 = 'Kayıt sayıları (kaynağın künyesi)';
    if (kunyeVar) {
      if (B) ekle(g1, 'Bağışçı', kn('BAĞIŞÇI SATIRI'), say(B)); if (H) ekle(g1, 'Hasta', kn('HASTA SATIRI'), say(H)); if (E) ekle(g1, 'Eşleşme', kn('EŞLEŞME SATIRI'), say(E)); if (Mi) ekle(g1, 'Ürün taşıma süreci', kn('ÜRÜN TAŞIMA SATIRI'), say(Mi));
      if (F) ekle(g1, 'Gider kaydı', kn('GİDER SATIRI'), say(F));
      if (E) ekle(g1, 'Eşleşme: sayıma giren', kn('EŞLEŞME: SAYIMA GİREN'), say(E, sayim(E))); if (Mi) ekle(g1, 'Ürün taşıma: sayıma giren', kn('ÜRÜN TAŞIMA: SAYIMA GİREN'), say(Mi, sayim(Mi)));
      if (F) { ekle(g1, 'Gider: sayıma giren', kn('GİDER: SAYIMA GİREN'), say(F, sayim(F)));
        var ft = F.sutun[bk('TUTAR (TL)')]; if (ft && ft.tur !== 'text') ekle(g1, 'Gider: sayıma giren tutar (₺)', kn('GİDER: SAYIMA GİREN TUTAR (TL)'), 'SELECT coalesce(round(sum(x.' + ft.ad + '), 2), 0) FROM ' + sm + '.' + F.ad + ' x' + (sayim(F) ? ' WHERE ' + sayim(F) : ''), true); }
      if (Ol) ekle(g1, 'Süreç olayı', kn('SÜREÇ OLAYI SATIRI'), say(Ol), false, true);
      if (Uy) ekle(g1, 'Veri uyarısı', kn('VERİ UYARISI SATIRI'), say(Uy));
    }
    var g3 = 'Anahtarlar ve ilişkiler';
    M.tablolar.forEach(function (t) { if (!t.pkBeyan) return; ekle(g3, t.sayfa + ': ' + t.pkBeyan.join(' + ') + ' dolu ve tekil', say(t), 'SELECT count(DISTINCT (' + t.pkBeyan.map(function (a) { return 'x.' + a; }).join(', ') + ')) FROM ' + sm + '.' + t.ad + ' x WHERE ' + t.pkBeyan.map(function (a) { return 'x.' + a + ' IS NOT NULL'; }).join(' AND ')); });
    M.iliskiler.forEach(function (R) {
      if (!R.cok || R.uyumsuz) return;
      ekle(g3, R.cokSayfa + ' › ' + R.cokBaslik + ' → ' + R.tekSayfa + ' › ' + R.tekBaslik, 'SELECT count(*) FROM ' + sm + '.' + R.cok + ' x WHERE x.' + R.cokSutun + ' IS NOT NULL',
        'SELECT count(*) FROM ' + sm + '.' + R.cok + ' x WHERE x.' + R.cokSutun + ' IS NOT NULL AND EXISTS (SELECT 1 FROM ' + sm + '.' + R.tek + ' y WHERE y.' + R.tekSutun + ' = x.' + R.cokSutun + ')', false, R.ozet);
    });
    // bölgeler (yalnız Türkiye dosyası): BÖLGE sayfasındaki sayılar 18 bölgenin ve Genel Müdürlüğün kendi kayıtlarıdır
    var bK = Bl ? Bl.sutun[bk('BÖLGE KODU')] : null;
    if (Ku.kapsam !== 'BÖLGE' && Bl && bK) {
      var g4 = 'Bölgeler (BÖLGE sayfası)', kodlar = '(VALUES ' + BOLGE19().map(function (k) { return '(' + d(k) + ')'; }).join(', ') + ') v(kod) LEFT JOIN ' + sm + '.' + Bl.ad + ' b ON b.' + bK.ad + ' = v.kod';
      var olc = function (ad, alan, t, kodAlan, tutarAlan) {
        var c = Bl.sutun[bk(alan)], ck = t ? t.sutun[bk(kodAlan)] : null, cu = tutarAlan && t ? t.sutun[bk(tutarAlan)] : null; if (!c || c.tur === 'text' || !ck || (tutarAlan && (!cu || cu.tur === 'text'))) return;
        var u = cu ? 'coalesce((SELECT round(sum(x.' + cu.ad + '), 2) FROM ' + sm + '.' + t.ad + ' x WHERE x.' + ck.ad + ' = v.kod), 0)' : '(SELECT count(*) FROM ' + sm + '.' + t.ad + ' x WHERE x.' + ck.ad + ' = v.kod)';
        ekle(g4, ad + ' · 18 bölge ve Genel Müdürlük', '19', 'SELECT count(*) FROM ' + kodlar + ' WHERE ' + (cu ? 'abs(coalesce(b.' + c.ad + ', 0) - ' + u + ') < 0.005' : 'coalesce(b.' + c.ad + ', 0) = ' + u), false, true);
      };
      olc('Bağışçı sayısı', 'BAĞIŞÇI SAYISI', B, 'BÖLGE KODU'); olc('Eşleşme sayısı (sorumlu bölge)', 'EŞLEŞME SAYISI', E, 'SORUMLU BÖLGE KODU'); olc('Ürün taşıma süreci (takip eden bölge)', 'ÜRÜN TAŞIMA SÜREÇ SAYISI', Mi, 'TAKİP EDEN BÖLGE KODU');
      olc('Toplam gider (₺)', 'TOPLAM GİDER (TL)', F, 'BÖLGE KODU', 'TUTAR (TL)');
    }
    // yıllar (BÖLGE ÖZET: Türkiye dosyasında TÜRKİYE TOPLAMI satırları, bölge dosyasında bölgenin satırları)
    var oK = Oz ? Oz.sutun[bk('BÖLGE KODU')] : null, oY = Oz ? Oz.sutun[bk('YIL')] : null;
    if (Oz && oK && oY && oY.tur !== 'text') {
      var g5 = 'Yıllar (BÖLGE ÖZET)', hedef = d(Ku.kapsam === 'BÖLGE' ? S(Ku.bolgeKod) : 'TR'), kosul = 'o.' + oK.ad + ' = ' + hedef + ' AND o.' + oY.ad + ' IS NOT NULL';
      var yilOlc = function (ad, alan, t, tarihAlan, tutarAlan) {
        var c = Oz.sutun[bk(alan)], ct = t ? t.sutun[bk(tarihAlan)] : null, cu = tutarAlan && t ? t.sutun[bk(tutarAlan)] : null; if (!c || c.tur === 'text' || !ct || ct.tur !== 'date' || (tutarAlan && (!cu || cu.tur === 'text'))) return;
        var sz = (sayim(t) ? sayim(t) + ' AND ' : '') + 'extract(year FROM x.' + ct.ad + ') = o.' + oY.ad;
        var u = cu ? 'coalesce((SELECT round(sum(x.' + cu.ad + '), 2) FROM ' + sm + '.' + t.ad + ' x WHERE ' + sz + '), 0)' : '(SELECT count(*) FROM ' + sm + '.' + t.ad + ' x WHERE ' + sz + ')';
        ekle(g5, ad, 'SELECT count(*) FROM ' + sm + '.' + Oz.ad + ' o WHERE ' + kosul, 'SELECT count(*) FROM ' + sm + '.' + Oz.ad + ' o WHERE ' + kosul + ' AND ' + (cu ? 'abs(coalesce(o.' + c.ad + ', 0) - ' + u + ') < 0.005' : 'coalesce(o.' + c.ad + ', 0) = ' + u), false, true);
      };
      yilOlc('Eşleşme (talep yılı) · tutan yıl', 'EŞLEŞME', E, 'TALEP TARİHİ'); yilOlc('Ürün taşıma süreci (talep yılı) · tutan yıl', 'ÜRÜN TAŞIMA SÜRECİ', Mi, 'TALEBİN GELDİĞİ TARİH'); yilOlc('Toplam gider (₺) · tutan yıl', 'TOPLAM GİDER (TL)', F, 'TARİH', 'TUTAR (TL)');
    }
    o.push('CREATE FUNCTION ' + sm + '.denetim() RETURNS TABLE (grup text, ad text, beklenen text, bulunan text, sonuc text, aciklama text) LANGUAGE plpgsql STABLE AS $f$\n#variable_conflict use_column\nDECLARE guncel boolean;\nBEGIN\n' +
      '  guncel := coalesce(btrim(' + sm + '.kunye(' + d(VK.KUNYE_UYG[0]) + ")) <> '', false);\n" + L.join('\n') + '\n  RETURN;\nEND\n$f$;');
    o.push('COMMENT ON FUNCTION ' + sm + '.denetim() IS ' + d('Veritabanındaki kayıtlar kaynağın künyesiyle, anahtarlarla, ilişkilerle, bölge ve yıl toplamlarıyla tutuyor mu. SELECT * FROM ' + sm + '.denetim(); sonuç: TAMAM / FARK / BİLGİ.') + ';');
    // takvim
    o.push('CREATE VIEW ' + sm + ".tarih AS\n  SELECT g::date AS tarih, extract(year FROM g)::integer AS yil, extract(month FROM g)::integer AS ay,\n    (ARRAY['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'])[extract(month FROM g)::integer] AS ay_adi,\n" +
      "    'Ç' || extract(quarter FROM g)::integer AS ceyrek, to_char(g, 'YYYY-MM') AS donem, extract(week FROM g)::integer AS hafta, extract(day FROM g)::integer AS gun,\n" +
      "    (ARRAY['Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi','Pazar'])[extract(isodow FROM g)::integer] AS gun_adi, CASE WHEN extract(isodow FROM g) >= 6 THEN 'EVET' ELSE 'HAYIR' END AS hafta_sonu\n" +
      "  FROM generate_series(timestamp '2010-01-01', date_trunc('year', localtimestamp) + interval '3 years' - interval '1 day', interval '1 day') g;");
    o.push('COMMENT ON VIEW ' + sm + '.tarih IS ' + d('Takvim (2010’dan iki yıl sonrasının sonuna kadar her gün): yıl, ay, çeyrek, dönem, ISO hafta, gün adı. Tarih sütunlarıyla birleştirmek için.') + ';');
    return o.join('\n') + '\n';
  };

  /* ---------------- SQL: iz kaydı ---------------- */
  PG.izTablolari = function (M) { return M.tablolar.filter(function (T) { return T.tip !== 'olay'; }); };
  PG.iz = function (M) {
    var sm = M.sema, o = [];
    o.push('CREATE TABLE ' + sm + ".iz (\n  iz_no bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n  zaman timestamptz NOT NULL DEFAULT clock_timestamp(),\n  islem_no bigint NOT NULL DEFAULT txid_current(),\n  kullanici text NOT NULL DEFAULT session_user,\n" +
      "  uygulama text DEFAULT current_setting('application_name', true),\n  tablo name NOT NULL,\n  dt_sira integer,\n  anahtar text,\n  islem text NOT NULL CHECK (islem IN ('EKLE', 'DEĞİŞTİR', 'SİL')),\n  eski jsonb,\n  yeni jsonb\n);");
    o.push('COMMENT ON TABLE ' + sm + '.iz IS ' + d('İz kaydı: kurulumdan sonra tablolardaki her ekleme, değişiklik ve silme. eski / yeni: yalnız değişen sütunlar (değişiklikte) ya da satırın tamamı.') + ';');
    o.push('CREATE INDEX ON ' + sm + '.iz (tablo, anahtar);');
    o.push('CREATE FUNCTION ' + sm + '.iz_yaz() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $f$\nDECLARE e jsonb; y jsonb;\nBEGIN\n' +
      "  IF TG_OP = 'INSERT' THEN\n    y := to_jsonb(NEW);\n    INSERT INTO " + sm + ".iz (tablo, dt_sira, anahtar, islem, yeni) VALUES (TG_TABLE_NAME, NEW.dt_sira, CASE WHEN TG_NARGS > 0 THEN y ->> TG_ARGV[0] END, 'EKLE', jsonb_strip_nulls(y - 'dt_sira'));\n    RETURN NEW;\n" +
      "  ELSIF TG_OP = 'UPDATE' THEN\n    SELECT jsonb_object_agg(n.key, n.value), jsonb_object_agg(n.key, s.value) INTO y, e FROM jsonb_each(to_jsonb(NEW)) n JOIN jsonb_each(to_jsonb(OLD)) s ON s.key = n.key WHERE n.value IS DISTINCT FROM s.value;\n" +
      "    IF y IS NULL THEN RETURN NEW; END IF;\n    INSERT INTO " + sm + ".iz (tablo, dt_sira, anahtar, islem, eski, yeni) VALUES (TG_TABLE_NAME, OLD.dt_sira, CASE WHEN TG_NARGS > 0 THEN to_jsonb(OLD) ->> TG_ARGV[0] END, 'DEĞİŞTİR', e, y);\n    RETURN NEW;\n" +
      "  ELSE\n    e := to_jsonb(OLD);\n    INSERT INTO " + sm + ".iz (tablo, dt_sira, anahtar, islem, eski) VALUES (TG_TABLE_NAME, OLD.dt_sira, CASE WHEN TG_NARGS > 0 THEN e ->> TG_ARGV[0] END, 'SİL', jsonb_strip_nulls(e - 'dt_sira'));\n    RETURN OLD;\n  END IF;\nEND\n$f$;");
    PG.izTablolari(M).forEach(function (T) {
      o.push('CREATE TRIGGER dt_iz AFTER INSERT OR UPDATE OR DELETE ON ' + sm + '.' + T.ad + ' FOR EACH ROW EXECUTE FUNCTION ' + sm + '.iz_yaz(' + (T.pk && T.pk.length === 1 ? d(T.pk[0]) : '') + ');');
    });
    return o.join('\n') + '\n';
  };

  /* ---------------- SQL: roller, satır güvenliği, bölge görünümü, bölge bildirimi ----------------
   * Bölge kullanıcısı (dt_bolge) veritabanında, bölge dosyasında bulunan kayıtların aynısını görür. Kurallar kaynağın 18 bölge dosyasından
   * çıkarılmış ve o dosyalarla satır satır sınanmıştır (c: bölgenin kodu):
   *   EŞLEŞME         sorumlu bölgesi c · bağışın yapıldığı bölge c (başka bölgeye devredilen kayıt) · bağışçısının kartındaki bölge c ·
   *                   bölgenin doğrudan gördüğü bir sürecin eşleşmesi (bağlı süreç)
   *   ÜRÜN TAŞIMA     doğrudan: takip eden bölge c · kuryesi c · bağışçının sorumlu bölgesi c · bağışçısının kartındaki bölge c · giderini c’nin
   *                   ödediği süreç · ayrıca bölgenin gördüğü bir eşleşmenin süreci (bağlı eşleşme)
   *   GİDER           bölgenin gideri · bölgenin takip ettiği ya da (kuryeliğini yapmadığı ve) bağışçısı bölgeden olan sürecin başka bölgece
   *                   ödenen gideri
   *   BAĞIŞÇI         kartındaki bölge c · bölgenin gördüğü eşleşme, süreç ve giderlerin bağışçıları · HASTA: o kayıtların hastaları
   *   SÜREÇ OLAYLARI  eşleşmesi görülen olaylar (gider olayında gideri de görülüyorsa) · VERİ UYARILARI: konusu olan kayıt görülüyorsa
   *   KURYE           bölgenin kuryeleri ve bölgenin gördüğü süreçlerde görev alan kuryeler · BÖLGE ÖZET: bölgenin satırları ve Türkiye toplamı
   * Kurallar birbirine bağlıdır (eşleşme ↔ süreç); politikaların içine yazılırsa politikalar birbirini çağırır. Bu yüzden anahtar kümesi
   * döndüren işlevlerde durur:
   *   dt.b_<tablo>(kodlar)   verilen bölgelerin göreceği kayıtların anahtarları (yalnız bütün tabloları okuyan roller çağırabilir)
   *   dt.bolgem_<tablo>()    oturumdaki bölge kullanıcısının göreceği anahtarlar (politikalar bunu kullanır; sorguda bir kez hesaplanır)
   * Bölge ana tablolara yazamaz; güncel kayıtlarını dt.bolge_bildirim tablosuna bildirim olarak gönderir (içerik: uygulamanın bölge bildirimi,
   * kendi bütünlük özetiyle). Koordinasyon bildirimi alır (alindi), mutabakatta Türkiye tablosuna işler (islendi). */
  var dolarsiz = function (y) { return S(y).replace(/\$/g, ''); };   // $f$ … $f$ gövdesine giren yazı gövdeyi kapatamasın
  PG.BILDIRIM_TUR = 'donortakip-bolge-bildirimi';   // BK.BILDIRIM
  PG.BILDIRIM_SAKLA = 3;                             // bölge başına içeriği saklanan son bildirim sayısı (öncekilerin künyesi kalır)
  var BOLGE_SUTUN = [['EŞLEŞME', 'eNo', 'EŞLEŞME NO'], ['EŞLEŞME', 'eBag', 'BAĞIŞÇI NO'], ['EŞLEŞME', 'eHas', 'HASTA KODU'], ['EŞLEŞME', 'eBb', 'BAĞIŞ BÖLGESİ', 1], ['EŞLEŞME', 'eSor', 'SORUMLU BÖLGE KODU', 1],
    ['ÜRÜN TAŞIMA', 'uNo', 'SÜREÇ NO'], ['ÜRÜN TAŞIMA', 'uBag', 'BAĞIŞÇI NO'], ['ÜRÜN TAŞIMA', 'uHas', 'HASTA KODU'], ['ÜRÜN TAŞIMA', 'uEs', 'EŞLEŞME NO'], ['ÜRÜN TAŞIMA', 'uTak', 'TAKİP EDEN BÖLGE KODU', 1],
    ['ÜRÜN TAŞIMA', 'uKur', 'KURYE BÖLGE KODU', 1], ['ÜRÜN TAŞIMA', 'uSor', 'BAĞIŞÇI SORUMLU BÖLGE KODU', 1],
    ['GİDER', 'gNo', 'GİDER NO'], ['GİDER', 'gBol', 'BÖLGE KODU', 1], ['GİDER', 'gSur', 'SÜREÇ NO'], ['GİDER', 'gBag', 'BAĞIŞÇI NO'], ['GİDER', 'gHas', 'HASTA KODU'],
    ['BAĞIŞÇI', 'bNo', 'BAĞIŞÇI NO'], ['BAĞIŞÇI', 'bBol', 'BÖLGE KODU', 1], ['HASTA', 'hNo', 'HASTA KODU'], ['BÖLGE', 'lKod', 'BÖLGE KODU', 1], ['BÖLGE', 'lAd', 'BÖLGE', 1]];
  /** bölge görünümünün dayandığı sütunlar modelde var mı → { tam, eksik: ['SAYFA › BAŞLIK'], s: { kısa ad: sütun } } (4. öğe 1: bölge kodu / adı, metin olmalı) */
  PG.bolgeSutun = function (M) {
    var s = {}, eksik = [];
    BOLGE_SUTUN.forEach(function (z) { var c = PG.sutun(M, z[0], z[2]); if (!c || (z[3] && c.tur !== 'text')) eksik.push(z[0] + ' › ' + z[2]); else s[z[1]] = c; });
    return { tam: !eksik.length, eksik: eksik, s: s };
  };
  /** bölge görünümü işlevleri → { sql: [yazı], kural: { tablo adı: politika koşulu }, tam } · tam değilse (kaynakta sütun eksik) yalın kurallar */
  var bolgeGorunum = function (M) {
    var sm = M.sema, tam = sm + '.', o = [], kural = {}, BS = PG.bolgeSutun(M), s = BS.s;
    var E = PG.tablo(M, 'EŞLEŞME'), Mi = PG.tablo(M, 'ÜRÜN TAŞIMA'), F = PG.tablo(M, 'GİDER'), B = PG.tablo(M, 'BAĞIŞÇI'), H = PG.tablo(M, 'HASTA'), Ol = PG.tablo(M, PG.OLAY_SAYFA), Uy = PG.tablo(M, 'VERİ UYARILARI'),
      Oz = PG.tablo(M, 'BÖLGE ÖZET'), Bl = PG.tablo(M, 'BÖLGE'), Ky = PG.tablo(M, 'KURYE');
    var bolgem = '(SELECT ' + sm + '.bolgelerim())::text[]', sut = function (t, baslik) { return t ? t.sutun[bk(baslik)] || null : null; };
    var kod = function (t, baslik, x) { var c = sut(t, baslik); return c && c.tur === 'text' ? (x || '') + c.ad + ' = ANY (' + bolgem + ')' : null; };
    var veya = function (L) { L = L.filter(Boolean); return L.length ? L.join(' OR ') : 'false'; };
    if (!BS.tam) {
      // yalın kurallar (model 1): kaynağın yapısı bölge görünümünün dayandığı sütunları taşımıyor
      var varMi = function (t, anahtarBaslik, hedefSutun) { var c = sut(t, anahtarBaslik); return c ? 'EXISTS (SELECT 1 FROM ' + tam + t.ad + ' k WHERE k.' + c.ad + ' = ' + hedefSutun + ')' : null; };
      if (E) kural[E.ad] = veya([kod(E, 'SORUMLU BÖLGE KODU')]);
      if (Mi) kural[Mi.ad] = veya([kod(Mi, 'TAKİP EDEN BÖLGE KODU'), kod(Mi, 'KURYE BÖLGE KODU'), kod(Mi, 'BAĞIŞÇI SORUMLU BÖLGE KODU')]);
      if (F) kural[F.ad] = veya([kod(F, 'BÖLGE KODU')]);
      if (B && sut(B, 'BAĞIŞÇI NO')) { var bn = B.ad + '.' + sut(B, 'BAĞIŞÇI NO').ad; kural[B.ad] = veya([kod(B, 'BÖLGE KODU'), varMi(E, 'BAĞIŞÇI NO', bn), varMi(Mi, 'BAĞIŞÇI NO', bn), varMi(F, 'BAĞIŞÇI NO', bn)]); }
      if (H && sut(H, 'HASTA KODU')) { var hn = H.ad + '.' + sut(H, 'HASTA KODU').ad; kural[H.ad] = veya([varMi(E, 'HASTA KODU', hn), varMi(Mi, 'HASTA KODU', hn)]); }
      if (Ol && sut(Ol, 'BAĞIŞÇI NO')) kural[Ol.ad] = veya([varMi(B, 'BAĞIŞÇI NO', Ol.ad + '.' + sut(Ol, 'BAĞIŞÇI NO').ad)]);
      if (Uy) kural[Uy.ad] = veya([kod(Uy, 'BÖLGE KODU')]);
      if (Oz) kural[Oz.ad] = veya([kod(Oz, 'BÖLGE KODU')]);
      if (Ky) kural[Ky.ad] = 'true';
      return { sql: o, kural: kural, tam: false, eksik: BS.eksik, islev: [], oturum: [] };
    }
    var esit = function (a, ca, b, cb) { return ca.tur === cb.tur ? a + ' = ' + b : a + '::text = ' + b + '::text'; };
    var islev = [], oturum = [];
    var yaz = function (ad, govde, aciklama) {
      o.push('CREATE OR REPLACE FUNCTION ' + tam + 'b_' + ad + '(k text[]) RETURNS SETOF text LANGUAGE sql STABLE SET search_path = pg_catalog, pg_temp AS $f$\n' + govde + '\n$f$;');
      o.push('COMMENT ON FUNCTION ' + tam + 'b_' + ad + '(text[]) IS ' + d('Bölge görünümü: verilen bölge kodlarının göreceği ' + aciklama + '. Örnek: SELECT count(*) FROM ' + tam + 'b_' + ad + "(ARRAY['OAN']);") + ';');
      o.push('CREATE OR REPLACE FUNCTION ' + tam + 'bolgem_' + ad + '() RETURNS SETOF text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $f$\n  SELECT ' + tam + 'b_' + ad + '(' + tam + 'bolgelerim())\n$f$;');
      o.push('COMMENT ON FUNCTION ' + tam + 'bolgem_' + ad + '() IS ' + d('Oturumdaki bölge kullanıcısının göreceği ' + aciklama + ' (satır güvenliği politikaları kullanır).') + ';');
      islev.push(tam + 'b_' + ad + '(text[])'); oturum.push(tam + 'bolgem_' + ad + '()');
    };
    var kartlilar = '(SELECT c.' + s.bNo.ad + '::text FROM ' + tam + B.ad + ' c WHERE c.' + s.bBol.ad + ' = ANY (k))';
    // sürecin “doğrudan” görülmesi
    var uTaban = function (u) {
      return [u + '.' + s.uTak.ad + ' = ANY (k)', u + '.' + s.uKur.ad + ' = ANY (k)', u + '.' + s.uSor.ad + ' = ANY (k)', u + '.' + s.uBag.ad + '::text IN ' + kartlilar,
        u + '.' + s.uNo.ad + '::text IN (SELECT x.' + s.gSur.ad + '::text FROM ' + tam + F.ad + ' x WHERE x.' + s.gBol.ad + ' = ANY (k))'].join('\n       OR ');
    };
    yaz('eslesme', '  SELECT e.' + s.eNo.ad + '::text FROM ' + tam + E.ad + ' e\n    WHERE e.' + s.eSor.ad + ' = ANY (k)\n       OR e.' + s.eBb.ad + ' IN (SELECT b.' + s.lAd.ad + ' FROM ' + tam + Bl.ad + ' b WHERE b.' + s.lKod.ad + ' = ANY (k))\n' +
      '       OR e.' + s.eBag.ad + '::text IN ' + kartlilar + '\n       OR e.' + s.eNo.ad + '::text IN (SELECT u.' + s.uEs.ad + '::text FROM ' + tam + Mi.ad + ' u\n    WHERE ' + uTaban('u').replace(/\n/g, '\n  ') + ')', 'eşleşme kayıtlarının numaraları');
    yaz('surec', '  SELECT u.' + s.uNo.ad + '::text FROM ' + tam + Mi.ad + ' u\n    WHERE ' + uTaban('u') + '\n       OR u.' + s.uEs.ad + '::text IN (SELECT ' + tam + 'b_eslesme(k))', 'ürün taşıma süreçlerinin numaraları');
    yaz('gider', '  SELECT g.' + s.gNo.ad + '::text FROM ' + tam + F.ad + ' g\n    WHERE g.' + s.gBol.ad + ' = ANY (k)\n       OR g.' + s.gSur.ad + '::text IN (SELECT u.' + s.uNo.ad + '::text FROM ' + tam + Mi.ad + ' u JOIN ' + tam + Bl.ad + ' b ON b.' + s.lKod.ad + ' = ANY (k)\n' +
      '            WHERE u.' + s.uTak.ad + ' = b.' + s.lKod.ad + '\n               OR (u.' + s.uKur.ad + ' IS DISTINCT FROM b.' + s.lKod.ad + ' AND (u.' + s.uSor.ad + ' = b.' + s.lKod.ad + '\n' +
      '                   OR EXISTS (SELECT 1 FROM ' + tam + B.ad + ' c WHERE ' + esit('c.' + s.bNo.ad, s.bNo, 'u.' + s.uBag.ad, s.uBag) + ' AND c.' + s.bBol.ad + ' = b.' + s.lKod.ad + ')\n' +
      '                   OR EXISTS (SELECT 1 FROM ' + tam + E.ad + ' e WHERE ' + esit('e.' + s.eNo.ad, s.eNo, 'u.' + s.uEs.ad, s.uEs) + ' AND (e.' + s.eBb.ad + ' = b.' + s.lAd.ad + ' OR e.' + s.eSor.ad + ' = b.' + s.lKod.ad + ')))))', 'gider kayıtlarının numaraları');
    var kisiler = function (kisiKol, es, ur, gi) {
      return '  SELECT e.' + es.ad + '::text FROM ' + tam + E.ad + ' e WHERE e.' + es.ad + ' IS NOT NULL AND e.' + s.eNo.ad + '::text IN (SELECT ' + tam + 'b_eslesme(k))\n  UNION SELECT u.' + ur.ad + '::text FROM ' + tam + Mi.ad + ' u WHERE u.' + ur.ad + ' IS NOT NULL AND u.' + s.uNo.ad + '::text IN (SELECT ' + tam + 'b_surec(k))\n' +
        '  UNION SELECT g.' + gi.ad + '::text FROM ' + tam + F.ad + ' g WHERE g.' + gi.ad + ' IS NOT NULL AND g.' + s.gNo.ad + '::text IN (SELECT ' + tam + 'b_gider(k))';
    };
    yaz('bagisci', '  SELECT c.' + s.bNo.ad + '::text FROM ' + tam + B.ad + ' c WHERE c.' + s.bBol.ad + ' = ANY (k)\n  UNION' + kisiler(null, s.eBag, s.uBag, s.gBag).slice(1), 'bağışçı kartlarının numaraları');
    yaz('hasta', kisiler(null, s.eHas, s.uHas, s.gHas), 'hasta kartlarının kodları');
    var ic = function (kol, ad) { return kol + '::text IN (SELECT ' + tam + 'bolgem_' + ad + '())'; };
    kural[E.ad] = ic(s.eNo.ad, 'eslesme'); kural[Mi.ad] = ic(s.uNo.ad, 'surec'); kural[F.ad] = ic(s.gNo.ad, 'gider'); kural[B.ad] = ic(s.bNo.ad, 'bagisci'); kural[H.ad] = ic(s.hNo.ad, 'hasta');
    // süreç olayları: bağlı olduğu kayıt görülüyorsa
    var oE = sut(Ol, 'EŞLEŞME NO'), oG = sut(Ol, 'GİDER NO'), oB = sut(Ol, 'BAĞIŞÇI NO');
    if (Ol) kural[Ol.ad] = oE ? ic(oE.ad, 'eslesme') + (oG ? ' AND (' + oG.ad + ' IS NULL OR ' + ic(oG.ad, 'gider') + ')' : '') : oB ? ic(oB.ad, 'bagisci') : 'false';
    // veri uyarıları: konusu olan kayıt görülüyorsa (TABLO: kaynaktaki sayfa adı · KAYIT NO: o tablonun anahtarı)
    var yT = sut(Uy, 'TABLO'), yK = sut(Uy, 'KAYIT NO');
    if (Uy) kural[Uy.ad] = yT && yK ? 'CASE ' + yT.ad + [[E, 'eslesme'], [Mi, 'surec'], [F, 'gider'], [B, 'bagisci'], [H, 'hasta']].map(function (z) { return ' WHEN ' + d(dolarsiz(z[0].sayfa)) + ' THEN ' + ic(yK.ad, z[1]); }).join('') + ' ELSE false END' : veya([kod(Uy, 'BÖLGE KODU')]);
    // kuryeler: bölgenin kuryeleri ve bölgenin gördüğü süreçlerde görev alanlar
    var kA = sut(Ky, 'KURYE'), k1 = sut(Mi, '1. KURYE'), k2 = sut(Mi, '2. KURYE (TESLİM EDEN)');
    if (Ky && kA && (k1 || k2)) {
      yaz('kurye', [k1, k2].filter(Boolean).map(function (c) { return 'SELECT u.' + c.ad + '::text FROM ' + tam + Mi.ad + ' u WHERE u.' + c.ad + ' IS NOT NULL AND u.' + s.uNo.ad + '::text IN (SELECT ' + tam + 'b_surec(k))'; }).join('\n  UNION ').replace(/^/, '  '), 'süreçlerde görev alan kuryelerin adları');
      kural[Ky.ad] = veya([kod(Ky, 'BÖLGE KODU'), ic(kA.ad, 'kurye')]);
    } else if (Ky) kural[Ky.ad] = veya([kod(Ky, 'BÖLGE KODU')]);
    // bölge özeti: bölgenin satırları ve hiçbir birime ait olmayan satırlar (Türkiye toplamı)
    var zK = sut(Oz, 'BÖLGE KODU');
    if (Oz) kural[Oz.ad] = zK && zK.tur === 'text' ? zK.ad + ' = ANY (' + bolgem + ') OR ' + zK.ad + ' NOT IN (SELECT b.' + s.lKod.ad + ' FROM ' + tam + Bl.ad + ' b)' : 'false';
    return { sql: o, kural: kural, tam: true, eksik: [], islev: islev, oturum: oturum };
  };
  /** bölge bildirimi tablosu ve tetikleyicileri (yeniden çalıştırılabilir) */
  var bildirimSql = function (M) {
    var sm = M.sema, tam = sm + '.', o = [], Bl = PG.tablo(M, 'BÖLGE'), bkPk = Bl && Bl.pk && Bl.pk.length === 1 ? Bl.pk[0] : null;
    o.push('CREATE TABLE IF NOT EXISTS ' + tam + 'bolge_bildirim (\n  bildirim_no bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n  bolge_kodu text NOT NULL' + (bkPk ? ' REFERENCES ' + tam + Bl.ad + ' (' + bkPk + ')' : '') + ',\n' +
      "  zaman timestamptz NOT NULL DEFAULT clock_timestamp(),\n  gonderen text NOT NULL DEFAULT session_user,\n  uygulama text DEFAULT current_setting('application_name', true),\n  olusturma text NOT NULL,\n" +
      '  eslesme integer,\n  donor integer,\n  harcama integer,\n  personel integer,\n  boyut integer NOT NULL DEFAULT 0,\n  icerik_md5 text NOT NULL,\n  icerik text,\n  alindi timestamptz,\n  alan text,\n  islendi timestamptz,\n  isleyen text,\n  islenen integer\n);');
    o.push('COMMENT ON TABLE ' + tam + 'bolge_bildirim IS ' + d('Bölge bildirimleri: bölgenin güncel kayıtları (uygulamanın bölge bildirimi; içerik kendi SHA-256 bütünlük özetini taşır). Satır değişmez ve silinmez; ' +
      'Koordinasyon alınca alindi / alan, mutabakatta işleyince islendi / isleyen / islenen yazılır. Bölge başına son ' + PG.BILDIRIM_SAKLA + ' bildirimin içeriği saklanır; öncekilerin künyesi kalır.') + ';');
    o.push('CREATE INDEX IF NOT EXISTS bolge_bildirim_bolge ON ' + tam + 'bolge_bildirim (bolge_kodu, bildirim_no DESC);');
    o.push('CREATE OR REPLACE FUNCTION ' + tam + 'bildirim_once() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $f$\nDECLARE tur text;\nBEGIN\n' +
      "  IF TG_OP = 'INSERT' THEN\n    IF NEW.icerik IS NULL OR md5(NEW.icerik) IS DISTINCT FROM NEW.icerik_md5 THEN\n      RAISE EXCEPTION 'Bildirimin içeriği gönderilen özetle tutmuyor' USING ERRCODE = 'DT004', HINT = 'Bildirim yolda değişmiş olabilir; yeniden gönderin.';\n    END IF;\n" +
      "    BEGIN\n      tur := NEW.icerik::jsonb ->> 'tur';\n    EXCEPTION WHEN others THEN\n      tur := NULL;\n    END;\n" +
      '    IF tur IS DISTINCT FROM ' + d(PG.BILDIRIM_TUR) + " THEN\n      RAISE EXCEPTION 'İçerik bir bölge bildirimi değil' USING ERRCODE = 'DT004';\n    END IF;\n" +
      "    NEW.zaman := clock_timestamp(); NEW.gonderen := session_user; NEW.uygulama := current_setting('application_name', true); NEW.boyut := octet_length(NEW.icerik);\n" +
      '    NEW.alindi := NULL; NEW.alan := NULL; NEW.islendi := NULL; NEW.isleyen := NULL; NEW.islenen := NULL;\n    RETURN NEW;\n  END IF;\n' +
      '  IF (NEW.bildirim_no, NEW.bolge_kodu, NEW.zaman, NEW.gonderen, NEW.olusturma, NEW.icerik_md5, NEW.boyut) IS DISTINCT FROM (OLD.bildirim_no, OLD.bolge_kodu, OLD.zaman, OLD.gonderen, OLD.olusturma, OLD.icerik_md5, OLD.boyut)\n' +
      "     OR (NEW.icerik IS NOT NULL AND NEW.icerik IS DISTINCT FROM OLD.icerik) THEN\n    RAISE EXCEPTION 'Gönderilmiş bildirim değiştirilemez' USING ERRCODE = 'DT005';\n  END IF;\n" +
      '  IF NEW.alindi IS NULL THEN NEW.alindi := OLD.alindi; NEW.alan := OLD.alan;\n  ELSIF OLD.alindi IS NULL THEN NEW.alindi := clock_timestamp(); NEW.alan := session_user;\n  ELSE NEW.alindi := OLD.alindi; NEW.alan := OLD.alan; END IF;\n' +
      '  IF NEW.islendi IS NULL THEN NEW.islendi := OLD.islendi; NEW.isleyen := OLD.isleyen; NEW.islenen := OLD.islenen;\n  ELSIF NEW.islendi IS DISTINCT FROM OLD.islendi OR NEW.islenen IS DISTINCT FROM OLD.islenen THEN NEW.islendi := clock_timestamp(); NEW.isleyen := session_user; END IF;\n' +
      '  RETURN NEW;\nEND\n$f$;');
    o.push('CREATE OR REPLACE FUNCTION ' + tam + 'bildirim_sonra() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $f$\nBEGIN\n' +
      '  UPDATE ' + tam + 'bolge_bildirim b SET icerik = NULL WHERE b.bolge_kodu = NEW.bolge_kodu AND b.icerik IS NOT NULL\n    AND b.bildirim_no NOT IN (SELECT x.bildirim_no FROM ' + tam + 'bolge_bildirim x WHERE x.bolge_kodu = NEW.bolge_kodu ORDER BY x.bildirim_no DESC LIMIT ' + PG.BILDIRIM_SAKLA + ');\n  RETURN NULL;\nEND\n$f$;');
    o.push('DROP TRIGGER IF EXISTS dt_bildirim_once ON ' + tam + 'bolge_bildirim;');
    o.push('CREATE TRIGGER dt_bildirim_once BEFORE INSERT OR UPDATE ON ' + tam + 'bolge_bildirim FOR EACH ROW EXECUTE FUNCTION ' + tam + 'bildirim_once();');
    o.push('DROP TRIGGER IF EXISTS dt_bildirim_sonra ON ' + tam + 'bolge_bildirim;');
    o.push('CREATE TRIGGER dt_bildirim_sonra AFTER INSERT ON ' + tam + 'bolge_bildirim FOR EACH ROW EXECUTE FUNCTION ' + tam + 'bildirim_sonra();');
    return o;
  };
  /* ---------------- T.C. Kimlik No (model 3) ----------------
   * Bağışçının T.C. Kimlik No’su kaynağın tablolarına sütun olarak girmez (uygulamada da tablonun yanındaki dizidedir: js/tckn.js). Veritabanında
   * ayrı ve kısıtlı bir tabloda durur: dt.bagisci_kimlik (bağışçı no → numara). Kaynağın 24 tablosu, içerik özetleri, iz kaydı (dt.iz) ve bu
   * tablolardan beslenen raporlar numarayı görmez.
   *   okur      dt_koordinasyon, dt_eslesme, dt_mihmandarlik: hepsini · dt_bolge: yalnız kartını gördüğü bağışçılarınkini (satır güvenliği)
   *   okuyamaz  dt_okur (rapor), dt_mali, dt_genel
   *   yazar     kuran kullanıcı ve dt_koordinasyon (kurulumda kaynaktan; sonradan uygulamadan: PG.kimlikYukle)
   * Numara veritabanında da denetlenir (dt.tckn_gecerli: uygulamadaki TK.sorun ile aynı kural); kartı olmayan bağışçının numarası yazılamaz.
   * Ekleme, değişiklik ve silme, sayısıyla birlikte dt.kurulum_gecmis’e yazılır; numaranın kendisi hiçbir kayda geçmez.
   * İçerik özeti: satır md5(bağışçı no ␟ numara); tablonun özeti, satır özetlerinin kartın satır sırasıyla (dt_sira) birleşiminin md5’i. */
  PG.KIMLIK = 'bagisci_kimlik';
  var adMi = function (a) { return /^[a-z_][a-z0-9_]*$/.test(S(a)); };
  /** kimlik tablosunun bağlanacağı kart tablosu → { B: BAĞIŞÇI tablosu, c: BAĞIŞÇI NO sütunu } · tekil anahtarı o sütun değilse null (tablo kurulmaz) */
  var kimlikTanim = function (M) {
    var B = PG.tablo(M, 'BAĞIŞÇI'), c = B ? B.sutun[bk('BAĞIŞÇI NO')] : null;
    return B && c && B.pk && B.pk.length === 1 && B.pk[0] === c.ad ? { B: B, c: c } : null;
  };
  PG.kimlikVar = function (M) { return !!kimlikTanim(M); };
  /** tablo, numara denetimi ve geçmiş kaydı. Yeniden çalıştırılabilir (model yükseltmesinde de bu yazılır). */
  var kimlikSql = function (M) {
    var Kt = kimlikTanim(M), sm = M.sema, tam = sm + '.', t = tam + PG.KIMLIK, o = [];
    if (!Kt) return o;
    var r = function (i) { return 'substr(v, ' + i + ', 1)::integer'; }, tek = '(' + [1, 3, 5, 7, 9].map(r).join(' + ') + ')', cift = '(' + [2, 4, 6, 8].map(r).join(' + ') + ')';
    o.push('CREATE OR REPLACE FUNCTION ' + tam + "tckn_gecerli(v text) RETURNS boolean LANGUAGE sql IMMUTABLE STRICT SET search_path = pg_catalog, pg_temp AS $f$\n  SELECT CASE WHEN v ~ '^[1-9][0-9]{10}$'\n" +
      '    THEN ((' + tek + ' * 7 - ' + cift + ') % 10 + 10) % 10 = ' + r(10) + '\n     AND (' + tek + ' + ' + cift + ' + ' + r(10) + ') % 10 = ' + r(11) + '\n    ELSE false END\n$f$;');
    o.push('COMMENT ON FUNCTION ' + tam + 'tckn_gecerli(text) IS ' + d('T.C. Kimlik No kurala uyuyor mu: 11 rakam, ilki 0 değil; 10. ve 11. rakam öncekilerden hesaplanır (uygulamadaki denetimle aynı kural).') + ';');
    o.push('CREATE TABLE IF NOT EXISTS ' + t + ' (\n  bagisci_no ' + Kt.c.tur + ' PRIMARY KEY REFERENCES ' + tam + Kt.B.ad + ' (' + Kt.c.ad + ') ON UPDATE CASCADE ON DELETE CASCADE,\n' +
      '  tc_kimlik_no text NOT NULL CONSTRAINT bagisci_kimlik_gecerli CHECK (' + tam + 'tckn_gecerli(tc_kimlik_no)),\n  zaman timestamptz NOT NULL DEFAULT clock_timestamp(),\n  yazan text NOT NULL DEFAULT session_user\n);');
    o.push('COMMENT ON TABLE ' + t + ' IS ' + d('Bağışçının T.C. Kimlik No’su: kaynağın tablolarından ayrı ve kısıtlı. Koordinasyon, Eşleşme ve Mihmandarlık rolleri hepsini; bölge kullanıcısı yalnız kartını gördüğü bağışçılarınkini okur. ' +
      'Rapor (dt_okur), Mali İşler ve Genel rolleri okuyamaz. Kuran kullanıcı ve dt_koordinasyon yazar. Tamamını kaldırmak için: DELETE FROM ' + t + ';') + ';');
    o.push('COMMENT ON COLUMN ' + t + '.bagisci_no IS ' + d('Bağışçı numarası (' + tam + Kt.B.ad + ' kartı)') + ';');
    o.push('COMMENT ON COLUMN ' + t + '.tc_kimlik_no IS ' + d('T.C. Kimlik No (11 rakam; ' + tam + 'tckn_gecerli ile denetlenir)') + ';');
    o.push('COMMENT ON COLUMN ' + t + '.zaman IS ' + d('Numaranın yazıldığı ya da son değiştiği an') + ';');
    o.push('COMMENT ON COLUMN ' + t + '.yazan IS ' + d('Yazan veritabanı kullanıcısı') + ';');
    // geçmiş: kaç numara eklendi, değişti, silindi (numara yazılmaz). Bütün yollar için tetikleyici yazar: uygulama, psql, elle SQL
    o.push('CREATE OR REPLACE FUNCTION ' + tam + 'kimlik_gecmis() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $f$\nDECLARE n bigint;\nBEGIN\n' +
      "  IF TG_OP = 'TRUNCATE' THEN\n    SELECT count(*) INTO n FROM " + t + ";\n  ELSIF TG_OP = 'DELETE' THEN\n    SELECT count(*) INTO n FROM eski;\n  ELSE\n    SELECT count(*) INTO n FROM yeni;\n  END IF;\n  IF n > 0 THEN\n" +
      '    INSERT INTO ' + tam + "kurulum_gecmis (olay, model_surumu, aciklama)\n      SELECT 'T.C. KİMLİK NO', k.model_surumu, n || CASE TG_OP WHEN 'INSERT' THEN ' numara eklendi' WHEN 'UPDATE' THEN ' numara değişti' ELSE ' numara silindi' END\n      FROM " + tam + 'kurulum k;\n' +
      '  END IF;\n  RETURN NULL;\nEND\n$f$;');
    o.push('REVOKE ALL ON FUNCTION ' + tam + 'kimlik_gecmis() FROM PUBLIC;');
    [['dt_kimlik_ekle', 'AFTER INSERT', ' REFERENCING NEW TABLE AS yeni'], ['dt_kimlik_degis', 'AFTER UPDATE', ' REFERENCING NEW TABLE AS yeni'], ['dt_kimlik_sil', 'AFTER DELETE', ' REFERENCING OLD TABLE AS eski'], ['dt_kimlik_bosalt', 'BEFORE TRUNCATE', '']].forEach(function (z) {
      o.push('DROP TRIGGER IF EXISTS ' + z[0] + ' ON ' + t + ';');
      o.push('CREATE TRIGGER ' + z[0] + ' ' + z[1] + ' ON ' + t + z[2] + ' FOR EACH STATEMENT EXECUTE FUNCTION ' + tam + 'kimlik_gecmis();');
    });
    return o;
  };
  /** kişi tablosundaki (BAĞIŞÇI) geçerli numaralar, satır sırasıyla → [[bağışçı no (veritabanındaki yazımıyla), numara]] · yazFn: anahtar sütununun yazıcısı */
  PG.kimlikSatirlar = function (T, yazFn) {
    var VK = root.VK, TK = root.TK, L = [], gor = new Set(), c = T && VK ? VK.C(T, 'BAĞIŞÇI NO') : -1, i, t, v, no;
    if (!T || !T.tc || c < 0 || !TK) return L;
    for (i = 0; i < T.n; i++) {
      t = TK.oku(T.tc[i]); if (!t) continue;
      v = VK.al(T, i, c); if (v == null || v === '') continue;
      no = (yazFn || Y.m)(v); if (!no || gor.has(no)) continue;
      gor.add(no); L.push([no, t]);
    }
    return L;
  };
  /** satırların içerik özeti (verilen sırayla) → { n, md5 } · veritabanındaki karşılığı kimlikOzetSql */
  var kimlikOzet = function (L) {
    var oz = new Md5(), h32 = new Uint8Array(32), hx, i, j;
    for (i = 0; i < L.length; i++) { hx = PG.md5(L[i][0] + AYR + L[i][1]); for (j = 0; j < 32; j++) h32[j] = hx.charCodeAt(j); oz.ekle(h32, 32); }
    return { n: L.length, md5: oz.bitir() };
  };
  // Kk: { B: kart tablosunun adı, pk: anahtar sütunu }
  var kimlikKimden = function (sm, Kk) { return sm + '.' + PG.KIMLIK + ' k JOIN ' + sm + '.' + Kk.B + ' b ON b.' + Kk.pk + ' = k.bagisci_no'; };
  var kimlikOzetSql = function (sm, Kk) { return "SELECT count(*), md5(coalesce(string_agg(md5(k.bagisci_no::text || E'\\x1f' || k.tc_kimlik_no), '' ORDER BY b.dt_sira), '')) FROM " + kimlikKimden(sm, Kk); };
  var kimlikOkuSql = function (sm, Kk) { return 'COPY (SELECT k.bagisci_no, k.tc_kimlik_no FROM ' + kimlikKimden(sm, Kk) + ' ORDER BY b.dt_sira) TO STDOUT'; };
  /** kurulumda numaraların verisi (COPY): M.kimlik satırları. İçerik özeti M.kimlikYazilan’a yazılır (denetim dosyası kullanır) → { sql, n, md5 } */
  PG.kimlikVeri = function (M, parca) {
    var L = M.kimlik || [], buf = [], boy = 0, s, i;
    for (i = 0; i < L.length; i++) { s = kacis(L[i][0]) + '\t' + L[i][1]; buf.push(s); boy += s.length + 1; if (boy >= 262144) { parca(buf.join('\n') + '\n'); buf = []; boy = 0; } }
    if (buf.length) parca(buf.join('\n') + '\n');
    M.kimlikYazilan = kimlikOzet(L);
    return { sql: 'COPY ' + M.sema + '.' + PG.KIMLIK + ' (bagisci_no, tc_kimlik_no) FROM STDIN', n: M.kimlikYazilan.n, md5: M.kimlikYazilan.md5 };
  };
  /** bu kurulumda numaralar yüklenecek mi: model kimlik tablosunu kurabiliyor, kaynakta numara var ve çağıran kapatmamış (o.kimlik === false) */
  var kimlikYuklenir = function (M) { return M.kimlikYaz !== false && !!kimlikTanim(M) && !!(M.kimlik && M.kimlik.length); };

  /** veritabanındaki kimlik tablosu ve bu kullanıcının izni → { var, okur, yazar, siler, B: kart tablosunun adı, pk: anahtar sütunu } · model 1 ve 2’de var: false */
  PG.kimlikKaynak = function (bag, sm) {
    sm = sm || PG.SEMA;
    return bag.sorgu("SELECT c.oid IS NOT NULL AS var, coalesce(has_table_privilege(c.oid, 'SELECT'), false) AS okur, coalesce(has_table_privilege(c.oid, 'INSERT') AND has_table_privilege(c.oid, 'UPDATE'), false) AS yazar, " +
      "coalesce(has_table_privilege(c.oid, 'DELETE'), false) AS siler, (SELECT t.tablo FROM " + sm + ".kurulum_tablo t WHERE t.sayfa = 'BAĞIŞÇI') AS kart, (SELECT t.anahtar FROM " + sm + ".kurulum_tablo t WHERE t.sayfa = 'BAĞIŞÇI') AS anahtar " +
      'FROM (SELECT 1) x LEFT JOIN pg_class c ON c.relname = ' + d(PG.KIMLIK) + " AND c.relkind = 'r' AND c.relnamespace = (SELECT n.oid FROM pg_namespace n WHERE n.nspname = " + d(sm) + ')').then(function (r) {
      var z = nesne(sonSonuc(r))[0], ok = adMi(z.kart) && adMi(z.anahtar);
      return { var: z.var === 't' && ok, okur: z.okur === 't', yazar: z.yazar === 't', siler: z.siler === 't', B: ok ? z.kart : null, pk: ok ? z.anahtar : null };
    });
  };
  /** saklanan eski şemalardaki (dt_eski_…) kimlik tabloları → [{ sema, okur, siler, n: satır (okunamıyorsa null) }] */
  PG.kimlikEskiler = function (bag, sm) {
    sm = sm || PG.SEMA;
    return bag.sorgu("SELECT n.nspname AS sema, has_schema_privilege(n.oid, 'USAGE') AND has_table_privilege(c.oid, 'SELECT') AS okur, has_schema_privilege(n.oid, 'USAGE') AND has_table_privilege(c.oid, 'DELETE') AS siler " +
      'FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname LIKE ' + d(sm + '\\_eski\\_%') + ' AND c.relname = ' + d(PG.KIMLIK) + " AND c.relkind = 'r' ORDER BY 1").then(function (r) {
      var L = nesne(sonSonuc(r)).filter(function (z) { return adMi(z.sema); }).map(function (z) { return { sema: z.sema, okur: z.okur === 't', siler: z.siler === 't', n: null }; }), oku = L.filter(function (z) { return z.okur; });
      if (!oku.length) return L;
      return bag.sorgu('SELECT ' + oku.map(function (z) { return '(SELECT count(*) FROM ' + z.sema + '.' + PG.KIMLIK + ')'; }).join(', ')).then(function (r2) {
        var st = sonSonuc(r2).satirlar[0]; oku.forEach(function (z, i) { z.n = +st[i]; });
        return L;
      });
    });
  };
  /** kimlik tablosunun durumu → PG.kimlikKaynak + { n: bu kullanıcının gördüğü numara sayısı, son: son yazım zamanı, yazan, eski: PG.kimlikEskiler } */
  PG.kimlikDurum = function (bag, sm) {
    sm = sm || PG.SEMA;
    var Z;
    return PG.kimlikKaynak(bag, sm).then(function (Kk) {
      Z = { var: Kk.var, okur: Kk.okur, yazar: Kk.yazar, siler: Kk.siler, n: null, son: null, yazan: null, eski: [] };
      if (!Kk.var || !Kk.okur) return null;
      var t = sm + '.' + PG.KIMLIK;
      return bag.sorgu('SELECT (SELECT count(*) FROM ' + t + ') AS n, s.zaman AS son, s.yazan FROM (SELECT 1) x LEFT JOIN LATERAL (SELECT k.zaman, k.yazan FROM ' + t + ' k ORDER BY k.zaman DESC LIMIT 1) s ON true').then(function (r) {
        var z = nesne(sonSonuc(r))[0]; Z.n = +z.n; Z.son = z.son || null; Z.yazan = z.yazan || null;
      });
    }).then(function () { return PG.kimlikEskiler(bag, sm).then(function (E) { Z.eski = E; }, function () { Z.eski = []; }); }).then(function () { return Z; });
  };
  /** veritabanındaki numaralar (bu kullanıcının gördükleri). Okunan içerik veritabanındaki özetle karşılaştırılır (ok).
   *  o: { sema, kaynak: PG.kimlikKaynak sonucu, islemde: çağıran zaten tek anlık görüntüde (işlem açılmaz) }
   *  → { var, okur, yazar, siler, n, md5, vtN, vtMd5, ok, harita: Map(bağışçı no → numara) } · tablo yoksa ya da okunamıyorsa boş harita */
  PG.kimlikOku = function (bag, o) {
    o = o || {};
    var sm = o.sema || PG.SEMA, acik = false, Kk = null, Z = { var: false, okur: false, yazar: false, siler: false, n: 0, md5: '', vtN: 0, vtMd5: '', ok: true, harita: new Map() };
    var kapat = function (sql) { if (!acik) return Promise.resolve(); acik = false; return Promise.resolve(bag.sorgu(sql)).catch(function () { }); };
    return Promise.resolve(o.kaynak || PG.kimlikKaynak(bag, sm)).then(function (k) {
      Kk = k; Z.var = Kk.var; Z.okur = Kk.okur; Z.yazar = Kk.yazar; Z.siler = Kk.siler;
      if (!Kk.var || !Kk.okur) return Z;
      return (o.islemde ? Promise.resolve() : bag.sorgu('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY').then(function () { acik = true; })).then(function () {
        return bag.kopyaOku(kimlikOkuSql(sm, Kk));
      }).then(function (ham) {
        var t = yaziyaCevir(ham), p = 0, q, satir, k2, L = [];
        while (p < t.length) {
          q = t.indexOf('\n', p); if (q < 0) q = t.length;
          satir = t.slice(p, q); p = q + 1; if (!satir) continue;
          k2 = satir.indexOf('\t'); if (k2 < 0) continue;
          L.push([kacisCoz(satir.slice(0, k2)), kacisCoz(satir.slice(k2 + 1))]);
        }
        var oz = kimlikOzet(L); Z.n = oz.n; Z.md5 = oz.md5;
        L.forEach(function (z) { Z.harita.set(z[0], z[1]); });
        return bag.sorgu(kimlikOzetSql(sm, Kk));
      }).then(function (r) {
        var st = sonSonuc(r).satirlar[0]; Z.vtN = +st[0]; Z.vtMd5 = st[1]; Z.ok = Z.vtN === Z.n && Z.vtMd5 === Z.md5;
        return kapat('COMMIT');
      }).then(function () { return Z; });
    }).catch(function (e) { return kapat('ROLLBACK').then(function () { throw e; }); });
  };
  /** kişi tablosunun (BAĞIŞÇI) numaraları veritabanından okunanla dolar (T.tc[satır]); veritabanında numarası olmayan satırın cihazdaki numarası kalır → dolan sayı */
  PG.kimlikDoldur = function (T, harita) {
    var VK = root.VK, c = T && VK ? VK.C(T, 'BAĞIŞÇI NO') : -1, n = 0, i, v, t;
    if (!T || c < 0 || !harita || !harita.size) return 0;
    var L = T.tc ? T.tc.slice() : [];
    for (i = 0; i < T.n; i++) { v = VK.al(T, i, c); t = v == null || v === '' ? '' : harita.get(Y.m(v)) || ''; if (t) { L[i] = t; n++; } else if (!L[i]) L[i] = ''; }
    if (n) { T.tc = L; T.tcDolu = L.filter(Boolean).length + (T.tcHata || 0); }
    return n;
  };
  /* Yükleme: gelen numaralar oturumun geçici tablosuna COPY ile gider, karşılaştırma ve yazım oradan yapılır. Numaralar SQL metnine girmez:
   * sunucu sorgu günlüğü tutuyor olsa da (log_statement, hata veren sorgunun günlüğe yazılması) günlüğe düşmez. Kurala uymayan numara yazım
   * denenmeden bulunur (sayısı bildirilir, işlem durur): veritabanının kısıtı hata verip satırı günlüğe yazdırmaz. Hata iletilerinden satır
   * içeriği taşıyan ayrıntı çıkarılır (kimlikGizle). Geçici tablo işlem bitince kendiliğinden silinir (ON COMMIT DROP). */
  var GELEN = 'pg_temp.dt_kimlik_gelen';
  var kimlikGizle = function (e) { if (e && typeof e === 'object') { e.ayrinti = ''; e.nerede = ''; } return e; };
  var kimlikHata = function (mesaj, kod) { var e = new Error(mesaj); e.kod = kod; return e; };
  var kimlikGelenYukle = function (bag, L) {
    var P = [], buf = [], boy = 0, s, i;
    for (i = 0; i < L.length; i++) { s = kacis(L[i][0]) + '\t' + L[i][1]; buf.push(s); boy += s.length + 1; if (boy >= 262144) { P.push(buf.join('\n') + '\n'); buf = []; boy = 0; } }
    if (buf.length) P.push(buf.join('\n') + '\n');
    return bag.sorgu('SET LOCAL standard_conforming_strings = on; SET LOCAL client_min_messages = warning; SET LOCAL search_path = pg_catalog; CREATE TEMPORARY TABLE ' + GELEN + ' (no text NOT NULL, tc text NOT NULL) ON COMMIT DROP').then(function () {
      return bag.kopyaYaz('COPY ' + GELEN + ' (no, tc) FROM STDIN', P);
    }).then(function (c) { if (c && c.n != null && c.n !== L.length) throw kimlikHata('T.C. Kimlik No: ' + L.length + ' satır gönderildi, veritabanı ' + c.n + ' satır aldı', 'ICERIK'); });
  };
  // gelenler veritabanındakiyle karşılaştırılır (yazmadan): kartı olanlar, yeni, değişecek, kurala uymayan
  var kimlikKarsilastirSql = function (sm, Kk) {
    var t = sm + '.' + PG.KIMLIK;
    return 'WITH kartli AS MATERIALIZED (SELECT g.tc, k.tc_kimlik_no AS eski FROM ' + GELEN + ' g JOIN ' + sm + '.' + Kk.B + ' b ON b.' + Kk.pk + '::text = g.no LEFT JOIN ' + t + ' k ON k.bagisci_no = b.' + Kk.pk + ')\n' +
      'SELECT (SELECT count(*) FROM ' + GELEN + ') AS gelen, (SELECT count(*) FROM kartli) AS kartli, (SELECT count(*) FROM kartli WHERE eski IS NULL) AS yeni, (SELECT count(*) FROM kartli WHERE eski IS NOT NULL AND eski <> tc) AS degisen, ' +
      '(SELECT count(*) FROM ' + GELEN + ' g WHERE NOT ' + sm + '.tckn_gecerli(g.tc)) AS gecersiz, (SELECT count(*) FROM ' + t + ') AS once';
  };
  // kartı olan ve veritabanındakinden farklı (ya da orada olmayan) numaralar yazılır → yazılan satır sayısı
  var kimlikYazSql = function (sm, Kk) {
    var t = sm + '.' + PG.KIMLIK;
    return 'WITH yaz AS (INSERT INTO ' + t + ' AS k (bagisci_no, tc_kimlik_no)\n  SELECT b.' + Kk.pk + ', g.tc FROM ' + GELEN + ' g JOIN ' + sm + '.' + Kk.B + ' b ON b.' + Kk.pk + '::text = g.no LEFT JOIN ' + t + ' e ON e.bagisci_no = b.' + Kk.pk + ' WHERE e.tc_kimlik_no IS DISTINCT FROM g.tc\n' +
      '  ON CONFLICT (bagisci_no) DO UPDATE SET tc_kimlik_no = EXCLUDED.tc_kimlik_no, zaman = clock_timestamp(), yazan = session_user RETURNING 1)\nSELECT count(*) AS yazilan FROM yaz';
  };
  var kimlikSayilar = function (z) {
    var S0 = { gelen: +z.gelen, kartli: +z.kartli, yeni: +z.yeni, degisen: +z.degisen, gecersiz: +z.gecersiz, once: +z.once };
    S0.kartsiz = S0.gelen - S0.kartli; S0.ayni = S0.kartli - S0.yeni - S0.degisen;
    return S0;
  };
  var kimlikHazir = function (bag, sm, L, izin) {
    return PG.kimlikKaynak(bag, sm).then(function (Kk) {
      if (!Kk.var) throw kimlikHata('Veritabanında T.C. Kimlik No tablosu yok: önce veritabanını güncelleyin (model ' + PG.SURUM + ')', 'KIMLIK_YOK');
      if (!Kk[izin]) throw kimlikHata('Bu kullanıcı T.C. Kimlik No ' + (izin === 'siler' ? 'silemez' : izin === 'yazar' ? 'yazamaz' : 'okuyamaz') + ': kuran kullanıcı ya da Koordinasyon rolü (dt_koordinasyon) yapar', '42501');
      if (L && !L.length) throw kimlikHata('Bu cihazda yüklenecek T.C. Kimlik No yok', 'KIMLIK_BOS');
      return Kk;
    });
  };
  var kimlikGeri = function (bag, basladi) { return function (e) { var geri = basladi() ? Promise.resolve(bag.sorgu('ROLLBACK')).catch(function () { }) : Promise.resolve(); return geri.then(function () { throw kimlikGizle(e); }); }; };
  /** cihazdaki numaralar veritabanına yazılırsa ne olur (hiçbir şey yazmaz; işlem geri alınır) · L: PG.kimlikSatirlar
   *  → { gelen, kartli, kartsiz: kartı veritabanında olmayan, yeni, degisen, ayni, gecersiz, once: veritabanındaki numara sayısı } */
  PG.kimlikPlan = function (bag, L, o) {
    var sm = (o && o.sema) || PG.SEMA, basladi = false, Kk = null, S0 = null;
    return kimlikHazir(bag, sm, L, 'okur').then(function (k) { Kk = k; return bag.sorgu('BEGIN ISOLATION LEVEL REPEATABLE READ'); }).then(function () {
      basladi = true;
      return kimlikGelenYukle(bag, L);
    }).then(function () { return bag.sorgu(kimlikKarsilastirSql(sm, Kk)); }).then(function (r) {
      S0 = kimlikSayilar(nesne(sonSonuc(r))[0]);
      return bag.sorgu('ROLLBACK');
    }).then(function () { basladi = false; return S0; }).catch(kimlikGeri(bag, function () { return basladi; }));
  };
  /** cihazdaki numaraları veritabanına yazar (tek işlem): kartı olan bağışçının numarası eklenir, veritabanındakinden farklıysa güncellenir, aynıysa
   *  dokunulmaz. Kurala uymayan numara varsa hiçbiri yazılmaz (KIMLIK_GECERSIZ). Yazımdan sonra tablo aynı işlemde geri okunur ve gönderilenle
   *  karşılaştırılır; tutmazsa işlem geri alınır (ICERIK). → PG.kimlikPlan çıktısı + { yazilan, sonra: veritabanındaki numara sayısı } */
  PG.kimlikYukle = function (bag, L, o) {
    var sm = (o && o.sema) || PG.SEMA, basladi = false, Kk = null, S0 = null;
    return kimlikHazir(bag, sm, L, 'yazar').then(function (k) { Kk = k; return bag.sorgu('BEGIN ISOLATION LEVEL REPEATABLE READ'); }).then(function () {
      basladi = true;
      return kimlikGelenYukle(bag, L);
    }).then(function () { return bag.sorgu(kimlikKarsilastirSql(sm, Kk)); }).then(function (r) {
      S0 = kimlikSayilar(nesne(sonSonuc(r))[0]);
      if (S0.gecersiz) throw kimlikHata(S0.gecersiz + ' numara T.C. Kimlik No kuralına uymuyor: hiçbiri yazılmadı. Veri kaynağı dosyasını yeniden yükleyip deneyin.', 'KIMLIK_GECERSIZ');
      return bag.sorgu(kimlikYazSql(sm, Kk));
    }).then(function (r) {
      S0.yazilan = +nesne(sonSonuc(r))[0].yazilan;
      return PG.kimlikOku(bag, { sema: sm, kaynak: Kk, islemde: true });
    }).then(function (Z) {
      var esit = 0, farkli = 0, i, v;
      for (i = 0; i < L.length; i++) { v = Z.harita.get(L[i][0]); if (v === L[i][1]) esit++; else if (v !== undefined) farkli++; }
      if (!Z.ok || farkli || esit !== S0.kartli) throw kimlikHata('Yazılan T.C. Kimlik No’lar veritabanından geri okununca tutmadı (' + (Z.ok ? esit + ' / ' + S0.kartli + ' aynı, ' + farkli + ' farklı' : 'içerik özeti farklı') + '). Hiçbir şey yazılmadı; yeniden deneyin.', 'ICERIK');
      S0.sonra = Z.n;
      return bag.sorgu('COMMIT');
    }).then(function () { basladi = false; return S0; }).catch(kimlikGeri(bag, function () { return basladi; }));
  };
  /** numaraları veritabanından kaldırır (tek işlem): kurulumun tablosu; kullanıcının yetkisi yetiyorsa saklanan eski şemalardaki tablolar da.
   *  Cihazlardaki numaralara dokunmaz. → { n, eski: [{ sema, n }], kalan: [yetki yetmeyen eski şema] } */
  PG.kimlikSil = function (bag, o) {
    var sm = (o && o.sema) || PG.SEMA, basladi = false, Z = { n: 0, eski: [], kalan: [] }, silinecek = [];
    var say = function (sql) { return bag.sorgu('WITH s AS (' + sql + ' RETURNING 1) SELECT count(*) FROM s').then(function (r) { return +sonSonuc(r).satirlar[0][0]; }); };
    return kimlikHazir(bag, sm, null, 'siler').then(function () { return PG.kimlikEskiler(bag, sm); }).then(function (E) {
      Z.kalan = E.filter(function (z) { return !z.siler; }).map(function (z) { return z.sema; });
      silinecek = E.filter(function (z) { return z.siler; });
      return bag.sorgu('BEGIN');
    }).then(function () {
      basladi = true;
      return say('DELETE FROM ' + sm + '.' + PG.KIMLIK);
    }).then(function (n) {
      Z.n = n;
      var sira = Promise.resolve();
      silinecek.forEach(function (z) { sira = sira.then(function () { return say('DELETE FROM ' + z.sema + '.' + PG.KIMLIK); }).then(function (m) { Z.eski.push({ sema: z.sema, n: m }); }); });
      return sira;
    }).then(function () {
      var ne = Z.eski.reduce(function (t, z) { return t + z.n; }, 0);
      // eski şemaların tetikleyicileri kapalıdır: oradan silinenler geçmişe buradan yazılır
      return ne ? bag.sorgu('INSERT INTO ' + sm + ".kurulum_gecmis (olay, model_surumu, aciklama) SELECT 'T.C. KİMLİK NO', k.model_surumu, " + d(ne + ' numara saklanan eski şemalardan silindi') + ' FROM ' + sm + '.kurulum k') : null;
    }).then(function () { return bag.sorgu('COMMIT'); }).then(function () { basladi = false; return Z; })
      .catch(function (e) { var geri = basladi ? Promise.resolve(bag.sorgu('ROLLBACK')).catch(function () { }) : Promise.resolve(); return geri.then(function () { throw e; }); });
  };

  /** roller, izinler, satır güvenliği; bölge görünümü, bölge bildirimi ve T.C. Kimlik No tablosu. Yeniden çalıştırılabilir (model yükseltmesinde de bu yazılır). */
  PG.yetki = function (M) {
    var sm = M.sema, o = [], G = [], ad = function (sayfa) { var t = PG.tablo(M, sayfa); return t ? t.ad : null; }, tam = sm + '.';
    var okur = 'dt_okur, dt_koordinasyon, dt_eslesme, dt_mihmandarlik, dt_mali', hepsi = PG.ROLLER.join(', ');
    var E = PG.tablo(M, 'EŞLEŞME'), Mi = PG.tablo(M, 'ÜRÜN TAŞIMA'), F = PG.tablo(M, 'GİDER'), B = PG.tablo(M, 'BAĞIŞÇI'), H = PG.tablo(M, 'HASTA'), Ol = PG.tablo(M, PG.OLAY_SAYFA), Uy = PG.tablo(M, 'VERİ UYARILARI'), Dg = PG.tablo(M, 'DEĞİŞİKLİK KAYDI'),
      Oz = PG.tablo(M, 'BÖLGE ÖZET'), Bl = PG.tablo(M, 'BÖLGE'), Ds = PG.tablo(M, 'DOSYA BİLGİSİ'), Ky = PG.tablo(M, 'KURYE');
    var bkPk = Bl && Bl.pk && Bl.pk.length === 1 ? Bl.pk[0] : null;
    o.push('CREATE TABLE IF NOT EXISTS ' + sm + '.yetki_bolge (\n  kullanici name NOT NULL,\n  bolge_kodu text NOT NULL' + (bkPk ? ' REFERENCES ' + sm + '.' + Bl.ad + ' (' + bkPk + ')' : '') + ',\n  PRIMARY KEY (kullanici, bolge_kodu)\n);');
    o.push('COMMENT ON TABLE ' + sm + '.yetki_bolge IS ' + d('Bölge kullanıcıları: dt_bolge rolündeki kullanıcı yalnız burada yazılı bölgelerinin kayıtlarını görür. Örnek: INSERT INTO ' + sm + ".yetki_bolge VALUES ('ayse', 'OAN');") + ';');
    o.push('CREATE OR REPLACE FUNCTION ' + sm + '.bolgelerim() RETURNS text[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $f$\n  SELECT coalesce(array_agg(y.bolge_kodu), ARRAY[]::text[]) FROM ' + sm + '.yetki_bolge y WHERE y.kullanici = session_user\n$f$;');
    o.push('COMMENT ON FUNCTION ' + sm + '.bolgelerim() IS ' + d('Oturumdaki kullanıcının bölge kodları (' + sm + '.yetki_bolge).') + ';');
    var BG = bolgeGorunum(M);
    BG.sql.forEach(function (x) { o.push(x); });
    if (BG.islev.length) o.push('REVOKE ALL ON FUNCTION ' + BG.islev.concat(BG.oturum).join(', ') + ' FROM PUBLIC;');
    if (!BG.tam && M.notlar && M.notlar.indexOf('Bölge görünümü yalın kurallarla kuruldu: kaynakta ' + BG.eksik.join(', ') + ' yok') < 0) M.notlar.push('Bölge görünümü yalın kurallarla kuruldu: kaynakta ' + BG.eksik.join(', ') + ' yok');
    M.bolgeTam = BG.tam;
    bildirimSql(M).forEach(function (x) { o.push(x); });
    var KimT = kimlikTanim(M), kt = tam + PG.KIMLIK;
    kimlikSql(M).forEach(function (x) { o.push(x); });
    // izinler
    var ozetler = ['BÖLGE', 'KBM', 'BÖLGE ÖZET', 'AYLIK GÖSTERGE', 'GELİR', 'BÜTÇE', 'TIBBİ SARF', 'HARCAMA KALEMİ', 'TOPLAMA MERKEZİ', 'NAKİL MERKEZİ', 'LİSTELER', 'DOSYA BİLGİSİ', 'SÖZLÜK', 'TANIMLAR', 'İLİŞKİLER'].map(ad).filter(Boolean);
    var tanimlar = ['BÖLGE', 'KBM', 'HARCAMA KALEMİ', 'TOPLAMA MERKEZİ', 'NAKİL MERKEZİ', 'KURYE', 'LİSTELER', 'DOSYA BİLGİSİ', 'SÖZLÜK', 'TANIMLAR', 'İLİŞKİLER'].map(ad).filter(Boolean);
    var sistem = ['kurulum', 'kurulum_tablo', 'kurulum_sutun', 'kurulum_iliski', 'kurulum_denetim', 'kurulum_gecmis', 'kaynak_sayfa', 'kaynak_kontrol', 'tarih'];
    var kisili = [E, Mi, F, B, H, Ol, Uy, Dg, Oz, Ky].filter(Boolean);
    G.push('GRANT USAGE ON SCHEMA ' + sm + ' TO ' + hepsi + ';');
    // Kilitler önce: satır güvenliği açılan tablolar (ALTER TABLE tabloyu kilitler) izinlerden önce gelir. İzin vermek tablonun katalog satırını kilit almadan
    // günceller; o sırada tabloyu işleyen otomatik bakım (autovacuum) bu işlemin bitmesini bekler, işlem de sonradan bakımın tuttuğu kilidi isterse sunucu
    // birini “kilitlenme” diye durdurur. Kilit baştan alınınca bakım ya başlayamaz ya da sunucu bakımı kendiliğinden erteler: yükseltme yarıda kalmaz.
    kisili.map(function (t) { return t.ad; }).concat(['bolge_bildirim'], KimT ? [PG.KIMLIK] : []).forEach(function (a) { G.push('ALTER TABLE ' + tam + a + ' ENABLE ROW LEVEL SECURITY;'); });
    G.push('GRANT SELECT ON ALL TABLES IN SCHEMA ' + sm + ' TO ' + okur + ';');
    G.push('REVOKE ALL ON ' + tam + 'yetki_bolge FROM dt_eslesme, dt_mihmandarlik, dt_mali;');
    // T.C. Kimlik No: toplu okuma izninden sonra daraltılır (rapor ve Mali İşler okuyamaz); bölge kendi bağışçılarını okur; yalnız Koordinasyon yazar
    if (KimT) { G.push('REVOKE ALL ON ' + kt + ' FROM dt_okur, dt_mali, dt_genel;'); G.push('GRANT SELECT ON ' + kt + ' TO dt_bolge;'); G.push('GRANT INSERT, UPDATE, DELETE ON ' + kt + ' TO dt_koordinasyon;'); }
    G.push('GRANT SELECT ON ' + sistem.concat(ozetler).map(function (a) { return tam + a; }).join(', ') + ' TO dt_genel;');
    G.push('GRANT SELECT ON ' + sistem.concat(tanimlar).concat([E, Mi, F, B, H, Ol, Uy, Oz].filter(Boolean).map(function (t) { return t.ad; })).concat(['bolge_bildirim']).map(function (a) { return tam + a; }).join(', ') + ' TO dt_bolge;');
    var yazar = function (t, roller) { if (t) G.push('GRANT INSERT, UPDATE ON ' + tam + t.ad + ' TO ' + roller + ';'); };
    yazar(E, 'dt_koordinasyon, dt_eslesme'); yazar(Mi, 'dt_koordinasyon, dt_mihmandarlik'); yazar(F, 'dt_koordinasyon, dt_mali');
    yazar(B, 'dt_koordinasyon, dt_eslesme, dt_mihmandarlik'); yazar(H, 'dt_koordinasyon, dt_eslesme, dt_mihmandarlik'); yazar(Ds, 'dt_koordinasyon, dt_eslesme, dt_mihmandarlik, dt_mali');
    if (Ol) G.push('GRANT INSERT, UPDATE, DELETE ON ' + tam + Ol.ad + ' TO dt_koordinasyon, dt_eslesme, dt_mihmandarlik, dt_mali;');
    // bölge görünümü işlevleri: b_… yalnız bütün tabloları okuyan rollere, bolgem_… bölge kullanıcılarına
    if (BG.islev.length) { G.push('GRANT EXECUTE ON FUNCTION ' + BG.islev.join(', ') + ' TO ' + okur + ';'); G.push('GRANT EXECUTE ON FUNCTION ' + BG.oturum.join(', ') + ' TO dt_bolge;'); }
    // bölge bildirimi: bölge kendi bölgesi için ekler ve kendi bildirimlerini görür; Koordinasyon hepsini görür, alındı / işlendi yazar
    G.push('GRANT INSERT (bolge_kodu, olusturma, eslesme, donor, harcama, personel, icerik_md5, icerik) ON ' + tam + 'bolge_bildirim TO dt_bolge;');
    G.push('GRANT UPDATE (alindi, islendi, islenen) ON ' + tam + 'bolge_bildirim TO dt_koordinasyon, dt_eslesme, dt_mihmandarlik, dt_mali;');
    // satır güvenliği
    var bolgem = '(SELECT ' + sm + '.bolgelerim())::text[]';
    kisili.forEach(function (t) {
      G.push('DROP POLICY IF EXISTS dt_tam ON ' + tam + t.ad + ';'); G.push('CREATE POLICY dt_tam ON ' + tam + t.ad + ' FOR ALL TO ' + okur + (t === Oz ? ', dt_genel' : '') + ' USING (true) WITH CHECK (true);');
      G.push('DROP POLICY IF EXISTS dt_bolge ON ' + tam + t.ad + ';');
      if (BG.kural[t.ad]) G.push('CREATE POLICY dt_bolge ON ' + tam + t.ad + ' FOR SELECT TO dt_bolge USING (' + BG.kural[t.ad] + ');');
    });
    ['dt_tam', 'dt_bolge', 'dt_bolge_ekle'].forEach(function (p) { G.push('DROP POLICY IF EXISTS ' + p + ' ON ' + tam + 'bolge_bildirim;'); });
    G.push('CREATE POLICY dt_tam ON ' + tam + 'bolge_bildirim FOR ALL TO ' + okur + ' USING (true) WITH CHECK (true);');
    G.push('CREATE POLICY dt_bolge ON ' + tam + 'bolge_bildirim FOR SELECT TO dt_bolge USING (bolge_kodu = ANY (' + bolgem + '));');
    G.push('CREATE POLICY dt_bolge_ekle ON ' + tam + 'bolge_bildirim FOR INSERT TO dt_bolge WITH CHECK (bolge_kodu = ANY (' + bolgem + '));');
    if (KimT) {   // bölge: kartını gördüğü bağışçının numarası (kart tablosunun kuralıyla aynı küme)
      ['dt_tam', 'dt_bolge'].forEach(function (p) { G.push('DROP POLICY IF EXISTS ' + p + ' ON ' + kt + ';'); });
      G.push('CREATE POLICY dt_tam ON ' + kt + ' FOR ALL TO dt_koordinasyon, dt_eslesme, dt_mihmandarlik USING (true) WITH CHECK (true);');
      G.push('CREATE POLICY dt_bolge ON ' + kt + ' FOR SELECT TO dt_bolge USING (' + (BG.tam ? 'bagisci_no::text IN (SELECT ' + tam + 'bolgem_bagisci())' :
        'EXISTS (SELECT 1 FROM ' + tam + KimT.B.ad + ' c WHERE c.' + KimT.c.ad + ' = ' + PG.KIMLIK + '.bagisci_no)') + ');');
    }
    o.push('CREATE OR REPLACE FUNCTION ' + sm + '.yetki_kur() RETURNS text LANGUAGE plpgsql AS $f$\nDECLARE r text; eksik text[] := ARRAY[]::text[];\nBEGIN\n  FOREACH r IN ARRAY ARRAY[' + PG.ROLLER.map(d).join(', ') + '] LOOP\n' +
      "    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN\n      BEGIN\n        EXECUTE format('CREATE ROLE %I NOLOGIN', r);\n      EXCEPTION WHEN insufficient_privilege THEN\n        eksik := eksik || r;\n      END;\n    END IF;\n  END LOOP;\n" +
      "  IF cardinality(eksik) > 0 THEN\n    RETURN 'ROLLER OLUŞTURULAMADI (bu kullanıcının CREATEROLE yetkisi yok): ' || array_to_string(eksik, ', ') || '. Tablolar yalnız sahibine açık. Rol oluşturabilen bir kullanıcıyla SELECT " + sm + ".yetki_kur() çalıştırın.';\n  END IF;\n  " +
      G.join('\n  ') + "\n  RETURN 'TAMAM: " + PG.ROLLER.length + " rol, " + (kisili.length + 1 + (KimT ? 1 : 0)) + ' tabloda satır güvenliği' + (BG.tam ? ', bölge görünümü bölge dosyasıyla aynı' : ', bölge görünümü yalın') + "';\nEND\n$f$;");
    o.push('COMMENT ON FUNCTION ' + sm + '.yetki_kur() IS ' + d('Rolleri (yoksa) oluşturur, izinleri ve bölge kullanıcıları için satır güvenliğini kurar. Yeniden çalıştırılabilir.') + ';');
    PG.ROLLER.forEach(function (r) { M.rolNot = M.rolNot || {}; M.rolNot[r] = PG.ROL_AD[r]; });
    return o.join('\n') + '\n';
  };

  /* ---------------- SQL: kurulum adımları ---------------- */
  /** kodlama denetimi (yalnız ASCII: UTF8 olmayan veritabanı da okuyabilsin) */
  PG.kodlamaSql = function () {
    return "DO $f$\nBEGIN\n  IF current_setting('server_encoding') <> 'UTF8' THEN\n    RAISE EXCEPTION 'Veritabaninin kodlamasi % (UTF8 olmali). UTF8 ile olusturun: CREATE DATABASE ... ENCODING ''UTF8'' TEMPLATE template0', current_setting('server_encoding') USING ERRCODE = 'DT003';\n  END IF;\nEND\n$f$;\n";
  };
  /** işlemin başı: var olan şema (yenile verilmediyse durur; verildiyse eski şema dt_eski_… adıyla saklanır) */
  PG.basSql = function (M) {
    var sm = M.sema;
    return "DO $f$\nDECLARE eski text; taban text; n integer := 1; r record; t record;\nBEGIN\n" +
      "  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = " + d(sm) + ") THEN\n    IF current_setting('dt.yenile', true) IS DISTINCT FROM '1' THEN\n" +
      "      RAISE EXCEPTION '" + sm + " şeması bu veritabanında zaten var' USING ERRCODE = 'DT001', HINT = 'Var olan veri silinmez. Yeniden kurmak için: psql -v yenile=1 -f kurulum.sql (eski şema " + sm + "_eski_… adıyla saklanır).';\n    END IF;\n" +
      "    taban := " + d(sm + '_eski_') + " || to_char(clock_timestamp(), 'YYYYMMDD_HH24MISS');\n    eski := taban;\n" +
      "    WHILE EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = eski) LOOP\n      n := n + 1; eski := taban || '_' || n;\n    END LOOP;\n" +
      "    FOR t IN SELECT c.oid::regclass AS ad FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = " + d(sm) + " AND c.relkind = 'r' LOOP\n      EXECUTE format('ALTER TABLE %s DISABLE TRIGGER USER', t.ad);\n    END LOOP;\n" +
      "    FOR r IN SELECT rolname FROM pg_roles WHERE rolname = ANY (ARRAY[" + PG.ROLLER.map(d).join(', ') + "]) LOOP\n      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA " + sm + " FROM %I', r.rolname);\n      EXECUTE format('REVOKE ALL ON SCHEMA " + sm + " FROM %I', r.rolname);\n    END LOOP;\n" +
      "    EXECUTE format('ALTER SCHEMA " + sm + " RENAME TO %I', eski);\n    PERFORM set_config('dt.onceki', eski, true);\n  END IF;\nEND\n$f$;\n";
  };
  /** veri yüklendikten sonra: içerik karşılaştırması, dt.denetim(), tutmayan varsa işlem durur */
  PG.denetimSql = function (M) {
    var sm = M.sema, o = [], g = 'İçerik (uygulamadaki tabloyla)';
    M.tablolar.forEach(function (T) { if (T.md5 == null) throw new Error(T.sayfa + ': veri üretilmeden denetim yazılamaz'); o.push('UPDATE ' + sm + '.kurulum_tablo SET icerik_md5 = ' + d(T.md5) + ' WHERE tablo = ' + d(T.ad) + ';'); });
    M.tablolar.forEach(function (T) {
      o.push('INSERT INTO ' + sm + '.kurulum_denetim (grup, ad, beklenen, bulunan) VALUES (' + [d(g), d(T.sayfa + ': satır sayısı'), d(String(T.n)), '(SELECT count(*)::text FROM ' + sm + '.' + T.ad + ')'].join(', ') + ');');
      o.push('INSERT INTO ' + sm + '.kurulum_denetim (grup, ad, beklenen, bulunan) VALUES (' + [d(g), d(T.sayfa + ': içerik özeti (MD5; her satır, her hücre)'), d(T.md5), PG.ozetSql(M, T)].join(', ') + ');');
    });
    // T.C. Kimlik No: kurulumda yüklenen numaralar (kısıtlı tablo). Önceki kurulumdan taşınanlar bu denetimden sonra eklenir (PG.sonSql)
    var Kim = kimlikTanim(M), Kz = M.kimlikYazilan;
    if (Kim && Kz && kimlikYuklenir(M)) {
      var kOz = kimlikOzetSql(sm, { B: Kim.B.ad, pk: Kim.c.ad });
      o.push('INSERT INTO ' + sm + '.kurulum_denetim (grup, ad, beklenen, bulunan) VALUES (' + [d(g), d('T.C. KİMLİK NO: satır sayısı'), d(String(Kz.n)), '(SELECT count(*)::text FROM ' + sm + '.' + PG.KIMLIK + ')'].join(', ') + ');');
      o.push('INSERT INTO ' + sm + '.kurulum_denetim (grup, ad, beklenen, bulunan) VALUES (' + [d(g), d('T.C. KİMLİK NO: içerik özeti (MD5; bağışçı no ve numara)'), d(Kz.md5), '(SELECT x.md5 FROM (' + kOz.replace('SELECT count(*), md5(', 'SELECT md5(') + ') x(md5))'].join(', ') + ');');
    }
    o.push('UPDATE ' + sm + ".kurulum_denetim SET sonuc = CASE WHEN beklenen IS NOT DISTINCT FROM bulunan THEN 'TAMAM' ELSE 'FARK' END, aciklama = '' WHERE sonuc IS NULL;");
    o.push('INSERT INTO ' + sm + '.kurulum_denetim (grup, ad, beklenen, bulunan, sonuc, aciklama) SELECT grup, ad, beklenen, bulunan, sonuc, aciklama FROM ' + sm + '.denetim();');
    o.push("DO $f$\nDECLARE n integer; ilk text;\nBEGIN\n  SELECT count(*), min(grup || ' › ' || ad || ' (beklenen ' || coalesce(beklenen, '–') || ', bulunan ' || coalesce(bulunan, '–') || ')') INTO n, ilk FROM " + sm + ".kurulum_denetim WHERE sonuc = 'FARK';\n" +
      "  IF n > 0 THEN\n    RAISE EXCEPTION 'Yükleme doğrulanamadı: % kontrol tutmuyor. İlk: %', n, ilk USING ERRCODE = 'DT002', HINT = 'Hiçbir şey kaydedilmedi: işlem geri alındı.';\n  END IF;\nEND\n$f$;");
    o.push('UPDATE ' + sm + ".kurulum SET onceki_sema = nullif(current_setting('dt.onceki', true), ''), denetim = (SELECT count(*) FILTER (WHERE sonuc = 'TAMAM') || ' kontrol tutuyor' || CASE WHEN count(*) FILTER (WHERE sonuc = 'BİLGİ') > 0 THEN ', ' || count(*) FILTER (WHERE sonuc = 'BİLGİ') || ' bilgi' ELSE '' END FROM " + sm + '.kurulum_denetim);');
    return o.join('\n') + '\n';
  };
  /** son adım: roller ve izinler; yeniden kurulumda bölge kullanıcıları, iz kaydı, bölge bildirimleri ve kurulum geçmişi eski şemadan yenisine taşınır */
  PG.sonSql = function (M) {
    var sm = M.sema, Bl = PG.tablo(M, 'BÖLGE'), bkPk = Bl && Bl.pk && Bl.pk.length === 1 ? Bl.pk[0] : null;
    // T.C. Kimlik No: önceki kurulumdaki numaralar, kartı yeni kurulumda da olan ve kaynaktan numarası gelmemiş bağışçılar için taşınır (kaynaktan gelen geçerlidir)
    var Kim = kimlikTanim(M), kimlikTasi = Kim && M.kimlikYaz !== false ? "  IF to_regclass(format('%I." + PG.KIMLIK + "', eski)) IS NOT NULL THEN\n    ALTER TABLE " + sm + '.' + PG.KIMLIK + " DISABLE TRIGGER USER;\n" +
      "    EXECUTE format('INSERT INTO " + sm + '.' + PG.KIMLIK + ' (bagisci_no, tc_kimlik_no, zaman, yazan) SELECT b.' + Kim.c.ad + ', k.tc_kimlik_no, k.zaman, k.yazan FROM %I.' + PG.KIMLIK + ' k JOIN ' + sm + '.' + Kim.B.ad + ' b ON b.' + Kim.c.ad + "::text = k.bagisci_no::text ON CONFLICT (bagisci_no) DO NOTHING', eski);\n" +
      '    GET DIAGNOSTICS n = ROW_COUNT;\n    ALTER TABLE ' + sm + '.' + PG.KIMLIK + " ENABLE TRIGGER USER;\n    IF n > 0 THEN\n" +
      '      INSERT INTO ' + sm + ".kurulum_gecmis (olay, model_surumu, aciklama) VALUES ('T.C. KİMLİK NO', " + PG.SURUM + ", n || ' numara önceki kurulumdan taşındı');\n    END IF;\n  END IF;\n" : '';
    return 'UPDATE ' + sm + '.kurulum SET yetki = ' + sm + ".yetki_kur();\nDO $f$\nDECLARE eski text := nullif(current_setting('dt.onceki', true), ''); n bigint := 0;\nBEGIN\n  IF eski IS NULL THEN RETURN; END IF;\n" +
      "  IF to_regclass(format('%I.yetki_bolge', eski)) IS NOT NULL THEN\n    EXECUTE format('INSERT INTO " + sm + ".yetki_bolge (kullanici, bolge_kodu) SELECT y.kullanici, y.bolge_kodu FROM %I.yetki_bolge y" +
      (bkPk ? ' WHERE EXISTS (SELECT 1 FROM ' + sm + '.' + Bl.ad + ' b WHERE b.' + bkPk + ' = y.bolge_kodu)' : '') + "', eski);\n  END IF;\n" +
      "  IF to_regclass(format('%I.iz', eski)) IS NOT NULL THEN\n    EXECUTE format('INSERT INTO " + sm + ".iz (zaman, islem_no, kullanici, uygulama, tablo, dt_sira, anahtar, islem, eski, yeni) SELECT zaman, islem_no, kullanici, uygulama, tablo, dt_sira, anahtar, islem, eski, yeni FROM %I.iz ORDER BY iz_no', eski);\n  END IF;\n" +
      // bölge bildirimleri numaralarıyla taşınır (tetikleyiciler bu sırada kapalı: zaman ve gönderen olduğu gibi kalır)
      "  IF to_regclass(format('%I.bolge_bildirim', eski)) IS NOT NULL THEN\n    ALTER TABLE " + sm + ".bolge_bildirim DISABLE TRIGGER USER;\n" +
      "    EXECUTE format('INSERT INTO " + sm + ".bolge_bildirim (bildirim_no, bolge_kodu, zaman, gonderen, uygulama, olusturma, eslesme, donor, harcama, personel, boyut, icerik_md5, icerik, alindi, alan, islendi, isleyen, islenen) OVERRIDING SYSTEM VALUE " +
      "SELECT b.bildirim_no, b.bolge_kodu, b.zaman, b.gonderen, b.uygulama, b.olusturma, b.eslesme, b.donor, b.harcama, b.personel, b.boyut, b.icerik_md5, b.icerik, b.alindi, b.alan, b.islendi, b.isleyen, b.islenen FROM %I.bolge_bildirim b" +
      (bkPk ? ' WHERE EXISTS (SELECT 1 FROM ' + sm + '.' + Bl.ad + ' x WHERE x.' + bkPk + ' = b.bolge_kodu)' : '') + " ORDER BY b.bildirim_no', eski);\n" +
      "    ALTER TABLE " + sm + ".bolge_bildirim ENABLE TRIGGER USER;\n" +
      "    PERFORM setval(pg_get_serial_sequence('" + sm + ".bolge_bildirim', 'bildirim_no'), coalesce((SELECT max(bildirim_no) FROM " + sm + ".bolge_bildirim), 1), EXISTS (SELECT 1 FROM " + sm + ".bolge_bildirim));\n  END IF;\n" +
      // kurulum geçmişi: eski şemanın geçmişi (model 1’de yoktu: kurulum satırından yazılır), sonra bu kurulum “YENİDEN KURULUM” olarak
      "  IF to_regclass(format('%I.kurulum_gecmis', eski)) IS NOT NULL THEN\n    EXECUTE format('INSERT INTO " + sm + ".kurulum_gecmis (zaman, kullanici, uygulama, olay, model_surumu, aciklama) SELECT zaman, kullanici, uygulama, olay, model_surumu, aciklama FROM %I.kurulum_gecmis ORDER BY gecmis_no', eski);\n" +
      "  ELSIF to_regclass(format('%I.kurulum', eski)) IS NOT NULL THEN\n    EXECUTE format('INSERT INTO " + sm + ".kurulum_gecmis (zaman, kullanici, uygulama, olay, model_surumu, aciklama) SELECT zaman, kuran, uygulama, ''KURULUM'', model_surumu, kaynak_dosya FROM %I.kurulum', eski);\n  END IF;\n" +
      kimlikTasi +
      "  UPDATE " + sm + ".kurulum_gecmis SET olay = 'YENİDEN KURULUM', aciklama = concat_ws(' · ', aciklama, 'önceki şema ' || eski) WHERE gecmis_no = (SELECT min(gecmis_no) FROM " + sm + ".kurulum_gecmis);\nEND\n$f$;\n";
  };

  /** Kurulum: bağlantı üzerinden tek işlemde. bag: { sorgu(sql) → Promise, kopyaYaz(sql, [yazı]) → Promise } · o: { yenile, ilerleme: fn(yazı) }
   *  → Promise<{ tablo, satir, sure, kurulum: {…}, denetim: [{ grup, ad, beklenen, bulunan, sonuc, aciklama }] }> · hata olursa işlem geri alınır */
  PG.kur = function (M, bag, o) {
    o = o || {};
    var sm = M.sema, t0 = Date.now(), ilerle = o.ilerleme || function () { }, basladi = false;
    if (M.hatalar.length) return Promise.reject(new Error('Model kurulamaz: ' + M.hatalar.join('; ')));
    M.kimlikYaz = o.kimlik !== false; M.kimlikYazilan = null;
    var sira = Promise.resolve().then(function () { ilerle('Veritabanı hazırlanıyor…'); return bag.sorgu("SELECT current_setting('server_encoding')"); }).then(function (r) {
      var kod = sonSonuc(r).satirlar[0][0];
      if (kod !== 'UTF8') { var e = new Error('Veritabanının kodlaması ' + kod + ' (UTF8 olmalı). Veritabanını UTF8 ile oluşturun: CREATE DATABASE … ENCODING \'UTF8\' TEMPLATE template0'); e.kod = 'DT003'; throw e; }
      return bag.sorgu('BEGIN');
    }).then(function () {
      basladi = true;
      return bag.sorgu("SET LOCAL standard_conforming_strings = on; SET LOCAL client_min_messages = warning; SET LOCAL search_path = pg_catalog; SELECT set_config('dt.yenile', " + d(o.yenile ? '1' : '0') + ", true), set_config('dt.onceki', '', true);");
    }).then(function () { return bag.sorgu(PG.basSql(M)); }).then(function () { return bag.sorgu(PG.sema(M)); });
    M.tablolar.forEach(function (T, n) {
      sira = sira.then(function () {
        ilerle('Yükleniyor: ' + T.sayfa + ' (' + (n + 1) + ' / ' + M.tablolar.length + ')…');
        var P = [], r = PG.veri(M, T, function (s) { P.push(s); });
        return bag.kopyaYaz(r.sql, P).then(function (c) { if (c && c.n != null && c.n !== r.n) throw new Error(T.sayfa + ': ' + r.n + ' satır gönderildi, veritabanı ' + c.n + ' satır aldı'); });
      });
    });
    return sira.then(function () { ilerle('Anahtarlar ve ilişkiler kuruluyor…'); return bag.sorgu(PG.kisit(M)); })
      .then(function () { return bag.sorgu(PG.islev(M)); }).then(function () { return bag.sorgu(PG.iz(M)); }).then(function () { return bag.sorgu(PG.yetki(M)); })
      .then(function () {
        if (!kimlikYuklenir(M)) return null;
        ilerle('Yükleniyor: T.C. Kimlik No…');
        var P = [], r = PG.kimlikVeri(M, function (s) { P.push(s); });
        return bag.kopyaYaz(r.sql, P).then(function (c) { if (c && c.n != null && c.n !== r.n) throw new Error('T.C. Kimlik No: ' + r.n + ' satır gönderildi, veritabanı ' + c.n + ' satır aldı'); }, function (e) { throw kimlikGizle(e); });
      })
      .then(function () { ilerle('Veritabanında denetleniyor…'); return bag.sorgu(PG.denetimSql(M)); }).then(function () { return bag.sorgu(PG.sonSql(M)); })
      .then(function () { return bag.sorgu('COMMIT'); }).then(function () { basladi = false; return PG.durum(bag, sm); })
      .then(function (D) { D.sure = Date.now() - t0; D.tablo = M.tablolar.length; D.satir = M.satir; D.kimlik = M.kimlikYazilan ? M.kimlikYazilan.n : 0; return D; })
      .catch(function (e) { var geri = basladi ? Promise.resolve(bag.sorgu('ROLLBACK')).catch(function () { }) : Promise.resolve(); return geri.then(function () { throw e; }); });
  };
  var nesne = function (R) { var a = R.alanlar.map(function (x) { return x.ad; }); return R.satirlar.map(function (s) { var z = {}; a.forEach(function (k, n) { z[k] = s[n]; }); return z; }); };
  var sonSonuc = function (r) { return r && r.sonuclar ? r.sonuclar[r.sonuclar.length - 1] : r; };
  /** veritabanındaki kurulumun durumu: { var: false } ya da { var: true, kurulum, denetim, tablolar, iz }
   *  Kurulum var ama kullanıcının şemaya erişimi yoksa (rol verilmemiş): { var: true, yetkisiz: true } (kurulumun ayrıntısı okunmaz) */
  PG.durum = function (bag, sm) {
    sm = sm || PG.SEMA;
    // katalogdan sorulur: to_regclass, şemaya erişimi olmayan kullanıcıda hata verir
    return bag.sorgu("SELECT EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = " + d(sm) + " AND c.relname = 'kurulum' AND c.relkind = 'r') AS kurulu, " +
      "coalesce((SELECT has_schema_privilege(n.oid, 'USAGE') AND has_table_privilege(c.oid, 'SELECT') FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = " + d(sm) + " AND c.relname = 'kurulum' AND c.relkind = 'r'), false) AS erisim, " +
      "current_database() AS veritabani, current_user AS kullanici, current_setting('server_version') AS surum, current_setting('server_encoding') AS kodlama, (SELECT count(*) FROM pg_namespace WHERE nspname LIKE " + d(sm + '\\_eski\\_%') + ") AS eski").then(function (r) {
      var z = nesne(sonSonuc(r))[0], D = { var: z.kurulu === 't', veritabani: z.veritabani, kullanici: z.kullanici, surum: z.surum, kodlama: z.kodlama, eski: +z.eski };
      if (!D.var) return D;
      if (z.erisim !== 't') { D.yetkisiz = true; return D; }
      return bag.sorgu('SELECT * FROM ' + sm + '.kurulum').then(function (k) {
        D.kurulum = nesne(sonSonuc(k))[0] || null;
        return bag.sorgu('SELECT grup, ad, beklenen, bulunan, sonuc, aciklama FROM ' + sm + '.kurulum_denetim ORDER BY sira');
      }).then(function (k) {
        D.denetim = nesne(sonSonuc(k));
        return bag.sorgu('SELECT sira, tablo, sayfa, tur, satir, sutun, anahtar, icerik_md5 FROM ' + sm + '.kurulum_tablo ORDER BY sira');
      }).then(function (k) {
        D.tablolar = nesne(sonSonuc(k)).map(function (t) { t.sira = +t.sira; t.satir = +t.satir; t.sutun = +t.sutun; return t; });
        return bag.sorgu('SELECT count(*) AS n, max(zaman) AS son FROM ' + sm + '.iz').then(function (i) { var x = nesne(sonSonuc(i))[0]; D.iz = { n: +x.n, son: x.son }; }, function () { D.iz = null; });
      }).then(function () { return D; });
    });
  };

  /* ---------------- kurulum paketi (psql) ---------------- */
  var dosyaNo = function (n) { return (n < 10 ? '0' : '') + n; };
  /** Paketin dosyaları sırayla: [{ name, uret() → yazı }]. İçerik uret() çağrılınca üretilir (büyük kaynakta bellek için tek tek); sıra korunmalıdır:
   *  denetim dosyası, veri dosyalarında hesaplanan içerik özetlerini yazar. o.kimlik === false: T.C. Kimlik No pakete girmez. */
  PG.paketDosyalari = function (M, o) {
    if (M.hatalar.length) throw new Error('Model kurulamaz: ' + M.hatalar.join('; '));
    M.kimlikYaz = !(o && o.kimlik === false); M.kimlikYazilan = null;
    var sm = M.sema, F = [], ana = [];
    var bas = '-- Donör Takip · PostgreSQL kurulum paketi · ' + kunyeYazi(M) + '\n-- Bu dosya kurulum.sql tarafından çağrılır.\n';
    var ekle = function (ad, uret) { F.push({ name: 'sql/' + ad, uret: function () { return bas + uret(); } }); ana.push('\\ir sql/' + ad); };
    ekle('01_sema.sql', function () { return PG.sema(M); });
    M.tablolar.forEach(function (T, n) {
      ekle('02_veri_' + dosyaNo(n + 1) + '_' + T.ad + '.sql', function () { var P = [], r = PG.veri(M, T, function (s) { P.push(s); }); return r.sql + ';\n' + P.join('') + '\\.\n'; });
    });
    ekle('03_kisit.sql', function () { return PG.kisit(M); }); ekle('04_islev.sql', function () { return PG.islev(M); }); ekle('05_iz.sql', function () { return PG.iz(M); }); ekle('06_yetki.sql', function () { return PG.yetki(M); });
    ekle('07_kimlik.sql', function () {
      if (!kimlikYuklenir(M)) return '-- T.C. Kimlik No bu paketle yüklenmez (' + (!kimlikTanim(M) ? 'kaynakta bağışçı kartının tekil anahtarı yok' : M.kimlikYaz === false ? 'paket numarasız oluşturuldu' : 'kaynakta numara yok') +
        '). Tablo boş kurulur; numaralar bilgisayar programından yüklenebilir.\n';
      var P = [], r = PG.kimlikVeri(M, function (s) { P.push(s); });
      return '-- T.C. Kimlik No: ' + r.n + ' bağışçı · kısıtlı tablo ' + sm + '.' + PG.KIMLIK + ' · bu dosya kimlik numarası içerir\n' + r.sql + ';\n' + P.join('') + '\\.\n';
    });
    ekle('08_denetim.sql', function () { return PG.denetimSql(M) + PG.sonSql(M); });
    var kurulum = '-- Donör Takip · PostgreSQL kurulumu · ' + kunyeYazi(M) + '\n-- Çalıştırma (paketin klasöründe):   psql -h SUNUCU -U KULLANICI -d VERITABANI -f kurulum.sql\n-- Var olan kurulumun yerine:        psql -v yenile=1 … -f kurulum.sql   (eski şema ' + sm + '_eski_… adıyla saklanır)\n' +
      '-- Her şey tek işlemdir: bir denetim tutmazsa hiçbir şey kaydedilmez.\n\\set ON_ERROR_STOP on\n\\encoding UTF8\n\\if :{?yenile}\n\\else\n\\set yenile 0\n\\endif\n' + PG.kodlamaSql() + 'BEGIN;\nSET LOCAL standard_conforming_strings = on;\nSET LOCAL client_min_messages = warning;\nSET LOCAL search_path = pg_catalog;\n' +
      "SELECT set_config('dt.yenile', :'yenile', true) AS yenile, set_config('dt.onceki', '', true) AS onceki \\gset dt_\n" + PG.basSql(M) + ana.join('\n') + '\nCOMMIT;\n' +
      "\\echo\n\\echo 'Kurulum tamamlandı. Denetim:'\nSELECT grup, ad, beklenen, bulunan, sonuc FROM " + sm + ".kurulum_denetim ORDER BY sira;\nSELECT zaman, kuran, kaynak_dosya, tablo_sayisi, satir_sayisi, denetim, yetki, onceki_sema FROM " + sm + '.kurulum;\n';
    F.unshift({ name: 'kurulum.sql', uret: function () { return kurulum; } }, { name: 'OKU.md', uret: function () { return PG.belge(M); } });
    // kurulumun çağırmadığı iki yardımcı dosya: eski modeldeki kurulumu veriye dokunmadan yükseltme; bölge kullanıcılarını açma
    F.push({ name: 'yukselt.sql', uret: function () { return PG.yukseltDosya(M); } }, { name: 'bolge_kullanicilari.sql', uret: function () { return PG.bolgeKullaniciSql(PG.bolgeListe(M), { sema: sm }); } });
    if (root.MSJPG) F.push({ name: 'mesajlasma.sql', uret: function () { return root.MSJPG.dosya(); } });   // mesajlaşma: ayrı şema, ayrıca çalıştırılır (docs/mesajlasma.md)
    return F;
  };
  /** psql için yükseltme dosyası: eski modeldeki (1 ya da 2) kurulumu veriye dokunmadan bu modele getirir; tek işlem */
  PG.yukseltDosya = function (M) {
    var sm = M.sema;
    return '-- Donör Takip · PostgreSQL modelini yükseltme (' + PG.SURUM + ') · ' + kunyeYazi(M) + '\n-- Daha önce kurulmuş veritabanını VERİYE DOKUNMADAN bu sürümün modeline getirir: bölge görünümü, bölge bildirimi, kurulum geçmişi,\n-- T.C. Kimlik No tablosu (boş kurulur; numaralar bilgisayar programından yüklenir).\n' +
      '-- Aynı yapıdaki kaynaktan kurulmuş veritabanı içindir. Çalıştırma:   psql -h SUNUCU -U KURAN_KULLANICI -d VERITABANI -f yukselt.sql\n-- Bilgisayar programı da aynı işi yapar: Veri Kaynağı › PostgreSQL › “Veritabanını güncelle”.\n' +
      '\\set ON_ERROR_STOP on\n\\encoding UTF8\nBEGIN;\nSET LOCAL standard_conforming_strings = on;\nSET LOCAL client_min_messages = warning;\nSET LOCAL search_path = pg_catalog;\nLOCK TABLE ' + sm + '.kurulum IN EXCLUSIVE MODE;\n' +
      PG.yukseltSql(M) + 'COMMIT;\n\\echo\n\\echo \'Yükseltme tamamlandı.\'\nSELECT zaman, kullanici, olay, model_surumu, aciklama FROM ' + sm + '.kurulum_gecmis ORDER BY gecmis_no;\nSELECT model_surumu, yetki FROM ' + sm + '.kurulum;\n' +
      "SELECT 'Denetim: ' || count(*) || ' kontrol, tutmayan ' || count(*) FILTER (WHERE sonuc = 'FARK') AS denetim FROM " + sm + '.denetim();\n';
  };
  /** modeldeki BÖLGE tablosundan bölgeler: [{ kod, ad }] (TÜR sütunu varsa yalnız “BÖLGE” satırları); tablo verisi yoksa uygulamanın 18 bölgesi */
  PG.bolgeListe = function (M) {
    var T = PG.tablo(M, 'BÖLGE'), cK = PG.sutun(M, 'BÖLGE', 'BÖLGE KODU'), cA = PG.sutun(M, 'BÖLGE', 'BÖLGE'), cT = PG.sutun(M, 'BÖLGE', 'TÜR'), L = [], VK = root.VK;
    if (T && T.k && cK && cA) for (var i = 0; i < T.k.n; i++) { var kod = yaz(T.k.al(i, cK.j)), tur = cT ? bk(T.k.al(i, cT.j)) : 'bölge'; if (kod && (tur === 'bölge' || tur === 'bolge')) L.push({ kod: kod, ad: yaz(T.k.al(i, cA.j)) }); }
    if (!L.length && VK && VK.BOLGE_KOD) VK.BOLGE_KOD.forEach(function (kod, i) { L.push({ kod: kod, ad: VK.bolgeAd(i) }); });
    return L;
  };
  /** Paketin dosyaları: [{ name, data }] (kurulum.sql, OKU.md, sql/…) */
  PG.paket = function (M, o) { return PG.paketDosyalari(M, o).map(function (f) { return { name: f.name, data: f.uret() }; }); };
  /** paketin açıklaması (BT için) */
  PG.belge = function (M) {
    var sm = M.sema, L = [], kur = M.iliskiler.filter(function (R) { return R.kisit; }).length;
    L.push('# Donör Takip · PostgreSQL kurulum paketi', '', 'Kaynak: ' + (M.dosya || '–') + ' · ' + kunyeYazi(M), 'Uygulama: Donör Takip ' + (M.uygulama || '') + ' · model sürümü ' + PG.SURUM, '',
      '## İçindekiler', '', '- `kurulum.sql`: tek komutla kurulum (psql)', '- `sql/01_sema.sql`: `' + sm + '` şeması, ' + M.tablolar.length + ' tablo, sütun açıklamaları',
      '- `sql/02_veri_…sql`: tabloların verisi (COPY), toplam ' + M.satir.toLocaleString('tr-TR') + ' satır', '- `sql/03_kisit.sql`: birincil anahtarlar, ' + kur + ' yabancı anahtar, dizinler',
      '- `sql/04_islev.sql`: `' + sm + '.denetim()`, `' + sm + '.kunye()`, `' + sm + '.tarih` (takvim görünümü)', '- `sql/05_iz.sql`: iz kaydı (`' + sm + '.iz`) ve tetikleyiciler', '- `sql/06_yetki.sql`: roller ve satır güvenliği (`' + sm + '.yetki_kur()`)',
      '- `sql/07_kimlik.sql`: T.C. Kimlik No (kısıtlı tablo; aşağıda)', '- `sql/08_denetim.sql`: yüklenen verinin veritabanında denetimi', '- `yukselt.sql`: daha önce kurulmuş veritabanını veriye dokunmadan bu modele getirir (kurulum çağırmaz; aşağıda)',
      '- `bolge_kullanicilari.sql`: 18 bölgenin kullanıcılarını açar (kurulum çağırmaz; aşağıda)' +
        (root.MSJPG ? '\n- `mesajlasma.sql`: bölgelerle Koordinasyon birimlerinin yazışmaları (ayrı şema `dt_mesaj`; kurulumdan sonra bir kez çalıştırılır, kurulum çağırmaz)' : ''), '',
      '## Kurulum', '', '1. Boş bir veritabanı oluşturun (kodlama UTF8 olmalı):', '', '       CREATE DATABASE donortakip ENCODING \'UTF8\' TEMPLATE template0;', '',
      '2. Paketi açtığınız klasörde çalıştırın:', '', '       psql -h SUNUCU -U KULLANICI -d donortakip -f kurulum.sql', '',
      '   Kurulum tek işlemdir. Sonunda denetim tablosu yazılır; bir satır bile tutmazsa hiçbir şey kaydedilmez.', '',
      '3. Var olan kurulumun yerine yenisini kurmak için `-v yenile=1` ekleyin. Eski şema silinmez; `' + sm + '_eski_YYYYAAGG_SSDDSS` adıyla saklanır (gerekmiyorsa `DROP SCHEMA … CASCADE` ile siz silersiniz).', '',
      'PostgreSQL 12 ve sonrası; 16, 17 ve 18 sürümlerinde sınandı. psql 10 ve sonrası gerekir.', '',
      '## Yükseltme', '', 'Önceki sürümle (model 1 ya da 2) kurulmuş veritabanı silinmez ve yeniden yüklenmez; modeli yerinde yükseltilir:', '', '       psql -h SUNUCU -U KURAN_KULLANICI -d donortakip -f yukselt.sql', '',
      'Yükseltme veriye dokunmaz: bölge görünümünün kurallarını, bölge bildirimi tablosunu, kurulum geçmişini ve T.C. Kimlik No tablosunu (boş) ekler. Tek işlemdir. Bilgisayar programı da aynı işi yapar (Veri Kaynağı › PostgreSQL › “Veritabanını güncelle”).',
      'Yükseltmeden sonra numaralar bilgisayar programından yüklenir: Veri Kaynağı › PostgreSQL › “T.C. Kimlik No’ları veritabanına yükle”.',
      '`kurulum.sql -v yenile=1` ise veritabanını kaynak dosyadan YENİDEN kurar: kurulumdan sonra veritabanına yazılmış değişiklikleri içermez. Yalnız yükseltmek için `yukselt.sql` kullanın.', '',
      '## Tablolar', '', '| Tablo | Kaynaktaki sayfa | Satır | Sütun | Birincil anahtar |', '|---|---|---:|---:|---|');
    M.tablolar.forEach(function (T) { L.push('| `' + sm + '.' + T.ad + '` | ' + T.sayfa + ' | ' + T.n.toLocaleString('tr-TR') + ' | ' + T.sutunlar.length + ' | ' + (T.pk ? T.pk.join(', ') : '–') + ' |'); });
    L.push('', 'Her tabloda `dt_sira` (kaynaktaki satır sırası) vardır. Sütun adları kaynaktaki başlıklardan türetilir (küçük harf, Türkçe harfler düz); özgün başlık ve açıklama sütunun yorumundadır (`\\d+ ' + sm + '.eslesme`) ve `' + sm + '.kurulum_sutun` tablosundadır.',
      'T.C. Kimlik No bu tablolarda sütun değildir: ayrı ve kısıtlı tablodadır (aşağıda “T.C. Kimlik No”).', '', M.olayKaynak === 'dosya' ? '`' + sm + '.surec_olaylari` kaynak dosyadaki sayfadır (üretim günündeki hâl).' : '`' + sm + '.surec_olaylari` kayıt tablolarından uygulamanın kurallarıyla üretildi.', '',
      '## Denetim', '', 'Kurulum iki denetimden geçer; sonuçlar `' + sm + '.kurulum_denetim` tablosundadır.', '',
      '1. **İçerik:** her tablonun satır sayısı ve içerik özeti (her satırın her hücresinden hesaplanan MD5) uygulamada hesaplanır, veritabanında yeniden hesaplanır ve karşılaştırılır.',
      '2. **Kaynakla:** `' + sm + '.denetim()` künyedeki kayıt sayılarını, sayıma giren kayıtları ve tutarı, anahtarların tekilliğini, tablolar arası ilişkileri, bölge ve yıl toplamlarını veritabanındaki kayıtlardan SQL ile yeniden hesaplar.', '',
      'Denetim her zaman yeniden çalıştırılabilir:', '', '       SELECT * FROM ' + sm + '.denetim();', '',
      '## Roller', '', 'Roller giriş yapamaz (NOLOGIN); kullanıcılara üyelik verilir: `GRANT dt_koordinasyon TO ayse;`', '', '| Rol | Yetki |', '|---|---|');
    PG.ROLLER.forEach(function (r) { L.push('| `' + r + '` | ' + PG.ROL_AD[r] + ' |'); });
    L.push('', 'Kuran kullanıcının rol oluşturma yetkisi (CREATEROLE) yoksa tablolar yalnız sahibine açık kalır; yetkili kullanıcı `SELECT ' + sm + '.yetki_kur();` çalıştırınca roller ve izinler kurulur.', 'Kayıt tablolarında silme yetkisi hiçbir role verilmez. Kayıtlardan üretilen süreç olayları yeniden yazılabilir; `dt_koordinasyon` T.C. Kimlik No’yu kaldırabilir.', '');
    var kimT = kimlikTanim(M), kt = '`' + sm + '.' + PG.KIMLIK + '`';
    if (kimT) L.push('## T.C. Kimlik No', '', 'Bağışçının T.C. Kimlik No’su kaynağın tablolarında sütun değildir; ayrı ve kısıtlı bir tablodadır: ' + kt + ' (bağışçı no → numara).',
      kimlikYuklenir(M) ? 'Bu paket ' + M.kimlik.length.toLocaleString('tr-TR') + ' bağışçının numarasını yükler (`sql/07_kimlik.sql`; dosya kimlik numarası içerir, paketi buna göre saklayın ve taşıyın).' :
        'Bu paket numara yüklemez (' + (M.kimlikYaz === false ? 'numarasız oluşturuldu' : 'kaynakta numara yok') + '): tablo boş kurulur.', '',
      '- **Okur:** `dt_koordinasyon`, `dt_eslesme`, `dt_mihmandarlik` (hepsini); `dt_bolge` (yalnız kartını gördüğü bağışçılarınkini: satır güvenliği).', '- **Okuyamaz:** `dt_okur` (rapor), `dt_mali`, `dt_genel`.',
      '- **Yazar:** kuran kullanıcı ve `dt_koordinasyon` (bilgisayar programından: Veri Kaynağı › PostgreSQL › “T.C. Kimlik No’ları veritabanına yükle”).', '',
      'Numara veritabanında da denetlenir (`' + sm + '.tckn_gecerli`); kartı olmayan bağışçının numarası yazılamaz. Eklenen, değişen ve silinen numara sayısı `' + sm + '.kurulum_gecmis` tablosuna yazılır (numaranın kendisi yazılmaz); iz kaydı bu tabloyu izlemez.',
      'Yeniden kurulumda (`-v yenile=1`) önceki kurulumdaki numaralar, kartı duran bağışçılar için yeni tabloya taşınır. Tamamını kaldırmak için `DELETE FROM ' + sm + '.' + PG.KIMLIK + ';` (saklanan `' + sm + '_eski_…` şemalarındaki tabloyu da boşaltın); bilgisayar programı ikisini birlikte yapar.',
      'Numaraları kimin okuduğunu kaydetmek sunucu ayarıdır (ör. pgaudit); uygulama okuma kaydı tutmaz.', '');
    L.push(
      '## Bölge kullanıcıları', '', 'Her bölge kan merkezi kendi kullanıcısıyla bağlanır. Bölge kullanıcısı `dt_bolge` rolündedir ve bölgesi `' + sm + '.yetki_bolge` tablosunda yazılıdır:', '',
      '       CREATE ROLE dt_bolge_oan LOGIN;   -- şifreyi siz verirsiniz: \\password dt_bolge_oan', '       GRANT dt_bolge TO dt_bolge_oan;', '       INSERT INTO ' + sm + '.yetki_bolge VALUES (\'dt_bolge_oan\', \'OAN\');', '',
      '`bolge_kullanicilari.sql` bunu 18 bölge için yapar (şifre yazmaz).', '',
      (M.bolgeTam === false ? 'Bu kaynakta bölge görünümünün dayandığı sütunların bir bölümü yok; bölge kullanıcısı yalın kurallarla (sorumlu olduğu, takip ettiği kayıtlar ve kendi giderleri) görür.' :
        'Bölge kullanıcısı veritabanında, **bölge dosyasında bulunan kayıtların aynısını** görür; kurallar veritabanındadır (satır güvenliği), programa bağlı değildir:'), '');
    if (M.bolgeTam !== false) L.push('- **Eşleşme:** sorumlu olduğu kayıtlar; başka bölgeye devrettiği kayıtlar; bağışçısının güncel bölgesi olduğu kayıtlar; gördüğü bir sürecin eşleşmesi.',
      '- **Ürün taşıma:** takip ettiği, kuryeliğini yaptığı, bağışçısı bölgeden olan, giderini ödediği süreçler; gördüğü bir eşleşmenin süreçleri.', '- **Gider:** kendi giderleri; takip ettiği ya da bağışçısı bölgeden olan sürecin başka bölgece ödenen giderleri.',
      '- **Bağışçı ve hasta kartları:** bölgenin bağışçıları ve yukarıdaki kayıtlarda geçen bağışçılar ve hastalar.', '- **Süreç olayları, veri uyarıları:** bağlı oldukları kayıt görülüyorsa. **Kurye:** bölgenin kuryeleri ve gördüğü süreçlerde görev alanlar. **Bölge özeti:** kendi satırları ve Türkiye toplamı.', '',
      'Bir bölgenin ne göreceği, kuran kullanıcıyla ya da birim rolleriyle sorulabilir:', '', '       SELECT count(*) FROM ' + sm + '.b_eslesme(ARRAY[\'OAN\']);   -- b_surec, b_gider, b_bagisci, b_hasta', '');
    L.push('Bölge kullanıcısı ana tablolara yazamaz. Gelir, bütçe, tıbbi sarf, aylık gösterge ve değişiklik kaydı tablolarını görmez.', '',
      '## Bölge bildirimi', '', 'Bölge, güncel kayıtlarını `' + sm + '.bolge_bildirim` tablosuna bildirim olarak gönderir (bilgisayar programından: Ayarlar › Veritabanı). Bildirim bölgenin kayıtlarının tamamıdır; içeriği kendi bütünlük özetini (SHA-256) taşır, veritabanı da gönderilen özeti (MD5) aldığı içerikten yeniden hesaplar.',
      'Bölge yalnız kendi bölgesi için ekler ve yalnız kendi bildirimlerini görür; gönderilmiş bildirim değiştirilemez ve silinemez. Koordinasyon bildirimi alınca `alindi`, mutabakatta Türkiye tablosuna işleyince `islendi` yazılır (zamanı ve kullanıcıyı veritabanı yazar).',
      'Bölge başına son ' + PG.BILDIRIM_SAKLA + ' bildirimin içeriği saklanır; öncekilerin künyesi (kim, ne zaman, kaç kayıt) kalır.', '',
      '## İz kaydı', '', 'Kurulumdan sonra tablolardaki her ekleme ve değişiklik `' + sm + '.iz` tablosuna yazılır: zaman, kullanıcı, uygulama, tablo, anahtar, eski ve yeni değer (yalnız değişen sütunlar).', '');
    if (M.notlar.length) { L.push('## Bu kaynağa özgü notlar', ''); M.notlar.forEach(function (n) { L.push('- ' + n); }); L.push(''); }
    return L.join('\n');
  };

  /* ---------------- veritabanından okuma: sanal çalışma kitabı ---------------- */
  var COZ = { t: '\t', n: '\n', r: '\r', b: '\b', f: '\f', v: '\u000b' };
  var kacisCoz = function (s) { return s.indexOf('\\') < 0 ? s : s.replace(/\\(.)/g, function (m, c) { return COZ[c] != null ? COZ[c] : c; }); };
  var isoGun = function (s) { return DT.serial(+s.slice(0, 4), +s.slice(5, 7), +s.slice(8, 10)); };
  var OKU = {
    m: function (s) { return s; }, t: isoGun, s: function (s) { return +s; },
    kt: function (s) { return /^\d{4}-\d{2}-\d{2}$/.test(s) ? isoGun(s) : /^-?\d+(\.\d+)?$/.test(s) ? +s : s; },
    ks: function (s) { return /^-?\d+(\.\d+)?$/.test(s) ? +s : s; }
  };
  var yaziyaCevir = function (v) { if (typeof v === 'string') return v; if (typeof TextDecoder !== 'undefined') return new TextDecoder('utf-8').decode(v); return root.Buffer.from(v).toString('utf8'); };
  /** Veritabanındaki kurulumdan sanal çalışma kitabı (XLSXIO.openWorkbook’un verdiğiyle aynı arayüz: sheetNames, eachRow, has): uygulamanın dosya
   *  okuyucusu (VK.oku) bunu dosya gibi okur. bag: { sorgu(sql), kopyaOku(sql) → bayt ya da yazı } */
  PG.kitap = function (bag, sm, o) {
    sm = sm || PG.SEMA;
    // o.ozet: okunan her tablonun içerik özeti (satır sayısı + MD5) gelen ham veriden hesaplanır → kitap.pg.ozet[tablo]; aynı özetin SQL’i kitap.pg.ozetSql(tablo)
    var Tb = {}, adlar = [], sayfalar = [], kontrol = [], kurulum = null, onbellek = { ad: null, R: null }, ozetIste = !!(o && o.ozet), ozetler = {};
    var bkN = function (a) { return bk(a); };
    return bag.sorgu('SELECT tablo, sayfa, tur, satir FROM ' + sm + '.kurulum_tablo ORDER BY sira').then(function (r) {
      nesne(sonSonuc(r)).forEach(function (t) { Tb[bkN(t.sayfa)] = { ad: t.tablo, sayfa: t.sayfa, tip: t.tur, n: +t.satir, C: [] }; adlar.push(t.sayfa); });
      return bag.sorgu('SELECT tablo, sutun, baslik, okuma, tur FROM ' + sm + '.kurulum_sutun ORDER BY tablo, sira');
    }).then(function (r) {
      var ters = {}; Object.keys(Tb).forEach(function (k) { ters[Tb[k].ad] = Tb[k]; });
      nesne(sonSonuc(r)).forEach(function (c) { if (ters[c.tablo]) ters[c.tablo].C.push({ ad: c.sutun, baslik: c.baslik, oku: OKU[c.okuma] || OKU.m, tur: c.tur }); });
      return bag.sorgu('SELECT sayfa, satir FROM ' + sm + '.kaynak_sayfa ORDER BY sira');
    }).then(function (r) {
      sayfalar = nesne(sonSonuc(r)).map(function (z) { return [z.sayfa, +z.satir]; });
      return bag.sorgu('SELECT ad, kaynak FROM ' + sm + '.kaynak_kontrol ORDER BY sira');
    }).then(function (r) {
      kontrol = nesne(sonSonuc(r)).map(function (z) { return [z.ad, +z.kaynak]; });
      return bag.sorgu('SELECT * FROM ' + sm + '.kurulum');
    }).then(function (r) {
      kurulum = nesne(sonSonuc(r))[0] || null;
      var hepsi = adlar.slice(); sayfalar.forEach(function (z) { if (!hepsi.some(function (a) { return bkN(a) === bkN(z[0]); })) hepsi.push(z[0]); });
      ['ANA SAYFA', 'KONTROL'].forEach(function (a) { if (!hepsi.some(function (x) { return bkN(x) === bkN(a); })) hepsi.push(a); });
      var satirlar = function (T) {   // [[satır no, { sütun no: değer }]] (başlık satırı dâhil)
        if (onbellek.ad === T.ad) return Promise.resolve(onbellek.R);
        return Promise.resolve(bag.kopyaOku('COPY (SELECT dt_sira, ' + T.C.map(function (c) { return c.ad; }).join(', ') + ' FROM ' + sm + '.' + T.ad + ' ORDER BY dt_sira) TO STDOUT')).then(function (ham) {
          var t = yaziyaCevir(ham), R = [], bas = {}, p = 0, q, satir, A, h, j, nc = T.C.length;
          var oz = ozetIste ? new Md5() : null, h32 = oz ? new Uint8Array(32) : null, hamS = '', hx, cz, nS = 0;
          T.C.forEach(function (c, n) { bas[n + 1] = c.baslik; }); R.push([1, bas]);
          while (p < t.length) {
            q = t.indexOf('\n', p); if (q < 0) q = t.length;
            satir = t.slice(p, q); p = q + 1; if (!satir) continue;
            A = satir.split('\t'); h = {};
            if (oz) hamS = A[0];
            for (j = 0; j < nc; j++) {
              var f = A[j + 1];
              if (f !== '\\N' && f !== undefined) { cz = kacisCoz(f); h[j + 1] = T.C[j].oku(cz); if (oz) hamS += AYR + cz; } else if (oz) hamS += AYR + BOS;
            }
            if (oz) { hx = PG.md5(hamS); for (j = 0; j < 32; j++) h32[j] = hx.charCodeAt(j); oz.ekle(h32, 32); nS++; }
            R.push([+A[0], h]);
          }
          if (oz) ozetler[T.ad] = { sayfa: T.sayfa, n: nS, md5: oz.bitir() };
          onbellek.ad = T.ad; onbellek.R = R;
          return R;
        });
      };
      var sanal = function (ad) {
        var R = [];
        if (bkN(ad) === bkN('ANA SAYFA')) sayfalar.forEach(function (z, n) { R.push([n + 2, { 1: z[0], 2: z[1] }]); });
        else if (kontrol.length) { R.push([1, { 1: '1. Kaynak dosyalarla mutabakat' }]); kontrol.forEach(function (z, n) { R.push([n + 2, { 1: z[0], 2: z[1], 3: z[1], 4: 'TUTUYOR' }]); }); }
        return R;
      };
      // tablonun veritabanındaki satır sayısı ve içerik özeti (PG.veri’nin hesapladığıyla aynı tanım; satır güvenliği altında yalnız görülen satırlar)
      var ozetSql = function (tabloAd) {
        var T = null; Object.keys(Tb).forEach(function (k) { if (Tb[k].ad === tabloAd) T = Tb[k]; });
        if (!T) throw new Error('Veritabanındaki kurulumda tablo yok: ' + tabloAd);
        return "SELECT count(*), md5(coalesce(string_agg(" + satirOzetSql({ sutunlar: T.C }, 'x') + ", '' ORDER BY x.dt_sira), '')) FROM " + sm + '.' + T.ad + ' x';
      };
      return {
        sheetNames: hepsi, pg: { kurulum: kurulum, sema: sm, ozet: ozetler, ozetSql: ozetSql },
        has: function (ad) { return hepsi.some(function (a) { return a === ad; }); },
        cekirdek: function () { return Promise.resolve(''); },
        eachRow: function (ad, opt, cb) {
          opt = opt || {};
          var T = Tb[bkN(ad)], sanalMi = !T && (bkN(ad) === bkN('ANA SAYFA') || bkN(ad) === bkN('KONTROL'));
          if (!T && !sanalMi) return Promise.resolve(-1);
          return (T ? satirlar(T) : Promise.resolve(sanal(ad))).then(function (R) {
            var minR = opt.minRow || 1, maxR = opt.maxRow || 1048576, maxC = opt.maxCol || 16384, say = 0;
            for (var n = 0; n < R.length; n++) {
              var r = R[n][0], h = R[n][1], k = Object.keys(h); if (r < minR) continue; if (r > maxR) break;
              if (!k.length) continue;
              if (maxC < 16384) { var h2 = {}, dolu = false; for (var j = 0; j < k.length; j++) if (+k[j] <= maxC) { h2[k[j]] = h[k[j]]; dolu = true; } if (!dolu) continue; h = h2; }
              say++;
              if (cb(r, h, null) === false) break;
            }
            return say;
          });
        }
      };
    });
  };

  /* ---------------- veritabanına yazma: uygulamada değişen ve eklenen kayıtlar ----------------
   * Değişen her hücre, uygulamanın gördüğü eski değerle birlikte gider: veritabanındaki değer o değilse (başka bir bilgisayar değiştirmişse)
   * yazımın tamamı geri alınır ve çakışan kayıtlar bildirilir. Yeni kayıt satır sırasını veritabanında alır; numarası kullanılmışsa çakışmadır.
   * Künyedeki kayıt sayıları veritabanındaki kayıtlardan yeniden yazılır; işlem bitmeden dt.denetim() çalışır, tutmayan varsa yazım geri alınır. */
  /** Koordinasyon tablosundaki bekleyen değişiklikler → yazım planı (saf veri).
   *  T: KT tablosu · eksik: VK.kartEksik sonucu ({ bagisci, hasta }: kartı olmayan yeni bağışçılar ve hastalar; yoksa null)
   *  o: { today, degisim, kisi: { bagisci, hasta } (kişi tabloları: bağışçı numarası ve hasta kodu kartındaki yazımla yazılır) }
   *  → { tur, sayfa, degisen: [{ sira, hucre: [{ baslik, eski, yeni }] }], yeni: [{ başlık: değer }], kart: [{ sayfa, yeni: [{ başlık: değer }] }], gun, degisim }
   *  Tabloya ve kişi tablolarına dokunmaz: yazım başarılı olunca uygulama kendi durumunu günceller. */
  PG.yazPlan = function (T, eksik, o) {
    o = o || {};
    var KT = root.KT, VK = root.VK, Yz = KT.yazim(T), P = { tur: T.tur, sayfa: VK.SEMA[T.tur].sayfa, degisen: [], yeni: [], kart: [], gun: DT.iso(o.today || DT.today()), degisim: S(o.degisim) };
    // kişi bağlantısı: kartı varsa kartındaki, kartı bu yazımda eklenecekse eklenecek karttaki yazım
    var kartYazim = function (tur, v) {
      if (typeof v !== 'string' || !v) return v;
      var Kt = o.kisi && o.kisi[tur], an = VK.SEMA[tur].anahtar, L = (eksik && eksik[tur]) || [], a = VK.anahtar(v), r, k, ca, x;
      // yazımı birebir aynı kart varsa (ya da eklenecekse) dokunulmaz
      if (Kt) { ca = VK.C(Kt, an); if (ca >= 0 && Kt.d[ca] && Kt.d[ca].indexOf(v) >= 0) return v; }
      for (k = 0; k < L.length; k++) if ((tur === 'bagisci' ? L[k].no : L[k].kod) === v) return v;
      x = Kt ? VK.bul(Kt, v) : -1;
      if (x >= 0) { r = VK.alan(Kt, x, an); return typeof r === 'string' && r ? r : v; }
      for (k = 0; k < L.length; k++) { r = tur === 'bagisci' ? L[k].no : L[k].kod; if (VK.anahtar(r) === a) return r; }
      return v;
    };
    var bag = function (h, v) { var f = bk(h); return f === bk('BAĞIŞÇI NO') ? kartYazim('bagisci', v) : f === bk('HASTA KODU') ? kartYazim('hasta', v) : v; };
    Object.keys(T.deg).forEach(function (i) {
      i = +i; var y = Yz.deg[T.sat[i]], hucre = []; if (!y) return;
      Object.keys(y).forEach(function (c1) { var c = +c1 - 1, dz = T.deg[i][c]; if (dz && T.H[c]) hucre.push({ baslik: T.H[c], eski: dz[0] == null ? null : dz[0], yeni: y[c1] == null ? null : bag(T.H[c], y[c1]) }); });
      if (hucre.length) P.degisen.push({ sira: T.sat[i], hucre: hucre });
    });
    Yz.yeni.forEach(function (y) { var z = {}; Object.keys(y).forEach(function (c1) { var h = T.H[+c1 - 1]; if (h && y[c1] != null && y[c1] !== '') z[h] = bag(h, y[c1]); }); P.yeni.push(z); });
    ['bagisci', 'hasta'].forEach(function (a) {
      var L = eksik && eksik[a]; if (!L || !L.length) return;
      P.kart.push({ sayfa: VK.SEMA[a].sayfa, yeni: L.map(function (k) { var y = VK.kartSatir(a, k), z = {}; Object.keys(y).forEach(function (h) { if (y[h] != null && y[h] !== '') z[h] = y[h]; }); return z; }) });
    });
    return P;
  };
  PG.planBos = function (P) { return !P || (!P.degisen.length && !P.yeni.length && !P.kart.length); };
  // sütunun türüne göre SQL değişmezi; değer türe uymuyorsa hata
  var sqlDeger = function (c, v) {
    if (v == null || v === '') return 'NULL';
    if (c.tur === 'text') return d(Y.m(v));
    if (typeof v !== 'number' || !isFinite(v)) throw new Error(c.baslik + ': veritabanındaki sütun ' + (c.tur === 'date' ? 'tarih' : 'sayı') + '; yazılan değer (“' + S(v).slice(0, 30) + '”) değil');
    if (c.tur === 'date') { if (!gunMu(Math.floor(v))) throw new Error(c.baslik + ': geçerli bir tarih değil'); return "DATE '" + DT.iso(Math.floor(v)) + "'"; }
    if ((c.tur === 'integer' || c.tur === 'bigint') && Math.floor(v) !== v) throw new Error(c.baslik + ': veritabanındaki sütun tam sayı; yazılan değer kesirli (' + sayiYaz(v) + ')');
    return sayiYaz(v);
  };
  var gosterim = function (c, v) { return v == null || v === '' ? '(boş)' : c && c.tur === 'date' && typeof v === 'number' ? DT.fmt(Math.floor(v)) : typeof v === 'number' ? sayiYaz(v) : S(v); };
  /** Planı veritabanına yazar (tek işlem). bag: { sorgu } · o: { sema }
   *  → Promise<{ degisen, hucre, eklenen, kart, siralar: [yeni kayıtların dt_sira değerleri], denetim: { tamam, bilgi } }>
   *  Çakışma: hata.kod = 'CAKISMA', hata.cakisma = [{ sayfa, sira, anahtar, baslik, sizdeki, veritabaninda, yazilacak, neden }] · hiçbir şey yazılmaz */
  PG.yaz = function (P, bag, o) {
    o = o || {};
    var sm = o.sema || PG.SEMA, VK = root.VK, meta = {}, basladi = false, R = { degisen: 0, hucre: 0, eklenen: 0, kart: 0, siralar: [], denetim: null }, cakisma = [];
    var q = function (sql) { return bag.sorgu(sql).then(function (r) { return r && r.sonuclar ? r.sonuclar : [r]; }); };
    var tabloBul = function (sayfa) { var t = meta[bk(sayfa)]; if (!t) throw new Error(sayfa + ' tablosu veritabanında yok'); return t; };
    var sutunBul = function (t, baslik) { var c = t.C[bk(baslik)]; if (!c) throw new Error(t.sayfa + ' › ' + baslik + ' sütunu veritabanında yok (kaynağın yapısı kurulumdakinden farklı)'); return c; };
    var dur = function (e) { var geri = basladi ? Promise.resolve(bag.sorgu('ROLLBACK')).catch(function () { }) : Promise.resolve(); return geri.then(function () { throw e; }); };
    var cakismaHatasi = function () { var e = new Error('Veritabanındaki kayıtlar siz aldıktan sonra değişmiş: ' + cakisma.length + ' çakışma. Hiçbir şey yazılmadı.'); e.kod = 'CAKISMA'; e.cakisma = cakisma; return e; };
    if (PG.planBos(P)) return Promise.resolve(R);
    return q('SELECT t.tablo, t.sayfa, t.anahtar, c.sutun, c.baslik, c.tur FROM ' + sm + '.kurulum_tablo t JOIN ' + sm + '.kurulum_sutun c ON c.tablo = t.tablo ORDER BY t.sira, c.sira').then(function (r) {
      nesne(r[r.length - 1]).forEach(function (z) { var t = meta[bk(z.sayfa)] || (meta[bk(z.sayfa)] = { ad: z.tablo, sayfa: z.sayfa, pk: z.anahtar ? z.anahtar.split(', ') : null, C: {}, sutunAd: {} }); t.C[bk(z.baslik)] = { ad: z.sutun, tur: z.tur, baslik: z.baslik }; t.sutunAd[z.sutun] = t.C[bk(z.baslik)]; });
      var Tb = tabloBul(P.sayfa), kilit = [Tb.ad], guncelle = [], G = [];
      // değişen hücreler: satır başına bir UPDATE; eski değer tutmuyorsa (ve yeni değer zaten yazılı değilse) satır güncellenmez
      P.degisen.forEach(function (z) {
        var set = [], kosul = []; z.hucre.forEach(function (h) { var c = sutunBul(Tb, h.baslik), yv = sqlDeger(c, h.yeni); set.push(c.ad + ' = ' + yv); kosul.push('(' + c.ad + ' IS NOT DISTINCT FROM ' + sqlDeger(c, h.eski) + ' OR ' + c.ad + ' IS NOT DISTINCT FROM ' + yv + ')'); });
        guncelle.push('UPDATE ' + sm + '.' + Tb.ad + ' SET ' + set.join(', ') + ' WHERE dt_sira = ' + Math.round(z.sira) + ' AND ' + kosul.join(' AND '));
      });
      var ekleSql = function (t, z) { var ad = [], dg = []; Object.keys(z).forEach(function (h) { var c = sutunBul(t, h); ad.push(c.ad); dg.push(sqlDeger(c, z[h])); }); return { ad: ad, dg: dg }; };
      var kartSql = [], kartT = [];
      P.kart.forEach(function (kz) {
        var t = tabloBul(kz.sayfa); if (!t.pk || t.pk.length !== 1) throw new Error(kz.sayfa + ': birincil anahtarı olmayan tabloya kart eklenemez'); kilit.push(t.ad);
        kz.yeni.forEach(function (z) { var e = ekleSql(t, z), pc = t.sutunAd[t.pk[0]], n = e.ad.indexOf(pc.ad); if (n < 0) throw new Error(kz.sayfa + ': eklenecek kartın anahtarı (' + pc.baslik + ') boş');
          kartSql.push('INSERT INTO ' + sm + '.' + t.ad + ' (dt_sira, ' + e.ad.join(', ') + ') SELECT (SELECT coalesce(max(dt_sira), 1) + 1 FROM ' + sm + '.' + t.ad + '), ' + e.dg.join(', ') + ' WHERE NOT EXISTS (SELECT 1 FROM ' + sm + '.' + t.ad + ' WHERE ' + pc.ad + ' = ' + e.dg[n] + ')'); kartT.push(t); });
      });
      var yeniSql = [], yeniAnh = [], pkC = Tb.pk && Tb.pk.length === 1 ? Tb.sutunAd[Tb.pk[0]] : null;
      P.yeni.forEach(function (z) {
        var e = ekleSql(Tb, z), n = pkC ? e.ad.indexOf(pkC.ad) : -1;
        if (pkC && n < 0) throw new Error(P.sayfa + ': yeni kaydın numarası (' + pkC.baslik + ') boş');
        yeniAnh.push(pkC ? { sql: e.dg[n], v: z[pkC.baslik] } : null);
        yeniSql.push('INSERT INTO ' + sm + '.' + Tb.ad + ' (dt_sira, ' + e.ad.join(', ') + ') VALUES ((SELECT coalesce(max(dt_sira), 1) + 1 FROM ' + sm + '.' + Tb.ad + '), ' + e.dg.join(', ') + ') RETURNING dt_sira');
      });
      // künye: sayılar veritabanındaki kayıtlardan
      var Ds = meta[bk('DOSYA BİLGİSİ')], dA = Ds && Ds.C[bk('ANAHTAR')], dD = Ds && Ds.C[bk('DEĞER')], dC = Ds && Ds.C[bk('AÇIKLAMA')];
      if (Ds && dA && dD) {
        kilit.push(Ds.ad);
        var koy = function (a, deger) { G.push('UPDATE ' + sm + '.' + Ds.ad + ' SET ' + dD.ad + ' = ' + deger + ' WHERE ' + dA.ad + ' = ' + d(a)); };
        var sayimK = function (t) { var c = t.C[bk('SAYIMA GİRER')]; return c ? " WHERE upper(btrim(" + c.ad + ")) = 'EVET'" : ''; };
        [['BAĞIŞÇI', 'BAĞIŞÇI SATIRI'], ['HASTA', 'HASTA SATIRI'], ['EŞLEŞME', 'EŞLEŞME SATIRI', 'EŞLEŞME: SAYIMA GİREN'], ['ÜRÜN TAŞIMA', 'ÜRÜN TAŞIMA SATIRI', 'ÜRÜN TAŞIMA: SAYIMA GİREN'], ['GİDER', 'GİDER SATIRI', 'GİDER: SAYIMA GİREN']].forEach(function (z) {
          var t = meta[bk(z[0])]; if (!t) return;
          koy(z[1], '(SELECT count(*)::text FROM ' + sm + '.' + t.ad + ')'); if (z[2]) koy(z[2], '(SELECT count(*)::text FROM ' + sm + '.' + t.ad + sayimK(t) + ')');
          var tu = t.C[bk('TUTAR (TL)')]; if (z[0] === 'GİDER' && tu && tu.tur !== 'text') koy('GİDER: SAYIMA GİREN TUTAR (TL)', "(SELECT to_char(coalesce(round(sum(" + tu.ad + "), 2), 0), 'FM9999999999999990.00') FROM " + sm + '.' + t.ad + sayimK(t) + ')');
        });
        // künyede varsa güncellenir, yoksa eklenir · deger(eski): eski değerin SQL ifadesinden yeni değerin SQL ifadesi
        var ust = function (a, deger, aciklama) {
          G.push('UPDATE ' + sm + '.' + Ds.ad + ' SET ' + dD.ad + ' = ' + deger(dD.ad) + ' WHERE ' + dA.ad + ' = ' + d(a));
          G.push('INSERT INTO ' + sm + '.' + Ds.ad + ' (dt_sira, ' + dA.ad + ', ' + dD.ad + (dC ? ', ' + dC.ad : '') + ') SELECT (SELECT coalesce(max(dt_sira), 1) + 1 FROM ' + sm + '.' + Ds.ad + '), ' + d(a) + ', ' + deger('NULL::text') + (dC ? ', ' + d(aciklama) : '') +
            ' WHERE NOT EXISTS (SELECT 1 FROM ' + sm + '.' + Ds.ad + ' WHERE ' + dA.ad + ' = ' + d(a) + ')');
        };
        var notSql = function (eski) { return "(SELECT CASE WHEN length(x.n) > 900 THEN '… ' || right(x.n, 880) ELSE x.n END FROM (SELECT coalesce(nullif(btrim(" + eski + "), '') || ' | ', '') || " + d(P.gun + ': ' + (P.degisim || P.sayfa)) + ' AS n) x)'; };
        ust(VK.KUNYE_UYG[0], function () { return d(P.gun); }, 'Donör Takip’te kayıt değiştirilip veritabanına yazıldığı son gün. Özet tabloları (BAĞIŞÇI ve HASTA özet sütunları, SÜREÇ OLAYLARI, BÖLGE ÖZET, AYLIK GÖSTERGE) üretim günündeki hâliyle kalır.');
        ust(VK.KUNYE_UYG[1], notSql, 'Uygulamadan yazılan değişikliklerin özeti (gün: tablo, değişen ve eklenen kayıt sayısı).');
      }
      return q('BEGIN').then(function () {
        basladi = true;
        return q('SET LOCAL standard_conforming_strings = on; SET LOCAL search_path = pg_catalog; LOCK TABLE ' + kilit.filter(function (a, n) { return kilit.indexOf(a) === n; }).map(function (a) { return sm + '.' + a; }).join(', ') + ' IN SHARE ROW EXCLUSIVE MODE');
      }).then(function () {
        if (!guncelle.length) return null;
        return q(guncelle.join(';\n')).then(function (rs) {
          var kotu = []; rs.forEach(function (x, n) { if (x.n === 1) { R.degisen++; R.hucre += P.degisen[n].hucre.length; } else kotu.push(n); });
          if (!kotu.length) return null;
          // çakışan satırların veritabanındaki değerleri
          var zincir = Promise.resolve();
          kotu.forEach(function (n) {
            var z = P.degisen[n], C = z.hucre.map(function (h) { return sutunBul(Tb, h.baslik); });
            zincir = zincir.then(function () { return q('SELECT ' + (pkC ? pkC.ad + '::text' : 'NULL::text') + ', ' + C.map(function (c) { return c.tur === 'date' ? "to_char(" + c.ad + ", 'DD.MM.YYYY')" : c.ad + '::text'; }).join(', ') + ' FROM ' + sm + '.' + Tb.ad + ' WHERE dt_sira = ' + Math.round(z.sira)); }).then(function (rr) {
              var st = rr[rr.length - 1].satirlar[0];
              if (!st) { cakisma.push({ sayfa: P.sayfa, sira: z.sira, anahtar: null, baslik: null, neden: 'kayıt veritabanında yok' }); return; }
              z.hucre.forEach(function (h, k) {
                var vt = st[k + 1], es = gosterim(C[k], h.eski), yn = gosterim(C[k], h.yeni), vtG = vt == null ? '(boş)' : vt;
                var ayni = function (a) { return a == null || a === '' ? vt == null : C[k].tur === 'date' ? vt === DT.fmt(Math.floor(a)) : typeof a === 'number' ? vt != null && +vt === a : vt === S(a); };
                if (!ayni(h.eski) && !ayni(h.yeni)) cakisma.push({ sayfa: P.sayfa, sira: z.sira, anahtar: st[0], baslik: h.baslik, sizdeki: es, veritabaninda: vtG, yazilacak: yn, neden: 'değer değişmiş' });
              });
              if (!cakisma.length || cakisma[cakisma.length - 1].sira !== z.sira) cakisma.push({ sayfa: P.sayfa, sira: z.sira, anahtar: st[0], baslik: null, neden: 'kayıt güncellenemedi' });
            });
          });
          return zincir;
        });
      }).then(function () {
        if (!pkC || !yeniAnh.length) return null;
        return q('SELECT ' + pkC.ad + '::text FROM ' + sm + '.' + Tb.ad + ' WHERE ' + pkC.ad + ' IN (' + yeniAnh.map(function (a) { return a.sql; }).join(', ') + ')').then(function (rs) {
          rs[rs.length - 1].satirlar.forEach(function (st) { cakisma.push({ sayfa: P.sayfa, sira: null, anahtar: st[0], baslik: pkC.baslik, neden: 'bu numarayla veritabanında kayıt var (başka bir bilgisayardan eklenmiş olabilir)' }); });
        });
      }).then(function () {
        if (cakisma.length) throw cakismaHatasi();
        if (!kartSql.length) return null;
        return q(kartSql.join(';\n')).then(function (rs) { rs.forEach(function (x) { R.kart += x.n || 0; }); });
      }).then(function () {
        if (!yeniSql.length) return null;
        return q(yeniSql.join(';\n')).then(function (rs) { rs.forEach(function (x) { R.eklenen++; R.siralar.push(+x.satirlar[0][0]); }); });
      }).then(function () { return G.length ? q(G.join(';\n')) : null; })
        .then(function () { return q("SELECT count(*) FILTER (WHERE sonuc = 'TAMAM'), count(*) FILTER (WHERE sonuc = 'BİLGİ'), count(*) FILTER (WHERE sonuc = 'FARK'), min(grup || ' › ' || ad || ' (beklenen ' || coalesce(beklenen, '–') || ', bulunan ' || coalesce(bulunan, '–') || ')') FILTER (WHERE sonuc = 'FARK') FROM " + sm + '.denetim()'); })
        .then(function (rs) {
          var st = rs[rs.length - 1].satirlar[0]; R.denetim = { tamam: +st[0], bilgi: +st[1] };
          if (+st[2] > 0) { var e = new Error('Yazım veritabanındaki denetimden geçmedi (' + st[2] + ' kontrol): ' + st[3] + '. Hiçbir şey yazılmadı.'); e.kod = 'DENETIM'; throw e; }
          return q('COMMIT');
        }).then(function () { basladi = false; return R; });
    }).catch(dur);
  };

  /* ---------------- oturum, model sürümü ve yükseltme ---------------- */
  var TAM_ROL = ['dt_okur', 'dt_koordinasyon', 'dt_eslesme', 'dt_mihmandarlik', 'dt_mali'];
  /** oturumdaki kullanıcının veritabanındaki yeri → { kullanici, ustun, sahip, roller: [dt_…], tam, bolge, bolgeler: [kod], kurulu, model }
   *  tam: bütün kayıtları görür (kuran kullanıcı, üstün kullanıcı ya da birim rollerinden biri) · bolge: yalnız bölge kullanıcısı */
  PG.oturum = function (bag, sm) {
    sm = sm || PG.SEMA;
    var O = { kullanici: '', ustun: false, sahip: false, roller: [], tam: false, bolge: false, bolgeler: [], kurulu: false, model: null };
    return bag.sorgu("SELECT session_user AS kullanici, coalesce((SELECT rolsuper FROM pg_roles WHERE rolname = session_user), false) AS ustun, " +
      "coalesce((SELECT pg_has_role(session_user, c.relowner, 'USAGE') FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = " + d(sm) + " AND c.relname = 'kurulum'), false) AS sahip, " +
      "coalesce((SELECT string_agg(r.rolname, ',' ORDER BY r.rolname) FROM pg_roles r WHERE r.rolname = ANY (ARRAY[" + PG.ROLLER.map(d).join(', ') + "]::name[]) AND pg_has_role(session_user, r.oid, 'MEMBER')), '') AS roller, " +
      'EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = ' + d(sm) + " AND p.proname = 'bolgelerim' AND p.pronargs = 0) AS bolgeli, " +
      'EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = ' + d(sm) + " AND c.relname = 'kurulum' AND c.relkind = 'r') AS kurulu").then(function (r) {
      var z = nesne(sonSonuc(r))[0];
      O.kullanici = z.kullanici; O.ustun = z.ustun === 't'; O.sahip = z.sahip === 't'; O.roller = z.roller ? z.roller.split(',') : []; O.kurulu = z.kurulu === 't';
      O.tam = O.ustun || O.sahip || O.roller.some(function (x) { return TAM_ROL.indexOf(x) >= 0; });
      O.bolge = !O.tam && O.roller.indexOf('dt_bolge') >= 0;
      if (!O.kurulu) return O;
      return bag.sorgu('SELECT model_surumu FROM ' + sm + '.kurulum').then(function (k) { var x = nesne(sonSonuc(k))[0]; O.model = x ? +x.model_surumu : null; }, function () { O.model = null; })
        .then(function () { return z.bolgeli === 't' ? bag.sorgu("SELECT array_to_string(" + sm + ".bolgelerim(), ',') AS b").then(function (b) { var t = nesne(sonSonuc(b))[0].b; O.bolgeler = t ? t.split(',') : []; }, function () { O.bolgeler = []; }) : null; })
        .then(function () { return O; });
    });
  };
  /** veritabanındaki kurulumun kendi yapısından model (sayfa → tablo, başlık → sütun): yetkiler ve bölge görünümü kaynağa gerek kalmadan yeniden yazılabilsin */
  PG.modelVt = function (bag, sm) {
    sm = sm || PG.SEMA;
    var M = { sema: sm, tablolar: [], tablo: {}, notlar: [], hatalar: [], vt: true };
    return bag.sorgu('SELECT tablo, sayfa, tur, satir, anahtar FROM ' + sm + '.kurulum_tablo ORDER BY sira').then(function (r) {
      nesne(sonSonuc(r)).forEach(function (t) { var T = { ad: t.tablo, sayfa: t.sayfa, tip: t.tur, n: +t.satir, pk: t.anahtar ? t.anahtar.split(/\s*,\s*/) : null, sutunlar: [], sutun: {} }; M.tablolar.push(T); M.tablo[bk(t.sayfa)] = T; });
      return bag.sorgu('SELECT tablo, sutun, baslik, tur, okuma FROM ' + sm + '.kurulum_sutun ORDER BY tablo, sira');
    }).then(function (r) {
      var ters = {}; M.tablolar.forEach(function (T) { ters[T.ad] = T; });
      nesne(sonSonuc(r)).forEach(function (c) { var T = ters[c.tablo]; if (!T) return; var C = { ad: c.sutun, baslik: c.baslik, tur: c.tur, oku: c.okuma }; T.sutunlar.push(C); T.sutun[bk(c.baslik)] = C; });
      if (!M.tablolar.length) throw new Error('Veritabanındaki kurulumun tablo listesi boş');
      return M;
    });
  };
  PG.gecmisSql = function (sm) {
    return 'CREATE TABLE IF NOT EXISTS ' + sm + ".kurulum_gecmis (\n  gecmis_no bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n  zaman timestamptz NOT NULL DEFAULT clock_timestamp(),\n  kullanici text NOT NULL DEFAULT session_user,\n" +
      "  uygulama text DEFAULT current_setting('application_name', true),\n  olay text NOT NULL,\n  model_surumu integer NOT NULL,\n  aciklama text\n);\n" +
      'COMMENT ON TABLE ' + sm + '.kurulum_gecmis IS ' + d('Kurulum geçmişi: kurulum, yeniden kurulum ve model yükseltmeleri.') + ';';
  };
  /** eski modeldeki kurulumu veriye dokunmadan bu sürümün modeline getiren SQL (tek işlem; işlemi çağıran açar). Mx: PG.model ya da PG.modelVt çıktısı
   *  1 → 2: bölge görünümü bölge dosyasıyla aynı kurallara geçer, bölge bildirimi tablosu ve kurulum geçmişi eklenir. Tablolar ve veri değişmez.
   *  2 → 3: T.C. Kimlik No tablosu (dt.bagisci_kimlik) boş olarak eklenir; numaralar ayrıca yüklenir (PG.kimlikYukle). */
  PG.yukseltSql = function (Mx) {
    var sm = Mx.sema;
    return "DO $f$\nDECLARE v integer;\nBEGIN\n  SELECT model_surumu INTO v FROM " + sm + ".kurulum;\n  IF v IS NULL THEN\n    RAISE EXCEPTION 'Bu veritabanında Donör Takip kurulumu yok' USING ERRCODE = 'DT006';\n  END IF;\n" +
      '  IF v > ' + PG.SURUM + " THEN\n    RAISE EXCEPTION 'Veritabanı daha yeni bir modelde (%): programı güncelleyin', v USING ERRCODE = 'DT006';\n  END IF;\n" +
      '  IF v = ' + PG.SURUM + " THEN\n    RAISE EXCEPTION 'Veritabanı zaten güncel (model %)', v USING ERRCODE = 'DT006';\n  END IF;\n  PERFORM set_config('dt.eski_model', v::text, true);\nEND\n$f$;\n" +
      PG.gecmisSql(sm) + '\nINSERT INTO ' + sm + ".kurulum_gecmis (zaman, kullanici, uygulama, olay, model_surumu, aciklama) SELECT k.zaman, k.kuran, k.uygulama, 'KURULUM', k.model_surumu, k.kaynak_dosya FROM " + sm + '.kurulum k WHERE NOT EXISTS (SELECT 1 FROM ' + sm + '.kurulum_gecmis);\n' +
      PG.yetki(Mx) +
      'UPDATE ' + sm + '.kurulum SET model_surumu = ' + PG.SURUM + ', yetki = ' + sm + '.yetki_kur();\n' +
      'INSERT INTO ' + sm + ".kurulum_gecmis (olay, model_surumu, aciklama) VALUES ('YÜKSELTME', " + PG.SURUM + ", 'model ' || current_setting('dt.eski_model') || ' → " + PG.SURUM + ": ' || CASE WHEN current_setting('dt.eski_model')::integer < 2 THEN 'bölge görünümü, bölge bildirimi, ' ELSE '' END || 'T.C. Kimlik No tablosu');\n";
  };
  /** yerinde yükseltme: bağlantı üzerinden tek işlemde. Veritabanının kendi denetimi yükseltmeden önce ve sonra çalışır: yükseltme veriye dokunmaz,
   *  tutmayan kontrol sayısı artarsa işlem geri alınır. Yükseltme tabloları kilitler; o anda veri okuyan bir bağlantıyla (bölge, başka bilgisayar) kilitlenirse
   *  sunucu yükseltmeyi durdurur (40P01) ve işlem bütünüyle geri alınır: kısa aralarla en çok üç kez denenir.
   *  → PG.durum + { yukseltme: { eski, yeni, fark: yükseltmeden önce de tutmayan kontrol sayısı, ilk, deneme: kaçıncı denemede oldu } } */
  PG.yukselt = function (bag, o) {
    o = o || {};
    var deneme = 0, bekle = o.bekle == null ? 500 : o.bekle;
    var dene = function () {
      deneme++;
      return yukseltBir(bag, o).then(function (D) { D.yukseltme.deneme = deneme; return D; }, function (e) {
        if (!(e && e.kod === '40P01' && deneme < 3)) throw e;
        return new Promise(function (r) { setTimeout(r, bekle * deneme); }).then(dene);
      });
    };
    return dene();
  };
  function yukseltBir(bag, o) {
    var sm = o.sema || PG.SEMA, basladi = false, once = 0, ilk = '', eski = null;
    var farkSql = "SELECT count(*) FILTER (WHERE sonuc = 'FARK'), min(grup || ' › ' || ad) FILTER (WHERE sonuc = 'FARK') FROM " + sm + '.denetim()';
    return PG.modelVt(bag, sm).then(function (Mx) {
      return bag.sorgu('BEGIN').then(function () {
        basladi = true;
        return bag.sorgu('SET LOCAL standard_conforming_strings = on; SET LOCAL client_min_messages = warning; SET LOCAL search_path = pg_catalog; LOCK TABLE ' + sm + '.kurulum IN EXCLUSIVE MODE; SELECT model_surumu FROM ' + sm + '.kurulum;');
      }).then(function (r) { eski = +sonSonuc(r).satirlar[0][0]; return bag.sorgu(farkSql); })
        .then(function (r) { var st = sonSonuc(r).satirlar[0]; once = +st[0]; ilk = st[1] || ''; return bag.sorgu(PG.yukseltSql(Mx)); });
    }).then(function () { return bag.sorgu(farkSql); })
      .then(function (r) {
        var st = sonSonuc(r).satirlar[0];
        if (+st[0] > once) { var e = new Error('Yükseltmeden sonra veritabanının denetimi tutmadı (' + st[0] + ' kontrol; önce ' + once + '): ' + st[1] + '. Hiçbir şey değişmedi.'); e.kod = 'DENETIM'; throw e; }
        return bag.sorgu('COMMIT');
      }).then(function () { basladi = false; return PG.durum(bag, sm); })
      .then(function (D) { D.yukseltme = { eski: eski, yeni: PG.SURUM, fark: once, ilk: ilk }; return D; })
      .catch(function (e) { var geri = basladi ? Promise.resolve(bag.sorgu('ROLLBACK')).catch(function () { }) : Promise.resolve(); return geri.then(function () { throw e; }); });
  }

  /* ---------------- bölge: veritabanındaki dilim, bildirim, bölge kullanıcıları ---------------- */
  /** Bölge kullanıcısının veritabanında gördüğü dilim (bölge dosyasındaki kayıtların aynısı): bölge paketinin girdisi.
   *  Okuma tek anlık görüntüde (REPEATABLE READ, salt okunur) yapılır. Okunan her tablonun içerik özeti (her satır, her hücre) cihazda gelen
   *  veriden, veritabanında aynı anlık görüntüden hesaplanır ve karşılaştırılır: yolda değişen ya da eksik gelen satır fark olarak çıkar.
   *  bag: { sorgu, kopyaOku } · o: { ilerleme: fn(yazı), dosya, zaman }
   *  → { kunye, es, mih, mali (KT tabloları), bagisci (kişi tablosu; T.C. Kimlik No’lar tc dizisinde), denetim: [{ ad, tablo, n, md5, ok }], tamam, damga, damgaTablolar, kurulum,
   *      kimlik: { var: tablo var mı, okur, n: görülen numara, dolan: karta yazılan } } */
  PG.bolgeDilim = function (bag, o) {
    o = o || {};
    var sm = o.sema || PG.SEMA, K = root.KT, VK = root.VK, ilerle = o.ilerleme || function () { }, acik = false, D = { denetim: [], tamam: 0 }, wb, dosya = S(o.dosya || 'PostgreSQL'), zaman = o.zaman || Date.now();
    var kapat = function (sql) { if (!acik) return Promise.resolve(); acik = false; return Promise.resolve(bag.sorgu(sql)).catch(function () { }); };
    return bag.sorgu('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY').then(function () { acik = true; return PG.kitap(bag, sm, { ozet: true }); }).then(function (w) {
      wb = w; D.kurulum = wb.pg.kurulum;
      return VK.ekOku(wb, 'DOSYA BİLGİSİ');
    }).then(function (Bz) {
      D.kunye = Bz ? VK.kunye(Bz.R) : null;
      if (!D.kunye) throw new Error('Veritabanındaki künye okunamadı (DOSYA BİLGİSİ)');
      if (VK.YAPI.indexOf(D.kunye.yapi) < 0) throw new Error('Veritabanındaki kaynağın yapı sürümü ' + D.kunye.yapi + '; bu sürüm ' + VK.YAPI.join(', ') + ' yapısını tanır. Programı güncelleyin');
      ilerle('Bağışçı kartları okunuyor…');
      return VK.kisiOku(wb, 'bagisci');
    }).then(function (T) {
      D.bagisci = T && T.n ? T : null;
      var sira = Promise.resolve();
      VK.KT_TUR.forEach(function (tur) {
        sira = sira.then(function () { ilerle(VK.SEMA[tur].sayfa + ' okunuyor…'); return K.oku(wb, tur, { dosya: dosya, zaman: zaman, vk: VK.ktSecenek(tur, D.kunye.yapi) }); }).then(function (Tk) {
          var yf = VK.yapiFarki(tur, Tk.H);
          if (yf.eksik.length) throw new Error(VK.SEMA[tur].sayfa + ' tablosunda sütun eksik: ' + yf.eksik.slice(0, 6).join(', '));
          D[tur] = Tk;
        });
      });
      return sira;
    }).then(function () { return VK.ekOku(wb, 'KURYE'); }).then(function (Ek) {
      if (D.mih) D.mih.per = VK.personel(Ek ? { KURYE: Ek } : {});
      ilerle('Veritabanıyla karşılaştırılıyor…');
      // okunan her tablo: satır sayısı ve içerik özeti veritabanında aynı anlık görüntüden yeniden hesaplanır
      var adlar = Object.keys(wb.pg.ozet), sira = Promise.resolve();
      adlar.forEach(function (ad) {
        sira = sira.then(function () { return bag.sorgu(wb.pg.ozetSql(ad)); }).then(function (r) {
          var st = sonSonuc(r).satirlar[0], c = wb.pg.ozet[ad], ok = +st[0] === c.n && st[1] === c.md5;
          D.denetim.push({ ad: c.sayfa, tablo: ad, n: c.n, vtN: +st[0], md5: c.md5, vtMd5: st[1], ok: ok });
          if (ok) D.tamam++;
        });
      });
      return sira;
    }).then(function () {
      // T.C. Kimlik No (model 3): bölgenin kartını gördüğü bağışçıların numaraları. Aynı anlık görüntüde okunur ve veritabanındaki özetle karşılaştırılır
      return PG.kimlikOku(bag, { sema: sm, islemde: true });
    }).then(function (Z) {
      D.kimlik = { var: Z.var, okur: Z.okur, n: Z.n, dolan: 0 };
      if (Z.var && Z.okur) {
        D.denetim.push({ ad: 'T.C. KİMLİK NO', tablo: PG.KIMLIK, n: Z.n, vtN: Z.vtN, md5: Z.md5, vtMd5: Z.vtMd5, ok: Z.ok, kimlik: true });
        if (Z.ok) { D.tamam++; if (D.bagisci) D.kimlik.dolan = PG.kimlikDoldur(D.bagisci, Z.harita); }
      }
      return kapat('COMMIT');
    }).then(function () {
      var kotu = D.denetim.filter(function (z) { return !z.ok; });
      if (kotu.length) { var e = new Error('Veritabanından gelen veri veritabanındakiyle tutmuyor: ' + kotu.map(function (z) { return z.ad + (z.n === z.vtN ? ' (' + z.n + ' satırın içeriği farklı)' : ' (gelen ' + z.n + ' satır, veritabanında ' + z.vtN + ')'); }).join('; ') + '. Hiçbir şey alınmadı; yeniden deneyin.'); e.kod = 'ICERIK'; throw e; }
      // damga: bölgenin kayıt tabloları (künye dışında): merkezde her yazımda değişen künye, bölgenin kayıtları değişmedikçe “yeni veri var” dedirtmez
      // T.C. Kimlik No damgaya yalnız numara varken girer: tablo boşken (ya da yokken) damga öncekiyle aynı kalır, numaralar yüklenince değişir
      var damgali = D.denetim.filter(function (z) { return bk(z.ad) !== bk('DOSYA BİLGİSİ') && !(z.kimlik && !z.n); });
      D.damgaTablolar = damgali.filter(function (z) { return !z.kimlik; }).map(function (z) { return z.tablo; });
      D.damga = PG.md5(damgali.map(function (z) { return z.tablo + ':' + z.n + ':' + z.md5; }).join('|'));
      return D;
    }).catch(function (e) { return kapat('ROLLBACK').then(function () { throw e; }); });
  };
  /** bölgenin veritabanındaki diliminin damgası (okumadan): okunan tabloların satır sayısı ve içerik özeti; numara varsa T.C. Kimlik No da (PG.bolgeDilim’deki kuralla)
   *  → { damga, tablolar: [{ tablo, n }], kimlik: { var, okur, n } }
   *  Cihazın son aldığı damgayla aynıysa merkezde bölge için yeni bir şey yoktur. tablolar: PG.bolgeDilim’in damgaTablolar listesi (ad ve sıra oradan) */
  PG.bolgeDamga = function (bag, tablolar, o) {
    var sm = (o && o.sema) || PG.SEMA, acik = false, L = [], Kim = { var: false, okur: false, n: 0 };
    var kapat = function (sql) { if (!acik) return Promise.resolve(); acik = false; return Promise.resolve(bag.sorgu(sql)).catch(function () { }); };
    return bag.sorgu('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY').then(function () { acik = true; return PG.kitap(bag, sm, { ozet: true }); }).then(function (wb) {
      var sira = Promise.resolve();
      tablolar.filter(function (ad) { return ad !== PG.KIMLIK; }).forEach(function (ad) {
        sira = sira.then(function () { return bag.sorgu(wb.pg.ozetSql(ad)); }).then(function (r) { var st = sonSonuc(r).satirlar[0]; L.push({ tablo: ad, n: +st[0], md5: st[1] }); });
      });
      return sira;
    }).then(function () { return PG.kimlikKaynak(bag, sm); }).then(function (Kk) {
      Kim.var = Kk.var; Kim.okur = Kk.okur;
      if (!Kk.var || !Kk.okur) return null;
      return bag.sorgu(kimlikOzetSql(sm, Kk)).then(function (r) { var st = sonSonuc(r).satirlar[0]; Kim.n = +st[0]; if (Kim.n) L.push({ tablo: PG.KIMLIK, n: Kim.n, md5: st[1] }); });
    }).then(function () { return kapat('COMMIT'); }).then(function () {
      return { damga: PG.md5(L.map(function (z) { return z.tablo + ':' + z.n + ':' + z.md5; }).join('|')), tablolar: L.map(function (z) { return { tablo: z.tablo, n: z.n }; }), kimlik: Kim };
    }).catch(function (e) { return kapat('ROLLBACK').then(function () { throw e; }); });
  };

  var bildirimSutun = 'bildirim_no, bolge_kodu, zaman, gonderen, uygulama, olusturma, eslesme, donor, harcama, personel, boyut, icerik_md5, icerik IS NOT NULL AS icerik_var, alindi, alan, islendi, isleyen, islenen';
  var bildirimNesne = function (z) {
    var n = function (v) { return v == null || v === '' ? null : +v; };
    return { no: +z.bildirim_no, bolge: z.bolge_kodu, zaman: z.zaman, gonderen: z.gonderen, uygulama: z.uygulama, olusturma: z.olusturma, ozet: { eslesme: n(z.eslesme) || 0, donor: n(z.donor) || 0, harcama: n(z.harcama) || 0, personel: n(z.personel) || 0 },
      boyut: n(z.boyut) || 0, md5: z.icerik_md5, icerikVar: z.icerik_var === 't', alindi: z.alindi || null, alan: z.alan || null, islendi: z.islendi || null, isleyen: z.isleyen || null, islenen: n(z.islenen) };
  };
  /** bildirimi veritabanına gönderir. z: { bolge: veritabanındaki bölge kodu, metin: BK.metin çıktısı, olusturma, ozet: { eslesme, donor, harcama, personel } }
   *  İçeriğin özeti (MD5) burada hesaplanır; veritabanı aldığı içerikten yeniden hesaplar, tutmazsa bildirimi kabul etmez. → bildirim künyesi */
  PG.bildirimGonder = function (bag, z, o) {
    var sm = (o && o.sema) || PG.SEMA, oz = z.ozet || {}, tam = function (v) { return isNum(v) ? String(Math.round(v)) : 'NULL'; };
    if (!z || !z.bolge || typeof z.metin !== 'string' || !z.metin) return Promise.reject(new Error('Bildirim boş'));
    if (z.metin.indexOf('\u0000') >= 0) return Promise.reject(new Error('Bildirimde saklanamayan karakter var'));
    return bag.sorgu('INSERT INTO ' + sm + '.bolge_bildirim (bolge_kodu, olusturma, eslesme, donor, harcama, personel, icerik_md5, icerik) VALUES (' +
      [d(z.bolge), d(S(z.olusturma)), tam(oz.eslesme), tam(oz.donor), tam(oz.harcama), tam(oz.personel), d(PG.md5(z.metin)), d(z.metin)].join(', ') + ') RETURNING ' + bildirimSutun).then(function (r) { return bildirimNesne(nesne(sonSonuc(r))[0]); });
  };
  /** bildirim künyeleri (içerik olmadan), yeniden eskiye · s: { bolge: kod, son: true (her bölgenin en yenisi), limit } */
  PG.bildirimListe = function (bag, s, o) {
    var sm = (o && o.sema) || PG.SEMA; s = s || {};
    var sql = s.son ? 'SELECT ' + bildirimSutun + ' FROM ' + sm + '.bolge_bildirim b WHERE b.bildirim_no = (SELECT max(x.bildirim_no) FROM ' + sm + '.bolge_bildirim x WHERE x.bolge_kodu = b.bolge_kodu)' + (s.bolge ? ' AND b.bolge_kodu = ' + d(s.bolge) : '') + ' ORDER BY b.bolge_kodu'
      : 'SELECT ' + bildirimSutun + ' FROM ' + sm + '.bolge_bildirim' + (s.bolge ? ' WHERE bolge_kodu = ' + d(s.bolge) : '') + ' ORDER BY bildirim_no DESC LIMIT ' + (s.limit > 0 ? Math.round(s.limit) : 50);
    return bag.sorgu(sql).then(function (r) { return nesne(sonSonuc(r)).map(bildirimNesne); });
  };
  /** bir bildirimin içeriği: cihazda özeti yeniden hesaplanır, künyedekiyle tutmazsa hata → { …künye, metin } */
  PG.bildirimOku = function (bag, no, o) {
    var sm = (o && o.sema) || PG.SEMA;
    return bag.sorgu('SELECT ' + bildirimSutun + ', icerik FROM ' + sm + '.bolge_bildirim WHERE bildirim_no = ' + Math.round(+no)).then(function (r) {
      var z = nesne(sonSonuc(r))[0];
      if (!z) throw new Error('Bildirim veritabanında bulunamadı (no ' + no + ')');
      var B = bildirimNesne(z);
      if (z.icerik == null) throw new Error('Bu bildirimin içeriği saklanmıyor (bölgenin daha yeni ' + PG.BILDIRIM_SAKLA + ' bildirimi var)');
      if (PG.md5(z.icerik) !== B.md5) { var e = new Error('Bildirim veritabanından gelirken değişmiş: içerik özeti tutmuyor. Yeniden deneyin.'); e.kod = 'ICERIK'; throw e; }
      B.metin = z.icerik;
      return B;
    });
  };
  /** Koordinasyon: bildirimi “alındı” ya da “işlendi” diye işaretler (zamanı ve kullanıcıyı veritabanı yazar) · ne: 'alindi' | 'islendi' · n: işlenen kayıt sayısı */
  PG.bildirimIsaret = function (bag, no, ne, n, o) {
    var sm = (o && o.sema) || PG.SEMA, no0 = Math.round(+no);
    var sql = ne === 'islendi' ? 'UPDATE ' + sm + '.bolge_bildirim SET islendi = clock_timestamp(), islenen = ' + (isNum(n) ? Math.round(n) : 'NULL') + ' WHERE bildirim_no = ' + no0
      : 'UPDATE ' + sm + '.bolge_bildirim SET alindi = clock_timestamp() WHERE bildirim_no = ' + no0 + ' AND alindi IS NULL';
    return bag.sorgu(sql + ' RETURNING ' + bildirimSutun).then(function (r) { var z = nesne(sonSonuc(r))[0]; return z ? bildirimNesne(z) : null; });
  };

  /** bölge kullanıcıları: [{ kullanici, bolge, var: giriş kullanıcısı var mı, rol: dt_bolge üyesi mi }] (yalnız kuran kullanıcı ve bütün tabloları okuyanlar görür) */
  PG.bolgeKullanicilar = function (bag, o) {
    var sm = (o && o.sema) || PG.SEMA;
    return bag.sorgu("SELECT y.kullanici, y.bolge_kodu, r.oid IS NOT NULL AS var, coalesce(r.rolcanlogin, false) AS giris, CASE WHEN r.oid IS NULL OR NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dt_bolge') THEN false ELSE pg_has_role(r.oid, 'dt_bolge', 'MEMBER') END AS rol " +
      'FROM ' + sm + '.yetki_bolge y LEFT JOIN pg_roles r ON r.rolname = y.kullanici ORDER BY y.bolge_kodu, y.kullanici').then(function (r) {
      return nesne(sonSonuc(r)).map(function (z) { return { kullanici: z.kullanici, bolge: z.bolge_kodu, var: z.var === 't', giris: z.giris === 't', rol: z.rol === 't' }; });
    });
  };
  /** var olan bir giriş kullanıcısını bölge kullanıcısı yapar: dt_bolge üyeliği + bölge eşlemesi (kuran kullanıcı ya da üstün kullanıcı çalıştırır) */
  PG.bolgeKullaniciEkle = function (bag, kullanici, bolge, o) {
    var sm = (o && o.sema) || PG.SEMA, ku = S(kullanici).trim(), kimlik = '"' + ku.replace(/"/g, '""') + '"';
    if (!ku || !bolge) return Promise.reject(new Error('Kullanıcı adı ve bölge gerekli'));
    return bag.sorgu('SELECT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = ' + d(ku) + ') AS var').then(function (r) {
      if (nesne(sonSonuc(r))[0].var !== 't') { var e = new Error('“' + ku + '” adlı veritabanı kullanıcısı yok'); e.kod = 'KULLANICI_YOK'; throw e; }
      return bag.sorgu('BEGIN; GRANT dt_bolge TO ' + kimlik + '; INSERT INTO ' + sm + '.yetki_bolge (kullanici, bolge_kodu) VALUES (' + d(ku) + ', ' + d(bolge) + ') ON CONFLICT DO NOTHING; COMMIT;')
        .catch(function (e) { return Promise.resolve(bag.sorgu('ROLLBACK')).catch(function () { }).then(function () { throw e; }); });
    });
  };
  /** bölge eşlemesini kaldırır (kullanıcının başka bölgesi kalmadıysa dt_bolge üyeliğini de) */
  PG.bolgeKullaniciSil = function (bag, kullanici, bolge, o) {
    var sm = (o && o.sema) || PG.SEMA, ku = S(kullanici).trim(), kimlik = '"' + ku.replace(/"/g, '""') + '"';
    return bag.sorgu('DELETE FROM ' + sm + '.yetki_bolge WHERE kullanici = ' + d(ku) + ' AND bolge_kodu = ' + d(bolge) + '; SELECT (SELECT count(*) FROM ' + sm + '.yetki_bolge WHERE kullanici = ' + d(ku) + ') AS kalan, EXISTS (SELECT 1 FROM pg_roles WHERE rolname = ' + d(ku) + ') AS var').then(function (r) {
      var z = nesne(sonSonuc(r))[0];
      return +z.kalan === 0 && z.var === 't' ? Promise.resolve(bag.sorgu('REVOKE dt_bolge FROM ' + kimlik)).catch(function () { /* üyelik başka yoldan verilmiş olabilir */ }) : null;
    });
  };
  /** BT için: 18 bölgenin kullanıcılarını açan SQL (şifre yazılmaz; BT kendi kuralıyla verir) · bolgeler: [{ kod, ad }] */
  PG.bolgeKullaniciSql = function (bolgeler, o) {
    var sm = (o && o.sema) || PG.SEMA, L = ['-- Donör Takip · bölge kullanıcıları', '-- Her bölge kendi kullanıcısıyla bağlanır ve yalnız kendi bölgesinin kayıtlarını görür (bölge dosyasındaki kayıtların aynısı).',
      '-- Kullanıcı adlarını kurumunuzun kuralına göre değiştirebilirsiniz. Şifreyi siz verirsiniz:  \\password dt_bolge_oan', '-- Çalıştırma: psql -h SUNUCU -U KURAN_KULLANICI -d VERITABANI -f bolge_kullanicilari.sql', 'BEGIN;'];
    (bolgeler || []).forEach(function (b) {
      var ku = 'dt_bolge_' + S(b.kod).toLowerCase().replace(/[^a-z0-9_]/g, '');
      L.push('-- ' + S(b.ad).replace(/[\r\n]/g, ' '), "DO $f$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '" + ku + "') THEN CREATE ROLE " + ku + ' LOGIN; END IF; END $f$;', 'GRANT dt_bolge TO ' + ku + ';',
        'INSERT INTO ' + sm + '.yetki_bolge (kullanici, bolge_kodu) VALUES (' + d(ku) + ', ' + d(b.kod) + ') ON CONFLICT DO NOTHING;');
    });
    L.push('COMMIT;', '-- Denetim: kim hangi bölgeyi görüyor', 'SELECT * FROM ' + sm + '.yetki_bolge ORDER BY bolge_kodu, kullanici;');
    return L.join('\n') + '\n';
  };

  root.PG = PG;
})(typeof window !== 'undefined' ? window : globalThis);
