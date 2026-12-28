'use strict';
/* Belge araması: PDF okuyucu (js/pdf-oku.js), maddelere ayırma ve Türkçe arama (js/kriter.js).
 * PDF’ler testin içinde üretilir (tests/kriter-ornek.js): uydurma içerik, gerçek belge yok. Üretilen her belgenin içeriği ve hangi maddenin
 * hangi sayfada olduğu bilindiği için okunan sonuç kaynağıyla birebir karşılaştırılır.
 * Çalıştırma: node tests/kriter.test.js */
var assert = require('assert'), path = require('path'), zlib = require('zlib'), W = path.join(__dirname, '../app/src/main/assets/www/js');
globalThis.window = globalThis;
['xlsx-io', 'pdf-sifre', 'pdf-oku', 'kriter'].forEach(function (f) { require(path.join(W, f + '.js')); });
var P = globalThis.PDFOku, KR = globalThis.KR, O = require('./kriter-ornek.js'), SF = require('./kriter-sifreli.js'), crypto = require('crypto');
var n = 0, kuyruk = Promise.resolve();
function test(ad, f) { kuyruk = kuyruk.then(function () { return f(); }).then(function () { n++; console.log('  ✓ ' + ad); }, function (e) { console.log('  ✗ ' + ad); console.error(e); process.exit(1); }); }
var bos = function (t) { return String(t).replace(/\s+/g, ' ').trim(); };
var oku = function (u8) { return P.oku(u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength)); };
var belge = function (u8) { return oku(u8).then(function (R) { return KR.belgeKur(R); }); };
// okunan tablo, üretilen içerikle birebir aynı mı: her satırın başlığı, hücreleri, sayfası ve bölümü
function tabloDenetle(B, T, ad) {
  var S = B.madde.filter(function (m) { return m.tur === 'satir'; });
  assert.strictEqual(S.length, T.beklenen.length, ad + ': satır sayısı');
  T.beklenen.forEach(function (e, i) {
    var m = S[i], hc = m.h.map(bos);
    assert.strictEqual(bos(m.b), e.b, ad + ': ' + (i + 1) + '. satırın başlığı');
    e.h.forEach(function (x) { assert.ok(hc.indexOf(x) >= 0, ad + ' · ' + e.b + ': hücre “' + x.slice(0, 40) + '” → ' + JSON.stringify(hc).slice(0, 160)); });
    assert.deepStrictEqual([m.s, m.s2 || 0, m.g || ''], [e.s, e.s2, e.g], ad + ' · ' + e.b + ': sayfa ve bölüm');
  });
  assert.strictEqual(B.sayfaSayisi, T.sayfa, ad + ': sayfa sayısı');
}
var GRUP = [{ ad: 'Deri ve işlem', n: 9 }, { ad: 'Solunum ve alerji', n: 12 }, { ad: 'Kan ve dolaşım', n: 16 }, { ad: 'Diğer durumlar', n: 19 }];

