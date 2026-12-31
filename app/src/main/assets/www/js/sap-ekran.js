/* Koordinasyon · Mali İşler › SAP’den aktarma (ekran; hesap js/sap.js, ayrıntı docs/sap.md)
 *
 * SAP’den alınan gider listesi (Excel) yüklenir, Türkiye gider tablosuyla satır satır eşlenir. Tabloda olmayan kayıtlar önerileriyle listelenir;
 * kullanıcı onaylayınca tabloya eklenir. SAP’ye hiçbir şey yazılmaz. Liste, kılavuz ve elle düzeltmeler yalnız bu cihazda durur.
 *   SAPE = SAP.Ekran(A) → html(), yukle(buf, ad), kilavuz(buf, ad), kok(buf, ad), sayi(), ACT
 *   A: { h, num, I, ui, toast, onay, sheet, kapat, el, olay, busy, bugun, zaman, T, adlar, sec, oku, yaz, sil, ciz, eklendi, kaydet, hata, kabuk } */
(function (root) {
  'use strict';
  var SAP = root.SAP, DT = root.DT; if (!SAP) return;
  var EN = 40, TL = function (v) { return (+v).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ₺'; };
  var GRUP = [['kontrol', 'Kontrol edilecek', 'Eksik ya da kesin olmayan alanı olan yeni kayıtlar. “Düzelt” ile tamamlayın'], ['hazir', 'Eklenmeye hazır', 'Alanları SAP metninden ve önceki kayıtlarınızdan dolduruldu. Tabloya siz onaylayınca eklenir'],
    ['bekle', 'Bekletilen', 'Şimdilik eklenmemesini istediğiniz kayıtlar'], ['fark', 'Farklı işlenmiş', 'Hem SAP’de hem tabloda var; tabloda hesap, tarih ya da fonksiyon değişik yazılmış'],
    ['yalniz', 'Yalnız tabloda', 'Tabloda var, SAP listesinin kapsadığı tarihlerde SAP’de karşılığı yok'], ['bol', 'Bölünmüş', 'SAP’deki bir satır tabloda birkaç satıra ayrılmış ya da birleştirilmiş; toplamları aynı'],
    ['ters', 'Ters kayıt', 'SAP’de girilip geri alınmış satırlar; toplamları sıfır olduğu için tabloya eklenmez']];
  var NE = { hesap: 'Tablodaki hesap kodu farklı', tarih: 'Tablodaki tarih farklı', fonk: 'Tablodaki fonksiyon, masraf yerinden farklı' };

  SAP.Ekran = function (A) {
    var h = A.h, num = A.num, I = A.I, ui = A.ui, E = {}, K = null, KL = null, DZ = {}, SON = null, OG = null, hazir = 0, bel = null, zam = null;
    var duz = function (not) { return String(not || '').replace(/^\d+--/, '').replace(/_/g, ' '); };
    function al() {
      if (!hazir) { hazir = 1; Promise.all(['sapListe', 'sapKilavuz', 'sapDuzen', 'sapSon', 'sapModel'].map(function (k) { return A.oku(k).catch(function () { return null; }); })).then(function (r) { K = r[0] && r[0].surum === SAP.SURUM && Array.isArray(r[0].R) ? r[0] : null; KL = r[1] && r[1].hs ? r[1] : null; DZ = r[2] && typeof r[2] === 'object' ? r[2] : {}; SON = r[3] || null; OG = r[4] && r[4].surum === SAP.SURUM ? r[4] : null; }).then(function () { hazir = 2; A.ciz(); }); }
      return hazir === 2;
    }
    /** eşleme ve öneriler; tablo, liste, kılavuz ya da düzeltme değişince yeniden */
    function hesap() {
      var T = A.T(); if (!K || !T) return null;
      if (bel && bel.T === T && bel.v === T._.v && bel.K === K && bel.KL === KL) return bel;
      var Es = SAP.esle(K, T, { kilavuz: KL, kf: OG && OG.KF }), M = SAP.ogren(K, Es, { adlar: A.adlar(), onceki: OG }), an = bel && bel.K === K ? bel.an : SAP.anahtar(K);
      bel = { T: T, v: T._.v, K: K, KL: KL, E: Es, M: M, an: an, O: null, denet: SAP.denetle(K, Es, KL) };
      bel.bos = !Es.eslenen && !OG;   // tabloda bu dönem yok ve daha önce öğrenilmiş bir şey de yok: öneri yapılmaz
      bel.O = bel.bos ? [] : Es.atlanan.concat(Es.yeni).map(function (j) { return oner(bel, j); }); grupla(bel);
      return bel;
    }
    function oner(B, j) { var x = DZ[B.an[j]], o = SAP.duzelt(SAP.oner(K, B.E, B.M, j), x, B.M); o.bekle = !!(x && x.bekle); return o; }
    function grupla(B) {
      B.g = { kontrol: B.O.filter(function (o) { return !o.bekle && o.neden.length; }), hazir: B.O.filter(function (o) { return !o.bekle && !o.neden.length; }), bekle: B.O.filter(function (o) { return o.bekle; }), fark: B.E.fark, yalniz: B.E.yalniz, bol: B.E.bol, ters: B.E.ters };
      var top = function (L) { return L.reduce(function (a, o) { return a + Math.round(o.tutar * 100); }, 0) / 100; }; B.tl = { kontrol: top(B.g.kontrol), hazir: top(B.g.hazir), bekle: top(B.g.bekle), hepsi: top(B.O) };
    }
    // öğrenilenler liste yüklenince ve kayıt eklenince saklanır (yalnız bu cihazda)
    function ogrenSakla(B) { if (!B || !B.E.eslenen) return Promise.resolve(); OG = SAP.model(B.M, B.E); return A.yaz('sapModel', OG); }
    var gun = function (t) { return t == null ? '–' : DT.fmt(t); }, sapYazi = function (r) { return r.m || r.b || r.hsAd; };
    var rozet = function (ad, v, ek) { return '<div class="spa"><span>' + ad + '</span><b' + (v ? '' : ' class="yok"') + '>' + h(v || 'boş') + (ek ? ' <i>' + ek + '</i>' : '') + '</b></div>'; };
    function kartYeni(o) {
      var r = K.R[o.s], kn = /konaklama/i.test(o.not) && o.bag;
      return '<div class="utki sp ' + (o.neden.length ? 'fark' : 'ayni') + '"><div class="t"><b>' + h(duz(o.not) || r.hsAd) + '</b><span>' + TL(o.tutar) + '</span></div><div class="s">' + h([gun(o.tarih), DT.khbm ? DT.khbm(o.bolge) : o.bolge].join(' · ')) + '</div><div class="s spm">SAP: ' + h(sapYazi(r)) + '</div>' +
        '<div class="spg">' + rozet('Fonksiyon', o.fonk) + rozet('Kişi', o.kisi) + (o.bag ? rozet('Bağışçı', o.isim, o.yeniAd && !o.elle ? 'yeni' : '') : '') + (kn ? rozet('Gün', o.gun == null ? '' : String(o.gun)) + rozet('Refakatçi', o.ref) : '') + '</div>' +
        (o.neden.length ? '<div class="utkb spn">' + o.neden.map(h).join('<br>') + '</div>' : '') +
        '<div class="d"><span class="spd"><button class="btn sm' + (o.neden.length ? ' pri' : '') + '" data-act="sapDuzelt" data-v="' + o.s + '">Düzelt</button>' + (o.neden.length && !SAP.eksik(o).length ? '<button class="btn sm" data-act="sapTamam" data-v="' + o.s + '">Böyle doğru</button>' : '') + (o.bekle ? '<button class="btn sm" data-act="sapBekle" data-v="' + o.s + '">Listeye geri al</button>' : '') + '</span><span>' + (r.ref ? 'Belge ' + h(r.ref) : 'SAP satırı ' + r.x) + '</span></div></div>';
    }
    var kayitDug = function (z) { return '<button class="btn sm" data-act="goto" data-h="/kt/mali/kayit/' + z.i + '">Kaydı aç</button>'; };
    function kartFark(B, f) {
      var r = K.R[f.s], z = B.E.L[f.t], Lr = f.ne === 'tarih' ? [['Tarih', gun(r.bt), gun(z.t)]] : f.ne === 'hesap' ? [['Hesap', r.hsAd + ' (' + B.E.Kd[f.s] + ')', z.not || z.kalem]] : [['Fonksiyon', root.GM.FONK[B.E.fonk(r)], z.fY]];
      return '<div class="utki sp fark"><div class="t"><b>' + h(NE[f.ne]) + '</b><span>' + TL(r.u) + '</span></div><div class="s">' + h([gun(r.bt), DT.khbm ? DT.khbm(z.bY) : z.bY].join(' · ')) + '</div><div class="s spm">SAP: ' + h(sapYazi(r)) + '</div><table class="utkf"><thead><tr><th></th><th>SAP</th><th>Tablo</th></tr></thead><tbody>' + Lr.map(function (x) { return '<tr class="agir"><th>' + x[0] + '</th><td>' + h(x[1]) + '</td><td>' + h(x[2]) + '</td></tr>'; }).join('') + '</tbody></table><div class="d">' + kayitDug(z) + '<span>Kayıt ' + (z.i + 1) + '</span></div></div>';
    }
    function kartTablo(z, ek) { return '<div class="utki sp fazla"><div class="t"><b>' + h(duz(z.not) || z.kalem) + '</b><span>' + TL(z.u / 100) + '</span></div><div class="s">' + h([gun(z.t), DT.khbm ? DT.khbm(z.bY) : z.bY, z.isim].filter(Boolean).join(' · ')) + '</div>' + (ek || '') + '<div class="d">' + kayitDug(z) + '<span>Kayıt ' + (z.i + 1) + '</span></div></div>'; }
    function kartSap(j, ek) { var r = K.R[j]; return '<div class="utki sp"><div class="t"><b>' + h(r.hsAd) + '</b><span>' + TL(r.u) + '</span></div><div class="s">' + h([gun(r.bt), DT.khbm ? DT.khbm(r.bolge) : r.bolge].join(' · ')) + '</div><div class="s spm">SAP: ' + h(sapYazi(r)) + '</div>' + (ek ? '<div class="s">' + ek + '</div>' : '') + '<div class="d"><span>' + (r.ref ? 'Belge ' + h(r.ref) : 'SAP satırı ' + r.x) + '</span></div></div>'; }
    function kartGrup(B, k, x) {
      if (k === 'fark') return kartFark(B, x); if (k === 'yalniz') return kartTablo(B.E.L[x]);
      var satir = function (ad, u) { return '<tr><td>' + h(ad) + '</td><td class="sag">' + TL(u) + '</td></tr>'; }, S0 = x.s || x, r = K.R[S0[0]];
      return '<div class="utki sp"><div class="t"><b>' + h(r.hsAd) + '</b><span>' + (k === 'ters' ? '0,00 ₺' : TL(S0.reduce(function (a, j) { return a + Math.round(K.R[j].u * 100); }, 0) / 100)) + '</span></div><table class="utkf spt"><thead><tr><th>SAP</th><th class="sag">Tutar</th></tr></thead><tbody>' + S0.map(function (j) { return satir(gun(K.R[j].bt) + ' · ' + sapYazi(K.R[j]), K.R[j].u); }).join('') + '</tbody></table>' +
        (x.t ? '<table class="utkf spt"><thead><tr><th>Tablo</th><th class="sag">Tutar</th></tr></thead><tbody>' + x.t.map(function (q) { var z = B.E.L[q]; return satir(gun(z.t) + ' · ' + [duz(z.not) || z.kalem, z.isim].filter(Boolean).join(' · '), z.u / 100); }).join('') + '</tbody></table>' : '') + '</div>';
    }
    function liste(L, ciz) { var n = ui.sapLim || EN; return '<div class="utkl">' + L.slice(0, n).map(ciz).join('') + '</div>' + (L.length > n ? '<button class="btn block" data-act="sapDaha">Daha fazla göster (' + num(L.length - n) + ')</button>' : ''); }
    function mutabakat(B) {
      var t = B.E.tutar, kalan = B.tl.hepsi, f = Math.round((t.sap - t.tablo) * 100) / 100, yok = !B.O.length, sf = Math.round((f - kalan) * 100) / 100;
      return '<div class="card pad spo' + (yok && !f ? ' tam' : '') + '"><h2>' + (yok ? (f ? 'SAP ile tablo arasında ' + TL(Math.abs(f)) + ' fark var' : 'Tablo SAP ile kuruşu kuruşuna aynı') : num(B.O.length) + ' yeni kayıt tabloya eklenmeyi bekliyor') + '</h2>' +
        '<div class="spt3"><div><span>SAP listesi</span><b>' + TL(t.sap) + '</b></div><div><span>Tabloda</span><b>' + TL(t.tablo) + '</b></div><div><span>Eklenecek</span><b>' + TL(kalan) + '</b></div></div>' +
        '<div class="small muted">' + (sf ? 'Bekleyenler eklendikten sonra ' + TL(sf) + ' fark kalır; “Farklı işlenmiş” ve “Yalnız tabloda” gruplarına bakın.' : yok ? '' : 'Bekleyenler eklenince fark kalmaz.') + (B.E.kesim != null ? ' Tabloya en son ' + DT.fmt(B.E.kesim) + ' tarihinde SAP’ye girilen kayıtlar işlenmiş.' : '') + '</div></div>';
    }
    function dosyaKart(B) {
      var d = K.denet;
      return '<div class="card pad"><h2>SAP gider listesi</h2><div class="small">' + h(K.dosya) + '</div><div class="small muted">' + num(K.R.length) + ' satır' + (K.bas != null ? ' · ' + DT.fmt(K.bas) + ' – ' + DT.fmt(K.bit) : '') + ' · ' + h(A.zaman(K.zaman)) + ' yüklendi</div>' +
        (d.tamam === false ? '<div class="issues" style="margin-top:10px">Satırların toplamı dosyadaki toplamlarla tutmuyor: ' + h(d.grupFark.map(function (g) { return g.ad + ' ' + TL(g.dosya - g.satir); }).concat(d.genelFark ? ['genel toplam ' + TL(d.genelFark)] : []).join(' · ')) + '. Listeyi SAP’den süzgeçsiz yeniden alın.</div>' : d.tamam ? '<div class="spok">' + A.tik + '<span>Satırlar dosyanın ' + (d.grup ? num(d.grup) + ' ara toplamı' + (d.genel != null ? ' ve ' : '') : '') + (d.genel != null ? 'genel toplamı' : '') + ' ile tutuyor</span></div>' : '') +
        (K.tarihsiz || K.tutarsiz ? '<div class="issues" style="margin-top:10px">' + [K.tarihsiz ? K.tarihsiz + ' satırda belge tarihi yok' : '', K.tutarsiz ? K.tutarsiz + ' satırda tutar okunamadı' : ''].filter(Boolean).join(' · ') + '</div>' : '') +
        '<div class="btns" style="margin-top:12px"><button class="btn' + (B && B.O.length ? '' : ' pri') + '" data-act="sapSec" data-v="sap">' + I.up + 'Yeni SAP listesi yükle</button><button class="btn" data-act="sapKaldir">Kaldır</button></div></div>';
    }
    function kokKart(T) {
      var o = '<div class="card pad"><h2>Power BI’ın okuduğu dosya</h2>';
      if (SAP.kokMu(T)) return o + '<div class="small muted">Tablonuz bu dosyadan alınmış. “Excel’e yaz” yeni kayıtları aynı sayfaya ekler; sayfa ve sütun adları değişmez, gelir gider sayfasındaki GİDER de güncellenir.</div><div class="btns" style="margin-top:12px"><button class="btn xls" data-act="ktYaz" data-v="mali">' + I.down + 'Excel’e yaz</button></div></div>';
      return o + '<div class="small muted">Power BI’a bağlı Mali İşler dosyasını (Gider.kök sayfalı) seçin. Tablonuzda olup o dosyada bulunmayan SAP kayıtları eklenir; sayfa ve sütun adları, veri modeli ve öbür sayfalar aynı kalır.</div><div class="btns" style="margin-top:12px"><button class="btn xls" data-act="sapSec" data-v="sapKok">' + I.down + 'Power BI dosyasını güncelle</button></div></div>';
    }
    function denetHtml(B) {
      var G = B.denet, sec = G.filter(function (g) { return g.k === ui.sapD; })[0];
      var o = '<div class="sec-title">Muhasebe denetimi</div><div class="note" style="margin:0 6px 8px">Yalnız gösterilir; düzeltme SAP’de yapılır.</div><div class="card list spden">' + (G.length ? G.map(function (g) { return '<button class="item" data-act="sapDenet" data-v="' + g.k + '" aria-expanded="' + (sec === g) + '"><span class="grow"><b>' + h(g.ad) + '</b><span class="small muted">' + h(g.acik) + '</span></span><span class="spdn"><b>' + num(g.L.length) + '</b><span class="small muted">' + TL(g.u) + '</span></span></button>'; }).join('') : '<div class="spbos">Şüpheli kayıt yok.</div>') + '</div>';
      if (sec) o += liste(sec.L, function (j) { var r = K.R[j]; return kartSap(j, h(sec.k === 'my' || sec.k === 'bagf' ? 'Masraf yeri ' + r.fk + ' ' + r.fkAd : sec.k === 'hs' ? 'Hesap ' + r.hs : sec.k === 'mk' ? 'Mali merkez ' + (r.mm || 'boş') + ' · mali kalem ' + (r.mk || 'boş') : '')); });
      return o + '<div class="btns" style="margin:10px 0 14px"><button class="btn" data-act="sapSec" data-v="sapKilavuz">' + I.up + (KL ? 'Kılavuzu yenile' : 'Hesap kırılımı kılavuzunu yükle') + '</button>' + (KL ? '<button class="btn" data-act="sapKilavuzSil">Kılavuzu kaldır</button>' : '') + '</div>' + '<div class="note">' + (KL ? 'Kılavuz: ' + h(KL.dosya) + ' · ' + num(KL.n) + ' hesap.' : 'Kılavuz (HESAP KODU, MASRAF YERİ, MALİ MERKEZ, MALİ KALEM sütunlu Excel) yüklenirse hesap, masraf yeri, mali merkez ve mali kalem de denetlenir.') + '</div>';
    }
    E.html = function () {
      var ic = '', T = A.T(), B = null, alt = 'SAP’den aktarma';
      if (!al()) ic = '<div class="card pad muted">Açılıyor…</div>';
      else if (!K) ic = '<div class="card pad"><h2>SAP gider listesini yükleyin</h2><div class="small muted">SAP’den Excel olarak aldığınız gider listesini (belge tarihi, ana hesap, masraf yeri, kâr merkezi, tutar ve metin sütunlu) seçin. Program:</div><ol class="spl"><li>Listeyi gider tablonuzla satır satır karşılaştırır.</li><li>Tabloda olmayan kayıtları bulur; harcama türü, fonksiyon, kişi ve bağışçı adını önerir.</li><li>Siz onaylayınca tabloya ekler.</li></ol><div class="btns" style="margin-top:12px"><button class="btn pri" data-act="sapSec" data-v="sap">' + I.up + 'SAP listesini yükle</button></div><div class="note">Dosya bu cihazda okunur ve bu cihazda kalır. SAP’ye hiçbir şey yazılmaz.</div></div>';
      else {
        B = hesap(); alt = B.bos ? 'Tabloda bu dönem yok' : B.O.length ? num(B.O.length) + ' yeni kayıt' : 'Yeni kayıt yok';
        if (!B.E.eslenen) ic += '<div class="issues" style="margin-bottom:12px"><b>Tablonuzda bu dönemin kaydı yok.</b> SAP listesi ' + DT.fmt(K.bas) + ' – ' + DT.fmt(K.bit) + ' tarihlerini kapsıyor. ' + (B.bos ? 'Önce bu dönemi içeren gider tablosunu alın.' : 'Yeni bir döneme başlıyorsanız devam edin. Değilse önce bu dönemi içeren gider tablosunu alın; yoksa listenin tamamı yeni görünür.') + '<div class="btns" style="margin-top:8px"><button class="btn sm" data-act="goto" data-h="/kt/mali/dosya">Dosya sayfasını aç</button></div></div>';
        if (!B.bos) ic += mutabakat(B);
        if (SAP.geriAlinir(T, SON)) ic += '<div class="ktbant"><span><b>' + num(SON.n) + ' kayıt eklendi</b> · ' + TL(SON.tutar) + ' · Excel’e yazılmadı</span><span class="spd"><button class="btn sm" data-act="sapGeri">Geri al</button><button class="btn sm pri" data-act="ktYaz" data-v="mali">Excel’e yaz</button></span></div>';
        if (B.g.hazir.length) ic += '<button class="btn pri block spek" data-act="sapEkle">' + I.plus + 'Hazır olan ' + num(B.g.hazir.length) + ' kaydı tabloya ekle</button>';
        var dolu = GRUP.filter(function (g) { return B.g[g[0]].length; }), sec = dolu.filter(function (g) { return g[0] === ui.sapG; })[0] || dolu.filter(function (g) { return g[0] === 'kontrol' || g[0] === 'hazir'; })[0];
        if (dolu.length) ic += '<div class="tiles utkt spkt">' + dolu.map(function (g) { return '<button class="tile ' + g[0] + (sec === g ? ' on' : '') + '" data-act="sapGrup" data-v="' + g[0] + '" aria-pressed="' + (sec === g) + '"><div class="n">' + num(B.g[g[0]].length) + '</div><div class="l">' + g[1] + '</div></button>'; }).join('') + '</div>';
        if (sec) { var k = sec[0]; ic += '<div class="sec-title">' + sec[1] + '<span class="cnt">' + num(B.g[k].length) + '</span></div><div class="note" style="margin:0 6px 8px">' + sec[2] + '.' + (B.tl[k] != null ? ' Toplam ' + TL(B.tl[k]) + '.' : '') + '</div>' + (ui.sapD ? '' : liste(B.g[k], k === 'kontrol' || k === 'hazir' || k === 'bekle' ? kartYeni : function (x) { return kartGrup(B, k, x); })); }
        ic += (B.bos ? '' : kokKart(T)) + dosyaKart(B) + denetHtml(B);
      }
      var kb = A.kabuk(alt); return { title: 'SAP', html: kb.on + ic + kb.son, after: kb.sonra };
    };
    /** masadaki kart ve sekme: bekleyen kayıt sayısı (liste yüklü değilse null) */
    E.sayi = function () {
      if (!al() || !K || !A.T()) return null; var T = A.T(), eski = !(bel && bel.T === T && bel.v === T._.v && bel.K === K && bel.KL === KL);
      if (eski && !zam) zam = setTimeout(function () { zam = null; if (hesap()) A.ciz(); }, 600);   // büyük tabloda sayfa beklemesin: önce sayfa çizilir, sayı sonra gelir
      return bel && bel.T === T && !bel.bos ? { n: bel.O.length, kontrol: bel.g.kontrol.length } : null;
    };
    E.durum = function () { return { hazir: hazir, liste: !!K, kilavuz: !!KL, B: K && A.T() ? hesap() : null, son: SON }; };

    /* ================= dosyalar ================= */
    var ac = function (buf) { return root.XLSXIO.openWorkbook(buf); }, bitir = function (ad) { return function (e) { A.busy(false); console.error(e); A.hata(ad, (e && e.message) || String(e)); return false; }; };
    E.yukle = function (buf, ad) {
      A.busy(true, 'SAP listesi okunuyor…');
      return ac(buf).then(function (wb) { return SAP.oku(wb, { dosya: ad }); }).then(function (D) { return A.yaz('sapListe', D).then(function () { K = D; bel = null; hazir = 2; ui.sapG = ui.sapD = ''; ui.sapLim = 0; return ogrenSakla(hesap()); }).then(function () { A.busy(false); A.olay('SAP gider listesi yüklendi', D.R.length + ' satır'); A.toast(num(D.R.length) + ' satır okundu'); A.ciz(); return true; }); }).catch(bitir(ad));
    };
    E.kilavuz = function (buf, ad) {
      A.busy(true, 'Kılavuz okunuyor…');
      return ac(buf).then(function (wb) { return SAP.kilavuzOku(wb, { dosya: ad }); }).then(function (y) { if (!y) throw new Error('Hesap kırılımı bulunamadı. Dosyada HESAP KODU ve HESAP ADI sütunları olmalı.'); return A.yaz('sapKilavuz', y).then(function () { KL = y; A.busy(false); A.toast(num(y.n) + ' hesap okundu'); A.ciz(); return true; }); }).catch(bitir(ad));
    };
    /** Power BI’a bağlı dosya: eksik kayıtlar eklenir, aynı adla geri verilir */
    E.kok = function (buf, ad) {
      var B = hesap(), T = A.T(); if (!B) { A.busy(false); A.toast('Önce SAP listesini yükleyin'); return Promise.resolve(false); }
      A.busy(true, 'Power BI dosyası hazırlanıyor…');
      return ac(buf).then(function (wb) {
        return root.KT.oku(wb, 'mali', { dosya: ad }).then(function (Tk) {
          if (!SAP.kokMu(Tk)) throw new Error('Bu dosyada “Gider.kök” sayfası yok; Power BI’a bağlı Mali İşler dosyasını seçin.');
          var H = SAP.kokHazirla(K, B.E, Tk);
          if (!H.n) { A.busy(false); A.sheet('<h3>Dosya güncel</h3><div class="sub">' + (H.eksik ? 'Tablonuzdaki bütün SAP kayıtları bu dosyada zaten var. SAP listesindeki ' + num(H.eksik) + ' kayıt (' + TL(H.eksikTutar) + ') tablonuza da eklenmemiş; önce onları ekleyin.' : 'SAP listesindeki bütün kayıtlar bu dosyada zaten var.') + '</div><div class="btns"><button class="btn pri" data-act="closeSheet">Tamam</button></div>'); return false; }
          return root.XLSXTablo.tabloYaz(buf, root.KT.yazim(Tk)).then(function (R) { return SAP.kokGelir(wb, H.once, H.sonra).then(function (g) { return g ? root.XLSXTablo.tabloYaz(R.bytes, g).then(function (R2) { return { b: R2.bytes, g: true }; }) : { b: R.bytes, g: false }; }); }).then(function (S0) {
            A.busy(false); A.kaydet(S0.b, ad); A.olay('Power BI dosyası güncellendi', H.n + ' kayıt');
            A.sheet('<h3>Dosya hazır</h3><div class="sub"><b>' + num(H.n) + ' kayıt</b> (' + TL(H.tutar) + ') eklendi. Toplam gider ' + TL(H.once) + ' iken ' + TL(H.sonra) + ' oldu.<br><br>' + (S0.g ? 'Gelir gider sayfasındaki GİDER ve DURUM da güncellendi.' : 'Gelir gider sayfasındaki GİDER bu toplamla tutmadığı için değiştirilmedi; elle bakın.') + (H.eksik ? '<br><br>SAP listesindeki ' + num(H.eksik) + ' kayıt (' + TL(H.eksikTutar) + ') tablonuzda olmadığı için bu dosyaya da eklenmedi.' : '') + '<br><br>İnen dosyayı Power BI’ın okuduğu dosyanın yerine koyun, sonra Power BI’da Yenile’ye basın. Eski dosyanın bir kopyasını saklayın.</div><div class="btns"><button class="btn pri" data-act="closeSheet">Tamam</button></div>');
            return true;
          });
        });
      }).catch(bitir(ad));
    };

    /* ================= işlemler ================= */
    var bul = function (s) { return bel && bel.O.filter(function (o) { return o.s === +s; })[0]; };
    function duzYaz(o, x) { var k = bel.an[o.s], y = DZ[k] = Object.assign({}, DZ[k], x); if (!y.bekle) delete y.bekle; bel.O[bel.O.indexOf(o)] = oner(bel, o.s); grupla(bel); return A.yaz('sapDuzen', DZ); }
    function form(o) {
      var r = K.R[o.s], M = bel.M, B = bel, say = {}, kis = {}, ref = {};
      B.E.L.forEach(function (z) { if (z.not) say[z.not] = (say[z.not] || 0) + (z.kod === o.kod ? 1e6 : 1); if (z.kisi) kis[z.kisi] = (kis[z.kisi] || 0) + 1; if (z.ref) ref[z.ref] = (ref[z.ref] || 0) + 1; });
      var sira = function (m) { return Object.keys(m).sort(function (a, b) { return m[b] - m[a]; }); }, sec = function (L, v) { if (v && L.indexOf(v) < 0) L.unshift(v); return L.map(function (x) { return '<option' + (x === v ? ' selected' : '') + '>' + h(x) + '</option>'; }).join(''); };
      var adL = []; if (M.ad) M.ad.forEach(function (x) { adL.push(x.yaz); });
      A.sheet('<h3>Kaydı düzelt</h3><div class="sub">' + h([gun(o.tarih), TL(o.tutar), r.hsAd].join(' · ')) + '<br>SAP: ' + h(sapYazi(r)) + '</div>' + (o.neden.length ? '<div class="issues" style="margin-bottom:10px">' + o.neden.map(h).join('<br>') + '</div>' : '') + '<form id="sapform" autocomplete="off">' +
        '<div class="field"><label for="sf_not">Harcama türü (NOT)</label><select class="inp" id="sf_not">' + sec(sira(say).slice(0, 120), o.not) + '</select></div>' +
        '<div class="field"><label for="sf_fonk">Fonksiyon</label><select class="inp" id="sf_fonk">' + (o.f < 0 ? '<option value="">Seçin</option>' : '') + root.GM.FONK.map(function (f, q) { return '<option value="' + q + '"' + (q === o.f ? ' selected' : '') + '>' + h(f) + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label for="sf_kisi">Kişi</label><select class="inp" id="sf_kisi">' + sec(sira(kis), o.kisi) + '</select></div>' +
        '<div class="field"><label for="sf_isim">Bağışçı adı (personel giderinde “personel”)</label><input class="inp" id="sf_isim" list="sf_adlar" value="' + h(o.isim) + '"><datalist id="sf_adlar">' + adL.slice(0, 1500).map(function (a) { return '<option value="' + h(a) + '">'; }).join('') + '</datalist></div>' +
        '<div class="spf2"><div class="field"><label for="sf_gun">Konaklama günü</label><input class="inp" id="sf_gun" type="number" inputmode="numeric" min="0" max="99" value="' + (o.gun == null ? '' : o.gun) + '"></div><div class="field"><label for="sf_ref">Refakatçi</label><select class="inp" id="sf_ref"><option value="">Boş</option>' + sec(sira(ref), o.ref) + '</select></div></div>' +
        '<div class="btns"><button type="button" class="btn" data-act="sapBekle" data-v="' + o.s + '">' + (o.bekle ? 'Listeye geri al' : 'Beklet') + '</button><button class="btn pri" type="submit">Kaydet</button></div></form>');
      var f = A.el('#sapform'), v = function (id) { return A.el('#' + id).value.trim(); };
      // tür değişince o türün tablodaki kişisi gelir (PERSONEL ↔ BAĞIŞÇI)
      A.el('#sf_not').addEventListener('change', function () { var m = M.kisi[v('sf_not')], k = m && sira(m)[0]; if (k) A.el('#sf_kisi').value = k; });
      f.addEventListener('submit', function (e) {
        e.preventDefault(); var g = v('sf_gun'), x = { not: v('sf_not'), kisi: v('sf_kisi'), isim: v('sf_isim'), ref: v('sf_ref'), gun: g === '' ? null : +g, tamam: true, bekle: false }; if (v('sf_fonk') !== '') x.f = +v('sf_fonk');
        duzYaz(o, x).then(function () { A.kapat(); var y = bul(o.s); A.toast(y && y.neden.length ? y.neden[0] : 'Kaydedildi, eklenmeye hazır'); A.ciz(); });
      });
    }
    E.ACT = {
      sapSec: function (el) { A.sec(el.dataset.v); }, sapGrup: function (el) { ui.sapG = el.dataset.v; ui.sapD = ''; ui.sapLim = 0; A.ciz(); }, sapDaha: function () { ui.sapLim = (ui.sapLim || EN) + EN; A.ciz(); }, sapDenet: function (el) { ui.sapD = ui.sapD === el.dataset.v ? '' : el.dataset.v; ui.sapLim = 0; A.ciz(); },
      sapDuzelt: function (el) { var o = bul(el.dataset.v); if (o) form(o); },
      sapTamam: function (el) { var o = bul(el.dataset.v); if (o) duzYaz(o, { tamam: true }).then(function () { A.toast('Eklenmeye hazır'); A.ciz(); }); },
      sapBekle: function (el) { var o = bul(el.dataset.v); if (o) duzYaz(o, { bekle: !o.bekle }).then(function () { A.kapat(); A.toast(o.bekle ? 'Yeniden listede' : 'Bekletiliyor'); A.ciz(); }); },
      sapEkle: function () {
        var B = hesap(), L = B && B.g.hazir; if (!L || !L.length) return; var F = {}, yeniAd = {}; L.forEach(function (o) { var f = F[o.f] = F[o.f] || { n: 0, u: 0 }; f.n++; f.u += Math.round(o.tutar * 100); if (o.yeniAd && !o.elle) yeniAd[o.isim] = 1; }); var ya = Object.keys(yeniAd).sort(function (a, b) { return a.localeCompare(b, 'tr'); });
        A.sheet('<h3>' + num(L.length) + ' kayıt tabloya eklensin mi?</h3><table class="utkf spt"><thead><tr><th>Fonksiyon</th><th class="sag">Kayıt</th><th class="sag">Tutar</th></tr></thead><tbody>' + Object.keys(F).map(function (f) { return '<tr><td>' + h(root.GM.FONK[f]) + '</td><td class="sag">' + num(F[f].n) + '</td><td class="sag">' + TL(F[f].u / 100) + '</td></tr>'; }).join('') + '<tr class="agir"><th>Toplam</th><td class="sag">' + num(L.length) + '</td><td class="sag">' + TL(B.tl.hazir) + '</td></tr></tbody></table>' +
          (ya.length ? '<details class="spyeni"><summary>' + num(ya.length) + ' bağışçı adı tabloda ilk kez geçiyor; yazılışlarına bakın</summary><div class="small">' + ya.map(h).join(', ') + '</div></details>' : '') + '<div class="sub" style="margin-top:10px">Kayıtlar tablonun sonuna eklenir. Excel’e yazana kadar geri alabilirsiniz.</div><div class="btns"><button class="btn" data-act="closeSheet">Vazgeç</button><button class="btn pri" data-act="sapEkleTamam">Tabloya ekle</button></div>');
      },
      sapEkleTamam: function () {
        var B = hesap(), T = A.T(); A.kapat(); if (!B || !B.g.hazir.length) return; A.busy(true, 'Kayıtlar ekleniyor…');
        setTimeout(function () {
          var s; try { s = SAP.ekle(T, K, B.g.hazir); } catch (e) { bitir('Tabloya ekleme')(e); return; }
          SON = s; ui.sapG = ''; Promise.all([A.yaz('sapSon', s), A.eklendi(), ogrenSakla(hesap())]).then(function () { A.busy(false); A.olay('SAP’den kayıt eklendi', s.n + ' kayıt'); A.toast(num(s.n) + ' kayıt eklendi · Excel’e yazılmadı'); A.ciz(); }).catch(bitir('Tabloya ekleme'));
        }, 30);
      },
      sapGeri: function () { A.onay('Son eklenen kayıtlar geri alınsın mı?', num(SON.n) + ' kayıt (' + TL(SON.tutar) + ') tablodan çıkarılır ve yeniden “yeni kayıt” olarak listelenir. Bu kayıtlarda sonradan yaptığınız değişiklikler de silinir.', 'Geri al', true, function () { if (!SAP.geriAl(A.T(), SON)) { A.toast('Geri alınamadı: tablo sonradan değişti'); return; } var n = SON.n; SON = null; Promise.all([A.sil('sapSon'), A.eklendi()]).then(function () { A.olay('SAP aktarımı geri alındı', n + ' kayıt'); A.toast(num(n) + ' kayıt geri alındı'); A.ciz(); }); }); },
      sapKaldir: function () { A.onay('SAP listesi kaldırılsın mı?', 'Yüklediğiniz SAP listesi, elle yaptığınız düzeltmeler ve önerilerin öğrendikleri bu cihazdan silinir. Tabloya eklediğiniz kayıtlar yerinde kalır.', 'Kaldır', true, function () { Promise.all([A.sil('sapListe'), A.sil('sapDuzen'), A.sil('sapModel')]).then(function () { K = OG = null; DZ = {}; bel = null; A.toast('SAP listesi kaldırıldı'); A.ciz(); }); }); },
      sapKilavuzSil: function () { A.sil('sapKilavuz').then(function () { KL = null; ui.sapD = ''; A.toast('Kılavuz kaldırıldı'); A.ciz(); }); }
    };
    return E;
  };
})(typeof window !== 'undefined' ? window : globalThis);
