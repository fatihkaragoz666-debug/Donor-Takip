/* “Başka bölge” testleri için UYDURMA bölge verisi (tests/bolge-yazi.test.js: Node; tests/bolge-yazi-arayuz.test.js: tarayıcı).
 * Verilen bölge yeni kurulmuş gibi hazırlanır: Orta Anadolu’nun hazır hastane listeleri boşaltılır (BK.bolgeListeleri), hastaneler, personel,
 * donörler, harcamalar, yemek kartı yüklemeleri ve eşleşme kayıtları uydurmadır ve içlerinde Orta Anadolu’ya ait hiçbir ad yoktur. Böylece
 * ekranda ya da raporda “OABKM”, “Ankara” ya da bir Ankara hastanesi çıkarsa bu veriden değil, uygulamanın yazısından gelmiştir.
 * Bölgenin adını yazan dallar çalışsın diye: donörlerin yarısı merkez ilinde, yarısı başka ilde oturur; aşıyı kendi ilinde olan, kemik iliği,
 * DLİ ve iptal edilen donör, şehir içi ve şehir dışı nakil merkezi, harcama ve yemek kartı vardır; eşleşmede Veri Kontrolü’nün sekiz
 * kuralının her birine takılan kayıt bulunur.
 *   BolgeOrnek(G, kod, T, taban) → { state, es, merkez, il, disIl } · G: modüllerin kökü (window ya da global), T: bugün (seri gün),
 *   taban: başlanacak durum (verilmezse boş durum). Etkin merkezi de ayarlar (DT.merkezAyarla).
 */
