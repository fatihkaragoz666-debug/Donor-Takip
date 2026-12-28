/* Donör Takip – Uçuş bilgisi (UC): Koordinasyon · Mihmandarlık › Personel ataması ekranında havayolu şirketi, uçuş kodu, havalimanları ve saatler.
 *
 * Vasıta HAVAYOLU seçilince açılır; KARAYOLU’nda yalnız saatler sorulur. Kod rehberdeyse (Organizasyon Talebi kitabı ya da daha önce elle yazılan sefer)
 * şirket, havalimanları ve saatler kendiliğinden dolar; rehberde yoksa bir kez yazılır, sonra o da rehbere girer. Kaydı js/kurye-belge-ekran.js tutar
 * (E.seferAl / E.seferYaz): Kurye Belgesi’nin taşıma seferi ve haftalık taşıma tablosunun ULAŞIM ARACI sütunu aynı kayıttan dolar.
 *
 *   UC.sirketler(S)      rehberdeki uçuşlardan şirketler [{ kod: 'TK', ad }] (rehberde yoksa bilinen dört şirket) · UC.havalimanlari(S) [{ kod, sehir, ad }]
 *   UC.kodDuz(kod, on)   “tk 2170”, “2170” + TK → TK2170 · UC.html(s, h), UC.bagla(f, s), UC.oku(f, s): formun bölümü
 *   s: { S: [uçuş], tmIl, nmIl, b1, b2 (şimdiki ayaklar), kara (karayolu ayağı) } */
