/* Donör Takip – Mesajlar ekranları (1.0.134): /mesaj (liste), /mesaj/k/<konu> (yazışma), /mesaj/yeni, /mesaj/baglanti, /mesaj/ist.
 * Kurallar ve biçim js/mesaj.js’te (MSJ), veritabanı js/mesaj-pg.js’te; burada yalnız ekran, saklama ve eşitleme vardır. Ayrıntı: docs/mesajlasma.md.
 * app.js’in çizim, rol ve kayıt işlevleri A ile verilir (app.js › MSE).
 *
 * Günlük IndexedDB’de 'mesaj' anahtarındadır (önizlemede açılmaz; yedeğe ve bölge bildirimine girmez). Yol, varsa kendiliğinden seçilir:
 *   web   sayfada <meta name="dt-mesaj" content="…"> varsa: web sunucusu (fetch; yeni mesaj haberi EventSource ile anında gelir)
 *   vt    bilgisayar programı merkez veritabanına bağlıysa: 15 saniyede bir
 *   yok   telefon ve bağlı olmayan bilgisayar: yazılan mesaj bekler, mesaj dosyasıyla gider
 * Yazışma açıkken gelen mesaj yazı kutusuna dokunmaz: yalnız akış, üst bölüm ve liste yenilenir. */
