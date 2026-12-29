/* Donör Takip – Excel içe aktarma kapısı ve yedek bütünlük özeti (IA, 1.0.102).
 * Amaç: yeni Donör Kayıt tablosu yüklendiğinde cihazdaki doğru veri fark edilmeden bozulmasın; web’e geçişte veri bir alanı bile
 * değişmeden taşınsın ve taşındığı kanıtlansın. Kurallar (BT devir belgesinde de yazılıdır):
 *  1. Başlık: 'HASTA KODU' başlık satırı bulunamazsa ya da zorunlu sütunlardan biri yoksa dosya reddedilir (sıraya göre tahmin yok).
 *     Zorunlu olmayan tanınan bir sütun yoksa o alandaki dolu değerler boşalacağı için ayrı onay ister.
 *  2. Fark: gelen kayıtlar cihazdakilerle eşleştirilir (hasta kodu + donör no › donör no › ad soyad; birden çok aday varsa
 *     sağlık kontrolü ve toplama tarihi) → yeni / değişen (alan alan, eski → yeni) / aynı / çıkacak; dolu iken boşalacak alan sayısı.
 *  3. Eski dosya: dosyanın Excel’de kaydedilme zamanı son yüklenen dosyanınkinden eskiyse ya da dosya son yüklenenin aynısıysa uyarı.
 *  4. Ayrı onay: çıkacak kayıt, boşalacak alan, eksik sütun ya da eski dosya varsa onay kutusu işaretlenmeden içe aktarılmaz.
 *  5. Kayıt: her yükleme dosya adı, SHA-256 özeti ve sayılarla Değişiklik Kaydı’na yazılır.
 *  6. Yedek bütünlük özeti: yedekteki her veri kümesinin kayıt sayısı ve SHA-256 özeti (JSON.stringify, UTF-8); geri yüklemede
 *     tutmayan, eksik ya da fazla küme varsa dosya reddedilir. Doğrulama aracı: araclar/yedek-dogrula.js
 * Saf işlevler; arayüz app.js’tedir. Testler: tests/ice-aktar.test.js (uydurma veri).
 */
