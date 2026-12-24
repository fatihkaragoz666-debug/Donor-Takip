/* Türkiye Geneli (js/gm.js) testleri için UYDURMA Genel Müdürlük dosyaları.
 * Gerçek dosyalarla aynı sayfa ve başlık adlarını taşır; içindeki bütün kayıtlar, adlar ve tutarlar uydurmadır.
 * Node'da (tests/gm.test.js) ve tarayıcıda (tests/arayuz.test.js) kullanılır: GMOrnek(DT, XLSXIO) → { es, mih, mali: ArrayBuffer, b: beklenen sayılar }.
 * Beklenen sayılar burada, gm.js'ten bağımsız olarak düz sayımla çıkarılır.
 */
(function (root) {
  'use strict';
  function GMOrnek(DT, X, bugun) {
    bugun = bugun || DT.serial(2026, 12, 17);
    var tohum = 20261217, rnd = function (n) { tohum = (tohum * 1103515245 + 12345) % 2147483648; return Math.floor(tohum / 2147483648 * n); };
    var BOLGE = ['AVRUPA', 'BATI AKDENİZ', 'BATI ANADOLU', 'BATI KARADENİZ', 'DOĞU AKDENİZ', 'DOĞU ANADOLU', 'DOĞU KARADENİZ', 'EGE', 'GÜNEY ANADOLU', 'GÜNEY BATI ANADOLU', 'GÜNEY DOĞU', 'GÜNEY EGE',
      'GÜNEY MARMARA', 'İÇ ANADOLU', 'KUZEY MARMARA', 'ORTA AKDENİZ', 'ORTA ANADOLU', 'ORTA KARADENİZ'];
    var kitap = function (sayfalar) {
      var b = X.buildXlsx(sayfalar.map(function (s) { return { name: s[0], cols: s[1][0].map(function () { return 14; }), rows: s[1] }; }));
      return b.buffer ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b;
    };
    var B = { es: { n: 0, bolge: {}, devirVeren: {}, devirAlan: {}, numune: 0, dtl: 0, nakil: 0, vaz: 0, inak: 0, bekN: 0, bekT: 0, sonucYok: 0, devir: 0, y2026: 0 },
      mih: { n: 0, top: 0, topYI: 0, topYD: 0, teslim: 0, sk: 0, uygun: 0, kurye: {}, bolgeTop: {}, hava: 0, plan: 0, ertelendi: 0 },
      mali: { n: 0, toplam: 0, fonk: [0, 0, 0], bolge: {}, bagisci: {}, butce: 5000000, gelir: 4000000, tup: 1000 } };

    /* ---- 1. eşleşme ---- */
    var EH = ['Kayıt No', 'Bağışçı Unit No', 'Cinsiyet', 'Doğum Yılı', 'Nüfusa Kayıtlı İl', 'Bağışta Bulunulan il', 'Bağışta Bulunulan KHBM', 'Devir Durumu', 'Devir Yapılan KHBM', 'Devir Tarihi', 'Hasta Kodu', 'Hasta Türü',
      'Talep Tarihi', 'Konfirmasyon Numunesi Durumu', 'Konfirmasyon Numunesi Alım Tarihi', 'Konfirmasyon Numunesi Teslim Tarihi', 'Durum Nedenleri', 'Durum Tarih', 'Vazgeçme / Sistem İnaktivasyon Nedeni',
      'Vazgeçme / Sistem İnaktivasyon Durumu', 'Notlar', 'Bağışçı Yaşı', 'Veri Kontrol'];
    var es = [['UYDURMA EŞLEŞME TABLOSU'], [''], ['Deneme verisi'], EH], N = 540, i;
    for (i = 0; i < N; i++) {
      var bi = i % 18, kh = bi === 9 && i % 2 ? 'GÜNEY BATI KHBM' : BOLGE[bi] + ' KHBM', talep = DT.serial(2024, 1, 5) + Math.floor(i * 1075 / N), yil = DT.year(talep);
      var m = i % 10, nd = m < 6 ? 'Alındı' : m === 6 && talep > bugun - 60 ? 'Bekliyor' : 'Alınmadı', alim = nd === 'Alındı' ? talep + 3 + (i % 9) : '', teslim = nd === 'Alındı' && i % 11 ? alim + 2 + (i % 5) : '';
      var durum = '', neden = '', red = '', devir = i % 9 === 4;
      if (teslim !== '') durum = ['Nakil', 'Rezerve', 'Serbest', '', '', '', ''][i % 7];
      else if (nd === 'Alınmadı') { durum = ['Sistem İnaktivasyonu', 'Bağışçı Vazgeçti', 'Bağışçı Kaynaklı İptal', 'Sistem İnaktivasyonu'][i % 4]; neden = durum === 'Sistem İnaktivasyonu' ? ['Tıbbi Red', 'Ulaşılamadı'][i % 2] : ['Aile Baskısı', 'Neden Belirtmeksizin Vazgeçme'][i % 2]; red = i % 3 ? 'Kalıcı Red' : 'Geçici Red'; }
      es.push([i + 1, 'T00' + (700000000 + i * 7919), i % 3 ? 'Erkek' : 'Kadın', 1975 + (i % 30), 'UYDURMA İL', 'UYDURMA İL', kh, devir ? 'Devir' : 'Devredilmedi', devir ? BOLGE[(bi + 5) % 18] + ' KHBM' : '', devir ? talep + 1 : '',
        'UYD-HASTA-' + i, ['T.C. Vatandaşı', 'T.C. Vatandaşı', 'Yurt Dışı'][i % 3], talep, nd, alim, teslim, durum, durum ? talep + 20 : '', neden, red, 'UYDURMA NOT ' + i, yil - (1975 + (i % 30)), i % 50 === 7 ? 'Durum tarihi eksik' : '']);
      // eşleşmenin bölgesi = yürüten (sorumlu) bölge: devredildiyse devir yapılan, değilse bağışta bulunulan bölge (1.0.109)
      var sorB = BOLGE[devir ? (bi + 5) % 18 : bi];
      B.es.n++; B.es.bolge[sorB] = (B.es.bolge[sorB] || 0) + 1;
      if (devir) { B.es.devirVeren[BOLGE[bi]] = (B.es.devirVeren[BOLGE[bi]] || 0) + 1; B.es.devirAlan[BOLGE[(bi + 5) % 18]] = (B.es.devirAlan[BOLGE[(bi + 5) % 18]] || 0) + 1; }
      if (nd === 'Alındı') B.es.numune++;
      if (teslim !== '') B.es.dtl++;
      if (durum === 'Nakil') B.es.nakil++;
      if (durum === 'Bağışçı Vazgeçti' || durum === 'Bağışçı Kaynaklı İptal') B.es.vaz++;
      if (durum === 'Sistem İnaktivasyonu') B.es.inak++;
      if (!durum && teslim !== '') B.es.sonucYok++;
      if (!durum && teslim === '' && nd === 'Alındı') B.es.bekT++;
      if (!durum && nd === 'Bekliyor') B.es.bekN++;
      if (devir) B.es.devir++;
      if (yil === 2026) B.es.y2026++;
    }
    var esBuf = kitap([['ANA TABLO', es], ['Kontrol', [['Denetim', 'Sayı'], ['ANA TABLO kayıt sayısı', N]]], ['Hasta Ad Anahtarı', [['Hasta Kodu', 'Ad Soyad'], ['UYD-HASTA-1', 'UYDURMA HASTA ADI']]]]);

    /* ---- 2. mihmandarlık – ürün taşıma ---- */
    var MH = ['SIRA NO', 'T00 BARKOD', 'AYNI BAĞIŞÇI SÜREÇ SIRASI', 'BAĞIŞÇI ADI SOYADI', 'HASTA KODU', 'YURT İÇİ/DIŞI', 'YÖNTEM', 'BAĞIŞÇININ ADRES İLİ', 'TALEBİN GELDİĞİ TARİH', 'TALEP ÇEŞİDİ', 'SÜRECİ TAKİP EDEN KHBM',
      'TOPLAMA (AFEREZ) MERKEZİ', 'TOPLAMA (AFEREZ) MERKEZİ İLİ', 'ŞEHİR İÇİ/DIŞI', 'SK TARİHİ', 'SK GİDİLDİ Mİ?', 'SK İPTAL/ERTELEME/VAZGEÇME', 'SK İPTAL/ERTELEME/VAZGEÇME NEDENİ', 'REVİZE SK TARİHİ', 'REVİZE SK GİDİLDİ Mİ?',
      'REVİZE SK İPTAL/ERTELEME/VAZGEÇME', 'SON SK TARİHİ', 'SAĞLIK DEĞERLENDİRME SONUCU', 'IDM TEKRARI', 'GCSF BAŞLAMA TARİHİ', 'ÜRÜN TOPLAMA TARİHİ', 'ÜRÜN TOPLAMA ERTELEME/İPTAL', 'ÜRÜN TOPLAMA ERTELEME/İPTAL NEDENİ',
      'REVİZE ÜRÜN TOPLAMA TARİHİ', 'REVİZE ÜRÜN TOPLAMA ERTELEME/İPTAL', 'İKİNCİ GÜN ÜRÜN TOPLAMA TARİHİ', 'ÜRÜN TAŞIMA PLANI YAPILDI', 'ÜRÜN TAŞIMA TARİHİ', 'BÖLGE ADI', '1. KURYE', '2. KURYE (TESLİM EDEN)', 'NAKİL MERKEZİ İLİ', 'TESLİM NAKİL MERKEZİ',
      'TOPLAMA DURUMU', 'TESLİM TARİHİ', 'TESLİM DURUMU', 'ÜRÜN TAŞIMA ŞEHİR İÇİ/DIŞI', 'VASITA', 'NOTLAR'];
    var mih = [MH], NM = 216;
    for (i = 0; i < NM; i++) {
      var mb = i % 12, talepM = DT.serial(2025, 1, 10) + Math.floor(i * 720 / NM), yd = i % 6 === 5, sk = talepM + 6 + (i % 4), k = i % 8;
      // k: 0-4 toplandı · 5 aferez reddi (plan iptal) · 6 ertelendi, yeni tarih yok · 7 bağışçı vazgeçti
      var sds = k <= 4 || k === 6 ? 'UYGUN' : k === 5 ? 'AFEREZ MERKEZİ REDDİ' : 'BAĞIŞÇI VAZGEÇTİ', top = sk + 24 + (i % 6), gelecek = top >= bugun;
      var toplandi = k <= 4 && !gelecek, tie = k === 5 || k === 7 ? 'İPTAL' : k === 6 ? 'ERTELEME' : '', kb = BOLGE[(mb + 3) % 18];
      var k1 = 'UYDURMA KURYE ' + (i % 9), k2 = 'UYDURMA KURYE ' + ((i + 4) % 9), vas = i % 2 ? 'HAVAYOLU' : 'KARAYOLU';
      mih.push([i + 1, 'T00' + (800000000 + i * 104729), 1, 'UYDURMA BAĞIŞÇI ' + i, 'UYD-HK-' + i, yd ? 'YURT DIŞI' : 'YURT İÇİ', i % 20 === 3 ? 'KEMİK İLİĞİ' : 'PERİFERİK', 'UYDURMA İL', talepM, 'TÜM SÜREÇ', BOLGE[mb] + ' KHBM',
        'UYDURMA AFEREZ MERKEZİ ' + (i % 5), 'UYDURMA İL', i % 3 ? 'ŞEHİR DIŞI' : 'ŞEHİR İÇİ', sk, sk < bugun ? 'EVET' : 'BEKLİYOR', '', '', '', '', '', sk, sk < bugun ? sds : '', '', toplandi ? top - 4 : '', top, tie, tie ? 'BAĞIŞÇI KAYNAKLI' : '',
        '', '', '', toplandi ? 'EVET' : '', toplandi ? top : '', toplandi ? kb + ' KHBM' : '', toplandi && !yd ? k1 : '', toplandi && !yd ? k2 : '', toplandi ? 'UYDURMA NAKİL İLİ ' + (i % 4) : '', toplandi ? 'UYDURMA NAKİL MERKEZİ' : '',
        toplandi ? 'TOPLANDI' : '', toplandi && !yd ? top : '', toplandi && !yd ? 'TESLİM EDİLDİ' : '', toplandi ? 'ŞEHİR DIŞI' : '', toplandi && !yd ? vas : '', 'UYDURMA MİH NOTU ' + i]);
      B.mih.n++;
      if (sk < bugun) { B.mih.sk++; if (sds === 'UYGUN') B.mih.uygun++; }
      if (toplandi) {
        B.mih.top++; if (yd) B.mih.topYD++; else B.mih.topYI++;
        B.mih.bolgeTop[BOLGE[mb]] = (B.mih.bolgeTop[BOLGE[mb]] || 0) + 1;
        if (!yd) { B.mih.teslim++; B.mih.kurye[k1] = 1; B.mih.kurye[k2] = 1; if (vas === 'HAVAYOLU') B.mih.hava++; }
      } else if (k <= 4 && gelecek) B.mih.plan++;
      if (k === 6) B.mih.ertelendi++;
    }
    // LİSTE sayfası: bütün bölgelerin personeli ve bölgesi (gerçek dosyadaki gibi başlıksız, G ve H sütunlarında); ikisi hiç görev almamış
    var liste = [];
    for (var pk = 0; pk < 9; pk++) liste.push(['', '', '', '', '', '', 'UYDURMA KURYE ' + pk, BOLGE[pk % BOLGE.length] + ' KHBM']);
    liste.push(['', '', '', '', '', '', 'UYDURMA PERSONEL A', BOLGE[0] + ' KHBM']); liste.push(['', '', '', '', '', '', 'UYDURMA PERSONEL B', 'FİRMA']);
    var mihBuf = kitap([['URUN_TASIMA', mih], ['LİSTE', liste]]);

    /* ---- 3. mali işler ---- */
    var GH = ['SIRA NO', 'BÖLGE', 'FONKSİYON', 'HARCAMA KALEMİ', 'KİŞİ', 'BAĞIŞÇI İSMİ', 'REFAKATÇİ DURUMU', 'KONAKLAMA GÜN SAYISI', 'NOT', 'TUTAR', 'TARİH', 'AY'];
    var gider = [GH], FN = ['KAZANIM', 'MİHMANDARLIK', 'ÜRÜN TAŞIMA'], NG = 360;
    for (i = 0; i < NG; i++) {
      var f = i % 3, gb = i % 19 === 18 ? 'KAN HİZMETLERİ' : (i % 19 === 9 ? 'GÜNEY BATI' : BOLGE[i % 19]) + ' BKM', ayG = 1 + (i % 11), tar = DT.serial(2026, ayG, 1 + (i % 27));
      if (gb === 'KAN HİZMETLERİ BKM') gb = 'KAN HİZMETLERİ';
      var bag = f === 1 && i % 2 === 1, tutar = Math.round((1500 + rnd(90000)) * 100) / 100, isim = bag ? 'UYDURMA GİDER BAĞIŞÇISI ' + (i % 40) : '';
      if (i === 100) tutar = -2500;
      gider.push([i + 1, gb, FN[f], ['AYLIKLAR', 'BAĞIŞÇI YEMEĞİ', 'UÇAK BİLETİ', 'KONAKLAMA'][i % 4], bag ? 'BAĞIŞÇI' : 'PERSONEL', isim, bag ? (i % 4 ? 'YOK' : 'VAR') : '', bag && i % 5 === 0 ? 2 : '', '485--bağışçı yemeği', tutar, tar, ayG]);
      B.mali.n++; B.mali.toplam += tutar; B.mali.fonk[f] += tutar;
      var bk = gb.replace(' BKM', ''); bk = bk === 'GÜNEY BATI' ? 'GÜNEY BATI ANADOLU' : bk;
      B.mali.bolge[bk] = (B.mali.bolge[bk] || 0) + tutar;
      if (bag) B.mali.bagisci[isim] = 1;
    }
    for (i = 0; i < 20; i++) gider.push([NG + i + 1, '', '', '', '', '', '', '', '', '', '', '']);   // boş şablon satırları
    B.mali.toplam = Math.round(B.mali.toplam * 100) / 100;
    var gg = [['TARİH', 'TUTAR', 'FONKSİYON', 'TÜP BAŞI BEDEL', 'TESLİM EDİLEN TÜP SAYISI', '', 'YILIN BÜTÇESİ', 'GELİR', 'GİDER', 'DURUM'],
      [DT.serial(2026, 3, 10), 2500000, 'KAZANIM', 4000, 625, '', B.mali.butce, B.mali.gelir, B.mali.toplam, B.mali.gelir - B.mali.toplam],
      [DT.serial(2026, 8, 20), 1500000, 'KAZANIM', 4000, 375, '', '', '', '', ''], [''], ['YIL', 'TÜP SAYISI', 'MEVCUT TESLİM EDİLEN TÜP', 'KALAN TÜP SAYISI'], [2026, 1200, B.mali.tup, 200]];
    var ar = [['AY', 'KAZANIM', 'MİHMANDARLIK', 'ÜRÜN TAŞIMA', 'YURTDIŞI ÜRÜN TOPLAMA', 'YURTİÇİ ÜRÜN TAŞIMA', 'TOPLAM NAKİL', 'MİHMANDARLIK HİZMETİ VERİLEN BAĞIŞÇI SAYISI', 'SADECE KÖK HÜCRE KAZANIM SAYISI']];
    DT.AYLAR.forEach(function (a, q) { ar.push([a.toLocaleUpperCase('tr-TR'), 0, 0, 0, 2 + (q % 3), 8 + q, 10 + q + (q % 3), 12 + q, 100 + q * 5]); });
    var sarf = [['AY', 'TUTAR']]; DT.AYLAR.forEach(function (a, q) { sarf.push([a.toLocaleUpperCase('tr-TR'), 10000 + q * 500]); });
    var maliBuf = kitap([['GİDER', gider], ['Gelir-Gider Raporu', gg], ['Aylık Rapor', ar], ['Aylık Tıbbi Sarf', sarf],
      ['Ocak Kazanım Tıbbi Sarf Malzeme', [['Malzeme', 'Birim Fiyat', 'Kur', 'Adet', 'Toplam'], ['UYDURMA TEST KİTİ', 10, 1, 100, 1000], ['UYDURMA TÜP', 2, 1, 250, 500]]]]);
    return { es: esBuf, mih: mihBuf, mali: maliBuf, b: B, bolge: BOLGE, bugun: bugun };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = GMOrnek;
  root.GMOrnek = GMOrnek;
})(typeof window !== 'undefined' ? window : this);
