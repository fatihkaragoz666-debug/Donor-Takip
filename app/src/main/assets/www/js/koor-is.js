/* Donör Takip – Koordinasyon birimlerinin günlük işi (KIS, 1.0.114).
 * Bölgenin iş yapışı Koordinasyon’a taşınır: bölgede Mihmandarlık sayfası bugünün ve yarının görevi, geri sayım uyarıları, “Yarının programı”
 * ve kontrol notuyla açılır; birim önce bugün ne yapacağını görür, sonra bölüme girer. Koordinasyon’da aynı sıra 18 bölge için kurulur:
 *   Eşleşme      · numunesi ya da DTL teslimi geciken eşleşmeler, gönderilecek izin yazıları, yeni talepler
 *   Mihmandarlık · bugünün ve yarının işleri, tarihi geçen işler, personeli atanmamış taşımalar, uygunluk sonucu gecikenler
 *   Mali İşler   · ayın gideri ve bütçe, gideri gelmeyen bölgeler, düzeltilecek satırlar
 * Her birim için: durum kutuları (KIS.kutular), iş listeleri (KIS.gundem), bölge durumu (KIS.bolgeler), bölgeye hatırlatma metni ve veri
 * kontrolü (KIS.kontrol). Mihmandarlık’ta ayrıca günün / haftanın programı metni (KIS.program; bölgedeki Çalışma Programı gibi).
 * Tablolar yalnız okunur. Paylaşılan metinlere bağışçı adı, hasta kodu ve not girmez; program metninde taşıma personelinin adı vardır.
 * DOM kullanmaz (tests/koor-is.test.js).
 */
