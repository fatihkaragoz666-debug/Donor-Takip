/* Donör Takip – Koordinasyon · Mihmandarlık › Kurye Belgesi (/kt/mih/belge): “Hücresel Ürün Taşıma Belgesi / Courier Details” (TÜRKÖK F 05).
 *
 * Birim “Organizasyon Talebi” çalışma kitabını bir kez yükler (iş listesi, rehber, kurye kartları, form). Sonra her ürün taşımanın belgesi
 * kendiliğinden dolar; sayfa neyin eksik olduğunu söyler, eksik elle tamamlanır ve tek dokunuşla PDF çıkar. Okuma, doldurma ve çizim
 * js/kurye-belge.js’tedir (KBL); burada yalnız ekran vardır. app.js’in çizim ve depolama işlevleri A ile verilir (app.js › KBE).
 *
 *   /kt/mih/belge          haftanın ürün taşımaları (hazır / eksik / kuryesiz), arama, hazır belgelerin tek PDF’i, kaynak
 *   /kt/mih/belge/<no>     iş emrinin belgesi: önizleme, eksikler, bölüm bölüm düzeltme, PDF
 *
 * Kaynak (kitaptan okunan veri: kuryelerin telefonu, kimlik numarası ve fotoğrafı da içindedir) ve düzeltmeler yalnız bu cihazda durur;
 * yedeğe, paylaşılan dosyalara, Power BI’a ve veritabanına girmez. Kimlik numarası listede ve uyarılarda yazılmaz, yalnız belgede yer alır.
 */
