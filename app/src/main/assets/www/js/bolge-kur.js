/* Donör Takip – Bölge kurulumu (BK, 1.0.107): Türkiye tablolarından bölge verisi.
 * Tek model: 18 bölge kan merkezinin hepsi aynı işleyişle çalışır (Eşleşme, Mihmandarlık, Mali İşler, Donör Kayıt ve Arşiv). Koordinasyon’un
 * üç Türkiye tablosu (KT: eşleşme · mihmandarlık · mali işler) bölgelere ayrılır ve her bölgenin verisi bölge uygulamasının biçimine çevrilir:
 *   eşleşme kayıtları          → bölgenin eşleşme tablosu (ES kayıtları). Devir bölgenin gözünden yazılır: başka bölgeden gelen “Devreden GVM”,
 *                                başka bölgeye verilen “Devir Yapılan GVM” (numune durumu “Devir”; sonucu izleyen bölgenindir).
 *   mihmandarlık iş emirleri   → donör süreç kayıtları (Donör Kayıt): sağlık kontrolü, G-CSF, toplama, nakil merkezi, taşıyan; iptal / red /
 *                                erteleme / vazgeçme Açıklama’ya bölgedeki sözcüklerle yazılır (durma tarihiyle).
 *   bağışçı giderleri          → harcama satırları (tür, kategori, kalem; donörüne bağlanır).
 *   LİSTE sayfasındaki personel → bölgenin personel listesi ve “diğer bölge personeli”; toplama merkezleri → hastane listesi;
 *   bağlı KBM / BKM’ler        → merkez ayarı.
 * Çıktı “bölge paketi”dir (BK.kur → BK.metin): yedekle aynı bütünlük özetini taşır (kayıt sayısı + SHA-256). Bölge cihazında paket önce
 * önizlenir (BK.plan), onaylanınca yalnız eksikler eklenir (BK.uygula): cihazdaki kayıt silinmez, dolu alan değişmez.
 * T.C. Kimlik No tabloya hiç okunmadığı için pakete de girmez. Paket ad soyad, hasta kodu ve not içerir: yalnız o bölgeye gönderilir.
 * Saf işlevler; arayüz app.js’tedir. Testler: tests/bolge-kur.test.js (uydurma tablolar).
 */
