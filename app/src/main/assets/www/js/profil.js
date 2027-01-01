/* Donör Takip – Donör Profili (DP): eşleşen bağışçıların profili ve eğilimleri.
 * Tek hesap, iki kaynak:
 *   DP.setGM : Türkiye geneli (Genel Müdürlük ve Koordinasyon) · GM deposunun eşleşme bölümü (js/gm.js; ad soyad, hasta kodu ve not yoktur)
 *   DP.setES : bölgenin kendi eşleşme kayıtları (js/eslesme.js) · bölgenin öbür istatistiklerindeki gibi devrettiklerimiz hariç
 * Sorulan üç soru: eşleşen bağışçı kim (cinsiyet, yaş, öğrenim, kan bağışı, il, hasta türü…), eşleşmeden nakle nasıl ilerliyor
 * (numune → DTL teslim → nakil; vazgeçme, inaktivasyon) ve bu oranlar yıllara göre nereye gidiyor.
 * Tanımlar GM ile aynıdır (GM.esHazirla): numune = Konfirmasyon Numunesi Durumu “Alındı” · DTL teslim = teslim tarihi yazılı · nakil = durum
 * “Nakil” · vazgeçme = “Bağışçı Vazgeçti” + “Bağışçı Kaynaklı İptal” + “Bağışçı Kaynaklı İnaktivasyon” (tek başlık, docs/es-neden.md)
 * · inaktivasyon = “Sistem İnaktivasyonu” ve nedeni Tıbbi Red olan bağışçı kaynaklı kayıtlar. Bölgede de Türkiye’de de aynıdır.
 * Oranların paydası grubun bütün eşleşmeleridir. Yaş = talep yılı − doğum yılı. Yıl = talep yılı. Az kayıtlı grupta (DP.AZ altı) oran verilmez.
 * Saf işlevler; arayüz app.js’tedir. Testler: tests/profil.test.js.
 */
