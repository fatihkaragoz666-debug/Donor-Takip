/* Donör Takip – “TÜRKÖK Bağışçı Kabul ve Ret Kriterleri” sayfası: bölgede EŞLEŞME › /es/kriter, Koordinasyon’da Eşleşme masası › /kt/es/kriter.
 *
 * Kullanıcı belgenin PDF’ini bir kez yükler; belge bu cihazda saklanır (IndexedDB, bütün görünümlerde ortak; yedeğe ve paylaşılan dosyalara
 * girmez). Arama kutusuna yazıldıkça belgede ilgili bölümler bulunur ve belgenin kendi metniyle, sayfa numarasıyla gösterilir. İnternet
 * gerekmez. PDF’in okunması js/pdf-oku.js’te, maddelere ayırma ve arama js/kriter.js’tedir; burada yalnız ekran vardır.
 * app.js’in çizim ve depolama işlevleri A ile verilir (app.js › KRE); sayfanın kabını (başlık, sekmeler) ve yolunu da app.js verir.
 *
 *   Yükleme   PDF okunur → okunabilir mi (taranmış, açmak için şifre isteyen, yazısız PDF açık bir açıklamayla geri çevrilir) → özet gösterilir →
 *             onayla kaydedilir. İzinleri kısıtlı ama şifre sorulmadan açılan PDF okunur (js/pdf-sifre.js).
 *             Uygulama güncellenip okuyucu değişirse saklanan PDF kendiliğinden yeniden okunur.
 *   Arama     boş kutuda başlıklar listelenir; bir iki harfte o harflerle başlayan başlıklar; sonrası tam arama (KR.ara).
 *   Sonuç     en ilgili bölüm açık gelir (tablo satırıysa sütun adlarıyla); “Sayfayı göster” o sayfanın bütün maddelerini açar.
 * Uygulama belgeyi yorumlamaz ve karar üretmez: gösterilen her şey belgenin kendi metnidir.
 */
