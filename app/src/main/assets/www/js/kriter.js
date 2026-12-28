/* Donör Takip – belge araması: “TÜRKÖK Bağışçı Kabul ve Ret Kriterleri” (ve yapısı benzeyen her PDF).
 *
 * İki iş yapar, ikisi de cihazın içinde ve internetsiz:
 *  1) KR.belgeKur(PDFOku sonucu): sayfaları “madde”lere ayırır. Madde, sorunun yanıtı olarak gösterilecek birimdir:
 *     · kenarlıklı tabloda bir satır (hücreleriyle; birleştirilmiş hücreler, sayfa sonunda bölünen satır, her sayfada yinelenen başlık satırı tanınır)
 *     · yalnız yatay çizgili ya da çizgisiz tabloda sütunlar yazıların arasındaki boş şeritlerden bulunur
 *     · düz yazıda bir paragraf ya da numaralı / imli madde; üstündeki başlık maddenin bölümü olur
 *     Sayfa üst ve alt bilgileri (her sayfada yinelenen satırlar, sayfa numaraları) maddelere girmez.
 *  2) KR.ara(dizin, soru): Türkçeye uygun arama. Büyük-küçük harf ve Türkçe harf farkı gözetilmez (seker = şeker), çekim ekleri gözetilmez
 *     (tansiyonu, tansiyonlu = tansiyon; kalbi = kalp), yazılırken eksik kalan kelime tamamlanır, yazım hatasına tolerans vardır,
 *     halk arasındaki ad ile tıbbi ad birlikte aranır (şeker hastalığı ↔ diyabet). Soru cümlesi yazılabilir (“… bağışçı olabilir mi”).
 * Yanıt her zaman belgenin kendi metnidir: uygulama yorum katmaz, karar üretmez; yalnız ilgili yeri bulur ve aranan kelimeleri işaretler.
 */
