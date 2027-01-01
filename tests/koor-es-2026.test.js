/* Koordinasyon · 2026 TÜRKİYE EŞLEŞME TABLOSU biçimi (js/koor-tablo.js, js/gm.js, js/koor-es.js).
 * Koordinasyon’un kendi eşleşme tablosu Genel Müdürlük dosyasından farklı başlıklar taşır: Bağışta Bulunulan GVM, Durum, Konfirmasyon Numunesi
 * Alındı / Alınmadı Tarihi, DTL Teslim Tarihi, Vazgeçme / İnaktivasyon Nedenleri, Red Durumu; numune durumu “Beklemede”; başlık 6. satırda, üstünde
 * bölüm başlıkları; Bilgi İşlem sütunlarında T.C. Kimlik No; sağda açılır liste kaynakları ve sayaçlar.
 * Bu test o biçimde UYDURMA bir çalışma kitabı kurar (gerçek kayıt yok) ve beklenen sayıları burada düz sayımla çıkarır.
 * Çalıştırma: node tests/koor-es-2026.test.js
 */
'use strict';
var assert = require('assert');
var path = require('path');
global.window = global;
var W = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'www', 'js');
// kurala uyan uydurma T.C. kimlik no (çalışırken hesaplanır)
function tcKur(n9) { var t = 0, c = 0, i; for (i = 0; i < 9; i++) { if (i % 2) c += +n9[i]; else t += +n9[i]; } var on = ((7 * t - c) % 10 + 10) % 10; return n9 + on + (t + c + on) % 10; }
var TCNO = function (j) { return tcKur('99' + String(1000000 + j * 37).slice(-7)); };
['defaults', 'logic', 'tckn', 'xlsx-io', 'xlsx-tablo', 'harcama', 'eslesme', 'gm', 'koor-tablo', 'koor-es'].forEach(function (f) { require(path.join(W, f + '.js')); });
var DT = global.DT, X = global.XLSXIO, XT = global.XLSXTablo, GM = global.GM, KT = global.KT, KE = global.KE;
var BUGUN = DT.serial(2026, 12, 22);
var ab = function (u8) { return u8.buffer ? u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) : u8; };

/* ---------------- uydurma 2026 tablosu ---------------- */
var GVM = ['Avrupa GVM', 'Batı Akdeniz GVM', 'Batı Anadolu GVM', 'Batı Karadeniz GVM', 'Doğu Akdeniz GVM', 'Doğu Anadolu GVM', 'Doğu Karadeniz GVM', 'Ege GVM', 'Güney Anadolu GVM',
  'Güney Batı Anadolu GVM', 'Güney Doğu GVM', 'Güney Ege GVM', 'Güney Marmara GVM', 'İç Anadolu GVM', 'Kuzey Marmara GVM', 'Orta Akdeniz GVM', 'Orta Anadolu GVM', 'Orta Karadeniz GVM'];
var H = ['Kayıt No', 'Bağışçı Unit No', 'Bağışçının Adı-Soyadı', 'Cinsiyet', 'Bağışta Bulunulan GVM', 'Bağlı KBM / BKM', 'Devir Durumu', 'Devreden KHBM', 'Devir Yapılan KHBM',
  'Kök Hücre Alım Yeri', 'Eşleşme Oranı', 'Hasta Yaş', 'Hasta Türü', 'Talep Tarihi', 'Devir Tarihi', 'Konfirmasyon Numunesi Alındı / Alınmadı Tarihi', 'Konfirmasyon Numunesi Durum',
  'Durum', 'Vazgeçme / İnaktivasyon Nedenleri', 'Notlar', 'Hasta Kodu', 'Red Durumu', 'Geçici Red Süresi (ay)', 'Durum Tarihi', 'DTL Teslim Tarihi', 'Doğum Yılı',
  'Nüfusa Kayıtlı İl', 'Bağışta Bulunulan İl', 'T.C. Kimlik No (Bilgi İşlem)', 'Doğum Tarihi (Bilgi İşlem)', 'Cinsiyet (Bilgi İşlem)', 'Doğum Yeri (Bilgi İşlem)',
  'Öğrenim Durumu (Bilgi İşlem)', 'Meslek (Bilgi İşlem)', 'Toplam Donasyon (Adet)', 'En Son Kan Bağışladığı Tarih', 'Sorumlu Bölge', 'Talep Yılı', 'Numune Alım Süresi (gün)',
  'Bağışçı Yaşı (talep yılı)'];
