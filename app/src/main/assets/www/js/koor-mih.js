/* Donör Takip – Koordinasyon · Mihmandarlık biriminin çalışma masası (KM).
 * İş yapışı (Ürün Taşıma Takip Dosyası’nın sütunlarından): her satır bir iş emridir ve şu sırayla ilerler:
 *   Talep (TALEBİN GELDİĞİ TARİH, SÜRECİ TAKİP EDEN KHBM) → Sağlık kontrolü (SK TARİHİ, SK GİDİLDİ Mİ?, iptal / erteleme / vazgeçme, revize SK)
 *   → Uygunluk (SAĞLIK DEĞERLENDİRME SONUCU) → G-CSF → Ürün toplama (tarih, erteleme / iptal, revize, 2. gün, TOPLAMA DURUMU)
 *   → Ürün taşıma (plan, tarih, 1. ve 2. kurye, vasıta) → Teslim (nakil merkezi, TESLİM TARİHİ, TESLİM DURUMU).
 * Birimin işleri: sorulan bağışçının durumu (sorgu), süreçteki iş emirlerinin sıradaki adımı (pano), haftanın işleri ve kurye ataması
 * (KT’nin Takip ve Planlama sayfaları), durdurulan süreçler (iptal, red, vazgeçme) ve nedenleri.
 * Tablo yalnız okunur. Paylaşılan durum metnine bağışçının adı, hasta kodu ve notlar girmez.
 */
