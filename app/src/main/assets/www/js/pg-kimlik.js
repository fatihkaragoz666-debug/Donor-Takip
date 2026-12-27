/* Donör Takip – T.C. Kimlik No merkez veritabanında (PGKM, 1.0.118): Koordinasyon’un PostgreSQL sayfasındaki seçenek ve kart, bölgenin
 * veritabanı sayfasındaki satır, alma ve kurulum pencerelerindeki açıklamalar.
 * Numara veritabanında kaynağın tablolarından ayrı, kısıtlı bir tabloda durur (dt.bagisci_kimlik; model 3). Veritabanı işleri js/postgres.js’tedir
 * (PG.kimlikPlan, PG.kimlikYukle, PG.kimlikSil, PG.kimlikDurum); numaranın cihazdaki yeri js/tckn.js’tedir (kişi tablosunun yanındaki dizi).
 * app.js’in içindeki çizim ve bağlantı işlevleri A ile verilir (app.js › PGKM).
 *
 *   Koordinasyon  numaralar kurulumda ve kurulum paketinde yüklenir (seçenek açıkken); kurulu veritabanına “T.C. Kimlik No’ları veritabanına
 *                 yükle” ile: önce ne değişeceği gösterilir, onaydan sonra yazılır, yazılan geri okunarak doğrulanır. “Kaldır” hepsini siler.
 *   Bölge         verisini veritabanından alırken kendi bağışçılarının numarası da gelir (PG.bolgeDilim); numaralar yüklenince “yeni veri var”.
 * Ekrana, olay kaydına ve hata iletisine numaranın kendisi yazılmaz: yalnız sayılar.
 */
