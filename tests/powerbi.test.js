/* Power BI veri dosyası (js/powerbi.js) testleri. Yalnız uydurma veri kullanılır; gerçek kayıt yoktur.
 * Denetlenen: tablo ve sütun adları sabit, sütun türleri, benzersiz anahtarlar, ilişkiler (her bağlantı değerinin karşılığı var),
 * toplamlar (harcama ve yemek kartı kuruşu kuruşuna), Bilgi tablosundaki satır sayıları, Sözlük, KVKK (adlar kapalıyken kişisel
 * veri yok), boş tablonun Excel’in “ekleme satırı” olarak yazılması ve dosyanın açılabilmesi.
 * Çalıştırma: node tests/powerbi.test.js
 */
'use strict';
var assert = require('assert');
var path = require('path');
global.window = global;
var W = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'www', 'js');
['defaults', 'logic', 'tckn', 'xlsx-io', 'xlsx-tablo', 'harcama', 'yemekkart', 'eslesme', 'mesai', 'denetim', 'powerbi']
  .forEach(function (f) { require(path.join(W, f + '.js')); });
var DT = global.DT, HR = global.HR, YK = global.YK, MS = global.MS, PB = global.PB, X = global.XLSXIO;

var BUGUN = DT.serial(2026, 12, 15);
var TABLOLAR = ['Donorler', 'Gorevler', 'Harcama', 'YemekKarti', 'Mesai', 'Eslesme', 'NakilPlan', 'Takvim', 'Personel', 'Bilgi', 'Sozluk'];
var KISISEL = ['Ad Soyad', 'Telefon', 'Açıklama', 'Not', 'Kart Sahibi', 'Bağışçı Adı', 'Görüş'];