var NC = H.length;   // 40 sütun (A–AN); sonra 12 boş sütun, sonra liste kaynakları (BA–BK) ve sayaçlar (BM–BN)
var bos = function (n) { var a = []; for (var j = 0; j < n; j++) a.push(''); return a; };
var LISTE = ['Erkek', 'Seçiniz', 'Seçiniz', 'Seçiniz'];
var B = { n: 0, y2026: 0, devir2026: 0, bekN: 0, bekT: 0, sonucYok: 0, nakil: 0, vaz: 0, inak: 0, hazir: 0, kalici: 0, gecici: 0, nsT: 0, nsN: 0, bolge: {} };
var rows = [['', '', '', '', '', '＋  YENİ EŞLEŞME EKLE'], [''], ['', 'EŞLEŞME KAYITLARI  ·  TÜRKİYE'], ['', 'UYDURMA · deneme verisi'],
  bos(20).concat(['TÜRKİYE EK BİLGİLERİ  ·  hasta kodu, red, DTL teslim ve Bilgi İşlem bağışçı kayıtları']).concat(bos(15)).concat(['OTOMATİK HESAPLANAN  ·  elle değiştirmeyin']).concat(bos(15)).concat(['Cinsiyet', 'Bölge (GVM)', 'Bağlı KBM / BKM', 'Devir Durumu']),
  H.concat(bos(12)).concat(LISTE).concat(['', 'Sayaç: numune bekleyen', 'Sayaç: sonucu girilmemiş'])];
