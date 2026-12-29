/* Çalışma Programı'nı WhatsApp'tan alma (ikinci telefon)
 * Birinci telefonun WhatsApp'a gönderdiği "GG.AA.YYYY (GÜN) ÇALIŞMA PROGRAMIMIZ" mesajı okunur: kopyalanan metin ya da
 * ekran görüntüleri (Android ML Kit satırları; uzun mesajda kaydırılarak alınmış birkaç görüntü birleştirilir).
 * Personel başlığının altındaki görevler bu telefondaki o günün görevleriyle (hasta kodu, donör no, ad + işlem)
 * eşleştirilir; atama farkları, ek görev / ek konsültasyon kişileri, ürün taşıma ve notlar önizlemede gösterilir,
 * seçilenler uygulanır. Notlar o günün notlarına (Haftalık Plan) yazılır; önceki aktarımdan kalan ve programda
 * artık olmayan notlar silinmek üzere önerilir.
 */
(function () {
  'use strict';
  var PA = window.PA = {};
  function S(v) { return v == null ? '' : String(v); }
  function xt(v) { return S(v).replace(/\s+/g, ' ').trim(); }

  /* ---------------- metin karşılaştırma ---------------- */
  var TRH = { 'İ': 'I', 'Ş': 'S', 'Ğ': 'G', 'Ü': 'U', 'Ö': 'O', 'Ç': 'C', 'Â': 'A', 'Î': 'I', 'Û': 'U' };
  function asc(t) { return S(t).replace(/̇/g, '').toUpperCase().replace(/[İŞĞÜÖÇÂÎÛ]/g, function (c) { return TRH[c]; }); }
  function norm(t) { return asc(t).replace(/[^A-Z0-9]+/g, ' ').trim(); }
  function key(t) { return norm(t).replace(/ /g, ''); }
  // kodlarda okuma karışıklıkları (O/0, I/1, S/5, B/8, T/1 …) iki tarafta da aynı biçime getirilir
  var GEV = { O: '0', Q: '0', I: '1', L: '1', T: '1', Z: '2', S: '5', B: '8', G: '6' };
  function gevsek(t) { return key(t).replace(/[OQILTZSBG]/g, function (c) { return GEV[c]; }); }
  function lev(a, b, max) {
    if (a === b) return 0;
    if (Math.abs(a.length - b.length) > max) return max + 1;
    var p = [], i, j;
    for (j = 0; j <= b.length; j++) p[j] = j;
    for (i = 1; i <= a.length; i++) {
      var c = [i], mn = i;
      for (j = 1; j <= b.length; j++) {
        c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (c[j] < mn) mn = c[j];
      }
      if (mn > max) return max + 1;
      p = c;
    }
    return p[b.length];
  }
  function dice(a, b) {
    if (a === b) return 1;
    if (a.length < 2 || b.length < 2) return 0;
    var m = {}, n = 0, i;
    for (i = 0; i < a.length - 1; i++) { var g = a.substr(i, 2); m[g] = (m[g] || 0) + 1; }
    for (i = 0; i < b.length - 1; i++) { var h = b.substr(i, 2); if (m[h] > 0) { m[h]--; n++; } }
    return 2 * n / (a.length + b.length - 2);
  }
  function benzer(a, b) {      // iki anahtar (boşluksuz) aynı satır mı
    if (a === b) return true;
    if (!a || !b) return false;
    var n = Math.min(a.length, b.length);
    if (n < 4) return false;
    if (n < 10) return lev(a, b, 1) <= 1;
    return dice(a, b) >= 0.8;
  }
  function kelimeEs(t, w) { return t === w || (w.length >= 4 && t.length >= 3 && lev(t, w, 1) <= 1); }
  PA.norm = norm; PA.key = key; PA.gevsek = gevsek; PA.dice = dice;

  /* ---------------- sözlük (bu telefonun listeleri + varsayılanlar) ---------------- */
  PA.ctx = function (state) {
    var L = state.lists || {}, D0 = (window.DT_DEFAULT_LISTS || {}).prog || {}, P = L.prog || {};
    var ifade = function (keys) {
      var out = [];
      keys.forEach(function (k) { [P[k], D0[k]].forEach(function (v) { var n = norm(v); if (n && out.indexOf(n) < 0) out.push(n); }); });
      return out;
    };
    var kisiler = (L.personel || []).map(xt).filter(Boolean);
    var c = {
      kisiler: kisiler, kisiK: kisiler.map(key),
      islem: [   // uzun ifadeler önce
        ['ASI_SA', ifade(['AsiSabahAksam'])], ['ASI_S', ifade(['AsiSabah'])], ['ASI_A', ifade(['AsiAksam'])], ['ASI_T', ifade(['AsiTakip']).concat(['ASI TAKIP'])],
        ['TOP', ifade(['TopPer', 'TopKem', 'TopDli']).concat(['DLI TOPLAMA'])], ['SK', ifade(['SK']).concat(['SAGLIK KONTROLU'])],
        ['YAT', ifade(['Yat'])], ['EKK', ifade(['EkKons'])], ['ASI', ifade(['Asi'])]
      ],
      tasima: ifade(['Tasima']), kargo: ifade(['KargoTK', 'KargoAse']),
      sabit: [norm(P.Sabit1), norm(P.Sabit2)].filter(Boolean), sabitV: [norm(D0.Sabit1), norm(D0.Sabit2)].filter(Boolean),
      // hafta içi personel atanmamış işler sabit satır 1’in (OABKM) altında, sabit satır 2’ye kadar
      sabit1: [norm(P.Sabit1), norm(D0.Sabit1)].filter(Boolean), sabit2: [norm(P.Sabit2), norm(D0.Sabit2)].filter(Boolean),
      atanmamis: key((window.DT && DT.UNASSIGNED) || 'PERSONEL ATANMAMIŞ')
    };
    c.islem.forEach(function (e) { e[2] = e[1].map(function (x) { return x.split(' '); }); });
    return c;
  };
  // satır bir personel başlığı mı → ad (PERSONEL ATANMAMIŞ için '') ya da null
  function kisiBasligi(t, c) {
    var k = key(t);
    if (!k || k.length > 24) return null;
    if (k === c.atanmamis || (k.length >= 14 && lev(k, c.atanmamis, 2) <= 2)) return '';
    for (var i = 0; i < c.kisiK.length; i++) {
      var p = c.kisiK[i];
      if (k === p || (p.length >= 5 && lev(k, p, 1) <= 1)) return c.kisiler[i];
    }
    return null;
  }
  function kisiAdayi(t, c) {
    var x = xt(t);
    if (!/^[A-ZÇĞİÖŞÜÂÎÛ][A-ZÇĞİÖŞÜÂÎÛ .']{1,23}$/.test(x) || x.split(' ').length > 3) return false;
    var k = key(x);
    if (k.length < 3 || notlarMi(x) || sonMu(x) || baslikMi(x) || islemTuru(x, c)) return false;
    if (c.sabit.concat(c.sabitV, c.kargo).some(function (z) { return z.replace(/ /g, '') === k; })) return false;
    return true;
  }
  function sabitMi(t, c) { var n = norm(t); return (c.sabit1 || []).concat(c.sabit2 || []).some(function (z) { return n === z || (z.length >= 5 && lev(n, z, 1) <= 1); }); }
  function notlarMi(t) { var k = key(t); return k === 'NOTLAR' || (k.length === 6 && lev(k, 'NOTLAR', 1) <= 1); }
  function sonMu(t) { var k = key(t).replace(/\d+$/, ''); return k.indexOf('IYICALISMALAR') === 0 || (k.length >= 12 && k.length <= 16 && lev(k.slice(0, 13), 'IYICALISMALAR', 2) <= 2); }
  // başlık: "04.12.2026 (CUMA) ÇALIŞMA PROGRAMIMIZ" (ekranda iki satıra bölünebilir). Sohbetteki "çalışma programı" sözü başlık sayılmaz.
  function baslikMi(t) { var k = key(t); return /PR[O0]GRAM[I1L]M[I1L]Z/.test(k) || (k.indexOf('CALISMAPROGRAM') >= 0 && !!tarihOku(t)); }
  // birden çok başlık adayı varsa tarihli olanı (aynı ya da önceki satırda tarih)
  function baslikBul(L) {
    var ilk = -1;
    for (var i = 0; i < L.length; i++) {
      if (!baslikMi(L[i].t)) continue;
      if (ilk < 0) ilk = i;
      if (tarihOku(L[i].t) || (i > 0 && tarihOku(L[i - 1].t))) return i;
    }
    return ilk;
  }
  var GUNK = ['PAZARTESI', 'SALI', 'CARSAMBA', 'PERSEMBE', 'CUMA', 'CUMARTESI', 'PAZAR'];
  function tarihOku(t) {
    var a = asc(t).replace(/[OQ]/g, '0').replace(/[IL|]/g, function (ch, i, s) { return /\d/.test(s[i - 1] || '') || /\d/.test(s[i + 1] || '') ? '1' : ch; });
    var m = /(\d{1,2})\s*[.,\/-]\s*(\d{1,2})\s*[.,\/-]\s*(\d{4})/.exec(a);
    if (!m) return null;
    var d = +m[1], mo = +m[2], y = +m[3];
    if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 2020 || y > 2100) return null;
    var s = DT.serial(y, mo, d), gun = null, n = norm(a);
    GUNK.forEach(function (g, i) { if (gun == null && new RegExp('(^| )' + g + '( |$)').test(n)) gun = i + 1; });
    return { s: s, gun: gun, uyumsuz: gun != null && DT.weekday(s) !== gun };
  }
  // satırın sonundaki işlem: { tur, bolum } (EK KONSÜLTASYON (BÖLÜM)) ya da null
  function islemTuru(t, c) {
    var ham = S(t), bolum = '';
    var pm = /^(.*\S)\s*\(([^()]*)\)\s*$/.exec(ham);
    var adaylar = [ham];
    if (pm) adaylar.push(pm[1]);
    for (var a = 0; a < adaylar.length; a++) {
      var toks = norm(adaylar[a]).split(' ').filter(Boolean);
      for (var i = 0; i < c.islem.length; i++) {
        var e = c.islem[i];
        for (var j = 0; j < e[2].length; j++) {
          var ph = e[2][j], n = ph.length;
          if (toks.length < n) continue;
          var ok = true;
          for (var q = 0; q < n && ok; q++) {
            var tk = toks[toks.length - n + q], w = ph[q];
            ok = tk === w || (w.length >= 4 && lev(tk, w, 1) <= 1) || (w === 'ASI' && q === n - 1 && toks.length > 3 && lev(tk, w, 1) <= 1 && /^[A-Z]{3}$/.test(tk));
          }
          if (!ok) continue;
          if (a === 1 && e[0] !== 'EKK') continue;       // parantezli son yalnız ek konsültasyonda (bölüm)
          if (a === 1) bolum = xt(pm[2]);
          return { tur: e[0], bolum: bolum };
        }
      }
    }
    return null;
  }
  PA._islemTuru = islemTuru;
  var RE_KOD = /^\s*([A-Za-z0-9ÇĞİÖŞÜçğıöşü]{2,4}\d[A-Za-z0-9]{2,})\s*-\s*([A-Za-z0-9]{6,})/;
  function kodOku(t) {
    var m = RE_KOD.exec(S(t));
    return m ? { hk: m[1], dno: m[2] } : null;
  }
  function kodluMu(t) { var k = kodOku(t); return !!k && /\d{3}/.test(k.hk + k.dno); }
  function donorSatiriMi(t) { return kodluMu(t) || /\(\s*0?\s*5\d\d[\d\s]{6,}/.test(S(t)) || /\(\s*[^()]*-\s*[A-ZÇĞİÖŞÜ][^()]*\/[^()]*\)/.test(S(t)); }

  /* ---------------- kopyalanan metin → satırlar ---------------- */
  // WhatsApp'ta kopyalanan mesajın öneki: "[17:05, 03.12.2026] Ad Soyad: " (iOS: "[3.12.2026 17:05:12] Ad: ")
  var RE_ONEK = /^\[(?=[^\]]*\d{1,2}[:.]\d{2})(?=[^\]]*\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2,4})[^\]]{6,40}\]\s*(?:[^:\n]{1,40}?:\s*)?/;
  PA.metinSatirlari = function (metin) {
    var out = [], bos = false;
    S(metin).replace(/\r/g, '').split('\n').forEach(function (l, i) {
      var t = xt(l.replace(/[​-‏⁠﻿]/g, ''));
      t = t.replace(RE_ONEK, '');   // birden çok mesaj kopyalanınca her mesajın başı: "[17:05, 3.12.2026] Ad: "
      if (!t) { bos = true; return; }
      out.push({ t: t, bos: bos }); bos = false;
    });
    return out;
  };

  /* ---------------- ekran görüntüleri → satırlar ---------------- */
  // ML Kit satırları → görünür satırlar (aynı yükseklikteki parçalar soldan sağa birleşir)
  function gorunur(img) {
    var L = (img.satirlar || []).filter(function (l) { return S(l.t).trim(); }).map(function (l) {
      var e = l.e && l.e.length ? l.e : [{ t: l.t, x: l.x, y: l.y, w: l.w, h: l.h }];
      return { t: S(l.t), x: +l.x || 0, y: +l.y || 0, w: +l.w || 0, h: +l.h || 1, e: e };
    });
    L.sort(function (a, b) { return (a.y + a.h / 2) - (b.y + b.h / 2); });
    var rows = [];
    L.forEach(function (l) {
      var cy = l.y + l.h / 2, hedef = null;
      for (var i = rows.length - 1; i >= 0 && i >= rows.length - 4; i--) {
        var r = rows[i];
        if (Math.abs(r.cy - cy) < 0.5 * Math.min(r.h, l.h) && !r.p.some(function (q) { return q.x < l.x + l.w && l.x < q.x + q.w; })) { hedef = r; break; }
      }
      if (hedef) { hedef.p.push(l); hedef.x = Math.min(hedef.x, l.x); hedef.r = Math.max(hedef.r, l.x + l.w); hedef.h = Math.max(hedef.h, l.h); }
      else rows.push({ cy: cy, h: l.h, x: l.x, r: l.x + l.w, y: l.y, p: [l] });
    });
    rows.forEach(function (r) {
      r.p.sort(function (a, b) { return a.x - b.x; });
      r.e = [].concat.apply([], r.p.map(function (q) { return q.e; })).sort(function (a, b) { return a.x - b.x; });
      r.t = xt(r.p.map(function (q) { return q.t; }).join(' ').replace(/[​-‏⁠﻿]/g, ''));
    });
    return rows;
  }
  function medyan(a) { if (!a.length) return 0; a = a.slice().sort(function (x, y) { return x - y; }); return a[Math.floor(a.length / 2)]; }
  var RE_GURULTU = /^(mesaj|message|mesaj yaz\S*|type a message|devam[ıi]n[ıi] oku|read more|d[üu]zenlendi|edited|iletildi|forwarded)$/i;
  // bir görüntüdeki mesaj satırları: soldaki ortak hizadaki satırlar (balon metni); üst çubuk ve alttaki yazma kutusu dışarıda
  function mesajSatirlari(img, gi, solTahmin) {
    var W = +img.w || 1080, H = +img.h || 2400, rows = gorunur(img), tol = Math.max(8, 0.011 * W);
    var bas = -1;
    for (var i = 0; i < rows.length; i++) if (baslikMi(rows[i].t)) { bas = i; break; }
    if (bas > 0 && !tarihOku(rows[bas].t) && tarihOku(rows[bas - 1].t)) bas--;
    var sol;
    if (bas >= 0) sol = rows[bas].x;
    else if (solTahmin != null) sol = solTahmin;
    else {
      var say = {};
      rows.forEach(function (r) { if (r.y > 0.12 * H && r.y < 0.9 * H) { var b = Math.round(r.x / tol); say[b] = (say[b] || 0) + 1; } });
      var en = null; Object.keys(say).forEach(function (b) { if (en == null || say[b] > say[en]) en = b; });
      sol = en == null ? 0 : (+en) * tol;
      var yakin = rows.filter(function (r) { return Math.abs(r.x - sol) <= tol; }).map(function (r) { return r.x; });
      if (yakin.length) sol = medyan(yakin);
    }
    // üst çubuk: ekranın üstündeki, mesaj hizasında olmayan satırların (grup adı, kişiler) altı
    var ust = 0.035 * H, ilkHiza = null;
    rows.forEach(function (r) { if (ilkHiza == null && r.y >= 0.035 * H && Math.abs(r.x - sol) <= tol) ilkHiza = r.y; });
    rows.forEach(function (r) { if (r.y < 0.16 * H && (ilkHiza == null || r.y < ilkHiza) && Math.abs(r.x - sol) > tol) ust = Math.max(ust, r.y + r.h); });
    var out = [], kisa = false;
    rows.forEach(function (r, i) {
      if (bas >= 0 && i < bas) return;
      if (r.y < ust || Math.abs(r.x - sol) > tol) return;
      if (RE_GURULTU.test(xt(r.t).replace(/[.…]+$/, ''))) { if (/devam|read more/i.test(r.t)) kisa = true; return; }
      out.push(r);
    });
    var adimlar = [];
    for (var k = 1; k < out.length; k++) adimlar.push(out[k].cy - out[k - 1].cy);
    var hm = medyan(out.map(function (r) { return r.h; })) || 20;
    var adim = medyan(adimlar.filter(function (d) { return d > 0.8 * hm && d < 2.2 * hm; })) || 1.4 * hm;
    var sag = 0;
    out.forEach(function (r, k) {
      r.gi = gi; r.k = key(r.t); r.W = W;
      r.bosluk = k ? (r.cy - out[k - 1].cy) / adim : null;
      sag = Math.max(sag, r.r);
    });
    var boslukW = medyan([].concat.apply([], out.map(function (r) {
      var g = []; for (var q = 1; q < r.e.length; q++) { var d = r.e[q].x - (r.e[q - 1].x + r.e[q - 1].w); if (d > 0) g.push(d); } return g;
    }))) || 0.28 * hm;
    return { rows: out, bas: bas >= 0, sol: sol, sag: sag, adim: adim, bw: boslukW, W: W, H: H, kisa: kisa };
  }
  function ayniSatir(a, b) { return benzer(a.k, b.k); }
  // M'nin sonu ile R'nin başı örtüşüyor mu (R'nin başında üst çubuktan kalan 3 satıra, M'nin sonunda kesik 1 satıra izin)
  function ortusme(M, R) {
    var best = null;
    for (var drop = 0; drop <= 1 && drop < M.length; drop++) {
      for (var j = 0; j <= 3 && j < R.length; j++) {
        for (var k = Math.min(M.length - drop, R.length - j); k >= 1; k--) {
          var ok = true;
          for (var i = 0; i < k && ok; i++) ok = ayniSatir(M[M.length - drop - k + i], R[j + i]);
          if (ok) {
            if ((k >= 2 || R[j].k.length >= 14) && (!best || k > best.k)) best = { k: k, j: j, drop: drop };
            break;
          }
        }
      }
    }
    return best;
  }
  // ekran görüntüleri → sıralı mesaj satırları (geometrisiyle) ve uyarılar
  PA.ekranSatirlari = function (goruntuler, c) {
    var G = (goruntuler || []).filter(function (g) { return g && !g.hata && g.satirlar; });
    var uyari = [], parca = G.map(function (g, i) { return mesajSatirlari(g, i, null); });
    var basI = -1;
    parca.forEach(function (p, i) { if (basI < 0 && p.bas) basI = i; });
    // başlığı olmayan görüntülerde balon hizası başlıklı görüntüden (aynı genişlik) alınır
    if (basI >= 0) parca = parca.map(function (p, i) { return i === basI || G[i].w !== G[basI].w || Math.abs(p.sol - parca[basI].sol) <= Math.max(8, 0.011 * p.W) ? p : mesajSatirlari(G[i], i, parca[basI].sol); });
    if (!parca.length) return { satirlar: [], uyari: ['Ekran görüntüsünde yazı okunamadı'], baslik: false, son: false, parca: [] };
    // balonun sağ kenarı: aynı genişlikteki görüntülerin en uzun satırı
    var sagG = {};
    parca.forEach(function (p) { sagG[p.W] = Math.max(sagG[p.W] || 0, p.sag); });
    parca.forEach(function (p) { p.sag = sagG[p.W]; });
    var sira = [], kalan = parca.map(function (p, i) { return i; });
    var zaman = function (i) { return [+G[i].zaman || 0, S(G[i].ad)]; };
    kalan.sort(function (a, b) { var x = zaman(a), y = zaman(b); return x[0] - y[0] || (x[1] < y[1] ? -1 : x[1] > y[1] ? 1 : a - b); });
    var ilk = basI >= 0 ? basI : kalan[0];
    sira.push(ilk); kalan = kalan.filter(function (i) { return i !== ilk; });
    var M = parca[ilk].rows.slice(), bitti = M.some(function (r) { return sonMu(r.t); });
    while (kalan.length && !bitti) {
      var enIyi = null;
      kalan.forEach(function (i) { var o = ortusme(M, parca[i].rows); if (o && (!enIyi || o.k > enIyi.o.k)) enIyi = { i: i, o: o }; });
      var sec = enIyi ? enIyi.i : kalan[0], R = parca[sec].rows;
      if (enIyi) {
        if (enIyi.o.drop) M = M.slice(0, M.length - enIyi.o.drop);
        // örtüşen satırların sonraki görüntüdeki hâli (kesik değil) korunur, sonrası eklenir
        M = M.concat(R.slice(enIyi.o.j + enIyi.o.k));
      } else {
        if (R.length) { uyari.push('Ekran görüntüleri arasında boşluk olabilir: ' + S(G[sec].ad || (sec + 1) + '. görüntü') + ' öncekinin devamı olarak bulunamadı'); R = R.map(function (r, q) { if (!q) r.bosluk = null; return r; }); }
        M = M.concat(R);
      }
      sira.push(sec); kalan = kalan.filter(function (i) { return i !== sec; });
      bitti = M.some(function (r) { return sonMu(r.t); });
    }
    var sonI = -1;
    for (var i = 0; i < M.length; i++) if (sonMu(M[i].t)) { sonI = i; break; }
    if (sonI >= 0) M = M.slice(0, sonI + 1);
    var info = {}; parca.forEach(function (p, i) { info[i] = p; });
    return { satirlar: mantiksal(M, info, c), uyari: uyari, baslik: basI >= 0, son: sonI >= 0, kisa: parca.some(function (p) { return p.kisa; }), parca: parca, sira: sira, ham: M.map(function (r) { return r.t; }) };
  };
  // görünür satırlar → mantıksal satırlar (balonda alta kayan satırlar birleştirilir)
  function mantiksal(M, info, c) {
    var out = [], cur = null;
    var sigar = function (a, b) {        // b'nin ilk kelimesi a satırının sonuna sığar mıydı → sığardıysa b yeni satırdır
      var pa = info[a.gi], pb = info[b.gi], olc = pa.W / (pb.W || pa.W);
      var w0 = b.e && b.e.length ? b.e[0].w * olc : (b.r - b.x) * olc;
      return a.r + pa.bw + w0 <= pa.sag - 0.3 * pa.bw;
    };
    var bitir = function () { if (cur) out.push({ t: xt(cur.t), bos: cur.bos, donor: cur.donor }); cur = null; };
    var basla = function (r, bos) { cur = { t: r.t, bos: bos, donor: donorSatiriMi(r.t), son: r, tamam: false }; cur.tamam = cur.donor && !!(c && islemTuru(cur.t, c)); };
    M.forEach(function (r, i) {
      var bos = r.bosluk != null && r.bosluk > 1.6;
      var t = xt(r.t);
      var ozel = baslikMi(t) || notlarMi(t) || sonMu(t) || (c && !/^[(\-)]/.test(t) && (kisiBasligi(t, c) !== null || sabitMi(t, c)) && t.length <= 24);
      if (i === 0 || bos || ozel || !cur) { bitir(); basla(r, bos); if (ozel) bitir(); return; }
      var ilk = t.charAt(0);
      if (kodluMu(t) || /^\d{1,2}[:.]\d{2}\s/.test(t)) { bitir(); basla(r, false); return; }
      if (ilk === '(' || ilk === '-' || ilk === ')') { cur.t += (ilk === ')' ? '' : ' ') + t; cur.son = r; if (cur.donor && c) cur.tamam = !!islemTuru(cur.t, c); return; }
      if (cur.donor && cur.tamam) { bitir(); basla(r, false); return; }
      if (cur.donor && !/\)/.test(cur.t)) { cur.t += (/-$/.test(cur.t) ? '' : ' ') + t; cur.son = r; if (c) cur.tamam = !!islemTuru(cur.t, c); return; }
      if (sigar(cur.son, r)) { bitir(); basla(r, false); return; }
      cur.t += ' ' + t; cur.son = r;
      if (!cur.donor) cur.donor = donorSatiriMi(cur.t);
      if (cur.donor && c) cur.tamam = !!islemTuru(cur.t, c);
    });
    bitir();
    return out;
  }

  /* ---------------- satırlar → program yapısı ---------------- */
  // satirlar: [{ t, bos }] → { tarih, gun, bolumler: [{ kim, satirlar: [t] }], tasima: [{ onEk, kim, t }], baslik, son }
  PA.coz = function (satirlar, c) {
    var L = satirlar.map(function (s) { return { t: xt(s.t), bos: !!s.bos }; }).filter(function (s) { return s.t; });
    var bas = baslikBul(L), tarih = null;
    if (bas >= 0) {
      tarih = tarihOku(L[bas].t) || (bas > 0 ? tarihOku(L[bas - 1].t) : null);
      L = L.slice(bas + 1);
    }
    var son = -1;
    for (var j = 0; j < L.length; j++) if (sonMu(L[j].t)) { son = j; break; }
    if (son >= 0) L = L.slice(0, son);
    // hafta içi sabit satırlar (İYİ ÇALIŞMALAR'ın hemen üstünde)
    [c.sabit, c.sabitV].forEach(function (sb) {
      if (!sb.length) return;
      var n = sb.length, sondan = L.slice(-n).map(function (s) { return norm(s.t); });
      if (sondan.length === n && sondan.every(function (x, q) { return x === sb[q] || (sb[q].length >= 5 && lev(x, sb[q], 1) <= 1); })) L = L.slice(0, L.length - n);
    });
    var bolumler = [], cur = null, tasima = [], kuyruk = false, serbest = [], oabkm = false;
    var esit = function (t, list) { var n = norm(t); return list.some(function (z) { return n === z || (z.length >= 5 && lev(n, z, 1) <= 1); }); };
    L.forEach(function (s, i) {
      var t = s.t;
      // OABKM başlığı: altındaki işler (İYİ ÇALIŞMALAR’a kadar) personel atanmamış. Sabit satır 2 (personel adları) başlığın
      // parçasıdır; hemen altında (1.0.37+) ya da işlerden sonra (1.0.36) olabilir, iş ya da not sayılmaz.
      // Başlığın hemen altındaki personel adları (OABKM’deki personel, 1.0.38+ kendiliğinden yazılır) da iş ya da not sayılmaz.
      if (c.sabit1.length && esit(t, c.sabit1)) { cur = { kim: '', satirlar: [], oabkm: true, kisiler: [] }; bolumler.push(cur); oabkm = 'ad'; kuyruk = false; return; }
      if (oabkm) {
        if (c.sabit2.length && esit(t, c.sabit2)) return;
        var kb = kisiBasligi(t, c);
        if (kb) { cur.kisiler.push(kb); return; }
        if (oabkm === 'ad' && /^[A-ZÇĞİÖŞÜÂÎÛ]{3,20}$/.test(xt(t)) && kisiAdayi(t, c)) { cur.kisiler.push(xt(t)); return; }   // bu telefonun listesinde olmayan tek kelimelik ad
        oabkm = 'is'; cur.satirlar.push(t); return;
      }
      var k = kisiBasligi(t, c), bil = false;
      var tasI = c.tasima.length ? tasimaAyir(t, c) : null;
      if (tasI) {
        // 1.0.55+: taşıyan personelin altında (bölümün içinde, öncesinde boş satır yok; elle yazılmışsa adın hemen altında boş satır
        // olabilir); ardındaki ad(lar) diğer bölge personeli. Eski biçim (en altta, kişi parantez içinde) değişmeden okunur.
        if (cur && cur.kim && !cur.notlar && !kuyruk && tasI.paren == null && (!s.bos || !(cur.satirlar.length || cur.tas))) {
          tasI.kim = cur.kim; tasI.bilinmeyen = !!cur.bilinmeyen; tasI.bolgePers = tasI.rest; tasI.grupta = true; cur.tas = (cur.tas || 0) + 1;
          tasima.push(tasI); return;
        }
        tasima.push(tasI); kuyruk = true; return;
      }
      if (c.kargo.some(function (g) { return norm(t) === g; })) { kuyruk = true; return; }
      if (kuyruk) return;
      // bu telefonun personel listesinde olmayan kişi: grup başı (boş satırdan sonra ya da ilk satır), kısa büyük harfli ad
      if (k === null && (i === 0 || s.bos) && kisiAdayi(t, c)) { k = xt(t).toLocaleUpperCase('tr-TR'); bil = true; }
      if (k !== null) { cur = { kim: k, satirlar: [], bilinmeyen: bil }; bolumler.push(cur); return; }
      if (notlarMi(t)) { cur = { kim: null, notlar: true, satirlar: [] }; bolumler.push(cur); return; }
      if (!cur) { serbest.push(t); return; }
      cur.satirlar.push(t);
    });
    if (serbest.length) bolumler.unshift({ kim: null, notlar: true, satirlar: serbest, serbest: true });
    return { tarih: tarih ? tarih.s : null, gunUyumsuz: !!(tarih && tarih.uyumsuz), bolumler: bolumler, tasima: tasima, baslik: bas >= 0, son: son >= 0 };
  };
  // "HASTANE-AVRUPA ÜRÜN TAŞIMA (PERSONEL)" → { onEk, kim } · "… ÜRÜN TAŞIMA AD SOYAD" → { onEk, bolgePers }
  // rest: ifadeden sonraki yazı (parantez dahil), paren: sondaki parantezin içi
  function tasimaAyir(t, c) {
    var n = norm(t), toks = n.split(' ');
    for (var i = 0; i < c.tasima.length; i++) {
      var ph = c.tasima[i].split(' '), m = ph.length;
      for (var a = 1; a + m <= toks.length; a++) {
        var ok = true;
        for (var q = 0; q < m && ok; q++) ok = kelimeEs(toks[a + q], ph[q]);
        if (!ok) continue;
        // ön ek: ifadeden önceki kısım, özgün yazımıyla
        var onEk = xt(S(t).slice(0, konum(t, toks.slice(0, a).join(' ').length)).replace(/\s*$/, ''));
        if (!/-/.test(onEk)) return null;
        var rest = xt(S(t).slice(konum(t, toks.slice(0, a + m).join(' ').length)));
        var pm = rest ? /\(([^()]*)\)?\s*$/.exec(rest) : null, paren = pm ? xt(pm[1]) : null, mid = pm ? xt(rest.slice(0, pm.index)) : rest;
        var kim = '', bil = false, bp = '';
        if (paren != null) { var kk = kisiBasligi(paren, c); kim = kk === null ? paren : kk; bil = kk === null && !!kim; bp = mid; }
        else if (mid) { var k2 = kisiBasligi(mid, c); if (k2 !== null) kim = k2; else bp = mid; }
        return { onEk: onEk, kim: kim, t: t, bilinmeyen: bil, bolgePers: bp, rest: mid, paren: paren };
      }
    }
    return null;
  }

  /* ---------------- bu telefonun görevleriyle eşleştirme ---------------- */
  // Kimlik puanı (0–1). Kodlar tam tutarsa güçlü; tek harf farkı tek başına yetmez
  // (sıralı kodlar birbirine çok benzer: KK90001P / KK90007P).
  function kimlik(sat, d) {
    var hk = 0, dn = 0, ns = 0;
    if (sat.kod && d.hk) { var a = gevsek(d.hk), b = gevsek(sat.kod.hk); hk = a === b ? 0.6 : a.length >= 6 && lev(a, b, 1) <= 1 ? 0.2 : 0; }
    if (sat.kod && d.dno) { var p = gevsek(d.dno), q = gevsek(sat.kod.dno); dn = p === q ? 0.6 : p.length >= 10 && lev(p, q, 2) <= 2 ? 0.2 : 0; }
    var ad = norm(d.ad).split(' ').filter(Boolean);
    if (ad.length) {
      var n = 0;
      ad.forEach(function (w) { if (sat.toks.some(function (t) { return kelimeEs(t, w); })) n++; });
      ns = 0.7 * n / ad.length;
    }
    return Math.min(1, hk + dn + ns);
  }
  PA._kimlik = function (t, d) { return kimlik({ kod: kodOku(t), toks: norm(t).split(' ') }, d); };
  var SLOT_TUR = { SK: [1], ASI: [2, 3, 4, 5], ASI_S: [2, 3, 4, 5], ASI_SA: [2, 3, 4, 5], ASI_A: [9, 10, 11, 12], ASI_T: [2, 3, 4, 5, 9, 10, 11, 12], TOP: [6], YAT: [8] };
  var TUR_AD = { 1: 'Sağlık kontrolü', 6: 'Toplama', 7: 'Ürün taşıma', 8: 'Hastane yatış' };
  function slotAd(x, t) {
    var dis = DT.asiDisMi(x, t.slot) ? ' · şehir dışı (aşı takip)' : '';
    if (t.slot >= 2 && t.slot <= 5) return 'Aşı ' + (t.slot - 1) + '. gün' + (x.sabahAksam ? ' · sabah' : '') + dis;
    if (t.slot >= 9) return 'Aşı ' + (t.slot - 8) + '. gün · akşam' + dis;
    if (t.slot === 6 && x.kem) return 'Kemik iliği toplama';
    if (t.slot === 6 && x.dliY) return 'DLİ toplama';
    return TUR_AD[t.slot] || 'Görev';
  }
  // ekli satırın (ek görev) işlemi: donör satırının hastane adından ya da kapanan parantezden sonrası
  function ekIslem(t, x, L) {
    var hp = norm(DT.hospProg(L, x.d.hastane)), n = norm(t);
    if (hp) { var i = n.lastIndexOf(hp); if (i >= 0) return xt(S(t).slice(konum(t, i + hp.length))); }
    var k = S(t).lastIndexOf(')');
    return k >= 0 ? xt(S(t).slice(k + 1)) : '';
  }
  // norm() metnindeki konumu özgün metindeki konuma çevir (harf/rakam sayısına göre)
  function konum(t, ni) {
    var hedef = norm(t).slice(0, ni).replace(/ /g, '').length, say = 0, s = S(t);
    for (var i = 0; i < s.length; i++) {
      if (say >= hedef) return i;
      if (/[A-Za-z0-9ÇĞİÖŞÜçğıöşüÂÎÛâîû]/.test(s[i])) say++;
    }
    return s.length;
  }
  function benzerNot(a, b) { var x = key(a), y = key(b); return x === y || (Math.min(x.length, y.length) >= 6 && dice(x, y) >= 0.88); }
  function notMetni(a) { return (a.saat ? a.saat + ' ' : '') + xt(a.not); }

  /* öneri: { tarih, atama: [...], ekler: [...], notlar: [...], sil: [...], eslesmeyen: [...], ayni, toplamGorev } */
  PA.oneri = function (state, D, pool, cz, tarih) {
    var L = state.lists, c = PA.ctx(state), ov = state.overrides || {};
    var gunGorev = pool.filter(function (t) { return t.date === tarih; });
    var kullanildi = {}, atama = [], ekler = [], notlar = [], eslesmeyen = [], ayniSay = 0;
    var asiDis = [], takipSonra = [];   // şehir dışında aşı: bu telefonda işaretlenecek donörler; akşamı sonra bakılacak satırlar
    var bolgePers = [];   // ürün taşımada diğer bölge personeli: bu telefondakinden farklıysa
    var sabahYeni = {};   // donör|gün → sabah aşısının yeni kişisi (akşam kendiliğinden ona uyar)
    var hkDonor = {};
    D.forEach(function (x) { var k = gevsek(x.d.hk); if (k && !(k in hkDonor)) hkDonor[k] = x; });
    var donorBul = function (sat) {   // gün görevi olmayan donör (ek görev / ek konsültasyon için)
      if (sat.kod) { var x = hkDonor[gevsek(sat.kod.hk)]; if (x) return x; }
      var best = null, bs = 0;
      D.forEach(function (x) { if (x.stopped) return; var s = kimlik(sat, x.d); if (s > bs) { bs = s; best = x; } });
      return bs >= 0.8 ? best : null;
    };
    var ekle = function (x, t, yeni, satir) {
      var k = t.i + '|' + t.slot;
      if (kullanildi[k]) return false;
      kullanildi[k] = true;
      var eski = S(x.pers[t.slot]);
      var r = { id: 'g' + k, x: x, t: t, slot: t.slot, key: x.d.id + '|' + t.slot, eski: eski, yeni: yeni, satir: satir, ad: x.d.ad, islem: t.slot === 7 ? 'Ürün taşıma · ' + t.islem : slotAd(x, t) };
      if (t.slot >= 2 && t.slot <= 5) sabahYeni[t.i + '|' + t.date] = yeni;
      if (eski === yeni) { ayniSay++; r.ayni = true; }
      atama.push(r);
      return true;
    };
    // listede olmayan kişiye giden satırlar işaretlenir (varsayılan seçilmez)
    var isaretle = function (bil, fn) {
      var n0 = [atama.length, ekler.length, notlar.length, eslesmeyen.length];
      fn();
      if (bil) [atama, ekler, notlar, eslesmeyen].forEach(function (A, q) { for (var j = n0[q]; j < A.length; j++) A[j].bilinmeyen = true; });
    };
    cz.bolumler.forEach(function (b) {
      b.satirlar.forEach(function (t) {
        var n0 = notlar.length;
        isaretle(b.bilinmeyen, function () { satirIsle(b, t); });
        if (b.serbest) for (var j = n0; j < notlar.length; j++) notlar[j].belirsiz = true;   // başlıkla ilk kişi arasında: program dışı olabilir
      });
    });
    // “AŞI TAKİP”: şehir dışında aşılanan donörün o günkü şehir dışı dozları (birinci telefonda tek satır).
    // Donör, o gün aşı görevi olan donörler arasından seçilir; bu telefonda şehir dışı işaretliyse o dozlar,
    // değilse sabah dozu (akşam dozu programda ayrı satır yoksa sonra eklenir) ve işaret önerilir.
    function takipSatiri(sat, kim, t) {
      var asiG = gunGorev.filter(function (g) { return g.kind === 'asi' && !kullanildi[g.i + '|' + g.slot]; });
      var gor = {}, best = null, bs = 0, ikinci = 0;
      asiG.forEach(function (g) {
        if (gor[g.i]) return; gor[g.i] = true;
        var s = kimlik(sat, D[g.i].d);
        if (s > bs) { ikinci = bs; bs = s; best = g.i; } else if (s > ikinci) ikinci = s;
      });
      if (best == null || bs < 0.6 || (ikinci === bs && bs < 0.95)) return false;
      var x = D[best], tg = asiG.filter(function (g) { return g.i === best; });
      var dis = tg.filter(function (g) { return DT.asiDisMi(x, g.slot); });
      var sec = dis.length ? dis : [tg.filter(function (g) { return g.slot <= 5; })[0] || tg[0]];
      sec.forEach(function (g) { if (ekle(x, g, kim, t)) atama[atama.length - 1].takip = true; });
      if (!dis.length) takipSonra.push({ x: x, t: sec[0], kim: kim, satir: t });
      if (!x.asiDisVar && !asiDis.some(function (a) { return a.x === x; })) {
        asiDis.push({ id: 'ad' + x.d.id, x: x, ad: x.d.ad, islem: 'Aşı yeri', eski: DT.ilDe(), yeni: 'Şehir dışında (aşı takip)', satir: t });
      }
      return true;
    }
    function satirIsle(b, t) {
      (function () {
        var kim = b.notlar ? '' : b.kim;
        var sat = { t: t, kod: kodOku(t), toks: norm(t).split(' ').filter(Boolean) };
        var it = b.notlar ? null : islemTuru(t, c), donorlu = donorSatiriMi(t);
        if (!b.notlar && it && it.tur === 'ASI_T' && takipSatiri(sat, kim, t)) return;
        if (!b.notlar && it && SLOT_TUR[it.tur]) {
          var aday = gunGorev.filter(function (g) { return g.slot !== 7 && SLOT_TUR[it.tur].indexOf(g.slot) >= 0 && !kullanildi[g.i + '|' + g.slot]; });
          var best = null, bs = 0, ikinci = 0;
          aday.forEach(function (g) { var s = kimlik(sat, D[g.i].d); if (s > bs) { ikinci = bs; bs = s; best = g; } else if (s > ikinci) ikinci = s; });
          if (best && bs >= 0.6 && !(ikinci === bs && bs < 0.95)) {
            ekle(D[best.i], best, kim, t);
            if (it.tur === 'ASI_SA') {   // hafta sonu tek satır: akşam aşısı da aynı kişiye
              var ak = gunGorev.filter(function (g) { return g.i === best.i && g.slot === best.slot + 7; })[0];
              if (ak) ekle(D[ak.i], ak, kim, t);
            }
            return;
          }
          if (donorlu) {
            var dx = donorBul(sat);
            eslesmeyen.push({ satir: t, kim: kim, neden: dx ? 'Bu telefonda ' + dx.d.ad + ' için bu günde bu görev yok' : 'Donör bu telefonda bulunamadı', id: 'u' + eslesmeyen.length });
            return;
          }
        }
        if (!b.notlar && it && it.tur === 'EKK') {
          var dk = donorBul(sat);
          if (dk) {
            var hk = DT.xtrim(dk.d.hk), kons = (state.ekKons || []).filter(function (e) { return e.tarih === tarih && gevsek(e.hastaKodu) === gevsek(hk); });
            var kb = kons.filter(function (e) { return !it.bolum || benzerNot(e.bolum, it.bolum); })[0] || kons[0];
            if (kb) {
              var ek = DT.konsPersonel(D, kb), yeniK = kim;
              // personeli boş ek konsültasyon sağlık kontrolüne bakana gider: o kişi zaten yeni kişiyse değişiklik gerekmez
              var skYeni = atama.filter(function (a) { return a.x === dk && a.slot === 1; })[0];
              var olacak = S(kb.personel) ? S(kb.personel) : skYeni ? skYeni.yeni : ek;
              ekler.push({ id: 'k' + kb.id, tur: 'kons', kayit: kb, ad: dk.d.ad, islem: 'Ek konsültasyon' + (kb.bolum ? ' · ' + kb.bolum : ''), eski: ek, yeni: yeniK, ayni: olacak === yeniK, satir: t });
            } else ekler.push({ id: 'kn' + ekler.length, tur: 'konsYeni', donor: dk, ad: dk.d.ad, islem: 'Ek konsültasyon' + (it.bolum ? ' · ' + it.bolum : ''), bolum: it.bolum, eski: null, yeni: kim, satir: t });
            return;
          }
        }
        if (!b.notlar && donorlu) {
          var de = donorBul(sat);
          if (de) {
            // aynı gün başka (tanınmayan işlemli) bir görevi varsa ve tek ise: okuma hatası, o görev
            var acik = gunGorev.filter(function (g) { return g.i === de.i && g.slot !== 7 && !kullanildi[g.i + '|' + g.slot]; });
            var islemE = ekIslem(t, de, L);
            var ekv = (state.ekGorevler || []).filter(function (e) { return e.tarih === tarih && gevsek(e.hastaKodu) === gevsek(de.d.hk); });
            var eb = ekv.filter(function (e) { return benzerNot(e.islem, islemE); })[0];
            if (eb) { ekler.push({ id: 'e' + eb.id, tur: 'ek', kayit: eb, ad: de.d.ad, islem: S(eb.islem) || 'Ek görev', eski: S(eb.personel), yeni: kim, ayni: S(eb.personel) === kim, satir: t }); return; }
            if (!it && acik.length === 1 && (!islemE || dice(key(islemE), key(DT.islemProg(L, de, acik[0].slot))) >= 0.5)) { ekle(de, acik[0], kim, t); return; }
            if (islemE) { ekler.push({ id: 'en' + ekler.length, tur: 'ekYeni', donor: de, ad: de.d.ad, islem: islemE, eski: null, yeni: kim, satir: t }); return; }
          }
        }
        // not
        notlar.push({ id: 'n' + notlar.length, metin: t, kim: kim || '' });
      })();
    }
    // ürün taşıma
    var tasGorev = gunGorev.filter(function (g) { return g.slot === 7 && !g.yd; });
    cz.tasima.forEach(function (ts) {
      var k = key(ts.onEk), best = null, bs = 0;
      tasGorev.forEach(function (g) { if (kullanildi[g.i + '|7']) return; var s = dice(k, key(g.islem)); if (s > bs) { bs = s; best = g; } });
      if (!best || bs < 0.55) {
        var hs = key(ts.onEk.split('-')[0]), ad = tasGorev.filter(function (g) { return !kullanildi[g.i + '|7'] && key(S(g.islem).split('-')[0]) === hs; });
        if (ad.length === 1) { best = ad[0]; bs = 0.55; }
      }
      isaretle(ts.bilinmeyen, function () {
        if (best && bs >= 0.55) ekle(D[best.i], best, ts.kim, ts.t);
        else eslesmeyen.push({ satir: ts.t, kim: ts.kim, neden: 'Bu telefonda o gün bu ürün taşıma yok', id: 'u' + eslesmeyen.length });
      });
      if (best && bs >= 0.55) {
        // taşıyanın altındaki satır (1.0.55+) diğer bölge personelini her zaman taşır; eski biçimde yalnız yazılıysa
        var xb = D[best.i], esk = DT.bolgePersYazi(xb.d.bolgePers), yen = DT.bolgePersYazi(ts.bolgePers || '');
        if ((yen || ts.grupta) && DT.fold(esk) !== DT.fold(yen)) bolgePers.push({ id: 'bp' + xb.d.id, x: xb, ad: xb.d.ad, islem: 'Ürün taşıma · ' + best.islem, eski: esk, yeni: yen, satir: ts.t });
      }
    });
    // AŞI TAKİP satırının akşam dozu: programda o donörün o gün ayrı akşam satırı yoksa aynı kişiye
    takipSonra.forEach(function (e) {
      if (!e.t || e.t.slot > 5 || !e.x.sabahAksam) return;
      var ak = gunGorev.filter(function (g) { return g.i === e.t.i && g.slot === e.t.slot + 7; })[0];
      if (ak && ekle(e.x, ak, e.kim, e.satir)) atama[atama.length - 1].takip = true;
    });
    // akşam aşısı sabahla aynı kişiye gidiyorsa ayrı atama gerekmez (sabaha uyar)
    atama.forEach(function (a) {
      if (a.slot < 9 || a.ayni || a.takip || DT.asiDisMi(a.x, a.slot) || DT.asiDisMi(a.x, a.slot - 7)) return;
      var sy = sabahYeni[a.t.i + '|' + a.t.date];
      if (sy != null && sy === a.yeni && !Object.prototype.hasOwnProperty.call(ov, a.key)) a.sabahaUyar = true;
    });
    // notlar: bu telefonda o gün zaten olanlar, önceki aktarımdan kalıp artık olmayanlar
    var mevcut = [];
    (state.planNotlar || []).forEach(function (n) { if (n.tarih === tarih) mevcut.push({ tur: 'plan', kayit: n, metin: xt(n.not), kim: S(n.personel) }); });
    (state.ajanda || []).forEach(function (a) { if (a.tarih === tarih && DT.ajandaProgramda(a)) mevcut.push({ tur: 'ajanda', kayit: a, metin: notMetni(a), kim: S(a.personel) }); });
    var eslesti = {};
    notlar.forEach(function (n) {
      var m = null;
      for (var i = 0; i < mevcut.length; i++) if (!eslesti[i] && benzerNot(mevcut[i].metin, n.metin)) { m = i; break; }
      if (m == null) { n.durum = 'yeni'; return; }
      eslesti[m] = true; n.mevcut = mevcut[m];
      n.durum = DT.inPersonel(L, mevcut[m].kim) === DT.inPersonel(L, n.kim) || DT.eqi(mevcut[m].kim, n.kim) ? 'var' : 'kisi';
    });
    var sil = [];
    mevcut.forEach(function (m, i) { if (!eslesti[i] && m.tur === 'plan' && m.kayit.kaynak === 'wa') sil.push({ id: 's' + m.kayit.id, kayit: m.kayit, metin: m.metin, kim: m.kim }); });
    var programdaYok = gunGorev.filter(function (g) { return !(g.slot === 7 && g.yd) && !kullanildi[g.i + '|' + g.slot] && !(g.slot >= 9 && !DT.asiAyri(D[g.i], g.slot) && kullanildi[g.i + '|' + (g.slot - 7)]); })
      .map(function (g) { var x = D[g.i]; return { ad: x.d.ad, islem: g.slot === 7 ? 'Ürün taşıma · ' + g.islem : slotAd(x, g), kim: S(x.pers[g.slot]) }; });
    var bilinmeyen = [];
    [atama, ekler, notlar, eslesmeyen].forEach(function (A) { A.forEach(function (r) { var k = r.yeni != null ? r.yeni : r.kim; if (r.bilinmeyen && k && bilinmeyen.indexOf(k) < 0) bilinmeyen.push(k); }); });
    return { tarih: tarih, atama: atama, ekler: ekler, notlar: notlar, sil: sil, eslesmeyen: eslesmeyen, ayni: ayniSay, programdaYok: programdaYok, gorevSay: gunGorev.length, bilinmeyen: bilinmeyen, asiDis: asiDis, bolgePers: bolgePers };
  };
  // önerideki satırın varsayılan seçimi
  PA.varsayilan = function (tur, r) {
    if (r.bilinmeyen) return false;   // bu telefonun personel listesinde olmayan kişi: kullanıcı bakıp seçsin
    if (r.belirsiz) return false;
    if (tur === 'atama' || tur === 'ek') return !r.ayni;
    if (tur === 'not') return r.durum === 'yeni' || r.durum === 'kisi';
    if (tur === 'sil' || tur === 'asiDis' || tur === 'bolgePers') return true;
    return false;   // eşleşmeyen: isteğe bağlı not
  };
  PA.secili = function (sec, tur, r) { return Object.prototype.hasOwnProperty.call(sec, r.id) ? !!sec[r.id] : PA.varsayilan(tur, r); };
  // seçilenleri uygula → { atama, ek, not, notKisi, sil, geri (önceki hâl) }
  PA.uygula = function (state, o, sec, metinler) {
    sec = sec || {}; metinler = metinler || {};
    var geri = JSON.parse(JSON.stringify({ overrides: state.overrides, planNotlar: state.planNotlar, ekGorevler: state.ekGorevler, ekKons: state.ekKons, ajanda: state.ajanda }));
    var n = { atama: 0, ek: 0, not: 0, notKisi: 0, sil: 0, asiDis: 0, bolgePers: 0 };
    geri.asiDis = [];
    (o.asiDis || []).forEach(function (r) {
      if (!PA.secili(sec, 'asiDis', r) || r.x.d.asiDis) return;
      geri.asiDis.push({ id: r.x.d.id, v: r.x.d.asiDis == null ? null : r.x.d.asiDis });
      r.x.d.asiDis = true; n.asiDis++;
    });
    geri.bolgePers = [];
    (o.bolgePers || []).forEach(function (r) {
      if (!PA.secili(sec, 'bolgePers', r)) return;
      geri.bolgePers.push({ id: r.x.d.id, v: r.x.d.bolgePers == null ? null : r.x.d.bolgePers });
      r.x.d.bolgePers = r.yeni; n.bolgePers++;
    });
    var ov = state.overrides = state.overrides || {};
    o.atama.forEach(function (a) {
      if (a.ayni || !PA.secili(sec, 'atama', a)) return;
      if (a.sabahaUyar) {
        var sabah = o.atama.filter(function (b) { return b.t.i === a.t.i && b.t.date === a.t.date && b.slot >= 2 && b.slot <= 5; })[0];
        if (sabah && (sabah.ayni || PA.secili(sec, 'atama', sabah))) { n.atama++; return; }
      }
      ov[a.key] = a.yeni; n.atama++;
    });
    o.ekler.forEach(function (e) {
      if (e.ayni || !PA.secili(sec, 'ek', e)) return;
      if (e.tur === 'kons' || e.tur === 'ek') e.kayit.personel = e.yeni;
      else if (e.tur === 'konsYeni') state.ekKons.push({ id: DT.uid(), hastaKodu: DT.xtrim(e.donor.d.hk), tarih: o.tarih, bolum: S(e.bolum), personel: e.yeni, kaynak: 'wa' });
      else if (e.tur === 'ekYeni') state.ekGorevler.push({ id: DT.uid(), tarih: o.tarih, personel: e.yeni, hastaKodu: DT.xtrim(e.donor.d.hk), islem: e.islem, kaynak: 'wa' });
      n.ek++;
    });
    var notEkle = function (metin, kim) { state.planNotlar.push({ id: DT.uid(), tarih: o.tarih, not: metin, personel: kim || '', kaynak: 'wa' }); n.not++; };
    o.notlar.forEach(function (r) {
      if (!PA.secili(sec, 'not', r)) return;
      var metin = xt(metinler[r.id] != null ? metinler[r.id] : r.metin);
      if (!metin) return;
      if (r.durum === 'yeni') notEkle(metin, r.kim);
      else if (r.durum === 'kisi') { r.mevcut.kayit.personel = r.kim || ''; n.notKisi++; }
    });
    o.eslesmeyen.forEach(function (r) { if (PA.secili(sec, 'eslesmeyen', r)) notEkle(xt(metinler[r.id] != null ? metinler[r.id] : r.satir), r.kim); });
    var silId = {};
    o.sil.forEach(function (r) { if (PA.secili(sec, 'sil', r)) { silId[r.kayit.id] = true; n.sil++; } });
    if (n.sil) state.planNotlar = state.planNotlar.filter(function (z) { return !silId[z.id]; });
    n.geri = geri;
    return n;
  };
  PA.geriAl = function (state, geri) {
    Object.keys(geri).forEach(function (k) {
      if (k !== 'asiDis' && k !== 'bolgePers') { state[k] = geri[k]; return; }
      (geri[k] || []).forEach(function (e) {
        var d = (state.donors || []).filter(function (z) { return z.id === e.id; })[0];
        if (d) { if (e.v == null) delete d[k]; else d[k] = e.v; }
      });
    });
  };

  /* ---------------- giriş: metin ya da ekran görüntüleri ---------------- */
  PA.programMi = function (metin) { return S(metin).split('\n').some(function (l) { return baslikMi(l); }); };
  PA.ekranProgramMi = function (goruntuler) { return (goruntuler || []).some(function (g) { return (g.satirlar || []).some(function (l) { return baslikMi(l.t); }); }); };
  // kaynak: { metin } ya da { goruntuler } → { coz, satirlar, uyari, ham }
  PA.oku = function (state, kaynak) {
    var c = PA.ctx(state), r;
    if (kaynak.goruntuler) r = PA.ekranSatirlari(kaynak.goruntuler, c);
    else r = { satirlar: PA.metinSatirlari(kaynak.metin), uyari: [], baslik: true, son: true, ham: null };
    var cz = PA.coz(r.satirlar, c), uyari = (r.uyari || []).slice();
    if (!cz.baslik) uyari.push('Programın başlığı (tarih) okunamadı; tarihi aşağıdan seçin');
    if (cz.gunUyumsuz) uyari.push('Başlıktaki tarih ile gün adı uyuşmuyor; tarihi kontrol edin');
    if (!cz.son) uyari.push(r.kisa ? 'Mesaj kısaltılmış görünüyor: WhatsApp’ta “Devamını oku”ya dokunup mesajın tamamının ekran görüntülerini alın'
      : 'Mesajın sonu (İYİ ÇALIŞMALAR) görünmüyor; mesajın tamamının ekran görüntülerini seçtiğinizden emin olun');
    return { coz: cz, satirlar: r.satirlar, uyari: uyari, ham: r.ham };
  };
})();
