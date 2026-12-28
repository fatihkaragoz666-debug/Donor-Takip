/* Donör Takip – genel PDF okuyucu (kütüphanesiz, çevrimdışı).
 *
 * Yazısı seçilebilen bir PDF’ten her sayfanın yazı parçalarını konumlarıyla ve tablo çizgileriyle birlikte çıkarır. `pdf-text.js` tek bir
 * formu (Organizasyon Talebi) okumak için yazılmıştı; bu dosya hangi programla üretilmiş olursa olsun belgeyi okuyabilmek içindir:
 *   · nesneler dosya baştan sona taranarak bulunur (çapraz başvuru tablosu bozuk olsa da okunur); sıkıştırılmış nesne akışları (ObjStm) açılır
 *   · süzgeçler: FlateDecode (PNG öngörücüsüyle), ASCII85, ASCIIHex, RunLength
 *   · yazı tipleri: ToUnicode eşlemi; yoksa kodlama (WinAnsi, MacRoman, Standard, Differences); harf genişlikleri (Widths, W, DW)
 *   · içerik: yazı durumu (Tc, Tw, Tz, TL, Ts), yazı matrisi her harften sonra ilerletilir; böylece harf harf yazan üreticilerde de
 *     kelimeler doğru birleşir ve aradaki boşluklar doğru bulunur
 *   · sayfa dönüşü (Rotate) ve içeriği döndürülmüş sayfalar; form nesneleri (Do); çizgiler (tablo kenarlıkları)
 * Korumalı PDF: açmak için şifre istemeyen (yalnız izinleri kısıtlı) dosya çözülür; şifre isteyen dosya ve yalnız resimden oluşan (taranmış)
 * PDF tanınır ve açık bir hata ile bildirilir.
 *
 * PDFOku.oku(buf) → Promise<{ sayfa: [{ n, w, h, parca: [{ x0, x1, y, b, t, k }], yatay: [{ y, x0, x1 }], dikey: [{ x, y0, y1 }], resim, diger }],
 *                             bilgi: { surum, baslik, uretici, olusturan, tarih, sayfaSayisi, harf, resim, cozulemeyen } }>
 *   Konumlar sayfanın sol üst köşesinden, punto cinsindendir (y aşağı doğru artar). parca: aynı satırda kesintisiz yazı; y: satır tabanı,
 *   b: harf boyu, k: kalın mı. Hata: Error.kod = 'PDF_DEGIL' | 'SIFRELI' (Error.neden: 'gerek' açmak için şifre istiyor | 'tur' desteklenmeyen koruma) | 'BOZUK'.
 *   Açmak için şifre istemeyen korumalı PDF (yalnız izinleri kısıtlı) js/pdf-sifre.js ile çözülür; bilgi.korumali = 'RC4' | 'AES-128' | 'AES-256'.
 */