var N = 360, i;
for (i = 0; i < N; i++) {
  var bi = i % 18, talep = DT.serial(2024, 3, 1) + Math.floor(i * 1000 / N), yil = DT.year(talep), m = i % 12;
  var nd = m < 7 ? 'Alındı' : m === 7 && talep > BUGUN - 90 ? 'Beklemede' : 'Alınmadı';
  var ntar = nd === 'Alındı' ? talep + 2 + (i % 8) : nd === 'Alınmadı' ? talep + 10 : '', dtl = nd === 'Alındı' && i % 5 ? ntar + 3 : '';
  var durum = '', neden = '', red = '', devir = i % 7 === 3;
  if (dtl !== '') durum = ['Nakil', 'Rezerve', 'Serbest', '', ''][i % 5];
  else if (nd === 'Alınmadı') { durum = ['Sistem İnaktivasyonu', 'Bağışçı Vazgeçti', 'Bağışçı Kaynaklı İptal'][i % 3]; neden = durum === 'Sistem İnaktivasyonu' ? 'Tıbbi Red' : 'Aile Baskısı'; red = durum === 'Sistem İnaktivasyonu' ? (i % 2 ? 'Kalıcı Red' : 'Geçici Red') : ''; }
  // her 10. kayıt bir öncekinin bağışçısının ikinci eşleşmesi (aynı Unit No ve ad); her 12. kayıtta 5. olan, bir önceki kaydın hastası (aynı hasta kodu)
  var bd = i % 10 === 9 ? i - 1 : i, hd = i % 12 === 5 ? i - 1 : i;
  var r = [i + 1, 'T00' + (800000000 + bd * 7919), 'UYDURMA BAĞIŞÇI ' + bd, i % 3 ? 'Erkek' : 'Kadın', GVM[bi], 'UYDURMA BKM', devir ? 'Devir' : 'Devir Yok', devir ? GVM[bi] : '', devir ? GVM[(bi + 4) % 18] : '',
    '', '', '', ['TC Vatandaşı', 'Yurt Dışı', 'TC Vatandaşı', 'Sağlık Turizmi'][i % 4], talep, devir ? talep + 1 : '', ntar, nd, durum, neden, 'UYDURMA NOT ' + i, 'UYD-HK-' + hd, red, red === 'Geçici Red' ? 6 : '',
    durum ? talep + 25 : '', dtl, 1980 + (i % 25), 'UYDURMA İL', 'UYDURMA İL', TCNO(bd), DT.serial(1980 + (i % 25), 1, 1), i % 3 ? 'Erkek' : 'Kadın', 'UYDURMA YER',
    'Lise', 'UYDURMA MESLEK', 3, '', devir ? GVM[(bi + 4) % 18] : GVM[bi], yil, nd === 'Alındı' ? ntar - talep : '', yil - (1980 + (i % 25))];
  assert.strictEqual(r.length, NC);
  rows.push(r.concat(bos(12)).concat([i < 3 ? LISTE[i] || '' : '', i < 18 ? GVM[i] : '', i < 5 ? 'UYDURMA BKM ' + i : '', i < 2 ? ['Devir', 'Devir Yok'][i] : '', '', 0, 0]));
  var sorB = GVM[devir ? (bi + 4) % 18 : bi];   // eşleşmenin bölgesi = yürüten (sorumlu) bölge; tablonun “Sorumlu Bölge” sütunuyla aynı (1.0.109)
  B.n++; B.bolge[sorB] = (B.bolge[sorB] || 0) + 1;
  B.donor = B.donor || {}; B.hasta = B.hasta || {}; (B.donor[bd] = B.donor[bd] || []).push(i); (B.hasta[hd] = B.hasta[hd] || []).push(i);
  if (yil === 2026) { B.y2026++; if (devir) B.devir2026++; }
  if (nd === 'Alındı') { B.nsT += ntar - talep; B.nsN++; }
  if (durum === 'Nakil') B.nakil++; else if (durum === 'Rezerve' || durum === 'Serbest') B.hazir++;
  else if (durum === 'Bağışçı Vazgeçti' || durum === 'Bağışçı Kaynaklı İptal') B.vaz++; else if (durum === 'Sistem İnaktivasyonu') B.inak++;
  if (red === 'Kalıcı Red') B.kalici++; else if (red === 'Geçici Red') B.gecici++;
  if (!durum) { if (dtl !== '') B.sonucYok++; else if (nd === 'Alındı') B.bekT++; else if (nd === 'Beklemede') B.bekN++; }
}
// boş şablon satırları (yalnız hesaplanan sütunlar ve sayaçlar dolu): kayıt sayılmaz
for (i = 0; i < 4; i++) rows.push(bos(36).concat(['', '', '', '']).concat(bos(12)).concat(['', '', '', '', '', 0, 0]));
var KITAP = ab(X.buildXlsx([{ name: 'ANA SAYFA', cols: [14, 14], rows: [['Kök Hücre Eşleşme Takip']] }, { name: 'ANA TABLO', cols: rows[5].map(function () { return 14; }), rows: rows },
  { name: 'Eşleşmesiz Bağışçılar', cols: [14, 14], rows: [['ISBT (Unit No)', 'T.C. Kimlik No'], ['T00999', '99000000000']] }]));
if (process.env.DT_ORNEK_YAZ) require('fs').writeFileSync(process.env.DT_ORNEK_YAZ, Buffer.from(KITAP));   // ekran görüntüleri için uydurma dosya

/* ---------------- testler ---------------- */
var testler = [], gecen = 0, T, WB;
function test(ad, fn) { testler.push([ad, fn]); }