(function (root) {
  'use strict';
  var DT = root.DT, DP = {};
  var S = function (v) { return v == null ? '' : String(v); };
  var fold = function (s) { return DT.fold(S(s)); };
  var bk = function (s) { return fold(s).replace(/\s+/g, ' ').trim(); };
  var isNum = function (v) { return typeof v === 'number' && isFinite(v); };
  var oran = function (a, b) { return b ? a / b : null; };
  var buyuk = function (v) { return S(v).replace(/\s+/g, ' ').trim().toLocaleUpperCase('tr-TR'); };

  DP.AZ = 30;             // bundan az eşleşmesi olan grupta oran yazılmaz (tek kayıt oranı oynatır)
  DP.BULGU_AZ = 200;      // öne çıkanlarda karşılaştırılacak en küçük grup
  DP.Z = 3.29;            // öne çıkanlar: iki oran farkı sınaması (iki yönlü p < 0,001)

  /* ---------------- ortak gruplar ---------------- */
  DP.CINS = ['Erkek', 'Kadın'];
  DP.YAS = ['18–24', '25–34', '35–44', '45–54', '55+'];
  DP.HTUR = ['T.C. vatandaşı', 'Yurt dışı', 'Sağlık turizmi'];
  DP.DON = ['Hiç yok', '1', '2–4', '5–9', '10+'];
  DP.SIRA = ['İlk eşleşme', '2. eşleşme', '3. ve sonrası'];
  DP.DEVIR = ['Devredilmedi', 'Devredildi'];
  DP.yasGrup = function (y) { return y == null || y < 18 || y > 70 ? -1 : y < 25 ? 0 : y < 35 ? 1 : y < 45 ? 2 : y < 55 ? 3 : 4; };   // 18’den küçük, 70’ten büyük: yazım hatası sayılır (Bilinmiyor)
  DP.donGrup = function (d) { return d == null || d < 0 ? -1 : d === 0 ? 0 : d === 1 ? 1 : d < 5 ? 2 : d < 10 ? 3 : 4; };

  /* il adları: eski ad ve yazımlar güncel ada, il yerine yazılmış ilçe / bağış merkezi kendi iline çevrilir; il olmayan yazı Bilinmiyor sayılır */
  var ILLER = ('ADANA ADIYAMAN AFYONKARAHİSAR AĞRI AMASYA ANKARA ANTALYA ARTVİN AYDIN BALIKESİR BİLECİK BİNGÖL BİTLİS BOLU BURDUR BURSA ÇANAKKALE ' +
    'ÇANKIRI ÇORUM DENİZLİ DİYARBAKIR EDİRNE ELAZIĞ ERZİNCAN ERZURUM ESKİŞEHİR GAZİANTEP GİRESUN GÜMÜŞHANE HAKKARİ HATAY ISPARTA MERSİN İSTANBUL ' +
    'İZMİR KARS KASTAMONU KAYSERİ KIRKLARELİ KIRŞEHİR KOCAELİ KONYA KÜTAHYA MALATYA MANİSA KAHRAMANMARAŞ MARDİN MUĞLA MUŞ NEVŞEHİR NİĞDE ORDU ' +
    'RİZE SAKARYA SAMSUN SİİRT SİNOP SİVAS TEKİRDAĞ TOKAT TRABZON TUNCELİ ŞANLIURFA UŞAK VAN YOZGAT ZONGULDAK AKSARAY BAYBURT KARAMAN KIRIKKALE ' +
    'BATMAN ŞIRNAK BARTIN ARDAHAN IĞDIR YALOVA KARABÜK KİLİS OSMANİYE DÜZCE').split(' ');
  var IL_ES = { 'AFYON': 'AFYONKARAHİSAR', 'İÇEL': 'MERSİN', 'URFA': 'ŞANLIURFA', 'MARAŞ': 'KAHRAMANMARAŞ', 'K.MARAŞ': 'KAHRAMANMARAŞ', 'K. MARAŞ': 'KAHRAMANMARAŞ', 'ANTEP': 'GAZİANTEP', 'İZMİT': 'KOCAELİ', 'ANTAKYA': 'HATAY',
    'İSKENDERUN': 'HATAY', 'MARMARİS': 'MUĞLA', 'ÇORLU': 'TEKİRDAĞ', 'ÇAPA': 'İSTANBUL', 'ZEYNEP KAMİL': 'İSTANBUL', 'ÇEKMEKÖY': 'İSTANBUL', 'KARTAL': 'İSTANBUL', 'BAŞAKŞEHİR': 'İSTANBUL', 'ÖDEMİŞ': 'İZMİR', 'LÜLEBURGAZ': 'KIRKLARELİ', 'ANKARA BATI': 'ANKARA' };
  var IL_K = {}; ILLER.forEach(function (x) { IL_K[bk(x)] = x; }); Object.keys(IL_ES).forEach(function (x) { IL_K[bk(x)] = IL_ES[x]; });
  DP.ilAd = function (v) { var k = bk(v); if (!k) return ''; if (/^yurt ?d[iı][sş][iı]$/.test(k)) return 'YURT DIŞI'; return IL_K[k] || ''; };

  /* öğrenim: dosyadaki yazı korunur, sırası düzeye göredir (okuryazar → doktora) */
  DP.ogrSira = function (v) {
    var f = bk(v);
    if (!f || /bilinm|belirt|^null$|^yok$|^diğer$/.test(f)) return -1;
    if (/doktora|t[iı]pta uzman/.test(f)) return 9;
    if (/y[uü]ksek ?lisans|lisans ?[uü]st|master/.test(f)) return 8;
    if (/[oö]n ?lisans|y[uü]ksek ?okul|2 y[iı]ll/.test(f)) return 6;
    if (/lisans|[uü]niversite|fak[uü]lte/.test(f)) return 7;
    if (/lise/.test(f)) return 5;
    if (/ortaokul|orta okul/.test(f)) return 4;
    if (/ilk[oö][gğ]retim/.test(f)) return 3;
    if (/ilkokul|ilk okul/.test(f)) return 2;
    if (/okur/.test(f)) return /de[gğ]il/.test(f) ? 0 : 1;
    return 10;
  };

  /* ---------------- veri kümesi ----------------
   * P: { tur: 'gm' | 'es', n, bagisci (farklı bağışçı), yillar: [..], sonTalep, kod: { boyut: Int16Array }, ad: { boyut: [grup adı] }, dolu: { boyut: bilinen kayıt },
   *      talep, yil, yas, nd (1 alındı · 2 bekliyor · 3 alınmadı · 0 girilmemiş), dtl, son (GM.ES_SON_AD sırası), sure, red (1 kalıcı · 2 geçici), neden, bag, bolge, sor } */
  var BOYUT = [
    { k: 'cins', ad: 'Cinsiyet', sabit: 1 }, { k: 'yas', ad: 'Yaş grubu', sabit: 1 }, { k: 'ogr', ad: 'Öğrenim durumu', sabit: 1 }, { k: 'don', ad: 'Toplam kan bağışı', sabit: 1 },
    { k: 'hturu', ad: 'Hasta türü', sabit: 1 }, { k: 'sira', ad: 'Bağışçının kaçıncı eşleşmesi', kisa: 'Eşleşme sırası', sabit: 1 }, { k: 'devir', ad: 'Devir durumu', sabit: 1 },
    { k: 'bolge', ad: 'Bölge' }, { k: 'kbm', ad: 'Bağlı merkez (KBM / BKM)', kisa: 'Bağlı merkez' }, { k: 'nil', ad: 'Nüfusa kayıtlı il', kisa: 'Nüfus ili', en: 15 }, { k: 'il', ad: 'Bağışta bulunulan yer', kisa: 'Bağış yeri', en: 15 }, { k: 'mes', ad: 'Meslek', en: 15 }];
  DP.BOYUT = BOYUT;
  DP.boyut = function (k) { return BOYUT.filter(function (b) { return b.k === k; })[0] || BOYUT[0]; };

  function Soz() { this.L = []; this.M = Object.create(null); }
  Soz.prototype.i = function (v) { v = S(v).replace(/\s+/g, ' ').trim(); if (!v) return -1; var k = fold(v); if (k in this.M) return this.M[k]; this.L.push(v); return (this.M[k] = this.L.length - 1); };

  function kume(tur, n) {
    var P = { tur: tur, n: n, bagisci: 0, yillar: [], sonTalep: null, kod: {}, ad: {}, dolu: {}, talep: new Array(n), yil: new Int16Array(n), yas: new Int16Array(n), nd: new Int8Array(n), dtl: new Int8Array(n), son: new Int8Array(n),
      sure: new Int32Array(n), red: new Int8Array(n), neden: new Int16Array(n), bag: new Int32Array(n), nedenAd: [], uyari: { teslimOnce: 0, sureEksi: 0, yasSuphe: 0 } };
    BOYUT.forEach(function (b) { P.kod[b.k] = new Int16Array(n).fill(-1); P.ad[b.k] = []; });
    P.ad.cins = DP.CINS; P.ad.yas = DP.YAS; P.ad.hturu = DP.HTUR; P.ad.don = DP.DON; P.ad.sira = DP.SIRA; P.ad.devir = DP.DEVIR;
    return P;
  }
  // öğrenim sözlüğü → sıralı gruplar (aynı düzeydeki farklı yazılar ayrı grup kalır)
  function ogrGrup(L) {
    var R = L.map(function (ad, i) { return { i: i, ad: ad, s: DP.ogrSira(ad) }; }).filter(function (x) { return x.s >= 0; }).sort(function (a, b) { return a.s - b.s || a.i - b.i; }), M = {};
    R.forEach(function (x, j) { M[x.i] = j; });
    return { ad: R.map(function (x) { return x.ad; }), M: M };
  }
  // bağışçının kaçıncı eşleşmesi: talep tarihi sırası (aynı günde dosya sırası); numarası olmayan kayıt Bilinmiyor
  function siraYaz(P, unit) {
    var M = new Map(), i;
    for (i = 0; i < P.n; i++) { var u = bk(unit(i)).replace(/[^0-9a-zçğıöşü]/g, ''); P.bag[i] = -1; if (!u) continue; var o = M.get(u); if (!o) { o = { no: M.size, L: [] }; M.set(u, o); } o.L.push(i); P.bag[i] = o.no; }
    M.forEach(function (o) {
      if (o.L.length > 1) o.L.sort(function (a, b) { var x = P.talep[a], y = P.talep[b]; return (x == null ? 1e9 : x) - (y == null ? 1e9 : y) || a - b; });
      o.L.forEach(function (x, j) { P.kod.sira[x] = j > 2 ? 2 : j; });
    });
    P.bagisci = M.size;
  }
  // talepten numune alımına gün (yalnız “Alındı”); numune tarihi talepten önce yazılmış kayıt süreye girmez, uyarı sayılır
  function sureYaz(P, i, talep, alim) {
    P.sure[i] = -1; if (P.nd[i] !== 1 || talep == null || alim == null) return;
    if (alim >= talep) P.sure[i] = alim - talep; else P.uyari.sureEksi++;
  }
  function bitir(P) {
    var ys = {}, i;
    for (i = 0; i < P.n; i++) { if (P.yil[i]) ys[P.yil[i]] = 1; if (P.talep[i] != null && (P.sonTalep == null || P.talep[i] > P.sonTalep)) P.sonTalep = P.talep[i]; }
    P.yillar = Object.keys(ys).map(Number).sort(function (a, b) { return a - b; });
    BOYUT.forEach(function (b) { var d = 0, K = P.kod[b.k]; for (var j = 0; j < P.n; j++) if (K[j] >= 0) d++; P.dolu[b.k] = d; });
    P.boyutlar = BOYUT.filter(function (b) { return P.dolu[b.k] > 0 && P.ad[b.k].length > 1; });
    return P;
  }

  /** Türkiye geneli · E: GM deposunun eşleşme bölümü */
  DP.setGM = function (E) {
    var G = root.GM, H = G.esHazirla(E), K = E.k, n = E.n, P = kume('gm', n), i, sor = G.esSorumlu(E);
    P.dosya = E.dosya; P.zaman = E.zaman; P.nedenAd = H.ned.s; P.bki = H.bki;
    P.ad.bolge = G.BOLGE.slice(0, 18).map(function (b) { return b.ad; }); P.bolge = P.kod.bolge; P.sor = new Int16Array(n).fill(-1);
    var ils = new Soz(), ilK = (E.s.il || []).map(function (v) { return ils.i(buyuk(v)); }); P.ad.il = ils.L;
    var nils = new Soz(), nilK = (E.s.nil || []).map(function (v) { return nils.i(DP.ilAd(v)); }); P.ad.nil = nils.L;
    var og = ogrGrup(E.s.ogr || []); P.ad.ogr = og.ad;
    var ms = new Soz(), msK = (E.s.mes || []).map(function (v) { return /bilinm|belirt|^null$/.test(bk(v)) ? -1 : ms.i(v); }); P.ad.mes = ms.L;
    for (i = 0; i < n; i++) {
      var t = K.talep[i], ck = K.cins[i] >= 0 ? H.cinsK[K.cins[i]] : 0, hk = K.hturu[i] >= 0 ? H.htK[K.hturu[i]] : 0;
      P.talep[i] = t; P.yil[i] = t == null ? 0 : DT.year(t);
      P.kod.cins[i] = ck - 1; P.kod.hturu[i] = hk - 1;
      var y = K.yas[i] != null ? K.yas[i] : (t != null && K.dy[i] != null ? P.yil[i] - K.dy[i] : null), yg = DP.yasGrup(y);
      if (y != null && yg < 0) P.uyari.yasSuphe++;
      P.yas[i] = yg < 0 ? -1 : y; P.kod.yas[i] = yg;
      P.kod.bolge[i] = K.bolge[i] >= 0 && K.bolge[i] < 18 ? K.bolge[i] : -1; P.sor[i] = sor[i] >= 0 && sor[i] < 18 ? sor[i] : -1;
      P.kod.devir[i] = K.devir[i] ? 1 : 0;
      P.kod.il[i] = K.il[i] >= 0 ? ilK[K.il[i]] : -1;
      if (K.nil) P.kod.nil[i] = K.nil[i] >= 0 ? nilK[K.nil[i]] : -1;
      if (K.ogr && K.ogr[i] >= 0 && og.M[K.ogr[i]] != null) P.kod.ogr[i] = og.M[K.ogr[i]];
      if (K.mes) P.kod.mes[i] = K.mes[i] >= 0 ? msK[K.mes[i]] : -1;
      if (K.don) P.kod.don[i] = DP.donGrup(K.don[i]);
      P.nd[i] = K.ndurum[i] >= 0 ? H.nd[K.ndurum[i]] : 0;
      P.dtl[i] = K.nteslim[i] != null ? 1 : 0; if (P.dtl[i] && t != null && K.nteslim[i] < t) P.uyari.teslimOnce++;
      P.son[i] = H.son[i]; P.red[i] = K.red[i] >= 0 ? H.redK[K.red[i]] : 0; P.neden[i] = H.ned.k[i];
      sureYaz(P, i, t, K.nalim[i]);
    }
    siraYaz(P, function (j) { return K.unit[j]; });
    return bitir(P);
  };

  /** Bölge · data: bölgenin eşleşme verisi ({ kayitlar }) · devrettiğimiz eşleşmeler (Devir Yapılan GVM) alınmaz: sonucu devralan bölgededir.
   *  Doğum yılı, il, öğrenim, meslek ve kan bağışı, Türkiye tablosundan gelen kayıtlarda (r.tr) vardır; bölgenin kendi Excel’inde bu sütunlar yoktur. */
  DP.setES = function (data) {
    var ES = root.ES, G = root.GM, R = (data.kayitlar || []).filter(function (r) { return !ES.eqx(r.devir, 'Devir Yapılan GVM'); }), n = R.length, P = kume('es', n), i;
    P.haric = (data.kayitlar || []).length - n; P.dosya = data.kaynak || '';
    var ned = new Soz(), ils = new Soz(), nils = new Soz(), ms = new Soz(), ogs = new Soz(), kb = ES.KBM.slice(), ogK = new Int16Array(n).fill(-1);
    P.ad.kbm = kb; var kbI = {}; kb.forEach(function (x, j) { kbI[bk(x)] = j; });
    var dol = function (v) { return ES.bos(v) ? '' : S(v).trim(); }, tarih = function (v) { return isNum(v) ? Math.floor(v) : null; };
    for (i = 0; i < n; i++) {
      var r = R[i], tr = r.tr || {}, t = tarih(r.talep), c = fold(dol(r.cins)).charAt(0), ht = fold(dol(r.tur)), nd = fold(dol(r.nDurum)), du = ES.sonuc(r), dtlT = tarih(r.dtlT), nt = tarih(r.numune);
      P.talep[i] = t; P.yil[i] = t == null ? 0 : DT.year(t);
      P.kod.cins[i] = c === 'e' ? 0 : c === 'k' ? 1 : -1;
      P.kod.hturu[i] = !ht ? -1 : ht.indexOf('turizm') >= 0 ? 2 : /di[sş]/.test(ht) ? 1 : 0;
      var kd = root.KB ? root.KB.dogYil(r) : null, dy = kd != null ? kd : isNum(tr.dy) ? tr.dy : isNum(+tr.dy) && +tr.dy > 1900 ? +tr.dy : isNum(tr.dogT) ? DT.year(tr.dogT) : null, y = dy != null && t != null ? P.yil[i] - dy : null, yg = DP.yasGrup(y);
      if (y != null && yg < 0) P.uyari.yasSuphe++;
      P.yas[i] = yg < 0 ? -1 : y; P.kod.yas[i] = yg;
      P.kod.kbm[i] = bk(r.kbm) in kbI ? kbI[bk(r.kbm)] : -1;
      P.kod.devir[i] = ES.eqx(r.devir, 'Devreden GVM') ? 1 : 0;
      P.kod.il[i] = ils.i(buyuk(tr.il)); P.kod.nil[i] = nils.i(DP.ilAd(tr.nufusIl)); P.kod.mes[i] = /bilinm|belirt|^null$/.test(bk(tr.meslek)) ? -1 : ms.i(tr.meslek);
      ogK[i] = ogs.i(tr.ogr); P.kod.don[i] = tr.donasyon == null || tr.donasyon === '' || !isNum(+tr.donasyon) ? -1 : DP.donGrup(+tr.donasyon);
      P.nd[i] = nd === fold('Alındı') ? 1 : nd === fold('Beklemede') || nd === fold('Bekliyor') ? 2 : nd === fold('Alınmadı') ? 3 : 0;
      P.dtl[i] = dtlT != null || ES.surecNo(r) === 3 ? 1 : 0; if (dtlT != null && t != null && dtlT < t) P.uyari.teslimOnce++;
      P.son[i] = du ? G.esDurumKat(du) : P.dtl[i] ? 10 : P.nd[i] === 1 ? 11 : P.nd[i] === 2 ? 12 : P.nd[i] === 3 ? 13 : 14;
      var rk = ES.redTur(r); P.red[i] = rk === 'kalici' ? 1 : rk === 'gecici' ? 2 : 0;
      P.neden[i] = ned.i(ES.nedenAd(r.neden));
      sureYaz(P, i, t, nt);
    }
    P.nedenAd = ned.L; P.ad.il = ils.L; P.ad.nil = nils.L; P.ad.mes = ms.L; P.ad.devir = ['Kendi bölgemiz', 'Devir aldığımız'];
    var og = ogrGrup(ogs.L); P.ad.ogr = og.ad; for (i = 0; i < n; i++) if (ogK[i] >= 0 && og.M[ogK[i]] != null) P.kod.ogr[i] = og.M[ogK[i]];
    siraYaz(P, function (j) { return R[j].unit; });
    return bitir(P);
  };

  /* ---------------- süzgeç ----------------
   * f: { yil: 0 | yyyy, bolge: '' | 0–17, esas: '' (bağışta bulunulan bölge) | 'sorumlu', kbm, cins, yas, hturu, kadar: gün numarası (yılın bu gününe kadar) } → kayıt sıraları */
  DP.SUZ = ['bolge', 'kbm', 'cins', 'yas', 'hturu'];
  DP.sec = function (P, f) {
    f = f || {};
    var L = [], kos = [], i, j;
    DP.SUZ.forEach(function (a) { var v = f[a]; if (v === '' || v == null) return; kos.push([a === 'bolge' && f.esas === 'sorumlu' && P.sor ? P.sor : P.kod[a], +v]); });
    for (i = 0; i < P.n; i++) {
      if (f.yil && P.yil[i] !== +f.yil) continue;
      if (f.ay && !(P.talep[i] != null && DT.parts(P.talep[i]).m === +f.ay)) continue;   // talep ayı (1.0.114); yıl seçilmezse bütün yılların o ayı
      if (f.kadar != null && !(P.talep[i] != null && P.talep[i] <= f.kadar)) continue;
      for (j = 0; j < kos.length; j++) if (kos[j][0][i] !== kos[j][1]) break;
      if (j === kos.length) L.push(i);
    }
    return L;
  };
  /** önceki yılın karşılaştırması: seçili yıl sürüyorsa önceki yılın aynı gününe kadar · { L, yil, kismi } ya da null */
  DP.onceki = function (P, f) {
    if (!f || !f.yil) return null;
    var y = +f.yil, son = P.yillar[P.yillar.length - 1], o = Object.assign({}, f, { yil: y - 1 }), kismi = false;
    if (P.yillar.indexOf(y - 1) < 0) return null;
    if (y === son && P.sonTalep != null) { var p = DT.parts(P.sonTalep); if (p.y === y && !(p.m === 12 && p.d >= 28)) { o.kadar = DT.serial(y - 1, p.m, p.d); kismi = true; } }
    return { L: DP.sec(P, o), yil: y - 1, kismi: kismi };
  };

  /* ---------------- ölçüler ---------------- */
  function bos() { return { n: 0, al: 0, bek: 0, yok: 0, ndBos: 0, dtl: 0, nakil: 0, rez: 0, ser: 0, vaz: 0, inak: 0, dig: 0, acik: 0, kal: 0, gec: 0, sT: 0, sN: 0, yT: 0, yN: 0, e: 0, k: 0, bag: null }; }
  function isle(m, P, i) {
    var nd = P.nd[i], s = P.son[i];
    m.n++;
    if (nd === 1) m.al++; else if (nd === 2) m.bek++; else if (nd === 3) m.yok++; else m.ndBos++;
    if (P.dtl[i]) m.dtl++;
    if (s === 0) m.nakil++; else if (s === 1) m.rez++; else if (s === 2) m.ser++; else if (s === 3) m.vaz++; else if (s === 5) m.inak++; else if (s < 10) m.dig++; else m.acik++;
    if (P.red[i] === 1) m.kal++; else if (P.red[i] === 2) m.gec++;
    if (P.sure[i] >= 0) { m.sT += P.sure[i]; m.sN++; }
    if (P.yas[i] >= 0) { m.yT += P.yas[i]; m.yN++; }
    if (P.kod.cins[i] === 0) m.e++; else if (P.kod.cins[i] === 1) m.k++;
    if (P.bag[i] >= 0) (m.bag || (m.bag = new Set())).add(P.bag[i]);
  }
  function kapat(m) {
    m.bagisci = m.bag ? m.bag.size : 0; m.bag = null;
    m.sure = m.sN ? m.sT / m.sN : null; m.yas = m.yN ? m.yT / m.yN : null; m.kadin = oran(m.k, m.e + m.k);
    return m;
  }
  DP.olc = function (P, L) { var m = bos(); for (var q = 0; q < L.length; q++) isle(m, P, L[q]); return kapat(m); };
  /** k: anahtar · ad · al(m): değer · pay(m): oranın payı (oran ölçülerinde) · f: 'pct' | 'dec1' · yon: 1 yüksek iyi, -1 düşük iyi, 0 yorumsuz */
  DP.OLCU = [
    { k: 'numune', ad: 'Numune alma oranı', kisa: 'Numune', f: 'pct', yon: 1, pay: function (m) { return m.al; } },
    { k: 'dtl', ad: 'DTL’ye teslim oranı', kisa: 'DTL teslim', f: 'pct', yon: 1, pay: function (m) { return m.dtl; } },
    { k: 'nakil', ad: 'Nakil oranı', kisa: 'Nakil', f: 'pct', yon: 1, pay: function (m) { return m.nakil; } },
    { k: 'vaz', ad: 'Vazgeçme oranı', kisa: 'Vazgeçme', f: 'pct', yon: -1, pay: function (m) { return m.vaz; } },
    { k: 'inak', ad: 'İnaktivasyon oranı', kisa: 'İnaktivasyon', f: 'pct', yon: -1, pay: function (m) { return m.inak; } },
    { k: 'acik', ad: 'Sonucu girilmemiş oranı', kisa: 'Sonuç yok', f: 'pct', yon: 0, pay: function (m) { return m.acik; } },
    { k: 'sure', ad: 'Numune alım süresi (gün)', kisa: 'Süre (gün)', f: 'dec1', yon: -1, al: function (m) { return m.sN >= DP.AZ ? m.sure : null; } }];
  DP.OLCU.forEach(function (o) { if (o.pay) o.al = function (m) { return m.n >= DP.AZ ? o.pay(m) / m.n : null; }; });
  DP.olcu = function (k) { return DP.OLCU.filter(function (o) { return o.k === k; })[0] || DP.OLCU[0]; };
  /** oranın %95 güven aralığı (Wilson) → [alt, üst] */
  DP.aralik = function (x, n) {
    if (!n) return null;
    var z = 1.959964, p = x / n, d = 1 + z * z / n, o = (p + z * z / (2 * n)) / d, y = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d;
    return [Math.max(0, o - y), Math.min(1, o + y)];
  };
  /** iki oranın farkı (birleşik oranla z) */
  DP.z = function (x1, n1, x2, n2) { if (!n1 || !n2) return 0; var p = (x1 + x2) / (n1 + n2), s = Math.sqrt(p * (1 - p) * (1 / n1 + 1 / n2)); return s ? (x1 / n1 - x2 / n2) / s : 0; };

  /** kırılım: seçili kayıtların boyuta göre grupları · { boyut, L: [{ i, ad, m }], bilinmiyor: m | null, top: m, bilinen } · çok gruplu boyutta (il, meslek) ilk N ve “Diğer” */
  DP.kirilim = function (P, L, k, esas) {
    var b = DP.boyut(k), K = k === 'bolge' && esas === 'sorumlu' && P.sor ? P.sor : P.kod[k], A = P.ad[k], M = A.map(bos), Y = bos(), T = bos(), q, i;
    for (q = 0; q < L.length; q++) { i = L[q]; isle(K[i] >= 0 ? M[K[i]] : Y, P, i); isle(T, P, i); }
    var R = M.map(function (m, j) { return { i: j, ad: A[j], m: m }; }).filter(function (r) { return r.m.n; });
    if (!b.sabit) R.sort(function (x, y) { return y.m.n - x.m.n || x.i - y.i; });
    if (b.en && R.length > b.en + 1) {
      var D = bos(), kalan = {}; R.slice(b.en).forEach(function (r) { kalan[r.i] = 1; });
      for (q = 0; q < L.length; q++) { i = L[q]; if (K[i] >= 0 && kalan[K[i]]) isle(D, P, i); }
      R = R.slice(0, b.en).concat([{ i: -2, ad: 'Diğer (' + Object.keys(kalan).length + ')', m: D, diger: 1 }]);
    }
    R.forEach(function (r) { kapat(r.m); }); kapat(Y); kapat(T);
    return { boyut: b, L: R, bilinmiyor: Y.n ? Y : null, top: T, bilinen: T.n - Y.n };
  };

  /** yıllar: [{ yil, m, ortanca }] · seçili kayıtlardan (yıl süzgeci uygulanmamış liste verilir) */
  DP.yillik = function (P, L) {
    var M = {}, SR = {}, q, i;
    for (q = 0; q < L.length; q++) { i = L[q]; var y = P.yil[i]; if (!y) continue; isle(M[y] || (M[y] = bos()), P, i); if (P.sure[i] >= 0) (SR[y] || (SR[y] = [])).push(P.sure[i]); }
    return P.yillar.filter(function (y) { return M[y]; }).map(function (y) {
      var s = (SR[y] || []).sort(function (a, b) { return a - b; });
      return { yil: y, m: kapat(M[y]), ortanca: s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : null };
    });
  };
  /** boyutun gruplarında ölçünün yıllara göre gidişi · { yil: [..], L: [{ ad, v: [değer | null], n: [..] }] } · en çok `en` grup (en kalabalıklar, dosyadaki sırayla) */
  DP.boyutYil = function (P, L, k, o, en, esas) {
    var K = k === 'bolge' && esas === 'sorumlu' && P.sor ? P.sor : P.kod[k], A = P.ad[k], Y = P.yillar, yi = {}, M = {}, N = {}, q, i;
    Y.forEach(function (y, j) { yi[y] = j; });
    for (q = 0; q < L.length; q++) { i = L[q]; if (K[i] < 0 || !P.yil[i]) continue; var g = M[K[i]] || (M[K[i]] = Y.map(bos)); isle(g[yi[P.yil[i]]], P, i); N[K[i]] = (N[K[i]] || 0) + 1; }
    var G = Object.keys(N).map(Number).sort(function (a, b) { return N[b] - N[a] || a - b; }).slice(0, en || 5);
    if (DP.boyut(k).sabit) G.sort(function (a, b) { return a - b; });
    var bas = 0; while (bas < Y.length - 1 && G.every(function (g) { return M[g][bas].n < DP.AZ; })) bas++;   // başta verisi olmayan yıllar atlanır
    return { yil: Y.slice(bas), L: G.map(function (g) { return { i: g, ad: A[g], v: M[g].slice(bas).map(function (m) { return o.al(kapat(m)); }), n: M[g].slice(bas).map(function (m) { return m.n; }) }; }) };
  };

  /** yaş × cinsiyet: [{ ad, e, k }] */
  DP.piramit = function (P, L) {
    var R = DP.YAS.map(function (a) { return { ad: a, e: 0, k: 0 }; });
    for (var q = 0; q < L.length; q++) { var y = P.kod.yas[L[q]], c = P.kod.cins[L[q]]; if (y >= 0) { if (c === 0) R[y].e++; else if (c === 1) R[y].k++; } }
    return R;
  };
  DP.ortancaYas = function (P, L) { var A = []; for (var q = 0; q < L.length; q++) if (P.yas[L[q]] >= 0) A.push(P.yas[L[q]]); A.sort(function (a, b) { return a - b; }); return A.length ? (A[(A.length - 1) >> 1] + A[A.length >> 1]) / 2 : null; };

  /* ---------------- nedenler (Excel’deki Vazgeçme ve Sistem İnak. sayfaları) ----------------
   * tur: 'vaz' (Vazgeçme) · 'inak' (Sistem İnaktivasyonu). Excel’in özet sayfalarıyla fark: DP.bkiSay (vazgeçmede sayılan “Bağışçı Kaynaklı
   * İnaktivasyon”), DP.tibSay (inaktivasyonda sayılan, bağışçı kaynaklı yazılmış Tıbbi Red)
   * → { n, L: [{ ad, n, e, k, yas: [5], kal, gec, girilmemis }] } · nedeni yazılmamış kayıt “Neden girilmemiş” satırında (Excel’de “Seçiniz”) */
  DP.NEDEN_TUR = { vaz: { ad: 'Vazgeçme', s: { 3: 1 } }, inak: { ad: 'Sistem inaktivasyonu', s: { 5: 1 } } };
  var farkSay = function (P, L, k) { var n = 0; if (P.bki) for (var q = 0; q < L.length; q++) if (P.bki[L[q]] === k) n++; return n; };
  DP.bkiSay = function (P, L) { return farkSay(P, L, 1); }; DP.tibSay = function (P, L) { return farkSay(P, L, 2); };
  DP.nedenler = function (P, L, tur) {
    var Z = DP.NEDEN_TUR[tur].s, M = {}, n = 0;
    for (var q = 0; q < L.length; q++) {
      var i = L[q]; if (!Z[P.son[i]]) continue;
      n++; var a = P.neden[i], o = M[a] || (M[a] = { ad: a < 0 ? 'Neden girilmemiş' : P.nedenAd[a], n: 0, e: 0, k: 0, yas: [0, 0, 0, 0, 0], kal: 0, gec: 0, girilmemis: a < 0 });
      o.n++; if (P.kod.cins[i] === 0) o.e++; else if (P.kod.cins[i] === 1) o.k++;
      if (P.kod.yas[i] >= 0) o.yas[P.kod.yas[i]]++;
      if (P.red[i] === 1) o.kal++; else if (P.red[i] === 2) o.gec++;
    }
    return { n: n, L: Object.keys(M).map(function (k) { return M[k]; }).sort(function (x, y) { return (x.girilmemis ? 1 : 0) - (y.girilmemis ? 1 : 0) || y.n - x.n; }) };
  };
  /** Excel’deki Eşleşme ve BEKLEYENLER sayfaları: bölge (bölge uygulamasında bağlı merkez) × hasta türü ve numune durumu
   *  → { boyut, L: [{ ad, n, h: [TC, yurt dışı, sağlık turizmi], hBos, al, yok, bek, ndBos }], top } · bölge / merkez adına göre sıralı */
  DP.tablo = function (P, L, esas) {
    var k = P.tur === 'gm' ? 'bolge' : 'kbm', K = k === 'bolge' && esas === 'sorumlu' && P.sor ? P.sor : P.kod[k], A = P.ad[k], ye = function (ad) { return { ad: ad, n: 0, h: [0, 0, 0], hBos: 0, al: 0, yok: 0, bek: 0, ndBos: 0 }; }, M = A.map(ye), Y = ye('Girilmemiş'), T = ye('Toplam');
    for (var q = 0; q < L.length; q++) {
      var i = L[q];
      [K[i] >= 0 ? M[K[i]] : Y, T].forEach(function (o) { var h = P.kod.hturu[i], nd = P.nd[i]; o.n++; if (h >= 0) o.h[h]++; else o.hBos++; if (nd === 1) o.al++; else if (nd === 2) o.bek++; else if (nd === 3) o.yok++; else o.ndBos++; });
    }
    return { boyut: DP.boyut(k), L: M.filter(function (o) { return o.n; }).sort(function (a, b) { return a.ad.localeCompare(b.ad, 'tr'); }).concat(Y.n ? [Y] : []), top: T };
  };

  /* ---------------- öne çıkanlar ----------------
   * Yalnız yeterince kalabalık gruplar (DP.BULGU_AZ) ve rastlantıyla açıklanamayacak farklar (DP.Z) yazılır. İlişki gösterir, sebep göstermez.
   * → [{ k: 'iyi' | 'kotu' | 'bilgi', baslik, metin, boyut, olcu }] */
  DP.pct = function (v) { return v == null ? '–' : (v * 100).toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%'; };
  DP.grupAd = function (P, k, ad) { return k === 'yas' ? ad + ' yaş' : k === 'don' ? (ad === 'Hiç yok' ? 'kan bağışı olmayanlar' : ad + ' kan bağışı') : k === 'hturu' ? 'hastası ' + (ad === 'T.C. vatandaşı' ? 'T.C. vatandaşı olanlar' : ad === 'Yurt dışı' ? 'yurt dışında olanlar' : 'sağlık turizmiyle gelenler') : k === 'sira' ? S(ad).toLocaleLowerCase('tr-TR') : ad; };
  DP.bulgular = function (P, L, f, LY, esas) {
    var out = [], pc = DP.pct, sayi = function (v) { return v.toLocaleString('tr-TR'); }, T = DP.olc(P, L);
    if (T.n < DP.BULGU_AZ) return out;
    // 1. zaman: seçili yıl önceki yılla; yıl seçilmemişse son tamamlanmış yıl, ondan önceki üç yılın toplamıyla
    var on = DP.onceki(P, f), a = null, b = null, adA = '', adB = '';
    if (on) { a = DP.olc(P, on.L); b = T; adA = on.yil + (on.kismi ? ' (aynı güne kadar)' : ''); adB = String(f.yil); }
    else if (!(f && f.yil)) {
      var Y = DP.yillik(P, LY || L), p = P.sonTalep != null ? DT.parts(P.sonTalep) : null;
      if (Y.length && p && Y[Y.length - 1].yil === p.y && p.m !== 12) Y.pop();   // aralık ayına ulaşmamış yıl bu karşılaştırmaya girmez
      Y = Y.filter(function (r) { return r.m.n >= DP.BULGU_AZ; });
      if (Y.length > 1) {
        var sonY = Y[Y.length - 1], O = Y.slice(Math.max(0, Y.length - 4), Y.length - 1), oy = {}; O.forEach(function (r) { oy[r.yil] = 1; });
        b = sonY.m; adB = String(sonY.yil); a = DP.olc(P, (LY || L).filter(function (i) { return oy[P.yil[i]]; })); adA = O.length > 1 ? O[0].yil + '–' + O[O.length - 1].yil : String(O[0].yil);
      }
    }
    if (a && b && a.n >= DP.BULGU_AZ && b.n >= DP.BULGU_AZ) ['numune', 'vaz', 'inak'].forEach(function (k) {
      var o = DP.olcu(k), x = o.pay(a) / a.n, y = o.pay(b) / b.n;
      if (Math.abs(DP.z(o.pay(b), b.n, o.pay(a), a.n)) < DP.Z || Math.abs(y - x) < 0.01) return;
      out.push({ k: (y > x) === (o.yon > 0) ? 'iyi' : 'kotu', baslik: o.ad + (y > x ? ' yükseldi: ' : ' düştü: ') + pc(x) + ' → ' + pc(y), metin: adA + ' eşleşmelerinden ' + adB + ' eşleşmelerine.', sayfa: 'egilim', olcu: k, tip: 'zaman' });
    });
    // 2. gruplar: ölçüde öbürlerinden en çok ayrılan grup
    [['vaz', 2], ['numune', 1]].forEach(function (z) {
      var o = DP.olcu(z[0]), A = [];
      ['yas', 'cins', 'ogr', 'don', 'hturu', 'sira'].forEach(function (k) {
        if (P.dolu[k] < P.n * 0.5) return;
        var R = DP.kirilim(P, L, k, esas), bx = 0, bn = 0, en = null;
        R.L.forEach(function (r) { bx += o.pay(r.m); bn += r.m.n; });
        R.L.forEach(function (r) {
          var n1 = r.m.n, x1 = o.pay(r.m), n2 = bn - n1, x2 = bx - x1; if (n1 < DP.BULGU_AZ || n2 < DP.BULGU_AZ) return;
          var d = x1 / n1 - x2 / n2; if (Math.abs(DP.z(x1, n1, x2, n2)) < DP.Z || Math.abs(d) < 0.015) return;
          if (!en || Math.abs(d) > Math.abs(en.d)) en = { d: d, r: r, x: x1 / n1, y: x2 / n2, n: n1 };
        });
        if (en) A.push({ k: k, en: en });
      });
      A.sort(function (x, y) { return Math.abs(y.en.d) - Math.abs(x.en.d); }).slice(0, z[1]).forEach(function (s) {
        var e = s.en, yuk = e.d > 0;
        out.push({ k: yuk === (o.yon > 0) ? 'iyi' : 'kotu', baslik: o.ad + (yuk ? ' daha yüksek: ' : ' daha düşük: ') + DP.grupAd(P, s.k, e.r.ad), metin: pc(e.x) + ' · öbür gruplarda ' + pc(e.y) + ' · ' + sayi(e.n) + ' eşleşme (' + DP.boyut(s.k).ad.toLocaleLowerCase('tr-TR') + ').', sayfa: 'kirilim', boyut: s.k, olcu: o.k, tip: 'grup' });
      });
    });
    // 3. bölgeler arası açıklık (Türkiye geneli, bölge seçilmemişken)
    if (P.tur === 'gm' && (f == null || f.bolge == null || f.bolge === '')) {
      var o3 = DP.olcu('vaz'), B = DP.kirilim(P, L, 'bolge', esas).L.filter(function (r) { return r.m.n >= DP.BULGU_AZ; }).sort(function (x, y) { return o3.pay(x.m) / x.m.n - o3.pay(y.m) / y.m.n; });
      if (B.length > 3) { var c1 = B[0], c2 = B[B.length - 1]; if (Math.abs(DP.z(o3.pay(c2.m), c2.m.n, o3.pay(c1.m), c1.m.n)) >= DP.Z)
        out.push({ k: 'bilgi', baslik: 'Vazgeçme oranı bölgeye göre değişiyor: ' + pc(o3.pay(c1.m) / c1.m.n) + ' – ' + pc(o3.pay(c2.m) / c2.m.n), metin: 'En düşük ' + c1.ad + ', en yüksek ' + c2.ad + '.', sayfa: 'kirilim', boyut: 'bolge', olcu: 'vaz', tip: 'bolge' }); }
    }
    // 4. nakil oranının okunuşu: sonucu girilmemiş kayıt çoksa nakil olduğundan düşük görünür
    if (T.acik / T.n >= 0.2) out.push({ k: 'bilgi', baslik: 'Sonucu girilmemiş eşleşme payı: ' + pc(T.acik / T.n), metin: 'Nakil oranı yalnız durumu “Nakil” yazılmış kayıtlardan hesaplanır; gerçek oran bundan yüksek olabilir.', sayfa: 'egilim', olcu: 'acik', tip: 'veri' });
    return out;
  };

  /* ---------------- süzgecin yazısı ---------------- */
  DP.suzYazi = function (P, f) {
    var o = [f && f.ay ? DT.AYLAR[+f.ay - 1] + (f.yil ? ' ' + f.yil : ' (tüm yıllar)') : f && f.yil ? f.yil + ' yılı' : 'Tüm yıllar'];
    DP.SUZ.forEach(function (a) { var v = f && f[a]; if (v === '' || v == null) return; o.push(a === 'yas' ? P.ad.yas[+v] + ' yaş' : S(P.ad[a][+v])); });
    if (P.tur === 'gm' && f && f.esas === 'sorumlu') o.push('sorumlu bölgeye göre');
    return o.join(' · ');
  };

  /* ---------------- rapor modeli (PDF ve Excel: RP.toPdf, RP.toXlsx) ---------------- */
  DP.rapor = function (P, f, today, o) {
    o = o || {};
    var esas = f && f.esas, L = DP.sec(P, f), fY = Object.assign({}, f, { yil: 0 }), LY = DP.sec(P, fY), T = DP.olc(P, L), on = DP.onceki(P, f), O = on ? DP.olc(P, on.L) : null, B = [];
    var C = ['#2563EB', '#0D9488', '#A21CAF', '#C2410C'], col = function (t, ft) { return { t: t, f: ft || 'txt' }; }, H = function (t, s2) { return { type: 'h', text: t, sub: s2 }; };
    var kp = function (k, c) { var z = DP.olcu(k); return { v: z.al(T), f: z.f, l: z.ad, c: c, p: O ? z.al(O) : undefined }; };
    B.push({ type: 'kpis', items: [{ v: T.n, f: 'int', l: 'Eşleşme', c: C[0], p: O ? O.n : undefined }, { v: T.bagisci, f: 'int', l: 'Farklı bağışçı', c: C[1], p: O ? O.bagisci : undefined }, { v: T.yas, f: 'dec1', l: 'Ortalama yaş', c: C[2] }, { v: T.kadin, f: 'pct', l: 'Kadın bağışçı payı', c: C[2] },
      kp('numune', C[1]), kp('dtl', C[2]), kp('nakil', '#15803d'), kp('vaz', C[3])] });
    var Bu = DP.bulgular(P, L, f, LY, esas);
    B.push({ type: 'bulgular', title: 'Öne çıkanlar', items: Bu.length ? Bu.map(function (b) { return { t: b.baslik + '. ' + b.metin, k: b.k === 'kotu' ? 'uyari' : b.k === 'iyi' ? 'iyi' : 'bilgi' }; }) : [{ t: 'Bu seçimde rastlantıdan ayırt edilebilen fark yok.', k: 'bilgi' }] });
    B.push({ type: 'huni', title: 'Eşleşmeden nakle', f: 'int', rows: [['Eşleşme', T.n], ['Numune alındı', T.al], ['DTL’ye teslim edildi', T.dtl], ['Nakil (durumu yazılmış)', T.nakil]] });
    // kırılımlar
    var RC = [col('Grup'), col('Eşleşme', 'int'), col('Pay', 'pct'), col('Bağışçı', 'int'), col('Numune %', 'pct'), col('DTL %', 'pct'), col('Nakil %', 'pct'), col('Vazgeçme %', 'pct'), col('İnaktivasyon %', 'pct'), col('Süre (gün)', 'dec1')];
    var sat = function (ad, m, top) { return [ad, m.n, oran(m.n, top), m.bagisci].concat(['numune', 'dtl', 'nakil', 'vaz', 'inak', 'sure'].map(function (k) { return DP.olcu(k).al(m); })); }, duz = [];
    B.push({ type: 'break' }, H('Profil kırılımları', 'oranların paydası grubun eşleşmeleridir · ' + DP.AZ + ' kayıttan az grupta oran yazılmaz'));
    P.boyutlar.forEach(function (b) {
      var R = DP.kirilim(P, L, b.k, esas), rows = R.L.map(function (r) { return sat(o.ad ? o.ad(r.ad) : r.ad, r.m, R.top.n); });
      if (R.bilinmiyor) rows.push(sat('Bilinmiyor', R.bilinmiyor, R.top.n));
      B.push({ type: 'table', title: b.ad, cols: RC, rows: rows, tot: sat('Toplam', R.top, R.top.n), xlsx: false });
      R.L.concat(R.bilinmiyor ? [{ ad: 'Bilinmiyor', m: R.bilinmiyor }] : []).forEach(function (r) {
        var va = DP.aralik(r.m.vaz, r.m.n), na = DP.aralik(r.m.al, r.m.n);
        duz.push([b.ad, o.ad ? o.ad(r.ad) : r.ad, r.m.n, oran(r.m.n, R.top.n), r.m.bagisci, r.m.al, r.m.dtl, r.m.nakil, r.m.vaz, r.m.inak, r.m.acik].concat(['numune', 'dtl', 'nakil', 'vaz', 'inak', 'acik'].map(function (k) { return DP.olcu(k).al(r.m); }), [na[0], na[1], va[0], va[1], DP.olcu('sure').al(r.m)]));
      });
    });
    B.push({ type: 'table', sheet: 'Kırılımlar', pdf: false, cols: [col('Boyut'), col('Grup'), col('Eşleşme', 'int'), col('Pay', 'pct'), col('Farklı bağışçı', 'int'), col('Numune alındı', 'int'), col('DTL teslim', 'int'), col('Nakil', 'int'), col('Vazgeçme', 'int'), col('İnaktivasyon', 'int'), col('Sonuç girilmemiş', 'int'),
      col('Numune %', 'pct'), col('DTL %', 'pct'), col('Nakil %', 'pct'), col('Vazgeçme %', 'pct'), col('İnaktivasyon %', 'pct'), col('Sonuç girilmemiş %', 'pct'), col('Numune % alt (%95)', 'pct'), col('Numune % üst (%95)', 'pct'), col('Vazgeçme % alt (%95)', 'pct'), col('Vazgeçme % üst (%95)', 'pct'), col('Numune süresi (gün)', 'dec1')], rows: duz });
    // eğilim
    var Y = DP.yillik(P, LY), yc = [col('Yıl'), col('Eşleşme', 'int'), col('Bağışçı', 'int'), col('Ort. yaş', 'dec1'), col('Kadın %', 'pct'), col('Numune %', 'pct'), col('DTL %', 'pct'), col('Nakil %', 'pct'), col('Vazgeçme %', 'pct'), col('İnaktivasyon %', 'pct'), col('Sonuç yok %', 'pct'), col('Ort. süre (gün)', 'dec1'), col('Ortanca süre', 'dec1')];
    var yr = Y.map(function (r) { return [String(r.yil), r.m.n, r.m.bagisci, r.m.yas, r.m.kadin].concat(['numune', 'dtl', 'nakil', 'vaz', 'inak', 'acik'].map(function (k) { return DP.olcu(k).al(r.m); }), [r.m.sure, r.ortanca]); });
    B.push({ type: 'break' }, H('Yıllara göre eğilim', 'talep yılına göre' + (f && f.yil ? ' · yıl süzgecinden bağımsız' : '')));
    B.push({ type: 'bars', labels: Y.map(function (r) { return String(r.yil); }), f: 'int', xlsx: false, series: [{ name: 'Eşleşme', color: C[0], values: Y.map(function (r) { return r.m.n; }) }] });
    if (Y.length > 1) B.push({ type: 'line', title: 'Oranların yıllara göre gidişi', labels: Y.map(function (r) { return String(r.yil); }), f: 'pct', xlsx: false, series: [['numune', C[0]], ['vaz', C[3]], ['inak', C[2]], ['acik', '#94A3B8']].map(function (z) { var q = DP.olcu(z[0]); return { name: q.kisa, color: z[1], values: Y.map(function (r) { return q.al(r.m); }) }; }) });
    B.push({ type: 'table', sheet: 'Yıllar', cols: yc, rows: yr, note: 'Son yılların nakil oranı, sonucu girilmemiş kayıtlar nedeniyle düşük görünür; “Sonuç yok %” sütunuyla birlikte okuyun.' });
    // nedenler ve Excel’deki özet sayfalar
    B.push({ type: 'break' }, H('Vazgeçme ve inaktivasyon nedenleri'));
    ['vaz', 'inak'].forEach(function (t) {
      var N = DP.nedenler(P, L, t); if (!N.n) return;
      B.push({ type: 'table', title: DP.NEDEN_TUR[t].ad + ' nedenleri', sheet: { vaz: 'Vazgeçme', inak: 'Sistem İnaktivasyonu' }[t], note: t === 'vaz' && DP.bkiSay(P, L) ? 'Tabloda “Bağışçı Kaynaklı İnaktivasyon” yazan ' + DP.bkiSay(P, L).toLocaleString('tr-TR') + ' kayıt da buradadır; Excel’in Vazgeçme sayfası bunları saymaz.' :
          t === 'inak' && DP.tibSay(P, L) ? 'Tabloda bağışçı kaynaklı yazılmış ama nedeni Tıbbi Red olan ' + DP.tibSay(P, L).toLocaleString('tr-TR') + ' kayıt da buradadır; Excel’in Sistem İnak. sayfası bunları saymaz.' : undefined, cols: [col('Neden'), col('Eşleşme', 'int'), col('Pay', 'pct'), col('Erkek', 'intz'), col('Kadın', 'intz'), col('Kalıcı red', 'intz'), col('Geçici red', 'intz')],
        rows: N.L.map(function (r) { return [r.ad, r.n, oran(r.n, N.n), r.e, r.k, r.kal, r.gec]; }), tot: ['Toplam', N.n, 1].concat(['e', 'k', 'kal', 'gec'].map(function (a) { return N.L.reduce(function (t2, r) { return t2 + r[a]; }, 0); })) });
    });
    var E = DP.tablo(P, L, esas), ts = function (r) { return [r.ad, r.n].concat(r.h, [r.al, r.yok, r.bek, r.ndBos]); };
    B.push({ type: 'break' }, H('Eşleşme ve numune durumu', E.boyut.ad.toLocaleLowerCase('tr-TR') + ' bazında' + (P.tur === 'gm' ? ' · Excel’deki Eşleşme ve BEKLEYENLER sayfaları' : '')));
    B.push({ type: 'table', sheet: 'Eşleşme', cols: [col(P.tur === 'gm' ? 'Bölge' : 'Merkez'), col('Eşleşme', 'int'), col('T.C. vatandaşı', 'intz'), col('Yurt dışı', 'intz'), col('Sağlık turizmi', 'intz'), col('Numune alındı', 'intz'), col('Alınmadı', 'intz'), col('Bekliyor', 'intz'), col('Girilmemiş', 'intz')], rows: E.L.map(ts), tot: ts(E.top) });
    var yazi = DP.suzYazi(P, f), m = { tur: 'profil', title: 'Donör Profili Raporu', kurum: o.kurum, kurumKisa: o.kurumKisa, period: yazi, landscape: true, gizlilik: false, ozet: 'Eşleşen bağışçıların profili, eşleşmeden nakle geçiş ve eğilimler', blocks: B, raporTarihi: DT.fmt(today), aralik: T.n.toLocaleString('tr-TR') + ' eşleşme, ' + T.bagisci.toLocaleString('tr-TR') + ' farklı bağışçı',
      notlar: ['Kaynak: ' + (o.kaynak || P.dosya || 'eşleşme kayıtları'), 'Kişisel bilgi içermez.', 'Gruplar arasındaki farklar ilişkiyi gösterir, sebebi göstermez.'], onceki: on ? on.yil + (on.kismi ? ' (aynı güne kadar)' : '') : null,
      footer: 'Donör Takip · Donör Profili · ' + DT.fmt(today), dosya: 'Donor_Profili_' + (f && f.yil ? f.yil : 'tum_yillar') + (f && f.ay ? '-' + (+f.ay < 10 ? '0' : '') + +f.ay : '') + '_' + DT.iso(today) };
    m.info = [yazi + '  ·  Rapor tarihi: ' + m.raporTarihi].concat(m.notlar);
    var no = 0; B.forEach(function (b) { if (b.type === 'h') b.no = ++no; });
    return m;
  };

  root.DP = DP;
})(typeof window !== 'undefined' ? window : globalThis);
