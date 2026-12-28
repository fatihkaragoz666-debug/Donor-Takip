'use strict';
/* Kurye belgesi testleri için uydurma “Organizasyon Talebi” çalışma kitabı (tests/kurye-belge.test.js, tests/kurye-belge-arayuz.test.js).
 * Gerçek kitabın yapısındadır: iş listesi (başlıkları satır sonlu, ürün sütunu başlıksız), rehber (merkezler, seferler, kuryeler aynı sayfada),
 * kurye kartları (K: her kart formdaki kurye bloğu ve fotoğrafı), kurye belgesi formu (KB-U) ve yanıltıcı sayfalar. İçerik baştan sona
 * uydurmadır: şehirler (Kuzeykent, Güneykent, Doğukent, Batıkent), kişiler, telefonlar (0500 000 …), e-postalar (example.org), kimlik
 * numaraları (denetim rakamları hesaplanmış sıra numaraları) ve resimler (düz renkli şekiller). Gerçek kitap depoya girmez.
 *
 *   module.exports(DT, X, bolgeAd) → { kitap, kitapBos (iş listesi olmayan), mih (uygulamadaki iş emri tablosu), V: beklenen değerler }
 */
var RES = { "foto1": "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA0JCgsKCA0LCgsODg0PEyAVExISEyccHhcgLikxMC4pLSwzOko+MzZGNywtQFdBRkxOUlNSMj5aYVpQYEpRUk//2wBDAQ4ODhMREyYVFSZPNS01T09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT0//wAARCABQADwDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwChRRRXpHCFFSQQyXEywwoXkc4Cit238LTPEGuLlYnP8Krux9Tkc1MqkYbsqMHLY56itbUdAurJWlQieFRksowQPcf4Z6Vk04yUldCcWtGFFFFMQUUUUAdd4Vs1ismu2wXmJAPooOP55/IVu1i+FrlJdM8gDDwMQfcEkg/zH4VtV5ta/O7nbTtyqwVw2vWa2WpuseBHIPMUDsD2/MH8MV3NcT4kuUudWcIOIV8vPqQTn9Tj8K0w1+YitblMqiiiu45QoorT0fSf7U879/5Xlbf4N2c59x6UpSUVdjSbdkU7O7msrhZ7dsMOoPRh6H2ro7fxTAYh9pt5Fk7+Xgg+/JGPpUX/AAif/T9/5C/+yo/4RP8A6fv/ACF/9lXPOdGe7NoxqR2ItR8SyTK0VkhiVhgyN9/8MdO/r+Fc/XS/8In/ANP3/kL/AOyo/wCET/6fv/IX/wBlThUpQVkxShUluc1RUtzF9nupYN27y3KZxjODioq6NzIK6Xwd/wAvn/AP/Zq5qul8Hf8AL5/wD/2asq/8Nl0vjR01FFFeadgUUUUAefan/wAhS7/67P8A+hGqtWtT/wCQpd/9dn/9CNVa9aOyOB7hXS+Dv+Xz/gH/ALNXNV0vg7/l8/4B/wCzVnX/AIbLpfGjpqKKK807AooooA8+1P8A5Cl3/wBdn/8AQjVWrWp/8hS7/wCuz/8AoRqrXrR2RwPc/9k=", "foto2": "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA0JCgsKCA0LCgsODg0PEyAVExISEyccHhcgLikxMC4pLSwzOko+MzZGNywtQFdBRkxOUlNSMj5aYVpQYEpRUk//2wBDAQ4ODhMREyYVFSZPNS01T09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT0//wAARCABQADwDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDOooorlPVCipIIZbiZIYELyOcKo71v23hKd4g1xdLE5/gVN+PqcjmmlciU4x3ZzlFbGpeHruxRpUInhUZLKMFR7j/DPTtWPRYcZKSugooopFBRRRQB2PhKyWKxa8bBeckKfRQcfzz+QrfrD8J3STaX9nAw9uxB9wSSD/MfhW5Wi2OCpfndwrgvEFktjqrpHgRyDzEA/hBzx+YP4Yrva4XxNdJdau4jHEK+Vn1IJz+pI/CiWxdC/MZNFFFZnYFFFami6P8A2r53+keV5W3+DdnOfcelMltRV2UrK8nsblZ7dtrjqD0Yeh9q6a28WW5iH2q3lWQdfLwQffkjH0/Wov8AhEP+n/8A8g//AGVH/CIf9P8A/wCQf/sqaTRjKVKW5DqXiiWZGisYzCjDBkY/P+GOnf1/CudrqP8AhEP+n/8A8g//AGVH/CIf9P8A/wCQf/sqGmxxnTirI5eipbqH7PdzQbt3lOybsYzg4zUVSbBXUeC/+X3/AIB/7NXL11Hgv/l9/wCAf+zVUdzOt8DOooooqzhCiiigDznVP+Qref8AXd//AEI1Vq1qn/IVvP8Aru//AKEaq1mejHYK6jwX/wAvv/AP/Zq5euo8F/8AL7/wD/2anHcit8DOooooqzhCiiigDznVP+Qref8AXd//AEI1Vq1qn/IVvP8Aru//AKEaq1mejHY//9k=", "foto3png": "iVBORw0KGgoAAAANSUhEUgAAAC0AAAA8CAIAAAB98qTzAAAAmElEQVR42u3WwQmAMAyFYVucshvoEB46hK7rXUGSVwqJ/DlKX/hItba03pYAVZcYhQMHDnutI+Fz648n+3VorYp2jr0Fgxq341sga+okhHdxndTXG8n23QrDcAVTzUMehj3OuY7jNw75L2qPZ9sXeSTGYML3VBiJPVIn9fUuTnsvjHVP5lzHgQMHDhw4cODAgQMHDhw4AjtugT8uuRWdFfIAAAAASUVORK5CYII=", "logoJ": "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", "logoP": "iVBORw0KGgoAAAANSUhEUgAAADAAAABACAYAAABcIPRGAAAA1klEQVR42u2ZQQ6FMAgFjQfxYJ7JO+vepFpaaIEOe6HDm5r4/7ZRFGVax3Xelv336AvaR2zfMgUSSAvw1sZKIxJICVDSxUIjEpBuWTsFEkgFUKuHpkYkkAZAqoWWRiSQAqBVBw2NSCA8QK8Gvc+vnYDWu7ynD3cgLID2h0lrPxQKCWD1I1VLXxQKB2D9h4W0PwqFArDWp2XOOgmM2r50Hpc4BMBofSRzUcg9wCx9auejkGuA2frUnAOF3AJ40efvPDkT8Lb9r3Nxid0BeNWndL7wCVBUZz0BzVLs/YX1cQAAAABJRU5ErkJggg==" };
module.exports = function (DT, X, bolgeAd) {
  var u8 = function (s) { return new Uint8Array(Buffer.from(s, 'base64')); };
  // denetim rakamları tutan uydurma kimlik numarası (9 rakamdan)
  function tc(dokuz) { var d = String(dokuz).split('').map(Number), tek = d[0] + d[2] + d[4] + d[6] + d[8], cift = d[1] + d[3] + d[5] + d[7], on = ((tek * 7 - cift) % 10 + 10) % 10; return String(dokuz) + on + ((tek + cift + on) % 10); }
  function Sayfa(ad) { this.name = ad; this.cols = [12]; this.rows = []; }
  Sayfa.prototype.koy = function (ref, v) { var m = /^([A-Z]+)(\d+)$/.exec(ref), c = X.colIndex(m[1]) - 1, r = +m[2] - 1; while (this.rows.length <= r) this.rows.push([]); this.rows[r][c] = v; return this; };
  Sayfa.prototype.hucre = function (r, c, v) { while (this.rows.length < r) this.rows.push([]); this.rows[r - 1][c - 1] = v; return this; };   // satır ve sütun 1’den
  var G = function (y, m, d) { return DT.serial(y, m, d); };
  var V = {};

  /* ---- rehber: merkezler, seferler, kuryeler ---- */
  V.TC = { bir: tc(100000001), iki: tc(100000002), rehber: tc(100000005), png: tc(100000004), hatali: '11111111111' };
  V.MERKEZ = [
    ['ÖRNEK KUZEYKENT TOPLAMA (AFEREZ) MERKEZİ', 'Deneme Mah. 1. Sokak No:1 00001', 'Merkez', 'KUZEYKENT', 'Deneme KİŞİ BİR', '0 500 000 00 11', 'tm1@example.org'],
    ['ÖRNEK DOĞUKENT TOPLAMA (AFEREZ) MERKEZİ', 'Deneme Mah. 2. Sokak No:2 00002', 'Doğu ', 'DOĞUKENT', 'Deneme KİŞİ İKİ', '90 500 000 00 12', 'tm2@example.org'],
    // aynı nakil merkezi kitapta iki kez: önce tek satırlı adla (başka ilçe), sonra iş listesindeki gibi iki satırlı adla → birebir aynı ad geçerli
    ['ÖRNEK GÜNEYKENT HASTANESİ ERİŞKİN HKHNM', 'Eski adres 9', 'Eskiilçe', 'GÜNEYKENT', 'Eski KİŞİ', '0500 000 00 29', ''],
    ['ÖRNEK GÜNEYKENT HASTANESİ\nERİŞKİN HKHNM', '(ÖRNEK BİNA)\nDeneme Bulvarı 3. Cadde No: 3', 'Güney', 'GÜNEYKENT', 'Deneme KİŞİ ÜÇ', '90 500 000 00 13', 'nm1@example.org'],
    ['ÖRNEK BATIKENT ÜNİVERSİTESİ HASTANESİ\nPEDİATRİK HKHNM', 'Deneme Kampüsü 4. Yol No:4', 'Batı', 'BATIKENT', 'Deneme KİŞİ DÖRT', '0500 000 00 14', '#'],
    ['ÖRNEK KUZEYKENT ŞEHİR HASTANESİ\nERİŞKİN HKHNM', 'Deneme Mah. 5. Sokak No:5', 'Merkez', 'KUZEYKENT', '#', '#', '']
  ];
  V.SEFER = [
    ['ZZ1001', 'Örnek Hava Yolları', 'KZK - Kuzeykent, Kuzeykent Havalimanı', 'GNK - Güneykent, Güneykent Havalimanı', '16:00', '17:10'],
    ['ZZ1001', 'Örnek Hava Yolları', 'KZK - Kuzeykent, Kuzeykent Havalimanı', 'GNK - Güneykent, Güneykent Havalimanı', '18:00', '19:00'],   // aynı kod ikinci kez: ilki geçerli
    ['ZZ1002', 'Örnek Hava Yolları', 'KZK - Kuzeykent, Kuzeykent Havalimanı', 'DGK- Doğukent, Doğukent Havalimanı', '20:50', '23:10'],
    ['ZZ2001', 'Deneme Hava Yolları', 'DGK- Doğukent, Doğukent Havalimanı', 'BTK - Batıkent, Batıkent Havalimanı', '02:00', '03:15'],
    ['ZZ2002', 'Deneme Hava Yolları', 'DGK- Doğukent, Doğukent Havalimanı', 'BTK - Batıkent, Batıkent Havalimanı', '23:55', '01:05'],
    ['ZZ1003', 'Örnek Hava Yolları', 'DGK- Doğukent, Doğukent Havalimanı', 'GNK - Güneykent, Güneykent Havalimanı', '10:00', '11:00'],
    ['ZZ3001', 'Deneme Hava Yolları', 'GNK - Güneykent, Güneykent Havalimanı', 'BTK - Batıkent, Batıkent Havalimanı', '13:00', '14:00'],
    ['ZZ1004', 'Örnek Hava Yolları', 'KZK - Kuzeykent, Kuzeykent Havalimanı', 'GNK - Güneykent, Güneykent Havalimanı', '23:40', '01:00'],   // gece yarısını geçen uçuş
    ['YHT 90001', 'Örnek Hızlı Tren', 'Kuzeykent Gar', 'Güneykent - Merkez Gar', '09:00', '12:00'],
    ['Kuzeykent - Batıkent', '', 'Toplama Merkezi (Kuzeykent)', '', '', ''],   // yalnız adı yazılı satır: dolu satırın önüne geçmez
    ['Kuzeykent - Batıkent', 'Türk Kızılay Aracı (300 Km)', 'Toplama Merkezi (Kuzeykent)', 'Nakil Merkezi (Batıkent)', '15:00', '19:00'],
    ['Doğukent - Güneykent', 'Türk Kızılay Aracı (410 Km)', 'Toplama Merkezi (Doğukent)', 'Nakil Merkezi (Güneykent)', 0.625, 0.875]   // saatler Excel’in gün kesriyle (15:00, 21:00)
  ];
  V.REHBER_KURYE = [
    ['DENEME KURYE BİR', 'TK_Ornek1@example.org', V.TC.bir, '0500 000 00 01', 'kurye.bir@example.org'],
    ['DENEME KURYE İKİ', 'TK_Ornek2@example.org', +V.TC.iki, '0500 000 00 02', 'kurye.iki@example.org'],   // kimlik numarası sayı olarak yazılı
    ['YALNIZ REHBERDE OLAN', 'TK_Ornek3@example.org', V.TC.rehber, '90 500 000 00 05', 'rehber@example.org']
  ];
  var rh = new Sayfa('Donoler');
  rh.rows.push(['', 'TM/NM', 'ADRES', 'İlçe', 'İl', 'Muhattap (Kişi)', 'Telefon', 'Eposta', '', '9', '10']);
  V.MERKEZ.slice(0, 2).forEach(function (m, i) { rh.rows.push([100 + i].concat(m)); });
  V.SEFER.slice(0, 5).forEach(function (s) { rh.rows.push(['KUZEYKENT\nXXX'].concat(s)); });
  V.MERKEZ.slice(2).forEach(function (m, i) { rh.rows.push([200 + i].concat(m)); });
  V.SEFER.slice(5).forEach(function (s) { rh.rows.push([''].concat(s)); });
  rh.rows.push([]); rh.rows.push([]);
  V.REHBER_KURYE.forEach(function (k) { rh.rows.push([''].concat(k)); });
  rh.rows.push(['', 'Kuzeykent - Güneykent']);   // yalnız güzergâh adı

  /* ---- kurye kartları (K) ---- */
  V.KART = [
    { r: 2, c: 6, grup: '01 Kuzeykent', ad: 'Deneme Kurye', soyad: 'BİR', gsm: '90 500 000 00 01', tc: V.TC.bir, uyruk: 'TR', lisan: 'TÜRKÇE', sofor: 'Örnek Kurum Genel Müdürlüğü', foto: 'foto1' },
    { r: 2, c: 39, grup: '02 Güneykent', ad: 'Deneme Kurye', soyad: 'İKİ', gsm: '', tc: +V.TC.iki, uyruk: 'TR', lisan: 'TÜRKÇE', sofor: 'Örnek Kurum Genel Müdürlüğü', foto: 'foto2' },
    { r: 2, c: 72, grup: '03 Doğukent', ad: 'Fotoğrafsız', soyad: 'ÜÇ', gsm: '90 500 000 00 03', tc: V.TC.hatali, uyruk: 'TR', lisan: 'TÜRKÇE', sofor: 'Örnek Kurum Genel Müdürlüğü', foto: '' },
    { r: 14, c: 6, grup: '04 Batıkent', ad: 'Png', soyad: 'FOTOĞRAFLI', gsm: '90 500 000 00 04', tc: V.TC.png, uyruk: 'TR', lisan: 'İNGİLİZCE', sofor: 'Örnek Kurum Genel Müdürlüğü', foto: 'foto3png' },
    { r: 14, c: 39, grup: '', ad: '', soyad: '', gsm: '', tc: '', uyruk: '', lisan: '', sofor: '', foto: '' }   // boş şablon kartı
  ];
  var ks = new Sayfa('K');
  V.KART.forEach(function (k) {
    var e = [['Adı First Name :', k.ad], ['Soyadı Surname :', k.soyad], ['Telefon(GSM) Cellphone :', k.gsm], ['Kimlik Numarası National ID :', k.tc], ['Lisan language :', k.lisan], ['Araç Şoförü Driver :', k.sofor]];
    if (k.grup) ks.hucre(k.r - 1, k.c - 4, k.grup);
    ks.hucre(k.r, k.c - 4, 'KURYE Detayları\nCourier Details');
    e.forEach(function (x, j) { ks.hucre(k.r + j * 2, k.c, x[0]); if (x[1] !== '') ks.hucre(k.r + j * 2 + 1, k.c, x[1]); });
    if (k.uyruk) ks.hucre(k.r + 7, k.c + 13, k.uyruk);
  });

  /* ---- kurye belgesi formu (KB-U) ve yanıltıcı sayfalar ---- */
  V.FORM = { dokNo: 'ÖRNEK F 05', revNo: '07', yayin: '01.02.2020', revT: '03.04.2021', kosul: 'Soğutulmuş (+2 °C - +8 °C)', canta: 'ÖRNEK ÇANTA 4L', saat: '14:30', lisan: 'TÜRKÇE', sofor: 'Örnek Kurum Genel Müdürlüğü', uyruk: 'TR',
    ulasim: { firma: 'ÖRNEK KURUM', kod: 'GÖREVLİ', nereden: 'Örnek Kurum Genel Müdürlüğü', nereye: 'Toplama Merkezi', kalkis: '14:00', varis: '15:00' },
    acil: [{ ad: 'ÖRNEK BANKA (09:00-18:00)', tel: '(0000) 000 00 01', eposta: 'banka@example.org' }, { ad: 'ÖRNEK KURUM (08:00-17:00)', tel: '(0000) 000 00 02', eposta: 'tasima@example.org' }],
    notlar: ['Birinci örnek dipnot: ürün toplama merkezinden alındıktan sonra en geç on altı saat içinde nakil merkezine teslim edilir.', 'İkinci örnek dipnot.', 'Üçüncü örnek dipnot.'],
    baslik: { tr: ['ÖRNEK KURUM', 'ÖRNEK DONÖR BANKASI'], en: ['EXAMPLE ORGANISATION', 'EXAMPLE DONOR REGISTRY'], ad: 'HÜCRESEL ÜRÜN TAŞIMA BELGESİ', adEn: 'COURIER DETAILS' },
    altBaslik: 'ÖRNEK DONÖR BANKASI', altAdres: 'Örnek Yerleşke Deneme Cad. No:0 Örnekkent', sonSatir: 'Örnek banka uydurma bir kurumdur  TR This registry is a made-up example' };
  function form(ad, F, ucusluUlasim) {
    var s = new Sayfa(ad), g = G(2026, 12, 30);
    s.koy('B1', F.dokNo).koy('K1', 'Belge NumarasıOrder Number').koy('K2', F.baslik.tr.join('\n')).koy('K3', F.baslik.en.join('\n')).koy('K4', F.baslik.ad + '\n' + F.baslik.adEn);
    s.koy('B5', 'Doküman No').koy('J5', ':').koy('K5', F.dokNo).koy('AF5', 'Revizyon No').koy('AO5', ':').koy('AP5', F.revNo).koy('AZ5', 'Sayfa : 1 / 1');
    s.koy('B6', 'Yayın Tarihi').koy('J6', ':').koy('K6', F.yayin).koy('AF6', 'Revizyon Tarihi').koy('AO6', ':').koy('AP6', F.revT);
    s.koy('B8', 'Hücresel Ürün Product :').koy('AD8', 'KURYE Detayları\nCourier Details').koy('AH8', 'Adı First Name :').koy('B9', 'Periferik Kök Hücre').koy('AH9', 'Şablon');
    s.koy('B10', 'Taşıma Koşulu Conditions of Transport:').koy('AH10', 'Soyadı Surname :').koy('B11', 'Soğutulmuş (+2 °C  -  +8 °C)').koy('AH11', 'KURYE');
    s.koy('B12', 'TÜRKÖK Donör Numarası Donor ID(assigned by TURKOK) :').koy('AH12', 'Telefon(GSM) Cellphone :').koy('P13', 'T00900000000000').koy('AH13', '90 500 000 00 00');
    s.koy('B14', 'TÜRKÖK Hasta Numarası Patient ID(assigned by TURKOK):').koy('AH14', 'Kimlik Numarası National ID :').koy('P15', 'XX00000P').koy('AH15', tc(100000009)).koy('AU15', F.uyruk);
    s.koy('B16', 'Toplama Tarihi Pick up Date :').koy('P16', 'Saat Time :').koy('AH16', 'Lisan language :').koy('B17', g).koy('P17', 14.5 / 24).koy('AH17', F.lisan);
    s.koy('B18', 'Taşıma Çantası Box Type:').koy('AH18', 'Araç Şoförü Driver :').koy('B19', F.canta).koy('AH19', F.sofor);
    s.koy('B20', 'TOPLAMA MERKEZİNE ULAŞIM Route to CC Destination');
    [21, 24].forEach(function (r, i) { s.koy('B' + r, String(i + 1)).koy('C' + r, 'Havayolu Airline / Uçuş Flight').koy('P' + r, 'Kalkış Departure / Varış Arrival').koy('AF' + r, 'Nereden Origin / Nereye Destination').koy('AZ' + r, 'Saat Time :'); });
    if (ucusluUlasim) s.koy('C22', 'Örnek Hava Yolları').koy('C23', 'ZZ7777').koy('AF22', 'bir yer').koy('AF23', 'başka yer').koy('AZ22', 0.5).koy('AZ23', 0.6);
    else s.koy('C22', F.ulasim.firma).koy('P22', g).koy('AF22', F.ulasim.nereden).koy('AZ22', 14 / 24).koy('C23', F.ulasim.kod).koy('P23', g).koy('AF23', F.ulasim.nereye).koy('AZ23', 15 / 24);
    ['C', 'P', 'AF', 'AZ'].forEach(function (c) { s.koy(c + '25', '-').koy(c + '26', '-'); });
    s.koy('B27', 'GÜZERGAH Itinerary').koy('B28', 'Hücresel Ürün Toplama Merkezi Collection Center').koy('AF28', 'Hematopoetik Kök Hücre Nakil Merkezi Transplant Center');
    s.koy('B38', 'TAŞIMATransport').koy('B39', 'X').koy('E39', 'ANA SEÇENEK Main Option').koy('B54', 'KonaklamaAccommodation');
    s.koy('B59', 'ACİL DURUM İLETİŞİM Emergency Contact');
    F.acil.forEach(function (e, i) { s.koy('B' + (60 + i), e.ad).koy('P' + (60 + i), e.tel).koy('Z' + (60 + i), '*').koy('AL' + (60 + i), 'E-Posta E-Mail ').koy('AV' + (60 + i), e.eposta + ' '); });
    s.koy('B62', F.notlar.map(function (n) { return '       * ' + n + ' '; }).join('\n'));
    s.koy('B63', F.altBaslik + '\n' + F.altAdres).koy('B64', F.sonSatir);
    return s;
  }
  var kbA = form('KB-A', Object.assign({}, V.FORM, { dokNo: 'BAŞKA F 99', revNo: '99', canta: 'BAŞKA ÇANTA' }), true), kbU = form('KB-U', V.FORM, false);
  var yaniltici = new Sayfa('F05DT');   // başka bir form: “First Name” var, “Route to CC” yok
  yaniltici.koy('B3', 'Doküman No').koy('BH3', 'Revizyon No').koy('B7', 'Hücresel Ürün :').koy('AA7', 'Adı First Name :').koy('AA8', 'Başka').koy('B19', 'Devir - Teslim');

  /* ---- iş listesi ---- */
  var IH = ['Takip\nNo', 'Yıl', 'Sıra\nNo', 'İşlem No\nGenel/Yıl\nNotlar', 'HASTA\nNo:', 'HASTA\nDoğum Tarihi:', 'HASTA\nKan Grubu:', '(08)\nDonör Numarası', 'DONÖR\nAdı Soyadı :', ' ', 'SDG Kan Numunesi', 'mL\nEDTA(Ö)', 'mL\nHeparin(Ö)', 'mL\nACD(Ö)', 'mL\nDüztüp(Ö)',
    'Ürün\nMiktarı', 'x 106 \nx 106', 'Hasta Kg', 'mL\nPlazma', 'mL\nürün Num.', 'mL\nEDTA(S)', 'mL\nHeparin(S)', 'mL\nACD(S)', 'mL\nDüztüp(S)', 'Hücresel Ürün Toplama Merkezi\nAFEREZ', 'Hücresel Ürün Teslimat Merkezi\nHKHNM', 'GA',
    'Tanışma/ Donör Sağlık Değerlendirme Tarihi', 'Hücresel Ürün Toplama Tarihi', 'IDM\nKontrol', 'TÜRKÖK \nKOORDİNATÖR', 'Haftalık Plan', 'Ürün Numarası', 'Taşıma Periyodu', 'Uçak / Tren ', 'Tıbbi Kurye'];
  var TM1 = V.MERKEZ[0][0], TM2 = V.MERKEZ[1][0], NM1 = V.MERKEZ[3][0], NM2 = V.MERKEZ[4][0], NM3 = V.MERKEZ[5][0], PKH = 'Periferik Kök Hücre';
  // [Takip No, hasta, donör, ürün, toplama merkezi, nakil merkezi, toplama tarihi, güzergâh, vasıta, kurye]
  V.IS = [
    ['UT-26-0001', 'XX10001P', 'T00900000000101', PKH, TM1, NM1, G(2026, 12, 30), 'Kuzeykent - Güneykent', 'ZZ1001', 'DENEME KURYE BİR'],        // doğrudan uçuş: eksiksiz
    ['UT-26-0002', 'XX10002P', 'T00900000000202', PKH, TM1, NM2, G(2026, 12, 29), 'Kuzeykent - Batıkent', 'ZZ1002', 'DENEME KURYE İKİ'],         // aktarma gerekir: iki aday
    ['UT-26-0003', 'XX10003P', 'T00900000000303', 'Kemik İliği (Harvest)', TM2, NM2, G(2026, 12, 29), 'Doğukent - Batıkent', 'ZZ1003', 'DENEME KURYE BİR', 'İPTAL OLABİLİR'],   // aktarma: tek aday
    ['UT-26-0004', 'XX10004P', 'T00900000000404', PKH, TM1, NM2, G(2026, 12, 31), 'Kuzeykent - Batıkent', 'Karayolu', 'DENEME KURYE İKİ', 'Numune teslim edildi'],       // karayolu, rehberde
    ['UT-26-0005', 'XX10005P', 'T00900000000505', PKH, TM1, NM3, G(2026, 12, 28), 'KUZEYKENT - KUZEYKENT', '', 'DENEME KURYE BİR'],              // vasıta boş, aynı il: şehir içi karayolu
    ['UT-26-0006', 'XX10006P', 'T00900000000606', PKH, TM1, NM1, G(2026, 12, 30), 'Kuzeykent - Güneykent', 'ZZ9999', 'DENEME KURYE BİR'],        // uçuş rehberde yok
    ['UT-26-0007', 'XX10007P', 'T00900000000707', PKH, TM1, NM1, G(2026, 12, 30), 'Kuzeykent - Güneykent', 'ZZ1001', 'REHBERDE OLMAYAN KİŞİ'],   // kurye rehberde yok
    ['UT-26-0008', 'XX10008P', 'T00900000000808', PKH, TM1, NM1, G(2026, 12, 30), 'Kuzeykent - Güneykent', 'ZZ1001', 'DENEME KURYE BİRR'],       // yazım farkı
    ['UT-26-0009', 'XX10009P', 'T00900000000909', PKH, TM1, NM1, G(2027, 1, 2), 'Kuzeykent - Güneykent', 'ZZ1001', ''],                          // kurye yok
    ['UT-26-0010', 'XX10010P', 'T00900000001010', PKH, TM1, 'ÖRNEK YOK HASTANESİ', G(2026, 12, 30), 'Kuzeykent - Güneykent', 'ZZ1001', 'DENEME KURYE BİR'],   // nakil merkezi rehberde yok
    ['UT-26-0011', 'XX10011P', 'T00900000001111', 'DLI', TM1, NM1, G(2026, 12, 30), 'Kuzeykent - Güneykent', 'YHT 90001', { v: 'DENEME KURYE İKİ ', f: 'AJ3' }],   // tren; kurye formülle, sonunda boşluk
    ['UT-26-0012', 'XX10012P', 'T00900000001212', PKH, TM1, NM1, G(2026, 12, 31), 'Kuzeykent - Güneykent', 'ZZ1004', 'DENEME KURYE BİR'],        // gece yarısını geçen uçuş, yıl sonu
    ['UT-26-0013', 'XX10013P', 'T00900000001313', PKH, TM1, NM1, G(2026, 12, 30), 'Kuzeykent - Güneykent', 'Diğer', 'DENEME KURYE BİR'],         // vasıta belirsiz
    ['UT-26-0014', 'XX10014P', 'T00900000001414', PKH, TM1, NM1, G(2026, 12, 30), 'Kuzeykent - Güneykent', 'ZZ1001', 'FOTOĞRAFSIZ ÜÇ'],          // kimlik numarası hatalı, fotoğraf yok
    ['UT-26-0015', 'XX10015P', 'T00900000001515', PKH, TM1, NM1, G(2027, 1, 5), 'Kuzeykent - Güneykent', 'ZZ1001', 'DENEME KURYE BİR'],          // sonraki hafta
    ['UT-25-0900', 'XX10900P', 'T00900000090000', PKH, TM1, NM1, '-', '', '', ''],                                                                // tarih yazı
    ['UT-26-0001', 'XX19999P', 'T00900000099999', PKH, TM2, NM2, G(2026, 12, 30), 'Doğukent - Batıkent', 'ZZ2001', 'DENEME KURYE İKİ'],          // aynı Takip No ikinci kez: ilki geçerli
    ['UT-26-0016', 'XX10016P', 'T00900000001616', PKH, TM1, NM1, G(2026, 12, 30), 'Kuzeykent - Güneykent', 'zz 1001', 'PNG FOTOĞRAFLI'],         // kodun yazımı farklı; fotoğraf PNG
    ['UT-26-0017', 'XX10017P', 'T00900000001717', PKH, TM2, NM1, G(2026, 12, 29), 'Doğukent - Güneykent', 'ARABA', 'YALNIZ REHBERDE OLAN'],      // karayolu (saatler gün kesri); kurye yalnız rehberde
    ['UT-26-0018', 'XX10018P', 'T00900000001818', PKH, TM1, NM1, G(2026, 12, 30), 'Kuzeykent - Güneykent', 'ZZ1001', 'DENEME KURYE BİR'],        // uygulamada başka kurye ve tarih atanmış
    ['UT-26-0019', 'XX10019P', 'T00900000001919', PKH, TM1, NM1, G(2026, 12, 30), 'Kuzeykent - Güneykent', 'ZZ1001', 'DENEME KURYE BİR'],        // uygulamada iki kurye: devir teslim
    ['UT-26-0020', 'XX1ÖZEL', 'T00900000002020', PKH, TM1, NM1, G(2027, 1, 12), 'Kuzeykent - Güneykent', 'ZZ1001', 'DENEME KURYE BİR'],          // hasta numarasında Türkçe harf: barkod yazılamaz
    // iş listesindeki not sütunu (11. öge): iptal ve erteleme haftanın listesine girmez; teslim edilen listede kalır, eksik sayılmaz
    ['UT-26-0021', 'XX10021P', 'T00900000002121', PKH, TM1, NM1, G(2026, 12, 30), 'Kuzeykent - Güneykent', 'ZZ1001', 'DENEME KURYE BİR', 'İPTAL (Donör Vazgeçti)'],
    ['UT-26-0022', 'XX10022P', 'T00900000002222', PKH, TM1, NM1, G(2026, 12, 29), 'Kuzeykent - Güneykent', '', '', 'Erteleme'],
    ['UT-26-0023', 'XX10023P', 'T00900000002323', PKH, TM1, NM1, G(2026, 12, 28), 'Kuzeykent - Güneykent', 'ZZ9999', 'DENEME KURYE İKİ', 'Hücresel ürün teslim edildi.']
  ];
  V.DURUM = { 'UT-26-0021': 'iptal', 'UT-26-0022': 'ertele', 'UT-26-0023': 'teslim' };   // 0003 (“iptal olabilir”) ve 0004 (“numune teslim edildi”) durum sayılmaz
  var il = new Sayfa('2026 İş Listesi');
  il.rows.push(IH);
  V.IS.forEach(function (r, i) {
    var s = []; s[0] = r[0]; s[1] = '20' + r[0].slice(3, 5); s[2] = i + 1; s[4] = r[1]; s[5] = G(2001, 1, 1 + i); s[6] = 'A Rh+'; s[7] = r[2]; s[8] = 'UYDURMA BAĞIŞÇI ADI ' + i; s[9] = r[3]; s[10] = 'Talep Yok';
    s[3] = r[10] || (i % 5 === 0 ? 'UYDURMA SERBEST NOT ' + i : ''); s[24] = r[4]; s[25] = r[5]; s[28] = r[6]; s[30] = 'UYDURMA KOORDİNATÖR'; s[33] = r[7]; s[34] = r[8]; s[35] = r[9];
    il.rows.push(s);
  });
  il.rows.push(['', '', '', '', 'XX1BOSP', '', '', 'T00900000000001', 'UYDURMA BAĞIŞÇI ADI BOŞ']);   // Takip No’suz satır: iş emri değil
  V.IS_N = V.IS.length;

  /* ---- kitap: sayfalar, çizimler (logo ve fotoğraflar) ---- */
  var sayfalar = [new Sayfa('Sayfa2'), kbA, il, rh, ks, yaniltici, kbU], adNo = {};
  sayfalar.forEach(function (s, i) { adNo[s.name] = i + 1; });
  function cizim(no, resimler) {   // resimler: [[sütun (0’dan), satır (0’dan), ad, uzantı]]
    var rel = '', x = '';
    resimler.forEach(function (r, i) {
      rel += '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/' + r[2] + '.' + r[3] + '"/>';
      x += '<xdr:twoCellAnchor editAs="oneCell"><xdr:from><xdr:col>' + r[0] + '</xdr:col><xdr:colOff>61384</xdr:colOff><xdr:row>' + r[1] + '</xdr:row><xdr:rowOff>58992</xdr:rowOff></xdr:from><xdr:to><xdr:col>' + (r[0] + 8) + '</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>' + (r[1] + 8) +
        '</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="' + (i + 2) + '" name="Resim ' + (i + 1) + '"/><xdr:cNvPicPr/></xdr:nvPicPr><xdr:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="rId' + (i + 1) +
        '"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr/></xdr:pic><xdr:clientData/></xdr:twoCellAnchor>';
    });
    return [
      { name: 'xl/worksheets/_rels/sheet' + no + '.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="mailto:ornek@example.org" TargetMode="External"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing' + no + '.xml"/></Relationships>' },
      { name: 'xl/drawings/drawing' + no + '.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">' + x + '</xdr:wsDr>' },
      { name: 'xl/drawings/_rels/drawing' + no + '.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + rel + '</Relationships>' }
    ];
  }
  function kitapYap(L) {
    var files = X.buildXlsx(L, true), no = {};
    L.forEach(function (s, i) { no[s.name] = i + 1; });
    files.forEach(function (f) {   // formül sonucu, sonunda boşlukla: Excel böyle yazar (<v xml:space="preserve">)
      if (typeof f.data === 'string' && f.data.indexOf('<v>DENEME KURYE İKİ </v>') >= 0) f.data = f.data.replace('<v>DENEME KURYE İKİ </v>', '<v xml:space="preserve">DENEME KURYE İKİ </v>');
    });
    if (no['KB-U']) files = files.concat(cizim(no['KB-U'], [[51, 8, 'foto2', 'jpeg'], [51, 1, 'logoP', 'png'], [0, 0, 'logoJ', 'jpeg']]));   // sağ üstte PNG logo, sol üstte JPEG logo, kurye bloğunda bir fotoğraf (logo sayılmaz)
    if (no.K) files = files.concat(cizim(no.K, [[23, 2, 'foto1', 'jpeg'], [56, 2, 'foto2', 'jpeg'], [23, 14, 'foto3png', 'PNG']]));
    ['foto1.jpeg', 'foto2.jpeg', 'logoJ.jpeg', 'logoP.png', 'foto3png.PNG'].forEach(function (ad) { files.push({ name: 'xl/media/' + ad, data: u8(RES[ad.split('.')[0]]) }); });
    return X.zip(files);
  }
  var kitap = kitapYap(sayfalar), kitapBos = kitapYap([new Sayfa('Sayfa2'), rh, kbU]), kitapRehbersiz = kitapYap([il, kbU]);
  V.FOTO = { foto1: u8(RES.foto1), foto2: u8(RES.foto2), logoJ: u8(RES.logoJ) };

  /* ---- uygulamadaki iş emri tablosu (Koordinasyon Mihmandarlık: URUN_TASIMA) ---- */
  var MH = ['SIRA NO', 'T00 BARKOD', 'AYNI BAĞIŞÇI SÜREÇ SIRASI', 'BAĞIŞÇI ADI SOYADI', 'HASTA KODU', 'YURT İÇİ/DIŞI', 'YÖNTEM', 'BAĞIŞÇININ ADRES İLİ', 'TALEBİN GELDİĞİ TARİH', 'TALEP ÇEŞİDİ', 'SÜRECİ TAKİP EDEN KHBM',
    'TOPLAMA (AFEREZ) MERKEZİ', 'TOPLAMA (AFEREZ) MERKEZİ İLİ', 'SK TARİHİ', 'SK GİDİLDİ Mİ?', 'SAĞLIK DEĞERLENDİRME SONUCU', 'ÜRÜN TOPLAMA TARİHİ', 'ÜRÜN TOPLAMA ERTELEME/İPTAL', 'REVİZE ÜRÜN TOPLAMA TARİHİ', 'İKİNCİ GÜN ÜRÜN TOPLAMA TARİHİ',
    'ÜRÜN TAŞIMA PLANI YAPILDI', 'ÜRÜN TAŞIMA TARİHİ', 'BÖLGE ADI', '1. KURYE', '2. KURYE (TESLİM EDEN)', 'NAKİL MERKEZİ İLİ', 'TESLİM NAKİL MERKEZİ', 'TOPLAMA DURUMU', 'TESLİM TARİHİ', 'TESLİM DURUMU', 'VASITA', 'NOTLAR'];
  var bl = (bolgeAd || 'UYDURMA BÖLGE') + ' KHBM';
  var mihSatir = function (n, donor, hasta, top, tast, k1, k2, o) { o = o || {}; return [n, donor, 1, 'UYDURMA BAĞIŞÇI ADI ' + n, hasta, o.yurt || 'YURT İÇİ', 'PERİFERİK', 'UYDURMA İL', top - 40, 'TÜM SÜREÇ', bl, o.tm || 'UYDURMA AFEREZ MERKEZİ', o.tmIl || 'UYDURMA İL', top - 30, 'EVET', 'UYGUN', top, '', '', '', tast ? 'EVET' : '', tast || '', '', k1, k2, o.nmIl || 'UYDURMA İL', o.nm || 'UYDURMA NAKİL MERKEZİ', '', '', '', o.vas || 'HAVAYOLU', '']; };
  V.MIH = [
    mihSatir(1, 'T00900000001818', 'XX10018P', G(2026, 12, 30), G(2026, 12, 31), 'DENEME KURYE İKİ', ''),          // kurye ve taşıma tarihi uygulamadan
    mihSatir(2, 'T00900000001919', 'XX10019P', G(2026, 12, 30), G(2026, 12, 30), 'DENEME KURYE BİR', 'DENEME KURYE İKİ'),   // iki kurye: devir teslim
    mihSatir(3, 'T00900000000101', 'XX10001P', G(2026, 6, 10), G(2026, 6, 10), 'YALNIZ REHBERDE OLAN', ''),         // aynı bağışçı ve hastanın altı ay önceki süreci: bu iş emrinin değil
    mihSatir(4, 'T00900000000909', 'XX10009P', G(2027, 1, 2), '', '', ''),                                           // atama yapılmamış
    mihSatir(5, 'T00900000007777', 'XX17777P', G(2026, 12, 29), G(2026, 12, 29), 'DENEME KURYE BİR', ''),           // iş listesinde olmayan iş emri
    // gelecek hafta: yalnız uygulamada planlı, kuryesi atanmış; kitabın iş listesinde yok. Merkez adları kısa yazılmış, uçuş kodu yok
    mihSatir(6, 'T00900000008888', 'XX18888P', G(2027, 1, 6), G(2027, 1, 6), 'DENEME KURYE BİR', '', { tm: 'KUZEYKENT TERAPÖTİK AFEREZ MERKEZİ', tmIl: 'KUZEYKENT', nm: 'GÜNEYKENT HASTANESİ', nmIl: 'GÜNEYKENT' }),
    // gelecek hafta, karayolu, merkez adları rehberdeki gibi ama tek satır: Takip No yazılınca hazır
    mihSatir(7, 'T00900000009999', 'XX19999P', G(2027, 1, 7), G(2027, 1, 7), 'DENEME KURYE İKİ', '', { tm: 'ÖRNEK KUZEYKENT TOPLAMA (AFEREZ) MERKEZİ', tmIl: 'KUZEYKENT', nm: 'ÖRNEK BATIKENT ÜNİVERSİTESİ HASTANESİ PEDİATRİK HKHNM', nmIl: 'BATIKENT', vas: 'KARAYOLU' }),
    mihSatir(8, 'T00900000006666', 'XX16666P', G(2027, 1, 8), '', '', ''),                                           // gelecek hafta toplaması var, kurye atanmamış
    mihSatir(9, 'T00900000005555', 'XX18999P', G(2027, 1, 6), '', '', '', { yurt: 'YURT DIŞI', nm: 'YURT DIŞI (ÖRNEK ÜLKE)', nmIl: 'YURT DIŞI', tm: 'ÖRNEK KUZEYKENT TOPLAMA (AFEREZ) MERKEZİ', tmIl: 'KUZEYKENT' })   // yurt dışına: kurye atanmaz, eksik sayılmaz
  ];
  var liste = [['', '', '', '', '', '', 'DENEME KURYE BİR', bl], ['', '', '', '', '', '', 'DENEME KURYE İKİ', bl], ['', '', '', '', '', '', 'YALNIZ REHBERDE OLAN', bl], ['', '', '', '', '', '', 'FOTOĞRAFSIZ ÜÇ', bl]];
  var mih = X.buildXlsx([{ name: 'URUN_TASIMA', cols: MH.map(function () { return 14; }), rows: [MH].concat(V.MIH) }, { name: 'LİSTE', cols: [10], rows: liste }]);
  return { kitap: kitap, kitapBos: kitapBos, kitapRehbersiz: kitapRehbersiz, mih: mih, V: V, tc: tc };
};