(function (root) {
  'use strict';
  // Orta Anadolu’ya ait adlar: bölgenin adı ve kodu, merkez ili, ilçeleri, bağlı merkezleri, hazır listesindeki hastaneler
  var YASAK = 'OABKM|Orta Anadolu|ORTA ANADOLU|Ankara|ANKARA|B[İi]LKENT|Bilkent|ETL[İi]K|Etlik|ONKOLOJ[İi]|Onkoloji|KEÇ[İi]ÖREN|Keçiören|ÇANKAYA|Çankaya|Kırıkkale|Kastamonu|Çorum';
  function BolgeOrnek(G, kod, T, taban) {
    var DT = G.DT, HR = G.HR, ES = G.ES, BK = G.BK;
    var s = JSON.parse(JSON.stringify(taban || DT.newState(G.DT_DEFAULT_LISTS))), M = DT.merkezVarsayilan(kod), P = ['UYDURMA PERSONEL A', 'UYDURMA PERSONEL B', 'UYDURMA PERSONEL C'];
    var il = DT.ilBaslik(M.il), ilce = M.ilceler[0] || 'MERKEZ', disIl = M.il === 'MANİSA' ? 'UŞAK' : 'MANİSA', oa = M.kod === 'OABKM';
    s.settings = s.settings || {}; s.settings.merkez = M;
    DT.merkezAyarla(M);
    // hastaneler: başka bölgede uydurma adlar; Orta Anadolu’da uygulamanın hazır listesi kalır (kendi bölgesinin yazıları değişmedi mi diye)
    if (!oa) {
      BK.bolgeListeleri(s.lists, M, G.DT_DEFAULT_LISTS);
      s.lists.hastane = [{ ad: 'ÖRNEK HASTANE A', prog: 'ÖRNEK A HASTANESİ' }, { ad: 'ÖRNEK HASTANE B', prog: 'ÖRNEK B HASTANESİ' }];
      s.lists.asiCift = ['ÖRNEK HASTANE B']; s.lists.yatis = ['ÖRNEK HASTANE A'];
      s.lists.tasAnahtar = [{ kelime: 'ÖRNEK İÇ', sehir: il }, { kelime: 'ÖRNEK DIŞ', sehir: DT.ilBaslik(disIl) }];
      s.lists.basAnahtar = [{ kelime: 'ÖRNEK İÇ', baslik: M.il }, { kelime: 'ÖRNEK DIŞ', baslik: disIl }];
    }
    var hA = oa ? s.lists.hastane[0].ad : 'ÖRNEK HASTANE A', hB = oa ? s.lists.asiCift[0] : 'ÖRNEK HASTANE B';
    s.lists.personel = P.slice();
    s.donors = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (i) {
      return Object.assign(DT.emptyDonor(), { id: 'BY' + i, hk: 'UY9' + (4100 + i) + 'P', dno: 'T77' + (5100 + i), ad: 'UYDURMA DONÖR ' + (i + 1), tel: '0 500 000 00 ' + (10 + i),
        ikamet: i % 2 ? 'MERKEZ/' + disIl : ilce + '/' + M.il, sk: T - 24 + i * 4, top: T - 9 + i * 3, yontem: i === 4 || i === 7 ? 'KEMİK İLİĞİ' : 'PERİFERİK', hastane: i % 3 ? hB : hA,
        personel: P[i % 3], tasiyan: P[(i + 1) % 3], bolge: oa ? (i % 2 ? 'MANİSA ÖRNEK NAKİL MERKEZİ' : 'ANKARA ÖRNEK NAKİL MERKEZİ') : (i % 2 ? 'ÖRNEK DIŞ NAKİL MERKEZİ' : 'ÖRNEK İÇ NAKİL MERKEZİ'),
        ulasim: i % 2 ? 'OTOBÜS' : '', konaklama: i % 2 ? 'OTEL' : '', aciklama: i === 9 ? 'İPTAL' : i === 6 || i === 8 ? 'DLİ' : '',
        asiDis: i === 1 || i === 3 || i === 5 ? { 1: true, 2: true, 3: true, 9: true, 10: true } : undefined });
    });
    s.harcama = [];
    s.donors.forEach(function (d, i) {
      [['OTOBÜS', 900 + i * 40], ['OTEL', 2400 + i * 100], ['YEMEK', 350 + i * 10]].forEach(function (h, j) {
        if (i % 2 || j === 2 || i === 6 || i === 8) s.harcama.push(HR.yeni({ id: 'BH' + i + j, tarih: d.top - 1, detay: h[0], tutar: h[1], donorId: d.id, ad: d.ad, gece: j === 1 ? 2 : null, refakatci: j === 1 ? (i % 4 === 1 ? 'VAR' : 'YOK') : '' }));
      });
    });
    s.yemekKart = [];
    s.donors.forEach(function (d, i) { [d.sk, d.top - 2, d.top].forEach(function (t, j) { s.yemekKart.push({ id: 'BK' + i + j, donorId: d.id, ad: d.ad, tel: '', tarih: t, tutar: 300 + j * 50 }); }); });
    s.ajanda = [{ id: 'A1', tarih: T + 1, saat: '09:00', not: 'UYDURMA AJANDA NOTU', personel: '' }];
    s.planNotlar = [{ id: 'P1', tarih: T + 2, not: 'UYDURMA PLAN NOTU', personel: '' }];
    // eşleşme: bölgenin kendi kayıtları; son kayıtlar Veri Kontrolü’nün dokuz kuralının her birine takılır
    var K = [];
    for (var i = 0; i < 30; i++) {
      K.push(Object.assign(ES.yeni(), { id: 'BE' + i, no: i + 1, unit: 'T7700000' + (100 + i), ad: 'UYDURMA BAĞIŞÇI ' + (i + 1), cins: ES.CINSIYET[i % 2], gvm: ES.BIZIM, kbm: ES.KBM[i % ES.KBM.length],
        devir: i % 9 === 4 ? 'Devreden GVM' : i % 9 === 7 ? 'Devir Yapılan GVM' : 'Devir Yok', devreden: i % 9 === 4 ? ES.BOLGE[2] : '', devirYapilan: i % 9 === 7 ? ES.BOLGE[5] : '',
        alim: ES.ALIM[i % 2], oran: ES.ORAN[i % 4], yas: ES.YAS[i % 2], tur: ES.TUR[i % 3], talep: T - 200 + i * 6, numune: i % 3 === 2 ? null : T - 190 + i * 6, nDurum: i % 3 === 2 ? 'Beklemede' : 'Alındı',
        durum: i % 5 === 0 ? 'Bağışçı Vazgeçti' : i % 5 === 1 ? 'Nakil' : 'Serbest', neden: i % 5 === 0 ? ES.NEDEN_VAZGECME[i % 9] : '', pers: P[i % 3], hasta: 'UY9' + (4100 + (i % 10)) + 'P' }));
    }
    var sorun = function (n, o) { Object.assign(K[n], o); };
    sorun(24, { kbm: '' }); sorun(26, { cins: '' }); sorun(27, { tur: '' }); sorun(23, { talepTx: 'UYDURMA TARİH' }); sorun(28, { numune: K[28].talep - 5, nDurum: 'Alındı' });
    sorun(29, { talep: T + 40, numune: null, nDurum: 'Beklemede' }); sorun(22, { surec: 'DTL Teslim Edildi', numune: null, nDurum: 'Beklemede' });
    sorun(21, { unit: K[20].unit, ad: K[20].ad, talep: K[20].talep, hasta: '' }); K[20].hasta = '';
    // aynı bağışçıda iki kan grubu; kan grubu, doğum / düşük; red durumu (geçici, kalıcı, tıbbi)
    K.forEach(function (r, i) { r.kb = { kan: root.KB.KAN[i % 8] }; if (r.cins === 'Kadın') { r.kb.dogum = i % 4; r.kb.dusuk = i % 2; } });
    K.forEach(function (r, i) { if (i % 5) return; r.red = ES.RED[(i / 5) % 2]; r.redT = r.talep + 4; r.redSure = r.red === ES.RED[0] ? '3' : ''; if (i % 10) { r.durum = 'Sistem İnaktivasyonu'; r.neden = ES.TIBBI; r.redAc = 'UYDURMA GEREKÇE'; } });
    return { state: s, es: { kayitlar: K, bas: DT.year(T) - 1 }, merkez: M, il: il, disIl: disIl };
  }
  BolgeOrnek.YASAK = YASAK;
  if (typeof module !== 'undefined' && module.exports) module.exports = BolgeOrnek;
  root.BolgeOrnek = BolgeOrnek;
})(typeof window !== 'undefined' ? window : this);
