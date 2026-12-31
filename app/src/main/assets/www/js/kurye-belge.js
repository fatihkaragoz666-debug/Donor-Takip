/* Donör Takip – Kurye belgesi (KBL): “Hücresel Ürün Taşıma Belgesi / Courier Details” (TÜRKÖK F 05).
 *
 * Koordinasyon Mihmandarlık bu belgeyi “Organizasyon Talebi” çalışma kitabında elle hazırlıyordu: iş emrine uygun KB sayfasını seçip Takip
 * No’yu yazıyor, kuryenin adını, telefonunu, kimlik numarasını ve fotoğrafını K sayfasındaki karttan kopyalıyor, ikinci seferi, saatleri ve
 * yedek seçeneği elle düzeltiyordu. Burada aynı iş kitabın kendi verisinden kendiliğinden yapılır:
 *
 *   KBL.oku(buf)        kitabı okur → K (kaynak): iş listesi, rehber (merkezler, seferler, kuryeler), kurye kartları ve fotoğrafları,
 *                       formun sabit yazıları ve logoları. Sayfalar adlarıyla değil başlıklarıyla tanınır.
 *   KBL.belge(K, i, o)  i. iş emrinin belgesi: bütün alanlar (B.alan), neyin eksik olduğu (B.uyari). Excel’deki DÜŞEYARA’ların karşılığı;
 *                       taşımanın biçimi (doğrudan, aktarmalı, karayolu, devir teslim) rehberden çıkarılır.
 *   KBL.cizim(B, K)     formun çizimi (dikdörtgen, çizgi, yazı, resim, barkod); KBL.pdfModel → PDF (js/pdf-rapor.js), KBL.svg → önizleme.
 *   KBL.code128(metin)  bağışçı ve hasta numarasının barkodu (Code 128; B ve C kümeleri, denetim karakteri).
 *
 * Kod yalnız formun kendi başlıklarını taşır. Adres, telefon, ad, e-posta, logo ve fotoğraf kullanıcının yüklediği kitaptan gelir; kaynak
 * yalnız bu cihazda durur (yedeğe, paylaşılan dosyalara, Power BI’a ve veritabanına girmez). Kuryenin kimlik numarası yalnız belgenin
 * kendisine yazılır; uyarı, olay ve hata yazılarına numara girmez.
 */
