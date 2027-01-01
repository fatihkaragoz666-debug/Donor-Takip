/* Donör Takip – Koordinasyon · Eşleşme biriminin çalışma masası (KE).
 * Birimin dört işi Türkiye eşleşme tablosundan (KT · ANA TABLO) ve bu cihazdaki izin yazıları kaydından yürür:
 *   1. Bağışçı sorgulama  · Unit No ya da hasta koduyla bağışçının bütün eşleşmeleri, adım adım süreç ve paylaşılacak durum metni
 *   2. Bekleyen eşleşmeler · numune bekleyen, DTL teslimi bekleyen, numune durumu girilmemiş (bekleme günü, bölge)
 *   3. Devam etmeyenler    · vazgeçme ve sistem inaktivasyonu; kalıcı / geçici red, neden, bölge, yıl
 *   4. İzin yazıları       · Sağlık Bakanlığından e-postayla gelen yazılar: geldi → bölgeye gönderildi
 * Ayrıca Donör Kartı (bağışçının bilgileri ve bütün eşleşmeleri) ve Hasta Kartı (hasta kodundan: bağışçıları ve eşleşmeleri), bölgedeki kartlar gibi.
 * Tablo yalnız okunur (kayıt düzenleme KT’dedir). Ad soyad (2026 tablosunda var) kartlarda ve listelerde görünür, aranır; paylaşılan durum metnine
 * ve bölgeye gönderilen metinlere girmez. TC Kimlik numarası okunmaz.
 * İzin yazıları kaydı yalnız bu cihazda durur; Türkiye istatistiklerine, Power BI çıktısına ve merkez paketine girmez.
 */