test('dosya Koordinasyon eşleşme tablosu olarak tanınır; başlık 6. satırda; sağdaki liste kaynakları kayıt sütunu sayılmaz', function () {
  return X.openWorkbook(KITAP).then(function (wb) {
    WB = wb;
    assert.strictEqual(GM.tani(wb.sheetNames), 'es');
    return KT.oku(wb, 'es', { dosya: 'TÜRKİYE_EŞLEŞME_TABLOSU.xlsx' });
  }).then(function (t) {
    T = t;
    assert.strictEqual(T.bas, 6); assert.strictEqual(T.n, B.n, 'kayıt sayısı (boş şablon satırları sayılmaz)'); assert.strictEqual(T.nc, NC, 'tablo AN sütununda biter');
    var beklenen = { unit: 'Bağışçı Unit No', ad: 'Bağışçının Adı-Soyadı', bolge: 'Bağışta Bulunulan GVM', durum: 'Durum', ndurum: 'Konfirmasyon Numunesi Durum', nalim: 'Konfirmasyon Numunesi Alındı / Alınmadı Tarihi',
      nteslim: 'DTL Teslim Tarihi', neden: 'Vazgeçme / İnaktivasyon Nedenleri', red: 'Red Durumu', dtarih: 'Durum Tarihi', il: 'Bağışta Bulunulan İl', hasta: 'Hasta Kodu', talep: 'Talep Tarihi' };
    Object.keys(beklenen).forEach(function (a) { assert.strictEqual(T.H[KT.C(T, a)], beklenen[a], a + ' alanı'); });
    assert.strictEqual(T.tip[KT.C(T, 'talep')], 'tarih'); assert.strictEqual(T.tip[KT.C(T, 'nteslim')], 'tarih');
  });
});

test('T.C. Kimlik No tablonun sütununa girmez, satırın yanında durur; Türkiye verisine T.C. no, ad soyad, hasta kodu, not girmez', function () {
  var c = T.H.indexOf('T.C. Kimlik No (Bilgi İşlem)');
  assert.ok(c >= 0 && KT.gizliMi(T, c), 'kimlik sütunu gizli');
  assert.ok(T.k[c].every(function (k) { return k === -1; }) && T.d[c].length === 0, 'kimlik değeri okunmuş');
  var j = JSON.stringify(KT.disa(T));
  assert.ok(j.indexOf('99000000000') < 0, 'öbür sayfanın kimlik numarası saklanan tabloda');
  assert.strictEqual(T.tcC, c); assert.strictEqual(T.tc.length, T.n); assert.ok(T.tc.every(function (t, i) { return t === TCNO(i % 10 === 9 ? i - 1 : i) && KT.tcAl(T, i) === t; }), 'her kaydın T.C. no’su kendi satırında');
  assert.deepStrictEqual(KT.disa(T).tc, T.tc); T.d.forEach(function (D, cc) { D.forEach(function (v) { assert.ok(!/^99\d{9}$/.test(String(v)), T.H[cc] + ' sütununda kimlik numarası'); }); });
  // arama: T.C. no yazılınca o kişinin kayıtları (9. ve 10. kayıt aynı bağışçı)
  assert.deepStrictEqual(KT.liste(T, { ara: TCNO(8) }, BUGUN).sort(function (a, b) { return a - b; }), [8, 9]); assert.deepStrictEqual(KT.liste(T, { ara: '99000000000' }, BUGUN), []);
  return KT.gmVeri(T, WB, null).then(function (E) {
    var g = JSON.stringify(GM.disa({ es: E, mih: null, mali: null }));
    assert.ok(g.indexOf('UYDURMA BAĞIŞÇI') < 0 && g.indexOf('UYD-HK-') < 0 && g.indexOf('UYDURMA NOT') < 0 && !/99\d{9}/.test(g), 'kişisel bilgi Türkiye verisinde');
  });
});