(function (root) {
  'use strict';
  var DT = root.DT, UC = {}, S = function (v) { return v == null ? '' : String(v); }, bos = function (v) { return S(v).replace(/\s+/g, ' ').trim(); }, ank = function (v) { return DT.normKey(bos(v)); };
  // rehber yüklenmemişken de seçilebilsin diye: yurt içi tarifeli uçan şirketler ve Türkiye’deki havalimanları (yazım rehberdekiyle aynı biçimde)
  UC.SIRKET = [['TK', 'Türk Hava Yolları'], ['VF', 'Ajet Hava Yolları'], ['PC', 'Pegasus Hava Yolları'], ['XQ', 'SunExpress Hava Yolları']];
  UC.HAVALIMANI = ('ESB|Ankara|Esenboğa;IST|İstanbul|İstanbul;SAW|İstanbul|Sabiha Gökçen;ADB|İzmir|Adnan Menderes;AYT|Antalya|Antalya;GZP|Antalya|Gazipaşa Alanya;DLM|Muğla|Dalaman;BJV|Muğla|Milas Bodrum;COV|Adana|Çukurova Uluslararası;' +
    'GZT|Gaziantep|Oğuzeli;HTY|Hatay|Hatay;KCM|Kahramanmaraş|Kahramanmaraş;MLX|Malatya|Erhaç;ADF|Adıyaman|Adıyaman;GNY|Şanlıurfa|GAP;DIY|Diyarbakır|Diyarbakır;MQM|Mardin|Mardin;BAL|Batman|Batman;SXZ|Siirt|Siirt;NKT|Şırnak|Şerafettin Elçi;' +
    'YKO|Hakkari|Selahaddin Eyyubi;VAN|Van|Ferit Melen;AJI|Ağrı|Ahmed-i Hani;IGD|Iğdır|Şehit Bülent Aydın;KSY|Kars|Harakani;ERZ|Erzurum|Erzurum;ERC|Erzincan|Yıldırım Akbulut;BGG|Bingöl|Bingöl;MSR|Muş|Sultan Alparslan;EZS|Elazığ|Elazığ;' +
    'TZX|Trabzon|Trabzon;RZV|Rize|Rize Artvin;OGU|Ordu|Ordu Giresun;SZF|Samsun|Çarşamba;MZH|Amasya|Merzifon;TJK|Tokat|Tokat;VAS|Sivas|Nuri Demirağ;ASR|Kayseri|Erkilet;NAV|Nevşehir|Kapadokya;KYA|Konya|Konya;ISE|Isparta|Süleyman Demirel;' +
    'DNZ|Denizli|Çardak;KZR|Kütahya|Zafer;EDO|Balıkesir|Koca Seyit;CKZ|Çanakkale|Çanakkale;YEI|Bursa|Yenişehir;TEQ|Tekirdağ|Çorlu;KCO|Kocaeli|Cengiz Topel;NOP|Sinop|Sinop;KFS|Kastamonu|Kastamonu;ONQ|Zonguldak|Çaycuma')
    .split(';').map(function (x) { var p = x.split('|'); return { kod: p[0], sehir: p[1], ad: p[0] + ' - ' + p[1] + ', ' + p[2] + ' Havalimanı' }; });
  var DUZEN = /^([A-Z][A-Z0-9]|[0-9][A-Z])(\d{1,4}[A-Z]?)$/;
  var enSik = function (o) { return Object.keys(o).sort(function (x, y) { return o[y] - o[x] || (x < y ? -1 : 1); })[0]; };
  UC.onek = function (kod) { var m = DUZEN.exec(UC.kodDuz(kod)); return m ? m[1] : ''; };
  /** kodun yazımı: boşluksuz, büyük harf; yalnız sayı yazılmışsa başına seçili şirketin kodu */
  UC.kodDuz = function (kod, on) { var k = S(kod).replace(/[\s\-.]+/g, '').replace(/ı/g, 'I').replace(/i/g, 'I').toUpperCase().replace(/İ/g, 'I'); return on && /^\d{1,4}[A-Z]?$/.test(k) ? on + k : k; };
  UC.gecerli = function (kod) { return DUZEN.test(kod); };
  UC.sirketler = function (L) {
    var g = {}; (L || []).forEach(function (s) { var o = UC.onek(s.kod), f = bos(s.firma); if (!o || !f) return; g[o] = g[o] || {}; g[o][f] = (g[o][f] || 0) + 1; });
    var out = UC.SIRKET.map(function (x) { return { kod: x[0], ad: g[x[0]] ? enSik(g[x[0]]) : x[1] }; });
    Object.keys(g).forEach(function (o) { if (!out.some(function (x) { return x.kod === o; })) out.push({ kod: o, ad: enSik(g[o]) }); });
    return out;
  };
  UC.havalimanlari = function (L) {
    var g = {}; (L || []).forEach(function (s) { [s.nereden, s.nereye].forEach(function (t) { var m = /^([A-Z]{3})\s*-/.exec(bos(t)); if (m) { g[m[1]] = g[m[1]] || {}; g[m[1]][bos(t)] = (g[m[1]][bos(t)] || 0) + 1; } }); });
    var out = UC.HAVALIMANI.map(function (x) { return g[x.kod] ? { kod: x.kod, sehir: root.KBL ? root.KBL.sehir(enSik(g[x.kod])) : x.sehir, ad: enSik(g[x.kod]) } : x; });
    Object.keys(g).forEach(function (o) { if (!out.some(function (x) { return x.kod === o; })) { var ad = enSik(g[o]); out.push({ kod: o, sehir: root.KBL ? root.KBL.sehir(ad) : '', ad: ad }); } });
    return out.sort(function (x, y) { return x.sehir.localeCompare(y.sehir, 'tr') || (x.kod < y.kod ? -1 : 1); });
  };
  var iata = function (t) { var m = /^([A-Za-z]{3})\s*-/.exec(bos(t)); return m ? m[1].toUpperCase() : ''; }, sehirler = function (il) { var a = ank(il); return /^(ANADOLU|AVRUPA)$/.test(a) ? 'ISTANBUL' : a.replace(/\s*\(.*$/, ''); };
  /** iki il arasındaki uçuşlar, kalkış sırasıyla · doğrudan yoksa toplama ilinden kalkanlar (aktarma için) → { L, dogrudan } */
  UC.adaylar = function (L, bas, son, on) {
    var a = sehirler(bas), b = sehirler(son), gor = {}, sh = function (t) { return ank(root.KBL.sehir(t)); }, sir = function (q) { return q.filter(function (s) { var k = UC.kodDuz(s.kod); if (gor[k]) return false; gor[k] = 1; return true; }).sort(function (x, y) { return S(x.kalkis) < S(y.kalkis) ? -1 : 1; }); };
    var U = (L || []).filter(function (s) { return s.kalkis && a && sh(s.nereden) === a && (!on || UC.onek(s.kod) === on); }), D = U.filter(function (s) { return b && sh(s.nereye) === b; });
    return D.length || !b ? { L: sir(D), dogrudan: true } : { L: sir(U), dogrudan: false };
  };
  UC.bul = function (L, kod) { var k = UC.kodDuz(kod); return (k && (L || []).filter(function (s) { return UC.kodDuz(s.kod) === k; })[0]) || null; };

  /* ---------------- form ---------------- */
  var BASKA = '__baska';
  function bacakHtml(n, b, s, h) {
    b = b || {}; var o = UC.onek(b.kod), L = UC.sirketler(s.S), sec = L.filter(function (x) { return o ? x.kod === o : ank(x.ad) === ank(b.firma); })[0], baska = !sec && !!bos(b.firma), H = UC.havalimanlari(s.S), id = 'uc' + n + '_';
    var hv = function (ad, etiket, deger, il) {
      var a = sehirler(il), yakin = H.filter(function (x) { return a && ank(x.sehir) === a; }), k = iata(deger), bulundu = false, vs = !bos(deger) && yakin.length === 1 && n === 1 ? yakin[0].kod : k;
      var opt = function (x) { var on = vs ? x.kod === vs : false; if (on) bulundu = true; return '<option value="' + h(x.ad) + '"' + (on ? ' selected' : '') + '>' + h(x.ad) + '</option>'; };
      var ic = (yakin.length ? '<optgroup label="' + h(root.KBL.baslik(il)) + '">' + yakin.map(opt).join('') + '</optgroup><optgroup label="Öbür havalimanları">' : '') + H.filter(function (x) { return yakin.indexOf(x) < 0; }).map(opt).join('') + (yakin.length ? '</optgroup>' : '');
      return '<div class="field"><label for="' + id + ad + '">' + etiket + '</label><select class="inp" id="' + id + ad + '" name="' + id + ad + '"><option value="">— seçin —</option>' + (bos(deger) && !bulundu ? '<option selected value="' + h(bos(deger)) + '">' + h(bos(deger)) + '</option>' : '') + ic + '</select></div>';
    };
    return '<div class="ucb" data-n="' + n + '"><div class="ucsat"><div class="field"><label for="' + id + 'firma">HAVAYOLU ŞİRKETİ</label><select class="inp" id="' + id + 'firma" name="' + id + 'firma"><option value="">— seçin —</option>' +
      L.map(function (x) { return '<option value="' + h(x.kod) + '"' + (sec === x ? ' selected' : '') + '>' + h(x.ad) + ' (' + h(x.kod) + ')</option>'; }).join('') + '<option value="' + BASKA + '"' + (baska ? ' selected' : '') + '>Başka şirket…</option></select></div>' +
      '<div class="field"><label for="' + id + 'kod">UÇUŞ KODU</label><input class="inp" id="' + id + 'kod" name="' + id + 'kod" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="örnek TK2170" value="' + h(b.kod || '') + '"></div></div>' +
      '<div class="field ucbaska"' + (baska ? '' : ' hidden') + '><label for="' + id + 'ad">ŞİRKETİN ADI</label><input class="inp" id="' + id + 'ad" name="' + id + 'ad" autocomplete="off" value="' + h(baska ? b.firma : '') + '"></div>' +
      '<div class="ucaday"></div><div class="hint ucnot" role="status"></div>' +
      '<div class="ucsat">' + hv('nereden', 'KALKIŞ HAVALİMANI', b.nereden, n === 1 ? s.tmIl : '') + hv('nereye', 'VARIŞ HAVALİMANI', b.nereye, n === 1 ? s.nmIl : s.nmIl) + '</div>' +
      '<div class="ucsat"><div class="field"><label for="' + id + 'kalkis">KALKIŞ SAATİ</label><input class="inp" type="time" id="' + id + 'kalkis" name="' + id + 'kalkis" value="' + h(b.kalkis || '') + '"></div>' +
      '<div class="field"><label for="' + id + 'varis">VARIŞ SAATİ</label><input class="inp" type="time" id="' + id + 'varis" name="' + id + 'varis" value="' + h(b.varis || '') + '"></div></div></div>';
  }
  UC.html = function (s, h) {
    var k = s.kara || {};
    return '<div class="uchava" hidden><div class="formsec">Uçuş</div>' + bacakHtml(1, s.b1, s, h) +
      '<details class="ucakt"' + (s.b2 ? ' open' : '') + '><summary>Aktarma (2. uçuş)</summary>' + (s.devam ? '<div class="hint">Şimdi uçuştan sonra karayoluyla devam ediyor: ' + h(s.devam) + '. 2. uçuş yazmazsanız öyle kalır.</div>' : '') + bacakHtml(2, s.b2, s, h) + '</details><div class="note">Kaydedince uçuş Kurye Belgesi’ne ve haftalık taşıma tablosuna kendiliğinden yazılır.</div></div>' +
      '<div class="uckara" hidden><div class="formsec">Karayolu saatleri</div><div class="ucsat"><div class="field"><label for="uck_kalkis">KALKIŞ SAATİ</label><input class="inp" type="time" id="uck_kalkis" name="uck_kalkis" value="' + h(k.kalkis || '') + '"></div>' +
      '<div class="field"><label for="uck_varis">VARIŞ SAATİ</label><input class="inp" type="time" id="uck_varis" name="uck_varis" value="' + h(k.varis || '') + '"></div></div><div class="hint">Saatler Kurye Belgesi’ne yazılır; güzergâh merkezlerin illerinden kurulur. Güzergâh rehberde yoksa saatler sonraki taşımalarda da gelir.</div></div>';
  };
  UC.tur = function (vasita) { var a = ank(vasita); return /HAVA|UCAK/.test(a) ? 'hava' : /KARA|ARAC|ARABA/.test(a) ? 'kara' : ''; };
  /** formun canlı davranışı: vasıtaya göre bölüm; şirket ↔ kod; rehberdeki uçuşta havalimanı ve saatler kendiliğinden */
  UC.bagla = function (f, s, h) {
    var hv = f.querySelector('.uchava'), kr = f.querySelector('.uckara'), vs = f.elements.vasita; if (!hv || !vs) return;
    var goster = function () { var t = UC.tur(vs.value); hv.hidden = t !== 'hava'; kr.hidden = t !== 'kara'; };
    vs.addEventListener('change', goster); goster();
    var E = function (n, a) { return f.elements['uc' + n + '_' + a]; }, L = UC.sirketler(s.S), H = UC.havalimanlari(s.S);
    var koy = function (el, v) { if (!el) return; if (el.tagName === 'SELECT') { var k = iata(v), o = Array.prototype.filter.call(el.options, function (q) { return q.value && (q.value === v || (k && iata(q.value) === k)); })[0]; if (o) el.value = o.value; else if (v) { el.add(new Option(v, v)); el.value = v; } else el.value = ''; } else el.value = v || ''; };
    var on = function (n) { var v = E(n, 'firma').value; return v && v !== BASKA ? v : ''; };
    function adayCiz(n) {
      var kut = f.querySelector('.ucb[data-n="' + n + '"] .ucaday'), bas = n === 1 ? s.tmIl : root.KBL.sehir(E(1, 'nereye').value), q = UC.adaylar(s.S, bas, s.nmIl, on(n)), kod = UC.kodDuz(E(n, 'kod').value, on(n));
      if (n === 2 && !E(1, 'nereye').value) q = { L: [], dogrudan: true };
      kut.innerHTML = q.L.length ? '<div class="hint">' + (q.dogrudan ? 'Rehberdeki ' + h(root.KBL.baslik(bas)) + ' → ' + h(root.KBL.baslik(s.nmIl)) + ' uçuşları:' : 'Rehberde doğrudan uçuş yok; ' + h(root.KBL.baslik(bas)) + ' kalkışlı uçuşlar (aktarma için):') + '</div><div class="chips">' +
        q.L.slice(0, 14).map(function (x) { var k = UC.kodDuz(x.kod); return '<button type="button" class="chip' + (k === kod ? ' on' : '') + '" data-uc="' + n + '" data-kod="' + h(k) + '">' + h(k + ' · ' + x.kalkis + '–' + x.varis + (q.dogrudan ? '' : ' ' + root.KBL.sehir(x.nereye))) + '</button>'; }).join('') + '</div>' : '';
    }
    function kodOku(n, son) {   // son: yazma bitti (alan bırakıldı ya da öneriye dokunuldu)
      var el = E(n, 'kod'), not = f.querySelector('.ucb[data-n="' + n + '"] .ucnot'), k = UC.kodDuz(el.value, son ? on(n) : ''), o = UC.onek(k), x = UC.gecerli(k) ? UC.bul(s.S, k) : null; not.textContent = '';
      if (son && el.value !== k) el.value = k;
      if (o && L.some(function (q) { return q.kod === o; }) && E(n, 'firma').value !== o) { E(n, 'firma').value = o; baskaGoster(n); }
      if (x) {
        if (f['_uc' + n] !== k) { ['nereden', 'nereye', 'kalkis', 'varis'].forEach(function (a) { koy(E(n, a), x[a]); }); if (E(n, 'firma').value === BASKA || !E(n, 'firma').value) { E(n, 'firma').value = BASKA; E(n, 'ad').value = x.firma; baskaGoster(n); } }
        not.textContent = 'Rehberden dolduruldu: ' + [x.firma, x.kalkis + '–' + x.varis].filter(Boolean).join(' · ') + '. Saat değiştiyse düzeltin, yalnız bu taşımada geçerli olur.';
      } else if (son && UC.gecerli(k)) not.textContent = 'Bu uçuş rehberde yok. Havalimanlarını ve saatleri yazın; sonraki taşımalarda kendiliğinden gelir.';
      f['_uc' + n] = x ? k : ''; if (son) { adayCiz(n); if (n === 1) adayCiz(2); }
    }
    function baskaGoster(n) { f.querySelector('.ucb[data-n="' + n + '"] .ucbaska').hidden = E(n, 'firma').value !== BASKA; }
    [1, 2].forEach(function (n) {
      f['_uc' + n] = UC.bul(s.S, E(n, 'kod').value) ? UC.kodDuz(E(n, 'kod').value) : '';
      E(n, 'kod').addEventListener('input', function () { kodOku(n, false); }); E(n, 'kod').addEventListener('change', function () { kodOku(n, true); });
      E(n, 'firma').addEventListener('change', function () {
        baskaGoster(n); var o = on(n), k = UC.kodDuz(E(n, 'kod').value, o);
        if (UC.onek(k) && o && UC.onek(k) !== o) { E(n, 'kod').value = ''; E(n, 'kalkis').value = ''; E(n, 'varis').value = ''; f['_uc' + n] = ''; f.querySelector('.ucb[data-n="' + n + '"] .ucnot').textContent = ''; } else if (k !== E(n, 'kod').value) { E(n, 'kod').value = k; kodOku(n, true); }
        adayCiz(n);
      });
      E(n, 'nereye').addEventListener('change', function () { if (n === 1) adayCiz(2); }); adayCiz(n);
    });
    hv.addEventListener('click', function (e) { var b = e.target.closest('[data-uc]'); if (!b) return; e.preventDefault(); e.stopPropagation(); var n = +b.dataset.uc; f['_uc' + n] = ''; E(n, 'kod').value = b.dataset.kod; kodOku(n, true); });
  };
  /** formdan: { tur: 'hava' | 'kara' | '', bacak: [{ kod, firma, nereden, nereye, kalkis, varis }], kalkis, varis, hata } */
  UC.oku = function (al, s) {
    var tur = UC.tur(al('vasita')), L = UC.sirketler(s.S), o = { tur: tur, bacak: [] };
    if (tur === 'kara') { o.kalkis = bos(al('uck_kalkis')); o.varis = bos(al('uck_varis')); return o; }
    if (tur !== 'hava') return o;
    for (var n = 1; n <= 2; n++) {
      var g = function (a) { return bos(al('uc' + n + '_' + a)); }, fv = g('firma'), x = L.filter(function (q) { return q.kod === fv; })[0], k = UC.kodDuz(g('kod'), x ? x.kod : '');
      if (k && !UC.gecerli(k)) { o.hata = /^\d/.test(k) && !/[A-Z]/.test(k.slice(0, -1)) ? 'Havayolu şirketini seçin ya da kodu şirket koduyla yazın (örnek TK2170)' : 'Uçuş kodunu şirket kodu ve sayıyla yazın (örnek TK2170)'; return o; }
      if (k && x && UC.onek(k) !== x.kod && L.some(function (q) { return q.kod === UC.onek(k); })) x = L.filter(function (q) { return q.kod === UC.onek(k); })[0];
      var b = { kod: k, firma: x ? x.ad : fv === BASKA ? g('ad') : (L.filter(function (q) { return q.kod === UC.onek(k); })[0] || {}).ad || '', kalkis: g('kalkis'), varis: g('varis'), nereden: k ? g('nereden') : '', nereye: k ? g('nereye') : '' };
      if (n === 2 && !k) break;
      if (n === 2 && !o.bacak[0].kod) { o.hata = 'Önce 1. uçuşun kodunu yazın'; return o; } if (n === 2 && o.bacak[0].kod === k) { o.hata = 'Aktarma uçuşu 1. uçuşla aynı olamaz'; return o; }
      o.bacak.push(b);
    }
    return o;
  };
  root.UC = UC;
  if (typeof module !== 'undefined' && module.exports) module.exports = UC;
})(typeof window !== 'undefined' ? window : globalThis);
