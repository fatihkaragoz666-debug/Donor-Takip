/* Donör Takip – Koordinasyon Mihmandarlık: Donör Kartları ve Hasta Kartları (MKR).
 *
 * Mihmandarlık birimi yalnız kendi tablosunu (URUN_TASIMA) görür; kartlar bu yüzden iş emirlerinden kurulur: bağışçı barkoddan (yoksa ad soyaddan),
 * hasta hasta kodundan tekilleşir. Eşleşme tablosu bu cihazda varsa bağışçının ve hastanın eşleşmesi kartta okunur (yalnız okuma; düzenleme
 * Eşleşme birimindedir). Gider bilgisi karta girmez.
 *
 *   MKR.kartListe(T, bugun, tur, { f, ara })  tur 'donor' | 'hasta' → { L: [{ key, i (son iş emri), n, ad, no, hk, bn, … }], say: { süzgeç: sayı }, toplam }
 *   MKR.donor(T, i, bugun)                    bağışçının bütün iş emirleri ve bilgileri
 *   MKR.hasta(T, anahtar, bugun)              hastanın bütün iş emirleri, bağışçıları, nakil merkezleri; yoksa null
 *   MKR.Ekran(A)                              /kt/mih/donorler · /kt/mih/hastalar · /kt/mih/bagisci/<satır> · /kt/mih/hasta/<anahtar>
 */