(function (root) {
  'use strict';
  var DT = root.DT, KIS = {};
  var S = function (v) { return v == null ? '' : String(v); };
  var fold = function (s) { return DT.fold(S(s)); };
  var bk = function (s) { return fold(s).replace(/\s+/g, ' ').trim(); };
  var bos = function (v) { return v == null || (typeof v === 'string' && v.trim() === ''); };
  var gunNo = function (v) { return typeof v === 'number' && isFinite(v) && v > 20000 && v < 80000 ? Math.floor(v) : null; };
  var disi = function (v) { return /di[sş]/.test(fold(v)); };   // YURT DIŞI (fold: ı → i)
  var num = function (v) { return (+v || 0).toLocaleString('tr-TR'); };
  var KTm = function () { return root.KT; }, GMm = function () { return root.GM; };
  var bolgeAd = function (i) { return i >= 0 && i < 20 ? GMm().BOLGE[i].ad : 'Bölge yazılmamış'; };
  KIS.NUMUNE_GUN = 30; KIS.TESLIM_GUN = 14; KIS.UYGUN_GUN = 14; KIS.YENI_GUN = 7;   // gecikme sınırları (Türkiye Geneli uyarılarıyla aynı: 30 ve 14 gün)

  /** dönem süzgeci (talep ya da gider dönemi): { y, m } → işlev(seri gün); boşsa hepsi geçer */
  function donemSuz(d) { var y = d && +d.y || 0, m = d && +d.m || 0; return !y && !m ? null : function (t) { if (t == null) return false; var p = DT.parts(t); return (!y || p.y === y) && (!m || p.m === m); }; }

  /* ================= EŞLEŞME ================= */
  function esIs(T, today) {
    var on = T._.on; if (on.kis && on.kis.today === today) return on.kis;
    var KE = root.KE, K = KTm(), m = KE.tara(T, today), o = { today: today, n30: [], t14: [], yeni: [], bek: [0, 0, 0], buAy: 0, gecenAy: 0 }, p = DT.parts(today), i, gy = p.m === 1 ? p.y - 1 : p.y, gm = p.m === 1 ? 12 : p.m - 1;
    for (i = 0; i < T.n; i++) {
      var a = m.A[i], g = isNaN(m.bas[i]) ? null : today - Math.floor(m.bas[i]);
      if (a <= 2) { o.bek[a]++; if (a !== 1 && g != null && g > KIS.NUMUNE_GUN) o.n30.push([i, g]); if (a === 1 && g != null && g > KIS.TESLIM_GUN) o.t14.push([i, g]); }
      var t = gunNo(K.alan(T, i, 'talep')); if (t == null || t > today) continue;
      if (today - t < KIS.YENI_GUN) o.yeni.push([i, today - t]);
      var q = DT.parts(t); if (q.y === p.y && q.m === p.m) o.buAy++; else if (q.y === gy && q.m === gm && q.d <= p.d) o.gecenAy++;
    }
    var eski = function (x, y) { return y[1] - x[1] || x[0] - y[0]; }; o.n30.sort(eski); o.t14.sort(eski); o.yeni.sort(function (x, y) { return x[1] - y[1] || y[0] - x[0]; });
    return (on.kis = o);
  }

  /* ================= MİHMANDARLIK ================= */
  var TIP = { sk: 'Sağlık kontrolü', top: 'Ürün toplama', top2: 'Toplama · 2. gün', tas: 'Ürün taşıma', teslim: 'Teslim' };
  KIS.TIP = TIP;
  var tipSay = function (L) { var s = { sk: 0, top: 0, tas: 0 }; L.forEach(function (e) { if (e.tip === 'sk') s.sk++; else if (e.tip === 'top' || e.tip === 'top2') s.top++; else s.tas++; }); return [s.sk ? s.sk + ' SK' : '', s.top ? s.top + ' toplama' : '', s.tas ? s.tas + ' taşıma' : ''].filter(Boolean).join(' · '); };
  function mihIs(T, today) {
    var on = T._.on; if (on.kis && on.kis.today === today) return on.kis;
    var KM = root.KM, K = KTm(), m = KM.tara(T, today), o = { today: today, gecmis: [], uygun: [], topPlan: [], skPlan: [], surec: 0 }, i;
    for (i = 0; i < T.n; i++) {
      var d = m.D[i]; if (d.grup !== 'surec') continue; o.surec++;
      if (d.plan && d.gun > 0) o.gecmis.push([i, d.gun]);
      else if (d.k === 'deg' && d.gun != null && d.gun > KIS.UYGUN_GUN) o.uygun.push([i, d.gun]);
      else if (d.k === 'topPlan') o.topPlan.push([i, d.gun]); else if (d.k === 'skPlan') o.skPlan.push([i, d.gun]);
    }
    [o.gecmis, o.uygun, o.topPlan, o.skPlan].forEach(function (L) { L.sort(function (x, y) { return (y[1] == null ? -1e9 : y[1]) - (x[1] == null ? -1e9 : x[1]) || x[0] - y[0]; }); });
    o.bugun = K.mihOlaylar(T, today, today, null); o.yarin = K.mihOlaylar(T, today + 1, today + 1, null);
    var Ts = K.mihTasimalar(T, today, today + 6, null).filter(function (x) { return !x.teslim; }); o.tasima = Ts.length;
    o.personelsiz = Ts.filter(function (x) { return x.atanan === 0 && !disi(K.alan(T, x.i, 'yurt')); });   // yurt dışına giden ürünü birim personeli taşımaz (bölgedeki kural)
    return (on.kis = o);
  }

  /** önümüzdeki 7 günde personeli atanmamış yurt içi taşıma sayısı */
  KIS.personelsiz = function (T, today) { return mihIs(T, today).personelsiz.length; };

  /* ================= MALİ İŞLER ================= */
  function maliIs(T, today, ay) {
    var KF = root.KF, a = ay && ay.y && ay.m ? { y: +ay.y, m: +ay.m } : KF.varsayilanAy(T, today), A = KF.ay(T, a.y, a.m), var_ = {}, G = GMm();
    A.bolge.forEach(function (b) { var_[b.i] = 1; });
    return { ay: a, A: A, gelmeyen: G.BOLGE.slice(0, 18).filter(function (b) { return !var_[b.i]; }).map(function (b) { return b.i; }) };
  }
  KIS.maliAy = maliIs;

  /* ---------------- durum kutuları: [{ k, n (yazı), l, s, ton: '' | 'warn' | 'warnor' | 'ok', h (sayfa), ui (sayfa açılırken seçilecek süzgeç) }] ---------------- */
  /** iz: izin yazıları özeti (KE.izinOzet; yalnız Eşleşme) · B: bütçe kaynağı (yalnız Mali İşler) · tl: tutar yazısı */
  KIS.kutular = function (tur, T, today, o) {
    o = o || {};
    if (tur === 'es') {
      var e = esIs(T, today), iz = o.iz || { bekleyen: 0, enEski: null }, nb = e.bek[0] + e.bek[2];
      return [{ k: 'numune', n: num(nb), l: 'Numune bekleyen', s: e.n30.length ? num(e.n30.length) + ' eşleşme 30 günü geçti' : '30 günü geçen yok', ton: e.n30.length ? 'warn' : 'ok', h: '/kt/es/bekleyen', ui: { keBkMin: e.n30.length ? '30' : '', keBkGrup: '', keBkBolge: '' } },
        { k: 'teslim', n: num(e.bek[1]), l: 'DTL teslimi bekleyen', s: e.t14.length ? num(e.t14.length) + ' numune 14 günü geçti' : '14 günü geçen yok', ton: e.t14.length ? 'warnor' : 'ok', h: '/kt/es/bekleyen', ui: { keBkGrup: 'teslim', keBkMin: '', keBkBolge: '' } },
        { k: 'izin', n: num(iz.bekleyen), l: 'Gönderilecek izin yazısı', s: iz.bekleyen ? (iz.enEski > 0 ? 'en eskisi ' + iz.enEski + ' gün önce geldi' : 'bugün geldi') : 'bekleyen yazı yok', ton: iz.bekleyen ? (iz.enEski > 2 ? 'warn' : 'warnor') : 'ok', h: '/kt/es/izin', ui: { keIzDurum: 'bekleyen' } },
        { k: 'yeni', n: num(e.buAy), l: 'Bu ay gelen talep', s: 'geçen ay bugüne kadar ' + num(e.gecenAy), ton: '', h: '/kt/es/kayitlar', ui: { ktYil: String(DT.year(today)), ktAy: String(DT.parts(today).m), ktBolge: '', ktKat: '', ktAra: '', ktDeg: false }, kt: 'es' }];
    }
    if (tur === 'mih') {
      var m = mihIs(T, today);
      return [{ k: 'bugun', n: num(m.bugun.length), l: 'Bugün · iş', s: tipSay(m.bugun) || 'planlı iş yok', ton: '', h: '/kt/mih/takip', ui: { ktPlanKip: 'hafta', ktHafta: null, ktBolge: '' }, kt: 'mih' }, { k: 'yarin', n: num(m.yarin.length), l: 'Yarın · iş', s: tipSay(m.yarin) || 'planlı iş yok', ton: '', h: '/kt/mih/takip', ui: { ktPlanKip: 'hafta', ktHafta: DT.weekStart(today + 1), ktBolge: '' }, kt: 'mih' },
        { k: 'gecmis', n: num(m.gecmis.length), l: 'Tarihi geçen iş', s: m.gecmis.length ? 'sonucu işlenmemiş SK ve toplama' : 'hepsi işlenmiş', ton: m.gecmis.length ? 'warn' : 'ok', h: '/kt/mih/surec', ui: { kmGrup: '', kmBolge: '' } },
        { k: 'personel', n: num(m.personelsiz.length), l: 'Personel bekleyen taşıma', s: '7 günde ' + num(m.tasima) + ' taşıma', ton: m.personelsiz.length ? 'warnor' : 'ok', h: '/kt/mih/plan', ui: { ktAtaKip: 'tas', ktHafta: null, ktBolge: '' }, kt: 'mih' }];
    }
    var f = maliIs(T, today), KF = root.KF, B = KF.butce(T, o.B || null, today), kn = KF.kontrolSay(T), tl = o.tl || function (v) { return num(Math.round(v)) + ' ₺'; }, fk = f.A.onceki && f.A.onceki.toplam ? (f.A.toplam - f.A.onceki.toplam) / Math.abs(f.A.onceki.toplam) : null;
    return [{ k: 'ay', n: tl(f.A.toplam), l: KF.ayAd(f.ay.y, f.ay.m) + ' gideri', s: fk == null ? num(f.A.n) + ' satır' : (fk >= 0 ? '%' + Math.round(fk * 100) + ' arttı' : '%' + Math.round(-fk * 100) + ' azaldı') + ' · önceki aya göre', ton: '', h: '/kt/mali/ay', ui: { kfAy: f.ay.y + '-' + f.ay.m, kfBolge: '', kfFonk: '' } },
      B.butce != null ? { k: 'butce', n: tl(Math.abs(B.kalan)), l: B.kalan >= 0 ? B.yil + ' bütçesinden kalan' : B.yil + ' bütçesi aşımı', s: '%' + Math.round(B.oran * 100) + ' harcandı', ton: B.kalan < 0 ? 'warn' : B.oran > 0.9 ? 'warnor' : 'ok', h: '/kt/mali/butce', ui: {} } : { k: 'butce', n: tl(B.toplam), l: B.yil + ' gideri', s: 'bütçe bilgisi alınmadı', ton: '', h: '/kt/mali/butce', ui: {} },
      { k: 'gelmeyen', n: num(f.gelmeyen.length), l: 'Gideri gelmeyen bölge', s: KF.ayAd(f.ay.y, f.ay.m), ton: f.gelmeyen.length ? 'warnor' : 'ok', act: 'kisGit', v: 'bolge' }, { k: 'kontrol', n: num(kn), l: 'Düzeltilecek satır', s: kn ? 'eksik, tanınmayan, mükerrer' : 'kontrolden geçti', ton: kn ? 'warn' : 'ok', h: '/kt/mali/kontrol', ui: { kfKGrup: '' } }];
  };

  /* ---------------- iş listeleri: [{ k, ad, acik, cls, n, L: [[kayıt, ek yazı, ek sınıf]] ya da olay, h, ui }] · yalnız dolu gruplar (bugün hep durur) ---------------- */
  KIS.gundem = function (tur, T, today, o) {
    o = o || {}; var G = [];
    var ek = function (g) { g.n = g.L.length; if (g.n || g.hep) G.push(g); };
    if (tur === 'es') {
      var e = esIs(T, today), gun = function (z) { return [z[0], z[1] + ' gündür bekliyor']; };
      if (o.izL && o.izL.length) G.push({ k: 'izin', ad: 'Bölgeye gönderilecek izin yazıları', acik: 'Bakanlıktan geldi, bölgeye iletilmedi · en eski üstte', cls: 'p-or', n: o.izL.length, izin: o.izL, L: [], h: '/kt/es/izin', ui: { keIzDurum: 'bekleyen' } });
      ek({ k: 'n30', ad: 'Numunesi 30 günü geçenler', acik: 'Bölgeden konfirmasyon numunesi bekleniyor · en eski üstte', cls: 'p-red', L: e.n30.map(gun), h: '/kt/es/bekleyen', ui: { keBkMin: '30', keBkGrup: '', keBkBolge: '' } });
      ek({ k: 't14', ad: 'Teslimi 14 günü geçen numuneler', acik: 'Numune alındı, DTL teslim tarihi girilmedi', cls: 'p-or', L: e.t14.map(gun), h: '/kt/es/bekleyen', ui: { keBkGrup: 'teslim', keBkMin: '', keBkBolge: '' } });
      ek({ k: 'yeni', ad: 'Son 7 günde gelen talepler', acik: 'Yeni eşleşme talepleri · en yeni üstte', cls: 'p-pri', L: e.yeni.map(function (z) { return [z[0], z[1] === 0 ? 'bugün geldi' : z[1] === 1 ? 'dün geldi' : z[1] + ' gün önce geldi']; }), h: '/kt/es/kayitlar', ui: {}, kt: 'es' });
      return G;
    }
    if (tur === 'mih') {
      var m = mihIs(T, today), gy = function (s) { return function (z) { return [z[0], z[1] == null ? 'tarih yok' : z[1] + s]; }; };
      ek({ k: 'bugun', ad: 'Bugünün işleri', acik: 'Sağlık kontrolü, toplama, taşıma', cls: 'p-pri', olay: m.bugun, L: m.bugun, hep: true, bos: 'Bugün için planlı iş yok', h: '/kt/mih/takip', ui: { ktPlanKip: 'hafta', ktHafta: null, ktBolge: '' }, kt: 'mih' });
      ek({ k: 'gecmis', ad: 'Tarihi geçen işler', acik: 'Günü geçti, sonucu tabloya işlenmedi · en çok geçen üstte', cls: 'p-red', L: m.gecmis.map(gy(' gün geçti')), h: '/kt/mih/surec', ui: { kmGrup: '', kmBolge: '' } });
      ek({ k: 'personel', ad: 'Personeli atanmamış taşımalar', acik: 'Önümüzdeki 7 gün · yurt içi', cls: 'p-or', L: m.personelsiz.map(function (x) { return [x.i, 'Taşıma ' + DT.fmtShort(x.gun) + ' ' + DT.gun(x.gun) + (x.tarihli ? '' : ' (toplama günü)')]; }), ata: true, h: '/kt/mih/plan', ui: { ktAtaKip: 'tas', ktHafta: null, ktBolge: '' }, kt: 'mih' });
      ek({ k: 'yarin', ad: 'Yarının işleri', acik: DT.gun(today + 1) + ', ' + DT.fmt(today + 1), cls: 'p-pri', olay: m.yarin, L: m.yarin, h: '/kt/mih/takip', ui: { ktPlanKip: 'hafta', ktHafta: DT.weekStart(today + 1), ktBolge: '' }, kt: 'mih' });
      ek({ k: 'uygun', ad: 'Uygunluk sonucu 14 günü geçenler', acik: 'SK’ye gidildi, sağlık değerlendirme sonucu girilmedi', cls: 'p-or', L: m.uygun.map(gy(' gündür bekliyor')), h: '/kt/mih/surec', ui: { kmGrup: 'deg', kmBolge: '' } });
      ek({ k: 'topPlan', ad: 'Toplama tarihi verilecekler', acik: 'Uygun bulundu ya da toplama ertelendi, geçerli tarih yok', cls: 'p-asi', L: m.topPlan.map(gy(' gündür bekliyor')), h: '/kt/mih/surec', ui: { kmGrup: 'topPlan', kmBolge: '' } });
      return G;
    }
    var KF = root.KF, Rr = KF.tara(T).R;
    KF.kontrol(T).forEach(function (g) { if (g.onem && g.n) ek({ k: 'k-' + g.k, ad: g.ad, acik: g.acik, cls: g.cls, L: g.L, h: '/kt/mali/kontrol', ui: { kfKGrup: g.k } }); });
    var son = []; Rr.forEach(function (r, i) { if (r.t != null && r.u != null && r.t <= today) son.push(i); }); son.sort(function (a, b) { return Rr[b].t - Rr[a].t || b - a; });
    ek({ k: 'son', ad: 'Son girilen giderler', acik: 'Gider tarihi en yeni satırlar', cls: 'p-pri', L: son.slice(0, 200).map(function (i) { return [i, '']; }), h: '/kt/mali/kayitlar', ui: {}, kt: 'mali', sayisiz: true });
    return G;
  };

  /* ---------------- bölgelere göre durum ---------------- */
  /** d: { y, m } dönem (Eşleşme ve Mihmandarlık’ta talep dönemi; boşsa bütün açık işler · Mali İşler’de gider dönemi)
   *  → { cols: [{ t, f }], rows: [{ q: bölge, v: [], uyari: işlem gerekiyor mu }], tot, not } · 18 bölgenin tamamı sıradadır */
  KIS.bolgeler = function (tur, T, today, d) {
    var K = KTm(), suz = donemSuz(d), B = [], i, q, c = function (t, f) { return { t: t, f: f || 'intz' }; }; for (i = 0; i < 20; i++) B.push(null);
    var al = function (b, n) { b = b >= 0 && b < 20 ? b : 19; if (!B[b]) { B[b] = []; for (var j = 0; j < n; j++) B[b].push(0); } return B[b]; };
    if (tur === 'es') {
      var m = root.KE.tara(T, today); for (i = 0; i < 18; i++) al(i, 6);
      for (i = 0; i < T.n; i++) { var a = m.A[i]; if (a > 2 || (suz && !suz(gunNo(K.alan(T, i, 'talep'))))) continue; var o = al(m.B[i], 6), g = isNaN(m.bas[i]) ? null : today - Math.floor(m.bas[i]); o[a === 1 ? 1 : 0]++; o[2]++; if (g != null && a !== 1 && g > KIS.NUMUNE_GUN) o[3]++; if (g != null && a === 1 && g > KIS.TESLIM_GUN) o[4]++; if (g != null && g > o[5]) o[5] = g; }
      return bitir(B, [c('Numune bekleyen'), c('Teslim bekleyen'), c('Toplam'), c('30 günü geçen'), c('Teslimi 14 günü geçen'), c('En eski (gün)')], function (v) { return v[3] + v[4] > 0; }, function (x, y) { return y[3] + y[4] - x[3] - x[4] || y[2] - x[2]; }, [5]);
    }
    if (tur === 'mih') {
      var D = root.KM.tara(T, today).D, IX = { skPlan: 0, sk: 1, deg: 2, topPlan: 3, top: 4 }; for (i = 0; i < 18; i++) al(i, 7);
      for (i = 0; i < T.n; i++) { var x = D[i]; if (x.grup !== 'surec' || (suz && !suz(gunNo(K.alan(T, i, 'talep'))))) continue; var w = al(K.bolge(T, i), 7); w[IX[x.k]]++; w[5]++; if (x.plan && x.gun > 0) w[6]++; }
      return bitir(B, [c('SK planlanacak'), c('Sağlık kontrolü'), c('Uygunluk'), c('Toplama planlanacak'), c('Toplama'), c('Süreçte'), c('Tarihi geçen')], function (v) { return v[6] > 0; }, function (p, r) { return r[6] - p[6] || r[5] - p[5]; });
    }
    var KF = root.KF, R = KF.tara(T).R, y = d && +d.y || 0, mm = d && +d.m || 0, oy = mm ? (mm === 1 ? y - 1 : y) : y - 1, om = mm ? (mm === 1 ? 12 : mm - 1) : 0; for (i = 0; i < 18; i++) al(i, 6);
    R.forEach(function (r) {
      if (r.t == null || r.u == null) return; q = r.b < 0 ? 19 : r.b; var bu = (!y || r.y === y) && (!mm || r.m === mm), on = y && r.y === oy && (!om || r.m === om); if (!bu && !on) { if (q < 18 && r.t > B[q][5]) B[q][5] = r.t; return; }
      var o2 = al(q, 6); if (bu) { o2[0] += r.u; o2[3]++; if (r.bag) o2[4] += r.u; } else o2[1] += r.u; if (r.t > o2[5]) o2[5] = r.t;
    });
    B.forEach(function (o3) { if (o3) { o3[2] = o3[1] ? (o3[0] - o3[1]) / Math.abs(o3[1]) : null; if (!o3[5]) o3[5] = null; } });
    var out = bitir(B, [c('Gider', 'tlz'), c(mm ? 'Önceki ay' : 'Önceki yıl', 'tlz'), c('Değişim', 'pct'), c('Satır'), c('Bağışçı gideri', 'tlz'), c('Son gider', 'date')], function (v) { return !v[3]; }, function (p, r) { return r[0] - p[0]; }, [2, 5]);
    out.tot[2] = out.tot[1] ? (out.tot[0] - out.tot[1]) / Math.abs(out.tot[1]) : null; out.tot[5] = null; if (!y) { out.cols.splice(1, 2); out.rows.forEach(function (r) { r.v.splice(1, 2); }); out.tot.splice(1, 2); }
    return out;
  };
  function bitir(B, cols, uyari, sira, enler) {
    var rows = []; B.forEach(function (v, q) { if (v && (q < 18 || v.some(function (x) { return x; }))) rows.push({ q: q, ad: bolgeAd(q), v: v, uyari: q < 18 && uyari(v) }); });
    rows.sort(function (a, b) { return sira(a.v, b.v) || a.q - b.q; });
    var tot = cols.map(function (c, j) { return rows.reduce(function (a, r) { var x = r.v[j]; return enler && enler.indexOf(j) >= 0 ? Math.max(a, x || 0) : a + (x || 0); }, 0); });
    return { cols: cols, rows: rows, tot: tot };
  }

  /* ---------------- bölgeye hatırlatma metni: { konu, metin } ---------------- */
  /** Eşleşme: bekleyenler (KE.bekleyenMetin) · Mihmandarlık: tarihi geçen, uygunluk ve toplama tarihi bekleyen iş emirleri · Mali İşler: gideri gelmeyen ay */
  KIS.hatirlat = function (tur, T, today, b, o) {
    var G = GMm(), K = KTm(), tam = G.BOLGE[b].tam, lim = 40;
    if (tur === 'es') return { konu: 'Bekleyen eşleşmeler · ' + G.BOLGE[b].ad, metin: root.KE.bekleyenMetin(T, today, b, lim) };
    if (tur === 'mih') {
      var m = mihIs(T, today), L = [tam + ' · süren mihmandarlık işleri (' + DT.fmt(today) + ')'], n = 0, D = root.KM.tara(T, today).D;
      var grup = function (ad, A, yazi) { var X = A.filter(function (z) { return K.bolge(T, z[0]) === b; }); if (!X.length) return; n += X.length; L.push('', ad + ' (' + X.length + ')'); X.slice(0, lim).forEach(function (z) { L.push('• ' + (S(K.alan(T, z[0], 'barkod')).trim() || '(barkod yok)') + yazi(z)); }); if (X.length > lim) L.push('… ve ' + (X.length - lim) + ' kayıt daha'); };
      grup('Tarihi geçti, sonucu bildirilmedi', m.gecmis, function (z) { var d = D[z[0]]; return ' · ' + (d.k === 'sk' ? 'sağlık kontrolü ' : 'toplama ') + DT.fmt(d.tarih) + ' · ' + z[1] + ' gün geçti'; });
      grup('Sağlık değerlendirme sonucu bekleniyor', m.uygun, function (z) { var d = D[z[0]]; return (d.tarih != null ? ' · SK ' + DT.fmt(d.tarih) : '') + ' · ' + z[1] + ' gündür'; });
      grup('Toplama tarihi bekleniyor', m.topPlan, function (z) { return z[1] != null ? ' · ' + z[1] + ' gündür' : ''; }); grup('Sağlık kontrolü tarihi bekleniyor', m.skPlan, function (z) { return z[1] != null ? ' · talep ' + z[1] + ' gün önce' : ''; });
      if (!n) L.push('', 'Bildirilmeyi bekleyen iş yok.'); else L.splice(1, 0, 'Aşağıdaki ' + n + ' işin güncel durumunu bildirmenizi rica ederiz.');
      return { konu: 'Süren mihmandarlık işleri · ' + G.BOLGE[b].ad, metin: L.join('\n') };
    }
    var a = o && o.y ? o : root.KF.varsayilanAy(T, today), don = a.m ? root.KF.ayAd(a.y, a.m) : String(a.y);
    return { konu: don + ' giderleri · ' + G.BOLGE[b].ad, metin: 'Merhaba,\n\n' + tam + ' için ' + don + ' dönemine ait gider kaydı henüz ulaşmadı.\nKazanım, mihmandarlık ve ürün taşıma giderlerinizi, gider yoksa “gider yoktur” bilgisini iletmenizi rica ederiz.\n\nKoordinasyon · Mali İşler Birimi' };
  };

  /* ---------------- program metni (Mihmandarlık): bölgedeki Çalışma Programı gibi, 18 bölge için ---------------- */
  /** [from, to] günlerinin işleri, gün gün ve iş türüne göre; bağışçı adı ve hasta kodu yazılmaz · b: yalnız o bölge */
  KIS.program = function (T, from, to, b) {
    var K = KTm(), O = K.mihOlaylar(T, from, to, b == null || b === '' ? null : b), L = ['KOORDİNASYON MİHMANDARLIK · ' + (from === to ? 'GÜNLÜK' : 'HAFTALIK') + ' PROGRAM' + (b != null && b !== '' ? ' · ' + GMm().BOLGE[+b].ad.toLocaleUpperCase('tr-TR') : '')], g;
    for (g = from; g <= to; g++) {
      var X = O.filter(function (e) { return e.gun === g; }); if (!X.length && from !== to) continue;
      L.push('', DT.fmt(g) + ' ' + DT.GUNLER_B[DT.weekday(g) - 1]); if (!X.length) L.push('Planlı iş yok.');
      ['sk', 'top', 'top2', 'tas', 'teslim'].forEach(function (tp) {
        var Y = X.filter(function (e) { return e.tip === tp; }); if (!Y.length) return; L.push(TIP[tp].toLocaleUpperCase('tr-TR') + ' (' + Y.length + ')');
        Y.forEach(function (e) {
          var a = function (k) { return S(K.alan(T, e.i, k)).replace(/\s+/g, ' ').trim(); }, bi = K.bolge(T, e.i), yer = tp === 'tas' || tp === 'teslim' ? [a('nm') || a('nmIl')] : [a('tm')], kr = [a('kurye'), a('kurye2')].filter(Boolean).join(' / ');
          L.push('• ' + [a('barkod') || '(barkod yok)', bi >= 0 && bi < 18 ? bolgeAd(bi) : ''].concat(yer, tp === 'tas' || tp === 'teslim' ? [kr || (disi(a('yurt')) ? 'yurt dışı' : 'PERSONEL ATANMADI')] : [], e.durum === 'tamam' ? ['tamamlandı'] : []).filter(Boolean).join(' · '));
        });
      });
    }
    if (from !== to && !O.length) L.push('', 'Bu hafta planlı iş yok.');
    return L.concat('', 'Donör Takip').join('\n');
  };

  /* ---------------- veri kontrolü (Eşleşme ve Mihmandarlık; Mali İşler’inki KF.kontrol) ----------------
   * [{ k, ad, acik, cls, onem (1 düzeltilmeli · 0 bilgi), n, L: [[kayıt, ek yazı]] }] · tablo değişene kadar bir kez hesaplanır */
  KIS.kontrol = function (tur, T, today) {
    var on = T._.on; if (on.kisK && on.kisK.today === today) return on.kisK.G;
    var K = KTm(), G = [], grup = function (k, ad, acik, cls, onem) { var g = { k: k, ad: ad, acik: acik, cls: cls, onem: onem, L: [] }; G.push(g); return g; }, tr = DT.fmt, i, cift = {};
    var tarih = function (v) { var g = gunNo(v); return g != null ? tr(g) : S(v).trim(); };
    if (tur === 'es') {
      var KE = root.KE, m = KE.tara(T, today);
      var gS = grup('sira', 'Tarih sırası yanlış', 'Numune talepten önce alınmış ya da DTL teslimi numuneden önce görünüyor', 'p-red', 1), gG = grup('gelecek', 'Bugünden sonraki tarih', 'Talep, numune ya da teslim tarihi henüz gelmemiş bir gün', 'p-red', 1), gB = grup('bolge', 'Bölgesi boş ya da tanınmıyor', 'Bölge istatistiklerinde “Diğer”e yazılır', 'p-or', 1),
        gD = grup('devir', 'Devir var, bölgesi yazılmamış', 'Devir yapılan bölge boş: eşleşme bağışta bulunulan bölgede sayılır', 'p-or', 1), gN = grup('alim', 'Numune alındı, alım tarihi yok', 'Alım süresi ve aylık numune sayısı eksik kalır', 'p-or', 1), gC = grup('cift', 'Olası mükerrer kayıt', 'Aynı bağışçı, aynı hasta kodu ve aynı talep tarihi', 'p-asi', 1),
        gT = grup('talep', 'Talep tarihi ya da Unit No boş', 'Dönem istatistiklerine girmez', 'p-or', 1), gNe = grup('neden', 'Kapanan kaydın nedeni yazılmamış', 'Vazgeçme ya da sistem inaktivasyonu; neden sütunu boş', 'p-grey', 0), gDt = grup('durumT', 'Sonuç yazılmış, tarihi yok', 'Kapanış, talep tarihine yazılır', 'p-grey', 0);
      for (i = 0; i < T.n; i++) {
        var a = function (k) { return K.alan(T, i, k); }, t = gunNo(a('talep')), al = gunNo(a('nalim')), ts = gunNo(a('nteslim')), A = KE.ASAMA[m.A[i]], u = KE.anahtar(a('unit'));
        if (t == null || !u) gT.L.push([i, t == null && !u ? 'talep tarihi ve Unit No yok' : t == null ? 'talep tarihi yok' : 'Unit No yok']);
        if (t != null && al != null && al < t) gS.L.push([i, 'talep ' + tr(t) + ', numune ' + tr(al)]); else if (al != null && ts != null && ts < al) gS.L.push([i, 'numune ' + tr(al) + ', teslim ' + tr(ts)]); else if (al == null && t != null && ts != null && ts < t) gS.L.push([i, 'talep ' + tr(t) + ', teslim ' + tr(ts)]);
        var gl = [['talep', t], ['numune', al], ['teslim', ts]].filter(function (z) { return z[1] != null && z[1] > today; })[0]; if (gl) gG.L.push([i, gl[0] + ' ' + tr(gl[1])]);
        if (m.B[i] < 0) gB.L.push([i, 'bölge boş']); else if (m.B[i] === 19) gB.L.push([i, 'tanınmayan: ' + (S(a('dbolge')).trim() || S(a('bolge')).trim())]);
        if (bk(a('devir')) === bk('Devir') && bos(a('dbolge'))) gD.L.push([i, 'bağışta bulunulan bölge: ' + (S(a('bolge')).trim() || '–')]);
        if (bk(a('ndurum')) === bk('Alındı') && bos(a('nalim'))) gN.L.push([i, 'talep ' + (t != null ? tr(t) : '–')]);
        if (A.grup === 'devam') { if (bos(a('neden'))) gNe.L.push([i, root.KT.sonucAd(a('durum'))]); if (bos(a('dtarih'))) gDt.L.push([i, root.KT.sonucAd(a('durum'))]); }
        var hk = KE.anahtar(a('hasta')); if (u && hk && t != null) { var ck = u + '|' + hk + '|' + t; (cift[ck] = cift[ck] || []).push(i); }
      }
      ciftEkle(gC);
    } else {
      var hS = grup('sira', 'Tarih sırası yanlış', 'Toplama sağlık kontrolünden ya da teslim toplamadan önce görünüyor', 'p-red', 1), hU = grup('uygunsuz', 'Uygun bulunmadan toplanmış', 'Sağlık değerlendirme sonucu uygun değil, toplama durumu “Toplandı”', 'p-red', 1), hB = grup('bolge', 'Bölgesi boş ya da tanınmıyor', 'Süreci takip eden bölge; bölge istatistiklerinde “Diğer”e yazılır', 'p-or', 1),
        hK = grup('kurye', 'Teslim edildi, kuryesi yazılmamış', 'Kurye iş yükünde ve taşıma bölgesinde görünmez', 'p-or', 1), hT = grup('tarih', 'Yapılan işin tarihi yok', 'SK’ye gidildi, toplandı ya da teslim edildi; tarihi boş', 'p-or', 1), hC = grup('cift', 'Olası mükerrer iş emri', 'Aynı barkod ve aynı talep tarihi', 'p-asi', 1), hZ = grup('zorunlu', 'Barkod ya da talep tarihi boş', 'Eşleşmeyle bağ kurulamaz, dönem istatistiklerine girmez', 'p-or', 1),
        hN = grup('neden', 'İptalin nedeni yazılmamış', 'Sağlık kontrolü ya da toplama iptali; neden sütunu boş', 'p-grey', 0);
      for (i = 0; i < T.n; i++) {
        var b = function (k) { return K.alan(T, i, k); }, tl = gunNo(b('talep')), sk = gunNo(b('sonsk')) != null ? gunNo(b('sonsk')) : gunNo(b('rsk')) != null ? gunNo(b('rsk')) : gunNo(b('sk')), tp = gunNo(b('rtop')) != null ? gunNo(b('rtop')) : gunNo(b('top')), tst = gunNo(b('teslimT')), ok = !bos(b('toplandi')), te = !bos(b('teslim')), sf = bk(b('sds')), br = root.KM.anahtar(b('barkod')), bi = K.bolge(T, i);
        if (tl == null || !br) hZ.L.push([i, tl == null && !br ? 'barkod ve talep tarihi yok' : tl == null ? 'talep tarihi yok' : 'barkod yok']);
        if (sk != null && tp != null && tp < sk) hS.L.push([i, 'SK ' + tr(sk) + ', toplama ' + tr(tp)]); else if (ok && tp != null && tst != null && tst < tp) hS.L.push([i, 'toplama ' + tr(tp) + ', teslim ' + tr(tst)]);
        if (ok && sf && sf !== 'uygun') hU.L.push([i, S(b('sds')).trim()]);
        if (bi < 0) hB.L.push([i, 'bölge boş']); else if (bi === 19) hB.L.push([i, 'tanınmayan: ' + S(b('bolge')).trim()]);
        if (te && bos(b('kurye')) && bos(b('kurye2')) && !disi(b('yurt'))) hK.L.push([i, 'teslim ' + (tst != null ? tr(tst) : '–')]);
        var ey = [bk(b('skg')) === 'evet' && sk == null ? 'SK tarihi' : '', ok && tp == null && gunNo(b('tast')) == null ? 'toplama tarihi' : '', te && tst == null && gunNo(b('tast')) == null ? 'teslim tarihi' : ''].filter(Boolean); if (ey.length) hT.L.push([i, ey.join(', ') + ' yok']);
        var d = root.KM.tara(T, today).D[i]; if (d.grup === 'durdu' && (d.k === 'top' || d.k === 'sk') && bos(b(d.k === 'top' ? 'tieN' : 'skiN'))) hN.L.push([i, d.k === 'top' ? 'toplama iptali' : 'SK iptali']);
        if (br && tl != null) { var c2 = br + '|' + tl; (cift[c2] = cift[c2] || []).push(i); }
      }
      ciftEkle(hC);
    }
    function ciftEkle(g) { Object.keys(cift).forEach(function (k) { var L = cift[k]; if (L.length > 1) L.forEach(function (x, q) { g.L.push([x, L.length + ' aynı kayıttan ' + (q + 1) + '.']); }); }); }
    var tc = K.C(T, 'talep'), tar = function (x) { var v = K.al(T, x, tc); return typeof v === 'number' ? v : -1; };
    G.forEach(function (g) { if (g.k !== 'cift') g.L.sort(function (x, y) { return tar(y[0]) - tar(x[0]) || y[0] - x[0]; }); g.n = g.L.length; });
    on.kisK = { today: today, G: G }; return G;
  };
  /** düzeltilmesi gereken kayıt sayısı (bilgi grupları hariç; bir kayıt bir kez sayılır) */
  KIS.kontrolSay = function (tur, T, today) { if (tur === 'mali') return root.KF.kontrolSay(T); var M = {}; KIS.kontrol(tur, T, today).forEach(function (g) { if (g.onem) g.L.forEach(function (z) { M[z[0]] = 1; }); }); return Object.keys(M).length; };

  root.KIS = KIS;
  if (typeof module !== 'undefined' && module.exports) module.exports = KIS;
})(typeof window !== 'undefined' ? window : globalThis);
