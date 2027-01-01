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
 * Bağışçının T.C. Kimlik No’su ve doğum tarihi Türkiye dosyalarında varsa bölgenin eşleşme kaydına (r.kb) yazılır. Paket ad soyad, hasta kodu ve not içerir: yalnız o bölgeye gönderilir.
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
  /** Türkiye eşleşme tablosundan bölgenin eşleşme kayıtları · o: { kbm: bölgenin merkez listesi, uid, kisi } → { kayitlar, say, bas }
   *  o.kisi: veri kaynağının BAĞIŞÇI tablosu (VK). Veri kaynağında bağışçının kimlik bilgileri eşleşme satırında değil kişi kartındadır;
   *  kayda oradan eklenir. Veri kaynağından gelen kayıt, kaynaktaki numarasını (EŞLEŞME NO) ve nakil sürecinin sonucunu da taşır. */
  BK.esKayitlar = function (T, b, o) {
    o = o || {};
    var K = root.KT, G = root.GM, ES = root.ES, uid = o.uid || DT.uid, kbmL = o.kbm || [];
    var C = function (a) { return K.C(T, a); }, cB = C('bolge'), cDv = C('devir'), cDb = C('dbolge');
    var out = [], satir = [], say = { kendi: 0, gelen: 0, giden: 0, hastaTc: 0, hastaAd: 0, kbmsiz: 0 }, yilMin = null;
    var VKm = root.VK, kisi = o.kisi && VKm && C('dogT') < 0 ? function (u) { return VKm.bagisci(o.kisi, u); } : null;
    var tcMap = o.tcMap || null, TKm = root.TK;   // T.C. no: satırın kendisinde, yoksa BAĞIŞÇI kartında, yoksa öbür Türkiye tablolarında (numarayla)
    if (cB < 0) return { kayitlar: out, satirlar: satir, say: say, bas: 2015 };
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
      r.alim = listeden(st('alimYeri'), ES.ALIM); r.oran = st('oran'); r.yas = ES.yasAd(st('hyas')); r.tur = turAd(st('hturu'));
      r.talep = gun(a('talep')); if (r.talep == null && st('talep')) r.talepTx = st('talep');
      r.devirT = dv ? gun(a('devirT')) : null;
      var nd = numuneAd(st('ndurum')), nt = gun(a('nalim')), dtl = gun(a('nteslim')), durum = st('durum'), dtlAdim = bk(durum) === bk('DTL Teslim Edildi');
      var sonuc = dtlAdim ? '' : listeden(durum, ES.DURUM.concat(ES.DURUM_ESKI)), alindi = nd === 'Alındı';
      if (giden) { r.nDurum = 'Devir'; r.numune = null; r.durum = ''; r.neden = ''; r.dtlT = null; r.surec = ''; }
      else {
        r.nDurum = nd; r.numune = nt; r.durum = sonuc; r.neden = st('neden'); r.dtlT = dtl;
        // red durumu: sonuçla birlikte (geçici redde süre ve durum tarihi de; bitiş günü bunlardan hesaplanır)
        r.red = ES.redAd(st('red'));
        if (r.red) { r.redT = gun(a('dtarih')); if (r.red === ES.RED[0] && +a('gecRed') > 0) r.redSure = String(Math.round(+a('gecRed'))); }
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
      var tc = K.tcAl(T, i);
      if (kisi) { var kb0 = kisi(st('unit')); if (kb0) { tc = tc || kb0.tc; ek('dogT', kb0.dogT); ek('dogYer', kb0.dogYer); ek('ogr', kb0.ogr); ek('meslek', kb0.meslek); ek('donasyon', kb0.donasyon); ek('sonKan', kb0.sonKan); } }
      if (T.vk) { ek('esNo', isNum(a('no')) ? a('no') : st('no')); ek('genel', st('genel')); ek('asama', st('asama')); ek('surecNo', isNum(a('sonSurec')) ? a('sonSurec') : ''); }
      if (gelen) ek('kbm', st('kbm'));
      if (giden) { ek('sonuc', sonuc); ek('nDurum', nd); ek('numune', nt); ek('dtlT', dtl); ek('neden', st('neden')); }
      if (Object.keys(tr).length) r.tr = tr;
      if (!tc && tcMap && TKm) tc = tcMap.get(TKm.no(r.unit)) || '';
      if (tc || tr.dogT != null) { r.kb = {}; if (tc) { r.kb.tc = tc; say.tc = (say.tc || 0) + 1; } if (tr.dogT != null) r.kb.dogT = tr.dogT; }
      if (gelen) say.gelen++; else { say.kendi++; if (giden) say.giden++; else if (!r.kbm) say.kbmsiz++; }
      if (r.talep != null) { var y = DT.year(r.talep); if (y > 1990 && (yilMin == null || y < yilMin)) yilMin = y; }
      out.push(r); satir.push(i);
    }
    // satirlar: her kaydın Türkiye tablosundaki satır sırası (pakete girmez; Koordinasyon’da mutabakattan kaydı açmak için)
    return { kayitlar: out, satirlar: satir, say: say, bas: yilMin == null ? 2015 : Math.max(2010, Math.min(2015, yilMin)) };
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
    var P = BK.personel(T, b), out = [], satir = [], hs = {}, nm = {}, say = { surec: 0, durdu: 0, toplandi: 0, notAyri: 0, hastaAd: 0 };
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
      var dliY = DT.yontemTur(yf) === 'dli';
      d.yontem = dliY ? DT.YONTEM_DLI : /kem|ili[gğ]/.test(yf) ? 'KEMİK İLİĞİ' : /per|pkh|aferez|kök/.test(yf) ? 'PERİFERİK' : up(st('yontem'));
      d.hastane = up(st('tm')); if (d.hastane) hs[d.hastane] = (hs[d.hastane] || 0) + 1;
      var yd = /d[iı][sş]/.test(fold(st('yurt'))), nmAd = up(st('nm')), nmIl = up(st('nmIl'));
      d.bolge = yd ? 'YURT DIŞI' + (nmAd ? ' (' + nmAd + ')' : ' NAKİL MERKEZİ') : nmAd ? nmAd + (nmIl && !DT.has(nmAd, nmIl) ? ' ' + nmIl : '') : '';
      if (d.bolge && !yd && nmIl) nm[d.bolge] = nmIl;
      var g = gun(a('gcsf')); if (g != null && !dliY) d.asiManual = g;   // DLİ toplamada aşı yoktur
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
      if (T.vk) { e2('surecNo', isNum(a('no')) ? a('no') : st('no')); e2('esNo', isNum(a('esNo')) ? a('esNo') : ''); e2('sonDurum', st('sonDurum')); }
      if (Object.keys(tr).length) d.tr = tr;
      say.surec++; out.push(d); satir.push(i);
    }
    return { donors: out, satirlar: satir, hastane: Object.keys(hs).map(function (k) { return [k, hs[k]]; }).sort(function (x, y) { return y[1] - x[1]; }),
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
    // veri kaynağı: gider, bağışçısına (BAĞIŞÇI NO) ve sürecine (SÜREÇ NO) kaynakta bağlanmıştır; ad benzerliğine bakılmaz
    var cBn = K.C(T, 'bagNo'), cSn = K.C(T, 'surecNo'), bagli = cBn >= 0, bySurec = {}, byNo = {};
    if (bagli) (donors || []).forEach(function (d) { if (d.tr && d.tr.surecNo != null) bySurec[d.tr.surecNo] = d; var n0 = DT.noAnahtar(d.dno) || bk(d.dno); if (n0) (byNo[n0] = byNo[n0] || []).push(d); });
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
      var tarih = gun(a('tarih')), kalem = up(st('kalem')), tur = BK.harcamaTur(kalem, st('not')), c, d;
      if (bagli) {
        var sn = cSn >= 0 ? a('surecNo') : null, bn = DT.noAnahtar(st('bagNo')) || bk(st('bagNo'));
        d = sn != null && bySurec[sn] ? bySurec[sn] : bn && byNo[bn] ? yakin(byNo[bn], tarih) : null;
        if (up(st('bagAd'))) isim = up(st('bagAd'));   // bağlanan bağışçının kartındaki ad (kaynak gider satırında ad küçük harfle, kimi kez eksik yazılıdır)
      } else { c = byAd[adK(isim)] || []; d = c.length ? yakin(c, tarih) : null; }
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
  /** Türkiye tablolarındaki T.C. no’lar: bağışçı no → T.C. no (eşleşme tablosu, BAĞIŞÇI kartları, Mihmandarlık tablosu; bir kez kurulup saklanabilir) */
  BK.tcMap = function (tab, kisi) {
    var TK = root.TK, K = root.KT; if (!TK) return null;
    var alan = function (T, a) { return T ? { tc: T.tc, no: function (i) { return K.alan(T, i, a); } } : null; };
    return TK.dizin([alan(tab.es, 'unit'), kisi && kisi.tc && root.VK ? { tc: kisi.tc, no: (function (c) { return function (i) { return root.VK.al(kisi, i, c); }; })(root.VK.C(kisi, 'BAĞIŞÇI NO')) } : null, alan(tab.mih, 'barkod')]).tc;
  };
  /** eşleşme kaydında T.C. no’su yazılı olmayan bağışçıların kimliği: [[bağışçı no (12 rakam), T.C. no, doğum tarihi | null]]
   *  numaralar: bölgenin donör süreçleri ve (cihazda alınırken) cihazdaki kayıtların numaraları. Yalnız sorulan numaralar verilir. */
  function kimlikListe(numaralar, kayitlar, tcMap, kisi) {
    var TK = root.TK, var_ = {}, out = []; if (!TK || !tcMap || !tcMap.size) return out;
    kayitlar.forEach(function (r) { if (r.kb && r.kb.tc) var_[TK.no(r.unit)] = 1; });
    numaralar.forEach(function (x) {
      var no = TK.no(x), tc = no && !var_[no] ? tcMap.get(no) : ''; if (!tc) return;
      var k = kisi && root.VK ? root.VK.bagisci(kisi, x) : null;
      var_[no] = 1; out.push([no, tc, k && k.dogT != null ? k.dogT : null]);
    });
    return out;
  }
  /** bölge paketi (bütünlük özeti BK.metin’de eklenir) · tab: { es, mih, mali } (olmayan null) · o: { today, uid, surum, zaman, kisi: BAĞIŞÇI tablosu, no: [cihazdaki bağışçı numaraları] } */
  BK.kur = function (tab, b, o) {
    o = o || {};
    var R = BK.bolge(b); if (!R) throw new Error('Bölge bulunamadı');
    var merkez = DT.merkezVarsayilan(R.kod), es = null, dn = null, hr = null, kaynak = {}, tcM = o.tcMap || BK.tcMap(tab, o.kisi);
    var bilgi = function (T) { var z = T ? { dosya: S(T.dosya), zaman: T.zaman || null, kayit: T.n } : null; if (z && T.vk) z.vk = T.vk; return z; };
    if (tab.es) { merkez.kbm = BK.kbmListe(tab.es, b, merkez.kbm); es = BK.esKayitlar(tab.es, b, { kbm: merkez.kbm, uid: o.uid, kisi: o.kisi, tcMap: tcM }); kaynak.es = bilgi(tab.es); }
    if (tab.mih) { dn = BK.donorler(tab.mih, b, { today: o.today, uid: o.uid }); kaynak.mih = bilgi(tab.mih); }
    if (tab.mali) { hr = BK.harcamalar(tab.mali, b, dn ? dn.donors : [], { uid: o.uid }); kaynak.mali = bilgi(tab.mali); }
    var L = { personel: dn ? dn.personel.kendi : [], bolgePersonel: dn ? dn.personel.diger : [],
      hastane: dn ? dn.hastane.map(function (x) { return x[0]; }) : [], nakil: dn ? dn.nakil : [] };
    var kimlik = kimlikListe((dn ? dn.donors.map(function (d) { return d.dno; }) : []).concat(o.no || []), es ? es.kayitlar : [], tcM, o.kisi);
    return { tur: BK.TUR, surum: BK.SURUM, bolge: { kod: R.kod, gvm: R.gvm, ad: R.ad }, olusturma: o.zaman || new Date().toISOString(), uygulama: S(o.surum), kaynak: kaynak, kimlik: kimlik.length ? kimlik : undefined,
      merkez: merkez, listeler: L, eslesme: { kayitlar: es ? es.kayitlar : [], bas: es ? es.bas : 2015 }, donors: dn ? dn.donors : [], harcama: hr ? hr.harcama : [],
      ozet: { eslesme: es ? es.kayitlar.length : 0, esSay: es ? es.say : null, donor: dn ? dn.donors.length : 0, donorSay: dn ? dn.say : null, harcama: hr ? hr.harcama.length : 0, harcamaSay: hr ? hr.say : null,
        personel: L.personel.length, hastane: L.hastane.length } };
  };
  /** paketin dosya metni: yedekle aynı bütünlük özeti (her kümenin kayıt sayısı ve SHA-256’sı) */
  // Bütünlük özeti yedeğinkiyle aynı hesaplanır ama şema adı farklıdır: paketi “Yedekten yükle” ile seçen eski sürüm (1.0.102–1.0.106)
  // dosyayı yedek sanıp cihazdaki verinin yerine koymaz, “özet tanınmadı” diye reddeder ve şema adındaki uyarıyı gösterir.
  BK.SEMA = 'donortakip-kurulum/1 · bölge kurulum paketi: Donör Takip 1.0.107 ve sonrası gerekir';
  // Bölge bildirimi (bölüm 8) aynı biçimde, ters yöndeki pakettir; türü ve şema adı ayrıdır: biri öbürünün yerine yüklenemez.
  BK.BILDIRIM = 'donortakip-bolge-bildirimi';
  BK.BILDIRIM_SEMA = 'donortakip-bildirim/1 · bölge bildirimi: Donör Takip 1.0.108 ve sonrası gerekir';
  BK.metin = function (p, meta) {
    var q = JSON.parse(JSON.stringify(p));
    delete q._butunluk;
    q._butunluk = root.IA.butunluk(q, meta || { surum: p.uygulama, zaman: p.olusturma });
    q._butunluk.sema = p.tur === BK.BILDIRIM ? BK.BILDIRIM_SEMA : BK.SEMA;
    return JSON.stringify(q);
  };
  /** { ok, hata, bolge, butunluk } · bütünlük özeti olmayan ya da tutmayan paket reddedilir */
  BK.dogrula = function (p) { return paketDogrula(p, BK.TUR, BK.SEMA, 'bölge kurulum paketi'); };
  BK.bildirimDogrula = function (p) { return paketDogrula(p, BK.BILDIRIM, BK.BILDIRIM_SEMA, 'bölge bildirimi'); };
  function paketDogrula(p, TUR, SEMA, ad) {
    if (!p || p.tur !== TUR) return { ok: false, hata: 'Bu dosya bir ' + ad + ' değil' };
    if (!(p.surum >= 1) || p.surum > BK.SURUM) return { ok: false, hata: 'Paket bu sürümle okunamıyor (paket sürümü ' + S(p.surum) + '); uygulamayı güncelleyin' };
    var R = p.bolge && BK.bolgeBul(p.bolge.kod);
    if (!R) return { ok: false, hata: 'Paketin bölgesi tanınmadı' };
    if (!p.eslesme || !Array.isArray(p.eslesme.kayitlar) || !Array.isArray(p.donors) || !Array.isArray(p.harcama) || !p.listeler) return { ok: false, hata: 'Paket eksik (kayıt kümelerinden biri yok)' };
    var b = p._butunluk;
    if (!b || !b.kumeler) return { ok: false, hata: 'Pakette bütünlük özeti yok' };
    if (b.sema !== SEMA) return { ok: false, hata: 'Paketin bütünlük özeti tanınmadı; uygulamayı güncelleyin' };
    var q = {}; Object.keys(p).forEach(function (k) { q[k] = p[k]; });
    q._butunluk = { sema: root.IA.SEMA, kumeler: b.kumeler };
    var bd = root.IA.dogrula(q);
    if (!bd.ok) return { ok: false, hata: 'Paket alındıktan sonra değişmiş ya da bozulmuş', ayrinti: bd.hatalar };
    return { ok: true, bolge: R, butunluk: bd };
  }

  /* ================= 6. BÖLGE CİHAZINDA: ÖNİZLEME ve UYGULAMA ================= */
  // donör süreci eşleştirme (bire bir): donör no + hasta kodu › ad soyad + hasta kodu › (hasta kodu birinde yoksa) donör no + aynı tarih.
  // Aynı donörün aynı hastaya 2., 3. toplaması ve DLİ’si ayrı süreçtir (1.0.128): önce tarihi tutan eşlenir, kesin ayrı toplama (TPL.ayri) eşlenmez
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
      var grup = {}, sira = new Map();
      yeni.forEach(function (d, i) { if (es[i]) return; var k = ad[0](d); if (!k || !dizin[k]) return; sira.set(d, i); (grup[k] = grup[k] || []).push(d); });
      Object.keys(grup).forEach(function (k) {
        root.TPL.eslestir(dizin[k], grup[k], true, ad[1]).forEach(function (c) { kul[c[0].id] = 1; es[sira.get(c[1])] = 1; cift.push(c); });
      });
    });
    return { cift: cift, yeniler: yeni.filter(function (d, i) { return !es[i]; }) };
  }
  BK.donorEsle = donorEsle;
  /** var olan donör sürecinde paketten dolacak alanlar: yalnız cihazda boş, pakette dolu olanlar (1.0.108).
   *  Türkiye tablosunda sonradan yazılan sağlık kontrolü ve toplama tarihi, yöntem, toplama merkezi, nakil merkezi bölgeye böyle ulaşır.
   *  G-CSF başlangıcı doldurulmaz: bölgede boşsa uygulama aşı takvimini toplama tarihinden kendi kurar; elle girilen tarih bölgenin kararıdır.
   *  Sürecin durduğu bilgisi (iptal, red, vazgeçme, erteleme) Açıklama’dadır: yalnız cihazdaki Açıklama boşsa yazılır. */
  var DN_DOLDUR = ['sk', 'top', 'yontem', 'hastane', 'bolge', 'hk', 'ikamet'];
  var dnBos = function (d, f) { return d[f] == null || S(d[f]).trim() === ''; };
  function donorDolacak(o, r) {
    var L = DN_DOLDUR.filter(function (f) { return dnBos(o, f) && !dnBos(r, f); });
    if (dnBos(o, 'aciklama') && DT.durmaBayrak(S(r.aciklama)).stopped) L.push('aciklama');
    return L;
  }
  var hrAnahtar = function (h, adOf) { return [adK(adOf(h)), h.tarih == null ? '' : h.tarih, (Math.round((+h.tutar || 0) * 100) / 100).toFixed(2), bk(h.detay)].join('|'); };
  var ES_DOLDUR = ['ad', 'cins', 'gvm', 'kbm', 'alim', 'oran', 'yas', 'tur', 'devirT', 'numune', 'nDurum', 'durum', 'neden', 'not', 'surec', 'dtlT', 'hasta', 'red', 'redT', 'redSure'];
  // bağlı alanlar: anlamı başka bir alana bağlı olan bilgi, bölgedeki kayıt o alanda paketle aynı şeyi söylüyorsa doldurulur
  //   numune tarihi, süreç adımı, DTL teslim tarihi → numune durumu · neden → sonuç (durum) · devir tarihi → devir durumu
  var ES_BAGLI = { numune: 'nDurum', surec: 'nDurum', dtlT: 'nDurum', neden: 'durum', devirT: 'devir', red: 'durum', redT: 'red', redSure: 'red' }, ES_CELISKI = ['nDurum', 'durum', 'devir'], YAKIN_GUN = 31;
  // sonuç ve neden adıyla karşılaştırılır: tablodaki “Bağışçı Vazgeçti” ile bölgedeki “Vazgeçme” aynıdır (docs/es-neden.md)
  var esDeger = function (f, v) { return bk(f === 'durum' ? root.ES.sonucAd(v) : f === 'neden' ? root.ES.nedenAd(v) : v); };
  // iki kayıtta alan aynı mı; sonuçta nedeniyle birlikte okunan ad da sayılır (bölgede Sistem İnaktivasyonu, tabloda bağışçı kaynaklı + Tıbbi Red: aynı)
  var esAyni = function (f, o, r) { return esDeger(f, o[f]) === esDeger(f, r[f]) || (f === 'durum' && root.ES.sonuc(o) === root.ES.sonuc(r)); };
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
  // kişi bilgileri: yalnız boş olan T.C. no ve doğum tarihi dolar; bölgede yazılı olan değişmez
  var KB_DOLDUR = ['tc', 'dogT'];
  function kbDolacak(o, r) { return r.kb ? KB_DOLDUR.filter(function (f) { return r.kb[f] != null && r.kb[f] !== '' && (!o.kb || o.kb[f] == null || o.kb[f] === ''); }) : []; }
  // paketteki kişiler: bağışçı no → { tc, dogT } (eşleşme kayıtlarından, sonra kimlik listesinden)
  function kimlikDizin(p) {
    var M = new Map(), TK = root.TK; if (!TK) return M;
    p.eslesme.kayitlar.forEach(function (r) { var no = r.kb && r.kb.tc ? TK.no(r.unit) : ''; if (no && !M.has(no)) M.set(no, { tc: r.kb.tc, dogT: r.kb.dogT }); });
    (Array.isArray(p.kimlik) ? p.kimlik : []).forEach(function (z) { if (Array.isArray(z) && TK.no(z[0]) && TK.oku(z[1]) && !M.has(TK.no(z[0]))) M.set(TK.no(z[0]), { tc: TK.oku(z[1]), dogT: isNum(z[2]) ? z[2] : null }); });
    return M;
  }
  // cihazdaki kayda (paketteki eşi olmasa da) kişisinin numarasından dolacak alanlar; kayıtta başka bir T.C. no yazılıysa hiçbiri dolmaz
  function kimlikDolacak(M, o, r) {
    var k = M.size ? M.get(root.TK.no(o.unit)) : null; if (!k || (o.kb && o.kb.tc && o.kb.tc !== k.tc)) return [];
    var es = r ? kbDolacak(o, r) : [];
    return kbDolacak(o, { kb: k }).filter(function (f) { return es.indexOf(f) < 0; }).map(function (f) { return [f, k[f]]; });
  }
  // eşleşme kaydı olmayan donörlerin T.C. no’su (es.kimlik: { numara: T.C. no }): eşleşme verisinin yanında durur, bölge bildirimine girmez
  function kimlikYeni(M, donors, kayitlar, eski) {
    var TK = root.TK, var_ = {}, out = []; if (!M.size) return out;
    kayitlar.forEach(function (r) { if ((r.kb && r.kb.tc) || M.has(TK.no(r.unit))) var_[TK.no(r.unit)] = 1; });
    donors.forEach(function (d) { var no = TK.no(d.dno), k = no && !var_[no] && !(eski && eski[no]) ? M.get(no) : null; if (k) { var_[no] = 1; out.push([no, k.tc]); } });
    return out;
  }
  var esCeliski = function (o, r) { return ES_CELISKI.some(function (f) { return !esBos(o, f) && !esBos(r, f) && !esAyni(f, o, r); }); };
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
    var KM = kimlikDizin(p), esli = new Set();
    EE.cift.forEach(function (c) {
      esli.add(c[0]);
      var A = esDolacak(c[0], c[1]).concat(kbDolacak(c[0], c[1]).map(function (f) { return 'kb.' + f; }), kimlikDolacak(KM, c[0], c[1]).map(function (z) { return 'kb.' + z[0]; }));
      if (c[0].kb && c[0].kb.tc && c[1].kb && c[1].kb.tc && c[0].kb.tc !== c[1].kb.tc) E.tcFarkli = (E.tcFarkli || 0) + 1;
      if (A.length) { E.doldur++; E.alan += A.length; A.forEach(function (f) { E.alanlar[f] = (E.alanlar[f] || 0) + 1; }); }
      if (c[2]) E.yakin++;
      if (esCeliski(c[0], c[1])) E.celiski++;
    });
    // paketteki eşi olmayan kayıtlar da kişisinin numarasından dolar
    ((es && es.kayitlar) || []).forEach(function (o) {
      if (esli.has(o)) return;
      var A = kimlikDolacak(KM, o, null); if (!A.length) return;
      E.doldur++; E.alan += A.length; A.forEach(function (z) { E.alanlar['kb.' + z[0]] = (E.alanlar['kb.' + z[0]] || 0) + 1; });
    });
    E.tc = p.eslesme.kayitlar.filter(function (r) { return r.kb && r.kb.tc; }).length;
    E.tcYeni = EE.yeniler.filter(function (r) { return r.kb && r.kb.tc; }).length;
    P.es = E;
    var DE = donorEsle(state.donors || [], p.donors);
    P.donor = { paket: p.donors.length, yeni: DE.yeniler.length, var: DE.cift.length, doldur: 0, alan: 0, alanlar: {}, durdu: 0 };
    DE.cift.forEach(function (c) {
      var A = donorDolacak(c[0], c[1]);
      if (A.length) { P.donor.doldur++; P.donor.alan += A.length; A.forEach(function (f) { P.donor.alanlar[f] = (P.donor.alanlar[f] || 0) + 1; if (f === 'aciklama') P.donor.durdu++; }); }
    });
    P.kimlik = kimlikYeni(KM, (state.donors || []).concat(DE.yeniler), ((es && es.kayitlar) || []).concat(EE.yeniler), es && es.kimlik).length;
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
    P.degisiklik = E.yeni + E.doldur + P.kimlik + P.donor.yeni + P.donor.doldur + H.yeni + P.personel + P.digerPersonel + P.hastane + (P.merkez === 'yok' ? 1 : P.kbm);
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
    var EE = esEsle(e.kayitlar, p.eslesme.kayitlar), KM = kimlikDizin(p);
    EE.cift.forEach(function (c) {
      var oo = c[0], r = c[1];
      esDolacak(oo, r).forEach(function (f) { oo[f] = r[f]; });
      kbDolacak(oo, r).forEach(function (f) { oo.kb = oo.kb || {}; oo.kb[f] = r.kb[f]; });
      if (!oo.tr && r.tr) oo.tr = kopya(r.tr);
    });
    e.kayitlar.forEach(function (oo) { kimlikDolacak(KM, oo, null).forEach(function (z) { oo.kb = oo.kb || {}; oo.kb[z[0]] = z[1]; }); });   // kişisinin numarasından
    EE.yeniler.forEach(function (r0) { var r = kopya(r0); while (idVar[r.id]) r.id = uid(); idVar[r.id] = 1; e.kayitlar.push(r); });
    e.kaynak = e.kaynak || ('Kurulum paketi · ' + p.bolge.ad); e.tarih = Date.now();
    // donör süreçleri: cihazda olmayanlar eklenir; var olan süreçte yalnız boş alanlar dolar (donorDolacak), dolu alan değişmez
    s.donors = s.donors || [];
    var DE = donorEsle(s.donors, p.donors), harita = {}, kim = {};
    s.donors.forEach(function (d) { kim[d.id] = 1; });
    DE.cift.forEach(function (c) {
      var oo = c[0], r = c[1];
      harita[r.id] = oo.id;
      donorDolacak(oo, r).forEach(function (f) { oo[f] = r[f]; if (f === 'aciklama' && oo.durTarih == null && r.durTarih != null) oo.durTarih = r.durTarih; });
      if (!oo.tr && r.tr) oo.tr = kopya(r.tr);
    });
    DE.yeniler.forEach(function (d0) { var d = kopya(d0); while (kim[d.id]) d.id = uid(); kim[d.id] = 1; harita[d0.id] = d.id; s.donors.push(d); });
    var KY = kimlikYeni(KM, s.donors, e.kayitlar, e.kimlik); if (KY.length) { e.kimlik = e.kimlik || {}; KY.forEach(function (z) { e.kimlik[z[0]] = z[1]; }); }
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

  /* ================= 8. BÖLGE BİLDİRİMİ: bölgenin güncel kayıtları Koordinasyon’a döner =================
   * Kurulum paketinin ters yöndeki eşi, aynı biçimde (merkez, listeler, eslesme, donors, harcama, ozet). Koordinasyon bununla bölgenin
   * güncel halini görür (“Bölgeye gir”) ve Türkiye verisiyle karşılaştırır (mutabakat, bölüm 9). Dosya: DonorTakip_Bildirim_<KOD>_<tarih>.json
   * Girenler  : eşleşme kayıtları, donör süreçleri, harcamalar, listeler, merkez ayarı; “islem” altında bölgenin günlük işleyişi
   *              (görev ve taşıma kayıtları, ek işler, ajanda, plan notları, gün içi takip, son izlem, yemek kartı): Koordinasyon
   *              “Bölgeye gir” dediğinde bölgenin gördüğünü görsün diye. Mutabakat yalnız eşleşme, süreç ve harcamayı karşılaştırır.
   * Girmeyenler: Personel Mesai, ayarlar (rol kilidi, hatırlatma, Power BI, Excel şablonu), içe aktarma kaydı, geri dönüş noktaları,
   *              Değişiklik Kaydı, donör geçmişi, eşleşme kaydındaki kişi bilgileri (r.kb: T.C. Kimlik No, telefon, adres, ilişkili kişi…; KB.cikar).
   * Bildirim ad soyad içerir: yalnız Koordinasyon’a gider. Genel Müdürlüğe giden isimsiz merkez paketi (js/turkiye.js) bundan ayrıdır. */
  var BILDIRIM_ISLEM = ['overrides', 'ekGorevler', 'ekKons', 'ajanda', 'planNotlar', 'gorevKayit', 'tasimaKayit', 'kapanis', 'isTakip', 'giPlan', 'izlem', 'ilEslesme', 'yemekKart'];
  // kişi bilgileri bölgede kalır; KB yüklenmemiş olsa da silinir
  var kisisiz = function (r) { if (!r || (!r.kb && !r.redAc && !r.nedenAc)) return r; var c = Object.assign({}, r); delete c.kb; if (c.redAc) c.redAc = ''; if (c.nedenAc) c.nedenAc = ''; return c; };
  BK.bildirimAdi = function (kod, today) { return 'DonorTakip_Bildirim_' + kod + '_' + DT.iso(today) + '.json'; };
  /** bölge cihazında: durum + eşleşme verisi → bildirim paketi (bütünlük özeti BK.metin’de eklenir) · o: { surum, zaman } */
  BK.bildirim = function (state, es, o) {
    o = o || {};
    var m = state && state.settings && state.settings.merkez ? DT.merkezNormal(state.settings.merkez) : null;
    if (!m) throw new Error('Bu cihazın merkezi seçilmemiş');
    var R = BK.bolgeBul(m.kod) || BK.bolgeBul(m.gvm);
    if (!R) throw new Error('Bu cihazın merkezi 18 bölgeden biri değil (' + S(m.kod) + ')');
    var L = state.lists || {}, K = (es && es.kayitlar) || [], D = state.donors || [], H = state.harcama || [], islem = {};
    BILDIRIM_ISLEM.forEach(function (k) { if (state[k] != null) islem[k] = kopya(state[k]); });
    return { tur: BK.BILDIRIM, surum: BK.SURUM, bolge: { kod: R.kod, gvm: R.gvm, ad: R.ad }, olusturma: o.zaman || new Date().toISOString(), uygulama: S(o.surum),
      merkez: kopya(m),
      listeler: { personel: (L.personel || []).slice(), bolgePersonel: kopya(L.bolgePersonel || []), hastane: (L.hastane || []).map(function (x) { return x && x.ad; }).filter(Boolean), nakil: [] },
      listeTam: kopya(L), eslesme: { kayitlar: kopya(K.map(kisisiz)), bas: (es && es.bas) || 2015 }, donors: kopya(D), harcama: kopya(H), islem: islem,
      ozet: { eslesme: K.length, donor: D.length, harcama: H.length, personel: (L.personel || []).length } };
  };
  /** Koordinasyon’da: bildirimden bölgenin durumu, kayıtlar olduğu gibi (eşleştirme ve eleme yapılmaz) → { state, es } */
  BK.bildirimDurum = function (p, varsayilan) {
    var s = DT.newState(varsayilan);
    s.settings = s.settings || {}; s.settings.merkez = kopya(p.merkez);
    BK.bolgeListeleri(s.lists, p.merkez, varsayilan);
    s.lists.personel = (p.listeler.personel || []).slice();
    s.lists.bolgePersonel = kopya(p.listeler.bolgePersonel || []);
    var hs = s.lists.hastane = s.lists.hastane || [];
    (p.listeler.hastane || []).forEach(function (ad) { if (!hs.some(function (x) { return DT.eqi(x && x.ad, ad); })) hs.push({ ad: ad, prog: ad }); });
    if (p.listeTam && typeof p.listeTam === 'object') s.lists = Object.assign(s.lists, kopya(p.listeTam));   // bölgenin kendi listeleri (hastane yazılışları, program başlıkları, tatiller)
    if (p.islem && typeof p.islem === 'object') BILDIRIM_ISLEM.forEach(function (k) { if (p.islem[k] != null) s[k] = kopya(p.islem[k]); });
    s.donors = kopya(p.donors); s.harcama = kopya(p.harcama);
    return { state: s, es: { kayitlar: kopya(p.eslesme.kayitlar), bas: p.eslesme.bas || 2015, kaynak: 'Bölge bildirimi · ' + p.bolge.ad, tarih: Date.now() } };
  };

  /* ================= 9. MUTABAKAT: Türkiye verisinin bölge dilimi ↔ bölgenin bildirimi =================
   * İki taraf aynı kayıtları ayrı ayrı tutar; mutabakat farkı kayıt kayıt çıkarır, hiçbir şeyi değiştirmez.
   *   yalnız Türkiye’de   : bölgede olmayan kayıt (bölge güncel paketi yüklememiş ya da kaydı silmiş)
   *   yalnız bölgede      : Türkiye tablosunda olmayan kayıt (tabloya işlenmemiş)
   *   bölgede bilgi var   : bölgede dolu, Türkiye’de boş alan (Türkiye tablosuna işlenecek bilgi: bölüm 10)
   *   çelişki             : iki tarafta da dolu ve farklı
   *   gün farkı           : aynı işlemin tarihi iki tarafta en çok MUT_GUN gün farklı yazılmış; çelişki sayılmaz, ayrı listelenir
   *                         (gerçek tablolarda numune tarihlerinin çoğu bir iki gün farklıdır: bölge alındığı günü, Türkiye tablosu işlendiği günü yazar)
   *   Türkiye’de bilgi var: Türkiye’de dolu, bölgede boş (bölgeye güncel paketle gider; eşleşmede yalnız sayılır)
   * Eşleşme kayıtları esEsle ile (Unit No + talep tarihi; en çok 31 gün farklıysa aynı kayıt), donör süreçleri donorEsle ile,
   * harcamalar ad soyad + tarih + tutar + türle eşlenir. Karşılaştırma bölgenin sözlüğüyle yapılır: Türkiye dilimi önce bölge biçimine
   * çevrilir (BK.esKayitlar), böylece devir iki tarafta aynı gözden okunur.
   * Karşılaştırma kuralları:
   *  - bağlı alan, bağlı olduğu alan çelişiyorsa ayrıca sayılmaz (numune ve DTL tarihi ← numune durumu · neden ← sonuç · devir tarihi ← devir)
   *  - devir durumu çelişen kayıtta yalnız devir, talep tarihi ve hasta kodu karşılaştırılır (iki taraf kayda farklı yerden bakıyor)
   *  - bölgenin başka bölgeye devrettiği kayıtta numune ve sonuç karşılaştırılmaz: o bilgiler devralan bölgededir
   *  - “Neden” serbest yazıdır: yalnız var mı diye bakılır, yazılış farkı çelişki değildir · hasta kodu yazılış farkı gözetmeden karşılaştırılır
   *  - devir olmayan kayıtta devir tarihi karşılaştırılmaz (bölge tablosunda devirsiz kayıtta tarih kalmış olabiliyor)
   *  - bağlı merkez (devirle gelen kayıtta Türkiye tablosunda yoktur) ve süreç adımı (bölgenin kendi iş akışı) karşılaştırılmaz */
  var MUT_GUN = 7;
  // [alan, ad, tür] · tür: 't' tarih · 'm' serbest yazı · 'k' kod · '' listeden değer. Bağlı alan, bağlı olduğu alandan SONRA gelmelidir.
  var MUT_ES = [['devir', 'Devir durumu', ''], ['devirT', 'Devir tarihi', 't'], ['talep', 'Talep tarihi', 't'], ['nDurum', 'Numune durumu', ''], ['numune', 'Numune tarihi', 't'], ['dtlT', 'DTL teslim tarihi', 't'],
    ['durum', 'Sonuç', ''], ['neden', 'Neden', 'm'], ['red', 'Red durumu', ''], ['hasta', 'Hasta kodu', 'k']];
  var MUT_DONOR = [['durdu', 'Süreç durumu', ''], ['sk', 'Sağlık kontrolü', 't'], ['top', 'Toplama tarihi', 't'], ['asiManual', 'G-CSF başlangıcı', 't'], ['yontem', 'Yöntem', ''], ['hastane', 'Toplama merkezi', 'm']];
  var MUT_BAGLI = { devirT: 'devir', numune: 'nDurum', dtlT: 'nDurum', neden: 'durum', red: 'durum' };
  BK.MUT_GUN = MUT_GUN; BK.MUT_ES = MUT_ES; BK.MUT_DONOR = MUT_DONOR;
  var degerYaz = function (tur, v) { return v == null || v === '' ? '' : tur === 't' && isNum(v) ? DT.fmt(v) : S(v); };
  function alanFark(alanlar, o, t, bosMu, atla) {
    var bf = [], cl = [], gn = [], tf = [], cel = {};
    alanlar.forEach(function (a) {
      var f = a[0], tur = a[2];
      if ((atla && atla[f]) || (MUT_BAGLI[f] && cel[MUT_BAGLI[f]])) return;
      var ob = bosMu(o, f), tb = bosMu(t, f);
      if (ob && tb) return;
      if (!ob && tb) { bf.push({ alan: f, ad: a[1], bolge: degerYaz(tur, o[f]), turkiye: '' }); return; }
      if (ob && !tb) { tf.push({ alan: f, ad: a[1], bolge: '', turkiye: degerYaz(tur, t[f]) }); return; }
      var x = o[f], y = t[f], kayit = { alan: f, ad: a[1], bolge: degerYaz(tur, x), turkiye: degerYaz(tur, y) };
      if (tur === 'm') return;
      if (tur === 't' && isNum(x) && isNum(y)) {
        if (x === y) return;
        kayit.gun = x - y;   // + : bölgedeki tarih daha geç
        if (Math.abs(x - y) <= MUT_GUN) { gn.push(kayit); return; }
      } else if (tur === 'k' ? DT.hkAnahtar(x) === DT.hkAnahtar(y) : esAyni(f, o, t)) return;
      cel[f] = 1; cl.push(kayit);
    });
    return { bolgede: bf, celiski: cl, gun: gn, turkiyede: tf };
  }
  /** tab: Koordinasyon’un Türkiye tabloları (olmayan null) · b: bölge sırası · bil: bölgenin bildirimi (doğrulanmış) · o: { today }
   *  → { bolge, bildirim: zaman, es, donor, harcama, fark } · fark = yalnız Türkiye’de + yalnız bölgede + bölgede bilgi var + çelişki
   *  es / donor: { var: tablo var mı, turkiye, bolge, ortak, yakin, yalnizTurkiye: [{ t, satir }], yalnizBolge: [{ o }],
   *    bolgede / celiski / gun: [{ o, t, satir, alanlar: [{ alan, ad, bolge, turkiye, gun }] }], turkiyede: sayı, turkiyedeL: [] (yalnız donor) }
   *  o: bölgedeki kayıt, t: Türkiye dilimindeki kayıt (bölge biçiminde), satir: Türkiye tablosundaki satır sırası (KT.al ile okunur)
   *  harcama: { var, turkiye, bolge, turkiyeTutar, bolgeTutar, ortak, yalnizTurkiye: [{ t, ad }], yalnizBolge: [{ o, ad }] } */
  BK.mutabakat = function (tab, b, bil, o) {
    o = o || {};
    var R = BK.bolge(b), M = { bolge: R, bildirim: bil.olusturma, fark: 0 };
    var sirala = function (L, tarih) { return L.sort(function (x, y) { return (tarih(y) || 0) - (tarih(x) || 0); }); };
    var say = function (X) { return X.yalnizTurkiye.length + X.yalnizBolge.length + X.bolgede.length + X.celiski.length; };
    // ---- eşleşme ----
    if (tab && tab.es) {
      var kbmL = BK.kbmListe(tab.es, b, (bil.merkez && bil.merkez.kbm) || DT.merkezVarsayilan(R.kod).kbm), E = BK.esKayitlar(tab.es, b, { kbm: kbmL, uid: function () { return 'm'; } });
      var sat = new Map(); E.kayitlar.forEach(function (r, j) { sat.set(r, E.satirlar[j]); });
      var bK = bil.eslesme.kayitlar, EE = esEsle(bK, E.kayitlar), esl = new Set(), DY = bk('Devir Yapılan GVM'), DG = bk('Devreden GVM');
      var X = { var: true, turkiye: E.kayitlar.length, bolge: bK.length, ortak: EE.cift.length, yakin: 0, yalnizTurkiye: [], yalnizBolge: [], bolgede: [], celiski: [], gun: [], turkiyede: 0 };
      var DEVIR_ATLA = { devirT: 1, nDurum: 1, numune: 1, dtlT: 1, durum: 1, neden: 1, red: 1 }, GIDEN_ATLA = { nDurum: 1, numune: 1, dtlT: 1, durum: 1, neden: 1, red: 1 }, YOK_ATLA = { devirT: 1 };
      EE.cift.forEach(function (c) {
        var oo = c[0], t = c[1], s0 = sat.get(t);
        esl.add(oo); if (c[2]) X.yakin++;
        var dvO = esBos(oo, 'devir') ? '' : bk(oo.devir), dvT = esBos(t, 'devir') ? '' : bk(t.devir);
        var atla = dvO && dvT && dvO !== dvT ? DEVIR_ATLA : dvT === DY ? GIDEN_ATLA : dvT === DG ? null : YOK_ATLA;   // devir olmayan kayıtta devir tarihi aranmaz
        var F = alanFark(MUT_ES, oo, t, esBos, atla);
        if (F.turkiyede.length) X.turkiyede++;
        if (F.bolgede.length) X.bolgede.push({ o: oo, t: t, satir: s0, alanlar: F.bolgede });
        if (F.celiski.length) X.celiski.push({ o: oo, t: t, satir: s0, alanlar: F.celiski });
        if (F.gun.length) X.gun.push({ o: oo, t: t, satir: s0, alanlar: F.gun });
      });
      EE.yeniler.forEach(function (r) { X.yalnizTurkiye.push({ t: r, satir: sat.get(r) }); });
      bK.forEach(function (r) { if (!esl.has(r)) X.yalnizBolge.push({ o: r }); });
      var tE = function (x) { return (x.o || x.t).talep; };
      [X.yalnizTurkiye, X.yalnizBolge, X.bolgede, X.celiski, X.gun].forEach(function (L) { sirala(L, tE); });
      M.es = X; M.fark += say(X);
    } else M.es = { var: false };
    // ---- donör süreçleri ----
    if (tab && tab.mih) {
      var Dn = BK.donorler(tab.mih, b, { today: o.today, uid: function () { return 'm'; } }), satD = new Map();
      Dn.donors.forEach(function (d, j) { d.id = 'm' + j; satD.set(d, Dn.satirlar[j]); });
      var bD = bil.donors, DE = donorEsle(bD, Dn.donors), eslD = new Set();
      var Y = { var: true, turkiye: Dn.donors.length, bolge: bD.length, ortak: DE.cift.length, yakin: 0, yalnizTurkiye: [], yalnizBolge: [], bolgede: [], celiski: [], gun: [], turkiyede: 0, turkiyedeL: [] };
      var gor = function (d) {
        var f = DT.durmaBayrak(S(d.aciklama));
        return { durdu: !f.stopped ? '' : f.iptal ? 'İptal' : f.red ? 'Red' : f.vazgec ? 'Vazgeçti' : 'Ertelendi', sk: d.sk, top: d.top, asiManual: DT.yontemTur(d.yontem) === 'dli' ? null : d.asiManual, yontem: DT.yontemAd(d.yontem), hastane: d.hastane };
      };
      DE.cift.forEach(function (c) {
        eslD.add(c[0]);
        var F = alanFark(MUT_DONOR, gor(c[0]), gor(c[1]), dnBos, null), s0 = satD.get(c[1]), koy = function (L, A) { if (A.length) L.push({ o: c[0], t: c[1], satir: s0, alanlar: A }); };
        if (F.turkiyede.length) Y.turkiyede++;
        koy(Y.bolgede, F.bolgede); koy(Y.celiski, F.celiski); koy(Y.gun, F.gun); koy(Y.turkiyedeL, F.turkiyede);
      });
      DE.yeniler.forEach(function (d) { Y.yalnizTurkiye.push({ t: d, satir: satD.get(d) }); });
      bD.forEach(function (d) { if (!eslD.has(d)) Y.yalnizBolge.push({ o: d }); });
      var tD = function (x) { var d = x.o || x.t; return d.top != null ? d.top : d.sk; };
      [Y.yalnizTurkiye, Y.yalnizBolge, Y.bolgede, Y.celiski, Y.gun, Y.turkiyedeL].forEach(function (L) { sirala(L, tD); });
      M.donor = Y; M.fark += say(Y);
      // ---- harcama (süreçlere bağlandığı için mihmandarlık tablosu da gerekir) ----
      if (tab.mali) {
        var Hr = BK.harcamalar(tab.mali, b, Dn.donors, { uid: function () { return 'm'; } }).harcama, tAd = {}, bAd = {};
        Dn.donors.forEach(function (d) { tAd[d.id] = d.ad; }); bD.forEach(function (d) { bAd[d.id] = d.ad; });
        var kT = function (h) { return hrAnahtar(h, function (x) { return x.ad || tAd[x.donorId] || ''; }); }, kB = function (h) { return hrAnahtar(h, function (x) { return x.ad || bAd[x.donorId] || ''; }); };
        var sy = {}, top = function (L) { return Math.round(L.reduce(function (a, h) { return a + (+h.tutar || 0); }, 0) * 100) / 100; };
        bil.harcama.forEach(function (h) { var k = kB(h); sy[k] = (sy[k] || 0) + 1; });
        var Z = { var: true, turkiye: Hr.length, bolge: bil.harcama.length, turkiyeTutar: top(Hr), bolgeTutar: top(bil.harcama), ortak: 0, yalnizTurkiye: [], yalnizBolge: [], bolgede: [], celiski: [], gun: [], turkiyede: 0 };
        Hr.forEach(function (h) { var k = kT(h); if (sy[k] > 0) { sy[k]--; Z.ortak++; } else Z.yalnizTurkiye.push({ t: h, ad: h.ad || tAd[h.donorId] || '' }); });
        bil.harcama.forEach(function (h) { var k = kB(h); if (sy[k] > 0) { sy[k]--; Z.yalnizBolge.push({ o: h, ad: h.ad || bAd[h.donorId] || '' }); } });
        var tH = function (x) { return (x.o || x.t).tarih; };
        sirala(Z.yalnizTurkiye, tH); sirala(Z.yalnizBolge, tH);
        M.harcama = Z; M.fark += say(Z);
      } else M.harcama = { var: false };
    } else { M.donor = { var: false }; M.harcama = { var: false }; }
    return M;
  };
  /** mutabakatın sayıları (liste ve durum satırı için; kayıt taşımaz) */
  BK.mutabakatOzet = function (M) {
    var s = function (X) { return X && X.var ? { turkiye: X.turkiye, bolge: X.bolge, ortak: X.ortak, yalnizTurkiye: X.yalnizTurkiye.length, yalnizBolge: X.yalnizBolge.length, bolgede: X.bolgede.length, celiski: X.celiski.length, gun: X.gun.length, turkiyede: X.turkiyede || 0 } : null; };
    return { fark: M.fark, bildirim: M.bildirim, es: s(M.es), donor: s(M.donor), harcama: s(M.harcama) };
  };

  /** mutabakat listesi tablo olarak (Excel’e verilir; çelişkiler bölgeyle bu listeyle konuşulur) · tab: satır numarası için Türkiye tabloları
   *  → { es | donor | harcama: { bas: [başlıklar], satirlar: [[…]] } } · tarih hücreleri { t: gün numarası } · alanı olan kayıt her alan için bir satır */
  var MUT_SINIF_AD = [['celiski', 'Çelişki'], ['bolgede', 'Bölgede bilgi var'], ['yalnizBolge', 'Yalnız bölgede'], ['yalnizTurkiye', 'Yalnız Türkiye’de'], ['gun', 'Gün farkı'], ['turkiyedeL', 'Türkiye’de var']];
  BK.mutabakatTablo = function (M, tab) {
    var K = root.KT, t = function (v) { return isNum(v) ? { t: v } : ''; }, out = {};
    var esOzet = function (r) { return [!root.ES.bos(r.nDurum) ? 'Numune: ' + r.nDurum : '', !root.ES.bos(r.durum) ? 'Sonuç: ' + root.ES.sonuc(r) : '', !root.ES.bos(r.devir) && bk(r.devir) !== bk('Devir Yok') ? r.devir : ''].filter(Boolean).join(' · '); };
    var TUR = { es: { kt: 'es', bas: ['Sınıf', 'Ad soyad', 'Unit No', 'Talep tarihi', 'Alan', 'Türkiye', 'Bölge', 'Gün farkı', 'Excel satırı'], kim: function (r) { return [yaz(r.ad), yaz(r.unit), t(r.talep)]; }, ozet: esOzet },
      donor: { kt: 'mih', bas: ['Sınıf', 'Ad soyad', 'Donör no', 'Toplama / SK tarihi', 'Alan', 'Türkiye', 'Bölge', 'Gün farkı', 'Excel satırı'], kim: function (r) { return [yaz(r.ad), yaz(r.dno), t(r.top != null ? r.top : r.sk)]; },
        ozet: function (r) { return [r.hk ? 'Hasta ' + r.hk : '', DT.durmaBayrak(S(r.aciklama)).stopped ? 'Süreç durmuş' : ''].filter(Boolean).join(' · '); } },
      harcama: { kt: 'mali', bas: ['Sınıf', 'Ad soyad', 'Harcama türü', 'Tarih', 'Alan', 'Türkiye', 'Bölge', 'Gün farkı', 'Excel satırı'], kim: function (r, x) { return [yaz(x.ad), yaz(r.detay), t(r.tarih)]; }, ozet: function (r) { return isNum(+r.tutar) ? Math.round(+r.tutar * 100) / 100 : ''; } } };
    Object.keys(TUR).forEach(function (a) {
      var Y = M && M[a], Z = TUR[a], T = tab && tab[Z.kt], L = [];
      if (!Y || !Y.var) return;
      MUT_SINIF_AD.forEach(function (sn) {
        (Y[sn[0]] || []).forEach(function (x) {
          var r = x.o || x.t, bas = [sn[1]].concat(Z.kim(r, x)), ex = x.satir != null && T ? K.satir(T, x.satir) : '';
          if (x.alanlar && x.alanlar.length) x.alanlar.forEach(function (al) { L.push(bas.concat([al.ad, al.turkiye, al.bolge, al.gun != null ? al.gun : '', ex])); });
          else L.push(bas.concat(['', x.t ? Z.ozet(x.t) : '', x.o ? Z.ozet(x.o) : '', '', ex]));
        });
      });
      out[a] = { bas: Z.bas, satirlar: L };
    });
    return out;
  };

  /* ================= 10. MUTABAKATTAN TÜRKİYE TABLOSUNA: bölgede yapılan iş Türkiye verisine döner =================
   * “Bölgede bilgi var” sınıfı (bölgede dolu, Türkiye’de boş) Türkiye eşleşme tablosuna işlenebilir. Kurallar:
   *  - yalnız BOŞ hücre doldurulur; dolu hücre değişmez. Tek ayrıcalık: sonuç sütununda “DTL Teslim Edildi” adım yazısı varsa
   *    bölgedeki sonuç onun yerine yazılır (sütun adımı da sonucu da taşır; sonuç adımdan sonra gelir)
   *  - numune durumu ve sonuç yalnız sütunda zaten kullanılan bir değerse yazılır (tabloya yeni kategori sokulmaz)
   *  - hasta kodu yalnız kod biçimindeyse yazılır (ad soyad ya da kimlik numarası tabloya taşınmaz)
   *  - sonuç boş kalacaksa neden, tabloda devir olmayan satıra devir tarihi yazılmaz · kaydın tablo denetimi (KT.denetle) hata ya da uyarı veriyorsa kayıt atlanır, elle bakılır
   * BK.islePlan hiçbir şeyi değiştirmez; BK.isle KT.kaydet ile yazar: değişiklik tabloda “Excel’e yazılmadı” olarak izlenir,
   * kayıt kayıt ya da topluca geri alınabilir, Excel’e Koordinasyon yazar. Çelişkiler ve gün farkları işlenmez. */
  var ISLE_ES = { nDurum: 'ndurum', numune: 'nalim', dtlT: 'nteslim', durum: 'durum', neden: 'neden', red: 'red', devirT: 'devirT', hasta: 'hasta' };
  BK.ISLE_ES = ISLE_ES;
  var ND3 = ['Alındı', 'Alınmadı', 'Beklemede'].map(bk), ndBilinen = function (v) { return ND3.indexOf(bk(v)) >= 0; };
  var sozlukBul = function (T, c, v) { var k = bk(v), L = T.d[c] || []; for (var i = 0; i < L.length; i++) if (typeof L[i] === 'string' && bk(L[i]) === k) return L[i]; return null; };
  // bölgedeki tek başlık “Vazgeçme” tabloya sütunda kullanılan adıyla yazılır (önce “Bağışçı Vazgeçti”); neden de tabloda varsa oradaki yazılışıyla
  // (nedeni Tıbbi Red olan “Sistem İnaktivasyonu” olarak yazılır: ES.sonuc)
  var tabloSonuc = function (T, c, r) {
    var ES = root.ES, v = ES.inaktifMi(r) ? ES.INAKTIF : r.durum, z = sozlukBul(T, c, v); if (z != null || ES.sonucAd(v) !== ES.VAZGECME) return z;
    for (var i = 0; i < ES.DURUM_ESKI.length; i++) { z = sozlukBul(T, c, ES.DURUM_ESKI[i]); if (z != null) return z; }
    return null;
  };
  var tabloNeden = function (T, c, v) {
    var z = sozlukBul(T, c, v), a = root.ES.nedenAd(v), L = c >= 0 ? T.d[c] || [] : []; if (z != null || !a) return z == null ? yaz(v) : z;
    for (var i = 0; i < L.length; i++) if (typeof L[i] === 'string' && root.ES.nedenAd(L[i]) === a) return L[i];
    return yaz(v);
  };
  var hucreBos = function (v) { return v == null || S(v).trim() === ''; };
  /** → { kayit, hucre, alan: { alan: sayı }, adim: “DTL Teslim Edildi” yerine yazılacak sonuç sayısı, atlandi: { dolu, sozluk, denetim }, satirlar: [{ satir, V: { sütun: değer }, alan: [] }] } */
  BK.islePlan = function (T, M, o) {
    var K = root.KT, ES = root.ES, today = (o && o.today) || DT.today(), X = M && M.es;
    var P = { kayit: 0, hucre: 0, alan: {}, adim: 0, atlandi: { dolu: 0, sozluk: 0, denetim: 0 }, satirlar: [] };
    if (!T || !X || !X.var) return P;
    var cD = K.C(T, 'durum'), cDv = K.C(T, 'devir'), DTL = bk('DTL Teslim Edildi');
    X.bolgede.forEach(function (x) {
      var i = x.satir, V = {}, alan = [], adim = 0, soz = 0;
      if (!(i >= 0 && i < T.n)) return;
      x.alanlar.forEach(function (a) {
        var f = a.alan, c = ISLE_ES[f] ? K.C(T, ISLE_ES[f]) : -1, v = x.o[f];
        if (c < 0) return;
        var ham = K.al(T, i, c), adimYazi = f === 'durum' && !hucreBos(ham) && bk(ham) === DTL;
        if (!hucreBos(ham) && !adimYazi) return;
        if (f === 'devirT' && !(cDv >= 0 && bk(K.al(T, i, cDv)) === 'devir')) return;   // tabloda devir olmayan satıra devir tarihi yazılmaz
        if (ES.TARIH[f]) { if (!isNum(v)) return; }
        else if (f === 'hasta') { v = hastaKod(v).hk; if (!v) return; }
        else if (f === 'neden') { v = tabloNeden(T, c, v); if (!v) return; }
        else {   // numune durumu, sonuç: sütunda kullanılan yazılışla
          if (f === 'nDurum' && !ndBilinen(v)) return;
          var sz = f === 'durum' ? tabloSonuc(T, c, x.o) : sozlukBul(T, c, v);
          if (sz == null && f === 'nDurum' && bk(v) === ND3[2]) sz = (T.d[c] || []).filter(function (y) { return typeof y === 'string' && K.bekliyorMu(y); })[0] || null;
          if (sz == null) { soz++; return; }
          v = sz;
        }
        V[c] = v; alan.push(f); if (adimYazi) adim++;
      });
      // neden ve red durumu: tabloda sonuç boş kalacaksa yazılmaz
      [['neden', K.C(T, 'neden')], ['red', K.C(T, 'red')]].forEach(function (z) {
        if (z[1] in V && cD >= 0 && !(cD in V) && hucreBos(K.al(T, i, cD))) { delete V[z[1]]; alan = alan.filter(function (f) { return f !== z[0]; }); }
      });
      if (!alan.length) { if (soz) P.atlandi.sozluk++; else P.atlandi.dolu++; return; }
      var D = K.denetle(T, i, V, today);
      if (D.hata.length || D.uyari.length) { P.atlandi.denetim++; return; }
      P.satirlar.push({ satir: i, V: V, alan: alan }); P.kayit++; P.hucre += alan.length; P.adim += adim;
      alan.forEach(function (f) { P.alan[f] = (P.alan[f] || 0) + 1; });
    });
    return P;
  };
  /** planı Türkiye tablosuna yazar (KT.kaydet) → { kayit, hucre } */
  BK.isle = function (T, P) {
    var K = root.KT, n = 0, hc = 0;
    P.satirlar.forEach(function (s0) { var V = {}; Object.keys(s0.V).forEach(function (c) { V[c] = s0.V[c]; }); var r = K.kaydet(T, s0.satir, V); if (r.degisen) { n++; hc += r.degisen; } });
    return { kayit: n, hucre: hc };
  };
  /** yalnız bölgede olan eşleşme kaydı Türkiye tablosuna eklenecekse yeni kayıt formunun hazır değerleri → { sütun: değer }
   *  Kayıt doğrudan eklenmez: Koordinasyon formu görür, tablonun denetiminden (zorunlu alan, aynı kayıt) geçerek kaydeder. */
  var ES_redAd = function (r) { return root.ES.redDurum(r); };
  BK.turkiyeSatir = function (T, b, r) {
    var K = root.KT, G = root.GM, V = {};
    var koy = function (a, v) { var c = K.C(T, a); if (c >= 0 && v != null && v !== '' && !K.hesapMi(T, c)) V[c] = v; };
    var soz = function (a, v) { var c = K.C(T, a); if (c < 0 || hucreBos(v)) return ''; var z = sozlukBul(T, c, v); return z == null ? yaz(v) : z; };
    var bolgeYazi = function (a, bi) { var c = K.C(T, a), L = c >= 0 ? T.d[c] || [] : []; for (var j = 0; j < L.length; j++) if (typeof L[j] === 'string' && G.bolgeIdx(L[j]) === bi) return L[j]; return DT.MERKEZLER[bi] ? DT.MERKEZLER[bi][0] : ''; };
    var gelen = bk(r.devir) === bk('Devreden GVM'), giden = bk(r.devir) === bk('Devir Yapılan GVM');
    var kaynak = gelen ? G.bolgeIdx(r.devreden) : b, hedef = gelen ? b : giden ? G.bolgeIdx(r.devirYapilan) : -1;
    koy('unit', yaz(r.unit)); koy('ad', yaz(r.ad)); koy('cins', soz('cins', r.cins));
    if (kaynak >= 0 && kaynak < 18) koy('bolge', bolgeYazi('bolge', kaynak));
    if (!gelen) koy('kbm', soz('kbm', r.kbm));
    if (gelen || giden) { koy('devir', soz('devir', 'Devir')); if (hedef >= 0 && hedef < 18) koy('dbolge', bolgeYazi('dbolge', hedef)); if (isNum(r.devirT)) koy('devirT', r.devirT); }
    koy('alimYeri', soz('alimYeri', r.alim)); koy('oran', yaz(r.oran)); koy('hyas', soz('hyas', r.yas)); koy('hturu', soz('hturu', r.tur));
    if (isNum(r.talep)) koy('talep', r.talep);
    if (!giden) {
      if (ndBilinen(r.nDurum)) koy('ndurum', soz('ndurum', r.nDurum));
      if (isNum(r.numune)) koy('nalim', r.numune);
      if (isNum(r.dtlT)) koy('nteslim', r.dtlT);
      koy('durum', hucreBos(r.durum) ? '' : tabloSonuc(T, K.C(T, 'durum'), r) || soz('durum', root.ES.inaktifMi(r) ? root.ES.INAKTIF : r.durum)); koy('neden', tabloNeden(T, K.C(T, 'neden'), r.neden)); koy('red', soz('red', ES_redAd(r)));
    }
    koy('hasta', hastaKod(r.hasta).hk);
    return V;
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
    var K = root.KT, X = { mihNo: {}, mihAdHk: {}, mihHk: {}, maliAd: {}, maliNo: null }, i, ekle = function (o, k, v) { if (k) (o[k] = o[k] || []).push(v); };
    if (tab && tab.mih) for (i = 0; i < tab.mih.n; i++) {
      var no = noK(K.alan(tab.mih, i, 'barkod')), ad = adK(K.alan(tab.mih, i, 'ad')), hk = hkK(K.alan(tab.mih, i, 'hasta'));
      ekle(X.mihNo, no, i); ekle(X.mihHk, hk, i);
      if (!no && ad && hk) ekle(X.mihAdHk, ad + '|' + hk, i);
    }
    if (tab && tab.mali) {
      var M = tab.mali, cK = K.C(M, 'kisi'), cI = K.C(M, 'isim'), cN = K.C(M, 'bagNo');
      // veri kaynağı: gider bağışçısına barkodla bağlıdır (ad ve bölge benzerliğine gerek yok)
      if (cN >= 0) { X.maliNo = {}; for (i = 0; i < M.n; i++) ekle(X.maliNo, noK(K.al(M, i, cN)), i); }
      else if (cK >= 0 && cI >= 0) for (i = 0; i < M.n; i++) {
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
    if (X.maliNo && tab && tab.mali) {
      mali = (X.maliNo[noK(o.unit)] || []).slice().sort(function (x, y) { return y - x; });
      mali.forEach(function (j) { var t = K.alan(tab.mali, j, 'tutar'); if (isNum(t)) tutar += t; });
    } else if (mih.length && tab && tab.mali && tab.mih) {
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
