/* Donör Takip – MESAİ KORUMASI (1.0.125): mesai kayıtları ne yok görünsün ne de sessizce kaybolsun; kaybolduysa cihazdaki kopyalardan gelsin.
 *
 * Bildirilen sorun: Koordinasyon’dan bölge sayfasında “Bölgeye gir” denince bölgenin uygulaması Türkiye tablolarından (ya da bölgenin
 * bildiriminden) kurulur. Personel Mesai bunların hiçbirinde yoktur: mesai yalnız bölgenin kendi cihazında durur. O görünümde Personel
 * Mesai boş ve yazılabilir bir sayfa olarak açılıyordu: kullanıcının kendi bölgesi “bütün mesai saatleri silinmiş” gibi görünüyor, orada
 * yazılan saat de çıkışta atılıyordu. Asıl kayıtlar bölge profilinde (Birim Yöneticisi rolü) yerinde duruyordu.
 *
 * Bu dosyada:
 *  1. MSK (saf mantık; Node’da sınanır):
 *     say(mesai)            kaç kişi-gün, hangi günler, kimler
 *     temiz(kayıt)          güvenilmeyen kaynaktan (yedek, değişiklik kaydı) gelen kaydı mesai biçimine indirger; bozuksa null
 *     kayittan(satırlar)    Değişiklik Kaydı’ndaki mesai satırlarını sırayla işleyerek her kişi-günün bilinen son hâlini kurar; toplu
 *                           silme olaylarını (ne zaman, hangi ekrandan, kaç kayıt) ayrıca döndürür
 *     eksikler(şimdi, kaynaklar)   şimdiki kayıtlarda olmayan kişi-günler: her biri için kaynaklar içindeki en yeni hâl. Tek tek
 *                           (bilerek) silinmiş kayıt geri getirilmez; toplu silinenler getirilir
 *     geriGetir(durum, eksik)      yalnız eksik kişi-günleri ve görevlendirmeleri ekler; var olan hiçbir kaydı değiştirmez
 *     azalma(önce, şimdi)   büyük azalma denetimi (kaydetmeden önce kendiliğinden geri dönüş noktası için)
 *  2. MesaiKoruma(A): ekran parçaları (app.js › MSKE). A: app.js’in çizim, depolama ve geri dönüş noktası işlevleri.
 *     - /mesai/ayar/kurtar “Kayıtları geri getir”: geri dönüş noktaları, içe aktarmadan önceki veri, Değişiklik Kaydı ve yedek dosyası taranır
 *     - Personel Mesai’de saat hiç yokken ya da büyük azalmadan sonra cihazda eski kayıt bulunursa kart çıkar
 *     - Koordinasyon görünümünde Personel Mesai’nin yerine açıklama (saat girilemez); bölge bu cihazın kendi bölgesiyse kayıtların
 *       sayısı ve “Kendi bölgeme geç”
 * Ayrıntı: docs/mesai-koruma.md
 */