(function (root) {
  'use strict';
  var P = { SURUM: 1 };
  var X = root.XLSXIO;

  function hata(kod, ileti) { var e = new Error(ileti); e.kod = kod; return e; }
  function latin1(u8, a, b) {
    var s = '', CH = 0x8000; a = a || 0; b = b == null ? u8.length : b;
    for (var i = a; i < b; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, Math.min(b, i + CH)));
    return s;
  }
  // 2B dönüşüm [a b c d e f]: (x, y) → (x·a + y·c + e, x·b + y·d + f); mul(A, B): önce A, sonra B
  function mul(A, B) {
    return [A[0] * B[0] + A[1] * B[2], A[0] * B[1] + A[1] * B[3], A[2] * B[0] + A[3] * B[2], A[2] * B[1] + A[3] * B[3],
      A[4] * B[0] + A[5] * B[2] + B[4], A[4] * B[1] + A[5] * B[3] + B[5]];
  }

  /* ================= nesne sözdizimi ================= */
  var BOSLUK = /[\x00\t\n\f\r ]/, AYRAC = /[\x00\t\n\f\r ()<>\[\]{}\/%]/;
  function Okur(s, i) { this.s = s; this.i = i || 0; }
  Okur.prototype.atla = function () {
    var s = this.s, n = s.length;
    for (;;) {
      while (this.i < n && BOSLUK.test(s.charAt(this.i))) this.i++;
      if (s.charAt(this.i) !== '%') return;
      while (this.i < n && s.charAt(this.i) !== '\n' && s.charAt(this.i) !== '\r') this.i++;
    }
  };
  Okur.prototype.sozcuk = function () { var a = this.i, s = this.s, n = s.length; while (this.i < n && !AYRAC.test(s.charAt(this.i))) this.i++; return s.slice(a, this.i); };
  // → sayı | '/Ad' | { s: bayt dizgisi } | { r: nesne no } | dizi | sözlük (düz nesne) | true | false | null | undefined (okunamadı)
  Okur.prototype.deger = function (derin) {
    this.atla();
    var s = this.s, c = s.charAt(this.i), n = s.length;
    if (this.i >= n || (derin || 0) > 60) return undefined;
    if (c === '<' && s.charAt(this.i + 1) === '<') {
      this.i += 2; var d = {};
      for (;;) {
        this.atla();
        if (this.i >= n) return d;
        if (s.charAt(this.i) === '>' && s.charAt(this.i + 1) === '>') { this.i += 2; return d; }
        if (s.charAt(this.i) !== '/') { this.i++; continue; }   // bozuk giriş: ilerle
        this.i++; var k = adCoz(this.sozcuk()), v = this.deger((derin || 0) + 1);
        if (v !== undefined) d[k] = v;
      }
    }
    if (c === '[') {
      this.i++; var a = [];
      for (;;) {
        this.atla();
        if (this.i >= n) return a;
        if (s.charAt(this.i) === ']') { this.i++; return a; }
        var e = this.deger((derin || 0) + 1);
        if (e === undefined) { this.i++; continue; }
        a.push(e);
      }
    }
    if (c === '(') {
      var o = '', derinlik = 1, j = this.i + 1;
      while (j < n) {
        var ch = s.charAt(j);
        if (ch === '\\') {
          var nx = s.charAt(j + 1);
          if (nx >= '0' && nx <= '7') { var m = /^[0-7]{1,3}/.exec(s.substr(j + 1, 3))[0]; o += String.fromCharCode(parseInt(m, 8) & 255); j += 1 + m.length; continue; }
          if (nx === '\r') { j += s.charAt(j + 2) === '\n' ? 3 : 2; continue; }
          if (nx === '\n') { j += 2; continue; }
          o += nx === 'n' ? '\n' : nx === 'r' ? '\r' : nx === 't' ? '\t' : nx === 'b' ? '\b' : nx === 'f' ? '\f' : nx; j += 2; continue;
        }
        if (ch === '(') derinlik++;
        else if (ch === ')') { derinlik--; if (!derinlik) break; }
        o += ch; j++;
      }
      this.i = j + 1; return { s: o };
    }
    if (c === '<') {
      var son = s.indexOf('>', this.i); if (son < 0) son = n;
      var hx = s.slice(this.i + 1, son).replace(/[^0-9a-fA-F]/g, ''), o2 = '';
      if (hx.length % 2) hx += '0';
      for (var q = 0; q < hx.length; q += 2) o2 += String.fromCharCode(parseInt(hx.substr(q, 2), 16));
      this.i = son + 1; return { s: o2 };
    }
    if (c === '/') { this.i++; return '/' + adCoz(this.sozcuk()); }
    if (c === ']' || c === '>' || c === ')' || c === '{' || c === '}') return undefined;
    var w = this.sozcuk();
    if (!w) { this.i++; return undefined; }
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(w)) {
      var sayi = parseFloat(w);
      if (/^\d+$/.test(w)) {   // "12 0 R" başvurusu mu?
        var m2 = /^[\x00\t\n\f\r ]+(\d+)[\x00\t\n\f\r ]+R(?![^\x00\t\n\f\r ()<>\[\]{}\/%])/.exec(s.substr(this.i, 24));
        if (m2) { this.i += m2[0].length; return { r: sayi }; }
      }
      return sayi;
    }
    if (w === 'true') return true;
    if (w === 'false') return false;
    if (w === 'null') return null;
    if (/^[+-]/.test(w)) { var f = parseFloat(w.replace(/^[+-]+/, '-')); return isNaN(f) ? undefined : f; }
    return { anahtar: w };   // obj, endobj, stream, R …
  };
  function adCoz(ad) { return ad.indexOf('#') < 0 ? ad : ad.replace(/#([0-9a-fA-F]{2})/g, function (m, h) { return String.fromCharCode(parseInt(h, 16)); }); }

  /* ================= belge: nesne tablosu ================= */
  function Belge(u8) {
    this.u8 = u8; this.s = latin1(u8); this.nesne = {}; this.kuyruk = []; this.akisOnbellek = {};
    var s = this.s, re = /(?:^|[\x00\t\n\f\r ])(\d{1,9})[\x00\t\n\f\r ]+(\d{1,5})[\x00\t\n\f\r ]+obj(?![A-Za-z0-9])/g, m;
    while ((m = re.exec(s))) {
      var no = +m[1], ok = new Okur(s, re.lastIndex), v = ok.deger();
      var kayit = { no: no, nesil: +m[2], v: v, yer: m.index };
      ok.atla();
      if (s.substr(ok.i, 6) === 'stream' && v && typeof v === 'object' && !Array.isArray(v)) {
        var b = ok.i + 6; if (s.charAt(b) === '\r') b++; if (s.charAt(b) === '\n') b++;
        var son = s.indexOf('endstream', b); if (son < 0) son = s.length;
        kayit.akis = { bas: b, son: son };
        re.lastIndex = son;
      } else re.lastIndex = Math.max(re.lastIndex, ok.i - 1);
      this.nesne[no] = kayit;
    }
    // kuyruk sözlükleri (trailer) ve çapraz başvuru akışlarının sözlükleri: Root, Encrypt, Info
    var rt = /trailer[\x00\t\n\f\r ]*<</g, t;
    while ((t = rt.exec(s))) { var d = new Okur(s, t.index + 7).deger(); if (d && typeof d === 'object') this.kuyruk.push(d); }
    for (var k in this.nesne) { var x = this.nesne[k].v; if (x && x.Type === '/XRef') this.kuyruk.push(x); }
  }
  Belge.prototype.coz = function (v, derin) {   // dolaylı başvuruyu çöz
    var n = 0;
    while (v && typeof v === 'object' && v.r != null && n++ < 20) { var k = this.nesne[v.r]; v = k ? k.v : null; }
    return v;
  };
  Belge.prototype.kayit = function (v) { return v && typeof v === 'object' && v.r != null ? this.nesne[v.r] || null : null; };
  // akışın çözülmüş baytları (kayit: nesne tablosundaki kayıt)
  Belge.prototype.akis = function (kayit) {
    if (!kayit || !kayit.akis) return new Uint8Array(0);
    if (this.akisOnbellek[kayit.no]) return this.akisOnbellek[kayit.no];
    var d = kayit.v, a = kayit.akis, uz = this.coz(d.Length), son = a.son, s = this.s;
    if (typeof uz === 'number' && uz >= 0 && a.bas + uz <= s.length && /^[\r\n]*endstream/.test(s.substr(a.bas + uz, 12))) son = a.bas + uz;
    else { while (son > a.bas && (s.charAt(son - 1) === '\n' || s.charAt(son - 1) === '\r')) son--; }
    var veri = this.u8.subarray(a.bas, son), F = this.coz(d.Filter), parm = this.coz(d.DecodeParms), B = this;
    F = F == null ? [] : Array.isArray(F) ? F : [F]; parm = parm == null ? [] : Array.isArray(parm) ? parm : [parm];
    // korumalı PDF: akış önce çözülür (çapraz başvuru akışı ve kendi şifre süzgecini taşıyan akış hariç)
    if (this.sifre && d.Type !== '/XRef' && !F.some(function (x) { return B.coz(x) === '/Crypt'; })) veri = this.sifre.akis(kayit.no, kayit.nesil, veri);
    for (var i = 0; i < F.length; i++) {
      var f = this.coz(F[i]), pr = this.coz(parm[i]) || {};
      if (f === '/Crypt') continue;
      if (f === '/FlateDecode' || f === '/Fl') veri = ongoru(flate(veri), pr, this);
      else if (f === '/ASCII85Decode' || f === '/A85') veri = ascii85(veri);
      else if (f === '/ASCIIHexDecode' || f === '/AHx') veri = asciiHex(veri);
      else if (f === '/RunLengthDecode' || f === '/RL') veri = runLength(veri);
      else { veri = new Uint8Array(0); break; }   // resim süzgeçleri (DCT, JPX, CCITT, JBIG2), LZW: yazı için gerekmez
    }
    if (veri.length < 4e6) this.akisOnbellek[kayit.no] = veri;
    return veri;
  };
  function flate(u8) {
    try { return X.inflateRawJS(u8.length > 2 && (u8[0] & 15) === 8 ? u8.subarray(2) : u8, u8.length * 5); } catch (e) { return new Uint8Array(0); }
  }
  function ongoru(u8, pr, B) {   // PNG öngörücüsü (Predictor ≥ 10); TIFF (2) yazı akışlarında kullanılmaz
    var p = B.coz(pr.Predictor) || 1; if (p < 10) return u8;
    var renk = B.coz(pr.Colors) || 1, bit = B.coz(pr.BitsPerComponent) || 8, sut = B.coz(pr.Columns) || 1;
    var bpp = Math.max(1, Math.ceil(renk * bit / 8)), sat = Math.ceil(renk * bit * sut / 8), n = Math.floor(u8.length / (sat + 1));
    var o = new Uint8Array(n * sat), on = new Uint8Array(sat);
    for (var r = 0; r < n; r++) {
      var t = u8[r * (sat + 1)], g = u8.subarray(r * (sat + 1) + 1, (r + 1) * (sat + 1)), c = o.subarray(r * sat, (r + 1) * sat);
      for (var i = 0; i < sat; i++) {
        var sol = i >= bpp ? c[i - bpp] : 0, ust = on[i], capraz = i >= bpp ? on[i - bpp] : 0, x = g[i];
        if (t === 1) x += sol; else if (t === 2) x += ust; else if (t === 3) x += (sol + ust) >> 1;
        else if (t === 4) { var pa = Math.abs(ust - capraz), pb = Math.abs(sol - capraz), pc = Math.abs(sol + ust - 2 * capraz); x += pa <= pb && pa <= pc ? sol : pb <= pc ? ust : capraz; }
        c[i] = x & 255;
      }
      on = c;
    }
    return o;
  }
  function ascii85(u8) {
    var o = [], t = 0, n = 0, i = 0, c;
    for (; i < u8.length; i++) {
      c = u8[i];
      if (c === 126) break;   // ~>
      if (c <= 32) continue;
      if (c === 122 && !n) { o.push(0, 0, 0, 0); continue; }
      if (c < 33 || c > 117) continue;
      t = t * 85 + (c - 33); n++;
      if (n === 5) { o.push((t >>> 24) & 255, (t >>> 16) & 255, (t >>> 8) & 255, t & 255); t = 0; n = 0; }
    }
    if (n > 1) { for (var k = n; k < 5; k++) t = t * 85 + 84; var b = [(t >>> 24) & 255, (t >>> 16) & 255, (t >>> 8) & 255]; for (k = 0; k < n - 1; k++) o.push(b[k]); }
    return new Uint8Array(o);
  }
  function asciiHex(u8) { var h = latin1(u8).split('>')[0].replace(/[^0-9a-fA-F]/g, ''), o = new Uint8Array(Math.ceil(h.length / 2)); if (h.length % 2) h += '0'; for (var i = 0; i < o.length; i++) o[i] = parseInt(h.substr(i * 2, 2), 16); return o; }
  function runLength(u8) {
    var o = [], i = 0;
    while (i < u8.length) { var n = u8[i++]; if (n === 128) break; if (n < 128) { for (var k = 0; k <= n && i < u8.length; k++) o.push(u8[i++]); } else { var v = u8[i++]; for (var j = 0; j < 257 - n; j++) o.push(v); } }
    return new Uint8Array(o);
  }
  // sıkıştırılmış nesne akışları: içlerindeki nesneler tabloya eklenir (dosyada daha sonra gelen tanım geçerlidir)
  Belge.prototype.nesneAkislari = function () {
    var liste = [], k;
    for (k in this.nesne) if (this.nesne[k].akis && this.nesne[k].v && this.nesne[k].v.Type === '/ObjStm') liste.push(this.nesne[k]);
    liste.sort(function (a, b) { return a.yer - b.yer; });
    for (var i = 0; i < liste.length; i++) {
      var kap = liste[i], n = this.coz(kap.v.N) || 0, ilk = this.coz(kap.v.First) || 0, t = latin1(this.akis(kap));
      var bas = new Okur(t.slice(0, ilk), 0), cift = [];
      for (var j = 0; j < n; j++) { var no = bas.deger(), of = bas.deger(); if (typeof no !== 'number' || typeof of !== 'number') break; cift.push([no, of]); }
      for (j = 0; j < cift.length; j++) {
        var eski = this.nesne[cift[j][0]];
        if (eski && eski.yer > kap.yer) continue;
        var v = new Okur(t, ilk + cift[j][1]).deger();
        if (v !== undefined) this.nesne[cift[j][0]] = { no: cift[j][0], nesil: 0, v: v, yer: kap.yer, ic: true };   // ic: nesne akışının içinden (dizgileri ayrıca şifreli değildir)
      }
    }
  };

  /* ================= yazı tipleri ================= */
  var CP1252 = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';
  var MACROMAN = 'ÄÅÇÉÑÖÜáàâäãåçéèêëíìîïñóòôöõúùûü†°¢£§•¶ß®©™´¨≠ÆØ∞±≤≥¥µ∂∑∏π∫ªºΩæø¿¡¬√ƒ≈∆«»…\u00a0ÀÃÕŒœ–—“”‘’÷◊ÿŸ⁄€‹›ﬁﬂ‡·‚„‰ÂÊÁËÈÍÎÏÌÓÔ\ufffdÒÚÛÙıˆ˜¯˘˙˚¸˝˛ˇ';
  // StandardEncoding: ASCII’den ayrılan kodlar
  var STANDART = { 39: '’', 96: '‘', 161: '¡', 162: '¢', 163: '£', 164: '⁄', 165: '¥', 166: 'ƒ', 167: '§', 168: '¤', 169: "'", 170: '“', 171: '«', 172: '‹', 173: '›', 174: 'ﬁ', 175: 'ﬂ', 177: '–', 178: '†', 179: '‡', 180: '·', 182: '¶', 183: '•',
    184: '‚', 185: '„', 186: '”', 187: '»', 188: '…', 189: '‰', 191: '¿', 193: '`', 194: '´', 195: 'ˆ', 196: '˜', 197: '¯', 198: '˘', 199: '˙', 200: '¨', 202: '˚', 203: '¸', 205: '˝', 206: '˛', 207: 'ˇ', 208: '—', 225: 'Æ', 227: 'ª',
    232: 'Ł', 233: 'Ø', 234: 'Œ', 235: 'º', 241: 'æ', 245: 'ı', 248: 'ł', 249: 'ø', 250: 'œ', 251: 'ß' };
  // harf adları (Adobe Glyph List’in Türkçe ve Batı Avrupa yazılarında geçen bölümü)
  var HARF_ADI = (function () {
    var H = {}, i;
    var l1 = ('nbspace exclamdown cent sterling currency yen brokenbar section dieresis copyright ordfeminine guillemotleft logicalnot sfthyphen registered macron degree plusminus twosuperior threesuperior acute mu paragraph periodcentered ' +
      'cedilla onesuperior ordmasculine guillemotright onequarter onehalf threequarters questiondown Agrave Aacute Acircumflex Atilde Adieresis Aring AE Ccedilla Egrave Eacute Ecircumflex Edieresis Igrave Iacute Icircumflex Idieresis Eth Ntilde ' +
      'Ograve Oacute Ocircumflex Otilde Odieresis multiply Oslash Ugrave Uacute Ucircumflex Udieresis Yacute Thorn germandbls agrave aacute acircumflex atilde adieresis aring ae ccedilla egrave eacute ecircumflex edieresis igrave iacute ' +
      'icircumflex idieresis eth ntilde ograve oacute ocircumflex otilde odieresis divide oslash ugrave uacute ucircumflex udieresis yacute thorn ydieresis').split(' ');
    for (i = 0; i < l1.length; i++) H[l1[i]] = String.fromCharCode(0xA0 + i);
    var as = ('space exclam quotedbl numbersign dollar percent ampersand quotesingle parenleft parenright asterisk plus comma hyphen period slash zero one two three four five six seven eight nine colon semicolon less equal greater question at').split(' ');
    for (i = 0; i < as.length; i++) H[as[i]] = String.fromCharCode(32 + i);
    var ek = { bracketleft: '[', backslash: '\\', bracketright: ']', asciicircum: '^', underscore: '_', grave: '`', braceleft: '{', bar: '|', braceright: '}', asciitilde: '~', nonbreakingspace: '\u00a0', softhyphen: '\u00ad', minus: '−',
      Gbreve: 'Ğ', gbreve: 'ğ', Idotaccent: 'İ', Idot: 'İ', dotlessi: 'ı', Scedilla: 'Ş', scedilla: 'ş', Scommaaccent: 'Ș', scommaaccent: 'ș', OE: 'Œ', oe: 'œ', Scaron: 'Š', scaron: 'š', Ydieresis: 'Ÿ', Zcaron: 'Ž', zcaron: 'ž', Lslash: 'Ł', lslash: 'ł',
      florin: 'ƒ', circumflex: 'ˆ', caron: 'ˇ', breve: '˘', dotaccent: '˙', ring: '˚', ogonek: '˛', tilde: '˜', hungarumlaut: '˝', endash: '–', emdash: '—', quoteleft: '‘', quoteright: '’', quotesinglbase: '‚', quotedblleft: '“', quotedblright: '”',
      quotedblbase: '„', dagger: '†', daggerdbl: '‡', bullet: '•', ellipsis: '…', perthousand: '‰', guilsinglleft: '‹', guilsinglright: '›', fraction: '⁄', Euro: '€', trademark: '™', fi: 'fi', fl: 'fl', ff: 'ff', ffi: 'ffi', ffl: 'ffl',
      lessequal: '≤', greaterequal: '≥', notequal: '≠', infinity: '∞', Delta: '∆', Omega: 'Ω', pi: 'π', summation: '∑', radical: '√', approxequal: '≈', partialdiff: '∂', lozenge: '◊', arrowright: '→', arrowleft: '←', arrowup: '↑', arrowdown: '↓',
      alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', mu1: 'µ', periodcentered: '·', middot: '·', cdot: '·', dotmath: '·', quotereversed: '‛', Amacron: 'Ā', amacron: 'ā', Imacron: 'Ī', imacron: 'ī', Umacron: 'Ū', umacron: 'ū',
      Acircumflex: 'Â', acircumflex: 'â', Icircumflex: 'Î', icircumflex: 'î', Ucircumflex: 'Û', ucircumflex: 'û', lira: '₺', uni20BA: '₺' };
    for (var k in ek) H[k] = ek[k];
    return H;
  })();
  function harfAdi(ad) {
    if (HARF_ADI[ad] != null) return HARF_ADI[ad];
    if (/^[A-Za-z]$/.test(ad)) return ad;
    var m = /^uni([0-9A-Fa-f]{4})+$/.test(ad) ? ad.slice(3).match(/.{4}/g) : (m = /^u([0-9A-Fa-f]{4,6})$/.exec(ad)) ? [m[1]] : null;
    if (m) return m.map(function (h) { var c = parseInt(h, 16); return c > 0xFFFF ? String.fromCodePoint(c) : String.fromCharCode(c); }).join('');
    var nokta = ad.indexOf('.'); if (nokta > 0) return harfAdi(ad.slice(0, nokta));   // "a.sc", "one.oldstyle"
    return null;
  }
  // WinAnsi’de Türkçede kullanılmayan altı harfin yerinde Türkçe harfler durur (Windows-1254): eşlemi olmayan eski belgeler için
  var TR1254 = { 'Ð': 'Ğ', 'Ý': 'İ', 'Þ': 'Ş', 'ð': 'ğ', 'ý': 'ı', 'þ': 'ş' };
  function hex16(h) { var s = ''; for (var i = 0; i + 4 <= h.length; i += 4) s += String.fromCharCode(parseInt(h.substr(i, 4), 16)); if (!s && h.length === 2) s = String.fromCharCode(parseInt(h, 16)); return s; }
  function cmapOku(t) {
    var map = {}, uz = 0, m, re = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]*)>/g, p;
    var blok = /beginbfchar([\s\S]*?)endbfchar/g;
    while ((m = blok.exec(t))) { re.lastIndex = 0; while ((p = re.exec(m[1]))) { map[parseInt(p[1], 16)] = hex16(p[2]); uz = Math.max(uz, p[1].length >> 1); } }
    var aralik = /beginbfrange([\s\S]*?)endbfrange/g, re3 = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(?:<([0-9a-fA-F]*)>|\[([^\]]*)\])/g, q;
    while ((m = aralik.exec(t))) {
      re3.lastIndex = 0;
      while ((q = re3.exec(m[1]))) {
        var lo = parseInt(q[1], 16), hi = parseInt(q[2], 16); uz = Math.max(uz, q[1].length >> 1);
        if (q[3] != null) { var taban = hex16(q[3]), on = taban.slice(0, -1), son = taban.charCodeAt(taban.length - 1) || 0; for (var c = lo; c <= hi && c - lo < 65536; c++) map[c] = on + String.fromCharCode(son + (c - lo)); }
        else { var dizi = q[4].match(/<[0-9a-fA-F]*>/g) || []; for (var c2 = lo; c2 <= hi && c2 - lo < dizi.length; c2++) map[c2] = hex16(dizi[c2 - lo].slice(1, -1)); }
      }
    }
    var cs = /begincodespacerange\s*<([0-9a-fA-F]+)>/.exec(t);
    return { map: map, uz: cs ? cs[1].length >> 1 : uz || 1 };
  }
  function yaziTipi(B, v) {
    var d = B.coz(v) || {}, F = { cift: false, tu: null, kod: null, w: null, dw: 0, kalin: false, tip3: d.Subtype === '/Type3', olcek: 0.001 };
    var ad = String(B.coz(d.BaseFont) || '').replace(/^\/[A-Z]{6}\+/, '/'), ft = B.coz(d.FontDescriptor);
    var tuK = B.kayit(d.ToUnicode);
    if (tuK && tuK.akis) F.tu = cmapOku(latin1(B.akis(tuK)));
    if (d.Subtype === '/Type0') {
      F.cift = true;
      var alt = B.coz((B.coz(d.DescendantFonts) || [])[0]) || {};
      ft = B.coz(alt.FontDescriptor) || ft; ad = String(B.coz(alt.BaseFont) || ad).replace(/^\/[A-Z]{6}\+/, '/');
      var kodlama = d.Encoding, kk = B.kayit(kodlama);
      if (kk && kk.akis) { var cs = /begincodespacerange\s*<([0-9a-fA-F]+)>/.exec(latin1(B.akis(kk))); if (cs && cs[1].length === 2) F.cift = false; }
      F.dw = B.coz(alt.DW); if (typeof F.dw !== 'number') F.dw = 1000;
      var W = B.coz(alt.W) || [], w = {}, i = 0;
      while (i < W.length) {
        var c = B.coz(W[i]), sonra = B.coz(W[i + 1]);
        if (Array.isArray(sonra)) { for (var j = 0; j < sonra.length; j++) w[c + j] = B.coz(sonra[j]); i += 2; }
        else { var gen = B.coz(W[i + 2]); for (var x = c; x <= sonra && x - c < 65536; x++) w[x] = gen; i += 3; }
      }
      F.w = w;
    } else {
      var ilk = B.coz(d.FirstChar) || 0, G = B.coz(d.Widths), w2 = {};
      if (Array.isArray(G)) for (var g = 0; g < G.length; g++) w2[ilk + g] = B.coz(G[g]);
      F.w = w2; F.dw = ft && typeof B.coz(ft.MissingWidth) === 'number' ? B.coz(ft.MissingWidth) : 0;
      if (F.tip3) { var fm = B.coz(d.FontMatrix); if (Array.isArray(fm) && fm[0]) F.olcek = Math.abs(fm[0]); }
      // kodlama: taban tablo + Differences
      var E = B.coz(d.Encoding), taban = typeof E === 'string' ? E : E && B.coz(E.BaseEncoding), simgesel = ft && (B.coz(ft.Flags) & 4) && !(B.coz(ft.Flags) & 32);
      var kod = new Array(256), n;
      for (n = 0; n < 256; n++) kod[n] = n < 128 || n >= 160 ? String.fromCharCode(n) : CP1252.charAt(n - 128);
      if (taban === '/MacRomanEncoding') { for (n = 128; n < 256; n++) kod[n] = MACROMAN.charAt(n - 128); }
      else if (taban === '/StandardEncoding' || (!taban && d.Subtype === '/Type1' && !simgesel && !/Symbol|ZapfDingbats/.test(ad))) { for (var sk in STANDART) kod[sk] = STANDART[sk]; }
      var fark = {};
      if (E && typeof E === 'object') {
        var D = B.coz(E.Differences) || [], yer = 0;
        for (n = 0; n < D.length; n++) { var el = B.coz(D[n]); if (typeof el === 'number') yer = el; else if (typeof el === 'string') { var u = harfAdi(el.slice(1)); if (u != null) { kod[yer] = u; fark[yer] = 1; } yer++; } }
      }
      if (!F.tu) for (n = 128; n < 256; n++) if (!fark[n] && TR1254[kod[n]]) kod[n] = TR1254[kod[n]];
      F.kod = kod;
    }
    F.kalin = /Bold|Black|Heavy|Semibold|SemiBold|Demi/i.test(ad) || !!(ft && ((B.coz(ft.FontWeight) || 0) >= 600 || (B.coz(ft.Flags) & 262144)));
    F.adsiz = !Object.keys(F.w).length && !F.cift;   // gömülmemiş standart yazı tipi: genişlikler yaklaşık
    return F;
  }
  function harfGenisligi(F, kod, uni) {
    var w = F.w[kod];
    if (typeof w === 'number') return w;
    if (F.cift || !F.adsiz) return F.dw || (F.cift ? 1000 : 500);
    if (!uni) return 500;   // Helvetica’ya yakın yaklaşık değerler
    return /[il.,;:'|!İı ]/.test(uni) ? 278 : /[mwMW@%]/.test(uni) ? 860 : /[A-ZÇĞÖŞÜ]/.test(uni) ? 680 : /[fjrt()\[\]\-]/.test(uni) ? 330 : 540;
  }

  /* ================= içerik akışı ================= */
  var BS = (function () { var a = new Uint8Array(256); [0, 9, 10, 12, 13, 32].forEach(function (c) { a[c] = 1; }); return a; })();
  var AY = (function () { var a = new Uint8Array(256); [0, 9, 10, 12, 13, 32, 40, 41, 60, 62, 91, 93, 123, 125, 47, 37].forEach(function (c) { a[c] = 1; }); return a; })();
  // içerik akışını yorumlar; S: sayfanın toplayıcısı { parca, cizgi, resim, ... }
  function yorumla(B, u8, kaynak, ctm, S, derin) {
    var n = u8.length, i = 0, yigin = [], gs = [], yol = [], bas = null, cur = null;
    var T = { tm: [1, 0, 0, 1, 0, 0], tlm: [1, 0, 0, 1, 0, 0], tc: 0, tw: 0, th: 1, tl: 0, f: null, fs: 1, ts: 0, tr: 0 };
    var fontlar = B.coz(B.coz(kaynak) && B.coz(kaynak).Font) || {}, xnesne = B.coz(B.coz(kaynak) && B.coz(kaynak).XObject) || {}, fo = S.fontOnbellek;
    var yerelFont = {};
    function font(ad) {
      if (yerelFont[ad] !== undefined) return yerelFont[ad];
      var v = fontlar[ad.slice(1)], anahtar = v && v.r != null ? 'r' + v.r : null, F;
      if (anahtar && fo[anahtar]) F = fo[anahtar];
      else { F = v == null ? null : yaziTipi(B, v); if (anahtar) fo[anahtar] = F; }
      yerelFont[ad] = F;
      return F;
    }
    function nokta(x, y) { return [x * ctm[0] + y * ctm[2] + ctm[4], x * ctm[1] + y * ctm[3] + ctm[5]]; }
    function goster(str) {   // str: bayt dizgisi
      var F = T.f, M = mul(T.tm, ctm), boy = T.fs * Math.sqrt(M[2] * M[2] + M[3] * M[3]), uzun = Math.sqrt(M[0] * M[0] + M[1] * M[1]);
      if (!(boy > 0.2) || !(uzun > 0)) boy = Math.abs(T.fs) || 1;
      var adim = F && F.cift ? 2 : 1, tx = 0, metin = '', basX = 0, k, olcek = F ? F.olcek : 0.001;
      var x0 = M[4] + T.ts * M[2], y0 = M[5] + T.ts * M[3];
      for (k = 0; k + adim <= str.length; k += adim) {
        var kod = adim === 2 ? (str.charCodeAt(k) << 8) | str.charCodeAt(k + 1) : str.charCodeAt(k), uni;
        if (F && F.tu && F.tu.map[kod] != null) uni = F.tu.map[kod];
        else if (F && F.kod && adim === 1) uni = F.kod[kod] || '';
        else if (!F) uni = adim === 1 ? String.fromCharCode(kod) : '';
        else { uni = ''; S.cozulemeyen++; }
        var w = F ? harfGenisligi(F, kod, uni) : 500, ilerle = (w * olcek * T.fs + T.tc + (adim === 1 && kod === 32 ? T.tw : 0)) * T.th;
        if (uni === '\u00a0') uni = ' ';
        if (uni === ' ' || uni === '\t') {   // boşluk: kelime burada biter
          if (metin) { parcaEkle(x0 + basX * M[0], y0 + basX * M[1], x0 + tx * M[0], y0 + tx * M[1], boy, metin, M, F); metin = ''; }
          S.bosluk = true; tx += ilerle; continue;
        }
        if (uni.charCodeAt(0) < 32) uni = '';
        if (uni === '') { tx += ilerle; continue; }
        if (!metin) basX = tx;
        metin += uni; tx += ilerle;
      }
      if (metin) parcaEkle(x0 + basX * M[0], y0 + basX * M[1], x0 + tx * M[0], y0 + tx * M[1], boy, metin, M, F);
      T.tm = mul([1, 0, 0, 1, tx, 0], T.tm);
    }
    function parcaEkle(xa, ya, xb, yb, boy, metin, M, F) {
      var dx = xb - xa, dy = yb - ya, u = Math.sqrt(M[0] * M[0] + M[1] * M[1]) || 1, yx = M[0] / u, yy = M[1] / u;
      var yon = Math.abs(yx) >= Math.abs(yy) ? (yx > 0 ? 0 : 2) : (yy > 0 ? 1 : 3);
      S.yonSay[yon] += metin.length; S.harf += metin.length;
      S.ham.push({ xa: xa, ya: ya, xb: xa + dx, yb: ya + dy, b: boy, t: metin, k: !!(F && F.kalin) || T.tr === 2, yon: yon, egik: Math.min(Math.abs(yx), Math.abs(yy)) > 0.12, bo: S.bosluk });
      S.bosluk = false;
    }
    function cizgi(a, b) {
      var p = nokta(a[0], a[1]), q = nokta(b[0], b[1]);
      if (Math.abs(p[1] - q[1]) < 0.9 && Math.abs(p[0] - q[0]) > 4) S.cizgi.push([0, (p[1] + q[1]) / 2, Math.min(p[0], q[0]), Math.max(p[0], q[0])]);
      else if (Math.abs(p[0] - q[0]) < 0.9 && Math.abs(p[1] - q[1]) > 4) S.cizgi.push([1, (p[0] + q[0]) / 2, Math.min(p[1], q[1]), Math.max(p[1], q[1])]);
    }
    function boya(ciz, doldur) {
      for (var a = 0; a < yol.length; a++) {
        var y = yol[a];
        if (y.d) {   // dikdörtgen: [x, y, w, h]
          var p = nokta(y.d[0], y.d[1]), q = nokta(y.d[0] + y.d[2], y.d[1] + y.d[3]), gen = Math.abs(p[0] - q[0]), yuk = Math.abs(p[1] - q[1]);
          if (doldur && (gen <= 3.2 || yuk <= 3.2)) {   // ince dolu dikdörtgen = çizgi
            if (yuk <= 3.2 && gen > 4) S.cizgi.push([0, (p[1] + q[1]) / 2, Math.min(p[0], q[0]), Math.max(p[0], q[0])]);
            else if (gen <= 3.2 && yuk > 4) S.cizgi.push([1, (p[0] + q[0]) / 2, Math.min(p[1], q[1]), Math.max(p[1], q[1])]);
          } else if (ciz) {
            var k = [[y.d[0], y.d[1]], [y.d[0] + y.d[2], y.d[1]], [y.d[0] + y.d[2], y.d[1] + y.d[3]], [y.d[0], y.d[1] + y.d[3]]];
            for (var e = 0; e < 4; e++) cizgi(k[e], k[(e + 1) % 4]);
          }
        } else if (y.n.length >= 2) {
          var N = y.n;
          if (doldur && !ciz && N.length >= 4 && N.length <= 6) {   // dolu ince dörtgen (kalın kenarlık böyle çizilir)
            var xs = [], ys = [];
            for (var t = 0; t < N.length; t++) { var z = nokta(N[t][0], N[t][1]); xs.push(z[0]); ys.push(z[1]); }
            var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
            if (y1 - y0 <= 3.2 && x1 - x0 > 4) S.cizgi.push([0, (y0 + y1) / 2, x0, x1]);
            else if (x1 - x0 <= 3.2 && y1 - y0 > 4) S.cizgi.push([1, (x0 + x1) / 2, y0, y1]);
          } else if (ciz) { for (var s = 0; s + 1 < N.length; s++) cizgi(N[s], N[s + 1]); }
        }
      }
      yol = []; bas = cur = null;
    }
    while (i < n) {
      var c = u8[i];
      if (BS[c]) { i++; continue; }
      if (c === 37) { while (i < n && u8[i] !== 10 && u8[i] !== 13) i++; continue; }
      if (c === 40) {   // ( dizgi )
        var o = '', dr = 1, j = i + 1;
        while (j < n) {
          var ch = u8[j];
          if (ch === 92) {
            var nx = u8[j + 1];
            if (nx >= 48 && nx <= 55) { var v8 = nx - 48, uz = 1; while (uz < 3 && u8[j + 1 + uz] >= 48 && u8[j + 1 + uz] <= 55) { v8 = v8 * 8 + u8[j + 1 + uz] - 48; uz++; } o += String.fromCharCode(v8 & 255); j += 1 + uz; continue; }
            if (nx === 13) { j += u8[j + 2] === 10 ? 3 : 2; continue; }
            if (nx === 10) { j += 2; continue; }
            o += nx === 110 ? '\n' : nx === 114 ? '\r' : nx === 116 ? '\t' : nx === 98 ? '\b' : nx === 102 ? '\f' : String.fromCharCode(nx); j += 2; continue;
          }
          if (ch === 40) dr++; else if (ch === 41) { dr--; if (!dr) break; }
          o += String.fromCharCode(ch); j++;
        }
        yigin.push({ s: o }); i = j + 1; continue;
      }
      if (c === 60) {
        if (u8[i + 1] === 60) {   // << satır içi sözlük >> (BDC, satır içi resim): atla
          var dd = 1; i += 2;
          while (i < n && dd) { if (u8[i] === 60 && u8[i + 1] === 60) { dd++; i += 2; } else if (u8[i] === 62 && u8[i + 1] === 62) { dd--; i += 2; } else if (u8[i] === 40) { var pd = 1; i++; while (i < n && pd) { if (u8[i] === 92) i++; else if (u8[i] === 40) pd++; else if (u8[i] === 41) pd--; i++; } } else i++; }
          yigin.push(null); continue;
        }
        var hs = '', yarim = -1; i++;
        while (i < n && u8[i] !== 62) { var hc = u8[i], hv = hc >= 48 && hc <= 57 ? hc - 48 : hc >= 65 && hc <= 70 ? hc - 55 : hc >= 97 && hc <= 102 ? hc - 87 : -1; if (hv >= 0) { if (yarim < 0) yarim = hv; else { hs += String.fromCharCode(yarim * 16 + hv); yarim = -1; } } i++; }
        if (yarim >= 0) hs += String.fromCharCode(yarim * 16);
        yigin.push({ s: hs }); i++; continue;
      }
      if (c === 91) { yigin.push('['); i++; continue; }
      if (c === 93) { var dz = [], el; while (yigin.length && (el = yigin.pop()) !== '[') dz.push(el); dz.reverse(); yigin.push({ a: dz }); i++; continue; }
      if (c === 47) { var a0 = i++; while (i < n && !AY[u8[i]]) i++; yigin.push('/' + latin1(u8, a0 + 1, i)); continue; }
      if (c === 62 || c === 41 || c === 123 || c === 125) { i++; continue; }
      var w0 = i; while (i < n && !AY[u8[i]]) i++;
      if (i === w0) { i++; continue; }
      var soz = latin1(u8, w0, i), ilkK = soz.charCodeAt(0);
      if ((ilkK >= 48 && ilkK <= 57) || ilkK === 45 || ilkK === 43 || ilkK === 46) { var sy = parseFloat(soz); if (isNaN(sy)) sy = parseFloat(soz.replace(/^[+-]+/, '-')) || 0; yigin.push(sy); continue; }
      // ---- işleç ----
      var Y = yigin, L = Y.length, g1 = Y[L - 1];
      switch (soz) {
        case 'q': gs.push([ctm, T.tc, T.tw, T.th, T.tl, T.f, T.fs, T.ts, T.tr]); break;
        case 'Q': if (gs.length) { var e0 = gs.pop(); ctm = e0[0]; T.tc = e0[1]; T.tw = e0[2]; T.th = e0[3]; T.tl = e0[4]; T.f = e0[5]; T.fs = e0[6]; T.ts = e0[7]; T.tr = e0[8]; } break;
        case 'cm': if (L >= 6) ctm = mul([Y[L - 6], Y[L - 5], Y[L - 4], Y[L - 3], Y[L - 2], Y[L - 1]], ctm); break;
        case 'BT': T.tm = [1, 0, 0, 1, 0, 0]; T.tlm = T.tm; break;
        case 'Tc': T.tc = +g1 || 0; break;
        case 'Tw': T.tw = +g1 || 0; break;
        case 'Tz': T.th = (+g1 || 100) / 100; break;
        case 'TL': T.tl = +g1 || 0; break;
        case 'Ts': T.ts = +g1 || 0; break;
        case 'Tr': T.tr = +g1 || 0; break;
        case 'Tf': if (typeof Y[L - 2] === 'string') T.f = font(Y[L - 2]); T.fs = +g1 || 1; break;
        case 'Td': if (L >= 2) { T.tlm = mul([1, 0, 0, 1, +Y[L - 2] || 0, +g1 || 0], T.tlm); T.tm = T.tlm; } break;
        case 'TD': if (L >= 2) { T.tl = -(+g1 || 0); T.tlm = mul([1, 0, 0, 1, +Y[L - 2] || 0, +g1 || 0], T.tlm); T.tm = T.tlm; } break;
        case 'Tm': if (L >= 6) { T.tlm = [Y[L - 6], Y[L - 5], Y[L - 4], Y[L - 3], Y[L - 2], Y[L - 1]]; T.tm = T.tlm; } break;
        case 'T*': T.tlm = mul([1, 0, 0, 1, 0, -T.tl], T.tlm); T.tm = T.tlm; break;
        case 'Tj': if (g1 && g1.s != null) goster(g1.s); break;
        case "'": T.tlm = mul([1, 0, 0, 1, 0, -T.tl], T.tlm); T.tm = T.tlm; if (g1 && g1.s != null) goster(g1.s); break;
        case '"': if (L >= 3) { T.tw = +Y[L - 3] || 0; T.tc = +Y[L - 2] || 0; } T.tlm = mul([1, 0, 0, 1, 0, -T.tl], T.tlm); T.tm = T.tlm; if (g1 && g1.s != null) goster(g1.s); break;
        case 'TJ': if (g1 && g1.a) { for (var q2 = 0; q2 < g1.a.length; q2++) { var pe = g1.a[q2]; if (typeof pe === 'number') T.tm = mul([1, 0, 0, 1, -pe / 1000 * T.fs * T.th, 0], T.tm); else if (pe && pe.s != null) goster(pe.s); } } break;
        case 'm': if (L >= 2) { bas = cur = [Y[L - 2], g1]; yol.push({ n: [cur] }); } break;
        case 'l': if (L >= 2 && yol.length && yol[yol.length - 1].n) { cur = [Y[L - 2], g1]; yol[yol.length - 1].n.push(cur); } break;
        case 'c': case 'v': case 'y': if (L >= 2) { cur = [Y[L - 2], g1]; if (yol.length && yol[yol.length - 1].n) yol[yol.length - 1].egri = 1; yol.push({ n: [cur] }); } break;
        case 'h': if (bas && yol.length && yol[yol.length - 1].n) yol[yol.length - 1].n.push(bas); break;
        case 're': if (L >= 4) yol.push({ d: [Y[L - 4], Y[L - 3], Y[L - 2], g1] }); break;
        case 'S': boya(true, false); break;
        case 's': if (bas && yol.length && yol[yol.length - 1].n) yol[yol.length - 1].n.push(bas); boya(true, false); break;
        case 'f': case 'F': case 'f*': boya(false, true); break;
        case 'B': case 'B*': case 'b': case 'b*': boya(true, true); break;
        case 'n': yol = []; bas = cur = null; break;
        case 'Do':
          if (typeof g1 === 'string') {
            var xk = B.kayit(xnesne[g1.slice(1)]), xv = xk && xk.v;
            if (xv && xv.Subtype === '/Form' && derin < 8 && !S.acik[xk.no]) {
              var fm = B.coz(xv.Matrix), ic = Array.isArray(fm) && fm.length === 6 ? mul(fm.map(function (z) { return +B.coz(z) || 0; }), ctm) : ctm;
              S.acik[xk.no] = 1;
              yorumla(B, B.akis(xk), xv.Resources != null ? xv.Resources : kaynak, ic, S, derin + 1);
              S.acik[xk.no] = 0;
            } else if (xv && xv.Subtype === '/Image') {
              S.resim++;
              var ra = nokta(0, 0), rb = nokta(1, 1);
              if (Math.abs(ra[0] - rb[0]) * Math.abs(ra[1] - rb[1]) > 0.5 * S.w * S.h) S.buyukResim++;
            }
          }
          break;
        case 'BI': {   // satır içi resim: ID … EI arası ikili veri
          var id = i; while (id < n - 1 && !(u8[id] === 73 && u8[id + 1] === 68 && BS[u8[id + 2]] && (id === 0 || BS[u8[id - 1]]))) id++;
          var ei = id + 2; while (ei < n - 1 && !(u8[ei] === 69 && u8[ei + 1] === 73 && BS[u8[ei - 1]] && (ei + 2 >= n || BS[u8[ei + 2]]))) ei++;
          i = Math.min(n, ei + 2); S.resim++; break;
        }
      }
      yigin.length = 0;
    }
  }

  /* ================= sayfalar ================= */
  function sayfalar(B) {
    var kok = null, i;
    for (i = B.kuyruk.length - 1; i >= 0 && !kok; i--) { var k = B.coz(B.kuyruk[i].Root); if (k && typeof k === 'object') kok = k; }
    if (!kok) for (var n in B.nesne) { var v = B.nesne[n].v; if (v && v.Type === '/Catalog') kok = v; }
    var liste = [], gorulen = {};
    function gez(v, miras, derin) {
      var d = B.coz(v);
      if (!d || typeof d !== 'object' || derin > 40) return;
      if (v && v.r != null) { if (gorulen[v.r]) return; gorulen[v.r] = 1; }
      var m = { Resources: d.Resources != null ? d.Resources : miras.Resources, MediaBox: d.MediaBox != null ? d.MediaBox : miras.MediaBox, CropBox: d.CropBox != null ? d.CropBox : miras.CropBox, Rotate: d.Rotate != null ? d.Rotate : miras.Rotate };
      var cocuk = B.coz(d.Kids);
      if (Array.isArray(cocuk) && d.Type !== '/Page') { for (var c = 0; c < cocuk.length; c++) gez(cocuk[c], m, derin + 1); return; }
      if (d.Type === '/Page' || d.Contents != null) liste.push({ d: d, m: m });
    }
    if (kok) gez(kok.Pages, {}, 0);
    if (!liste.length) {   // sayfa ağacı okunamadı: sayfa nesnelerini dosyadaki sırayla al
      var hepsi = [];
      for (var q in B.nesne) if (B.nesne[q].v && B.nesne[q].v.Type === '/Page') hepsi.push(B.nesne[q]);
      hepsi.sort(function (a, b) { return a.yer - b.yer; });
      hepsi.forEach(function (x) { liste.push({ d: x.v, m: { Resources: x.v.Resources, MediaBox: x.v.MediaBox, CropBox: x.v.CropBox, Rotate: x.v.Rotate } }); });
    }
    return liste;
  }
  function sayfaOku(B, pg, no, fontOnbellek) {
    var kutu = B.coz(pg.m.CropBox) || B.coz(pg.m.MediaBox) || [0, 0, 595, 842];
    kutu = kutu.map(function (z) { return +B.coz(z) || 0; });
    var x0 = Math.min(kutu[0], kutu[2]), x1 = Math.max(kutu[0], kutu[2]), y0 = Math.min(kutu[1], kutu[3]), y1 = Math.max(kutu[1], kutu[3]);
    var don = ((Math.round((+B.coz(pg.m.Rotate) || 0) / 90) % 4) + 4) % 4, W = x1 - x0, H = y1 - y0;
    var V = don === 0 ? [1, 0, 0, -1, -x0, y1] : don === 1 ? [0, 1, 1, 0, -y0, -x0] : don === 2 ? [-1, 0, 0, 1, x1, -y0] : [0, -1, -1, 0, y1, x1];
    var S = { w: don % 2 ? H : W, h: don % 2 ? W : H, ham: [], cizgi: [], resim: 0, buyukResim: 0, cozulemeyen: 0, harf: 0, yonSay: [0, 0, 0, 0], fontOnbellek: fontOnbellek, acik: {} };
    var ic = B.coz(pg.d.Contents), parcalar = [];
    if (Array.isArray(ic)) ic.forEach(function (r) { var k = B.kayit(r); if (k) parcalar.push(B.akis(k)); });
    else { var tek = B.kayit(pg.d.Contents); if (tek) parcalar.push(B.akis(tek)); }
    var top = 0; parcalar.forEach(function (p) { top += p.length + 1; });
    var hepsi = new Uint8Array(top), o = 0;
    parcalar.forEach(function (p) { hepsi.set(p, o); o += p.length; hepsi[o++] = 10; });
    try { yorumla(B, hepsi, pg.m.Resources, V, S, 0); } catch (e) { S.hata = e && e.message; }
    // içeriği döndürülmüş sayfa (Rotate yazılmamış): baskın yazı yönü yataya getirilir
    var bask = 0; for (var q = 1; q < 4; q++) if (S.yonSay[q] > S.yonSay[bask]) bask = q;
    var cev = function (x, y) { return bask === 0 ? [x, y] : bask === 1 ? [y, S.w - x] : bask === 2 ? [S.w - x, S.h - y] : [S.h - y, x]; };
    var w = bask % 2 ? S.h : S.w, h = bask % 2 ? S.w : S.h, parca = [], diger = 0;
    S.ham.forEach(function (p) {
      if (p.yon !== bask || p.egik) { diger += p.t.length; return; }   // dikey ya da eğik yazı (filigran, yan başlık)
      var a = cev(p.xa, p.ya), b = cev(p.xb, p.yb);
      parca.push({ x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), y: (a[1] + b[1]) / 2, b: p.b, t: p.t, k: p.k, bo: p.bo });
    });
    var yatay = [], dikey = [];
    S.cizgi.forEach(function (c) {
      var a = c[0] === 0 ? cev(c[2], c[1]) : cev(c[1], c[2]), b = c[0] === 0 ? cev(c[3], c[1]) : cev(c[1], c[3]);
      if (Math.abs(a[1] - b[1]) < 1) yatay.push({ y: (a[1] + b[1]) / 2, x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]) });
      else dikey.push({ x: (a[0] + b[0]) / 2, y0: Math.min(a[1], b[1]), y1: Math.max(a[1], b[1]) });
    });
    return { n: no, w: w, h: h, parca: birlestir(parca, dikey), yatay: yatay, dikey: dikey, resim: S.resim, buyukResim: S.buyukResim, diger: diger, cozulemeyen: S.cozulemeyen, harf: S.harf };
  }
  /* Aynı tabandaki bitişik parçalar tek parçada toplanır (harf harf ya da kelime kelime yazan üreticiler). Kelime aralığından geniş boşluk ve
   * dikey bir çizgi (tablo kenarlığı) parçayı böler: komşu hücrelerin yazıları birbirine karışmaz. Kalın görünsün diye aynı yere iki kez
   * yazılan yazı bir kez alınır. Kalın yazı ile kalın olmayan ayrı parçalarda kalır (madde başlıkları kalın yazılır). */
  function birlestir(P0, dikey) {
    var L = P0.slice().sort(function (a, b) { return a.y - b.y; }), o = [], i = 0;
    var arada = function (xa, xb, y) { for (var d = 0; d < dikey.length; d++) { var c = dikey[d]; if (c.x > xa - 0.5 && c.x < xb + 0.5 && c.y0 - 1 <= y && c.y1 + 1 >= y) return true; } return false; };
    while (i < L.length) {
      var j = i + 1, taban = L[i].y, bb = L[i].b;
      while (j < L.length && L[j].y - taban <= Math.min(bb, L[j].b) * 0.22) j++;
      var G = L.slice(i, j).sort(function (a, b) { return a.x0 - b.x0 || a.x1 - b.x1; }), son = null;
      for (var k = 0; k < G.length; k++) {
        var p = G[k];
        if (son) {
          var ort = Math.min(son.x1, p.x1) - Math.max(son.x0, p.x0), b2 = Math.max(son.b, p.b), ara = p.x0 - son.x1;
          if (ort > 0.5 * (p.x1 - p.x0) && son.t.slice(-p.t.length) === p.t) continue;   // üst üste ikinci yazım
          if (son.k === p.k && Math.abs(son.b - p.b) <= b2 * 0.25 && ara > -b2 * 0.5 && ara < b2 * 0.42 && !arada(son.x1, p.x0, p.y - p.b * 0.3)) {
            son.t += (p.bo || ara > b2 * 0.19 ? ' ' : '') + p.t; son.x1 = Math.max(son.x1, p.x1); continue;
          }
        }
        son = { x0: p.x0, x1: p.x1, y: p.y, b: p.b, t: p.t, k: p.k, bo: !!p.bo }; o.push(son);
      }
      i = j;
    }
    return o;
  }
  function belgeDizgisi(v) {   // Info sözlüğündeki dizgi: UTF-16BE (FE FF ile başlar) ya da PDFDocEncoding
    if (!v || v.s == null) return '';
    var s = v.s;
    if (s.charCodeAt(0) === 0xFE && s.charCodeAt(1) === 0xFF) { var o = ''; for (var i = 2; i + 1 < s.length; i += 2) o += String.fromCharCode((s.charCodeAt(i) << 8) | s.charCodeAt(i + 1)); return o.trim(); }
    return s.replace(/[\x00-\x1f]/g, '').trim();
  }

  /** PDF’i okur. o.ilerleme(sayfa, toplam): her sayfadan sonra. Sayfalar arasında denetim sayfaya bırakılır (uzun belgede ekran donmaz). */
  P.oku = function (buf, o) {
    o = o || {};
    return new Promise(function (res, rej) {
      var u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
      if (latin1(u8, 0, Math.min(1024, u8.length)).indexOf('%PDF-') < 0) return rej(hata('PDF_DEGIL', 'Dosya bir PDF değil.'));
      var B;
      try { B = new Belge(u8); } catch (e) { return rej(hata('BOZUK', 'PDF okunamadı: ' + (e && e.message))); }
      // korumalı PDF: açmak için şifre istemeyen (yalnız izinleri kısıtlı) dosya çözülür; şifre isteyen geri çevrilir (js/pdf-sifre.js)
      var sk = null, kimlik = null;
      B.kuyruk.forEach(function (k) { if (k.Encrypt != null) sk = k; });
      if (sk) {
        B.kuyruk.concat([sk]).forEach(function (k) { var id = B.coz(k.ID); if (Array.isArray(id) && id[0] && id[0].s != null) kimlik = id[0].s; });
        var sh = function (neden, ileti) { var e = hata('SIFRELI', ileti); e.neden = neden; return e; };
        if (!root.PDFSifre) return rej(sh('tur', 'Bu PDF korumalı (şifreli).'));
        try {
          var kb = new Uint8Array(kimlik ? kimlik.length : 0); for (var ki = 0; ki < kb.length; ki++) kb[ki] = kimlik.charCodeAt(ki) & 255;
          B.sifre = root.PDFSifre.ac(B.coz(sk.Encrypt), kb, function (v) { return B.coz(v); });
        } catch (es) { return rej(es && es.kod === 'SIFRE_GEREK' ? sh('gerek', 'Bu PDF açılırken şifre istiyor.') : sh('tur', (es && es.kod === 'SIFRE_TUR' && es.message) || 'Bu PDF’in koruması açılamadı.')); }
      }
      try { B.nesneAkislari(); } catch (e2) { /* nesne akışı açılamadı: bulunan nesnelerle devam */ }
      var liste = sayfalar(B), bilgiD = null, i;
      if (!liste.length) return rej(hata('BOZUK', 'PDF’te sayfa bulunamadı.'));
      for (i = B.kuyruk.length - 1; i >= 0 && !bilgiD; i--) bilgiD = B.coz(B.kuyruk[i].Info);
      var surum = /%PDF-(\d\.\d)/.exec(latin1(u8, 0, Math.min(1024, u8.length)));
      // künye dizgileri: korumalı PDF’te kendi nesnesinin anahtarıyla çözülür (nesne akışının içindeyse zaten çözülmüştür)
      var bilgiK = null; for (i = B.kuyruk.length - 1; i >= 0 && !bilgiK; i--) bilgiK = B.kayit(B.kuyruk[i].Info);
      var kunye = function (ad) {
        var ham = bilgiD ? bilgiD[ad] : null, k = B.kayit(ham) || bilgiK, v = B.coz(ham);
        if (B.sifre && v && v.s != null && k && !k.ic) { try { v = { s: B.sifre.dizgi(k.no, k.nesil, v.s) }; } catch (ek) { v = null; } }
        return belgeDizgisi(v);
      };
      var sonuc = { sayfa: [], bilgi: { surum: surum ? surum[1] : '', baslik: kunye('Title'), uretici: kunye('Producer'), olusturan: kunye('Creator'), tarih: kunye('ModDate') || kunye('CreationDate'),
        korumali: B.sifre ? B.sifre.tur : '', sayfaSayisi: liste.length, harf: 0, resim: 0, buyukResim: 0, cozulemeyen: 0 } };
      var fo = {}, n = 0;
      (function sonraki() {
        var t0 = Date.now();
        try {
          while (n < liste.length) {
            var s = sayfaOku(B, liste[n], n + 1, fo); n++;
            sonuc.sayfa.push(s); sonuc.bilgi.harf += s.harf; sonuc.bilgi.resim += s.resim; sonuc.bilgi.buyukResim += s.buyukResim ? 1 : 0; sonuc.bilgi.cozulemeyen += s.cozulemeyen;
            if (o.ilerleme) o.ilerleme(n, liste.length);
            if (Date.now() - t0 > 40 && n < liste.length) { setTimeout(sonraki, 0); return; }
          }
        } catch (e) { return rej(hata('BOZUK', 'PDF okunamadı: ' + (e && e.message))); }
        res(sonuc);
      })();
    });
  };
  P._ = { Okur: Okur, Belge: Belge, cmapOku: cmapOku, ascii85: ascii85, harfAdi: harfAdi, birlestir: birlestir };
  root.PDFOku = P;
})(typeof window !== 'undefined' ? window : globalThis);