test('Türkiye istatistikleri: bu yıl talep, devir, numune süresi, bekleyen, son durumlar, red', function () {
  return KT.gmVeri(T, WB, null).then(function (E) {
    assert.strictEqual(E.n, B.n); assert.deepStrictEqual(E.uyari, [], 'tanınmayan bölge yok');
    var depo = GM.bos(); depo.es = E;
    var t = GM.model(depo, DT.serial(2026, 1, 1), DT.serial(2026, 12, 31), BUGUN).es.T;
    assert.strictEqual(t.talep, B.y2026); assert.strictEqual(t.devirGiden, B.devir2026);
    var h = GM.model(depo, DT.serial(2015, 1, 1), DT.serial(2026, 12, 31), BUGUN).es.T;
    assert.strictEqual(h.talep, B.n); assert.strictEqual(h.bekN, B.bekN, '“Beklemede” numune bekleyen sayılır'); assert.ok(B.bekN > 0);
    assert.strictEqual(h.bekT, B.bekT); assert.strictEqual(h.sonucYok, B.sonucYok); assert.strictEqual(h.nakil, B.nakil);
    assert.strictEqual(h.vazTop, B.vaz); assert.strictEqual(h.inakTop, B.inak); assert.strictEqual(h.rezerve + h.serbest, B.hazir);
    assert.strictEqual(h.kalici, B.kalici); assert.strictEqual(h.gecici, B.gecici);
    assert.ok(Math.abs(h.nSure - B.nsT / B.nsN) < 1e-9, 'ortalama numune alım süresi');
    var MB = GM.model(depo, DT.serial(2015, 1, 1), DT.serial(2026, 12, 31), BUGUN).es.B;
    GVM.forEach(function (ad) { var k = GM.bolgeIdx(ad); assert.ok(k >= 0 && k < 18, ad + ' tanınmadı'); assert.strictEqual(MB[k].talep, B.bolge[ad], ad); });
  });
});

test('çalışma masası: bekleyenler, devam etmeyenler ve kayıt kartı bölümleri', function () {
  var m = KE.tara(T, BUGUN), say = {};
  KE.ASAMA.forEach(function (a, k) { say[a.k] = m.say[k]; });
  assert.strictEqual(say.numune, B.bekN); assert.strictEqual(say.teslim, B.bekT); assert.strictEqual(say.dtl, B.sonucYok);
  assert.strictEqual(say.nakil, B.nakil); assert.strictEqual(say.vaz, B.vaz); assert.strictEqual(say.inak, B.inak);
  var tk = {}; KT.takip(T, BUGUN, null).forEach(function (g) { tk[g.k] = g.L.length; });
  assert.deepStrictEqual(tk, { bekN: B.bekN, bekT: B.bekT, sonucYok: B.sonucYok });
  var BL = KT.alanlar(T).map(function (b) { return b.ad; });
  assert.deepStrictEqual(BL, ['Bağışçı', 'Devir', 'Hasta ve talep', 'Konfirmasyon numunesi', 'Durum', 'Türkiye ek bilgileri', 'Bilgi İşlem bağışçı kayıtları', 'Excel’in hesapladıkları']);
  assert.strictEqual(KT.alanlar(T).reduce(function (x, b) { return x + b.alan.length; }, 0), NC, 'her sütun bir kez');
  assert.strictEqual(KT.liste(T, { ara: 'bağışçı' }, BUGUN).length, B.n, 'ad soyadla arama (“bağışçı” yalnız ad soyadda geçer)');
  var bek = KT.liste(T, { kat: 'acik' }, BUGUN).filter(function (x) { return KT.bekliyorMu(KT.alan(T, x, 'ndurum')); });
  assert.strictEqual(bek.length, B.bekN);
  assert.strictEqual(KT.ozet(T, bek[0], BUGUN).rozet[0][1], 'p-sk', 'Beklemede rozeti');
});

