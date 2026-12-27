/* Donör Takip – PostgreSQL modeli (PG, 1.0.110): ana kaynak (KÖK HÜCRE VERİ KAYNAĞI) bir PostgreSQL veritabanına dönüşür.
 * Model, kaynağın kendi sözlüğünden kurulur: SÖZLÜK her sütunun türünü (Metin, Tarih, Tam sayı, Para, Sayı), birincil anahtarı ve açıklamasını;
 * İLİŞKİLER tablolar arası bağlantıları verir. Beyan veriyle sınanır: tür tutmuyorsa sütun veriyi bozmayacak türe genişler (tam sayı → sayı → metin)
 * ve bu not edilir; anahtar tekil değilse ya da ilişkinin karşılığı olmayan değeri varsa kısıt kurulmaz, denetim satırında görünür.
 *   tablolar   : BAĞIŞÇI, HASTA, EŞLEŞME, ÜRÜN TAŞIMA, GİDER, SÜREÇ OLAYLARI ve küçük sayfalar (kaynaktaki 27 sayfanın 24’ü; TARİH görünümdür).
 *                Her tabloda dt_sira (kaynaktaki satır sırası) vardır. T.C. Kimlik No modele hiç girmez.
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

  PG.SURUM = 1;          // model sürümü (dt.kurulum.model_surumu)
  PG.SEMA = 'dt';
  PG.ROLLER = ['dt_okur', 'dt_koordinasyon', 'dt_eslesme', 'dt_mihmandarlik', 'dt_mali', 'dt_genel', 'dt_bolge'];
  PG.ROL_AD = { dt_okur: 'bütün tabloları okur (rapor)', dt_koordinasyon: 'bütün tabloları okur, kayıt tablolarına yazar', dt_eslesme: 'okur; eşleşme kayıtlarına yazar', dt_mihmandarlik: 'okur; ürün taşıma kayıtlarına yazar',
    dt_mali: 'okur; gider kayıtlarına yazar', dt_genel: 'yalnız özet ve tanım tablolarını okur (kişi verisi yok)', dt_bolge: 'yalnız kendi bölgesinin kayıtlarını okur (dt.yetki_bolge)' };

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
  var SISTEM_TABLO = ['kurulum', 'kurulum_tablo', 'kurulum_sutun', 'kurulum_iliski', 'kurulum_denetim', 'kaynak_sayfa', 'kaynak_kontrol', 'iz', 'yetki_bolge', 'tarih'];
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

  /* ---------------- SQL: roller ve satır güvenliği ---------------- */
  PG.yetki = function (M) {
    var sm = M.sema, o = [], G = [], ad = function (sayfa) { var t = PG.tablo(M, sayfa); return t ? t.ad : null; }, tam = sm + '.';
    var okur = 'dt_okur, dt_koordinasyon, dt_eslesme, dt_mihmandarlik, dt_mali', hepsi = PG.ROLLER.join(', ');
    var E = PG.tablo(M, 'EŞLEŞME'), Mi = PG.tablo(M, 'ÜRÜN TAŞIMA'), F = PG.tablo(M, 'GİDER'), B = PG.tablo(M, 'BAĞIŞÇI'), H = PG.tablo(M, 'HASTA'), Ol = PG.tablo(M, PG.OLAY_SAYFA), Uy = PG.tablo(M, 'VERİ UYARILARI'), Dg = PG.tablo(M, 'DEĞİŞİKLİK KAYDI'),
      Oz = PG.tablo(M, 'BÖLGE ÖZET'), Bl = PG.tablo(M, 'BÖLGE'), Ds = PG.tablo(M, 'DOSYA BİLGİSİ');
    var bkPk = Bl && Bl.pk && Bl.pk.length === 1 ? Bl.pk[0] : null;
    o.push('CREATE TABLE ' + sm + '.yetki_bolge (\n  kullanici name NOT NULL,\n  bolge_kodu text NOT NULL' + (bkPk ? ' REFERENCES ' + sm + '.' + Bl.ad + ' (' + bkPk + ')' : '') + ',\n  PRIMARY KEY (kullanici, bolge_kodu)\n);');
    o.push('COMMENT ON TABLE ' + sm + '.yetki_bolge IS ' + d('Bölge kullanıcıları: dt_bolge rolündeki kullanıcı yalnız burada yazılı bölgelerinin kayıtlarını görür. Örnek: INSERT INTO ' + sm + ".yetki_bolge VALUES ('ayse', 'OAN');") + ';');
    o.push('CREATE FUNCTION ' + sm + '.bolgelerim() RETURNS text[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $f$\n  SELECT coalesce(array_agg(y.bolge_kodu), ARRAY[]::text[]) FROM ' + sm + '.yetki_bolge y WHERE y.kullanici = session_user\n$f$;');
    o.push('COMMENT ON FUNCTION ' + sm + '.bolgelerim() IS ' + d('Oturumdaki kullanıcının bölge kodları (' + sm + '.yetki_bolge).') + ';');
    // izinler
    var ozetler = ['BÖLGE', 'KBM', 'BÖLGE ÖZET', 'AYLIK GÖSTERGE', 'GELİR', 'BÜTÇE', 'TIBBİ SARF', 'HARCAMA KALEMİ', 'TOPLAMA MERKEZİ', 'NAKİL MERKEZİ', 'LİSTELER', 'DOSYA BİLGİSİ', 'SÖZLÜK', 'TANIMLAR', 'İLİŞKİLER'].map(ad).filter(Boolean);
    var tanimlar = ['BÖLGE', 'KBM', 'HARCAMA KALEMİ', 'TOPLAMA MERKEZİ', 'NAKİL MERKEZİ', 'KURYE', 'LİSTELER', 'DOSYA BİLGİSİ', 'SÖZLÜK', 'TANIMLAR', 'İLİŞKİLER'].map(ad).filter(Boolean);
    var sistem = ['kurulum', 'kurulum_tablo', 'kurulum_sutun', 'kurulum_iliski', 'kurulum_denetim', 'kaynak_sayfa', 'kaynak_kontrol', 'tarih'];
    var kisili = [E, Mi, F, B, H, Ol, Uy, Dg, Oz].filter(Boolean);
    G.push('GRANT USAGE ON SCHEMA ' + sm + ' TO ' + hepsi + ';');
    G.push('GRANT SELECT ON ALL TABLES IN SCHEMA ' + sm + ' TO ' + okur + ';');
    G.push('REVOKE ALL ON ' + tam + 'yetki_bolge FROM dt_eslesme, dt_mihmandarlik, dt_mali;');
    G.push('GRANT SELECT ON ' + sistem.concat(ozetler).map(function (a) { return tam + a; }).join(', ') + ' TO dt_genel;');
    G.push('GRANT SELECT ON ' + sistem.concat(tanimlar).concat([E, Mi, F, B, H, Ol, Uy, Oz].filter(Boolean).map(function (t) { return t.ad; })).map(function (a) { return tam + a; }).join(', ') + ' TO dt_bolge;');
    var yazar = function (t, roller) { if (t) G.push('GRANT INSERT, UPDATE ON ' + tam + t.ad + ' TO ' + roller + ';'); };
    yazar(E, 'dt_koordinasyon, dt_eslesme'); yazar(Mi, 'dt_koordinasyon, dt_mihmandarlik'); yazar(F, 'dt_koordinasyon, dt_mali');
    yazar(B, 'dt_koordinasyon, dt_eslesme, dt_mihmandarlik'); yazar(H, 'dt_koordinasyon, dt_eslesme, dt_mihmandarlik'); yazar(Ds, 'dt_koordinasyon, dt_eslesme, dt_mihmandarlik, dt_mali');
    if (Ol) G.push('GRANT INSERT, UPDATE, DELETE ON ' + tam + Ol.ad + ' TO dt_koordinasyon, dt_eslesme, dt_mihmandarlik, dt_mali;');
    // satır güvenliği
    var bolgem = '(SELECT ' + sm + '.bolgelerim())::text[]', kod = function (t, baslik, x) { var c = t ? t.sutun[bk(baslik)] : null; return c && c.tur === 'text' ? (x || '') + c.ad + ' = ANY (' + bolgem + ')' : null; };
    var veya = function (L) { L = L.filter(Boolean); return L.length ? L.join(' OR ') : 'false'; };
    var varMi = function (t, anahtarBaslik, hedefSutun) { var c = t ? t.sutun[bk(anahtarBaslik)] : null; return c ? 'EXISTS (SELECT 1 FROM ' + tam + t.ad + ' k WHERE k.' + c.ad + ' = ' + hedefSutun + ')' : null; };
    var kural = {};
    if (E) kural[E.ad] = veya([kod(E, 'SORUMLU BÖLGE KODU')]);
    if (Mi) kural[Mi.ad] = veya([kod(Mi, 'TAKİP EDEN BÖLGE KODU'), kod(Mi, 'KURYE BÖLGE KODU'), kod(Mi, 'BAĞIŞÇI SORUMLU BÖLGE KODU')]);
    if (F) kural[F.ad] = veya([kod(F, 'BÖLGE KODU')]);
    if (B && B.sutun[bk('BAĞIŞÇI NO')]) { var bn = B.ad + '.' + B.sutun[bk('BAĞIŞÇI NO')].ad; kural[B.ad] = veya([kod(B, 'BÖLGE KODU'), varMi(E, 'BAĞIŞÇI NO', bn), varMi(Mi, 'BAĞIŞÇI NO', bn), varMi(F, 'BAĞIŞÇI NO', bn)]); }
    if (H && H.sutun[bk('HASTA KODU')]) { var hn = H.ad + '.' + H.sutun[bk('HASTA KODU')].ad; kural[H.ad] = veya([varMi(E, 'HASTA KODU', hn), varMi(Mi, 'HASTA KODU', hn)]); }
    if (Ol && Ol.sutun[bk('BAĞIŞÇI NO')]) kural[Ol.ad] = veya([varMi(B, 'BAĞIŞÇI NO', Ol.ad + '.' + Ol.sutun[bk('BAĞIŞÇI NO')].ad)]);
    if (Uy) kural[Uy.ad] = veya([kod(Uy, 'BÖLGE KODU')]);
    if (Oz) kural[Oz.ad] = veya([kod(Oz, 'BÖLGE KODU')]);
    kisili.forEach(function (t) {
      G.push('ALTER TABLE ' + tam + t.ad + ' ENABLE ROW LEVEL SECURITY;');
      G.push('DROP POLICY IF EXISTS dt_tam ON ' + tam + t.ad + ';'); G.push('CREATE POLICY dt_tam ON ' + tam + t.ad + ' FOR ALL TO ' + okur + (t === Oz ? ', dt_genel' : '') + ' USING (true) WITH CHECK (true);');
      G.push('DROP POLICY IF EXISTS dt_bolge ON ' + tam + t.ad + ';');
      if (kural[t.ad]) G.push('CREATE POLICY dt_bolge ON ' + tam + t.ad + ' FOR SELECT TO dt_bolge USING (' + kural[t.ad] + ');');
    });
    o.push('CREATE FUNCTION ' + sm + '.yetki_kur() RETURNS text LANGUAGE plpgsql AS $f$\nDECLARE r text; eksik text[] := ARRAY[]::text[];\nBEGIN\n  FOREACH r IN ARRAY ARRAY[' + PG.ROLLER.map(d).join(', ') + '] LOOP\n' +
      "    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN\n      BEGIN\n        EXECUTE format('CREATE ROLE %I NOLOGIN', r);\n      EXCEPTION WHEN insufficient_privilege THEN\n        eksik := eksik || r;\n      END;\n    END IF;\n  END LOOP;\n" +
      "  IF cardinality(eksik) > 0 THEN\n    RETURN 'ROLLER OLUŞTURULAMADI (bu kullanıcının CREATEROLE yetkisi yok): ' || array_to_string(eksik, ', ') || '. Tablolar yalnız sahibine açık. Rol oluşturabilen bir kullanıcıyla SELECT " + sm + ".yetki_kur() çalıştırın.';\n  END IF;\n  " +
      G.join('\n  ') + "\n  RETURN 'TAMAM: " + PG.ROLLER.length + " rol, " + kisili.length + " tabloda satır güvenliği';\nEND\n$f$;");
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
    o.push('UPDATE ' + sm + ".kurulum_denetim SET sonuc = CASE WHEN beklenen IS NOT DISTINCT FROM bulunan THEN 'TAMAM' ELSE 'FARK' END, aciklama = '' WHERE sonuc IS NULL;");
    o.push('INSERT INTO ' + sm + '.kurulum_denetim (grup, ad, beklenen, bulunan, sonuc, aciklama) SELECT grup, ad, beklenen, bulunan, sonuc, aciklama FROM ' + sm + '.denetim();');
    o.push("DO $f$\nDECLARE n integer; ilk text;\nBEGIN\n  SELECT count(*), min(grup || ' › ' || ad || ' (beklenen ' || coalesce(beklenen, '–') || ', bulunan ' || coalesce(bulunan, '–') || ')') INTO n, ilk FROM " + sm + ".kurulum_denetim WHERE sonuc = 'FARK';\n" +
      "  IF n > 0 THEN\n    RAISE EXCEPTION 'Yükleme doğrulanamadı: % kontrol tutmuyor. İlk: %', n, ilk USING ERRCODE = 'DT002', HINT = 'Hiçbir şey kaydedilmedi: işlem geri alındı.';\n  END IF;\nEND\n$f$;");
    o.push('UPDATE ' + sm + ".kurulum SET onceki_sema = nullif(current_setting('dt.onceki', true), ''), denetim = (SELECT count(*) FILTER (WHERE sonuc = 'TAMAM') || ' kontrol tutuyor' || CASE WHEN count(*) FILTER (WHERE sonuc = 'BİLGİ') > 0 THEN ', ' || count(*) FILTER (WHERE sonuc = 'BİLGİ') || ' bilgi' ELSE '' END FROM " + sm + '.kurulum_denetim);');
    return o.join('\n') + '\n';
  };
  /** son adım: roller ve izinler; yeniden kurulumda bölge kullanıcıları ve iz kaydı eski şemadan yenisine taşınır */
  PG.sonSql = function (M) {
    var sm = M.sema, Bl = PG.tablo(M, 'BÖLGE'), bkPk = Bl && Bl.pk && Bl.pk.length === 1 ? Bl.pk[0] : null;
    return 'UPDATE ' + sm + '.kurulum SET yetki = ' + sm + ".yetki_kur();\nDO $f$\nDECLARE eski text := nullif(current_setting('dt.onceki', true), '');\nBEGIN\n  IF eski IS NULL THEN RETURN; END IF;\n" +
      "  IF to_regclass(format('%I.yetki_bolge', eski)) IS NOT NULL THEN\n    EXECUTE format('INSERT INTO " + sm + ".yetki_bolge (kullanici, bolge_kodu) SELECT y.kullanici, y.bolge_kodu FROM %I.yetki_bolge y" +
      (bkPk ? ' WHERE EXISTS (SELECT 1 FROM ' + sm + '.' + Bl.ad + ' b WHERE b.' + bkPk + ' = y.bolge_kodu)' : '') + "', eski);\n  END IF;\n" +
      "  IF to_regclass(format('%I.iz', eski)) IS NOT NULL THEN\n    EXECUTE format('INSERT INTO " + sm + ".iz (zaman, islem_no, kullanici, uygulama, tablo, dt_sira, anahtar, islem, eski, yeni) SELECT zaman, islem_no, kullanici, uygulama, tablo, dt_sira, anahtar, islem, eski, yeni FROM %I.iz ORDER BY iz_no', eski);\n  END IF;\nEND\n$f$;\n";
  };

  /** Kurulum: bağlantı üzerinden tek işlemde. bag: { sorgu(sql) → Promise, kopyaYaz(sql, [yazı]) → Promise } · o: { yenile, ilerleme: fn(yazı) }
   *  → Promise<{ tablo, satir, sure, kurulum: {…}, denetim: [{ grup, ad, beklenen, bulunan, sonuc, aciklama }] }> · hata olursa işlem geri alınır */
  PG.kur = function (M, bag, o) {
    o = o || {};
    var sm = M.sema, t0 = Date.now(), ilerle = o.ilerleme || function () { }, basladi = false;
    if (M.hatalar.length) return Promise.reject(new Error('Model kurulamaz: ' + M.hatalar.join('; ')));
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
      .then(function () { ilerle('Veritabanında denetleniyor…'); return bag.sorgu(PG.denetimSql(M)); }).then(function () { return bag.sorgu(PG.sonSql(M)); })
      .then(function () { return bag.sorgu('COMMIT'); }).then(function () { basladi = false; return PG.durum(bag, sm); })
      .then(function (D) { D.sure = Date.now() - t0; D.tablo = M.tablolar.length; D.satir = M.satir; return D; })
      .catch(function (e) { var geri = basladi ? Promise.resolve(bag.sorgu('ROLLBACK')).catch(function () { }) : Promise.resolve(); return geri.then(function () { throw e; }); });
  };
  var nesne = function (R) { var a = R.alanlar.map(function (x) { return x.ad; }); return R.satirlar.map(function (s) { var z = {}; a.forEach(function (k, n) { z[k] = s[n]; }); return z; }); };
  var sonSonuc = function (r) { return r && r.sonuclar ? r.sonuclar[r.sonuclar.length - 1] : r; };
  /** veritabanındaki kurulumun durumu: { var: false } ya da { var: true, kurulum, denetim, tablolar, iz } */
  PG.durum = function (bag, sm) {
    sm = sm || PG.SEMA;
    return bag.sorgu("SELECT to_regclass(" + d(sm + '.kurulum') + ") IS NOT NULL AS kurulu, current_database() AS veritabani, current_user AS kullanici, current_setting('server_version') AS surum, current_setting('server_encoding') AS kodlama, (SELECT count(*) FROM pg_namespace WHERE nspname LIKE " + d(sm + '\\_eski\\_%') + ") AS eski").then(function (r) {
      var z = nesne(sonSonuc(r))[0], D = { var: z.kurulu === 't', veritabani: z.veritabani, kullanici: z.kullanici, surum: z.surum, kodlama: z.kodlama, eski: +z.eski };
      if (!D.var) return D;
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
   *  denetim dosyası, veri dosyalarında hesaplanan içerik özetlerini yazar. */
  PG.paketDosyalari = function (M) {
    if (M.hatalar.length) throw new Error('Model kurulamaz: ' + M.hatalar.join('; '));
    var sm = M.sema, F = [], ana = [];
    var bas = '-- Donör Takip · PostgreSQL kurulum paketi · ' + kunyeYazi(M) + '\n-- Bu dosya kurulum.sql tarafından çağrılır.\n';
    var ekle = function (ad, uret) { F.push({ name: 'sql/' + ad, uret: function () { return bas + uret(); } }); ana.push('\\ir sql/' + ad); };
    ekle('01_sema.sql', function () { return PG.sema(M); });
    M.tablolar.forEach(function (T, n) {
      ekle('02_veri_' + dosyaNo(n + 1) + '_' + T.ad + '.sql', function () { var P = [], r = PG.veri(M, T, function (s) { P.push(s); }); return r.sql + ';\n' + P.join('') + '\\.\n'; });
    });
    ekle('03_kisit.sql', function () { return PG.kisit(M); }); ekle('04_islev.sql', function () { return PG.islev(M); }); ekle('05_iz.sql', function () { return PG.iz(M); }); ekle('06_yetki.sql', function () { return PG.yetki(M); });
    ekle('07_denetim.sql', function () { return PG.denetimSql(M) + PG.sonSql(M); });
    var kurulum = '-- Donör Takip · PostgreSQL kurulumu · ' + kunyeYazi(M) + '\n-- Çalıştırma (paketin klasöründe):   psql -h SUNUCU -U KULLANICI -d VERITABANI -f kurulum.sql\n-- Var olan kurulumun yerine:        psql -v yenile=1 … -f kurulum.sql   (eski şema ' + sm + '_eski_… adıyla saklanır)\n' +
      '-- Her şey tek işlemdir: bir denetim tutmazsa hiçbir şey kaydedilmez.\n\\set ON_ERROR_STOP on\n\\encoding UTF8\n\\if :{?yenile}\n\\else\n\\set yenile 0\n\\endif\n' + PG.kodlamaSql() + 'BEGIN;\nSET LOCAL standard_conforming_strings = on;\nSET LOCAL client_min_messages = warning;\nSET LOCAL search_path = pg_catalog;\n' +
      "SELECT set_config('dt.yenile', :'yenile', true) AS yenile, set_config('dt.onceki', '', true) AS onceki \\gset dt_\n" + PG.basSql(M) + ana.join('\n') + '\nCOMMIT;\n' +
      "\\echo\n\\echo 'Kurulum tamamlandı. Denetim:'\nSELECT grup, ad, beklenen, bulunan, sonuc FROM " + sm + ".kurulum_denetim ORDER BY sira;\nSELECT zaman, kuran, kaynak_dosya, tablo_sayisi, satir_sayisi, denetim, yetki, onceki_sema FROM " + sm + '.kurulum;\n';
    F.unshift({ name: 'kurulum.sql', uret: function () { return kurulum; } }, { name: 'OKU.md', uret: function () { return PG.belge(M); } });
    return F;
  };
  /** Paketin dosyaları: [{ name, data }] (kurulum.sql, OKU.md, sql/…) */
  PG.paket = function (M) { return PG.paketDosyalari(M).map(function (f) { return { name: f.name, data: f.uret() }; }); };
  /** paketin açıklaması (BT için) */
  PG.belge = function (M) {
    var sm = M.sema, L = [], kur = M.iliskiler.filter(function (R) { return R.kisit; }).length;
    L.push('# Donör Takip · PostgreSQL kurulum paketi', '', 'Kaynak: ' + (M.dosya || '–') + ' · ' + kunyeYazi(M), 'Uygulama: Donör Takip ' + (M.uygulama || '') + ' · model sürümü ' + PG.SURUM, '',
      '## İçindekiler', '', '- `kurulum.sql`: tek komutla kurulum (psql)', '- `sql/01_sema.sql`: `' + sm + '` şeması, ' + M.tablolar.length + ' tablo, sütun açıklamaları',
      '- `sql/02_veri_…sql`: tabloların verisi (COPY), toplam ' + M.satir.toLocaleString('tr-TR') + ' satır', '- `sql/03_kisit.sql`: birincil anahtarlar, ' + kur + ' yabancı anahtar, dizinler',
      '- `sql/04_islev.sql`: `' + sm + '.denetim()`, `' + sm + '.kunye()`, `' + sm + '.tarih` (takvim görünümü)', '- `sql/05_iz.sql`: iz kaydı (`' + sm + '.iz`) ve tetikleyiciler', '- `sql/06_yetki.sql`: roller ve satır güvenliği (`' + sm + '.yetki_kur()`)',
      '- `sql/07_denetim.sql`: yüklenen verinin veritabanında denetimi', '',
      '## Kurulum', '', '1. Boş bir veritabanı oluşturun (kodlama UTF8 olmalı):', '', '       CREATE DATABASE donortakip ENCODING \'UTF8\' TEMPLATE template0;', '',
      '2. Paketi açtığınız klasörde çalıştırın:', '', '       psql -h SUNUCU -U KULLANICI -d donortakip -f kurulum.sql', '',
      '   Kurulum tek işlemdir. Sonunda denetim tablosu yazılır; bir satır bile tutmazsa hiçbir şey kaydedilmez.', '',
      '3. Var olan kurulumun yerine yenisini kurmak için `-v yenile=1` ekleyin. Eski şema silinmez; `' + sm + '_eski_YYYYAAGG_SSDDSS` adıyla saklanır (gerekmiyorsa `DROP SCHEMA … CASCADE` ile siz silersiniz).', '',
      'PostgreSQL 12 ve sonrası; 16 ve 18 sürümlerinde sınandı. psql 10 ve sonrası gerekir.', '',
      '## Tablolar', '', '| Tablo | Kaynaktaki sayfa | Satır | Sütun | Birincil anahtar |', '|---|---|---:|---:|---|');
    M.tablolar.forEach(function (T) { L.push('| `' + sm + '.' + T.ad + '` | ' + T.sayfa + ' | ' + T.n.toLocaleString('tr-TR') + ' | ' + T.sutunlar.length + ' | ' + (T.pk ? T.pk.join(', ') : '–') + ' |'); });
    L.push('', 'Her tabloda `dt_sira` (kaynaktaki satır sırası) vardır. Sütun adları kaynaktaki başlıklardan türetilir (küçük harf, Türkçe harfler düz); özgün başlık ve açıklama sütunun yorumundadır (`\\d+ ' + sm + '.eslesme`) ve `' + sm + '.kurulum_sutun` tablosundadır.',
      'T.C. Kimlik No veritabanına alınmaz: kişi kimliği bağışçı numarasıdır.', '', M.olayKaynak === 'dosya' ? '`' + sm + '.surec_olaylari` kaynak dosyadaki sayfadır (üretim günündeki hâl).' : '`' + sm + '.surec_olaylari` kayıt tablolarından uygulamanın kurallarıyla üretildi.', '',
      '## Denetim', '', 'Kurulum iki denetimden geçer; sonuçlar `' + sm + '.kurulum_denetim` tablosundadır.', '',
      '1. **İçerik:** her tablonun satır sayısı ve içerik özeti (her satırın her hücresinden hesaplanan MD5) uygulamada hesaplanır, veritabanında yeniden hesaplanır ve karşılaştırılır.',
      '2. **Kaynakla:** `' + sm + '.denetim()` künyedeki kayıt sayılarını, sayıma giren kayıtları ve tutarı, anahtarların tekilliğini, tablolar arası ilişkileri, bölge ve yıl toplamlarını veritabanındaki kayıtlardan SQL ile yeniden hesaplar.', '',
      'Denetim her zaman yeniden çalıştırılabilir:', '', '       SELECT * FROM ' + sm + '.denetim();', '',
      '## Roller', '', 'Roller giriş yapamaz (NOLOGIN); kullanıcılara üyelik verilir: `GRANT dt_koordinasyon TO ayse;`', '', '| Rol | Yetki |', '|---|---|');
    PG.ROLLER.forEach(function (r) { L.push('| `' + r + '` | ' + PG.ROL_AD[r] + ' |'); });
    L.push('', 'Bölge kullanıcısı (`dt_bolge`) için bölge tanımı: `INSERT INTO ' + sm + '.yetki_bolge VALUES (\'kullanici_adi\', \'OAN\');`', 'Bölge kullanıcısı şunları görür: yürüttüğü eşleşmeler (sorumlu bölge); takip ettiği, kuryeliğini yaptığı ya da bağışçısı kendi bölgesinden olan ürün taşıma süreçleri; kendi giderleri; bu kayıtlardaki bağışçı ve hasta kartları; kendi uyarıları ve özet satırları.',
      'Kuran kullanıcının rol oluşturma yetkisi (CREATEROLE) yoksa tablolar yalnız sahibine açık kalır; yetkili kullanıcı `SELECT ' + sm + '.yetki_kur();` çalıştırınca roller ve izinler kurulur.', 'Kayıt silme yetkisi hiçbir role verilmez.', '',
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
  PG.kitap = function (bag, sm) {
    sm = sm || PG.SEMA;
    var Tb = {}, adlar = [], sayfalar = [], kontrol = [], kurulum = null, onbellek = { ad: null, R: null };
    var bkN = function (a) { return bk(a); };
    return bag.sorgu('SELECT tablo, sayfa, tur, satir FROM ' + sm + '.kurulum_tablo ORDER BY sira').then(function (r) {
      nesne(sonSonuc(r)).forEach(function (t) { Tb[bkN(t.sayfa)] = { ad: t.tablo, sayfa: t.sayfa, tip: t.tur, n: +t.satir, C: [] }; adlar.push(t.sayfa); });
      return bag.sorgu('SELECT tablo, sutun, baslik, okuma FROM ' + sm + '.kurulum_sutun ORDER BY tablo, sira');
    }).then(function (r) {
      var ters = {}; Object.keys(Tb).forEach(function (k) { ters[Tb[k].ad] = Tb[k]; });
      nesne(sonSonuc(r)).forEach(function (c) { if (ters[c.tablo]) ters[c.tablo].C.push({ ad: c.sutun, baslik: c.baslik, oku: OKU[c.okuma] || OKU.m }); });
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
          T.C.forEach(function (c, n) { bas[n + 1] = c.baslik; }); R.push([1, bas]);
          while (p < t.length) {
            q = t.indexOf('\n', p); if (q < 0) q = t.length;
            satir = t.slice(p, q); p = q + 1; if (!satir) continue;
            A = satir.split('\t'); h = {};
            for (j = 0; j < nc; j++) { var f = A[j + 1]; if (f !== '\\N' && f !== undefined) h[j + 1] = T.C[j].oku(kacisCoz(f)); }
            R.push([+A[0], h]);
          }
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
      return {
        sheetNames: hepsi, pg: { kurulum: kurulum, sema: sm },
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

  root.PG = PG;
})(typeof window !== 'undefined' ? window : globalThis);
