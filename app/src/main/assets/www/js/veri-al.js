/* Donör Takip – Excel'den veri al (VA).
 * Gönderilen her Excel dosyası önce incelenir, sonra kullanıcının onayıyla sisteme işlenir:
 *   1. Dosyanın her sayfası okunur, başlık satırı bulunur, her sütunun türü (tarih, sayı, metin) ve doluluğu çıkarılır.
 *   2. Dosyanın ne olduğu tanınır: Donör Takip çalışma kitabı, Eşleşme tablosu, Personel mesai, MetropolCard yemek kartı,
 *      Donör harcama tablosu (Harcama Detay) ya da herhangi bir harcama listesi (tarih + tutar + kişi ya da harcama türü).
 *   3. Harcama satırları tek tek doğrulanır: tarih, tutar, harcama türü, donör bağlantısı, aykırı tutar, toplam satırı.
 *      Dosyada iki kez geçen ve uygulamada zaten olan satırlar ayrılır (aynı dosya iki kez gönderilirse hiçbir şey iki kez girmez).
 *   4. Kullanıcı önizlemeyi görür, onaylar; yalnız seçilenler eklenir, her satırın kaynağı (dosya, sayfa, satır) yanında saklanır.
 *   5. İçe aktarma kaydı (dosya adı, SHA-256 özeti, eklenen / atlanan / hatalı) saklanır; değişiklik kaydına da yazılır.
 * VA.panel(): süreç ve harcama paneli (Dashboard › Harcama › Süreç ve Harcama) için model.
 * Bu dosya DOM kullanmaz; Node'da da çalışır (tests/veri-al.test.js).
 */