test('Donör Kartı ve Hasta Kartı: bağışçının bütün eşleşmeleri, hastanın bağışçıları, kart listeleri ve ad soyadla arama', function () {
  var cokD = Object.keys(B.donor).filter(function (k) { return B.donor[k].length > 1; }), cokH = Object.keys(B.hasta).filter(function (k) { return B.hasta[k].length > 1; });
  assert.ok(cokD.length > 10 && cokH.length > 10);
  assert.strictEqual(KE.bagisciSay(T, BUGUN), Object.keys(B.donor).length); assert.strictEqual(KE.hastaSay(T, BUGUN), Object.keys(B.hasta).length);
  var d0 = +cokD[3], Bg = KE.bagisci(T, B.donor[d0][0], BUGUN);
  assert.strictEqual(Bg.kayit.length, 2); assert.strictEqual(Bg.ad, 'UYDURMA BAĞIŞÇI ' + d0); assert.deepStrictEqual(Bg.adlar, ['UYDURMA BAĞIŞÇI ' + d0]);
  assert.ok(Bg.kayit[0].talep >= Bg.kayit[1].talep, 'yeni talep üstte');
  var bil = {}; KE.bagisciBilgi(T, Bg).forEach(function (x) { bil[x[0]] = x[1]; });
  assert.strictEqual(bil['Ad soyad'], 'UYDURMA BAĞIŞÇI ' + d0); assert.strictEqual(bil['Bağışçı Unit No'], 'T00' + (800000000 + d0 * 7919));
  assert.strictEqual(bil['Meslek'], 'UYDURMA MESLEK'); assert.ok(/^19\d\d$/.test(bil['Doğum Yılı']), 'doğum yılı binlik ayırıcısız'); assert.ok(bil['Doğum Tarihi'] && /^\d{2}\.\d{2}\.\d{4}$/.test(bil['Doğum Tarihi']), 'doğum tarihi (Bilgi İşlem) gün.ay.yıl');
  assert.ok(!Object.keys(bil).some(function (k) { return /kimlik/i.test(k); }), 'kimlik numarası kartta');
  var h0 = +cokH[2], P = KE.hasta(T, KE.anahtar('UYD-HK-' + h0), BUGUN);
  assert.strictEqual(P.hk, 'UYD-HK-' + h0); assert.strictEqual(P.kayit.length, B.hasta[h0].length);
  assert.strictEqual(P.bagiscilar.length, B.hasta[h0].map(function (i) { return i % 10 === 9 ? i - 1 : i; }).filter(function (v, j, A) { return A.indexOf(v) === j; }).length);
  assert.strictEqual(KE.hasta(T, 'yokboylebirhasta', BUGUN), null);
  var LD = KE.kartListe(T, BUGUN, 'donor', {}), LH = KE.kartListe(T, BUGUN, 'hasta', {});
  assert.strictEqual(LD.L.length, Object.keys(B.donor).length); assert.strictEqual(LD.say.cok, cokD.length); assert.strictEqual(LH.say.cok, cokH.filter(function (k) {
    return B.hasta[k].map(function (i) { return i % 10 === 9 ? i - 1 : i; }).filter(function (v, j, A) { return A.indexOf(v) === j; }).length > 1; }).length);
  assert.strictEqual(KE.kartListe(T, BUGUN, 'donor', { ara: 'uydurma bağışçı ' + d0 + ' ' }).L.filter(function (o) { return o.ad[0] === 'UYDURMA BAĞIŞÇI ' + d0; }).length, 1, 'ad soyadla arama');
  assert.strictEqual(KE.kartListe(T, BUGUN, 'hasta', { ara: 'uyd-hk-' + h0 }).L[0].hk[0], 'UYD-HK-' + h0, 'hasta koduyla arama');
  var A = KE.ara(T, 'Bağışçı ' + d0, BUGUN, 40);
  assert.ok(A.L.some(function (x) { return x.ad === 'UYDURMA BAĞIŞÇI ' + d0 && x.n === 2; }), 'sorgu ad soyadla bulur');
  assert.strictEqual(KT.ozet(T, B.donor[d0][0], BUGUN).ad, 'UYDURMA BAĞIŞÇI ' + d0, 'kayıt listesinde ad soyad');
  // paylaşılan durum metnine ad soyad ve hasta kodu girmez
  var m = KE.durumMetni(T, B.donor[d0][0], BUGUN, []);
  assert.ok(m.indexOf('UYDURMA BAĞIŞÇI') < 0 && m.indexOf('UYD-HK-') < 0, 'durum metninde kişisel bilgi');
});

