/* Donör Takip – Eşleşme kaydının Sonuç bölümü (Durum ve alt başlıkları, kamuoyu etkisinin sebebi) ve Vazgeçme ve İnaktivasyon sayfasındaki neden kartları.
 * Hesap js/es-neden.js’te. app.js’in çizim işlevleri A ile verilir (app.js › ESNE). Kurallar: docs/es-neden.md */
(function (root) {
  'use strict';
  root.EsNedenEkran = function (A) {
    var ESN = root.ESN, ES = root.ES, DT = root.DT, h = A.h, num = A.num, pct = A.pct, kart = A.kart, E = {};
    var RENK = { vaz: '#C2410C', ina: '#7350B8', kamu: '#9D174D' };
    var etiket = function (durum) { return ES.sonucAd(durum) === ES.INAKTIF ? 'İnaktivasyon nedeni' : 'Vazgeçme nedeni'; };
    var secenek = function (durum, deger) {
      var v = ES.nedenAd(deger), L = ES.nedenListe(durum), var_ = L.indexOf(v) >= 0;
      return '<option value="">— seçin —</option>' + L.map(function (x) { return '<option value="' + h(x) + '"' + (x === v ? ' selected' : '') + '>' + h(x) + '</option>'; }).join('') +
        (v && !var_ ? '<option value="' + h(v) + '" selected>' + h(v) + ' (eski kayıt)</option>' : '');
    };
    /** formun Durum seçimi ve ona bağlı kutular; r: kayıt, durumSec: Durum listesinin HTML’i */
    E.form = function (r, durumSec) {
      return durumSec + '<div class="esneden" id="esNeden" hidden><div class="field"><label for="esNedenS" id="esNedenL">' + etiket(ES.sonuc(r)) + '</label><select class="inp" id="esNedenS" name="neden">' + secenek(ES.sonuc(r), r.neden) + '</select><div class="hint" id="esNedenI" hidden></div></div>' +
        '<div class="field" id="esKamu" hidden><label for="esNedenA">Kamuoyu etkisinin sebebi</label><input class="inp" id="esNedenA" name="nedenAc" list="esNedenD" maxlength="200" autocomplete="off" value="' + h(ESN.sebep(r)) + '" placeholder="Ör. bir haber, sosyal medya paylaşımı">' +
        '<datalist id="esNedenD">' + ESN.sebepler(A.kayitlar()).slice(0, 40).map(function (x) { return '<option value="' + h(x) + '">'; }).join('') + '</datalist>' +
        '<div class="hint">Sebebi kısaca yazın; kişi adı yazmayın. Aynı sebep aynı yazılırsa Vazgeçme ve İnaktivasyon sayfasında birlikte sayılır. Bu cihazda ve yedeğinizde durur, bölge bildirimine yazılmaz.</div></div></div>';
    };
    /** f: form, degisti: sonuç ya da neden değişince */
    E.bagla = function (f, r, degisti) {
      var $ = function (id) { return f.querySelector('#' + id); }, son = {}, onceki = ES.sonucAd(f.durum.value);
      var ciz = function () {
        var d = ES.sonucAd(f.durum.value), L = ES.nedenListe(d), v = f.neden.value;
        $('esNeden').hidden = !L.length && !v; $('esNedenL').textContent = L.length ? etiket(d) : 'Neden';
        $('esNedenI').hidden = L.length > 0; $('esNedenI').textContent = L.length ? '' : 'Neden yazılı ama sonuç seçilmemiş. Durum’da Vazgeçme ya da Sistem İnaktivasyonu seçin.';
        $('esKamu').hidden = v !== ES.KAMUOYU;
      };
      f.durum.addEventListener('change', function () {
        var d = ES.sonucAd(f.durum.value); if (f.neden.value) son[onceki] = f.neden.value;
        // başka sonuca geçince önceki sonucun nedeni kalmaz; geri dönülürse seçilmiş neden gelir
        var L = ES.nedenListe(d), v = L.indexOf(f.neden.value) >= 0 ? f.neden.value : son[d] || (!onceki && L.length && ES.nedenTur(f.neden.value) === ES.nedenTur(L[0]) ? f.neden.value : '');
        f.neden.innerHTML = secenek(d, v); onceki = d; ciz(); degisti('durum');
      });
      f.neden.addEventListener('change', function () { ciz(); degisti('neden'); if (f.neden.value === ES.KAMUOYU) f.nedenAc.focus(); });
      ciz();
    };
    /** kaydedilirken: yazılışı değişmeyen eski değer korunur (kayıt gereksiz yere değişmez) */
    E.oku = function (f, r, o) {
      o.durum = f.durum.value.trim(); o.neden = $v(f, 'esNeden') ? f.neden.value.trim() : '';
      if (o.durum && ES.sonuc(r) === o.durum && ES.sonuc({ durum: r.durum, neden: o.neden }) === o.durum) o.durum = S(r.durum).trim();   // neden değişince eski yazılış başka sonuca düşüyorsa seçilen ad yazılır
      if (o.neden && ES.nedenAd(r.neden) === o.neden) o.neden = S(r.neden).trim();
      o.nedenAc = ES.kamuoyuMu(o) ? f.nedenAc.value.replace(/\s+/g, ' ').trim() : '';
    };
    var S = function (v) { return v == null ? '' : String(v); }, $v = function (f, id) { return !f.querySelector('#' + id).hidden; };
    /** kartlarda: “Neden: Kamuoyu Olumsuz Etkileri (haber)” */
    E.yazi = function (r) { var n = ES.nedenAd(r.neden), s = n === ES.KAMUOYU ? ESN.sebep(r) : ''; return n ? n + (s ? ' (' + s + ')' : '') : ''; };

    var kutu = function (n, l, s, f, cls) { return '<button class="tile' + (cls ? ' ' + cls : '') + '"' + (n && f ? ' data-act="esNedenListe" data-v="' + f + '"' : ' disabled') + '><div class="n">' + h(num(n)) + '</div><div class="l">' + h(l) + '</div><div class="s">' + h(s) + '</div></button>'; };
    var cubuk = function (L, top, renk) {
      var en = Math.max.apply(null, L.map(function (x) { return x.n; }).concat([1]));
      return '<div class="escins esnd">' + L.map(function (x) { return '<div><b>' + h(x.ad) + '</b><span class="b"><i style="width:' + (x.n / en * 100).toFixed(1) + '%;background:' + (x.ad === ESN.NEDENSIZ ? '#8A96A3' : renk) + '"></i></span><span>' + num(x.n) + ' · ' + pct(top ? x.n / top : null) + '</span></div>'; }).join('') + '</div>';
    };
    /** merkez tablosunun toplamı yalnız KBM’si seçilmiş kayıtlardır: fark varsa notu */
    E.merkezsiz = function (top, tur) { var n = ESN.stats(A.veri(), A.bugun())[tur].n - top; return n > 0 ? 'Merkezi (KBM) seçilmemiş ' + num(n) + ' kayıt bu tabloda yok.' : ''; };
    E.kartlar = function () {   // Vazgeçme ve İnaktivasyon sayfası
      var R = ESN.stats(A.veri(), A.bugun()), K = R.kamu, bos = R.vaz.bos + R.ina.bos, html = '';
      html += '<div class="tiles">' + kutu(R.vaz.n, 'Vazgeçme', 'Kayıtları aç', 'vaz') + kutu(R.ina.n, 'Sistem inaktivasyonu', 'Kayıtları aç', 'ina') + kutu(K.n, 'Kamuoyu etkisi', K.n ? (K.bos ? num(K.bos) + ' kayıtta sebep yok' : 'Sebepleri aşağıda') : 'Kayıt yok', 'kamu') +
        kutu(bos, 'Nedeni girilmemiş', bos ? 'Dokunup tamamlayın' : 'Eksik yok', 'nedenbos', bos ? 'warn' : 'ok') + '</div>';
      html += kart('Vazgeçme ve sistem inaktivasyonu · yıllara göre', A.grafik(R, [R.vaz.v, R.ina.v], [RENK.vaz, RENK.ina], ['Vazgeçme', 'Sistem inaktivasyonu']),
        'Tabloda “Bağışçı Vazgeçti”, “Bağışçı Kaynaklı İptal” ve “Bağışçı Kaynaklı İnaktivasyon” yazılı kayıtlar da Vazgeçme’dir.');
      html += kart('Kamuoyu olumsuz etkileri', !K.n ? '<div class="small muted">Nedeni “' + ES.KAMUOYU + '” seçilmiş kayıt yok. Eşleşme kaydında seçilince sebep yazma kutusu çıkar; yazılan sebepler burada sayılır.</div>' :
        A.grafik(R, [K.v], [RENK.kamu], ['Eşleşme']) + (K.L.length ? A.tbl(['Sebep', 'Eşleşme', 'Pay', 'En yeni talep'], K.L.slice(0, 40).map(function (x) { return [x.ad, x.n, pct(x.n / K.n), x.son != null ? DT.fmt(x.son) : '–']; }).concat(K.bos ? [['Sebep yazılmamış', K.bos, pct(K.bos / K.n), '']] : []), ['Toplam', K.n, pct(1), '']) :
          '<div class="small muted">Kayıtların hiçbirinde sebep yazılmamış.</div>') + '<button class="btn ghost block" data-act="esNedenListe" data-v="kamu" style="margin-top:8px">Kayıtları aç ve sebep yaz</button>',
      K.L.length > 40 ? 'En çok geçen 40 sebep; bütünü Excel’e aktarınca İstatistikler sayfasındadır.' : '');
      [['vaz', 'Vazgeçme nedenleri'], ['ina', 'Sistem inaktivasyonu nedenleri']].forEach(function (z) {
        var o = R[z[0]], t; if (!o.n) return; t = ESN.satirlar(o);
        html += kart(z[1], cubuk(o.L, o.n, RENK[z[0]]) + '<div class="esara"></div>' + A.tablo(R, t.L, t.top, { bas: 'Neden' }), 'Yıl = Talep Tarihi yılı; devrettiklerimiz hariç. Her kayıt bir kez sayılır.');
      });
      return html;
    };
    return E;
  };
})(typeof window !== 'undefined' ? window : globalThis);