(function (root) {
  'use strict';
  var DT = root.DT, KBL = {};
  var S = function (v) { return v == null ? '' : String(v); };
  var bos = function (v) { return S(v).replace(/\s+/g, ' ').trim(); };
  var kat = function (v) { return DT.fold(bos(v)); };                 // küçük harfe katlanmış (İ, I, ı → i)
  var ank = function (v) { return DT.normKey(bos(v)); };              // karşılaştırma anahtarı (büyük harf, Türkçe harfler sadeleşmiş)
  var p2 = function (n) { return (n < 10 ? '0' : '') + n; };
  var gunNo = function (v) { return typeof v === 'number' && isFinite(v) && v > 20000 && v < 80000 ? Math.floor(v) : null; };
  var yokMu = function (v) { var t = bos(v); return !t || t === '#' || t === '-' || t === '–'; };
  var deger = function (v) { return yokMu(v) ? '' : bos(v); };
  var bosSatir = function (r) { return !r[1] && !r[2] && !r[3] && !r[4] && !r[5] && !r[9]; };   // iş listesinde yalnız Takip No’su ayrılmış satır
  var satirli = function (v) { return S(v).split(/\r?\n/).map(bos).filter(Boolean).join('\n'); };
  KBL.SURUM = 1;
  KBL.AD = 'Kurye Belgesi'; KBL.UZUN = 'Hücresel Ürün Taşıma Belgesi';
  KBL.ank = ank;

  /* ---------------- yazı yardımcıları ---------------- */
  var kucukTR = function (s) { return S(s).replace(/I/g, 'ı').replace(/İ/g, 'i').toLowerCase(); };
  var buyukTR = function (s) { return S(s).replace(/i/g, 'İ').replace(/ı/g, 'I').toUpperCase(); };
  /** “KUZEYKENT” → “Kuzeykent”, “ali rıza” → “Ali Rıza” (Türkçe büyük ve küçük harf kurallarıyla) */
  KBL.baslik = function (s) { return kucukTR(bos(s)).replace(/(^|[\s\-(\/.'’])([a-zçğıöşü])/g, function (m, a, b) { return a + buyukTR(b); }); };
  /** ad soyad → [ad (baş harfleri büyük), SOYAD] · son kelime soyaddır */
  KBL.adParca = function (tam) { var w = bos(tam).split(' ').filter(Boolean); return w.length < 2 ? [KBL.baslik(w[0] || ''), ''] : [KBL.baslik(w.slice(0, -1).join(' ')), buyukTR(w[w.length - 1])]; };
  KBL.adYaz = function (tam) { var p = KBL.adParca(tam); return (p[0] + ' ' + p[1]).trim(); };
  /** cep telefonu formdaki yazımıyla: 90 5XX XXX XX XX (cep değilse olduğu gibi) */
  KBL.gsm = function (v) {
    var d = S(v).replace(/\D/g, '');
    if (d.length === 12 && d.slice(0, 2) === '90') d = d.slice(2); else if (d.length === 11 && d.charAt(0) === '0') d = d.slice(1);
    return d.length === 10 && d.charAt(0) === '5' ? '90 ' + d.slice(0, 3) + ' ' + d.slice(3, 6) + ' ' + d.slice(6, 8) + ' ' + d.slice(8) : deger(v);
  };
  /** saat “SS:DD”: metin (“14:30”, “14.30”) ya da Excel’in gün kesri (0,6041… = 14:30) */
  function saatOku(v) {
    if (typeof v === 'number' && isFinite(v)) { if (v < 0 || v >= 1) return ''; var dk = Math.round(v * 1440) % 1440; return p2(Math.floor(dk / 60)) + ':' + p2(dk % 60); }
    var m = /^(\d{1,2})\s*[:.]\s*(\d{2})(?::\d{2})?$/.exec(bos(v));
    return m && +m[1] < 24 && +m[2] < 60 ? p2(+m[1]) + ':' + p2(+m[2]) : '';
  }
  var saatDk = function (s) { var m = /^(\d{1,2}):(\d{2})$/.exec(bos(s)); return m ? +m[1] * 60 + +m[2] : null; };
  var dkSaat = function (d) { d = ((d % 1440) + 1440) % 1440; return p2(Math.floor(d / 60)) + ':' + p2(d % 60); };
  KBL.saatOku = saatOku;
  /** “30 Aralık 2026 Çarşamba” (Excel’deki uzun tarih biçimi) */
  KBL.uzunTarih = function (g) { if (g == null) return ''; var p = DT.parts(g); return p.d + ' ' + DT.AYLAR[p.m - 1] + ' ' + p.y + ' ' + DT.GUNLER[DT.weekday(g) - 1]; };

  /* ---------------- sefer kodu, şehir ---------------- */
  var UCUS = /^[A-Z0-9]{2}\s?\d{3,4}[A-Z]?$/i, TREN = /^yht\s?\d+/i;
  /** vasıta yazısı karayolu mu (“Karayolu”, “ARABA”, “araç”) */
  KBL.karaMi = function (v) { return /^(kara ?yolu|kara|araba|araç|arac)$/.test(kat(v)); };
  /** rehber anahtarı: uçuş kodunda boşluk yok sayılır, güzergâhta tirenin çevresindeki boşluk */
  function seferAnk(v) { var t = ank(v); return UCUS.test(t) || TREN.test(t) ? t.replace(/\s+/g, '') : t.replace(/\s*-\s*/g, '-'); }
  /** seferin türü: 'ucak' | 'tren' | 'kara' */
  KBL.seferTur = function (s) {
    var k = bos(s && s.kod), f = kat(s && s.firma);
    if (TREN.test(k) || /tren|tcdd/.test(f)) return 'tren';
    if (/araci|araç|karayolu/.test(f) || /\s-\s/.test(k)) return 'kara';
    return UCUS.test(k) || /hava/.test(f) ? 'ucak' : 'kara';
  };
  /** yazıdaki şehir: “KZK - Kuzeykent, Kuzeykent Havalimanı” → Kuzeykent · “Nakil Merkezi (Batıkent)” → Batıkent · “Güneykent - Merkez Gar” → Güneykent */
  KBL.sehir = function (t) {
    t = bos(t); var m;
    if ((m = /^[A-Za-z]{3}\s*-\s*([^,]+),/.exec(t))) return bos(m[1]);
    if ((m = /\(([^)]+)\)\s*$/.exec(t))) return bos(m[1]);
    if ((m = /^([^\-,]+?)\s+-\s/.exec(t))) return bos(m[1]);
    return t;
  };
  var sehirAnk = function (t) { return ank(KBL.sehir(t)).replace(/\s*\((ANADOLU|AVRUPA)\)\s*/g, '').trim(); };
  var havalimani = function (t) { var m = /^([A-Za-z]{3})\s*-/.exec(bos(t)); return m ? m[1].toUpperCase() : ''; };
  /** güzergâh yazısı “Kuzeykent - Güneykent (Batı)” → ['Kuzeykent', 'Güneykent'] (ayraç içindeki yaka adı şehrin parçası değildir) */
  KBL.guzergah = function (t) { var p = bos(t).split(/\s+-\s+|\s*–\s*/); return p.length === 2 ? [bos(p[0].replace(/\([^)]*\)/g, '')), bos(p[1].replace(/\([^)]*\)/g, ''))] : null; };

  /* ---------------- çalışma kitabını tanıma ---------------- */
  /** sayfa adlarından: iş listesi ve yanında rehber ya da KB sayfası olan kitap (hangi düğmeden seçilirse seçilsin bu akışa alınır) */
  KBL.tani = function (N) {
    var is = false, ek = false;
    (N || []).forEach(function (n) { var f = kat(n); if (/i[sş] listesi/.test(f)) is = true; if (f === 'donoler' || /^kb[- ]/.test(f)) ek = true; });
    return is && ek;
  };
  var hataYap = function (kod, ileti) { var e = new Error(ileti); e.kod = kod; return e; };
  // sayfalar başlıklarıyla tanınır: iş listesi (Takip No, Donör Numarası…), rehber (TM/NM, ADRES), kurye kartları (çok sayıda “First Name”), form
  function sinifla(wb) {
    var out = { is: [], rehber: null, form: [], kart: null };
    return wb.sheetNames.reduce(function (pr, ad) {
      return pr.then(function () {
        var isB = 0, reh = 0, fn = 0, rcc = false;
        return wb.eachRow(ad, { maxRow: 24 }, function (r, c) {
          var say = 0, tm = false, adres = false;
          for (var k in c) {
            if (typeof c[k] !== 'string') continue;
            var f = kat(c[k]);
            if (/^takip no|donör numarasi|tibbi kurye|taşima periyodu/.test(f)) say++;
            if (f === 'tm/nm') tm = true; else if (f === 'adres') adres = true;
            if (f.indexOf('first name') >= 0) fn++;
            if (f.indexOf('route to cc') >= 0 || f.indexOf('toplama merkezine ulaşim') >= 0) rcc = true;
          }
          if (say >= 3 && !isB) isB = r;
          if (tm && adres && !reh) reh = r;
        }).then(function () {
          if (isB) out.is.push({ ad: ad, bas: isB });
          else if (reh) { if (!out.rehber) out.rehber = { ad: ad, bas: reh }; }
          else if (fn >= 3) { if (!out.kart) out.kart = ad; }
          else if (fn >= 1 && rcc) out.form.push(ad);
        });
      });
    }, Promise.resolve()).then(function () {
      // form sabitleri: önce doğrudan uçuş sayfası (KB-U), sonra adı KB ile başlayanlar
      out.form.sort(function (a, b) { var s = function (n) { var f = kat(n); return f === 'kb-u' ? 0 : /^kb/.test(f) ? 1 : 2; }; return s(a) - s(b); });
      return out;
    });
  }

  /* ---------------- iş listesi ---------------- */
  var IS_ALAN = ['no', 'hasta', 'donor', 'urun', 'tm', 'nm', 'tarih', 'guz', 'vas', 'kurye', 'durum'];
  // iş listesindeki not sütunundan yalnız iş emrinin durumu alınır (notun kendisi saklanmaz): 'iptal' | 'ertele' | 'teslim' (ürün teslim edildi) | ''.
  // Kesin olmayan not (“iptal olabilir”, soru işareti) durum sayılmaz; “numune teslim edildi” gibi başka teslimler de sayılmaz.
  var durumKod = function (v) {
    var f = kat(v); if (!f || /olabilir|\?/.test(f)) return '';
    return /iptal/.test(f) ? 'iptal' : /ertele/.test(f) ? 'ertele' : /ürün\S*\s+teslim edildi/.test(f) ? 'teslim' : '';
  };
  function isSutun(c) {
    var C = { no: -1, hasta: -1, donor: -1, dAd: -1, urun: -1, tm: -1, nm: -1, tarih: -1, guz: -1, vas: -1, kurye: -1, not: -1 }, koy = function (a, k) { if (C[a] < 0) C[a] = +k; };
    for (var k in c) {
      if (typeof c[k] !== 'string') continue;
      var f = kat(c[k]);
      if (/^takip no/.test(f)) koy('no', k); else if (/notlar$|^notlar|^durum$/.test(f)) koy('not', k); else if (/^hasta no/.test(f)) koy('hasta', k); else if (/donör numarasi/.test(f)) koy('donor', k); else if (/^donör adi/.test(f)) koy('dAd', k);
      else if (/toplama tarihi/.test(f)) koy('tarih', k); else if (/toplama merkezi/.test(f)) koy('tm', k); else if (/(teslimat|nakil) merkezi/.test(f)) koy('nm', k);
      else if (/taşima periyodu/.test(f)) koy('guz', k); else if (/^uçak|^vasita/.test(f)) koy('vas', k); else if (/tibbi kurye/.test(f)) koy('kurye', k);
      else if (/^(hücresel )?ürün( tipi| türü| çeşidi)?$|^yöntem/.test(f)) koy('urun', k);
    }
    // ürünün sütunu kitapta başlıksızdır: bağışçı adından sonraki sütun
    if (C.urun < 0 && C.dAd > 0 && !bos(c[C.dAd + 1])) C.urun = C.dAd + 1;
    return C;
  }
  function isOku(wb, sayfa, K) {
    var C = null;
    return wb.eachRow(sayfa.ad, { minRow: sayfa.bas }, function (r, c) {
      if (r === sayfa.bas) { C = isSutun(c); return; }
      if (!C || C.no < 0) return false;
      var no = bos(c[C.no]); if (!no || !/\d/.test(no)) return;
      var vas = c[C.vas];
      K.is.push([no, deger(c[C.hasta]), deger(c[C.donor]), deger(c[C.urun]), satirli(c[C.tm]), satirli(c[C.nm]), gunNo(c[C.tarih]), deger(c[C.guz]), typeof vas === 'number' ? String(vas) : deger(vas), deger(c[C.kurye]), durumKod(c[C.not])]);
    }).then(function () { if (!C || C.no < 0) throw hataYap('ISBASLIK', sayfa.ad + ' sayfasında Takip No sütunu bulunamadı'); });
  }

  /* ---------------- rehber: merkezler, seferler, kuryeler (kitaptaki Donoler sayfası) ---------------- */
  function rehberOku(wb, sayfa, K, RK) {
    var C = null;
    return wb.eachRow(sayfa.ad, { minRow: sayfa.bas }, function (r, c) {
      if (r === sayfa.bas) {
        C = { ad: -1, adres: -1, ilce: -1, il: -1, kisi: -1, tel: -1, eposta: -1 };
        for (var k in c) {
          var f = kat(c[k]);
          if (f === 'tm/nm') C.ad = +k; else if (f === 'adres') C.adres = +k; else if (f === 'ilçe') C.ilce = +k; else if (f === 'il') C.il = +k;
          else if (/^muhat/.test(f)) C.kisi = +k; else if (/^telefon/.test(f)) C.tel = +k; else if (/^e-?posta/.test(f)) C.eposta = +k;
        }
        return;
      }
      var b = satirli(c[C.ad]); if (!b) return;
      var adres = c[C.adres], ilce = c[C.ilce], il = c[C.il], kisi = c[C.kisi], tel = c[C.tel], tcAday = S(ilce).replace(/\s+/g, '');
      // kurye satırı: ad soyad, bölge e-postası, kimlik numarası, cep telefonu, e-posta
      if (/^[1-9]\d{10}$/.test(tcAday)) { RK.push({ tam: bos(b), bolge: deger(adres), tc: tcAday, gsm: deger(il), eposta: deger(kisi) }); return; }
      var k1 = saatOku(kisi), k2 = saatOku(tel), fa = kat(adres), tekSatir = bos(b);
      var sefer = (k1 && k2) || /hava ?yollari|kizilay araci|tren/.test(fa) || UCUS.test(tekSatir) || TREN.test(tekSatir) || /^toplama merkezi/.test(kat(ilce)) || /^nakil merkezi/.test(kat(il));
      if (sefer) { K.sefer.push({ kod: tekSatir, firma: deger(adres), nereden: deger(ilce), nereye: deger(il), kalkis: k1, varis: k2 }); return; }
      if (!yokMu(adres) || !yokMu(il) || !yokMu(ilce)) K.merkez.push({ ad: b, adres: deger(adres), ilce: deger(ilce), il: deger(il), kisi: deger(kisi), tel: deger(tel), eposta: deger(c[C.eposta]) });
      else if (/\s-\s/.test(tekSatir) && !/merkez|hastane|hkhnm/.test(kat(b))) K.sefer.push({ kod: tekSatir, firma: '', nereden: '', nereye: '', kalkis: '', varis: '' });
    });
  }

  /* ---------------- kurye kartları (kitaptaki K sayfası): her kart bir kuryenin formdaki bloğu ve fotoğrafıdır ---------------- */
  function kartOku(wb, ad, resimler) {
    var M = {};
    return wb.eachRow(ad, {}, function (r, c) { M[r] = c; }).then(function () {
      var L = [], sut = {};
      Object.keys(M).forEach(function (rk) { var c = M[rk]; for (var k in c) if (typeof c[k] === 'string' && kat(c[k]).indexOf('first name') >= 0) { L.push([+rk, +k]); sut[k] = 1; } });
      var cs = Object.keys(sut).map(Number).sort(function (a, b) { return a - b; }), adim = 33;
      for (var q = 1; q < cs.length; q++) if (cs[q] - cs[q - 1] < adim && cs[q] - cs[q - 1] > 8) adim = cs[q] - cs[q - 1];
      var out = [];
      L.forEach(function (p) {
        var r = p[0], c = p[1], al = function (dr) { var row = M[r + dr]; return row ? row[c] : undefined; }, o = { r: r, c: c, ad: deger(al(1)), soyad: '', gsm: '', tc: '', uyruk: '', lisan: '', sofor: '', grup: '' }, j;
        for (j = 2; j <= 12; j++) {
          var f = kat(al(j)); if (!f) continue;
          if (f.indexOf('first name') >= 0) break;   // alttaki kart başladı
          var v = al(j + 1), alan = f.indexOf('surname') >= 0 || /^soyad/.test(f) ? 'soyad' : f.indexOf('cellphone') >= 0 || /^telefon/.test(f) ? 'gsm' : f.indexOf('national id') >= 0 || /^kimlik/.test(f) ? 'tc' :
            f.indexOf('language') >= 0 || /^lisan/.test(f) ? 'lisan' : f.indexOf('driver') >= 0 || f.indexOf('şoför') >= 0 ? 'sofor' : '';
          if (!alan) continue;
          o[alan] = alan === 'tc' ? S(v == null ? '' : v).replace(/\s+/g, '') : deger(v);
          if (alan === 'tc') { var row = M[r + j + 1] || {}; for (var k in row) if (+k > c && +k <= c + 22 && typeof row[k] === 'string' && /^[A-Za-z]{2,3}$/.test(bos(row[k]))) o.uyruk = bos(row[k]).toUpperCase(); }
          j++;
        }
        var ust = M[r - 1] || {}; for (var u in ust) if (+u >= c - 6 && +u <= c + 8 && typeof ust[u] === 'string' && bos(ust[u])) { o.grup = bos(ust[u]); break; }
        if (!o.ad && !o.soyad) return;   // boş şablon kartı
        (resimler || []).some(function (im) { if (im.r >= r - 1 && im.r <= r + 11 && im.c >= c - 5 && im.c < c - 5 + adim) { o.resim = im.yol; return true; } return false; });
        out.push(o);
      });
      return out;
    });
  }

  /* ---------------- formun sabit yazıları (KB sayfasından) ---------------- */
  function formOku(wb, ad, F) {
    var M = {};
    return wb.eachRow(ad, { maxRow: 90 }, function (r, c) { M[r] = c; }).then(function () {
      var rs = Object.keys(M).map(Number).sort(function (a, b) { return a - b; }), sirali = function (row) { return Object.keys(row).map(Number).sort(function (a, b) { return a - b; }); };
      var bul = function (d, r0) { for (var i = 0; i < rs.length; i++) { if (r0 && rs[i] < r0) continue; var row = M[rs[i]], c = sirali(row); for (var j = 0; j < c.length; j++) if (typeof row[c[j]] === 'string' && d.test(kat(row[c[j]]))) return [rs[i], c[j]]; } return null; };
      var sag = function (p) { if (!p) return ''; var row = M[p[0]], c = sirali(row); for (var j = 0; j < c.length; j++) if (c[j] > p[1] && bos(row[c[j]]) && bos(row[c[j]]) !== ':') return row[c[j]]; return ''; };
      var alt = function (p) { if (!p) return ''; var row = M[p[0] + 1]; return row && row[p[1]] != null ? row[p[1]] : ''; };
      var tarihYazi = function (v) { return gunNo(v) != null ? DT.fmt(gunNo(v)) : bos(v); };
      F.dokNo = bos(sag(bul(/^doküman no/))); F.revNo = bos(sag(bul(/^revizyon no/))); F.yayin = tarihYazi(sag(bul(/^yayin tarihi/))); F.revT = tarihYazi(sag(bul(/^revizyon tarihi/)));
      // başlık: “… TAŞIMA BELGESİ / COURIER DETAILS” hücresi ve hemen üstündeki iki hücre (kurumun Türkçe ve İngilizce adı, ikişer satır)
      var pb = bul(/taşima belgesi/), satirAl = function (v) { return typeof v === 'string' ? v.split(/\r?\n/).map(bos).filter(Boolean) : []; }; F.baslik = null;
      if (pb) { var adL = satirAl(M[pb[0]][pb[1]]), ustAl = function (dr) { var row = M[pb[0] - dr]; return row ? satirAl(row[pb[1]]).slice(0, 2) : []; }; F.baslik = { tr: ustAl(2), en: ustAl(1), ad: adL[0] || '', adEn: adL.slice(1).join(' ') }; }
      F.kosul = deger(alt(bul(/^taşima koşulu/))); F.canta = deger(alt(bul(/^taşima çantasi/)));
      var pt = bul(/^toplama tarihi/), st = null;
      if (pt) { var prow = M[pt[0]]; sirali(prow).forEach(function (k) { if (!st && k > pt[1] && typeof prow[k] === 'string' && /^saat/.test(kat(prow[k]))) st = [pt[0], k]; }); }
      F.saat = saatOku(alt(st));
      F.lisan = deger(alt(bul(/^lisan/))); F.sofor = deger(alt(bul(/^araç şoförü/)));
      var pk = bul(/^kimlik numarasi/); F.uyruk = '';
      if (pk && M[pk[0] + 1]) { var krow = M[pk[0] + 1]; sirali(krow).forEach(function (k) { if (k > pk[1] && typeof krow[k] === 'string' && /^[A-Za-z]{2,3}$/.test(bos(krow[k]))) F.uyruk = bos(krow[k]).toUpperCase(); }); }
      // toplama merkezine ulaşım: şablondaki ilk ayak (kurumun aracı, saatleri); şablonda uçuş yazılıysa (bir gün önce gidiş sayfası) alınmaz
      var pu = bul(/toplama merkezine ulaşim/); F.ulasim = { firma: '', kod: '', nereden: '', nereye: '', kalkis: '', varis: '' };
      if (pu && M[pu[0] + 1]) {
        var hrow = M[pu[0] + 1], cF = -1, cN = -1, cS = -1, r2 = M[pu[0] + 2] || {}, r3 = M[pu[0] + 3] || {};
        sirali(hrow).forEach(function (k) { var f = kat(hrow[k]); if (cF < 0 && /^havayolu/.test(f)) cF = k; else if (cN < 0 && /^nereden/.test(f)) cN = k; else if (cS < 0 && /^saat/.test(f)) cS = k; });
        if (cF > 0 && !UCUS.test(bos(r3[cF])) && !UCUS.test(bos(r2[cF]))) F.ulasim = { firma: deger(r2[cF]), kod: deger(r3[cF]), nereden: deger(r2[cN]), nereye: deger(r3[cN]), kalkis: saatOku(r2[cS]), varis: saatOku(r3[cS]) };
      }
      // acil durum iletişim satırları, dipnotlar, alt bilgi
      var pa = bul(/^acil durum/), r = pa ? pa[0] + 1 : 0; F.acil = []; F.notlar = []; F.altBaslik = ''; F.altAdres = ''; F.sonSatir = '';
      if (pa) {
        var son = rs[rs.length - 1], asama = 0;
        for (; r <= son; r++) {
          var row = M[r]; if (!row) continue;
          var c = sirali(row).filter(function (k) { return typeof row[k] === 'string' && bos(row[k]); }); if (!c.length) continue;
          var ilk = S(row[c[0]]);
          if (asama === 0 && /^\s*\*/.test(ilk)) { F.notlar = ilk.split(/\r?\n/).map(function (x) { return bos(x.replace(/^\s*\*\s*/, '')); }).filter(Boolean); asama = 1; continue; }
          if (asama === 0) {
            var e = { ad: bos(ilk), tel: '', eposta: '' };
            c.slice(1).forEach(function (k) { var v = bos(row[k]); if (v.indexOf('@') > 0) e.eposta = v; else if (!e.tel && /\d{3}/.test(v)) e.tel = v; });
            if (F.acil.length < 4) F.acil.push(e);
            continue;
          }
          if (asama === 1) { var p = ilk.split(/\r?\n/).map(bos).filter(Boolean); F.altBaslik = p[0] || ''; F.altAdres = p.slice(1).join(' '); asama = 2; continue; }
          if (asama === 2) { F.sonSatir = S(ilk).replace(/[\r\n]+/g, ' ').trim(); break; }
        }
      }
    });
  }

  /* ---------------- çizimler: sayfadaki resimlerin yeri ve dosyası ---------------- */
  var oz = function (a, ad) { var m = new RegExp('(?:^|\\s)' + ad + '="([^"]*)"').exec(a); return m ? m[1] : null; };
  var xmlAc = function (s) { return S(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&'); };
  function yolCoz(taban, t) { if (t.charAt(0) === '/') return t.slice(1); var q = []; (taban + t).split('/').forEach(function (x) { if (x === '..') q.pop(); else if (x && x !== '.') q.push(x); }); return q.join('/'); }
  function iliski(xml, taban) {
    var o = {}, re = /<Relationship\s([^>]*?)\/?>/g, m;
    while ((m = re.exec(xml || ''))) { var id = oz(m[1], 'Id'), t = oz(m[1], 'Target'); if (id && t && !/TargetMode="External"/.test(m[1])) o[id] = yolCoz(taban, xmlAc(t)); }
    return o;
  }
  function sayfaYollari(zip) {
    return Promise.all([zip.text('xl/workbook.xml'), zip.text('xl/_rels/workbook.xml.rels')]).then(function (r) {
      var rels = iliski(r[1], 'xl/'), Y = {}, re = /<sheet\s([^>]*?)\/?>/g, m;
      while ((m = re.exec(r[0] || ''))) { var ad = oz(m[1], 'name'), id = oz(m[1], 'r:id'); if (ad && rels[id]) Y[xmlAc(ad)] = rels[id]; }
      return Y;
    });
  }
  /** sayfadaki resimler: [{ r, c (sol üst köşenin hücresi, 1’den), yol }] */
  function sayfaResimleri(zip, sayfaYolu) {
    if (!sayfaYolu) return Promise.resolve([]);
    var i = sayfaYolu.lastIndexOf('/'), kl = sayfaYolu.slice(0, i + 1), out = [];
    return zip.text(kl + '_rels/' + sayfaYolu.slice(i + 1) + '.rels').then(function (x) {
      var R = iliski(x, kl), cz = Object.keys(R).map(function (k) { return R[k]; }).filter(function (y) { return /\/drawings\/[^\/]+\.xml$/.test(y); });
      return cz.reduce(function (pr, dy) {
        return pr.then(function () {
          var j = dy.lastIndexOf('/'), dk = dy.slice(0, j + 1);
          return Promise.all([zip.text(dy), zip.text(dk + '_rels/' + dy.slice(j + 1) + '.rels')]).then(function (q) {
            var DR = iliski(q[1], dk), re = /<(?:\w+:)?(twoCellAnchor|oneCellAnchor)[\s>][\s\S]*?<\/(?:\w+:)?\1>/g, m;
            while ((m = re.exec(q[0] || ''))) {
              var fr = /<(?:\w+:)?from>[\s\S]*?<(?:\w+:)?col>(\d+)<[\s\S]*?<(?:\w+:)?row>(\d+)</.exec(m[0]), em = /r:embed="([^"]+)"/.exec(m[0]);
              if (fr && em && DR[em[1]]) out.push({ r: +fr[2] + 1, c: +fr[1] + 1, yol: DR[em[1]] });
            }
          });
        });
      }, Promise.resolve());
    }).then(function () { return out; }, function () { return out; });
  }

  /* ---------------- resimler: PDF’e gömülecek JPEG ---------------- */
  /** JPEG’in ölçüsü ve renk uzayı (SOF bölümünden); JPEG değilse null */
  KBL.jpegBilgi = function (u8) {
    if (!u8 || u8.length < 12 || u8[0] !== 0xFF || u8[1] !== 0xD8) return null;
    var p = 2;
    while (p + 9 < u8.length) {
      if (u8[p] !== 0xFF) { p++; continue; }
      var m = u8[p + 1];
      if (m === 0xFF) { p++; continue; }
      if (m === 0xD8 || m === 0x01 || (m >= 0xD0 && m <= 0xD7)) { p += 2; continue; }
      if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) { var n = u8[p + 9]; return { h: (u8[p + 5] << 8) | u8[p + 6], w: (u8[p + 7] << 8) | u8[p + 8], renk: n === 1 ? 'DeviceGray' : n === 4 ? 'DeviceCMYK' : 'DeviceRGB' }; }
      p += 2 + ((u8[p + 2] << 8) | u8[p + 3]);
    }
    return null;
  };
  // tarayıcıda her resim beyaz zemine çizilip JPEG’e çevrilir (PNG’nin saydamlığı, büyük fotoğraf, yan çekilmiş fotoğraf); tarayıcı yoksa JPEG olduğu gibi alınır
  function tarayiciCevir(u8, mime, enCok) {
    return new Promise(function (res) {
      try {
        var url = URL.createObjectURL(new Blob([u8], { type: mime })), im = new Image(), bitir = function (v) { try { URL.revokeObjectURL(url); } catch (e) { /* önemsiz */ } res(v); };
        im.onload = function () {
          try {
            var k = Math.min(1, enCok / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.max(1, Math.round(im.naturalWidth * k)), h = Math.max(1, Math.round(im.naturalHeight * k));
            var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
            var g = cv.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h);
            var d = cv.toDataURL('image/jpeg', 0.9), b = atob(d.slice(d.indexOf(',') + 1)), o = new Uint8Array(b.length);
            for (var i = 0; i < b.length; i++) o[i] = b.charCodeAt(i);
            bitir(KBL.jpegBilgi(o) ? { w: w, h: h, veri: o, renk: 'DeviceRGB' } : null);
          } catch (e) { bitir(null); }
        };
        im.onerror = function () { bitir(null); };
        im.src = url;
      } catch (e) { res(null); }
    });
  }
  /** → Promise<{ w, h, veri (JPEG), renk } | null> */
  KBL.resimCevir = function (u8, ad, enCok) {
    var mime = /\.png$/i.test(ad) ? 'image/png' : /\.gif$/i.test(ad) ? 'image/gif' : /\.bmp$/i.test(ad) ? 'image/bmp' : /\.webp$/i.test(ad) ? 'image/webp' : 'image/jpeg';
    var duz = function () { var b = mime === 'image/jpeg' ? KBL.jpegBilgi(u8) : null; return b && b.w && b.h ? { w: b.w, h: b.h, veri: new Uint8Array(u8), renk: b.renk } : null; };
    if (typeof document !== 'undefined' && typeof Image !== 'undefined' && root.URL && URL.createObjectURL && typeof Blob !== 'undefined') return tarayiciCevir(u8, mime, enCok || 480).then(function (r) { return r || duz(); });
    return Promise.resolve(duz());
  };

  /* ---------------- kitabı okuma ---------------- */
  /** buf: .xlsx / .xlsm · o: { dosya, zaman, ilerleme(yazi), resimCevir } → Promise<K>
   *  K: { surum, dosya, zaman, sayfa, form, logo: { sol, sag }, merkez, sefer, kurye, is: [[no, hasta, donor, ürün, tm, nm, tarih, güzergâh, vasıta, kurye, durum]], say, duz } */
  KBL.oku = function (buf, o) {
    o = o || {};
    var X = root.XLSXIO, cevir = o.resimCevir || KBL.resimCevir, soyle = o.ilerleme || function () {}, zip, Sf, RK = [], kartlar = [], yollar = {};
    var K = { surum: KBL.SURUM, dosya: S(o.dosya), zaman: o.zaman || Date.now(), sayfa: {}, form: {}, logo: {}, merkez: [], sefer: [], kurye: [], is: [], say: {}, duz: {} };
    return X.openWorkbook(buf).then(function (wb) {
      zip = X.readZip(buf);
      return sinifla(wb).then(function (s) {
        Sf = s;
        if (!Sf.is.length) throw hataYap('ISYOK', 'Bu çalışma kitabında iş listesi bulunamadı (Takip No, Donör Numarası ve Tıbbi Kurye başlıklı sayfa)');
        K.sayfa = { is: Sf.is.map(function (x) { return x.ad; }), rehber: Sf.rehber ? Sf.rehber.ad : '', kart: Sf.kart || '', form: Sf.form[0] || '' };
        soyle('İş listesi okunuyor…');
        return Sf.is.reduce(function (pr, sy) { return pr.then(function () { return isOku(wb, sy, K); }); }, Promise.resolve());
      }).then(function () {
        if (!K.is.length) throw hataYap('ISBOS', K.sayfa.is[0] + ' sayfasında iş emri bulunamadı');
        soyle('Rehber okunuyor…');
        return Sf.rehber ? rehberOku(wb, Sf.rehber, K, RK) : null;
      }).then(function () { return Sf.form.length ? formOku(wb, Sf.form[0], K.form) : null; })
        .then(function () { return sayfaYollari(zip); }).then(function (Y) { yollar = Y; return Sf.kart ? sayfaResimleri(zip, Y[Sf.kart]) : []; })
        .then(function (R) { soyle('Kurye kartları okunuyor…'); return Sf.kart ? kartOku(wb, Sf.kart, R) : []; }).then(function (L) { kartlar = L; });
    }).then(function () {
      // kuryeler: kartlar (ad, soyad, fotoğraf) ve rehberdeki kurye satırları kimlik numarasıyla, yoksa adla birleşir
      var tcIle = {}, adIle = {};
      kartlar.forEach(function (c) {
        var k = { ad: KBL.baslik(c.ad), soyad: buyukTR(c.soyad), gsm: c.gsm, tc: /^\d{11}$/.test(c.tc) ? c.tc : '', uyruk: c.uyruk, lisan: c.lisan, sofor: c.sofor, grup: c.grup, eposta: '', bolge: '', foto: null, _r: c.resim || '' };
        var a = ank(c.ad + ' ' + c.soyad);
        if (!a || adIle[a]) { if (adIle[a] && !adIle[a]._r && k._r) adIle[a]._r = k._r; return; }
        adIle[a] = k; if (k.tc) tcIle[k.tc] = k; K.kurye.push(k);
      });
      RK.forEach(function (r) {
        var k = tcIle[r.tc] || adIle[ank(r.tam)];
        if (!k) { var p = KBL.adParca(r.tam); k = { ad: p[0], soyad: p[1], gsm: '', tc: '', uyruk: '', lisan: '', sofor: '', grup: '', eposta: '', bolge: '', foto: null, _r: '' }; adIle[ank(r.tam)] = k; K.kurye.push(k); }
        if (!k.tc) { k.tc = r.tc; tcIle[r.tc] = k; } if (!k.gsm) k.gsm = r.gsm; if (!k.eposta) k.eposta = r.eposta; if (!k.bolge) k.bolge = r.bolge;
      });
      K.kurye.sort(function (x, y) { return (x.ad + ' ' + x.soyad).localeCompare(y.ad + ' ' + y.soyad, 'tr'); });
      // logolar: form sayfasının üst satırlarındaki iki resim (solda ve sağda)
      return (K.sayfa.form ? sayfaResimleri(zip, yollar[K.sayfa.form]) : Promise.resolve([])).then(function (R) {
        var ust = R.filter(function (x) { return x.r <= 5; }).sort(function (x, y) { return x.c - y.c; }), isler = [];
        if (ust.length) isler.push(['sol', ust[0].yol]);
        if (ust.length > 1) isler.push(['sag', ust[ust.length - 1].yol]);
        var fotolu = K.kurye.filter(function (k) { return k._r; }), n = 0;
        if (isler.length || fotolu.length) soyle('Logolar ve fotoğraflar hazırlanıyor…');
        var al = function (yol, enCok) { return zip.get(yol).then(function (u8) { return u8 ? cevir(u8, yol, enCok) : null; }, function () { return null; }); };
        return isler.reduce(function (pr, x) { return pr.then(function () { return al(x[1], 360); }).then(function (im) { if (im) K.logo[x[0]] = im; }); }, Promise.resolve())
          .then(function () { return fotolu.reduce(function (pr, k) { return pr.then(function () { return al(k._r, 480); }).then(function (im) { if (im) { k.foto = im; n++; } }); }, Promise.resolve()); });
      });
    }).then(function () {
      K.kurye.forEach(function (k) { delete k._r; });
      var kuryeli = 0, tarihli = 0; K.is.forEach(function (r) { if (r[9]) kuryeli++; if (r[6] != null) tarihli++; });
      K.say = { is: K.is.filter(function (r) { return !bosSatir(r); }).length, kuryeli: kuryeli, tarihli: tarihli, merkez: K.merkez.length, sefer: K.sefer.length, kurye: K.kurye.length, foto: K.kurye.filter(function (k) { return k.foto; }).length,
        kimlik: K.kurye.filter(function (k) { return k.tc; }).length, logo: (K.logo.sol ? 1 : 0) + (K.logo.sag ? 1 : 0) };
      return K;
    });
  };
  /** saklanan kaynak bu sürümle kullanılabilir mi */
  KBL.dogrula = function (K) { return !!K && K.surum === KBL.SURUM && Array.isArray(K.is) && Array.isArray(K.merkez) && Array.isArray(K.sefer) && Array.isArray(K.kurye) && !!K.form; };
  /** kitap yeniden yüklenince: iş emirlerine yapılan düzeltmeler (K.duz) yeni kaynağa taşınır */
  KBL.duzTasi = function (yeni, eski) {
    if (!eski) return yeni;
    var var_ = {}; yeni.is.forEach(function (r) { var_[r[0]] = 1; });
    Object.keys(eski.duz || {}).forEach(function (no) { if (var_[no] || KBL.kayitMi(no)) yeni.duz[no] = eski.duz[no]; });
    var e = eski.ek || {}, ek = {};
    if (e.sefer && e.sefer.length) ek.sefer = e.sefer.slice(); if (e.merkez && Object.keys(e.merkez).length) ek.merkez = Object.assign({}, e.merkez);
    if (ek.sefer || ek.merkez) yeni.ek = ek;
    return yeni;
  };

  /* ---------------- dizin ve arama ---------------- */
  function dizin(K) {
    var ekRef = (K.ek && K.ek.sefer) || null;   // cihazda eklenen seferler değişince (ya da kitap yenilenip taşınınca) dizin yeniden kurulur
    if (K._dz && K._dz.n === K.is.length && K._dz.ek === ekRef) return K._dz;
    if (!Object.prototype.hasOwnProperty.call(K, '_dz')) Object.defineProperty(K, '_dz', { value: null, enumerable: false, writable: true, configurable: true });
    var d = { n: K.is.length, ek: ekRef, is: new Map(), merkez: new Map(), merkezTam: new Map(), merkezSik: new Map(), sefer: new Map(), kurye: new Map(), yakin: new Map(), coz: new Map(), mliste: {} };
    K.is.forEach(function (r, i) { if (!d.is.has(r[0])) d.is.set(r[0], i); });
    // Excel’deki DÜŞEYARA gibi: aynı ad birden çok satırdaysa ilki geçerlidir. Merkezde önce satır sonlarıyla birebir aynı ad aranır
    // (kitapta aynı merkez bir satırlı ve iki satırlı adla ayrı ayrı yazılı olabilir), sonra boşlukları sadeleşmiş ad.
    K.merkez.forEach(function (m) { var t = DT.fold(m.ad), a = ank(m.ad); if (t && !d.merkezTam.has(t)) d.merkezTam.set(t, m); if (a && !d.merkez.has(a)) d.merkez.set(a, m); });
    // uygulamadan gelen (tek satırlı ya da kısa) adlar için: aynı ad rehberde birden çok kez varsa iş listesinde en çok kullanılan yazım (güncel satır)
    var kul = new Map(), sikSay = new Map(); K.is.forEach(function (r) { [r[4], r[5]].forEach(function (v) { if (v) { var t = DT.fold(v); kul.set(t, (kul.get(t) || 0) + 1); } }); });
    K.merkez.forEach(function (m) { var a = ank(m.ad), n = kul.get(DT.fold(m.ad)) || 0; if (a && (!d.merkezSik.has(a) || n > sikSay.get(a))) { d.merkezSik.set(a, m); sikSay.set(a, n); } });
    // seferde ilk dolu satır geçerlidir: yalnız adı yazılı (saatleri boş) satır, aynı kodun dolu satırının önüne geçmez
    var dolu = function (s) { return !!(s.kalkis && s.varis && s.nereden && s.nereye); };
    K.sefer.forEach(function (s) { var a = seferAnk(s.kod); if (a && (!d.sefer.has(a) || (!dolu(d.sefer.get(a)) && dolu(s)))) d.sefer.set(a, s); });
    // bu cihazda eklenen seferler (K.ek.sefer; kitapta olmayan uçuş ya da güzergâh bir kez girilir) kitaptakinin önüne geçer
    ((K.ek && K.ek.sefer) || []).forEach(function (s) { var a = seferAnk(s.kod); if (a) d.sefer.set(a, s); });
    K.kurye.forEach(function (k) { var a = ank(k.ad + ' ' + k.soyad); if (a && !d.kurye.has(a)) d.kurye.set(a, k); });
    K._dz = d;
    return d;
  }
  // bağışçı anahtarı: bağışçı numarasının ilk 12 rakamı (js/tckn.js › TK.no) · hasta anahtarı: boşluksuz, büyük harf
  function donorAnk(v) { var d = S(v).replace(/\D/g, ''); return d.length >= 12 ? d.slice(0, 12) : ''; }
  var hastaAnk = function (v) { return ank(v).replace(/\s+/g, ''); };
  // aynı hasta mı: yazım aynı ya da rakamları aynı (sondaki harf bir yerde yazılmamış olabilir); biri boşsa ayrım yapılamaz
  function hastaAyni(x, y) { var a = hastaAnk(x), b = hastaAnk(y); if (!a || !b || a === b) return true; var p = a.replace(/\D/g, ''), q = b.replace(/\D/g, ''); return p.length >= 4 && p === q; }
  KBL.isNo = function (K, no) { var i = dizin(K).is.get(bos(no)); return i == null ? -1 : i; };
  KBL.is = function (K, i) { var r = K.is[i]; if (!r) return null; var o = { i: i }; IS_ALAN.forEach(function (a, j) { o[a] = r[j]; }); return o; };
  KBL.merkezBul = function (K, ad) { var d = dizin(K); return d.merkezTam.get(DT.fold(satirli(ad))) || d.merkez.get(ank(ad)) || null; };
  KBL.seferBul = function (K, kod) { return (bos(kod) && dizin(K).sefer.get(seferAnk(kod))) || null; };
  KBL.kuryeBul = function (K, ad) { return (bos(ad) && dizin(K).kurye.get(ank(ad))) || null; };
  KBL.kuryeAd = function (k) { return (k.ad + ' ' + k.soyad).trim(); };
  function uzaklik(a, b, enCok) {   // iki yazı arasındaki harf farkı (ekleme, silme, değiştirme); enCok’u aşınca erken biter
    if (Math.abs(a.length - b.length) > enCok) return enCok + 1;
    var once = [], i, j; for (j = 0; j <= b.length; j++) once[j] = j;
    for (i = 1; i <= a.length; i++) {
      var simdi = [i], enAz = i;
      for (j = 1; j <= b.length; j++) { simdi[j] = Math.min(once[j] + 1, simdi[j - 1] + 1, once[j - 1] + (a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1)); if (simdi[j] < enAz) enAz = simdi[j]; }
      if (enAz > enCok) return enCok + 1;
      once = simdi;
    }
    return once[b.length];
  }
  /** iş listesinde yazım farkıyla geçen kurye adı (bir harf; uzun adda iki harf): rehberde tek bir yakın ad varsa o kurye, yoksa null */
  KBL.kuryeYakin = function (K, ad) {
    var d = dizin(K), a = ank(ad); if (a.length < 7) return null;
    if (d.yakin.has(a)) return d.yakin.get(a);
    var sinir = a.length >= 14 ? 2 : 1, en = null, enD = sinir + 1, kac = 0;
    d.kurye.forEach(function (k, anahtar) { var u = uzaklik(a, anahtar, sinir); if (u < enD) { enD = u; en = k; kac = 1; } else if (u === enD && u <= sinir) kac++; });
    var sonuc = en && kac === 1 ? en : null; d.yakin.set(a, sonuc); return sonuc;
  };
  /** kitapta olmayan seferi bu cihazdaki rehbere ekler (aynı kod varsa yenisi yazılır); kod ve en az bir bilgi gerekir */
  KBL.seferEkle = function (K, s) {
    var kod = bos(s && s.kod); if (!kod) return false;
    var y = { kod: kod, firma: deger(s.firma), nereden: deger(s.nereden), nereye: deger(s.nereye), kalkis: saatOku(s.kalkis), varis: saatOku(s.varis) };
    if (!y.firma && !y.nereden && !y.nereye && !y.kalkis && !y.varis) return false;
    if (!K.ek) K.ek = {}; if (!K.ek.sefer) K.ek.sefer = [];
    K.ek.sefer = K.ek.sefer.filter(function (x) { return seferAnk(x.kod) !== seferAnk(kod); }); K.ek.sefer.push(y);
    K._dz = null; return true;
  };
  KBL.seferSil = function (K, kod) { if (!K.ek || !K.ek.sefer) return false; var n = K.ek.sefer.length; K.ek.sefer = K.ek.sefer.filter(function (x) { return seferAnk(x.kod) !== seferAnk(kod); }); K._dz = null; return K.ek.sefer.length < n; };
  KBL.seferEkMi = function (K, kod) { return !!(K.ek && K.ek.sefer && K.ek.sefer.some(function (x) { return seferAnk(x.kod) === seferAnk(kod); })); };
  /** [from, to] aralığında toplaması olan iş emirleri (tarih, sonra Takip No sırasıyla) · aynı Takip No iki satırdaysa ilki */
  KBL.aralik = function (K, from, to) {
    var L = [], d = dizin(K); K.is.forEach(function (r, i) { if (r[6] != null && r[6] >= from && r[6] <= to && d.is.get(r[0]) === i) L.push(i); });
    return L.sort(function (x, y) { return K.is[x][6] - K.is[y][6] || (K.is[x][0] < K.is[y][0] ? -1 : 1); });
  };
  /** Takip No, bağışçı ya da hasta numarası, kurye, merkez · en az 3 harf ya da rakam · yeni tarih üstte */
  KBL.ara = function (K, q, lim) {
    var t = kat(q).split(' ').filter(Boolean), out = [], d = dizin(K);
    if (kat(q).replace(/\s/g, '').length < 3) return out;
    K.is.forEach(function (r, i) { if (d.is.get(r[0]) !== i) return; var m = kat([r[0], r[1], r[2], r[9], r[4], r[5]].join(' ')); if (t.every(function (x) { return m.indexOf(x) >= 0; })) out.push(i); });
    out.sort(function (x, y) { return (K.is[y][6] || 0) - (K.is[x][6] || 0) || y - x; });
    return lim ? out.slice(0, lim) : out;
  };

  /* ---------------- uygulamadaki iş emri kaydı (Koordinasyon Mihmandarlık tablosu, js/koor-tablo.js) ----------------
   * Kitabın iş listesi ileri haftaları içermeyebilir: iş emri önce uygulamada planlanır ve kuryesi atanır, kitaba sonra yazılır. Bu yüzden belge iki
   * kaynaktan kurulur: iş listesindeki satır (varsa) ve uygulamadaki kayıt. Listede karşılığı olmayan kaydın belgesi doğrudan kayıttan dolar;
   * anahtarı “~” ile başlar (düzeltmeleri bu anahtarla saklanır). Kitap yenilenip satırı gelince belge o satıra bağlanır, düzeltmeler taşınır. */
  KBL.kayitMi = function (no) { return S(no).charAt(0) === '~'; };
  /** uygulamadaki kayıt → { i, anahtar, kurye, kurye2, tast, top, donor, hasta, yontem, cesit, yurt, tm, tmIl, nm, nmIl, vas, toplandi, durum } */
  KBL.kayit = function (KT, T, i, bugun) {
    var a = function (k) { return KT.alan(T, i, k); }, st = function (k) { return bos(a(k)); }, g = function (k) { return gunNo(a(k)); }, rt = g('rtop'), t2 = g('top2');
    var tm0 = st('tm'), tm = st('gtm') || st('rtm') || tm0, d = KT.durum(T, i, bugun), k = d && d[2];
    return { i: i, anahtar: '~' + S(a('barkod')).replace(/\D/g, '') + '~' + S(g('talep') != null ? g('talep') : '') + '~' + hastaAnk(st('hasta')), kurye: st('kurye'), kurye2: st('kurye2'), tast: g('tast'), top: t2 != null ? t2 : rt != null ? rt : g('top'),
      donor: st('barkod'), hasta: st('hasta'), yontem: st('yontem'), cesit: st('cesit'), yurt: st('yurt'), toplandi: !!st('toplandi'), tm: tm, tmIl: ank(tm) === ank(tm0) ? st('tmIl') : '', nm: st('nm'), nmIl: st('nmIl'), vas: st('vasita'),
      durum: k === 'teslim' ? 'teslim' : k === 'olumsuz' ? 'iptal' : d && /ertelendi/.test(kat(d[0])) ? 'ertele' : '' };
  };
  /** iş listesi satırları ile uygulamadaki kayıtların bağı: aynı bağışçı, tarihi en yakın olanlar birbirine (her satır en çok bir kayda) bağlanır.
   *  10 günden uzak tarih aynı bağışçının başka sürecidir. Tarihi olmayan satır ya da kayıt yalnız süren işlerle ve aynı hastayla eşleşir.
   *  → { T, KT, bugun, l2a: Map(satır → kayıt), a2l: Map(kayıt → satır), anahtar: Map(~anahtar → kayıt), kayit(i) } */
  KBL.bag = function (K, KT, T, bugun) {
    var d = dizin(K), L = new Map(), P = [], B = { T: T, KT: KT, bugun: bugun, l2a: new Map(), a2l: new Map(), anahtar: new Map() }, on = new Map();
    B.kayit = function (i) { var r = on.get(i); if (!r) { r = KBL.kayit(KT, T, i, bugun); on.set(i, r); } return r; };
    K.is.forEach(function (r, i) { var k = donorAnk(r[2]); if (!k || d.is.get(r[0]) !== i) return; var q = L.get(k); if (q) q.push(i); else L.set(k, [i]); });
    for (var i = 0; i < T.n; i++) {
      var a = B.kayit(i), k = donorAnk(a.donor), q = k && L.get(k);
      if (!B.anahtar.has(a.anahtar)) B.anahtar.set(a.anahtar, i);
      if (!q) continue;
      var elle = K.duz && K.duz[a.anahtar] && K.duz[a.anahtar].alan ? bos(K.duz[a.anahtar].alan.no) : '', ta = a.tast != null ? a.tast : a.top;
      q.forEach(function (l) {
        var r = K.is[l], tl = r[6], ayni = hastaAyni(r[1], a.hasta), f;
        if (elle && r[0] === elle) f = -1;   // Takip No elle yazılmış: kesin bağ
        else if (tl != null && ta != null) { f = Math.abs(tl - ta); if (f > 10) return; if (!ayni) f += 20; }
        else { if (!ayni || a.durum || r[10]) return; f = 5; }
        P.push([f, l, i]);
      });
    }
    P.sort(function (x, y) { return x[0] - y[0] || y[1] - x[1] || y[2] - x[2]; });
    P.forEach(function (x) { if (B.l2a.has(x[1]) || B.a2l.has(x[2])) return; B.l2a.set(x[1], x[2]); B.a2l.set(x[2], x[1]); });
    return B;
  };
  /** kayda (~) yazılmış düzeltmeler, kayıt iş listesindeki satıra bağlanınca satırın Takip No’suna taşınır (satırda yazılı olan korunur) · → taşınan sayısı */
  KBL.duzBirlestir = function (K, bag) {
    var n = 0;
    Object.keys(K.duz || {}).forEach(function (key) {
      if (!KBL.kayitMi(key)) return;
      var a = bag.anahtar.get(key), l = a == null ? null : bag.a2l.get(a); if (l == null) return;
      var d = K.duz[key], no = K.is[l][0], elle = d.alan && d.alan.no, alan = Object.assign({}, d.alan || {}), h = K.duz[no] || { sec: {}, alan: {} }; delete alan.no;
      if (!Object.keys(d.sec || {}).length && !Object.keys(alan).length) return;
      K.duz[no] = { sec: Object.assign({}, d.sec || {}, h.sec || {}), alan: Object.assign(alan, h.alan || {}), z: Date.now() };
      if (elle) K.duz[key] = { sec: {}, alan: { no: elle } }; else delete K.duz[key];   // elle yazılan numara bağın kendisidir, durur
      n++;
    });
    return n;
  };
  /** [bas, bit] haftasının belgeleri nereden: { liste: [satır], kayit: [listede karşılığı olmayan kayıt] } · uygulamadaki planlamanın (Haftalık planlayıcı)
   *  bütün taşımaları, iş listesinin tarihli satırları ve tarihi elle verilmiş belgeler. Kesin gün belgeden (B.gun) çıkar. */
  KBL.haftaIs = function (K, bag, bas, bit) {
    var L = new Set(KBL.aralik(K, bas - 10, bit + 10)), A = new Set();
    if (bag) bag.KT.mihTasimalar(bag.T, bas, bit).forEach(function (x) { var l = bag.a2l.get(x.i); if (l != null) L.add(l); else A.add(x.i); });
    Object.keys(K.duz || {}).forEach(function (key) {
      var g = K.duz[key].sec && K.duz[key].sec.tarih; if (g == null || +g < bas || +g > bit) return;
      if (!KBL.kayitMi(key)) { var i = KBL.isNo(K, key); if (i >= 0) L.add(i); return; }
      var a = bag ? bag.anahtar.get(key) : null; if (a == null) return;
      var l = bag.a2l.get(a); if (l != null) L.add(l); else A.add(a);
    });
    return { liste: Array.from(L), kayit: Array.from(A) };
  };
  /** listede karşılığı olmayan kayıtlarda arama (KBL.ara gibi; yeni tarih üstte) */
  KBL.araKayit = function (K, bag, q) {
    var t = kat(q).split(' ').filter(Boolean), out = []; if (!bag || kat(q).replace(/\s/g, '').length < 3) return out;
    for (var i = 0; i < bag.T.n; i++) {
      if (bag.a2l.has(i)) continue;
      var a = bag.kayit(i), d = K.duz && K.duz[a.anahtar], m = kat([d && d.alan && d.alan.no, a.donor, a.hasta, a.kurye, a.kurye2, a.tm, a.nm].join(' '));
      if (t.every(function (x) { return m.indexOf(x) >= 0; })) out.push(i);
    }
    var g = function (i) { var a = bag.kayit(i); return a.tast != null ? a.tast : a.top || 0; };
    return out.sort(function (x, y) { return g(y) - g(x) || y - x; });
  };
  /** kaynak kaldırılırken saklanacaklar: Personel ataması’nda ya da belgede yazılmış seferler, Takip No’lar, eklenen seferler ve merkez seçimleri (kişisel
   *  bilgi içermez; öbür düzeltmeler silinir). Takip No’ya yazılmış olan, uygulamadaki kaydının anahtarına (~) geçer ki kitapsız da bulunsun. */
  KBL.seferSakla = function (K, bag) {
    var out = { duz: {}, ek: null }, al = function (d) { var sec = {}, alan = {}; ['kod1', 'kod2', 'a1', 'a2'].forEach(function (k) { if (d.sec && d.sec[k] != null) sec[k] = d.sec[k]; }); if (d.alan && d.alan.no) alan.no = d.alan.no; return { sec: sec, alan: alan }; };
    Object.keys(K.duz || {}).forEach(function (key) {
      var d = al(K.duz[key]), i = KBL.kayitMi(key) ? -1 : KBL.isNo(K, key), a = i >= 0 && bag ? bag.l2a.get(i) : null, hedef = key;
      if (a != null) { hedef = bag.kayit(a).anahtar; d.alan.no = key; }
      if (!Object.keys(d.sec).length && !d.alan.no) return; if (a != null && !Object.keys(d.sec).length) return;
      var o = out.duz[hedef]; out.duz[hedef] = o ? { sec: Object.assign(o.sec, d.sec), alan: Object.assign(o.alan, d.alan) } : d;
    });
    var e = K.ek || {}, ek = {}; if (e.sefer && e.sefer.length) ek.sefer = e.sefer; if (e.merkez && Object.keys(e.merkez).length) ek.merkez = e.merkez; if (ek.sefer || ek.merkez) out.ek = ek;
    return out;
  };
  /** Takip No başka bir belgede mi: kullanılıyorsa neden (yazı), değilse '' · aynı bağışçının satırı ve yalnız numarası ayrılmış satır kullanılabilir */
  KBL.noDolu = function (K, no, anahtar, donor) {
    var i = KBL.isNo(K, no), r = i >= 0 ? K.is[i] : null;
    if (r && r[0] !== anahtar && !bosSatir(r) && donorAnk(r[2]) !== donorAnk(donor)) return 'Bu numara iş listesinde başka bir bağışçının iş emri';
    var b = Object.keys(K.duz || {}).some(function (k) { return k !== anahtar && K.duz[k].alan && ank(K.duz[k].alan.no) === ank(no); });
    return b ? 'Bu numara başka bir belgeye yazılmış' : '';
  };
  /** uygulamadaki YÖNTEM ve TALEP ÇEŞİDİ → belgedeki ürün adı; kitabın kendi yazımıyla (iş listesinde en çok geçen karşılığı) */
  KBL.urunAd = function (K, yontem, cesit) {
    var f = kat([yontem, cesit].join(' ')), tur = /\bdli\b|lenfosit/.test(f) ? [/\bdli\b|lenfosit/, 'DLI'] : /kemik/.test(f) ? [/kemik/, 'Kemik İliği'] : /perifer|aferez/.test(f) ? [/perifer/, 'Periferik Kök Hücre'] : null;
    if (!tur) return '';
    var d = dizin(K); if (!d.urun) { d.urun = {}; K.is.forEach(function (r) { if (r[3]) d.urun[r[3]] = (d.urun[r[3]] || 0) + 1; }); }
    return Object.keys(d.urun).filter(function (u) { return tur[0].test(kat(u)); }).sort(function (x, y) { return d.urun[y] - d.urun[x]; })[0] || tur[1];
  };

  /* ---------------- merkez adını rehberde bulma ----------------
   * Uygulamadaki tabloda merkez adı rehberdekinden kısa ya da başka yazılmış olabilir. Yanlış adres kabul edilemez: ad ancak ayırt edici bütün kelimeleri
   * rehberde tek bir merkezde geçiyorsa kendiliğinden eşlenir (ve bilgi olarak yazılır); birden çok merkez uyuyorsa (erişkin / pediatrik gibi) adaylar
   * gösterilir, kullanıcı bir kez seçer, seçim ad için saklanır (K.ek.merkez). */
  var GENEL = {}, YUMUSAK = { SEHIR: 1, ERISKIN: 1, PEDIATRIK: 1, COCUK: 1, YETISKIN: 1 };
  ('TURKOK TOPLAMA AFEREZ TERAPOTIK MERKEZI MERKEZ HKHNM HKNM HASTANESI HASTANELERI HASTANE UNIVERSITESI UNIVERSITE UNIV TIP FAKULTESI FAKULTE FAK OZEL VE SAGLIK UYGULAMA ARASTIRMA EGITIM KEMIK ILIGI NAKIL NAKLI UNITESI UNITE KOK HUCRE HEMATOPOETIK ' +
    'TC SB SBU DR PROF VAKFI HOSPITAL').split(' ').forEach(function (x) { GENEL[x] = 1; });
  function sozler(ad) { var o = { s: [], y: [] }; ank(ad).split(/[^A-Z0-9]+/).forEach(function (w) { if (w.length < 2 || GENEL[w]) return; var L = YUMUSAK[w] ? o.y : o.s; if (L.indexOf(w) < 0) L.push(w); }); return o; }
  KBL.sozler = sozler;   // ayırt edici kelimeler (s) ve erişkin / pediatrik / şehir gibi ek kelimeler (y)
  var toplamaMi = function (ad) { return /toplama|aferez/.test(kat(ad)); };
  /** rehberdeki merkezler · tip: 'tm' toplama, 'nm' nakil · aynı ad bir kez */
  KBL.merkezListe = function (K, tip) {
    var d = dizin(K); if (d.mliste[tip]) return d.mliste[tip];
    var L = []; d.merkezSik.forEach(function (m) { if (toplamaMi(m.ad) !== (tip === 'tm')) return; L.push({ m: m, z: sozler(m.ad), yer: sozler([m.il, m.ilce].join(' ')).s }); });
    return (d.mliste[tip] = L);
  };
  KBL.merkezAnahtar = function (tip, ad) { return tip + '|' + ank(ad); };
  /** uygulamadan: ad uygulamadaki tablodan geliyor (iş listesindeki adda Excel’in DÜŞEYARA’sı gibi birebir satır aranır)
   *  → { m: merkez | null, yol: 'tam' | 'secim' | 'yakin' | '', aday: [merkez] } */
  KBL.merkezCoz = function (K, ad, tip, il, uygulamadan) {
    if (yokMu(ad)) return { m: null, yol: '', aday: [] };
    var d = dizin(K), m = uygulamadan ? d.merkezSik.get(ank(ad)) : KBL.merkezBul(K, ad); if (m) return { m: m, yol: 'tam', aday: [] };
    var sec = K.ek && K.ek.merkez && K.ek.merkez[KBL.merkezAnahtar(tip, ad)]; if (sec && (m = d.merkezSik.get(ank(sec)))) return { m: m, yol: 'secim', aday: [] };
    var key = tip + '|' + ank(ad) + '|' + ank(il); if (d.coz.has(key)) return d.coz.get(key);
    var q = sozler(ad), hepsi = KBL.merkezListe(K, tip), var_ = function (L, w) { return L.indexOf(w) >= 0; }, alt = function (x, y) { return x.every(function (w) { return var_(y, w); }); };
    // il ve erişkin / pediatrik çelişmesin
    var L = hepsi.filter(function (x) { return !(il && x.m.il && ank(x.m.il) !== ank(il)) && !(var_(q.y, 'ERISKIN') && var_(x.z.y, 'PEDIATRIK')) && !(var_(q.y, 'PEDIATRIK') && var_(x.z.y, 'ERISKIN')); });
    var S0 = q.s.length && !/yurt/.test(kat(ad)) ? L.filter(function (x) { return alt(q.s, x.z.s.concat(x.yer)) && q.s.some(function (w) { return var_(x.z.s, w); }); }) : [], S1;
    if (S0.length > 1 && (S1 = S0.filter(function (x) { return alt(x.z.s, q.s.concat(x.yer)); })).length) S0 = S1;
    if (S0.length > 1 && (S1 = S0.filter(function (x) { return x.z.y.length === q.y.length && alt(x.z.y, q.y); })).length) S0 = S1;
    var r = { m: null, yol: '', aday: [] };
    if (S0.length === 1) { r.m = S0[0].m; r.yol = 'yakin'; }
    else if (S0.length) r.aday = S0.slice(0, 8).map(function (x) { return x.m; });
    else if (!/yurt/.test(kat(ad))) {
      var sik = {}; hepsi.forEach(function (x) { x.z.s.forEach(function (w) { sik[w] = (sik[w] || 0) + 1; }); });
      r.aday = L.map(function (x) { var p = 0; q.s.forEach(function (w) { if (var_(x.z.s, w)) p += Math.log(1 + hepsi.length / sik[w]); else if (var_(x.yer, w)) p += 0.6; }); q.y.forEach(function (w) { if (var_(x.z.y, w)) p += 0.3; }); if (p || il) p += il && ank(x.m.il) === ank(il) ? 0.5 : 0; return { m: x.m, p: p }; })
        .filter(function (x) { return x.p >= 0.5; }).sort(function (x, y) { return y.p - x.p || (x.m.ad < y.m.ad ? -1 : 1); }).slice(0, 6).map(function (x) { return x.m; });
    }
    d.coz.set(key, r); return r;
  };
  /** ad → rehberdeki merkez seçimi (hedef boşsa seçim kalkar) */
  KBL.merkezSec = function (K, tip, ad, hedef) {
    if (!K.ek) K.ek = {}; if (!K.ek.merkez) K.ek.merkez = {};
    var k = KBL.merkezAnahtar(tip, ad), once = K.ek.merkez[k] || ''; if (once === S(hedef)) return false;
    if (hedef) K.ek.merkez[k] = S(hedef); else delete K.ek.merkez[k]; return true;
  };

  /* ---------------- belge: alanların kendiliğinden doldurulması ---------------- */
  /** ilk ayağın vardığı yerden nakil merkezinin iline giden seferler (aktarma uçuşu ya da karayolu), bekleme süresi kısa olan üstte */
  KBL.devamAdaylari = function (K, ayak, nmIl) {
    var hv = havalimani(ayak.nereye), sh = sehirAnk(ayak.nereye), hedef = ank(nmIl), vs = saatDk(ayak.varis), out = [];
    if (!hedef || !sh) return out;
    K.sefer.forEach(function (s) {
      if (!s.nereden || !s.nereye) return;
      var g = KBL.guzergah(s.kod), ks = saatDk(s.kalkis);
      var bas = hv && havalimani(s.nereden) ? havalimani(s.nereden) === hv : g ? ank(g[0]) === sh : sehirAnk(s.nereden) === sh;
      if (!bas || sehirAnk(s.nereye) !== hedef) return;
      out.push({ s: s, bekleme: vs != null && ks != null ? ((ks - vs) % 1440 + 1440) % 1440 : 9999 });
    });
    var gor = {};
    return out.sort(function (x, y) { return x.bekleme - y.bekleme; }).map(function (x) { return x.s; }).filter(function (s) { var a = seferAnk(s.kod); if (gor[a]) return false; gor[a] = 1; return true; });
  };
  /** toplama merkezinin ilinden nakil merkezinin iline giden seferler (sefer seçilmemişse gösterilir, kendiliğinden seçilmez); toplama saatinden sonra kalkan üstte */
  KBL.ilkAdaylar = function (K, tmIl, nmIl, saat, yalnizUcak) {
    var a = ank(tmIl), b = ank(nmIl), s0 = saatDk(saat), gor = {}; if (!a || !b || a === b) return [];
    return K.sefer.concat((K.ek && K.ek.sefer) || []).filter(function (s) {
      var k = seferAnk(s.kod); if (!k || gor[k] || !s.nereden || !s.nereye || !s.kalkis || (yalnizUcak && KBL.seferTur(s) !== 'ucak') || sehirAnk(s.nereden) !== a || sehirAnk(s.nereye) !== b) return false;
      gor[k] = 1; return true;
    }).sort(function (x, y) { var p = saatDk(x.kalkis), q = saatDk(y.kalkis), e = s0 == null ? 0 : (p < s0) - (q < s0); return e || p - q; });
  };
  var AYAK = ['f', 'k', 'kt', 'vt', 'n', 'y', 'ks', 'vs'];
  /** ALAN: elle düzeltilebilen alanlar, bölümleriyle (düzeltme ekranı için) · [anahtar, etiket]
   *  AYAK_ALAN: bir ayağın (seferin) bilgileri; düzeltmesi seçimlerde durur (sec.a1, sec.a2, sec.u1), ana ve yedek seçenek birlikte değişir */
  var merkezAlan = function (on) { return [[on + 'Ad', 'Merkezin adı'], [on + 'Adres', 'Adres'], [on + 'Ilce', 'İlçe'], [on + 'Il', 'İl'], [on + 'Kisi', 'İletişim kişisi'], [on + 'Tel', 'Telefon']]; };
  KBL.ALAN = {
    urun: [['no', 'Belge numarası (Takip No)'], ['urun', 'Hücresel ürün'], ['kosul', 'Taşıma koşulu'], ['donor', 'TÜRKÖK donör numarası'], ['hasta', 'TÜRKÖK hasta numarası'], ['saat', 'Toplama saati'], ['canta', 'Taşıma çantası']],
    kurye: [['kAd', 'Adı'], ['kSoyad', 'Soyadı'], ['kGsm', 'Telefon (GSM)'], ['kTc', 'Kimlik numarası'], ['kUyruk', 'Uyruk kodu'], ['kLisan', 'Lisan'], ['sofor', 'Araç şoförü']],
    tm: merkezAlan('tm'), nm: merkezAlan('nm'),
    konaklama: [['otel', 'Otel'], ['otelTel', 'Otel telefonu'], ['otelAdres', 'Otel adresi'], ['giris', 'Giriş tarihi'], ['cikis', 'Çıkış tarihi']],
    devir: [['devir', 'Devir teslim notu']]
  };
  KBL.AYAK_ALAN = [['firma', 'Havayolu ya da araç'], ['kod', 'Sefer kodu ya da güzergâh'], ['nereden', 'Nereden'], ['nereye', 'Nereye'], ['kalkis', 'Kalkış saati'], ['varis', 'Varış saati']];
  // ayağın elle düzeltilen bilgileri rehberden gelenin yerine geçer (boş bırakılan alan rehberdeki gibi kalır)
  function ayakDuz(A, d) {
    if (!d) return A;
    var o = {}, var_ = false, degisti = false;
    KBL.AYAK_ALAN.forEach(function (q) { var k = q[0], v = bos(d[k]); if (v && (k === 'kalkis' || k === 'varis')) v = saatOku(v) || v; if (v) degisti = true; else v = A ? S(A[k]) : ''; o[k] = v; if (v) var_ = true; });
    return degisti && var_ ? o : A;
  }
  /** i. iş emrinin belgesi.
   *  o.sec: seçimler { kurye, ilk (devir teslimde ürünü toplama merkezinden alan ilk kurye), tarih, kod1, kod2, uKod, uOnce, yedek ('ertesi' | 'yok'),
   *          a1, a2, u1: ayağın elle düzeltilen bilgileri { firma, kod, nereden, nereye, kalkis, varis } }
   *  o.alan: elle düzeltilen öbür alanlar { anahtar: değer } · ikisi de verilmezse kaynakta saklanan (K.duz[Takip No])
   *  o.atama: uygulamadaki iş emri kaydı (KBL.kayit) · varsa kurye ve taşıma tarihi oradan gelir, iş listesinde boş olan bilgiyi o doldurur
   *  i < 0: iş listesinde satırı olmayan iş emri; belge yalnız kayıttan (o.atama) dolar
   *  → { i, anahtar (Takip No ya da ~kayıt: düzeltmelerin ve sayfanın anahtarı), no, sanal, is, atama, durum ('iptal' | 'ertele' | 'teslim' | ''), durumYer ('liste' | 'uygulama'), merkez: { tm, nm } (KBL.merkezCoz), aday1, alan, hesap (düzeltmeden önceki değerler), sec, duzeltme, uyari: [{ k, y, s: 2 eksik | 1 bilgi }], eksik, kurye, kuryeAd, ilkAd, devir, gun, tur1, tur2,
   *      kod1, kod2, aday2, ayak: { a1, a2, u1 }, rehberde, otoKurye, otoGun (seçim yapılmasaydı gelecek kurye ve tarih) } */
  KBL.belge = function (K, i, o) {
    o = o || {};
    var bil = {}, at = o.atama || null, sanal = !(i >= 0), is = sanal ? (at ? { i: -1, no: '', hasta: '', donor: '', urun: '', tm: '', nm: '', tarih: null, guz: '', vas: at.vas || '', kurye: '', durum: '' } : null) : KBL.is(K, i); if (!is) return null;
    if (at) {   // iş listesinde yazılmamış bilgi uygulamadaki kayıttan
      ['hasta', 'donor', 'tm', 'nm'].forEach(function (k) { if (!is[k] && at[k]) { is[k] = at[k]; bil[k] = true; } });
      if (!is.urun) is.urun = KBL.urunAd(K, at.yontem, at.cesit); if (!is.vas && at.vas && KBL.karaMi(at.vas)) is.vas = at.vas;
    }
    var anahtar = sanal ? at.anahtar : is.no, F = K.form || {}, D0 = (K.duz && K.duz[anahtar]) || {}, sec = o.sec || D0.sec || {}, duz = o.alan || D0.alan || {}, a = {}, uy = [];
    var secili = function (k) { return sec[k] != null && sec[k] !== ''; }, uyar = function (k, y, s) { uy.push({ k: k, y: y, s: s || 2 }); };

    // kurye: seçilen › uygulamadaki atama › iş listesi. İki kurye atanmışsa belge teslim edenin (2. kurye) adınadır, ilk kurye şoför yazılır
    var k1 = at ? bos(at.kurye) : '', k2 = at ? bos(at.kurye2) : '';
    var kuryeAd = secili('kurye') ? bos(sec.kurye) : k1 && k2 ? k2 : k1 || k2 || bos(is.kurye);
    var ilkAd = sec.ilk != null ? bos(sec.ilk) : k1 && k2 && ank(kuryeAd) === ank(k2) ? k1 : '';
    if (ilkAd && ank(ilkAd) === ank(kuryeAd)) ilkAd = '';
    var kr = KBL.kuryeBul(K, kuryeAd), yakinAd = '';
    if (!kr && kuryeAd && (kr = KBL.kuryeYakin(K, kuryeAd))) yakinAd = KBL.kuryeAd(kr);
    var ad = kr ? [kr.ad, kr.soyad] : KBL.adParca(kuryeAd), devir = !!ilkAd;
    bil.kuryeKaynak = secili('kurye') ? 'secim' : k1 || k2 ? 'atama' : is.kurye ? 'liste' : '';
    a.kAd = ad[0]; a.kSoyad = ad[1]; a.kGsm = kr ? KBL.gsm(kr.gsm) : ''; a.kTc = kr ? kr.tc : ''; a.kUyruk = (kr && kr.uyruk) || (kuryeAd ? F.uyruk || '' : ''); a.kLisan = (kr && kr.lisan) || (kuryeAd ? F.lisan || '' : '');
    a.sofor = devir ? KBL.adYaz(ilkAd) : (kr && kr.sofor) || F.sofor || '';

    // ürün ve toplama
    var otoGun = at && at.tast != null ? at.tast : is.tarih != null ? is.tarih : at && at.top != null ? at.top : null, gun = secili('tarih') ? +sec.tarih : otoGun, saat = saatOku(duz.saat) || F.saat || '';
    a.no = is.no; a.urun = is.urun; a.kosul = F.kosul || ''; a.donor = is.donor; a.hasta = is.hasta; a.tarih = KBL.uzunTarih(gun); a.saat = F.saat || ''; a.canta = F.canta || '';

    // merkezler
    var ilk_ = function (v) { return at && !yokMu(v) && !/yurt/.test(kat(v)) ? bos(v) : ''; }, atTm = at && ank(at.tm) === ank(is.tm) ? ilk_(at.tmIl) : '', atNm = at && ank(at.nm) === ank(is.nm) ? ilk_(at.nmIl) : '';
    var cz = { tm: KBL.merkezCoz(K, is.tm, 'tm', atTm, bil.tm), nm: KBL.merkezCoz(K, is.nm, 'nm', atNm, bil.nm) }, tm = cz.tm.m, nm = cz.nm.m;
    [['tm', is.tm, tm, atTm], ['nm', is.nm, nm, atNm]].forEach(function (x) {
      var m = x[2] || {}; a[x[0] + 'Ad'] = x[2] && (cz[x[0]].yol !== 'tam' || bil[x[0]]) ? S(m.ad) : x[1]; a[x[0] + 'Adres'] = S(m.adres); a[x[0] + 'Ilce'] = S(m.ilce); a[x[0] + 'Il'] = S(m.il) || (x[2] ? '' : x[3]); a[x[0] + 'Kisi'] = S(m.kisi); a[x[0] + 'Tel'] = m.tel ? KBL.gsm(m.tel) : '';
    });
    var guz = bos(is.guz), gp = KBL.guzergah(guz), tmIl = (tm && tm.il) || (gp ? gp[0] : '') || atTm, nmIl = (nm && nm.il) || (gp && !/yurt/.test(kat(gp[1])) ? gp[1] : '') || atNm;
    if (!guz && tmIl && nmIl) { guz = KBL.baslik(tmIl) + ' - ' + KBL.baslik(nmIl); gp = KBL.guzergah(guz); }   // güzergâh yazılmamış: merkezlerin illerinden

    // bir ayağın alanları; tarihler: aynı gün içinde önceki varıştan erken kalkan ayak ertesi güne kayar, gece yarısını geçen varış ertesi gündür
    function ayak(on, s, g, onc) {
      var ks = saatDk(s.kalkis), vs = saatDk(s.varis), kt = g;
      if (onc && onc.vt != null) { kt = onc.vt; if (ks != null && onc.vs != null && ks < onc.vs) kt++; }
      var vt = kt != null ? kt + (ks != null && vs != null && vs < ks ? 1 : 0) : null;
      a[on + 'f'] = S(s.firma); a[on + 'k'] = S(s.kod); a[on + 'kt'] = KBL.uzunTarih(kt); a[on + 'vt'] = KBL.uzunTarih(vt); a[on + 'n'] = S(s.nereden); a[on + 'y'] = S(s.nereye); a[on + 'ks'] = S(s.kalkis); a[on + 'vs'] = S(s.varis);
      return { kt: kt, vt: vt, vs: vs };
    }
    function ayakYok(on) { AYAK.forEach(function (x) { a[on + x] = '-'; }); }
    // rehberde olmayan karayolu güzergâhı: kurumun aracı, merkezlerin illeri; kalkış toplama saatinden yarım saat sonra
    function karaAyak(kod, nereden, nereye) {
      var g = KBL.guzergah(kod), b = g ? g[0] : tmIl, v = g ? g[1] : nmIl, sd = saatDk(saat);
      return { firma: 'Türk Kızılay Aracı', kod: kod, nereden: nereden || (b ? 'Toplama Merkezi (' + KBL.baslik(b) + ')' : 'Toplama Merkezi'), nereye: nereye || (v ? 'Nakil Merkezi (' + KBL.baslik(v) + ')' : 'Nakil Merkezi'), kalkis: sd != null ? dkSaat(sd + 30) : '', varis: '' };
    }

    // toplama merkezine ulaşım: kurumun aracı (şablondaki saatlerle) ya da seçilen sefer (bir gün önce gidiş)
    var U = F.ulasim || {}, U1, us = null;
    if (secili('uKod')) {
      us = KBL.seferBul(K, sec.uKod);
      U1 = ayakDuz(us || { firma: '', kod: bos(sec.uKod), nereden: '', nereye: '', kalkis: '', varis: '' }, sec.u1);
      ayak('u1', U1, gun != null ? gun - (+sec.uOnce === 0 ? 0 : 1) : null);
      if (!us && ['firma', 'nereden', 'nereye', 'kalkis', 'varis'].some(function (k) { return !U1[k]; })) uyar('ulasim', 'Toplama merkezine gidiş seferi rehberde yok: ' + bos(sec.uKod));
    } else { U1 = ayakDuz({ firma: S(U.firma), kod: S(U.kod), nereden: S(devir ? a.sofor : U.nereden), nereye: S(U.nereye), kalkis: S(U.kalkis), varis: S(U.varis) }, sec.u1); ayak('u1', U1, gun); }
    ayakYok('u2');

    // taşıma, ana seçenek
    // vasıta “Karayolu” ise sefer güzergâhın adıyla aranır (güzergâh yazılmamışsa merkezlerin illerinden kurulur); vasıta boşken toplama ve nakil
    // aynı ildeyse taşıma şehir içidir, karayoludur
    var vas = bos(is.vas), kara = KBL.karaMi(vas), kodVar = UCUS.test(vas) || TREN.test(vas) || !!KBL.seferBul(K, vas);
    if (!vas && gp && ank(gp[0]) === ank(gp[1])) { kara = true; bil.sehirIci = true; }
    var kod1 = sec.kod1 != null ? bos(sec.kod1) : kara ? guz : kodVar ? vas : '', s1 = KBL.seferBul(K, kod1), A1 = null;
    if (s1) A1 = s1;
    else if (kod1 && (kara || /\s-\s/.test(kod1)) && !UCUS.test(kod1)) { A1 = karaAyak(kod1); bil.kara1 = true; }
    else if (kod1) A1 = { firma: '', kod: kod1, nereden: '', nereye: '', kalkis: '', varis: '' };
    A1 = ayakDuz(A1, sec.a1); if (A1 && !kod1) kod1 = bos(A1.kod);
    var aday1 = kod1 ? [] : KBL.ilkAdaylar(K, tmIl, nmIl, saat, /hava|uçak/.test(kat(vas)));
    var tur1 = A1 ? KBL.seferTur(A1) : '', kod2 = sec.kod2 != null ? bos(sec.kod2) : '', aday2 = [], ulasir = true;
    if (A1 && A1.nereye && nmIl && !/yurt/.test(kat(guz))) ulasir = sehirAnk(A1.nereye) === ank(nmIl);
    if (A1 && !ulasir && sec.kod2 == null) { aday2 = KBL.devamAdaylari(K, A1, nmIl); if (aday2.length === 1) { kod2 = aday2[0].kod; bil.oto2 = true; } }
    var s2 = KBL.seferBul(K, kod2), A2 = null;
    if (s2) A2 = s2;
    else if (kod2 && /\s-\s/.test(kod2) && !UCUS.test(kod2)) A2 = karaAyak(kod2, A1 ? A1.nereye : '', '');
    else if (kod2) A2 = { firma: '', kod: kod2, nereden: '', nereye: '', kalkis: '', varis: '' };
    A2 = ayakDuz(A2, sec.a2); if (A2 && !kod2) kod2 = bos(A2.kod);
    var tur2 = A2 ? KBL.seferTur(A2) : '';
    function secenek(on, tOn, g) {
      a[tOn] = KBL.uzunTarih(g);
      if (!A1) { ['1', '2'].forEach(function (n) { AYAK.forEach(function (x) { a[on + n + x] = ''; }); }); return; }
      var r = ayak(on + '1', A1, g);
      if (A2) ayak(on + '2', A2, g, r); else ayakYok(on + '2');
    }
    secenek('a', 'anaT', gun);
    var yedek = sec.yedek === 'yok' ? 'yok' : 'ertesi';
    if (yedek === 'yok' || gun == null) { a.yedT = ''; ['y1', 'y2'].forEach(ayakYok); } else secenek('y', 'yedT', gun + 1);

    // devir teslim: ürünü toplama merkezinden alan ilk kurye, yolda belgenin kuryesine teslim eder (yedek seçeneğin yerine not yazılır)
    a.devir = '';
    if (devir) {
      var nokta = (A2 && A2.nereden) || (A1 && A1.nereye) || '';
      a.devir = bos(a.tmAd) + ' toplama merkezinden tıbbi kurye ' + KBL.adYaz(ilkAd) + ' tarafından teslim alınan hücresel ürün' + (A1 && A1.kod ? ', ' + A1.kod + (tur1 === 'kara' ? ' karayolu' : ' seferi') + ' ile' : '') +
        (nokta ? ' ' + nokta + ' noktasına getirilecek ve' : '') + ' tıbbi kurye ' + (a.kAd + ' ' + a.kSoyad).trim() + ' tarafından teslim alınarak ' + bos(a.nmAd) + ' nakil merkezine teslim edilecektir.';
    }
    a.otel = ''; a.otelTel = ''; a.otelAdres = ''; a.giris = ''; a.cikis = '';

    // elle düzeltilen alanlar hesaplananın yerine geçer
    var hesap = {}, dz = [];
    Object.keys(a).forEach(function (k) { hesap[k] = a[k]; });
    Object.keys(duz).forEach(function (k) { if (Object.prototype.hasOwnProperty.call(a, k) && duz[k] != null && S(duz[k]) !== S(hesap[k])) { a[k] = S(duz[k]); dz.push(k); } });

    // eksikler (son değerler üzerinden)
    var bosMu = function (k) { return yokMu(a[k]); };
    if (!kuryeAd && bosMu('kAd')) uyar('kurye', 'Kurye atanmamış');
    else {
      if (!kr && (bosMu('kGsm') || bosMu('kTc'))) uyar('kurye', 'Kurye rehberde yok: ' + kuryeAd + ' (telefon ve kimlik numarası bulunamadı)');
      else { if (bosMu('kGsm')) uyar('kurye', 'Kuryenin telefonu yok'); if (bosMu('kTc')) uyar('kurye', 'Kuryenin kimlik numarası yok'); }
      if (!bosMu('kTc') && root.TK && root.TK.sorun(a.kTc) && a.kUyruk === 'TR') uyar('kurye', 'Kuryenin kimlik numarası hatalı görünüyor: rakamları kontrol edin');
      if (!(kr && kr.foto)) uyar('kurye', 'Kuryenin fotoğrafı yok (kitaptaki kurye kartında resim bulunamadı)', 1);
    }
    if (bosMu('no')) uyar('urun', 'Belge numarası (Takip No) yok: bu iş emri kitabın iş listesinde bulunamadı, numarayı yazın');
    if (gun == null) uyar('urun', 'Toplama tarihi yok');
    // numara var ama barkoda yazılamıyor (Türkçe harf ya da başka işaret: çoğu zaman yazım hatası). Barkod çizilmez; düzeltilmesi istenir.
    [['donor', 'Donör numarası'], ['hasta', 'Hasta numarası']].forEach(function (x) {
      if (bosMu(x[0])) uyar('urun', x[1] + ' yok'); else if (!KBL.code128(bos(a[x[0]]))) uyar('urun', x[1] + ' barkoda yazılamıyor: içinde Türkçe harf ya da işaret var, numarayı düzeltin');
    });
    if (at && at.hasta && !bosMu('hasta') && !hastaAyni(at.hasta, a.hasta)) uyar('urun', 'Hasta numarası iki kaynakta farklı (uygulamada ' + at.hasta + '): doğrusunu yazın');
    if (bosMu('urun')) uyar('urun', 'Hücresel ürün yazılmamış', 1); if (bosMu('saat')) uyar('urun', 'Toplama saati yok', 1);
    [['tm', 'Toplama merkezi'], ['nm', 'Nakil merkezi']].forEach(function (x) {
      if (bosMu(x[0] + 'Ad')) uyar(x[0], x[1] + ' yazılmamış');
      else if (bosMu(x[0] + 'Adres') && (bosMu(x[0] + 'Il') || !cz[x[0]].m)) uyar(x[0], cz[x[0]].aday.length ? x[1] + ' rehberde bu adla yok: ' + cz[x[0]].aday.length + ' yakın merkez var, doğrusunu seçin' : x[1] + ' rehberde yok: adres ve iletişim bulunamadı');
      else if (bosMu(x[0] + 'Kisi') || bosMu(x[0] + 'Tel')) uyar(x[0], x[1] + ' için iletişim kişisi ya da telefon yok', 1);
      if (cz[x[0]].yol === 'yakin') uyar(x[0], x[1] + ' rehberdeki “' + bos(cz[x[0]].m.ad) + '” ile eşleştirildi (yazılan: ' + bos(is[x[0]]) + ')', 1);
    });
    if (bosMu('a1f') && bosMu('a1k')) uyar('ana', (vas && !kara && !kodVar ? 'Sefer kodu yok: ' + (sanal ? 'uygulamada' : 'iş listesinde') + ' “' + vas + '” yazıyor' : 'Taşıma seferi belirlenemedi: vasıta ya da güzergâh yazılmamış') + (aday1.length ? ' · rehberde ' + aday1.length + ' sefer var, seçin' : ''));
    else {
      if (A1 && !kod1) uyar('ana', 'Uçuş kodu yok: ' + (bos(A1.firma) || 'havayolu seçilmiş') + (aday1.length ? ' · rehberde ' + aday1.length + ' sefer var, seçin' : ''));
      else if (A1 && !s1 && !bil.kara1 && ['a1f', 'a1n', 'a1y', 'a1ks', 'a1vs'].some(bosMu)) uyar('ana', 'Sefer rehberde yok: ' + kod1);
      else if (['a1n', 'a1y', 'a1ks', 'a1vs'].some(bosMu)) uyar('ana', '1. ayağın ' + (bosMu('a1ks') || bosMu('a1vs') ? 'saatleri' : 'kalkış ya da varış yeri') + ' eksik' + (bil.kara1 ? ' (güzergâh rehberde yok: ' + kod1 + ')' : ''));
      if (!ulasir && !A2) uyar('ana', 'Sefer nakil merkezinin iline ulaşmıyor (' + KBL.sehir(A1.nereye) + ' → ' + KBL.baslik(nmIl) + '): devam seferini seçin' + (aday2.length ? ' · ' + aday2.length + ' aday' : ''));
      else if (A2 && ['a2n', 'a2y', 'a2ks', 'a2vs'].some(bosMu)) uyar('ana', A2 && !s2 && UCUS.test(kod2) ? 'Devam seferi rehberde yok: ' + kod2 : '2. ayağın bilgileri eksik');
      if (bil.oto2) uyar('ana', 'Devam seferi rehberden seçildi: ' + kod2 + ' (tek aday)', 1);
    }
    if (yakinAd) uyar('kurye', 'Kurye adı rehberdeki “' + yakinAd + '” ile eşleştirildi (yazım farkı; yazılan: ' + kuryeAd + ')', 1);
    if (bil.kuryeKaynak === 'atama' && is.kurye && ank(is.kurye) !== ank(kuryeAd) && ank(is.kurye) !== ank(ilkAd)) uyar('kurye', 'Kurye uygulamadaki atamadan alındı (iş listesinde: ' + KBL.adYaz(is.kurye) + ')', 1);
    if (at && at.tast != null && is.tarih != null && at.tast !== is.tarih && !secili('tarih')) uyar('urun', 'Tarih uygulamadaki ürün taşıma tarihinden alındı (iş listesinde toplama: ' + DT.fmt(is.tarih) + ')', 1);
    return { i: is.i, anahtar: anahtar, no: a.no, sanal: sanal, is: is, atama: at, durum: is.durum || (at && at.durum) || '', durumYer: is.durum ? 'liste' : 'uygulama', merkez: cz, aday1: aday1, alan: a, hesap: hesap, sec: sec, duzeltme: dz, uyari: uy, eksik: uy.filter(function (u) { return u.s === 2; }).length, kurye: kr, kuryeAd: kuryeAd, ilkAd: ilkAd, devir: devir && !yokMu(a.devir),
      gun: gun, tur1: tur1, tur2: tur2, aday2: aday2, kod1: kod1, kod2: kod2, kaynak: bil.kuryeKaynak, ulasir: ulasir,
      ayak: { a1: A1, a2: A2, u1: U1 }, rehberde: { a1: !!s1, a2: !!s2, u1: !!us }, sehirIci: !!bil.sehirIci, yurtDisi: yurtDisi(a.nmAd) || yurtDisi(is.nm) || !!(at && yurtDisi(at.yurt)), yakinAd: yakinAd,
      otoKurye: k1 && k2 ? k2 : k1 || k2 || bos(is.kurye), otoGun: otoGun };
  };
  // ürün yurt dışına gidiyor (nakil merkezi “YURT DIŞI (…)” ya da kaydın YURT İÇİ/DIŞI sütunu): çoğunlukla karşı tarafın kuryesi taşır, kurye atanmaz
  var yurtDisi = function (v) { return /\bYURT\s?DISI/.test(ank(v)); };
  /** belgenin ekrandaki adı: Takip No; henüz yoksa hasta numarası */
  KBL.belgeAd = function (B) { return bos(B.no) || (bos(B.alan.hasta) ? 'Hasta ' + bos(B.alan.hasta) : 'Numarasız belge');
  };
  /** taşımanın biçimi (liste satırında ve belgenin başında yazılır) */
  KBL.bicim = function (B) {
    var T = { ucak: 'Uçak', tren: 'Tren', kara: 'Karayolu' };
    if (!B.tur1) return 'Belirsiz';
    return (B.tur2 ? T[B.tur1] + ' + ' + T[B.tur2].toLocaleLowerCase('tr-TR') : B.tur1 === 'ucak' ? 'Doğrudan uçuş' : T[B.tur1]) + (B.devir ? ' · devir teslim' : '');
  };
  /** seçim ve düzeltmeleri kaynağa yazar (boş kalan kayıt silinir) · sec / alan: null verilirse o kısım değişmez */
  KBL.duzYaz = function (K, no, sec, alan) {
    if (!K.duz) K.duz = {};
    var d = K.duz[no] || { sec: {}, alan: {} }, temiz = function (o) { var q = {}; Object.keys(o || {}).forEach(function (k) { if (o[k] != null) q[k] = o[k]; }); return q; };
    if (sec) d.sec = temiz(sec); if (alan) d.alan = temiz(alan);
    if (Object.keys(d.sec).length || Object.keys(d.alan).length) { d.z = Date.now(); K.duz[no] = d; } else delete K.duz[no];
    return K;
  };

  /* ---------------- Code 128 ---------------- */
  // 0–105: karakter desenleri (çubuk ve boşluk genişlikleri, 11 modül); 106: bitiş (13 modül)
  var C128 = ('212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 ' +
    '212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 ' +
    '314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 ' +
    '214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112').split(' ');
  /** metin (ASCII 32–126) → { kod: [simge değerleri; başlangıç, veri, denetim, bitiş], modul: '1101…' (1 = çubuk), n } · yazılamayan karakter varsa null
   *  Rakam dizileri C kümesiyle (iki rakam bir simge) yazılır: başta ya da sonda en az 4, ortada en az 6 rakam; tek sayıda ise bir rakam B’de kalır. */
  KBL.code128 = function (metin) {
    var t = S(metin), i = 0, n = t.length, kod = [], kume = '';
    if (!n || /[^\x20-\x7E]/.test(t)) return null;
    var rakam = function (p) { var q = p; while (q < n && t.charCodeAt(q) >= 48 && t.charCodeAt(q) <= 57) q++; return q - p; };
    while (i < n) {
      var r = rakam(i), cOl = (r >= 4 && (r >= 6 || i === 0 || i + r === n)) || (r === 2 && n === 2);
      if (kume !== 'C' && cOl) {
        if (r % 2 && kume) { kod.push(t.charCodeAt(i) - 32); i++; r--; }      // tek sayıda: ilk rakam B’de kalır (başlangıçta ise son rakam)
        var tek = r % 2;
        kod.push(kume ? 99 : 105); kume = 'C';
        for (var e = i + r - tek; i < e; i += 2) kod.push(+t.substr(i, 2));
        continue;
      }
      if (kume === 'C') { if (rakam(i) >= 2) { kod.push(+t.substr(i, 2)); i += 2; continue; } kod.push(100); kume = 'B'; }
      if (!kume) { kod.push(104); kume = 'B'; }
      kod.push(t.charCodeAt(i) - 32); i++;
    }
    var top = kod[0]; for (var j = 1; j < kod.length; j++) top += kod[j] * j;
    kod.push(top % 103); kod.push(106);
    var modul = ''; kod.forEach(function (k) { var d = C128[k]; for (var q = 0; q < d.length; q++) modul += (q % 2 ? '0' : '1').repeat(+d.charAt(q)); });
    return { kod: kod, modul: modul, n: modul.length };
  };

  /* ---------------- formun çizimi ----------------
   * Izgara Excel’deki formunkidir: B…BJ sütunlarının genişlikleri (karakter) ve 1–64. satırların yükseklikleri (punto), A4’e oranlanır.
   * Çizim bir ilkel listesidir; aynı listeden PDF (pdfModel) ve ekrandaki önizleme (svg) üretilir:
   *   ['r', x, y, w, h, dolgu, çizgi, kalınlık] · ['l', x1, y1, x2, y2, renk, kalınlık] · ['t', yazı, x, y, boy, kalın, renk, açı, genişlik]
   *   ['i', resim adı, x, y, w, h] · ['b', modüller, x, y, w, h]   (ölçüler punto, başlangıç sayfanın sol üstü) */
  var SAYFA = { W: 595.28, H: 841.89 }, KENAR = { x: 27, y: 13 }, OLCEK = 0.66;
  var KOLW = (function () { var w = [], i; for (i = 0; i < 12; i++) w.push(2.016); w.push(2.152, 3.766); for (i = 0; i < 46; i++) w.push(2.016); w.push(3.63); return w; })();
  var SATH = [30, 35.1, 35.1, 35.1, 12, 12, 9.95, 12.95, 21.95, 12.95, 21.95, 12.95, 21.95, 12.95, 21.95, 12.95, 21.95, 12.95, 21.95, 18, 12.95, 20.1, 20.1, 12.95, 15, 14.45, 18, 20.1, 30, 26.45, 15, 42.6, 20.1, 20.1, 12.95, 20.1, 20.1, 18,
    20.1, 12.95, 20.1, 20.1, 12.95, 20.1, 20.1, 9.95, 20.1, 12.95, 20.1, 20.1, 12.95, 20.1, 20.1, 18, 12, 21.95, 12, 21.95, 18, 18, 18, 54.95, 35.1, 15];
  var izgara = function (D, bas, boy) { var top = D.reduce(function (s, x) { return s + x; }, 0), k = (boy - 2 * bas) / top, o = [bas]; D.forEach(function (d) { o.push(o[o.length - 1] + d * k); }); return o; };
  var GX = izgara(KOLW, KENAR.x, SAYFA.W), GY = izgara(SATH, KENAR.y, SAYFA.H);
  var kolNo = function (h) { var n = 0; for (var i = 0; i < h.length; i++) n = n * 26 + h.charCodeAt(i) - 64; return n - 2; };   // B = 0
  var x1 = function (h) { return GX[kolNo(h)]; }, x2 = function (h) { return GX[kolNo(h) + 1]; }, y1 = function (r) { return GY[r - 1]; }, y2 = function (r) { return GY[r]; };
  var punto = function (p) { return Math.round(p * OLCEK * 100) / 100; };   // Excel’deki punto → baskıdaki punto (form %66 ölçekle basılır)
  var gen = function (s, boy, kalin) { return root.PDFR && root.PDFR.width ? root.PDFR.width(s, boy, kalin) : S(s).length * boy * 0.52; };
  var RENK = { siyah: '#000000', gri: '#4A4A4A', mavi: '#1F4E9E', kirmizi: '#C00000', kurye: '#E7ECDD', tm: '#D5E1F2', nm: '#F6DFDC', cizgi: '#000000' };
  var BASLIK = { tr1: 'T.C. SAĞLIK BAKANLIĞI', tr2: 'TÜRKÖK ULUSAL KEMİK İLİĞİ DONÖR BANKASI', en1: 'THE MINISTRY OF HEALTH OF TÜRKİYE', en2: 'TURKOK NATIONAL BONE MARROW DONOR REGISTRY', ad: 'HÜCRESEL ÜRÜN TAŞIMA BELGESİ', adEn: 'COURIER DETAILS' };

  /** B: KBL.belge sonucu · fotoAd: kuryenin fotoğrafının çizimdeki adı (çok belgeli PDF’te her kurye bir kez gömülür) → { W, H, L, resim: { ad: { w, h, veri } } } */
  KBL.cizim = function (B, K, fotoAd) {
    var a = B.alan, F = K.form || {}, L = [], R = {}, fk = fotoAd || 'F0';
    if (K.logo && K.logo.sol) R.LS = K.logo.sol; if (K.logo && K.logo.sag) R.LG = K.logo.sag; if (B.kurye && B.kurye.foto) R[fk] = B.kurye.foto;
    var kutu = function (c1, c2, r1, r2, lw) { L.push(['r', x1(c1), y1(r1), x2(c2) - x1(c1), y2(r2) - y1(r1), null, RENK.cizgi, lw || 0.7]); };
    var dolgu = function (c1, c2, r1, r2, renk) { L.push(['r', x1(c1), y1(r1), x2(c2) - x1(c1), y2(r2) - y1(r1), renk, null, 0]); };
    var alt = function (c1, c2, r, lw) { L.push(['l', x1(c1), y2(r), x2(c2), y2(r), RENK.cizgi, lw || 0.45]); };          // satırın altına yatay çizgi
    var sol = function (c, r1, r2, lw) { L.push(['l', x1(c), y1(r1), x1(c), y2(r2), RENK.cizgi, lw || 0.45]); };           // sütunun soluna dikey çizgi
    var kes = function (s, w, boy, kalin) { s = S(s); while (s.length > 1 && gen(s + '…', boy, kalin) > w) s = s.slice(0, -1).replace(/\s+$/, ''); return s + '…'; };
    // yazı satırlara bölünür; sığmazsa önce küçülür (en çok %28), sonra kısaltılır
    function satirlar(metin, w, boy, kalin, enCok) {
      var ham = S(metin).split('\n').map(bos).filter(Boolean);
      if (!ham.length) return { L: [], boy: boy };
      var bol = function (b) { var o = []; ham.forEach(function (p) { var cur = ''; p.split(' ').forEach(function (k) { var t = cur ? cur + ' ' + k : k; if (!cur || gen(t, b, kalin) <= w) cur = t; else { o.push(cur); cur = k; } }); if (cur) o.push(cur); }); return o; };
      var b = boy, Ls = bol(b), tasar = function () { return Ls.length > enCok || Ls.some(function (s) { return gen(s, b, kalin) > w; }); };
      while (tasar() && b > boy * 0.72) { b = Math.round((b - 0.15) * 100) / 100; Ls = bol(b); }
      if (Ls.length > enCok) { var art = Ls.slice(enCok - 1).join(' '); Ls = Ls.slice(0, enCok - 1).concat([art]); }
      return { L: Ls.map(function (s) { return gen(s, b, kalin) > w ? kes(s, w, b, kalin) : s; }), boy: b };
    }
    /** hücre aralığına yazı · o: { boy, kalin, renk, hiza: 'l' | 'c' | 'r', satir, dik: 'u' | 'o' | 'a', ic } */
    function yaz(metin, c1, c2, r1, r2, o) {
      o = o || {};
      var ic = o.ic == null ? 2.2 : o.ic, X1 = x1(c1), X2 = x2(c2), Y1 = y1(r1), Y2 = y2(r2 || r1), w = X2 - X1 - 2 * ic, kalin = o.kalin !== false, S2 = satirlar(metin, w, o.boy || punto(11), kalin, o.satir || 1), b = S2.boy, lh = b * 1.16, n = S2.L.length;
      if (!n) return;
      var y = o.dik === 'u' ? Y1 + 1.2 + b * 0.8 : o.dik === 'a' ? Y2 - 1.6 - (n - 1) * lh - b * 0.12 : Y1 + (Y2 - Y1 - n * lh) / 2 + b * 0.86;
      S2.L.forEach(function (s, i) { var tw = gen(s, b, kalin), x = o.hiza === 'c' ? X1 + (X2 - X1 - tw) / 2 : o.hiza === 'r' ? X2 - ic - tw : X1 + ic; L.push(['t', s, x, y + i * lh, b, kalin, o.renk || RENK.siyah, 0, tw]); });
    }
    /** tek satırda değişik biçimli parçalar: [[yazı, kalın, renk]] (Türkçe başlık kalın, İngilizcesi gri) */
    function zengin(P, c1, c2, r, o) {
      o = o || {}; P = P.filter(function (p) { return p && p[0]; });
      var ic = o.ic == null ? 2.2 : o.ic, X1 = x1(c1), X2 = x2(c2), Y1 = y1(r), Y2 = y2(o.r2 || r), w = X2 - X1 - 2 * ic, b = o.boy || punto(9), bosluk = function () { return b * 0.28; };
      var top = function () { return P.reduce(function (s, p, i) { return s + gen(p[0], b, p[1]) + (i ? bosluk() : 0); }, 0); };
      while (top() > w && b > (o.boy || punto(9)) * 0.7) b = Math.round((b - 0.1) * 100) / 100;
      var tw = top(), x = o.hiza === 'c' ? X1 + (X2 - X1 - tw) / 2 : o.hiza === 'r' ? X2 - ic - tw : X1 + ic, y = o.dik === 'a' ? Y2 - 1.6 - b * 0.12 : Y1 + (Y2 - Y1 - b * 1.16) / 2 + b * 0.86;
      P.forEach(function (p, i) { var pw = gen(p[0], b, p[1]); if (i) x += bosluk(); L.push(['t', p[0], x, y, b, !!p[1], p[2] || RENK.siyah, 0, pw]); x += pw; });
    }
    var etiket = function (tr, en, c1, c2, r, o) { zengin([[tr, true], [en, false, RENK.gri]], c1, c2, r, o); };
    var bolum = function (tr, en, r) { zengin([[tr, true], [en, false, RENK.gri]], 'B', 'BJ', r, { boy: punto(11), hiza: 'c' }); };
    function resim(ad, c1, c2, r1, r2, pay) {
      var im = R[ad]; if (!im) return false;
      var X = x1(c1) + pay, Y = y1(r1) + pay, W = x2(c2) - x1(c1) - 2 * pay, H = y2(r2) - y1(r1) - 2 * pay, k = Math.min(W / im.w, H / im.h), w = im.w * k, h = im.h * k;
      L.push(['i', ad, X + (W - w) / 2, Y + (H - h) / 2, w, h]); return true;
    }
    function barkod(metin, c1, c2, r) {
      var c = yokMu(metin) ? null : KBL.code128(bos(metin)); if (!c) return;
      var X = x1(c1) + 3, W = x2(c2) - x1(c1) - 6, sessiz = 10, m = W / (c.n + 2 * sessiz), Y = y1(r) + 0.9, H = y2(r) - y1(r) - 2.2;
      if (m > 1.15) { m = 1.15; }   // kısa numarada çubuklar gereğinden kalın olmasın; barkod sola yaslanır
      L.push(['b', c.modul, X + sessiz * m, Y, c.n * m, H]);
    }
    var V = punto(11), E = punto(9);

    // üst satır ve başlık
    yaz(F.dokNo || 'TÜRKÖK F 05', 'B', 'N', 1, 1, { boy: punto(12), dik: 'a', ic: 0 });
    zengin([['Belge Numarası', true], ['Order Number', false, RENK.gri]], 'O', 'AY', 1, { boy: punto(11), hiza: 'r', dik: 'a', ic: 5 });
    yaz(a.no, 'AZ', 'BJ', 1, 1, { boy: punto(16), dik: 'a', ic: 0 });
    kutu('B', 'BJ', 2, 6, 0.9); alt('B', 'BJ', 4);
    resim('LS', 'B', 'J', 2, 4, 3); resim('LG', 'AZ', 'BJ', 2, 4, 3);
    // başlık yazıları kitaptaki formdan (kurumun adı iki dilde, belgenin adı); kitapta form sayfası yoksa formun bilinen başlığı
    var Bs = F.baslik && F.baslik.ad ? F.baslik : { tr: [BASLIK.tr1, BASLIK.tr2], en: [BASLIK.en1, BASLIK.en2], ad: BASLIK.ad, adEn: BASLIK.adEn };
    var satir = Bs.tr.map(function (x) { return [x, true, RENK.siyah, punto(12)]; }).concat(Bs.en.map(function (x) { return [x, false, RENK.gri, punto(11)]; }), [null, [Bs.ad, true, RENK.siyah, punto(13)]], Bs.adEn ? [[Bs.adEn, false, RENK.gri, punto(11)]] : []);
    var by = y1(2), bh = y2(4) - y1(2), birim = satir.reduce(function (t, x) { return t + (x ? 1 : 0.5); }, 0), adim = Math.min(bh / (birim + 0.5), punto(12) * 1.45), xm = (x1('K') + x2('AY')) / 2, bw = x2('AY') - x1('K') - 6, yy = by + (bh - birim * adim) / 2 + adim * 0.76;
    satir.forEach(function (q) {
      if (!q) { yy += adim * 0.5; return; }
      var bb = q[3], tw = gen(q[0], bb, q[1]); if (tw > bw) { bb = Math.max(bb * 0.6, bb * bw / tw); tw = gen(q[0], bb, q[1]); }
      L.push(['t', tw > bw ? kes(q[0], bw, bb, q[1]) : q[0], xm - Math.min(tw, bw) / 2, yy, bb, q[1], q[2], 0, Math.min(tw, bw)]); yy += adim;
    });
    yaz('Doküman No', 'B', 'I', 5, 5, { boy: E, kalin: false }); yaz(':', 'J', 'J', 5, 5, { boy: E, kalin: false, ic: 0 }); yaz(F.dokNo, 'K', 'AE', 5, 5, { boy: E, kalin: false });
    yaz('Yayın Tarihi', 'B', 'I', 6, 6, { boy: E, kalin: false }); yaz(':', 'J', 'J', 6, 6, { boy: E, kalin: false, ic: 0 }); yaz(F.yayin, 'K', 'AE', 6, 6, { boy: E, kalin: false });
    yaz('Revizyon No', 'AF', 'AN', 5, 5, { boy: E, kalin: false }); yaz(':', 'AO', 'AO', 5, 5, { boy: E, kalin: false, ic: 0 }); yaz(F.revNo, 'AP', 'AY', 5, 5, { boy: E, kalin: false });
    yaz('Revizyon Tarihi', 'AF', 'AN', 6, 6, { boy: E, kalin: false }); yaz(':', 'AO', 'AO', 6, 6, { boy: E, kalin: false, ic: 0 }); yaz(F.revT, 'AP', 'AY', 6, 6, { boy: E, kalin: false });
    sol('AF', 5, 6); sol('AZ', 5, 6); yaz('Sayfa : 1 / 1', 'AZ', 'BJ', 5, 6, { boy: E, kalin: false, hiza: 'c' });

    // ürün (solda), kurye (ortada), fotoğraf (sağda)
    dolgu('AD', 'AG', 8, 17, RENK.kurye);
    kutu('B', 'BJ', 8, 19, 0.9);
    [9, 11, 13, 15, 17].forEach(function (r) { alt('B', 'AC', r); alt('AH', r === 17 ? 'BJ' : 'AY', r); });
    alt('AD', 'AG', 17); sol('AD', 8, 19); sol('AH', 8, 19); sol('AZ', 8, 17); sol('P', 16, 17);
    etiket('Hücresel Ürün', 'Product :', 'B', 'AC', 8); yaz(a.urun, 'B', 'AC', 9, 9, { boy: V });
    etiket('Taşıma Koşulu', 'Conditions of Transport :', 'B', 'AC', 10); yaz(a.kosul, 'B', 'AC', 11, 11, { boy: V });
    etiket('TÜRKÖK Donör Numarası', 'Donor ID (assigned by TURKOK) :', 'B', 'AC', 12); barkod(a.donor, 'B', 'O', 13); yaz(a.donor, 'P', 'AC', 13, 13, { boy: V });
    etiket('TÜRKÖK Hasta Numarası', 'Patient ID (assigned by TURKOK) :', 'B', 'AC', 14); barkod(a.hasta, 'B', 'O', 15); yaz(a.hasta, 'P', 'AC', 15, 15, { boy: V });
    etiket('Toplama Tarihi', 'Pick up Date :', 'B', 'O', 16); etiket('Saat', 'Time :', 'P', 'AC', 16); yaz(a.tarih, 'B', 'O', 17, 17, { boy: V }); yaz(a.saat, 'P', 'AC', 17, 17, { boy: V });
    etiket('Taşıma Çantası', 'Box Type :', 'B', 'AC', 18); yaz(a.canta, 'B', 'AC', 19, 19, { boy: V });
    // dikey başlık (aşağıdan yukarı): iki satır
    var dx = (x1('AD') + x2('AG')) / 2, dy = (y1(8) + y2(17)) / 2, db = punto(11), w1 = gen('KURYE Detayları', db, true), w2 = gen('Courier Details', db, false);
    L.push(['t', 'KURYE Detayları', dx - db * 0.25, dy + w1 / 2, db, true, RENK.siyah, 90, w1]); L.push(['t', 'Courier Details', dx + db * 0.95, dy + w2 / 2, db, false, RENK.gri, 90, w2]);
    etiket('Adı', 'First Name :', 'AH', 'AY', 8); yaz(a.kAd, 'AH', 'AY', 9, 9, { boy: V });
    etiket('Soyadı', 'Surname :', 'AH', 'AY', 10); yaz(a.kSoyad, 'AH', 'AY', 11, 11, { boy: V });
    etiket('Telefon (GSM)', 'Cellphone :', 'AH', 'AY', 12); yaz(a.kGsm, 'AH', 'AY', 13, 13, { boy: V });
    etiket('Kimlik Numarası', 'National ID :', 'AH', 'AY', 14); yaz(a.kTc, 'AH', 'AT', 15, 15, { boy: V }); yaz(a.kUyruk, 'AU', 'AY', 15, 15, { boy: V });
    etiket('Lisan', 'Language :', 'AH', 'AY', 16); yaz(a.kLisan, 'AH', 'AY', 17, 17, { boy: V });
    etiket('Araç Şoförü', 'Driver :', 'AH', 'BJ', 18); yaz(a.sofor, 'AH', 'BJ', 19, 19, { boy: V });
    resim(fk, 'AZ', 'BJ', 8, 17, 2.5);

    // sefer tablosu: her ayak üç satırdır (başlıklar, kalkış, varış)
    function ayak(on, no, r, kisa) {
      yaz(String(no), 'B', 'B', r, r + 2, { boy: punto(10), hiza: 'c', ic: 0 });
      zengin([['Havayolu', true], ['Airline', false, RENK.gri], ['/', false], ['Uçuş', true], ['Flight', false, RENK.gri]], 'C', 'O', r, { boy: E });
      zengin([['Kalkış', true], ['Departure', false, RENK.gri], ['/', false], ['Varış', true], ['Arrival', false, RENK.gri]], 'P', 'AE', r, { boy: E, hiza: 'c' });
      zengin([['Nereden', true], ['Origin', false, RENK.gri], ['/', false], ['Nereye', true], ['Destination', false, RENK.gri]], 'AF', 'AY', r, { boy: E });
      zengin([['Saat', true], ['Time :', false, RENK.gri]], 'AZ', 'BJ', r, { boy: E });
      var b = kisa ? punto(10) : V;
      [['f', 'k', 'C', 'O'], ['kt', 'vt', 'P', 'AE'], ['n', 'y', 'AF', 'AY'], ['ks', 'vs', 'AZ', 'BJ']].forEach(function (q) { yaz(a[on + q[0]], q[2], q[3], r + 1, r + 1, { boy: b }); yaz(a[on + q[1]], q[2], q[3], r + 2, r + 2, { boy: b }); });
    }
    function tablo(r1, r2) { kutu('B', 'BJ', r1, r2, 0.9); ['C', 'P', 'AF', 'AZ'].forEach(function (c) { sol(c, r1, r2); }); alt('B', 'BJ', r1 + 2); }
    bolum('TOPLAMA MERKEZİNE ULAŞIM', 'Route to CC Destination', 20);
    tablo(21, 26); ayak('u1', 1, 21); ayak('u2', 2, 24, true);

    // güzergâh: toplama merkezi ve nakil merkezi
    bolum('GÜZERGAH', 'Itinerary', 27);
    dolgu('B', 'AE', 28, 28, RENK.tm); dolgu('AF', 'BJ', 28, 28, RENK.nm); kutu('B', 'BJ', 28, 37, 0.9); alt('B', 'BJ', 28); sol('AF', 28, 37);
    zengin([['Hücresel Ürün Toplama Merkezi', true], ['Collection Center', false, RENK.gri]], 'B', 'AE', 28, { boy: punto(11), hiza: 'c' });
    zengin([['Hematopoetik Kök Hücre Nakil Merkezi', true], ['Transplant Center', false, RENK.gri]], 'AF', 'BJ', 28, { boy: punto(11), hiza: 'c' });
    [['tm', 'B', 'AE'], ['nm', 'AF', 'BJ']].forEach(function (m) {
      yaz(a[m[0] + 'Ad'], m[1], m[2], 29, 30, { boy: V, satir: 3 });
      etiket('Adres', 'Address :', m[1], m[2], 31); yaz(a[m[0] + 'Adres'], m[1], m[2], 32, 32, { boy: V, satir: 3 }); yaz(a[m[0] + 'Ilce'], m[1], m[2], 33, 33, { boy: V }); yaz(a[m[0] + 'Il'], m[1], m[2], 34, 34, { boy: V });
      etiket('İletişim', 'Contact us :', m[1], m[2], 35); yaz(a[m[0] + 'Kisi'], m[1], m[2], 36, 36, { boy: V }); yaz(a[m[0] + 'Tel'], m[1], m[2], 37, 37, { boy: V });
    });

    // taşıma: ana seçenek ve yedek seçenek (devir teslimde yedeğin yerinde not)
    bolum('TAŞIMA', 'Transport', 38);
    function secenek(r, isaret, tr, en, tarih, on) {
      kutu('B', 'BJ', r, r, 0.9); yaz(isaret, 'B', 'D', r, r, { boy: punto(10), hiza: 'c' }); zengin([[tr, true], [en, false, RENK.gri]], 'E', 'T', r, { boy: punto(11) }); yaz(tarih, 'U', 'BJ', r, r, { boy: punto(14) });
      tablo(r + 1, r + 6); ayak(on + '1', 1, r + 1); ayak(on + '2', 2, r + 4);
    }
    secenek(39, 'X', 'ANA SEÇENEK', 'Main Option', a.anaT, 'a');
    if (B.devir) {
      kutu('B', 'BJ', 47, 53, 0.9); alt('B', 'BJ', 47);
      zengin([['DEVİR TESLİM', true], ['Handover', false, RENK.gri]], 'B', 'BJ', 47, { boy: punto(11), ic: 6 });
      yaz(a.devir, 'B', 'BJ', 48, 53, { boy: V, kalin: false, satir: 7, ic: 6 });
    } else secenek(47, 'O', 'YEDEK SEÇENEK', 'Backup Option', a.yedT, 'y');

    // konaklama
    bolum('Konaklama', 'Accommodation', 54);
    kutu('B', 'BJ', 55, 58, 0.9); alt('B', 'BJ', 56); sol('AF', 55, 56); sol('AV', 55, 58);
    etiket('Otel', 'Hotel near CC :', 'B', 'AE', 55, { boy: punto(8) }); etiket('Otel Telefon', 'Hotel Phone :', 'AF', 'AU', 55, { boy: punto(8) }); etiket('Giriş', 'Check In Date', 'AV', 'BJ', 55, { boy: punto(8) });
    yaz(a.otel, 'B', 'AE', 56, 56, { boy: V }); yaz(a.otelTel, 'AF', 'AU', 56, 56, { boy: V }); yaz(a.giris, 'AV', 'BJ', 56, 56, { boy: V });
    etiket('Adres', 'Address :', 'B', 'AU', 57, { boy: punto(8) }); etiket('Çıkış', 'Check Out Date', 'AV', 'BJ', 57, { boy: punto(8) });
    yaz(a.otelAdres, 'B', 'AU', 58, 58, { boy: V }); yaz(a.cikis, 'AV', 'BJ', 58, 58, { boy: V });

    // acil durum iletişim, dipnotlar, alt bilgi (hepsi kitaptaki formdan)
    bolum('ACİL DURUM İLETİŞİM', 'Emergency Contact', 59);
    var acil = (F.acil || []).slice(0, 2);
    if (acil.length) { kutu('B', 'BJ', 60, 59 + acil.length, 0.9); if (acil.length > 1) alt('B', 'BJ', 60); }
    acil.forEach(function (e, i) {
      var r = 60 + i;
      yaz(e.ad, 'B', 'O', r, r, { boy: V }); yaz(e.tel, 'P', 'Y', r, r, { boy: V }); yaz('*', 'Z', 'AA', r, r, { boy: V });
      if (e.eposta) { zengin([['E-Posta', true], ['E-Mail', false, RENK.gri]], 'AL', 'AU', r, { boy: V }); yaz(e.eposta, 'AV', 'BJ', r, r, { boy: V, kalin: false, renk: RENK.mavi }); }
    });
    var nb = punto(10), ny = y1(62) + 2.5 + nb * 0.8, kalan = Math.max(1, Math.floor((y2(62) - y1(62) - 3) / (nb * 1.14)));
    (F.notlar || []).forEach(function (n) {
      if (kalan <= 0) return;
      var S3 = satirlar('* ' + n, x2('BJ') - x1('B') - 14, nb, false, Math.min(2, kalan));
      S3.L.forEach(function (s, i) { L.push(['t', s, x1('B') + (i ? 12.5 : 8), ny, S3.boy, false, RENK.siyah, 0, gen(s, S3.boy, false)]); ny += nb * 1.14; kalan--; });
    });
    if (F.altBaslik || F.altAdres) {
      kutu('B', 'BJ', 63, 63, 0.9);
      var ab = punto(8.5), ay = (y1(63) + y2(63)) / 2;
      [[F.altBaslik, true, ay - 1.2], [F.altAdres, false, ay + ab * 1.25]].forEach(function (q) { if (!q[0]) return; var s = satirlar(q[0], x2('BJ') - x1('B') - 10, ab, q[1], 1), t = s.L[0], tw = gen(t, s.boy, q[1]); L.push(['t', t, (x1('B') + x2('BJ') - tw) / 2, q[2], s.boy, q[1], RENK.siyah, 0, tw]); });
    }
    if (F.sonSatir) { var ps = F.sonSatir.split(/\s{2,}/); zengin(ps.length > 1 ? [[ps[0], true, RENK.kirmizi], [ps.slice(1).join(' '), true, RENK.mavi]] : [[F.sonSatir, true, RENK.kirmizi]], 'B', 'BJ', 64, { boy: punto(8.5), hiza: 'c' }); }
    return { W: SAYFA.W, H: SAYFA.H, L: L, resim: R };
  };

  /* ---------------- PDF ve önizleme ---------------- */
  function pdfCiz(doc, C) {
    C.L.forEach(function (p) {
      if (p[0] === 'r') { if (p[5] || p[6]) doc.rect(p[1], p[2], p[3], p[4], p[5], p[6], p[7]); }
      else if (p[0] === 'l') doc.line(p[1], p[2], p[3], p[4], p[5], p[6]);
      else if (p[0] === 't') doc.text(p[1], p[2], p[3], p[4], p[5], p[6], p[7]);
      else if (p[0] === 'i') doc.image(p[1], p[2], p[3], p[4], p[5]);
      else if (p[0] === 'b') barkodCubuk(p).forEach(function (q) { doc.rect(q[0], p[3], q[1], p[5], '#000000'); });
    });
  }
  // barkodun çubukları: [[x, genişlik]] (yan yana modüller tek dikdörtgen)
  function barkodCubuk(p) {
    var m = p[1], w = p[4] / m.length, o = [];
    for (var i = 0; i < m.length; i++) { if (m.charAt(i) !== '1') continue; var j = i; while (j < m.length && m.charAt(j) === '1') j++; o.push([p[2] + i * w, (j - i) * w]); i = j; }
    return o;
  }
  var dosyaAd = function (s) { return DT.normKey(S(s)).replace(/[^A-Z0-9\-]+/g, '_').replace(/^_+|_+$/g, ''); };
  /** belgeler (KBL.belge sonuçları) → PDFR.build modeli: her belge bir A4 sayfa; logolar ve her kuryenin fotoğrafı bir kez gömülür */
  KBL.pdfModel = function (K, Ls) {
    var resimler = {}, kk = new Map(), blocks = [];
    Ls.forEach(function (B) {
      var fk = 'F0';
      if (B.kurye && B.kurye.foto) { fk = kk.get(B.kurye); if (!fk) { fk = 'F' + kk.size; kk.set(B.kurye, fk); } }
      var C = KBL.cizim(B, K, fk);
      Object.keys(C.resim).forEach(function (k) { resimler[k] = C.resim[k]; });
      blocks.push({ type: 'ciz', ciz: function (doc) { pdfCiz(doc, C); } });
    });
    var tek = Ls.length === 1 ? Ls[0] : null, gunler = Ls.map(function (B) { return B.gun; }).filter(function (g) { return g != null; }).sort(function (x, y) { return x - y; });
    var donem = tek ? (tek.gun != null ? DT.fmt(tek.gun) : '') : gunler.length ? DT.fmt(gunler[0]) + (gunler[gunler.length - 1] !== gunler[0] ? ' – ' + DT.fmt(gunler[gunler.length - 1]) : '') : '';
    return { title: tek ? KBL.AD + ' · ' + KBL.belgeAd(tek) : 'Kurye Belgeleri', period: donem, ozet: tek ? [KBL.bicim(tek), (tek.alan.kAd + ' ' + tek.alan.kSoyad).trim()].filter(Boolean).join(' · ') : Ls.length + ' belge',
      dosya: tek ? 'Kurye_Belgesi_' + dosyaAd(KBL.belgeAd(tek)) + (tek.alan.kSoyad ? '_' + dosyaAd(tek.alan.kSoyad) : '') : 'Kurye_Belgeleri' + (gunler.length ? '_' + DT.iso(gunler[0]) : ''),
      belge: true, altBilgi: false, gizlilik: false, blocks: blocks, resimler: resimler, info: [], notlar: [] };
  };
  KBL.pdf = function (K, Ls) { var m = KBL.pdfModel(K, Ls); return root.PDFR.build(m).then(function (bytes) { return { m: m, bytes: bytes, ad: m.dosya + '.pdf' }; }); };
  var b64 = function (u8) { var s = '', CH = 0x8000; for (var i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH)); return btoa(s); };
  /** çizim → SVG (ekrandaki önizleme). Yazıların genişliği PDF’tekiyle aynı tutulur (textLength), böylece kutulara sığış aynıdır. */
  KBL.svg = function (C, baslik) {
    var e = function (s) { return S(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }, n = function (v) { return Math.round(v * 100) / 100; }, veri = {};
    var o = '<svg xmlns="http://www.w3.org/2000/svg" class="kbsvg" viewBox="0 0 ' + C.W + ' ' + C.H + '" role="img" aria-label="' + e(baslik || KBL.UZUN) + '"><rect width="' + C.W + '" height="' + C.H + '" fill="#ffffff"/>';
    C.L.forEach(function (p) {
      if (p[0] === 'r') o += '<rect x="' + n(p[1]) + '" y="' + n(p[2]) + '" width="' + n(p[3]) + '" height="' + n(p[4]) + '" fill="' + (p[5] || 'none') + '"' + (p[6] ? ' stroke="' + p[6] + '" stroke-width="' + p[7] + '"' : '') + '/>';
      else if (p[0] === 'l') o += '<line x1="' + n(p[1]) + '" y1="' + n(p[2]) + '" x2="' + n(p[3]) + '" y2="' + n(p[4]) + '" stroke="' + p[5] + '" stroke-width="' + p[6] + '"/>';
      else if (p[0] === 't') o += '<text x="' + n(p[2]) + '" y="' + n(p[3]) + '" font-size="' + n(p[4]) + '"' + (p[5] ? ' font-weight="700"' : '') + ' fill="' + p[6] + '"' + (p[8] > 0.5 ? ' textLength="' + n(p[8]) + '" lengthAdjust="spacingAndGlyphs"' : '') +
        (p[7] === 90 ? ' transform="rotate(-90 ' + n(p[2]) + ' ' + n(p[3]) + ')"' : '') + '>' + e(p[1]) + '</text>';
      else if (p[0] === 'i' && C.resim[p[1]]) { if (!veri[p[1]]) veri[p[1]] = 'data:image/jpeg;base64,' + b64(C.resim[p[1]].veri); o += '<image x="' + n(p[2]) + '" y="' + n(p[3]) + '" width="' + n(p[4]) + '" height="' + n(p[5]) + '" preserveAspectRatio="none" href="' + veri[p[1]] + '"/>'; }
      else if (p[0] === 'b') o += '<path fill="#000000" d="' + barkodCubuk(p).map(function (q) { return 'M' + n(q[0]) + ' ' + n(p[3]) + 'h' + n(q[1]) + 'v' + n(p[5]) + 'h-' + n(q[1]) + 'z'; }).join('') + '"/>';
    });
    return o + '</svg>';
  };

  root.KBL = KBL;
  if (typeof module !== 'undefined' && module.exports) module.exports = KBL;
})(typeof window !== 'undefined' ? window : globalThis);