(function (root) {
  'use strict';
  var DT = root.DT, MS = root.MS, MSK = {};
  var S = DT.S;
  var anah = function (ad) { return DT.fold(DT.xtrim(ad)).toUpperCase(); };
  var kopya = function (v) { return JSON.parse(JSON.stringify(v)); };

  MSK.TOPLU = 5;          // aynı kayıtta bu kadar ve daha çok kişi-gün silindiyse toplu silmedir (geri getirilir); azı bilerek silmedir
  MSK.AZALMA_EN_AZ = 10;  // büyük azalma: önce en az bu kadar kayıt vardı ve yarısı ya da daha çoğu gitti

  /** mesai durumunun sayımı → { n: kişi-gün, gun: gün, gorev, ilk, son, kisi: [ad] } */
  MSK.say = function (m) {
    var o = { n: 0, gun: 0, gorev: 0, ilk: null, son: null, kisi: [] }, kis = {};
    if (!m || typeof m !== 'object') return o;
    var g = m.gun && typeof m.gun === 'object' && !Array.isArray(m.gun) ? m.gun : {};
    Object.keys(g).forEach(function (k) {
      var s = +k, d = g[k], dolu = false;
      if (!d || typeof d !== 'object' || isNaN(s)) return;
      Object.keys(d).forEach(function (p) { if (!MS.kayitDolu(d[p])) return; o.n++; dolu = true; kis[anah(p)] = p; });
      if (dolu) { o.gun++; if (o.ilk == null || s < o.ilk) o.ilk = s; if (o.son == null || s > o.son) o.son = s; }
    });
    o.gorev = Array.isArray(m.gorev) ? m.gorev.length : 0;
    o.kisi = Object.keys(kis).map(function (k) { return kis[k]; }).sort(function (a, b) { return a.localeCompare(b, 'tr'); });
    return o;
  };

  /** güvenilmeyen kaynaktan gelen kişi-gün kaydı → mesai biçimi ({ a, ara, iz, n }); mesai kaydı değilse null */
  MSK.temiz = function (r) {
    if (!r || typeof r !== 'object' || Array.isArray(r)) return null;
    var o = {}, dk = function (v) { return typeof v === 'number' && isFinite(v) && v >= 0 && v <= 1440 && Math.round(v) === v; };
    if (r.a != null) {
      if (!Array.isArray(r.a)) return null;   // kısaltılmış ya da bozuk değer: saatleri bilinmeyen kayıt geri getirilmez
      var a = r.a.filter(function (x) { return Array.isArray(x) && x.length === 2 && dk(x[0]) && dk(x[1]); }).map(function (x) { return [x[0], x[1]]; });
      if (a.length !== r.a.length) return null;
      if (a.length) o.a = a.slice(0, MS.MAX_ARALIK || 4);
    }
    if (typeof r.ara === 'number' && isFinite(r.ara) && r.ara > 0 && r.ara <= 600) o.ara = Math.round(r.ara);
    if (r.iz && typeof r.iz === 'object' && typeof r.iz.t === 'string' && r.iz.t) {
      o.iz = { t: r.iz.t.slice(0, 20) };
      if (r.iz.s != null && r.iz.s !== '' && isFinite(+r.iz.s) && +r.iz.s >= 0 && +r.iz.s <= 24) o.iz.s = +r.iz.s;
    }
    if (typeof r.n === 'string' && r.n.trim()) o.n = r.n.trim().slice(0, 500);
    return MS.kayitDolu(o) ? o : null;
  };
  var gorevTemiz = function (g) {
    if (!g || typeof g !== 'object' || !S(g.p).trim() || typeof g.bas !== 'number' || !isFinite(g.bas)) return null;
    var o = {};
    Object.keys(g).forEach(function (k) { var v = g[k]; if (v == null || typeof v === 'object') return; o[k] = typeof v === 'string' ? v.slice(0, 500) : v; });
    if (typeof o.bit !== 'number' || !isFinite(o.bit) || o.bit < o.bas) o.bit = o.bas;
    return o;
  };
  var gorevAnah = function (g) { return anah(g.p) + '|' + g.bas + '|' + g.bit; };

  /* ---------------- Değişiklik Kaydı’ndan ---------------- */
  var alanlardan = function (f) { var o = {}; (f || []).forEach(function (z) { if (z && z[0]) o[z[0]] = z[2]; }); return o; };
  /** Değişiklik Kaydı satırları (app.js › dkOku) → { kayit: { 'gün|AD': { s, p, rec, t } }, bilerek: { anahtar: t }, olay: [{ t, kay, n }],
   *  satir, okunamayan, kismi }. kayit: her kişi-günün kayıttan bilinen son hâli (toplu silinenler dahil; tek tek silinenler hariç).
   *  t: o hâlin yazıldığı an. Bir kerede 60’tan çok değişiklik tek “toplu” satır olarak yazılır (VD.SINIR): o kayıtların içeriği kayıtta yoktur. */
  MSK.kayittan = function (satirlar) {
    var L = (satirlar || []).filter(function (e) { return e && typeof e.t === 'number'; }).slice().sort(function (a, b) { return a.t - b.t || (a.n || 0) - (b.n || 0); });
    var V = {}, bilerek = {}, olay = [], o = { satir: 0, okunamayan: 0, kismi: 0 }, silSay = {};
    L.forEach(function (e) { if (e.tur === 'mesai' && e.is === 'sil') silSay[e.t] = (silSay[e.t] || 0) + 1; });
    var topluGor = {};
    L.forEach(function (e) {
      if (e.is === 'toplu') {   // "120 mesai silindi · 3 donör değişti"
        S(e.f && e.f[0] && e.f[0][2]).split(' · ').forEach(function (parca) {
          var m = /^(\d+) mesai (eklendi|silindi|değişti)$/.exec(parca.trim());
          if (m && m[2] === 'silindi') olay.push({ t: e.t, kay: S(e.kay || e.et), n: +m[1] });
        });
        return;
      }
      if (e.tur !== 'mesai' || typeof e.id !== 'string') return;
      var i = e.id.indexOf('|'), s = +e.id.slice(0, i), p = e.id.slice(i + 1);
      if (i < 1 || isNaN(s) || !p) return;
      o.satir++;
      var k = s + '|' + anah(p), v = V[k];
      if (e.is === 'ekle') { V[k] = { s: s, p: p, rec: alanlardan(e.f), t: e.t }; delete bilerek[k]; }
      else if (e.is === 'degis') {
        var rec = v ? kopya(v.rec) : {};
        (e.f || []).forEach(function (z) { if (!z || !z[0]) return; if (z[2] == null) delete rec[z[0]]; else rec[z[0]] = z[2]; });
        V[k] = { s: s, p: p, rec: rec, t: e.t, kismi: v ? !!v.kismi : true };   // temeli bilinmeyen kayıt: yalnız değişen alanları biliyoruz
        delete bilerek[k];
      } else if (e.is === 'sil') {
        if (silSay[e.t] >= MSK.TOPLU) {   // toplu silme: silinen kaydın alanları satırdadır
          if (!v) V[k] = { s: s, p: p, rec: alanlardan(e.f), t: e.t - 1 };
          if (!topluGor[e.t]) { topluGor[e.t] = 1; olay.push({ t: e.t, kay: S(e.kay), n: silSay[e.t] }); }
        } else { delete V[k]; bilerek[k] = e.t; }
      }
    });
    var kayit = {};
    Object.keys(V).forEach(function (k) {
      var v = V[k], t = MSK.temiz(v.rec);
      if (!t || (v.kismi && !t.a)) { o.okunamayan++; return; }
      if (v.kismi) o.kismi++;
      kayit[k] = { s: v.s, p: v.p, rec: t, t: v.t };
    });
    return { kayit: kayit, bilerek: bilerek, olay: olay.sort(function (a, b) { return b.t - a.t; }), satir: o.satir, okunamayan: o.okunamayan, kismi: o.kismi };
  };

  /* ---------------- eksikler ve geri getirme ---------------- */
  /** kaynaklar: [{ tur: 'nokta' | 'onceki' | 'yedek' | 'kayit', zaman: ms, mesai: {gun, gorev} | K: MSK.kayittan sonucu, ad }]
   *  → { gun: { gün: { AD: kayıt } }, gorev: [], n, ilk, son, kisi: [], kaynak: [{ ad, tur, zaman, var: kişi-gün, eksik: getirilecek }] }
   *  Şimdiki kayıtlarda bulunan kişi-günlere dokunulmaz (içeriği farklı olsa da). Aynı kişi-gün birden çok kaynaktaysa en yenisi alınır. */
  MSK.eksikler = function (simdi, kaynaklar) {
    var var_ = {}, sg = (simdi && simdi.gun) || {};
    Object.keys(sg).forEach(function (s) { Object.keys(sg[s] || {}).forEach(function (p) { if (MS.kayitDolu(sg[s][p])) var_[+s + '|' + anah(p)] = 1; }); });
    var bilerek = {};
    (kaynaklar || []).forEach(function (q) { if (q.K) Object.keys(q.K.bilerek || {}).forEach(function (k) { if (!(bilerek[k] > q.K.bilerek[k])) bilerek[k] = q.K.bilerek[k]; }); });
    var aday = {}, ozet = [];
    var ekle = function (k, s, p, rec, t, qi) {
      if (var_[k]) return false;
      if (bilerek[k] != null && t <= bilerek[k]) return false;   // sonradan tek tek (bilerek) silinmiş
      if (!aday[k] || t > aday[k].t) aday[k] = { s: s, p: p, rec: rec, t: t, q: qi };
      return true;
    };
    (kaynaklar || []).forEach(function (q, qi) {
      var n = 0, e = 0;
      if (q.K) Object.keys(q.K.kayit).forEach(function (k) { var v = q.K.kayit[k]; n++; if (ekle(k, v.s, v.p, v.rec, v.t, qi)) e++; });
      else {
        var g = (q.mesai && q.mesai.gun && typeof q.mesai.gun === 'object' && !Array.isArray(q.mesai.gun)) ? q.mesai.gun : {};
        Object.keys(g).forEach(function (sk) {
          var s = +sk, d = g[sk]; if (isNaN(s) || !d || typeof d !== 'object') return;
          Object.keys(d).forEach(function (p) { var t = MSK.temiz(d[p]); if (!t) return; n++; if (ekle(s + '|' + anah(p), s, p, t, q.zaman || 0, qi)) e++; });
        });
      }
      ozet.push({ ad: q.ad || '', tur: q.tur, zaman: q.zaman || 0, 'var': n, eksik: e, alinan: 0 });
    });
    var out = { gun: {}, gorev: [], n: 0, ilk: null, son: null, kisi: [], kaynak: ozet }, kis = {};
    Object.keys(aday).forEach(function (k) {
      var a = aday[k];
      (out.gun[a.s] = out.gun[a.s] || {})[a.p] = a.rec; out.n++; kis[anah(a.p)] = a.p; ozet[a.q].alinan++;
      if (out.ilk == null || a.s < out.ilk) out.ilk = a.s; if (out.son == null || a.s > out.son) out.son = a.s;
    });
    out.kisi = Object.keys(kis).map(function (k) { return kis[k]; }).sort(function (a, b) { return a.localeCompare(b, 'tr'); });
    // görevlendirmeler: değişiklik kaydında izlenmez; anlık kopyalardan, şimdikilerde olmayanlar (en yeni kaynaktan)
    var gVar = {};
    ((simdi && simdi.gorev) || []).forEach(function (g) { var t = gorevTemiz(g); if (t) gVar[gorevAnah(t)] = 1; });
    (kaynaklar || []).filter(function (q) { return !q.K; }).slice().sort(function (a, b) { return (b.zaman || 0) - (a.zaman || 0); }).forEach(function (q) {
      ((q.mesai && Array.isArray(q.mesai.gorev)) ? q.mesai.gorev : []).forEach(function (g) { var t = gorevTemiz(g); if (!t || gVar[gorevAnah(t)]) return; gVar[gorevAnah(t)] = 1; out.gorev.push(t); });
    });
    return out;
  };
  /** eksikleri duruma ekler (MSK.eksikler sonucu). Var olan kişi-gün ve görevlendirme değişmez. → { gun, gorev, personel: [eklenen adlar] } */
  MSK.geriGetir = function (state, eksik, uid) {
    var m = MS.hazirla(state), r = { gun: 0, gorev: 0, personel: [] };
    Object.keys(eksik.gun || {}).forEach(function (sk) {
      Object.keys(eksik.gun[sk]).forEach(function (p) {
        var s = +sk, t = MSK.temiz(eksik.gun[sk][p]);
        if (!t || MS.kayit({ m: m }, s, p)) return;
        var ad = m.personel.filter(function (x) { return DT.eqi(x, p); })[0];   // listedeki yazılışıyla
        if (!ad) { ad = p; m.personel.push(p); r.personel.push(p); }
        MS.yaz(state, s, ad, t); r.gun++;
      });
    });
    var idVar = {}; m.gorev.forEach(function (g) { idVar[g.id] = 1; });
    (eksik.gorev || []).forEach(function (g0) {
      var g = gorevTemiz(g0); if (!g) return;
      if (m.gorev.some(function (x) { return DT.eqi(x.p, g.p) && x.bas === g.bas && x.bit === g.bit; })) return;
      if (!g.id || idVar[g.id]) g.id = (uid || DT.uid)(); idVar[g.id] = 1;
      m.gorev.push(g); r.gorev++;
    });
    if (r.gun && m.bas != null && eksik.ilk != null && eksik.ilk < m.bas) m.bas = eksik.ilk;   // takip başlangıcı geri gelen ilk günü kapsasın
    return r;
  };

  /* ---------------- büyük azalma ---------------- */
  /** kaydedilecek durumun sayımı: mesai kişi-günü, donör, harcama, yemek kartı */
  MSK.sayim = function (state) {
    var s = state || {};
    return { mesai: MSK.say(s.mesai).n, donor: Array.isArray(s.donors) ? s.donors.length : 0, harcama: Array.isArray(s.harcama) ? s.harcama.length : 0, yemek: Array.isArray(s.yemekKart) ? s.yemekKart.length : 0 };
  };
  MSK.SAYIM_AD = { mesai: 'mesai kaydı', donor: 'donör kaydı', harcama: 'harcama', yemek: 'yemek kartı yüklemesi' };
  /** önceki ve şimdiki sayım → büyük azalmalar [{ k, ad, once, simdi }]: en az AZALMA_EN_AZ kayıt vardı ve yarısı ya da daha çoğu gitti */
  MSK.azalma = function (once, simdi) {
    var out = [];
    if (!once || !simdi) return out;
    Object.keys(MSK.SAYIM_AD).forEach(function (k) {
      var a = +once[k] || 0, b = +simdi[k] || 0;
      if (a >= MSK.AZALMA_EN_AZ && b <= a / 2) out.push({ k: k, ad: MSK.SAYIM_AD[k], once: a, simdi: b });
    });
    return out;
  };

  /* ================= ekran ================= */
  root.MesaiKoruma = function (A) {
    var h = A.h, num = A.num, I = A.I, E = {};
    var T = null;          // tarama sonucu: { bitti, eksik (MSK.eksikler), olay, kayitOzet, hata }
    var bosTarandi = false;   // Personel Mesai boşken bir kez kendiliğinden taranır
    var tarih = function (s) { return s == null ? '' : DT.fmt(s); };
    var aralik = function (o) { return o.ilk == null ? '' : o.ilk === o.son ? tarih(o.ilk) : tarih(o.ilk) + ' – ' + tarih(o.son); };
    var zamanMs = function (ms) { return ms ? A.zaman(new Date(ms).toISOString()) : ''; };
    var simdiki = function () { var s = A.durum(); return (s && s.mesai) || {}; };

    /** cihazdaki kopyaları tarar → Promise<T>. Hiçbir şeyi değiştirmez. */
    E.tara = function () {
      var kaynak = [], hata = [], K = null;
      var noktalar = (A.noktalar() || []).slice();
      var sira = Promise.resolve();
      noktalar.forEach(function (x) {
        sira = sira.then(function () {
          return A.noktaOku(x).then(function (o) {
            if (o && o.state && o.state.mesai) kaynak.push({ tur: 'nokta', zaman: Date.parse(x.zaman) || 0, mesai: o.state.mesai, ad: 'Geri dönüş noktası · ' + A.zaman(x.zaman) + (x.etiket ? ' · ' + x.etiket : '') });
          }, function (e) { hata.push('Geri dönüş noktası ' + A.zaman(x.zaman) + ': ' + ((e && e.message) || e)); });
        });
      });
      return sira.then(function () {
        try { var on = A.onceki(); if (on && on.mesai) kaynak.push({ tur: 'onceki', zaman: 0, mesai: on.mesai, ad: 'Son içe aktarmadan önceki veri' }); } catch (e) { /* yok */ }
        return A.kayit().then(function (L) { K = MSK.kayittan(L); if (K.satir) kaynak.push({ tur: 'kayit', zaman: 0, K: K, ad: 'Değişiklik Kaydı (' + num(K.satir) + ' mesai satırı)' }); }, function (e) { hata.push('Değişiklik Kaydı okunamadı: ' + ((e && e.message) || e)); });
      }).then(function () {
        T = { bitti: true, eksik: MSK.eksikler(simdiki(), kaynak), olay: K ? K.olay : [], hata: hata, kaynaklar: kaynak };
        return T;
      });
    };
    E.sifirla = function () { T = null; bosTarandi = false; };
    E.durum = function () { return { tarandi: !!(T && T.bitti), eksik: T && T.eksik ? T.eksik.n : null, gorev: T && T.eksik ? T.eksik.gorev.length : null, kaynak: T && T.eksik ? T.eksik.kaynak : [], olay: T ? T.olay : [], simdi: MSK.say(simdiki()) }; };

    var olayHtml = function () {
      if (!T || !T.olay || !T.olay.length) return '';
      return '<div class="card pad"><h2>Ne oldu</h2><div class="small muted" style="margin-bottom:6px">Değişiklik Kaydı’nda görünen toplu silmeler:</div>' +
        T.olay.slice(0, 5).map(function (o) { return '<div class="row" style="gap:8px;padding:4px 0"><span class="grow small"><b>' + h(zamanMs(o.t)) + '</b> · ' + num(o.n) + ' mesai kaydı silindi' + (o.kay ? ' · ' + h(o.kay) : '') + '</span></div>'; }).join('') + '</div>';
    };
    var kaynakHtml = function () {
      var L = (T && T.eksik ? T.eksik.kaynak : []);
      if (!L.length) return '';
      return '<div class="sec-title">Taranan kopyalar</div><div class="card list">' + L.map(function (q) {
        return '<div class="item"><div class="grow"><div class="nm">' + h(q.ad) + '</div><div class="sb">' + num(q['var']) + ' kişi-gün' + (q.eksik ? ' · şimdikinde olmayan ' + num(q.eksik) : ' · hepsi şimdiki kayıtlarda var') + '</div></div></div>';
      }).join('') + '</div>';
    };
    /** /mesai/ayar/kurtar sayfasının gövdesi */
    E.sayfa = function () {
      var sm = MSK.say(simdiki());
      var bas = '<div class="card pad"><h2>Mesai kayıtlarını geri getir</h2><div class="small muted">Şu an: <b>' + num(sm.n) + '</b> kişi-gün' + (sm.n ? ' (' + h(aralik(sm)) + ')' : '') + ' · ' + num(sm.gorev) + ' görevlendirme. ' +
        'Bu cihazdaki geri dönüş noktaları, son içe aktarmadan önceki veri ve Değişiklik Kaydı taranır; şimdiki kayıtlarınızda olmayan kişi-günler bulunur.</div>';
      if (!T) {
        setTimeout(function () { E.tara().then(function () { if (A.sayfada()) A.render(); }, function () { T = { bitti: true, eksik: MSK.eksikler(simdiki(), []), olay: [], hata: ['Tarama tamamlanamadı'], kaynaklar: [] }; if (A.sayfada()) A.render(); }); }, 30);
        return bas + '<div class="note" role="status" style="margin-top:10px">Cihazdaki kopyalar taranıyor…</div></div>';
      }
      var ek = T.eksik, html = bas;
      if (ek.n || ek.gorev.length) {
        html += '<div class="mskbul" role="status" style="margin-top:12px"><b>' + num(ek.n) + ' kişi-gün' + (ek.gorev.length ? ' ve ' + num(ek.gorev.length) + ' görevlendirme' : '') + ' geri getirilebilir.</b>' +
          (ek.n ? '<span>' + h(aralik(ek)) + ' · ' + h(ek.kisi.slice(0, 8).join(', ') + (ek.kisi.length > 8 ? ' ve ' + (ek.kisi.length - 8) + ' kişi daha' : '')) + '</span>' : '') + '</div>' +
          '<button class="btn pri block" data-act="mskGetir" style="margin-top:10px">' + I.down + 'Geri getir</button>' +
          '<div class="hint">Yalnız eksik kişi-günler eklenir; şimdiki kayıtlarınızın hiçbiri değişmez. Önce geri dönüş noktası alınır.</div></div>';
      } else {
        html += '<div class="note" role="status" style="margin-top:12px">' + (T.eksik.kaynak.length ? 'Taranan kopyalardaki bütün mesai kayıtları şimdiki kayıtlarınızda var: geri getirilecek eksik yok.' : 'Bu cihazda mesai kaydı içeren bir kopya bulunamadı.') + '</div></div>';
      }
      html += olayHtml() + kaynakHtml();
      if (T.hata && T.hata.length) html += '<div class="note">' + T.hata.slice(0, 4).map(h).join('<br>') + '</div>';
      html += '<div class="card pad"><h2>Yedek dosyasından</h2><div class="small muted" style="margin-bottom:10px">Elinizde bir yedek dosyası varsa (Yedek al ile alınan ya da bilgisayarda her gün kendiliğinden yazılan) içindeki mesai kayıtlarından eksik olanlar getirilir; yedeğin başka hiçbir verisi yüklenmez. Saatleri başka bir cihazda (telefon ya da bilgisayar) girdiyseniz o cihazda Yedek alıp burada seçin.' +
        (A.masaustu() ? ' Otomatik yedekler: Belgeler › Donör Takip › Otomatik yedekler.' : '') + '</div>' +
        '<button class="btn block" data-act="mskDosya">' + I.up + 'Yedek dosyası seç</button></div>' +
        '<button class="btn block" data-act="mskYeniden" style="margin:0 0 10px">Yeniden tara</button>';
      return html;
    };
    /** Personel Mesai › Özet: saat hiç yokken ya da büyük azalma görüldüyse (app.js › msKurtar) cihazdaki kopyalar bir kez kendiliğinden
     *  taranır; şimdiki kayıtlarda olmayan kişi-gün bulunursa kart döner, bulunmazsa boş. sessiz: kayıtlar bilerek silindi, taranmaz. */
    E.kart = function (sessiz) {
      if (sessiz) return '';
      if (!bosTarandi) {
        bosTarandi = true;
        setTimeout(function () {
          E.tara().then(function (t) {
            if (t.eksik.n || t.eksik.gorev.length) { if (A.sayfadaOzet()) A.render(); }
            else A.isaretSil();   // eksik yok: büyük azalma işareti kalkar (sonraki açılışta yeniden taranmaz)
          }, function () { /* tarama olmadı: kart çıkmaz */ });
        }, 400);
      }
      if (!(T && T.bitti && (T.eksik.n || T.eksik.gorev.length))) return '';
      return '<div class="card pad mskkart" role="status"><h2>Bu cihazda eski mesai kayıtları bulundu</h2><div class="small muted" style="margin-bottom:10px"><b>' + num(T.eksik.n) + ' kişi-gün</b>' + (T.eksik.n ? ' (' + h(aralik(T.eksik)) + ')' : '') +
        (T.eksik.gorev.length ? ' ve ' + num(T.eksik.gorev.length) + ' görevlendirme' : '') + ' şimdiki kayıtlarınızda yok.' + (T.olay.length ? ' Değişiklik Kaydı: ' + h(zamanMs(T.olay[0].t)) + ' · ' + num(T.olay[0].n) + ' mesai kaydı silindi.' : '') + '</div>' +
        '<div class="btns"><button class="btn" data-act="mskGizle">Gerek yok</button><button class="btn pri" data-act="goto" data-h="/mesai/ayar/kurtar">' + I.down + 'Kayıtları geri getir</button></div></div>';
    };
    /** boş Personel Mesai sayfasının altındaki arama bağlantısı */
    E.baglanti = function () { return '<button class="btn ghost block mskara" data-act="goto" data-h="/mesai/ayar/kurtar" style="margin:0 0 10px">Kayıtlarınız mı kayboldu? Cihazda ara</button>'; };
    /** Koordinasyon görünümünde Personel Mesai’nin yerine */
    E.onizSayfa = function () {
      var O = A.oniz(), K = A.kendi(), kendi = !!(K && O && K.kod === O.kod);
      var html = '<div class="card pad mskoniz"><h2>Personel Mesai bu görünümde yok</h2><div class="small" style="line-height:1.5">Mesai saatleri bölgenin <b>kendi cihazında</b> tutulur; Koordinasyon’a giden bildirime ve Türkiye tablolarına girmez. ' +
        'Bu yüzden Koordinasyon görünümünde mesai saati görünmez ve girilemez (bu görünümde yapılan hiçbir değişiklik saklanmaz).</div></div>';
      if (kendi) {
        html += '<div class="card pad mskkendi" role="status"><h2>' + h(K.ad) + ': bu cihazın kendi bölgesi</h2><div class="small" style="line-height:1.5;margin-bottom:10px">' +
          (K.mesai.n ? '<b>Mesai kayıtlarınız yerinde duruyor:</b> ' + num(K.mesai.n) + ' kişi-gün (' + h(aralik(K.mesai)) + ')' + (K.mesai.gorev ? ', ' + num(K.mesai.gorev) + ' görevlendirme' : '') + '. Kendi bölgenize geçince görünür; orada yazdığınız saat saklanır.'
            : 'Bu cihazdaki kendi bölgenizde şu an mesai kaydı görünmüyor. Kendi bölgenize geçip Personel Mesai’de “Cihazda ara” ile eski kayıtları arayabilirsiniz.') + '</div>' +
          '<button class="btn pri block" data-act="kendiBolgeGec" data-h="/mesai">' + I.clock + 'Kendi bölgeme geç</button></div>';
      }
      return html;
    };
    /** yedek dosyasından: yalnız mesai (o: yedeğin çözülmüş nesnesi) */
    E.dosyadan = function (o, ad) {
      var m = o && o.mesai, say = MSK.say(m), kaynak = [{ tur: 'yedek', zaman: Date.parse(o && o._butunluk && o._butunluk.olusturma) || 0, mesai: m || {}, ad: 'Yedek dosyası · ' + ad }];
      if (o && Array.isArray(o.degisiklikKaydi)) { var K = MSK.kayittan(o.degisiklikKaydi); if (K.satir) kaynak.push({ tur: 'kayit', zaman: 0, K: K, ad: 'Yedekteki Değişiklik Kaydı' }); }
      var ek = MSK.eksikler(simdiki(), kaynak);
      if (!say.n && !ek.n && !ek.gorev.length) { A.toast('Bu yedekte mesai kaydı yok'); return; }
      if (!ek.n && !ek.gorev.length) { A.sheet('<h3>Yedekte eksik kayıt yok</h3><div class="sub">' + h(ad) + ' · ' + num(say.n) + ' kişi-gün. Hepsi şimdiki kayıtlarınızda var.</div><div class="btns"><button class="btn pri" data-act="closeSheet">Tamam</button></div>'); return; }
      getirOnay(ek, 'Yedek dosyası · ' + ad);
    };
    function getirOnay(ek, nereden) {
      A.onay('Mesai kayıtlarını geri getir', num(ek.n) + ' kişi-gün' + (ek.gorev.length ? ' ve ' + num(ek.gorev.length) + ' görevlendirme' : '') + ' eklenecek' + (ek.n ? ':\n' + aralik(ek) + '\n' + ek.kisi.slice(0, 10).join(', ') + (ek.kisi.length > 10 ? ' ve ' + (ek.kisi.length - 10) + ' kişi daha' : '') : '.') +
        '\n\nŞimdiki kayıtlarınızın hiçbiri değişmez. Önce geri dönüş noktası alınır.', 'Geri getir', false, function () {
        A.noktaSonra('Mesai geri getirme öncesi', function () {
          var r = MSK.geriGetir(A.durum(), ek);
          A.kaydet('Mesai kayıtlarını geri getirme');
          A.olay('Mesai kayıtları geri getirildi', nereden + ' · ' + num(r.gun) + ' kişi-gün' + (r.gorev ? ', ' + num(r.gorev) + ' görevlendirme' : '') + (r.personel.length ? ' · takip listesine eklenen ' + r.personel.length + ' kişi' : ''));
          E.sifirla();
          A.toast(num(r.gun) + ' kişi-gün geri geldi' + (r.gorev ? ' · ' + num(r.gorev) + ' görevlendirme' : ''));
          A.git('/mesai', true);
        });
      });
    }
    E.ACT = {
      mskGetir: function () { if (T && T.eksik && (T.eksik.n || T.eksik.gorev.length)) getirOnay(T.eksik, 'Cihazdaki kopyalar'); },
      mskYeniden: function () { E.sifirla(); A.render(); },
      mskDosya: function () { A.dosyaSec(); },
      mskGizle: function () { E.sifirla(); bosTarandi = true; A.gizle(); },
      kendiBolgeGec: function (el) { A.kendiGec(el && el.dataset ? el.dataset.h : ''); }
    };
    return E;
  };

  root.MSK = MSK;
  if (typeof module !== 'undefined' && module.exports) module.exports = MSK;
})(typeof window !== 'undefined' ? window : globalThis);