(function (root) {
  'use strict';
  var DT = root.DT, MKR = {};
  var S = function (v) { return v == null ? '' : String(v); }, tek = function (v) { return S(v).replace(/\s+/g, ' ').trim(); }, fold = function (v) { return DT.fold(S(v)); };
  var gunNo = function (v) { return typeof v === 'number' && v > 20000 && v < 80000 ? Math.floor(v) : null; };
  // boş olmayan, birbirinden farklı değerler (büyük/küçük harf ve boşluk fark etmez; sırası korunur)
  function farkli(L) { var g = {}, o = []; L.forEach(function (v) { v = tek(v); var k = fold(v); if (v && !g[k]) { g[k] = 1; o.push(v); } }); return o; }
  MKR.F = { donor: [['hepsi', 'Tümü'], ['surec', 'Süreçte'], ['cok', 'Birden çok süreç'], ['bitti', 'Toplandı / teslim'], ['durdu', 'Durduruldu']],
    hasta: [['hepsi', 'Tümü'], ['surec', 'Süreçte'], ['cok', 'Birden çok bağışçı'], ['bitti', 'Toplandı / teslim'], ['durdu', 'Durduruldu']] };

  // bağışçı ve hasta grupları: tablo değişene kadar bir kez (KT her değişiklikte T._.on’u boşaltır)
  function tara(T, today) {
    var on = T._.on; if (on.mkr && on.mkr.today === today) return on.mkr;
    var KT = root.KT, KM = root.KM, D = KM.tara(T, today).D, B = {}, H = {}, bs = [], hs = [], i;
    for (i = 0; i < T.n; i++) {
      var hk = KM.anahtar(KT.alan(T, i, 'hasta')), bk = bagisciKey(T, i);
      if (bk) { if (!B[bk]) { B[bk] = []; bs.push(bk); } B[bk].push(i); }
      if (hk) { if (!H[hk]) { H[hk] = []; hs.push(hk); } H[hk].push(i); }
    }
    return (on.mkr = { today: today, D: D, B: B, H: H, bs: bs, hs: hs, liste: {} });
  }
  // yeni talep üstte
  function sirala(T, L) { var KT = root.KT, t = function (x) { var v = gunNo(KT.alan(T, x, 'talep')); return v == null ? -1 : v; }; return L.slice().sort(function (x, y) { return t(y) - t(x) || y - x; }); }
  // bağışçı anahtarı: barkodun ilk 12 hanesi (son iki hane denetim hanesidir; Unit No ile aynı), barkod yoksa ad soyad
  function bagisciKey(T, i) { var b = root.KT.alan(T, i, 'barkod'), no = root.KM.anahtar(b) ? DT.noAnahtar(b) : '', ad = tek(root.KT.alan(T, i, 'ad')); return no ? 'b:' + no : ad ? 'a:' + fold(ad) : ''; }
  function ozet(T, m, tur, key, L0) {
    var KT = root.KT, KM = root.KM, L = sirala(T, L0), a = function (k) { return farkli(L.map(function (x) { return KT.alan(T, x, k); })); }, o = { key: key, i: L[0], n: L.length, t: gunNo(KT.alan(T, L[0], 'talep')), surec: 0, bitti: 0, durdu: 0, ad: a('ad'), no: a('barkod'), hk: a('hasta'), nm: a('nm') };
    L.forEach(function (x) { o[m.D[x].grup]++; });
    o.bn = tur === 'hasta' ? Object.keys(L.reduce(function (g, x) { g[bagisciKey(T, x)] = 1; return g; }, {})).length : 1;
    o.ara = [fold(o.ad.join(' ')), o.no.map(KM.anahtar).join(' '), o.hk.map(KM.anahtar).join(' '), tur === 'hasta' ? fold(o.nm.join(' ')) : ''].join(' | ');
    return o;
  }
  MKR.say = function (T, today, tur) { var m = tara(T, today); return (tur === 'hasta' ? m.hs : m.bs).length; };
  MKR.kartListe = function (T, today, tur, s) {
    s = s || {}; var KM = root.KM, m = tara(T, today), G = tur === 'hasta' ? m.H : m.B;
    if (!m.liste[tur]) m.liste[tur] = (tur === 'hasta' ? m.hs : m.bs).map(function (k) { return ozet(T, m, tur, k, G[k]); }).sort(function (x, y) { return (y.t == null ? -1 : y.t) - (x.t == null ? -1 : x.t) || (x.key < y.key ? -1 : 1); });
    var terim = fold(tek(s.ara)).split(' ').filter(Boolean), f = s.f || 'hepsi', say = {}, L = [], tk = KM.anahtar(s.ara);
    var sec = function (o, z) { return z === 'hepsi' || (z === 'cok' ? (tur === 'hasta' ? o.bn > 1 : o.n > 1) : o[z] > 0); };
    MKR.F[tur].forEach(function (z) { say[z[0]] = 0; });
    m.liste[tur].forEach(function (o) {
      if (terim.length && !terim.every(function (t) { var k = KM.anahtar(t); return o.ara.indexOf(t) >= 0 || (k.length >= 2 && o.ara.indexOf(k) >= 0); })) return;
      MKR.F[tur].forEach(function (z) { if (sec(o, z[0])) say[z[0]]++; }); if (sec(o, f)) L.push(o);
    });
    if (tk) { var tam = function (o) { return o.no.concat(o.hk).some(function (x) { return KM.anahtar(x) === tk; }); }; L = L.filter(tam).concat(L.filter(function (o) { return !tam(o); })); }   // tam yazılmış numara en üstte
    return { L: L, say: say, toplam: m.liste[tur].length };
  };
  MKR.donor = function (T, i, today) {
    var m = tara(T, today), key = bagisciKey(T, i), L = sirala(T, m.B[key] || [i]), KT = root.KT, a = function (k) { return farkli(L.map(function (x) { return KT.alan(T, x, k); })); };
    return { key: key, L: L, i: L[0], ad: a('ad')[0] || '', adlar: a('ad'), no: a('barkod')[0] || '', hastalar: a('hasta'), il: a('il'), bolge: farkli(L.map(function (x) { var b = KT.bolge(T, x); return b >= 0 && b < 18 ? root.GM.BOLGE[b].ad : KT.alan(T, x, 'bolge'); })),
      ozet: ozet(T, m, 'donor', key, L) };
  };
  MKR.hasta = function (T, anahtar, today) {
    var KT = root.KT, m = tara(T, today), key = root.KM.anahtar(anahtar); if (!key || !m.H[key]) return null;
    var L = sirala(T, m.H[key]), a = function (k) { return farkli(L.map(function (x) { return KT.alan(T, x, k); })); }, G = {}, B = [];
    L.forEach(function (x) { var k = bagisciKey(T, x); if (!G[k]) { G[k] = { key: k, i: x, ad: tek(KT.alan(T, x, 'ad')), no: tek(KT.alan(T, x, 'barkod')), L: [] }; B.push(G[k]); } if (!G[k].ad) G[k].ad = tek(KT.alan(T, x, 'ad')); G[k].L.push(x); });
    B.forEach(function (b) { b.diger = MKR.donor(T, b.i, today).hastalar.filter(function (h) { return root.KM.anahtar(h) !== key; }); });
    return { key: key, hk: a('hasta')[0], L: L, bagiscilar: B, htur: a('htur'), yurt: a('yurt'), nm: a('nm'), nmIl: a('nmIl'), tm: a('tm'), yontem: a('yontem'), ozet: ozet(T, m, 'hasta', key, L) };
  };

  /** barkod (ilk 12 hane) ya da hasta koduyla en yeni iş emri; yoksa -1 */
  MKR.bul = function (T, barkod, hasta, today) {
    var m = tara(T, today), n = DT.noAnahtar(barkod), L = (/^\d{12}$/.test(n) && m.B['b:' + n]) || m.H[root.KM.anahtar(hasta)] || []; return L.length ? sirala(T, L)[0] : -1;
  };
  /** eşleşme tablosunda bağışçının (barkodun ilk 12 hanesi = Unit No) bir kaydı; yoksa -1 */
  MKR.esKayit = function (Te, barkod) {
    var on = Te._.on, n = DT.noAnahtar(barkod), i, k; if (!on.mkrU) { on.mkrU = {}; for (i = 0; i < Te.n; i++) { k = DT.noAnahtar(root.KT.alan(Te, i, 'unit')); if (/^\d{12}$/.test(k)) on.mkrU[k] = i; } }
    return /^\d{12}$/.test(n) && on.mkrU[n] != null ? on.mkrU[n] : -1;
  };
  /** iş emrinin neden planlamada olmadığını anlatan kısa yazı */
  MKR.durumYazi = function (T, i, today) {
    var a = function (k) { return gunNo(root.KT.alan(T, i, k)); }, top = a('rtop') != null ? a('rtop') : a('top'), tas = a('tast');
    return 'İş emri var · ' + root.KM.etiket(root.KM.durum(T, i, today))[0] + (tas != null ? ' · taşıma ' + DT.fmt(tas) : top != null ? ' · toplama ' + DT.fmt(top) : ' · toplama ve taşıma tarihi girilmemiş');
  };

  /* ---------------- ekranlar ----------------
   * A: { h, num, I, IK, ui, el($), bugun(), T() (Mihmandarlık tablosu ya da null), hazir(), es() → { hazir, T } (eşleşme tablosu, yalnız okunur), bas(ad, ikon, alt, kip), bosTablo(), bosKutu, rozet(ad), ton(),
   *      surec(satır, sıra, cok, o) (bir iş emrinin izleği ve bilgileri), eslesme(kayıt, sıra, cok, o), dl(satırlar), kimlik(no) (T.C. no satırları), kart(no) (BAĞIŞÇI kartı satırları), gunluk(s, kim), araCevir(q), cizListe() } */
  MKR.Ekran = function (A) {
    var h = A.h, num = A.num, I = A.I, IK = A.IK, ui = A.ui, E = {}, bekleT = null;
    var AD = { donor: 'Donör Kartları', hasta: 'Hasta Kartları' }, yolD = function (i) { return '/kt/mih/bagisci/' + i; }, yolH = function (hk) { var k = root.KM.anahtar(hk); return k ? '/kt/mih/hasta/' + encodeURIComponent(k) : ''; };
    E.yolHasta = yolH;
    var hastaBag = function (hk) { var y = yolH(hk); return y ? '<a class="hklnk" data-act="goto" data-h="' + h(y) + '">' + h(hk) + '</a>' : h(hk); };
    var cip = function (o, on) { return (on || '') + [['surec', 'süreçte', 'p-pri'], ['bitti', 'toplandı', 'p-top'], ['durdu', 'durduruldu', 'p-red']].filter(function (z) { return o[z[0]]; }).map(function (z) { return ' <span class="pillx ' + z[2] + '">' + o[z[0]] + ' ' + z[1] + '</span>'; }).join(''); };
    var bulunamadi = function (ad, m, alt) { return { title: ad, back: true, html: '<div class="page">' + A.bosKutu(m, alt) + '</div>' }; };

    function satir(tur, o) {
      var T = A.T(), KM = root.KM, d = KM.durum(T, o.i, A.bugun()), e = KM.etiket(d), ad = tur === 'hasta' ? o.hk[0] || '' : o.ad[0] || o.no[0] || '(adsız)', bi = root.KT.bolge(T, o.i);
      var t2 = tur === 'hasta' ? [o.ad.slice(0, 3).join(', ') + (o.ad.length > 3 ? '…' : ''), o.bn > 1 ? o.bn + ' bağışçı' : '', o.n > 1 ? o.n + ' süreç' : '', o.nm[0] || '']
        : [o.ad.length ? o.no[0] : '', bi >= 0 && bi < 18 ? root.GM.BOLGE[bi].ad : '', o.n > 1 ? o.n + ' süreç' : '', o.hk.length ? 'Hasta ' + o.hk.slice(0, 2).join(', ') + (o.hk.length > 2 ? '…' : '') : ''];
      return '<a class="item" data-act="goto" data-h="' + h(tur === 'hasta' ? yolH(o.hk[0]) : yolD(o.i)) + '"' + A.rozet(ad) + '><div class="t1"><span class="name">' + h(ad) + '</span><span class="pillx ' + e[1] + '">' + h(e[0]) + '</span></div><div class="t2">' + h(t2.filter(Boolean).join(' · ')) + '</div>' +
        '<div class="t2 muted">' + (o.t != null ? 'Son talep ' + DT.fmt(o.t) : 'Talep tarihi yok') + '</div></a>';
    }
    function listeIc(tur) {
      var f = ui['mkF_' + tur] || 'hepsi', lim = ui['mkL_' + tur] || 60, R = MKR.kartListe(A.T(), A.bugun(), tur, { f: f, ara: A.araCevir(ui['mkA_' + tur] || '') });
      var c = '<div class="chips kechips">' + MKR.F[tur].filter(function (z) { return z[0] === 'hepsi' || R.say[z[0]] || f === z[0]; }).map(function (z) { var on = f === z[0]; return '<button class="chip' + (on ? ' on' : '') + '" data-act="mkSuz" data-t="' + tur + '" data-v="' + z[0] + '" aria-pressed="' + on + '">' + z[1] + '<span class="c">' + num(R.say[z[0]] || 0) + '</span></button>'; }).join('') + '</div>';
      if (!R.L.length) return c + '<div class="card">' + A.bosKutu('Eşleşen kart yok', 'Aramayı ya da süzgeci değiştirin.') + '</div>';
      return c + '<div class="summary">' + num(R.L.length) + (tur === 'hasta' ? ' hasta' : ' bağışçı') + ' · son talep üstte</div><div class="card list">' + R.L.slice(0, lim).map(function (o) { return satir(tur, o); }).join('') + '</div>' +
        (R.L.length > lim ? '<button class="btn block" data-act="mkDaha" data-t="' + tur + '">Daha fazla göster (' + num(R.L.length - lim) + ')</button>' : '');
    }
    E.liste = function (tur) {
      var T = A.T(), kip = tur === 'hasta' ? 'hastalar' : 'donorler', bas = function (alt) { return A.bas(AD[tur], tur === 'hasta' ? IK.hasta : IK.idcard, alt, kip) + '<div class="kepad">'; };
      if (!T) return { title: AD[tur], html: bas('Türkiye tablosu bekleniyor') + A.bosTablo() + '</div></div>', after: A.ton };
      return { title: AD[tur], html: bas(num(MKR.say(T, A.bugun(), tur)) + (tur === 'hasta' ? ' hasta · hasta kodundan' : ' bağışçı · barkoddan') + ' · ' + num(T.n) + ' iş emri') +
        '<div class="search kearama">' + I.search + '<input class="inp" id="mkq" type="search" autocomplete="off" spellcheck="false" placeholder="' + (tur === 'hasta' ? 'Hasta kodu, bağışçı adı ya da nakil merkezi' : 'Ad soyad, barkod ya da hasta kodu') + '" value="' + h(ui['mkA_' + tur] || '') + '" aria-label="' + AD[tur] + ' içinde ara"></div>' +
        '<div id="mkl">' + listeIc(tur) + '</div><div class="note" style="margin:8px 6px 12px">' + (tur === 'hasta' ? 'Her hasta bir kez: hasta kodu aynı olan iş emirleri tek kartta, bağışçılarıyla.' : 'Her bağışçı bir kez: barkodu aynı olan iş emirleri tek kartta.') + ' Karta dokununca bütün bilgiler açılır.</div></div></div>',
      after: function () {
        A.ton(); var g = A.el('#mkq'); if (!g) return;
        g.addEventListener('input', function () { ui['mkA_' + tur] = g.value; ui['mkL_' + tur] = 60; clearTimeout(bekleT); bekleT = setTimeout(function () { var l = A.el('#mkl'); if (l) l.innerHTML = listeIc(tur); }, 180); });
      } };
    };

    // eşleşme bölümü: tablo bu cihazda yoksa nereden geleceği yazılır
    function esBolum(kim, bul, o) {
      var X = A.es(), R = X.hazir && X.T && root.KE ? bul(X.T) : null, sayi = R ? '<span class="cnt">' + R.length + '</span>' : '', bas = '<div class="sec-title">Eşleşmeler' + sayi + '</div>', bos = function (m) { return bas + '<div class="card pad small muted">' + m + '</div>'; };
      if (!X.hazir) return bos('Eşleşme tablosu açılıyor…'); if (!X.T) return bos('Eşleşme tablosu bu cihazda yok. Veri kaynağı dosyası ya da eşleşme tablosu bu cihaza alınınca ' + kim + ' eşleşmesi burada okunur.');
      if (!R) return bos('Eşleşme tablosunda ' + kim + ' kaydı bulunamadı.');
      return bas + '<div class="card pad kebag">' + R.slice().reverse().map(function (r, j) { return A.eslesme(r, j, R.length > 1 || o.hastada, Object.assign({ salt: true }, o)); }).join('') + '</div><div class="note" style="margin:2px 6px 8px">Eşleşme bilgisi buradan yalnız okunur; değişiklik Eşleşme biriminde yapılır.</div>';
    }
    var surecler = function (L, o) { return '<div class="sec-title">Mihmandarlık süreçleri<span class="cnt">' + L.length + '</span></div><div class="card pad kebag">' + L.slice().reverse().map(function (x, j) { return A.surec(x, j, L.length > 1 || o.hastada, o); }).join('') + '</div>'; };   // eskiden yeniye (öbür kartlarla aynı)
    var ust = function (ad, alt, cipler, son) { return '<div class="card dhead kartbas kebas"><div class="dvit"' + A.rozet(ad) + '><div class="n">' + h(ad) + '</div><div class="c">' + h(alt) + '</div></div><div class="kartcip">' + cipler + '</div>' + (son || '') + '</div>'; };

    E.donor = function (arg) {
      var T = A.T(), i = parseInt(arg, 10), KM = root.KM; if (!T || !(i >= 0 && i < T.n)) return bulunamadi('Donör Kartı', 'Bağışçı bulunamadı', 'Tablo yenilenmiş olabilir; Donör Kartları’ndan yeniden açın.');
      var D = MKR.donor(T, i, A.bugun()), e = KM.etiket(KM.durum(T, D.i, A.bugun())), talep = gunNo(root.KT.alan(T, D.i, 'talep'));
      var B = [D.adlar.length > 1 ? ['Ad soyad', D.adlar.join(' · ')] : null, ['Barkod', D.no]].concat(A.kimlik(D.no), A.kart(D.no), [['Adres ili', D.il.join(' · ')], ['Takip eden bölge', D.bolge.join(' · ')], ['Hasta kodu', D.hastalar.join(' · '), D.hastalar.map(hastaBag).join(' · ')], ['Süreç', String(D.L.length)]]).filter(Boolean);
      var html = '<div class="page kt ke">' + ust(D.ad || D.no || '(adsız)', D.ad && D.no ? 'Barkod ' + D.no : '', cip(D.ozet, '<span class="pillx p-pri">' + D.L.length + ' süreç</span>'),
        '<div class="small muted" style="margin-top:8px">Son süreç' + (talep != null ? ' · talep ' + DT.fmt(talep) : '') + '</div><div><span class="pillx ' + e[1] + '">' + h(e[0]) + '</span></div>') +
        '<div class="sec-title">Donör bilgileri</div>' + A.dl(B) + surecler(D.L, {}) +
        esBolum('bağışçının', function (Te) { var q = MKR.esKayit(Te, D.no); return q >= 0 ? root.KE.bagisci(Te, q, A.bugun()).kayit : null; }, {}) + A.gunluk({ unit: D.no }, 'bagisci') +
        (A.mesaj ? A.mesaj(D.i) : '') + '<div class="btns kealt"><button class="btn pri" data-act="kmKopya" data-i="' + D.i + '">' + I.copy + 'Durumu kopyala</button><button class="btn" data-act="kmPaylas" data-i="' + D.i + '">' + I.share + 'Paylaş</button></div>' +
        '<div class="note" style="margin:6px 6px 12px">Kopyalanan ve paylaşılan durum metninde ad soyad ve hasta kodu yazmaz.</div></div>';
      return { title: 'Donör Kartı', back: true, html: html, after: A.ton };
    };
    E.hasta = function (arg) {
      var T = A.T(), k = ''; try { k = decodeURIComponent(S(arg)); } catch (x) { k = S(arg); }
      var P = T ? MKR.hasta(T, k, A.bugun()) : null; if (!P) return bulunamadi('Hasta Kartı', 'Hasta bulunamadı', 'Bu hasta koduyla iş emri yok; tablo yenilenmiş olabilir.');
      var cok = P.bagiscilar.length > 1, KM = root.KM;
      var html = '<div class="page kt ke">' + ust(P.hk, (cok ? 'Bağışçılar: ' : 'Bağışçı: ') + P.bagiscilar.map(function (b) { return b.ad || b.no || '?'; }).join(', '), cip(P.ozet, (cok ? '<span class="pillx p-pri">' + P.bagiscilar.length + ' bağışçı</span> ' : '') + '<span class="pillx p-pri">' + P.L.length + ' süreç</span>')) +
        '<div class="sec-title">' + (cok ? 'Bağışçılar<span class="cnt">' + P.bagiscilar.length + '</span>' : 'Bağışçı') + '</div><div class="card list">' + P.bagiscilar.map(function (b) {
          var e = KM.etiket(KM.durum(T, b.L[0], A.bugun()));
          return '<a class="item" data-act="goto" data-h="' + yolD(b.i) + '"' + A.rozet(b.ad || b.no) + '><div class="t1"><span class="name">' + h(b.ad || b.no || '(adsız)') + '</span><span class="pillx ' + e[1] + '">' + h(e[0]) + '</span></div><div class="t2">' + h([b.ad ? b.no : '', b.L.length > 1 ? 'bu hastada ' + b.L.length + ' süreç' : ''].filter(Boolean).join(' · ')) + '</div>' +
            (b.diger.length ? '<div class="t2 muted">Başka hasta: ' + h(b.diger.join(', ')) + '</div>' : '') + '<div class="t2 muted">Donör kartını aç ›</div></a>';
        }).join('') + '</div><div class="sec-title">Hasta bilgileri</div>' + A.dl([['Hasta kodu', P.hk], ['Hasta türü', P.htur.join(' · ')], ['Yurt içi / dışı', P.yurt.join(' · ')], ['Nakil merkezi', P.nm.join(' · ')], ['Nakil merkezi ili', P.nmIl.join(' · ')], ['Toplama merkezi', P.tm.join(' · ')], ['Yöntem', P.yontem.join(' · ')]]) +
        surecler(P.L, { hastada: true }) + esBolum('hastanın', function (Te) { var q = root.KE.hasta(Te, root.KE.anahtar(P.hk), A.bugun()); return q ? q.kayit : null; }, { hastada: true }) + A.gunluk({ hasta: P.hk }, 'hasta') +
        '<div class="note" style="margin:6px 6px 12px">Bir hasta: hasta kodu aynı olan iş emirleri (büyük/küçük harf, boşluk ve tire fark etmez). Bağışçıya dokununca Donör Kartı açılır.</div></div>';
      return { title: 'Hasta Kartı', back: true, html: html, after: A.ton };
    };
    E.ACT = {
      mkSuz: function (el) { var t = el.dataset.t; ui['mkF_' + t] = el.dataset.v; ui['mkL_' + t] = 60; var l = A.el('#mkl'); if (l) l.innerHTML = listeIc(t); },
      mkDaha: function (el) { var t = el.dataset.t; ui['mkL_' + t] = (ui['mkL_' + t] || 60) + 200; var l = A.el('#mkl'); if (l) l.innerHTML = listeIc(t); }
    };
    return E;
  };

  root.MKR = MKR;
  if (typeof module !== 'undefined' && module.exports) module.exports = MKR;
})(typeof window !== 'undefined' ? window : globalThis);
