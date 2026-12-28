'use strict';
/* Kurye belgesi (js/kurye-belge.js): “Hücresel Ürün Taşıma Belgesi / Courier Details” formunun kitaptan kendiliğinden doldurulması.
 * Kitap testin içinde üretilir (tests/kurye-belge-ornek.js: uydurma şehirler, kişiler, numaralar ve resimler; gerçek kitap depoya girmez).
 * Beklenen değerler uygulamadan değil, kitabı kuran tablolardan (V) ve JavaScript’in kendi takviminden alınır.
 * Barkod: sabit örneklerin simge dizileri geliştirme sırasında bağımsız bir çözücüyle (Python; desen tablosu reportlab’ınkiyle karşılaştırıldı,
 * her dizi çözülüp özgün metinle ve denetim karakteriyle doğrulandı; PDF’in görüntüsündeki barkod da çözüldü) doğrulandı; ayrıntı docs/kurye-belgesi.md.
 * Çalıştırma: node tests/kurye-belge.test.js */
var assert = require('assert'), path = require('path'), W = path.join(__dirname, '../app/src/main/assets/www/js');
globalThis.window = globalThis;
['defaults', 'logic', 'tckn', 'xlsx-io', 'gm', 'koor-tablo', 'pdf-font', 'pdf-rapor', 'pdf-sifre', 'pdf-oku', 'kurye-belge'].forEach(function (f) { require(path.join(W, f + '.js')); });
var DT = globalThis.DT, X = globalThis.XLSXIO, KBL = globalThis.KBL, KT = globalThis.KT, GM = globalThis.GM, TK = globalThis.TK, P = globalThis.PDFOku;
var O = require('./kurye-belge-ornek.js')(DT, X, GM.BOLGE[1].ad), V = O.V;
var n = 0, kuyruk = Promise.resolve();
function test(ad, f) { kuyruk = kuyruk.then(function () { return f(); }).then(function () { n++; console.log('  ✓ ' + ad); }, function (e) { console.log('  ✗ ' + ad); console.error(e); process.exit(1); }); }
var ab = function (u) { return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength); };
// bağımsız takvim: uzun tarih yazısı JavaScript’in Date nesnesinden
var AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'], GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
var uzun = function (y, m, d, art) { var t = new Date(Date.UTC(y, m - 1, d + (art || 0))); return t.getUTCDate() + ' ' + AY[t.getUTCMonth()] + ' ' + t.getUTCFullYear() + ' ' + GUN[t.getUTCDay()]; };
var K, T, no = function (x) { return KBL.isNo(K, x); }, belge = function (x, o) { return KBL.belge(K, no(x), o); };
// uygulamadaki iş emri tablosu (T) ile iş listesinin bağı; iş emrinin kaydı; listede olmayan kaydın belgesi
var BUGUN = DT.serial(2026, 12, 28), bag = function () { return KBL.bag(K, KT, T, BUGUN); }, atama = function (x) { var b = bag(), a = b.l2a.get(no(x)); return a == null ? null : b.kayit(a); }, sanal = function (i) { return KBL.belge(K, -1, { atama: bag().kayit(i) }); };
var eksikler = function (B) { return B.uyari.filter(function (u) { return u.s === 2; }).map(function (u) { return u.y; }); }, bilgiler = function (B) { return B.uyari.filter(function (u) { return u.s === 1; }).map(function (u) { return u.y; }); };
var ayak = function (B, on) { return ['f', 'k', 'n', 'y', 'ks', 'vs'].map(function (x) { return B.alan[on + x]; }); };

test('kitap sayfa adlarından tanınır; başka kitaplar tanınmaz', function () {
  assert.strictEqual(KBL.tani(['Donoler', 'Sayfa2', '2025 İş Listesi', 'KB-U', 'K']), true);
  assert.strictEqual(KBL.tani(['2026 IS LISTESI', 'KB-A']), true, 'Türkçe harfsiz yazım');
  [['ANA TABLO', 'Donör Kayıt'], ['URUN_TASIMA', 'LİSTE'], ['2025 İş Listesi'], ['Donoler', 'KB-U'], []].forEach(function (N) { assert.strictEqual(KBL.tani(N), false, N.join(',')); });
});

test('okuma: sayfalar başlıklarıyla bulunur; iş listesi, rehber, kurye kartları, form ve resimler', function () {
  return KBL.oku(ab(O.kitap), { dosya: 'Ornek Organizasyon Talebi.xlsx', zaman: 1 }).then(function (k) {
    K = k;
    assert.deepStrictEqual(K.sayfa, { is: ['2026 İş Listesi'], rehber: 'Donoler', kart: 'K', form: 'KB-U' }, 'KB-A önce gelse de KB-U; başka form (F05DT) seçilmez');
    assert.strictEqual(K.is.length, V.IS.length, 'Takip No’su olmayan satır iş emri değildir');
    assert.strictEqual(K.merkez.length, V.MERKEZ.length);
    assert.strictEqual(K.sefer.length, V.SEFER.length + 1, 'yalnız adı yazılı güzergâh da seferdir');
    assert.deepStrictEqual(K.say, { is: V.IS.length, kuryeli: V.IS.filter(function (r) { return r[9]; }).length, tarihli: V.IS.filter(function (r) { return typeof r[6] === 'number'; }).length, merkez: 6, sefer: 13, kurye: 5, foto: 2, kimlik: 5, logo: 1 });
    // iş emri satırı kitaptaki değerlerle birebir (tarih yazıysa boş)
    V.IS.forEach(function (r, i) {
      var b = r.slice(0, 10).map(function (v) { return v && typeof v === 'object' ? v.v.trim() : v; }); b[6] = typeof b[6] === 'number' ? b[6] : null;
      b[10] = V.DURUM[r[0]] || '';   // not sütunundan yalnız durum: iptal, erteleme, teslim edildi
      assert.deepStrictEqual(K.is[i], b, r[0] + ' satırı');
    });
    // form sabitleri kitaptan (kodda yazılı değil)
    ['dokNo', 'revNo', 'yayin', 'revT', 'baslik', 'kosul', 'canta', 'saat', 'lisan', 'sofor', 'uyruk', 'ulasim', 'acil', 'notlar', 'altBaslik', 'altAdres', 'sonSatir'].forEach(function (a) { assert.deepStrictEqual(K.form[a], V.FORM[a], 'form.' + a); });
    // kuryeler: kart ve rehber satırı kimlik numarasıyla birleşir; rehberde olup kartı olmayan da listededir
    var kr = function (ad) { return KBL.kuryeBul(K, ad); }, bir = kr('DENEME KURYE BİR'), iki = kr('Deneme Kurye İKİ'), reh = kr('YALNIZ REHBERDE OLAN');
    assert.deepStrictEqual([bir.ad, bir.soyad, bir.gsm, bir.tc, bir.uyruk, bir.lisan, bir.sofor, bir.grup, bir.eposta, bir.bolge], ['Deneme Kurye', 'BİR', '90 500 000 00 01', V.TC.bir, 'TR', 'TÜRKÇE', 'Örnek Kurum Genel Müdürlüğü', '01 Kuzeykent', 'kurye.bir@example.org', 'TK_Ornek1@example.org']);
    assert.deepStrictEqual([iki.gsm, iki.tc, iki.eposta], ['0500 000 00 02', V.TC.iki, 'kurye.iki@example.org'], 'karttaki boş telefon rehberden; sayı olarak yazılı kimlik numarası');
    assert.deepStrictEqual([reh.ad, reh.soyad, reh.gsm, reh.tc, reh.foto], ['Yalnız Rehberde', 'OLAN', '90 500 000 00 05', V.TC.rehber, null]);
    assert.strictEqual(K.kurye.filter(function (x) { return !x.ad && !x.soyad; }).length, 0, 'boş şablon kartı kurye değildir');
    // fotoğraflar kartın hücrelerine göre doğru kuryede; baytlar kitaptakiyle aynı (JPEG olduğu gibi alınır)
    assert.deepStrictEqual([bir.foto.w, bir.foto.h, Buffer.from(bir.foto.veri).equals(Buffer.from(V.FOTO.foto1))], [60, 80, true]);
    assert.strictEqual(Buffer.from(iki.foto.veri).equals(Buffer.from(V.FOTO.foto2)), true);
    assert.strictEqual(kr('PNG FOTOĞRAFLI').foto, null, 'PNG fotoğrafı tarayıcı çevirir (tarayıcı testinde); burada alınmaz');
    // logolar: formun üst satırlarındaki resimler (kurye bloğundaki fotoğraf logo değildir)
    assert.deepStrictEqual([K.logo.sol.w, K.logo.sol.h, Buffer.from(K.logo.sol.veri).equals(Buffer.from(V.FOTO.logoJ)), K.logo.sag], [64, 64, true, undefined]);
    assert.strictEqual(KBL.dogrula(K), true); assert.strictEqual(KBL.dogrula({ surum: 0 }), false);
  });
});

