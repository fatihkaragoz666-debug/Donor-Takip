/* Donör Takip – ek grafikler (KGR): halka, parçalı yatay çubuk (sayı ya da %100), ortalamayla kıyaslı oran çubuğu ve yıl takvimi.
 *
 * Sütun, çizgi, yatay çubuk ve huni app.js’tedir; burası Mihmandarlık istatistiklerinin (js/koor-ist-mih.js) kullandığı öbür biçimlerdir. Hepsi yazı
 * döndürür (HTML / SVG), dışarıdan bir şey yüklemez. Renk tek başına anlam taşımaz: her parçanın adı ve sayısı yazılıdır; aynı veriler kartın tablosundadır.
 *
 *   KGR.halka({ rows: [[ad, sayı, renk]], merkez: yazı }, fmt, yuzde)
 *   KGR.parcali({ se: [{ ad, r }], rows: [{ ad, alt, v: [sayı] }], yuz: true → her satır %100 }, fmt, yuzde)
 *   KGR.oran({ rows: [{ ad, o: oran, k, n }], ort, ortAd }, yuzde)      k / n: “4 / 37”; ortalamanın üstündeki satır turuncu ve ▲ ile
 *   KGR.takvim({ y, say(ymd) → sayı, gun(ay, gün) → haftanın günü 1–7, aylar })                                                        */
