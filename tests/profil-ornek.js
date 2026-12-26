/* Donör Profili (js/profil.js) testleri için UYDURMA eşleşme tablosu. Bütün kayıtlar uydurmadır; oranlar gerçek kurum verisi değildir.
 * Genel Müdürlüğün özgün dosya biçimini taşır: başlık 4. satırda, ilk sütun boş, “Korfirmasyon Numunesi Alım Tarihi” yazımı, seçilmemiş
 * hücrelerde “Seçiniz”, DTL TESLİM’de karşılığı olmayan teslim tarihinde YANLIŞ ve sonda yalnız “Seçiniz” yazan boş şablon satırları.
 * ProfilOrnek(DT, XLSXIO, bugun, { n, ek }) → { buf, K: [beklenen kayıt], sablon } · ek: Bilgi İşlem sütunları (öğrenim, meslek, donasyon) da yazılır.
 * K, profil.js’ten bağımsız düz kayıttır; testler beklenen sayıları bundan kendileri sayar. */
(function (root) {
  'use strict';
  function ProfilOrnek(DT, X, bugun, o) {
    o = o || {};
    var tohum = 777, rnd = function () { tohum = (tohum * 1103515245 + 12345) % 2147483648; return tohum / 2147483648; }, sec = function (L, w) { var t = w.reduce(function (a, b) { return a + b; }, 0), r = rnd() * t, j = 0; while (j < L.length - 1 && (r -= w[j]) >= 0) j++; return L[j]; };
    var BOLGE = ['AVRUPA', 'BATI AKDENİZ', 'BATI ANADOLU', 'BATI KARADENİZ', 'DOĞU AKDENİZ', 'DOĞU ANADOLU', 'DOĞU KARADENİZ', 'EGE', 'GÜNEY ANADOLU', 'GÜNEY BATI', 'GÜNEY DOĞU', 'GÜNEY EGE', 'GÜNEY MARMARA', 'İÇ ANADOLU', 'KUZEY MARMARA', 'ORTA AKDENİZ', 'ORTA ANADOLU', 'ORTA KARADENİZ'];
    var IL = ['İZMİR', 'BURSA', 'ADANA', 'HATAY', 'ANKARA', 'SAMSUN', 'ERZURUM', 'KONYA', 'İÇEL', 'AFYON', 'KAYSERİ ', 'TRABZON', 'İSKENDERUN', 'YURTDIŞI', 'MALATYA', 'VAN', 'SİVAS', 'ORDU', 'Da'];
    var OGR = ['İlkokul', 'Ortaokul', 'Lise', 'Ön Lisans', 'Lisans', 'Yüksek Lisans', 'Doktora'], MES = ['Öğrenci', 'İşçi', 'Memur', 'Öğretmen', 'Mühendis', 'Ev Hanımı', 'Esnaf', 'Emekli'];
    var VN = ['Neden Belirtmeksizin Vazgeçme', 'Aile Baskısı', 'Zamanının Uygun Olmaması', 'Sağlığının Bozulma Endişesi', 'Korku ( Ağrı , İğne, Anestezi vb )'], SN = ['Tıbbi Red', 'Ulaşılamadı', 'Yurt Dışı Öğrenim, İş, İkamet', 'Tutuklu ve Hükümlüler', 'Vefat'];
    var H = ['', 'Bağışçı Unit No', 'Cinsiyet', 'Doğum Yılı', 'Nüfusa Kayıtlı İl', 'Bağışta Bulunulan il', 'Bağışta Bulunulan KHBM', 'Devir Durumu', 'Devir Yapılan KHBM', 'Devir Tarihi', 'Hasta Kodu', 'Hasta Türü', 'Talep Tarihi', 'Konfirmasyon Numunesi Durumu',
      'Korfirmasyon Numunesi Alım Tarihi', 'Konfirmasyon Numunesi Teslim Tarihi', 'Durum Nedenleri', 'Durum Tarih', 'Vazgeçme / Sistem İnaktivasyon Nedenleri', 'Vazgeçme / Sistem İnaktivasyon Durumu', 'Notlar'];
    if (o.ek) H = H.concat(['Öğrenim Durumu (Bilgi İşlem)', 'Meslek (Bilgi İşlem)', 'Toplam Donasyon (Adet)']);
    var n = o.n || 3000, R = [[' '], [''], [''], H], K = [], ilk = DT.serial(2020, 1, 6), son = bugun - 5, i, kisi = [];
    for (i = 0; i < n; i++) {
      var talep = ilk + Math.floor((son - ilk) * Math.sqrt(i / n)), yil = DT.year(talep), eski = kisi.length > 40 && rnd() < 0.04 ? kisi[Math.floor(rnd() * kisi.length)] : null;
      var d = eski || { u: 'T00' + (800000000 + i * 7919) + ' ', c: rnd() < 0.72 ? 'Erkek' : 'Kadın', dy: yil - (18 + Math.floor(Math.pow(rnd(), 1.5) * 38)), il: rnd() < 0.35 ? '' : IL[Math.floor(rnd() * IL.length)], b: Math.floor(Math.pow(rnd(), 1.3) * 18), ogr: rnd() < 0.05 ? '' : sec(OGR, [4, 9, 34, 12, 32, 7, 2]), mes: rnd() < 0.2 ? '' : sec(MES, [20, 18, 14, 10, 9, 8, 6, 2]), don: rnd() < 0.05 ? null : Math.floor(Math.pow(rnd(), 2.4) * 22) };
      if (!eski) kisi.push(d);
      var yas = yil - d.dy, egim = (yil - 2020) * 0.045, vazO = 0.05 + (yas < 25 ? 0.07 : 0) + (d.c === 'Erkek' ? 0.025 : 0) + (yil - 2020) * 0.008 + d.b * 0.003 - OGR.indexOf(d.ogr) * 0.004, z = rnd(), durum = '', neden = '', red = '', nd, alim = null, tes = null;
      if (z < vazO) { durum = rnd() < 0.93 ? 'Bağışçı Vazgeçti' : 'Bağışçı Kaynaklı İptal'; neden = rnd() < 0.03 ? '' : sec(VN, [46, 24, 12, 11, 7]); nd = rnd() < 0.2 ? 'Alındı' : 'Alınmadı'; red = rnd() < 0.5 ? 'Kalıcı Red' : 'Geçici Red'; }
      else if (z < vazO + 0.12 + egim) { durum = rnd() < 0.96 ? 'Sistem İnaktivasyonu' : 'Bağışçı Kaynaklı İnaktivasyon'; neden = sec(SN, [68, 15, 13, 3, 1]); nd = rnd() < 0.08 ? 'Alındı' : 'Alınmadı'; red = rnd() < 0.62 ? 'kalıcı Red' : 'Geçici Red'; }
      else { nd = talep > bugun - 25 && rnd() < 0.5 ? 'Bekliyor' : 'Alındı'; if (nd === 'Alındı') durum = sec(['', 'Nakil', 'Serbest', 'Rezerve', 'nakil'], [46, 13, 22, 9, 2]); }
      if (nd === 'Alındı') { alim = talep + 2 + Math.floor(Math.pow(rnd(), 2) * 22); if (alim > bugun) alim = bugun; tes = rnd() < 0.985 ? alim + 1 + Math.floor(rnd() * 9) : null; }
      var devir = rnd() < 0.14, hb = (d.b + 5) % 18, ht = sec(['T.C. Vatandaşı', 'Yurt Dışı', 'Sağlık Turizmi'], [70, 28, 2]);
      K.push({ u: d.u.trim(), c: d.c, yas: yas, yil: yil, talep: talep, il: d.il, b: d.b, sor: devir ? hb : d.b, devir: devir, ht: ht, nd: nd, alim: alim, dtl: tes != null, durum: durum, neden: neden, red: red, ogr: d.ogr, mes: d.mes, don: d.don });
      R.push(['', d.u, d.c, d.dy, d.il || 'Seçiniz', d.il.trim() || 'İZMİR', BOLGE[d.b] + ' KHBM', devir ? 'Devir' : 'Devredilmedi', devir ? BOLGE[hb] + ' KHBM' : 'Seçiniz', devir ? talep + 1 : '', 'UYDHASTA' + (i % 1900), ht, talep, nd, alim == null ? '' : alim, tes == null ? false : tes, durum || 'Seçiniz', durum ? talep + 30 : '', neden || 'Seçiniz', red || 'Seçiniz', i % 7 ? '' : 'UYDURMA NOT']
        .concat(o.ek ? [d.ogr, d.mes, d.don == null ? '' : d.don] : []));
    }
    var sablon = o.sablon == null ? 250 : o.sablon;
    for (i = 0; i < sablon; i++) R.push(['', '', 'Seçiniz', '', '', '', 'Seçiniz', 'Devredilmedi', 'Seçiniz', '', '', 'Seçiniz', '', 'Seçiniz', '', false, 'Seçiniz', '', 'Seçiniz', 'Seçiniz', ''].concat(o.ek ? ['', '', ''] : []));
    var b = X.buildXlsx([{ name: 'ANA TABLO', cols: H.map(function () { return 14; }), rows: R }, { name: 'DTL TESLİM', cols: [14, 14], rows: [['Barkod Numarası', 'Teslim Tarihi']] }]);
    return { buf: b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), K: K, sablon: sablon, BOLGE: BOLGE };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = ProfilOrnek; else root.ProfilOrnek = ProfilOrnek;
})(typeof window !== 'undefined' ? window : this);