(function (root) {
  'use strict';
  root.KriterEkran = function (A) {
    var KR = root.KR, P = root.PDFOku, h = A.h, num = A.num, I = A.I, E = {};
    var AD = 'TÜRKÖK Bağışçı Kabul ve Ret Kriterleri', KISA = 'Kabul ve Ret Kriterleri', ENCOK = 40 * 1024 * 1024;
    var D = null, U = { q: '', acik: null, lim: 12, harf: '' }, araT = 0;
    E.AD = AD; E.KISA = KISA;

    function boyutYazi(n) { return n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
    function zamanYazi(ms) { var d = new Date(ms), p = function (n) { return (n < 10 ? '0' : '') + n; }; return ms ? p(d.getDate()) + '.' + p(d.getMonth() + 1) + '.' + d.getFullYear() : ''; }
    // belgenin (en çok maddesi olan) tablosunun sütun adları; başka düzende tablolar da varsa sayısı
    function sutunYazi(B) {
      var baska = (B.tablolar || []).filter(function (t) { return t.satir; }).length - 1;
      return B.sutun ? B.sutun.filter(function (x) { return x; }).join(' · ') + (baska > 0 ? ' (ve ' + baska + ' tablo daha)' : '') : '';
    }
    function korumaYazi(B) { return B.bilgi && B.bilgi.korumali ? 'İzinleri kısıtlı PDF (' + B.bilgi.korumali + '); şifre sorulmadan açıldı' : ''; }
    function maddeSay(B) { return B.madde.filter(function (m) { return m.tur !== 'baslik'; }).length; }
    function kur(k) {
      var L = KR.basliklar(k.belge), kac = {};   // kac: aynı başlık belgede kaç maddede (listede ayırt etmek için)
      L.forEach(function (z) { kac[z.b] = (kac[z.b] || 0) + 1; });
      D = { durum: 'var', k: k, X: KR.dizinKur(k.belge), basliklar: L, kac: kac };
    }
    function depodanAc() {
      D = { durum: 'yukleniyor' };
      A.oku().then(function (k) {
        if (!k || !k.pdf) { D = { durum: 'yok' }; return null; }
        if (k.belge && k.duzen === KR.SURUM && k.okuyucu === P.SURUM) { kur(k); return null; }
        // uygulama güncellendi: saklanan PDF yeni okuyucuyla yeniden okunur
        return P.oku(k.pdf).then(function (pdf) {
          k.belge = KR.belgeKur(pdf); k.duzen = KR.SURUM; k.okuyucu = P.SURUM; kur(k);
          return A.oniz() ? null : A.yaz(k).catch(function () { /* yazılamadı: bellekteki belgeyle sürer */ });
        });
      }).catch(function (e) { D = { durum: 'hata', ileti: (e && e.message) || 'Belge açılamadı' }; })
        .then(function () { if (A.sayfada()) A.render(); });
    }
    E.durum = function () { return D ? { durum: D.durum, ad: D.k ? D.k.ad : '', sayfa: D.k ? D.k.belge.sayfaSayisi : 0, madde: D.k ? maddeSay(D.k.belge) : 0, satir: D.k ? D.k.belge.sayi.satir : 0, sutun: D.k ? D.k.belge.sutun : null, soru: U.q } : { durum: 'acilmadi' }; };

    /* ---------------- sayfa ---------------- */
    function yokHtml() {
      var hata = D.durum === 'hata' ? '<div class="issues"><b>Saklanan belge açılamadı</b>' + h(D.ileti) + '. PDF’i yeniden yükleyin.</div>' : '';
      return hata + '<div class="card pad kryok"><h2>Belgeyi yükleyin</h2>' +
        '<div class="small muted">“' + h(AD) + '” belgesinin PDF’ini seçin. Belge bu cihazda saklanır; arama internetsiz çalışır. ' +
        'Yazısı seçilebilen PDF gerekir (taranmış sayfa aranamaz). Belge Sağlık Bakanlığı’nın TÜRKÖK sitesinde yayımlanır: turkok.saglik.gov.tr › TÜRKÖK Bağışçı Kabul-Ret Kriterleri.</div>' +
        (A.oniz() ? '<div class="small muted" style="margin-top:10px">Önizlemede belge yüklenmez: bu cihazın belgesi Koordinasyon › Eşleşme masası › Kriterler sayfasında yüklenir.</div>' : '<div class="btns" style="margin-top:12px"><button class="btn pri" data-act="krSec">' + I.up + 'PDF seç</button></div>') + '</div>';
    }
    E.ekran = function () {
      if (!D) depodanAc();
      var k, sonra = function () { if (k.sonra) k.sonra(); };
      if (D.durum === 'yukleniyor') { k = A.kabuk(I.search, AD, 'Belge açılıyor…'); return { title: KISA, html: k.on + A.bos('Belge açılıyor…') + k.son, after: sonra }; }
      if (D.durum !== 'var') { k = A.kabuk(I.search, AD, 'Hastalık, ilaç ya da durum yazın; belgedeki ilgili bölüm sayfasıyla gelir'); return { title: KISA, html: k.on + yokHtml() + k.son, after: sonra }; }
      var B = D.k.belge;
      k = A.kabuk(I.search, AD, num(B.sayfaSayisi) + ' sayfa · ' + num(maddeSay(B)) + ' madde · ' + h(D.k.ad));
      var html = k.on + '<div class="search krara">' + I.search + '<input class="inp" id="krq" type="search" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="search" aria-label="Belgede ara" ' +
        'placeholder="Hastalık, ilaç ya da durum yazın" value="' + h(U.q) + '"><button class="krsil" id="krsil" type="button" data-act="krTemizle" aria-label="Aramayı temizle"' + (U.q ? '' : ' hidden') + '>×</button></div>';
      html += '<div id="krsonuc">' + sonucHtml() + '</div>';
      html += '<div class="krbelge"><span class="grow small muted">' + h(D.k.ad) + ' · ' + boyutYazi(D.k.boyut) + (D.k.tarih ? ' · ' + zamanYazi(D.k.tarih) + ' tarihinde yüklendi' : '') + '</span><button class="btn sm" data-act="krBelge">' + I.doc + 'Belge</button></div>';
      html += '<div class="krnot small muted">Yanıtlar yüklediğiniz belgenin kendi metnidir; uygulama yorum katmaz. Karar için belgenin güncel hâli ve hekim değerlendirmesi esastır.</div>';
      return { title: KISA, html: html + k.son, after: function () { sonra(); bagla(); } };
    };
    function bagla() {
      var g = A.el('#krq'); if (!g) return;
      g.addEventListener('input', function () {
        U.q = g.value; U.acik = null; U.lim = 12; U.harf = '';
        var s = A.el('#krsil'); if (s) s.hidden = !U.q;
        clearTimeout(araT); araT = setTimeout(yenile, 130);
      });
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter') { clearTimeout(araT); yenile(); g.blur(); } });
      if (U.odak) { U.odak = false; g.focus(); try { g.setSelectionRange(g.value.length, g.value.length); } catch (e) { /* desteklenmiyor */ } }
    }
    function yenile() { var l = A.el('#krsonuc'); if (l && D && D.durum === 'var') l.innerHTML = sonucHtml(); }
    function soruYaz(q) { U.q = q; U.acik = null; U.lim = 12; U.harf = ''; var g = A.el('#krq'), s = A.el('#krsil'); if (g) g.value = q; if (s) s.hidden = !q; yenile(); }

    /* ---------------- sonuçlar ---------------- */
    function isaretli(t, es) {
      if (!es) return h(t);
      var R = KR.isaretler(t, es), o = '', son = 0;
      for (var i = 0; i < R.length; i++) { o += h(t.slice(son, R[i][0])) + '<mark>' + h(t.slice(R[i][0], R[i][1])) + '</mark>'; son = R[i][1]; }
      return o + h(t.slice(son));
    }
    // kapalı kartta gösterilen kısa metin: aranan kelimenin çevresi
    function kisaMetin(m, es) {
      var T = KR.tablo(D.k.belge, m), aday = m.tur === 'satir' ? m.h.filter(function (x, c) { return x && c !== T.baslikSutun && T.grupSutun.indexOf(c) < 0; }) : [m.m], t = aday.join(' · ');
      if (es) for (var i = 0; i < aday.length; i++) { var R = KR.isaretler(aday[i], es); if (R.length) { var a = Math.max(0, R[0][0] - 60); t = (a > 0 ? '…' : '') + aday[i].slice(a > 0 ? aday[i].indexOf(' ', a) + 1 : 0); break; } }
      return t.length > 190 ? t.slice(0, t.lastIndexOf(' ', 190)) + '…' : t;
    }
    function govdeHtml(m, es) {
      var T = KR.tablo(D.k.belge, m), o = '';   // sütun adları maddenin kendi tablosundan
      if (m.tur === 'satir') m.h.forEach(function (x, c) {
        if (!x || c === T.baslikSutun || T.grupSutun.indexOf(c) >= 0) return;
        var ad = T.sutun && T.sutun[c] ? T.sutun[c] : '';
        o += '<div class="krh">' + (ad ? '<span class="krad">' + h(ad) + '</span>' : '') + '<span class="krv">' + isaretli(x, es) + '</span></div>';
      });
      else if (m.tur === 'paragraf') o = '<div class="krh"><span class="krv">' + isaretli(m.m, es) + '</span></div>';
      return o;
    }
    function sayfaYazi(m) { return 's. ' + m.s + (m.s2 && m.s2 !== m.s ? '–' + m.s2 : ''); }
    function kartHtml(m, es, acik, enIlgili) {
      var baslik = m.b ? isaretli(m.b, es) : h(kisaMetin(m, null).slice(0, 70));
      return '<div class="card krm' + (acik ? ' acik' : '') + (enIlgili ? ' en' : '') + '">' +
        '<button class="krmb" type="button" data-act="krAc" data-i="' + m.i + '" aria-expanded="' + (acik ? 'true' : 'false') + '">' +
        '<span class="grow">' + (enIlgili ? '<span class="kren">En ilgili bölüm</span>' : '') + '<span class="krt">' + baslik + '</span>' + (m.g ? '<span class="krg">' + h(m.g) + '</span>' : '') + '</span>' +
        '<span class="pillx krs">' + sayfaYazi(m) + '</span></button>' +
        (acik ? '<div class="krgov">' + (govdeHtml(m, es) || '<div class="small muted">Bölüm başlığı</div>') + '</div><div class="btns krbtn"><button class="btn sm" data-act="krSayfa" data-s="' + m.s + '" data-i="' + m.i + '">' + I.doc + 'Sayfayı göster</button>' +
          '<button class="btn sm" data-act="krKopya" data-i="' + m.i + '">' + I.copy + 'Kopyala</button></div>'
          : (m.tur !== 'baslik' ? '<div class="krkisa">' + isaretli(kisaMetin(m, es), es) + '</div>' : '')) + '</div>';
    }
    function listeHtml(L, bos) {
      if (!L.length) return '<div class="card pad">' + A.bos(bos || 'Başlık bulunamadı') + '</div>';
      // aynı başlık birden çok maddedeyse (Abse: akut · Abse: kronik) altına maddenin başı yazılır; yoksa hangisi olduğu anlaşılmaz
      return '<div class="card krliste">' + L.map(function (z) {
        var ek = D.kac[z.b] > 1 ? kisaMetin(D.k.belge.madde[z.i], null) : '';
        if (ek.length > 84) ek = ek.slice(0, ek.lastIndexOf(' ', 84)) + '…';
        return '<button class="krsatir" type="button" data-act="krMadde" data-i="' + z.i + '"><span class="grow"><span class="krsb2">' + h(z.b) + '</span>' + (ek ? '<span class="krek">' + h(ek) + '</span>' : '') + '</span><span class="pillx krs">s. ' + z.s + '</span></button>';
      }).join('') + '</div>';
    }
    function gozAtHtml() {
      var L = D.basliklar, B = D.k.belge;
      if (!L.length) return '<div class="card pad">' + A.bos('Aramak için yukarıya yazın', 'Belgede ' + num(maddeSay(B)) + ' bölüm var.') + '</div>';
      var harfler = [], gor = {};
      L.forEach(function (z) { var c = z.b.replace(/^[^0-9A-Za-zÇĞİÖŞÜçğıöşü]+/, '').charAt(0).toLocaleUpperCase('tr'); z.c = c; if (c && !gor[c]) { gor[c] = 1; harfler.push(c); } });
      var sec = U.harf && gor[U.harf] ? U.harf : '', liste = sec ? L.filter(function (z) { return z.c === sec; }) : L;
      return '<div class="sec-title">Başlıklar<span class="krsay">' + num(L.length) + '</span></div>' +
        (harfler.length > 3 ? '<div class="chips krharf">' + harfler.map(function (c) { return '<button class="chip' + (c === sec ? ' on' : '') + '" data-act="krHarf" data-v="' + h(c) + '">' + h(c) + '</button>'; }).join('') + '</div>' : '') + listeHtml(liste);
    }
    function sonucHtml() {
      var q = U.q.trim();
      if (!q) return gozAtHtml();
      var kel = KR.kelimeler(q);
      if (kel.length === 1 && kel[0].d.length < 3 && !/\s$/.test(U.q)) return '<div class="krozet small muted">“' + h(q) + '” ile başlayan başlıklar</div>' + listeHtml(KR.baslikAra(D.k.belge, q), 'Bu harflerle başlayan başlık yok; yazmayı sürdürün');
      var S = KR.ara(D.X, U.q, { sinir: 80 });
      if (!S.sonuc.length) {
        return '<div class="card pad">' + A.bos('Belgede “' + q + '” ile ilgili bölüm bulunamadı', 'Başka bir yazımla ya da daha kısa bir kelimeyle deneyin.') +
          (S.oneri.length ? '<div class="small muted" style="margin:0 0 8px">Bunu mu demek istediniz?</div><div class="chips">' + S.oneri.map(function (o) { return '<button class="chip" data-act="krOneri" data-v="' + h(o) + '">' + h(o) + '</button>'; }).join('') + '</div>' : '') +
          '<div class="btns" style="margin-top:12px"><button class="btn sm" data-act="krTemizle">Başlıklara göz at</button></div></div>';
      }
      var not = [];
      if (S.ilgili.length) not.push('Belgede ' + S.ilgili.map(function (x) { return '“' + h(x) + '”'; }).join(', ') + ' olarak da arandı');
      if (S.yok && S.yok.length) not.push('belgede geçmeyen: ' + S.yok.map(function (x) { return '“' + h(x) + '”'; }).join(', '));
      U.ilk = S.sonuc[0].i;
      var o = '<div class="krozet small muted">' + num(S.toplam) + ' bölüm' + (not.length ? ' · ' + not.join(' · ') : '') + '</div>', acik = U.acik == null ? U.ilk : U.acik;
      S.sonuc.slice(0, U.lim).forEach(function (r, n) { o += kartHtml(D.k.belge.madde[r.i], r.es, r.i === acik, n === 0); });
      if (S.sonuc.length > U.lim) o += '<button class="btn block krdaha" data-act="krDaha">Daha fazla göster (' + num(S.sonuc.length - U.lim) + ')</button>';
      return o;
    }
    function sonEs(i) {   // maddenin o anki aramada eşleşen kelimeleri
      var q = U.q.trim(); if (!q || !D) return null;
      var S = KR.ara(D.X, U.q, { sinir: 200 }), r = S.sonuc.filter(function (z) { return z.i === i; })[0];
      return r ? r.es : null;
    }
    function maddeMetni(m) {
      var T = KR.tablo(D.k.belge, m), o = m.b ? [m.b] : [];
      if (m.tur === 'satir') m.h.forEach(function (x, c) { if (x && c !== T.baslikSutun) o.push((T.sutun && T.sutun[c] ? T.sutun[c] + ': ' : '') + x); });
      else if (m.m && m.m !== m.b) o.push(m.m);
      return o.join('\n') + '\n(' + D.k.ad + ', ' + sayfaYazi(m) + ')';
    }
    function sayfaSheet(s, vurgu) {
      var B = D.k.belge, L = B.madde.filter(function (m) { return m.s === s || (m.s < s && m.s2 >= s); }), es = vurgu != null ? sonEs(vurgu) : null;
      var o = '<h3>Sayfa ' + s + ' / ' + B.sayfaSayisi + '</h3><div class="sub">' + h(D.k.ad) + '</div><div class="krsayfa">';
      L.forEach(function (m) {
        if (m.tur === 'baslik') { o += '<div class="krsb">' + h(m.b) + '</div>'; return; }
        o += '<div class="krsm' + (m.i === vurgu ? ' vurgu' : '') + '"' + (m.i === vurgu ? ' id="krvurgu"' : '') + '>' + (m.b ? '<div class="krt">' + (m.i === vurgu ? isaretli(m.b, es) : h(m.b)) + (m.g ? '<span class="krg">' + h(m.g) + '</span>' : '') + '</div>' : '') + govdeHtml(m, m.i === vurgu ? es : null) + '</div>';
      });
      if (!L.length) o += '<div class="small muted">Bu sayfada madde yok.</div>';
      o += '</div><div class="btns"><button class="btn" data-act="krSayfa" data-s="' + (s - 1) + '"' + (s <= 1 ? ' disabled' : '') + '>' + I.left + 'Önceki</button><button class="btn" data-act="krSayfa" data-s="' + (s + 1) + '"' + (s >= B.sayfaSayisi ? ' disabled' : '') + '>Sonraki' + I.right + '</button>' +
        '<button class="btn pri" data-act="closeSheet">Kapat</button></div>';
      A.sheet(o);
      var v = A.el('#krvurgu'); if (v && v.scrollIntoView) v.scrollIntoView({ block: 'center' });
    }
    function belgeSheet() {
      var k = D.k, B = k.belge, sr = function (x, y) { return y ? '<div class="ktsr"><span>' + x + '</span><b>' + h(y) + '</b></div>' : ''; };
      A.sheet('<h3>' + I.doc + 'Belge</h3><div class="sub">' + h(AD) + '</div>' +
        sr('Dosya', k.ad) + sr('Boyut', boyutYazi(k.boyut)) + sr('Sayfa', num(B.sayfaSayisi)) + sr('Madde', num(maddeSay(B)) + (B.sayi.satir ? ' (tablo satırı ' + num(B.sayi.satir) + ')' : '')) +
        sr('Sütunlar', sutunYazi(B)) + sr('Koruma', korumaYazi(B)) + sr('Belgenin başlığı', B.bilgi.baslik) + sr('Yüklendi', zamanYazi(k.tarih)) + sr('Hazırlayan program', B.bilgi.uretici || B.bilgi.olusturan) +
        '<div class="small muted" style="margin:10px 0 12px">Belge yalnız bu cihazda durur. Başka cihaza aynı PDF yüklenir: “PDF’i paylaş” dosyayı gönderir.</div>' +
        '<div class="btns"><button class="btn" data-act="krPaylas">' + I.share + 'PDF’i paylaş</button>' + (A.oniz() ? '' : '<button class="btn" data-act="krSec">' + I.up + 'Başka PDF yükle</button><button class="btn danger" data-act="krKaldir">Belgeyi kaldır</button>') +
        '<button class="btn pri" data-act="closeSheet">Kapat</button></div>');
    }

    /* ---------------- yükleme ---------------- */
    var NEDEN = {
      tarama: ['Bu PDF taranmış sayfalardan oluşuyor', 'İçinde seçilebilir yazı yok; bu yüzden aranamaz. Yazısı seçilebilen kopyasını yükleyin. Belge Sağlık Bakanlığı’nın TÜRKÖK sitesinde yayımlanır (turkok.saglik.gov.tr › TÜRKÖK Bağışçı Kabul-Ret Kriterleri).'],
      sifreli: ['Bu PDF açılırken şifre istiyor', 'Şifreyle açılan PDF okunamaz: uygulama şifre sormaz ve saklamaz. Belgenin şifresiz kopyasını yükleyin (bilgisayarda şifresiyle açıp Yazdır › “PDF olarak kaydet”).'],
      koruma: ['Bu PDF’in koruması açılamadı', 'Belge uygulamanın tanımadığı bir yöntemle korunuyor. Bilgisayarda açıp Yazdır › “PDF olarak kaydet” ile korumasız bir kopya üretin ve onu yükleyin.'],
      bos: ['Bu PDF’te yazı bulunamadı', 'Sayfalarda aranabilecek yazı yok.'],
      cozulemedi: ['Bu PDF’in harfleri çözülemedi', 'Dosyada yazı tipi eşlemi eksik: yazı ekranda görünse de kopyalanamaz ve aranamaz. Belgenin başka bir kopyasını deneyin.'],
      pdfdegil: ['Seçilen dosya bir PDF değil', 'Uzantısı .pdf olan belgeyi seçin.'],
      bozuk: ['PDF okunamadı', 'Dosya bozuk ya da eksik inmiş olabilir; yeniden indirip deneyin.'],
      buyuk: ['Dosya çok büyük', 'En çok 40 MB’lik PDF yüklenir.']
    };
    function geriCevir(neden, ad, ek) {
      var n = NEDEN[neden] || NEDEN.bozuk;
      A.sheet('<h3>Belge yüklenmedi</h3><div class="iared" role="alert"><b>' + h(n[0]) + '</b><span>' + h(ad) + '</span></div><div class="sub">' + h(n[1]) + (ek ? ' (' + h(ek) + ')' : '') + '</div>' +
        '<div class="small muted" style="margin-bottom:12px">' + (D && D.durum === 'var' ? 'Cihazdaki belgeye dokunulmadı.' : 'Cihaza bir şey kaydedilmedi.') + '</div><div class="btns"><button class="btn pri" data-act="closeSheet">Tamam</button></div>');
    }
    function oku(buf, ad) {   // → Promise<{ belge } | { neden, ek }>
      if (buf.byteLength > ENCOK) return Promise.resolve({ neden: 'buyuk' });
      return P.oku(buf).then(function (pdf) {
        var dr = KR.durum(pdf);
        if (!dr.ok) return { neden: dr.neden };
        var belge = KR.belgeKur(pdf);
        return maddeSay(belge) ? { belge: belge } : { neden: 'bos' };
      }, function (e) { return { neden: e && e.kod === 'SIFRELI' ? (e.neden === 'gerek' ? 'sifreli' : 'koruma') : e && e.kod === 'PDF_DEGIL' ? 'pdfdegil' : 'bozuk', ek: e && e.kod === 'BOZUK' ? e.message : '' }; });
    }
    function onaySor(buf, ad, belge, giris) {
      var ornek = KR.basliklar(belge).slice(0, 400), ilk = [];
      for (var i = 0; i < ornek.length && ilk.length < 4; i += Math.max(1, Math.floor(ornek.length / 4))) ilk.push(ornek[i].b);
      var sr = function (x, y) { return y ? '<div class="ktsr"><span>' + x + '</span><b>' + h(y) + '</b></div>' : ''; };
      A.sheet('<h3>' + I.doc + 'Belge okundu</h3><div class="sub">' + (giris ? h(giris) + ' ' : '') + 'Kaydedince “' + h(AD) + '” sayfasında bu belgede arama yapılır.</div>' +
        sr('Dosya', ad + ' · ' + boyutYazi(buf.byteLength)) + sr('Sayfa', num(belge.sayfaSayisi)) + sr('Madde', num(maddeSay(belge)) + (belge.sayi.satir ? ' (tablo satırı ' + num(belge.sayi.satir) + ')' : '')) +
        sr('Sütunlar', sutunYazi(belge)) + sr('Örnek başlıklar', ilk.join(' · ')) + sr('Koruma', korumaYazi(belge)) +
        (D && D.durum === 'var' ? '<div class="issues" style="margin-top:10px"><b>Şimdiki belgenin yerine geçer</b>' + h(D.k.ad) + ' kaldırılır.</div>' : '') +
        '<div class="btns" style="margin-top:12px"><button class="btn" data-act="closeSheet">Vazgeç</button><button class="btn pri" id="krKaydet">Belgeyi kaydet</button></div>');
      var dg = A.el('#krKaydet');
      if (dg) dg.onclick = function () {
        A.kapat();
        var k = { v: 1, ad: ad, boyut: buf.byteLength, tarih: Date.now(), pdf: buf, belge: belge, duzen: KR.SURUM, okuyucu: P.SURUM };
        A.yaz(k).then(function () {
          kur(k); U = { q: '', acik: null, lim: 12, harf: '', odak: true };
          A.olay('Kabul ve Ret Kriterleri belgesi yüklendi', ad + ' · ' + belge.sayfaSayisi + ' sayfa · ' + maddeSay(belge) + ' madde');
          A.toast('Belge kaydedildi: ' + num(maddeSay(belge)) + ' madde');
          if (A.sayfada()) A.render(); else A.git();
        }, function (e) { A.toast('Belge kaydedilemedi: ' + ((e && e.message) || 'depo hatası')); });
      };
    }
    /** Seçilen PDF’i yükler (onay penceresiyle). */
    E.yukle = function (buf, ad) {
      if (A.oniz()) { A.busy(false); A.toast('Önizlemede belge yüklenmez'); return Promise.resolve(false); }
      A.busy(true, 'PDF okunuyor…');
      return oku(buf, ad).then(function (R) {
        A.busy(false);
        if (R.belge) { onaySor(buf, ad, R.belge); return true; }
        geriCevir(R.neden, ad, R.ek); return false;
      }, function (e) { A.busy(false); geriCevir('bozuk', ad, e && e.message); return false; });
    };
    /** Uygulamaya paylaşılan ve başka türü tanınmayan PDF: kriter belgesine benziyorsa yüklemeyi önerir. → Promise<önerildi mi> */
    E.oner = function (buf, ad) {
      if (A.oniz()) return Promise.resolve(false);
      return oku(buf, ad).then(function (R) {
        if (!R.belge) return false;
        var t = KR.duz(R.belge.madde.slice(0, 400).map(function (m) { return m.b + ' ' + (m.h ? m.h.join(' ') : m.m); }).join(' ')), adDuz = KR.duz(ad);
        if (!(/kriter/.test(t + ' ' + adDuz) && /kabul|\bret\b|red\b/.test(t + ' ' + adDuz))) return false;
        onaySor(buf, ad, R.belge, 'Bu PDF bir Organizasyon Talebi formu değil; kabul ve ret kriterleri belgesine benziyor.');
        return true;
      }, function () { return false; });
    };

    /* ---------------- eylemler ---------------- */
    E.ACT = {
      krSec: function () { A.kapat(); A.sec(); },
      krTemizle: function () { soruYaz(''); var g = A.el('#krq'); if (g) g.focus(); },
      krOneri: function (el) { soruYaz(el.dataset.v || ''); },
      krHarf: function (el) { U.harf = U.harf === el.dataset.v ? '' : el.dataset.v; yenile(); },
      krDaha: function () { U.lim += 24; yenile(); },
      krAc: function (el) { var i = +el.dataset.i, simdi = U.acik == null ? U.ilk : U.acik; U.acik = simdi === i ? -1 : i; yenile(); },
      krMadde: function (el) {
        var m = D.k.belge.madde[+el.dataset.i]; if (!m) return;
        A.sheet('<h3>' + h(m.b || KISA) + '</h3><div class="sub">' + (m.g ? h(m.g) + ' · ' : '') + sayfaYazi(m) + '</div><div class="krsayfa"><div class="krsm">' + govdeHtml(m, null) + '</div></div>' +
          '<div class="btns"><button class="btn" data-act="krSayfa" data-s="' + m.s + '" data-i="' + m.i + '">' + I.doc + 'Sayfayı göster</button><button class="btn" data-act="krKopya" data-i="' + m.i + '">' + I.copy + 'Kopyala</button><button class="btn pri" data-act="closeSheet">Kapat</button></div>');
      },
      krSayfa: function (el) { var s = +el.dataset.s; if (s >= 1 && s <= D.k.belge.sayfaSayisi) sayfaSheet(s, el.dataset.i != null ? +el.dataset.i : null); },
      krKopya: function (el) { var m = D.k.belge.madde[+el.dataset.i]; if (m) A.kopya(maddeMetni(m)); },
      krBelge: function () { if (D && D.durum === 'var') belgeSheet(); },
      krPaylas: function () { A.kapat(); A.paylas(new Uint8Array(D.k.pdf), /\.pdf$/i.test(D.k.ad) ? D.k.ad : D.k.ad + '.pdf', 'application/pdf', AD, AD); },
      krKaldir: function () {
        A.onay('Belge kaldırılsın mı?', '“' + D.k.ad + '” bu cihazdan silinir; arama için PDF’i yeniden yüklemeniz gerekir. Kayıtlarınıza dokunulmaz.', 'Belgeyi kaldır', true, function () {
          var ad = D.k.ad;
          A.sil().then(function () { D = { durum: 'yok' }; U = { q: '', acik: null, lim: 12, harf: '' }; A.olay('Kabul ve Ret Kriterleri belgesi kaldırıldı', ad); A.toast('Belge kaldırıldı'); if (A.sayfada()) A.render(); }, function (e) { A.toast('Kaldırılamadı: ' + ((e && e.message) || '')); });
        });
      }
    };
    return E;
  };
})(typeof window !== 'undefined' ? window : globalThis);