test('okuma: iş listesi olmayan kitap geri çevrilir; rehbersiz kitap yüklenir, eksikler belgede söylenir', function () {
  return KBL.oku(ab(O.kitapBos), {}).then(function () { assert.fail('yüklenmemeliydi'); }, function (e) { assert.strictEqual(e.kod, 'ISYOK'); })
    .then(function () { return KBL.oku(ab(O.kitapRehbersiz), {}); }).then(function (k2) {
      assert.deepStrictEqual([k2.sayfa.rehber, k2.sayfa.kart, k2.merkez.length, k2.kurye.length], ['', '', 0, 0]);
      var B = KBL.belge(k2, KBL.isNo(k2, 'UT-26-0001'));
      assert.deepStrictEqual(eksikler(B), ['Kurye rehberde yok: DENEME KURYE BİR (telefon ve kimlik numarası bulunamadı)', 'Toplama merkezi rehberde yok: adres ve iletişim bulunamadı', 'Nakil merkezi rehberde yok: adres ve iletişim bulunamadı', 'Sefer rehberde yok: ZZ1001']);
    });
});

test('okuma: formül sonucu sonunda boşlukla yazılmış hücre (<v xml:space="preserve">) boş okunmaz', function () {
  assert.strictEqual(K.is[no('UT-26-0011')][9], 'DENEME KURYE İKİ');
  var xml = '<row r="1"><c r="A1" t="str"><f>B1</f><v xml:space="preserve"> baş ve son </v></c><c r="B1" t="str"><f>C1</f><v>düz</v></c><c r="C1"><v>7</v></c></row>', R = X.parseSheet(xml, []), sat = [];
  assert.deepStrictEqual([R[1][1].v, R[1][2].v, R[1][3].v], [' baş ve son ', 'düz', 7]);
  X.eachRow(xml, [], {}, function (r, c) { sat.push(c); });
  assert.deepStrictEqual(sat, [{ 1: ' baş ve son ', 2: 'düz', 3: 7 }]);
});

test('kaynakta bağışçının adı, hastanın doğum tarihi ve koordinatör yoktur (yalnız belgenin gerektirdiği sütunlar okunur)', function () {
  var yazi = JSON.stringify(K, function (k, v) { return k === 'veri' ? undefined : v; });
  ['UYDURMA BAĞIŞÇI ADI', 'UYDURMA KOORDİNATÖR', 'A Rh+', 'Talep Yok', 'UYDURMA SERBEST NOT', 'Donör Vazgeçti', 'teslim edildi'].forEach(function (x) { assert.strictEqual(yazi.indexOf(x), -1, x); });
});

test('belge · doğrudan uçuş: bütün alanlar kitaptaki satırlardan (Excel’deki DÜŞEYARA’ların karşılığı)', function () {
  var B = belge('UT-26-0001'), a = B.alan, tm = V.MERKEZ[0], nm = V.MERKEZ[3], u = V.SEFER[0], F = V.FORM;
  assert.strictEqual(B.is.hasta, 'XX10001P', 'aynı Takip No iki satırdaysa ilki');
  assert.deepStrictEqual([a.no, a.urun, a.kosul, a.donor, a.hasta, a.tarih, a.saat, a.canta], ['UT-26-0001', 'Periferik Kök Hücre', F.kosul, 'T00900000000101', 'XX10001P', uzun(2026, 12, 30), '14:30', F.canta]);
  assert.strictEqual(uzun(2026, 12, 30), '30 Aralık 2026 Çarşamba');
  assert.deepStrictEqual([a.kAd, a.kSoyad, a.kGsm, a.kTc, a.kUyruk, a.kLisan, a.sofor], ['Deneme Kurye', 'BİR', '90 500 000 00 01', V.TC.bir, 'TR', 'TÜRKÇE', F.sofor]);
  assert.deepStrictEqual(ayak(B, 'u1').concat([a.u1kt, a.u1vt]), [F.ulasim.firma, F.ulasim.kod, F.ulasim.nereden, F.ulasim.nereye, '14:00', '15:00', uzun(2026, 12, 30), uzun(2026, 12, 30)]);
  assert.deepStrictEqual(ayak(B, 'u2'), ['-', '-', '-', '-', '-', '-']);
  assert.deepStrictEqual([a.tmAd, a.tmAdres, a.tmIlce, a.tmIl, a.tmKisi, a.tmTel], [tm[0], tm[1], tm[2], tm[3], tm[4], '90 500 000 00 11']);
  // nakil merkezi: iş listesindeki iki satırlı adla birebir aynı olan satır (tek satırlı adla yazılmış eski satır değil); adresin satır sonu boşluk olur
  assert.deepStrictEqual([a.nmAd, a.nmAdres, a.nmIlce, a.nmIl, a.nmKisi, a.nmTel], [nm[0], '(ÖRNEK BİNA) Deneme Bulvarı 3. Cadde No: 3', 'Güney', 'GÜNEYKENT', nm[4], nm[5]]);
  assert.deepStrictEqual(ayak(B, 'a1'), [u[1], 'ZZ1001', u[2], u[3], '16:00', '17:10'], 'aynı kod iki satırdaysa ilki (18:00 değil)');
  assert.deepStrictEqual([a.anaT, a.a1kt, a.a1vt, a.yedT, a.y1kt, a.y1vt], [uzun(2026, 12, 30), uzun(2026, 12, 30), uzun(2026, 12, 30), uzun(2026, 12, 30, 1), uzun(2026, 12, 30, 1), uzun(2026, 12, 30, 1)]);
  assert.deepStrictEqual(ayak(B, 'a2').concat(ayak(B, 'y2')), ['-', '-', '-', '-', '-', '-', '-', '-', '-', '-', '-', '-']);
  assert.deepStrictEqual(ayak(B, 'y1'), ayak(B, 'a1'), 'yedek seçenek: ertesi gün aynı sefer');
  assert.deepStrictEqual([B.eksik, B.uyari.length, KBL.bicim(B), B.kaynak, B.devir, B.duzeltme.length], [0, 0, 'Doğrudan uçuş', 'liste', false, 0]);
  // kodun yazımı (küçük harf, boşluk) farklı olsa da sefer bulunur
  assert.deepStrictEqual(ayak(belge('UT-26-0016'), 'a1'), ayak(B, 'a1'));
});

