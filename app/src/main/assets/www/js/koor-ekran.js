/* Donör Takip – Koordinasyon birimlerinin ekranları (1.0.114): birim masası (bölgedeki bölüm sayfası düzeninde), Ana Sayfa’nın “bugün”
 * bölümü ve ayrıntılı istatistikler (yıl ve ay seçimli grafik ve tablolar).
 * İş mantığı js/koor-is.js (KIS), hesaplar js/koor-ist.js (KI). app.js’in içindeki çizim ve gezinme işlevleri A ile verilir (app.js › KOE).
 *
 * İstatistik sayfaları (/gm/eslesme, /gm/surec, /gm/mali; Genel Müdürlük de aynı sayfaları görür):
 *   sayfanın dönemi  ui.kiS[tur] = { y, m, b }                  yıl, ay, bölge; bütün kartlara uygulanır
 *   kartın seçimi    ui.kiK[tur|kart] = { y, m, o, t, hep }     kartın kendi yılı ve ayı (sayfadan farklıysa), ölçüsü, grafik / tablo, uzun tablo
 * Bir kartın seçimi değişince yalnız o kart yeniden çizilir. Sayfanın dönemi değişince kartların kendi yıl ve ayı sayfaya uyar.
 */
(function (root) {
  'use strict';
  root.KoorEkran = function (A) {
    var DT = root.DT, GM = root.GM, KI = root.KI, KIS = root.KIS, KGR = root.KGR, h = A.h, num = A.num, I = A.I, IK = A.IK, ui = A.ui, E = {};
    var S = function (v) { return v == null ? '' : String(v); }, RP = root.RP;
    var TUR = { eslesme: 'es', surec: 'mih', mali: 'mali' }, YOL = { es: 'eslesme', mih: 'surec', mali: 'mali' }, KTAD = { es: 'Eşleşme', mih: 'Mihmandarlık', mali: 'Mali İşler' };
    E.TUR = TUR;

    /* ================= seçimler ================= */
    function sayfaSec(tur) {
      if (!ui.kiS) ui.kiS = {};
      if (!ui.kiS[tur]) ui.kiS[tur] = { y: KI.varsayilanYil(A.depo(), tur, A.bugun()), m: 0, b: '' };
      return ui.kiS[tur];
    }
    function kartSec(tur, k) { if (!ui.kiK) ui.kiK = {}; var a = tur + '|' + k; return ui.kiK[a] || (ui.kiK[a] = {}); }
    // kartın geçerli dönemi: kendi seçimi, yoksa açılış dönemi (plan kartları), yoksa sayfanınki
    function kartDonem(tur, c) { var s = sayfaSec(tur), k = kartSec(tur, c.k), t = c.bas || s; return { y: k.y != null ? k.y : t.y, m: k.m != null ? k.m : t.m, kendi: k.y != null || k.m != null }; }
    var secenek = function (v, ad, sec) { return '<option value="' + h(v) + '"' + (String(v) === String(sec) ? ' selected' : '') + '>' + h(ad) + '</option>'; };
    function yilSec(L, sec, attr, ad) { L = L.slice(); if (+sec && L.indexOf(+sec) < 0) L.push(+sec); L.sort(function (a, b) { return b - a; }); return '<select class="inp kis" ' + attr + ' aria-label="Yıl' + (ad ? ' · ' + h(ad) : '') + '">' + secenek(0, 'Bütün yıllar', +sec || 0) + L.map(function (y) { return secenek(y, y, sec); }).join('') + '</select>'; }
    function aySec(sec, attr, ad) { return '<select class="inp kis" ' + attr + ' aria-label="Ay' + (ad ? ' · ' + h(ad) : '') + '">' + secenek(0, 'Bütün aylar', +sec || 0) + DT.AYLAR.map(function (a, i) { return secenek(i + 1, a, sec); }).join('') + '</select>'; }
    E.yilSec = yilSec; E.aySec = aySec;

    /* ================= grafik ve tablo ================= */
    var FMT = { int: function (v) { return num(Math.round(v)); }, dec1: function (v) { return (Math.round(v * 10) / 10).toLocaleString('tr-TR'); }, tl0: function (v) { return A.tl(v, 0); }, tl: function (v) { return A.tl(v, 2); }, pct: function (v) { return v == null ? '–' : '%' + (Math.round(v * 1000) / 10).toLocaleString('tr-TR'); } };
    var EKSEN = { int: null, dec1: FMT.dec1, tl0: A.kisaTL, tl: A.kisaTL, pct: function (v) { return '%' + Math.round(v * 100); } };
    var hucre = function (v, f) { return f === 'pct' ? FMT.pct(v) : f === 'tlz' ? (v ? RP.fmt(v, 'tl0') : '–') : f === 'tl' && Math.abs(v) >= 1e5 ? RP.fmt(v, 'tl0') : RP.fmt(v, f); };   // ekranda büyük tutarın kuruşu yazılmaz; PDF ve Excel’de tamdır
    function ciz(g) {
      var f = FMT[g.f] || FMT.int, renk = g.se && g.se.map(function (s) { return s.r; }), ad = g.se && g.se.map(function (s) { return s.ad; }), op = { full: true, tip: f, uzun: g.uzun };
      if (EKSEN[g.f]) op.fmt = EKSEN[g.f];
      if (g.tip === 'cizgi') return A.cizgiGrafik(g.et, g.se.map(function (s) { return s.v; }), renk, ad, op);
      if (g.tip === 'sutun' || g.tip === 'yigin') { if (g.tip === 'yigin') op.stack = true; if (g.f === 'tl0' || g.f === 'tl') op.tam = true; return A.barChart(g.et, g.se.map(function (s) { return s.v; }), renk, ad, op); }
      if (g.tip === 'yatay') { var L = g.rows.filter(function (r) { return r[1] > 0; }); return L.length ? A.barChart(L.map(function (r) { return r[0]; }), [L.map(function (r) { return r[1]; })], [g.r], ['Değer'], { cr: L.map(function () { return g.r; }), full: true, tip: f }) : ''; }
      if (g.tip === 'pay') return A.pay(g.rows, f, FMT.pct);
      if (g.tip === 'halka') return KGR.halka(g, f, FMT.pct);
      if (g.tip === 'parcali') return KGR.parcali(g, f, FMT.pct);
      if (g.tip === 'oran') return KGR.oran(g, FMT.pct);
      if (g.tip === 'takvim') return KGR.takvim(g);
      if (g.tip === 'huni') return A.huni(g.rows, FMT.pct);
      if (g.tip === 'bolge') return A.yigin(g.rows.map(function (r) { return { kod: GM.BOLGE[r.q].kod, ad: r.ad, v: r.v }; }), ad, renk, f);
      if (g.tip === 'ilerle') return g.rows.map(function (r) { var ff = FMT[r[4] || g.f]; return A.ilerle(r[1], r[2], r[3], r[0], ff(r[1]) + ' / ' + ff(r[2]) + ' · ' + FMT.pct(r[2] ? r[1] / r[2] : null)); }).join('');
      return '';
    }
    var ISI = ['#F3F7FF', '#DCE8FF', '#BCD2FF', '#98B9FA', '#739FF3'], SATIR = 31;
    // değerin sıra dilimi (beşte birlik): koyu = yüksek
    function tonla(V) { V = V.filter(function (x) { return typeof x === 'number' && x > 0; }).sort(function (a, b) { return a - b; }); return function (x) { if (typeof x !== 'number' || !(x > 0) || V.length < 3) return ''; var a = 0, b = V.length; while (a < b) { var o = (a + b) >> 1; if (V[o] < x) a = o + 1; else b = o; } return ISI[Math.min(4, Math.floor(a / V.length * 5))]; }; }
    function tabloHtml(t, tur, c, hep, secB) {
      var sayi = t.cols.map(function (x) { return x.f && x.f !== 'txt'; }), ton = null, i;
      if (t.isi === 'sutun') { ton = t.cols.map(function (x, j) { return sayi[j] ? tonla(t.rows.map(function (r) { return r[j]; })) : null; }); }
      else if (t.isi) { var V = []; t.rows.forEach(function (r) { for (i = t.isi[0]; i < t.isi[0] + t.isi[1]; i++) V.push(r[i]); }); var tn = tonla(V); ton = t.cols.map(function (x, j) { return j >= t.isi[0] && j < t.isi[0] + t.isi[1] ? tn : null; }); }
      var goster = hep || t.rows.length <= SATIR + 4 ? t.rows : t.rows.slice(0, SATIR);
      return (t.ad ? '<div class="lbl kita">' + h(t.ad) + '</div>' : '') + '<div class="tscroll"><table class="t kitb"><thead><tr>' + t.cols.map(function (x, j) { return '<th' + (sayi[j] ? '' : ' class="l"') + '>' + h(x.t) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        goster.map(function (r, q) {
          var kod = t.kod ? t.kod[q] : -1, bag = kod >= 0 && kod < 18;
          return '<tr class="' + (bag ? 'tik' : '') + (kod >= 0 && String(kod) === String(secB) ? ' sec' : '') + '"' + (bag ? ' data-act="goto" data-h="/gm/bolge/' + GM.BOLGE[kod].kod + '"' : '') + '>' +
            r.map(function (v, j) { var bg = ton && ton[j] ? ton[j](v) : ''; return '<td class="' + (sayi[j] ? '' : 'l') + '"' + (bg ? ' style="background:' + bg + '"' : '') + '>' + h(hucre(v, t.cols[j].f)) + '</td>'; }).join('') + '</tr>';
        }).join('') + '</tbody>' + (t.tot ? '<tfoot><tr class="tot">' + t.tot.map(function (v, j) { return '<td class="' + (sayi[j] ? '' : 'l') + '">' + h(hucre(v, t.cols[j].f)) + '</td>'; }).join('') + '</tr></tfoot>' : '') + '</table></div>' +
        (goster.length < t.rows.length ? '<button class="btn sm kihep" data-act="kiHep" data-t="' + tur + '" data-k="' + c.k + '">Tümünü göster (' + num(t.rows.length) + ')</button>' : '');
    }
    function kpiHtml(r) {
      return '<div class="kikp">' + r.kpi.map(function (z) {
        var f = z.f === 'gun' ? function (v) { return FMT.dec1(v) + ' gün'; } : z.f === 'tl0' ? A.gmTL : FMT[z.f], fk = '';
        if (z.p != null && z.v != null && z.p) {
          var d = z.f === 'pct' ? z.v - z.p : (z.v - z.p) / Math.abs(z.p), yk = d > 0.0005, ds = d < -0.0005, cl = (!yk && !ds) || !z.y ? 'n' : (yk ? z.y > 0 : z.y < 0) ? 'i' : 'k';
          fk = '<span class="gmd ' + cl + '" title="' + h('Önceki: ' + f(z.p)) + '">' + (!yk && !ds ? 'değişmedi' : (yk ? '▲ ' : '▼ ') + (z.f === 'pct' ? FMT.dec1(Math.abs(d) * 100) + ' puan' : FMT.pct(Math.abs(d)))) + '</span>';
        }
        return '<div><span class="l">' + h(z.l) + '</span><b>' + h(z.v == null ? '–' : f(z.v)) + '</b>' + (fk || z.alt ? '<span class="a">' + fk + (z.alt ? '<em>' + h(z.alt) + '</em>' : '') + '</span>' : '') + '</div>';
      }).join('') + '</div>';
    }

    /* ================= istatistik kartı ================= */
    function kartIc(tur, c) {
      var s = sayfaSec(tur), k = kartSec(tur, c.k), d = kartDonem(tur, c), r, T = A.T(tur), at = 'data-t="' + tur + '" data-k="' + c.k + '"';
      try { r = KI.hesapla(A.depo(), tur, c, { y: d.y, m: d.m, b: s.b, olcu: k.o, T: T }, A.bugun()); } catch (e) { console.error(e); return '<h2>' + h(c.ad) + '</h2><div class="small muted">Hesaplanamadı: ' + h(e.message) + '</div>'; }
      var iki = !r.bos && !r.kpi && r.g.length && r.t.length, tab = iki ? (k.t != null ? k.t === 't' : !!c.tabloAc) : !r.g.length;
      var farkli = d.kendi && !(String(d.y) === String((c.bas || s).y) && String(d.m) === String((c.bas || s).m));
      var o = '<div class="kibas"><h2>' + h(c.ad) + '</h2>' + (iki ? '<div class="kigt" role="group" aria-label="Görünüm">' + [['g', I.chart, 'Grafik'], ['t', IK.list, 'Tablo']].map(function (z) { var on = (z[0] === 't') === tab; return '<button class="' + (on ? 'on' : '') + '" data-act="kiGor" ' + at + ' data-v="' + z[0] + '" aria-pressed="' + on + '" aria-label="' + z[2] + ' · ' + h(c.ad) + '">' + z[1] + '<span>' + z[2] + '</span></button>'; }).join('') + '</div>' : '') + '</div>' +
        '<div class="kisec">' + yilSec(KI.yillar(A.depo(), tur, A.bugun()), d.y, 'data-ki="y" ' + at, c.ad) + aySec(d.m, 'data-ki="m" ' + at, c.ad) +
        (r.olculer && r.olculer.length ? '<select class="inp kis gen" data-ki="o" ' + at + ' aria-label="' + (c.olcuAd || 'Ölçü') + ' · ' + h(c.ad) + '">' + r.olculer.map(function (z) { return secenek(z[0], z[1], r.olcu); }).join('') + '</select>' : '') +
        (farkli ? '<button class="btn sm kiesit" data-act="kiEsit" ' + at + ' aria-label="' + h(c.ad) + ' · sayfanın dönemine dön">' + IK.yenile + '<span>' + (c.bas ? 'Bütün tarihler' : 'Sayfanın dönemi') + '</span></button>' : '') + '</div>';
      if (r.bos) return o + '<div class="kibos">' + h(r.not || r.P.ad + ' için kayıt yok.') + '</div>';
      if (r.kpi) o += kpiHtml(r) + (r.onc && r.kpi.some(function (z) { return z.p; }) ? '<div class="note">Oklar ' + h(r.onc.kisa) + ' değişimi gösterir.</div>' : '');
      else o += tab ? r.t.map(function (t) { return tabloHtml(t, tur, c, k.hep, s.b); }).join('') : r.g.map(ciz).join('');
      return o + (r.not ? '<div class="note">' + h(r.not) + (c.tumBolge && s.b !== '' && s.b != null ? ' Bu kart bütün bölgeleri gösterir.' : '') + '</div>' : c.tumBolge && s.b !== '' && s.b != null ? '<div class="note">Bu kart bütün bölgeleri gösterir.</div>' : '');
    }
    var kartHtml = function (tur, c) { return '<section class="card pad kik' + (c.tam ? ' tam' : '') + '" id="kik-' + tur + '-' + c.k + '">' + kartIc(tur, c) + '</section>'; };
    function kartYenile(tur, k) {
      var el = document.getElementById('kik-' + tur + '-' + k), c = KI.kartBul(tur, k); if (!el || !c) return;
      var od = document.activeElement, sec = od && el.contains(od) ? (od.dataset.ki ? '[data-ki="' + od.dataset.ki + '"]' : od.dataset.act ? '[data-act="' + od.dataset.act + '"]' + (od.dataset.v ? '[data-v="' + od.dataset.v + '"]' : '') : '') : '';
      el.innerHTML = kartIc(tur, c); A.olcekle(); if (sec) { var y = el.querySelector(sec); if (y) y.focus({ preventScroll: true }); }
    }

    /* ================= istatistik sayfası ================= */
    /** dönem çubuğu (sayfanın yılı, ayı, bölgesi; oklar bir önceki / sonraki aya ya da yıla) */
    function cubuk(tur) {
      var s = sayfaSec(tur), L = KI.yillar(A.depo(), tur, A.bugun()), P = KI.donem(s.y, s.m), at = 'data-t="' + tur + '"', ok = function (v, ik, ad) { return '<button class="btn sm kiok" data-act="kiAdim" ' + at + ' data-v="' + v + '" aria-label="' + ad + '"' + (s.y ? '' : ' disabled') + '>' + ik + '</button>'; };
      return '<div class="card kicub"><div class="kidon">' + ok(-1, I.left, s.m ? 'Önceki ay' : 'Önceki yıl') + yilSec(L, s.y, 'data-ki="sy" ' + at, 'sayfa') + aySec(s.m, 'data-ki="sm" ' + at, 'sayfa') + ok(1, I.right, s.m ? 'Sonraki ay' : 'Sonraki yıl') + '</div>' +
        '<select class="inp kis kib" data-ki="sb" ' + at + ' aria-label="Bölge · sayfa">' + secenek('', 'Türkiye · 18 bölge', s.b) + GM.BOLGE.slice(0, 18).map(function (b) { return secenek(b.i, b.ad, s.b); }).join('') + secenek(GM.B_GM, GM.BOLGE[GM.B_GM].tam, s.b) + secenek(GM.B_DIGER, GM.BOLGE[GM.B_DIGER].tam, s.b) + '</select>' +
        '<div class="kiad"><b>' + h(P.ad) + '</b> · ' + h(s.b === '' || s.b == null ? '18 bölge' : GM.BOLGE[+s.b].ad) + '<span>Her kartın yılını ve ayını kendi üstünden de değiştirebilirsiniz.</span></div></div>';
    }
    E.istatistik = function (sub, grup) {
      var tur = TUR[sub], GR = KI.GRUP[tur], g = GR.filter(function (z) { return z[0] === (grup || ''); })[0] || GR[0], D = A.depo(); if (!D[tur]) return null;
      var T = A.T(tur), html = cubuk(tur) + '<div class="seg sub kigr">' + GR.map(function (z) { return '<button class="' + (z === g ? 'on' : '') + '" data-act="goto" data-h="/gm/' + sub + (z[0] ? '/' + z[0] : '') + '" data-replace="1">' + h(z[1]) + '</button>'; }).join('') + '</div>';
      if (!g[0]) { var s = sayfaSec(tur), B = []; try { B = KI.bulgular(D, tur, s, A.bugun()); } catch (e) { console.error(e); } if (B.length) html += '<div class="card pad kibul"><h2>Öne çıkanlar</h2><ul>' + B.map(function (z) { return '<li class="' + z.k + '">' + h(z.t) + '</li>'; }).join('') + '</ul></div>'; }
      html += '<div class="gmgrid kigrid">' + KI.kartlar(tur, g[0], T).map(function (c) { return kartHtml(tur, c); }).join('') + '</div>' +
        '<div class="btns rpgo"><button class="btn pri" data-act="kiRapor" data-t="' + tur + '" data-g="' + g[0] + '" data-v="pdf">' + I.doc + 'PDF rapor</button><button class="btn xls" data-act="kiRapor" data-t="' + tur + '" data-g="' + g[0] + '" data-v="xlsx">' + I.down + 'Excel rapor</button></div>';
      return html;
    };
    function raporUret(tur, grup, bicim) {
      var s = sayfaSec(tur), kr = {}; KI.KART[tur].forEach(function (c) { var k = kartSec(tur, c.k); kr[c.k] = { y: k.y, m: k.m, olcu: k.o }; });
      A.rpUret(bicim, function () { return KI.rapor(A.depo(), tur, { y: s.y, m: s.m, b: s.b, T: A.T(tur), kart: kr, grup: grup, kurum: 'KAN HİZMETLERİ GENEL MÜDÜRLÜĞÜ', kurumKisa: 'Genel Müdürlük ·', kaynak: GM.AD[tur] + ' (' + A.zaman(A.depo()[tur].zaman) + ')' }, A.bugun()); });
    }

    /* ================= birim masası ================= */
    var kutuHtml = function (tur, z) { return '<button class="tile' + (z.ton ? ' ' + z.ton : '') + '" data-act="' + (z.act || 'kisAc') + '" data-t="' + tur + '" data-v="' + (z.v || 'kutu:' + z.k) + '"><div class="n">' + h(z.n) + '</div><div class="l">' + h(z.l) + '</div><div class="s">' + h(z.s) + '</div></button>'; };
    function secenekler(tur) { return { iz: A.izinOzet(), izL: tur === 'es' ? A.izinBekleyen() : null, B: A.butce(), tl: A.gmTL }; }
    E.kutular = function (tur) { var T = A.T(tur); return T ? '<div class="tiles kisk">' + KIS.kutular(tur, T, A.bugun(), secenekler(tur)).map(function (z) { return kutuHtml(tur, z); }).join('') + '</div>' : ''; };
    // hızlı işlemler: bölgedeki “Yeni donör ekle · Yarının programı” sırası
    E.islemler = function (tur) {
      var T = A.T(tur), kap = T ? '' : ' disabled';
      if (tur === 'es') return '<div class="actions"><button class="btn newdonor" data-act="goto" data-h="/kt/es/kayit/yeni"' + kap + '>' + I.plus + 'Yeni eşleşme</button><button class="btn pri" data-act="kisIzin">' + I.mail + 'İzin yazısı kaydet</button></div>';
      if (tur === 'mih') return '<div class="actions"><button class="btn newdonor" data-act="goto" data-h="/kt/mih/kayit/yeni"' + kap + '>' + I.plus + 'Yeni iş emri</button><button class="btn wa" data-act="kisProgram" data-v="yarin"' + kap + '>' + I.wa + 'Yarının programı</button></div>';
      return '<div class="actions"><button class="btn newdonor" data-act="goto" data-h="/kt/mali/kayit/yeni"' + kap + '>' + I.plus + 'Yeni gider</button><button class="btn wa" data-act="kfAyPaylas"' + kap + '>' + I.share + 'Ay özetini paylaş</button></div>';
    };
    var isKart = function (p) {   // [yol, simge, ad, açıklama, sayı, dikkat, renk, ui]
      return '<button class="gcard" style="' + A.renkStil(p[6]) + '" data-act="' + (p[7] ? 'kisYol' : 'goto') + '" data-h="' + p[0] + '"' + (p[7] ? ' data-ui0="' + h(JSON.stringify(p[7])) + '"' : '') + '><span class="wm" aria-hidden="true">' + p[1] + '</span><span class="ai">' + (A.mine ? A.mine(p[1]) : p[1]) + '</span>' + (p[4] != null && p[4] !== '' ? '<span class="cn' + (p[5] ? ' uy' : '') + '">' + h(p[4]) + '</span>' : '') + '<span class="ct">' + h(p[2]) + '</span><span class="cs">' + h(p[3]) + '</span></button>';
    };
    // birimin sayfaları iş sırasıyla iki başlıkta: önce günlük iş, sonra kayıt ve denetim
    function isler(tur) {
      var T = A.T(tur), t = A.bugun(), r = A.renk, n = function (v) { return v == null ? '' : num(v); }, kn = T ? KIS.kontrolSay(tur, T, t) : null, X = null;
      if (tur === 'es') {
        var o = T ? root.KE.ozet(T, t) : null, iz = A.izinOzet();
        // donör ve hasta kartlarının düğmesi burada yoktur: kartlar tek yerdedir (Ana Sayfa › Donör Kayıt ve Arşiv, 1.0.107)
        X = [['Günlük iş', [['/kt/es/bekleyen', I.clock, 'Bekleyen Eşleşmeler', 'Numune ve DTL teslimi; bölgeye hatırlatma', o && n(o.bek), false, '#99500F', { keBkMin: '', keBkGrup: '', keBkBolge: '' }], ['/kt/es/izin', I.mail, 'İzin Yazıları', 'Bakanlıktan gelen yazının bölgeye gönderimi', iz && n(iz.bekleyen), !!(iz && iz.bekleyen), '#2A5D9A'],
          ['/kt/es/devam', IK.ban, 'Devam Etmeyenler', 'Vazgeçme, sistem inaktivasyonu ve nedenleri', o && 'bu yıl ' + n(o.devamBuYil), false, '#6E2A63'], ['/kt/es/donorler', A.IKO.link, 'Çok Eşleşmeli Bağışçılar', 'Birden çok hastayla eşleşenler', '', false, '#0B6B74', { keKrtF_donor: 'cok', keKrtAra_donor: '' }]]],
          ['Kayıt ve denetim', [['/kt/es/kayitlar', IK.list, 'Eşleşme Kayıtları', 'Türkiye tablosu: ara, düzenle, ekle', T && n(T.n), false, r.es], ['/kt/es/kontrol', IK.shield, 'Veri Kontrolü', 'Eksik, tutarsız ya da çift kayıtlar', kn == null ? '' : kn ? n(kn) + ' kayıt' : 'temiz', !!kn, '#1C5E3B'], ['/kt/es/dosya', I.doc, 'Excel Dosyası', 'Tabloyu al, değişiklikleri Excel’e yaz', '', false, '#475467']]]]
          .concat(A.kriterVar && A.kriterVar() ? [['Kaynak belge', [['/kt/es/kriter', I.search, 'TÜRKÖK Bağışçı Kabul ve Ret Kriterleri', 'Yüklediğiniz belgede arayın: hastalık, ilaç ya da durum', '', false, '#4B3A86']]]] : []);
      } else if (tur === 'mih') {
        var m = T ? root.KM.ozet(T, t) : null, ps = T ? KIS.personelsiz(T, t) : 0;
        X = [['Günlük iş', [['/kt/mih/surec', IK.list, 'Süreçteki İşler', 'Sıradaki adıma göre: SK, uygunluk, toplama', m && n(m.surec), false, '#0B6B74', { kmGrup: '', kmBolge: '' }], ['/kt/mih/takip', I.cal, 'Takip', 'Haftanın işleri ve aylık takvim', m && 'bu hafta ' + n(m.hafta.is), false, '#1C5E3B'], ['/kt/mih/plan', IK.truck, 'Kurye Ataması', 'Haftalık ürün taşıma planı, personel', ps ? n(ps) + ' atanmamış' : '', !!ps, '#99500F'], ['/kt/mih/durdu', IK.ban, 'Durdurulanlar', 'İptal, red ve vazgeçme; nedenleri', m && 'bu yıl ' + n(m.durduBuYil), false, '#6E2A63']]],
          ['Kayıt ve denetim', (root.MKR ? [['/kt/mih/donorler', IK.idcard, 'Donör Kartları', 'Her bağışçı bir kez: bütün süreçleri', T && n(root.MKR.say(T, t, 'donor')), false, '#1D5E47'], ['/kt/mih/hastalar', IK.hasta, 'Hasta Kartları', 'Hasta kodundan: bağışçıları, süreçleri', T && n(root.MKR.say(T, t, 'hasta')), false, '#8A2B3A']] : []).concat([['/kt/mih/kayitlar', I.users, 'Donör Kayıt', 'Süreci süren iş emirleri', '', false, r.mih], ['/kt/mih/arsiv', IK.box, 'Arşiv', 'Tamamlanan ve kapanan iş emirleri', '', false, '#8A6A12'], ['/kt/mih/kontrol', IK.shield, 'Veri Kontrolü', 'Eksik, tutarsız ya da çift iş emirleri', kn == null ? '' : kn ? n(kn) + ' kayıt' : 'temiz', !!kn, '#1D5E47'], ['/kt/mih/dosya', I.doc, 'Excel Dosyası', 'Tabloyu al, değişiklikleri Excel’e yaz', '', false, '#475467']])]];
        // Kurye Belgesi: kaynak kitap yüklendiyse bu haftanın belgeleri (eksiği olan varsa dikkat işareti)
        var kb = A.belgeOzet ? A.belgeOzet() : undefined;
        if (kb !== undefined) X[0][1].splice(3, 0, ['/kt/mih/belge', I.doc, 'Kurye Belgesi', 'Hücresel ürün taşıma belgesi kendiliğinden dolar', kb && kb.var && kb.hafta ? (kb.eksik ? n(kb.eksik) + ' eksik' : n(kb.hazir) + ' hazır') : '', !!(kb && kb.var && kb.eksik), '#8A2D3B']);
      } else {
        var sp = A.sapOzet ? A.sapOzet() : undefined;
        X = [['Günlük iş', (sp === undefined ? [] : [['/kt/mali/sap', I.down, 'SAP’den Aktarma', 'SAP listesini karşılaştır, yeni kayıtları ekle', sp ? (sp.n ? n(sp.n) + ' yeni' : 'güncel') : '', !!(sp && sp.n), '#0B5A8A']]).concat([['/kt/mali/ay', I.tl, 'Aylık Gider', 'Bölge, fonksiyon ve kalem; ay özeti', '', false, '#4B3A86'], ['/kt/mali/butce', I.chart, 'Bütçe ve Gelir', 'Yıl bütçesi, kalan, tahsilat ve tüp', '', false, '#1C5E3B'], ['/kt/mali/bagisci', I.users, 'Bağışçı Giderleri', 'Kişi başına ulaşım, konaklama, yemek', '', false, '#2A5D9A'], ['/kt/mali/kontrol', IK.shield, 'Gider Kontrolü', 'Eksik, tanınmayan, mükerrer satırlar', kn == null ? '' : kn ? n(kn) + ' satır' : 'temiz', !!kn, '#99500F', { kfKGrup: '' }]])],
          ['Kayıtlar', [['/kt/mali/kayitlar', IK.list, 'Gider Kayıtları', 'Türkiye gider tablosu: ara, düzenle, ekle', T && n(T.n), false, r.mali], ['/kt/mali/dosya', I.doc, 'Excel Dosyası', 'Tabloyu al, değişiklikleri Excel’e yaz', '', false, '#475467']]]];
      }
      return X.map(function (g) { return '<div class="sec-title">' + g[0] + '</div><div class="gcards kisg">' + g[1].map(isKart).join('') + '</div>'; }).join('');
    }
    // iş listeleri: her grupta ilk EN kayıt, “Tümünü aç” ilgili sayfayı süzgeciyle açar
    E.gundem = function (tur, en, enGrup) {
      var T = A.T(tur); if (!T) return ''; var G = KIS.gundem(tur, T, A.bugun(), secenekler(tur)); if (enGrup) G = G.filter(function (g) { return g.k !== 'son' && g.k !== 'yeni' && g.k !== 'yarin'; }).slice(0, enGrup);
      return G.map(function (g) {
        var L = g.olay ? g.olay.slice(0, en).map(function (e) { return A.olayItem(T, e); }) : g.izin ? g.izin.slice(0, en).map(A.izinItem) : g.L.slice(0, en).map(function (z) { return g.ata ? A.ataItem(T, z[0], z[1]) : A.isItem(tur, T, z[0], z[1], false, g.cls); });
        return '<div class="kisl"><div class="kith"><div><h2>' + h(g.ad) + '</h2><span class="small muted">' + h(g.acik) + '</span></div>' + (g.sayisiz ? '' : '<span class="pillx ' + (g.n ? g.cls : 'p-grey') + '">' + num(g.n) + '</span>') + '</div>' + (L.length ? '<div class="card list">' + L.join('') + '</div>' : '<div class="card kisyok">' + h(g.bos || 'Kayıt yok') + '</div>') +
          (g.n > L.length || g.sayisiz ? '<button class="btn sm kisdaha" data-act="kisAc" data-t="' + tur + '" data-v="is:' + g.k + '">Tümünü aç' + (g.sayisiz ? '' : ' (' + num(g.n) + ')') + '</button>' : '') + '</div>';
      }).join('') || '<div class="card kisyok">Bekleyen acil iş yok.</div>';
    };
    // bölgelere göre durum tablosu: dönem seçimli, satırda “Hatırlat”
    function bolgeDonem(tur) { if (!ui.kisB) ui.kisB = {}; if (!ui.kisB[tur]) { var T = A.T(tur), a = tur === 'mali' && T ? root.KF.varsayilanAy(T, A.bugun()) : { y: 0, m: 0 }; ui.kisB[tur] = { y: a.y, m: a.m }; } return ui.kisB[tur]; }
    function bolgeIc(tur) {
      var T = A.T(tur), d = bolgeDonem(tur), R = KIS.bolgeler(tur, T, A.bugun(), d), at = 'data-t="' + tur + '"', KT = root.KT, n = R.rows.filter(function (r) { return r.uyari; }).length;
      var Y = tur === 'mali' ? KI.yillar(A.depo(), 'mali', A.bugun()) : KT.yillar(T), ad = KI.donem(d.y, d.m).ad;
      return '<div class="kibas"><h2>Bölgelere göre durum</h2>' + (n ? '<span class="pillx p-or">' + n + ' bölge</span>' : '') + '</div><div class="kisec">' + yilSec(Y, d.y, 'data-ki="by" ' + at, 'Bölgelere göre durum') + aySec(d.m, 'data-ki="bm" ' + at, 'Bölgelere göre durum') + '</div>' +
        '<div class="tscroll"><table class="t kitb kisbt"><thead><tr><th class="l">Bölge</th>' + R.cols.map(function (c) { return '<th>' + h(c.t) + '</th>'; }).join('') + '<th></th></tr></thead><tbody>' + R.rows.map(function (r) {
          return '<tr class="tik' + (r.uyari ? ' uy' : '') + '" data-act="' + (r.q < 18 ? 'goto' : 'yok') + '" data-h="/gm/bolge/' + GM.BOLGE[r.q].kod + '"><td class="l"><b>' + h(r.ad) + '</b></td>' + r.v.map(function (v, j) { return '<td>' + h(hucre(v, R.cols[j].f)) + '</td>'; }).join('') +
            '<td>' + (r.q < 18 && (r.uyari || (tur !== 'mali' && r.v[tur === 'es' ? 2 : 5])) ? '<button class="btn sm" data-act="kisHatir" ' + at + ' data-v="' + r.q + '" aria-label="' + h(r.ad) + ' bölgesine hatırlatma metni">' + I.mail + 'Hatırlat</button>' : '') + '</td></tr>';
        }).join('') + '</tbody><tfoot><tr class="tot"><td class="l">Türkiye</td>' + R.tot.map(function (v, j) { return '<td>' + h(hucre(v, R.cols[j].f)) + '</td>'; }).join('') + '<td></td></tr></tfoot></table></div>' +
        '<div class="note">' + h(tur === 'mali' ? ad + ' giderleri. İşaretli bölgelerden bu dönem gider gelmedi.' : (d.y || d.m ? 'Talebi ' + ad.toLocaleLowerCase('tr-TR') + ' döneminde gelen açık işler. ' : 'Bütün açık işler; yıl ve ay talep tarihine göre süzer. ') + 'İşaretli bölgelerde ' + (tur === 'es' ? '30 günü geçen numune ya da 14 günü geçen teslim var.' : 'tarihi geçmiş iş var.')) + ' Hatırlatma metninde bağışçı adı ve hasta kodu yazılmaz.</div>';
    }
    E.masa = function (tur) {
      var T = A.T(tur), c = KI.kartBul(tur, tur === 'mali' ? 'akis' : 'akis'), D = A.depo();
      var ist = '<div class="sec-title">İstatistikler</div>' + (T && D && D[tur] ? '<div class="gmgrid kigrid">' + kartHtml(tur, c) + kartHtml(tur, KI.kartBul(tur, 'gecen')) + '</div>' : '') +
        '<div class="gcards kisg">' + KI.GRUP[tur].map(function (g) { return isKart(['/gm/' + YOL[tur] + (g[0] ? '/' + g[0] : ''), g[0] ? I.chart : I.grid, g[1], g[2], '', false, A.renk.dash]); }).join('') + (tur === 'es' ? isKart(['/gm/profil', I.users, 'Donör Profili', 'Bağışçı kim, eşleşme nereye ilerliyor', '', false, A.renk.dash]) : '') + '</div>';
      if (!T) return isler(tur) + ist;
      return E.kutular(tur) + E.islemler(tur) + A.sorgu(tur) + isler(tur) + '<div class="sec-title">' + (KIS.gundem(tur, T, A.bugun(), secenekler(tur)).some(function (g) { return g.n && ['son', 'yeni', 'yarin'].indexOf(g.k) < 0; }) ? 'Öncelikli işler' : 'Son hareketler') + '</div><div class="kisls">' + E.gundem(tur, 5) + '</div>' + '<section class="card pad kik tam" id="kisb-' + tur + '">' + bolgeIc(tur) + '</section>' + ist;
    };

    /* ---- Ana Sayfa: birim rolünde günün kutuları ve öncelikli işler; Koordinasyon Birimi’nde üç birimin durumu yan yana ---- */
    E.anaUst = function (birimler) {
      if (birimler.length === 1) return E.kutular(birimler[0]) + (A.T(birimler[0]) ? E.islemler(birimler[0]) : '');
      var L = birimler.filter(function (t) { return A.T(t); }); if (!L.length) return '';
      return '<section class="card kisoz" aria-label="Birimlerin bugünkü durumu">' + L.map(function (tur) {
        return '<div class="kisr" style="--kc:' + A.renk[tur] + '"><div class="ad">' + KTAD[tur] + '</div><div class="kt">' + KIS.kutular(tur, A.T(tur), A.bugun(), secenekler(tur)).map(function (z) { return '<button class="' + (z.ton || '') + '" data-act="' + (z.act === 'kisGit' ? 'kisMasa' : 'kisAc') + '" data-t="' + tur + '" data-v="kutu:' + z.k + '"><b>' + h(z.n) + '</b><span>' + h(z.l) + '</span></button>'; }).join('') + '</div></div>';
      }).join('') + '</section>';
    };
    E.anaAlt = function (birimler) { return birimler.length === 1 && A.T(birimler[0]) ? '<div class="sec-title">Öncelikli işler</div><div class="kisls">' + E.gundem(birimler[0], 3, 3) + '</div>' : ''; };

    /* ================= veri kontrolü sayfası (Eşleşme, Mihmandarlık) ================= */
    E.kontrol = function (tur) {
      var T = A.T(tur), G = KIS.kontrol(tur, T, A.bugun()), n = KIS.kontrolSay(tur, T, A.bugun()), a = 'kisKG_' + tur, gr = G.filter(function (g) { return g.k === ui[a]; })[0], lim = ui['kisKL_' + tur] || 60, it = function (z) { return A.isItem(tur, T, z[0], z[1], true); };
      var bas = function (g) { return '<div class="card pad ktgr"><div class="kth"><h2>' + h(g.ad) + '</h2><span class="pillx ' + (g.n ? g.cls : 'p-grey') + '">' + num(g.n) + '</span></div><div class="small muted">' + h(g.acik) + '</div></div>'; };
      var html = '<div class="tiles ketiles">' + G.map(function (g) { return '<button class="tile' + (gr === g ? ' on' : '') + (g.onem ? g.n ? '' : ' ok' : ' bilgi') + '" data-act="kisKGrup" data-t="' + tur + '" data-v="' + g.k + '" aria-pressed="' + (gr === g) + '"><div class="n">' + num(g.n) + '</div><div class="l">' + h(g.ad) + '</div></button>'; }).join('') + '</div>';
      if (gr) html += bas(gr) + (gr.n ? '<div class="card list">' + gr.L.slice(0, lim).map(it).join('') + '</div>' + (gr.n > lim ? '<button class="btn block" data-act="kisKDaha" data-t="' + tur + '">Daha fazla göster (' + num(gr.n - lim) + ')</button>' : '') : '<div class="card">' + A.emptyBox('Bu grupta kayıt yok', '') + '</div>') + '<button class="btn block" style="margin-top:10px" data-act="kisKGrup" data-t="' + tur + '" data-v="">Bütün grupları göster</button>';
      else { var dolu = G.filter(function (g) { return g.n; }); if (!dolu.length) html += '<div class="card">' + A.emptyBox('Kontrolden geçti', 'Eksik, tutarsız ya da çift kayıt yok.') + '</div>'; dolu.forEach(function (g) { html += bas(g) + '<div class="card list">' + g.L.slice(0, 5).map(it).join('') + '</div>' + (g.n > 5 ? '<button class="btn block kehep" data-act="kisKGrup" data-t="' + tur + '" data-v="' + g.k + '">Tümünü göster (' + num(g.n) + ')</button>' : ''); }); }
      return { n: n, html: html + '<div class="note">Kayda dokunun, kayıt kartında düzeltin; değişiklik Excel Dosyası’ndan tabloya yazılır. Gri kutular bilgidir, düzeltilecek sayısına girmez.</div>' };
    };

    /* ================= olaylar ================= */
    /** seçim kutuları (data-ki): y, m, o kartın · sy, sm, sb sayfanın · by, bm bölge durumu tablosunun */
    E.degis = function (el) {
      var k = el.dataset.ki, t = el.dataset.t, v = el.value;
      if (k === 'y' || k === 'm') { var c = KI.kartBul(t, el.dataset.k), d = kartDonem(t, c), s = kartSec(t, c.k); s.y = k === 'y' ? +v : +d.y; s.m = k === 'm' ? +v : +d.m; s.hep = false; kartYenile(t, c.k); return; }
      if (k === 'o') { kartSec(t, el.dataset.k).o = v; kartYenile(t, el.dataset.k); return; }
      if (k === 'by' || k === 'bm') { var b = bolgeDonem(t); if (k === 'by') b.y = +v; else b.m = +v; bolgeYenile(t, k); return; }
      var p = sayfaSec(t); if (k === 'sy') p.y = +v; else if (k === 'sm') p.m = +v; else if (k === 'sb') p.b = v;
      if (k !== 'sb') esitle(t); A.render(true);
    };
    function esitle(t) { if (ui.kiK) Object.keys(ui.kiK).forEach(function (a) { if (a.indexOf(t + '|') === 0) { ui.kiK[a].y = ui.kiK[a].m = null; ui.kiK[a].hep = false; } }); }
    function bolgeYenile(t, od) { var el = document.getElementById('kisb-' + t); if (!el) return; el.innerHTML = bolgeIc(t); var y = el.querySelector('[data-ki="' + od + '"]'); if (y) y.focus({ preventScroll: true }); }
    function ac(tur, z) { if (!z) return; if (z.kt) A.ktTur(z.kt); Object.keys(z.ui || {}).forEach(function (k) { ui[k] = z.ui[k]; }); A.go(z.h); }
    E.ACT = {
      kiGor: function (el) { kartSec(el.dataset.t, el.dataset.k).t = el.dataset.v; kartYenile(el.dataset.t, el.dataset.k); },
      kiHep: function (el) { kartSec(el.dataset.t, el.dataset.k).hep = true; kartYenile(el.dataset.t, el.dataset.k); },
      kiEsit: function (el) { var k = kartSec(el.dataset.t, el.dataset.k); k.y = k.m = null; kartYenile(el.dataset.t, el.dataset.k); },
      kiAdim: function (el) { var s = sayfaSec(el.dataset.t), v = +el.dataset.v; if (!s.y) return; if (s.m) { s.m += v; if (s.m < 1) { s.m = 12; s.y--; } else if (s.m > 12) { s.m = 1; s.y++; } } else s.y += v; esitle(el.dataset.t); A.render(true); },
      kiRapor: function (el) {
        var t = el.dataset.t, g = el.dataset.g, v = el.dataset.v, ad = KI.GRUP[t].filter(function (z) { return z[0] === g; })[0][1], b = v === 'pdf' ? 'PDF' : 'Excel';
        A.openSheet('<h3>' + b + ' rapor</h3><div class="sub">' + h(KI.donem(sayfaSec(t).y, sayfaSec(t).m).ad) + ' · grafikler, tablolar ve kartların kendi yıl / ay seçimi</div><div class="btns"><button class="btn pri" data-act="kiRaporYap" data-t="' + t + '" data-g="' + g + '" data-v="' + v + '">Bu sayfa: ' + h(ad) + '</button><button class="btn" data-act="kiRaporYap" data-t="' + t + '" data-g="*" data-v="' + v + '">Bütün ' + h(KTAD[t]) + ' istatistikleri</button></div>');
      },
      kiRaporYap: function (el) { A.closeSheet(); raporUret(el.dataset.t, el.dataset.g === '*' ? null : el.dataset.g, el.dataset.v); },
      kisAc: function (el) { var t = el.dataset.t, T = A.T(t), p = el.dataset.v.split(':'), L = T ? (p[0] === 'kutu' ? KIS.kutular : KIS.gundem)(t, T, A.bugun(), secenekler(t)) : []; ac(t, L.filter(function (z) { return z.k === p[1]; })[0]); },
      kisYol: function (el) { try { var u = JSON.parse(el.dataset.ui0); Object.keys(u).forEach(function (k) { ui[k] = u[k]; }); } catch (e) { /* süzgeçsiz açılır */ } A.go(el.dataset.h); },
      kisMasa: function (el) { ui.kisKaydir = el.dataset.t; A.go('/kt/' + el.dataset.t); },
      kisGit: function (el) { var e2 = document.getElementById('kisb-' + el.dataset.t); if (e2) e2.scrollIntoView({ block: 'start', behavior: 'smooth' }); else E.ACT.kisMasa(el); },
      kisIzin: function () { ui.keIzOn = null; A.go('/kt/es/izin/yeni'); },
      kisProgram: function (el) {
        var T = A.T('mih'); if (!T) return; var t = A.bugun(), v = el.dataset.v === 'hafta' ? [DT.weekStart(t), DT.weekStart(t) + 6, 'Haftanın programı'] : el.dataset.v === 'bugun' ? [t, t, 'Bugünün programı'] : [t + 1, t + 1, 'Yarının programı'];
        A.metinSheet(v[2], { konu: 'Mihmandarlık programı · ' + DT.fmt(v[0]), metin: KIS.program(T, v[0], v[1], null) }, true, '<div class="seg sub" style="margin-bottom:8px">' + [['bugun', 'Bugün'], ['yarin', 'Yarın'], ['hafta', 'Bu hafta']].map(function (z) { return '<button class="' + (z[0] === el.dataset.v ? 'on' : '') + '" data-act="kisProgram" data-v="' + z[0] + '">' + z[1] + '</button>'; }).join('') + '</div>');
      },
      kisHatir: function (el) { var t = el.dataset.t, T = A.T(t), b = +el.dataset.v; if (T) A.metinSheet(GM.BOLGE[b].ad + ' · hatırlatma metni', KIS.hatirlat(t, T, A.bugun(), b, t === 'mali' ? bolgeDonem(t) : null), true, A.mesajDugme ? A.mesajDugme(t, b) : ''); },
      kisKGrup: function (el) { var a = 'kisKG_' + el.dataset.t; ui[a] = ui[a] === el.dataset.v ? '' : el.dataset.v; ui['kisKL_' + el.dataset.t] = 60; A.render(); },
      kisKDaha: function (el) { var a = 'kisKL_' + el.dataset.t; ui[a] = (ui[a] || 60) + 200; A.render(true); },
      yok: function () { /* bağlantısı olmayan satır */ }
    };
    return E;
  };
})(typeof window !== 'undefined' ? window : globalThis);