// tekrarlanabilir uydurma sayılar
function uretici(tohum) { var s = tohum; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

/** tam: bütün tablolar dolu · yoksa yemek kartı, mesai ve eşleşme boş kalır */
function ornek(tam) {
  var r = uretici(tam ? 11 : 29);
  var lists = JSON.parse(JSON.stringify(global.DT_DEFAULT_LISTS));
  lists.personel = ['PERSONEL A', 'PERSONEL B', 'PERSONEL C'];
  lists.tatiller = [];
  var st = DT.newState(lists), hast = ['ETLİK', 'ONKOLOJİ', 'BİLKENT ERİŞKİN', 'BİLKENT PEDİATRİ'];
  for (var i = 1; i <= 120; i++) {
    var d = DT.emptyDonor();
    d.id = 'k' + i; d.hk = 'HK' + (5000 + i); d.ad = 'UYDURMA KİŞİ ' + i; d.tel = '0532 000 ' + String(1000 + i).slice(-4);
    d.dno = 'T' + String(90000000000000 + i * 7919); d.yontem = r() < 0.85 ? 'PERİFERİK' : 'KEMİK İLİĞİ';
    d.hastane = hast[i % 4]; d.personel = lists.personel[i % 3]; d.ikamet = r() < 0.5 ? 'ANKARA' : 'KONYA';
    d.sk = BUGUN - Math.floor(r() * 600); if (r() < 0.8) d.top = d.sk + 10 + Math.floor(r() * 25);
    d.aciklama = 'UYDURMA AÇIKLAMA ' + i;
    st.donors.push(d);
  }
  st.harcama = [];
  for (var h = 1; h <= 400; h++) {
    var x = st.donors[Math.floor(r() * st.donors.length)];
    st.harcama.push({ id: 'h' + h, tarih: x.sk + Math.floor(r() * 20), tutar: Math.round(r() * 500000) / 100, kategori: HR.KATEGORI[h % HR.KATEGORI.length], donorId: x.id, not: 'UYDURMA NOT ' + h });
  }
  st.harcama.push({ id: 'hx', tarih: BUGUN - 3, tutar: 1250.5, kategori: HR.KATEGORI[0], donorId: '' });   // donöre bağlanmamış satır
  if (tam) {
    st.yemekKart = [];
    for (var y = 1; y <= 60; y++) {
      var z = st.donors[Math.floor(r() * st.donors.length)];
      st.yemekKart.push({ id: 'y' + y, tarih: z.sk + 1, saat: '12:30', tutar: 150 + (y % 4) * 25.25, tip: 'Yükleme', donorId: z.id, ad: z.ad });
    }
    st.mesai = MS.yeni(lists); st.mesai.personel = ['PERSONEL A', 'PERSONEL B']; st.mesai.bas = BUGUN - 20;
    for (var g = BUGUN - 20; g <= BUGUN; g++) {
      if (DT.weekday(g) > 5) continue;
      st.mesai.gun[g] = { 'PERSONEL A': { a: [[480, 1050]] }, 'PERSONEL B': { a: [[470, 1020]] } };
    }
  }
  var D = DT.derive(st, BUGUN), pool = DT.buildPool(st, D), hrows = HR.derive(st, D), yrows = YK.derive(st, D);
  var es = null;
  if (tam) {
    es = { kayitlar: [] };
    for (var e = 1; e <= 40; e++) {
      var dn = st.donors[e * 2];
      es.kayitlar.push({ id: 'E' + e, unit: dn.dno.slice(0, 13), ad: dn.ad, talep: dn.sk - 30, numune: dn.sk - 25, nDurum: 'Alındı', durum: e % 5 ? 'Nakil' : 'Vazgeçti',
        cins: 'Erkek', gvm: 'Orta Anadolu GVM', kbm: 'Ankara KBM', surec: e % 3 ? 'dtl' : 'beklemede', tip: e % 2 ? 'dusuk' : 'orta', pers: 'PERSONEL A',
        nakil: e % 4 ? [] : [{ yapan: 'Kızılay', muayene: dn.sk, hucre: 'Periferik kök hücre', il: 'ANKARA', t: Date.UTC(2026, 11, 1) }] });
    }
  }
  return { st: st, D: D, c: { state: st, D: D, pool: pool, hrows: hrows, yrows: yrows, es: es, today: BUGUN, kaynak: 'Test', surum: 'test' } };
}

function tabloMap(T) { var m = {}; T.forEach(function (t) { m[t.ad] = t; }); return m; }
function sutun(t, ad) { var j = t.sutunlar.map(function (k) { return k.ad; }).indexOf(ad); assert.ok(j >= 0, t.ad + '[' + ad + '] sütunu yok'); return t.satirlar.map(function (r) { return r[j]; }); }
function dolu(v) { return v != null && v !== ''; }
function kurus(a) { return Math.round(a.reduce(function (s, v) { return s + (+v || 0); }, 0) * 100); }

var testler = [], gecen = 0;
function test(ad, fn) { testler.push([ad, fn]); }
var TAM = ornek(true), SEYREK = ornek(false);
var TT = PB.tablolar(TAM.c, {}), M = tabloMap(TT), TS = PB.tablolar(SEYREK.c, {}), MS2 = tabloMap(TS);

test('tablo adları ve sırası sabit (11 tablo)', function () {
  assert.deepStrictEqual(TT.map(function (t) { return t.ad; }), TABLOLAR);
  assert.deepStrictEqual(TS.map(function (t) { return t.ad; }), TABLOLAR);
});

test('her tabloda sütun adları benzersiz, her satır sütun sayısı kadar', function () {
  TT.concat(TS).forEach(function (t) {
    var adlar = t.sutunlar.map(function (k) { return k.ad; });
    assert.strictEqual(new Set(adlar).size, adlar.length, t.ad + ': aynı adlı iki sütun');
    t.satirlar.forEach(function (r, i) { assert.strictEqual(r.length, adlar.length, t.ad + ' satır ' + (i + 1)); });
  });
});

test('sütun türleri: tarih = Excel tarihi (tam sayı), tutar ve sayı = sayı, evet/hayır = Evet ya da Hayır', function () {
  TT.forEach(function (t) {
    t.sutunlar.forEach(function (k, j) {
      t.satirlar.forEach(function (r, i) {
        var v = r[j], yer = t.ad + '[' + k.ad + '] satır ' + (i + 1);
        if (!dolu(v)) return;
        if (k.tur === 't') assert.ok(Number.isInteger(v) && v > 30000 && v < 80000, yer + ': tarih değil ' + v);
        if (k.tur === 'p' || k.tur === 'o' || k.tur === 's') assert.ok(typeof v === 'number' && isFinite(v), yer + ': sayı değil ' + v);
        if (k.tur === 's') assert.ok(Number.isInteger(v), yer + ': tam sayı değil ' + v);
        if (k.tur === 'e') assert.ok(v === 'Evet' || v === 'Hayır', yer + ': ' + v);
      });
    });
  });
});

test('benzersiz anahtarlar: Sözlük’te “Benzersiz” yazan her sütun boşsuz ve tekrarsız', function () {
  var n = 0;
  TT.forEach(function (t) {
    t.sutunlar.forEach(function (k) {
      if (!/^Benzersiz/.test(k.aciklama) && !/\(benzersiz/.test(k.aciklama)) return;
      var v = sutun(t, k.ad); n++;
      assert.ok(v.length > 0, t.ad + ' boş');
      assert.ok(v.every(dolu), t.ad + '[' + k.ad + '] boş anahtar');
      assert.strictEqual(new Set(v).size, v.length, t.ad + '[' + k.ad + '] tekrar eden anahtar');
    });
  });
  assert.ok(n >= 4, 'en az dört anahtar sütunu beklenir, bulunan ' + n);
});

test('ilişkiler: her bağlantı değerinin karşı tabloda karşılığı var', function () {
  var iliski = [['Donorler', 'Kayıt No', ['Gorevler', 'Harcama', 'YemekKarti', 'Eslesme']], ['Takvim', 'Tarih', ['Gorevler', 'Harcama', 'YemekKarti', 'Mesai']],
    ['Personel', 'Personel', ['Gorevler', 'Mesai']], ['Eslesme', 'Eşleşme No', ['NakilPlan']]];
  iliski.forEach(function (il) {
    var anahtar = new Set(sutun(M[il[0]], il[1]));
    il[2].forEach(function (ad) {
      var v = sutun(M[ad], il[1]).filter(dolu);
      assert.ok(v.length > 0, ad + '[' + il[1] + '] denenecek değer yok');
      var yok = v.filter(function (x) { return !anahtar.has(x); });
      assert.strictEqual(yok.length, 0, ad + '[' + il[1] + '] → ' + il[0] + ': karşılıksız ' + yok.length + ' değer (ör. ' + yok[0] + ')');
    });
  });
});

test('toplamlar kaynakla kuruşu kuruşuna aynı; donör ve harcama satır sayısı aynı', function () {
  assert.strictEqual(kurus(sutun(M.Harcama, 'Tutar')), kurus(TAM.st.harcama.map(function (h) { return h.tutar; })), 'harcama toplamı');
  assert.strictEqual(M.Harcama.satirlar.length, TAM.st.harcama.length, 'harcama satırı');
  assert.strictEqual(kurus(sutun(M.YemekKarti, 'Yükleme Tutarı')), kurus(TAM.st.yemekKart.map(function (h) { return h.tutar; })), 'yemek kartı toplamı');
  assert.strictEqual(M.Donorler.satirlar.length, TAM.D.length, 'donör satırı');
  assert.strictEqual(M.Eslesme.satirlar.length, 40, 'eşleşme satırı');
});

test('Bilgi: her tablonun satır sayısı tablodakiyle aynı; boş tablolar listelenir', function () {
  [[TT, M], [TS, MS2]].forEach(function (p) {
    var bilgi = {}; p[1].Bilgi.satirlar.forEach(function (r) { bilgi[r[0]] = r[1]; });
    p[0].slice(0, 9).forEach(function (t) { assert.strictEqual(bilgi[t.ad + ' satır sayısı'], String(t.satirlar.length), t.ad); });
    var bos = p[0].slice(0, 9).filter(function (t) { return !t.satirlar.length; }).map(function (t) { return t.ad; });
    assert.strictEqual(bilgi['Boş tablolar'], bos.join(', ') || 'Yok');
  });
  assert.strictEqual(tabloMap(TT).Bilgi.satirlar.filter(function (r) { return r[0] === 'Boş tablolar'; })[0][1], 'Yok');
  assert.ok(/YemekKarti/.test(MS2.Bilgi.satirlar.filter(function (r) { return r[0] === 'Boş tablolar'; })[0][1]));
});

test('Sözlük her tablonun her sütununu, türüyle birlikte tanımlar', function () {
  var sz = {}; M.Sozluk.satirlar.forEach(function (r) { sz[r[0] + '|' + r[1]] = r[2]; });
  TT.slice(0, 10).forEach(function (t) {
    assert.ok(sz[t.ad + '|(tablo)'] !== undefined, t.ad + ' tablo açıklaması yok');
    t.sutunlar.forEach(function (k) { assert.ok(sz[t.ad + '|' + k.ad], t.ad + '[' + k.ad + '] Sözlük’te yok'); });
  });
});

test('KVKK: kişisel bilgi seçilmedikçe ad, telefon ve açıklama hiçbir tabloda yok', function () {
  var adlar = new Set(TAM.st.donors.map(function (d) { return d.ad; })), tel = new Set(TAM.st.donors.map(function (d) { return d.tel; }));
  TT.slice(0, 9).forEach(function (t) {
    t.sutunlar.forEach(function (k) { assert.ok(KISISEL.indexOf(k.ad) < 0, t.ad + '[' + k.ad + '] kişisel sütun'); });
    t.satirlar.forEach(function (r) { r.forEach(function (v) {
      assert.ok(!adlar.has(v) && !tel.has(v) && !/UYDURMA (AÇIKLAMA|NOT)/.test(String(v)), t.ad + ': kişisel değer yazılmış');
    }); });
  });
  var acik = tabloMap(PB.tablolar(TAM.c, { adlar: true }));
  assert.ok(acik.Donorler.sutunlar.some(function (k) { return k.ad === 'Ad Soyad'; }), 'seçilince ad soyad eklenir');
});

test('Excel dosyası: dolu tablo tam aralık, boş tablo Excel’in “ekleme satırı” (insertRow) olarak; veri satırı yok', function () {
  [[TT, PB.dosyalar(TT)], [TS, PB.dosyalar(TS)]].forEach(function (p) {
    var dosya = {}; p[1].forEach(function (f) { dosya[f.name] = f.data; });
    p[0].forEach(function (t, i) {
      var xml = dosya['xl/tables/table' + (i + 1) + '.xml'], sh = dosya['xl/worksheets/sheet' + (i + 1) + '.xml'];
      assert.ok(xml && sh, t.ad + ' dosyası yok');
      var ref = /ref="A1:[A-Z]+(\d+)"/.exec(xml)[1];
      if (t.satirlar.length) {
        assert.strictEqual(+ref, t.satirlar.length + 1, t.ad + ' aralığı');
        assert.ok(!/insertRow=/.test(xml), t.ad + ': dolu tabloda insertRow olmamalı');
      } else {
        assert.strictEqual(+ref, 2, t.ad + ' boş tablo aralığı');
        assert.ok(/ insertRow="1"/.test(xml), t.ad + ': boş tablo ekleme satırı olarak işaretlenmeli');
        assert.ok(!/<row r="2"/.test(sh), t.ad + ': boş tabloda veri satırı yazılmış');
      }
      assert.ok(new RegExp('displayName="' + t.ad + '"').test(xml), t.ad + ' tablo adı');
    });
  });
});

test('dosya açılıyor: zip okunur, 11 sayfa ve 11 tablo; açılan dosyada boş tablo işareti duruyor', function () {
  return PB.olustur(SEYREK.c, {}).then(function (u8) {
    assert.ok(u8.length > 5000, 'dosya çok küçük');
    var z = X.readZip(u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength)), adlar = z.names;
    assert.strictEqual(adlar.filter(function (n) { return /^xl\/worksheets\/sheet\d+\.xml$/.test(n); }).length, 11);
    assert.strictEqual(adlar.filter(function (n) { return /^xl\/tables\/table\d+\.xml$/.test(n); }).length, 11);
    // açılan dosyada da boş YemekKarti tablosu (4.) ekleme satırı, dolu Donorler (1.) tam aralık
    return Promise.all([z.text('xl/tables/table4.xml'), z.text('xl/tables/table1.xml')]).then(function (t) {
      assert.ok(/displayName="YemekKarti"/.test(t[0]) && / insertRow="1"/.test(t[0]), 'YemekKarti boş tablo işareti');
      assert.ok(/displayName="Donorler"/.test(t[1]) && !/insertRow/.test(t[1]) && new RegExp('ref="A1:[A-Z]+' + (SEYREK.D.length + 1) + '"').test(t[1]), 'Donorler aralığı');
    });
  });
});

test('aynı veri aynı dosyayı verir (yalnız oluşturma zamanı değişir)', function () {
  var A = PB.tablolar(TAM.c, {}), B = PB.tablolar(TAM.c, {});
  var temiz = function (T) { return JSON.stringify(T.map(function (t) { return t.ad === 'Bilgi' ? t.satirlar.filter(function (r) { return r[0] !== 'Oluşturma zamanı'; }) : t.satirlar; })); };
  assert.strictEqual(temiz(A), temiz(B));
});

(function calistir(i) {
  if (i >= testler.length) { console.log('Power BI (powerbi.js) testleri: ' + gecen + ' / ' + testler.length + ' geçti'); if (gecen !== testler.length) process.exit(1); return; }
  var t = testler[i];
  Promise.resolve().then(t[1]).then(function () { gecen++; console.log('  ✓ ' + t[0]); }, function (e) { console.log('  ✗ ' + t[0] + '\n    ' + ((e && e.message) || e)); })
    .then(function () { calistir(i + 1); });
})(0);
