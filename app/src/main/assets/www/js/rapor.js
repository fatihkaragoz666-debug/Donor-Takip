/* Donör Takip – Raporlar: tarih aralığına göre Donör, Harcama, İş yükü ve taşıma raporları ve Dashboard özeti.
 * Her rapor tek bir modelden üretilir: uygulamadaki önizleme, PDF (PDFR) ve Excel (XLSXIO.buildXlsx).
 */
(function (root) {
  'use strict';
  var DT = root.DT, HR = root.HR, RP = {};
  var S = DT.S, eqi = DT.eqi, xtrim = DT.xtrim;
  var AY3 = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
  var KAT_RENK = ['#2F6FB0', '#A3262A', '#B7791F', '#7350B8', '#8a8f98'];   // son renk: Diğer (gri)
  var NAVY = '#1F3A5F';

  RP.TURLER = [
    ['donor', 'Donör raporu', 'Dönemdeki donörler: durum, hastane, yöntem, aylık dağılım ve donör listesi'],
    ['harcama', 'Harcama raporu', 'Dönemdeki harcamalar: kategori, harcama ve ulaşım türü, il, donör bazında'],
    ['isyuku', 'İş yükü ve taşıma raporu', 'Personel başına görevler, görev türleri ve ürün taşımaları'],
    ['ozet', 'Genel dashboard', 'Bütün veriler tek raporda: donör, süreç, eşleşme, harcama, yemek kartı, DLİ, son izlem, gün içi, şehir dışı aşı, mesai, iş yükü'],
    ['yemek', 'Yemek kartı raporu', 'Yemek kartı yüklemeleri: sağlık kontrolü, aşı + toplama, toplama süreci ve donör bazında'],
    ['mesai', 'Personel mesai raporu', 'Fazla mesai, resmi tatil, hafta sonu, yemek hakkı, izin ve görevlendirme; personel bazında ve gün gün'],
    ['gunici', 'Gün içi takip raporu', 'Aşı ve sağlık kontrolü saatine uyum, gecikmeler; toplama, sağlık kontrolü ve taşıma süreleri; personel, hastane ve donör bazında'],
    ['asidis', 'Şehir dışı aşı raporu', 'Aşıyı kendi ilinde olan donörler: il, hastane, takip personeli, merkez ilinde yapılan dozlar, teyit; donör listesi'],
    ['sonizlem', 'Son izlem raporu', 'Son izlem görevleri: donör ile görüşme, sonucun hastane ile paylaşımı, evrak arşivi; personel, hastane, bekleyenler'],
    ['dli', 'DLİ ödeme raporu', 'DLİ bağışçılarına ödemeler: ulaşım, konaklama, yemek ve yemek kartı; bağışçı bazında, diğer bağışçılarla karşılaştırma'],
    ['surec', 'Donör süreci raporu', 'Eşleşmeden evrak arşivine: aşamalara göre donörler, aşamalar arası süreler, donör ve eşleşme listesi'],
    ['eslesme', 'Eşleşme raporu', 'Eşleşme talepleri: numune, sonuç, hasta türü, merkez, devir, vazgeçme nedenleri, personel, Donör Takip’e geçenler'],
    ['durma', 'İptal · red · erteleme raporu', 'Süreci duran donörler: iptal, red, erteleme, vazgeçme, hasta ex; kaynak, süre, aşama, hastane, nakil merkezi, eşleşme aşamasında duranlar'],
    ['nakil', 'Nakil planlama raporu', 'Eşleşme kayıtlarının nakil planları: muayene tarihleri, hücre kaynağı, aferez ili, işlemi yapan; yaklaşan muayeneler, iptal edilen satırlar']
  ];
  RP.ad = function (tur) { for (var i = 0; i < RP.TURLER.length; i++) if (RP.TURLER[i][0] === tur) return RP.TURLER[i][1]; return 'Rapor'; };
  var BASLIK = { donor: 'Donör Raporu', harcama: 'Harcama Raporu', isyuku: 'İş Yükü ve Taşıma Raporu', ozet: 'Genel Dashboard Raporu', yemek: 'Yemek Kartı Raporu', mesai: 'Personel Mesai Raporu', gunici: 'Gün İçi Takip Raporu', asidis: 'Şehir Dışı Aşı Raporu', sonizlem: 'Son İzlem Raporu', dli: 'DLİ Ödeme Raporu', surec: 'Donör Süreci Raporu', eslesme: 'Eşleşme Raporu', durma: 'İptal · Red · Erteleme Raporu', nakil: 'Nakil Planlama Raporu', denetim: 'Veri Denetimi Raporu', oztest: 'Hesap Doğrulama (Öz-test) Raporu' };
  var DOSYA = { donor: 'Donor_Raporu', harcama: 'Harcama_Raporu', isyuku: 'Is_Yuku_Tasima_Raporu', ozet: 'Genel_Dashboard', yemek: 'Yemek_Karti_Raporu', mesai: 'Personel_Mesai_Raporu', gunici: 'Gun_Ici_Takip_Raporu', asidis: 'Sehir_Disi_Asi_Raporu', sonizlem: 'Son_Izlem_Raporu', dli: 'DLI_Odeme_Raporu', surec: 'Donor_Sureci_Raporu', eslesme: 'Eslesme_Raporu', durma: 'Iptal_Red_Erteleme_Raporu', nakil: 'Nakil_Planlama_Raporu', denetim: 'Veri_Denetimi_Raporu', oztest: 'Hesap_Dogrulama_Raporu' };

  /* ---------------- biçimler ---------------- */
  var nf = function (v, d) { return (+v).toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d }); };
  RP.fmt = function (v, f) {
    var bos = v == null || v === '' || (typeof v === 'number' && isNaN(v));
    if (f === 'intz' || f === 'tlz' || f === 'saz') { if (bos || v === 0) return '–'; f = f === 'intz' ? 'int' : f === 'tlz' ? 'tl' : 'sa'; }
    if (bos) return f && f !== 'txt' ? '–' : '';
    if (typeof v !== 'number') return S(v);
    switch (f) {
      case 'int': return nf(Math.round(v), 0);
      case 'tl': return nf(v, 2) + ' ₺';
      case 'tl0': return nf(Math.round(v), 0) + ' ₺';
      case 'pct': return nf(Math.round(v * 1000) / 10, Math.round(v * 1000) % 10 ? 1 : 0) + '%';
      case 'dec1': return nf(Math.round(v * 10) / 10, Math.round(v * 10) % 10 ? 1 : 0);
      case 'sa': return nf(v, 2);
      case 'date': return DT.fmt(v);
      case 'kisa': return v >= 1e6 ? nf(v / 1e6, 1).replace(/,0$/, '') + ' Mn' : v >= 1e3 ? nf(Math.round(v / 1e3), 0) + ' B' : nf(Math.round(v), 0);
      case 'saat': return DT.dkSaat(v) + (v >= 1440 ? ' (+' + Math.floor(v / 1440) + ' gün)' : '');   // gün içi: 00:00'dan dakika
      case 'sure': return DT.sureYazi(v);
      case 'fark': var fr = Math.round(v); return fr === 0 ? '0 dk' : (fr > 0 ? '+' : '-') + DT.sureYazi(Math.abs(fr));
      default: return S(v);
    }
  };
  var fmt = RP.fmt;
  var sum = function (a, f) { var t = 0; for (var i = 0; i < a.length; i++) t += f ? (+f(a[i]) || 0) : (+a[i] || 0); return t; };
  var div = function (a, b) { return b ? a / b : null; };

  /* ---------------- dönem ---------------- */
  RP.HAZIR = [['buay', 'Bu ay'], ['gecenay', 'Geçen ay'], ['son3', 'Son 3 ay'], ['buyil', 'Bu yıl'], ['gecenyil', 'Geçen yıl'], ['tumu', 'Tümü']];
  RP.hazir = function (k, today) {
    var p = DT.parts(today), y = p.y, m = p.m;
    switch (k) {
      case 'buay': return { from: DT.serial(y, m, 1), to: DT.serial(y, m + 1, 1) - 1 };
      case 'gecenay': return { from: DT.serial(y, m - 1, 1), to: DT.serial(y, m, 1) - 1 };
      case 'son3': return { from: DT.serial(y, m - 2, 1), to: DT.serial(y, m + 1, 1) - 1 };
      case 'buyil': return { from: DT.serial(y, 1, 1), to: DT.serial(y, 12, 31) };
      case 'gecenyil': return { from: DT.serial(y - 1, 1, 1), to: DT.serial(y - 1, 12, 31) };
      default: return { from: null, to: null };
    }
  };
  RP.donemAd = function (from, to) {
    if (from == null || to == null) return 'Tüm kayıtlar';
    if (from === to) return DT.fmt(from);
    var a = DT.parts(from), b = DT.parts(to);
    if (a.d === 1 && DT.serial(b.y, b.m, b.d + 1) === DT.serial(b.y, b.m + 1, 1)) {
      if (a.y === b.y && a.m === b.m) return DT.AYLAR[a.m - 1] + ' ' + a.y;
      if (a.m === 1 && b.m === 12) return a.y === b.y ? String(a.y) : a.y + ' – ' + b.y;
      return DT.AYLAR[a.m - 1] + (a.y !== b.y ? ' ' + a.y : '') + ' – ' + DT.AYLAR[b.m - 1] + ' ' + b.y;
    }
    return DT.fmt(from) + ' – ' + DT.fmt(to);
  };
  // "Tümü" seçilince verideki ilk ve son tarih
  function kapsam(c) {
    var mn = null, mx = null, f = function (s) { if (s == null) return; if (mn == null || s < mn) mn = s; if (mx == null || s > mx) mx = s; };
    c.D.forEach(function (x) { f(x.d.sk); f(x.d.top); });
    (c.state.harcama || []).forEach(function (r) { f(r.tarih); });
    (c.state.yemekKart || []).forEach(function (r) { f(r.tarih); });
    (c.state.gorevKayit || []).forEach(function (r) { f(r.tarih); });
    (c.state.tasimaKayit || []).forEach(function (r) { f(r.tarih); });
    if (c.state.mesai) Object.keys(c.state.mesai.gun || {}).forEach(function (k) { f(+k); });
    if (mn == null) mn = mx = c.today;
    return { from: DT.serial(DT.year(mn), 1, 1), to: DT.serial(DT.year(Math.max(mx, c.today)), 12, 31) };
  }
  // grafikler için dönem dilimleri: 45 güne kadar hafta hafta, 24 aya kadar ay ay, daha uzunsa yıl yıl
  function dilimler(from, to) {
    var a = DT.parts(from), b = DT.parts(to), n = (b.y - a.y) * 12 + b.m - a.m + 1, out = [];
    if (to - from + 1 <= 45) {
      for (var w = DT.weekStart(from); w <= to; w += 7) {
        var bas = Math.max(from, w), son = Math.min(to, w + 6);
        out.push({ ad: DT.fmtShort(bas), uzun: DT.fmtShort(bas) + ' – ' + DT.fmtShort(son), bas: bas, son: son });
      }
      out.tur = 'hafta';
    } else if (n <= 24) {
      var y = a.y, m = a.m, iki = a.y !== b.y;
      for (var i = 0; i < n; i++) {
        out.push({ ad: AY3[m - 1] + (iki ? ' ' + String(y).slice(2) : ''), uzun: DT.AYLAR[m - 1] + ' ' + y, bas: Math.max(from, DT.serial(y, m, 1)), son: Math.min(to, DT.serial(y, m + 1, 1) - 1) });
        m++; if (m > 12) { m = 1; y++; }
      }
      out.tur = 'ay';
    } else {
      for (var yy = a.y; yy <= b.y; yy++) out.push({ ad: String(yy), uzun: String(yy), bas: Math.max(from, DT.serial(yy, 1, 1)), son: Math.min(to, DT.serial(yy, 12, 31)) });
      out.tur = 'yil';
    }
    out.baslik = { hafta: 'Haftalara göre', ay: 'Aylara göre', yil: 'Yıllara göre' }[out.tur];
    out.sutun = { hafta: 'Hafta', ay: 'Ay', yil: 'Yıl' }[out.tur];
    return out;
  }
  var icinde = function (s, d) { return s != null && s >= d.bas && s <= d.son; };

  /* ---------------- yardımcı bloklar ---------------- */
  var H = function (text, sub) { return { type: 'h', text: text, sub: sub }; };
  var NOTE = function (text) { return { type: 'note', text: text }; };
  var ROW = function () { return { type: 'row', items: Array.prototype.slice.call(arguments).filter(Boolean) }; };
  var T = function (o) { o.type = 'table'; return o; };
  var col = function (t, f, o) { var c = { t: t, f: f || 'txt' }; if (o) for (var k in o) c[k] = o[k]; return c; };

  /* ---------------- dashboard yardımcıları ----------------
   * Her rapor m.dash (grafikler) ve m.bulgular (öne çıkanlar) verir; RP.build bunları KPI kutularıyla birlikte raporun ilk sayfasına
   * (yönetici özeti) dizer. KPI: y 1 artış iyi, -1 azalış iyi · kars:false önceki dönemle karşılaştırılmaz (plan ya da bugünkü durum). */
  var BUL = function (t, k) { return { t: t, k: k || 'bilgi' }; };
  var DONUT = function (title, rows, f, merkez) { return { type: 'donut', title: title, rows: rows.filter(function (r) { return r[1] > 0; }), f: f || 'int', merkez: merkez }; };
  var LINE = function (title, dl, series, f, h) { return { type: 'line', title: title, labels: dl.map(function (d) { return d.ad; }), uzun: dl.map(function (d) { return d.uzun; }), series: series, f: f || 'int', h: h || 92 }; };
  var ORAN = function (title, rows) { return { type: 'oran', title: title, rows: rows }; };
  var HUNI = function (title, rows, f) { return { type: 'huni', title: title, rows: rows, f: f || 'int' }; };
  var HB = function (title, rows, f, color) { return { type: 'hbars', title: title, rows: rows, f: f || 'int', color: color }; };
  var PAL = ['#1F3A5F', '#2F6FB0', '#15803d', '#D99A2B', '#A3262A', '#5B3A8C', '#0E7C86', '#c2410c', '#8a8f98', '#9D174D'];
  // en çok n satır, kalanı "Diğer" (halka grafiği için)
  var ilkN = function (rows, n, renk) {
    var r = rows.filter(function (q) { return q[1] > 0; }).sort(function (a, b) { return b[1] - a[1]; });
    if (r.length <= n) return r.map(function (q, i) { return [q[0], q[1], q[2] || (renk ? renk[i % renk.length] : PAL[i % PAL.length])]; });
    var k = r.slice(0, n - 1).map(function (q, i) { return [q[0], q[1], q[2] || (renk ? renk[i % renk.length] : PAL[i % PAL.length])]; });
    k.push(['Diğer (' + (r.length - n + 1) + ')', sum(r.slice(n - 1), function (q) { return q[1]; }), '#b8c0c8']);
    return k;
  };
  var enCok = function (rows) { var m = null; rows.forEach(function (r) { if (r[1] > 0 && (!m || r[1] > m[1])) m = r; }); return m; };
  var yz = function (a, b) { return fmt(div(a, b), 'pct'); };
  RP.oncekiDonem = function (from, to, today) {
    var a = DT.parts(from), b = DT.parts(to), r;
    if (a.d === 1 && DT.serial(b.y, b.m, b.d + 1) === DT.serial(b.y, b.m + 1, 1)) {
      var n = (b.y - a.y) * 12 + b.m - a.m + 1;
      r = { from: DT.serial(a.y, a.m - n, 1), to: DT.serial(a.y, a.m, 1) - 1 };
    } else r = { from: from - (to - from + 1), to: from - 1 };
    // dönem sürüyorsa önceki dönemin aynı gün sayısıyla karşılaştırılır
    if (today >= from && today < to) { r.to = Math.min(r.to, r.from + (today - from)); r.kismi = true; }
    return r;
  };
  var kpiKey = function (it) { return it.k || it.l; };

  /* ================= 1 · DONÖR RAPORU ================= */
  var DURUM_SIRA = ['Kayıt açıldı', 'Sağlık kontrolü planlandı', 'Sağlık kontrolü yapıldı', 'Toplama planlandı', 'Aşı sürecinde', 'Toplama yapıldı',
    'Süreç durdu · iptal', 'Süreç durdu · erteleme', 'Süreç durdu · red', 'Süreç durdu · vazgeçti', 'Süreç durdu · hasta ex'];
  RP.DONOR_DURUM = [['all', 'Tümü'], ['devam', 'Devam eden'], ['yapildi', 'Toplama yapıldı'], ['durdu', 'Süreç durdu']];
  RP.OLCUT = [['her', 'Sağlık kontrolü ya da toplama tarihi'], ['top', 'Toplama tarihi'], ['sk', 'Sağlık kontrolü tarihi']];
  function donorRaporu(c, o) {
    var t = c.today, inR = function (s) { return s != null && s >= o.from && s <= o.to; }, f = o.filtre || {};
    var olcut = f.olcut || 'her';
    var list = c.D.filter(function (x) {
      if (!x.durum) return false;
      var d = x.d;
      if (!o.tumu) {
        var ok = olcut === 'sk' ? inR(d.sk) : olcut === 'top' ? inR(d.top) : (inR(d.sk) || inR(d.top));
        if (!ok) return false;
      }
      if (f.durum === 'devam' && (x.stopped || x.durum === 'Toplama yapıldı')) return false;
      if (f.durum === 'yapildi' && x.durum !== 'Toplama yapıldı') return false;
      if (f.durum === 'durdu' && !x.stopped) return false;
      if (f.hastane && !eqi(x.d.hastane, f.hastane)) return false;
      if (f.yontem && !eqi(x.d.yontem, f.yontem)) return false;
      return true;
    });
    var tarih = function (x) { return x.d.top != null ? x.d.top : x.d.sk; };
    list.sort(function (a, b) { var ta = tarih(a), tb = tarih(b); return (ta == null) - (tb == null) || (ta || 0) - (tb || 0) || a.i - b.i; });
    var skYap = function (x) { return x.d.sk != null && !x.skYapilmadi && x.d.sk <= t && inR(x.d.sk); };
    var topGer = function (x) { return x.d.top != null && !x.stopped && x.d.top <= t && inR(x.d.top); };
    var topPlan = function (x) { return x.d.top != null && !x.stopped && x.d.top > t && inR(x.d.top); };
    var cnt = function (a, fn) { var n = 0; a.forEach(function (x) { if (fn(x)) n++; }); return n; };
    var yap = cnt(list, function (x) { return x.durum === 'Toplama yapıldı'; }), dur = cnt(list, function (x) { return x.stopped; });
    var B = [];
    B.push({ type: 'kpis', items: [
      { v: list.length, f: 'int', l: 'Donör', c: NAVY, kars: false },
      { v: cnt(list, skYap), f: 'int', l: 'Sağlık kontrolü yapılan (dönemde)', c: '#2F6FB0', y: 1 },
      { v: cnt(list, topGer), f: 'int', l: 'Toplama gerçekleşen (dönemde)', c: '#15803d', y: 1 },
      { v: cnt(list, topPlan), f: 'int', l: 'Planlanan toplama (dönemde)', c: '#86c79c', kars: false },
      { v: list.length - yap - dur, f: 'int', l: 'Süreci devam eden', c: '#D99A2B', kars: false },
      { v: dur, f: 'int', l: 'Süreç durdu', c: '#8a8f98', y: -1 }] });
    // durum
    var durumlar = DURUM_SIRA.map(function (dd) { return [dd, cnt(list, function (x) { return x.durum === dd; })]; }).filter(function (r) { return r[1]; });
    B.push(H('Durum dağılımı', 'donörün bugünkü durumu'));
    B.push(ROW(T({ cols: [col('Durum'), col('Donör', 'int'), col('Pay', 'pct')], rows: durumlar.map(function (r) { return [r[0], r[1], div(r[1], list.length)]; }), tot: ['Toplam', list.length, list.length ? 1 : null] }),
      { type: 'hbars', rows: durumlar.map(function (r) { return [r[0], r[1], /durdu/.test(r[0]) ? '#8a8f98' : r[0] === 'Toplama yapıldı' ? '#15803d' : '#2F6FB0']; }), f: 'int', xlsx: false }));
    // aylık
    var dl = [], ay = [];
    if (list.length) {
      dl = dilimler(o.from, o.to);
      ay = dl.map(function (d) {
        return { ad: d.ad, uzun: d.uzun, sk: cnt(list, function (x) { return icinde(x.d.sk, d); }), ger: cnt(list, function (x) { return !x.stopped && x.d.top != null && x.d.top <= t && icinde(x.d.top, d); }),
          plan: cnt(list, function (x) { return !x.stopped && x.d.top != null && x.d.top > t && icinde(x.d.top, d); }), dur: cnt(list, function (x) { return x.stopped && icinde(tarih(x), d); }) };
      });
      B.push(H(dl.baslik));
      if (dl.length > 1) B.push({ type: 'bars', labels: ay.map(function (a) { return a.ad; }), f: 'int', series: [
        { name: 'Sağlık kontrolü', color: '#2F6FB0', values: ay.map(function (a) { return a.sk; }) },
        { name: 'Toplama gerçekleşen', color: '#15803d', values: ay.map(function (a) { return a.ger; }) },
        { name: 'Planlanan toplama', color: '#86c79c', values: ay.map(function (a) { return a.plan; }) }], xlsx: false });
      B.push(T({ cols: [col(dl.sutun), col('Sağlık kontrolü', 'int'), col('Toplama gerçekleşen', 'int'), col('Planlanan toplama', 'int'), col('Süreç durdu', 'int')],
        rows: ay.map(function (a) { return [a.uzun, a.sk, a.ger, a.plan, a.dur]; }), tot: ['Toplam', sum(ay, function (a) { return a.sk; }), sum(ay, function (a) { return a.ger; }), sum(ay, function (a) { return a.plan; }), sum(ay, function (a) { return a.dur; })],
        note: 'Süreç durdu: toplama (yoksa sağlık kontrolü) tarihinin dilimine yazılır.' }));
    }
    // hastane, yöntem
    var grup = function (alan, liste) {
      var rows = liste.map(function (ad) { return { ad: ad, a: list.filter(function (x) { return eqi(x.d[alan], ad); }) }; });
      rows.push({ ad: 'Belirtilmemiş', a: list.filter(function (x) { return !xtrim(x.d[alan]); }) });
      var bilinen = {}; liste.forEach(function (ad) { bilinen[DT.fold(xtrim(ad))] = 1; });
      var diger = list.filter(function (x) { return xtrim(x.d[alan]) && !bilinen[DT.fold(xtrim(x.d[alan]))]; });
      if (diger.length) rows.push({ ad: 'Listede olmayan', a: diger });
      return rows.filter(function (r) { return r.a.length; });
    };
    var hs = grup('hastane', c.state.lists.hastane.map(function (e) { return e.ad; }));
    B.push(H('Hastane ve yöntem'));
    B.push(T({ cols: [col('Hastane'), col('Donör', 'int'), col('SK yapılan', 'intz'), col('Toplama gerç.', 'intz'), col('Planlanan', 'intz'), col('Devam eden', 'intz'), col('Süreç durdu', 'intz')],
      rows: hs.map(function (r) { var y = cnt(r.a, function (x) { return x.durum === 'Toplama yapıldı'; }), s = cnt(r.a, function (x) { return x.stopped; }); return [r.ad, r.a.length, cnt(r.a, skYap), cnt(r.a, topGer), cnt(r.a, topPlan), r.a.length - y - s, s]; }),
      tot: ['Toplam', list.length, cnt(list, skYap), cnt(list, topGer), cnt(list, topPlan), list.length - yap - dur, dur] }));
    var ys = grup('yontem', c.state.lists.yontem || []);
    var ik = [[DT.ilIciAd(), 1], [DT.ilDisiAd(), 0], ['İkamet girilmemiş', '']].map(function (e) { var a = list.filter(function (x) { return x.ankara === e[1]; }); return [e[0], a.length, cnt(a, skYap), cnt(a, topGer)]; }).filter(function (r) { return r[1]; });
    B.push(ROW(T({ title: 'Yöntem', cols: [col('Yöntem'), col('Donör', 'int'), col('Toplama gerç.', 'intz'), col('Süreç durdu', 'intz')],
      rows: ys.map(function (r) { return [r.ad, r.a.length, cnt(r.a, topGer), cnt(r.a, function (x) { return x.stopped; })]; }) }),
    T({ title: 'İkamet', cols: [col('İkamet'), col('Donör', 'int'), col('SK yapılan', 'intz'), col('Toplama gerç.', 'intz')], rows: ik })));
    var nk = [['Yurt içi', 0], ['Yurt dışı', 1], ['Nakil merkezi girilmemiş', '']].map(function (e) { var a = list.filter(function (x) { return x.yd === e[1]; }); return [e[0], cnt(a, topGer), cnt(a, topPlan)]; }).filter(function (r) { return r[1] || r[2]; });
    if (nk.length) B.push(T({ cols: [col('Nakil merkezi'), col('Toplama gerçekleşen', 'int'), col('Planlanan toplama', 'int')], rows: nk }));
    // donör listesi
    var pdfCols = [col('#', 'int', { a: 'r' }), col('Hasta kodu'), col('Ad soyad'), col('İkamet'), col('Hastane'), col('Yöntem'), col('Sağlık k.', 'date', { a: 'c' }), col('Toplama', 'date', { a: 'c' }),
      col('Nakil merkezi', 'txt', { wrap: 2 }), col('Durum'), col('Açıklama', 'txt', { wrap: 2 })];
    B.push(Object.assign(H('Donör listesi', list.length + ' donör'), { pdf: o.ayrinti, xlsx: false }));
    var kisaDurum = function (dd) { return S(dd).replace('Süreç durdu · ', 'Durdu: ').replace('Sağlık kontrolü', 'SK'); };
    B.push(T({ cols: pdfCols, rows: list.map(function (x, i) { var d = x.d; return { v: [i + 1, d.hk, d.ad, d.ikamet, d.hastane, d.yontem, d.sk, d.top, d.bolge, kisaDurum(x.durum), d.aciklama], muted: x.stopped }; }),
      pdf: o.ayrinti, xlsx: false, uzun: true, empty: 'Bu dönemde donör yok' }));
    B.push(T({ sheet: 'Donörler', cols: [col('Hasta kodu'), col('Donör numarası'), col('Ad soyad'), col('Telefon'), col('İkamet'), col('Sağlık kontrolü', 'date'), col('Yöntem'), col('Hastane'),
      col('Açıklama'), col('Aşı başlama', 'date'), col('Toplama', 'date'), col('Nakil merkezi'), col('İlgilenen personel'), col('Son izlem', 'date'), col('Ulaşım'), col('Konaklama'), col('Taşıyan personel'), col('Durum')],
      xw: [12, 18, 24, 15, 22, 12, 12, 18, 34, 12, 12, 34, 14, 12, 12, 12, 14, 24],
      rows: list.map(function (x) { var d = x.d; return { v: [d.hk, d.dno, d.ad, d.tel, d.ikamet, d.sk, d.yontem, d.hastane, d.aciklama, x.asiYok ? 'Aşı yok' : x.asi, d.top, d.bolge, d.personel, x.sonIzlem, d.ulasim, d.konaklama, d.tasiyan, x.durum], muted: x.stopped }; }),
      pdf: false, html: false }));
    // yönetici özeti
    var DR = { 'Kayıt açıldı': '#b8c0c8', 'Sağlık kontrolü planlandı': '#93c5fd', 'Sağlık kontrolü yapıldı': '#2F6FB0', 'Toplama planlandı': '#86c79c', 'Aşı sürecinde': '#D99A2B',
      'Toplama yapıldı': '#15803d', 'Süreç durdu · iptal': '#A3262A', 'Süreç durdu · erteleme': '#c2410c', 'Süreç durdu · red': '#9D174D', 'Süreç durdu · vazgeçti': '#8a8f98', 'Süreç durdu · hasta ex': '#4b5563' };
    var dash = [DONUT('Donörlerin bugünkü durumu', durumlar.map(function (r) { return [kisaDurum(r[0]), r[1], DR[r[0]]]; }), 'int', { v: list.length, f: 'int', l: 'donör' })];
    if (list.length && dl.length > 1) dash.push(ROW(LINE(dl.baslik + ' · sağlık kontrolü ve toplama', dl, [{ name: 'Sağlık kontrolü', color: '#2F6FB0', values: ay.map(function (a) { return a.sk; }) },
      { name: 'Toplama gerçekleşen', color: '#15803d', values: ay.map(function (a) { return a.ger; }) }]), HB('En çok donör olan hastaneler', ilkN(hs.map(function (r) { return [r.ad, r.a.length]; }), 8).map(function (r) { return [r[0], r[1]]; }), 'int', NAVY)));
    var bul = [];
    if (list.length) {
      bul.push(BUL(list.length + ' donör: ' + cnt(list, topGer) + ' toplama gerçekleşti, ' + cnt(list, topPlan) + ' toplama planlı, ' + dur + ' donörün süreci durdu.'));
      var hT = enCok(hs.filter(function (r) { return r.ad !== 'Belirtilmemiş' && r.ad !== 'Listede olmayan'; }).map(function (r) { return [r.ad, r.a.length]; }));
      if (hT) bul.push(BUL('En çok donör olan hastane: ' + hT[0] + ' (' + hT[1] + ' donör, ' + yz(hT[1], list.length) + ').'));
      var yT = enCok(ys.filter(function (r) { return r.ad !== 'Belirtilmemiş'; }).map(function (r) { return [r.ad, r.a.length]; }));
      if (yT) bul.push(BUL('En sık yöntem: ' + yT[0] + ' (' + yT[1] + ' donör, ' + yz(yT[1], list.length) + ').'));
      var nd = enCok(durumlar.filter(function (r) { return /durdu/.test(r[0]); }));
      if (nd) bul.push(BUL('Süreci duran ' + dur + ' donörün en sık nedeni: ' + nd[0].replace('Süreç durdu · ', '') + ' (' + nd[1] + ').', 'uyari'));
      var ikD = list.filter(function (x) { return x.ankara === 0; }).length;
      if (ikD) bul.push(BUL(DT.ilAd() + ' dışından gelen donör: ' + ikD + ' (' + yz(ikD, list.length) + ').'));
      var ydG = list.filter(function (x) { return x.yd === 1 && topGer(x); }).length;
      if (ydG) bul.push(BUL('Yurt dışı nakil merkezine giden toplama: ' + ydG + ' (' + yz(ydG, cnt(list, topGer)) + ').'));
    }
    var fl = [];
    fl.push('Ölçüt: ' + (RP.OLCUT.filter(function (q) { return q[0] === olcut; })[0] || RP.OLCUT[0])[1] + (o.tumu ? '' : ' dönem içinde'));
    var fx = [];
    if (f.durum && f.durum !== 'all') fx.push('Durum: ' + RP.DONOR_DURUM.filter(function (q) { return q[0] === f.durum; })[0][1]);
    if (f.hastane) fx.push('Hastane: ' + f.hastane);
    if (f.yontem) fx.push('Yöntem: ' + f.yontem);
    if (fx.length) fl.push(fx.join(' · '));
    return { landscape: true, info: fl, blocks: B, dash: dash, bulgular: bul.slice(0, 5), ayrinti: { ad: 'Donör listesi', n: list.length },
      ozet: list.length + ' donör · toplama gerçekleşen ' + cnt(list, topGer) + ' · planlanan ' + cnt(list, topPlan) + ' · süreç durdu ' + dur,
      not: 'Süreç durdu: açıklamasında iptal, erteleme, red, vazgeç ya da hasta ex geçen donörler. Gri satırlar süreci duran donörlerdir.' };
  }

  /* ================= 2 · HARCAMA RAPORU ================= */
  function harcamaRaporu(c, o) {
    var tarihsiz = 0;
    var rows = c.hrows.filter(function (q) {
      if (o.tumu) return true;
      if (q.r.tarih == null) { tarihsiz++; return false; }
      return q.r.tarih >= o.from && q.r.tarih <= o.to;
    });
    var K = HR.KATEGORI, top = sum(rows, function (q) { return q.tutar; });
    var donors = {}; rows.forEach(function (q) { var k = q.x ? q.x.d.id : 'e:' + DT.fold(xtrim(q.r.ad)); var dd = donors[k] || (donors[k] = { x: q.x, ad: q.x ? q.x.d.ad : q.r.ad, kat: {}, toplam: 0, n: 0, gece: 0, rf: '' }); dd.toplam += q.tutar; dd.n++; dd.kat[q.r.kategori] = (dd.kat[q.r.kategori] || 0) + q.tutar; if (q.r.gece) dd.gece += +q.r.gece; var rf = S(q.r.refakatci).toLocaleUpperCase('tr-TR'); if (rf === 'VAR') dd.rf = 'Var'; else if (rf === 'YOK' && dd.rf !== 'Var') dd.rf = 'Yok'; });
    var dlist = Object.keys(donors).map(function (k) { return donors[k]; }).sort(function (a, b) { return b.toplam - a.toplam; });
    var eslesen = dlist.filter(function (d) { return d.x; });
    var dis = sum(rows, function (q) { return q.konum === 'Şehir Dışı' ? q.tutar : 0; });
    var B = [], dl = [], ay = [];
    B.push({ type: 'kpis', items: [
      { v: top, f: 'tl', l: 'Toplam harcama', c: '#A3262A' }, { v: rows.length, f: 'int', l: 'Harcama kalemi', c: NAVY },
      { v: eslesen.length, f: 'int', l: 'Harcama yapılan donör', c: '#2F6FB0' }, { v: div(top, eslesen.length || dlist.length), f: 'tl', l: 'Donör başı ortalama', c: '#D99A2B' },
      { v: div(dis, top), f: 'pct', l: 'Şehir dışı donörlerin payı', c: '#5B3A8C' }, { v: dlist.filter(function (d) { return d.rf === 'Var'; }).length, f: 'int', l: 'Refakatçili donör', c: '#8a8f98' }] });
    // kategori
    var kat = K.map(function (k, i) { var a = rows.filter(function (q) { return q.r.kategori === k; }); return [k, a.length, sum(a, function (q) { return q.tutar; }), KAT_RENK[i]]; });
    rows.forEach(function (q) { if (K.indexOf(q.r.kategori) < 0) { var r = kat.filter(function (z) { return z[0] === (q.r.kategori || 'Diğer'); })[0]; if (!r) { r = [q.r.kategori || 'Diğer', 0, 0, '#8a8f98']; kat.push(r); } r[1]++; r[2] += q.tutar; } });
    B.push(H('Kategoriye göre'));
    B.push(ROW(T({ cols: [col('Kategori'), col('Kalem', 'int'), col('Tutar', 'tl'), col('Pay', 'pct')], rows: kat.map(function (r) { return [r[0], r[1], r[2], div(r[2], top)]; }), tot: ['Toplam', rows.length, top, top ? 1 : null] }),
      { type: 'hbars', rows: kat.map(function (r) { return [r[0], r[2], r[3]]; }), f: 'tl0', xlsx: false }));
    // aylık
    if (rows.length) {
      dl = dilimler(o.tumu ? kapsamHarcama(rows, c).from : o.from, o.tumu ? kapsamHarcama(rows, c).to : o.to);
      ay = dl.map(function (d) { var a = rows.filter(function (q) { return icinde(q.r.tarih, d); }); return { d: d, a: a, t: sum(a, function (q) { return q.tutar; }) }; });
      B.push(H(dl.baslik));
      if (dl.length > 1) B.push({ type: 'bars', labels: ay.map(function (a) { return a.d.ad; }), f: 'tl', series: K.slice(0, 3).map(function (k, i) { return { name: k, color: KAT_RENK[i], values: ay.map(function (a) { return sum(a.a, function (q) { return q.r.kategori === k ? q.tutar : 0; }); }) }; })
        .concat([{ name: 'Diğer kalemler', color: '#8a8f98', values: ay.map(function (a) { return sum(a.a, function (q) { return K.indexOf(q.r.kategori) >= 3 || K.indexOf(q.r.kategori) < 0 ? q.tutar : 0; }); }) }]), xlsx: false });
      B.push(T({ cols: [col(dl.sutun)].concat(K.map(function (k) { return col(k, 'tlz'); }), [col('Toplam', 'tl'), col('Kalem', 'int')]),
        rows: ay.map(function (a) { return [a.d.uzun].concat(K.map(function (k) { return sum(a.a, function (q) { return q.r.kategori === k ? q.tutar : 0; }); }), [a.t, a.a.length]); }),
        tot: ['Toplam'].concat(K.map(function (k) { return sum(rows, function (q) { return q.r.kategori === k ? q.tutar : 0; }); }), [top, rows.length]) }));
    }
    // harcama türü ve ulaşım türü
    var turAd = HR.TURLER.map(function (t) { return t[0]; });
    rows.forEach(function (q) { if (turAd.indexOf(q.r.detay) < 0) turAd.push(q.r.detay); });
    var turler = turAd.map(function (ad) { var a = rows.filter(function (q) { return q.r.detay === ad; }); var t0 = HR.tur(ad); return [ad, t0 ? t0[1] : (a[0] && a[0].r.kategori) || '', a.length, sum(a, function (q) { return q.tutar; })]; }).filter(function (r) { return r[2]; });
    B.push(H('Harcama türü ve ulaşım'));
    B.push(T({ title: 'Harcama türüne göre', cols: [col('Harcama türü'), col('Kategori'), col('Kalem', 'int'), col('Tutar', 'tl'), col('Ortalama', 'tl'), col('Pay', 'pct')],
      rows: turler.map(function (r) { return [r[0], r[1], r[2], r[3], div(r[3], r[2]), div(r[3], top)]; }), tot: ['Toplam', '', rows.length, top, div(top, rows.length), top ? 1 : null] }));
    var ul = HR.ULASIM.map(function (u) { var a = rows.filter(function (q) { return q.r.ulasim === u; }); return [u, a.length, sum(a, function (q) { return q.tutar; })]; }).filter(function (r) { return r[1]; });
    var ulT = sum(ul, function (r) { return r[2]; }), ulN = sum(ul, function (r) { return r[1]; });
    B.push(T({ title: 'Ulaşım türüne göre', cols: [col('Ulaşım türü'), col('Bilet / fiş', 'int'), col('Tutar', 'tl'), col('Ortalama', 'tl'), col('Pay', 'pct')],
      rows: ul.map(function (r) { return [r[0], r[1], r[2], div(r[2], r[1]), div(r[2], ulT)]; }), tot: ['Toplam', ulN, ulT, div(ulT, ulN), ulT ? 1 : null], empty: 'Ulaşım harcaması yok' }));
    // şehir içi / dışı ve iller
    var kon = ['Şehir İçi', 'Şehir Dışı', 'Eşleşmedi'].map(function (k) {
      var a = rows.filter(function (q) { return q.konum === k; }), dn = {}; a.forEach(function (q) { if (q.x) dn[q.x.d.id] = 1; }); var nd = Object.keys(dn).length, t2 = sum(a, function (q) { return q.tutar; });
      return [k === 'Eşleşmedi' ? 'Donörle eşleşmeyen' : k, nd, a.length, t2, div(t2, nd), div(t2, top)];
    }).filter(function (r) { return r[2]; });
    var il = {}; rows.forEach(function (q) { if (!q.x) return; var k = q.x.h.il || '(boş)'; var r = il[k] || (il[k] = { ad: k, dn: {}, t: 0, n: 0 }); r.dn[q.x.d.id] = 1; r.t += q.tutar; r.n++; });
    var iller = Object.keys(il).map(function (k) { var r = il[k]; var nd = Object.keys(r.dn).length; return [r.ad, nd, r.n, r.t, div(r.t, nd)]; }).sort(function (a, b) { return b[3] - a[3]; });
    B.push(H('Şehir içi / şehir dışı ve iller', 'ikamet ili ' + DT.ilAd() + ' olan donör şehir içi sayılır'));
    B.push(T({ cols: [col('Konum'), col('Donör', 'int'), col('Kalem', 'int'), col('Tutar', 'tl'), col('Donör başı', 'tl'), col('Pay', 'pct')], rows: kon }));
    var ilCols = [col('İl'), col('Donör', 'int'), col('Tutar', 'tl'), col('Donör başı', 'tl')], ilRow = function (r) { return [r[0], r[1], r[3], r[4]]; };
    var ilKisa = iller.slice(0, 15).map(ilRow);
    if (iller.length > 16) { var kalan = iller.slice(15), kd = sum(kalan, function (r) { return r[1]; }), kt = sum(kalan, function (r) { return r[3]; }); ilKisa.push({ v: ['Diğer ' + kalan.length + ' il', kd, kt, div(kt, kd)], muted: true }); }
    else ilKisa = iller.map(ilRow);
    B.push(ROW(T({ title: 'İllere göre', cols: ilCols, rows: ilKisa, xlsx: false }),
      { type: 'hbars', title: 'En çok harcama yapılan iller', rows: iller.slice(0, 12).map(function (r) { return [r[0], r[3]]; }), f: 'tl0', color: '#A3262A', xlsx: false }));
    B.push(T({ title: 'İllere göre', cols: ilCols, rows: iller.map(ilRow), pdf: false, html: false }));
    // donör bazında
    B.push(H('Donör bazında', dlist.length + ' donör · tutara göre'));
    B.push(T({ cols: [col('#', 'int', { a: 'r' }), col('Ad soyad'), col('Hasta kodu'), col('İl')].concat(K.map(function (k) { return col(k === 'Akaryakıt / Otopark' ? 'Akaryakıt / otopark' : k, 'tlz'); }), [col('Toplam', 'tl'), col('Kalem', 'int')]),
      rows: dlist.map(function (d, i) { return [i + 1, d.ad, d.x ? d.x.d.hk : 'eşleşmedi', d.x ? d.x.h.il : ''].concat(K.map(function (k) { return d.kat[k] || 0; }), [d.toplam, d.n]); }),
      tot: ['', 'Toplam', '', ''].concat(K.map(function (k) { return sum(rows, function (q) { return q.r.kategori === k ? q.tutar : 0; }); }), [top, rows.length]), xlsx: false, uzun: true, empty: 'Bu dönemde harcama yok' }));
    B.push(T({ sheet: 'Donör bazında', cols: [col('Ad soyad'), col('Hasta kodu'), col('Donör no'), col('İkamet'), col('İl'), col('Konum'), col('Hastane'), col('Yöntem'), col('Durum grubu'), col('Refakatçi'), col('Konaklama gece', 'intz')]
      .concat(K.map(function (k) { return col(k + ' (₺)', 'tl'); }), [col('Toplam (₺)', 'tl'), col('Kalem', 'int')]),
      xw: [24, 12, 18, 22, 14, 11, 18, 12, 18, 10, 10, 14, 14, 14, 14, 14, 15, 8],
      rows: dlist.map(function (d) { var x = d.x, dd = x ? x.d : {}; return [d.ad, x ? dd.hk : 'EŞLEŞMEDİ', dd.dno, dd.ikamet, x ? x.h.il : '', x ? x.h.konum : '', dd.hastane, dd.yontem, x ? x.h.grup : '', d.rf, d.gece].concat(K.map(function (k) { return d.kat[k] || 0; }), [d.toplam, d.n]); }),
      tot: ['Toplam', '', '', '', '', '', '', '', '', '', sum(dlist, function (d) { return d.gece; })].concat(K.map(function (k) { return sum(rows, function (q) { return q.r.kategori === k ? q.tutar : 0; }); }), [top, rows.length]), pdf: false, html: false }));
    // yemek kartı (harcama toplamına dahil değil)
    yemekBolumu(c, o, B, top);
    // harcama satırları
    var det = rows.slice().sort(function (a, b) { return (a.r.tarih || 0) - (b.r.tarih || 0); });
    B.push(Object.assign(H('Harcama satırları', det.length + ' kalem · tarihe göre'), { pdf: o.ayrinti, xlsx: false }));
    B.push(T({ sheet: 'Harcama satırları', cols: [col('Tarih', 'date', { a: 'c' }), col('Donör'), col('Hasta kodu'), col('Harcama türü'), col('Kategori'), col('Ulaşım'), col('Refakatçi'), col('Gece', 'intz'), col('Not', 'txt', { wrap: 2 }), col('Tutar', 'tl')],
      xw: [11, 24, 12, 16, 18, 11, 10, 7, 34, 13],
      rows: det.map(function (q) { var r = q.r; return [r.tarih, q.x ? q.x.d.ad : r.ad, q.x ? q.x.d.hk : 'EŞLEŞMEDİ', r.detay, r.kategori, r.ulasim, r.refakatci, r.gece, r.not, q.tutar]; }),
      tot: ['', 'Toplam', '', '', '', '', '', '', '', top], pdf: o.ayrinti, uzun: true, empty: 'Bu dönemde harcama yok' }));
    var info = [];
    if (tarihsiz) info.push(tarihsiz + ' harcama satırının tarihi olmadığı için rapora girmedi.');
    // yönetici özeti
    var dash = [DONUT('Kategoriye göre harcama', kat.map(function (r) { return [r[0], r[2], r[3]]; }), 'tl0', { v: top, f: 'tl0', l: 'toplam' })];
    if (rows.length && dl.length > 1) dash.push(ROW(LINE(dl.baslik + ' · harcama', dl, [{ name: 'Harcama', color: '#A3262A', values: ay.map(function (a) { return a.t; }) }], 'tl0'),
      HB('En çok harcama yapılan iller', iller.slice(0, 8).map(function (r) { return [r[0], r[3]]; }), 'tl0', '#A3262A')));
    var bul = [];
    if (rows.length) {
      bul.push(BUL('Toplam harcama ' + fmt(top, 'tl') + ': ' + rows.length + ' kalem, ' + (eslesen.length || dlist.length) + ' donör; donör başına ortalama ' + fmt(div(top, eslesen.length || dlist.length), 'tl') + '.'));
      var kT = enCok(kat.map(function (r) { return [r[0], r[2]]; }));
      if (kT) bul.push(BUL('En büyük kalem: ' + kT[0] + ' (' + fmt(kT[1], 'tl0') + ', ' + yz(kT[1], top) + ').'));
      if (dis) bul.push(BUL('Şehir dışından gelen donörlerin harcaması: ' + fmt(dis, 'tl0') + ' (' + yz(dis, top) + ').'));
      if (iller.length) bul.push(BUL('En çok harcama yapılan il: ' + iller[0][0] + ' (' + fmt(iller[0][3], 'tl0') + ', ' + iller[0][1] + ' donör).'));
      var uT = enCok(ul.map(function (r) { return [r[0], r[1]]; }));
      if (uT) bul.push(BUL('En sık ulaşım türü: ' + uT[0] + ' (' + uT[1] + ' bilet / fiş, ' + fmt(ul.filter(function (r) { return r[0] === uT[0]; })[0][2], 'tl0') + ').'));
      var es0 = dlist.length - eslesen.length;
      if (es0) bul.push(BUL(es0 + ' harcama sahibi donör kaydıyla eşleşmedi; şehir içi / dışı ayrımına girmedi.', 'uyari'));
    }
    return { landscape: false, info: info, blocks: B, dash: dash, bulgular: bul.slice(0, 5), ayrinti: { ad: 'Harcama satırları', n: det.length }, ozet: 'Toplam ' + fmt(top, 'tl') + ' · ' + rows.length + ' kalem · ' + eslesen.length + ' donör',
      not: 'Tutarlar harcama satırlarının tarihine göre döneme yazılır. Kategori ve ulaşım türü harcama türünden gelir.' };
  }
  function kapsamHarcama(rows, c) {
    var mn = null, mx = null; rows.forEach(function (q) { var s = q.r.tarih; if (s == null) return; if (mn == null || s < mn) mn = s; if (mx == null || s > mx) mx = s; });
    if (mn == null) mn = mx = c.today;
    return { from: DT.serial(DT.year(mn), DT.month(mn), 1), to: DT.serial(DT.year(mx), DT.month(mx) + 1, 1) - 1 };
  }

  /* ================= 3 · İŞ YÜKÜ VE TAŞIMA ================= */
  var TUR_KISA = { 'Sağlık muayenesi': 'Sağlık k.', 'Aşı': 'Aşı', 'Toplama': 'Toplama', 'Ek test / izlem / diğer bağışçı işi': 'Ek iş / izlem', 'Transfer': 'Transfer',
    'Ürün taşıma – şehir içi': 'Taşıma içi', 'Ürün taşıma – şehir dışı': 'Taşıma dışı', 'Bağışçı kazanımı (saha)': 'Kazanım', 'Kargo / numune gönderimi': 'Kargo',
    'Ofis / lab / koordinasyon': 'Ofis / lab', 'Eğitim / sınav / diğer': 'Eğitim / diğer' };
  var GRUPLAR = ['Bağışçı takibi', 'Transfer', 'Ürün taşıma', 'Bağışçı kazanımı', 'Ofis / lab / koordinasyon', 'Kargo, eğitim ve diğer'];
  var PERS_RENK = ['#2F6FB0'];   // tek ölçü (kişi / yöntem başına sayı): her çubuk aynı renk, ad satırda yazar
  function isYukuRaporu(c, o) {
    var R = DT.isYuku(c.state, c.D, c.pool, o.from, o.to), TS = DT.tasimaStats(c.state, c.D, c.pool, o.from, o.to);
    var turler = (c.state.lists.isTuru || DT.IS_TURU).filter(function (t) { return t !== 'İzin'; });
    var rows = R.rows, toplam = sum(rows, function (r) { return r.toplam; }), aktif = rows.filter(function (r) { return r.toplam > 0 && r.ad !== 'Diğer / listede yok'; });
    var tot = TS.rows.reduce(function (a, r) { return [a[0] + r.ic, a[1] + r.dis, a[2] + r.bizzat, a[3] + r.kurye, a[4] + r.toplam, a[5] + r.benzersiz]; }, [0, 0, 0, 0, 0, 0]);
    var B = [];
    B.push({ type: 'kpis', items: [
      { v: toplam, f: 'int', l: 'Toplam görev', c: NAVY }, { v: aktif.length, f: 'int', l: 'Görev alan personel', c: '#2F6FB0' },
      { v: div(sum(aktif, function (r) { return r.toplam; }), aktif.length), f: 'dec1', l: 'Personel başına görev', c: '#D99A2B' },
      { v: sum(rows, function (r) { return r.gunN; }), f: 'int', l: 'Görevli gün (personel toplamı)', c: '#5B3A8C' },
      { v: tot[4], f: 'int', l: 'Ürün taşıma', c: '#1E6B3A' }, { v: tot[1], f: 'int', l: 'Şehir dışı taşıma', c: '#A3262A' }] });
    B.push(H('Personel iş yükü'));
    B.push(ROW(T({ cols: [col('Personel'), col('Toplam', 'int'), col('Arşivden', 'intz'), col('Programdan', 'intz'), col('Görevli gün', 'intz'), col('Hafta sonu', 'intz'), col('İzin günü', 'intz')],
      rows: rows.map(function (r) { return [r.ad, r.toplam, r.kayit, r.canli, r.gunN, r.hsonuN, r.izinN]; }),
      tot: ['Toplam', toplam, sum(rows, function (r) { return r.kayit; }), sum(rows, function (r) { return r.canli; }), sum(rows, function (r) { return r.gunN; }), sum(rows, function (r) { return r.hsonuN; }), sum(rows, function (r) { return r.izinN; })],
      note: 'Arşivden: Görev Kayıtları (kapatılan haftalar ve Excel’den gelen kayıtlar). Programdan: kapatılmamış haftalardaki görevler; bugünden sonrası plandır.' }),
    { type: 'hbars', rows: rows.filter(function (r) { return r.toplam; }).map(function (r, i) { return [r.ad, r.toplam, PERS_RENK[i % PERS_RENK.length]]; }), f: 'int', xlsx: false }));
    B.push(T({ title: 'Görev türüne göre', cols: [col('Personel')].concat(turler.map(function (t) { return col(TUR_KISA[t] || t, 'intz'); }), [col('Toplam', 'int')]),
      rows: rows.map(function (r) { return [r.ad].concat(turler.map(function (t) { return r.tur[t] || 0; }), [r.toplam]); }),
      tot: ['Toplam'].concat(turler.map(function (t) { return sum(rows, function (r) { return r.tur[t] || 0; }); }), [toplam]) }));
    var named = rows.filter(function (r) { return r.toplam; });
    B.push(H('Ana görev grupları'));
    if (named.length) B.push({ type: 'bars', labels: named.map(function (r) { return r.ad; }), f: 'int', series: GRUPLAR.slice(0, 3).map(function (g, i) { return { name: g, color: ['#2F6FB0', '#1E6B3A', '#8A6D0B'][i], values: named.map(function (r) { return r.ana[g] || 0; }) }; }), xlsx: false });
    B.push(T({ cols: [col('Personel')].concat(GRUPLAR.map(function (g) { return col(g, 'intz'); })), rows: rows.map(function (r) { return [r.ad].concat(GRUPLAR.map(function (g) { return r.ana[g] || 0; })); }),
      tot: ['Toplam'].concat(GRUPLAR.map(function (g) { return sum(rows, function (r) { return r.ana[g] || 0; }); })) }));
    var dl = dilimler(o.from, o.to);
    if (dl.length > 1 && dl.length <= 24) {
      var byP = {}, order = [];
      R.recs.forEach(function (rec) { if (rec.tur === 'İzin') return; var n = DT.inPersonel(c.state.lists, rec.personel) || 'Diğer / listede yok'; if (!byP[n]) { byP[n] = dl.map(function () { return 0; }); order.push(n); } for (var i = 0; i < dl.length; i++) if (icinde(rec.tarih, dl[i])) { byP[n][i]++; break; } });
      var pl = c.state.lists.personel.filter(function (p) { return byP[p]; }).concat(order.filter(function (p) { return c.state.lists.personel.indexOf(p) < 0; }));
      B.push(T({ title: dl.baslik + ' görev sayısı', cols: [col('Personel')].concat(dl.map(function (d) { return col(d.ad, 'intz'); }), [col('Toplam', 'int')]),
        rows: pl.map(function (p) { return [p].concat(byP[p], [sum(byP[p])]); }), tot: ['Toplam'].concat(dl.map(function (d, i) { return sum(pl, function (p) { return byP[p][i]; }); }), [sum(pl, function (p) { return sum(byP[p]); })]) }));
    }
    // taşıma
    B.push(H('Ürün taşıma', TS.n + ' taşıma · yurt dışı hariç'));
    B.push({ type: 'kpis', items: [{ v: tot[0], f: 'int', l: 'Şehir içi', c: '#1E6B3A' }, { v: tot[1], f: 'int', l: 'Şehir dışı', c: '#A3262A' }, { v: tot[2], f: 'int', l: 'Bizzat gitti', c: '#2F6FB0' },
      { v: tot[3], f: 'int', l: 'Kurye karşılama / teslim', c: '#D99A2B' }], per: 4 });
    var sehir = TS.sehirler;
    B.push(ROW(T({ title: 'Personel başına', cols: [col('Personel'), col('Şehir içi', 'intz'), col('Şehir dışı', 'intz'), col('Bizzat', 'intz'), col('Kurye', 'intz'), col('Toplam', 'int'), col('Benzersiz', 'intz')],
      rows: TS.rows.map(function (r) { return [r.ad, r.ic, r.dis, r.bizzat, r.kurye, r.toplam, r.benzersiz]; }), tot: ['Toplam', tot[0], tot[1], tot[2], tot[3], tot[4], tot[5]],
      note: 'Şehir dışında açıklamada “kurye” geçiyorsa kurye karşılama / teslim sayılır.' })));
    B.push(ROW(T({ title: 'Karşı şehir (şehir dışı)', cols: [col('Şehir'), col('Taşıma', 'int')], rows: sehir.map(function (s) { return [s.ad, s.n]; }), empty: 'Şehir dışı taşıma yok' }),
      { type: 'hbars', title: 'Şehirler', rows: sehir.slice(0, 10).map(function (s) { return [s.ad, s.n]; }), f: 'int', color: '#1E6B3A', xlsx: false }));
    // görev kayıtları
    var recs = R.recs.slice().sort(function (a, b) { return a.tarih - b.tarih || S(a.personel).localeCompare(S(b.personel), 'tr'); });
    var kay = function (r) { return r.canli ? 'Program' : S(r.kaynak) || 'Arşiv'; };
    B.push(Object.assign(H('Görev kayıtları', recs.length + ' kayıt'), { pdf: o.ayrinti, xlsx: false }));
    B.push(T({ sheet: 'Görev kayıtları', cols: [col('Tarih', 'date', { a: 'c' }), col('Personel'), col('Görev türü'), col('Açıklama', 'txt', { wrap: 2 }), col('Kaynak')], xw: [11, 16, 30, 70, 12],
      rows: recs.map(function (r) { return [r.tarih, r.personel, r.tur, r.aciklama, kay(r)]; }), pdf: o.ayrinti, uzun: true, empty: 'Bu dönemde görev yok' }));
    // yönetici özeti
    var GR_RENK = ['#2F6FB0', '#C2410C', '#008F99', '#7350B8', '#B7791F', '#8a8f98'];   // son grup: kargo, eğitim ve diğer (gri)
    var dash = [DONUT('Ana görev grupları', GRUPLAR.map(function (g, i) { return [g, sum(rows, function (r) { return r.ana[g] || 0; }), GR_RENK[i]]; }), 'int', { v: toplam, f: 'int', l: 'görev' })];
    var dlY = dilimler(o.from, o.to), gAy = dlY.map(function (d) { return R.recs.filter(function (rec) { return rec.tur !== 'İzin' && icinde(rec.tarih, d); }).length; });
    if (dlY.length > 1 && dlY.length <= 24) dash.push(ROW(LINE(dlY.baslik + ' · görev', dlY, [{ name: 'Görev', color: NAVY, values: gAy }]),
      HB('Personel başına görev', named.map(function (r, i) { return [r.ad, r.toplam, PERS_RENK[i % PERS_RENK.length]]; }), 'int')));
    else dash.push(HB('Personel başına görev', named.map(function (r, i) { return [r.ad, r.toplam, PERS_RENK[i % PERS_RENK.length]]; }), 'int'));
    var bul = [];
    if (toplam) {
      bul.push(BUL(toplam + ' görev, ' + aktif.length + ' personel; personel başına ortalama ' + fmt(div(sum(aktif, function (r) { return r.toplam; }), aktif.length), 'dec1') + ' görev.'));
      var pT = enCok(aktif.map(function (r) { return [r.ad, r.toplam]; }));
      if (pT) bul.push(BUL('En çok görev alan: ' + pT[0] + ' (' + pT[1] + ' görev, ' + yz(pT[1], toplam) + ').'));
      var gT = enCok(GRUPLAR.map(function (g) { return [g, sum(rows, function (r) { return r.ana[g] || 0; })]; }));
      if (gT) bul.push(BUL('En büyük görev grubu: ' + gT[0] + ' (' + yz(gT[1], toplam) + ').'));
      var hs2 = sum(rows, function (r) { return r.hsonuN; });
      if (hs2) bul.push(BUL('Hafta sonu görevli gün (personel toplamı): ' + hs2 + '.', 'uyari'));
    }
    if (tot[4]) bul.push(BUL('Ürün taşıma: ' + tot[4] + ' (şehir içi ' + tot[0] + ', şehir dışı ' + tot[1] + ')' + (TS.sehirler.length ? '; en çok gidilen şehir: ' + TS.sehirler[0].ad + ' (' + TS.sehirler[0].n + ')' : '') + '.'));
    return { landscape: true, info: [], blocks: B, dash: dash, bulgular: bul.slice(0, 5), ayrinti: { ad: 'Görev kayıtları', n: recs.length }, ozet: toplam + ' görev · ' + aktif.length + ' personel · ' + tot[4] + ' ürün taşıma',
      not: 'Görevler Görev Kayıtları’ndan ve kapatılmamış haftalarda programdan sayılır (yurt dışı ürün taşıma hariç).' };
  }

  /* ================= 5 · YEMEK KARTI ================= */
  function ykSatirlar(c, o) {
    return (c.yrows || []).filter(function (q) { return o.tumu || (q.r.tarih >= o.from && q.r.tarih <= o.to); });
  }
  function ykAsamaTablosu(rows, top) {
    var YK = root.YK, dn = function (a) { var m = {}; a.forEach(function (q) { m[q.x ? q.x.d.id : 'e:' + q.r.ad] = 1; }); return Object.keys(m).length; };
    var r = [], notlar = [];
    YK.ASAMA.forEach(function (a) {
      var b = rows.filter(function (q) { return q.asama === a; }), t = sum(b, function (q) { return q.tutar; }), n = dn(b);
      r.push([a, b.length, n, t, div(t, n), div(t, top)]);
      // toplama süreci: Ankara içi / Ankara dışı (gri alt satırlar)
      if (a === 'Toplama süreci' && b.length) YK.ikametDagilim(b).forEach(function (g) {
        var ay = YK.ikametAyrinti(g);
        r.push({ v: ['· ' + g.ad, g.n, g.d, g.t, div(g.t, g.d), div(g.t, top)], muted: true });
        if (ay) notlar.push(g.ad + ': ' + ay);
      });
    });
    return T({ cols: [col('Aşama'), col('Yükleme', 'int'), col('Donör', 'int'), col('Tutar', 'tl'), col('Donör başı', 'tl'), col('Pay', 'pct')], rows: r,
      note: 'Gri satırlar: Toplama süreci ikamete göre' + (notlar.length ? ' (' + notlar.join('; ') + ')' : '') + '.',
      tot: ['Toplam', rows.length, dn(rows), top, div(top, dn(rows)), top ? 1 : null] });
  }
  function ykDonorler(rows) {
    var m = {}, out = [];
    rows.forEach(function (q) {
      var k = q.x ? q.x.d.id : 'e:' + q.r.ad, d = m[k];
      if (!d) { d = m[k] = { x: q.x, ad: q.x ? q.x.d.ad : q.r.ad, tarih: [], t: 0, n: 0, asama: {} }; out.push(d); }
      d.t += q.tutar; d.n++; d.asama[q.asama] = (d.asama[q.asama] || 0) + q.tutar;
      var g = DT.fmtShort(q.r.tarih); if (d.tarih.indexOf(g) < 0) d.tarih.push(g);
    });
    return out;
  }
  function yemekBolumu(c, o, B, hTop) {
    var rows = ykSatirlar(c, o);
    if (!rows.length) return;
    var top = sum(rows, function (q) { return q.tutar; });
    B.push(H('Yemek kartı yüklemeleri', fmt(top, 'tl') + ' · ' + rows.length + ' yükleme'));
    B.push(ykAsamaTablosu(rows, top));
    B.push(NOTE('Yemek kartı yüklemeleri harcama toplamına dahil değildir. Harcama ve yemek kartı birlikte: ' + fmt(hTop + top, 'tl') + '.'));
  }
  function yemekRaporu(c, o) {
    var YK = root.YK, rows = ykSatirlar(c, o).slice().sort(function (a, b) { return a.r.tarih - b.r.tarih || S(a.r.saat).localeCompare(S(b.r.saat)); });
    var top = sum(rows, function (q) { return q.tutar; }), iade = rows.filter(function (q) { return q.tutar < 0; }), es = rows.filter(function (q) { return !q.x; });
    var dl = ykDonorler(rows), eslesen = dl.filter(function (d) { return d.x; });
    var B = [], d0 = [], ay = [];
    B.push({ type: 'kpis', items: [
      { v: top, f: 'tl', l: 'Toplam yükleme', c: '#A3262A' }, { v: rows.length, f: 'int', l: 'Yükleme', c: NAVY },
      { v: dl.length, f: 'int', l: 'Donör', c: '#2F6FB0' }, { v: div(top, dl.length), f: 'tl', l: 'Donör başı ortalama', c: '#D99A2B' },
      { v: sum(iade, function (q) { return q.tutar; }), f: 'tl', l: 'İade / geri çekim (' + iade.length + ')', c: '#8a8f98' }, { v: es.length, f: 'int', l: 'Donörü bulunamayan yükleme', c: '#5B3A8C' }] });
    B.push(H('Aşamalara göre', 'yükleme tarihi donörün sağlık kontrolü, aşı ve toplama tarihlerine göre'));
    B.push(ROW(ykAsamaTablosu(rows, top), { type: 'hbars', rows: YK.ASAMA.map(function (a) { return [a, sum(rows, function (q) { return q.asama === a ? q.tutar : 0; }), YK.RENK[a]]; }), f: 'tl0', xlsx: false }));
    if (rows.length) {
      d0 = dilimler(o.tumu ? rows[0].r.tarih : o.from, o.tumu ? rows[rows.length - 1].r.tarih : o.to);
      ay = d0.map(function (d) { var a = rows.filter(function (q) { return icinde(q.r.tarih, d); }); return { d: d, a: a }; });
      B.push(H(d0.baslik));
      if (d0.length > 1) B.push({ type: 'bars', labels: ay.map(function (a) { return a.d.ad; }), f: 'tl', xlsx: false,
        series: YK.ASAMA.map(function (a) { return { name: a, color: YK.RENK[a], values: ay.map(function (z) { return sum(z.a, function (q) { return q.asama === a ? q.tutar : 0; }); }) }; }) });
      B.push(T({ cols: [col(d0.sutun)].concat(YK.ASAMA.map(function (a) { return col(a, 'tlz'); }), [col('Toplam', 'tl'), col('Yükleme', 'int')]),
        rows: ay.map(function (z) { return [z.d.uzun].concat(YK.ASAMA.map(function (a) { return sum(z.a, function (q) { return q.asama === a ? q.tutar : 0; }); }), [sum(z.a, function (q) { return q.tutar; }), z.a.length]); }),
        tot: ['Toplam'].concat(YK.ASAMA.map(function (a) { return sum(rows, function (q) { return q.asama === a ? q.tutar : 0; }); }), [top, rows.length]) }));
    }
    // her aşama için donörler (alt başlıklar)
    YK.ASAMA.forEach(function (a) {
      var b = rows.filter(function (q) { return q.asama === a; });
      if (!b.length) return;
      var ikS = { ank: 0, dis: 1, '': 2 }, tsur = a === 'Toplama süreci';
      var dd = ykDonorler(b).sort(function (p, q) { return (tsur ? ikS[YK.ikamet(p.x)] - ikS[YK.ikamet(q.x)] : 0) || q.t - p.t; }), t = sum(b, function (q) { return q.tutar; });
      var ikD = tsur ? YK.ikametDagilim(b) : [];
      B.push(H(a, fmt(t, 'tl') + ' · ' + dd.length + ' donör · ' + b.length + ' yükleme' + (ikD.length ? ' · ' + ikD.map(function (g) { return g.ad + ' ' + g.d + ' donör ' + fmt(g.t, 'tl0'); }).join(', ') : '')));
      B.push(T({ cols: [col('Ad soyad'), col('Hasta kodu'), col('İkamet'), col('Süreç'), col('Yükleme günleri', 'txt', { wrap: 2 }), col('Yükleme', 'int'), col('Tutar', 'tl')],
        rows: dd.map(function (d) {
          var q0 = b.filter(function (q) { return (q.x ? q.x.d.id : 'e:' + q.r.ad) === (d.x ? d.x.d.id : 'e:' + d.ad); })[0], ikn = YK.ikametNot(d.x, !!(q0 && /^Kemik iliği/.test(q0.sebep)));
          return { v: [d.ad, d.x ? d.x.d.hk : 'bulunamadı', d.x ? YK.ikametAd(d.x) + (ikn ? ' · ' + ikn : '') : '', q0 ? q0.sebep : '', d.tarih.join(', '), d.n, d.t], muted: !d.x };
        }),
        tot: ['Toplam', '', '', '', '', b.length, t] }));
    });
    // donör bazında (Excel) ve yüklemeler
    B.push(T({ sheet: 'Donör bazında', cols: [col('Ad soyad'), col('Hasta kodu'), col('Donör no'), col('Hastane'), col('Yöntem'), col('İkamet'), col('Sağlık kontrolü', 'date'), col('Toplama', 'date')]
      .concat(YK.ASAMA.map(function (a) { return col(a, 'tl'); }), [col('Toplam', 'tl'), col('Yükleme', 'int')]), xw: [24, 12, 18, 18, 12, 22, 12, 12, 14, 14, 14, 12, 14, 9],
      rows: dl.sort(function (p, q) { return q.t - p.t; }).map(function (d) { var x = d.x, dd = x ? x.d : {}, ikn = YK.ikametNot(x); return [d.ad, x ? dd.hk : 'BULUNAMADI', dd.dno, dd.hastane, dd.yontem, x ? YK.ikametAd(x) + (ikn ? ' · ' + ikn : '') : '', dd.sk, dd.top].concat(YK.ASAMA.map(function (a) { return d.asama[a] || 0; }), [d.t, d.n]); }),
      tot: ['Toplam', '', '', '', '', '', '', ''].concat(YK.ASAMA.map(function (a) { return sum(rows, function (q) { return q.asama === a ? q.tutar : 0; }); }), [top, rows.length]), pdf: false, html: false }));
    B.push(Object.assign(H('Yüklemeler', rows.length + ' yükleme · tarihe göre'), { pdf: o.ayrinti, xlsx: false }));
    B.push(T({ sheet: 'Yüklemeler', cols: [col('Tarih', 'date', { a: 'c' }), col('Saat', 'txt', { a: 'c' }), col('Ad soyad'), col('Hasta kodu'), col('Aşama'), col('Açıklama', 'txt', { wrap: 2 }), col('Tutar', 'tl')],
      xw: [11, 7, 24, 12, 16, 70, 12],
      rows: rows.map(function (q) { var r = q.r; return { v: [r.tarih, r.saat, q.x ? q.x.d.ad : r.ad, q.x ? q.x.d.hk : 'bulunamadı', q.asama, r.aciklama || r.aciklama2, q.tutar], muted: q.tutar < 0 }; }),
      tot: ['', '', 'Toplam', '', '', '', top], pdf: o.ayrinti, uzun: true, empty: 'Bu dönemde yemek kartı yüklemesi yok' }));
    // yönetici özeti
    var asT = YK.ASAMA.map(function (a) { return [a, sum(rows, function (q) { return q.asama === a ? q.tutar : 0; }), YK.RENK[a]]; });
    var dash = [DONUT('Aşamalara göre yükleme', asT, 'tl0', { v: top, f: 'tl0', l: 'toplam' })];
    if (rows.length && d0.length > 1) dash.push(LINE(d0.baslik + ' · yükleme', d0, [{ name: 'Yükleme', color: '#A3262A', values: ay.map(function (z) { return sum(z.a, function (q) { return q.tutar; }); }) }], 'tl0'));
    var bul = [];
    if (rows.length) {
      bul.push(BUL('Toplam ' + fmt(top, 'tl') + ': ' + rows.length + ' yükleme, ' + dl.length + ' donör; donör başına ' + fmt(div(top, dl.length), 'tl') + '.'));
      var aT = enCok(asT);
      if (aT) bul.push(BUL('En büyük aşama: ' + aT[0] + ' (' + fmt(aT[1], 'tl0') + ', ' + yz(aT[1], top) + ').'));
      var tsD = YK.ikametDagilim(rows.filter(function (q) { return q.asama === 'Toplama süreci'; }));
      if (tsD.length) bul.push(BUL('Toplama süreci: ' + tsD.map(function (g) { var ay = YK.ikametAyrinti(g); return g.ad + ' ' + g.d + ' donör ' + fmt(g.t, 'tl0') + (ay ? ' (' + ay + ')' : ''); }).join('; ') + '.'));
      if (iade.length) bul.push(BUL(iade.length + ' iade / geri çekim: ' + fmt(sum(iade, function (q) { return q.tutar; }), 'tl') + '.', 'uyari'));
      if (es.length) bul.push(BUL(es.length + ' yüklemenin donörü bulunamadı; aşaması belirlenemedi.', 'uyari'));
    }
    return { landscape: false, info: [], blocks: B, dash: dash, bulgular: bul.slice(0, 5), ayrinti: { ad: 'Yüklemeler', n: rows.length },
      ozet: 'Toplam ' + fmt(top, 'tl') + ' · ' + rows.length + ' yükleme · ' + dl.length + ' donör · ' + YK.ASAMA.map(function (a) {
        var ta = sum(rows, function (q) { return q.asama === a ? q.tutar : 0; }), ank = a === 'Toplama süreci' ? YK.ikametDagilim(rows.filter(function (q) { return q.asama === a; })).filter(function (g) { return g.k === 'ank'; })[0] : null;
        return a + ' ' + fmt(ta, 'tl0') + (ank ? ' (' + DT.ilIciAd() + ' ' + fmt(ank.t, 'tl0') + ')' : '');
      }).join(' · '),
      not: 'Aşama, yükleme tarihinin donörün tarihlerine göre bulunur: sağlık kontrolünden 3 gün önce – 2 gün sonra “Sağlık kontrolü”; aşı başlangıcından (kemik iliğinde toplamadan) 3 gün önce – toplamadan 3 gün sonra toplama dönemi. Toplama döneminde aşı günlerinde yükleme varsa “Aşı + toplama”, yalnızca toplama günlerinde ise “Toplama süreci”. Uymayanlar “Diğer”dir; aşama yükleme listesinden elle değiştirilebilir. ' +
        'Toplama süreci ikamete göre ayrılır: ' + DT.ilIciAd() + ' ve ' + DT.ilDisiAd() + ' (aşıyı ' + DT.ilDe() + ' yapmayan: kemik iliği, aşı kendi ilinde); ikametinde ' + DT.ilAd() + ' geçen donör ' + DT.ilIciAd() + ' sayılır.' };
  }

  /* ================= 4 · DASHBOARD ÖZETİ ================= */
  function ozetRaporu(c, o) {
    var t = c.today, R = DT.dashboard(c.state, c.D, c.pool, { today: t, from: o.from, to: o.to, esik: c.state.settings.esik });
    var IY = DT.isYuku(c.state, c.D, c.pool, o.from, o.to), TS = DT.tasimaStats(c.state, c.D, c.pool, o.from, o.to);
    var hr = c.hrows.filter(function (q) { return o.tumu || (q.r.tarih != null && q.r.tarih >= o.from && q.r.tarih <= o.to); });
    var htop = sum(hr, function (q) { return q.tutar; }), gorev = sum(IY.rows, function (r) { return r.toplam; });
    var B = [];
    B.push({ type: 'kpis', items: [
      { v: R.kayitli, f: 'int', l: 'Kayıtlı donör', c: NAVY, kars: false }, { v: R.skYap, f: 'int', l: 'Sağlık kontrolü yapılan', c: '#2F6FB0', y: 1 },
      { v: R.topGer, f: 'int', l: 'Toplama gerçekleşen', c: '#15803d', y: 1 }, { v: R.topPlan, f: 'int', l: 'Planlanan toplama', c: '#86c79c', kars: false },
      { v: R.durdu, f: 'int', l: 'Süreç durdu', c: '#8a8f98', y: -1 }, { v: R.oran, f: 'pct', l: 'Gerçekleşme oranı', c: '#D99A2B', y: 1 },
      { v: gorev, f: 'int', l: 'Personel görevi', c: '#5B3A8C' }, { v: htop, f: 'tl0', l: 'Donör harcaması', c: '#A3262A' }] });
    if (o.onceki) return { landscape: false, info: [], blocks: B, ozet: '' };
    var dl = dilimler(o.from, o.to), D = c.D;
    var cnt = function (fn) { var n = 0; D.forEach(function (x) { if (fn(x)) n++; }); return n; };
    var ay = dl.map(function (d) {
      return { d: d, sk: cnt(function (x) { return x.d.sk != null && !x.skYapilmadi && icinde(x.d.sk, d); }),
        ger: cnt(function (x) { return x.d.top != null && !x.stopped && x.d.top <= t && icinde(x.d.top, d); }),
        plan: cnt(function (x) { return x.d.top != null && !x.stopped && x.d.top > t && icinde(x.d.top, d); }) };
    });
    B.push(H(dl.baslik, 'sağlık kontrolü ve toplama'));
    if (dl.length > 1) B.push({ type: 'bars', labels: ay.map(function (a) { return a.d.ad; }), f: 'int', h: 110, series: [
      { name: 'Sağlık kontrolü', color: '#2F6FB0', values: ay.map(function (a) { return a.sk; }) },
      { name: 'Toplama gerçekleşen', color: '#15803d', values: ay.map(function (a) { return a.ger; }) },
      { name: 'Planlanan toplama', color: '#86c79c', values: ay.map(function (a) { return a.plan; }) }], xlsx: false });
    B.push(Object.assign(T({ title: dl.baslik, cols: [col(dl.sutun), col('Sağlık kontrolü', 'int'), col('Toplama gerçekleşen', 'int'), col('Planlanan toplama', 'int')],
      rows: ay.map(function (a) { return [a.d.uzun, a.sk, a.ger, a.plan]; }) }), { pdf: dl.length === 1, html: dl.length === 1 }));
    B.push(H('Toplama ve süreç'));
    B.push(ROW(T({ title: 'Toplama gerçekleşme', cols: [col('Durum'), col('Donör', 'int')], rows: [['Gerçekleşen', R.topGer], ['Planlanan', R.topPlan], ['İptal · hasta ex', R.iptal], ['Erteleme', R.ertele], ['Red', R.red], ['Vazgeçme', R.vazgec]],
      tot: ['Gerçekleşme oranı', R.oran == null ? '–' : fmt(R.oran, 'pct')] }),
    T({ title: 'Şehir içi / şehir dışı', cols: [col('İkamet'), col('Sağlık kontrolü', 'int'), col('Toplama', 'int')], rows: [[DT.ilIciAd(), R.skAnk, R.topAnk], [DT.ilDisiAd(), R.skDis, R.topDis]],
      note: 'İkametinde “' + DT.ilAd() + '” geçen donör şehir içi sayılır.' })));
    var nt = sum(R.nedenler, function (n) { return n.n; }), nk = R.nakil;
    B.push(ROW(T({ title: 'Süreç durma nedenleri', cols: [col('Neden'), col('Donör', 'int'), col('Pay', 'pct')], rows: R.nedenler.filter(function (n) { return n.n; }).map(function (n) { return [n.ad, n.n, div(n.n, nt)]; }), tot: ['Toplam', nt, nt ? 1 : null], empty: 'Süreci duran donör yok' }),
      T({ title: 'Nakil merkezi', cols: [col('Nakil merkezi'), col('Gerçekleşen', 'int'), col('Planlanan', 'int')], rows: [['Yurt içi', nk.yiGer, nk.yiPlan], ['Yurt dışı', nk.ydGer, nk.ydPlan], ['Girilmemiş', nk.yokGer, nk.yokPlan]].filter(function (r) { return r[1] || r[2]; }),
        note: R.ulkeler.length ? 'Yurt dışı: ' + R.ulkeler.map(function (u) { return u.ad + ' ' + u.n; }).join(', ') : '' })));
    B.push(H('Hastane ve yöntem'));
    var hs = R.hastane.filter(function (r) { return r.sk || r.top; }), sure = {}; R.sureHastane.forEach(function (s) { sure[s.ad] = s; });
    B.push(T({ cols: [col('Hastane'), col('Sağlık k. yapılan', 'intz'), col('Toplama gerç.', 'intz'), col('Ort. süreç (gün)', 'dec1'), col('En kısa', 'int'), col('En uzun', 'int')],
      rows: hs.map(function (r) { var s = sure[r.ad] || {}; return [r.ad, r.sk, r.top, s.ort, s.min, s.max]; }), tot: ['Toplam', R.skYap, R.topGer, R.sureTum.ort, R.sureTum.min, R.sureTum.max],
      note: 'Süreç süresi: sağlık kontrolünden toplamaya geçen gün. ' + R.esikAsan + ' süreç ' + R.esik + ' günü aştı.' }));
    var yon = R.yontem.filter(function (r) { return r.n; });
    B.push(ROW(T({ title: 'Yöntem', cols: [col('Yöntem'), col('Donör', 'int')], rows: yon.map(function (r) { return [r.ad, r.n]; }) }),
      { type: 'hbars', title: 'Yönteme göre donör', rows: yon.map(function (r, i) { return [r.ad, r.n, PERS_RENK[i % PERS_RENK.length]]; }), f: 'int', xlsx: false }));
    // personel
    var tsBy = {}; TS.rows.forEach(function (r) { tsBy[r.ad] = r; });
    var pr = IY.rows.map(function (r) { var s = tsBy[r.ad] || {}; return [r.ad, r.toplam, r.tur['Sağlık muayenesi'] || 0, r.tur['Aşı'] || 0, r.tur['Toplama'] || 0, s.toplam || 0, r.gunN]; });
    TS.rows.forEach(function (r) { if (!IY.rows.some(function (q) { return q.ad === r.ad; })) pr.push([r.ad, 0, 0, 0, 0, r.toplam, 0]); });
    B.push(H('Personel', gorev + ' görev · ' + TS.n + ' ürün taşıma'));
    B.push(T({ cols: [col('Personel'), col('Görev', 'int'), col('Sağlık kontrolü', 'intz'), col('Aşı', 'intz'), col('Toplama', 'intz'), col('Ürün taşıma', 'intz'), col('Görevli gün', 'intz')], rows: pr.filter(function (r) { return r[1] || r[5]; }),
      tot: ['Toplam', gorev, sum(pr, function (r) { return r[2]; }), sum(pr, function (r) { return r[3]; }), sum(pr, function (r) { return r[4]; }), TS.n, sum(pr, function (r) { return r[6]; })] }));
    // harcama
    var K = HR.KATEGORI, kat = K.map(function (k, i) { return [k, sum(hr, function (q) { return q.r.kategori === k ? q.tutar : 0; }), KAT_RENK[i]]; });
    var dn = {}; hr.forEach(function (q) { if (q.x) dn[q.x.d.id] = 1; }); var nd = Object.keys(dn).length;
    B.push(H('Donör harcaması', fmt(htop, 'tl') + ' · ' + hr.length + ' kalem · ' + nd + ' donör'));
    var kon = ['Şehir İçi', 'Şehir Dışı'].map(function (k) { var a = hr.filter(function (q) { return q.konum === k; }), d2 = {}; a.forEach(function (q) { d2[q.x.d.id] = 1; }); var tt = sum(a, function (q) { return q.tutar; }); return [k, Object.keys(d2).length, tt, div(tt, Object.keys(d2).length)]; });
    B.push(ROW(T({ title: 'Kategoriye göre', cols: [col('Kategori'), col('Tutar', 'tl'), col('Pay', 'pct')], rows: kat.map(function (r) { return [r[0], r[1], div(r[1], htop)]; }), tot: ['Toplam', htop, htop ? 1 : null] }),
      T({ title: 'Şehir içi / dışı', cols: [col('Konum'), col('Donör', 'int'), col('Tutar', 'tl'), col('Donör başı', 'tl')], rows: kon, tot: ['Toplam', nd, htop, div(htop, nd)] })));
    yemekBolumu(c, o, B, htop);
    // bütün veriler: diğer raporların özetleri (KPI, öne çıkanlar, ilk grafik)
    var bulT = [], o2 = Object.assign({}, o, { ayrinti: false, genel: true });
    [['surec', surecRaporu, 'Donör süreci', function (m) { return true; }],
      ['durma', durmaRaporu, 'İptal · red · erteleme', function (m) { return m.n || m.nE; }],
      ['eslesme', eslesmeRaporu, 'Eşleşme', function (m) { return c.es && c.es.kayitlar && c.es.kayitlar.length; }],
      ['sonizlem', sonIzlemRaporu, 'Son izlem görevleri', function (m) { return m.ayrinti && m.ayrinti.n; }],
      ['gunici', gunIciRaporu, 'Gün içi takip', function (m) { return m.gunSay; }],
      ['asidis', asiDisRaporu, 'Şehir dışı aşı', function (m) { return m.ayrinti && m.ayrinti.n; }],
      ['dli', dliRaporu, 'DLİ ödemeleri', function (m) { return m.ayrinti && m.ayrinti.n; }],
      ['mesai', mesaiRaporu, 'Personel mesai', function (m) { return m.blocks[0] && m.blocks[0].items && m.blocks[0].items.some(function (it) { return it.v; }) && (m.bulgular || []).length; }]
    ].forEach(function (z) {
      var sm;
      try { sm = z[1](c, o2); } catch (e) { return; }
      if (!sm || !z[3](sm)) return;
      var kp2 = sm.blocks[0] && sm.blocks[0].type === 'kpis' ? Object.assign({}, sm.blocks[0], { per: 4 }) : null;
      B.push(H(z[2], (sm.ozet || '').slice(0, 110)));
      if (kp2) B.push(kp2);
      var b3 = (sm.bulgular || []).slice(0, 3), g1 = (sm.dash || [])[0];
      if (b3.length || g1) B.push(ROW(b3.length ? { type: 'bulgular', title: 'Öne çıkanlar', items: b3 } : null, g1 || null));
      if (b3[0]) bulT.push(BUL(z[2] + ': ' + b3[0].t.charAt(0).toLocaleLowerCase('tr') + b3[0].t.slice(1), b3[0].k));
    });
    // yönetici özeti
    var dash = [DONUT('Toplama gerçekleşme', [['Gerçekleşen', R.topGer, '#15803d'], ['Planlanan', R.topPlan, '#86c79c'], ['İptal · hasta ex', R.iptal, '#A3262A'], ['Erteleme', R.ertele, '#c2410c'],
      ['Red', R.red, '#9D174D'], ['Vazgeçme', R.vazgec, '#8a8f98']], 'int', { v: R.oran, f: 'pct', l: 'gerçekleşme' })];
    if (dl.length > 1) dash.push(ROW(LINE(dl.baslik + ' · sağlık kontrolü ve toplama', dl, [{ name: 'Sağlık kontrolü', color: '#2F6FB0', values: ay.map(function (a) { return a.sk; }) },
      { name: 'Toplama gerçekleşen', color: '#15803d', values: ay.map(function (a) { return a.ger; }) }]), DONUT('Donör harcaması · kategori', kat.map(function (r) { return [r[0], r[1], r[2]]; }), 'tl0', { v: htop, f: 'tl0', l: 'toplam' })));
    var bul = [BUL(R.skYap + ' sağlık kontrolü yapıldı, ' + R.topGer + ' toplama gerçekleşti (gerçekleşme ' + fmt(R.oran, 'pct') + '); ' + R.durdu + ' donörün süreci durdu.')];
    if (htop) bul.push(BUL('Donör harcaması ' + fmt(htop, 'tl0') + ' (' + nd + ' donör); personel ' + gorev + ' görev, ' + TS.n + ' ürün taşıma.'));
    bul = bul.concat(bulT);
    return { landscape: false, info: [], blocks: B, dash: dash, bulgular: bul.slice(0, 6),
      ozet: R.topGer + ' toplama gerçekleşti · ' + R.topPlan + ' planlı · ' + R.durdu + ' süreç durdu · ' + gorev + ' görev · harcama ' + fmt(htop, 'tl0'),
      not: 'Sayılar sağlık kontrolü ve toplama tarihine göre döneme yazılır. Süreç durdu: açıklamasında iptal, erteleme, red, vazgeç ya da hasta ex geçen donörler (toplama sayılarına dahil değildir).' };
  }

  /* ================= 6 · PERSONEL MESAİ ================= */
  // süreler dakika tutulur, raporda saat (iki ondalık) yazılır
  var sa = function (min) { return min == null ? null : Math.round(min / 60 * 100) / 100; };
  function mesaiRaporu(c, o) {
    var MS = root.MS, ctx = MS.ctx(c.state, c.today), m = ctx.m;
    var R = MS.donem(ctx, o.from, o.to, { gunler: true }), Tt = MS.toplam(R), e = R.etkin, G = MS.gorevOzet(ctx, o.from, o.to);
    var B = [], info = [];
    if (e && (e.from !== o.from || e.to !== o.to)) info.push('Hesaplanan günler: ' + DT.fmt(e.from) + ' – ' + DT.fmt(e.to) + ' (takip başlangıcı ve saat girilen son günle sınırlı)');
    if (Tt.girilmemis + Tt.gorevBos) info.push('Saati girilmemiş ' + (Tt.girilmemis + Tt.gorevBos) + ' kişi-gün hesaba girmedi (zorunlu saate de fazla mesaiye de).');
    if (!e) info.push('Bu dönemde hesaplanacak gün yok: takip başlangıcından önce ya da saat girilen son günden sonra.');
    B.push({ type: 'kpis', items: [
      { v: sa(Tt.fazla), f: 'sa', l: 'Fazla mesai (saat)', c: '#B4570B', y: -1 }, { v: sa(Tt.netTatil), f: 'sa', l: 'Resmi tatilde çalışma (saat)', c: '#A3262A' },
      { v: sa(Tt.eksik), f: 'sa', l: 'Eksik (saat)', c: '#8a8f98', y: -1 }, { v: Tt.yemek, f: 'int', l: 'Yemek hakkı', c: '#2F6FB0' },
      { v: Tt.cmt + Tt.paz, f: 'int', l: 'Hafta sonu çalışılan gün', c: '#5B3A8C', y: -1 }, { v: Tt.dinlenme, f: 'int', l: '12 saat dinlenme ihlali', c: '#c62828', y: -1 }] });
    B.push(H('Personel bazında', e ? DT.fmt(e.from) + ' – ' + DT.fmt(e.to) : ''));
    B.push(T({ cols: [col('Personel'), col('Net', 'sa'), col('Zorunlu', 'sa'), col('Fazla mesai', 'sa'), col('Eksik', 'saz'), col('Tatil mesaisi', 'saz'), col('Yemek', 'intz'), col('Cmt', 'intz'), col('Paz', 'intz'),
      col('İzin günü', 'intz'), col('Görev günü', 'intz'), col('Girilmemiş', 'intz'), col('Dinlenme ihlali', 'intz')],
      rows: R.map(function (r) { return [r.p, sa(r.net), sa(r.zor), sa(r.fazla), sa(r.eksik), sa(r.netTatil), r.yemek, r.cmt, r.paz, r.izinGun, r.gorevGun, r.girilmemis, r.dinlenme]; }),
      tot: ['Toplam', sa(Tt.net), sa(Tt.zor), sa(Tt.fazla), sa(Tt.eksik), sa(Tt.netTatil), Tt.yemek, Tt.cmt, Tt.paz, Tt.izinGun, Tt.gorevGun, Tt.girilmemis, Tt.dinlenme], empty: 'Takip edilen personel yok' }));
    if (Tt.fazla) B.push({ type: 'hbars', title: 'Fazla mesai (saat)', rows: R.map(function (r, i) { return [r.p, sa(r.fazla), PERS_RENK[i % PERS_RENK.length]]; }), f: 'sa', xlsx: false });
    if (e) {
      // 45 günden uzunsa kullanıcının ay dönemlerine (Ay tarihleri), kısaysa haftalara göre
      var aylik = e.to - e.from + 1 > MS.UZUN || (o.to - o.from + 1 > MS.UZUN && MS.aylarArasi(m, e.from, e.to).length > 1);
      var dl = aylik ? MS.aylarArasi(m, e.from, e.to).map(function (a) { return { bas: a.from, son: a.to, uzun: a.ad + ' · ' + DT.fmtShort(a.from) + '–' + DT.fmtShort(a.to) }; }) : dilimler(e.from, e.to);
      if (aylik) { dl.tur = 'ay'; dl.baslik = 'Aylara göre'; dl.sutun = 'Ay'; }
      if (dl.length > 1) {
        var Sx = dl.map(function (d) { return MS.donem(ctx, d.bas, d.son); });
        B.push(H(dl.baslik + ' fazla mesai', 'saat'));
        B.push(T({ cols: [col(dl.sutun)].concat(R.map(function (r) { return col(r.p, 'saz'); }), [col('Toplam', 'sa')]),
          rows: dl.map(function (d, i) { return [d.uzun].concat(Sx[i].map(function (r) { return sa(r.fazla); }), [sa(MS.toplam(Sx[i]).fazla)]); }),
          note: dl.tur === 'hafta' && MS.fzKural(m)[0] === 'ay' ? 'Her hafta kendi zorunlu saatiyle hesaplanır. Dönemin fazla mesaisi ayın bütünüyle hesaplandığından (kısa günün eksiği düşülür) haftaların toplamı daha yüksek çıkabilir.' :
            'Satırların toplamı dönemin fazla mesaisidir.' }));
      }
    }
    var gl = m.gorev.filter(function (g) { return g.bas != null && g.bas >= o.from && g.bas <= o.to; }).sort(function (a, b) { return a.bas - b.bas; });
    if (gl.length) {
      B.push(H('Görevlendirme', gl.length + ' görev'));
      B.push(T({ cols: [col('Personel'), col('Görev', 'intz'), col('Ürün taşıma', 'intz'), col('Kalmalı', 'intz'), col('Konaklama gecesi', 'intz'), col('Günübirlik', 'intz')],
        rows: G.filter(function (r) { return r.n; }).map(function (r) { return [r.p, r.n, r.tasima, r.kalmali, r.gece, r.gunubirlik]; }),
        tot: ['Toplam', gl.length, sum(G, function (r) { return r.tasima; }), sum(G, function (r) { return r.kalmali; }), sum(G, function (r) { return r.gece; }), sum(G, function (r) { return r.gunubirlik; })] }));
      B.push(T({ sheet: 'Görevlendirme', cols: [col('Personel'), col('Başlangıç', 'date', { a: 'c' }), col('Bitiş', 'date', { a: 'c' }), col('Gün', 'int'), col('Görev türü'), col('Gidilen yer'), col('Not', 'txt', { wrap: 2 })],
        xw: [14, 11, 11, 6, 18, 22, 40],
        rows: gl.map(function (g) { var bit = g.bit != null && g.bit >= g.bas ? g.bit : g.bas; return [g.p, g.bas, bit, bit - g.bas + 1, g.tur, g.yer, g.not]; }) }));
    }
    // gün gün kayıtlar
    var det = [], sira = function (p) { for (var i = 0; i < m.personel.length; i++) if (eqi(m.personel[i], p)) return i; return 99; };
    R.forEach(function (r) {
      r.gunler.forEach(function (g) {
        var bos = g.bos === 'gir' && g.s !== c.today;
        if (!g.rec && !g.gorev && !bos) return;
        var ek = [];
        if (g.izin) ek.push(root.MS.izinAd(g.izin.t) + (g.izin.s ? ' ' + String(g.izin.s).replace('.', ',') + ' sa' : ''));
        if (g.gorev) ek.push('Görev' + (g.gorev.yer ? ': ' + g.gorev.yer : ''));
        if (g.tatil) ek.push(g.tatil.ad);
        var uy = [];
        if (g.dinlenme != null) uy.push('dinlenme ' + fmt(sa(g.dinlenme), 'sa') + ' sa');
        if (g.cakisma) uy.push('çakışan saat');
        det.push({ v: [g.s, DT.gun(g.s), r.p, root.MS.aralikYazi(g.rec) || (bos ? 'girilmedi' : ''), g.brut ? sa(g.net) : null, g.bos ? null : sa(g.hes), g.bos ? null : g.tatil && g.tatil.tur === 'tam' ? sa(g.net) : sa(g.net - g.hes), g.yemek,
          ek.join(' · '), [g.not].concat(uy).filter(Boolean).join(' · ')], muted: bos, k: sira(r.p) });
      });
    });
    det.sort(function (a, b) { return a.v[0] - b.v[0] || a.k - b.k; });
    B.push(Object.assign(H('Günlük kayıtlar', det.length + ' kişi-gün · tarihe göre'), { pdf: o.ayrinti, xlsx: false }));
    B.push(T({ sheet: 'Günlük kayıtlar', cols: [col('Tarih', 'date', { a: 'c' }), col('Gün'), col('Personel'), col('Giriş – çıkış', 'txt', { wrap: 2 }), col('Net', 'saz'), col('Zorunlu', 'saz'), col('Fark', 'saz'),
      col('Yemek', 'intz'), col('İzin · görev · tatil', 'txt', { wrap: 2 }), col('Not · uyarı', 'txt', { wrap: 2 })],
      xw: [11, 10, 12, 26, 8, 8, 8, 7, 24, 44], rows: det, pdf: o.ayrinti, uzun: true, empty: 'Bu dönemde mesai kaydı yok' }));
    // yönetici özeti
    var dash = [DONUT('Fazla mesai · personel', R.map(function (r, i) { return [r.p, sa(r.fazla), PERS_RENK[i % PERS_RENK.length]]; }), 'sa', { v: sa(Tt.fazla), f: 'sa', l: 'saat' })];
    dash.push(ROW(HB('Net çalışma (saat)', R.map(function (r, i) { return [r.p, sa(r.net), PERS_RENK[i % PERS_RENK.length]]; }), 'sa'),
      HB('Hafta sonu çalışılan gün', R.map(function (r, i) { return [r.p, r.cmt + r.paz, PERS_RENK[i % PERS_RENK.length]]; }), 'int')));
    var bul = [];
    if (R.length && e) {
      bul.push(BUL('Toplam fazla mesai ' + fmt(sa(Tt.fazla), 'sa') + ' saat' + (Tt.netTatil ? ' (resmi tatilde ' + fmt(sa(Tt.netTatil), 'sa') + ' saat)' : '') + '; ' + R.length + ' personel, net ' + fmt(sa(Tt.net), 'sa') + ' saat çalışma.'));
      var fT = enCok(R.map(function (r) { return [r.p, r.fazla]; }));
      if (fT) bul.push(BUL('En çok fazla mesai: ' + fT[0] + ' (' + fmt(sa(fT[1]), 'sa') + ' saat, ' + yz(fT[1], Tt.fazla) + ').'));
      if (Tt.cmt + Tt.paz) bul.push(BUL('Hafta sonu çalışılan gün: ' + (Tt.cmt + Tt.paz) + ' (cumartesi ' + Tt.cmt + ', pazar ' + Tt.paz + ').'));
      if (Tt.dinlenme) bul.push(BUL('12 saat dinlenme kuralına uymayan ' + Tt.dinlenme + ' gün var.', 'kotu'));
      if (Tt.girilmemis) bul.push(BUL(Tt.girilmemis + ' iş gününün saati ya da izni girilmemiş; bu günler hesaba girmedi.', 'uyari'));
      if (Tt.eksik) bul.push(BUL('Zorunlu saatin altında kalan toplam ' + fmt(sa(Tt.eksik), 'sa') + ' saat.', 'uyari'));
    }
    return { landscape: true, info: info, blocks: B, dash: dash, bulgular: bul.slice(0, 5), ayrinti: { ad: 'Günlük kayıtlar', n: det.length },
      ozet: 'Fazla mesai ' + fmt(sa(Tt.fazla), 'sa') + ' sa' + (Tt.netTatil ? ' (resmi tatil ' + fmt(sa(Tt.netTatil), 'sa') + ' sa dahil)' : '') + ' · ' + Tt.yemek + ' yemek hakkı · ' + (Tt.cmt + Tt.paz) + ' hafta sonu günü' + (Tt.girilmemis ? ' · ' + Tt.girilmemis + ' gün girilmemiş' : ''),
      not: 'Net: giriş–çıkış aralıklarının toplamı; hafta içi 3,5 saatin altında mola yok, 3,5–7,5 saat 30 dakika, daha uzunsa 1 saat mola düşülür; hafta sonu mola düşülmez. Zorunlu: saati girilen iş günü 8, arife 4 saat; izin düşülür. Saati girilmemiş gün ne zorunlu saate ne fazla mesaiye girer. ' +
        'Ay dönemi: ' + MS.kuralYazi(m) + (Object.keys(m.aylar || {}).length ? ' (bazı ayların tarihleri elle girildi)' : '') + '. ' +
        'Fazla mesai = en çok(0, resmi tatil dışındaki net − zorunlu) + resmi tatilde çalışılan saatin tamamı. Hesap: ' + MS.fzKural(m)[1].toLocaleLowerCase('tr-TR') + '; ' + MS.fzKural(m)[2] + ' Yemek: 3,5 saat ve üstü 1, 10 saat ve üstü 2; resmi tatilde ve şehir dışı görevde yok. ' +
        'Dinlenme: önceki günün son çıkışı ile günün ilk girişi arası 12 saatten az. Girilmemiş: saati ya da izni yazılmamış iş günü.' };
  }

  /* ================= 7 · GÜN İÇİ TAKİP ================= */
  var GI_RENK = { asi: '#d97706', sk: '#2563eb', top: '#15803d', tas: '#0f766e' };
  function gunIciRaporu(c, o) {
    var sim = { gun: c.today, dk: c.simdiDk != null ? c.simdiDk : DT.simdiDk() }, ilk = DT.giIlkIsaret(c.state), AY = DT.giAyar(c.state), pay = AY.pay;
    var from = o.tumu ? (ilk != null ? ilk : c.today) : o.from, to = Math.min(o.to, c.today), B = [];
    if (ilk != null && from < ilk) from = ilk;
    var not = 'Planlanan saat: Gün İçi Takip › Saatler (sabah ' + DT.dkSaat(AY.s) + ', akşam ' + DT.dkSaat(AY.a) + ', toplama günü ' + DT.dkSaat(AY.t) + ', sağlık kontrolü ' +
      DT.dkSaat(AY.sk) + ') ya da donöre özel saat; işaretlendiği günkü saat kullanılır. Zamanında: planlanan saatten en çok ±' + pay + ' dk. ' +
      'Fark: işaret saati eksi planlanan saat (+ geç, - erken). İşaretlenmeyen işler ayrıca sayılır; bugünün vakti gelmemiş işleri ve ilk işaretten önceki günler sayılmaz. Yurt dışı ürün taşıma hariç.';
    if (ilk == null || from > to) {
      B.push(NOTE(ilk == null ? 'Henüz Gün İçi Takip işareti yok: MİHMANDARLIK › GÜN İÇİ TAKİP’te işaretlenen işler burada sayılır.' :
        'Bu dönemde sayılacak gün yok (ilk işaret: ' + DT.fmt(ilk) + ').'));
      return { landscape: true, info: [], blocks: B, gunSay: 0, ozet: 'Gün içi takip işareti yok' };
    }
    var R = DT.giIstatistik(c.state, c.D, c.pool, from, to, sim), A = R.asi, SK = R.sk, TP = R.top, TS = R.tas;
    B.push({ type: 'kpis', per: 4, items: [
      { v: A.yap, f: 'int', l: 'Yapılan aşı dozu', c: GI_RENK.asi }, { v: A.zamOran, f: 'pct', l: 'Zamanında aşı (±' + pay + ' dk)', k: 'zamAsi', c: '#15803d', y: 1 },
      { v: A.gec, f: 'int', l: 'Geç yapılan aşı', c: '#A3262A', y: -1 }, { v: A.isaretsiz, f: 'int', l: 'İşaretlenmeyen aşı', c: '#8a8f98', y: -1 },
      { v: SK.yap, f: 'int', l: 'Başlayan sağlık kontrolü', c: GI_RENK.sk }, { v: SK.zamOran, f: 'pct', l: 'Zamanında başlayan sağlık k.', c: '#15803d', y: 1 },
      { v: TP.sureOrt, f: 'sure', l: 'Ort. toplama süresi', c: GI_RENK.top, kars: false }, { v: TS.sureOrt, f: 'sure', l: 'Ort. taşıma (yolda)', c: GI_RENK.tas, kars: false }] });
    // aşı
    var asiCols = function (bas) { return [col(bas), col('Doz', 'int'), col('Yapıldı', 'int'), col('Zamanında', 'intz'), col('Geç', 'intz'), col('Erken', 'intz'), col('İşaretsiz', 'intz'), col('Zamanında %', 'pct'), col('Ort. fark', 'fark'), col('Ort. gecikme', 'sure')]; };
    var asiRow = function (r) { return [r.ad, r.n, r.yap, r.zam, r.gec, r.erk, r.isaretsiz, r.zamOran, r.farkOrt, r.gecOrt]; };
    var asiTot = asiRow(Object.assign({}, A, { ad: 'Toplam' }));
    B.push(H('Aşı', A.n + ' doz · ' + A.yap + ' yapıldı · planlanan saate göre' + (R.asiDis.n ? ' · şehir dışında ' + R.asiDis.n + ' doz ayrıca' : '')));
    B.push(ROW(T({ title: 'Planlanan saate uyum', cols: [col('Durum'), col('Doz', 'int'), col('Pay', 'pct')], rows: R.asiDag.map(function (r) { return [r[0], r[1], div(r[1], A.n)]; }), tot: ['Toplam', A.n, A.n ? 1 : null] }),
      { type: 'hbars', rows: R.asiDag.map(function (r) { return [r[0], r[1], r[2]]; }), f: 'int', xlsx: false }));
    B.push(T({ title: 'Doza göre', cols: asiCols('Doz'), rows: R.asiDoz.map(asiRow), tot: asiTot, note: 'Sabah ve akşam: sabah-akşam aşı yapılan hastaneler · Tek doz: günde bir aşı · Toplama günü: toplama sabahı.' }));
    B.push(T({ title: 'Personele göre', cols: asiCols('Personel'), rows: R.asiPers.map(asiRow), tot: asiTot }));
    B.push(T({ title: 'Hastaneye göre', cols: asiCols('Hastane'), rows: R.asiHast.map(asiRow), tot: asiTot }));
    if (R.asiDis.n) {
      B.push(T({ title: 'Şehir dışında yapılan aşı (aşı takip)', cols: [col(''), col('Doz', 'int'), col('Teyit edildi', 'intz'), col('İşaretsiz', 'intz'), col('Donör', 'int')],
        rows: [['Şehir dışı', R.asiDis.n, R.asiDis.yap, R.asiDis.isaretsiz, R.asiDis.donor]],
        note: 'Donörün kendi ilinde yapılan dozlar saati bilinmediği için saate uyuma katılmaz; sağlık kontrolüne bakan personel teyit edip işaretler.' }));
    }
    var dl = dilimler(R.from, R.to), dd = [];
    if (dl.length > 1 && dl.length <= 24) {
      var asiK = R.kayitlar.filter(function (k) { return k.tur === 'asi' && !k.dis; });
      dd = dl.map(function (d) {
        var l = asiK.filter(function (k) { return icinde(k.tarih, d); }), y = l.filter(function (k) { return k.fark != null; }), z = y.filter(function (k) { return Math.abs(k.fark) <= pay; });
        return { d: d, n: l.length, y: y.length, z: z.length };
      });
      B.push({ type: 'bars', title: dl.baslik + ' aşı', labels: dd.map(function (a) { return a.d.ad; }), f: 'int', xlsx: false, series: [
        { name: 'Yapıldı', color: GI_RENK.asi, values: dd.map(function (a) { return a.y; }) }, { name: 'Zamanında', color: '#15803d', values: dd.map(function (a) { return a.z; }) }] });
      B.push(T({ title: dl.baslik + ' aşı', cols: [col(dl.sutun), col('Doz', 'int'), col('Yapıldı', 'int'), col('Zamanında', 'intz'), col('Zamanında %', 'pct')],
        rows: dd.map(function (a) { return [a.d.uzun, a.n, a.y, a.z, div(a.z, a.y)]; }), tot: ['Toplam', A.n, A.yap, A.zam, A.zamOran] }));
    }
    // sağlık kontrolü
    var skCols = function (bas) { return [col(bas), col('Sağlık k.', 'int'), col('Başladı', 'int'), col('Zamanında', 'intz'), col('Geç', 'intz'), col('Zamanında %', 'pct'), col('Ort. fark', 'fark'), col('Ort. süre', 'sure'), col('En kısa', 'sure'), col('En uzun', 'sure')]; };
    var skRow = function (r) { return [r.ad, r.n, r.yap, r.zam, r.gec, r.zamOran, r.farkOrt, r.sureOrt, r.sureMin, r.sureMax]; };
    var skTot = skRow(Object.assign({}, SK, { ad: 'Toplam' }));
    B.push(H('Sağlık kontrolü', SK.n + ' · randevu saatine göre başlama, başladı–bitti süresi'));
    B.push({ type: 'kpis', per: 4, items: [{ v: SK.n, f: 'int', l: 'Sağlık kontrolü', c: GI_RENK.sk }, { v: SK.zamOran, f: 'pct', l: 'Zamanında başladı', c: '#15803d' },
      { v: SK.farkOrt, f: 'fark', l: 'Ort. başlama farkı', c: '#D99A2B' }, { v: SK.sureOrt, f: 'sure', l: 'Ort. süre', c: GI_RENK.sk }] });
    B.push(T({ title: 'Hastaneye göre', cols: skCols('Hastane'), rows: R.skHast.map(skRow), tot: skTot, empty: 'Bu dönemde sağlık kontrolü yok' }));
    B.push(T({ title: 'Personele göre', cols: skCols('Personel'), rows: R.skPers.map(skRow), tot: skTot, empty: 'Bu dönemde sağlık kontrolü yok' }));
    // toplama
    var topCols = function (bas) { return [col(bas), col('Toplama', 'int'), col('İşaretli', 'intz'), col('Süre ölçülen', 'intz'), col('Ort. süre', 'sure'), col('En kısa', 'sure'), col('En uzun', 'sure')]; };
    var topRow = function (r) { return [r.ad, r.n, r.isaretli, r.sureN, r.sureOrt, r.sureMin, r.sureMax]; };
    B.push(H('Toplama', TP.n + ' toplama · başladı–bitti'));
    B.push({ type: 'kpis', per: 4, items: [{ v: TP.sureN, f: 'int', l: 'Süresi ölçülen toplama', c: GI_RENK.top }, { v: TP.sureOrt, f: 'sure', l: 'Ort. süre', c: GI_RENK.top },
      { v: TP.basOrt, f: 'saat', l: 'Ort. başlama saati', c: '#2F6FB0' }, { v: TP.bitOrt, f: 'saat', l: 'Ort. bitiş saati', c: '#2F6FB0' }] });
    B.push(T({ title: 'Hastaneye göre', cols: topCols('Hastane'), rows: R.topHast.map(topRow), tot: topRow(Object.assign({}, TP, { ad: 'Toplam' })), empty: 'Bu dönemde toplama yok' }));
    B.push(T({ title: 'Yönteme göre', cols: topCols('Yöntem'), rows: R.topYon.map(topRow), empty: 'Bu dönemde toplama yok' }));
    // ürün taşıma
    var tasCols = function (bas) { return [col(bas), col('Taşıma', 'int'), col('Alındı', 'intz'), col('Teslim', 'intz'), col('Ort. yolda', 'sure'), col('En kısa', 'sure'), col('En uzun', 'sure'), col('Ort. bekleme', 'sure')]; };
    var tasRow = function (r) { return [r.ad, r.n, r.alindi, r.teslim, r.sureOrt, r.sureMin, r.sureMax, r.bekOrt]; };
    B.push(H('Ürün taşıma', TS.n + ' taşıma · ürün alındı–teslim edildi · yurt dışı hariç'));
    B.push({ type: 'kpis', per: 4, items: [{ v: TS.teslim, f: 'int', l: 'Teslim edildi', c: GI_RENK.tas }, { v: R.tasIc.sureOrt, f: 'sure', l: 'Ort. yolda · şehir içi', c: '#1E6B3A' },
      { v: R.tasDis.sureOrt, f: 'sure', l: 'Ort. yolda · şehir dışı', c: '#A3262A' }, { v: TS.bekOrt, f: 'sure', l: 'Toplama bitti → ürün alındı', c: '#D99A2B' }] });
    B.push(T({ title: 'Şehir içi / dışı', cols: tasCols(''), rows: [tasRow(Object.assign({}, R.tasIc, { ad: 'Şehir içi (' + DT.ilAd() + ')' })), tasRow(Object.assign({}, R.tasDis, { ad: 'Şehir dışı' }))],
      tot: tasRow(Object.assign({}, TS, { ad: 'Toplam' })), note: 'Bekleme: toplamanın bitişinden ürünün alınmasına kadar geçen süre.' }));
    B.push(T({ title: 'Nakil merkezine göre', cols: tasCols('Nakil merkezi'), rows: R.tasYer.map(tasRow), empty: 'Bu dönemde ürün taşıma yok' }));
    B.push(T({ title: 'Taşıyana göre', cols: tasCols('Personel'), rows: R.tasPers.map(tasRow), empty: 'Bu dönemde ürün taşıma yok' }));
    // donörler ve kayıtlar (Excel’de ayrı sayfa; PDF’te isteğe bağlı)
    B.push(Object.assign(H('Donörler', R.donor.length + ' donör'), { pdf: o.ayrinti, xlsx: false }));
    B.push(T({ sheet: 'Donörler', cols: [col('Donör'), col('Hasta kodu'), col('Hastane'), col('Aşı dozu', 'intz'), col('Yapıldı', 'intz'), col('Zamanında', 'intz'), col('Ort. aşı farkı', 'fark'),
      col('Sağlık k. farkı', 'fark'), col('Sağlık k. süresi', 'sure'), col('Toplama süresi', 'sure'), col('Taşıma (yolda)', 'sure')], xw: [24, 12, 20, 9, 9, 10, 13, 13, 13, 13, 13],
      rows: R.donor.map(function (r) { var d = r.x.d; return [S(d.ad), S(d.hk), S(d.hastane), r.asi.n, r.asi.yap, r.asi.zam, r.asi.farkOrt, r.sk.fark, r.sk.sure, r.top.sure, r.tas.sure]; }),
      pdf: o.ayrinti, uzun: true, empty: 'Bu dönemde donör yok' }));
    var IS = { asi: 'Aşı', sk: 'Sağlık kontrolü', top: 'Toplama', tas: 'Ürün taşıma' };
    var saatOf = function (k) { return k.plan != null ? k.plan : k.a != null ? k.a : k.b != null ? k.b : 9999; };
    var K = R.kayitlar.slice().sort(function (a, b) { return a.tarih - b.tarih || saatOf(a) - saatOf(b) || S(a.ad).localeCompare(S(b.ad), 'tr'); });
    B.push(Object.assign(H('Kayıtlar', K.length + ' kayıt'), { pdf: o.ayrinti, xlsx: false }));
    B.push(T({ sheet: 'Kayıtlar', cols: [col('Tarih', 'date', { a: 'c' }), col('İş'), col('Donör'), col('Hastane / nereye'), col('Personel'), col('Planlanan', 'saat'),
      col('Yapıldı / başladı / alındı', 'saat'), col('Bitti / teslim', 'saat'), col('Fark', 'fark'), col('Süre', 'sure'), col('Durum')], xw: [11, 22, 22, 26, 16, 11, 14, 14, 11, 12, 22],
      rows: K.map(function (k) { return [k.tarih, IS[k.tur] + (k.doz ? ' · ' + k.doz.toLocaleLowerCase('tr') : ''), k.ad, k.tur === 'tas' ? k.nereye : k.hastane, k.pers, k.plan, k.a, k.b, k.fark, k.sure, k.durum]; }),
      pdf: o.ayrinti, uzun: true, empty: 'Bu dönemde kayıt yok' }));
    // yönetici özeti
    var dash = [ORAN('Zamanında ve işaretlenme oranları', [
      { l: 'Zamanında aşı (±' + pay + ' dk)', v: A.zamOran, c: '#15803d', alt: A.zam + ' / ' + A.yap },
      { l: 'Zamanında başlayan sağlık kontrolü', v: SK.zamOran, c: GI_RENK.sk, alt: SK.zam + ' / ' + SK.yap },
      { l: 'İşaretlenen aşı dozu', v: div(A.yap, A.n), c: GI_RENK.asi, alt: A.yap + ' / ' + A.n },
      { l: 'Süresi ölçülen toplama', v: div(TP.sureN, TP.n), c: GI_RENK.top, alt: TP.sureN + ' / ' + TP.n },
      { l: 'Teslimi işaretlenen taşıma', v: div(TS.teslim, TS.n), c: GI_RENK.tas, alt: TS.teslim + ' / ' + TS.n }].filter(function (r) { return r.v != null; }))];
    dash.push(ROW(DONUT('Aşı dozları · saate uyum', R.asiDag.map(function (r) { return [r[0], r[1], r[2]]; }), 'int', { v: A.n, f: 'int', l: 'doz' }),
      dd.length ? LINE(dl.baslik + ' · zamanında aşı', dl, [{ name: 'Zamanında %', color: '#15803d', values: dd.map(function (a) { return div(a.z, a.y); }) }], 'pct') : null));
    var bul = [];
    if (A.yap) bul.push(BUL('Aşı dozlarının ' + fmt(A.zamOran, 'pct') + ' planlanan saatte (±' + pay + ' dk) yapıldı; ' + A.gec + ' doz geç, ' + A.erk + ' doz erken.', A.zamOran >= 0.8 ? 'iyi' : 'uyari'));
    if (A.isaretsiz) bul.push(BUL(A.isaretsiz + ' aşı dozu işaretlenmedi.', 'uyari'));
    if (SK.yap) bul.push(BUL('Sağlık kontrollerinin ' + fmt(SK.zamOran, 'pct') + ' randevu saatinde başladı; ortalama süre ' + fmt(SK.sureOrt, 'sure') + '.'));
    if (TP.sureN) bul.push(BUL('Ortalama toplama süresi ' + fmt(TP.sureOrt, 'sure') + ' (' + TP.sureN + ' toplama; en uzun ' + fmt(TP.sureMax, 'sure') + ').'));
    if (TS.teslim) bul.push(BUL('Ürün taşıma: ortalama yolda ' + fmt(TS.sureOrt, 'sure') + (R.tasDis.sureOrt != null ? ' (şehir dışı ' + fmt(R.tasDis.sureOrt, 'sure') + ')' : '') + '.'));
    return { landscape: true, info: ['Sayılan günler: ' + DT.fmt(R.from) + ' – ' + DT.fmt(R.to) + ' (' + (R.to - R.from + 1) + ' gün)'], blocks: B, dash: dash, bulgular: bul.slice(0, 5), gunSay: R.to - R.from + 1,
      ayrinti: { ad: 'Donörler ve kayıtlar', n: K.length },
      ozet: A.yap + ' aşı dozu (' + fmt(A.zamOran, 'pct') + ' zamanında) · ' + SK.yap + ' sağlık kontrolü · ' + TP.sureN + ' toplama · ' + TS.teslim + ' taşıma', not: not };
  }

  /* ================= 8 · ŞEHİR DIŞINDA AŞI ================= */
  // Dönem: aşı başlangıç tarihi. Şehir dışı: donör formunda Aşı yeri › Şehir dışında seçilen donörler ve seçilen dozlar.
  var AD_RENK = '#B3261E';
  // sabah-akşam aşı yapılan hastaneler bölgenin kendi listesinden yazılır (Ayarlar › Listeler); liste boşsa ad yazılmaz
  function ciftHastane(c) { var L = (c && c.state && c.state.lists && c.state.lists.asiCift) || []; return L.length ? ' (' + L.join(', ') + ')' : ''; }
  function asiDisRaporu(c, o) {
    var B = [], IT = c.state.isTakip || {}, today = c.today;
    // dönemde aşıya başlayan, süreci durmayan, aşısı olan (periferik) donörler
    var asili = c.D.filter(function (x) {
      return x.asi != null && !x.kem && x.asiGun > 0 && !x.stopped && (S(x.d.hk) + S(x.d.ad)).length > 0 && x.asi >= o.from && x.asi <= o.to;
    });
    var ankDis = asili.filter(function (x) { return x.ankara !== 1; });
    var R = asili.filter(function (x) { return x.asiDisVar; }).map(function (x) {
      var dz = DT.asiDozlari(x), dis = dz.filter(function (z) { return DT.asiDisMi(x, z.slot); });
      var gecmis = dis.filter(function (z) { return z.date <= today; });
      var teyit = gecmis.filter(function (z) { var r = IT[DT.giKey(x.d.id, z.slot, z.date)]; return r && r.a != null; }).length;
      var gunler = {}, kisi = [];
      dis.forEach(function (z) { gunler[z.date] = 1; var p = xtrim(x.pers[z.slot]) || 'Atanmamış'; if (kisi.indexOf(p) < 0) kisi.push(p); });
      return { x: x, dis: dis.length, ank: dz.length - dis.length, gun: Object.keys(gunler).length, gecmis: gecmis.length, teyit: teyit,
        takip: kisi.join(' / ') || '–', il: x.il || 'Belirtilmemiş' };
    }).sort(function (a, b) { return a.x.asi - b.x.asi || S(a.x.d.ad).localeCompare(S(b.x.d.ad), 'tr'); });
    var top = function (k) { return R.reduce(function (t, r) { return t + r[k]; }, 0); };
    var disN = top('dis'), ankN = top('ank'), gunN = top('gun'), gecN = top('gecmis'), teyN = top('teyit');
    var disAD = R.filter(function (r) { return r.x.ankara !== 1; }).length, iller = {};
    R.forEach(function (r) { iller[r.il] = 1; });
    var ilSay = Object.keys(iller).length;
    B.push({ type: 'kpis', per: 4, items: [
      { v: R.length, f: 'int', l: 'Şehir dışında aşılanan donör', c: AD_RENK }, { v: div(R.length, asili.length), f: 'pct', l: 'Aşı yapılan donörler içinde', c: '#5B3A8C' },
      { v: div(disAD, ankDis.length), f: 'pct', l: DT.ilAd() + ' dışından gelenler içinde', c: '#2F6FB0' }, { v: ilSay, f: 'int', l: 'İl', c: '#0E7C86' },
      { v: disN, f: 'int', l: 'Şehir dışında yapılan doz', c: AD_RENK }, { v: ankN, f: 'int', l: 'Bu donörlerin ' + DT.ilDeki() + ' dozu', c: NAVY },
      { v: gunN, f: 'int', l: 'Şehir dışında geçen aşı günü', c: '#D99A2B' }, { v: div(teyN, gecN), f: 'pct', l: 'Teyit edilen doz (gün içi)', c: '#15803d', y: 1 }] });
    if (!R.length) B.push(NOTE('Bu dönemde şehir dışında aşılanan donör yok. Donör formunda Aşı yeri › “Şehir dışında” seçilen donörler burada sayılır; geçmiş donörler de işaretlenebilir.'));
    // dönemlere göre (aşı başlangıcı)
    var dl = dilimler(o.from, o.to), dd = [];
    if (dl.length > 1 && dl.length <= 24) {
      dd = dl.map(function (d) {
        var s2 = R.filter(function (r) { return icinde(r.x.asi, d); });
        return { d: d, a: asili.filter(function (x) { return icinde(x.asi, d); }).length, s: s2.length, doz: s2.reduce(function (t, r) { return t + r.dis; }, 0) };
      });
      B.push({ type: 'bars', title: dl.baslik + ' · aşı başlangıcı', labels: dd.map(function (a) { return a.d.ad; }), f: 'int', xlsx: false, series: [
        { name: 'Aşı yapılan donör', color: '#8a8f98', values: dd.map(function (a) { return a.a; }) }, { name: 'Şehir dışında', color: AD_RENK, values: dd.map(function (a) { return a.s; }) }] });
      B.push(T({ title: dl.baslik, cols: [col(dl.sutun), col('Aşı yapılan donör', 'int'), col('Şehir dışında', 'intz'), col('Pay', 'pct'), col('Şehir dışı doz', 'intz')],
        rows: dd.map(function (a) { return [a.d.uzun, a.a, a.s, div(a.s, a.a), a.doz]; }), tot: ['Toplam', asili.length, R.length, div(R.length, asili.length), disN] }));
    }
    var grup = function (keyFn) {
      var m = {}, order = [];
      R.forEach(function (r) {
        var k = keyFn(r);
        if (!m[k]) { m[k] = { ad: k, n: 0, dis: 0, ank: 0, gun: 0, gecmis: 0, teyit: 0 }; order.push(k); }
        var g = m[k]; g.n++; g.dis += r.dis; g.ank += r.ank; g.gun += r.gun; g.gecmis += r.gecmis; g.teyit += r.teyit;
      });
      return order.map(function (k) { return m[k]; }).sort(function (a, b) { return b.n - a.n || b.dis - a.dis || S(a.ad).localeCompare(S(b.ad), 'tr'); });
    };
    var cols = function (bas) { return [col(bas), col('Donör', 'int'), col('Şehir dışı doz', 'int'), col(DT.ilDe() + ' doz', 'intz'), col('Şehir dışı gün', 'int'), col('Teyit edilen', 'intz'), col('Teyit %', 'pct')]; };
    var row = function (g) { return [g.ad, g.n, g.dis, g.ank, g.gun, g.teyit, div(g.teyit, g.gecmis)]; };
    var tot = row({ ad: 'Toplam', n: R.length, dis: disN, ank: ankN, gun: gunN, teyit: teyN, gecmis: gecN });
    if (R.length) {
      B.push(H('İl ve hastane', R.length + ' donör · ' + ilSay + ' il'));
      B.push(T({ title: 'İle göre (ikamet)', cols: cols('İl'), rows: grup(function (r) { return r.il; }).map(row), tot: tot }));
      B.push(T({ title: 'Toplama hastanesine göre', cols: cols('Hastane'), rows: grup(function (r) { return S(r.x.d.hastane) || 'Belirtilmemiş'; }).map(row), tot: tot,
        note: 'Sabah-akşam aşı yapılan hastanelerde' + ciftHastane(c) + ' toplamadan önceki akşamın aşısı ve toplama günü aşısı ' + DT.ilDe() + ' yapılır.' }));
      B.push(H('Aşı takip', 'sağlık kontrolüne bakan personel'));
      B.push(T({ title: 'Takip personeline göre', cols: cols('Personel'), rows: grup(function (r) { return r.takip; }).map(row), tot: tot,
        note: 'Teyit: Gün İçi Takip’te “Yapıldı” işaretlenen şehir dışı dozlar; bugünden sonraki dozlar teyit oranına katılmaz.' }));
    }
    // donör listesi (Excel’de ayrı sayfa; PDF’te isteğe bağlı)
    B.push(Object.assign(H('Donörler', R.length + ' donör'), { pdf: o.ayrinti, xlsx: false }));
    B.push(T({ sheet: 'Donörler', cols: [col('Hasta kodu'), col('Donör'), col('İl'), col('Hastane'), col('Aşı başlangıcı', 'date', { a: 'c' }), col('Toplama', 'date', { a: 'c' }),
      col('Şehir dışındaki dozlar'), col('Şehir dışı doz', 'int'), col(DT.ilDe() + ' doz', 'intz'), col('Takip personeli'), col('Teyit'), col('Durum')], xw: [12, 22, 14, 20, 12, 11, 34, 10, 10, 18, 8, 22],
      rows: R.map(function (r) { var x = r.x, d = x.d; return [S(d.hk), S(d.ad), r.il, S(d.hastane), x.asi, d.top, DT.asiDisYazi(x), r.dis, r.ank, r.takip, r.gecmis ? r.teyit + '/' + r.gecmis : '–', x.durum]; }),
      pdf: o.ayrinti, uzun: true, empty: 'Bu dönemde şehir dışında aşılanan donör yok' }));
    var not = 'Dönem: aşı başlangıç tarihine göre. Şehir dışı: donör formunda Aşı yeri › Şehir dışında seçilen donörler ve seçilen dozlar. ' +
      DT.ilDe() + ' doz: bu donörlerin ' + DT.ilDe() + ' yapılan dozları (sabah-akşam aşı yapılan hastanelerde toplamadan önceki akşam ve toplama günü). Şehir dışı gün: şehir dışında doz yapılan gün. ' +
      'Aşı yapılan donör: dönemde aşıya başlayan, süreci durmayan (iptal, erteleme, red, vazgeçme) periferik donörler; ' + DT.ilAd() + ' dışından gelen: ikameti ' + DT.ilAd() + ' dışında olanlar.';
    // yönetici özeti
    var ilR = {}; R.forEach(function (r) { ilR[r.il] = (ilR[r.il] || 0) + 1; });
    var ilL = Object.keys(ilR).map(function (k) { return [k, ilR[k]]; });
    var dash = [DONUT('İllere göre (ikamet)', ilkN(ilL, 7), 'int', { v: R.length, f: 'int', l: 'donör' })];
    dash.push(ROW(ORAN('Oranlar', [{ l: 'Aşı yapılan donörler içinde', v: div(R.length, asili.length), c: AD_RENK, alt: R.length + ' / ' + asili.length },
      { l: DT.ilAd() + ' dışından gelenler içinde', v: div(disAD, ankDis.length), c: '#2F6FB0', alt: disAD + ' / ' + ankDis.length },
      { l: 'Şehir dışında yapılan doz', v: div(disN, disN + ankN), c: '#D99A2B', alt: disN + ' / ' + (disN + ankN) },
      { l: 'Teyit edilen doz (gün içi)', v: div(teyN, gecN), c: '#15803d', alt: teyN + ' / ' + gecN }].filter(function (r) { return r.v != null; })),
      dd.length ? LINE(dl.baslik + ' · şehir dışında aşılanan', dl, [{ name: 'Şehir dışında', color: AD_RENK, values: dd.map(function (a) { return a.s; }) }]) : null));
    var bul = [];
    if (R.length) {
      bul.push(BUL(R.length + ' donör şehir dışında aşılandı: aşı yapılan donörlerin ' + yz(R.length, asili.length) + ', ' + DT.ilAd() + ' dışından gelenlerin ' + yz(disAD, ankDis.length) + '.'));
      var iT = enCok(ilL);
      if (iT) bul.push(BUL('En çok il: ' + iT[0] + ' (' + iT[1] + ' donör); toplam ' + ilSay + ' il.'));
      bul.push(BUL('Şehir dışında ' + disN + ' doz, ' + gunN + ' aşı günü; bu donörlerin ' + DT.ilDe() + ' yapılan dozu ' + ankN + '.'));
      if (gecN) bul.push(BUL('Geçmiş şehir dışı dozların ' + yz(teyN, gecN) + ' gün içi takipte teyit edildi (' + teyN + ' / ' + gecN + ').', div(teyN, gecN) >= 0.8 ? 'iyi' : 'uyari'));
    }
    return { landscape: true, info: [], blocks: B, dash: dash, bulgular: bul.slice(0, 5), ayrinti: { ad: 'Donör listesi', n: R.length },
      ozet: R.length + ' donör şehir dışında aşılandı' + (asili.length ? ' (' + fmt(div(R.length, asili.length), 'pct') + ')' : '') + ' · ' + disN + ' doz · ' + ilSay + ' il', not: not };
  }

  /* ================= 9 · SON İZLEM ================= */
  // Dönem: son izlem tarihi. Görevler: donör ile görüşme (son izlemden N gün önce), son izlemden sonra sonuç hastane ile paylaşımı ve evrak arşivi.
  var SI_RENK = '#9D174D', SI_G = '#2F6FB0', SI_P = '#15803d', SI_A = '#8A6D0B';
  var ort = function (a) { return a.length ? sum(a) / a.length : null; };
  function sonIzlemRaporu(c, o) {
    var B = [], st = c.state, t = c.today, ay = DT.izlemAyar(st), once = ay.once;
    // Tümü: bütün son izlemler (gelecek yılın başındakiler de)
    var R = c.D.filter(function (x) { return DT.izlemTakipte(st, x, ay) && (o.tumu || (x.sonIzlem >= o.from && x.sonIzlem <= o.to)); })
      .map(function (x) { return DT.izlem(st, x, t, ay); })
      .sort(function (a, b) { return a.son - b.son || S(a.x.d.ad).localeCompare(S(b.x.d.ad), 'tr'); });
    var dFrom = o.from, dTo = o.to;
    if (o.tumu && R.length) { dFrom = DT.serial(DT.year(R[0].son), 1, 1); dTo = DT.serial(DT.year(R[R.length - 1].son), 12, 31); }
    // sayılan görev: zamanı gelen ya da yapılmış (görüşme: görüşme günü geldi · paylaşım ve arşiv: son izlem geçti)
    var gH = function (r) { return r.g != null || r.gPlan <= t; }, pH = function (r) { return r.p != null || r.son < t; }, aH = function (r) { return r.a != null || r.son < t; };
    var say = function (L) {
      var G = L.filter(gH), P = L.filter(pH), A = L.filter(aH);
      var gY = G.filter(function (r) { return r.g != null; }), pY = P.filter(function (r) { return r.p != null; }), aY = A.filter(function (r) { return r.a != null; });
      return { n: L.length, gN: G.length, gYap: gY.length, gZam: gY.filter(function (r) { return r.gDurum === 'zamaninda'; }).length,
        gGec: gY.filter(function (r) { return r.gDurum === 'gec'; }).length, gBek: G.filter(function (r) { return r.gDurum === 'bugun' || r.gDurum === 'gecikti'; }).length,
        gYok: G.filter(function (r) { return r.gDurum === 'yapilmadi'; }).length, gOrt: ort(gY.map(function (r) { return r.son - r.g; })),
        pN: P.length, pYap: pY.length, pBek: P.filter(function (r) { return r.p == null; }).length, pGun: pY.map(function (r) { return r.p - r.son; }),
        aN: A.length, aYap: aY.length, aBek: A.filter(function (r) { return r.a == null; }).length, aGun: aY.map(function (r) { return r.a - r.son; }),
        bek: sum(L, function (r) { return r.bekleyen; }), tamam: L.filter(function (r) { return r.p != null && r.a != null; }).length };
    };
    var Z = say(R);
    B.push({ type: 'kpis', per: 4, items: [
      { v: R.length, f: 'int', l: 'Son izlemi dönemde olan donör', c: SI_RENK, kars: false },
      { v: div(Z.gYap, Z.gN), f: 'pct', l: 'Donör ile görüşme yapıldı · ' + Z.gYap + '/' + Z.gN, k: 'gorusme', c: SI_G, y: 1 },
      { v: div(Z.gZam, Z.gYap), f: 'pct', l: 'Zamanında görüşme (en az ' + once + ' gün önce)', k: 'zamGorusme', c: SI_G, y: 1 },
      { v: Z.gOrt, f: 'dec1', l: 'Ortalama görüşme günü (son izlemden önce)', c: SI_G },
      { v: div(Z.pYap, Z.pN), f: 'pct', l: 'Sonuç hastane ile paylaşıldı · ' + Z.pYap + '/' + Z.pN, k: 'paylasim', c: SI_P, y: 1 },
      { v: ort(Z.pGun), f: 'dec1', l: 'Ortalama paylaşım günü (son izlemden sonra)', c: SI_P, y: -1 },
      { v: div(Z.aYap, Z.aN), f: 'pct', l: 'Evrak arşivlendi · ' + Z.aYap + '/' + Z.aN, k: 'arsiv', c: SI_A, y: 1 },
      { v: Z.bek, f: 'int', l: 'Bekleyen görev (bugün)', c: '#C2560A', kars: false }] });
    var bas = ay.bas;
    if (!R.length) B.push(NOTE('Bu dönemde son izlemi olan donör yok. Görevler ' + DT.fmt(bas) + ' ve sonrasındaki son izlemler için tutulur (Son İzlem Takip › Ayarlar).'));
    // dönemlere göre (son izlem)
    var dl = dilimler(dFrom, dTo), dd = [];
    if (R.length && dl.length > 1 && dl.length <= 24) {
      dd = dl.map(function (d) { return { d: d, z: say(R.filter(function (r) { return icinde(r.son, d); })) }; });
      B.push({ type: 'bars', title: dl.baslik + ' · son izlem', labels: dd.map(function (a) { return a.d.ad; }), f: 'int', xlsx: false, series: [
        { name: 'Son izlem', color: '#8a8f98', values: dd.map(function (a) { return a.z.n; }) }, { name: 'Görüşme yapıldı', color: SI_G, values: dd.map(function (a) { return a.z.gYap; }) },
        { name: 'Sonuç paylaşıldı', color: SI_P, values: dd.map(function (a) { return a.z.pYap; }) }, { name: 'Evrak arşivlendi', color: SI_A, values: dd.map(function (a) { return a.z.aYap; }) }] });
      var drow = function (ad, z) { return [ad, z.n, z.gYap, div(z.gYap, z.gN), z.pYap, div(z.pYap, z.pN), z.aYap, div(z.aYap, z.aN), z.bek]; };
      B.push(T({ title: dl.baslik, cols: [col(dl.sutun), col('Son izlem', 'int'), col('Görüşme', 'intz'), col('Görüşme %', 'pct'), col('Paylaşım', 'intz'), col('Paylaşım %', 'pct'),
        col('Arşiv', 'intz'), col('Arşiv %', 'pct'), col('Bekleyen', 'intz')], rows: dd.map(function (a) { return drow(a.d.uzun, a.z); }), tot: drow('Toplam', Z),
        note: 'Yüzdeler zamanı gelen görevlere göre: görüşme günü gelen ya da son izlemi geçen donörler.' }));
    }
    if (R.length) {
      B.push(H('Görevler', 'görüşme son izlemden ' + once + ' gün önce · paylaşım ve arşiv son izlemden sonra'));
      B.push(T({ title: 'Donör ile görüşme', cols: [col('Görev'), col('Zamanı gelen', 'int'), col('Yapıldı', 'int'), col('Yapılma %', 'pct'), col('Zamanında', 'intz'), col('Geç', 'intz'),
        col('Bekliyor', 'intz'), col('Yapılmadı', 'intz'), col('Ortalama gün önce', 'dec1')],
        rows: [['Donör ile görüşme', Z.gN, Z.gYap, div(Z.gYap, Z.gN), Z.gZam, Z.gGec, Z.gBek, Z.gYok, Z.gOrt]],
        note: 'Zamanında: son izlemden ' + once + ' gün ya da daha önce görüşüldü. Bekliyor: görüşme günü geldi, son izlem henüz gelmedi. Yapılmadı: son izlem geçti, görüşme işaretlenmedi.' }));
      var dag = function (g) {
        var b = [0, 0, 0, 0];
        g.forEach(function (v) { b[v <= 1 ? 0 : v <= 3 ? 1 : v <= 7 ? 2 : 3]++; });
        return b;
      };
      var srow = function (ad, n, yap, bek, gun) { var b = dag(gun); return [ad, n, yap, div(yap, n), b[0], b[1], b[2], b[3], bek, ort(gun)]; };
      B.push(T({ title: 'Son izlemden sonra', cols: [col('Görev'), col('Son izlemi geçen', 'int'), col('Yapıldı', 'int'), col('Yapılma %', 'pct'), col('0–1 gün', 'intz'), col('2–3 gün', 'intz'),
        col('4–7 gün', 'intz'), col('8 gün ve üstü', 'intz'), col('Bekliyor', 'intz'), col('Ortalama gün sonra', 'dec1')],
        rows: [srow('Sonuç hastane ile paylaşıldı', Z.pN, Z.pYap, Z.pBek, Z.pGun), srow('Evrak arşivlendi', Z.aN, Z.aYap, Z.aBek, Z.aGun)],
        note: 'Gün: son izlemden kaç gün sonra işaretlendiği (0: son izlem günü). Bekliyor: son izlem geçti, işaretlenmedi.' }));
      var grup = function (keyFn) {
        var m = {}, order = [];
        R.forEach(function (r) { var k = keyFn(r); if (!m[k]) { m[k] = []; order.push(k); } m[k].push(r); });
        return order.map(function (k) { return { ad: k, z: say(m[k]) }; }).sort(function (a, b) { return b.z.n - a.z.n || S(a.ad).localeCompare(S(b.ad), 'tr'); });
      };
      var prow = function (ad, z) { return [ad, z.n, z.gYap, div(z.gYap, z.gN), z.gZam, z.pYap, div(z.pYap, z.pN), z.aYap, div(z.aYap, z.aN), z.bek]; };
      B.push(H('Personel ve hastane', 'takip eden: sağlık kontrolüne bakan personel'));
      B.push(T({ title: 'Takip eden personele göre', cols: [col('Personel'), col('Donör', 'int'), col('Görüşme', 'intz'), col('Görüşme %', 'pct'), col('Zamanında', 'intz'),
        col('Paylaşım', 'intz'), col('Paylaşım %', 'pct'), col('Arşiv', 'intz'), col('Arşiv %', 'pct'), col('Bekleyen', 'intz')],
        rows: grup(function (r) { return xtrim(r.pers) || 'Atanmamış'; }).map(function (g) { return prow(g.ad, g.z); }), tot: prow('Toplam', Z) }));
      var hrow = function (ad, z) { return [ad, z.n, z.pYap, div(z.pYap, z.pN), ort(z.pGun), z.pBek, z.aYap, div(z.aYap, z.aN), z.aBek]; };
      B.push(T({ title: 'Hastaneye göre (sonuç paylaşılan hastane)', cols: [col('Hastane'), col('Donör', 'int'), col('Paylaşım', 'intz'), col('Paylaşım %', 'pct'), col('Ortalama gün', 'dec1'),
        col('Paylaşım bekleyen', 'intz'), col('Arşiv', 'intz'), col('Arşiv %', 'pct'), col('Arşiv bekleyen', 'intz')],
        rows: grup(function (r) { return xtrim(r.x.d.hastane) || 'Belirtilmemiş'; }).map(function (g) { return hrow(g.ad, g.z); }), tot: hrow('Toplam', Z) }));
      // bugün itibarıyla bekleyenler
      var bekR = R.filter(function (r) { return r.bekleyen > 0; }).sort(function (a, b) { return a.sira - b.sira || a.x.idx - b.x.idx; });
      if (bekR.length) {
        B.push(H('Bekleyen görevler', DT.fmt(t) + ' itibarıyla · ' + Z.bek + ' görev'));
        B.push(T({ title: '', cols: [col('Donör'), col('Hasta kodu'), col('Hastane'), col('Son izlem', 'date', { a: 'c' }), col('Bekleyen görev', 'txt', { wrap: 2 }), col('Takip eden')],
          xw: [22, 12, 20, 11, 48, 16], rows: bekR.map(function (r) { return [S(r.x.d.ad), S(r.x.d.hk), S(r.x.d.hastane), r.son, RP.izlemBekleyen(r, t), r.pers || 'Atanmamış']; }) }));
      }
    }
    // donör listesi (Excel’de ayrı sayfa; PDF’te isteğe bağlı)
    B.push(Object.assign(H('Donörler', R.length + ' donör'), { pdf: o.ayrinti, xlsx: false }));
    B.push(T({ sheet: 'Donörler', cols: [col('Hasta kodu'), col('Donör'), col('Hastane'), col('Toplama', 'date', { a: 'c' }), col('Son izlem', 'date', { a: 'c' }), col('Takip eden'),
      col('Görüşme günü', 'date', { a: 'c' }), col('Görüşme', 'date', { a: 'c' }), col('Görüşme durumu'), col('Sonuç paylaşımı', 'date', { a: 'c' }), col('Gün', 'int'),
      col('Evrak arşivi', 'date', { a: 'c' }), col('Gün', 'int'), col('Durum')], xw: [12, 22, 20, 11, 11, 16, 12, 11, 20, 14, 6, 12, 6, 20],
      rows: R.map(function (r) { var d = r.x.d; return [S(d.hk), S(d.ad), S(d.hastane), d.top, r.son, r.pers || 'Atanmamış', r.gPlan, r.g, RP.izlemGYazi(r, t), r.p, r.p != null ? r.p - r.son : null, r.a, r.a != null ? r.a - r.son : null, r.metin]; }),
      pdf: o.ayrinti, uzun: true, empty: 'Bu dönemde son izlemi olan donör yok' }));
    var info = [];
    if (o.from < bas && !o.tumu) info.push('Görevler ' + DT.fmt(bas) + ' ve sonrasındaki son izlemler için tutulur; daha önceki son izlemler sayılmadı.');
    var not = 'Dönem: son izlem tarihine göre (toplamadan 20 gün sonra ya da elle girilen tarih). Görevler takip başlangıcından (' + DT.fmt(bas) + ') sonraki son izlemlerde tutulur; ' +
      'süreci durmuş donörler (iptal, erteleme, red, vazgeçme, hasta ex) sayılmaz. Donör ile görüşme: son izlemden ' + once + ' gün önce; sonuç hastane ile paylaşımı ve evrak arşivi: son izlemden sonra. ' +
      'İşaretler Son İzlem Takip’te yapılır ve bu telefonda saklanır. Takip eden: sağlık kontrolüne bakan personel.';
    // yönetici özeti
    var GD = { zamaninda: ['Zamanında', '#15803d'], gec: ['Geç yapıldı', '#D99A2B'], bugun: ['Bugün yapılacak', '#2F6FB0'], gecikti: ['Gecikti', '#c2410c'], yapilmadi: ['Yapılmadı', '#A3262A'], ileri: ['Günü gelmedi', '#b8c0c8'] };
    var gdS = {}; R.forEach(function (r) { gdS[r.gDurum] = (gdS[r.gDurum] || 0) + 1; });
    var dash = [ORAN('Görevlerin yapılma oranı', [
      { l: 'Donör ile görüşme', v: div(Z.gYap, Z.gN), c: SI_G, alt: Z.gYap + ' / ' + Z.gN },
      { l: 'Zamanında görüşme', v: div(Z.gZam, Z.gYap), c: SI_G, alt: Z.gZam + ' / ' + Z.gYap },
      { l: 'Sonuç hastane ile paylaşıldı', v: div(Z.pYap, Z.pN), c: SI_P, alt: Z.pYap + ' / ' + Z.pN },
      { l: 'Evrak arşivlendi', v: div(Z.aYap, Z.aN), c: SI_A, alt: Z.aYap + ' / ' + Z.aN }].filter(function (r) { return r.v != null; }))];
    dash.push(ROW(DONUT('Görüşme durumu', Object.keys(GD).map(function (k) { return [GD[k][0], gdS[k] || 0, GD[k][1]]; }), 'int', { v: R.length, f: 'int', l: 'donör' }),
      dd.length ? LINE(dl.baslik + ' · son izlem ve tamamlanan', dl, [{ name: 'Son izlem', color: '#8a8f98', values: dd.map(function (a) { return a.z.n; }) },
        { name: 'Paylaşım ve arşiv tamam', color: SI_P, values: dd.map(function (a) { return a.z.tamam; }) }]) : null));
    var bul = [];
    if (R.length) {
      if (Z.gN) bul.push(BUL('Zamanı gelen ' + Z.gN + ' görüşmenin ' + yz(Z.gYap, Z.gN) + ' yapıldı; yapılanların ' + yz(Z.gZam, Z.gYap) + ' zamanında (en az ' + once + ' gün önce).', div(Z.gYap, Z.gN) >= 0.9 ? 'iyi' : 'uyari'));
      if (Z.pN) bul.push(BUL('Sonuç ' + Z.pYap + ' / ' + Z.pN + ' donörde hastane ile paylaşıldı' + (Z.pGun.length ? '; ortalama son izlemden ' + fmt(ort(Z.pGun), 'dec1') + ' gün sonra' : '') + '.'));
      if (Z.aN) bul.push(BUL('Evrak ' + Z.aYap + ' / ' + Z.aN + ' donörde arşivlendi.'));
      if (Z.bek) bul.push(BUL(DT.fmt(t) + ' itibarıyla ' + Z.bek + ' görev bekliyor.', 'kotu'));
      if (Z.gYok) bul.push(BUL(Z.gYok + ' donörde son izlem geçti, görüşme işaretlenmedi.', 'uyari'));
    }
    return { landscape: true, info: info, blocks: B, dash: dash, bulgular: bul.slice(0, 5), ayrinti: { ad: 'Donör listesi', n: R.length },
      ozet: R.length + ' donör · görüşme ' + fmt(div(Z.gYap, Z.gN), 'pct') + ' · paylaşım ' + fmt(div(Z.pYap, Z.pN), 'pct') + ' · arşiv ' + fmt(div(Z.aYap, Z.aN), 'pct') + ' · ' + Z.bek + ' bekleyen görev', not: not };
  }
  // görüşme durumu (donör listesi ve önizleme)
  RP.izlemGYazi = function (r, t) {
    switch (r.gDurum) {
      case 'zamaninda': return 'Zamanında (' + (r.son - r.g) + ' gün önce)';
      case 'gec': return 'Geç (' + (r.son - r.g) + ' gün önce)';
      case 'ileri': return 'Görüşme günü gelmedi';
      case 'bugun': return 'Bugün';
      case 'gecikti': return 'Gecikti (' + (t - r.gPlan) + ' gün)';
      default: return 'Yapılmadı';
    }
  };
  RP.izlemBekleyen = function (r, t) {
    var out = [];
    if (r.gDurum === 'bugun') out.push('Görüşme (bugün)');
    if (r.gDurum === 'gecikti') out.push('Görüşme (' + (t - r.gPlan) + ' gün gecikti)');
    if (r.pDurum === 'bekliyor') out.push('Sonuç paylaşımı (' + (t - r.son) + ' gün)');
    if (r.aDurum === 'bekliyor') out.push('Evrak arşivi (' + (t - r.son) + ' gün)');
    return out.join(' · ');
  };

  /* ================= 10 · DLİ ÖDEMELERİ ================= */
  // DLİ bağışçısı: yöntemi DLİ olan ya da AÇIKLAMA’sında ayrı kelime olarak DLİ geçen kayıt (x.dli). Ödeme: MALİ İŞLER’deki harcama satırları
  // ve yemek kartı yüklemeleri; dönem ödeme tarihine göre. Donöre bağlanmamış satırlar DLİ olup olmadığı bilinmediği için sayılmaz.
  var DLI_RENK = '#0E7C86';
  RP.DLI_KAT = ['Ulaşım', 'Konaklama', 'Yemek', 'Akaryakıt / Otopark', 'Diğer', 'Yemek kartı'];
  var DLI_KAT_RENK = { 'Ulaşım': '#2F6FB0', 'Konaklama': '#A3262A', 'Yemek': '#D99A2B', 'Akaryakıt / Otopark': '#5B3A8C', 'Diğer': '#8a8f98', 'Yemek kartı': '#15803d' };
  // dönemdeki ödeme satırları: { tarih, x, kat, kalem, tutar, not, kaynak }
  RP.dliOdemeler = function (c, from, to) {
    var KAT = root.HR ? root.HR.KATEGORI : [], out = [], inR = function (s) { return s != null && (from == null || (s >= from && s <= to)); };
    (c.hrows || []).forEach(function (q) {
      if (!inR(q.r.tarih)) return;
      out.push({ tarih: q.r.tarih, x: q.x, kat: KAT.indexOf(q.r.kategori) >= 0 ? q.r.kategori : 'Diğer', kalem: S(q.r.detay) || S(q.r.kategori) || 'Diğer', tutar: q.tutar,
        not: S(q.r.not), kaynak: 'Harcama', ad: S(q.r.ad) });
    });
    (c.yrows || []).forEach(function (q) {
      if (!inR(q.r.tarih)) return;
      out.push({ tarih: q.r.tarih, x: q.x, kat: 'Yemek kartı', kalem: 'Yemek kartı' + (q.asama ? ' · ' + q.asama : ''), tutar: q.tutar,
        not: S(q.r.aciklama || q.r.aciklama2), kaynak: 'Yemek kartı', ad: S(q.r.ad) });
    });
    return out.sort(function (a, b) { return a.tarih - b.tarih; });
  };
  function dliRaporu(c, o) {
    var B = [], tut = function (p) { return p.tutar; };
    var odeme = RP.dliOdemeler(c, o.from, o.to);
    var dli = odeme.filter(function (p) { return p.x && p.x.dli; }), diger = odeme.filter(function (p) { return p.x && !p.x.dli; }), bagsiz = odeme.filter(function (p) { return !p.x; });
    var donorlar = function (L) {
      var m = {}, order = [];
      L.forEach(function (p) {
        var id = p.x.d.id;
        if (!m[id]) { m[id] = { x: p.x, kat: {}, t: 0, n: 0 }; order.push(id); }
        var g = m[id]; g.kat[p.kat] = (g.kat[p.kat] || 0) + p.tutar; g.t += p.tutar; g.n++;
      });
      return order.map(function (id) { return m[id]; });
    };
    var DD = donorlar(dli).sort(function (a, b) { return b.t - a.t || S(a.x.d.ad).localeCompare(S(b.x.d.ad), 'tr'); }), DG = donorlar(diger);
    var top = sum(dli, tut), topD = sum(diger, tut), topAll = sum(odeme, tut);
    var katT = function (L, k) { return sum(L, function (p) { return p.kat === k ? p.tutar : 0; }); };
    var ulas = function (L) { return katT(L, 'Ulaşım') + katT(L, 'Akaryakıt / Otopark'); }, yem = function (L) { return katT(L, 'Yemek') + katT(L, 'Yemek kartı'); };
    var nd = function (L) { var m = {}; L.forEach(function (p) { m[p.x.d.id] = 1; }); return Object.keys(m).length; };
    B.push({ type: 'kpis', per: 4, items: [
      { v: top, f: 'tl0', l: 'DLİ bağışçılarına ödeme', c: DLI_RENK }, { v: DD.length, f: 'int', l: 'Ödeme yapılan DLİ bağışçısı', c: '#2F6FB0' },
      { v: div(top, DD.length), f: 'tl0', l: 'DLİ bağışçısı başına', c: '#D99A2B' }, { v: div(top, topAll), f: 'pct', l: 'Bütün bağışçı ödemeleri içinde', c: '#5B3A8C' },
      { v: ulas(dli), f: 'tl0', l: 'Ulaşım (akaryakıt, otopark dahil)', c: '#2F6FB0' }, { v: katT(dli, 'Konaklama'), f: 'tl0', l: 'Konaklama', c: '#A3262A' },
      { v: yem(dli), f: 'tl0', l: 'Yemek ve yemek kartı', c: '#D99A2B' }, { v: div(topD, DG.length), f: 'tl0', l: 'Diğer bağışçılarda bağışçı başına', c: '#8a8f98' }] });
    var katR = [], dl = [], dd = [];
    if (!dli.length) B.push(NOTE('Bu dönemde DLİ bağışçısına ödeme yok. DLİ bağışçısı: yöntemi DLİ olan ya da AÇIKLAMA’sında DLİ yazan kayıt; ödemeler MALİ İŞLER’deki harcama satırları ve yemek kartı yüklemeleridir.'));
    if (dli.length) {
      // ödeme türü
      katR = RP.DLI_KAT.map(function (k) { var a = dli.filter(function (p) { return p.kat === k; }), t = sum(a, tut), n = nd(a); return [k, t, div(t, top), a.length, n, div(t, n)]; })
        .filter(function (r) { return r[3] > 0; });
      B.push(H('Ödeme türü', fmt(top, 'tl') + ' · ' + dli.length + ' ödeme satırı'));
      B.push(ROW(T({ cols: [col('Tür'), col('Tutar', 'tl'), col('Pay', 'pct'), col('Satır', 'int'), col('Bağışçı', 'int'), col('Bağışçı başına', 'tl')], rows: katR,
        tot: ['Toplam', top, 1, dli.length, DD.length, div(top, DD.length)] }),
        { type: 'hbars', rows: katR.map(function (r) { return [r[0], r[1], DLI_KAT_RENK[r[0]]]; }), f: 'tl0', xlsx: false }));
      var kal = {}, kalS = [];
      dli.forEach(function (p) { if (!kal[p.kalem]) { kal[p.kalem] = { ad: p.kalem, n: 0, t: 0 }; kalS.push(p.kalem); } kal[p.kalem].n++; kal[p.kalem].t += p.tutar; });
      B.push(T({ title: 'Harcama kalemine göre', cols: [col('Kalem'), col('Adet', 'int'), col('Tutar', 'tl'), col('Ortalama', 'tl')],
        rows: kalS.map(function (k) { return kal[k]; }).sort(function (a, b) { return b.t - a.t; }).map(function (g) { return [g.ad, g.n, g.t, div(g.t, g.n)]; }), tot: ['Toplam', dli.length, top, div(top, dli.length)] }));
      // dönemlere göre
      dl = dilimler(o.tumu ? dli[0].tarih : o.from, o.tumu ? dli[dli.length - 1].tarih : o.to);
      if (dl.length > 1 && dl.length <= 24) {
        dd = dl.map(function (d) { return { d: d, a: dli.filter(function (p) { return icinde(p.tarih, d); }) }; });
        B.push({ type: 'bars', title: dl.baslik + ' · DLİ ödemesi', labels: dd.map(function (z) { return z.d.ad; }), f: 'tl', xlsx: false, series: [
          { name: 'Ulaşım', color: DLI_KAT_RENK['Ulaşım'], values: dd.map(function (z) { return ulas(z.a); }) }, { name: 'Konaklama', color: DLI_KAT_RENK['Konaklama'], values: dd.map(function (z) { return katT(z.a, 'Konaklama'); }) },
          { name: 'Yemek ve yemek kartı', color: DLI_KAT_RENK['Yemek'], values: dd.map(function (z) { return yem(z.a); }) }] });
        var drow = function (ad, a) { var t = sum(a, tut); return [ad, ulas(a), katT(a, 'Konaklama'), yem(a), katT(a, 'Diğer'), t, nd(a)]; };
        B.push(T({ title: dl.baslik, cols: [col(dl.sutun), col('Ulaşım', 'tlz'), col('Konaklama', 'tlz'), col('Yemek ve kart', 'tlz'), col('Diğer', 'tlz'), col('Toplam', 'tlz'), col('Bağışçı', 'intz')],
          rows: dd.map(function (z) { return drow(z.d.uzun, z.a); }), tot: drow('Toplam', dli) }));
      }
      // diğer bağışçılarla karşılaştırma
      B.push(H('Karşılaştırma', 'bağışçı başına ödeme'));
      var grow = function (ad, L, n) { var t = sum(L, tut); return [ad, n, t, div(t, n), div(ulas(L), n), div(katT(L, 'Konaklama'), n), div(yem(L), n), div(t, topAll)]; };
      B.push(T({ title: 'DLİ ve diğer bağışçılar', cols: [col('Bağışçı'), col('Ödeme yapılan', 'int'), col('Toplam', 'tl'), col('Bağışçı başına', 'tl'), col('Ulaşım / bağışçı', 'tl'),
        col('Konaklama / bağışçı', 'tl'), col('Yemek / bağışçı', 'tl'), col('Pay', 'pct')],
        rows: [grow('DLİ', dli, DD.length), grow('Diğer (DLİ olmayan)', diger, DG.length)], tot: grow('Tümü', dli.concat(diger), DD.length + DG.length),
        note: bagsiz.length ? 'Donöre bağlanmamış ' + bagsiz.length + ' ödeme satırı (' + fmt(sum(bagsiz, tut), 'tl') + ') DLİ olup olmadığı bilinmediği için sayılmadı; pay bütün ödemelere göredir.' : '' }));
      // hastane ve ikamet
      var grup = function (keyFn) {
        var m = {}, order = [];
        DD.forEach(function (g) { var k = keyFn(g.x); if (!m[k]) { m[k] = { ad: k, n: 0, t: 0, ul: 0, kon: 0 }; order.push(k); } var r = m[k]; r.n++; r.t += g.t; r.ul += (g.kat['Ulaşım'] || 0) + (g.kat['Akaryakıt / Otopark'] || 0); r.kon += g.kat['Konaklama'] || 0; });
        return order.map(function (k) { return m[k]; }).sort(function (a, b) { return b.t - a.t; });
      };
      var hrow = function (r) { return [r.ad, r.n, r.ul, r.kon, r.t, div(r.t, r.n)]; };
      var hcols = function (ad) { return [col(ad), col('Bağışçı', 'int'), col('Ulaşım', 'tlz'), col('Konaklama', 'tlz'), col('Toplam', 'tl'), col('Bağışçı başına', 'tl')]; };
      var tot = hrow({ ad: 'Toplam', n: DD.length, ul: ulas(dli), kon: katT(dli, 'Konaklama'), t: top });
      B.push(T({ title: 'Toplama hastanesine göre', cols: hcols('Hastane'), rows: grup(function (x) { return xtrim(x.d.hastane) || 'Belirtilmemiş'; }).map(hrow), tot: tot }));
      B.push(T({ title: 'İkamete göre', cols: hcols('İkamet'), rows: grup(function (x) { return x.h ? x.h.konum + (x.h.konum === 'Şehir Dışı' && x.h.il ? ' · ' + x.h.il : '') : 'Belirtilmemiş'; }).map(hrow), tot: tot,
        note: 'Şehir içi: ikameti ' + DT.ilAd() + ' olan bağışçı.' }));
    }
    // bağışçı listesi ve ödeme satırları (Excel’de ayrı sayfa; PDF’te isteğe bağlı)
    var ilkBagis = function (x) {
      var k = c.D.filter(function (z) { return z !== x && !z.dli && S(z.d.hk) && eqi(z.d.hk, x.d.hk) && (!S(x.d.dno) || !S(z.d.dno) || eqi(z.d.dno, x.d.dno)); });
      return k.length ? sum(k, function (z) { return (z.h ? z.h.toplam : 0) + (z.yk ? z.yk.toplam : 0); }) : null;
    };
    B.push(Object.assign(H('DLİ bağışçıları', DD.length + ' bağışçı'), { pdf: o.ayrinti, xlsx: false }));
    B.push(T({ sheet: 'DLİ bağışçıları', cols: [col('Hasta kodu'), col('Donör'), col('Hastane'), col('İl'), col('Toplama', 'date', { a: 'c' }), col('Durum')]
      .concat(RP.DLI_KAT.map(function (k) { return col(k, 'tlz'); }), [col('Toplam', 'tl'), col('Satır', 'int'), col('İlk bağış ödemesi', 'tl')]),
      xw: [12, 22, 18, 13, 11, 18, 12, 12, 12, 12, 10, 12, 13, 7, 14],
      rows: DD.map(function (g) { var x = g.x, d = x.d; return [S(d.hk), S(d.ad), S(d.hastane), x.h ? x.h.il : '', d.top, x.durum].concat(RP.DLI_KAT.map(function (k) { return g.kat[k] || 0; }), [g.t, g.n, ilkBagis(x)]); }),
      tot: ['Toplam', '', '', '', '', ''].concat(RP.DLI_KAT.map(function (k) { return katT(dli, k); }), [top, dli.length, '']),
      note: 'İlk bağış ödemesi: aynı hasta kodlu, DLİ olmayan kayıttaki bütün ödemeler (dönemden bağımsız).', pdf: o.ayrinti, uzun: true, empty: 'Bu dönemde DLİ bağışçısına ödeme yok' }));
    B.push(Object.assign(H('Ödeme satırları', dli.length + ' satır · tarihe göre'), { pdf: o.ayrinti, xlsx: false }));
    B.push(T({ sheet: 'Ödemeler', cols: [col('Tarih', 'date', { a: 'c' }), col('Bağışçı'), col('Hasta kodu'), col('Kaynak'), col('Kalem'), col('Not', 'txt', { wrap: 2 }), col('Tutar', 'tl')],
      xw: [11, 22, 12, 12, 26, 40, 12], rows: dli.map(function (p) { return [p.tarih, S(p.x.d.ad), S(p.x.d.hk), p.kaynak, p.kalem, p.not, p.tutar]; }),
      tot: ['', 'Toplam', '', '', '', '', top], pdf: o.ayrinti, uzun: true, empty: 'Bu dönemde DLİ bağışçısına ödeme yok' }));
    var info = bagsiz.length ? ['Donöre bağlanmamış ' + bagsiz.length + ' ödeme satırı sayılmadı (' + fmt(sum(bagsiz, tut), 'tl') + ').'] : [];
    var not = 'DLİ bağışçısı: yöntemi DLİ olan ya da AÇIKLAMA’sında ayrı kelime olarak DLİ geçen kayıt. Ödeme: MALİ İŞLER’deki harcama satırları (ulaşım, konaklama, yemek, akaryakıt / otopark, diğer) ' +
      've yemek kartı yüklemeleri; dönem ödeme tarihine göre. Ulaşıma akaryakıt ve otopark da katılır. Diğer: DLİ olmayan bağışçılar.';
    // yönetici özeti
    var dash = [DONUT('Ödeme türüne göre', katR.map(function (r) { return [r[0], r[1], DLI_KAT_RENK[r[0]]]; }), 'tl0', { v: top, f: 'tl0', l: 'toplam' })];
    if (dli.length) dash.push(ROW(dd.length ? LINE(dl.baslik + ' · DLİ ödemesi', dl, [{ name: 'DLİ ödemesi', color: DLI_RENK, values: dd.map(function (z) { return sum(z.a, tut); }) }], 'tl0') : null,
      HB('Bağışçı başına ödeme', [['DLİ bağışçısı', div(top, DD.length), DLI_RENK], ['Diğer bağışçı', div(topD, DG.length), '#8a8f98']], 'tl0')));
    var bul = [];
    if (dli.length) {
      bul.push(BUL(DD.length + ' DLİ bağışçısına ' + fmt(top, 'tl') + ' ödendi; bağışçı başına ' + fmt(div(top, DD.length), 'tl') + '.'));
      var oD = div(top, DD.length), oG = div(topD, DG.length);
      if (DG.length) bul.push(BUL('DLİ olmayan bağışçılarda bağışçı başına ' + fmt(oG, 'tl') + (oG ? '; DLİ bağışçısına ödenen bunun ' + fmt(oD / oG, 'dec1') + ' katı' : '') + '.'));
      var kT2 = enCok(katR.map(function (r) { return [r[0], r[1]]; }));
      if (kT2) bul.push(BUL('En büyük ödeme türü: ' + kT2[0] + ' (' + fmt(kT2[1], 'tl0') + ', ' + yz(kT2[1], top) + ').'));
      bul.push(BUL('Bütün bağışçı ödemeleri içinde DLİ payı: ' + yz(top, topAll) + '.'));
    }
    if (bagsiz.length) bul.push(BUL('Donöre bağlanmamış ' + bagsiz.length + ' ödeme satırı sayılmadı (' + fmt(sum(bagsiz, tut), 'tl0') + ').', 'uyari'));
    return { landscape: true, info: info, blocks: B, dash: dash, bulgular: bul.slice(0, 5), ayrinti: { ad: 'Bağışçı listesi ve ödeme satırları', n: DD.length + dli.length },
      ozet: fmt(top, 'tl') + ' · ' + DD.length + ' DLİ bağışçısı · bağışçı başına ' + fmt(div(top, DD.length), 'tl') + ' · bütün ödemelerdeki payı ' + fmt(div(top, topAll), 'pct'), not: not };
  }

  /* ================= 11 · DONÖR SÜRECİ (eşleşmeden sona) ================= */
  // Bugünkü durum: aşamalara göre donörler (eşleşme aşamasında: son 90 günde sonucu beklenen, Donör Takip kaydı açılmamış eşleşmeler).
  // Süreler: dönemde toplanan (bugüne kadar), süreci durmayan donörler. c.es: eşleşme verisi (yoksa eşleşme adımları boş).
  var SR_RENK = { es: '#0E7C86', sk: '#2F6FB0', hz: '#D99A2B', top: '#15803d', si: '#9D174D', ar: '#0f766e' };
  function surecRaporu(c, o) {
    var B = [], st = c.state, t = c.today, ES = root.ES, esV = c.es && c.es.kayitlar && c.es.kayitlar.length ? c.es : null;
    var dz = esV ? ES.unitDizin(esV) : {}, esBul = function (x) { return esV ? ES.donorKaydi(dz, x.d, t) : null; };
    var LA = DT.surecListe(st, c.D, t, esBul, '', { esYuklu: !!esV, tamamGun: null });
    var L = LA.filter(function (r) { return r.grup !== 'tamam' || r.kapanis >= t - 30; });   // bugünkü durum: tamamlananlardan son 30 gün
    // dönemde süreci biten (süreç sonu: evrak arşivi; görev tutulmayan eski son izlemlerde son izlem günü)
    var BT = LA.filter(function (r) { return r.grup === 'tamam' && (o.tumu || (r.kapanis >= o.from && r.kapanis <= o.to)); }).reverse();
    var E = esV ? ES.surecAdaylari(esV, t, null, ES.bagliEsler(esV, c.D, t, dz)).reverse() : [];   // sürece bağlanmamış eşleşmeler (mükerrer eşleşme dahil)
    var g = function (k) { return L.filter(function (r) { return r.grup === k; }); };
    var aktif = L.filter(function (r) { return r.grup !== 'tamam' && r.grup !== 'durdu'; });
    // dönemde toplanan donörlerin süreleri
    var TP = c.D.filter(function (x) { return !x.stopped && x.d.top != null && x.d.top >= o.from && x.d.top <= o.to && x.d.top <= t && (S(x.d.hk) + S(x.d.ad)).length; })
      .map(function (x) { return DT.surec(st, x, t, esBul(x), { esYuklu: !!esV }); });
    var Z = DT.surecSureler(TP), zb = function (k) { return Z.filter(function (q) { return q.k === k; })[0]; };
    B.push({ type: 'kpis', per: 4, items: [
      { v: aktif.length, f: 'int', l: 'Süreçteki donör', c: '#1E6B3A', kars: false }, { v: esV ? E.length + g('es').length : null, f: 'int', l: 'Eşleşme aşamasında (son 90 gün)', c: SR_RENK.es, kars: false },
      { v: BT.length, f: 'int', l: 'Dönemde süreci biten', c: SR_RENK.top, y: 1 }, { v: g('durdu').length, f: 'int', l: 'Süreci duran (son 60 gün)', c: '#8a8f98', kars: false },
      { v: zb('talepTop').ort, f: 'dec1', l: 'Eşleşme talebinden toplamaya (ortalama gün)', c: SR_RENK.es, y: -1 }, { v: zb('numuneSk').ort, f: 'dec1', l: 'Numuneden sağlık kontrolüne (ortalama gün)', c: SR_RENK.sk, y: -1 },
      { v: zb('skTop').ort, f: 'dec1', l: 'Sağlık kontrolünden toplamaya (ortalama gün)', c: SR_RENK.top, y: -1 }, { v: TP.length, f: 'int', l: 'Dönemde toplanan donör', c: '#5B3A8C', y: 1 }] });
    B.push(H('Bugünkü durum', DT.fmt(t) + ' · eşleşmeden evrak arşivine'));
    var asR = DT.SUREC.map(function (s) { return [s.ad, s.k === 'es' ? (esV ? E.length + g('es').length : null) : g(s.k).length]; });
    B.push(ROW(T({ title: 'Aşamalara göre', cols: [col('Aşama'), col('Donör', 'intz')], rows: asR,
      tot: ['Süreçte', aktif.length + E.length], note: 'Eşleşme: son 90 günde numunesi alınan ya da beklenen, sonucu girilmemiş ya da rezerve, Donör Takip kaydı açılmamış eşleşmeler.' }),
      { type: 'hbars', rows: DT.SUREC.map(function (s, i) { return [s.ad, asR[i][1] || 0, SR_RENK[s.k]]; }), f: 'int', xlsx: false, serit: true }));
    B.push(H('Süreler', 'dönemde toplanan ' + TP.length + ' donör (süreci durmayan)'));
    B.push(T({ title: 'Süreler · ' + TP.length + ' donör', cols: [col('Aşama'), col('Donör', 'int'), col('Ortalama gün', 'dec1'), col('Ortanca gün', 'dec1'), col('En kısa', 'intz'), col('En uzun', 'intz')],
      rows: Z.map(function (q) { return [q.ad, q.n, q.ort, q.med, q.min, q.max]; }),
      note: 'Ortanca: donörlerin yarısı bu süreden kısa, yarısı uzun. Eşleşme süreleri yalnız eşleşme kaydı bulunan donörlerde; son izlem → arşiv yalnız görevi işaretlenenlerde.' }));
    var dl = dilimler(o.from, o.to), grupSure = function (L2) { var q = DT.surecSureler(L2); return [L2.length, q[3].ort, q[2].ort, q[1].ort]; };
    if (TP.length && dl.length > 1 && dl.length <= 24) {
      B.push(T({ title: dl.baslik + ' (toplama tarihine göre)', cols: [col(dl.sutun), col('Toplanan', 'intz'), col('Talep → toplama', 'dec1'), col('Sağlık kontrolü → toplama', 'dec1'), col('Numune → sağlık kontrolü', 'dec1')],
        rows: dl.map(function (d) { return [d.uzun].concat(grupSure(TP.filter(function (r) { return icinde(r.x.d.top, d); }))); }), tot: ['Toplam'].concat(grupSure(TP)) }));
    }
    if (TP.length) {
      var hm = {}, ho = [];
      TP.forEach(function (r) { var k = xtrim(r.x.d.hastane) || 'Belirtilmemiş'; if (!hm[k]) { hm[k] = []; ho.push(k); } hm[k].push(r); });
      B.push(T({ title: 'Toplama hastanesine göre', cols: [col('Hastane'), col('Toplanan', 'int'), col('Talep → toplama', 'dec1'), col('Sağlık kontrolü → toplama', 'dec1'), col('Numune → sağlık kontrolü', 'dec1')],
        rows: ho.sort(function (a, b) { return hm[b].length - hm[a].length; }).map(function (k) { return [k].concat(grupSure(hm[k])); }), tot: ['Toplam'].concat(grupSure(TP)) }));
    }
    // süreci bitenler: süreç sonu tarihine göre
    var ZB = DT.surecSureler(BT, DT.SURE_AD.concat(DT.SURE_EK));
    B.push(H('Süreci biten donörler', 'süreç sonu dönemde · ' + BT.length + ' donör'));
    if (BT.length) {
      var bitSure = function (L2) { var q = DT.surecSureler(L2, DT.SURE_EK.concat([['skTop', ''], ['sonArsiv', '']])); return [L2.length, q[0].ort, q[1].ort, q[2].ort, q[3].ort]; };
      var dl2 = o.tumu ? dilimler(BT[0].kapanis, BT[BT.length - 1].kapanis) : dl;
      if (dl2.length > 1 && dl2.length <= 24) {
        B.push(T({ title: dl2.baslik + ' (süreç sonu tarihine göre)', cols: [col(dl2.sutun), col('Süreci biten', 'intz'), col('Talep → süreç sonu', 'dec1'), col('Sağlık kontrolü → süreç sonu', 'dec1'),
          col('Sağlık kontrolü → toplama', 'dec1'), col('Son izlem → arşiv', 'dec1')],
          rows: dl2.map(function (d) { return [d.uzun].concat(bitSure(BT.filter(function (r) { return icinde(r.kapanis, d); }))); }), tot: ['Toplam'].concat(bitSure(BT)) }));
      }
      B.push(T({ title: 'Süreler · süreci biten ' + BT.length + ' donör', cols: [col('Aşama'), col('Donör', 'int'), col('Ortalama gün', 'dec1'), col('Ortanca gün', 'dec1'), col('En kısa', 'intz'), col('En uzun', 'intz')],
        rows: ZB.map(function (q) { return [q.ad, q.n, q.ort, q.med, q.min, q.max]; }), note: 'Süreç sonu: evrak arşivi; görev tutulmayan eski son izlemlerde son izlem günü.' }));
    }
    B.push(T({ sheet: 'Süreci bitenler', cols: [col('Süreç sonu', 'date', { a: 'c' }), col('Hasta kodu'), col('Donör'), col('Hastane'), col('Yöntem'), col('Eşleşme talebi', 'date', { a: 'c' }),
      col('Sağlık kontrolü', 'date', { a: 'c' }), col('Toplama', 'date', { a: 'c' }), col('Son izlem', 'date', { a: 'c' }), col('Paylaşım', 'date', { a: 'c' }), col('Arşiv', 'date', { a: 'c' }),
      col('Talep → süreç sonu', 'int'), col('Sağlık kontrolü → süreç sonu', 'int')],
      xw: [11, 12, 22, 18, 12, 11, 11, 11, 11, 11, 11, 10, 10],
      rows: BT.map(function (r) {
        var d = r.x.d;
        return [r.kapanis, S(d.hk), S(d.ad), S(d.hastane), S(d.yontem), r.es ? r.es.talep : null, d.sk, d.top, r.x.sonIzlem, r.izlem ? r.izlem.p : null, r.izlem ? r.izlem.a : null,
          r.sure.talepBitis, r.sure.skBitis];
      }), pdf: o.ayrinti, uzun: true, empty: 'Dönemde süreci biten donör yok' }));
    // donör listesi: aşama sırasıyla, sonra tamamlanan ve süreci duran
    var sira = { es: 0, sk: 1, hz: 2, top: 3, si: 4, ar: 5, tamam: 6, durdu: 7 };
    var DL = L.slice().sort(function (a, b) { return sira[a.grup] - sira[b.grup] || a.key - b.key; });
    var tarih = function (r, ad) { var a = r.adimlar.filter(function (z) { return z.ad === ad; })[0]; return a && a.durum !== 'yok' ? a.tarih : null; };
    B.push(Object.assign(H('Donörler', DL.length + ' donör'), { pdf: o.ayrinti, xlsx: false }));
    B.push(T({ sheet: 'Donörler', cols: [col('Hasta kodu'), col('Donör'), col('Hastane'), col('Aşama'), col('Durum'), col('Sıradaki iş'), col('Tarih', 'date', { a: 'c' }),
      col('Eşleşme talebi', 'date', { a: 'c' }), col('Numune', 'date', { a: 'c' }), col('Sağlık kontrolü', 'date', { a: 'c' }), col('Aşı', 'date', { a: 'c' }), col('Toplama', 'date', { a: 'c' }),
      col('Son izlem', 'date', { a: 'c' }), col('Paylaşım', 'date', { a: 'c' }), col('Arşiv', 'date', { a: 'c' }), col('Talep → toplama', 'int'), col('Süreç günü', 'int')],
      xw: [12, 22, 18, 16, 24, 26, 11, 11, 11, 11, 11, 11, 11, 11, 11, 9, 9],
      rows: DL.map(function (r) {
        var d = r.x.d, sn = r.sonraki;
        return [S(d.hk), S(d.ad), S(d.hastane), r.grup === 'tamam' ? 'Tamamlandı' : r.grup === 'durdu' ? r.metin : DT.SUREC_AD[r.grup], r.metin, sn ? sn.ad : '', sn ? sn.tarih : null,
          r.es ? r.es.talep : null, r.es && /^ALINDI$/i.test(S(r.es.nDurum).trim().toLocaleUpperCase('tr')) ? r.es.numune : null, d.sk, tarih(r, 'Aşı') != null ? tarih(r, 'Aşı') : tarih(r, 'Hastane yatış'), d.top, r.x.sonIzlem,
          r.izlem ? r.izlem.p : null, r.izlem ? r.izlem.a : null, r.sure.talepTop, r.sure.toplam];
      }), pdf: o.ayrinti, uzun: true, empty: 'Süreçte donör yok' }));
    if (esV) {
      B.push(Object.assign(H('Eşleşme aşaması', E.length + ' eşleşme · son 90 gün'), { pdf: o.ayrinti, xlsx: false }));
      B.push(T({ sheet: 'Eşleşme aşaması', cols: [col('Talep', 'date', { a: 'c' }), col('Bağışçı'), col('Unit No'), col('Hasta türü'), col('Numune'), col('Numune tarihi', 'date', { a: 'c' }), col('Durum'), col('Talepten gün', 'int')],
        xw: [11, 22, 16, 16, 12, 12, 18, 10], rows: E.map(function (r) {
          var b = function (v) { return ES.bos(v) ? '' : S(v).trim(); };
          return [r.talep, b(r.ad), b(r.unit), b(r.tur), b(r.nDurum), r.numune, b(r.durum), t - r.talep];
        }), pdf: o.ayrinti, uzun: true, empty: 'Son 90 günde sonucu beklenen eşleşme yok' }));
    }
    var info = [];
    if (!esV) info.push('Eşleşme tablosu yüklenmemiş: eşleşme adımları ve eşleşme süreleri boş.');
    var not = 'Aşamalar: eşleşme (talep, devir, konfirmasyon numunesi) · sağlık kontrolü · aşı ya da hastane yatış · toplama ve ürün taşıma · son izlem · sonuç paylaşımı ve evrak arşivi. ' +
      'Eşleşme bilgisi, donör numarasının ilk 12 rakamı Bağışçı Unit No ile aynı olan eşleşme kaydından gelir (sağlık kontrolünden önceki bir yıl içindeki en son talep). ' +
      'Bugünkü durum dönemden bağımsızdır (Donörler listesinde tamamlananlar son 30 gün, süreci duranlar son 60 gün); süreler dönemde toplanan donörlerden hesaplanır. ' +
      'Süreci biten: süreç sonu (evrak arşivi; görev tutulmayan eski son izlemlerde son izlem günü) dönemde olan donörler.';
    // yönetici özeti
    var dash = [DONUT('Bugün aşamalara göre', DT.SUREC.map(function (s2, i) { return [s2.ad, asR[i][1] || 0, SR_RENK[s2.k]]; }), 'int', { v: aktif.length + E.length, f: 'int', l: 'süreçte' })];
    dash[0].serit = true;   // Dashboard › Süreç › Aşamalar'da aşama şeridi aynı sayıları gösterir
    var dlS = o.tumu && TP.length ? dilimler(Math.min.apply(null, TP.map(function (r) { return r.x.d.top; })), t) : dl;
    var KOVA = [[0, 30, '0–30'], [31, 60, '31–60'], [61, 90, '61–90'], [91, 120, '91–120'], [121, 180, '121–180'], [181, 1e9, '180+']];
    var tt = TP.map(function (r) { return r.sure.talepTop; }).filter(function (v) { return v != null; });
    var hist = { type: 'bars', title: 'Eşleşme talebinden toplamaya (gün) · ' + tt.length + ' donör', labels: KOVA.map(function (k) { return k[2] + ' gün'; }), f: 'int',
      series: [{ name: 'Donör', color: SR_RENK.es, values: KOVA.map(function (k) { return tt.filter(function (v) { return v >= k[0] && v <= k[1]; }).length; }) }] };
    if (dlS.length > 1 && dlS.length <= 24) dash.push(ROW(LINE(dlS.baslik + ' · toplanan ve süreci biten', dlS, [{ name: 'Toplanan', color: SR_RENK.top, values: dlS.map(function (d) { return TP.filter(function (r) { return icinde(r.x.d.top, d); }).length; }) },
      { name: 'Süreci biten', color: SR_RENK.ar, values: dlS.map(function (d) { return BT.filter(function (r) { return icinde(r.kapanis, d); }).length; }) }]), tt.length ? hist : null));
    else if (tt.length) dash.push(hist);
    var bul = [], asMax = enCok(asR.map(function (r) { return [r[0], r[1] || 0]; }));
    bul.push(BUL('Bugün ' + (aktif.length + E.length) + ' donör süreçte' + (asMax ? '; en kalabalık aşama: ' + asMax[0] + ' (' + asMax[1] + ')' : '') + '.'));
    if (zb('talepTop').n) bul.push(BUL('Dönemde toplanan donörlerde eşleşme talebinden toplamaya ortalama ' + fmt(zb('talepTop').ort, 'dec1') + ' gün (ortanca ' + fmt(zb('talepTop').med, 'dec1') + ', ' + zb('talepTop').n + ' donör).'));
    var uz = enCok([['Eşleşme talebi → numune', zb('talepNumune').ort || 0], ['Numune → sağlık kontrolü', zb('numuneSk').ort || 0], ['Sağlık kontrolü → toplama', zb('skTop').ort || 0]]);
    if (uz) bul.push(BUL('En uzun bekleme: ' + uz[0].toLocaleLowerCase('tr') + ' (ortalama ' + fmt(uz[1], 'dec1') + ' gün).', 'uyari'));
    if (BT.length) bul.push(BUL('Dönemde ' + BT.length + ' donörün süreci bitti' + (ZB[5] && ZB[5].n ? '; eşleşme talebinden süreç sonuna ortalama ' + fmt(ZB[5].ort, 'dec1') + ' gün' : '') + '.', 'iyi'));
    if (g('durdu').length) bul.push(BUL('Son 60 günde ' + g('durdu').length + ' donörün süreci durdu.', 'uyari'));
    return { landscape: true, info: info, blocks: B, dash: dash, bulgular: bul.slice(0, 5), ayrinti: { ad: 'Donör, eşleşme ve süreci biten listeleri', n: DL.length + E.length + BT.length },
      asama: DT.SUREC.map(function (s2, i) { return { k: s2.k, ad: s2.ad, n: asR[i][1], renk: SR_RENK[s2.k] }; }), sureler: Z, toplanan: TP.length,   // Dashboard › Süreç › Aşamalar şeridi
      ozet: aktif.length + ' donör süreçte' + (esV ? ' · ' + E.length + ' eşleşme aşamasında' : '') + ' · dönemde ' + BT.length + ' donörün süreci bitti · talepten toplamaya ortalama ' + fmt(zb('talepTop').ort, 'dec1') + ' gün', not: not };
  }

  /* ================= 12 · EŞLEŞME ================= */
  // Dönem: talep tarihi. Devir Yapılan GVM: başka merkeze devrettiğimiz eşleşme (numune ve sonuç oranlarına katılmaz).
  // Donör Takip'e geçen: donör numarasının ilk 12 rakamı Unit No ile aynı olan Donör Takip kaydı var.
  var ES_RENK = '#0E7C86';
  var ES_DURUM_RENK = { 'Nakil': '#15803d', 'Rezerve': '#2F6FB0', 'Serbest': '#8a8f98', 'Bağışçı Vazgeçti': '#A3262A', 'Sistem İnaktivasyonu': '#9D174D', 'Reaktif': '#c2410c',
    'Bağışçı Kaynaklı İptal': '#D99A2B', 'Bağışçı Kaynaklı İnaktivasyon': '#5B3A8C', 'Sonuç girilmemiş': '#b8c0c8' };
  function eslesmeRaporu(c, o) {
    var ES = root.ES, E = c.es && c.es.kayitlar && c.es.kayitlar.length ? c.es : null, B = [];
    var isN = function (v) { return typeof v === 'number' && !isNaN(v); };
    if (!E || !ES) {
      B.push({ type: 'kpis', items: [{ v: null, f: 'int', l: 'Eşleşme talebi', c: ES_RENK }] });
      B.push(NOTE('Eşleşme tablosu yüklenmemiş: EŞLEŞME › Kayıtlar’dan YENİ EŞLEŞME TABLOSU yüklenince bu rapor dolar.'));
      return { landscape: true, info: ['Eşleşme tablosu yüklenmemiş.'], blocks: B, ozet: 'Eşleşme tablosu yüklenmemiş' };
    }
    var bos = ES.bos, v = function (x) { return bos(x) ? '' : S(x).trim(); };
    var eqx = function (a, b) { return DT.fold(S(a).trim()) === DT.fold(S(b).trim()); };   // Türkçe harf ve büyük/küçük harf duyarsız
    var K = E.kayitlar.filter(function (r) { return isN(r.talep) && (o.tumu || (r.talep >= o.from && r.talep <= o.to)); }).sort(function (a, b) { return a.talep - b.talep; });
    var giden = function (r) { return eqx(r.devir, 'Devir Yapılan GVM'); }, gelen = function (r) { return eqx(r.devir, 'Devreden GVM'); };
    var Kb = K.filter(function (r) { return !giden(r); });   // bizde kalan
    var alindi = function (r) { return eqx(r.nDurum, 'Alındı'); };
    var sureN = function (r) { return alindi(r) && isN(r.numune) && r.numune >= r.talep ? r.numune - r.talep : null; };
    var dur = function (r) { var d0 = v(r.durum); if (!d0) return 'Sonuç girilmemiş'; for (var i = 0; i < ES.DURUM.length; i++) if (eqx(d0, ES.DURUM[i])) return ES.DURUM[i]; return d0; };
    var ad = function (x, list, yok) { var d0 = v(x); if (!d0) return yok; for (var i = 0; i < list.length; i++) if (eqx(d0, list[i])) return list[i]; return d0; };
    var grup = function (L, keyFn) { var m = {}, ord = []; L.forEach(function (r) { var k = keyFn(r); if (!m[k]) { m[k] = []; ord.push(k); } m[k].push(r); }); return ord.map(function (k) { return { ad: k, L: m[k] }; }).sort(function (a, b) { return b.L.length - a.L.length; }); };
    var ortS = function (L) { var a = L.map(sureN).filter(function (x) { return x != null; }); return a.length ? sum(a) / a.length : null; };
    // Donör Takip bağı
    var dk = {}; c.D.forEach(function (x) { var k = ES.unitAnahtar(x.d.dno); if (k) (dk[k] = dk[k] || []).push(x); });
    var donorOf = function (r) { var k = ES.unitAnahtar(r.unit); return k && dk[k] ? dk[k] : null; };
    var bagli = Kb.filter(donorOf);
    var MK = ES.mukerrer(E, c.today), mz = function (r) { return MK.sira[r.id] || {}; };
    var mkD = K.filter(function (r) { return mz(r).n > 1 && !mz(r).fazla; }), mkH = K.filter(function (r) { return mz(r).hn > 1 && !mz(r).fazla; }), mkC = K.filter(function (r) { return mz(r).cift; }),
      mkHk = K.filter(function (r) { return mz(r).hk; }).length;
    var nAl = Kb.filter(alindi).length, nBek = Kb.filter(function (r) { return eqx(r.nDurum, 'Beklemede'); }).length, nAlma = Kb.filter(function (r) { return eqx(r.nDurum, 'Alınmadı'); }).length;
    var vaz = Kb.filter(function (r) { return eqx(r.durum, 'Bağışçı Vazgeçti'); }).length, ina = Kb.filter(function (r) { return eqx(r.durum, 'Sistem İnaktivasyonu'); }).length;
    var nakil = Kb.filter(function (r) { return eqx(r.durum, 'Nakil'); }).length;
    // donör süreci ve tipi: [adım 0..3, girilmemiş], [tip 0..2, girilmemiş]; son adım DTL teslim, öncekiler açık kalabilir
    var nS = ES.SUREC.length, nT = ES.TIP.length, sonA = nS - 1, stS = [], stT = [];
    for (var si = 0; si <= nS; si++) stS.push([]);
    for (var ti = 0; ti <= nT; ti++) stT.push([]);
    Kb.forEach(function (r) { var a = ES.surecNo(r), b = ES.tipNo(r); stS[a < 0 ? nS : a].push(r); stT[b < 0 ? nT : b].push(r); });
    var stN = Kb.length - stS[nS].length + (Kb.length - stT[nT].length);
    var stUlasan = function (i) { var n = 0; for (var z = i; z < nS; z++) n += stS[z].length; return n; };   // i. adıma ya da sonrasına ulaşan
    // adım tarihleri: talep, randevu, numune (süreçte numune adımı ve sonrası: konfirmasyon numunesinin tarihi), DTL teslim
    var stT_ = { talep: function (r) { return isN(r.talep) ? r.talep : null; }, randevu: function (r) { return ES.adimTarih(r, 1); }, numune: function (r) { return ES.adimTarih(r, 2); }, dtl: function (r) { return ES.adimTarih(r, 3); } };
    var stSure = function (k1, k2) { return Kb.map(function (r) { var a = stT_[k1](r), b = stT_[k2](r); return a != null && b != null && b >= a ? b - a : null; }).filter(function (x) { return x != null; }); };
    var stAcik = [].concat.apply([], stS.slice(0, sonA)).filter(function (r) { return bos(r.durum); });
    B.push({ type: 'kpis', per: 4, items: [
      { v: K.length, f: 'int', l: 'Eşleşme talebi', c: ES_RENK },
      { v: nAl, f: 'int', l: 'Konfirmasyon numunesi alındı', c: '#15803d', y: 1 },
      { v: div(nAl, Kb.length), f: 'pct', l: 'Numune alma oranı (devredilenler hariç)', c: '#2F6FB0', y: 1 },
      { v: ortS(Kb), f: 'dec1', l: 'Talepten numuneye (ortalama gün)', c: '#D99A2B', y: -1 },
      { v: K.filter(gelen).length, f: 'int', l: 'Devir aldığımız eşleşme', c: '#5B3A8C' },
      { v: K.filter(giden).length, f: 'int', l: 'Başka merkeze devredilen', c: '#8a8f98' },
      { v: vaz, f: 'int', l: 'Bağışçı vazgeçti', c: '#A3262A', y: -1 },
      { v: bagli.length, f: 'int', l: 'Donör Takip’e geçen bağışçı', c: NAVY, y: 1 }] });
    if (!K.length) B.push(NOTE('Bu dönemde eşleşme talebi yok.'));
    // aylara göre
    var dl = dilimler(o.tumu && K.length ? K[0].talep : o.from, o.tumu && K.length ? K[K.length - 1].talep : o.to), dd = [];
    if (K.length && dl.length > 1 && dl.length <= 24) {
      dd = dl.map(function (d) { var L = K.filter(function (r) { return icinde(r.talep, d); }), Lb = L.filter(function (r) { return !giden(r); }); return { d: d, L: L, Lb: Lb }; });
      B.push(H(dl.baslik, 'talep tarihine göre'));
      B.push({ type: 'bars', labels: dd.map(function (a) { return a.d.ad; }), f: 'int', xlsx: false, series: [
        { name: 'Talep', color: ES_RENK, values: dd.map(function (a) { return a.L.length; }) },
        { name: 'Numune alındı', color: '#15803d', values: dd.map(function (a) { return a.Lb.filter(alindi).length; }) },
        { name: 'Devredilen', color: '#b8c0c8', values: dd.map(function (a) { return a.L.filter(giden).length; }) }] });
      var arow = function (adl, L, Lb) { return [adl, L.length, Lb.filter(alindi).length, div(Lb.filter(alindi).length, Lb.length), Lb.filter(function (r) { return eqx(r.nDurum, 'Beklemede'); }).length,
        L.filter(gelen).length, L.filter(giden).length, Lb.filter(function (r) { return eqx(r.durum, 'Bağışçı Vazgeçti'); }).length, ortS(Lb)]; };
      B.push(T({ cols: [col(dl.sutun), col('Talep', 'int'), col('Numune alındı', 'intz'), col('Numune %', 'pct'), col('Beklemede', 'intz'), col('Devir alınan', 'intz'), col('Devredilen', 'intz'),
        col('Vazgeçti', 'intz'), col('Talep → numune (gün)', 'dec1')], rows: dd.map(function (a) { return arow(a.d.uzun, a.L, a.Lb); }), tot: arow('Toplam', K, Kb),
        note: 'Numune % ve süre devredilenler hariç hesaplanır.' }));
    }
    // numune ve sonuç
    var ndR = ES.NUMUNE.map(function (n) { return [n, Kb.filter(function (r) { return eqx(r.nDurum, n); }).length]; });
    var ndBos = Kb.filter(function (r) { return bos(r.nDurum); }).length;
    if (ndBos) ndR.push(['Girilmemiş', ndBos]);
    var duR = grup(Kb, dur).map(function (g) { return [g.ad, g.L.length, div(g.L.length, Kb.length)]; });
    if (K.length) {
      B.push(H('Numune ve sonuç', Kb.length + ' eşleşme · devredilenler hariç'));
      B.push(ROW(T({ title: 'Konfirmasyon numunesi', cols: [col('Durum'), col('Eşleşme', 'int'), col('Pay', 'pct')], rows: ndR.filter(function (r) { return r[1]; }).map(function (r) { return [r[0], r[1], div(r[1], Kb.length)]; }), tot: ['Toplam', Kb.length, Kb.length ? 1 : null] }),
        T({ title: 'Sonuç (durum)', cols: [col('Durum'), col('Eşleşme', 'int'), col('Pay', 'pct')], rows: duR, tot: ['Toplam', Kb.length, Kb.length ? 1 : null] })));
      // donör süreci ve tipi (uygulamada girilir; girilmiş kayıt varsa)
      if (stN) {
        var sR = ES.SUREC.map(function (a, i) { return [a, stS[i].length, div(stS[i].length, Kb.length)]; }), tR = ES.TIP.map(function (a, i) { return [a, stT[i].length, div(stT[i].length, Kb.length)]; });
        if (stS[nS].length) sR.push(['Girilmemiş', stS[nS].length, div(stS[nS].length, Kb.length)]);
        if (stT[nT].length) tR.push(['Girilmemiş', stT[nT].length, div(stT[nT].length, Kb.length)]);
        B.push(H('Donör süreci ve tipi', Kb.length + ' eşleşme · devredilenler hariç'));
        // huni: süreci izlenen → randevuya ulaşan → numuneye ulaşan → DTL'ye teslim edilen; tek ton açıktan koyuya, çubuk içindeki beyaz sayı her renkte ≥ 4,6:1
        var stGir = Kb.length - stS[nS].length;
        if (stGir) B.push(ROW(HUNI('Süreç hunisi', [['Süreci izlenen', stGir, '#267F8C'], ['Randevuya ulaşan', stUlasan(1), '#196E7A'], ['Numuneye ulaşan', stUlasan(2), '#0E5D68'],
          ['DTL’ye teslim edilen', stUlasan(sonA), '#0F4C5C']], 'int'),
          Kb.length - stT[nT].length ? HB('Donör tipi', ES.TIP.map(function (a, i) { return [a, stT[i].length, ['#12805C', '#D97706', '#C62828'][i]]; }), 'int') : null));
        B.push(ROW(T({ title: 'Donör süreci', cols: [col('Süreç'), col('Eşleşme', 'int'), col('Pay', 'pct')], rows: sR, tot: ['Toplam', Kb.length, Kb.length ? 1 : null] }),
          T({ title: 'Donör tipi', cols: [col('Tip'), col('Eşleşme', 'int'), col('Pay', 'pct')], rows: tR, tot: ['Toplam', Kb.length, Kb.length ? 1 : null] })));
        var tipSatir = function (adl, L) { var vz = L.filter(function (r) { return eqx(r.durum, 'Bağışçı Vazgeçti'); }).length;
          return [adl, L.length].concat(ES.SUREC.map(function (_, i) { return L.filter(function (r) { return ES.surecNo(r) === i; }).length; }), [L.filter(alindi).length, L.filter(function (r) { return eqx(r.durum, 'Nakil'); }).length, vz, div(vz, L.length)]); };
        // süreç sütunları adımın kısa adıyla; “Konf. numunesi alındı” sonuç sütunudur (konfirmasyon numunesi durumu, süreçten bağımsız)
        B.push(T({ title: 'Donör tipine göre süreç ve sonuç', cols: [col('Donör tipi'), col('Eşleşme', 'int')].concat(['Beklemede', 'Randevu alındı', 'Numune alındı', 'DTL teslim edildi'].map(function (a) { return col(a, 'intz'); }),
          [col('Konf. numunesi alındı', 'intz'), col('Nakil', 'intz'), col('Vazgeçti', 'intz'), col('Vazgeçme %', 'pct')]),
          rows: ES.TIP.concat(['Girilmemiş']).map(function (a, i) { return tipSatir(a, stT[i]); }).filter(function (r) { return r[1]; }), tot: tipSatir('Toplam', Kb) }));
        var sr4 = [['Talep → randevu alındı', stSure('talep', 'randevu')], ['Randevu alındı → numune alındı', stSure('randevu', 'numune')], ['Numune alındı → DTL teslim', stSure('numune', 'dtl')],
          ['Talep → DTL teslim', stSure('talep', 'dtl')]];
        if (sr4.some(function (x) { return x[1].length; })) B.push(T({ title: 'Donör süreci süreleri', cols: [col('Aralık'), col('Kayıt', 'int'), col('Ortalama gün', 'dec1'), col('En uzun (gün)', 'int')],
          rows: sr4.map(function (x) { return [x[0], x[1].length, x[1].length ? sum(x[1]) / x[1].length : null, x[1].length ? Math.max.apply(null, x[1]) : null]; }),
          note: 'Tarihi girilmiş ve sırası doğru kayıtlar; numune tarihi konfirmasyon numunesinin tarihidir. Açık kayıt (süreci Beklemede, Donör Randevu Alındı ya da Numune Alındı, sonucu girilmemiş): ' +
            stAcik.length + '; bunların ' + stAcik.filter(function (r) { return ES.tipNo(r) === 2; }).length + ' tanesi yüksek riskli.' }));
      }
      // hasta ve eşleşme
      var basit = function (alan, list, yok) { return grup(Kb, function (r) { return ad(r[alan], list, yok); }).map(function (g) { return [g.ad, g.L.length, g.L.filter(alindi).length, div(g.L.filter(alindi).length, g.L.length)]; }); };
      var hcols = function (b) { return [col(b), col('Talep', 'int'), col('Numune alındı', 'intz'), col('Numune %', 'pct')]; };
      B.push(H('Hasta ve bağışçı'));
      B.push(ROW(T({ title: 'Hasta türü', cols: hcols('Hasta türü'), rows: basit('tur', ES.TUR, 'Girilmemiş') }), T({ title: 'Hasta yaşı', cols: hcols('Hasta yaşı'), rows: basit('yas', ES.YAS, 'Girilmemiş') })));
      B.push(ROW(T({ title: 'Eşleşme oranı', cols: hcols('Oran'), rows: basit('oran', ES.ORAN, 'Girilmemiş').map(function (r) { return [String(r[0]).replace('\\', '/')].concat(r.slice(1)); }) }),
        T({ title: 'Bağışçı cinsiyeti', cols: hcols('Cinsiyet'), rows: basit('cins', ES.CINSIYET, 'Girilmemiş') })));
      // bağlı merkezler ve devir
      var kbR = grup(Kb, function (r) { return ad(r.kbm, ES.KBM, 'Girilmemiş'); }).map(function (g) { return [g.ad, g.L.length, g.L.filter(alindi).length, div(g.L.filter(alindi).length, g.L.length), g.L.filter(function (r) { return eqx(r.durum, 'Bağışçı Vazgeçti'); }).length, ortS(g.L)]; });
      B.push(H('Merkez ve devir'));
      B.push(T({ title: ES.KOD + ' bağlıları', cols: [col('Merkez'), col('Talep', 'int'), col('Numune alındı', 'intz'), col('Numune %', 'pct'), col('Vazgeçti', 'intz'), col('Talep → numune (gün)', 'dec1')], rows: kbR,
        tot: ['Toplam', Kb.length, nAl, div(nAl, Kb.length), vaz, ortS(Kb)] }));
      var gel = grup(K.filter(gelen), function (r) { return ad(r.devreden, ES.GVM, 'Bölge girilmemiş'); }).map(function (g) { return [DT.khbm(g.ad), g.L.length]; });
      var git = grup(K.filter(giden), function (r) { return ad(r.devirYapilan, ES.GVM, 'Bölge girilmemiş'); }).map(function (g) { return [DT.khbm(g.ad), g.L.length]; });
      B.push(ROW(T({ title: 'Devir aldığımız (devreden bölge)', cols: [col('Bölge'), col('Eşleşme', 'int')], rows: gel, tot: ['Toplam', K.filter(gelen).length], empty: 'Devir alınan eşleşme yok' }),
        T({ title: 'Devrettiğimiz (devir yapılan bölge)', cols: [col('Bölge'), col('Eşleşme', 'int')], rows: git, tot: ['Toplam', K.filter(giden).length], empty: 'Devredilen eşleşme yok' })));
      // nedenler
      var nd2 = grup(Kb.filter(function (r) { return !bos(r.neden); }), function (r) { return ad(r.neden, ES.NEDEN_VAZGECME.concat(ES.NEDEN_INAKTIVASYON), ''); });
      if (nd2.length) {
        var vzSet = {}; ES.NEDEN_VAZGECME.forEach(function (n) { vzSet[n] = 1; });
        B.push(H('Vazgeçme ve inaktivasyon nedenleri', sum(nd2, function (g) { return g.L.length; }) + ' eşleşme'));
        B.push(ROW(T({ cols: [col('Neden'), col('Tür'), col('Eşleşme', 'int')], rows: nd2.map(function (g) { return [g.ad, vzSet[g.ad] ? 'Vazgeçme' : 'İnaktivasyon', g.L.length]; }) }),
          HB('', nd2.slice(0, 10).map(function (g) { return [g.ad, g.L.length, vzSet[g.ad] ? '#A3262A' : '#9D174D']; }), 'int')));
      }
      // red durumu ve bağışçı bilgileri (js/es-red.js; ekrandaki sayfalarla aynı hesap)
      var RD = root.ESR ? root.ESR.redHesap(Kb) : null, BG = root.ESR ? root.ESR.bagisciHesap(Kb) : null;
      if (RD && RD.n) {
        var rc = function (b) { return [col(b), col('Toplam', 'int'), col('Geçici red', 'intz'), col('Kalıcı red', 'intz'), col('Girilmemiş', 'intz')]; }, rs = function (o) { return [o.ad, o.n, o.gecici, o.kalici, o.bos]; };
        B.push(H('Red durumu', RD.n + ' eşleşme · her kayıt bir kez'));
        B.push(ROW(T({ title: 'Sonuca göre', cols: rc('Sonuç'), rows: RD.durum.map(rs), tot: rs(RD.top), note: 'Vazgeçme, iptal ya da inaktivasyonla kapanan bağışçı aynı zamanda geçici ya da kalıcı reddedilmiştir; kayıt hem sonucunda hem red durumunda görünür.' }),
          RD.tibbi.top.n ? T({ title: 'Tıbbi red: merkeze göre', cols: rc('Merkez'), rows: RD.tibbi.kbm.map(rs), tot: rs(RD.tibbi.top) }) : null));
        if (RD.tibbi.aciklama.length) B.push(T({ title: 'Tıbbi red açıklamaları', cols: rc('Açıklama'), rows: RD.tibbi.aciklama.slice(0, 25).map(rs), note: RD.tibbi.aciklamasiz ? RD.tibbi.aciklamasiz + ' tıbbi redde açıklama yok.' : '' }));
      }
      if (BG && (BG.kan.n || BG.dogumBilinen)) {
        B.push(H('Bağışçı bilgileri', BG.bagisci + ' bağışçı · her kişi bir kez'));
        B.push(ROW(BG.kan.n ? T({ title: 'Kan grubu', cols: [col('Kan grubu'), col('Bağışçı', 'int'), col('Pay', 'pct'), col('Erkek', 'intz'), col('Kadın', 'intz')], rows: BG.kan.L.filter(function (x) { return x.n; }).map(function (x) { return [x.ad, x.n, div(x.n, BG.kan.n), x.e, x.k]; }), note: BG.kan.bos ? BG.kan.bos + ' bağışçının kan grubu girilmemiş.' : '' }) : null,
          BG.dogumBilinen ? T({ title: 'Kadın bağışçılarda doğum ve düşük', cols: [col('Sayı'), col('Doğum', 'intz'), col('Düşük', 'intz')], rows: BG.dogum.L.map(function (x, i) { return [x.ad, x.n, BG.dusuk.L[i].n]; }).concat([['Girilmemiş', BG.dogum.bos, BG.dusuk.bos]]), tot: ['Kadın bağışçı', BG.kadin, BG.kadin] }) : null));
      }
      // personel
      var pr = grup(Kb, function (r) { return v(r.pers) || 'Personel girilmemiş'; }).map(function (g) { return [g.ad, g.L.length, g.L.filter(alindi).length, div(g.L.filter(alindi).length, g.L.length), g.L.filter(function (r) { return eqx(r.durum, 'Bağışçı Vazgeçti'); }).length, ortS(g.L)]; });
      B.push(H('İlgilenen personel'));
      B.push(T({ cols: [col('Personel'), col('Eşleşme', 'int'), col('Numune alındı', 'intz'), col('Numune %', 'pct'), col('Vazgeçti', 'intz'), col('Talep → numune (gün)', 'dec1')], rows: pr,
        tot: ['Toplam', Kb.length, nAl, div(nAl, Kb.length), vaz, ortS(Kb)] }));
      // Donör Takip bağı
      var bx = []; bagli.forEach(function (r) { donorOf(r).forEach(function (x) { if (bx.indexOf(x) < 0) bx.push(x); }); });
      var bSk = bx.filter(function (x) { return x.d.sk != null && x.d.sk <= c.today; }).length, bTop = bx.filter(function (x) { return x.d.top != null && x.d.top <= c.today && !x.stopped; }).length, bDur = bx.filter(function (x) { return x.stopped; }).length;
      B.push(H('Donör Takip’e geçen bağışçılar', bagli.length + ' eşleşme · ' + bx.length + ' donör kaydı'));
      B.push(T({ cols: [col('Durum'), col('Donör', 'int'), col('Pay', 'pct')], rows: [['Sağlık kontrolü yapıldı', bSk, div(bSk, bx.length)], ['Toplama gerçekleşti', bTop, div(bTop, bx.length)], ['Süreç durdu', bDur, div(bDur, bx.length)]],
        note: 'Donör numarasının ilk 12 rakamı Bağışçı Unit No ile aynı olan Donör Takip kayıtları; tarihler bugüne kadar.' }));
      // mükerrer ve çoklu eşleşme: sıra ve sayılar tablodaki bütün kayıtlara göre (dönemden bağımsız); satırlar dönemdeki eşleşmeler
      if (mkD.length || mkH.length || mkC.length || mkHk) {
        B.push(H('Mükerrer ve çoklu eşleşme', K.length + ' eşleşme · bağışçının ve hastanın bütün kayıtlarına göre'));
        B.push(T({ cols: [col('Gösterge'), col('Eşleşme', 'intz'), col('Pay', 'pct')], rows: [
          ['Mükerrer eşleşme (bağışçının 2. ve sonraki eşleşmesi)', mkD.length, div(mkD.length, K.length)],
          ['Hasta kodu yazılı eşleşme', mkHk, div(mkHk, K.length)],
          ['Çok eşleşmeli hastanın eşleşmesi (aynı hasta koduyla birden çok)', mkH.length, div(mkH.length, K.length)],
          ['Çift kayıt şüphesi (aynı bağışçı, aynı talep tarihi)', mkC.length, div(mkC.length, K.length)]],
          note: 'Aynı bağışçı: Bağışçı Unit No’nun ilk 12 rakamı aynı olan kayıtlar. Aynı hasta: aynı hasta kodu. Bağışçının kaçıncı eşleşmesi olduğu, dönemden bağımsız olarak tablodaki bütün kayıtlara göre hesaplanır.' }));
      }
    }
    // kayıtlar (Excel; PDF isteğe bağlı)
    B.push(Object.assign(H('Eşleşme kayıtları', K.length + ' kayıt · talep tarihine göre'), { pdf: o.ayrinti, xlsx: false }));
    B.push(T({ sheet: 'Eşleşmeler', cols: [col('Talep', 'date', { a: 'c' }), col('Unit No'), col('Bağışçı'), col('Cinsiyet'), col('Merkez'), col('Devir'), col('Hasta türü'), col('Yaş'), col('Oran'),
      col('Numune'), col('Numune tarihi', 'date', { a: 'c' }), col('Talep → numune', 'int'), col('Durum'), col('Neden'), col('Personel'), col('Donör Takip'), col('Hasta kodu'), col('Bağışçının eşleşmesi')],
      xw: [11, 16, 22, 9, 16, 16, 14, 10, 8, 11, 12, 9, 22, 24, 14, 12, 14, 16],
      rows: K.map(function (r) { return [r.talep, v(r.unit), v(r.ad), v(r.cins), v(r.kbm), DT.khbm(v(r.devir)), v(r.tur), v(r.yas), v(r.oran).replace('\\', '/'), v(r.nDurum), r.numune, sureN(r), dur(r), [v(r.neden), ES.redDurum(r)].filter(Boolean).join(' · '), v(r.pers), donorOf(r) ? 'Var' : '',
        ES.hastaYaz(r.hasta), mz(r).cift ? 'çift kayıt?' : mz(r).top > 1 ? mz(r).n + '. eşleşme (' + mz(r).top + ')' : '']; }),
      pdf: o.ayrinti, uzun: true, empty: 'Bu dönemde eşleşme talebi yok' }));
    var stK = K.filter(function (r) { return ES.ekDolu(r.hasta ? Object.assign({}, r, { hasta: '' }) : r); });   // yalnız hasta kodu yazılmış kayıt bu listeye girmez
    if (stK.length) {
      B.push(Object.assign(H('Donör süreci ve tipi: kayıtlar', stK.length + ' kayıt · süreci, tipi ya da görüşü girilmiş'), { pdf: o.ayrinti, xlsx: false }));
      B.push(T({ sheet: 'Süreç ve Tip', cols: [col('Talep', 'date', { a: 'c' }), col('Unit No'), col('Bağışçı'), col('Merkez'), col('Donör süreci'), col('Randevu alındı', 'date', { a: 'c' }),
        col('Numune alındı', 'date', { a: 'c' }), col('DTL teslim', 'date', { a: 'c' }), col('Talep → DTL', 'int'), col('Donör tipi'), col('Görüş'), col('Durum'), col('Personel')],
        xw: [11, 16, 22, 16, 20, 12, 12, 12, 9, 14, 40, 22, 14],
        rows: stK.map(function (r) { return [r.talep, v(r.unit), v(r.ad), v(r.kbm), ES.surecAd(r.surec), isN(r.randevuT) ? r.randevuT : null, ES.numuneAlT(r), isN(r.dtlT) ? r.dtlT : null,
          isN(r.dtlT) && r.dtlT >= r.talep ? r.dtlT - r.talep : null, ES.tipAd(r.tip), v(r.gorus), dur(r), v(r.pers)]; }), pdf: o.ayrinti, uzun: true }));
    }
    // yönetici özeti
    var dash = [DONUT('Sonuca göre (devredilenler hariç)', ilkN(duR.map(function (r) { return [r[0], r[1], ES_DURUM_RENK[r[0]]]; }), 8), 'int', { v: Kb.length, f: 'int', l: 'eşleşme' })];
    if (dd.length) dash.push(ROW(LINE(dl.baslik + ' · talep ve numune', dl, [{ name: 'Talep', color: ES_RENK, values: dd.map(function (a) { return a.L.length; }) },
      { name: 'Numune alındı', color: '#15803d', values: dd.map(function (a) { return a.Lb.filter(alindi).length; }) }]),
      DONUT('Hasta türü', grup(Kb, function (r) { return ad(r.tur, ES.TUR, 'Girilmemiş'); }).map(function (g, i) { return [g.ad, g.L.length, ['#2F6FB0', '#D99A2B', '#5B3A8C', '#b8c0c8'][i % 4]]; }), 'int')));
    var bul = [];
    if (K.length) {
      bul.push(BUL(K.length + ' eşleşme talebi; ' + K.filter(giden).length + ' başka merkeze devredildi, ' + K.filter(gelen).length + ' devir alındı.'));
      bul.push(BUL('Konfirmasyon numunesi ' + nAl + ' eşleşmede alındı (' + yz(nAl, Kb.length) + ')' + (ortS(Kb) != null ? '; talepten ortalama ' + fmt(ortS(Kb), 'dec1') + ' gün sonra' : '') + '.'));
      if (nBek) bul.push(BUL(nBek + ' eşleşmede numune bekleniyor.', 'uyari'));
      if (nakil) bul.push(BUL('Nakil: ' + nakil + ' eşleşme (' + yz(nakil, Kb.length) + ').', 'iyi'));
      if (vaz + ina) bul.push(BUL('Bağışçı vazgeçti ' + vaz + ', sistem inaktivasyonu ' + ina + '.', 'kotu'));
      bul.push(BUL('Donör Takip’e geçen bağışçı: ' + bagli.length + ' (' + yz(bagli.length, Kb.length) + ').'));
      if (mkD.length || mkC.length) bul.push(BUL((mkD.length ? mkD.length + ' eşleşme mükerrer (bağışçının 2. ya da sonraki eşleşmesi)' : 'Mükerrer eşleşme yok') +
        (mkC.length ? '; ' + mkC.length + ' kayıtta çift kayıt şüphesi' : '') + '.', mkC.length ? 'uyari' : 'bilgi'));
      if (stN) {
        var stY = stAcik.filter(function (r) { return ES.tipNo(r) === 2; }).length;
        bul.splice(1, 0, BUL('Eşleşmede donör süreci: ' + stS[0].length + ' beklemede, ' + stS[1].length + ' randevu alındı, ' + stS[2].length + ' numune alındı, ' + stS[sonA].length + ' DTL’ye teslim edildi' +
          (stY ? '; açık kayıtların ' + stY + ' tanesi yüksek riskli' : '') + '.', stY ? 'uyari' : 'bilgi'));
      }
    }
    var not = 'Dönem: talep tarihine göre. Devredilen: Devir Durumu “Devir Yapılan KHBM” (numune ve sonuç oranlarına katılmaz); devir alınan: “Devreden KHBM”. ' +
      'Talep → numune: konfirmasyon numunesi “Alındı” olan eşleşmelerde talepten numune tarihine geçen gün. Donör Takip’e geçen: donör numarasının ilk 12 rakamı Bağışçı Unit No ile aynı olan kayıt.';
    return { landscape: true, info: [], blocks: B, dash: dash, bulgular: bul.slice(0, 5), ayrinti: { ad: 'Eşleşme kayıtları', n: K.length },
      ozet: K.length + ' eşleşme talebi · numune ' + yz(nAl, Kb.length) + ' · ' + K.filter(giden).length + ' devredildi · ' + bagli.length + ' Donör Takip’e geçti', not: not };
  }

  /* ================= 14 · NAKİL PLANLAMA =================
   * Eşleşme kayıtlarının nakil planları (TÜRKÖK Nakil Planlama). Dönem: satırın muayene tarihi (yoksa 1. muayene tarihi).
   * Geçerli: iptal edilmemiş satır. Güncel plan: kaydın geçerli satırlarından en son girileni. Yaklaşan muayene: güncel planının
   * muayene tarihi bugün ya da sonrası olan bağışçı (dönemden bağımsız, bugünkü durum). */
  var NP_RENK = '#0E7C86', NP_YAPAN_RENK = { 'Aferez Merkezi': '#2F6FB0', 'Bakanlık': '#5B3A8C', 'Kızılay': '#A3262A' };
  function nakilRaporu(c, o) {
    var ES = root.ES, E = c.es && c.es.kayitlar ? c.es : null, B = [];
    var isN = function (v) { return typeof v === 'number' && !isNaN(v); };
    var Lh = E && ES ? ES.npHepsi(E) : [];
    if (!Lh.length) {
      B.push({ type: 'kpis', items: [{ v: 0, f: 'int', l: 'Nakil planı satırı', c: NP_RENK }] });
      B.push(NOTE('Henüz nakil planı girilmedi. EŞLEŞME › Nakil Planlama’dan ya da eşleşme kaydının içinden plan eklenince bu rapor dolar.'));
      return { landscape: true, info: [], blocks: B, ozet: 'Nakil planı yok' };
    }
    var gun = function (p) { return isN(p.muayene) ? p.muayene : isN(p.m1) ? p.m1 : null; };
    var L = ES.npSirala(Lh.filter(function (z) { var g = gun(z.p); return o.tumu || (g != null && g >= o.from && g <= o.to); }));
    var gec = L.filter(function (z) { return !z.p.iptal; }), ipt = L.length - gec.length;
    var kay = {}, K = [];
    gec.forEach(function (z) { if (!kay[z.r.id]) { kay[z.r.id] = 1; K.push(z.r); } });
    var yak = [];
    E.kayitlar.forEach(function (r) { var s = ES.npSon(r); if (s && isN(s.muayene) && s.muayene >= c.today) yak.push({ r: r, p: s }); });
    yak.sort(function (a, b) { return a.p.muayene - b.p.muayene; });
    var v = function (x) { return ES.bos(x) ? '' : S(x).trim(); };
    var say = function (L2, f, bos) { var m = {}, sira = []; L2.forEach(function (z) { var k = f(z.p) || bos; if (m[k] == null) { m[k] = 0; sira.push(k); } m[k]++; }); return sira.map(function (k) { return [k, m[k]]; }).sort(function (a, b) { return b[1] - a[1]; }); };
    B.push({ type: 'kpis', items: [
      { v: gec.length, f: 'int', l: 'Geçerli plan satırı', c: NP_RENK }, { v: K.length, f: 'int', l: 'Planı olan bağışçı', c: '#2F6FB0' },
      { v: yak.length, f: 'int', l: 'Yaklaşan muayene (bugünden)', c: '#15803d', kars: false }, { v: ipt, f: 'int', l: 'İptal edilen satır', c: '#A3262A', y: -1 }] });
    var hucre = say(gec, function (p) { return v(p.hucre); }, 'Girilmemiş'), il = say(gec, function (p) { return v(p.il); }, 'Girilmemiş');
    var yapan = say(L, function (p) { return v(p.yapan); }, 'Girilmemiş').map(function (q) {
      var g = gec.filter(function (z) { return (v(z.p.yapan) || 'Girilmemiş') === q[0]; }).length;
      return [q[0], q[1], g, q[1] - g];
    });
    B.push(H('Hücre kaynağı ve aferez ili', 'geçerli plan satırları'));
    B.push(ROW(T({ cols: [col('Hücre kaynağı'), col('Satır', 'int'), col('Pay', 'pct')], rows: hucre.map(function (q) { return [q[0], q[1], div(q[1], gec.length)]; }), tot: ['Toplam', gec.length, gec.length ? 1 : null] }),
      T({ cols: [col('Aferez ili'), col('Satır', 'int'), col('Pay', 'pct')], rows: il.map(function (q) { return [q[0], q[1], div(q[1], gec.length)]; }), tot: ['Toplam', gec.length, gec.length ? 1 : null] })));
    B.push(H('İşlemi yapan', 'bütün satırlar; iptal edilenler ayrıca'));
    B.push(T({ cols: [col('İşlem yapan'), col('Satır', 'int'), col('Geçerli', 'int'), col('İptal', 'intz')], rows: yapan.map(function (q) { return q; }),
      tot: ['Toplam', L.length, gec.length, ipt] }));
    if (yak.length) {
      B.push(H('Yaklaşan muayeneler', 'güncel plana göre, en yakını üstte'));
      B.push(T({ cols: [col('Muayene', 'date', { a: 'c' }), col('Kalan gün', 'int'), col('Unit No'), col('Bağışçı'), col('İşlem yapan'), col('Hücre kaynağı'), col('Aferez ili')], xw: [12, 9, 16, 24, 16, 20, 14],
        rows: yak.map(function (z) { return [z.p.muayene, z.p.muayene - c.today, v(z.r.unit), v(z.r.ad), v(z.p.yapan), v(z.p.hucre), v(z.p.il)]; }) }));
    }
    B.push(H('Nakil planları', L.length + ' satır · muayene tarihi yeniden eskiye'));
    B.push(T({ sheet: 'Nakil Planlama', cols: [col('Unit No'), col('Bağışçı'), col('İşlem yapan'), col('Muayene', 'date', { a: 'c' }), col('1. muayene', 'date', { a: 'c' }), col('2. muayene', 'date', { a: 'c' }),
      col('3. muayene', 'date', { a: 'c' }), col('Hücre kaynağı'), col('Aferez ili'), col('1. aferez ili'), col('Durum'), col('İzin belgesi'), col('Not')], xw: [16, 24, 16, 12, 12, 12, 12, 20, 14, 14, 9, 14, 30],
      rows: L.map(function (z) { var p = z.p; return [v(z.r.unit), v(z.r.ad), v(p.yapan), isN(p.muayene) ? p.muayene : null, isN(p.m1) ? p.m1 : null, isN(p.m2) ? p.m2 : null, isN(p.m3) ? p.m3 : null,
        v(p.hucre), v(p.il), v(p.il1), p.iptal ? 'İptal' : 'Geçerli', ES.izinDolu(p.izin) ? (ES.izinRefakatci(p.izin) ? 'Var · refakatçi' : 'Var') : '', v(p.not)]; }), uzun: true }));
    var dash = [ROW(HB('Aferez iline göre (geçerli satır)', il.slice(0, 8).map(function (q) { return [q[0], q[1], NP_RENK]; })),
      DONUT('İşlemi yapan', yapan.map(function (q, i) { return [q[0], q[1], NP_YAPAN_RENK[q[0]] || PAL[i % PAL.length]]; }), 'int', { v: L.length, f: 'int', l: 'satır' }))];
    var bul = [BUL(gec.length + ' geçerli plan satırı, ' + K.length + ' bağışçı.')];
    if (yak.length) bul.push(BUL('Yaklaşan muayene: ' + yak.length + ' bağışçı; en yakını ' + DT.fmt(yak[0].p.muayene) + (yak[0].p.muayene === c.today ? ' (bugün)' : ' (' + (yak[0].p.muayene - c.today) + ' gün sonra)') + '.', 'iyi'));
    if (hucre.length) bul.push(BUL('Hücre kaynağı: ' + hucre.map(function (q) { return q[0] + ' ' + q[1]; }).join(', ') + '.'));
    if (il.length) bul.push(BUL('En çok aferez ili: ' + il[0][0] + ' (' + il[0][1] + ' satır).'));
    if (ipt) bul.push(BUL('İptal edilen satır: ' + ipt + ' (' + yz(ipt, L.length) + ').', 'uyari'));
    var izn = gec.filter(function (z) { return ES.izinDolu(z.p.izin); }).length;
    if (izn) bul.push(BUL('İzin belgesi hazırlanan geçerli satır: ' + izn + ' (' + yz(izn, gec.length) + ').'));
    var not = 'Dönem: satırın muayene tarihine göre (yoksa 1. muayene tarihi). Geçerli: iptal edilmemiş satır. Güncel plan: kaydın geçerli satırlarından en son girileni. ' +
      'Yaklaşan muayene: güncel planının muayene tarihi bugün ya da sonra olan bağışçı (dönemden bağımsız).';
    return { landscape: true, info: [], blocks: B, dash: dash, bulgular: bul.slice(0, 5), ayrinti: { ad: 'Nakil planları', n: L.length },
      ozet: gec.length + ' geçerli plan satırı · ' + K.length + ' bağışçı · ' + yak.length + ' yaklaşan muayene' + (ipt ? ' · ' + ipt + ' iptal' : ''), not: not };
  }

  /* ---------------- donör izin belgesi (resmî yazı) ----------------
   * Plan satırının izin bilgilerinden: donör için bir sayfa, refakatçinin adı varsa onun için ikinci sayfa. Her sayfa izin alınacak yere
   * hitap eder (makam/kişi, yer, adres, telefon), izin tarihlerini tabloyla verir; imza ve kaşe için yer bırakır.
   * Bağışçının T.C. kimlik no’su eşleşme kaydında varsa donör sayfasında adının yanında yazılır; refakatçi sayfasında yazılmaz.
   * c: { today, state }, r: eşleşme kaydı, p: plan satırı (p.izin dolu). */
  RP.izinBelgesi = function (c, r, p) {
    var ES = root.ES, iz = p.izin || {}, R = (c.state && c.state.settings && c.state.settings.rapor) || {};
    var v = function (x) { return S(x).replace(/\s+/g, ' ').trim(); }, up = function (x) { return v(x).toLocaleUpperCase('tr-TR'); };
    var donorAd = up(r.ad) || up(r.unit) || 'BAĞIŞÇI', donorTc = r.kb && r.kb.tc ? ' (T.C. Kimlik No: ' + v(r.kb.tc) + ')' : '';
    var tarih = function (x) { return typeof x === 'number' ? DT.fmt(x) : ''; };
    var satir = function (ad, bas, bit) {
      if (typeof bas !== 'number' && typeof bit !== 'number') return null;
      var a = typeof bas === 'number' ? bas : bit, b = typeof bit === 'number' ? bit : bas, g = ES.izinGun(a, b);
      return [ad, tarih(a), tarih(b), g == null ? '' : g + ' gün'];
    };
    var imza = [R.onaylayan ? v(R.onaylayan) : R.hazirlayan ? v(R.hazirlayan) : 'Türk Kızılay', R.onaylayan ? v(R.oUnvan) : R.hazirlayan ? v(R.hUnvan) : DT.MERKEZ.kod + ' ' + DT.MERKEZ.birim]
      .concat(R.onaylayan || R.hazirlayan ? ['Türk Kızılay · ' + DT.MERKEZ.kod + ' ' + DT.MERKEZ.birim] : []).filter(Boolean);
    var sayfa = function (o, kim) {
      var kime = [up(o.makam) || 'İLGİLİ MAKAMA', v(o.yer), v(o.adres), v(o.tel) ? 'Tel: ' + v(o.tel) : ''].filter(Boolean);
      var ad = kim === 'd' ? donorAd : up(o.ad);
      var govde = kim === 'd' ?
        [(v(o.yer) ? 'Kurumunuzdaki ' : '') + ad + donorTc + ', Türk Kızılay’a kayıtlı gönüllü kök hücre bağışçısıdır. Bağış süreci kapsamında aşağıda belirtilen tarihlerde ' +
          'muayene ile G-CSF uygulaması ve kök hücre toplama işlemleri için hazır bulunması gerekmektedir.',
          'Adı geçenin belirtilen tarihlerde izinli sayılması hususunda gereğini bilgilerinize rica ederiz.'] :
        [(v(o.yer) ? 'Kurumunuzdaki ' : '') + ad + ', gönüllü kök hücre bağışçısı ' + donorAd + ' adlı kişiye bağış sürecinde refakat edecektir.',
          'Adı geçenin aşağıda belirtilen tarihlerde izinli sayılması hususunda gereğini bilgilerinize rica ederiz.'];
      var rows = [satir('Muayene', o.mBas, o.mBit), satir('G-CSF ve ürün toplama', o.gBas, o.gBit)].filter(Boolean);
      return { type: 'belge', antet: 'TÜRK KIZILAY', birim: DT.MERKEZ.kod + ' ' + DT.MERKEZ.birim, tarih: DT.fmt(c.today), baslik: 'İZİN BELGESİ', alt: kim === 'd' ? 'Kök hücre bağışçısı' : 'Refakatçi',
        kime: kime, govde: govde, tablo: { cols: ['İzin', 'Başlama', 'Bitiş', 'Süre'], rows: rows, w: [40, 20, 20, 20] }, imza: imza };
    };
    var B = [sayfa(iz.d || {}, 'd')];
    if (ES.izinRefakatci(iz) && v(iz.r.ad)) B.push(sayfa(iz.r, 'r'));
    var dosyaAd = (v(r.ad) || v(r.unit) || 'bagisci').replace(/[^0-9A-Za-zÇĞİÖŞÜçğıöşü ]/g, '').trim().replace(/\s+/g, '_');
    return { title: 'İzin Belgesi', period: donorAd, belge: true, altBilgi: false, gizlilik: false, blocks: B, info: [], notlar: [],
      ozet: B.length > 1 ? 'Donör ve refakatçi için iki sayfa' : 'Donör için bir sayfa', dosya: 'Izin_Belgesi_' + dosyaAd + '_' + DT.iso(c.today) };
  };

  /* ---------------- rapor modeli ---------------- */
  /* ================= 13 · İPTAL · RED · ERTELEME (süreç durma) =================
   * Süreci duran: açıklamasında iptal, red, ertele, vazgeç ya da hasta ex geçen Donör Takip kayıtları (bir donörde tek durum: hasta ex >
   * vazgeçme > red > erteleme > iptal). Dönem: durma tarihi (durum uygulamada girildiyse o gün; eski kayıtlarda yapılmış son iş, çoğunlukla
   * sağlık kontrolü; Donör Süreci › Süreci duran ile aynı). Durma oranı: duran / (duran + dönemde toplama gerçekleşen).
   * Eşleşme aşamasında duran: Donör Takip kaydı açılmamış bağışçıların eşleşme kayıtları (talep tarihine göre; devrettiklerimiz hariç). */
  var ES_DURMA = [['Bağışçı Vazgeçti', 'Vazgeçme', '#5B3A8C'], ['Sistem İnaktivasyonu', 'İnaktivasyon', '#9D174D'], ['Bağışçı Kaynaklı İnaktivasyon', 'İnaktivasyon', '#c2410c'],
    ['Bağışçı Kaynaklı İptal', 'İptal', '#A3262A'], ['Nakil Merkezi Red', 'Red', '#0E7C86'], ['Hasta Ex', 'Hasta ex', '#1F3A5F']];
  function durmaRaporu(c, o) {
    var st = c.state, t = c.today, ES = root.ES, esV = ES && c.es && c.es.kayitlar && c.es.kayitlar.length ? c.es : null;
    var inR = function (s) { return o.tumu || (s != null && s >= o.from && s <= o.to); };
    var dz = esV ? ES.unitDizin(esV) : {}, esBul = function (x) { return esV ? ES.donorKaydi(dz, x.d, t) : null; };
    var adli = function (x) { return (S(x.d.hk) + S(x.d.ad)).length > 0; };
    var R = [];
    c.D.forEach(function (x) {
      if (!x.stopped || !adli(x)) return;
      var r = DT.surec(st, x, t, esBul(x), { esYuklu: !!esV });
      r.kapanis = DT.surecKapanis(r, t);
      if (!inR(r.kapanis)) return;
      r.durum = DT.durmaDurum(x); r.kaynak = DT.durmaKaynak(x); r.sr = DT.durmaSure(x); r.kova = DT.durmaKova(r.sr); r.asamaD = DT.durmaAsama(r);
      R.push(r);
    });
    R.sort(function (a, b) { return (a.kapanis == null) - (b.kapanis == null) || (a.kapanis || 0) - (b.kapanis || 0) || a.x.i - b.x.i; });
    var TP = c.D.filter(function (x) { return !x.stopped && adli(x) && x.d.top != null && x.d.top <= t && inR(x.d.top); });
    // sonra yeniden sürece giren: aynı donör numarasıyla daha sonra açılmış kayıt
    var dnoK = function (x) { return DT.fold(xtrim(x.d.dno)).replace(/\s+/g, ''); }, basT = function (x) { return x.d.sk != null ? x.d.sk : x.d.top; }, byDno = {};
    c.D.forEach(function (x) { var k = dnoK(x); if (k.length >= 6) (byDno[k] = byDno[k] || []).push(x); });
    R.forEach(function (r) {
      var b0 = basT(r.x), sonra = b0 == null ? [] : (byDno[dnoK(r.x)] || []).filter(function (y) { return y !== r.x && basT(y) != null && basT(y) > b0; });
      sonra.sort(function (a, b) { return basT(a) - basT(b); });
      r.yeniden = sonra[0] || null;
      r.yenidenTop = sonra.filter(function (y) { return !y.stopped && y.d.top != null && y.d.top <= t; })[0] || null;
    });
    // eşleşme aşamasında duran (bu eşleşme için Donör Takip süreci açılmamış; bağışçının eski süreci olsa da yeni eşleşmesi sayılır)
    var bagliId = esV ? ES.bagliEsler(esV, c.D, t, dz) : {};
    var E = [];
    if (esV) esV.kayitlar.forEach(function (r) {
      if (typeof r.talep !== 'number' || !inR(r.talep) || ES.eqx(r.devir, 'Devir Yapılan GVM') || bagliId[r.id]) return;
      var z = ES_DURMA.filter(function (q) { return DT.fold(xtrim(r.durum)) === DT.fold(q[0]); })[0];   // “SİStem İnaktivasyonu” da sayılır
      if (z) E.push({ r: r, durum: z[0], tur: z[1] });
    });
    E.sort(function (a, b) { return a.r.talep - b.r.talep; });
    var DUR = DT.DURMA, KAY = DT.DURMA_KAYNAK, n = R.length, nT = TP.length, oran = div(n, n + nT);
    var say = function (L, k, v) { var m = 0; L.forEach(function (r) { if (r[k] === v) m++; }); return m; };
    var durS = DUR.map(function (z) { return say(R, 'durum', z[0]); }), kayS = KAY.map(function (z) { return say(R, 'kaynak', z[0]); });
    var yen = R.filter(function (r) { return r.yeniden; }), yenTop = R.filter(function (r) { return r.yenidenTop; });
    var B = [];
    B.push({ type: 'kpis', per: 5, items: [
      { k: 'duran', v: n, f: 'int', l: 'Süreci duran donör', c: '#8a8f98', y: -1 }, { k: 'oran', v: oran, f: 'pct', l: 'Durma oranı', c: '#A3262A', y: -1 },
      { k: 'top', v: nT, f: 'int', l: 'Toplama gerçekleşen', c: '#15803d', y: 1 }, { k: 'es', v: esV ? E.length : null, f: 'int', l: 'Eşleşme aşamasında duran', c: '#0E7C86', y: -1 },
      { k: 'yeniden', v: yen.length, f: 'int', l: 'Sonra yeniden sürece giren', c: '#2F6FB0', kars: false }].concat(DUR.map(function (z, i) { return { k: z[0], v: durS[i], f: 'int', l: z[1], c: z[2], y: -1 }; })) });
    if (o.onceki) {
      // önceki dönem ilk donör kaydından önceyse (veri yok) donör göstergeleri karşılaştırılmaz
      var ilk = null; c.D.forEach(function (x) { var b = basT(x); if (adli(x) && b != null && (ilk == null || b < ilk)) ilk = b; });
      if (ilk == null || o.to < ilk) B[0].items.forEach(function (it) { if (it.k !== 'es') it.v = null; });
      return { landscape: true, info: [], blocks: B };
    }
    var dl = dilimler(o.from, o.to);
    // 1 · durum ve kaynak
    B.push(H('Durum ve kaynak', 'dönemde süreci duran ' + n + ' donör'));
    B.push(ROW(T({ title: 'Durum', cols: [col('Durum'), col('Donör', 'int'), col('Pay', 'pct')], rows: DUR.map(function (z, i) { return [z[1], durS[i], div(durS[i], n)]; }), tot: ['Toplam', n, n ? 1 : null] }),
      T({ title: 'Kaynak', cols: [col('Kaynak'), col('Donör', 'int'), col('Pay', 'pct')], rows: KAY.map(function (z, i) { return [z[1], kayS[i], div(kayS[i], n)]; }), tot: ['Toplam', n, n ? 1 : null] })));
    B.push(T({ title: 'Durum ve kaynak', cols: [col('Durum')].concat(KAY.map(function (z) { return col(z[1].replace(' kaynaklı', ''), 'intz'); })).concat([col('Toplam', 'int')]),
      rows: DUR.map(function (z, i) { return [z[1]].concat(KAY.map(function (k) { return R.filter(function (r) { return r.durum === z[0] && r.kaynak === k[0]; }).length; })).concat([durS[i]]); }),
      tot: ['Toplam'].concat(kayS).concat([n]),
      note: 'Bir açıklamada birden çok durum varsa biri sayılır: hasta ex > vazgeçme > red > erteleme > iptal (ör. “3 AY GEÇİCİ RED · SÜREÇ İPTAL” red sayılır). Kaynak açıklamadan okunur (hasta, bağışçı, nakil merkezi, ülke); red ve vazgeçme bağışçı kaynaklıdır.' }));
    // 2 · red ve erteleme süreleri, yeniden sürece girenler
    var RE = R.filter(function (r) { return r.durum === 'red' || r.durum === 'ertele'; });
    B.push(H('Red ve erteleme süreleri', RE.length + ' donör'));
    var srRows = DT.DURMA_SURE.map(function (z) { var a = say(R.filter(function (r) { return r.durum === 'red'; }), 'kova', z[0]), b = say(R.filter(function (r) { return r.durum === 'ertele'; }), 'kova', z[0]); return [z[1], a, b, a + b]; });
    B.push(ROW(T({ title: 'Süre (açıklamadaki “3 AY”, “6 HAFTA”, “SÜRESİZ” gibi)', cols: [col('Süre'), col('Red', 'intz'), col('Erteleme', 'intz'), col('Toplam', 'intz')],
      rows: srRows.filter(function (q) { return q[3]; }), tot: ['Toplam', durS[1], durS[2], durS[1] + durS[2]], empty: 'Dönemde red ya da erteleme yok' }),
      T({ title: 'Sonra yeniden sürece giren', cols: [col('Durum'), col('Süreci duran', 'int'), col('Yeniden kayıt', 'intz'), col('Toplama yapılan', 'intz')],
        rows: DUR.map(function (z, i) { var a = R.filter(function (r) { return r.durum === z[0]; }); return [z[1], durS[i], a.filter(function (r) { return r.yeniden; }).length, a.filter(function (r) { return r.yenidenTop; }).length]; }).filter(function (q) { return q[1]; }),
        tot: ['Toplam', n, yen.length, yenTop.length], note: 'Aynı donör numarasıyla daha sonra açılmış Donör Takip kaydı olanlar (dönem dışında açılmış olsa da).' })));
    // 3 · dönemlere göre
    var dlA = dl.map(function (d) {
      var a = R.filter(function (r) { return icinde(r.kapanis, d); }), tp = TP.filter(function (x) { return icinde(x.d.top, d); }).length;
      return { d: d, a: a, tp: tp, du: DUR.map(function (z) { return say(a, 'durum', z[0]); }) };
    });
    B.push(H(dl.baslik, 'durma tarihine göre'));
    if (dl.length > 1) B.push({ type: 'bars', stack: true, labels: dlA.map(function (q) { return q.d.ad; }), f: 'int', h: 110, xlsx: false,
      series: DUR.map(function (z, i) { return { name: z[1], color: z[2], values: dlA.map(function (q) { return q.du[i]; }) }; }) });
    B.push(T({ cols: [col(dl.sutun), col('Süreci duran', 'intz')].concat(DUR.map(function (z) { return col(z[1], 'intz'); })).concat([col('Toplama gerçekleşen', 'intz'), col('Durma oranı', 'pct')]),
      rows: dlA.map(function (q) { return [q.d.uzun, q.a.length].concat(q.du).concat([q.tp, div(q.a.length, q.a.length + q.tp)]); }),
      tot: ['Toplam', n].concat(durS).concat([nT, oran]) }));
    // 4 · durduğu aşama
    var asR = DT.DURMA_ASAMA.map(function (z) { return [z[1], z[0] === 'es' ? (esV ? E.length : null) : say(R, 'asamaD', z[0])]; }).filter(function (q) { return q[1] != null; });
    var tarihli = R.filter(function (r) { return r.x.d.durTarih != null; }).length;
    B.push(H('Durduğu aşama'));
    B.push(ROW(T({ cols: [col('Aşama'), col('Sayı', 'int'), col('Pay', 'pct')], rows: asR.map(function (q) { return [q[0], q[1], div(q[1], n + (esV ? E.length : 0))]; }),
      tot: ['Toplam', n + (esV ? E.length : 0), n + E.length ? 1 : null],
      note: 'Durma tarihi kayıtlı ' + tarihli + ' donör (durum uygulamada girilince yazılır). Tarihi olmayan eski kayıtlarda geçmiş sağlık kontrolü yapılmış sayılır; aşı ve toplama günü yalnız tarihi kayıtlı olanlarda ayrılır.' + (esV ? ' Eşleşme aşamasında: Donör Takip kaydı açılmamış eşleşmeler (talep tarihine göre).' : '') }),
      { type: 'hbars', rows: asR.map(function (q, i) { return [q[0], q[1], ['#0E7C86', '#2F6FB0', '#1F3A5F', '#D99A2B', '#15803d'][i % 5]]; }), f: 'int', xlsx: false }));
    // 5 · hastane, nakil merkezi, yöntem, ikamet
    var grup = function (keyFn) {
      var m = {}, ord = [], ekle = function (k) { if (!m[k]) { m[k] = { ad: k, n: 0, tp: 0, du: {}, mk: 0 }; ord.push(k); } return m[k]; };
      R.forEach(function (r) { var g = ekle(keyFn(r.x)); g.n++; g.du[r.durum] = (g.du[r.durum] || 0) + 1; if (r.kaynak === 'merkez') g.mk++; });
      TP.forEach(function (x) { ekle(keyFn(x)).tp++; });
      return ord.map(function (k) { var g = m[k]; g.oran = div(g.n, g.n + g.tp); return g; }).sort(function (a, b) { return b.n - a.n || b.tp - a.tp || S(a.ad).localeCompare(S(b.ad), 'tr'); });
    };
    var hG = grup(function (x) { return xtrim(x.d.hastane) || 'Belirtilmemiş'; });
    B.push(H('Toplama hastanesine göre'));
    B.push(T({ cols: [col('Hastane'), col('Süreci duran', 'intz')].concat(DUR.map(function (z) { return col(z[1], 'intz'); })).concat([col('Toplama gerçekleşen', 'intz'), col('Durma oranı', 'pct')]),
      rows: hG.map(function (g) { return [g.ad, g.n].concat(DUR.map(function (z) { return g.du[z[0]] || 0; })).concat([g.tp, g.oran]); }), tot: ['Toplam', n].concat(durS).concat([nT, oran]), empty: 'Dönemde kayıt yok' }));
    var sG = grup(function (x) { return x.yd === 1 ? 'Yurt dışı' : x.sehir || 'Girilmemiş'; }), mG = grup(function (x) { return xtrim(x.d.bolge) || 'Girilmemiş'; });
    // nakil merkezi adı serbest yazıldığı için yalnız en az 2 süreci duran merkezler (en çok 15); kalanlar tek satır
    var mGd = mG.filter(function (g) { return g.n; }), mGk = mGd.filter(function (g) { return g.n >= 2; }).slice(0, 15), kal = mGd.filter(function (g) { return mGk.indexOf(g) < 0; });
    if (kal.length) { var dg = { ad: 'Diğer merkezler (' + kal.length + ')', n: sum(kal, function (g) { return g.n; }), mk: sum(kal, function (g) { return g.mk; }), tp: sum(kal, function (g) { return g.tp; }) }; dg.oran = div(dg.n, dg.n + dg.tp); mGk.push(dg); }
    var mk = say(R, 'kaynak', 'merkez');
    B.push(H('Nakil merkezine göre', mk + ' nakil merkezi kaynaklı'));
    B.push(T({ title: 'Nakil merkezinin şehri', cols: [col('Şehir'), col('Süreci duran', 'intz'), col('Nakil merkezi kaynaklı', 'intz'), col('Toplama gerçekleşen', 'intz'), col('Durma oranı', 'pct')],
      rows: sG.map(function (g) { return [g.ad, g.n, g.mk, g.tp, g.oran]; }), tot: ['Toplam', n, mk, nT, oran], empty: 'Dönemde kayıt yok' }));
    B.push(T({ title: 'En az 2 donörün süreci duran nakil merkezleri', cols: [col('Nakil merkezi'), col('Süreci duran', 'int'), col('Nakil merkezi kaynaklı', 'intz'), col('Toplama gerçekleşen', 'intz'), col('Durma oranı', 'pct')],
      rows: mGk.map(function (g) { return [g.ad, g.n, g.mk, g.tp, g.oran]; }), empty: 'Dönemde süreci duran donör yok' }));
    var yG = grup(function (x) { return xtrim(x.d.yontem) || 'Belirtilmemiş'; }), iG = grup(function (x) { return x.ankara === 1 ? DT.ilAd() : x.ankara === 0 ? DT.ilDisiAd() : 'Girilmemiş'; });
    B.push(H('Yöntem ve ikamet'));
    var oranT = function (title, bas, G) { return T({ title: title, cols: [col(bas), col('Süreci duran', 'intz'), col('Toplama gerçekleşen', 'intz'), col('Durma oranı', 'pct')], rows: G.map(function (g) { return [g.ad, g.n, g.tp, g.oran]; }), tot: ['Toplam', n, nT, oran] }); };
    B.push(ROW(oranT('Yöntem', 'Yöntem', yG), oranT('İkamet', 'İkamet', iG)));
    // 6 · eşleşme aşamasında duranlar
    if (esV) {
      var eSay = ES_DURMA.map(function (z) { return [z[0], E.filter(function (e) { return e.durum === z[0]; }).length, z[2]]; }).filter(function (q) { return q[1]; });
      var nd = {}, ndO = [];
      E.forEach(function (e) { var k = (ES.bos(e.r.neden) ? 'Belirtilmemiş' : S(e.r.neden).trim()) + '|' + e.tur; if (!nd[k]) { nd[k] = 0; ndO.push(k); } nd[k]++; });
      B.push(H('Eşleşme aşamasında duranlar', 'Donör Takip kaydı açılmadan · ' + E.length + ' eşleşme'));
      B.push(ROW(T({ title: 'Durum', cols: [col('Durum'), col('Eşleşme', 'int'), col('Pay', 'pct')], rows: eSay.map(function (q) { return [q[0], q[1], div(q[1], E.length)]; }), tot: ['Toplam', E.length, E.length ? 1 : null], empty: 'Dönemde eşleşme aşamasında duran yok' }),
        T({ title: 'Vazgeçme / inaktivasyon nedeni', cols: [col('Neden'), col('Tür'), col('Eşleşme', 'int')], rows: ndO.sort(function (a, b) { return nd[b] - nd[a]; }).map(function (k) { var p = k.split('|'); return [p[0], p[1], nd[k]]; }), empty: 'Neden yok' })));
      if (dl.length > 1 && E.length) {
        var turler = []; E.forEach(function (e) { if (turler.indexOf(e.tur) < 0) turler.push(e.tur); });
        B.push(T({ title: dl.baslik + ' (talep tarihine göre)', cols: [col(dl.sutun), col('Toplam', 'intz')].concat(turler.map(function (q) { return col(q, 'intz'); })),
          rows: dl.map(function (d) { var a = E.filter(function (e) { return icinde(e.r.talep, d); }); return [d.uzun, a.length].concat(turler.map(function (q) { return a.filter(function (e) { return e.tur === q; }).length; })); }),
          tot: ['Toplam', E.length].concat(turler.map(function (q) { return E.filter(function (e) { return e.tur === q; }).length; })) }));
      }
    }
    // 7 · listeler
    var fs = function (v) { return v == null ? null : v; };
    B.push(Object.assign(H('Süreci duran donörler', n + ' donör'), { pdf: o.ayrinti, xlsx: false }));
    B.push(T({ sheet: 'Süreci duran donörler', cols: [col('Durma tarihi', 'date', { a: 'c' }), col('Tarih türü'), col('Hasta kodu'), col('Donör'), col('Hastane'), col('Yöntem'), col('Nakil merkezi'),
      col('Sağlık kontrolü', 'date', { a: 'c' }), col('Planlanan toplama', 'date', { a: 'c' }), col('Durum'), col('Kaynak'), col('Süre'), col('Aşama'), col('Açıklama'), col('Yeniden kayıt', 'date', { a: 'c' })],
      xw: [11, 10, 12, 22, 16, 11, 24, 11, 11, 10, 18, 14, 20, 40, 11],
      rows: R.map(function (r) {
        var d = r.x.d, kz = KAY.filter(function (z) { return z[0] === r.kaynak; })[0], sz = DT.DURMA_SURE.filter(function (z) { return z[0] === r.kova; })[0];
        return [r.kapanis, d.durTarih != null ? 'kayıtlı' : 'son iş', S(d.hk), S(d.ad), S(d.hastane), S(d.yontem), S(d.bolge), d.sk, d.top, DT.DURMA_AD[r.durum], kz ? kz[1] : '',
          r.durum === 'red' || r.durum === 'ertele' ? (sz ? sz[1] : '') : '', (DT.DURMA_ASAMA.filter(function (z) { return z[0] === r.asamaD; })[0] || [])[1] || '', S(d.aciklama), r.yeniden ? fs(basT(r.yeniden)) : null];
      }), pdf: o.ayrinti, uzun: true, empty: 'Dönemde süreci duran donör yok' }));
    if (esV) {
      B.push(T({ sheet: 'Eşleşme aşamasında duran', cols: [col('Talep', 'date', { a: 'c' }), col('Bağışçı'), col('Unit No'), col('Durum'), col('Neden'), col('Hasta türü'), col('İlgilenen personel')],
        xw: [11, 22, 16, 24, 26, 16, 16], rows: E.map(function (e) { var b = function (v) { return ES.bos(v) ? '' : S(v).trim(); }; return [e.r.talep, b(e.r.ad), b(e.r.unit), e.durum, b(e.r.neden), b(e.r.tur), b(e.r.pers)]; }),
        pdf: false, html: false, uzun: true, empty: 'Dönemde eşleşme aşamasında duran yok' }));
    }
    var info = [];
    if (!esV) info.push('Eşleşme tablosu yüklenmemiş: eşleşme aşamasında duranlar sayılmadı.');
    var not = 'Süreci duran: açıklamasında iptal, red, ertele, vazgeç ya da hasta ex geçen Donör Takip kayıtları (Excel’deki gibi; görevleri plan ve listelerden çıkar). ' +
      'Dönem durma tarihine göredir: durum uygulamada (Süreç durumu ekle, Mailden durum ekle ya da donör formu) girildiyse o gün; eski kayıtlarda yapılmış son iş (çoğunlukla sağlık kontrolü), Donör Süreci › Süreci duran ile aynı. ' +
      'Durma oranı: süreci duran / (süreci duran + dönemde toplama gerçekleşen). Süre açıklamadaki “3 AY”, “6 HAFTA”, “2 YIL”, “KALICI / SÜRESİZ” yazısından okunur. ' +
      'Eşleşme aşamasında duran: Donör Takip kaydı açılmamış bağışçıların eşleşme kaydında Durum = Bağışçı Vazgeçti, Sistem İnaktivasyonu, Bağışçı Kaynaklı İnaktivasyon / İptal, Nakil Merkezi Red ya da Hasta Ex (talep tarihine göre; başka merkeze devrettiklerimiz hariç).';
    // yönetici özeti
    var dash = [DONUT('Durum', DUR.map(function (z, i) { return [z[1], durS[i], z[2]]; }), 'int', { v: n, f: 'int', l: 'süreç durdu' })];
    var kayD = DONUT('Kaynak', KAY.map(function (z, i) { return [z[1], kayS[i], z[2]]; }), 'int');
    if (dl.length > 1 && dl.length <= 24) dash.push(ROW(LINE(dl.baslik + ' · süreci duran ve toplama gerçekleşen', dl, [{ name: 'Süreci duran', color: '#A3262A', values: dlA.map(function (q) { return q.a.length; }) },
      { name: 'Toplama gerçekleşen', color: '#15803d', values: dlA.map(function (q) { return q.tp; }) }]), kayD));
    else dash.push(kayD);
    var hO = hG.filter(function (g) { return g.n + g.tp > 0 && g.ad !== 'Belirtilmemiş'; });
    dash.push(ROW(hO.length ? ORAN('Durma oranı · toplama hastanesi', hO.map(function (g) { return { l: g.ad, v: g.oran, c: '#A3262A', alt: g.n + ' / ' + (g.n + g.tp) }; })) : null,
      HB('Durduğu aşama', asR.map(function (q, i) { return [q[0], q[1], ['#0E7C86', '#2F6FB0', '#1F3A5F', '#D99A2B', '#15803d'][i % 5]]; }))));
    // öne çıkanlar: özet, en sık durum ve kaynak, eşleşme aşaması, en yüksek durma oranı, yeniden sürece giren, red süreleri
    var bul = [], bulSon = [];
    if (n) {
      var ec = enCok(DUR.map(function (z, i) { return [z[1], durS[i]]; })), kc = enCok(KAY.filter(function (z) { return z[0]; }).map(function (z) { return [z[1], kayS[KAY.indexOf(z)]]; }));
      bul.push(BUL('Dönemde ' + n + ' donörün süreci durdu; durma oranı ' + fmt(oran, 'pct') + ' (' + n + ' duran, ' + nT + ' toplama).', 'uyari'));
      bul.push(BUL('En sık durum: ' + ec[0].toLocaleLowerCase('tr') + ' (' + ec[1] + ', ' + yz(ec[1], n) + ')' + (kc ? '; en sık kaynak: ' + kc[0].toLocaleLowerCase('tr') + ' (' + kc[1] + ')' : '') + '.'));
      var yuk = hO.filter(function (g) { return g.n >= 3 && g.n + g.tp >= 5; }).sort(function (a, b) { return b.oran - a.oran; })[0];
      if (yuk && oran != null && yuk.oran > oran + 0.05) bulSon.push(BUL('En yüksek durma oranı ' + yuk.ad + ': ' + fmt(yuk.oran, 'pct') + ' (' + yuk.n + ' / ' + (yuk.n + yuk.tp) + ').', 'uyari'));
      if (yen.length) bulSon.push(BUL('Süreci duran ' + n + ' donörden ' + yen.length + ' tanesi sonra yeniden sürece girdi' + (yenTop.length ? '; ' + yenTop.length + ' tanesinde toplama yapıldı' : '') + '.', 'iyi'));
      var redG = R.filter(function (r) { return r.durum === 'red'; }), gec = redG.filter(function (r) { return r.kova !== 'kalici' && r.kova !== 'yok'; }), kalc = redG.filter(function (r) { return r.kova === 'kalici'; });
      if (redG.length) {
        var sk = enCok(DT.DURMA_SURE.slice(0, 5).map(function (z) { return [z[1], say(gec, 'kova', z[0])]; }));
        bulSon.push(BUL('Red alan ' + redG.length + ' donörden ' + gec.length + ' geçici' + (sk ? ' (en çok ' + sk[0] + ')' : '') + (kalc.length ? ', ' + kalc.length + ' kalıcı / süresiz' : '') + '.'));
      }
    } else bul.push(BUL('Dönemde süreci duran donör yok' + (nT ? '; ' + nT + ' toplama gerçekleşti.' : '.'), 'iyi'));
    if (esV && E.length) {
      var et = {}; E.forEach(function (e) { et[e.tur] = (et[e.tur] || 0) + 1; });
      bul.push(BUL('Eşleşme aşamasında (Donör Takip kaydı açılmadan) ' + E.length + ' eşleşmede süreç durdu: ' + Object.keys(et).sort(function (a, b) { return et[b] - et[a]; }).map(function (k) { return k.toLocaleLowerCase('tr') + ' ' + et[k]; }).join(', ') + '.'));
    }
    bul = bul.concat(bulSon);
    return { landscape: true, info: info, blocks: B, dash: dash, bulgular: bul.slice(0, 5), n: n, nE: E.length,
      ayrinti: { ad: 'Süreci duran donörler listesi', n: n },
      ozet: n + ' süreç durdu (' + DUR.map(function (z, i) { return durS[i] ? z[1].toLocaleLowerCase('tr') + ' ' + durS[i] : ''; }).filter(Boolean).join(', ') + ') · durma oranı ' + fmt(oran, 'pct') + (esV ? ' · eşleşme aşamasında ' + E.length : ''), not: not };
  }
  /* ---------------- Veri denetimi (VD.denetle): dönemden bağımsız, uygulamadaki bütün kayıtlar ---------------- */
  function denetimRaporu(c, o) {
    var VD = root.VD, es = c.es && c.es.kayitlar && c.es.kayitlar.length ? c.es : null;
    var R = VD.denetle({ state: c.state, D: c.D, today: c.today, pool: c.pool, hrows: c.hrows, yrows: c.yrows, es: es });
    var SEV = {}, ALAN = {};
    VD.SEVIYE.forEach(function (z) { SEV[z[0]] = z; }); VD.ALAN.forEach(function (z) { ALAN[z[0]] = z[1]; });
    var K = R.kurallar, bulgulu = K.filter(function (k) { return k.kayitlar.length; }), top = R.say.hata + R.say.uyari + R.say.bilgi;
    var B = [];
    B.push({ type: 'kpis', per: 5, items: [
      { v: R.say.hata, f: 'int', l: 'Hata', c: SEV.hata[2], kars: false }, { v: R.say.uyari, f: 'int', l: 'Uyarı', c: SEV.uyari[2], kars: false },
      { v: R.say.bilgi, f: 'int', l: 'Bilgi', c: SEV.bilgi[2], kars: false }, { v: R.temizOran, f: 'pct', l: 'Hatasız ve uyarısız donör kaydı', c: '#15803d', kars: false },
      { v: K.length, f: 'int', l: 'Denetlenen kural', c: '#1F3A5F', kars: false }] });
    B.push(H('Kurallar', K.length + ' kural · ' + bulgulu.length + ' kuralda bulgu'));
    B.push(T({ title: 'Kural özeti', cols: [col('Alan'), col('Kural', 'txt', { wrap: 2 }), col('Düzey'), col('Kayıt', 'int'), col('Neden önemli', 'txt', { wrap: 3 })],
      rows: K.map(function (k) { return [ALAN[k.alan] || k.alan, k.ad + (k.excel ? ' (Excel KONTROL)' : ''), SEV[k.sev][1], k.kayitlar.length, k.neden]; }),
      tot: ['Toplam', '', '', top, ''],
      note: 'Hata: kayıt büyük olasılıkla yanlış, düzeltilmeli. Uyarı: eksik ya da şüpheli, bakılmalı. Bilgi: olağan olabilir, gözden geçirilmeli. “Excel KONTROL” kuralları Donör Takip Excel’indeki KONTROL sütunuyla aynıdır.' }));
    var satir = [];
    bulgulu.forEach(function (k) { k.kayitlar.forEach(function (r) { satir.push([SEV[k.sev][1], k.ad, r.etiket, r.detay]); }); });
    if (satir.length) {
      B.push(H('Bulunan kayıtlar', satir.length + ' bulgu'));
      B.push(T({ title: 'Düzeltilecek ya da bakılacak kayıtlar', cols: [col('Düzey'), col('Kural', 'txt', { wrap: 2 }), col('Kayıt', 'txt', { wrap: 2 }), col('Ayrıntı', 'txt', { wrap: 2 })], rows: satir }));
    }
    var KN = R.kontrol;
    B.push(H('Denetim kapsamı', 'denetim tarihi ' + DT.fmt(c.today)));
    B.push(T({ title: 'Denetlenen kayıtlar', cols: [col('Kayıt türü'), col('Sayı', 'int')],
      rows: [['Donör kaydı', KN.donor], ['Harcama satırı', KN.harcama], ['Yemek kartı yüklemesi', KN.yemek], ['Mesai günü (personel × gün)', KN.mesai], ['Eşleşme kaydı', KN.eslesme]] }));
    var bul = [];
    if (R.temizOran != null) bul.push(BUL('Hatasız ve uyarısız donör kaydı: ' + R.temiz + ' / ' + R.donor + ' (' + fmt(R.temizOran, 'pct') + ').', R.temizOran >= 0.95 ? 'iyi' : 'uyari'));
    bul.push(BUL(R.say.hata ? R.say.hata + ' kayıtta hata: ' + K.filter(function (k) { return k.sev === 'hata' && k.kayitlar.length; }).map(function (k) { return k.ad.toLocaleLowerCase('tr') + ' (' + k.kayitlar.length + ')'; }).join(', ') + '.' : 'Hata düzeyinde bulgu yok.', R.say.hata ? 'kotu' : 'iyi'));
    var en = bulgulu.filter(function (k) { return k.sev !== 'bilgi'; }).sort(function (a, b) { return b.kayitlar.length - a.kayitlar.length; })[0];
    if (en) bul.push(BUL('En çok uyarı: ' + en.ad.toLocaleLowerCase('tr') + ' (' + en.kayitlar.length + ').', 'uyari'));
    return { info: ['Denetim, uygulamadaki bütün kayıtları bugünkü hâliyle tarar; dönem seçimi uygulanmaz.'], blocks: B, bulgular: bul,
      ozet: R.say.hata + ' hata · ' + R.say.uyari + ' uyarı · ' + R.say.bilgi + ' bilgi · temiz donör kaydı ' + fmt(R.temizOran, 'pct'),
      not: 'Kurallar kayıtları değiştirmez; yalnız gösterir. Bir kayda dokununca uygulamada düzeltileceği sayfa açılır (Veri Denetimi sayfası). Değişiklikler Değişiklik Kaydı’nda kullanıcı, zaman ve kaynakla tutulur.' };
  }
  /* ---------------- Hesap doğrulama (VD.ozTest): bu cihazda, uydurma verilerle ---------------- */
  function ozTestRaporu(c, o) {
    var r = c.oz || root.VD.ozTest(), G = [];
    r.sonuc.forEach(function (s) { if (G.indexOf(s.grup) < 0) G.push(s.grup); });
    var B = [{ type: 'kpis', per: 4, items: [{ v: r.n, f: 'int', l: 'Test', c: '#1F3A5F', kars: false }, { v: r.basarili, f: 'int', l: 'Geçti', c: '#15803d', kars: false },
      { v: r.n - r.basarili, f: 'int', l: 'Başarısız', c: '#A3262A', kars: false }, { v: r.n ? r.basarili / r.n : null, f: 'pct', l: 'Başarı oranı', c: '#15803d', kars: false }] }];
    var yaz = function (v) { return v == null ? '—' : typeof v === 'string' ? v : JSON.stringify(v); };
    G.forEach(function (g) {
      var L = r.sonuc.filter(function (s) { return s.grup === g; });
      B.push(H(g, L.filter(function (s) { return s.ok; }).length + ' / ' + L.length + ' geçti'));
      B.push(T({ title: g, cols: [col('Test', 'txt', { wrap: 2 }), col('Beklenen', 'txt', { wrap: 2 }), col('Bulunan', 'txt', { wrap: 2 }), col('Sonuç')],
        rows: L.map(function (s) { return [s.ad, yaz(s.beklenen), yaz(s.bulunan), s.ok ? 'Geçti' : 'BAŞARISIZ']; }) }));
    });
    return { info: ['Test ortamı: ' + [c.cihaz, c.surum].filter(Boolean).join(' · ') + ' · sabit test günü ' + DT.fmt(r.bugun)], blocks: B,
      bulgular: [BUL(r.tamam ? 'Testlerin tamamı geçti (' + r.n + ' / ' + r.n + ').' : (r.n - r.basarili) + ' test başarısız; ayrıntı tablolarda.', r.tamam ? 'iyi' : 'kotu')],
      ozet: r.basarili + ' / ' + r.n + ' test geçti',
      not: 'Uydurma (gerçek olmayan) donör, harcama ve mesai verileriyle uygulamanın hesapları bu cihazda çalıştırıldı; sonuçlar, uygulamanın yazılı kurallarından elle çıkarılmış beklenen değerlerle karşılaştırıldı. Kayıtlı veriler kullanılmadı ve değişmedi.' };
  }
  var FN = function () { return { donor: donorRaporu, harcama: harcamaRaporu, isyuku: isYukuRaporu, ozet: ozetRaporu, yemek: yemekRaporu, mesai: mesaiRaporu, gunici: gunIciRaporu, asidis: asiDisRaporu, sonizlem: sonIzlemRaporu, dli: dliRaporu, surec: surecRaporu, eslesme: eslesmeRaporu, durma: durmaRaporu, nakil: nakilRaporu, denetim: denetimRaporu, oztest: ozTestRaporu }; };
  // önceki dönemin KPI değerleri (aynı rapor, önceki dönem): kars:false ve değeri olmayanlar hariç
  function karsilastir(c, o, fn, m) {
    var kp = m.blocks[0];
    if (!kp || kp.type !== 'kpis' || !kp.items.some(function (it) { return it.kars !== false; })) return null;
    var pd = RP.oncekiDonem(o.from, o.to, c.today), pm;
    try { pm = fn(c, Object.assign({}, o, { from: pd.from, to: pd.to, tumu: false, ayrinti: false, onceki: true })); } catch (e) { return null; }
    var pk = pm && pm.blocks && pm.blocks[0], pv = {};
    if (!pk || pk.type !== 'kpis') return null;
    pk.items.forEach(function (it) { pv[kpiKey(it)] = it.v; });
    var n = 0;
    kp.items.forEach(function (it) {
      if (it.kars === false || it.v == null || typeof it.v !== 'number') return;
      var p = pv[kpiKey(it)];
      if (p == null || typeof p !== 'number' || !isFinite(p)) return;
      it.p = p; n++;
    });
    if (!n) return null;
    pd.ad = pd.kismi ? DT.fmt(pd.from) + ' – ' + DT.fmt(pd.to) : RP.donemAd(pd.from, pd.to);
    return pd;
  }
  // KPI değişimlerinden öne çıkan iki cümle (en az %10 ya da 5 puan)
  function farkBulgular(kp) {
    var L = [];
    (kp ? kp.items : []).forEach(function (it) {
      if (it.p == null || !it.y || it.v == null) return;
      var fk = it.v - it.p, g = it.f === 'pct' ? Math.abs(fk) * 10 : it.p ? Math.abs(fk / it.p) : (it.v ? 1 : 0);
      if ((it.f === 'pct' && Math.abs(fk) < 0.05) || (it.f !== 'pct' && (g < 0.1 || Math.abs(fk) < 2 && it.f === 'int'))) return;
      var yon = fk > 0 ? 'arttı' : 'azaldı', iyi = (fk > 0 ? 1 : -1) * it.y > 0;
      var ne = it.f === 'pct' ? fmt(Math.abs(fk) * 100, 'dec1') + ' puan' : it.p ? fmt(Math.abs(fk / it.p), 'pct') : '';
      L.push({ g: g, b: BUL(S(it.l).replace(/\s·.*$/, '') + ': önceki döneme göre ' + (ne ? ne + ' ' : '') + yon + ' (' + fmt(it.p, it.f) + ' → ' + fmt(it.v, it.f) + ').', iyi ? 'iyi' : 'kotu') });
    });
    return L.sort(function (a, b) { return b.g - a.g; }).slice(0, 2).map(function (z) { return z.b; });
  }
  /** c: { state, D, pool, hrows, yrows, today, es } · o: { tur, from, to, ayrinti, filtre, imza } */
  RP.build = function (c, o) {
    o = Object.assign({}, o);
    o.tumu = o.from == null || o.to == null;
    var period = RP.donemAd(o.from, o.to);
    if (o.tumu) { var k = kapsam(c); o.from = k.from; o.to = k.to; }
    var fn = FN()[o.tur] || donorRaporu;
    var m = fn(c, o);
    m.tur = o.tur; m.title = BASLIK[o.tur] || 'Rapor'; m.period = period;
    var pd = o.tumu || o.kars === false ? null : karsilastir(c, o, fn, m);
    m.info = (o.tumu ? [] : [DT.fmt(o.from) + ' – ' + DT.fmt(o.to)]).concat(m.info || []);
    if (o.tumu) m.info.unshift(o.tur === 'oztest' ? 'Kurulum doğrulaması: uydurma verilerle' : 'Uygulamadaki bütün kayıtlar');
    m.notlar = m.info.slice(1);
    m.aralik = m.info[0];
    m.raporTarihi = DT.fmt(c.today);
    m.info[0] = m.info[0] + '  ·  Rapor tarihi: ' + DT.fmt(c.today);
    var R = (c.state.settings && c.state.settings.rapor) || {};
    if (R.hazirlayan) m.hazirlayan = R.hazirlayan;
    m.onceki = pd ? pd.ad : null;
    // yönetici özeti: KPI'lar, öne çıkanlar, grafikler · ardından içindekiler ve ayrıntılı bölümler (numaralı)
    var B = m.blocks, kp = B[0] && B[0].type === 'kpis' ? B[0] : null, bul = (m.bulgular || []).concat(farkBulgular(kp)).slice(0, 6), dash = m.dash || [];
    var ust = [H('Yönetici özeti', pd ? 'önceki dönem: ' + pd.ad + (pd.kismi ? ' (aynı gün sayısı)' : '') : 'dönemin özeti')];
    ust[0].num = false; ust[0].yonetici = true;
    if (kp) ust.push(kp);
    var bulB = { type: 'bulgular', title: 'Öne çıkanlar', items: bul };
    if (dash.length) { ust.push(ROW(bulB, dash[0])); ust = ust.concat(dash.slice(1)); }
    else ust.push(bulB);
    var detay = B.slice(kp ? 1 : 0), no = 0;
    detay.forEach(function (b) { if (b && b.type === 'h' && b.pdf !== false && b.num !== false) b.no = ++no; });
    m.blocks = ust.concat(no >= 3 ? [{ type: 'toc', html: false, xlsx: false }] : []).concat(detay.length ? [{ type: 'break', ilk: true }] : []).concat(detay);
    if (m.not) { var hn = H('Açıklamalar'); hn.num = false; m.blocks.push(hn, NOTE(m.not)); }
    if (o.imza !== false && R.imza !== false) m.blocks.push({ type: 'imza', html: false, xlsx: false, items: [{ rol: 'Hazırlayan', ad: R.hazirlayan || '', unvan: R.hUnvan || '' }, { rol: 'Onaylayan', ad: R.onaylayan || '', unvan: R.oUnvan || '' }] });
    m.footer = 'Donör Takip · ' + m.title + ' · ' + DT.fmt(c.today);
    m.dosya = DOSYA[o.tur] + '_' + (o.tumu ? 'tum_kayitlar' : DT.iso(o.from) + '_' + DT.iso(o.to));
    return m;
  };

  /* ---------------- PDF ---------------- */
  RP.toPdf = function (m) { return root.PDFR.build(m, fmt); };

  /* ---------------- Excel ---------------- */
  // stiller (xlsx-io): 1 tarih · 2 başlık · 3 sayfa başlığı · 5 gri · 6 gri tarih · 7 ₺ · 8 % · 9 kalın toplam · 10 kalın ₺ · 11 bölüm · 12 sayı · 13 kalın sayı · 14 kalın % · 15 not · 16 alt başlık · 17 ondalık · 18 saat · 19 kalın saat
  var XS = { date: 1, tl: 7, tlz: 7, tl0: 7, pct: 8, int: 12, intz: 12, dec1: 17, sa: 18, saz: 18 }, XT = { date: 9, tl: 10, tlz: 10, tl0: 10, pct: 14, int: 13, intz: 13, dec1: 17, txt: 9, sa: 19, saz: 19 };
  function xcell(v, f, tot, muted) {
    if (v == null || v === '') return tot ? { v: '', s: 9 } : '';
    if (typeof v === 'number' && !isNaN(v)) {
      if (f === 'saat' || f === 'sure' || f === 'fark') return { v: fmt(v, f), s: tot ? 9 : muted ? 5 : 0 };
      if (f === 'txt' || !f) return { v: v, s: tot ? 13 : muted ? 5 : 12 };
      return { v: f === 'tl' || f === 'tlz' || f === 'tl0' ? Math.round(v * 100) / 100 : v, s: tot ? XT[f] : f === 'date' && muted ? 6 : XS[f] };
    }
    return { v: S(v), s: tot ? 9 : muted ? 5 : 0 };
  }
  RP.toXlsx = function (m, z) {
    var X = root.XLSXIO, ozet = [], sheets = [], widths = [];
    var put = function (row) { ozet.push(row); row.forEach(function (c2, i) { var l = c2 && typeof c2 === 'object' ? (c2.s === 3 || c2.s === 11 ? 0 : String(c2.v == null ? '' : c2.v).length) : String(c2 == null ? '' : c2).length; if (c2 && c2.s === 7) l = l + 6; widths[i] = Math.max(widths[i] || 0, Math.min(l, 48)); }); };
    ozet.push([{ v: m.title, s: 3 }]); ozet.push([{ v: 'Dönem: ' + m.period, s: 16 }]);
    (m.info || []).forEach(function (l) { ozet.push([{ v: l, s: 15 }]); });
    if (m.onceki) ozet.push([{ v: 'Karşılaştırma: önceki dönem ' + m.onceki, s: 15 }]);
    ozet.push([]);
    var table = function (b, into) {
      if (b.title) into.put([{ v: b.title, s: 16 }]);
      into.put(b.cols.map(function (c2) { return { v: c2.t, s: 2 }; }));
      b.rows.forEach(function (r) { var v = r.v || r; into.put(b.cols.map(function (c2, i) { return xcell(v[i], c2.f, false, r.muted); })); });
      if (b.tot) into.put(b.cols.map(function (c2, i) { return xcell(b.tot[i], c2.f, true); }));
      if (b.note) into.put([{ v: b.note, s: 15 }]);
      into.put([]);
    };
    var main = { put: put };
    var each = function (b) {
      if (!b || b.xlsx === false) return;
      if (b.type === 'row') { b.items.forEach(each); return; }
      if (b.type === 'h') { ozet.push([{ v: (b.no != null ? b.no + '. ' : '') + b.text + (b.sub ? '  ·  ' + b.sub : ''), s: 11 }]); return; }
      if (b.type === 'note') { ozet.push([{ v: b.text, s: 15 }]); return; }
      if (b.type === 'kpis') {
        var kars = b.items.some(function (it) { return it.p != null; });
        put([{ v: 'Gösterge', s: 2 }, { v: 'Değer', s: 2 }].concat(kars ? [{ v: 'Önceki dönem', s: 2 }, { v: 'Değişim', s: 2 }] : []));
        b.items.forEach(function (it) {
          var r = [{ v: it.l, s: 0 }, xcell(it.v, it.f, true)];
          if (kars) r.push(xcell(it.p, it.f), it.p != null && it.v != null ? { v: root.PDFR ? root.PDFR.fark(it, fmt).metin : '', s: 0 } : '');
          put(r);
        });
        put([]); return;
      }
      if (b.type === 'bulgular') { ozet.push([{ v: b.title || 'Öne çıkanlar', s: 16 }]); (b.items || []).forEach(function (it) { ozet.push([{ v: '• ' + it.t, s: 0 }]); }); ozet.push([]); return; }
      if (b.type === 'bars' || b.type === 'line') { table({ title: b.title, cols: [{ t: '', f: 'txt' }].concat(b.series.map(function (s) { return { t: s.name, f: b.f }; })), rows: b.labels.map(function (l, i) { return [(b.uzun && b.uzun[i]) || l].concat(b.series.map(function (s) { return s.values[i]; })); }) }, main); return; }
      if (b.type === 'hbars') { table({ title: b.title, cols: [{ t: '', f: 'txt' }, { t: 'Değer', f: b.f }], rows: b.rows.map(function (r) { return [r[0], r[1]]; }) }, main); return; }
      if (b.type === 'donut') { var dt = sum(b.rows, function (r) { return r[1]; }); table({ title: b.title, cols: [{ t: '', f: 'txt' }, { t: 'Değer', f: b.f }, { t: 'Pay', f: 'pct' }], rows: b.rows.map(function (r) { return [r[0], r[1], div(r[1], dt)]; }), tot: ['Toplam', dt, dt ? 1 : null] }, main); return; }
      if (b.type === 'oran') { table({ title: b.title, cols: [{ t: '', f: 'txt' }, { t: 'Oran', f: 'pct' }, { t: 'Sayı', f: 'txt' }], rows: b.rows.map(function (r) { return [r.l, r.v, r.alt || '']; }) }, main); return; }
      if (b.type === 'huni') { table({ title: b.title, cols: [{ t: '', f: 'txt' }, { t: 'Sayı', f: b.f }, { t: 'Önceki adıma göre', f: 'pct' }], rows: b.rows.map(function (r, i) { return [r[0], r[1], i ? div(r[1], b.rows[i - 1][1]) : null]; }) }, main); return; }
      if (b.type === 'table') {
        if (b.sheet) {
          var rows = [[{ v: m.title + ' · ' + b.sheet, s: 3 }], [{ v: 'Dönem: ' + m.period, s: 16 }], []];
          var into = { put: function (r) { rows.push(r); } };
          table(Object.assign({}, b, { title: null, note: null }), into);
          if (rows.length && !rows[rows.length - 1].length) rows.pop();
          var heights = []; heights[3] = 30;
          sheets.push({ name: b.sheet.slice(0, 31), rows: rows, freezeRow: 4, filterRow: b.rows.length ? 4 : null, heights: heights,
            cols: b.xw || b.cols.map(function (c2) { return c2.f === 'date' ? 11 : c2.f === 'tl' ? 14 : c2.f && c2.f !== 'txt' ? 10 : 22; }) });
        } else table(b, main);
      }
    };
    m.blocks.forEach(each);
    var cols = []; for (var i = 0; i < Math.max(widths.length, 2); i++) cols.push(Math.max(i === 0 ? 30 : 11, Math.round((widths[i] || 8) * 1.1) + 2));
    var all = [{ name: 'Dashboard', rows: ozet, cols: cols }].concat(sheets);
    return z ? X.buildXlsxZ(all) : X.buildXlsx(all);
  };
  RP.toXlsxZ = function (m) { return RP.toXlsx(m, true); };

  root.RP = RP;
  if (typeof module !== 'undefined' && module.exports) module.exports = RP;
})(typeof window !== 'undefined' ? window : globalThis);
