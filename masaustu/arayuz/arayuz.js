/*
 * Donör Takip · bilgisayar arayüzü
 *
 * Telefon sayfalarının üzerine bilgisayar düzeni kurar: solda bölüm menüsü, üstte yol + tarih, Ctrl+K ile sayfa arama,
 * geniş ekrana göre yerleşim. Menü, uygulamanın kendi bölüm listesinden (DTApp.nav) okunur; telefona yeni sayfa
 * eklenince menüye de kendiliğinden gelir. Pencere 1000 pikselden darsa telefon görünümü kalır (yalnız CSS).
 */
(function () {
  'use strict';
  var A = window.DTApp;
  if (!A || !A.nav || !A.nav.GROUPS) return;
  var nav = A.nav, G = nav.GROUPS, I = nav.ikon || {};
  // menüde dolu, ışıklı simgeler (js/simge.js); yoksa çizgi simge olduğu gibi kalır
  var mine = nav.mine || function (x) { return x; };
  var doc = document, kok = doc.documentElement;
  kok.classList.add('dt-masaustu');

  var depo = {
    al: function (k) { try { return localStorage.getItem('dt.masaustu.' + k); } catch (e) { return null; } },
    koy: function (k, v) { try { localStorage.setItem('dt.masaustu.' + k, v); } catch (e) { /* önemsiz */ } }
  };
  function h(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function katla(s) { return String(s || '').toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  var KUCUK = { 've': 1, 'ile': 1, 'veya': 1 };
  function basHarf(s) {
    return String(s || '').toLocaleLowerCase('tr').split(' ').map(function (w, i) {
      return i > 0 && KUCUK[w] ? w : w.charAt(0).toLocaleUpperCase('tr') + w.slice(1);
    }).join(' ');
  }
  function sekmeIkon(k) { var t = (nav.TABS || []).filter(function (x) { return x[0] === k; })[0]; return t ? t[3] : ''; }

  /* ---------------- menü modeli: uygulamanın bölümleri ---------------- */
  function sayfa(pg) { return { yol: pg[0], ad: pg[1], alt: pg[2] || '' }; }
  function gorunur(pg) { return !pg[3]; }
  var M = nav.MIH || { ad: 'MİHMANDARLIK', renk: '#17325A', gruplar: [] };
  var BILINEN = {};
  var B = [];
  B.push({ k: 'mihmandarlik', ad: basHarf(M.ad), renk: M.renk, ikon: sekmeIkon('mihmandarlik') || I.users, giris: { yol: '/mihmandarlik', ad: 'Genel bakış', alt: M.alt },
    gruplar: (M.gruplar || []).filter(function (k) { return G[k]; }).map(function (k) {
      BILINEN[k] = 1;
      return { k: k, ad: G[k].ad, renk: G[k].renk, yol: '/g/' + k, sayfalar: G[k].pages.filter(gorunur).map(sayfa) };
    }) });
  if (G.eslesme) {
    BILINEN.eslesme = 1;
    var ES = nav.ES_SAYFA;
    B.push({ k: 'eslesme', ad: basHarf(G.eslesme.ad), renk: G.eslesme.renk, ikon: sekmeIkon('eslesme') || I.link, giris: { yol: '/g/eslesme', ad: 'Genel bakış', alt: G.eslesme.alt },
      // istatistikler Dashboard'da (nav.DASH); eski sürümde eşleşmenin kendi DASHBOARD grubu
      gruplar: ES ? [{ k: 'eskayit', ad: 'KAYIT VE TAKİP', renk: G.eslesme.renk, sayfalar: ES.kayit.map(sayfa) }].concat(nav.DASH ? [] : [{ k: 'esdash', ad: 'DASHBOARD', renk: G.eslesme.renk, sayfalar: ES.dash.map(sayfa) }]) : [],
      sayfalar: ES ? [] : G.eslesme.pages.filter(gorunur).map(sayfa) });
  }
  // Donör Kayıt ve Arşiv 1.0.96’dan beri Mihmandarlık’ın içinde değil, kendi bölümü (ana sayfadaki sırayla: Dashboard’dan önce)
  [['harcama', sekmeIkon('harcama') || I.tl, true], ['mesai', I.clock, false], ['arsiv', I.doc || '', true], ['dashboard', sekmeIkon('dashboard') || I.chart, true]].forEach(function (a) {
    var g = G[a[0]];
    if (!g || BILINEN[a[0]]) return;
    BILINEN[a[0]] = 1;
    var b = { k: a[0], ad: basHarf(g.ad), renk: g.renk, ikon: a[1], giris: a[2] ? { yol: '/g/' + a[0], ad: 'Genel bakış', alt: g.alt } : null, sayfalar: g.pages.filter(gorunur).map(sayfa) };
    // Dashboard: bütün istatistikler altı başlıkta; tek sayfalı başlık kendisi bağlantı, öbürlerinde sayfaları
    // Dashboard sayfalarının aramada kullanılan açıklamaları (menüde yalnız kısa adları yazar)
    var ARA_EK = { '/es/profil': 'Donör profili: cinsiyet, yaş, öğrenim, kan bağışı; eşleşmeden nakle geçiş', '/es/profil/kirilim': 'Donör profili: gruplara göre numune, nakil, vazgeçme oranları', '/es/profil/egilim': 'Donör profili: yıllara göre dönüşüm (konversiyon) ve vazgeçme eğilimi',
      '/es/profil/neden': 'Donör profili: vazgeçme ve inaktivasyon nedenleri', '/es/profil/tablo': 'Donör profili: merkez ve neden tabloları', '/es/profil/rehber': 'Donör profili: kullanım ve tanımlar',
      '/es/surec': 'Donör süreci ve donör tipi: beklemede, randevu alındı, DTL teslim; düşük, orta, yüksek riskli',
      '/dash/asamalar': 'Her aşamadaki donör: eşleşme, sağlık kontrolü, aşı, toplama, son izlem, arşiv; aşamalar arası süre' };
    if (a[0] === 'dashboard' && nav.DASH) {
      b.giris = null; b.sayfalar = [];
      b.gruplar = nav.DASH.map(function (d) {
        var tek = d.sayfalar.length === 1;
        return { k: 'd-' + d.k, ad: d.ad.toLocaleUpperCase('tr-TR'), renk: g.renk, alt: d.alt, yol: tek ? d.sayfalar[0][0] : null,
          sayfalar: tek ? [] : d.sayfalar.map(function (s) { return { yol: s[0], ad: s[1], alt: s[2] || ARA_EK[s[0]] || '' }; }) };
      });
    }
    B.push(b);
  });
  // telefona ileride yeni bölüm eklenirse menüye de gelir
  Object.keys(G).forEach(function (k) {
    if (BILINEN[k] || !G[k].pages || !G[k].pages.length) return;
    B.push({ k: k, ad: basHarf(G[k].ad), renk: G[k].renk, ikon: I.doc || '', giris: { yol: '/g/' + k, ad: 'Genel bakış', alt: G[k].alt }, sayfalar: G[k].pages.filter(gorunur).map(sayfa) });
  });

  // rol (Ayarlar › rol kartı): Personel’de menünün üstünde rolün sayfaları, altında açık bölümleri; Genel Müdürlük’te Türkiye geneli; rol değişince menü yeniden kurulur
  var ROL = nav.rol ? nav.rol() : 'koordinator', HIZLI = nav.rolMenusu ? nav.rolMenusu() : nav.rolSekmeleri ? nav.rolSekmeleri() : null, MERKEZ = nav.merkez ? nav.merkez() : null;
  // Personel rolü kısıtlıdır: menüde ve aramada yalnız açık sayfalar (uygulamanın kendi kuralı, nav.erisim); boş kalan grup ve bölüm düşer
  var ACIK = nav.erisim || function () { return true; };
  B = B.map(function (b) {
    var gr = (b.gruplar || []).map(function (g) {
      var ss = g.sayfalar.filter(function (p) { return ACIK(p.yol); });
      return Object.assign({}, g, { yol: g.yol && ACIK(g.yol) ? g.yol : null, sayfalar: ss });
    }).filter(function (g) { return g.yol || g.sayfalar.length; });
    return Object.assign({}, b, { giris: b.giris && ACIK(b.giris.yol) ? b.giris : null, gruplar: gr, sayfalar: (b.sayfalar || []).filter(function (p) { return ACIK(p.yol); }) });
  }).filter(function (b) { return b.giris || b.gruplar.length || b.sayfalar.length; });
  if (ROL === 'personel') {
    // Dashboard bölümü yok: açık istatistikler kendi bölümlerinde (Eşleşme › İstatistikler; aylık fazla mesai ve dönem özeti Personel Mesai’de)
    var DSH = B.filter(function (b) { return b.k === 'dashboard'; })[0], ESB = B.filter(function (b) { return b.k === 'eslesme'; })[0], MSB = B.filter(function (b) { return b.k === 'mesai'; })[0], IST = [];
    B = B.filter(function (b) { return b.k !== 'dashboard'; });
    if (DSH) (DSH.gruplar || []).forEach(function (g) {
      (g.yol ? [{ yol: g.yol, ad: basHarf(g.ad), alt: g.alt }] : []).concat(g.sayfalar).forEach(function (pg) {
        if (/^\/es\/profil(\/|$)/.test(pg.yol)) { if (pg.yol === '/es/profil') IST.push({ yol: pg.yol, ad: 'Donör Profili', alt: g.alt }); }   // tek satır; alt sayfaları sayfanın üstündedir
        else if (/^\/es\//.test(pg.yol)) IST.push(pg); else if (/^\/mesai\//.test(pg.yol) && MSB) MSB.sayfalar.push(pg);
      });
    });
    if (ESB && IST.length) ESB.gruplar.push({ k: 'esist', ad: 'İSTATİSTİKLER', renk: ESB.renk, yol: null, sayfalar: IST });
    var PSIRA = ['eslesme', 'arsiv', 'mihmandarlik', 'mesai'];   // Donör Kayıt ve Arşiv (1.0.96’dan beri kendi bölümü) eski yerinde: Eşleşme’den sonra
    B.sort(function (a, b) { var i = PSIRA.indexOf(a.k), j = PSIRA.indexOf(b.k); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j); });
  }
  // Genel Müdürlük: yalnız Türkiye geneli sayfaları (bu cihazda merkez verisi yok); öbür rollerde Türkiye Geneli sol menüde yok (1.0.101)
  if (ROL === 'genel') B.length = 0;
  var TURKIYE = [['/kt/es', 'Koordinasyon · Eşleşme çalışma masası', 'Bağışçı sorgula, bekleyen eşleşmeler, devam etmeyenler, izin yazıları'],
    ['/kt/es/sorgu', 'Koordinasyon · Bağışçı sorgula', 'Unit No ya da hasta koduyla bağışçının süreci ve durumu'], ['/kt/es/bekleyen', 'Koordinasyon · Bekleyen eşleşmeler', 'Numune ve DTL teslimi bekleyenler; bölgeye hatırlatma metni'],
    ['/kt/es/devam', 'Koordinasyon · Devam etmeyenler', 'Vazgeçme, iptal, inaktivasyon; kalıcı ve geçici red, nedenler'], ['/kt/es/izin', 'Koordinasyon · İzin yazıları', 'Sağlık Bakanlığından gelen yazılar: bölgelere gönderim takibi'],
    ['/kt/es/kayitlar', 'Koordinasyon · Eşleşme kayıtları', 'Türkiye eşleşme tablosu: kayıt listesi, yeni kayıt, Excel’e yazma'], ['/kt/mih', 'Koordinasyon · Mihmandarlık çalışma masası', 'Bağışçı sorgula, süreçteki işler, bu hafta, kurye ataması, durdurulanlar'],
    ['/kt/mih/sorgu', 'Koordinasyon · Mihmandarlık bağışçı sorgula', 'Barkod, ad soyad ya da hasta koduyla bağışçının süreci'], ['/kt/mih/surec', 'Koordinasyon · Süreçteki işler', 'Süren iş emirleri sıradaki adımda: SK, uygunluk, toplama'],
    ['/kt/mih/durdu', 'Koordinasyon · Durdurulan süreçler', 'Uygunlukta red, vazgeçme, toplama ve SK iptali; nedenler'], ['/kt/mih/kayitlar', 'Koordinasyon · Mihmandarlık iş emirleri', 'Donör kayıt: süren iş emirleri, donör kartı, Excel’e yazma'], ['/kt/mih/plan', 'Koordinasyon · Haftalık ürün taşıma planı', 'Personel ataması: bütün bölgelerin personeli, haftalık görevler'], ['/kt/mih/takip', 'Koordinasyon · Mihmandarlık takip ve takvim', 'Haftanın toplama, ürün taşıma ve sağlık kontrolleri; aylık takvim; bekleyen işler'],
    ['/kt/mih/belge', 'Koordinasyon · Kurye Belgesi', 'Hücresel ürün taşıma belgesi: haftanın taşımaları, kendiliğinden dolan belge, PDF'],
    ['/kt/mih/donorler', 'Koordinasyon · Mihmandarlık donör kartları', 'Her bağışçı bir kez: iş emirlerinden bütün süreçleri'], ['/kt/mih/hastalar', 'Koordinasyon · Mihmandarlık hasta kartları', 'Hasta kodundan: bağışçıları ve süreçleri'],
    ['/gm/surec/hastane', 'Türkiye · Mihmandarlık › Hastanelere göre ret', 'Ret sayısı ve oranı, nedenler, zamanla değişim, toplama iptalleri'], ['/gm/surec/merkez', 'Türkiye · Mihmandarlık › Merkezler ve iller', 'Toplama ve nakil merkezlerinin karnesi, iller arası akış'],
    ['/kt/mih/arsiv', 'Koordinasyon · Mihmandarlık arşivi', 'Tamamlanan ve kapanan iş emirleri'],
    ['/kt/es/kontrol', 'Koordinasyon · Eşleşme veri kontrolü', 'Eksik, tutarsız ya da çift eşleşme kayıtları'], ['/kt/es/kriter', 'Koordinasyon · TÜRKÖK Bağışçı Kabul ve Ret Kriterleri', 'Yüklenen belgede arama: hastalık, ilaç ya da durum; ilgili bölüm sayfasıyla'], ['/kt/mih/kontrol', 'Koordinasyon · Mihmandarlık veri kontrolü', 'Eksik, tutarsız ya da çift iş emirleri'],
    ['/kt/mali/sap', 'Koordinasyon · Mali İşler, SAP’den aktarma', 'SAP gider listesi, yeni kayıtlar, Power BI dosyası, muhasebe denetimi'],
    ['/kt/mali', 'Koordinasyon · Mali İşler çalışma masası', 'Aylık gider, bütçe ve gelir, bağışçı giderleri, kontrol'],
    ['/kt/mali/ay', 'Koordinasyon · Aylık gider', 'Ay seçilir: fonksiyon, bölge ve kalem dağılımı; ay özeti'], ['/kt/mali/butce', 'Koordinasyon · Bütçe ve gelir', 'Yıl bütçesi, harcanan, kalan, tahsilat ve tüp'],
    ['/kt/mali/bagisci', 'Koordinasyon · Bağışçı giderleri', 'Bağışçı başına gider, konaklama, refakatçi'], ['/kt/mali/kontrol', 'Koordinasyon · Gider kontrolü', 'Eksik, tanınmayan, olası mükerrer satırlar'],
    ['/kt/mali/kayitlar', 'Koordinasyon · Mali İşler kayıtları', 'Türkiye gider tablosu: kayıt listesi, Excel’e yazma'],
    ['/kt/arsiv', 'Koordinasyon · Donör Kayıt ve Arşiv', 'Donör ve hasta kartları, donör kayıtları, arşiv'], ['/kt/arsiv/donorler', 'Koordinasyon · Donör kartları', 'Her bağışçı bir kez: eşleşmeleri, süreçleri, giderleri tek kartta'],
    ['/kt/arsiv/hastalar', 'Koordinasyon · Hasta kartları', 'Hasta kodundan: bağışçıları, eşleşmeleri, süreçleri'],
    ['/gm/kaynak', 'Türkiye · Veri kaynağı', 'Ana kaynak dosyası, eksiksizlik denetimi, veri uyarıları, kaynaktaki sayfalar'],
    ['/gm/kaynak/pg', 'Türkiye · PostgreSQL', 'Veritabanı: kurulum paketi, bağlantı, kur ve yükle, veritabanından al, denetim, veritabanını güncelle, bölge kullanıcıları, T.C. Kimlik No yükle'],
    ['/gm/kurulum', 'Türkiye · Veri akışı', 'Bölge kurulum paketleri, bölge bildirimi, veritabanındaki bildirimler, mutabakat, bölgeye giriş'],
    ['/gm', 'Türkiye Geneli', 'Genel Müdürlük Excel dosyalarından: yönetici özeti'], ['/gm/bolgeler', 'Türkiye · Bölgeler', '18 bölgenin haritası, bölge karnesi ve sıralama'],
    ['/gm/profil', 'Türkiye · Donör Profili', 'Cinsiyet, yaş, öğrenim, kan bağışı, il; numune, nakil ve vazgeçme oranları'], ['/gm/profil/kirilim', 'Türkiye · Donör Profili › Kırılımlar', 'Gruplara göre oranlar'],
    ['/gm/profil/egilim', 'Türkiye · Donör Profili › Eğilimler', 'Yıllara göre dönüşüm (konversiyon), vazgeçme, inaktivasyon'], ['/gm/profil/neden', 'Türkiye · Donör Profili › Nedenler', 'Vazgeçme ve inaktivasyon nedenleri'],
    ['/gm/profil/tablo', 'Türkiye · Donör Profili › Tablolar', 'Excel’deki Eşleşme, Vazgeçme, Sistem İnak. ve BEKLEYENLER sayfaları'],
    ['/gm/eslesme', 'Türkiye · Eşleşme', 'Talep, numune, DTL teslimi, son durum'], ['/gm/surec', 'Türkiye · Mihmandarlık', 'Sağlık kontrolü, toplama, ürün taşıma'],
    ['/gm/eslesme/sure', 'Türkiye · Eşleşme › Süreler', 'Talepten numuneye, numuneden DTL’ye gün; yıl ve ay seçilir'], ['/gm/eslesme/bolge', 'Türkiye · Eşleşme › Bölgeler', 'Bölge karnesi, bölge ve ay tablosu'],
    ['/gm/eslesme/neden', 'Türkiye · Eşleşme › Kapanma nedenleri', 'Vazgeçme, iptal, inaktivasyon nedenleri; kalıcı ve geçici red'], ['/gm/eslesme/bekleyen', 'Türkiye · Eşleşme › Bekleyenler', 'Bekleme süresine ve bölgeye göre bekleyenler'],
    ['/gm/surec/saglik', 'Türkiye · Mihmandarlık › Sağlık kontrolü', 'SK sonuçları, uygunluk, erteleme ve iptal'], ['/gm/surec/tasima', 'Türkiye · Mihmandarlık › Ürün taşıma', 'Taşıma sayıları, vasıta, kurye'],
    ['/gm/mali/butce', 'Türkiye · Mali işler › Bütçe', 'Bütçe ve harcanan, aylara göre'], ['/gm/mali/kalem', 'Türkiye · Mali işler › Kalemler', 'Gider kalemleri, yıl ve ay seçilir'],
    ['/gm/mali', 'Türkiye · Mali işler', 'Gider, bütçe, birim maliyetler'], ['/gm/uyari', 'Türkiye · Uyarılar', 'Bekleyen numuneler, tarihi geçmiş süreçler'],
    ['/gm/veri', 'Türkiye · Veri', 'Genel Müdürlük Excel dosyaları, mutabakat'],
    ['/turkiye', 'Bölge paketleri', 'Bölge uygulamalarından gelen paketler: özet'], ['/turkiye/merkezler', 'Merkez karşılaştırması', 'Merkezler yan yana'],
    ['/turkiye/eslesme', 'Türkiye · Eşleşme', 'Donör süreci ve tipi, merkezlere göre'], ['/turkiye/mali', 'Türkiye · Mali ve Mesai', 'Harcama, yemek kartı, fazla mesai'],
    ['/turkiye/veri', 'Türkiye · Veri ve Power BI', 'Ortak klasör, merkez paketleri, Power BI dosyası']];
  window.addEventListener('dt-rol', function () { location.reload(); });

  // arama ve yol için düz liste (sonunda kapalı sayfalar çıkarılır)
  var DUZ = [{ yol: '/', ad: HIZLI ? HIZLI[0][2] : 'Ana Sayfa', yer: '', alt: HIZLI ? 'Rolün ana sayfası' : 'Bölümler ve günün özeti' }, { yol: '/ayarlar', ad: 'Ayarlar', yer: '', alt: 'Yedek, Excel, WhatsApp, hatırlatmalar' }];
  if (HIZLI && ROL !== 'genel') DUZ.push({ yol: '/bolumler', ad: 'Bölümler', yer: '', alt: 'Bütün bölümler ve sayfalar' });
  TURKIYE.forEach(function (t) { DUZ.push({ yol: t[0], ad: t[1], yer: 'Türkiye geneli', alt: t[2] }); });
  if (nav.mesaj && nav.mesaj()) DUZ.push({ yol: '/mesaj', ad: 'Mesajlar', yer: '', alt: 'Bölge ve Koordinasyon yazışmaları' }, { yol: '/mesaj/yeni', ad: 'Yeni mesaj', yer: 'Mesajlar', alt: 'Koordinasyon’a, bölgeye ya da birim içine' }, { yol: '/mesaj/ist', ad: 'Yanıt süreleri', yer: 'Mesajlar', alt: 'Açık, geciken, zamanında yanıtlanan yazışmalar' });
  DUZ.push({ yol: '/ayarlar/merkez', ad: 'Merkez', yer: 'Ayarlar', alt: 'Bölge kan merkezi, merkez ili, bağlı KBM’ler' });
  // Ayarlar’ın bölüm sayfaları (1.0.100): aramada adlarıyla bulunur
  [['/ayarlar/veri', 'Excel aktarma', 'Excel’den al: donör kayıt, eşleşme, harcama, yemek kartı, mesai; Excel’e ver'],
    ['/ayarlar/veritabani', 'Merkez veritabanı', 'Bölge: veritabanına bağlan, bölge verisini al (T.C. Kimlik No ile), bildirimi gönder, telefon için paket'],
    ['/ayarlar/yedek', 'Yedek ve geri yükleme', 'Yedek al, yedekten yükle, önceki veriye dön, verileri sil'],
    ['/ayarlar/tablo', 'WhatsApp tablosu', 'Güncel Excel tablosu, günlük hatırlatma, Excel şablonu'],
    ['/ayarlar/powerbi', 'Power BI', 'Veri dosyası, OneDrive / SharePoint klasörü'],
    ['/ayarlar/sifre', 'Rol şifresi', 'Personel görünümünün şifresi ve kurtarma kodu'],
    ['/ayarlar/listeler', 'Listeler', 'Personel, hastaneler, resmi tatiller, programdaki yazılışlar'],
    ['/ayarlar/kalite', 'Kalite ve doğrulama', 'Kullanıcı adı, veri denetimi, değişiklik kaydı, öz-test'],
    ['/ayarlar/nasil', 'Nasıl çalışır?', 'Aşı, son izlem ve görevlerin kuralları']].forEach(function (a) { DUZ.push({ yol: a[0], ad: a[1], yer: 'Ayarlar', alt: a[2] }); });
  B.forEach(function (b) {
    if (b.giris) DUZ.push({ yol: b.giris.yol, ad: b.ad, yer: 'Genel bakış', alt: b.giris.alt, b: b });
    (b.gruplar || []).forEach(function (g) {
      if (g.yol) DUZ.push({ yol: g.yol, ad: basHarf(g.ad), yer: b.ad, alt: g.alt || 'Grup sayfaları', b: b, g: g });
      g.sayfalar.forEach(function (p) { DUZ.push({ yol: p.yol, ad: p.ad, yer: b.ad + ' › ' + basHarf(g.ad), alt: p.alt, b: b, g: g }); });
    });
    (b.sayfalar || []).forEach(function (p) { DUZ.push({ yol: p.yol, ad: p.ad, yer: b.ad, alt: p.alt, b: b }); });
  });
  // sekmeli sayfaların sekmeleri de aranabilsin: "Aşı" → Aşama Takibi › Aşı
  (nav.BIRLESIK || []).forEach(function (bb) {
    var bo = null;
    B.forEach(function (b) { (b.gruplar || []).forEach(function (g) { if (g.k === bb.grup) bo = { b: b, g: g }; }); });
    if (!bo) B.forEach(function (b) { if (b.k === bb.grup) bo = { b: b, g: null }; });   // grubu olmayan bölüm (Donör Kayıt ve Arşiv)
    bb.sayfalar.forEach(function (s) {
      DUZ.push({ yol: s[0], ad: bb.ad + ' › ' + s[1], yer: bo ? bo.b.ad + (bo.g ? ' › ' + basHarf(bo.g.ad) : '') : '', alt: bb.alt, b: bo && bo.b, g: bo && bo.g, sekme: 1 });
    });
  });
  if (ROL === 'personel') DUZ.push({ yol: '/gorevlerim', ad: 'Görevlerim', yer: '', alt: 'Size atanan işler ve görevler: önümüzdeki iki hafta' });
  DUZ = DUZ.filter(function (d) { return ACIK(d.yol); });

  /* ---------------- sol menü ---------------- */
  function baglanti(p, ek) {
    return '<a class="dt-oge dt-sayfa' + (ek || '') + '" href="#' + h(p.yol) + '" data-yol="' + h(p.yol) + '" title="' + h(p.alt || '') + '"><span>' + h(p.ad) + '</span></a>';
  }
  function menuHtml() {
    var ust = HIZLI ? HIZLI.filter(function (t) { return t[0] !== 'bolumler'; }) : [['home', '/', 'Ana Sayfa', I.home]];
    // Koordinasyon rollerinde hızlı liste uygulamadan gelir: Ana Sayfa, birimlerin Türkiye tabloları (/kt/…), İstatistik ve 18 Bölge
    // Türkiye Geneli sol menüde yok (1.0.101, kullanıcının isteği); Ctrl+K aramasından açılır. Genel Müdürlük’ün menüsü zaten Türkiye geneli
    if (ROL === 'genel') ust = ust.concat([['profil', '/gm/profil', 'Donör Profili', I.users], ['uyari', '/gm/uyari', 'Uyarılar', I.warn], ['veri', '/gm/veri', 'Veri', I.down], ['paket', '/turkiye', 'Bölge paketleri', I.grid]]);
    var o = ust.map(function (t) {
      return '<a class="dt-oge dt-ust" href="#' + h(t[1]) + '" data-yol="' + h(t[1]) + '" title="' + h(t[2]) + '">' + mine(t[3] || '') + '<span>' + h(t[2]) + '</span></a>';
    }).join('') + (nav.mesaj && nav.mesaj() ? '<a class="dt-oge dt-ust dt-mesaj" href="#/mesaj" data-yol="/mesaj" title="Mesajlar">' + (nav.mesajDolu && nav.mesajDolu() || nav.mesaj()) + '<span>Mesajlar</span><b class="msjn" data-msjn hidden></b></a>' : '') + '<div class="dt-cizgi"></div>' + (HIZLI && B.length ? '<div class="dt-etiket">' + (ROL === 'personel' ? 'Bölümlerim' : 'Bütün bölümler') + '</div>' : '');
    B.forEach(function (b) {
      o += '<div class="dt-bolum" data-b="' + b.k + '" style="--bc:' + b.renk + '">' +
        '<button class="dt-oge dt-ust dt-bb" data-ac="' + b.k + '" title="' + h(b.ad) + '">' + mine(b.ikon) + '<span>' + h(b.ad) + '</span><i class="dt-ok"></i></button><div class="dt-ic">';
      if (b.giris) o += baglanti(b.giris, ' dt-giris');
      (b.gruplar || []).forEach(function (g) {
        o += '<div class="dt-grup" style="--gc:' + g.renk + '">' +
          (g.yol ? '<a class="dt-gb" href="#' + h(g.yol) + '" data-yol="' + h(g.yol) + '"><i></i>' + h(basHarf(g.ad)) + '</a>' : '<div class="dt-gb"><i></i>' + h(basHarf(g.ad)) + '</div>') +
          g.sayfalar.map(function (p) { return baglanti(p); }).join('') + '</div>';
      });
      (b.sayfalar || []).forEach(function (p) { o += baglanti(p); });
      o += '</div></div>';
    });
    return o;
  }
  var surum = '';
  try { surum = window.AndroidBridge && AndroidBridge.appVersion ? String(AndroidBridge.appVersion()).replace(' · bilgisayar', '') : ''; } catch (e) { /* yok */ }
  var yan = doc.createElement('aside');
  yan.id = 'dt-yan';
  yan.innerHTML =
    '<div class="dt-logo"><span class="dt-amblem"><img src="img/kizilay-logo.webp" alt="Türk Kızılay" width="960" height="1080"><img class="dt-hilal" src="img/hilal.webp" alt="Türk Kızılay" width="780" height="912"></span><span class="dt-marka"><b>Donör Takip</b><small>' + h(ROL === 'genel' ? 'Genel Müdürlük · Türkiye geneli' : /^(koordinasyon$|koor-)/.test(ROL) ? ({ 'koor-es': 'Koordinasyon · Eşleşme', 'koor-mih': 'Koordinasyon · Mihmandarlık', 'koor-mali': 'Koordinasyon · Mali İşler' }[ROL] || 'Koordinasyon Birimi · 18 bölge') : MERKEZ ? MERKEZ.kod + ' ' + MERKEZ.birim : 'Kök Hücre Birimi') + '</small></span>' +
      '<button class="dt-daralt" title="Menüyü daralt / genişlet">' + (I.left || '‹') + '</button></div>' +
    '<label class="dt-ara">' + (I.search || '') + '<input id="dt-ara" type="search" placeholder="Sayfa ara" autocomplete="off" spellcheck="false"><kbd>Ctrl K</kbd></label>' +
    '<div class="dt-sonuc" hidden></div>' +
    '<nav class="dt-menu">' + menuHtml() + '</nav>' +
    '<div class="dt-alt"><a class="dt-oge dt-ust" href="#/ayarlar" data-yol="/ayarlar" title="Ayarlar">' + mine(I.gear || '') + '<span>Ayarlar</span></a>' +
      '<div class="dt-surum">' + h(surum ? 'Sürüm ' + surum : '') + '</div></div>';
  doc.body.insertBefore(yan, doc.body.firstChild);
  var menu = yan.querySelector('.dt-menu'), linkler = Array.prototype.slice.call(yan.querySelectorAll('a[data-yol]'));
  // merkez Ayarlar › Merkez'den değişince logonun altındaki ad da değişir
  window.addEventListener('hashchange', function () {
    var m = nav.merkez ? nav.merkez() : null, el = yan.querySelector('.dt-marka small');
    if (el && ROL !== 'genel' && !/^(koordinasyon$|koor-)/.test(ROL)) el.textContent = m ? m.kod + ' ' + m.birim : 'Kök Hücre Birimi';
  });

  // daraltma (yalnız simgeler)
  function darAyarla(on) { kok.classList.toggle('dt-dar', on); depo.koy('dar', on ? '1' : ''); }
  darAyarla(depo.al('dar') === '1');
  yan.querySelector('.dt-daralt').addEventListener('click', function () { darAyarla(!kok.classList.contains('dt-dar')); });

  // bölüm aç / kapat (bir seferde biri açık)
  var elleAcik = null;
  function bolumAc(el, ac) {
    yan.querySelectorAll('.dt-bolum').forEach(function (d) { d.classList.toggle('acik', ac && d === el); });
  }
  menu.addEventListener('click', function (e) {
    var bb = e.target.closest('.dt-bb');
    if (!bb) return;
    var bol = bb.parentNode;
    if (kok.classList.contains('dt-dar')) {           // dar menüde bölüme git
      var b = B.filter(function (x) { return x.k === bol.dataset.b; })[0];
      var hedef = b && (b.giris ? b.giris.yol : (b.sayfalar[0] || (b.gruplar[0] && b.gruplar[0].sayfalar[0]) || {}).yol);
      if (hedef) location.hash = hedef;
      return;
    }
    var ac = !bol.classList.contains('acik');
    elleAcik = ac ? bol : null;
    bolumAc(bol, ac);
  });

  /* ---------------- üst çubuk: yol, başlık, tarih ---------------- */
  var tb = doc.querySelector('#top .tb'), baslik = doc.getElementById('title'), eylem = doc.getElementById('topActions');
  var kutu = doc.createElement('div');
  kutu.className = 'dt-baslik';
  var yolEl = doc.createElement('div');
  yolEl.id = 'dt-yol';
  tb.insertBefore(kutu, baslik);
  kutu.appendChild(yolEl);
  kutu.appendChild(baslik);
  var tarih = doc.createElement('div');
  tarih.id = 'dt-tarih';
  tb.insertBefore(tarih, eylem);
  function tarihYaz() {
    try { tarih.textContent = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' }).format(new Date()); } catch (e) { tarih.textContent = ''; }
  }
  tarihYaz();
  setInterval(tarihYaz, 60000);

  /* ---------------- seçili sayfa ---------------- */
  function simdikiYol() {
    var y = (location.hash || '#/').slice(1).split('?')[0] || '/';
    if (y.length > 1 && y.charAt(y.length - 1) === '/') y = y.slice(0, -1);
    return y;
  }
  function eslesen(y) {
    if (/^\/donor(\/|$)/.test(y)) y = '/donorler';
    else if (/^\/kart(\/|$)/.test(y)) y = '/kartlar';
    else if (y === '/plan') y = '/plan/takvim';
    else if (y === '/takip') y = '/takip/saglik';
    // sekmeli sayfanın sekmesi: menüde başlığı seçili olur (Aşama Takibi › Aşı → Aşama Takibi)
    var hb = nav.baslikYolu ? nav.baslikYolu(y) : null;
    if (hb) y = hb;
    var en = null, uz = -1;
    linkler.forEach(function (a) {
      var l = a.dataset.yol;
      if (l === y) { if (uz < 1e9) { en = a; uz = 1e9; } } else if (uz < 1e9 && l !== '/' && y.indexOf(l + '/') === 0 && l.length > uz) { en = a; uz = l.length; }
    });
    return en;
  }
  function guncelle() {
    var y = simdikiYol(), a = eslesen(y);
    linkler.forEach(function (l) { l.classList.toggle('on', l === a); });
    var bol = a ? a.closest('.dt-bolum') : null;
    yan.querySelectorAll('.dt-bolum').forEach(function (d) { d.classList.toggle('akt', d === bol); });
    if (bol) { if (elleAcik !== bol) bolumAc(bol, true); elleAcik = null; }
    if (a && a.closest('.dt-menu') && !a.closest('.dt-bolum:not(.acik)')) {
      var r = a.getBoundingClientRect(), m = menu.getBoundingClientRect();
      if (r.top < m.top || r.bottom > m.bottom) a.scrollIntoView({ block: 'nearest' });
    }
    // yol: Bölüm › Grup
    var d = DUZ.filter(function (x) { return a && x.yol === a.dataset.yol; })[0], parca = [];
    if (d && d.b) {
      parca.push(d.b.ad);
      if (d.g && d.yol !== d.g.yol) parca.push(basHarf(d.g.ad));
    }
    var bas = katla(baslik.textContent);
    while (parca.length && katla(parca[parca.length - 1]) === bas) parca.pop();
    yolEl.innerHTML = parca.map(function (p, i) { return (i ? '<i>›</i>' : '') + '<span>' + h(p) + '</span>'; }).join('');
    yolEl.hidden = !parca.length;
    kok.style.setProperty('--dt-bc', d && d.b ? d.b.renk : '#17325A');
  }
  function basligiEsitle() { doc.title = (baslik.textContent ? baslik.textContent + ' · ' : '') + 'Donör Takip'; guncelle(); }
  new MutationObserver(basligiEsitle).observe(baslik, { childList: true, characterData: true, subtree: true });
  window.addEventListener('hashchange', guncelle);

  /* ---------------- sayfa arama (Ctrl+K) ---------------- */
  var ara = yan.querySelector('#dt-ara'), sonuc = yan.querySelector('.dt-sonuc'), secili = 0, bulunan = [];
  function aramaYap() {
    var q = katla(ara.value).trim();
    if (!q) { sonuc.hidden = true; sonuc.innerHTML = ''; menu.hidden = false; bulunan = []; return; }
    var kel = q.split(/\s+/);
    bulunan = DUZ.map(function (x) {
      var ad = katla(x.ad), hep = katla(x.ad + ' ' + x.yer + ' ' + x.alt), puan = 0;
      if (!kel.every(function (k) { return hep.indexOf(k) >= 0; })) return null;
      if (ad.indexOf(q) === 0) puan += 30;
      if (kel.every(function (k) { return ad.indexOf(k) >= 0; })) puan += 20;
      if (ad.split(/\s+/).some(function (w) { return w.indexOf(kel[0]) === 0; })) puan += 10;
      return { x: x, p: puan - ad.length / 100 };
    }).filter(Boolean).sort(function (a, b) { return b.p - a.p; }).slice(0, 12).map(function (o) { return o.x; });
    secili = 0;
    sonuc.innerHTML = bulunan.length ? bulunan.map(function (x, i) {
      return '<a class="dt-bul' + (i === 0 ? ' on' : '') + '" href="#' + h(x.yol) + '" data-i="' + i + '"><b>' + h(x.ad) + '</b><span>' + h(x.yer || x.alt) + '</span></a>';
    }).join('') : '<div class="dt-yok">“' + h(ara.value.trim()) + '” ile eşleşen sayfa yok</div>';
    sonuc.hidden = false;
    menu.hidden = true;
  }
  function secimGoster() { sonuc.querySelectorAll('.dt-bul').forEach(function (el, i) { el.classList.toggle('on', i === secili); if (i === secili) el.scrollIntoView({ block: 'nearest' }); }); }
  function aramaBitir() { ara.value = ''; aramaYap(); ara.blur(); }
  ara.addEventListener('input', aramaYap);
  ara.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown' && bulunan.length) { e.preventDefault(); secili = Math.min(bulunan.length - 1, secili + 1); secimGoster(); }
    else if (e.key === 'ArrowUp' && bulunan.length) { e.preventDefault(); secili = Math.max(0, secili - 1); secimGoster(); }
    else if (e.key === 'Enter') { e.preventDefault(); if (bulunan[secili]) { location.hash = bulunan[secili].yol; aramaBitir(); } }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); aramaBitir(); }
  });
  sonuc.addEventListener('click', function (e) { if (e.target.closest('.dt-bul')) setTimeout(aramaBitir, 0); });
  doc.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault();
      if (kok.classList.contains('dt-dar')) darAyarla(false);
      ara.focus();
      ara.select();
    }
  });

  /* ---------------- geniş ekran yerleşimi ----------------
   * Sayfa her çizildiğinde (#view içeriği değişince) birkaç sayfada öğeler bilgisayar düzenine göre gruplanır.
   * Yalnız yer değiştirir; düğmeler ve işlevler aynen kalır.
   */
  var view = doc.getElementById('view');
  function sonraki(el, sec) { var n = el.nextElementSibling; return n && n.matches(sec) ? n : null; }
  function sar(sinif, ogeler) {
    if (!ogeler.length) return null;
    var k = doc.createElement('div');
    k.className = sinif;
    ogeler[0].parentNode.insertBefore(k, ogeler[0]);
    ogeler.forEach(function (o) { k.appendChild(o); });
    return k;
  }
  /*
   * İstatistik sayfaları: başlık + kart(lar) bir blok olur; art arda gelen bloklar iki (çok geniş ekranda üç) sütuna dizilir.
   * Araya düğme, gösterge, tarih seçimi gibi başka bir şey girince dizi biter: sayfadaki sıra hiç değişmez.
   */
  function tarihli(el) { return !!el.querySelector('input[type=date], .chips'); }
  function panoYap(page) {
    var diziler = [], dizi = [], cur = null;
    function bitir() { if (dizi.length) diziler.push(dizi); dizi = []; cur = null; }
    Array.prototype.slice.call(page.children).forEach(function (el) {
      if (el.matches('.sec-title')) { cur = [el]; dizi.push(cur); return; }
      if (cur && el.matches('.card, .note, .rphb, .legend') && !tarihli(el)) { cur.push(el); return; }
      if (el.matches('.card') && !tarihli(el)) { cur = null; dizi.push([el]); return; }
      bitir();
    });
    bitir();
    diziler.forEach(function (bl) {
      if (bl.length < 2) return;
      var kap = doc.createElement('div');
      kap.className = 'dt-pano';
      bl[0][0].parentNode.insertBefore(kap, bl[0][0]);
      bl.forEach(function (g) {
        var b = doc.createElement('section');
        b.className = 'dt-blok';
        g.forEach(function (o) { b.appendChild(o); });
        var tablo = b.querySelector('table');
        var sutun = tablo ? Math.max.apply(null, Array.prototype.map.call(tablo.rows, function (r) { return r.cells.length; }).concat([0])) : 0;
        if (sutun > 5 || b.querySelector('.cal, table.tsticky') || b.querySelectorAll('.card').length > 2) b.classList.add('dt-genis');
        kap.appendChild(b);
      });
    });
  }
  // Donör Kayıt listesi tablo gibi: sütun başlıkları (arama yapılınca liste yeniden çizilir)
  function listeBaslik() {
    var liste = doc.querySelector('#dlist > .card.list');
    if (!liste || liste.querySelector(':scope > .dt-liste-bas') || !liste.querySelector(':scope > a.item')) return;
    var bas = doc.createElement('div');
    bas.className = 'dt-liste-bas';
    bas.innerHTML = '<span>Donör</span><span>Hasta kodu · Hastane · Yöntem</span><span>Sağlık kontrolü · Aşı · Toplama · Personel</span><span>Durum</span>';
    liste.insertBefore(bas, liste.firstChild);
  }
  function duzenle() {
    var y = simdikiYol(), page = view.querySelector(':scope > .page');
    kok.dataset.dtYol = y;
    if (!page) return;
    if (y === '/mihmandarlik' || (y === '/' && ROL === 'personel')) {
      var act = page.querySelector(':scope > .actions'), btns = act && sonraki(act, '.btns');
      if (act) sar('dt-eylem', btns ? [act, btns] : [act]);
      var sol = [], sag = [];
      page.querySelectorAll(':scope > .sec-title').forEach(function (t, i) {
        var kart = sonraki(t, '.card');
        (i === 0 ? sol : sag).push(t);
        if (kart) (i === 0 ? sol : sag).push(kart);
      });
      if (sol.length && sag.length) {
        var iki = sar('dt-iki', sol.concat(sag));
        sar('dt-sutun', sol);
        sar('dt-sutun', sag);
        return iki;
      }
      if (sol.length) sar('dt-sutun dt-tek', sol);
      return;
    }
    if (y === '/donorler') { listeBaslik(); return; }
    if (/^\/donor\/[^/]+$/.test(y) && y !== '/donor/yeni') {
      // donör sayfası: süreç ve görevler solda, bilgiler ve harcama sağda
      var cocuk = Array.prototype.slice.call(page.children), bol2 = -1;
      cocuk.forEach(function (el, i) { if (bol2 < 0 && el.matches('.sec-title') && /^bilgiler$/i.test(el.textContent.trim())) bol2 = i; });
      if (bol2 > 0) {
        var solK = cocuk.slice(0, bol2), sagK = cocuk.slice(bol2);
        sar('dt-donor', solK.concat(sagK));
        sar('dt-sutun', solK);
        sar('dt-sutun', sagK);
      }
      return;
    }
    if (/^\/mesai\/gun(\/|$)/.test(y)) {
      // günlük mesai girişi: personel kartları yan yana
      var kartlar = Array.prototype.slice.call(page.querySelectorAll(':scope > .mskart'));
      if (kartlar.length > 1) sar('dt-ms', kartlar);
      return;
    }
    if (y === '/plan/hplan') {
      // haftalık plan defteri: günler yan yana
      var gunler = Array.prototype.slice.call(page.querySelectorAll(':scope > .nb'));
      if (gunler.length > 1) sar('dt-nb', gunler);
      return;
    }
    if (y === '/plan/takvim' || y === '/plan') {
      // takvim solda, seçili günün görevleri sağda
      var cal = page.querySelector(':scope > .cal');
      if (!cal) return;
      var once = [], son = [], gec = false, n;
      for (n = page.firstElementChild; n; n = n.nextElementSibling) {
        if (n.matches('.seg')) continue;
        if (!gec) { once.push(n); if (n === cal) { var lg = sonraki(cal, '.legend'); if (lg) { once.push(lg); n = lg; } gec = true; } } else son.push(n);
      }
      if (son.length) { var t2 = sar('dt-takvim', once.concat(son)); sar('dt-takvim-sol', once); sar('dt-takvim-sag', son); return t2; }
      return;
    }
    // istatistik / dashboard sayfaları: başlıklı kartlar iki sütunda; geniş tablolar tam genişlikte
    if (/^\/(dashboard|dash\/|harcama$|es\/(dashboard|yillik|bolge|tur|bekleyenler|numune|vazgecme|devirvaz|personel)|gunici\/istatistik)/.test(y)) {
      panoYap(page);
    }
  }
  var cizim = false;
  new MutationObserver(function (ml) {
    if (cizim) return;
    var sayfa = false, liste = false;
    ml.forEach(function (m) { if (m.target === view) sayfa = true; else if (m.target.id === 'dlist') liste = true; });
    if (!sayfa && !liste) return;
    cizim = true;
    try { if (sayfa) duzenle(); else listeBaslik(); } catch (e) { if (window.console) console.warn('Bilgisayar düzeni:', e); }
    cizim = false;
  }).observe(view, { childList: true, subtree: true });

  // ilk çizim
  guncelle();
  basligiEsitle();
  try { duzenle(); } catch (e) { /* geç */ }
})();