test('PDF okuyucu: Type0 yazı tipi (ToUnicode, W genişlikleri); Türkçe harfler, kalın yazı, konumlar; üst üste iki kez yazılan yazı bir kez', function () {
  var d = new O.MiniPdf(); d.sayfa();
  d.yazi(60, 100, 'İğde ağacı, şırıl şırıl çağlayan; ÖĞÜT ve ÜZÜM', { boy: 12 }); d.yazi(60, 130, 'Kalın başlık', { boy: 14, kalin: true });
  d.yazi(60, 160, 'çift yazım'); d.yazi(60.2, 160, 'çift yazım');   // kalın görünsün diye ikinci kez
  d.yazi(60, 190, 'görünmez katman', { gorunmez: true });
  return oku(d.bitir()).then(function (R) {
    var p = R.sayfa[0].parca;
    assert.deepStrictEqual(p.map(function (x) { return x.t; }), ['İğde ağacı, şırıl şırıl çağlayan; ÖĞÜT ve ÜZÜM', 'Kalın başlık', 'çift yazım', 'görünmez katman']);
    assert.deepStrictEqual(p.map(function (x) { return [Math.round(x.x0), Math.round(x.y), x.b, x.k]; }), [[60, 100, 12, false], [60, 130, 14, true], [60, 160, 10, false], [60, 190, 10, false]]);
    assert.ok(Math.abs((p[0].x1 - p[0].x0) - O.yaziGenisligi('İğde ağacı, şırıl şırıl çağlayan; ÖĞÜT ve ÜZÜM', 12)) < 0.5, 'parçanın genişliği harf genişliklerinden');
    assert.deepStrictEqual([R.sayfa.length, Math.round(R.sayfa[0].w), Math.round(R.sayfa[0].h), R.bilgi.surum, R.bilgi.uretici, R.bilgi.cozulemeyen, R.bilgi.resim], [1, 595, 842, '1.7', 'MiniPdf test', 0, 0]);
  });
});
test('PDF okuyucu: basit yazı tipi (WinAnsi + Differences, harf adlarıyla Türkçe); harf harf yazım ve boşluksuz TJ aynı metni verir', function () {
  var metin = 'Şeker hastalığı (tip 2): ağız yoluyla ilaç, ölçüm “düzenli” · İSTANBUL’da', sonuc = [];
  return [{ font: 'basit', yazim: 'satir' }, { font: 'basit', yazim: 'harf' }, { font: 'basit', yazim: 'tj' }, { font: 'cid', yazim: 'harf' }, { font: 'cid', yazim: 'tj' }, { font: 'cid', yazim: 'harf', sikistir: false }].reduce(function (pr, o) {
    return pr.then(function () { var d = new O.MiniPdf(o); d.sayfa(); d.yazi(40, 80, metin); d.yazi(300, 120, 'ikinci sütun'); d.yazi(40, 120, 'birinci sütun'); return oku(d.bitir()); })
      .then(function (R) { sonuc.push(R.sayfa[0].parca.map(function (x) { return x.t; }).join(' | ')); });
  }, Promise.resolve()).then(function () { sonuc.forEach(function (s, i) { assert.strictEqual(s, metin + ' | birinci sütun | ikinci sütun', i + '. yazım biçimi'); }); });
});
test('PDF okuyucu: nesne akışı (ObjStm), açık akış, ASCII85, onaltılık dizgi, döndürülmüş sayfa (Rotate 90) aynı içeriği verir', function () {
  var T0 = O.tabloBelgesi({ satir: O.SATIRLAR.slice(0, 12) }), kelime = function (R) { return R.sayfa.map(function (s) { return s.parca.map(function (p) { return p.t; }).join(' '); }).join(' ').split(/\s+/).sort().join(' '); }, asil;
  return oku(T0.buf).then(function (R) { asil = kelime(R); assert.ok(asil.indexOf('Hastalık') >= 0 && R.sayfa[0].yatay.length > 5 && R.sayfa[0].dikey.length > 3); })
    .then(function () { return oku(O.tabloBelgesi({ satir: O.SATIRLAR.slice(0, 12), pdf: { nesneAkisi: true } }).buf); }).then(function (R) { assert.strictEqual(kelime(R), asil, 'nesne akışı'); })
    .then(function () { return oku(O.tabloBelgesi({ satir: O.SATIRLAR.slice(0, 12), pdf: { sikistir: false } }).buf); }).then(function (R) { assert.strictEqual(kelime(R), asil, 'açık akış'); })
    .then(function () { return oku(O.tabloBelgesi({ satir: O.SATIRLAR.slice(0, 12), pdf: { donus: 90 } }).buf); }).then(function (R) {
      assert.strictEqual(kelime(R), asil, 'döndürülmüş sayfa'); assert.deepStrictEqual([Math.round(R.sayfa[0].w), Math.round(R.sayfa[0].h)], [595, 842], 'yazı yataya getirilir, sayfa dik');
      assert.ok(R.sayfa[0].yatay.length > 5 && R.sayfa[0].dikey.length > 3, 'çizgiler de döner');
    })
    .then(function () {   // ASCII85 + Flate süzgeç zinciri, onaltılık dizgi, TJ, T*, ' işleçleri; elle yazılmış en küçük PDF
      var ic = Buffer.from("BT /F1 10 Tf 12 TL 50 700 Td (Birinci) Tj T* <496b696e6369> Tj (Sonuncu) ' T* [(A) -300 (B)] TJ ET", 'latin1'), z = zlib.deflateSync(ic), a85 = '', i, k;
      for (i = 0; i < z.length; i += 4) { var g = [z[i], z[i + 1] || 0, z[i + 2] || 0, z[i + 3] || 0], v = ((g[0] << 24) >>> 0) + (g[1] << 16) + (g[2] << 8) + g[3], c = []; for (k = 0; k < 5; k++) { c.unshift(String.fromCharCode(33 + v % 85)); v = Math.floor(v / 85); } a85 += c.join('').slice(0, Math.min(4, z.length - i) + 1); }
      a85 += '~>';
      var pdf = '%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n' +
        '4 0 obj\n<< /Length 6 0 R /Filter [/ASCII85Decode /FlateDecode] >>\nstream\n' + a85 + '\nendstream\nendobj\n5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n6 0 obj\n' + a85.length + '\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF';
      return oku(new Uint8Array(Buffer.from(pdf, 'latin1')));
    }).then(function (R) { assert.deepStrictEqual(R.sayfa[0].parca.map(function (p) { return [p.t, Math.round(p.y)]; }), [['Birinci', 142], ['Ikinci', 154], ['Sonuncu', 166], ['A B', 178]]); });
});
test('PDF okuyucu: PDF olmayan dosya, açmak için şifre isteyen PDF, tanınmayan koruma ve yalnız resimden oluşan (taranmış) PDF tanınır', function () {
  return oku(new Uint8Array(Buffer.from('PK\x03\x04 bu bir PDF değil', 'latin1'))).then(function () { assert.fail('PDF olmayan dosya okundu'); }, function (e) { assert.strictEqual(e.kod, 'PDF_DEGIL'); })
    .then(function () { return oku(SF.sifreIster); }).then(function () { assert.fail('şifre isteyen PDF okundu'); }, function (e) { assert.deepStrictEqual([e.kod, e.neden], ['SIFRELI', 'gerek']); assert.ok(/şifre istiyor/.test(e.message)); })
    .then(function () { return oku(O.tabloBelgesi({ ek: { sifreli: true } }).buf); }).then(function () { assert.fail('koruma bilgisi bozuk PDF okundu'); }, function (e) { assert.deepStrictEqual([e.kod, e.neden], ['SIFRELI', 'tur']); })
    .then(function () { return oku(O.taramaBelgesi()); }).then(function (R) {
      assert.deepStrictEqual([R.sayfa.length, R.bilgi.harf, R.bilgi.resim, R.bilgi.buyukResim], [2, 0, 2, 2]); assert.deepStrictEqual(KR.durum(R), { ok: false, neden: 'tarama' });
      var d = new O.MiniPdf(); d.sayfa(); return oku(d.bitir());
    }).then(function (R) { assert.deepStrictEqual(KR.durum(R), { ok: false, neden: 'bos' }); });
});
test('korumalı PDF: şifre sorulmadan açılan dosya (RC4 40 ve 128 bit, AES-128, AES-256 R5 ve R6) korumasız aslıyla aynı okunur', function () {
  var asil;
  return oku(SF.asil).then(function (A) {
    asil = JSON.stringify([KR.belgeKur(A).madde, A.sayfa.map(function (s) { return [s.parca.length, s.yatay.length, s.dikey.length]; })]);
    assert.deepStrictEqual([A.bilgi.korumali, A.bilgi.uretici, KR.belgeKur(A).sayi.satir], ['', 'MiniPdf test', 8]);
    return SF.korumali.reduce(function (pr, k) {
      return pr.then(function () { return oku(k[1]); }).then(function (R) {
        assert.strictEqual(JSON.stringify([KR.belgeKur(R).madde, R.sayfa.map(function (s) { return [s.parca.length, s.yatay.length, s.dikey.length]; })]), asil, k[0] + ': içerik');
        assert.deepStrictEqual([R.bilgi.korumali, R.bilgi.uretici, R.bilgi.baslik, KR.belgeKur(R).bilgi.korumali], [k[2], 'MiniPdf test', A.bilgi.baslik, k[2]], k[0] + ': yöntem ve künye');
      });
    }, Promise.resolve());
  });
});
test('korumalı PDF · özet ve şifre işlevleri: bilinen değerler ve Node’un crypto kitaplığıyla karşılaştırma (MD5, SHA-256/384/512, RC4, AES-128/256 CBC)', function () {
  var S = globalThis.PDFSifre._, hex = function (u) { return Buffer.from(u).toString('hex'); }, sirali = function (n) { var o = new Uint8Array(n); for (var i = 0; i < n; i++) o[i] = i; return o; };
  assert.strictEqual(hex(S.md5(S.bayt('abc'))), '900150983cd24fb0d6963f7d28e17f72');
  assert.strictEqual(hex(S.sha256(S.bayt('abc'))), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.strictEqual(hex(S.sha512(S.bayt('abc'), 384)), 'cb00753f45a35e8bb5a03d699ac65007272c32ab0eded1631a8b605a43ff5bed8086072ba1e7cc2358baeca134c825a7');
  assert.strictEqual(hex(S.sha512(S.bayt('abc'), 512)), 'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f');
  assert.strictEqual(hex(S.rc4(S.bayt('Key'), S.bayt('Plaintext'))), 'bbf316e8d940af0ad3');
  // FIPS 197 Ek C: anahtar 00 01 02 …, açık metin 00 11 22 … ff
  var acik = new Uint8Array(16).map(function (x, i) { return i * 17; }), sifir = new Uint8Array(16);
  assert.strictEqual(hex(S.aesCbcSifrele(sirali(16), sifir, acik)), '69c4e0d86a7b0430d8cdb78070b4c55a');
  assert.strictEqual(hex(S.aesCbcSifrele(sirali(32), sifir, acik)), '8ea2b7ca516745bfeafc49904b496089');
  assert.strictEqual(hex(S.aesCbcCoz(sirali(32), new Uint8Array(Buffer.from('8ea2b7ca516745bfeafc49904b496089', 'hex')), sifir, false)), hex(acik));
  // bağımsız kitaplıkla: çeşitli uzunluklar (blok sınırları dahil)
  [0, 1, 55, 56, 63, 64, 65, 111, 112, 119, 120, 127, 128, 129, 1000, 5000].forEach(function (n) {
    var d = crypto.createHash('sha256').update('veri ' + n).digest(), v = Buffer.alloc(n); for (var i = 0; i < n; i++) v[i] = d[i % 32] ^ (i * 7 & 255);
    var u = new Uint8Array(v);
    assert.strictEqual(hex(S.md5(u)), crypto.createHash('md5').update(v).digest('hex'), 'md5 ' + n);
    assert.strictEqual(hex(S.sha256(u)), crypto.createHash('sha256').update(v).digest('hex'), 'sha256 ' + n);
    assert.strictEqual(hex(S.sha512(u, 384)), crypto.createHash('sha384').update(v).digest('hex'), 'sha384 ' + n);
    assert.strictEqual(hex(S.sha512(u, 512)), crypto.createHash('sha512').update(v).digest('hex'), 'sha512 ' + n);
    [16, 32].forEach(function (kb) {
      var key = d.subarray(0, kb), iv = crypto.createHash('md5').update('iv' + n).digest(), c = crypto.createCipheriv(kb === 16 ? 'aes-128-cbc' : 'aes-256-cbc', key, iv), sf = Buffer.concat([iv, c.update(v), c.final()]);
      assert.strictEqual(hex(S.aesCbcCoz(new Uint8Array(key), new Uint8Array(sf), null, true)), v.toString('hex'), 'aes-' + kb * 8 + ' ' + n);
    });
  });
});
test('düzen · kenarlıklı tablo: her satır bir madde; yinelenen başlık satırı sütun adı olur; sayfa sonunda bölünen satır birleşir; üst ve alt bilgi maddelere girmez', function () {
  var T = O.tabloBelgesi();
  return belge(T.buf).then(function (B) {
    tabloDenetle(B, T, 'kenarlıklı');
    assert.deepStrictEqual([B.sutun, B.baslikSutun, B.grupSutun, B.sayi.satir, B.sayi.tablo >= T.sayfa], [O.BASLIK, 0, [], 56, true]);
    assert.ok(T.beklenen.filter(function (e) { return e.s2; }).length >= 2, 'belgede sayfaya bölünen satır var');
    var diger = B.madde.filter(function (m) { return m.tur !== 'satir'; });
    assert.deepStrictEqual(diger.map(function (m) { return [m.tur, m.s, m.b, m.m, m.g]; }), [['baslik', 1, O.UNVAN, '', ''], ['paragraf', 1, '', O.GIRIS, ''], ['paragraf', T.sayfa, '', 'Belgenin sonu. Onay: Örnek Kurul.', '']]);
    assert.strictEqual(B.unvan, O.UNVAN); assert.ok(!/Doküman No|Sayfa \d/.test(JSON.stringify(B.madde)), 'üst ve alt bilgi yok');
    return belge(O.tabloBelgesi({ satirBol: false }).buf);
  }).then(function (B) { tabloDenetle(B, O.tabloBelgesi({ satirBol: false }), 'bölünmeyen satırlar'); return belge(O.tabloBelgesi({ baslik: false }).buf); })
    .then(function (B) { tabloDenetle(B, O.tabloBelgesi({ baslik: false }), 'başlık satırı olmayan tablo'); assert.strictEqual(B.sutun, null); });
});
test('düzen · yazım ve dosya biçimi düzeni değiştirmez: harf harf yazım, boşluksuz TJ, basit yazı tipi, nesne akışı, döndürülmüş sayfa', function () {
  return [{ font: 'basit', yazim: 'harf' }, { yazim: 'tj', nesneAkisi: true }, { sikistir: false, donus: 90 }, { font: 'basit', yazim: 'tj', donus: 270 }].reduce(function (pr, pdf) {
    return pr.then(function () { var T = O.tabloBelgesi({ pdf: pdf }); return belge(T.buf).then(function (B) { tabloDenetle(B, T, JSON.stringify(pdf)); assert.deepStrictEqual(B.sutun, O.BASLIK); }); });
  }, Promise.resolve());
});
test('düzen · alt alta birleştirilmiş grup hücresi maddenin bölümü olur (sayfa değişince de); sayfa üst bilgisindeki tablo asıl tablodan ayrılır', function () {
  var T = O.tabloBelgesi({ grup: GRUP, ustTablo: true });
  return belge(T.buf).then(function (B) {
    tabloDenetle(B, T, 'grup sütunu');
    assert.deepStrictEqual([B.sutun, B.baslikSutun, B.grupSutun], [['Grup'].concat(O.BASLIK), 1, [0]]);
    assert.ok(!/ÖRNEK KURUM|ÖRN-002/.test(JSON.stringify(B.madde)), 'üst bilgi tablosu maddelere girmedi');
    assert.deepStrictEqual(Object.keys(B.madde.reduce(function (o, m) { if (m.tur === 'satir') o[m.g] = 1; return o; }, {})), GRUP.map(function (g) { return g.ad; }));
  });
});
test('düzen · yalnız yatay çizgili tablo (ilk satır çizginin üstünde, bölünen satırın altı çizgisiz), satır çizgisi olmayan tablo, hiç çizgisi olmayan tablo', function () {
  return [{ cizgi: 'yatay' }, { cizgi: 'yatay', ustCizgi: false, bolunenCizgi: false }, { cizgi: 'dikey' }, { cizgi: 'yok' }, { cizgi: 'yok', pdf: { font: 'basit', yazim: 'harf' } }, { cizgi: 'yatay', ustCizgi: false, pdf: { donus: 90, yazim: 'tj' } }].reduce(function (pr, o) {
    return pr.then(function () { var T = O.tabloBelgesi(o); return belge(T.buf).then(function (B) { tabloDenetle(B, T, JSON.stringify(o)); assert.deepStrictEqual(B.sutun, O.BASLIK, JSON.stringify(o) + ': sütun adları'); }); });
  }, Promise.resolve());
});
test('düzen · farklı düzende tablolar: her tablonun kendi başlık satırı ve sütun adları; madde kendi tablosunun adlarını taşır, bölümü ara başlıktır', function () {
  var C = O.cokTabloBelgesi();
  return belge(C.buf).then(function (B) {
    assert.deepStrictEqual(B.tablolar.map(function (t) { return [t.sutun, t.baslikSutun, t.grupSutun, t.satir]; }), C.tablo.map(function (T) { return [T.ad, 0, [], T.satir.length]; }));
    assert.deepStrictEqual([B.ana, B.sutun, B.sayfaSayisi, C.tablo[0].s[25] > C.tablo[0].s[0]], [0, C.tablo[0].ad, C.sayfa, true], 'özet en çok maddesi olan tablodan; ilk tablo ikinci sayfaya taşıyor');
    var S = B.madde.filter(function (m) { return m.tur === 'satir'; }), n = 0;
    C.tablo.forEach(function (T, ti) {
      T.satir.forEach(function (r, k) {
        var m = S[n++];
        assert.deepStrictEqual([m.t, bos(m.b), m.h.map(bos), m.g, m.s], [ti, r[0], r, T.bolum, T.s[k]], T.bolum + ' · ' + r[0]);
        assert.deepStrictEqual(KR.tablo(B, m), B.tablolar[ti]);
      });
    });
    assert.strictEqual(S.length, n, 'başlık satırları madde değil');
    assert.deepStrictEqual(B.madde.filter(function (m) { return m.tur === 'baslik'; }).map(function (m) { return m.b; }), [O.UNVAN].concat(C.tablo.map(function (T) { return T.bolum; })));
    // arama: bulunan satır kendi tablosunun sütun adlarıyla okunur; başka tablonun başlık hücresi madde gibi çıkmaz
    var X = KR.dizinKur(B), ilk = function (q) { var A = KR.ara(X, q); return A.sonuc.length ? B.madde[A.sonuc[0].i] : null; }, sutunlar = function (m) { return KR.tablo(B, m).sutun; };
    assert.deepStrictEqual([ilk('nabız').b, sutunlar(ilk('nabız')), ilk('nabız').h], ['Nabız (örnek)', ['Ölçüm', 'En az', 'En çok', 'Birim'], ['Nabız (örnek)', '22', '88', 'atım']]);
    assert.deepStrictEqual([ilk('onam formu').b, sutunlar(ilk('onam formu'))], ['Örnek onam formu', ['Belge', 'Kimden', 'Geçerlilik']]);
    assert.deepStrictEqual([ilk('kanser').b, sutunlar(ilk('kanser')), ilk('kanser').g], ['Kanser', ['Durum', 'Gerekçe'], '2. Kalıcı durumlar']);
    assert.deepStrictEqual([ilk('astım').b, sutunlar(ilk('astım')), ilk('astım').h[1]], ['Astım', ['Durum', 'Bekleme süresi', 'Açıklama'], 'Örnek süre 7 ay']);
    assert.strictEqual(KR.ara(X, 'gerekçe').sonuc.filter(function (r) { return B.madde[r.i].b === 'Durum'; }).length, 0);
    assert.strictEqual(KR.ara(X, 'kalıcı durumlar').sonuc.filter(function (r) { return B.madde[r.i].tur === 'satir'; }).length, 8, 'bölüm adıyla o tablonun satırları');
  });
});
test('düzen · düz yazı: kalın yazılmış başlık maddenin başlığı, üstündeki başlık bölümü; numaralı her madde ayrı; iki sayfalı belgede de üst bilgi ayıklanır', function () {
  var T = O.paragrafBelgesi();
  return belge(T.buf).then(function (B) {
    var S = B.madde.filter(function (m) { return m.tur === 'paragraf' && m.b; });
    assert.strictEqual(S.length, T.beklenen.length);
    T.beklenen.forEach(function (e, i) { assert.deepStrictEqual([bos(S[i].b), bos(S[i].m), S[i].s, S[i].g], [e.b, e.m, e.s, e.g], e.b); });
    assert.deepStrictEqual([B.sutun, B.sayi.satir, B.sayfaSayisi, B.unvan], [null, 0, T.sayfa, O.UNVAN]);
    assert.strictEqual(B.madde.filter(function (m) { return m.tur === 'baslik'; }).length, 1 + Object.keys(T.beklenen.reduce(function (o, e) { o[e.g] = 1; return o; }, {})).length, 'belgenin adı ve harf başlıkları');
    var iki = O.paragrafBelgesi({ satir: O.SATIRLAR.slice(0, 26) }); assert.strictEqual(iki.sayfa, 2);
    return belge(iki.buf).then(function (B2) { assert.ok(!/Doküman No/.test(JSON.stringify(B2.madde)), 'iki sayfalı belgede üst bilgi yok'); assert.strictEqual(B2.madde.filter(function (m) { return m.tur === 'paragraf' && m.b; }).length, 26); });
  });
});
test('yazı: yalınlaştırma (Türkçe harf, büyük-küçük), kelimelerin metindeki yeri; aynı kelimenin çekimleri (ekler, son ses yumuşaması)', function () {
  assert.deepStrictEqual(['ŞEKER', 'Işık', 'İĞNE', 'çÖzÜm', 'kâğıt', 'ﬁnal'].map(KR.duz), ['seker', 'isik', 'igne', 'cozum', 'kagit', 'final']);
  var K = KR.kelimeler('Kalp-damar hastalığı (tip 2): “İlaç” 37,5');
  assert.deepStrictEqual(K.map(function (w) { return [w.d, 'Kalp-damar hastalığı (tip 2): “İlaç” 37,5'.slice(w.a, w.b)]; }), [['kalp', 'Kalp'], ['damar', 'damar'], ['hastaligi', 'hastalığı'], ['tip', 'tip'], ['2', '2'], ['ilac', 'İlaç'], ['37', '37'], ['5', '5']]);
  // aynı kelimenin çekimleri: çoğul, iyelik, hâl ekleri, -li; son ses yumuşaması (p/b, t/d, k/ğ). İlk kelime yalın biçimdir.
  var AYNI = [['tansiyon', 'tansiyonu', 'tansiyonlu', 'tansiyonun', 'tansiyondan', 'tansiyonları', 'tansiyonunu'], ['kalp', 'kalbi', 'kalbin', 'kalbinde', 'kalbe'], ['böbrek', 'böbreği', 'böbrekler', 'böbreğinde', 'böbreklerinden'],
    ['ilaç', 'ilacı', 'ilaçlar', 'ilaçları', 'ilacın', 'ilaçla'], ['ameliyat', 'ameliyatı', 'ameliyatlı', 'ameliyattan', 'ameliyatlar', 'ameliyata'], ['diyabet', 'diyabeti', 'diyabetli', 'diyabetin', 'diyabetliler'],
    ['dövme', 'dövmesi', 'dövmeler', 'dövmeye', 'dövmesini', 'dövmenin'], ['hepatit', 'hepatiti', 'hepatitli'], ['yaş', 'yaşı', 'yaşın', 'yaşta', 'yaşına'], ['ateş', 'ateşi', 'ateşin', 'ateşte'], ['insülin', 'insülini', 'insülinin'],
    ['hastalık', 'hastalığı', 'hastalıklar', 'hastalığın', 'hastalığında'], ['aşı', 'aşısı', 'aşıdan', 'aşılar', 'aşının'], ['anne', 'annesi', 'annesinin', 'anneye'], ['kolesterol', 'kolesterolü', 'kolesteroldür'], ['kan', 'kanı', 'kana', 'kandan', 'kanın', 'kanlı']];
  AYNI.forEach(function (g) {
    var D = g.map(KR.duz), kisaGovde = D[0].length < 4;
    D.forEach(function (w, i) { assert.ok(KR.ayni(D[0], w) && KR.ayni(w, D[0]), g[0] + ' ~ ' + g[i]); });
    // ikisi de ekli: gövde dört harf ve uzunsa her zaman; üç harfli gövdede gövde bilinen bir kelimeyse (deri / dere karışmasın)
    D.forEach(function (w, i) { D.forEach(function (v, k) {
      if (i && k && i !== k) { if (!kisaGovde) assert.ok(KR.ayni(w, v), g[i] + ' ~ ' + g[k]); assert.ok(KR.ayni(w, v, function (gv) { return gv === D[0]; }), g[i] + ' ~ ' + g[k] + ' (gövde biliniyor)'); }
    }); });
  });
  [['yaşı', 'yaşta'], ['aşısı', 'aşıdan'], ['kanı', 'kana']].forEach(function (c) { assert.ok(!KR.ayni(KR.duz(c[0]), KR.duz(c[1])), c.join(' ~ ') + ': üç harfli gövde bilinmiyorsa aynı sayılmaz'); });
  // ayrı kelimeler ayrı kalır: yapım ekleri ek sayılmaz, kısa kelimeler başka kelimeyle karışmaz, ek ünlüsü gövdeye uymalıdır (kan-ın; “kanun” değil)
  [['kan', 'kanser'], ['kan', 'kansızlık'], ['kan', 'kanama'], ['kan', 'kanal'], ['kan', 'kanun'], ['kanı', 'kanun'], ['aşı', 'aşırı'], ['aşı', 'aşılama'], ['kilo', 'kilit'], ['yaş', 'yaşam'], ['hasta', 'hastalık'], ['gebe', 'gebelik'], ['tip', 'tipik'],
    ['kas', 'kasık'], ['gen', 'genel'], ['tümör', 'tüm'], ['b12', 'b1'], ['ms', 'mi'], ['astım', 'astar'], ['hepatit', 'hepatik'], ['deri', 'dere'], ['kası', 'kasa'], ['kol', 'koli'], ['göz', 'gözi']].forEach(function (c) { assert.ok(!KR.ayni(KR.duz(c[0]), KR.duz(c[1])), c.join(' ≠ ')); });
});
test('arama: yazım, ek, eksik kelime, yazım hatası, halk arasındaki ad, soru cümlesi; en ilgili madde başta; işaretler ve öneriler', function () {
  return belge(O.tabloBelgesi().buf).then(function (B) {
    var X = KR.dizinKur(B), ilk = function (q) { var S = KR.ara(X, q); return S.sonuc.length ? B.madde[S.sonuc[0].i].b : null; }, hepsi = function (q) { return KR.ara(X, q).sonuc.map(function (r) { return B.madde[r.i].b; }); };
    assert.deepStrictEqual([X.N, X.kelime.length > 100], [B.madde.length, true]);
    // her başlık kendi adıyla aranınca ilk sırada (küçük harf ve yalın yazımla da)
    O.SATIRLAR.forEach(function (r) { assert.strictEqual(ilk(r[0]), r[0], r[0]); assert.strictEqual(ilk(KR.duz(r[0])), r[0], KR.duz(r[0])); });
    [['astim', 'Astım'], ['ASTIM', 'Astım'], ['Astımı olan bağışçı olabilir mi?', 'Astım'], ['tansiyonu', 'Hipertansiyon'], ['tansiyonu yüksek', 'Hipertansiyon'], ['yüksek tansiyon', 'Hipertansiyon'], ['hipertansyon', 'Hipertansiyon'], ['hipertansiyno', 'Hipertansiyon'],
      ['hamile', 'Gebelik'], ['hamilelik', 'Gebelik'], ['gebe', 'Gebelik'], ['dövmesi olan', 'Dövme ve piercing'], ['tatuaj', 'Dövme ve piercing'], ['verem', 'Tüberküloz'], ['kansızlık', 'Anemi'], ['böbreği', 'Böbrek taşı'],
      ['kan sulandırıcı ilaç kullanıyor', 'İlaç kullanımı (kan sulandırıcı)'], ['büyük ameliyat', 'Ameliyat (büyük)'], ['hepatit b', 'Hepatit B'], ['hepatit c taşıyıcısı', 'Hepatit C'], ['kilo', 'Kilo (vücut kitle indeksi)'], ['vki', 'Kilo (vücut kitle indeksi)'],
      ['yaş', 'Yaş'], ['yaş sınırı nedir', 'Yaş'], ['sedef', 'Sedef hastalığı'], ['psoriazis', 'Sedef hastalığı'], ['ms', 'Multipl skleroz'], ['hipert', 'Hipertansiyon'], ['endosk', 'Endoskopi'], ['malarya', 'Sıtma']]
      .forEach(function (c) { assert.strictEqual(ilk(c[0]), c[1], '“' + c[0] + '”'); });
    assert.deepStrictEqual(hepsi('şeker hastalığı'), ['Şeker hastalığı (bkz. Diyabet)', 'Diyabet (tip 1)', 'Diyabet (tip 2)']); assert.deepStrictEqual(hepsi('seker'), hepsi('şeker hastalığı'));
    assert.deepStrictEqual(KR.ara(X, 'şeker').ilgili, ['diyabet']); assert.deepStrictEqual(KR.ara(X, 'verem').ilgili, ['tüberküloz']); assert.deepStrictEqual(KR.ara(X, 'astım').ilgili, []);
    // Türkçe harf: harfsiz yazılan soru Türkçe harflisini bulur (dis → diş, dışı); Türkçe harfiyle yazılan soru yalnız aynı yazımı bulur (diş ≠ dış)
    var disi = O.SATIRLAR.filter(function (r) { return r.join(' ').indexOf('dışı') >= 0; }).map(function (r) { return r[0]; }).sort();
    assert.ok(disi.length >= 5 && disi.indexOf('Diş çekimi') < 0, 'örnek belgede “yurt dışı” geçen satırlar var');
    assert.deepStrictEqual(hepsi('diş'), ['Diş çekimi']); assert.deepStrictEqual(hepsi('DİŞ'), ['Diş çekimi']); assert.deepStrictEqual(hepsi('dişi'), ['Diş çekimi']);
    assert.deepStrictEqual(KR.ara(X, 'dışı', { sinir: 100 }).sonuc.map(function (r) { return B.madde[r.i].b; }).sort(), disi);
    var dis = KR.ara(X, 'dis', { sinir: 100 }).sonuc.map(function (r) { return B.madde[r.i].b; }); assert.deepStrictEqual([dis[0], dis.length], ['Diş çekimi', disi.length + 1]);
    assert.deepStrictEqual(KR.isaretler('Yurt dışı seyahat; diş tedavisi', KR.ara(X, 'diş').sonuc[0].es).map(function (r) { return 'Yurt dışı seyahat; diş tedavisi'.slice(r[0], r[1]); }), ['diş']);
    // birlikte aranan terim de yazımıyla aranır: “dental” diş maddesini bulur, “yurt dışı” geçenleri bulmaz; “yurt dışı” sorusu diş terimi sayılmaz
    assert.deepStrictEqual([hepsi('dental'), KR.ara(X, 'dental').ilgili, KR.ara(X, 'yurt dışı').ilgili, KR.ara(X, 'yurt dışı', { sinir: 100 }).sonuc.map(function (r) { return B.madde[r.i].b; }).sort()], [['Diş çekimi'], ['diş'], [], disi]);
    // büyük “I” iki türlü okunur (klavye Türkçe olmayabilir: Ilaç); uzun kelimede Türkçe harfi eksik yazılan soru yazım hatası gibi bulunur
    assert.strictEqual(ilk('Ilaç'), ilk('ilaç')); assert.strictEqual(ilk('tüberkuloz'), 'Tüberküloz'); assert.strictEqual(ilk('hipertansıyon'), 'Hipertansiyon');
    var asi = KR.ara(X, 'aşi'); assert.deepStrictEqual([asi.sonuc.length, asi.oneri], [0, ['aşı']], 'kısa kelimede Türkçe harfi eksik yazılırsa doğru yazım önerilir');
    assert.strictEqual(ilk('ilacı'), ilk('ilaç')); assert.strictEqual(ilk('ILAC'), ilk('ilaç')); assert.strictEqual(ilk('böbreğinde'), 'Böbrek taşı'); assert.strictEqual(ilk('sitma'), 'Sıtma'); assert.strictEqual(ilk('SITMA'), 'Sıtma');
    assert.deepStrictEqual(hepsi('ameliyat').sort(), ['Ameliyat (büyük)', 'Ameliyat (küçük)']); assert.deepStrictEqual(hepsi('aşı').sort(), ['Aşı (canlı)', 'Aşı (inaktif)']);
    assert.deepStrictEqual(hepsi('kalbi').sort(), ['Kalp kapak hastalığı', 'Kalp ritim bozukluğu']); assert.ok(hepsi('kan').indexOf('Anemi') < 0 && hepsi('kan')[0] === 'Kan transfüzyonu', 'kan ≠ kansızlık');
    // belgede geçmeyen fazladan kelime sonucu boşaltmaz, ne olduğu bildirilir; hiç bulunamazsa yakın yazım önerilir
    var S = KR.ara(X, 'astım zzqq'); assert.deepStrictEqual([B.madde[S.sonuc[0].i].b, S.yok], ['Astım', ['zzqq']]);
    var Y = KR.ara(X, 'qqqzzz'); assert.deepStrictEqual([Y.sonuc.length, Y.toplam, Y.oneri], [0, 0, []]);
    assert.deepStrictEqual(KR.ara(X, '   ').bos, true); assert.deepStrictEqual(KR.ara(X, 'olan mı').sonuc.length >= 0, true);
    // gövde metninde arama: açıklamada geçen ifade; birden çok kelime hepsini içeren maddeleri öne alır
    var G = KR.ara(X, 'uzman hekim raporu'); assert.ok(G.toplam >= 5 && G.sonuc.every(function (r) { return /Uzman hekim raporu/.test(B.madde[r.i].h[2]) === r.tam; }), 'üç kelimeyi de içerenler “tam”');
    assert.ok(G.sonuc[0].tam && !G.sonuc[G.sonuc.length - 1].tam || G.sonuc.every(function (r) { return r.tam; }));
    // işaretler: eşleşen kelimeler metindeki yerleriyle (ekli biçim bütünüyle işaretlenir)
    var A = KR.ara(X, 'tansiyon'), m = B.madde[A.sonuc[0].i], R = KR.isaretler(m.b, A.sonuc[0].es); assert.deepStrictEqual(R.map(function (r) { return m.b.slice(r[0], r[1]); }), ['Hipertansiyon']);
    var I2 = KR.ara(X, 'ilacı'), m2 = B.madde[I2.sonuc[0].i]; assert.ok(KR.isaretler(m2.b + ' ' + m2.h[2], I2.sonuc[0].es).length >= 1);
    // başlıklar: Türkçe sıralı; bir iki harfle başlık araması
    var L = KR.basliklar(B).map(function (z) { return z.b; }); assert.strictEqual(L.length, 56); assert.deepStrictEqual(L.slice(0, 3), ['Akne tedavisi', 'Akupunktur', 'Alerjik rinit']);
    assert.ok(L.indexOf('Çölyak hastalığı') < L.indexOf('Diş çekimi') && L.indexOf('İlaç kullanımı (antibiyotik)') > L.indexOf('Hipotiroidi') && L.indexOf('Şeker hastalığı (bkz. Diyabet)') > L.indexOf('Sigara kullanımı') && L.indexOf('Ülser') > L.indexOf('Uyku apnesi'), 'Türkçe sıra');
    assert.deepStrictEqual(KR.baslikAra(B, 'as').map(function (z) { return z.b; }), ['Astım', 'Aşı (canlı)', 'Aşı (inaktif)']); assert.deepStrictEqual(KR.baslikAra(B, 'ş').map(function (z) { return z.b; }), ['Sedef hastalığı', 'Sıtma', 'Sigara kullanımı', 'Şeker hastalığı (bkz. Diyabet)', 'İlaç kullanımı (kan sulandırıcı)', 'Multipl skleroz'], 'önce o harfle başlayan başlıklar, sonra içinde o harfle başlayan kelime geçenler');
  });
});
test('arama · düz yazı ve gruplu belge: başlığı kalın yazılmış madde ve bölüm adı aranır; büyük belgede hız', function () {
  return belge(O.paragrafBelgesi().buf).then(function (B) {
    var X = KR.dizinKur(B), ilk = function (q) { var S = KR.ara(X, q); return S.sonuc.length ? B.madde[S.sonuc[0].i] : null; };
    assert.deepStrictEqual([ilk('gebelik').b, ilk('hamile').b, ilk('tansiyon').b, ilk('zona').tur], ['Gebelik', 'Gebelik', 'Hipertansiyon', 'paragraf']);
    assert.ok(/^\d+\. Astım: /.test(ilk('astım').m)); assert.strictEqual(KR.basliklar(B).length, 56);
    return belge(O.tabloBelgesi({ grup: GRUP }).buf);
  }).then(function (B) {
    var X = KR.dizinKur(B), S = KR.ara(X, 'solunum'); assert.strictEqual(S.toplam, 12, 'bölüm adıyla o bölümün maddeleri'); assert.ok(S.sonuc.every(function (r) { return B.madde[r.i].g === 'Solunum ve alerji'; }));
    // Türkçe harf kullanmadan yazılmış belge (astım yerine astim, dövme yerine dovme): Türkçe harfiyle yazılan soru da bulur
    assert.strictEqual(X.harfsiz, false);
    var duzSatir = O.SATIRLAR.slice(0, 20).map(function (r) { return r.map(function (x) { return KR.duz(x).replace(/(^|[.(] ?)([a-z])/g, function (m0, a, b) { return a + b.toUpperCase(); }); }); });
    return belge(O.tabloBelgesi({ satir: duzSatir }).buf).then(function (B3) {
      var X3 = KR.dizinKur(B3), ilk3 = function (q) { var A3 = KR.ara(X3, q); return A3.sonuc.length ? B3.madde[A3.sonuc[0].i].b : null; };
      assert.strictEqual(X3.harfsiz, true, 'belgede Türkçe harf yok');
      assert.deepStrictEqual([ilk3('dövmesi olan'), ilk3('astım'), ilk3('ASTIM'), ilk3('çölyak hastalığı'), ilk3('dis'), ilk3('diş çekimi'), ilk3('böbreği')], ['Dovme ve piercing', 'Astim', 'Astim', 'Colyak hastaligi', 'Dis cekimi', 'Dis cekimi', 'Bobrek tasi']);
    });
  }).then(function () {
    // aynı başlık birden çok satırda: hepsi art arda ve belgedeki sırasıyla
    var cift = O.SATIRLAR.slice(0, 6).concat([['Astım', 'Örnek karar A', 'Hafif: belirti yoksa değerlendirilir.'], ['Astım', 'Örnek karar B (süreli)', 'Orta: son ataktan sonra örnek süre beklenir; uzman hekim raporu ve son muayene tarihi istenir.'], ['Astım', 'Örnek karar C', 'Ağır: rapor.'], ['HIV enfeksiyonu', 'Örnek karar D (hekim)', 'Örnek açıklama.']]).concat(O.SATIRLAR.slice(7, 12));
    return belge(O.tabloBelgesi({ satir: cift }).buf).then(function (B2) {
      var X2 = KR.dizinKur(B2), A = KR.ara(X2, 'astım'), L = KR.basliklar(B2).filter(function (z) { return z.b === 'Astım'; });
      assert.deepStrictEqual(A.sonuc.map(function (r) { return [B2.madde[r.i].b, B2.madde[r.i].h[2].split(':')[0]]; }), [['Astım', 'Hafif'], ['Astım', 'Orta'], ['Astım', 'Ağır']]);
      assert.deepStrictEqual([L.length, B2.sayi.satir], [3, 15]);
      // büyük harfle yazılmış yabancı kısaltma (HIV): küçük harfle, büyük harfle ve birlikte aranan terimle (aids) bulunur
      ['hiv', 'HIV', 'Hiv', 'aids'].forEach(function (q) { var H = KR.ara(X2, q); assert.strictEqual(H.sonuc.length ? B2.madde[H.sonuc[0].i].b : null, 'HIV enfeksiyonu', q); });
    });
  }).then(function () {
    // büyük belge: 1.400 madde
    var cok = []; for (var k = 0; k < 25; k++) O.SATIRLAR.forEach(function (r) { cok.push([r[0] + ' ' + (k + 1), r[1], r[2]]); });
    return belge(O.tabloBelgesi({ satir: cok }).buf);
  }).then(function (B) {
    assert.strictEqual(B.sayi.satir, 1400); var t0 = Date.now(), X = KR.dizinKur(B), t1 = Date.now(), S;
    for (var i = 0; i < 20; i++) S = KR.ara(X, ['tansiyon', 'şeker hastalığı olan', 'hipertansyon', 'kan sulandırıcı ilaç'][i % 4]);
    assert.ok(t1 - t0 < 3000 && Date.now() - t1 < 4000, 'dizin ' + (t1 - t0) + ' ms, 20 arama ' + (Date.now() - t1) + ' ms'); assert.ok(S.toplam >= 25);
  });
});
kuyruk.then(function () { console.log('Belge araması (pdf-oku.js, kriter.js) testleri: ' + n + ' / ' + n + ' geçti'); });