(function (root) {
  'use strict';
  var KGR = {}, S = function (v) { return v == null ? '' : String(v); }, n1 = function (v) { return Math.round(v * 10) / 10; };
  var h = function (v) { return S(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  KGR.USTUNDE = '#C2410C'; KGR.ALTINDA = '#2563EB'; KGR.ISI = ['#DCE8FF', '#A9C5FB', '#6F9BF3', '#2F68DE', '#123F9E'];
  // parçanın içindeki yazı: zeminde hangisi daha okunaklıysa (beyaz ya da koyu)
  var isik = function (x) { var v = [1, 3, 5].map(function (i) { var c = parseInt(x.substr(i, 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }); return v[0] * 0.2126 + v[1] * 0.7152 + v[2] * 0.0722; };
  KGR.yazi = function (renk) { var L = isik(renk); return 1.05 / (L + 0.05) >= 4.5 ? '#ffffff' : '#101828'; };
  var top = function (a) { return a.reduce(function (t, v) { return t + (v > 0 ? v : 0); }, 0); };

  KGR.halka = function (g, fmt, yuz) {
    var L = g.rows.filter(function (r) { return r[1] > 0; }), t = top(L.map(function (r) { return r[1]; })), R = 62, r = 41, C = 70, a = -Math.PI / 2, ara = L.length > 1 ? 0.028 : 0;
    if (!t) return '<div class="small muted">Bu dönemde kayıt yok.</div>';
    var nk = function (q, A) { return n1(C + q * Math.cos(A)) + ' ' + n1(C + q * Math.sin(A)); };
    var svg = '<svg class="kgh" viewBox="0 0 140 140" role="img" aria-label="' + h(L.map(function (x) { return x[0] + ' ' + fmt(x[1]); }).join(', ')) + '">' + L.map(function (x) {
      var d = x[1] / t * Math.PI * 2, a0 = a + ara / 2, a1 = Math.max(a0 + 0.012, a + d - ara / 2), b = a1 - a0 > Math.PI ? 1 : 0; a += d; if (L.length === 1) return '<circle cx="70" cy="70" r="' + (R + r) / 2 + '" fill="none" stroke="' + x[2] + '" stroke-width="' + (R - r) + '"><title>' + h(x[0] + ': ' + fmt(x[1])) + '</title></circle>';
      return '<path fill="' + x[2] + '" d="M' + nk(R, a0) + 'A' + R + ' ' + R + ' 0 ' + b + ' 1 ' + nk(R, a1) + 'L' + nk(r, a1) + 'A' + r + ' ' + r + ' 0 ' + b + ' 0 ' + nk(r, a0) + 'Z"><title>' + h(x[0] + ': ' + fmt(x[1]) + ' · ' + yuz(x[1] / t)) + '</title></path>';
    }).join('') + '<text x="70" y="' + (g.merkez ? 71 : 77) + '" text-anchor="middle" font-size="23" font-weight="700" fill="#101828">' + h(fmt(t)) + '</text>' + (g.merkez ? '<text x="70" y="86" text-anchor="middle" font-size="10.5" fill="#5D6B7E">' + h(g.merkez) + '</text>' : '') + '</svg>';
    return '<div class="kghk">' + svg + '<div class="kgha">' + L.map(function (x) { return '<div><i style="background:' + x[2] + '"></i><span>' + h(x[0]) + '</span><b>' + h(fmt(x[1])) + '</b><em>' + h(yuz(x[1] / t)) + '</em></div>'; }).join('') + '</div></div>';
  };

  KGR.parcali = function (g, fmt, yuz) {
    var L = g.rows.map(function (r) { return { r: r, t: top(r.v) }; }).filter(function (x) { return x.t > 0; }), mx = Math.max.apply(null, L.map(function (x) { return x.t; }).concat([1])); if (!L.length) return '<div class="small muted">Bu dönemde kayıt yok.</div>';
    var tekSeri = g.se.length === 1, ac = tekSeri ? '' : '<div class="kgpa">' + g.se.map(function (s) { return '<span><i style="background:' + s.r + '"></i>' + h(s.ad) + '</span>'; }).join('') + '</div>';
    return '<div class="kgp">' + ac + L.map(function (x) {
      var ip = g.se.map(function (s, i) { return x.r.v[i] ? (s.ad ? s.ad + ' ' : '') + fmt(x.r.v[i]) + (g.yuz ? ' (' + yuz(x.r.v[i] / x.t) + ')' : '') : ''; }).filter(Boolean).join(' · ');
      return '<div class="kgps" title="' + h(x.r.ad + ' · ' + ip) + '"><div class="a"><b>' + h(x.r.ad) + '</b>' + (x.r.alt ? '<span>' + h(x.r.alt) + '</span>' : '') + '</div><div class="c"><span class="b" style="width:' + (g.yuz ? 100 : Math.max(1.5, n1(x.t / mx * 100))) + '%" role="img" aria-label="' + h(ip) + '">' +
        g.se.map(function (s, i) { var v = x.r.v[i] || 0, o = v / (g.yuz ? x.t : mx); return v ? '<i style="flex:' + v + ';background:' + s.r + '">' + (o >= 0.13 && !tekSeri ? '<u style="color:' + KGR.yazi(s.r) + '">' + h(g.yuz ? yuz(v / x.t) : fmt(v)) + '</u>' : '') + '</i>' : ''; }).join('') + '</span></div><span class="n">' + h(fmt(x.t)) + '</span></div>';
    }).join('') + '</div>';
  };

  KGR.oran = function (g, yuz) {
    var L = g.rows, ort = g.ort || 0, mx = Math.max.apply(null, L.map(function (r) { return r.o; }).concat([ort, 0.01])) * 1.04; if (!L.length) return '<div class="small muted">Bu dönemde kayıt yok.</div>';
    return '<div class="kgo"><div class="kgpa"><span><i style="background:' + KGR.USTUNDE + '"></i>Ortalamanın üstünde</span><span><i style="background:' + KGR.ALTINDA + '"></i>Ortalama ve altında</span><span><i class="cz"></i>' + h(g.ortAd || 'Ortalama') + ' ' + h(yuz(ort)) + '</span></div>' + L.map(function (r) {
      var ust = r.o > ort + 1e-9;
      return '<div class="kgps" title="' + h(r.ad + ' · ' + yuz(r.o) + ' · ' + r.k + ' / ' + r.n) + '"><div class="a"><b>' + h(r.ad) + '</b></div><div class="c"><span class="z"><i style="width:' + n1(r.o / mx * 100) + '%;background:' + (ust ? KGR.USTUNDE : KGR.ALTINDA) + '"></i><s style="left:' + n1(ort / mx * 100) + '%"></s></span></div><span class="n">' + (ust ? '▲ ' : '') + h(yuz(r.o)) + '<em>' + r.k + ' / ' + r.n + '</em></span></div>';
    }).join('') + '</div>';
  };

  // yıl takvimi: on iki ay, her gün bir kare; koyu = çok. Ayın toplamı başlığında yazar.
  KGR.basamak = function (mx) { var k = Math.min(5, Math.max(1, mx)), L = [], i; for (i = 1; i <= k; i++) L.push(Math.ceil(mx * i / k)); return L; };   // renk basamaklarının üst sınırları
  KGR.takvim = function (g) {
    var ay = [], mx = 0, m, d;
    for (m = 1; m <= 12; m++) { var A = { m: m, g: [], t: 0 }, son = new Date(Date.UTC(g.y, m, 0)).getUTCDate(); for (d = 1; d <= son; d++) { var v = g.say(g.y * 10000 + m * 100 + d) || 0; A.g.push(v); A.t += v; if (v > mx) mx = v; } ay.push(A); }
    if (!mx) return '<div class="small muted">Bu yıl kayıt yok.</div>';
    var B = KGR.basamak(mx), renk = function (v) { if (!v) return '#EEF1F5'; for (var i = 0; i < B.length; i++) if (v <= B[i]) return KGR.ISI[B.length === 1 ? 3 : Math.round(i * 4 / (B.length - 1))]; return KGR.ISI[4]; };
    return '<div class="kgtk">' + ay.map(function (A) {
      var bos = g.gun(A.m, 1) - 1, k = ''; for (var i = 0; i < bos; i++) k += '<i class="x"></i>';
      return '<div class="m"><div class="b"><b>' + h(g.aylar[A.m - 1]) + '</b><span>' + (A.t || '–') + '</span></div><div class="g" role="img" aria-label="' + h(g.aylar[A.m - 1] + ' ' + g.y + ': ' + A.t) + '">' + k + A.g.map(function (v, q) { return '<i style="background:' + renk(v) + '" title="' + (q + 1) + ' ' + h(g.aylar[A.m - 1]) + ': ' + v + '"></i>'; }).join('') + '</div></div>';
    }).join('') + '</div><div class="kgpa kgto"><span>Günde</span><span><i style="background:#EEF1F5"></i>0</span>' + B.map(function (b, i) { var a = i ? B[i - 1] + 1 : 1; return '<span><i style="background:' + renk(b) + '"></i>' + (a >= b ? b : a + '–' + b) + '</span>'; }).join('') + '</div>';
  };

  root.KGR = KGR;
  if (typeof module !== 'undefined' && module.exports) module.exports = KGR;
})(typeof window !== 'undefined' ? window : globalThis);