test('tarihler: gece yarısını geçen uçuş, yıl sonu, aktarmada ertesi güne kayan ayak, yedek seçenek', function () {
  var B = belge('UT-26-0012'), a = B.alan;   // 31 Aralık 2026, 23:40 → 01:00
  assert.deepStrictEqual([a.a1ks, a.a1vs, a.a1kt, a.a1vt, a.y1kt, a.y1vt], ['23:40', '01:00', '31 Aralık 2026 Perşembe', '1 Ocak 2027 Cuma', '1 Ocak 2027 Cuma', '2 Ocak 2027 Cumartesi']);
  assert.deepStrictEqual([a.a1kt, a.a1vt, a.y1vt], [uzun(2026, 12, 31), uzun(2026, 12, 31, 1), uzun(2026, 12, 31, 2)], 'bağımsız takvimle');
  // aktarma 02:00’de: ilk ayağın 23:10 varışından önce olduğundan ertesi gündür; 23:55’te kalkan aynı gün kalkar, ertesi gün varır
  var C = belge('UT-26-0002', { sec: { kod2: 'ZZ2001' } }).alan, D = belge('UT-26-0002', { sec: { kod2: 'ZZ2002' } }).alan;
  assert.deepStrictEqual([C.a1kt, C.a1vt, C.a2kt, C.a2vt], [uzun(2026, 12, 29), uzun(2026, 12, 29), uzun(2026, 12, 30), uzun(2026, 12, 30)]);
  assert.deepStrictEqual([D.a2kt, D.a2vt, D.y1kt, D.y2kt, D.y2vt], [uzun(2026, 12, 29), uzun(2026, 12, 30), uzun(2026, 12, 30), uzun(2026, 12, 30), uzun(2026, 12, 31)]);
  // bir gün önce gidiş: toplama merkezine ulaşım seferle, tarihi toplamadan bir gün önce; aynı gün de seçilebilir
  var G = belge('UT-26-0001', { sec: { uKod: 'ZZ1003' } }).alan, H = belge('UT-26-0001', { sec: { uKod: 'ZZ1003', uOnce: 0 } }).alan;
  assert.deepStrictEqual([G.u1k, G.u1kt, G.u1ks, G.u1vs, H.u1kt], ['ZZ1003', uzun(2026, 12, 29), '10:00', '11:00', uzun(2026, 12, 30)]);
  assert.strictEqual(belge('UT-25-0900').alan.tarih, '', 'tarihi yazı olan iş emrinde tarih boş');
  assert.strictEqual(KBL.saatOku(14.5 / 24), '14:30'); assert.strictEqual(KBL.saatOku('9.05'), '09:05'); assert.strictEqual(KBL.saatOku('25:00'), ''); assert.strictEqual(KBL.saatOku(1.5), '');
});

test('aktarma: sefer nakil merkezinin iline ulaşmıyorsa adaylar rehberden; tek aday kendiliğinden seçilir', function () {
  var B = belge('UT-26-0002');
  assert.deepStrictEqual(B.aday2.map(function (s) { return s.kod; }), ['ZZ2002', 'ZZ2001'], 'bekleme süresi kısa olan üstte (45 dk, 2 sa 50 dk)');
  assert.deepStrictEqual(eksikler(B), ['Sefer nakil merkezinin iline ulaşmıyor (Doğukent → Batıkent): devam seferini seçin · 2 aday']);
  assert.deepStrictEqual(ayak(B, 'a2'), ['-', '-', '-', '-', '-', '-'], 'iki aday varken seçim yapılmaz');
  var C = belge('UT-26-0002', { sec: { kod2: 'ZZ2001' } });
  assert.deepStrictEqual([C.eksik, KBL.bicim(C), ayak(C, 'a2')], [0, 'Uçak + uçak', ['Deneme Hava Yolları', 'ZZ2001', V.SEFER[3][2], V.SEFER[3][3], '02:00', '03:15']]);
  var D = belge('UT-26-0003');
  assert.deepStrictEqual([D.eksik, D.kod2, bilgiler(D)], [0, 'ZZ3001', ['Devam seferi rehberden seçildi: ZZ3001 (tek aday)']]);
  var E = belge('UT-26-0003', { sec: { kod2: '' } });   // kendiliğinden seçilen kaldırıldı
  assert.deepStrictEqual([E.kod2, E.eksik], ['', 1]);
  // uçak + karayolu: devam güzergâhı rehberde yoksa varış havalimanından nakil merkezine kurumun aracı
  var F = belge('UT-26-0002', { sec: { kod2: 'Doğukent - Batıkent' } });
  assert.deepStrictEqual([KBL.bicim(F), F.alan.a2f, F.alan.a2n, F.alan.a2y], ['Uçak + karayolu', 'Türk Kızılay Aracı', V.SEFER[2][3], 'Nakil Merkezi (Batıkent)']);
});

test('karayolu ve tren: rehberdeki güzergâh, saatleri sayı yazılı satır, şehir içi taşıma, cihazda eklenen sefer', function () {
  var B = belge('UT-26-0004');
  assert.deepStrictEqual([ayak(B, 'a1'), B.eksik, KBL.bicim(B)], [['Türk Kızılay Aracı (300 Km)', 'Kuzeykent - Batıkent', 'Toplama Merkezi (Kuzeykent)', 'Nakil Merkezi (Batıkent)', '15:00', '19:00'], 0, 'Karayolu'], 'yalnız adı yazılı satır dolu satırın önüne geçmez');
  var C = belge('UT-26-0017');
  assert.deepStrictEqual([C.alan.a1ks, C.alan.a1vs, C.eksik, C.alan.kAd, C.alan.kSoyad, C.alan.kUyruk], ['15:00', '21:00', 0, 'Yalnız Rehberde', 'OLAN', 'TR']);
  var T2 = belge('UT-26-0011');
  assert.deepStrictEqual([KBL.bicim(T2), ayak(T2, 'a1'), T2.eksik], ['Tren', ['Örnek Hızlı Tren', 'YHT 90001', 'Kuzeykent Gar', 'Güneykent - Merkez Gar', '09:00', '12:00'], 0]);
  // vasıta boş, toplama ve nakil aynı ilde: şehir içi karayolu; varış saati rehberde olmadığından eksik
  var D = belge('UT-26-0005');
  assert.deepStrictEqual([ayak(D, 'a1'), D.sehirIci, eksikler(D)], [['Türk Kızılay Aracı', 'KUZEYKENT - KUZEYKENT', 'Toplama Merkezi (Kuzeykent)', 'Nakil Merkezi (Kuzeykent)', '15:00', ''], true, ['1. ayağın saatleri eksik (güzergâh rehberde yok: KUZEYKENT - KUZEYKENT)']]);
  assert.strictEqual(belge('UT-26-0005', { alan: { saat: '10:00' } }).alan.a1ks, '10:30', 'kalkış toplama saatinden yarım saat sonra');
  // varış saati bir kez girilip cihazdaki rehbere eklenir: aynı güzergâhın sonraki belgeleri kendiliğinden dolar
  var E = belge('UT-26-0005', { sec: { a1: { varis: '16.45' } } });
  assert.deepStrictEqual([E.alan.a1vs, E.alan.y1vs, E.eksik], ['16:45', '16:45', 0], 'ayak düzeltmesi ana ve yedek seçeneği birlikte değiştirir');
  assert.strictEqual(KBL.seferEkle(K, E.ayak.a1), true);
  assert.deepStrictEqual([belge('UT-26-0005').eksik, belge('UT-26-0005').alan.a1vs, KBL.seferEkMi(K, 'kuzeykent - kuzeykent'), belge('UT-26-0005').rehberde.a1], [0, '16:45', true, true]);
  assert.strictEqual(KBL.seferEkle(K, { kod: 'ZZ1001', firma: 'Örnek Hava Yolları', nereden: V.SEFER[0][2], nereye: V.SEFER[0][3], kalkis: '16:20', varis: '17:30' }), true);
  assert.strictEqual(belge('UT-26-0001').alan.a1ks, '16:20', 'cihazda eklenen sefer kitaptakinin önüne geçer');
  assert.strictEqual(KBL.seferSil(K, 'ZZ1001'), true); assert.strictEqual(belge('UT-26-0001').alan.a1ks, '16:00');
  assert.strictEqual(KBL.seferSil(K, 'Kuzeykent - Kuzeykent'), true); assert.strictEqual(belge('UT-26-0005').eksik, 1);
  assert.strictEqual(KBL.seferEkle(K, { kod: 'ZZ5555' }), false, 'bilgisi olmayan sefer eklenmez'); assert.strictEqual(KBL.seferEkle(K, { firma: 'x' }), false, 'kodu olmayan sefer eklenmez');
});