(function (root) {
  'use strict';
  var DT = root.DT, KE = {};
  var S = function (v) { return v == null ? '' : String(v); };
  var fold = function (s) { return DT.fold(S(s)); };
  var bk = function (s) { return fold(s).replace(/\s+/g, ' ').trim(); };
  var isNum = function (v) { return typeof v === 'number' && isFinite(v); };
  var gunNo = function (v) { return isNum(v) ? Math.floor(v) : null; };
  var KTm = function () { return root.KT; }, GMm = function () { return root.GM; };

  KE.SURUM = 1;
  /** arama anahtarı: yalnız harf ve rakam, küçük harf (boşluk, tire, nokta ayırmaz) */
  KE.anahtar = function (v) { return fold(v).replace(/[^0-9a-zçğöşü]/g, ''); };

  /* ---------------- aşamalar ----------------
   * Bekleyen (grup 'bek'; Durum Nedenleri boş): numune (numune bekleniyor) → teslim (numune alındı, DTL teslimi bekleniyor); girilmemis = numune
   *   durumu da boş. Sonuç beklemek izlenen bir iş değildir (1.0.98): “sonuç bekleyen” aşaması yoktur.
   * Süreçte (grup 'surec'; bekleyen sayılmaz, kapalı da değildir): dtl = numune DTL’ye teslim edilmiş (Durum Nedenleri boş ya da
   *   “DTL Teslim Edildi”); alinmadi = numune alınmamış, durum yazılmamış.
   * Kapalı: nakil, hazir (Rezerve / Serbest), vaz (Vazgeçme: bağışçı kaynaklı üç sonuç, docs/es-neden.md), inak (Sistem İnaktivasyonu; bağışçı kaynaklı yazılmış Tıbbi Red de), diger. */
  KE.ASAMA = [
    { k: 'numune', cumle: 'numune bekleniyor', ad: 'Numune bekleniyor', kisa: 'Numune bekleyen', acik: 'Bölgeden konfirmasyon numunesi bekleniyor · en eski talep üstte', cls: 'p-sk', grup: 'bek' },
    { k: 'teslim', cumle: 'DTL teslimi bekleniyor', ad: 'DTL teslimi bekleniyor', kisa: 'DTL teslimi bekleyen', acik: 'Numune alındı, DTL teslim tarihi yok · en eski alım üstte', cls: 'p-asi', grup: 'bek' },
    { k: 'girilmemis', cumle: 'numune durumu girilmemiş', ad: 'Numune durumu girilmemiş', kisa: 'Numune durumu girilmemiş', acik: 'Talep var; numune durumu ve Durum Nedenleri yazılmamış · en eski talep üstte', cls: 'p-grey', grup: 'bek' },
    { k: 'dtl', ad: 'DTL teslim edildi', kisa: 'DTL teslim edildi', cls: 'p-pri', grup: 'surec' },
    { k: 'alinmadi', ad: 'Numune alınmadı', kisa: 'Numune alınmadı', cls: 'p-grey', grup: 'surec' },
    { k: 'nakil', ad: 'Nakil', kisa: 'Nakil', cls: 'p-top', grup: 'olumlu' },
    { k: 'hazir', ad: 'Rezerve / Serbest', kisa: 'Rezerve / Serbest', cls: 'p-pri', grup: 'olumlu' },
    { k: 'vaz', ad: 'Vazgeçme', kisa: 'Vazgeçme', cls: 'p-red', grup: 'devam' },
    { k: 'inak', ad: 'Sistem İnaktivasyonu', kisa: 'Sistem inaktivasyonu', cls: 'p-mk', grup: 'devam' },
    { k: 'diger', ad: 'Diğer', kisa: 'Diğer', cls: 'p-grey', grup: 'diger' }];
  var A_NUMUNE = 0, A_TESLIM = 1, A_GIRILMEMIS = 2, A_DTL = 3, A_ALINMADI = 4, A_NAKIL = 5, A_HAZIR = 6, A_VAZ = 7, A_INAK = 8, A_DIGER = 9;
  KE.BEK = [A_NUMUNE, A_TESLIM, A_GIRILMEMIS];   // bekleyen aşamalar dizinin başındadır: a <= A_GIRILMEMIS

  // Durum Nedenleri → aşama (boşsa -1). Kural KT.durum ile aynıdır; “DTL Teslim Edildi” kapanış değildir: numunesi teslim edilmiş kayıttır.
  function durumKod(v) {
    var f = bk(v);
    if (!f) return -1;
    if (f === bk('Nakil')) return A_NAKIL;
    if (f === bk('Rezerve') || f === bk('Serbest')) return A_HAZIR;
    if (f.indexOf('vazge') >= 0 || f.indexOf('iptal') >= 0 || f.indexOf(fold('Bağışçı Kaynaklı')) === 0) return A_VAZ;
    if (f.indexOf('inaktiv') >= 0) return A_INAK;
    if (f === bk('DTL Teslim Edildi')) return A_DTL;
    return A_DIGER;
  }
  // “Bekliyor” (Genel Müdürlük dosyası) ve “Beklemede” (2026 Türkiye eşleşme tablosu) aynıdır
  function numuneKod(v) { var f = bk(v); return f === bk('Alındı') ? 1 : f === bk('Bekliyor') || f === bk('Beklemede') ? 2 : f === bk('Alınmadı') ? 3 : 0; }
  /** red türü: 'kalici' | 'gecici' | 'diger' | '' */
  KE.redTur = function (v) { var f = bk(v); return !f ? '' : f.indexOf('kalici') >= 0 ? 'kalici' : f.indexOf('geçici') >= 0 || f.indexOf('gecici') >= 0 ? 'gecici' : 'diger'; };

  /* ---------------- tarama (tablo değişene kadar bir kez) ---------------- */
  function tara(T, today) {
    var K = KTm(), G = GMm(), on = T._ && T._.on, m = on && on.ke;
    if (m && m.today === today) return m;
    var c = function (a) { return K.C(T, a); };
    var cD = c('durum'), cN = c('ndurum'), cNT = c('nteslim'), cNA = c('nalim'), cT = c('talep'), cDT = c('dtarih'), cU = c('unit'), cH = c('hasta'), cB = c('bolge'), cDv = c('devir'), cDb = c('dbolge'), cAd = c('ad');
    var cNe = c('neden'), tibK = cNe < 0 || !root.ES ? [] : T.d[cNe].map(function (v) { return K.nedenAd(v) === root.ES.TIBBI; });
    var dK = cD < 0 ? [] : T.d[cD].map(durumKod), nK = cN < 0 ? [] : T.d[cN].map(numuneKod);
    var bK = cB < 0 || !G ? [] : T.d[cB].map(G.bolgeIdx), dbK = cDb < 0 || !G ? [] : T.d[cDb].map(G.bolgeIdx);
    var dvK = cDv < 0 ? [] : T.d[cDv].map(function (v) { return bk(v) === bk('Devir'); });
    var uK = cU < 0 ? [] : T.d[cU].map(KE.anahtar), hK = cH < 0 ? [] : T.d[cH].map(KE.anahtar), HM = Object.create(null);
    var n = T.n, A = new Int8Array(n), B = new Int8Array(n), bas = new Float64Array(n), UM = Object.create(null), say = KE.ASAMA.map(function () { return 0; }), i, k;
    var sayi = function (col, r) { if (col < 0) return null; var kk = T.k[col][r]; if (kk == null || kk < 0) return null; var v = T.d[col][kk]; return isNum(v) ? v : null; };
    var dolu = function (col, r) { if (col < 0) return false; var kk = T.k[col][r]; return kk != null && kk >= 0 && S(T.d[col][kk]).trim() !== ''; };
    for (i = 0; i < n; i++) {
      k = cD < 0 ? -1 : T.k[cD][i];
      var a = k != null && k >= 0 ? dK[k] : -1, acikDurum = a < 0, nk = cN < 0 ? 0 : (T.k[cN][i] >= 0 ? nK[T.k[cN][i]] : 0);
      var talep = sayi(cT, i), alim = sayi(cNA, i), teslim = sayi(cNT, i), dt = sayi(cDT, i), b0;
      if (acikDurum) a = dolu(cNT, i) ? A_DTL : nk === 1 ? A_TESLIM : nk === 2 ? A_NUMUNE : nk === 3 ? A_ALINMADI : A_GIRILMEMIS;
      if (a === A_VAZ && cNe >= 0 && T.k[cNe][i] >= 0 && tibK[T.k[cNe][i]]) a = A_INAK;   // nedeni Tıbbi Red: Sistem İnaktivasyonu (ES.sonuc)
      A[i] = a; say[a]++;
      // beklemenin başladığı gün (açık aşamalarda) ya da durumun tarihi (kapalılarda)
      b0 = a === A_NUMUNE || a === A_GIRILMEMIS || a === A_ALINMADI ? talep : a === A_TESLIM ? (alim != null ? alim : talep) : a === A_DTL ? (teslim != null ? teslim : dt != null ? dt : alim != null ? alim : talep) : (dt != null ? dt : talep);
      bas[i] = b0 == null ? NaN : b0;
      // süreci izleyen bölge: devredildiyse devir yapılan bölge, değilse bağışta bulunulan bölge
      var bi = -1;
      if (cDv >= 0 && cDb >= 0 && T.k[cDv][i] >= 0 && dvK[T.k[cDv][i]] && T.k[cDb][i] >= 0) bi = dbK[T.k[cDb][i]];
      if (bi < 0 && cB >= 0 && T.k[cB][i] >= 0) bi = bK[T.k[cB][i]];
      B[i] = bi == null ? -1 : bi;
      if (cU >= 0 && T.k[cU][i] >= 0) { var ua = uK[T.k[cU][i]]; if (ua) (UM[ua] || (UM[ua] = [])).push(i); }
      if (cH >= 0 && T.k[cH][i] >= 0) { var ha = hK[T.k[cH][i]]; if (ha) (HM[ha] || (HM[ha] = [])).push(i); }   // Hasta Kartı: hasta kodu → kayıtlar
    }
    m = { today: today, A: A, B: B, bas: bas, UM: UM, uK: uK, HM: HM, hK: hK, say: say, cU: cU, cH: cH, cT: cT, cD: cD, cAd: cAd };
    if (on) on.ke = m;
    return m;
  }
  KE.tara = tara;
  var gunFark = function (today, t) { return t == null || isNaN(t) ? null : today - Math.floor(t); };
  var tarihYaz = function (v) { return isNum(v) ? DT.fmt(Math.floor(v)) : S(v).trim(); };

  /** kaydın aşaması ve gösterilecek durumu: { asama, ad, cls, gun, tarih } · Durum Nedenleri yazılmışsa ad odur; bekleme günü yalnız bekleyen aşamada */
  KE.durum = function (T, i, today) {
    var m = tara(T, today), as = KE.ASAMA[m.A[i]], d = KTm().sonuc(T, i), acik = as.grup === 'bek';
    return { asama: as, ad: acik || !d ? as.ad : d, cls: as.cls, gun: acik ? gunFark(today, m.bas[i]) : null, tarih: isNaN(m.bas[i]) ? null : m.bas[i] };
  };
  /** süreci izleyen bölge: { i: 0–17 bölge, 18 GM, 19 diğer, -1 yok · ad · devir: bool } */
  KE.bolge = function (T, i, today) {
    var K = KTm(), G = GMm(), m = tara(T, today), b = m.B[i], dv = bk(K.alan(T, i, 'devir')) === bk('Devir') && S(K.alan(T, i, 'dbolge')).trim() !== '';
    var ham = S(K.alan(T, i, dv ? 'dbolge' : 'bolge')).trim();
    return { i: b, ad: G && b >= 0 && b < 18 ? G.BOLGE[b].ad : ham, ham: ham, devir: dv };
  };

  /* ---------------- 1. bağışçı sorgulama ---------------- */
  // bir kaydın süreci: adımlar ve alanlar (kayıt kartı ve durum metni bundan yazılır)
  KE.kayit = function (T, i, today) {
    var K = KTm(), a = function (k) { return K.alan(T, i, k); }, st = function (k) { return S(a(k)).trim(); };
    var d = KE.durum(T, i, today), as = d.asama, nk = numuneKod(a('ndurum')), alim = a('nalim'), teslim = a('nteslim'), durTxt = K.sonuc(T, i);
    var kapali = as.grup !== 'bek' && as.grup !== 'surec', durdu = as.grup === 'devam';
    var teslimVar = teslim != null && S(teslim).trim() !== '', teslimTamam = teslimVar || as.k === 'dtl';
    var numuneTamam = nk === 1 || (nk === 0 && isNum(alim)) || (teslimTamam && nk !== 3);
    var adim = [{ k: 'talep', ad: 'Talep', tarih: gunNo(a('talep')), d: 'tamam', yazi: a('talep') != null ? tarihYaz(a('talep')) : 'tarih yok' }];
    adim.push({ k: 'numune', ad: 'Numune', tarih: gunNo(alim), d: numuneTamam ? 'tamam' : nk === 3 ? 'yok' : kapali ? 'atla' : nk === 2 ? 'simdi' : 'bekle',
      yazi: numuneTamam ? (isNum(alim) ? tarihYaz(alim) : 'Alındı') : nk === 3 ? 'Alınmadı' : kapali ? '–' : nk === 2 ? 'Bekleniyor' : 'Girilmemiş' });
    // numune alınmadıysa DTL teslim adımı yoktur (teslim edilecek numune yok)
    if (nk !== 3 || teslimTamam) adim.push({ k: 'teslim', ad: 'DTL teslim', tarih: gunNo(teslim), d: teslimTamam ? 'tamam' : kapali ? 'atla' : numuneTamam ? 'simdi' : 'bekle',
      yazi: teslimTamam ? (teslimVar ? tarihYaz(teslim) : 'Teslim edildi') : kapali ? '–' : numuneTamam ? 'Bekleniyor' : 'Sırada' });
    // Sonuç adımı yalnız sonuç (Durum Nedenleri) girilmişse; izlekte kısa yazı (dar sütun): tam yazı kartın başındaki rozettedir
    if (kapali) adim.push({ k: 'sonuc', ad: 'Sonuç', tarih: gunNo(a('dtarih')), d: durdu ? 'dur' : 'tamam', yazi: durTxt || as.ad,
      kisa: as.k === 'vaz' ? 'Vazgeçti' : as.k === 'inak' ? 'İnaktif' : as.k === 'diger' ? 'Diğer' : (durTxt || as.ad) });
    var b = KE.bolge(T, i, today);
    return { i: i, no: st('no'), unit: st('unit'), ad: st('ad'), hasta: st('hasta'), hk: KE.anahtar(a('hasta')), hturu: st('hturu'), hyas: st('hyas'), oran: st('oran'), alimYeri: st('alimYeri'),
      cins: st('cins'), il: st('il'), bolge: st('bolge'), kbm: st('kbm'), sorumlu: b, satir: K.satir(T, i), yeni: K.yeniMi(T, i), degisti: K.degistiMi(T, i),
      devir: b.devir ? { bolge: st('dbolge'), tarih: gunNo(a('devirT')) } : null, talep: gunNo(a('talep')), adim: adim, durum: d, asama: as,
      neden: K.nedenAd(a('neden')), red: st('red'), redTur: KE.redTur(a('red')), gecRed: st('gecRed'), dtarih: gunNo(a('dtarih')), not: st('not') };
  };
  /** bir kayıttan bağışçının bütün eşleşmeleri (yeni talep üstte): { unit, key, kayit: [KE.kayit], acik } */
  KE.bagisci = function (T, i, today) {
    var m = tara(T, today), K = KTm(), u = S(K.alan(T, i, 'unit')).trim(), key = KE.anahtar(u), L = key && m.UM[key] ? m.UM[key].slice() : [i];
    var tal = function (x) { var v = K.alan(T, x, 'talep'); return isNum(v) ? v : -1; };
    L.sort(function (x, y) { return tal(y) - tal(x) || y - x; });
    var R = L.map(function (x) { return KE.kayit(T, x, today); }), adlar = farkli(R.map(function (r) { return r.ad; }));
    return { unit: u, key: key, kayit: R, ad: adlar[0] || '', adlar: adlar, hastalar: farkli(R.map(function (r) { return r.hasta; })),
      acik: R.filter(function (r) { return r.asama.grup === 'bek' || r.asama.grup === 'surec'; }).length };
  };
  // boş olmayan, birbirinden farklı değerler (sırası korunur; büyük/küçük harf ve boşluk fark etmez)
  function farkli(L) { var gor = {}, o = []; L.forEach(function (v) { v = S(v).replace(/\s+/g, ' ').trim(); var k = bk(v); if (v && !gor[k]) { gor[k] = 1; o.push(v); } }); return o; }
  // ad soyadla arama: sorgunun her sözcüğü ad soyadda geçmeli · sözlük kodu → uyuyor mu (Uint8Array) ya da null (ad sütunu yok / sorgu harf içermiyor)
  function adSozluk(T, m, q) {
    var terms = fold(q).replace(/[^0-9a-zçğıöşü\s]/g, ' ').split(/\s+/).filter(Boolean);
    if (m.cAd < 0 || !terms.length || !/[a-zçğıöşü]/.test(terms.join(''))) return null;
    var D = T.d[m.cAd], u = new Uint8Array(D.length), var_ = false;
    for (var j = 0; j < D.length; j++) { var f = fold(D[j]); if (terms.every(function (t) { return f.indexOf(t) >= 0; })) { u[j] = 1; var_ = true; } }
    return var_ ? u : new Uint8Array(0);
  }
  var adUyar = function (T, m, U, i) { if (!U || !U.length || m.cAd < 0) return false; var k = T.k[m.cAd][i]; return k != null && k >= 0 && U[k] === 1; };

  /* ---------------- Donör Kartı ve Hasta Kartı (bölgedeki kartlar gibi) ---------------- */
  // Donör bilgileri: tabloda bu alanlar varsa, bağışçının en yeni kaydından (boşsa bir öncekinden); etiket dosyadaki başlıktır
  var BAGISCI_ALAN = ['ad', 'unit', 'cins', 'dogT', 'dy', 'yas', 'dogYer', 'nufusIl', 'il', 'bolge', 'kbm', 'ogr', 'meslek', 'donasyon', 'sonKan'];
  KE.baslikAd = function (h) { return S(h).replace(/\s*\(bilgi işlem\)\s*$/i, '').replace(/\s*\(Bilgi İşlem\)\s*$/, '').trim(); };
  /** [[etiket, değer]] · Bg: KE.bagisci */
  KE.bagisciBilgi = function (T, Bg) {
    var K = KTm(), out = [];
    BAGISCI_ALAN.forEach(function (a) {
      var c = K.C(T, a); if (c < 0 || K.gizliMi(T, c)) return;
      for (var j = 0; j < Bg.kayit.length; j++) {
        var v = K.al(T, Bg.kayit[j].i, c);
        if (v != null && S(v).trim() !== '') { out.push([a === 'ad' ? 'Ad soyad' : KE.baslikAd(T.H[c]), a === 'dy' && isNum(v) ? String(Math.round(v)) : K.goster(T, c, v), a]); return; }
      }
    });
    return out;
  };
  KE.hastaSay = function (T, today) { return Object.keys(tara(T, today).HM).length; };
  /** hasta kodu anahtarından hastanın bütün eşleşmeleri ve bağışçıları; yoksa null */
  KE.hasta = function (T, key, today) {
    var m = tara(T, today), L = m.HM[key]; if (!L || !L.length) return null;
    var K = KTm(), tal = function (x) { var v = K.alan(T, x, 'talep'); return isNum(v) ? v : -1; };
    var R = L.slice().sort(function (x, y) { return tal(y) - tal(x) || y - x; }).map(function (x) { return KE.kayit(T, x, today); });
    var B = [], BM = {};
    R.forEach(function (r) { var k = KE.anahtar(r.unit) || ('#' + r.i); if (!BM[k]) { BM[k] = { key: k, unit: r.unit, ad: r.ad, i: r.i, kayit: [] }; B.push(BM[k]); } if (!BM[k].ad && r.ad) BM[k].ad = r.ad; BM[k].kayit.push(r); });
    var deg = function (f) { return farkli(R.map(function (r) { return r[f]; })); };
    return { key: key, hk: R[0].hasta, kayit: R, bagiscilar: B, hturu: deg('hturu'), hyas: deg('hyas'), oran: deg('oran'), alimYeri: deg('alimYeri'),
      acik: R.filter(function (r) { return r.asama.grup === 'bek' || r.asama.grup === 'surec'; }).length };
  };
  // kart listeleri bir kez hazırlanır (tablo değişince yeniden): bağışçı / hasta başına son kayıt, sayılar, arama metni
  function grupOzet(T, m, M, kendi) {
    var K = KTm(), tal = function (x) { var v = K.al(T, x, m.cT); return isNum(v) ? v : -1; }, out = [];
    Object.keys(M).forEach(function (key) {
      var L = M[key], son = L[0], t = tal(son), bek = 0, nakil = 0, devam = 0, ad = [], unit = [], hk = [], j;
      for (j = 0; j < L.length; j++) {
        var x = L[j], tx = tal(x), a = m.A[x];
        if (tx > t || (tx === t && x > son)) { son = x; t = tx; }
        if (a <= A_GIRILMEMIS) bek++; else if (a === A_NAKIL) nakil++; else if (a === A_VAZ || a === A_INAK) devam++;
        ad.push(K.alan(T, x, 'ad')); unit.push(K.alan(T, x, 'unit')); hk.push(K.alan(T, x, 'hasta'));
      }
      var adF = farkli(ad), unitF = farkli(unit), hkF = farkli(hk);
      out.push({ key: key, i: son, t: t, n: L.length, bek: bek, nakil: nakil, devam: devam, ad: adF, unit: unitF, hk: hkF, bn: kendi === 'hasta' ? farkli(unit.map(KE.anahtar)).length : 1,
        ara: [fold(adF.join(' ')), unitF.map(KE.anahtar).join(' '), hkF.map(KE.anahtar).join(' ')].join(' | ') });
    });
    return out.sort(function (x, y) { return y.t - x.t || (x.key < y.key ? -1 : 1); });
  }
  var KART_F = { donor: [['hepsi', 'Tümü'], ['bek', 'Bekleyen var'], ['cok', 'Birden çok eşleşme'], ['nakil', 'Nakil'], ['devam', 'Devam etmeyen']],
    hasta: [['hepsi', 'Tümü'], ['bek', 'Bekleyen var'], ['cok', 'Birden çok bağışçı'], ['nakil', 'Nakil'], ['devam', 'Devam etmeyen']] };
  KE.KART_F = KART_F;
  /** Donör / Hasta Kartları listesi · tur: 'donor' | 'hasta' · s: { f, ara } → { L, say: { süzgeç: sayı }, toplam } */
  KE.kartListe = function (T, today, tur, s) {
    s = s || {};
    var m = tara(T, today), ck = tur === 'hasta' ? 'HO' : 'DO';
    if (!m[ck]) m[ck] = grupOzet(T, m, tur === 'hasta' ? m.HM : m.UM, tur);
    var A = m[ck], terms = fold(S(s.ara).trim()).split(/\s+/).filter(Boolean), f = s.f || 'hepsi', say = {}, L = [];
    var uyar = function (o) { return terms.every(function (t) { var k = KE.anahtar(t); return o.ara.indexOf(t) >= 0 || (k.length >= 2 && o.ara.indexOf(k) >= 0); }); };
    var sec = function (o, z) { return z === 'hepsi' || (z === 'bek' && o.bek > 0) || (z === 'nakil' && o.nakil > 0) || (z === 'devam' && o.devam > 0) || (z === 'cok' && (tur === 'hasta' ? o.bn > 1 : o.n > 1)); };
    KART_F[tur].forEach(function (z) { say[z[0]] = 0; });
    A.forEach(function (o) {
      if (terms.length && !uyar(o)) return;
      KART_F[tur].forEach(function (z) { if (sec(o, z[0])) say[z[0]]++; });
      if (sec(o, f)) L.push(o);
    });
    // tam yazılmış Unit No / hasta kodu en üstte
    var tk = KE.anahtar(s.ara);
    if (tk) { var tam = L.filter(function (o) { return o.key === tk || o.hk.some(function (x) { return KE.anahtar(x) === tk; }) || o.unit.some(function (x) { return KE.anahtar(x) === tk; }); });
      if (tam.length) L = tam.concat(L.filter(function (o) { return tam.indexOf(o) < 0; })); }
    return { L: L, say: say, toplam: A.length };
  };
  /** Unit No ya da hasta koduyla arama. { yetersiz, toplam, L: [{ key, unit, i (son kaydı), n, hastaEsi }] } · en az 3 harf/rakam */
  KE.ara = function (T, q, today, lim) {
    var k = KE.anahtar(q), out = { yetersiz: k.length < 3, toplam: 0, L: [] };
    if (out.yetersiz) return out;
    var m = tara(T, today), K = KTm(), hit = Object.create(null), keys = Object.keys(m.UM), j, i;
    for (j = 0; j < keys.length; j++) if (keys[j].indexOf(k) >= 0) hit[keys[j]] = 1;
    if (m.cH >= 0) {
      var hd = T.d[m.cH], hk = new Uint8Array(hd.length), var_ = false;
      for (j = 0; j < hd.length; j++) if (KE.anahtar(hd[j]).indexOf(k) >= 0) { hk[j] = 1; var_ = true; }
      if (var_ && m.cU >= 0) for (i = 0; i < T.n; i++) { var c = T.k[m.cH][i]; if (c >= 0 && hk[c] && T.k[m.cU][i] >= 0) { var ua = m.uK[T.k[m.cU][i]]; if (ua && !hit[ua]) hit[ua] = 2; } }
    }
    var AU = adSozluk(T, m, q);   // ad soyadla (2026 tablosu)
    if (AU && AU.length && m.cU >= 0) for (i = 0; i < T.n; i++) if (adUyar(T, m, AU, i) && T.k[m.cU][i] >= 0) { var ua3 = m.uK[T.k[m.cU][i]]; if (ua3 && !hit[ua3]) hit[ua3] = 3; }
    var tal = function (x) { var v = K.al(T, x, m.cT); return isNum(v) ? v : -1; };
    var R = Object.keys(hit).map(function (key) {
      var L = m.UM[key], son = L[0], t = tal(son);
      for (var q2 = 1; q2 < L.length; q2++) { var t2 = tal(L[q2]); if (t2 > t || (t2 === t && L[q2] > son)) { son = L[q2]; t = t2; } }
      return { key: key, unit: S(K.alan(T, son, 'unit')).trim(), ad: S(K.alan(T, son, 'ad')).trim(), i: son, n: L.length, t: t, hastaEsi: hit[key] === 2, adEsi: hit[key] === 3, sira: key === k ? 0 : key.slice(-k.length) === k ? 1 : key.indexOf(k) === 0 ? 2 : hit[key] === 2 ? 4 : 3 };
    });
    R.sort(function (x, y) { return x.sira - y.sira || y.t - x.t || (x.key < y.key ? -1 : 1); });
    out.toplam = R.length; out.L = R.slice(0, lim || 40);
    return out;
  };
  /** tabloda bu Unit No’nun son kaydı (yoksa -1) */
  KE.unitKaydi = function (T, unit, today) {
    var k = KE.anahtar(unit); if (!k || !T) return -1;
    var m = tara(T, today), L = m.UM[k]; if (!L) return -1;
    var K = KTm(), son = L[0], t = -1;
    L.forEach(function (x) { var v = K.al(T, x, m.cT), tv = isNum(v) ? v : -1; if (tv >= t) { t = tv; son = x; } });
    return son;
  };
  KE.bagisciSay = function (T, today) { return Object.keys(tara(T, today).UM).length; };

  /** paylaşılacak durum metni: bağışçının bütün eşleşmeleri (hasta kodu yazılmaz) · izin: bu bağışçının izin yazıları (isteğe bağlı) */
  KE.durumMetni = function (T, i, today, izin) {
    var Bg = KE.bagisci(T, i, today), o = ['Bağışçı durumu · ' + (Bg.unit || '(unit no yok)')];
    Bg.kayit.forEach(function (r, j) {
      if (Bg.kayit.length > 1) o.push('', (j + 1) + '. eşleşme' + (r.talep != null ? ' · talep ' + DT.fmt(r.talep) : ''));
      else if (r.talep != null) o.push('Talep: ' + DT.fmt(r.talep));
      o.push('Bölge: ' + (r.sorumlu.ad || '–') + (r.devir ? ' (devir' + (r.bolge ? ': ' + r.bolge + ' → ' + r.devir.bolge : '') + ')' : ''));
      var nm = r.adim[1], ts = r.adim.filter(function (x) { return x.k === 'teslim'; })[0], kapali = r.asama.grup !== 'bek' && r.asama.grup !== 'surec';
      if (nm.d === 'tamam') o.push('Numune: alındı' + (nm.tarih != null ? ' · ' + DT.fmt(nm.tarih) : ''));
      else if (nm.d === 'yok') o.push('Numune: alınmadı');
      if (ts && ts.d === 'tamam') o.push('DTL teslim: ' + (ts.tarih != null ? DT.fmt(ts.tarih) : 'edildi'));
      // durum satırı: bekleyen aşamada bekleme günüyle, sonuç girilmişse sonuçla (sonuç girilmemiş kayıtta “bekleniyor” yazılmaz)
      if (r.asama.grup === 'bek') o.push('Durum: ' + r.durum.ad + (r.durum.gun != null && r.durum.gun >= 0 ? ' (' + r.durum.gun + ' gündür)' : ''));
      else if (kapali) o.push('Durum: ' + r.durum.ad + (r.dtarih != null ? ' · ' + DT.fmt(r.dtarih) : ''));
      if (r.asama.grup === 'devam' && (r.red || r.neden)) o.push([r.red, r.neden].filter(Boolean).join(' · '));
    });
    (izin || []).forEach(function (z) { o.push('', 'İzin yazısı: ' + DT.fmt(z.gelis) + ' geldi · ' + (z.gonderim != null ? DT.fmt(z.gonderim) + ' bölgeye gönderildi' : 'bölgeye gönderilecek')); });
    o.push('', 'Donör Takip · ' + DT.fmt(today));
    return o.join('\n');
  };

  /* ---------------- 2. bekleyen eşleşmeler ---------------- */
  /** numune bekleyen, DTL teslimi bekleyen, numune durumu girilmemiş (numunesi alınmayan ve DTL’ye teslim edilmiş kayıt bekleyen değildir)
   *  s: { bolge: '' | 0–19, min: en az bekleme günü, yil, ay: talebin yılı ve ayı } → { gruplar: [{ k, ad, acik, cls, n, L: [[kayıt, gün | null]] }], toplam, enEski, uzun, bolgeler: [{ i, ad, n }] } */
  KE.bekleyen = function (T, today, s) {
    s = s || {};
    var m = tara(T, today), G = GMm(), b = s.bolge == null || s.bolge === '' ? null : +s.bolge, min = +s.min || 0, i, yil = +s.yil || 0, ay = +s.ay || 0;
    var gr = KE.BEK.map(function (a) { var x = KE.ASAMA[a]; return { k: x.k, ad: x.kisa, acik: x.acik, cls: x.cls, n: 0, L: [] }; });
    var bs = {}, toplam = 0, enEski = null, uzun = 0;
    for (i = 0; i < T.n; i++) {
      var a = m.A[i]; if (a > A_GIRILMEMIS) continue;
      var g = gunFark(today, m.bas[i]);
      if (min && !(g != null && g >= min)) continue;
      if (yil || ay) { var tv = KTm().al(T, i, m.cT), tp = isNum(tv) ? DT.parts(Math.floor(tv)) : null; if (!tp || (yil && tp.y !== yil) || (ay && tp.m !== ay)) continue; }   // talebin yılı ve ayı
      bs[m.B[i]] = (bs[m.B[i]] || 0) + 1;
      if (b != null && m.B[i] !== b) continue;
      gr[a].L.push([i, g]); toplam++;
      if (g != null) { if (enEski == null || g > enEski) enEski = g; if (g > 30) uzun++; }
    }
    gr.forEach(function (x) { x.n = x.L.length; x.L.sort(function (p, q) { return (q[1] == null ? -1e9 : q[1]) - (p[1] == null ? -1e9 : p[1]) || p[0] - q[0]; }); });
    var bolgeler = Object.keys(bs).map(function (k) { var bi = +k; return { i: bi, ad: G && bi >= 0 && bi < 18 ? G.BOLGE[bi].ad : bi === 18 ? 'Kan Hizmetleri (GM)' : bi === 19 ? 'Diğer / tanınmayan' : 'Bölge yazılmamış', n: bs[k] }; })
      .sort(function (x, y) { return y.n - x.n || x.i - y.i; });
    return { gruplar: gr, toplam: toplam, enEski: enEski, uzun: uzun, bolgeler: bolgeler };
  };
  /** bölgeye gönderilecek hatırlatma metni (hasta kodu yazılmaz) · en çok lim satır (grup başına) */
  KE.bekleyenMetin = function (T, today, bolge, lim) {
    var R = KE.bekleyen(T, today, { bolge: bolge }), G = GMm(), K = KTm(), bi = +bolge, ad = G && bi >= 0 && bi < 18 ? G.BOLGE[bi].tam : 'Bölge';
    var o = [ad + ' · bekleyen eşleşmeler (' + DT.fmt(today) + ')', 'Toplam ' + R.toplam + ' eşleşme bekliyor.'];
    lim = lim || 40;
    R.gruplar.forEach(function (g) {
      if (!g.n) return;
      o.push('', g.ad + ' (' + g.n + ')');
      g.L.slice(0, lim).forEach(function (z) {
        var t = K.alan(T, z[0], 'talep');
        o.push('• ' + (S(K.alan(T, z[0], 'unit')).trim() || '(unit no yok)') + (isNum(t) ? ' · talep ' + DT.fmt(Math.floor(t)) : '') + (z[1] != null ? ' · ' + z[1] + ' gündür' : ''));
      });
      if (g.n > lim) o.push('… ve ' + (g.n - lim) + ' kayıt daha');
    });
    return o.join('\n');
  };

  /* ---------------- 3. devam etmeyenler ---------------- */
  var sayim = function () { var M = Object.create(null), L = []; return { ekle: function (ad) { var k = bk(ad); if (!k) return; if (!M[k]) { M[k] = [ad, 0, k]; L.push(M[k]); } M[k][1]++; }, liste: function () { return L.sort(function (a, b) { return b[1] - a[1] || (a[2] < b[2] ? -1 : 1); }); } }; };
  /** s: { bolge, yil, ay, tur (durum yazısı anahtarı), red ('kalici' | 'gecici'), neden (anahtar), ara }
   *  → { L: [kayıt] (yeni durum tarihi üstte), n, taban, turler / nedenler: [[ad, sayı, anahtar]], kalici, gecici, bolgeler: [{ i, ad, n }], yillar, buYil } */
  KE.devam = function (T, today, s) {
    s = s || {};
    var m = tara(T, today), K = KTm(), G = GMm(), b = s.bolge == null || s.bolge === '' ? null : +s.bolge, yil = s.yil ? +s.yil : null, ay = +s.ay || 0, Y = DT.year(today);
    var q = KE.anahtar(s.ara), tur = s.tur || '', red = s.red || '', neden = s.neden || '', i, AU = q ? adSozluk(T, m, s.ara) : null;
    var cR = K.C(T, 'red'), cNd = K.C(T, 'neden'), cD = m.cD, rK = cR < 0 ? [] : T.d[cR].map(KE.redTur), nA = cNd < 0 ? [] : T.d[cNd].map(K.nedenAd), nB = nA.map(bk);
    var hK = m.cH < 0 ? [] : null;
    var turS = sayim(), nedS = sayim(), bs = {}, ys = {}, L = [], taban = 0, kalici = 0, gecici = 0, buYil = 0;
    for (i = 0; i < T.n; i++) {
      var a = m.A[i]; if (a !== A_VAZ && a !== A_INAK) continue;
      var t = m.bas[i], y = isNaN(t) ? null : DT.year(Math.floor(t));
      if (y != null) ys[y] = 1;
      if (y === Y) buYil++;
      if (yil != null && y !== yil) continue;
      if (ay && (y == null || DT.parts(Math.floor(t)).m !== ay)) continue;
      if (q) {
        var uu = m.cU >= 0 && T.k[m.cU][i] >= 0 ? m.uK[T.k[m.cU][i]] : '', hh = '';
        if (m.cH >= 0 && T.k[m.cH][i] >= 0) { hK = hK || T.d[m.cH].map(KE.anahtar); hh = hK[T.k[m.cH][i]]; }
        if (uu.indexOf(q) < 0 && hh.indexOf(q) < 0 && !adUyar(T, m, AU, i)) continue;
      }
      bs[m.B[i]] = (bs[m.B[i]] || 0) + 1;
      if (b != null && m.B[i] !== b) continue;
      var son = K.sonuc(T, i), rk = cR >= 0 && T.k[cR][i] >= 0 ? rK[T.k[cR][i]] : '', nk = cNd >= 0 && T.k[cNd][i] >= 0 ? T.k[cNd][i] : -1;
      taban++;
      turS.ekle(son);
      if (rk === 'kalici') kalici++; else if (rk === 'gecici') gecici++;
      if (tur && bk(son) !== tur) continue;
      if (red && rk !== red) continue;
      if (nk >= 0) nedS.ekle(nA[nk]);
      if (neden && (nk < 0 || nB[nk] !== neden)) continue;
      L.push(i);
    }
    L.sort(function (x, z) { return (isNaN(m.bas[z]) ? -1 : m.bas[z]) - (isNaN(m.bas[x]) ? -1 : m.bas[x]) || z - x; });
    var bolgeler = Object.keys(bs).map(function (k) { var bi = +k; return { i: bi, ad: G && bi >= 0 && bi < 18 ? G.BOLGE[bi].ad : bi === 18 ? 'Kan Hizmetleri (GM)' : bi === 19 ? 'Diğer / tanınmayan' : 'Bölge yazılmamış', n: bs[k] }; })
      .sort(function (x, z) { return z.n - x.n || x.i - z.i; });
    return { L: L, n: L.length, taban: taban, turler: turS.liste(), nedenler: nedS.liste(), kalici: kalici, gecici: gecici, bolgeler: bolgeler,
      yillar: Object.keys(ys).map(Number).sort(function (x, z) { return z - x; }), buYil: buYil };
  };

  /** çalışma masasındaki canlı sayılar */
  KE.ozet = function (T, today) {
    var m = tara(T, today), Y = DT.year(today), bek = 0, enEski = null, buYil = 0, i;
    for (i = 0; i < T.n; i++) {
      var a = m.A[i], t = m.bas[i];
      if (a <= A_GIRILMEMIS) { bek++; var g = gunFark(today, t); if (g != null && (enEski == null || g > enEski)) enEski = g; }
      else if ((a === A_VAZ || a === A_INAK) && !isNaN(t) && DT.year(Math.floor(t)) === Y) buYil++;
    }
    return { n: T.n, bagisci: Object.keys(m.UM).length, bek: bek, enEski: enEski, devam: m.say[A_VAZ] + m.say[A_INAK], devamBuYil: buYil, say: m.say.slice() };
  };

  /* ---------------- 4. izin yazıları ----------------
   * Kayıt: { id, unit, bolge (bölge kodu, ör. OABKM), gelis, yaziT, sayi, kim, not, gonderim, t (eklenme), g (son değişiklik) } · tarihler gün sayısıdır */
  KE.IZIN_KIM = [['bagisci', 'Bağışçı'], ['refakatci', 'Refakatçi'], ['ikisi', 'Bağışçı ve refakatçi']];
  KE.izinBos = function () { return { v: 1, L: [] }; };
  KE.izinDogrula = function (D) { return !!D && D.v === 1 && Array.isArray(D.L); };
  var tcGibi = function (s) { return /(^|[^0-9])[1-9][0-9]{10}($|[^0-9])/.test(S(s)); };
  KE.kimAd = function (k) { var r = KE.IZIN_KIM.filter(function (z) { return z[0] === k; })[0]; return r ? r[1] : ''; };
  KE.bolgeAd = function (kod) { var G = GMm(), r = G && G.BOLGE.filter(function (z) { return z.kod === kod; })[0]; return r ? r.ad : S(kod); };
  KE.bolgeTam = function (kod) { var G = GMm(), r = G && G.BOLGE.filter(function (z) { return z.kod === kod; })[0]; return r ? r.tam : S(kod); };
  /** tablodan bu bağışçıyı izleyen bölgenin kodu (yoksa '') */
  KE.unitBolge = function (T, unit, today) {
    var i = KE.unitKaydi(T, unit, today), G = GMm(); if (i < 0 || !G) return '';
    var b = KE.bolge(T, i, today).i; return b >= 0 && b < 18 ? G.BOLGE[b].kod : '';
  };
  function izinTemiz(k) {
    var kim = KE.IZIN_KIM.some(function (z) { return z[0] === k.kim; }) ? k.kim : 'bagisci';
    return { unit: S(k.unit).replace(/\s+/g, ' ').trim().toUpperCase(), bolge: S(k.bolge).trim(), gelis: gunNo(k.gelis), yaziT: gunNo(k.yaziT), sayi: S(k.sayi).replace(/\s+/g, ' ').trim(), kim: kim,
      not: S(k.not).replace(/[ \t]+/g, ' ').trim(), gonderim: gunNo(k.gonderim) };
  }
  /** { hata: [], uyari: [] } · haric: düzenlenen kaydın id’si */
  KE.izinDenetle = function (D, k, today, haric) {
    var z = izinTemiz(k), H = [], U = [], G = GMm();
    if (!z.unit) H.push('Bağışçı Unit No yazın.');
    else if (/^[1-9][0-9]{10}$/.test(z.unit.replace(/\s/g, ''))) H.push('Bu bir TC Kimlik numarasına benziyor. TC Kimlik numarası kaydedilmez; Bağışçı Unit No yazın.');
    if (!z.bolge || !(G && G.BOLGE.some(function (b) { return b.kod === z.bolge; }))) H.push('Yazının gönderileceği bölgeyi seçin.');
    if (z.gelis == null) H.push('Yazının geldiği tarihi yazın.'); else if (z.gelis > today) H.push('Geliş tarihi bugünden sonra olamaz.');
    if (z.gonderim != null && z.gelis != null && z.gonderim < z.gelis) H.push('Bölgeye gönderim tarihi geliş tarihinden önce olamaz.');
    if (z.gonderim != null && z.gonderim > today) H.push('Bölgeye gönderim tarihi bugünden sonra olamaz.');
    if (tcGibi(z.not) || tcGibi(z.sayi)) H.push('Not ve yazı sayısına TC Kimlik numarası yazılmaz.');
    if (z.yaziT != null && z.gelis != null && z.yaziT > z.gelis) U.push('Yazı tarihi geliş tarihinden sonra görünüyor.');
    if (z.unit && D && D.L.some(function (x) { return x.id !== haric && KE.anahtar(x.unit) === KE.anahtar(z.unit) && x.gelis === z.gelis && bk(x.sayi) === bk(z.sayi) && (x.yaziT == null ? null : x.yaziT) === z.yaziT; }))
      U.push('Bu bağışçı için aynı tarihli bir izin yazısı zaten kayıtlı.');
    return { hata: H, uyari: U };
  };
  var kimlik = function () { return 'iz' + Date.now().toString(36) + Math.floor(Math.random() * 1679616).toString(36); };
  KE.izinEkle = function (D, k) { var z = izinTemiz(k); z.id = k.id || kimlik(); z.t = z.g = k.t || Date.now(); D.L.push(z); return z; };
  KE.izinBul = function (D, id) { return (D && D.L.filter(function (x) { return x.id === id; })[0]) || null; };
  KE.izinGuncelle = function (D, id, k) { var x = KE.izinBul(D, id); if (!x) return null; var z = izinTemiz(k); Object.keys(z).forEach(function (a) { x[a] = z[a]; }); x.g = Date.now(); return x; };
  KE.izinSil = function (D, id) { var n = D.L.length; D.L = D.L.filter(function (x) { return x.id !== id; }); return D.L.length < n; };
  KE.izinGonder = function (D, id, tarih) { var x = KE.izinBul(D, id); if (!x) return null; x.gonderim = tarih == null ? null : Math.floor(tarih); x.g = Date.now(); return x; };
  /** s: { durum: 'bekleyen' | 'gonderilen' | '', bolge, ara } → bekleyenler en eski geliş üstte; gönderilenler en yeni gönderim üstte */
  KE.izinListe = function (D, s) {
    s = s || {};
    var q = KE.anahtar(s.ara), L = (D ? D.L : []).filter(function (x) {
      if (s.durum === 'bekleyen' && x.gonderim != null) return false;
      if (s.durum === 'gonderilen' && x.gonderim == null) return false;
      if (s.bolge && x.bolge !== s.bolge) return false;
      return !q || KE.anahtar(x.unit).indexOf(q) >= 0 || KE.anahtar(x.sayi).indexOf(q) >= 0;
    });
    return L.sort(function (a, b) {
      if ((a.gonderim == null) !== (b.gonderim == null)) return a.gonderim == null ? -1 : 1;
      return a.gonderim == null ? (a.gelis - b.gelis || a.t - b.t) : (b.gonderim - a.gonderim || b.gelis - a.gelis || b.t - a.t);
    });
  };
  KE.izinBagisci = function (D, unit) { var k = KE.anahtar(unit); return !k || !D ? [] : D.L.filter(function (x) { return KE.anahtar(x.unit) === k; }).sort(function (a, b) { return b.gelis - a.gelis; }); };
  KE.izinOzet = function (D, today) {
    var o = { n: 0, bekleyen: 0, gonderilen: 0, enEski: null, buAy: 0, bolge: {} }, p = DT.parts(today);
    (D ? D.L : []).forEach(function (x) {
      o.n++;
      if (x.gonderim == null) { o.bekleyen++; var g = today - x.gelis; if (o.enEski == null || g > o.enEski) o.enEski = g; o.bolge[x.bolge] = (o.bolge[x.bolge] || 0) + 1; }
      else { o.gonderilen++; var q = DT.parts(x.gonderim); if (q.y === p.y && q.m === p.m) o.buAy++; }
    });
    return o;
  };
  /** bölgeye gönderirken e-postaya yazılacak not: { konu, metin } */
  KE.izinMetin = function (x) {
    var yazi = [x.yaziT != null ? DT.fmt(x.yaziT) + ' tarihli' : '', x.sayi ? x.sayi + ' sayılı' : ''].filter(Boolean).join(', ');
    var kim = x.kim === 'refakatci' ? 'bağışçının refakatçisi' : x.kim === 'ikisi' ? 'bağışçı ve refakatçisi' : 'bağışçı';
    return { konu: 'İzin yazısı · ' + x.unit, metin: 'Merhaba,\n\n' + x.unit + ' Unit No’lu ' + kim + ' için Sağlık Bakanlığından gelen izin yazısı' + (yazi ? ' (' + yazi + ')' : '') + ' ektedir.\n' +
      'Bağışçıya ulaştırılmasını rica ederiz.\n\nKoordinasyon · Eşleşme Birimi' };
  };

  /* ---- izin yazıları: Excel’e aktarma ve Excel’den alma (birim içinde paylaşım ve yedek) ---- */
  KE.IZIN_SAYFA = 'İzin Yazıları';
  KE.IZIN_BASLIK = ['Bağışçı Unit No', 'Bölge', 'Kimin İçin', 'Yazı Tarihi', 'Yazı Sayısı', 'Geliş Tarihi', 'Bölgeye Gönderim Tarihi', 'Durum', 'Not', 'Kayıt No'];
  KE.izinXlsx = function (D, today) {
    var X = root.XLSXIO, L = KE.izinListe(D, {}), o = KE.izinOzet(D, today);
    var rows = [[{ v: 'İzin Yazıları · Koordinasyon Eşleşme', s: 3 }], ['Donör Takip’ten aktarıldı · ' + DT.fmt(today) + ' · ' + o.n + ' yazı · ' + o.bekleyen + ' bölgeye gönderilecek'], [], KE.IZIN_BASLIK.map(function (b) { return { v: b, s: 2 }; })];
    var tr = function (v) { return v == null ? '' : { v: v, s: 1 }; };
    L.forEach(function (x) {
      rows.push([x.unit, KE.bolgeAd(x.bolge), KE.kimAd(x.kim), tr(x.yaziT), x.sayi, tr(x.gelis), tr(x.gonderim), x.gonderim != null ? 'Bölgeye gönderildi' : 'Gönderilecek', x.not ? { v: x.not, s: 4 } : '', x.id]);
    });
    return X.buildXlsx([{ name: KE.IZIN_SAYFA, cols: [22, 20, 20, 13, 18, 13, 16, 18, 44, 20], rows: rows, freezeRow: 4, filterRow: 4 }]);
  };
  KE.izinDosyaAdi = function (today) { return 'Izin_Yazilari_' + DT.fmt(today) + '.xlsx'; };
  var tarihOku = function (v) {
    if (isNum(v)) return v > 20000 && v < 80000 ? Math.floor(v) : null;
    var mm = /^\s*(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4})\s*$/.exec(S(v));
    return mm && +mm[2] >= 1 && +mm[2] <= 12 && +mm[1] >= 1 && +mm[1] <= 31 ? DT.serial(+mm[3], +mm[2], +mm[1]) : null;
  };
  /** çalışma kitabından izin yazılarını okur → Promise<{ L: [kayıt], atlanan, hata }> · başlık satırı sayfanın ilk 12 satırında aranır */
  KE.izinOku = function (wb) {
    var G = GMm(), sayfa = null, H = null, hr = 0, L = [], atlanan = 0;
    wb.sheetNames.forEach(function (n) { if (!sayfa && bk(n) === bk(KE.IZIN_SAYFA)) sayfa = n; });
    sayfa = sayfa || wb.sheetNames[0];
    if (!sayfa) return Promise.resolve({ L: [], atlanan: 0, hata: 'Dosyada sayfa yok' });
    var col = function (ad) { return H ? H[bk(ad)] : null; };
    return wb.eachRow(sayfa, { maxRow: 20000, maxCol: 30 }, function (r, c) {
      if (!H) {
        if (r > 12) return;
        var mp = {}; Object.keys(c).forEach(function (k) { if (typeof c[k] === 'string') mp[bk(c[k])] = +k; });
        if (mp[bk('Bağışçı Unit No')] && mp[bk('Geliş Tarihi')]) { H = mp; hr = r; }
        return;
      }
      if (r <= hr) return;
      var al = function (ad) { var k = col(ad); return k ? c[k] : null; };
      var unit = S(al('Bağışçı Unit No')).trim(), gelis = tarihOku(al('Geliş Tarihi'));
      if (!unit && gelis == null) return;
      var bi = G ? G.bolgeIdx(al('Bölge')) : -1, kimY = bk(al('Kimin İçin')), kim = KE.IZIN_KIM.filter(function (z) { return bk(z[1]) === kimY; })[0];
      var k2 = { id: S(al('Kayıt No')).trim() || null, unit: unit, bolge: bi >= 0 && bi < 18 ? G.BOLGE[bi].kod : '', gelis: gelis, yaziT: tarihOku(al('Yazı Tarihi')), sayi: S(al('Yazı Sayısı')).trim(), kim: kim ? kim[0] : 'bagisci',
        not: S(al('Not')).trim(), gonderim: tarihOku(al('Bölgeye Gönderim Tarihi')) };
      // geçersiz satır alınmaz (TC’ye benzeyen numara, bölgesi ya da geliş tarihi olmayan satır)
      if (!unit || gelis == null || !k2.bolge || /^[1-9][0-9]{10}$/.test(unit.replace(/\s/g, '')) || tcGibi(k2.not) || tcGibi(k2.sayi)) { atlanan++; return; }
      L.push(k2);
    }).then(function () { return H ? { L: L, atlanan: atlanan, hata: '' } : { L: [], atlanan: 0, hata: 'Bu dosyada izin yazıları tablosu bulunamadı (“Bağışçı Unit No” ve “Geliş Tarihi” başlıkları aranır).' }; });
  };
  var izinEs = function (x, k) { return KE.anahtar(x.unit) === KE.anahtar(k.unit) && x.gelis === k.gelis && bk(x.sayi) === bk(k.sayi) && (x.yaziT == null ? null : x.yaziT) === (k.yaziT == null ? null : k.yaziT); };
  /** alınan kayıtların bu cihazdakilerle karşılaştırması: { yeni: [k], gonderim: [[yerel, k]], ayni } · bu cihazdaki bilgi silinmez, üstüne yazılmaz */
  KE.izinKarsilastir = function (D, L) {
    var R = { yeni: [], gonderim: [], ayni: 0 }, gor = [];
    L.forEach(function (k) {
      var z = izinTemiz(k), x = (k.id && KE.izinBul(D, k.id)) || D.L.filter(function (y) { return izinEs(y, z); })[0];
      if (!x && gor.some(function (y) { return izinEs(y, z); })) { R.ayni++; return; }
      if (!x) { z.id = k.id && !KE.izinBul(D, k.id) ? k.id : null; R.yeni.push(z); gor.push(z); }
      else if (x.gonderim == null && z.gonderim != null && z.gonderim >= x.gelis) R.gonderim.push([x, z]);
      else R.ayni++;
    });
    return R;
  };
  KE.izinBirlestir = function (D, R) {
    R.yeni.forEach(function (z) { KE.izinEkle(D, z); });
    R.gonderim.forEach(function (p) { p[0].gonderim = p[1].gonderim; p[0].g = Date.now(); });
    return { eklenen: R.yeni.length, gonderim: R.gonderim.length };
  };

  root.KE = KE;
  if (typeof module !== 'undefined' && module.exports) module.exports = KE;
})(typeof window !== 'undefined' ? window : globalThis);