(function (root) {
  'use strict';
  root.KuryeBelgeEkran = function (A) {
    var KBL = root.KBL, DT = root.DT, h = A.h, num = A.num, I = A.I, E = {};
    var YOL = '/kt/mih/belge', ENCOK = 80 * 1024 * 1024;
    var D = null, U = { q: '', hafta: null, buyuk: false, lim: 30 }, araT = 0, bg = null, bgV = -1, bgK = null, ozetOn = null;
    var S = function (v) { return v == null ? '' : String(v); }, bos = function (v) { return S(v).replace(/\s+/g, ' ').trim(); };
    E.AD = KBL.AD; E.YOL = YOL;

    /* ---------------- depo ---------------- */
    function depodanAc() {
      D = { durum: 'yukleniyor' };
      Promise.all([A.oku(), A.duzOku()]).then(function (r) {
        var K = r[0], d = r[1];
        if (!KBL.dogrula(K)) { BOS.duz = (d && d.duz) || {}; BOS.ek = d && d.ek ? d.ek : undefined; BOS._dz = null; D = { durum: 'yok' }; return; }
        K.duz = (d && d.duz) || {}; K.ek = d && d.ek ? d.ek : undefined;
        D = { durum: 'var', K: K };
      }).catch(function (e) { D = { durum: 'hata', ileti: (e && e.message) || 'Kaynak açılamadı' }; })
        .then(function () { ozetOn = null; if (A.sayfada() || A.masada()) A.render(); });
    }
    var duzKaydet = function () { ozetOn = null; bg = null; var K = kay(); return A.duzYaz({ duz: K.duz || {}, ek: K.ek || null }).catch(function (e) { A.toast('Düzeltme saklanamadı: ' + ((e && e.message) || 'depo hatası')); }); };
    E.durum = function () { return D ? { durum: D.durum, is: D.K ? D.K.is.length : 0, kurye: D.K ? D.K.kurye.length : 0, say: D.K ? D.K.say : null, dosya: D.K ? D.K.dosya : '', duz: D.K ? Object.keys(D.K.duz || {}).length : 0 } : { durum: 'acilmadi' }; };

    /* ---------------- uygulamadaki iş emirleri, belge, hafta ---------------- */
    // iş listesi ile uygulamadaki kayıtların bağı; tablo, kaynak ya da gün değişince yeniden kurulur
    // kitap yüklenmemişse yerine boş kaynak: taşıma tablosu yalnız uygulamadaki planlamadan dolar
    var BOS = { surum: KBL.SURUM, form: {}, logo: {}, merkez: [], sefer: [], kurye: [], is: [], duz: {} };
    var kay = function () { return D && D.durum === 'var' ? D.K : BOS; };
    function bagAl() {
      var m = A.mih(), K = kay(); if (!m || !m.T || !m.KT) return null;
      var v = m.T._ ? m.T._.v : 0, t = A.bugun();
      if (bg && bg.T === m.T && bgV === v && bgK === K && bg.bugun === t) return bg;
      bg = KBL.bag(K, m.KT, m.T, t); bgV = v; bgK = K; ozetOn = null;
      // kitap yenilenip satırı gelen iş emri: kayda yazılmış düzeltmeler Takip No’suna taşınır
      if (K !== BOS && KBL.duzBirlestir(K, bg)) A.duzYaz({ duz: D.K.duz || {}, ek: D.K.ek || null }).catch(function () { /* sonraki kayıtta yazılır */ });
      return bg;
    }
    function belge(i) { var b = bagAl(), a = b ? b.l2a.get(i) : null; return KBL.belge(kay(), i, { atama: a != null ? b.kayit(a) : null }); }
    function kayitBelge(a) { return KBL.belge(kay(), -1, { atama: bagAl().kayit(a) }); }
    // sayfanın anahtarından belge: Takip No ya da ~kayıt (listede satırı varsa o satırın belgesi) · yoksa null
    function belgeBul(x) {
      if (!KBL.kayitMi(x)) { var i = KBL.isNo(D.K, x); return i < 0 ? null : belge(i); }
      var b = bagAl(), a = b ? b.anahtar.get(x) : null; if (a == null) return null;
      var l = b.a2l.get(a); return l != null ? belge(l) : kayitBelge(a);
    }
    // haftanın belgeleri: uygulamadaki planlamanın bütün taşımaları ve iş listesinin satırları (KBL.haftaIs). Hiçbir iş emri gizlenmez: iptal edilmiş ya da
    // ertelenmiş görünenler gününün sonunda üstü çizili yazılır; onlar ve ürünü teslim edilmiş olanlar eksik sayılmaz, toplu PDF’e girmez.
    var durmus = function (B) { return B.durum === 'iptal' || B.durum === 'ertele'; }, bitti = function (B) { return B.durum === 'teslim'; }, karsi = function (B) { return !B.durum && B.yurtDisi && !B.kuryeAd && !B.alan.kAd; }, bekleyen = function (B) { return !B.durum && !karsi(B); };   // karsi: yurt dışına, kurye atanmamış (karşı tarafın kuryesi taşır): eksik sayılmaz
    function aralikBelge(bas, bit) { var q = KBL.haftaIs(kay(), bagAl(), bas, bit); return q.liste.map(belge).concat(q.kayit.map(kayitBelge)).filter(function (B) { return B && B.gun != null && B.gun >= bas && B.gun <= bit; }); }
    function haftaListe(bas) {
      var ad = KBL.belgeAd;
      return aralikBelge(bas, bas + 6)
        .sort(function (x, y) { return x.gun - y.gun || durmus(x) - durmus(y) || (x.sanal ? 1 : 0) - (y.sanal ? 1 : 0) || (ad(x) < ad(y) ? -1 : 1); });
    }
    function durumPill(B) {
      if (B.durum === 'iptal') return ['İptal', 'p-red']; if (B.durum === 'ertele') return ['Ertelendi', 'p-grey']; if (bitti(B)) return ['Teslim edildi', 'p-grey']; if (karsi(B)) return ['Yurt dışı', 'p-grey'];
      return B.eksik ? (!B.kuryeAd && !B.alan.kAd ? ['Kurye atanmamış', 'p-grey'] : [B.eksik + ' eksik', 'p-or']) : ['Hazır', 'p-top'];
    }
    /** masadaki düğmenin canlı sayıları: { var, hafta, hazir, eksik } · kaynak henüz açılmadıysa null (açılınca masa yeniden çizilir) */
    E.ozet = function () {
      if (!D) { depodanAc(); return null; }
      if (D.durum !== 'var') return D.durum === 'yukleniyor' ? null : { var: false };
      var t = A.bugun(), bas = DT.weekStart(t), m = A.mih(), v = m && m.T && m.T._ ? m.T._.v : -2;
      if (ozetOn && ozetOn.bas === bas && ozetOn.v === v) return ozetOn.o;
      var L = haftaListe(bas).filter(bekleyen), o = { var: true, hafta: L.length, hazir: L.filter(function (B) { return !B.eksik; }).length, eksik: L.filter(function (B) { return B.eksik; }).length };
      ozetOn = { bas: bas, v: v, o: o }; return o;
    };
    /** uygulamadaki iş emri kaydının (satır no) belgesi: { anahtar, no, eksik, durum, kurye } · { yok: true } kaynak yüklenmemiş · null: kaynak açılıyor */
    E.atamaBelge = function (i) {
      if (!D) { depodanAc(); return null; }
      if (D.durum === 'yukleniyor') return null;
      if (D.durum !== 'var') return { yok: true };
      var b = bagAl(); if (!b) return null;
      var l = b.a2l.get(i), B = l != null ? belge(l) : kayitBelge(i), p = durumPill(B);
      return { anahtar: B.anahtar, no: B.no, eksik: B.eksik, durum: p[0], cls: p[1], kurye: B.kuryeAd };
    };
    /** Planlama › Taşıma tablosu (js/tasima-plani.js): [bas, bit] aralığındaki belgeler { L, kitap: kaynak yüklü mü } · null: kaynak açılıyor. Aynı aralık, bağ ve kaynak
     *  değişmedikçe yeniden hesaplanmaz. */
    var planOn = {};
    E.kitapK = function () { return D && D.durum === 'var' ? D.K : null; };   // merkez rehberi (js/tasima-kiyas.js)
    E.planBelgeler = function (bas, bit) {
      if (!D) { depodanAc(); return null; } if (D.durum === 'yukleniyor') return null;
      var b = bagAl(), k = bas + '-' + bit, o = planOn[k], K = kay();
      if (o && b && o.b === b && o.K === K) return o.s;
      var s = { L: aralikBelge(bas, bit), kitap: K !== BOS }; if (Object.keys(planOn).length > 8) planOn = {}; planOn[k] = { b: b, K: K, s: s }; return s;
    };
    /* ---------------- Personel ataması › uçuş (js/ucus.js) ---------------- */
    /** uygulamadaki kaydın (satır no) şimdiki seferi ve seçilebilecek uçuşlar: { S: [rehberdeki uçuşlar], tmIl, nmIl, b1, b2, kara, tur } · null: kaynak açılıyor */
    E.seferAl = function (i) {
      if (!D) { depodanAc(); return null; } if (D.durum === 'yukleniyor') return null;
      var b = bagAl(); if (!b) return null; var l = b.a2l.get(i), B = l != null ? belge(l) : kayitBelge(i), K = kay(), gor = {};
      var L = ((K.ek && K.ek.sefer) || []).concat(K.sefer).filter(function (s) { var k = root.UC.kodDuz(s.kod); if (KBL.seferTur(s) !== 'ucak' || gor[k] || (!s.kalkis && !s.varis)) return false; gor[k] = 1; return true; });
      return { S: L, tmIl: B.alan.tmIl || (KBL.guzergah(B.is.guz) || [])[0] || '', nmIl: B.alan.nmIl || (KBL.guzergah(B.is.guz) || [])[1] || '', b1: B.tur1 === 'ucak' ? B.ayak.a1 : null, b2: B.tur1 === 'ucak' && B.tur2 === 'ucak' ? B.ayak.a2 : null, kara: B.tur1 === 'kara' ? B.ayak.a1 : null, devam: B.tur1 === 'ucak' && B.tur2 && B.tur2 !== 'ucak' ? B.kod2 : '', tur: B.tur1 };
    };
    /** v: UC.oku sonucu · kendiliğinden gelenle aynı olan yazılmaz; rehberde olmayan, bilgileri tam uçuş rehbere eklenir; rehberdekinden farklı saat yalnız bu taşımada geçerlidir · → değişti mi */
    E.seferYaz = function (i, v) {
      var b = bagAl(); if (!b || !v) return false;
      var l = b.a2l.get(i), B = l != null ? belge(l) : kayitBelge(i), K = kay(), d0 = (K.duz && K.duz[B.anahtar]) || {}, sec = Object.assign({}, d0.sec || {}), eklenen = [], UC = root.UC;
      var iz = function (q) { return JSON.stringify([q.kod1, q.kod2, q.a1, q.a2].map(function (x) { return x == null ? null : x; })); }, once = iz(sec), hesap = function () { return KBL.belge(K, B.i, { sec: sec, alan: d0.alan || {}, atama: B.atama }); };
      var ucusMu = function (k) { return !!k && !/\s-\s/.test(k); };
      if (v.tur === 'hava') {
        if (!v.bacak.length || !(v.bacak[0].kod || v.bacak[0].firma)) v = { tur: 'hava', bacak: [{ kod: '' }] };
        var yol2 = B.tur2 && B.tur2 !== 'ucak' ? { kod2: sec.kod2, a2: sec.a2 } : null;   // uçuştan sonra karayolu ya da trenle devam: formda sorulmaz, olduğu gibi kalır
        delete sec.kod1; delete sec.a1; delete sec.kod2; delete sec.a2;
        [1, 2].forEach(function (n) {
          var x = v.bacak[n - 1] || { kod: '' }, oto = hesap(), ok = oto['kod' + n];
          if (n === 2 && !x.kod && (yol2 || (ok && oto.tur2 !== 'ucak'))) { if (yol2 && yol2.kod2 != null && !oto.ulasir) { sec.kod2 = yol2.kod2; if (yol2.a2) sec.a2 = yol2.a2; } return; }
          if (KBL.ank(UC.kodDuz(ok)) !== KBL.ank(x.kod) || (ok && !x.kod)) sec['kod' + n] = x.kod;
          if (!x.kod) { if (n === 1 && (x.firma || x.kalkis || x.varis)) { sec.a1 = {}; ['firma', 'kalkis', 'varis'].forEach(function (a) { if (x[a]) sec.a1[a] = x[a]; }); } if (sec['kod' + n] === '' && !ok) delete sec['kod' + n]; return; }
          var r = KBL.seferBul(K, x.kod) || KBL.seferBul(K, ok && KBL.ank(UC.kodDuz(ok)) === KBL.ank(x.kod) ? ok : ''), fark = {};
          if (!r && x.firma && x.nereden && x.nereye && x.kalkis && x.varis) { KBL.seferEkle(K, x); eklenen.push(x.kod); return; }
          ['firma', 'nereden', 'nereye', 'kalkis', 'varis'].forEach(function (a) { if (!x[a] || (r && KBL.ank(r[a]).replace(/\s+/g, '') === KBL.ank(x[a]).replace(/\s+/g, '')) || (a === 'firma' && r && UC.onek(x.kod) && r.firma)) return; fark[a] = x[a]; });
          if (Object.keys(fark).length) sec['a' + n] = fark;
        });
      } else if (v.tur === 'kara') {
        if (ucusMu(sec.kod1)) { delete sec.kod1; delete sec.a1; } if (ucusMu(sec.kod2) || sec.kod2 === '') { delete sec.kod2; delete sec.a2; }
        delete sec.a1; var O = hesap();
        if (O.tur1 !== 'kara') { var a = O.alan.tmIl || (KBL.guzergah(O.is.guz) || [])[0], c = O.alan.nmIl || (KBL.guzergah(O.is.guz) || [])[1]; if (a && c) { sec.kod1 = KBL.baslik(a) + ' - ' + KBL.baslik(c); O = hesap(); if (O.kod2) sec.kod2 = ''; } }
        var A1 = O.ayak.a1 || {}, f2 = {}; ['kalkis', 'varis'].forEach(function (q) { if (v[q] && v[q] !== A1[q]) f2[q] = v[q]; });
        // güzergâh rehberde yoksa ve iki saat de yazıldıysa rehbere girer (belge sayfasındaki gibi); rehberdeyse saat yalnız bu taşımada geçerlidir
        if (Object.keys(f2).length) { if (O.kod1 && !KBL.seferBul(K, O.kod1) && v.kalkis && v.varis && A1.nereden && A1.nereye) { KBL.seferEkle(K, Object.assign({}, A1, { kod: O.kod1, kalkis: v.kalkis, varis: v.varis })); eklenen.push(O.kod1); } else sec.a1 = f2; }
      } else { if (ucusMu(sec.kod1)) delete sec.kod1; if (ucusMu(sec.kod2)) delete sec.kod2; if (!sec.kod1) delete sec.a1; if (!sec.kod2) delete sec.a2; }
      if (iz(sec) === once && !eklenen.length) return false;
      KBL.duzYaz(K, B.anahtar, sec, null); if (eklenen.length) A.olay('Kurye belgesi rehberine sefer eklendi', eklenen.join(', ')); duzKaydet(); return true;
    };
    E.yolu = function (anahtar) { return YOL + '/' + encodeURIComponent(anahtar); };

    /* ---------------- ortak parçalar ---------------- */
    var sr = function (x, y) { return y ? '<div class="ktsr"><span>' + x + '</span><b>' + h(y) + '</b></div>' : ''; };
    var kisa = function (ad) { return bos(S(ad).replace(/\n/g, ' ')).replace(/^TÜRKÖK\s+/i, '').replace(/\s*TOPLAMA \(AFEREZ\) MERKEZİ$/i, '').replace(/\s*(ERİŞKİN|PEDİATRİK) HKHNM$/i, ''); };
    var zamanYazi = function (ms) { var d = new Date(ms), p = function (n) { return (n < 10 ? '0' : '') + n; }; return ms ? p(d.getDate()) + '.' + p(d.getMonth() + 1) + '.' + d.getFullYear() : ''; };
    function satirHtml(B) {
      var a = B.alan, p = durumPill(B), kurye = (a.kAd + ' ' + a.kSoyad).trim(), sefer = [B.kod1, B.kod2].filter(Boolean).join(' + ');
      return '<a class="item' + (durmus(B) ? ' kbdur' : '') + '" data-act="goto" data-h="' + E.yolu(B.anahtar) + '"><div class="t1"><span class="name">' + h(KBL.belgeAd(B)) + '</span><span class="pillx ' + p[1] + '">' + h(p[0]) + '</span></div>' +
        '<div class="t2 ellipsis">' + h(kisa(a.tmAd) || 'Toplama merkezi yok') + ' → ' + h(kisa(a.nmAd) || 'nakil merkezi yok') + '</div>' +
        '<div class="t2 ellipsis">' + h([B.gun != null ? DT.fmt(B.gun) : 'tarih yok', kurye || 'kurye yok', KBL.bicim(B), sefer].filter(Boolean).join(' · ')) + '</div></a>';
    }
    function yokHtml() {
      var hata = D.durum === 'hata' ? '<div class="issues"><b>Saklanan kaynak açılamadı</b>' + h(D.ileti) + '. Çalışma kitabını yeniden yükleyin.</div>' : '';
      return hata + '<div class="card pad"><h2>Çalışma kitabını yükleyin</h2>' +
        '<div class="small muted">Biriminizin kurye belgelerini hazırladığı “Organizasyon Talebi” Excel dosyasını seçin (.xlsx ya da .xlsm). Uygulama iş listesini, rehberi (toplama ve nakil merkezleri, uçuşlar, güzergâhlar), ' +
        'kurye kartlarını, fotoğrafları ve formun sabit yazılarını okur. Sonra her ürün taşımanın belgesi kendiliğinden dolar.</div>' +
        '<div class="small muted" style="margin-top:8px">Kitap ve içindeki kişisel bilgiler yalnız bu cihazda durur; yedeğe ve paylaşılan dosyalara girmez. İnternet gerekmez.</div>' +
        (A.oniz() ? '<div class="small muted" style="margin-top:10px">Önizlemede dosya yüklenmez.</div>' : '<div class="btns" style="margin-top:12px"><button class="btn pri" data-act="kbSec">' + I.up + 'Excel seç</button></div>') + '</div>';
    }

    /* ---------------- liste sayfası ---------------- */
    function listeIc() {
      var K = D.K, t = A.bugun(), q = U.q.trim(), o = '';
      if (q) {
        var R = KBL.araKayit(K, bagAl(), q).map(function (a) { return function () { return kayitBelge(a); }; }).concat(KBL.ara(K, q).map(function (i) { return function () { return belge(i); }; }));
        if (!R.length) return '<div class="card pad">' + A.bos(q.replace(/\s/g, '').length < 3 ? 'En az üç harf ya da rakam yazın' : 'İş emri bulunamadı', 'Takip No, donör ya da hasta numarası, kurye ya da merkez adıyla arayın.') + '</div>';
        o = '<div class="summary">' + num(R.length) + ' iş emri</div><div class="card list">' + R.slice(0, U.lim).map(function (f) { return satirHtml(f()); }).join('') + '</div>';
        if (R.length > U.lim) o += '<button class="btn block" data-act="kbDaha">Daha fazla göster (' + num(R.length - U.lim) + ')</button>';
        return o;
      }
      var buHafta = DT.weekStart(t), bas = U.hafta != null ? U.hafta : buHafta, L = haftaListe(bas), bek = L.filter(bekleyen), hazir = bek.filter(function (B) { return !B.eksik; }).length, teslim = L.filter(bitti).length, duran = L.filter(durmus).length, disari = L.filter(karsi).length, yalniz = L.filter(function (B) { return B.sanal && !durmus(B); }).length, a = DT.parts(bas), b = DT.parts(bas + 6);
      o = '<div class="datebar"><button class="icon" data-act="kbHafta" data-v="-7" aria-label="Önceki hafta">' + I.left + '</button><div class="inp center">' + a.d + ' ' + DT.AYLAR[a.m - 1] + ' – ' + b.d + ' ' + DT.AYLAR[b.m - 1] + ' ' + b.y +
        '</div><button class="icon" data-act="kbHafta" data-v="7" aria-label="Sonraki hafta">' + I.right + '</button></div>' + (bas !== buHafta ? '<button class="btn sm block" data-act="kbHafta" data-v="0" style="margin-bottom:8px">● Bu hafta</button>' : '');
      if (!L.length) return o + '<div class="card pad">' + A.bos('Bu hafta ürün taşıma yok', bagAl() ? 'Bu haftaya düşen ürün taşıma ne uygulamadaki planlamada ne de kitabın iş listesinde var.' : 'Kitabın iş listesinde bu haftaya düşen iş emri yok. Uygulamadaki iş emri tablosu yüklü değil: Mihmandarlık masasından yükleyince planladığınız taşımalar da burada görünür.') + '</div>';
      var kuryesiz = bek.filter(function (B) { return !B.kuryeAd && !B.alan.kAd; }).length, eksikli = bek.length - hazir - kuryesiz;
      o += '<div class="summary">' + (L.length - duran) + ' ürün taşıma' + (teslim ? ' · ' + teslim + ' teslim edildi' : '') + (bek.length ? ' · ' + hazir + ' belge hazır' : '') + (eksikli ? ' · ' + eksikli + ' belgede eksik var' : '') + (kuryesiz ? ' · ' + kuryesiz + ' taşımada kurye yok' : '') +
        (disari ? ' · ' + disari + ' yurt dışı' : '') + (duran ? ' · ' + duran + ' iptal ya da ertelenmiş' : '') + '</div>' +
        (hazir ? '<button class="btn pri block" data-act="kbToplu" style="margin-bottom:10px">' + I.doc + 'Hazır ' + hazir + ' belgeyi tek PDF yap</button>' : '') +
        (duran ? '<div class="small muted" style="margin:0 4px 10px">İş listesinde iptal edilmiş ya da ertelenmiş görünen iş emirleri üstü çizili yazılır; eksik sayılmaz ve toplu PDF’e girmez.</div>' : '') +
        (yalniz ? '<div class="small muted" style="margin:0 4px 10px">' + yalniz + ' taşıma yalnız uygulamada planlı, kitabın iş listesinde yok. Belgesi uygulamadaki kayıttan dolar; Takip No’sunu siz yazarsınız.</div>' : '');
      for (var g = 0; g < 7; g++) {
        var gun = bas + g, G = L.filter(function (B) { return B.gun === gun; });
        if (!G.length) continue;
        o += '<div class="card pad ktgr' + (gun === t ? ' ktbugun' : '') + '"><div class="kth"><h2>' + DT.GUNLER[g] + ' · ' + DT.fmtShort(gun) + (gun === t ? ' · bugün' : '') + '</h2><span class="pillx p-pri">' + G.filter(function (B) { return !durmus(B); }).length + '</span></div></div><div class="card list">' + G.map(satirHtml).join('') + '</div>';
      }
      return o;
    }
    function scrListe() {
      var K = D.K, k = A.kabuk(num(K.is.length) + ' iş emri · ' + num(K.kurye.length) + ' kurye · ' + num(K.merkez.length) + ' merkez · ' + num(K.sefer.length + ((K.ek && K.ek.sefer) || []).length) + ' sefer');
      var html = k.on + '<div class="search kbara">' + I.search + '<input class="inp" id="kbq" type="search" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="search" aria-label="İş emri ara" ' +
        'placeholder="Takip No, donör ya da hasta no, kurye, merkez" value="' + h(U.q) + '"></div><div id="kbliste">' + listeIc() + '</div>' +
        '<div class="kbkaynak"><span class="grow small muted">' + h(K.dosya || 'Çalışma kitabı') + (K.zaman ? ' · ' + zamanYazi(K.zaman) + ' tarihinde yüklendi' : '') + '</span><button class="btn sm" data-act="kbKaynak">' + I.doc + 'Kaynak</button></div>' +
        '<div class="note">Listede uygulamada planlanan bütün ürün taşımalar ve kitabın iş listesi birlikte durur. Belge iş emrinden ve rehberden kendiliğinden dolar; kurye ve taşıma tarihi Kurye Ataması’nda girilmişse oradan alınır. “Hazır” belgede eksik yoktur. ' +
        'Kitabı güncelledikçe yeniden yükleyin: yaptığınız düzeltmeler iş emrinde kalır.</div>' + k.son;
      return { title: KBL.AD, html: html, after: function () { if (k.sonra) k.sonra(); bagla(); } };
    }
    function bagla() {
      var g = A.el('#kbq'); if (!g) return;
      g.addEventListener('input', function () { U.q = g.value; U.lim = 30; clearTimeout(araT); araT = setTimeout(yenile, 160); });
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter') { clearTimeout(araT); yenile(); g.blur(); } });
    }
    function yenile() { var l = A.el('#kbliste'); if (l && D && D.durum === 'var') l.innerHTML = listeIc(); }

    /* ---------------- belge sayfası ---------------- */
    var BOLUM = [['kurye', 'Kurye'], ['urun', 'Ürün ve toplama'], ['ulasim', 'Toplama merkezine ulaşım'], ['ana', 'Taşıma seferleri'], ['merkez', 'Merkezler'], ['konaklama', 'Konaklama'], ['devir', 'Devir teslim']];
    function scrBelge(no) {
      var K = D.K, B = belgeBul(no), k;
      if (!B) { k = A.kabuk('İş emri bulunamadı'); return { title: KBL.AD, back: true, html: k.on + '<div class="card pad">' + A.bos(KBL.kayitMi(no) ? 'İş emri uygulamada bulunamadı' : '“' + no + '” iş listesinde yok', 'Tablo ya da kitap yenilenmiş olabilir; listeye dönüp arayın.') + '</div>' + k.son, after: k.sonra }; }
      var a = B.alan, ad = KBL.belgeAd(B), p = durumPill(B), eksik = B.uyari.filter(function (u) { return u.s === 2; }), bilgi = B.uyari.filter(function (u) { return u.s === 1; }), dz = duzSay(B);
      k = A.kabuk(ad + ' · ' + (B.gun != null ? DT.fmt(B.gun) : 'tarih yok'));
      var html = k.on + '<div class="card pad"><div class="kth"><h2>' + h(ad) + '</h2><span class="pillx ' + p[1] + '">' + h(p[0]) + '</span></div>' +
        sr('Taşıma', [B.gun != null ? KBL.uzunTarih(B.gun) : '', KBL.bicim(B), [B.kod1, B.kod2].filter(Boolean).join(' + ')].filter(Boolean).join(' · ')) + sr('Toplama merkezi', bos(S(a.tmAd).replace(/\n/g, ' '))) + sr('Nakil merkezi', bos(S(a.nmAd).replace(/\n/g, ' '))) +
        sr('Kurye', [(a.kAd + ' ' + a.kSoyad).trim(), B.devir ? 'ilk kurye: ' + KBL.adYaz(B.ilkAd) : '', B.kaynak === 'atama' ? 'uygulamadaki atamadan' : B.kaynak === 'liste' ? 'iş listesinden' : B.kaynak === 'secim' ? 'elle seçildi' : ''].filter(Boolean).join(' · ')) +
        (B.durum ? '<div class="issues" style="margin-top:10px"><b>' + (B.durumYer === 'liste' ? 'İş listesinde' : 'Uygulamada') + (B.durum === 'iptal' ? ' bu iş emri iptal görünüyor' : B.durum === 'ertele' ? ' bu iş emri ertelenmiş görünüyor' : ' ürün teslim edilmiş görünüyor') + '</b>Belge yine de hazırlanabilir.</div>' : '') +
        (eksik.length ? '<div class="issues" style="margin-top:10px"><b>' + eksik.length + ' eksik var</b><ul class="kbuy">' + eksik.map(function (u) { return '<li><button type="button" class="kbuyb" data-act="kbBolum" data-v="' + bolumAd(u.k) + '" data-no="' + h(B.anahtar) + '">' + h(u.y) + '</button></li>'; }).join('') + '</ul></div>' : '') +
        (B.sanal ? '<div class="small muted" style="margin-top:8px">Bu iş emri kitabın iş listesinde yok; belge uygulamadaki kayıttan dolduruldu.</div>' : '') +
        (bilgi.length ? '<ul class="kbbil small muted">' + bilgi.map(function (u) { return '<li>' + h(u.y) + '</li>'; }).join('') + '</ul>' : '') +
        '<div class="btns" style="margin-top:12px"><button class="btn pri" data-act="kbPdf" data-no="' + h(B.anahtar) + '">' + I.doc + (eksik.length ? 'Eksiğiyle PDF yap' : 'PDF yap') + '</button>' +
        '<button class="btn" data-act="kbBuyut">' + I.search + (U.buyuk ? 'Küçült' : 'Büyüt') + '</button></div></div>' +
        '<div class="kbon' + (U.buyuk ? ' buyuk' : '') + '" id="kbon">' + KBL.svg(KBL.cizim(B, K), KBL.UZUN + ' ' + ad) + '</div>' +
        '<div class="sec-title">Belgeyi düzelt</div><div class="card list">' + BOLUM.map(function (b) {
          var n = dz[b[0]] || 0, uy = eksik.filter(function (u) { return bolumAd(u.k) === b[0]; }).length;
          return '<button type="button" class="item kbbol" data-act="kbBolum" data-v="' + b[0] + '" data-no="' + h(B.anahtar) + '"><div class="t1"><span class="name">' + b[1] + '</span>' + (uy ? '<span class="pillx p-or">' + uy + ' eksik</span>' : n ? '<span class="pillx p-pri">' + n + ' düzeltme</span>' : '') + '</div><div class="t2 ellipsis">' + h(bolumOzet(b[0], B)) + '</div></button>';
        }).join('') + '</div>' +
        (dz.top ? '<div class="btns"><button class="btn danger" data-act="kbSifirla" data-no="' + h(B.anahtar) + '">Düzeltmeleri kaldır (' + dz.top + ')</button></div>' : '') +
        '<div class="note">Boş bırakılan alan kitaptan kendiliğinden dolar; düzeltmeler yalnız bu iş emrinde ve bu cihazda kalır. Önizlemedeki yazı tipi PDF’tekinden az farklı görünebilir; ölçüler aynıdır.</div>' + k.son;
      return { title: KBL.AD, back: true, html: html, after: k.sonra };
    }
    var bolumAd = function (k) { return k === 'tm' || k === 'nm' ? 'merkez' : k; };
    function duzSay(B) {
      var d = (D.K.duz && D.K.duz[B.anahtar]) || { sec: {}, alan: {} }, o = { top: 0 }, ekle = function (b) { o[b] = (o[b] || 0) + 1; o.top++; };
      var SB = { kurye: 'kurye', ilk: 'devir', tarih: 'urun', kod1: 'ana', kod2: 'ana', yedek: 'ana', a1: 'ana', a2: 'ana', uKod: 'ulasim', uOnce: 'ulasim', u1: 'ulasim' };
      Object.keys(d.sec || {}).forEach(function (k) { if (SB[k] && !(k === 'uOnce' && d.sec.uKod == null)) ekle(SB[k]); });
      B.duzeltme.forEach(function (k) { ekle(/^k[A-Z]|^sofor$/.test(k) ? 'kurye' : /^(tm|nm)/.test(k) ? 'merkez' : /^(otel|giris|cikis)/.test(k) ? 'konaklama' : k === 'devir' ? 'devir' : 'urun'); });
      return o;
    }
    function bolumOzet(b, B) {
      var a = B.alan, v = function (x) { return x && x !== '-' ? x : ''; };
      if (b === 'kurye') return [(a.kAd + ' ' + a.kSoyad).trim() || 'kurye yok', a.kGsm, a.kTc ? 'kimlik no ' + (root.TK ? root.TK.maske(a.kTc) : 'var') : '', B.kurye && B.kurye.foto ? 'fotoğraf var' : 'fotoğraf yok'].filter(Boolean).join(' · ');
      if (b === 'urun') return [a.urun, a.tarih, a.saat, a.canta].filter(Boolean).join(' · ');
      if (b === 'ulasim') return [v(a.u1f), v(a.u1k), v(a.u1ks) && v(a.u1ks) + '–' + v(a.u1vs)].filter(Boolean).join(' · ') || 'yazılmamış';
      if (b === 'ana') return [[v(a.a1k), v(a.a1ks) && a.a1ks + '–' + v(a.a1vs)].filter(Boolean).join(' '), [v(a.a2k), v(a.a2ks) && a.a2ks + '–' + v(a.a2vs)].filter(Boolean).join(' '), B.devir ? 'yedek yerine devir notu' : B.sec.yedek === 'yok' ? 'yedek yok' : 'yedek ertesi gün'].filter(Boolean).join(' · ') || 'sefer yok';
      if (b === 'merkez') return [a.tmIl, a.nmIl].filter(Boolean).join(' → ') || 'rehberde yok';
      if (b === 'konaklama') return [a.otel, a.giris].filter(Boolean).join(' · ') || 'yazılmamış';
      return B.devir ? 'ilk kurye: ' + KBL.adYaz(B.ilkAd) : 'yok (tek kurye)';
    }

    /* ---------------- düzeltme pencereleri ---------------- */
    var alanGir = function (id, etiket, deger, ipucu, o) {
      o = o || {};
      return '<div class="field"><label for="' + id + '">' + h(etiket) + '</label><input class="inp" id="' + id + '" name="' + id + '" type="' + (o.tip || 'text') + '" autocomplete="off" spellcheck="false" value="' + h(deger) + '"' + (ipucu ? ' placeholder="' + h(ipucu) + '"' : '') +
        (o.liste ? ' list="' + o.liste + '"' : '') + (o.mod ? ' inputmode="' + o.mod + '"' : '') + '></div>';
    };
    // alan düzeltmeleri: kutuda yalnız elle yazılan değer durur, kitaptan gelen değer soluk yazıyla görünür
    function alanlarHtml(L, B, duz) { return L.map(function (q) { return alanGir('kba_' + q[0], q[1], duz[q[0]] != null ? duz[q[0]] : '', B.hesap[q[0]] || 'boş', { mod: q[0] === 'kTc' ? 'numeric' : '' }); }).join(''); }
    function ayakHtml(on, baslik, B, sec) {
      var A0 = B.ayak[on] || {}, d = sec[on] || {};
      return '<details class="kbay"' + (Object.keys(d).length || (B.ayak[on] && (!A0.kalkis || !A0.varis || !A0.nereden || !A0.nereye)) ? ' open' : '') + '><summary>' + h(baslik) + '</summary>' +
        KBL.AYAK_ALAN.filter(function (q) { return q[0] !== 'kod'; }).map(function (q) { return alanGir('kby_' + on + '_' + q[0], q[1], d[q[0]] != null ? d[q[0]] : '', A0[q[0]] || (q[0] === 'kalkis' || q[0] === 'varis' ? 'SS:DD' : 'boş')); }).join('') + '</details>';
    }
    var kuryeSec = function (id, etiket, secili, bosYazi) {
      var bulundu = false, ic = D.K.kurye.map(function (k) { var ad = KBL.kuryeAd(k), on = !!secili && KBL.ank(secili) === KBL.ank(ad); if (on) bulundu = true; return '<option value="' + h(ad) + '"' + (on ? ' selected' : '') + '>' + h(ad) + (k.tc && k.gsm ? '' : ' · bilgisi eksik') + '</option>'; }).join('');
      return '<div class="field"><label for="' + id + '">' + h(etiket) + '</label><select class="inp" id="' + id + '" name="' + id + '"><option value="">' + h(bosYazi) + '</option>' + ic + (secili && !bulundu ? '<option selected value="' + h(secili) + '">' + h(secili) + ' · rehberde yok</option>' : '') + '</select></div>';
    };
    // merkez adı rehberde birebir yoksa: hangi merkez olduğu bir kez seçilir, aynı ad sonraki belgelerde kendiliğinden bulunur
    function merkezSecim(tip, B) {
      var c = B.merkez[tip], ad = bos(B.is[tip]); if (!ad || c.yol === 'tam') return '';
      var L = KBL.merkezListe(D.K, tip).map(function (x) { return x.m; }).sort(function (x, y) { return bos(x.ad).localeCompare(bos(y.ad), 'tr'); }), sec = c.yol === 'secim' ? KBL.ank(c.m.ad) : '';
      var opt = function (m) { return '<option value="' + h(bos(m.ad)) + '"' + (KBL.ank(m.ad) === sec ? ' selected' : '') + '>' + h(bos(m.ad)) + '</option>'; };
      return '<div class="field"><label for="kbm_' + tip + '">Rehberdeki merkez</label><select class="inp" id="kbm_' + tip + '" name="kbm_' + tip + '"><option value="">' + (c.yol === 'yakin' ? 'Kendiliğinden: ' + h(bos(c.m.ad)) : '— seçin —') + '</option>' +
        (c.aday.length ? '<optgroup label="Yakın merkezler">' + c.aday.map(opt).join('') + '</optgroup>' : '') + '<optgroup label="Rehberdeki bütün merkezler">' + L.filter(function (m) { return c.aday.indexOf(m) < 0; }).map(opt).join('') + '</optgroup></select>' +
        '<div class="hint">Yazılan ad: “' + h(ad) + '”. Seçiminiz bu ad için saklanır; adres ve iletişim rehberden dolar.</div></div>';
    }
    function bolumSheet(no, b) {
      var K = D.K, B = belgeBul(no); if (!B) return; no = B.anahtar;
      var d0 = (K.duz && K.duz[no]) || {}, sec = Object.assign({}, d0.sec || {}), duz = Object.assign({}, d0.alan || {}), is = B.is, ic = '', ad = BOLUM.filter(function (x) { return x[0] === b; })[0];
      if (!ad) return;
      if (b === 'kurye') {
        ic = kuryeSec('kbs_kurye', 'Belgenin kuryesi', sec.kurye || '', 'Kendiliğinden: ' + (B.otoKurye ? KBL.adYaz(B.otoKurye) : 'atanmamış')) +
          '<div class="hint">Boş bırakılırsa uygulamadaki Kurye Ataması’ndan, orada yoksa iş listesinden alınır. Telefon, kimlik numarası ve fotoğraf kitaptaki kurye kartından gelir.</div>' + alanlarHtml(KBL.ALAN.kurye, B, duz);
      } else if (b === 'urun') {
        ic = alanGir('kbs_tarih', 'Toplama (taşıma) tarihi', sec.tarih != null && sec.tarih !== '' ? DT.iso(+sec.tarih) : '', '', { tip: 'date' }) + '<div class="hint">Boş bırakılırsa: ' + (B.otoGun != null ? DT.fmt(B.otoGun) : 'tarih yazılmamış') + '</div>' + alanlarHtml(KBL.ALAN.urun, B, duz);
      } else if (b === 'ulasim') {
        ic = '<div class="hint" style="margin-bottom:8px">Kendiliğinden: kurumun aracıyla, formdaki saatlerle. Kurye toplama merkezinin iline uçak ya da trenle gidecekse seferin kodunu yazın.</div>' +
          alanGir('kbs_uKod', 'Gidiş seferi (kod ya da güzergâh)', sec.uKod || '', 'yok · kurumun aracı', { liste: 'kbsefer' }) +
          '<div class="field"><label class="kbchk"><input type="checkbox" name="kbs_uOnce"' + (sec.uKod != null && +sec.uOnce === 0 ? '' : ' checked') + '> Sefer toplamadan bir gün önce</label></div>' + ayakHtml('u1', 'Gidişin bilgilerini elle yaz', B, sec);
      } else if (b === 'ana') {
        var bek = function (s) { var v = B.ayak.a1 && /^(\d\d):(\d\d)$/.exec(B.ayak.a1.varis || ''), k2 = /^(\d\d):(\d\d)$/.exec(s.kalkis || ''); if (!v || !k2) return ''; var dk = ((+k2[1] * 60 + +k2[2]) - (+v[1] * 60 + +v[2]) + 1440) % 1440; return ' · bekleme ' + (dk >= 60 ? Math.floor(dk / 60) + ' sa ' : '') + (dk % 60) + ' dk'; };
        ic = '<div class="hint" style="margin-bottom:8px">' + (B.sanal ? 'Uygulamada' : 'İş listesinde') + ': ' + h([is.vas || 'vasıta yazılmamış', is.guz || 'güzergâh yazılmamış'].join(' · ')) + '</div>' +
          alanGir('kbs_kod1', '1. ayak · sefer kodu ya da güzergâh', sec.kod1 != null ? sec.kod1 : '', B.kod1 || 'yok', { liste: 'kbsefer' }) + ayakHtml('a1', '1. ayağın bilgilerini elle yaz' + (B.ayak.a1 && !B.rehberde.a1 ? ' (rehberde yok)' : ''), B, sec) +
          (B.aday1.length ? '<div class="hint">Rehberde ' + h(KBL.baslik(B.alan.tmIl)) + ' → ' + h(KBL.baslik(B.alan.nmIl)) + ' seferleri; biletlenen sefere dokunun:</div><div class="chips kbaday">' + B.aday1.slice(0, 12).map(function (s) { return '<button type="button" class="chip" data-act="kbAday" data-g="kbs_kod1" data-v="' + h(s.kod) + '">' + h(s.kod + ' · ' + s.kalkis + '–' + s.varis) + '</button>'; }).join('') + '</div>' : '') +
          alanGir('kbs_kod2', '2. ayak · aktarma ya da devam seferi', sec.kod2 != null ? sec.kod2 || 'yok' : '', B.kod2 || 'yok', { liste: 'kbsefer' }) +
          (B.kod2 && sec.kod2 == null ? '<div class="hint">Kendiliğinden seçilen devam seferini kaldırmak için “yok” yazın.</div>' : '') +
          (B.aday2.length ? '<div class="hint">Rehberdeki adaylar (' + h(KBL.sehir(B.ayak.a1.nereye)) + ' → ' + h(KBL.baslik(B.alan.nmIl)) + '):</div><div class="chips kbaday">' + B.aday2.slice(0, 8).map(function (s) { return '<button type="button" class="chip" data-act="kbAday" data-v="' + h(s.kod) + '">' + h(s.kod + (s.kalkis ? ' · ' + s.kalkis + '–' + s.varis : '') + bek(s)) + '</button>'; }).join('') + '</div>' : '') +
          ayakHtml('a2', '2. ayağın bilgilerini elle yaz' + (B.ayak.a2 && !B.rehberde.a2 ? ' (rehberde yok)' : ''), B, sec) +
          '<div class="field"><label for="kbs_yedek">Yedek seçenek</label><select class="inp" id="kbs_yedek" name="kbs_yedek"><option value="">Ertesi gün, aynı seferler</option><option value="yok"' + (sec.yedek === 'yok' ? ' selected' : '') + '>Yok</option></select></div>' +
          '<div class="field"><label class="kbchk"><input type="checkbox" name="kbs_rehber" checked> Elle yazdığım seferi bu cihazdaki rehbere de kaydet (sonraki belgelerde kendiliğinden gelir)</label></div>';
      } else if (b === 'merkez') {
        ic = '<div class="formsec">Toplama merkezi</div>' + merkezSecim('tm', B) + alanlarHtml(KBL.ALAN.tm, B, duz) + '<div class="formsec">Nakil merkezi</div>' + merkezSecim('nm', B) + alanlarHtml(KBL.ALAN.nm, B, duz);
      } else if (b === 'konaklama') ic = alanlarHtml(KBL.ALAN.konaklama, B, duz);
      else {
        ic = kuryeSec('kbs_ilk', 'Ürünü toplama merkezinden alan ilk kurye', sec.ilk != null ? sec.ilk : B.ilkAd, 'Yok · belgenin kuryesi kendisi alır') +
          '<div class="hint">İlk kurye seçilirse belgede şoför olarak yazılır ve yedek seçeneğin yerinde devir teslim notu yer alır.</div>' +
          '<div class="field"><label for="kba_devir">Devir teslim notu</label><textarea class="inp" id="kba_devir" name="kba_devir" rows="5" placeholder="' + h(B.hesap.devir || 'İlk kurye seçilince kendiliğinden yazılır') + '">' + h(duz.devir != null ? duz.devir : '') + '</textarea></div>';
      }
      A.sheet('<h3>' + h(ad[1]) + '</h3><div class="sub">' + h(KBL.belgeAd(B)) + ' · boş bırakılan alan kitaptan kendiliğinden dolar (soluk yazı o değerdir)</div>' +
        '<form id="kbf" autocomplete="off">' + ic + '<datalist id="kbsefer">' + seferSecenek() + '</datalist>' +
        '<div class="btns" style="margin-top:12px"><button type="button" class="btn" data-act="closeSheet">Vazgeç</button><button type="submit" class="btn pri">Kaydet</button></div></form>');
      var f = A.el('#kbf'); if (f) f.addEventListener('submit', function (e) { e.preventDefault(); bolumKaydet(no, b, f, B); });
    }
    function seferSecenek() {
      var gor = {}, o = '';
      ((D.K.ek && D.K.ek.sefer) || []).concat(D.K.sefer).forEach(function (s) { if (gor[s.kod] || !s.kod) return; gor[s.kod] = 1; o += '<option value="' + h(s.kod) + '">' + h([s.firma, s.kalkis && s.kalkis + '–' + s.varis].filter(Boolean).join(' · ')) + '</option>'; });
      return o;
    }
    function bolumKaydet(no, b, f, B) {
      var K = D.K, d0 = (K.duz && K.duz[no]) || {}, sec = Object.assign({}, d0.sec || {}), duz = Object.assign({}, d0.alan || {});
      var al = function (ad) { var el = f.elements[ad]; return el ? bos(el.value) : null; }, secYaz = function (k, v) { if (v == null) return; if (v === '') delete sec[k]; else sec[k] = v; };
      var alanYaz = function (L) { L.forEach(function (q) { var v = al('kba_' + q[0]); if (v == null) return; if (v === '' || v === S(B.hesap[q[0]])) delete duz[q[0]]; else duz[q[0]] = q[0] === 'saat' ? KBL.saatOku(v) || v : q[0] === 'kTc' ? v.replace(/\s+/g, '') : v; }); };
      var ayakYaz = function (on) { var o = {}; KBL.AYAK_ALAN.forEach(function (q) { var v = al('kby_' + on + '_' + q[0]); if (v) o[q[0]] = q[0] === 'kalkis' || q[0] === 'varis' ? KBL.saatOku(v) || v : v; }); if (Object.keys(o).length) sec[on] = o; else delete sec[on]; return o; };
      var saatHatali = function (on) { return ['kalkis', 'varis'].some(function (x) { var v = al('kby_' + on + '_' + x); return v && !KBL.saatOku(v); }); };
      if (b === 'kurye') {
        var onceki = sec.kurye || '', yeni = al('kbs_kurye');
        secYaz('kurye', yeni);
        if (KBL.ank(onceki) !== KBL.ank(yeni)) KBL.ALAN.kurye.forEach(function (q) { delete duz[q[0]]; });   // kurye değişti: öncekine yazılan düzeltmeler kalkar
        else {
          var tc = al('kba_kTc'), uyruk = al('kba_kUyruk') || B.alan.kUyruk;
          if (tc && uyruk === 'TR' && root.TK && root.TK.sorun(tc)) { A.toast(root.TK.sorun(tc)); return; }
          alanYaz(KBL.ALAN.kurye);
        }
      } else if (b === 'urun') {
        var nv = al('kba_no'), dolu = nv && nv !== B.hesap.no ? KBL.noDolu(K, nv, no, B.alan.donor) : ''; if (dolu) { A.toast(dolu); return; }
        var tv = al('kbs_tarih'), g = tv ? DT.fromIso(tv) : null;
        if (tv && g == null) { A.toast('Tarih okunamadı'); return; }
        if (g == null) delete sec.tarih; else sec.tarih = g;
        var sa = al('kba_saat'); if (sa && !KBL.saatOku(sa)) { A.toast('Saati SS:DD biçiminde yazın (örnek 14:30)'); return; }
        alanYaz(KBL.ALAN.urun);
      } else if (b === 'ulasim') {
        if (saatHatali('u1')) { A.toast('Saatleri SS:DD biçiminde yazın (örnek 14:30)'); return; }
        var uk = al('kbs_uKod'); secYaz('uKod', uk);
        if (uk) { if (f.elements.kbs_uOnce && !f.elements.kbs_uOnce.checked) sec.uOnce = 0; else delete sec.uOnce; } else delete sec.uOnce;
        ayakYaz('u1');
      } else if (b === 'ana') {
        if (saatHatali('a1') || saatHatali('a2')) { A.toast('Saatleri SS:DD biçiminde yazın (örnek 14:30)'); return; }
        var k1 = al('kbs_kod1'), k2 = al('kbs_kod2'), o1, o2;
        var oto1 = !(d0.sec && d0.sec.kod1 != null), yokMu = function (v) { return v === '-' || DT.fold(v) === 'yok'; };
        if (k1 === '' || (oto1 && KBL.ank(k1) === KBL.ank(B.kod1))) delete sec.kod1; else sec.kod1 = k1;
        if (k2 === '') delete sec.kod2; else sec.kod2 = yokMu(k2) ? '' : k2;   // boş: kendiliğinden · “yok”: devam seferi yok
        secYaz('yedek', al('kbs_yedek'));
        o1 = ayakYaz('a1'); o2 = ayakYaz('a2');
        if (f.elements.kbs_rehber && f.elements.kbs_rehber.checked) {
          // elle tamamlanan sefer cihazdaki rehbere: kod ve bütün bilgileri olan ayak
          var Y = KBL.belge(K, B.i, { sec: sec, alan: duz, atama: B.atama }), eklendi = [];
          [['a1', o1], ['a2', o2]].forEach(function (x) { var s = Y.ayak[x[0]]; if (Object.keys(x[1]).length && s && s.kod && s.nereden && s.nereye && s.kalkis && s.varis && KBL.seferEkle(K, s)) { eklendi.push(s.kod); delete sec[x[0]]; } });
          if (eklendi.length) A.olay('Kurye belgesi rehberine sefer eklendi', eklendi.join(', '));
        }
      } else if (b === 'merkez') {
        ['tm', 'nm'].forEach(function (tip) {
          var v = al('kbm_' + tip); if (v == null || !KBL.merkezSec(K, tip, B.is[tip], v)) return;
          KBL.ALAN[tip].forEach(function (q) { delete duz[q[0]]; var el = f.elements['kba_' + q[0]]; if (el) el.value = ''; });   // başka merkez seçildi: öncekine yazılan düzeltmeler kalkar
        });
        alanYaz(KBL.ALAN.tm.concat(KBL.ALAN.nm));
      }
      else if (b === 'konaklama') alanYaz(KBL.ALAN.konaklama);
      else { var ilk = al('kbs_ilk'); if (KBL.ank(ilk) === KBL.ank(B.kuryeAd) && ilk) { A.toast('İlk kurye ile belgenin kuryesi aynı kişi olamaz'); return; } sec.ilk = ilk; if (ilk === '' && !(d0.sec && d0.sec.ilk != null) && !B.ilkAd) delete sec.ilk; alanYaz(KBL.ALAN.devir); }
      KBL.duzYaz(K, no, sec, duz);
      duzKaydet().then(function () { A.kapat(); A.toast('Düzeltme kaydedildi'); A.render(); });
    }

    /* ---------------- PDF ---------------- */
    function pdfYap(Ls, sonra) {
      if (!root.PDFR) { A.toast('PDF yazıcı bu sürümde yok'); return; }
      A.busy(true, Ls.length > 1 ? Ls.length + ' belge hazırlanıyor…' : 'Belge hazırlanıyor…');
      setTimeout(function () {
        KBL.pdf(D.K, Ls).then(function (r) {
          A.busy(false);
          A.olay(Ls.length > 1 ? 'Kurye belgeleri üretildi' : 'Kurye belgesi üretildi', Ls.length > 1 ? Ls.length + ' belge · ' + r.m.period : (Ls[0].no || 'numarasız belge') + ' · ' + KBL.bicim(Ls[0]));
          A.pdfSonuc(r.m, r.bytes, r.ad);
          if (sonra) sonra();
        }).catch(function (e) { A.busy(false); A.toast('Belge hazırlanamadı: ' + ((e && e.message) || e)); });
      }, 40);
    }

    /* ---------------- kaynak: yükleme, bilgi, kaldırma ---------------- */
    function ozetSatir(K) {
      var s = K.say, f = K.form || {};
      return sr('İş emri', num(s.is) + ' · ' + num(s.kuryeli) + ' tanesinde kurye yazılı') + sr('Kurye', num(s.kurye) + ' kişi · ' + num(s.foto) + ' fotoğraf · ' + num(s.kimlik) + ' kimlik numarası') +
        sr('Merkez', num(s.merkez) + ' toplama ve nakil merkezi') + sr('Sefer', num(s.sefer) + ' uçuş, tren ve güzergâh') + sr('Form', (f.dokNo || 'form sayfası bulunamadı') + (f.revNo ? ' · revizyon ' + f.revNo : '') + (s.logo ? ' · ' + s.logo + ' logo' : ' · logo yok')) +
        sr('Sayfalar', [K.sayfa.is.join(', '), K.sayfa.rehber, K.sayfa.kart, K.sayfa.form].filter(Boolean).join(' · '));
    }
    function eksikNot(K) {
      var L = [];
      if (!K.sayfa.rehber) L.push('Rehber sayfası (TM/NM, ADRES başlıklı) bulunamadı: merkezlerin adresi ve seferler dolmaz.');
      if (!K.sayfa.kart) L.push('Kurye kartları sayfası bulunamadı: kuryelerin fotoğrafı gelmez.');
      if (!K.sayfa.form) L.push('Kurye belgesi sayfası (KB) bulunamadı: formun sabit yazıları ve logoları boş kalır.');
      if (K.sayfa.form && !K.say.logo) L.push('Formdaki logolar okunamadı.');
      return L.length ? '<div class="issues" style="margin-top:10px"><b>Kitapta eksik var</b>' + L.map(h).join('<br>') + '</div>' : '';
    }
    function kaynakSheet() {
      var K = D.K, ek = (K.ek && K.ek.sefer) || [], mk = (K.ek && K.ek.merkez) || {}, dz = Object.keys(K.duz || {}).length;
      A.sheet('<h3>' + I.doc + 'Kaynak</h3><div class="sub">' + h(K.dosya || 'Çalışma kitabı') + (K.zaman ? ' · ' + zamanYazi(K.zaman) + ' tarihinde yüklendi' : '') + '</div>' + ozetSatir(K) +
        sr('Düzeltme', dz ? num(dz) + ' iş emrinde elle düzeltme var' : '') + eksikNot(K) +
        (ek.length ? '<div class="formsec">Bu cihazda eklenen seferler</div>' + ek.map(function (s) { return '<div class="ktsr"><span>' + h(s.kod) + '</span><b>' + h([s.kalkis && s.kalkis + '–' + s.varis, s.firma].filter(Boolean).join(' · ')) + ' <button type="button" class="btn sm" data-act="kbSeferSil" data-v="' + h(s.kod) + '" aria-label="' + h(s.kod) + ' seferini sil">Sil</button></b></div>'; }).join('') : '') +
        (Object.keys(mk).length ? '<div class="formsec">Seçtiğiniz merkezler</div>' + Object.keys(mk).map(function (x) { return '<div class="ktsr"><span>' + h(x.slice(3)) + '</span><b>' + h(mk[x]) + ' <button type="button" class="btn sm" data-act="kbMerkezSil" data-v="' + h(x) + '" aria-label="' + h(x.slice(3)) + ' eşlemesini sil">Sil</button></b></div>'; }).join('') : '') +
        '<div class="small muted" style="margin:10px 0 12px">Kaynak yalnız bu cihazda durur. İş listesi ya da rehber değişince kitabı yeniden yükleyin: düzeltmeler ve eklediğiniz seferler korunur.</div>' +
        '<div class="btns">' + (A.oniz() ? '' : '<button class="btn" data-act="kbSec">' + I.up + 'Kitabı yeniden yükle</button><button class="btn danger" data-act="kbKaldir">Kaynağı kaldır</button>') + '<button class="btn pri" data-act="closeSheet">Kapat</button></div>');
    }
    function geriCevir(ad, baslik, aciklama) {
      A.sheet('<h3>Kitap yüklenmedi</h3><div class="iared" role="alert"><b>' + h(baslik) + '</b><span>' + h(ad) + '</span></div><div class="sub">' + h(aciklama) + '</div>' +
        '<div class="small muted" style="margin-bottom:12px">' + (D && D.durum === 'var' ? 'Cihazdaki kaynağa dokunulmadı.' : 'Cihaza bir şey kaydedilmedi.') + '</div><div class="btns"><button class="btn pri" data-act="closeSheet">Tamam</button></div>');
    }
    /** Seçilen çalışma kitabını okur ve onayla kaynak yapar. */
    E.yukle = function (buf, ad) {
      if (A.oniz()) { A.busy(false); A.toast('Önizlemede dosya yüklenmez'); return Promise.resolve(false); }
      if (!D) depodanAc();
      if (buf.byteLength > ENCOK) { A.busy(false); geriCevir(ad, 'Dosya çok büyük', 'En çok 80 MB’lik çalışma kitabı yüklenir.'); return Promise.resolve(false); }
      A.busy(true, 'Çalışma kitabı okunuyor…');
      return KBL.oku(buf, { dosya: ad, ilerleme: function (y) { A.busy(true, y); } }).then(function (K) {
        A.busy(false);
        var once = D && D.durum === 'yok' && (Object.keys(BOS.duz).length || BOS.ek) ? BOS : null;   // kitap yüklenmeden atama ekranında yazılmış uçuşlar
        var eski = D && D.durum === 'var' ? D.K : null, tasinan = eski ? Object.keys(eski.duz || {}).filter(function (no) { return KBL.kayitMi(no) || KBL.isNo(K, no) >= 0; }).length : 0;
        A.sheet('<h3>' + I.doc + 'Kitap okundu</h3><div class="sub">Kaydedince kurye belgeleri bu kitaptan kendiliğinden dolar.</div>' + sr('Dosya', ad) + ozetSatir(K) + eksikNot(K) +
          (eski ? '<div class="issues" style="margin-top:10px"><b>Şimdiki kaynağın yerine geçer</b>' + h(eski.dosya || 'önceki kitap') + (tasinan ? ' · ' + tasinan + ' iş emrindeki düzeltmeler korunur' : '') + '</div>' : '') +
          '<div class="btns" style="margin-top:12px"><button class="btn" data-act="closeSheet">Vazgeç</button><button class="btn pri" id="kbKaydet">Kaynağı kaydet</button></div>');
        var dg = A.el('#kbKaydet');
        if (dg) dg.onclick = function () {
          A.kapat(); A.busy(true, 'Kaydediliyor…');
          if (eski || once) KBL.duzTasi(K, eski || once);
          var duz = K.duz, ek = K.ek;
          A.yaz(K).then(function () { D = { durum: 'var', K: K }; K.duz = duz; K.ek = ek; return duzKaydet(); }).then(function () {
            A.busy(false); ozetOn = null; U.q = ''; U.hafta = null;
            A.olay('Kurye belgesi kaynağı yüklendi', ad + ' · ' + K.say.is + ' iş emri · ' + K.say.kurye + ' kurye · ' + K.say.merkez + ' merkez · ' + K.say.sefer + ' sefer');
            A.toast('Kaynak kaydedildi: ' + num(K.say.is) + ' iş emri');
            if (A.sayfada()) A.render(); else A.git(YOL);
          }, function (e) { A.busy(false); A.toast('Kaynak kaydedilemedi: ' + ((e && e.message) || 'depo hatası')); });
        };
        return true;
      }, function (e) {
        A.busy(false);
        geriCevir(ad, e && e.kod ? 'Bu kitap kurye belgesi kaynağı değil' : 'Çalışma kitabı okunamadı', (e && e.message) || 'Dosya bozuk ya da eksik inmiş olabilir.');
        return false;
      });
    };
    /** hangi düğmeden seçilirse seçilsin: sayfa adlarına göre bu kitap kurye belgesi kaynağı mı */
    E.tani = function (sayfaAdlari) { return KBL.tani(sayfaAdlari); };

    /* ---------------- sayfa ---------------- */
    E.ekran = function (arg) {
      if (!D) depodanAc();
      var k;
      if (D.durum === 'yukleniyor') { k = A.kabuk('Kaynak açılıyor…'); return { title: KBL.AD, html: k.on + A.bos('Kaynak açılıyor…') + k.son, after: k.sonra }; }
      if (D.durum !== 'var') { k = A.kabuk('Organizasyon Talebi çalışma kitabından kendiliğinden'); return { title: KBL.AD, html: k.on + yokHtml() + k.son, after: k.sonra }; }
      return arg ? scrBelge(decodeURIComponent(arg)) : scrListe();
    };

    /* ---------------- eylemler ---------------- */
    E.ACT = {
      kbSec: function () { A.kapat(); A.sec(); },
      kbKaynak: function () { if (D && D.durum === 'var') kaynakSheet(); },
      kbDaha: function () { U.lim += 40; yenile(); },
      kbHafta: function (el) { var v = +el.dataset.v, t = A.bugun(); U.hafta = v === 0 ? null : (U.hafta != null ? U.hafta : DT.weekStart(t)) + v; if (U.hafta === DT.weekStart(t)) U.hafta = null; yenile(); },
      kbBuyut: function () { U.buyuk = !U.buyuk; var e = A.el('#kbon'); if (e) e.classList.toggle('buyuk', U.buyuk); A.render(); },
      kbBolum: function (el) { bolumSheet(el.dataset.no, el.dataset.v); },
      kbAday: function (el) { var g = A.el('#' + (el.dataset.g || 'kbs_kod2')); if (g) { g.value = el.dataset.v; g.focus(); } },
      kbPdf: function (el) { var B = belgeBul(el.dataset.no); if (B) pdfYap([B]); },
      kbToplu: function () {
        var bas = U.hafta != null ? U.hafta : DT.weekStart(A.bugun()), L = haftaListe(bas).filter(function (B) { return bekleyen(B) && !B.eksik; });
        if (!L.length) { A.toast('Bu hafta hazır belge yok'); return; }
        pdfYap(L);
      },
      kbSifirla: function (el) {
        var no = el.dataset.no, B = belgeBul(no); if (!B) return;
        A.onay('Düzeltmeler kaldırılsın mı?', KBL.belgeAd(B) + ' iş emrine elle yazdıklarınız silinir; belge yeniden kitaptan dolar.', 'Düzeltmeleri kaldır', true, function () {
          KBL.duzYaz(D.K, no, {}, {}); duzKaydet().then(function () { A.toast('Düzeltmeler kaldırıldı'); A.render(); });
        });
      },
      kbMerkezSil: function (el) { var mk = D.K.ek && D.K.ek.merkez; if (!mk || !mk[el.dataset.v]) return; delete mk[el.dataset.v]; duzKaydet().then(function () { A.toast('Merkez eşlemesi silindi'); kaynakSheet(); A.render(); }); },
      kbSeferSil: function (el) { if (KBL.seferSil(D.K, el.dataset.v)) duzKaydet().then(function () { A.toast('Sefer rehberden silindi'); kaynakSheet(); A.render(); }); },
      kbKaldir: function () {
        A.onay('Kaynak kaldırılsın mı?', 'İş listesi, rehber, kurye bilgileri ve fotoğraflar bu cihazdan silinir; belgelere yazdığınız düzeltmeler de silinir. Yazdığınız uçuşlar ve Takip No’lar kalır. Excel dosyanıza ve uygulamadaki kayıtlara dokunulmaz.', 'Kaynağı kaldır', true, function () {
          var ad = D.K.dosya, kalan = KBL.seferSakla(D.K, bagAl());
          A.sil().then(function () { return Object.keys(kalan.duz).length || kalan.ek ? A.duzYaz(kalan) : null; }).then(function () { BOS.duz = kalan.duz; BOS.ek = kalan.ek || undefined; BOS._dz = null; bg = null; D = { durum: 'yok' }; ozetOn = null; U = { q: '', hafta: null, buyuk: false, lim: 30 }; A.olay('Kurye belgesi kaynağı kaldırıldı', ad); A.toast('Kaynak kaldırıldı'); if (A.sayfada()) A.git(YOL, true); A.render(); },
            function (e) { A.toast('Kaldırılamadı: ' + ((e && e.message) || '')); });
        });
      }
    };
    return E;
  };
})(typeof window !== 'undefined' ? window : globalThis);