(function (root) {
  'use strict';
  var DT = root.DT, KM = {};
  var S = function (v) { return v == null ? '' : String(v); };
  var fold = function (s) { return DT.fold(S(s)); };
  var bk = function (s) { return fold(s).replace(/\s+/g, ' ').trim(); };
  var bos = function (v) { return v == null || (typeof v === 'string' && v.trim() === ''); };
  var gunNo = function (v) { return typeof v === 'number' && isFinite(v) && v > 20000 && v < 80000 ? Math.floor(v) : null; };
  var KTm = function () { return root.KT; }, GMm = function () { return root.GM; };
  // iptal / erteleme / vazgeçme yazısı: 1 iptal · 2 erteleme · 3 vazgeçme · 4 öne alma · 5 başka (KT ile aynı kural)
  var ieKod = function (v) { var e = fold(v).trim(); return !e ? 0 : e.indexOf('iptal') === 0 ? 1 : e.indexOf('ertele') === 0 ? 2 : e.indexOf('vazge') >= 0 ? 3 : e.indexOf('öne') === 0 ? 4 : 5; };
  KM.anahtar = function (v) { return fold(v).replace(/[^0-9a-zçğöşü]/g, ''); };

  /* ---------------- süreçteki iş emrinin sıradaki adımı ---------------- */
  KM.ASAMA = [
    { k: 'skPlan', ad: 'SK tarihi verilecek', kisa: 'SK planlanacak', acik: 'Talep geldi, sağlık kontrolü tarihi yok · en eski talep üstte', cls: 'p-grey' },
    { k: 'sk', ad: 'Sağlık kontrolü', kisa: 'Sağlık kontrolü', acik: 'SK tarihi verildi, gidildiği işlenmedi · tarihi geçen üstte', cls: 'p-sk' },
    { k: 'deg', ad: 'Uygunluk bekleniyor', kisa: 'Uygunluk', acik: 'SK’ye gidildi, sağlık değerlendirme sonucu yok · en eski SK üstte', cls: 'p-yat' },
    { k: 'topPlan', ad: 'Toplama tarihi verilecek', kisa: 'Toplama planlanacak', acik: 'Uygun bulundu ya da toplama ertelendi, geçerli toplama tarihi yok', cls: 'p-asi' },
    { k: 'top', ad: 'Ürün toplama', kisa: 'Ürün toplama', acik: 'Toplama tarihi verildi, toplanmadı · tarihi geçen üstte, sonra en yakın', cls: 'p-top' }];
  KM.DURDU = [
    { k: 'deg', ad: 'Sağlık değerlendirmesinde red', kisa: 'Uygunlukta red' },
    { k: 'vaz', ad: 'Bağışçı vazgeçti', kisa: 'Bağışçı vazgeçti' },
    { k: 'top', ad: 'Toplama iptal / vazgeçme', kisa: 'Toplama iptali' },
    { k: 'sk', ad: 'Sağlık kontrolünde iptal / vazgeçme', kisa: 'SK iptali' }];
  var ASIRA = {}; KM.ASAMA.forEach(function (a, j) { ASIRA[a.k] = j; });
  var DSIRA = {}; KM.DURDU.forEach(function (a, j) { DSIRA[a.k] = j; });

  // dosyada başlığı olan ama KT’nin tanımadığı sütun (revize SK’nin iptal / erteleme / vazgeçmesi)
  function sutun(T, ad) {
    var on = T._.on; if (!on.kmSut) on.kmSut = {};
    if (on.kmSut[ad] != null) return on.kmSut[ad];
    var H = T.HK || T.H, c = -1;
    for (var j = 0; j < T.nc; j++) if (H[j] && bk(H[j]) === bk(ad)) { c = j; break; }
    return (on.kmSut[ad] = c);
  }
  /** iş emrinin durumu: { grup: 'surec' | 'durdu' | 'bitti', k, gun (süreçte: bekleme günü, gelecek tarihte eksi), tarih, not, neden } */
  KM.durum = function (T, i, today) {
    var K = KTm(), a = function (k) { return K.alan(T, i, k); }, st = function (k) { return S(a(k)).trim(); };
    var toplandi = !bos(a('toplandi')), teslim = !bos(a('teslim'));
    if (teslim) return { grup: 'bitti', k: 'teslim', tarih: gunNo(a('teslimT')) || gunNo(a('tast')) };
    if (toplandi) return { grup: 'bitti', k: 'toplandi', tarih: gunNo(a('rtop')) || gunNo(a('top')) };
    var sdsF = fold(a('sds')).trim(), uygun = sdsF === 'uygun', sdsErt = sdsF.indexOf('ertele') >= 0;
    var rt = gunNo(a('rtop')), t0 = gunNo(a('top')), top = rt != null ? rt : t0, tie = rt != null ? ieKod(a('rtie')) : ieKod(a('tie'));
    var rsk = gunNo(a('rsk')), skDate = gunNo(a('sonsk')) != null ? gunNo(a('sonsk')) : rsk != null ? rsk : gunNo(a('sk'));
    var crs = sutun(T, 'REVİZE SK İPTAL/ERTELEME/VAZGEÇME'), skIe = rsk != null && crs >= 0 ? ieKod(K.al(T, i, crs)) : ieKod(a('ski'));
    var vazT = gunNo(a('vazT')), talep = gunNo(a('talep'));
    // durdurulan süreçler (KT.durum’daki sırayla; SK ve toplamadaki iptal / vazgeçme de süreci durdurur)
    // sağlık değerlendirme sonucu “Bağışçı vazgeçti” ise vazgeçmedir; öbür olumsuz sonuçlar (tıbbi red, aferez merkezi reddi…) uygunlukta reddir
    if (sdsF && !uygun && !sdsErt) return sdsF.indexOf('vazge') >= 0 ? { grup: 'durdu', k: 'vaz', tarih: vazT || skDate || talep, neden: st('sdsN') || st('tieN') }
      : { grup: 'durdu', k: 'deg', tarih: vazT || skDate || talep, neden: st('sdsN') || st('sds') };
    if (vazT != null) return { grup: 'durdu', k: 'vaz', tarih: vazT, neden: st('sdsN') || st('tieN') || st('skiN') };
    if (top != null && (tie === 1 || tie === 3)) return { grup: 'durdu', k: 'top', tarih: top, neden: st('tieN') || st(rt != null ? 'rtie' : 'tie') };
    if (!sdsF && top == null && (skIe === 1 || skIe === 3)) return { grup: 'durdu', k: 'sk', tarih: skDate || talep, neden: st('skiN') || st('ski') };
    // süreçte: sıradaki adım
    var o = { grup: 'surec' };
    if (top != null && tie !== 2) { o.k = 'top'; o.tarih = top; o.gun = today - top; o.plan = true; if (rt != null) o.not = 'revize tarih'; }
    else if (uygun || (top != null && tie === 2)) { o.k = 'topPlan'; o.tarih = top != null ? top : skDate; o.gun = o.tarih != null ? today - o.tarih : null; if (tie === 2) o.not = 'toplama ertelendi'; }
    else if (fold(a('skg')).trim() === 'evet' || sdsErt) { o.k = 'deg'; o.tarih = skDate; o.gun = skDate != null ? today - skDate : null; if (sdsErt) o.not = 'değerlendirme ertelendi'; }
    else if (skDate != null) { o.k = 'sk'; o.tarih = skDate; o.gun = today - skDate; o.plan = true; if (skIe === 2) o.not = 'SK ertelendi'; else if (fold(a('skg')).trim().indexOf('hay') === 0) o.not = 'SK’ye gidilmedi'; }
    else { o.k = 'skPlan'; o.tarih = talep; o.gun = talep != null ? today - talep : null; }
    return o;
  };
  // tablo değişince (KT her değişiklikte T._.on’u boşaltır) yeniden hesaplanır
  function tara(T, today) {
    var on = T._.on;
    if (on.km && on.km.today === today) return on.km;
    var D = [];
    for (var i = 0; i < T.n; i++) D.push(KM.durum(T, i, today));
    return (on.km = { today: today, D: D });
  }
  KM.tara = tara;
  /** gün yazısı: planlı adım (sk, top) için “3 gün sonra / bugün / 5 gün geçti”, bekleyen adım için “12 gündür” */
  KM.gunYazi = function (d) {
    if (d.gun == null) return 'tarih yok';
    if (d.plan) return d.gun < 0 ? (-d.gun) + ' gün sonra' : d.gun === 0 ? 'bugün' : d.gun + ' gün geçti';
    return d.gun + ' gündür';
  };
  KM.gunCls = function (d) {
    if (d.gun == null) return 'p-grey';
    if (d.plan) return d.gun > 0 ? 'p-red' : d.gun >= -3 ? 'p-asi' : 'p-grey';
    return d.gun > 30 ? 'p-red' : d.gun > 14 ? 'p-or' : 'p-grey';
  };

  /** süreçteki iş emirleri sıradaki adıma göre · s: { bolge, yil, ay (talebin yılı ve ayı) }
   *  → { gruplar: [{ k, ad, acik, cls, n, gecmis, L: [kayıt] }], toplam, gecmis (tarihi geçen planlı adım), bolgeler: [{ i, ad, n }] } */
  KM.pano = function (T, today, s) {
    s = s || {};
    var K = KTm(), G = GMm(), m = tara(T, today), b = s.bolge == null || s.bolge === '' ? null : +s.bolge, i, yil = +s.yil || 0, ay = +s.ay || 0;
    var gr = KM.ASAMA.map(function (a) { return { k: a.k, ad: a.kisa, acik: a.acik, cls: a.cls, n: 0, gecmis: 0, L: [] }; }), bs = {}, toplam = 0, gecmis = 0;
    for (i = 0; i < T.n; i++) {
      var d = m.D[i]; if (d.grup !== 'surec') continue;
      if (yil || ay) { var tg = gunNo(K.alan(T, i, 'talep')), tp = tg != null ? DT.parts(tg) : null; if (!tp || (yil && tp.y !== yil) || (ay && tp.m !== ay)) continue; }   // talebin yılı ve ayı
      var bi = K.bolge(T, i); bs[bi] = (bs[bi] || 0) + 1;
      if (b != null && bi !== b) continue;
      var g = gr[ASIRA[d.k]]; g.L.push(i); toplam++;
      if (d.plan && d.gun > 0) { g.gecmis++; gecmis++; }
    }
    // planlı adımlarda önce tarihi geçenler (en çok geçen üstte), sonra en yakın; bekleyen adımlarda en uzun bekleyen üstte
    gr.forEach(function (g) {
      g.n = g.L.length;
      g.L.sort(function (x, y) {
        var a = m.D[x], c = m.D[y], ga = a.gun == null ? -1e9 : a.gun, gc = c.gun == null ? -1e9 : c.gun;
        var rank = function (d, g) { return d.plan ? (d.gun == null ? 2 : g > 0 ? 0 : 1) : 0; };
        return rank(a, ga) - rank(c, gc) || gc - ga || x - y;
      });
    });
    return { gruplar: gr, toplam: toplam, gecmis: gecmis, bolgeler: bolgeListe(bs, G) };
  };
  function bolgeListe(bs, G) {
    return Object.keys(bs).map(function (k) { var bi = +k; return { i: bi, ad: G && bi >= 0 && bi < 18 ? G.BOLGE[bi].ad : bi === 18 ? 'Kan Hizmetleri (GM)' : bi === 19 ? 'Diğer / tanınmayan' : 'Bölge yazılmamış', n: bs[k] }; })
      .sort(function (x, y) { return y.n - x.n || x.i - y.i; });
  }

  /* ---------------- durdurulan süreçler ---------------- */
  var sayim = function () { var M = Object.create(null), L = []; return { ekle: function (ad, k) { var key = k || bk(ad); if (!key) return; if (!M[key]) { M[key] = [ad, 0, key]; L.push(M[key]); } M[key][1]++; }, liste: function () { return L.sort(function (a, b) { return b[1] - a[1] || (a[2] < b[2] ? -1 : 1); }); } }; };
  /** s: { bolge, yil, ay, asama ('deg'|'vaz'|'top'|'sk'), neden (anahtar), ara } → { L (yeni üstte), n, taban, asamalar: [[ad, sayı, k]], nedenler, bolgeler, yillar, buYil } */
  KM.durdu = function (T, today, s) {
    s = s || {};
    var K = KTm(), G = GMm(), m = tara(T, today), b = s.bolge == null || s.bolge === '' ? null : +s.bolge, yil = s.yil ? +s.yil : null, ay = +s.ay || 0, Y = DT.year(today), q = S(s.ara).trim(), i;
    var terms = fold(q).split(/\s+/).filter(Boolean), qk = KM.anahtar(q);
    var asS = KM.DURDU.map(function (a) { return [a.kisa, 0, a.k]; }), nedS = sayim(), bs = {}, ys = {}, L = [], taban = 0, buYil = 0;
    for (i = 0; i < T.n; i++) {
      var d = m.D[i]; if (d.grup !== 'durdu') continue;
      var y = d.tarih != null ? DT.year(d.tarih) : null;
      if (y != null) ys[y] = 1;
      if (y === Y) buYil++;
      if (yil != null && y !== yil) continue;
      if (ay && (d.tarih == null || DT.parts(d.tarih).m !== ay)) continue;
      if (q && !aramaUyar(T, i, terms, qk)) continue;
      var bi = K.bolge(T, i); bs[bi] = (bs[bi] || 0) + 1;
      if (b != null && bi !== b) continue;
      taban++; asS[DSIRA[d.k]][1]++;
      if (s.asama && d.k !== s.asama) continue;
      if (d.neden) nedS.ekle(KT_basHarf(d.neden), bk(d.neden));
      if (s.neden && bk(d.neden) !== s.neden) continue;
      L.push(i);
    }
    L.sort(function (x, y2) { var a = m.D[x].tarih, c = m.D[y2].tarih; return (c == null ? -1 : c) - (a == null ? -1 : a) || y2 - x; });
    return { L: L, n: L.length, taban: taban, asamalar: asS, nedenler: nedS.liste(), bolgeler: bolgeListe(bs, G), yillar: Object.keys(ys).map(Number).sort(function (x, z) { return z - x; }), buYil: buYil };
  };
  var KT_basHarf = function (v) { var K = KTm(); return K && K.basHarf ? K.basHarf(S(v).trim()) : S(v).trim(); };

  /* ---------------- sorgu: barkod, ad soyad ya da hasta kodu ---------------- */
  function aramaUyar(T, i, terms, qk) {
    var K = KTm(), ad = fold(K.alan(T, i, 'ad'));
    if (terms.length && terms.every(function (t) { return ad.indexOf(t) >= 0; })) return true;
    if (qk.length >= 3 && (KM.anahtar(K.alan(T, i, 'barkod')).indexOf(qk) >= 0 || KM.anahtar(K.alan(T, i, 'hasta')).indexOf(qk) >= 0)) return true;
    return false;
  }
  // bağışçı anahtarı: barkod (yoksa ad soyad) · aynı bağışçının iş emirleri bir arada
  function bagisciKey(T, i) { var K = KTm(), b = KM.anahtar(K.alan(T, i, 'barkod')); return b ? 'b:' + b : 'a:' + bk(K.alan(T, i, 'ad')); }
  /** { yetersiz, toplam, L: [{ key, i (son iş emri), n, barkod, ad }] } · en az 3 harf ya da rakam */
  KM.ara = function (T, q, today, lim) {
    var qq = S(q).trim(), out = { yetersiz: KM.anahtar(qq).length < 3, toplam: 0, L: [] };
    if (out.yetersiz) return out;
    var K = KTm(), terms = fold(qq).split(/\s+/).filter(Boolean), qk = KM.anahtar(qq), G = {}, i;
    for (i = 0; i < T.n; i++) {
      if (!aramaUyar(T, i, terms, qk)) continue;
      var key = bagisciKey(T, i); (G[key] = G[key] || []).push(i);
    }
    var tal = function (x) { var v = gunNo(K.alan(T, x, 'talep')); return v == null ? -1 : v; };
    var R = Object.keys(G).map(function (key) {
      var L = G[key].slice().sort(function (x, y) { return tal(y) - tal(x) || y - x; }), son = L[0], bar = KM.anahtar(K.alan(T, son, 'barkod'));
      return { key: key, i: son, n: KM.bagisci(T, son, today).L.length, barkod: S(K.alan(T, son, 'barkod')).trim(), ad: S(K.alan(T, son, 'ad')).trim(), t: tal(son), sira: bar === qk ? 0 : bar && bar.slice(-qk.length) === qk ? 1 : 2 };
    });
    R.sort(function (x, y) { return x.sira - y.sira || y.t - x.t || (x.key < y.key ? -1 : 1); });
    out.toplam = R.length; out.L = R.slice(0, lim || 40);
    return out;
  };
  /** bağışçının bütün iş emirleri (aynı barkod; barkod yoksa aynı ad soyad), yeni talep üstte: { key, L } */
  KM.bagisci = function (T, i, today) {
    var on = T._.on; if (!on.kmB) { on.kmB = {}; for (var j = 0; j < T.n; j++) { var k2 = bagisciKey(T, j); (on.kmB[k2] = on.kmB[k2] || []).push(j); } }
    var K = KTm(), key = bagisciKey(T, i), L = (on.kmB[key] || [i]).slice(), tal = function (x) { var v = gunNo(K.alan(T, x, 'talep')); return v == null ? -1 : v; };
    L.sort(function (x, y) { return tal(y) - tal(x) || y - x; });
    return { key: key, L: L };
  };
  /** kısa süreç izleği (altı adım): Talep, SK, Uygunluk, Toplama, Taşıma, Teslim · d: tamam | simdi | bekle | dur | yok | atla */
  KM.izlek = function (T, i, today) {
    var K = KTm(), A = K.mihAdimlar(T, i, today), by = {}, d = KM.durum(T, i, today);
    A.forEach(function (x) { by[x.k] = x; });
    var adim = function (k, ad) {
      var x = by[k]; if (!x) return null;
      var dd = x.durum === 'tamam' ? 'tamam' : x.durum === 'sorun' ? 'dur' : x.durum === 'bekliyor' ? 'simdi' : 'bekle';
      return { k: k, ad: ad, d: dd, yazi: x.ana, alt: x.alt };
    };
    var L = [adim('talep', 'Talep'), adim('sk', 'SK'), adim('sds', 'Uygunluk'), adim('top', 'Toplama'), adim('tas', 'Taşıma'), adim('teslim', 'Teslim')].filter(Boolean);
    // süreç durduysa durduğu adımdan sonrakiler atlanır; süreçteyse sıradaki adım “şimdi”
    var dur = false;
    L.forEach(function (x) { if (dur && x.d !== 'tamam') x.d = 'atla'; if (x.d === 'dur') dur = true; });
    if (d.grup !== 'surec') L.forEach(function (x) { if (x.d === 'simdi') x.d = 'atla'; });   // kapanmış süreçte yapılmamış adım atlanmıştır
    if (d.grup === 'surec') { var sk = { skPlan: 'sk', sk: 'sk', deg: 'sds', topPlan: 'top', top: 'top' }[d.k]; L.forEach(function (x) { if (x.k === sk && x.d !== 'tamam') x.d = 'simdi'; else if (x.d === 'simdi' && x.k !== sk) x.d = 'bekle'; }); }
    return L;
  };
  /** durum yazısı (rozet): süreçte sıradaki adım, durduysa durduğu yer, bittiyse toplandı / teslim edildi */
  KM.etiket = function (d) {
    if (d.grup === 'surec') { var a = KM.ASAMA[ASIRA[d.k]]; return [a.ad + (d.not ? ' · ' + d.not : ''), a.cls]; }
    if (d.grup === 'durdu') return [KM.DURDU[DSIRA[d.k]].kisa, 'p-red'];
    return d.k === 'teslim' ? ['Teslim edildi', 'p-top'] : ['Toplandı', 'p-top'];
  };

  /** paylaşılacak durum metni (bağışçının bütün iş emirleri; ad soyad, hasta kodu ve not yazılmaz) */
  KM.durumMetni = function (T, i, today) {
    var K = KTm(), G = GMm(), Bg = KM.bagisci(T, i, today), bar = S(K.alan(T, i, 'barkod')).trim(), o = ['Bağışçı durumu · ' + (bar || '(barkod yok)')];
    Bg.L.forEach(function (x, j) {
      var a = function (k) { return K.alan(T, x, k); }, st = function (k) { return S(a(k)).trim(); }, tr = function (k) { var g = gunNo(a(k)); return g != null ? DT.fmt(g) : ''; };
      var d = KM.durum(T, x, today), bi = K.bolge(T, x);
      if (Bg.L.length > 1) o.push('', (j + 1) + '. süreç' + (tr('talep') ? ' · talep ' + tr('talep') : ''));
      else if (tr('talep')) o.push('Talep: ' + tr('talep'));
      o.push('Bölge: ' + (G && bi >= 0 && bi < 18 ? G.BOLGE[bi].ad : st('bolge') || '–') + (st('tm') ? ' · toplama merkezi: ' + st('tm') : ''));
      var sk = tr('sonsk') || tr('rsk') || tr('sk');
      if (sk) o.push('Sağlık kontrolü: ' + sk + (fold(a('skg')).trim() === 'evet' ? ' · gidildi' : ''));
      if (st('sds')) o.push('Sağlık değerlendirme: ' + KT_basHarf(st('sds')));
      var top = tr('rtop') || tr('top');
      if (top) o.push('Ürün toplama: ' + top + (!bos(a('toplandi')) ? ' · toplandı' : ''));
      if (tr('tast')) o.push('Ürün taşıma: ' + tr('tast'));
      if (!bos(a('teslim'))) o.push('Teslim: ' + (tr('teslimT') || 'edildi'));
      var e = KM.etiket(d);
      o.push('Durum: ' + e[0] + (d.grup === 'surec' && d.gun != null ? ' (' + KM.gunYazi(d) + ')' : ''));
    });
    o.push('', 'Donör Takip · ' + DT.fmt(today));
    return o.join('\n');
  };

  /** masadaki canlı sayılar: { n, surec, gecmis, pano: {k: sayı}, durdu, durduBuYil, hafta: { bas, is, bugun }, kurye: taşıma (bu hafta) ve personeli atanmamış } */
  KM.ozet = function (T, today) {
    var K = KTm(), m = tara(T, today), o = { n: T.n, surec: 0, gecmis: 0, pano: {}, durdu: 0, durduBuYil: 0 }, Y = DT.year(today);
    m.D.forEach(function (d) {
      if (d.grup === 'surec') { o.surec++; o.pano[d.k] = (o.pano[d.k] || 0) + 1; if (d.plan && d.gun > 0) o.gecmis++; }
      else if (d.grup === 'durdu') { o.durdu++; if (d.tarih != null && DT.year(d.tarih) === Y) o.durduBuYil++; }
    });
    var bas = DT.weekStart(today), E = K.mihOlaylar(T, bas, bas + 6, null);
    o.hafta = { bas: bas, is: E.length, bugun: E.filter(function (e) { return e.gun === today; }).length };
    var Ts = K.mihTasimalar(T, bas, bas + 6, null);
    o.kurye = { tasima: Ts.length, eksik: Ts.filter(function (x) { return !x.teslim && x.atanan === 0; }).length };
    return o;
  };

  root.KM = KM;
  if (typeof module !== 'undefined' && module.exports) module.exports = KM;
})(typeof window !== 'undefined' ? window : globalThis);