test('eksikler: rehberde olmayan sefer, kurye, merkez; yazım farkıyla kurye; uyarılarda kimlik numarası yazılmaz', function () {
  assert.deepStrictEqual(eksikler(belge('UT-26-0006')), ['Sefer rehberde yok: ZZ9999']);
  assert.deepStrictEqual(eksikler(belge('UT-26-0007')), ['Kurye rehberde yok: REHBERDE OLMAYAN KİŞİ (telefon ve kimlik numarası bulunamadı)']);
  assert.deepStrictEqual([belge('UT-26-0007').alan.kAd, belge('UT-26-0007').alan.kSoyad], ['Rehberde Olmayan', 'KİŞİ']);
  var B = belge('UT-26-0008');
  assert.deepStrictEqual([B.eksik, B.alan.kSoyad, B.alan.kTc, bilgiler(B)], [0, 'BİR', V.TC.bir, ['Kurye adı rehberdeki “Deneme Kurye BİR” ile eşleştirildi (yazım farkı; yazılan: DENEME KURYE BİRR)']]);
  assert.strictEqual(KBL.kuryeYakin(K, 'DENEME KURYE'), null, 'iki kuryeye de aynı uzaklıktaki ad eşleştirilmez'); assert.strictEqual(KBL.kuryeYakin(K, 'KURYE'), null);
  assert.deepStrictEqual(eksikler(belge('UT-26-0009')), ['Kurye atanmamış']);
  assert.deepStrictEqual(eksikler(belge('UT-26-0010')), ['Nakil merkezi rehberde bu adla yok: 3 yakın merkez var, doğrusunu seçin']);
  assert.deepStrictEqual(eksikler(belge('UT-26-0013')), ['Sefer kodu yok: iş listesinde “Diğer” yazıyor · rehberde 2 sefer var, seçin']);
  assert.deepStrictEqual(eksikler(belge('UT-26-0014')), ['Kuryenin kimlik numarası hatalı görünüyor: rakamları kontrol edin']);
  assert.ok(TK.sorun(V.TC.hatali) && !TK.sorun(V.TC.bir) && !TK.sorun(V.TC.iki));
  assert.deepStrictEqual(eksikler(belge('UT-25-0900')), ['Kurye atanmamış', 'Toplama tarihi yok', 'Taşıma seferi belirlenemedi: vasıta ya da güzergâh yazılmamış · rehberde 2 sefer var, seçin']);
  assert.deepStrictEqual(bilgiler(belge('UT-26-0005')), ['Nakil merkezi için iletişim kişisi ya da telefon yok'], '“#” yazılı hücre boş sayılır');
  K.is.forEach(function (r, i) { KBL.belge(K, i).uyari.forEach(function (u) { assert.ok(!/\d{9,}/.test(u.y), 'uyarıda numara: ' + u.y); }); });
});

test('düzeltmeler: seçim ve alan düzeltmesi hesaplananın yerine geçer; kaynakta saklanır, kitap yenilenince korunur', function () {
  var B = belge('UT-26-0009', { sec: { kurye: 'Deneme Kurye İKİ', tarih: DT.serial(2027, 1, 4), yedek: 'yok' }, alan: { kGsm: '90 500 111 22 33', otel: 'Örnek Otel', canta: V.FORM.canta } });
  assert.deepStrictEqual([B.alan.kSoyad, B.alan.kGsm, B.hesap.kGsm, B.alan.tarih, B.alan.otel, B.alan.yedT, B.alan.y1k, B.kaynak, B.eksik], ['İKİ', '90 500 111 22 33', '90 500 000 00 02', uzun(2027, 1, 4), 'Örnek Otel', '', '-', 'secim', 0]);
  assert.deepStrictEqual(B.duzeltme.sort(), ['kGsm', 'otel'], 'hesaplananla aynı yazılan alan düzeltme sayılmaz');
  assert.deepStrictEqual([B.otoKurye, B.otoGun], ['', DT.serial(2027, 1, 2)]);
  KBL.duzYaz(K, 'UT-26-0009', { kurye: 'Deneme Kurye İKİ' }, { otel: 'Örnek Otel' }); KBL.duzYaz(K, 'UT-25-0900', {}, { otel: 'x' }); KBL.duzYaz(K, 'UT-26-0002', { kod2: 'ZZ2001' }, null);
  assert.deepStrictEqual([belge('UT-26-0009').alan.kSoyad, belge('UT-26-0009').alan.otel, belge('UT-26-0002').eksik, Object.keys(K.duz).length], ['İKİ', 'Örnek Otel', 0, 3]);
  KBL.seferEkle(K, { kod: 'ZZ8888', firma: 'Örnek Hava Yolları', nereden: 'a', nereye: 'b', kalkis: '10:00', varis: '11:00' });
  // kitap yeniden yüklenir: düzeltmeler iş emrinde kalır, eklenen sefer korunur; iş listesinde artık olmayan iş emrinin düzeltmesi taşınmaz
  return KBL.oku(ab(O.kitap), { dosya: 'yeni.xlsx' }).then(function (Y) {
    Y.is = Y.is.filter(function (r) { return r[0] !== 'UT-25-0900'; });
    KBL.duzTasi(Y, K);
    assert.deepStrictEqual([Object.keys(Y.duz).sort(), Y.ek.sefer.map(function (s) { return s.kod; })], [['UT-26-0002', 'UT-26-0009'], ['ZZ8888']]);
    assert.strictEqual(KBL.belge(Y, KBL.isNo(Y, 'UT-26-0009')).alan.otel, 'Örnek Otel');
    KBL.duzYaz(K, 'UT-26-0009', {}, {}); KBL.duzYaz(K, 'UT-25-0900', {}, {}); KBL.duzYaz(K, 'UT-26-0002', {}, {}); KBL.seferSil(K, 'ZZ8888');
    assert.deepStrictEqual([Object.keys(K.duz).length, belge('UT-26-0009').eksik], [0, 1]);
  });
});

