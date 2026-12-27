/* Bölge kurulumu (js/bolge-kur.js) testleri ve ekran görüntüleri için UYDURMA üç Türkiye tablosu; kayıtlar birbirine bağlıdır:
 *   eşleşme (2026 TÜRKİYE EŞLEŞME TABLOSU biçimi) · mihmandarlık (URUN_TASIMA + LİSTE) · mali işler (GİDER)
 * Aynı bağışçı üç tabloda aynı ad soyad, Unit No (donör numarasının ilk 12 rakamı) ve hasta koduyla geçer; personel LİSTE sayfasındadır.
 * Bütün adlar, numaralar ve tutarlar uydurmadır. Beklenen sayılar burada, bolge-kur.js’ten bağımsız, düz sayımla çıkarılır.
 * Node’da ve tarayıcıda kullanılır: TROrnek(DT, XLSXIO, bugün) → { es, mih, mali: ArrayBuffer, b: beklenen }.
 */
(function (root) {
  'use strict';
  // T.C. kimlik no kuralına uyan numara (99 ile başlayan 9 haneden; çalışırken hesaplanır, depoda liste olarak durmaz)
  function tcKur(n9) { var t = 0, c = 0, i; for (i = 0; i < 9; i++) { if (i % 2) c += +n9[i]; else t += +n9[i]; } var on = ((7 * t - c) % 10 + 10) % 10; return n9 + on + (t + c + on) % 10; }
  function TROrnek(DT, X, bugun) {
    bugun = bugun || DT.serial(2026, 12, 22);
    var GVM = DT.MERKEZLER.map(function (r) { return r[0]; });
    var KBM = DT.MERKEZLER.map(function (r) { return (DT.MERKEZ_KBM[r[2]] || ['UYDURMA KBM']).slice(); });
    var kitap = function (sayfalar) {
      var b = X.buildXlsx(sayfalar.map(function (s) { return { name: s[0], cols: s[1][Math.min(5, s[1].length - 1)].map(function () { return 14; }), rows: s[1] }; }));
      return b.buffer ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b;
    };
    var bos = function (n) { var a = []; for (var j = 0; j < n; j++) a.push(''); return a; };
    var B = { bolge: GVM.map(function () { return { es: 0, kendi: 0, gelen: 0, giden: 0, surec: 0, durdu: 0, gider: 0, giderBagli: 0, personel: 0, hastane: {}, kbmsiz: 0, hastaAd: 0 }; }), es: 0, mih: 0, mali: 0, hastaAd: 0 };
    // “Hasta Kodu” sütununa kod yerine ad soyad yazılmış eski kayıt (rakamsız yazı): her 90 kayıttan biri; bölge paketine alınmamalı
    var harf = function (n) { var t = ''; do { t = 'ABCDEFGHIJ'.charAt(n % 10) + t; n = Math.floor(n / 10); } while (n); return t; };

    /* ---- 1. eşleşme (2026 biçimi: başlık 6. satırda, 40 sütun, sağda liste kaynakları) ---- */
    var EH = ['Kayıt No', 'Bağışçı Unit No', 'Bağışçının Adı-Soyadı', 'Cinsiyet', 'Bağışta Bulunulan GVM', 'Bağlı KBM / BKM', 'Devir Durumu', 'Devreden KHBM', 'Devir Yapılan KHBM',
      'Kök Hücre Alım Yeri', 'Eşleşme Oranı', 'Hasta Yaş', 'Hasta Türü', 'Talep Tarihi', 'Devir Tarihi', 'Konfirmasyon Numunesi Alındı / Alınmadı Tarihi', 'Konfirmasyon Numunesi Durum',
      'Durum', 'Vazgeçme / İnaktivasyon Nedenleri', 'Notlar', 'Hasta Kodu', 'Red Durumu', 'Geçici Red Süresi (ay)', 'Durum Tarihi', 'DTL Teslim Tarihi', 'Doğum Yılı',
      'Nüfusa Kayıtlı İl', 'Bağışta Bulunulan İl', 'T.C. Kimlik No (Bilgi İşlem)', 'Doğum Tarihi (Bilgi İşlem)', 'Cinsiyet (Bilgi İşlem)', 'Doğum Yeri (Bilgi İşlem)',
      'Öğrenim Durumu (Bilgi İşlem)', 'Meslek (Bilgi İşlem)', 'Toplam Donasyon (Adet)', 'En Son Kan Bağışladığı Tarih', 'Sorumlu Bölge', 'Talep Yılı', 'Numune Alım Süresi (gün)',
      'Bağışçı Yaşı (talep yılı)'];
    var es = [['', '', '', '', '', '＋  YENİ EŞLEŞME EKLE'], [''], ['', 'EŞLEŞME KAYITLARI  ·  TÜRKİYE'], ['', 'UYDURMA · deneme verisi'],
      bos(20).concat(['TÜRKİYE EK BİLGİLERİ']).concat(bos(15)).concat(['OTOMATİK HESAPLANAN']).concat(bos(15)).concat(['Cinsiyet', 'Bölge (GVM)']),
      EH.concat(bos(12)).concat(['Erkek', 'Seçiniz', '', 'Sayaç: numune bekleyen'])];
    var NE = 540, i, kisi = [];   // kisi[i]: eşleşme satırının bağışçısı (mihmandarlık ve gider aynı kişiyi kullanır)
    // seçimler sabit tohumlu sayı üretecinden: her çalıştırmada aynı tablo, bölgelere dengeli dağılım
    var tohum = 20261222, rnd = function (n) { tohum = (tohum * 1103515245 + 12345) % 2147483648; return Math.floor(tohum / 2147483648 * n); };
    for (i = 0; i < NE; i++) {
      var bi = i % 18, talep = DT.serial(2024, 2, 1) + Math.floor(i * 1040 / NE), yil = DT.year(talep), m = rnd(12);
      var nd = m < 7 ? 'Alındı' : m === 7 && talep > bugun - 90 ? 'Beklemede' : 'Alınmadı';
      var ntar = nd === 'Alındı' ? talep + 2 + (i % 8) : nd === 'Alınmadı' ? talep + 10 : '', dtl = nd === 'Alındı' && rnd(5) ? ntar + 3 : '';
      var durum = '', neden = '', red = '', devir = rnd(7) === 3, hedef = (bi + 1 + rnd(17)) % 18;
      if (dtl !== '') durum = ['Nakil', 'Nakil', 'Nakil', 'Rezerve', 'Serbest', '', ''][rnd(7)];
      else if (nd === 'Alınmadı') { durum = ['Sistem İnaktivasyonu', 'Bağışçı Vazgeçti', 'Bağışçı Kaynaklı İptal'][i % 3]; neden = durum === 'Sistem İnaktivasyonu' ? 'Tıbbi Red' : 'Aile Baskısı'; red = durum === 'Sistem İnaktivasyonu' ? (i % 2 ? 'Kalıcı Red' : 'Geçici Red') : ''; }
      var hkAd = i % 90 === 7, unit = 'T' + String(100000000000 + i * 7919), ad = 'UYDURMA BAĞIŞÇI ' + i, hk = hkAd ? 'UYDURMA HASTA ' + harf(i) : 'UY' + String(10000 + i) + 'P', kbm = KBM[bi][Math.floor(i / 18) % KBM[bi].length];
      kisi.push({ unit: unit, ad: ad, hk: hk, hkAd: hkAd, bolge: devir ? hedef : bi, talep: talep, nakil: durum === 'Nakil' });
      es.push([i + 1, unit, ad, i % 3 ? 'Erkek' : 'Kadın', GVM[bi], kbm, devir ? 'Devir' : 'Devir Yok', devir ? GVM[bi] : '', devir ? GVM[hedef] : '', i % 2 ? 'Ekip' : 'Sabit', i % 4 ? '10\\10' : '9\\10',
        i % 5 ? 'Erişkin' : 'Pediatrik', ['TC Vatandaşı', 'Yurt Dışı', 'TC Vatandaşı', 'Sağlık Turizmi'][i % 4], talep, devir ? talep + 1 : '', ntar, nd, durum, neden, 'UYDURMA NOT ' + i, hk, red, red === 'Geçici Red' ? 6 : '',
        durum ? talep + 25 : '', dtl, 1980 + (i % 25), 'UYDURMA İL', 'UYDURMA İL', tcKur('99' + String(1000000 + i * 37).slice(-7)), DT.serial(1980 + (i % 25), 1, 1), i % 3 ? 'Erkek' : 'Kadın', 'UYDURMA YER',
        'Lise', 'UYDURMA MESLEK', 3, '', devir ? GVM[hedef] : GVM[bi], yil, nd === 'Alındı' ? ntar - talep : '', yil - (1980 + (i % 25))].concat(bos(12)).concat(['', i < 18 ? GVM[i] : '', '', 0]));
      B.es++; B.bolge[bi].es++; B.bolge[bi].kendi++;
      if (hkAd) { B.hastaAd++; B.bolge[bi].hastaAd++; }
      if (devir) { B.bolge[bi].giden++; B.bolge[hedef].es++; B.bolge[hedef].gelen++; if (hkAd) B.bolge[hedef].hastaAd++; }
    }
    var esBuf = kitap([['ANA SAYFA', [['Kök Hücre Eşleşme Takip'], [''], [''], [''], [''], ['']]], ['ANA TABLO', es]]);

    /* ---- 2. mihmandarlık – ürün taşıma: nakile giden her eşleşmenin iş emri; LİSTE’de her bölgeye üç personel ---- */
    var MH = ['SIRA NO', 'T00 BARKOD', 'AYNI BAĞIŞÇI SÜREÇ SIRASI', 'BAĞIŞÇI ADI SOYADI', 'HASTA KODU', 'YURT İÇİ/DIŞI', 'YÖNTEM', 'BAĞIŞÇININ ADRES İLİ', 'TALEBİN GELDİĞİ TARİH', 'TALEP ÇEŞİDİ', 'SÜRECİ TAKİP EDEN KHBM',
      'TOPLAMA (AFEREZ) MERKEZİ', 'TOPLAMA (AFEREZ) MERKEZİ İLİ', 'ŞEHİR İÇİ/DIŞI', 'SK TARİHİ', 'SK GİDİLDİ Mİ?', 'SK İPTAL/ERTELEME/VAZGEÇME', 'SK İPTAL/ERTELEME/VAZGEÇME NEDENİ', 'REVİZE SK TARİHİ', 'REVİZE SK GİDİLDİ Mİ?',
      'REVİZE SK İPTAL/ERTELEME/VAZGEÇME', 'SON SK TARİHİ', 'SAĞLIK DEĞERLENDİRME SONUCU', 'IDM TEKRARI', 'GCSF BAŞLAMA TARİHİ', 'ÜRÜN TOPLAMA TARİHİ', 'ÜRÜN TOPLAMA ERTELEME/İPTAL', 'ÜRÜN TOPLAMA ERTELEME/İPTAL NEDENİ',
      'REVİZE ÜRÜN TOPLAMA TARİHİ', 'REVİZE ÜRÜN TOPLAMA ERTELEME/İPTAL', 'İKİNCİ GÜN ÜRÜN TOPLAMA TARİHİ', 'ÜRÜN TAŞIMA PLANI YAPILDI', 'ÜRÜN TAŞIMA TARİHİ', 'BÖLGE ADI', '1. KURYE', '2. KURYE (TESLİM EDEN)', 'NAKİL MERKEZİ İLİ', 'TESLİM NAKİL MERKEZİ',
      'TOPLAMA DURUMU', 'TESLİM TARİHİ', 'TESLİM DURUMU', 'ÜRÜN TAŞIMA ŞEHİR İÇİ/DIŞI', 'VASITA', 'NOTLAR'];
    var pers = function (b, k) { return 'UYDURMA PERSONEL ' + (b + 1) + '-' + (k + 1); };
    var mih = [MH], sira = 0, surecler = [];
    kisi.forEach(function (p, j) {
      if (!p.nakil) return;
      var b = p.bolge, k = sira % 8, sk = p.talep + 12 + (sira % 5), top = sk + 22 + (sira % 6), yd = sira % 6 === 5, gelecek = top >= bugun;
      // k: 0–4 toplandı · 5 aferez reddi · 6 toplama ertelendi (yeni tarih yok) · 7 bağışçı vazgeçti
      var sds = k <= 4 || k === 6 ? 'UYGUN' : k === 5 ? 'AFEREZ MERKEZİ REDDİ' : 'BAĞIŞÇI VAZGEÇTİ', tie = k === 5 || k === 7 ? 'İPTAL' : k === 6 ? 'ERTELEME' : '', toplandi = k <= 4 && !gelecek;
      var tm = 'UYDURMA AFEREZ MERKEZİ ' + (b + 1) + (sira % 2 ? 'B' : 'A'), kendiKurye = sira % 4 !== 3, kb = kendiKurye ? b : (b + 1) % 18, k1 = pers(kb, sira % 3);
      var not = sira % 9 === 4 ? 'UYDURMA NOT: bağışçı arandı, ertelenmesini istemedi' : 'UYDURMA MİH NOTU ' + sira;
      mih.push([sira + 1, p.unit + '56', 1, p.ad, p.hk, yd ? 'YURT DIŞI' : 'YURT İÇİ', sira % 10 === 3 ? 'KEMİK İLİĞİ' : 'PERİFERİK', 'UYDURMA İL', p.talep + 2, 'TÜM SÜREÇ', GVM[b].replace(' GVM', ' KHBM'),
        tm, 'UYDURMA İL', 'ŞEHİR İÇİ', sk, sk < bugun ? 'EVET' : 'BEKLİYOR', '', '', '', '', '', sk, sk < bugun ? sds : '', '', toplandi ? top - 4 : '', top, tie, tie ? 'BAĞIŞÇI KAYNAKLI' : '',
        '', '', '', toplandi ? 'EVET' : '', toplandi ? top : '', toplandi ? GVM[kb].replace(' GVM', ' KHBM') : '', toplandi && !yd ? k1 : '', '', toplandi && !yd ? 'UYDURMA ŞEHİR ' + (sira % 4) : '', toplandi ? 'UYDURMA NAKİL MERKEZİ ' + (sira % 6) : '',
        toplandi ? 'TOPLANDI' : '', toplandi && !yd ? top : '', toplandi && !yd ? 'TESLİM EDİLDİ' : '', toplandi ? 'ŞEHİR DIŞI' : '', toplandi && !yd ? 'KARAYOLU' : '', not]);
      var durdu = sk < bugun && (k === 5 || k === 7 || k === 6);
      surecler.push({ kisi: j, b: b, sira: sira, toplandi: toplandi, durdu: durdu, k: k, sk: sk, top: top, kendiKurye: kendiKurye, yd: yd, notDurma: sira % 9 === 4 });
      B.mih++; B.bolge[b].surec++; if (durdu) B.bolge[b].durdu++; B.bolge[b].hastane[tm] = 1;
      sira++;
    });
    var liste = [];
    for (i = 0; i < 18; i++) for (var pk = 0; pk < 3; pk++) { liste.push(['', '', '', '', '', '', pers(i, pk), GVM[i].replace(' GVM', ' KHBM')]); B.bolge[i].personel++; }
    liste.push(['', '', '', '', '', '', 'UYDURMA FİRMA KURYESİ', 'FİRMA']);
    var mihBuf = kitap([['URUN_TASIMA', mih], ['LİSTE', liste]]);

    /* ---- 3. mali işler: toplanan her iki süreçten birinin bağışçısına üç gider; her bölgeye bir personel gideri ---- */
    var GH = ['SIRA NO', 'BÖLGE', 'FONKSİYON', 'HARCAMA KALEMİ', 'KİŞİ', 'BAĞIŞÇI İSMİ', 'REFAKATÇİ DURUMU', 'KONAKLAMA GÜN SAYISI', 'NOT', 'TUTAR', 'TARİH', 'AY'];
    var gider = [GH], gn = 0, ekle = function (b, kalem, kisiTur, isim, ref, gun, not, tutar, tarih) {
      gider.push([++gn, GVM[b].replace(' GVM', ' BKM'), 'MİHMANDARLIK', kalem, kisiTur, isim, ref, gun, not, tutar, tarih, DT.parts(tarih).m]); B.mali++;
    };
    surecler.forEach(function (s) {
      if (!s.toplandi || s.sira % 2) return;
      var p = kisi[s.kisi];
      ekle(s.b, 'YURTİÇİ GEÇİCİ GÖREV ULAŞIM GİDERLERİ', 'BAĞIŞÇI', p.ad, 'YOK', '', '213--bağışçı uçak bileti', 3200.5 + s.sira, s.top - 5);
      ekle(s.b, 'YURTİÇİ GEÇİCİ GÖREV KONAKLAMA GİDERLERİ', 'BAĞIŞÇI', p.ad, s.sira % 4 ? 'YOK' : 'VAR', 2, '212--bağışçı konaklama', 4100, s.top - 4);
      ekle(s.b, 'BAĞIŞÇILARA VERİLEN İKRAM VE PROMOSYON GİDERLERİ', 'BAĞIŞÇI', p.ad, 'YOK', '', '485--bağışçı yemeği', 850, s.top);
      B.bolge[s.b].gider += 3; B.bolge[s.b].giderBagli += 3;
    });
    for (i = 0; i < 18; i++) {
      ekle(i, 'AYLIKLAR', 'PERSONEL', '', '', '', 'personel ücreti', 50000, DT.serial(2026, 6, 15));
      ekle(i, 'YURTİÇİ GEÇİCİ GÖREV ULAŞIM GİDERLERİ', 'BAĞIŞÇI', 'UYDURMA TABLODA OLMAYAN BAĞIŞÇI ' + i, 'YOK', '', '213--bağışçı otobüs', 600, DT.serial(2026, 7, 1));
      B.bolge[i].gider++;
    }
    var maliBuf = kitap([['GİDER', gider]]);
    B.surecler = surecler; B.kisi = kisi; B.gvm = GVM;
    return { es: esBuf, mih: mihBuf, mali: maliBuf, b: B, bugun: bugun };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = TROrnek;
  root.TROrnek = TROrnek;
})(typeof window !== 'undefined' ? window : this);
