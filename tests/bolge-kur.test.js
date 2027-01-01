/* Bölge kurulumu (js/bolge-kur.js) testleri: Türkiye tablolarından bölge verisi, bölge paketi, önizleme ve yalnız eksikleri ekleyen yükleme.
 * Yalnız uydurma veri kullanılır (tests/tr-ornek.js: birbirine bağlı üç Türkiye tablosu; tests/gm-ornek.js: Genel Müdürlük biçimi).
 * Çalıştırma: node tests/bolge-kur.test.js
 */
'use strict';
var assert = require('assert');
var path = require('path');
global.window = global;
var W = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'www', 'js');
['defaults', 'logic', 'toplama', 'tckn', 'xlsx-io', 'xlsx-tablo', 'harcama', 'eslesme', 'denetim', 'ice-aktar', 'gm', 'koor-tablo', 'koor-es', 'koor-mih', 'koor-mali', 'bolge-kur'].forEach(function (f) { require(path.join(W, f + '.js')); });
var DT = global.DT, X = global.XLSXIO, GM = global.GM, KT = global.KT, ES = global.ES, HR = global.HR, IA = global.IA, BK = global.BK, TK = global.TK;
var BUGUN = DT.serial(2026, 12, 22), O = require('./tr-ornek.js')(DT, X, BUGUN), B = O.b, VARS = global.DT_DEFAULT_LISTS;
var EGE = 1, OA = 16;   // sınanan bölge: Batı Akdeniz (uydurma tabloda kaydı bol); DT.MERKEZLER sırası. Değişkenin adı tarihseldir.
var M0 = DT.merkezVarsayilan(DT.MERKEZLER[EGE][2]), KOD = M0.kod, GVM0 = M0.gvm, PN = 'UYDURMA PERSONEL ' + (EGE + 1) + '-';
var sayac = 0, uid = function () { return 'k' + (++sayac); };
var tab = {}, testler = [], gecen = 0;
function test(ad, fn) { testler.push([ad, fn]); }
var oku = function (tur) { return X.openWorkbook(O[tur]).then(function (wb) { return KT.oku(wb, tur, { dosya: 'UYDURMA_' + tur + '.xlsx', zaman: 1 }); }); };
var paket = function (b) { return JSON.parse(BK.metin(BK.kur(tab, b, { today: BUGUN, uid: uid, surum: 'test', zaman: '2026-12-22T10:00:00.000Z' }))); };

test('üç Türkiye tablosu okunur; 18 bölgenin sayıları düz sayımla aynı', function () {
  return Promise.all(['es', 'mih', 'mali'].map(oku)).then(function (R) {
    tab = { es: R[0], mih: R[1], mali: R[2] };
    assert.strictEqual(tab.es.n, B.es); assert.strictEqual(tab.mih.n, B.mih); assert.strictEqual(tab.mali.n, B.mali);
    var S = BK.sayim(tab);
    assert.strictEqual(S.length, 18);
    S.forEach(function (s, i) {
      var b = B.bolge[i];
      assert.strictEqual(s.kod, DT.MERKEZLER[i][2]);
      assert.deepStrictEqual([s.es, s.gelen, s.giden, s.surec, s.gider, s.personel], [b.es, b.gelen, b.giden, b.surec, b.gider, b.personel], DT.MERKEZLER[i][0]);
    });
    assert.strictEqual(S.reduce(function (a, s) { return a + s.surec; }, 0), B.mih, 'her iş emri bir bölgede');
  });
});

test('eşleşme: bölgenin tablosu bölgenin gözünden (gelen = Devreden GVM, verilen = Devir Yapılan GVM, numune “Devir”)', function () {
  var b = B.bolge[EGE], R = BK.esKayitlar(tab.es, EGE, { kbm: DT.merkezVarsayilan(KOD).kbm, uid: uid }), K = R.kayitlar;
  assert.strictEqual(K.length, b.es); assert.deepStrictEqual([R.say.kendi, R.say.gelen, R.say.giden], [b.kendi, b.gelen, b.giden]);
  var gelen = K.filter(function (r) { return r.devir === 'Devreden GVM'; }), giden = K.filter(function (r) { return r.devir === 'Devir Yapılan GVM'; });
  assert.strictEqual(gelen.length, b.gelen); assert.strictEqual(giden.length, b.giden); assert.ok(b.gelen > 0 && b.giden > 0);
  gelen.forEach(function (r) { assert.ok(r.gvm !== GVM0 && r.devreden === r.gvm && r.devirYapilan === '' && r.kbm === '' && r.tr && r.tr.kbm, 'gelen kayıt: kaynağı devreden bölge, bağlı merkez bölgede seçilir'); });
  giden.forEach(function (r) {
    assert.ok(r.gvm === GVM0 && r.devirYapilan && r.devirYapilan !== GVM0 && r.devreden === '', 'verilen kayıt');
    assert.ok(r.nDurum === 'Devir' && r.numune == null && r.durum === '' && r.dtlT == null && r.surec === '', 'verilen kaydın sonucu bu bölgenin değil');
  });
  assert.ok(giden.some(function (r) { return r.tr && (r.tr.sonuc || r.tr.nDurum); }), 'Türkiye’deki sonuç ek bilgide durur');
  // alanlar: tarih gün numarası, listeler bölge uygulamasının yazımıyla, hasta kodu, süreç adımı tarihlerle tutarlı
  var k1 = K.filter(function (r) { return r.devir === 'Devir Yok' && r.dtlT != null; })[0];
  assert.ok(k1 && typeof k1.talep === 'number' && k1.surec === 'DTL Teslim Edildi' && k1.nDurum === 'Alındı' && /^UY\d{5}P$/.test(k1.hasta) && /^T\d{12}$/.test(k1.unit) && /^UYDURMA BAĞIŞÇI/.test(k1.ad));
  assert.ok(K.every(function (r) { return r.devir !== 'Devir Yok' || DT.merkezVarsayilan(KOD).kbm.indexOf(r.kbm) >= 0; }), 'bağlı merkez bölgenin listesindeki adla');
  var HEPSI = []; for (var q = 0; q < 18; q++) HEPSI = HEPSI.concat(BK.esKayitlar(tab.es, q, { uid: uid }).kayitlar);
  assert.ok(HEPSI.some(function (r) { return r.nDurum === 'Beklemede' && r.surec === 'Beklemede'; }), 'numune bekleyen');
  assert.ok(HEPSI.some(function (r) { return r.tr && r.tr.red === 'Kalıcı Red'; }) && K.some(function (r) { return r.tr && r.tr.meslek === 'UYDURMA MESLEK' && r.tr.dy > 1900; }), 'Türkiye ek bilgileri');
  // T.C. no ve doğum tarihi kaydın kişi bilgilerine (kb) yazılır; başka hiçbir alana girmez
  K.forEach(function (r) { assert.ok(r.kb && TK.oku(r.kb.tc) && r.kb.dogT === r.tr.dogT, 'kişi bilgisi'); }); assert.ok(!/99\d{9}/.test(JSON.stringify(K.map(function (r) { var c = Object.assign({}, r); delete c.kb; return c; }))), 'kimlik numarası başka alanda');
  assert.strictEqual(R.say.tc, K.length);
  // bölge uygulamasının kendi hesapları bu kayıtlarla çalışır: süreç tutarlı, devir sayıları aynı
  ES.merkezAyarla(DT.merkezVarsayilan(KOD));
  var data = { kayitlar: K, bas: R.bas }, st = ES.stats(data, BUGUN), kn = {};
  ES.kontrol(data, BUGUN).forEach(function (k) { kn[k.k] = k.n; });
  assert.strictEqual(kn.surec, 0, 'süreç adımı numune durumuyla çelişmez'); assert.strictEqual(kn.cins, 0); assert.strictEqual(kn.tur, 0); assert.strictEqual(kn.kbm, b.gelen, 'yalnız gelen devirlerde bağlı merkez seçilecek');
  assert.strictEqual(st.gelenTop.top, b.gelen); assert.strictEqual(st.gidenTop.top, b.giden); assert.strictEqual(st.gelenSecilmemis.top, 0); assert.strictEqual(st.gidenSecilmemis.top, 0);
  assert.strictEqual(st.yillikTop.top, b.kendi - b.giden, 'yıllık eşleşme: bölgenin kendi merkezlerindeki, devretmediği kayıtlar');
  ES.merkezAyarla(DT.merkezVarsayilan('OABKM'));
});

test('eşleşme: Orta Anadolu’da “Ankara BKM” bölgenin yazımıyla “Ankara KBM” olur; tabloda geçen merkezler listeye eklenir', function () {
  assert.strictEqual(BK.kbmListe(tab.es, OA, DT.merkezVarsayilan('OABKM').kbm).length, 6);
  var L = BK.kbmListe(tab.es, EGE, [M0.kbm[0]]);
  assert.ok(L[0] === M0.kbm[0] && L.indexOf(M0.kbm[1]) > 0 && L.length === M0.kbm.length, 'eksik merkezler tablodan gelir: ' + L.join(', '));
  // Türkiye tablosu merkezi “… BKM” yazar, bölgenin listesi “… KBM” (ya da tersi) olabilir: kayıt bölgenin yazımını alır
  var ters = M0.kbm.map(function (x) { return /BKM$/.test(x) ? x.replace(/BKM$/, 'KBM') : x.replace(/KBM$/, 'BKM'); });
  var K = BK.esKayitlar(tab.es, EGE, { kbm: ters, uid: uid }).kayitlar.filter(function (r) { return r.devir !== 'Devreden GVM'; });
  assert.ok(K.length > 10 && K.every(function (r) { return ters.indexOf(r.kbm) >= 0; }), 'bağlı merkez bölgenin yazımıyla');
  var P = paket(OA);
  assert.ok(P.eslesme.kayitlar.filter(function (r) { return r.devir !== 'Devreden GVM'; }).every(function (r) { return DT.OABKM_KBM.indexOf(r.kbm) >= 0; }), 'Orta Anadolu kayıtlarında bağlı merkez bölgenin listesinden');
});