test('uygulamadaki iş emri kaydı: kurye ve taşıma tarihi atamadan; iki kuryede devir teslim; başka süreç eşleşmez', function () {
  return X.openWorkbook(ab(O.mih)).then(function (wb) { return KT.oku(wb, 'mih', { dosya: 'mih.xlsx' }); }).then(function (t) {
    T = t;
    var at = atama, oz = function (a) { return a && { i: a.i, kurye: a.kurye, kurye2: a.kurye2, tast: a.tast }; };
    assert.deepStrictEqual(oz(at('UT-26-0018')), { i: 0, kurye: 'DENEME KURYE İKİ', kurye2: '', tast: DT.serial(2026, 12, 31) });
    assert.strictEqual(at('UT-26-0001'), null, 'aynı bağışçı ve hastanın altı ay önceki süreci bu iş emrinin değildir');
    assert.strictEqual(at('UT-26-0002'), null, 'tabloda kaydı yok');
    assert.deepStrictEqual(oz(at('UT-26-0009')), { i: 3, kurye: '', kurye2: '', tast: null });
    var B = belge('UT-26-0018', { atama: at('UT-26-0018') });
    assert.deepStrictEqual([B.alan.kSoyad, B.alan.tarih, B.alan.a1kt, B.kaynak, B.eksik], ['İKİ', uzun(2026, 12, 31), uzun(2026, 12, 31), 'atama', 0]);
    assert.deepStrictEqual(bilgiler(B), ['Kurye uygulamadaki atamadan alındı (iş listesinde: Deneme Kurye BİR)', 'Tarih uygulamadaki ürün taşıma tarihinden alındı (iş listesinde toplama: 30.12.2026)']);
    assert.strictEqual(belge('UT-26-0018', { atama: at('UT-26-0018'), sec: { kurye: 'Deneme Kurye BİR', tarih: DT.serial(2026, 12, 30) } }).alan.kSoyad, 'BİR', 'elle seçim atamanın önündedir');
    // iki kurye: belge teslim edenin (2. kurye) adına; ilk kurye şoför ve toplama merkezine gidişin başlangıcı; yedek seçeneğin yerinde not
    var D = belge('UT-26-0019', { atama: at('UT-26-0019') }), a = D.alan;
    assert.deepStrictEqual([a.kSoyad, a.sofor, a.u1n, D.devir, D.ilkAd, D.eksik], ['İKİ', 'Deneme Kurye BİR', 'Deneme Kurye BİR', true, 'DENEME KURYE BİR', 0]);
    assert.strictEqual(a.devir, V.MERKEZ[0][0] + ' toplama merkezinden tıbbi kurye Deneme Kurye BİR tarafından teslim alınan hücresel ürün, ZZ1001 seferi ile ' + V.SEFER[0][3] +
      ' noktasına getirilecek ve tıbbi kurye Deneme Kurye İKİ tarafından teslim alınarak ÖRNEK GÜNEYKENT HASTANESİ ERİŞKİN HKHNM nakil merkezine teslim edilecektir.');
    assert.strictEqual(KBL.bicim(D), 'Doğrudan uçuş · devir teslim');
    var E = belge('UT-26-0019', { atama: at('UT-26-0019'), sec: { ilk: '' } });   // devir teslim kapatıldı
    assert.deepStrictEqual([E.devir, E.alan.sofor, E.alan.devir], [false, V.FORM.sofor, '']);
  });
});

test('yalnız uygulamada planlı iş emri (kitabın iş listesinde yok): haftanın listesine girer, belgesi kayıttan dolar', function () {
  var b = bag(), bas = DT.weekStart(DT.serial(2027, 1, 4)), q = KBL.haftaIs(K, b, bas, bas + 6);
  assert.deepStrictEqual(q.kayit, [5, 8, 6, 7], 'gelecek haftanın atanmış ve atanmamış taşımaları'); assert.ok(q.liste.map(function (i) { return K.is[i][0]; }).indexOf('UT-26-0015') >= 0, 'iş listesindeki de durur');
  assert.deepStrictEqual(KBL.haftaIs(K, b, bas - 7, bas - 1).kayit, [4]); assert.deepStrictEqual(KBL.haftaIs(K, null, bas, bas + 6).kayit, [], 'tablo yüklü değilse yalnız kitap');
  var B = sanal(5), a = B.alan, M = V.MERKEZ;
  assert.deepStrictEqual([B.sanal, B.no, B.i, KBL.kayitMi(B.anahtar), B.gun, a.tarih, a.urun, a.donor, a.hasta, a.kSoyad, a.kGsm, B.kaynak], [true, '', -1, true, DT.serial(2027, 1, 6), uzun(2027, 1, 6), 'Periferik Kök Hücre', 'T00900000008888', 'XX18888P', 'BİR', '90 500 000 00 01', 'atama']);
  assert.deepStrictEqual([B.merkez.tm.yol, a.tmAd, a.tmAdres, B.merkez.nm.yol, a.nmAd, a.nmAdres, a.nmIl], ['yakin', M[0][0], M[0][1], 'yakin', M[3][0], M[3][1].replace(/\n/g, ' '), 'GÜNEYKENT'], 'kısa yazılmış merkez adı; aynı ad iki satırdaysa iş listesinde kullanılan');
  assert.deepStrictEqual(eksikler(B), ['Belge numarası (Takip No) yok: bu iş emri kitabın iş listesinde bulunamadı, numarayı yazın', 'Sefer kodu yok: uygulamada “HAVAYOLU” yazıyor · rehberde 2 sefer var, seçin']);
  assert.deepStrictEqual(B.aday1.map(function (s) { return s.kod; }), ['ZZ1001', 'ZZ1004'], 'yalnız uçuşlar (vasıta havayolu), kalkış sırasıyla; tren gösterilmez'); assert.strictEqual(KBL.belgeAd(B), 'Hasta XX18888P');
  assert.strictEqual(bilgiler(B).filter(function (x) { return /ile eşleştirildi/.test(x); }).length, 2, 'eşleme bilgi olarak yazılır');
  // numara ve sefer girilince hazır; dosya adı numarayla
  var H = KBL.belge(K, -1, { atama: b.kayit(5), sec: { kod1: 'ZZ1001' }, alan: { no: 'UT-27-0001' } });
  assert.deepStrictEqual([H.eksik, H.no, H.alan.a1ks, H.alan.y1kt, KBL.pdfModel(K, [H]).dosya], [0, 'UT-27-0001', '16:00', uzun(2027, 1, 7), 'Kurye_Belgesi_UT-27-0001_BIR']);
  // karayolu: güzergâh merkezlerin illerinden kurulur, saatler rehberden; tek eksik numara
  var R = sanal(6); assert.deepStrictEqual([eksikler(R).length, KBL.bicim(R), R.kod1, R.merkez.nm.yol, R.alan.nmAd], [1, 'Karayolu', 'Kuzeykent - Batıkent', 'tam', M[4][0]]);
  var Y = sanal(7); assert.ok(Y.gun === DT.serial(2027, 1, 8) && eksikler(Y).indexOf('Kurye atanmamış') >= 0, 'taşıma tarihi yoksa toplama günü');
  assert.deepStrictEqual([sanal(8).yurtDisi, sanal(5).yurtDisi, sanal(8).alan.nmIl], [true, false, ''], 'yurt dışı');
  assert.deepStrictEqual(KBL.araKayit(K, b, 'xx18888'), [5]); assert.deepStrictEqual(KBL.araKayit(K, b, 'XX10018P'), [], 'iş listesinde satırı olan kayıt ayrıca listelenmez');
});

