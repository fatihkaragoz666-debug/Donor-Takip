/*
 * Donör Takip · Türkiye geneli (ortak klasör)
 *
 * Her bölge kan merkezi kendi verisini kendi cihazında tutar. Uygulama, merkezin verisinden bir “merkez paketi” hazırlar
 * (DT_Merkez_<KOD>.json) ve Kızılay'ın OneDrive / SharePoint ortak klasörüne yazar (bilgisayar programı kendiliğinden,
 * telefon Paylaş ile). Genel Müdürlük o klasördeki bütün paketleri okuyup Türkiye Geneli ekranlarında ve tek bir
 * Power BI dosyasında (DonorTakip_Turkiye_PowerBI.xlsx) birleştirir. Yeni bir sunucu gerekmez.
 *
 * KVKK · veri en aza indirme: pakette ad soyad, telefon, açıklama, not, görüş, donör numarası, hasta kodu, bağışçı unit no,
 * kişi numarası ve kilo yoktur. Personel adları varsayılan olarak takma adla (Personel 01, 02…) yazılır.
 * Kayıt No uygulamanın rastgele ürettiği iç anahtardır; tablolar arası bağlantı için kalır.
 *
 * Paket biçimi (surum 1):
 *   { tur, surum, merkez: { kod, ad, birim, il, gvm }, olusturma (ISO), veriGunu (Excel seri günü), uygulama, kaynak,
 *     kvkk: { kisisel: false, personel: 'takma' | 'ad' }, tablolar: { Ad: { sutunlar: [[ad, tür]], satirlar: [[…]] } } }
 */
