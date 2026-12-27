/* Donör Takip – Eşleşme kaydında kişi bilgileri (1.0.115).
 * Bağışçı: T.C. Kimlik No, doğum tarihi, cep telefonu, il / ilçe / adres, boy, kilo. İlişkili kişi: ad soyad, yakınlık derecesi, cep telefonu, adres.
 * Kayıtta r.kb nesnesinde durur (düz alanlar: KB.ALANLAR); hiçbiri girilmemişse r.kb yoktur.
 *
 * Kişisel veri kuralı: r.kb cihazda ve kullanıcının kendi yedeğinde durur. Bölge bildirimine, merkez veritabanına (BK.bildirim siler), Power BI’a,
 * Türkiye paketine ve raporlara yazılmaz. Değişiklik Kaydı’na T.C. Kimlik No yalnız son 4 hanesiyle geçer (KB.duz). Excel’e yalnız
 * kullanıcı aktarırken “Kişi Bilgileri”ni işaretlerse ayrı sayfa olarak yazılır. Yalnız doğum yılı yaş hesabına girer (Donör Profili, Power BI). */
(function (root) {
  'use strict';
  var DT = root.DT, KB = {};
  var S = function (v) { return v == null ? '' : String(v); };
  var h = function (s) { return S(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var isNum = function (v) { return typeof v === 'number' && isFinite(v); };
  var tek = function (v) { return S(v).replace(/\s+/g, ' ').trim(); };

  KB.ALANLAR = [['tc', 'T.C. Kimlik No'], ['dogT', 'Doğum Tarihi'], ['tel', 'Cep Telefonu'], ['il', 'İl'], ['ilce', 'İlçe'], ['adres', 'Adres'], ['boy', 'Boy (cm)'], ['kilo', 'Kilo (kg)'],
    ['yAd', 'İlişkili Kişi Ad Soyad'], ['yDer', 'İlişkili Kişi Yakınlık Derecesi'], ['yTel', 'İlişkili Kişi Cep Telefonu'], ['yIl', 'İlişkili Kişi İl'], ['yIlce', 'İlişkili Kişi İlçe'],
    ['yAdres', 'İlişkili Kişi Adres']];
  var SAYI = { dogT: 1, boy: 1, kilo: 1 };
  KB.YAKIN = ['Eşi', 'Annesi', 'Babası', 'Kardeşi', 'Çocuğu', 'Nişanlısı', 'Dedesi / Büyükannesi', 'Amcası / Dayısı', 'Halası / Teyzesi', 'Kuzeni', 'Yeğeni', 'Diğer akrabası', 'Arkadaşı', 'Vasisi', 'Diğer'];

  KB.dolu = function (k) { return !!k && KB.ALANLAR.some(function (a) { return SAYI[a[0]] ? isNum(k[a[0]]) : tek(k[a[0]]) !== ''; }); };

  /* ---------------- değerler ---------------- */
  // T.C. Kimlik No: 11 rakam, ilki 0 değil; 10. ve 11. rakam öncekilerden hesaplanır. Dönüş: sorun metni ('' = geçerli ya da boş)
  KB.tcSorun = function (v) {
    var t = S(v).replace(/\s+/g, '');
    if (!t) return '';
    if (/\D/.test(t)) return 'T.C. Kimlik No yalnız rakamdan oluşur';
    if (t.length !== 11) return 'T.C. Kimlik No 11 rakam olmalı (' + t.length + ' yazıldı)';
    var d = t.split('').map(Number), tek_ = d[0] + d[2] + d[4] + d[6] + d[8], cift = d[1] + d[3] + d[5] + d[7];
    var on = ((tek_ * 7 - cift) % 10 + 10) % 10, onbir = (tek_ + cift + on) % 10;
    return d[0] === 0 || d[9] !== on || d[10] !== onbir ? 'T.C. Kimlik No hatalı: rakamları kontrol edin' : '';
  };
  KB.tcMaske = function (v) { var t = S(v).replace(/\s+/g, ''); return t ? '•••••••' + t.slice(-4) : ''; };
  // cep telefonu 05xx xxx xx xx biçiminde yazılır; yurt dışı numarası (+ ile) ve cep olmayan numara yazıldığı gibi kalır
  KB.telYaz = function (v) {
    var t = tek(v), r = t.replace(/\D/g, ''), m = r.replace(/^(00)?90(?=5\d{9}$)/, '').replace(/^0(?=5\d{9}$)/, '');
    return /^5\d{9}$/.test(m) ? '0' + m.slice(0, 3) + ' ' + m.slice(3, 6) + ' ' + m.slice(6, 8) + ' ' + m.slice(8) : t;
  };
  KB.telSorun = function (v, ad) {
    var t = tek(v), r = t.replace(/\D/g, '');
    if (!t) return '';
    if (/[^\d\s()+\-./]/.test(t)) return ad + ' yalnız rakamla yazılır';
    if (/^(00|\+)/.test(t) && !/^(00|\+)\s*90/.test(t)) return r.length < 8 || r.length > 17 ? ad + ' eksik ya da fazla rakamlı' : '';
    return /^0?5\d{9}$/.test(r.replace(/^(00)?90(?=5)/, '')) ? '' : ad + ' 05 ile başlayan 11 rakam olmalı';
  };
  var ondalik = function (v) { var t = S(v).replace(/\s*(cm|kg|m)\s*$/i, '').replace(',', '.').trim(); return t === '' ? null : /^\d+(\.\d+)?$/.test(t) ? +t : NaN; };
  KB.boyOku = function (v) { var n = isNum(v) ? v : ondalik(v); return n == null ? null : Math.round(n > 0 && n < 3 ? n * 100 : n); };   // 1,78 → 178
  KB.kiloOku = function (v) { var n = isNum(v) ? v : ondalik(v); return n == null ? null : Math.round(n * 10) / 10; };
  KB.yas = function (dogT, bugun) {
    if (!isNum(dogT) || !isNum(bugun) || dogT > bugun) return null;
    var a = DT.parts(dogT), b = DT.parts(bugun);
    return b.y - a.y - (b.m < a.m || (b.m === a.m && b.d < a.d) ? 1 : 0);
  };
  KB.vki = function (boy, kilo) { return boy >= 100 && kilo >= 20 ? Math.round(kilo / Math.pow(boy / 100, 2) * 10) / 10 : null; };
  // kaydetmeden önceki denetim: ilk sorun [alan, metin] ya da null
  KB.denetle = function (k, bugun) {
    var s;
    if ((s = KB.tcSorun(k.tc))) return ['tc', s];
    if (k.dogT != null && (k.dogT > bugun || DT.year(k.dogT) < 1920)) return ['dogT', 'Doğum tarihini kontrol edin'];
    if ((s = KB.telSorun(k.tel, 'Bağışçının cep telefonu'))) return ['tel', s];
    if (k.boy != null && !(k.boy >= 100 && k.boy <= 250)) return ['boy', 'Boyu santimetre olarak yazın (ör. 175)'];
    if (k.kilo != null && !(k.kilo >= 20 && k.kilo <= 300)) return ['kilo', 'Kiloyu kontrol edin (ör. 72,5)'];
    if ((s = KB.telSorun(k.yTel, 'İlişkili kişinin cep telefonu'))) return ['yTel', s];
    return null;
  };

  /* ---------------- form (Eşleşme kaydı: scrEsForm) ---------------- */
  var ilSec = function (ad, etiket, v) {
    var L = root.IL ? root.IL.iller() : [], sec = root.IL ? root.IL.ilAd(v) || tek(v) : tek(v);
    return '<div class="field"><label for="kb_' + ad + '">' + etiket + '</label><select class="inp" id="kb_' + ad + '" name="kb_' + ad + '"><option value="">— il seçin —</option>' +
      L.map(function (x) { return '<option' + (x === sec ? ' selected' : '') + '>' + h(x) + '</option>'; }).join('') + (sec && L.indexOf(sec) < 0 ? '<option selected>' + h(sec) + '</option>' : '') + '</select></div>';
  };
  KB.ilceSecenek = function (il, v) {
    var L = root.IL ? root.IL.ilceler(il) : [], sec = tek(v), F = DT.fold(sec), bul = L.filter(function (x) { return DT.fold(x) === F; })[0];
    if (!tek(il)) return '<option value="">— önce il —</option>';
    return '<option value="">— ilçe seçin —</option>' + L.map(function (x) { return '<option' + (x === bul ? ' selected' : '') + '>' + h(x) + '</option>'; }).join('') + (sec && !bul ? '<option selected>' + h(sec) + '</option>' : '');
  };
  var ilceSec = function (ad, etiket, il, v) {
    return '<div class="field"><label for="kb_' + ad + '">' + etiket + '</label><select class="inp" id="kb_' + ad + '" name="kb_' + ad + '"' + (tek(il) ? '' : ' disabled') + '>' + KB.ilceSecenek(il, v) + '</select></div>';
  };
  var kutu = function (ad, etiket, v, ek, ipucu) {
    return '<div class="field"><label for="kb_' + ad + '">' + etiket + '</label><input class="inp" id="kb_' + ad + '" name="kb_' + ad + '" value="' + h(v) + '" autocomplete="off"' + (ek || '') + '>' +
      (ipucu ? '<div class="hint" id="kb_' + ad + 'I" aria-live="polite"></div>' : '') + '</div>';
  };
  var adresAlan = function (ad, v) {
    return '<div class="field"><label for="kb_' + ad + '">Adres</label><textarea class="inp" id="kb_' + ad + '" name="kb_' + ad + '" rows="2" placeholder="Mahalle, cadde / sokak, bina ve daire no">' + h(v) + '</textarea></div>';
  };
  var virgul = function (n) { return n == null ? '' : S(n).replace('.', ','); };
  /** r: eşleşme kaydı · o: { kapali: Koordinasyon görünümü (bilgiler bölgede kalır) } */
  KB.formHtml = function (r, o) {
    if (o && o.kapali) return '<div class="formsec">Kişi bilgileri</div><div class="note" style="margin:0 0 12px">T.C. kimlik no, telefon, adres ve ilişkili kişi bilgileri bölgenin kendi cihazında kalır; bildirimle gelmez.</div>';
    var k = r.kb || {}, trD = !isNum(k.dogT) && r.tr && isNum(r.tr.dogT) ? r.tr.dogT : null, dog = isNum(k.dogT) ? k.dogT : trD;
    return '<div class="formsec">Kişi bilgileri</div><div class="esbag" id="kbOnce" hidden></div>' +
      '<div class="grid2">' + kutu('tc', 'T.C. Kimlik No', k.tc, ' inputmode="numeric" maxlength="14" placeholder="11 rakam"', true) +
      '<div class="field"><label for="kb_dogT">Doğum tarihi</label><input class="inp" type="date" id="kb_dogT" name="kb_dogT" value="' + (dog != null ? DT.iso(dog) : '') + '"><div class="hint" id="kb_dogTI" aria-live="polite"></div></div></div>' +
      '<div class="esbag uyari" id="kbTcUy" hidden></div>' +
      kutu('tel', 'Cep telefonu', k.tel, ' type="tel" inputmode="tel" placeholder="05xx xxx xx xx"') +
      '<div class="grid2">' + ilSec('il', 'İl', k.il) + ilceSec('ilce', 'İlçe', k.il, k.ilce) + '</div>' + adresAlan('adres', k.adres) +
      '<div class="grid2">' + kutu('boy', 'Boy (cm)', virgul(k.boy), ' inputmode="decimal" placeholder="ör. 175"') + kutu('kilo', 'Kilo (kg)', virgul(k.kilo), ' inputmode="decimal" placeholder="ör. 72,5"') + '</div>' +
      '<div class="hint" id="kbVki" style="margin:-8px 2px 12px" aria-live="polite" hidden></div>' +
      '<div class="formsec">İlişkili kişi</div>' +
      kutu('yAd', 'Ad soyad', k.yAd) +
      '<div class="grid2"><div class="field"><label for="kb_yDer">Yakınlık derecesi</label><select class="inp" id="kb_yDer" name="kb_yDer"><option value="">— seçin —</option>' +
      KB.YAKIN.map(function (x) { return '<option' + (x === tek(k.yDer) ? ' selected' : '') + '>' + h(x) + '</option>'; }).join('') + (tek(k.yDer) && KB.YAKIN.indexOf(tek(k.yDer)) < 0 ? '<option selected>' + h(tek(k.yDer)) + '</option>' : '') + '</select></div>' +
      kutu('yTel', 'Cep telefonu', k.yTel, ' type="tel" inputmode="tel" placeholder="05xx xxx xx xx"') + '</div>' +
      '<button type="button" class="chip" id="kbAdresAl" style="margin:0 0 12px">Bağışçının adresiyle aynı</button>' +
      '<div class="grid2">' + ilSec('yIl', 'İl', k.yIl) + ilceSec('yIlce', 'İlçe', k.yIl, k.yIlce) + '</div>' + adresAlan('yAdres', k.yAdres) +
      '<div class="hint" style="margin:-4px 2px 4px">Kişi bilgileri bu cihazda ve aldığınız yedekte durur; Koordinasyon’a, veritabanına ve Power BI’a gönderilmez.</div>';
  };
  /** formdaki değerler → kb nesnesi (boşlar yazılmaz); form kapalıysa null */
  KB.oku = function (f) {
    if (!f.kb_tc) return null;
    var k = {}, y = function (a, v) { if (v != null && v !== '') k[a] = v; };
    y('tc', f.kb_tc.value.replace(/\s+/g, '')); y('dogT', DT.fromIso(f.kb_dogT.value)); y('tel', KB.telYaz(f.kb_tel.value));
    y('il', f.kb_il.value); y('ilce', f.kb_ilce.value); y('adres', f.kb_adres.value.trim());
    y('boy', KB.boyOku(f.kb_boy.value)); y('kilo', KB.kiloOku(f.kb_kilo.value));
    y('yAd', tek(f.kb_yAd.value)); y('yDer', f.kb_yDer.value); y('yTel', KB.telYaz(f.kb_yTel.value));
    y('yIl', f.kb_yIl.value); y('yIlce', f.kb_yIlce.value); y('yAdres', f.kb_yAdres.value.trim());
    return k;
  };
  var yaz = function (f, k) {
    KB.ALANLAR.forEach(function (a) {
      var v = k[a[0]], el = f['kb_' + a[0]];
      if (a[0] === 'ilce' || a[0] === 'yIlce') { var il = k[a[0] === 'ilce' ? 'il' : 'yIl'] || ''; el.innerHTML = KB.ilceSecenek(il, v); el.disabled = !il; return; }
      el.value = a[0] === 'dogT' ? (isNum(v) ? DT.iso(v) : '') : SAYI[a[0]] ? virgul(v) : S(v);
      if (a[0] === 'yDer' && v && el.value !== v) { el.add(new Option(v, v, true, true)); }
    });
  };
  /** form davranışı · o: { bugun, id: kayıt, kayitlar: () => eşleşme kayıtları, donorAnahtar: (r) => bağışçı anahtarı } */
  KB.bagla = function (f, o) {
    if (!f.kb_tc) return { guncelle: function () {} };
    var $ = function (id) { return f.querySelector('#' + id); };
    var ipucu = function (id, metin, sorun) { var e = $(id); e.textContent = metin; e.style.color = sorun ? 'var(--red)' : ''; };
    var tcBak = function (bitti) {
      var t = f.kb_tc.value.replace(/\s+/g, ''), s = KB.tcSorun(t), uy = $('kbTcUy');
      if (!t) ipucu('kb_tcI', ''); else if (!s) ipucu('kb_tcI', 'Geçerli'); else if (t.length < 11 && !bitti && !/\D/.test(t)) ipucu('kb_tcI', t.length + ' / 11 rakam'); else ipucu('kb_tcI', s, true);
      var bu = o.donorAnahtar({ unit: f.unit.value, ad: f.ad.value }), baska = !s && t ? o.kayitlar().filter(function (q) { return q.id !== o.id && q.kb && q.kb.tc === t && o.donorAnahtar(q) !== bu; })[0] : null;
      uy.hidden = !baska;
      uy.innerHTML = baska ? '<div class="esbu">Bu T.C. Kimlik No başka bir bağışçıda kayıtlı: <b>' + h(tek(baska.ad) || '(adsız)') + '</b> · ' + h(tek(baska.unit) || 'Unit No yok') + '. Numarayı kontrol edin.</div>' : '';
    };
    var yasBak = function () { var y = KB.yas(DT.fromIso(f.kb_dogT.value), o.bugun); ipucu('kb_dogTI', y == null ? '' : y + ' yaşında' + (y < 18 ? ': tarihi kontrol edin' : ''), y != null && y < 18); };
    var vkiBak = function () { var v = KB.vki(KB.boyOku(f.kb_boy.value), KB.kiloOku(f.kb_kilo.value)), e = $('kbVki'); e.hidden = v == null; e.textContent = v == null ? '' : 'Vücut kitle indeksi: ' + virgul(v); };
    // bağışçının önceki eşleşmesinde kişi bilgisi varsa ve bu formda hiç girilmemişse getirilebilir
    var onceki = null, onceBak = function () {
      var bu = o.donorAnahtar({ unit: f.unit.value }), L = bu ? o.kayitlar().filter(function (q) { return q.id !== o.id && KB.dolu(q.kb) && o.donorAnahtar(q) === bu; }) : [];
      onceki = L.sort(function (a, b) { return (b.talep || 0) - (a.talep || 0); })[0] || null;
      var goster = !!onceki && !KB.dolu(KB.oku(f)), e = $('kbOnce');
      if (goster) e.innerHTML = '<div class="l3">Bu bağışçının kişi bilgileri önceki eşleşmesinde kayıtlı' + (onceki.talep != null ? ' (talep ' + h(DT.fmt(onceki.talep)) + ')' : '') + '.</div><div class="esbk"><button type="button" class="chip" id="kbGetir">Bilgileri getir</button></div>';
      e.hidden = !goster;
    };
    var hepsi = function () { tcBak(true); yasBak(); vkiBak(); onceBak(); };
    f.kb_tc.addEventListener('input', function () { tcBak(false); }); f.kb_tc.addEventListener('change', function () { tcBak(true); onceBak(); });
    f.kb_dogT.addEventListener('change', yasBak);
    f.kb_boy.addEventListener('input', vkiBak); f.kb_kilo.addEventListener('input', vkiBak);
    [['boy', KB.boyOku], ['kilo', KB.kiloOku]].forEach(function (z) { f['kb_' + z[0]].addEventListener('change', function () { var n = z[1](this.value); if (isNum(n)) this.value = virgul(n); }); });   // 1,75 → 175
    ['tel', 'yTel'].forEach(function (a) { f['kb_' + a].addEventListener('change', function () { this.value = KB.telYaz(this.value); }); });
    [['il', 'ilce'], ['yIl', 'yIlce']].forEach(function (z) {
      f['kb_' + z[0]].addEventListener('change', function () { var e = f['kb_' + z[1]]; e.innerHTML = KB.ilceSecenek(this.value, ''); e.disabled = !this.value; });
    });
    $('kbAdresAl').addEventListener('click', function () {
      f.kb_yIl.value = f.kb_il.value; f.kb_yIlce.innerHTML = KB.ilceSecenek(f.kb_il.value, f.kb_ilce.value); f.kb_yIlce.disabled = !f.kb_il.value; f.kb_yAdres.value = f.kb_adres.value;
    });
    $('kbOnce').addEventListener('click', function (ev) { if (ev.target.closest('#kbGetir') && onceki) { yaz(f, onceki.kb); hepsi(); } });
    f.unit.addEventListener('change', function () { tcBak(true); onceBak(); });
    hepsi();
    return { guncelle: hepsi };
  };

  /* ---------------- özet, arama, değişiklik kaydı ---------------- */
  KB.adresYazi = function (k, y) { return [tek(k[y ? 'yAdres' : 'adres']), [tek(k[y ? 'yIlce' : 'ilce']), tek(k[y ? 'yIl' : 'il'])].filter(Boolean).join(' / ')].filter(Boolean).join(' · '); };
  KB.ozet = function (k, bugun) {
    if (!KB.dolu(k)) return [];
    var y = KB.yas(k.dogT, bugun), v = KB.vki(k.boy, k.kilo);
    return [['T.C. Kimlik No', KB.tcMaske(k.tc)], ['Doğum tarihi', isNum(k.dogT) ? DT.fmt(k.dogT) + (y != null ? ' (' + y + ' yaş)' : '') : ''], ['Cep telefonu', tek(k.tel)], ['Adres', KB.adresYazi(k)],
      ['Boy / kilo', [k.boy != null ? virgul(k.boy) + ' cm' : '', k.kilo != null ? virgul(k.kilo) + ' kg' : '', v != null ? 'VKİ ' + virgul(v) : ''].filter(Boolean).join(' · ')],
      ['İlişkili kişi', [tek(k.yAd), tek(k.yDer), tek(k.yTel)].filter(Boolean).join(' · ')], ['İlişkili kişinin adresi', KB.adresYazi(k, true)]];
  };
  // aramada: T.C. no ve telefonlar boşluksuz da bulunur
  KB.aramaMetni = function (r) { var k = r && r.kb; return k ? [k.tc, k.tel, S(k.tel).replace(/\D/g, ''), k.yAd, k.yTel, S(k.yTel).replace(/\D/g, ''), k.il, k.ilce].map(S).join(' ') : ''; };
  // Değişiklik Kaydı için düz kopya: kb alanları “kb.alan” olarak ayrı ayrı; T.C. no son 4 hane, doğum tarihi okunur yazıyla
  KB.duz = function (r) {
    if (!r || !r.kb) return r;
    var c = {}; Object.keys(r).forEach(function (a) { if (a !== 'kb') c[a] = r[a]; });
    KB.ALANLAR.forEach(function (a) { var v = r.kb[a[0]]; if (v == null || v === '') return; c['kb.' + a[0]] = a[0] === 'tc' ? KB.tcMaske(v) : a[0] === 'dogT' ? DT.fmt(v) : v; });
    return c;
  };
  KB.cikar = function (r) { if (!r || !r.kb) return r; var c = Object.assign({}, r); delete c.kb; return c; };
  KB.dogYil = function (r) { return r && r.kb && isNum(r.kb.dogT) ? DT.year(r.kb.dogT) : null; };

  /* ---------------- Excel: “Kişi Bilgileri” sayfası (yalnız istenirse yazılır; dosya geri alınırken okunur) ---------------- */
  KB.SAYFA = 'Kişi Bilgileri';
  KB.sayfa = function (kayitlar) {
    var hd = function (a) { return a.map(function (v) { return { v: v, s: 2 }; }); }, n = 0;
    var rows = [hd(['Sıra', 'Bağışçı Unit No', 'Bağışçının Adı-Soyadı', 'Talep Tarihi'].concat(KB.ALANLAR.map(function (a) { return a[1]; })))];
    (kayitlar || []).forEach(function (r) {
      if (!KB.dolu(r.kb)) return;
      rows.push([++n, S(r.unit), S(r.ad), r.talep != null ? { v: r.talep, s: 1 } : S(r.talepTx)].concat(KB.ALANLAR.map(function (a) { var v = r.kb[a[0]]; return a[0] === 'dogT' ? (isNum(v) ? { v: v, s: 1 } : '') : isNum(v) ? v : S(v); })));
    });
    return { name: KB.SAYFA, rows: rows, freezeRow: 1, filterRow: 1, cols: [6, 16, 24, 12, 15, 13, 16, 16, 18, 40, 9, 9, 24, 20, 16, 16, 18, 40] };
  };
  /** sh: sayfa hücreleri · anahtar: (kayıt) => ES.ekAnahtar → { kayit, eslesmeyen, hatali }: eşleşen kayda kb yazılır, geçersiz T.C. no alınmaz */
  KB.sayfaOku = function (sh, kayitlar, anahtar) {
    var X = root.XLSXIO, R = { kayit: 0, eslesmeyen: 0, hatali: 0 }, hr = 0, col = {}, B = KB.ALANLAR.concat([['_unit', 'Bağışçı Unit No'], ['_ad', 'Bağışçının Adı-Soyadı'], ['_talep', 'Talep Tarihi']]);
    var f = function (v) { return DT.fold(S(v)).replace(/\s+/g, ''); };
    for (var i = 1; i <= 10 && !hr; i++) if (sh[i] && Object.keys(sh[i]).some(function (c) { return f(X.cellText(sh[i][c])) === f('T.C. Kimlik No'); })) hr = i;
    if (!hr) return R;
    Object.keys(sh[hr]).forEach(function (c) { var t = f(X.cellText(sh[hr][c])); B.forEach(function (a) { if (col[a[0]] == null && f(a[1]) === t) col[a[0]] = +c; }); });
    var dizin = {}; kayitlar.forEach(function (r) { var a = anahtar(r); (dizin[a] = dizin[a] || []).push(r); });
    Object.keys(sh).map(Number).filter(function (n) { return n > hr; }).sort(function (a, b) { return a - b; }).forEach(function (rn) {
      var hc = function (a) { return sh[rn][col[a]]; }, tx = function (a) { var c = hc(a); return c ? S(X.cellText(c)).trim() : ''; };
      var gun = function (a) { var c = hc(a), v = c ? c.v : null, m; if (isNum(v)) return Math.floor(v); m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(S(v).trim()); return m ? DT.serial(+m[3], +m[2], +m[1]) : null; };
      var k = {}, y = function (a, v) { if (v != null && v !== '' && !(typeof v === 'number' && isNaN(v))) k[a] = v; };
      KB.ALANLAR.forEach(function (a) { y(a[0], a[0] === 'dogT' ? gun('dogT') : a[0] === 'boy' ? KB.boyOku(tx('boy')) : a[0] === 'kilo' ? KB.kiloOku(tx('kilo')) : /tel$/i.test(a[0]) ? KB.telYaz(tx(a[0])) : a[0] === 'tc' ? tx('tc').replace(/\s+/g, '') : tx(a[0])); });
      if (!KB.dolu(k)) return;
      if (k.tc && KB.tcSorun(k.tc)) { delete k.tc; R.hatali++; }
      var talep = gun('_talep'), L = dizin[anahtar({ unit: tx('_unit'), ad: tx('_ad'), talep: talep, talepTx: talep == null ? tx('_talep') : '' })];
      if (!L || !L.length) { R.eslesmeyen++; return; }
      (L.length > 1 ? L.shift() : L[0]).kb = k; R.kayit++;
    });
    return R;
  };

  root.KB = KB;
  if (typeof module !== 'undefined' && module.exports) module.exports = KB;
})(typeof window !== 'undefined' ? window : globalThis);