test('mihmandarlık → donör kayıt: tarihler, yöntem, hastane, taşıyan; süreç durumu Açıklama’daki sözcüklerle', function () {
  var b = B.bolge[EGE], R = BK.donorler(tab.mih, EGE, { today: BUGUN, uid: uid }), D = R.donors, S = B.surecler.filter(function (s) { return s.b === EGE; });
  assert.strictEqual(D.length, b.surec); assert.ok(b.surec >= 4);
  var st = DT.newState(VARS); st.donors = D; st.settings.merkez = DT.merkezVarsayilan(KOD);
  DT.merkezAyarla(st.settings.merkez);
  var X2 = DT.derive(st, BUGUN);
  D.forEach(function (d, j) {
    var s = S[j], p = B.kisi[s.kisi], x = X2[j];
    assert.strictEqual(d.ad, p.ad); assert.strictEqual(d.dno, p.unit + '56'); assert.strictEqual(d.hk, p.hk); assert.strictEqual(DT.noAnahtar(d.dno), ES.unitAnahtar(p.unit), 'donör numarası eşleşmedeki Unit No ile aynı kişi');
    assert.strictEqual(d.sk, s.sk); assert.strictEqual(d.top, s.top); assert.ok(d.yontem === 'PERİFERİK' || d.yontem === 'KEMİK İLİĞİ'); assert.ok(/^UYDURMA AFEREZ MERKEZİ/.test(d.hastane));
    assert.strictEqual(!!x.stopped, s.durdu, 'süreç ' + s.sira + ' (k=' + s.k + '): durma ' + d.aciklama);
    if (s.durdu) { assert.strictEqual(DT.durmaDurum(x), s.k === 5 ? 'red' : s.k === 6 ? 'ertele' : 'vazgec'); assert.ok(d.durTarih != null, 'durma tarihi'); } else assert.strictEqual(d.durTarih, null);
    if (s.toplandi) { assert.strictEqual(d.asiManual, s.top - 4, 'G-CSF başlama → aşı başlama'); if (!s.yd) { assert.ok(s.kendiKurye ? d.tasiyan.indexOf(PN) === 0 && !d.bolgePers : !d.tasiyan && d.bolgePers.indexOf('UYDURMA PERSONEL ' + (EGE + 2) + '-') === 0, 'taşıyan: ' + d.tasiyan + ' / ' + d.bolgePers); assert.ok(/UYDURMA NAKİL MERKEZİ \d UYDURMA ŞEHİR \d/.test(d.bolge)); } else assert.ok(/^YURT DIŞI/.test(d.bolge) && x.yd === 1); }
    // durma sözcüğü geçen not Açıklama’ya alınmaz: toplanmış süreci durmuş göstermez
    if (s.notDurma) { assert.ok(d.trNot && d.aciklama.indexOf('ertelenmesini') < 0); } else assert.ok(d.aciklama.indexOf('UYDURMA MİH NOTU ' + s.sira) >= 0);
  });
  assert.strictEqual(R.say.durdu, b.durdu); assert.deepStrictEqual(R.hastane.map(function (h) { return h[0]; }).sort(), Object.keys(b.hastane).sort());
  assert.deepStrictEqual(R.personel.kendi, [PN + '1', PN + '2', PN + '3']);
  assert.strictEqual(R.personel.diger.length, 17); assert.ok(R.personel.diger.every(function (g) { return g.ad.length === 3 && g.bolge !== GM.BOLGE[EGE].ad; }), 'öbür 17 bölgenin personeli bölgesiyle');
  DT.merkezAyarla(DT.merkezVarsayilan('OABKM'));
});

test('mali işler → harcama: bağışçı giderleri türüyle, donörüne bağlı; personel giderleri alınmaz', function () {
  var b = B.bolge[EGE], D = BK.donorler(tab.mih, EGE, { today: BUGUN, uid: uid }).donors, R = BK.harcamalar(tab.mali, EGE, D, { uid: uid }), H = R.harcama;
  assert.strictEqual(H.length, b.gider); assert.strictEqual(R.say.bagli, b.giderBagli); assert.strictEqual(R.say.bagsiz, 1); assert.strictEqual(R.say.diger, 1, 'personel gideri'); assert.ok(b.giderBagli >= 6);
  var byId = {}; D.forEach(function (d) { byId[d.id] = d; });
  H.filter(function (h) { return h.donorId; }).forEach(function (h) { assert.strictEqual(byId[h.donorId].ad, h.ad); });
  var tur = {}; H.forEach(function (h) { tur[h.detay] = (tur[h.detay] || 0) + 1; });
  assert.deepStrictEqual(Object.keys(tur).sort(), ['Konaklama', 'Otobüs bileti', 'Uçak bileti', 'Yemek']);
  var kn = H.filter(function (h) { return h.detay === 'Konaklama'; })[0];
  assert.ok(kn.kategori === 'Konaklama' && kn.gece === 2 && kn.kalem === 'YURTİÇİ GEÇİCİ GÖREV KONAKLAMA GİDERLERİ' && kn.tutar === 4100);
  assert.deepStrictEqual(BK.harcamaTur('TAŞIMA GİDERLERİ', '330--bağışçı otopark'), { ad: 'Otopark', kategori: 'Akaryakıt / Otopark', bilinen: true });
  assert.deepStrictEqual(BK.harcamaTur('YURTİÇİ GEÇİCİ GÖREV ULAŞIM GİDERLERİ', '213--bağışçı yol'), { ad: 'Ulaşım', kategori: 'Ulaşım', bilinen: false });
  assert.strictEqual(BK.harcamaTur('BİLİNMEYEN KALEM', '').kategori, 'Diğer');
  // bölgenin harcama hesabı bu satırlarla çalışır
  var st = DT.newState(VARS); st.donors = D; st.harcama = H;
  var rows = HR.derive(st, DT.derive(st, BUGUN));
  assert.strictEqual(rows.length, H.length);
});