(function (root) {
  'use strict';
  var DT = root.DT, TG = {};
  TG.TUR = 'DonorTakip.MerkezPaketi';
  TG.SURUM = 1;
  TG.PB_DOSYA = 'DonorTakip_Turkiye_PowerBI.xlsx';
  TG.dosyaAdi = function (kod) { return 'DT_Merkez_' + kod + '.json'; };
  TG.DOSYA_RE = /^DT_Merkez_[A-Z0-9]{1,12}\.json$/;
  var S = function (v) { return v == null ? '' : String(v); };
  var isNum = function (v) { return typeof v === 'number' && isFinite(v); };

  // pakete giren tablolar; her tablodan çıkarılan sütunlar ve takma adla yazılan personel sütunları
  TG.TABLOLAR = ['Donorler', 'Gorevler', 'Harcama', 'YemekKarti', 'Mesai', 'Eslesme'];
  var CIKAR = {
    Donorler: ['Donör No', 'Hasta Kodu', 'Kişi No', 'Ankara İçi', 'Kilo', 'Kontrol Notu', 'Merkez Kodu'],
    Gorevler: ['Merkez Kodu'], Harcama: ['Merkez Kodu'], YemekKarti: ['Merkez Kodu'], Mesai: ['Merkez Kodu'],
    Eslesme: ['Bağışçı Unit No', 'Merkez Kodu']
  };
  var PERSONEL = { Donorler: ['İlgilenen Personel', 'Taşıyan Personel'], Gorevler: ['Personel'], Mesai: ['Personel'], Eslesme: ['Eşleşme Personeli'] };
  // bir merkezde birden çok değerin aynı olabildiği anahtarlar: birleşik dosyada merkez koduyla önlenir
  var ANAHTAR = { 'Kayıt No': 1, 'Görev No': 1, 'Harcama No': 1, 'Yükleme No': 1, 'Eşleşme No': 1 };

  /* ---------------- merkez paketi ----------------
   * c: PB.tablolar bağlamı (state, D, pool, hrows, yrows, es, today, kaynak, surum) · opt: { personelAdlari } */
  TG.paket = function (c, opt) {
    opt = opt || {};
    var M = DT.MERKEZ, T = root.PB.tablolar(Object.assign({}, c, { merkezKod: M.kod }), { adlar: false });
    var byAd = {}; T.forEach(function (t) { byAd[t.ad] = t; });
    // personel takma adları: listedeki sırayla (liste dışı adlar sona, alfabetik)
    var liste = ((c.state && c.state.lists && c.state.lists.personel) || []).map(function (n) { return S(n).trim().toLocaleUpperCase('tr'); }).filter(Boolean);
    var takma = {}, sira = 0;
    var takmaAd = function (v) {
      if (opt.personelAdlari) return S(v);
      var parcalar = S(v).split(/\s*[\/,;]\s*/).map(function (p) { return p.trim(); }).filter(Boolean);
      if (!parcalar.length) return '';
      return parcalar.map(function (p) {
        var k = p.toLocaleUpperCase('tr');
        if (!takma[k]) { sira++; takma[k] = 'Personel ' + (sira < 10 ? '0' : '') + sira; }
        return takma[k];
      }).join(' / ');
    };
    liste.forEach(function (k) { takmaAd(k); });
    var out = {};
    TG.TABLOLAR.forEach(function (ad) {
      var t = byAd[ad];
      if (!t) return;
      var cik = CIKAR[ad] || [], pers = PERSONEL[ad] || [];
      var tut = [], sut = [];
      t.sutunlar.forEach(function (k, j) { if (cik.indexOf(k.ad) < 0) { tut.push(j); sut.push([k.ad, k.tur]); } });
      var persJ = sut.map(function (k, j) { return pers.indexOf(k[0]) >= 0 ? j : -1; }).filter(function (j) { return j >= 0; });
      out[ad] = {
        sutunlar: sut,
        satirlar: t.satirlar.map(function (r) {
          var y = tut.map(function (j) { var v = r[j]; return v === undefined ? null : v; });
          persJ.forEach(function (j) { y[j] = takmaAd(y[j]); });
          return y;
        })
      };
    });
    var simdi = new Date();
    return {
      tur: TG.TUR, surum: TG.SURUM,
      merkez: { kod: M.kod, ad: M.ad, birim: M.birim, il: M.il, gvm: M.gvm },
      olusturma: simdi.toISOString(), veriGunu: c.today, uygulama: S(c.surum), kaynak: S(c.kaynak),
      kvkk: { kisisel: false, personel: opt.personelAdlari ? 'ad' : 'takma' },
      tablolar: out
    };
  };

  /** okunan nesne geçerli bir merkez paketi mi · { ok, hata } */
  TG.dogrula = function (p) {
    if (!p || typeof p !== 'object' || p.tur !== TG.TUR) return { ok: false, hata: 'Merkez paketi değil' };
    if (!(p.surum >= 1)) return { ok: false, hata: 'Paket sürümü okunamadı' };
    if (p.surum > TG.SURUM) return { ok: false, hata: 'Paket daha yeni bir uygulama sürümüyle hazırlanmış; uygulamayı güncelleyin' };
    if (!p.merkez || !/^[A-Z0-9]{1,12}$/.test(S(p.merkez.kod))) return { ok: false, hata: 'Merkez kodu yok' };
    if (!p.tablolar || typeof p.tablolar !== 'object') return { ok: false, hata: 'Tablolar yok' };
    var bad = Object.keys(p.tablolar).filter(function (k) {
      var t = p.tablolar[k];
      return !t || !Array.isArray(t.sutunlar) || !Array.isArray(t.satirlar) || t.satirlar.some(function (r) { return !Array.isArray(r) || r.length !== t.sutunlar.length; });
    });
    if (bad.length) return { ok: false, hata: 'Bozuk tablo: ' + bad.join(', ') };
    if (!isNum(p.veriGunu)) return { ok: false, hata: 'Veri günü yok' };
    return { ok: true };
  };
  /** metinden paket (JSON) · { paket } ya da { hata } */
  TG.oku = function (metin) {
    var p;
    try { p = JSON.parse(S(metin)); } catch (e) { return { hata: 'JSON okunamadı' }; }
    var d = TG.dogrula(p);
    return d.ok ? { paket: p } : { hata: d.hata };
  };

  /* ---------------- Türkiye modeli ----------------
   * paketler: [paket] · from, to: dönem (seri gün, ikisi dahil) · today: bugün */
  function kol(t, ad) { if (!t) return -1; for (var j = 0; j < t.sutunlar.length; j++) if (t.sutunlar[j][0] === ad) return j; return -1; }
  function satirlar(p, ad) { var t = p.tablolar[ad]; return t ? t.satirlar : []; }
  function okuyucu(p, ad) {
    var t = p.tablolar[ad];
    return function (r, sutun) { var j = kol(t, sutun); return j < 0 ? null : r[j]; };
  }
  var ICINDE = function (v, a, b) { return isNum(v) && v >= a && v <= b; };
  TG.SUREC = ['Beklemede', 'Donör Randevu Alındı', 'Numune Alındı', 'DTL Teslim Edildi'];
  TG.TIP = ['Düşük Riskli', 'Orta Riskli', 'Yüksek Riskli'];
  TG.KATEGORI = ['Ulaşım', 'Konaklama', 'Yemek', 'Akaryakıt / Otopark', 'Diğer'];
  TG.GOREV = ['Sağlık kontrolü', 'Aşı', 'Toplama', 'Ürün taşıma', 'Hastane yatış'];

  TG.merkezOzet = function (p, from, to, today) {
    var o = { kod: p.merkez.kod, ad: S(p.merkez.ad), il: S(p.merkez.il), gvm: S(p.merkez.gvm), veriGunu: p.veriGunu, olusturma: p.olusturma, uygulama: S(p.uygulama),
      gecikme: isNum(p.veriGunu) ? today - p.veriGunu : null };
    // --- donör süreci ---
    var D = okuyucu(p, 'Donorler'), dl = satirlar(p, 'Donorler');
    o.donorKayit = dl.length; o.sk = 0; o.toplama = 0; o.aktif = 0; o.durdu = 0; o.yurtDisi = 0; o.sehirDisi = 0; o.kemik = 0;
    var ttT = 0, ttN = 0, stT = 0, stN = 0;
    dl.forEach(function (r) {
      var sk = D(r, 'Sağlık Kontrolü Tarihi'), top = D(r, 'Toplama Tarihi'), durdu = D(r, 'Süreç Durdu') === 'Evet';
      if (ICINDE(sk, from, to) && sk <= p.veriGunu && !durdu) o.sk++;
      if (D(r, 'Toplama Yapıldı') === 'Evet' && ICINDE(top, from, to)) {
        o.toplama++;
        if (D(r, 'Yurt Dışı') === 'Evet') o.yurtDisi++;
        if (D(r, 'Şehir İçi') === 'Hayır') o.sehirDisi++;
        if (/kemik/i.test(S(D(r, 'Yöntem')))) o.kemik++;
        var g = D(r, 'Talepten Toplamaya Gün'); if (isNum(g)) { ttT += g; ttN++; }
        var g2 = D(r, 'Sağlık Kontrolünden Toplamaya Gün'); if (isNum(g2)) { stT += g2; stN++; }
      }
      if (D(r, 'Süreç Sürüyor') === 'Evet' && !durdu) o.aktif++;
      var dt = D(r, 'Durma Tarihi');
      if (durdu && (ICINDE(dt, from, to) || (!isNum(dt) && ICINDE(sk, from, to)))) o.durdu++;
    });
    o.talepTopOrt = ttN ? ttT / ttN : null; o.skTopOrt = stN ? stT / stN : null;
    // --- eşleşme ---
    var E = okuyucu(p, 'Eslesme'), el = satirlar(p, 'Eslesme').filter(function (r) { return S(E(r, 'Devir Durumu')).toLocaleUpperCase('tr') !== 'DEVİR YAPILAN GVM'; });
    o.esYuklu = !!p.tablolar.Eslesme && el.length > 0;
    o.talep = 0; o.surec = [0, 0, 0, 0, 0]; o.tip = [0, 0, 0, 0]; o.dtl = 0; o.nakil = 0; o.vazgecti = 0; o.inaktivasyon = 0; o.acik = 0; o.acikYuksek = 0;
    var tdT = 0, tdN = 0;
    el.forEach(function (r) {
      var talep = E(r, 'Talep Tarihi'), dtl = E(r, 'DTL Teslim Tarihi'), sur = S(E(r, 'Donör Süreci')), tip = S(E(r, 'Donör Tipi')), son = S(E(r, 'Sonuç')); if (root.ES && root.ES.sonuc) son = root.ES.sonuc({ durum: son, neden: E(r, 'Neden') });
      var si = TG.SUREC.indexOf(sur), ti = TG.TIP.indexOf(tip);
      if (ICINDE(talep, from, to)) {
        o.talep++;
        o.surec[si < 0 ? 4 : si]++;
        o.tip[ti < 0 ? 3 : ti]++;
        if (/^nakil$/i.test(son)) o.nakil++;
        if (/vazge[çc]|ba[ğg][ıi][şs][çc][ıi] kaynakl/i.test(son)) o.vazgecti++;   // tek başlık: Vazgeçme (önceki sürümlerin paketlerinde üç ayrı ad)
        if (/sistem inaktivasyonu/i.test(son)) o.inaktivasyon++;
      }
      if (ICINDE(dtl, from, to)) { o.dtl++; if (isNum(talep) && dtl >= talep) { tdT += dtl - talep; tdN++; } }
      if (isNum(talep) && si >= 0 && si < 3 && !son) { o.acik++; if (ti === 2) o.acikYuksek++; }
    });
    o.talepDtlOrt = tdN ? tdT / tdN : null;
    o.vazOran = o.talep ? o.vazgecti / o.talep : null;
    // --- mali ---
    var H = okuyucu(p, 'Harcama');
    o.harcama = 0; o.kategori = TG.KATEGORI.map(function () { return 0; });
    var hDonor = {};
    satirlar(p, 'Harcama').forEach(function (r) {
      var t = H(r, 'Tarih'), v = H(r, 'Tutar');
      if (!ICINDE(t, from, to) || !isNum(v)) return;
      o.harcama += v;
      var ki = TG.KATEGORI.indexOf(S(H(r, 'Kategori'))); o.kategori[ki < 0 ? 4 : ki] += v;
      var k = S(H(r, 'Kayıt No')); if (k) hDonor[k] = 1;
    });
    o.harcamaDonor = Object.keys(hDonor).length;
    o.donorBasi = o.harcamaDonor ? o.harcama / o.harcamaDonor : null;
    var Y = okuyucu(p, 'YemekKarti');
    o.yemek = 0;
    satirlar(p, 'YemekKarti').forEach(function (r) { var t = Y(r, 'Tarih'), v = Y(r, 'Yükleme Tutarı'); if (ICINDE(t, from, to) && isNum(v)) o.yemek += v; });
    // --- mesai: kişi başına dönem toplamı: en çok(0, tatil dışı net − zorunlu) + tatil mesaisi ---
    var MS = okuyucu(p, 'Mesai'), kisi = {};
    satirlar(p, 'Mesai').forEach(function (r) {
      var t = MS(r, 'Tarih'); if (!ICINDE(t, from, to)) return;
      var k = S(MS(r, 'Personel')) || '?', z = kisi[k] || (kisi[k] = { net: 0, zor: 0, tatil: 0 });
      if (isNum(MS(r, 'Net Saat'))) z.net += MS(r, 'Net Saat');
      if (isNum(MS(r, 'Zorunlu Saat'))) z.zor += MS(r, 'Zorunlu Saat');
      if (isNum(MS(r, 'Tatil Mesaisi Saat'))) z.tatil += MS(r, 'Tatil Mesaisi Saat');
    });
    o.personel = Object.keys(kisi).length; o.netSaat = 0; o.fazlaSaat = 0;
    Object.keys(kisi).forEach(function (k) { var z = kisi[k]; o.netSaat += z.net; o.fazlaSaat += Math.max(0, z.net - z.tatil - z.zor) + z.tatil; });
    o.mesaiVar = !!satirlar(p, 'Mesai').length;
    // --- iş yükü (görevler) ---
    var G = okuyucu(p, 'Gorevler');
    o.gorev = TG.GOREV.map(function () { return 0; }); o.gorevTop = 0;
    satirlar(p, 'Gorevler').forEach(function (r) {
      if (!ICINDE(G(r, 'Tarih'), from, to)) return;
      var gi = TG.GOREV.indexOf(S(G(r, 'Görev'))); if (gi >= 0) o.gorev[gi]++; o.gorevTop++;
    });
    return o;
  };

  // son 12 ay (bugünün ayı dahil): toplama, eşleşme talebi, DTL teslimi, harcama
  TG.aylik = function (paketler, today) {
    var bp = DT.parts(today), bAy = bp.y * 12 + bp.m - 1, ad = [], bos = function () { return [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; };
    for (var q = 11; q >= 0; q--) { var ky = bAy - q; ad.push(DT.AYLAR[ky % 12].slice(0, 3) + ' ' + String(Math.floor(ky / 12)).slice(2)); }
    var i12 = function (t) { if (!isNum(t)) return -1; var p = DT.parts(t), i = 11 - (bAy - (p.y * 12 + p.m - 1)); return i >= 0 && i < 12 ? i : -1; };
    var A = { ad: ad, toplama: bos(), talep: bos(), dtl: bos(), harcama: bos(), merkez: {} };
    paketler.forEach(function (p) {
      var m = A.merkez[p.merkez.kod] = { toplama: bos(), talep: bos(), dtl: bos(), harcama: bos() };
      var D = okuyucu(p, 'Donorler');
      satirlar(p, 'Donorler').forEach(function (r) { if (D(r, 'Toplama Yapıldı') !== 'Evet') return; var i = i12(D(r, 'Toplama Tarihi')); if (i >= 0) { A.toplama[i]++; m.toplama[i]++; } });
      var E = okuyucu(p, 'Eslesme');
      satirlar(p, 'Eslesme').forEach(function (r) {
        if (S(E(r, 'Devir Durumu')).toLocaleUpperCase('tr') === 'DEVİR YAPILAN GVM') return;
        var i = i12(E(r, 'Talep Tarihi')); if (i >= 0) { A.talep[i]++; m.talep[i]++; }
        var j = i12(E(r, 'DTL Teslim Tarihi')); if (j >= 0) { A.dtl[j]++; m.dtl[j]++; }
      });
      var H = okuyucu(p, 'Harcama');
      satirlar(p, 'Harcama').forEach(function (r) { var i = i12(H(r, 'Tarih')), v = H(r, 'Tutar'); if (i >= 0 && isNum(v)) { A.harcama[i] += v; m.harcama[i] += v; } });
    });
    return A;
  };

  var TOPLANAN = ['donorKayit', 'sk', 'toplama', 'aktif', 'durdu', 'yurtDisi', 'sehirDisi', 'kemik', 'talep', 'dtl', 'nakil', 'vazgecti', 'inaktivasyon', 'acik', 'acikYuksek',
    'harcama', 'harcamaDonor', 'yemek', 'personel', 'netSaat', 'fazlaSaat', 'gorevTop'];
  TG.model = function (paketler, from, to, today) {
    var M = paketler.map(function (p) { return TG.merkezOzet(p, from, to, today); }).sort(function (a, b) { return a.ad.localeCompare(b.ad, 'tr'); });
    var top = { kod: 'TR', ad: 'Türkiye geneli' };
    TOPLANAN.forEach(function (k) { top[k] = M.reduce(function (a, o) { return a + (o[k] || 0); }, 0); });
    ['surec', 'tip', 'kategori', 'gorev'].forEach(function (k) {
      top[k] = M.length ? M[0][k].map(function (_, i) { return M.reduce(function (a, o) { return a + (o[k][i] || 0); }, 0); }) : [];
    });
    // ortalamalar: merkezlerin ağırlıklı ortalaması (kayıt sayısıyla)
    var agirlik = function (alan, n) { var s = 0, w = 0; M.forEach(function (o) { if (o[alan] != null && o[n]) { s += o[alan] * o[n]; w += o[n]; } }); return w ? s / w : null; };
    top.talepTopOrt = agirlik('talepTopOrt', 'toplama');
    top.talepDtlOrt = agirlik('talepDtlOrt', 'dtl');
    top.donorBasi = top.harcamaDonor ? top.harcama / top.harcamaDonor : null;
    top.vazOran = top.talep ? top.vazgecti / top.talep : null;
    var eski = M.filter(function (o) { return o.gecikme != null && o.gecikme > 2; });
    return { merkezler: M, top: top, eski: eski, aylik: TG.aylik(paketler, today), from: from, to: to };
  };

  /* ---------------- Türkiye geneli Power BI dosyası ----------------
   * Bütün merkezlerin tabloları alt alta; ilk iki sütun Merkez Kodu ve Merkez. Kayıt No gibi anahtarlar merkez koduyla
   * önlenir (OABKM:…), tablolar arası bağlantı bozulmaz. Ayrıca Merkezler, Takvim, Bilgi ve Sozluk. */
  TG.pbTablolar = function (paketler, today) {
    var tablo = function (ad, aciklama, sutunlar) { return { ad: ad, sayfa: ad, aciklama: aciklama, sutunlar: sutunlar.map(function (k) { return { ad: k[0], tur: k[1], aciklama: k[2] || '' }; }), satirlar: [] }; };
    var ACK = { Donorler: 'Her satır bir donör süreci (merkez paketlerinden).', Gorevler: 'Planlanan ve yapılan görevler.', Harcama: 'Donör harcamaları.',
      YemekKarti: 'Yemek kartı yüklemeleri.', Mesai: 'Personelin günlük çalışma saatleri (personel takma adla).', Eslesme: 'Eşleşme kayıtları (bağışçı bilgisi yok).' };
    var T = [], tarihler = [today];
    TG.TABLOLAR.forEach(function (ad) {
      var sut = [], tur = {};
      paketler.forEach(function (p) { var t = p.tablolar[ad]; if (t) t.sutunlar.forEach(function (k) { if (!(k[0] in tur)) { tur[k[0]] = k[1]; sut.push(k[0]); } }); });
      var tb = tablo(ad, ACK[ad] || '', [['Merkez Kodu', 'm', 'Bölge kan merkezi'], ['Merkez', 'm', '']].concat(sut.map(function (k) { return [k, tur[k], ANAHTAR[k] ? 'Merkez koduyla benzersiz' : '']; })));
      paketler.forEach(function (p) {
        var t = p.tablolar[ad]; if (!t) return;
        var j = sut.map(function (k) { return kol(t, k); }), kod = p.merkez.kod;
        t.satirlar.forEach(function (r) {
          tb.satirlar.push([kod, S(p.merkez.ad)].concat(j.map(function (x, q) {
            var v = x < 0 ? null : r[x], k = sut[q];
            if (ANAHTAR[k] && v != null && v !== '') return kod + ':' + v;
            if (tur[k] === 't' && isNum(v)) tarihler.push(v);
            return v === undefined ? null : v;
          })));
        });
      });
      T.push(tb);
    });
    var mt = tablo('Merkezler', 'Her satır bir bölge kan merkezi paketi.', [['Merkez Kodu', 'm', 'Benzersiz'], ['Merkez', 'm', ''], ['Birim', 'm', ''], ['İl', 'm', 'Merkez ili'], ['GVM', 'm', ''],
      ['Veri Günü', 't', 'Paketin hazırlandığı gün'], ['Paket Zamanı', 'm', ''], ['Gecikme Gün', 's', 'Bugünden kaç gün eski'], ['Uygulama Sürümü', 'm', ''], ['Personel Adları', 'm', 'Takma ad ya da gerçek ad']]);
    paketler.forEach(function (p) {
      var z = new Date(p.olusturma), iki = function (n) { return (n < 10 ? '0' : '') + n; };
      mt.satirlar.push([p.merkez.kod, S(p.merkez.ad), S(p.merkez.birim), S(p.merkez.il), S(p.merkez.gvm), p.veriGunu,
        isNaN(z) ? '' : iki(z.getDate()) + '.' + iki(z.getMonth() + 1) + '.' + z.getFullYear() + ' ' + iki(z.getHours()) + ':' + iki(z.getMinutes()),
        today - p.veriGunu, S(p.uygulama), p.kvkk && p.kvkk.personel === 'ad' ? 'Gerçek ad' : 'Takma ad']);
    });
    var tk = tablo('Takvim', 'Tarih tablosu (Tarih sütunu olay tablolarıyla bağlantılı).', [['Tarih', 't', 'Benzersiz'], ['Yıl', 's', ''], ['Ay No', 's', ''], ['Ay', 'm', ''], ['Yıl-Ay', 'm', 'YYYY-AA'],
      ['Çeyrek', 'm', ''], ['Gün No', 's', 'Pazartesi 1'], ['Hafta İçi', 'e', '']]);
    var y0 = DT.year(Math.min.apply(null, tarihler)), y1 = Math.max(DT.year(Math.max.apply(null, tarihler)), DT.year(today));
    if (y1 - y0 > 40) y0 = y1 - 40;
    for (var g = DT.serial(y0, 1, 1), son = DT.serial(y1, 12, 31); g <= son; g++) {
      var pp = DT.parts(g), wd = DT.weekday(g);
      tk.satirlar.push([g, pp.y, pp.m, DT.AYLAR[pp.m - 1], pp.y + '-' + (pp.m < 10 ? '0' : '') + pp.m, 'Ç' + Math.ceil(pp.m / 3), wd, wd <= 5 ? 'Evet' : 'Hayır']);
    }
    T.push(mt, tk);
    var bi = tablo('Bilgi', 'Dosyanın kaynağı.', [['Bilgi', 'm', ''], ['Değer', 'm', '']]);
    bi.satirlar.push(['Kaynak', 'Donör Takip · Türkiye geneli (merkez paketleri)'], ['Veri günü', DT.fmt(today)], ['Merkez sayısı', String(paketler.length)],
      ['Kişisel bilgi', 'Yok: ad, telefon, açıklama, donör no, hasta kodu, unit no ve kilo paketlere girmez']);
    T.forEach(function (x) { bi.satirlar.push([x.ad + ' satır sayısı', String(x.satirlar.length)]); });
    var sz = tablo('Sozluk', 'Tabloların ve sütunların açıklaması.', [['Tablo', 'm', ''], ['Sütun', 'm', ''], ['Tür', 'm', ''], ['Açıklama', 'm', '']]);
    var TUR = { m: 'Metin', e: 'Evet / Hayır', t: 'Tarih', s: 'Tam sayı', o: 'Ondalık sayı', p: 'Tutar (₺)' };
    T.concat([bi]).forEach(function (x) { sz.satirlar.push([x.ad, '(tablo)', '', x.aciklama]); x.sutunlar.forEach(function (k) { sz.satirlar.push([x.ad, k.ad, TUR[k.tur] || '', k.aciklama]); }); });
    return T.concat([bi, sz]);
  };
  TG.pbOlustur = function (paketler, today) {
    return Promise.resolve().then(function () { return root.PB.dosyalar(TG.pbTablolar(paketler, today)); })
      .then(function (files) { return root.XLSXIO.zipAsync(files); });
  };

  root.TG = TG;
})(typeof window !== 'undefined' ? window : this);
