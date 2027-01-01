/*
 * Donör Takip · Power BI veri dosyası
 *
 * Uygulamadaki verileri Power BI'ın doğrudan okuyacağı bir Excel dosyasına yazar: her konu bir Excel tablosu
 * (Donorler, Gorevler, Harcama, YemekKarti, Mesai, Eslesme, NakilPlan, Takvim, Personel), ayrıca Bilgi ve Sozluk.
 *  - İlk satır başlık; tarihler gerçek tarih, tutarlar sayı: Power BI türleri kendisi tanır.
 *  - Sütun adları bilerek seçildi: Power BI ilişkileri kendiliğinden kurar
 *    (Donorler[Kayıt No] → diğer tablolar; Takvim[Tarih] → Gorevler, Harcama, YemekKarti, Mesai; Personel[Personel] → Gorevler, Mesai).
 *  - Sütun adları ve tablo adları sabittir; yeni sütun yalnız sona eklenir (Power BI raporları bozulmaz).
 *  - KVKK: ad soyad, telefon ve serbest açıklamalar ancak istenirse eklenir (opt.adlar).
 * Telefonda da bilgisayarda da aynı dosya üretilir.
 */
(function (root) {
  'use strict';
  var DT = root.DT, PB = {};
  PB.DUZEN = 1;                         // dosya düzeni sürümü (sütun kaldırılırsa artar)
  PB.DOSYA = 'DonorTakip_PowerBI.xlsx';
  var S = function (v) { return v == null ? '' : String(v); };
  var bos = function (v) { return v == null || v === ''; };
  var evet = function (b) { return b ? 'Evet' : 'Hayır'; };
  var esUp = function (v) { return S(v).trim().toLocaleUpperCase('tr'); };
  var esV = function (v) { var s = S(v).trim(); return s === '' || esUp(s) === 'SEÇİNİZ' ? '' : s; };
  var hhmm = function (dk) { if (dk == null || isNaN(dk)) return ''; dk = Math.round(dk) % 1440; return (dk < 600 ? '0' : '') + Math.floor(dk / 60) + ':' + (dk % 60 < 10 ? '0' : '') + (dk % 60); };
  var saat = function (dk) { return dk == null || isNaN(dk) ? null : Math.round(dk / 60 * 100) / 100; };
  var AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  var GUNLER = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
  var GOREV = { sk: 'Sağlık kontrolü', asi: 'Aşı', top: 'Toplama', tas: 'Ürün taşıma', yat: 'Hastane yatış' };

  // sütun türleri: m metin · e Evet/Hayır · t tarih · s tam sayı · o ondalık · p tutar (₺)
  function tablo(ad, sayfa, aciklama, sutunlar) {
    return { ad: ad, sayfa: sayfa, aciklama: aciklama, sutunlar: sutunlar.map(function (c) { return { ad: c[0], tur: c[1], aciklama: c[2] || '' }; }), satirlar: [] };
  }

  /* ---------------- tablolar ----------------
   * c: { state, D, pool, hrows, yrows, es, today, kaynak, surum }  · opt: { adlar }
   */
  PB.tablolar = function (c, opt) {
    opt = opt || {};
    var st = c.state, D = c.D || [], t = c.today, L = st.lists || {}, adlar = !!opt.adlar;
    var tarihler = [t], tarihEkle = function (v) { if (v != null && isFinite(v)) tarihler.push(v); return v; };
    var kayitli = D.filter(function (x) { return (S(x.d.hk) + S(x.d.ad)).trim() !== ''; });

    // eşleşme kaydı: donör numarasıyla (uygulamadaki gibi)
    var es = c.es && c.es.kayitlar ? c.es : null, dizin = es && root.ES ? root.ES.unitDizin(es) : {};
    var esOf = function (x) { return es && root.ES ? root.ES.donorKaydi(dizin, x.d, t) : null; };
    var esKayit = {};

    /* --- Donorler --- */
    var dn = tablo('Donorler', 'Donörler', 'Her satır bir donör kaydı (süreç). Kayıt No diğer tablolarla bağlantı anahtarıdır.', [
      ['Kayıt No', 'm', 'Uygulamadaki kayıt anahtarı (benzersiz; bir kişinin her süreci ayrı kayıt)'], ['Donör No', 'm', 'TÜRKÖK donör numarası'], ['Hasta Kodu', 'm', 'Hasta kodu'],
      ['Kişi No', 'm', 'Aynı kişinin bütün süreçlerinde aynı (donör numarasının ilk 12 rakamı). Kişi sayısı için Ayrı say (DISTINCTCOUNT)'], ['Kişinin Süreç Sırası', 's', '1 = kişinin ilk süreci']]
      .concat(adlar ? [['Ad Soyad', 'm', 'Donörün adı soyadı (kişisel veri)'], ['Telefon', 'm', 'Telefon (kişisel veri)'], ['Açıklama', 'm', 'Kayıttaki açıklama (kişisel veri içerebilir)']] : [])
      .concat([
        ['İkamet İl', 'm', 'İkamet ili'], ['Ankara İçi', 'e', 'İkamette Ankara geçiyor mu (eski sütun; merkezden bağımsız şehir içi bilgisi: Şehir İçi)'], ['Hastane', 'm', 'Sağlık kontrolü / toplama hastanesi'], ['Yöntem', 'm', 'Periferik / kemik iliği'],
        ['Durum', 'm', 'Uygulamadaki durum'], ['Aşama', 'm', 'Süreçteki aşama (eşleşme, sağlık kontrolü, aşı, toplama, son izlem, paylaşım ve arşiv, tamamlandı, süreç durdu)'],
        ['Süreç Durdu', 'e', 'İptal, red, erteleme, vazgeçme ya da hasta ex'], ['Durma Nedeni', 'm', 'Süreç durduysa nedeni'], ['Durma Tarihi', 't', 'Süreç durduysa tarihi (girildiyse)'],
        ['Sağlık Kontrolü Tarihi', 't', ''], ['Aşı Başlangıç Tarihi', 't', 'Hesaplanan ya da elle girilen'], ['Aşı Gün Sayısı', 's', ''], ['Aşı Yok', 'e', 'Kemik iliği ya da elle "aşı yok"'],
        ['Şehir Dışında Aşı', 'e', 'Dozların bir kısmı kendi ilinde yapıldı'], ['Toplama Tarihi', 't', 'Kök hücre toplama tarihi'], ['Toplama Yapıldı', 'e', 'Toplama tarihi geçti ve süreç durmadı'],
        ['Toplama Yılı', 's', ''], ['Toplama Ayı', 'm', 'YYYY-AA'], ['Son İzlem Tarihi', 't', 'Toplamadan 20 gün sonra ya da elle'],
        ['Nakil Merkezi', 'm', 'Ürünün gittiği merkez'], ['Nakil Şehri', 'm', ''], ['Yurt Dışı', 'e', 'Ürün yurt dışına gitti'], ['Ülke', 'm', 'Yurt dışıysa ülke'],
        ['İlgilenen Personel', 'm', ''], ['Taşıyan Personel', 'm', ''], ['Ulaşım', 'm', 'Donörün ulaşım türü'], ['Konaklama', 'm', ''], ['Kilo', 'o', 'Açıklamadan okunan kilo (kg)'],
        ['DLİ', 'e', 'Açıklamada DLİ yazıyor'], ['IDM', 'e', ''], ['IDM Başlangıç', 't', ''], ['IDM Bitiş', 't', ''],
        ['Eşleşme Talep Tarihi', 't', 'Eşleşme tablosundan'], ['Eşleşme Oranı', 'm', ''], ['Eşleşme Hasta Türü', 'm', ''], ['Eşleşme Hasta Yaş Grubu', 'm', ''],
        ['Talepten Sağlık Kontrolüne Gün', 's', ''], ['Sağlık Kontrolünden Toplamaya Gün', 's', ''], ['Talepten Toplamaya Gün', 's', ''],
        ['Süreç Süresi Gün', 's', 'Süreç başından sonuna (sürüyorsa bugüne)'], ['Süreç Sürüyor', 'e', ''],
        ['Harcama Toplamı', 'p', 'Bu kayda bağlı harcamalar (₺)'], ['Yemek Kartı Toplamı', 'p', 'Bu kayda bağlı yemek kartı yüklemeleri (₺)'],
        ['Kontrol Notu', 'm', 'Uygulamanın bulduğu eksik / tutarsız bilgi'], ['Şehir İçi', 'e', 'İkamet merkez ilinde mi (merkez ili: Ayarlar › Merkez)']]));
    kayitli.forEach(function (x) {
      var d = x.d, r = null;
      try { r = DT.surec ? DT.surec(st, x, t, esOf(x), { esYuklu: !!es }) : null; } catch (e) { r = null; }
      var e = r && r.es ? r.es : esOf(x), z = (r && r.sure) || {};
      if (e && e.id && !esKayit[e.id]) esKayit[e.id] = d.id;
      var neden = x.hastaEx ? 'Hasta ex' : x.vazgec ? 'Vazgeçti' : x.red ? 'Red' : x.ertele ? 'Erteleme' : x.iptal ? 'İptal' : '';
      var p = d.top != null ? DT.parts(d.top) : null;
      var kk = S(x.kisiK);
      dn.satirlar.push([d.id, S(d.dno), S(d.hk), /^n:/.test(kk) ? kk.slice(2) : kk ? kk.charAt(0).toUpperCase() + kk.slice(1) : 'D:' + d.id, x.kisiSira || 1]
        .concat(adlar ? [S(d.ad), S(d.tel), S(d.aciklama)] : [])
        .concat([
          S(x.il), x.ankara === '' ? '' : evet(DT.has(d.ikamet, 'ankara')), S(d.hastane), S(d.yontem),
          S(x.durum), x.stopped ? 'Süreç durdu' : r ? S(r.asamaAd) : '', evet(x.stopped), neden, tarihEkle(d.durTarih != null ? d.durTarih : null),
          tarihEkle(d.sk), tarihEkle(x.asi), x.asi != null ? x.asiGun : null, evet(x.asiYok), evet(x.asiDisVar),
          tarihEkle(d.top), evet(d.top != null && d.top <= t && !x.stopped), p ? p.y : null, p ? p.y + '-' + (p.m < 10 ? '0' : '') + p.m : '', tarihEkle(x.sonIzlem),
          S(d.bolge), S(x.sehir), evet(x.yd === 1), S(x.ulke),
          S(d.personel), S(d.tasiyan), S(d.ulasim), S(d.konaklama), x.kg != null ? x.kg : null,
          evet(x.dli), evet(!!d.idm), tarihEkle(d.idmBas), tarihEkle(d.idmBit),
          tarihEkle(e && e.talep != null ? e.talep : null), e ? esV(e.oran).replace('\\', '/') : '', e ? esV(e.tur) : '', e ? esV(e.yas) : '',
          z.talepSk != null ? z.talepSk : null, z.skTop != null ? z.skTop : null, z.talepTop != null ? z.talepTop : null,
          z.toplam != null ? z.toplam : null, evet(!!z.suruyor),
          x.h ? x.h.toplam : null, x.yk ? x.yk.toplam : null, S(x.kontrol), x.ankara === '' ? '' : evet(x.ankara === 1)]));
    });

    /* --- Gorevler --- */
    var gv = tablo('Gorevler', 'Görevler', 'Planlanan ve yapılan görevler (sağlık kontrolü, aşı dozları, toplama, ürün taşıma, hastane yatış). Süreci duran donörlerin görevleri yoktur.', [
      ['Görev No', 'm', 'Benzersiz'], ['Kayıt No', 'm', 'Donorler tablosuna bağlantı'], ['Tarih', 't', 'Görevin günü'], ['Görev', 'm', 'Görev türü'], ['İşlem', 'm', 'Programda yazan işlem'],
      ['Personel', 'm', 'Görevi yapan personel'], ['Şehir Dışında', 'e', 'Doz donörün kendi ilinde'], ['Aşı Günü', 's', 'Kaçıncı aşı günü'], ['Yapıldı', 'e', 'Tarihi geçti']]);
    (c.pool || []).forEach(function (k) {
      var x = D[k.idx];
      if (!x || k.date == null) return;
      gv.satirlar.push([x.d.id + '|' + k.slot, x.d.id, tarihEkle(k.date), GOREV[k.kind] || S(k.kind), S(k.islem), S(k.pers), evet(!!k.dis), k.gun != null ? k.gun : null, evet(k.date < t)]);
    });

    /* --- Harcama --- */
    var hr = tablo('Harcama', 'Harcama', 'Donör harcamaları (Mali İşler).', [
      ['Harcama No', 'm', 'Benzersiz'], ['Kayıt No', 'm', 'Donorler tablosuna bağlantı (eşleşmediyse boş)'], ['Tarih', 't', ''], ['Tür', 'm', 'Uçak bileti, konaklama, yemek…'],
      ['Kategori', 'm', 'Ulaşım, Konaklama, Yemek, Akaryakıt / Otopark, Diğer'], ['Ulaşım Türü', 'm', ''], ['Muhasebe Kalemi', 'm', ''], ['Tutar', 'p', '₺'],
      ['Gece', 's', 'Konaklama gecesi'], ['Refakatçi', 'm', ''], ['Konum', 'm', 'Şehir içi / şehir dışı']].concat(adlar ? [['Not', 'm', 'Harcama notu (kişisel veri içerebilir)']] : []));
    (c.hrows || []).forEach(function (o, i) {
      var r = o.r || {};
      hr.satirlar.push([S(r.id) || 'H' + (i + 1), o.x ? o.x.d.id : '', tarihEkle(r.tarih != null ? r.tarih : null), S(r.detay), S(r.kategori), S(r.ulasim), S(r.kalem), o.tutar,
        r.gece != null && r.gece !== '' ? +r.gece : null, S(r.refakatci), S(o.konum)].concat(adlar ? [S(r.not)] : []));
    });

    /* --- YemekKarti --- */
    var yk = tablo('YemekKarti', 'Yemek Kartı', 'MetropolCard yemek kartı yüklemeleri.', [
      ['Yükleme No', 'm', 'Benzersiz'], ['Kayıt No', 'm', 'Donorler tablosuna bağlantı (bulunamadıysa boş)'], ['Tarih', 't', ''], ['Saat', 'm', ''], ['Yükleme Tutarı', 'p', '₺'],
      ['Tip', 'm', 'Yükleme tipi'], ['Yükleme Aşaması', 'm', 'Sağlık kontrolü, aşı + toplama, toplama süreci, diğer'], ['Donör Bulundu', 'e', '']].concat(adlar ? [['Kart Sahibi', 'm', 'Kartta yazan ad (kişisel veri)']] : []));
    (c.yrows || []).forEach(function (o, i) {
      var r = o.r || {};
      yk.satirlar.push(['Y' + (i + 1), o.x ? o.x.d.id : '', tarihEkle(r.tarih != null ? r.tarih : null), S(r.saat), o.tutar, S(r.tip), S(o.asama), evet(!!o.x)].concat(adlar ? [S(r.ad || r.kullanici)] : []));
    });

    /* --- Mesai --- */
    var ms = tablo('Mesai', 'Mesai', 'Personelin günlük çalışma saatleri (takip başlangıcından bugüne). Fazla mesai dönem toplamıyla hesaplanır: en çok(0, (Net Saat − Tatil Mesaisi Saat) − Zorunlu Saat) + Tatil Mesaisi Saat.', [
      ['Tarih', 't', ''], ['Personel', 'm', ''], ['Giriş', 'm', 'İlk giriş (SS:DD)'], ['Çıkış', 'm', 'Son çıkış (SS:DD)'], ['Brüt Saat', 'o', ''], ['Mola Saat', 'o', ''],
      ['Net Saat', 'o', 'Molasız çalışma'], ['Zorunlu Saat', 'o', 'O gün çalışılması gereken (izin düşülmüş); saati girilmemiş günde 0'], ['Tatil Mesaisi Saat', 'o', 'Resmi tatilde çalışılan'],
      ['İzin', 'm', 'İzin türü'], ['Görevde', 'e', 'Görevlendirme'], ['Yemek Hakkı', 's', ''], ['Kayıt Var', 'e', 'O gün saat ya da izin girildi']]);
    if (root.MS && st.mesai) {
      try {
        var mc = root.MS.ctx(st, t), kisiler = (mc.m.personel || []).slice();
        if (mc.bas != null) {
          for (var s = mc.bas; s <= t && s - mc.bas < 3700; s++) {
            kisiler.forEach(function (pr) {
              var g = root.MS.gun(mc, s, pr), kayit = !!(g.rec && root.MS.kayitDolu(g.rec));
              if (!kayit && !g.zorTam && !g.gorev) return;
              ms.satirlar.push([tarihEkle(s), pr, hhmm(g.ilk), hhmm(g.son), saat(g.brut), saat(g.mola), saat(g.net), saat(g.hes), saat(g.tatilNet),
                g.izin ? (root.MS.izinAd ? root.MS.izinAd(g.izin.t) : 'İzin') : '', evet(!!g.gorev), g.yemek || 0, evet(kayit)]);
            });
          }
        }
      } catch (e) { /* mesai yoksa boş */ }
    }

    /* --- Eslesme --- */
    var esT = tablo('Eslesme', 'Eşleşme', 'Eşleşme tablosundaki kayıtlar. Donör kaydıyla eşleşenlerde Kayıt No dolu.', [
      ['Eşleşme No', 'm', 'Benzersiz'], ['Kayıt No', 'm', 'Donorler tablosuna bağlantı (donör no ile)'], ['Bağışçı Unit No', 'm', '']]
      .concat(adlar ? [['Bağışçı Adı', 'm', 'Kişisel veri']] : [])
      .concat([['Cinsiyet', 'm', ''], ['GVM', 'm', 'Bağışta bulunulan KHBM (değerler kaynak tablolardaki yazılışıyla)'], ['KBM', 'm', 'Merkeze bağlı kan bağış merkezi'], ['Devir Durumu', 'm', ''], ['Devreden KHBM', 'm', ''], ['Devir Yapılan KHBM', 'm', ''],
        ['Alım Yeri', 'm', 'Ekip / sabit'], ['Oran', 'm', 'Eşleşme oranı'], ['Hasta Yaşı', 'm', 'Erişkin / pediatrik'], ['Hasta Tipi', 'm', 'TC vatandaşı, yurt dışı, sağlık turizmi'], ['Talep Tarihi', 't', ''], ['Talep Yılı', 's', ''],
        ['Devir Tarihi', 't', ''], ['Numune Tarihi', 't', 'Konfirmasyon numunesi'], ['Numune Durumu', 'm', ''], ['Sonuç', 'm', 'Eşleşme sonucu (nakil, serbest, vazgeçme…)'], ['Neden', 'm', 'Vazgeçme / inaktivasyon nedeni'],
        ['Eşleşme Personeli', 'm', 'İlgilenen personel'], ['Donör Süreci', 'm', 'Beklemede, Donör Randevu Alındı, Numune Alındı, DTL Teslim Edildi (numune alındı tarihi: Numune Tarihi)'], ['Randevu Alındı Tarihi', 't', ''], ['DTL Teslim Tarihi', 't', ''],
        ['Donör Tipi', 'm', 'Düşük, orta ya da yüksek riskli'],
        ['Bağışçının Eşleşme Sırası', 's', 'Aynı bağışçının (Bağışçı Unit No) kaçıncı eşleşmesi; 2 ve üstü mükerrer eşleşme'], ['Bağışçının Eşleşme Sayısı', 's', 'Aynı bağışçının toplam eşleşme sayısı (çift kayıtlar hariç)'],
        ['Hastanın Eşleşme Sayısı', 's', 'Aynı hasta koduyla yazılmış eşleşme sayısı; hasta kodu yazılmamışsa boş (hasta kodunun kendisi yazılmaz)'],
        ['Çift Kayıt', 'e', 'Aynı bağışçı aynı talep tarihiyle birden çok kez girilmiş'],
        ['Bağışçı Yaşı', 's', 'Talep yılı − doğum yılı (kayıttaki doğum tarihinden, yoksa Türkiye tablosundan; doğum tarihinin kendisi yazılmaz)'], ['Yaş Grubu', 'm', '18–24, 25–34, 35–44, 45–54, 55+ (Donör Profili ile aynı)'], ['Öğrenim Durumu', 'm', 'Bilgi İşlem bağışçı listesinden'],
        ['Kan Bağışı Grubu', 'm', 'Toplam kan bağışı: Hiç yok, 1, 2–4, 5–9, 10+'], ['Nüfus İli', 'm', 'Nüfusa kayıtlı il (güncel il adıyla)'],
        ['Numune Alan Personel', 'm', 'Konfirmasyon numunesini alan'], ['İkinci Numune Nedeni', 'm', 'Eksik Numune, Lipemik, Test Tekrarı, 2. Numune Talebi; ikinci numune yoksa boş'], ['İkinci Numune Tarihi', 't', ''],
        ['Red Durumu', 'm', 'Geçici Red, Kalıcı Red; red yoksa ya da girilmemişse boş (sonuçla birlikte yazılır, kayıt bir kez sayılır)'], ['Tıbbi Red', 'e', 'Nedeni Tıbbi Red olan eşleşme'], ['Geçici Red Bitişi', 't', 'Red tarihi + süre (ay)']]).concat(adlar ? [['Görüş', 'm', 'Serbest metin; kişisel veri içerebilir']] : []));
    if (es) {
      var mkS = root.ES.mukerrer(es, t).sira, DP = root.DP;
      // donör profili sütunları (js/profil.js ile aynı gruplar); bilgi yalnız Türkiye tablosundan ya da veri kaynağından gelen kayıtta vardır
      var profil = function (r) {
        var x = r.tr || {}, kd = root.KB ? root.KB.dogYil(r) : null, dy = kd != null ? kd : +x.dy > 1900 ? +x.dy : typeof x.dogT === 'number' ? DT.year(x.dogT) : null, y = dy != null && typeof r.talep === 'number' ? DT.year(r.talep) - dy : null;
        if (!DP) return [y, '', S(x.ogr), '', S(x.nufusIl)];
        var g = DP.yasGrup(y), d = x.donasyon == null || x.donasyon === '' || !isFinite(+x.donasyon) ? -1 : DP.donGrup(+x.donasyon);
        return [g < 0 ? null : y, g < 0 ? '' : DP.YAS[g], S(x.ogr), d < 0 ? '' : DP.DON[d], DP.ilAd(x.nufusIl)];
      };
      es.kayitlar.forEach(function (r, i) {
        esT.satirlar.push([S(r.id) || 'E' + (i + 1), esKayit[r.id] || '', esV(r.unit)].concat(adlar ? [esV(r.ad)] : []).concat([
          esV(r.cins), esV(r.gvm), esV(r.kbm), esV(r.devir), esV(r.devreden), esV(r.devirYapilan), esV(r.alim), esV(r.oran).replace('\\', '/'), root.ES.yasAd(r.yas), esV(r.tur),
          tarihEkle(typeof r.talep === 'number' ? r.talep : null), typeof r.talep === 'number' ? DT.year(r.talep) : null,
          tarihEkle(typeof r.devirT === 'number' ? r.devirT : null), tarihEkle(typeof r.numune === 'number' ? r.numune : null), esV(r.nDurum), root.ES.sonucAd(r.durum), root.ES.nedenAd(r.neden), esV(r.pers),
          root.ES.surecAd(r.surec), tarihEkle(typeof r.randevuT === 'number' ? r.randevuT : null), tarihEkle(typeof r.dtlT === 'number' ? r.dtlT : null), root.ES.tipAd(r.tip),
          (mkS[r.id] || {}).n || 1, (mkS[r.id] || {}).top || 1, mkS[r.id] && mkS[r.id].hk ? mkS[r.id].hn : null, evet(!!(mkS[r.id] && mkS[r.id].cift))]).concat(profil(r), [esV(r.numPers), root.ES.num2Ad(r.num2), tarihEkle(typeof r.num2T === 'number' ? r.num2T : null), root.ES.redDurum(r), evet(root.ES.tibbiMi(r)), tarihEkle(root.ES.redBitis(r))], adlar ? [esV(r.gorus)] : []));
      });
    }

    /* --- NakilPlan --- */
    var npT = tablo('NakilPlan', 'Nakil Planlama', 'Eşleşme kayıtlarının nakil planları (TÜRKÖK Nakil Planlama). Eşleşme No ile Eslesme tablosuna bağlanır.', [
      ['Eşleşme No', 'm', 'Eslesme tablosuna bağlantı'], ['Bağışçı Unit No', 'm', ''], ['İşlem Yapan', 'm', 'Aferez merkezi, bakanlık, Kızılay'], ['Muayene Tarihi', 't', ''],
      ['1. Muayene Tarihi', 't', ''], ['2. Muayene Tarihi', 't', ''], ['3. Muayene Tarihi', 't', ''], ['Hücre Kaynağı', 'm', 'Periferik kök hücre ya da kemik iliği'],
      ['Aferez İli', 'm', ''], ['1. Aferez İli', 'm', ''], ['İptal', 'e', 'İptal edilen satır'], ['Güncel Plan', 'e', 'Kaydın iptal edilmemiş, en son girilen satırı'],
      ['Giriş Tarihi', 't', 'Satırın uygulamaya girildiği gün'], ['İzin Belgesi', 'e', 'Bu satır için donör izin belgesi hazırlandı']].concat(adlar ? [['Not', 'm', 'Serbest metin; kişisel veri içerebilir']] : []));
    if (es && root.ES) {
      var tNum = function (v) { return typeof v === 'number' && isFinite(v) ? tarihEkle(v) : null; };
      es.kayitlar.forEach(function (r, i) {
        var son = root.ES.npSon(r);
        root.ES.npSirala(r.nakil || []).forEach(function (p) {
          var g = p.t != null && isFinite(p.t) ? new Date(+p.t) : null;
          npT.satirlar.push([S(r.id) || 'E' + (i + 1), esV(r.unit), S(p.yapan), tNum(p.muayene), tNum(p.m1), tNum(p.m2), tNum(p.m3), S(p.hucre), S(p.il), S(p.il1),
            evet(!!p.iptal), evet(p === son), g ? tarihEkle(DT.serial(g.getFullYear(), g.getMonth() + 1, g.getDate())) : null, evet(root.ES.izinDolu(p.izin))].concat(adlar ? [S(p.not)] : []));
        });
      });
    }

    /* --- Personel --- */
    var pr = tablo('Personel', 'Personel', 'Personel listesi (Gorevler ve Mesai tablolarıyla bağlantı).', [
      ['Personel', 'm', 'Benzersiz'], ['Listede', 'e', 'Uygulamanın personel listesinde'], ['Mesai Takibinde', 'e', '']]);
    var kisi = {}, liste = {}, mesaiK = {};
    var anah = function (n) { return S(n).trim().toLocaleUpperCase('tr'); };
    (L.personel || []).forEach(function (n) { if (S(n).trim()) { kisi[anah(n)] = kisi[anah(n)] || S(n).trim(); liste[anah(n)] = 1; } });
    try { ((st.mesai && st.mesai.personel) || []).forEach(function (n) { if (S(n).trim()) { kisi[anah(n)] = kisi[anah(n)] || S(n).trim(); mesaiK[anah(n)] = 1; } }); } catch (e) { /* yok */ }
    gv.satirlar.forEach(function (r) { if (S(r[5]).trim() && !kisi[anah(r[5])]) kisi[anah(r[5])] = S(r[5]).trim(); });
    // Görev ve Mesai'deki yazımı Personel tablosundakiyle birleştir (büyük/küçük harf)
    gv.satirlar.forEach(function (r) { if (S(r[5]).trim()) r[5] = kisi[anah(r[5])]; });
    ms.satirlar.forEach(function (r) { if (!kisi[anah(r[1])]) kisi[anah(r[1])] = S(r[1]).trim(); r[1] = kisi[anah(r[1])]; });
    Object.keys(kisi).sort(function (a, b) { return a.localeCompare(b, 'tr'); }).forEach(function (k) { pr.satirlar.push([kisi[k], evet(!!liste[k]), evet(!!mesaiK[k])]); });

    /* --- Takvim --- */
    var tk = tablo('Takvim', 'Takvim', 'Tarih tablosu: Tarih sütunu Gorevler, Harcama, YemekKarti ve Mesai ile bağlantılıdır. Yılları tam kapsar.', [
      ['Tarih', 't', 'Benzersiz'], ['Yıl', 's', ''], ['Ay No', 's', ''], ['Ay', 'm', ''], ['Yıl-Ay', 'm', 'YYYY-AA'], ['Çeyrek', 'm', 'Ç1–Ç4'], ['Hafta No', 's', 'ISO hafta'],
      ['Hafta Başı', 't', 'Haftanın pazartesisi'], ['Gün No', 's', 'Pazartesi 1 … Pazar 7'], ['Gün', 'm', ''], ['Hafta İçi', 'e', ''], ['Resmi Tatil', 'm', 'Tatilin adı'],
      ['İş Günü', 'e', 'Hafta içi ve tam gün tatil değil'], ['Bugünden Fark Gün', 's', 'Geçmiş eksi, gelecek artı (dosyanın oluştuğu güne göre)']]);
    var min = Math.min.apply(null, tarihler), max = Math.max.apply(null, tarihler);
    var y0 = DT.year(min), y1 = Math.max(DT.year(max), DT.year(t));
    if (y1 - y0 > 40) y0 = y1 - 40;
    var hol = DT.holidayMap(L);
    for (var g = DT.serial(y0, 1, 1), son = DT.serial(y1, 12, 31); g <= son; g++) {
      var pp = DT.parts(g), wd = DT.weekday(g);
      tk.satirlar.push([g, pp.y, pp.m, AYLAR[pp.m - 1], pp.y + '-' + (pp.m < 10 ? '0' : '') + pp.m, 'Ç' + Math.ceil(pp.m / 3), isoHafta(g), g - wd + 1, wd, GUNLER[wd - 1],
        evet(wd <= 5), S(hol[g]), evet(DT.haftaIci ? DT.haftaIci(L, g) : wd <= 5 && !hol[g]), g - t]);
    }

    /* --- Merkez Kodu: Türkiye geneli birleştirme için her olay tablosunun sonunda (sütun yalnız sona eklenir) --- */
    var mk = S(c.merkezKod || (DT.MERKEZ && DT.MERKEZ.kod));
    [dn, gv, hr, yk, ms, esT, npT].forEach(function (tb) {
      tb.sutunlar.push({ ad: 'Merkez Kodu', tur: 'm', aciklama: 'Bölge kan merkezinin kodu (Türkiye geneli dosyalar birleştirilirken)' });
      tb.satirlar.forEach(function (r) { r.push(mk); });
    });

    /* --- Bilgi ve Sözlük --- */
    var T = [dn, gv, hr, yk, ms, esT, npT, tk, pr];
    var bi = tablo('Bilgi', 'Bilgi', 'Dosyanın kaynağı ve oluşturma zamanı.', [['Bilgi', 'm', ''], ['Değer', 'm', '']]);
    var simdi = new Date(), iki = function (n) { return (n < 10 ? '0' : '') + n; };
    bi.satirlar.push(['Oluşturma zamanı', iki(simdi.getDate()) + '.' + iki(simdi.getMonth() + 1) + '.' + simdi.getFullYear() + ' ' + iki(simdi.getHours()) + ':' + iki(simdi.getMinutes())]);
    bi.satirlar.push(['Veri günü', DT.fmt(t)]);
    bi.satirlar.push(['Kaynak', S(c.kaynak) || 'Donör Takip']);
    if (DT.MERKEZ) { bi.satirlar.push(['Merkez kodu', mk]); bi.satirlar.push(['Merkez', S(DT.MERKEZ.ad) + ' · ' + S(DT.MERKEZ.birim)]); }
    bi.satirlar.push(['Uygulama sürümü', S(c.surum)]);
    bi.satirlar.push(['Dosya düzeni', String(PB.DUZEN)]);
    bi.satirlar.push(['Kişisel bilgiler', adlar ? 'Eklendi (ad soyad, telefon, açıklama)' : 'Eklenmedi (yalnız donör no ve hasta kodu)']);
    bi.satirlar.push(['Eşleşme tablosu', es ? 'Yüklü' : 'Yüklenmemiş']);
    T.forEach(function (x) { bi.satirlar.push([x.ad + ' satır sayısı', String(x.satirlar.length)]); });
    // Boş tablo: Excel bir tabloda en az bir satır ister; o satır Excel’in “ekleme satırı” olarak işaretlenir (insertRow) ve
    // veri değildir. Hangi tabloların boş olduğu burada yazılır: Power BI’daki satır sayısı bu listeyle denetlenebilir.
    bi.satirlar.push(['Boş tablolar', T.filter(function (x) { return !x.satirlar.length; }).map(function (x) { return x.ad; }).join(', ') || 'Yok']);
    var sz = tablo('Sozluk', 'Sözlük', 'Tabloların ve sütunların açıklaması.', [['Tablo', 'm', ''], ['Sütun', 'm', ''], ['Tür', 'm', ''], ['Açıklama', 'm', '']]);
    var TUR = { m: 'Metin', e: 'Evet / Hayır', t: 'Tarih', s: 'Tam sayı', o: 'Ondalık sayı', p: 'Tutar (₺)' };
    T.concat([bi]).forEach(function (x) {
      sz.satirlar.push([x.ad, '(tablo)', '', x.aciklama]);
      x.sutunlar.forEach(function (k) { sz.satirlar.push([x.ad, k.ad, TUR[k.tur], k.aciklama]); });
    });
    return T.concat([bi, sz]);
  };

  function isoHafta(s) {
    var wd = DT.weekday(s), per = s - wd + 4, y = DT.year(per), ilk = DT.serial(y, 1, 1);
    return Math.floor((per - ilk) / 7) + 1;
  }

  /* ---------------- Excel dosyası (Excel tabloları, paylaşılan metinler) ---------------- */
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '');
  }
  function kolon(n) { var s = ''; while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }
  var STIL = { m: 0, e: 0, t: 2, s: 3, o: 4, p: 5 };
  PB.dosyalar = function (T) {
    var sst = [], sIdx = new Map(), ref = 0;
    var si = function (v) { ref++; var i = sIdx.get(v); if (i === undefined) { i = sst.length; sst.push(v); sIdx.set(v, i); } return i; };
    var X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
    var NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', NR = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    var files = [], sheets = [];
    T.forEach(function (tb, i) {
      var n = i + 1, nc = tb.sutunlar.length, son = kolon(nc), nr = Math.max(2, tb.satirlar.length + 1), aralik = 'A1:' + son + nr;
      var gen = tb.sutunlar.map(function (k) { return Math.min(48, Math.max(k.tur === 't' ? 12 : 8, k.ad.length + 3)); });
      var rows = '<row r="1">' + tb.sutunlar.map(function (k, j) { return '<c r="' + kolon(j + 1) + '1" s="1" t="s"><v>' + si(k.ad) + '</v></c>'; }).join('') + '</row>';
      var parca = [];
      tb.satirlar.forEach(function (sat, ri) {
        var r = ri + 2, cells = '';
        for (var j = 0; j < nc; j++) {
          var v = sat[j], k = tb.sutunlar[j], a = kolon(j + 1) + r;
          if (v == null || v === '' || (typeof v === 'number' && !isFinite(v))) continue;
          if (k.tur === 'm' || k.tur === 'e' || typeof v !== 'number') {
            var str = String(v);
            if (str.length > 32000) str = str.slice(0, 32000);
            cells += '<c r="' + a + '" t="s"><v>' + si(str) + '</v></c>';
            if (str.length + 2 > gen[j]) gen[j] = Math.min(48, str.length + 2);
          } else cells += '<c r="' + a + '" s="' + STIL[k.tur] + '"><v>' + (k.tur === 'p' || k.tur === 'o' ? Math.round(v * 100) / 100 : Math.round(v)) + '</v></c>';
        }
        parca.push('<row r="' + r + '">' + cells + '</row>');
      });
      rows += parca.join('');
      files.push({ name: 'xl/worksheets/sheet' + n + '.xml', data: X + '<worksheet xmlns="' + NS + '" xmlns:r="' + NR + '">' +
        '<dimension ref="' + aralik + '"/>' +
        '<sheetViews><sheetView workbookViewId="0"' + (i === 0 ? ' tabSelected="1"' : '') + '><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
        '<sheetFormatPr defaultRowHeight="15"/><cols>' + gen.map(function (w, j) { return '<col min="' + (j + 1) + '" max="' + (j + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols>' +
        '<sheetData>' + rows + '</sheetData>' +
        '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>' +
        '<tableParts count="1"><tablePart r:id="rId1"/></tableParts></worksheet>' });
      files.push({ name: 'xl/worksheets/_rels/sheet' + n + '.xml.rels', data: X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/table" Target="../tables/table' + n + '.xml"/></Relationships>' });
      files.push({ name: 'xl/tables/table' + n + '.xml', data: X + '<table xmlns="' + NS + '" id="' + n + '" name="' + tb.ad + '" displayName="' + tb.ad + '" ref="' + aralik + '"' + (tb.satirlar.length ? '' : ' insertRow="1"') + ' totalsRowShown="0">' +
        '<autoFilter ref="' + aralik + '"/><tableColumns count="' + nc + '">' +
        tb.sutunlar.map(function (k, j) { return '<tableColumn id="' + (j + 1) + '" name="' + esc(k.ad) + '"/>'; }).join('') +
        '</tableColumns><tableStyleInfo name="TableStyleMedium2" showFirstColumn="0" showLastColumn="0" showRowStripes="1" showColumnStripes="0"/></table>' });
      sheets.push(tb.sayfa);
    });
    files.unshift({ name: 'xl/sharedStrings.xml', data: X + '<sst xmlns="' + NS + '" count="' + ref + '" uniqueCount="' + sst.length + '">' +
      sst.map(function (s) { return '<si><t xml:space="preserve">' + esc(s) + '</t></si>'; }).join('') + '</sst>' });
    files.unshift({ name: 'xl/styles.xml', data: X + '<styleSheet xmlns="' + NS + '">' +
      '<numFmts count="2"><numFmt numFmtId="164" formatCode="dd\\.mm\\.yyyy"/><numFmt numFmtId="165" formatCode="#,##0.00\\ &quot;₺&quot;"/></numFmts>' +
      '<fonts count="2"><font><sz val="10"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font></fonts>' +
      '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F3A5F"/><bgColor indexed="64"/></patternFill></fill></fills>' +
      '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
      '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>' +
      '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
      '<xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
      '<xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
      '<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>' +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles><dxfs count="0"/><tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/></styleSheet>' });
    files.unshift({ name: 'xl/_rels/workbook.xml.rels', data: X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      sheets.map(function (s, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') +
      '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      '<Relationship Id="rId' + (sheets.length + 2) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/></Relationships>' });
    files.unshift({ name: 'xl/workbook.xml', data: X + '<workbook xmlns="' + NS + '" xmlns:r="' + NR + '"><bookViews><workbookView/></bookViews><sheets>' +
      sheets.map(function (s, i) { return '<sheet name="' + esc(s) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets><calcPr calcId="191029"/></workbook>' });
    files.unshift({ name: 'docProps/app.xml', data: X + '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Donör Takip</Application></Properties>' });
    files.unshift({ name: '_rels/.rels', data: X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>' });
    files.unshift({ name: '[Content_Types].xml', data: X + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      '<Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>' +
      '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>' +
      sheets.map(function (s, i) {
        return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
          '<Override PartName="/xl/tables/table' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml"/>';
      }).join('') + '</Types>' });
    return files;
  };
  /** Power BI dosyası: Promise<Uint8Array> */
  PB.olustur = function (c, opt) {
    // adımlar arasında sayfaya nefes aldırılır (büyük veride ekran donmasın)
    var ara = function (v) { return new Promise(function (r) { setTimeout(function () { r(v); }, 0); }); };
    return ara().then(function () { return PB.tablolar(c, opt); }).then(ara)
      .then(function (T) { return PB.dosyalar(T); }).then(ara)
      .then(function (files) { return root.XLSXIO.zipAsync(files); });
  };

  root.PB = PB;
  if (typeof module !== 'undefined' && module.exports) module.exports = PB;
})(typeof window !== 'undefined' ? window : globalThis);