test('kitap yenilenip satırı gelince: belge satıra bağlanır, düzeltmeler Takip No’suna taşınır; bağ yanlış sürece gitmez', function () {
  var b = bag(), key = b.kayit(5).anahtar, satir = ['UT-27-0001', 'XX18888', 'T00900000008888', '', V.MERKEZ[0][0], '', DT.serial(2027, 1, 5), '', '', '', ''];
  var eski = Object.assign({}, K, { duz: {}, ek: { merkez: { 'nm|UYDURMA': 'X' } } }); eski.duz[key] = { sec: { kod1: 'ZZ1001' }, alan: { no: 'UT-27-0001', saat: '15:00' } };
  var K2 = KBL.duzTasi(Object.assign({}, K, { is: K.is.concat([satir]), duz: {}, ek: undefined }), eski);
  assert.ok(K2.duz[key] && K2.ek.merkez['nm|UYDURMA'] === 'X', 'kayda yazılan düzeltme ve merkez seçimi kitap yenilenince kalır');
  var b2 = KBL.bag(K2, KT, T, BUGUN), l = b2.a2l.get(5); assert.strictEqual(K2.is[l][0], 'UT-27-0001');
  assert.strictEqual(KBL.duzBirlestir(K2, b2), 1); assert.deepStrictEqual([K2.duz['UT-27-0001'].sec, K2.duz['UT-27-0001'].alan, K2.duz[key].alan], [{ kod1: 'ZZ1001' }, { saat: '15:00' }, { no: 'UT-27-0001' }]); assert.strictEqual(KBL.duzBirlestir(K2, b2), 0);
  var B = KBL.belge(K2, l, { atama: b2.kayit(5) });   // satırda boş olan nakil merkezi, ürün ve kurye uygulamadan; hasta numarasının sondaki harfi eksik yazılmış: aynı hasta
  assert.deepStrictEqual([B.no, B.sanal, B.alan.nmAd, B.alan.urun, B.alan.kSoyad, B.alan.saat, B.gun, B.eksik], ['UT-27-0001', false, V.MERKEZ[3][0], 'Periferik Kök Hücre', 'BİR', '15:00', DT.serial(2027, 1, 6), 0]);
  // hasta numarası gerçekten farklıysa söylenir
  satir[1] = 'XX55555P'; var b3 = KBL.bag(K2, KT, T, BUGUN), C = KBL.belge(K2, b3.a2l.get(5), { atama: b3.kayit(5) }); assert.ok(eksikler(C).some(function (x) { return /iki kaynakta farklı/.test(x); }));
  // 10 günden uzak satır başka süreçtir; tarihsiz satır yalnız aynı hastayla
  satir[6] = DT.serial(2026, 11, 1); K2.duz = {}; assert.strictEqual(KBL.bag(K2, KT, T, BUGUN).a2l.has(5), false); satir[6] = null; assert.strictEqual(KBL.bag(K2, KT, T, BUGUN).a2l.has(5), false); satir[1] = 'XX18888P'; assert.ok(KBL.bag(K2, KT, T, BUGUN).a2l.has(5));
  // numara denetimi
  assert.ok(/başka bir bağışçının/.test(KBL.noDolu(K, 'UT-26-0001', key, 'T00900000008888'))); assert.strictEqual(KBL.noDolu(K, 'UT-27-0099', key, 'T00900000008888'), '');
  var K3 = Object.assign({}, K, { is: K.is.concat([['UT-27-0005', '', '', '', '', '', null, '', '', '', '']]), duz: { x: { sec: {}, alan: { no: 'UT-27-0006' } } } });
  assert.strictEqual(KBL.noDolu(K3, 'UT-27-0005', key, ''), '', 'yalnız numarası ayrılmış satır kullanılabilir'); assert.ok(/başka bir belgeye/.test(KBL.noDolu(K3, 'UT-27-0006', key, '')));
});

test('merkez adı: yalnız tek anlamlıysa kendiliğinden; erişkin / pediatrik ayrımı ve il çelişkisi kullanıcıya sorulur, seçim saklanır', function () {
  var m = function (ad) { return { ad: ad, adres: 'A', ilce: '', il: /DENİZKENT/.test(ad) ? 'DENİZKENT' : 'DAĞKENT', kisi: 'K', tel: '0500 000 00 00', eposta: '' }; };
  var Q = { surum: KBL.SURUM, is: [], sefer: [], kurye: [], form: {}, duz: {}, merkez: ['TÜRKÖK DAĞKENT TOPLAMA (AFEREZ) MERKEZİ', 'TÜRKÖK DAĞKENT ŞEHİR TOPLAMA (AFEREZ) MERKEZİ', 'DAĞKENT ÇINAR ÜNİVERSİTESİ HASTANESİ\nERİŞKİN HKHNM', 'DAĞKENT ÇINAR ÜNİVERSİTESİ HASTANESİ\nPEDİATRİK HKHNM', 'ÖZEL MAVİ HASTANESİ DENİZKENT ERİŞKİN HKHNM'].map(m) };
  var c = function (ad, tip, il) { var r = KBL.merkezCoz(Q, ad, tip, il || '', true); return [r.yol, r.m ? r.m.ad.replace(/\n/g, ' ') : null, r.aday.length]; };
  assert.deepStrictEqual(c('DAĞKENT TERAPÖTİK AFEREZ MERKEZİ', 'tm'), ['yakin', 'TÜRKÖK DAĞKENT TOPLAMA (AFEREZ) MERKEZİ', 0]); assert.deepStrictEqual(c('Dağkent Şehir Hastanesi', 'tm'), ['yakin', 'TÜRKÖK DAĞKENT ŞEHİR TOPLAMA (AFEREZ) MERKEZİ', 0]);
  assert.deepStrictEqual(c('ÇINAR ÜNİVERSİTESİ', 'nm'), ['', null, 2], 'erişkin mi pediatrik mi: sorulur'); assert.deepStrictEqual(c('ÇINAR ÜNİ. PEDİATRİK', 'nm')[2] > 0, true);
  assert.deepStrictEqual(c('ÇINAR ÜNİVERSİTESİ HASTANESİ PEDİATRİK', 'nm'), ['yakin', 'DAĞKENT ÇINAR ÜNİVERSİTESİ HASTANESİ PEDİATRİK HKHNM', 0]);
  assert.strictEqual(c('MAVİ HASTANESİ', 'nm', 'DAĞKENT')[0], '', 'il tutmuyorsa eşlenmez'); assert.deepStrictEqual(c('YURT DIŞI (ÖRNEK)', 'nm'), ['', null, 0]); assert.strictEqual(c('DAĞKENT', 'nm')[1], null, 'yalnız il adı merkez değildir');
  assert.ok(KBL.merkezSec(Q, 'nm', 'ÇINAR ÜNİVERSİTESİ', 'DAĞKENT ÇINAR ÜNİVERSİTESİ HASTANESİ ERİŞKİN HKHNM')); assert.deepStrictEqual(c('çınar üniversitesi', 'nm').slice(0, 2), ['secim', 'DAĞKENT ÇINAR ÜNİVERSİTESİ HASTANESİ ERİŞKİN HKHNM']);
});