(function (root) {
  'use strict';
  var KR = { SURUM: 1 };

  /* ================= yazı ================= */
  function kucuk(s) { return String(s == null ? '' : s).replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase(); }
  /** Karşılaştırma biçimi: küçük harf, Türkçe harfler ve şapkalar yalın (ş→s, ı→i, â→a). */
  KR.duz = function (s) {
    s = kucuk(s);
    if (s.normalize) s = s.normalize('NFKD');
    return s.replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/[’‘`´]/g, "'");
  };
  /* Ekler. Türkçede aynı kelime metinde çok biçimde geçer (tansiyon, tansiyonu, tansiyonun, tansiyonlu; kalp, kalbi; böbrek, böbreği).
   * Tek bir “kök” kesmek yanıltır (tansiyon-u mu, tansiyo-nu mu; ateş-i mi, ate-si mi); bunun yerine iki kelimenin ortak bir gövdeden yalnız
   * çekim ekleriyle ayrılıp ayrılmadığına bakılır. Anlamı değiştiren yapım ekleri (-lık, -sız, -ma) ek sayılmaz: kan ≠ kansızlık ≠ kanama. */
  var EK1 = /^(?:l[ae]r)?(?:s?[iu](?:n(?:[iuae]|[iu]n|d[ae]n?|l[ae])?)?)?(?:[dt][iu]r)?$/;         // çoğul + iyelik (+ n + hâl): -ler, -i, -si, -ini, -inde, -lerinden
  var EK2 = /^(?:l[ae]r)?(?:[ae]|y[iuae]|[dt][ae]n?|l[ae]|yl[ae]|n[iu]n)(?:[dt][iu]r)?$/;          // çoğul + hâl: -e, -ye, -de, -den, -le, -nin
  var EK3 = /^l[iu](?:l[ae]r)?(?:[iu]n?|d[ae]n?|[ae])?$/;                                           // -li, -liler
  var YUMUSAK = { pb: 1, bp: 1, td: 1, dt: 1, kg: 1, gk: 1 };
  var UNLU = /^[aeiou]/;
  // Ekteki dar ünlü gövdeye uyar mı: yalın biçimde a, e, i’den sonra “i” (ı ya da i), o ve u’dan sonra “u” (u ya da ü) gelir (kan-ın; kan-un olmaz)
  function uyumlu(kelime, g) {
    var son = '', k, c;
    for (k = g - 1; k >= 0 && !son; k--) if ('aeiou'.indexOf(kelime.charAt(k)) >= 0) son = kelime.charAt(k);
    for (k = g; k < kelime.length; k++) {
      c = kelime.charAt(k);
      if ((c === 'i' || c === 'u') && son && c !== (son === 'o' || son === 'u' ? 'u' : 'i')) return false;
      if ('aeiou'.indexOf(c) >= 0) son = c;
    }
    return true;
  }
  function ekMi(kelime, g) { var r = kelime.slice(g); return r === '' || (r.length <= 9 && (EK1.test(r) || EK2.test(r) || EK3.test(r)) && uyumlu(kelime, g)); }
  /**
   * İki kelime (yalın biçimde) aynı kelimenin çekimleri mi: tansiyon ~ tansiyonu ~ tansiyonlu, kalp ~ kalbi, böbrek ~ böbreği.
   * Üç harfli gövdede iki kelime de ekliyse (deri / dere: “der” diye kelime yok) gövdenin bilinen bir kelime olması istenir: bilinen(gövde).
   */
  KR.ayni = function (a, b, bilinen) {
    if (a === b) return true;
    var kisa = Math.min(a.length, b.length);
    if (kisa < 3 || /\d/.test(a) || /\d/.test(b)) return false;
    var n = 0; while (n < kisa && a.charCodeAt(n) === b.charCodeAt(n)) n++;
    if (n < kisa && YUMUSAK[a.charAt(n) + b.charAt(n)]) {   // son ses yumuşaması: yumuşak ünsüzden sonra ünlü gelir (kalb-i, böbreğ-i), sert olan sonda ya da ünsüzden önce kalır (kalp, böbrek-ler)
      var yum = 'bdg'.indexOf(a.charAt(n)) >= 0 ? a : b, sert = yum === a ? b : a;
      if (UNLU.test(yum.charAt(n + 1)) && !UNLU.test(sert.charAt(n + 1))) n++;
    }
    for (var g = n; g >= 3 && g >= n - 4; g--) {
      if (!ekMi(a, g) || !ekMi(b, g)) continue;
      if (g >= 4 || g === a.length || g === b.length || (bilinen && bilinen(a.slice(0, g)))) return true;
    }
    return false;
  };
  var HARF = /[0-9A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u024F]+/g;
  /** Metni kelimelere ayırır: [{ a, b, d: yalın biçim }] (a–b: metindeki yeri) */
  KR.kelimeler = function (metin) {
    var o = [], m; metin = String(metin == null ? '' : metin); HARF.lastIndex = 0;
    while ((m = HARF.exec(metin))) { var d = KR.duz(m[0]); if (d) o.push({ a: m.index, b: m.index + m[0].length, d: d }); }
    return o;
  };

  /* ================= sayfa düzeni → maddeler ================= */
  function kume(deger, tol) {   // yakın sayıları tek değerde toplar → sıralı ortalamalar
    var L = deger.slice().sort(function (a, b) { return a - b; }), o = [], g = [];
    for (var i = 0; i < L.length; i++) { if (g.length && L[i] - g[g.length - 1] > tol) { o.push(ort(g)); g = []; } g.push(L[i]); }
    if (g.length) o.push(ort(g));
    return o;
  }
  function ort(a) { var t = 0; for (var i = 0; i < a.length; i++) t += a[i]; return t / a.length; }
  // aynı doğru üzerindeki, uç uca gelen ya da üst üste binen parçaları birleştirir; ek: birleşme yerleri (hücre sınırı ipucu)
  function cizgiBirlestir(L, es, a0, a1) {
    var S = L.slice().sort(function (p, q) { return p[es] - q[es] || p[a0] - q[a0]; }), o = [], i = 0;
    while (i < S.length) {
      var j = i, grup = [];
      while (j < S.length && S[j][es] - S[i][es] <= 1.3) grup.push(S[j++]);
      grup.sort(function (p, q) { return p[a0] - q[a0]; });
      var c = null;
      for (var k = 0; k < grup.length; k++) {
        var g = grup[k];
        if (c && g[a0] <= c[a1] + 2.6) { if (g[a0] > c[a0] + 3 && g[a0] >= c[a1] - 2.6) c.ek.push(g[a0]); c[a1] = Math.max(c[a1], g[a1]); c.n++; c.top += g[es]; }
        else { c = { ek: [], n: 1, top: g[es] }; c[a0] = g[a0]; c[a1] = g[a1]; o.push(c); }
      }
      i = j;
    }
    o.forEach(function (c) { c[es] = c.top / c.n; });
    return o;
  }
  // bir hücredeki ya da bloktaki parçalardan metin: satırlar yukarıdan aşağı, soldan sağa; satır sonu tiresi birleştirilir
  function metinKur(P) {
    if (!P.length) return { t: '', k: false, satir: 0 };
    var L = P.slice().sort(function (a, b) { return a.y - b.y || a.x0 - b.x0; }), satirlar = [], cur = null, kalin = true;
    L.forEach(function (p) {
      kalin = kalin && p.k;
      if (cur && Math.abs(p.y - cur.y) <= Math.max(p.b, cur.b) * 0.36) cur.p.push(p);
      else { cur = { y: p.y, b: p.b, p: [p] }; satirlar.push(cur); }
    });
    var t = '';
    satirlar.forEach(function (s) {
      var st = satirMetni(s.p);
      if (!st) return;
      if (!t) t = st;
      else if (/[A-Za-zÇĞİÖŞÜçğıöşü]-$/.test(t) && /^[a-zçğıöşü]/.test(st)) t = t.slice(0, -1) + st;   // satır sonunda bölünmüş kelime
      else t += ' ' + st;
    });
    return { t: t, k: kalin, satir: satirlar.length, y0: satirlar[0].y - satirlar[0].b, y1: satirlar[satirlar.length - 1].y };
  }
  // aynı satırdaki parçalar: aralarında boşluk yoksa (kelimenin ortasında kalınlık değişmişse) bitişik yazılır
  function satirMetni(P) {
    P.sort(function (a, b) { return a.x0 - b.x0; });
    var t = '';
    for (var i = 0; i < P.length; i++) { var p = P[i], on = P[i - 1]; t += (i && (p.bo || p.x0 - on.x1 > Math.max(p.b, on.b) * 0.19) ? ' ' : '') + p.t; }
    return t.replace(/\s+/g, ' ').trim();
  }
  // yazıların arasındaki boş dikey şeritler → sütun sınırları (çizgisiz sütunlar)
  function seritler(P, sol, sag, enaz) {
    var A = P.map(function (p) { return [p.x0, p.x1]; }).sort(function (a, b) { return a[0] - b[0]; }), o = [], son = sol;
    for (var i = 0; i < A.length; i++) { if (A[i][0] - son >= enaz && son > sol) o.push((son + A[i][0]) / 2); son = Math.max(son, A[i][1]); }
    return o;
  }

  /* Bir bant (iki yatay çizgi arası) birden çok tablo satırı içeriyorsa böler. Yeni satır: ilk sütunda ve en az bir başka sütunda yazı
   * başlıyor, satırdaki yazılar büyük harf ya da rakamla başlıyor ve asıl metin sütunu önceki satırda cümlesini bitirmiş. Tek satırlık
   * bant (olağan kenarlıklı tablo) olduğu gibi döner. */
  function bandBol(sat) {
    if (sat.h.length < 2) return [sat];
    var hep = [], L = [], cur = null;
    sat.h.forEach(function (hc, ci) { hc.P.forEach(function (p) { hep.push({ p: p, c: ci }); }); });
    if (hep.length < 3) return [sat];
    hep.sort(function (a, b) { return a.p.y - b.p.y; });
    hep.forEach(function (z) { if (cur && Math.abs(z.p.y - cur.y) <= Math.max(z.p.b, cur.b) * 0.36) cur.z.push(z); else { cur = { y: z.p.y, b: z.p.b, z: [z] }; L.push(cur); } });
    if (L.length < 2) return [sat];
    var uz = sat.h.map(function (hc) { var n = 0; hc.P.forEach(function (p) { n += p.t.length; }); return n; }), asil = 0;
    for (var c = 1; c < uz.length; c++) if (uz[c] > uz[asil]) asil = c;
    var hucreMetni = function (l, ci) { return satirMetni(l.z.filter(function (z) { return z.c === ci; }).map(function (z) { return z.p; })); };
    var kesim = [0];
    for (var i = 1; i < L.length; i++) {
      var dolu = [], ilkDolu = !!hucreMetni(L[i], 0);
      for (c = 0; c < sat.h.length; c++) { var t = hucreMetni(L[i], c); if (t) dolu.push(t); }
      var kalinBu = L[i].z.every(function (z) { return z.p.k; }), kalinOn = L[i - 1].z.every(function (z) { return z.p.k; });
      if (kalinBu !== kalinOn && dolu.length >= 2 && ilkDolu) { kesim.push(i); continue; }   // kalın başlık satırı bitti
      if (kalinOn && !kalinBu && kesim.length === 1 && i <= 3) { kesim.push(i); continue; }   // başlığın hemen altında, önceki sayfadan süren satır
      if (!ilkDolu || dolu.length < 2) continue;
      if (!dolu.every(function (t) { return /^[0-9A-ZÇĞİÖŞÜ(“"]/.test(t) && !/^[(“"]?[a-zçğıöşü]/.test(t); })) continue;
      var onceki = '';
      for (var k = i - 1; k >= kesim[kesim.length - 1] && !onceki; k--) onceki = hucreMetni(L[k], asil);
      if (asil !== 0 && onceki && !/[.!?:;)…]$/.test(onceki)) continue;
      kesim.push(i);
    }
    if (kesim.length < 2) return [sat];
    var o = [];
    for (var q = 0; q < kesim.length; q++) {
      var a = kesim[q], b = q + 1 < kesim.length ? kesim[q + 1] : L.length, ya = q === 0 ? sat.ya : (L[a - 1].y + L[a].y - L[a].b) / 2, yb = q + 1 < kesim.length ? (L[b - 1].y + L[b].y - L[b].b) / 2 : sat.yb;
      var yeni = { ya: ya, yb: yb, h: sat.h.map(function (hc) { return { x0: hc.x0, x1: hc.x1, P: [] }; }) };
      for (var li = a; li < b; li++) L[li].z.forEach(function (z) { yeni.h[z.c].P.push(z.p); });
      o.push(yeni);
    }
    return o;
  }

  /** Bir sayfanın tabloları ve serbest satırları. */
  function sayfaDuzeni(s) {
    var H = cizgiBirlestir(s.yatay.filter(function (c) { return c.x1 - c.x0 >= 4; }), 'y', 'x0', 'x1').filter(function (c) { return c.x1 - c.x0 >= 18; });
    var V = cizgiBirlestir(s.dikey.filter(function (c) { return c.y1 - c.y0 >= 3; }), 'x', 'y0', 'y1').filter(function (c) { return c.y1 - c.y0 >= 6; });
    var bloklar = [], i, j;
    // 1) dikey çizgisi olan tablolar: dikey çizgilerin kapladığı düşey aralıklar
    var Vs = V.slice().sort(function (a, b) { return a.y0 - b.y0; });
    Vs.forEach(function (v) {
      var b = null;
      for (var k = 0; k < bloklar.length; k++) if (v.y0 <= bloklar[k].alt + 2 && v.y1 >= bloklar[k].ust - 2) { b = bloklar[k]; break; }
      if (!b) { b = { ust: v.y0, alt: v.y1, V: [], H: [] }; bloklar.push(b); }
      b.ust = Math.min(b.ust, v.y0); b.alt = Math.max(b.alt, v.y1); b.V.push(v);
    });
    bloklar = bloklar.filter(function (b) { return b.V.length >= 2; });
    var kullanildi = [];
    bloklar.forEach(function (b) {
      b.sol = Math.min.apply(null, b.V.map(function (v) { return v.x; })); b.sag = Math.max.apply(null, b.V.map(function (v) { return v.x; }));
      H.forEach(function (h, hi) { if (h.y >= b.ust - 2.5 && h.y <= b.alt + 2.5 && Math.min(h.x1, b.sag) - Math.max(h.x0, b.sol) > 0.3 * (b.sag - b.sol)) { b.H.push(h); kullanildi[hi] = 1; } });
    });
    // 2) yalnız yatay çizgili tablolar: uçları aynı hizada, ardışık en az üç çizgi
    var Hk = H.filter(function (h, hi) { return !kullanildi[hi]; }).sort(function (a, b) { return a.y - b.y; }), grup = [];
    var kapat = function () {
      if (grup.length >= 3) bloklar.push({ ust: grup[0].y, alt: grup[grup.length - 1].y, sol: Math.min.apply(null, grup.map(function (g) { return g.x0; })), sag: Math.max.apply(null, grup.map(function (g) { return g.x1; })), V: [], H: grup, yatayli: true });
      grup = [];
    };
    Hk.forEach(function (h) {
      if (grup.length && (Math.abs(h.x0 - grup[0].x0) > 4 || Math.abs(h.x1 - grup[0].x1) > 4 || h.y - grup[grup.length - 1].y > 0.45 * s.h)) kapat();
      grup.push(h);
    });
    kapat();
    // Yalnız yatay çizgili tabloda çizgi satırın ALTINDADIR: ilk satır ilk çizginin üstünde kalır; sayfa sonunda bölünen satırın altında da
    // çizgi yoktur. Çizgiye bitişik, birden çok sütuna yayılan satırlar tabloya katılır (tabloyu izleyen düz paragraf katılmaz).
    bloklar.forEach(function (b) {
      if (!b.yatayli) return;
      [-1, 1].forEach(function (yon) {
        var sinir = yon < 0 ? b.ust : b.alt;
        var L = s.parca.filter(function (p) { var xo = (p.x0 + p.x1) / 2; return (yon < 0 ? p.y <= sinir + 0.5 : p.y - p.b * 0.3 >= sinir - 0.5) && xo >= b.sol - 3 && xo <= b.sag + 3 && !bloklar.some(function (z) { return z !== b && p.y >= z.ust && p.y <= z.alt + 1; }); })
          .sort(function (a, c) { return yon < 0 ? c.y - a.y : a.y - c.y; });
        if (!L.length || Math.abs(sinir - L[0].y) > Math.max(20, L[0].b * 2.6)) return;
        var ilk = L.filter(function (p) { return Math.abs(p.y - L[0].y) <= p.b * 0.36; }).sort(function (a, c) { return a.x0 - c.x0; }), cok = false;
        for (var q = 1; q < ilk.length; q++) if (ilk[q].x0 - ilk[q - 1].x1 >= 10) cok = true;
        if (!cok) return;
        var son = L[0], uc = yon < 0 ? son.y - son.b : son.y + son.b * 0.35;
        for (var u = 1; u < L.length; u++) { if (Math.abs(son.y - L[u].y) > Math.max(son.b, L[u].b) * 1.45) break; son = L[u]; uc = yon < 0 ? Math.min(uc, son.y - son.b) : Math.max(uc, son.y + son.b * 0.35); }
        uc += yon * 1.5;
        b.H = b.H.concat([{ y: uc, x0: b.sol, x1: b.sag, ek: [], sanal: true }]);
        if (yon < 0) b.ust = uc; else b.alt = uc;
      });
    });
    // Hiç çizgisi olmayan tablo: çok sütunlu satırların aralarındaki boşluklar aynı hizadaysa orası bir tablodur (sütunlar boş şeritlerden).
    (function () {
      var disarda = s.parca.filter(function (p) { var yr = p.y - p.b * 0.3; return !bloklar.some(function (b) { return yr >= b.ust - 1 && yr <= b.alt + 1; }); }).sort(function (a, c) { return a.y - c.y || a.x0 - c.x0; });
      var L = [], cur = null;
      disarda.forEach(function (p) { if (cur && Math.abs(p.y - cur.y) <= Math.max(p.b, cur.b) * 0.36) cur.p.push(p); else { cur = { y: p.y, b: p.b, p: [p] }; L.push(cur); } });
      var merkez = [];
      L.forEach(function (l) { l.p.sort(function (a, c) { return a.x0 - c.x0; }); l.ara = []; for (var q = 1; q < l.p.length; q++) if (l.p[q].x0 - l.p[q - 1].x1 >= 10) { l.ara.push([l.p[q - 1].x1, l.p[q].x0]); merkez.push(l.p[q].x0); } });
      if (merkez.length < 4) return;
      // sütun başlangıçları: çok sütunlu satırlarda yinelenen sol kenarlar
      var aday = kume(merkez, 3).filter(function (x) { var n = 0; merkez.forEach(function (m) { if (Math.abs(m - x) <= 3) n++; }); return n >= 4; });
      if (!aday.length) return;
      var gecer = function (l) { return aday.every(function (x) { return !l.p.some(function (p) { return p.x0 < x - 4 && p.x1 > x - 1; }); }); };   // hiçbir parça sütun başlangıcını aşmıyor
      var i = 0;
      while (i < L.length) {
        if (!gecer(L[i]) || !L[i].ara.length) { i++; continue; }
        var j = i, cok = 0;
        while (j < L.length && gecer(L[j]) && (j === i || L[j].y - L[j - 1].y <= Math.max(L[j].b, L[j - 1].b) * 2.6)) { if (L[j].ara.length) cok++; j++; }
        if (j - i >= 4 && cok >= 3) {
          var G = L.slice(i, j), hep = []; G.forEach(function (l) { l.p.forEach(function (p) { hep.push(p); }); });
          var sol = Math.min.apply(null, hep.map(function (p) { return p.x0; })) - 2, sag = Math.max.apply(null, hep.map(function (p) { return p.x1; })) + 2, ust = G[0].y - G[0].b - 1, alt = G[G.length - 1].y + G[G.length - 1].b * 0.35 + 1;
          bloklar.push({ ust: ust, alt: alt, sol: sol, sag: sag, V: [], H: [{ y: ust, x0: sol, x1: sag, ek: [] }, { y: alt, x0: sol, x1: sag, ek: [] }], seritX: aday.filter(function (x) { return x > sol + 8 && x < sag - 8; }).map(function (x) { return x - 3; }), cizgisiz: true });
        }
        i = Math.max(j, i + 1);
      }
    })();
    bloklar.sort(function (a, b) { return a.ust - b.ust; });
    // parçaları bloklara dağıt
    var serbest = [];
    bloklar.forEach(function (b) { b.P = []; });
    s.parca.forEach(function (p) {
      var yr = p.y - p.b * 0.3, xo = (p.x0 + p.x1) / 2;
      for (var k = 0; k < bloklar.length; k++) { var b = bloklar[k]; if (yr >= b.ust - 1 && yr <= b.alt + 1 && xo >= b.sol - 3 && xo <= b.sag + 3) { b.P.push(p); return; } }
      serbest.push(p);
    });
    var tablolar = [];
    bloklar.forEach(function (b) {
      var Y = kume(b.H.map(function (h) { return h.y; }).concat([b.ust, b.alt]), 2.6);
      var X = kume(b.V.map(function (v) { return v.x; }).concat([b.sol, b.sag]), 2.2), seritli = false;
      if (b.seritX) { X = kume(X.concat(b.seritX), 2.2); seritli = true; }
      else if (X.length <= 2) {   // iç dikey çizgi yok: birleşme yerleri, yoksa boş şeritler
        var ek = []; b.H.forEach(function (h) { h.ek.forEach(function (x) { ek.push(x); }); });
        var adaylar = kume(ek, 2.2).filter(function (x) { var n = 0; ek.forEach(function (e) { if (Math.abs(e - x) <= 2.2) n++; }); return n >= Math.max(2, b.H.length * 0.5); });
        if (!adaylar.length) { adaylar = seritler(b.P, b.sol, b.sag, 7); seritli = true; }
        X = kume(X.concat(adaylar), 2.2);
      }
      if (Y.length < 2 || X.length < 2 || (X.length === 2 && Y.length <= 3)) { b.P.forEach(function (p) { serbest.push(p); }); return; }   // tek sütunlu çerçeve tablo değildir
      var satirlar = [];
      for (var r = 0; r + 1 < Y.length; r++) {
        var ya = Y[r], yb = Y[r + 1];
        // bu bantta geçerli sütun sınırları
        var sinir = X.filter(function (x, xi) {
          if (xi === 0 || xi === X.length - 1 || seritli || !b.V.length) return true;
          return b.V.some(function (v) { return Math.abs(v.x - x) <= 2.2 && Math.min(v.y1, yb) - Math.max(v.y0, ya) >= 0.6 * (yb - ya); }) || (b.V.length <= 2);
        });
        // bandın genişliği: bandı boydan boya geçen dikey çizgilerin en solundaki ve en sağındaki (üst üste duran, genişliği farklı iki tablo
        // ayrılsın; alt alta birleştirilmiş hücrede kısa kalan yatay çizgi sütunu düşürmesin)
        var gecen = b.V.filter(function (v) { return Math.min(v.y1, yb) - Math.max(v.y0, ya) >= 0.6 * (yb - ya); }).map(function (v) { return v.x; });
        if (gecen.length >= 2) {
          var ex0 = Math.min.apply(null, gecen), ex1 = Math.max.apply(null, gecen);
          if (ex1 - ex0 > 20) { sinir = sinir.filter(function (x) { return x > ex0 + 3 && x < ex1 - 3; }); sinir.unshift(ex0); sinir.push(ex1); }
        }
        var hucreler = [];
        for (var c = 0; c + 1 < sinir.length; c++) hucreler.push({ x0: sinir[c], x1: sinir[c + 1], P: [] });
        satirlar.push({ ya: ya, yb: yb, h: hucreler });
      }
      b.P.forEach(function (p) {
        var yr = p.y - p.b * 0.3, xo = (p.x0 + p.x1) / 2, sat = null;
        for (var r2 = 0; r2 < satirlar.length; r2++) if (yr >= satirlar[r2].ya - 0.5 && yr < satirlar[r2].yb + 0.5) { sat = satirlar[r2]; break; }
        if (!sat) sat = yr < satirlar[0].ya ? satirlar[0] : satirlar[satirlar.length - 1];
        var hc = sat.h[sat.h.length - 1];
        for (var c2 = 0; c2 < sat.h.length; c2++) if (xo < sat.h[c2].x1) { hc = sat.h[c2]; break; }
        hc.P.push(p);
      });
      // satırları ayıran yatay çizgi yoksa (bant birden çok satır içeriyorsa) bant yazı satırlarından bölünür
      var bolunmus = [];
      var cizgisizSatir = b.cizgisiz || Y.length <= 3;   // satır çizgisi olan tabloda bant zaten bir satırdır (dikey ortalanmış hücreler yanıltmasın)
      satirlar.forEach(function (sat) { var alt = cizgisizSatir ? bandBol(sat) : [sat]; for (var q = 0; q < alt.length; q++) bolunmus.push(alt[q]); });
      var yatayYok = bolunmus.length > satirlar.length;
      satirlar = bolunmus;
      // alt alta birleştirilmiş hücreler: aradaki yatay çizgi o sütunu kaplamıyorsa üstteki ile alttaki aynı hücredir
      for (var r3 = 0; !yatayYok && r3 + 1 < satirlar.length; r3++) {
        var yy = satirlar[r3].yb;
        satirlar[r3].h.forEach(function (hc) {
          var ortu = 0; b.H.forEach(function (h) { if (Math.abs(h.y - yy) <= 2.6) ortu += Math.max(0, Math.min(h.x1, hc.x1) - Math.max(h.x0, hc.x0)); });
          if (ortu < 0.5 * (hc.x1 - hc.x0)) { var alt = satirlar[r3 + 1].h.filter(function (z) { return Math.min(z.x1, hc.x1) - Math.max(z.x0, hc.x0) > 0.6 * Math.min(z.x1 - z.x0, hc.x1 - hc.x0); })[0]; if (alt) { hc.altla = alt; alt.ustle = hc; } }
        });
      }
      satirlar.forEach(function (sat) { sat.h.forEach(function (hc) { if (hc.ustle) return; var hep = hc.P.slice(), z = hc; while (z.altla) { z = z.altla; hep = hep.concat(z.P); } var m = metinKur(hep); z = hc; z.t = m.t; z.k = m.k; while (z.altla) { z = z.altla; z.t = m.t; z.k = m.k; z.ortak = true; } }); });
      // Üst üste değen iki ayrı tablo (sayfa üst bilgisindeki tablo ile asıl tablo) tek blokta toplanmış olabilir: dış kenarları ya da
      // bütün iç sınırları farklı olan komşu satırlar ayrı tablolardır.
      var parcaT = [], curT = null;
      satirlar.forEach(function (sat) {
        if (!sat.h.some(function (hc) { return hc.t; })) return;
        var on = curT && curT.satir[curT.satir.length - 1], ayri = false;
        if (on) {
          var a = on.h, c2 = sat.h;
          if (Math.abs(a[0].x0 - c2[0].x0) > 4 || Math.abs(a[a.length - 1].x1 - c2[c2.length - 1].x1) > 4) ayri = true;
          else if (a.length > 1 && c2.length > 1 && !a.slice(1).some(function (p) { return c2.slice(1).some(function (q) { return Math.abs(p.x0 - q.x0) <= 3; }); })) ayri = true;
        }
        if (!curT || ayri) { curT = { ust: sat.ya, alt: sat.yb, sol: sat.h[0].x0, sag: sat.h[sat.h.length - 1].x1, X: X, satir: [] }; parcaT.push(curT); }
        curT.satir.push(sat); curT.alt = sat.yb;
      });
      parcaT.forEach(function (t) { tablolar.push(t); });
    });
    // serbest yazı: satırlar
    var satir = [], cur = null;
    serbest.sort(function (a, b) { return a.y - b.y || a.x0 - b.x0; }).forEach(function (p) {
      if (cur && Math.abs(p.y - cur.y) <= Math.max(p.b, cur.b) * 0.36) cur.p.push(p);
      else { cur = { y: p.y, b: p.b, p: [p] }; satir.push(cur); }
    });
    satir.forEach(function (l) {
      l.t = satirMetni(l.p);
      l.x0 = l.p[0].x0; l.x1 = Math.max.apply(null, l.p.map(function (p) { return p.x1; })); l.b = Math.max.apply(null, l.p.map(function (p) { return p.b; }));
      l.k = l.p.every(function (p) { return p.k; });
      // satır kalın yazıyla başlayıp düz yazıyla sürüyorsa kalın bölüm maddenin başlığıdır (“Astım: …”)
      var kn = 0; while (kn < l.p.length && l.p[kn].k) kn++;
      l.kalinOn = kn > 0 && kn < l.p.length ? satirMetni(l.p.slice(0, kn)) : '';
    });
    return { tablo: tablolar, satir: satir.filter(function (l) { return l.t; }) };
  }

  var IM = /^(?:\d{1,3}[.)]|\d{1,2}(?:\.\d{1,2}){1,3}\.?|[a-zçğıöşü][.)]|[A-ZÇĞİÖŞÜ][.)]|[-–—•▪●◦■□*·])\s+/;
  function sayisiz(t) { return KR.duz(t).replace(/\d+/g, '#').replace(/\s+/g, ' ').trim(); }

  /** PDFOku sonucundan belge: { surum, sayfaSayisi, sutun: [adlar] | null, madde: [{ s, s2, tur: 'satir' | 'paragraf' | 'baslik', b, h: [..] | null, m, g }], bilgi, sayi } */
  KR.belgeKur = function (pdf, o) {
    o = o || {};
    var D = pdf.sayfa.map(sayfaDuzeni), ns = D.length, i;
    // ---- üst ve alt bilgi: sayfaların çoğunda aynı yerde yinelenen satırlar ----
    if (ns >= 2) {
      var say = {}, esik = ns >= 3 ? Math.max(3, Math.ceil(ns * 0.6)) : 2, pay = ns >= 3 ? 0.14 : 0.1;   // iki sayfalı belgede yalnız iki sayfada da olan, kenardaki satır
      D.forEach(function (d, si) { var gor = {}; d.satir.forEach(function (l) { var a = Math.round(l.y / 5) + '|' + sayisiz(l.t); if (!gor[a]) { gor[a] = 1; say[a] = (say[a] || 0) + 1; } l.anahtar = a; }); });
      D.forEach(function (d, si) { d.satir = d.satir.filter(function (l) { var kenar = l.y < pdf.sayfa[si].h * pay || l.y > pdf.sayfa[si].h * (1 - pay + 0.02); return !(kenar && say[l.anahtar] >= esik); }); });
    }
    D.forEach(function (d, si) { var h = pdf.sayfa[si].h; d.satir = d.satir.filter(function (l) { return !((l.y < h * 0.1 || l.y > h * 0.9) && /^(sayfa\s*)?[-–]?\s*\d{1,4}\s*[-–]?(\s*\/\s*\d{1,4})?$/i.test(l.t.trim())); }); });
    // ---- sayfa üst / alt bilgisindeki tablo: sayfaların çoğunda aynı yerde, aynı içerikle yinelenir ----
    if (ns >= 2) {
      var tsay = {};
      D.forEach(function (d) { d.tablo.forEach(function (t) { t.imza = Math.round(t.ust / 6) + '|' + sayisiz(t.satir.map(function (r) { return r.h.map(function (h) { return h.t; }).join('|'); }).join('/')); tsay[t.imza] = (tsay[t.imza] || 0) + 1; }); });
      D.forEach(function (d, si) { var h = pdf.sayfa[si].h; d.tablo = d.tablo.filter(function (t) { return !(tsay[t.imza] >= Math.max(2, Math.ceil(ns * 0.6)) && (t.alt < h * 0.3 || t.ust > h * 0.8)); }); });
    }
    // ---- tablo aileleri ----
    // Aynı sütun düzenindeki tablolar bir ailedir: sayfalara bölünen tek tablo ya da belgede aynı kalıpla yinelenen tablolar. Her ailenin kendi
    // başlık satırı, sütun adları, başlık sütunu ve grup sütunları vardır; farklı düzendeki bir tablonun hücresi başka tablonun sütun adını almaz.
    var tumTablolar = [], aileler = [];
    var ayniDuzen = function (a, b) {   // sütunlar karşılıklı olarak en az yarı yarıya örtüşüyor mu (çizgisiz tabloda sınırlar sayfadan sayfaya oynar)
      if (a.length !== b.length) return false;
      for (var c = 0; c < a.length; c++) if (Math.min(a[c].x1, b[c].x1) - Math.max(a[c].x0, b[c].x0) < 0.5 * Math.min(a[c].x1 - a[c].x0, b[c].x1 - b[c].x0)) return false;
      return true;
    };
    var satirAnahtar = function (r) { return sayisiz(r.h.map(function (h) { return h.t; }).join('|')); };
    D.forEach(function (d, si) {
      d.tablo.forEach(function (t) {
        t.s = si + 1; tumTablolar.push(t);
        var kalip = {}, en = null;   // tablonun sütun düzeni: en sık görülen hücre sınırları
        t.satir.forEach(function (r) { if (r.h.length < 2) return; var a = r.h.map(function (h) { return Math.round(h.x0 / 3); }).join(','); (kalip[a] = kalip[a] || { n: 0, r: r }).n++; });
        for (var ka in kalip) if (!en || kalip[ka].n > en.n || (kalip[ka].n === en.n && kalip[ka].r.h.length > en.r.h.length)) en = kalip[ka];
        if (!en) return;   // tek sütunlu tablo: satırları düz yazı maddesi olur
        var kal = en.r.h.map(function (h) { return { x0: h.x0, x1: h.x1 }; }), F = null;
        for (var f = 0; f < aileler.length && !F; f++) if (ayniDuzen(aileler[f].kal, kal)) F = aileler[f];
        if (!F) { F = { no: aileler.length, kal: kal, tablo: [], ilkler: {}, n: 0, sonGrup: {} }; aileler.push(F); }
        t.aile = F; F.tablo.push(t); t.ilkAnahtar = satirAnahtar(t.satir[0]); F.ilkler[t.ilkAnahtar] = (F.ilkler[t.ilkAnahtar] || 0) + 1;
      });
    });
    aileler.forEach(function (F) {
      // başlık satırı: ailenin tablolarında (sayfalarda) yinelenen ilk satır; yoksa ilk tablonun başlığa benzeyen ilk satırı
      var baslik = null, ilkT = F.tablo[0];
      F.tablo.forEach(function (t) { if (!baslik && F.ilkler[t.ilkAnahtar] >= 2 && t.satir[0].h.length >= 2) baslik = t.satir[0]; });
      if (!baslik) {
        var hc = ilkT.satir[0].h;
        if (hc.length >= 2 && hc.every(function (h) { return h.t && h.t.length <= 48 && !/[.;]$/.test(h.t) && h.t.split(/\s+/).length <= 6; }) && (hc.every(function (h) { return h.k; }) || ilkT.satir.length >= 3)) baslik = ilkT.satir[0];
      }
      F.baslikAnahtar = baslik ? satirAnahtar(baslik) : null;
      // sütunlar: başlık satırının hücreleri; başlık yoksa en sık görülen hücre sınırları (adsız)
      var sutun = F.sutun = baslik ? baslik.h.map(function (h) { return { ad: h.t, x0: h.x0, x1: h.x1 }; }) : F.kal.map(function (k) { return { ad: '', x0: k.x0, x1: k.x1 }; }), ns2 = sutun.length;
      F.dagit = function (r) {   // satırın hücreleri → ailenin sütunları
        var o2 = []; for (var c = 0; c < ns2; c++) o2.push('');
        r.h.forEach(function (h) {
          var eniyi = -1, pay = 0;
          for (var c = 0; c < ns2; c++) { var p = Math.min(h.x1, sutun[c].x1) - Math.max(h.x0, sutun[c].x0); if (p > pay) { pay = p; eniyi = c; } }
          if (eniyi >= 0 && h.t) o2[eniyi] = o2[eniyi] ? o2[eniyi] + ' ' + h.t : h.t;
        });
        return o2;
      };
      // Başlık sütunu: sıra numarası olmayan ve değerleri çoğunlukla birbirinden farklı olan ilk sütun (solundaki “grup” sütunu, alt alta
      // birleştirilmiş hücreleriyle, maddenin bölümü olur).
      F.bs = 0; F.grupS = [];
      if (ns2 >= 2) {
        var deg2 = [], cc; for (cc = 0; cc < ns2; cc++) deg2.push([]);
        F.tablo.forEach(function (t) { t.satir.forEach(function (r) { if (r.h.length < 2 || (F.baslikAnahtar && satirAnahtar(r) === F.baslikAnahtar)) return; var v = F.dagit(r); for (var c = 0; c < ns2; c++) if (v[c]) deg2[c].push(v[c].trim()); }); });
        for (cc = 0; cc < ns2 - 1; cc++) {
          var V2 = deg2[cc]; if (V2.length < 4) break;
          var sayiS = V2.filter(function (v) { return /^\d{1,4}[.)]?$/.test(v); }).length, farkli = Object.keys(V2.reduce(function (o3, v) { o3[v] = 1; return o3; }, {})).length;
          if (sayiS / V2.length >= 0.8) { F.bs = cc + 1; continue; }
          if (farkli / V2.length < 0.5) { F.grupS.push(cc); F.bs = cc + 1; continue; }
          break;
        }
      }
    });
    // ---- maddeler ----
    var madde = [], bolum = '', sonSatir = null, sonAile = null, sonTabloSayfa = 0, unvan = '';
    var ekle = function (m) { m.i = madde.length; madde.push(m); return m; };
    D.forEach(function (d, si) {
      var sn = si + 1, parcalar = [];
      d.tablo.forEach(function (t) { parcalar.push({ y: t.ust, tablo: t }); });
      // serbest satırlar → bloklar (tabloların arasındaki bölgeler ayrı ayrı)
      var govde = ort(d.satir.map(function (l) { return l.b; }).concat([10])), onceki = null, blok = null, bloklar2 = [];
      var sagKenar = d.satir.length ? Math.max.apply(null, d.satir.map(function (l) { return l.x1; })) : 0, solKenar = d.satir.length ? Math.min.apply(null, d.satir.map(function (l) { return l.x0; })) : 0;
      d.satir.forEach(function (l) {
        var baslikMi = (l.k || l.b >= govde * 1.18) && l.t.length <= 110 && !/[.;,:]$/.test(l.t.replace(/\s+$/, '')) || (l.k && l.t.length <= 60);
        var aralik = blok ? l.y - onceki.y : 0, arada = blok && d.tablo.some(function (t) { return t.ust > onceki.y && t.ust < l.y; });
        var yeni = !blok || arada || baslikMi !== blok.baslik || Math.abs(l.b - onceki.b) > 1.2 || aralik > Math.max(l.b, onceki.b) * 1.62 ||
          (!baslikMi && (IM.test(l.t) || (onceki.x1 < solKenar + (sagKenar - solKenar) * 0.72 && /[.:;!?]$/.test(onceki.t))));
        if (yeni) { blok = { y: l.y, satir: [], baslik: baslikMi, b: l.b }; bloklar2.push(blok); }
        blok.satir.push(l); onceki = l;
      });
      bloklar2.forEach(function (b) { parcalar.push({ y: b.y, blok: b }); });
      parcalar.sort(function (a, b) { return a.y - b.y; });
      parcalar.forEach(function (pc) {
        if (pc.blok) {
          var t = '';
          pc.blok.satir.forEach(function (l) { if (!t) t = l.t; else if (/[A-Za-zÇĞİÖŞÜçğıöşü]-$/.test(t) && /^[a-zçğıöşü]/.test(l.t)) t = t.slice(0, -1) + l.t; else t += ' ' + l.t; });
          if (pc.blok.baslik) {
            if (!madde.length && sn === 1) { unvan = t; ekle({ s: sn, tur: 'baslik', b: t, h: null, m: '', g: '' }); return; }   // belgenin adı: bölüm değildir
            if (!/^(.|\d+)$/.test(t.trim())) { bolum = t; ekle({ s: sn, tur: 'baslik', b: t, h: null, m: '', g: '' }); } else bolum = ''; return;
          }
          // “12. Astım: Geçici ret. …” → başlık “Astım”
          var b0 = '', m0 = /^(?:(?:\d{1,3}[.)]|\d{1,2}(?:\.\d{1,2}){1,3}\.?|[-–—•▪●◦■□*·])\s+)?([^:.;]{2,70}):\s+\S/.exec(t), ko = pc.blok.satir[0].kalinOn;
          if (ko && ko.length <= 90) b0 = ko.replace(IM, '').replace(/\s*[:–—-]\s*$/, '').trim();
          if (!b0 && m0 && m0[1].split(/\s+/).length <= 8) b0 = m0[1].trim();
          ekle({ s: sn, tur: 'paragraf', b: b0, h: null, m: t, g: bolum });
          return;
        }
        var tb = pc.tablo, F = tb.aile || null, ns2 = F ? F.sutun.length : 0, ilkBaslik = !!(F && F.baslikAnahtar && satirAnahtar(tb.satir[0]) === F.baslikAnahtar);
        tb.satir.forEach(function (r, ri) {
          var hucre = F ? F.dagit(r) : r.h.map(function (h) { return h.t; });
          if (F && F.baslikAnahtar && satirAnahtar(r) === F.baslikAnahtar) return;   // (yinelenen) başlık satırı
          var dolu = hucre.filter(function (x) { return x; });
          if (!dolu.length) return;
          // tek hücreli, bütün genişlikte satır: bölüm başlığı ya da not
          if (r.h.length === 1 && (ns2 >= 2 || aileler.length)) {
            var tt = r.h[0].t;
            if (tt.length <= 70 && (r.h[0].k || tt.split(/\s+/).length <= 5) && !/[.;]$/.test(tt)) { bolum = /^(.|\d+)$/.test(tt.trim()) ? '' : tt; if (bolum) ekle({ s: sn, tur: 'baslik', b: tt, h: null, m: '', g: '' }); sonSatir = null; return; }
            ekle({ s: sn, tur: 'paragraf', b: '', h: null, m: tt, g: bolum }); sonSatir = null; return;
          }
          // önceki sayfada başlayıp bu sayfada süren satır: başlık hücresi boş, tablo sayfanın başında
          if (F && sonSatir && sonAile === F && sonTabloSayfa === sn - 1 && tb.ust < pdf.sayfa[si].h * 0.3 && ri === (ilkBaslik ? 1 : 0) && !hucre[F.bs] && hucre.length === sonSatir.h.length) {
            for (var c = 0; c < hucre.length; c++) if (hucre[c]) sonSatir.h[c] = sonSatir.h[c] ? birlestirMetin(sonSatir.h[c], hucre[c]) : hucre[c];
            sonSatir.s2 = sn; return;
          }
          if (hucre.length < 2) {   // tek sütunlu tablo: her satır bir madde
            var tm = /^([^:.;]{2,70}):\s+\S/.exec(dolu[0]);
            ekle({ s: sn, tur: 'paragraf', b: tm && tm[1].split(/\s+/).length <= 8 ? tm[1].trim() : '', h: null, m: dolu[0], g: bolum }); sonSatir = null; sonTabloSayfa = sn; return;
          }
          F.grupS.forEach(function (c) { if (hucre[c]) F.sonGrup[c] = hucre[c]; else if (F.sonGrup[c]) hucre[c] = F.sonGrup[c]; });
          var grupAd = F.grupS.map(function (c) { return hucre[c]; }).filter(function (x) { return x; }).join(' · ');
          sonSatir = ekle({ s: sn, tur: 'satir', b: hucre[F.bs] || dolu[0], h: hucre, m: '', g: grupAd || bolum, t: F.no }); sonAile = F; F.n++;
          sonTabloSayfa = sn;
        });
        if (tb.satir.length) sonTabloSayfa = sn;
      });
    });
    // bütün maddelerde aynı olan bölüm adı bilgi taşımaz (tek başlıklı belge)
    var bolumler = {}; madde.forEach(function (m) { if (m.tur !== 'baslik') bolumler[m.g || ''] = 1; });
    if (Object.keys(bolumler).length <= 1) madde.forEach(function (m) { m.g = ''; });
    var bilgi = pdf.bilgi || {};
    // tablolar: her ailenin sütun adları ve kaç madde verdiği; “ana” en çok maddesi olan (belgenin özeti onunla yazılır)
    var tablolar = aileler.map(function (F) { return { sutun: F.sutun.some(function (x) { return x.ad; }) ? F.sutun.map(function (x) { return x.ad; }) : null, baslikSutun: F.bs, grupSutun: F.grupS, satir: F.n }; });
    var ana = tablolar.reduce(function (en, t, k) { return en < 0 || t.satir > tablolar[en].satir ? k : en; }, -1), A0 = ana >= 0 ? tablolar[ana] : null;
    return { surum: KR.SURUM, unvan: unvan, sayfaSayisi: ns, tablolar: tablolar, ana: ana, sutun: A0 ? A0.sutun : null, baslikSutun: A0 ? A0.baslikSutun : 0, grupSutun: A0 ? A0.grupSutun : [], madde: madde,
      bilgi: { baslik: bilgi.baslik || '', uretici: bilgi.uretici || '', olusturan: bilgi.olusturan || '', tarih: bilgi.tarih || '', pdfSurum: bilgi.surum || '', korumali: bilgi.korumali || '' },
      sayi: { satir: madde.filter(function (m) { return m.tur === 'satir'; }).length, paragraf: madde.filter(function (m) { return m.tur === 'paragraf'; }).length, baslik: madde.filter(function (m) { return m.tur === 'baslik'; }).length,
        harf: bilgi.harf || 0, cozulemeyen: bilgi.cozulemeyen || 0, resim: bilgi.resim || 0, tablo: tumTablolar.length } };
  };
  /** Maddenin tablosu: { sutun: [adlar] | null, baslikSutun, grupSutun } (tablo satırı olmayan maddede belgenin ana tablosu) */
  KR.tablo = function (belge, m) {
    var t = belge.tablolar && m && m.t != null ? belge.tablolar[m.t] : null;
    return t || { sutun: belge.sutun || null, baslikSutun: belge.baslikSutun || 0, grupSutun: belge.grupSutun || [] };
  };
  function birlestirMetin(a, b) { return /[A-Za-zÇĞİÖŞÜçğıöşü]-$/.test(a) && /^[a-zçğıöşü]/.test(b) ? a.slice(0, -1) + b : a + ' ' + b; }

  /** Belgenin okunabilirliği: { ok, neden: 'tarama' | 'bos' | 'cozulemedi' | '' } */
  KR.durum = function (pdf) {
    var b = pdf.bilgi || {}, ns = pdf.sayfa.length || 1;
    if ((b.harf || 0) < ns * 25) return { ok: false, neden: b.resim ? 'tarama' : 'bos' };
    if ((b.cozulemeyen || 0) > (b.harf || 0)) return { ok: false, neden: 'cozulemedi' };
    return { ok: true, neden: '' };
  };

  /* ================= arama ================= */
  // sorudaki işlevsiz kelimeler (yalın biçimde); soru cümlesi yazılabilsin diye
  var DURAK = {};
  ('ve veya ya da de ile mi mu bir bu su o icin olan olarak gibi ne nedir nasil hangi var yok olur olabilir olabilirmi olurmu edilir edilirmi eder olmak ise ama fakat ancak cok daha en kadar her hem ki diye midir mudur dir dur ' +
    'kabul ret red durum durumu durumunda hakkinda ilgili sonra once yapabilir yapilir verebilir bagis bagisi yapar engel engelmi lutfen acaba kimse insan birisi biri')
    .split(' ').forEach(function (k) { DURAK[k] = 1; });
  var DURAK_GOVDE = ['bagisci', 'donor', 'verici', 'aday', 'kisi', 'hasta', 'hastalik'];   // çekimli biçimleriyle (bağışçısı, hastalığı …)
  function durakMi(d) { return !!DURAK[d] || DURAK_GOVDE.some(function (g) { return KR.ayni(d, g); }); }
  // birlikte aranan terimler: halk arasındaki ad ↔ tıbbi ad, yazım türevleri (kelime ya da kelime öbeği)
  // Terimler Türkçe yazımıyla durur: belgede aynı yazımla aranır (diş terimi “yurt dışı”ndaki dışı bulmaz); soru harfsiz de yazılabilir (dis, seker).
  var ES_ANLAM = [
    'diyabet|diabet|diabetes|şeker hastalığı|şeker', 'hipertansiyon|yüksek tansiyon|tansiyon yüksekliği|tansiyon', 'hipotansiyon|düşük tansiyon', 'hepatit|sarılık', 'tüberküloz|verem', 'epilepsi|sara',
    'gebelik|hamilelik|gebe|hamile', 'emzirme|laktasyon|emziren', 'dövme|tatuaj', 'piercing|pirsing', 'ameliyat|cerrahi|operasyon', 'anemi|kansızlık', 'alerji|allerji', 'sıtma|malarya|malaria', 'frengi|sifiliz|sifilis',
    'hiv|aids', 'guatr|tiroid', 'transfüzyon|kan nakli', 'organ nakli|transplantasyon', 'kanser|malignite|malign|tümör', 'kalp krizi|miyokard enfarktüsü|enfarktüs|infarktüs', 'inme|felç', 'astım|astma',
    'kilo|ağırlık|vücut kitle indeksi|vki|bmi', 'kan sulandırıcı|antikoagülan', 'aşı|aşılama', 'uyuşturucu|madde kullanımı|madde bağımlılığı', 'psikiyatrik|ruhsal|psikolojik', 'böbrek|renal', 'karaciğer|hepatik',
    'akciğer|pulmoner', 'kalp|kardiyak', 'sedef|psoriazis|psoriasis', 'çölyak|gluten', 'diş|dental', 'fıtık|herni', 'kırık|fraktür', 'covid|koronavirüs|korona', 'grip|influenza', 'kolesterol|hiperlipidemi',
    'zona|herpes zoster', 'suçiçeği|varisella', 'talasemi|akdeniz anemisi', 'ms|multipl skleroz', 'ilaç|medikasyon', 'romatizma|romatoid', 'sigara|tütün', 'alkol|alkolizm'
  ].map(function (g) { return g.split('|').map(function (o) { return o.split(' ').map(function (w) { return { x: w, d: KR.duz(w) }; }); }); });
  function sapkasiz(t) { return t.replace(/â/g, 'a').replace(/î/g, 'i').replace(/û/g, 'u'); }
  /* Yazım karşılaştırması. aX: bir kelimenin olası yazımları (yalın uzunluğu aUz), bX: öbür kelimenin olası yazımları (yalın uzunluğu bUz).
   * İkisi, b’nin bas konumundan başlayan uz harfte aynı yazılmış mı? Şapka (â, î, û) ve gövde sonundaki ç / c (ilaç, ilacı) fark sayılmaz.
   * Yalın biçimle harf harf eşleşmeyen yazım (uzunluğu farklı) karşılaştırılamaz: aynı sayılır. */
  function yazimAyni(aX, aUz, bX, bUz, bas, uz) {
    if (!aX || !bX) return true;
    var son = uz - 1, denenen = 0;
    for (var p = 0; p < bX.length; p++) {
      if (bX[p].length !== bUz) continue;
      var b2 = sapkasiz(bX[p].substr(bas, uz));
      for (var k = 0; k < aX.length; k++) {
        if (aX[k].length !== aUz) continue;
        denenen++;
        var a2 = sapkasiz(aX[k].slice(0, uz));
        if (a2 === b2 || (son >= 0 && a2.slice(0, son) === b2.slice(0, son) && /^(?:çc|cç)$/.test(a2.charAt(son) + b2.charAt(son)))) return true;
      }
    }
    return !denenen;
  }
  // soru kelimesi terimin kelimesi mi: yalın biçimde çekimi; soru Türkçe harfiyle yazılmışsa yazımı da tutmalı (“dışı”, “diş” terimi değildir)
  function terimKelime(w, t) {
    if (!KR.ayni(w.d, t.d)) return false;
    if (!w.q || !w.q.kesin) return true;
    var n = 0; while (n < w.d.length && n < t.d.length && w.d.charCodeAt(n) === t.d.charCodeAt(n)) n++;
    return yazimAyni(w.q.x, w.d.length, [t.x], t.d.length, 0, n);
  }
  // sorunun i. kelimesinden başlayan en uzun terim: → { grup, obek, uz } | null
  function terimBul(W, i) {
    for (var n = Math.min(3, W.length - i); n >= 1; n--)
      for (var gi = 0; gi < ES_ANLAM.length; gi++) for (var oi = 0; oi < ES_ANLAM[gi].length; oi++) {
        var obek = ES_ANLAM[gi][oi]; if (obek.length !== n) continue;
        var tuttu = true; for (var k = 0; k < n && tuttu; k++) tuttu = terimKelime(W[i + k], obek[k]);
        if (!tuttu && n === 2) tuttu = terimKelime(W[i], obek[1]) && terimKelime(W[i + 1], obek[0]);   // iki kelime ters sırada da olur (tansiyonu yüksek)
        if (tuttu) return { grup: gi, obek: oi, uz: n };
      }
    return null;
  }

  var TRHARF = /[çğöşüÇĞÖŞÜİı]/;   // Türkçe harf yazıldığının kanıtı (büyük “I” kanıt değildir: Türkçe harfsiz yazıda da geçer)
  /** Arama dizini: belge bir kez dizinlenir. */
  KR.dizinKur = function (belge) {
    var M = belge.madde, N = M.length, giris = [], sozluk = Object.create(null), duzVar = Object.create(null), toplam = 0, trli = 0;
    for (var i = 0; i < N; i++) {
      var m = M[i], alan = [], e = { k: Object.create(null), n: 0 };
      alan.push([m.b, 3]);
      if (m.g) alan.push([m.g, 1.2]);
      if (m.h) { var tb = KR.tablo(belge, m); m.h.forEach(function (x, c) { if (x && c !== tb.baslikSutun && tb.grupSutun.indexOf(c) < 0) alan.push([x, 1]); }); }
      if (m.m) alan.push([m.m, 1]);
      alan.forEach(function (a) {
        KR.kelimeler(a[0]).forEach(function (w) {
          var ham = a[0].slice(w.a, w.b), x = kucuk(ham);   // x: kelimenin belgedeki yazımı (küçük harfle); d: yalın biçimi
          e.k[x] = (e.k[x] || 0) + a[1]; e.n++; if (TRHARF.test(ham)) trli++;
          var sz = sozluk[x] || (sozluk[x] = { d: w.d, m: [], x: [x] });
          // büyük harfle yazılmış kısa kelimede “I” Türkçe (ı) olmayabilir: yabancı kısaltma (HIV, AIDS, BMI) iki yazımıyla da tanınır
          if (sz.x.length === 1 && /^[A-Z]{2,6}$/.test(ham) && ham.indexOf('I') >= 0) sz.x.push(ham.toLowerCase());
          if (sz.m[sz.m.length - 1] !== i) sz.m.push(i);
          duzVar[w.d] = 1;
        });
      });
      e.bk = KR.kelimeler(m.b).map(function (w) { return kucuk(m.b.slice(w.a, w.b)); }); e.bkA = e.bk.join(' ');
      giris.push(e); toplam += e.n;
    }
    // harfsiz: belge Türkçe harf kullanmadan yazılmış (kelimelerinin yüzde ikisinden azında ç, ğ, ı, ö, ş, ü var). Böyle belgede Türkçe harfiyle
    // yazılan soru da harfsiz yazılmış kelimeyi bulur (dövme → dovme); yoksa hiçbir şey bulunamazdı.
    return { belge: belge, giris: giris, sozluk: sozluk, kelime: Object.keys(sozluk), duzVar: duzVar, N: N, ortBoy: N ? toplam / N : 1, harfsiz: toplam > 0 && trli / toplam < 0.02 };
  };
  function uzaklik(a, b, sinir) {   // düzenleme uzaklığı (sınırı aşarsa sinir + 1); yer değiştirmiş iki harf tek hata
    var la = a.length, lb = b.length;
    if (Math.abs(la - lb) > sinir) return sinir + 1;
    var on = [], i, j;
    for (j = 0; j <= lb; j++) on[j] = j;
    for (i = 1; i <= la; i++) {
      var cur = [i], enaz = i, ca = a.charCodeAt(i - 1);
      for (j = 1; j <= lb; j++) {
        var v = Math.min(on[j] + 1, cur[j - 1] + 1, on[j - 1] + (ca === b.charCodeAt(j - 1) ? 0 : 1));
        if (i > 1 && j > 1 && ca === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === b.charCodeAt(j - 1)) v = Math.min(v, on.eski[j - 2] + 1);
        cur[j] = v; if (v < enaz) enaz = v;
      }
      if (enaz > sinir) return sinir + 1;
      cur.eski = on; on = cur;
    }
    return on[lb];
  }
  // Soru kelimesi: { d: yalın biçim, x: yazıldığı biçimler (büyük “I” Türkçe klavyede ı, başka klavyede i olabilir), kesin: Türkçe harf yazılmış mı }
  function soruKelime(ham) {
    var x1 = kucuk(ham), x2 = String(ham).replace(/İ/g, 'i').toLowerCase();
    return { d: KR.duz(ham), x: x1 === x2 ? [x1] : [x1, x2], kesin: TRHARF.test(ham) };
  }
  // Bir soru kelimesine belgede karşılık gelen kelimeler: { belgedeki yazım: nitelik }. 1: aynısı · 0,92: çekimli biçimi · 0,8–0,6: yazılmakta olan
  // kelimenin devamı, içinde geçtiği birleşik kelime · 0,55–0,42: yazım hatası (yalnız başka karşılık yoksa).
  // Türkçe harf: harfsiz yazılan soru (seker) Türkçe harflisini (şeker) bulur. Türkçe harfiyle yazılan soru (diş) yalnız aynı yazımı bulur (dış
  // değil); harfsiz yazılan sorunun aynı yazımı belgede varsa (sinir) yalnız o bulunur (sınır değil). Belgenin kendisi Türkçe harf
  // kullanmadan yazılmışsa (X.harfsiz) Türkçe harfiyle yazılan soru da harfsiz yazımı bulur.
  function adaylar(X, q, sonKelime, yalnizCekim) {
    var d = q.d, o = Object.create(null), tamVar = false, buldu = false, i, v, vd, L = X.kelime, bilinen = function (g) { return !!X.duzVar[g]; };
    var uyar = function (v2, vd2, bas, uz) { return yazimAyni(q.x, d.length, X.sozluk[v2].x, vd2.length, bas, uz); };   // sorunun yazımı belgedeki yazımla aynı mı
    // tamVar: sorunun yazımıyla aynı yazılmış kelime (kendisi ya da çekimi) belgede var
    var ekle = function (nitelik, tam) { o[v] = { q: nitelik, tam: tam }; buldu = true; if (tam && nitelik >= 0.9) tamVar = true; };
    for (i = 0; i < L.length; i++) {
      v = L[i]; vd = X.sozluk[v].d;
      if (vd === d) ekle(1, uyar(v, vd, 0, d.length));
      else if (KR.ayni(d, vd, bilinen)) { var n = 0; while (n < d.length && n < vd.length && d.charCodeAt(n) === vd.charCodeAt(n)) n++; ekle(0.92, uyar(v, vd, 0, n)); }
      else if (yalnizCekim) continue;
      else if (d.length >= (sonKelime ? 2 : 3) && vd.length > d.length && vd.lastIndexOf(d, 0) === 0) ekle(d.length >= 4 ? 0.8 : 0.62, uyar(v, vd, 0, d.length));
      else if (d.length >= 5 && vd.length > d.length && vd.indexOf(d) > 0) ekle(0.6, uyar(v, vd, vd.indexOf(d), d.length));
    }
    var cik = Object.create(null), kk;
    buldu = false;
    var kesin = q.kesin && !X.harfsiz;
    for (kk in o) if (o[kk].tam || !(kesin || tamVar)) { cik[kk] = o[kk].q; buldu = true; }
    if (!buldu && !yalnizCekim && d.length >= 5 && !/\d/.test(d)) {   // yazım hatası (Türkçe harfi farklı yazılan uzun kelime de buraya düşer: sınır / sinir)
      var sinir = d.length >= 8 ? 2 : 1;
      for (i = 0; i < L.length; i++) { v = L[i]; vd = X.sozluk[v].d; if (vd.length < 4) continue; var u = uzaklik(d, vd, sinir); if (u <= sinir) cik[v] = u <= 1 ? 0.55 : 0.42; }
    }
    return cik;
  }
  /** Soruyu çözer: kavramlar (her biri seçeneklerden oluşur; seçenek bir ya da birkaç kelimedir). */
  KR.soruCoz = function (X, soru) {
    var W = KR.kelimeler(soru); W.forEach(function (w) { w.q = soruKelime(soru.slice(w.a, w.b)); });
    var anlamli = W.filter(function (w) { return !durakMi(w.d); });
    if (!anlamli.length) anlamli = W.filter(function (w) { return w.d.length > 1; });
    var kavram = [], i = 0;
    while (i < anlamli.length) {
      var T = terimBul(anlamli, i), uz = T ? T.uz : 1, kendisi = anlamli.slice(i, i + uz), son = i + uz >= anlamli.length && !/\s$/.test(soru);
      var K = { yazilan: kendisi.map(function (w) { return w.d; }).join(' '), secenek: [] };
      K.secenek.push({ kelime: kendisi.map(function (w, wi) { return adaylar(X, w.q, son && wi === kendisi.length - 1); }), asil: true });
      if (T) ES_ANLAM[T.grup].forEach(function (obek, oi) {
        if (oi === T.obek) return;
        var kel = obek.map(function (t) { var z = adaylar(X, { d: t.d, x: [t.x], kesin: true }, false, true); for (var a in z) z[a] = 0.74; return z; });
        if (kel.every(function (z) { return Object.keys(z).length; })) K.secenek.push({ kelime: kel, asil: false, ad: kel.map(function (z) { return Object.keys(z).sort(function (p, q) { return p.length - q.length; })[0]; }).join(' ') });
      });
      kavram.push(K); i += uz;
    }
    return { kelime: W, kavram: kavram };
  };
  /** Arama. → { sonuc: [{ i, puan, tam: belgede geçen bütün soru kelimeleri bu maddede, es: { eşleşen kelimeler, belgedeki yazımıyla } }], toplam, kavram, ilgili: [birlikte aranan terimler], oneri: [yakın yazımlar], yok: [belgede geçmeyen soru kelimeleri] } */
  KR.ara = function (X, soru, o) {
    o = o || {};
    var S = KR.soruCoz(X, soru), K = S.kavram, N = X.N, sonuc = [];
    if (!K.length) return { sonuc: [], toplam: 0, kavram: K, ilgili: [], oneri: [], yok: [], bos: true };
    // kavram başına: madde → en iyi seçenek
    var es = K.map(function (kv) {
      var harita = Object.create(null);
      kv.secenek.forEach(function (sc) {
        var liste = null;
        sc.kelime.forEach(function (adaylari) {
          var bu = Object.create(null);
          for (var kel in adaylari) X.sozluk[kel].m.forEach(function (mi) { var g = X.giris[mi].k[kel], v = adaylari[kel]; if (!bu[mi] || bu[mi].q * bu[mi].g < v * g) bu[mi] = { q: v, g: g, kel: [kel] }; else if (bu[mi].kel.indexOf(kel) < 0) bu[mi].kel.push(kel); });
          if (liste === null) liste = bu;
          else { for (var b in liste) { if (!bu[b]) delete liste[b]; else { liste[b].q = Math.min(liste[b].q, bu[b].q); liste[b].g = Math.min(liste[b].g, bu[b].g); liste[b].kel = liste[b].kel.concat(bu[b].kel); } } }
        });
        for (var mi in liste || {}) { var z = liste[mi]; if (!harita[mi] || harita[mi].q * Math.sqrt(harita[mi].g) < z.q * Math.sqrt(z.g)) harita[mi] = { q: z.q, g: z.g, kel: z.kel, asil: sc.asil, ad: sc.ad }; }
      });
      var df = Object.keys(harita).length;
      return { harita: harita, df: df, idf: df ? Math.log(1 + (N - df + 0.5) / (df + 0.5)) : 0 };
    });
    // belgede hiç geçmeyen soru kelimesi sonucu etkilemez; ne olduğu ayrıca bildirilir (yok)
    var topIdf = 0, yok = []; es.forEach(function (e, c) { if (e.df) topIdf += e.idf; else yok.push(K[c].yazilan); });
    if (yok.length === K.length) yok = [];
    var gor = Object.create(null), ilgili = Object.create(null);
    es.forEach(function (e) { for (var mi in e.harita) gor[mi] = 1; });
    for (var mi in gor) {
      var G = X.giris[mi], puan = 0, kapsam = 0, eslesen = Object.create(null), tam = true, boy = 0.45 + 0.55 * G.n / X.ortBoy;
      for (var c = 0; c < es.length; c++) {
        var z = es[c].harita[mi];
        if (!z) { if (es[c].df) tam = false; continue; }
        kapsam += es[c].idf;
        puan += (es[c].idf + 0.05) * z.q * (z.g * 2.2) / (z.g + 1.2 * boy);
        z.kel.forEach(function (k) { eslesen[k] = 1; });
        if (!z.asil && z.ad) ilgili[z.ad] = 1;
      }
      var oran = topIdf ? kapsam / topIdf : 0;
      if (K.length > 1 && oran < 0.45) continue;
      puan *= oran * oran;
      // başlık sorunun kendisiyse ya da soru kelimelerinin hepsi başlıktaysa öne al
      var bk = G.bk, anahtar = Object.keys(eslesen), hepBaslikta = bk.length > 0 && anahtar.every(function (k) { return bk.indexOf(k) >= 0; });
      if (hepBaslikta && tam) puan *= bk.length <= anahtar.length + 1 ? 1.7 : 1.3;
      if (X.belge.madde[mi].tur === 'baslik') puan *= 0.5;
      sonuc.push({ i: +mi, puan: puan, tam: tam, es: eslesen });
    }
    sonuc.sort(function (a, b) { return (b.tam - a.tam) || (b.puan - a.puan) || (a.i - b.i); });
    // aynı başlıklı maddeler (Abse: akut · Abse: kronik) art arda ve belgedeki sırasıyla gelir (puanı başlıktakinin yarısından çok düşük olan hariç)
    var bas = sonuc.slice(0, 200), sirali = [], alindi = {};
    bas.forEach(function (r, n) {
      if (alindi[n]) return;
      var ad = X.giris[r.i].bkA, grup = [r];
      if (ad) for (var n2 = n + 1; n2 < bas.length; n2++) { var r2 = bas[n2]; if (!alindi[n2] && r2.tam === r.tam && r2.puan >= r.puan * 0.6 && X.giris[r2.i].bkA === ad) { alindi[n2] = 1; grup.push(r2); } }
      if (grup.length > 1) grup.sort(function (a, b) { return a.i - b.i; });
      sirali = sirali.concat(grup);
    });
    sonuc = sirali.concat(sonuc.slice(200));
    // hiçbir şey bulunamadıysa: yakın yazımlar
    var oneri = [];
    if (!sonuc.length) {
      S.kelime.forEach(function (w) {
        if (w.d.length < 3 || durakMi(w.d)) return;
        // uzun kelimede iki, kısa kelimede tek harf fark; üç harfli kelimede yalnız Türkçe harfi farklı yazılan (aşi → aşı)
        var enCok = w.d.length >= 8 ? 2 : w.d.length >= 4 ? 1 : 0, eniyi = null, eu = enCok + 1, enAz = Math.min(4, w.d.length);
        X.kelime.forEach(function (v) { var vd = X.sozluk[v].d; if (vd.length < enAz) return; var u = uzaklik(w.d, vd, enCok); if (u < eu) { eu = u; eniyi = v; } });
        if (eniyi && oneri.indexOf(eniyi) < 0) oneri.push(eniyi);
      });
    }
    var sinir = o.sinir || 40;
    return { sonuc: sonuc.slice(0, sinir), toplam: sonuc.length, kavram: K, ilgili: Object.keys(ilgili), oneri: oneri.slice(0, 4), yok: sonuc.length ? yok : [] };
  };
  /** Metinde eşleşen kelimelerin yerleri: [[a, b], …] (es: KR.ara sonucundaki eşleşen kelimeler) */
  KR.isaretler = function (metin, es) {
    var o = [];
    KR.kelimeler(metin).forEach(function (w) { if (es[kucuk(metin.slice(w.a, w.b))]) o.push([w.a, w.b]); });
    return o;
  };
  /** Yazılmaya başlanan kısa soru (bir iki harf): önce o harflerle başlayan başlıklar, sonra içinde o harflerle başlayan kelime geçenler. → [{ i, b, s }] */
  KR.baslikAra = function (belge, soru) {
    var q = KR.duz(soru).replace(/[^0-9a-z]+/g, ' ').trim(), bas = [], ic = [];
    if (!q) return [];
    KR.basliklar(belge).forEach(function (z) {
      var d = KR.duz(z.b).replace(/[^0-9a-z]+/g, ' ').trim();
      if (d.lastIndexOf(q, 0) === 0) bas.push(z); else if ((' ' + d).indexOf(' ' + q) >= 0) ic.push(z);
    });
    return bas.concat(ic);
  };
  /** Başlık listesi (göz atmak için): [{ i, b, s }], Türkçe sıralı */
  KR.basliklar = function (belge) {
    var L = belge.madde.filter(function (m) { return m.b && (m.tur === 'satir' || (m.tur === 'paragraf' && m.b)); }).map(function (m) { return { i: m.i, b: m.b, s: m.s }; });
    var karsilastir = typeof Intl !== 'undefined' && Intl.Collator ? new Intl.Collator('tr').compare : function (a, b) { return a < b ? -1 : a > b ? 1 : 0; };
    return L.sort(function (a, b) { return karsilastir(a.b, b.b) || a.i - b.i; });
  };
  root.KR = KR;
})(typeof window !== 'undefined' ? window : globalThis);