(function (root) {
  'use strict';
  root.MesajEkran = function (A) {
    var MSJ = root.MSJ, MP = root.MSJPG, DT = root.DT, h = A.h, num = A.num, I = A.I, IK = A.IK, E = {}, doc = root.document;
    var S = function (v) { return v == null ? '' : String(v); }, $ = function (s) { return doc.querySelector(s); };
    var G = null, acilis = null, Kb = { rev: -1, L: [] }, U = { f: '', q: '', lim: 60, yeni: null, taslak: {}, cizgi: {} }, yazSaat = 0;
    var YOL = { ad: '', durum: 'yok', hata: '', son: 0, kim: null, anahtar: '' }, mesgul = null, tekrar = false;
    var SIMGE = A.svg('<path d="M20.5 11.4a7.9 7.9 0 0 1-8.5 7.9 9.3 9.3 0 0 1-3.2-.6L4 20l1.2-3.9a7.6 7.6 0 0 1-1.7-4.7c0-4.4 3.8-7.9 8.5-7.9s8.5 3.5 8.5 7.9z"/><path d="M8.4 11.5h.01M12 11.5h.01M15.6 11.5h.01"/>'), UCAK = A.svg('<path d="M20.5 3.5 3.8 10.2l6.5 2.9 2.9 6.6z"/><path d="m20.5 3.5-10.2 9.6"/>');
    var TEK = A.svg('<path d="m5 12.5 4.3 4.3L19 7.3"/>'), CIFT = A.svg('<path d="m2.5 12.6 4.1 4.1 8.7-8.9"/><path d="m11.2 16.2.5.5L21.5 7"/>'), DUY = A.svg('<path d="M4 9.8v4.4h3.2l7.3 4V5.8l-7.3 4z"/><path d="M17.8 9a4 4 0 0 1 0 6M7.2 14.4l1.3 5h2.4"/>');
    var BSIM = { 'K:es': I.link, 'K:mih': I.users, 'K:mali': I.tl };   // bölgede kod yazar: Orta Anadolu ile Orta Akdeniz’in baş harfleri aynı
    if (window.SIMGE) SIMGE = window.SIMGE.adla({ mesaj: SIMGE }).mesaj;   // adı yazılır: madalyonda ve üst çubukta dolu karşılığı görünür (js/simge.js)
    E.SIMGE = SIMGE;
    function mine(s) { return window.SIMGE ? window.SIMGE.zengin(s) : s; }
    var WEB = (function () { var m = doc.querySelector('meta[name="dt-mesaj"]'), v = m ? S(m.getAttribute('content')).trim().replace(/\/+$/, '') : ''; return /^https?:$/.test(location.protocol) ? v : ''; })();

    /* ---------------- kim ---------------- */
    function kimlik() { var k = A.kimlik(); if (WEB && YOL.kim) return { birimler: YOL.kim.birimler, ad: YOL.kim.ad, adSabit: true, personel: k.personel, kapali: k.kapali && k.web !== false ? '' : k.kapali }; return k; }
    function ben() { var k = kimlik(); return { birimler: k.birimler || [], kisi: k.ad || '', personel: !!k.personel, kapali: k.kapali || '' }; }
    function yazan(birim) { var b = ben(); return { birim: birim || b.birimler[0], kisi: b.kisi }; }

    /* ---------------- günlük ---------------- */
    E.ac = function () {
      if (acilis) return acilis;
      if (A.oniz()) { G = MSJ.bosGunluk(); return (acilis = Promise.resolve()); }
      return (acilis = A.oku().then(function (v) { G = v && Array.isArray(v.olaylar) ? { surum: MSJ.SURUM, olaylar: v.olaylar, imlec: v.imlec || {}, rev: 1 } : MSJ.bosGunluk(); }, function (e) { console.error(e); G = MSJ.bosGunluk(); G.okunamadi = true; }).then(function () { rozet(); return null; }));
    };
    function kaydet() { clearTimeout(yazSaat); if (A.oniz() || !G || G.okunamadi) return Promise.resolve(); return A.yaz({ surum: G.surum, olaylar: G.olaylar, imlec: G.imlec }).catch(function (e) { console.error(e); A.toast('Mesaj bu cihaza kaydedilemedi'); }); }
    function kaydetSonra() { clearTimeout(yazSaat); yazSaat = setTimeout(kaydet, 400); }
    function konular() {
      if (!G) return [];
      var b = ben(), im = G.rev + '|' + b.birimler.join() + '|' + b.kisi + '|' + b.personel; if (Kb.im === im) return Kb.L;
      Kb = { im: im, L: MSJ.konular(G.olaylar).filter(function (k) { return MSJ.gorur(k, b); }) }; return Kb.L;
    }
    function konu(id) { return konular().filter(function (k) { return k.id === id; })[0] || null; }
    E.sayi = function () { return G && !ben().kapali ? MSJ.sayilar(konular(), ben(), A.bugun()) : null; };
    /** yeni olay: günlüğe yazılır, saklanır, yol varsa hemen gider */
    function ekle(L) {
      var R = MSJ.birlestir(G, L); if (R.hatali.length) { A.toast(R.hatali[0].neden); return false; }
      kaydet(); rozet(); esitle(); return true;
    }
    // menüdeki, üst çubuktaki ve ana sayfadaki sayılar
    function rozet() {
      var s = E.sayi(), n = s ? s.konu : 0;
      doc.querySelectorAll('[data-msjn]').forEach(function (e) { e.textContent = n > 99 ? '99+' : n ? String(n) : ''; e.hidden = !n; });
      var d = $('#btnMesaj'); if (d) d.setAttribute('aria-label', n ? 'Mesajlar: ' + n + ' yazışmada yeni mesaj' : 'Mesajlar');
      if (WEB) doc.title = (n ? '(' + n + ') ' : '') + 'Donör Takip';
    }
    E.rozet = rozet;

    /* ---------------- eşitleme ---------------- */
    var GECICI = { 'Konu bulunamadı': 1, 'Mesaj bulunamadı': 1 };   // konusu sunucuya henüz gitmemiş olabilir (önce dosyayla gelmiştir): sonraki turda yeniden denenir
    function webIste(yol, veri) {
      var o = { credentials: 'same-origin', headers: { 'X-Donor-Takip': '1' }, cache: 'no-store' };
      if (veri) { o.method = 'POST'; o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(veri); }
      return fetch(WEB + yol, o).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.hata || 'Sunucu yanıtı ' + r.status); e.durum = r.status; throw e; } return j; }); });
    }
    function tasiyici() {
      if (WEB) return { ad: 'web', yazi: 'Web sunucusu', hazirla: function () { return YOL.kim ? Promise.resolve(YOL.kim) : webIste('/ben').then(function (k) { akisAc(); return (YOL.kim = { birimler: k.birimler, ad: k.ad }); }); },
        gonder: function (L) { return webIste('/olaylar', { olaylar: L }); }, al: function (n) { return webIste('/olaylar?sonra=' + n); } };
      if (A.pg && A.pg.hazir()) return { ad: 'vt', yazi: 'Merkez veritabanı', hazirla: function () {
        return MP.durum(A.pg.bag()).then(function (D) {
          YOL.vt = D; if (!D.var) throw new Error('Veritabanında mesajlaşma kurulu değil'); if (!D.yetkili || !D.birimler.length) throw new Error('Veritabanı kullanıcınıza birim tanımlanmamış');
          var b = ben().birimler.filter(function (x) { return D.birimler.indexOf(x) >= 0; }); if (!b.length) throw new Error('Veritabanı kullanıcınız ' + D.birimler.map(MSJ.birimAd).join(', ') + ' için; bu cihaz ' + ben().birimler.map(MSJ.birimAd).join(', '));
          return { birimler: b };
        });
      }, gonder: function (L) { return MP.gonder(A.pg.bag(), L); }, al: function (n) { return MP.al(A.pg.bag(), n); } };
      return null;
    }
    var temizOlay = function (o) { return { id: o.id, konu: o.konu, tip: o.tip, birim: o.birim, kisi: o.kisi, zaman: o.zaman, g: o.g }; };
    function esitle() {
      if (A.oniz() || !G) return Promise.resolve();
      if (mesgul) { tekrar = true; return mesgul; }
      if (!WEB && ben().kapali) { YOL.durum = 'yok'; return Promise.resolve(); }
      var t = tasiyici(); if (!t) { if (YOL.durum !== 'yok') { YOL.durum = 'yok'; YOL.ad = ''; durumCiz(); } return Promise.resolve(); }
      var gelen = [], ilk = YOL.durum !== 'bagli';
      YOL.ad = t.yazi; if (ilk) YOL.durum = 'baglaniyor';
      var gonder = function (kim) {
        var L = MSJ.bekleyen(G, kim.birimler), i = 0, adim = function () {
          var P = L.slice(i, i + 200); i += 200; if (!P.length) return null;
          return t.gonder(P.map(temizOlay)).then(function (R) {
            var D = {}; P.forEach(function (o) { D[o.id] = o; });
            R.kabul.forEach(function (x) { var o = D[x.id]; if (o) { o.no = x.no; o.alindi = x.alindi; } });
            R.ret.forEach(function (x) { var o = D[x.id]; if (o && !GECICI[x.neden]) o.ret = x.neden; });
            G.rev++; return adim();
          });
        };
        return Promise.resolve(adim()).then(function () { return kim; });
      };
      var al = function (kim) {
        var a = t.ad + ':' + kim.birimler.join(','), adim = function () {
          return t.al(G.imlec[a] || 0).then(function (R) { var S2 = MSJ.birlestir(G, R.olaylar); gelen = gelen.concat(S2.yeni); if (S2.hatali.length) console.warn('Mesaj alınamadı: ' + S2.hatali.length); G.imlec[a] = R.imlec; return R.dahasi ? adim() : null; });
        };
        return adim();
      };
      var onceki = G.rev;
      mesgul = t.hazirla().then(gonder).then(al).then(function () { YOL.durum = 'bagli'; YOL.hata = ''; YOL.son = Date.now(); if (G.rev !== onceki) kaydetSonra(); }, function (e) { YOL.durum = 'hata'; YOL.hata = (e && e.message) || 'Bağlantı kurulamadı'; if (e && e.durum === 401) YOL.kim = null; if (ilk) console.warn('Mesaj eşitleme: ' + YOL.hata); })
        .then(function () { mesgul = null; if (G.rev !== onceki || ilk) guncelle(); else durumCiz(); haber(gelen); if (tekrar) { tekrar = false; return esitle(); } return null; });
      return mesgul;
    }
    E.esitle = esitle;
    var akis = null;
    function akisAc() {   // web: yeni mesaj haberi (içeriksiz) gelince eşitlenir
      if (akis || typeof EventSource === 'undefined') return;
      akis = new EventSource(WEB + '/akis', { withCredentials: true }); akis.onmessage = function () { esitle(); };
      akis.onerror = function () { if (akis && akis.readyState === 2) { akis = null; setTimeout(akisAc, 20000); } };
    }
    // yeni gelen mesajlar: bu cihazın görebildikleri için kısa haber. Bilgisayar bildiriminde konu, ad ve mesaj yazmaz
    function haber(L) {
      var b = ben(), ac = acikKonu(), K = {}; L.forEach(function (o) { if ((o.tip === 'ac' || o.tip === 'yaz') && !(b.birimler.indexOf(o.birim) >= 0 && DT.fold(o.kisi) === DT.fold(b.kisi))) { var k = konu(o.konu); if (k && (o.konu !== ac || doc.hidden) && MSJ.okunmayan(k, b)) K[o.konu] = k; } });
      var ids = Object.keys(K); if (!ids.length) return;
      var k0 = K[ids[0]], kim = MSJ.birimAd(k0.son.birim); A.toast(ids.length === 1 ? 'Yeni mesaj: ' + kim + ' · ' + k0.baslik : ids.length + ' yazışmada yeni mesaj var');
      A.bildir('Donör Takip · Mesajlar', ids.length === 1 ? kim + ' size yazdı' : ids.length + ' yazışmada yeni mesaj var');
    }
    E.basla = function () {
      E.ac().then(function () { esitle(); });
      setInterval(function () { if (!doc.hidden || root.DTMasaustu) esitle(); }, 15000);
      doc.addEventListener('visibilitychange', function () { if (!doc.hidden) { esitle(); var k = konu(acikKonu()); if (k) okundu(k); } });
      root.addEventListener('online', esitle);
    };

    /* ---------------- ortak parçalar ---------------- */
    var gunFark = function (ms) { return A.bugun() - MSJ.gunSeri(ms); }, iki = function (n) { return (n < 10 ? '0' : '') + n; };
    function saat(ms) { var d = new Date(ms); return iki(d.getHours()) + ':' + iki(d.getMinutes()); }
    function zamanKisa(ms) { var f = gunFark(ms); return f === 0 ? saat(ms) : f === 1 ? 'Dün' : DT.fmt(MSJ.gunSeri(ms)).slice(0, f < 300 ? 5 : 10); }
    function gunYazi(ms) { var f = gunFark(ms), g = MSJ.gunSeri(ms); return f === 0 ? 'Bugün' : f === 1 ? 'Dün' : DT.fmt(g) + ' ' + A.gunAd(g); }
    function madalyon(id, ek) { var b = MSJ.birim(id); return '<span class="msjm' + (ek || '') + '" style="--mr:' + (b ? b.renk : '#17325A') + '" aria-hidden="true">' + (ek && /duy/.test(ek) ? DUY : BSIM[id] ? mine(BSIM[id]) : '<small>' + h(S(id).slice(2)) + '</small>') + '</span>'; }
    function yuz(k) { var b = ben(), o = MSJ.karsi(k, b); return k.tur === 'duyuru' ? madalyon(k.acan.birim, ' duy') : madalyon(o[0]); }
    function kimAdi(k) { var b = ben(), o = MSJ.karsi(k, b); return k.tur === 'duyuru' ? (b.birimler.indexOf(k.acan.birim) >= 0 ? 'Duyuru · ' + num(k.birimler.length - 1) + ' bölge' : 'Duyuru · ' + MSJ.birimAd(k.acan.birim)) : k.birimler.length === 1 ? 'Birim içi' : MSJ.birimAd(o[0]); }
    function sonPil(k) { var y = MSJ.sonYazi(k, A.bugun()); return y ? '<span class="msjp ' + y[1] + '">' + y[0] + '</span>' : ''; }
    var ILETIM = { bekliyor: [I.clock, 'Gönderilmeyi bekliyor'], dosya: [I.doc, 'Dosyayla gönderildi'], gitti: [TEK, 'Gönderildi'], okundu: [CIFT, 'Okundu'], ret: [I.warn, 'Gönderilemedi'] };
    function satir(k, secili) {
      var b = ben(), n = MSJ.okunmayan(k, b), m = k.son, benim = m && b.birimler.indexOf(m.birim) >= 0, bi = k.kayit ? A.kayitBilgi(k.kayit) : null;
      var on = !m ? '' : m.geri ? 'Mesaj geri alındı' : (benim ? (DT.fold(m.kisi) === DT.fold(b.kisi) ? 'Siz: ' : m.kisi + ': ') : '') + m.metin;
      return '<button class="msjs' + (n ? ' yeni' : '') + (secili ? ' on' : '') + '" data-act="msjAc" data-v="' + h(k.id) + '"' + (secili ? ' aria-current="true"' : '') + '>' + yuz(k) + '<span class="msjsi"><span class="msjs1"><b>' + h(k.baslik) + '</b><time>' + zamanKisa(k.z) + '</time></span>' +
        '<span class="msjs2">' + h(kimAdi(k)) + (bi && bi.ad ? ' · ' + h(bi.ad) : '') + '</span><span class="msjs3"><span>' + h(on.slice(0, 140)) + '</span>' + (k.durum === 'kapandi' ? '<span class="msjp kapali">Kapandı</span>' : sonPil(k) || (MSJ.yanitlandi(k) && b.birimler.indexOf(k.acan.birim) >= 0 ? '<span class="msjp kapali">Yanıt geldi</span>' : '')) + (n ? '<i class="msjr" aria-label="' + n + ' yeni mesaj">' + n + '</i>' : '') + '</span></span></button>';
    }
    function durumHtml() {
      var b = MSJ.bekleyen(G, ben().birimler).filter(function (o) { return (o.tip === 'ac' || o.tip === 'yaz') && !o.dosya; }).length, bek = b ? num(b) + ' mesaj gönderilmeyi bekliyor' : '';
      var d = YOL.durum === 'bagli' ? ['ok', YOL.ad + ' · bağlı' + (bek ? ' · ' + bek : '')] : YOL.durum === 'baglaniyor' ? ['', 'Bağlanıyor…'] : YOL.durum === 'hata' ? ['hata', YOL.hata + (bek ? ' · ' + bek : '')] : [b ? 'bek' : '', bek || 'Bu cihaz merkeze bağlı değil: mesajlar dosyayla gider'];
      return '<button class="msjd ' + d[0] + '" data-act="goto" data-h="/mesaj/baglanti"><i></i><span>' + h(d[1]) + '</span>' + I.right + '</button>';
    }
    function durumCiz() { var e = $('#msjDurum'); if (e) e.innerHTML = durumHtml(); }

    /* ---------------- liste ---------------- */
    function ara(K) { if (U.q) K.forEach(function (k) { if (k.ad == null) { var bi = k.kayit ? A.kayitBilgi(k.kayit) : null; k.ad = bi && bi.ad || ''; } }); return MSJ.suz(K, U.f, U.q, ben(), A.bugun()); }
    function listeHtml() {
      var K = konular(), L = ara(K), ac = acikKonu(); if (!G) return '<div class="msjbos"><b>Mesajlar açılıyor…</b></div>';
      if (!L.length) return !K.length ? ilkHtml() : '<div class="msjbos">' + SIMGE + '<b>' + (U.q ? '“' + h(U.q) + '” bulunamadı' : { bende: 'Sizden beklenen yanıt yok', karsida: 'Yanıt beklediğiniz yazışma yok', gec: 'Geciken yazışma yok', duyuru: 'Duyuru yok', kapali: 'Kapanan yazışma yok' }[U.f] || 'Açık yazışma yok') + '</b></div>';
      return '<div class="msjl">' + L.slice(0, U.lim).map(function (k) { return satir(k, k.id === ac); }).join('') + '</div>' + (L.length > U.lim ? '<button class="btn block" data-act="msjDaha" style="margin:10px 0">Daha fazla göster (' + num(L.length - U.lim) + ')</button>' : '');
    }
    function ilkHtml() {
      return '<div class="msjilk"><b>Yazışmalar süreçle birlikte durur</b><div><span>' + mine(I.link) + '</span><p><b>Kayıttan sorun</b>Eşleşme kaydında ve donör kartında “' + (ben().birimler[0] || '').replace(/^K.*/, 'Bölgeye yaz').replace(/^B.*/, 'Koordinasyon’a yaz') + '” düğmesi vardır; bağışçı kendiliğinden eklenir.</p></div>' +
        '<div><span>' + mine(I.clock) + '</span><p><b>Son gün verin</b>Yanıtlanmayan yazışma “Geciken” olur, kimden beklendiği görünür.</p></div><div><span>' + CIFT + '</span><p><b>Okunduğunu görün</b>Çift işaret, karşı birimin mesajı okuduğunu gösterir.</p></div></div>';
    }
    function suzHtml() {
      var s = MSJ.sayilar(konular(), ben(), A.bugun()), n = { '': s.acik, bende: s.bende, karsida: s.karsida, gec: s.gec, duyuru: s.duyuru, kapali: s.kapali };
      return MSJ.SUZGEC.map(function (f) { return '<button class="' + (U.f === f[0] ? 'on' : '') + (f[0] === 'gec' && n.gec ? ' gec' : '') + '" data-act="msjSuz" data-v="' + f[0] + '" aria-pressed="' + (U.f === f[0]) + '">' + f[1] + (n[f[0]] ? '<i>' + num(n[f[0]]) + '</i>' : '') + '</button>'; }).join('');
    }
    function solHtml(dar) {
      return '<div class="msjsol">' + (dar ? '<div class="msjsb"><h2>Yazışmalar</h2><button class="btn pri sm" data-act="msjYeni">' + I.plus + 'Yeni mesaj</button></div>' : '<button class="btn pri block msjyb" data-act="msjYeni">' + I.plus + 'Yeni mesaj</button>') + (ben().kisi ? '' : '<button class="msjcip msjadk" data-act="msjAd">' + I.edit + 'Mesajlarda görünecek adınızı yazın</button>') +
        '<label class="msjara">' + I.search + '<input type="search" id="msjAra" placeholder="Bağışçı, konu, kişi ya da mesaj ara" autocomplete="off" aria-label="Mesajlarda ara" value="' + h(U.q) + '"></label><div class="seg msjsz" id="msjSuz">' + suzHtml() + '</div><div id="msjListe">' + listeHtml() + '</div><div id="msjDurum">' + durumHtml() + '</div></div>';
    }

    /* ---------------- yazışma ---------------- */
    function acikKonu() { var p = A.yol(); return p[0] === 'mesaj' && p[1] === 'k' ? p[2] || '' : ''; }
    function ustHtml(k) {
      var b = ben(), bi = k.kayit ? A.kayitBilgi(k.kayit) : null, bb = MSJ.benimBirim(k, b), at = k.ata[bb], yetki = k.tur === 'konu' || b.birimler.indexOf(k.acan.birim) >= 0;
      var o = '<div class="msjub">' + yuz(k) + '<div class="grow"><h2>' + h(k.baslik) + '</h2><span>' + h(kimAdi(k)) + (b.birimler.length > 1 && k.tur === 'konu' && k.birimler.length > 1 ? ' · ' + h(MSJ.birim(bb).kisa) + ' birimi' : '') + '</span></div></div><div class="msjuc">';
      if (k.durum === 'kapandi') o += '<span class="msjp kapali">Kapandı · ' + h(k.kapayan ? k.kapayan.kisi + ', ' + zamanKisa(k.kapayan.zaman) : '') + '</span>';
      if (k.tur === 'konu') {
        if (k.durum === 'acik') { var ki = MSJ.kimde(k); if (ki) o += '<span class="msjp ' + (MSJ.bende(k, b) ? 'bende' : 'var') + '">' + (MSJ.bende(k, b) ? 'Yanıt sizden bekleniyor' : 'Yanıt bekleniyor') + '</span>'; else if (MSJ.yanitlandi(k)) o += '<span class="msjp kapali">' + (b.birimler.indexOf(k.acan.birim) >= 0 ? 'Yanıt geldi' : 'Yanıtladınız') + '</span>'; o += '<button class="msjcip" data-act="msjSure">' + I.cal + (sonPil(k) || (k.sonT != null ? 'Son gün ' + DT.fmt(k.sonT) : 'Son gün ver')) + '</button>'; }
        if (!b.personel) o += '<button class="msjcip" data-act="msjAta">' + I.users + (at ? h(at) : 'Sorumlu seç') + '</button>'; else if (at) o += '<span class="msjcip">' + I.users + h(at) + '</span>';
      }
      if (k.tur === 'duyuru' && b.birimler.indexOf(k.acan.birim) >= 0) { var D = MSJ.duyuruOkuma(k); o += '<button class="msjcip" data-act="msjOkuyan">' + CIFT + num(D.okuyan.length) + ' / ' + num(D.toplam) + ' bölge okudu</button>'; }
      if (yetki) o += k.durum === 'acik' ? '<button class="msjcip" data-act="msjDurum" data-v="kapandi">' + IK.check + 'Kapat</button>' : '<button class="msjcip" data-act="msjDurum" data-v="acik">' + IK.yenile + 'Yeniden aç</button>';
      o += '</div>';
      if (k.kayit) o += '<' + (bi && bi.yol ? 'button data-act="goto" data-h="' + h(bi.yol) + '"' : 'div') + ' class="msjkyt">' + (IK.idcard || I.doc) + '<span class="grow"><b>' + h((bi && bi.ad) || (k.kayit.hk ? 'Hasta kodu ' + k.kayit.hk : 'Bağlı kayıt')) + '</b><span>' + h((bi && bi.alt) || [k.kayit.unit, k.kayit.g != null ? DT.fmt(k.kayit.g) : ''].filter(Boolean).join(' · ')) + '</span></span>' + (bi && bi.yol ? I.right : '') + '</' + (bi && bi.yol ? 'button' : 'div') + '>';
      return o;
    }
    function akisHtml(k) {
      var b = ben(), f = DT.fold(b.kisi), gun = null, o = '', cz = U.cizgi[k.id];
      k.mesaj.forEach(function (m, i) {
        var g = MSJ.gunSeri(m.zaman), on = k.mesaj[i - 1], benim = b.birimler.indexOf(m.birim) >= 0, kendi = benim && DT.fold(m.kisi) === f, sag = k.birimler.length > 1 ? benim : kendi, bag = on && g === gun && on.birim === m.birim && on.kisi === m.kisi && m.zaman - on.zaman < 600000 && cz !== i;
        if (g !== gun) { o += '<div class="msjg"><span>' + gunYazi(m.zaman) + '</span></div>'; gun = g; }
        if (cz === i) o += '<div class="msjyc"><span>Yeni mesajlar</span></div>';
        var il = sag ? MSJ.iletim(k, i) : '', Il = ILETIM[il];
        o += '<div class="msjb ' + (sag ? 'bz' : 'ot') + (bag ? ' bag' : '') + (m.geri ? ' geri' : '') + (il === 'ret' ? ' ret' : '') + '">' + (bag ? '' : '<div class="msjbk">' + h(kendi ? 'Siz' : m.kisi) + (k.birimler.length > 1 && !benim ? '<span> · ' + h(MSJ.birimAd(m.birim)) + '</span>' : '') + '</div>') +
          '<div class="msjbm">' + (m.geri ? 'Mesaj geri alındı' : h(m.metin)) + '</div>' + (m.cevap && !m.geri && MSJ.ALAN[m.cevap.alan] ? '<div class="msjbc">' + I.cal + h(MSJ.ALAN[m.cevap.alan]) + ' <b>' + DT.fmt(m.cevap.deger) + '</b></div>' : '') +
          '<button class="msjbz" data-act="msjSec" data-v="' + h(m.id) + '" aria-label="' + saat(m.zaman) + (Il ? ', ' + Il[1] : '') + '. Seçenekler"><time>' + saat(m.zaman) + '</time>' + (Il ? '<i class="' + il + '">' + Il[0] + '</i>' : '') + '</button>' + (m.ret ? '<div class="msjbr">' + h(m.ret) + '</div>' : '') + '</div>';
      });
      if (k.durum === 'kapandi') o += '<div class="msjg son"><span>' + IK.check + ' Yazışma kapandı' + (k.kapayan ? ' · ' + h(k.kapayan.kisi) : '') + '</span></div>';
      return o;
    }
    function hazirCevap(k) { var b = ben(), oz = b.birimler.indexOf(k.acan.birim) >= 0, L = k.birimler.length < 2 || !oz ? MSJ.sablon(k.sablon).cevap : []; return oz && k.birimler.length > 1 && MSJ.ilkYanit(k) ? [{ ad: 'Teşekkürler', metin: 'Teşekkürler.' }, { ad: 'Teşekkürler, kapat', metin: 'Teşekkürler.', kapat: true }] : L; }
    function yazHtml(k) {
      var b = ben();
      if (k.tur === 'duyuru') return b.birimler.indexOf(k.acan.birim) >= 0 ? '<div class="msjy duy"><span class="small muted">Duyuru cevaplanmaz; okuyan bölgeleri yukarıdan görürsünüz.</span></div>' : '<div class="msjy duy"><button class="btn block" data-act="msjSoru">' + SIMGE + 'Bu duyuruyla ilgili soru sor</button></div>';
      var L = hazirCevap(k);
      return '<div class="msjy">' + '<div class="msjhz" id="msjHz">' + hzHtml(L) + '</div><div class="msjyk"><textarea id="msjMetin" rows="1" maxlength="' + MSJ.SINIR.metin + '" placeholder="' + (k.durum === 'kapandi' ? 'Yazarsanız yazışma yeniden açılır' : 'Mesajınızı yazın') + '" aria-label="Mesaj">' + h(U.taslak[k.id] || '') + '</textarea><button class="msjg2" data-act="msjGonder" aria-label="Gönder">' + UCAK + '</button></div><div class="msjhata" id="msjHata" role="alert"></div></div>';
    }
    function hzHtml(L) { return L.map(function (c, i) { return '<button data-act="msjHazir" data-v="' + i + '">' + (c.tarih != null ? I.cal : '') + h(c.ad) + '</button>'; }).join(''); }
    function konuHtml(k) { return '<div class="msjsag"><div class="msju" id="msjUst">' + ustHtml(k) + '</div><div class="msja" id="msjAkis" tabindex="0" aria-label="Yazışma">' + akisHtml(k) + '</div>' + yazHtml(k) + '</div>'; }
    function okundu(k) {
      var b = ben(); if (doc.hidden || A.oniz() || !b.kisi || !k.son || !MSJ.okunmayan(k, b)) return;
      var bb = MSJ.benimBirim(k, b); ekle([MSJ.olay('oku', k.id, yazan(bb), { kadar: k.son.id })]); listeCiz();
    }
    function asagi() { var e = $('#msjAkis'); if (e) { var c = e.querySelector('.msjyc'); e.scrollTop = c ? Math.max(0, c.offsetTop - 60) : e.scrollHeight; } }
    function boyla() { var t = $('#msjMetin'); if (t) { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight + 2, 150) + 'px'; } }
    function konuSonra(k) {
      asagi(); boyla(); okundu(k);
      var t = $('#msjMetin'); if (!t) return;
      t.addEventListener('input', function () { U.taslak[k.id] = t.value; $('#msjHata').textContent = ''; boyla(); });
      t.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && root.matchMedia('(pointer: fine)').matches) { e.preventDefault(); gonder(); } });
      if (root.matchMedia('(pointer: fine)').matches) t.focus({ preventScroll: true });
    }
    function gonder(metin, cevap) {
      var k = konu(acikKonu()), t = $('#msjMetin'), kutu = metin == null, v = MSJ.temiz(kutu ? t && t.value : metin).trim(); if (!k) return false;
      if (!v) { if (t) t.focus(); return false; }
      if (!adVar(function () { gonder(metin, cevap); })) return false;
      var o = MSJ.olay('yaz', k.id, yazan(MSJ.benimBirim(k, ben())), cevap ? { metin: v, cevap: cevap } : { metin: v }), s = MSJ.dogrula(o);
      if (s) { var e = $('#msjHata'); if (e) e.textContent = s; else A.toast(s); return false; }
      delete U.cizgi[k.id]; if (!ekle([o])) return false;
      if (kutu) { delete U.taslak[k.id]; t.value = ''; boyla(); }
      konuCiz(true); listeCiz(); return true;
    }
    /* parça parça yenileme: yazı kutusu ve odak korunur */
    function listeCiz() { var e = $('#msjListe'), s = $('#msjSuz'); if (e) { e.innerHTML = listeHtml(); if (s) s.innerHTML = suzHtml(); durumCiz(); } }
    function konuCiz(sona) {
      var k = konu(acikKonu()), a = $('#msjAkis'); if (!k || !a) return;
      var dip = sona || a.scrollHeight - a.scrollTop - a.clientHeight < 90; $('#msjUst').innerHTML = ustHtml(k); a.innerHTML = akisHtml(k); var hz = $('#msjHz'); if (hz) hz.innerHTML = hzHtml(hazirCevap(k)); if (dip) a.scrollTop = a.scrollHeight;
    }
    function guncelle() {
      rozet(); var p = A.yol();
      if (p[0] !== 'mesaj') { if (!p.length || (p[0] === 'dash' && p[1] === 'mesaj')) A.render(); return; }
      if (p[1] === 'k') { if (!$('#msjAkis')) { A.render(); return; } var k = konu(p[2]); if (k) { if (U.cizgi[k.id] == null && doc.hidden && MSJ.okunmayan(k, ben())) U.cizgi[k.id] = k.mesaj.length - MSJ.okunmayan(k, ben()); okundu(k); konuCiz(); } listeCiz(); }
      else if (p[1] === 'baglanti' || p[1] === 'ist') A.render(); else listeCiz();
    }

    /* ---------------- yeni mesaj ---------------- */
    function yeniBos() { var b = ben(), K = b.birimler[0] || ''; return { den: K, ye: [], toplu: 'ayri', sablon: '', baslik: '', metin: '', elle: false, sonT: null, kayit: null, kime: '' }; }
    /** kayıttan ya da başka ekrandan yeni mesaj: { den, ye: [birim], kayit, baslik, metin } */
    E.yaz = function (o) { var s = kimlik(); if (s.kapali) { A.toast(s.kapali); return; } U.yeni = Object.assign(yeniBos(), o || {}); if (o && (o.metin || o.baslik)) U.yeni.elle = true; A.git('/mesaj/yeni'); if (A.yol().join('/') === 'mesaj/yeni') A.render(); };
    /** bu kayda bağlı yazışmalar */
    E.kayitKonular = function (k) { if (!G || !k) return []; var a = A.kayitAnahtar(k); return a ? konular().filter(function (x) { return x.kayit && A.kayitAnahtar(x.kayit) === a; }) : []; };
    /** kayıt sayfalarındaki kart: bağlı yazışmalar ve “yaz” düğmesi */
    E.kayitKart = function (kayit, o) {
      var b = kimlik(); if (b.kapali || !G) return '';
      var L = E.kayitKonular(kayit), yr = 'data-k="' + h(JSON.stringify({ kayit: kayit, ye: o && o.ye || [], den: o && o.den || b.birimler[0] })) + '"';
      return '<div class="card pad msjkk"><div class="row"><h2 class="grow">Yazışmalar' + (L.length ? '<span class="cnt">' + L.length + '</span>' : '') + '</h2><button class="btn sm pri" data-act="msjKayit" ' + yr + '>' + SIMGE + h(o && o.ad || 'Mesaj yaz') + '</button></div>' + (L.length ? '<div class="msjl">' + L.slice(0, 5).map(function (k) { return satir(k, false); }).join('') + '</div>' : '') + '</div>';
    };
    function yeniHtml() {
      var Y = U.yeni || (U.yeni = yeniBos()), b = ben(), kb = b.birimler, koor = Y.den.charAt(0) === 'K', o = '<div class="msjyeni">', bi = Y.kayit ? A.kayitBilgi(Y.kayit) : null;
      if (koor && kb.length > 1) o += '<div class="msjad"><h3>Hangi birim adına</h3><div class="msjcs">' + kb.map(function (x) { return cip('msjDen', x, MSJ.birim(x).kisa, x === Y.den); }).join('') + '</div></div>';
      o += '<div class="msjad"><h3>Kime</h3>';
      if (koor) {
        var B = MSJ.bolgeler(), n = Y.ye.filter(function (x) { return x.charAt(0) === 'B'; }).length;
        o += '<div class="msjcs bolge">' + B.map(function (x) { return cip('msjYe', x.id, x.kisa, Y.ye.indexOf(x.id) >= 0); }).join('') + cip('msjHepsi', '', n === B.length ? 'Hiçbiri' : '18 bölgenin tümü', n === B.length, ' tum') + '</div><div class="msjcs" style="margin-top:8px">' + cip('msjYe', Y.den, 'Kendi birimim', Y.ye.indexOf(Y.den) >= 0) + '</div>';
        if (n > 1) o += '<div class="msjtop" role="radiogroup" aria-label="Gönderme biçimi">' + [['ayri', 'Ayrı ayrı sor', 'Her bölgeyle ayrı yazışma açılır, yanıtları tek tek gelir'], ['duyuru', 'Duyuru', 'Tek duyuru; cevaplanmaz, kimin okuduğu görünür']].map(function (z) { return '<button role="radio" aria-checked="' + (Y.toplu === z[0]) + '" class="' + (Y.toplu === z[0] ? 'on' : '') + '" data-act="msjToplu" data-v="' + z[0] + '"><b>' + z[1] + '</b><span>' + z[2] + '</span></button>'; }).join('') + '</div>';
      } else {
        o += '<div class="msjkb">' + MSJ.birimler().filter(function (x) { return x.tur === 'K'; }).map(function (x) { var on = Y.ye[0] === x.id; return '<button class="' + (on ? 'on' : '') + '" aria-pressed="' + on + '" data-act="msjYe" data-v="' + x.id + '">' + madalyon(x.id) + '<span><small>Koordinasyon</small><b>' + h(x.kisa) + '</b></span></button>'; }).join('') + '</div>' +
          '<div class="msjcs" style="margin-top:10px">' + cip('msjYe', Y.den, 'Kendi birimim', Y.ye[0] === Y.den) + '<select class="inp msjbs" data-act-change="msjBolge" aria-label="Başka bölge"><option value="">Başka bölge…</option>' + MSJ.bolgeler().filter(function (x) { return x.id !== Y.den; }).map(function (x) { return '<option value="' + x.id + '"' + (Y.ye[0] === x.id ? ' selected' : '') + '>' + h(x.ad) + '</option>'; }).join('') + '</select></div>';
      }
      if (Y.ye.length === 1 && Y.ye[0] === Y.den && A.personel().length) o += '<div class="field" style="margin-top:10px"><label for="msjKime">Kişi</label><select class="inp" id="msjKime" data-act-change="msjKime"><option value="">Birimin tamamı</option>' + A.personel().map(function (x) { return '<option' + (DT.eqi(x, Y.kime) ? ' selected' : '') + '>' + h(x) + '</option>'; }).join('') + '</select></div>';
      o += '</div>';
      var SB = Y.ye.length && Y.toplu !== 'duyuru' ? MSJ.sablonlar(Y.den, Y.ye[0]) : [];
      if (SB.length) o += '<div class="msjad"><h3>Konu</h3><div class="msjcs">' + SB.map(function (s) { return cip('msjSablon', s.k, s.ad, s.k === Y.sablon); }).join('') + cip('msjSablon', '', 'Serbest konu', !Y.sablon) + '</div></div>';
      o += '<div class="msjad"><h3>Mesaj</h3>' + (Y.kayit ? '<div class="msjkyt">' + (IK.idcard || I.doc) + '<span class="grow"><b>' + h((bi && bi.ad) || Y.kayit.hk || 'Bağlı kayıt') + '</b><span>' + h((bi && bi.alt) || Y.kayit.unit || '') + '</span></span><button class="msjx" data-act="msjKayitSil" aria-label="Kaydı çıkar">×</button></div>' : '<button class="msjcip" data-act="msjKayitSec">' + I.link + 'Bağışçı ekle</button>') +
        '<div class="field" style="margin-top:10px"><label for="msjBaslik">Başlık</label><input class="inp" id="msjBaslik" maxlength="' + MSJ.SINIR.baslik + '" value="' + h(Y.baslik) + '" placeholder="Boş bırakırsanız mesajın başı yazılır"></div>' +
        '<div class="field"><label for="msjYMetin">Mesaj</label><textarea class="inp" id="msjYMetin" rows="5" maxlength="' + MSJ.SINIR.metin + '">' + h(Y.metin) + '</textarea></div><div class="msjhata" id="msjYHata" role="alert"></div></div>';
      if (Y.toplu !== 'duyuru' || Y.ye.length < 2) { var t = A.bugun(); o += '<div class="msjad"><h3>Yanıt için son gün</h3><div class="msjcs">' + [[null, 'Yok'], [t, 'Bugün'], [t + 1, 'Yarın'], [t + 2, '2 gün'], [t + 3, '3 gün'], [t + 7, '1 hafta']].map(function (z) { return cip('msjGun', z[0] == null ? '' : z[0], z[1], Y.sonT === z[0]); }).join('') + (Y.sonT != null && [0, 1, 2, 3, 7].indexOf(Y.sonT - t) < 0 ? cip('msjGun', Y.sonT, DT.fmt(Y.sonT), true) : '') + '</div></div>'; }
      return o + '<button class="btn pri block msjgo" data-act="msjYeniGonder">' + UCAK + (Y.toplu === 'duyuru' && Y.ye.length > 1 ? 'Duyuruyu gönder' : Y.ye.length > 1 ? num(Y.ye.length) + ' yazışma aç' : 'Gönder') + '</button><div class="note">Mesaja T.C. Kimlik No yazılmaz. Bağışçıyı donör numarası, hasta kodu ya da “Bağışçı ekle” ile belirtin.</div></div>';
    }
    function cip(act, v, ad, on, ek) { return '<button class="msjc' + (on ? ' on' : '') + (ek || '') + '" data-act="' + act + '" data-v="' + h(v) + '" aria-pressed="' + !!on + '">' + h(ad) + '</button>'; }
    function yeniAl() { var b = $('#msjBaslik'), m = $('#msjYMetin'), Y = U.yeni; if (b && Y) { if (m.value !== Y.metin) Y.elle = !!m.value.trim(); Y.baslik = b.value; Y.metin = m.value; } return Y; }
    function yeniCiz() { var e = $('.msjyeni'); if (!e) return; var d = doc.createElement('div'); d.innerHTML = yeniHtml(); e.replaceWith(d.firstChild); }
    function yeniGonder() {
      var Y = yeniAl(), hata = function (m, sec) { $('#msjYHata').textContent = m; var e = $(sec); if (e) e.focus(); A.toast(m); };
      if (!adVar(yeniGonder)) return; if (!Y.ye.length) { hata('Kime gideceğini seçin'); return; }
      var metin = MSJ.temiz(Y.metin).trim(), baslik = MSJ.temiz(Y.baslik).replace(/\s+/g, ' ').trim(), duy = Y.toplu === 'duyuru' && Y.ye.length > 1, b = { birim: Y.den, kisi: ben().kisi }; if (!metin) { hata('Mesaj boş', '#msjYMetin'); return; }
      if (!baslik) { baslik = metin.split('\n')[0]; if (baslik.length > 60) baslik = baslik.slice(0, 57).replace(/\s\S*$/, '') + '…'; }
      var g = function (L) { return { tur: duy ? 'duyuru' : 'konu', birimler: L, baslik: baslik, metin: metin, sablon: duy ? '' : Y.sablon, kayit: Y.kayit || null, sonT: duy ? null : Y.sonT, kime: L.length === 1 ? Y.kime : '' }; };
      var L = duy ? [MSJ.olay('ac', null, b, g([Y.den].concat(Y.ye.filter(function (x) { return x !== Y.den; }))))] : Y.ye.map(function (x) { return MSJ.olay('ac', null, b, g(x === Y.den ? [Y.den] : [Y.den, x])); }), s = L.map(MSJ.dogrula).filter(Boolean)[0];
      if (s) { hata(s, '#msjYMetin'); return; }
      if (L[0].g.kime) L.push(MSJ.olay('ata', L[0].konu, b, { kisi: Y.kime }));
      if (!ekle(L)) return; U.yeni = null; A.olay(duy ? 'Duyuru gönderildi' : 'Mesaj gönderildi', L.filter(function (o) { return o.tip === 'ac'; }).length + ' yazışma');
      A.toast(YOL.durum === 'bagli' ? (duy ? 'Duyuru gönderildi' : 'Mesaj gönderildi') : 'Mesaj yazıldı; bağlantı kurulunca ya da dosyayla gider'); U.f = ''; A.git(duy || L.length === 1 || L[1].tip === 'ata' ? '/mesaj/k/' + L[0].konu : '/mesaj', true);
    }
    // mesajlarda görünen ad: bir kez sorulur
    function adVar(sonra) { if (ben().kisi) return true; adSor(sonra); return false; }
    function adSor(sonra) {
      U.adSonra = typeof sonra === 'function' ? sonra : null;
      var k = kimlik(), L = A.personel(); if (k.adSabit) { A.toast('Adınız yönetici tarafından belirlenir'); return; }
      A.sheet('<h3>Mesajlarda adınız</h3><div class="sub">Karşı taraf mesajı kimin yazdığını bu adla görür.</div><div class="field"><label for="msjAdS">Ad soyad</label><input class="inp" id="msjAdS" list="msjAdL" maxlength="80" autocomplete="off" value="' + h(k.ad || '') + '"><datalist id="msjAdL">' + L.map(function (x) { return '<option value="' + h(x) + '">'; }).join('') + '</datalist></div><div class="btns"><button class="btn" data-act="closeSheet">Vazgeç</button><button class="btn pri" data-act="msjAdKaydet">Kaydet</button></div>');
      $('#msjAdS').focus();
    }

    /* ---------------- bağlantı ve dosya ---------------- */
    function baglantiHtml() {
      var k = kimlik(), b = ben(), D = YOL.vt, t = !!(WEB || (A.pg && A.pg.hazir())), sr = function (x, y) { return '<div class="ktsr"><span>' + x + '</span><b>' + h(y) + '</b></div>'; }, bek = MSJ.bekleyen(G, b.birimler), HB = {};
      var o = '<div class="card pad"><h2>Siz</h2>' + sr('Ad', b.kisi || 'Girilmedi') + sr('Birim', b.birimler.map(MSJ.birimAd).join(', ')) + (k.adSabit ? '' : '<div class="btns" style="margin-top:10px"><button class="btn" data-act="msjAd">' + I.edit + 'Adı değiştir</button></div>') + '</div>';
      o += '<div class="card pad"><h2>Bağlantı</h2>' + sr('Yol', t ? YOL.ad || 'Merkez veritabanı' : 'Bağlı değil') + sr('Durum', { bagli: 'Bağlı', baglaniyor: 'Bağlanıyor', hata: YOL.hata, yok: 'Mesajlar bu cihazda bekler, dosyayla gider' }[YOL.durum]) + (YOL.son ? sr('Son eşitleme', zamanKisa(YOL.son)) : '');
      if (!WEB && A.pg && A.pg.hazir() && D && !D.var) o += D.kurabilir && A.pg.kurar() ? '<button class="btn pri block" style="margin-top:10px" data-act="msjKur">' + IK.shield + 'Mesajlaşmayı veritabanına kur</button><div class="note">Ayrı bir şema (dt_mesaj) eklenir; kaynağın tablolarına dokunulmaz.</div>' : '<div class="note">Mesajlaşmayı veritabanına, veritabanını kuran kullanıcıyla Koordinasyon ya da BT kurar.</div>';
      o += (t ? '<div class="btns" style="margin-top:10px"><button class="btn" data-act="msjEsitle">' + IK.yenile + 'Şimdi eşitle</button></div>' : !WEB && A.pg && A.pg.yol ? '<button class="btn block" style="margin-top:10px" data-act="goto" data-h="' + A.pg.yol + '">' + I.link + 'Merkez veritabanına bağlan</button>' : '') +
        (!t ? '<div class="note">' + (A.pg ? 'Bağlanınca mesajlar kendiliğinden gider ve gelir; şifre her açılışta bir kez sorulur.' : 'Telefon uygulamasının internet izni yoktur. Bölge bilgisayarı bağlıysa mesajları “Bilgisayarıma gönder” ile oradan iletin.') + '</div>' : '') + '</div>';
      // dosya yolu
      bek.filter(function (x) { return !x.dosya; }).forEach(function (x) { var a = G.olaylar.filter(function (z) { return z.tip === 'ac' && z.konu === x.konu; })[0]; if (a) a.g.birimler.forEach(function (y) { if (b.birimler.indexOf(y) < 0) HB[y] = (HB[y] || 0) + 1; }); });
      var H = Object.keys(HB).sort(function (x, y) { return HB[y] - HB[x]; });
      o += '<div class="card pad"><h2>Mesaj dosyası</h2><div class="small muted">Bağlantı yokken mesajlar dosyayla taşınır. Dosyayı Teams ya da kurum e-postasıyla gönderin; alan kişi uygulamada açınca yazışmaya eklenir.</div>' + (H.length ? '<div class="msjdo">' + H.map(function (x) { return '<button class="btn" data-act="msjDosya" data-v="' + x + '">' + I.up + h(MSJ.birimAd(x)) + '<i class="msjr">' + num(HB[x]) + '</i></button>'; }).join('') + '</div>' : '') +
        '<div class="btns" style="margin-top:10px"><button class="btn" data-act="msjDosya" data-v="' + (b.birimler[0] || '') + '">' + I.up + (root.DTMasaustu ? 'Hepsini dosyaya al' : 'Bilgisayarıma gönder') + '</button><button class="btn" data-act="msjDosyaSec">' + I.down + 'Dosya al</button></div><div class="note">Dosyada bağışçı ve süreç bilgisi vardır: WhatsApp ve kişisel e-postayla göndermeyin.</div></div>';
      return o;
    }
    E.dosyaAl = function (p, ad) {
      var b = ben(), s = b.kapali || MSJ.paketSorun(p, b);
      if (s) { A.sheet('<h3>Mesaj dosyası alınmadı</h3><div class="iared" role="alert"><b>' + h(s) + '</b><span>' + h(ad) + '</span></div><div class="btns"><button class="btn pri" data-act="closeSheet">Tamam</button></div>'); return; }
      E.ac().then(function () {
        var R = MSJ.birlestir(G, p.olaylar), n = R.yeni.filter(function (o) { return o.tip === 'ac' || o.tip === 'yaz'; }).length; kaydet(); rozet();
        A.olay('Mesaj dosyası alındı', ad + ' · ' + n + ' yeni mesaj' + (R.hatali.length ? ' · ' + R.hatali.length + ' kayıt alınmadı' : '')); A.toast(n ? num(n) + ' yeni mesaj alındı' : 'Dosyada yeni mesaj yok'); if (A.yol()[0] === 'mesaj') A.render(); else A.git('/mesaj'); esitle();
      });
    };

    /* ---------------- istatistik ---------------- */
    E.istatistik = function () {
      if (!G) return '<div class="card pad">' + A.bos('Mesajlar açılıyor…') + '</div>';
      var d = U.don || '', t = A.bugun(), bas = d === '30' ? t - 29 : d === '90' ? t - 89 : d === '365' ? t - 364 : 0, R = MSJ.istatistik(konular(), t, { bas: bas }), T = R.top, pct = function (a, b) { return b ? '%' + (Math.round(a / b * 1000) / 10).toString().replace('.', ',') : '–'; };
      var kpi = function (n, l, s) { return '<div class="kpi"><div class="n">' + h(n) + '</div><div class="l">' + h(l) + '</div>' + (s ? '<div class="l" style="margin-top:4px">' + h(s) + '</div>' : '') + '</div>'; };
      var tbl = function (bb, L, ad) { return '<div class="tscroll"><table class="t"><tr><th>' + bb + '</th><th class="r">Sayı</th><th class="r">Açık</th><th class="r">Geciken</th><th class="r">Yanıt süresi</th><th class="r">Zamanında</th></tr>' + L.map(function (x) { return '<tr><td>' + h(ad(x.k)) + '</td><td class="r">' + num(x.n) + '</td><td class="r">' + num(x.acik) + '</td><td class="r">' + num(x.gec) + '</td><td class="r">' + MSJ.sureYazi(x.ortanca) + '</td><td class="r">' + pct(x.zamaninda, x.sureli) + '</td></tr>'; }).join('') + '</table></div>'; };
      var o = '<div class="seg msjsz">' + [['', 'Tümü'], ['30', 'Son 30 gün'], ['90', 'Son 90 gün'], ['365', 'Son 1 yıl']].map(function (z) { return '<button class="' + (d === z[0] ? 'on' : '') + '" data-act="msjDonem" data-v="' + z[0] + '">' + z[1] + '</button>'; }).join('') + '</div>';
      if (!T.n) return o + '<div class="card pad">' + A.bos('Bu dönemde birimler arası yazışma yok', 'Yazışma açıldıkça yanıt süreleri ve geciken işler burada görünür.') + '</div>';
      o += '<div class="kpis">' + kpi(num(T.n), 'Konu', num(T.kapali) + ' kapandı') + kpi(num(T.acik), 'Açık', num(T.gec) + ' geciken') + kpi(MSJ.sureYazi(T.ortanca), 'Yanıt süresi', 'ortanca') + kpi(pct(T.zamaninda, T.sureli), 'Zamanında', num(T.zamaninda) + ' / ' + num(T.sureli)) + kpi(pct(T.yanit, T.n), 'Yanıtlanan', num(T.yanit) + ' konu') + kpi(MSJ.sureYazi(T.ort), 'Ortalama süre', 'yanıta kadar') + '</div>';
      o += '<div class="card pad"><h2>Yanıtlayan birime göre</h2>' + tbl('Birim', R.birim, MSJ.birimAd) + '</div><div class="card pad"><h2>Konuya göre</h2>' + tbl('Konu', R.konu, function (k) { return MSJ.sablon(k).ad; }) + '</div><div class="card pad"><h2>Aylara göre</h2>' + tbl('Ay', R.ay, function (k) { return k.slice(5) + '.' + k.slice(0, 4); }) + '</div>';
      return o + '<div class="note">Yanıt süresi: konunun açılmasından karşı birimin ilk mesajına kadar geçen takvim saati (ortanca). Zamanında: son günü olan konularda ilk yanıtı o gün ya da önce gelenlerin payı; duyurular ve birim içi yazışmalar sayılmaz.</div>';
    };

    /* ---------------- ana sayfa şeridi ---------------- */
    E.serit = function () {
      var s = E.sayi(); if (!s) return '';
      var y = [s.konu ? '<b>' + num(s.konu) + ' yazışmada yeni mesaj</b>' : '', s.bende ? num(s.bende) + ' yanıt sizden bekleniyor' : '', s.gec ? '<em>' + num(s.gec) + ' geciken</em>' : ''].filter(Boolean).join(' · ');
      return '<button class="msjserit' + (s.konu || s.bendeGec ? ' yeni' : '') + '" data-act="goto" data-h="/mesaj">' + '<span class="msjm buyuk" aria-hidden="true">' + mine(SIMGE) + '</span><span class="grow"><b class="msjst">Mesajlar</b><span>' + (y || (ben().birimler[0].charAt(0) === 'K' ? 'Bölgelerle süreç yazışmaları' : 'Koordinasyon ile süreç yazışmaları')) + '</span></span><i class="msjr" data-msjn' + (s.konu ? '' : ' hidden') + '>' + (s.konu || '') + '</i>' + I.right + '</button>';
    };

    /* ---------------- sayfa ---------------- */
    E.ekran = function (p) {
      var k = ben(), alt = p[1] || '', genis = root.matchMedia('(min-width: 1000px)').matches, git = '<button class="icon" data-act="goto" data-h="/mesaj/ist" aria-label="Mesaj istatistikleri">' + I.chart + '</button>';
      if (k.personel) git = '';   // yanıt süreleri birim yöneticisinindir
      if (k.kapali) return { title: 'Mesajlar', back: true, html: '<div class="page">' + A.baslik(SIMGE, 'MESAJLAR', 'Bölgeler ve Koordinasyon birimleri') + '<div class="card pad">' + A.bos('Mesajlar açılamıyor', k.kapali) + (A.kapaliYol ? A.kapaliYol() : '') + '</div></div>' };
      if (!G) { E.ac().then(function () { if (A.yol()[0] === 'mesaj') A.render(); }); return { title: 'Mesajlar', back: true, html: '<div class="page"><div class="card pad">' + A.bos('Mesajlar açılıyor…') + '</div></div>' }; }
      if (alt === 'baglanti') return { title: 'Mesaj bağlantısı', back: true, html: '<div class="page">' + baglantiHtml() + '</div>' };
      if (alt === 'ist') return { title: 'Mesaj istatistikleri', back: true, html: '<div class="page">' + E.istatistik() + '</div>' };
      var ac = alt === 'k' ? konu(p[2]) : null, sag = '', sonra = null;
      if (ac) { var n = MSJ.okunmayan(ac, k); if (n && ac.mesaj.length > n && U.cizgiK !== ac.id) U.cizgi[ac.id] = ac.mesaj.length - n; else if (U.cizgiK !== ac.id) delete U.cizgi[ac.id]; U.cizgiK = ac.id; sag = konuHtml(ac); sonra = function () { konuSonra(ac); }; } else U.cizgiK = '';
      if (alt === 'k' && !ac) sag = '<div class="msjsag bos">' + A.bos('Yazışma bulunamadı', 'Bu cihazda olmayabilir ya da size kapalıdır.') + '</div>';
      if (alt === 'yeni') sag = '<div class="msjsag kay">' + yeniHtml() + '</div>';
      var bagla = function () {
        var e = $('#msjAra'); if (e) e.addEventListener('input', function () { U.q = e.value; $('#msjListe').innerHTML = listeHtml(); });
        if (sonra) sonra();
      };
      if (genis) return { title: 'Mesajlar', back: alt !== '', actions: git, html: '<div class="page msj iki">' + solHtml(true) + (sag || '<div class="msjsag bos"><div class="msjbos buyuk">' + SIMGE + '<b>Bir yazışma seçin</b><span>ya da yeni mesaj yazın</span></div></div>') + '</div>', after: bagla };
      if (sag) return { title: ac ? kimAdi(ac) : alt === 'yeni' ? 'Yeni mesaj' : 'Mesajlar', back: true, html: '<div class="page msj tek">' + sag + '</div>', after: bagla };
      return { title: 'Mesajlar', back: true, actions: git, html: '<div class="page">' + A.baslik(SIMGE, 'MESAJLAR', k.birimler[0].charAt(0) === 'K' ? 'Bölgelerle süreç yazışmaları' : 'Koordinasyon ile süreç yazışmaları') + solHtml(false) + '</div>', after: bagla };
    };

    /* ---------------- düğmeler ---------------- */
    var acKonu = function () { return konu(acikKonu()); };
    function yeniDegis(f) { var Y = yeniAl(); f(Y); yeniCiz(); }
    function sablonUygula(Y) { var s = MSJ.sablon(Y.sablon); if (!Y.elle) Y.metin = s.metin; Y.baslik = s.k ? s.ad : Y.elle ? Y.baslik : ''; Y.sonT = s.sure ? A.bugun() + s.sure : null; }
    E.ACT = {
      msjAc: function (el) { A.git('/mesaj/k/' + el.dataset.v, A.yol()[1] === 'k'); }, msjYeni: function () { E.yaz(); }, msjDaha: function () { U.lim += 60; listeCiz(); },
      msjSuz: function (el) { U.f = el.dataset.v; U.q = ''; U.lim = 60; var e = $('#msjAra'); if (e) e.value = ''; listeCiz(); }, msjGonder: function () { gonder(); }, msjEsitle: function () { esitle().then(function () { A.toast(YOL.durum === 'bagli' ? 'Eşitlendi' : YOL.hata || 'Bağlı değil'); }); },
      msjKayit: function (el) { E.yaz(JSON.parse(el.dataset.k)); },
      msjHazir: function (el) {
        var k = acKonu(), c = k && hazirCevap(k)[+el.dataset.v], t = $('#msjMetin'); if (!c) return;
        if (c.tarih != null) { tarihSor(k, c); return; }
        if (c.yaz) { t.value = c.yaz; U.taslak[k.id] = c.yaz; boyla(); t.focus(); t.setSelectionRange(c.yaz.length, c.yaz.length); return; }
        if (gonder(c.metin) && c.kapat) { ekle([MSJ.olay('durum', k.id, yazan(MSJ.benimBirim(k, ben())), { durum: 'kapandi' })]); konuCiz(true); listeCiz(); }
      },
      msjTarihTamam: function (el) {
        var v = DT.fromIso ? DT.fromIso($('#msjTarih').value) : null, alan = el.dataset.v, k = acKonu(), y = $('#msjKayda'); if (v == null) { A.toast('Günü seçin'); return; }
        A.kapat(); if (gonder((MSJ.ALAN[alan] || 'Tarih') + ': ' + DT.fmt(v) + '.', { alan: alan || 'tarih', deger: v }) && y && y.checked) { var s = A.kayitYaz(k.kayit, alan, v); A.toast(s || MSJ.ALAN[alan] + ' eşleşme kaydına da yazıldı'); }
      },
      msjSec: function (el) {
        var k = acKonu(), m = k && k.mesaj[k.sira[el.dataset.v]], b = ben(); if (!m) return; var n = k.sira[m.id], benim = b.birimler.indexOf(m.birim) >= 0 && DT.fold(m.kisi) === DT.fold(b.kisi), il = ILETIM[MSJ.iletim(k, n)];
        A.sheet('<h3>' + h(m.kisi) + '</h3><div class="sub">' + h(MSJ.birimAd(m.birim)) + ' · ' + gunYazi(m.zaman) + ' ' + saat(m.zaman) + (b.birimler.indexOf(m.birim) >= 0 ? ' · ' + il[1] : '') + '</div><div class="btns">' + (m.geri ? '' : '<button class="btn" data-act="msjKopya" data-v="' + h(m.id) + '">' + I.copy + 'Kopyala</button>') + (benim && !m.geri && n ? '<button class="btn" data-act="msjGeri" data-v="' + h(m.id) + '">' + IK.ban + 'Geri al</button>' : '') + '<button class="btn pri" data-act="closeSheet">Kapat</button></div>' + (benim && !m.geri && n ? '<div class="note">Geri alınan mesaj iki tarafta da okunmaz olur; kaydı denetim için durur.</div>' : ''));
      },
      msjKopya: function (el) { var k = acKonu(), m = k && k.mesaj[k.sira[el.dataset.v]]; A.kapat(); if (m) A.kopya(m.metin); },
      msjGeri: function (el) { var k = acKonu(); A.kapat(); if (k && ekle([MSJ.olay('geri', k.id, yazan(MSJ.benimBirim(k, ben())), { olay: el.dataset.v })])) { konuCiz(); listeCiz(); } },
      msjDurum: function (el) { var k = acKonu(); if (k && adVar() && ekle([MSJ.olay('durum', k.id, yazan(MSJ.benimBirim(k, ben())), { durum: el.dataset.v })])) { konuCiz(true); listeCiz(); A.toast(el.dataset.v === 'kapandi' ? 'Yazışma kapandı' : 'Yazışma yeniden açıldı'); } },
      msjSure: function () { var k = acKonu(); A.sheet('<h3>Yanıt için son gün</h3><div class="field"><label for="msjSonT">Gün</label><input class="inp" type="date" id="msjSonT" value="' + (k.sonT != null ? DT.iso(k.sonT) : DT.iso(A.bugun() + 2)) + '"></div><div class="btns">' + (k.sonT != null ? '<button class="btn" data-act="msjSureYaz" data-v="yok">Kaldır</button>' : '<button class="btn" data-act="closeSheet">Vazgeç</button>') + '<button class="btn pri" data-act="msjSureYaz">Kaydet</button></div>'); },
      msjSureYaz: function (el) { var k = acKonu(), v = el.dataset.v === 'yok' ? null : DT.fromIso($('#msjSonT').value); A.kapat(); if (k && adVar() && ekle([MSJ.olay('sure', k.id, yazan(MSJ.benimBirim(k, ben())), { sonT: v })])) { konuCiz(); listeCiz(); } },
      msjAta: function () { var k = acKonu(), at = k.ata[MSJ.benimBirim(k, ben())] || '', L = A.personel(); A.sheet('<h3>Sorumlu</h3><div class="sub">Yazışmayı biriminizden kim izleyecek? Personel görünümünde kişi yalnız kendi yazışmalarını görür.</div><div class="field"><label for="msjAtaS">Kişi</label>' + (L.length ? '<select class="inp" id="msjAtaS"><option value="">— seçilmedi —</option>' + L.map(function (x) { return '<option' + (DT.eqi(x, at) ? ' selected' : '') + '>' + h(x) + '</option>'; }).join('') + '</select>' : '<input class="inp" id="msjAtaS" maxlength="80" value="' + h(at) + '">') + '</div><div class="btns"><button class="btn" data-act="closeSheet">Vazgeç</button><button class="btn pri" data-act="msjAtaYaz">Kaydet</button></div>'); },
      msjAtaYaz: function () { var k = acKonu(), v = MSJ.temiz($('#msjAtaS').value).trim(); A.kapat(); if (k && adVar() && ekle([MSJ.olay('ata', k.id, yazan(MSJ.benimBirim(k, ben())), { kisi: v })])) { konuCiz(); listeCiz(); } },
      msjOkuyan: function () { var D = MSJ.duyuruOkuma(acKonu()); A.sheet('<h3>Duyuruyu okuyanlar</h3><div class="sub">' + num(D.okuyan.length) + ' / ' + num(D.toplam) + ' bölge</div><div class="msjok">' + D.okuyan.map(function (x) { return '<div><b>' + h(MSJ.birimAd(x.birim)) + '</b><span>' + h(x.kisi) + ' · ' + zamanKisa(x.zaman) + '</span></div>'; }).join('') + D.okumayan.map(function (x) { return '<div class="yok"><b>' + h(MSJ.birimAd(x)) + '</b><span>Okumadı</span></div>'; }).join('') + '</div><div class="btns"><button class="btn pri" data-act="closeSheet">Kapat</button></div>'); },
      msjSoru: function () { var k = acKonu(); E.yaz({ ye: [k.acan.birim], baslik: ('Duyuru: ' + k.baslik).slice(0, MSJ.SINIR.baslik), metin: '' }); },
      msjDen: function (el) { yeniDegis(function (Y) { var o = Y.den; Y.den = el.dataset.v; Y.ye = Y.ye.filter(function (x) { return x !== o; }); Y.sablon = ''; sablonUygula(Y); }); },
      msjYe: function (el) { var v = el.dataset.v; yeniDegis(function (Y) { var koor = Y.den.charAt(0) === 'K', i = Y.ye.indexOf(v), bolge = v.charAt(0) === 'B', eski = (Y.ye[0] || '').charAt(0) + (koor ? '' : Y.ye[0]); if (koor && bolge) { Y.ye = Y.ye.filter(function (x) { return x.charAt(0) === 'B'; }); if (i >= 0) Y.ye.splice(Y.ye.indexOf(v), 1); else Y.ye.push(v); } else Y.ye = i >= 0 ? [] : [v]; if ((Y.ye[0] || '').charAt(0) + (koor ? '' : Y.ye[0]) !== eski) { Y.sablon = ''; sablonUygula(Y); } if (v !== Y.den) Y.kime = ''; }); },
      msjHepsi: function () { yeniDegis(function (Y) { var B = MSJ.bolgeler(), hep = Y.ye.filter(function (x) { return x.charAt(0) === 'B'; }).length === B.length; Y.ye = hep ? [] : B.map(function (b) { return b.id; }); Y.toplu = hep ? 'ayri' : 'duyuru'; if (Y.toplu === 'duyuru') Y.sablon = ''; }); },
      msjToplu: function (el) { yeniDegis(function (Y) { Y.toplu = el.dataset.v; if (Y.toplu === 'duyuru') { Y.sablon = ''; if (!Y.elle) Y.metin = ''; } }); }, msjSablon: function (el) { yeniDegis(function (Y) { Y.sablon = el.dataset.v; sablonUygula(Y); }); }, msjGun: function (el) { yeniDegis(function (Y) { Y.sonT = el.dataset.v === '' ? null : +el.dataset.v; }); },
      msjKayitSil: function () { yeniDegis(function (Y) { Y.kayit = null; }); }, msjKayitSec: function () { yeniAl(); A.sheet('<h3>Bağışçı ekle</h3><div class="field"><label for="msjKa">Ad, donör numarası ya da hasta kodu</label><input class="inp" id="msjKa" type="search" autocomplete="off"></div><div class="msjks" id="msjKs"></div><div class="btns"><button class="btn" data-act="closeSheet">Vazgeç</button></div>'); var e = $('#msjKa'), f = function () { var L = A.kayitAra(e.value); $('#msjKs').innerHTML = L.map(function (x) { return '<button class="msjkyt" data-act="msjKayitEkle" data-k="' + h(JSON.stringify(x.kayit)) + '"><span class="grow"><b>' + h(x.ad) + '</b><span>' + h(x.alt) + '</span></span></button>'; }).join('') || (e.value.trim().length > 1 ? '<div class="small muted">Bulunamadı</div>' : ''); }; e.addEventListener('input', f); e.focus(); },
      msjKayitEkle: function (el) { var k = JSON.parse(el.dataset.k); A.kapat(); yeniDegis(function (Y) { Y.kayit = k; }); }, msjYeniGonder: yeniGonder,
      msjAd: function () { adSor(); }, msjAdKaydet: function () { var v = MSJ.temiz($('#msjAdS').value).replace(/\s+/g, ' ').trim(); if (!v) { A.toast('Adınızı yazın'); return; } if (MSJ.tcVar(v)) { A.toast('Ad yerine numara yazılmaz'); return; } A.adYaz(v.toLocaleUpperCase('tr-TR')); A.kapat(); var f = U.adSonra; U.adSonra = null; if (f) f(); else { A.render(); A.toast('Ad kaydedildi'); } },
      msjDonem: function (el) { U.don = el.dataset.v; A.render(); }, msjDosyaSec: function () { A.dosyaSec(); },
      msjDosya: function (el) {
        if (!adVar()) return; var hd = el.dataset.v, p = MSJ.paket(G, Object.assign(yazan(), { birimler: ben().birimler }), hd), n = p.olaylar.filter(function (o) { return o.tip === 'ac' || o.tip === 'yaz'; }).length; if (!n) { A.toast('Gönderilecek mesaj yok'); return; }
        var D = {}; p.olaylar.forEach(function (o) { D[o.id] = 1; }); if (ben().birimler.indexOf(hd) < 0) { G.olaylar.forEach(function (o) { if (D[o.id] && o.no == null) o.dosya = 1; }); G.rev++; kaydet(); }
        A.olay('Mesaj dosyası hazırlandı', MSJ.birimAd(hd) + ' · ' + n + ' mesaj'); A.dosyaVer(new TextEncoder().encode(JSON.stringify(p)), MSJ.dosyaAdi(hd, A.bugun()), MSJ.birimAd(hd)); A.render();
      },
      msjKur: function () { A.onay('Mesajlaşmayı kur', 'Veritabanına dt_mesaj şeması eklenir. Kaynağın tablolarına ve verisine dokunulmaz.', 'Kur', false, function () { A.busy(true, 'Mesajlaşma kuruluyor…'); MP.kur(A.pg.bag()).then(function () { A.busy(false); A.olay('Mesajlaşma veritabanına kuruldu', 'dt_mesaj · sürüm ' + MP.SURUM); A.toast('Mesajlaşma kuruldu'); return esitle(); }, function (e) { A.busy(false); A.pg.hata('Mesajlaşma kurulamadı', e); }).then(function () { A.render(); }); }); }
    };
    E.DEGIS = { msjBolge: function (el) { var v = el.value; yeniDegis(function (Y) { Y.ye = v ? [v] : []; Y.kime = ''; Y.sablon = ''; sablonUygula(Y); }); }, msjKime: function (el) { yeniDegis(function (Y) { Y.kime = el.value; }); } };
    function tarihSor(k, c) {
      var alan = c.tarih, yz = alan && k.kayit && A.kayitYazilir(k.kayit, alan); A.sheet('<h3>' + h(c.ad) + '</h3><div class="field"><label for="msjTarih">Gün</label><input class="inp" type="date" id="msjTarih" value="' + DT.iso(A.bugun()) + '"></div>' + (yz ? '<label class="opt"><input type="checkbox" id="msjKayda" checked><span>Eşleşme kaydına da yaz<div class="s">' + h(MSJ.ALAN[alan]) + (yz.eski != null ? ' · şimdi ' + DT.fmt(yz.eski) : ' · şimdi boş') + '</div></span></label>' : '') + '<div class="btns"><button class="btn" data-act="closeSheet">Vazgeç</button><button class="btn pri" data-act="msjTarihTamam" data-v="' + h(alan) + '">Gönder</button></div>');
    }
    E.durum = function () { return { hazir: !!G, olay: G ? G.olaylar.length : 0, konu: konular().length, yol: YOL.ad, baglanti: YOL.durum, hata: YOL.hata, bekleyen: G ? MSJ.bekleyen(G, ben().birimler).length : 0, sayi: E.sayi() }; };
    E.gunluk = function () { return G; };
    return E;
  };
})(typeof window !== 'undefined' ? window : globalThis);