(function (root) {
  'use strict';
  var DT = root.DT, BK = {};
  var S = function (v) { return v == null ? '' : String(v); };
  var fold = function (s) { return DT.fold(S(s)); };
  var bk = function (s) { return fold(s).replace(/\s+/g, ' ').trim(); };
  var yaz = function (v) { return S(v).replace(/\s+/g, ' ').trim(); };
  var up = function (v) { return yaz(v).toLocaleUpperCase('tr-TR'); };
  var isNum = function (v) { return typeof v === 'number' && isFinite(v); };
  var gun = function (v) { return isNum(v) && v > 20000 && v < 80000 ? Math.floor(v) : null; };
  var adK = function (v) { return DT.adAnahtar(v); };
  var kopya = function (o) { return JSON.parse(JSON.stringify(o)); };

  BK.TUR = 'donortakip-bolge-kurulum';
  BK.SURUM = 1;
  /** bölge sırası (DT.MERKEZLER = GM.BOLGE sırası) → { i, gvm, ad, kod, il } */
  BK.bolge = function (b) { var r = DT.MERKEZLER[b]; return r ? { i: b, gvm: r[0], ad: r[1], kod: r[2], il: r[3] } : null; };
  BK.bolgeBul = function (v) { for (var i = 0; i < DT.MERKEZLER.length; i++) if (DT.eqi(DT.MERKEZLER[i][2], v) || DT.eqi(DT.MERKEZLER[i][0], v)) return BK.bolge(i); return null; };
  // “kurulum paketi”: bölgelerin Genel Müdürlüğe gönderdiği isimsiz merkez paketiyle (DT_Merkez_KOD.json) karışmasın
  BK.dosyaAdi = function (kod, today) { return 'DonorTakip_Kurulum_' + kod + '_' + DT.iso(today) + '.json'; };

  var listeden = function (v, L) { var t = yaz(v); if (!t) return ''; for (var i = 0; i < L.length; i++) if (bk(L[i]) === bk(t)) return L[i]; return t; };
  // “Ankara BKM” ile “Ankara KBM” aynı merkezdir: bölgenin kendi listesindeki yazılışı kullanılır
  var kbmKok = function (v) { return bk(v).replace(/\s+(bkm|kbm|bölge kan merkezi|kan bağışı merkezi)$/, ''); };
  var kbmEsle = function (v, L) { var t = yaz(v), k = kbmKok(t); if (!t) return ''; for (var i = 0; i < L.length; i++) if (kbmKok(L[i]) === k) return L[i]; return t; };

  /* ================= 1. EŞLEŞME ================= */
  /** bölgenin kayıtlarında geçen bağlı merkezler: [[ad, sayı]] (çoktan aza) */
  BK.kbmSay = function (T, b) {
    var K = root.KT, G = root.GM, cB = K.C(T, 'bolge'), cK = K.C(T, 'kbm'), say = {}, ad = {};
    if (cB < 0 || cK < 0) return [];
    var bI = T.d[cB].map(G.bolgeIdx);
    for (var i = 0; i < T.n; i++) {
      if (T.k[cB][i] < 0 || bI[T.k[cB][i]] !== b || T.k[cK][i] < 0) continue;
      var v = yaz(T.d[cK][T.k[cK][i]]), k = kbmKok(v); if (!k) continue;
      say[k] = (say[k] || 0) + 1; if (!ad[k]) ad[k] = v;
    }
    return Object.keys(say).map(function (k) { return [ad[k], say[k]]; }).sort(function (x, y) { return y[1] - x[1]; });
  };
  /** bölgenin bağlı merkez listesi: hazır liste + tabloda bu bölgede yeterince geçen merkezler (tek tük yanlış yazımlar alınmaz) */
  BK.kbmListe = function (T, b, hazir) {
    var L = (hazir || []).slice(), S0 = T ? BK.kbmSay(T, b) : [], top = S0.reduce(function (a, x) { return a + x[1]; }, 0), esik = Math.max(3, Math.ceil(top * 0.005));
    S0.forEach(function (x) { if (x[1] >= esik && !L.some(function (y) { return kbmKok(y) === kbmKok(x[0]); })) L.push(x[0]); });
    return L;
  };
  /* Hasta kodu bağışçı–hasta gizliliğinin anahtarıdır: bölgeye yalnız KOD gider. Türkiye tablosunda “Hasta Kodu” sütununa kod yerine ad soyad
   * yazılmış eski kayıtlar vardır (rakam içermeyen yazı); bunlar ve T.C. Kimlik No’ya benzeyen değerler pakete alınmaz, sayıları özetlenir. */
  var hastaKod = function (v) {
    var ES = root.ES, hk = ES.hastaYaz(v);
    if (!hk) return { hk: '', neden: '' };
    if (ES.hastaSorun(hk)) return { hk: '', neden: 'tc' };
    if (!/\d/.test(hk)) return { hk: '', neden: 'ad' };
    return { hk: hk, neden: '' };
  };
  BK.hastaKod = hastaKod;
  var turAd = function (v) { var f = bk(v); return !f ? '' : f.indexOf('turizm') >= 0 ? 'Sağlık Turizmi' : /d[iı][sş]/.test(f) ? 'Yurt Dışı' : /vatanda/.test(f) || /^t\.?\s*c/.test(f) || /yurt i/.test(f) ? 'TC Vatandaşı' : yaz(v); };
  var numuneAd = function (v) { var f = bk(v); return !f ? '' : f === bk('Alındı') ? 'Alındı' : f === bk('Alınmadı') ? 'Alınmadı' : f === bk('Bekliyor') || f === bk('Beklemede') ? 'Beklemede' : yaz(v); };
  /** Türkiye eşleşme tablosundan bölgenin eşleşme kayıtları · o: { kbm: bölgenin merkez listesi, uid } → { kayitlar, say, bas } */
  BK.esKayitlar = function (T, b, o) {
    o = o || {};
    var K = root.KT, G = root.GM, ES = root.ES, uid = o.uid || DT.uid, kbmL = o.kbm || [];
    var C = function (a) { return K.C(T, a); }, cB = C('bolge'), cDv = C('devir'), cDb = C('dbolge');
    var out = [], say = { kendi: 0, gelen: 0, giden: 0, hastaTc: 0, hastaAd: 0, kbmsiz: 0 }, yilMin = null;
    if (cB < 0) return { kayitlar: out, say: say, bas: 2015 };
    var bI = T.d[cB].map(G.bolgeIdx), dbI = cDb < 0 ? [] : T.d[cDb].map(G.bolgeIdx), dvI = cDv < 0 ? [] : T.d[cDv].map(function (v) { return bk(v) === 'devir'; });
    var gvmAd = function (i, ham) { return i >= 0 && i < 18 ? DT.MERKEZLER[i][0] : yaz(ham); };
    for (var i = 0; i < T.n; i++) {
      var gi = T.k[cB][i] >= 0 ? bI[T.k[cB][i]] : -1, dv = cDv >= 0 && T.k[cDv][i] >= 0 && dvI[T.k[cDv][i]];
      var di = dv && cDb >= 0 && T.k[cDb][i] >= 0 ? dbI[T.k[cDb][i]] : -1;
      var kendi = gi === b, gelen = !!dv && di === b && gi !== b;
      if (!kendi && !gelen) continue;
      var giden = kendi && !!dv && di !== b;   // hedefi yazılmamış devir de verilmiş sayılır
      var a = (function (i0) { return function (k) { return K.alan(T, i0, k); }; })(i), st = (function (f) { return function (k) { return yaz(f(k)); }; })(a);
      var r = ES.yeni(); r.id = uid(); r.no = out.length + 1;
      r.unit = st('unit'); r.ad = st('ad'); r.cins = listeden(st('cins'), ES.CINSIYET);
      r.gvm = gvmAd(gi, st('bolge'));
      r.kbm = gelen ? '' : kbmEsle(st('kbm'), kbmL);
      r.devir = gelen ? 'Devreden GVM' : giden ? 'Devir Yapılan GVM' : 'Devir Yok';
      r.devreden = gelen ? gvmAd(gi, st('bolge')) : '';
      r.devirYapilan = giden ? gvmAd(di, st('dbolge')) : '';
      r.alim = listeden(st('alimYeri'), ES.ALIM); r.oran = st('oran'); r.yas = listeden(st('hyas'), ES.YAS); r.tur = turAd(st('hturu'));
      r.talep = gun(a('talep')); if (r.talep == null && st('talep')) r.talepTx = st('talep');
      r.devirT = dv ? gun(a('devirT')) : null;
      var nd = numuneAd(st('ndurum')), nt = gun(a('nalim')), dtl = gun(a('nteslim')), durum = st('durum'), dtlAdim = bk(durum) === bk('DTL Teslim Edildi');
      var sonuc = dtlAdim ? '' : listeden(durum, ES.DURUM), alindi = nd === 'Alındı';
      if (giden) { r.nDurum = 'Devir'; r.numune = null; r.durum = ''; r.neden = ''; r.dtlT = null; r.surec = ''; }
      else {
        r.nDurum = nd; r.numune = nt; r.durum = sonuc; r.neden = st('neden'); r.dtlT = dtl;
        r.surec = alindi && (dtl != null || dtlAdim) ? 'DTL Teslim Edildi' : alindi ? 'Numune Alındı' : nd === 'Beklemede' ? 'Beklemede' : '';
      }
      r.not = st('not');
      var hk = hastaKod(st('hasta'));
      if (hk.neden === 'tc') say.hastaTc++; else if (hk.neden === 'ad') say.hastaAd++;
      r.hasta = hk.hk;
      // Türkiye tablosundaki ek bilgiler (bölge tablosunda sütunu olmayanlar): kayıtta “tr” altında durur, ekranda bilgi olarak gösterilir
      var tr = {}, ek = function (k, v) { if (v != null && v !== '') tr[k] = v; };
      ek('red', st('red')); ek('gecRed', st('gecRed')); ek('durumT', gun(a('dtarih'))); ek('dy', isNum(a('dy')) ? Math.round(a('dy')) : st('dy')); ek('nufusIl', st('nufusIl')); ek('il', st('il'));
      ek('dogT', gun(a('dogT'))); ek('dogYer', st('dogYer')); ek('ogr', st('ogr')); ek('meslek', st('meslek')); ek('donasyon', isNum(a('donasyon')) ? a('donasyon') : st('donasyon')); ek('sonKan', gun(a('sonKan')));
      if (gelen) ek('kbm', st('kbm'));
      if (giden) { ek('sonuc', sonuc); ek('nDurum', nd); ek('numune', nt); ek('dtlT', dtl); ek('neden', st('neden')); }
      if (Object.keys(tr).length) r.tr = tr;
      if (gelen) say.gelen++; else { say.kendi++; if (giden) say.giden++; else if (!r.kbm) say.kbmsiz++; }
      if (r.talep != null) { var y = DT.year(r.talep); if (y > 1990 && (yilMin == null || y < yilMin)) yilMin = y; }
      out.push(r);
    }
    return { kayitlar: out, say: say, bas: yilMin == null ? 2015 : Math.max(2010, Math.min(2015, yilMin)) };
  };

  /* ================= 2. PERSONEL ================= */
  /** Mihmandarlık tablosundaki (LİSTE sayfası ve kuryeler) personel · { kendi: [ad], diger: [{ bolge, ad: [] }], bilinen: { adAnahtarı: bölge sırası } } */
  BK.personel = function (T, b) {
    var K = root.KT, G = root.GM, kendi = [], dg = {}, bilinen = {};
    (T ? K.mihPersonel(T) : []).forEach(function (p) {
      var bi = p.bolge ? G.bolgeIdx(p.bolge) : -1, ad = up(p.ad); if (!ad) return;
      bilinen[bk(ad)] = bi;
      if (bi === b) kendi.push(ad); else if (bi >= 0 && bi < 18) (dg[bi] = dg[bi] || []).push(ad);
    });
    var sirala = function (L) { return L.sort(function (x, y) { return x.localeCompare(y, 'tr'); }); };
    return { kendi: sirala(kendi), diger: Object.keys(dg).map(Number).sort(function (x, y) { return x - y; }).map(function (bi) { return { bolge: G.BOLGE[bi].ad, ad: sirala(dg[bi]) }; }), bilinen: bilinen };
  };

  /* ================= 3. MİHMANDARLIK → DONÖR KAYIT ================= */
  /** Türkiye mihmandarlık tablosundan bölgenin donör süreç kayıtları · o: { today, uid } → { donors, hastane: [[ad, n]], nakil: [[yazı, il]], say } */
  BK.donorler = function (T, b, o) {
    o = o || {};
    var K = root.KT, G = root.GM, KM = root.KM, uid = o.uid || DT.uid, today = o.today || DT.today();
    var P = BK.personel(T, b), out = [], hs = {}, nm = {}, say = { surec: 0, durdu: 0, toplandi: 0, notAyri: 0, hastaAd: 0 };
    var bizden = function (ad) { return P.bilinen[bk(ad)] === b; }, tanimli = function (ad) { return bk(ad) in P.bilinen; };
    for (var i = 0; i < T.n; i++) {
      if (K.bolge(T, i) !== b) continue;
      var a = (function (i0) { return function (k) { return K.alan(T, i0, k); }; })(i), st = (function (f) { return function (k) { return yaz(f(k)); }; })(a);
      var d = DT.emptyDonor(); d.id = uid();
      var hk0 = hastaKod(st('hasta')); if (hk0.neden) say.hastaAd++;
      d.hk = hk0.hk; d.dno = st('barkod'); d.ad = up(st('ad')); d.ikamet = up(st('il'));
      var sk = gun(a('sonsk')); if (sk == null) sk = gun(a('rsk')); if (sk == null) sk = gun(a('sk'));
      var top = gun(a('rtop')), revize = top != null; if (top == null) top = gun(a('top'));
      d.sk = sk; d.top = top;
      var yf = fold(st('yontem'));
      d.yontem = /kem|ili[gğ]/.test(yf) ? 'KEMİK İLİĞİ' : /per|pkh|aferez|kök/.test(yf) ? 'PERİFERİK' : up(st('yontem'));
      d.hastane = up(st('tm')); if (d.hastane) hs[d.hastane] = (hs[d.hastane] || 0) + 1;
      var yd = /d[iı][sş]/.test(fold(st('yurt'))), nmAd = up(st('nm')), nmIl = up(st('nmIl'));
      d.bolge = yd ? 'YURT DIŞI' + (nmAd ? ' (' + nmAd + ')' : ' NAKİL MERKEZİ') : nmAd ? nmAd + (nmIl && !DT.has(nmAd, nmIl) ? ' ' + nmIl : '') : '';
      if (d.bolge && !yd && nmIl) nm[d.bolge] = nmIl;
      var g = gun(a('gcsf')); if (g != null) d.asiManual = g;
      // taşıyan: bölgenin kendi personeli “Taşıyan personel”e, başka bölgenin personeli “Diğer bölge personeli”ne
      var kbi = G.bolgeIdx(st('kBolge')), own = [], other = [];
      [up(st('kurye')), up(st('kurye2'))].forEach(function (kr, j) {
        if (!kr) return;
        if (bizden(kr) || (!tanimli(kr) && j === 0 && kbi === b)) own.push(kr); else other.push(kr);
      });
      d.tasiyan = own.join(' / '); d.bolgePers = other.join(' VE ');
      if (st('idm')) d.idm = true;
      // süreç durumu: bölgedeki gibi Açıklama’daki sözcüklerden okunur (iptal, red, erteleme, vazgeçme)
      var du = KM ? KM.durum(T, i, today) : null, parca = [], durT = null;
      if (/dl[iı]/.test(fold(st('cesit')) + ' ' + yf)) parca.push('DLİ');
      if (du && du.grup === 'durdu') {
        var neden = up(du.neden), ek = function (bas, yinele) { return bas + (neden && !yinele.test(fold(neden)) ? ' (' + neden + ')' : ''); };
        if (du.k === 'vaz') parca.push(ek('BAĞIŞÇI VAZGEÇTİ', /^ba[gğ][iı][sş][cç][iı] vazge/));
        else if (du.k === 'deg') parca.push(ek('RED', /^red$/));
        else if (du.k === 'top') { var tx = fold(st(revize ? 'rtie' : 'tie')); parca.push(ek(tx.indexOf('vazge') >= 0 ? 'TOPLAMA ÖNCESİ BAĞIŞÇI VAZGEÇTİ' : 'TOPLAMA İPTAL', /^(iptal|vazge[cç]me?)$/)); }
        else if (du.k === 'sk') { var sx = fold(st('ski')); parca.push(ek(sx.indexOf('vazge') >= 0 ? 'SAĞLIK KONTROLÜ ÖNCESİ BAĞIŞÇI VAZGEÇTİ' : 'SAĞLIK KONTROLÜ İPTAL', /^(iptal|vazge[cç]me?)$/)); }
        durT = du.tarih != null ? du.tarih : null; say.durdu++;
      } else if (du && du.grup === 'surec' && /ertelendi/.test(S(du.not)) && (du.k === 'topPlan' || du.k === 'deg')) {
        parca.push(du.k === 'deg' ? 'DEĞERLENDİRME ERTELENDİ' : 'TOPLAMA ERTELENDİ'); durT = du.tarih != null ? du.tarih : null; say.durdu++;
      } else if (du && du.grup === 'bitti') say.toplandi++;
      var t2 = gun(a('top2')); if (t2 != null) parca.push('2. GÜN TOPLAMA ' + DT.fmt(t2));
      // not: durma sözcüğü içeriyorsa Açıklama’ya alınmaz (süreci yanlışlıkla durmuş göstermesin); kayıtta “Türkiye notu” olarak durur
      var not = st('not');
      if (not) { if (DT.durmaBayrak(not).stopped) { d.trNot = not; say.notAyri++; } else parca.push(not); }
      d.aciklama = parca.join(' · ');
      d.durTarih = DT.durmaBayrak(d.aciklama).stopped ? durT : null;
      var tr = {}, e2 = function (k, v) { if (v != null && v !== '') tr[k] = v; };
      e2('talep', gun(a('talep'))); e2('cesit', st('cesit')); e2('tast', gun(a('tast'))); e2('teslimT', gun(a('teslimT'))); e2('vasita', st('vasita')); e2('htur', st('htur')); e2('sds', st('sds'));
      if (Object.keys(tr).length) d.tr = tr;
      say.surec++; out.push(d);
    }
    return { donors: out, hastane: Object.keys(hs).map(function (k) { return [k, hs[k]]; }).sort(function (x, y) { return y[1] - x[1]; }),
      nakil: Object.keys(nm).map(function (k) { return [k, nm[k]]; }), say: say, personel: P };
  };

  /* ================= 4. MALİ İŞLER → HARCAMA ================= */
  /** gider satırının türü (bölgedeki harcama türleri): not ve kalemdeki sözcüklerden · { ad, kategori, bilinen } */
  BK.harcamaTur = function (kalem, not) {
    var f = fold(S(not) + ' ' + S(kalem)), HR = root.HR, t = null;
    var K = [[/u[cç]ak/, 'Uçak bileti'], [/otob[uü]s/, 'Otobüs bileti'], [/tren|\byht\b/, 'Tren bileti'], [/taksi/, 'Taksi'], [/hava[sş]/, 'Havaş'], [/otopark/, 'Otopark'],
      [/akaryak[iı]t|benzin|motorin/, 'Akaryakıt'], [/konaklama|otel/, 'Konaklama'], [/yeme[kğ]|ikram/, 'Yemek'], [/kamu hastane/, 'Kamu hastanesi'], [/ta[sş][iı]ma gider/, 'Taşıma gideri']];
    for (var i = 0; i < K.length && !t; i++) if (K[i][0].test(f)) t = K[i][1];
    if (t && HR.tur(t)) return { ad: t, kategori: HR.tur(t)[1], bilinen: true };
    var ulasim = /ula[sş][iı]m/.test(f);
    return { ad: ulasim ? 'Ulaşım' : (yaz(kalem) ? DT.ilBaslik(yaz(kalem)) : 'Diğer'), kategori: ulasim ? 'Ulaşım' : 'Diğer', bilinen: false };
  };
  /** Türkiye gider tablosundan bölgenin bağışçı harcamaları; donors: BK.donorler çıktısı (bağlamak için) → { harcama, say } */
  BK.harcamalar = function (T, b, donors, o) {
    o = o || {};
    var K = root.KT, HR = root.HR, uid = o.uid || DT.uid, out = [], say = { satir: 0, bagli: 0, bagsiz: 0, diger: 0 }, byAd = {};
    (donors || []).forEach(function (d) { var k = adK(d.ad); if (k) (byAd[k] = byAd[k] || []).push(d); });
    var yakin = function (L, t) {   // aynı ad soyadlı birden çok süreçte harcama tarihine en yakın süreç
      if (L.length === 1 || t == null) return L[0];
      var en = L[0], fark = Infinity;
      L.forEach(function (d) { var ref = d.top != null ? d.top : d.sk != null ? d.sk : d.tr && d.tr.talep != null ? d.tr.talep : null, f = ref == null ? 1e9 : Math.abs(ref - t); if (f < fark) { fark = f; en = d; } });
      return en;
    };
    for (var i = 0; i < T.n; i++) {
      if (K.bolge(T, i) !== b) continue;
      var a = (function (i0) { return function (k) { return K.alan(T, i0, k); }; })(i), st = (function (f) { return function (k) { return yaz(f(k)); }; })(a);
      var isim = up(st('isim')), tutar = a('tutar');
      if (!/ba[gğ][iı][sş][cç][iı]/.test(fold(st('kisi'))) || !isim || !isNum(tutar)) { say.diger++; continue; }
      var tarih = gun(a('tarih')), kalem = up(st('kalem')), tur = BK.harcamaTur(kalem, st('not')), c = byAd[adK(isim)] || [], d = c.length ? yakin(c, tarih) : null;
      var gece = a('gun'), ref = st('ref');
      var h = HR.yeni({ id: uid(), tarih: tarih, detay: tur.bilinen ? tur.ad : 'Uçak bileti', tutar: tutar, donorId: d ? d.id : null, ad: isim,
        refakatci: /^var/.test(fold(ref)) ? 'VAR' : '', gece: isNum(gece) ? gece : null, not: st('not') });
      if (!tur.bilinen) { h.detay = tur.ad; h.kategori = tur.kategori; h.ulasim = ''; h.kalem = kalem; h.refakatci = ''; h.gece = null; }
      if (d) say.bagli++; else say.bagsiz++;
      say.satir++; out.push(h);
    }
    return { harcama: out, say: say };
  };

  /* ================= 5. SAYIM ve PAKET ================= */
  /** 18 bölgenin sayıları (paketi kurmadan): [ { i, kod, ad, es, gelen, giden, surec, gider, personel, hastaAd } ] · dizinin hastaAdSatir özelliği: tablodaki satır sayısı */
  BK.sayim = function (tab) {
    var K = root.KT, G = root.GM, R = DT.MERKEZLER.map(function (r, i) { return { i: i, kod: r[2], ad: r[1].replace(' Bölge Kan Merkezi', ''), es: 0, gelen: 0, giden: 0, surec: 0, gider: 0, personel: 0, hastaAd: 0 }; }), i, hkAdTop = 0;
    if (tab.es) {
      var T = tab.es, cB = K.C(T, 'bolge'), cDv = K.C(T, 'devir'), cDb = K.C(T, 'dbolge'), cHk = K.C(T, 'hasta');
      if (cB >= 0) {
        var bI = T.d[cB].map(G.bolgeIdx), dbI = cDb < 0 ? [] : T.d[cDb].map(G.bolgeIdx), dvI = cDv < 0 ? [] : T.d[cDv].map(function (v) { return bk(v) === 'devir'; });
        for (i = 0; i < T.n; i++) {
          var gi = T.k[cB][i] >= 0 ? bI[T.k[cB][i]] : -1, dv = cDv >= 0 && T.k[cDv][i] >= 0 && dvI[T.k[cDv][i]], di = dv && cDb >= 0 && T.k[cDb][i] >= 0 ? dbI[T.k[cDb][i]] : -1;
          var adli = cHk >= 0 && hastaKod(K.al(T, i, cHk)).neden === 'ad';
          if (adli) hkAdTop++;
          if (gi >= 0 && gi < 18) { R[gi].es++; if (dv && di !== gi) R[gi].giden++; if (adli) R[gi].hastaAd++; }
          if (dv && di >= 0 && di < 18 && di !== gi) { R[di].es++; R[di].gelen++; if (adli) R[di].hastaAd++; }
        }
      }
    }
    if (tab.mih) {
      for (i = 0; i < tab.mih.n; i++) { var b = K.bolge(tab.mih, i); if (b >= 0 && b < 18) R[b].surec++; }
      K.mihPersonel(tab.mih).forEach(function (p) { var bi = p.bolge ? G.bolgeIdx(p.bolge) : -1; if (bi >= 0 && bi < 18) R[bi].personel++; });
    }
    if (tab.mali) {
      var M = tab.mali, cK = K.C(M, 'kisi'), cI = K.C(M, 'isim');
      for (i = 0; i < M.n; i++) { var b2 = K.bolge(M, i); if (b2 >= 0 && b2 < 18 && cK >= 0 && /ba[gğ][iı][sş][cç][iı]/.test(fold(K.al(M, i, cK))) && cI >= 0 && yaz(K.al(M, i, cI))) R[b2].gider++; }
    }
    R.hastaAdSatir = hkAdTop;   // “Hasta Kodu” sütununda kod yerine yazı olan satır sayısı (devirde iki bölgede sayılır; burada satır bir kez)
    return R;
  };
  /** bölge paketi (bütünlük özeti BK.metin’de eklenir) · tab: { es, mih, mali } (olmayan null) · o: { today, uid, surum, zaman } */
  BK.kur = function (tab, b, o) {
    o = o || {};
    var R = BK.bolge(b); if (!R) throw new Error('Bölge bulunamadı');
    var merkez = DT.merkezVarsayilan(R.kod), es = null, dn = null, hr = null, kaynak = {};
    var bilgi = function (T) { return T ? { dosya: S(T.dosya), zaman: T.zaman || null, kayit: T.n } : null; };
    if (tab.es) { merkez.kbm = BK.kbmListe(tab.es, b, merkez.kbm); es = BK.esKayitlar(tab.es, b, { kbm: merkez.kbm, uid: o.uid }); kaynak.es = bilgi(tab.es); }
    if (tab.mih) { dn = BK.donorler(tab.mih, b, { today: o.today, uid: o.uid }); kaynak.mih = bilgi(tab.mih); }
    if (tab.mali) { hr = BK.harcamalar(tab.mali, b, dn ? dn.donors : [], { uid: o.uid }); kaynak.mali = bilgi(tab.mali); }
    var L = { personel: dn ? dn.personel.kendi : [], bolgePersonel: dn ? dn.personel.diger : [],
      hastane: dn ? dn.hastane.map(function (x) { return x[0]; }) : [], nakil: dn ? dn.nakil : [] };
    return { tur: BK.TUR, surum: BK.SURUM, bolge: { kod: R.kod, gvm: R.gvm, ad: R.ad }, olusturma: o.zaman || new Date().toISOString(), uygulama: S(o.surum), kaynak: kaynak,
      merkez: merkez, listeler: L, eslesme: { kayitlar: es ? es.kayitlar : [], bas: es ? es.bas : 2015 }, donors: dn ? dn.donors : [], harcama: hr ? hr.harcama : [],
      ozet: { eslesme: es ? es.kayitlar.length : 0, esSay: es ? es.say : null, donor: dn ? dn.donors.length : 0, donorSay: dn ? dn.say : null, harcama: hr ? hr.harcama.length : 0, harcamaSay: hr ? hr.say : null,
        personel: L.personel.length, hastane: L.hastane.length } };
  };
  /** paketin dosya metni: yedekle aynı bütünlük özeti (her kümenin kayıt sayısı ve SHA-256’sı) */
  // Bütünlük özeti yedeğinkiyle aynı hesaplanır ama şema adı farklıdır: paketi “Yedekten yükle” ile seçen eski sürüm (1.0.102–1.0.106)
  // dosyayı yedek sanıp cihazdaki verinin yerine koymaz, “özet tanınmadı” diye reddeder ve şema adındaki uyarıyı gösterir.
  BK.SEMA = 'donortakip-kurulum/1 · bölge kurulum paketi: Donör Takip 1.0.107 ve sonrası gerekir';
  BK.metin = function (p, meta) {
    var q = JSON.parse(JSON.stringify(p));
    delete q._butunluk;
    q._butunluk = root.IA.butunluk(q, meta || { surum: p.uygulama, zaman: p.olusturma });
    q._butunluk.sema = BK.SEMA;
    return JSON.stringify(q);
  };
  /** { ok, hata, bolge, butunluk } · bütünlük özeti olmayan ya da tutmayan paket reddedilir */
  BK.dogrula = function (p) {
    if (!p || p.tur !== BK.TUR) return { ok: false, hata: 'Bu dosya bir bölge kurulum paketi değil' };
    if (!(p.surum >= 1) || p.surum > BK.SURUM) return { ok: false, hata: 'Paket bu sürümle okunamıyor (paket sürümü ' + S(p.surum) + '); uygulamayı güncelleyin' };
    var R = p.bolge && BK.bolgeBul(p.bolge.kod);
    if (!R) return { ok: false, hata: 'Paketin bölgesi tanınmadı' };
    if (!p.eslesme || !Array.isArray(p.eslesme.kayitlar) || !Array.isArray(p.donors) || !Array.isArray(p.harcama) || !p.listeler) return { ok: false, hata: 'Paket eksik (kayıt kümelerinden biri yok)' };
    var b = p._butunluk;
    if (!b || !b.kumeler) return { ok: false, hata: 'Pakette bütünlük özeti yok' };
    if (b.sema !== BK.SEMA) return { ok: false, hata: 'Paketin bütünlük özeti tanınmadı; uygulamayı güncelleyin' };
    var q = {}; Object.keys(p).forEach(function (k) { q[k] = p[k]; });
    q._butunluk = { sema: root.IA.SEMA, kumeler: b.kumeler };
    var bd = root.IA.dogrula(q);
    if (!bd.ok) return { ok: false, hata: 'Paket alındıktan sonra değişmiş ya da bozulmuş', ayrinti: bd.hatalar };
    return { ok: true, bolge: R, butunluk: bd };
  };

  /* ================= 6. BÖLGE CİHAZINDA: ÖNİZLEME ve UYGULAMA ================= */
  // donör süreci eşleştirme (bire bir): donör no + hasta kodu › ad soyad + hasta kodu › (hasta kodu birinde yoksa) donör no + aynı tarih
  function donorEsle(eski, yeni) {
    var kul = {}, es = {}, cift = [], no = function (d) { return DT.noAnahtar(d.dno) || bk(d.dno); }, hk = function (d) { return DT.hkAnahtar(d.hk); };
    var adim = [
      [function (d) { return no(d) && hk(d) ? 'n' + no(d) + '|' + hk(d) : ''; }, null],
      [function (d) { return adK(d.ad) && hk(d) ? 'a' + adK(d.ad) + '|' + hk(d) : ''; }, null],
      [function (d) { return no(d); }, function (o, d) { return (!hk(o) || !hk(d)) && ((o.sk != null && o.sk === d.sk) || (o.top != null && o.top === d.top)); }]
    ];
    adim.forEach(function (ad) {
      var dizin = {};
      eski.forEach(function (o) { if (kul[o.id]) return; var k = ad[0](o); if (k) (dizin[k] = dizin[k] || []).push(o); });
      yeni.forEach(function (d, i) {
        if (es[i]) return;
        var k = ad[0](d); if (!k || !dizin[k]) return;
        var c = dizin[k].filter(function (o) { return !kul[o.id] && (!ad[1] || ad[1](o, d)); });
        if (c.length > 1) { var t = c.filter(function (o) { return o.sk === d.sk && o.top === d.top; }); if (t.length) c = t; }
        if (!c[0]) return;
        kul[c[0].id] = 1; es[i] = 1; cift.push([c[0], d]);
      });
    });
    return { cift: cift, yeniler: yeni.filter(function (d, i) { return !es[i]; }) };
  }
  var hrAnahtar = function (h, adOf) { return [adK(adOf(h)), h.tarih == null ? '' : h.tarih, (Math.round((+h.tutar || 0) * 100) / 100).toFixed(2), bk(h.detay)].join('|'); };
  var ES_DOLDUR = ['ad', 'cins', 'gvm', 'kbm', 'alim', 'oran', 'yas', 'tur', 'devirT', 'numune', 'nDurum', 'durum', 'neden', 'not', 'surec', 'dtlT', 'hasta'];
  // bağlı alanlar: anlamı başka bir alana bağlı olan bilgi, bölgedeki kayıt o alanda paketle aynı şeyi söylüyorsa doldurulur
  //   numune tarihi, süreç adımı, DTL teslim tarihi → numune durumu · neden → sonuç (durum) · devir tarihi → devir durumu
  var ES_BAGLI = { numune: 'nDurum', surec: 'nDurum', dtlT: 'nDurum', neden: 'durum', devirT: 'devir' }, ES_CELISKI = ['nDurum', 'durum', 'devir'], YAKIN_GUN = 31;
  var esBos = function (r, k) { return root.ES.TARIH[k] ? !isNum(r[k]) : root.ES.bos(r[k]); };
  /** var olan kayıtta (o) paketten (r) dolacak alanlar: yalnız boş alanlar; bağlı alanlar yukarıdaki kurala göre */
  function esDolacak(o, r) {
    return ES_DOLDUR.filter(function (f) {
      if (!esBos(o, f) || esBos(r, f)) return false;
      var ana = ES_BAGLI[f];
      if (!ana) return true;
      var bolge = esBos(o, ana) ? (ES_DOLDUR.indexOf(ana) >= 0 ? r[ana] : '') : o[ana];
      return bk(bolge) === bk(r[ana]);
    });
  }
  var esCeliski = function (o, r) { return ES_CELISKI.some(function (f) { return !esBos(o, f) && !esBos(r, f) && bk(o[f]) !== bk(r[f]); }); };
  /** cihazdaki kayıtlarla paketteki kayıtları bire bir eşler → { cift: [[cihazdaki, paketteki, yakın mı]], yeniler: [paketteki…] }
   *  1. aynı kayıt = aynı Unit No (yoksa ad soyad) + aynı talep tarihi (ES.ekAnahtar); aynı anahtarlı birden çok kayıt sırayla eşlenir
   *  2. kalanlar: Unit No aynı ve talep tarihi en çok YAKIN_GUN gün farklı (iki tabloda talep tarihi birkaç gün farklı yazılabiliyor);
   *     en yakın tarihli çift önce, her kayıt en çok bir kez. Böylece aynı eşleşme ikinci kez eklenmez. */
  function esEsle(mevcut, paket) {
    var ES = root.ES, dizin = {}, sira = {}, kul = {}, cift = [], kalan = [];
    mevcut.forEach(function (o, j) { var k = ES.ekAnahtar(o); (dizin[k] = dizin[k] || []).push(j); });
    paket.forEach(function (r) {
      var k = ES.ekAnahtar(r), L = dizin[k], n = sira[k] || 0;
      if (L && n < L.length) { sira[k] = n + 1; kul[L[n]] = 1; cift.push([mevcut[L[n]], r, false]); } else kalan.push(r);
    });
    var uDiz = {}, aday = [], rKul = {};
    mevcut.forEach(function (o, j) { if (kul[j] || !isNum(o.talep)) return; var u = ES.unitAnahtar(o.unit); if (u) (uDiz[u] = uDiz[u] || []).push(j); });
    kalan.forEach(function (r, x) {
      var u = isNum(r.talep) ? ES.unitAnahtar(r.unit) : '';
      ((u && uDiz[u]) || []).forEach(function (j) { var f = Math.abs(mevcut[j].talep - r.talep); if (f <= YAKIN_GUN) aday.push([f, x, j]); });
    });
    aday.sort(function (a, b2) { return a[0] - b2[0] || a[1] - b2[1] || a[2] - b2[2]; });
    aday.forEach(function (a) { if (rKul[a[1]] || kul[a[2]]) return; rKul[a[1]] = 1; kul[a[2]] = 1; cift.push([mevcut[a[2]], kalan[a[1]], true]); });
    return { cift: cift, yeniler: kalan.filter(function (r, x) { return !rKul[x]; }) };
  }
  /** paketin bu cihaza etkisi; hiçbir şeyi değiştirmez. es: { kayitlar } | null
   *  → { ok, hata, bolge, merkez: 'yok' | 'ayni' | 'farkli', cihazMerkez, es: { paket, yeni, var, doldur, alan, alanlar: { alan: sayı }, yakin, celiski }, donor: { paket, yeni, var }, harcama: {…}, personel, digerPersonel, hastane, kbm, degisiklik } */
  BK.plan = function (state, es, p) {
    var v = BK.dogrula(p); if (!v.ok) return v;
    var ES = root.ES, m = state.settings && state.settings.merkez ? DT.merkezNormal(state.settings.merkez) : null;
    var P = { ok: true, bolge: p.bolge, merkez: !m ? 'yok' : m.kod === p.bolge.kod || DT.eqi(m.gvm, p.bolge.gvm) ? 'ayni' : 'farkli', cihazMerkez: m ? m.ad : '' };
    if (P.merkez === 'farkli') return P;
    // eşleşme (esEsle): devir bölgenin kendi bilgisidir (ES_DOLDUR’da yok); cihazda “Devir Yok” yazılı kayıt paketle devre çevrilmez
    var EE = esEsle((es && es.kayitlar) || [], p.eslesme.kayitlar);
    var E = { paket: p.eslesme.kayitlar.length, yeni: EE.yeniler.length, var: EE.cift.length, doldur: 0, alan: 0, yakin: 0, celiski: 0, alanlar: {} };
    EE.cift.forEach(function (c) {
      var A = esDolacak(c[0], c[1]);
      if (A.length) { E.doldur++; E.alan += A.length; A.forEach(function (f) { E.alanlar[f] = (E.alanlar[f] || 0) + 1; }); }
      if (c[2]) E.yakin++;
      if (esCeliski(c[0], c[1])) E.celiski++;
    });
    P.es = E;
    var DE = donorEsle(state.donors || [], p.donors);
    P.donor = { paket: p.donors.length, yeni: DE.yeniler.length, var: DE.cift.length };
    // harcama: aynı bağışçı adı + tarih + tutar + tür cihazda varsa eklenmez (aynısından iki tane varsa ikisi de sayılır)
    var dAd = {}; (state.donors || []).forEach(function (d) { dAd[d.id] = d.ad; });
    var pAd = {}; p.donors.forEach(function (d) { pAd[d.id] = d.ad; });
    var hs = {}; (state.harcama || []).forEach(function (h) { var k = hrAnahtar(h, function (x) { return x.ad || dAd[x.donorId] || ''; }); hs[k] = (hs[k] || 0) + 1; });
    var H = { paket: p.harcama.length, yeni: 0, var: 0 };
    p.harcama.forEach(function (h) { var k = hrAnahtar(h, function (x) { return x.ad || pAd[x.donorId] || ''; }); if (hs[k] > 0) { hs[k]--; H.var++; } else H.yeni++; });
    P.harcama = H;
    var Ls = state.lists || {}, varMi = function (L, ad) { return (L || []).some(function (x) { return DT.eqi(x && x.ad != null && typeof x === 'object' ? x.ad : x, ad); }); };
    P.personel = (p.listeler.personel || []).filter(function (ad) { return !varMi(Ls.personel, ad); }).length;
    var dv = {}; (Ls.bolgePersonel || []).forEach(function (g) { (g.ad || []).forEach(function (n) { dv[bk(n)] = 1; }); });
    P.digerPersonel = (p.listeler.bolgePersonel || []).reduce(function (a, g) { return a + (g.ad || []).filter(function (n) { return !dv[bk(n)]; }).length; }, 0);
    P.hastane = (p.listeler.hastane || []).filter(function (ad) { return !varMi(Ls.hastane, ad); }).length;
    P.kbm = ((p.merkez && p.merkez.kbm) || []).filter(function (x) { return !((m && m.kbm) || []).some(function (y) { return kbmKok(y) === kbmKok(x); }); }).length;
    P.degisiklik = E.yeni + E.doldur + P.donor.yeni + H.yeni + P.personel + P.digerPersonel + P.hastane + (P.merkez === 'yok' ? 1 : P.kbm);
    return P;
  };
  /** yeni bölgede Orta Anadolu’ya özgü hazır listeler (Ankara hastaneleri, sabit program yazısı) temizlenir; liste değiştirilmişse dokunulmaz */
  BK.bolgeListeleri = function (lists, merkez, varsayilan) {
    if (!merkez || merkez.kod === 'OABKM' || !varsayilan) return false;
    var ayni = function (a, b2) { return JSON.stringify(a || null) === JSON.stringify(b2 || null); }, deg = false;
    ['hastane', 'asiCift', 'yatis'].forEach(function (k) { if (ayni(lists[k], varsayilan[k]) && (varsayilan[k] || []).length) { lists[k] = []; deg = true; } });
    if (lists.prog && varsayilan.prog && lists.prog.Sabit1 === varsayilan.prog.Sabit1 && lists.prog.Sabit1 !== merkez.kod) { lists.prog.Sabit1 = merkez.kod; deg = true; }
    return deg;
  };
  /** paketi uygular; girdileri değiştirmez → { state, es, rapor } · o: { varsayilan: DT_DEFAULT_LISTS, uid } */
  BK.uygula = function (state, es, p, o) {
    o = o || {};
    var P = BK.plan(state, es, p);
    if (!P.ok) throw new Error(P.hata);
    if (P.merkez === 'farkli') throw new Error('Bu paket ' + p.bolge.ad + ' için; bu cihaz ' + P.cihazMerkez);
    var ES = root.ES, uid = o.uid || DT.uid, s = kopya(state), e = es && es.kayitlar ? kopya(es) : { kayitlar: [], bas: p.eslesme.bas || 2015 };
    s.settings = s.settings || {}; s.lists = s.lists || {};
    // merkez: kurulmamışsa paketteki; kuruluysa yalnız eksik bağlı merkezler eklenir
    if (P.merkez === 'yok') { s.settings.merkez = kopya(p.merkez); BK.bolgeListeleri(s.lists, p.merkez, o.varsayilan); }
    else { var m = DT.merkezNormal(s.settings.merkez); ((p.merkez && p.merkez.kbm) || []).forEach(function (x) { if (!m.kbm.some(function (y) { return kbmKok(y) === kbmKok(x); })) m.kbm.push(x); }); s.settings.merkez = m; }
    // eşleşme: eksik kayıtlar eklenir; var olan kayıtta yalnız boş alanlar dolar (bağlı alanlar kuralıyla: esDolacak)
    var idVar = {};
    e.kayitlar.forEach(function (r) { idVar[r.id] = 1; });
    if (!e.kayitlar.length && p.eslesme.bas) e.bas = p.eslesme.bas;
    var EE = esEsle(e.kayitlar, p.eslesme.kayitlar);
    EE.cift.forEach(function (c) {
      var oo = c[0], r = c[1];
      esDolacak(oo, r).forEach(function (f) { oo[f] = r[f]; });
      if (!oo.tr && r.tr) oo.tr = kopya(r.tr);
    });
    EE.yeniler.forEach(function (r0) { var r = kopya(r0); while (idVar[r.id]) r.id = uid(); idVar[r.id] = 1; e.kayitlar.push(r); });
    e.kaynak = e.kaynak || ('Kurulum paketi · ' + p.bolge.ad); e.tarih = Date.now();
    // donör süreçleri: cihazda olmayanlar eklenir; var olana dokunulmaz
    s.donors = s.donors || [];
    var DE = donorEsle(s.donors, p.donors), harita = {}, kim = {};
    s.donors.forEach(function (d) { kim[d.id] = 1; });
    DE.cift.forEach(function (c) { harita[c[1].id] = c[0].id; });
    DE.yeniler.forEach(function (d0) { var d = kopya(d0); while (kim[d.id]) d.id = uid(); kim[d.id] = 1; harita[d0.id] = d.id; s.donors.push(d); });
    // harcama
    s.harcama = s.harcama || [];
    var dAd = {}; s.donors.forEach(function (d) { dAd[d.id] = d.ad; });
    var pAd = {}; p.donors.forEach(function (d) { pAd[d.id] = d.ad; });
    var hs = {}, hId = {};
    s.harcama.forEach(function (h) { var k = hrAnahtar(h, function (x) { return x.ad || dAd[x.donorId] || ''; }); hs[k] = (hs[k] || 0) + 1; hId[h.id] = 1; });
    p.harcama.forEach(function (h0) {
      var k = hrAnahtar(h0, function (x) { return x.ad || pAd[x.donorId] || ''; });
      if (hs[k] > 0) { hs[k]--; return; }
      var h = kopya(h0); while (hId[h.id]) h.id = uid(); hId[h.id] = 1;
      h.donorId = h.donorId && harita[h.donorId] ? harita[h.donorId] : null;
      s.harcama.push(h);
    });
    // listeler
    var Ls = s.lists;
    Ls.personel = Ls.personel || [];
    (p.listeler.personel || []).forEach(function (ad) { if (!Ls.personel.some(function (x) { return DT.eqi(x, ad); })) Ls.personel.push(ad); });
    Ls.bolgePersonel = Ls.bolgePersonel || [];
    var tumDiger = {}; Ls.bolgePersonel.forEach(function (g) { (g.ad || []).forEach(function (n) { tumDiger[bk(n)] = 1; }); });
    (p.listeler.bolgePersonel || []).forEach(function (g) {
      var hedef = Ls.bolgePersonel.filter(function (x) { return bk(x.bolge) === bk(g.bolge); })[0];
      (g.ad || []).forEach(function (n) {
        if (tumDiger[bk(n)]) return;
        if (!hedef) { hedef = { bolge: g.bolge, ad: [] }; Ls.bolgePersonel.push(hedef); }
        hedef.ad.push(n); tumDiger[bk(n)] = 1;
      });
    });
    Ls.hastane = Ls.hastane || [];
    (p.listeler.hastane || []).forEach(function (ad) { if (!Ls.hastane.some(function (x) { return DT.eqi(x && x.ad, ad); })) Ls.hastane.push({ ad: ad, prog: ad }); });
    // nakil merkezi → şehir: Ürün Taşıma ve Çalışma Programı şehri doğru bulsun (listenin sonundaki anahtar önce gelir)
    Ls.tasAnahtar = Ls.tasAnahtar || []; Ls.basAnahtar = Ls.basAnahtar || [];
    (p.listeler.nakil || []).forEach(function (x) {
      if (!Ls.tasAnahtar.some(function (t) { return DT.eqi(t.kelime, x[0]); })) Ls.tasAnahtar.push({ kelime: x[0], sehir: DT.ilBaslik(x[1]) });
      if (!Ls.basAnahtar.some(function (t) { return DT.eqi(t.kelime, x[0]); })) Ls.basAnahtar.push({ kelime: x[0], baslik: up(x[1]) });
    });
    s.settings.kurulum = { kod: p.bolge.kod, olusturma: p.olusturma, yukleme: new Date().toISOString(), kaynak: p.kaynak || null };
    return { state: s, es: e, rapor: P };
  };
  /** paketten sıfırdan bölge durumu (Koordinasyon’da “bölgenin uygulamasını aç” ve yeni kurulum) → { state, es } */
  BK.durum = function (p, varsayilan, o) {
    var bos = DT.newState(varsayilan), r = BK.uygula(bos, { kayitlar: [], bas: p.eslesme.bas || 2015 }, p, Object.assign({ varsayilan: varsayilan }, o || {}));
    return { state: r.state, es: r.es };
  };

  /** Bölgenin eşleşme içe aktarmasından seçilen dosya Türkiye tablosu mu (bütün bölgelerin kayıtları)? Bölge tablosunda kayıtların çoğu
   *  bölgenin kendi GVM’sindedir (devirle gelenler dışında); Türkiye tablosunda hiçbir bölge yarıyı bulmaz.
   *  kayitlar: ES kayıtları → { kayit, bolge, enPay } | null */
  BK.turkiyeTablosuMu = function (kayitlar) {
    var G = root.GM, say = {}, n = 0, en = 0, B = 0;
    (kayitlar || []).forEach(function (r) { var b = G.bolgeIdx(r.gvm); if (b >= 0 && b < 18) { say[b] = (say[b] || 0) + 1; n++; } });
    Object.keys(say).forEach(function (b) { B++; if (say[b] > en) en = say[b]; });
    return n >= 200 && B >= 6 && en < n * 0.5 ? { kayit: kayitlar.length, bolge: B, enPay: Math.round(en / n * 100) } : null;
  };

  /* ================= 7. KOORDİNASYON KARTLARI: bağışçının ve hastanın öbür Türkiye tablolarındaki kayıtları =================
   * Koordinasyon’da Donör Kartı ve Hasta Kartı eşleşme tablosundan kurulur; mihmandarlık iş emirleri ve bağışçı giderleri karta buradan bağlanır.
   *   iş emri ↔ bağışçı : T00 barkodun ilk 12 hanesi = Unit No’nun ilk 12 hanesi (donör numarası kişinin kimliğidir). Barkodu yazılmamış iş
   *                       emrinde ad soyad + hasta kodu aynıysa.
   *   iş emri ↔ hasta   : hasta kodu aynı (harf büyüklüğü, boşluk, tire fark etmez).
   *   gider ↔ bağışçı   : gider tablosunda numara yoktur. Yalnız mihmandarlık süreci bulunan bağışçıya, sürecinin izlendiği bölgede aynı ad
   *                       soyadla yazılmış bağışçı giderleri bağlanır; süreci olmayan bağışçıya ad benzerliğiyle gider bağlanmaz. */
  var hkK = function (v) { return root.KE && root.KE.anahtar ? root.KE.anahtar(v) : fold(v).replace(/[^0-9a-zçğöşü]/g, ''); };
  var noK = function (v) { var k = DT.noAnahtar(v); return /^\d{12}$/.test(k) ? k : ''; };
  /** tab: { mih, mali } (olmayan null) → dizin */
  BK.kisiDizin = function (tab) {
    var K = root.KT, X = { mihNo: {}, mihAdHk: {}, mihHk: {}, maliAd: {} }, i, ekle = function (o, k, v) { if (k) (o[k] = o[k] || []).push(v); };
    if (tab && tab.mih) for (i = 0; i < tab.mih.n; i++) {
      var no = noK(K.alan(tab.mih, i, 'barkod')), ad = adK(K.alan(tab.mih, i, 'ad')), hk = hkK(K.alan(tab.mih, i, 'hasta'));
      ekle(X.mihNo, no, i); ekle(X.mihHk, hk, i);
      if (!no && ad && hk) ekle(X.mihAdHk, ad + '|' + hk, i);
    }
    if (tab && tab.mali) {
      var M = tab.mali, cK = K.C(M, 'kisi'), cI = K.C(M, 'isim');
      if (cK >= 0 && cI >= 0) for (i = 0; i < M.n; i++) {
        if (!/ba[gğ][iı][sş][cç][iı]/.test(fold(K.al(M, i, cK)))) continue;
        var a2 = adK(K.al(M, i, cI)), b = K.bolge(M, i);
        if (a2 && b >= 0) ekle(X.maliAd, a2 + '|' + b, i);
      }
    }
    return X;
  };
  /** o: { unit, adlar: [], hastalar: [] } → { mih: [satır…], mali: [satır…], tutar } (yeni satır üstte) */
  BK.bagisciBag = function (X, tab, o) {
    var K = root.KT, mih = [], gor = {}, al = function (L) { (L || []).forEach(function (j) { if (!gor[j]) { gor[j] = 1; mih.push(j); } }); };
    o = o || {};
    al(X.mihNo[noK(o.unit)]);
    (o.adlar || []).forEach(function (ad) { var a = adK(ad); if (a) (o.hastalar || []).forEach(function (hk) { var k = hkK(hk); if (k) al(X.mihAdHk[a + '|' + k]); }); });
    mih.sort(function (x, y) { return y - x; });
    var mali = [], tutar = 0;
    if (mih.length && tab && tab.mali && tab.mih) {
      var bolge = {}, adlar = {}, gm = {};
      mih.forEach(function (j) { var b = K.bolge(tab.mih, j), a = adK(K.alan(tab.mih, j, 'ad')); if (b >= 0) bolge[b] = 1; if (a) adlar[a] = 1; });
      (o.adlar || []).forEach(function (ad) { var a = adK(ad); if (a) adlar[a] = 1; });
      Object.keys(adlar).forEach(function (a) { Object.keys(bolge).forEach(function (b) { (X.maliAd[a + '|' + b] || []).forEach(function (j) { if (!gm[j]) { gm[j] = 1; mali.push(j); } }); }); });
      mali.sort(function (x, y) { return y - x; });
      mali.forEach(function (j) { var t = K.alan(tab.mali, j, 'tutar'); if (isNum(t)) tutar += t; });
    }
    return { mih: mih, mali: mali, tutar: Math.round(tutar * 100) / 100 };
  };
  /** hasta kodundan mihmandarlık iş emirleri (yeni satır üstte) */
  BK.hastaBag = function (X, hk) { var k = hkK(hk); return ((k && X.mihHk[k]) || []).slice().sort(function (x, y) { return y - x; }); };

  root.BK = BK;
  if (typeof module !== 'undefined' && module.exports) module.exports = BK;
})(typeof window !== 'undefined' ? window : globalThis);
