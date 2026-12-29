/* Donör Takip – Veri denetimi, değişiklik kaydı ve hesap öz-testi (VD).
 *
 * Denetim · VD.denetle(c): kayıtlar kurallarla taranır. Her kural hata · uyarı · bilgi düzeyindedir, neden önemli olduğunu
 *   söyler ve etkilenen kayıtları (dokununca açılacak sayfayla) verir. Donör kaydındaki ilk on bir kural Excel’deki KONTROL
 *   sütunudur (x.issues; Excel’in sonuçlarıyla birebir sınanmıştır); diğerleri 1.0.59’da eklendi.
 * Değişiklik kaydı · VD.anlik(state) kayıtların o anki hâli; VD.farklar(eski, yeni, o) eklenen, silinen ve değişen kayıtları alan
 *   alan verir. Kayıtlar zincirlenir: her kayıt bir öncekinin SHA-256 özetini taşır (VD.zincir); sonradan silinen ya da
 *   değiştirilen kayıt VD.zincirDenetle ile fark edilir.
 * Öz-test · VD.ozTest(): uydurma (gerçek olmayan) verilerle hesaplar çalıştırılır; sonuçlar, uygulamanın yazılı kurallarından elle
 *   çıkarılmış beklenen değerlerle karşılaştırılır. Uygulamanın bu cihazda doğru hesapladığını gösterir.
 */
