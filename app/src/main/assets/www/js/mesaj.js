/* Donör Takip – mesajlaşma (MSJ, 1.0.134): bölgeler, personel ve Koordinasyon birimleri arasında sürece bağlı yazışma.
 * Ayrıntı: docs/mesajlasma.md. Ekranlar js/mesaj-ekran.js, veritabanı js/mesaj-pg.js, web sunucusu sunucu/mesaj-sunucu.js.
 *
 * Her şey değişmez bir OLAY günlüğüdür: konu açıldı, mesaj yazıldı, okundu, atandı, süre verildi, kapandı, geri alındı. Olay yazıldıktan sonra
 * değişmez ve silinmez; konunun bugünkü hâli olaylardan hesaplanır (MSJ.konular). Aynı olay iki yoldan gelirse kimliğinden tanınır, bir kez
 * sayılır (MSJ.birlestir). Bu yüzden veritabanı, web sunucusu ve dosya aynı biçimi taşır; yol değişince kayıt ve ekran değişmez.
 *
 *   olay = { id, konu, tip, birim, kisi, zaman (ISO), g: { … }, no: sunucunun sıra numarası (gönderilmediyse yok), alindi: sunucu saati (ISO) }
 *   tip    ac   { tur: 'konu' | 'duyuru', birimler, baslik, metin, sablon, kayit, sonT, kime }      yaz  { metin, cevap: { alan, deger } }
 *          oku  { kadar: mesajın kimliği }    durum { durum: 'kapandi' | 'acik' }    sure { sonT }    ata { kisi }    geri { olay }
 *   birim  'B:OAN' (bölge; veri kaynağındaki kod) · 'K:es', 'K:mih', 'K:mali' (Koordinasyon birimleri)
 * Bir konu en çok iki birim arasındadır; duyuru bir birimden çok bölgeye gider ve cevaplanmaz (bölgeler birbirinin okumasını görmez).
 * Mesaja T.C. Kimlik No yazılamaz. DOM kullanmaz (tests/mesaj.test.js).
 */
