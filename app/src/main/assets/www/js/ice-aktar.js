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
      yeni.forEach(function (d, i) {
        if (es[i]) return;
        var k = anah(d); if (!k || !dizin[k]) return;
        var c = dizin[k].filter(function (o) { return !kul[o.id] && (!kos || kos(o, d)); });
        if (c.length > 1) { var b = c.filter(function (o) { return o.sk === d.sk && o.top === d.top; }); if (b.length) c = b; }
        var o = c[0]; if (!o) return;
        kul[o.id] = 1; es[i] = 1; cift.push([o, d]);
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
  IA.fark = function (eski, yeni) {
    var e = IA.esle(eski, yeni), R = { yeni: e.yeniler, cikan: e.cikanlar, degisen: [], ayni: 0, bosalan: 0, alanSay: {}, bosAlanSay: {} };
    e.cift.forEach(function (p) {
      var o = p[0], d = p[1], f = [];
      IA.ALANLAR.forEach(function (a) {
        var x = IA.deger(a, o[a[0]]), y = IA.deger(a, d[a[0]]);
        if (x === y) return;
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
  IA.onayGerekce = function (R, b, eski) {
    var g = [];
    if (R.cikan.length) g.push(R.cikan.length + ' donör kaydı dosyada yok; içe aktarılırsa cihazdan çıkar');
    if (R.bosalan) g.push(R.bosalan + ' dolu alan boşalacak');
    if (b && b.eksikDiger && b.eksikDiger.length) g.push(b.eksikDiger.length + ' sütun dosyada yok: ' + b.eksikDiger.map(IA.baslikAdi).join(', '));
    if (eski && eski.tur === 'eski') g.push('Dosya, en son yüklenen dosyadan önce kaydedilmiş');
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