(function (root) {
  'use strict';
  var DT = root.DT, VD = {};
  var S = DT.S, xtrim = DT.xtrim, fold = DT.fold;

  /* ================= VERİ DENETİMİ ================= */
  VD.SEVIYE = [['hata', 'Hata', '#A3262A'], ['uyari', 'Uyarı', '#c2410c'], ['bilgi', 'Bilgi', '#2F6FB0']];
  VD.ALAN = [['donor', 'Donör kaydı'], ['takip', 'Süreç takibi'], ['mali', 'Mali işler'], ['mesai', 'Personel mesai'], ['eslesme', 'Eşleşme']];
  VD.TARIH_ALT = DT.serial(2015, 1, 1);
  VD.TARIH_UST = 400;      // bugünden bu kadar gün sonrası olağan dışı
  VD.TAKILI = 60;          // sağlık kontrolünden bu kadar gün sonra toplama tarihi yoksa süreç ilerlemiyor
  VD.MESAI_UZUN = 960;     // günlük brüt çalışma (dk) bunu aşarsa uyarı
  VD.TARIH_ALAN = [['sk', 'Sağlık kontrolü'], ['top', 'Toplama'], ['asiManual', 'Aşı (elle)'], ['sonIzlemManual', 'Son izlem (elle)'],
    ['idmBas', 'IDM başlangıç'], ['idmBit', 'IDM bitiş'], ['durTarih', 'Süreç durma']];
  // Excel’deki KONTROL sütunu: x.issues metni → kural
  VD.KONTROL = [
    ['k_yontem', 'Yöntem yok', 'uyari', 'Yöntem girilmemiş', 'Aşı günleri, kemik iliği ayrımı ve raporlar yönteme göre hesaplanır.'],
    ['k_hastane', 'Hastane yok', 'uyari', 'Hastane girilmemiş', 'Görevler, aşı saatleri ve hastane istatistikleri hastaneye göre çıkar.'],
    ['k_nakil', 'Nakil merkezi yok', 'uyari', 'Toplama tarihi var, nakil merkezi yok', 'Ürün taşıma görevi ve gideceği şehir nakil merkezinden bulunur.'],
    ['k_personel', 'Personel listede yok', 'uyari', 'Personel listede yok', 'Listede olmayan ad programda ve iş yükünde ayrı bir kişi gibi sayılır.'],
    ['k_tasiyan', 'Taşıyan personel listede yok', 'uyari', 'Taşıyan personel listede yok', 'Taşıma istatistiği ve program yanlış kişiye yazılabilir.'],
    ['k_skTop', 'Sağlık kontrolü toplamadan sonra', 'hata', 'Sağlık kontrolü toplamadan sonra', 'Tarihlerden biri yanlış girilmiş olabilir; süreç aşamaları ve süreler bozulur.'],
    ['k_skAsi', 'Sağlık kontrolü aşıdan sonra', 'hata', 'Sağlık kontrolü aşıdan sonra', 'Aşı sağlık kontrolünden sonra başlar; tarihlerden biri yanlış olabilir.'],
    ['k_asiTop', 'Aşı toplamadan sonra', 'hata', 'Aşı toplamadan sonra', 'Aşı toplamadan önceki günlerde yapılır; elle girilen aşı tarihi yanlış olabilir.'],
    ['k_izlem', 'Son izlem toplamadan önce', 'hata', 'Son izlem toplamadan önce', 'Son izlem toplamadan sonradır; elle girilen tarih yanlış olabilir.'],
    ['k_idmSira', 'IDM bitişi başlangıçtan önce', 'hata', 'IDM bitişi başlangıçtan önce', 'IDM aralığı ters girilmiş; takvim ve IDM listesi yanlış gösterir.'],
    ['k_idmIsaret', 'IDM tarihi var, işaret yok', 'uyari', 'IDM tarihi var, IDM işareti yok', 'İşaretsiz kayıt IDM takip listesine girmez.']
  ];
  VD.KURAL = [
    ['tarih', 'donor', 'hata', 'Olağan dışı tarih', 'Yıl ya da ay yanlış yazılmış olabilir (ör. 2062). Takvim, görevler ve raporlar bu tarihe göre hesaplanır.'],
    ['kimlik', 'donor', 'uyari', 'Hasta kodu ya da ad soyad eksik', 'Kayıt eşleşme, harcama ve yemek kartı kayıtlarına bağlanamaz; raporlarda tanınmaz.'],
    ['dno', 'donor', 'uyari', 'Aynı donör numarası iki açık süreçte', 'Aynı donör iki kez girilmiş olabilir; görevler ve sayılar ikiye katlanır. Yeniden sürece girişte eski kaydın açıklamasında durum (erteleme vb.) yazmalıdır.'],
    ['telefon', 'donor', 'uyari', 'Telefon numarası hatalı görünüyor', 'Hane sayısı eksik ya da fazla: donöre ulaşılamayabilir, yemek kartı yüklemesi eşleşmeyebilir.'],
    ['mukerrer', 'donor', 'hata', 'Aynı süreç iki kez kayıtlı', 'Donör numarası, hasta kodu ve tarihleri aynı kayıtlar: görevler, sayılar ve harcamalar ikiye katlanır. Fazla olan kaydı silin.'],
    ['dnoAd', 'donor', 'hata', 'Aynı donör numarası farklı ad soyadla', 'Donör numarası kişiye özeldir: kayıtlar karışmış olabilir. Yanlış olan kaydın numarasını ya da adını düzeltin.'],
    ['kisiNo', 'donor', 'uyari', 'Bir kişide birden çok donör numarası', 'Aynı kişi olarak bağlı süreçlerde numaralar ya da aynı numaranın yazılışı (son iki hane) farklı: biri yanlış yazılmış olabilir.'],
    ['dnoBicim', 'donor', 'uyari', 'Donör numarası biçimi', 'Donör numarası bir harf ve 14 rakamdır. Yanlış yazılan numara süreci donörün öteki süreçlerinden ve eşleşme kaydından ayırır.'],
    ['dnoBos', 'donor', 'uyari', 'Donör numarası yok', 'Numara kişiyi belirler: girilmezse süreç donörün öteki süreçleriyle ve eşleşme kaydıyla birleşmez.'],
    ['ayniAd', 'donor', 'bilgi', 'Aynı ad soyad başka donör numarasıyla', 'Numara kişiye özel olduğu için farklı kişiler sayılır. Numara yanlış yazılmışsa düzeltin; farklı kişilerse donör sayfasında “Kayıtları gör › Farklı kişiler” deyin, uyarı kalkar.'],
    ['dliYontem', 'donor', 'uyari', 'Açıklamada DLİ yazıyor, yöntem DLİ değil', 'DLİ toplamada aşı yapılmaz; yöntem DLİ yapılmazsa aşı planlanabilir ve toplama periferik sayılır.'],
    ['skEksik', 'takip', 'uyari', 'Toplama yapılmış, sağlık kontrolü tarihi yok', 'Süreç aşamaları ve sağlık kontrolü → toplama süresi hesaplanamaz.'],
    ['takili', 'takip', 'uyari', 'Süreç ilerlemiyor', 'Sağlık kontrolünün üzerinden ' + VD.TAKILI + ' günden uzun süre geçmiş, toplama tarihi ve durum yok: süreç durduysa açıklamaya yazın, sürüyorsa tarihi girin.'],
    ['izlem', 'takip', 'uyari', 'Son izlem işi gecikmiş', 'Donörle görüşme işaretlenmemiş ya da sonuç paylaşımı / evrak arşivi son izlemden ' + DT.IZLEM_GEC + ' günden uzun süredir bekliyor.'],
    ['gunici', 'takip', 'bilgi', 'Gün içi takipte yarım kalan iş', 'Başlangıcı işaretlenip bitişi ya da teslimi işaretlenmemiş (son 30 gün); süre istatistiğine girmez.'],
    ['hrEslesmeyen', 'mali', 'uyari', 'Harcama satırı donöre bağlı değil', 'Donör, il ve durum kırılımlarına girmez; yalnız toplamda görünür.'],
    ['hrTutar', 'mali', 'hata', 'Harcama tutarı sıfır ya da eksi', 'Tutar yanlış girilmiş olabilir; toplamları ve ortalamaları bozar.'],
    ['hrTarih', 'mali', 'uyari', 'Harcama tarihi yok ya da olağan dışı', 'Yıl, ay ve dönem raporlarına girmez ya da yanlış döneme yazılır.'],
    ['ykEslesmeyen', 'mali', 'uyari', 'Yemek kartı yüklemesi donörle eşleşmedi', 'Donör toplamlarına girmez; aşaması yalnız açıklamadan tahmin edilir.'],
    ['msCakisma', 'mesai', 'hata', 'Mesai saatleri çakışıyor', 'Aynı günde üst üste binen giriş–çıkış aralıkları: çalışma süresi fazla sayılır.'],
    ['msEksik', 'mesai', 'uyari', 'Giriş ya da çıkış saati eksik', 'Yarım aralık hesaba girmez; günün süresi eksik çıkar.'],
    ['msUzun', 'mesai', 'uyari', 'Günlük çalışma 16 saati aşıyor', 'Saat yanlış girilmiş olabilir (ör. 08:00 yerine 20:00); fazla mesai şişer.']
  ];
  // Türkiye telefon numarası: 5XX / 2XX-4XX (10 hane), başında 0 (11) ya da 90 (12). Bir alanda birden çok numara olabilir.
  VD.telefonOk = function (tel) {
    var parca = S(tel).split(/[\/,;]|\s+veya\s+|\s+ve\s+/i).map(function (p) { return p.replace(/\D/g, ''); }).filter(function (p) { return p.length > 0; });
    if (!parca.length) return true;
    return parca.every(function (p) {
      if (p.length === 12 && p.slice(0, 2) === '90') p = p.slice(2);
      else if (p.length === 11 && p[0] === '0') p = p.slice(1);
      return p.length === 10 && /^[2-5]/.test(p);
    });
  };
  var tl = function (v) { return (+v || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ₺'; };
  var sureYaz = function (dk) { return Math.floor(dk / 60) + ' sa' + (dk % 60 ? ' ' + (dk % 60) + ' dk' : ''); };

  /** c: { state, D, today, pool?, hrows?, yrows?, es? } → { kurallar, say, donor, temiz, temizOran, kontrol } */
  VD.denetle = function (c) {
    var st = c.state, t = c.today, D = c.D || [], R = {}, sira = [];
    var kural = function (id, alan, sev, ad, neden) { var k = { id: id, alan: alan, sev: sev, ad: ad, neden: neden, kayitlar: [] }; R[id] = k; sira.push(k); return k; };
    var ekle = function (id, etiket, detay, git, ref) { R[id].kayitlar.push({ etiket: etiket, detay: detay || '', git: git || '', ref: ref || null }); };
    var KMAP = {};
    VD.KONTROL.forEach(function (k) { KMAP[k[1]] = k[0]; });
    // sıra: donör kaydı (Excel KONTROL + yeni), süreç takibi, mali işler, mesai, eşleşme
    VD.KONTROL.forEach(function (k) { kural(k[0], 'donor', k[2], k[3], k[4]).excel = true; });
    VD.KURAL.forEach(function (k) { kural(k[0], k[1], k[2], k[3], k[4]); });
    var adli = function (x) { return (S(x.d.hk) + S(x.d.ad)).length > 0; };
    var et = function (x) { return [xtrim(x.d.hk), xtrim(x.d.ad)].filter(Boolean).join(' · '); };
    var gd = function (x) { return '/donor/' + x.d.id; };
    var acik = {}, muk = {};
    D.forEach(function (x) {
      var d = x.d;
      if (!adli(x)) return;
      (x.issues || []).forEach(function (s) {
        var k = KMAP[s]; if (!k) return;
        var dt = k === 'k_skTop' ? 'sağlık kontrolü ' + DT.fmt(d.sk) + ' · toplama ' + DT.fmt(d.top) : k === 'k_skAsi' ? 'sağlık kontrolü ' + DT.fmt(d.sk) + ' · aşı ' + DT.fmt(x.asi) :
          k === 'k_asiTop' ? 'aşı ' + DT.fmt(x.asi) + ' · toplama ' + DT.fmt(d.top) : k === 'k_izlem' ? 'son izlem ' + DT.fmt(x.sonIzlem) + ' · toplama ' + DT.fmt(d.top) :
          k === 'k_idmSira' ? DT.fmt(d.idmBas) + ' – ' + DT.fmt(d.idmBit) : k === 'k_personel' ? xtrim(d.personel) : k === 'k_tasiyan' ? xtrim(d.tasiyan) : '';
        ekle(k, et(x), dt, gd(x), d.id);
      });
      var bad = VD.TARIH_ALAN.filter(function (a) { var v = d[a[0]]; return typeof v === 'number' && (v < VD.TARIH_ALT || v > t + VD.TARIH_UST); });
      if (bad.length) ekle('tarih', et(x), bad.map(function (a) { return a[1] + ' ' + DT.fmt(d[a[0]]); }).join(' · '), gd(x), d.id);
      if (!xtrim(d.hk) || !xtrim(d.ad)) ekle('kimlik', et(x), !xtrim(d.hk) ? 'hasta kodu yok' : 'ad soyad yok', gd(x), d.id);
      if (xtrim(d.tel) && !VD.telefonOk(d.tel)) ekle('telefon', et(x), xtrim(d.tel), gd(x), d.id);
      if (x.dupAd) ekle('ayniAd', et(x), x.adN + ' kayıtta aynı ad soyad · başka donör numarası', gd(x), d.id);
      if (!xtrim(d.dno)) ekle('dnoBos', et(x), 'donör numarası yok', gd(x), d.id);
      else if (!DT.donorNoBicim(d.dno)) ekle('dnoBicim', et(x), 'donör no ' + xtrim(d.dno), gd(x), d.id);
      if (x.noAdFarkli) ekle('dnoAd', et(x), 'donör no ' + xtrim(d.dno) + ' başka adla da kayıtlı', gd(x), d.id);
      if (x.noCakisma) ekle('kisiNo', et(x), 'aynı kişide farklı numaralar', gd(x), d.id);
      else if (x.noYazim) ekle('kisiNo', et(x), 'donör no ' + xtrim(d.dno) + ' başka kayıtta farklı yazılmış (ilk 12 rakam aynı)', gd(x), d.id);
      var mk = VD.mukerrerAnahtar(d, x);
      if (mk) (muk[mk] = muk[mk] || []).push(x);
      // açık süreç: durmamış, toplaması bugün, ileride ya da tarihsiz; DLİ (ikinci bağış) ayrı süreçtir
      var k = fold(xtrim(d.dno)).replace(/\s+/g, '');
      if (k.length >= 6 && !x.stopped && !x.dli && (d.top == null || d.top >= t)) (acik[k] = acik[k] || []).push(x);
      if (x.stopped) return;
      if (x.dliSoz && !x.dliY && !x.kem) ekle('dliYontem', et(x), 'yöntem ' + (xtrim(d.yontem) || 'girilmemiş') + (d.top != null ? ' · toplama ' + DT.fmt(d.top) : '') + (x.asi != null ? ' · aşı ' + DT.fmt(x.asi) : ''), gd(x), d.id);
      if (d.top != null && d.top <= t && d.sk == null) ekle('skEksik', et(x), 'toplama ' + DT.fmt(d.top), gd(x), d.id);
      if (d.top == null && d.sk != null && d.sk < t - VD.TAKILI) ekle('takili', et(x), 'sağlık kontrolü ' + DT.fmt(d.sk) + ' · ' + (t - d.sk) + ' gün önce', gd(x), d.id);
      if (x.sonIzlem != null && x.sonIzlem < t && DT.izlemTakipte(st, x)) {
        var ir = DT.izlem(st, x, t), eks = [];
        if (ir.gDurum === 'yapilmadi') eks.push('görüşme işaretlenmedi');
        if (ir.gecen > DT.IZLEM_GEC) { if (ir.p == null) eks.push('sonuç paylaşımı'); if (ir.a == null) eks.push('evrak arşivi'); }
        if (eks.length) ekle('izlem', et(x), 'son izlem ' + DT.fmt(x.sonIzlem) + ' · ' + eks.join(', '), '/takip/sonizlem', d.id);
      }
    });
    Object.keys(muk).forEach(function (k) {
      var L = muk[k]; if (L.length < 2) return;
      L.forEach(function (x) { ekle('mukerrer', et(x), 'aynı süreç ' + L.length + ' kayıtta' + (x.d.sk != null ? ' · SK ' + DT.fmt(x.d.sk) : '') + (x.d.top != null ? ' · toplama ' + DT.fmt(x.d.top) : ''), gd(x), x.d.id); });
    });
    Object.keys(acik).forEach(function (k) {
      var L = acik[k]; if (L.length < 2) return;
      L.forEach(function (x) { ekle('dno', et(x), 'donör no ' + xtrim(x.d.dno) + ' · ' + L.length + ' açık kayıt', gd(x), x.d.id); });
    });
    // gün içi takip: son 30 günde (dün dahil) başlanıp bitirilmemiş iş
    var GT = { sk: 'sağlık kontrolü', top: 'toplama', tas: 'ürün taşıma' };
    if (c.pool && DT.giIlkIsaret) {
      var ilk = DT.giIlkIsaret(st), from = ilk == null ? null : Math.max(ilk, t - 30), to = t - 1;
      if (from != null && to >= from) DT.giKayitlar(st, D, c.pool, from, to, { gun: t, dk: 0 }).forEach(function (k) {
        if (!/bitiş|Bitiş|Teslim işaretlenmedi|Başlangıç işaretlenmedi/.test(S(k.durum))) return;
        ekle('gunici', [xtrim(k.hk), xtrim(k.ad)].filter(Boolean).join(' · '), DT.fmt(k.tarih) + ' · ' + (GT[k.tur] || k.tur) + ' · ' + S(k.durum).replace(/^.* · /, ''), '/gunici', k.x.d.id);
      });
    }
    // mali işler
    (c.hrows || []).forEach(function (o) {
      var r = o.r, e = (r.tarih != null ? DT.fmt(r.tarih) + ' · ' : '') + S(r.detay) + ' · ' + tl(o.tutar);
      if (!o.x) ekle('hrEslesmeyen', e, xtrim(r.ad) ? 'adı: ' + xtrim(r.ad) : 'donör seçilmemiş', '/harcama/kayitlar', r.id);
      if (!(o.tutar > 0)) ekle('hrTutar', e, '', '/harcama/kayitlar', r.id);
      if (r.tarih == null || r.tarih < VD.TARIH_ALT || r.tarih > t + 31) ekle('hrTarih', e, r.tarih == null ? 'tarih yok' : 'tarih ' + DT.fmt(r.tarih), '/harcama/kayitlar', r.id);
    });
    (c.yrows || []).forEach(function (o) {
      if (o.x) return;
      var r = o.r;
      ekle('ykEslesmeyen', (r.tarih != null ? DT.fmt(r.tarih) + ' · ' : '') + xtrim(r.ad) + ' · ' + tl(o.tutar), o.asama ? 'aşama açıklamadan: ' + o.asama : '', '/harcama/yemek', r.id);
    });
    // personel mesai
    var msGun = 0, MS = root.MS;
    if (MS && st.mesai && st.mesai.gun) {
      var mc = MS.ctx(st, t);
      Object.keys(mc.m.gun).map(Number).sort(function (a, b) { return a - b; }).forEach(function (s) {
        var g = mc.m.gun[s];
        Object.keys(g).forEach(function (p) {
          var rec = g[p]; if (!rec || !rec.a || !rec.a.length) return;
          msGun++;
          var r = MS.gun(mc, s, p, rec), e = p + ' · ' + DT.fmt(s), git = '/mesai/gun/' + s;
          if (r.cakisma) ekle('msCakisma', e, MS.aralikYazi(rec), git, null);
          if (r.eksikGiris) ekle('msEksik', e, MS.aralikYazi(rec), git, null);
          if (r.brut > VD.MESAI_UZUN) ekle('msUzun', e, sureYaz(r.brut), git, null);
        });
      });
    }
    // eşleşme (Eşleşme › Veri Kontrolü ile aynı)
    var esN = 0, ES = root.ES;
    if (ES && c.es && c.es.kayitlar && c.es.kayitlar.length) {
      esN = c.es.kayitlar.length;
      ES.kontrol(c.es, t).forEach(function (k) {
        kural('es_' + k.k, 'eslesme', 'uyari', k.ad, k.ne);
        k.list.forEach(function (r) { ekle('es_' + k.k, [xtrim(r.unit), xtrim(r.ad)].filter(Boolean).join(' · ') || 'eşleşme kaydı', r.talep != null && typeof r.talep === 'number' ? 'talep ' + DT.fmt(r.talep) : S(r.talepTx), '/es/kontrol', r.id); });
      });
    }
    var say = { hata: 0, uyari: 0, bilgi: 0 }, sorunlu = {};
    sira.forEach(function (k) {
      say[k.sev] += k.kayitlar.length;
      if (k.sev !== 'bilgi' && (k.alan === 'donor' || k.alan === 'takip')) k.kayitlar.forEach(function (r) { if (r.ref) sorunlu[r.ref] = 1; });
    });
    var ad = D.filter(adli), temiz = ad.filter(function (x) { return !sorunlu[x.d.id]; }).length;
    return { kurallar: sira, say: say, donor: ad.length, temiz: temiz, temizOran: ad.length ? temiz / ad.length : null, tarih: t,
      kontrol: { donor: ad.length, harcama: (c.hrows || []).length, yemek: (c.yrows || []).length, mesai: msGun, eslesme: esN } };
  };

  /* ================= KAYIT ÖNCESİ DENETİM (donör formu) =================
   * hata: kaydı engeller (olağan dışı tarih) · uyari: kaydetmeden önce gösterilir, “Yine de kaydet” ile geçilebilir.
   * d: kaydedilecek donör · x: d’nin türetilmiş hâli · D: diğer kayıtlar (türetilmiş) · eski: formdan önceki hâl (yoksa yeni kayıt) */
  // aynı süreç: donör numarası (yoksa ad soyad), hasta kodu ve iki tarih aynı
  VD.mukerrerAnahtar = function (d, x) {
    var no = x && x.noK != null ? x.noK : DT.noAnahtar(d.dno), ad = DT.adAnahtar(d.ad);
    if (!no && !ad) return '';
    return [no ? 'n' + no : 'a' + ad, fold(xtrim(d.hk)).replace(/\s+/g, ''), d.sk == null ? '' : d.sk, d.top == null ? '' : d.top].join('|');
  };
  VD.formDenetle = function (d, x, D, today, eski) {
    var hata = [], uyari = [];
    VD.TARIH_ALAN.forEach(function (a) {
      var v = d[a[0]];
      if (typeof v === 'number' && (v < VD.TARIH_ALT || v > today + VD.TARIH_UST)) hata.push(a[1] + ' tarihi olağan dışı: ' + DT.fmt(v) + ' (yıl yanlış yazılmış olabilir)');
    });
    var eskiX = eski ? eski.issues || [] : [];
    (x.issues || []).forEach(function (s) {
      if (eskiX.indexOf(s) >= 0) return;   // kayıtta zaten olan not yeniden sorulmaz
      var k = VD.KONTROL.filter(function (q) { return q[1] === s; })[0];
      if (k && k[2] === 'hata') uyari.push(k[3] + ': ' + k[4]);
    });
    if (xtrim(d.tel) && !VD.telefonOk(d.tel) && !(eski && eski.d && xtrim(eski.d.tel) === xtrim(d.tel))) uyari.push('Telefon numarası hatalı görünüyor: ' + xtrim(d.tel));
    // aynı hasta kodu ya da donör no başka bir açık kayıtta
    var k = function (v) { return fold(xtrim(v)).replace(/\s+/g, ''); }, hk = k(d.hk), dn = k(d.dno);
    // donör numarası kişiye özel: aynı süreç ikinci kez girilemez; numara başka adla ya da ad başka numarayla kayıtlıysa sorulur
    var eD = eski && eski.d, nk = DT.noAnahtar(d.dno), ak = DT.adAnahtar(d.ad);
    var degisti = function (f) { return !eD || k(eD[f]) !== k(d[f]); };
    var oteki = (D || []).filter(function (y) { return y.d.id !== d.id; });
    var tek = function (a) { var o = []; a.forEach(function (v) { if (v && o.indexOf(v) < 0) o.push(v); }); return o; };
    var mkA = VD.mukerrerAnahtar(d, { noK: nk });
    if (mkA && (!eD || degisti('dno') || degisti('hk') || degisti('ad') || eD.sk !== d.sk || eD.top !== d.top)) {
      var mk = oteki.filter(function (y) { return VD.mukerrerAnahtar(y.d, y) === mkA; });
      if (mk.length) hata.push('Bu süreç zaten kayıtlı: ' + mk.slice(0, 2).map(function (y) {
        return [xtrim(y.d.hk), xtrim(y.d.ad), y.d.sk != null ? 'SK ' + DT.fmt(y.d.sk) : '', y.d.top != null ? 'toplama ' + DT.fmt(y.d.top) : ''].filter(Boolean).join(' · ');
      }).join('; ') + '. Aynı kaydı iki kez girmeyin; yeni bir süreçse tarihlerini girin.');
    }
    if (nk && (degisti('dno') || degisti('ad'))) {
      var baskaAd = tek(oteki.filter(function (y) { return y.noK === nk && DT.adAnahtar(y.d.ad) && DT.adAnahtar(y.d.ad) !== ak; }).map(function (y) { return xtrim(y.d.ad); }));
      if (baskaAd.length) uyari.push('Bu donör numarası başka adla kayıtlı: ' + baskaAd.join(', ') + '. Numara kişiye özeldir: numara ya da ad yanlış yazılmış olabilir.');
      var baskaNo = ak ? tek(oteki.filter(function (y) { return DT.adAnahtar(y.d.ad) === ak && y.noK && y.noK !== nk; }).map(function (y) { return xtrim(y.d.dno); })) : [];
      if (baskaNo.length) uyari.push('Aynı ad soyad başka donör numarasıyla kayıtlı: ' + baskaNo.join(', ') + '. Farklı kişiyse sorun yok; aynı kişiyse numara yanlış yazılmış olabilir.');
      var yazim = DT.donorNoBicim(d.dno) ? tek(oteki.filter(function (y) { return y.noK === nk; }).map(function (y) { return DT.noTam(y.d.dno); })).filter(function (v) { return v !== DT.noTam(d.dno); }) : [];
      if (yazim.length && degisti('dno')) uyari.push('Bu donör numarası kayıtlarda farklı yazılmış: ' + yazim.join(', ') + ' (ilk 12 rakam aynı, son haneler farklı). Doğru olanı yazın.');
    }
    if (xtrim(d.dno) && !DT.donorNoBicim(d.dno) && degisti('dno')) uyari.push('Donör numarası bir harf ve 14 rakam olmalı: ' + xtrim(d.dno) + '.');
    if (!xtrim(d.dno) && (!eD || xtrim(eD.dno))) uyari.push('Donör numarası girilmedi: süreç donörün öteki süreçleriyle ve eşleşme kaydıyla birleşmez.');
    if (!x.stopped && !x.dli) {
      var ayni = (D || []).filter(function (y) {
        if (y.d.id === d.id || y.stopped || y.dli || (y.d.top != null && y.d.top < today)) return false;
        return (hk.length >= 4 && k(y.d.hk) === hk) || (dn.length >= 6 && k(y.d.dno) === dn);
      });
      if (ayni.length && !(eski && eski.d && k(eski.d.hk) === hk && k(eski.d.dno) === dn)) {
        uyari.push('Aynı hasta kodu ya da donör numarası açık bir kayıtta daha var: ' + ayni.slice(0, 3).map(function (y) { return [xtrim(y.d.hk), xtrim(y.d.ad)].filter(Boolean).join(' · '); }).join('; ') +
          '. Mükerrer kayıt olmasın.');
      }
    }
    return { hata: hata, uyari: uyari };
  };

  /* ================= DEĞİŞİKLİK KAYDI ================= */
  VD.TUR = { donor: 'Donör', izlem: 'Son izlem işareti', atama: 'Personel ataması', gunici: 'Gün içi işareti', harcama: 'Harcama', ekkons: 'Ek konsültasyon',
    mesai: 'Mesai', liste: 'Liste', eslesme: 'Eşleşme', olay: 'İşlem' };
  VD.IS = { ekle: 'Eklendi', sil: 'Silindi', degis: 'Değişti', toplu: 'Toplu değişiklik', olay: 'İşlem' };
  VD.DONOR_ALAN = { hk: 'Hasta kodu', dno: 'Donör no', ad: 'Ad soyad', tel: 'Telefon', ikamet: 'İkamet', sk: 'Sağlık kontrolü', yontem: 'Yöntem', hastane: 'Hastane',
    aciklama: 'Açıklama', asiManual: 'Aşı (elle)', top: 'Toplama', bolge: 'Nakil merkezi', personel: 'Personel', sonIzlemManual: 'Son izlem (elle)', ulasim: 'Ulaşım',
    konaklama: 'Konaklama', tasiyan: 'Taşıyan', bolgePers: 'Bölge personeli', idm: 'IDM', idmBas: 'IDM başlangıç', idmBit: 'IDM bitiş', durTarih: 'Süreç durma',
    asiDis: 'Şehir dışı aşı', kisi: 'Aynı kişi kodu' };
  VD.TARIHLI = { sk: 1, top: 1, asiManual: 1, sonIzlemManual: 1, idmBas: 1, idmBit: 1, durTarih: 1, g: 1, p: 1, a: 1, tarih: 1, talep: 1, devirT: 1, numune: 1, randevuT: 1, dtlT: 1, num2T: 1, bas: 1, bit: 1 };
  VD.ISARET_ALAN = { g: 'Görüşme', p: 'Sonuç paylaşıldı', a: 'Evrak arşivlendi' };
  // eşleşme kaydına uygulamada eklenen alanlar (ötekiler alan adıyla yazılır)
  VD.ES_ALAN = { surec: 'Donör süreci', randevuT: 'Randevu alındı tarihi', dtlT: 'DTL teslim tarihi', tip: 'Donör tipi', gorus: 'Görüş', nakil: 'Nakil planlama', hasta: 'Hasta kodu',
    numPers: 'Numune alan personel', num2: 'İkinci numune nedeni', num2T: 'İkinci numune tarihi' };
  if (root.KB) root.KB.ALANLAR.forEach(function (a) { VD.ES_ALAN['kb.' + a[0]] = a[1]; });   // kişi bilgileri (T.C. no son 4 haneyle: KB.duz)
  // eşleşme kaydının nakil planları değişiklik kaydına okunur özetle yazılır: satır sayısı, iptal edilen, güncel plan
  VD.npOzet = function (v) {
    if (!Array.isArray(v)) return v;
    if (!v.length) return 'plan yok';
    var iptal = v.filter(function (p) { return p && p.iptal; }).length, son = null, sk = -Infinity;
    v.forEach(function (p, i) { if (!p || p.iptal) return; var k = p.t != null ? +p.t : i; if (k >= sk) { sk = k; son = p; } });
    var tarih = son && typeof son.muayene === 'number' ? DT.fmt(son.muayene) : '';
    // izin belgesi: kaç satırda var, son kaydedilenin zamanı (belge değişince özet de değişir)
    var izin = v.filter(function (p) { return p && p.izin; }), izt = izin.reduce(function (m, p) { return Math.max(m, +p.izin.t || 0); }, 0);
    var izs = izt ? new Date(izt) : null, iki = function (n) { return (n < 10 ? '0' : '') + n; };
    return v.length + ' satır' + (iptal ? ' (' + iptal + ' iptal)' : '') + (son ? ' · güncel: ' + (S(son.yapan) || '—') + (tarih ? ', muayene ' + tarih : '') + (S(son.il) ? ', ' + S(son.il) : '') : '') +
      (izin.length ? ' · izin belgesi ' + izin.length + (izs ? ' (son ' + iki(izs.getDate()) + '.' + iki(izs.getMonth() + 1) + ' ' + iki(izs.getHours()) + ':' + iki(izs.getMinutes()) + ')' : '') : '');
  };
  VD.GI_ALAN = { a: 'Başladı / yapıldı / alındı', b: 'Bitti / teslim edildi', p: 'Planlanan saat' };
  VD.SINIR = 60;   // tek kayıtta bundan çok kalem değişirse tek “toplu değişiklik” satırı yazılır

  var js = function (v) { return JSON.stringify(v === undefined ? null : v); };
  var harita = function (dizi, f) { var m = {}; (dizi || []).forEach(function (r) { if (r && r.id != null) m[r.id] = js(f ? f(r) : r); }); return m; };
  // donörün kendi geçmişi (d.gecmis) değişiklik kaydına ayrıca yazılmaz: değişikliğin kendisi zaten kaydedilir
  var gecmissiz = function (r) { if (!r.gecmis) return r; var c = {}; Object.keys(r).forEach(function (k) { if (k !== 'gecmis') c[k] = r[k]; }); return c; };
  var nesne = function (o) { var m = {}; Object.keys(o || {}).forEach(function (k) { m[k] = js(o[k]); }); return m; };
  /** izlenen koleksiyonlar: tür → { anahtar: JSON } */
  VD.anlik = function (state, es) {
    var A = {
      donor: harita(state.donors, gecmissiz), izlem: nesne(state.izlem), atama: nesne(state.overrides), gunici: nesne(state.isTakip),
      harcama: harita(state.harcama), ekkons: harita(state.ekKons), mesai: {}, liste: nesne(state.lists)
    };
    var g = state.mesai && state.mesai.gun || {};
    Object.keys(g).forEach(function (s) { Object.keys(g[s] || {}).forEach(function (p) { if (g[s][p]) A.mesai[s + '|' + p] = js(g[s][p]); }); });
    if (es) A.eslesme = VD.anlikEs(es);
    return A;
  };
  VD.anlikEs = function (es) { return harita(es && es.kayitlar, root.KB ? root.KB.duz : null); };
  // iki nesnenin alan alan farkı: [[alan, eski, yeni]]
  VD.alanFark = function (a, b) {
    var out = [], k = {};
    if (a && typeof a === 'object' && !Array.isArray(a) && b && typeof b === 'object' && !Array.isArray(b)) {
      Object.keys(a).concat(Object.keys(b)).forEach(function (q) { k[q] = 1; });
      Object.keys(k).forEach(function (q) {
        if (q === 'id') return;
        var x = a[q], y = b[q];
        if ((x == null || x === '') && (y == null || y === '')) return;
        if (js(x) === js(y)) return;
        if (q === 'nakil' && (Array.isArray(x) || Array.isArray(y))) out.push([q, x == null ? null : VD.npOzet(x), y == null ? null : VD.npOzet(y)]);
        else out.push([q, kisalt(x), kisalt(y)]);
      });
    } else if (js(a) !== js(b)) out.push(['', kisalt(a), kisalt(b)]);
    return out;
  };
  function kisalt(v) {
    if (v == null) return null;
    if (typeof v === 'object') { var s = JSON.stringify(v); return s.length > 300 ? s.slice(0, 299) + '…' : v; }
    if (typeof v === 'string' && v.length > 300) return v.slice(0, 299) + '…';
    return v;
  }
  /** eski, yeni: VD.anlik · o: { t, k (kullanıcı), c (cihaz), kay (kaynak), etiket(tur, id, eskiNesne, yeniNesne) } → kayıt satırları */
  VD.farklar = function (eski, yeni, o) {
    var out = [], sayac = {};
    Object.keys(yeni).forEach(function (tur) {
      var E = eski[tur], Y = yeni[tur];
      if (!E) return;   // bu tür önceki anlıkta yoktu (ör. eşleşme sonradan yüklendi): fark sayılmaz
      var anah = {};
      Object.keys(E).forEach(function (q) { anah[q] = 1; }); Object.keys(Y).forEach(function (q) { anah[q] = 1; });
      Object.keys(anah).forEach(function (id) {
        var a = E[id], b = Y[id];
        if (a === b) return;
        var A = a != null ? JSON.parse(a) : null, B = b != null ? JSON.parse(b) : null, is = a == null ? 'ekle' : b == null ? 'sil' : 'degis';
        var f = is === 'degis' ? VD.alanFark(A, B) : [];
        if (is === 'degis' && !f.length) return;
        if (tur === 'liste') f = f.map(function (z) { return [z[0], listeOzet(z[1]), listeOzet(z[2])]; });
        var k = tur + '|' + is; sayac[k] = (sayac[k] || 0) + 1;
        out.push({ t: o.t, k: o.k || '', c: o.c || '', kay: o.kay || '', tur: tur, id: id, et: o.etiket ? o.etiket(tur, id, A, B) : id, is: is,
          f: is === 'ekle' ? alanlar(B) : is === 'sil' ? alanlar(A) : f });
      });
    });
    if (out.length > VD.SINIR) {
      var metin = Object.keys(sayac).sort().map(function (k) { var p = k.split('|'); return sayac[k] + ' ' + (VD.TUR[p[0]] || p[0]).toLocaleLowerCase('tr') + ' ' + VD.IS[p[1]].toLocaleLowerCase('tr'); }).join(' · ');
      return [{ t: o.t, k: o.k || '', c: o.c || '', kay: o.kay || '', tur: 'olay', id: '', et: o.kay || 'Toplu değişiklik', is: 'toplu', f: [['', null, metin]], adet: out.length }];
    }
    return out;
  };
  function alanlar(v) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return v == null ? [] : [['', null, kisalt(v)]];
    return Object.keys(v).filter(function (q) { return q !== 'id' && v[q] != null && v[q] !== '' && v[q] !== false && !(q === 'nakil' && Array.isArray(v[q]) && !v[q].length); })
      .map(function (q) { return [q, null, q === 'nakil' && Array.isArray(v[q]) ? VD.npOzet(v[q]) : kisalt(v[q])]; });
  }
  function listeOzet(v) { return Array.isArray(v) ? v.length + ' satır' : v && typeof v === 'object' ? Object.keys(v).length + ' alan' : v; }
  /** satırdaki bir değerin okunur hâli */
  VD.degerYaz = function (alan, v) {
    if (v == null || v === '') return '—';
    if (v === true) return 'evet';
    if (v === false) return 'hayır';
    if (typeof v === 'number' && VD.TARIHLI[alan] && v > 20000 && v < 80000) return DT.fmt(v);
    if (typeof v === 'object') return JSON.stringify(v);
    return S(v);
  };
  VD.alanAd = function (tur, alan) {
    if (!alan) return '';
    if (tur === 'donor') return VD.DONOR_ALAN[alan] || alan;
    if (tur === 'izlem') return VD.ISARET_ALAN[alan] || alan;
    if (tur === 'gunici') return VD.GI_ALAN[alan] || alan;
    if (tur === 'eslesme' && VD.ES_ALAN[alan]) return VD.ES_ALAN[alan];
    return alan;
  };
  // zincir: her satır bir öncekinin özetini (ph) ve kendi özetini (h) taşır
  VD.ozet = function (e) {
    var o = {}; Object.keys(e).sort().forEach(function (k) { if (k !== 'h') o[k] = e[k]; });
    return VD.sha256(JSON.stringify(o));
  };
  /** satırlar (aynı cihazdan, sıra numarasına göre) → { tamam, bozuk: [sıra], eksik: [sıra] } */
  VD.zincirDenetle = function (satirlar) {
    var bozuk = [], eksik = [], son = null;
    satirlar.forEach(function (e) {
      if (VD.ozet(e) !== e.h) bozuk.push(e.n);
      else if (son && (e.n !== son.n + 1 || e.ph !== son.h)) eksik.push(e.n);
      son = e;
    });
    return { tamam: !bozuk.length && !eksik.length, bozuk: bozuk, eksik: eksik, n: satirlar.length };
  };

  /* SHA-256 (FIPS 180-4) · metnin UTF-8 baytları üzerinden */
  var K256 = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
    0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
    0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
    0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  function utf8(s) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(s);
    var u = unescape(encodeURIComponent(s)), a = new Uint8Array(u.length);
    for (var i = 0; i < u.length; i++) a[i] = u.charCodeAt(i);
    return a;
  }
  var ror = function (x, n) { return (x >>> n) | (x << (32 - n)); };
  VD.sha256 = function (str) { return VD.sha256Bayt(utf8(S(str))); };
  // baytlar üzerinden (Uint8Array): Excel dosyasının özeti (içe aktarma kaydı, 1.0.102)
  VD.sha256Bayt = function (m) {
    var l = m.length, nb = ((l + 8) >> 6) + 1, W = new Int32Array(nb * 16), w = new Int32Array(64), i, j;
    for (i = 0; i < l; i++) W[i >> 2] |= m[i] << (24 - (i & 3) * 8);
    W[l >> 2] |= 0x80 << (24 - (l & 3) * 8);
    W[nb * 16 - 1] = l * 8;
    W[nb * 16 - 2] = Math.floor(l / 0x20000000);
    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    for (i = 0; i < nb; i++) {
      for (j = 0; j < 16; j++) w[j] = W[i * 16 + j];
      for (j = 16; j < 64; j++) {
        var x = w[j - 15], y = w[j - 2];
        w[j] = (w[j - 16] + (ror(x, 7) ^ ror(x, 18) ^ (x >>> 3)) + w[j - 7] + (ror(y, 17) ^ ror(y, 19) ^ (y >>> 10))) | 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (j = 0; j < 64; j++) {
        var t1 = (h + (ror(e, 6) ^ ror(e, 11) ^ ror(e, 25)) + ((e & f) ^ (~e & g)) + K256[j] + w[j]) | 0;
        var t2 = ((ror(a, 2) ^ ror(a, 13) ^ ror(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    return H.map(function (v) { return ('00000000' + (v >>> 0).toString(16)).slice(-8); }).join('');
  };

  /* ================= ÖZ-TEST =================
   * Uydurma veriler (gerçek kişi değil) ve sabit bir “bugün” (15.06.2026, Pazartesi) ile hesaplar çalıştırılır. Beklenen
   * değerler uygulamanın yazılı kurallarından elle çıkarılmıştır (Ayarlar › Nasıl çalışır?, mesai ve harcama kuralları). */
  VD.OZ_BUGUN = DT.serial(2026, 6, 15);
  VD.ozTest = function () {
    var T = VD.OZ_BUGUN, sonuc = [], grup = '';
    var bekle = function (ad, bulunan, beklenen) {
      var ok = js(bulunan) === js(beklenen);
      sonuc.push({ grup: grup, ad: ad, ok: ok, bulunan: bulunan, beklenen: beklenen });
    };
    var dene = function (g, f) {
      grup = g;
      try { f(); } catch (e) { sonuc.push({ grup: g, ad: 'Çalıştırma', ok: false, bulunan: S(e && e.message), beklenen: 'hatasız' }); }
    };
    var lists = JSON.parse(JSON.stringify(root.DT_DEFAULT_LISTS || {}));
    lists.tatiller = [];
    var st = DT.newState(lists), sayi = 0;
    var donor = function (o) { var d = DT.emptyDonor(); d.id = 'oz' + (++sayi); d.hk = 'OZ' + sayi; d.ad = 'ÖRNEK DONÖR ' + sayi; d.yontem = 'PERİFERİK'; d.hastane = 'ETLİK'; d.bolge = 'ÖRNEK NAKİL MERKEZİ'; return Object.assign(d, o); };
    var top = T + 10;
    st.donors = [
      donor({ top: top, sk: T - 5 }),                                   // 1 periferik
      donor({ top: top, hastane: 'ONKOLOJİ', aciklama: '18 KG' }),      // 2 ONKOLOJİ, 20 kg ve altı
      donor({ top: top, hastane: 'ONKOLOJİ', aciklama: '25 KG' }),      // 3 ONKOLOJİ, 20 kg üstü
      donor({ top: top, yontem: 'KEMİK İLİĞİ' }),                       // 4 kemik iliği
      donor({ top: top, asiManual: 'YOK' }),                            // 5 aşı yok
      donor({ top: top, sonIzlemManual: top + 25 }),                    // 6 son izlem elle
      donor({ top: T - 3, sk: T - 20 }),                                // 7 toplama geçti
      donor({ top: T + 2 }),                                            // 8 aşıda
      donor({ sk: T + 1 }),                                             // 9 sağlık kontrolü planlandı
      donor({ sk: T - 1 }),                                             // 10 sağlık kontrolü yapıldı
      donor({ top: top, aciklama: '3 AY GEÇİCİ RED · SÜREÇ İPTAL' }),    // 11 red > iptal
      donor({ top: top, aciklama: 'HASTA EX' }),                        // 12 hasta ex
      donor({ top: top, sk: top + 2 }),                                 // 13 sağlık kontrolü toplamadan sonra
      donor({ top: top, yontem: '' }),                                  // 14 yöntem yok
      donor({ top: top, aciklama: '6 HAFTA ERTELEME' })                 // 15 erteleme, 6 hafta
    ];
    var D = DT.derive(st, T), x = function (i) { return D[i - 1]; };
    dene('Aşı ve son izlem tarihleri', function () {
      bekle('Periferik: aşı toplamadan 4 gün önce başlar', x(1).asi, top - 4);
      bekle('Periferik: aşı 4 gün sürer', x(1).asiGun, 4);
      bekle('Son izlem toplamadan 20 gün sonra', x(1).sonIzlem, top + 20);
      bekle('ONKOLOJİ, 18 kg: aşı 3 gün önce', x(2).asi, top - 3);
      bekle('ONKOLOJİ, 18 kg: aşı 3 gün sürer', x(2).asiGun, 3);
      bekle('ONKOLOJİ, 25 kg: aşı 4 gün önce', x(3).asi, top - 4);
      bekle('Kemik iliğinde aşı yok', [x(4).asi, x(4).asiYok], [null, true]);
      bekle('Aşı “yok” seçili', [x(5).asi, x(5).asiYok], [null, true]);
      bekle('Elle girilen son izlem kullanılır', x(6).sonIzlem, top + 25);
    });
    dene('Donör durumu', function () {
      bekle('Toplama tarihi geçmiş', x(7).durum, 'Toplama yapıldı');
      bekle('Aşı başlamış, toplama ileride', x(8).durum, 'Aşı sürecinde');
      bekle('Toplama ileride, aşı başlamamış', x(1).durum, 'Toplama planlandı');
      bekle('Sağlık kontrolü ileride', x(9).durum, 'Sağlık kontrolü planlandı');
      bekle('Sağlık kontrolü geçmiş', x(10).durum, 'Sağlık kontrolü yapıldı');
      bekle('“Red” ve “iptal” birlikte: red sayılır', [x(11).stopped, x(11).durum, DT.durmaDurum(x(11))], [true, 'Süreç durdu · red', 'red']);
      bekle('Hasta ex: süreç durur', [x(12).stopped, DT.durmaDurum(x(12))], [true, 'hastaex']);
      bekle('Red süresi: 3 ay', DT.durmaSure(x(11)).ay, 3);
      bekle('Erteleme süresi: 6 hafta = 1,4 ay', DT.durmaSure(x(15)).ay, 1.4);
      bekle('Süre dilimi: 1,4 ay → 2–3 ay', DT.durmaKova(DT.durmaSure(x(15))), '3');
    });
    dene('Donör numarası', function () {
      bekle('Kişi anahtarı: ilk 12 rakam', [DT.noAnahtar('T33806690886756'), DT.noAnahtar('t 3380 6690 8867 53')], ['338066908867', '338066908867']);
      bekle('Biçim: harf ve 14 rakam', [DT.donorNoBicim('T33806690886756'), DT.donorNoBicim('T3380669088675'), DT.donorNoBicim('')], [true, false, false]);
      var dn = function (o) { return Object.assign(DT.emptyDonor(), o); };
      var st2 = DT.newState(lists);
      st2.donors = [dn({ id: 'N1', hk: 'KK1', ad: 'ÖRNEK BİR', dno: 'T11111111111156', sk: T - 300, aciklama: 'ERTELEME' }), dn({ id: 'N2', hk: 'KK2', ad: 'ÖRNEK BİR', dno: 'T11111111111156', sk: T - 20 }),
        dn({ id: 'N3', hk: 'KK3', ad: 'ÖRNEK BİR', dno: 'T22222222222256', sk: T - 5 }), dn({ id: 'N4', hk: 'KK4', ad: 'ÖRNEK İKİ', dno: 'T11111111111156', sk: T - 9 })];
      var X2 = DT.derive(st2, T);
      bekle('Aynı numara: aynı kişinin süreçleri (karar gerekmez)', [X2[0].kisiK === X2[1].kisiK, X2[1].kisiN, X2[1].kisiSira], [true, 3, 2]);
      bekle('Aynı ad başka numara: farklı kişi, uyarı', [X2[2].kisiK !== X2[0].kisiK, X2[2].dupAd], [true, true]);
      bekle('Aynı numara farklı ad: karışma', [X2[3].noAdFarkli, X2[0].noAdFarkli, X2[2].noAdFarkli], [true, true, false]);
      var mk = VD.formDenetle(dn({ id: 'N5', hk: 'KK2', ad: 'ÖRNEK BİR', dno: 'T11111111111156', sk: T - 20 }), X2[1], X2, T, null);
      bekle('Aynı süreç ikinci kez kaydedilemez', mk.hata.length, 1);
      var st3 = DT.newState(lists);
      st3.donors = [dn({ id: 'Y1', hk: 'KK7', ad: 'ÖRNEK ÜÇ', dno: 'T33333333333356', sk: T - 40 }), dn({ id: 'Y2', hk: 'kk 7', ad: 'ÖRNEK ÜÇ', dno: 'T33333333333353', sk: T - 4 })];
      var X3 = DT.derive(st3, T), H3 = DT.hastalar(X3);
      bekle('Aynı numara farklı yazılmış (son haneler): aynı kişi, uyarı', [X3[0].kisiK === X3[1].kisiK, X3[0].noYazim, X3[1].noYazim, X2[0].noYazim], [true, true, true, false]);
      bekle('Hasta kartı: hasta kodunda büyük/küçük harf ve boşluk fark etmez', [H3.length, H3[0].X.length, H3[0].kisiler.length], [1, 2, 1]);
    });
    dene('Donör geçmişi', function () {
      var G = function (o) { return DT.gecmisAnlik(o); }, kisa = function (E) { return E.map(function (e) { return [e.tur, e.durum || e.alan || (e.eski || []).join(','), e.g]; }); };
      var a = G({ aciklama: '', sk: T - 10, top: T + 5 }), b = G({ aciklama: 'HASTA KAYNAKLI ERTELEME', sk: T - 10, top: T + 5, durTarih: T - 1 });
      bekle('Erteleme yazılınca durma tarihiyle kaydedilir', kisa(DT.gecmisFark(a, b, T)), [['durum', 'ertele', T - 1]]);
      bekle('Durum kalkınca süreç yeniden başlar; toplama tarihi ayrıca', kisa(DT.gecmisFark(b, G({ aciklama: '', sk: T - 10, top: T + 12 }), T)),
        [['devam', 'ertele', T], ['tarih', 'top', T]]);
      bekle('Duran süreçte ikinci durum: sisteme giriş günü', kisa(DT.gecmisFark(b, G({ aciklama: 'HASTA KAYNAKLI ERTELEME · RED', sk: T - 10, top: T + 5, durTarih: T - 1 }), T)),
        [['durum', 'red', T]]);
      bekle('Hasta ex ayrıca iptal sayılmaz', DT.gecmisDurumlar('HASTASI EX OLDU SÜREÇ İPTAL'), ['hastaex']);
      bekle('Değişiklik yoksa satır yazılmaz', DT.gecmisFark(a, a, T).length, 0);
      var EO = DT.esOlaylar([{ r: { id: 'e', talep: T - 30, numune: T - 26, nDurum: 'Alındı', durum: 'Nakil', oran: '10\\10' }, sure: 1 }]);
      bekle('Eşleşme olayları: talep (oran, sonuç) ve numune', EO.map(function (e) { return [e.tur, e.g, e.ayr.join(' | ')]; }),
        [['esTalep', T - 30, '10/10 eşleşme | sonuç: Nakil'], ['esNumune', T - 26, 'talepten 4 gün sonra']]);
      bekle('Yeni kayıt', kisa(DT.gecmisFark(null, a, T)), [['kayit', '', T]]);
    });
    dene('Kontrol notları', function () {
      bekle('Temiz kayıtta not yok', x(1).issues, []);
      bekle('Sağlık kontrolü toplamadan sonra', x(13).issues, ['Sağlık kontrolü toplamadan sonra']);
      bekle('Yöntem yok', x(14).issues, ['Yöntem yok']);
      bekle('Süreci duran kayıt denetlenmez', x(11).issues, []);
      var R = VD.denetle({ state: st, D: D, today: T });
      var n = function (id) { return R.kurallar.filter(function (k) { return k.id === id; })[0].kayitlar.length; };
      bekle('Veri denetimi: 1 tarih sırası hatası', n('k_skTop'), 1);
      bekle('Veri denetimi: 1 yöntem eksiği', n('k_yontem'), 1);
      bekle('Telefon: 0532 123 45 67 geçerli', VD.telefonOk('0532 123 45 67'), true);
      bekle('Telefon: 532 123 45 geçersiz', VD.telefonOk('532 123 45'), false);
      bekle('Telefon: iki numara', VD.telefonOk('05321234567 / 03121234567'), true);
    });
    dene('Harcama', function () {
      var H = root.HR;
      st.harcama = [H.yeni({ detay: 'Uçak bileti', tutar: 1000, donorId: 'oz1', tarih: T - 10 }), H.yeni({ detay: 'Konaklama', tutar: 500.5, gece: 2, donorId: 'oz1', tarih: T - 9 }),
        H.yeni({ detay: 'Yemek', tutar: 199.99, donorId: 'oz1', tarih: T - 9 }), H.yeni({ detay: 'Taksi', tutar: 80.255, donorId: null, tarih: T - 8 })];
      var D2 = DT.derive(st, T), rows = H.derive(st, D2), d1 = D2[0];
      bekle('Donör toplamı 1.000 + 500,50 + 199,99', d1.h.toplam, 1700.49);
      bekle('Kategoriler', [d1.h.kat['Ulaşım'], d1.h.kat['Konaklama'], d1.h.kat['Yemek']], [1000, 500.5, 199.99]);
      bekle('Konaklama gecesi', d1.h.gece, 2);
      bekle('Tutar kuruşa yuvarlanır (80,255 → 80,26)', rows[3].tutar, 80.26);
      bekle('Donöre bağlı olmayan satır ayrı sayılır', rows.filter(function (o) { return !o.x; }).length, 1);
    });
    dene('Personel mesai', function () {
      var M = root.MS, pz = T, ct = T + 5;   // 15.06.2026 Pazartesi · 20.06.2026 Cumartesi
      st.mesai = M.yeni(st.lists); st.mesai.personel = ['ÖRNEK'];
      var c = M.ctx(st, T + 10), g = function (s, a, ara) { return M.gun(c, s, 'ÖRNEK', { a: a, ara: ara || 0 }); };
      var a = g(pz, [[480, 1080]]);
      bekle('Hafta içi 08:00–18:00: 10 sa, 1 sa mola, net 9 sa', [a.brut, a.mola, a.net], [600, 60, 540]);
      bekle('Hafta içi zorunlu 8 sa, yemek 1', [a.zor, a.yemek], [480, 1]);
      var b = g(pz, [[480, 720]]);
      bekle('4 saatlik gün: 30 dk mola', [b.mola, b.net], [30, 210]);
      var d = g(ct, [[600, 840]]);
      bekle('Cumartesi 4 sa: mola yok, zorunlu 0', [d.mola, d.net, d.zor], [0, 240, 0]);
      var e = g(pz, [[1320, 360]]);
      bekle('Gece vardiyası 22:00–06:00: 8 sa', e.brut, 480);
      var f = g(pz, [[480, 720], [700, 900]]);
      bekle('Çakışan aralıklar fark edilir', f.cakisma, true);
      var h = g(pz, [[480, 1140]]);
      bekle('11 sa: yemek 2', h.yemek, 2);
      // ay hesabı: girilmemiş gün fazla mesaiyi silmez; kısa günün eksiği ayın fazlasından düşülür
      st.mesai.donemGun = 1; st.mesai.bas = pz;
      M.yaz(st, pz, 'ÖRNEK', { a: [[480, 1200]] }); M.yaz(st, pz + 1, 'ÖRNEK', { a: [[480, 1080]] }); M.yaz(st, pz + 3, 'ÖRNEK', { a: [[480, 960]] });
      var ay = function () { return M.donem(M.ctx(st, T + 10), pz, pz + 13)[0]; }, y = ay();
      bekle('Ay: +3 ve +1 saat, 1 saatlik eksik; girilmemiş çarşamba hesaba girmez', [y.net, y.zor, y.fazla, y.girilmemis], [1620, 1440, 180, 1]);
      M.yaz(st, pz + 2, 'ÖRNEK', { a: [], iz: { t: 'karsilik' } }); y = ay();
      bekle('Mesai karşılığı izin fazla mesaiden düşülür', [y.fazla, y.eksik, y.girilmemis], [0, 300, 0]);
    });
    dene('Tarih ve biçim', function () {
      bekle('Artık gün 29.02.2028', DT.fmt(DT.serial(2028, 2, 29)), '29.02.2028');
      bekle('2026 yılı 365 gün', DT.serial(2027, 1, 1) - DT.serial(2026, 1, 1), 365);
      bekle('15.06.2026 Pazartesi', DT.weekday(T), 1);
      if (root.RP) {
        bekle('Para biçimi', root.RP.fmt(1234.5, 'tl'), '1.234,50 ₺');
        bekle('Yüzde biçimi', root.RP.fmt(0.265, 'pct'), '26,5%');
      }
    });
    dene('Bütünlük özeti (SHA-256)', function () {
      bekle('Boş metin', VD.sha256(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
      bekle('“abc”', VD.sha256('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
      bekle('İki bloklu metin', VD.sha256('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq'), '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1');
    });
    var basarili = sonuc.filter(function (r) { return r.ok; }).length;
    return { sonuc: sonuc, n: sonuc.length, basarili: basarili, tamam: basarili === sonuc.length, bugun: T };
  };

  /* ---------------- Veri yapısı denetimi (1.0.104) ----------------
   * Kayıtlı veri JSON olarak okunabildiği hâlde yapısı bozuk olabilir (yarım yazım, elle düzenlenmiş yedek, eski sürüm hatası):
   * bir liste yerine nesne, satır yerine boş değer, iki donörde aynı kimlik gibi. Bu durumda ekranlar çökebilir ya da kayıtlar
   * birbirine karışabilir. semaOnar veriyi açılışta, yedekten ve geri dönüş noktasından yüklemede denetler; düzeltilebileni
   * düzeltir ve ne yaptığını tek tek döndürür. Kullanılabilir hiçbir kayıt silinmez: yalnız türü yanlış alan ve satır olmayan değer
   * (boş, sayı, metin) çıkarılır. Bozuk kimlikte ilk kayıt kimliğini korur, sonrakiler yeni kimlik alır.
   * Veri bir nesne değilse hata fırlatır (çağıran güvenli açılışa geçer). Dönüş: ['alan: ne yapıldı', …] (boşsa sorun yok). */
  VD.semaOnar = function (s, base, opt) {
    if (!s || typeof s !== 'object' || Array.isArray(s)) throw new Error('Kayıtlı veri bir nesne değil');
    opt = opt || {};
    var onarim = [];
    var nesne = function (v) { return !!v && typeof v === 'object' && !Array.isArray(v); };
    var tur = function (v) { return v === null ? 'boş değer' : Array.isArray(v) ? 'liste' : typeof v === 'object' ? 'nesne' : typeof v === 'string' ? 'metin' : typeof v === 'number' ? 'sayı' : typeof v; };
    var kopya = function (v) { return JSON.parse(JSON.stringify(v)); };
    var sayac = 0;
    var yeniId = opt.uid || function () { sayac++; return 'onr' + Date.now().toString(36) + sayac.toString(36) + Math.random().toString(36).slice(2, 6); };
    var DIZI = ['donors', 'ekGorevler', 'ekKons', 'ajanda', 'planNotlar', 'gorevKayit', 'tasimaKayit', 'harcama', 'yemekKart', 'veriAlKaydi'];
    var NESNE = ['overrides', 'isTakip', 'giPlan', 'izlem', 'ilEslesme', 'settings', 'lists', 'kapanis'];
    DIZI.forEach(function (k) {
      if (s[k] == null) return;   // eksik alanı migrate varsayılanla doldurur
      if (!Array.isArray(s[k])) { onarim.push(k + ': ' + tur(s[k]) + ' yerine boş liste'); s[k] = []; return; }
      var once = s[k].length;
      s[k] = s[k].filter(nesne);
      if (s[k].length !== once) onarim.push(k + ': satır olmayan ' + (once - s[k].length) + ' değer çıkarıldı');
    });
    NESNE.forEach(function (k) {
      if (s[k] == null || nesne(s[k])) return;
      var b = base && nesne(base[k]) ? base[k] : null;
      onarim.push(k + ': ' + tur(s[k]) + ' yerine ' + (b ? 'varsayılan' : 'boş nesne'));
      s[k] = b ? kopya(b) : {};
    });
    if (nesne(s.lists) && base && nesne(base.lists)) {
      Object.keys(base.lists).forEach(function (k) {
        var b = base.lists[k], v = s.lists[k];
        if (v == null) return;
        if ((Array.isArray(b) && !Array.isArray(v)) || (nesne(b) && !nesne(v))) { onarim.push('lists.' + k + ': ' + tur(v) + ' yerine varsayılan'); s.lists[k] = kopya(b); }
      });
    }
    if (Array.isArray(s.donors)) {
      var gor = {}, bos = 0, tekrar = [];
      s.donors.forEach(function (d) {
        var id = d.id;
        if (id == null || id === '') { d.id = yeniId(); bos++; }
        else if (typeof id !== 'string' && typeof id !== 'number') { d.id = yeniId(); bos++; }
        else if (gor[String(id)]) { tekrar.push(String(id)); d.id = yeniId(); }
        gor[String(d.id)] = 1;
      });
      if (bos) onarim.push('donors: kimliği olmayan ' + bos + ' kayda kimlik verildi');
      if (tekrar.length) onarim.push('donors: aynı kimliği taşıyan ' + tekrar.length + ' kayda yeni kimlik verildi (' + tekrar.slice(0, 3).join(', ') + (tekrar.length > 3 ? '…' : '') + ')');
    }
    return onarim;
  };

  root.VD = VD;
  if (typeof module !== 'undefined' && module.exports) module.exports = VD;
})(typeof window !== 'undefined' ? window : globalThis);