test('bölge paketi: bütünlük özeti, yalnız o bölgenin kişileri ve T.C. no’ları; değişen paket reddedilir', function () {
  var m = BK.metin(BK.kur(tab, EGE, { today: BUGUN, uid: uid, surum: '1.0.107', zaman: '2026-12-22T10:00:00.000Z' })), p = JSON.parse(m), v = BK.dogrula(p);
  assert.ok(v.ok && v.bolge.kod === KOD && v.butunluk.var, JSON.stringify(v));
  assert.deepStrictEqual(p.bolge, { kod: KOD, gvm: GVM0, ad: M0.ad });
  assert.deepStrictEqual([p.ozet.eslesme, p.ozet.donor, p.ozet.harcama, p.ozet.personel], [B.bolge[EGE].es, B.bolge[EGE].surec, B.bolge[EGE].gider, 3]);
  assert.ok(p.merkez.il === M0.il && p.merkez.ilceler.length === M0.ilceler.length && M0.ilceler.length > 5 && p.merkez.kbm.indexOf(M0.kbm[0]) === 0);
  var tcP = {}; p.eslesme.kayitlar.forEach(function (r) { tcP[r.kb.tc] = 1; }); (m.match(/"99\d{9}"/g) || []).forEach(function (t) { assert.ok(tcP[t.slice(1, -1)], 'başka kişinin kimlik numarası pakette'); });
  assert.ok(!/99\d{9}/.test(JSON.stringify([p.donors, p.harcama, p.listeler, p.ozet]).replace(/"id":"[^"]+"/g, '')), 'kimlik numarası yalnız eşleşme kaydının kişi bilgilerinde');
  // başka bölgenin bağışçısı pakette yok (yalnız bu bölgenin ve bu bölgeye devredilenlerin adı geçer)
  var adlar = {}; p.eslesme.kayitlar.forEach(function (r) { adlar[r.ad] = 1; }); p.donors.forEach(function (d) { adlar[d.ad] = 1; });
  B.kisi.forEach(function (k, j) { var ege = j % 18 === EGE || k.bolge === EGE; assert.strictEqual(!!adlar[k.ad], ege, k.ad); });
  // içerik değişirse (bir kayıt silinir ya da bir ad değişir) paket reddedilir
  var p2 = JSON.parse(m); p2.eslesme.kayitlar.pop();
  assert.strictEqual(BK.dogrula(p2).ok, false);
  var p3 = JSON.parse(m); p3.donors[0].ad = 'BAŞKA AD';
  assert.ok(!BK.dogrula(p3).ok && /değişmiş/.test(BK.dogrula(p3).hata));
  var p4 = JSON.parse(m); delete p4._butunluk;
  assert.ok(!BK.dogrula(p4).ok && /özeti yok/.test(BK.dogrula(p4).hata));
  assert.strictEqual(BK.dogrula({ tur: 'baska' }).ok, false); assert.strictEqual(BK.dogrula(null).ok, false);
  assert.strictEqual(BK.dosyaAdi('EBKM', BUGUN), 'DonorTakip_Kurulum_EBKM_2026-12-22.json');
  // eski sürüm (1.0.102–1.0.106) paketi “Yedekten yükle” ile seçerse yedek sanıp verinin yerine koymaz: yedek denetimi reddeder
  var eski = IA.dogrula(JSON.parse(m));
  assert.ok(eski.var && !eski.ok && /1\.0\.107 ve sonrası/.test(eski.hatalar.join(' ')), JSON.stringify(eski.hatalar));
  // yedek şemasına çevrilip yedek gibi yutturulamaz: şema adı değişen paket kurulum paketi olarak da reddedilir
  var p5 = JSON.parse(m); p5._butunluk.sema = IA.SEMA;
  assert.ok(!BK.dogrula(p5).ok && /tanınmadı/.test(BK.dogrula(p5).hata));
  assert.ok(B.bolge[EGE].surec >= 8 && B.bolge[EGE].gelen >= 3 && B.bolge[EGE].giden >= 3, 'sınanan bölgede yeterli uydurma kayıt');
});

test('yeni bölge: paket yüklenince uygulama hazır (merkez, listeler, kayıtlar); ikinci yükleme hiçbir şey eklemez', function () {
  var p = paket(EGE), bos = DT.newState(VARS), P = BK.plan(bos, null, p);
  assert.ok(P.ok && P.merkez === 'yok');
  assert.deepStrictEqual([P.es.yeni, P.es.var, P.donor.yeni, P.harcama.yeni, P.personel, P.hastane], [B.bolge[EGE].es, 0, B.bolge[EGE].surec, B.bolge[EGE].gider, 3, Object.keys(B.bolge[EGE].hastane).length]);
  var once = JSON.stringify(bos), R = BK.uygula(bos, null, p, { varsayilan: VARS, uid: uid }), s = R.state;
  assert.strictEqual(JSON.stringify(bos), once, 'girdi değişmez');
  assert.strictEqual(s.settings.merkez.kod, KOD); assert.strictEqual(s.settings.kurulum.kod, KOD);
  assert.deepStrictEqual(s.lists.personel, [PN + '1', PN + '2', PN + '3']);
  assert.strictEqual(s.lists.bolgePersonel.length, 17);
  assert.ok(s.lists.hastane.every(function (h) { return h.ad.indexOf('UYDURMA AFEREZ MERKEZİ ' + (EGE + 1)) === 0; }) && s.lists.hastane.length === P.hastane, 'Ankara hastaneleri yeni bölgede kalmaz');
  assert.deepStrictEqual([s.lists.asiCift, s.lists.yatis, s.lists.prog.Sabit1], [[], [], KOD]);
  assert.deepStrictEqual([R.es.kayitlar.length, s.donors.length, s.harcama.length], [B.bolge[EGE].es, B.bolge[EGE].surec, B.bolge[EGE].gider]);
  var kim = {}; s.donors.forEach(function (d) { kim[d.id] = 1; });
  assert.strictEqual(s.harcama.filter(function (h) { return h.donorId; }).length, B.bolge[EGE].giderBagli); assert.ok(s.harcama.every(function (h) { return !h.donorId || kim[h.donorId]; }), 'harcama var olan donöre bağlı');
  // bölge uygulamasının hesapları yüklü veriyle çalışır; nakil merkezinin şehri tanınır
  DT.merkezAyarla(s.settings.merkez);
  var D = DT.derive(s, BUGUN);
  assert.ok(D.filter(function (x) { return x.sehir && /^Uydurma Şehir/.test(x.sehir); }).length > 0, 'nakil merkezi → şehir');
  assert.strictEqual(DT.MERKEZ.kod, KOD);
  var P2 = BK.plan(s, R.es, p);
  assert.strictEqual(P2.merkez, 'ayni'); assert.strictEqual(P2.degisiklik, 0, JSON.stringify(P2));
  var R2 = BK.uygula(s, R.es, p, { varsayilan: VARS, uid: uid });
  assert.deepStrictEqual([R2.es.kayitlar.length, R2.state.donors.length, R2.state.harcama.length, R2.state.lists.personel.length], [R.es.kayitlar.length, s.donors.length, s.harcama.length, 3], 'yinelenen kayıt yok');
  var G = BK.durum(p, VARS, { uid: uid });
  assert.deepStrictEqual([G.state.donors.length, G.es.kayitlar.length, G.state.settings.merkez.kod], [s.donors.length, R.es.kayitlar.length, KOD]);
  DT.merkezAyarla(DT.merkezVarsayilan('OABKM'));
});

test('verisi olan bölge: cihazdaki kayıt silinmez, dolu alan değişmez; yalnız eksikler ve boş alanlar', function () {
  var p = paket(EGE), ilk = BK.uygula(DT.newState(VARS), null, p, { varsayilan: VARS, uid: uid });
  var s = JSON.parse(JSON.stringify(ilk.state)), e = JSON.parse(JSON.stringify(ilk.es));
  // bölge kendi çalışmasını yapmış: bir eşleşmede personel, görüş ve sonuç; bir donörde telefon ve açıklama; kendi kayıtları; iki kayıt silinmiş
  var r0 = e.kayitlar.filter(function (r) { return r.devir === 'Devir Yok' && r.durum === 'Nakil'; })[0], r1 = e.kayitlar.filter(function (r) { return r.devir === 'Devir Yok' && r.hasta && r.dtlT != null && r !== r0; })[0];
  r0.pers = PN + '1'; r0.gorus = 'UYDURMA GÖRÜŞ'; r0.durum = 'Rezerve'; r0.not = 'BÖLGENİN NOTU';
  r1.hasta = ''; r1.dtlT = null; r1.surec = '';
  var silEs = e.kayitlar.splice(5, 2);
  var kendiEs = ES.yeni(); kendiEs.unit = 'T999999999999'; kendiEs.ad = 'UYDURMA BÖLGE KAYDI'; kendiEs.talep = BUGUN - 3; kendiEs.devir = 'Devir Yok'; e.kayitlar.push(kendiEs);
  s.donors[0].tel = '0500 000 00 00'; s.donors[0].aciklama = 'BÖLGENİN AÇIKLAMASI'; s.donors[0].personel = PN + '2';
  var silD = s.donors.splice(2, 1)[0];
  var kendiD = DT.emptyDonor(); kendiD.ad = 'UYDURMA BÖLGE DONÖRÜ'; kendiD.dno = 'T99999999999999'; kendiD.hk = 'UY99999P'; s.donors.push(kendiD);
  s.lists.personel.push('UYDURMA YENİ PERSONEL'); s.settings.merkez.kbm = [M0.kbm[0]];
  var silH = s.harcama.filter(function (h) { return h.donorId === silD.id; }).length;
  s.harcama = s.harcama.filter(function (h) { return h.donorId !== silD.id; });
  var P = BK.plan(s, e, p);
  assert.strictEqual(P.merkez, 'ayni');
  assert.deepStrictEqual([P.es.yeni, P.es.doldur, P.donor.yeni, P.harcama.yeni, P.personel], [2, 1, 1, silH, 0], JSON.stringify(P));
  assert.strictEqual(P.kbm, M0.kbm.length - 1, 'eksik bağlı merkezler');
  var R = BK.uygula(s, e, p, { varsayilan: VARS, uid: uid }), q0 = R.es.kayitlar.filter(function (r) { return r.id === r0.id; })[0], q1 = R.es.kayitlar.filter(function (r) { return r.id === r1.id; })[0];
  assert.deepStrictEqual([q0.pers, q0.gorus, q0.durum, q0.not], [PN + '1', 'UYDURMA GÖRÜŞ', 'Rezerve', 'BÖLGENİN NOTU'], 'dolu alan (sonuç dahil) paketle değişmez');
  assert.ok(q1.hasta && q1.dtlT != null && q1.surec === 'DTL Teslim Edildi', 'boş alan paketten dolar');
  assert.strictEqual(R.es.kayitlar.length, ilk.es.kayitlar.length + 1); assert.ok(R.es.kayitlar.some(function (r) { return r.ad === 'UYDURMA BÖLGE KAYDI'; }));
  silEs.forEach(function (x) { assert.ok(R.es.kayitlar.some(function (r) { return ES.ekAnahtar(r) === ES.ekAnahtar(x); }), 'silinen eşleşme paketten geri gelir'); });
  var d0 = R.state.donors[0];
  assert.deepStrictEqual([d0.tel, d0.aciklama, d0.personel], ['0500 000 00 00', 'BÖLGENİN AÇIKLAMASI', PN + '2']);
  assert.strictEqual(R.state.donors.length, ilk.state.donors.length + 1); assert.ok(R.state.donors.some(function (d) { return d.ad === 'UYDURMA BÖLGE DONÖRÜ'; }) && R.state.donors.some(function (d) { return d.ad === silD.ad; }));
  assert.strictEqual(R.state.harcama.length, ilk.state.harcama.length);
  var yeniD = R.state.donors.filter(function (d) { return d.ad === silD.ad; })[0];
  assert.strictEqual(R.state.harcama.filter(function (h) { return h.donorId === yeniD.id; }).length, silH, 'geri gelen donörün harcaması ona bağlanır');
  assert.ok(R.state.lists.personel.indexOf('UYDURMA YENİ PERSONEL') >= 0 && R.state.settings.merkez.kbm.length === M0.kbm.length);
  // başka bölgenin paketi bu cihaza yüklenmez
  var pOA = paket(OA), PX = BK.plan(s, e, pOA);
  assert.ok(PX.ok && PX.merkez === 'farkli' && PX.cihazMerkez === M0.ad);
  assert.throws(function () { BK.uygula(s, e, pOA, {}); }, /Orta Anadolu/);
});

test('hasta kodu yalnız kod biçimindeyse bölgeye gider: sütuna ad soyad ya da kimlik numarası yazılmışsa pakete alınmaz', function () {
  assert.deepStrictEqual(BK.hastaKod('uy10007p'), { hk: 'UY10007P', neden: '' });
  assert.deepStrictEqual(BK.hastaKod('  KK 37754 P '), { hk: 'KK 37754 P', neden: '' });
  assert.deepStrictEqual(BK.hastaKod('UYDURMA HASTA ADI'), { hk: '', neden: 'ad' });
  assert.deepStrictEqual(BK.hastaKod('99123456789'), { hk: '', neden: 'tc' });
  assert.deepStrictEqual(BK.hastaKod(''), { hk: '', neden: '' }); assert.deepStrictEqual(BK.hastaKod(null), { hk: '', neden: '' });
  assert.ok(B.hastaAd >= 5, 'uydurma tabloda ad yazılmış hasta kodu var');
  var S = BK.sayim(tab), topAd = 0, topMih = 0;
  assert.strictEqual(S.hastaAdSatir, B.hastaAd, 'tablodaki satır sayısı (devir iki kez sayılmaz)');
  for (var b = 0; b < 18; b++) {
    var R = BK.esKayitlar(tab.es, b, { kbm: DT.merkezVarsayilan(DT.MERKEZLER[b][2]).kbm, uid: uid }), D = BK.donorler(tab.mih, b, { today: BUGUN, uid: uid });
    assert.strictEqual(R.say.hastaAd, B.bolge[b].hastaAd, DT.MERKEZLER[b][0]); assert.strictEqual(S[b].hastaAd, B.bolge[b].hastaAd);
    assert.ok(R.kayitlar.every(function (r) { return !r.hasta || /\d/.test(r.hasta); }), 'eşleşmede rakamsız hasta kodu yok');
    assert.ok(D.donors.every(function (d) { return !d.hk || /\d/.test(d.hk); }), 'donör kaydında rakamsız hasta kodu yok');
    assert.strictEqual(R.kayitlar.filter(function (r) { return !r.hasta; }).length, B.bolge[b].hastaAd, 'yalnız onlar boş');
    topAd += R.kayitlar.filter(function (r) { return r.devir !== 'Devreden GVM' && !r.hasta; }).length; topMih += D.say.hastaAd;
    assert.ok(JSON.stringify(R.kayitlar).indexOf('UYDURMA HASTA') < 0 && JSON.stringify(D.donors).indexOf('UYDURMA HASTA') < 0, 'hasta adı pakete sızmaz');
  }
  assert.strictEqual(topAd, B.hastaAd);
  assert.strictEqual(topMih, B.surecler.filter(function (s) { return B.kisi[s.kisi].hkAd; }).length);
});

test('var olan kayıtla eşleştirme: talep tarihi birkaç gün farklıysa aynı kayıt sayılır; bağlı alanlar yalnız tutarlıysa dolar', function () {
  var p = paket(EGE), ilk = BK.uygula(DT.newState(VARS), null, p, { varsayilan: VARS, uid: uid });
  var s = JSON.parse(JSON.stringify(ilk.state)), e = JSON.parse(JSON.stringify(ilk.es)), N = e.kayitlar.length;
  var kendi = e.kayitlar.filter(function (r) { return r.devir === 'Devir Yok'; });
  var dtlli = kendi.filter(function (r) { return r.nDurum === 'Alındı' && r.dtlT != null && r.hasta; }), nedenli = kendi.filter(function (r) { return r.durum && r.neden; });
  assert.ok(dtlli.length >= 4 && nedenli.length >= 1 && kendi.length >= 8, 'uydurma veride yeterli kayıt');
  var a = dtlli[0], c = dtlli[1], d = nedenli[0], f = dtlli[2], g = dtlli[3], bUzak = kendi.filter(function (r) { return dtlli.indexOf(r) < 0 && r !== d; })[0];
  // A: bölge talep tarihini 2 gün farklı yazmış, hasta kodu boş → aynı kayıt sayılır, hasta kodu dolar, tarih bölgeninki kalır
  var aTalep = a.talep + 2; a.talep = aTalep; a.hasta = '';
  // B: talep tarihi 40 gün farklı → ayrı kayıt: paketteki eklenir
  bUzak.talep += 40;
  // C: bölgede numune “Alınmadı” (pakette Alındı + DTL teslim); süreç, DTL ve numune tarihi boş → doldurulmaz, çelişki sayılır
  c.nDurum = 'Alınmadı'; c.numune = null; c.dtlT = null; c.surec = '';
  // D: bölgede sonuç farklı, neden boş → neden doldurulmaz
  var dDurum = d.durum; d.durum = dDurum === 'Bağışçı Vazgeçti' ? 'Sistem İnaktivasyonu' : 'Bağışçı Vazgeçti'; d.neden = '';
  // F: bölgede numune durumu ve bağlı alanlar boş → hepsi paketten dolar
  f.nDurum = ''; f.numune = null; f.dtlT = null; f.surec = '';
  // G: bölgede devir tarihi yazılı ama devir durumu aynı; not boş → not dolar
  g.not = '';
  var P = BK.plan(s, e, p);
  assert.deepStrictEqual([P.es.var, P.es.yeni, P.es.yakin, P.es.celiski], [N - 1, 1, 1, 2], JSON.stringify(P.es));
  assert.strictEqual(P.es.doldur, 3, 'A (hasta), F (numune alanları), G (not)');
  var R = BK.uygula(s, e, p, { varsayilan: VARS, uid: uid }), bul = function (x) { return R.es.kayitlar.filter(function (r) { return r.id === x.id; })[0]; };
  assert.strictEqual(R.es.kayitlar.length, N + 1, 'yalnız 40 gün farklı olan yeni kayıt olarak eklendi');
  assert.ok(bul(a).talep === aTalep && bul(a).hasta, 'yakın tarihli kayıt: tarih bölgenin, hasta kodu paketten');
  assert.deepStrictEqual([bul(c).nDurum, bul(c).numune, bul(c).dtlT, bul(c).surec], ['Alınmadı', null, null, ''], 'numune durumu farklı: bağlı alanlar dolmaz');
  assert.deepStrictEqual([bul(d).durum !== dDurum, bul(d).neden], [true, ''], 'sonuç farklı: neden dolmaz');
  assert.ok(bul(f).nDurum === 'Alındı' && bul(f).numune != null && bul(f).dtlT != null && bul(f).surec === 'DTL Teslim Edildi', 'numune durumu boşsa bağlı alanlarıyla dolar');
  assert.ok(bul(g).not, 'bağımsız boş alan dolar');
  // ikinci yükleme hiçbir şey eklemez, hiçbir şey doldurmaz
  var P2 = BK.plan(R.state, R.es, p);
  assert.deepStrictEqual([P2.es.yeni, P2.es.doldur, P2.es.yakin, P2.es.celiski, P2.degisiklik], [0, 0, 1, 2, 0], JSON.stringify(P2.es));
  // aynı bağışçının iki ayrı eşleşmesi (pakette iki kayıt, bölgede biri 3 gün farklı): biri eşleşir, öbürü eklenir
  var p2 = JSON.parse(JSON.stringify(p)), k0 = p2.eslesme.kayitlar.filter(function (r) { return r.devir === 'Devir Yok'; })[5], iki = JSON.parse(JSON.stringify(k0));
  iki.id = 'IKINCI'; iki.talep = k0.talep + 20; p2.eslesme.kayitlar.push(iki); delete p2._butunluk; p2 = JSON.parse(BK.metin(p2));
  var e3 = JSON.parse(JSON.stringify(ilk.es)), o3 = e3.kayitlar.filter(function (r) { return r.id === k0.id; })[0]; o3.talep += 3;
  var P3 = BK.plan(ilk.state, e3, p2);
  assert.deepStrictEqual([P3.es.yeni, P3.es.yakin], [1, 1], 'en yakın tarihli çift eşleşir, ikinci eşleşme yeni kayıttır');
});

test('Türkiye tablosu bölge tablosundan ayırt edilir: bölgenin dilimi bölge tablosudur, 18 bölgenin toplamı Türkiye tablosudur', function () {
  var hepsi = [];
  for (var b = 0; b < 18; b++) {
    var K = BK.esKayitlar(tab.es, b, { kbm: DT.merkezVarsayilan(DT.MERKEZLER[b][2]).kbm, uid: uid }).kayitlar;
    assert.strictEqual(BK.turkiyeTablosuMu(K), null, DT.MERKEZLER[b][0] + ' dilimi bölge tablosu sayılmalı');
    hepsi = hepsi.concat(K.filter(function (r) { return r.devir !== 'Devreden GVM'; }));
  }
  var t = BK.turkiyeTablosuMu(hepsi);
  assert.ok(t && t.kayit === B.es && t.bolge === 18 && t.enPay < 50, JSON.stringify(t));
  // büyük bölge tablosu (çok devir alan bölge): kendi kayıtları çoğunlukta olduğu sürece bölge tablosudur
  var buyuk = []; for (var i = 0; i < 600; i++) buyuk.push({ gvm: i % 10 < 6 ? 'Ege GVM' : DT.MERKEZLER[i % 18][0] });
  assert.strictEqual(BK.turkiyeTablosuMu(buyuk), null);
  assert.strictEqual(BK.turkiyeTablosuMu([]), null); assert.strictEqual(BK.turkiyeTablosuMu(hepsi.slice(0, 150)), null, 'küçük dosyada karar verilmez');
});

test('18 bölgenin paketi kurulur; eşleşme ve süreç toplamları Türkiye tablosuyla tutar; Genel Müdürlük biçimi de çevrilir', function () {
  var es = 0, gelen = 0, surec = 0, gider = 0;
  for (var b = 0; b < 18; b++) {
    var p = paket(b); assert.ok(BK.dogrula(p).ok, DT.MERKEZLER[b][0]);
    es += p.ozet.esSay.kendi; gelen += p.ozet.esSay.gelen; surec += p.ozet.donor; gider += p.ozet.harcama;
    assert.strictEqual(p.ozet.personel, 3); assert.strictEqual(p.listeler.bolgePersonel.length, 17);
  }
  assert.strictEqual(es, B.es, 'her eşleşme bir kez kendi bölgesinde'); assert.strictEqual(gelen, B.bolge.reduce(function (a, x) { return a + x.gelen; }, 0)); assert.strictEqual(surec, B.mih);
  assert.strictEqual(gider, B.bolge.reduce(function (a, x) { return a + x.gider; }, 0));
  // Genel Müdürlük eşleşme dosyası (Bağışta Bulunulan KHBM, Durum Nedenleri, Devredilmedi / Devir; ad soyad yok)
  var G = require('./gm-ornek.js')(DT, X, DT.serial(2026, 12, 17));
  return X.openWorkbook(G.es).then(function (wb) { return KT.oku(wb, 'es', {}); }).then(function (T) {
    var R = BK.esKayitlar(T, 7, { kbm: [], uid: uid });   // Ege
    assert.strictEqual(R.say.kendi, G.b.es.bolge.EGE);
    assert.ok(BK.esKayitlar(T, 4, { uid: uid }).say.giden > 0 && BK.esKayitlar(T, 9, { uid: uid }).say.gelen > 0, 'Devredilmedi / Devir');
    var k = R.kayitlar.filter(function (r) { return r.devir === 'Devir Yok'; })[0];
    assert.ok(k.gvm === 'Ege GVM' && k.tur && ES.TUR.indexOf(k.tur) >= 0 && k.ad === '' && typeof k.talep === 'number', 'T.C. Vatandaşı → TC Vatandaşı');
    assert.ok(R.kayitlar.some(function (r) { return r.nDurum === 'Beklemede'; }) || R.kayitlar.every(function (r) { return r.nDurum !== 'Bekliyor'; }), '“Bekliyor” bölge yazımıyla “Beklemede”');
  });
});

test('Koordinasyon kartları: bağışçının iş emirleri barkoddan (ilk 12 hane), giderleri yalnız süreci olan bağışçıya; hastanın iş emirleri hasta kodundan', function () {
  var X = BK.kisiDizin(tab), KE = global.KE;
  // süreci olan her bağışçı: iş emri bulunur, gideri beklenen sayıda ve tutarda
  B.surecler.forEach(function (s) {
    var p = B.kisi[s.kisi], bag = BK.bagisciBag(X, tab, { unit: p.unit, adlar: [p.ad], hastalar: [p.hk] });
    assert.strictEqual(bag.mih.length, 1, p.ad + ' iş emri');
    assert.strictEqual(DT.noAnahtar(KT.alan(tab.mih, bag.mih[0], 'barkod')), DT.noAnahtar(p.unit));
    var beklenen = s.toplandi && s.sira % 2 === 0 ? 3 : 0;
    assert.strictEqual(bag.mali.length, beklenen, p.ad + ' gider');
    if (beklenen) assert.strictEqual(bag.tutar, Math.round((3200.5 + s.sira + 4100 + 850) * 100) / 100);
    bag.mali.forEach(function (j) { assert.strictEqual(DT.adAnahtar(KT.alan(tab.mali, j, 'isim')), DT.adAnahtar(p.ad)); assert.strictEqual(KT.bolge(tab.mali, j), s.b); });
    // hasta kodu farklı yazılsa da (küçük harf, tire, boşluk) hastanın iş emri bulunur
    assert.deepStrictEqual(BK.hastaBag(X, p.hk.toLowerCase().replace(/(\d{2})/, '$1 -')), bag.mih);
  });
  // süreci olmayan bağışçı: iş emri de gider de yok
  var surecli = {}; B.surecler.forEach(function (s) { surecli[s.kisi] = 1; });
  var yok = B.kisi.map(function (p, j) { return j; }).filter(function (j) { return !surecli[j]; });
  assert.ok(yok.length > 100);
  yok.forEach(function (j) { var p = B.kisi[j], bag = BK.bagisciBag(X, tab, { unit: p.unit, adlar: [p.ad], hastalar: [p.hk] }); assert.deepStrictEqual([bag.mih.length, bag.mali.length, bag.tutar], [0, 0, 0], p.ad); });
  // ad benzerliğiyle gider bağlanmaz: gider tablosunda adı geçen ama süreci olmayan kişi
  var bag2 = BK.bagisciBag(X, tab, { unit: 'T999999999999', adlar: ['UYDURMA TABLODA OLMAYAN BAĞIŞÇI 3'], hastalar: [] });
  assert.deepStrictEqual([bag2.mih.length, bag2.mali.length], [0, 0]);
  // aynı ad soyadlı başka bölgedeki gider bağlanmaz: süreci olan bir bağışçının adıyla başka bölgeye yazılmış gider
  var s0 = B.surecler.filter(function (s) { return s.toplandi && s.sira % 2 === 0; })[0], p0 = B.kisi[s0.kisi];
  var X2 = JSON.parse(JSON.stringify(X)), anah = DT.adAnahtar(p0.ad) + '|' + ((s0.b + 5) % 18);
  X2.maliAd[anah] = [0];
  assert.strictEqual(BK.bagisciBag(X2, tab, { unit: p0.unit, adlar: [p0.ad], hastalar: [p0.hk] }).mali.length, 3, 'başka bölgedeki aynı ad');
  // barkodu yazılmamış iş emri: ad soyad + hasta kodu aynıysa bağlanır; yalnız ad aynıysa bağlanmaz
  var X3 = BK.kisiDizin({ mih: tab.mih, mali: null }); X3.mihNo = {}; X3.mihAdHk = {};
  var j0 = BK.hastaBag(X, p0.hk)[0]; X3.mihAdHk[DT.adAnahtar(p0.ad) + '|' + KE.anahtar(p0.hk)] = [j0];
  assert.deepStrictEqual(BK.bagisciBag(X3, tab, { unit: '', adlar: [p0.ad], hastalar: [p0.hk] }).mih, [j0]);
  assert.deepStrictEqual(BK.bagisciBag(X3, tab, { unit: '', adlar: [p0.ad], hastalar: ['BAŞKA-KOD'] }).mih, []);
  // tablo yokken boş dizin
  var X0 = BK.kisiDizin({ mih: null, mali: null });
  assert.deepStrictEqual(BK.bagisciBag(X0, { mih: null, mali: null }, { unit: p0.unit, adlar: [p0.ad], hastalar: [p0.hk] }), { mih: [], mali: [], tutar: 0 });
  assert.deepStrictEqual(BK.hastaBag(X0, p0.hk), []);
});

test('bölge bildirimi: bölgenin güncel kayıtları aynı biçimde, kendi türü ve bütünlük şemasıyla; kurulum paketiyle karışmaz', function () {
  var ilk = BK.uygula(DT.newState(VARS), null, paket(EGE), { varsayilan: VARS, uid: uid }), st = ilk.state, es = ilk.es;
  st.mesai = { kayit: [{ kisi: 'UYDURMA PERSONEL', saat: 3 }] }; st.settings.kilit = { ozet: 'gizli' }; st.settings.tablo = { saat: '08:00' }; st.veriAlKaydi = [{ dosya: 'ICE_AKTARMA_KAYDI.xlsx' }];
  st.gorevKayit = [{ id: 'g1', kim: PN + '1', tamam: true }]; st.yemekKart = [{ id: 'y1', tutar: 250 }]; st.lists.hastane.push({ ad: 'UYDURMA HASTANE', prog: 'UYDURMA HASTANE KISA' });
  var b = BK.bildirim(st, es, { surum: '1.0.108', zaman: '2026-12-22T12:00:00.000Z' });
  assert.deepStrictEqual([b.tur, b.bolge.kod, b.uygulama, b.olusturma], [BK.BILDIRIM, KOD, '1.0.108', '2026-12-22T12:00:00.000Z']);
  assert.deepStrictEqual(b.ozet, { eslesme: es.kayitlar.length, donor: st.donors.length, harcama: st.harcama.length, personel: 3 });
  assert.deepStrictEqual(Object.keys(b).sort(), ['bolge', 'donors', 'eslesme', 'harcama', 'islem', 'listeTam', 'listeler', 'merkez', 'olusturma', 'ozet', 'surum', 'tur', 'uygulama']);
  var metin = BK.metin(b), ham = JSON.stringify(b);
  assert.ok(ham.indexOf('mesai') < 0 && ham.indexOf('kilit') < 0 && ham.indexOf('gizli') < 0 && ham.indexOf('08:00') < 0 && ham.indexOf('ICE_AKTARMA') < 0, 'mesai, kilit, ayarlar ve içe aktarma kaydı bildirime girmez');
  assert.deepStrictEqual([b.islem.gorevKayit.length, b.islem.yemekKart.length, Object.keys(b.islem).indexOf('settings')], [1, 1, -1], 'günlük işleyiş bildirimdedir');
  var B2 = JSON.parse(metin), v = BK.bildirimDogrula(B2);
  assert.ok(v.ok && v.bolge.kod === KOD && v.butunluk.ok, v.hata);
  assert.strictEqual(B2._butunluk.sema, BK.BILDIRIM_SEMA);
  // biri öbürünün yerine geçmez; eski sürümün yedek denetimi de reddeder
  assert.ok(!BK.dogrula(B2).ok && /kurulum paketi değil/.test(BK.dogrula(B2).hata));
  var kp = JSON.parse(BK.metin(paket(EGE)));
  assert.ok(!BK.bildirimDogrula(kp).ok && /bölge bildirimi değil/.test(BK.bildirimDogrula(kp).hata));
  var eski = IA.dogrula(B2); assert.ok(eski.var && !eski.ok && /1\.0\.108 ve sonrası/.test(eski.hatalar.join(' ')));
  var sahte = JSON.parse(metin); sahte._butunluk.sema = BK.SEMA; sahte.tur = BK.TUR;
  assert.ok(!BK.dogrula(sahte).ok, 'türü ve şeması değiştirilen bildirim kurulum paketi sayılmaz (özet tutmaz)');
  var bozuk = JSON.parse(metin); bozuk.donors[0].ad = 'BAŞKA'; assert.ok(!BK.bildirimDogrula(bozuk).ok && /değişmiş/.test(BK.bildirimDogrula(bozuk).hata));
  var ozetsiz = JSON.parse(metin); delete ozetsiz._butunluk; assert.ok(!BK.bildirimDogrula(ozetsiz).ok);
  assert.strictEqual(BK.bildirimAdi(KOD, BUGUN), 'DonorTakip_Bildirim_' + KOD + '_2026-12-22.json');
  // bildirimden bölgenin durumu: kayıtlar olduğu gibi (eleme yok); girdiler değişmez
  var onc = JSON.stringify(B2), G = BK.bildirimDurum(B2, VARS);
  assert.strictEqual(JSON.stringify(B2), onc);
  assert.deepStrictEqual(G.state.donors, st.donors); var kbsiz = es.kayitlar.map(function (r) { var c = Object.assign({}, r); delete c.kb; return c; }); assert.deepStrictEqual(G.es.kayitlar, kbsiz, 'kişi bilgileri dışında aynı'); assert.ok(es.kayitlar.every(function (r) { return r.kb && r.kb.tc; }) && !/99\d{9}/.test(metin.replace(/"(id|sha256)":"[^"]+"/g, '')), 'bildirimde T.C. no yok'); assert.deepStrictEqual(G.state.harcama, st.harcama);
  assert.deepStrictEqual([G.state.settings.merkez.kod, G.state.lists.personel.length, G.es.bas], [KOD, 3, es.bas]);
  assert.ok(G.state.lists.hastane.length >= st.lists.hastane.length && !G.state.settings.kilit && !G.state.mesai && !G.state.settings.tablo && !G.state.veriAlKaydi);
  assert.deepStrictEqual([G.state.gorevKayit, G.state.yemekKart, G.state.lists.hastane.filter(function (x) { return x.ad === 'UYDURMA HASTANE'; })[0].prog], [st.gorevKayit, st.yemekKart, 'UYDURMA HASTANE KISA'], 'bölgenin günlük işleyişi ve kendi listeleri Koordinasyon görünümünde aynıdır');
  // eski biçimli bildirim (islem ve listeTam yok) de açılır
  var eskiB = JSON.parse(JSON.stringify(b)); delete eskiB.islem; delete eskiB.listeTam; var GE = BK.bildirimDurum(JSON.parse(BK.metin(eskiB)), VARS);
  assert.deepStrictEqual([GE.state.donors.length, GE.state.gorevKayit.length, GE.state.lists.personel.length], [st.donors.length, 0, 3]);
  // aynı donör iki kez kayıtlıysa (mükerrer süreç) ikisi de görünür
  var st2 = JSON.parse(JSON.stringify(st)); st2.donors.push(Object.assign({}, st2.donors[0], { id: 'CIFT' }));
  assert.strictEqual(BK.bildirimDurum(JSON.parse(BK.metin(BK.bildirim(st2, es, {}))), VARS).state.donors.length, st.donors.length + 1);
  // merkezi seçilmemiş cihaz bildirim üretemez
  assert.throws(function () { BK.bildirim(DT.newState(VARS), null, {}); }, /merkezi seçilmemiş/);
});

test('mutabakat: Türkiye’den kurulan ve değişmemiş bölgede fark yoktur (18 bölge)', function () {
  for (var b = 0; b < 18; b++) {
    var ilk = BK.uygula(DT.newState(VARS), null, paket(b), { varsayilan: VARS, uid: uid });
    var bil = JSON.parse(BK.metin(BK.bildirim(ilk.state, ilk.es, { surum: 't' }))), M = BK.mutabakat(tab, b, bil, { today: BUGUN }), O = BK.mutabakatOzet(M);
    assert.strictEqual(M.fark, 0, DT.MERKEZLER[b][0] + ' ' + JSON.stringify(O));
    assert.deepStrictEqual([O.es.turkiye, O.es.bolge, O.es.ortak, O.donor.ortak, O.harcama.ortak], [B.bolge[b].es, B.bolge[b].es, B.bolge[b].es, B.bolge[b].surec, B.bolge[b].gider]);
    assert.strictEqual(O.es.turkiyede + O.donor.turkiyede, 0);
  }
});

test('mutabakat: yalnız bir tarafta olan kayıt, bölgede olup Türkiye’de olmayan bilgi ve çelişki kayıt kayıt çıkar; hiçbir şey değişmez', function () {
  var ilk = BK.uygula(DT.newState(VARS), null, paket(EGE), { varsayilan: VARS, uid: uid }), st = JSON.parse(JSON.stringify(ilk.state)), es = JSON.parse(JSON.stringify(ilk.es));
  var kendi = es.kayitlar.filter(function (r) { return r.devir === 'Devir Yok'; });
  // Türkiye’de sonucu boş olan kayıt · sonucu yazılı kayıt · numunesi alınmış başka bir kayıt · silinecek kayıt · talep tarihi kayacak kayıt
  var ayir = [], sec = function (f) { var r = kendi.filter(function (x) { return ayir.indexOf(x) < 0 && f(x); })[0]; if (r) ayir.push(r); return r; };
  var sonucsuz = sec(function (r) { return !r.durum; }), sonuclu = sec(function (r) { return !!r.durum; }), numuneli = sec(function (r) { return r.nDurum === 'Alındı'; });
  var silinen = sec(function () { return true; }), kayan = sec(function () { return true; });
  assert.ok(sonucsuz && sonuclu && numuneli && silinen && kayan, 'uydurma veride gereken kayıtlar var');
  // eşleşme: bölge sonucu yazdı (Türkiye’de boş) · sonucu farklı yazdı · numune durumunu farklı yazdı · bir kaydı sildi · yeni kayıt ekledi · birinin talep tarihi 3 gün farklı
  sonucsuz.durum = 'Nakil';
  var eskiDurum = sonuclu.durum; sonuclu.durum = eskiDurum === 'Nakil' ? 'Bağışçı Vazgeçti' : 'Nakil';
  numuneli.nDurum = 'Alınmadı';
  es.kayitlar = es.kayitlar.filter(function (r) { return r !== silinen; });
  es.kayitlar.push(Object.assign(ES.yeni(), { id: 'YENIES', unit: 'T555000000001', ad: 'UYDURMA BÖLGEDE EKLENEN', gvm: DT.MERKEZLER[EGE][0], devir: 'Devir Yok', talep: BUGUN - 1, nDurum: 'Beklemede' }));
  kayan.talep += 3;
  // donör süreçleri: toplama tarihi farklı · bölge iptal yazdı · bir süreç silindi · yeni süreç eklendi
  var akt = st.donors.filter(function (d) { return !DT.durmaBayrak(d.aciklama || '').stopped && d.top != null; });
  assert.ok(akt.length >= 4, 'süren en az dört süreç');
  var dTop = akt[0], dIptal = akt[1], dSil = akt[2], dGun = akt[3];
  dTop.top += 20; dGun.top += 5; dIptal.aciklama = 'TOPLAMA İPTAL';
  st.donors = st.donors.filter(function (d) { return d !== dSil; });
  st.donors.push(Object.assign(DT.emptyDonor(), { id: 'YENID', ad: 'UYDURMA YENİ SÜREÇ', dno: 'T555000000002', hk: 'UY99999P', sk: BUGUN + 3 }));
  // harcama: bir satır silindi, bir satır eklendi
  var hSil = st.harcama[0]; st.harcama = st.harcama.slice(1);
  st.harcama.push(HR.yeni({ id: 'YENIH', ad: 'UYDURMA YENİ SÜREÇ', tarih: BUGUN, tutar: 123.45, detay: HR.TURLER[0][0] }));
  var bil = JSON.parse(BK.metin(BK.bildirim(st, es, { surum: 't' }))), onceBil = JSON.stringify(bil), onceN = tab.es.n;
  var M = BK.mutabakat(tab, EGE, bil, { today: BUGUN }), O = BK.mutabakatOzet(M);
  assert.strictEqual(JSON.stringify(bil), onceBil, 'bildirim değişmez'); assert.strictEqual(tab.es.n, onceN);
  // eşleşme
  assert.deepStrictEqual([O.es.yalnizTurkiye, O.es.yalnizBolge, O.es.bolgede, O.es.celiski, M.es.yakin, O.es.gun], [1, 1, 1, 2, 1, 1], JSON.stringify(O.es));
  // talep tarihi 3 gün farklı yazılan kayıt aynı kayıttır: “gün farkı”nda görünür, çelişki sayılmaz
  assert.deepStrictEqual([M.es.gun[0].o.id, M.es.gun[0].alanlar[0].alan, M.es.gun[0].alanlar[0].gun], [kayan.id, 'talep', 3]);
  assert.strictEqual(M.es.yalnizBolge[0].o.id, 'YENIES');
  var yt = M.es.yalnizTurkiye[0];
  assert.strictEqual(DT.noAnahtar(KT.alan(tab.es, yt.satir, 'unit')), DT.noAnahtar(silinen.unit), 'Türkiye tablosundaki satır doğru kayıt');
  var bf = M.es.bolgede[0];
  assert.ok(bf.o.id === sonucsuz.id && bf.alanlar.length === 1 && bf.alanlar[0].alan === 'durum' && bf.alanlar[0].bolge === 'Nakil' && bf.alanlar[0].turkiye === '', JSON.stringify(bf.alanlar));
  assert.strictEqual(DT.noAnahtar(KT.alan(tab.es, bf.satir, 'unit')), DT.noAnahtar(sonucsuz.unit));
  var cl = {}; M.es.celiski.forEach(function (x) { cl[x.o.id] = x.alanlar.map(function (a) { return a.alan; }).join(','); });
  assert.strictEqual(cl[numuneli.id], 'nDurum'); assert.ok(/^durum/.test(cl[sonuclu.id]), cl[sonuclu.id]);
  var sc = M.es.celiski.filter(function (x) { return x.o.id === sonuclu.id; })[0].alanlar[0];
  assert.deepStrictEqual([sc.ad, sc.bolge, sc.turkiye], ['Sonuç', sonuclu.durum, eskiDurum]);
  // donör süreçleri
  assert.deepStrictEqual([O.donor.yalnizTurkiye, O.donor.yalnizBolge, O.donor.bolgede, O.donor.celiski, O.donor.gun], [1, 1, 1, 1, 1], JSON.stringify(O.donor));
  assert.deepStrictEqual([M.donor.gun[0].o.id, M.donor.gun[0].alanlar[0].alan, M.donor.gun[0].alanlar[0].gun], [dGun.id, 'top', 5]);
  assert.strictEqual(M.donor.yalnizBolge[0].o.id, 'YENID');
  assert.strictEqual(DT.noAnahtar(KT.alan(tab.mih, M.donor.yalnizTurkiye[0].satir, 'barkod')), DT.noAnahtar(dSil.dno));
  assert.deepStrictEqual([M.donor.celiski[0].o.id, M.donor.celiski[0].alanlar[0].alan], [dTop.id, 'top']);
  assert.deepStrictEqual([M.donor.bolgede[0].o.id, M.donor.bolgede[0].alanlar[0].alan, M.donor.bolgede[0].alanlar[0].bolge], [dIptal.id, 'durdu', 'İptal']);
  // harcama: silinen süreçle birlikte ona bağlı satırlar da karşılaştırılır (ad soyad + tarih + tutar + tür)
  assert.ok(O.harcama.yalnizBolge === 1 && O.harcama.yalnizTurkiye === 1, JSON.stringify(O.harcama));
  assert.strictEqual(M.harcama.yalnizBolge[0].o.id, 'YENIH');
  assert.strictEqual(Math.round((M.harcama.bolgeTutar - M.harcama.turkiyeTutar) * 100) / 100, Math.round((123.45 - hSil.tutar) * 100) / 100);
  assert.strictEqual(M.fark, 1 + 1 + 1 + 2 + 4 + 2);
  // Excel’e verilecek liste: alanı olan kayıt her alan için bir satır; tarih hücreleri gün numarası; Excel satırı Türkiye tablosundaki satırdır
  var Tb = BK.mutabakatTablo(M, tab), sn = function (L, ad) { return L.filter(function (r) { return r[0] === ad; }); };
  assert.deepStrictEqual([Tb.es.bas.length, Tb.es.satirlar.every(function (r) { return r.length === 9; }), Tb.es.satirlar.length], [9, true, M.es.yalnizTurkiye.length + M.es.yalnizBolge.length + M.es.gun.length + M.es.bolgede.concat(M.es.celiski).reduce(function (a, x) { return a + x.alanlar.length; }, 0)]);
  var cs = sn(Tb.es.satirlar, 'Çelişki').filter(function (r) { return r[4] === 'Sonuç'; })[0];
  assert.deepStrictEqual([cs[1], cs[2], cs[3].t, cs[5], cs[6], cs[8]], [sonuclu.ad, sonuclu.unit, sonuclu.talep, eskiDurum, sonuclu.durum, KT.satir(tab.es, M.es.celiski.filter(function (x) { return x.o.id === sonuclu.id; })[0].satir)]);
  assert.deepStrictEqual([sn(Tb.es.satirlar, 'Yalnız bölgede')[0][1], sn(Tb.es.satirlar, 'Yalnız bölgede')[0][8], sn(Tb.es.satirlar, 'Gün farkı')[0][7]], ['UYDURMA BÖLGEDE EKLENEN', '', 3]);
  assert.ok(sn(Tb.donor.satirlar, 'Bölgede bilgi var')[0][6] === 'İptal' && sn(Tb.harcama.satirlar, 'Yalnız bölgede')[0][6] === 123.45 && sn(Tb.harcama.satirlar, 'Yalnız Türkiye’de')[0][5] === hSil.tutar);
  // rolün görmediği tablo karşılaştırılmaz
  var M2 = BK.mutabakat({ es: tab.es, mih: null, mali: null }, EGE, bil, { today: BUGUN });
  assert.ok(M2.es.var && !M2.donor.var && !M2.harcama.var && M2.fark === 5);
  var M3 = BK.mutabakat({ es: null, mih: tab.mih, mali: null }, EGE, bil, { today: BUGUN });
  assert.ok(!M3.es.var && M3.donor.var && !M3.harcama.var);
});

test('mutabakat kuralları: birkaç günlük tarih farkı çelişki değildir; bağlı alan, devir ve serbest yazı ayrıca sayılmaz', function () {
  var ilk = BK.uygula(DT.newState(VARS), null, paket(EGE), { varsayilan: VARS, uid: uid }), es = JSON.parse(JSON.stringify(ilk.es));
  var ayir = [], sec = function (f) { var r = es.kayitlar.filter(function (x) { return ayir.indexOf(x) < 0 && f(x); })[0]; assert.ok(r, 'uydurma veride gereken kayıt: ' + f); ayir.push(r); return r; };
  var numuneli = function (r) { return r.devir === 'Devir Yok' && r.nDurum === 'Alındı' && typeof r.numune === 'number'; };
  var a = sec(numuneli), b2 = sec(numuneli), c = sec(numuneli), d = sec(numuneli), e = sec(function (r) { return r.devir === 'Devir Yok' && !!r.neden; }), g = sec(function (r) { return r.devir === 'Devir Yapılan GVM'; });
  a.numune -= 1;                                   // bir gün önce yazılmış: gün farkı
  b2.numune += BK.MUT_GUN; if (b2.dtlT != null) b2.dtlT += BK.MUT_GUN + 1;   // tam sınırda: gün farkı · DTL sınırın bir gün üstünde: çelişki
  c.nDurum = 'Alınmadı'; c.numune += 40;           // numune durumu çelişiyor: tarihi ayrıca sayılmaz
  d.devir = 'Devir Yapılan GVM'; d.devirYapilan = DT.MERKEZLER[OA][0]; d.devirT = BUGUN - 9; d.nDurum = 'Devir'; d.numune = null; d.durum = 'Nakil';   // devir çelişiyor: yalnız devir
  e.neden = 'BÖLGE BAŞKA TÜRLÜ YAZMIŞ';             // serbest yazı: çelişki değil
  g.nDurum = 'Alındı'; g.numune = BUGUN - 5; g.durum = 'Nakil';   // bölgenin devrettiği kayıt: numune ve sonuç karşılaştırılmaz
  var bil = JSON.parse(BK.metin(BK.bildirim(ilk.state, es, { surum: 't' }))), M = BK.mutabakat(tab, EGE, bil, { today: BUGUN });
  var bul = function (L, r) { return L.filter(function (x) { return x.o.id === r.id; })[0]; }, alan = function (x) { return x ? x.alanlar.map(function (y) { return y.alan; }).join(',') : ''; };
  assert.strictEqual(alan(bul(M.es.gun, a)), 'numune'); assert.strictEqual(bul(M.es.gun, a).alanlar[0].gun, -1); assert.ok(!bul(M.es.celiski, a));
  assert.strictEqual(alan(bul(M.es.gun, b2)), 'numune');
  if (b2.dtlT != null) assert.strictEqual(alan(bul(M.es.celiski, b2)), 'dtlT'); else assert.ok(!bul(M.es.celiski, b2));
  assert.strictEqual(alan(bul(M.es.celiski, c)), 'nDurum'); assert.ok(!bul(M.es.gun, c));
  assert.strictEqual(alan(bul(M.es.celiski, d)), 'devir'); assert.ok(!bul(M.es.bolgede, d) && !bul(M.es.gun, d), 'devir çelişen kayıtta başka alan sayılmaz');
  assert.ok(!bul(M.es.celiski, e) && !bul(M.es.bolgede, e), 'neden yazılış farkı çelişki değildir');
  assert.ok(!bul(M.es.celiski, g) && !bul(M.es.bolgede, g), 'devredilen kayıtta numune ve sonuç karşılaştırılmaz');
  assert.strictEqual(M.es.celiski.length, b2.dtlT != null ? 3 : 2); assert.strictEqual(M.es.gun.length, 2);
  assert.strictEqual(M.fark, M.es.celiski.length, 'gün farkı fark sayısına girmez');
  // hasta kodu yazılış farkı gözetilmez; devir olmayan kayıtta kalmış devir tarihi fark sayılmaz
  var es2 = JSON.parse(JSON.stringify(ilk.es)), hk = es2.kayitlar.filter(function (r) { return r.hasta; })[0]; hk.hasta = ' ' + hk.hasta.toLowerCase() + ' ';
  es2.kayitlar.filter(function (r) { return r.devir === 'Devir Yok'; })[2].devirT = BUGUN - 30;
  assert.strictEqual(BK.mutabakat(tab, EGE, JSON.parse(BK.metin(BK.bildirim(ilk.state, es2, {}))), { today: BUGUN }).fark, 0);
});

test('mutabakattan Türkiye tablosuna: yalnız boş hücre dolar, çelişki ve tabloda olmayan değer işlenmez; değişiklik izlenir, geri alınır', function () {
  return oku('es').then(function (T2) {
    var tab2 = { es: T2, mih: tab.mih, mali: tab.mali }, ilk = BK.uygula(DT.newState(VARS), null, paket(EGE), { varsayilan: VARS, uid: uid }), es = JSON.parse(JSON.stringify(ilk.es));
    var ayir = [], sec = function (f) { var r = es.kayitlar.filter(function (x) { return ayir.indexOf(x) < 0 && x.devir === 'Devir Yok' && f(x); })[0]; assert.ok(r, 'uydurma veride gereken kayıt: ' + f); ayir.push(r); return r; };
    var sonucsuz = function (r) { return !r.durum && r.nDurum === 'Alındı'; };
    var r1 = sec(sonucsuz), r2 = sec(sonucsuz), r3 = sec(function (r) { return !!r.durum; }), r4 = sec(sonucsuz), r5 = sec(sonucsuz);
    r1.durum = 'nakil'; r1.neden = 'UYDURMA NEDEN';     // tabloda kullanılan değer (yazılışı tablodaki gibi yazılır) + neden
    r2.durum = 'UYDURMA SONUÇ';                         // tabloda kullanılmayan değer: yazılmaz
    r3.durum = r3.durum === 'Nakil' ? 'Rezerve' : 'Nakil';   // çelişki: işlenmez
    r4.neden = 'SONUÇSUZ NEDEN';                        // sonuç boş kalacak: neden yazılmaz
    r5.dtlT = null; r5.durum = 'Nakil';                 // aşağıda Türkiye satırı “DTL Teslim Edildi” adımına çevrilir
    // r6: tabloda “Hasta Kodu” hücresinde kod yerine yazı var (pakete alınmaz); bölge kodu biliyor: hücre dolu sayılır, üzerine yazılmaz
    var r6 = sec(function (r) { return !!r.hasta; }), i6 = -1, cH = KT.C(T2, 'hasta');
    for (var j = 0; j < T2.n; j++) if (KT.bolge(T2, j) === EGE && DT.noAnahtar(KT.alan(T2, j, 'unit')) === DT.noAnahtar(r6.unit) && KT.alan(T2, j, 'talep') === r6.talep) i6 = j;
    assert.ok(i6 >= 0);
    KT.kaydet(T2, i6, (function () { var V = {}; V[cH] = 'AYŞE UYDURMA'; return V; })());
    var bil = JSON.parse(BK.metin(BK.bildirim(ilk.state, es, { surum: 't' })));
    var M0x = BK.mutabakat(tab2, EGE, bil, { today: BUGUN }), satirOf = function (M, r) { var x = M.es.bolgede.concat(M.es.celiski).filter(function (y) { return y.o.id === r.id; })[0]; return x ? x.satir : -1; };
    var cD = KT.C(T2, 'durum'), cN = KT.C(T2, 'neden'), i5 = satirOf(M0x, r5);
    assert.ok(i5 >= 0);
    KT.kaydet(T2, i5, (function () { var V = {}; V[cD] = 'DTL Teslim Edildi'; return V; })()); KT.temelYap(T2, 'UYDURMA.xlsx');   // tablonun kendi hâli: değişiklik izi yok
    var M = BK.mutabakat(tab2, EGE, bil, { today: BUGUN }), P = BK.islePlan(T2, M, { today: BUGUN });
    assert.deepStrictEqual([P.kayit, P.hucre, P.adim], [2, 3, 1], JSON.stringify(P));
    assert.deepStrictEqual(P.alan, { durum: 2, neden: 1 }); assert.deepStrictEqual(P.atlandi, { dolu: 2, sozluk: 1, denetim: 0 });
    assert.ok(M.es.bolgede.some(function (x) { return x.o.id === r6.id && x.alanlar[0].alan === 'hasta'; }), 'hasta kodu farkı listelenir');
    assert.deepStrictEqual(KT.degisimSay(T2), { deg: 0, yeni: 0 }, 'plan hiçbir şeyi değiştirmez');
    var i1 = satirOf(M, r1), i3 = satirOf(M, r3), eski3 = KT.al(T2, i3, cD), R = BK.isle(T2, P);
    assert.deepStrictEqual(R, { kayit: 2, hucre: 3 });
    assert.deepStrictEqual([KT.al(T2, i1, cD), KT.al(T2, i1, cN), KT.al(T2, i5, cD), KT.al(T2, i3, cD), KT.al(T2, i6, cH)], ['Nakil', 'UYDURMA NEDEN', 'Nakil', eski3, 'AYŞE UYDURMA'], 'tablodaki yazılış; çelişen kayıt ve dolu hücre değişmedi');
    assert.deepStrictEqual(KT.degisimSay(T2), { deg: 2, yeni: 0 }, 'değişiklik tabloda izlenir (Excel’e yazılmadı)');
    assert.deepStrictEqual(KT.yazim(T2).deg[KT.satir(T2, i1)][cD + 1], 'Nakil', 'Excel’e yalnız değişen hücreler yazılır');
    // işlendikten sonra o farklar kapanır; ikinci plan boştur
    var M2 = BK.mutabakat(tab2, EGE, bil, { today: BUGUN }), P2 = BK.islePlan(T2, M2, { today: BUGUN });
    assert.strictEqual(M2.es.bolgede.length, M.es.bolgede.length - 2); assert.strictEqual(P2.kayit, 0);
    // geri alınır: tablo dosyadaki hâline döner
    KT.hepsiniGeriAl(T2);
    assert.deepStrictEqual([KT.al(T2, i1, cD), KT.al(T2, i1, cN), KT.al(T2, i5, cD)], [null, null, 'DTL Teslim Edildi']);
    assert.strictEqual(BK.mutabakat(tab2, EGE, bil, { today: BUGUN }).es.bolgede.length, M.es.bolgede.length);
    // ad soyad biçimindeki “hasta kodu” tabloya taşınmaz (boş hücreye bile)
    var esH = JSON.parse(JSON.stringify(ilk.es)), rH = esH.kayitlar.filter(function (r) { return r.devir === 'Devir Yok' && !!r.hasta && r.id !== r6.id; })[0], iH = -1;
    for (j = 0; j < T2.n; j++) if (KT.bolge(T2, j) === EGE && DT.noAnahtar(KT.alan(T2, j, 'unit')) === DT.noAnahtar(rH.unit) && KT.alan(T2, j, 'talep') === rH.talep) iH = j;
    KT.kaydet(T2, iH, (function () { var V = {}; V[cH] = null; return V; })()); rH.hasta = 'MEHMET UYDURMA';
    var PH = BK.islePlan(T2, BK.mutabakat(tab2, EGE, JSON.parse(BK.metin(BK.bildirim(ilk.state, esH, {}))), { today: BUGUN }), { today: BUGUN });
    assert.strictEqual(PH.kayit, 0); assert.strictEqual(KT.al(T2, iH, cH), null);
  });
});

test('tek başlık Vazgeçme: tablodaki “Bağışçı Vazgeçti / Kaynaklı İptal” ile fark sayılmaz; tabloya sütundaki yazılışıyla işlenir', function () {
  return oku('es').then(function (T2) {
    var tab2 = { es: T2, mih: tab.mih, mali: tab.mali }, ilk = BK.uygula(DT.newState(VARS), null, paket(EGE), { varsayilan: VARS, uid: uid }), es = JSON.parse(JSON.stringify(ilk.es)), n = 0;
    es.kayitlar.forEach(function (r) { if (ES.vazgectiMi(r) && r.durum !== ES.VAZGECME) { r.durum = ES.VAZGECME; n++; } }); assert.ok(n > 0, 'uydurma veride vazgeçen kayıt var');
    assert.strictEqual(BK.mutabakat(tab2, EGE, JSON.parse(BK.metin(BK.bildirim(ilk.state, es, {}))), { today: BUGUN }).fark, 0, 'yazılış farkı çelişki değil');
    assert.strictEqual(BK.plan(ilk.state, es, paket(EGE)).es.celiski, 0, 'paket yeniden yüklenince çelişki yok');
    var r1 = es.kayitlar.filter(function (x) { return x.devir === 'Devir Yok' && !x.durum && x.nDurum === 'Alındı'; })[0], cD = KT.C(T2, 'durum'), cN = KT.C(T2, 'neden'); r1.durum = ES.VAZGECME; r1.neden = 'Dini Etnik Nedenler';
    var M = BK.mutabakat(tab2, EGE, JSON.parse(BK.metin(BK.bildirim(ilk.state, es, {}))), { today: BUGUN }), P = BK.islePlan(T2, M, { today: BUGUN }); assert.deepStrictEqual(P.alan, { durum: 1, neden: 1 }); assert.strictEqual(P.satirlar[0].V[cD], 'Bağışçı Vazgeçti'); assert.strictEqual(P.satirlar[0].V[cN], 'Dini Etnik Nedenler');
    var V = BK.turkiyeSatir(T2, EGE, Object.assign(ES.yeni(), { unit: 'T555000000019', ad: 'UYDURMA', talep: BUGUN - 4, devir: 'Devir Yok', durum: ES.VAZGECME, neden: 'Aile Baskısı' })); assert.strictEqual(V[cD], 'Bağışçı Vazgeçti');
    // nedeni Tıbbi Red: tabloda bağışçı kaynaklı, bölgede Sistem İnaktivasyonu yazması fark değildir; tabloya Sistem İnaktivasyonu yazılır (1.0.137)
    V = BK.turkiyeSatir(T2, EGE, Object.assign(ES.yeni(), { unit: 'T555000000020', ad: 'UYDURMA', talep: BUGUN - 4, devir: 'Devir Yok', durum: 'Bağışçı Kaynaklı İnaktivasyon', neden: ES.TIBBI })); assert.strictEqual(V[cD], ES.INAKTIF);
    r1.durum = ES.INAKTIF; r1.neden = ES.TIBBI; var W = {}; W[cD] = 'Bağışçı Kaynaklı İnaktivasyon'; W[cN] = ES.TIBBI; KT.kaydet(T2, M.es.bolgede[0].satir, W);
    M = BK.mutabakat(tab2, EGE, JSON.parse(BK.metin(BK.bildirim(ilk.state, es, {}))), { today: BUGUN }); assert.deepStrictEqual([M.es.celiski.length, M.fark], [0, 0]);
  });
});

test('yalnız bölgede olan kayıt Türkiye tablosuna eklenecekse form değerleri tablonun yazılışıyla hazırlanır', function () {
  return oku('es').then(function (T2) {
    var r = ES.yeni(); r.unit = 'T555000000009'; r.ad = 'UYDURMA BÖLGE KAYDI'; r.cins = 'Kadın'; r.gvm = DT.MERKEZLER[EGE][0]; r.kbm = M0.kbm[0]; r.devir = 'Devir Yok'; r.talep = BUGUN - 4;
    r.nDurum = 'Alındı'; r.numune = BUGUN - 2; r.durum = 'nakil'; r.hasta = 'UY44444P';
    var V = BK.turkiyeSatir(T2, EGE, r), al = function (a) { return V[KT.C(T2, a)]; };
    assert.deepStrictEqual([al('unit'), al('ad'), al('talep'), al('nalim'), al('durum'), al('ndurum'), al('hasta')], ['T555000000009', 'UYDURMA BÖLGE KAYDI', BUGUN - 4, BUGUN - 2, 'Nakil', 'Alındı', 'UY44444P']);
    assert.strictEqual(GM.bolgeIdx(al('bolge')), EGE, 'bölge tablodaki yazılışla');
    assert.ok(al('devir') === undefined && al('dbolge') === undefined);
    var D = KT.denetle(T2, -1, V, BUGUN); assert.deepStrictEqual(D.hata, [], D.hata.join(' · '));
    var n0 = T2.n, K = KT.kaydet(T2, -1, V);
    assert.ok(K.yeni && T2.n === n0 + 1 && KT.bolge(T2, K.i) === EGE);
    // eklenen kayıt mutabakatta artık iki tarafta da vardır
    var ilk = BK.uygula(DT.newState(VARS), null, paket(EGE), { varsayilan: VARS, uid: uid }), es = JSON.parse(JSON.stringify(ilk.es)); es.kayitlar.push(r);
    var M = BK.mutabakat({ es: T2, mih: null, mali: null }, EGE, JSON.parse(BK.metin(BK.bildirim(ilk.state, es, {}))), { today: BUGUN });
    assert.deepStrictEqual([M.es.yalnizBolge.length, M.es.yalnizTurkiye.length], [0, 0]);
    // devirle gelen kayıt: tabloda kaynağı devreden bölge, hedefi bu bölgedir · ad soyad biçimindeki hasta kodu taşınmaz
    var g = ES.yeni(); g.unit = 'T555000000010'; g.ad = 'UYDURMA GELEN'; g.devir = 'Devreden GVM'; g.devreden = DT.MERKEZLER[OA][0]; g.devirT = BUGUN - 6; g.talep = BUGUN - 8; g.hasta = 'AYŞE UYDURMA';
    var VG = BK.turkiyeSatir(T2, EGE, g), alG = function (a) { return VG[KT.C(T2, a)]; };
    assert.deepStrictEqual([GM.bolgeIdx(alG('bolge')), GM.bolgeIdx(alG('dbolge')), alG('devirT'), alG('hasta'), alG('kbm')], [OA, EGE, BUGUN - 6, undefined, undefined]);
    assert.strictEqual(DT.fold(String(alG('devir'))).trim(), 'devir');
  });
});

test('güncelleme paketi: var olan donör sürecinde yalnız boş alanlar dolar; dolu alan ve G-CSF başlangıcı değişmez', function () {
  var p = paket(EGE), ilk = BK.uygula(DT.newState(VARS), null, p, { varsayilan: VARS, uid: uid }), s = JSON.parse(JSON.stringify(ilk.state));
  var pd = function (d) { return p.donors.filter(function (x) { return DT.noAnahtar(x.dno) === DT.noAnahtar(d.dno) && DT.hkAnahtar(x.hk) === DT.hkAnahtar(d.hk); })[0]; };
  var dur = function (d) { return DT.durmaBayrak(d.aciklama || '').stopped; };
  var tarihli = s.donors.filter(function (d) { return !dur(d) && d.top != null && d.sk != null && d.hastane; }), durmus = s.donors.filter(dur);
  assert.ok(tarihli.length >= 2 && durmus.length >= 2, 'uydurma veride gereken süreçler');
  var a = tarihli[0], b2 = tarihli[1], c = durmus[0], d = durmus[1], aP = pd(a), cP = pd(c);
  a.top = null; a.hastane = ''; a.asiManual = null;      // bölgede toplama tarihi ve merkez henüz yok: paketten dolar
  b2.top += 3; b2.tel = '0500 000 00 00';                // bölge farklı tarih yazmış: değişmez
  c.aciklama = ''; c.durTarih = null;                    // Türkiye’de durmuş, bölgede açıklama boş: durum yazılır
  d.aciklama = 'BÖLGENİN NOTU'; d.durTarih = null;       // bölgenin açıklaması dolu: değişmez
  var P = BK.plan(s, ilk.es, p);
  assert.deepStrictEqual([P.donor.yeni, P.donor.doldur, P.donor.alan, P.donor.durdu], [0, 2, 3, 1], JSON.stringify(P.donor));
  assert.deepStrictEqual(P.donor.alanlar, { top: 1, hastane: 1, aciklama: 1 }); assert.strictEqual(P.degisiklik, 2);
  var once = JSON.stringify(s), R = BK.uygula(s, ilk.es, p, { varsayilan: VARS, uid: uid }), bul = function (x) { return R.state.donors.filter(function (y) { return y.id === x.id; })[0]; };
  assert.strictEqual(JSON.stringify(s), once, 'girdi değişmez');
  assert.deepStrictEqual([bul(a).top, bul(a).hastane, bul(a).asiManual], [aP.top, aP.hastane, null]);
  assert.deepStrictEqual([bul(b2).top, bul(b2).tel], [b2.top, '0500 000 00 00']);
  assert.deepStrictEqual([bul(c).aciklama, bul(c).durTarih], [cP.aciklama, cP.durTarih]); assert.ok(DT.durmaBayrak(bul(c).aciklama).stopped);
  assert.strictEqual(bul(d).aciklama, 'BÖLGENİN NOTU');
  assert.strictEqual(R.state.donors.length, s.donors.length);
  assert.strictEqual(BK.plan(R.state, R.es, p).degisiklik, 0, 'ikinci yükleme hiçbir şey değiştirmez (bölgenin dolu açıklaması eksik sayılmaz)');
});

(function calis(k) {
  if (k >= testler.length) { console.log('Bölge kurulumu (bolge-kur.js) testleri: ' + gecen + ' / ' + testler.length + ' geçti'); process.exit(gecen === testler.length ? 0 : 1); return; }
  var t = testler[k];
  Promise.resolve().then(t[1]).then(function () { gecen++; console.log('  ✓ ' + t[0]); }, function (e) { console.log('  ✗ ' + t[0] + '\n    ' + (e && e.stack || e)); }).then(function () { calis(k + 1); });
})(0);
