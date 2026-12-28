/* Donör Takip – korumalı PDF’in açılması (PDF’in “standart güvenlik” düzeni).
 *
 * Birçok kurum PDF’i “kısıtlı” yayımlar: dosya şifrelidir ama açmak için şifre sorulmaz (kullanıcı şifresi boştur; yalnız düzenleme,
 * kopyalama gibi izinler kısıtlanmıştır). Böyle bir dosyanın yazısı, PDF okuyucuların yaptığı gibi boş şifreyle çözülür. Açmak için gerçekten
 * şifre isteyen dosya çözülmez (şifre sorulmaz, saklanmaz): okuyucu “şifre istiyor” diye geri çevirir.
 *
 *   PDFSifre.ac(sozluk, kimlik, coz) → { akis(no, nesil, u8), dizgi(no, nesil, s) }
 *       sozluk: belgenin /Encrypt sözlüğü · kimlik: kuyruktaki /ID’nin ilk dizgisi · coz: dolaylı başvuruyu çözen işlev
 *       Hata: Error.kod = 'SIFRE_GEREK' (açmak için şifre gerekiyor) | 'SIFRE_TUR' (bu koruma türü desteklenmiyor)
 *
 * Desteklenen düzenler (ISO 32000-1 § 7.6, ISO 32000-2): RC4 40 ve 128 bit (V1, V2; R2, R3), şifre süzgeçli RC4 ve AES-128 (V4; R4),
 * AES-256 (V5; R5 ve R6). Özetler (MD5, SHA-256/384/512) ve şifreler (RC4, AES) burada, eşzamanlı ve başka kitaplık olmadan hesaplanır:
 * uygulama internetsiz çalışır ve tarayıcının şifre arayüzü (SubtleCrypto) MD5 ile RC4’ü içermez.
 * Sertifikayla (açık anahtarla) korunan PDF desteklenmez.
 */