(function (root) {
  'use strict';
  var DT = root.DT, IA = {};
  var S = function (v) { return v == null ? '' : String(v); };
  var tr = function (s) { return DT.xtrim(S(s)); };

  IA.SEMA = 'donortakip-yedek/1';
  // zorunlu sütunlar (yoksa dosya reddedilir) ve bilinen ama okunmayan sütunlar xlsx-io.js’tedir: XLSXIO.ZORUNLU, XLSXIO.YOKSAY
  // karşılaştırılan alanlar: [donör alanı, görünen ad, tür (t: tarih, b: evet/hayır), Excel başlık anahtarı]
  IA.ALANLAR = [['hk', 'Hasta kodu', '', 'hk'], ['dno', 'Donör no', '', 'dno'], ['ad', 'Ad soyad', '', 'ad'], ['tel', 'Telefon', '', 'tel'],
    ['ikamet', 'İkamet', '', 'ikamet'], ['sk', 'Sağlık kontrolü', 't', 'sk'], ['yontem', 'Yöntem', '', 'yontem'], ['hastane', 'Hastane', '', 'hastane'],
    ['aciklama', 'Açıklama', '', 'aciklama'], ['asiManual', 'Aşı başlama (elle)', 't', 'asi'], ['top', 'Toplama', 't', 'top'],
    ['bolge', 'Nakil merkezi bölge', '', 'bolge'], ['personel', 'İlgilenen personel', '', 'personel'], ['sonIzlemManual', 'Son izlem (elle)', 't', 'sonIzlem'],
    ['ulasim', 'Ulaşım', '', 'ulasim'], ['konaklama', 'Konaklama', '', 'konaklama'], ['tasiyan', 'Taşıyan personel', '', 'tasiyan'],
    ['idm', 'IDM', 'b', 'idm'], ['idmBas', 'IDM başlangıç', 't', 'idmBas'], ['idmBit', 'IDM bitiş', 't', 'idmBit']];

  /* ---- 1. başlık ---- */
  // anahtar → Excel başlığı (XLSXIO.HEADERS’ın tersi)
  IA.baslikAdi = function (k) {
    var H = root.XLSXIO && root.XLSXIO.HEADERS || {}, b = Object.keys(H).filter(function (x) { return H[x] === k; })[0];
    return b || k;
  };
  // bulunan: başlık satırında tanınan anahtarlar; tum: satırdaki bütün başlık metinleri (büyük harfe çevrilmiş)
  IA.baslikDenetle = function (bulunan, tum) {
    var X = root.XLSXIO || {}, H = X.HEADERS || {}, Z = X.ZORUNLU || [], Y = X.YOKSAY || {}, var_ = {};
    (bulunan || []).forEach(function (k) { var_[k] = 1; });
    var tumAnahtar = []; Object.keys(H).forEach(function (b) { if (tumAnahtar.indexOf(H[b]) < 0) tumAnahtar.push(H[b]); });
    var eksik = tumAnahtar.filter(function (k) { return !var_[k]; });
    return {
      eksikZorunlu: eksik.filter(function (k) { return Z.indexOf(k) >= 0; }),
      eksikDiger: eksik.filter(function (k) { return Z.indexOf(k) < 0; }),
      taninmayan: (tum || []).filter(function (b) { return b && !H[b] && !Y[b]; })
    };
  };

  /* ---- 2. eşleştirme ve fark ---- */
  var adAnahtar = function (s) { return DT.fold(S(s)).replace(/[^a-z0-9çğıöşüâîû]+/g, ''); };
  // bire bir eşleştirme; önce güçlü anahtar bütün kayıtlarda denenir, sonra zayıfı (zayıf eşleşme güçlü olanın adayını kapmasın)
  IA.esle = function (eski, yeni) {
    eski = eski || []; yeni = yeni || [];
    var kul = {}, es = {}, cift = [], fk = function (v) { return DT.fold(tr(v)); };
    // adımlar: [eski kaydın anahtarı, yeni kaydın anahtarı, ek koşul]; anahtarı boş olan kayıt o adımda eşleşmez
    var adimlar = [
      [function (o) { return fk(o.hk) && fk(o.dno) ? fk(o.hk) + '|' + fk(o.dno) : ''; }, null],
      [function (o) { return fk(o.hk); }, function (o, d) { return !fk(d.dno) || !fk(o.dno); }],
      // kalanlarda donör no tek başına, sonra ad soyad (içe aktarmadaki yeniden bağlama ile aynı sıra: HR.relink); değişen hasta kodu
      // ya da donör no farkta alan olarak görünür
      [function (o) { return fk(o.dno); }, null],
      [function (o) { return adAnahtar(o.ad); }, null]
    ];
    adimlar.forEach(function (ad) {
      var anah = ad[0], kos = ad[1], dizin = {};
      eski.forEach(function (o) { if (kul[o.id]) return; var k = anah(o); if (k) (dizin[k] = dizin[k] || []).push(o); });
      // aynı donörün birden çok süreci (2. toplama, DLİ …) varsa dosyadaki sıraya değil tarihe bakılır (1.0.128)
      var grup = {}, sira = new Map();
      yeni.forEach(function (d, i) { if (es[i]) return; var k = anah(d); if (!k || !dizin[k]) return; sira.set(d, i); (grup[k] = grup[k] || []).push(d); });
      Object.keys(grup).forEach(function (k) {
        root.TPL.eslestir(dizin[k], grup[k], false, kos).forEach(function (c) { kul[c[0].id] = 1; es[sira.get(c[1])] = 1; cift.push(c); });
      });
    });
    return { cift: cift, yeniler: yeni.filter(function (d, i) { return !es[i]; }), cikanlar: eski.filter(function (o) { return !kul[o.id]; }) };
  };
  IA.deger = function (a, v) {
    if (a[2] === 'b') return v ? '1' : '';
    if (v == null || v === '') return '';
    return typeof v === 'number' ? String(v) : tr(v);
  };
  IA.goster = function (a, v) {
    if (a[2] === 'b') return v ? 'var' : '–';
    if (v == null || v === '') return '–';
    if (a[2] === 't' && typeof v === 'number') return DT.fmt(v);
    return tr(v);
  };
  function asiDliAyni(o, d) { return [o, d].every(function (z) { return DT.yontemTur(z.yontem) === 'dli' && (z.asiManual == null || z.asiManual === 'YOK'); }); }
  IA.fark = function (eski, yeni) {
    var e = IA.esle(eski, yeni), R = { yeni: e.yeniler, cikan: e.cikanlar, degisen: [], ayni: 0, bosalan: 0, alanSay: {}, bosAlanSay: {} };
    e.cift.forEach(function (p) {
      var o = p[0], d = p[1], f = [];
      IA.ALANLAR.forEach(function (a) {
        var x = IA.deger(a, o[a[0]]), y = IA.deger(a, d[a[0]]);
        if (x === y) return;
        if (a[0] === 'asiManual' && asiDliAyni(o, d)) return;   // DLİ’de aşı zaten yoktur: “Aşı yok” yazılı olması fark değildir
        var bos = x !== '' && y === '';
        f.push({ k: a[0], ad: a[1], eski: IA.goster(a, o[a[0]]), yeni: IA.goster(a, d[a[0]]), bos: bos });
        R.alanSay[a[0]] = (R.alanSay[a[0]] || 0) + 1;
        if (bos) { R.bosalan++; R.bosAlanSay[a[0]] = (R.bosAlanSay[a[0]] || 0) + 1; }
      });
      if (f.length) R.degisen.push({ o: o, d: d, f: f }); else R.ayni++;
    });
    return R;
  };
  // dosyada aynı hasta kodu + donör no ile birden çok satır
  IA.tekrar = function (yeni) {
    var say = {}, out = [];
    (yeni || []).forEach(function (d) { if (!tr(d.hk) || !tr(d.dno)) return; var k = DT.fold(tr(d.hk)) + '|' + DT.fold(tr(d.dno)); say[k] = (say[k] || 0) + 1; });
    Object.keys(say).forEach(function (k) { if (say[k] > 1) out.push({ anahtar: k, sayi: say[k] }); });
    return out;
  };

  // eski kimlik → yeni kimlik (bire bir; IA.esle ile aynı eşleştirme). Excel’de olmayan bilgiler bu haritayla yeni kayıtlara bağlanır,
  // böylece önizlemede görülen eşleştirme ile uygulanan aynıdır (1.0.103; önceden iki eski kayıt aynı yeni kayda bağlanabiliyordu)
  IA.harita = function (eski, yeni) {
    var m = {}; IA.esle(eski, yeni).cift.forEach(function (p) { m[p[0].id] = p[1].id; }); return m;
  };
  // kimlik anahtarlı nesneyi yeni kimliklere taşır: anahtar 'id' ya da 'id|…'; eşi olmayan eski kaydın girdisi düşer
  IA.anahtarTasi = function (obj, harita) {
    var out = {};
    Object.keys(obj || {}).forEach(function (k) {
      var i = k.indexOf('|'), id = i < 0 ? k : k.slice(0, i), n = harita[id];
      if (n) out[n + (i < 0 ? '' : k.slice(i))] = obj[k];
    });
    return out;
  };

  /* ---- 2b. donör dışı veriler (1.0.103) ----
   * Donör Kayıt dosyası yalnız bazı sayfaları taşıyabilir (ör. uygulamanın Excel’e aktar dosyasında yalnız Donör Kayıt vardır).
   * Kural: dosyada olmayan sayfanın verisi cihazdakinden korunur; hiçbir Excel sayfasında olmayan (yalnız uygulamada tutulan)
   * veri her zaman korunur. Kalan azalmalar önizlemede sayıyla gösterilir ve ayrı onaya bağlanır. */
  IA.KUMELER = [
    ['overrides', 'Personel ataması', ['Haftalık Program', 'Haftalık Plan']],
    ['ekGorevler', 'Ek görev', ['Çalışma Programı']],
    ['ekKons', 'Ek konsültasyon', ['Ek Konsültasyon']],
    ['ajanda', 'Ajanda notu', ['Ajanda']],
    ['gorevKayit', 'Görev kaydı', ['Görev Kayıtları']],
    ['tasimaKayit', 'Taşıma kaydı', ['Taşıma Kayıtları']],
    ['kapanis', 'Haftalık kapanış', ['Haftalık Kapanış', 'Görev Kayıtları']],
    ['lists', 'Listeler', ['Listeler']],
    ['planNotlar', 'Plan notu', []],
    ['veriAlKaydi', 'Veri alma kaydı', []]
  ];
  IA.kumeSay = function (k, v) {
    if (k === 'kapanis') return v && v.kesim != null ? 1 : 0;
    if (k === 'lists') return v && v.personel ? v.personel.length : 0;
    return IA.kumeSayi(v);
  };
  // y (dosyadan okunan durum) üzerinde: dosyada sayfası olmayan kümeler e’den (cihaz) alınır. Dönüş: korunan kümeler
  IA.kumeTasi = function (e, y, sayfalar, harita) {
    var var_ = {}, korunan = [];
    (sayfalar || []).forEach(function (n) { var_[n] = 1; });
    IA.KUMELER.forEach(function (K) {
      var k = K[0], dosyada = K[2].some(function (n) { return var_[n]; });
      if (dosyada || e[k] == null) return;
      var v = JSON.parse(JSON.stringify(e[k]));
      if (k === 'overrides') v = IA.anahtarTasi(v, harita || {});
      y[k] = v;
      korunan.push({ k: k, ad: K[1], sayi: IA.kumeSay(k, v) });
    });
    // ayarlar: cihazdakiler korunur; dosyadan yalnız Dashboard’daki eşik gelir
    var esik = var_['Dashboard'] && y.settings ? y.settings.esik : undefined;
    y.settings = Object.assign({}, e.settings || {}, esik !== undefined ? { esik: esik } : {});
    return korunan;
  };
  // kümelerin cihazdaki ve içe aktarma sonrasındaki sayıları; azalan = sonra < önce
  IA.kumeOzet = function (e, y) {
    return IA.KUMELER.map(function (K) {
      var a = IA.kumeSay(K[0], e[K[0]]), b = IA.kumeSay(K[0], y[K[0]]);
      return { k: K[0], ad: K[0] === 'lists' ? 'Personel listesi' : K[1], once: a, sonra: b, azalan: b < a };
    });
  };

  /* ---- 3. eski dosya ---- */
  // son: { ad, sha, kaydedilme (ISO), zaman (ISO) } – en son içe aktarılan dosya; dosya: { sha, kaydedilme }
  IA.eskiDosya = function (son, dosya) {
    if (!son || !dosya) return null;
    if (son.sha && dosya.sha && son.sha === dosya.sha) return { tur: 'ayni', son: son };
    var a = Date.parse(son.kaydedilme || ''), b = Date.parse(dosya.kaydedilme || '');
    if (a && b && b < a) return { tur: 'eski', son: son };
    return null;
  };
  // Excel’in docProps/core.xml dosyasındaki son kaydedilme zamanı (yazan kişinin adı okunmaz)
  IA.kaydedilme = function (coreXml) {
    var m = /<dcterms:modified[^>]*>([^<]+)<\/dcterms:modified>/.exec(S(coreXml));
    return m && Date.parse(m[1].trim()) ? new Date(Date.parse(m[1].trim())).toISOString() : '';
  };

  /* ---- 4. onay gerekçeleri ---- */
  IA.onayGerekce = function (R, b, eski, kumeler) {
    var g = [];
    if (R.cikan.length) g.push(R.cikan.length + ' donör kaydı dosyada yok; içe aktarılırsa cihazdan çıkar');
    if (R.bosalan) g.push(R.bosalan + ' dolu alan boşalacak');
    if (b && b.eksikDiger && b.eksikDiger.length) g.push(b.eksikDiger.length + ' sütun dosyada yok: ' + b.eksikDiger.map(IA.baslikAdi).join(', '));
    if (eski && eski.tur === 'eski') g.push('Dosya, en son yüklenen dosyadan önce kaydedilmiş');
    (kumeler || []).forEach(function (z) { if (z.azalan) g.push(z.ad + ' ' + z.once + ' → ' + z.sonra + ' (' + (z.once - z.sonra) + ' azalıyor)'); });
    return g;
  };

  /* ---- 6. yedek bütünlük özeti ---- */
  IA.kumeSayi = function (v) { return Array.isArray(v) ? v.length : v && typeof v === 'object' ? Object.keys(v).length : v == null ? 0 : 1; };
  IA.ozet = function (v) { return root.VD.sha256(JSON.stringify(v)); };
  // p: yedek nesnesi (JSON’dan okunmuş hali); meta: { surum, zaman }
  IA.butunluk = function (p, meta) {
    var k = {};
    Object.keys(p).forEach(function (a) { if (a !== '_butunluk') k[a] = { sayi: IA.kumeSayi(p[a]), sha256: IA.ozet(p[a]) }; });
    return { sema: IA.SEMA, algoritma: 'SHA-256 · her kümenin JSON.stringify metni (UTF-8)', uygulama: S(meta && meta.surum), olusturma: S(meta && meta.zaman), kumeler: k };
  };
  // dönüş: { var: false } (özet yok: eski yedek) ya da { var: true, ok, hatalar: [...] }
  IA.dogrula = function (p) {
    var b = p && p._butunluk;
    if (!b) return { var: false, ok: true, hatalar: [] };
    var H = [];
    if (b.sema !== IA.SEMA || !b.kumeler) return { var: true, ok: false, hatalar: ['Bütünlük özeti tanınmadı (' + S(b.sema) + ')'] };
    Object.keys(b.kumeler).forEach(function (k) {
      var x = b.kumeler[k];
      if (!(k in p)) { H.push(k + ': dosyada yok'); return; }
      if (IA.kumeSayi(p[k]) !== x.sayi) H.push(k + ': kayıt sayısı ' + IA.kumeSayi(p[k]) + ', beklenen ' + x.sayi);
      else if (IA.ozet(p[k]) !== x.sha256) H.push(k + ': içerik değişmiş (SHA-256 tutmuyor)');
    });
    Object.keys(p).forEach(function (k) { if (k !== '_butunluk' && !(k in b.kumeler)) H.push(k + ': özette olmayan veri'); });
    return { var: true, ok: !H.length, hatalar: H, kume: Object.keys(b.kumeler).length };
  };
  // yedek metni: önce JSON’a çevrilir, özet JSON’dan okunmuş hal üzerinden hesaplanır (geri yüklemede aynı metin üretilir)
  IA.yedekMetni = function (o, meta) {
    var p = JSON.parse(JSON.stringify(o));
    delete p._butunluk;
    p._butunluk = IA.butunluk(p, meta);
    return JSON.stringify(p);
  };

  root.IA = IA;
  if (typeof module !== 'undefined' && module.exports) module.exports = IA;
})(typeof window !== 'undefined' ? window : globalThis);
