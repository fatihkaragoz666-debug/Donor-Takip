/* SAP’den aktarma testlerinin örneği: SAP gider listesi, Power BI’a bağlı gider kitabı (Gider.kök) ve hesap kırılımı kılavuzu.
 * Tamamı uydurmadır (ad, tutar, masraf yeri, mali merkez, belge numarası). Node'da (tests/sap.test.js) ve tarayıcıda (tests/sap-arayuz.test.js):
 *   SAPOrnek(DT, XLSXIO) → { sap, kok, kilavuz: ArrayBuffer, b: beklenen sayılar } */
(function (root) {
  'use strict';
  root.SAPOrnek = function (DT, X) {
    var G = DT.serial, seed = 7, rnd = function (n) { seed = (seed * 48271) % 2147483647; return seed % n; };
    var BOLGE = ['EGE BKM', 'ORTA ANADOLU BKM', 'AVRUPA BKM', 'GÜNEYBATI ANADOLU BKM'], TBOLGE = ['EGE BKM', 'ORTA ANADOLU BKM', 'AVRUPA BKM', 'GÜNEY BATI BKM'];
    var MY = [['9100010', 'EGE Kznm'], ['9100020', 'EGE Mihm'], ['9100030', 'EGE Tasm']], FN = ['KAZANIM', 'MİHMANDARLIK', 'ÜRÜN TAŞIMA'];
    var AD = 'AYTEN,BURAK,CEYDA,DENİZ,ERTAN,FULYA,GÖKÇE,HALUK,ILGIN,JÜLİDE'.split(','), SOY = 'ÖRNEKSOY,DENEMECİ,UYDURAN,KURGULU,SINAMA'.split(','), kisi = function (i) { return AD[i % 10] + ' ' + SOY[Math.floor(i / 10) % 5] + (i % 3 ? '' : 'OĞLU'); };
    // [hesap, hesap adı, SAP metni, NOT, KALEM, KİŞİ, fonksiyon]
    var TUR = [
      ['7709110', 'Personel Aylıkları', function () { return 'aylik odemesi'; }, '110--aylık', 'AYLIKLAR', 'PERSONEL', 0],
      ['7709485', 'Diğer Ulaşım Giderleri', function (a) { return a + ' bağışçı uçak bileti'; }, '485--bağışçı uçak', 'ULAŞIM', 'BAĞIŞÇI', 1],
      ['7709485', 'Diğer Ulaşım Giderleri', function (a) { return a + ' bağışçı otobüs bileti'; }, '485--bağışçı otobüs', 'ULAŞIM', 'BAĞIŞÇI', 1],
      ['7709485', 'Diğer Ulaşım Giderleri', function () { return 'kurye uçak bileti ürün taşıma'; }, '485--personel uçak', 'ULAŞIM', 'PERSONEL', 2],
      ['7709212', 'Konaklama Giderleri', function (a, g) { return a + ' bağışçı ve refakatçi ' + g + ' gece konaklama'; }, '212--bağışçı konaklama', 'KONAKLAMA', 'BAĞIŞÇI', 1]];
    var SB = ['Belge tarihi', 'Giriş tarihi', 'Kâr merkezi: Uzun metin', 'Masraf yeri: Kısa metin', 'Ana hesap', 'Ana hesap: Uzun metin', 'Şirket kodu para birimi değeri', 'Belge başlığı metni', 'Metin', 'Kâr merkezi', 'Mali merkez', 'Mali kalem', 'Masraf yeri', 'Fatura referansı', 'Miktar', 'Ölçü birimi'];
    var S = [], K = [], KESIM = G(2026, 11, 20), n = 0, top = 0, topK = 0, b = { yeni: 0, yeniTutar: 0, kontrol: 0 };
    var sapEkle = function (bi, t, gt, metin, tutar, o) { o = o || {}; n++; top += Math.round(tutar * 100); S.push({ b: bi, c: [o.bt || gt - 1, gt, BOLGE[bi], o.my ? o.my[1] : MY[t[6]][1], t[0], t[1], tutar, 'fatura', metin, 'P100' + bi, o.mm || 'M9000', 'K1' + t[0].slice(-3), o.my ? o.my[0] : MY[t[6]][0], o.ref || 'B' + (700000 + n), '', ''] }); };
    var tabloEkle = function (bi, t, tarih, tutar, isim, gun, ek) { topK += Math.round(tutar * 100); ek = ek || {}; K.push([null, TBOLGE[bi], FN[ek.f != null ? ek.f : t[6]], t[4], t[5], isim, gun ? 'VAR' : '', gun || '', t[3], tutar, tarih, DT.parts(tarih).m]); };
    for (var i = 0; i < 240; i++) {   // aktarılmış dönem: SAP’de de tabloda da var
      var bi = i % 4, t = TUR[i % 5], gt = G(2026, 1, 5) + Math.floor(i * 310 / 240), tutar = Math.round((400 + rnd(90000)) * 100 + rnd(100)) / 100, a = kisi(i % 45), gun = t[0] === '7709212' ? 1 + i % 4 : 0;
      sapEkle(bi, t, gt, t[2](a, gun), tutar); tabloEkle(bi, t, gt - 1, tutar, t[5] === 'BAĞIŞÇI' ? a.toLocaleLowerCase('tr-TR') : 'personel', gun, i === 41 ? { f: 0 } : null);   // 41: tabloda fonksiyonu farklı yazılmış
    }
    sapEkle(0, TUR[1], KESIM - 30, 'YANLIŞ GİRİŞ bağışçı uçak bileti', 1234.5); sapEkle(0, TUR[1], KESIM - 29, 'ters kayıt bağışçı uçak bileti', -1234.5);   // ters kayıt: tabloya hiç girmemiş
    sapEkle(1, TUR[3], KESIM - 40, 'kurye uçak bileti ürün taşıma iki sefer', 9000); tabloEkle(1, TUR[3], KESIM - 41, 4000.25, 'personel'); tabloEkle(1, TUR[3], KESIM - 41, 4999.75, 'personel');   // tabloda ikiye bölünmüş
    var yeni = function (bi, t, g, metin, tutar, o) { b.yeni++; b.yeniTutar += Math.round(tutar * 100); if (o && o.kontrol) b.kontrol++; sapEkle(bi, t, g, metin, tutar, o); };
    var yAd = { 'NEVZAT YENİKİŞİ': 1 };
    for (i = 0; i < 12; i++) { var t2 = TUR[i % 5], g2 = 1 + i % 3; yeni(i % 4, t2, KESIM + 2 + i, t2[2](kisi(i * 3 % 45), g2), 1000 + i * 37.25); if (t2[5] === 'BAĞIŞÇI' && !K.some(function (r) { return r[5] === kisi(i * 3 % 45).toLocaleLowerCase('tr-TR'); })) yAd[kisi(i * 3 % 45)] = 1; }
    yeni(2, TUR[1], KESIM + 15, 'NEVZAT YENİKİŞİ bağışçı uçak bileti', 2100.4);                                   // bağışçı tabloda ilk kez
    yeni(2, TUR[4], KESIM + 16, kisi(4) + ' bağışçı konaklama', 3300, { kontrol: true });                          // gün ve refakatçi yazmıyor
    yeni(0, ['7709999', 'Yeni Açılan Hesap', null, '', '', '', 0], KESIM + 17, 'ilk kez görülen gider', 512.75, { kontrol: true });   // hesap tabloda hiç işlenmemiş
    var satir = [SB]; BOLGE.forEach(function (ad, q) { var u = 0; S.forEach(function (s) { if (s.b === q) { satir.push(s.c); u += Math.round(s.c[6] * 100); } }); var x = SB.map(function () { return ''; }); x[2] = ad; x[6] = u / 100; satir.push(x); }); var gx = SB.map(function () { return ''; }); gx[6] = top / 100; satir.push(gx);
    var bas = ['SIRA NO', 'BÖLGE', 'FONKSİYON', 'HARCAMA KALEMİ', 'KİŞİ', 'BAĞIŞÇI İSMİ', 'REFAKATÇİ DURUMU', 'KONAKLAMA GÜN SAYISI', 'NOT', 'TUTAR', 'TARİH', 'AY'];
    K.forEach(function (r, q) { r[0] = { f: 'ROW()-ROW($A$1)', v: q + 1 }; });
    var ab = function (u) { return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength); }, kitap = function (L) { return ab(X.buildXlsx(L.map(function (s) { return { name: s[0], cols: s[1][0].map(function () { return 14; }), rows: s[1] }; }))); };
    b.yeniAd = Object.keys(yAd).length; b.sap = S.length; b.tablo = K.length; b.sapTutar = top / 100; b.tabloTutar = topK / 100; b.yeniTutar = b.yeniTutar / 100; b.kesim = KESIM; b.hazir = b.yeni - b.kontrol;
    return { b: b, sap: kitap([['Data', satir]]),
      kok: kitap([['Gider.kök', [bas].concat(K)], ['teslim.edilen.tüp.kök', [['TARİH', 'TUTAR', 'FONKSİYON', 'TÜP BAŞI BEDEL', 'TESLİM EDİLEN TÜP SAYISI'], [G(2026, 3, 10), 2500000, 'KAZANIM', 4000, 625]]], ['gelir.gider.kök', [['Yıl', 'YILIN BÜTÇESİ', 'GELİR', 'GİDER', 'DURUM'], [2026, 30000000, 20000000, b.tabloTutar, Math.round((20000000 - b.tabloTutar) * 100) / 100]]]]),
      kilavuz: kitap([['Kılavuz', [['HESAP KODU', 'HESAP ADI', 'ÇALIŞACAK KÂR MERKEZİ', 'MASRAF YERİ', '', '', 'ÇALIŞACAK MALİ MERKEZ', 'ÇALIŞACAK MALİ KALEM'], ['', '', '', 'KAZANIM FAALİYETİ', 'MİHMANDARLIK FAALİYETİ', 'TAŞIMA FAALİYETİ', '', '']].concat(TUR.filter(function (t, q) { return q !== 2 && q !== 3; }).map(function (t) { return [+t[0], t[1], 'P1000\nP1001\nP1002\nP1003', 9100010, '9100020', '9100030', 'M9000', 'K1' + t[0].slice(-3)]; }))]]) };
  };
})(typeof window !== 'undefined' ? window : globalThis);