(function (root) {
  'use strict';
  var S = {}, i;
  function hata(kod, ileti) { var e = new Error(ileti); e.kod = kod; return e; }
  function bayt(s) { var o = new Uint8Array(s.length); for (var k = 0; k < s.length; k++) o[k] = s.charCodeAt(k) & 255; return o; }
  function birles() {
    var n = 0, k; for (k = 0; k < arguments.length; k++) n += arguments[k].length;
    var o = new Uint8Array(n), y = 0; for (k = 0; k < arguments.length; k++) { o.set(arguments[k], y); y += arguments[k].length; }
    return o;
  }
  function esit(a, b, n) { if (a.length < n || b.length < n) return false; for (var k = 0; k < n; k++) if (a[k] !== b[k]) return false; return true; }

  /* ---------------- MD5 ---------------- */
  var MD5_S = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
  var MD5_K = new Int32Array(64); for (i = 0; i < 64; i++) MD5_K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0;
  function md5(veri) {
    var n = veri.length, M = new Uint8Array((((n + 8) >> 6) + 1) * 64), son = M.length, k, o;
    M.set(veri); M[n] = 0x80;
    var dusuk = (n << 3) >>> 0, yuksek = Math.floor(n / 536870912);
    for (k = 0; k < 4; k++) { M[son - 8 + k] = (dusuk >>> (8 * k)) & 255; M[son - 4 + k] = (yuksek >>> (8 * k)) & 255; }
    var a0 = 0x67452301, b0 = 0xefcdab89 | 0, c0 = 0x98badcfe | 0, d0 = 0x10325476, W = new Int32Array(16);
    for (o = 0; o < son; o += 64) {
      for (k = 0; k < 16; k++) W[k] = M[o + 4 * k] | (M[o + 4 * k + 1] << 8) | (M[o + 4 * k + 2] << 16) | (M[o + 4 * k + 3] << 24);
      var A = a0, B = b0, C = c0, D = d0;
      for (k = 0; k < 64; k++) {
        var F, g;
        if (k < 16) { F = (B & C) | (~B & D); g = k; }
        else if (k < 32) { F = (D & B) | (~D & C); g = (5 * k + 1) & 15; }
        else if (k < 48) { F = B ^ C ^ D; g = (3 * k + 5) & 15; }
        else { F = C ^ (B | ~D); g = (7 * k) & 15; }
        F = (F + A + MD5_K[k] + W[g]) | 0;
        A = D; D = C; C = B;
        B = (B + ((F << MD5_S[k]) | (F >>> (32 - MD5_S[k])))) | 0;
      }
      a0 = (a0 + A) | 0; b0 = (b0 + B) | 0; c0 = (c0 + C) | 0; d0 = (d0 + D) | 0;
    }
    var cik = new Uint8Array(16), H = [a0, b0, c0, d0];
    for (k = 0; k < 16; k++) cik[k] = (H[k >> 2] >>> (8 * (k & 3))) & 255;
    return cik;
  }

  /* ---------------- SHA-256 ---------------- */
  var ASAL = (function () { var p = [], k = 2; while (p.length < 64) { var as = true; for (var j = 0; j < p.length && as; j++) if (k % p[j] === 0) as = false; if (as) p.push(k); k++; } return p; })();
  var kesir = function (x) { return Math.floor((x - Math.floor(x)) * 4294967296) | 0; };
  var K256 = new Int32Array(64), H256 = new Int32Array(8);
  for (i = 0; i < 64; i++) K256[i] = kesir(Math.cbrt(ASAL[i]));
  for (i = 0; i < 8; i++) H256[i] = kesir(Math.sqrt(ASAL[i]));
  function sha256(veri) {
    var n = veri.length, M = new Uint8Array((((n + 8) >> 6) + 1) * 64), son = M.length, k, o;
    M.set(veri); M[n] = 0x80;
    var dusuk = (n << 3) >>> 0, yuksek = Math.floor(n / 536870912);
    for (k = 0; k < 4; k++) { M[son - 1 - k] = (dusuk >>> (8 * k)) & 255; M[son - 5 - k] = (yuksek >>> (8 * k)) & 255; }
    var H = new Int32Array(H256), W = new Int32Array(64);
    for (o = 0; o < son; o += 64) {
      for (k = 0; k < 16; k++) W[k] = (M[o + 4 * k] << 24) | (M[o + 4 * k + 1] << 16) | (M[o + 4 * k + 2] << 8) | M[o + 4 * k + 3];
      for (k = 16; k < 64; k++) {
        var x = W[k - 15], y = W[k - 2];
        W[k] = (W[k - 16] + (((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3)) + W[k - 7] + (((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10))) | 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (k = 0; k < 64; k++) {
        var t1 = (h + (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) + ((e & f) ^ (~e & g)) + K256[k] + W[k]) | 0;
        var t2 = ((((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0; H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    var cik = new Uint8Array(32);
    for (k = 0; k < 32; k++) cik[k] = (H[k >> 2] >>> (24 - 8 * (k & 3))) & 255;
    return cik;
  }

  /* ---------------- SHA-512 ve SHA-384 (64 bitlik sayılar iki 32 bitlik yarıyla: yüksek, düşük) ---------------- */
  // sabitler: ilk 80 asal sayının küp kökünün kesir kısmının ilk 64 biti (FIPS 180-4)
  var K512 = onaltili(
    '428a2f98d728ae227137449123ef65cdb5c0fbcfec4d3b2fe9b5dba58189dbbc3956c25bf348b53859f111f1b605d019923f82a4af194f9bab1c5ed5da6d8118d807aa98a303024212835b0145706fbe' +
    '243185be4ee4b28c550c7dc3d5ffb4e272be5d74f27b896f80deb1fe3b1696b19bdc06a725c71235c19bf174cf692694e49b69c19ef14ad2efbe4786384f25e30fc19dc68b8cd5b5240ca1cc77ac9c65' +
    '2de92c6f592b02754a7484aa6ea6e4835cb0a9dcbd41fbd476f988da831153b5983e5152ee66dfaba831c66d2db43210b00327c898fb213fbf597fc7beef0ee4c6e00bf33da88fc2d5a79147930aa725' +
    '06ca6351e003826f142929670a0e6e7027b70a8546d22ffc2e1b21385c26c9264d2c6dfc5ac42aed53380d139d95b3df650a73548baf63de766a0abb3c77b2a881c2c92e47edaee692722c851482353b' +
    'a2bfe8a14cf10364a81a664bbc423001c24b8b70d0f89791c76c51a30654be30d192e819d6ef5218d69906245565a910f40e35855771202a106aa07032bbd1b819a4c116b8d2d0c81e376c085141ab53' +
    '2748774cdf8eeb9934b0bcb5e19b48a8391c0cb3c5c95a634ed8aa4ae3418acb5b9cca4f7763e373682e6ff3d6b2b8a3748f82ee5defb2fc78a5636f43172f6084c87814a1f0ab728cc702081a6439ec' +
    '90befffa23631e28a4506cebde82bde9bef9a3f7b2c67915c67178f2e372532bca273eceea26619cd186b8c721c0c207eada7dd6cde0eb1ef57d4f7fee6ed17806f067aa72176fba0a637dc5a2c898a6' +
    '113f9804bef90dae1b710b35131c471b28db77f523047d8432caab7b40c724933c9ebe0a15c9bebc431d67c49c100d4c4cc5d4becb3e42b6597f299cfc657e2a5fcb6fab3ad6faec6c44198c4a475817');
  var H512 = onaltili('6a09e667f3bcc908bb67ae8584caa73b3c6ef372fe94f82ba54ff53a5f1d36f1510e527fade682d19b05688c2b3e6c1f1f83d9abfb41bd6b5be0cd19137e2179'), H384 = onaltili('cbbb9d5dc1059ed8629a292a367cd5079159015a3070dd17152fecd8f70e593967332667ffc00b318eb44a8768581511db0c2e0d64f98fa747b5481dbefa4fa4');
  function onaltili(s) { var o = new Int32Array(s.length / 8); for (var k = 0; k < o.length; k++) o[k] = parseInt(s.substr(8 * k, 8), 16) | 0; return o; }
  var IKI32 = 4294967296;
  function sha512(veri, bit) {
    var n = veri.length, M = new Uint8Array((((n + 16) >> 7) + 1) * 128), son = M.length, k, o;
    M.set(veri); M[n] = 0x80;
    var dusuk = (n << 3) >>> 0, yuksek = Math.floor(n / 536870912);
    for (k = 0; k < 4; k++) { M[son - 1 - k] = (dusuk >>> (8 * k)) & 255; M[son - 5 - k] = (yuksek >>> (8 * k)) & 255; }
    var H = new Int32Array(bit === 384 ? H384 : H512), W = new Int32Array(160), lo, hi;
    for (o = 0; o < son; o += 128) {
      for (k = 0; k < 32; k++) W[k] = (M[o + 4 * k] << 24) | (M[o + 4 * k + 1] << 16) | (M[o + 4 * k + 2] << 8) | M[o + 4 * k + 3];
      for (k = 16; k < 80; k++) {
        var xh = W[2 * k - 30], xl = W[2 * k - 29], yh = W[2 * k - 4], yl = W[2 * k - 3];
        var s0h = ((xh >>> 1) | (xl << 31)) ^ ((xh >>> 8) | (xl << 24)) ^ (xh >>> 7), s0l = ((xl >>> 1) | (xh << 31)) ^ ((xl >>> 8) | (xh << 24)) ^ ((xl >>> 7) | (xh << 25));
        var s1h = ((yh >>> 19) | (yl << 13)) ^ ((yl >>> 29) | (yh << 3)) ^ (yh >>> 6), s1l = ((yl >>> 19) | (yh << 13)) ^ ((yh >>> 29) | (yl << 3)) ^ ((yl >>> 6) | (yh << 26));
        lo = (W[2 * k - 31] >>> 0) + (s0l >>> 0) + (W[2 * k - 13] >>> 0) + (s1l >>> 0);
        W[2 * k] = (W[2 * k - 32] + s0h + W[2 * k - 14] + s1h + Math.floor(lo / IKI32)) | 0; W[2 * k + 1] = lo | 0;
      }
      var ah = H[0], al = H[1], bh = H[2], bl = H[3], ch = H[4], cl = H[5], dh = H[6], dl = H[7], eh = H[8], el = H[9], fh = H[10], fl = H[11], gh = H[12], gl = H[13], hh = H[14], hl = H[15];
      for (k = 0; k < 80; k++) {
        var S1h = ((eh >>> 14) | (el << 18)) ^ ((eh >>> 18) | (el << 14)) ^ ((el >>> 9) | (eh << 23)), S1l = ((el >>> 14) | (eh << 18)) ^ ((el >>> 18) | (eh << 14)) ^ ((eh >>> 9) | (el << 23));
        var chh = (eh & fh) ^ (~eh & gh), chl = (el & fl) ^ (~el & gl);
        lo = (hl >>> 0) + (S1l >>> 0) + (chl >>> 0) + (K512[2 * k + 1] >>> 0) + (W[2 * k + 1] >>> 0);
        var t1h = (hh + S1h + chh + K512[2 * k] + W[2 * k] + Math.floor(lo / IKI32)) | 0, t1l = lo | 0;
        var S0h = ((ah >>> 28) | (al << 4)) ^ ((al >>> 2) | (ah << 30)) ^ ((al >>> 7) | (ah << 25)), S0l = ((al >>> 28) | (ah << 4)) ^ ((ah >>> 2) | (al << 30)) ^ ((ah >>> 7) | (al << 25));
        var mjh = (ah & bh) ^ (ah & ch) ^ (bh & ch), mjl = (al & bl) ^ (al & cl) ^ (bl & cl);
        lo = (S0l >>> 0) + (mjl >>> 0);
        var t2h = (S0h + mjh + Math.floor(lo / IKI32)) | 0, t2l = lo | 0;
        hh = gh; hl = gl; gh = fh; gl = fl; fh = eh; fl = el;
        lo = (dl >>> 0) + (t1l >>> 0); eh = (dh + t1h + Math.floor(lo / IKI32)) | 0; el = lo | 0;
        dh = ch; dl = cl; ch = bh; cl = bl; bh = ah; bl = al;
        lo = (t1l >>> 0) + (t2l >>> 0); ah = (t1h + t2h + Math.floor(lo / IKI32)) | 0; al = lo | 0;
      }
      var Y = [ah, al, bh, bl, ch, cl, dh, dl, eh, el, fh, fl, gh, gl, hh, hl];
      for (k = 0; k < 8; k++) { lo = (H[2 * k + 1] >>> 0) + (Y[2 * k + 1] >>> 0); H[2 * k] = (H[2 * k] + Y[2 * k] + Math.floor(lo / IKI32)) | 0; H[2 * k + 1] = lo | 0; }
    }
    var uz = bit === 384 ? 48 : 64, cik = new Uint8Array(uz);
    for (k = 0; k < uz; k++) cik[k] = (H[k >> 2] >>> (24 - 8 * (k & 3))) & 255;
    return cik;
  }

  /* ---------------- RC4 ---------------- */
  function rc4(anahtar, veri) {
    var T = new Uint8Array(256), k, j = 0, t, o = new Uint8Array(veri.length), a = 0, b = 0;
    for (k = 0; k < 256; k++) T[k] = k;
    for (k = 0; k < 256; k++) { j = (j + T[k] + anahtar[k % anahtar.length]) & 255; t = T[k]; T[k] = T[j]; T[j] = t; }
    for (k = 0; k < veri.length; k++) { a = (a + 1) & 255; b = (b + T[a]) & 255; t = T[a]; T[a] = T[b]; T[b] = t; o[k] = veri[k] ^ T[(T[a] + T[b]) & 255]; }
    return o;
  }

  /* ---------------- AES (128 ve 256 bit anahtar; CBC) ---------------- */
  var SB = new Uint8Array(256), TSB = new Uint8Array(256), X2 = new Uint8Array(256);
  (function () {   // S kutusu: GF(2^8)’de tersin afin dönüşümü
    var p = 1, q = 1, d8 = function (x, n) { return ((x << n) | (x >>> (8 - n))) & 255; };
    do {
      p = (p ^ (p << 1) ^ (p & 0x80 ? 0x1B : 0)) & 255;
      q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 255; if (q & 0x80) q ^= 0x09;
      SB[p] = (q ^ d8(q, 1) ^ d8(q, 2) ^ d8(q, 3) ^ d8(q, 4) ^ 0x63) & 255;
    } while (p !== 1);
    SB[0] = 0x63;
    for (var k = 0; k < 256; k++) { TSB[SB[k]] = k; X2[k] = ((k << 1) ^ (k & 0x80 ? 0x1B : 0)) & 255; }
  })();
  function aesAnahtar(anahtar) {   // → tur anahtarları (bayt dizisi) ve tur sayısı
    var nk = anahtar.length / 4, nr = nk + 6, W = new Uint8Array(16 * (nr + 1)), rc = 1, k, t = new Uint8Array(4);
    if (nk !== 4 && nk !== 8) throw hata('SIFRE_TUR', 'AES anahtarı 128 ya da 256 bit olmalı');
    W.set(anahtar);
    for (k = nk; k < 4 * (nr + 1); k++) {
      t[0] = W[4 * k - 4]; t[1] = W[4 * k - 3]; t[2] = W[4 * k - 2]; t[3] = W[4 * k - 1];
      if (k % nk === 0) { var a = t[0]; t[0] = SB[t[1]] ^ rc; t[1] = SB[t[2]]; t[2] = SB[t[3]]; t[3] = SB[a]; rc = X2[rc]; }
      else if (nk > 6 && k % nk === 4) { t[0] = SB[t[0]]; t[1] = SB[t[1]]; t[2] = SB[t[2]]; t[3] = SB[t[3]]; }
      for (var j = 0; j < 4; j++) W[4 * k + j] = W[4 * (k - nk) + j] ^ t[j];
    }
    return { w: W, nr: nr };
  }
  function aesSifrele(A, g, go, c, co) {   // tek blok: g[go..go+16) → c[co..co+16)
    var s = new Uint8Array(16), t = new Uint8Array(16), W = A.w, k, r, j;
    for (k = 0; k < 16; k++) s[k] = g[go + k] ^ W[k];
    for (r = 1; r <= A.nr; r++) {
      for (k = 0; k < 16; k++) t[k] = SB[s[(k + 4 * (k & 3)) & 15]];   // bayt değiştir + satır kaydır
      if (r < A.nr) for (j = 0; j < 16; j += 4) {                        // sütun karıştır
        var a0 = t[j], a1 = t[j + 1], a2 = t[j + 2], a3 = t[j + 3], x = a0 ^ a1 ^ a2 ^ a3;
        t[j] = a0 ^ x ^ X2[a0 ^ a1]; t[j + 1] = a1 ^ x ^ X2[a1 ^ a2]; t[j + 2] = a2 ^ x ^ X2[a2 ^ a3]; t[j + 3] = a3 ^ x ^ X2[a3 ^ a0];
      }
      for (k = 0; k < 16; k++) s[k] = t[k] ^ W[16 * r + k];
    }
    for (k = 0; k < 16; k++) c[co + k] = s[k];
  }
  function aesCoz(A, g, go, c, co) {
    var s = new Uint8Array(16), t = new Uint8Array(16), W = A.w, k, r, j;
    for (k = 0; k < 16; k++) s[k] = g[go + k] ^ W[16 * A.nr + k];
    for (r = A.nr - 1; r >= 0; r--) {
      for (k = 0; k < 16; k++) t[(k + 4 * (k & 3)) & 15] = TSB[s[k]];   // ters satır kaydır + ters bayt değiştir
      for (k = 0; k < 16; k++) s[k] = t[k] ^ W[16 * r + k];
      if (r > 0) for (j = 0; j < 16; j += 4) {                           // ters sütun karıştır
        var a0 = s[j], a1 = s[j + 1], a2 = s[j + 2], a3 = s[j + 3], u = X2[X2[a0 ^ a2]], v = X2[X2[a1 ^ a3]];
        a0 ^= u; a1 ^= v; a2 ^= u; a3 ^= v;
        var x = a0 ^ a1 ^ a2 ^ a3;
        s[j] = a0 ^ x ^ X2[a0 ^ a1]; s[j + 1] = a1 ^ x ^ X2[a1 ^ a2]; s[j + 2] = a2 ^ x ^ X2[a2 ^ a3]; s[j + 3] = a3 ^ x ^ X2[a3 ^ a0];
      }
    }
    for (k = 0; k < 16; k++) c[co + k] = s[k];
  }
  // CBC çözme. iv verilmezse ilk 16 bayt başlangıç vektörüdür (PDF’teki dizgi ve akışlarda öyle); dolgu: sondaki 1–16 baytlık dolgu atılır
  function aesCbcCoz(anahtar, veri, iv, dolgu) {
    var A = aesAnahtar(anahtar), bas = iv ? 0 : 16, n = (veri.length - bas) & ~15, o = new Uint8Array(Math.max(0, n)), k, j;
    if (!iv) iv = veri.subarray(0, 16);
    if (n <= 0) return new Uint8Array(0);
    for (k = 0; k < n; k += 16) {
      aesCoz(A, veri, bas + k, o, k);
      for (j = 0; j < 16; j++) o[k + j] ^= k ? veri[bas + k - 16 + j] : iv[j];
    }
    if (dolgu) { var d = o[n - 1]; if (d >= 1 && d <= 16) o = o.subarray(0, n - d); }
    return o;
  }
  function aesCbcSifrele(anahtar, iv, veri) {   // dolgusuz; veri 16’nın katıdır
    var A = aesAnahtar(anahtar), n = veri.length & ~15, o = new Uint8Array(n), b = new Uint8Array(16), k, j;
    for (k = 0; k < n; k += 16) {
      for (j = 0; j < 16; j++) b[j] = veri[k + j] ^ (k ? o[k - 16 + j] : iv[j]);
      aesSifrele(A, b, 0, o, k);
    }
    return o;
  }

  /* ---------------- PDF’in standart güvenlik düzeni ---------------- */
  var DOLGU = new Uint8Array([0x28, 0xBF, 0x4E, 0x5E, 0x4E, 0x75, 0x8A, 0x41, 0x64, 0x00, 0x4E, 0x56, 0xFF, 0xFA, 0x01, 0x08, 0x2E, 0x2E, 0x00, 0xB6, 0xD0, 0x68, 0x3E, 0x80, 0x2F, 0x0C, 0xA9, 0xFE, 0x64, 0x53, 0x69, 0x7A]);
  // R6 özet işlevi (ISO 32000-2, Algorithm 2.B); şifre boş
  function ozet2B(tuz, ek) {
    var K = sha256(birles(tuz, ek)), tur = 0;
    for (;;) {
      var bir = birles(K, ek), K1 = new Uint8Array(bir.length * 64), k;
      for (k = 0; k < 64; k++) K1.set(bir, k * bir.length);
      var E = aesCbcSifrele(K.subarray(0, 16), K.subarray(16, 32), K1), top = 0;
      for (k = 0; k < 16; k++) top += E[k];
      K = top % 3 === 0 ? sha256(E) : top % 3 === 1 ? sha512(E, 384) : sha512(E, 512);
      tur++;
      if (tur >= 64 && E[E.length - 1] <= tur - 32) break;
      if (tur > 2000) throw hata('SIFRE_TUR', 'PDF koruması çözülemedi');
    }
    return K.subarray(0, 32);
  }
  /**
   * Belgenin şifre anahtarını boş kullanıcı şifresiyle kurar. → { akis(no, nesil, u8), dizgi(no, nesil, s), tur: 'RC4' | 'AES-128' | 'AES-256', surum: R }
   * Açmak için şifre gerekiyorsa Error.kod = 'SIFRE_GEREK'; desteklenmeyen korumada 'SIFRE_TUR'.
   */
  S.ac = function (E, kimlik, coz) {
    coz = coz || function (v) { return v; };
    var al = function (ad) { return coz(E[ad]); }, dz = function (ad) { var v = al(ad); return v && v.s != null ? bayt(v.s) : new Uint8Array(0); };
    if (!E || typeof E !== 'object') throw hata('SIFRE_TUR', 'PDF’in koruma bilgisi okunamadı');
    var suzgec = al('Filter'), V = al('V') || 0, R = al('R') || 0, P = al('P') | 0, O = dz('O'), U = dz('U'), bit = al('Length') || 40, meta = al('EncryptMetadata') !== false;
    if (suzgec !== '/Standard') throw hata('SIFRE_TUR', 'Bu PDF sertifikayla korunuyor; bu koruma türü desteklenmiyor');
    if ([1, 2, 4, 5].indexOf(V) < 0 || [2, 3, 4, 5, 6].indexOf(R) < 0) throw hata('SIFRE_TUR', 'Bu PDF’in koruma sürümü (V' + V + ', R' + R + ') desteklenmiyor');
    // akış ve dizgi için yöntem: V1, V2 → RC4; V4, V5 → şifre süzgeci (CF)
    var yontem = function (ad) {
      if (V < 4) return 'RC4';
      var sz = al(ad), CF = al('CF') || {}, f;
      if (!sz || sz === '/Identity') return '';
      f = coz(CF[sz.slice(1)]) || {};
      var m = coz(f.CFM);
      return m === '/V2' ? 'RC4' : m === '/AESV2' ? 'AES-128' : m === '/AESV3' ? 'AES-256' : m === '/None' || m == null ? '' : '?';
    };
    var yAkis = yontem('StmF'), yDizgi = yontem('StrF'), anahtar;
    if (yAkis === '?' || yDizgi === '?') throw hata('SIFRE_TUR', 'Bu PDF’in şifre yöntemi desteklenmiyor');
    if (R >= 5) {
      // AES-256: U = özet (32) + doğrulama tuzu (8) + anahtar tuzu (8); dosya anahtarı UE’de
      var UE = dz('UE');
      if (U.length < 48 || UE.length < 32) throw hata('SIFRE_TUR', 'PDF’in koruma bilgisi eksik');
      var dTuz = U.subarray(32, 40), aTuz = U.subarray(40, 48), bos = new Uint8Array(0);
      var ozet = R === 5 ? sha256(dTuz) : ozet2B(dTuz, bos);
      if (!esit(ozet, U, 32)) throw hata('SIFRE_GEREK', 'Bu PDF açılırken şifre istiyor');
      anahtar = aesCbcCoz(R === 5 ? sha256(aTuz) : ozet2B(aTuz, bos), UE.subarray(0, 32), new Uint8Array(16), false);
    } else {
      // RC4 / AES-128: anahtar = MD5(dolgu + O + P + kimlik [+ FFFFFFFF]); R3 ve sonrası 50 kez daha özetlenir (Algorithm 2)
      var n = R === 2 ? 5 : Math.max(5, Math.min(16, bit >> 3)), k;
      var h = md5(birles(DOLGU, O.subarray(0, 32), new Uint8Array([P & 255, (P >>> 8) & 255, (P >>> 16) & 255, (P >>> 24) & 255]), kimlik || new Uint8Array(0), R >= 4 && !meta ? new Uint8Array([255, 255, 255, 255]) : new Uint8Array(0)));
      if (R >= 3) for (k = 0; k < 50; k++) h = md5(h.subarray(0, n));
      anahtar = h.subarray(0, n);
      // boş şifre doğru mu: U ile karşılaştır (Algorithm 4 ve 5)
      var bekl;
      if (R === 2) bekl = rc4(anahtar, DOLGU);
      else {
        bekl = rc4(anahtar, md5(birles(DOLGU, kimlik || new Uint8Array(0))));
        for (k = 1; k <= 19; k++) { var a2 = new Uint8Array(n); for (var j = 0; j < n; j++) a2[j] = anahtar[j] ^ k; bekl = rc4(a2, bekl); }
      }
      if (!esit(bekl, U, R === 2 ? 32 : 16)) throw hata('SIFRE_GEREK', 'Bu PDF açılırken şifre istiyor');
    }
    // nesne anahtarı (Algorithm 1): AES-256’da dosya anahtarının kendisi
    var nesneAnahtari = function (no, nesil, aes) {
      var ek = [no & 255, (no >> 8) & 255, (no >> 16) & 255, nesil & 255, (nesil >> 8) & 255];
      if (aes) ek.push(0x73, 0x41, 0x6C, 0x54);
      return md5(birles(anahtar, new Uint8Array(ek))).subarray(0, Math.min(anahtar.length + 5, 16));
    };
    var cozBayt = function (y, no, nesil, veri) {
      if (!y || !veri.length) return veri;
      if (y === 'RC4') return rc4(nesneAnahtari(no, nesil, false), veri);
      if (veri.length < 32) return new Uint8Array(0);   // başlangıç vektörü + en az bir blok
      return aesCbcCoz(y === 'AES-256' ? anahtar : nesneAnahtari(no, nesil, true), veri, null, true);
    };
    return {
      tur: yAkis || yDizgi || 'yok', surum: R,
      akis: function (no, nesil, veri) { return cozBayt(yAkis, no, nesil, veri); },
      dizgi: function (no, nesil, s) { var o = cozBayt(yDizgi, no, nesil, bayt(s)), t = ''; for (var k = 0; k < o.length; k++) t += String.fromCharCode(o[k]); return t; }
    };
  };
  S._ = { md5: md5, sha256: sha256, sha512: sha512, rc4: rc4, aesCbcCoz: aesCbcCoz, aesCbcSifrele: aesCbcSifrele, bayt: bayt };
  root.PDFSifre = S;
})(typeof window !== 'undefined' ? window : globalThis);