test('kayıt düzenleme ve yeni kayıt Excel’e yazılır; yalnız o hücreler değişir, kimlik sütunu korunur', function () {
  var C = function (a) { return KT.C(T, a); }, i0 = -1, k;
  for (k = 0; k < T.n && i0 < 0; k++) if (KT.alan(T, k, 'durum') == null && KT.alan(T, k, 'nteslim') != null) i0 = k;
  var V = {}; V[C('durum')] = 'Nakil'; V[C('dtarih')] = BUGUN; V[C('not')] = 'UYDURMA DÜZELTME';
  assert.deepStrictEqual(KT.denetle(T, i0, V, BUGUN).hata, []);
  KT.kaydet(T, i0, V);
  var Y = {}; Y[C('unit')] = 'T00UYDURMAYENI'; Y[C('bolge')] = 'Ege GVM'; Y[C('talep')] = BUGUN; Y[C('ndurum')] = 'Beklemede'; Y[C('devir')] = 'Devir Yok';
  assert.deepStrictEqual(KT.denetle(T, -1, Y, BUGUN).hata, []);
  KT.kaydet(T, -1, Y);
  assert.strictEqual(KT.durum(T, T.n - 1, BUGUN)[0], 'Numune Bekleniyor');
  return XT.tabloYaz(KITAP, KT.yazim(T)).then(function (R) {
    assert.strictEqual(R.eklenen, 1); assert.strictEqual(R.degisen, 3 + 6, 'üç değişen hücre + yeni kayıtta beş alan ve Kayıt No'); assert.strictEqual(R.formulAtlandi, 0);
    return X.openWorkbook(ab(R.bytes)).then(function (wb) {
      return KT.oku(wb, 'es', {}).then(function (T3) {
        assert.strictEqual(T3.n, B.n + 1);
        for (var i = 0; i < T3.n; i++) for (var c = 0; c < T3.nc; c++) assert.strictEqual(KT.al(T3, i, c), KT.al(T, i, c), 'satır ' + i + ' sütun ' + T3.H[c]);
        // kimlik sütunu Excel’de olduğu gibi duruyor (uygulama okumaz ama dosyadan silmez)
        var kc = H.indexOf('T.C. Kimlik No (Bilgi İşlem)') + 1, say = 0;
        return wb.eachRow('ANA TABLO', { minRow: 7, maxCol: NC }, function (r, hc) { if (/^99\d{9}$/.test(String(hc[kc] || ''))) say++; }).then(function () { assert.strictEqual(say, B.n, 'kimlik numaraları dosyada korunur'); });
      });
    });
  });
});

test('Genel Müdürlük biçimi bozulmadı: eski başlıklar önce denenir', function () {
  var O = require('./gm-ornek.js')(DT, X, DT.serial(2026, 12, 17));
  return X.openWorkbook(O.es).then(function (wb) { return KT.oku(wb, 'es', {}); }).then(function (G) {
    assert.strictEqual(G.n, O.b.es.n);
    assert.strictEqual(G.H[KT.C(G, 'durum')], 'Durum Nedenleri'); assert.strictEqual(G.H[KT.C(G, 'bolge')], 'Bağışta Bulunulan KHBM');
    assert.deepStrictEqual(KT.alanlar(G).map(function (b) { return b.ad; }).slice(0, 2), ['Bağışçı', 'Devir']);
  });
});

(function calis(k) {
  if (k >= testler.length) { console.log('2026 Türkiye eşleşme tablosu testleri: ' + gecen + ' / ' + testler.length + ' geçti'); process.exit(gecen === testler.length ? 0 : 1); return; }
  var t = testler[k];
  Promise.resolve().then(t[1]).then(function () { gecen++; console.log('  ✓ ' + t[0]); }, function (e) { console.log('  ✗ ' + t[0] + '\n    ' + (e && e.stack || e)); }).then(function () { calis(k + 1); });
})(0);