(function (root) {
  'use strict';
  var DT = root.DT, VA = {};
  var S = function (v) { return v == null ? '' : String(v); };
  var fold = DT.fold, xtrim = DT.xtrim;
  // başlık anahtarı: Türkçe harf ve büyük/küçük harf duyarsız; ₺, parantez, nokta gibi işaretler boşluk
  var bk = function (s) { return fold(xtrim(s)).replace(/[^a-z0-9çğıöşüâîû]+/g, ' ').trim(); };
  var adKey = function (s) { return fold(xtrim(s)).replace(/[^a-z0-9çğıöşüâîû]+/g, ''); };
  var up = function (s) { return xtrim(s).replace(/\s+/g, ' ').toLocaleUpperCase('tr-TR'); };
  var r2 = function (v) { return Math.round((+v || 0) * 100) / 100; };

  VA.SURUM = 1;
  VA.TUR = {
    donor: { ad: 'Donör Takip çalışma kitabı', not: 'Donör Kayıt, Listeler, program ve arşiv sayfaları. Alınınca uygulamadaki donör kayıtlarının yerine geçer.' },
    eslesme: { ad: 'Eşleşme tablosu (ANA TABLO)', not: 'Kök hücre eşleşme kayıtları. Alınınca uygulamadaki eşleşme tablosunun yerine geçer.' },
    mesai: { ad: 'Personel mesai tablosu', not: 'Mesai Takip ve Görevlendirme sayfaları. Yeni ve değişen günler önce gösterilir, dosyada olmayan günler korunur.' },
    yemek: { ad: 'Yemek kartı yükleme detayı (MetropolCard)', not: 'Yemek kartı yüklemeleri donöre ve aşamaya bağlanır; uygulamada olan yükleme ikinci kez girmez.' },
    harcamaDetay: { ad: 'Donör harcama tablosu (Harcama Detay)', not: 'Harcama satırları donörlere bağlanır; uygulamada olan satır ikinci kez girmez.' },
    harcama: { ad: 'Harcama listesi', not: 'Tarih ve tutar sütunu olan bir liste. Sütunlar tanındı; satırlar donöre bağlanır, türüne göre kategoriye ayrılır.' },
    bilinmiyor: { ad: 'Tanınmadı', not: 'Bu sayfada uygulamaya alınacak bir tablo bulunamadı. Sütunların içeriği aşağıda.' }
  };

  /* ---------------- sütun adları ---------------- */
  // Harcama listesinde aranan sütunlar: her alanın olası başlıkları (bk() biçiminde karşılaştırılır)
  VA.HARCAMA_SUTUN = {
    tarih: ['tarih', 'harcama tarihi', 'fatura tarihi', 'fiş tarihi', 'fis tarihi', 'ödeme tarihi', 'odeme tarihi', 'işlem tarihi', 'islem tarihi',
      'belge tarihi', 'gider tarihi', 'evrak tarihi', 'masraf tarihi'],
    tutar: ['tutar', 'tutar tl', 'toplam tutar', 'bedel', 'ödenen tutar', 'odenen tutar', 'ödenen', 'fatura tutarı', 'fatura tutari', 'harcama tutarı',
      'harcama tutari', 'ödeme tutarı', 'odeme tutari', 'kdv dahil tutar', 'kdv dahil', 'toplam', 'miktar', 'tutarı', 'masraf', 'gider tutarı'],
    tur: ['detay', 'harcama türü', 'harcama turu', 'gider türü', 'gider turu', 'tür', 'tur', 'harcama kalemi', 'gider kalemi', 'kalem', 'kategori',
      'harcama', 'gider', 'masraf türü', 'ödeme türü', 'odeme turu'],
    aciklama: ['açıklama', 'aciklama', 'not', 'notlar', 'açıklamalar'],
    ad: ['ad soyad', 'adı soyadı', 'adi soyadi', 'ad soyadı', 'bağışçı', 'bagisci', 'bağışçı adı', 'bağışçı standart', 'bağışçı kaynak', 'donör', 'donor',
      'donör adı', 'donör ad soyad', 'bağışçı ad soyad', 'isim', 'isim soyisim', 'adı', 'kişi', 'yolcu', 'misafir'],
    hk: ['hasta kodu', 'hasta kod', 'hasta no'],
    dno: ['donör no', 'donör numarası', 'donor no', 'donor numarasi', 'donör numarasi', 'bağışçı no', 'bagisci no'],
    refakatci: ['refakatçi', 'refakatci', 'refakatçi var mı'],
    gece: ['konaklama gün', 'konaklama gun', 'gece', 'gece sayısı', 'gece sayisi', 'konaklama gece', 'gün sayısı']
  };
  VA.ALAN_AD = { tarih: 'Tarih', tutar: 'Tutar', tur: 'Harcama türü', aciklama: 'Açıklama', ad: 'Ad soyad', hk: 'Hasta kodu', dno: 'Donör no',
    refakatci: 'Refakatçi', gece: 'Konaklama gece' };
  // MetropolCard yükleme detayına özgü başlıklar (yemek kartını harcama listesinden ayırır)
  var YK_OZEL = ['kullanıcı no', 'kullanici no', 'sipariş no', 'siparis no', 'siparisno', 'kart numarası', 'kart numarasi', 'işlem tipi', 'islem tipi',
    'islemtipi', 'fatura tipi', 'faturatipi', 'gsm', 'işlemtarihi', 'islemtarihi', 'yükleme tarihi'].map(bk);
  var BILINEN = {};
  Object.keys(VA.HARCAMA_SUTUN).forEach(function (k) { VA.HARCAMA_SUTUN[k].forEach(function (b) { BILINEN[bk(b)] = 1; }); });
  YK_OZEL.forEach(function (b) { BILINEN[b] = 1; });
  ['hasta kodu', 'donör numarası', 'ad soyad', 'telefon no', 'ikameti', 'sağlık kontrolü tarihi', 'yöntemi', 'hastane', 'açıklama', 'bağışçı unit no']
    .forEach(function (b) { BILINEN[bk(b)] = 1; });

  /* ---------------- hücre okuma ---------------- */
  var AY_ADI = {};
  DT.AYLAR.forEach(function (a, i) { AY_ADI[adKey(a)] = i + 1; AY_ADI[adKey(a).slice(0, 3)] = i + 1; });
  function gecerliTarih(y, m, d) {
    if (!(y >= 1900 && y <= 2200 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
    var s = DT.serial(y, m, d), p = DT.parts(s);
    return p.y === y && p.m === m && p.d === d ? s : null;   // 31.02 gibi olmayan günler reddedilir
  }
  // Excel tarih sayısı, "16.11.2026", "16/11/2026", "2026-11-16", "16.11.26", "16 Kasım 2026" (saat varsa yok sayılır)
  VA.tarih = function (cell) {
    if (!cell || cell.v == null || cell.v === '') return null;
    var v = cell.v;
    if (typeof v === 'number') return v >= 1 && v < 110000 ? Math.floor(v) : null;
    var s = xtrim(S(v)), m;
    if ((m = /^(\d{1,2})[.\/\-](\d{1,2})[.\/\-](\d{4}|\d{2})(?:[ T]+\d{1,2}[:.]\d{2}(?:[:.]\d{2})?)?$/.exec(s))) {
      var y = +m[3]; if (m[3].length === 2) y += y > 70 ? 1900 : 2000;
      return gecerliTarih(y, +m[2], +m[1]);
    }
    if ((m = /^(\d{4})[.\/\-](\d{1,2})[.\/\-](\d{1,2})(?:[ T]+\d{1,2}[:.]\d{2}(?:[:.]\d{2})?)?/.exec(s))) return gecerliTarih(+m[1], +m[2], +m[3]);
    if ((m = /^(\d{1,2})\s+([^\s\d]+)\s+(\d{4})$/.exec(s)) && AY_ADI[adKey(m[2])]) return gecerliTarih(+m[3], AY_ADI[adKey(m[2])], +m[1]);
    return null;
  };
  // sayı: Excel sayısı, "1.250,50 ₺", "1,250.50", "1250,5 TL", "-150"; okunamazsa NaN
  VA.sayi = function (cell) {
    if (!cell || cell.v == null || cell.v === '') return NaN;
    if (typeof cell.v === 'number') return cell.v;
    if (typeof cell.v === 'boolean') return NaN;
    var t = S(cell.v).trim(), neg = /^\(.*\)$/.test(t) || /^-/.test(t);
    var s = t.replace(/[^\d,.]/g, '');
    if (!s || !/\d/.test(s)) return NaN;
    if (/[a-zçğıöşü]/i.test(t.replace(/\b(tl|try|ytl)\b/gi, '').replace(/[₺$€]/g, ''))) return NaN;   // "3 gece" gibi metin
    var c = s.lastIndexOf(','), d = s.lastIndexOf('.');
    if (c >= 0 && d >= 0) s = c > d ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else if (c >= 0) s = /,\d{3}$/.test(s) && (s.match(/,/g) || []).length > 1 ? s.replace(/,/g, '') : s.replace(/\./g, '').replace(',', '.');
    else if (d >= 0 && /^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');   // 1.250 → bin iki yüz elli
    var n = +s;
    return isNaN(n) ? NaN : neg ? -n : n;
  };
  function metin(cell) { return cell && cell.v != null ? (typeof cell.v === 'number' ? String(Math.round(cell.v * 1e9) / 1e9) : xtrim(S(cell.v))) : ''; }

  /* ---------------- harcama türü ---------------- */
  // anahtar kelime → uygulamadaki harcama türü (HR.TURLER'in ilk sütunu)
  var TUR_KELIME = [
    ['Uçak bileti', ['uçak', 'ucak', 'uçuş', 'ucus', 'thy', 'türk hava', 'turk hava', 'pegasus', 'ajet', 'anadolujet', 'sunexpress', 'havayolu', 'hava yolu']],
    ['Havaş', ['havaş', 'havas', 'havaist']],
    ['Otobüs bileti', ['otobüs', 'otobus', 'kamil koç', 'kamil koc', 'metro turizm', 'pamukkale tur', 'obilet']],
    ['Tren bileti', ['tren', 'yht', 'tcdd', 'hızlı tren', 'hizli tren']],
    ['Taksi', ['taksi', 'taxi', 'bitaksi', 'uber']],
    ['Akaryakıt', ['akaryakıt', 'akaryakit', 'benzin', 'motorin', 'mazot', 'yakıt', 'yakit', 'lpg', 'opet', 'petrol ofisi', 'shell']],
    ['Otopark', ['otopark', 'park ücreti', 'park ucreti', 'köprü', 'kopru', 'otoyol', 'hgs', 'ogs']],
    ['Konaklama', ['konaklama', 'otel', 'hotel', 'pansiyon', 'misafirhane', 'apart', 'hostel', 'konuk evi', 'konukevi']],
    ['Yemek', ['yemek', 'restoran', 'restaurant', 'lokanta', 'kafe', 'cafe', 'ikram', 'kahvaltı', 'kahvalti', 'öğle', 'akşam yemeği', 'menü', 'menu']],
    ['Kamu hastanesi', ['kamu hastanesi', 'hastane', 'tahlil', 'muayene']],
    ['Taşıma gideri', ['taşıma', 'tasima', 'kargo', 'kurye', 'nakliye']]
  ];
  // metinler (tür sütunu önce, sonra açıklama) → { detay, kesin } ya da null
  VA.turBul = function (metinler) {
    var HR = root.HR;
    for (var i = 0; i < metinler.length; i++) {
      var m = xtrim(metinler[i]);
      if (!m) continue;
      for (var j = 0; HR && j < HR.TURLER.length; j++) if (DT.eqi(HR.TURLER[j][0], m)) return { detay: HR.TURLER[j][0], kesin: true };
      var f = ' ' + fold(m).replace(/[^a-z0-9çğıöşüâîû]+/g, ' ') + ' ';
      for (var k = 0; k < TUR_KELIME.length; k++) {
        var kel = TUR_KELIME[k][1];
        for (var q = 0; q < kel.length; q++) if (f.indexOf(' ' + fold(kel[q])) >= 0) return { detay: TUR_KELIME[k][0], kesin: false };
      }
    }
    return null;
  };

  /* ---------------- başlık satırı ve sütunlar ---------------- */
  // ilk 25 satırdan, tanınan başlığı en çok olan satır (eşitse en çok metin hücresi olan)
  VA.baslikSatiri = function (sh) {
    var best = null, rows = Object.keys(sh || {}).map(Number).sort(function (a, b) { return a - b; }).slice(0, 25);
    rows.forEach(function (r) {
      var row = sh[r], tan = 0, met = 0, veri = 0;
      Object.keys(row).forEach(function (c) {
        var v = row[c].v;
        if (typeof v === 'number') { veri++; return; }
        if (typeof v !== 'string' || !xtrim(v)) return;
        if (VA.tarih(row[c]) != null || !isNaN(VA.sayi(row[c]))) { veri++; return; }   // başlıkta tarih ya da sayı olmaz
        met++;
        if (BILINEN[bk(v)]) tan++;
      });
      var skor = tan * 100 + met - veri * 150;
      if (met >= 2 && (!best || skor > best.skor)) best = { r: r, skor: skor, tan: tan };
    });
    return best ? best.r : null;
  };
  // başlık hücreleri → alan: önce tam eşleşme, sonra başlığın bir eş anlamlıyla başlaması ("Tutar (₺)", "Bağışçı (Standart)")
  VA.sutunEsle = function (headRow, sozluk) {
    sozluk = sozluk || VA.HARCAMA_SUTUN;
    var cols = Object.keys(headRow || {}).map(Number).sort(function (a, b) { return a - b; }), m = {}, kul = {}, kim = {};
    [function (h, b) { return h === b; }, function (h, b) { return b.length >= 3 && h.indexOf(b + ' ') === 0; }].forEach(function (eslesir) {
      Object.keys(sozluk).forEach(function (alan) {
        if (m[alan] != null) return;
        var es = sozluk[alan].map(bk);
        for (var e = 0; e < es.length && m[alan] == null; e++) {
          for (var i = 0; i < cols.length; i++) {
            var c = cols[i], h = bk(metin(headRow[c]));
            if (!h || kul[c] || !eslesir(h, es[e])) continue;
            m[alan] = c; kul[c] = 1; kim[alan] = metin(headRow[c]); break;
          }
        }
      });
    });
    return { sutun: m, baslik: kim };
  };

  /* ---------------- sayfa profili: her sütunun türü, doluluğu, okunamayan tarihleri ---------------- */
  VA.profil = function (sh, hr) {
    var rows = Object.keys(sh || {}).map(Number).filter(function (r) { return hr == null || r > hr; }).sort(function (a, b) { return a - b; });
    var head = hr != null ? sh[hr] || {} : {}, cols = {};
    rows.forEach(function (r) { Object.keys(sh[r]).forEach(function (c) { cols[c] = 1; }); });
    Object.keys(head).forEach(function (c) { cols[c] = 1; });
    var dolu = rows.filter(function (r) { return Object.keys(sh[r]).some(function (c) { return metin(sh[r][c]) !== ''; }); });
    var out = Object.keys(cols).map(Number).sort(function (a, b) { return a - b; }).slice(0, 60).map(function (c) {
      var baslik = metin(head[c]), tarihMi = /tarih/.test(bk(baslik)), n = 0, sayi = 0, tarih = 0, yazi = 0, hatali = [];
      dolu.forEach(function (r) {
        var cell = sh[r][c], t = metin(cell);
        if (t === '') return;
        n++;
        if (typeof cell.v === 'number') { if (tarihMi && VA.tarih(cell) != null) tarih++; else sayi++; }
        else if (VA.tarih(cell) != null) tarih++;
        else if (!isNaN(VA.sayi(cell))) sayi++;
        else { yazi++; if (tarihMi && hatali.length < 5) hatali.push(r); }
      });
      var tur = !n ? 'boş' : tarih >= n * 0.6 ? 'tarih' : sayi >= n * 0.6 ? 'sayı' : 'metin';
      return { c: c, harf: root.XLSXIO ? root.XLSXIO.colName(c) : String(c), baslik: baslik, dolu: n, bos: dolu.length - n, tur: tur,
        tarihHatali: tarihMi ? yazi : 0, hataliSatir: hatali };
    }).filter(function (k) { return k.baslik || k.dolu; });
    return { satir: dolu.length, sutunlar: out };
  };

  /* ---------------- donör bağlantısı ---------------- */
  // hasta kodu (+ donör no) → donör no → ad soyad; birden çok aday varsa tarihi sürecine düşen (sağlık kontrolünden 45 gün önce –
  // toplamadan 45 gün sonra), yoksa tarihe en yakın süreç
  VA.donorBul = function (donors, e) {
    var c = [], yol = '';
    if (e.hk) { c = donors.filter(function (d) { return DT.eqi(d.hk, e.hk) && (!e.dno || !d.dno || DT.eqi(d.dno, e.dno)); }); yol = 'hasta kodu'; }
    if (!c.length && e.dno) { c = donors.filter(function (d) { return DT.eqi(d.dno, e.dno); }); yol = 'donör no'; }
    if (!c.length && e.ad && adKey(e.ad).length >= 5) { c = donors.filter(function (d) { return adKey(d.ad) === adKey(e.ad); }); yol = 'ad soyad'; }
    if (!c.length) return { d: null, aday: 0, yol: '' };
    var n = c.length;
    if (n > 1 && e.tarih != null) {
      var uz = function (d) {
        var bas = d.sk != null ? d.sk : d.top, son = d.top != null ? d.top : d.sk;
        if (bas == null) return 9e9;
        bas -= 45; son += 45;
        return e.tarih < bas ? bas - e.tarih : e.tarih > son ? e.tarih - son : 0;
      };
      c = c.slice().sort(function (a, b) { return uz(a) - uz(b); });
    }
    return { d: c[0], aday: n, yol: yol };
  };

  /* ---------------- mükerrer kayıt ---------------- */
  // aynı tarih, aynı tutar (kuruşuyla), aynı kategori; kişi ikisinde de biliniyorsa aynı kişi
  var harAnahtar = function (r) { return r.tarih + '|' + Math.round((+r.tutar || 0) * 100) + '|' + S(r.kategori); };
  var kisiAyni = function (a, b) {
    if (a.donorId && b.donorId) return a.donorId === b.donorId;
    var ka = adKey(a.ad), kb = adKey(b.ad);
    return !ka || !kb || ka === kb || !!(a.donorId || b.donorId);
  };
  function mevcutHavuz(list) {
    var m = {};
    (list || []).forEach(function (r) { if (r.tarih == null) return; var k = harAnahtar(r); (m[k] = m[k] || []).push(r); });
    return {
      // eşleşen ilk satır havuzdan düşülür: dosyada iki, uygulamada bir satır varsa biri yeni sayılır
      al: function (r) {
        var a = m[harAnahtar(r)]; if (!a) return null;
        for (var i = 0; i < a.length; i++) if (kisiAyni(a[i], r)) return a.splice(i, 1)[0];
        return null;
      }
    };
  }

  /* ---------------- harcama satırlarını doğrulama ---------------- */
  // Kurallar (önizlemede gösterilir): hata olan satır alınmaz; uyarı olan satır alınır, neden yanında yazar.
  VA.KURAL = {
    T1: ['hata', 'Tarih yok ya da okunamadı'], T2: ['hata', 'Tarih 2000’den önce: büyük olasılıkla yanlış'], T3: ['uyari', 'Tarih bugünden sonra'],
    U1: ['hata', 'Tutar yok ya da sayı değil'], U2: ['hata', 'Tutar sıfır'], U3: ['uyari', 'Tutar eksi: iade olarak alınır'],
    U4: ['uyari', 'Tutar aynı türdeki harcamaların 5 katından fazla'],
    K1: ['uyari', 'Harcama türü tanınmadı: “Diğer” olarak alınır'], K2: ['bilgi', 'Harcama türü açıklamadan çıkarıldı'],
    D1: ['uyari', 'Donör bulunamadı: bağlanmadan alınır, sonra Harcama Kayıtları’ndan bağlanabilir'], D2: ['uyari', 'Aynı bilgiyle birden çok donör var: tarihe en yakın süreç seçildi'],
    D3: ['bilgi', 'Donör ad soyaddan bulundu'],
    M1: ['uyari', 'Dosyada aynı satır birden çok kez var'], M2: ['mukerrer', 'Uygulamada zaten var: tekrar eklenmez']
  };
  // sh: sayfa (parseSheet), hr: başlık satırı, esle: VA.sutunEsle sonucu, o: { state, today, sayfa }
  VA.harcamaSatirlari = function (sh, hr, esle, o) {
    var HR = root.HR, m = esle.sutun, donors = (o.state && o.state.donors) || [], today = o.today != null ? o.today : DT.today();
    var g = function (row, k) { return m[k] != null ? row[m[k]] : null; };
    var out = [], toplamSatiri = null;
    Object.keys(sh).map(Number).filter(function (r) { return r > hr; }).sort(function (a, b) { return a - b; }).forEach(function (rn) {
      var row = sh[rn], dolu = Object.keys(row).filter(function (c) { return metin(row[c]) !== ''; });
      if (!dolu.length) return;
      var tutar = VA.sayi(g(row, 'tutar')), tarih = VA.tarih(g(row, 'tarih'));
      // TOPLAM / GENEL TOPLAM satırı: veri değil, dosyanın kendi toplamı (sonra hesaplananla karşılaştırılır)
      var yazi = dolu.map(function (c) { return fold(metin(row[c])); }).join(' ');
      if (tarih == null && /(^|\s)(genel\s+)?toplam(\s|$|:)|ara\s+toplam/.test(yazi) && !isNaN(tutar)) { toplamSatiri = { satir: rn, tutar: tutar }; return; }
      var s = { satir: rn, tarih: tarih, tutar: isNaN(tutar) ? null : r2(tutar), ad: up(metin(g(row, 'ad'))), hk: metin(g(row, 'hk')), dno: metin(g(row, 'dno')),
        turMetni: metin(g(row, 'tur')), aciklama: metin(g(row, 'aciklama')), refakatci: up(metin(g(row, 'refakatci'))), gece: null, kodlar: [] };
      var gc = VA.sayi(g(row, 'gece')); if (!isNaN(gc) && gc > 0 && gc < 400) s.gece = Math.round(gc);
      var k = function (kod) { s.kodlar.push(kod); };
      if (tarih == null) k('T1'); else if (tarih < DT.serial(2000, 1, 1)) k('T2'); else if (tarih > today) k('T3');
      if (isNaN(tutar)) k('U1'); else if (tutar === 0) k('U2'); else if (tutar < 0) k('U3');
      var tb = VA.turBul([s.turMetni, s.aciklama]);
      if (tb) { s.detay = tb.detay; if (!tb.kesin && !s.turMetni) k('K2'); }
      else { s.detay = null; k('K1'); }
      var t = s.detay ? HR.tur(s.detay) : null;
      s.kategori = t ? t[1] : 'Diğer'; s.ulasim = t ? t[2] : ''; s.kalem = t ? t[3] : 'DİĞER HİZMET ALIMLARI';
      var db = VA.donorBul(donors, { hk: s.hk, dno: s.dno, ad: s.ad, tarih: tarih });
      s.donorId = db.d ? db.d.id : null; s.donorAd = db.d ? S(db.d.ad) || S(db.d.hk) : '';
      if (!db.d) k('D1'); else { if (db.aday > 1) k('D2'); if (db.yol === 'ad soyad') k('D3'); }
      out.push(s);
    });
    return { satirlar: out, toplamSatiri: toplamSatiri };
  };
  // Harcama Detay (HR.importWorkbook) satırlarını aynı doğrulamadan geçirmek için
  VA.hrSatirlari = function (hrRows, o) {
    var today = o.today != null ? o.today : DT.today(), donors = (o.state && o.state.donors) || [], byId = {};
    donors.forEach(function (d) { byId[d.id] = d; });
    return hrRows.map(function (h, i) {
      var s = { satir: h.sira ? +h.sira || i + 2 : i + 2, tarih: h.tarih, tutar: r2(h.tutar), ad: S(h.ad), hk: '', dno: '', turMetni: h.detay, aciklama: S(h.not),
        refakatci: S(h.refakatci), gece: h.gece, detay: h.detay, kategori: h.kategori, ulasim: h.ulasim, kalem: h.kalem, donorId: h.donorId || null,
        donorAd: h.donorId && byId[h.donorId] ? S(byId[h.donorId].ad) : '', kodlar: [], hazir: h };
      if (s.tarih == null) s.kodlar.push('T1'); else if (s.tarih < DT.serial(2000, 1, 1)) s.kodlar.push('T2'); else if (s.tarih > today) s.kodlar.push('T3');
      if (!s.tutar) s.kodlar.push('U2'); else if (s.tutar < 0) s.kodlar.push('U3');
      if (!root.HR.tur(h.detay)) s.kodlar.push('K1');
      if (!s.donorId) {
        // dosyanın kendi donör eşleşmesi yoksa (başka yerde hazırlanmış Harcama Detay) ad soyaddan aranır
        var db = VA.donorBul(donors, { ad: s.ad, tarih: s.tarih });
        if (db.d) { s.donorId = db.d.id; s.donorAd = S(db.d.ad); s.hazir = Object.assign({}, h, { donorId: db.d.id }); s.kodlar.push('D3'); if (db.aday > 1) s.kodlar.push('D2'); }
        else s.kodlar.push('D1');
      }
      return s;
    });
  };
  // dosya içi ve uygulamadaki mükerrerler, aykırı tutar; her satıra durum: hata · mevcut · tekrar · yeni
  VA.harcamaSonuc = function (satirlar, o) {
    var havuz = mevcutHavuz(o.state && o.state.harcama), gorulen = {};
    var kat = {};
    satirlar.forEach(function (s) { if (s.tutar > 0) (kat[s.kategori] = kat[s.kategori] || []).push(s.tutar); });
    var medyan = {};
    Object.keys(kat).forEach(function (k) { var a = kat[k].slice().sort(function (x, y) { return x - y; }); if (a.length >= 5) medyan[k] = a[Math.floor(a.length / 2)]; });
    satirlar.forEach(function (s) {
      if (s.tutar > 0 && medyan[s.kategori] && s.tutar > medyan[s.kategori] * 5) s.kodlar.push('U4');
      var hata = s.kodlar.some(function (kd) { return VA.KURAL[kd][0] === 'hata'; });
      if (hata) { s.durum = 'hata'; return; }
      var r = { tarih: s.tarih, tutar: s.tutar, kategori: s.kategori, donorId: s.donorId, ad: s.ad };
      if (havuz.al(r)) { s.durum = 'mevcut'; s.kodlar.push('M2'); return; }
      var k = harAnahtar(r) + '|' + (s.donorId || adKey(s.ad));
      if (gorulen[k]) { s.durum = 'tekrar'; s.kodlar.push('M1'); gorulen[k].kodlar.indexOf('M1') < 0 && gorulen[k].kodlar.push('M1'); return; }
      gorulen[k] = s; s.durum = 'yeni';
    });
    var say = { yeni: 0, tekrar: 0, mevcut: 0, hata: 0, uyari: 0, bagsiz: 0 }, tutar = { yeni: 0, tekrar: 0, mevcut: 0, hata: 0 };
    satirlar.forEach(function (s) {
      say[s.durum]++; tutar[s.durum] += s.tutar || 0;
      if (s.durum !== 'hata' && s.kodlar.some(function (kd) { return VA.KURAL[kd][0] === 'uyari' && kd !== 'M2'; })) say.uyari++;
      if ((s.durum === 'yeni' || s.durum === 'tekrar') && !s.donorId) say.bagsiz++;
    });
    Object.keys(tutar).forEach(function (k) { tutar[k] = r2(tutar[k]); });
    var kodSay = {};
    satirlar.forEach(function (s) { s.kodlar.forEach(function (kd) { kodSay[kd] = (kodSay[kd] || 0) + 1; }); });
    return { satirlar: satirlar, say: say, tutar: tutar, kodSay: kodSay, toplam: r2(satirlar.reduce(function (a, s) { return a + (s.tutar || 0); }, 0)) };
  };

  /* ---------------- dosyanın tamamı ---------------- */
  VA.sha256 = function (buf) {
    var c = root.crypto && root.crypto.subtle;
    if (!c) return Promise.resolve('');
    return c.digest('SHA-256', buf).then(function (h) {
      return Array.prototype.map.call(new Uint8Array(h), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
    }, function () { return ''; });
  };
  var sayfaBul = function (names, ad) { return names.filter(function (n) { return bk(n) === bk(ad); })[0] || null; };
  // o: { state, today, dosya }. Sonuç: dosyanın türü, sayfaların profili, harcama / yemek kartı önizlemesi ya da devredilecek içe aktarma
  VA.analiz = function (buf, o) {
    o = o || {};
    var X = root.XLSXIO, wb, R = { dosya: S(o.dosya) || 'dosya.xlsx', boyut: buf.byteLength || 0, sayfalar: [], tur: 'bilinmiyor', uyarilar: [], sha: '' };
    return VA.sha256(buf).then(function (sha) {
      R.sha = sha;
      var L = (o.state && o.state.veriAlKaydi) || [];
      R.oncekiAlim = sha ? L.filter(function (e) { return e.sha === sha; }).slice(-1)[0] || null : null;
      return X.openWorkbook(buf);
    }).then(function (w) {
      wb = w;
      var N = wb.sheetNames;
      if (sayfaBul(N, 'Donör Kayıt')) R.tur = 'donor';
      else if (sayfaBul(N, 'ANA TABLO')) R.tur = 'eslesme';
      else if (sayfaBul(N, 'Mesai Takip')) R.tur = 'mesai';
      else if (sayfaBul(N, 'Harcama Detay')) R.tur = 'harcamaDetay';
      // her sayfa sırayla okunur (büyük dosyada bellek tasarrufu)
      var i = 0;
      var sonraki = function () {
        if (i >= N.length) return Promise.resolve();
        var ad = N[i++];
        return wb.sheet(ad, { maxCol: 60 }).then(function (sh) {
          sh = sh || {};
          var hr = VA.baslikSatiri(sh), sy = { ad: ad, baslikSatiri: hr, profil: VA.profil(sh, hr), tur: null };
          if (hr != null && !R.devretme) {
            var es = VA.sutunEsle(sh[hr]), m = es.sutun;
            var ozel = Object.keys(sh[hr]).filter(function (c) { return YK_OZEL.indexOf(bk(metin(sh[hr][c]))) >= 0; }).length;
            var kisi = m.ad != null || m.hk != null || m.dno != null;
            if (R.tur === 'bilinmiyor' || R.tur === 'harcama' || R.tur === 'yemek') {
              if (ozel >= 1 && m.ad != null && m.tutar != null && m.tarih != null && m.tur == null) sy.tur = 'yemek';
              else if (m.tarih != null && m.tutar != null && (kisi || m.tur != null)) { sy.tur = 'harcama'; sy.esle = es; sy._sh = sh; }
            }
          }
          R.sayfalar.push(sy);
          return sonraki();
        });
      };
      return sonraki();
    }).then(function () {
      var hs = R.sayfalar.filter(function (s) { return s.tur === 'harcama'; }), ys = R.sayfalar.filter(function (s) { return s.tur === 'yemek'; });
      if (R.tur === 'bilinmiyor') R.tur = hs.length ? 'harcama' : ys.length ? 'yemek' : 'bilinmiyor';
      R.turAd = VA.TUR[R.tur].ad; R.turNot = VA.TUR[R.tur].not;
      R.devret = R.tur === 'donor' || R.tur === 'eslesme' || R.tur === 'mesai' ? R.tur : null;
      if (R.tur === 'harcama') {
        R.harcama = hs.map(function (sy) {
          var hrS = VA.harcamaSatirlari(sy._sh, sy.baslikSatiri, sy.esle, { state: o.state, today: o.today });
          var sn = VA.harcamaSonuc(hrS.satirlar, o);
          sn.sayfa = sy.ad; sn.esle = sy.esle; sn.toplamSatiri = hrS.toplamSatiri;
          if (hrS.toplamSatiri) sn.toplamTutuyor = Math.abs(hrS.toplamSatiri.tutar - sn.toplam) < 0.5;
          delete sy._sh;
          return sn;
        });
        // birden çok sayfa: aynı satır iki sayfada varsa ikincisi dosya içi tekrar sayılmaz, ama uygulamadakiyle karşılaştırma ayrı sayfa için yapılır
      }
      R.sayfalar.forEach(function (sy) { delete sy._sh; delete sy.esle; });
      if (R.tur === 'harcamaDetay') {
        return root.HR.importWorkbook(buf, o.state).then(function (res) {
          var sn = VA.harcamaSonuc(VA.hrSatirlari(res.harcama, o), o);
          sn.sayfa = 'Harcama Detay'; sn.ilEslesme = res.ilEslesme; sn.hrRapor = res.rapor;
          R.harcama = [sn];
          return R;
        });
      }
      if (R.tur === 'yemek') {
        return root.YK.importWorkbook(buf).then(function (res) {
          var mg = root.YK.merge((o.state && o.state.yemekKart) || [], res.rows);
          R.yemek = { satirlar: res.rows, rapor: res.rapor, eklenen: mg.eklenen, ayni: mg.ayni, liste: mg.list };
          return R;
        });
      }
      return R;
    });
  };

  /* ---------------- onaylanınca: harcama satırlarını ekle ---------------- */
  // sec: { tekrar: dosyada iki kez geçenler de eklensin (varsayılan evet), mevcut: uygulamada olanlar da eklensin (varsayılan hayır) }
  VA.harcamaEkle = function (state, R, sec) {
    sec = Object.assign({ tekrar: true, mevcut: false }, sec || {});
    var HR = root.HR, yeni = [], ozet = { eklenen: 0, tutar: 0, atlanan: 0, hatali: 0 };
    (R.harcama || []).forEach(function (sn) {
      sn.satirlar.forEach(function (s) {
        var al = s.durum === 'yeni' || (s.durum === 'tekrar' && sec.tekrar) || (s.durum === 'mevcut' && sec.mevcut);
        if (s.durum === 'hata') { ozet.hatali++; return; }
        if (!al) { ozet.atlanan++; return; }
        var h;
        if (s.hazir) h = Object.assign({}, s.hazir, { id: DT.uid() });
        else {
          h = HR.yeni({ tarih: s.tarih, detay: s.detay || HR.TURLER[0][0], tutar: s.tutar, donorId: s.donorId, ad: s.ad, refakatci: s.refakatci, gece: s.gece,
            not: [s.detay ? '' : s.turMetni, s.aciklama].filter(Boolean).join(' · ') });
          if (!s.detay) { h.detay = s.turMetni || 'Diğer'; h.kategori = 'Diğer'; h.ulasim = ''; h.kalem = 'DİĞER HİZMET ALIMLARI'; }
          if (s.refakatci && h.kategori !== 'Konaklama') h.refakatci = s.refakatci;
          if (s.gece && h.gece == null) h.gece = s.gece;
        }
        h.kaynak = R.dosya + ' · ' + sn.sayfa + ' · satır ' + s.satir;
        yeni.push(h); ozet.eklenen++; ozet.tutar += h.tutar;
      });
    });
    ozet.tutar = r2(ozet.tutar);
    return { harcama: (state.harcama || []).concat(yeni), eklenenler: yeni, ozet: ozet };
  };
  // içe aktarma kaydı (en çok 300 satır saklanır)
  VA.kayitEkle = function (state, R, ozet, t) {
    var L = (state.veriAlKaydi || []).slice();
    L.push({ t: t || Date.now(), dosya: R.dosya, sha: R.sha, tur: R.tur, turAd: R.turAd, sayfa: (R.harcama || []).map(function (s) { return s.sayfa; }).join(', ') || '',
      eklenen: ozet.eklenen || 0, atlanan: ozet.atlanan || 0, hatali: ozet.hatali || 0, tutar: ozet.tutar || 0 });
    return L.slice(-300);
  };

  /* ---------------- süreç ve harcama paneli ---------------- */
  // Her donörün süreçteki yeri (DT.surec) ile ona bağlı bütün harcamalar (harcama satırları + yemek kartı) bir arada.
  // o: { yil: sayı ya da '' (tümü), asamaOf: function (x) → { k, durdu } (verilmezse DT.surec eşleşmesiz) }
  VA.ASAMA = [['es', 'Eşleşme'], ['sk', 'Sağlık kontrolü'], ['hz', 'Aşı'], ['top', 'Toplama'], ['si', 'Son izlem'], ['ar', 'Paylaşım ve arşiv'],
    ['bitti', 'Tamamlandı'], ['durdu', 'Süreci durdu']];
  VA.panel = function (state, D, hrows, yrows, today, o) {
    o = o || {};
    var Y = o.yil ? +o.yil : null, inY = function (t) { return Y == null || (t != null && DT.year(t) === Y); };
    var asamaOf = o.asamaOf || function (x) { var r = DT.surec(state, x, today, null, {}); return { k: r.durdu ? 'durdu' : r.asama }; };
    var P = { yil: Y, toplam: 0, harcama: 0, yemek: 0, satir: 0, ykSatir: 0, bagsizTutar: 0, bagsizSatir: 0, tarihsiz: 0 };
    var donor = {}, ayH = [], ayY = [], i;
    for (i = 0; i < 12; i++) { ayH.push(0); ayY.push(0); }
    var dx = function (x) {
      var k = x.d.id;
      return donor[k] || (donor[k] = { x: x, harcama: 0, yemek: 0, kat: {} });
    };
    (hrows || []).forEach(function (h) {
      if (h.r.tarih == null) { P.tarihsiz++; return; }
      if (!inY(h.r.tarih)) return;
      P.harcama += h.tutar; P.satir++;
      if (Y != null) ayH[DT.month(h.r.tarih) - 1] += h.tutar;
      if (h.x) { var e = dx(h.x); e.harcama += h.tutar; e.kat[h.r.kategori] = (e.kat[h.r.kategori] || 0) + h.tutar; }
      else { P.bagsizTutar += h.tutar; P.bagsizSatir++; }
    });
    (yrows || []).forEach(function (y) {
      if (y.r.tarih == null || !inY(y.r.tarih)) return;
      P.yemek += y.tutar; P.ykSatir++;
      if (Y != null) ayY[DT.month(y.r.tarih) - 1] += y.tutar;
      if (y.x) dx(y.x).yemek += y.tutar; else { P.bagsizTutar += y.tutar; P.bagsizSatir++; }
    });
    // kapsamdaki donörler: süreci (sağlık kontrolü, yoksa toplama) seçilen yılda olanlar ve o yıl harcaması olanlar
    (D || []).forEach(function (x) {
      if (!(S(x.d.hk) || S(x.d.ad))) return;
      var bas = x.d.sk != null ? x.d.sk : x.d.top;
      if (Y == null || (bas != null && DT.year(bas) === Y)) dx(x);
    });
    var L = Object.keys(donor).map(function (k) { var e = donor[k]; e.toplam = r2(e.harcama + e.yemek); e.asama = asamaOf(e.x).k; return e; });
    P.asamalar = VA.ASAMA.map(function (a) {
      var g = L.filter(function (e) { return e.asama === a[0]; }), hz = g.filter(function (e) { return e.toplam > 0; });
      var h = g.reduce(function (s, e) { return s + e.harcama; }, 0), y = g.reduce(function (s, e) { return s + e.yemek; }, 0);
      return { k: a[0], ad: a[1], n: g.length, harcamali: hz.length, harcama: r2(h), yemek: r2(y), toplam: r2(h + y), ort: hz.length ? r2((h + y) / hz.length) : 0 };
    });
    P.donor = L.length;
    P.surecte = L.filter(function (e) { return e.asama !== 'bitti' && e.asama !== 'durdu'; }).length;
    P.tamam = L.filter(function (e) { return e.asama === 'bitti'; }).length;
    P.durdu = L.filter(function (e) { return e.asama === 'durdu'; }).length;
    P.harcama = r2(P.harcama); P.yemek = r2(P.yemek); P.toplam = r2(P.harcama + P.yemek); P.bagsizTutar = r2(P.bagsizTutar);
    P.harcamali = L.filter(function (e) { return e.toplam > 0; }).length;
    P.donorBasi = P.harcamali ? r2((P.toplam - P.bagsizTutar) / P.harcamali) : 0;
    // kalemler: harcama kategorileri ve yemek kartı
    var KAT = (root.HR ? root.HR.KATEGORI : []).slice();
    var kt = {};
    (hrows || []).forEach(function (h) { if (h.r.tarih != null && inY(h.r.tarih)) kt[h.r.kategori] = (kt[h.r.kategori] || 0) + h.tutar; });
    Object.keys(kt).forEach(function (k) { if (KAT.indexOf(k) < 0) KAT.push(k); });
    P.kalemler = KAT.map(function (k) { return { ad: k, tutar: r2(kt[k] || 0) }; }).concat([{ ad: 'Yemek kartı', tutar: P.yemek }])
      .filter(function (k) { return k.tutar; }).map(function (k) { k.pay = P.toplam ? k.tutar / P.toplam : 0; return k; })
      .sort(function (a, b) { return b.tutar - a.tutar; });
    P.aylik = Y == null ? null : DT.AYLAR.map(function (ad, j) { return { ad: ad, harcama: r2(ayH[j]), yemek: r2(ayY[j]) }; });
    // yıllar (veride olan)
    var ys = {};
    (hrows || []).forEach(function (h) { if (h.r.tarih != null) ys[DT.year(h.r.tarih)] = 1; });
    (yrows || []).forEach(function (y) { if (y.r.tarih != null) ys[DT.year(y.r.tarih)] = 1; });
    ys[DT.year(today)] = 1;
    P.yillar = Object.keys(ys).map(Number).sort(function (a, b) { return b - a; });
    P.enYuksek = L.filter(function (e) { return e.toplam > 0; }).sort(function (a, b) { return b.toplam - a.toplam; }).slice(0, 10).map(function (e) {
      var ad = ''; VA.ASAMA.forEach(function (a) { if (a[0] === e.asama) ad = a[1]; });
      return { id: e.x.d.id, ad: S(e.x.d.ad), hk: S(e.x.d.hk), asama: ad, harcama: r2(e.harcama), yemek: r2(e.yemek), toplam: e.toplam };
    });
    // veri kaynağı: son içe aktarmalar ve kaynağı belli olmayan satırlar
    var hAll = state.harcama || [];
    P.kaynak = { son: (state.veriAlKaydi || []).slice(-5).reverse(), excelden: hAll.filter(function (r) { return r.kaynak; }).length, elle: hAll.filter(function (r) { return !r.kaynak; }).length };
    return P;
  };

  root.VA = VA;
  if (typeof module !== 'undefined' && module.exports) module.exports = VA;
})(typeof window !== 'undefined' ? window : globalThis);
