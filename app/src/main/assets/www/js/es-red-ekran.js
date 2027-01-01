/* Donör Takip – Dashboard › Eşleşme › Red Durumu (/es/red) ve Bağışçı Bilgileri (/es/bagisci) sayfaları; Hasta Türü sayfasındaki hasta yaşı kartı.
 * Hesap js/es-red.js’te. app.js’in çizim işlevleri A ile verilir (app.js › ESRE). */
(function (root) {
  'use strict';
  root.EsRedEkran = function (A) {
    var ESR = root.ESR, ES = root.ES, DT = root.DT, h = A.h, num = A.num, pct = A.pct, E = {};
    var RENK = { gecici: '#D97706', kalici: '#B3261E', bos: '#8A96A3' }, BAS = ['Toplam', 'Geçici', 'Kalıcı', 'Girilmemiş'];
    var ara = '<div class="esara"></div>', kart = A.kart, tbl = A.tbl, sr = function (o) { return [o.ad, o.n, o.gecici, o.kalici, o.bos]; };
    var tile = function (n, l, s, f, cls) { return '<button class="tile' + (cls ? ' ' + cls : '') + '"' + (f ? ' data-act="esRedListe" data-v="' + f + '"' : ' disabled') + '><div class="n">' + h(num(n)) + '</div><div class="l">' + h(l) + '</div><div class="s">' + h(s) + '</div></button>'; };
    var yilSec = function (R, ad) {
      return '<div class="toolbar"><span class="small grow">Talep yılı</span><select class="inp" style="width:130px;flex:none" aria-label="Talep yılı" data-ui="' + ad + '"><option value="0">Tüm yıllar</option>' +
        R.Y.slice().reverse().map(function (y) { return '<option' + (y === R.yil ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select></div>';
    };
    var yilAl = function (ad) { var y = +A.ui[ad] || 0; return ES.yillar(A.veri(), A.bugun()).indexOf(y) >= 0 ? y : 0; };
    // yatay pay çubukları: ad · çubuk · sayı ve pay
    var cubuk = function (L, top, renk) {
      var en = Math.max.apply(null, L.map(function (x) { return x.n; }).concat([1]));
      return '<div class="escins esrc">' + L.map(function (x) { return '<div><b>' + h(x.ad) + '</b><span class="b"><i style="width:' + (x.n / en * 100).toFixed(1) + '%;background:' + (x.renk || renk) + '"></i></span><span>' + num(x.n) + ' · ' + pct(top ? x.n / top : null) + '</span></div>'; }).join('') + '</div>';
    };
    E.kisaKart = function () {   // Vazgeçme ve İnaktivasyon sayfasındaki özet
      var R = ESR.red(A.veri(), A.bugun(), 0); if (!R.n) return '';
      return kart('Red durumu: sonuca göre', tbl(['Sonuç'].concat(BAS), R.durum.map(sr), sr(R.top)), 'Vazgeçme ya da inaktivasyonla kapanan bağışçı aynı zamanda geçici ya da kalıcı reddedilmiştir; kayıt hem sonucunda hem red durumunda görünür, toplamda bir kez sayılır.') +
        '<button class="btn block" data-act="goto" data-h="/es/red" style="margin:0 0 12px">Red durumu istatistikleri: tıbbi red, nedenler, süresi dolanlar</button>';
    };
    E.red = function () {
      var y = yilAl('esRedYil'), R = ESR.red(A.veri(), A.bugun(), y), T = R.tibbi, B = R.bitis, d = y ? String(y) : 'tüm yıllar';
      var html = '<div class="summary">Vazgeçme ya da sistem inaktivasyonuyla kapanan bağışçı aynı zamanda geçici ya da kalıcı reddedilmiştir. Kayıt hem sonucunda hem red durumunda görünür, toplamda bir kez sayılır.</div>' + yilSec(R, 'esRedYil');
      if (!R.n) return html + kart('Red durumu', '<div class="small muted">Bu seçimde red, vazgeçme ya da inaktivasyon kaydı yok.</div>');
      html += '<div class="tiles">' + tile(R.top.kalici, 'Kalıcı red', pct(R.top.kalici / R.n), 'kalici') + tile(R.top.gecici, 'Geçici red', pct(R.top.gecici / R.n), 'gecici') +
        tile(T.top.n, 'Tıbbi red', T.top.gecici + ' geçici · ' + T.top.kalici + ' kalıcı', 'tibbi') + tile(R.top.bos, 'Red türü girilmemiş', R.top.bos ? 'Dokunup tamamlayın' : 'Eksik yok', R.top.bos ? 'redbos' : '', R.top.bos ? 'warn' : 'ok') + '</div>';
      html += kart('Red durumu · talep yılına göre', A.grafik(R, [R.v.kalici, R.v.gecici].concat(R.v.bos.some(Boolean) ? [R.v.bos] : []), [RENK.kalici, RENK.gecici, RENK.bos], ['Kalıcı red', 'Geçici red'].concat(R.v.bos.some(Boolean) ? ['Girilmemiş'] : [])) + tbl(['Yıl'].concat(BAS), R.yillar.map(sr), y ? null : sr(R.top)));
      html += kart('Sonuca göre · ' + d, tbl(['Sonuç'].concat(BAS), R.durum.map(sr), sr(R.top)));
      if (T.top.n) {
        html += kart('Tıbbi red · ' + d, cubuk([{ ad: 'Geçici', n: T.top.gecici, renk: RENK.gecici }, { ad: 'Kalıcı', n: T.top.kalici, renk: RENK.kalici }, { ad: 'Girilmemiş', n: T.top.bos, renk: RENK.bos }], T.top.n) + ara +
          tbl(['KBM / BKM'].concat(BAS), T.kbm.map(sr), sr(T.top)) + ara + tbl(['Cinsiyet'].concat(BAS), T.cins.map(sr)));
        html += kart('Tıbbi red · talep yılına göre', tbl(['Yıl'].concat(BAS), R.tibbiYillar.map(sr)));
        html += kart('Tıbbi red açıklamaları · ' + d, T.aciklama.length ? tbl(['Açıklama'].concat(BAS), T.aciklama.slice(0, 40).map(sr)) : '<div class="small muted">Henüz açıklama yazılmamış. Eşleşme kaydında Tıbbi Red seçilince “Red açıklaması” kutusu çıkar.</div>',
          (T.aciklama.length > 40 ? 'En çok geçen 40 açıklama; bütünü Excel’e aktarınca İstatistikler sayfasındadır. ' : '') + (T.aciklamasiz ? num(T.aciklamasiz) + ' tıbbi redde açıklama yok.' : ''));
      }
      html += kart('Nedene göre · ' + d, tbl(['Neden'].concat(BAS), R.neden.map(sr), sr(R.top)));
      var bs = function (L) { return L.slice(0, 15).map(function (r) { return A.satir(r, 'Geçici red bitişi: ' + DT.fmt(ES.redBitis(r))); }).join(''); };
      html += kart('Geçici redlerin bitişi · tüm yıllar', '<div class="tiles">' + tile(B.dolan.length, 'Süresi dolan', 'Yeniden değerlendirilebilir', B.dolan.length ? 'redbit' : '', B.dolan.length ? 'warn' : '') + tile(B.yakin.length, '90 gün içinde bitecek', num(B.suren) + ' geçici red sürüyor', '') + '</div>' +
        (B.yakin.length ? '<div class="list esyk">' + bs(B.yakin) + '</div>' : ''), 'Bitiş = red tarihi + süre (ay).' + (B.bilinmeyen ? ' ' + num(B.bilinmeyen) + ' geçici redde tarih ya da süre yazılmamış; bitişi hesaplanamıyor.' : ''));
      return html;
    };
    E.bagisci = function () {
      var y = yilAl('esBgYil'), R = ESR.bagisci(A.veri(), A.bugun(), y), K = R.kan;
      var html = '<div class="summary">Her bağışçı bir kez sayılır: aynı bağışçı numaralı ya da aynı T.C. Kimlik No’lu eşleşmeler tek kişidir, en yeni kaydındaki bilgi alınır.</div>' + yilSec(R, 'esBgYil');
      if (A.kapali()) return html + kart('Bağışçı bilgileri', '<div class="small muted">Kan grubu, doğum ve düşük bilgileri bölgenin kendi cihazında kalır; bildirimle gelmez.</div>');
      html += '<div class="tiles">' + tile(R.bagisci, 'Bağışçı', num(R.erkek) + ' erkek · ' + num(R.kadin) + ' kadın', '') + tile(K.n, 'Kan grubu girilen', num(K.bos) + ' bağışçıda yok', '') +
        tile(R.dogumBilinen, 'Doğum / düşük bilgisi girilen', num(R.kadin) + ' kadın bağışçıda', '') + tile(R.gebelik, 'Doğum ya da düşük öyküsü olan', R.dogumBilinen ? 'Bilgisi girilenler içinde ' + pct(R.gebelik / R.dogumBilinen) : 'Kadın bağışçı', '') + '</div>';
      var KL = K.L.filter(function (x) { return x.n; });
      html += kart('Kan grubu', K.n ? cubuk(KL.slice().sort(function (a, b) { return b.n - a.n; }), K.n, '#B3261E') + ara + tbl(['Kan grubu', 'Bağışçı', 'Pay', 'Erkek', 'Kadın'], KL.map(function (x) { return [x.ad, x.n, pct(x.n / K.n), x.e, x.k]; }), ['Girilen', K.n, pct(1), KL.reduce(function (a, x) { return a + x.e; }, 0), KL.reduce(function (a, x) { return a + x.k; }, 0)]) :
        '<div class="small muted">Kan grubu girilmiş bağışçı yok. Eşleşme kaydında Cinsiyet’in yanındaki kutudan seçin.</div>', K.n ? 'Pay: kan grubu girilen bağışçılar içinde.' : '');
      html += kart('Kadın bağışçılarda doğum ve düşük sayısı', R.dogumBilinen ? tbl(['Sayı', 'Doğum', 'Düşük'], R.dogum.L.map(function (x, i) { return [x.ad, x.n, R.dusuk.L[i].n]; }).concat([['Girilmemiş', R.dogum.bos, R.dusuk.bos]]), ['Kadın bağışçı', R.kadin, R.kadin]) :
        '<div class="small muted">Doğum ya da düşük sayısı girilmiş bağışçı yok. Cinsiyeti Kadın olan kayıtta iki kutu çıkar; hiç yoksa 0 yazın.</div>',
        R.dogumBilinen ? 'Ortalama: ' + A.ondalik(R.dogum.ort) + ' doğum, ' + A.ondalik(R.dusuk.ort) + ' düşük (bilgisi girilenlerde).' : '');
      return html;
    };
    E.hastaYas = function () {
      var R = ESR.hastaYas(A.veri(), A.bugun());
      return kart('Hasta yaşı: erişkin ve pediatrik · yıllara göre', A.grafik(R, [R.L[0].v, R.L[1].v], ['#1B7783', '#C2410C'], ['Erişkin', 'Pediatrik']) + A.tablo(R, R.L, R.tot, { bas: 'Hasta yaşı' }),
        R.girilen ? 'Yaşı girilen ' + num(R.girilen) + ' eşleşme içinde pediatrik payı ' + pct(R.L[1].top / R.girilen) + '.' : 'Hasta yaşı girilmiş eşleşme yok.');
    };
    return E;
  };
})(typeof window !== 'undefined' ? window : globalThis);
