/* Donör Takip – kullanıcının kendi Excel tablosunun (şablon) güncel verilerle aynısını üretir.
 * Şablondaki sayfalar, formüller, biçimler, resimler ve grafikler olduğu gibi kalır; yalnızca uygulamada
 * tutulan giriş hücreleri (Donör Kayıt, personel seçimleri, ek görevler, ek konsültasyon, ajanda, arşivler,
 * listeler, kapanış) güncellenir. Değişmeyen zip parçaları sıkıştırılmış hâliyle kopyalanır.
 */
(function (root) {
  'use strict';
  var X = root.XLSXIO, DT = root.DT, T = {};
  var dec = new TextDecoder('utf-8'), enc = new TextEncoder();
  var S = function (v) { return v == null ? '' : String(v); };

  /* ---------------- zip: ham okuma / yazma ---------------- */
  function readEntries(u8) {
    var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), eocd = -1;
    for (var i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('Şablon bir Excel (.xlsx) dosyası değil.');
    var n = dv.getUint16(eocd + 10, true), p = dv.getUint32(eocd + 16, true), list = [];
    for (var k = 0; k < n; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('Şablonun zip dizini bozuk.');
      var e = {
        flags: dv.getUint16(p + 8, true), method: dv.getUint16(p + 10, true), time: dv.getUint16(p + 12, true), date: dv.getUint16(p + 14, true),
        crc: dv.getUint32(p + 16, true), csize: dv.getUint32(p + 20, true), usize: dv.getUint32(p + 24, true),
        extAttr: dv.getUint32(p + 38, true), off: dv.getUint32(p + 42, true)
      };
      if (e.csize === 0xFFFFFFFF || e.usize === 0xFFFFFFFF || e.off === 0xFFFFFFFF) throw new Error('Şablon çok büyük (zip64 desteklenmiyor).');
      var nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
      e.nameBytes = u8.slice(p + 46, p + 46 + nl);
      e.name = dec.decode(e.nameBytes);
      var lnl = dv.getUint16(e.off + 26, true), lel = dv.getUint16(e.off + 28, true), ds = e.off + 30 + lnl + lel;
      e.data = u8.subarray(ds, ds + e.csize);
      list.push(e);
      p += 46 + nl + el + cl;
    }
    return list;
  }
  function entryText(e) {
    if (e.method === 0) return Promise.resolve(dec.decode(e.data));
    return X.inflateRaw(e.data, e.usize).then(function (b) { return dec.decode(b); });
  }
  function deflateRaw(u8) {
    if (typeof CompressionStream === 'undefined') return Promise.resolve(null);
    try {
      var cs = new CompressionStream('deflate-raw');
      return new Response(new Blob([u8]).stream().pipeThrough(cs)).arrayBuffer()
        .then(function (b) { return new Uint8Array(b); }).catch(function () { return null; });
    } catch (err) { return Promise.resolve(null); }
  }
  function setText(e, text) {
    var raw = enc.encode(text);
    e.crc = X.crc32(raw); e.usize = raw.length;
    return deflateRaw(raw).then(function (z) {
      if (z && z.length < raw.length) { e.method = 8; e.data = z; } else { e.method = 0; e.data = raw; }
    });
  }
  function writeZip(list) {
    var parts = [], central = [], off = 0;
    list.forEach(function (e) {
      var flags = e.flags & 0x0800;   // UTF-8 ad bayrağı kalır; veri tanımlayıcı kullanılmaz
      var h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, flags, true); h.setUint16(8, e.method, true);
      h.setUint16(10, e.time, true); h.setUint16(12, e.date, true); h.setUint32(14, e.crc, true);
      h.setUint32(18, e.data.length, true); h.setUint32(22, e.usize, true); h.setUint16(26, e.nameBytes.length, true); h.setUint16(28, 0, true);
      parts.push(new Uint8Array(h.buffer), e.nameBytes, e.data);
      var c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, flags, true); c.setUint16(10, e.method, true);
      c.setUint16(12, e.time, true); c.setUint16(14, e.date, true); c.setUint32(16, e.crc, true); c.setUint32(20, e.data.length, true);
      c.setUint32(24, e.usize, true); c.setUint16(28, e.nameBytes.length, true); c.setUint32(38, e.extAttr || 0, true); c.setUint32(42, off, true);
      central.push(new Uint8Array(c.buffer), e.nameBytes);
      off += 30 + e.nameBytes.length + e.data.length;
    });
    var cdSize = central.reduce(function (s, p) { return s + p.length; }, 0);
    var z = new DataView(new ArrayBuffer(22));
    z.setUint32(0, 0x06054b50, true); z.setUint16(8, list.length, true); z.setUint16(10, list.length, true);
    z.setUint32(12, cdSize, true); z.setUint32(16, off, true);
    var all = parts.concat(central, [new Uint8Array(z.buffer)]);
    var out = new Uint8Array(off + cdSize + 22), q = 0;
    all.forEach(function (a) { out.set(a, q); q += a.length; });
    return out;
  }

  /* ---------------- hücre yazımı ---------------- */
  function escX(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '');
  }
  var E = { t: 'e' };
  function txt(v) { v = S(v); return v.trim() === '' ? E : { t: 's', v: v }; }
  function num(v) { return v == null || v === '' || isNaN(+v) ? E : { t: 'n', v: +v }; }
  function numOrTxt(v) { v = S(v).trim(); return /^-?\d+(\.\d+)?$/.test(v) ? num(v) : txt(v); }
  function cellXml(ref, sAttr, sp) {
    var a = '<c r="' + ref + '"' + (sAttr != null ? ' s="' + sAttr + '"' : '');
    if (sp.t === 'e') return a + '/>';
    if (sp.t === 'n') return a + '><v>' + sp.v + '</v></c>';
    if (sp.t === 'f') return a + '><f>' + sp.f + '</f>' + (sp.v != null ? '<v>' + sp.v + '</v>' : '') + '</c>';   // formül şablondaki (XML'e kaçırılmış) metinle yazılır
    var v = escX(sp.v), pre = /^\s|\s$|\n/.test(sp.v) ? ' xml:space="preserve"' : '';
    return a + ' t="inlineStr"><is><t' + pre + '>' + v + '</t></is></c>';
  }
  function same(cell, sp) {
    var empty = !cell || (!cell.f && (cell.v == null || cell.v === '' || cell.v === false));
    if (sp.t === 'e') return empty;
    if (sp.t === 'f') return !!(cell && cell.f);
    if (!cell || cell.f) return false;
    if (sp.t === 'n') return typeof cell.v === 'number' && Math.abs(cell.v - sp.v) < 1e-9;
    if (sp.t === 's') return typeof cell.v === 'string' ? cell.v.trim() === S(sp.v).trim() : S(cell.v) === S(sp.v).trim();
    return false;
  }
  // Bir sayfadaki değişiklikler: { satır: { sütun: spec } }
  function Changes(cur) { this.cur = cur || {}; this.ch = {}; this.n = 0; }
  Changes.prototype.set = function (r, c, sp, overF) {
    var cell = this.cur[r] && this.cur[r][c];
    if (cell && cell.f && sp.t !== 'f' && !overF) return;   // formül hücresinin üstüne yazılmaz
    if (!sp.zorla && same(cell, sp)) return;
    (this.ch[r] = this.ch[r] || {})[c] = sp; this.n++;
  };

  var ROW_RE = /<row\b([^>]*?)(\/>|>([\s\S]*?)<\/row>)/g;
  var CELL_RE = /<c\b([^>]*?)(\/>|>([\s\S]*?)<\/c>)/g;
  function attrOf(a, n) { var m = new RegExp('(?:^|\\s)' + n + '="([^"]*)"').exec(a); return m ? m[1] : null; }
  function cellsOfRow(body) {
    var out = [], m; CELL_RE.lastIndex = 0;
    while ((m = CELL_RE.exec(body))) {
      var ref = attrOf(m[1], 'r'); if (!ref) continue;
      out.push({ col: X.colIndex(ref), s: attrOf(m[1], 's'), xml: m[0], inner: m[3] || '' });
    }
    return out;
  }
  // Ham formül metni (XML'deki hâliyle)
  function rawFormula(xml, ref) {
    var i = xml.indexOf('<c r="' + ref + '"');
    if (i < 0) return null;
    var j = xml.indexOf('</c>', i), k = xml.indexOf('/>', i), gt = xml.indexOf('>', i);
    if (k >= 0 && k < gt) return null;
    var cell = xml.slice(i, j), m = /<f(?:\s[^>]*)?>([\s\S]*?)<\/f>/.exec(cell);
    return m ? m[1] : null;
  }

  /* Paylaşılan formülleri (Excel'in kaydettiği dosyalarda) her hücreye açık yazar; böylece hücre değiştirmek güvenli olur. */
  function shiftFormula(f, dr, dc) {
    var out = '', i = 0;
    while (i < f.length) {
      var ch = f.charAt(i);
      if (ch === '"' || ch === "'") { var j = f.indexOf(ch, i + 1); while (j >= 0 && f.charAt(j + 1) === ch) j = f.indexOf(ch, j + 2); j = j < 0 ? f.length - 1 : j; out += f.slice(i, j + 1); i = j + 1; continue; }
      var m = /^(\$?)([A-Z]{1,3})(\$?)(\d{1,7})(?![A-Za-z0-9_(])/.exec(f.slice(i, i + 16));
      var prev = i ? f.charAt(i - 1) : '';
      if (m && !/[A-Za-z0-9_.]/.test(prev)) {
        var col = m[1] ? m[2] : X.colName(X.colIndex(m[2]) + dc), row = m[3] ? +m[4] : +m[4] + dr;
        out += m[1] + col + m[3] + row; i += m[0].length; continue;
      }
      out += ch; i++;
    }
    return out;
  }
  function unshare(xml) {
    if (xml.indexOf('t="shared"') < 0) return xml;
    var masters = {}, re = /<c\b[^>]*?\br="([A-Z]+)(\d+)"[^>]*>(?:(?!<\/c>)[\s\S])*?<f\b([^>]*?)\bt="shared"([^>]*)>([\s\S]*?)<\/f>/g, m;
    while ((m = re.exec(xml))) {
      var at = m[3] + m[4], si = attrOf(at, 'si');
      if (attrOf(at, 'ref') && si != null) masters[si] = { c: X.colIndex(m[1]), r: +m[2], f: m[5] };
    }
    return xml.replace(/<c\b([^>]*?)\br="([A-Z]+)(\d+)"([^>]*)>([\s\S]*?)<\/c>/g, function (all, a1, cl, rw, a2, inner) {
      if (inner.indexOf('t="shared"') < 0) return all;
      var fm = /<f\b([^>]*?)(?:\/>|>([\s\S]*?)<\/f>)/.exec(inner); if (!fm) return all;
      var si = attrOf(fm[1], 'si'), ms = masters[si]; if (!ms) return all;
      var f = shiftFormula(ms.f, +rw - ms.r, X.colIndex(cl) - ms.c);
      return '<c' + a1 + ' r="' + cl + rw + '"' + a2 + '>' + inner.replace(fm[0], '<f>' + f + '</f>') + '</c>';
    });
  }

  function patchSheet(xml, chg, styleRow) {
    var rows = Object.keys(chg.ch).map(Number);
    if (!rows.length) return xml;
    xml = unshare(xml);
    var done = {}, styleCells = null;
    var buildCells = function (rn, existing, ch) {
      var map = {};
      existing.forEach(function (c) { map[c.col] = c; });
      Object.keys(ch).forEach(function (k) {
        var col = +k, old = map[col], s = old ? old.s : (styleCells && styleCells[col] ? styleCells[col] : null);
        map[col] = { col: col, s: s, xml: cellXml(X.colName(col) + rn, s, ch[k]) };
      });
      return Object.keys(map).map(Number).sort(function (a, b) { return a - b; }).map(function (c) { return map[c].xml; }).join('');
    };
    if (styleRow) {
      var sm = new RegExp('<row\\b[^>]*?\\br="' + styleRow + '"[^>]*>([\\s\\S]*?)<\\/row>').exec(xml);
      if (sm) { styleCells = {}; cellsOfRow(sm[1]).forEach(function (c) { styleCells[c.col] = c.s; }); }
    }
    var out = xml.replace(ROW_RE, function (m, attrs, tail, body) {
      var rn = +(/\br="(\d+)"/.exec(attrs) || [0, 0])[1], ch = chg.ch[rn];
      if (!ch) return m;
      done[rn] = 1;
      return '<row' + attrs.replace(/\s+spans="[^"]*"/, '') + '>' + buildCells(rn, cellsOfRow(body || ''), ch) + '</row>';
    });
    var missing = rows.filter(function (r) { return !done[r]; }).sort(function (a, b) { return a - b; });
    if (missing.length) {
      var starts = [], re = /<row\b[^>]*?\br="(\d+)"/g, m;
      while ((m = re.exec(out))) starts.push({ r: +m[1], at: m.index });
      var endAt = out.indexOf('</sheetData>');
      if (endAt < 0) { out = out.replace('<sheetData/>', '<sheetData></sheetData>'); endAt = out.indexOf('</sheetData>'); }
      var ins = [];
      missing.forEach(function (r) {
        var pos = endAt;
        for (var k = 0; k < starts.length; k++) if (starts[k].r > r) { pos = starts[k].at; break; }
        ins.push({ at: pos, xml: '<row r="' + r + '">' + buildCells(r, [], chg.ch[r]) + '</row>' });
      });
      for (var q = ins.length - 1; q >= 0; q--) out = out.slice(0, ins[q].at) + ins[q].xml + out.slice(ins[q].at);
      var maxR = missing[missing.length - 1];
      out = out.replace(/<dimension ref="([A-Z]+\d+):([A-Z]+)(\d+)"\/>/, function (d, a, bc, br) { return +br < maxR ? '<dimension ref="' + a + ':' + bc + maxR + '"/>' : d; });
    }
    return out;
  }

  /* ---------------- alanlar ---------------- */
  function rowNums(sh) { return Object.keys(sh || {}).map(Number).sort(function (a, b) { return a - b; }); }

  function areaDonorKayit(xml, ctx) {
    var cur = X.parseSheet(xml, ctx.sst, { maxCol: 30 }), chg = new Changes(cur), st = ctx.state;
    var headRow = 5, cols = {};
    for (var r = 1; r <= 12; r++) if (cur[r] && cur[r][1] && X.headerKey(cur[r][1].v) === 'HASTA KODU') { headRow = r; break; }
    var hr = cur[headRow] || {};
    Object.keys(hr).forEach(function (c) { var k = X.HEADERS[X.headerKey(hr[c].v)]; if (k && !(k in cols)) cols[k] = +c; });
    if (!cols.hk || !cols.top) throw new Error("Şablondaki 'Donör Kayıt' sayfasının başlıkları tanınmadı.");
    var rows = rowNums(cur), last = rows.length ? rows[rows.length - 1] : headRow;
    var cap = last - headRow;
    if (st.donors.length > cap) ctx.warn.push(cap + ' satırlık Donör Kayıt sayfasına ' + st.donors.length + ' donör sığmadı; fazlası yazılmadı.');
    var off = headRow - 1;
    var refOf = function (col) {
      if (!col) return null;
      for (var i = 0; i < rows.length; i++) {
        var rr = rows[i]; if (rr <= headRow) continue;
        var c = cur[rr][col]; if (c && c.f) { var f = rawFormula(xml, X.colName(col) + rr); if (f && !/^IF\([A-Z]+\d+="","","Aşı yok"\)$/.test(f)) return { r0: rr, f: f }; }   // DLİ satırının “Aşı yok” formülü öbür satırlara örnek olmaz
      }
      return null;
    };
    var refJ = refOf(cols.asi), refN = refOf(cols.sonIzlem);
    var gen = function (ref, r) {
      if (!ref) return null;
      if (r === ref.r0) return ref.f;
      return ref.f.replace(/([A-Z]{1,3}\$?)(\d+)(?!\d)/g, function (m, c, n) { n = +n; return n === ref.r0 ? c + r : n === ref.r0 - off ? c + (r - off) : m; });
    };
    var dliFormul = function (f, r) {
      var y = cols.yontem ? X.colName(cols.yontem) + r : '', k = f && y ? f.replace(new RegExp('ISNUMBER\\(SEARCH\\("kem",(\\$?' + X.colName(cols.yontem || 1) + '\\$?' + r + ')\\)\\)(?!,LEFT)'), 'OR(ISNUMBER(SEARCH("kem",$1)),LEFT($1,2)="DL")') : '';
      return k && k !== f ? k : /,LEFT\([^)]*\)="DL"\)/.test(f || '') ? f : 'IF(' + X.colName(cols.top) + r + '="","","Aşı yok")';
    };
    var TEXT = ['hk', 'dno', 'ad', 'tel', 'ikamet', 'yontem', 'hastane', 'aciklama', 'bolge', 'personel', 'ulasim', 'konaklama', 'tasiyan'];
    var DATES = ['sk', 'top', 'idmBas', 'idmBit'];
    for (var rn = headRow + 1; rn <= last; rn++) {
      var d = st.donors[rn - headRow - 1] || null;
      TEXT.forEach(function (k) { if (cols[k]) chg.set(rn, cols[k], txt(d ? d[k] : '')); });
      DATES.forEach(function (k) { if (cols[k]) chg.set(rn, cols[k], num(d ? d[k] : null)); });
      if (cols.idm) chg.set(rn, cols.idm, d && d.idm ? txt('✓') : E);
      if (cols.asi) {
        if (d && d.asiManual === 'YOK') chg.set(rn, cols.asi, txt('Aşı yok'), true);
        // DLİ toplama: şablonun aşı formülü yalnız kemik iliğini “Aşı yok” sayar; bu satırda koşula DLİ de eklenir. Yöntem sonradan değişirse
        // formül yine doğru çalışır, geri okununca elle girilmiş sayılmaz
        else if (d && d.top != null && DT.yontemTur(d.yontem) === 'dli') {
          var fd = dliFormul(gen(refJ, rn), rn), ref = X.colName(cols.asi) + rn;
          if (rawFormula(xml, ref) !== fd) chg.set(rn, cols.asi, { t: 'f', f: fd, zorla: true }, true);
        }
        else if (d && typeof d.asiManual === 'number') chg.set(rn, cols.asi, num(d.asiManual), true);
        else { var fj = gen(refJ, rn); if (fj) chg.set(rn, cols.asi, { t: 'f', f: fj }, true); }
      }
      if (cols.sonIzlem) {
        if (d && d.sonIzlemManual != null) chg.set(rn, cols.sonIzlem, num(d.sonIzlemManual), true);
        else { var fn = gen(refN, rn); if (fn) chg.set(rn, cols.sonIzlem, { t: 'f', f: fn }, true); }
      }
    }
    ctx.report.donor = Math.min(st.donors.length, cap);
    return chg;
  }

  // Haftalık Program: personel seçimleri
  // Uygulamadaki seçimler sayfanın altındaki gizli listeye (AA: görev kodu, AB: ad) yazılır; Haf_SecP / Haf_SecAd bu listeyi de
  // kapsar. Excel hangi haftayı gösterirse göstersin seçim kendi görevinde (PROGRAMDA sütununda) görünür, satıra bağlı kalmaz.
  // PERSONEL ▼ (K) hücreleri boş kalır; Excel'de elle yapılan seçim (ad + görünmez kod) listeden önce gelir.
  var ZW0 = '\u200b', ZW1 = '\u200c';
  function zwCode(P) { var b = ('0000000000000000' + P.toString(2)).slice(-16); return b.replace(/0/g, ZW0).replace(/1/g, ZW1); }
  T.zwCode = zwCode;
  var HAS = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
  // Listeye girecek seçimler: [{p: görev kodu (donör sırası*12 + görev), ad}] — yalnızca var olan görevler; yurt dışı taşıma hariç.
  // Geçmişte 8 hafta (kapatılmamış haftalar varsa en çok 26 hafta) geriye kadar; ileri tarihler sınırsız.
  function secimListesi(ctx) {
    var ov = ctx.state.overrides || {}, ws = DT.weekStart(ctx.today), kes = ctx.state.kapanis && ctx.state.kapanis.kesim;
    var lo = ws - 56; if (typeof kes === 'number' && kes < lo) lo = Math.max(kes, ws - 182);
    var gorev = {}; ctx.pool.forEach(function (t) { gorev[t.i + '|' + t.slot] = t; });
    var out = [];
    ctx.D.forEach(function (x) {
      for (var s = 1; s <= 12; s++) {
        // şehir dışında aşı: Excel bu dozların kişisini (sağlık kontrolüne bakan; sabahı şehir dışında kalan Ankara akşamında
        // ilgilenen) bilmez, seçim olarak yazılır
        var k = x.d.id + '|' + s, dis = DT.asiDisMi(x, s) || DT.asiAyri(x, s);
        if (!HAS(ov, k) && !dis) continue;
        var t = gorev[x.i + '|' + s]; if (!t || t.date < lo || (s === 7 && t.yd)) continue;
        out.push({ p: x.i * 12 + s, ad: HAS(ov, k) ? S(ov[k]).trim() : S(x.pers[s]).trim() });
      }
    });
    return out.sort(function (a, b) { return a.p - b.p; });
  }
  T._secimListesi = secimListesi;
  function areaHaftalikProgram(xml, ctx) {
    var cur = X.parseSheet(xml, ctx.sst, { maxCol: 28 }), chg = new Changes(cur);
    var ws = DT.weekStart(ctx.today);
    // Haftanın görüntülenen başlangıcı (I2): güncel haftaya alınır
    if (cur[2] && cur[2][9] && !cur[2][9].f) chg.set(2, 9, num(ws));
    var anchors = {}, rows = rowNums(cur), n = 0, gorevSatiri = {};
    rows.forEach(function (r) {
      var a = cur[r][1]; if (!a || !a.f) return;
      var f = rawFormula(xml, 'A' + r) || '', m = /^Hafta_Bas\+(\d+)$/.exec(f.trim());
      if (m) anchors[r] = +m[1];
    });
    rows.forEach(function (r) {
      var a = cur[r][1]; if (!a || !a.f) return;
      var f = rawFormula(xml, 'A' + r) || '';
      var m = /MATCH\(INT\(\$A\$(\d+)\)&amp;"\|(\d+)"/.exec(f) || /MATCH\(INT\(\$A\$(\d+)\)&"\|(\d+)"/.exec(f);
      if (m && (+m[1] in anchors)) gorevSatiri[r] = { date: ws + anchors[+m[1]], sira: +m[2] };
    });
    if (ctx.depoAd) {
      Object.keys(gorevSatiri).forEach(function (r) { chg.set(+r, 11, E); });
      // Sayfanın üstündeki açıklama satırı (C4) yeni işleyişe göre
      if (cur[4] && cur[4][3] && !cur[4][3].f && /^PERSONEL/.test(S(cur[4][3].v).trim())) {
        chg.set(4, 3, txt("PROGRAMDA: programa giden kişi (koyu yeşil = seçilmiş). Uygulamadaki seçimler göreve bağlıdır; hafta değişince kendi görevinde kalır. " +
          "PERSONEL ▼: Excel'de değiştirmek için açılır listeden seçin (boş = uygulamadaki seçim ya da Donör Kayıt'taki personel). " +
          "Turuncu = kutuda başka bir gelecek görevin seçimi saklı, üzerine seçerseniz o silinir · gri = eski seçim."));
      }
      // Şablonun son satırı (önceki gizli liste hariç); liste bir boş satır sonra başlar
      var last = 0;
      rows.forEach(function (r) { var row = cur[r]; for (var c in row) if ((+c !== 27 && +c !== 28) || row[c].f) { last = Math.max(last, r); break; } });
      var list = secimListesi(ctx), bas = last + 2, want = {};
      list.forEach(function (e, j) { want[bas + j] = e; if (e.ad) n++; });
      rows.forEach(function (r) {
        if (r <= last || want[r]) return;
        [27, 28].forEach(function (c) { if (cur[r][c] && !cur[r][c].f) chg.set(r, c, E); });
      });
      Object.keys(want).forEach(function (r) { chg.set(+r, 27, num(want[r].p)); chg.set(+r, 28, want[r].ad ? txt(want[r].ad) : E); });
      var son = list.length ? bas + list.length - 1 : 0;
      ctx.depo = { bas: bas, son: son, n: list.length, adSon: Math.max(last, son) };
      chg.post = function (x) { return programCF(x, son ? '$AA$' + bas + ':$AA$' + son : ''); };
    } else {
      // Eski şablon (gizli liste adları yok): bu haftanın seçimleri K hücrelerine yazılır
      var ov = ctx.state.overrides || {}, cache = {};
      var hafPers = cur[3] && cur[3][9] && !cur[3][9].f ? S(cur[3][9].v).trim() : '';
      var dayTasks = function (date) {
        if (!cache[date]) cache[date] = ctx.pool.filter(function (t) { return t.date === date && !(t.slot === 7 && t.yd) && (!hafPers || DT.eqi(t.pers, hafPers)); });
        return cache[date];
      };
      Object.keys(gorevSatiri).forEach(function (r) {
        var g = gorevSatiri[r], t = dayTasks(g.date)[g.sira - 1], sp = E;
        if (t) {
          var x = ctx.D[t.i], key = x.d.id + '|' + t.slot;
          if (HAS(ov, key) && S(ov[key]).trim()) { sp = txt(S(ov[key]).trim() + zwCode(t.i * 12 + t.slot)); n++; }
        }
        chg.set(+r, 11, sp);
      });
    }
    ctx.report.personel = n;
    return chg;
  }
  // PROGRAMDA (L) sütunu: listede seçimi olan görev de koyu yeşil görünür (Excel'deki seçim gibi)
  var CF_L = /OR\(AND\(\$AA(\d+)&lt;&gt;(""|&quot;&quot;),\$AA\1=\$A\1\),AND\(\$A\1&lt;&gt;(?:""|&quot;&quot;),COUNTIF\([^)]*\)&gt;0\)\)|AND\(\$AA(\d+)&lt;&gt;(""|&quot;&quot;),\$AA\3=\$A\3\)/g;
  function programCF(x, rng) {
    return x.replace(CF_L, function (all, r1, q1, r2, q2) {
      var r = r1 || r2, q = q1 || q2, base = 'AND($AA' + r + '&lt;&gt;' + q + ',$AA' + r + '=$A' + r + ')';
      return rng ? 'OR(' + base + ',AND($A' + r + '&lt;&gt;' + q + ',COUNTIF(' + rng + ',$A' + r + ')&gt;0))' : base;
    });
  }
  T._programCF = programCF;
  // Çalışma kitabındaki ad (definedName) aralığının son satırı
  function adSonu(wb, ad, son) {
    var re = new RegExp('(<definedName\\b[^>]*\\bname="' + ad + '"[^>]*>)([^<]*)(</definedName>)');
    return wb.replace(re, function (all, a, body, z) { return a + body.replace(/\$(\d+)\s*$/, function () { return '$' + son; }) + z; });
  }
  T._adSonu = adSonu;

  function areaRows(xml, ctx, o) {
    // o: {minCol, maxCol, r1, r2, list, row(item) → {col: spec}}
    var cur = X.parseSheet(xml, ctx.sst, { minCol: o.minCol, maxCol: o.maxCol, minRow: o.r1, maxRow: o.r2 }), chg = new Changes(cur);
    var list = o.list || [], cap = o.r2 - o.r1 + 1;
    if (list.length > cap) ctx.warn.push(o.ad + ': ' + list.length + ' kayıttan ' + cap + ' tanesi tabloya sığdı.');
    var filled = 0;
    rowNums(cur).forEach(function (r) { var row = cur[r]; for (var c in row) if (row[c] && !row[c].f && row[c].v != null && row[c].v !== '') { filled = Math.max(filled, r); break; } });
    var end = Math.min(o.r2, Math.max(filled, o.r1 + Math.min(list.length, cap) - 1));
    for (var r = o.r1; r <= end; r++) {
      var item = list[r - o.r1], vals = item ? o.row(item) : {};
      for (var c = o.minCol; c <= o.maxCol; c++) if (!o.skip || o.skip.indexOf(c) < 0) chg.set(r, c, vals[c] || E);
    }
    return chg;
  }

  // Ajanda: her gün = başlık satırı + saat satırları (08:00…) + saatsiz "•" satırları
  function areaAjanda(xml, ctx) {
    var cur = X.parseSheet(xml, ctx.sst, { maxCol: 7, minRow: 6 }), chg = new Changes(cur);
    var slot = {}, free = {}, head = {}, filled = [];
    rowNums(cur).forEach(function (r) {
      var row = cur[r], a = row[1]; if (!a || typeof a.v !== 'number') return;
      var date = Math.floor(a.v), c = row[3], cv = c ? S(c.v).trim() : '';
      if (c && c.f) { if (!(date in head)) head[date] = r; }
      else if (/^\d{1,2}:\d{2}$/.test(cv)) slot[date + '|' + cv.padStart(5, '0')] = r;
      else if (c) (free[date] = free[date] || []).push(r);
      var dd = row[4]; if (dd && !dd.f && S(dd.v).trim()) filled.push(r);
    });
    var want = {}, lost = 0, used = {};
    var notes = (ctx.state.ajanda || []).filter(function (n) { return n.tarih != null && S(n.not).trim(); });
    var place = function (n, r) {
      var w = want[r];
      if (!w) want[r] = { not: S(n.not), personel: S(n.personel), durum: S(n.durum), tur: S(n.tur) };
      else { w.not += ' · ' + S(n.not); w.personel = w.personel || S(n.personel); w.durum = w.durum || S(n.durum); w.tur = w.tur || S(n.tur); }
    };
    var rest = [];
    notes.forEach(function (n) { var r = slot[n.tarih + '|' + S(n.saat)]; if (r && !want[r]) place(n, r); else rest.push(n); });
    rest.forEach(function (n) {
      var fr = free[n.tarih] || [], r = null;
      for (var i = 0; i < fr.length; i++) if (!want[fr[i]]) { r = fr[i]; break; }
      if (r == null) r = fr.length ? fr[fr.length - 1] : slot[n.tarih + '|' + S(n.saat)];
      if (r == null) { lost++; return; }
      place(n, r);
    });
    if (lost) ctx.warn.push(lost + ' ajanda notu tablonun tarih aralığı dışında kaldı.');
    var isHead = {}; Object.keys(head).forEach(function (k) { isHead[head[k]] = 1; });
    var put = function (r, w) {
      var hd = !!isHead[r];
      chg.set(r, 4, w ? txt(w.not) : E);
      chg.set(r, 5, w && w.personel ? txt(w.personel) : hd ? txt('PERSONEL') : E);
      chg.set(r, 6, w && w.durum ? txt(w.durum) : hd ? txt('DURUM') : E);
      chg.set(r, 7, w && w.tur ? txt(w.tur) : hd ? txt('TÜR') : E);
    };
    filled.forEach(function (r) { if (!want[r]) put(r, null); });
    Object.keys(want).forEach(function (r) { put(+r, want[r]); });
    ctx.report.ajanda = notes.length - lost;
    return chg;
  }

  function areaListeler(xml, ctx) {
    var cur = X.parseSheet(xml, ctx.sst, { maxCol: 40, maxRow: 230 }), chg = new Changes(cur), L = ctx.state.lists, ci = X.colIndex;
    var column = function (c, r1, r2, vals, fn) { for (var r = r1; r <= r2; r++) chg.set(r, ci(c), (fn || txt)(vals[r - r1])); };
    if (L.personel) column('J', 3, 22, L.personel);
    if (L.hastane) { column('L', 3, 22, L.hastane.map(function (x) { return x.ad; })); column('T', 3, 22, L.hastane.map(function (x) { return x.prog; })); }
    if (L.yontem) column('E', 3, 8, L.yontem);
    if (L.ulasim) column('N', 3, 22, L.ulasim);
    if (L.konaklama) column('P', 3, 22, L.konaklama);
    if (L.asiCift) column('AJ', 3, 12, L.asiCift);
    if (L.tatiller) {
      var tt = L.tatiller;
      column('G', 3, 230, tt.map(function (x) { return x.tarih; }), num); column('H', 3, 230, tt.map(function (x) { return x.ad; }));
    }
    if (L.tasAnahtar) { column('AF', 3, 152, L.tasAnahtar.map(function (x) { return x.kelime; })); column('AG', 3, 152, L.tasAnahtar.map(function (x) { return x.sehir; })); }
    if (L.basAnahtar) { column('AL', 3, 152, L.basAnahtar.map(function (x) { return x.kelime; })); column('AM', 3, 152, L.basAnahtar.map(function (x) { return x.baslik; })); }
    if (L.isTuru) { column('Y', 3, 14, L.isTuru); column('Z', 3, 14, L.isTuru.map(function (t) { return DT.ANA_GRUP[t] || ''; })); }
    if (L.prog && DT.PROG_KEYS) {
      var pkN = DT.PROG_KEYS_EXCEL || DT.PROG_KEYS.length;   // Excel’de olmayan program yazıları (ör. SABAH-AKŞAM) Listeler’e yazılmaz
      column('W', 3, 2 + pkN, DT.PROG_KEYS.slice(0, pkN).map(function (pk) { return L.prog[pk[0]]; }));
    }
    return chg;
  }

  function single(xml, ctx, ref, sp) {
    var c = X.colIndex(ref), r = +ref.replace(/^[A-Z]+/, '');
    var cur = X.parseSheet(xml, ctx.sst, { minCol: c, maxCol: c, minRow: r, maxRow: r }), chg = new Changes(cur);
    chg.set(r, c, sp);
    return chg;
  }

  /* ---------------- şablonun formül düzeltmeleri (bir kez) ----------------
   * Aşı günleri toplamadan önceki günlerdir (en çok 4): toplama gününe ya da sonrasına düşen aşı görevi oluşmaz
   * (ONKOLOJİ + 20 kg ve altı → aşı toplamadan 3 gün önce başlar ve 3 gün sürer). Uygulamadaki hesapla aynı.
   *  · Hesap C (görev tarihi, aşı 1.–4. gün sabah ve akşam): J+n ≥ toplama ise boş
   *  · Hesap Y (Aşı Takip durumu): son aşı günü = en küçük(J+3, toplama−1)
   *  · Aşı Takip: toplamaya ya da sonrasına düşen aşı kutusu boş; "(son gün)" son aşı gününde
   * Hesap sayfası çok büyük (~200 MB açık) olduğu için parça parça açılıp yazılır. Düzeltmeler tekrar uygulanmaz.
   */
  T.YAMA = 1;
  var CRCT = (function () { var t = new Int32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return t; })();
  function crcUp(c, u8) { for (var i = 0; i < u8.length; i++) c = CRCT[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return c; }
  var DK = "'Donör Kayıt'";
  function refAd(sh) { return sh.replace(/&#x([0-9a-f]+);/gi, function (q, h) { return String.fromCharCode(parseInt(h, 16)); }).replace(/&#(\d+);/g, function (q, d) { return String.fromCharCode(+d); }).replace(/&amp;/g, '&'); }
  var RE_HC = /(<c r="C\d+"[^>]*><f(?:\s[^>]*)?>)([^<]*?),(""|&quot;&quot;),('[^'<]*')!J(\d+)\+([0-3])\)\)(<\/f>)/g;
  var RE_HY = /TODAY\(\)&lt;=U(\d+)\+3,2,IF\(AND\(ISNUMBER\(('[^'<]*')!K(\d+)\)/g;
  function fixHesap(s, rep) {
    s = s.replace(RE_HC, function (all, a, body, q, sh, r, n, z) {
      if (refAd(sh) !== DK) return all;
      rep.gorev++;
      var J = sh + '!J' + r + '+' + n, K = sh + '!K' + r;
      return a + body + ',' + q + ',IF(AND(ISNUMBER(' + K + '),INT(' + sh + '!J' + r + ')+' + n + '&gt;=INT(' + K + ')),' + q + ',' + J + ')))' + z;
    });
    return s.replace(RE_HY, function (all, u, sh, k) {
      if (refAd(sh) !== DK) return all;
      rep.durum++;
      var K = sh + '!K' + k;
      return 'TODAY()&lt;=IF(ISNUMBER(' + K + '),MIN(U' + u + '+3,INT(' + K + ')-1),U' + u + '+3),2,IF(AND(ISNUMBER(' + K + ')';
    });
  }
  var RE_AK = /<f>IF\(\$A(\d+)=(""|&quot;&quot;),(""|&quot;&quot;),INDEX\(Asi_Bas,\$A\1\)\+([0-3])\)<\/f>/g;
  var RE_AS = /IF\(TODAY\(\)-INDEX\(Asi_Bas,\$A(\d+)\)=3,/g;
  function fixAsiTakip(s, rep) {
    s = s.replace(RE_AK, function (all, r, q, q2, n) {
      rep.kutu++;
      var B = 'INDEX(Asi_Bas,$A' + r + ')', T0 = 'INDEX(Don_Toplama,$A' + r + ')';
      return '<f>IF($A' + r + '=' + q + ',' + q + ',IF(AND(ISNUMBER(' + T0 + '),' + B + '+' + n + '&gt;=INT(' + T0 + ')),' + q + ',' + B + '+' + n + '))</f>';
    });
    return s.replace(RE_AS, function (all, r) {
      rep.songun++;
      var B = 'INDEX(Asi_Bas,$A' + r + ')', T0 = 'INDEX(Don_Toplama,$A' + r + ')';
      return 'IF(TODAY()=IF(ISNUMBER(' + T0 + '),MIN(' + B + '+3,INT(' + T0 + ')-1),' + B + '+3),';
    });
  }
  T._fixHesap = fixHesap; T._fixAsiTakip = fixAsiTakip;
  // Büyük bir sayfayı parça parça açar, düzeltir ve yeniden sıkıştırır (hücre sonlarından bölünür; formül bölünmez)
  function streamPatch(e, fix, onProg) {
    var src = new Blob([e.data]).stream();
    if (e.method !== 0) src = src.pipeThrough(new DecompressionStream('deflate-raw'));
    var cs = new CompressionStream('deflate-raw'), w = cs.writable.getWriter(), out = [], olen = 0, crc = -1, usize = 0, total = e.usize || 1, lastP = -1;
    var cr = cs.readable.getReader();
    var collect = (function pump() { return cr.read().then(function (q) { if (q.done) return; out.push(q.value); olen += q.value.length; return pump(); }); })();
    var td = new TextDecoder('utf-8'), te = new TextEncoder(), pend = '', rd = src.getReader();
    var push = function (str) {
      if (!str) return Promise.resolve();
      var b = te.encode(str); crc = crcUp(crc, b); usize += b.length;
      var p = Math.floor(usize * 100 / total); if (onProg && p !== lastP) { lastP = p; onProg(Math.min(99, p)); }
      return w.write(b);
    };
    var loop = function () {
      return rd.read().then(function (q) {
        if (q.done) { pend += td.decode(); var rest = pend; pend = ''; return push(fix(rest)).then(function () { return w.close(); }); }
        pend += td.decode(q.value, { stream: true });
        if (pend.length > 1048576) {
          var cut = pend.lastIndexOf('</c>');
          if (cut > 0) { var head = pend.slice(0, cut + 4); pend = pend.slice(cut + 4); return push(fix(head)).then(loop); }
        }
        return loop();
      });
    };
    return loop().then(function () { return collect; }).then(function () {
      var z = new Uint8Array(olen), o = 0;
      out.forEach(function (c) { z.set(c, o); o += c.length; });
      e.method = 8; e.data = z; e.crc = (crc ^ -1) >>> 0; e.usize = usize;
    });
  }
  function sheetMap(wb, relsXml) {
    var rels = {}, m, re = /<Relationship\s([^>]*?)\/?>/g, sheets = {};
    while ((m = re.exec(relsXml))) rels[attrOf(m[1], 'Id')] = attrOf(m[1], 'Target');
    var re2 = /<sheet\s([^>]*?)\/?>/g;
    while ((m = re2.exec(wb))) {
      var tg = S(rels[attrOf(m[1], 'r:id')]).replace(/^\//, '');
      if (tg.indexOf('xl/') !== 0) tg = 'xl/' + tg;
      var nm = attrOf(m[1], 'name'); nm = nm ? refAd(nm) : nm;
      sheets[nm] = tg;
    }
    return sheets;
  }
  // tpl: şablon (ArrayBuffer) → { bytes: düzeltilmiş şablon, rep } · tarayıcı akış sıkıştırmasını desteklemiyorsa null
  T.yamala = function (tpl, onProg) {
    if (typeof DecompressionStream === 'undefined' || typeof CompressionStream === 'undefined') return Promise.resolve(null);
    try { new DecompressionStream('deflate-raw'); new CompressionStream('deflate-raw'); } catch (err) { return Promise.resolve(null); }
    var u8 = new Uint8Array(tpl), list = readEntries(u8), byName = {};
    list.forEach(function (e) { byName[e.name] = e; });
    if (!byName['xl/workbook.xml'] || !byName['xl/_rels/workbook.xml.rels']) return Promise.reject(new Error('Şablon okunamadı.'));
    var rep = { gorev: 0, durum: 0, kutu: 0, songun: 0 };
    return Promise.all([entryText(byName['xl/workbook.xml']), entryText(byName['xl/_rels/workbook.xml.rels'])]).then(function (r) {
      var sheets = sheetMap(r[0], r[1]), eh = byName[sheets['Hesap']], ea = byName[sheets['Aşı Takip']];
      var donTop = /<definedName\b[^>]*\bname="Don_Toplama"/.test(r[0]);
      var p = Promise.resolve();
      if (eh) p = p.then(function () { return streamPatch(eh, function (x) { return fixHesap(x, rep); }, onProg); });
      if (ea && donTop) p = p.then(function () {
        return entryText(ea).then(function (x) { var y = fixAsiTakip(x, rep); if (y !== x) return setText(ea, y); });
      });
      return p.then(function () { return { bytes: writeZip(list), rep: rep }; });
    });
  };

  /* ---------------- Sade tablo ----------------
     Her sabah gönderilen sadeleştirilmiş tablo. Ana Sayfa'da PLANLAMA (Takvim, Çalışma Programı, Haftalık Plan), TAKİP (tamamı),
     DONÖR KAYIT VE ARŞİV (Donör Kayıt, Donör Raporu) kalır. Öteki sayfalar silinmez, gizlenir (formüller onlara bağlı);
     gizli sayfalara giden düğmeler ve hücre bağlantıları kaldırılır, kalan düğmeler boşlukları kapatacak biçimde kaydırılır. */
  var SADE = {
    menu: ['Ana Sayfa', 'Planlama', 'Takip', 'Donör Kayıt ve Arşiv'],
    planlama: ['Takvim', 'Çalışma Programı', 'Haftalık Plan'],
    takip: ['Sağlık Kontrolü Takip', 'Aşı Takip', 'Toplama Takip', 'Ürün Taşıma', 'Ek Konsültasyon', 'Son İzlem Takip', 'IDM'],
    kayit: ['Donör Kayıt', 'Donör Raporu'],
    yerine: { 'Haftalık Program': 'Haftalık Plan' },
    aktif: 'Ana Sayfa'
  };
  T.SADE = SADE;
  function xmlDec(s) {
    return S(s).replace(/&(#x[0-9a-f]+|#\d+|lt|gt|quot|apos|amp);/gi, function (q, k) {
      if (k[0] === '#') return String.fromCharCode(k[1] === 'x' || k[1] === 'X' ? parseInt(k.slice(2), 16) : +k.slice(1));
      return { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' }[k.toLowerCase()];
    });
  }
  function relsMap(xml) {
    var r = {}, m, re = /<Relationship\s([^>]*?)\/?>/g;
    while ((m = re.exec(S(xml)))) r[attrOf(m[1], 'Id')] = { t: xmlDec(attrOf(m[1], 'Target')), tip: S(attrOf(m[1], 'Type')).replace(/^.*\//, '') };
    return r;
  }
  function relsYolu(part) { return part.replace(/([^/]+)$/, '_rels/$1.rels'); }
  function yolCoz(part, hedef) {
    if (hedef[0] === '/') return hedef.slice(1);
    var p = part.split('/'); p.pop();
    hedef.split('/').forEach(function (s) { if (s === '..') p.pop(); else if (s && s !== '.') p.push(s); });
    return p.join('/');
  }
  // "#'Ana Sayfa'!A1", "'Takvim'!A1", "Takvim!A1" → sayfa adı
  function hedefSayfa(loc) {
    loc = S(loc).replace(/^#/, '');
    if (loc[0] === "'") { var m = /^'((?:[^']|'')+)'!/.exec(loc); return m ? m[1].replace(/''/g, "'") : null; }
    var k = loc.indexOf('!'); return k > 0 ? loc.slice(0, k) : null;
  }
  // Sütun genişlikleri (piksel; Calibri 11, rakam genişliği 7)
  function kolonPx(xml) {
    var px = function (w) { return Math.floor(((256 * w + Math.floor(128 / 7)) / 256) * 7); };
    var fmt = /<sheetFormatPr\b([^>]*)>/.exec(xml), dw = fmt ? attrOf(fmt[1], 'defaultColWidth') : null, def = dw ? px(+dw) : 64, cols = [], m;
    var cx = /<cols>([\s\S]*?)<\/cols>/.exec(xml), re = /<col\b([^>]*?)\/?>/g;
    if (cx) while ((m = re.exec(cx[1]))) cols.push({ a: +attrOf(m[1], 'min') - 1, b: +attrOf(m[1], 'max') - 1, px: attrOf(m[1], 'hidden') === '1' ? 0 : px(+(attrOf(m[1], 'width') || 0)) });
    return function (c) { for (var i = 0; i < cols.length; i++) if (c >= cols[i].a && c <= cols[i].b) return cols[i].px; return def; };
  }
  var EMU = 9525;
  function absX(pxOf, col, off) { var x = off; for (var i = 0; i < col; i++) x += pxOf(i) * EMU; return x; }
  function absCol(pxOf, x) {
    var acc = 0;
    for (var i = 0; i < 16384; i++) { var w = pxOf(i) * EMU; if (w > 0 && x < acc + w) return { col: i, off: Math.max(0, Math.round(x - acc)) }; acc += w; }
    return { col: 0, off: 0 };
  }
  // önekli (<xdr:from>) ya da öneksiz (<from>) çizim öğeleri
  var RE_NOK = function (k) { var p = '(?:xdr:)?'; return new RegExp('<' + p + k + '>\\s*<' + p + 'col>(\\d+)</' + p + 'col>\\s*<' + p + 'colOff>(-?\\d+)</' + p + 'colOff>\\s*<' + p + 'row>(\\d+)</' + p + 'row>\\s*<' + p + 'rowOff>(-?\\d+)</' + p + 'rowOff>\\s*</' + p + k + '>'); };
  var RE_FROM = RE_NOK('from'), RE_TO = RE_NOK('to'), RE_OFF = /(<a:xfrm\b[^>]*>\s*<a:off\s+)x="(-?\d+)"\s+y="(-?\d+)"/;
  function nokta(m) { return { col: +m[1], co: +m[2], row: +m[3], ro: +m[4] }; }
  function noktaXml(k, p, on) { on = on || ''; return '<' + on + k + '><' + on + 'col>' + p.col + '</' + on + 'col><' + on + 'colOff>' + p.co + '</' + on + 'colOff><' + on + 'row>' + p.row + '</' + on + 'row><' + on + 'rowOff>' + p.ro + '</' + on + 'rowOff></' + on + k + '>'; }
  // Çizim: gizli sayfaya giden düğmeler kalkar; ızgaradaki (aynı boy, birden çok satır) düğmeler boş yerlere,
  // şerit düğmeleri (aynı satır) sola kaydırılır. → { xml, kalan: [{col1, col2}] }
  function cizimSade(xml, rels, gizliMi, pxOf) {
    var re = /<((?:xdr:)?)(twoCellAnchor|oneCellAnchor|absoluteAnchor)\b[\s\S]*?<\/\1\2>/g, m, A = [], parca = [], son = 0;
    while ((m = re.exec(xml))) {
      var s = m[0], a = { s: s, i: A.length, on: m[1] }, hl = /<a:hlinkClick\b[^>]*\br:id="([^"]+)"/.exec(s);
      if (hl && rels[hl[1]] && rels[hl[1]].tip === 'hyperlink' && rels[hl[1]].t[0] === '#') a.hedef = hedefSayfa(rels[hl[1]].t);
      a.sil = !!(a.hedef && gizliMi(a.hedef));
      var f = m[2] === 'twoCellAnchor' ? RE_FROM.exec(s) : null, t = f ? RE_TO.exec(s) : null, o = RE_OFF.exec(s);
      if (f && t) { a.from = nokta(f); a.to = nokta(t); a.x0 = absX(pxOf, a.from.col, a.from.co); a.x1 = absX(pxOf, a.to.col, a.to.co); }
      if (o) a.off = { x: +o[2], y: +o[3] };
      parca.push(xml.slice(son, m.index)); parca.push(a); son = re.lastIndex;
      A.push(a);
    }
    parca.push(xml.slice(son));
    if (!A.some(function (a) { return a.sil; })) return null;
    var yer = function (a, from, to, off) { a.yFrom = from; a.yTo = to; a.yOff = off; };
    var dug = A.filter(function (a) { return a.hedef && a.from; });
    // ızgara: aynı boyuttaki düğmeler birden çok satırdaysa kalanlar okuma sırasıyla ilk yerlere
    var grup = {};
    dug.forEach(function (a) { var k = [a.to.col - a.from.col, a.from.co, a.to.co, a.to.row - a.from.row, a.from.ro, a.to.ro].join(','); (grup[k] = grup[k] || []).push(a); });
    var izgarada = {};
    Object.keys(grup).forEach(function (k) {
      var g = grup[k], satir = {};
      g.forEach(function (a) { satir[a.from.row] = 1; });
      if (Object.keys(satir).length < 2) return;
      g.forEach(function (a) { izgarada[a.i] = 1; });
      if (!g.some(function (a) { return a.sil; })) return;
      var sira = function (p, q) { return p.from.row - q.from.row || p.x0 - q.x0; };
      var yerler = g.slice().sort(sira), kln = g.filter(function (a) { return !a.sil; }).sort(sira);
      kln.forEach(function (a, j) { var y = yerler[j]; if (y !== a) yer(a, y.from, y.to, y.off); });
    });
    // şerit: aynı satırdaki öteki düğmeler; kaldırılanın yeri kadar sola
    var serit = {};
    dug.forEach(function (a) { if (!izgarada[a.i]) (serit[a.from.row] = serit[a.from.row] || []).push(a); });
    Object.keys(serit).forEach(function (r) {
      var g = serit[r].sort(function (p, q) { return p.x0 - q.x0; }), kay = 0;
      g.forEach(function (a, j) {
        if (a.sil) { if (j + 1 < g.length) kay += g[j + 1].x0 - a.x0; return; }
        if (!kay) return;
        var f2 = absCol(pxOf, a.x0 - kay), t2 = absCol(pxOf, a.x1 - kay);
        yer(a, { col: f2.col, co: f2.off, row: a.from.row, ro: a.from.ro }, { col: t2.col, co: t2.off, row: a.to.row, ro: a.to.ro }, a.off ? { x: a.off.x - kay, y: a.off.y } : null);
      });
    });
    var kalan = [];
    var out = parca.map(function (p) {
      if (typeof p === 'string') return p;
      if (p.sil) return '';
      var s = p.s;
      if (p.yFrom) {
        s = s.replace(RE_FROM, noktaXml('from', p.yFrom, p.on)).replace(RE_TO, noktaXml('to', p.yTo, p.on));
        if (p.yOff) s = s.replace(RE_OFF, '$1x="' + p.yOff.x + '" y="' + p.yOff.y + '"');
      }
      var fr = p.yFrom || p.from, to = p.yTo || p.to;
      if (fr) kalan.push({ c1: fr.col, c2: to.col });
      return s;
    }).join('');
    return { xml: out, kalan: kalan };
  }
  T._cizimSade = cizimSade;
  // Satırın zemin biçimi: hücrelerin çoğunun biçimi (Ana Sayfa'daki gibi); yoksa boş
  function zemin(xml, row, haric) {
    var m = new RegExp('<row\\b[^>]*\\br="' + row + '"[^>]*>([\\s\\S]*?)</row>').exec(xml);
    if (!m) return null;
    var say = {}, n = 0;
    cellsOfRow(m[1]).forEach(function (c) { if (haric[X.colName(c.col) + row]) return; n++; var k = c.s || '0'; say[k] = (say[k] || 0) + 1; });
    var en = null; Object.keys(say).forEach(function (k) { if (en == null || say[k] > say[en]) en = k; });
    return en != null && n >= 4 && say[en] * 2 >= n && en !== '0' ? en : null;
  }
  function hucreMetni(inner, sst) {
    var is = /<is>([\s\S]*?)<\/is>/.exec(inner);
    if (is) return xmlDec(is[1].replace(/<rPh[\s\S]*?<\/rPh>/g, '').replace(/<[^>]+>/g, ''));
    return null;
  }
  function hucreDegis(xml, ref, yeni) {
    var re = new RegExp('<c r="' + ref + '"(?:\\s[^>]*?)?(?:/>|>[\\s\\S]*?</c>)'), m = re.exec(xml);
    if (!m) return xml;
    return xml.slice(0, m.index) + yeni(m[0]) + xml.slice(m.index + m[0].length);
  }
  function hucreAl(xml, ref) {
    var m = new RegExp('<c r="' + ref + '"((?:\\s[^>]*?)?)(?:/>|>([\\s\\S]*?)</c>)').exec(xml);
    return m ? { a: m[1], inner: m[2] || '', s: attrOf(m[1], 's'), t: attrOf(m[1], 't') } : null;
  }
  function trUst(s) { return S(s).toLocaleUpperCase('tr-TR'); }
  // Görünen sayfadaki hücre bağlantıları: gizli sayfaya gideni, yerine sayfası varsa ona (Haftalık Program → Haftalık Plan),
  // yoksa bağlantıyı ve düğme hücresini (yazı ve renk) kaldırır; hemen altındaki açıklama o sayfanın adını taşıyorsa onu da.
  function hucreSade(xml, gizliMi, gorunurMu, sst) {
    var temiz = {}, yon = {}, hl = /<hyperlinks>([\s\S]*?)<\/hyperlinks>/.exec(xml), varolan = {};
    if (hl) hl[1].replace(/<hyperlink\b([^>]*?)\/>/g, function (q, a) { var h = hedefSayfa(xmlDec(attrOf(a, 'location'))); if (h) varolan[h] = 1; return q; });
    if (hl) {
      var ic = hl[1].replace(/<hyperlink\b([^>]*?)\/>/g, function (q, a) {
        var loc = attrOf(a, 'location'), hs = loc != null ? hedefSayfa(xmlDec(loc)) : null;
        if (!hs || !gizliMi(hs)) return q;
        var ref = S(attrOf(a, 'ref')).split(':')[0], y = SADE.yerine[hs];
        if (y && gorunurMu(y) && !varolan[y]) {
          varolan[y] = 1; yon[ref] = { eski: hs, yeni: y };
          return q.replace(/location="[^"]*"/, 'location="' + escX("'" + y + "'!A1") + '"').replace(/tooltip="[^"]*"/, 'tooltip="' + escX(y) + '"');
        }
        temiz[ref] = hs; return '';
      });
      xml = xml.slice(0, hl.index) + (/<hyperlink\b/.test(ic) ? '<hyperlinks>' + ic + '</hyperlinks>' : '') + xml.slice(hl.index + hl[0].length);
    }
    // HYPERLINK("#'Gizli'!…") formülleri
    var i = 0;
    while ((i = xml.indexOf('HYPERLINK(', i)) >= 0) {
      var c0 = xml.lastIndexOf('<c ', i), c1 = xml.indexOf('</c>', i); i += 10;
      if (c0 < 0 || c1 < 0) continue;
      var cell = xml.slice(c0, c1), r = /^<c r="([A-Z]+\d+)"/.exec(cell), fm = /<f(?:\s[^>]*)?>([\s\S]*?)$/.exec(cell);
      if (!r || !fm) continue;
      var hm = /HYPERLINK\(\s*"#([^"]+)"/.exec(xmlDec(fm[1]).replace(/""/g, '"'));
      var hs = hm ? hedefSayfa(hm[1]) : null;
      if (hs && gizliMi(hs)) temiz[r[1]] = hs;
    }
    // altındaki açıklama
    Object.keys(temiz).forEach(function (ref) {
      var p = /^([A-Z]+)(\d+)$/.exec(ref), alt = p[1] + (+p[2] + 1), c = hucreAl(xml, alt);
      if (!c || temiz[alt] || /<f[\s>]/.test(c.inner)) return;
      var tx = c.t === 's' ? (sst && sst[+(/<v>(\d+)<\/v>/.exec(c.inner) || [])[1]]) : hucreMetni(c.inner);
      if (tx && trUst(tx).indexOf(trUst(temiz[ref])) >= 0) temiz[alt] = temiz[ref];
    });
    Object.keys(temiz).forEach(function (ref) {
      var row = +/\d+$/.exec(ref)[0], z = zemin(xml, row, temiz);
      xml = hucreDegis(xml, ref, function () { return '<c r="' + ref + '"' + (z ? ' s="' + z + '"' : '') + '/>'; });
    });
    Object.keys(yon).forEach(function (ref) {
      var c = hucreAl(xml, ref); if (!c) return;
      var tx = c.t === 's' ? (sst && sst[+(/<v>(\d+)<\/v>/.exec(c.inner) || [])[1]]) : hucreMetni(c.inner);
      if (tx == null || /<f[\s>]/.test(c.inner)) return;
      var e = yon[ref], yeniT = tx.replace(trUst(e.eski), trUst(e.yeni)).replace(e.eski, e.yeni);
      if (yeniT === tx) return;
      xml = hucreDegis(xml, ref, function () { return cellXml(ref, c.s, txt(yeniT)); });
    });
    return { xml: xml, temiz: temiz, yon: yon };
  }
  T._hucreSade = hucreSade;
  // styles.xml: bir biçimin "sarmalı" (iki satıra sığan) kopyası eklenir; aynı biçim için tek kopya
  function stilci(xml) {
    var m = /<cellXfs\b([^>]*)>([\s\S]*?)<\/cellXfs>/.exec(S(xml));
    if (!m) return null;
    var xfs = m[2].match(/<xf\b[^>]*?(?:\/>|>[\s\S]*?<\/xf>)/g) || [], ek = [], bellek = {};
    return {
      sarmali: function (s) {
        s = +s || 0;
        if (bellek[s] != null) return bellek[s];
        var x = xfs[s]; if (!x) return null;
        var al = /<alignment\b([^>]*?)\/>/.exec(x), hz = ' vertical="center" wrapText="1"', y;
        if (al) y = x.replace(al[0], '<alignment' + al[1].replace(/\s+(wrapText|vertical)="[^"]*"/g, '') + hz + '/>');
        else if (/\/>$/.test(x)) y = x.replace(/\s*\/>$/, '><alignment' + hz + '/></xf>');
        else y = x.replace(/^<xf\b[^>]*>/, function (q) { return q + '<alignment' + hz + '/>'; });
        y = y.replace(/\s+applyAlignment="[^"]*"/, '').replace(/^<xf\b/, '<xf applyAlignment="1"');
        ek.push(y);
        return (bellek[s] = xfs.length + ek.length - 1);
      },
      xml: function () {
        if (!ek.length) return null;
        var bas = '<cellXfs' + (/count="/.test(m[1]) ? m[1].replace(/count="\d+"/, 'count="' + (xfs.length + ek.length) + '"') : m[1]) + '>';
        return xml.replace(m[0], bas + m[2] + ek.join('') + '</cellXfs>');
      }
    };
  }
  // Ana Sayfa: kaldırılan özet kutusunun (F5:F6) yerine sağdaki kutu (H5:H6) geçer; boş kalan sütunlar gizlenir,
  // birleşik başlıklar görünen sütunlara daralır, sığmayan uzun açıklama iki satıra sarar
  function anaSayfaSade(xml, temiz, kalan, stil, sst) {
    Object.keys(temiz).forEach(function (ref) {
      var p = /^([A-Z]+)(\d+)$/.exec(ref), c = X.colIndex(ref), sag = X.colName(c + 2) + p[2];
      var sc = hucreAl(xml, sag);
      if (!sc || !sc.inner || Object.keys(temiz).some(function (r) { return r === sag; })) return;
      var z = zemin(xml, +p[2], {});
      xml = hucreDegis(xml, ref, function () { return '<c r="' + ref + '"' + sc.a.replace(/\s*\br="[^"]*"/, '') + '>' + sc.inner + '</c>'; });
      xml = hucreDegis(xml, sag, function () { return '<c r="' + sag + '"' + (z ? ' s="' + z + '"' : '') + '/>'; });
    });
    // içerik ve düğme kalmayan son sütunları gizle (yalnız <col> ile ayrı tanımlıysa)
    var dolu = {}, m, re = /<c r="([A-Z]+)\d+"[^>]*>([\s\S]*?)<\/c>/g;
    while ((m = re.exec(xml))) if (/<(v|f|is)[\s>]/.test(m[2])) dolu[X.colIndex(m[1] + '1')] = 1;
    (kalan || []).forEach(function (k) { for (var c = k.c1; c <= k.c2; c++) dolu[c + 1] = 1; });   // çizimde sütunlar 0'dan
    var en = Math.max.apply(null, Object.keys(dolu).map(Number).concat([0]));
    var mc = /<mergeCells\b[^>]*>([\s\S]*?)<\/mergeCells>/.exec(xml), birlesik = 0;
    if (mc) mc[1].replace(/ref="[A-Z]+\d+:([A-Z]+)\d+"/g, function (q, c2) { birlesik = Math.max(birlesik, X.colIndex(c2 + '1')); return q; });
    var gizlenen = [];
    if (birlesik > en) xml = xml.replace(/<col\b([^>]*?)\/>/g, function (q, a) {
      var lo = +attrOf(a, 'min'), hi = +attrOf(a, 'max');
      if (lo > en && hi <= birlesik && attrOf(a, 'hidden') !== '1') { for (var c = lo; c <= hi; c++) gizlenen.push(c - 1); return '<col' + a + ' hidden="1"/>'; }
      return q;
    });
    if (!gizlenen.length) return { xml: xml, gizlenen: gizlenen };
    var sar = [];
    xml = xml.replace(/<mergeCell ref="([A-Z]+)(\d+):([A-Z]+)(\d+)"\s*\/>/g, function (q, c1, r1, c2, r2) {
      var a = X.colIndex(c1 + '1'), b = X.colIndex(c2 + '1');
      if (b <= en || a > en) return q;
      for (var c = en + 1; c <= b; c++) if (gizlenen.indexOf(c - 1) < 0) return q;
      if (r1 === r2) sar.push(c1 + r1);
      return '<mergeCell ref="' + c1 + r1 + ':' + X.colName(en) + r2 + '"/>';
    });
    sar.forEach(function (ref) {
      var h = hucreAl(xml, ref); if (!h || !stil || /<f[\s>]/.test(h.inner)) return;
      var tx = h.t === 's' ? (sst && sst[+(/<v>(\d+)<\/v>/.exec(h.inner) || [])[1]]) : hucreMetni(h.inner);
      if (!tx || tx.length <= 60) return;
      var ns = stil.sarmali(h.s); if (ns == null) return;
      xml = hucreDegis(xml, ref, function (c) { return c.replace(/^<c\b([^>]*?)(\s*\/?>)/, function (q, a2, son) { return '<c' + a2.replace(/\s+s="\d+"/, '') + ' s="' + ns + '"' + son; }); });
      var rn = /\d+$/.exec(ref)[0];
      xml = xml.replace(new RegExp('<row\\b([^>]*\\br="' + rn + '"[^>]*)>'), function (q, a3) {
        var ht = attrOf(a3, 'ht');
        return '<row' + (ht ? a3.replace(/\bht="[^"]*"/, 'ht="' + (+ht * 2) + '"') : a3 + ' ht="30" customHeight="1"') + '>';
      });
    });
    return { xml: xml, gizlenen: gizlenen };
  }
  // Sütun gizlenince A1'deki geniş resim (Kızılay şeridi) iki yandan eşit kırpılıp daraltılır; logo ortada ve aynı boyda kalır
  function seritDaralt(xml, emu) {
    if (!(emu > 0)) return xml;
    return xml.replace(/<((?:xdr:)?)oneCellAnchor\b[\s\S]*?<\/\1oneCellAnchor>/g, function (a, pre) {
      if (!/<(?:xdr:)?pic\b/.test(a) || /<a:srcRect\b/.test(a)) return a;
      var f = new RegExp('<' + pre + 'from>\\s*<' + pre + 'col>0</' + pre + 'col>').test(a);
      var e = new RegExp('<' + pre + 'ext cx="(\\d+)" cy="(\\d+)"\\s*/>').exec(a);
      if (!f || !e || +e[1] <= emu * 2) return a;
      var cx = +e[1], yeni = cx - emu, k = Math.round(50000 * emu / cx);
      a = a.replace(e[0], '<' + pre + 'ext cx="' + yeni + '" cy="' + e[2] + '"/>');
      a = a.replace(/(<a:blip\b[^>]*?)(\/>|>[\s\S]*?<\/a:blip>)/, function (q) { return q + '<a:srcRect xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" l="' + k + '" r="' + k + '"/>'; });
      return a.replace(/(<a:xfrm\b[^>]*>[\s\S]*?<a:ext\s+)cx="\d+"/, '$1cx="' + yeni + '"');
    });
  }
  T._seritDaralt = seritDaralt;
  T._anaSayfaSade = anaSayfaSade;
  // Parçanın ilk n baytı (sayfa görünümü için; bütün sayfayı açmadan)
  function basOku(e, n) {
    if (e.method === 0) return Promise.resolve(dec.decode(e.data.subarray(0, n)));
    if (typeof DecompressionStream === 'undefined') return entryText(e).then(function (t) { return t.slice(0, n); });
    var rd = new Blob([e.data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = [], len = 0;
    var pump = function () {
      return rd.read().then(function (q) {
        if (q.done) return;
        parts.push(q.value); len += q.value.length;
        if (len >= n) { rd.cancel().catch(function () { /* yok */ }); return; }
        return pump();
      });
    };
    return pump().then(function () {
      var u = new Uint8Array(len), o = 0; parts.forEach(function (p) { u.set(p, o); o += p.length; });
      return new TextDecoder('utf-8').decode(u.subarray(0, Math.min(n, len)));
    });
  }
  function secimAyarla(xml, aktif) {
    return xml.replace(/<sheetView\b([^>]*?)(\/?)>/, function (q, a, kapa) {
      var b = a.replace(/\s+tabSelected="[^"]*"/, '');
      return '<sheetView' + (aktif ? ' tabSelected="1"' : '') + b + kapa + '>';
    });
  }
  // Kitaptaki sayfalar (sırasıyla) → { ad, yol, gizli }
  function sayfaListesi(wb, rels) {
    var out = [], m, re = /<sheet\s([^>]*?)\/?>/g;
    while ((m = re.exec(wb))) {
      var tg = S(rels[attrOf(m[1], 'r:id')]).replace(/^\//, '');
      if (tg.indexOf('xl/') !== 0) tg = 'xl/' + tg;
      out.push({ ad: xmlDec(attrOf(m[1], 'name')), yol: tg, gizli: !!attrOf(m[1], 'state') && attrOf(m[1], 'state') !== 'visible' });
    }
    return out;
  }
  // Sade tabloda görünecek sayfalar; Takip grubu Takip menüsündeki düğmelerden (yoksa sabit liste)
  function sadeGorunur(liste, byName) {
    var var_ = {}; liste.forEach(function (s) { var_[s.ad] = s; });
    var takip = SADE.takip.slice(), tk = var_['Takip'];
    var p = Promise.resolve();
    if (tk && byName[relsYolu(tk.yol)]) p = entryText(byName[relsYolu(tk.yol)]).then(function (rx) {
      var r = relsMap(rx), d = null;
      Object.keys(r).forEach(function (k) { if (r[k].tip === 'drawing') d = yolCoz(tk.yol, r[k].t); });
      if (!d || !byName[d] || !byName[relsYolu(d)]) return;
      return Promise.all([entryText(byName[d]), entryText(byName[relsYolu(d)])]).then(function (q) {
        var dr = relsMap(q[1]), bul = [], re = /<((?:xdr:)?)twoCellAnchor\b[\s\S]*?<\/\1twoCellAnchor>/g, m;
        while ((m = re.exec(q[0]))) {
          var f = RE_FROM.exec(m[0]), hl = /<a:hlinkClick\b[^>]*\br:id="([^"]+)"/.exec(m[0]);
          if (!f || !hl || +f[3] === 0 || !dr[hl[1]] || dr[hl[1]].t[0] !== '#') continue;
          var hs = hedefSayfa(dr[hl[1]].t);
          if (hs && var_[hs] && SADE.menu.indexOf(hs) < 0 && bul.indexOf(hs) < 0) bul.push(hs);
        }
        if (bul.length) takip = bul;
      });
    }).catch(function () { /* sabit liste */ });
    return p.then(function () {
      var g = {};
      SADE.menu.concat(SADE.planlama, takip, SADE.kayit).forEach(function (ad) { if (var_[ad] && !var_[ad].gizli) g[ad] = 1; });
      return g;
    });
  }
  // Sade plan: görünecek sayfalar ve açılış sayfası
  function sadePlan(wb, relsXml, byName) {
    var rels = {}, m, re = /<Relationship\s([^>]*?)\/?>/g;
    while ((m = re.exec(relsXml))) rels[attrOf(m[1], 'Id')] = attrOf(m[1], 'Target');
    var liste = sayfaListesi(wb, rels), ad = {};
    liste.forEach(function (s) { ad[s.ad] = s; });
    return sadeGorunur(liste, byName).then(function (G) {
      return {
        liste: liste, G: G,
        aktif: G[SADE.aktif] ? SADE.aktif : (liste.filter(function (s) { return G[s.ad]; })[0] || {}).ad,
        gizliMi: function (n) { return !!ad[n] && !G[n]; },
        gorunurMu: function (n) { return !!G[n]; }
      };
    });
  }
  // Kitabı sadeleştirir (parçalar yerinde değişir). gorunurXml: işlenmiş, henüz yazılmamış görünen sayfa metinleri.
  // Sonuç: çalışma kitabı metnine uygulanacak düzeltme (gizlenen sayfalar, açılış sayfası).
  function sadelestir(ctx, P, byName, gorunurXml, H) {
    var G = P.G, gizliMi = P.gizliMi, aktif = P.aktif, stE = byName['xl/styles.xml'];
    ctx.sade = { gorunen: Object.keys(G).length, gizlenen: 0, dugme: 0, baglanti: 0 };
    if (H) ctx.sade.hafif = { K: H.K, hesapOnce: H.boyut.once, hesapSonra: H.boyut.sonra };
    return (stE ? entryText(stE) : Promise.resolve('')).then(function (stXml) {
    var stil = stE ? stilci(stXml) : null;
    var isler = P.liste.map(function (s) {
      var e = byName[s.yol]; if (!e) return Promise.resolve();
      if (!G[s.ad]) {
        if (!s.gizli) ctx.sade.gizlenen++;
        var bk = gorunurXml[s.ad];
        // hafif: gizli sayfada görünenlerin kullanmadığı sütunlar ve boş hücreler atılır (Hesap hazırda)
        if (H && s.ad !== 'Hesap') return (bk != null ? Promise.resolve(bk) : entryText(e)).then(function (xml) {
          var x2 = secimAyarla(hafifSayfa(s.ad, xml, H, ctx, true), false);
          if (x2 !== xml || bk != null) return setText(e, x2);
        });
        if (bk != null) return setText(e, secimAyarla(bk, false));
        // gizlenen sayfa seçili kalmasın
        return basOku(e, 8192).then(function (bas) {
          if (!/<sheetView\b[^>]*\btabSelected="1"/.test(bas)) return;
          if (typeof DecompressionStream !== 'undefined' && typeof CompressionStream !== 'undefined') {
            var bitti = false;
            return streamPatch(e, function (x) { if (bitti) return x; var y = secimAyarla(x, false); if (y !== x) bitti = true; return y; });
          }
          return entryText(e).then(function (x) { return setText(e, secimAyarla(x, false)); });
        });
      }
      var once = gorunurXml[s.ad];
      return (once != null ? Promise.resolve(once) : entryText(e)).then(function (xml) {
        var x2 = secimAyarla(xml, s.ad === aktif), pxOf = kolonPx(xml);
        var h = hucreSade(x2, gizliMi, P.gorunurMu, ctx.sst);
        x2 = h.xml; ctx.sade.baglanti += Object.keys(h.temiz).length + Object.keys(h.yon).length;
        var sr = byName[relsYolu(s.yol)], cz = Promise.resolve(null);
        if (sr) cz = entryText(sr).then(function (rx) {
          var r = relsMap(rx), d = null;
          Object.keys(r).forEach(function (k) { if (r[k].tip === 'drawing') d = yolCoz(s.yol, r[k].t); });
          if (!d || !byName[d]) return null;
          var dre = byName[relsYolu(d)];
          return Promise.all([entryText(byName[d]), dre ? entryText(dre) : '']).then(function (q) {
            var sonuc = cizimSade(q[0], relsMap(q[1]), gizliMi, pxOf);
            if (sonuc) ctx.sade.dugme += (q[0].match(/<a:hlinkClick\b/g) || []).length - (sonuc.xml.match(/<a:hlinkClick\b/g) || []).length;
            return { e: byName[d], eski: q[0], xml: sonuc ? sonuc.xml : q[0], kalan: sonuc ? sonuc.kalan : null };
          });
        });
        return cz.then(function (c) {
          var dx = c ? c.xml : null;
          if (s.ad === 'Ana Sayfa') {
            var a = anaSayfaSade(x2, h.temiz, c ? c.kalan : null, stil, ctx.sst);
            x2 = a.xml;
            if (dx && a.gizlenen.length) dx = seritDaralt(dx, a.gizlenen.reduce(function (t, k) { return t + pxOf(k) * EMU; }, 0));
          }
          if (H) x2 = hafifSayfa(s.ad, x2, H, ctx, false);   // veri + pay kadar satır
          var yaz = [];
          if (c && dx !== c.eski) yaz.push(setText(c.e, dx));
          if (x2 !== xml || once != null) yaz.push(setText(e, x2));
          return Promise.all(yaz);
        });
      });
    });
    return Promise.all(isler).then(function () {
      var yeniSt = stil && stil.xml();
      return yeniSt ? setText(stE, yeniSt) : null;
    }).then(function () {
      return function (wb) {
        var i = -1, aktifI = 0, ilk = -1;
        wb = wb.replace(/<sheet\b([^>]*?)\s*\/>/g, function (q, a) {
          i++;
          var n = xmlDec(attrOf(a, 'name')), st = attrOf(a, 'state');
          if (G[n]) { if (ilk < 0) ilk = i; if (n === aktif) aktifI = i; return q; }
          if (st && st !== 'visible') return q;
          return '<sheet' + a.replace(/\s+state="[^"]*"/, '') + ' state="hidden"/>';
        });
        if (ilk < 0) ilk = 0;
        return wb.replace(/<workbookView\b([^>]*?)(\/?)>/, function (q, a, kapa) {
          a = a.replace(/\s+activeTab="[^"]*"/, '').replace(/\s+firstSheet="[^"]*"/, '');
          return '<workbookView' + a + ' activeTab="' + aktifI + '" firstSheet="' + ilk + '"' + kapa + '>';
        });
      };
    });
    });
  }
  T._sadelestir = sadelestir;

  /* ---------------- Hafif sade ----------------
     Sade tabloda gizli sayfalar yalnız görünen sayfaların formüllerini besler; bu yüzden:
     - Hesap'ta donör kapasitesi (3000 donör = 36 000 görev satırı) yerine kayıtlı donör + pay kadar satır kalır,
       görünen sayfaların kullanmadığı sütunlar atılır. Kırpılmış Hesap bir kez hazırlanır ve telefonda saklanır
       (şablon değişince ya da donör sayısı payı aşınca yenilenir).
     - Öteki gizli sayfalarda görünen sayfaların (dolaylı da olsa) kullanmadığı sütunlar ve boş biçimli hücreler atılır.
     - Donör Kayıt / Donör Raporu / Ek Konsültasyon / Görev Kayıtları'nda veri + pay kadar satır kalır.
     Hangi sütunun gerektiği formüllerden çıkarılır (sütun düzeyinde bağımlılık; INDIRECT varsa hafifletme yapılmaz). */
  T.HAFIF = 1;
  var HAFIF_PAY = 30, HAFIF_KOVA = 50, SATIR_PAY = 20;
  T.hafifK = function (n) { return Math.ceil((Math.max(0, n) + HAFIF_PAY) / HAFIF_KOVA) * HAFIF_KOVA; };
  var RE_STR = /"(?:[^"]|"")*"/g;
  var RE_QREF = /(?:'((?:[^']|'')+)'|([A-Za-z_À-ɏ][\w.À-ɏ]*))!(\$?[A-Z]{1,3}\$?\d*(?::\$?[A-Z]{1,3}\$?\d*)?|\$?\d+:\$?\d+)/g;
  var RE_UREF = /(^|[^A-Za-z0-9_.'!$À-ɏ])(\$?[A-Z]{1,3}\$?\d+(?::\$?[A-Z]{1,3}\$?\d+)?|\$?[A-Z]{1,3}:\$?[A-Z]{1,3})(?![A-Za-z0-9_(!À-ɏ])/g;
  var RE_ID = /(^|[^A-Za-z0-9_.'!$À-ɏ])([A-Za-z_\\À-ɏ][A-Za-z0-9_.À-ɏ]*)(?![A-Za-z0-9_.(!À-ɏ])/g;
  function aralikSutun(r) {
    r = r.replace(/\$/g, '');
    if (/^\d+:\d+$/.test(r)) return [1, 16384];
    var p = r.split(':'), a = X.colIndex(p[0]), b = p[1] ? X.colIndex(p[1]) : a;
    return [Math.min(a, b), Math.max(a, b)];
  }
  // Formüldeki başvurular → [[sayfa (null: formülün sayfası), c1, c2], …]; tanımlı adlar çözülür
  function refler(f, A) {
    var out = [];
    f = f.replace(RE_STR, '""');
    var genis = /OFFSET\(/i.test(f);
    f = f.replace(RE_QREF, function (q, a, b, rng) { var c = aralikSutun(rng); out.push([a != null ? a.replace(/''/g, "'") : b, c[0], genis ? 16384 : c[1]]); return ' '; });
    f.replace(RE_UREF, function (q, pre, rng) { var c = aralikSutun(rng); out.push([null, c[0], genis ? 16384 : c[1]]); return q; });
    f.replace(RE_ID, function (q, pre, id) {
      var k = id.toUpperCase();
      if (A.tanim[k] == null) return q;
      if (!A.bellek[k]) { A.bellek[k] = []; A.bellek[k] = refler(A.tanim[k], A).map(function (x) { return [x[0] === null ? '#ad' : x[0], x[1], x[2]]; }); }
      out.push.apply(out, A.bellek[k]);
      return q;
    });
    return out;
  }
  function adlar(wb) {
    var A = { tanim: {}, bellek: {} }, m, re = /<definedName\b([^>]*)>([^<]*)<\/definedName>/g;
    while ((m = re.exec(wb))) { var n = attrOf(m[1], 'name'); if (n && n.indexOf('_xlnm') !== 0) A.tanim[n.toUpperCase()] = xmlDec(m[2]); }
    return A;
  }
  // Sayfadaki formüller: hücre (sütun ile), koşullu biçim ve veri doğrulama (sütun: 0)
  function formuller(xml, fn) {
    var m, re = /<c r="([A-Z]+)\d+"[^>]*>(?:(?!<\/c>)[\s\S])*?<f(?:\s[^>]*)?>([^<]+)<\/f>/g;
    while ((m = re.exec(xml))) fn(X.colIndex(m[1]), xmlDec(m[2]));
    var re2 = /<(?:formula|formula1|formula2|xm:f)>([^<]+)<\/(?:formula|formula1|formula2|xm:f)>/g;
    while ((m = re2.exec(xml))) fn(0, xmlDec(m[1]));
  }
  // Bağımlılık kaydı: tekrar eden (satır numarası dışında aynı) formüller bir kez çözülür
  function Bag(A) { this.A = A; this.dep = {}; this.ilk = []; this.gor = {}; this.indirect = false; }
  Bag.prototype.ekle = function (sayfa, col, f, gorunur) {
    var k = col + '|' + f.replace(/(\$?[A-Z]{1,3}\$?)\d+/g, '$1#'), d = this.gor[sayfa] || (this.gor[sayfa] = {});
    if (d[k]) return; d[k] = 1;
    if (/INDIRECT\(/i.test(f)) this.indirect = true;
    var rs = refler(f, this.A).map(function (x) { return [x[0] === null ? sayfa : x[0], x[1], x[2]]; });
    if (gorunur) this.ilk.push.apply(this.ilk, rs);
    else { var s = this.dep[sayfa] || (this.dep[sayfa] = {}); (s[col] = s[col] || []).push.apply(s[col], rs); }
  };
  // Görünen sayfalardan başlayıp gerekli (sayfa → sütun kümesi)
  Bag.prototype.kapanis = function (G) {
    var gerek = {}, yigin = this.ilk.slice(), dep = this.dep;
    while (yigin.length) {
      var r = yigin.pop(), sh = r[0];
      if (!sh || sh === '#ad' || G[sh]) continue;
      var g = gerek[sh] || (gerek[sh] = {}), dsh = dep[sh] || {};
      var hi = Math.min(r[2], 16384);
      if (hi - r[1] > 400) {   // geniş aralık (bütün satır): sayfanın formül sütunlarının hepsi
        Object.keys(dsh).forEach(function (c) { c = +c; if (c >= r[1] && c <= hi && !g[c]) { g[c] = 1; if (dsh[c]) yigin.push.apply(yigin, dsh[c]); } });
        g['*' + r[1] + '-' + hi] = 1;
        continue;
      }
      for (var c = r[1]; c <= hi; c++) { if (g[c]) continue; g[c] = 1; if (dsh[c]) yigin.push.apply(yigin, dsh[c]); }
    }
    return gerek;
  };
  function gerekMi(g, c) {
    if (!g) return false;
    if (g[c]) return true;
    for (var k in g) if (k[0] === '*') { var p = k.slice(1).split('-'); if (c >= +p[0] && c <= +p[1]) return true; }
    return false;
  }
  // Akışla satır satır işleme: satirFn(satır metni, satır no) → yeni metin (yaz) ya da yok sayılır (oku)
  // ek: { bas(metin), son(metin) } · ilk satırdan önceki metin ve akışın son parçası (</sheetData> ve sonrası) yazılmadan önce buradan geçer
  function satirAkisi(e, satirFn, onProg, yaz, ek) {
    var src = new Blob([e.data]).stream();
    if (e.method !== 0) src = src.pipeThrough(new DecompressionStream('deflate-raw'));
    var rd = src.getReader(), td = new TextDecoder('utf-8'), pend = '', okunan = 0, total = e.usize || 1, lastP = -1;
    var cs, w, cr, out = [], olen = 0, crc = -1, usize = 0, toplama, te = new TextEncoder();
    if (yaz) {
      cs = new CompressionStream('deflate-raw'); w = cs.writable.getWriter(); cr = cs.readable.getReader();
      toplama = (function pump() { return cr.read().then(function (q) { if (q.done) return; out.push(q.value); olen += q.value.length; return pump(); }); })();
    }
    var push = function (str) {
      if (!yaz || !str) return Promise.resolve();
      var b = te.encode(str); crc = crcUp(crc, b); usize += b.length;
      return w.write(b);
    };
    var RE_ROW = /<row\b([^>]*?)(\/>|>[\s\S]*?<\/row>)/g, ilkSatir = true;
    var parca = function (metin) {
      var res = [], son = 0, m; RE_ROW.lastIndex = 0;
      while ((m = RE_ROW.exec(metin))) {
        if (m.index > son) res.push(ilkSatir && ek && ek.bas ? ek.bas(metin.slice(son, m.index)) : metin.slice(son, m.index));
        ilkSatir = false;
        var y = satirFn(m[0], +attrOf(m[1], 'r'));
        if (yaz) res.push(y == null ? m[0] : y);
        son = RE_ROW.lastIndex;
      }
      res.push(metin.slice(son));
      return yaz ? res.join('') : '';
    };
    var loop = function () {
      return rd.read().then(function (q) {
        if (q.done) { pend += td.decode(); var rest = pend; pend = ''; var sonMetin = parca(rest); if (yaz && ek && ek.son) sonMetin = ek.son(sonMetin); return push(sonMetin).then(function () { if (yaz) return w.close(); }); }
        okunan += q.value.length; pend += td.decode(q.value, { stream: true });
        if (onProg) { var p = Math.floor(okunan * 100 / total); if (p !== lastP) { lastP = p; onProg(Math.min(99, p)); } }
        if (pend.length > 1048576) {
          var cut = pend.lastIndexOf('</row>');
          if (cut > 0) { var head = pend.slice(0, cut + 6); pend = pend.slice(cut + 6); return push(parca(head)).then(loop); }
        }
        return loop();
      });
    };
    return loop().then(function () { return yaz ? toplama : null; }).then(function () {
      if (!yaz) return null;
      var z = new Uint8Array(olen), o = 0; out.forEach(function (c) { z.set(c, o); o += c.length; });
      return { method: 8, data: z, crc: (crc ^ -1) >>> 0, usize: usize };
    });
  }
  T._satirAkisi = satirAkisi;
  var RE_HUC = /<c r="([A-Z]+)(\d+)"[^>]*?(?:\/>|>([\s\S]*?)<\/c>)/g;
  function dolu(ic) { return !!ic && /<(?:f|v|is)[\s>]/.test(ic) && !/^\s*<v>\s*<\/v>\s*$/.test(ic); }
  // Satırdaki hücrelerden tut(sütun) olanlar kalır; boş biçimli hücreler (bos: true ise) atılır; hücresiz satır atılır
  function satirSuz(row, tut, bosAt) {
    var bas = /^<row\b[^>]*?(\/?)>/.exec(row);
    if (!bas || bas[1]) return bosAt ? '' : row;
    var ic = row.slice(bas[0].length, row.length - 6), kalan = 0;
    var yeni = ic.replace(RE_HUC, function (q, c, r, icx) {
      if (!tut(X.colIndex(c)) || (bosAt && !dolu(icx))) return '';
      kalan++; return q;
    });
    if (!kalan) return '';
    return yeni === ic ? row : bas[0] + yeni + '</row>';
  }
  T._satirSuz = satirSuz;
  function sayfaSuz(xml, satirTut, sutunTut, bosAt) {
    var a = xml.indexOf('<sheetData>'), b = xml.lastIndexOf('</sheetData>');
    if (a < 0 || b < 0) return xml;
    var govde = xml.slice(a + 11, b).replace(/<row\b([^>]*?)(\/>|>[\s\S]*?<\/row>)/g, function (q, at) {
      var r = +attrOf(at, 'r');
      if (!satirTut(r)) return '';
      return sutunTut || bosAt ? satirSuz(q, sutunTut || function () { return true; }, bosAt) : q;
    });
    return xml.slice(0, a) + (govde ? '<sheetData>' + govde + '</sheetData>' : '<sheetData/>') + xml.slice(b + 12);
  }
  T._sayfaSuz = sayfaSuz;
  // Şablonu inceleyip (bir kez) Hesap'ı kırpar. tpl: şablon (ArrayBuffer); o: { K, onceki, onProg(adım, yüzde) }
  // → { K, cap, per, tip: {sütun: 'g'|'d'}, gerek: {sayfa: {sütun: 1}}, hesap: {method, data, crc, usize}, boyut: {once, sonra} } ya da null
  T.sadeHazirla = function (tpl, o) {
    o = o || {};
    if (typeof DecompressionStream === 'undefined' || typeof CompressionStream === 'undefined') return Promise.resolve(null);
    try { new DecompressionStream('deflate-raw'); new CompressionStream('deflate-raw'); } catch (err) { return Promise.resolve(null); }
    var list = readEntries(new Uint8Array(tpl)), byName = {}, prog = o.onProg || function () {};
    list.forEach(function (e) { byName[e.name] = e; });
    var wb, relsXml, P, sheets = {}, onceki = o.onceki && o.onceki.gerek ? o.onceki : null;
    return Promise.all([entryText(byName['xl/workbook.xml']), entryText(byName['xl/_rels/workbook.xml.rels'])]).then(function (r) {
      wb = r[0]; relsXml = r[1];
      return sadePlan(wb, relsXml, byName);
    }).then(function (p) {
      P = p; P.liste.forEach(function (s) { sheets[s.ad] = s; });
      var he = sheets['Hesap'] && byName[sheets['Hesap'].yol], dk = sheets['Donör Kayıt'] && byName[sheets['Donör Kayıt'].yol];
      if (!he || !dk || !P.G['Donör Kayıt']) return null;
      return entryText(dk).then(function (dx) {
        // donör kapasitesi: Donör Kayıt veri satırları (başlık satırından sonra)
        var cur = X.parseSheet(dx, [], { maxCol: 30 }), rows = rowNums(cur), hr = 5;   // Donör Kayıt işiyle aynı (formül sütunları dahil)
        for (var i = 1; i <= 12; i++) if (cur[i] && cur[i][1] && X.headerKey(cur[i][1].v) === 'HASTA KODU') { hr = i; break; }
        var cap = (rows.length ? rows[rows.length - 1] : hr) - hr;
        if (cap < 10) return null;
        var bag = null, maxRow = {};
        var analiz = Promise.resolve();
        if (!onceki) {
          bag = new Bag(adlar(wb));
          // Hesap dışındaki sayfalar
          analiz = P.liste.reduce(function (pr, s, i) {
            return pr.then(function () {
              if (s.ad === 'Hesap' || !byName[s.yol]) return;
              prog('Sayfalar inceleniyor', Math.round(i * 100 / P.liste.length));
              return entryText(byName[s.yol]).then(function (x) { formuller(x, function (c, f) { bag.ekle(s.ad, c, f, !!P.G[s.ad]); }); });
            });
          }, Promise.resolve()).then(function () {
            // Hesap 1. geçiş: sütunların son satırı + örnek satırlardaki formüller
            return satirAkisi(he, function (row, r) {
              var m; RE_HUC.lastIndex = 0;
              var ornek = r <= 200 || (r > cap + 1 && r <= cap + 200);
              while ((m = RE_HUC.exec(row))) {
                var c = X.colIndex(m[1]); maxRow[c] = r;
                if (ornek && m[3]) { var fm = /<f(?:\s[^>]*)?>([^<]+)<\/f>/.exec(m[3]); if (fm) bag.ekle('Hesap', c, xmlDec(fm[1]), false); }
              }
            }, function (p) { prog('Hesap inceleniyor', p); }, false);
          });
        }
        return analiz.then(function () {
          var tip, gerek, per;
          if (onceki) { tip = onceki.tip; gerek = onceki.gerek; per = onceki.per; }
          else {
            if (bag.indirect) return null;
            gerek = bag.kapanis(P.G);
            var son = 0; Object.keys(maxRow).forEach(function (c) { son = Math.max(son, maxRow[c]); });
            per = (son - 1) / cap;
            if (per !== Math.round(per) || per < 1) return null;
            tip = {};
            Object.keys(maxRow).forEach(function (c) { var mr = maxRow[c]; if (mr > cap + 1) tip[c] = 'g'; else if (mr === cap + 1) tip[c] = 'd'; });
          }
          var K = Math.min(o.K || cap, cap);
          if (K >= cap && !Object.keys(tip).length) return null;
          var gH = gerek['Hesap'] || {};
          // Hesap 2. geçiş: satır ve sütun kırpma
          return satirAkisi(he, function (row, r) {
            if (r === 1) return satirSuz(row, function (c) { return gerekMi(gH, c); }, false);
            return satirSuz(row, function (c) {
              if (!gerekMi(gH, c)) return false;
              var t = tip[c];
              return t === 'g' ? r <= per * K + 1 : t === 'd' ? r <= K + 1 : true;
            }, false);
          }, function (p) { prog('Hesap kırpılıyor', p); }, true).then(function (yeni) {
            return { K: K, istenen: o.K, cap: cap, bas: onceki ? onceki.bas : hr, per: per, tip: tip, gerek: gerek, hesap: yeni, boyut: { once: he.data.length, sonra: yeni.data.length } };
          });
        });
      });
    });
  };
  // Derleme sırasında (sade): gizli sayfaları ve veri satırlarını hafifletir
  function hafifSayfa(ad, xml, H, ctx, gizli) {
    var st = ctx.state, K = H.K, kes = null;
    var b = H.bas || 5;
    if (ad === 'Donör Kayıt' || ad === 'Donör Raporu') kes = { r1: b + 1, r2: b + H.cap, son: b + K };
    else if (ad === 'Ek Konsültasyon') kes = { r1: 6, r2: 1005, son: 5 + Math.max(SATIR_PAY, (st.ekKons || []).length + SATIR_PAY) };
    else if (ad === 'Görev Kayıtları') kes = { r1: 6, r2: 30005, son: 5 + Math.max(SATIR_PAY, (st.gorevKayit || []).length + SATIR_PAY) };
    var satirTut = kes ? function (r) { return r < kes.r1 || r > kes.r2 || r <= kes.son; } : function () { return true; };
    if (!gizli) return kes ? sayfaSuz(xml, satirTut, null, false) : xml;
    var g = H.gerek[ad];
    return sayfaSuz(xml, satirTut, function (c) { return gerekMi(g, c); }, true);
  }
  T._hafifSayfa = hafifSayfa;

  /* ---------------- ana işlem ---------------- */
  // tpl: ArrayBuffer (şablon .xlsx) · state, D, pool: uygulamanın verisi · today: Excel tarih sayısı
  // onStep(ad, sıra, toplam, açık boyut): her sayfaya başlarken (ilerleme ve gönderim bilgisi için)
  // opt.sade: sade tablo (yalnız seçili sayfalar görünür; bkz. SADE)
  T.build = function (tpl, state, D, pool, today, onStep, opt) {
    var u8 = new Uint8Array(tpl), list = readEntries(u8), byName = {};
    list.forEach(function (e) { byName[e.name] = e; });
    var ctx = { state: state, D: D, pool: pool, today: today, warn: [], report: {}, sst: [] };
    var sade = !!(opt && opt.sade), sadeP = null, gorunurXml = {}, relsXml = '', wbDuzelt = null, H = sade && opt.hafif && opt.hafif.hesap ? opt.hafif : null;
    var need = function (n) { if (!byName[n]) throw new Error('Şablonda ' + n + ' yok.'); return entryText(byName[n]); };
    var sheets = {};
    return Promise.all([need('xl/workbook.xml'), need('xl/_rels/workbook.xml.rels'), byName['xl/sharedStrings.xml'] ? entryText(byName['xl/sharedStrings.xml']) : null])
      .then(function (r) {
        relsXml = r[1];
        if (!sade) return r;
        return sadePlan(r[0], r[1], byName).then(function (P) {
          sadeP = P;
          var hs = P.liste.filter(function (s) { return s.ad === 'Hesap'; })[0], he = hs && byName[hs.yol];
          if (H && he && !P.G['Hesap']) { he.method = H.hesap.method; he.data = H.hesap.data; he.crc = H.hesap.crc; he.usize = H.hesap.usize; }
          else H = null;
          return r;
        });
      })
      .then(function (r) {
        var wb = r[0], rels = {}, m, re = /<Relationship\s([^>]*?)\/?>/g;
        while ((m = re.exec(r[1]))) rels[attrOf(m[1], 'Id')] = attrOf(m[1], 'Target');
        var re2 = /<sheet\s([^>]*?)\/?>/g;
        while ((m = re2.exec(wb))) {
          var tg = S(rels[attrOf(m[1], 'r:id')]).replace(/^\//, '');
          if (tg.indexOf('xl/') !== 0) tg = 'xl/' + tg;
          var nm = attrOf(m[1], 'name'); nm = nm ? nm.replace(/&amp;/g, '&').replace(/&#(\d+);/g, function (q, d) { return String.fromCharCode(+d); }) : nm;
          sheets[nm] = tg;
        }
        if (!sheets['Donör Kayıt']) throw new Error("Şablonda 'Donör Kayıt' sayfası yok.");
        if (r[2]) { var sr = /<si>([\s\S]*?)<\/si>|<si\s*\/>/g, q; while ((q = sr.exec(r[2]))) ctx.sst.push(q[1] ? xmlDec(q[1].replace(/<rPh[\s\S]*?<\/rPh>/g, '').replace(/<[^>]+>/g, '')) : ''); }
        ctx.wb = wb;
        // Haftalık Program seçim adları (gizli seçim listesi bunlara eklenir)
        ctx.depoAd = /<definedName\b[^>]*\bname="Haf_SecP"[^>]*>[^<]*\$AA\$\d+\s*<\/definedName>/.test(wb) &&
          /<definedName\b[^>]*\bname="Haf_SecAd"[^>]*>[^<]*\$AB\$\d+\s*<\/definedName>/.test(wb);
        var st = state, gun = function (t) { return t != null ? DT.gun(t) : ''; };
        var jobs = [
          ['Donör Kayıt', areaDonorKayit],
          ['Haftalık Program', areaHaftalikProgram],
          ['Çalışma Programı', function (x, c) {
            return areaRows(x, c, { ad: 'Ek görevler', minCol: 5, maxCol: 8, r1: 6, r2: 305, list: st.ekGorevler,
              row: function (e) { return { 5: num(e.tarih), 6: txt(e.personel), 7: txt(e.hastaKodu), 8: txt(e.islem) }; } });
          }],
          ['Ek Konsültasyon', function (x, c) {
            return areaRows(x, c, { ad: 'Ek konsültasyon', minCol: 4, maxCol: 7, r1: 6, r2: 1005, list: st.ekKons,
              row: function (e) { return { 4: txt(e.hastaKodu), 5: num(e.tarih), 6: txt(e.bolum), 7: txt(e.personel) }; } });
          }],
          ['Ajanda', areaAjanda],
          ['Görev Kayıtları', function (x, c) {
            var ch = areaRows(x, c, { ad: 'Görev kayıtları', minCol: 2, maxCol: 13, r1: 6, r2: 30005, list: st.gorevKayit,
              row: function (g) { return { 2: num(g.tarih), 3: txt(gun(g.tarih)), 4: txt(g.personel), 5: txt(g.tur), 6: txt(g.aciklama), 7: txt(g.kaynak), 8: num(g.hafta),
                9: txt(g.nereden), 10: txt(g.nereye), 11: txt(g.yon), 12: txt(g.sehir), 13: txt(g.yontem) }; } });
            c.report.gorev = (st.gorevKayit || []).length; return ch;
          }, 6],
          ['Taşıma Kayıtları', function (x, c) {
            return areaRows(x, c, { ad: 'Taşıma kayıtları', minCol: 2, maxCol: 16, r1: 6, r2: 2000, list: st.tasimaKayit,
              row: function (t) { var p = t.tarih != null ? DT.parts(t.tarih) : null;
                return { 2: num(t.tarih), 3: txt(gun(t.tarih)), 4: txt(p ? p.y + '-' + ('0' + p.m).slice(-2) : ''), 5: txt(t.personel), 6: txt(t.nereden), 7: txt(t.nereye),
                  8: txt(t.kapsam), 9: txt(t.yon), 10: txt(t.sehir), 11: txt(t.yontem), 12: txt(t.kurye), 13: txt(t.ekip), 14: txt(t.not), 15: txt(t.ifade), 16: numOrTxt(t.benzersiz) }; } });
          }, 6],
          ['Haftalık Kapanış', function (x, c) { return st.kapanis && st.kapanis.kesim != null ? single(x, c, 'K4', num(st.kapanis.kesim)) : new Changes(); }],
          ['Dashboard', function (x, c) { return st.settings && typeof st.settings.esik === 'number' ? single(x, c, 'D164', num(st.settings.esik)) : new Changes(); }],
          ['Listeler', areaListeler]
        ];
        return jobs.reduce(function (p, job, ji) {
          return p.then(function () {
            var e = byName[sheets[job[0]]];
            if (!e) { if (job[0] === 'Donör Kayıt') throw new Error('Donör Kayıt sayfası okunamadı.'); return; }
            if (onStep) onStep(job[0], ji, jobs.length, e.usize);
            return entryText(e).then(function (xml) {
              var chg = job[1](xml, ctx);
              if (!chg || (!chg.n && !chg.post)) return;
              ctx.report[job[0]] = chg.n;
              var out = patchSheet(xml, chg, job[2]);
              if (chg.post) out = chg.post(out);
              if (out === xml) return;
              if (sadeP && (sadeP.G[job[0]] || H)) { gorunurXml[job[0]] = out; return; }   // sade: sayfa bir kez yazılır
              return setText(e, out);
            });
          });
        }, Promise.resolve());
      })
      .then(function () {
        if (!sadeP) return;
        if (onStep) onStep('Sade tablo', 0, 1, 0);
        return sadelestir(ctx, sadeP, byName, gorunurXml, H).then(function (f) { wbDuzelt = f; });
      })
      .then(function () {
        // Excel açılışta yeniden hesaplasın; hesap zinciri (varsa) atılır
        var jobs = [];
        var wbE = byName['xl/workbook.xml'], wb = ctx.wb, wb2 = wb;
        if (ctx.depo) { wb2 = adSonu(wb2, 'Haf_SecP', ctx.depo.adSon); wb2 = adSonu(wb2, 'Haf_SecAd', ctx.depo.adSon); }
        if (wbDuzelt) wb2 = wbDuzelt(wb2);
        if (/<calcPr\b/.test(wb2)) { if (!/fullCalcOnLoad=/.test(wb2)) wb2 = wb2.replace(/<calcPr\b/, '<calcPr fullCalcOnLoad="1"'); }
        else wb2 = /<\/definedNames>/.test(wb2) ? wb2.replace('</definedNames>', '</definedNames><calcPr fullCalcOnLoad="1"/>') : wb2.replace('</sheets>', '</sheets><calcPr fullCalcOnLoad="1"/>');
        if (wb2 !== wb) jobs.push(setText(wbE, wb2));
        if (byName['xl/calcChain.xml']) {
          list = list.filter(function (e) { return e.name !== 'xl/calcChain.xml'; });
          jobs.push(entryText(byName['[Content_Types].xml']).then(function (t) { return setText(byName['[Content_Types].xml'], t.replace(/<Override[^>]*calcChain[^>]*\/>/g, '')); }));
          jobs.push(entryText(byName['xl/_rels/workbook.xml.rels']).then(function (t) { return setText(byName['xl/_rels/workbook.xml.rels'], t.replace(/<Relationship[^>]*calcChain[^>]*\/>/g, '')); }));
        }
        return Promise.all(jobs);
      })
      .then(function () { return { bytes: writeZip(list), warn: ctx.warn, report: ctx.report, sade: ctx.sade || null }; });
  };

  // Şablon geçerli mi (Donör Kayıt sayfası var mı)?
  /* ---------------- Koordinasyon tabloları: bir sayfanın giriş hücrelerini değiştirir, sonuna kayıt ekler ----------------
   * buf: özgün dosya · o: { sayfa, sonSatir, deg: { satırNo: { sütunNo: değer } }, yeni: [ { sütunNo: değer } ], onProg }
   * değer: null (boş), sayı ya da yazı. Öbür sayfalar, formüller, biçimler ve değişmeyen zip parçaları olduğu gibi kalır; sayfa akışla
   * (satır satır) yazıldığı için 80 MB'lık eşleşme sayfası da belleğe bütün alınmaz.
   * Formül hücresinin üstüne yazılmaz (atlanan sayısı döner); yalnız o.ustune'da ({ sütunNo: 1 }) sayılan sütunlarda, kullanıcı elle değer
   * yazdıysa formülün yerine değer geçer (paylaşılan formülün ustası giderse bağlı hücrelere formül açık yazılır). Yeni kayıtlar son veri satırından sonraki satırlara yazılır: satır dosyada
   * varsa (formülleri hazır şablon satırı) giriş hücreleri doldurulur; yoksa son veri satırının biçimi ve formülleriyle yeni satır eklenir,
   * sayfanın tablosu (ListObject), süzgeci, koşullu biçim ve doğrulama aralıkları yeni son satıra uzatılır. Excel dosyayı açınca yeniden hesaplar.
   * Promise<{ bytes, degisen (hücre), eklenen (kayıt), formulAtlandi }> */
  T.tabloYaz = function (buf, o) {
    if (typeof CompressionStream === 'undefined' || typeof DecompressionStream === 'undefined') return Promise.reject(new Error('Bu cihazda Excel dosyası yeniden yazılamıyor (akış sıkıştırması yok).'));
    var u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf), list, by = {};
    try { list = readEntries(u8); } catch (err) { return Promise.reject(err); }
    list.forEach(function (e) { by[e.name] = e; });
    var wbE = by['xl/workbook.xml'], relE = by['xl/_rels/workbook.xml.rels'];
    if (!wbE || !relE) return Promise.reject(new Error('Dosya bir Excel çalışma kitabı değil.'));
    var deg = o.deg || {}, yeni = o.yeni || [], eskiSon = o.sonSatir, yeniSon = eskiSon + yeni.length;
    var R = { bytes: null, degisen: 0, eklenen: 0, formulAtlandi: 0 };
    var spec = function (v) { return v == null || v === '' ? E : typeof v === 'number' ? { t: 'n', v: v } : { t: 's', v: S(v) }; };
    var uzat = function (v) { return S(v).replace(new RegExp('(:\\$?[A-Z]{1,3}\\$?)' + eskiSon + '(?![0-9])', 'g'), '$1' + yeniSon); };
    var refUzat = function (xml) { return xml.replace(/\b(sqref|ref)="([^"]*)"/g, function (all, a, v) { return a + '="' + uzat(v) + '"'; }).replace(/<xm:sqref>([^<]*)<\/xm:sqref>/g, function (all, v) { return '<xm:sqref>' + uzat(v) + '</xm:sqref>'; }); };
    var yol;
    return Promise.all([entryText(wbE), entryText(relE)]).then(function (r) {
      var wbx = r[0];
      yol = sheetMap(wbx, r[1])[o.sayfa];
      var sayfaE = yol && by[yol];
      if (!sayfaE) throw new Error('Dosyada “' + o.sayfa + '” sayfası yok.');
      var ustalar = {}, kirik = {}, kirikVar = false, ustune = o.ustune || {}, model = null, modelAttr = '', siradaki = 0;   // paylaşılan formül ustaları · son veri satırının hücreleri · yazılmamış ilk yeni kayıt
      var formul = function (inner, col, rn) {   // hücrenin formül metni (paylaşılansa ustasından kaydırılır); yoksa null
        var fm = /<f\b([^>]*?)(?:\/>|>([\s\S]*?)<\/f>)/.exec(inner); if (!fm) return null;
        var t = attrOf(fm[1], 't');
        if (t === 'shared') { var u = ustalar[attrOf(fm[1], 'si')]; return u ? shiftFormula(u.f, rn - u.r, col - u.c) : (fm[2] || null); }
        return t === 'array' || t === 'dataTable' ? null : (fm[2] || null);
      };
      var formulVar = function (c) { return !!c && /<f[\s>\/]/.test(c.inner); };
      var satirYaz = function (attrs, body, rn, ch) {   // ch: { sütun: değer } · formül hücreleri korunur
        var map = {};
        cellsOfRow(body).forEach(function (c) { map[c.col] = c; });
        Object.keys(ch).forEach(function (k) {
          var col = +k, old = map[col];
          if (formulVar(old)) {
            if (!ustune[col] || ch[k] == null || ch[k] === '') { R.formulAtlandi++; return; }
            var fo = /<f\b([^>]*)/.exec(old.inner);   // paylaşılan formülün ustasıysa bağlı hücreler formülsüz kalmasın
            if (fo && attrOf(fo[1], 't') === 'shared' && attrOf(fo[1], 'ref') && attrOf(fo[1], 'si') != null) { kirik[attrOf(fo[1], 'si')] = 1; kirikVar = true; }
          }
          map[col] = { col: col, xml: cellXml(X.colName(col) + rn, old ? old.s : (model && model[col] ? model[col].s : null), spec(ch[k])) };
          R.degisen++;
        });
        return '<row' + attrs.replace(/\s+spans="[^"]*"/, '') + '>' + Object.keys(map).map(Number).sort(function (a, b) { return a - b; }).map(function (c) { return map[c].xml; }).join('') + '</row>';
      };
      // sıra no formülünün değeri de yazılır (ör. ROW()-ROW($A$1)): dosyayı Excel açmadan okuyan program (Power BI) boş hücre görmesin
      var siraDeger = function (f, rn) { var m = /^ROW\(\)(?:-ROW\(\$[A-Z]{1,3}\$(\d+)\))?(?:([+-])(\d+))?$/.exec(f); return m ? rn - (+m[1] || 0) + (m[3] ? (m[2] === '-' ? -1 : 1) * m[3] : 0) : null; };
      var yeniSatir = function (rn, ch) {   // dosyada olmayan satır: son veri satırının biçimi ve formülleriyle
        var cols = {}, out = '';
        if (model) Object.keys(model).forEach(function (k) { cols[k] = 1; });
        Object.keys(ch).forEach(function (k) { cols[k] = 1; });
        Object.keys(cols).map(Number).sort(function (a, b) { return a - b; }).forEach(function (col) {
          var md = model && model[col], ref = X.colName(col) + rn;
          if (md && md.f != null && !(ustune[col] && ch[col] != null && ch[col] !== '')) { out += cellXml(ref, md.s, { t: 'f', f: shiftFormula(md.f, rn - eskiSon, 0), v: siraDeger(md.f, rn) }); if (ch[col] != null && ch[col] !== '') R.formulAtlandi++; return; }
          var sp = spec(ch[col]); if (sp !== E) R.degisen++;
          out += cellXml(ref, md ? md.s : null, sp);
        });
        return '<row r="' + rn + '"' + modelAttr + '>' + out + '</row>';
      };
      var bekleyenYaz = function (sinir) {   // satır numarası sinir'dan küçük olup dosyada bulunmayan yeni kayıtlar
        var out = '';
        while (siradaki < yeni.length && eskiSon + 1 + siradaki < sinir) { out += yeniSatir(eskiSon + 1 + siradaki, yeni[siradaki]); siradaki++; R.eklenen++; }
        return out;
      };
      var fn = function (rowXml, rn) {
        if (rowXml.indexOf('t="shared"') >= 0 && /<f\b[^>]*\bref="/.test(rowXml)) {
          var b0 = /^<row\b[^>]*?(?:\/>|>([\s\S]*)<\/row>)$/.exec(rowXml);
          cellsOfRow((b0 && b0[1]) || '').forEach(function (c) {
            var fm = /<f\b([^>]*)>([\s\S]*?)<\/f>/.exec(c.inner);
            if (fm && attrOf(fm[1], 't') === 'shared' && attrOf(fm[1], 'ref') && attrOf(fm[1], 'si') != null) { ustalar[attrOf(fm[1], 'si')] = { c: c.col, r: rn, f: fm[2] }; delete kirik[attrOf(fm[1], 'si')]; }
          });
        }
        var on = rn > eskiSon ? bekleyenYaz(rn) : '', ch = deg[rn], j = rn > eskiSon && rn - eskiSon - 1 === siradaki && siradaki < yeni.length ? siradaki : -1, degisti = false;
        if (rn === eskiSon || ch || j >= 0) {
          var mm = /^<row\b([^>]*?)(?:\/>|>([\s\S]*)<\/row>)$/.exec(rowXml), attrs = mm[1], body = mm[2] || '';
          if (rn === eskiSon) {
            model = {}; modelAttr = attrs.replace(/\s+r="\d+"/, '').replace(/\s+spans="[^"]*"/, '').replace(/\/\s*$/, '');
            cellsOfRow(body).forEach(function (c) { model[c.col] = { s: c.s, f: formul(c.inner, c.col, rn) }; });
          }
          if (ch) { rowXml = satirYaz(attrs.replace(/\/\s*$/, ''), body, rn, ch); degisti = true; }
          else if (j >= 0) { rowXml = satirYaz(attrs.replace(/\/\s*$/, ''), body, rn, yeni[j]); siradaki++; R.eklenen++; degisti = true; }
        }
        // ustası değerle değiştirilen paylaşılan formülün bağlı hücreleri: formül açık yazılır
        if (kirikVar && rowXml.indexOf('t="shared"') >= 0) {
          var onceki = rowXml;
          rowXml = rowXml.replace(/<c\b([^>]*)>((?:(?!<\/c>)[\s\S])*?)<\/c>/g, function (all, a, inner) {
            if (inner.indexOf('t="shared"') < 0) return all;
            var fm = /<f\b([^>]*?)(\/>|>([\s\S]*?)<\/f>)/.exec(inner); if (!fm) return all;
            var si = attrOf(fm[1], 'si'), u = ustalar[si], ref = attrOf(a, 'r');
            if (!kirik[si] || attrOf(fm[1], 'ref') || !u || !ref) return all;
            return all.replace(fm[0], '<f>' + shiftFormula(u.f, rn - u.r, X.colIndex(ref) - u.c) + '</f>');
          });
          if (rowXml !== onceki) degisti = true;
        }
        return on ? on + rowXml : degisti ? rowXml : null;
      };
      var ek = {
        bas: function (t) {
          return t.replace(/<dimension ref="([A-Z]+\d+):([A-Z]+)(\d+)"(\s*)\/>/, function (d, a, bc, br, bo) { return +br < yeniSon ? '<dimension ref="' + a + ':' + bc + yeniSon + '"' + bo + '/>' : d; });
        },
        son: function (t) {
          var at = t.indexOf('</sheetData>');
          if (at < 0) return t;
          var ekle = bekleyenYaz(Infinity), kuyruk = t.slice(at);
          return t.slice(0, at) + ekle + (yeni.length ? refUzat(kuyruk) : kuyruk);
        }
      };
      return satirAkisi(sayfaE, fn, o.onProg, true, ek).then(function (z) {
        if (siradaki < yeni.length) throw new Error('Sayfanın sonu bulunamadı; yeni kayıtlar yazılamadı.');
        sayfaE.method = z.method; sayfaE.data = z.data; sayfaE.crc = z.crc; sayfaE.usize = z.usize;
        var isler = [];
        // Excel dosyayı açınca formülleri yeniden hesaplasın
        var wb2 = /<calcPr\b[^>]*>/.test(wbx) ? wbx.replace(/<calcPr\b([^>]*?)(\/?)>/, function (all, a, kap) { return /fullCalcOnLoad=/.test(a) ? all : '<calcPr' + a.replace(/\s+$/, '') + ' fullCalcOnLoad="1"' + kap + '>'; })
          : wbx.replace(/(<pivotCaches|<extLst|<\/workbook>)/, '<calcPr fullCalcOnLoad="1"/>$1');
        if (yeni.length) wb2 = wb2.replace(/<definedName\b([^>]*)>([^<]*)<\/definedName>/g, function (all, a, v) { return xmlDec(v).indexOf(o.sayfa) >= 0 ? '<definedName' + a + '>' + uzat(v) + '</definedName>' : all; });
        if (wb2 !== wbx) isler.push(setText(wbE, wb2));
        // bu sayfadan beslenen özet tablolar (pivot): dosya açılınca yenilensin, kaynak aralığı yeni son satıra uzasın
        list.forEach(function (e) {
          if (!/^xl\/pivotCache\/pivotCacheDefinition\d+\.xml$/.test(e.name)) return;
          isler.push(entryText(e).then(function (px) {
            var ws = /<worksheetSource\b([^>]*)>/.exec(px);
            if (!ws || xmlDec(S(attrOf(ws[1], 'sheet'))) !== o.sayfa) return null;
            var p2 = px.replace(/<pivotCacheDefinition\b([^>]*)>/, function (all, a) { return /refreshOnLoad=/.test(a) ? all : '<pivotCacheDefinition' + a + ' refreshOnLoad="1">'; });
            if (yeni.length) p2 = p2.replace(ws[0], refUzat(ws[0]));
            return p2 !== px ? setText(e, p2) : null;
          }));
        });
        var rp = by[relsYolu(yol)];
        if (yeni.length && rp) isler.push(entryText(rp).then(function (rx) {
          var m = relsMap(rx), alt = [];
          Object.keys(m).forEach(function (id) {
            var te = m[id].tip === 'table' ? by[yolCoz(yol, m[id].t)] : null;
            if (te) alt.push(entryText(te).then(function (tx) { var t2 = refUzat(tx); return t2 !== tx ? setText(te, t2) : null; }));
          });
          return Promise.all(alt);
        }));
        return Promise.all(isler);
      });
    }).then(function () { R.bytes = writeZip(list); return R; });
  };

  T.check = function (buf) {
    return X.openWorkbook(buf).then(function (wb) {
      if (wb.sheetNames.indexOf('Donör Kayıt') < 0) throw new Error("Bu dosyada 'Donör Kayıt' sayfası yok; Donör Takip tablosu değil.");
      return true;
    });
  };
  T.fileName = function (tplName, today, sade) {
    var base = S(tplName || 'Donör Takip').replace(/\.xls[xm]?$/i, '').replace(/[ _-]*\d{1,2}[.\-_]\d{1,2}[.\-_]\d{4}$/, '').replace(/\s*\(sade\)\s*$/i, '').trim() || 'Donör Takip';
    var p = DT.parts(today);
    return base + (sade ? ' (Sade)' : '') + ' ' + ('0' + p.d).slice(-2) + '.' + ('0' + p.m).slice(-2) + '.' + p.y + '.xlsx';
  };
  T._shiftFormula = shiftFormula; T._unshare = unshare; T._patchSheet = patchSheet; T._Changes = Changes;

  root.XLSXTablo = T;
  if (typeof module !== 'undefined' && module.exports) module.exports = T;
})(typeof window !== 'undefined' ? window : globalThis);