test('arama ve hafta: Takip No, numara, kurye, merkez; en az üç harf; haftanın iş emirleri tarih sırasıyla', function () {
  var ad = function (L) { return L.map(function (i) { return K.is[i][0]; }); };
  assert.deepStrictEqual(ad(KBL.ara(K, 'ut-26-0012')), ['UT-26-0012']);
  assert.deepStrictEqual(ad(KBL.ara(K, 'xx10003')), ['UT-26-0003']); assert.deepStrictEqual(ad(KBL.ara(K, 'T00900000000404')), ['UT-26-0004']);
  assert.deepStrictEqual(ad(KBL.ara(K, 'rehberde olan')), ['UT-26-0017']);
  assert.deepStrictEqual(ad(KBL.ara(K, 'doğukent toplama')).sort(), ['UT-26-0003', 'UT-26-0017'], 'aynı Takip No’nun ikinci satırı listelenmez');
  assert.strictEqual(KBL.ara(K, 'ut').length, 0); assert.strictEqual(KBL.ara(K, 'bulunmayan şey').length, 0);
  var bas = DT.weekStart(DT.serial(2026, 12, 28)), L = ad(KBL.aralik(K, bas, bas + 6));
  // 28 Aralık – 3 Ocak: 0001–0014, 0016–0019 ve 0021–0023 (0015 sonraki hafta, 0020 iki hafta sonra, 0900 tarihsiz)
  assert.deepStrictEqual([L[0], L[1], L.length, L[L.length - 1], L.filter(function (x) { return x === 'UT-26-0001'; }).length], ['UT-26-0005', 'UT-26-0023', 21, 'UT-26-0009', 1]);
  assert.deepStrictEqual(['UT-26-0021', 'UT-26-0022', 'UT-26-0023', 'UT-26-0001'].map(function (x) { return belge(x).durum; }), ['iptal', 'ertele', 'teslim', ''], 'iş listesindeki durum belgede');
  assert.deepStrictEqual(ad(KBL.aralik(K, bas + 7, bas + 13)), ['UT-26-0015']);
});

test('Code 128: sabit örnekler (bağımsız çözücüyle doğrulanmış), denetim karakteri, modül sayısı; yazılamayan metin', function () {
  // uydurma numaralar (gerçek donör ya da hasta numarası değil); beklenen simgeler elle hesaplanmıştır: başlangıç + Σ değer × sıra, mod 103
  var ORNEK = [['T00912345678901', [104, 52, 99, 0, 91, 23, 45, 67, 89, 1, 27, 106]], ['XX10001P', [104, 56, 56, 17, 16, 16, 16, 17, 48, 36, 106]], ['12', [105, 12, 14, 106]], ['1234', [105, 12, 34, 82, 106]],
    ['12345', [105, 12, 34, 100, 21, 54, 106]], ['A1234', [104, 33, 99, 12, 34, 95, 106]], ['123456B', [105, 12, 34, 56, 100, 34, 99, 106]], ['AB12345678CD', [104, 33, 34, 99, 12, 34, 56, 78, 100, 35, 36, 90, 106]],
    ['Ab-1 /~', [104, 33, 66, 13, 17, 0, 15, 94, 94, 106]], ['X123Y', [104, 56, 17, 18, 19, 57, 94, 106]], ['T00900000000101', [104, 52, 99, 0, 90, 0, 0, 0, 1, 1, 10, 106]]];
  ORNEK.forEach(function (o) {
    var c = KBL.code128(o[0]), veri = c.kod.slice(1, -2), top = c.kod[0];
    assert.deepStrictEqual(c.kod, o[1], o[0]);
    veri.forEach(function (v, i) { top += v * (i + 1); });
    assert.strictEqual(top % 103, c.kod[c.kod.length - 2], o[0] + ' denetim karakteri');
    assert.strictEqual(c.n, 11 * (c.kod.length - 1) + 13, o[0] + ' modül sayısı'); assert.strictEqual(c.modul.length, c.n);
    assert.strictEqual(c.modul.slice(0, 11), c.kod[0] === 104 ? '11010010000' : '11010011100', 'başlangıç deseni'); assert.strictEqual(c.modul.slice(-13), '1100011101011', 'bitiş deseni');
    for (var i = 0; i + 11 <= c.n - 13; i += 11) { var s = c.modul.substr(i, 11); assert.ok(s.charAt(0) === '1' && s.charAt(10) === '0' && s.split('1').length - 1 >= 3, 'simge çubukla başlar, boşlukla biter'); }
  });
  assert.strictEqual(KBL.code128('XX1ÖZEL'), null, 'ASCII dışı harf'); assert.strictEqual(KBL.code128(''), null);
});

test('çizim: bütün yazılar sayfanın ve kutusunun içinde; barkodlar, resimler; devir teslimde yedeğin yerinde not', function () {
  var B = belge('UT-26-0001'), C = KBL.cizim(B, K), say = { r: 0, l: 0, t: 0, i: 0, b: 0 }, yazi = [];
  C.L.forEach(function (p) {
    say[p[0]]++;
    if (p[0] === 't') { yazi.push(p[1]); if (p[7] === 90) assert.ok(p[2] > 27 && p[2] < 568 && p[3] - p[8] > 13 && p[3] < 829, 'dikey yazı: ' + p[1]); else assert.ok(p[2] >= 26.9 && p[2] + p[8] <= 568.4 && p[3] > 13 && p[3] < 830, 'sayfa dışı yazı: ' + p[1]); assert.ok(p[4] >= 4.1, 'okunamayacak kadar küçük: ' + p[1] + ' ' + p[4]); }
    if (p[0] === 'b') { assert.ok(p[4] / p[1].length >= 0.72 && p[4] / p[1].length <= 1.16, 'modül genişliği ' + p[4] / p[1].length); assert.ok(p[2] - 10 * (p[4] / p[1].length) >= 27, 'solda sessiz bölge'); }
    if (p[0] === 'i') assert.ok(C.resim[p[1]] && p[4] > 10 && p[5] > 10);
  });
  assert.deepStrictEqual([C.W, C.H, say.b, say.i, Object.keys(C.resim).sort()], [595.28, 841.89, 2, 2, ['F0', 'LS']], 'iki barkod; sol logo ve fotoğraf (sağ logo PNG: tarayıcıda)');
  ['UT-26-0001', 'ÖRNEK F 05', 'ÖRNEK KURUM', 'EXAMPLE DONOR REGISTRY', 'COURIER DETAILS', 'HÜCRESEL ÜRÜN TAŞIMA BELGESİ', 'Deneme Kurye', 'BİR', V.TC.bir, '90 500 000 00 01', 'T00900000000101', 'XX10001P', 'ZZ1001', 'ANA SEÇENEK', 'YEDEK SEÇENEK', uzun(2026, 12, 30), 'ÖRNEK BANKA (09:00-18:00)', 'banka@example.org',
    'ÖRNEK DONÖR BANKASI', 'Örnek banka uydurma bir kurumdur', 'TR This registry is a made-up example', 'KURYE Detayları', '07', '03.04.2021'].forEach(function (x) { assert.ok(yazi.indexOf(x) >= 0, 'çizimde yok: ' + x); });
  assert.ok(yazi.some(function (y) { return /^\* Birinci örnek dipnot/.test(y); }) && yazi.indexOf('* İkinci örnek dipnot.') >= 0);
  assert.ok(yazi.join(' ').indexOf('SAĞLIK BAKANLIĞI') < 0, 'başlık kitaptaki formdan; kodda yazılı başlık yalnız form sayfası yokken');
  return KBL.oku(ab(O.kitapRehbersiz), {}).then(function (k2) {
    k2.form = {};   // form sayfası okunamamış kitap: formun bilinen başlığı
    var y2 = KBL.cizim(KBL.belge(k2, 0), k2).L.filter(function (p) { return p[0] === 't'; }).map(function (p) { return p[1]; });
    assert.ok(y2.indexOf('T.C. SAĞLIK BAKANLIĞI') >= 0 && y2.indexOf('HÜCRESEL ÜRÜN TAŞIMA BELGESİ') >= 0 && y2.indexOf('TÜRKÖK F 05') >= 0);
  }).then(function () {
  assert.deepStrictEqual(yazi.filter(function (y) { return y === 'ÖRNEK GÜNEYKENT HASTANESİ' || y === 'ERİŞKİN HKHNM'; }).length, 2, 'iki satırlı merkez adı iki satır');
  // devir teslim
  var D = belge('UT-26-0019', { atama: atama('UT-26-0019') }), yd = KBL.cizim(D, K).L.filter(function (p) { return p[0] === 't'; }).map(function (p) { return p[1]; });
  assert.ok(yd.indexOf('DEVİR TESLİM') >= 0 && yd.indexOf('YEDEK SEÇENEK') < 0 && yd.join(' ').indexOf('nakil merkezine teslim edilecektir.') >= 0);
  // barkodu yazılamayan numara (Türkçe harf): yazı kalır, barkod çizilmez; çok uzun yazı küçülür ya da kısalır, kutudan taşmaz
  var E = belge('UT-26-0020', { alan: { kAd: 'Çok Uzun Bir Ad Yazıldığında Kutudan Taşmaması Gereken Örnek Kurye Adı Deneme', tmAdres: new Array(30).join('Uzun adres parçası ') } }), CE = KBL.cizim(E, K);
  assert.strictEqual(CE.L.filter(function (p) { return p[0] === 'b'; }).length, 1);
  assert.deepStrictEqual(E.uyari.filter(function (u) { return /barkod/.test(u.y); }).map(function (u) { return [u.k, u.s, u.y.replace(/:.*$/, '')]; }), [['urun', 2, 'Hasta numarası barkoda yazılamıyor']], 'barkodu yazılamayan numara eksik sayılır');
  var E2 = belge('UT-26-0020', { alan: { hasta: 'XX1OZEL' } });   // numara düzeltilince barkod çizilir, eksik kalkar
  assert.ok(!E2.uyari.some(function (u) { return /barkod/.test(u.y); }) && KBL.cizim(E2, K).L.filter(function (p) { return p[0] === 'b'; }).length === 2);
  CE.L.forEach(function (p) { if (p[0] === 't' && p[7] !== 90) assert.ok(p[2] + p[8] <= 568.4, 'taşan yazı: ' + p[1].slice(0, 30)); });
  assert.ok(CE.L.some(function (p) { return p[0] === 't' && /…$/.test(p[1]); }), 'sığmayan yazı kısaltılır');
  });
});