(function (root) {
  'use strict';
  root.PgKimlik = function (A) {
    var PG = root.PG, h = A.h, num = A.num, I = A.I, E = {};
    var TABLO = 'dt.bagisci_kimlik';
    var KIM = 'Koordinasyon, Eşleşme ve Mihmandarlık rolleri hepsini; bölge kullanıcısı yalnız kendi bağışçılarınınkini okur. Rapor, Mali İşler ve Genel rolleri okuyamaz.';

    /* ---- seçenek: kurulumda ve kurulum paketinde numaralar da yüklensin mi (açık gelir; cihazda kalır) ---- */
    E.secili = function () { return A.ayar().pgKimlik !== false; };
    E.sec = function (acik) {
      A.ayar().pgKimlik = !!acik; A.kaydet();
      A.toast(acik ? 'T.C. Kimlik No kurulumda ve kurulum paketinde veritabanına yüklenecek' : 'T.C. Kimlik No veritabanına yüklenmeyecek');
      A.render();
    };
    /* ---- bu cihazdaki numaralar: veri kaynağının BAĞIŞÇI kartlarından (kart tablosu değişince yeniden hesaplanır) ---- */
    var on = { B: null, tc: null, rev: -1, L: [] };
    E.cihaz = function () {
      var B = A.bagisci();
      if (!B) return { hazir: A.bagisciHazir(), n: 0, L: [], kart: 0 };
      if (on.B !== B || on.tc !== B.tc || on.rev !== A.rev()) on = { B: B, tc: B.tc, rev: A.rev(), L: PG.kimlikSatirlar(B) };
      return { hazir: true, n: on.L.length, L: on.L, kart: B.n };
    };
    var cihazYazi = function (C) { return !C.hazir ? 'okunuyor…' : C.n ? num(C.n) + ' / ' + num(C.kart) + ' bağışçının numarası' : C.kart ? 'numara yok (veri kaynağı dosyasından okunur)' : 'veri kaynağı yüklü değil'; };

    E.secenekHtml = function () {
      var C = E.cihaz();
      return '<label class="opt pgkopt"><input type="checkbox" data-act-change="pgKimlik"' + (E.secili() ? ' checked' : '') + '><span class="grow">T.C. Kimlik No veritabanına yüklensin' +
        '<div class="s">Bu cihazda: ' + h(cihazYazi(C)) + '. Kurulumda ve kurulum paketinde yüklenir; kaynağın tablolarına girmez, ayrı ve kısıtlı bir tabloda durur.</div></span></label>' +
        '<div class="note">Numarayı ' + h(KIM) + ' Power BI dosyasına ve bölge bildirimlerine girmez. Veritabanı sunucusunu Bilgi Teknolojileri kurar; uygulama sunucu kurmaz.</div>';
    };

    /* ---- veritabanındaki durum (bağlıyken arka planda okunur) ---- */
    E.yenile = function () {
      var u = A.pg();
      if (!A.hazir()) { u.kimlik = null; return Promise.resolve(); }
      return PG.kimlikDurum(A.bag()).then(function (D) { u.kimlik = { D: D, hata: '' }; }, function (e) { u.kimlik = { D: null, hata: A.hataYazi(e) }; }).then(function () { if (A.sayfada('gm/kaynak/pg')) A.render(); });
    };
    var eskiYazi = function (E0) {
      var bilinen = E0.filter(function (z) { return z.n != null; }), top = bilinen.reduce(function (t, z) { return t + z.n; }, 0), bilinmeyen = E0.length - bilinen.length;
      if (!top && !bilinmeyen) return '';
      return top ? num(top) + ' numara' + (bilinmeyen ? ' (ve okunamayan ' + bilinmeyen + ' şema)' : '') : bilinmeyen + ' şemada olabilir (bu kullanıcı okuyamıyor)';
    };
    E.kartHtml = function () {
      var u = A.pg(), mdl = A.model();
      if (!A.hazir()) return '';
      if (mdl < 3) return '<div class="card pad"><h2>T.C. Kimlik No</h2><div class="sub">Bu veritabanı eski modelde (' + mdl + '): numaralar için ayrı ve kısıtlı tablo yok. Bölgelerin T.C. Kimlik No’yu veritabanından alması için önce veritabanını güncelleyin (yukarıda); güncelleme kayıtlara dokunmaz.</div></div>';
      var K = u.kimlik;
      if (!K) { setTimeout(E.yenile, 30); return '<div class="card pad"><h2>T.C. Kimlik No</h2><div class="muted">Okunuyor…</div></div>'; }
      var D = K.D, C = E.cihaz(), html = '<div class="card pad" id="pgKimlikKart"><h2>T.C. Kimlik No</h2><div class="sub">Bağışçının numarası veritabanında kaynağın tablolarından ayrı, kısıtlı bir tabloda durur (' + TABLO + '). ' +
        'Bölge, verisini veritabanından alırken yalnız kendi bağışçılarının numarasını alır.</div>';
      if (!D) return html + '<div class="pguyari" role="alert"><b>Okunamadı</b><span>' + h(K.hata) + '</span></div><div class="btns" style="margin-top:8px"><button class="btn" data-act="pgKimlikYenile">Yeniden oku</button></div></div>';
      if (!D.var) return html + '<div class="pguyari" role="alert"><b>Tablo kurulmamış</b><span>Veritabanında bağışçı kartının tekil anahtarı yok; numaralar yüklenemez.</span></div></div>';
      var eski = eskiYazi(D.eski || []), yukler = D.yazar && C.n > 0;
      html += A.sr('Veritabanında', !D.okur ? 'bu kullanıcı okuyamaz' : D.n ? num(D.n) + ' bağışçının numarası' + (D.son ? ' · son yazım ' + A.zaman(D.son) + (D.yazan ? ' · ' + D.yazan : '') : '') : 'numara yok') +
        A.sr('Bu bilgisayarda', cihazYazi(C)) + (eski ? A.sr('Saklanan eski şemalarda', eski) : '');
      if (D.okur && !D.n && C.n) html += '<div class="pgyeni" role="status"><b>Bölgeler veritabanından T.C. Kimlik No alamıyor.</b> Veritabanında numara yok. Bu bilgisayardaki numaraları yükleyin: bölgeler “yeni veri var” uyarısını görür ve verisini alınca numaralar gelir.</div>';
      if (!D.okur) html += '<div class="small muted" style="margin-top:8px">Numarayı Koordinasyon, Eşleşme ve Mihmandarlık rolleri okur.</div>';
      html += (yukler ? '<button class="btn pri block" style="margin-top:12px" data-act="pgKimlikYukle">' + I.up + 'T.C. Kimlik No’ları veritabanına yükle</button>' :
        D.yazar ? '<div class="small muted" style="margin-top:8px">Yüklemek için bu bilgisayarda numara olmalı: Türkiye veri kaynağı dosyasını (Excel) yükleyin ya da Veri kaynağı sayfasından “Yalnız T.C. Kimlik No’ları dosyadan al”.</div>' :
          '<div class="small muted" style="margin-top:8px">Numaraları veritabanını kuran kullanıcı ve Koordinasyon rolü (dt_koordinasyon) yükler.</div>') +
        (D.siler && ((D.okur && D.n) || eski) ? '<div class="btns" style="margin-top:8px"><button class="btn" data-act="pgKimlikKaldir">Veritabanından kaldır…</button></div>' : '') +
        '<div class="note">Önce ne değişeceği gösterilir. Yazılan numaralar aynı işlemde geri okunur ve bu bilgisayardakilerle karşılaştırılır; tutmazsa hiçbir şey yazılmaz. ' + h(KIM) +
        ' Kaç numaranın eklendiği, değiştiği ve silindiği veritabanının kurulum geçmişine yazılır; numaranın kendisi hiçbir kayda geçmez.</div></div>';
      return html;
    };

    /* ---- yükleme: plan → onay → yazım (geri okunarak doğrulanır) ---- */
    var satir = function (ad, deger, vurgu) { return '<tr><td>' + ad + '</td><td class="r">' + (vurgu ? '<b>' + num(deger) + '</b>' : num(deger)) + '</td></tr>'; };
    var planTablo = function (P) {
      return '<div class="tscroll" style="margin-top:10px"><table class="t vkt">' + satir('Bu bilgisayardaki numara', P.gelen) + satir('Veritabanında şimdi', P.once) + satir('Eklenecek', P.yeni, true) + satir('Değişecek (veritabanındaki farklı)', P.degisen, P.degisen > 0) +
        satir('Aynı (dokunulmaz)', P.ayni) + (P.kartsiz ? satir('Kartı veritabanında olmayan (yazılmaz)', P.kartsiz) : '') + '</table></div>';
    };
    E.yukle = function () {
      var C = E.cihaz();
      if (!A.hazir()) { A.toast('Önce veritabanına bağlanın'); return; }
      if (!C.n) { A.toast('Bu bilgisayarda T.C. Kimlik No yok'); return; }
      A.busy(true, 'Veritabanındaki numaralarla karşılaştırılıyor…');
      PG.kimlikPlan(A.bag(), C.L).then(function (P) {
        A.busy(false);
        var ad = A.vtAd(), yazilacak = P.yeni + P.degisen;
        if (P.gecersiz) { A.hata('T.C. Kimlik No yüklenemedi', new Error(P.gecersiz + ' numara veritabanının denetiminden geçmiyor. Veri kaynağı dosyasını yeniden yükleyin.')); return; }
        if (!yazilacak) {
          A.sheet('<h3>T.C. Kimlik No veritabanında güncel</h3><div class="sub">' + h(ad) + '</div><div class="vkok"><b>Yazılacak bir şey yok.</b> Bu bilgisayardaki ' + num(P.kartli) + ' numara veritabanındakilerle aynı.</div>' + planTablo(P) +
            '<div class="btns"><button class="btn pri" data-act="closeSheet">Tamam</button></div>');
          return;
        }
        A.sheet('<h3>T.C. Kimlik No’ları veritabanına yükle</h3><div class="sub">' + h(ad) + '</div>' + planTablo(P) +
          (P.degisen ? '<div class="pguyari" role="alert" style="margin-top:10px"><b>' + num(P.degisen) + ' bağışçının veritabanındaki numarası farklı</b><span>Bu bilgisayardaki numara yazılacak (veri kaynağı dosyasındaki). Emin değilseniz vazgeçin ve dosyayı kontrol edin.</span></div>' : '') +
          (P.kartsiz ? '<div class="small" style="margin-top:8px">' + num(P.kartsiz) + ' bağışçının kartı veritabanında yok: numarası yazılmaz. Veritabanı bu bilgisayardaki kaynaktan eskiyse önce “Yeniden kur” ya da “Veritabanına yaz”.</div>' : '') +
          '<div class="note">Numaralar ' + TABLO + ' tablosuna yazılır; kaynağın tablolarına, iz kaydına ve Power BI dosyasına girmez. ' + h(KIM) + ' Yüklemeden sonra bölgeler “yeni veri var” uyarısını görür.</div>' +
          '<div class="btns"><button class="btn" data-act="closeSheet">Vazgeç</button><button class="btn pri" id="pgKimlikOk">' + I.up + num(yazilacak) + ' numarayı yükle</button></div>');
        var ok = A.el('#pgKimlikOk');
        if (ok) ok.onclick = function () { A.kapat(); yaz(C.L, ad); };
      }).catch(function (e) { A.busy(false); A.hata('T.C. Kimlik No karşılaştırılamadı', e); });
    };
    function yaz(L, ad) {
      var u = A.pg();
      A.busy(true, 'T.C. Kimlik No veritabanına yazılıyor ve geri okunuyor…');
      PG.kimlikYukle(A.bag(), L).then(function (Y) {
        A.busy(false); u.kimlik = null;
        A.olay('T.C. Kimlik No veritabanına yüklendi', ad + ' · ' + num(Y.yeni) + ' eklendi, ' + num(Y.degisen) + ' değişti, ' + num(Y.ayni) + ' aynı' + (Y.kartsiz ? ', ' + num(Y.kartsiz) + ' kartı yok' : '') + ' · veritabanında ' + num(Y.sonra) + ' numara · geri okunarak doğrulandı');
        A.sheet('<h3>T.C. Kimlik No yüklendi</h3><div class="sub">' + h(ad) + '</div><div class="vkok"><b>' + num(Y.yazilan) + ' numara yazıldı; veritabanında ' + num(Y.sonra) + ' bağışçının numarası var.</b> Yazılanlar geri okundu ve bu bilgisayardakilerle karşılaştırıldı: aynı.</div>' +
          '<div class="small" style="margin-top:8px">Bölgeler, veritabanı sayfasında “Merkezde bölgeniz için yeni veri var” uyarısını görür; “Bölge verisini veritabanından al” ile kendi bağışçılarının numarasını alır. Telefonlar, bölge bilgisayarının kaydettiği kurulum paketiyle alır.</div>' +
          '<div class="btns"><button class="btn pri" data-act="closeSheet">Tamam</button></div>');
        A.render();
      }).catch(function (e) { A.busy(false); u.kimlik = null; A.hata('T.C. Kimlik No yüklenemedi', e); A.render(); });
    }
    E.kaldir = function () {
      var u = A.pg(), D = u.kimlik && u.kimlik.D;
      if (!A.hazir() || !D) { A.toast('Önce veritabanına bağlanın'); return; }
      var eski = eskiYazi(D.eski || []), kendi = (D.eski || []).filter(function (z) { return z.siler; }).length, baska = (D.eski || []).length - kendi;
      A.onay('T.C. Kimlik No’ları veritabanından kaldır', 'Veritabanındaki ' + (D.n != null ? num(D.n) + ' ' : '') + 'numara silinir' + (eski && kendi ? '; saklanan eski şemalardakiler de (' + eski + ')' : '') + '. Bölgeler bundan sonra veritabanından numara alamaz. ' +
        'Bu bilgisayardaki ve bölge cihazlarındaki numaralara dokunulmaz; numaralar istenince yeniden yüklenir.' + (baska ? ' Saklanan ' + baska + ' eski şemadaki numaraları yalnız veritabanını kuran kullanıcı kaldırabilir.' : ''), 'Kaldır', true, function () {
        A.busy(true, 'T.C. Kimlik No veritabanından kaldırılıyor…');
        PG.kimlikSil(A.bag()).then(function (Z) {
          A.busy(false); u.kimlik = null;
          var ne = Z.eski.reduce(function (t, z) { return t + z.n; }, 0);
          A.olay('T.C. Kimlik No veritabanından kaldırıldı', A.vtAd() + ' · ' + num(Z.n) + ' numara silindi' + (ne ? ' · saklanan eski şemalardan ' + num(ne) : '') + (Z.kalan.length ? ' · ' + Z.kalan.length + ' eski şemaya yetki yetmedi' : ''));
          A.toast(num(Z.n + ne) + ' numara veritabanından kaldırıldı' + (Z.kalan.length ? ' · ' + Z.kalan.length + ' eski şemayı kuran kullanıcı kaldırır' : ''));
          A.render();
        }).catch(function (e) { A.busy(false); u.kimlik = null; A.hata('T.C. Kimlik No kaldırılamadı', e); A.render(); });
      });
    };

    /* ---- açıklamalar: kurulum, yükseltme, veritabanından alma, bölge ---- */
    // kurulumdan önce: düğmenin altındaki not · sonra: “Veritabanı kuruldu” penceresindeki satır
    E.kurNot = function () { var C = E.cihaz(); return !E.secili() ? 'T.C. Kimlik No yüklenmez (seçenek kapalı).' : C.n ? num(C.n) + ' bağışçının T.C. Kimlik No’su da kısıtlı tabloya yüklenir.' : 'Bu cihazda T.C. Kimlik No yok: tablo boş kurulur.'; };
    E.kurulduSatir = function (D) {
      return D && D.kimlik ? '<div class="small" style="margin-top:6px"><b>T.C. Kimlik No:</b> ' + num(D.kimlik) + ' bağışçının numarası kısıtlı tabloya yüklendi; satır sayısı ve içerik özeti veritabanında doğrulandı.</div>' :
        '<div class="small" style="margin-top:6px"><b>T.C. Kimlik No:</b> yüklenmedi (' + (E.secili() ? 'bu cihazda numara yok' : 'seçenek kapalı') + '). Sonradan bu sayfadaki “T.C. Kimlik No” kartından yüklenir.</div>';
    };
    E.yenidenNot = function () { return E.secili() ? ' T.C. Kimlik No’lar kaynaktan yüklenir; kaynakta numarası olmayan bağışçının önceki kurulumdaki numarası taşınır.' : ' T.C. Kimlik No yeni kuruluma yüklenmez ve taşınmaz (seçenek kapalı).'; };
    E.paketYazi = function (M) { return M.kimlikYazilan && M.kimlikYazilan.n ? ' · T.C. Kimlik No: ' + num(M.kimlikYazilan.n) + ' bağışçı (sql/07_kimlik.sql)' : ' · T.C. Kimlik No yok'; };
    E.yukseltYazi = function (eski) {
      return eski < 2 ? 'bölgeler kendi kullanıcılarıyla bağlanabilir, bildirimlerini veritabanına gönderebilir; T.C. Kimlik No için ayrı ve kısıtlı bir tablo eklenir (boş).' : 'T.C. Kimlik No için ayrı ve kısıtlı bir tablo eklenir (boş); numaralar sonra bu sayfadan yüklenir ve bölgelere veritabanından ulaşır.';
    };
    E.modelUyari = function (mdl) { return mdl < 2 ? 'Bölgelerin kendi kullanıcılarıyla bağlanması, bildirimlerini veritabanına göndermesi ve T.C. Kimlik No’yu alması için model ' + PG.SURUM + ' gerekir.' : 'Bölgelerin T.C. Kimlik No’yu veritabanından alması için model ' + PG.SURUM + ' gerekir.'; };
    // Koordinasyon kaynağı veritabanından alırken: numaralar okunur ve doğrulanır → { harita, n } ya da null (tablo yok, rol okuyamıyor)
    E.oku = function () {
      return PG.kimlikOku(A.bag()).then(function (Z) {
        if (!Z.ok) { var e = new Error('Veritabanından gelen T.C. Kimlik No’lar veritabanındakiyle tutmuyor (gelen ' + Z.n + ', veritabanında ' + Z.vtN + '). Hiçbir şey alınmadı; yeniden deneyin.'); e.kod = 'ICERIK'; throw e; }
        return Z.var && Z.okur ? Z : null;
      });
    };
    // bölge sayfası: veritabanında bölgenin gördüğü numara sayısı (K: PG.kimlikDurum sonucu ya da null)
    E.bolgeSatir = function (K, okunuyor) {
      return A.sr('T.C. Kimlik No', !K ? (okunuyor ? 'okunuyor…' : '–') : !K.var ? 'veritabanı eski modelde: Koordinasyon güncelleyince gelir' : !K.okur ? 'bu kullanıcı okuyamıyor' : K.n ? 'bölgenizin ' + num(K.n) + ' bağışçısının numarası veritabanında' : 'veritabanında yok: Koordinasyon yükleyince gelir');
    };
    // bölgenin alma penceresi: veritabanından numara gelmediyse nedeni (k: PG.bolgeDilim’in kimlik bilgisi)
    E.gelmediYazi = function (k) {
      return !k || !k.var ? 'Merkez veritabanı eski modelde: numaralar için Koordinasyon veritabanını güncellemeli ve numaraları yüklemeli. O zamana kadar veri kaynağı dosyasını (Excel) bu cihazda Ayarlar › Excel aktarma’dan yükleyebilirsiniz.' :
        !k.okur ? 'Bu kullanıcının merkez veritabanında T.C. Kimlik No okuma izni yok. Koordinasyon’a bildirin.' :
          'Merkez veritabanına T.C. Kimlik No henüz yüklenmemiş. Koordinasyon yükleyince bu sayfada “yeni veri var” uyarısı çıkar; verinizi yeniden alınca numaralar gelir.';
    };
    return E;
  };
})(typeof window !== 'undefined' ? window : globalThis);
