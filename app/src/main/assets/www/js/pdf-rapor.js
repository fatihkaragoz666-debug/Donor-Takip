/* Donör Takip – PDF rapor yazıcı (kütüphanesiz).
 * Rapor modeli (başlık, KPI kutuları, tablolar, grafikler) A4 PDF'e dönüştürülür.
 * Türkçe karakterler için "DT Rapor" yazı tipi (js/pdf-font.js) gömülür.
 */
(function (root) {
  'use strict';
  var PDFR = {};
  var S = function (v) { return v == null ? '' : String(v); };

  /* ---------------- yazı tipi ---------------- */
  var FONTS = null;
  function fonts() {
    if (FONTS) return FONTS;
    var src = root.PDF_FONT;
    if (!src) throw new Error('PDF yazı tipi yüklenemedi');
    FONTS = {};
    ['R', 'B'].forEach(function (k) {
      var f = src[k], map = {}, uni = [];
      f.cmap.split(',').forEach(function (p) {
        var a = p.split(':'), cp = parseInt(a[0], 16), g = parseInt(a[1], 16);
        map[cp] = g; if (uni[g] == null) uni[g] = cp;
      });
      FONTS[k] = { src: f, map: map, uni: uni, w: f.w, q: map[0x3f] || 0, used: {} };
    });
    return FONTS;
  }
  var ZW = { 0x200b: 1, 0x200c: 1, 0x200d: 1, 0xfeff: 1, 0xad: 1 };
  var SP = { 0x00a0: 0x20, 0x202f: 0x20, 0x2009: 0x20, 0x2007: 0x20, 0x2002: 0x20, 0x2003: 0x20, 0x09: 0x20, 0x0a: 0x20, 0x0d: 0x20 };
  function gids(f, str) {
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var cp = str.codePointAt(i);
      if (cp > 0xffff) i++;
      if (ZW[cp]) continue;
      if (SP[cp]) cp = SP[cp];
      var g = f.map[cp];
      if (g == null) {
        var base = String.fromCodePoint(cp).normalize('NFD').codePointAt(0);
        g = f.map[base];
        if (g == null) g = f.q;
      }
      out.push(g);
    }
    return out;
  }
  function width(str, size, bold) {
    var f = fonts()[bold ? 'B' : 'R'], g = gids(f, S(str)), t = 0;
    for (var i = 0; i < g.length; i++) t += f.w[g[i]] || 0;
    return t * size / 1000;
  }
  PDFR.width = width;
  function fit(str, w, size, bold) {
    str = S(str);
    if (width(str, size, bold) <= w + 0.05) return str;
    var lo = 0, hi = str.length;
    while (lo < hi) { var m = (lo + hi + 1) >> 1; if (width(str.slice(0, m) + '…', size, bold) <= w) lo = m; else hi = m - 1; }
    return lo ? str.slice(0, lo).replace(/\s+$/, '') + '…' : '';
  }
  function wrap(str, w, size, bold, maxLines) {
    var words = S(str).replace(/\s+/g, ' ').trim().split(' '), lines = [], cur = '';
    if (!words[0]) return [''];
    for (var i = 0; i < words.length; i++) {
      var t = cur ? cur + ' ' + words[i] : words[i];
      if (width(t, size, bold) <= w + 0.05) { cur = t; continue; }
      if (cur) { lines.push(cur); cur = ''; }
      var wd = words[i];
      while (width(wd, size, bold) > w && wd.length > 1) {
        var k = wd.length - 1; while (k > 1 && width(wd.slice(0, k), size, bold) > w) k--;
        lines.push(wd.slice(0, k)); wd = wd.slice(k);
      }
      cur = wd;
    }
    if (cur) lines.push(cur);
    if (maxLines && lines.length > maxLines) { var rest = lines.slice(maxLines - 1).join(' '); lines = lines.slice(0, maxLines - 1); lines.push(fit(rest, w, size, bold)); }
    return lines;
  }
  PDFR.wrap = wrap;

  /* ---------------- renkler ---------------- */
  var C = { ink: '#1d2733', ink2: '#4a5764', ink3: '#7b8794', line: '#d9dee3', soft: '#f4f6f9', head: '#1F3A5F', accent: '#C8102E', tot: '#e8edf3', kpi: '#f6f8fa',
    good: '#15803d', bad: '#b91c1c', warn: '#c2410c', track: '#e8ecf1', kagit: '#fbfaf7', accentKoyu: '#96102A', altin: '#C79A3A', box: '#f7f9fc' };
  var PALET = ['#1F3A5F', '#2F6FB0', '#15803d', '#D99A2B', '#A3262A', '#5B3A8C', '#0E7C86', '#c2410c', '#8a8f98', '#9D174D'];
  PDFR.PALET = PALET;
  // rengi beyazla karıştırır (t: 0 aynı renk, 1 beyaz)
  function tint(hex, t) {
    var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
    if (!m) return hex;
    return '#' + [m[1], m[2], m[3]].map(function (x) { var v = Math.round(parseInt(x, 16) + (255 - parseInt(x, 16)) * t); return ('0' + v.toString(16)).slice(-2); }).join('');
  }
  PDFR.tint = tint;
  PDFR.COLORS = C;
  function rgb(hex) {
    var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex) || [0, '00', '00', '00'];
    return [m[1], m[2], m[3]].map(function (x) { return (parseInt(x, 16) / 255).toFixed(3).replace(/\.?0+$/, '') || '0'; }).join(' ');
  }
  var n2 = function (v) { return (Math.round(v * 100) / 100).toString(); };

  /* ---------------- sayfa düzeni ---------------- */
  function Doc(model, fmt) {
    this.m = model; this.fmt = fmt;
    this.W = model.landscape ? 841.89 : 595.28; this.H = model.landscape ? 595.28 : 841.89;
    this.ml = 36; this.mr = 36; this.mt = 34; this.mb = 40;
    this.cw = this.W - this.ml - this.mr;
    this.pages = []; this.page = null; this.y = 0;
    this.secNo = 0; this.tocSayfa = {}; this.tocYer = {}; this.tocListe = [];
  }
  var P = Doc.prototype;
  P.newPage = function (kapak) {
    this.page = []; this.pages.push(this.page);
    this.y = this.mt;
    if (kapak) return;
    // üst bilgi: kurum ve rapor adı
    this.text('Türk Kızılay · ' + (this.m.kurumKisa || (root.DT && root.DT.MERKEZ && root.DT.MERKEZ.kod) || 'OABKM') + ' Donör Takip', this.ml, this.y, 7, false, C.ink3);
    var r = this.m.title + (this.m.period ? '  ·  ' + this.m.period : '');
    this.text(r, this.W - this.mr - width(r, 7, false), this.y, 7, false, C.ink3);
    this.line(this.ml, this.y + 4, this.W - this.mr, this.y + 4, C.line, 0.6);
    this.rect(this.ml, this.y + 3.4, 34, 1.3, C.accent);
    this.y += 16;
  };
  P.bottom = function () { return this.H - this.mb; };
  P.space = function (h) { if (!this.page || this.y + h > this.bottom()) this.newPage(); };
  P.op = function (s) { if (!this.dry) this.page.push(s); };
  // aci: 90 verilirse yazı aşağıdan yukarı doğru yazılır (x, y: yazının başladığı nokta)
  P.text = function (str, x, y, size, bold, color, aci) {
    if (this.dry) return;
    str = S(str); if (!str) return;
    var f = fonts()[bold ? 'B' : 'R'], g = gids(f, str), hex = '';
    for (var i = 0; i < g.length; i++) { f.used[g[i]] = 1; hex += ('000' + g[i].toString(16)).slice(-4); }
    this.page.push(rgb(color || C.ink) + ' rg BT /' + (bold ? 'F2' : 'F1') + ' ' + n2(size) + ' Tf ' + (aci === 90 ? '0 1 -1 0 ' : '1 0 0 1 ') + n2(x) + ' ' + n2(this.H - y) + ' Tm <' + hex + '> Tj ET');
  };
  // model.resimler’deki resim (JPEG): sol üst köşesi (x, y), ölçüsü w × h
  P.image = function (ad, x, y, w, h) {
    if (this.dry || !this.m.resimler || !this.m.resimler[ad]) return;
    this.page.push('q ' + n2(w) + ' 0 0 ' + n2(h) + ' ' + n2(x) + ' ' + n2(this.H - y - h) + ' cm /' + ad + ' Do Q');
  };
  P.rect = function (x, y, w, h, fill, stroke, lw) {
    if (this.dry) return;
    var s = (fill ? rgb(fill) + ' rg ' : '') + (stroke ? rgb(stroke) + ' RG ' + n2(lw || 0.5) + ' w ' : '') + n2(x) + ' ' + n2(this.H - y - h) + ' ' + n2(w) + ' ' + n2(h) + ' re ' + (fill && stroke ? 'B' : fill ? 'f' : 'S');
    this.page.push(s);
  };
  P.line = function (x1, y1, x2, y2, color, lw) {
    if (this.dry) return;
    this.page.push(rgb(color || C.line) + ' RG ' + n2(lw || 0.5) + ' w ' + n2(x1) + ' ' + n2(this.H - y1) + ' m ' + n2(x2) + ' ' + n2(this.H - y2) + ' l S');
  };

  // yollar: koordinatlar sayfanın sol üstünden (y aşağı doğru)
  P.pt = function (x, y) { return n2(x) + ' ' + n2(this.H - y); };
  P.path = function (ops, fill, stroke, lw, dash) {
    if (this.dry) return;
    this.page.push('q ' + (fill ? rgb(fill) + ' rg ' : '') + (stroke ? rgb(stroke) + ' RG ' + n2(lw || 0.5) + ' w 1 j 1 J ' : '') + (dash ? '[' + dash + '] 0 d ' : '') +
      ops.join(' ') + ' ' + (fill && stroke ? 'B' : fill ? 'f' : 'S') + ' Q');
  };
  P.polyline = function (pts, color, lw, dash) { var s = this; this.path(pts.map(function (p, i) { return s.pt(p[0], p[1]) + (i ? ' l' : ' m'); }), null, color, lw, dash); };
  P.polygon = function (pts, fill) { var s = this; this.path(pts.map(function (p, i) { return s.pt(p[0], p[1]) + (i ? ' l' : ' m'); }).concat(['h']), fill); };
  P.circle = function (cx, cy, r, fill, stroke, lw) {
    var k = 0.5523 * r, s = this;
    this.path([s.pt(cx + r, cy) + ' m', s.pt(cx + r, cy - k) + ' ' + s.pt(cx + k, cy - r) + ' ' + s.pt(cx, cy - r) + ' c',
      s.pt(cx - k, cy - r) + ' ' + s.pt(cx - r, cy - k) + ' ' + s.pt(cx - r, cy) + ' c', s.pt(cx - r, cy + k) + ' ' + s.pt(cx - k, cy + r) + ' ' + s.pt(cx, cy + r) + ' c',
      s.pt(cx + k, cy + r) + ' ' + s.pt(cx + r, cy + k) + ' ' + s.pt(cx + r, cy) + ' c', 'h'], fill, stroke, lw);
  };
  // yay: açı saat 12'den saat yönünde; Bezier parçaları (en çok 90°)
  function yay(cx, cy, R, a0, a1) {
    var out = [], n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / (Math.PI / 2) - 1e-9)), d = (a1 - a0) / n, k = 4 / 3 * Math.tan(d / 4);
    for (var i = 0; i < n; i++) {
      var t1 = a0 + i * d, t2 = t1 + d, x0 = cx + R * Math.sin(t1), y0 = cy - R * Math.cos(t1), x3 = cx + R * Math.sin(t2), y3 = cy - R * Math.cos(t2);
      out.push([x0 + k * R * Math.cos(t1), y0 + k * R * Math.sin(t1), x3 - k * R * Math.cos(t2), y3 - k * R * Math.sin(t2), x3, y3]);
    }
    return out;
  }
  P.sektor = function (cx, cy, R, r, a0, a1, fill) {
    var s = this, o = [s.pt(cx + R * Math.sin(a0), cy - R * Math.cos(a0)) + ' m'];
    yay(cx, cy, R, a0, a1).forEach(function (q) { o.push(s.pt(q[0], q[1]) + ' ' + s.pt(q[2], q[3]) + ' ' + s.pt(q[4], q[5]) + ' c'); });
    o.push(s.pt(cx + r * Math.sin(a1), cy - r * Math.cos(a1)) + ' l');
    yay(cx, cy, r, a1, a0).forEach(function (q) { o.push(s.pt(q[0], q[1]) + ' ' + s.pt(q[2], q[3]) + ' ' + s.pt(q[4], q[5]) + ' c'); });
    o.push('h');
    this.path(o, fill, '#ffffff', 1);
  };
  P.ucgen = function (cx, cy, sz, yukari, fill) {
    var h = sz * 0.88;
    this.polygon(yukari ? [[cx, cy - h / 2], [cx + sz / 2, cy + h / 2], [cx - sz / 2, cy + h / 2]] : [[cx, cy + h / 2], [cx + sz / 2, cy - h / 2], [cx - sz / 2, cy - h / 2]], fill);
  };
  P.dashed = function (x1, y1, x2, y2, color, lw) { this.polyline([[x1, y1], [x2, y2]], color, lw || 0.6, '0.7 2.2'); };

  /* ---------------- bloklar ---------------- */
  // başlıktaki amblem (js/pdf-logo.js); modül yoksa başlık amblemsiz çizilir
  var LOGO = null;
  function logo() {
    if (LOGO || !root.PDF_LOGO) return LOGO;
    var b = root.atob(root.PDF_LOGO.b64), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    return (LOGO = { w: root.PDF_LOGO.w, h: root.PDF_LOGO.h, veri: u, renk: 'DeviceRGB' });
  }
  // kapak (1.0.132): kâğıt zeminde solda amblem, sağında kurum, rapor adı ve dönem; en sağda rapor tarihi. Altında kırmızı ve altın çift çizgi.
  P.cover = function () {
    var m = this.m, W = this.W, ml = this.ml, mr = this.mr, bh = m.landscape ? 82 : 92, k = bh / 92, L = logo(), x = ml;
    this.newPage(true);
    this.rect(0, 0, W, bh, C.kagit);
    this.rect(0, bh, W, 2.2, C.accentKoyu); this.rect(0, bh + 2.2, W, 0.8, C.altin);
    if (L) {
      if (!m.resimler || !m.resimler.KZLogo) m.resimler = Object.assign({}, m.resimler, { KZLogo: L });
      var lh = bh - 10, lw = lh * L.w / L.h; this.image('KZLogo', ml - 4, 5, lw, lh); x = ml + lw + 24;
      this.line(ml + lw + 9, 16, ml + lw + 9, bh - 16, C.altin, 0.8);
    }
    var tw = this.cw * 0.7 - (x - ml);
    this.text(fit('TÜRK KIZILAY  ·  ' + (m.kurum || (root.DT && root.DT.MERKEZ && root.DT.MERKEZ.kod) || 'OABKM') + '  ·  DONÖR TAKİP', tw, 7.4, true), x, 26 * k, 7.4, true, C.accentKoyu);
    var ts = 21; while (ts > 14 && width(m.title, ts, true) > tw) ts -= 0.5;
    // çok uzun ad iki satıra iner; sağdaki tarihe taşmaz
    if (width(m.title, ts, true) > tw) wrap(m.title, tw, 13, true, 2).forEach(function (q, i) { this.text(q, x, (44 + i * 15) * k, 13, true, C.head); }, this);
    else this.text(m.title, x, 53 * k, ts, true, C.head);
    var alt = [m.period ? 'Dönem: ' + m.period : '', m.aralik || ''].filter(Boolean).join('   ·   ');
    if (alt) this.text(fit(alt, tw, 9.5, false), x, 74 * k, 9.5, false, C.ink2);
    var sag = [['Rapor tarihi', m.raporTarihi || ''], ['Hazırlayan', m.hazirlayan || '']].filter(function (z) { return z[1]; });
    var yy = 40 * k;
    sag.forEach(function (z) {
      this.text(z[0], W - mr - width(z[0], 6.8, false), yy, 6.8, false, C.ink2);
      var v = fit(z[1], this.cw * 0.27, 9.5, true);
      this.text(v, W - mr - width(v, 9.5, true), yy + 12, 9.5, true, C.ink);
      yy += 26;
    }, this);
    this.y = bh + 3 + 12;
    (m.notlar || []).forEach(function (l) {
      wrap(l, this.cw, 7.8, false).forEach(function (q) { this.text(q, ml, this.y + 8, 7.8, false, C.ink2); this.y += 10.5; }, this);
    }, this);
    this.y += (m.notlar || []).length ? 6 : 0;
  };
  // bölüm başlığı: numaralı (lacivert kutu) ya da numarasız (kırmızı çizgi)
  P.heading = function (b, x, w) {
    var flow = x == null; x = x == null ? this.ml : x; w = w || this.cw;
    if (flow) this.space(24 + Math.max(b._sonraki || 0, 60));
    if (!this.dry && b._toc != null) this.tocSayfa[b._toc] = this.pages.length;
    var tx = x + 8;
    if (b.no != null) {
      var no = String(b.no), nw = Math.max(16, width(no, 8.5, true) + 9);
      this.rect(x, this.y + 0.5, nw, 14, C.head);
      this.text(no, x + (nw - width(no, 8.5, true)) / 2, this.y + 10.6, 8.5, true, '#ffffff');
      tx = x + nw + 7;
    } else this.rect(x, this.y + 1.5, 3, 11.5, C.accent);
    var tt = fit(b.text, w - (tx - x), 11.5, true);
    this.text(tt, tx, this.y + 11.4, 11.5, true, C.head);
    if (b.sub) this.text(fit(b.sub, Math.max(0, w - (tx - x) - width(tt, 11.5, true) - 10), 7.5, false), tx + width(tt, 11.5, true) + 8, this.y + 11.2, 7.5, false, C.ink3);
    this.line(x, this.y + 18, x + w, this.y + 18, C.line, 0.6);
    this.y += 24;
    return 24;
  };
  P.caption = function (t, x, w) {
    this.text(fit(t, w, 9, true), x, this.y + 9, 9, true, C.ink);
    this.y += 14;
  };
  P.note = function (b, x, w) {
    var flow = x == null; x = x == null ? this.ml : x; w = w || this.cw;
    var lines = wrap(b.text, w, 7.3, false), h = lines.length * 9.5 + 4;
    if (flow) this.space(h);
    lines.forEach(function (l, i) { this.text(l, x, this.y + 7.5 + i * 9.5, 7.3, false, C.ink3); }, this);
    this.y += h;
    return h;
  };
  P.kpis = function (b, x, w) {
    var flow = x == null; x = x == null ? this.ml : x; w = w || this.cw;
    var items = b.items, n = items.length, per = b.per || (this.m.landscape ? Math.min(n, 6) : (n <= 4 ? n : n % 4 === 0 ? 4 : n <= 6 ? 3 : 4));
    var kars = items.some(function (it) { return it.p != null; });
    var gap = 7, bw = (w - gap * (per - 1)) / per, rows = Math.ceil(n / per), bh = kars ? 54 : 46, h = rows * bh + (rows - 1) * gap + 10;
    if (flow) this.space(h);
    var y0 = this.y;
    items.forEach(function (it, i) {
      var r = Math.floor(i / per), c = i % per, bx = x + c * (bw + gap), by = y0 + r * (bh + gap);
      this.rect(bx, by, bw, bh, C.kpi, C.line, 0.5);
      this.rect(bx, by, bw, 2.2, it.c || C.head);
      var v = this.fmt(it.v, it.f), size = 15;
      while (size > 9 && width(v, size, true) > bw - 12) size -= 0.5;
      this.text(v, bx + 7, by + 21, size, true, C.ink);
      wrap(it.l, bw - 12, 7.2, false, 2).forEach(function (l, k) { this.text(l, bx + 7, by + 32 + k * 8.6, 7.2, false, C.ink2); }, this);
      if (it.p != null && it.v != null) {
        var d = PDFR.fark(it, this.fmt), yb = by + bh - 6.6, xx = bx + 7;
        this.line(bx + 6, by + bh - 14, bx + bw - 6, by + bh - 14, '#e3e7ec', 0.5);
        if (d.yon) { this.ucgen(xx + 2.8, yb - 2.4, 5.4, d.yon > 0, d.renk); xx += 8.5; }
        this.text(d.metin, xx, yb, 6.9, true, d.renk); xx += width(d.metin, 6.9, true) + 5;
        var pt = fit('önceki: ' + this.fmt(it.p, it.f), bx + bw - 6 - xx, 6.5, false);
        this.text(pt, xx, yb, 6.5, false, C.ink3);
      }
    }, this);
    this.y = y0 + h;
    return h;
  };
  // önceki döneme göre değişim: yon 1 artış, -1 azalış · renk göstergenin iyi yönüne göre (it.y: 1 artış iyi, -1 azalış iyi)
  PDFR.fark = function (it, fmt) {
    var v = +it.v, p = +it.p, f = it.f, fk = v - p;
    if (!isFinite(fk) || Math.abs(fk) < 1e-9) return { yon: 0, metin: 'değişmedi', renk: C.ink3 };
    var yon = fk > 0 ? 1 : -1, metin;
    if (f === 'pct') metin = (fk > 0 ? '+' : '−') + fmt(Math.abs(fk) * 100, 'dec1') + ' puan';
    else if (p === 0) metin = 'yeni';
    else metin = (fk > 0 ? '+' : '−') + fmt(Math.abs(fk / p), 'pct');
    var iyi = it.y ? yon * it.y : 0;
    return { yon: yon, metin: metin, renk: iyi > 0 ? C.good : iyi < 0 ? C.bad : C.ink2 };
  };
  // tablo sütun genişlikleri: sayılar içeriğine sığar (başlık kelime kelime kaydırılır), metin sütunları kalan alanı paylaşır
  P.colWidths = function (b, w, fs) {
    var cols = b.cols, self = this, pad = 10, hfs = fs - 0.4;
    var sample = b.rows.length > 400 ? b.rows.slice(0, 400) : b.rows;
    var isNum = cols.map(function (c) { return c.f && c.f !== 'txt'; });
    var info = cols.map(function (c, ci) {
      var cw = 0;
      sample.forEach(function (r) { var v = r.v || r; var tw = width(self.fmt(v[ci], c.f), fs, !!r.bold); if (tw > cw) cw = tw; });
      if (b.tot) { var tw = width(self.fmt(b.tot[ci], c.f), fs, true); if (tw > cw) cw = tw; }
      var hw = width(c.t, hfs, true), word = 0;
      S(c.t).split(/\s+/).forEach(function (wd) { var x2 = width(wd, hfs, true); if (x2 > word) word = x2; });
      var nat = Math.max(cw, hw) + pad;
      var min = isNum[ci] ? Math.max(cw, word) + pad : Math.max(Math.min(cw, 42), word) + pad;
      return { nat: Math.max(nat, min), min: min };
    });
    var nat = info.map(function (i) { return i.nat; }), total = nat.reduce(function (a, v) { return a + v; }, 0);
    if (total <= w) {
      var txt = nat.reduce(function (a, v, i) { return a + (isNum[i] ? 0 : v); }, 0), extra = w - total;
      return nat.map(function (v, i) { return txt ? (isNum[i] ? v : v + extra * v / txt) : v + extra * v / total; });
    }
    // daraltma sırası: en geniş metin sütunları (su seviyesi gibi) → sayı sütunlarının başlık fazlası → metin sütunları 30 pt'ye → orantılı
    var ws = nat.slice(), need = total - w;
    var txtIdx = [], numIdx = [];
    cols.forEach(function (c, i) { (isNum[i] ? numIdx : txtIdx).push(i); });
    var mins = info.map(function (i) { return i.min; });
    need = squeeze(ws, mins, txtIdx, need);
    if (need > 0) need = squeeze(ws, mins, numIdx, need);
    if (need > 0) need = squeeze(ws, ws.map(function (v, i) { return isNum[i] ? v : Math.min(v, 30); }), txtIdx, need);
    var sumW = ws.reduce(function (a2, v) { return a2 + v; }, 0);
    if (sumW > w + 0.01) return ws.map(function (v) { return v * w / sumW; });
    if (sumW < w && txtIdx.length) { var big = txtIdx.reduce(function (m, i) { return ws[i] > ws[m] ? i : m; }, txtIdx[0]); ws[big] += w - sumW; }
    return ws;
  };
  // idx sütunlarını en genişten başlayarak alt sınırlarına kadar daraltır; karşılanamayan miktarı döndürür
  function squeeze(ws, lows, idx, need) {
    if (!idx.length || need <= 0) return need;
    var cur = 0, low = 0, mx = 0;
    idx.forEach(function (i) { cur += ws[i]; low += Math.min(lows[i], ws[i]); if (ws[i] > mx) mx = ws[i]; });
    var target = cur - need;
    if (target <= low) { idx.forEach(function (i) { ws[i] = Math.min(lows[i], ws[i]); }); return target < low ? low - target : 0; }
    var lo = 0, hi = mx;
    for (var k = 0; k < 40; k++) {
      var L = (lo + hi) / 2, t = 0;
      idx.forEach(function (i) { t += Math.max(Math.min(lows[i], ws[i]), Math.min(ws[i], L)); });
      if (t > target) hi = L; else lo = L;
    }
    idx.forEach(function (i) { ws[i] = Math.max(Math.min(lows[i], ws[i]), Math.min(ws[i], lo)); });
    return 0;
  }
  P.table = function (b, x, w) {
    var flow = x == null; x = x == null ? this.ml : x; w = w || this.cw;
    var fs = b.fs || (b.rows.length > 30 ? 7.4 : 7.8), self = this, cols = b.cols;
    var cw = this.colWidths(b, w, fs);
    var hfs = fs - 0.4, padX = 4.5, lh = fs + 2.4;
    var headLines = cols.map(function (c, i) { return wrap(c.t, cw[i] - padX * 2, hfs, true, 3); });
    var hh = Math.max.apply(null, headLines.map(function (l) { return l.length; })) * (hfs + 1.8) + 7;
    var rowInfo = function (r) {
      var v = r.v || r, n = 1;
      var cells = cols.map(function (c, i) {
        var t = self.fmt(v[i], c.f), avail = cw[i] - padX * 2;
        if (c.wrap) { var ls = wrap(t, avail, fs, !!r.bold, c.wrap === true ? 3 : c.wrap); if (ls.length > n) n = ls.length; return ls; }
        return [fit(t, avail, fs, !!r.bold)];
      });
      return { cells: cells, h: n * lh + 6.5, bold: !!r.bold, muted: !!r.muted, color: r.color };
    };
    var drawHead = function () {
      self.rect(x, self.y, w, hh, b.headColor || C.head);
      var cx = x;
      cols.forEach(function (c, i) {
        headLines[i].forEach(function (l, k) {
          var tw = width(l, hfs, true), tx = c.a === 'c' || (!c.a && c.f && c.f !== 'txt') ? cx + cw[i] - padX - tw : cx + padX;
          if (c.a === 'c') tx = cx + (cw[i] - tw) / 2;
          self.text(l, tx, self.y + 4 + (k + 1) * (hfs + 1.8) - 1.6, hfs, true, '#ffffff');
        });
        cx += cw[i];
      });
      self.y += hh;
    };
    var drawRow = function (ri, info, tot) {
      if (tot) self.rect(x, self.y, w, info.h, C.tot);
      else if (ri % 2 === 1) self.rect(x, self.y, w, info.h, C.soft);
      var cx = x, col = info.muted ? C.ink3 : info.color || C.ink;
      cols.forEach(function (c, i) {
        info.cells[i].forEach(function (l, k) {
          var tw = width(l, fs, info.bold || tot), right = !c.a && c.f && c.f !== 'txt' || c.a === 'r';
          var tx = right ? cx + cw[i] - padX - tw : c.a === 'c' ? cx + (cw[i] - tw) / 2 : cx + padX;
          self.text(l, tx, self.y + 3.2 + (k + 1) * lh - 2.2, fs, info.bold || tot, col);
        });
        cx += cw[i];
      });
      if (tot) self.line(x, self.y, x + w, self.y, C.ink3, 0.6);
      self.y += info.h;
    };
    var infos = b.rows.map(rowInfo), totInfo = b.tot ? rowInfo({ v: b.tot, bold: true }) : null;
    var capH = b.title ? 14 : 0, noteLines = b.note ? wrap(b.note, w, 7.3, false) : [];
    var bodyH = infos.reduce(function (a, r) { return a + r.h; }, 0) + (totInfo ? totInfo.h : 0);
    var full = capH + hh + bodyH + (b.rows.length ? 0 : 16) + (noteLines.length ? noteLines.length * 9.5 + 4 : 0) + 10;
    if (!flow) {
      var y0 = this.y;
      if (b.title) this.caption(b.title, x, w);
      drawHead();
      infos.forEach(function (r, i) { drawRow(i, r); });
      if (!b.rows.length) { this.text(b.empty || 'Kayıt yok', x + padX, this.y + 11, fs, false, C.ink3); this.y += 16; }
      if (totInfo) drawRow(0, totInfo, true);
      noteLines.forEach(function (l) { this.text(l, x, this.y + 9, 7.3, false, C.ink3); this.y += 9.5; }, this);
      this.y = y0 + full;
      return full;
    }
    // akış: başlık + ilk satırlar aynı sayfada; sayfa geçişinde başlık satırı tekrar
    var first = infos.slice(0, 3).reduce(function (a, r) { return a + r.h; }, 0);
    this.space(Math.min(full, capH + hh + first + 4));
    if (b.title) this.caption(b.title, x, w);
    drawHead();
    infos.forEach(function (r, i) {
      if (this.y + r.h > this.bottom()) {
        this.newPage();
        if (b.title) { this.text(fit(b.title + ' (devam)', w, 8, true), x, this.y + 8, 8, true, C.ink3); this.y += 12; }
        drawHead();
      }
      drawRow(i, r);
    }, this);
    if (!b.rows.length) { this.text(b.empty || 'Kayıt yok', x + padX, this.y + 11, fs, false, C.ink3); this.y += 16; }
    if (totInfo) { if (this.y + totInfo.h > this.bottom()) { this.newPage(); drawHead(); } drawRow(0, totInfo, true); }
    if (noteLines.length) { this.space(noteLines.length * 9.5 + 4); noteLines.forEach(function (l) { this.text(l, x, this.y + 9, 7.3, false, C.ink3); this.y += 9.5; }, this); this.y += 4; }
    this.y += 10;
    return full;
  };
  function nice(max) {
    if (max <= 0) return 1;
    var e = Math.pow(10, Math.floor(Math.log10(max))), f = max / e;
    var n = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
    if (e < 1 && n * e < 1) return 1;
    return n * e;
  }
  P.bars = function (b, x, w) {
    var flow = x == null; x = x == null ? this.ml : x; w = w || this.cw;
    var ch = b.h || 120, capH = b.title ? 14 : 0, legH = b.series.length > 1 ? 12 : 0, h = capH + legH + ch + 16 + 8;
    if (flow) this.space(h);
    var y0 = this.y, self = this;
    if (b.title) this.caption(b.title, x, w);
    var max = 0; b.series.forEach(function (s) { s.values.forEach(function (v) { if (v > max) max = v; }); });
    if (b.stack) b.labels.forEach(function (l, i) { var t = 0; b.series.forEach(function (s) { t += s.values[i] > 0 ? s.values[i] : 0; }); if (t > max) max = t; });
    var stp = nice(max / 4 || 1), top = Math.max(stp, Math.ceil(max * 1.04 / stp) * stp), ticks = Math.round(top / stp), sf = b.short || function (v) { return self.fmt(v, b.f === 'tl' || b.f === 'tl0' ? 'kisa' : 'int'); };
    var axisW = Math.max(width(sf(top), 6.5, false), 10) + 6, px = x + axisW, pw = w - axisW;
    if (legH) {
      var lx = x + w; b.series.slice().reverse().forEach(function (s) { var tw = width(s.name, 7, false); lx -= tw + 16; self.rect(lx, self.y + 1.5, 7, 7, s.color); self.text(s.name, lx + 10, self.y + 8, 7, false, C.ink2); });
      this.y += legH;
    }
    var cy = this.y, base = cy + ch;
    var fr = []; for (var q = 0; q <= ticks; q++) fr.push(q / ticks);
    fr.forEach(function (f) {
      var gy = base - f * ch;
      self.line(px, gy, px + pw, gy, f === 0 ? C.ink3 : '#e6eaee', f === 0 ? 0.6 : 0.4);
      var lab = sf(top * f); self.text(lab, px - 4 - width(lab, 6.5, false), gy + 2.3, 6.5, false, C.ink3);
    });
    var n = b.labels.length, gw = pw / Math.max(n, 1), ns = b.stack ? 1 : b.series.length;
    var bw = Math.min(b.stack ? 34 : 26, Math.max(2, (gw * (b.stack ? 0.62 : 0.78)) / ns)), totalBars = n * ns;
    var step = n > 16 && width(b.labels.join(''), 6.5, false) > pw * 0.9 ? 2 : 1;
    b.labels.forEach(function (l, i) {
      var gx = px + i * gw + (gw - bw * ns) / 2;
      if (b.stack) {
        var acc = 0;
        b.series.forEach(function (s) { var v = s.values[i] > 0 ? s.values[i] : 0, bh = top ? v / top * ch : 0; if (bh > 0) self.rect(gx + 0.4, base - acc - bh, bw - 0.8, bh, s.color); acc += bh; });
        var tv = 0; b.series.forEach(function (s) { tv += s.values[i] > 0 ? s.values[i] : 0; });
        if (tv && n <= 24 && bw >= 9) { var tt = sf(tv), ttw = width(tt, 5.8, false); if (ttw <= bw + 8) self.text(tt, gx + bw / 2 - ttw / 2, base - acc - 2, 5.8, false, C.ink2); }
      } else b.series.forEach(function (s, k) {
        var v = s.values[i] || 0, bh = top ? v / top * ch : 0;
        if (bh > 0) self.rect(gx + k * bw + 0.4, base - bh, bw - 0.8, bh, s.color);
        if (v && totalBars <= 36 && bw >= 9) { var t = sf(v); var tw = width(t, 5.8, false); if (tw <= bw + 6) self.text(t, gx + k * bw + bw / 2 - tw / 2, base - bh - 2, 5.8, false, C.ink2); }
      });
      if (i % step === 0) { var t2 = fit(l, gw * step - 2, 6.5, false), tw2 = width(t2, 6.5, false); self.text(t2, px + i * gw + gw / 2 - tw2 / 2, base + 9, 6.5, false, C.ink2); }
    });
    this.y = y0 + h;
    return h;
  };
  P.hbars = function (b, x, w) {
    var flow = x == null; x = x == null ? this.ml : x; w = w || this.cw;
    var rows = b.rows.filter(function (r) { return r[1] > 0; }), self = this, rh = 13, capH = b.title ? 14 : 0;
    var h = capH + Math.max(rows.length, 1) * rh + 10;
    if (flow) this.space(Math.min(h, capH + rh * 4));
    var y0 = this.y;
    if (b.title) this.caption(b.title, x, w);
    if (!rows.length) { this.text(b.empty || 'Veri yok', x, this.y + 9, 7.5, false, C.ink3); this.y = y0 + h; return h; }
    var max = Math.max.apply(null, rows.map(function (r) { return r[1]; }));
    var lw = Math.min(w * 0.38, Math.max.apply(null, rows.map(function (r) { return width(r[0], 7.3, false); })) + 6);
    var vals = rows.map(function (r) { return self.fmt(r[1], b.f); }), vw = Math.max.apply(null, vals.map(function (v) { return width(v, 7, true); })) + 6;
    var bwMax = w - lw - vw;
    rows.forEach(function (r, i) {
      if (flow && this.y + rh > this.bottom()) this.newPage();
      var bl = Math.max(1, r[1] / max * bwMax);
      this.text(fit(r[0], lw - 6, 7.3, false), x, this.y + 9, 7.3, false, C.ink);
      this.rect(x + lw, this.y + 2.5, bl, 8, r[2] || b.color || C.head);
      this.text(vals[i], x + lw + bl + 4, this.y + 9, 7, true, C.ink2);
      this.y += rh;
    }, this);
    this.y += 10;
    if (!flow) this.y = y0 + h;
    return h;
  };
  // parçalı yatay çubuk: rows [{ ad, v: [] }], series [{ name, color }] · yuz: her satır kendi toplamının %100’ü
  P.grParcali = function (b, x, w) {
    var flow = x == null; x = x == null ? this.ml : x; w = w || this.cw;
    var topla = function (v) { return v.reduce(function (t, q) { return t + (q > 0 ? q : 0); }, 0); }, rows = b.rows.map(function (r) { return { ad: r.ad, v: r.v, t: topla(r.v) }; }).filter(function (r) { return r.t > 0; }), self = this, rh = 15, h = rows.length * rh + 26;
    if (flow) this.space(Math.min(h, rh * 4 + 26)); var y0 = this.y; if (!rows.length) { this.text('Veri yok', x, this.y + 9, 7.5, false, C.ink3); this.y = y0 + h; return h; }
    var tekSeri = b.series.length === 1; if (!tekSeri) this.legend(b.series, x, w);
    var mx = Math.max.apply(null, rows.map(function (r) { return r.t; })), lw = Math.min(w * 0.38, Math.max.apply(null, rows.map(function (r) { return width(r.ad, 7.3, false); })) + 6), vw = Math.max.apply(null, rows.map(function (r) { return width(self.fmt(r.t, b.f), 7, true); })) + 8, bw = w - lw - vw;
    rows.forEach(function (r) {
      if (flow && self.y + rh > self.bottom()) self.newPage();
      var bx = x + lw, tam = b.yuz ? bw : Math.max(2, r.t / mx * bw); self.text(fit(r.ad, lw - 6, 7.3, false), x, self.y + 9.6, 7.3, false, C.ink);
      r.v.forEach(function (v, i) { if (!(v > 0)) return; var g = v / r.t * tam, yz = b.yuz ? self.fmt(v / r.t, 'pct') : self.fmt(v, b.f), tw = width(yz, 6.4, true), c = b.series[i].color; self.rect(bx, self.y + 2, Math.max(0.6, g - 0.7), 10, c); if (tw + 5 < g && !tekSeri) self.text(yz, bx + (g - tw) / 2, self.y + 9.4, 6.4, true, root.KGR ? root.KGR.yazi(c) : '#ffffff'); bx += g; });
      self.text(self.fmt(r.t, b.f), x + lw + tam + 4, self.y + 9.6, 7, true, C.ink2); self.y += rh;
    });
    this.y += 8; if (!flow) this.y = y0 + h; return h;
  };
  // ortak eksen (çizgi grafiği): ızgara ve sol etiketler; dönüş: { px, pw, base, top }
  P.eksen = function (x, w, ch, max, f, short) {
    var self = this, stp, top;
    if (f === 'pct') { top = Math.max(0.25, Math.ceil(Math.min(1, max * 1.08) * 4) / 4); stp = top / 4; }
    else { stp = nice(max / 4 || 1); top = Math.max(stp, Math.ceil(max * 1.06 / stp) * stp); }
    var ticks = Math.round(top / stp), sf = short || function (v) { return self.fmt(v, f === 'tl' || f === 'tl0' ? 'kisa' : f === 'pct' ? 'pct' : f === 'dec1' ? 'dec1' : 'int'); };
    var axisW = Math.max(width(sf(top), 6.5, false), 10) + 6, px = x + axisW, pw = w - axisW, base = this.y + ch;
    for (var q = 0; q <= ticks; q++) {
      var gy = base - q / ticks * ch;
      this.line(px, gy, px + pw, gy, q === 0 ? C.ink3 : '#e6eaee', q === 0 ? 0.6 : 0.4);
      var lab = sf(top * q / ticks); this.text(lab, px - 4 - width(lab, 6.5, false), gy + 2.3, 6.5, false, C.ink3);
    }
    return { px: px, pw: pw, base: base, top: top, sf: sf };
  };
  P.legend = function (series, x, w) {
    var self = this, lx = x + w;
    series.slice().reverse().forEach(function (s) { var tw = width(s.name, 7, false); lx -= tw + 16; self.rect(lx, self.y + 1.5, 7, 7, s.color); self.text(s.name, lx + 10, self.y + 8, 7, false, C.ink2); });
    this.y += 12;
  };
  // çizgi grafiği: dönemlere göre eğilim (ilk seri altı tonlu alan)
  P.grLine = function (b, x, w) {
    var flow = x == null; x = x == null ? this.ml : x; w = w || this.cw;
    var ch = b.h || 110, capH = b.title ? 14 : 0, legH = b.series.length > 1 ? 12 : 0, h = capH + legH + ch + 16 + 8;
    if (flow) this.space(h);
    var y0 = this.y, self = this;
    if (b.title) this.caption(b.title, x, w);
    if (legH) this.legend(b.series, x, w);
    var max = 0; b.series.forEach(function (s) { s.values.forEach(function (v) { if (v > max) max = v; }); });
    var A = this.eksen(x, w, ch, max, b.f, b.short), n = b.labels.length, pad = Math.min(14, A.pw / Math.max(n, 2) / 2);
    var gx = function (i) { return n === 1 ? A.px + A.pw / 2 : A.px + pad + i * (A.pw - pad * 2) / (n - 1); };
    var gy = function (v) { return A.base - (A.top ? Math.min(v, A.top) / A.top * ch : 0); };
    b.series.forEach(function (s, k) {
      var pts = []; s.values.forEach(function (v, i) { if (v != null && isFinite(v)) pts.push([gx(i), gy(v)]); });
      if (!pts.length) return;
      if (k === 0 && b.alan !== false && pts.length > 1) self.polygon(pts.concat([[pts[pts.length - 1][0], A.base], [pts[0][0], A.base]]), tint(s.color, 0.86));
      if (pts.length > 1) self.polyline(pts, s.color, 1.7);
      pts.forEach(function (p) { self.circle(p[0], p[1], 2, '#ffffff', s.color, 1.1); });
    });
    if (b.series.length === 1 && n <= 16) b.series[0].values.forEach(function (v, i) {
      if (v == null || !isFinite(v)) return;
      var t = A.sf(v), tw = width(t, 5.8, false); self.text(t, gx(i) - tw / 2, gy(v) - 4.5, 5.8, false, C.ink2);
    });
    var step = n > 14 && width(b.labels.join(''), 6.5, false) > A.pw * 0.85 ? Math.ceil(n / 12) : 1, gw = (A.pw - pad * 2) / Math.max(n - 1, 1);
    b.labels.forEach(function (l, i) { if (i % step) return; var t2 = fit(l, Math.max(gw * step, 24) - 2, 6.5, false), tw2 = width(t2, 6.5, false); self.text(t2, gx(i) - tw2 / 2, A.base + 9, 6.5, false, C.ink2); });
    this.y = y0 + h;
    return h;
  };
  // halka grafiği: paylar, ortada toplam, sağda açıklama (değer ve pay)
  P.grDonut = function (b, x, w) {
    var flow = x == null; x = x == null ? this.ml : x; w = w || this.cw;
    var rows = b.rows.filter(function (r) { return r[1] > 0; }), tot = 0, self = this;
    rows.forEach(function (r) { tot += r[1]; });
    var capH = b.title ? 14 : 0, D = Math.min(b.d || 104, w * 0.4), lh = 12.6, legH = rows.length * lh, h = capH + Math.max(D, legH, 30) + 12;
    if (flow) this.space(h);
    var y0 = this.y;
    if (b.title) this.caption(b.title, x, w);
    if (!rows.length) { this.text(b.empty || 'Veri yok', x, this.y + 9, 7.5, false, C.ink3); this.y = y0 + h; return h; }
    var cx = x + D / 2 + 1, cy = this.y + D / 2, R = D / 2, r = R * 0.6, a = 0;
    rows.forEach(function (rr, i) { var da = rr[1] / tot * Math.PI * 2; self.sektor(cx, cy, R, r, a, a + da - (rows.length > 1 ? 0 : 1e-6), rr[2] || PALET[i % PALET.length]); a += da; });
    var mv = b.merkez ? this.fmt(b.merkez.v, b.merkez.f || b.f) : this.fmt(tot, b.f), ms = 13;
    while (ms > 7 && width(mv, ms, true) > r * 1.7) ms -= 0.5;
    this.text(mv, cx - width(mv, ms, true) / 2, cy + (b.merkez && b.merkez.l ? 1.5 : ms * 0.35), ms, true, C.ink);
    if (b.merkez && b.merkez.l) { var ml2 = fit(b.merkez.l, r * 1.6, 6.3, false); this.text(ml2, cx - width(ml2, 6.3, false) / 2, cy + 10, 6.3, false, C.ink3); }
    var lx = x + D + 14, lw = Math.min(w - D - 14, 300), ly = this.y + Math.max(0, (D - legH) / 2);
    rows.forEach(function (rr, i) {
      var col = rr[2] || PALET[i % PALET.length], val = self.fmt(rr[1], b.f), pc = self.fmt(rr[1] / tot, 'pct');
      var pw = width(pc, 7, false), vw = width(val, 7.2, true);
      self.rect(lx, ly + 2.8, 7, 7, col);
      self.text(fit(rr[0], lw - 11 - vw - pw - 14, 7.4, false), lx + 11, ly + 9.2, 7.4, false, C.ink);
      self.text(pc, lx + lw - pw, ly + 9.2, 7, false, C.ink3);
      self.text(val, lx + lw - pw - 8 - vw, ly + 9.2, 7.2, true, C.ink);
      ly += lh;
    });
    this.y = y0 + h;
    return h;
  };
  // oran çubukları: yüzde (0–1), isteğe bağlı hedef çizgisi ve alt yazı (34 / 40)
  P.grOran = function (b, x, w) {
    var flow = x == null; x = x == null ? this.ml : x; w = w || this.cw;
    var rows = b.rows, rh = 17, capH = b.title ? 14 : 0, h = capH + Math.max(rows.length, 1) * rh + 8, self = this;
    if (flow) this.space(h);
    var y0 = this.y;
    if (b.title) this.caption(b.title, x, w);
    var lw = Math.min(w * 0.42, Math.max.apply(null, rows.map(function (r) { return width(r.l, 7.4, false); }).concat([20])) + 8);
    var aw = Math.max.apply(null, rows.map(function (r) { return width(r.alt || '', 6.6, false); }).concat([0]));
    var vw = 34 + (aw ? aw + 6 : 0), tw = Math.max(30, w - lw - vw - 6);
    rows.forEach(function (r) {
      var yy = self.y, v = r.v == null || !isFinite(r.v) ? null : Math.max(0, Math.min(1, r.v));
      self.text(fit(r.l, lw - 6, 7.4, false), x, yy + 10, 7.4, false, C.ink);
      self.rect(x + lw, yy + 4.5, tw, 7, C.track);
      if (v) self.rect(x + lw, yy + 4.5, Math.max(1, tw * v), 7, r.c || C.head);
      if (r.hedef != null) self.rect(x + lw + tw * Math.min(1, r.hedef) - 0.6, yy + 2.5, 1.2, 11, C.ink2);
      var vt = r.v == null ? '–' : self.fmt(r.v, 'pct');
      self.text(vt, x + lw + tw + 6, yy + 10.2, 7.6, true, C.ink);
      if (r.alt) self.text(r.alt, x + lw + tw + 6 + 34, yy + 10, 6.6, false, C.ink3);
      self.y += rh;
    });
    this.y = y0 + h;
    return h;
  };
  // huni: adım adım azalan sayılar, sağda bir önceki adıma göre oran
  P.grHuni = function (b, x, w) {
    var flow = x == null; x = x == null ? this.ml : x; w = w || this.cw;
    var rows = b.rows, rh = 18, gap = 3, capH = b.title ? 14 : 0, h = capH + rows.length * (rh + gap) + 8, self = this;
    if (flow) this.space(h);
    var y0 = this.y;
    if (b.title) this.caption(b.title, x, w);
    var max = Math.max.apply(null, rows.map(function (r) { return r[1] || 0; }).concat([1]));
    var lw = Math.min(w * 0.34, Math.max.apply(null, rows.map(function (r) { return width(r[0], 7.4, false); })) + 8), cw2 = 46, bwMax = w - lw - cw2;
    rows.forEach(function (r, i) {
      var yy = self.y, bw = Math.max(bwMax * 0.1, bwMax * (r[1] || 0) / max), bx = x + lw + (bwMax - bw) / 2, col = r[2] || PALET[i % PALET.length];
      self.text(fit(r[0], lw - 6, 7.4, false), x, yy + 12, 7.4, false, C.ink);
      self.rect(bx, yy, bw, rh, col);
      var vt = self.fmt(r[1], b.f || 'int'), vw = width(vt, 8, true);
      if (vw + 8 <= bw) self.text(vt, bx + (bw - vw) / 2, yy + 12.3, 8, true, '#ffffff');
      else self.text(vt, bx + bw + 4, yy + 12.3, 8, true, C.ink);
      if (i > 0 && rows[i - 1][1]) { var ot = '→ ' + self.fmt(r[1] / rows[i - 1][1], 'pct'); self.text(ot, x + w - width(ot, 7, false), yy + 12, 7, false, C.ink2); }
      self.y += rh + gap;
    });
    this.y = y0 + h;
    return h;
  };
  // öne çıkanlar: renkli noktalı kısa cümleler
  P.bulgular = function (b, x, w) {
    var flow = x == null; x = x == null ? this.ml : x; w = w || this.cw;
    var pad = 10, fs = 8, lh = 10.8, tw = w - pad * 2 - 13, self = this, items = b.items || [];
    var lines = items.map(function (it) { return wrap(it.t, tw, fs, false); });
    var ih = lines.reduce(function (a, l) { return a + l.length * lh + 4.5; }, 0);
    var h = pad + 16 + (items.length ? ih : 12) + pad - 4;
    if (flow) this.space(h + 10);
    var y0 = this.y;
    this.rect(x, y0, w, h, C.box, C.line, 0.5);
    this.rect(x, y0, 2.6, h, C.head);
    this.text(b.title || 'Öne çıkanlar', x + pad + 2, y0 + pad + 8.5, 9.5, true, C.head);
    var yy = y0 + pad + 17;
    if (!items.length) this.text(b.empty || 'Bu dönemde öne çıkan bir bulgu yok.', x + pad + 2, yy + 7, fs, false, C.ink3);
    items.forEach(function (it, i) {
      var col = { iyi: C.good, kotu: C.bad, uyari: C.warn, bilgi: C.head }[it.k] || C.head;
      self.circle(x + pad + 5, yy + 3.6, 2.4, col);
      lines[i].forEach(function (l, k) { self.text(l, x + pad + 13, yy + 6.4 + k * lh, fs, false, C.ink); });
      yy += lines[i].length * lh + 4.5;
    });
    this.y = y0 + h + 10;
    return h + 10;
  };
  // içindekiler: sayfa numaraları yerleşimden sonra yazılır (tocYaz)
  P.toc = function (b) {
    var E = this.tocListe, x = this.ml, w = this.cw, lh = 13;
    if (!E.length) return 0;
    var h = 22 + E.length * lh + 8;
    this.space(Math.min(h, 22 + lh * 3));
    this.text('İçindekiler', x, this.y + 10, 10.5, true, C.head);
    this.line(x, this.y + 15, x + w, this.y + 15, C.line, 0.6);
    this.y += 22;
    E.forEach(function (e) {
      if (this.y + lh > this.bottom()) this.newPage();
      var no = e.no + '.', tx = x + 20, t = fit(e.text + (e.sub ? '  ·  ' + e.sub : ''), w * 0.72, 8.6, false);
      this.text(no, x + 2, this.y + 9, 8.6, true, C.head);
      this.text(t, tx, this.y + 9, 8.6, false, C.ink);
      this.dashed(tx + width(t, 8.6, false) + 5, this.y + 8.6, x + w - 22, this.y + 8.6, '#aab3bd', 0.7);
      this.tocYer[e.i] = { page: this.pages.length - 1, x: x + w, y: this.y + 9 };
      this.y += lh;
    }, this);
    this.y += 8;
    return h;
  };
  P.tocYaz = function () {
    var self = this, save = this.page;
    this.tocListe.forEach(function (e) {
      var yer = self.tocYer[e.i], sp = self.tocSayfa[e.i];
      if (!yer || sp == null) return;
      self.page = self.pages[yer.page];
      var s2 = String(sp); self.text(s2, yer.x - width(s2, 8.6, true), yer.y, 8.6, true, C.ink2);
    });
    this.page = save;
  };
  // imza: hazırlayan / onaylayan
  P.imza = function (b) {
    var x = this.ml, w = this.cw, items = b.items || [], n = Math.max(items.length, 1), gap = 22, bw = (w - gap * (n - 1)) / n, h = 84, self = this;
    this.space(h + 16);
    var y0 = this.y + 8;
    items.forEach(function (it, i) {
      var bx = x + i * (bw + gap);
      self.text(it.rol, bx, y0 + 9, 8.8, true, C.head);
      self.line(bx, y0 + 14, bx + bw, y0 + 14, C.head, 0.8);
      [['Ad soyad', it.ad], ['Unvan', it.unvan], ['Tarih', it.tarih], ['İmza', '']].forEach(function (z, k) {
        var yy = y0 + 29 + k * 14, lab = z[0] + ':';
        self.text(lab, bx, yy, 7.8, false, C.ink3);
        var vx = bx + 46;
        if (z[1]) self.text(fit(z[1], bw - 48, 8.2, true), vx, yy, 8.2, true, C.ink);
        else self.dashed(vx, yy + 1, bx + bw, yy + 1, '#aab3bd', 0.7);
      });
    });
    this.y = y0 + h;
    return h;
  };
  /* resmî yazı (izin belgesi): her blok kendi sayfasında. b: { antet, birim, tarih, baslik, alt, kime: [satır] (ilki kalın), govde: [paragraf],
   * tablo: { cols: [başlık], rows: [[…]], w: [oran] }, imza: [satır] (ilki kalın), not } */
  P.belge = function (b) {
    this.newPage(true);
    var W = this.W, ml = 68, mr = 68, cw = W - ml - mr, y = 58, self = this;
    this.rect(0, 0, W, 5, C.accent);
    this.text(b.antet || 'TÜRK KIZILAY', ml, y, 15, true, C.head);
    if (b.birim) this.text(b.birim, ml, y + 15, 9.2, false, C.ink2);
    if (b.tarih) { var tt = 'Tarih: ' + b.tarih; this.text(tt, W - mr - width(tt, 9.5, false), y, 9.5, false, C.ink2); }
    this.line(ml, y + 27, W - mr, y + 27, C.line, 0.8);
    this.rect(ml, y + 26.2, 40, 1.6, C.accent);
    y += 70;
    var bw = width(b.baslik, 16, true);
    this.text(b.baslik, (W - bw) / 2, y, 16, true, C.ink);
    if (b.alt) { y += 16; this.text(b.alt, (W - width(b.alt, 10, false)) / 2, y, 10, false, C.ink2); }
    y += 34;
    (b.kime || []).forEach(function (l, i) {
      wrap(l, cw, 11, i === 0).forEach(function (q) { self.text(q, ml, y, 11, i === 0, C.ink); y += 15; });
    });
    y += 16;
    (b.govde || []).forEach(function (p) {
      wrap(p, cw, 11, false).forEach(function (q) { self.text(q, ml, y, 11, false, C.ink); y += 16.5; });
      y += 7;
    });
    if (b.tablo && b.tablo.rows.length) {
      y += 6;
      var T = b.tablo, rh = 23, top = T.w.reduce(function (a, c) { return a + c; }, 0), xs = [ml];
      T.w.forEach(function (c) { xs.push(xs[xs.length - 1] + cw * c / top); });
      this.rect(ml, y, cw, rh, C.tot);
      T.cols.forEach(function (c, i) { self.text(c, xs[i] + 8, y + 15, 9.5, true, C.head); });
      T.rows.forEach(function (r, k) {
        var yy = y + rh * (k + 1);
        self.line(ml, yy, ml + cw, yy, C.line, 0.6);
        r.forEach(function (v, i) { self.text(fit(v, xs[i + 1] - xs[i] - 14, 10.5, i === 0), xs[i] + 8, yy + 15.5, 10.5, i === 0, C.ink); });
      });
      var son = y + rh * (T.rows.length + 1);
      this.line(ml, son, ml + cw, son, C.line, 0.6);
      this.rect(ml, y, cw, rh * (T.rows.length + 1), null, C.line, 0.6);
      y = son + 18;
    }
    // imza: sağda, altında imza / kaşe için boşluk
    y = Math.max(y + 24, 560);
    var ix = ml + cw * 0.52, iw = cw * 0.48;
    (b.imza || []).forEach(function (l, i) { self.text(fit(l, iw, i === 0 ? 10.5 : 10, i === 0), ix, y, i === 0 ? 10.5 : 10, i === 0, i === 0 ? C.ink : C.ink2); y += 14.5; });
    y += 22;
    this.text('İmza / Kaşe', ix, y, 8.5, false, C.ink3);
    this.dashed(ix + 52, y + 1, ix + iw, y + 1, '#aab3bd', 0.7);
    if (b.not) wrap(b.not, cw, 7.8, false).forEach(function (q, i) { self.text(q, ml, self.H - 62 + i * 10, 7.8, false, C.ink3); });
    this.y = this.H;
    return 0;
  };
  P.measure = function (b, w) {
    var saveY = this.y, savePage = this.page; this.dry = true; this.y = 0;
    var h = this.block(b, 0, w);
    this.dry = false; this.y = saveY; this.page = savePage;
    return h;
  };
  P.block = function (b, x, w) {
    switch (b.type) {
      case 'h': return this.heading(b, x, w);
      case 'note': return this.note(b, x, w);
      case 'kpis': return this.kpis(b, x, w);
      case 'table': return this.table(b, x, w);
      case 'bars': return this.bars(b, x, w);
      case 'hbars': return this.hbars(b, x, w);
      case 'parcali': return this.grParcali(b, x, w);
      case 'line': return this.grLine(b, x, w);
      case 'donut': return this.grDonut(b, x, w);
      case 'oran': return this.grOran(b, x, w);
      case 'huni': return this.grHuni(b, x, w);
      case 'bulgular': return this.bulgular(b, x, w);
      case 'toc': return x == null ? this.toc(b) : 0;
      case 'imza': return x == null ? this.imza(b) : 0;
      case 'belge': return x == null ? this.belge(b) : 0;
      case 'ciz': if (x == null) { this.newPage(true); if (!this.dry) b.ciz(this); this.y = this.H; } return 0;
      case 'break': if (x == null && this.y > this.mt + 40 && (!b.ilk || this.pages.length === 1)) this.newPage(); return 0;
      case 'row': return this.row(b, x, w);
      default: return 0;
    }
  };
  P.row = function (b, x, w) {
    var items = b.items.filter(function (it) { return it && it.pdf !== false; });
    if (x != null && items.length) {   // ölçüm: yan yana yerleşimde en yüksek öğe
      var gp = 16, iw0 = (w - gp * (items.length - 1)) / items.length, mx = 0;
      items.forEach(function (it) { var y0 = this.y, h0 = this.block(it, x, iw0); this.y = y0; if (h0 > mx) mx = h0; }, this);
      return mx;
    }
    if (!items.length) return 0;
    var gap = 16, iw = (this.cw - gap * (items.length - 1)) / items.length, self = this;
    var hs = items.map(function (it) { return self.measure(it, iw); }), h = Math.max.apply(null, hs);
    if (h > this.bottom() - this.mt - 30) { items.forEach(function (it) { this.block(it); }, this); return 0; }
    this.space(h);
    var y0 = this.y;
    items.forEach(function (it, i) { self.y = y0; self.block(it, self.ml + i * (iw + gap), iw); });
    this.y = y0 + h;
    return h;
  };

  /* ---------------- PDF dosyası ---------------- */
  var enc = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
  function bytesOf(s) { return enc.encode(s); }
  function b64bytes(b64) { var bin = atob(b64), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
  function deflate(u8) {
    if (typeof CompressionStream === 'undefined') return Promise.resolve(null);
    try {
      var cs = new CompressionStream('deflate'), w = cs.writable.getWriter();
      w.write(u8); w.close();
      return new Response(cs.readable).arrayBuffer().then(function (ab) { return new Uint8Array(ab); }, function () { return null; });
    } catch (e) { return Promise.resolve(null); }
  }
  function utf16hex(s) {
    var hx = 'FEFF';
    for (var i = 0; i < s.length; i++) hx += ('000' + s.charCodeAt(i).toString(16)).slice(-4).toUpperCase();
    return '<' + hx + '>';
  }
  function toUnicode(f) {
    var lines = [], gs = [];
    f.uni.forEach(function (cp, g) { if (cp != null) gs.push([g, cp]); });
    for (var i = 0; i < gs.length; i += 100) {
      var ch = gs.slice(i, i + 100);
      lines.push(ch.length + ' beginbfchar');
      ch.forEach(function (p) {
        var u = String.fromCodePoint(p[1]), hx = '';
        for (var k = 0; k < u.length; k++) hx += ('000' + u.charCodeAt(k).toString(16)).slice(-4);
        lines.push('<' + ('000' + p[0].toString(16)).slice(-4) + '> <' + hx + '>');
      });
      lines.push('endbfchar');
    }
    return '/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n' +
      '/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <ffff>\nendcodespacerange\n' + lines.join('\n') +
      '\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend';
  }
  P.assemble = function () {
    var self = this, F = fonts(), objs = [], streams = [];
    var add = function (body, stream) { objs.push({ body: body, stream: stream || null }); return objs.length; };
    var catalog = add(''), pagesId = add(''), info = add('');
    var fontIds = {};
    ['R', 'B'].forEach(function (k) {
      var f = F[k], src = f.src;
      var file = add('<< /Length1 ' + src.len1 + ' /Filter /FlateDecode', b64bytes(src.b64));
      var desc = add('<< /Type /FontDescriptor /FontName /' + src.name + ' /Flags 32 /FontBBox [' + src.bbox.join(' ') + '] /ItalicAngle 0 /Ascent ' + src.asc +
        ' /Descent ' + src.desc + ' /CapHeight ' + src.cap + ' /StemV ' + (k === 'B' ? 120 : 80) + ' /FontFile2 ' + file + ' 0 R >>');
      var cid = add('<< /Type /Font /Subtype /CIDFontType2 /BaseFont /' + src.name + ' /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ' + desc +
        ' 0 R /DW 500 /W [0 [' + src.w.join(' ') + ']] /CIDToGIDMap /Identity >>');
      var tu = add('<<', bytesOf(toUnicode(f)));
      fontIds[k] = add('<< /Type /Font /Subtype /Type0 /BaseFont /' + src.name + ' /Encoding /Identity-H /DescendantFonts [' + cid + ' 0 R] /ToUnicode ' + tu + ' 0 R >>');
    });
    // resimler (model.resimler: { ad: { w, h, veri: Uint8Array (JPEG), renk: 'DeviceRGB' | 'DeviceGray' | 'DeviceCMYK' } }); ad PDF adı olur (harf ve rakam)
    var R = this.m.resimler || {}, xo = Object.keys(R).filter(function (k) { return /^[A-Za-z][A-Za-z0-9]*$/.test(k) && R[k] && R[k].veri && R[k].w > 0 && R[k].h > 0; }).map(function (k) {
      var r = R[k], cmyk = r.renk === 'DeviceCMYK';
      return '/' + k + ' ' + add('<< /Type /XObject /Subtype /Image /Width ' + Math.round(r.w) + ' /Height ' + Math.round(r.h) + ' /ColorSpace /' + (r.renk || 'DeviceRGB') + ' /BitsPerComponent 8' + (cmyk ? ' /Decode [1 0 1 0 1 0 1 0]' : '') + ' /Filter /DCTDecode', r.veri) + ' 0 R';
    });
    var kaynak = ' >> /ProcSet [/PDF /Text' + (xo.length ? ' /ImageC' : '') + ']' + (xo.length ? ' /XObject << ' + xo.join(' ') + ' >>' : '') + ' >> /Contents ';
    var pageIds = [];
    var N = this.pages.length;
    this.pages.forEach(function (ops, i) {
      // alt bilgi (resmî yazıda yok)
      self.page = ops;
      if (self.m.altBilgi === false) {
        var c0 = add('<<', bytesOf(ops.join('\n')));
        streams.push(c0);
        pageIds.push(add('<< /Type /Page /Parent ' + pagesId + ' 0 R /MediaBox [0 0 ' + n2(self.W) + ' ' + n2(self.H) + '] /Resources << /Font << /F1 ' + fontIds.R + ' 0 R /F2 ' + fontIds.B +
          ' 0 R' + kaynak + c0 + ' 0 R >>'));
        return;
      }
      var yb = self.H - self.mb + 16;
      self.line(self.ml, yb - 9, self.W - self.mr, yb - 9, C.line, 0.6);
      self.text(self.m.footer || '', self.ml, yb, 7, false, C.ink3);
      var pn = 'Sayfa ' + (i + 1) + ' / ' + N, gz = self.m.gizlilik === false ? '' : 'Kişisel veri içerir · yalnız kurum içi kullanım içindir';
      self.text(pn, self.W - self.mr - width(pn, 7, false), yb, 7, false, C.ink3);
      if (gz) self.text(gz, (self.W - width(gz, 6.5, false)) / 2, yb, 6.5, false, C.ink3);
      var content = add('<<', bytesOf(ops.join('\n')));
      streams.push(content);
      pageIds.push(add('<< /Type /Page /Parent ' + pagesId + ' 0 R /MediaBox [0 0 ' + n2(self.W) + ' ' + n2(self.H) + '] /Resources << /Font << /F1 ' + fontIds.R + ' 0 R /F2 ' + fontIds.B +
        ' 0 R' + kaynak + content + ' 0 R >>'));
    });
    objs[catalog - 1].body = '<< /Type /Catalog /Pages ' + pagesId + ' 0 R /Lang (tr-TR) /ViewerPreferences << /DisplayDocTitle true >> >>';
    objs[pagesId - 1].body = '<< /Type /Pages /Kids [' + pageIds.map(function (id) { return id + ' 0 R'; }).join(' ') + '] /Count ' + pageIds.length + ' >>';
    var d = new Date(), p2 = function (v) { return (v < 10 ? '0' : '') + v; };
    var ds = 'D:' + d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + p2(d.getHours()) + p2(d.getMinutes()) + p2(d.getSeconds());
    objs[info - 1].body = '<< /Title ' + utf16hex(this.m.title + (this.m.period ? ' · ' + this.m.period : '')) + ' /Producer (Donor Takip) /Creator ' + utf16hex('Donör Takip') + ' /CreationDate (' + ds + ') >>';
    // içerik akışları sıkıştırılır (destekleniyorsa)
    return Promise.all(streams.map(function (id) { return deflate(objs[id - 1].stream).then(function (z) { if (z && z.length < objs[id - 1].stream.length) { objs[id - 1].stream = z; objs[id - 1].body = '<< /Filter /FlateDecode'; } }); }))
      .then(function () {
        var chunks = [], off = 0, xref = [];
        var push = function (u) { chunks.push(u); off += u.length; };
        push(bytesOf('%PDF-1.4\n')); push(new Uint8Array([37, 226, 227, 207, 211, 10]));
        objs.forEach(function (o, i) {
          xref.push(off);
          if (o.stream) {
            push(bytesOf((i + 1) + ' 0 obj\n' + o.body + ' /Length ' + o.stream.length + ' >>\nstream\n'));
            push(o.stream);
            push(bytesOf('\nendstream\nendobj\n'));
          } else push(bytesOf((i + 1) + ' 0 obj\n' + o.body + '\nendobj\n'));
        });
        var xs = off, x = 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n';
        xref.forEach(function (o) { x += ('000000000' + o).slice(-10) + ' 00000 n \n'; });
        x += 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root ' + catalog + ' 0 R /Info ' + info + ' 0 R >>\nstartxref\n' + xs + '\n%%EOF\n';
        push(bytesOf(x));
        var out = new Uint8Array(off), p = 0;
        chunks.forEach(function (c) { out.set(c, p); p += c.length; });
        return out;
      });
  };

  /** model: { title, period, info:[satır], footer, landscape, blocks:[…] } · fmt(değer, biçim) → metin */
  PDFR.build = function (model, fmt) {
    return new Promise(function (res) { res(); }).then(function () {
      var doc = new Doc(model, fmt);
      model.blocks.forEach(function (b) {
        if (b && b.type === 'h' && b.pdf !== false && b.no != null) { b._toc = doc.tocListe.length; doc.tocListe.push({ i: b._toc, no: b.no, text: b.text, sub: b.tocSub || '' }); }
      });
      if (!model.belge) doc.cover();   // resmî yazıda kapak yok, her blok kendi sayfası
      var B = model.blocks.filter(function (b) { return b && b.pdf !== false; });
      B.forEach(function (b, i) {
        // başlık bir sonraki bloğun başıyla aynı sayfada kalsın (tabloda başlık ve ilk satırlar)
        if (b.type === 'h' && B[i + 1] && B[i + 1].type !== 'h') {
          var nx = B[i + 1], nh = 0;
          try { nh = doc.measure(nx, doc.cw); } catch (e) { nh = 100; }
          b._sonraki = Math.min(nh, nx.type === 'table' ? 70 : nx.type === 'note' ? 30 : 280);
        }
        doc.block(b);
      });
      doc.tocYaz();
      model.sayfa = doc.pages.length;
      return doc.assemble();
    });
  };

  PDFR._Doc = Doc;
  root.PDFR = PDFR;
  if (typeof module !== 'undefined' && module.exports) module.exports = PDFR;
})(typeof window !== 'undefined' ? window : globalThis);