test('PDF: tek sayfa A4, yazılar okunur, resimler gömülü; çok belgeli PDF’te her kurye bir kez; resimsiz PDF eskisi gibi', function () {
  var B = belge('UT-26-0001');
  return KBL.pdf(K, [B]).then(function (r) {
    var bas = Buffer.from(r.bytes.subarray(0, 8)).toString('latin1'), ham = Buffer.from(r.bytes).toString('latin1');
    assert.ok(/^%PDF-1\.4/.test(bas)); assert.deepStrictEqual([r.ad, r.m.sayfa, r.m.title, r.m.period], ['Kurye_Belgesi_UT-26-0001_BIR.pdf', 1, 'Kurye Belgesi · UT-26-0001', '30.12.2026']);
    assert.strictEqual((ham.match(/\/Subtype \/Image/g) || []).length, 2, 'logo ve fotoğraf'); assert.ok(/\/XObject << \/(LS|F0) \d+ 0 R \/(LS|F0) \d+ 0 R >>/.test(ham) && /\/Filter \/DCTDecode/.test(ham));
    return P.oku(ab(r.bytes)).then(function (R) {
      var t = R.sayfa[0].parca.map(function (x) { return x.t; }).join(' | ');
      assert.deepStrictEqual([R.sayfa.length, Math.round(R.sayfa[0].w), Math.round(R.sayfa[0].h), R.bilgi.cozulemeyen], [1, 595, 842, 0]);
      ['UT-26-0001', 'Deneme Kurye', V.TC.bir, 'T00900000000101', 'XX10001P', 'ZZ1001', '30 Aralık 2026 Çarşamba', '31 Aralık 2026 Perşembe', 'Örnek Hava Yolları', 'Deneme KİŞİ ÜÇ', 'ÖRNEK ÇANTA 4L', 'banka@example.org', 'COURIER DETAILS'].forEach(function (x) { assert.ok(t.indexOf(x) >= 0, 'PDF’te yok: ' + x); });
      assert.ok(R.sayfa[0].yatay.length > 20 && R.sayfa[0].dikey.length > 15, 'formun çizgileri');
    });
  }).then(function () { return KBL.pdf(K, [belge('UT-26-0001'), belge('UT-26-0004'), belge('UT-26-0012'), belge('UT-26-0017')]); }).then(function (r) {
    var ham = Buffer.from(r.bytes).toString('latin1');
    assert.deepStrictEqual([r.m.sayfa, r.ad, r.m.title, r.m.period, r.m.ozet], [4, 'Kurye_Belgeleri_2026-12-29.pdf', 'Kurye Belgeleri', '29.12.2026 – 31.12.2026', '4 belge']);
    assert.strictEqual((ham.match(/\/Subtype \/Image/g) || []).length, 3, 'logo bir kez, iki kuryenin fotoğrafı birer kez (fotoğrafsız kurye için resim yok)');
    return P.oku(ab(r.bytes));
  }).then(function (R) {
    assert.strictEqual(R.sayfa.length, 4);
    ['UT-26-0001', 'UT-26-0004', 'UT-26-0012', 'UT-26-0017'].forEach(function (x, i) { assert.ok(R.sayfa[i].parca.some(function (p) { return p.t === x; }), (i + 1) + '. sayfa ' + x); });
    // resim olmayan modelde sayfa kaynakları eskisiyle aynı (öbür raporların PDF’i değişmedi)
    return globalThis.PDFR.build({ title: 'Deneme', period: '', belge: true, altBilgi: false, info: [], blocks: [{ type: 'ciz', ciz: function (doc) { doc.text('yazı', 40, 40, 10, true); doc.text('dik', 60, 200, 10, false, '#000000', 90); doc.image('YOK', 10, 10, 10, 10); } }] });
  }).then(function (bytes) {
    var ham = Buffer.from(bytes).toString('latin1');
    assert.ok(ham.indexOf('/ProcSet [/PDF /Text] >> /Contents') > 0 && ham.indexOf('/XObject') < 0 && ham.indexOf('/Image') < 0);
  });
});

test('önizleme (SVG): yazılar, PDF’teki genişlikler, resim ve barkod; özel karakterler güvenli yazılır', function () {
  var B = belge('UT-26-0001', { alan: { otel: 'A & B <otel> "x"' } }), s = KBL.svg(KBL.cizim(B, K), 'Önizleme');
  assert.ok(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" class="kbsvg" viewBox="0 0 595\.28 841\.89"/.test(s) && /<\/svg>$/.test(s));
  assert.ok(s.indexOf('>UT-26-0001</text>') > 0 && s.indexOf('A &amp; B &lt;otel&gt; &quot;x&quot;') > 0 && s.indexOf('<otel>') < 0);
  assert.strictEqual((s.match(/<image /g) || []).length, 2); assert.ok(s.indexOf('href="data:image/jpeg;base64,/9j/') > 0);
  assert.strictEqual((s.match(/<path fill="#000000"/g) || []).length, 2, 'iki barkod'); assert.ok(/transform="rotate\(-90 /.test(s) && /textLength="\d/.test(s));
});

kuyruk.then(function () { console.log('\n' + n + ' test geçti'); });