(function (root) {
  'use strict';
  var DT = root.DT, MSJ = {};
  var S = function (v) { return v == null ? '' : String(v); };
  var fold = function (s) { return DT.fold(S(s)).replace(/\s+/g, ' ').trim(); };
  MSJ.SURUM = 1; MSJ.TUR = 'DonorTakip.Mesaj';
  MSJ.SINIR = { metin: 4000, baslik: 120, kisi: 80, alan: 60 };
  MSJ.TIPLER = ['ac', 'yaz', 'oku', 'durum', 'sure', 'ata', 'geri'];

  /* ---------------- birimler ---------------- */
  var KOOR = [['K:es', 'Koordinasyon Eşleşme', 'Eşleşme', '#0B6B74'], ['K:mih', 'Koordinasyon Mihmandarlık', 'Mihmandarlık', '#17325A'], ['K:mali', 'Koordinasyon Mali İşler', 'Mali İşler', '#9B1B30']];
  var BOLGE_RE = /^B:[A-Z]{3}$/, bellek = null;
  /** bütün birimler: [{ id, ad, kisa, tur: 'K' | 'B', renk, i }] (bölge adları uygulamanın 18 bölge listesinden) */
  MSJ.birimler = function () {
    if (bellek) return bellek;
    var VK = root.VK, L = KOOR.map(function (k) { return { id: k[0], ad: k[1], kisa: k[2], tur: 'K', renk: k[3], i: -1 }; });
    (VK && VK.BOLGE_KOD || []).forEach(function (kod, i) {
      var m = DT.MERKEZLER[i]; if (!m) return;
      L.push({ id: 'B:' + kod, ad: m[0].replace(/ GVM$/, ' Bölgesi'), kisa: m[0].replace(/ GVM$/, ''), tur: 'B', renk: '#2A5D9A', i: i });
    });
    return (bellek = L);
  };
  MSJ.birim = function (id) { return MSJ.birimler().filter(function (b) { return b.id === id; })[0] || null; };
  MSJ.birimAd = function (id) { var b = MSJ.birim(id); return b ? b.ad : S(id); };
  MSJ.bolgeler = function () { return MSJ.birimler().filter(function (b) { return b.tur === 'B'; }); };
  MSJ.bolgeBirim = function (i) { var VK = root.VK, k = VK && i >= 0 && i < 18 ? VK.BOLGE_KOD[i] : ''; return k ? 'B:' + k : ''; };
  MSJ.birimGecerli = function (id) { return BOLGE_RE.test(S(id)) || KOOR.some(function (k) { return k[0] === id; }); };

  /* ---------------- hazır konular ----------------
   * yon: KB Koordinasyon → bölge · BK bölge → Koordinasyon · BB bölge → bölge · IC birim içi. sure: cevap için gün.
   * cevap: { ad, metin } hemen gider · { ad, yaz } yazı kutusuna konur · { ad, tarih: alan } gün sorar, eşleşme kaydına da yazılabilir */
  var T = function (alan, ad) { return { ad: ad, tarih: alan }; }, M = function (ad, metin) { return { ad: ad, metin: metin || ad + '.' }; }, Y = function (ad, yaz) { return { ad: ad, yaz: yaz }; };
  MSJ.SABLON = [
    { k: 'numune', yon: 'KB', birim: 'es', ad: 'Numune tarihi', metin: 'Konfirmasyon numunesi alınmamış görünüyor. Numune tarihini bildirir misiniz?', sure: 2, cevap: [T('numune', 'Numune tarihi bildir'), T('randevuT', 'Randevu tarihi bildir'), M('Bağışçıya ulaşılamadı'), M('Bağışçı vazgeçti')] },
    { k: 'dtl', yon: 'KB', birim: 'es', ad: 'DTL teslimi', metin: 'Numune alınmış, DTL teslim tarihi yazılmamış. Teslim tarihini bildirir misiniz?', sure: 2, cevap: [T('dtlT', 'Teslim tarihi bildir'), M('Teslim bekleniyor', 'Numune laboratuvara ulaşmadı, teslim bekleniyor.')] },
    { k: 'izin', yon: 'KB', birim: 'es', ad: 'İzin yazısı', metin: 'İzin yazısı e-posta ile gönderildi. Size ulaştığını bildirir misiniz?', sure: 1, cevap: [M('Yazı ulaştı', 'İzin yazısı bize ulaştı.'), M('Yazı ulaşmadı', 'İzin yazısı bize ulaşmadı, yeniden gönderir misiniz?')] },
    { k: 'durum', yon: 'KB', birim: 'es', ad: 'Bağışçının durumu', metin: 'Bu bağışçının son durumunu yazar mısınız?', sure: 2, cevap: [M('Süreç devam ediyor'), Y('Ertelendi', 'Süreç ertelendi. Nedeni: '), Y('Vazgeçti', 'Bağışçı vazgeçti. Nedeni: '), Y('Reddedildi', 'Bağışçı reddedildi (geçici / kalıcı): ')] },
    { k: 'kurye', yon: 'KB', birim: 'mih', ad: 'Taşıma personeli', metin: 'Bu toplama için ürünü taşıyacak personeli yazar mısınız?', sure: 1, cevap: [Y('Personeli yaz', 'Ürünü taşıyacak personel: '), M('Personel yok', 'Bölgemizden personel görevlendiremiyoruz.')] },
    { k: 'uygun', yon: 'KB', birim: 'mih', ad: 'Uygunluk sonucu', metin: 'Sağlık kontrolü yapılmış, uygunluk sonucu yazılmamış. Sonucu bildirir misiniz?', sure: 2, cevap: [M('Uygun', 'Bağışçı uygun bulundu.'), Y('Uygun değil', 'Bağışçı uygun bulunmadı. Nedeni: '), M('Sonuç bekleniyor', 'Sonuç henüz çıkmadı.')] },
    { k: 'toplama', yon: 'KB', birim: 'mih', ad: 'Toplama tarihi', metin: 'Toplama tarihini ve hastaneyi bildirir misiniz?', sure: 2, cevap: [T('', 'Tarih bildir'), M('Tarih bekleniyor', 'Toplama tarihi henüz belli değil.')] },
    { k: 'belge', yon: 'KB', birim: 'mali', ad: 'Eksik gider belgesi', metin: 'Bu gidere ait belge bize ulaşmadı. Gönderir misiniz?', sure: 3, cevap: [M('Belge gönderildi', 'Belgeyi e-posta ile gönderdik.'), Y('Belge yok', 'Belge bulunamadı. Açıklama: ')] },
    { k: 'aygider', yon: 'KB', birim: 'mali', ad: 'Aylık gider bildirimi', metin: 'Bu ayın giderleri bize ulaşmadı. Ne zaman gönderebilirsiniz?', sure: 3, cevap: [T('', 'Tarih bildir'), M('Gider yok', 'Bu ay giderimiz yok.')] },
    { k: 'bdurum', yon: 'BK', birim: 'es', ad: 'Bağışçının durumu', metin: 'Bu bağışçının son durumunu öğrenebilir miyiz?', sure: 2, cevap: [M('Süreç devam ediyor'), Y('Bilgi ver', 'Son durum: '), M('Bakanlıktan yanıt bekleniyor')] },
    { k: 'bizin', yon: 'BK', birim: 'es', ad: 'İzin yazısı', metin: 'Bu bağışçının izin yazısı bize ulaşmadı. Gönderir misiniz?', sure: 1, cevap: [M('Gönderildi', 'İzin yazısını e-posta ile gönderdik.'), M('Yazı bekleniyor', 'Yazı Bakanlıktan henüz gelmedi; gelince ileteceğiz.')] },
    { k: 'ertele', yon: 'BK', birim: 'es', ad: 'Erteleme ya da vazgeçme', metin: 'Bu bağışçının süreci durdu. Nedeni: ', sure: 1, cevap: [M('Kaydedildi', 'Kaydettik, teşekkürler.'), Y('Soru sor', 'Açıklar mısınız: ')] },
    { k: 'btasima', yon: 'BK', birim: 'mih', ad: 'Taşıma organizasyonu', metin: 'Bu toplamanın taşıma planını öğrenebilir miyiz?', sure: 1, cevap: [Y('Planı yaz', 'Taşıma planı: '), M('Plan hazırlanıyor')] },
    { k: 'btoplama', yon: 'BK', birim: 'mih', ad: 'Toplama tarihi', metin: 'Toplama tarihi değişti. Yeni tarih: ', sure: 1, cevap: [M('Kaydedildi', 'Yeni tarihi kaydettik.'), Y('Soru sor', 'Açıklar mısınız: ')] },
    { k: 'bonay', yon: 'BK', birim: 'mali', ad: 'Harcama onayı', metin: 'Bu harcama için onayınızı rica ederiz. Tutar ve açıklama: ', sure: 2, cevap: [M('Onaylandı', 'Harcama onaylandı.'), Y('Onaylanmadı', 'Harcama onaylanmadı. Nedeni: ')] },
    { k: 'bodeme', yon: 'BK', birim: 'mali', ad: 'Ödeme durumu', metin: 'Bu ödemenin durumunu öğrenebilir miyiz?', sure: 3, cevap: [T('', 'Ödeme günü bildir'), M('Ödendi', 'Ödeme yapıldı.')] },
    { k: 'devir', yon: 'BB', birim: '', ad: 'Devir', metin: 'Devredilen bağışçı hakkında bilgi rica ederiz.', sure: 2, cevap: [M('Devralındı', 'Bağışçıyı devraldık.'), Y('Bilgi ver', 'Son durum: ')] },
    { k: 'gorev', yon: 'IC', birim: '', ad: 'Görev', metin: '', sure: 1, cevap: [M('Yapıldı'), M('Görüldü', 'Gördüm, yapıyorum.')] }
  ];
  MSJ.SERBEST = { k: '', ad: 'Serbest konu', metin: '', sure: 0, cevap: [M('Tamam'), M('Teşekkürler')] };
  MSJ.sablon = function (k) { return MSJ.SABLON.filter(function (s) { return s.k === k; })[0] || MSJ.SERBEST; };
  /** kimden kime → o yöndeki hazır konular (Koordinasyon birimine göre) */
  MSJ.sablonlar = function (den, ye) {
    var a = S(den).charAt(0), b = S(ye).charAt(0), yon = den === ye ? 'IC' : a + b, kb = S(a === 'K' ? den : ye).slice(2);
    return MSJ.SABLON.filter(function (s) { return s.yon === yon && (!s.birim || s.birim === kb); });
  };
  // eşleşme kaydına yazılabilen günler: cevaptaki alan → kayıttaki alan ve adı
  MSJ.ALAN = { numune: 'Numune tarihi', randevuT: 'Randevu tarihi', dtlT: 'DTL teslim tarihi' };

  /* ---------------- olay ---------------- */
  MSJ.yeniId = function () {
    var u = new Uint8Array(12), c = root.crypto || (root.window && root.window.crypto);
    if (c && c.getRandomValues) c.getRandomValues(u); else for (var i = 0; i < 12; i++) u[i] = Math.floor(Math.random() * 256);
    return Date.now().toString(36) + '-' + Array.prototype.map.call(u, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  };
  MSJ.olay = function (tip, konu, ben, g, zaman) {
    return { id: MSJ.yeniId(), konu: konu || MSJ.yeniId(), tip: tip, birim: ben.birim, kisi: S(ben.kisi).trim().slice(0, MSJ.SINIR.kisi), zaman: new Date(zaman || Date.now()).toISOString(), g: g || {} };
  };
  /** veritabanının kabul etmediği karakterler (denetim karakteri, eşi olmayan yarım simge) atılır: biri bile bütün gönderimi durdururdu */
  MSJ.temiz = function (v) { return S(v).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B-\u001F\u007F\uFFFE\uFFFF]/g, '').replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(^|[^\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '$1'); };
  /** yazıda T.C. Kimlik No var mı (kurala uyan 11 rakam; donör numarası ve telefon sayılmaz) */
  MSJ.tcVar = function (metin) {
    var TK = root.TK, re = /(^|\D)(\d{11}|\d{3}[ .]\d{3}[ .]\d{3}[ .]\d{2})(?!\d)/g, t = S(metin), m;
    while ((m = re.exec(t))) { if (TK && !TK.sorun(m[2].replace(/\D/g, ''))) return true; re.lastIndex = m.index + m[0].length; }
    return false;
  };
  var ID_RE = /^[a-z0-9][a-z0-9-]{7,63}$/, GUN = function (v) { return v == null || (typeof v === 'number' && isFinite(v) && v > 20000 && v < 80000 && Math.floor(v) === v); };
  var yaziSorun = function (v, ad, n, bosOlur) {
    if (v == null || v === '') return bosOlur ? '' : ad + ' boş';
    if (typeof v !== 'string') return ad + ' yazı değil';
    if (!bosOlur && !v.trim()) return ad + ' boş';
    if (v.length > n) return ad + ' en çok ' + n + ' karakter olabilir';
    if (v !== MSJ.temiz(v)) return ad + ' içinde okunamayan karakter var';
    return MSJ.tcVar(v) ? 'Mesaja T.C. Kimlik No yazılmaz; donör numarasını ya da hasta kodunu kullanın' : '';
  };
  var kayitSorun = function (k) {
    if (k == null) return '';
    if (typeof k !== 'object' || Array.isArray(k)) return 'Kayıt bağı geçersiz';
    return ['t', 'unit', 'hk', 'ek'].map(function (a) { return yaziSorun(k[a], 'Kayıt bağı', MSJ.SINIR.alan, true); }).filter(Boolean)[0] || (GUN(k.g) ? '' : 'Kayıt günü geçersiz');
  };
  /** olayın biçimi doğru mu → '' ya da sorun (sunucudaki dt_mesaj.gonder ile aynı kurallar) */
  MSJ.dogrula = function (o) {
    if (!o || typeof o !== 'object' || !o.g || typeof o.g !== 'object' || Array.isArray(o.g)) return 'Olay okunamadı';
    var g = o.g, N = MSJ.SINIR, s;
    if (!ID_RE.test(S(o.id)) || !ID_RE.test(S(o.konu))) return 'Olayın kimliği geçersiz';
    if (MSJ.TIPLER.indexOf(o.tip) < 0) return 'Olayın türü tanınmadı';
    if (!MSJ.birimGecerli(o.birim)) return 'Gönderen birim geçersiz';
    if ((s = yaziSorun(o.kisi, 'Ad', N.kisi))) return s;
    if (isNaN(Date.parse(S(o.zaman)))) return 'Olayın zamanı geçersiz';
    if (o.tip === 'ac') {
      var L = g.birimler;
      if (g.tur !== 'konu' && g.tur !== 'duyuru') return 'Konunun türü geçersiz';
      if (!Array.isArray(L) || !L.length || !L.every(MSJ.birimGecerli)) return 'Alıcı birim geçersiz';
      if (L.indexOf(o.birim) < 0) return 'Gönderen birim konuda yok';
      if (L.some(function (x, i) { return L.indexOf(x) !== i; })) return 'Birim iki kez yazılmış';
      if (g.tur === 'konu' ? L.length > 2 : L.length < 2) return g.tur === 'konu' ? 'Konu en çok iki birim arasındadır' : 'Duyurunun alıcısı yok';
      if (g.tur === 'duyuru' && o.birim.charAt(0) !== 'K') return 'Duyuruyu Koordinasyon birimleri gönderir';
      if (!GUN(g.sonT)) return 'Son gün geçersiz';
      return yaziSorun(g.baslik, 'Konu', N.baslik) || yaziSorun(g.metin, 'Mesaj', N.metin) || yaziSorun(g.sablon, 'Hazır konu', 20, true) || yaziSorun(g.kime, 'Kişi', N.kisi, true) || kayitSorun(g.kayit);
    }
    if (o.tip === 'yaz') {
      if (g.cevap != null && (typeof g.cevap !== 'object' || !GUN(g.cevap.deger) || g.cevap.deger == null || (s = yaziSorun(g.cevap.alan, 'Alan', 20, true)))) return 'Cevap geçersiz';
      return yaziSorun(g.metin, 'Mesaj', N.metin);
    }
    if (o.tip === 'oku') return ID_RE.test(S(g.kadar)) ? '' : 'Okunan mesaj geçersiz';
    if (o.tip === 'geri') return ID_RE.test(S(g.olay)) ? '' : 'Geri alınan mesaj geçersiz';
    if (o.tip === 'durum') return g.durum === 'kapandi' || g.durum === 'acik' ? '' : 'Durum geçersiz';
    if (o.tip === 'sure') return GUN(g.sonT) ? '' : 'Son gün geçersiz';
    return yaziSorun(g.kisi, 'Kişi', N.kisi, true);   // ata
  };

  /* ---------------- günlük ve birleştirme ---------------- */
  var ayniIcerik = function (a, b) { return a.konu === b.konu && a.tip === b.tip && a.birim === b.birim && a.kisi === b.kisi && Date.parse(a.zaman) === Date.parse(b.zaman) && sirali(a.g) === sirali(b.g); };
  // nesnenin alan sırasından bağımsız yazısı (veritabanının jsonb alanı sırayı değiştirir)
  function sirali(v) { return v && typeof v === 'object' ? (Array.isArray(v) ? '[' + v.map(sirali).join() + ']' : '{' + Object.keys(v).filter(function (k) { return v[k] != null; }).sort().map(function (k) { return k + ':' + sirali(v[k]); }).join() + '}') : JSON.stringify(v == null ? null : v); }
  MSJ.sirali = sirali;
  MSJ.bosGunluk = function () { return { surum: MSJ.SURUM, olaylar: [], imlec: {}, rev: 0 }; };
  /** gelen olayları günlüğe katar → { yeni: [olay], ayni, hatali: [{ id, neden }] }. Var olan olayın içeriği değişmez; yalnız sunucu numarası ve saati yazılır */
  MSJ.birlestir = function (G, L) {
    var D = {}, R = { yeni: [], ayni: 0, hatali: [] }, oynadi = false;
    G.olaylar.forEach(function (o) { D[o.id] = o; });
    (L || []).forEach(function (o) {
      var s = MSJ.dogrula(o), v = o && D[o.id];
      if (s) { R.hatali.push({ id: S(o && o.id), neden: s }); return; }
      if (v) {
        if (!ayniIcerik(v, o)) { R.hatali.push({ id: o.id, neden: 'Aynı kimlikle başka içerik' }); return; }
        R.ayni++; if (o.no != null && v.no == null) { v.no = o.no; v.alindi = o.alindi; delete v.ret; oynadi = true; }
        return;
      }
      var k = { id: o.id, konu: o.konu, tip: o.tip, birim: o.birim, kisi: o.kisi, zaman: o.zaman, g: o.g || {} };
      if (o.no != null) { k.no = o.no; k.alindi = o.alindi; }
      D[k.id] = k; G.olaylar.push(k); R.yeni.push(k); oynadi = true;
    });
    if (oynadi) G.rev++;
    return R;
  };
  MSJ.bekleyen = function (G, birimler) { return G.olaylar.filter(function (o) { return o.no == null && !o.ret && (!birimler || birimler.indexOf(o.birim) >= 0); }); };
  var an = function (o) { return Date.parse(o.alindi || o.zaman) || 0; };
  var kisiAn = function (birim, kisi) { return birim + '|' + fold(kisi); };

  /** olaylardan konular: [{ id, tur, birimler, acan, baslik, sablon, kayit, sonT, kime, mesaj: […], durum, oku, ata, son, z }] yeniden eskiye */
  MSJ.konular = function (L) {
    var K = {}, out = [];
    L.map(function (o, i) { return [o, i]; }).sort(function (a, b) {
      var x = a[0], y = b[0]; if (x.no != null && y.no != null) return x.no - y.no; if ((x.no != null) !== (y.no != null)) return x.no != null ? -1 : 1;
      return an(x) - an(y) || a[1] - b[1];
    }).forEach(function (z) {
      var o = z[0], g = o.g || {}, k = K[o.konu], ms;
      if (o.tip === 'ac') {
        if (k) return;
        k = K[o.konu] = { id: o.konu, tur: g.tur, birimler: g.birimler.slice(), acan: { birim: o.birim, kisi: o.kisi }, baslik: g.baslik, sablon: g.sablon || '', kayit: g.kayit || null, sonT: g.sonT == null ? null : g.sonT, kime: g.kime || '',
          zaman: an(o), mesaj: [], durum: 'acik', kapayan: null, oku: {}, ata: {}, sira: {} };
        out.push(k);
      }
      if (!k || k.birimler.indexOf(o.birim) < 0) return;   // konusu henüz gelmemiş ya da konuda olmayan birimin olayı: gösterilmez
      if (o.tip === 'ac' || o.tip === 'yaz') {
        if (k.tur === 'duyuru' && o.birim !== k.acan.birim) return;
        ms = { id: o.id, birim: o.birim, kisi: o.kisi, metin: g.metin, cevap: g.cevap || null, zaman: an(o), gitti: o.no != null, dosya: !!o.dosya, ret: o.ret || '', geri: false };
        k.sira[o.id] = k.mesaj.length; k.mesaj.push(ms);
        k.oku[kisiAn(o.birim, o.kisi)] = { birim: o.birim, kisi: o.kisi, n: k.mesaj.length - 1, zaman: an(o) };   // yazan, öncekileri okumuştur
        if (o.tip === 'yaz' && k.durum === 'kapandi') { k.durum = 'acik'; k.kapayan = null; }   // kapanan konuya yazılırsa yeniden açılır
      } else if (o.tip === 'oku') {
        var n = k.sira[g.kadar], a = kisiAn(o.birim, o.kisi); if (n == null) return;
        if (!k.oku[a] || k.oku[a].n < n) k.oku[a] = { birim: o.birim, kisi: o.kisi, n: n, zaman: an(o) };
      } else if (o.tip === 'geri') {
        ms = k.mesaj[k.sira[g.olay]]; if (ms && ms.birim === o.birim && fold(ms.kisi) === fold(o.kisi)) { ms.geri = true; ms.metin = ''; ms.cevap = null; }
      } else if (k.tur === 'duyuru' && o.birim !== k.acan.birim) return;
      else if (o.tip === 'durum') { k.durum = g.durum; k.kapayan = g.durum === 'kapandi' ? { birim: o.birim, kisi: o.kisi, zaman: an(o) } : null; }
      else if (o.tip === 'sure') k.sonT = g.sonT == null ? null : g.sonT;
      else if (o.tip === 'ata') k.ata[o.birim] = g.kisi || '';
    });
    out.forEach(function (k) { k.son = k.mesaj.filter(function (m) { return !m.geri; }).pop() || k.mesaj[k.mesaj.length - 1]; k.z = k.son ? k.son.zaman : k.zaman; k.sonG = k.mesaj.filter(function (m) { return !m.geri && !m.ret; }).pop() || null; });   // sonG: geçerli son mesaj; geri alınan ya da sunucunun kabul etmediği yanıt, yanıt sayılmaz

    return out.sort(function (a, b) { return b.z - a.z; });
  };

  /* ---------------- görünüm: kim neyi görür, kimden bekleniyor ----------------
   * ben = { birimler: [bu cihazın birimleri], kisi, personel: yalnız kendi yazışmaları } */
  MSJ.benimBirim = function (k, ben) { return k.birimler.filter(function (b) { return ben.birimler.indexOf(b) >= 0; })[0] || ''; };
  MSJ.karsi = function (k, ben) { var b = k.birimler.filter(function (x) { return ben.birimler.indexOf(x) < 0; }); return b.length ? b : k.birimler.length > 1 ? k.birimler.filter(function (x) { return x !== k.acan.birim; }) : k.birimler.slice(); };
  MSJ.gorur = function (k, ben) {
    var b = MSJ.benimBirim(k, ben), f = fold(ben.kisi); if (!b) return false;
    if (!ben.personel || k.tur === 'duyuru') return true;
    return !!f && (fold(k.ata[b]) === f || (fold(k.kime) === f && (k.acan.birim !== b || k.birimler.length === 1)) || k.mesaj.some(function (m) { return m.birim === b && fold(m.kisi) === f; }));
  };
  MSJ.okunmayan = function (k, ben) {
    var b = MSJ.benimBirim(k, ben), o = k.oku[kisiAn(b, ben.kisi)], bas = o ? o.n + 1 : 0, n = 0, f = fold(ben.kisi);
    for (var i = bas; i < k.mesaj.length; i++) { var m = k.mesaj[i]; if (!m.geri && !(ben.birimler.indexOf(m.birim) >= 0 && fold(m.kisi) === f)) n++; }
    return n;
  };
  /** cevabı kimden bekleniyor → birim ('' kimseden: kapandı, duyuru, birim içi ya da yanıt geldi). Yanıt veren soru sorduysa (?) sıra konuyu açandadır */
  MSJ.kimde = function (k) {
    if (k.durum !== 'acik' || k.tur === 'duyuru' || k.birimler.length < 2 || !k.sonG) return '';
    return k.sonG.birim === k.acan.birim ? k.birimler.filter(function (b) { return b !== k.acan.birim; })[0] : /\?/.test(k.sonG.metin) ? k.acan.birim : '';
  };
  MSJ.yanitlandi = function (k) { return k.durum === 'acik' && k.tur === 'konu' && k.birimler.length > 1 && !!k.sonG && k.sonG.birim !== k.acan.birim && !MSJ.kimde(k); };
  var suresi = function (k) { return k.tur === 'konu' && k.durum === 'acik' && k.sonT != null && (k.birimler.length < 2 || (!!MSJ.kimde(k) && MSJ.kimde(k) !== k.acan.birim)); };
  MSJ.bende = function (k, ben) { var b = MSJ.kimde(k); return !!b && ben.birimler.indexOf(b) >= 0; };
  MSJ.gecikti = function (k, bugun) { return suresi(k) && k.sonT < bugun; };
  MSJ.sonYazi = function (k, bugun) {
    if (!suresi(k)) return null;
    var f = k.sonT - bugun; return f < 0 ? [(-f) + ' gün geçti', 'gec'] : f === 0 ? ['Son gün bugün', 'bugun'] : f === 1 ? ['Yarına kadar', 'yakin'] : [f + ' gün var', 'var'];
  };
  /** mesajı karşı taraf okudu mu: 'bekliyor' (gönderilmedi) · 'gitti' · 'okundu' · 'ret' */
  MSJ.iletim = function (k, n) {
    var m = k.mesaj[n]; if (m.ret) return 'ret';
    var okuyan = Object.keys(k.oku).some(function (a) { var o = k.oku[a]; return o.n >= n && (k.birimler.length > 1 ? o.birim !== m.birim : fold(o.kisi) !== fold(m.kisi)); });
    return okuyan ? 'okundu' : m.gitti ? 'gitti' : m.dosya ? 'dosya' : 'bekliyor';
  };
  /** duyuruyu okuyan ve okumayan bölgeler */
  MSJ.duyuruOkuma = function (k) {
    var ok = {}, son = k.mesaj.length - 1; Object.keys(k.oku).forEach(function (a) { var o = k.oku[a]; if (o.n >= son && o.birim !== k.acan.birim && (!ok[o.birim] || o.zaman < ok[o.birim].zaman)) ok[o.birim] = { kisi: o.kisi, zaman: o.zaman }; });
    var H = k.birimler.filter(function (b) { return b !== k.acan.birim; });
    return { toplam: H.length, okuyan: H.filter(function (b) { return ok[b]; }).map(function (b) { return { birim: b, kisi: ok[b].kisi, zaman: ok[b].zaman }; }), okumayan: H.filter(function (b) { return !ok[b]; }) };
  };
  MSJ.SUZGEC = [['', 'Açık'], ['bende', 'Sizden beklenen'], ['karsida', 'Yanıt beklediğiniz'], ['gec', 'Geciken'], ['duyuru', 'Duyurular'], ['kapali', 'Kapanan']];
  var suzgec = { '': function (k, ben) { return k.durum === 'acik' || MSJ.okunmayan(k, ben) > 0; },   // kapanmış ama yeni mesajı okunmamış yazışma da görünür
    bende: MSJ.bende, karsida: function (k, ben) { var b = MSJ.kimde(k); return !!b && ben.birimler.indexOf(b) < 0; }, gec: function (k, ben, bugun) { return MSJ.gecikti(k, bugun); },
    duyuru: function (k) { return k.tur === 'duyuru'; }, kapali: function (k) { return k.durum === 'kapandi'; } };
  MSJ.suz = function (K, f, q, ben, bugun) {
    var F = suzgec[f] || suzgec[''], w = fold(q).split(' ').filter(Boolean);
    return K.filter(function (k) {
      if (!w.length) return F(k, ben, bugun);   // arama açıkken süzgeç aranmaz: bütün yazışmalarda aranır
      var t = fold([k.baslik, MSJ.birimler().length ? k.birimler.slice(0, 3).map(MSJ.birimAd).join(' ') : '', k.kayit ? [k.kayit.unit, k.kayit.hk, k.kayit.ek].join(' ') : '', k.ad || ''].concat(k.mesaj.map(function (m) { return m.kisi + ' ' + m.metin; })).join(' '));
      return w.every(function (x) { return t.indexOf(x) >= 0; });
    });
  };
  MSJ.sayilar = function (K, ben, bugun) {
    var R = { okunmayan: 0, konu: 0, acik: 0, bende: 0, karsida: 0, gec: 0, bendeGec: 0, duyuru: 0, kapali: 0 };
    K.forEach(function (k) {
      var n = MSJ.okunmayan(k, ben); if (n) { R.okunmayan += n; R.konu++; }
      if (k.durum === 'kapandi') { R.kapali++; return; }
      R.acik++; if (k.tur === 'duyuru') R.duyuru++; if (suzgec.karsida(k, ben)) R.karsida++;
      var g = MSJ.gecikti(k, bugun), b = MSJ.bende(k, ben); if (b) R.bende++; if (g) { R.gec++; if (b) R.bendeGec++; }
    });
    return R;
  };

  /* ---------------- istatistik ----------------
   * Yalnız iki birim arasındaki konular. Yanıt süresi: konunun açılmasından karşı birimin ilk mesajına kadar geçen saat (takvim saati).
   * Zamanında: ilk yanıtın günü son günü geçmemiş. Payda: son günü olan ve yanıtlanmış ya da son günü geçmiş konular. */
  var gunSeri = function (ms) { var d = new Date(ms); return DT.serial(d.getFullYear(), d.getMonth() + 1, d.getDate()); };
  MSJ.gunSeri = gunSeri;
  MSJ.ilkYanit = function (k) { for (var i = 1; i < k.mesaj.length; i++) if (k.mesaj[i].birim !== k.acan.birim && !k.mesaj[i].geri && !k.mesaj[i].ret) return k.mesaj[i]; return null; };
  var ortanca = function (L) { if (!L.length) return null; var s = L.slice().sort(function (a, b) { return a - b; }), n = s.length >> 1; return s.length % 2 ? s[n] : (s[n - 1] + s[n]) / 2; };
  var topla = function (L, bugun) {
    var R = { n: L.length, acik: 0, gec: 0, kapali: 0, yanit: 0, ort: null, ortanca: null, sureli: 0, zamaninda: 0 }, s = [];
    L.forEach(function (k) {
      var y = MSJ.ilkYanit(k); if (k.durum === 'acik') R.acik++; else R.kapali++; if (MSJ.gecikti(k, bugun)) R.gec++;
      if (y) { R.yanit++; s.push(Math.max(0, y.zaman - k.zaman) / 3600000); }
      if (k.sonT != null && (y || k.sonT < bugun)) { R.sureli++; if (y && gunSeri(y.zaman) <= k.sonT) R.zamaninda++; }
    });
    R.ort = s.length ? s.reduce(function (a, b) { return a + b; }, 0) / s.length : null; R.ortanca = ortanca(s);
    return R;
  };
  MSJ.istatistik = function (K, bugun, o) {
    o = o || {};
    var L = K.filter(function (k) { return k.tur === 'konu' && k.birimler.length === 2 && (!o.bas || gunSeri(k.zaman) >= o.bas) && (!o.son || gunSeri(k.zaman) <= o.son); });
    var grup = function (f) { var G = {}, A = []; L.forEach(function (k) { var a = f(k); if (!G[a]) { G[a] = []; A.push(a); } G[a].push(k); }); return A.map(function (a) { return Object.assign({ k: a }, topla(G[a], bugun)); }).sort(function (x, y) { return y.n - x.n || (x.k < y.k ? -1 : 1); }); };
    return { top: topla(L, bugun), birim: grup(function (k) { return k.birimler.filter(function (b) { return b !== k.acan.birim; })[0]; }), acan: grup(function (k) { return k.acan.birim; }), konu: grup(function (k) { return k.sablon || ''; }),
      ay: grup(function (k) { var d = new Date(k.zaman); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2); }).sort(function (a, b) { return a.k < b.k ? -1 : 1; }) };
  };
  MSJ.sureYazi = function (saat) {
    if (saat == null) return '–'; var dk = Math.round(saat * 60); if (dk < 60) return dk + ' dk'; if (saat < 48) return (Math.round(saat * 10) / 10).toString().replace('.', ',') + ' sa';
    return (Math.round(saat / 24 * 10) / 10).toString().replace('.', ',') + ' gün';
  };

  /* ---------------- dosya yolu (veritabanına ya da sunucuya bağlı olmayan cihaz) ---------------- */
  /** hedef birimin görmesi gereken konuların bütün olayları; hedef kendi birimiyse (bölge bilgisayarı) bütün konular */
  MSJ.paket = function (G, ben, hedef, zaman) {   // ben.birimler: cihazın bu roldeki birimleri; yalnız onların taraf olduğu konular yazılır
    var V = {}, bn = ben.birimler || [ben.birim]; G.olaylar.forEach(function (o) { if (o.tip === 'ac' && o.g.birimler.indexOf(hedef) >= 0 && o.g.birimler.some(function (b) { return bn.indexOf(b) >= 0; })) V[o.konu] = o; });
    var L = G.olaylar.filter(function (o) {
      var a = V[o.konu]; if (!a || o.ret) return false;
      return !(a.g.tur === 'duyuru' && o.birim !== a.birim && o.birim !== hedef && a.birim !== hedef);   // duyuruda başka bölgenin okuması yazılmaz
    }).map(function (o) { var k = { id: o.id, konu: o.konu, tip: o.tip, birim: o.birim, kisi: o.kisi, zaman: o.zaman, g: o.g }; if (o.no != null) { k.no = o.no; k.alindi = o.alindi; } return k; });
    var p = { tur: MSJ.TUR, surum: MSJ.SURUM, gonderen: { birim: ben.birim, kisi: S(ben.kisi) }, hedef: hedef, olusturma: zaman || new Date().toISOString(), olaylar: L };
    p.ozet = root.VD.sha256(sirali(L)); return p;
  };
  MSJ.dosyaAdi = function (hedef, bugun) { return 'DonorTakip_Mesaj_' + S(hedef).replace(/[^A-Za-z]/g, '').toUpperCase() + '_' + DT.iso(bugun) + '.json'; };
  /** paket bu cihaza uygun mu → '' ya da sorun */
  MSJ.paketSorun = function (p, ben) {
    if (!p || p.tur !== MSJ.TUR || !Array.isArray(p.olaylar)) return 'Bu dosya bir mesaj dosyası değil';
    if (+p.surum > MSJ.SURUM) return 'Dosya daha yeni bir sürümle hazırlanmış: uygulamayı güncelleyin';
    if (root.VD.sha256(sirali(p.olaylar)) !== p.ozet) return 'Dosya hazırlandıktan sonra değişmiş ya da bozulmuş: kullanılmadı';
    return ben.birimler.indexOf(p.hedef) < 0 ? 'Bu dosya ' + MSJ.birimAd(p.hedef) + ' için hazırlanmış' : '';
  };
  root.MSJ = MSJ;
})(typeof window !== 'undefined' ? window : globalThis);
