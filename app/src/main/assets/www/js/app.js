/* Donör Takip – arayüz */
(function () {
  'use strict';
  // Veri profili: Koordinasyon rolleri ('koordinasyon', 'koor-…'; Birim Yöneticisi'nin anahtarı 'koordinator' bunlardan DEĞİLDİR) kendi ayrı veri alanında çalışır; bölgenin kayıtlarıyla karışmaz.
  // Profil açılışta kayıtlı rolden belirlenir; rol değişip profil değişince sayfa yeniden açılır (rolUygula). Bölge profilinde anahtarlar eskisi gibidir.
  var PROFIL = (function () { try { return /^(koordinasyon$|koor-)/.test(localStorage.getItem('donorTakip.rol') || '') ? 'koor' : ''; } catch (e) { return ''; } })();
  var PON = PROFIL ? PROFIL + '/' : '';
  var KEY = 'donorTakip.v1' + (PROFIL ? '.' + PROFIL : ''), PREV = 'donorTakip.onceki' + (PROFIL ? '.' + PROFIL : '');
  var qs = new URLSearchParams(location.search);
  if (qs.get('today')) { var tq = DT.fromIso(qs.get('today')); if (tq) window.__TODAY = tq; }
  var NB = window.AndroidBridge || null;
  var S = DT.S, fold = DT.fold, eqi = DT.eqi;

  var state, D = [], pool = [], today, byId = {}, holMap = {};
  var ui = {
    search: '', dfilter: 'all', dsort: 'new', dlimit: 60,
    calY: null, calM: null, calSel: null, calP: '',
    progDate: null, giDate: null, giHz: 'buay', giBas: null, giBit: null, alBase: null, alP: '', tkP: '', utYil: '', dashYil: null, dashAy: '', ekPast: false,
    weekStart: null, hwP: '', ajDate: null, rpF: 'all', rpH: '', rpY: '', rpLimit: 80,
    rpTur: 'donor', rpHz: 'buay', rpBas: null, rpBit: null, rpDurum: 'all', rpHast: '', rpYon: '', rpOlcut: 'her', rpAyr: { donor: true, harcama: true, isyuku: false, yemek: true, mesai: true, gunici: false, asidis: true, sonizlem: true, dli: true, surec: false, eslesme: false, durma: true }, adHz: 'buyil', adBas: null, adBit: null,
    drHz: 'buyil', drBas: null, drBit: null, saHz: 'buyil', saBas: null, saBit: null,
    siHz: 'buay', siBas: null, siBit: null, dlHz: 'buyil', dlBas: null, dlBit: null, srAsama: '', srHz: 'son3', srBas: null, srBit: null,
    scroll: {}
  };

  /* ---------------- yardımcılar ---------------- */
  function h(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(s, r) { return (r || document).querySelector(s); }
  var view = $('#view');
  function pct(v) { return v == null ? '–' : (Math.round(v * 1000) / 10).toLocaleString('tr-TR') + '%'; }
  function num(v) { return v == null ? '–' : (typeof v === 'number' ? v.toLocaleString('tr-TR') : v); }
  function upperTR(s) { return S(s).toLocaleUpperCase('tr-TR'); }
  function telHref(t) { var d = S(t).replace(/[^\d+]/g, ''); return d ? 'tel:' + d : ''; }
  function gunAd(s) { return DT.gun(s); }
  function dateLong(s) { return DT.fmt(s) + ' · ' + gunAd(s); }
  function uzunTarih(s) { var p = DT.parts(s); return p.d + ' ' + DT.AYLAR[p.m - 1] + ' ' + p.y; }
  // bölüm adları ekranda baş harfleri büyük: "DONÖR KAYIT VE ARŞİV" → "Donör Kayıt ve Arşiv"
  var BAS_KUCUK = { 've': 1, 'ile': 1, 'veya': 1 };
  function basHarf(s) {
    return String(s || '').toLocaleLowerCase('tr-TR').split(' ').map(function (w, i) { return i > 0 && BAS_KUCUK[w] ? w : w.charAt(0).toLocaleUpperCase('tr-TR') + w.slice(1); }).join(' ');
  }
  function isOffDay(s) { return DT.weekday(s) >= 6 || !!holMap[s]; }

  var I = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.7-3.6 3.3-5.5 6.5-5.5s5.8 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.8c1.7.8 2.7 2.5 3 5.2"/></svg>',
    cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/><path d="M7.5 13.5h2M11 13.5h2M14.5 13.5h2M7.5 17h2M11 17h2"/></svg>',
    bugun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/><path d="m8.5 15.2 2.4 2.3 4.6-4.6"/></svg>',
    grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.8"/></svg>',
    track: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6h11M9 12h11M9 18h11"/><path d="m3.5 6 1.2 1.2L7 5M3.5 12l1.2 1.2L7 11M3.5 18l1.2 1.2L7 17"/></svg>',
    tl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3.5v16c4.4 0 8-3.1 8-7.5"/><path d="m5 11 9-3.5M5 15l9-3.5"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><rect x="5" y="11" width="3" height="7" rx="1"/><rect x="10.5" y="6" width="3" height="12" rx="1"/><rect x="16" y="13" width="3" height="5" rx="1"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9c.2.6.8 1 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',
    right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>',
    wa: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.6 0-3.1-.4-4.4-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4a.4.4 0 0 0 0-.4l-.8-1.9c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.7-1.2 2.2 2.2 0 0 0 .2-1.2c-.1-.1-.3-.2-.5-.3z"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/></svg>',
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>',
    mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="4.5" width="19" height="15" rx="2.5"/><path d="m3 6.5 9 6.5 9-6.5"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>',
    doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2.5H6.5a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8z"/><path d="M14 2.5V8h5.5"/><path d="M8.5 17v-3M12 17v-5M15.5 17v-2"/></svg>',
    open: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/></svg>',
    img: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>'
  };

  var toastTimer;
  function toast(msg) {
    if (!msg) return; // boş ileti: boş kutu görünmesin
    var t = $('#toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove('on'); }, 2600);
  }
  // sureli: geçen saniyeyi gösterir (uzun işlerde takıldı mı, sürüyor mu görünsün)
  var busyT0 = 0, busyTick = null;
  function busy(on, msg, sureli) {
    var b = $('#busy');
    if (on) {
      if (!b) { b = document.createElement('div'); b.id = 'busy'; b.className = 'busy'; document.body.appendChild(b); }
      b.innerHTML = '<div><div class="spin"></div>' + h(msg || 'Lütfen bekleyin…') + '<div class="sure"></div></div>';
      if (sureli && !busyTick) { busyT0 = Date.now(); busyTick = setInterval(busySure, 1000); }
      busySure();
    } else {
      if (b) b.remove();
      if (busyTick) { clearInterval(busyTick); busyTick = null; }
      busyT0 = 0;
    }
  }
  function busySure() { var e = $('#busy .sure'); if (e && busyT0) e.textContent = Math.round((Date.now() - busyT0) / 1000) + ' sn'; }
  var sheetOnClose = null;
  function openSheet(html, onClose) {
    var s = $('#sheet');
    s.innerHTML = '<div class="scrim" data-act="closeSheet"></div><div class="panel"><div class="grab"></div>' + html + '</div>';
    s.hidden = false; sheetOnClose = onClose || null;
    etiketBagla(s);
  }
  // Erişilebilirlik: "field" kutusundaki etiketi (label) yanındaki giriş alanına bağlar; ekran okuyucu alanı adıyla okur.
  // Etiketi olmayan tek başına tarih alanları "Tarih" diye okunur.
  function etiketBagla(kok) {
    kok.querySelectorAll('.field > label:not([for])').forEach(function (lb) {
      var g = lb.parentNode.querySelector('input, select, textarea');
      if (g && !g.id && !g.getAttribute('aria-label') && !lb.contains(g)) g.setAttribute('aria-label', lb.textContent.trim());
    });
    kok.querySelectorAll('.datebar input:not([aria-label])').forEach(function (g) { g.setAttribute('aria-label', 'Tarih'); });
  }
  function closeSheet() { var s = $('#sheet'); if (s.hidden) return false; s.hidden = true; s.innerHTML = ''; var f = sheetOnClose; sheetOnClose = null; if (f) f(); return true; }
  function confirmSheet(title, text, okLabel, danger, onOk) {
    openSheet('<h3>' + h(title) + '</h3><div class="sub">' + h(text) + '</div><div class="btns"><button class="btn" data-act="closeSheet">Vazgeç</button>' +
      '<button class="btn ' + (danger ? 'danger' : 'pri') + '" id="cfOk">' + h(okLabel) + '</button></div>');
    $('#cfOk').onclick = function () { closeSheet(); onOk(); };
  }

  /* ---------------- veri ---------------- */
  function load() {
    try { var s = localStorage.getItem(KEY); state = s ? migrate(JSON.parse(s)) : DT.newState(window.DT_DEFAULT_LISTS); }
    catch (e) { console.error(e); state = DT.newState(window.DT_DEFAULT_LISTS); }
    // Koordinasyon profili bir bölge değildir: merkez olarak Koordinasyon Birimi (merkez ili Ankara, bağlı birimler 18 bölge)
    if (PROFIL === 'koor' && !(state.settings && state.settings.merkez)) { state.settings = state.settings || {}; state.settings.merkez = DT.merkezVarsayilan('Koordinasyon'); }
  }
  function migrate(s) {
    var base = DT.newState(window.DT_DEFAULT_LISTS);
    s.donors = s.donors || []; s.overrides = s.overrides || {}; s.ekGorevler = s.ekGorevler || []; s.ekKons = s.ekKons || []; s.ajanda = s.ajanda || [];
    s.planNotlar = s.planNotlar || []; s.gorevKayit = s.gorevKayit || []; s.tasimaKayit = s.tasimaKayit || []; s.kapanis = s.kapanis || { kesim: null };
    s.harcama = s.harcama || []; s.ilEslesme = s.ilEslesme || {}; s.yemekKart = s.yemekKart || []; s.veriAlKaydi = Array.isArray(s.veriAlKaydi) ? s.veriAlKaydi : [];
    s.isTakip = s.isTakip && typeof s.isTakip === 'object' ? s.isTakip : {};
    s.giPlan = s.giPlan && typeof s.giPlan === 'object' ? s.giPlan : {};
    s.izlem = s.izlem && typeof s.izlem === 'object' ? s.izlem : {};
    s.settings = Object.assign({}, base.settings, s.settings || {});
    s.lists = Object.assign({}, base.lists, s.lists || {});
    s.lists.prog = Object.assign({}, base.lists.prog, s.lists.prog || {});
    s.donors.forEach(function (d) { if (!d.id) d.id = DT.uid(); });
    // Türkiye geneli öncesi kurulum (veri var, merkez yok): Orta Anadolu BKM; bugünkü hesaplar aynen sürer
    if (!s.settings.merkez && (s.donors.length || (s.lists.personel || []).length || (s.harcama || []).length)) s.settings.merkez = DT.merkezVarsayilan('OABKM');
    if (window.MS) MS.hazirla(s);
    return s;
  }
  var saveTimer;
  function save() {
    var ok = true;
    var an = dkSecenek();   // geçmiş satırı ile değişiklik kaydı satırı aynı anı taşır
    gcKaydet(an);   // donör geçmişi: değişen kayıtlara satır eklenir (aynı kayıtla birlikte saklanır)
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { ok = false; toast('Kayıt yapılamadı: depolama dolu olabilir.'); }
    if (ok) dkKaydet(an);   // değişiklik kaydı: yalnız saklanan değişiklik yazılır
    giBildirimGuncelle();
    pbPlanla();   // bilgisayarda Power BI dosyası kısa süre sonra yeniden yazılır
    tgPlanla();   // bilgisayarda merkez paketi ortak klasöre (Türkiye geneli)
  }
  var hrows = [], yrows = [];
  function recompute() {
    DT.merkezAyarla(state.settings && state.settings.merkez);   // merkez ili, bağlı KBM'ler, kod
    tgKendi = null; tgOnbellek = {};
    today = DT.today();
    D = DT.derive(state, today);
    pool = DT.buildPool(state, D);
    byId = {}; D.forEach(function (x) { byId[x.d.id] = x; });
    holMap = DT.holidayMap(state.lists);
    hrows = HR.derive(state, D);
    yrows = YK.derive(state, D);
    esCache = {}; dnOnbellek = null; yoOnbellek = null;
  }
  function commit(keepScroll) { save(); recompute(); render(keepScroll !== false); }

  /* ---------------- yönlendirme ---------------- */
  function route() { return (location.hash || '#/').slice(1).split('?')[0].split('/').filter(Boolean); }
  function yolCoz(s) { try { return decodeURIComponent(s); } catch (e) { return s; } }
  function hastaYol(hk) { return '/hasta/' + encodeURIComponent(DT.hkAnahtar(hk)); }
  function go(hash, replace) {
    if (replace) location.replace('#' + hash); else location.hash = hash;
  }
  var NAVY = '#17325A';
  /* Bölüm renginden tonlar (görünüm dizgesi). bc: bölümün ana rengi, beyaz yazıyla en az 4,5:1. b1: canlı ton; yalnız köşe ışığında
     ve süslemede kullanılır, üstünde yazı durmaz. b2: derin ton (geçişin koyu ucu). bm: ana ile canlı arasında, beyaz yazıyla hâlâ
     en az 4,6:1 olan en açık ton (üst çubuğun sağ ucu, düğme geçişleri). Canlı ve derin tonlar elle seçildi; kartlar tek renk
     kalmasın diye aile içinde ton kaydırma (dh, derece) hesapla yapılır ve karşıtlık yeniden sağlanır. */
  var TON = { '#17325A': ['#3D7BE6', '#0C1B3A'], '#2A5D9A': ['#49A0F5', '#173A6B'], '#1C5E3B': ['#2FC27E', '#0E3B25'], '#7A6113': ['#E2B02C', '#4A3A08'],
    '#4B3A86': ['#9070F2', '#2A1F57'], '#A3271F': ['#F2643A', '#641410'], '#0B6B74': ['#1FC4CF', '#063F47'], '#9B1B30': ['#EE4A6E', '#5E0D1C'], '#99500F': ['#F59A23', '#5E2F06'] };
  function hexRgb(x) { x = String(x).replace('#', ''); return [parseInt(x.substr(0, 2), 16), parseInt(x.substr(2, 2), 16), parseInt(x.substr(4, 2), 16)]; }
  function rgbHex(c) { return '#' + c.map(function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }).join('').toUpperCase(); }
  function renkParlak(c) { var f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); }
  function beyazKarsit(hex) { return 1.05 / (renkParlak(hexRgb(hex)) + 0.05); }
  function rgbHsl(c) {
    var r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), hh = 0, ss = 0, l = (mx + mn) / 2, d = mx - mn;
    if (d) { ss = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); hh = (mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60; }
    return [hh, ss, l];
  }
  function hslRgb(q) {
    var hh = (((q[0] % 360) + 360) % 360) / 360, ss = q[1], l = q[2];
    var f = function (p, q2, t) { if (t < 0) t += 1; if (t > 1) t -= 1; return t < 1 / 6 ? p + (q2 - p) * 6 * t : t < 1 / 2 ? q2 : t < 2 / 3 ? p + (q2 - p) * (2 / 3 - t) * 6 : p; };
    if (!ss) return [l * 255, l * 255, l * 255];
    var q2 = l < 0.5 ? l * (1 + ss) : l + ss - l * ss, p = 2 * l - q2;
    return [f(p, q2, hh + 1 / 3) * 255, f(p, q2, hh) * 255, f(p, q2, hh - 1 / 3) * 255];
  }
  function renkKar(a, b, t) { var x = hexRgb(a), y = hexRgb(b); return rgbHex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]); }
  function renkDon(hex, dh) { var q = rgbHsl(hexRgb(hex)); return rgbHex(hslRgb([q[0] + dh, q[1], q[2]])); }
  function renkRgba(hex, a) { var c = hexRgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  var tonBellek = {};
  function tonlar(renk, dh) {
    var k = renk + '|' + (dh || 0);
    if (tonBellek[k]) return tonBellek[k];
    var T = TON[String(renk).toUpperCase()] || [renkKar(renk, '#FFFFFF', 0.32), renkKar(renk, '#000000', 0.42)];
    var bc = dh ? renkDon(renk, dh) : renk, b1 = dh ? renkDon(T[0], dh) : T[0], b2 = dh ? renkDon(T[1], dh) : T[1], q, i;
    // ton kaydırınca açılan renk yeniden koyulaştırılır (beyaz yazı okunur kalsın)
    if (dh) { q = rgbHsl(hexRgb(bc)); for (i = 0; i < 60 && beyazKarsit(bc) < 5.4; i++) { q[2] -= 0.006; bc = rgbHex(hslRgb(q)); } }
    var bm = bc;
    for (i = 1; i <= 20; i++) { var aday = renkKar(bc, b1, i / 20); if (beyazKarsit(aday) < 4.6) break; bm = aday; }
    return (tonBellek[k] = { bc: bc, b1: b1, b2: b2, bm: bm });
  }
  // kart ve başlıkların satır içi renk değişkenleri; i: aynı bölümdeki kartın sırası (aile içi ton)
  var TON_KAYDIR = [0, 9, -9], TON_KAYDIR_SARI = [0, -8, -15];   // sarı-altın ailede artı yön yeşile kaçar: yalnız bronza doğru
  function renkStil(renk, i) {
    var hue = rgbHsl(hexRgb(renk))[0], K = hue > 30 && hue < 75 ? TON_KAYDIR_SARI : TON_KAYDIR;
    var t = tonlar(renk, i == null ? 0 : K[i % 3]);
    return '--bc:' + t.bc + ';--b1:' + t.b1 + ';--b2:' + t.b2 + ';--bm:' + t.bm;
  }
  // liste satırının solundaki baş harf rozeti (ad soyadın ilk harfleri; renk addan türetilir, kişiye göre hep aynı)
  var ROZET_RENK = ['#2A5D9A', '#1C5E3B', '#4B3A86', '#0B6B74', '#9B1B30', '#99500F', '#17325A'];
  function basHarfRozet(ad) {
    var w = String(ad == null ? '' : ad).replace(/[^0-9A-Za-zÇĞİÖŞÜçğıöşü ]/g, ' ').trim().split(/\s+/).filter(Boolean);
    if (!w.length) return '';
    var bh = (w.length > 1 ? w[0].charAt(0) + w[w.length - 1].charAt(0) : w[0].substr(0, 2)).toLocaleUpperCase('tr-TR');
    for (var i = 0, k = 0, t = w.join(' '); i < t.length; i++) k = (k * 31 + t.charCodeAt(i)) % 9973;
    var T = tonlar(ROZET_RENK[k % ROZET_RENK.length]);
    return ' data-bh="' + h(bh) + '" style="--a1:' + T.bm + ';--a2:' + T.b2 + '"';
  }
  var GROUPS = {
    planlama: { ad: 'PLANLAMA', renk: '#2A5D9A', acik: '#E4ECF6', alt: 'Günlük ve haftalık iş planı', pages: [
      ['/plan/takvim', 'Takvim', 'Aylık görünüm: her günün görevleri'], ['/plan/program', 'Çalışma Programı', 'Yarının programı, WhatsApp metni'],
      ['/plan/haftalik', 'Haftalık Program', 'Haftanın görevleri: gün gün liste'], ['/plan/hplan', 'Haftalık Plan', 'Hafta defteri: görevler, personel, notlar'],
      ['/plan/ajanda', 'Ajanda', 'Saatli notlar, programa eklenecek işler'], ['/plan/uyarilar', 'Görev Listesi', 'Geri sayım uyarıları']] },
    takip: { ad: 'TAKİP', renk: '#1C5E3B', acik: '#E2EFE7', alt: 'Donörlerin süreç takibi', pages: [
      ['/takip/surec', 'Donör Süreci', 'Eşleşmeden sona: her donör hangi aşamada'],
      ['/takip/saglik', 'Sağlık Kontrolü Takip', 'Sağlık kontrolü yaklaşan donörler'], ['/takip/asi', 'Aşı Takip', 'Aşıdaki ve aşıya başlayacak donörler'],
      ['/takip/toplama', 'Toplama Takip', 'Toplaması yaklaşan donörler'], ['/takip/tasima', 'Ürün Taşıma', 'Taşınacak ürünler ve taşıyan personel'],
      ['/takip/ekkons', 'Ek Konsültasyon', 'Ek konsültasyona gidecek donörler'], ['/takip/sonizlem', 'Son İzlem Takip', 'Görüşme, sonuç paylaşımı, evrak arşivi'],
      ['/takip/idm', 'IDM', 'IDM tarih aralığı işaretlenen donörler']] },
    arsiv: { ad: 'DONÖR KAYIT VE ARŞİV', renk: '#7A6113', acik: '#F3EDDD', alt: 'Donör kayıtları, raporlar ve arşiv', pages: [
      ['/donorler', 'Donör Kayıt', 'Donör bilgileri: ana tablo'], ['/kartlar', 'Donör Kartları', 'Her donör bir kez: bütün süreçleri ve bilgileri'],
      ['/hastalar', 'Hasta Kartları', 'Hasta kodundan: donörleri, süreçleri, eşleşmesi ve geçmişi'],
      ['/arsiv/rapor', 'Donör Raporu', 'Yöneticiye gönderilecek temiz kopya'],
      ['/arsiv/kapanis', 'Haftalık Kapanış', 'Haftayı kapatıp görevleri arşive aktarma'], ['/arsiv/gorev', 'Görev Kayıtları', 'Personel görev arşivi'],
      ['/arsiv/tasima', 'Taşıma Kayıtları', 'Ürün taşıma arşivi'], ['/arsiv/kilavuz', 'Kılavuz', 'Sayfaların kullanım açıklamaları'],
      ['/arsiv/denetim', 'Veri Denetimi', 'Eksik, çelişkili ve şüpheli kayıtlar; PDF ve Excel'], ['/arsiv/degisiklik', 'Değişiklik Kaydı', 'Kim, ne zaman, neyi değiştirdi'],
      ['/arsiv/oztest', 'Hesap Doğrulama', 'Hesapların bu cihazda doğru çalıştığını sınayan öz-test'],
      ['/ayarlar/listeler', 'Listeler', 'Personel, hastane ve açılır listeler']] },
    dashboard: { ad: 'DASHBOARD', renk: '#4B3A86', acik: '#ECE8F5', alt: 'İstatistikler ve grafikler', pages: [
      ['/dashboard', 'Dashboard', 'Donör ve görev istatistikleri, grafikler'],
      ['/dash/durma', 'İptal · Red · Erteleme', 'Süreci duran donörler: durum, kaynak, süre, aşama, hastane, nakil merkezi; PDF ve Excel'], ['/dash/isyuku', 'İş Yükü', 'Personel iş yükü'],
      ['/dash/tasima', 'Taşıma İstatistiği', 'Ürün taşıma istatistikleri'], ['/dash/asidis', 'Şehir Dışı Aşı', 'Aşıyı kendi ilinde olan donörler: il, hastane, takip; PDF ve Excel'],
      ['/dash/sonizlem', 'Son İzlem', 'Görüşme, sonuç paylaşımı, evrak arşivi: oranlar, bekleyenler; PDF ve Excel'],
      ['/dash/dli', 'DLİ Ödemeleri', 'DLİ bağışçılarına ödemeler: tür, bağışçı, diğer bağışçılarla karşılaştırma; PDF ve Excel'],
      ['/dash/surecharcama', 'Süreç ve Harcama', 'Her donörün süreçteki yeri ve harcaması: aşama, kalem, ay, veri kaynağı'],
      ['/dash/raporlar', 'Raporlar', 'Tarih aralığına göre PDF ve Excel rapor']] },
    gunici: { ad: 'GÜN İÇİ TAKİP', renk: '#A3271F', acik: '#F8E5E3', alt: 'Aşı ve sağlık kontrolü saatleri, başladı–bitti, ürün alındı–teslim edildi', pages: [
      ['/gunici', 'Gün İçi Takip', 'Bugünün işlerini işaretleme, saat uyarıları'], ['/gunici/istatistik', 'İstatistik', 'Saate uyum, gecikmeler, süreler; PDF ve Excel']] },
    eslesme: { ad: 'EŞLEŞME', renk: '#0B6B74', acik: '#DFEFF0', alt: 'Kök hücre eşleşme takibi', pages: [] },
    harcama: { ad: 'MALİ İŞLER', renk: '#9B1B30', acik: '#F7E4E6', alt: 'Donör harcaması ve yemek kartı; istatistikleri Dashboard › Harcama’da', pages: [
      ['/harcama', 'Harcama Dashboard', 'Yıllara, kategoriye, ulaşıma ve ile göre harcama'], ['/harcama/kayitlar', 'Harcama Kayıtları', 'Harcama satırları: ekle, düzenle, Excel’den al'],
      ['/harcama/donorler', 'Donör Harcama', 'Donör başına harcama özeti'], ['/harcama/yemek', 'Yemek Kartı', 'Yükleme detayı: sağlık kontrolü, aşı + toplama, toplama süreci'],
      ['/harcama/veri', 'Excel’den Veri Al', 'Herhangi bir Excel: incele, doğrula, önizle, onaylayınca ekle']] },
    mesai: { ad: 'PERSONEL MESAİ', renk: '#99500F', acik: '#F8EADD', alt: 'Günlük giriş, haftalık takip, görevlendirme; fazla mesai istatistikleri Dashboard › Personel’de', pages: [
      ['/mesai', 'Özet', 'Bu ay ve bu hafta, personel bazında'], ['/mesai/gun', 'Günlük giriş', 'Giriş–çıkış saatleri, izin, not'],
      ['/mesai/hafta', 'Haftalık', 'Haftanın tablosu: net, zorunlu, fazla, durum'], ['/mesai/aylik', 'Aylık fazla mesai', 'Personel × ay, yıl toplamı'],
      ['/mesai/donem', 'Dönem özeti', 'Fazla mesai, hafta sonu, yemek hakkı, izin, rapor'], ['/mesai/gorev', 'Görevlendirme', 'Şehir dışı görevler'],
      ['/mesai/ayar', 'Ayarlar', 'Personel, kurallar, Excel ve WhatsApp’tan alma']] }
  };
  // EŞLEŞME sayfaları (Excel'deki ANA SAYFA: KAYIT VE TAKİP · DASHBOARD)
  var ES_SAYFA = {
    kayit: [['/es/kayitlar', 'Eşleşme Kayıtları', 'ANA TABLO: bütün eşleşmeler; ekle, düzenle, ara'], ['/es/nakil', 'Nakil Planlama', 'Muayene tarihleri, hücre kaynağı, aferez ili; TÜRKÖK’teki tablo gibi'], ['/es/bekleyen', 'Bekleyen Listesi', 'Numune bekleyen ve sonucu girilmemiş eşleşmeler'],
      ['/es/mukerrer', 'Mükerrer ve Çoklu', 'Yeniden eşleşen bağışçılar, birden çok eşleşme gelen hastalar, çift kayıtlar'],
      ['/es/kontrol', 'Veri Kontrolü', 'İstatistiğe girmeyen, düzeltilecek kayıtlar']],
    dash: [['/es/dashboard', 'Dashboard', 'Eşleşme göstergeleri ve grafikler'], ['/es/surec', 'Donör Süreci ve Tipi', 'Beklemede, randevu, numune, DTL teslim; risk tipine göre'], ['/es/yillik', 'Yıllık Eşleşme', 'KBM / BKM bazlı yıllık eşleşme'], ['/es/bolge', 'Bölge Devirleri', 'Gelen ve devrettiğimiz eşleşmeler'],
      ['/es/tur', 'Hasta Türü ve Cinsiyet', 'Yurt içi / yurt dışı, cinsiyet'], ['/es/bekleyenler', 'Bekleyen Eşleşmeler', 'Aylık bekleyen eşleşme sayıları'], ['/es/numune', 'Numune Alım Süresi', 'Talepten numuneye ortalama gün'],
      ['/es/vazgecme', 'Vazgeçme ve İnaktivasyon', 'Vazgeçme, sistem inaktivasyonu, nedenler'],
      ['/es/devirvaz', 'Devir Vazgeçme ve İnaktivasyon', 'Devir aldığımız bağışçılarda vazgeçme ve inaktivasyon'], ['/es/personel', 'Personel İstatistiği', 'Personel bazlı görüşme']]
  };
  /* ---------------- DASHBOARD: bütün istatistikler tek yerde, altı başlıkta ----------------
   * Her başlık bir sayfa grubudur; istatistik sayfalarının üstünde iki sıra düğme durur: başlıklar ve başlığın sayfaları.
   * Sayfaların adresleri değişmedi (eski bağlantılar çalışır); Gün İçi, Eşleşme, Mali İşler ve Personel Mesai'deki istatistik
   * sayfaları menüde Dashboard'a taşındı, o bölümlerde kayıt ve günlük iş sayfaları kaldı. */
  var DASH = [
    // 1.0.96: bölge dashboard’unun ilk başlığı “Genel” yerine “Mihmandarlık” (iç anahtar 'genel' değişmedi; sayfaları Genel ve Ayın Özeti)
    { k: 'genel', ad: 'Mihmandarlık', alt: 'Donör ve görev istatistikleri, grafikler, ayın özeti', ikon: I.chart, sayfalar: [['/dashboard', 'Genel'], ['/dash/ozet', 'Ayın Özeti']] },
    { k: 'surec', ad: 'Süreç', alt: 'Aşamalar, iptal · red · erteleme, son izlem, şehir dışı aşı', ikon: I.track,
      sayfalar: [['/dash/asamalar', 'Aşamalar'], ['/dash/durma', 'İptal · Red · Erteleme'], ['/dash/sonizlem', 'Son İzlem'], ['/dash/asidis', 'Şehir Dışı Aşı']] },
    { k: 'eslesme', ad: 'Eşleşme', alt: 'Donör süreci ve tipi, yıllık eşleşme, devirler, numune süresi, vazgeçme', ikon: I.link,
      sayfalar: [['/es/dashboard', 'Özet'], ['/es/surec', 'Süreç ve Tip'], ['/es/yillik', 'Yıllık'], ['/es/bolge', 'Bölge Devirleri'], ['/es/tur', 'Hasta Türü'], ['/es/bekleyenler', 'Aylık Bekleyen'],
        ['/es/numune', 'Numune Süresi'], ['/es/vazgecme', 'Vazgeçme'], ['/es/devirvaz', 'Devir Vazgeçme'], ['/es/personel', 'Personel']] },
    { k: 'personel', ad: 'Personel', alt: 'İş yükü, gün içi saatler, ürün taşıma, fazla mesai', ikon: I.users,
      sayfalar: [['/dash/isyuku', 'İş Yükü'], ['/gunici/istatistik', 'Gün İçi Saatler'], ['/dash/tasima', 'Ürün Taşıma'], ['/mesai/aylik', 'Fazla Mesai'], ['/mesai/donem', 'Mesai Dönemi']] },
    { k: 'harcama', ad: 'Harcama', alt: 'Donör harcaması, süreç ve harcama, DLİ ödemeleri', ikon: I.tl, sayfalar: [['/harcama', 'Harcama'], ['/dash/surecharcama', 'Süreç ve Harcama'], ['/dash/dli', 'DLİ Ödemeleri']] },
    { k: 'raporlar', ad: 'Raporlar', alt: 'Tarih aralığına göre PDF ve Excel rapor', ikon: I.doc, sayfalar: [['/dash/raporlar', 'Raporlar']] }
  ];
  var DASH_YOL = {};
  DASH.forEach(function (d) { d.sayfalar.forEach(function (s) { DASH_YOL[s[0]] = d; }); });
  // istatistik sayfasının başlığı; iki parçalı adreslerin alt adresleri de (ör. /mesai/aylik/2026), /harcama ve /dashboard yalnız kendisi
  function dashBaslik(yol) {
    if (DASH_YOL[yol]) return DASH_YOL[yol];
    var p = S(yol).split('/');
    return p.length > 3 ? DASH_YOL['/' + p[1] + '/' + p[2]] || null : null;
  }
  /* ---------------- Sekmeli sayfalar: aynı işin dağınık sayfaları tek başlıkta ----------------
   * Menüde (ve bölüm sayfasında) yalnız başlık görünür; sayfanın üstünde bölümün başlıkları, altında başlığın sekmeleri.
   * Sayfa adresleri değişmedi (eski bağlantılar çalışır). Kılavuz ve Listeler Ayarlar'a geçti. */
  var BIRLESIK = [
    { grup: 'planlama', ad: 'Haftalık', alt: 'Haftanın görevleri ve hafta defteri', sayfalar: [['/plan/haftalik', 'Program'], ['/plan/hplan', 'Plan']] },
    { grup: 'takip', ad: 'Aşama Takibi', alt: 'Sağlık kontrolü, aşı, toplama, ek konsültasyon ve IDM bekleyen donörler', ikon: I.track,
      sayfalar: [['/takip/saglik', 'Sağlık Kontrolü'], ['/takip/asi', 'Aşı'], ['/takip/toplama', 'Toplama'], ['/takip/ekkons', 'Ek Konsültasyon'], ['/takip/idm', 'IDM']] },
    { grup: 'takip', ad: 'Ürün Taşıma', alt: 'Taşınacak ürünler, taşıyan personel ve taşıma arşivi', sayfalar: [['/takip/tasima', 'Bekleyen'], ['/arsiv/tasima', 'Kayıtlar']] },
    { grup: 'arsiv', ad: 'Kartlar', alt: 'Donör ve hasta kartları: bütün süreçler ve geçmiş', sayfalar: [['/kartlar', 'Donör Kartları'], ['/hastalar', 'Hasta Kartları']] },
    { grup: 'arsiv', ad: 'Haftalık Kapanış', alt: 'Haftayı kapatma ve personel görev arşivi', sayfalar: [['/arsiv/kapanis', 'Kapanış'], ['/arsiv/gorev', 'Görev Kayıtları']] },
    { grup: 'arsiv', ad: 'Kalite ve Doğrulama', alt: 'Veri denetimi, değişiklik kaydı, hesap doğrulama',
      sayfalar: [['/arsiv/denetim', 'Veri Denetimi'], ['/arsiv/degisiklik', 'Değişiklik Kaydı'], ['/arsiv/oztest', 'Hesap Doğrulama']] }
  ];
  var BIR_YOL = {};
  BIRLESIK.forEach(function (b) { b.sayfalar.forEach(function (s) { BIR_YOL[s[0]] = b; }); });
  function birlesikOf(yol) { return BIR_YOL[yol] || null; }
  var AYAR_SAYFA = { '/arsiv/kilavuz': 1, '/ayarlar/listeler': 1, '/ayarlar/merkez': 1 };   // menüden Ayarlar'a geçen sayfalar
  (function () {
    var cik = {};
    BIRLESIK.forEach(function (b) { b.sayfalar.slice(1).forEach(function (s) { cik[s[0]] = 1; }); });
    Object.keys(GROUPS).forEach(function (k) {
      GROUPS[k].pages = GROUPS[k].pages.filter(function (pg) { return !cik[pg[0]] && !AYAR_SAYFA[pg[0]]; }).map(function (pg) {
        var b = BIR_YOL[pg[0]];
        return b && b.sayfalar[0][0] === pg[0] ? [pg[0], b.ad, b.alt] : pg;
      });
    });
  })();
  // başlığın menüdeki adresi (sekmenin kendisi değil): bilgisayarda sol menüde seçili satır için
  function baslikYolu(yol) { var b = BIR_YOL[yol]; return b ? b.sayfalar[0][0] : null; }
  GROUPS.eslesme.pages = ES_SAYFA.kayit;
  ['gunici', 'harcama', 'mesai'].forEach(function (k) { GROUPS[k].pages = GROUPS[k].pages.filter(function (pg) { return !DASH_YOL[pg[0]]; }); });
  GROUPS.dashboard.alt = 'Bütün istatistikler: mihmandarlık, süreç, eşleşme, personel, harcama, raporlar';
  GROUPS.dashboard.pages = DASH.map(function (d) { return [d.sayfalar[0][0], d.ad, d.alt]; });
  // PLANLAMA, TAKİP ve GÜN İÇİ TAKİP, MİHMANDARLIK'ın içindedir. DONÖR KAYIT VE ARŞİV 1.0.96’dan beri Ana Sayfa’da kendi bölümüdür
  // (Mihmandarlık’ın içinden çıktı): alt sekmede Ana Sayfa seçili kalır, geri düğmesi Ana Sayfa’ya döner. Sayfa adresleri değişmedi.
  var MIH = { ad: 'MİHMANDARLIK', renk: '#17325A', acik: '#E8EEF6', alt: 'Planlama, takip, gün içi takip', gruplar: ['planlama', 'takip', 'gunici'] };
  function topOf(gk) { return gk && MIH.gruplar.indexOf(gk) >= 0 ? 'mihmandarlik' : gk; }
  function groupOf(path) {
    if (path === '/' || path === '') return null;
    if (dashBaslik(path)) return 'dashboard';   // bütün istatistik sayfaları Dashboard'da
    if (BIR_YOL[path]) return BIR_YOL[path].grup;   // Taşıma Kayıtları artık Takip › Ürün Taşıma'da
    if (AYAR_SAYFA[path]) return null;            // Kılavuz ve Listeler Ayarlar'da
    var k = path.split('/')[1];
    if (k === 'mihmandarlik') return 'mihmandarlik';
    if (k === 'g') return path.split('/')[2];
    if (k === 'plan') return 'planlama';
    if (k === 'takip') return 'takip';
    if (k === 'donorler' || k === 'donor' || k === 'kartlar' || k === 'kart' || k === 'kartno' || k === 'hastalar' || k === 'hasta' || k === 'arsiv' || path === '/ayarlar/listeler') return 'arsiv';
    if (k === 'dashboard' || k === 'dash') return 'dashboard';
    if (k === 'harcama') return 'harcama';
    if (k === 'es') return 'eslesme';
    if (k === 'mesai') return 'mesai';
    if (k === 'gunici') return 'gunici';
    return null;
  }
  var TABS = [['home', '/', 'Ana Sayfa', I.home], ['mihmandarlik', '/mihmandarlik', 'Mihmandarlık', I.users], ['eslesme', '/g/eslesme', 'Eşleşme', I.link],
    ['harcama', '/g/harcama', 'Mali İşler', I.tl], ['dashboard', '/g/dashboard', 'Dashboard', I.chart]];
  /* ---------------- roller: bu cihazda uygulama kime göre açılsın (üç rol, 1.0.84) ----------------
   * Birim Yöneticisi (varsayılan; iç adı 'koordinator', eski adı Koordinatör): bütün bölümler ve sayfalar. Personel: kısıtlı ve kişisel
   * görünüm (aşağıda, erisim). Genel Müdürlük: Türkiye geneli ekranları (ortak klasörden). Eski Bölge Birim Yöneticisi rolü ('yonetici')
   * kaldırıldı: o cihaz Birim Yöneticisi olarak açılır (rolAl); ayın özeti Dashboard › Mihmandarlık › Ayın Özeti’ndedir. Rol, personelin adı ve
   * rol şifresinin özeti bu cihazda saklanır, yedeğe girmez. */
  var ROL_KEY = 'donorTakip.rol', BEN_KEY = 'donorTakip.ben';
  var ROLLER = [['koordinator', 'Birim Yöneticisi', 'Bütün bölümler ve sayfalar; personel görünümünü ve rol şifresini yönetir'], ['personel', 'Personel', 'Kendine atanan işler ve görevler, eşleşme, donör kayıt ve arşiv, yalnız kendi mesaisi'],
    ['koordinasyon', 'Koordinasyon Birimi', 'Üç birim birlikte: Eşleşme, Mihmandarlık, Mali İşler (Personel Mesai yok) ve 18 bölgenin haritası. Kayıtları bölgeninkinden ayrıdır'],
    ['koor-es', 'Koordinasyon · Eşleşme', 'Koordinasyon Eşleşme birimi: yalnız Eşleşme bölümü ve 18 bölgenin haritası'],
    ['koor-mih', 'Koordinasyon · Mihmandarlık', 'Koordinasyon Mihmandarlık birimi: yalnız Mihmandarlık bölümü ve 18 bölgenin haritası'],
    ['koor-mali', 'Koordinasyon · Mali İşler', 'Koordinasyon Mali İşler birimi: yalnız Mali İşler bölümü ve 18 bölgenin haritası'],
    ['genel', 'Genel Müdürlük', 'Türkiye geneli: Genel Müdürlük Excel dosyalarından yönetici özeti, bölge karnesi, eşleşme, mihmandarlık, mali işler ve uyarılar']];
  // Koordinasyon rolleri (1.0.88): ayrı veri profilinde çalışır (PROFIL 'koor'); ana sayfa ve sekmeler Birim Yöneticisi’ninki gibidir (ROL_SEKME’de
  // yoktur), Personel Mesai kapalıdır, ana sayfada 18 bölgenin haritası vardır. 'koordinasyon' üç birimi birlikte görür; birim rolleri
  // ('koor-es', 'koor-mih', 'koor-mali') yalnız kendi bölümünü (ve Dashboard’da kendi istatistiklerini), haritayı ve Ayarlar’ı görür.
  var ROL_GECERLI = { personel: 1, koordinasyon: 1, 'koor-es': 1, 'koor-mih': 1, 'koor-mali': 1, genel: 1 }, KOOR_KAPALI = [/^\/mesai(\/|$)/, /^\/g\/mesai$/];
  var KOOR_BIRIM = { koordinasyon: '', 'koor-es': 'eslesme', 'koor-mih': 'mihmandarlik', 'koor-mali': 'harcama' }, KOOR_AD = { eslesme: 'Eşleşme', mihmandarlik: 'Mihmandarlık', harcama: 'Mali İşler' };
  var KOOR_GM = { eslesme: 'es', mihmandarlik: 'mih', harcama: 'mali' }, KOOR_GMSAYFA = { eslesme: 'eslesme', mihmandarlik: 'surec', harcama: 'mali' };
  var KOOR_DASH = { genel: 'mihmandarlik', surec: 'mihmandarlik', personel: 'mihmandarlik', eslesme: 'eslesme', harcama: 'harcama', raporlar: '*' };
  var KOOR_RAPOR = { eslesme: ['eslesme', 'nakil'], harcama: ['harcama', 'yemek', 'dli'] };   // öbür raporlar Mihmandarlık’ındır
  var KOOR_ORTAK = [/^\/$/, /^\/ayarlar(\/|$)/, /^\/arsiv\/kilavuz$/, /^\/gm\/(bolgeler|veri)$/, /^\/gm\/bolge\/.+/, /^\/turkiye(\/|$)/];
  function koorMu() { return Object.prototype.hasOwnProperty.call(KOOR_BIRIM, rol); }
  function koorBirim() { return koorMu() ? KOOR_BIRIM[rol] : ''; }
  function koorRaporAcik(tur) {
    var b = koorBirim(); if (!b) return true;
    if (KOOR_RAPOR[b]) return KOOR_RAPOR[b].indexOf(tur) >= 0;
    return KOOR_RAPOR.eslesme.indexOf(tur) < 0 && KOOR_RAPOR.harcama.indexOf(tur) < 0;
  }
  var ROL_SEKME = {
    personel: [['home', '/', 'Bugün', I.bugun], ['gorevler', '/gorevlerim', 'Görevlerim', I.cal], ['eslesme', '/g/eslesme', 'Eşleşme', I.link], ['donorler', '/donorler', 'Donörler', I.users], ['mesai', '/mesai', 'Mesaim', I.clock]],
    genel: [['home', '/', 'Türkiye', I.chart], ['bolgeler', '/gm/bolgeler', 'Bölgeler', I.grid], ['eslesme', '/gm/eslesme', 'Eşleşme', I.link], ['surec', '/gm/surec', 'Mihmandarlık', I.users], ['mali', '/gm/mali', 'Mali', I.tl]]
  };
  // kayıtlı rol artık yoksa (1.0.84’te kalkan 'yonetici') kayıt silinir: cihaz Birim Yöneticisi olarak açılır
  function rolAl() { try { var r = localStorage.getItem(ROL_KEY); if (r && !ROL_GECERLI[r]) localStorage.removeItem(ROL_KEY); return ROL_GECERLI[r] ? r : 'koordinator'; } catch (e) { return 'koordinator'; } }
  var rol = rolAl();
  function rolAd(k) { var r = ROLLER.filter(function (z) { return z[0] === k; })[0]; return r ? r[1] : ''; }
  function benAl() { try { return localStorage.getItem(BEN_KEY) || ''; } catch (e) { return ''; } }
  // görevin kişisi (iki kişi “A / B” yazılabilir) bu cihazdaki personel mi
  function benimMi(kim) { var b = benAl(); return !!b && S(kim).split(/\s*[\/,;]\s*/).some(function (p) { return eqi(p, b); }); }
  /* ---------------- Personel rolü: kısıtlı ve kişisel görünüm (1.0.83) ----------------
   * Personel yalnız şunları görür: EŞLEŞME (personel bazlı istatistik hariç); DONÖR KAYIT VE ARŞİV (donör kayıt,
   * donör ve hasta kartları, donör raporu); kendine atanan işler ve görevler (Bugün, Görevlerim) ve yalnız kendi mesaisi.
   * Kapalı sayfa menüde, aramada ve bölüm sayfalarında görünmez; adresle açılırsa “Bu sayfa Personel görünümünde kapalı” gelir.
   * Mali bilgiler (donör harcaması, yemek kartı), toplu veri aktarma, yedek, sabah tablosu ve Power BI kapalıdır; görev ataması
   * değiştirilemez. Gelen Çalışma Programı alınabilir (atamalar güncellensin). Kısıt görünümdedir: veri bu cihazda olduğu gibi durur. */
  var PERS_ACIK = [/^\/$/, /^\/gorevlerim$/, /^\/bolumler$/, /^\/ayarlar$/, /^\/arsiv\/kilavuz$/, /^\/plan\/al$/,
    /^\/g\/eslesme$/, /^\/es(\/.*)?$/, /^\/g\/arsiv$/, /^\/donorler$/, /^\/donor\/.+/, /^\/kartlar$/, /^\/kart\/.+/, /^\/kartno\/.+/,
    /^\/hastalar$/, /^\/hasta\/.+/, /^\/arsiv\/rapor$/, /^\/mesai(\/(gun|hafta|aylik|donem|kisi|gorev)(\/.*)?)?$/];
  var PERS_KAPALI = [/^\/es\/personel(\/|$)/];
  function personelMi() { return rol === 'personel'; }
  function erisim(yol) {
    if (koorMu()) {
      var ky = S(yol || '/').split('?')[0].replace(/\/+$/, '') || '/', kb = KOOR_BIRIM[rol];
      // Koordinasyon’da bölüm = birimin Türkiye tablosu (/kt/es, /kt/mih, /kt/mali); bölge biçimindeki bölümler (donör kayıt, planlama,
      // bölge eşleşme tablosu, donör harcaması, mesai) bu rollerde yoktur. Birim rolü yalnız kendi tablosunu ve kendi istatistiğini görür.
      if (/^\/kt(\/|$)/.test(ky)) { var kt = ky.split('/')[2] || ''; return (kt === 'es' || kt === 'mih' || kt === 'mali') && (!kb || KOOR_GM[kb] === kt); }
      if (KOOR_ORTAK.some(function (r) { return r.test(ky); })) return true;
      if (/^\/gm(\/|$)/.test(ky)) return !kb || ky === '/gm/' + KOOR_GMSAYFA[kb];
      return false;
    }
    yol = S(yol || '/').split('?')[0].replace(/\/+$/, '') || '/';
    if (/^\/kt(\/|$)/.test(yol)) return false;   // Türkiye kayıt tabloları yalnız Koordinasyon rollerinde
    if (rol !== 'personel') return true;
    if (PERS_KAPALI.some(function (r) { return r.test(yol); })) return false;
    return PERS_ACIK.some(function (r) { return r.test(yol); });
  }
  // Personel’in adı: bu cihazda seçilen ve personel listesinde olan ad (yoksa boş)
  function benGecerli() {
    var b = benAl(), L = state && state.lists && state.lists.personel || [], i;
    if (!b) return '';
    for (i = 0; i < L.length; i++) if (eqi(L[i], b)) return L[i];
    return '';
  }
  // Personel’e atanmış görevler (sabah-akşam aşısında ikinci kişi de); sayfalar ve bildirimler yalnız bunları kullanır
  function benimHavuz() {
    var b = benGecerli();
    if (!b) return [];
    return pool.filter(function (t) {
      var x = D[t.i];
      return benimMi(t.pers) || (t.slot >= 2 && t.slot <= 5 && x && x.sabahAksam && !DT.asiAyri(x, t.slot + 7) && benimMi(x.pers[t.slot + 7]));
    });
  }
  /* rol kilidi: birim yöneticisi şifre koyarsa Personel görünümünden çıkmak ve adı değiştirmek şifre ister. Şifre hiçbir yere yazılmaz;
   * cihazda yalnız tuzlu ve çok turlu özeti durur (SHA-256, 16 bayt tuz, 4000 tur). Kurulumda bir kez gösterilen kurtarma kodu da açar.
   * 5 yanlış denemede 30 sn bekleme; her 5 yanlışta ikiye katlanır (en çok 15 dk). Kilit görünümü sınırlar, veriyi şifrelemez. */
  var KILIT_KEY = 'donorTakip.rolKilit', KILIT_TUR = 4000;
  function kilitAl() { try { var o = JSON.parse(localStorage.getItem(KILIT_KEY) || 'null'); return o && o.ozet && o.tuz ? o : null; } catch (e) { return null; } }
  function kilitVar() { return !!kilitAl(); }
  function kilitRastgele(n) {
    var u = new Uint8Array(n), i;
    try { crypto.getRandomValues(u); } catch (e) { for (i = 0; i < n; i++) u[i] = Math.floor(Math.random() * 256); }
    return u;
  }
  function kilitHex(u) { return Array.prototype.map.call(u, function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  function kilitOzet(sir, tuz) { var x = VD.sha256(tuz + ':' + sir); for (var i = 1; i < KILIT_TUR; i++) x = VD.sha256(x + tuz); return x; }
  function kodSade(k) { return S(k).toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function kurtarmaUret() {
    var A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = kilitRastgele(12), o = '';
    for (var i = 0; i < 12; i++) { o += A.charAt(r[i] % A.length); if (i === 3 || i === 7) o += '-'; }
    return o;
  }
  // şifreyi koyar; kurtarma kodunu döndürür (yalnız bir kez gösterilir)
  function kilitKur(pin) {
    var tuz = kilitHex(kilitRastgele(16)), kt = kilitHex(kilitRastgele(16)), kod = kurtarmaUret();
    localStorage.setItem(KILIT_KEY, JSON.stringify({ v: 1, tuz: tuz, ozet: kilitOzet(S(pin), tuz), kTuz: kt, kOzet: kilitOzet(kodSade(kod), kt), d: { n: 0, bit: 0 } }));
    return kod;
  }
  function kilitKaldir() { try { localStorage.removeItem(KILIT_KEY); } catch (e) { /* yok */ } }
  function kilitBekleme() { var o = kilitAl(); return o && o.d && o.d.bit > Date.now() ? Math.ceil((o.d.bit - Date.now()) / 1000) : 0; }
  // şifre ya da kurtarma kodu doğru mu; yanlışsa sayaç artar
  function kilitDene(giris) {
    var o = kilitAl();
    if (!o) return true;
    if (kilitBekleme()) return false;
    var g = S(giris).trim(), dogru = /^\d{4,8}$/.test(g) && kilitOzet(g, o.tuz) === o.ozet;
    if (!dogru && o.kTuz && kodSade(g).length === 12) dogru = kilitOzet(kodSade(g), o.kTuz) === o.kOzet;
    o.d = o.d || { n: 0, bit: 0 };
    if (dogru) o.d = { n: 0, bit: 0 };
    else { o.d.n++; if (o.d.n % 5 === 0) o.d.bit = Date.now() + Math.min(900, 30 * Math.pow(2, o.d.n / 5 - 1)) * 1000; }
    try { localStorage.setItem(KILIT_KEY, JSON.stringify(o)); } catch (e) { /* yok */ }
    return dogru;
  }
  function sekmeler() {
    if (ROL_SEKME[rol]) return ROL_SEKME[rol];
    return koorMu() ? koorSekme() : TABS;
  }
  // Koordinasyon: Ana Sayfa, Türkiye tabloları (birim rolünde yalnız kendisininki ve istatistiği) ve 18 bölge
  function koorSekme() {
    var b = koorBirim(), T = [['home', '/', 'Ana Sayfa', I.home]];
    if (!b || b === 'eslesme') T.push(['eslesme', '/kt/es', 'Eşleşme', I.link]);
    if (!b || b === 'mihmandarlik') T.push(['mihmandarlik', '/kt/mih', 'Mihmandarlık', I.users]);
    if (!b || b === 'harcama') T.push(['harcama', '/kt/mali', 'Mali İşler', I.tl]);
    if (b) T.push(['dashboard', '/gm/' + KOOR_GMSAYFA[b], 'İstatistik', I.chart]);
    return T.concat([['bolgeler', '/gm/bolgeler', '18 Bölge', I.grid]]);
  }
  // seçili alt sekme: Birim Yöneticisi’nde bölüm; Personel ve Genel Müdürlük’te sekmenin sayfası, geri kalan her yer ana sayfa
  function sekmeSec(yol, gk) {
    if (koorMu()) {
      var km = /^\/kt\/(es|mih|mali)(\/|$)/.exec(yol);
      if (km) return { es: 'eslesme', mih: 'mihmandarlik', mali: 'harcama' }[km[1]];
      if (koorBirim() && yol === '/gm/' + KOOR_GMSAYFA[koorBirim()]) return 'dashboard';
      return /^\/(gm|turkiye)(\/|$)/.test(yol) ? 'bolgeler' : 'home';
    }
    if (!ROL_SEKME[rol]) return gk === 'arsiv' ? 'home' : topOf(gk) || 'home';   // Donör Kayıt ve Arşiv Ana Sayfa’nın bölümüdür
    if (yol === '/' || yol === '/ayarlar') return 'home';   // Ayarlar ana sayfadaki dişliden açılır
    if (rol === 'genel') {
      var tp = /^\/gm(\/|$)/.test(yol) ? yol.split('/')[2] || '' : '';
      return tp === 'bolge' ? 'bolgeler' : ['bolgeler', 'eslesme', 'surec', 'mali'].indexOf(tp) >= 0 ? tp : 'home';
    }
    if (rol === 'personel') {
      if (/^\/gorevlerim(\/|$)/.test(yol)) return 'gorevler';
      if (/^\/(g\/eslesme|es)(\/|$)/.test(yol)) return 'eslesme';
      if (/^\/(donorler|donor|kartlar|kart|kartno|hastalar|hasta|g\/arsiv|arsiv\/rapor)(\/|$)/.test(yol)) return 'donorler';
      if (/^\/mesai(\/|$)/.test(yol)) return 'mesai';
      return 'home';
    }
    return 'home';
  }
  function sekmeleriKur() {
    $('#tabs').innerHTML = '<div class="in">' + sekmeler().map(function (t) {
      return '<button data-tab="' + t[0] + '" data-h="' + t[1] + '"><span class="pill">' + t[3] + '</span>' + t[2] + '</button>';
    }).join('') + '</div>';
  }
  function groupSeg(key, cur) {
    var db = dashBaslik(cur);
    if (db) return dashSeg(db, cur);
    if (AYAR_SAYFA[cur]) return '';                // Ayarlar'dan açılan sayfa
    var bb = birlesikOf(cur);
    if (bb) key = bb.grup;                          // sekme başka bölümden gelmiş olabilir (Taşıma Kayıtları)
    var L = GROUPS[key].pages.filter(function (pg) { return !pg[3] && erisim(pg[0]); });
    if (L.length < 2 && !bb) return '';   // tek sayfası kalan bölümde (Gün İçi Takip) düğme sırası yok
    var o = '<div class="seg">' + L.map(function (pg) {
      var on = pg[0] === cur || (bb && pg[0] === bb.sayfalar[0][0]);
      return '<button class="' + (on ? 'on' : '') + '" data-act="goto" data-h="' + pg[0] + '" data-replace="1">' + h(pg[1]) + '</button>';
    }).join('') + '</div>';
    if (bb) o += '<div class="seg sub dsub">' + bb.sayfalar.filter(function (s) { return erisim(s[0]); }).map(function (s) {
      return '<button class="' + (s[0] === cur ? 'on' : '') + '" data-act="goto" data-h="' + s[0] + '" data-replace="1">' + h(s[1]) + '</button>';
    }).join('') + '</div>';
    return o;
  }
  // istatistik sayfalarının üstü: altı başlık, altında başlığın sayfaları
  function dashSeg(db, cur) {
    // Personel’de yalnız açık başlıklar ve sayfalar (Eşleşme istatistikleri; personel bazlısı hariç)
    var DA = DASH.filter(function (d) { return erisim(d.sayfalar[0][0]); }), SY = db.sayfalar.filter(function (s) { return erisim(s[0]); });
    var o = DA.length < 2 ? '' : '<div class="seg dseg">' + DA.map(function (d) {
      return '<button class="' + (d === db ? 'on' : '') + '" data-act="goto" data-h="' + d.sayfalar[0][0] + '" data-replace="1">' + h(d.ad) + '</button>';
    }).join('') + '</div>';
    if (SY.length > 1) o += '<div class="seg sub dsub">' + SY.map(function (s) {
      return '<button class="' + (s[0] === cur || cur.indexOf(s[0] + '/') === 0 ? 'on' : '') + '" data-act="goto" data-h="' + s[0] + '" data-replace="1">' + h(s[1]) + '</button>';
    }).join('') + '</div>';
    return o;
  }

  var grfCizim = 0;
  function render(keepScroll) {
    var p = route(), out;
    var top = keepScroll ? view.scrollTop : null;
    try {
      if (!erisim('/' + p.join('/'))) out = scrKapali();
      else if (p.length === 0) out = rol === 'personel' ? scrBugun() : rol === 'genel' ? scrGm('') : scrHome();
      else if (p[0] === 'dash' && p[1] === 'ozet') out = scrOzet();
      else if (p[0] === 'gorevlerim') out = scrGorevlerim();
      else if (p[0] === 'turkiye') out = scrTurkiye(p[1] || '', p[2]);
      else if (p[0] === 'gm') out = scrGm(p[1] || '', p[2]);
      else if (p[0] === 'kt') out = scrKt(p[1] || '', p[2] || '', p[3], p[4]);
      else if (p[0] === 'bolumler') out = scrBolumler();
      else if (p[0] === 'mihmandarlik') out = scrMihmandarlik();
      else if (p[0] === 'gunici') out = p[1] === 'istatistik' ? scrGiIstatistik() : scrGunIci();
      else if (p[0] === 'g' && p[1] === 'eslesme') out = scrEsHome();
      else if (p[0] === 'es') out = scrEs(p[1], p[2], p[3]);
      else if (p[0] === 'mesai') out = scrMs(p[1], p[2], p[3]);
      else if (p[0] === 'g' && GROUPS[p[1]]) out = scrGroup(p[1]);
      else if (p[0] === 'arsiv' && p[1] === 'rapor') out = scrRapor();
      else if (p[0] === 'arsiv' && p[1] === 'kilavuz') out = scrKilavuz();
      else if (p[0] === 'arsiv' && p[1] === 'kapanis') out = scrKapanis();
      else if (p[0] === 'arsiv' && p[1] === 'gorev') out = scrGorev();
      else if (p[0] === 'arsiv' && p[1] === 'tasima') out = scrTasimaKayit();
      else if (p[0] === 'arsiv' && p[1] === 'denetim') out = scrDenetim();
      else if (p[0] === 'arsiv' && p[1] === 'degisiklik') out = scrDegisiklik(p[2] || null);
      else if (p[0] === 'arsiv' && p[1] === 'oztest') out = scrOzTest();
      else if (p[0] === 'dash' && p[1] === 'isyuku') out = scrIsYuku();
      else if (p[0] === 'dash' && p[1] === 'tasima') out = scrTasimaIst();
      else if (p[0] === 'dash' && p[1] === 'asidis') out = scrAsiDis();
      else if (p[0] === 'dash' && p[1] === 'sonizlem') out = scrSonIzlemIst();
      else if (p[0] === 'dash' && p[1] === 'asamalar') out = scrAsamalar();
      else if (p[0] === 'dash' && p[1] === 'durma') out = scrDurma();
      else if (p[0] === 'dash' && p[1] === 'dli') out = scrDliOdeme();
      else if (p[0] === 'dash' && p[1] === 'surecharcama') out = scrSurecHarcama();
      else if (p[0] === 'dash' && p[1] === 'raporlar') out = scrRaporlar();
      else if (p[0] === 'harcama' && p[1] === 'veri') out = scrVeriAl();
      else if (p[0] === 'harcama' && p[1] === 'kayitlar') out = scrHrKayit();
      else if (p[0] === 'harcama' && p[1] === 'donorler') out = scrHrDonor();
      else if (p[0] === 'harcama' && p[1] === 'yemek') out = scrYemek();
      else if (p[0] === 'harcama') out = scrHarcama();
      else if (p[0] === 'donorler') out = scrDonors();
      else if (p[0] === 'kartlar') out = scrKartlar();
      else if (p[0] === 'kart' && p[1]) out = scrKart(p[1]);
      else if (p[0] === 'kartno' && p[1]) out = scrKartNo(p[1]);
      else if (p[0] === 'hastalar') out = scrHastalar();
      else if (p[0] === 'hasta' && p[1]) out = scrHasta(yolCoz(p[1]));
      else if (p[0] === 'donor' && p[1] === 'yeni') out = scrDonorForm(null);
      else if (p[0] === 'donor' && p[2] === 'duzenle') out = scrDonorForm(p[1]);
      else if (p[0] === 'donor') out = scrDonor(p[1]);
      else if (p[0] === 'plan') out = scrPlan(p[1] || 'takvim');
      else if (p[0] === 'takip') out = scrTakip(p[1] || 'saglik');
      else if (p[0] === 'dashboard') out = scrDash();
      else if (p[0] === 'ayarlar' && p[1] === 'listeler') out = scrLists();
      else if (p[0] === 'ayarlar' && p[1] === 'merkez') out = scrMerkez();
      else if (p[0] === 'ayarlar') out = scrSettings();
      else out = scrHome();
    } catch (e) {
      console.error(e);
      out = { title: 'Hata', html: '<div class="page"><div class="card pad"><b>Bir hata oluştu.</b><div class="small muted">' + h(e.message) + '</div></div></div>' };
    }
    var gk = out.kapali ? null : groupOf('/' + p.join('/')), G = gk === 'mihmandarlik' ? MIH : gk ? GROUPS[gk] : null;   // kapalı sayfa: nötr renk
    // bölümün renkleri: ana, canlı, orta, derin tonlar; sayfa zeminindeki hafif renk ışığı
    var kst = document.documentElement.style, GT = tonlar(G ? G.renk : NAVY);
    kst.setProperty('--g', GT.bc); kst.setProperty('--g1', GT.b1); kst.setProperty('--gm', GT.bm); kst.setProperty('--g2', GT.b2);
    kst.setProperty('--g-isik', renkRgba(GT.b1, 0.16)); kst.setProperty('--g-isik2', renkRgba(GT.bc, 0.07));
    kst.setProperty('--g-soft', G ? G.acik : '#E8EEF6');
    $('#title').textContent = out.title; sonBaslik = out.title;
    // geri düğmesi: Ana Sayfa ve alt sekmelerdeki bölüm sayfaları dışında
    var yol = '/' + p.join('/');
    var kok = p.length === 0 || p[0] === 'mihmandarlik' || (p[0] === 'g' && MIH.gruplar.indexOf(p[1]) < 0 && p[1] !== 'arsiv') || p[0] === 'bolumler' ||
      ((!!ROL_SEKME[rol] || !!koorBirim()) && sekmeler().some(function (s) { return s[1] === yol; }));
    $('#btnBack').hidden = !(out.back || !kok);
    $('#topActions').innerHTML = out.actions || '';
    ipucuGizle();
    view.innerHTML = out.html;
    // vitrinli sayfa: üst çubuk vitrinin renginde düz olur (bölüm sayfasında vitrin bölümün renginde)
    var vt = view.querySelector('.page > .evbas:first-child, .page > .ghead:first-child');
    document.documentElement.classList.toggle('vitrin', !!vt);
    kst.setProperty('--vt', (vt && vt.style.getPropertyValue('--bc')) || '');
    etiketBagla(view);
    var cizimNo = ++grfCizim;
    requestAnimationFrame(function () { if (cizimNo !== grfCizim) return; var st = view.scrollTop; if (grafikOlcekle()) view.scrollTop = st; });
    // sayfa düğmeleri satırında seçili düğme görünür olsun
    view.querySelectorAll('.seg').forEach(function (sg) { var b = sg.querySelector('button.on'); if (b && b.offsetLeft + b.offsetWidth > sg.clientWidth) sg.scrollLeft = b.offsetLeft - 12; });
    var tab = sekmeSec(yol, gk);
    $('#tabs').querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === tab); });
    view.scrollTop = top != null ? top : (ui.scroll[location.hash] || 0);
    if (out.after) out.after();
  }

  /* ---------------- ortak parçalar ---------------- */
  function persOptions(sel, emptyLabel) {
    var o = emptyLabel != null ? '<option value="">' + h(emptyLabel) + '</option>' : '';
    state.lists.personel.forEach(function (p) { o += '<option' + (eqi(p, sel) ? ' selected' : '') + '>' + h(p) + '</option>'; });
    return o;
  }
  function listOptions(list, sel, emptyLabel) {
    var found = false, o = '<option value="">' + h(emptyLabel || '— seçin —') + '</option>';
    list.forEach(function (v) { var on = eqi(v, sel); if (on) found = true; o += '<option' + (on ? ' selected' : '') + '>' + h(v) + '</option>'; });
    if (sel && !found) o += '<option selected>' + h(sel) + '</option>';
    return o;
  }
  function durumCls(s) {
    if (!s) return 'p-grey';
    if (s.indexOf('Süreç durdu') === 0) return 'p-grey';
    if (s === 'Toplama yapıldı') return 'p-top';
    if (s === 'Aşı sürecinde') return 'p-asi';
    if (s === 'Toplama planlandı') return 'p-tas';
    if (s.indexOf('Sağlık') === 0) return 'p-sk';
    return 'p-pri';
  }
  function kindName(k) { return { sk: 'Sağlık kontrolü', asi: 'Aşı', top: 'Toplama', tas: 'Ürün taşıma', yat: 'Hastane yatış' }[k]; }
  function asiDisYazi(x) { return DT.asiDisYazi(x); }
  // Donör formunda şehir dışındaki dozlar (kutucuklar) ve açıklama
  function asiDisKutu(x, d) {
    if (!d.asiDis) return '';
    var dz = DT.asiDozlari(x), a = x.asiDis || {};
    if (!dz.length) return '<div class="calc">' + (x.kem || x.asiYok ? 'Bu donörde aşı yok' : 'Toplama tarihi girilince aşı dozları seçilir') + '</div>';
    var ov = state.overrides || {}, k1 = d.id + '|1';
    var sk = Object.prototype.hasOwnProperty.call(ov, k1) ? S(ov[k1]) : S(d.personel), ifade = DT.xtrim(state.lists.prog.AsiTakip) || 'AŞI TAKİP';
    return '<div class="dozlar">' + dz.map(function (z) {
      var on = !!a[z.slot];
      return '<label class="doz' + (on ? ' on' : '') + '"><input type="checkbox" data-doz="' + z.slot + '"' + (on ? ' checked' : '') + '><span>' + h((z.gun ? z.gun + '. gün · ' : '') + DT.fmtShort(z.date)) + '</span><b>' + h(z.ad) + '</b></label>';
    }).join('') + '</div><div class="hint">İşaretli dozlar şehir dışında yapılır: Çalışma Programı’nda sağlık kontrolüne bakan personelin (' + h(sk || 'atanmamış') + ') altında günde tek satır “' + h(ifade) + '” yazılır. ' +
      'İşaretsizler ' + h(DT.ilDe()) + ' yapılır.' + (x.sabahAksam ? ' Sabah-akşam hastanelerinde toplamadan önceki akşamın aşısı ve toplama günü aşısı işaretli gelmez.' : '') + '</div>';
  }
  function asiBirlesik(x, t) { return t.slot >= 2 && t.slot <= 5 && x.sabahAksam && !DT.asiAyri(x, t.slot + 7); }
  function taskTitle(x, t) {
    if (asiBirlesik(x, t)) return t.dis ? 'AŞI TAKİP (' + t.gun + '. gün) · ŞEHİR DIŞI' : 'AŞI (' + t.gun + '. gün) · SABAH-AKŞAM';
    if (t.slot === 7) return 'ÜRÜN TAŞIMA · ' + t.islem;
    return t.islem;
  }
  function taskSlots(x, t) { return asiBirlesik(x, t) ? [t.slot, t.slot + 7] : [t.slot]; }
  function whoBtn(x, t) {
    if (t.slot === 7 && t.yd) return '<span class="who" title="Yurt dışı ürünü personel taşımaz">Yurt dışı</span>';
    var slots = taskSlots(x, t);
    var names = slots.map(function (s) { return x.pers[s] || ''; });
    var label = names[0] || '';
    if (slots.length === 2 && names[1] !== names[0]) label = (names[0] || '—') + ' / ' + (names[1] || '—');
    var ov = slots.some(function (s) { return x.persOverridden[s]; });
    var none = !names[0] && !(slots.length === 2 && names[1]);
    if (personelMi()) return '<span class="who ro' + (none ? ' none' : '') + '">' + h(none ? 'Atanmamış' : label) + '</span>';   // Personel atamayı değiştiremez
    return '<button class="who' + (none ? ' none' : '') + (ov ? ' ov' : '') + '" data-act="pick" data-id="' + h(x.d.id) + '" data-slots="' + slots.join(',') + '">' + h(none ? 'Ata' : label) + '</button>';
  }
  function taskCard(t, showDate, ek) {
    var x = D[t.i], d = x.d;
    var l2 = t.slot === 7 ? (S(d.hk) ? d.hk + ' · ' : '') + S(d.ad) + ' · ' + (x.sehir || '') : (S(d.hk) ? d.hk + ' · ' : '') + S(d.ad);
    var l3 = t.slot === 7 ? S(d.bolge) + (DT.xtrim(d.bolgePers) && !t.yd ? ' · ' + DT.bolgePersYazi(d.bolgePers) : '') : S(d.hastane) + (S(d.tel) ? ' · ' + d.tel : '');
    return '<div class="task"><div class="bar k-' + t.kind + '"></div><div class="b" data-act="donor" data-id="' + h(d.id) + '">' +
      '<div class="l1">' + (showDate ? '<span class="muted">' + h(DT.fmtShort(t.date)) + ' · </span>' : '') + h(taskTitle(x, t)) + (ek || '') + '</div>' +
      '<div class="l2">' + h(l2) + '</div><div class="l3">' + h(l3) + '</div></div>' + whoBtn(x, t) + '</div>';
  }
  function emptyBox(title, text) { return '<div class="empty"><b>' + h(title) + '</b>' + h(text || '') + '</div>'; }
  function noDataCard() {
    return '<div class="card pad"><h2>Başlamak için verilerinizi aktarın</h2><div class="small muted" style="margin-bottom:12px">Donör Takip Excel dosyanızı (.xlsx) seçin; donörler, listeler ve haftalık programda seçtiğiniz personel atamaları uygulamaya aktarılır. Veriler yalnızca bu telefonda saklanır.</div>' +
      '<div class="btns"><button class="btn pri" data-act="import">' + I.up + 'Excel dosyası seç</button><button class="btn" data-act="newDonor">' + I.plus + 'Elle ekle</button></div></div>';
  }

  /* ---------------- Ana sayfa: EŞLEŞME · MİHMANDARLIK · MALİ İŞLER · PERSONEL MESAİ · DASHBOARD ---------------- */
  // son izlem: bugün yapılacak ya da bekleyen görev sayısı (görüşme günü gelen, son izlemi geçip paylaşılmayan / arşivlenmeyen)
  function izBekleyen() { return DT.listIzlem(state, D, today, '').reduce(function (a, r) { return a + r.bekleyen; }, 0); }
  function scrHome() {
    var t = today;
    var html = '<div class="page home"><div class="evbas"><img src="img/kizilay-amblem.png" alt="Türk Kızılay" width="453" height="505"><div class="evad">' + h(koorMu() ? (koorBirim() ? 'KOORDİNASYON · ' + upperTR(KOOR_AD[koorBirim()]) : 'KOORDİNASYON BİRİMİ') : upperTR(DT.MERKEZ.kod + ' ' + DT.MERKEZ.birim)) + '</div>' +
      '<div class="evtr">' + h(gunAd(t)) + ', ' + h(uzunTarih(t)) + (holMap[t] ? ' · <b>' + h(holMap[t]) + '</b>' : '') + '</div></div>';
    html += merkezUyari();
    if (koorMu()) html += gmAnaHarita() + ktAnaBtns() + '</div>';
    else html += (state.donors.length ? '' : noDataCard()) + anaBtns() + '</div>';
    return { title: 'Ana Sayfa', html: html, actions: '<button class="icon" data-act="goto" data-h="/ayarlar" aria-label="Ayarlar">' + I.gear + '</button>' };
  }
  // Ana Sayfa'daki altı bölüm düğmesi (Bölümler sayfasında da). Sıra telefonda ve bilgisayarda aynı:
  // Eşleşme, Mihmandarlık, Mali İşler, Personel Mesai, Donör Kayıt ve Arşiv (1.0.96), Dashboard.
  function anaBtns() {
    var t = today;
    var giU = giUyarilar().filter(function (it) { return it.sev >= 1; }).length;
    giSonSay = giU;
    var Y = DT.year(t), hY = hrows.reduce(function (a, o) { return a + (o.yil === Y ? o.tutar : 0); }, 0), yY = yrows.reduce(function (a, o) { return a + (DT.year(o.r.tarih) === Y ? o.tutar : 0); }, 0);
    var topY = D.filter(function (x) { return !x.stopped && x.d.top != null && x.d.top <= t && DT.year(x.d.top) === Y; }).length;
    // bölüm düğmesi: bölüm renginde; simge kutusu, ad, açıklama, canlı özet, sağ altta büyük soluk simge
    var btn = function (h0, renk, ikon, ad, alt, canli) {
      return '<button class="anabtn" style="' + renkStil(renk) + '" data-act="goto" data-h="' + h0 + '"><span class="wm" aria-hidden="true">' + ikon + '</span><span class="ai">' + ikon + '</span>' +
        '<span class="grow"><span class="gt">' + h(ad) + '</span><span class="gs">' + h(alt) + '</span>' +
        (canli ? '<span class="gc">' + h(canli) + '</span>' : '') + '</span><span class="ar">' + I.right + '</span></button>';
    };
    // Mihmandarlık düğmesindeki canlı bilgi: yarın atanmamış görev, gün içi ilerleme ve uyarı
    var yarinG = DT.calendarTasks(pool, D, t + 1, t + 2, ''), atanmamis = yarinG.filter(function (k) { return !(k.slot === 7 && k.yd) && !D[k.i].pers[k.slot]; }).length;
    var gi = DT.gunIci(state, D, pool, t, giSimdi());
    var mihOzet = [atanmamis ? 'Yarın ' + atanmamis + ' görev atanmamış' : '', gi.items.length ? 'Gün içi ' + gi.ozet.tamam + '/' + gi.items.length + ' iş tamamlandı' : '', giU ? giU + ' gün içi uyarı' : ''].filter(Boolean).join(' · ');
    // rolün göremediği bölümün düğmesi çıkmaz (Koordinasyon birim rolleri yalnız kendi bölümünü görür)
    return '<div class="anabtns">' +
      (!erisim('/g/eslesme') ? '' : btn('/g/eslesme', GROUPS.eslesme.renk, I.link, GROUPS.eslesme.ad, 'Kök hücre eşleşmeleri ve devirler', !esData ? 'Yükleniyor…' : !esData.kayitlar.length ? 'Eşleşme tablosunu yükleyin' :
        (function () { var R = esStats(), j = R.Y.indexOf(Y), kn = esKontrolSay(); return Y + ': ' + num(j >= 0 ? R.yillikTop.v[j] : 0) + ' eşleşme' + (kn ? ' · ' + kn + ' kontrol uyarısı' : ''); })())) +
      (!erisim('/mihmandarlik') ? '' : btn('/mihmandarlik', MIH.renk, I.users, MIH.ad, 'Planlama, takip, gün içi takip', mihOzet)) +
      (!erisim('/g/harcama') ? '' : btn('/g/harcama', GROUPS.harcama.renk, I.tl, GROUPS.harcama.ad, 'Donör harcaması ve yemek kartı', Y + ': ' + tl(hY) + ' harcama · ' + tl(yY) + ' yemek kartı')) +
      (erisim('/mesai') ? btn('/mesai', GROUPS.mesai.renk, I.clock, GROUPS.mesai.ad, 'Fazla mesai, haftalık ve aylık takip, görevlendirme', msCanli()) : '') +
      (!erisim('/g/arsiv') ? '' : btn('/g/arsiv', GROUPS.arsiv.renk, I.doc, GROUPS.arsiv.ad, 'Donör kayıtları, donör ve hasta kartları, raporlar, arşiv',
        state.donors.length ? num(state.donors.length) + ' donör kaydı' + (topY ? ' · ' + Y + ': ' + topY + ' toplama' : '') : 'Donör tablosunu yükleyin')) +
      btn('/g/dashboard', GROUPS.dashboard.renk, I.chart, GROUPS.dashboard.ad, koorBirim() ? KOOR_AD[koorBirim()] + ' istatistikleri ve raporlar' : 'Bütün istatistikler ve raporlar', erisim('/dashboard') ? Y + ': ' + topY + ' toplama gerçekleşti' : '') + '</div>';
  }
  function ayarDugmesi() { return '<button class="icon" data-act="goto" data-h="/ayarlar" aria-label="Ayarlar">' + I.gear + '</button>'; }
  /* ---------------- BÖLÜMLER: bütün bölümler (Birim Yöneticisi’nin Ana Sayfa’sı); Personel’de yalnız açık bölümler ---------------- */
  function scrBolumler() {
    if (personelMi()) return scrPersBolumler();
    var tgb = '<div class="anabtns"><button class="anabtn" style="' + renkStil(TG_RENK) + '" data-act="goto" data-h="/gm"><span class="wm" aria-hidden="true">' + I.chart + '</span><span class="ai">' + I.chart + '</span>' +
      '<span class="grow"><span class="gt">TÜRKİYE GENELİ</span><span class="gs">' + (gmVar() ? 'Genel Müdürlük verisi: yönetici özeti, bölge karnesi, uyarılar' : 'Bütün bölge kan merkezleri: özet, karşılaştırma, Power BI') + '</span></span><span class="ar">' + I.right + '</span></button></div>';
    var html = '<div class="page home">' + gBaslik(NAVY, I.grid, 'BÜTÜN BÖLÜMLER', h(rolAd(rol)) + ' rolü · bütün bölümler ve sayfalar burada') + merkezUyari() + anaBtns() + tgb +
      '<div class="hint" style="margin:4px 4px 8px">Rol yalnız ana sayfayı ve alt sekmeleri değiştirir; hiçbir sayfa gizlenmez. Rolü Ayarlar › Kullanım’dan değiştirebilirsiniz.</div></div>';
    return { title: 'Bölümler', html: html, actions: ayarDugmesi() };
  }
  /* ---------------- BUGÜN: Personel rolünün ana sayfası ----------------
   * Günün işleri saat sırasıyla tek listede: aşı, sağlık kontrolü, toplama, ürün taşıma (Gün İçi Takip satırları, düğmeleriyle),
   * hastane yatış ve son izlem. Ayarlar’da ad seçildiyse ona atanan işler ayrı ve en üstte. Altta yarının işleri. */
  function scrBugun() {
    var t = today, ben = benGecerli(), gi = DT.gunIci(state, D, pool, t, giSimdi()), giL = giUyarilar();
    giSonSay = giL.filter(function (it) { return it.sev >= 1; }).length;
    var html = '<div class="page home">' + gBaslik(MIH.renk, I.bugun, 'BUGÜN', h(gunAd(t)) + ', ' + h(uzunTarih(t)) + (holMap[t] ? ' · <b>' + h(holMap[t]) + '</b>' : '') + (ben ? ' · ' + h(ben) : ''));
    if (!state.donors.length && !esYuklu()) html += '<div class="card pad"><h2>Bu cihazda henüz veri yok</h2><div class="small muted">Verileri birim yöneticiniz yükler (Personel görünümünde veri aktarma kapalıdır). Gelen Çalışma Programı’nı Görevlerim’den alabilirsiniz.</div></div>';
    if (!ben) return { title: 'Bugün', html: html + benSecKart() + '</div>', actions: ayarDugmesi() };
    var ilkSaat = function (it) { var m = null; it.btn.forEach(function (b) { if (b.plan != null && (m == null || b.plan < m)) m = b.plan; }); return m; };
    // yalnız bu kişiye atanan işler, saat sırasıyla: aşı, sağlık kontrolü, toplama ve taşıma (düğmeleriyle), hastane yatış, son izlem
    var isler = gi.items.filter(function (it) { return it.date === t && benimMi(it.pers); }).map(function (it) {
      var p = ilkSaat(it);
      return { s: p != null ? p : 1440 + DT.GI_SIRA.indexOf(it.tur), html: giSatir(it, true), bitti: it.durum === 'tamam' };
    });
    DT.calendarTasks(pool, D, t, t + 1, ben).forEach(function (k) { if (k.kind === 'yat') isler.push({ s: 1500, html: taskCard(k, false), bitti: false }); });
    DT.izlemTakvim(state, D, t, t + 1, ben).forEach(function (o) { isler.push({ s: 1600, html: izTakvimSatir(o), bitti: !!o.yapildi }); });
    isler.sort(function (a, b) { return a.s - b.s; });
    var bitti = isler.filter(function (r) { return r.bitti; }).length;
    html += giUyariKart(giL, false);
    html += '<div class="actions"><button class="btn newdonor" data-act="newDonor">' + I.plus + 'Yeni donör</button><button class="btn pdfbtn" data-act="pdfPick">' + I.up + 'PDF’ten donör</button></div>' +
      '<div class="btns"><button class="btn pdfbtn" data-act="mailDurum">' + I.mail + 'Mailden iptal / erteleme</button><button class="btn pdfbtn" data-act="goto" data-h="/mesai/gun">' + I.clock + 'Mesai saatim</button></div>';
    html += '<div class="sec-title">Size atanan işler<span class="cnt">' + bitti + ' / ' + isler.length + ' bitti</span></div>' +
      '<div class="card">' + (isler.length ? isler.map(function (r) { return r.html; }).join('') : emptyBox('Bugün size atanmış iş yok', 'Atamalar Çalışma Programı’ndan gelir.')) + '</div>';
    var yHtml = DT.calendarTasks(pool, D, t + 1, t + 2, ben).map(function (k) { return taskCard(k, false); })
      .concat(DT.izlemTakvim(state, D, t + 1, t + 2, ben).map(izTakvimSatir));
    html += '<div class="sec-title">Yarın size atanan<span class="cnt">' + yHtml.length + ' iş</span></div>' +
      '<div class="card">' + (yHtml.length ? yHtml.join('') : emptyBox('Yarın size atanmış iş yok', '')) + '</div>' +
      '<button class="btn block" data-act="goto" data-h="/gorevlerim" style="margin-top:8px">' + I.cal + 'Görevlerim: önümüzdeki iki hafta</button></div>';
    return { title: 'Bugün', html: html, actions: ayarDugmesi() };
  }
  // Personel adı seçilmemişse: işler ve mesai ada göre gösterildiği için önce ad
  function benSecKart() {
    var L = state.lists.personel || [];
    if (!L.length) return '<div class="card pad"><b>Personel listesi boş.</b><div class="small muted" style="margin-top:6px">Birim yöneticiniz verileri yükleyince adınızı seçebilirsiniz.</div></div>';
    return '<div class="card pad bensec"><h2>Adınızı seçin</h2><div class="small muted" style="margin-bottom:10px">Personel görünümünde size atanan işler, görevleriniz ve yalnız kendi mesainiz görünür; bunun için adınız gerekir. ' +
      (kilitVar() ? 'Seçtikten sonra değiştirmek rol şifresi ister.' : '') + '</div>' +
      '<select class="inp" data-act-change="benSec" aria-label="Adınız">' + persOptions('', '— adınızı seçin —') + '</select></div>';
  }
  /* ---------------- Personel: kapalı sayfa, bölümler, görevlerim ---------------- */
  function scrKapali() {
    if (koorMu()) return { title: 'Erişim yok', back: true, kapali: true, html: '<div class="page"><div class="card pad kapali"><span class="kapik" aria-hidden="true">' + IK.kilit + '</span>' +
      '<h2>Bu sayfa ' + h(rolAd(rol)) + ' görünümünde kapalı</h2><div class="small muted">' + (koorBirim() ? 'Bu birim yalnız ' + h(KOOR_AD[koorBirim()]) + ' Türkiye tablosunu, kendi istatistiklerini ve 18 bölgenin haritasını görür.' :
        'Koordinasyon Birimi kendi Türkiye tablolarıyla (Eşleşme, Mihmandarlık, Mali İşler) çalışır; bölgelerin donör kayıt, planlama ve mesai sayfaları bu rolde yoktur.') + '</div>' +
      '<div class="btns" style="margin-top:14px"><button class="btn pri" data-act="goto" data-h="/">Ana Sayfa</button><button class="btn" data-act="goto" data-h="/gm/bolgeler">18 bölge</button></div></div></div>' };
    if (rol !== 'personel') return { title: 'Erişim yok', back: true, kapali: true, html: '<div class="page"><div class="card pad kapali"><span class="kapik" aria-hidden="true">' + IK.kilit + '</span>' +
      '<h2>Bu sayfa Koordinasyon rollerinde açılır</h2><div class="small muted">Türkiye kayıt tabloları Koordinasyon Birimi ve birimlerinin sayfalarıdır. Rol, Ayarlar › Kullanım’dan seçilir.</div>' +
      '<div class="btns" style="margin-top:14px"><button class="btn pri" data-act="goto" data-h="/">Ana Sayfa</button></div></div></div>' };
    return { title: 'Erişim yok', back: true, kapali: true, html: '<div class="page"><div class="card pad kapali"><span class="kapik" aria-hidden="true">' + IK.kilit + '</span>' +
      '<h2>Bu sayfa Personel görünümünde kapalı</h2><div class="small muted">Personel görünümünde eşleşme, donör kayıt ve arşiv, size atanan işler ve görevler ve kendi mesainiz açıktır. ' +
      'Öbür sayfalar için birim yöneticinize başvurun.</div><div class="btns" style="margin-top:14px"><button class="btn pri" data-act="goto" data-h="/">Bugün</button>' +
      '<button class="btn" data-act="goto" data-h="/gorevlerim">Görevlerim</button></div></div></div>' };
  }
  function scrPersBolumler() {
    var ben = benGecerli();
    var btn = function (h0, renk, ikon, ad, alt) {
      return '<button class="anabtn" style="' + renkStil(renk) + '" data-act="goto" data-h="' + h0 + '"><span class="wm" aria-hidden="true">' + ikon + '</span><span class="ai">' + ikon + '</span>' +
        '<span class="grow"><span class="gt">' + h(ad) + '</span><span class="gs">' + h(alt) + '</span></span><span class="ar">' + I.right + '</span></button>';
    };
    var html = '<div class="page home">' + gBaslik(NAVY, I.grid, 'BÖLÜMLERİM', 'Personel görünümü' + (ben ? ' · ' + h(ben) : '')) + '<div class="anabtns">' +
      btn('/g/eslesme', GROUPS.eslesme.renk, I.link, GROUPS.eslesme.ad, 'Eşleşme kayıtları, nakil planlama, izin belgesi, bekleyenler') +
      btn('/g/arsiv', GROUPS.arsiv.renk, I.users, GROUPS.arsiv.ad, 'Donör kayıt, donör ve hasta kartları, donör raporu') +
      btn('/gorevlerim', MIH.renk, I.cal, 'GÖREVLERİM', 'Size atanan işler ve görevler: önümüzdeki iki hafta') +
      btn('/mesai', GROUPS.mesai.renk, I.clock, 'MESAİM', 'Yalnız kendi mesainiz: günlük giriş, hafta, ay') + '</div>' +
      '<div class="hint" style="margin:4px 4px 8px">Personel görünümü: Mali İşler, Dashboard, raporlar, planlama ve takip sayfaları kapalıdır.</div></div>';
    return { title: 'Bölümler', html: html, actions: ayarDugmesi() };
  }
  /* Görevlerim: Çalışma Programı’ndaki bu kişinin satırları (DT.program, gün gün), şehir dışı görevlendirmeler (mesai) ve geçmiş.
   * Bugünün işaretlemesi Bugün ekranındadır. Atamalar değişirse liste de değişir; gelen programı buradan alabilirsiniz. */
  var GOREV_GUN = 14, GECMIS_GUN = 14;
  function benimProgram(s, ben) {
    var P = DT.program(state, D, pool, s), g = P.groups.filter(function (z) { return eqi(z.name, ben); })[0], o = [];
    if (g) {
      g.items.slice().sort(function (a, b) { return a.cd - b.cd; }).forEach(function (it) { o.push({ text: it.text, id: it.t && D[it.t.i] ? D[it.t.i].d.id : null, kind: it.t ? it.t.kind : '', tas: !!it.tasima }); });
      g.ek.forEach(function (it) { o.push({ text: it.text, ek: true }); });
    }
    if (!o.length && (P.oabkmKisi || []).some(function (z) { return eqi(z, ben); })) o.push({ text: DT.MERKEZ && DT.MERKEZ.kod ? DT.MERKEZ.kod + ' (merkezde)' : 'Merkezde', merkez: true });
    return o;
  }
  function gorevSatir(r) {
    var cls = r.merkez ? 'k-mrk' : r.ek ? 'k-ek' : 'k-' + (r.kind || 'ek');
    return '<div class="task gorev"><div class="bar ' + cls + '"></div><div class="b"' + (r.id ? ' data-act="donor" data-id="' + h(r.id) + '"' : '') + '><div class="l1">' + h(r.text) + '</div>' +
      (r.ek ? '<div class="l3">Ek görev / not</div>' : r.tas ? '<div class="l3">Ürün taşıma</div>' : '') + '</div></div>';
  }
  function scrGorevlerim() {
    var t = today, ben = benGecerli();
    var html = '<div class="page home">' + gBaslik(MIH.renk, I.cal, 'GÖREVLERİM', (ben ? h(ben) + ' · ' : '') + 'Çalışma Programı’ndaki işleriniz');
    if (!ben) return { title: 'Görevlerim', html: html + benSecKart() + '</div>', actions: ayarDugmesi() };
    var gunler = [], n7 = 0, n0 = 0, n1 = 0;
    for (var s = t; s < t + GOREV_GUN; s++) {
      var L = benimProgram(s, ben).filter(function (r) { return !r.merkez || s >= t; });
      var is = L.filter(function (r) { return !r.merkez; }).length;
      if (s === t) n0 = is; if (s === t + 1) n1 = is; if (s < t + 7) n7 += is;
      if (L.length) gunler.push({ s: s, L: L });
    }
    // şehir dışı görevlendirmeler (Personel Mesai › Görevlendirme): bugün süren ve ileri tarihli
    var mc = msCtx(), gv = mc.m.gorev.filter(function (g) { return g.bas != null && (g.bit != null && g.bit >= g.bas ? g.bit : g.bas) >= t; })
      .sort(function (a, b) { return a.bas - b.bas; });
    var tile = function (n, l, s2, href) { return '<button class="tile" data-act="goto" data-h="' + href + '"><div class="n">' + num(n) + '</div><div class="l">' + h(l) + '</div><div class="s">' + h(s2) + '</div></button>'; };
    html += '<div class="tiles">' + tile(n0, 'Bugün', 'iş · Bugün ekranında işaretleyin', '/') + tile(n1, 'Yarın', 'iş', '/gorevlerim') +
      tile(n7, 'Önümüzdeki 7 gün', 'iş (bugün dahil)', '/gorevlerim') + tile(gv.length, 'Şehir dışı görev', gv.length ? 'ilki ' + DT.fmtShort(gv[0].bas) : 'planlı görev yok', '/mesai/gorev') + '</div>';
    html += '<div class="btns" style="margin-bottom:8px"><button class="btn" data-act="paAc">' + I.wa + 'Gelen programı al</button><button class="btn" data-act="goto" data-h="/">' + I.bugun + 'Bugün ekranı</button></div>';
    if (gv.length) html += '<div class="sec-title">Şehir dışı görevlendirmeleriniz</div><div class="card list">' + gv.map(function (g) {
      var gun = (g.bit != null && g.bit > g.bas ? g.bit : g.bas) - g.bas;
      return '<div class="item"><div class="t1"><span class="name">' + DT.fmt(g.bas) + (gun ? ' – ' + DT.fmt(g.bit) : '') + '</span><span class="pillx ' + (gun ? 'p-sk' : 'p-grey') + '">' + (gun ? (gun + 1) + ' gün' : 'günübirlik') + '</span></div>' +
        '<div class="t2">' + h([g.tur, g.yer].filter(Boolean).join(' · ') || 'Görevlendirme') + '</div>' + (g.not ? '<div class="t2 muted">' + h(g.not) + '</div>' : '') + '</div>';
    }).join('') + '</div>';
    html += '<div class="sec-title">Önümüzdeki ' + GOREV_GUN + ' gün<span class="cnt">' + num(gunler.reduce(function (a, g) { return a + g.L.filter(function (r) { return !r.merkez; }).length; }, 0)) + ' iş</span></div>';
    if (!gunler.length) html += '<div class="card">' + emptyBox('Önümüzdeki günlerde size atanmış iş yok', 'Atamalar Çalışma Programı’ndan gelir; gelen programı yukarıdaki düğmeyle alabilirsiniz.') + '</div>';
    else gunler.forEach(function (g) {
      html += '<div class="dayhead' + (g.s === t ? ' today' : '') + (holMap[g.s] ? ' hol' : '') + '"><span>' + h(gunAd(g.s) + ', ' + DT.fmt(g.s)) + (g.s === t ? ' · bugün' : g.s === t + 1 ? ' · yarın' : '') + '</span>' +
        (holMap[g.s] ? '<span class="tiny">' + h(holMap[g.s]) + '</span>' : '') + '</div><div class="card">' + g.L.map(gorevSatir).join('') + '</div>';
    });
    // geçmiş: son iki hafta (programdan) ve arşivdeki görev kayıtları (haftalık kapanıştan)
    var gec = [];
    for (var z = t - 1; z >= t - GECMIS_GUN; z--) { var Lz = benimProgram(z, ben).filter(function (r) { return !r.merkez; }); if (Lz.length) gec.push({ s: z, L: Lz }); }
    var ark = (state.gorevKayit || []).filter(function (r) { return eqi(r.personel, ben) && r.tarih != null && r.tarih < t; }).sort(function (a, b) { return b.tarih - a.tarih; }).slice(0, 60);
    if (gec.length || ark.length) {
      html += '<div class="sec-title">Geçmiş</div>';
      if (gec.length) html += '<details class="card pad gecmis"><summary>Son ' + GECMIS_GUN + ' gün · ' + gec.reduce(function (a, g) { return a + g.L.length; }, 0) + ' iş</summary>' +
        gec.map(function (g) { return '<div class="dayhead"><span>' + h(gunAd(g.s) + ', ' + DT.fmt(g.s)) + '</span></div>' + g.L.map(gorevSatir).join(''); }).join('') + '</details>';
      if (ark.length) html += '<details class="card pad gecmis"><summary>Görev kayıtlarım (arşiv) · ' + ark.length + '</summary>' + ark.map(function (r) {
        return '<div class="trow"><div class="h"><span class="name">' + h(r.tur || 'Görev') + '</span><span class="pillx p-grey">' + DT.fmt(r.tarih) + '</span></div>' + (r.aciklama ? '<div class="small muted">' + h(r.aciklama) + '</div>' : '') + '</div>';
      }).join('') + '</details>';
    }
    html += '<div class="hint" style="margin:8px 4px">Liste Çalışma Programı’ndan hesaplanır: atama değişirse burası da değişir. Bugünün işlerini Bugün ekranında işaretleyin.</div></div>';
    return { title: 'Görevlerim', html: html, actions: ayarDugmesi() };
  }
  /* ---------------- AYIN ÖZETİ (Dashboard › Mihmandarlık; 1.0.84’e dek Bölge Birim Yöneticisi rolünün ana sayfası) ----------------
   * Bu ayın Genel dashboard yönetici özeti (göstergeler geçen ayın aynı gün sayısıyla karşılaştırmalı, öne çıkanlar, grafikler),
   * dikkat isteyen işler ve tek dokunuşla bu ayın Genel dashboard PDF'i. Hesap, Raporlar’daki Genel dashboard’un aynısıdır. */
  var yoOnbellek = null;
  function yoModel() {
    var r = RP.hazir('buay', today);
    return RP.build(dnBaglam(), { tur: 'ozet', from: r.from, to: r.to, ayrinti: false, filtre: {} });
  }
  function scrOzet() {
    var t = today, m = null, err = null, r = RP.hazir('buay', t);
    try { m = yoOnbellek || (yoOnbellek = yoModel()); } catch (e) { console.error(e); err = e; }
    var giU = giUyarilar().filter(function (it) { return it.sev >= 1; }).length;
    giSonSay = giU;
    var html = '<div class="page flush">' + groupSeg('dashboard', '/dash/ozet') + gBaslik(GROUPS.dashboard.renk, I.chart, 'AYIN ÖZETİ', h(gunAd(t)) + ', ' + h(uzunTarih(t)) + ' · bu ay: ' + h(RP.donemAd(r.from, r.to))) + merkezUyari();
    if (!state.donors.length) html += noDataCard();
    if (err) html += '<div class="card pad"><b>Özet hazırlanamadı.</b><div class="small muted">' + h(err.message) + '</div></div>';
    if (m) {
      // yönetici özeti (PDF'in ilk sayfası): göstergeler ve öne çıkanlar; grafikler PDF'te ve Dashboard'da
      var ust = [];
      for (var i = 0; i < m.blocks.length; i++) {
        var b = m.blocks[i];
        if (!b) continue;
        if (b.type === 'toc' || b.type === 'break') break;
        if (b.type === 'row') { var bl = b.items.filter(function (z) { return z && z.type === 'bulgular'; }); if (bl.length) ust.push(bl[0]); continue; }
        if (b.type === 'h' || b.type === 'kpis' || b.type === 'bulgular') ust.push(b);
      }
      html += rpPreview({ blocks: ust });
    }
    html += '<div class="btns rpgo"><button class="btn pri" data-act="yoPdf">' + I.doc + 'Bu ayın PDF raporu</button><button class="btn" data-act="goto" data-h="/dash/raporlar">' + I.chart + 'Bütün raporlar</button></div>';
    // dikkat isteyenler: sayı, ad, açıklama; dokununca ilgili sayfa
    var yarin = DT.calendarTasks(pool, D, t + 1, t + 2, ''), atanmamis = yarin.filter(function (k) { return !(k.slot === 7 && k.yd) && !D[k.i].pers[k.slot]; }).length;
    var vd = null; try { vd = dnSonuc(); } catch (e) { vd = null; }
    var vdN = vd ? vd.say.hata + vd.say.uyari : 0, es = esYuklu(), kn = es ? esKontrolSay() : 0;
    var tile = function (n, l, s2, act) { return '<button class="tile' + (n ? ' warn' : ' ok') + '" ' + act + '><div class="n">' + n + '</div><div class="l">' + h(l) + '</div><div class="s">' + h(s2) + '</div></button>'; };
    html += '<div class="sec-title">Dikkat isteyenler</div><div class="tiles">' +
      tile(giU, 'Gün içi uyarı', 'Geciken aşı, sağlık kontrolü, taşıma', 'data-act="giSet" data-v="' + t + '"') +
      tile(atanmamis, 'Yarın atanmamış görev', 'Çalışma Programı', 'data-act="goto" data-h="/plan/program"') +
      tile(izBekleyen(), 'Son izlem işi', 'Görüşme, sonuç paylaşımı, evrak arşivi', 'data-act="goto" data-h="/takip/sonizlem"') +
      tile(vdN, 'Veri denetimi', vd ? vd.say.hata + ' hata · ' + vd.say.uyari + ' uyarı' : 'Denetlenemedi', 'data-act="goto" data-h="/arsiv/denetim"') +
      tile(DT.alerts(D, t, '').length, 'Geri sayım uyarısı', 'Görev Listesi', 'data-act="goto" data-h="/plan/uyarilar"') +
      tile(kn, 'Eşleşme kontrolü', es ? 'İstatistiğe girmeyen kayıt' : 'Eşleşme tablosu yüklü değil', 'data-act="goto" data-h="/es/kontrol"') + '</div>';
    if (state.donors.length) {
      // bugün her aşamada kaç donör var (Dashboard › Süreç › Aşamalar)
      var AS = null; try { AS = saBugun(); } catch (e) { console.error(e); }
      if (AS) html += '<div class="sec-title">Bugün aşamalara göre<span class="cnt">' + num(AS.reduce(function (x, a) { return x + a.n; }, 0)) + ' donör süreçte</span></div>' + saSerit(AS, false) +
        '<div class="btns" style="margin:10px 0 0"><button class="btn" data-act="goto" data-h="/dash/asamalar">' + I.track + 'Aşama istatistikleri</button></div>';
    }
    if (es) {
      // eşleşme: donör süreci ve tipi (Dashboard › Eşleşme › Süreç ve Tip ile aynı sayılar)
      var ST = esSurecTip(0), ss = ST.say, git = 'data-act="goto" data-h="/es/surec"';
      var kutu = function (n, l, s2, cls) { return '<button class="tile' + (cls ? ' ' + cls : '') + '" ' + git + '><div class="n">' + num(n) + '</div><div class="l">' + h(l) + '</div><div class="s">' + h(s2) + '</div></button>'; };
      // dört süreç adımı, açık kayıt ve yüksek riskli açık: telefonda 2, geniş ekranda 3 sütun
      html += '<div class="sec-title">Eşleşme: donör süreci ve tipi</div><div class="tiles t3">' +
        kutu(ss.surec[0], 'Beklemede', 'Donör süreci') + kutu(ss.surec[1], 'Donör randevu alındı', 'Donör süreci') + kutu(ss.surec[2], 'Numune alındı', 'Donör süreci') +
        kutu(ss.surec[3], 'DTL teslim edildi', 'Donör süreci') + kutu(ST.acik.length, 'Açık kayıt', 'DTL’ye teslim edilmemiş, sonucu girilmemiş') +
        kutu(ST.acikYuksek, 'Yüksek riskli · açık', ss.tipGirilen ? 'Düşük ' + num(ss.tip[0]) + ' · orta ' + num(ss.tip[1]) + ' · yüksek ' + num(ss.tip[2]) : 'Donör tipi girilmemiş', ST.acikYuksek ? 'warn' : '') + '</div>';
    }
    html += '<div class="note" style="margin:6px">Sayılar bu cihazdaki kayıtlardan hesaplanır ve Raporlar’daki Genel dashboard ile aynıdır. Karşılaştırma geçen ayın aynı gün sayısıyla yapılır.</div></div>';
    return { title: 'Ayın Özeti', html: html };
  }
  /* ---------------- MİHMANDARLIK (önceki ana sayfa) ---------------- */
  function scrMihmandarlik() {
    var t = today, todayTasks = DT.calendarTasks(pool, D, t, t + 1, ''), tomorrow = DT.calendarTasks(pool, D, t + 1, t + 2, '');
    var izBugun = DT.izlemTakvim(state, D, t, t + 1, ''), izYarin = DT.izlemTakvim(state, D, t + 1, t + 2, '');
    var alerts = DT.alerts(D, t, ''), kontrol = D.filter(function (x) { return x.kontrol; }).length;
    var unassigned = tomorrow.filter(function (k) { var x = D[k.i]; return !(k.slot === 7 && k.yd) && !x.pers[k.slot]; }).length;
    var sim = giSimdi(), gi = DT.gunIci(state, D, pool, t, sim), giL = giUyarilar(), giU = giL.filter(function (it) { return it.sev >= 1; }), giMap = {};
    gi.items.forEach(function (it) { if (!it.t.topGunu) giMap[it.t.i + '|' + it.t.slot] = it; });
    var izBek = izBekleyen();
    var html = '<div class="page home">' + gBaslik(MIH.renk, I.users, MIH.ad, h(gunAd(t)) + ', ' + h(uzunTarih(t)) + (holMap[t] ? ' · <b>' + h(holMap[t]) + '</b>' : ''));
    if (!state.donors.length) html += noDataCard();
    html += giUyariKart(giL, false);
    html += '<div class="tiles">' +
      '<button class="tile" data-act="calToday"><div class="n">' + (todayTasks.length + izBugun.length) + '</div><div class="l">Bugün · görev</div><div class="s">Takvim’de bugünün görevleri</div></button>' +
      '<button class="tile" data-act="goto" data-h="/plan/program"><div class="n">' + (tomorrow.length + izYarin.length) + '</div><div class="l">Yarın · görev' + (unassigned ? ' · <span class="tuy">' + unassigned + ' atanmamış</span>' : '') + '</div><div class="s">Çalışma Programı: yarının programı</div></button>' +
      '<button class="tile' + (alerts.length ? ' warn' : ' ok') + '" data-act="goto" data-h="/plan/uyarilar"><div class="n">' + alerts.length + '</div><div class="l">Geri sayım uyarısı</div><div class="s">Görev Listesi: kaç gün kaldı</div></button>' +
      '<button class="tile' + (kontrol ? ' warn' : ' ok') + '" data-act="kontrolList"><div class="n">' + kontrol + '</div><div class="l">Kontrol notu</div><div class="s">Donör Kayıt’ta eksik ya da uyumsuz bilgi</div></button></div>' +
      '<div class="actions"><button class="btn newdonor" data-act="newDonor">' + I.plus + 'Yeni donör ekle</button><button class="btn wa" data-act="shareTomorrow">' + I.wa + 'Yarının programı</button></div>' +
      '<div class="btns"><button class="btn pdfbtn" data-act="pdfPick">' + I.up + 'PDF’ten donör ekle</button><button class="btn pdfbtn" data-act="mailDurum">' + I.mail + 'Mailden iptal / erteleme</button></div>' +
      '<div class="groups">' + MIH.gruplar.map(function (k) {
        var g = GROUPS[k], ik = GIKON[k] || I.right;
        var satir = function (attr, alt, rozet) {
          return '<button class="gbtn" style="' + renkStil(g.renk) + '" ' + attr + '><span class="wm" aria-hidden="true">' + ik + '</span><span class="ai">' + ik + '</span>' +
            (rozet ? '<span class="gbadge">' + h(rozet) + '</span>' : '') + '<span class="gt">' + h(g.ad) + '</span><span class="gs">' + h(alt) + '</span></button>';
        };
        if (k === 'gunici') return satir('data-act="giSet" data-v="' + t + '"', gi.items.length ? 'Bugün ' + gi.ozet.tamam + '/' + gi.items.length + ' iş tamamlandı' : 'Bugün işaretlenecek iş yok', giU.length ? giU.length + ' uyarı' : '');
        return satir('data-act="goto" data-h="/g/' + k + '"', g.alt, k === 'takip' && izBek ? izBek + ' son izlem işi' : '');
      }).join('') + '</div>' +
      '<div class="hint" style="margin:2px 4px 6px">Bir gruba dokununca o grubun sayfaları açılır. Her sayfanın üstündeki düğmelerle gruptaki sayfalar arasında geçebilirsiniz.</div>' +
      '<div class="sec-title">Bugünün görevleri</div><div class="card">' +
      (todayTasks.length ? todayTasks.map(function (k) {
        var it = giMap[k.i + '|' + k.slot];
        return taskCard(k, false, it && (it.durum !== 'bekliyor' || it.tur === 'asi' || it.tur === 'sk') ? ' <span class="pillx ' + it.cls + '">' + h(it.metin) + '</span>' : '');
      }).join('') + izBugun.map(izTakvimSatir).join('') : izBugun.length ? izBugun.map(izTakvimSatir).join('') : emptyBox('Bugün için görev yok', '')) + '</div>';
    if (alerts.length) {
      html += '<div class="sec-title">Yaklaşan uyarılar</div><div class="card">' + alerts.slice(0, 4).map(alertRow).join('') +
        (alerts.length > 4 ? '<button class="btn ghost block" data-act="goto" data-h="/plan/uyarilar">Tümünü gör (' + alerts.length + ')</button>' : '') + '</div>';
    }
    html += '</div>';
    return { title: 'Mihmandarlık', html: html, actions: '<button class="icon" data-act="goto" data-h="/ayarlar" aria-label="Ayarlar">' + I.gear + '</button>' };
  }

  /* ---------------- GÜN İÇİ TAKİP: yönetici gün içinde işleri işaretler ----------------
   * Aşı: yapıldı (sabah-akşam hastanelerinde sabah ve akşam ayrı; toplama günü sabahı da) · Sağlık kontrolü ve toplama: başladı, bitti
   * Ürün taşıma: ürün alındı, teslim edildi. Aşı ve sağlık kontrolünde planlanan saate göre uyarı (yaklaşıyor, saati geldi, gecikti);
   * taşımada toplama bitip ürün alınmadıysa ya da ürün yoldaysa uyarı. İstatistik: /gunici/istatistik (Raporlar’da da).
   */
  function giSimdi() { return { gun: today, dk: DT.simdiDk() }; }
  function giUyarilar() { return DT.giUyarilar(state, D, personelMi() ? benimHavuz() : pool, giSimdi()); }
  function giIsAd(it, b) { return it.tur === 'sk' ? 'sağlık kontrolü' : DT.giDozAd(it.x, b.slot).toLocaleLowerCase('tr') + ' aşı'; }
  function giUyariKart(list, sayfada) {
    var uy = list.filter(function (it) { return it.sev >= 1; }), yk = list.filter(function (it) { return it.sev === 0; });
    if (!uy.length && !yk.length) return '';
    var satir = function (it) {
      var x = it.x, gun = it.date === today ? '' : DT.fmtShort(it.date) + ' · ';
      return '<div class="r s' + it.sev + '" data-act="giSet" data-v="' + it.date + '"><b>' + h(gun + S(x.d.ad)) + '</b>' + (it.tur === 'tas' ? ' → ' + h(x.baslik || x.d.bolge) : '') +
        '<div>' + h(it.uyariMetin) + (it.pers ? ' · ' + (it.tur === 'tas' ? 'taşıyan ' : '') + h(it.pers) : '') + '</div></div>';
    };
    // yaklaşanlar saatlerine göre tek satırda
    var gr = {}, sira = [];
    yk.forEach(function (it) {
      it.btn.forEach(function (b) {
        if (b.pd !== 'yaklasti') return;
        var k = b.plan + '|' + (it.tur === 'sk' ? 'sk' : 'asi');
        if (!gr[k]) { gr[k] = { plan: b.plan, sk: it.tur === 'sk', ad: [], gecen: b.gecen }; sira.push(k); }
        gr[k].ad.push(S(it.x.d.ad) + (it.tur === 'asi' ? ' (' + giIsAd(it, b) + ')' : ''));
      });
    });
    sira.sort(function (a, b) { return gr[a].plan - gr[b].plan; });
    var ykHtml = sira.map(function (k) {
      var g = gr[k];
      return '<div class="r s0" data-act="giSet" data-v="' + today + '"><b>' + DT.dkSaat(g.plan) + ' · ' + (g.sk ? 'sağlık kontrolü' : g.ad.length + ' aşı') + '</b> · ' + DT.sureYazi(-g.gecen) + ' sonra<div>' + h(g.ad.join(', ')) + '</div></div>';
    }).join('');
    return '<div class="giuy' + (uy.length ? '' : ' mavi') + '"' + (sayfada ? '' : ' data-act="giSet" data-v="' + today + '"') + '><div class="t">' + (uy.length ? I.warn : I.clock) +
      '<span class="grow">' + (uy.length ? 'Gün içi uyarılar' : 'Yaklaşan işler') + '</span>' + (uy.length ? '<span class="n">' + uy.length + '</span>' : '') + '</div>' +
      uy.map(satir).join('') + ykHtml + '</div>';
  }
  function giBtn(it, b) {
    var on = b.dk != null, AY = DT.giAyar(state), alt = '';
    if (on) alt = (b.dk >= 1440 ? DT.fmtShort(it.date + Math.floor(b.dk / 1440)) + ' ' : '') + DT.dkSaat(b.dk) + (b.plan != null ? ' · ' + DT.farkYazi(b.fark, AY.pay) : b.dis ? ' · şehir dışı' : '');
    else if (b.plan != null) alt = DT.dkSaat(b.plan);
    else if (b.dis) alt = 'şehir dışı';
    var cls = !on && b.pd === 'gecikti' ? ' gec' : !on && b.pd === 'saat' ? ' yak' : on && b.plan != null && b.fark > AY.pay ? ' gecy' : '';
    return '<button class="gib gc-' + it.tur + (on ? ' on' : '') + cls + '" data-act="giMark" data-k="' + h(b.key) + '" data-adim="' + b.adim + '"' + (it.gelecek ? ' disabled' : '') + '>' +
      '<span class="et">' + (on ? '✓ ' : '') + h(b.etiket) + '</span>' + (alt ? '<span class="sa">' + h(alt) + '</span>' : '') + '</button>';
  }
  // ara === true: Bugün ekranında aşı, sağlık kontrolü ve toplama satırına donörü arama düğmesi (Gün İçi Takip'te yok)
  function giSatir(it, ara) {
    var x = it.x, d = x.d, t = it.t, bas = S(d.ad) || S(d.hk) || '(adsız)', alt, plan = '';
    var tel = ara === true && it.tur !== 'tas' ? telHref(d.tel) : '';
    if (it.tur === 'tas') alt = [d.hk, t.islem + (x.sehir && x.sehir !== 'Diğer' ? ' (' + x.sehir + ')' : ''), it.pers ? 'taşıyan ' + it.pers : 'taşıyan atanmamış'];
    else {
      var tumDis = it.tur === 'asi' && it.btn.every(function (b) { return b.dis; });
      if (it.tur === 'asi') bas += (t.topGunu ? ' · toplama günü' : ' · ' + t.gun + '. gün') + (tumDis ? ' · şehir dışı' : '');
      alt = [d.hk, d.hastane, it.tur === 'top' ? d.yontem : '', it.pers ? (tumDis ? 'takip ' : '') + it.pers : 'personel atanmamış'];
    }
    var ps = it.btn.filter(function (b) { return b.plan != null; }).map(function (b) { return DT.dkSaat(b.plan); });
    if ((it.tur === 'asi' || it.tur === 'sk') && ps.length) {
      var ozel = state.giPlan && state.giPlan[d.id];
      plan = '<button class="gisa' + (ozel ? ' oz' : '') + '" data-act="giPlan" data-id="' + h(d.id) + '" aria-label="Saat">' + I.clock + h(ps.join(' · ')) + '</button>';
    }
    return '<div class="girow' + (it.uyari ? ' uy' + it.sev : '') + '"><div class="gih" data-act="donor" data-id="' + h(d.id) + '"><span class="name">' + h(bas) + '</span><span class="pillx ' + it.cls + '">' + h(it.metin) + '</span></div>' +
      '<div class="gis"><span class="grow">' + h(alt.filter(function (v) { return S(v).trim(); }).join(' · ')) + '</span>' +
      (tel ? '<a class="gisa" href="' + h(tel) + '">' + I.phone + 'Ara</a>' : '') + plan + '</div>' +
      '<div class="gibs">' + it.btn.map(function (b) { return giBtn(it, b); }).join('') + '</div></div>';
  }
  function scrGunIci() {
    var s = ui.giDate != null ? ui.giDate : today, sim = giSimdi();
    var G = DT.gunIci(state, D, pool, s, sim), O = G.ozet, uy = giUyarilar(), AY = DT.giAyar(state);
    var html = '<div class="page flush">' + groupSeg('gunici', '/gunici') +
      '<div class="datebar"><button class="icon" data-act="giMove" data-v="-1" aria-label="Önceki gün">' + I.left + '</button><input class="inp" type="date" value="' + DT.iso(s) + '" data-ui="giDate" data-type="date">' +
      '<button class="icon" data-act="giMove" data-v="1" aria-label="Sonraki gün">' + I.right + '</button></div>' +
      '<div class="row wrap" style="margin-bottom:10px;gap:6px"><button class="chip' + (s === today ? ' on' : '') + '" data-act="giSet" data-v="' + today + '">Bugün</button>' +
      '<button class="chip' + (s === today - 1 ? ' on' : '') + '" data-act="giSet" data-v="' + (today - 1) + '">Dün</button>' +
      '<button class="chip gisaat" data-act="giAyar">' + I.clock + 'Saatler</button>' +
      '<button class="chip gisaat" data-act="goto" data-h="/gunici/istatistik">' + I.chart + 'İstatistik</button>' +
      '<span class="small muted right" style="flex:1 0 auto">' + h(gunAd(s)) + (holMap[s] ? ' · ' + h(holMap[s]) : '') + '</span></div>';
    html += giUyariKart(uy, true);
    if (!G.items.length) html += '<div class="card">' + emptyBox(s === today ? 'Bugün için iş yok' : 'Bu gün için iş yok', 'Aşı, sağlık kontrolü, toplama ve ürün taşıma görevleri burada listelenir.') + '</div>';
    else {
      html += '<div class="summary">' + (s > today ? 'İleri tarih: işler henüz işaretlenemez, saatleri ayarlanabilir · ' + O.toplam + ' iş' :
        O.tamam + ' / ' + O.toplam + ' iş tamamlandı' + (O.uyari ? ' · ' + O.uyari + ' uyarı' : '') + (O.yakin ? ' · ' + O.yakin + ' yaklaşan' : '')) + '</div>';
      DT.GI_SIRA.forEach(function (k) {
        var list = G.items.filter(function (it) { return it.tur === k; });
        if (!list.length) return;
        html += '<div class="sec-title">' + h(DT.GI_TUR[k].ad) + '<span class="cnt">' + O.tur[k].tamam + ' / ' + O.tur[k].n + '</span></div><div class="card">' + list.map(giSatir).join('') + '</div>';
      });
    }
    html += '<div class="note">Düğmeye dokununca o anın saati yazılır; geçmiş günlerde saat sorulur. İşaretli düğmeye dokunarak saati düzeltebilir ya da işareti kaldırabilirsiniz. ' +
      'Aşı ve sağlık kontrolü planlanan saate göre izlenir (Saatler; donöre özel saat için satırdaki saat düğmesi): ' + AY.once + ' dk kala yaklaşıyor, saati gelince uyarı, ' + AY.pay + ' dk geçince gecikti; ±' + AY.pay + ' dk zamanında sayılır. ' +
      'Toplama günü sabahı aşı da listededir. Toplama bitip ürün alınmadıysa, ürün yoldaysa ya da teslim edildi işaretlenmediyse (son ' + DT.GI_GUN + ' gün) uyarı çıkar. Yurt dışı ürünleri (kurye) listede yoktur. İşaretler yalnızca bu telefonda saklanır.</div></div>';
    return { title: 'Gün İçi Takip', html: html };
  }
  function giKayitBilgi(key) {
    var p = String(key).split('|'), x = byId[p[0]];
    return x ? { x: x, slot: +p[1], date: +p[2] } : null;
  }
  function giKaydet(mesaj) { save(); render(true); if (mesaj) toast(mesaj); giBildirimGuncelle(); }
  function giMark(key, adim) {
    var k = giKayitBilgi(key); if (!k) return;
    if (k.date > today) { toast('İleri tarihli iş henüz işaretlenemez'); return; }
    var r = state.isTakip[key] || {};
    if (r[adim] != null || k.date !== today) { giSaatSheet(key, adim); return; }
    var dk = DT.simdiDk(), hata = DT.giIsaret(state, key, adim, dk, DT.asiDisMi(k.x, k.slot));
    if (hata) { giSaatSheet(key, adim, hata + '. Saati girin.'); return; }
    var p = state.isTakip[key].p, ek = adim === 'a' && p != null ? ' · ' + DT.farkYazi(dk - p, DT.giAyar(state).pay) : '';
    giKaydet(DT.giAdimAd(k.x, k.slot, adim) + ' · ' + DT.dkSaat(dk) + ek);
  }
  function giSaatSheet(key, adim, uyari) {
    var k = giKayitBilgi(key); if (!k) return;
    var r = state.isTakip[key] || {}, dk = r[adim], ad = DT.giAdimAd(k.x, k.slot, adim), tas = DT.taskKind(k.slot) === 'tas';
    var dis = DT.asiDisMi(k.x, k.slot);
    var ertesi = tas && adim === 'b' && r.a != null, plan = adim === 'a' && DT.giAlan(k.slot) && !dis ? (r.a != null && r.p != null ? r.p : DT.giPlanDk(state, k.x.d.id, k.slot)) : null;
    openSheet('<h3>' + h(ad) + '</h3><div class="sub">' + h(S(k.x.d.ad) + ' · ' + DT.fmt(k.date) + ' ' + gunAd(k.date)) + (plan != null ? ' · planlanan ' + DT.dkSaat(plan) : dis ? ' · şehir dışında; teyit saati' : '') + '</div>' +
      (uyari ? '<div class="issues">' + h(uyari) + '</div>' : '') +
      '<label class="lbl" for="giSaat">Saat</label><input class="inp" type="time" id="giSaat" value="' + (dk != null ? DT.dkSaat(dk) : DT.dkSaat(DT.simdiDk())) + '">' +
      (ertesi ? '<div class="hint">Ürün ' + h(DT.dkSaat(r.a)) + '’te alındı; bundan önceki bir saat ertesi gün sayılır.</div>' : '') +
      '<div class="btns" style="margin-top:14px">' + (dk != null ? '<button class="btn danger" id="giSil">İşareti kaldır</button>' : '<button class="btn" data-act="closeSheet">Vazgeç</button>') +
      '<button class="btn pri" id="giOk">Kaydet</button></div>');
    $('#giOk').onclick = function () {
      var v = DT.saatDk($('#giSaat').value);
      if (v == null) { toast('Saati girin'); return; }
      if (ertesi) { v += Math.floor(r.a / 1440) * 1440; if (v < r.a) v += 1440; }
      var hata = DT.giIsaret(state, key, adim, v, dis);
      if (hata) { toast(hata); return; }
      closeSheet(); giKaydet(ad + ' · ' + DT.dkSaat(v) + (plan != null ? ' · ' + DT.farkYazi(v - plan, DT.giAyar(state).pay) : ''));
    };
    var sil = $('#giSil');
    if (sil) sil.onclick = function () { DT.giIsaret(state, key, adim, null); closeSheet(); giKaydet('İşaret kaldırıldı'); };
  }
  // Donöre özel saatler (aşı sabah / tek doz, akşam, toplama günü; sağlık kontrolü)
  function giPlanSheet(id) {
    var x = byId[id]; if (!x) return;
    var AY = DT.giAyar(state), P = (state.giPlan || {})[id] || {}, asi = x.asi != null && !x.kem, alanlar = [];
    if (asi) { alanlar.push(['s', x.sabahAksam ? 'Sabah aşı' : 'Aşı (günde tek doz)']); if (x.sabahAksam) alanlar.push(['a', 'Akşam aşı']); alanlar.push(['t', 'Toplama günü aşı']); }
    if (x.d.sk != null) alanlar.push(['sk', 'Sağlık kontrolü (' + DT.fmtShort(x.d.sk) + ')']);
    if (!alanlar.length) { toast('Bu donörde aşı ya da sağlık kontrolü yok'); return; }
    openSheet('<h3>Saatler · ' + h(S(x.d.ad)) + '</h3><div class="sub">Yalnız bu donör için; Saatler’deki saatten farklıysa yazılır.</div>' +
      '<div class="grid2">' + alanlar.map(function (a) {
        var v = P[a[0]] != null ? P[a[0]] : AY[a[0]];
        return '<div class="field"><label for="gp_' + a[0] + '">' + h(a[1]) + '</label><input class="inp" type="time" id="gp_' + a[0] + '" value="' + DT.dkSaat(v) + '">' +
          '<div class="small muted">Saatler: ' + DT.dkSaat(AY[a[0]]) + (P[a[0]] != null ? ' · <b>özel</b>' : '') + '</div></div>';
      }).join('') + '</div>' +
      '<div class="hint">İşaretlenmiş dozların planlanan saati de bu saate göre yenilenir.</div>' +
      '<div class="btns" style="margin-top:14px"><button class="btn" id="gpSifir">Saatler’e dön</button><button class="btn pri" id="gpOk">Kaydet</button></div>');
    var kaydet = function (sifir) {
      var v = {};
      alanlar.forEach(function (a) {
        var dk = sifir ? null : DT.saatDk($('#gp_' + a[0]).value);
        v[a[0]] = dk == null || dk === AY[a[0]] ? null : dk;
      });
      DT.giPlanKaydet(state, id, v, x.asiDis); closeSheet(); giKaydet(sifir ? 'Saatler’deki saatler kullanılacak' : 'Saatler kaydedildi');
    };
    $('#gpOk').onclick = function () { kaydet(false); };
    $('#gpSifir').onclick = function () { kaydet(true); };
  }
  // Saatler: varsayılan saatler, pay, yaklaşıyor uyarısı, bu telefonda uyarı ve bildirim
  function giAyarSheet() {
    var AY = DT.giAyar(state), br = window.AndroidBridge, durum = '';
    if (br && br.giBildirimDurum) {
      try {
        var dd = JSON.parse(br.giBildirimDurum());
        durum = '<div class="small muted" style="margin-top:4px">' + (dd.bildirim ? 'Bildirim izni var' : '<b style="color:var(--red)">Bildirim izni yok</b> (telefon ayarlarından verin)') +
          (dd.tamAlarm ? '' : ' · tam saat alarm izni yok') + (dd.on && dd.sonraki ? ' · sıradaki: ' + h(new Date(dd.sonraki).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })) : '') + '</div>';
      } catch (e) { durum = ''; }
    }
    var saat = function (k, l) { return '<div class="field"><label for="ga_' + k + '">' + h(l) + '</label><input class="inp" type="time" id="ga_' + k + '" value="' + DT.dkSaat(AY[k]) + '"></div>'; };
    var sayi = function (k, l) { return '<div class="field"><label for="ga_' + k + '">' + h(l) + '</label><input class="inp" type="number" min="0" max="240" id="ga_' + k + '" value="' + AY[k] + '"></div>'; };
    var uyOpt = function (v, ad) { return '<option value="' + v + '"' + (String(AY.uyari) === v ? ' selected' : '') + '>' + h(ad) + '</option>'; };
    openSheet('<h3>Gün içi takip · saatler</h3><div class="sub">Aşı ve sağlık kontrolü bu saatlere göre izlenir; donöre özel saat satırdaki saat düğmesinden.</div>' +
      '<div class="grid2">' + saat('s', 'Sabah aşı (tek doz da)') + saat('a', 'Akşam aşı') + saat('t', 'Toplama günü aşı') + saat('sk', 'Sağlık kontrolü') +
      sayi('pay', 'Zamanında payı (± dk)') + sayi('once', 'Yaklaşıyor (dk önce, 0 yok)') + '</div>' +
      '<div class="field"><label for="ga_uyari">Uyarılar (MİHMANDARLIK ve Ana Sayfa)</label><select class="inp" id="ga_uyari">' + uyOpt('null', 'Otomatik (işaret yapılan telefonda)') +
      uyOpt('true', 'Bu telefonda hep göster') + uyOpt('false', 'Bu telefonda gösterme') + '</select><div class="small muted" style="margin-top:4px">Otomatik: bu telefonda son ' + DT.GI_AKTIF + ' günde işaret yapıldıysa uyarılar görünür; işaret yapılmayan telefonda görünmez.</div></div>' +
      '<label class="opt"><input type="checkbox" id="ga_bildirim"' + (AY.bildirim ? ' checked' : '') + '><span>Telefona bildirim gönder<div class="s">Aşı ve sağlık kontrolü saatinden ' + AY.once + ' dk önce ve ' + AY.pay +
      ' dk sonra hâlâ işaretlenmemişse bildirim gelir. İşaretleri tutan telefonda açın.</div>' + durum + '</span></label>' +
      '<div class="hint">Yeni saatler işaretlenmemiş işlere uygulanır; işaretlenmiş olanlar o günkü planlanan saatle kalır.</div>' +
      '<div class="btns" style="margin-top:14px"><button class="btn" data-act="closeSheet">Vazgeç</button><button class="btn pri" id="gaOk">Kaydet</button></div>');
    $('#gaOk').onclick = function () {
      var o = Object.assign({}, state.settings.gi || {}), hata = '';
      ['s', 'a', 't', 'sk'].forEach(function (k) { var v = DT.saatDk($('#ga_' + k).value); if (v == null) hata = 'Saatleri girin'; else o[k] = v; });
      ['pay', 'once'].forEach(function (k) { var v = parseInt($('#ga_' + k).value, 10); if (isNaN(v) || v < 0 || v > 240) hata = 'Dakikalar 0–240 arasında olmalı'; else o[k] = v; });
      if (hata) { toast(hata); return; }
      var u = $('#ga_uyari').value; o.uyari = u === 'true' ? true : u === 'false' ? false : null;
      var once = !!o.bildirim; o.bildirim = $('#ga_bildirim').checked;
      state.settings.gi = o;
      if (o.bildirim && !once && window.AndroidBridge && AndroidBridge.bildirimIzniIste) { try { AndroidBridge.bildirimIzniIste(); } catch (e) { /* yok */ } }
      closeSheet(); giKaydet('Saatler kaydedildi' + (o.bildirim && !once ? ' · bildirim açıldı' : !o.bildirim && once ? ' · bildirim kapandı' : ''));
    };
  }
  // Telefona bildirim listesini Android’e ver (işaret, saat ya da donör değişince; açılışta ve uygulamaya dönünce)
  var giBT = null;
  function giBildirimGuncelle(hemen) {
    var br = window.AndroidBridge;
    if (!br || !br.giBildirimKur) return;
    clearTimeout(giBT);
    giBT = setTimeout(function () {
      try {
        var AY = DT.giAyar(state), liste = [];
        if (AY.bildirim) liste = DT.giBildirimPlani(state, D, personelMi() ? benimHavuz() : pool, giSimdi(), 4).slice(0, 80).map(function (o) {
          var p = DT.parts(o.g);
          return { at: new Date(p.y, p.m - 1, p.d, 0, o.dk).getTime(), id: o.id, baslik: o.baslik, metin: o.metin };
        });
        br.giBildirimKur(JSON.stringify({ on: AY.bildirim, liste: liste }));
      } catch (e) { console.error(e); }
    }, hemen ? 0 : 700);
  }
  /* ---- Gün içi istatistik: Raporlar’daki “Gün içi takip raporu” (PDF, Excel) ---- */
  function giDonem() {
    if (ui.giHz === 'ozel') {
      var a = ui.giBas != null ? ui.giBas : today, b = ui.giBit != null ? ui.giBit : a;
      return a <= b ? { from: a, to: b } : { from: b, to: a };
    }
    return RP.hazir(ui.giHz, today);
  }
  function giModel() {
    var r = giDonem();
    return RP.build({ state: state, D: D, pool: pool, hrows: hrows, yrows: yrows, today: today }, { tur: 'gunici', from: r.from, to: r.to, ayrinti: !!ui.rpAyr.gunici, filtre: {} });
  }
  function scrGiIstatistik() {
    var r = giDonem(), m = null, err = null;
    try { m = giModel(); } catch (e) { console.error(e); err = e; }
    var html = '<div class="page flush">' + groupSeg('gunici', '/gunici/istatistik') +
      '<div class="card pad" style="margin-top:4px"><div class="chips">' + RP.HAZIR.map(function (z) {
        return '<button class="chip' + (ui.giHz === z[0] ? ' on' : '') + '" data-act="giHz" data-v="' + z[0] + '">' + h(z[1]) + '</button>';
      }).join('') + '</div>' +
      (ui.giHz === 'tumu' ? '<div class="small muted" style="margin-top:10px">İlk işaretten bugüne bütün günler.</div>' :
        '<div class="grid2" style="margin-top:10px"><div class="field" style="margin:0"><label>Başlangıç</label><input class="inp" type="date" data-ui="giBas" data-type="date" value="' + DT.iso(r.from) + '"></div>' +
        '<div class="field" style="margin:0"><label>Bitiş</label><input class="inp" type="date" data-ui="giBit" data-type="date" value="' + DT.iso(r.to) + '"></div></div>') +
      '<div class="rpdonem"><b>' + h(m ? m.period : RP.donemAd(r.from, r.to)) + '</b>' + (m && m.gunSay ? ' · ' + m.gunSay + ' gün' : '') + '</div></div>';
    if (m && m.ayrinti) {
      html += '<label class="opt rpayr"><input type="checkbox" data-act-change="giAyr"' + (ui.rpAyr.gunici ? ' checked' : '') + '><span>' + h(m.ayrinti.ad) + ' PDF’te de olsun<div class="s">' +
        num(m.ayrinti.n) + ' satır' + (m.ayrinti.n > 300 ? ' · uzun bir liste, PDF çok sayfa olur' : '') + '. Excel’de her zaman vardır.</div></span></label>';
    }
    html += '<div class="btns rpgo"><button class="btn pri" data-act="giRapor" data-v="pdf"' + (m ? '' : ' disabled') + '>' + I.doc + 'PDF oluştur</button>' +
      '<button class="btn xls" data-act="giRapor" data-v="xlsx"' + (m ? '' : ' disabled') + '>' + I.down + 'Excel oluştur</button></div>';
    if (err) html += '<div class="card pad"><b>İstatistik hazırlanamadı.</b><div class="small muted">' + h(err.message) + '</div></div>';
    if (m) html += (m.info.length > 1 ? '<div class="note" style="margin:-2px 6px 8px">' + m.info.slice(1).map(h).join('<br>') + '</div>' : '') + rpPreview(m);
    return { title: 'Gün İçi İstatistik', html: html + '</div>' };
  }
  // ---- Şehir dışında aşı istatistiği (DASHBOARD): aşı başlangıcına göre dönem ----
  function adDonem() {
    if (ui.adHz === 'ozel') {
      var a = ui.adBas != null ? ui.adBas : today, b = ui.adBit != null ? ui.adBit : a;
      return a <= b ? { from: a, to: b } : { from: b, to: a };
    }
    return RP.hazir(ui.adHz, today);
  }
  function adModel() {
    var r = adDonem();
    return RP.build({ state: state, D: D, pool: pool, hrows: hrows, yrows: yrows, today: today }, { tur: 'asidis', from: r.from, to: r.to, ayrinti: !!ui.rpAyr.asidis, filtre: {} });
  }
  // işaretleme listesi: dönemde aşıya başlayan, süreci durmayan, Ankara dışında oturan donörler (yeniden eskiye)
  function adAdaylar() {
    var r = adDonem();
    return D.filter(function (x) {
      return x.asi != null && !x.kem && x.asiGun > 0 && !x.stopped && x.ankara !== 1 && (S(x.d.hk) + S(x.d.ad)).length > 0 &&
        (r.from == null || (x.asi >= r.from && x.asi <= r.to));
    }).sort(function (a, b) { return b.asi - a.asi || S(a.d.ad).localeCompare(S(b.d.ad), 'tr'); });
  }
  function scrAsiDis() {
    var r = adDonem(), m = null, err = null;
    try { m = adModel(); } catch (e) { console.error(e); err = e; }
    var ad = adAdaylar(), isa = ad.filter(function (x) { return x.asiDisVar; }).length;
    var html = '<div class="page flush">' + groupSeg('dashboard', '/dash/asidis') +
      '<div class="card pad" style="margin-top:4px"><div class="chips">' + RP.HAZIR.map(function (z) {
        return '<button class="chip' + (ui.adHz === z[0] ? ' on' : '') + '" data-act="adHz" data-v="' + z[0] + '">' + h(z[1]) + '</button>';
      }).join('') + '</div>' +
      (ui.adHz === 'tumu' ? '<div class="small muted" style="margin-top:10px">Bütün donörler.</div>' :
        '<div class="grid2" style="margin-top:10px"><div class="field" style="margin:0"><label>Başlangıç</label><input class="inp" type="date" data-ui="adBas" data-type="date" value="' + DT.iso(r.from) + '"></div>' +
        '<div class="field" style="margin:0"><label>Bitiş</label><input class="inp" type="date" data-ui="adBit" data-type="date" value="' + DT.iso(r.to) + '"></div></div>') +
      '<div class="rpdonem"><b>' + h(m ? m.period : RP.donemAd(r.from, r.to)) + '</b> · aşı başlangıcına göre</div></div>' +
      '<button class="btn block" data-act="adIsaretAc" style="margin:0 0 10px">' + I.edit + 'Şehir dışında aşılananları işaretle</button>' +
      '<div class="small muted" style="margin:-4px 4px 10px">Bu dönemde aşıya başlayan ' + h(DT.ilAd()) + ' dışı ' + ad.length + ' donörden ' + isa + ' tanesi işaretli. Geçmiş donörleri buradan işaretleyebilirsiniz.</div>';
    if (m && m.ayrinti) {
      html += '<label class="opt rpayr"><input type="checkbox" data-act-change="adAyr"' + (ui.rpAyr.asidis ? ' checked' : '') + '><span>' + h(m.ayrinti.ad) + ' PDF’te de olsun<div class="s">' +
        num(m.ayrinti.n) + ' satır. Excel’de her zaman vardır.</div></span></label>';
    }
    html += '<div class="btns rpgo"><button class="btn pri" data-act="adRapor" data-v="pdf"' + (m ? '' : ' disabled') + '>' + I.doc + 'PDF oluştur</button>' +
      '<button class="btn xls" data-act="adRapor" data-v="xlsx"' + (m ? '' : ' disabled') + '>' + I.down + 'Excel oluştur</button></div>';
    if (err) html += '<div class="card pad"><b>İstatistik hazırlanamadı.</b><div class="small muted">' + h(err.message) + '</div></div>';
    if (m) html += (m.info.length > 1 ? '<div class="note" style="margin:-2px 6px 8px">' + m.info.slice(1).map(h).join('<br>') + '</div>' : '') + rpPreview(m);
    return { title: 'Şehir Dışı Aşı', html: html + '</div>' };
  }
  // geçmiş donörleri işaretleme: kutucuk işaretlenince donör şehir dışı olur (varsayılan dozlar), kaldırılınca Ankara’da
  function adIsaretSheet() {
    var r = adDonem(), L = adAdaylar();
    openSheet('<h3>Şehir dışında aşılananları işaretle</h3><div class="sub">' + h(RP.donemAd(r.from, r.to)) + ' · aşıya başlayan, ' + h(DT.ilAd()) + ' dışında oturan ' + L.length + ' donör</div>' +
      '<div class="small muted" style="margin:-4px 0 10px">İşaretlenen donörün aşı dozları şehir dışı sayılır (sabah-akşam hastanelerinde toplamadan önceki akşam ve toplama günü ' + h(DT.ilDe()) + '). Dozları donör formunda değiştirebilirsiniz.</div>' +
      (L.length ? '<div class="adlist">' + L.map(function (x) {
        return '<label class="opt' + (x.asiDisVar ? ' on' : '') + '"><input type="checkbox" data-act-change="adIsaret" data-id="' + h(x.d.id) + '"' + (x.asiDisVar ? ' checked' : '') + '><span><b>' + h(x.d.ad) + '</b> · ' + h(x.il || 'il yok') +
          '<div class="s">' + h([x.d.hk, x.d.hastane, 'aşı ' + DT.fmtShort(x.asi) + (x.asiGun > 1 ? '–' + DT.fmtShort(x.asi + x.asiGun - 1) : '')].filter(Boolean).join(' · ')) + '</div></span></label>';
      }).join('') + '</div>' : '<div class="small muted" style="padding:8px 2px">Bu dönemde ' + h(DT.ilAd()) + ' dışında oturan, aşıya başlayan donör yok.</div>') +
      '<div class="btns" style="margin-top:12px"><button class="btn pri" data-act="closeSheet">Tamam</button></div>');
  }
  // Excel'den içe aktarınca donör kimlikleri değişir: işaretler ve donöre özel saatler yeni kayıtlara bağlanır
  function giRelink(it, eski, yeni, anahtar) {
    var seen = {}, ids = [], idOf = anahtar ? function (k) { return k; } : function (k) { return k.split('|')[0]; };
    Object.keys(it || {}).forEach(function (k) { var id = idOf(k); if (!seen[id]) { seen[id] = 1; ids.push(id); } });
    var rel = HR.relink(ids.map(function (id) { return { donorId: id }; }), eski || [], yeni || []), map = {}, out = {};
    ids.forEach(function (id, i) { map[id] = rel[i] && rel[i].donorId; });
    Object.keys(it || {}).forEach(function (k) {
      var n = map[idOf(k)]; if (!n) return;
      if (anahtar) out[n] = it[k]; else { var p = k.split('|'); out[n + '|' + p[1] + '|' + p[2]] = it[k]; }
    });
    return out;
  }

  // aynı kişi kodu: ad soyad, hasta kodu ve donör numarası aynı yeni kayda taşınır. Önce iki tarihi de tutan kayıtlar, sonra kalanlarda
  // tarihlerden birini tutan (tek aday) ya da tek aday. Belirsiz kalanda kod taşınmaz (karar yeniden sorulur); bir yeni kayda tek kod.
  function kisiRelink(eski, yeni) {
    var kul = {}, kalan = [];
    var aday = function (o) { return yeni.filter(function (d) { return !kul[d.id] && eqi(d.ad, o.ad) && eqi(d.hk, o.hk) && eqi(d.dno, o.dno); }); };
    var ata = function (o, b) { if (b.length !== 1) return false; kul[b[0].id] = 1; b[0].kisi = DT.kisiKod(o); return true; };
    eski.forEach(function (o) {
      if (DT.kisiKod(o) && !ata(o, aday(o).filter(function (d) { return d.sk === o.sk && d.top === o.top; }))) kalan.push(o);
    });
    kalan.forEach(function (o) {
      var C = aday(o), b = C.filter(function (d) { return (o.top != null && d.top === o.top) || (o.sk != null && d.sk === o.sk); });
      ata(o, b.length ? b : C.length === 1 ? C : []);
    });
  }

  /* ---------------- Grup menüleri (Excel'deki PLANLAMA / TAKİP / DONÖR KAYIT VE ARŞİV / DASHBOARD sayfaları) ---------------- */
  // bölüm simgeleri (ana sayfa, Mihmandarlık ve bilgisayar menüsüyle aynı)
  var GIKON = { planlama: I.cal, takip: I.track, arsiv: I.doc, gunici: I.clock, eslesme: I.link, harcama: I.tl, mesai: I.clock, dashboard: I.chart };
  // sayfa simgeleri (bölüm menülerindeki renkli kartlar için)
  function svgIkon(p) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>'; }
  var IK = {
    kilit: svgIkon('<rect x="5" y="10.5" width="14" height="10.5" rx="2.2"/><path d="M8.2 10.5V7.8a3.8 3.8 0 0 1 7.6 0v2.7"/><path d="M12 14.6v2.4"/>'),
    list: svgIkon('<path d="M9 6.5h11M9 12h11M9 17.5h11"/><path d="M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" stroke-width="3"/>'),
    clipb: svgIkon('<rect x="5" y="4.5" width="14" height="16.5" rx="2"/><path d="M9 4.5V3h6v1.5M8.5 10h7M8.5 13.5h7M8.5 17h4"/>'),
    note: svgIkon('<path d="M6 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6z"/><path d="M6 3v18M3.5 7.5H6M3.5 12H6M3.5 16.5H6M10 8h5M10 12h5"/>'),
    syringe: svgIkon('<path d="m17.5 2.5 4 4M19.5 4.5l-3 3"/><path d="M16.5 7.5 7 17H4v-3l9.5-9.5z"/><path d="M4 17l-2 2M10.5 7.5l2 2M8 10l2 2"/>'),
    pulse: svgIkon('<path d="M2.5 12h4l2.5-6.5 4.5 13 2.5-6.5h5.5"/>'),
    drop: svgIkon('<path d="M12 3.5c3.3 3.9 5.8 7.2 5.8 10.2a5.8 5.8 0 0 1-11.6 0c0-3 2.5-6.3 5.8-10.2z"/><path d="M9.3 14.5a2.8 2.8 0 0 0 2.2 2.6"/>'),
    truck: svgIkon('<path d="M2.5 6.5h11V16h-11z"/><path d="M13.5 9.5h4l3 3.5v3h-7"/><circle cx="6.5" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>'),
    check: svgIkon('<circle cx="12" cy="12" r="9"/><path d="m8 12.2 2.8 2.8 5.2-5.6"/>'),
    shield: svgIkon('<path d="M12 3 4.5 6v5.6c0 4.5 3.1 8 7.5 9.4 4.4-1.4 7.5-4.9 7.5-9.4V6z"/><path d="m9 12 2.2 2.2 4-4.2"/>'),
    history: svgIkon('<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3 3.5V8h4.5"/><path d="M12 7.5V12l3.2 2"/>'),
    book: svgIkon('<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v14.5H6.5A1.5 1.5 0 0 0 5 19z"/><path d="M5 19a1.5 1.5 0 0 0 1.5 1.5H19"/><path d="M9 7.5h6"/>'),
    box: svgIkon('<rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v9.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V9"/><path d="M10 13h4"/>'),
    hasta: svgIkon('<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2.8h6V4"/><path d="M12 9v6.5M8.8 12.2h6.4"/>'),
    idcard: svgIkon('<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><circle cx="8.5" cy="11" r="2.2"/><path d="M5.5 16c.5-1.5 1.6-2.3 3-2.3s2.5.8 3 2.3M14 10h4.5M14 13.5h3"/>'),
    ban: svgIkon('<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>'),
    pin: svgIkon('<path d="M12 21s-6.5-5.5-6.5-10.8a6.5 6.5 0 0 1 13 0C18.5 15.5 12 21 12 21z"/><circle cx="12" cy="10" r="2.3"/>'),
    food: svgIkon('<path d="M7 3v8M4.5 3v4.5a2.5 2.5 0 0 0 5 0V3M7 11v10"/><path d="M17.5 21V3c-2 1.4-3.2 4-3.2 7.4V13h3.2"/>'),
    nakil: svgIkon('<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="m9 15.2 2 2 4-4.2"/>'),
    yenile: svgIkon('<path d="M20 11a8 8 0 0 0-14.6-4.4M4 3.5V8h4.5"/><path d="M4 13a8 8 0 0 0 14.6 4.4M20 20.5V16h-4.5"/>'),
    dots: svgIkon('<circle cx="5" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="19" cy="12" r="1.6" fill="currentColor"/>'),
    suzgec: svgIkon('<path d="M3.5 5h17l-6.5 7.6V19l-4 1.6v-8z"/>'),
    flask: svgIkon('<path d="M9 3h6M10 3v6.2L4.8 18.1A2 2 0 0 0 6.5 21h11a2 2 0 0 0 1.7-2.9L14 9.2V3"/><path d="M7.4 15h9.2"/>')
  };
  var SAYFA_IKON = {
    '/plan/takvim': I.cal, '/plan/program': IK.clipb, '/plan/haftalik': IK.list, '/plan/hplan': IK.note, '/plan/ajanda': I.clock, '/plan/uyarilar': I.warn,
    '/takip/surec': I.track, '/takip/saglik': IK.pulse, '/takip/asi': IK.syringe, '/takip/toplama': IK.drop, '/takip/tasima': IK.truck, '/takip/ekkons': I.users,
    '/takip/sonizlem': IK.check, '/takip/idm': IK.flask,
    '/donorler': I.users, '/kartlar': IK.idcard, '/hastalar': IK.hasta, '/arsiv/rapor': I.doc, '/arsiv/kapanis': IK.box, '/arsiv/gorev': IK.list, '/arsiv/tasima': IK.truck,
    '/arsiv/kilavuz': IK.book, '/arsiv/denetim': IK.shield, '/arsiv/degisiklik': IK.history, '/arsiv/oztest': IK.check, '/ayarlar/listeler': IK.list,
    '/dashboard': I.chart, '/dash/asamalar': I.track, '/dash/durma': IK.ban, '/dash/isyuku': I.users, '/dash/tasima': IK.truck, '/dash/asidis': IK.pin, '/dash/sonizlem': IK.check,
    '/dash/dli': I.tl, '/dash/raporlar': I.doc, '/gunici': I.clock, '/gunici/istatistik': I.chart,
    '/harcama': I.chart, '/harcama/kayitlar': IK.list, '/harcama/donorler': I.users, '/harcama/yemek': IK.food, '/harcama/veri': I.up, '/dash/surecharcama': I.track,
    '/mesai': I.chart, '/mesai/gun': I.clock, '/mesai/hafta': I.cal, '/mesai/aylik': I.chart, '/mesai/donem': I.doc, '/mesai/gorev': IK.pin, '/mesai/ayar': I.gear,
    '/es/kayitlar': IK.list, '/es/nakil': IK.nakil, '/es/bekleyen': I.clock, '/es/kontrol': IK.shield, '/es/dashboard': I.chart, '/es/yillik': I.chart, '/es/bolge': IK.pin,
    '/es/tur': I.users, '/es/bekleyenler': I.clock, '/es/numune': IK.flask, '/es/vazgecme': IK.ban, '/es/devirvaz': IK.ban, '/es/personel': I.users
  };
  // bölüm başlığı: bölüm renginde şerit, solda simge kutusu, sağ altta büyük soluk simge
  function gBaslik(renk, ikon, ad, altHtml) {
    return '<div class="ghead" style="' + renkStil(renk) + '"><span class="wm" aria-hidden="true">' + ikon + '</span><span class="ai">' + ikon + '</span>' +
      '<span class="grow"><span class="gt">' + h(ad) + '</span><span class="gs">' + altHtml + '</span></span></div>';
  }
  // menüde sayfanın yanındaki canlı sayı (yalnız hesabı hazır olanlar)
  function gSayi(yol) {
    if (yol === '/donorler') return D.length ? D.length + ' kayıt' : '';
    if (yol === '/kartlar') { var n = DT.kisiler(D).length; return n ? n + ' donör' : ''; }
    if (yol === '/hastalar') { var nh = DT.hastalar(D).length; return nh ? nh + ' hasta' : ''; }
    if (yol === '/plan/uyarilar') { var u = DT.alerts(D, today, '').length; return u ? u + ' uyarı' : ''; }
    if (yol === '/takip/sonizlem') { var z = izBekleyen(); return z ? z + ' iş' : ''; }
    if (yol === '/takip/surec') { var a = D.filter(function (x) { return !x.stopped && x.durum !== 'Toplama yapıldı' && (S(x.d.hk) || S(x.d.ad)); }).length; return a ? a + ' süreçte' : ''; }
    return '';
  }
  // bölümün sayfaları: bölüm renginde kartlar (simge, ad, açıklama; varsa canlı sayı sağ üstte, iş bekliyorsa beyaz)
  var G_DIKKAT = { '/plan/uyarilar': 1, '/takip/sonizlem': 1 };
  function gKartlar(pages, renk) {
    pages = pages.filter(function (pg) { return erisim(pg[0]); });
    return '<div class="gcards">' + pages.map(function (pg, sira) {
      var bb = BIR_YOL[pg[0]], ik = (bb && bb.ikon && bb.ad === pg[1] && bb.ikon) || SAYFA_IKON[pg[0]] || I.doc;
      var n = pg[3] ? '' : gSayi(pg[0]);
      return '<button class="gcard' + (pg[3] ? ' soon' : '') + '" style="' + renkStil(renk, sira) + '" ' + (pg[3] ? 'data-act="soon"' : 'data-act="goto" data-h="' + pg[0] + '"') + '>' +
        '<span class="wm" aria-hidden="true">' + ik + '</span><span class="ai">' + ik + '</span>' +
        (n ? '<span class="cn' + (G_DIKKAT[pg[0]] ? ' uy' : '') + '">' + h(n) + '</span>' : '') +
        '<span class="ct">' + h(pg[1]) + '</span><span class="cs">' + h(pg[3] ? 'Sonraki sürümde' : pg[2]) + '</span></button>';
    }).join('') + '</div>';
  }
  function scrGroup(k) {
    var g = GROUPS[k];
    var html = '<div class="page">' + gBaslik(g.renk, GIKON[k] || I.doc, g.ad, h(g.alt)) +
      (g.pages.length ? '' : '<div class="card pad"><b>Bu bölüm hazırlanıyor.</b><div class="small muted" style="margin-top:6px">Eşleşme tablosunun sayfaları buraya eklenecek.</div></div>') +
      (k === 'dashboard' ? dashKartlar() : gKartlar(g.pages, g.renk) + dashBagi(k)) + '</div>';
    return { title: basHarf(g.ad), html: html };
  }
  // Dashboard bölüm sayfası: altı başlık, her birinde sayfaları
  function dashKartlar() {
    return '<div class="gcards">' + DASH.map(function (d, sira) {
      return '<button class="gcard" style="' + renkStil(GROUPS.dashboard.renk, sira) + '" data-act="goto" data-h="' + d.sayfalar[0][0] + '">' +
        '<span class="wm" aria-hidden="true">' + d.ikon + '</span><span class="ai">' + d.ikon + '</span>' +
        (d.sayfalar.length > 1 ? '<span class="cn">' + d.sayfalar.length + '</span>' : '') +
        '<span class="ct">' + h(d.ad) + '</span><span class="cs">' + h(d.sayfalar.length > 1 ? d.sayfalar.map(function (s) { return s[1]; }).join(' · ') : d.alt) + '</span></button>';
    }).join('') + '</div><div class="hint" style="margin:8px 4px">Bütün istatistikler burada. Sayfaların üstünde başlıklar, altında başlığın sayfaları durur.</div>';
  }
  // istatistikleri Dashboard'a taşınan bölümde tek bağlantı
  var DASH_BAG = { gunici: 'personel', harcama: 'harcama', mesai: 'personel', eslesme: 'eslesme' };
  function dashBagi(k) {
    var d = DASH.filter(function (z) { return z.k === DASH_BAG[k]; })[0];
    if (d && personelMi()) return erisim(d.sayfalar[0][0]) ? '<div class="sec-title">İstatistikler</div>' + gKartlar([[d.sayfalar[0][0], d.ad + ' istatistikleri', d.alt]], GROUPS.dashboard.renk) : '';
    return d ? '<div class="sec-title">İstatistikler</div>' + gKartlar([[d.sayfalar[0][0], 'Dashboard › ' + d.ad, d.alt]], GROUPS.dashboard.renk) : '';
  }

  /* ---------------- Donör listesi ---------------- */
  var DFILTERS = [['all', 'Tümü'], ['active', 'Süreçte'], ['done', 'Toplama yapıldı'], ['stopped', 'Durdu'], ['kontrol', 'Kontrol notu']];
  function dfilterFn(k) {
    if (k === 'active') return function (x) { return !x.stopped && x.durum !== 'Toplama yapıldı'; };
    if (k === 'done') return function (x) { return x.durum === 'Toplama yapıldı'; };
    if (k === 'stopped') return function (x) { return x.stopped; };
    if (k === 'kontrol') return function (x) { return !!x.kontrol; };
    return function () { return true; };
  }
  function filteredDonors() {
    var f = dfilterFn(ui.dfilter), q = fold(ui.search.trim()), arr = D.filter(f);
    if (q) {
      var terms = q.split(/\s+/);
      arr = arr.filter(function (x) {
        var d = x.d, hay = fold([d.hk, d.dno, d.ad, d.tel, d.ikamet, d.hastane, d.bolge, d.aciklama, d.personel, d.yontem].join(' '));
        var hayDigits = S(d.tel).replace(/\D/g, '');
        return terms.every(function (t) { return hay.indexOf(t) >= 0 || (/^\d{3,}$/.test(t) && hayDigits.indexOf(t) >= 0); });
      });
    }
    if (ui.dsort === 'new') arr = arr.slice().reverse();
    else if (ui.dsort === 'top') arr = arr.slice().sort(function (a, b) { return (b.d.top || -1) - (a.d.top || -1) || b.i - a.i; });
    else if (ui.dsort === 'sk') arr = arr.slice().sort(function (a, b) { return (b.d.sk || -1) - (a.d.sk || -1) || b.i - a.i; });
    else if (ui.dsort === 'ad') arr = arr.slice().sort(function (a, b) { return S(a.d.ad).localeCompare(S(b.d.ad), 'tr'); });
    return arr;
  }
  function donorItem(x) {
    var d = x.d, chips = [];
    if (d.sk != null) chips.push('<span class="pillx p-sk">SK ' + DT.fmtShort(d.sk) + '</span>');
    if (x.asi != null) chips.push('<span class="pillx p-asi">Aşı ' + DT.fmtShort(x.asi) + '</span>');
    if (d.top != null) chips.push('<span class="pillx p-top">Top. ' + DT.fmtShort(d.top) + '</span>');
    if (S(d.personel)) chips.push('<span class="pillx p-grey">' + h(d.personel) + '</span>');
    var t2 = [x.kisiN > 1 ? x.kisiSira + '. süreç' : '', d.hk, d.hastane, d.yontem].filter(Boolean).join(' · ');
    return '<a class="item' + (x.stopped ? ' stopped' : '') + '" data-act="donor" data-id="' + h(d.id) + '"' + basHarfRozet(d.ad || d.hk) + '><div class="t1"><span class="name">' + h(d.ad || d.hk || '(adsız)') + '</span>' +
      (x.kontrol ? '<span class="warnicon" title="' + h(x.kontrol) + '">' + I.warn + '</span>' : '') +
      '<span class="pillx ' + durumCls(x.durum) + '">' + h(x.durum) + '</span></div><div class="t2 ellipsis">' + h(t2) + '</div>' +
      (chips.length ? '<div class="t3">' + chips.join('') + '</div>' : '') + '</a>';
  }
  function donorListHtml() {
    var arr = filteredDonors();
    if (!arr.length) return '<div class="card">' + emptyBox(state.donors.length ? 'Eşleşen kayıt yok' : 'Henüz donör yok', state.donors.length ? 'Aramayı ya da filtreyi değiştirin.' : '') + '</div>';
    var shown = arr.slice(0, ui.dlimit);
    return '<div class="summary">' + arr.length + ' kayıt</div><div class="card list">' + shown.map(donorItem).join('') + '</div>' +
      (arr.length > shown.length ? '<button class="btn block" data-act="more">Daha fazla göster (' + (arr.length - shown.length) + ')</button>' : '');
  }
  function scrDonors() {
    var counts = {}; DFILTERS.forEach(function (f) { counts[f[0]] = D.filter(dfilterFn(f[0])).length; });
    var html = '<div class="page flush">' + groupSeg('arsiv', '/donorler') + '<div class="seg sub">' + DFILTERS.map(function (f) {
      return '<button class="' + (ui.dfilter === f[0] ? 'on' : '') + '" data-act="dfilter" data-v="' + f[0] + '">' + f[1] + '<span class="c">' + counts[f[0]] + '</span></button>';
    }).join('') + '</div>' +
      '<div class="toolbar"><div class="search grow">' + I.search + '<input class="inp" type="search" placeholder="Ad, hasta kodu, telefon, hastane…" value="' + h(ui.search) + '" data-ui="search"></div>' +
      '<select class="inp" data-ui="dsort" style="flex:none;width:auto">' +
      [['new', 'Son eklenen'], ['top', 'Toplama'], ['sk', 'Sağlık k.'], ['ad', 'Ad']].map(function (o) { return '<option value="' + o[0] + '"' + (ui.dsort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') +
      '</select></div><div class="btns" style="margin-bottom:10px"><button class="btn pdfbtn" data-act="pdfPick">' + I.up + 'PDF’ten donör ekle</button><button class="btn pdfbtn" data-act="mailDurum">' + I.mail + 'Mailden iptal / erteleme</button></div><div id="dlist">' + donorListHtml() + '</div></div>' +
      '<button class="fab" data-act="newDonor" aria-label="Yeni donör">' + I.plus + '</button>';
    return { title: 'Donör Kayıt', html: html };
  }

  /* ---------------- Donör ayrıntısı ---------------- */
  function scrDonor(id) {
    var x = byId[id];
    if (!x) return { title: 'Donör', back: true, html: '<div class="page">' + emptyBox('Kayıt bulunamadı', 'Silinmiş olabilir.') + '</div>' };
    var d = x.d, L = state.lists;
    var html = '<div class="page"><div class="card dhead"><div class="dvit"' + basHarfRozet(d.ad || d.hk) + '><div class="n">' + h(d.ad || '(adsız)') + '</div><div class="c">' + h([d.hk, d.dno].filter(Boolean).join(' · ')) + '</div>' +
      '<div class="dd"><span class="pillx ' + durumCls(x.durum) + '">' + h(x.durum) + '</span>' + (x.stopped ? ' <span class="pillx p-grey">Plan ve listelerden çıkarıldı</span>' : '') + '</div></div>' +
      '<div class="btns"><button class="btn pri" data-act="editDonor" data-id="' + h(id) + '">' + I.edit + 'Düzenle</button>' +
      (telHref(d.tel) ? '<a class="btn" href="' + h(telHref(d.tel)) + '">' + I.phone + 'Ara</a>' : '') +
      '<button class="btn" data-act="copyDonor" data-id="' + h(id) + '">' + I.copy + 'Kopyala</button></div>' +
      '<button class="btn block pdfbtn" data-act="durumNew" data-id="' + h(id) + '" style="margin-top:8px">İptal / red / erteleme ekle</button>' +
      '<div class="btns" style="margin-top:8px"><button class="btn" data-act="goto" data-h="/kart/' + h(id) + '">' + I.users + 'Donör kartı' + (x.kisiN > 1 ? ' · ' + x.kisiN + ' süreç' : '') + '</button>' +
      (DT.hkAnahtar(d.hk) ? '<button class="btn" data-act="goto" data-h="' + h(hastaYol(d.hk)) + '">' + IK.hasta + 'Hasta kartı</button>' : '') + '</div></div>';
    if (x.issues.length) html += '<div class="issues"><b>Kontrol</b>' + x.issues.map(h).join('<br>') + '</div>';
    html += kisiUyariHtml(x);
    // Süreç: eşleşmeden sona
    var izR = DT.izlemTakipte(state, x) ? DT.izlem(state, x, today) : null;
    var sr = DT.surec(state, x, today, esDonor(x), { esYuklu: esYuklu() });
    html += '<div class="sec-title">Süreç · eşleşmeden sona' + (x.kisiN > 1 ? ' · ' + x.kisiSira + '. süreç' : '') + '</div><div class="card srcard">' + srCubuk(sr.sira, sr.uygulanir, sr.durdu, sr.asama === 'bitti') + srAdimlar(sr) + '</div>' + kisiBolum(x);
    if (izR) html += '<div class="sec-title">Son izlem görevleri</div><div class="card">' + izSatir(izR, true) + '</div>';
    // Görevler
    var mine = pool.filter(function (t) { return t.i === x.i && DT.gorunur(x, t); });
    if (mine.length) {
      html += '<div class="sec-title">Görevler ve personel</div><div class="card">' + mine.map(function (t) { return taskCard(t, true); }).join('') + '</div>' +
        '<div class="note" style="margin:-4px 6px 8px">Personel düğmesine dokunarak göreve kişi atayın. Atama Takvim, Çalışma Programı ve takip listelerine yansır.</div>';
    }
    var rows = [['Hasta kodu', d.hk, hkBag([d.hk])], ['Donör numarası', d.dno], ['Ad soyad', d.ad], ['Telefon', d.tel], ['İkameti', d.ikamet + (x.ankara === 1 ? ' (' + DT.ilAd() + ' içi)' : x.ankara === 0 ? ' (' + DT.ilAd() + ' dışı)' : '')],
      ['Yöntemi', d.yontem], ['Hastane', d.hastane], ['Açıklama', d.aciklama]].concat(x.stopped ? [['Süreç durma tarihi', d.durTarih != null ? DT.fmt(d.durTarih) : 'kayıtlı değil']] : []).concat([['Nakil merkezi', S(d.bolge) + (x.sehir ? ' · ' + x.sehir : '')],
      ['İlgilenen personel', d.personel], ['Taşıyan personel', d.tasiyan], ['Diğer bölge personeli', DT.bolgePersYazi(d.bolgePers)], ['Ulaşım', d.ulasim], ['Konaklama', d.konaklama], ['IDM', d.idm ? '✓' : '']]);
    html += '<div class="sec-title">Bilgiler</div><div class="card dl">' + rows.map(function (r) { return '<div>' + h(r[0]) + '</div><div>' + (r[2] || (r[1] ? h(r[1]) : '<span class="muted">—</span>')) + '</div>'; }).join('') + '</div>' +
      hrDonorSection(x) + dkDonorKart(id) +
      '<button class="btn danger block" data-act="delDonor" data-id="' + h(id) + '" style="margin-top:8px">Kaydı sil</button></div>';
    return { title: d.ad || 'Donör', back: true, html: html, tab: 'donorler' };
  }

  /* ---------------- Aynı kişi (aynı ad soyad kararı) ----------------
   * Aynı ad soyadlı kayıtlar için kullanıcı kimin kim olduğunu seçer (d.kisi kodu, DT.kisiAta). Aynı kişinin kayıtları bir donörün
   * süreçleri olarak birlikte gösterilir; kararı verilen ad soyad Veri Denetimi’nde uyarı vermez. */
  function adGrubu(x) {
    var k = fold(DT.xtrim(x.d.ad));
    return (k ? D.filter(function (y) { return fold(DT.xtrim(y.d.ad)) === k; }) : [x]).sort(DT.kisiSirala);
  }
  function kisiGrubu(x) {
    return (x.kisiK ? D.filter(function (y) { return y.kisiK === x.kisiK; }) : [x]).sort(DT.kisiSirala);
  }
  // donör numarası ve kişi karışması uyarıları (donör sayfası ve kart; X: kişinin kayıtları)
  function kisiUyariHtml(x, X) {
    X = X || [x];
    var html = '', no = function (y) { return S(y.d.dno).trim(); }, sn = function (y) { return X.length > 1 ? (X.indexOf(y) + 1) + '. süreç' : 'bu kayıt'; };
    var bos = X.filter(function (y) { return !no(y); }), bic = X.filter(function (y) { return no(y) && !DT.donorNoBicim(y.d.dno); });
    if (bos.length) html += '<div class="issues kisiuy"><b>Donör numarası yok</b>' + h(bos.map(sn).join(', ')) + ': donör numarası kişiyi belirler; girilmezse süreç donörün öteki ' +
      'süreçleriyle ve eşleşme kaydıyla birleşmez.<button class="btn sm" data-act="editDonor" data-id="' + h(bos[0].d.id) + '">' + I.edit + 'Düzenle</button></div>';
    if (bic.length) html += '<div class="issues kisiuy"><b>Donör numarası biçimi</b>' + h(bic.map(function (y) { return sn(y) + ': ' + no(y); }).join(' · ')) +
      ' · donör numarası bir harf ve 14 rakamdır. Yanlış yazılmışsa düzeltin.<button class="btn sm" data-act="editDonor" data-id="' + h(bic[0].d.id) + '">' + I.edit + 'Düzenle</button></div>';
    X.filter(function (y) { return y.noAdFarkli; }).slice(0, 1).forEach(function (y) {
      var adlar = {}; D.forEach(function (q) { if (q.noK === y.noK && S(q.d.ad).trim()) adlar[S(q.d.ad).trim()] = 1; });
      html += '<div class="issues"><b>Aynı donör numarası farklı adla</b>' + h(no(y)) + ' numarası şu adlarla kayıtlı: ' + h(Object.keys(adlar).join(' · ')) +
        '. Numara kişiye özeldir: kayıtlar karışmış olabilir. Yanlış olan kaydın numarasını ya da adını düzeltin.</div>';
    });
    if (!X.some(function (y) { return y.noCakisma; }) && X.some(function (y) { return y.noYazim; })) {
      var yz = {}, y0 = X.filter(function (y) { return y.noYazim; })[0];
      D.forEach(function (q) { if (q.noK === y0.noK && no(q)) yz[DT.noTam(q.d.dno)] = 1; });
      html += '<div class="issues"><b>Donör numarası farklı yazılmış</b>Aynı numara (ilk 12 rakam) kayıtlarda farklı yazılmış: ' + h(Object.keys(yz).join(' · ')) +
        '. Süreçler aynı donörde birleşir; yanlış yazılan kaydı düzeltin.</div>';
    }
    if (X.some(function (y) { return y.noCakisma; })) {
      var nolar = {}; X.forEach(function (y) { if (no(y)) nolar[no(y)] = 1; });
      html += '<div class="issues"><b>Bir kişide birden çok donör numarası</b>Aynı kişi olarak bağlı süreçlerde numaralar farklı: ' + h(Object.keys(nolar).join(' · ')) +
        '. Yanlış yazılan numarayı düzeltin.</div>';
    }
    var du = X.filter(function (y) { return y.dupAd; })[0];
    if (du) html += '<div class="issues kisiuy"><b>Aynı ad soyad, başka donör numarası</b>Bu ad soyad başka numarayla ' + (adGrubu(du).filter(function (y) { return y.kisiK !== du.kisiK; }).length) +
      ' kayıtta daha var. Numara kişiye özel olduğu için farklı kişiler sayılır; numara yanlış yazılmışsa o kaydı düzeltin.<button class="btn sm" data-act="kisiSec" data-id="' + h(du.d.id) + '">' + I.users + 'Kayıtları gör</button></div>';
    return html;
  }
  function kisiOzet(y) {
    var d = y.d, fs = function (v) { return DT.fmtShort(v) + '.' + String(DT.year(v)).slice(2); };
    return [d.hk, d.dno, d.yontem, d.hastane, d.sk != null ? 'SK ' + fs(d.sk) : '', d.top != null ? 'toplama ' + fs(d.top) : ''].filter(function (v) { return S(v).trim(); }).join(' · ');
  }
  function kisiEtiket(y) {
    return '<span class="pillx ' + durumCls(y.durum) + '">' + h(y.durum) + '</span>' + (y.dli ? ' <span class="pillx p-tas">DLİ</span>' : '');
  }
  function kisiBolum(x) {
    var A = x.adN > 1 ? adGrubu(x) : [x], K = x.kisiN > 1 ? kisiGrubu(x) : null, html = '';
    if (K) {
      html += '<div class="sec-title">Aynı donörün süreçleri<span class="cnt">' + K.length + '</span></div><div class="card list">' + K.map(function (y, i) {
        var bu = y === x, ac = S(y.d.aciklama).trim();
        return '<' + (bu ? 'div class="item kisibu"' : 'a class="item" data-act="donor" data-id="' + h(y.d.id) + '"') + '><div class="t1"><span class="name">' + (i + 1) + '. süreç' + (bu ? ' · bu kayıt' : '') + '</span>' + kisiEtiket(y) + '</div>' +
          '<div class="t2">' + h(kisiOzet(y)) + '</div>' + (ac ? '<div class="t2 ellipsis muted">' + h(ac) + '</div>' : '') + '</' + (bu ? 'div' : 'a') + '>';
      }).join('') + '</div>';
    }
    // aynı ad soyadlı, başka numaralı kayıtlar: farklı kişi
    var ayri = A.filter(function (y) { return y.kisiK !== x.kisiK; });
    if (K || (ayri.length && !x.dupAd)) {
      html += '<div class="note kisinot">' + (K ? 'Aynı donör numaralı kayıtlar bir donörün süreçleri olarak birlikte görünür. <a href="#" data-act="goto" data-h="/kart/' + h(x.d.id) + '">Donör kartı</a>' : '') +
        (ayri.length && !x.dupAd ? (K ? ' · ' : '') + 'Aynı ad soyadlı ' + ayri.length + ' kayıt başka donör numarasıyla: farklı kişi.' : '') + '</div>';
    }
    return html;
  }
  function kisiSheet(id) {
    var x = byId[id];
    if (!x) return;
    var A = adGrubu(x);
    if (A.length < 2) { toast('Bu ad soyadla başka kayıt yok'); return; }
    // kişiler: donör numarası (ve varsa kişi kodu) üzerinden; aynı numaralı kayıtlar ayrılamaz
    var K = [], yer = {}, HARF = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    A.forEach(function (y) { if (yer[y.kisiK] == null) { yer[y.kisiK] = K.length; K.push({ X: [] }); } K[yer[y.kisiK]].X.push(y); });
    var liste = K.map(function (p, j) {
      var no = {}; p.X.forEach(function (y) { if (S(y.d.dno).trim()) no[S(y.d.dno).trim()] = 1; });
      return '<div class="kisig"><div class="kisigb"><b>Kişi ' + (HARF[j] || j + 1) + '</b> · ' + (Object.keys(no).length ? 'donör no ' + h(Object.keys(no).join(' · ')) : 'donör numarası yok') +
        ' · ' + p.X.length + ' süreç</div>' + p.X.map(function (y) {
          var ac = S(y.d.aciklama).trim();
          return '<div class="kisirow' + (y === x ? ' bu' : '') + '"><div class="kib"><div class="t1">' + kisiEtiket(y) + (y === x ? '<span class="muted small"> bu kayıt</span>' : '') + '</div>' +
            '<div class="t2">' + h(kisiOzet(y)) + '</div>' + (ac ? '<div class="t2 muted">' + h(ac.length > 80 ? ac.slice(0, 79) + '…' : ac) + '</div>' : '') + '</div>' +
            (y === x ? '' : '<button type="button" class="btn sm" data-act="kisiAc" data-id="' + h(y.d.id) + '">Aç</button>') + '</div>';
        }).join('') + '</div>';
    }).join('');
    var karar = A.every(function (y) { return DT.kisiKod(y.d); });
    openSheet('<h3>Aynı ad soyad: ' + h(x.d.ad) + '</h3><div class="sub">Donör numarası kişiye özeldir: aynı numaralı kayıtlar bir donörün süreçleridir ve birlikte görünür; ' +
      'farklı numaralar farklı kişidir. Numara yanlış yazılmışsa kaydı açıp düzeltin; düzeltince süreçler kendiliğinden birleşir.</div>' +
      '<div class="kisil">' + liste + '</div>' +
      '<div class="btns" style="margin-top:12px"><button class="btn" data-act="closeSheet">Kapat</button>' +
      (K.length > 1 && !karar ? '<button class="btn pri" id="kiOk">Farklı kişiler, uyarıyı kapat</button>' : '') + '</div>');
    var ok = $('#kiOk');
    if (ok) ok.onclick = function () {
      var n = DT.kisiAta(A.map(function (y) { return y.d; }), A.map(function (y) { return yer[y.kisiK] + 1; }), DT.yeniKisiKod(state.donors));
      closeSheet();
      dkKaynak = 'Aynı ad soyad kararı';
      if (n) commit(); else render(true);
      toast('Kaydedildi: farklı kişiler');
    };
  }
  // Düzeltme dosyası (DT.duzeltmePlan): kayıtlarla eşleştirilir, ne değişeceği gösterilir; işaretli gruplar onayla uygulanır
  function duzeltmeSheet(o) {
    var P = DT.duzeltmePlan(state.donors, o);
    var ESA = { tarih: 'tarihi dosyadakinden farklı: karar uygulanır, veri değişmez', yok: 'bu cihazda bulunamadı', coklu: 'birden çok aday var, seçilemedi' };
    var DUR = { zaten: 'zaten böyle', farkli: 'bu cihazda başka değer var: uygulanmaz', tarih: 'kayıt tam eşleşmedi: uygulanmaz', yok: 'kayıt yok', izinsiz: 'bu alan dosyayla değiştirilemez' };
    var dg = function (a, v) { return v == null || v === '' ? '—' : a === 'durTarih' ? DT.fmt(v) : String(v); };
    var fs = function (v) { var t = v ? DT.fromIso(String(v)) : null; return t == null ? '' : DT.fmt(t); };
    var isli = P.filter(function (p) { return p.is; }), kSay = isli.filter(function (p) { return p.karar; }).length;
    var aSay = isli.reduce(function (n, p) { return n + p.uygula; }, 0), bul = P.reduce(function (n, p) { return n + p.bulunan; }, 0), top = P.reduce(function (n, p) { return n + p.R.length; }, 0);
    var grup = function (p, i) {
      var g = p.g;
      var ust = '<b>' + h(g.ad) + '</b> · ' + (g.karar === 'ayni' ? 'aynı kişi' : 'farklı kişiler') + ' · ' + p.R.length + ' kayıt' + (p.uygula ? ' · <span class="dzdeg">' + p.uygula + ' alan değişecek</span>' : '');
      var alt = p.R.map(function (r) {
        var k = r.k, t = [S(k.hk), k.sk ? 'SK ' + fs(k.sk) : '', k.top ? 'toplama ' + fs(k.top) : ''].filter(Boolean).join(' · ');
        return '<div class="dzr">' + h(t) + (ESA[r.es] ? ' <span class="dzuy">' + h(ESA[r.es]) + '</span>' : '') + r.degisiklik.map(function (z) {
          return '<div class="dzd' + (z.durum === 'uygula' ? '' : ' x') + '">' + h(DT.DUZ_ALAN[z.alan] || z.alan) + ': ' + h(dg(z.alan, z.durum === 'farkli' ? z.simdi : z.eski)) + ' → <b>' + h(dg(z.alan, z.yeni)) + '</b>' +
            (DUR[z.durum] ? ' <span class="dzuy">' + h(DUR[z.durum]) + '</span>' : '') + '</div>';
        }).join('') + '</div>';
      }).join('');
      var bos = (p.noCift ? '<div class="dzr"><span class="dzuy">Aynı donör numaralı kayıtlar farklı kişi sayılamaz (numara kişiye özel); numara yanlışsa kaydı düzeltin.</span></div>' : '') +
        (p.is ? '' : '<div class="dzr muted">' + (p.kararVar ? (p.ayniNo ? 'Zaten aynı kişi: donör numaraları aynı' : 'Zaten uygulanmış') : p.bulunan < 2 ? 'Uygulanacak bir şey yok: kayıtlar bu cihazda bulunamadı' : 'Uygulanacak bir şey yok') + '</div>');
      return '<label class="dzg' + (p.is ? '' : ' off') + '"><input type="checkbox" data-i="' + i + '"' + (p.is ? ' checked' : ' disabled') + '><div class="dzi"><div class="dzu">' + ust + '</div>' +
        (g.not ? '<div class="dzn">' + h(g.not) + '</div>' : '') + alt + bos + '</div></label>';
    };
    openSheet('<h3>' + h(o.ad || 'Düzeltme dosyası') + '</h3><div class="sub">' + (o.not ? h(o.not) + ' ' : '') + 'Dosyada ' + P.length + ' grup, ' + top + ' kayıt var; bu cihazda bulunan: ' + bul + ' kayıt. ' +
      'Uygulanacak: ' + ([kSay ? kSay + ' grupta aynı ad soyad kararı' : '', aSay ? aSay + ' alanda veri değişikliği' : ''].filter(Boolean).join(', ') || 'yok') +
      '. Aynı donör numaralı kayıtlar zaten aynı kişidir. İşaretini kaldırdığınız grup uygulanmaz. Değişiklikler Değişiklik Kaydı’na yazılır.</div>' +
      '<div class="dzlist" id="dzList">' + P.map(grup).join('') + '</div>' +
      '<div class="btns" style="margin-top:12px"><button class="btn" data-act="closeSheet">Vazgeç</button><button class="btn pri" id="dzOk">Uygula</button></div>');
    var secili = function () {
      return Array.prototype.map.call($('#dzList').querySelectorAll('input:checked'), function (c) { return P[+c.dataset.i]; });
    };
    var say = function () { var n = secili().length; $('#dzOk').textContent = n ? 'Uygula (' + n + ' grup)' : 'Seçili grup yok'; $('#dzOk').disabled = !n; };
    $('#dzList').addEventListener('change', say); say();
    $('#dzOk').onclick = function () {
      var S2 = secili();
      if (!S2.length) return;
      var u = DT.duzeltmeUygula(S2, state.donors);
      closeSheet();
      dkKaynak = 'Düzeltme dosyası' + (o.ad ? ' · ' + o.ad : '');
      commit();
      toast(([u.karar ? u.karar + ' grupta karar' : '', u.degisiklik ? u.degisiklik + ' alan' : ''].filter(Boolean).join(', ') || 'Değişiklik yok') + (u.karar || u.degisiklik ? ' uygulandı' : ''));
      if (location.hash !== '#/arsiv/denetim') go('/arsiv/denetim');
    };
  }

  /* ---------------- Donör Kartı: her donör bir kez, bütün süreçleriyle ----------------
   * Kişi: aynı kişi kodunu (d.kisi) taşıyan kayıtlar birlikte, kodsuz kayıt tek başına (DT.kisiler). Kart: kimlik (en son süreçten;
   * süreçlerde farklı yazılmışsa hepsi), özet (süreç, toplama, DLİ, duran, harcama, yemek kartı) ve süreçler (sırayla; her biri adımları
   * ve bilgileriyle, en sonuncusu açık). */
  function kartTarih(v) { return v == null ? '' : DT.fmt(v) + ' ' + gunAd(v); }
  function kartOzet(X) {
    var top = X.filter(function (y) { return !y.stopped && y.d.top != null && y.d.top <= today; });
    var dur = {};
    X.forEach(function (y) { if (y.stopped) { var k = DT.durmaDurum(y); dur[k] = (dur[k] || 0) + 1; } });
    return { surec: X.length, toplama: top.length, per: top.filter(function (y) { return !y.kem; }).length, kem: top.filter(function (y) { return y.kem; }).length,
      dli: X.filter(function (y) { return y.dli; }).length, durdu: X.filter(function (y) { return y.stopped; }).length, dur: dur,
      hr: X.reduce(function (a, y) { return a + (y.h ? y.h.toplam : 0); }, 0), yk: X.reduce(function (a, y) { return a + (y.yk ? y.yk.toplam : 0); }, 0),
      ykN: X.reduce(function (a, y) { return a + (y.yk ? y.yk.n : 0); }, 0) };
  }
  // süreçlerde yazılmış farklı değerler (en yeniden eskiye)
  function kartDegerler(X, f) {
    var o = [];
    X.slice().reverse().forEach(function (y) { var v = DT.xtrim(y.d[f]); if (v && !o.some(function (q) { return eqi(q, v); })) o.push(v); });
    return o;
  }
  // hasta kodları: Hasta Kartı bağlantısı
  function hkBag(L) {
    L = (L || []).filter(function (v) { return DT.hkAnahtar(v); });
    return L.length ? L.map(function (v) { return '<a class="hklnk" data-act="goto" data-h="' + h(hastaYol(v)) + '">' + h(DT.xtrim(v)) + '</a>'; }).join(' · ') : '';
  }
  function kartSurec(y, i, acik, o) {
    o = o || {};
    var d = y.d, sr = DT.surec(state, y, today, esDonor(y), { esYuklu: esYuklu() }), ir = DT.izlemTakipte(state, y) ? DT.izlem(state, y, today) : null;
    var ac = S(d.aciklama).trim(), ozet = d.top != null ? 'toplama ' + DT.fmt(d.top) : d.sk != null ? 'sağlık kontrolü ' + DT.fmt(d.sk) : 'tarih yok';
    var rows = [['Hasta kodu', d.hk], ['Hastane', d.hastane], ['Yöntemi', S(d.yontem) + (y.dli ? ' · DLİ' : '')],
      ['Sağlık kontrolü', kartTarih(d.sk)], ['Toplama', kartTarih(d.top)], ['Son izlem', y.sonIzlem != null ? kartTarih(y.sonIzlem) + (d.sonIzlemManual != null ? ' · elle girildi' : '') : ''],
      ['Nakil merkezi', S(d.bolge) + (y.sehir ? ' · ' + y.sehir : '')], ['İlgilenen personel', d.personel], ['Taşıyan personel', d.tasiyan], ['Diğer bölge personeli', DT.bolgePersYazi(d.bolgePers)],
      ['Durum', S(y.durum) + (y.stopped ? ' · durma tarihi ' + (d.durTarih != null ? DT.fmt(d.durTarih) : 'kayıtlı değil') : '')], ['Açıklama', ac],
      ['Harcama', y.h && y.h.toplam && !personelMi() ? tl(y.h.toplam, true) : ''], ['Yemek kartı', y.yk && y.yk.n && !personelMi() ? tl(y.yk.toplam, true) + ' · ' + y.yk.n + ' yükleme' : '']]
      .filter(function (r) { return S(r[1]).trim(); });
    return '<details class="kartsr"' + (acik ? ' open' : '') + '><summary><div class="t1"><b>' + h(o.baslik || i + '. süreç') + '</b> ' + kisiEtiket(y) + '</div><div class="t2">' + h([ozet, d.hastane, o.hastada ? d.dno : d.hk].filter(function (v) { return S(v).trim(); }).join(' · ')) + '</div></summary>' +
      '<div class="kartic">' + srCubuk(sr.sira, sr.uygulanir, sr.durdu, sr.asama === 'bitti') + srAdimlar(sr) +
      (ir ? '<div class="kartiz">' + izSatir(ir, true) + '</div>' : '') +
      '<div class="dl kartdl">' + rows.map(function (r) { return '<div>' + h(r[0]) + '</div><div>' + h(r[1]) + '</div>'; }).join('') + '</div>' +
      '<div class="btns" style="margin-top:10px"><button class="btn" data-act="donor" data-id="' + h(d.id) + '">' + I.open + 'Süreç kaydını aç</button>' +
      (o.hastada ? '<button class="btn" data-act="goto" data-h="/kart/' + h(d.id) + '">' + I.users + 'Donör kartı</button>' :
        DT.hkAnahtar(d.hk) ? '<button class="btn" data-act="goto" data-h="' + h(hastaYol(d.hk)) + '">' + IK.hasta + 'Hasta kartı</button>' : '') + '</div></div></details>';
  }
  // ---- Donör Kartı geçmişi: kişinin bütün süreçlerinde her adım, en yeniden eskiye ----
  var KG_KAT = [['hepsi', 'Tümü'], ['durum', 'Durum'], ['eslesme', 'Eşleşme'], ['adim', 'Süreç adımları'], ['gunici', 'Gün içi'], ['harcama', 'Harcama'], ['duzen', 'Kayıt değişiklikleri']];
  // kişinin eşleşme kayıtları (donör numarasından; Bağışçı Unit No) ve bağlı olduğu süreç (ES.donorKaydi)
  function kisiEsler(X) {
    if (!esYuklu()) return [];
    var dz = esDizin(), gor = {}, bag = {}, out = [];
    X.forEach(function (y, i) { var r = ES.donorKaydi(dz, y.d, today); if (r && !bag[r.id]) bag[r.id] = i + 1; });
    X.forEach(function (y) {
      (dz[ES.unitAnahtar(y.d.dno)] || []).forEach(function (r) { if (!gor[r.id]) { gor[r.id] = 1; out.push({ r: r, sure: bag[r.id] || 0, id: y.d.id }); } });
    });
    return out.sort(function (p, q) { return (typeof q.r.talep === 'number' ? q.r.talep : -1) - (typeof p.r.talep === 'number' ? p.r.talep : -1); });
  }
  function esOlumsuz(d) { return /inaktivasyon|iptal|vazge|\bred\b|\bex\b/.test(DT.fold(d)); }
  function kartEslesmeHtml(E, cok, bosYazi) {
    var bas = '<div class="sec-title">Eşleşme' + (E.length ? '<span class="cnt">' + E.length + '</span>' : '') + '</div>';
    if (!esYuklu()) return bas + '<div class="card pad small muted">Eşleşme tablosu yüklenmemiş. EŞLEŞME › Eşleşme Kayıtları’ndan yüklenince bu donörün bütün eşleşmeleri burada ve geçmişte görünür.</div>';
    if (!E.length) return bas + '<div class="card pad small muted">' + h(bosYazi || 'Eşleşme tablosunda bu donör numarasıyla kayıt yok.') + '</div>';
    return bas + '<div class="card list">' + E.map(function (o) {
      var r = o.r, chips = [];
      if (o.etiket) chips.push('<span class="pillx p-pri">' + h(o.etiket) + '</span>');
      else if (o.sure && cok) chips.push('<span class="pillx p-pri">' + o.sure + '. süreç</span>');
      chips = chips.concat(esMkRozet(r), esEkRozet(r));
      if (esV(r.nDurum)) chips.push('<span class="pillx ' + (ES.eqx(r.nDurum, 'Alındı') ? 'p-top' : ES.eqx(r.nDurum, 'Beklemede') ? 'p-asi' : 'p-grey') + '">Numune: ' + h(esV(r.nDurum)) + (r.numune != null ? ' ' + DT.fmtShort(r.numune) : '') + '</span>');
      if (ES.eqx(r.devir, 'Devreden GVM')) chips.push('<span class="pillx p-sk">Gelen: ' + h(esV(r.devreden).replace(' GVM', '') || '?') + (r.devirT != null ? ' ' + DT.fmtShort(r.devirT) : '') + '</span>');
      if (ES.eqx(r.devir, 'Devir Yapılan GVM')) chips.push('<span class="pillx p-or">Devredildi: ' + h(esV(r.devirYapilan).replace(' GVM', '') || '?') + (r.devirT != null ? ' ' + DT.fmtShort(r.devirT) : '') + '</span>');
      if (esV(r.pers)) chips.push('<span class="pillx p-grey">' + h(esV(r.pers)) + '</span>');
      var t2 = [esV(r.oran) ? esV(r.oran).replace('\\', '/') + ' eşleşme' : '', esV(r.tur), esV(r.yas), esV(r.kbm) || esV(r.gvm)].filter(Boolean).join(' · ');
      return '<a class="item" data-act="goto" data-h="/es/kayit/' + h(r.id) + '"><div class="t1"><span class="name">Talep ' + h(r.talep != null ? DT.fmt(r.talep) : r.talepTx ? '“' + r.talepTx + '”' : 'tarihi yok') + '</span>' +
        '' + esDurumPill(r) + '</div>' + (t2 ? '<div class="t2">' + h(t2) + '</div>' : '') +
        (esV(r.neden) ? '<div class="t2">Neden: ' + h(esV(r.neden)) + '</div>' : '') + (chips.length ? '<div class="t3">' + chips.join('') + '</div>' : '') +
        (esV(r.not) ? '<div class="t2 muted ellipsis">' + h(r.not) + '</div>' : '') + '</a>';
    }).join('') + '</div>';
  }

  var KG_GUN = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
  // harcama (gün başına bir satır) ve yemek kartı yüklemeleri
  function kartGecmisEk(X) {
    if (personelMi()) return [];   // harcama ve yemek kartı olayları Personel görünümünde yok
    var sn = {}, grup = {}, out = [];
    X.forEach(function (y, i) { sn[y.d.id] = i + 1; });
    hrows.forEach(function (o) {
      if (!o.x || sn[o.x.d.id] == null || o.r.tarih == null) return;
      var k = o.x.d.id + '|' + o.r.tarih, gr = grup[k] || (grup[k] = { id: o.x.d.id, g: o.r.tarih, top: 0, kal: [] });
      gr.top += o.tutar; gr.kal.push((S(o.r.kategori) || 'Harcama') + ' ' + tl(o.tutar));
    });
    Object.keys(grup).forEach(function (k) {
      var gr = grup[k];
      out.push({ id: gr.id, sure: sn[gr.id], g: gr.g, kat: 'harcama', tur: 'harcama', baslik: 'Harcama · ' + tl(gr.top), ayr: gr.kal.length > 1 ? [gr.kal.join(' · ')] : [] });
    });
    yrows.forEach(function (o) {
      if (!o.x || sn[o.x.d.id] == null || o.r.tarih == null) return;
      out.push({ id: o.x.d.id, sure: sn[o.x.d.id], g: o.r.tarih, kat: 'harcama', tur: 'yemek', baslik: 'Yemek kartı yüklemesi · ' + tl(o.tutar), ayr: o.asama ? ['aşama: ' + S(o.asama).toLocaleLowerCase('tr')] : [] });
    });
    return out;
  }
  function kartGecmisRenk(e) {
    if (e.renk) return e.renk;
    if (e.kat === 'adim') return e.durum === 'bilgi' ? '#8A96A3' : e.durum === 'tamam' ? '#1E6B3A' : '#2F6FB0';
    if (e.kat === 'eslesme') return e.tur === 'esTalep' && e.esDurum ? (esOlumsuz(e.esDurum) ? '#A3262A' : DT.fold(e.esDurum) === 'nakil' ? '#1E6B3A' : '#008F99') : '#008F99';
    return e.kat === 'gunici' ? '#2F6FB0' : e.kat === 'harcama' ? '#B7791F' : '#8A96A3';
  }
  function kartGecmisHtml(X, E, opt) {
    opt = opt || {};
    var L = DT.gecmisListe(state, X, today, { es: esDonor, esYuklu: esYuklu(), esler: esYuklu() ? E || kisiEsler(X) : null, ek: kartGecmisEk(X) });
    var f = ui.kgF || 'hepsi', say = {};
    L.forEach(function (e) { say[e.kat] = (say[e.kat] || 0) + 1; });
    if (f !== 'hepsi' && !say[f]) f = 'hepsi';
    var M = f === 'hepsi' ? L : L.filter(function (e) { return e.kat === f; }), N = 15, G = ui.kgTum ? M : M.slice(0, N), cok = X.length > 1;
    var html = '<div class="sec-title">Geçmiş<span class="cnt">' + L.length + '</span></div>';
    if (!L.length) return html + '<div class="card pad small muted">Henüz tarihli bir adım yok. Bundan sonra bu donörde yapılan her değişiklik (durum, tarih, personel) buraya yazılır.</div>';
    html += '<div class="chips kgf">' + KG_KAT.filter(function (z) { return z[0] === 'hepsi' || say[z[0]]; }).map(function (z) {
      return '<button class="chip' + (f === z[0] ? ' on' : '') + '" data-act="kgF" data-v="' + z[0] + '">' + h(z[1]) + ' <span class="n">' + (z[0] === 'hepsi' ? L.length : say[z[0]]) + '</span></button>';
    }).join('') + '</div><div class="card kgec">';
    var yil = null;
    G.forEach(function (e) {
      var gy = e.g != null ? e.g : e.sira != null ? Math.floor(e.sira) : null, y = gy != null ? DT.year(gy) : 'yok';
      if (y !== yil) { yil = y; html += '<div class="kgy">' + (y === 'yok' ? 'Tarihi bilinmeyen' : y) + '</div>'; }
      var tarih = e.g != null ? '<b>' + h(DT.fmtShort(e.g)) + '</b><span>' + h(KG_GUN[DT.weekday(e.g) - 1]) + '</span>' : '<b>—</b><span>tarih yok</span>';
      html += '<div class="kgs k-' + e.kat + '" style="--kr:' + kartGecmisRenk(e) + '">' +
        '<div class="kgt">' + tarih + '</div><div class="kgd"><div class="kgb">' + h(e.baslik) + (opt.etiket ? (opt.etiket(e) ? ' <span class="kgsn">' + h(opt.etiket(e)) + '</span>' : '') : cok && e.sure ? ' <span class="kgsn">' + e.sure + '. süreç</span>' : '') + '</div>' +
        (e.ayr || []).filter(function (v) { return S(v).trim(); }).map(function (v) { return '<div class="kga">' + h(v) + '</div>'; }).join('') +
        (e.kim ? '<div class="kgk">Kaydeden: ' + h(e.kim) + '</div>' : '') + '</div></div>';
    });
    if (M.length > N) html += '<button class="btn ghost block kgdaha" data-act="kgTum">' + (ui.kgTum ? 'Daha az göster' : 'Tümünü göster (' + M.length + ')') + '</button>';
    if (!X.length) return html + '</div><div class="note" style="margin:4px 6px 12px">Eşleşme olayları eşleşme tablosundaki kayıtlardan gelir.</div>';
    if (opt.not) return html + '</div><div class="note" style="margin:4px 6px 12px">' + opt.not + '</div>';
    return html + '</div><div class="note" style="margin:4px 6px 12px">Uygulamada yapılan her değişiklik (erteleme, iptal, red ve diğer durumlar, süreç tarihleri, personel, ' +
      'açıklama) kaydedildiği anda bu geçmişe yazılır ve silinmez. Uygulamadan önce Excel’de girilmiş kayıtlarda tarihli adımlar ve şimdiki durum görünür.' +
      (esYuklu() ? ' Eşleşme olayları eşleşme tablosundan gelir.' : '') + '</div>';
  }
  function scrKart(id) {
    var x = byId[id];
    if (!x) return { title: 'Donör Kartı', back: true, html: '<div class="page">' + emptyBox('Kayıt bulunamadı', 'Silinmiş olabilir.') + '</div>' };
    var X = x.kisiN > 1 ? kisiGrubu(x) : [x], son = X[X.length - 1], d = son.d, O = kartOzet(X);
    var tel = kartDegerler(X, 'tel'), dno = kartDegerler(X, 'dno'), hk = kartDegerler(X, 'hk');
    var cip = ['<span class="pillx p-pri">' + O.surec + ' süreç</span>', O.toplama ? '<span class="pillx p-top">' + O.toplama + ' toplama</span>' : '',
      O.dli ? '<span class="pillx p-tas">DLİ' + (O.dli > 1 ? ' ' + O.dli : '') + '</span>' : '', O.durdu ? '<span class="pillx p-grey">' + O.durdu + ' süreç durdu</span>' : ''].filter(Boolean).join(' ');
    var html = '<div class="page"><div class="card dhead kartbas"><div class="dvit"' + basHarfRozet(d.ad || d.hk) + '><div class="n">' + h(d.ad || d.hk || '(adsız)') + '</div><div class="c">' + h(dno.join(' · ') || 'donör no yok') + '</div></div>' +
      '<div class="kartcip">' + cip + '</div><div class="small muted" style="margin-top:8px">Son süreç: </div><div>' + kisiEtiket(son) + '</div>' +
      (telHref(tel[0]) ? '<div class="btns" style="margin-top:12px"><a class="btn" href="' + h(telHref(tel[0])) + '">' + I.phone + 'Ara</a></div>' : '') + '</div>';
    html += kisiUyariHtml(x, X);
    if (ui.kgId !== id) { ui.kgId = id; ui.kgF = 'hepsi'; ui.kgTum = false; }
    var E = kisiEsler(X);
    html += kartGecmisHtml(X, E);
    var durYazi = DT.DURMA.filter(function (z) { return O.dur[z[0]]; }).map(function (z) { return z[1].toLocaleLowerCase('tr') + ' ' + O.dur[z[0]]; }).join(', ');
    var rows = [['Ad soyad', d.ad], ['Donör numarası', dno.join(' · ')], ['Telefon', tel.join(' · ')], ['İkameti', kartDegerler(X, 'ikamet').join(' · ')],
      ['Hasta kodları', hk.join(' · '), hkBag(hk)], ['Hastaneler', kartDegerler(X, 'hastane').join(' · ')],
      ['Süreç', O.surec + (X.length > 1 ? ' (ilki ' + DT.fmt(X[0].d.sk != null ? X[0].d.sk : X[0].d.top) + ')' : '')],
      ['Toplama', O.toplama ? O.toplama + ' (' + [O.per ? 'periferik ' + O.per : '', O.kem ? 'kemik iliği ' + O.kem : ''].filter(Boolean).join(', ') + ')' : 'yok'],
      ['DLİ', O.dli ? O.dli + ' süreç' : ''], ['Süreci duran', O.durdu ? O.durdu + ' (' + durYazi + ')' : ''],
      ['Harcama toplamı', O.hr && !personelMi() ? tl(O.hr, true) : ''], ['Yemek kartı toplamı', O.ykN && !personelMi() ? tl(O.yk, true) + ' · ' + O.ykN + ' yükleme' : '']]
      .filter(function (r) { return S(r[1]).trim(); });
    html += '<div class="sec-title">Donör bilgileri</div><div class="card dl">' + rows.map(function (r) { return '<div>' + h(r[0]) + '</div><div>' + (r[2] || h(r[1])) + '</div>'; }).join('') + '</div>';
    html += kartEslesmeHtml(E, X.length > 1);
    html += '<div class="sec-title">Süreçler<span class="cnt">' + X.length + '</span></div><div class="card kartsl">' + X.map(function (y, i) { return kartSurec(y, i + 1, y === son); }).join('') + '</div>';
    html += '<div class="note" style="margin:4px 6px 12px">Bir donörün süreçleri: aynı donör numaralı kayıtlar (yeniden sürece giriş, DLİ, başka hastaya bağış). ' +
      'Kimlik bilgileri en son süreçten; süreçlerde farklı yazılmışsa hepsi gösterilir. Süreç bilgilerini değiştirmek için süreç kaydını açın.</div></div>';
    return { title: 'Donör Kartı', back: true, html: html, tab: 'donorler' };
  }
  // Donör Takip’te kaydı olmayan, yalnız eşleşme tablosunda olan bağışçı: kart eşleşme kayıtlarından (anahtar: donör numarasının ilk 12 rakamı)
  function scrKartNo(k) {
    var y = D.filter(function (q) { return q.noK === k; })[0];
    if (y) return scrKart(y.d.id);
    if (!esData) return { title: 'Donör Kartı', back: true, html: '<div class="page">' + emptyBox('Eşleşme kayıtları yükleniyor…') + '</div>' };
    var E = (esDizin()[k] || []).map(function (r) { return { r: r, sure: 0, id: '' }; })
      .sort(function (p, q) { return (typeof q.r.talep === 'number' ? q.r.talep : -1) - (typeof p.r.talep === 'number' ? p.r.talep : -1); });
    if (!E.length) return { title: 'Donör Kartı', back: true, html: '<div class="page">' + emptyBox('Kayıt bulunamadı', 'Bu numarayla eşleşme kaydı yok.') + '</div>' };
    var r0 = E[0].r, ad = esV(r0.ad), unit = esV(r0.unit);
    if (ui.kgId !== 'no:' + k) { ui.kgId = 'no:' + k; ui.kgF = 'hepsi'; ui.kgTum = false; }
    var html = '<div class="page"><div class="card dhead kartbas"><div class="dvit"' + basHarfRozet(ad || unit) + '><div class="n">' + h(ad || unit || '(adsız)') + '</div><div class="c">' + h(unit ? 'Unit no ' + unit : '') + '</div></div>' +
      '<div class="kartcip"><span class="pillx p-pri">' + E.length + ' eşleşme</span><span class="pillx p-grey">Donör Takip’te süreci yok</span></div></div>';
    html += kartGecmisHtml([], E) + kartEslesmeHtml(E, false);
    html += '<div class="note" style="margin:4px 6px 12px">Bu bağışçı yalnız eşleşme tablosunda var. Donör Takip’e kaydı (donör numarası aynı) girilince süreçleri bu karta eklenir.</div></div>';
    return { title: 'Donör Kartı', back: true, html: html, tab: 'donorler' };
  }
  var KFILTRE = [['hepsi', 'Tümü'], ['cok', 'Birden çok süreç'], ['dli', 'DLİ'], ['surecte', 'Süreçte'], ['durdu', 'Süreci durdu'], ['karar', 'Aynı ad, başka no'],
    ['no', 'Numara sorunu']];
  function kartFiltre(k) {
    if (k === 'cok') return function (p) { return p.X.length > 1; };
    if (k === 'dli') return function (p) { return p.X.some(function (y) { return y.dli; }); };
    if (k === 'surecte') return function (p) { return !p.son.stopped && p.son.durum !== 'Toplama yapıldı'; };
    if (k === 'durdu') return function (p) { return p.son.stopped; };
    if (k === 'karar') return function (p) { return p.X.some(function (y) { return y.dupAd; }); };
    if (k === 'no') return function (p) { return p.X.some(function (y) { return y.noAdFarkli || y.noCakisma || y.noYazim || !DT.donorNoBicim(y.d.dno); }); };
    return function () { return true; };
  }
  function kartListeHtml() {
    var P = DT.kisiler(D), f = kartFiltre(ui.kartF || 'hepsi'), q = fold(S(ui.kartAra).trim());
    var L = P.filter(f);
    if (q) {
      var terms = q.split(/\s+/);
      L = L.filter(function (p) {
        var hay = fold(p.X.map(function (y) { var d = y.d; return [d.hk, d.dno, d.ad, d.tel, d.ikamet, d.hastane, d.aciklama].join(' '); }).join(' ')), dg = p.X.map(function (y) { return S(y.d.tel).replace(/\D/g, ''); }).join(' ');
        return terms.every(function (t) { return hay.indexOf(t) >= 0 || (/^\d{3,}$/.test(t) && dg.indexOf(t) >= 0); });
      });
    }
    var tar = function (p) { var d = p.son.d; return d.top != null ? d.top : d.sk != null ? d.sk : -1; };
    L.sort(function (a, b) { return tar(b) - tar(a) || S(a.son.d.ad).localeCompare(S(b.son.d.ad), 'tr'); });
    if (!L.length) return '<div class="card">' + emptyBox(P.length ? 'Eşleşen donör yok' : 'Henüz donör yok', P.length ? 'Aramayı ya da süzgeci değiştirin.' : '') + '</div>';
    var n = ui.kartN || 60, G = L.slice(0, n);
    return '<div class="summary">' + L.length + ' donör · ' + L.reduce(function (a, p) { return a + p.X.length; }, 0) + ' süreç kaydı</div><div class="card list">' + G.map(function (p) {
      var s = p.son, d = s.d, dli = p.X.filter(function (y) { return y.dli; }).length, uy = p.X.some(function (y) { return y.dupAd; });
      var t3 = [p.X.length > 1 ? '<span class="pillx p-pri">' + p.X.length + ' süreç</span>' : '', dli ? '<span class="pillx p-tas">DLİ</span>' : '',
        d.top != null ? '<span class="pillx p-top">Top. ' + DT.fmtShort(d.top) + '.' + String(DT.year(d.top)).slice(2) + '</span>' : d.sk != null ? '<span class="pillx p-sk">SK ' + DT.fmtShort(d.sk) + '.' + String(DT.year(d.sk)).slice(2) + '</span>' : '',
        uy ? '<span class="pillx p-asi">aynı ad, başka no</span>' : ''].filter(Boolean).join(' ');
      return '<a class="item' + (s.stopped ? ' stopped' : '') + '" data-act="goto" data-h="/kart/' + h(d.id) + '"' + basHarfRozet(d.ad || d.hk) + '><div class="t1"><span class="name">' + h(d.ad || d.hk || '(adsız)') + '</span>' +
        '<span class="pillx ' + durumCls(s.durum) + '">' + h(s.durum) + '</span></div><div class="t2 ellipsis">' + h([kartDegerler(p.X, 'dno').join(' · '), kartDegerler(p.X, 'hk').join(' · '), d.hastane].filter(Boolean).join(' · ')) + '</div>' +
        (t3 ? '<div class="t3">' + t3 + '</div>' : '') + '</a>';
    }).join('') + '</div>' + (L.length > G.length ? '<button class="btn block" data-act="kartDaha">Daha fazla göster (' + (L.length - G.length) + ')</button>' : '');
  }
  function scrKartlar() {
    var P = DT.kisiler(D), say = {};
    KFILTRE.forEach(function (z) { say[z[0]] = P.filter(kartFiltre(z[0])).length; });
    var f = ui.kartF || 'hepsi';
    var html = '<div class="page flush">' + groupSeg('arsiv', '/kartlar') + '<div class="chips kartf">' + KFILTRE.filter(function (z) { return z[0] === 'hepsi' || say[z[0]]; }).map(function (z) {
      return '<button class="chip' + (f === z[0] ? ' on' : '') + '" data-act="kartF" data-v="' + z[0] + '">' + h(z[1]) + ' (' + say[z[0]] + ')</button>';
    }).join('') + '</div>' +
      '<div class="toolbar"><div class="search grow">' + I.search + '<input class="inp" type="search" placeholder="Ad, donör no, hasta kodu, telefon…" value="' + h(ui.kartAra || '') + '" data-ui="kartAra"></div></div>' +
      '<div id="klist">' + kartListeHtml() + '</div>' +
      '<div class="note" style="margin:8px 6px 12px">Her donör bir kez: donör numarası kişiye özel olduğundan aynı donör numaralı kayıtlar tek kartta, süreçleriyle. ' +
      'Aynı ad soyadlı ama başka numaralı kayıtlar ayrı kişidir (“Aynı ad, başka no” süzgeci).</div></div>';
    return { title: 'Donör Kartları', html: html };
  }

  /* ---------------- Hasta Kartı: hasta kodundan ---------------- */
  // Bir hastanın süreçleri: hasta kodu aynı olan kayıtlar. Eşleşme tablosunda hasta kodu yok; eşleşme kaydı donörün sürecinden bağlanır.
  var HFILTRE = [['hepsi', 'Tümü'], ['surecte', 'Süreçte'], ['top', 'Toplama yapıldı'], ['durdu', 'Süreci durdu'], ['cok', 'Birden çok süreç'], ['dli', 'DLİ']];
  function hastaFiltre(k) {
    if (k === 'surecte') return function (p) { return !p.son.stopped && p.son.durum !== 'Toplama yapıldı'; };
    if (k === 'top') return function (p) { return p.X.some(function (y) { return !y.stopped && y.d.top != null && y.d.top <= today; }); };
    if (k === 'durdu') return function (p) { return p.son.stopped; };
    if (k === 'cok') return function (p) { return p.X.length > 1; };
    if (k === 'dli') return function (p) { return p.X.some(function (y) { return y.dli; }); };
    return function () { return true; };
  }
  function hastaAdlar(p) { return p.kisiler.map(function (K) { var s = K[K.length - 1].d; return DT.xtrim(s.ad) || DT.xtrim(s.dno) || '(adsız)'; }); }
  function hastaListeHtml() {
    var P = DT.hastalar(D), f = hastaFiltre(ui.hsF || 'hepsi'), q = fold(S(ui.hsAra).trim());
    var L = P.filter(f);
    if (q) {
      var terms = q.split(/\s+/);
      L = L.filter(function (p) {
        var hay = fold(p.X.map(function (y) { var d = y.d; return [d.hk, d.dno, d.ad, d.hastane, d.bolge].join(' '); }).join(' '));
        return terms.every(function (t2) { return hay.indexOf(t2) >= 0; });
      });
    }
    var tar = function (p) { var d = p.son.d; return d.top != null ? d.top : d.sk != null ? d.sk : -1; };
    L.sort(function (a, b) { return tar(b) - tar(a) || S(a.hk).localeCompare(S(b.hk), 'tr'); });
    if (!L.length) return '<div class="card">' + emptyBox(P.length ? 'Eşleşen hasta yok' : 'Hasta kodu girilmiş kayıt yok', P.length ? 'Aramayı ya da süzgeci değiştirin.' : '') + '</div>';
    var n = ui.hsN || 60, G = L.slice(0, n);
    return '<div class="summary">' + L.length + ' hasta · ' + L.reduce(function (a, p) { return a + p.X.length; }, 0) + ' süreç kaydı</div><div class="card list">' + G.map(function (p) {
      var s = p.son, d = s.d, dli = p.X.some(function (y) { return y.dli; });
      var t3 = [p.X.length > 1 ? '<span class="pillx p-pri">' + p.X.length + ' süreç</span>' : '', p.kisiler.length > 1 ? '<span class="pillx p-pri">' + p.kisiler.length + ' donör</span>' : '',
        dli ? '<span class="pillx p-tas">DLİ</span>' : '',
        d.top != null ? '<span class="pillx p-top">Top. ' + DT.fmtShort(d.top) + '.' + String(DT.year(d.top)).slice(2) + '</span>' : d.sk != null ? '<span class="pillx p-sk">SK ' + DT.fmtShort(d.sk) + '.' + String(DT.year(d.sk)).slice(2) + '</span>' : ''].filter(Boolean).join(' ');
      return '<a class="item' + (s.stopped ? ' stopped' : '') + '" data-act="goto" data-h="' + h(hastaYol(p.hk)) + '"><div class="t1"><span class="name">' + h(p.hk) + '</span>' +
        '<span class="pillx ' + durumCls(s.durum) + '">' + h(s.durum) + '</span></div><div class="t2 ellipsis">' + h(['Donör: ' + hastaAdlar(p).join(', '), kartDegerler(p.X, 'hastane').join(' · ')].filter(Boolean).join(' · ')) + '</div>' +
        (t3 ? '<div class="t3">' + t3 + '</div>' : '') + '</a>';
    }).join('') + '</div>' + (L.length > G.length ? '<button class="btn block" data-act="hsDaha">Daha fazla göster (' + (L.length - G.length) + ')</button>' : '');
  }
  function scrHastalar() {
    var P = DT.hastalar(D), say = {}, kodsuz = D.filter(function (x) { return !DT.hkAnahtar(x.d.hk) && (S(x.d.ad) + S(x.d.dno)).trim(); }).length;
    HFILTRE.forEach(function (z) { say[z[0]] = P.filter(hastaFiltre(z[0])).length; });
    var f = ui.hsF || 'hepsi';
    var html = '<div class="page flush">' + groupSeg('arsiv', '/hastalar') + '<div class="chips kartf">' + HFILTRE.filter(function (z) { return z[0] === 'hepsi' || say[z[0]]; }).map(function (z) {
      return '<button class="chip' + (f === z[0] ? ' on' : '') + '" data-act="hsF" data-v="' + z[0] + '">' + h(z[1]) + ' (' + say[z[0]] + ')</button>';
    }).join('') + '</div>' +
      '<div class="toolbar"><div class="search grow">' + I.search + '<input class="inp" type="search" placeholder="Hasta kodu, donör adı, donör no, hastane…" value="' + h(ui.hsAra || '') + '" data-ui="hsAra"></div></div>' +
      '<div id="hlist">' + hastaListeHtml() + '</div>' +
      '<div class="note" style="margin:8px 6px 12px">Her hasta bir kez: hasta kodu aynı olan süreç kayıtları (büyük/küçük harf ve boşluk fark etmez) tek kartta: donörleri, süreçleri, eşleşmesi ve geçmişi.' +
      (kodsuz ? ' ' + kodsuz + ' süreç kaydında hasta kodu yok; bunlar listede görünmez.' : '') + '</div></div>';
    return { title: 'Hasta Kartları', html: html };
  }
  function scrHasta(k) {
    var P = DT.hastalar(D).filter(function (p) { return p.k === DT.hkAnahtar(k); })[0];
    if (!P) return { title: 'Hasta Kartı', back: true, html: '<div class="page">' + emptyBox('Hasta bulunamadı', 'Bu hasta koduyla süreç kaydı yok; hasta kodu değişmiş ya da kayıt silinmiş olabilir.') + '</div>' };
    var X = P.X, son = P.son, O = kartOzet(X), cokKisi = P.kisiler.length > 1, et = {};
    // etiket: birden çok donörde donör adı; bir donörün bu hastada birden çok süreci varsa sırası
    P.kisiler.forEach(function (K) {
      K.forEach(function (y, j) { et[y.d.id] = [cokKisi ? DT.xtrim(y.d.ad) || DT.xtrim(y.d.dno) || 'donör' : '', K.length > 1 ? (j + 1) + '. süreç' : ''].filter(Boolean).join(' · '); });
    });
    var E = [];
    if (esYuklu()) {
      var dz = esDizin(), gor = {};
      X.forEach(function (y) { var r = ES.donorKaydi(dz, y.d, today); if (r && !gor[r.id]) { gor[r.id] = 1; E.push({ r: r, id: y.d.id, etiket: et[y.d.id] }); } });
      // hasta koduyla yazılmış eşleşmeler (1.0.85): bu hastaya gelen, Donör Takip süreci açılmamış bağışçıların eşleşmeleri de
      esData.kayitlar.forEach(function (r) { if (!gor[r.id] && ES.hastaAnahtar(r.hasta) === P.k) { gor[r.id] = 1; E.push({ r: r, id: '', etiket: esV(r.ad) || esV(r.unit) || 'bağışçı' }); } });
      E.sort(function (p, q) { return (typeof q.r.talep === 'number' ? q.r.talep : -1) - (typeof p.r.talep === 'number' ? p.r.talep : -1); });
    }
    var esDeg = function (f) { var o = []; E.forEach(function (q) { var v = esV(q.r[f]); if (v && !o.some(function (z) { return eqi(z, v); })) o.push(v); }); return o; };
    var hTur = esDeg('tur'), hYas = esDeg('yas');
    var cip = ['<span class="pillx p-pri">' + X.length + ' süreç</span>', cokKisi ? '<span class="pillx p-pri">' + P.kisiler.length + ' donör</span>' : '',
      O.toplama ? '<span class="pillx p-top">' + O.toplama + ' toplama</span>' : '', O.dli ? '<span class="pillx p-tas">DLİ' + (O.dli > 1 ? ' ' + O.dli : '') + '</span>' : '',
      O.durdu ? '<span class="pillx p-grey">' + O.durdu + ' süreç durdu</span>' : ''].concat(hTur.concat(hYas).map(function (v) { return '<span class="pillx p-grey">' + h(v) + '</span>'; })).filter(Boolean).join(' ');
    var html = '<div class="page"><div class="card dhead kartbas"><div class="dvit"' + basHarfRozet(P.hk) + '><div class="n">' + h(P.hk) + '</div><div class="c">' + h((cokKisi ? 'Donörler: ' : 'Donör: ') + hastaAdlar(P).join(', ')) + '</div></div>' +
      '<div class="kartcip">' + cip + '</div><div class="small muted" style="margin-top:8px">Son süreç: </div><div>' + kisiEtiket(son) + '</div></div>';
    if (ui.kgId !== 'hs:' + P.k) { ui.kgId = 'hs:' + P.k; ui.kgF = 'hepsi'; ui.kgTum = false; }
    html += kartGecmisHtml(X, E, { etiket: function (e) { return et[e.id] || ''; },
      not: 'Hastanın bütün süreçlerindeki adımlar, durumlar (iptal, red, erteleme), kayıt değişiklikleri, ek konsültasyon ve ek görevler, harcamalar' + (esYuklu() ? ' ve eşleşme olayları' : '') + ' tarih sırasıyla.' });
    // donörler
    html += '<div class="sec-title">' + (cokKisi ? 'Donörler<span class="cnt">' + P.kisiler.length + '</span>' : 'Donör') + '</div><div class="card list">' + P.kisiler.map(function (K) {
      var s = K[K.length - 1], d = s.d, baska = s.kisiK ? D.filter(function (y) { return y.kisiK === s.kisiK && DT.hkAnahtar(y.d.hk) !== P.k; }) : [];
      var bh = kartDegerler(baska, 'hk');
      return '<a class="item' + (s.stopped ? ' stopped' : '') + '" data-act="goto" data-h="/kart/' + h(d.id) + '"' + basHarfRozet(d.ad || d.dno) + '><div class="t1"><span class="name">' + h(d.ad || d.dno || '(adsız)') + '</span>' +
        '<span class="pillx ' + durumCls(s.durum) + '">' + h(s.durum) + '</span></div><div class="t2">' + h([d.dno, K.length > 1 ? 'bu hastada ' + K.length + ' süreç' : '', s.dli ? 'DLİ' : ''].filter(Boolean).join(' · ')) + '</div>' +
        (bh.length ? '<div class="t2 muted">Başka hasta: ' + h(bh.join(', ')) + '</div>' : '') + '<div class="t2 muted">Donör kartını aç ›</div></a>';
    }).join('') + '</div>';
    // bilgiler
    var ek = (state.ekKons || []).filter(function (e) { return DT.hkAnahtar(e.hastaKodu) === P.k; }).length, eg = (state.ekGorevler || []).filter(function (e) { return DT.hkAnahtar(e.hastaKodu) === P.k; }).length;
    var durYazi = DT.DURMA.filter(function (z) { return O.dur[z[0]]; }).map(function (z) { return z[1].toLocaleLowerCase('tr') + ' ' + O.dur[z[0]]; }).join(', ');
    var rows = [['Hasta kodu', kartDegerler(X, 'hk').map(function (v) { return v.toLocaleUpperCase('tr'); }).filter(function (v, i, A) { return A.indexOf(v) === i; }).join(' · ')], ['Hasta türü', hTur.join(' · ')], ['Hasta yaşı', hYas.join(' · ')],
      ['Eşleşme oranı', esDeg('oran').map(function (v) { return v.replace('\\', '/'); }).join(' · ')],
      ['Hastane', kartDegerler(X, 'hastane').join(' · ')], ['Nakil merkezi', kartDegerler(X, 'bolge').join(' · ')], ['Yöntemi', kartDegerler(X, 'yontem').join(' · ')],
      ['Toplama', O.toplama ? O.toplama + ' (' + [O.per ? 'periferik ' + O.per : '', O.kem ? 'kemik iliği ' + O.kem : ''].filter(Boolean).join(', ') + ')' : 'yok'],
      ['DLİ', O.dli ? O.dli + ' süreç' : ''], ['Süreci duran', O.durdu ? O.durdu + ' (' + durYazi + ')' : ''],
      ['Ek konsültasyon', ek ? String(ek) : ''], ['Ek görev', eg ? String(eg) : ''],
      ['Harcama toplamı', O.hr && !personelMi() ? tl(O.hr, true) : ''], ['Yemek kartı toplamı', O.ykN && !personelMi() ? tl(O.yk, true) + ' · ' + O.ykN + ' yükleme' : '']]
      .filter(function (r) { return S(r[1]).trim(); });
    html += '<div class="sec-title">Hasta bilgileri</div><div class="card dl">' + rows.map(function (r) { return '<div>' + h(r[0]) + '</div><div>' + h(r[1]) + '</div>'; }).join('') + '</div>';
    html += kartEslesmeHtml(E, false, 'Bu hastanın donör süreçlerine bağlı ya da hasta koduyla yazılmış eşleşme kaydı yok (eşleşme kaydına Hasta Kodu yazın; yoksa talep, sağlık kontrolünden ya da toplamadan önceki bir yıl içinde olmalı).');
    html += '<div class="sec-title">Süreçler<span class="cnt">' + X.length + '</span></div><div class="card kartsl">' + X.map(function (y, i) {
      return kartSurec(y, i + 1, y === son, { baslik: et[y.d.id] || (X.length > 1 ? (i + 1) + '. süreç' : 'Süreç'), hastada: true });
    }).join('') + '</div>';
    html += '<div class="note" style="margin:4px 6px 12px">Hasta kartı, hasta kodu aynı olan süreç kayıtlarından oluşur. Eşleşme tablosunda hasta kodu olmadığı için eşleşme kaydı, ' +
      'donörün sürecinden bağlanır (donör numarası ve talep tarihi). Bilgileri değiştirmek için süreç kaydını açın.</div></div>';
    return { title: 'Hasta Kartı', back: true, html: html, tab: 'donorler' };
  }

  /* ---------------- Donör formu ---------------- */
  var formDraft = null;
  function scrDonorForm(id) {
    var x = id ? byId[id] : null;
    if (id && !x) return { title: 'Donör', back: true, html: '<div class="page">' + emptyBox('Kayıt bulunamadı') + '</div>' };
    var d = x ? x.d : DT.emptyDonor(), L = state.lists, pre = pdfPrefill && pdfPrefill.target === (id || 'new') ? pdfPrefill : null;
    if (pre) d = Object.assign({}, d, pre.fields);
    var asiMode = d.asiManual === 'YOK' ? 'yok' : d.asiManual != null ? 'manual' : 'auto';
    var sonMode = d.sonIzlemManual != null ? 'manual' : 'auto';
    var f = function (name, label, val, type, extra) {
      return '<div class="field"><label>' + label + '</label><input class="inp" name="' + name + '" type="' + (type || 'text') + '" value="' + h(val) + '"' + (extra || '') + '></div>';
    };
    var dt = function (name, label, val) { return f(name, label, DT.iso(val), 'date'); };
    var sel = function (name, label, opts) { return '<div class="field"><label>' + label + '</label><select class="inp" name="' + name + '">' + opts + '</select></div>'; };
    var bolgeList = {}; state.donors.forEach(function (o) { if (S(o.bolge)) bolgeList[o.bolge] = 1; });
    var radios = function (name, cur, items) {
      return '<div class="radios">' + items.map(function (it) { return '<label class="' + (cur === it[0] ? 'on' : '') + '"><input type="radio" name="' + name + '" value="' + it[0] + '"' + (cur === it[0] ? ' checked' : '') + '>' + it[1] + '</label>'; }).join('') + '</div>';
    };
    var html = '<div class="page">' + (pre ? pdfInfoCard(pre, x) : (!id ? '<button class="btn block" data-act="pdfPick" style="margin-bottom:10px">' + I.up + 'PDF’ten doldur (Organizasyon Talebi)</button>' : '')) +
      '<form id="dform" autocomplete="off" data-id="' + h(id || '') + '"><div class="card pad">' +
      '<div class="formsec">Kimlik</div>' +
      '<div class="grid2">' + f('hk', 'Hasta kodu', d.hk, 'text', ' autocapitalize="characters"') + f('dno', 'Donör numarası', d.dno, 'text', ' autocapitalize="characters"') + '</div>' +
      '<div class="calc dnocalc" id="dnoCalc" hidden></div>' +
      f('ad', 'Ad soyad', d.ad, 'text', ' autocapitalize="characters"') +
      '<div class="grid2">' + f('tel', 'Telefon no', d.tel, 'tel') + f('ikamet', 'İkameti', d.ikamet, 'text', ' placeholder="İLÇE/İL" autocapitalize="characters"') + '</div>' +
      '<div class="formsec">Süreç</div>' +
      '<div class="grid2">' + dt('sk', 'Sağlık kontrolü tarihi', d.sk) + sel('yontem', 'Yöntemi', listOptions(L.yontem, d.yontem)) + '</div>' +
      sel('hastane', 'Hastane', listOptions(L.hastane.map(function (e) { return e.ad; }), d.hastane)) +
      '<div class="field"><label>Açıklama</label><textarea class="inp" name="aciklama" rows="3">' + h(d.aciklama) + '</textarea>' +
      '<div class="hint">“iptal”, “ertelendi”, “red”, “vazgeçti”, “hasta ex” yazılan donörün süreci durur. ONKOLOJİ’de “18 kg” gibi 20 kg ve altı kilo yazılırsa aşı 3 gün önce başlar.</div></div>' +
      '<div class="field" id="durTarihF"' + (byId[d.id] && byId[d.id].stopped ? '' : ' hidden') + '><label>Süreç durma tarihi (sisteme giriş)</label><div class="inp ro" id="durTarihY"></div>' +
      '<div class="hint">Durum sisteme girildiği gün (sistem tarihi) yazılır, elle değiştirilmez. DASHBOARD › İptal · Red · Erteleme istatistiğinde ve donör geçmişinde kullanılır.</div></div>' +
      dt('top', 'Kök hücre toplama tarihi', d.top) +
      '<div class="field"><label>Aşı başlama tarihi</label>' + radios('asiMode', asiMode, [['auto', 'Otomatik'], ['manual', 'Elle tarih'], ['yok', 'Aşı yok']]) +
      '<input class="inp" name="asiManual" type="date" value="' + h(typeof d.asiManual === 'number' ? DT.iso(d.asiManual) : '') + '"' + (asiMode === 'manual' ? '' : ' hidden') + '>' +
      '<div class="calc" id="asiCalc"></div></div>' +
      '<div class="field"><label>Aşı yeri</label>' + radios('asiYer', d.asiDis ? 'dis' : 'ank', [['ank', DT.ilDe() + ' (hastanede)'], ['dis', 'Şehir dışında (kendi ilinde)']]) +
      '<input type="hidden" name="asiDisSec" value="' + h(Array.isArray(d.asiDis) ? (d.asiDis.length ? d.asiDis.join(',') : '-') : '') + '"><div id="asiDisBox"></div></div>' +
      '<div class="field"><label>Nakil merkezi bölge</label><input class="inp" name="bolge" list="bolgeler" value="' + h(d.bolge) + '" autocapitalize="characters" placeholder="ör. KOÇ ÜNİVERSİTESİ HASTANESİ İST. · YURT DIŞI (ALMANYA - ZKRD)">' +
      '<datalist id="bolgeler">' + Object.keys(bolgeList).sort().map(function (b) { return '<option value="' + h(b) + '">'; }).join('') + '</datalist><div class="calc" id="bolgeCalc" style="margin-top:6px"></div></div>' +
      '<div class="field"><label>Son izlem tarihi</label>' + radios('sonMode', sonMode, [['auto', 'Otomatik (toplama + 20 gün)'], ['manual', 'Elle tarih']]) +
      '<input class="inp" name="sonIzlemManual" type="date" value="' + h(DT.iso(d.sonIzlemManual)) + '"' + (sonMode === 'manual' ? '' : ' hidden') + '><div class="calc" id="sonCalc"></div></div>' +
      '<div class="formsec">Personel ve lojistik</div>' +
      '<div class="grid2">' + sel('personel', 'İlgilenen personel', persOptions(d.personel, '— yok —') + (S(d.personel) && !DT.inPersonel(L, d.personel) ? '<option selected>' + h(d.personel) + '</option>' : '')) +
      sel('tasiyan', 'Taşıyan personel', persOptions(d.tasiyan, '— ilgilenen —') + (S(d.tasiyan) && !DT.inPersonel(L, d.tasiyan) ? '<option selected>' + h(d.tasiyan) + '</option>' : '')) + '</div>' +
      '<div class="field"><label>Diğer bölge personeli (ürün taşıma)</label><input type="hidden" name="bolgePers" value="' + h(DT.bolgePersYazi(d.bolgePers)) + '">' +
      '<div class="row bprow"><span class="grow" id="bpGoster">' + (DT.xtrim(d.bolgePers) ? h(DT.bolgePersYazi(d.bolgePers)) : '<span class="muted">—</span>') + '</span><button type="button" class="btn sm" data-act="bpFormSec" data-id="' + h(d.id || '') + '">Seç</button></div>' +
      '<div class="hint">Taşımada birlikte çalışılan bölge personeli: Çalışma Programı’nda taşıyan personelin altında “ÜRÜN TAŞIMA” yazısından sonra yazılır.</div></div>' +
      '<div class="grid2">' + sel('ulasim', 'Ulaşım türü', listOptions(L.ulasim, d.ulasim, '—')) + sel('konaklama', 'Konaklama', listOptions(L.konaklama, d.konaklama, '—')) + '</div>' +
      '<div class="formsec">IDM</div>' +
      '<label class="check"><input type="checkbox" name="idm"' + (d.idm ? ' checked' : '') + '> IDM ✓ (IDM sayfasında listelensin)</label>' +
      '<div class="grid2">' + dt('idmBas', 'IDM başlangıç', d.idmBas) + dt('idmBit', 'IDM bitiş', d.idmBit) + '</div>' +
      '</div><div class="btns" style="margin-top:4px"><button type="button" class="btn" data-act="back">Vazgeç</button><button type="submit" class="btn pri">Kaydet</button></div></form></div>';
    return {
      title: id ? 'Donörü düzenle' : 'Yeni donör', back: true, html: html, tab: 'donorler',
      after: function () {
        var form = $('#dform');
        // doz kutucuğu: seçilenler gizli alana (kutu her önizlemede yeniden çizilir)
        var dozSec = function () {
          var sec = Array.prototype.map.call(form.querySelectorAll('[data-doz]:checked'), function (c) { return +c.dataset.doz; });
          form.asiDisSec.value = sec.length ? sec.join(',') : '-';
        };
        form.addEventListener('input', function (e) { if (e.target.dataset && e.target.dataset.doz) dozSec(); formPreview(form); });
        form.addEventListener('change', function (e) {
          if (e.target.dataset && e.target.dataset.doz) { dozSec(); formPreview(form); return; }
          if (e.target.name === 'asiYer') form.asiDisSec.value = '';   // yeniden seçilince varsayılan dozlar
          if (e.target.name === 'asiMode') form.asiManual.hidden = e.target.value !== 'manual';
          if (e.target.name === 'sonMode') form.sonIzlemManual.hidden = e.target.value !== 'manual';
          form.querySelectorAll('.radios label').forEach(function (l) { l.classList.toggle('on', l.querySelector('input').checked); });
          formPreview(form);
        });
        form.addEventListener('submit', function (e) { e.preventDefault(); saveDonorForm(form); });
        formPreview(form);
      }
    };
  }
  var pdfPrefill = null;
  var PDF_ALAN = [['hk', 'Hasta kodu'], ['dno', 'Donör numarası'], ['ad', 'Ad soyad'], ['tel', 'Telefon'], ['ikamet', 'İkameti'], ['sk', 'Sağlık kontrolü', 1],
    ['yontem', 'Yöntem'], ['hastane', 'Hastane'], ['top', 'Toplama tarihi', 1], ['bolge', 'Nakil merkezi'], ['sonIzlemManual', 'Son izlem', 1], ['aciklama', 'Açıklama']];
  function pdfInfoCard(pre, x) {
    var f = pre.fields, got = [], miss = [], changes = [];
    PDF_ALAN.forEach(function (a) {
      var v = f[a[0]];
      if (v == null || v === '') { if (a[0] !== 'sonIzlemManual' && a[0] !== 'aciklama') miss.push(a[1]); return; }
      got.push(a[1]);
      if (x) { var old = x.d[a[0]], ov = a[2] ? DT.fmt(old) : S(old), nv = a[2] ? DT.fmt(v) : S(v); if (old != null && old !== '' && ov !== nv) changes.push(a[1] + ': ' + ov + ' → ' + nv); else if ((old == null || old === '') && nv) changes.push(a[1] + ': (boş) → ' + nv); }
    });
    return '<div class="card pad pdfcard"><h2>' + I.up + ' PDF’ten okundu</h2><div class="small muted">' + h(pre.file) + (pre.info.takipNo ? ' · ' + h(pre.info.takipNo) : '') + '</div>' +
      (x ? '<div class="issues" style="margin-top:10px"><b>' + h(x.d.hk || x.d.ad) + ' zaten kayıtlı — mevcut kayıt güncellenecek</b>' + (changes.length ? changes.map(h).join('<br>') : 'PDF’teki bilgiler kayıtla aynı.') + '</div>' : '') +
      (x && x.stopped ? '<div class="issues" style="margin-top:8px"><b>Bu donörün süreci durmuş görünüyor</b>Açıklamada “' + h(x.d.aciklama) + '” yazıyor. Süreç yeni tarihlerle devam edecekse aşağıdaki Açıklama alanından o notu silin; yoksa görevler plana girmez.</div>' : '') +
      '<div class="small" style="margin-top:8px"><b>Okunan:</b> ' + h(got.join(', ') || '—') + '</div>' +
      (miss.length ? '<div class="small" style="margin-top:4px;color:var(--orange)"><b>Bulunamadı:</b> ' + h(miss.join(', ')) + '</div>' : '') +
      (pre.info.merkez ? '<div class="small muted" style="margin-top:4px">Toplama merkezi: ' + h(pre.info.merkez) + '</div>' : '') +
      (pre.info.nakilTam ? '<div class="small muted">Nakil merkezi: ' + h(pre.info.nakilTam) + '</div>' : '') +
      (pre.info.kg != null ? '<div class="small muted">Hasta kg: ' + h(pre.info.kg) + '</div>' : '') +
      pre.warn.map(function (w) { return '<div class="small" style="color:var(--red);margin-top:4px">' + h(w) + '</div>'; }).join('') +
      '<div class="small" style="margin-top:8px">Bilgileri kontrol edin; personel gibi PDF’te olmayan alanları ekleyip <b>Kaydet</b>’e basın.</div></div>';
  }
  function handlePdf(res, name) {
    var p = PDFText.parseTalep(res, state.lists);
    if (p.empty) { toast(p.warn[0]); return; }
    var f = p.fields;
    if (!f.hk && !f.ad && !f.dno) { toast('Bu PDF’te donör bilgisi bulunamadı (Organizasyon Talebi formu bekleniyor).'); return; }
    var x = null;
    D.forEach(function (y) { if ((f.hk && eqi(y.d.hk, f.hk) && (!f.dno || !y.d.dno || eqi(y.d.dno, f.dno))) || (!f.hk && f.dno && eqi(y.d.dno, f.dno))) x = y; });
    if (x) ['bolge', 'ikamet', 'ad', 'tel'].forEach(function (k) {   // mevcut yazım PDF'tekinin kısaltmasıysa kullanıcının yazımı kalsın
      var o = DT.normKey(x.d[k]), n = DT.normKey(f[k]);
      if (o && n && n !== o && n.indexOf(o) >= 0) f[k] = x.d[k];
    });
    if (p.info.kg != null && p.info.kg <= 20 && f.hastane && DT.has(f.hastane, 'ONKOLOJ')) {
      var ac = x ? S(x.d.aciklama) : '';
      if (DT.parseKg(ac) == null) f.aciklama = (ac ? ac + ' · ' : '') + 'Hasta ' + String(p.info.kg).replace('.', ',') + ' kg';
    }
    pdfPrefill = { target: x ? x.d.id : 'new', fields: f, info: p.info, warn: p.warn, file: name };
    go(x ? '/donor/' + x.d.id + '/duzenle' : '/donor/yeni');
  }
  /* ---- süreç durumu (iptal / red / erteleme …) → açıklama ---- */
  function durumSheet(o) {
    o = o || {};
    var p = (o.text || o.subject) ? DT.parseDurumMail(o.text, D, o.subject) : { cands: [], durum: null, cumle: '', kodlar: [] };
    var fixed = o.id && byId[o.id] ? byId[o.id] : null;
    var selId = fixed ? fixed.d.id : (p.cands[0] ? p.cands[0].x.d.id : '');
    var opt = function (x) {
      return '<option value="' + h(x.d.id) + '"' + (x.d.id === selId ? ' selected' : '') + '>' + h([x.d.hk, x.d.ad].filter(Boolean).join(' · ')) +
        (x.d.top != null ? ' · ' + DT.fmtShort(x.d.top) + '.' + String(DT.year(x.d.top)).slice(2) : '') + (x.stopped ? ' (durdu)' : '') + '</option>';
    };
    var donorField;
    if (fixed) donorField = '<div class="field"><label>Donör</label><div class="calc"><b>' + h(fixed.d.ad || '(adsız)') + '</b> · ' + h([fixed.d.hk, fixed.d.dno].filter(Boolean).join(' · ')) + '</div></div>';
    else {
      var seen = {};
      var top = p.cands.map(function (c) { seen[c.x.d.id] = 1; return opt(c.x); }).join('');
      var rest = D.filter(function (x) { return !seen[x.d.id] && (S(x.d.hk) || S(x.d.ad)); })
        .sort(function (a, b) { return (b.d.top || 0) - (a.d.top || 0); }).map(opt).join('');
      donorField = '<div class="field"><label>Donör</label><select class="inp" name="id"><option value="">— donör seçin —</option>' +
        (top ? '<optgroup label="Mailde geçen">' + top + '</optgroup>' : '') + '<optgroup label="Tüm donörler">' + rest + '</optgroup></select>' +
        (o.mail && !p.cands.length ? '<div class="hint" style="color:var(--orange)">Mailde kayıtlı bir hasta kodu, donör numarası ya da ad soyad bulunamadı' + (p.kodlar.length ? ' (mailde geçen: ' + h(p.kodlar.join(', ')) + ')' : '') + '. Donörü listeden seçin.</div>' : '') +
        (p.cands.length > 1 ? '<div class="hint">Mailde birden fazla donör geçiyor; doğru olanı seçin.</div>' : '') + '</div>';
    }
    var radios = '<div class="radios">' + DT.DURUMLAR.map(function (z) {
      return '<label' + (z[0] === p.durum ? ' class="on"' : '') + '><input type="radio" name="durum" value="' + z[0] + '"' + (z[0] === p.durum ? ' checked' : '') + '>' + h(z[1]) + '</label>';
    }).join('') + '</div>';
    openSheet('<h3>' + (o.mail ? 'Mailden süreç durumu' : 'Süreç durumu ekle') + '</h3>' +
      (o.mail ? '<div class="sub">' + (p.durum ? 'Mailde “' + h(DT.DURUMLAR.filter(function (z) { return z[0] === p.durum; })[0][1].toLocaleLowerCase('tr-TR')) + '” bulundu. Kontrol edip ekleyin.' : 'Mailde iptal, red ya da erteleme ifadesi bulunamadı; durumu siz seçin.') + '</div>' : '') +
      '<form id="durform">' + donorField +
      '<div class="field"><label>Durum</label>' + radios + (p.cumle ? '<div class="hint">Mailde: “' + h(p.cumle) + '”</div>' : '') + '</div>' +
      '<div class="field"><label>Ek not (isteğe bağlı)</label><input class="inp" name="sebep" placeholder="Boş bırakılırsa yalnızca anahtar kelime yazılır"></div>' +
      '<div class="field"><label>Sisteme giriş tarihi</label><div class="inp ro">' + h(DT.fmt(today) + ' ' + gunAd(today)) + '</div><div class="hint">Durum sisteme girildiği gün (sistem tarihi) ' +
        'kaydedilir, elle değiştirilmez. İptal · Red · Erteleme istatistiğinde ve donör geçmişinde bu tarih kullanılır.</div></div>' +
      '<div class="calc small" id="durPrev"></div>' +
      '<div class="hint" style="margin:8px 2px 12px">Açıklamasında iptal, red, ertele, vazgeç ya da hasta ex yazan donörün görevleri Excel’deki gibi plan ve listelerden çıkar.</div>' +
      '<div class="btns"><button type="button" class="btn" data-act="closeSheet">Vazgeç</button><button class="btn pri">Açıklamaya ekle</button></div></form>');
    var f = $('#durform');
    var cur = function () { return fixed || byId[f.id ? f.id.value : ''] || null; };
    var durum = function () { var r = f.querySelector('[name=durum]:checked'); return r ? r.value : null; };
    var zatenVar = function (x) {   // aynı anahtar kelime açıklamada zaten varsa tekrar yazma
      var z = DT.DURUMLAR.filter(function (q) { return q[0] === durum(); })[0];
      return !!(x && z && !S(f.sebep.value).trim() && DT.fold(x.d.aciklama).indexOf(DT.fold(z[2])) >= 0);
    };
    var yeni = function (x) {
      var not = DT.durumNotu(durum(), f.sebep.value), ac = x ? S(x.d.aciklama).trim() : '';
      if (!not || zatenVar(x)) return ac;
      return (ac ? ac + ' · ' : '') + not;
    };
    var prev = function () {
      var x = cur(), n = DT.durumNotu(durum(), f.sebep.value);
      $('#durPrev').innerHTML = (!n ? '<b>Yeni açıklama:</b> <span class="muted">durum seçin</span>' :
        zatenVar(x) ? '<b>Açıklamada zaten yazıyor:</b> ' + h(x.d.aciklama) : '<b>Yeni açıklama:</b> ' + h(yeni(x))) +
        (x && x.stopped ? '<br><span class="muted">Süreç zaten durmuş; durma tarihi ' + (x.d.durTarih != null ? h(DT.fmt(x.d.durTarih)) + ' olarak kalır' : 'değişmez') + '.</span>' : '');
    };
    f.addEventListener('change', function () { f.querySelectorAll('.radios label').forEach(function (l) { l.classList.toggle('on', l.querySelector('input').checked); }); prev(); });
    f.addEventListener('input', prev);
    prev();
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var x = cur();
      if (!x) { toast('Donör seçin'); return; }
      if (!durum()) { toast('Durum seçin'); return; }
      if (zatenVar(x)) { closeSheet(); toast('Açıklamada zaten yazıyor'); if (location.hash !== '#/donor/' + x.d.id) go('/donor/' + x.d.id); return; }
      var onceDurdu = x.stopped;
      x.d.aciklama = yeni(x);
      DT.durTarihAyarla(x.d, onceDurdu, onceDurdu ? null : today, today);   // sisteme giriş tarihi
      var id = x.d.id;
      dkKaynak = o.mail ? 'Mailden süreç durumu' : 'Süreç durumu ekle';
      closeSheet(); commit(); toast('Açıklamaya eklendi · süreç durdu');
      if (location.hash !== '#/donor/' + id) go('/donor/' + id);
    });
  }
  function mailPasteSheet() {
    openSheet('<h3>Mailden durum ekle</h3><div class="sub">Outlook’ta mailin metnini seçip kopyalayın, buraya yapıştırın. Hasta kodu ve iptal / red / erteleme bilgisi okunur.</div>' +
      '<div class="field"><textarea class="inp" id="mailTxt" rows="8" placeholder="Mail metni…"></textarea></div>' +
      '<div class="btns"><button type="button" class="btn" data-act="closeSheet">Vazgeç</button><button type="button" class="btn pri" id="mailOku">Oku</button></div>');
    $('#mailOku').onclick = function () {
      var t = $('#mailTxt').value;
      if (!t.trim()) { toast('Mail metnini yapıştırın'); return; }
      closeSheet(); durumSheet({ text: t, mail: true });
    };
  }
  // Outlook'ta mail metni: Paylaş › Donör Takip ya da seçili metin menüsünde Donör Takip
  window.receiveSharedText = function (subject, text) {
    if (/^\s*$/.test(String(text || '') + String(subject || ''))) return;
    if (window.PA && PA.programMi(text)) { paBaslat({ metin: String(text) }, 'Paylaşılan metin'); return; }
    if (msWaVarMi(text)) { if (personelMi()) { toast('Mesai mesajları Birim Yöneticisi görünümünde alınır'); return; } msWaBaslat(text, subject || 'Paylaşılan mesajlar'); return; }
    durumSheet({ text: text, subject: subject, mail: true });
  };
  function readForm(form, base) {
    var d = Object.assign({}, base);
    var v = function (n) { return S(form[n].value).trim(); };
    d.hk = upperTR(v('hk')); d.dno = upperTR(v('dno')); d.ad = upperTR(v('ad')); d.tel = v('tel'); d.ikamet = upperTR(v('ikamet'));
    d.sk = DT.fromIso(v('sk')); d.yontem = v('yontem'); d.hastane = v('hastane'); d.aciklama = S(form.aciklama.value).trim();
    d.top = DT.fromIso(v('top')); d.bolge = v('bolge'); d.personel = v('personel'); d.tasiyan = v('tasiyan'); d.bolgePers = DT.bolgePersYazi(v('bolgePers'));
    d.ulasim = v('ulasim'); d.konaklama = v('konaklama'); d.idm = form.idm.checked; d.idmBas = DT.fromIso(v('idmBas')); d.idmBit = DT.fromIso(v('idmBit'));
    var am = form.querySelector('[name=asiMode]:checked').value;
    d.asiManual = am === 'yok' ? 'YOK' : am === 'manual' ? DT.fromIso(v('asiManual')) : null;
    var sm = form.querySelector('[name=sonMode]:checked').value;
    d.sonIzlemManual = sm === 'manual' ? DT.fromIso(v('sonIzlemManual')) : null;
    // aşı yeri: şehir dışında → true (varsayılan dozlar) ya da seçilen dozlar; '-' hiç doz seçilmedi
    var ay = form.querySelector('[name=asiYer]:checked');
    if (ay && ay.value === 'dis') {
      var sv = S(form.asiDisSec.value).trim();
      d.asiDis = sv === '-' ? [] : sv ? sv.split(',').map(Number).filter(function (n) { return n > 0; }) : true;
    } else delete d.asiDis;
    return d;
  }
  // formda donör numarası: kayıtlı donörse kim olduğu (kaydedince kartına yeni süreç olarak eklenir; yeni kayıtta boş kimlik bir kez
  // doldurulur), ad ya da biçim uyuşmazlığı, aynı ad başka numarayla, eşleşme tablosundaki kaydı
  function dnoBilgi(form, d, id, el) {
    var nk = DT.noAnahtar(d.dno), sat = [], eskiNo = id && byId[id] ? DT.noAnahtar(byId[id].d.dno) : '';
    var tek = function (a) { var o = []; a.forEach(function (v) { if (v && o.indexOf(v) < 0) o.push(v); }); return o; };
    if (S(d.dno).trim() && !DT.donorNoBicim(d.dno)) sat.push('<div class="dnouy">Donör numarası bir harf ve 14 rakam olmalı.</div>');
    var L = nk && nk !== eskiNo ? D.filter(function (y) { return y.noK === nk && y.d.id !== id; }).sort(DT.kisiSirala) : [];
    if (L.length) {
      var son = L[L.length - 1], sd = son.d;
      if (!id && form.dataset.dnoDoldu !== nk) {
        var dol = [];
        [['ad', 'ad soyad'], ['tel', 'telefon'], ['ikamet', 'ikamet']].forEach(function (z) {
          if (!S(form[z[0]].value).trim() && S(sd[z[0]]).trim()) { form[z[0]].value = sd[z[0]]; dol.push(z[1]); }
        });
        form.dataset.dnoDoldu = nk; form.dataset.dnoDolan = dol.join(', ');
      }
      var ad = S(form.ad.value).trim();
      sat.push('<div><b>Kayıtlı donör:</b> ' + h(sd.ad || '(adsız)') + ' · ' + L.length + ' süreç · son: ' + h(kisiOzet(son)) + '. Kaydedince bu donörün kartına ' +
        (id ? 'bu süreç de' : 'yeni süreç olarak') + ' eklenir.</div>');
      if (!id && form.dataset.dnoDolan) sat.push('<div class="muted">' + h(form.dataset.dnoDolan) + ' kayıtlı donörden dolduruldu.</div>');
      if (ad && DT.adAnahtar(ad) !== DT.adAnahtar(sd.ad)) sat.push('<div class="dnouy">Ad farklı: bu numara “' + h(sd.ad) + '” adına kayıtlı. Numara ya da ad yanlış yazılmış olabilir.</div>');
      var yz2 = tek(L.map(function (y) { return DT.noTam(y.d.dno); })).filter(function (v) { return v !== DT.noTam(d.dno); });
      if (yz2.length && DT.donorNoBicim(d.dno)) sat.push('<div class="dnouy">Numara kayıtlı olandan farklı yazılmış: kayıtlı ' + h(yz2.join(', ')) + ', yazılan ' + h(DT.noTam(d.dno)) +
        ' (ilk 12 rakam aynı). Doğru olanı yazın.</div>');
    } else if (nk && nk !== eskiNo) {
      var ak = DT.adAnahtar(form.ad.value);
      var B = ak ? tek(D.filter(function (y) { return y.d.id !== id && DT.adAnahtar(y.d.ad) === ak && y.noK && y.noK !== nk; }).map(function (y) { return S(y.d.dno).trim(); })) : [];
      if (B.length) sat.push('<div class="dnouy">Aynı ad soyad başka numarayla kayıtlı: ' + h(B.join(', ')) + '. Farklı kişiyse sorun yok; aynı kişiyse numara yanlış yazılmış olabilir.</div>');
    }
    if (nk && esYuklu()) {
      var E = (esDizin()[nk] || []).slice().sort(function (p, q) { return (q.talep || 0) - (p.talep || 0); });
      if (E.length) sat.push('<div class="muted">Eşleşme tablosunda ' + E.length + ' kayıt · son talep ' + (typeof E[0].talep === 'number' ? DT.fmt(E[0].talep) : '—') +
        (S(E[0].durum).trim() && !ES.bos(E[0].durum) ? ' · ' + h(E[0].durum) : '') + '</div>');
    }
    el.hidden = !sat.length; el.innerHTML = sat.join('');
  }
  function formPreview(form) {
    var id = form.dataset.id, base = id && byId[id] ? byId[id].d : DT.emptyDonor();
    var d = readForm(form, base);
    var x = DT.derive({ lists: state.lists, donors: [d] }, today)[0];
    var nc = $('#dnoCalc');
    if (nc) dnoBilgi(form, d, id, nc);
    var a = $('#asiCalc'), s = $('#sonCalc'), b = $('#bolgeCalc'), dtf = $('#durTarihF');
    if (dtf) {
      var once = !!(id && byId[id] && byId[id].stopped), dy = $('#durTarihY');
      dtf.hidden = !x.stopped;
      // yeni duran süreçte kaydedildiği gün; zaten durmuş kayıtta tarih değişmez (Excel’den gelen eski kayıtta bilinmez)
      if (dy) dy.textContent = once ? (base.durTarih != null ? DT.fmt(base.durTarih) + ' ' + gunAd(base.durTarih) : 'kayıtlı değil (uygulamadan önce durmuş)') :
        DT.fmt(today) + ' ' + gunAd(today) + ' · kaydedince yazılır';
    }
    if (a) a.textContent = x.asiYok ? 'Aşı yapılmaz' : x.asi != null ? (x.asiGun ? 'Aşı: ' + DT.fmt(x.asi) + (x.asiGun > 1 ? ' – ' + DT.fmt(x.asi + x.asiGun - 1) : '') + ' · ' + x.asiGun + ' gün' : 'Aşı: ' + DT.fmt(x.asi) + ' · toplamadan önce aşı günü yok') +
      ' (' + (d.top != null && d.asiManual == null ? (d.top - x.asi) + ' gün önce' : 'elle') + ')' : 'Toplama tarihi girilince hesaplanır';
    if (s) s.textContent = x.sonIzlem != null ? 'Son izlem: ' + DT.fmt(x.sonIzlem) : 'Toplama tarihi girilince hesaplanır';
    var kutu = $('#asiDisBox');
    if (kutu) kutu.innerHTML = asiDisKutu(x, d);
    if (b) b.textContent = !S(d.bolge) ? 'Programda ürün taşıma satırı için gerekli' : x.yd === 1 ? 'Yurt dışı · ürünü personel taşımaz' : 'Şehir: ' + x.sehir + ' · Programda: ' + S(d.hastane || 'HASTANE') + '-' + x.baslik;
  }
  function saveDonorForm(form) {
    var id = form.dataset.id;
    var base = id && byId[id] ? byId[id].d : DT.emptyDonor();
    var d = readForm(form, base);
    if (!d.hk && !d.ad) { toast('Hasta kodu ya da ad soyad girin.'); return; }
    if (form.querySelector('[name=asiMode]:checked').value === 'manual' && d.asiManual == null) { toast('Aşı tarihini seçin ya da Otomatik’i işaretleyin.'); return; }
    // süreç durma tarihi: sisteme giriş tarihi; yeni duran süreçte bugün, zaten durmuşsa değişmez, durum kalkınca silinir
    var onceDurdu = !!(id && byId[id] && byId[id].stopped);
    DT.durTarihAyarla(d, onceDurdu, null, today);
    // kaydetmeden önce denetim: olağan dışı tarih kaydı engeller; yeni çıkan tarih sırası hatası, hatalı telefon ve mükerrer kayıt sorulur
    if (window.VD) {
      var V = VD.formDenetle(d, DT.derive({ lists: state.lists, donors: [d], settings: state.settings }, today)[0], D, today, id ? byId[id] : null);
      if (V.hata.length) {
        openSheet('<h3>Kaydedilemedi</h3><div class="sub">Şunları düzeltin:</div><div class="issues">' + V.hata.map(h).join('<br>') + '</div><div class="btns"><button class="btn pri" data-act="closeSheet">Düzelt</button></div>');
        return;
      }
      if (V.uyari.length && form.dataset.onay !== '1') {
        openSheet('<h3>Kaydetmeden önce bakın</h3><div class="issues">' + V.uyari.map(h).join('<br><br>') + '</div>' +
          '<div class="btns"><button class="btn" data-act="closeSheet">Düzelt</button><button class="btn pri" id="dfOnay">Yine de kaydet</button></div>');
        $('#dfOnay').onclick = function () { closeSheet(); form.dataset.onay = '1'; saveDonorForm(form); };
        return;
      }
    }
    dkKaynak = pdfPrefill ? 'Donör formu · PDF’ten' : 'Donör formu';
    if (id) { var k = state.donors.indexOf(base); state.donors[k] = d; }
    else state.donors.push(d);
    save(); recompute();
    toast(id ? 'Kaydedildi' : 'Donör eklendi'); pdfPrefill = null;
    if (id) history.back(); else go('/donor/' + d.id, true);
  }

  /* ---------------- Diğer bölge personeli seçici ----------------
     Bölgeler açılır başlık; taşımanın gittiği bölge (başlık) ve seçili adların bölgesi açık gelir. Listede olmayan ad yazılabilir. */
  function bpSecHtml(x, cur) {
    var L = state.lists, sec = DT.bolgePersDizi(cur), B = (L.bolgePersonel || []).slice(), hedef = x ? DT.fold(x.baslik || '') : '';
    var secili = function (n) { return sec.some(function (z) { return DT.eqi(z, n); }); };
    B.sort(function (a, b) { return (DT.fold(b.bolge) === hedef) - (DT.fold(a.bolge) === hedef); });
    var listede = {}; B.forEach(function (b) { (b.ad || []).forEach(function (n) { listede[DT.fold(n)] = 1; }); });
    var diger = sec.filter(function (n) { return !listede[DT.fold(n)]; });
    return '<div class="bpsec"><div class="lbl" style="margin-top:14px">Diğer bölge personeli</div><div class="small muted" style="margin:2px 0 6px">Programda “ÜRÜN TAŞIMA” yazısından sonra yazılır. Birden çok kişi seçilebilir.</div>' +
      B.map(function (b) {
        var n = (b.ad || []).filter(secili).length, ac = n || (hedef && DT.fold(b.bolge) === hedef);
        return '<details class="bpb"' + (ac ? ' open' : '') + '><summary>' + h(b.bolge) + (n ? ' <span class="bpn">' + n + ' seçili</span>' : '') + (hedef && DT.fold(b.bolge) === hedef ? ' <span class="small muted">· taşımanın gittiği bölge</span>' : '') + '</summary><div class="popts">' +
          (b.ad || []).map(function (a) { var on = secili(a); return '<label class="popt' + (on ? ' on' : '') + '"><input type="checkbox" name="bp" value="' + h(a) + '"' + (on ? ' checked' : '') + '>' + h(a) + '</label>'; }).join('') + '</div></details>';
      }).join('') +
      '<div class="field" style="margin:10px 0 0"><label>Listede olmayan</label><input class="inp" name="bpDiger" value="' + h(diger.join(', ')) + '" autocapitalize="characters" placeholder="AD SOYAD, AD SOYAD"></div>' +
      '<div class="small muted" style="margin-top:4px">Bölge listesi Ayarlar › Listeler’den değiştirilir.</div></div>';
  }
  function bpOku(form) {
    var a = [].slice.call(form.querySelectorAll('input[name=bp]:checked')).map(function (i) { return i.value; });
    DT.bolgePersDizi(upperTR(S(form.bpDiger && form.bpDiger.value))).forEach(function (n) { if (!a.some(function (z) { return DT.eqi(z, n); })) a.push(n); });
    return DT.bolgePersYazi(a);
  }
  function bpFormSheet(id) {
    var form = $('#dform') || document.querySelector('form'), inp = form && form.querySelector('[name=bolgePers]');
    if (!inp) return;
    // taşımanın gittiği bölge formdaki (değiştirilmiş olabilir) nakil merkezinden; yeni donörde de
    var x = byId[id];
    try { x = DT.derive({ lists: state.lists, donors: [readForm(form, x ? x.d : DT.emptyDonor())] }, today)[0]; } catch (e) { /* kayıttaki kalır */ }
    openSheet('<h3>Diğer bölge personeli</h3><div class="sub">Ürün taşımada birlikte çalışılan bölge personeli</div><form id="bpform">' + bpSecHtml(x, inp.value) +
      '<div class="btns" style="margin-top:12px"><button type="button" class="btn" data-act="closeSheet">Vazgeç</button><button type="button" class="btn" id="bpTemizle">Temizle</button><button class="btn pri">Tamam</button></div></form>');
    var f = $('#bpform');
    f.addEventListener('change', function () { f.querySelectorAll('.popt').forEach(function (l) { l.classList.toggle('on', l.querySelector('input').checked); }); });
    $('#bpTemizle').onclick = function () { f.querySelectorAll('input[name=bp]').forEach(function (i) { i.checked = false; }); f.bpDiger.value = ''; f.dispatchEvent(new Event('change')); };
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = bpOku(f); inp.value = v;
      var g = $('#bpGoster'); if (g) g.innerHTML = v ? h(v) : '<span class="muted">—</span>';
      closeSheet();
    });
  }

  /* ---------------- Personel atama ---------------- */
  function pickPersonnel(id, slots) {
    var x = byId[id]; if (!x) return;
    var d = x.d, ov = state.overrides, L = state.lists;
    var t = pool.find(function (k) { return k.i === x.i && k.slot === slots[0]; });
    var title = t ? taskTitle(x, t) : 'Görev';
    var defFor = function (s) {
      if (DT.asiDisMi(x, s)) return 'aşı takip: sağlık kontrolüne bakan' + (x.pers[1] ? ' (' + x.pers[1] + ')' : '');
      if (s >= 9 && DT.asiDisMi(x, s - 7)) return S(d.personel) ? 'ilgilenen: ' + d.personel : 'boş';
      if (s >= 9) return 'sabah personeli';
      if (s === 7) return S(d.tasiyan) ? 'taşıyan: ' + d.tasiyan : (S(d.personel) ? 'ilgilenen: ' + d.personel : 'boş');
      return S(d.personel) ? 'ilgilenen: ' + d.personel : 'boş';
    };
    var group = function (s, label) {
      var key = d.id + '|' + s, has = Object.prototype.hasOwnProperty.call(ov, key), cur = has ? S(ov[key]) : null;
      var opt = function (val, text, sub, on, wide) {
        return '<label class="popt' + (on ? ' on' : '') + (wide ? ' wide' : '') + '"><input type="radio" name="s' + s + '" value="' + h(val) + '"' + (on ? ' checked' : '') + '>' + h(text) + (sub ? ' <span class="s">' + h(sub) + '</span>' : '') + '</label>';
      };
      return (label ? '<div class="lbl" style="margin-top:12px">' + h(label) + '</div>' : '') + '<div class="popts">' +
        L.personel.map(function (p) { return opt(p, p, '', has && eqi(cur, p)); }).join('') +
        opt('\u0000', 'Atanmamış', '', has && cur === '') +
        opt('\u0001', 'Varsayılan', defFor(s), !has, true) + '</div>';
    };
    var two = slots.length === 2, tas = slots.length === 1 && slots[0] === 7 && x.yd !== 1;   // ürün taşıma: diğer bölge personeli de seçilir
    openSheet('<h3>Personel ata</h3><div class="sub">' + h(title) + '\n' + h((d.hk ? d.hk + ' · ' : '') + d.ad) + (t ? '\n' + h(dateLong(t.date)) : '') + '</div>' +
      '<form id="pform">' + (two ? group(slots[0], 'Sabah') + group(slots[1], 'Akşam') : group(slots[0], tas ? 'Taşıyan (bizim personel)' : '')) + (tas ? bpSecHtml(x, d.bolgePers) : '') +
      (two || tas ? '<div class="btns" style="margin-top:12px"><button type="button" class="btn" data-act="closeSheet">Vazgeç</button><button class="btn pri">Kaydet</button></div>' : '') + '</form>');
    var form = $('#pform');
    form.addEventListener('change', function () { form.querySelectorAll('.popt').forEach(function (l) { l.classList.toggle('on', l.querySelector('input').checked); }); });
    var apply = function () {
      slots.forEach(function (s) {
        var r = form.querySelector('[name=s' + s + ']:checked'); if (!r) return;
        var key = d.id + '|' + s;
        if (r.value === '\u0001') delete ov[key]; else if (r.value === '\u0000') ov[key] = ''; else ov[key] = r.value;
      });
      if (tas) d.bolgePers = bpOku(form);
      closeSheet(); commit(); toast('Personel kaydedildi');
    };
    if (two || tas) form.addEventListener('submit', function (e) { e.preventDefault(); apply(); });
    else form.addEventListener('change', apply);
  }

  /* ---------------- Planlama ---------------- */
  var PLAN_TITLES = { takvim: 'Takvim', program: 'Çalışma Programı', haftalik: 'Haftalık Program', hplan: 'Haftalık Plan', ajanda: 'Ajanda', uyarilar: 'Görev Listesi', ek: 'Ek görevler' };
  function scrPlan(tab) {
    if (tab === 'al') return scrPlanAl();
    var body = tab === 'program' ? planProgram() : tab === 'uyarilar' ? planAlerts() : tab === 'ek' ? planEk() : tab === 'haftalik' ? planWeek() : tab === 'hplan' ? planHPlan() : tab === 'ajanda' ? planAjanda() : planCalendar();
    return { title: PLAN_TITLES[tab] || 'Planlama', html: '<div class="page flush">' + groupSeg('planlama', '/plan/' + (tab === 'ek' ? 'program' : tab)) + body + '</div>' };
  }
  function planCalendar() {
    if (ui.calY == null) { var p0 = DT.parts(today); ui.calY = p0.y; ui.calM = p0.m; }
    if (ui.calSel == null) ui.calSel = today;
    var first = DT.serial(ui.calY, ui.calM, 1), start = DT.weekStart(first), next = DT.serial(ui.calY, ui.calM + 1, 1);
    var tasks = DT.calendarTasks(pool, D, start, start + 42, ui.calP);
    var byDay = {}; tasks.forEach(function (t) { (byDay[t.date] = byDay[t.date] || []).push(t); });
    // son izlem: görüşme, son izlem günü, ertesi gün sonuç paylaşımı ve evrak arşivi
    var izl = DT.izlemTakvim(state, D, start, start + 42, ui.calP), izDay = {};
    izl.forEach(function (o) { (izDay[o.date] = izDay[o.date] || []).push(o); });
    var izAy = izl.filter(function (o) { return o.tur === 's' && o.date >= first && o.date < next; }).length;
    var mt = tasks.filter(function (t) { return t.date >= first && t.date < next; });
    var c = function (fn) { return mt.filter(fn).length; };
    var html = '<div class="calhead"><button class="icon" data-act="calMove" data-v="-1" aria-label="Önceki ay">' + I.left + '</button><div class="m">' + DT.AYLAR[ui.calM - 1] + ' ' + ui.calY + '</div>' +
      '<button class="icon" data-act="calMove" data-v="1" aria-label="Sonraki ay">' + I.right + '</button></div>' +
      '<div class="toolbar"><select class="inp" data-ui="calP">' + persOptions(ui.calP, 'Herkes') + '</select><button class="btn sm" data-act="calToday">Bugün</button></div>' +
      '<div class="summary">Bu ay · ' + c(function (t) { return t.slot === 1; }) + ' sağlık kontrolü · ' + c(function (t) { return t.kind === 'asi'; }) + ' aşı · ' +
      c(function (t) { return t.slot === 8; }) + ' yatış · ' + c(function (t) { return t.slot === 6; }) + ' toplama' + (izAy ? ' · ' + izAy + ' son izlem' : '') + '</div>' +
      '<div class="cal">' + ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].map(function (g) { return '<div class="wd">' + g + '</div>'; }).join('');
    for (var k = 0; k < 42; k++) {
      var s = start + k, list = byDay[s] || [], iz = izDay[s] || [], p = DT.parts(s), n = list.length + iz.length;
      var cls = 'day' + (p.m !== ui.calM ? ' out' : '') + (holMap[s] ? ' hol' : '') + (s === today ? ' today' : '') + (s === ui.calSel ? ' sel' : '');
      html += '<button class="' + cls + '" data-act="calDay" data-v="' + s + '"><span class="num">' + p.d + '</span><span class="dots">' +
        list.map(function (t) { return t.kind; }).concat(iz.map(function () { return 'izl'; })).slice(0, 6).map(function (kd) { return '<i class="dot k-' + kd + '"></i>'; }).join('') + '</span>' +
        (n ? '<span class="more">' + n + ' görev</span>' : '') + '</button>';
    }
    html += '</div><div class="legend"><span><i class="k-sk"></i>Sağlık kontrolü</span><span><i class="k-asi"></i>Aşı</span><span><i class="k-top"></i>Toplama</span><span><i class="k-tas"></i>Ürün taşıma</span><span><i class="k-yat"></i>Hastane yatış</span><span><i class="k-izl"></i>Son izlem</span><span><i style="background:#f3c9c9"></i>Resmi tatil</span></div>';
    var sel = ui.calSel, selList = byDay[sel] || DT.calendarTasks(pool, D, sel, sel + 1, ui.calP), selIz = izDay[sel] || DT.izlemTakvim(state, D, sel, sel + 1, ui.calP);
    html += '<div class="sec-title">' + h(dateLong(sel)) + (holMap[sel] ? ' · <span style="color:var(--red)">' + h(holMap[sel]) + '</span>' : '') + '</div><div class="card">' +
      (selList.length || selIz.length ? selList.map(function (t) { return taskCard(t); }).join('') + selIz.map(izTakvimSatir).join('') : emptyBox('Bu gün için görev yok', ui.calP ? ui.calP + ' için' : '')) + '</div>' +
      '<button class="btn block" data-act="progFor" data-v="' + sel + '">' + I.wa + 'Bu günün çalışma programı</button>';
    return html;
  }
  function planProgram() {
    if (ui.progDate == null) ui.progDate = today + 1;
    var s = ui.progDate, prog = DT.program(state, D, pool, s);
    var dayTasks = DT.calendarTasks(pool, D, s, s + 1, '');
    var ek = state.ekGorevler.filter(function (e) { return e.tarih === s; });
    var unassigned = dayTasks.filter(function (t) { return !(t.slot === 7 && t.yd) && !D[t.i].pers[t.slot]; }).length;
    var html = '<div class="datebar"><button class="icon" data-act="progMove" data-v="-1" aria-label="Önceki gün">' + I.left + '</button><input class="inp" type="date" value="' + DT.iso(s) + '" data-ui="progDate" data-type="date">' +
      '<button class="icon" data-act="progMove" data-v="1" aria-label="Sonraki gün">' + I.right + '</button></div>' +
      '<div class="row wrap" style="margin-bottom:10px;gap:6px"><button class="chip' + (s === today ? ' on' : '') + '" data-act="progSet" data-v="' + today + '">Bugün</button><button class="chip' + (s === today + 1 ? ' on' : '') + '" data-act="progSet" data-v="' + (today + 1) + '">Yarın</button>' +
      '<span class="small muted right" style="flex:1 0 auto">' + h(gunAd(s)) + (holMap[s] ? ' · ' + h(holMap[s]) : '') + '</span></div>' +
      (ui.paSon && ui.paSon.tarih === s ? '<div class="card pad paok"><div class="row" style="gap:8px"><span class="grow"><b>Gelen programdan alındı</b><br><span class="small muted">' + h(ui.paSon.ozet) + '</span></span>' +
        '<button class="btn sm" data-act="paGeri">Geri al</button><button class="icon" data-act="paKapat" aria-label="Kapat">×</button></div></div>' : '') +
      (unassigned ? '<div class="issues"><b>' + unassigned + ' görevde personel atanmamış</b>Aşağıdaki listeden atayabilirsiniz.</div>' : '') +
      '<button class="btn sm block" data-act="paAc" style="margin:0 0 10px">' + I.wa + 'Gelen programı al (diğer telefondan)</button>' +
      '<div class="card pad"><div class="prog">' + h(prog.text) + '</div><div class="btns" style="margin-top:12px"><button class="btn" data-act="copyProg">' + I.copy + 'Kopyala</button><button class="btn wa" data-act="shareProg" data-wa="1">' + I.wa + 'WhatsApp</button><button class="btn" data-act="shareProg">' + I.share + 'Paylaş</button></div>' +
      '<button class="btn block outlook" data-act="mailProg" style="margin-top:8px">' + I.mail + 'Outlook ile e-posta gönder</button></div>' +
      '<div class="sec-title">Görev atamaları (' + dayTasks.length + ')</div><div class="card">' + (dayTasks.length ? dayTasks.map(function (t) { return taskCard(t); }).join('') : emptyBox('Bu gün için takvim görevi yok')) + '</div>' +
      '<div class="sec-title">Ek görevler (' + ek.length + ')</div><div class="card">' + (ek.length ? ek.map(ekRow).join('') : emptyBox('Ek görev yok', 'Takvimde olmayan işler (ek konsültasyon vb.) için ekleyin.')) + '</div>' +
      '<div class="btns"><button class="btn" data-act="ekNew" data-v="' + s + '">' + I.plus + 'Ek görev ekle</button><button class="btn" data-act="goto" data-h="/plan/ek">Tüm ek görevler</button></div>' +
      '<div class="note" style="margin:8px 4px">Ek konsültasyonlar Takip › Ek Konsültasyon’dan, saatli notlar Ajanda’dan (DURUM: PROGRAMA EKLE) programa yazılır. ' +
      'Hafta içi “' + h(state.lists.prog.Sabit1 || DT.MERKEZ.kod) + '” başlığının altına o gün işi olmayan personel kendiliğinden yazılır (Personel Mesai’de tam gün izinli ya da görevlendirmede olanlar hariç), sonra personel atanmamış işler.</div>';
    return html;
  }
  /* ---------------- Gelen programı al (ikinci telefon) ----------------
     Diğer telefondan WhatsApp'la gelen Çalışma Programı (ekran görüntüsü ya da kopyalanan metin) okunur;
     personel atamaları, ek işler ve notlar bu telefondaki görevlerle eşleştirilir, onaydan sonra yazılır. */
  function paAcSheet() {
    var pano = !!(NB && NB.panoOku);
    openSheet('<h3>Gelen programı al</h3><div class="sub">Diğer telefondan WhatsApp’la gelen Çalışma Programı okunur: personel atamaları, ek işler ve notlar bu telefona aktarılır. Kaydetmeden önce neyin değişeceği gösterilir.</div>' +
      '<button class="btn pri block" data-act="paEkran">' + I.img + 'Ekran görüntülerini seç</button>' +
      '<div class="note small" style="margin:6px 2px 12px">Mesaj uzunsa WhatsApp’ta önce “Devamını oku”ya dokunun. Başlıktan İYİ ÇALIŞMALAR’a kadar mesajın tamamını 2–3 ekran görüntüsüyle alın, hepsini birlikte seçin.</div>' +
      (pano ? '<button class="btn block" data-act="paPano">' + I.copy + 'Kopyalanan mesajı al</button>' +
        '<div class="note small" style="margin:6px 2px 12px">WhatsApp’ta mesajı basılı tutun › Kopyala; sonra buraya dönüp dokunun.</div>' : '') +
      '<details class="paelle"' + (pano ? '' : ' open') + '><summary>Metni yapıştır</summary><textarea class="inp" id="paTxt" rows="6" placeholder="04.12.2026 (CUMA) ÇALIŞMA PROGRAMIMIZ …"></textarea>' +
      '<div class="btns" style="margin-top:8px"><button type="button" class="btn pri" id="paOku">Oku</button></div></details>' +
      '<div class="btns" style="margin-top:10px"><button type="button" class="btn" data-act="closeSheet">Vazgeç</button></div>');
    $('#paOku').onclick = function () {
      var t = $('#paTxt').value;
      if (!t.trim()) { toast('Program metnini yapıştırın'); return; }
      if (!PA.programMi(t)) { toast('Çalışma Programı başlığı bulunamadı (… ÇALIŞMA PROGRAMIMIZ)'); return; }
      closeSheet(); paBaslat({ metin: t }, 'Yapıştırılan metin');
    };
  }
  function paBaslat(kaynak, ad, ekUyari) {
    var ok;
    try { ok = PA.oku(state, kaynak); } catch (e) { console.error(e); toast('Program okunamadı: ' + e.message); return; }
    if (!ok.coz.baslik && !ok.coz.bolumler.some(function (b) { return b.kim != null; }) && !ok.coz.tasima.length) {
      toast(kaynak.goruntuler ? 'Ekran görüntüsünde Çalışma Programı bulunamadı' : 'Metinde Çalışma Programı bulunamadı');
      return;
    }
    if (ekUyari) ok.uyari.unshift(ekUyari);
    var tarih = ok.coz.tarih != null ? ok.coz.tarih : today + 1;
    ui.pa = { kaynak: kaynak, ad: ad, okuma: ok, tarih: tarih, sec: {}, metin: {}, ayniGoster: false };
    if (route()[0] === 'plan' && route()[1] === 'al') render(); else go('/plan/al');
  }
  function paSayac(o, sec) {
    var n = 0, on = function (tur, r) { return PA.secili(sec, tur, r); };
    o.atama.forEach(function (a) { if (!a.ayni && on('atama', a)) n++; });
    o.ekler.forEach(function (e) { if (!e.ayni && on('ek', e)) n++; });
    o.notlar.forEach(function (r) { if (r.durum !== 'var' && on('not', r)) n++; });
    o.sil.forEach(function (r) { if (on('sil', r)) n++; });
    o.eslesmeyen.forEach(function (r) { if (on('eslesmeyen', r)) n++; });
    (o.asiDis || []).forEach(function (r) { if (on('asiDis', r)) n++; });
    (o.bolgePers || []).forEach(function (r) { if (on('bolgePers', r)) n++; });
    return n;
  }
  function paKisi(k) { return k ? h(k) : '<i>atanmamış</i>'; }
  function paBil(r) { var k = r.yeni != null ? r.yeni : r.kim; return r.bilinmeyen ? '<div class="t2 msuyari">' + h(k) + ' bu telefonun personel listesinde yok</div>' : ''; }
  function paCb(id, on, dis) { return '<input type="checkbox" data-act-change="paSec" data-k="' + h(id) + '"' + (on ? ' checked' : '') + (dis ? ' disabled' : '') + '>'; }
  function scrPlanAl() {
    var P = ui.pa, sayfa = function (html) { return { title: 'Gelen Programı Al', back: true, html: '<div class="page flush">' + groupSeg('planlama', '/plan/program') + html + '</div>' }; };
    if (!P) return sayfa('<div class="card">' + emptyBox('Okunacak program yok', 'Diğer telefondan gelen Çalışma Programı’nın ekran görüntülerini seçin ya da mesajı kopyalayın.') + '</div><button class="btn pri block" data-act="paAc">' + I.wa + 'Gelen programı al</button>');
    var o;
    try { o = PA.oneri(state, D, pool, P.okuma.coz, P.tarih); } catch (e) { console.error(e); return sayfa('<div class="card pad"><b>Program eşleştirilemedi.</b><div class="small muted">' + h(e.message) + '</div></div>'); }
    var sec = P.sec, on = function (tur, r) { return PA.secili(sec, tur, r); };
    var deg = o.atama.filter(function (a) { return !a.ayni; }), ayn = o.atama.filter(function (a) { return a.ayni; });
    var ekD = o.ekler.filter(function (e) { return !e.ayni; }), ekA = o.ekler.filter(function (e) { return e.ayni; });
    var notD = o.notlar.filter(function (r) { return r.durum !== 'var'; }), notV = o.notlar.filter(function (r) { return r.durum === 'var'; });
    var n = paSayac(o, sec), uy = P.okuma.uyari.slice();
    if (!o.gorevSay) uy.push('Bu telefonda ' + DT.fmt(P.tarih) + ' için takvim görevi yok; program günü doğru mu?');
    if (o.bilinmeyen && o.bilinmeyen.length) uy.push(o.bilinmeyen.join(', ') + ': bu telefonun personel listesinde yok. Bu kişiye giden satırlar işaretsiz; doğruysa işaretleyin (kişiyi Listeler’den ekleyebilirsiniz).');
    var html = '<div class="card pad"><h2>' + h(dateLong(P.tarih)) + '</h2><div class="small muted">' + h(P.ad) + ' · bu telefonda o gün ' + o.gorevSay + ' görev. ' +
      deg.length + ' atama değişecek' + (ayn.length ? ', ' + ayn.length + ' görev zaten aynı' : '') + (ekD.length ? ' · ' + ekD.length + ' ek iş' : '') + (notD.length ? ' · ' + notD.length + ' not' : '') +
      '. İşaretini kaldırdığınız satır yazılmaz.</div>' +
      '<div class="row msayr" style="margin-top:8px"><span class="small grow">Program günü</span><input type="date" class="inp" style="width:170px;flex:none" data-act-change="paTarih" value="' + DT.iso(P.tarih) + '"></div>' +
      (uy.length ? '<div class="issues" style="margin:10px 0 0"><b>Kontrol edin</b>' + uy.map(h).join('<br>') + '</div>' : '') + '</div>';
    if (deg.length || ayn.length) {
      html += '<div class="sec-title">Personel atamaları (' + deg.length + ')</div><div class="card list">' + deg.map(function (a) {
        return '<label class="item pa"><div class="t1"><span class="name">' + paCb(a.id, on('atama', a)) + h(a.ad) + '</span><span class="pillx p-top">değişir</span></div>' +
          '<div class="t2">' + h(a.islem + (a.takip && a.islem.indexOf('şehir dışı') < 0 ? ' · aşı takip' : '')) + ': <span class="eski">' + paKisi(a.eski) + '</span> → <b>' + paKisi(a.yeni) + '</b></div>' +
          (a.sabahaUyar ? '<div class="t2 muted">Akşam aşısı sabahki kişiye uyar</div>' : '') + paBil(a) + '</label>';
      }).join('') + (!deg.length ? emptyBox('Değişecek atama yok', 'Gelen programdaki kişiler bu telefondakiyle aynı.') : '') + '</div>';
      if (ayn.length) {
        html += '<button class="btn ghost block" data-act="paAyni" style="margin:-2px 0 8px">' + (P.ayniGoster ? 'Aynı olan ' + ayn.length + ' görevi gizle' : 'Aynı olan ' + ayn.length + ' görevi göster') + '</button>';
        if (P.ayniGoster) html += '<div class="card list">' + ayn.map(function (a) {
          return '<div class="item pa ayni"><div class="t1"><span class="name">' + h(a.ad) + '</span><span class="pillx p-grey">aynı</span></div><div class="t2">' + h(a.islem) + ': ' + paKisi(a.yeni) + '</div></div>';
        }).join('') + '</div>';
      }
    }
    if (o.asiDis && o.asiDis.length) {
      html += '<div class="sec-title">Şehir dışında aşı (' + o.asiDis.length + ')</div><div class="card list">' + o.asiDis.map(function (r) {
        return '<label class="item pa"><div class="t1"><span class="name">' + paCb(r.id, on('asiDis', r)) + h(r.ad) + '</span><span class="pillx p-or">işaretlenecek</span></div>' +
          '<div class="t2">Programda “AŞI TAKİP”: aşı yeri <span class="eski">' + h(DT.ilDe()) + '</span> → <b>şehir dışında</b></div>' +
          '<div class="t2 muted">Bu telefonda da işaretlenir; şehir dışı dozlar varsayılan seçilir, donör formundan değiştirilebilir</div></label>';
      }).join('') + '</div>';
    }
    if (o.bolgePers && o.bolgePers.length) {
      html += '<div class="sec-title">Diğer bölge personeli (' + o.bolgePers.length + ')</div><div class="card list">' + o.bolgePers.map(function (r) {
        return '<label class="item pa"><div class="t1"><span class="name">' + paCb(r.id, on('bolgePers', r)) + h(r.ad) + '</span><span class="pillx p-tas">' + (r.yeni ? 'değişir' : 'kaldırılır') + '</span></div>' +
          '<div class="t2">' + h(r.islem) + ': <span class="eski">' + (r.eski ? h(r.eski) : '<i>yok</i>') + '</span> → <b>' + (r.yeni ? h(r.yeni) : '<i>yok</i>') + '</b></div></label>';
      }).join('') + '</div>';
    }
    if (ekD.length || ekA.length) {
      html += '<div class="sec-title">Ek görev ve ek konsültasyon (' + ekD.length + ')</div><div class="card list">' + ekD.concat(ekA).map(function (e) {
        var yeni = e.tur === 'konsYeni' || e.tur === 'ekYeni';
        return '<label class="item pa' + (e.ayni ? ' ayni' : '') + '"><div class="t1"><span class="name">' + paCb(e.id, !e.ayni && on('ek', e), e.ayni) + h(e.ad) + '</span><span class="pillx ' + (e.ayni ? 'p-grey">aynı' : yeni ? 'p-or">eklenecek' : 'p-top">değişir') + '</span></div>' +
          '<div class="t2">' + h(e.islem) + ': ' + (yeni ? '<b>' + paKisi(e.yeni) + '</b>' : e.ayni ? paKisi(e.yeni) : '<span class="eski">' + paKisi(e.eski) + '</span> → <b>' + paKisi(e.yeni) + '</b>') + '</div>' +
          (yeni ? '<div class="t2 muted">Bu telefonda yok; ' + (e.tur === 'konsYeni' ? 'ek konsültasyon' : 'ek görev') + ' olarak eklenir</div>' : '') + paBil(e) + '</label>';
      }).join('') + '</div>';
    }
    if (notD.length || notV.length) {
      html += '<div class="sec-title">Notlar (' + notD.length + ')</div><div class="card list">' + notD.map(function (r) {
        var kisi = r.durum === 'kisi';
        return '<div class="item pa"><label class="t1"><span class="name">' + paCb(r.id, on('not', r)) + (r.kim ? h(r.kim) : 'NOTLAR bölümü') + '</span><span class="pillx ' + (kisi ? 'p-top">kişi değişir' : 'p-or">yeni not') + '</span></label>' +
          (kisi ? '<div class="t2">' + h(r.metin) + '</div><div class="t2">Bu telefonda var; kişi: <span class="eski">' + paKisi(r.mevcut.kim) + '</span> → <b>' + paKisi(r.kim) + '</b></div>'
            : '<input class="inp pinp" data-act-change="paMetin" data-k="' + h(r.id) + '" value="' + h(P.metin[r.id] != null ? P.metin[r.id] : r.metin) + '">') + paBil(r) + (r.belirsiz ? '<div class="t2 msuyari">Kişi başlığından önce okundu; programa ait olmayabilir</div>' : '') + '</div>';
      }).join('') + notV.map(function (r) {
        return '<div class="item pa ayni"><div class="t1"><span class="name">' + (r.kim ? h(r.kim) : 'NOTLAR bölümü') + '</span><span class="pillx p-grey">zaten var</span></div><div class="t2">' + h(r.metin) + '</div></div>';
      }).join('') + '</div>';
    }
    if (o.sil.length) {
      html += '<div class="sec-title">Silinecek eski notlar (' + o.sil.length + ')</div><div class="card list">' + o.sil.map(function (r) {
        return '<label class="item pa"><div class="t1"><span class="name">' + paCb(r.id, on('sil', r)) + h(r.metin) + '</span><span class="pillx p-grey">sil</span></div><div class="t2 muted">Önceki aktarımdan kalmış; gelen programda yok</div></label>';
      }).join('') + '</div>';
    }
    if (o.eslesmeyen.length) {
      html += '<div class="sec-title">Eşleşmeyen satırlar (' + o.eslesmeyen.length + ')</div><div class="card list">' + o.eslesmeyen.map(function (r) {
        return '<div class="item pa"><label class="t1"><span class="name">' + paCb(r.id, on('eslesmeyen', r)) + (r.kim ? h(r.kim) : 'Kişisiz') + '</span><span class="pillx p-or">not olarak ekle</span></label>' +
          '<div class="t2 msuyari">' + h(r.neden) + '</div><input class="inp pinp" data-act-change="paMetin" data-k="' + h(r.id) + '" value="' + h(P.metin[r.id] != null ? P.metin[r.id] : r.satir) + '"></div>';
      }).join('') + '</div>';
    }
    if (o.programdaYok.length) {
      html += '<div class="sec-title">Gelen programda görünmeyen görevler (' + o.programdaYok.length + ')</div><div class="card list">' + o.programdaYok.map(function (g) {
        return '<div class="item pa ayni"><div class="t1"><span class="name">' + h(g.ad) + '</span><span class="tiny">' + paKisi(g.kim) + '</span></div><div class="t2">' + h(g.islem) + '</div></div>';
      }).join('') + '</div><div class="note" style="margin:-4px 6px 10px">Bu telefonda o gün olan ama okunan programda bulunamayan görevler; dokunulmaz. Ekran görüntüsü eksikse mesajın tamamını seçin.</div>';
    }
    html += '<details class="card pad msokunan"><summary>Okunan program</summary><pre>' + h(P.okuma.satirlar.map(function (s) { return s.t; }).join('\n')) + '</pre></details>';
    html += '<div class="mswabar"><button class="btn" data-act="paIptal">Vazgeç</button><button class="btn pri grow" data-act="paUygula"' + (n ? '' : ' disabled') + '>' + (n ? 'Seçilen ' + n + ' değişikliği uygula' : 'Değişiklik yok') + '</button></div>';
    return sayfa(html);
  }
  function paOzet(r) {
    var p = [];
    if (r.atama) p.push(r.atama + ' atama');
    if (r.ek) p.push(r.ek + ' ek iş');
    if (r.not) p.push(r.not + ' not');
    if (r.notKisi) p.push(r.notKisi + ' notun kişisi');
    if (r.sil) p.push(r.sil + ' eski not silindi');
    if (r.asiDis) p.push(r.asiDis + ' donörde aşı şehir dışında');
    if (r.bolgePers) p.push(r.bolgePers + ' taşımada diğer bölge personeli');
    return p.join(' · ') || 'değişiklik yok';
  }
  function paDegisim(el) {
    var P = ui.pa, a = el.dataset.actChange;
    if (a !== 'paSec' && a !== 'paMetin' && a !== 'paTarih') return false;
    if (!P) return true;
    if (a === 'paSec') {
      P.sec[el.dataset.k] = el.checked;
      var b = $('[data-act=paUygula]');
      if (b) { var n = paSayac(PA.oneri(state, D, pool, P.okuma.coz, P.tarih), P.sec); b.textContent = n ? 'Seçilen ' + n + ' değişikliği uygula' : 'Değişiklik yok'; b.disabled = !n; }
    } else if (a === 'paMetin') P.metin[el.dataset.k] = el.value;
    else { var v = DT.fromIso(el.value); if (v != null && v !== P.tarih) { P.tarih = v; P.sec = {}; P.metin = {}; render(true); } }
    return true;
  }
  var PA_ACT = {
    paAc: function () { paAcSheet(); },
    paEkran: function () {
      closeSheet();
      if (!(NB && NB.ocrSec)) { toast('Ekran görüntüsü okuma bu sürümde yok; uygulamayı güncelleyin'); return; }
      ui.ocrHedef = { h: 'program', t: Date.now() };
      try { NB.ocrSec(); } catch (e) { toast('Galeri açılamadı'); }
    },
    paPano: function () {
      var t = '';
      try { t = String(NB.panoOku() || ''); } catch (e) { t = ''; }
      if (!t.trim()) { toast('Panoda metin yok: WhatsApp’ta mesajı basılı tutup Kopyala’ya dokunun'); return; }
      if (!PA.programMi(t)) {
        toast('Kopyalanan metin Çalışma Programı değil');
        var ta = $('#paTxt'); if (ta) { ta.value = t; var dt = ta.closest('details'); if (dt) dt.open = true; }
        return;
      }
      closeSheet(); paBaslat({ metin: t }, 'Kopyalanan mesaj');
    },
    paAyni: function () { if (ui.pa) { ui.pa.ayniGoster = !ui.pa.ayniGoster; render(true); } },
    paIptal: function () { ui.pa = null; go(personelMi() ? '/gorevlerim' : '/plan/program', true); },
    paUygula: function () {
      var P = ui.pa; if (!P) return;
      Array.prototype.forEach.call(view.querySelectorAll('[data-act-change=paMetin]'), function (el) { P.metin[el.dataset.k] = el.value; });
      var o = PA.oneri(state, D, pool, P.okuma.coz, P.tarih);
      if (!paSayac(o, P.sec)) { toast('Seçili değişiklik yok'); return; }
      var r = PA.uygula(state, o, P.sec, P.metin), oz = paOzet(r);
      ui.paSon = { geri: r.geri, tarih: P.tarih, ozet: oz };
      ui.pa = null; ui.progDate = P.tarih;
      save(); recompute();
      toast('Program alındı: ' + oz);
      ui.scroll['#/plan/program'] = 0;
      go(personelMi() ? '/gorevlerim' : '/plan/program', true);
    },
    paGeri: function () {
      var s = ui.paSon; if (!s) return;
      confirmSheet('Geri al', 'Gelen programdan yazılanlar (' + s.ozet + ') geri alınacak; atamalar ve notlar önceki hâline döner.', 'Geri al', false, function () {
        PA.geriAl(state, s.geri); ui.paSon = null; commit(); toast('Geri alındı');
      });
    },
    paKapat: function () { ui.paSon = null; render(true); }
  };
  function alertRow(a) {
    var x = a.x, d = x.d;
    return '<div class="trow" data-act="donor" data-id="' + h(d.id) + '"><div class="h"><span class="name">' + h(d.ad) + '</span><span class="pillx ' + (a.onem === 1 ? 'p-red' : 'p-or') + '">' + (a.onem === 1 ? 'YÜKSEK' : 'ORTA') + '</span></div>' +
      '<div class="small" style="margin-top:3px">' + h(a.text) + '</div>' +
      '<dl class="kv"><dt>Tarih</dt><dd>' + h(dateLong(a.date)) + '</dd><dt>Hasta kodu</dt><dd>' + h([d.hk, d.dno].filter(Boolean).join(' · ')) + '</dd>' +
      '<dt>Hastane</dt><dd>' + h(d.hastane) + '</dd><dt>İkamet</dt><dd>' + h(d.ikamet) + '</dd>' + (d.tel ? '<dt>Telefon</dt><dd>' + h(d.tel) + '</dd>' : '') +
      '<dt>Personel</dt><dd>' + h(a.pers || '—') + '</dd></dl></div>';
  }
  function planAlerts() {
    var base = ui.alBase == null ? today : ui.alBase;
    var al = DT.alerts(D, base, ui.alP);
    var groups = [[1, 'Aşı başlangıcı'], [2, 'Sağlık kontrolü'], [3, 'Toplama ve ürün taşıma']];
    var html = '<div class="toolbar"><input class="inp" type="date" value="' + DT.iso(base) + '" data-ui="alBase" data-type="date" style="flex:1"><select class="inp" data-ui="alP">' + persOptions(ui.alP, 'Herkes') + '</select></div>' +
      '<div class="summary">Geri sayım uyarıları · ' + al.length + ' uyarı · ' + (base === today ? 'bugün' : DT.fmt(base)) + ' itibarıyla. ' + h(DT.ilAd()) + ' dışı donörde 10 gün, ' + h(DT.ilAd()) + ' içinde 5 gün önceden.</div>';
    if (!al.length) return html + '<div class="card">' + emptyBox('Şu an uyarı yok') + '</div>';
    groups.forEach(function (g) {
      var list = al.filter(function (a) { return g[0] === 3 ? a.grp >= 3 : a.grp === g[0]; });
      if (!list.length) return;
      html += '<div class="sec-title">' + g[1] + ' (' + list.length + ')</div><div class="card">' + list.map(alertRow).join('') + '</div>';
    });
    return html;
  }
  function ekRow(e) {
    var x = null;
    D.some(function (y) { if (S(e.hastaKodu) && eqi(y.d.hk, e.hastaKodu)) { x = y; return true; } return false; });
    return '<div class="trow" data-act="ekEdit" data-id="' + h(e.id) + '"><div class="h"><span class="name">' + h(e.islem || '(işlem yok)') + '</span><span class="pillx p-pri">' + h(e.tarih != null ? DT.fmt(e.tarih) : 'tarih yok') + '</span></div>' +
      '<div class="small muted">' + h([e.hastaKodu, x ? x.d.ad : '', e.personel || 'Personel atanmamış'].filter(Boolean).join(' · ')) + '</div></div>';
  }
  function planEk() {
    var list = state.ekGorevler.slice().filter(function (e) { return ui.ekPast || e.tarih == null || e.tarih >= today; })
      .sort(function (a, b) { return (a.tarih || 0) - (b.tarih || 0); });
    return '<div class="summary">Takvimde olmayan işler (ek konsültasyon vb.). Seçilen günün Çalışma Programı’nda personelin altında yazılır.</div>' +
      '<label class="check small"><input type="checkbox" data-ui="ekPast"' + (ui.ekPast ? ' checked' : '') + '> Geçmiş tarihlileri de göster</label>' +
      '<div class="card">' + (list.length ? list.map(ekRow).join('') : emptyBox('Ek görev yok')) + '</div>' +
      '<button class="fab" data-act="ekNew" aria-label="Ek görev ekle">' + I.plus + '</button>';
  }
  function ekForm(e) {
    var isNew = !e;
    e = e || { id: DT.uid(), tarih: ui.progDate || today + 1, personel: '', hastaKodu: '', islem: '' };
    var codes = state.donors.filter(function (d) { return S(d.hk) && (d.top == null || d.top >= today - 30); }).slice(-300).reverse();
    openSheet('<h3>' + (isNew ? 'Ek görev ekle' : 'Ek görevi düzenle') + '</h3><form id="ekform">' +
      '<div class="field"><label>Tarih</label><input class="inp" type="date" name="tarih" value="' + DT.iso(e.tarih) + '" required></div>' +
      '<div class="field"><label>Personel</label><select class="inp" name="personel">' + persOptions(e.personel, '— atanmamış —') + '</select></div>' +
      '<div class="field"><label>Hasta kodu</label><input class="inp" name="hastaKodu" list="hkodlar" value="' + h(e.hastaKodu) + '" autocapitalize="characters" placeholder="ör. KK37754P"><datalist id="hkodlar">' +
      codes.map(function (d) { return '<option value="' + h(d.hk) + '">' + h(d.ad) + '</option>'; }).join('') + '</datalist><div class="hint">Donör kaydında varsa ad, telefon ve hastane programa kendiliğinden yazılır.</div></div>' +
      '<div class="field"><label>İşlem</label><input class="inp" name="islem" value="' + h(e.islem) + '" placeholder="ör. ' + h(state.lists.prog.EkKons || 'EK KONSÜLTASYON') + '" autocapitalize="characters"></div>' +
      '<div class="btns">' + (isNew ? '<button type="button" class="btn" data-act="closeSheet">Vazgeç</button>' : '<button type="button" class="btn danger" id="ekDel">Sil</button>') + '<button class="btn pri">Kaydet</button></div></form>');
    var f = $('#ekform');
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var o = { id: e.id, tarih: DT.fromIso(f.tarih.value), personel: f.personel.value, hastaKodu: upperTR(f.hastaKodu.value.trim()), islem: upperTR(f.islem.value.trim()) };
      if (o.tarih == null) { toast('Tarih seçin'); return; }
      if (!o.hastaKodu && !o.islem) { toast('Hasta kodu ya da işlem girin'); return; }
      var k = state.ekGorevler.findIndex(function (z) { return z.id === e.id; });
      if (k >= 0) state.ekGorevler[k] = o; else state.ekGorevler.push(o);
      closeSheet(); commit(); toast('Kaydedildi');
    });
    var del = $('#ekDel');
    if (del) del.onclick = function () { state.ekGorevler = state.ekGorevler.filter(function (z) { return z.id !== e.id; }); closeSheet(); commit(); toast('Silindi'); };
  }

  /* ---------------- Takip ---------------- */
  var TKTABS = [['saglik', 'Sağlık kontrolü'], ['asi', 'Aşı'], ['toplama', 'Toplama'], ['tasima', 'Ürün taşıma'], ['sonizlem', 'Son izlem'], ['idm', 'IDM']];
  function scrTakip(tab) {
    var seg = groupSeg('takip', '/takip/' + tab);
    if (tab === 'ekkons') return { title: 'Ek Konsültasyon', html: '<div class="page flush">' + seg + takipKons() + '</div>' };
    if (tab === 'surec') return { title: 'Donör Süreci', html: '<div class="page flush">' + seg + '<div class="toolbar"><select class="inp" data-ui="tkP">' + persOptions(ui.tkP, 'Herkes') + '</select></div>' + surecSayfa(ui.tkP) + '</div>' };
    var TT = { saglik: 'Sağlık Kontrolü Takip', asi: 'Aşı Takip', toplama: 'Toplama Takip', tasima: 'Ürün Taşıma', sonizlem: 'Son İzlem Takip', idm: 'IDM' };
    var pLabel = tab === 'idm' ? 'Tüm ilgilenenler' : tab === 'tasima' ? 'Tüm taşıyanlar' : tab === 'sonizlem' ? 'Tüm takip edenler' : 'Herkes';
    var html = '<div class="page flush">' + seg + '<div class="toolbar"><select class="inp" data-ui="tkP">' + persOptions(ui.tkP, pLabel) + '</select></div>';
    var f = ui.tkP, t = today, head = 'Bugün: ' + DT.fmt(t) + ' (' + gunAd(t) + ')';
    var rows, body = '';
    var name = function (x) { return '<div class="h"><span class="name">' + h(x.d.ad) + '</span>'; };
    var tail = function (x) { return '<dt>Hasta kodu</dt><dd>' + h([x.d.hk, x.d.dno].filter(Boolean).join(' · ')) + '</dd>'; };
    var tel = function (x) { return x.d.tel ? '<dt>Telefon</dt><dd>' + h(x.d.tel) + '</dd>' : ''; };
    if (tab === 'saglik') {
      rows = DT.listSaglik(D, t, f, state.lists);
      head += ' · ' + rows.filter(function (r) { return r.durum === 2; }).length + ' bugün · ' + rows.filter(function (r) { return r.date > t && r.date <= t + 7; }).length + ' önümüzdeki 7 günde';
      body = rows.map(function (r) {
        var x = r.x, diff = r.date - t, ank = x.ankara === 1;
        var cls = r.durum === 2 ? 'p-sk' : (!ank && x.ankara === 0 && diff <= 10) ? 'p-red' : (ank && diff <= 5) ? 'p-or' : 'p-grey';
        var txt = r.durum === 2 ? 'BUGÜN SAĞLIK KONTROLÜ' : diff === 1 ? 'Yarın' : diff + ' gün sonra';
        return '<div class="trow" data-act="donor" data-id="' + h(x.d.id) + '">' + name(x) + '<span class="pillx ' + cls + '">' + txt + '</span></div><dl class="kv">' +
          '<dt>Tarih</dt><dd' + (isOffDay(r.date) ? ' style="color:var(--orange);font-weight:600"' : '') + '>' + h(dateLong(r.date)) + (holMap[r.date] ? ' · ' + h(holMap[r.date]) : '') + '</dd>' + tail(x) +
          '<dt>Hastane</dt><dd>' + h(x.d.hastane) + '</dd><dt>İkamet</dt><dd>' + h(x.d.ikamet) + (x.ankara === 1 ? ' · ' + DT.ilAd() + ' içi' : x.ankara === 0 ? ' · ' + DT.ilAd() + ' dışı' : '') + '</dd>' + tel(x) +
          ((x.d.ulasim || x.d.konaklama) ? '<dt>Ulaşım</dt><dd>' + h([x.d.ulasim, x.d.konaklama].filter(Boolean).join(' · ')) + '</dd>' : '') +
          (r.kargo ? '<dt>Kargo</dt><dd>' + h(r.kargo) + '</dd>' : '') + '<dt>Personel</dt><dd>' + h(r.pers || '—') + '</dd></dl></div>';
      }).join('');
      if (!rows.length) body = emptyBox('Bugün ya da sonrasında sağlık kontrolü olan donör yok.');
    } else if (tab === 'asi') {
      rows = DT.listAsi(D, t, f);
      head += ' · ' + rows.filter(function (r) { return r.durum === 2; }).length + ' aşıda · ' + rows.filter(function (r) { return r.durum === 1; }).length + ' başlayacak · ' + rows.filter(function (r) { return r.durum === 3; }).length + ' toplama bekliyor';
      body = rows.map(function (r) {
        var x = r.x, days = '';
        for (var k = 0; k < r.gun; k++) { var s = r.bas + k; days += '<span class="' + (s < t ? 'done' : s === t ? 'now' : '') + '">' + (k + 1) + '. ' + DT.fmtShort(s) + '</span>'; }
        return '<div class="trow" data-act="donor" data-id="' + h(x.d.id) + '">' + name(x) + '<span class="pillx ' + (r.durum === 2 ? 'p-asi' : r.durum === 3 ? 'p-top' : 'p-grey') + '">' + h(r.text) + '</span></div>' +
          '<div class="days4">' + days + '</div><dl class="kv">' + tail(x) + '<dt>Hastane</dt><dd>' + h(x.d.hastane) + (x.sabahAksam ? ' · sabah-akşam' : '') + '</dd>' +
          (x.asiDisVar ? '<dt>Aşı yeri</dt><dd>Şehir dışında · ' + h(asiDisYazi(x)) + '</dd>' : '') +
          '<dt>Toplama</dt><dd>' + (x.d.top != null ? h(dateLong(x.d.top)) : '—') + '</dd>' + tel(x) + '<dt>Personel</dt><dd>' + h(r.pers || '—') + '</dd></dl></div>';
      }).join('');
      if (!rows.length) body = emptyBox('Aşı takibi yapılacak donör yok.');
    } else if (tab === 'toplama') {
      rows = DT.listToplama(D, t, f);
      head += ' · ' + rows.filter(function (r) { return r.durum === 2; }).length + ' toplama bugün · ' + rows.filter(function (r) { return r.date > t && r.date <= t + 7; }).length + ' önümüzdeki 7 günde';
      body = rows.map(function (r) {
        var x = r.x;
        return '<div class="trow" data-act="donor" data-id="' + h(x.d.id) + '">' + name(x) + '<span class="pillx ' + (r.durum === 2 ? 'p-top' : 'p-grey') + '">' + h(r.text) + '</span></div><dl class="kv">' +
          '<dt>Tarih</dt><dd' + (isOffDay(r.date) ? ' style="color:var(--orange);font-weight:600"' : '') + '>' + h(dateLong(r.date)) + (holMap[r.date] ? ' · ' + h(holMap[r.date]) : '') + '</dd>' + tail(x) +
          '<dt>Yöntem</dt><dd>' + h(x.d.yontem) + '</dd><dt>Hastane</dt><dd>' + h(x.d.hastane) + '</dd><dt>Nakil merkezi</dt><dd>' + h(x.d.bolge || '—') + '</dd>' + tel(x) +
          '<dt>Personel</dt><dd>' + h(r.pers || '—') + '</dd></dl></div>';
      }).join('');
      if (!rows.length) body = emptyBox('Bugün ya da sonrasında toplaması olan donör yok.');
    } else if (tab === 'tasima') {
      rows = DT.listTasima(D, t, f);
      head += ' · ' + rows.filter(function (r) { return r.durum === 2; }).length + ' taşıma bugün · ' + rows.filter(function (r) { return r.durum === 1; }).length + ' yaklaşan taşıma';
      body = rows.map(function (r) {
        var x = r.x;
        return '<div class="trow" data-act="donor" data-id="' + h(x.d.id) + '">' + name(x) + '<span class="pillx ' + (r.durum === 2 ? 'p-tas' : 'p-grey') + '">' + h(r.text) + '</span></div><dl class="kv">' +
          '<dt>Tarih</dt><dd>' + h(dateLong(r.date)) + '</dd>' + tail(x) + '<dt>Eşleştirme</dt><dd>' + h(r.eslesme) + '</dd><dt>Şehir</dt><dd>' + h(x.sehir || '—') + '</dd>' +
          '<dt>Taşıyan</dt><dd>' + h(r.pers || '—') + '</dd>' + (r.bolgePers ? '<dt>Bölge personeli</dt><dd>' + h(r.bolgePers) + '</dd>' : '') + '</dl></div>';
      }).join('');
      if (!rows.length) body = emptyBox('Bugün ya da sonrasında taşıması olan ürün yok.');
      var years = yearsInData();
      var mx = DT.tasimaMatrix(state, D, ui.utYil ? +ui.utYil : null);
      body = '<div class="card">' + body + '</div><div class="sec-title">Hastane → nakil merkezi bölgesi</div><div class="card pad"><div class="toolbar"><select class="inp" data-ui="utYil"><option value="">Tüm yıllar</option>' +
        years.map(function (y) { return '<option' + (String(y) === String(ui.utYil) ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select></div>' +
        (mx.cols.length ? '<div class="tscroll"><table class="t"><tr><th>Hastane</th>' + mx.cols.map(function (c) { return '<th style="white-space:normal;min-width:84px">' + h(c) + '</th>'; }).join('') + '<th>Toplam</th></tr>' +
          mx.rows.map(function (r) { return '<tr><td>' + h(r.hastane) + '</td>' + r.cells.map(function (v) { return '<td>' + (v || '') + '</td>'; }).join('') + '<td><b>' + r.toplam + '</b></td></tr>'; }).join('') + '</table></div>' : emptyBox('Veri yok')) +
        '<div class="note">En çok ürün giden 8 nakil merkezi gösterilir. Yurt dışı ve süreci durmuş kayıtlar hariç.</div></div>';
      return { title: TT[tab], html: html + '<div class="summary">' + h(head) + '</div>' + body + '</div>' };
    } else if (tab === 'sonizlem') {
      return { title: TT[tab], html: html + izlemSayfa(f) + '</div>' };
    } else {
      rows = DT.listIdm(D, t, f);
      head += ' · ' + rows.filter(function (r) { return r.durum === 1; }).length + ' donörde IDM sürüyor · ' + rows.filter(function (r) { return r.durum === 2; }).length + ' başlayacak';
      body = rows.map(function (r) {
        var x = r.x;
        return '<div class="trow" data-act="donor" data-id="' + h(x.d.id) + '">' + name(x) + '<span class="pillx ' + (r.durum === 1 ? 'p-yat' : r.durum === 3 ? 'p-or' : 'p-grey') + '">' + h(r.text) + '</span></div><dl class="kv">' +
          '<dt>IDM</dt><dd>' + h(DT.fmt(x.d.idmBas) || '—') + ' – ' + h(DT.fmt(x.d.idmBit) || '—') + (r.sure ? ' · ' + h(r.sure) : '') + '</dd><dt>Toplama</dt><dd>' + (x.d.top != null ? h(DT.fmt(x.d.top)) : '—') + '</dd>' + tail(x) +
          '<dt>Hastane</dt><dd>' + h(x.d.hastane) + '</dd><dt>İlgilenen</dt><dd>' + h(r.pers || 'Atanmamış') + '</dd></dl></div>';
      }).join('');
      if (!rows.length) body = emptyBox('IDM işaretli donör yok.', 'Donör kaydında IDM ✓ işaretleyip tarih aralığını girin.');
    }
    return { title: TT[tab], html: html + '<div class="summary">' + h(head) + '</div><div class="card">' + body + '</div></div>' };
  }

  /* ---------------- Son izlem görevleri ----------------
   * Donör ile görüşme (son izlemden N gün önce) · son izlem · sonuç hastane ile paylaşıldı · evrak arşivlendi.
   * Düğmeye dokununca bugünün tarihi yazılır; işaretli düğmede tarih düzeltilir ya da işaret kalkar. */
  var IZ_AD = { g: 'Donör ile görüşme', p: 'Sonuç hastane ile paylaşıldı', a: 'Evrak arşivlendi' };
  function izlemSayfa(f) {
    var t = today, ay = DT.izlemAyar(state), L = DT.listIzlem(state, D, t, f);
    var yap = L.filter(function (r) { return r.grup === 'yap'; }), yak = L.filter(function (r) { return r.grup === 'yak'; });
    var tam = L.filter(function (r) { return r.grup === 'tamam' && r.son >= t - 30; });
    var c = function (fn) { return L.filter(fn).length; };
    var gor = c(function (r) { return r.gDurum === 'bugun' || r.gDurum === 'gecikti'; }), pay = c(function (r) { return r.pDurum === 'bekliyor'; }),
      ars = c(function (r) { return r.aDurum === 'bekliyor'; }), sonB = c(function (r) { return r.son === t; });
    var bek = [gor ? gor + ' görüşme' : '', pay ? pay + ' sonuç paylaşımı' : '', ars ? ars + ' evrak arşivi' : ''].filter(Boolean);
    var html = '<div class="summary">Bugün: ' + h(DT.fmt(t)) + ' (' + h(gunAd(t)) + ') · ' + (bek.length ? h(bek.join(', ')) + ' bekliyor' : 'bekleyen görev yok') +
      (sonB ? ' · bugün ' + sonB + ' son izlem' : '') + '</div>';
    html += '<div class="sec-title">Yapılacak<span class="cnt">' + yap.length + '</span></div><div class="card">' +
      (yap.length ? yap.map(function (r) { return izSatir(r); }).join('') : emptyBox('Bekleyen görev yok', 'Görüşme günü gelen ve son izlemi geçen donörlerin görevleri burada görünür.')) + '</div>';
    html += '<div class="sec-title">Yaklaşan<span class="cnt">' + yak.length + '</span></div><div class="card">' +
      (yak.length ? yak.map(function (r) { return izSatir(r); }).join('') : emptyBox('Yaklaşan son izlem yok')) + '</div>';
    if (tam.length) html += '<div class="sec-title">Tamamlanan · son 30 gün<span class="cnt">' + tam.length + '</span></div><div class="card">' + tam.map(function (r) { return izSatir(r); }).join('') + '</div>';
    html += '<button class="izayar" data-act="izAyar">' + I.gear + '<span class="grow">Görüşme son izlemden <b>' + ay.once + ' gün önce</b> · görevler <b>' + h(DT.fmt(ay.bas)) + '</b> ve sonrasındaki son izlemler için</span>' + I.right + '</button>' +
      '<button class="btn block" data-act="goto" data-h="/dash/sonizlem" style="margin-bottom:10px">' + I.chart + 'Son izlem istatistiği</button>' +
      '<div class="note">Son izlem toplamadan 20 gün sonradır (donör formunda elle de girilir). Donör ile görüşme son izlemden ' + ay.once + ' gün önce; sonuç hastane ile paylaşımı ve evrak arşivi son izlemden sonra yapılır. ' +
      'Görevler sağlık kontrolüne bakan personeldedir. Düğmeye dokununca bugünün tarihi yazılır; işaretli düğmeye dokunarak tarihi düzeltebilir ya da işareti kaldırabilirsiniz. ' +
      'Son izlemden ' + DT.IZLEM_GEC + ' gün sonra hâlâ bekleyen iş kırmızı görünür. İşaretler bu telefonda saklanır, yedekle taşınır.</div>';
    return html;
  }
  // satır: ad, durum, hasta kodu · hastane · son izlem · takip eden, üç düğme (donör sayfasında ad yerine son izlem tarihi)
  function izSatir(r, donorde) {
    var x = r.x, d = x.d, t = today;
    var bas = donorde ? 'Son izlem ' + DT.fmt(r.son) + ' ' + gunAd(r.son) : S(d.ad) || S(d.hk) || '(adsız)';
    var alt = donorde ? ['görüşme günü ' + DT.fmtShort(r.gPlan) + ' (' + r.once + ' gün önce)', r.pers ? 'takip ' + r.pers : 'takip eden atanmamış'] :
      [d.hk, d.hastane, 'son izlem ' + DT.fmtShort(r.son), r.pers ? 'takip ' + r.pers : 'takip eden atanmamış'];
    var ara = telHref(d.tel) && r.g == null && t <= r.son ? '<a class="gisa" href="' + h(telHref(d.tel)) + '">' + I.phone + 'Ara</a>' : '';
    return '<div class="girow izrow' + (donorde ? ' dn' : '') + (r.cls === 'p-red' ? ' uy2' : r.cls === 'p-or' ? ' uy1' : '') + '">' +
      '<div class="gih"' + (donorde ? '' : ' data-act="donor" data-id="' + h(d.id) + '"') + '><span class="name">' + h(bas) + '</span><span class="pillx ' + r.cls + '">' + h(r.metin) + '</span></div>' +
      '<div class="gis"><span class="grow">' + h(alt.filter(function (v) { return S(v).trim(); }).join(' · ')) + '</span>' + ara + '</div>' +
      '<div class="gibs">' + izBtn(r, 'g') + izBtn(r, 'p') + izBtn(r, 'a') + '</div></div>';
  }
  function izBtn(r, k) {
    var t = today, v = r[k], on = v != null, et = { g: 'Görüşme', p: 'Paylaşım', a: 'Arşiv' }[k], alt, cls = '', kapali = false;
    if (k === 'g') {
      if (on) alt = DT.fmtShort(v) + (r.gDurum === 'gec' ? ' · geç' : '');
      else if (r.gDurum === 'ileri') alt = DT.fmtShort(r.gPlan) + ' · ' + (r.gPlan - t === 1 ? 'yarın' : (r.gPlan - t) + ' gün sonra');
      else if (r.gDurum === 'bugun') { alt = 'bugün'; cls = ' yak'; }
      else if (r.gDurum === 'gecikti') { alt = (t - r.gPlan) + ' gün gecikti'; cls = ' gec'; }
      else alt = 'yapılmadı';
    } else {
      var du = k === 'p' ? r.pDurum : r.aDurum;
      if (on) alt = DT.fmtShort(v) + (v > r.son ? ' · ' + (v - r.son) + '. gün' : '');
      else if (du === 'ileri') { alt = DT.fmtShort(r.son) + ' sonrası'; kapali = true; }
      else if (du === 'hazir') alt = 'bugün';
      else { alt = (t - r.son) + ' gün geçti'; cls = t - r.son > DT.IZLEM_GEC ? ' gec' : ' yak'; }
    }
    return '<button class="gib gc-izl' + (on ? ' on' : '') + cls + '" data-act="izMark" data-id="' + h(r.x.d.id) + '" data-k="' + k + '"' + (kapali ? ' disabled' : '') +
      ' aria-label="' + h(IZ_AD[k]) + '"><span class="et">' + (on ? '✓ ' : '') + h(et) + '</span><span class="sa">' + h(alt) + '</span></button>';
  }
  function izFark(r, k, v) {
    if (k === 'g') return v <= r.gPlan ? ' · zamanında' : ' · ' + (v - r.gPlan) + ' gün geç';
    return v === r.son ? ' · son izlem günü' : ' · son izlemden ' + (v - r.son) + ' gün sonra';
  }
  function izKaydet(mesaj) { save(); render(true); if (mesaj) toast(mesaj); }
  function izMark(id, k) {
    var x = byId[id]; if (!x) return;
    var t = today, r = DT.izlem(state, x, t);
    if (r[k] != null) { izSheet(id, k); return; }
    if (k === 'g' && t > r.son) { izSheet(id, k); return; }   // son izlem geçti: görüşme günü sorulur
    if (k !== 'g' && t < r.son) { toast('Son izlemden (' + DT.fmt(r.son) + ') sonra işaretlenir'); return; }
    DT.izlemIsaretle(state, id, k, t);
    izKaydet(IZ_AD[k] + ' · ' + DT.fmtShort(t) + izFark(r, k, t));
  }
  function izSheet(id, k) {
    var x = byId[id]; if (!x) return;
    var t = today, r = DT.izlem(state, x, t), v = r[k];
    var max = k === 'g' ? Math.min(t, r.son) : t, min = k === 'g' ? null : r.son;
    var def = v != null ? v : k === 'g' ? Math.min(r.gPlan, max) : Math.min(t, Math.max(r.son, t));
    openSheet('<h3>' + h(IZ_AD[k]) + '</h3><div class="sub">' + h(S(x.d.ad) + ' · son izlem ' + DT.fmt(r.son) + ' ' + gunAd(r.son)) + (k === 'g' ? ' · görüşme günü ' + h(DT.fmt(r.gPlan)) : '') + '</div>' +
      '<label class="lbl" for="izTarih">Yapıldığı gün</label><input class="inp" type="date" id="izTarih" value="' + DT.iso(def) + '"' + (min != null ? ' min="' + DT.iso(min) + '"' : '') + ' max="' + DT.iso(max) + '">' +
      '<div class="hint">' + (k === 'g' ? 'Görüşme son izlem gününe kadar yapılır; ' + r.once + ' gün ya da daha önce yapıldıysa zamanında sayılır.' : 'Son izlem günü ya da sonrası; istatistikte son izlemden kaç gün sonra yapıldığı sayılır.') + '</div>' +
      '<div class="btns" style="margin-top:14px">' + (v != null ? '<button class="btn danger" id="izSil">İşareti kaldır</button>' : '<button class="btn" data-act="closeSheet">Vazgeç</button>') +
      '<button class="btn pri" id="izOk">Kaydet</button></div>');
    $('#izOk').onclick = function () {
      var g = DT.fromIso($('#izTarih').value);
      if (g == null) { toast('Günü seçin'); return; }
      if (g > t) { toast('İleri bir gün seçilemez'); return; }
      if (k === 'g' && g > r.son) { toast('Görüşme son izlemden (' + DT.fmt(r.son) + ') sonra olamaz'); return; }
      if (k !== 'g' && g < r.son) { toast('Son izlemden (' + DT.fmt(r.son) + ') önce olamaz'); return; }
      DT.izlemIsaretle(state, id, k, g); closeSheet(); izKaydet(IZ_AD[k] + ' · ' + DT.fmtShort(g) + izFark(r, k, g));
    };
    var sil = $('#izSil');
    if (sil) sil.onclick = function () { DT.izlemIsaretle(state, id, k, null); closeSheet(); izKaydet('İşaret kaldırıldı'); };
  }
  function izAyarSheet() {
    var ay = DT.izlemAyar(state);
    openSheet('<h3>Son izlem görevleri · ayarlar</h3><div class="sub">Görüşme günü ve görev tutulan son izlemler</div>' +
      '<div class="field"><label for="izOnce">Donör ile görüşme: son izlemden kaç gün önce</label><input class="inp" type="number" min="1" max="60" id="izOnce" value="' + ay.once + '"></div>' +
      '<div class="field"><label for="izBas">Görevler şu tarih ve sonrasındaki son izlemler için</label><input class="inp" type="date" id="izBas" value="' + DT.iso(ay.bas) + '">' +
      '<div class="small muted" style="margin-top:4px">Daha önceki son izlemler görev listesine ve istatistiğe girmez. Geçmiş donörleri de işaretlemek için daha eski bir tarih seçin.</div></div>' +
      '<div class="btns" style="margin-top:14px"><button class="btn" data-act="closeSheet">Vazgeç</button><button class="btn pri" id="izAyOk">Kaydet</button></div>');
    $('#izAyOk').onclick = function () {
      var n = parseInt($('#izOnce').value, 10), b = DT.fromIso($('#izBas').value);
      if (isNaN(n) || n < 1 || n > 60) { toast('Gün sayısı 1–60 arasında olmalı'); return; }
      if (b == null) { toast('Başlangıç tarihini seçin'); return; }
      state.settings.izlem = { once: n, bas: b }; closeSheet(); izKaydet('Kaydedildi');
    };
  }
  /* ---------------- Donör süreci: eşleşmeden sona ----------------
   * Akış: eşleşme → sağlık kontrolü → aşı → toplama → son izlem → paylaşım ve arşiv. Eşleşme bilgisi, donör no’nun ilk 12 rakamı
   * Bağışçı Unit No ile aynı olan eşleşme kaydından gelir. Eşleşme aşamasında: son 90 günde numunesi alınan ya da beklenen,
   * sonucu girilmemiş ya da rezerve, henüz Donör Takip kaydı açılmamış eşleşmeler. */
  var SR_KISA = { es: 'Eşleşme', sk: 'Sağlık kontrolü', hz: 'Aşı', top: 'Toplama', si: 'Son izlem', ar: 'Paylaşım arşiv' };
  function srDonem() {
    if (ui.srHz === 'ozel') {
      var a = ui.srBas != null ? ui.srBas : today, b = ui.srBit != null ? ui.srBit : a;
      return a <= b ? { from: a, to: b } : { from: b, to: a };
    }
    return RP.hazir(ui.srHz, today);
  }
  function surecSayfa(f) {
    var t = today, esY = esYuklu(), sec = ui.srAsama || '';
    var L = DT.surecListe(state, D, t, esDonor, f, { esYuklu: esY, tamamGun: null, durduGun: null });
    // bir Donör Takip sürecine bağlanmış eşleşmeler dışarıda: bağışçının eski süreci olsa da yeni (mükerrer) eşleşmesi burada görünür
    var E = esY && !f ? ES.surecAdaylari(esData, t, null, ES.bagliEsler(esData, D, t, esDizin())).reverse() : [];   // en yeni talep üstte
    var say = { es: E.length };
    L.forEach(function (r) { say[r.grup] = (say[r.grup] || 0) + 1; });
    var aktif = DT.SUREC.reduce(function (a, s) { return a + (say[s.k] || 0); }, 0);
    var son30 = L.filter(function (r) { return r.grup === 'tamam' && r.kapanis >= t - 30; }).length;
    var html = '<div class="summary">Bugün: ' + h(DT.fmt(t)) + ' (' + h(gunAd(t)) + ') · süreçte ' + aktif + ' donör' + (son30 ? ' · son 30 günde ' + son30 + ' tamamlandı' : '') + '</div>';
    html += '<div class="srakis">' + DT.SUREC.map(function (s, i) {
      return (i ? '<span class="ok" aria-hidden="true">›</span>' : '') + '<button class="srkutu a-' + s.k + (sec === s.k ? ' on' : '') + '" data-act="srAsama" data-v="' + s.k + '"><b>' + (say[s.k] || 0) + '</b><span>' + h(SR_KISA[s.k]) + '</span></button>';
    }).join('') + '</div>';
    html += '<div class="chips srchips"><button class="chip' + (!sec ? ' on' : '') + '" data-act="srAsama" data-v="">Süreçtekiler (' + aktif + ')</button>' +
      '<button class="chip' + (sec === 'tamam' ? ' on' : '') + '" data-act="srAsama" data-v="tamam">Süreci biten (' + (say.tamam || 0) + ')</button>' +
      '<button class="chip' + (sec === 'durdu' ? ' on' : '') + '" data-act="srAsama" data-v="durdu">Süreci duran (' + (say.durdu || 0) + ')</button></div>';
    var bolum = function (k, ad, items, bos) {
      return '<div class="sec-title">' + h(ad) + '<span class="cnt">' + items.length + '</span></div><div class="card">' + (items.length ? items.join('') : emptyBox(bos || 'Bu aşamada donör yok')) + '</div>';
    };
    var grupL0 = function (k) { return L.filter(function (r) { return r.grup === k; }); };
    var grupL = function (k) { return grupL0(k).map(srSatir); };
    var esItems = E.map(srEsSatir), kp = null;
    if (!sec) {
      DT.SUREC.forEach(function (s) {
        var it = s.k === 'es' ? esItems.concat(grupL('es')) : grupL(s.k);
        if (it.length || s.k === 'es') html += bolum(s.k, s.ad, it, s.k === 'es' ? (esY ? (f ? 'Eşleşme aşaması personele göre süzülmez' : 'Son 90 günde sonucu beklenen eşleşme yok') : 'Eşleşme tablosu yüklenmemiş') : '');
      });
    } else if (sec === 'tamam' || sec === 'durdu') { kp = srKapali(sec, grupL0(sec)); html += kp.html; }
    else html += bolum(sec, DT.SUREC_AD[sec], sec === 'es' ? esItems.concat(grupL('es')) : grupL(sec));
    // süreler: süreci biten görünümünde seçilen dönemde bitenler, ötekilerde son 12 ayda toplananlar
    var H = sec === 'tamam' ? kp.L : D.filter(function (x) { return !x.stopped && x.d.top != null && x.d.top <= t && x.d.top > t - 365 && (!f || eqi(x.pers[1], f)); })
      .map(function (x) { return DT.surec(state, x, t, esDonor(x), { esYuklu: esY }); });
    var Z = DT.surecSureler(H, sec === 'tamam' ? DT.SURE_AD.concat(DT.SURE_EK) : null), g1 = function (v) { return v == null ? '–' : (Math.round(v * 10) / 10).toLocaleString('tr-TR'); };
    html += '<div class="sec-title">Süreler · ' + (sec === 'tamam' ? 'süreci biten ' : 'son 12 ayda toplanan ') + H.length + ' donör</div><div class="card pad">' +
      tbl(['Aşama', 'Ortalama', 'Ortanca', 'Donör'], Z.map(function (z) { return [z.ad, z.n ? g1(z.ort) + ' gün' : '–', z.n ? g1(z.med) + ' gün' : '–', z.n]; })) +
      '<div class="small muted" style="margin-top:8px">Ortanca: donörlerin yarısı bu süreden kısa, yarısı uzun. Eşleşme süreleri yalnız eşleşme kaydı bulunan donörlerde hesaplanır.' +
      (sec === 'tamam' ? ' Süreç sonu: evrak arşivi; görev tutulmayan eski son izlemlerde son izlem günü.' : '') + '</div></div>';
    html += '<div class="note">Eşleşme bilgisi, donör numarasının ilk 12 rakamı Bağışçı Unit No ile aynı olan eşleşme kaydından gelir (sağlık kontrolünden önceki bir yıl içindeki en son talep). ' +
      'Eşleşme aşamasında son 90 günde numunesi alınan ya da beklenen, sonucu girilmemiş ya da rezerve, henüz Donör Takip kaydı açılmamış eşleşmeler görünür; sonucu Eşleşme Kayıtları’nda girin. ' +
      'Süreci biten: paylaşım ve arşiv işaretlenince (görev tutulmayan eski son izlemlerde son izlemden sonra) biter; süreç sonu tarihine göre aylara ayrılır. ' +
      'Bir donöre dokununca baştan sona bütün adımlar açılır.' + (esY ? '' : ' <b>Eşleşme tablosu yüklenmediği için eşleşme adımları boş.</b>') + '</div>';
    html += '<div class="btns rpgo" style="margin-top:10px"><button class="btn pri" data-act="srRapor" data-v="pdf">' + I.doc + 'PDF raporu</button>' +
      '<button class="btn xls" data-act="srRapor" data-v="xlsx">' + I.down + 'Excel</button></div>' +
      '<div class="small muted" style="margin:-4px 4px 12px">Rapor (' + h(kp ? kp.ad : 'bu yıl') + '): bugünkü durum, dönemde süreci biten ve toplanan donörler; başka dönem için DASHBOARD › Raporlar › Donör süreci raporu.</div>';
    return html;
  }
  // Süreci biten (süreç sonu tarihine göre) ya da süreci duran (son bilinen tarihe göre) donörler: dönem seçilir, aylara ayrılır
  function srKapali(sec, K) {
    var t = today, r0 = srDonem(), tumu = ui.srHz === 'tumu', tamam = sec === 'tamam', ad = tumu ? 'Tüm kayıtlar' : RP.donemAd(r0.from, r0.to);
    var icinde = function (r, a) { return a.from == null || (r.kapanis != null && r.kapanis >= a.from && r.kapanis <= a.to); };
    var Kp = tumu ? K : K.filter(function (r) { return icinde(r, r0); });
    var html = '<div class="card pad srdonem"><div class="chips">' + RP.HAZIR.map(function (z) {
      var a = RP.hazir(z[0], t), n = K.filter(function (r) { return icinde(r, a); }).length;
      return '<button class="chip' + (ui.srHz === z[0] ? ' on' : '') + '" data-act="srHz" data-v="' + z[0] + '">' + h(z[1]) + ' (' + n + ')</button>';
    }).join('') + '</div>' +
      (tumu ? '' : '<div class="grid2" style="margin-top:10px"><div class="field" style="margin:0"><label>Başlangıç</label><input class="inp" type="date" data-ui="srBas" data-type="date" value="' + DT.iso(r0.from) + '"></div>' +
        '<div class="field" style="margin:0"><label>Bitiş</label><input class="inp" type="date" data-ui="srBit" data-type="date" value="' + DT.iso(r0.to) + '"></div></div>') +
      '<div class="rpdonem"><b>' + h(ad) + '</b> · ' + (tamam ? 'süreç sonu tarihine göre' : 'durma tarihine göre (kayıtlı değilse yapılan son iş)') + ' · ' + Kp.length + ' donör</div></div>';
    if (!tamam) {
      var dsy = {}; Kp.forEach(function (r) { var k = DT.durmaDurum(r.x); dsy[k] = (dsy[k] || 0) + 1; });
      html += '<div class="summary">' + DT.DURMA.map(function (z) { return z[1] + ' ' + (dsy[z[0]] || 0); }).join(' · ') + '</div>' +
        '<button class="btn block" data-act="drIst" style="margin:0 0 10px">' + I.chart + 'İptal · red · erteleme istatistiği</button>';
    }
    var ay = {}, sira = [];
    Kp.forEach(function (r) {
      var p = r.kapanis != null ? DT.parts(r.kapanis) : null, k = p ? p.y * 100 + p.m : 'yok';
      if (!ay[k]) { ay[k] = []; sira.push(k); }
      ay[k].push(r);
    });
    sira.forEach(function (k) {
      html += '<div class="sec-title">' + h(k === 'yok' ? 'Tarihi olmayan' : DT.AYLAR[k % 100 - 1] + ' ' + Math.floor(k / 100)) + '<span class="cnt">' + ay[k].length + '</span></div>' +
        '<div class="card">' + ay[k].map(srSatir).join('') + '</div>';
    });
    if (!Kp.length) html += '<div class="card">' + emptyBox(tamam ? 'Bu dönemde süreci biten donör yok' : 'Bu dönemde süreci duran donör yok', ' Başka bir dönem seçin.') + '</div>';
    return { html: html, L: Kp, ad: ad };
  }
  function srModel() {
    var r = ui.srAsama === 'tamam' || ui.srAsama === 'durdu' ? srDonem() : RP.hazir('buyil', today);
    return RP.build({ state: state, D: D, pool: pool, hrows: hrows, yrows: yrows, today: today, es: esData }, { tur: 'surec', from: r.from, to: r.to, ayrinti: true, filtre: {} });
  }
  // altı aşamalık ilerleme çubuğu
  function srCubuk(sira, uyg, durdu, bitti) {
    return '<div class="srbar" aria-hidden="true">' + DT.SUREC.map(function (s, i) {
      var c = uyg && !uyg[s.k] ? 'na' : bitti || i < sira ? 'ok' : i === sira ? (durdu ? 'dur' : 'now') : '';
      return '<i class="' + c + '"></i>';
    }).join('') + '</div>';
  }
  var SR_BAS = { talep: 'eşleşme talebinden', sk: 'sağlık kontrolünden', top: 'toplamadan' };
  function srSatir(r) {
    var x = r.x, d = x.d, sn = r.sonraki, z = r.sure, fs = DT.fmtShort, alt2;
    var alt = [x.kisiN > 1 ? x.kisiSira + '. süreç' + (x.dli ? ' (DLİ)' : '') : '', d.hk, d.hastane, r.es && r.es.talep != null ? 'eşleşme talebi ' + fs(r.es.talep) : ''].filter(function (v) { return S(v).trim(); });
    if (r.durdu) {
      var ac = S(d.aciklama).trim();
      alt2 = (d.durTarih != null ? (r.bitti.sk ? 'Sağlık kontrolünden sonra' : 'Sağlık kontrolünden önce') + ' durdu: ' + fs(d.durTarih) :
        r.bitti.sk ? 'Sağlık kontrolünden sonra durdu' + (d.sk != null ? ' (' + fs(d.sk) + ')' : '') : 'Sağlık kontrolünden önce durdu') + (ac ? ' · ' + (ac.length > 60 ? ac.slice(0, 59) + '…' : ac) : '');
    }
    else if (r.asama === 'bitti') {
      alt2 = [d.top != null ? 'toplama ' + fs(d.top) : '', x.sonIzlem != null ? 'son izlem ' + fs(x.sonIzlem) : '', r.izlem && r.izlem.a != null ? 'arşiv ' + fs(r.izlem.a) : '',
        z.toplam != null ? (SR_BAS[z.basK] ? SR_BAS[z.basK] + ' ' : '') + z.toplam + ' günde tamamlandı' : 'süreç tamamlandı'].filter(Boolean).join(' · ');
      alt2 = alt2.charAt(0).toLocaleUpperCase('tr') + alt2.slice(1);
    } else {
      alt2 = sn ? 'Sıradaki: ' + sn.ad + (sn.tarih != null ? ' · ' + fs(sn.tarih) + ' ' + gunAd(sn.tarih).slice(0, 3) : '') : '';
      if (z.toplam != null) alt2 += (alt2 ? ' · ' : '') + 'sürecin ' + (z.toplam + 1) + '. günü';
    }
    return '<div class="srrow' + (r.cls === 'p-red' ? ' uy2' : '') + '" data-act="donor" data-id="' + h(d.id) + '"><div class="t1"><span class="name">' + h(S(d.ad) || S(d.hk) || '(adsız)') + '</span><span class="pillx ' + r.cls + '">' + h(r.metin) + '</span></div>' +
      '<div class="t2 ellipsis">' + h(alt.join(' · ')) + '</div>' + srCubuk(r.sira, r.uygulanir, r.durdu, r.asama === 'bitti') + '<div class="t3">' + h(alt2) + '</div></div>';
  }
  function srEsSatir(r) {
    var g = today - r.talep;
    return '<div class="srrow" data-act="goto" data-h="/es/kayit/' + h(r.id) + '"><div class="t1"><span class="name">' + h(esV(r.ad) || esV(r.unit) || '(adsız)') + '</span>' + esDurumPill(r) + '</div>' +
      '<div class="t2 ellipsis">' + h([esV(r.unit), esV(r.tur), esV(r.yas), esV(r.oran).replace('\\', '/')].filter(Boolean).join(' · ')) + '</div>' + srCubuk(0, null, false, false) +
      '<div class="t3">' + h('Talep ' + DT.fmtShort(r.talep) + ' · ' + (g === 0 ? 'bugün' : g + ' gün önce') + ' · numune ' + (esV(r.nDurum) || '?').toLocaleLowerCase('tr') + (r.numune != null ? ' ' + DT.fmtShort(r.numune) : '') + ' · Donör Takip kaydı yok') + '</div></div>';
  }
  // donör sayfasında baştan sona adımlar
  var SR_IKON = { tamam: '✓', bugun: '●', suruyor: '●', ileri: '', bekliyor: '', gecikti: '!', eksik: '!', yok: '–', bilgi: 'i', durdu: '×', durma: '■' };
  function durmaRenk(k) { var r = '#A3262A'; DT.DURMA.forEach(function (z) { if (z[0] === k) r = z[2]; }); return r; }
  function srAdimlar(r) {
    var t = today, html = '';
    DT.SUREC.forEach(function (s, i) {
      var adim = r.adimlar.filter(function (a) { return a.a === s.k; });
      var c = !r.uygulanir[s.k] ? 'na' : r.asama === 'bitti' || i < r.sira ? 'ok' : i === r.sira ? (r.durdu ? 'dur' : 'now') : r.durdu ? 'ip' : '';
      var durum = c === 'na' ? 'yok' : c === 'ok' ? 'tamamlandı' : c === 'now' ? 'şu an' : c === 'dur' ? 'süreç durdu' : c === 'ip' ? 'yapılmadı' : 'sırada';
      html += '<div class="srasama ' + c + '"><span class="no">' + (c === 'ok' ? '✓' : i + 1) + '</span><b>' + h(s.ad) + '</b><span class="du">' + h(durum) + '</span></div>';
      html += adim.map(function (a) {
        var tarih = a.tarih != null ? DT.fmtShort(a.tarih) + (a.bit != null ? '–' + DT.fmtShort(a.bit) : '') : '—';
        var gun = a.tarih != null && (a.durum === 'ileri' || a.durum === 'bugun') ? (a.tarih === t ? 'bugün' : (a.tarih - t) + ' gün sonra') : '';
        var es = s.k === 'es' && r.es;
        return '<div class="sradim d-' + a.durum + '"' + (es ? ' data-act="goto" data-h="/es/kayit/' + h(r.es.id) + '"' : '') + '><span class="ik"' + (a.durum === 'durma' ? ' style="color:' + durmaRenk(a.dur) + '"' : '') + '>' + (SR_IKON[a.durum] || '') + '</span>' +
          '<span class="tr">' + h(tarih) + '</span><div class="ds"><div>' + h(a.ad) + (es ? ' ›' : '') + '</div>' +
          ((a.not || gun) ? '<div class="tiny muted">' + h([a.tarih != null ? gunAd(a.tarih) : '', a.tarih != null ? holMap[a.tarih] : '', a.not, gun].filter(Boolean).join(' · ')) + '</div>' : '') + '</div></div>';
      }).join('');
    });
    var z = r.sure, parca = [];
    DT.SURE_AD.forEach(function (q) { if (z[q[0]] != null) parca.push(q[1] + ': ' + z[q[0]] + ' gün'); });
    var top = r.durdu ? 'Süreç durdu' + (S(r.x.d.aciklama).trim() ? ': ' + S(r.x.d.aciklama).trim() : '') :
      z.toplam != null ? (z.suruyor ? 'Süreç ' + (z.toplam + 1) + '. gününde' : 'Süreç ' + z.toplam + ' günde tamamlandı') + ' (' + (r.es && r.es.talep != null ? 'eşleşme talebinden' : 'ilk tarihten') + ')' : '';
    if (top || parca.length) html += '<div class="srsure">' + (top ? '<b>' + h(top) + '</b>' : '') + (parca.length ? '<div>' + parca.map(h).join('<br>') + '</div>' : '') + '</div>';
    return html;
  }
  // eşleşme kaydı sayfasında: aynı bağışçının Donör Takip kayıtları
  function esDonorBag(r) {
    var k = ES.unitAnahtar(r.unit);
    if (!k) return '';
    var L = D.filter(function (x) { return ES.unitAnahtar(x.d.dno) === k; });
    var kart = '<button class="btn block" data-act="goto" data-h="' + (L.length ? '/kart/' + h(L[0].d.id) : '/kartno/' + h(k)) + '" style="margin:0 0 10px">' + I.users + 'Donör kartı</button>';
    if (!L.length) return kart + '<div class="note" style="margin:0 0 10px">Bu bağışçının Donör Takip kaydı yok (donör numarasının ilk 12 rakamı Unit No ile aynı olan kayıt).</div>';
    return kart + '<div class="sec-title">Donör Takip’teki kaydı</div><div class="card">' + L.map(function (x) {
      return '<div class="trow" data-act="donor" data-id="' + h(x.d.id) + '"><div class="h"><span class="name">' + h(x.d.ad || x.d.hk) + '</span><span class="pillx ' + durumCls(x.durum) + '">' + h(x.durum) + '</span></div>' +
        '<div class="small muted">' + h([x.d.hk, x.d.top != null ? 'toplama ' + DT.fmt(x.d.top) : x.d.sk != null ? 'sağlık kontrolü ' + DT.fmt(x.d.sk) : ''].filter(Boolean).join(' · ')) + ' · süreci aç ›</div></div>';
    }).join('') + '</div>';
  }
  // takvimde: görüşme, son izlem, ertesi gün sonuç paylaşımı ve evrak arşivi
  function izTakvimSatir(o) {
    var d = o.x.d;
    return '<div class="task"><div class="bar k-izl"></div><div class="b" data-act="donor" data-id="' + h(d.id) + '">' +
      '<div class="l1">' + h(o.ad + (o.pers ? ' · ' + o.pers : '')) + (o.yapildi ? ' <span class="pillx p-top">✓ yapıldı</span>' : '') + '</div>' +
      '<div class="l2">' + h((S(d.hk) ? d.hk + ' · ' : '') + S(d.ad)) + '</div><div class="l3">' + h(S(d.hastane) + (S(d.tel) ? (S(d.hastane) ? ' · ' : '') + d.tel : '')) + '</div></div></div>';
  }
  // ---- İptal · red · erteleme (DASHBOARD): süreci duran donörler, durma tarihine göre dönem ----
  /* ---- Aşamalar (DASHBOARD › Süreç): eşleşmeden evrak arşivine bütün aşamalar ----
   * Bugün her aşamada kaç donör var (şerit), aşamalar arası ortalama süreler ve Donör süreci raporunun bütün tabloları.
   * Hesap Raporlar’daki Donör süreci raporununkiyle aynıdır (RP 'surec'); süreler dönemde toplanan donörlerden. */
  var SA_ACIKLAMA = { es: 'Numunesi beklenen ya da sonucu girilmemiş eşleşmeler', sk: 'Sağlık kontrolü bekleyen donörler', hz: 'Aşı ya da hastane yatış aşaması', top: 'Toplama ve ürün taşıma',
    si: 'Son izlem görüşmesi bekleyenler', ar: 'Sonuç paylaşımı ve evrak arşivi' };
  var SA_RENK = { es: '#0E7C86', sk: '#2F6FB0', hz: '#D99A2B', top: '#15803d', si: '#9D174D', ar: '#0f766e' };   // rapordaki aşama renkleri
  // bugün her aşamadaki donör sayısı (TAKİP › Donör Süreci'ndeki kutularla aynı hesap)
  function saBugun() {
    var esY = esYuklu(), L = DT.surecListe(state, D, today, esDonor, '', { esYuklu: esY, tamamGun: null, durduGun: null });
    var say = { es: esY ? ES.surecAdaylari(esData, today, null, ES.bagliEsler(esData, D, today, esDizin())).length : 0 };
    L.forEach(function (r) { say[r.grup] = (say[r.grup] || 0) + 1; });
    return DT.SUREC.map(function (s2) { return { k: s2.k, ad: s2.ad, n: say[s2.k] || 0, renk: SA_RENK[s2.k] }; });
  }
  function saSerit(A, aciklama) {
    var top = A.reduce(function (x, a) { return x + (a.n || 0); }, 0);
    return asamaSeridi(A.map(function (a) { return { ad: a.ad, n: a.n == null ? '–' : a.n, renk: a.renk, pay: top ? (a.n || 0) / top : 0, satir: aciklama ? [h(SA_ACIKLAMA[a.k] || '')] : [] }; }), 'Bugün aşamalara göre');
  }
  function saDonem() {
    if (ui.saHz === 'ozel') {
      var a = ui.saBas != null ? ui.saBas : today, b = ui.saBit != null ? ui.saBit : a;
      return a <= b ? { from: a, to: b } : { from: b, to: a };
    }
    return RP.hazir(ui.saHz, today);
  }
  function saModel() {
    var r = saDonem();
    return RP.build({ state: state, D: D, pool: pool, hrows: hrows, yrows: yrows, today: today, es: esData }, { tur: 'surec', from: r.from, to: r.to, ayrinti: !!ui.rpAyr.surec, filtre: {} });
  }
  function scrAsamalar() {
    var r = saDonem(), m = null, err = null;
    try { m = saModel(); } catch (e) { console.error(e); err = e; }
    var html = '<div class="page flush">' + groupSeg('dashboard', '/dash/asamalar') +
      '<div class="card pad" style="margin-top:4px"><div class="chips">' + RP.HAZIR.map(function (z) {
        return '<button class="chip' + (ui.saHz === z[0] ? ' on' : '') + '" data-act="saHz" data-v="' + z[0] + '">' + h(z[1]) + '</button>';
      }).join('') + '</div>' +
      (ui.saHz === 'tumu' ? '<div class="small muted" style="margin-top:10px">Bütün kayıtlar.</div>' :
        '<div class="grid2" style="margin-top:10px"><div class="field" style="margin:0"><label>Başlangıç</label><input class="inp" type="date" data-ui="saBas" data-type="date" value="' + DT.iso(r.from) + '"></div>' +
        '<div class="field" style="margin:0"><label>Bitiş</label><input class="inp" type="date" data-ui="saBit" data-type="date" value="' + DT.iso(r.to) + '"></div></div>') +
      '<div class="rpdonem"><b>' + h(m ? m.period : RP.donemAd(r.from, r.to)) + '</b> · süreler toplama tarihine göre; bugünkü durum dönemden bağımsız</div></div>';
    if (err) html += '<div class="card pad"><b>İstatistik hazırlanamadı.</b><div class="small muted">' + h(err.message) + '</div></div>';
    if (m && m.asama) {
      var topA = m.asama.reduce(function (x, a) { return x + (a.n || 0); }, 0);
      html += '<div class="sec-title">Bugün aşamalara göre<span class="cnt">' + num(topA) + ' donör süreçte</span></div>' +
        saSerit(m.asama, true) +
        '<div class="btns" style="margin:10px 0"><button class="btn" data-act="goto" data-h="/takip/surec">' + I.track + 'Donörleri aşamasıyla gör</button></div>';
      var sr = (m.sureler || []).filter(function (q) { return q.n; }), g1 = function (v) { return RP.fmt(v, 'dec1'); };
      if (sr.length > 1) html += esKart('Aşamalar arası ortalama süre', dilimListe(sr.map(function (q) {
        return { ad: q.ad, v: [q.ort], sag: g1(q.ort) + ' gün', alt: num(q.n) + ' donör · ortanca ' + g1(q.med) + ' · en kısa ' + num(q.min) + ', en uzun ' + num(q.max) + ' gün' };
      }), [NAVY], ['Ortalama gün']), 'Dönemde toplanan ' + num(m.toplanan) + ' donör (süreci durmayan).');
      else if (sr.length) html += '<div class="summary">' + h(sr[0].ad) + ': ortalama <b>' + g1(sr[0].ort) + ' gün</b> (' + num(sr[0].n) + ' donör, ortanca ' + g1(sr[0].med) + '). Dönemde toplanan ' + num(m.toplanan) + ' donör.</div>';
    }
    html += '<div class="btns rpgo"><button class="btn pri" data-act="saRapor" data-v="pdf"' + (m ? '' : ' disabled') + '>' + I.doc + 'PDF oluştur</button>' +
      '<button class="btn xls" data-act="saRapor" data-v="xlsx"' + (m ? '' : ' disabled') + '>' + I.down + 'Excel oluştur</button></div>';
    // şeritte gösterilen aşama sayıları önizlemede grafik olarak yinelenmez (tablosu kalır)
    var sade = function (b) { return b && b.type === 'row' ? Object.assign({}, b, { items: b.items.filter(function (z) { return !(z && z.serit); }) }) : b; };
    if (m) html += (m.info.length > 1 ? '<div class="note" style="margin:-2px 6px 8px">' + m.info.slice(1).map(h).join('<br>') + '</div>' : '') + rpPreview({ blocks: m.blocks.map(sade) });
    return { title: 'Aşamalar', html: html + '</div>' };
  }
  function drDonem() {
    if (ui.drHz === 'ozel') {
      var a = ui.drBas != null ? ui.drBas : today, b = ui.drBit != null ? ui.drBit : a;
      return a <= b ? { from: a, to: b } : { from: b, to: a };
    }
    return RP.hazir(ui.drHz, today);
  }
  function drModel() {
    var r = drDonem();
    return RP.build({ state: state, D: D, pool: pool, hrows: hrows, yrows: yrows, today: today, es: esData }, { tur: 'durma', from: r.from, to: r.to, ayrinti: !!ui.rpAyr.durma, filtre: {} });
  }
  function scrDurma() {
    var r = drDonem(), m = null, err = null;
    try { m = drModel(); } catch (e) { console.error(e); err = e; }
    var html = '<div class="page flush">' + groupSeg('dashboard', '/dash/durma') +
      '<div class="card pad" style="margin-top:4px"><div class="chips">' + RP.HAZIR.map(function (z) {
        return '<button class="chip' + (ui.drHz === z[0] ? ' on' : '') + '" data-act="drHz" data-v="' + z[0] + '">' + h(z[1]) + '</button>';
      }).join('') + '</div>' +
      (ui.drHz === 'tumu' ? '<div class="small muted" style="margin-top:10px">Süreci duran bütün donörler.</div>' :
        '<div class="grid2" style="margin-top:10px"><div class="field" style="margin:0"><label>Başlangıç</label><input class="inp" type="date" data-ui="drBas" data-type="date" value="' + DT.iso(r.from) + '"></div>' +
        '<div class="field" style="margin:0"><label>Bitiş</label><input class="inp" type="date" data-ui="drBit" data-type="date" value="' + DT.iso(r.to) + '"></div></div>') +
      '<div class="rpdonem"><b>' + h(m ? m.period : RP.donemAd(r.from, r.to)) + '</b> · durma tarihine göre</div></div>' +
      '<div class="btns" style="margin:0 0 10px"><button class="btn" data-act="drSurec">' + I.track + 'Süreci duran donörler</button><button class="btn" data-act="durumNew">' + I.plus + 'Süreç durumu ekle</button></div>' +
      '<div class="small muted" style="margin:-4px 4px 10px">İptal, red, erteleme, vazgeçme ya da hasta ex açıklamaya yazılınca süreç durur. Durumu Süreç durumu ekle (ya da Mailden durum ekle) ile girerseniz sisteme giriş günü durma tarihi olarak kaydedilir.</div>';
    if (m && m.ayrinti) {
      html += '<label class="opt rpayr"><input type="checkbox" data-act-change="drAyr"' + (ui.rpAyr.durma ? ' checked' : '') + '><span>' + h(m.ayrinti.ad) + ' PDF’te de olsun<div class="s">' +
        num(m.ayrinti.n) + ' satır. Excel’de her zaman vardır.</div></span></label>';
    }
    html += '<div class="btns rpgo"><button class="btn pri" data-act="drRapor" data-v="pdf"' + (m ? '' : ' disabled') + '>' + I.doc + 'PDF oluştur</button>' +
      '<button class="btn xls" data-act="drRapor" data-v="xlsx"' + (m ? '' : ' disabled') + '>' + I.down + 'Excel oluştur</button></div>';
    if (err) html += '<div class="card pad"><b>İstatistik hazırlanamadı.</b><div class="small muted">' + h(err.message) + '</div></div>';
    if (m) html += (m.info.length > 1 ? '<div class="note" style="margin:-2px 6px 8px">' + m.info.slice(1).map(h).join('<br>') + '</div>' : '') + rpPreview(m);
    return { title: 'İptal · Red · Erteleme', html: html + '</div>' };
  }
  // ---- Son izlem istatistiği (DASHBOARD): son izlem tarihine göre dönem ----
  function siDonem() {
    if (ui.siHz === 'ozel') {
      var a = ui.siBas != null ? ui.siBas : today, b = ui.siBit != null ? ui.siBit : a;
      return a <= b ? { from: a, to: b } : { from: b, to: a };
    }
    return RP.hazir(ui.siHz, today);
  }
  function siModel() {
    var r = siDonem();
    return RP.build({ state: state, D: D, pool: pool, hrows: hrows, yrows: yrows, today: today }, { tur: 'sonizlem', from: r.from, to: r.to, ayrinti: !!ui.rpAyr.sonizlem, filtre: {} });
  }
  function scrSonIzlemIst() {
    var r = siDonem(), m = null, err = null, ay = DT.izlemAyar(state);
    try { m = siModel(); } catch (e) { console.error(e); err = e; }
    var html = '<div class="page flush">' + groupSeg('dashboard', '/dash/sonizlem') +
      '<div class="card pad" style="margin-top:4px"><div class="chips">' + RP.HAZIR.map(function (z) {
        return '<button class="chip' + (ui.siHz === z[0] ? ' on' : '') + '" data-act="siHz" data-v="' + z[0] + '">' + h(z[1]) + '</button>';
      }).join('') + '</div>' +
      (ui.siHz === 'tumu' ? '<div class="small muted" style="margin-top:10px">Görev tutulan bütün son izlemler.</div>' :
        '<div class="grid2" style="margin-top:10px"><div class="field" style="margin:0"><label>Başlangıç</label><input class="inp" type="date" data-ui="siBas" data-type="date" value="' + DT.iso(r.from) + '"></div>' +
        '<div class="field" style="margin:0"><label>Bitiş</label><input class="inp" type="date" data-ui="siBit" data-type="date" value="' + DT.iso(r.to) + '"></div></div>') +
      '<div class="rpdonem"><b>' + h(m ? m.period : RP.donemAd(r.from, r.to)) + '</b> · son izlem tarihine göre</div></div>' +
      '<button class="btn block" data-act="goto" data-h="/takip/sonizlem" style="margin:0 0 10px">' + I.edit + 'Görevleri işaretle (Son İzlem Takip)</button>' +
      '<div class="small muted" style="margin:-4px 4px 10px">Görüşme son izlemden ' + ay.once + ' gün önce; görevler ' + h(DT.fmt(ay.bas)) + ' ve sonrasındaki son izlemler için tutulur.</div>';
    if (m && m.ayrinti) {
      html += '<label class="opt rpayr"><input type="checkbox" data-act-change="siAyr"' + (ui.rpAyr.sonizlem ? ' checked' : '') + '><span>' + h(m.ayrinti.ad) + ' PDF’te de olsun<div class="s">' +
        num(m.ayrinti.n) + ' satır. Excel’de her zaman vardır.</div></span></label>';
    }
    html += '<div class="btns rpgo"><button class="btn pri" data-act="siRapor" data-v="pdf"' + (m ? '' : ' disabled') + '>' + I.doc + 'PDF oluştur</button>' +
      '<button class="btn xls" data-act="siRapor" data-v="xlsx"' + (m ? '' : ' disabled') + '>' + I.down + 'Excel oluştur</button></div>';
    if (err) html += '<div class="card pad"><b>İstatistik hazırlanamadı.</b><div class="small muted">' + h(err.message) + '</div></div>';
    if (m) html += (m.info.length > 1 ? '<div class="note" style="margin:-2px 6px 8px">' + m.info.slice(1).map(h).join('<br>') + '</div>' : '') + rpPreview(m);
    return { title: 'Son İzlem', html: html + '</div>' };
  }
  // ---- DLİ ödemeleri (DASHBOARD): DLİ bağışçılarına harcama ve yemek kartı ödemeleri, ödeme tarihine göre dönem ----
  function dlDonem() {
    if (ui.dlHz === 'ozel') {
      var a = ui.dlBas != null ? ui.dlBas : today, b = ui.dlBit != null ? ui.dlBit : a;
      return a <= b ? { from: a, to: b } : { from: b, to: a };
    }
    return RP.hazir(ui.dlHz, today);
  }
  function dlModel() {
    var r = dlDonem();
    return RP.build({ state: state, D: D, pool: pool, hrows: hrows, yrows: yrows, today: today }, { tur: 'dli', from: r.from, to: r.to, ayrinti: !!ui.rpAyr.dli, filtre: {} });
  }
  // Dashboard ve Harcama Dashboard’daki DLİ kartları için kısa özet (yıl boşsa bütün yıllar)
  function dliOdemeOzet(Y) {
    var t = 0, hepsi = 0, ids = {}, f = function (q) {
      if (q.r.tarih == null || (Y && DT.year(q.r.tarih) !== Y)) return;
      hepsi += q.tutar;
      if (q.x && q.x.dli) { t += q.tutar; ids[q.x.d.id] = 1; }
    };
    hrows.forEach(f); yrows.forEach(f);
    var n = Object.keys(ids).length;
    return { t: t, n: n, ort: n ? t / n : null, pay: hepsi ? t / hepsi : null };
  }
  function dliKart(Y) {
    var o = dliOdemeOzet(Y);
    return tbl(['Ödeme' + (Y ? ' · ' + Y : ' · tüm yıllar'), ''], [['DLİ bağışçılarına ödeme', tl(o.t)], ['Ödeme yapılan DLİ bağışçısı', o.n], ['Bağışçı başına', o.ort == null ? '–' : tl(o.ort)],
      ['Bütün bağışçı ödemeleri içinde', pct(o.pay)]]) +
      '<button class="btn block" data-act="goto" data-h="/dash/dli" style="margin-top:10px">' + I.tl + 'DLİ ödeme istatistiği</button>';
  }
  function scrDliOdeme() {
    var r = dlDonem(), m = null, err = null;
    try { m = dlModel(); } catch (e) { console.error(e); err = e; }
    var dn = D.filter(function (x) { return x.dli; }).length;
    var html = '<div class="page flush">' + groupSeg('dashboard', '/dash/dli') +
      '<div class="card pad" style="margin-top:4px"><div class="chips">' + RP.HAZIR.map(function (z) {
        return '<button class="chip' + (ui.dlHz === z[0] ? ' on' : '') + '" data-act="dlHz" data-v="' + z[0] + '">' + h(z[1]) + '</button>';
      }).join('') + '</div>' +
      (ui.dlHz === 'tumu' ? '<div class="small muted" style="margin-top:10px">Bütün ödemeler.</div>' :
        '<div class="grid2" style="margin-top:10px"><div class="field" style="margin:0"><label>Başlangıç</label><input class="inp" type="date" data-ui="dlBas" data-type="date" value="' + DT.iso(r.from) + '"></div>' +
        '<div class="field" style="margin:0"><label>Bitiş</label><input class="inp" type="date" data-ui="dlBit" data-type="date" value="' + DT.iso(r.to) + '"></div></div>') +
      '<div class="rpdonem"><b>' + h(m ? m.period : RP.donemAd(r.from, r.to)) + '</b> · ödeme tarihine göre</div></div>' +
      '<div class="small muted" style="margin:0 4px 10px">' + dn + ' DLİ kaydı (AÇIKLAMA’da DLİ yazan). Ödemeler MALİ İŞLER’deki harcama satırları ve yemek kartı yüklemeleridir.' +
      (hrows.length || yrows.length ? '' : ' <b>Henüz harcama ya da yemek kartı kaydı yok.</b>') + '</div>';
    if (m && m.ayrinti && m.ayrinti.n) {
      html += '<label class="opt rpayr"><input type="checkbox" data-act-change="dlAyr"' + (ui.rpAyr.dli ? ' checked' : '') + '><span>' + h(m.ayrinti.ad) + ' PDF’te de olsun<div class="s">' +
        num(m.ayrinti.n) + ' satır. Excel’de her zaman vardır.</div></span></label>';
    }
    html += '<div class="btns rpgo"><button class="btn pri" data-act="dlRapor" data-v="pdf"' + (m ? '' : ' disabled') + '>' + I.doc + 'PDF oluştur</button>' +
      '<button class="btn xls" data-act="dlRapor" data-v="xlsx"' + (m ? '' : ' disabled') + '>' + I.down + 'Excel oluştur</button></div>';
    if (err) html += '<div class="card pad"><b>İstatistik hazırlanamadı.</b><div class="small muted">' + h(err.message) + '</div></div>';
    if (m) html += (m.info.length > 1 ? '<div class="note" style="margin:-2px 6px 8px">' + m.info.slice(1).map(h).join('<br>') + '</div>' : '') + rpPreview(m);
    return { title: 'DLİ Ödemeleri', html: html + '</div>' };
  }
  function yearsInData() {
    var ys = {};
    state.donors.forEach(function (d) { if (d.top != null) ys[DT.year(d.top)] = 1; if (d.sk != null) ys[DT.year(d.sk)] = 1; });
    ys[DT.year(today)] = 1;
    return Object.keys(ys).map(Number).sort(function (a, b) { return b - a; });
  }

  /* ---------------- Dashboard ---------------- */
  function tbl(head, rows, totRow) {
    return '<div class="tscroll"><table class="t"><tr>' + head.map(function (x) { return '<th>' + h(x) + '</th>'; }).join('') + '</tr>' +
      rows.map(function (r) { return '<tr>' + r.map(function (v, i) { return '<td>' + (i === 0 ? h(v) : h(num(v))) + '</td>'; }).join('') + '</tr>'; }).join('') +
      (totRow ? '<tr class="tot">' + totRow.map(function (v, i) { return '<td>' + (i === 0 ? h(v) : h(num(v))) + '</td>'; }).join('') + '</tr>' : '') + '</table></div>';
  }
  // Sütun grafiği. opt: { fmt: eksen yazısı, tip: ipucu değeri, full: etiketler kısaltılmasın, stack: yığılmış, W: genişlik (px) }
  // Önce 340 birim genişlikte çizilir; sayfa yerleşince grafikOlcekle() kartın gerçek genişliğiyle yeniden çizer,
  // böylece yazılar telefonda da bilgisayarda da aynı boyda kalır, sütunlar 24 px'ten kalın olmaz.
  var GRF = {}, grfNo = 0;
  var olcTuval = null;
  function yaziGen(s, fs) {
    // gövde yazısıyla aynı yazı tipiyle ölç (font-size-adjust .515 → DT Arayuz yaklaşık %6 büyük çizilir)
    try {
      if (!olcTuval) olcTuval = document.createElement('canvas').getContext('2d');
      olcTuval.font = (fs * 1.06).toFixed(2) + 'px "DT Arayuz", system-ui, sans-serif';
      return olcTuval.measureText(s).width;
    } catch (e) { /* tahmine dön */ }
    var w = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s.charAt(i);
      w += /[A-ZÇĞİÖŞÜ]/.test(c) ? 0.58 : /[0-9]/.test(c) ? 0.5 : /[mwMW]/.test(c) ? 0.76 : /[ .,:;·'’|iıl]/.test(c) ? 0.27 : 0.49;
    }
    return w * fs * 1.06;
  }
  function yaziKisalt(t, w, fs) {
    if (yaziGen(t, fs) <= w) return t;
    while (t.length > 1 && yaziGen(t + '…', fs) > w) t = t.slice(0, -1);
    return t.replace(/[\s.]+$/, '') + '…';
  }
  // eksen için yuvarlak adım: 0, 10, 20, 30 gibi; 3–5 aralık tercih edilir
  function guzelOlcek(max, tam) {
    if (!(max > 0)) max = 1;
    var e = Math.floor(Math.log(max) / Math.LN10), best = null;
    [e - 1, e, e + 1].forEach(function (p) {
      [1, 2, 2.5, 5].forEach(function (m) {
        var adim = m * Math.pow(10, p);
        if (tam && (adim < 1 || Math.round(adim) !== adim)) return;
        var k = Math.max(1, Math.ceil(max / adim - 1e-9)), ust = k * adim;
        var skor = (k >= 3 && k <= 5 ? 0 : k >= 2 && k <= 6 ? 0.08 : 1000 + Math.abs(k - 4)) + ust / max + k * 0.001;
        if (!best || skor < best.skor) best = { adim: adim, ust: ust, k: k, skor: skor };
      });
    });
    return best;
  }
  function grfKaydet(ciz, A) {
    var id = 'g' + (++grfNo);
    GRF[id] = { ciz: ciz, A: A };
    delete GRF['g' + (grfNo - 300)];
    return id;
  }
  function grfIzgara(tik, tikYazi, pad, sag, yY, FS) {
    return tik.map(function (v, j) {
      var y = Math.round(yY(v)) + 0.5;
      return '<line x1="' + pad + '" x2="' + sag + '" y1="' + y + '" y2="' + y + '" stroke="' + (j ? '#E6E9ED' : '#C3CAD2') + '"/>' +
        '<text x="' + (pad - 8) + '" y="' + (y + FS * 0.36).toFixed(1) + '" font-size="' + FS + '" text-anchor="end" fill="#66727F">' + h(tikYazi[j]) + '</text>';
    }).join('');
  }
  function sutunYol(x, y, w, hh, r) {
    var f = function (v) { return Math.round(v * 10) / 10; };
    r = Math.max(0, Math.min(r, w / 2, hh));
    if (!r) return 'M' + f(x) + ' ' + f(y + hh) + 'V' + f(y) + 'H' + f(x + w) + 'V' + f(y + hh) + 'Z';
    return 'M' + f(x) + ' ' + f(y + hh) + 'V' + f(y + r) + 'A' + f(r) + ' ' + f(r) + ' 0 0 1 ' + f(x + r) + ' ' + f(y) + 'H' + f(x + w - r) +
      'A' + f(r) + ' ' + f(r) + ' 0 0 1 ' + f(x + w) + ' ' + f(y + r) + 'V' + f(y + hh) + 'Z';
  }
  function barChart(labels, series, colors, names, opt) {
    opt = opt || {};
    // tek dönem, birden çok seri (ör. yalnız bir yılın harcama kategorileri): kategoriler eksene, her çubuk kendi renginde
    if (!opt.stack && !opt.cr && labels.length === 1 && series.length > 1)
      return barChart(names, [series.map(function (s) { return s[0] || 0; })], [colors[0]], [S(labels[0])], Object.assign({}, opt, { cr: colors.slice(0, series.length), full: true }));
    var id = grfKaydet(function (W2) { return barChart(labels, series, colors, names, Object.assign({}, opt, { W: W2 })); }, [labels, series, colors, names, opt]);
    var n = Math.max(1, labels.length), k = Math.max(1, series.length), stack = !!opt.stack;
    var tam = opt.tam != null ? !!opt.tam : !opt.fmt, fmt = opt.fmt || function (v) { return v.toLocaleString('tr-TR'); };
    var W = Math.round(Math.max(260, Math.min(1400, opt.W || 340)));
    if (opt.cr) return yatayGrafik(id, W, labels, series[0], opt.cr, opt.tip || fmt, S(names[0] || ''));
    var FS = W < 420 ? 11 : 12, FL = W < 420 ? 12 : 13, PH = W < 420 ? 150 : W < 700 ? 180 : 220, UST = 9;
    var max = 0;
    labels.forEach(function (l, i) {
      if (stack) { var tt = 0; series.forEach(function (s) { tt += s[i] > 0 ? s[i] : 0; }); if (tt > max) max = tt; }
      else series.forEach(function (s) { if (s[i] > max) max = s[i]; });
    });
    var O = guzelOlcek(max, tam), tik = [], tikYazi;
    var tikla = function () { tik = []; for (var j = 0; j <= O.k; j++) tik.push(j * O.adim); tikYazi = tik.map(function (v) { return String(fmt(v)); }); };
    tikla();
    // biçim kesirli adımı yuvarlıyorsa (ör. boş grafikte 0 ₺ · 0 ₺ · 1 ₺ · 1 ₺) eksen tam sayılı ölçeğe döner
    if (tikYazi.some(function (t, q) { return q && t === tikYazi[q - 1]; })) { O = guzelOlcek(max, true); tikla(); }
    var pad = Math.ceil(Math.max(12, Math.max.apply(null, tikYazi.map(function (t) { return yaziGen(t, FS); }))) + 9);
    var sag = W - 2, gw = (sag - pad) / n, y0 = UST + PH;
    var yY = function (v) { return y0 - v / O.ust * PH; };
    // x etiketleri: komşusu kısaysa onun boşluğunu da kullanır; sığmayan ad bir punto küçültülür, yine sığmazsa
    // iki satıra bölünür, o da olmazsa kısaltılır; sayılar (yıllar) sığmazsa seyreltilir
    var satir = 1, sey = 1, FX = FS;
    var xs = labels.map(function (l) { l = S(l); return opt.full ? l : l.slice(0, 3); });
    var sayiMi = function (l) { return /^[\d\s.\/–-]+$/.test(l); };
    var izinler = function (fx) {
      var w = xs.map(function (l) { return yaziGen(l, fx); });
      return w.map(function (wi, q) {
        var kom = Math.max(q > 0 ? w[q - 1] : 0, q < w.length - 1 ? w[q + 1] : 0), iz = Math.max(gw - 4, 2 * gw - 12 - kom);
        return [wi, q === w.length - 1 ? Math.min(iz, gw + 2) : iz];
      });
    };
    var sigmaz = function (Z) { return Z.some(function (a, q) { return !sayiMi(xs[q]) && a[0] > a[1]; }); };
    var IZ = izinler(FS);
    if (opt.full && sigmaz(IZ)) { var IZ2 = izinler(FS - 1); if (!sigmaz(IZ2)) { FX = FS - 1; IZ = IZ2; } }
    var xet = xs.map(function (l, q) {
      var yer = IZ[q][1];
      if (IZ[q][0] <= yer) return [l];
      if (sayiMi(l)) { sey = Math.max(sey, Math.ceil((IZ[q][0] + 8) / gw)); return [l]; }
      var p = l.split(' '), en = null;
      for (var z = 1; z < p.length; z++) {
        var a = p.slice(0, z).join(' '), b = p.slice(z).join(' '), m = Math.max(yaziGen(a, FX), yaziGen(b, FX));
        if (!en || m < en[2]) en = [a, b, m];
      }
      if (en) { satir = 2; return [yaziKisalt(en[0], yer, FX), yaziKisalt(en[1], yer, FX)]; }
      return [yaziKisalt(l, yer, FX)];
    });
    var xAlt = y0 + 7 + satir * (FX + 3);
    // açıklama: iki ve daha çok seri olduğunda, satıra sığdığı kadar yan yana
    var leg = [], lx = pad, ly = 0;
    if (names.length > 1) names.forEach(function (nm) {
      var w = 15 + yaziGen(S(nm), FL) + 16;
      if (lx + w > sag && lx > pad) { lx = pad; ly++; }
      leg.push([lx, ly]); lx += w;
    });
    var HT = Math.ceil(leg.length ? xAlt + 10 + (ly + 1) * (FL + 9) : xAlt + 2);
    var svg = '<svg class="chart" data-grf="' + id + '" data-w="' + W + '" viewBox="0 0 ' + W + ' ' + HT + '" role="img" aria-label="' + h(names.join(', ')) + '">';
    // dokunma / fare alanı: sütunun tamamı (çubuktan geniş)
    for (var i = 0; i < labels.length; i++) svg += '<rect class="hc" data-i="' + i + '" x="' + (pad + i * gw).toFixed(1) + '" y="' + (UST - 5) + '" width="' + gw.toFixed(1) + '" height="' + (xAlt - UST + 5).toFixed(1) + '"/>';
    svg += grfIzgara(tik, tikYazi, pad, sag, yY, FS) + '<g pointer-events="none">';
    labels.forEach(function (l, i) {
      if (stack) {
        var bw = Math.min(24, Math.max(2, gw * 0.6)), x = pad + i * gw + (gw - bw) / 2, alt = y0;
        var dilim = []; series.forEach(function (s, kk) { if (s[i] > 0) dilim.push([s[i], kk]); });
        dilim.forEach(function (d, z) {
          // dilimler arasında 2 px boşluk; yalnızca en üstteki dilimin ucu yuvarlak
          var bh = d[0] / O.ust * PH, ustte = z === dilim.length - 1, ch = ustte ? Math.max(2, bh) : Math.max(1, bh - 2);
          svg += '<path d="' + sutunYol(x, alt - ch, bw, ch, ustte ? 4 : 0) + '" fill="' + (colors[d[1]] || '#8A8F98') + '"/>';
          alt -= bh;
        });
      } else {
        var bw2 = Math.min(24, Math.max(2, (gw * 0.72 - (k - 1) * 2) / k)), ara = 2;
        if (k * bw2 + (k - 1) * ara > gw - 2) { ara = k > 1 ? 1 : 0; bw2 = Math.max(1, (gw - 2 - (k - 1) * ara) / k); }
        var x0 = pad + i * gw + (gw - (k * bw2 + (k - 1) * ara)) / 2;
        series.forEach(function (s, kk) {
          var v = s[i] || 0;
          if (!(v > 0)) return;
          var bh = Math.max(2, v / O.ust * PH);
          svg += '<path d="' + sutunYol(x0 + kk * (bw2 + ara), y0 - bh, bw2, bh, 4) + '" fill="' + ((opt.cr ? opt.cr[i] : colors[kk]) || '#8A8F98') + '"/>';
        });
      }
      if ((labels.length - 1 - i) % sey) return;
      var cx = (pad + i * gw + gw / 2).toFixed(1);
      svg += '<text x="' + cx + '" y="' + (y0 + 6 + FX) + '" font-size="' + FX + '" text-anchor="middle" fill="#47535F">' +
        xet[i].map(function (t, q) { return '<tspan x="' + cx + '"' + (q ? ' dy="' + (FX + 3) + '"' : '') + '>' + h(t) + '</tspan>'; }).join('') + '</text>';
    });
    svg += '</g>';
    leg.forEach(function (p, kk) {
      var y = xAlt + 10 + p[1] * (FL + 9);
      svg += '<rect x="' + p[0] + '" y="' + (y + 1) + '" width="10" height="10" rx="2.5" fill="' + (colors[kk] || '#8A8F98') + '"/>' +
        '<text x="' + (p[0] + 15) + '" y="' + (y + 10) + '" font-size="' + FL + '" fill="#47535F">' + h(names[kk]) + '</text>';
    });
    return svg + '</svg>';
  }
  // Tek dönemin kategorileri: yatay çubuklar, ad solda, değer çubuğun ucunda (ızgara gerekmez)
  function yatayGrafik(id, W, labels, vals, renk, tip, donem) {
    var FS = W < 420 ? 12 : 13, RH = W < 420 ? 30 : 32, KAL = 14;
    var etW = Math.ceil(Math.min(W * 0.38, Math.max.apply(null, labels.map(function (l) { return yaziGen(S(l), FS); })) + 2));
    var dYazi = vals.map(function (v) { return String(tip(v || 0)); });
    var dW = Math.ceil(Math.max.apply(null, dYazi.map(function (t) { return yaziGen(t, FS); })) + 10);
    var x0 = etW + 12, x1 = W - dW - 2, mx = Math.max.apply(null, vals.map(function (v) { return v > 0 ? v : 0; }).concat([0])) || 1;
    var HT = labels.length * RH + 4, f = function (v) { return Math.round(v * 10) / 10; };
    var svg = '<svg class="chart yatay" data-grf="' + id + '" data-w="' + W + '" viewBox="0 0 ' + W + ' ' + HT + '" role="img" aria-label="' + h(donem) + '">' +
      '<line x1="' + (x0 - 0.5) + '" x2="' + (x0 - 0.5) + '" y1="2" y2="' + (HT - 2) + '" stroke="#C3CAD2"/>';
    labels.forEach(function (l, i) {
      var cy = 2 + i * RH + RH / 2, v = vals[i] || 0, bw = v > 0 ? Math.max(2, v / mx * (x1 - x0)) : 0, r = Math.min(4, bw / 2), y = cy - KAL / 2;
      svg += '<text x="' + etW + '" y="' + f(cy + FS * 0.36) + '" font-size="' + FS + '" text-anchor="end" fill="#47535F">' + h(yaziKisalt(S(l), etW, FS)) + '</text>';
      if (bw) svg += '<path d="M' + f(x0) + ' ' + f(y) + 'H' + f(x0 + bw - r) + 'A' + f(r) + ' ' + f(r) + ' 0 0 1 ' + f(x0 + bw) + ' ' + f(y + r) + 'V' + f(y + KAL - r) +
        'A' + f(r) + ' ' + f(r) + ' 0 0 1 ' + f(x0 + bw - r) + ' ' + f(y + KAL) + 'H' + f(x0) + 'Z" fill="' + (renk[i] || '#8A8F98') + '"/>';
      svg += '<text x="' + f(x0 + bw + 6) + '" y="' + f(cy + FS * 0.36) + '" font-size="' + FS + '" font-weight="600" fill="#16202B">' + h(dYazi[i]) + '</text>';
    });
    return svg + '</svg>';
  }
  // Sayfa yerleşince grafikleri kartın gerçek genişliğiyle yeniden çizer (değişen olduysa true)
  function grafikOlcekle() {
    var is = [];
    document.querySelectorAll('svg.chart[data-grf]').forEach(function (s) {
      var w = Math.floor(s.getBoundingClientRect().width);
      if (w > 0 && Math.abs(w - (+s.getAttribute('data-w') || 0)) > 3) is.push([s, w]);
    });
    is.forEach(function (a) {
      var id = a[0].getAttribute('data-grf'), E = GRF[id];
      if (!E) return;
      a[0].outerHTML = E.ciz(a[1]);
      delete GRF[id];
    });
    return is.length > 0;
  }
  // grafik ipucu: fareyle sütunun üzerine gelince ya da dokununca değerleri gösterir
  var ipucu = null, ipucuHc = null;
  function ipucuGizle() {
    if (ipucu) { ipucu.remove(); ipucu = null; }
    if (ipucuHc) { ipucuHc.classList.remove('on'); ipucuHc = null; }
  }
  function ipucuGoster(hc) {
    var svg = hc.ownerSVGElement, E = svg && GRF[svg.getAttribute('data-grf')], A = E && E.A, i = +hc.getAttribute('data-i');
    if (!A || (ipucuHc === hc && ipucu)) return;
    ipucuGizle();
    var o = A[4], tip = o.tip || o.fmt || num, top = 0;
    var satirlar = A[1].map(function (s, kk) {
      var v = s[i]; top += v > 0 ? v : 0;
      return '<div class="gs"><i style="background:' + ((o.cr ? o.cr[i] : A[2][kk]) || '#8A8F98') + '"></i>' + h(A[3][kk] || '') + '<span>' + h(v == null ? '–' : tip(v)) + '</span></div>';
    }).join('');
    if (o.stack && A[1].length > 1) satirlar += '<div class="gs gt">Toplam<span>' + h(tip(top)) + '</span></div>';
    ipucu = document.createElement('div'); ipucu.className = 'gipucu'; ipucu.setAttribute('role', 'tooltip');
    ipucu.innerHTML = '<b>' + h(S(A[0][i])) + '</b>' + satirlar;
    document.body.appendChild(ipucu);
    hc.classList.add('on'); ipucuHc = hc;
    var r = hc.getBoundingClientRect(), w = ipucu.offsetWidth, hh = ipucu.offsetHeight;
    var x = r.right + 8;
    if (x + w > innerWidth - 8) x = r.left - w - 8;
    if (x < 8) x = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2));
    var y = Math.max(8, Math.min(innerHeight - hh - 8, r.top + 6));
    ipucu.style.left = Math.round(x) + 'px'; ipucu.style.top = Math.round(y) + 'px';
  }
  function scrDash() {
    if (ui.dashYil == null) ui.dashYil = DT.year(today);
    var Y = ui.dashYil ? +ui.dashYil : '', R = DT.dashboard(state, D, pool, { today: today, year: Y, esik: state.settings.esik, month: ui.dashAy ? +ui.dashAy : null });
    var years = yearsInData();
    var card = function (title, inner, note) { return '<div class="card pad"><h2>' + h(title) + '</h2>' + inner + (note ? '<div class="note">' + h(note) + '</div>' : '') + '</div>'; };
    var kpi = function (n, l) { return '<div class="kpi"><div class="n">' + h(n) + '</div><div class="l">' + h(l) + '</div></div>'; };
    var html = '<div class="page flush">' + groupSeg('dashboard', '/dashboard') + '<div class="toolbar"><select class="inp" data-ui="dashYil"><option value="">Tüm yıllar</option>' + years.map(function (y) { return '<option' + (String(y) === String(ui.dashYil) ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select></div>' +
      '<div class="summary">Dönem: ' + (Y || 'tüm yıllar') + ' · Toplama sayılarına süreci durmuş (iptal, erteleme, red, vazgeç, hasta ex) kayıtlar dahil değildir.</div>' +
      '<div class="kpis">' + kpi(num(R.kayitli), 'Kayıtlı donör') + kpi(num(R.skYap), 'Sağlık kontrolü yapılan') + kpi(num(R.topGer), 'Toplama gerçekleşen') +
      kpi(num(R.topPlan), 'Planlanan toplama') + kpi(num(R.durdu), 'Süreç durdu') + kpi(pct(R.oran), 'Gerçekleşme oranı') + '</div>';
    html += card('Şehir içi / şehir dışı', tbl(['', 'Sağlık kontrolü', 'Toplama'], [[DT.ilAd() + ' içi', R.skAnk, R.topAnk], [DT.ilAd() + ' dışı', R.skDis, R.topDis]]), 'İKAMETİ’nde “' + DT.ilAd() + '” geçen donör şehir içi sayılır.');
    html += card('Toplama gerçekleşme', tbl(['Durum', 'Donör'], [['Gerçekleşen', R.topGer], ['Planlanan', R.topPlan], ['İptal · hasta ex', R.iptal], ['Erteleme', R.ertele], ['Red', R.red], ['Vazgeçme', R.vazgec], ['Gerçekleşme oranı', pct(R.oran)]]), 'Bir açıklamada birden fazla kelime varsa her biri ayrı sayılır.');
    html += card('Aylık toplama · ' + R.gy, barChart(DT.AYLAR, [R.aylik.map(function (m) { return m.ger; }), R.aylik.map(function (m) { return m.plan; })], ['#15803d', '#86c79c'], ['Gerçekleşen', 'Planlanan']) +
      tbl(['Ay', 'Gerçekleşen', 'Planlanan'], R.aylik.map(function (m) { return [m.ad, m.ger, m.plan]; })));
    var il = R.iller.slice(0, 15);
    html += card('Sağlık kontrolü · il bazlı', il.length ? tbl(['İl', 'Yapılan', 'Planlanan', 'Toplam'], il.map(function (r) { return [r.il, r.yap, r.plan, r.yap + r.plan]; })) : emptyBox('Sağlık kontrolü kaydı yok.'), R.iller.length > 15 ? '+' + (R.iller.length - 15) + ' il daha' : '');
    html += card('Hastane bazlı', tbl(['Hastane', 'Sağlık k. yapılan', 'Toplama gerç.'], R.hastane.map(function (r) { return [r.ad, r.sk, r.top]; })));
    html += card('Yöntem · ulaşım · konaklama', tbl(['Yöntem', 'Donör'], R.yontem.map(function (r) { return [r.ad, r.n]; })) + '<div class="hr"></div>' +
      tbl(['Ulaşım türü', 'Donör'], R.ulasim.map(function (r) { return [r.ad, r.n]; })) + '<div class="hr"></div>' + tbl(['Konaklama', 'Donör'], R.konaklama.map(function (r) { return [r.ad, r.n]; })),
      'Donörün toplama yılına (yoksa sağlık kontrolü yılına) göre sayılır.');
    var nk = R.nakil;
    html += card('Nakil merkezi · yurt içi / yurt dışı', tbl(['', 'Gerçekleşen', 'Planlanan'], [['Yurt içi', nk.yiGer, nk.yiPlan], ['Yurt dışı', nk.ydGer, nk.ydPlan], ['Girilmemiş', nk.yokGer, nk.yokPlan],
      ['Yurt dışı oranı', pct(nk.ydGer + nk.yiGer + nk.yokGer ? nk.ydGer / (nk.ydGer + nk.yiGer + nk.yokGer) : null), pct(nk.ydPlan + nk.yiPlan + nk.yokPlan ? nk.ydPlan / (nk.ydPlan + nk.yiPlan + nk.yokPlan) : null)]]) +
      (R.ulkeler.length ? '<div class="hr"></div>' + tbl(['Ülke', 'Toplama'], R.ulkeler.map(function (u) { return [u.ad, u.n]; })) : ''), 'Ülke, NAKİL MERKEZİ’ndeki parantezden okunur: YURT DIŞI (ALMANYA - ZKRD).');
    var kt = R.kargo.reduce(function (a, k) { return [a[0] + k.tk, a[1] + k.ase]; }, [0, 0]);
    html += card('Kargo · ' + R.gy, tbl(['Ay', 'Turkish', 'ASE', 'Toplam'], R.kargo.map(function (k) { return [k.ad, k.tk, k.ase, k.tk + k.ase]; }), ['Toplam', kt[0], kt[1], kt[0] + kt[1]]),
      'Yurt dışı nakil merkezli donörün hafta içi sağlık kontrolü günü (gün başına bir kargo): Pzt, Çar, Cuma Turkish · Salı, Perş. ASE.');
    html += card('Süreç süresi · sağlık kontrolünden toplamaya', tbl(['Hastane', 'Toplama', 'Ort. gün', 'En kısa', 'En uzun'], R.sureHastane.map(function (s) { return [s.ad, s.n, s.ort, s.min, s.max]; }), ['Tümü', R.sureTum.n, R.sureTum.ort, R.sureTum.min, R.sureTum.max]) +
      '<div class="row" style="margin-top:10px"><span class="small grow">Uzun süreç eşiği (gün)</span><input class="inp" type="number" aria-label="Uzun süreç eşiği (gün)" min="1" style="width:90px" value="' + h(R.esik) + '" data-act-change="esik"></div>' +
      '<div class="small" style="margin-top:6px"><b>' + R.esikAsan + '</b> süreç bu eşiği aştı.</div><div class="hr"></div>' +
      tbl(['Ay (' + R.gy + ')', 'Ort. gün', 'Toplama'], R.sureAylik.map(function (s) { return [s.ad, s.ort == null ? '' : s.ort, s.n]; })));
    var nt = R.nedenler.reduce(function (a, n) { return a + n.n; }, 0);
    html += card('Süreç durma nedenleri', tbl(['Neden', 'Donör', 'Pay'], R.nedenler.map(function (n) { return [n.ad, n.n, pct(nt ? n.n / nt : null)]; }), ['Toplam', nt, '']) + '<div class="hr"></div>' +
      tbl(['Ay (' + R.gy + ')', 'Durdu', 'Gerçekleşen', 'Durma oranı'], R.durmaAylik.map(function (m) { return [m.ad, m.durdu, m.ger, pct(m.oran)]; })),
      'Hasta: “hasta kaynaklı”, “hastası”, hasta ex · Nakil merkezi: “merkez” · Bağışçı sağlık: “red”, “muayene” · Vazgeçme: “bağışçı”, “vazgeç”.');
    html += '<button class="btn block" data-act="goto" data-h="/dash/durma" style="margin:0 0 10px">' + I.chart + 'İptal · red · erteleme istatistiği</button>';
    var yk = R.yilKars;
    html += card('Yıl karşılaştırması · gerçekleşen toplama', barChart(DT.AYLAR, [yk.map(function (m) { return m.once; }), yk.map(function (m) { return m.bu || 0; })], ['#A9B7C6', '#15803d'], [String(R.gy - 1), String(R.gy)]) +
      tbl(['Ay', String(R.gy - 1), String(R.gy), 'Fark'], yk.map(function (m) { return [m.ad, m.once, m.bu == null ? '' : m.bu, m.bu == null ? '' : m.bu - m.once]; })),
      'Yılbaşından ' + DT.parts(today).d + ' ' + DT.AYLAR[DT.parts(today).m - 1] + '’e: ' + (R.gy - 1) + ' → ' + R.ytd.once + ' · ' + R.gy + ' → ' + R.ytd.bu);
    html += card('Önümüzdeki 4 hafta · iş yükü', tbl(['Hafta', 'Sağlık k.', 'Aşı baş.', 'Toplama', 'Taşıma', 'Yatış', 'Toplam'], R.dortHafta.map(function (w, i) { return [DT.fmtShort(w.bas) + (i === 0 ? ' •' : ''), w.sk, w.asi, w.top, w.tas, w.yat, w.toplam]; })),
      '• bu hafta. Hafta başlangıcı (pazartesi) yazılıdır. Süreci durmuş donörler sayılmaz. Aşı başlangıcı = aşının 1. günü. Yurt dışı ürünleri sayılmaz.');
    html += card('Haftanın günlerine göre', tbl(['Gün', 'Sağlık kontrolü', 'Toplama'], R.gunler.map(function (g) { return [g.ad, g.sk, g.top]; })));
    var ikT = R.ikamet.reduce(function (a, r) { return a + r.donor; }, 0);
    html += card('İkamet · ' + DT.ilAd() + ' içi / dışı', tbl(['İkamet', 'Donör', 'Sağlık k.', 'Toplama', 'Pay'], R.ikamet.map(function (r) { return [r.ad, r.donor, r.sk, r.top, pct(ikT ? r.donor / ikT : null)]; })));
    var pa = R.persAy;
    var ayOpts = '<option value="">Bu ay</option>' + DT.AYLAR.map(function (a, i) { return '<option value="' + (i + 1) + '"' + (String(ui.dashAy) === String(i + 1) ? ' selected' : '') + '>' + a + '</option>'; }).join('');
    html += card('Personel iş yükü · ' + DT.AYLAR[pa.m - 1] + ' ' + pa.y, '<div class="toolbar"><select class="inp" data-ui="dashAy">' + ayOpts + '</select></div>' +
      tbl(['Personel', 'Sağlık k.', 'Aşı', 'Toplama', 'Taşıma', 'Toplam'], pa.rows.map(function (r) { return [r.ad, r.sk, r.asi, r.top, r.tas, r.sk + r.asi + r.top + r.tas]; })),
      'Görev günleri sayılır (her aşı günü ayrı sayılır; sabah-akşam ayrı). Ürün taşıma taşıyan personele yazılır.');
    var py = R.persYil;
    html += card('Personel iş yükü · ' + py.y, tbl(['Personel', 'SK', 'Aşı', 'Top.', 'Yatış', 'Taşıma', 'Ek kons.', 'Toplam', 'Yapılan', 'Plan.', 'Pay'], py.rows.map(function (r) { return [r.ad, r.sk, r.asi, r.top, r.yat, r.tas, r.ek, r.toplam, r.yapilan, r.plan, pct(r.pay)]; })) +
      '<div class="hr"></div>' + tbl(['Özet', 'Değer'], [['Toplam görev', py.toplam], ['Personele atanan', py.atanan], ['Atanma oranı', pct(py.oran)], ['Görev alan personel', py.aktif], ['Personel başına ortalama', py.ort == null ? '–' : py.ort], ['En çok görev alan', py.enCok], ['En az görev alan', py.enAz]]));
    html += card('Önümüzdeki 4 hafta · personel planı', tbl(['Personel'].concat(R.dortHafta.map(function (w) { return DT.fmtShort(w.bas); })).concat(['Toplam']), R.persHafta.map(function (r) { return [r.ad].concat(r.weeks).concat([r.toplam]); })));
    var dl = R.dli;
    html += card('DLİ', tbl(['', 'Donör', 'Pay'], [['DLİ kaydı', dl.kayit, pct(dl.kayitPay)], ['Toplama gerçekleşen', dl.ger, pct(dl.gerPay)], ['Planlanan toplama', dl.plan, pct(dl.planPay)], ['Süreç durdu', dl.durdu, pct(dl.durduPay)]]) +
      '<div class="hr"></div>' + tbl(['Hastane', 'DLİ kaydı', 'Toplama gerç.'], dl.hastane.map(function (r) { return [r.ad, r.kayit, r.ger]; })) +
      '<div class="hr"></div>' + dliKart(Y || null), 'AÇIKLAMA’da ayrı kelime olarak DLİ geçen kayıtlar. Ödeme: MALİ İŞLER’deki harcama ve yemek kartı, ödeme yılına göre.');
    html += '</div>';
    return { title: 'Dashboard', html: html };
  }

  /* ---------------- Haftalık Program ---------------- */
  function planWeek() {
    if (ui.weekStart == null) ui.weekStart = DT.weekStart(today);
    var ws = ui.weekStart, a = DT.parts(ws), b = DT.parts(ws + 6);
    var html = '<div class="datebar"><button class="icon" data-act="weekMove" data-v="-7" aria-label="Önceki hafta">' + I.left + '</button><div class="inp center">' +
      a.d + ' ' + DT.AYLAR[a.m - 1] + ' – ' + b.d + ' ' + DT.AYLAR[b.m - 1] + ' ' + b.y + '</div><button class="icon" data-act="weekMove" data-v="7" aria-label="Sonraki hafta">' + I.right + '</button></div>' +
      '<div class="toolbar"><select class="inp" data-ui="hwP">' + persOptions(ui.hwP, 'Herkes') + '</select><button class="btn sm" data-act="weekNow">Bu hafta</button></div>';
    var total = 0, body = '';
    for (var k = 0; k < 7; k++) {
      var s = ws + k, p = DT.parts(s);
      var list = DT.calendarTasks(pool, D, s, s + 1, ui.hwP || '').filter(function (t) { return !(t.slot === 7 && t.yd); });
      total += list.length;
      body += '<div class="dayhead' + (s === today ? ' today' : '') + (holMap[s] ? ' hol' : '') + '"><span>' + pad2(p.d) + '.' + pad2(p.m) + '.' + p.y + ' (' + DT.GUNLER_B[k] + ') ÇALIŞMA PROGRAMIMIZ</span>' +
        (holMap[s] ? '<span class="tiny">' + h(holMap[s]) + '</span>' : '') + '<button class="btn sm ghost" data-act="progFor" data-v="' + s + '">Program</button></div>' +
        '<div class="card">' + (list.length ? list.map(function (t) { return taskCard(t); }).join('') : emptyBox('Bu gün için görev yok.')) + '</div>';
    }
    return html + '<div class="summary">' + total + ' görev' + (ui.hwP ? ' · ' + h(ui.hwP) : '') + ' · Personel düğmesinden göreve kişi atayın; seçim programa ve tüm sayfalara geçer. Yurt dışı ürün taşıma bu sayfada yer almaz.</div>' + body;
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  /* ---------------- Ajanda ---------------- */
  function planAjanda() {
    if (ui.ajDate == null) ui.ajDate = today;
    var s = ui.ajDate, p = DT.parts(s), cnt = pool.filter(function (t) { return t.date === s; }).length;
    var notes = state.ajanda.filter(function (a) { return a.tarih === s; });
    var html = '<div class="datebar"><button class="icon" data-act="ajMove" data-v="-1" aria-label="Önceki gün">' + I.left + '</button><input class="inp" type="date" value="' + DT.iso(s) + '" data-ui="ajDate" data-type="date">' +
      '<button class="icon" data-act="ajMove" data-v="1" aria-label="Sonraki gün">' + I.right + '</button></div>' +
      '<div class="dayhead' + (s === today ? ' today' : '') + (holMap[s] ? ' hol' : '') + '"><span>' + p.d + ' ' + DT.AYLAR_B[p.m - 1] + ' ' + p.y + '  ·  ' + DT.GUNLER_B[DT.weekday(s) - 1] +
      (holMap[s] ? '  ·  ' + h(holMap[s]) : '') + (cnt ? '  ·  ' + cnt + ' görev' : '') + (s === today ? '  ·  BUGÜN' : '') + '</span>' + (s !== today ? '<button class="btn sm ghost" data-act="ajSet" data-v="' + today + '">Bugüne git</button>' : '') + '</div><div class="card agenda">';
    var row = function (saat, list) {
      return '<div class="arow"><div class="atime">' + (saat || 'Serbest') + '</div><div class="anotes">' + list.map(function (a) {
        var cls = a.durum === 'PROGRAMA EKLE' || a.durum === 'EVET' ? 'p-pri' : a.durum === 'YAPILDI' ? 'p-top' : a.durum === 'İPTAL' ? 'p-grey' : '';
        return '<button class="anote' + (a.durum === 'İPTAL' ? ' cancel' : '') + '" data-act="ajEdit" data-id="' + h(a.id) + '"><span class="at">' + h(a.not) + '</span><span class="am">' +
          (a.personel ? '<span class="pillx p-grey">' + h(a.personel) + '</span>' : '') + (a.durum ? '<span class="pillx ' + cls + '">' + h(a.durum) + '</span>' : '') +
          (a.tur ? '<span class="pillx p-or">' + h(a.tur) + '</span>' : '') + '</span></button>';
      }).join('') + '<button class="aadd" data-act="ajNew" data-saat="' + (saat || '') + '">' + I.plus + '</button></div></div>';
    };
    DT.AJANDA_SAATLER.forEach(function (h0) { html += row(h0, notes.filter(function (a) { return a.saat === h0; })); });
    html += row('', notes.filter(function (a) { return DT.AJANDA_SAATLER.indexOf(a.saat) < 0; }));
    html += '</div><div class="note" style="margin:8px 4px">Programa girmesini istediğiniz notta DURUM: PROGRAMA EKLE seçin (personel seçerseniz onun altına, seçmezseniz NOTLAR başlığı altına yazılır). Biten işi YAPILDI, vazgeçileni İPTAL yapın.</div>';
    var up = state.ajanda.filter(function (a) { return a.tarih > s && a.durum !== 'YAPILDI' && a.durum !== 'İPTAL'; }).sort(function (a, b) { return a.tarih - b.tarih || S(a.saat).localeCompare(S(b.saat)); }).slice(0, 8);
    if (up.length) html += '<div class="sec-title">Sonraki notlar</div><div class="card">' + up.map(function (a) {
      return '<div class="trow" data-act="ajEdit" data-id="' + h(a.id) + '"><div class="h"><span class="name">' + h(a.not) + '</span><span class="pillx p-pri">' + DT.fmtShort(a.tarih) + (a.saat ? ' ' + a.saat : '') + '</span></div>' +
        '<div class="small muted">' + h([a.personel, a.durum, a.tur].filter(Boolean).join(' · ') || '—') + '</div></div>';
    }).join('') + '</div>';
    return html;
  }
  function ajForm(a, saat) {
    var isNew = !a;
    a = a || { id: DT.uid(), tarih: ui.ajDate || today, saat: saat || '', not: '', personel: '', durum: 'PROGRAMA EKLE', tur: '' };
    var durs = ['', 'PROGRAMA EKLE', 'YAPILDI', 'İPTAL'];
    openSheet('<h3>' + (isNew ? 'Not ekle' : 'Notu düzenle') + '</h3><form id="ajform"><div class="grid2">' +
      '<div class="field"><label>Tarih</label><input class="inp" type="date" name="tarih" value="' + DT.iso(a.tarih) + '" required></div>' +
      '<div class="field"><label>Saat</label><select class="inp" name="saat"><option value="">Serbest</option>' + DT.AJANDA_SAATLER.map(function (x) { return '<option' + (x === a.saat ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="field"><label>Not</label><textarea class="inp" name="not" rows="2" autocapitalize="characters">' + h(a.not) + '</textarea></div>' +
      '<div class="grid2"><div class="field"><label>Personel</label><select class="inp" name="personel">' + persOptions(a.personel, '— (NOTLAR) —') + '</select></div>' +
      '<div class="field"><label>Durum</label><select class="inp" name="durum">' + durs.map(function (x) { return '<option value="' + x + '"' + (x === a.durum ? ' selected' : '') + '>' + (x || '—') + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="field"><label>Tür</label><select class="inp" name="tur">' + listOptions(state.lists.isTuru || [], a.tur, '—') + '</select></div>' +
      '<div class="btns">' + (isNew ? '<button type="button" class="btn" data-act="closeSheet">Vazgeç</button>' : '<button type="button" class="btn danger" id="ajDel">Sil</button>') + '<button class="btn pri">Kaydet</button></div></form>');
    var f = $('#ajform');
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var o = { id: a.id, tarih: DT.fromIso(f.tarih.value), saat: f.saat.value, not: f.not.value.trim(), personel: f.personel.value, durum: f.durum.value, tur: f.tur.value };
      if (o.tarih == null || !o.not) { toast('Tarih ve not girin'); return; }
      var k = state.ajanda.findIndex(function (z) { return z.id === a.id; });
      if (k >= 0) state.ajanda[k] = o; else state.ajanda.push(o);
      closeSheet(); commit(); toast('Kaydedildi');
    });
    var del = $('#ajDel');
    if (del) del.onclick = function () { state.ajanda = state.ajanda.filter(function (z) { return z.id !== a.id; }); closeSheet(); commit(); toast('Silindi'); };
  }

  /* ---------------- Ek Konsültasyon ---------------- */
  function takipKons() {
    var t = today, list = state.ekKons.slice();
    var up = list.filter(function (e) { return e.tarih == null || e.tarih >= t; }).sort(function (a, b) { return (a.tarih || 9e9) - (b.tarih || 9e9); });
    var past = list.filter(function (e) { return e.tarih != null && e.tarih < t; }).sort(function (a, b) { return b.tarih - a.tarih; });
    var row = function (e) {
      var x = DT.konsDonor(D, e.hastaKodu), dur = DT.konsDurum(D, e, t), who = DT.konsPersonel(D, e);
      var cls = dur === 'BUGÜN' ? 'p-top' : dur.indexOf('Yapıldı') === 0 ? 'p-grey' : (dur.indexOf('yok') >= 0 || dur.indexOf('Tarih') === 0) ? 'p-red' : 'p-sk';
      return '<div class="trow" data-act="konsEdit" data-id="' + h(e.id) + '"><div class="h"><span class="name">' + h(x ? x.d.ad : e.hastaKodu || '—') + '</span><span class="pillx ' + cls + '">' + h(dur) + '</span></div><dl class="kv">' +
        '<dt>Tarih</dt><dd>' + (e.tarih != null ? h(dateLong(e.tarih)) : '—') + '</dd><dt>Hasta kodu</dt><dd>' + h([e.hastaKodu, x ? x.d.dno : ''].filter(Boolean).join(' · ')) + '</dd>' +
        (e.bolum ? '<dt>Bölüm</dt><dd>' + h(e.bolum) + '</dd>' : '') + (x ? '<dt>Hastane</dt><dd>' + h(x.d.hastane) + '</dd>' + (x.d.tel ? '<dt>Telefon</dt><dd>' + h(x.d.tel) + '</dd>' : '') + '<dt>Sağlık k.</dt><dd>' + h(DT.fmt(x.d.sk) || '—') + '</dd>' : '') +
        '<dt>Programda</dt><dd>' + h(who || (e.tarih != null && DT.haftaIci(state.lists, e.tarih) && String(state.lists.prog.Sabit1 || '').trim() ? String(state.lists.prog.Sabit1).trim() + ' altında (personel atanmamış)' : 'PERSONEL ATANMAMIŞ')) + (e.personel ? ' (değiştirildi)' : '') + '</dd></dl></div>';
    };
    var today0 = list.filter(function (e) { return e.tarih === t; }).length;
    return '<div class="summary">' + up.filter(function (e) { return e.tarih != null; }).length + ' yaklaşan konsültasyon · ' + today0 + ' bugün. Konsültasyon günü Çalışma Programı’nda sağlık kontrolüne bakan personelin altına “' + h(state.lists.prog.EkKons || 'EK KONSÜLTASYON') + '” olarak yazılır.</div>' +
      '<div class="card">' + (up.length ? up.map(row).join('') : emptyBox('Yaklaşan ek konsültasyon yok')) + '</div>' +
      (past.length ? '<div class="sec-title">Yapılanlar</div><div class="card">' + past.slice(0, 30).map(row).join('') + '</div>' : '') +
      '<button class="fab" data-act="konsNew" aria-label="Ek konsültasyon ekle">' + I.plus + '</button>';
  }
  function konsForm(e) {
    var isNew = !e;
    e = e || { id: DT.uid(), hastaKodu: '', tarih: today + 1, bolum: '', personel: '' };
    var codes = state.donors.filter(function (d) { return S(d.hk) && !(byId[d.id] && byId[d.id].stopped); }).slice(-300).reverse();
    var x = DT.konsDonor(D, e.hastaKodu);
    openSheet('<h3>' + (isNew ? 'Ek konsültasyon ekle' : 'Ek konsültasyon') + '</h3><form id="kform">' +
      '<div class="field"><label>Hasta kodu</label><input class="inp" name="hastaKodu" list="khk" value="' + h(e.hastaKodu) + '" autocapitalize="characters" required><datalist id="khk">' +
      codes.map(function (d) { return '<option value="' + h(d.hk) + '">' + h(d.ad) + '</option>'; }).join('') + '</datalist></div>' +
      '<div class="field"><label>Konsültasyon tarihi</label><input class="inp" type="date" name="tarih" value="' + DT.iso(e.tarih) + '" required></div>' +
      '<div class="field"><label>Bölüm / açıklama</label><input class="inp" name="bolum" value="' + h(e.bolum) + '" autocapitalize="characters"></div>' +
      '<div class="field"><label>Personel (değiştir)</label><select class="inp" name="personel">' + persOptions(e.personel, 'Sağlık kontrolüne bakan' + (x && x.pers[1] ? ' (' + x.pers[1] + ')' : '')) + '</select></div>' +
      '<div class="btns">' + (isNew ? '<button type="button" class="btn" data-act="closeSheet">Vazgeç</button>' : '<button type="button" class="btn danger" id="kDel">Sil</button>') + '<button class="btn pri">Kaydet</button></div></form>');
    var f = $('#kform');
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var o = { id: e.id, hastaKodu: upperTR(f.hastaKodu.value.trim()), tarih: DT.fromIso(f.tarih.value), bolum: upperTR(f.bolum.value.trim()), personel: f.personel.value };
      if (!o.hastaKodu || o.tarih == null) { toast('Hasta kodu ve tarih girin'); return; }
      if (!DT.konsDonor(D, o.hastaKodu)) toast('Uyarı: hasta kodu Donör Kayıt’ta yok');
      var k = state.ekKons.findIndex(function (z) { return z.id === e.id; });
      if (k >= 0) state.ekKons[k] = o; else state.ekKons.push(o);
      closeSheet(); commit();
    });
    var del = $('#kDel');
    if (del) del.onclick = function () { state.ekKons = state.ekKons.filter(function (z) { return z.id !== e.id; }); closeSheet(); commit(); toast('Silindi'); };
  }

  /* ---------------- Donör Raporu ---------------- */
  function raporRows() {
    return D.filter(function (x) {
      if (!x.durum) return false;
      if (ui.rpF === 'devam' && (x.stopped || x.durum === 'Toplama yapıldı')) return false;
      if (ui.rpF === 'yapildi' && x.durum !== 'Toplama yapıldı') return false;
      if (ui.rpF === 'durdu' && !x.stopped) return false;
      if (ui.rpH && !eqi(x.d.hastane, ui.rpH)) return false;
      if (ui.rpY && !((x.d.top != null ? DT.year(x.d.top) : x.d.sk != null ? DT.year(x.d.sk) : null) === +ui.rpY)) return false;
      return true;
    });
  }
  function scrRapor() {
    ui.rpF = ui.rpF || 'all';
    var rows = raporRows(), yap = rows.filter(function (x) { return x.durum === 'Toplama yapıldı'; }).length, dur = rows.filter(function (x) { return x.stopped; }).length;
    var html = '<div class="page flush">' + groupSeg('arsiv', '/arsiv/rapor') + '<div class="seg sub">' +
      [['all', 'Tümü'], ['devam', 'Devam eden'], ['yapildi', 'Toplama yapıldı'], ['durdu', 'Süreç durdu']].map(function (f) { return '<button class="' + (ui.rpF === f[0] ? 'on' : '') + '" data-act="rpF" data-v="' + f[0] + '">' + f[1] + '</button>'; }).join('') + '</div>' +
      '<div class="toolbar"><select class="inp" data-ui="rpH"><option value="">Tüm hastaneler</option>' + state.lists.hastane.map(function (e) { return '<option' + (eqi(e.ad, ui.rpH) ? ' selected' : '') + '>' + h(e.ad) + '</option>'; }).join('') + '</select>' +
      '<select class="inp" data-ui="rpY"><option value="">Tüm yıllar</option>' + yearsInData().map(function (y) { return '<option' + (String(y) === String(ui.rpY) ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select></div>' +
      '<div class="summary">Rapor tarihi: ' + DT.fmt(today) + ' · ' + rows.length + ' donör · Toplama yapıldı: ' + yap + ' · Devam eden: ' + (rows.length - yap - dur) + ' · Süreç durdu: ' + dur + '</div>' +
      '<div class="btns" style="margin-bottom:10px"><button class="btn pri" data-act="exportRapor">' + I.down + 'Excel’e aktar</button><button class="btn outlook" data-act="mailRapor">' + I.mail + 'Outlook ile gönder</button></div>' +
      (personelMi() ? '' : '<button class="btn wa block" data-act="tabloWa" data-tur="tam" style="margin-bottom:10px">' + I.wa + 'Güncel tabloyu (Excel’in aynısı) WhatsApp’ta gönder</button>') +
      '<button class="btn block rpbtn" data-act="rpAc" data-v="donor" style="margin-bottom:10px">' + I.doc + 'Tarih aralığına göre rapor <span class="muted">· PDF / Excel</span></button>' +
      '<div class="card list">' + rows.slice().reverse().slice(0, ui.rpLimit || 80).map(function (x) {
        var d = x.d;
        return '<a class="item" data-act="donor" data-id="' + h(d.id) + '"' + basHarfRozet(d.ad) + '><div class="t1"><span class="name">' + h(d.ad) + '</span><span class="pillx ' + durumCls(x.durum) + '">' + h(x.durum) + '</span></div>' +
          '<div class="t2">' + h([d.hk, d.hastane, d.yontem].filter(Boolean).join(' · ')) + '</div><div class="t2 muted">' +
          h(['SK ' + (DT.fmt(d.sk) || '—'), 'Toplama ' + (DT.fmt(d.top) || '—'), d.bolge].filter(Boolean).join(' · ')) + '</div></a>';
      }).join('') + '</div>' + (rows.length > (ui.rpLimit || 80) ? '<button class="btn block" data-act="rpMore">Daha fazla göster</button>' : '') + '</div>';
    return { title: 'Donör Raporu', html: html };
  }

  /* ---------------- Kılavuz ---------------- */
  function kilavuzMetni() { return [
    ['Türkiye geneli', 'Uygulama ve bilgisayar programı 18 bölge kan merkezinde kullanılır. Ayarlar › Merkez’de bu cihazın merkezi seçilir: kısa kod (ör. ' + DT.MERKEZ.kod + '), merkez ili (şehir içi / dışı: aşı yeri, uyarı günleri, harcama konumu), ilçeler ve bağlı KBM’ler (eşleşme). ' +
      'Roller (Ayarlar › Kullanım): Birim Yöneticisi, Personel ve Genel Müdürlük. Her merkezin bilgisayar programı “merkez paketini” (DT_Merkez_KOD.json) Kızılay’ın OneDrive / SharePoint ortak klasörüne kendiliğinden yazar; ' +
      'telefondan Türkiye Geneli › Veri ve Power BI › Merkez paketini paylaş ile gönderilir. Pakette ad soyad, telefon, açıklama, not, görüş, donör no, hasta kodu, unit no ve kilo yoktur; personel takma adla yazılır. ' +
      'Genel Müdürlük ortak klasörü seçer: Türkiye Geneli ekranlarında özet, merkez karşılaştırması, eşleşme, mali ve mesai; birleşik Power BI dosyası (DonorTakip_Turkiye_PowerBI.xlsx) aynı klasöre yazılır.'],
    ['Türkiye geneli · Genel Müdürlük Excel dosyaları', 'Türkiye Geneli, Genel Müdürlüğün üç Excel dosyasından kurulur: Eşleşme tablosu (ANA TABLO), Mihmandarlık – Ürün Taşıma (URUN_TASIMA) ve Mali İşler Takip (GİDER). Türkiye Geneli › Veri › Excel dosyası al ile üçü birlikte ya da tek tek seçilir; hangi dosya olduğu sayfa ve sütun adlarından anlaşılır, yenisi eskisinin yerine geçer. Bağışçı adı soyadı, hasta kodu ve notlar alınmaz; kurye ve gider bağışçısı adları sıra numarasına çevrilir. Sayfalar: Yönetici özeti (göstergeler, önceki dönemle fark, süreç hunisi, bütçe), Bölgeler (ölçüte göre sıralama, bölge karnesi, bölge ayrıntısı), Eşleşme, Mihmandarlık, Mali işler (aylık birim maliyetler), Uyarılar (bekleyen numuneler, tarihi geçmiş süreçler) ve Veri (Excel’in kendi toplamlarıyla mutabakat). Okunan veri tek dosya (DT_Turkiye_Verisi.json) olarak başka cihaza aktarılır; Yönetici raporu PDF olarak alınır.'],
    ['Koordinasyon Birimi ve 18 bölgenin haritası', 'Koordinasyon rolleri (Ayarlar › Kullanım) Birim Yöneticisi gibi çalışır: ana sayfa ve bölümler aynıdır, kayıt aynı biçimde girilir; Personel Mesai yoktur. Koordinasyon’un kayıtları bölgenin kayıtlarından ayrı bir veri alanındadır: Koordinasyon rolüne geçince uygulama o alanla (ilk seferde boş) açılır, bölge rolüne dönünce bölgenin kayıtları olduğu gibi durur; yedek de o an açık olan alanın yedeğidir. Dört rol vardır: Koordinasyon Birimi (üç birim birlikte) ve birim rolleri Koordinasyon · Eşleşme, Koordinasyon · Mihmandarlık, Koordinasyon · Mali İşler; birim rolü yalnız kendi bölümünü, Dashboard’da kendi istatistiklerini ve raporlarını, 18 bölgenin haritasını ve Ayarlar’ı görür. Eşleşmede “bağlı birimler” 18 bölge kan merkezidir (Ayarlar › Merkez’den düzenlenir). Koordinasyon rollerinde bölümler birimlerin kendi Türkiye tablolarıdır (Eşleşme: ANA TABLO sayfalı dosya; Mihmandarlık: URUN_TASIMA; Mali İşler: GİDER). Bölümü açıp Excel dosyasını alın: 18 bölgenin kayıtları listelenir; arar, bölgeye, yıla ve duruma göre süzer, kaydı açıp tablonun bütün sütunlarını düzenler, + ile yeni kayıt eklersiniz. Takip sekmesi bekleyen işleri (numune ve DTL teslimi bekleyenler, planlı ve tarihi geçmiş toplamalar) sıralar; İstatistik sekmesi Türkiye istatistiklerini açar ve her değişiklikte kendiliğinden yenilenir. Değişiklikler Dosya sekmesinden “Excel’e yaz” ile aldığınız dosyaya geri yazılır: öbür sayfalar, formüller ve biçimler korunur, formüllü sütunları Excel hesaplar. Tablo, ad soyad ve hasta kodu yalnız bu cihazda durur; istatistiklere girmez. Koordinasyon Mihmandarlık kendi çalışma kitabını da (kayıtların ANA SAYFA’da olduğu Ürün Taşıma Takip Dosyası) alır; her satır bir iş emridir. Donör Kayıt süreci süren iş emirlerini, Arşiv tamamlanan ve kapananları listeler; + ile yeni iş emri açılır. Kayda dokununca donör kartı gelir: talep, sağlık kontrolü, değerlendirme, G-CSF, toplama, taşıma ve teslim adımları; red, erteleme, iptal ve vazgeçme ilgili adımın Düzenle düğmesinden işlenir. Takip sekmesi haftanın toplama, ürün taşıma ve sağlık kontrollerini gün gün gösterir (taşıma planı girilmemiş toplamalar işaretlenir); Ay görünümü takvimdir, güne dokununca o hafta açılır; Bekleyen görünümü tarihi geçmiş ve ertelenmiş toplamaları, sağlık kontrolü bekleyenleri sıralar. Planlama sekmesi haftalık planlayıcıdır (bölgedeki Haftalık Plan ve Excel’deki haftalık planlayıcı görünümü): her gün bir sayfa; kök hücre toplama, kemik iliği toplama, sağlık kontrolü ve ürün taşıma satırları. Ürün taşıma satırındaki düğmeye dokunup taşıma tarihi, 1. kurye, 2. kurye ve vasıta seçilir; altta hafta özeti (işlem ve personel başına görev) vardır. Personel listesinde bütün bölgelerin personeli bölgesine göre gelir (çalışma kitabının LİSTE sayfasından); her kişinin o haftaki görev sayısı ve aynı gün başka görevi olup olmadığı gösterilir. Personel görünümü bütün bölgelerin personelini ve haftalık görevlerini listeler. Kimlik numarası sütunu uygulamaya alınmaz; Excel dosyasında olduğu gibi kalır. Bölgelerin donör kayıt, planlama ve mesai sayfaları Koordinasyon rollerinde yoktur. Ana sayfanın başındaki 18 BÖLGE düğmesi Türkiye haritasını açar (Türkiye Geneli › Bölgeler): 18 bölge kan merkezi üç boyutlu görünümde, merkez şehirlerinde iğneleriyle durur. Bölgeye ya da iğnesine dokununca bölge açılır: illeri, uyarı durumu, eşleşme, mihmandarlık ve gider sayıları (Genel Müdürlük Excel dosyalarından) ve bölgenin kendi uygulamasından gelen paket varsa günlük işleyişi. Harita bölge renkleriyle ya da seçilen ölçüte göre (talep, bekleyen numune, toplanan ürün, gider…) renklendirilir; iğnenin rengi ve işareti bölgenin açık uyarılarını gösterir (! kritik, • dikkat, ✓ yok). Bölge – il eşlemesi Türk Kızılay bölge kan merkezleri haritasına göredir.'],
    ['Roller', 'Ayarlar › Kullanım’da üç rol vardır. Birim Yöneticisi (varsayılan; eski adı Koordinatör): bütün bölümler ve sayfalar, verileri yükler, Personel görünümünü ve rol şifresini yönetir. ' +
      'Personel: yalnız eşleşme, donör kayıt ve arşiv, kendine atanan işler ve kendi mesaisi (aşağıda). Genel Müdürlük: bütün bölge kan merkezlerinin Türkiye geneli ekranları (ortak klasörden). ' +
      'Eski Bölge Birim Yöneticisi rolüyle açılan cihaz Birim Yöneticisi olarak açılır; ayın özeti (göstergeler, dikkat isteyen işler, tek dokunuşla PDF) Dashboard › Mihmandarlık › Ayın Özeti’ndedir.'],
    ['Personel görünümü', 'Ayarlar › Kullanım’da Personel seçilince personelin adı sorulur; birim yöneticisi isterse rol şifresi (4–8 rakam) koyar ve bir kez gösterilen kurtarma kodunu not eder. ' +
      'Personel yalnız şunları görür: EŞLEŞME (kayıtlar, nakil planlama, izin belgesi, bekleyenler, veri kontrolü ve istatistikler; personel bazlısı hariç), DONÖR KAYIT VE ARŞİV ' +
      '(donör kayıt, donör ve hasta kartları, donör raporu), kendine atanan işler ve görevler (Bugün: bugünün ve yarının işleri, işaretleme düğmeleriyle; Görevlerim: Çalışma Programı’ndan önümüzdeki iki hafta, ' +
      'şehir dışı görevlendirmeler, geçmiş) ve yalnız kendi mesaisi (Mesaim). Mali İşler, Dashboard, raporlar, planlama ve takip sayfaları, donör kartlarındaki harcama bilgisi, veri aktarma, yedek, ' +
      'sabah tablosu ve Power BI kapalıdır; görev ataması değiştirilemez. Kapalı bir sayfa açılırsa “Bu sayfa Personel görünümünde kapalı” yazar. Gelen Çalışma Programı Görevlerim’den alınabilir. ' +
      'Şifre konduysa Personel görünümünden çıkmak ve adı değiştirmek şifre ister; 5 yanlış denemede bekleme başlar. Kısıt görünümdedir: veriler bu cihazda olduğu gibi durur.'],
    ['Ana Sayfa', 'Uygulama açılınca gelen ilk sayfa. Altı bölüm düğmesi bu sırayla durur: EŞLEŞME, MİHMANDARLIK (PLANLAMA, TAKİP, GÜN İÇİ TAKİP), MALİ İŞLER (donör harcaması, yemek kartı), PERSONEL MESAİ (fazla mesai takibi), DONÖR KAYIT VE ARŞİV (donör kayıt, donör ve hasta kartları, donör raporu, haftalık kapanış, kalite ve doğrulama) ve DASHBOARD (bütün istatistikler ve raporlar); telefonda ve bilgisayarda sıra aynıdır. DONÖR KAYIT VE ARŞİV Ana Sayfa’nın bölümüdür: sayfalarında alttaki Ana Sayfa sekmesi seçili kalır, geri düğmesi Ana Sayfa’ya döner. Dashboard’un ilk başlığı MİHMANDARLIK’tır (Genel ve Ayın Özeti sayfaları). Alttaki sekmeler de bu bölümlere gider. MİHMANDARLIK sayfasındaki kutucuklar bugünkü ve yarınki görev sayısını, geri sayım uyarılarını ve kontrol notlarını gösterir; yeni donör ekleme, yarının programı, PDF’ten donör ekleme ve mailden iptal / erteleme düğmeleri de oradadır.'],
    ['Görünüm: renkler, kartlar ve sekmeler', 'Her bölümün kendi rengi vardır ve o bölümdeki üst çubuk, sekme şeridi, kartlar, düğmeler ve tablo başlıkları o renktedir ' +
      '(Mihmandarlık lacivert, Planlama mavi, Takip yeşil, Donör Kayıt ve Arşiv altın, Gün İçi kırmızı, Eşleşme turkuaz, Mali İşler bordo, Personel Mesai turuncu, Dashboard mor). ' +
      'Ana sayfada ve bölüm sayfalarında üstteki geniş renkli alan başlıktır; altındaki renkli kartlara dokununca sayfalar açılır. ' +
      'Bölümün sayfaları üst çubuğun altındaki renkli şerittedir; seçili sekme beyazdır, sığmayanlar için şeridi yana kaydırın. Altındaki yuvarlak düğmeler o sayfanın sekmeleri ya da süzgeçleridir; seçili olan bölümün rengindedir. ' +
      'Sayı kutularında kırmızı “bekleyen iş var”, yeşil “temiz”, bölümün rengi “bilgi” demektir. Listelerde satırın solundaki renkli kutuda ad ve soyadın baş harfleri durur; aynı kişi hep aynı renktedir. ' +
      'Yeşil düğme Excel ya da WhatsApp, mavi düğme Outlook işidir.'],
    ['Dashboard: bütün istatistikler', 'Bütün istatistikler DASHBOARD’dadır, altı başlıkta: Genel (donör ve görev istatistikleri, grafikler; Ayın Özeti), Süreç (aşamalar, iptal · red · erteleme, son izlem, şehir dışı aşı), ' +
      'Eşleşme (donör süreci ve tipi, yıllık eşleşme, bölge devirleri, hasta türü, aylık bekleyen, numune süresi, vazgeçme, devir vazgeçme, personel), Personel (iş yükü, gün içi saatler, ürün taşıma, fazla mesai, mesai dönemi), ' +
      'Harcama (donör harcaması, DLİ ödemeleri) ve Raporlar. Sayfaların üstünde başlıklar, altında başlığın sayfaları durur. Gün İçi Takip, Eşleşme, Mali İşler ve Personel Mesai bölümlerinde kayıt ve günlük iş sayfaları kalır; istatistiklerine oradaki bağlantıdan da gidilir.'],
    ['Eşleşme: mükerrer donör ve çok eşleşmeli hasta', 'Aynı bağışçıya yeniden eşleşme gelebilir; bir hastaya da birden çok eşleşme gelebilir. Uygulama aynı bağışçıyı Bağışçı Unit No’dan (ilk 12 rakam) tanır: ' +
      'eşleşme kaydı yazılırken Unit No’nun altında bağışçının öbür eşleşmeleri (talep tarihi, sonucu, numunesi, nedeni) görünür; satıra dokununca kaydın özeti açılır. Aynı bağışçı aynı talep tarihiyle yeniden yazılırsa “çift kayıt olabilir” diye sorar. ' +
      'Bir hastaya gelen eşleşmeleri birlikte görmek için kayıttaki Hasta kodu alanını doldurun (TÜRKÖK hasta kodu, Donör Kayıt’taki kodla aynı; TC kimlik numarası yazılmaz ve alınmaz): aynı kodu taşıyan eşleşmeler hastanın altında toplanır, Hasta Kartı’nda da görünür. ' +
      'EŞLEŞME › Mükerrer ve Çoklu sayfasında üç liste vardır: Mükerrer donör (bağışçının eşleşmeleri, en yenisi üstte), Çok eşleşmeli hasta (hastaya eşleşen bağışçılar ve sonuçları) ve Çift kayıt. Üstteki kutucuklar sayıları ve ' +
      'son 12 ayda yeniden eşleşen bağışçıları gösterir; altta yıllara göre mükerrer eşleşme tablosu durur. Sonuç (Durum) boşken uyarı verilmez: kartta sonuç yalnız girilince görünür. Hasta kodu boş eşleşmeler için “Hasta kodlarını al”, Donör Takip’teki sürecin hasta kodunu eşleşme kaydına yazar (onayla). ' +
      'Kayıt listesinde “Mükerrer · 2. eşleşme”, “Hasta … · 3 eşleşme” ve “Çift kayıt?” rozetleri ile Mükerrer donör ve Çok eşleşmeli hasta süzgeçleri vardır; çift kayıtlar Veri Kontrolü’nde de çıkar. ' +
      'Hasta Kodu Excel’de ANA TABLO’nun son sütunudur; Excel’den yeniden alırken uygulamadaki kod korunur. Excel’e aktarınca “Mükerrer ve Çoklu” sayfası da gelir. Donörün hasta kodu yazılıysa süreci, aynı hasta kodunu taşıyan eşleşmeye bağlanır. ' +
      'Daha önce bağış yapmış (Donör Takip’te eski süreci olan) bir bağışçıya yeni eşleşme gelirse, bu eşleşme TAKİP › Donör Süreci’nde eşleşme aşamasında görünür.'],
    ['Eşleşme: nakil planlama', 'EŞLEŞME › Nakil Planlama, TÜRKÖK’teki NAKİL PLANLAMA tablosunun aynısıdır: İŞLEM YAPAN (aferez merkezi, bakanlık, Kızılay), MUAYENE TARİHİ, 1., 2. ve 3. MUAYENE TARİHİ, ' +
      'HÜCRE KAYNAĞI (periferik kök hücre, kemik iliği), AFEREZ İLİ ve 1. AFEREZ İLİ. Sayfa bütün bağışçıların planlarını gösterir; eşleşme kaydının sayfasında (formun üstünde) yalnız o bağışçınınki vardır. ' +
      'Tablonun solundaki yeşil + yeni satır ekler (bölüm sayfasında önce bağışçı seçilir; yeni satır son plandan doldurulur, işlem yapan Kızılay), sarı ⟳ süzgeçleri temizler. ' +
      'Başlıkların altındaki süzgeç satırına yazınca tablo süzülür (tarih süzgeci o günü gösterir). Satırın sonundaki ⋯: düzenle, kopyala, iptal et ya da sil. İptal edilen satır silinmez, pembe ve “İPTAL” etiketli kalır. ' +
      'Kutucuklar: planı olan bağışçı, geçerli satır, yaklaşan muayene (her bağışçının güncel planı: iptal edilmemiş, en son girilen satır; muayene tarihi bugün ya da sonra) ve iptal edilen satır; dokununca tablo ona göre süzülür. ' +
      'Eşleşme Kayıtları’nda güncel planın muayene günü kaydın altında görünür. PDF rapor ve Excel düğmeleri Nakil planlama raporunu hazırlar (Raporlar’da da vardır). ' +
      'Eşleşme tablosu Excel’e aktarılınca planlar “Nakil Planlama” sayfasına yazılır; bu dosya geri alınınca planlar kayıtlarına bağlanır. Excel’den yeniden alırken dosyada planı olmayan kayıtların uygulamadaki planları korunur.'],
    ['Eşleşme: donör izin belgesi', 'Nakil Planlama’da satırın sonundaki ⋯ › “İzin belgesi hazırla”, TÜRKÖKİS’teki DONÖR İZİN BELGESİ formunu açar. ' +
      'DONÖR İÇİN İZİN BELGESİ: izin alınacak yer, izin alınacak makam/kişi, muayene izin başlama ve bitiş tarihi, GCSF ve ürün toplama izin başlama ve bitiş tarihi, adres, telefon. ' +
      'REFAKATÇİ: ad soyad ve aynı alanlar; “Donörün tarihlerini al” izin tarihlerini refakatçiye kopyalar. Yeni belgede muayene izni planın muayene gününden, yer, makam, adres, telefon ve refakatçi ' +
      'bu bağışçının önceki belgesinden dolar; bitişi boş bırakılan izin tek gün sayılır. İzin belgesi olan satırda “İZİN” etiketi görünür. ' +
      '“Kaydet ve PDF izin belgesi hazırla”: izin alınacak yere hitaben resmî yazı; donör için bir sayfa, refakatçinin adı varsa ikinci sayfa; imza ve kaşe için yer bırakır, imzalayan Ayarlar › Raporlar’daki onaylayan (yoksa hazırlayan). ' +
      'Açılan pencereden açın, telefona kaydedin, Outlook ya da WhatsApp ile gönderin. T.C. kimlik numarası yazılmaz. Satır kopyalanınca izin belgesi kopyalanmaz.'],
    ['Eşleşme: donör süreci, donör tipi ve görüş', 'EŞLEŞME › Eşleşme Kayıtları’nda bir kayda dokunun; “Donör süreci ve tipi” bölümünde süreci seçin: Beklemede, Donör Randevu Alındı, Numune Alındı ya da DTL Teslim Edildi. ' +
      'Adım seçilince tarihi bugünle dolar, değiştirebilirsiniz. Numune alındı tarihi, konfirmasyon numunesinin tarihidir: ikisi aynı alandır. Numune Alındı ya da DTL Teslim Edildi seçilince ' +
      'konfirmasyon numunesi durumu “Alındı” olur; numune durumunu “Alındı” yapınca süreç Numune Alındı’ya geçer (kaydetmeden önce formda görürsünüz, geri alırsanız eski hâline döner). ' +
      'Donör tipi: Düşük, Orta ya da Yüksek Riskli. Görüş alanına değerlendirmenizi yazın. Kayıt listesinde süreç ve tipe göre süzebilirsiniz. ' +
      'İstatistikleri DASHBOARD › Eşleşme › Süreç ve Tip’tedir: aşama şeridi (her adımda kaç kayıt, kaçı açık, ne kadardır bekliyor, adımlar arası ortalama gün), bekleme süresine göre açık kayıtlar, ' +
      'aylık eğilim, risk dağılımı, tipe göre süreç ve sonuç, KBM ve personel karşılaştırması. Sayfadan PDF ve Excel rapor alınır. ' +
      'Özet sayfasında altı kutucukta görünür (dört adım, açık kayıt, yüksek riskli açık). Excel’e aktarınca ANA TABLO’nun sonuna beş sütun eklenir; tabloyu Excel’den yeniden alınca uygulamada girdiğiniz süreç, tip ve görüş korunur. ' +
      'Veri Kontrolü süreciyle numune durumu uyuşmayan kayıtları da gösterir (süreç Numune Alındı ama numune alınmamış ya da numune alındı ama süreç geride).'],
    ['Dashboard › Süreç › Aşamalar', 'Eşleşmeden evrak arşivine altı aşamanın her birinde bugün kaç donör olduğunu şerit hâlinde gösterir (Eşleşme, Sağlık kontrolü, Aşı, Toplama, Son izlem, Paylaşım ve arşiv). ' +
      'Altında aşamalar arası ortalama süreler ve seçilen dönemin tabloları: aylara ve hastaneye göre süreler, süreci biten donörler. PDF ve Excel olarak alınır; hesap Raporlar’daki Donör süreci raporuyla aynıdır.'],
    ['Sekmeli sayfalar', 'Aynı işin sayfaları tek başlıkta toplandı; sayfanın üstünde bölümün başlıkları, altında başlığın sekmeleri durur. PLANLAMA › Haftalık (Program, Plan); ' +
      'TAKİP › Aşama Takibi (Sağlık Kontrolü, Aşı, Toplama, Ek Konsültasyon, IDM) ve Ürün Taşıma (Bekleyen, Kayıtlar); DONÖR KAYIT VE ARŞİV › Kartlar (Donör, Hasta), ' +
      'Haftalık Kapanış (Kapanış, Görev Kayıtları) ve Kalite ve Doğrulama (Veri Denetimi, Değişiklik Kaydı, Hesap Doğrulama). Kılavuz ve Listeler Ayarlar’dadır. Sayfaların adresleri ve içerikleri değişmedi.'],
    ['Yeni donör eklemek', 'MİHMANDARLIK sayfasındaki YENİ DONÖR EKLE ya da Donör Kayıt’taki + düğmesine dokunun. Toplama tarihini yazınca aşı başlama tarihi 4 gün öncesi olur; ONKOLOJİ’de AÇIKLAMA’ya 20 kg ya da altı bir kilo yazılırsa (ör. “18 kg”) 3 gün öncesi olur ve aşı 3 gün sürer (toplama günü aşı yazılmaz). Farklı tarih gerekirse “Elle tarih” seçin. KEMİK İLİĞİ’nde aşı yoktur. Son izlem toplamadan 20 gün sonradır; görevleri TAKİP › Son İzlem Takip’te.'],
    ['PDF’ten donör ekle', 'MİHMANDARLIK sayfasındaki ya da Donör Kayıt’taki “PDF’ten donör ekle” ile TÜRKÖK Hücresel Ürün Toplama / Taşıma Hizmeti Organizasyon Talebi PDF’ini seçin. Hasta kodu, donör numarası, ad soyad, telefon, ilçe/il, sağlık kontrolü ve toplama tarihleri, yöntem, hastane (toplama merkezinden) ve nakil merkezi okunur. Hasta kodu zaten kayıtlıysa mevcut kayıt güncellenir; değişen alanlar gösterilir. Kaydetmeden önce kontrol edin.'],
    ['Mailden iptal / red / erteleme', 'Outlook’ta mailin metnini seçin; açılan menüde Donör Takip’e (ya da Paylaş › Donör Takip’e) dokunun. Menüde yoksa metni kopyalayıp Donör Kayıt’taki “Mailden iptal / erteleme” ile yapıştırın. Uygulama hasta kodu, donör numarası ya da ad soyaddan donörü, mailden de durumu (iptal, red, ertelendi, vazgeçti, hasta ex) bulur; siz onaylayınca açıklamaya yalnızca anahtar kelimeyi (İPTAL, RED, ERTELENDİ, VAZGEÇTİ, HASTA EX) ekler; mail metni kopyalanmaz. İsterseniz ek not yazabilirsiniz. Donör sayfasındaki “İptal / red / erteleme ekle” ile elle de eklenebilir. Ertelenen donörün yeni talebi gelince açıklamadaki notu silin.'],
    ['Donör harcama', 'MALİ İŞLER bölümünde (donör harcaması) üç sayfa var: Harcama Kayıtları, Donör Harcama ve Yemek Kartı; harcama istatistikleri DASHBOARD › Harcama’dadır. Harcama Kayıtları: harcama satırları; “Harcama ekle” ile donör, tarih, tutar ve harcama türü (uçak bileti, otobüs bileti, konaklama, yemek, akaryakıt…) girilir; kategori, ulaşım türü ve muhasebe kalemi türden kendiliğinden gelir. Konaklamada refakatçi ve gece sayısı da yazılır. Donör sayfasında da o donörün harcamaları ve “Harcama ekle” vardır. “Excel’den al” Donor_Harcama_Dashboard tablosundaki Harcama Detay satırlarını donörlere (hasta kodu ve donör no ile) bağlayarak yükler. Harcama Dashboard, Excel’deki dashboard’un bölümlerini gösterir: özet, yıllara ve kategoriye göre, ulaşım türü, refakatçi, durum, en yüksek 10 donör, şehir içi (ikamet ili ' + DT.ilAd() + ') / şehir dışı, iller, aylık ve yıl karşılaştırma (seçilen yıl ile önceki yılın aynı dönemi). Donör Harcama, donör başına toplamları listeler. Üstteki indirme düğmesi Donör Harcama ve Harcama Detay sayfalı bir Excel verir.'],
    ['DLİ ödemeleri', 'DLİ bağışçısı: donör kaydının AÇIKLAMA’sında ayrı kelime olarak DLİ yazan kayıt. DASHBOARD › DLİ Ödemeleri bu bağışçılara yapılan ödemeleri gösterir: MALİ İŞLER’deki harcama satırları (ulaşım, konaklama, yemek, akaryakıt / otopark, diğer) ve yemek kartı yüklemeleri; dönem ödeme tarihine göre (varsayılan bu yıl). ' +
      'Göstergeler: toplam ödeme, ödeme yapılan DLİ bağışçısı, bağışçı başına ortalama, bütün bağışçı ödemeleri içindeki payı, ulaşım, konaklama, yemek ve yemek kartı, diğer bağışçılarda bağışçı başına ortalama. ' +
      'Tablolar: ödeme türü ve harcama kalemi, aylara göre, DLİ ve diğer bağışçılar karşılaştırması, hastane ve ikamet, bağışçı listesi (aynı hasta kodlu ilk bağıştaki ödemeyle) ve ödeme satırları; PDF ve Excel (Raporlar’da da var). ' +
      'Donöre bağlanmamış harcama satırları sayılmaz. Dashboard’daki ve Harcama Dashboard’daki DLİ kartında seçilen yılın kısa özeti vardır.'],
    ['WhatsApp’ta güncel tablo', 'Ayarlar › WhatsApp’ta güncel tablo’dan “Günlük hatırlatma”yı açın; hafta içi (tatiller hariç) ya da her gün ve saati seçin. O saatte gelen bildirime dokununca tablo uygulamadaki güncel bilgilerle hazırlanır ve WhatsApp açılır; Gönder’e siz basarsınız. Sabah gönderilen tablo varsayılan olarak sade tablodur: Ana Sayfa’da yalnız PLANLAMA (Takvim, Çalışma Programı, Haftalık Plan), TAKİP (bütün takip sayfaları) ve DONÖR KAYIT VE ARŞİV (Donör Kayıt, Donör Raporu) düğmeleri vardır; görünen sayfaların kullanmadığı hesaplar ve boş satırlar atılır, öteki sayfalar gizlenir; böylece tablo tam tablonun beşte biri kadardır ve hızlı açılır. Sade tabloda donör listesinin altında yeni donör için yalnız birkaç düzine satırlık hesap yeri vardır; asıl kayıt uygulamadan yapılır. İlk sade gönderimde tablo bir kez hazırlanır (biraz sürer). Bütün sayfaları içeren tam tablo (Excel tablonuzun aynısı) “Şimdi gönder › Tam tablo” ile istediğiniz an gelir; sabah da tam tablo istenirse “Sabah gönderilen tablo”dan seçilir. Excel’den içe aktardığınız dosya şablon olarak saklanır; yoksa bir kez “Excel şablonunu seç” ile seçin. Donör Kayıt, personel seçimleri, ek görevler, ek konsültasyon, ajanda, görev ve taşıma kayıtları, listeler ve kapanış tarihi güncellenir; Excel açılınca formüller yeniden hesaplanır. Personel seçimleri göreve bağlıdır: Haftalık Program’da hafta değiştirince her görevin kişisi PROGRAMDA sütununda görünür (seçilenler koyu yeşil), başka haftanın satırına geçmez; PERSONEL ▼ sütunu Excel’de elle seçim içindir. İlk gönderimde Excel şablonu bir kez güncellenir (toplama gününe düşen aşı günü kaldırılır), bu biraz sürebilir. “Şimdi gönder” ile istediğiniz an (sade ya da tam), Donör Raporu sayfasından da (tam) gönderebilirsiniz.'],
    ['Outlook', 'Outlook’ta gelen PDF (Organizasyon Talebi) ya da Excel ekine dokunup Paylaş › Donör Takip seçin: PDF’ten yeni donör formu açılır, Excel dosyası içe aktarılır. Çalışma Programı’ndaki “Outlook ile e-posta gönder” programı, Donör Raporu’ndaki “Outlook ile gönder” raporu Excel eki olarak yeni bir e-postaya koyar. Outlook kurulu değilse telefonun e-posta seçicisi açılır.'],
    ['Otomatik görevler', 'Sağlık kontrolü tarihinde SAĞLIK KONTROLÜ; aşı başlama tarihinden toplamadan önceki güne kadar AŞI (en çok 4 gün: 1.–4. gün; 20 kg ve altı ONKOLOJİ donöründe 3 gün; toplama günü aşı yazılmaz; sabah-akşam hastanelerinde sabah ve akşam ayrı); toplama tarihinde TOPLAMA ve ürünün gideceği yer HASTANE-BAŞLIK biçiminde (ör. ONKOLOJİ-AVRUPA); merkez ilindeki nakil merkezleri (BAŞLIK ' + upperTR(DT.ilAd()) + ') başlık yerine NAKİL MERKEZİ adıyla yazar (ör. BİLKENT ERİŞKİN-GAZİ ÜNİVERSİTESİ). KEMİK İLİĞİ olan ve hastanesi Listeler › Yatış hastaneleri’nde (ör. BİLKENT PEDİATRİ) olan donörde toplamadan bir gün önce HASTANE YATIŞ oluşur.'],
    ['Şehir dışında aşı', 'Donör aşıları kendi ilinde yaptıracaksa aşı başlamadan önce donör formunda Aşı yeri › “Şehir dışında (kendi ilinde)” seçin. Altında aşı dozları tarihleriyle listelenir; işaretli olanlar şehir dışında yapılır. ' +
      'Varsayılan: aşı günlerinin hepsi; sabah-akşam hastanelerinde (Listeler › Sabah-akşam aşı hastaneleri) toplamadan önceki akşamın aşısı ve toplama günü aşısı işaretli gelmez, çünkü donör o akşam merkez ilindedir (' + DT.ilAd() + '). Kutucuklara dokunarak değiştirebilirsiniz. ' +
      'Şehir dışındaki dozlar sağlık kontrolüne bakan personele gider: Çalışma Programı’nda onun altında günde tek satır “AŞI TAKİP” yazılır (yazı Ayarlar › Listeler’den değiştirilebilir); ' + DT.ilDe() + ' yapılan dozlar her zamanki gibi ilgilenen personelde. ' +
      'Takvim ve Haftalık Plan’da AŞI TAKİP görünür; aynı gün sabahı şehir dışında, akşamı ' + DT.ilDe() + ' olan dozlar ayrı satırdır. Personel düğmesinden başka kişi atanabilir. ' +
      'Gün İçi Takip’te şehir dışındaki doz saatsizdir: uyarı ve bildirim vermez, personel donörle görüşüp “Yapıldı” işaretler (teyit); istatistikte saate uyuma katılmaz, ayrıca sayılır. ' +
      'İkinci telefon programı alınca AŞI TAKİP satırları eşleşir ve donörü orada da şehir dışı işaretlemeyi önerir. ' +
      'İstatistik: DASHBOARD › Şehir Dışı Aşı (aşı başlangıcına göre dönem; il, hastane, takip personeli, ' + DT.ilDe() + ' yapılan dozlar, teyit; PDF ve Excel; Raporlar’da da var). ' +
      'Geçmiş donörleri oradaki “Şehir dışında aşılananları işaretle” listesinden tek dokunuşla işaretleyebilirsiniz.'],
    ['Donör süreci (eşleşmeden sona)', 'TAKİP › Donör Süreci her donörün hangi aşamada olduğunu gösterir: eşleşme → sağlık kontrolü → aşı (kemik iliğinde hastane yatış) → toplama → son izlem → sonuç paylaşımı ve evrak arşivi. ' +
      'Üstteki kutular aşamalardaki donör sayısıdır; kutuya dokununca o aşamadakiler listelenir. Her satırdaki çubuk altı aşamayı gösterir (dolu: bitti, çerçeveli: şu an, çizgili: süreç durdu, kesik çizgi: bu donörde yok). ' +
      'Eşleşme aşamasında son 90 günde numunesi alınan ya da beklenen, sonucu girilmemiş ya da rezerve, henüz Donör Takip kaydı açılmamış eşleşmeler görünür. ' +
      'Süreci biten düğmesinde süreci tamamlanan bütün donörler var: dönem seçilir (bu ay, geçen ay, son 3 ay, bu yıl, geçen yıl, tümü ya da tarih aralığı), liste süreç sonu tarihine göre aylara ayrılır; ' +
      'süreç, sonuç paylaşımı ve evrak arşivi işaretlenince (görev tutulmayan eski son izlemlerde son izlem gününden sonra) biter. Her satırda toplama, son izlem, arşiv tarihleri ve sürecin kaç günde bittiği yazar; altta o dönemde bitenlerin süreleri. ' +
      'Süreci duranlar (vazgeçme, iptal, erteleme, red, hasta ex) ayrı düğmede, aynı dönem seçimiyle; durduğu gün bilinmediği için geçmiş sağlık kontrolü yapılmış, sonrası (aşı, toplama, son izlem) yapılmamış sayılır. ' +
      'Bir donöre dokununca donör sayfasında baştan sona bütün adımlar tarihleriyle görünür: eşleşme talebi, devir, konfirmasyon numunesi, eşleşme sonucu, sağlık kontrolü, IDM, aşı günleri, toplama, ürün taşıma, son izlem görüşmesi, son izlem, sonuç paylaşımı, evrak arşivi; altta aşamalar arası süreler. ' +
      'Eşleşme bilgisi, donör numarasının ilk 12 rakamı Bağışçı Unit No ile aynı olan eşleşme kaydından gelir (sağlık kontrolünden önceki bir yıl içindeki en son talep); eşleşme kaydının sayfasında da Donör Takip kaydına bağlantı vardır. ' +
      'Sayfanın altında son 12 ayda toplananların ortalama ve ortanca süreleri, PDF ve Excel raporu var (Raporlar › Donör süreci raporu ile başka dönem).'],
    ['Son izlem görevleri', 'Son izlem toplamadan 20 gün sonradır (donör formunda elle tarih de girilir). Her donörde üç görev vardır: son izlemden 10 gün önce donör ile görüşme; son izlemden sonra sonucun hastane ile paylaşılması ve evrakın arşivlenmesi. ' +
      'Görevler sağlık kontrolüne bakan personeldedir. TAKİP › Son İzlem Takip’te donörler Yapılacak (görüşme günü gelen, bugün son izlemi olan, son izlemi geçip paylaşılmayan ya da arşivlenmeyen), Yaklaşan ve Tamamlanan (son 30 gün) olarak listelenir. ' +
      'Görüşme, Paylaşım, Arşiv düğmesine dokununca bugünün tarihi yazılır; işaretli düğmeye dokunarak tarihi düzeltebilir ya da işareti kaldırabilirsiniz. Son izlem geçtiyse görüşme günü sorulur. Paylaşım ve arşiv son izlemden önce işaretlenemez. ' +
      'Görüşme son izlemden 10 gün ya da daha önce yapıldıysa zamanında sayılır; son izlemden 7 gün sonra hâlâ bekleyen iş kırmızı görünür. Görevler donör sayfasında da vardır; Takvim’de görüşme günü, son izlem günü ve ertesi gün (sonuç paylaşımı · evrak arşivi) pembe renkle görünür. ' +
      'Son İzlem Takip’in altındaki ayarlardan görüşme gün sayısı ve görevlerin hangi tarihten sonraki son izlemler için tutulacağı (başlangıç 01.12.2026) değiştirilir; geçmiş donörleri işaretlemek için daha eski bir tarih seçin. ' +
      'İstatistik: DASHBOARD › Son İzlem (son izlem tarihine göre dönem; yapılma oranları, zamanında görüşme, son izlemden kaç gün sonra paylaşıldığı, takip eden personel, hastane, bekleyen görevler, donör listesi; PDF ve Excel; Raporlar’da da var). İşaretler bu telefonda saklanır, yedekle taşınır.'],
    ['Personel atama', 'Her görevin yanındaki personel düğmesine dokunup kişi seçin. Seçim Takvim, Haftalık Program, Çalışma Programı, takip listeleri ve Dashboard’a yansır. “Varsayılan” seçilirse Donör Kayıt’taki İLGİLENEN PERSONEL (ürün taşımada TAŞIYAN PERSONEL) kullanılır.'],
    ['Ürün taşımada diğer bölge personeli', 'Ürün taşıma görevinin personel düğmesinde (ya da donör formunda “Diğer bölge personeli” › Seç) taşıyan bizim personelimizin yanında diğer bölgelerin personeli de seçilir; birden çok kişi seçilebilir, listede olmayan ad yazılabilir. ' +
      'Taşımanın gittiği bölge en üstte açık gelir. Çalışma Programı’nda taşıma satırı taşıyan personelin altına yazılır ve “ÜRÜN TAŞIMA” yazısından sonra bölge personeli gelir (ör. SUAT altında “BİLKENT ERİŞKİN-ANTALYA ÜRÜN TAŞIMA ERGÜN DÖNMEZ”); taşıyanı atanmamış taşıma en altta kalır. ' +
      'Bölge listesi Ayarlar › Listeler › Diğer bölge personeli’nden değiştirilir. İkinci telefon Gelen programı al ile taşıyanı ve bölge personelini birlikte alır (iki telefon da 1.0.55 ve sonrası olmalı).'],
    ['Takvim', 'Ay ay görünüm. Renkler: mavi sağlık kontrolü, turuncu aşı, yeşil toplama, koyu yeşil ürün taşıma, mor hastane yatış, pembe son izlem (görüşme, son izlem, sonuç paylaşımı · evrak arşivi); kırmızı zemin resmi tatil. Bir güne dokununca o günün görevleri altta listelenir.'],
    ['Çalışma Programı', 'Seçilen günün (varsayılan yarın) programını WhatsApp metni olarak hazırlar: başlık, her personelin adı ve altında görevleri (ürün taşıma taşıyan personelin altında, ardından diğer bölge personeli), NOTLAR, taşıyanı atanmamış ürün taşıma satırları, kargo satırı (yurt dışı nakil merkezli donörün sağlık kontrolü varsa), hafta içi sabit satırlar ve İYİ ÇALIŞMALAR. WhatsApp düğmesi metni doğrudan paylaşır.'],
    ['Gelen programı al (2. telefon)', 'Programı diğer telefon hazırlıyorsa: Çalışma Programı › “Gelen programı al”. WhatsApp’ta gelen program mesajının ekran görüntülerini seçin (mesaj uzunsa önce “Devamını oku”ya dokunun; başlıktan İYİ ÇALIŞMALAR’a kadar 2–3 görüntü, hepsini birlikte) ya da mesajı basılı tutup Kopyala’ya dokunun, sonra “Kopyalanan mesajı al”. Galeriden program görüntüsünü Paylaş › Donör Takip ile göndermek de olur. Personel atamaları, ek görev ve ek konsültasyonlar ve notlar bu telefondaki görevlerle eşleştirilir; neyin değişeceği gösterilir, yalnız işaretli satırlar yazılır. Bu telefonda olmayan donörler ve personel listesinde olmayan kişiler ayrıca gösterilir (işaretsiz gelir). Aynı programı yeniden alırsanız yalnız farklar gelir; önceki aktarımdan kalıp artık programda olmayan notlar silinmek üzere önerilir. Uyguladıktan sonra “Geri al” ile önceki hâle dönülür. Ekran görüntüsü telefonda okunur, hiçbir yere gönderilmez.'],
    ['Haftalık Program', 'Haftanın 7 günü alt alta, her günün görevleri ve atanmış personel. Görevlere buradan da kişi atanabilir.'],
    ['Ajanda', 'Her gün 08:00–18:00 saatleri ve serbest satır. Programa girmesini istediğiniz notta DURUM: PROGRAMA EKLE seçin; personel seçerseniz onun altına, seçmezseniz NOTLAR başlığı altına yazılır.'],
    ['Görev Listesi', 'Geri sayım uyarıları: aşı başlangıcı, sağlık kontrolü, toplama ve ürün taşıma. İKAMETİ’nde “' + DT.ilAd() + '” yazmayanlarda 10 gün (YÜKSEK), yazanlarda 5 gün (ORTA) önceden; ürün taşımada şehir dışı 10, ' + DT.ilAd() + ' içi 5 gün önceden.'],
    ['Gün İçi Takip', 'MİHMANDARLIK › GÜN İÇİ TAKİP: yönetici gün içinde yapılan işleri işaretler. Aşı: personel aşıyı yapınca “Yapıldı” (sabah-akşam hastanelerinde sabah ve akşam ayrı düğme; toplama günü sabahı da aşı satırı vardır, programa yazılmaz). Sağlık kontrolü ve toplama: “Başladı” ve “Bitti”; süre yazılır. Ürün taşıma: “Ürün alındı” ve “Teslim edildi”; yoldaki süre yazılır. Düğmeye dokununca o anın saati kaydedilir; geçmiş bir günü işaretlerken saat sorulur. İşaretli düğmeye dokunarak saati düzeltebilir ya da işareti kaldırabilirsiniz; teslim saati alınış saatinden önceyse ertesi gün sayılır. Saatler: aşı (sabah ya da tek doz, akşam, toplama günü) ve sağlık kontrolü için planlanan saat; donöre özel saat satırdaki saat düğmesinden. Saati yaklaşınca (varsayılan 30 dk önce) mavi, saati gelince turuncu, pay (varsayılan 30 dk) geçince kırmızı “gecikti” uyarısı çıkar; işaretlenen doz planlanan saate göre zamanında, geç ya da erken yazılır. Taşıma uyarıları: toplama bitti ama ürün alınmadı, ürün yolda, geçmiş günde ürün alındı ya da teslim edildi işaretlenmedi (son 7 gün). Uyarılar MİHMANDARLIK sayfasının üstünde ve Ana Sayfa’da da görünür (Saatler’de otomatik: bu telefonda son 14 günde işaret varsa). Saatler’de “Telefona bildirim” açılırsa aşı ve sağlık kontrolü saatinden önce ve saati geçip işaretlenmeyince telefona bildirim gelir; işaretleri tutan telefonda açın. İSTATİSTİK sekmesi (Dashboard › Raporlar’da da “Gün içi takip raporu”): saate uyum, gecikmeler, doz, personel, hastane ve donör bazında; sağlık kontrolü, toplama ve taşıma süreleri; PDF ve Excel. Yurt dışı ürünleri kuryeyle gittiği için listede yoktur. İşaretler yalnızca bu telefonda saklanır, yedeğe girer.'],
    ['Takip sayfaları', 'Sağlık Kontrolü, Aşı, Toplama, Ürün Taşıma, Son İzlem ve IDM sayfaları bugün ya da sonrasındaki kayıtları en yakın tarih üstte olacak şekilde listeler. Hafta sonu ya da resmi tatile denk gelen tarih turuncu görünür.'],
    ['Ek Konsültasyon', 'HASTA KODU ve KONSÜLTASYON TARİHİ girin; donör bilgileri ve sağlık kontrolüne bakan personel kendiliğinden gelir. Başka biri gidecekse PERSONEL (DEĞİŞTİR) seçin. Konsültasyon günü programa yazılır.'],
    ['İptal / erteleme / red / vazgeçme / hasta ex', 'AÇIKLAMA’ya iptal, erteleme, red, vazgeç ya da hasta ex yazılan donör takvimden, programlardan, uyarılardan ve takip listelerinden çıkar; Dashboard’da “süreç durdu” sayılır. Kelime silinince donör planlara geri döner. ' +
      'Süreç durma tarihi, durumun sisteme girildiği gündür (telefonun tarihi); Süreç durumu ekle, Mailden durum ekle ve donör formunda elle değiştirilmez. Süreç zaten durmuşsa yeni durum tarihi değiştirmez; durum kalkınca tarih silinir. ' +
      'Her durum, girildiği gün ve kaydedenle Donör Kartı geçmişine yazılır. 1.0.56’dan önce durmuş kayıtlarda tarih yoktur, yapılmış son iş (çoğunlukla sağlık kontrolü) kullanılır.'],
    ['İptal · Red · Erteleme istatistiği', 'DASHBOARD › İptal · Red · Erteleme (TAKİP › Donör Süreci › Süreci duran’dan ve Dashboard’dan da açılır): seçilen dönemde süreci duran donörler. Dönem durma tarihine göredir. ' +
      'Göstergeler: süreci duran, durma oranı (duran / duran + toplama gerçekleşen), toplama gerçekleşen, eşleşme aşamasında duran, sonra yeniden sürece giren; iptal, red, erteleme, vazgeçme, hasta ex. ' +
      'Bir donörde tek durum sayılır (hasta ex > vazgeçme > red > erteleme > iptal; ör. “3 AY GEÇİCİ RED · SÜREÇ İPTAL” red). Kaynak açıklamadan okunur: hasta, bağışçı, nakil merkezi, ülke, belirtilmemiş. ' +
      'Red ve erteleme süresi “3 AY”, “6 HAFTA”, “2 YIL”, “KALICI / SÜRESİZ” yazısından okunur. Ayrıca durduğu aşama, dönemlere, toplama hastanesine, nakil merkezine, yönteme ve ikamete göre sayılar ve durma oranları; ' +
      'aynı donör numarasıyla sonra açılan kayıt varsa “yeniden sürece giren” sayılır. Eşleşme tablosu yüklüyse Donör Takip kaydı açılmadan duran eşleşmeler (bağışçı vazgeçti, sistem inaktivasyonu, nakil merkezi red, hasta ex…) nedenleriyle ayrı bölümde. ' +
      'PDF ve Excel oluşturulur (Raporlar › İptal · red · erteleme raporu ile aynı); Genel dashboard raporunda da özeti vardır.'],
    ['KONTROL', 'Donör kaydındaki eksik ya da uyumsuz bilgiler (yöntem, hastane, nakil merkezi yok; personel listede yok; sağlık kontrolü aşıdan ya da toplamadan sonra; aşı toplamadan sonra; son izlem toplamadan önce) kaydın üstünde turuncu kutuda yazar.'],
    ['Donör Raporu', 'Yöneticiye göndermek için temiz kopya: DURUM sütunuyla birlikte. Süzüp “Excel’e aktar” ile .xlsx olarak kaydedebilirsiniz.'],
    ['Yemek kartı', 'MALİ İŞLER › Yemek Kartı’nda “Excel’den al” ile MetropolCard’ın Yükleme Detay Raporu Excel’ini seçin (Outlook’tan Paylaş › Donör Takip ile de olur). Her yükleme ad soyaddan (bulunamazsa telefondan) donöre bağlanır ve tarihine göre ayrılır: sağlık kontrolü tarihinden 3 gün önce – 2 gün sonra “Sağlık kontrolü”; aşı başlangıcından (kemik iliğinde toplamadan) 3 gün önce – toplamadan 3 gün sonra toplama dönemi. Toplama döneminde aşı günlerinde de yükleme varsa “Aşı + toplama”, yalnızca toplama günlerindeyse “Toplama süreci”; uymayanlar “Diğer”. Sayfada toplam yükleme, aşamalara göre tutarlar ve her aşamanın altında donörler görünür; Toplama süreci ' + DT.ilAd() + ' içi ve ' + DT.ilAd() + ' dışı (kemik iliği, aşı kendi ilinde) olarak ayrıca yazılır. Yanlış aşamayı ya da donörü Yüklemeler’de yüklemeye dokunarak değiştirin. Aynı rapor ya da çakışan dönem tekrar yüklenirse aynı yükleme iki kez girmez. TC kimlik no ve kart numarası saklanmaz (kartın son 4 hanesi hariç). Donör sayfasında da o donörün yemek kartı yüklemeleri görünür; Raporlar’da Yemek kartı raporu vardır.'],
    ['Personel Mesai', 'Ana Sayfa › PERSONEL MESAİ. Personel_Mesai_Takip.xlsx’in uygulamadaki hâli. Günlük giriş: her personelin giriş–çıkış saatleri (günde 4 aralığa kadar; “0830” ya da “8.30” yazılabilir), izin (tam gün ya da saatlik) ve not; saat yazıldıkça kaydedilir. ' +
      'Kurallar Excel’deki gibidir: hafta içi mola 3,5 saatin altında yok, 3,5–7,5 saat 30 dk, daha uzunsa 1 saat; hafta sonu mola düşülmez. Zorunlu: iş günü 8, arife 4 saat. Fazla mesai = en çok(0, tatil dışı net − zorunlu) + resmi tatilde çalışılan saatin tamamı. Yemek: 3,5 saat 1, 10 saat 2; resmi tatilde ve şehir dışı görevde yok. 12 saat dinlenme ve haftalık 48 saat kontrol edilir. ' +
      'Haftalık sayfası vardır; Aylık fazla mesai ve Dönem özeti DASHBOARD › Personel’dedir. Aylık hesap sizin belirlediğiniz tarihlerle yapılır: Aylık fazla mesai › Ay tarihleri’nden kural (ayın 20’si – ertesi ayın 19’u gibi ya da takvim ayı) seçilir, istenen ayın tarihleri ayrıca değiştirilir. Bitmemiş ayda zorunlu saat, saat girilen son güne kadar sayılır. Dönem özeti’nden bir ay ya da istenen tarih aralığı için PDF / Excel rapor alınır. Mesai Ayarları’ndan Excel tablosu ya da WhatsApp grubunun dışa aktarılan sohbeti (“08:00-17:00” gibi mesajlar) alınır; ne yazılacağı önce gösterilir. ' +
      'Ekran görüntüsünden: WhatsApp grubunun ekran görüntüsünü alıp Paylaş › Donör Takip’e gönderin (birkaç görüntü birden de olur) ya da Mesai sayfasındaki “Ekran görüntüsü” düğmesiyle galeriden seçin. Yazı telefonda okunur, internet gerekmez. Gönderenin adı, gün ayracı (Bugün, Dün, tarih) ve “08:00-17:00” gibi saatler bulunur, önizleme açılır; günü görünmeyen mesajların günü ve tanınmayan gönderenin kim olduğu orada düzeltilir, “Seçilen … kişi-günü yaz” ile kaydedilir. Seçilen gönderen eşleşmesi sonraki alımlarda hatırlanır. ' +
      'Excel’e aktar ile alınan dosya uygulamaya yeniden alınabilir.'],
    ['Raporlar', 'DASHBOARD › Raporlar (Donör Raporu, DASHBOARD › Harcama ve Yemek Kartı sayfalarından da açılır). Raporlar: Donör raporu (dönemdeki donörler; durum, hastane, yöntem süzgeci ve donör listesi), Harcama raporu (kategori, harcama ve ulaşım türü, il, donör bazında; harcama satırları), İş yükü ve taşıma raporu (personel görevleri, görev türleri, ürün taşımaları), Genel dashboard (bütün verilerin özeti, yöneticiye sunum için), Yemek kartı raporu (yüklemeler aşamalara ve donörlere göre) ve Personel mesai raporu (fazla mesai, resmi tatil, hafta sonu, yemek hakkı, izin, görevlendirme ve gün gün kayıtlar). Ayrıca Gün içi takip, Şehir dışı aşı, Son izlem, DLİ ödeme, Donör süreci, Eşleşme ve İptal · red · erteleme raporları; Genel dashboard bütün verileri tek raporda toplar. Tarih aralığını Bu ay, Geçen ay, Son 3 ay, Bu yıl, Geçen yıl, Tümü ile ya da başlangıç ve bitiş tarihi yazarak seçin; rapor aşağıda önizlenir. ' +
      'Her raporun ilk sayfası yönetici özetidir: göstergeler önceki dönemle karşılaştırılır (dönem sürüyorsa önceki dönemin aynı gün sayısıyla; ▲ ▼ yeşil iyi, kırmızı kötü yönde), öne çıkan bulgular cümleyle yazılır ve grafikler (eğilim, dağılım, oranlar) gelir. ' +
      'Ardından içindekiler ve numaralı bölümler; sonunda açıklamalar ve isterseniz Hazırlayan / Onaylayan imza alanı (Raporlar › İmza alanı). Sayfa altında sayfa numarası ve “kişisel veri içerir” notu bulunur. “PDF oluştur” tablolu ve grafikli A4 rapor, “Excel oluştur” aynı tabloları (Dashboard sayfasında göstergeler, önceki dönem ve değişim; listeler ayrı sayfalarda) verir. Hazır olunca Aç, Telefona kaydet, Outlook ile gönder, WhatsApp’ta gönder ya da başka uygulamayla paylaş seçilir. Uzun listeler (donör listesi, harcama satırları, görev kayıtları, mesai kayıtları) isterseniz PDF’e de eklenir; Excel’de her zaman vardır.'],
    ['Listeler', 'Personel, hastane (ve programdaki adı), yöntem, ulaşım, konaklama, sabah-akşam aşı hastaneleri, resmi tatiller, nakil merkezi anahtar kelimeleri ve programdaki yazılışlar buradan değiştirilir.'],
    ['Haftalık Plan', 'Defter görünümü: her günün görevleri şu sırayla yazılır: kök hücre toplama, kemik iliği toplama, hastane yatış, aşı, sağlık kontrolü, ürün taşıma, kargo. Personel düğmesinden atama yapılır. “Not ekle” ile o güne not yazın; not o günün Çalışma Programı’na (personel seçilirse onun altına, seçilmezse NOTLAR bölümüne) girer.'],
    ['Haftalık Kapanış', 'Her hafta bitince (pazartesi) sıradaki haftayı kapatın: o haftanın personeli seçilmiş görevleri, ek konsültasyonlar ve personeli seçili ajanda notları Görev Kayıtları’na yazılır, İş Yükü ve Taşıma İstatistiği kalıcı olur. Haftalar sırayla kapatılır; personeli seçilmemiş görevler arşive girmez.'],
    ['Görev Kayıtları', 'İş yükü arşivi: Excel’den gelen belge kayıtları, kapatılan haftaların program görevleri (KAYNAK = Program) ve elle eklenenler (KAYNAK = Elle). Programda olmayan bir işi + ile ekleyin.'],
    ['Taşıma Kayıtları', 'TAKİP › Ürün Taşıma › Kayıtlar. Ürün Taşıma Tablosu’ndan gelen belge kayıtları. Yeni taşımalar programdan sayılır ve haftalık kapanışla Görev Kayıtları’na geçer.'],
    ['İş Yükü', 'Personel başına görev sayıları (görev türüne göre), görevli gün, hafta sonu görevli gün ve izin günü; ana gruplar ve aylık tablo. Sayılar Görev Kayıtları’ndan ve henüz kapatılmamış haftalar için programdan canlı gelir.'],
    ['Taşıma İstatistiği', 'Personel başına şehir içi / şehir dışı ürün taşıma, şehir dışı yöntemi (bizzat gitti, kurye karşılama / teslim), karşı şehir ve aylık dağılım. Yurt dışı ürünleri sayılmaz.'],
    ['Veriler ve yedek', 'Veriler yalnızca bu telefonda saklanır. Ayarlar’dan düzenli yedek alın; Excel’den içe aktarma mevcut verinin yerine geçer, önceki veri saklanır ve geri yüklenebilir.'],
    ['Veri Denetimi', 'DONÖR KAYIT VE ARŞİV › Kalite ve Doğrulama › Veri Denetimi bütün kayıtları kurallarla tarar: hata (büyük olasılıkla yanlış: tarih sırası ters, olağan dışı tarih, sıfır tutar, çakışan mesai), uyarı (eksik ya da şüpheli: yöntem, hastane, nakil merkezi, hatalı telefon, aynı donör iki açık süreçte, ilerlemeyen süreç, geciken son izlem işi, donöre bağlanmamış harcama) ve bilgi (aynı ad soyad, yarım kalan gün içi işaret). İlk on bir kural Excel’deki KONTROL sütunudur. Her kuralın neden önemli olduğu yazar; kayda dokununca düzeltileceği sayfa açılır. Kurallar kayıtları değiştirmez. PDF ve Excel rapor alınabilir. Donör formunda olağan dışı tarih kaydı engeller; yeni çıkan tarih sırası hatası, hatalı telefon ve mükerrer kayıt kaydetmeden önce sorulur.'],
    ['Değişiklik Kaydı', 'Her kaydetmede eklenen, silinen ve değişen kayıtlar (donör, son izlem ve gün içi işaretleri, personel atamaları, harcama, ek konsültasyon, mesai, listeler, eşleşme) alan alan; zaman, sayfa, cihaz ve kullanıcı adıyla tutulur. Kullanıcı adını Ayarlar’dan ya da Değişiklik Kaydı sayfasından yazın. Satırlar zincirlenir (her satır öncekinin SHA-256 özetini taşır): biri sonradan silinir ya da değiştirilirse sayfada “bütünlük bozulmuş” görünür. Toplu işlemler (Excel’den içe aktarma, yedekten yükleme) tek satırda özetlenir. Donör sayfasının altında o donörün geçmişi görünür. Kayıt bu cihazdadır; yedekle taşınır, Excel’e aktarılabilir.'],
    ['Donör Kartı', 'DONÖR KAYIT VE ARŞİV › Donör Kartları her donörü bir kez gösterir: donör numarası kişiye özel olduğundan aynı donör numaralı kayıtlar tek kartta. En üstte geçmiş (her adım, durum, kayıt değişikliği, harcama ve eşleşme olayları, tarih sırasıyla); sonra donörün bilgileri (en son süreçten; süreçlerde farklı yazılmış telefon, ikamet, hasta kodu, hastane varsa hepsi), süreç, toplama (periferik, kemik iliği), DLİ ve süreci duran sayıları, harcama ve yemek kartı toplamı, eşleşme tablosundaki bütün kayıtları (talep tarihi, oran, hasta türü ve yaşı, numune, devir, sonuç ve nedeni, personel; donör numarasının ilk 12 rakamı Unit No ile), ardından bütün süreçleri sırayla yer alır: her süreç eşleşmeden arşive adımları, tarihleri, durumu, açıklaması ve personeliyle; en sonuncusu açık gelir. Süzgeçler: birden çok süreç, DLİ, süreçte, süreci durdu, aynı ad başka no, numara sorunu. Donör sayfasındaki “Donör kartı” düğmesiyle ve eşleşme kaydından da açılır; yalnız eşleşme tablosunda olan bağışçının kartı eşleşmeleriyle açılır. Bilgileri değiştirmek için süreç kaydı açılır.'],
    ['Hasta Kartı', 'DONÖR KAYIT VE ARŞİV › Hasta Kartları her hastayı (hasta kodu; büyük/küçük harf ve boşluk fark etmez) bir kez gösterir: donörü ya da donörleri, geçmiş (bütün süreçlerin adımları, durumları, ek konsültasyon ve ek görevleri, harcamaları, eşleşme olayları), hasta bilgileri (hasta türü ve yaşı, eşleşme oranı, hastane, nakil merkezi, yöntem, toplama, DLİ, süreci duran, harcama), eşleşme kaydı ve süreçler. Eşleşme tablosunda hasta kodu olmadığından eşleşme kaydı donörün sürecinden bağlanır (donör numarası ve sağlık kontrolünden ya da toplamadan önceki bir yıl içindeki talep). Donör sayfasında, Donör Kartı’nda ve süreçlerde hasta koduna ya da “Hasta kartı” düğmesine dokununca açılır.'],
    ['Donör numarası: mükerrer ve karışma', 'Donör numarası kişiye özeldir (bir harf ve 14 rakam; eşleşme tablosundaki Unit No bunun ilk 12 rakamıdır). Aynı numaralı kayıtlar aynı donörün süreçleridir (yeniden sürece giriş, DLİ, başka hastaya bağış, farklı yöntemle ikinci toplama): donör sayfasında “Aynı donörün süreçleri” olarak birlikte görünür, Donör Kayıt ve Donör Süreci’nde “2. süreç” gibi yazar, Donör Kartı’nda birleşir. ' +
      'Formda numara yazılınca kayıtlı donör (adı, süreç sayısı, son süreci) ve eşleşme kaydı gösterilir; yeni kayıtta boş ad, telefon ve ikamet kayıtlı donörden doldurulur. Aynı süreç (aynı numara, hasta kodu ve tarihler) ikinci kez kaydedilemez. Numara başka adla kayıtlıysa, aynı ad soyad başka numarayla varsa, numara biçimi yanlışsa ya da boşsa formda uyarı çıkar ve Veri Denetimi’nde görünür. ' +
      'Aynı ad soyadlı ama başka numaralı kayıtlar farklı kişidir: donör sayfasındaki “Kayıtları gör” ile karşılaştırılır, “Farklı kişiler, uyarıyı kapat” ile uyarı kapanır. Karar yalnız uygulamada tutulur, Excel’den içe aktarmada yeni kayıtlara taşınır. Kayıtlar birleştirilmez, silinmez. Veri Denetimi › Düzeltme dosyası yükle ile hazır kararlar (ve açıklama, yöntem, süreç durma tarihi düzeltmeleri) toplu uygulanır: önce gösterilir, onaylayınca uygulanır.'],
    ['Hesap Doğrulama', 'Öz-test: uydurma (gerçek olmayan) donör, harcama ve mesai verileriyle uygulamanın hesapları (aşı ve son izlem tarihleri, donör durumu, iptal·red·erteleme, kontrol notları, harcama toplamları, mesai süreleri, tarih ve biçimler, bütünlük özeti) bu cihazda çalıştırılır; sonuçlar yazılı kurallardan elle çıkarılmış beklenen değerlerle karşılaştırılır. Kayıtlı veriler kullanılmaz. PDF tutanak imza alanlarıyla alınabilir (kurulum doğrulaması).']
  ]; }
  function scrKilavuz() {
    return { title: 'Kılavuz', html: '<div class="page flush">' + groupSeg('arsiv', '/arsiv/kilavuz') + '<div class="card">' + kilavuzMetni().map(function (k) {
      return '<details class="kl"><summary>' + h(k[0]) + '</summary><div>' + h(k[1]) + '</div></details>';
    }).join('') + '</div></div>' };
  }

  /* ---------------- Haftalık Plan (defter) ---------------- */
  var PLAN_RENK = { 1: ['KÖK HÜCRE TOPLAMA', 'p-top'], 2: ['KEMİK İLİĞİ TOPLAMA', 'p-yat'], 3: ['HASTANE YATIŞ', 'p-yat'], 4: ['AŞI', 'p-asi'], 5: ['SAĞLIK KONTROLÜ', 'p-sk'], 6: ['ÜRÜN TAŞIMA', 'p-tas'] };
  function planHPlan() {
    if (ui.weekStart == null) ui.weekStart = DT.weekStart(today);
    var ws = ui.weekStart, a = DT.parts(ws), b = DT.parts(ws + 6);
    var html = '<div class="datebar"><button class="icon" data-act="weekMove" data-v="-7" aria-label="Önceki hafta">' + I.left + '</button><div class="inp center">' + a.d + ' ' + DT.AYLAR[a.m - 1] + ' – ' + b.d + ' ' + DT.AYLAR[b.m - 1] + ' ' + b.y +
      '</div><button class="icon" data-act="weekMove" data-v="7" aria-label="Sonraki hafta">' + I.right + '</button></div>' + (ws !== DT.weekStart(today) ? '<button class="btn sm block" data-act="weekNow" style="margin-bottom:8px">● Bu hafta</button>' : '');
    var sum = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 }, persSum = {};
    for (var k = 0; k < 7; k++) {
      var s = ws + k, p = DT.parts(s);
      var list = pool.filter(function (t) { return t.date === s && DT.gorunur(D[t.i], t) && !(t.slot === 7 && t.yd); })
        .map(function (t) { return { t: t, g: DT.planGroup(D[t.i], t) }; }).sort(function (x, y) { return x.g - y.g || x.t.key - y.t.key; });
      var kargo = pool.some(function (t) { return t.date === s && t.slot === 1 && D[t.i].yd === 1; }) ? DT.kargoFor(state.lists, s) : '';
      var notes = state.planNotlar.filter(function (n) { return n.tarih === s; });
      html += '<div class="nb' + (s === today ? ' today' : '') + '"><div class="nbh' + (holMap[s] ? ' hol' : '') + '"><b>' + DT.GUNLER_B[k] + '</b> ' + pad2(p.d) + '.' + pad2(p.m) + (holMap[s] ? ' · ' + h(holMap[s]) : '') +
        '<span class="grow"></span><span class="tiny">' + list.length + ' görev</span></div>' +
        list.map(function (e) {
          var t = e.t, x = D[t.i], r = PLAN_RENK[e.g]; sum[e.g]++;
          if (t.kind === 'asi' && t.dis) r = ['AŞI TAKİP', 'p-asi'];
          else if (t.kind === 'asi' && x.sabahAksam) r = [asiBirlesik(x, t) ? 'AŞI · S/A' : t.slot >= 9 ? 'AŞI · A' : 'AŞI · S', 'p-asi'];
          var nm = t.slot === 7 ? S(x.d.hastane).replace('PEDİATRİ', 'PED.').replace('ERİŞKİN', 'ERİŞ.') + ' → ' + (x.baslik || x.d.bolge) : DT.planName(x);
          taskSlots(x, t).forEach(function (sl) { var w = x.pers[sl] || '—'; persSum[w] = (persSum[w] || 0) + 1; });
          return '<div class="nbr"><span class="pillx ' + r[1] + '">' + h(r[0]) + (t.kind === 'asi' ? ' ' + t.gun : '') + '</span><span class="grow ellipsis" data-act="donor" data-id="' + h(x.d.id) + '">' + h(nm) + '</span>' + whoBtn(x, t) + '</div>';
        }).join('') + (kargo ? '<div class="nbr"><span class="pillx p-or">KARGO</span><span class="grow">' + h(kargo) + '</span></div>' : '') +
        notes.map(function (n) { return '<div class="nbr note" data-act="pnEdit" data-id="' + h(n.id) + '"><span class="pillx p-grey">NOT</span><span class="grow">' + h(n.not) + '</span><span class="tiny">' + h(n.personel || '—') + '</span></div>'; }).join('') +
        '<button class="nbadd" data-act="pnNew" data-v="' + s + '">' + I.plus + ' Not ekle</button></div>';
    }
    html += '<div class="sec-title">Hafta özeti</div><div class="card pad">' + tbl(['İşlem', 'Görev'], Object.keys(sum).map(function (g) { return [PLAN_RENK[g][0], sum[g]]; })) + '<div class="hr"></div>' +
      tbl(['Personel', 'Görev'], Object.keys(persSum).sort(function (x, y) { return persSum[y] - persSum[x]; }).map(function (n) { return [n === '—' ? 'Atanmamış' : n, persSum[n]]; })) +
      '<div class="note">Notlar o günün Çalışma Programı’na yazılır: personel seçilirse onun altına, seçilmezse NOTLAR bölümüne. Yurt dışı ürün taşıma planda yer almaz.</div></div>';
    return html;
  }
  function pnForm(n, tarih) {
    var isNew = !n;
    n = n || { id: DT.uid(), tarih: tarih, not: '', personel: '' };
    openSheet('<h3>' + (isNew ? 'Not ekle' : 'Notu düzenle') + '</h3><div class="sub">' + h(dateLong(n.tarih)) + '</div><form id="pnform">' +
      '<div class="field"><label>Not</label><textarea class="inp" name="not" rows="2" autocapitalize="characters">' + h(n.not) + '</textarea></div>' +
      '<div class="field"><label>Personel</label><select class="inp" name="personel">' + persOptions(n.personel, '— (NOTLAR) —') + '</select></div>' +
      '<div class="btns">' + (isNew ? '<button type="button" class="btn" data-act="closeSheet">Vazgeç</button>' : '<button type="button" class="btn danger" id="pnDel">Sil</button>') + '<button class="btn pri">Kaydet</button></div></form>');
    var f = $('#pnform');
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var o = { id: n.id, tarih: n.tarih, not: f.not.value.trim(), personel: f.personel.value };
      if (!o.not) { toast('Not yazın'); return; }
      var k = state.planNotlar.findIndex(function (z) { return z.id === n.id; });
      if (k >= 0) state.planNotlar[k] = o; else state.planNotlar.push(o);
      closeSheet(); commit();
    });
    var del = $('#pnDel');
    if (del) del.onclick = function () { state.planNotlar = state.planNotlar.filter(function (z) { return z.id !== n.id; }); closeSheet(); commit(); };
  }

  /* ---------------- Haftalık Kapanış ---------------- */
  function recRow(r) {
    return '<div class="trow"' + (r.id && r.kaynak !== 'Belge' ? ' data-act="gkEdit" data-id="' + h(r.id) + '"' : '') + '><div class="h"><span class="name">' + h(r.personel) + ' · ' + h(r.tur) + '</span><span class="pillx ' +
      (r.kaynak === 'Belge' ? 'p-grey' : r.kaynak === 'Elle' ? 'p-or' : 'p-pri') + '">' + h(DT.fmt(r.tarih)) + '</span></div><div class="small muted">' + h([r.aciklama, r.sehir && !DT.sehirIci(r.sehir) ? r.sehir : '', r.yontem && r.yontem !== 'Şehir içi' ? r.yontem : '', r.kaynak].filter(Boolean).join(' · ')) + '</div></div>';
  }
  function scrKapanis() {
    var k = DT.kesimOf(state), pend = DT.pendingWeeks(state, today);
    var html = '<div class="page flush">' + groupSeg('arsiv', '/arsiv/kapanis');
    if (k == null) {
      html += '<div class="card pad"><h2>Kapanış henüz başlamadı</h2><div class="small muted" style="margin-bottom:12px">Haftalık kapanış, programdaki görevleri (atanan personeliyle) Görev Kayıtları’na aktarır; İş Yükü ve Taşıma İstatistiği kalıcı olur. Excel dosyasından içe aktarırsanız kapanış tarihi oradan gelir.</div>' +
        '<button class="btn pri block" data-act="kpStart">Bu haftadan başlat</button></div>';
      return { title: 'Haftalık Kapanış', html: html + '</div>' };
    }
    html += '<div class="summary">Kapatılan son gün: ' + DT.fmt(k - 1) + ' · ' + (pend.length ? pend.length + ' hafta kapatılmayı bekliyor' : 'kapanış güncel') + '. Haftalar sırayla kapatılır; personeli seçilmemiş görevler arşive girmez.</div>';
    if (!pend.length) return { title: 'Haftalık Kapanış', html: html + '<div class="card">' + emptyBox('Kapanış güncel', 'İçinde bulunduğunuz hafta bitince (pazartesi) kapatılabilir.') + '</div></div>' };
    var w = pend[0], lr = DT.liveRecords(state, D, pool, w.bas, w.son);
    html += '<div class="card pad"><h2>' + DT.fmt(w.bas) + ' – ' + DT.fmt(w.son) + '</h2><div class="small" style="margin-bottom:10px">' + lr.rows.length + ' görev arşive yazılacak' +
      (lr.eksik ? ' · <b style="color:var(--red)">' + lr.eksik + ' görevde personel seçilmemiş</b>' : '') + '</div>' +
      '<div class="btns">' + (lr.eksik ? '<button class="btn" data-act="kpWeek" data-v="' + DT.weekStart(w.bas) + '">Personel ata</button>' : '') + '<button class="btn pri" data-act="kpClose">Haftayı kapat</button></div></div>' +
      '<div class="card">' + (lr.rows.length ? lr.rows.map(recRow).join('') : emptyBox('Bu haftada personeli seçili görev yok')) + '</div>';
    if (pend.length > 1) html += '<div class="note" style="margin:8px 4px">Sırada bekleyen: ' + pend.slice(1).map(function (p) { return DT.fmtShort(p.bas) + '–' + DT.fmtShort(p.son); }).join(', ') + '</div>';
    return { title: 'Haftalık Kapanış', html: html + '</div>' };
  }

  /* ---------------- Görev Kayıtları ---------------- */
  function gkFiltered() {
    return state.gorevKayit.filter(function (r) {
      return (!ui.gkP || eqi(r.personel, ui.gkP)) && (!ui.gkY || DT.year(r.tarih) === +ui.gkY) && (!ui.gkT || r.tur === ui.gkT) && (!ui.gkK || r.kaynak === ui.gkK);
    });
  }
  function recYears(list) { var y = {}; list.forEach(function (r) { if (r.tarih != null) y[DT.year(r.tarih)] = 1; }); return Object.keys(y).sort().reverse(); }
  function selY(key, list) { return '<select class="inp" data-ui="' + key + '"><option value="">Tüm yıllar</option>' + recYears(list).map(function (y) { return '<option' + (String(ui[key]) === y ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select>'; }
  function scrGorev() {
    var rows = gkFiltered(), by = {};
    rows.forEach(function (r) { by[r.kaynak] = (by[r.kaynak] || 0) + 1; });
    var html = '<div class="page flush">' + groupSeg('arsiv', '/arsiv/gorev') +
      '<div class="toolbar"><select class="inp" data-ui="gkP">' + persOptions(ui.gkP, 'Tüm personel') + '</select>' + selY('gkY', state.gorevKayit) + '</div>' +
      '<div class="toolbar"><select class="inp" data-ui="gkT"><option value="">Tüm görev türleri</option>' + (state.lists.isTuru || DT.IS_TURU).map(function (t) { return '<option' + (t === ui.gkT ? ' selected' : '') + '>' + h(t) + '</option>'; }).join('') + '</select>' +
      '<select class="inp" data-ui="gkK"><option value="">Tüm kaynaklar</option>' + ['Belge', 'Program', 'Elle'].map(function (t) { return '<option' + (t === ui.gkK ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></div>' +
      '<div class="summary">Toplam ' + rows.length + ' kayıt · ' + Object.keys(by).map(function (k) { return k.toLocaleLowerCase('tr-TR') + ' ' + by[k]; }).join(' · ') + '. Programda olmayan işi + ile elle ekleyin.</div>' +
      '<div class="card">' + (rows.length ? rows.slice().sort(function (a, b) { return b.tarih - a.tarih; }).slice(0, ui.gkLimit || 100).map(recRow).join('') : emptyBox('Kayıt yok')) + '</div>' +
      (rows.length > (ui.gkLimit || 100) ? '<button class="btn block" data-act="gkMore">Daha fazla göster</button>' : '') +
      '<button class="fab" data-act="gkNew" aria-label="Kayıt ekle">' + I.plus + '</button></div>';
    return { title: 'Görev Kayıtları', html: html };
  }
  function gkForm(r) {
    var isNew = !r;
    r = r || { id: DT.uid(), tarih: today, personel: '', tur: '', aciklama: '', kaynak: 'Elle' };
    openSheet('<h3>' + (isNew ? 'Görev kaydı ekle' : 'Görev kaydı') + '</h3><form id="gkform"><div class="grid2">' +
      '<div class="field"><label>Tarih</label><input class="inp" type="date" name="tarih" value="' + DT.iso(r.tarih) + '" required></div>' +
      '<div class="field"><label>Personel</label><select class="inp" name="personel" required>' + persOptions(r.personel, '— seçin —') + '</select></div></div>' +
      '<div class="field"><label>Görev türü</label><select class="inp" name="tur" required>' + listOptions(state.lists.isTuru || DT.IS_TURU, r.tur) + '</select></div>' +
      '<div class="field"><label>Açıklama</label><input class="inp" name="aciklama" value="' + h(r.aciklama) + '"></div>' +
      '<div class="btns">' + (isNew ? '<button type="button" class="btn" data-act="closeSheet">Vazgeç</button>' : '<button type="button" class="btn danger" id="gkDel">Sil</button>') + '<button class="btn pri">Kaydet</button></div></form>');
    var f = $('#gkform');
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var o = Object.assign({}, r, { tarih: DT.fromIso(f.tarih.value), personel: f.personel.value, tur: f.tur.value, aciklama: f.aciklama.value.trim() });
      if (o.tarih == null || !o.personel || !o.tur) { toast('Tarih, personel ve tür seçin'); return; }
      var k = state.gorevKayit.findIndex(function (z) { return z.id === r.id; });
      if (k >= 0) state.gorevKayit[k] = o; else state.gorevKayit.push(o);
      closeSheet(); commit(); toast('Kaydedildi');
    });
    var del = $('#gkDel');
    if (del) del.onclick = function () { state.gorevKayit = state.gorevKayit.filter(function (z) { return z.id !== r.id; }); closeSheet(); commit(); toast('Silindi'); };
  }

  /* ---------------- Taşıma Kayıtları ---------------- */
  function scrTasimaKayit() {
    var rows = state.tasimaKayit.filter(function (t) { return (!ui.tkrP || eqi(t.personel, ui.tkrP)) && (!ui.tkrY || DT.year(t.tarih) === +ui.tkrY); });
    var html = '<div class="page flush">' + groupSeg('arsiv', '/arsiv/tasima') + '<div class="toolbar"><select class="inp" data-ui="tkrP">' + persOptions(ui.tkrP, 'Tüm personel') + '</select>' + selY('tkrY', state.tasimaKayit) + '</div>' +
      '<div class="summary">' + rows.length + ' belge kaydı. Yeni taşımalar programdan sayılır ve haftalık kapanışla Görev Kayıtları’na geçer.</div><div class="card">' +
      (rows.length ? rows.slice().sort(function (a, b) { return b.tarih - a.tarih; }).slice(0, ui.tkrLimit || 100).map(function (t) {
        return '<div class="trow"><div class="h"><span class="name">' + h(t.personel) + ' · ' + h(t.nereden) + ' → ' + h(t.nereye) + '</span><span class="pillx ' + (fold(t.kapsam).indexOf('dış') >= 0 || fold(t.kapsam).indexOf('dis') >= 0 ? 'p-tas' : 'p-grey') + '">' + DT.fmt(t.tarih) + '</span></div>' +
          '<div class="small muted">' + h([t.kapsam, t.yon, t.sehir, t.yontem, t.ekip ? 'Ekip: ' + t.ekip : '', t.not].filter(Boolean).join(' · ')) + '</div></div>';
      }).join('') : emptyBox('Taşıma kaydı yok', 'Excel dosyasından içe aktarınca gelir.')) + '</div>' +
      (rows.length > (ui.tkrLimit || 100) ? '<button class="btn block" data-act="tkrMore">Daha fazla göster</button>' : '') + '</div>';
    return { title: 'Taşıma Kayıtları', html: html };
  }

  /* ---------------- İş Yükü ve Taşıma İstatistiği ---------------- */
  function periodBar(key) {
    var ys = recYears(state.gorevKayit.concat(state.tasimaKayit)); if (ys.indexOf(String(DT.year(today))) < 0) ys.unshift(String(DT.year(today)));
    if (ui[key + 'Y'] == null) ui[key + 'Y'] = String(DT.year(today));
    return '<div class="toolbar"><select class="inp" data-ui="' + key + 'Y"><option value="">Tüm dönem</option>' + ys.map(function (y) { return '<option' + (ui[key + 'Y'] === y ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select>' +
      '<select class="inp" data-ui="' + key + 'M"><option value="">Tüm yıl</option>' + DT.AYLAR.map(function (a, i) { return '<option value="' + (i + 1) + '"' + (String(ui[key + 'M']) === String(i + 1) ? ' selected' : '') + '>' + a + '</option>'; }).join('') + '</select></div>';
  }
  function periodOf(key) {
    if (ui[key + 'Y'] == null) ui[key + 'Y'] = String(DT.year(today));
    var y = ui[key + 'Y'], m = ui[key + 'M'];
    if (!y) return { from: 0, to: 99999, label: 'tüm dönem', y: null };
    y = +y; if (m) return { from: DT.serial(y, +m, 1), to: DT.serial(y, +m + 1, 1) - 1, label: DT.AYLAR[m - 1] + ' ' + y, y: y };
    return { from: DT.serial(y, 1, 1), to: DT.serial(y, 12, 31), label: String(y), y: y };
  }
  function monthTable(recsByPers, y) {
    return tbl(['Personel'].concat(DT.AYLAR.map(function (a) { return a.slice(0, 3); })).concat(['Toplam']), recsByPers.map(function (r) {
      var c = DT.AYLAR.map(function (a, i) { return r.ay[y + '-' + pad2(i + 1)] || 0; });
      return [r.ad].concat(c).concat([c.reduce(function (s0, v) { return s0 + v; }, 0)]);
    }));
  }
  function arsivCard(ad) {
    return '<div class="card pad" style="margin:0 12px 10px"><div class="small"><b>' + h(ad) + ' boş.</b> Excel’deki geçmiş kayıtlar uygulamaya alınmamış; şu an yalnızca programdaki görevler sayılıyor. ' +
      'Excel tablonuzdan yalnızca arşivi (Görev ve Taşıma Kayıtları, kapanış tarihi) alabilirsiniz; donörler ve diğer bilgiler değişmez.</div>' +
      '<button class="btn pri block" data-act="arsivAl" style="margin-top:10px">' + I.up + 'Excel’deki geçmiş kayıtları al</button></div>';
  }
  function arsivYukle(buf, name) {
    busy(true, 'Kayıtlar okunuyor…');
    XLSXIO.importWorkbook(buf, window.DT_DEFAULT_LISTS).then(function (res) {
      busy(false);
      var ex = res.state;
      confirmSheet('Geçmiş kayıtları al', name + '\n\n' + ex.gorevKayit.length + ' görev kaydı · ' + ex.tasimaKayit.length + ' taşıma kaydı' +
        (ex.kapanis.kesim != null ? ' · kapanış ' + DT.fmt(ex.kapanis.kesim) : '') + '\n\nUygulamadaki kayıtlarla birleştirilir (aynısı iki kez girmez). Donörler, personel seçimleri ve diğer bilgiler değişmez.', 'Al', false, function () {
        var r = DT.mergeArchive(state, ex);
        commit(); toast(r.gorev + ' görev, ' + r.tasima + ' taşıma kaydı eklendi');
      });
    }).catch(function (e) { busy(false); toast('Okunamadı: ' + e.message); });
  }
  /* ================= DONÖR HARCAMA ================= */
  function tl(v, dec) {
    if (v == null || isNaN(v)) return '–';
    return (+v).toLocaleString('tr-TR', { minimumFractionDigits: dec ? 2 : 0, maximumFractionDigits: dec ? 2 : 0 }) + ' ₺';
  }
  function kisaTL(v) { return v >= 1e6 ? (v / 1e6).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' Mn' : v >= 1e3 ? Math.round(v / 1e3) + ' B' : String(Math.round(v)); }
  var HRCH = { fmt: kisaTL, tip: tl, full: true };
  function degisim(a, b) { return b ? ((a / b - 1) >= 0 ? '+' : '') + pct(a / b - 1) : '–'; }
  // Donör sayfası: Excel'deki "Donör Harcama" satırının bilgileri + harcama kalemleri
  function hrDonorSection(x) {
    if (personelMi()) return '';   // Personel görünümünde mali bilgi yok
    var mine = hrows.filter(function (o) { return o.x === x; }).sort(function (a, b) { return (b.r.tarih || 0) - (a.r.tarih || 0); });
    var hh = x.h, yillar = Object.keys(hh.yil).sort();
    var html = '<div class="sec-title">Harcama bilgileri</div><div class="card pad hrcard">';
    if (mine.length) {
      html += '<div class="hrtop"><div><div class="hrsum">' + tl(hh.toplam, true) + '</div><div class="small muted">Toplam harcama · ' + mine.length + ' kalem</div></div>' +
        (yillar.length ? '<div class="hryil">' + yillar.map(function (y) { return '<div><b>' + tl(hh.yil[y]) + '</b><span>' + y + '</span></div>'; }).join('') + '</div>' : '') + '</div>' +
        '<div class="hrkat">' + HR.KATEGORI.map(function (k) {
          return '<div' + (hh.kat[k] ? '' : ' class="sifir"') + '><span>' + h(k) + '</span><b>' + (hh.kat[k] ? tl(hh.kat[k], true) : '–') + '</b></div>';
        }).join('') + '<div><span>Toplam</span><b>' + tl(hh.toplam, true) + '</b></div></div>';
    } else html += '<div class="small muted" style="margin-bottom:8px">Bu donör için harcama girilmemiş.</div>';
    var bilgi = [['İl', hh.il || '–'], ['Konum', hh.konum], ['Ulaşım türü', hh.ulasim || '–'], ['Refakatçi', hh.refakatci || (mine.length ? 'Bilgi yok' : '–')],
      ['Konaklama', hh.gece ? hh.gece + ' gece' : '–'], ['Durum grubu', hh.grup]];
    html += '<div class="hrbilgi">' + bilgi.map(function (b) { return '<div><span>' + h(b[0]) + '</span><b>' + h(b[1]) + '</b></div>'; }).join('') + '</div>';
    if (mine.length) {
      html += '<div class="hrbas">Harcama kalemleri</div>' + mine.map(function (o) {
        var r = o.r;
        return '<button class="hrrow" data-act="hrEdit" data-id="' + h(r.id) + '"><span class="grow"><b>' + h(r.detay) + '</b><span class="small muted"><br>' + h(DT.fmt(r.tarih)) + ' · ' + h(r.kategori) +
          (r.refakatci ? ' · refakatçi ' + h(r.refakatci.toLocaleLowerCase('tr-TR')) : '') + (r.gece ? ' · ' + r.gece + ' gece' : '') + (r.not ? ' · ' + h(r.not) : '') + '</span></span><b class="amt">' + tl(r.tutar, true) + '</b></button>';
      }).join('');
    }
    html += '<button class="btn block" data-act="hrNew" data-donor="' + h(x.d.id) + '" style="margin-top:10px">' + I.plus + 'Harcama ekle</button>';
    var yk = yrows.filter(function (o) { return o.x === x; }).sort(function (a, b) { return b.r.tarih - a.r.tarih || S(b.r.saat).localeCompare(S(a.r.saat)); });
    if (yk.length) {
      html += '<div class="hrbas">Yemek kartı · ' + tl(x.yk.toplam, true) + ' · ' + yk.length + ' yükleme</div><div class="hrkat">' + YK.ASAMA.filter(function (a) { return x.yk.asama[a]; }).map(function (a) {
        return '<div><span>' + h(a) + '</span><b>' + tl(x.yk.asama[a], true) + '</b></div>'; }).join('') + '</div>' + yk.map(ykSatir).join('');
    }
    return html + '</div>';
  }
  function hrForm(o) {
    o = o || {};
    var r = o.id ? (state.harcama || []).filter(function (z) { return z.id === o.id; })[0] : null;
    var cur = r || { tarih: today, detay: 'Uçak bileti', donorId: o.donor || null, refakatci: '', gece: null, not: '', tutar: '' };
    var donors = D.filter(function (x) { return S(x.d.hk) || S(x.d.ad); }).sort(function (a, b) { return (b.d.top || b.d.sk || 0) - (a.d.top || a.d.sk || 0); });
    var opts = '<option value="">— donör seçin —</option>' + (r && !r.donorId ? '<option value="" selected>' + h(r.ad || 'Eşleşmeyen') + ' (eşleşmedi)</option>' : '') +
      donors.map(function (x) { return '<option value="' + h(x.d.id) + '"' + (x.d.id === cur.donorId ? ' selected' : '') + '>' + h([x.d.ad, x.d.hk].filter(Boolean).join(' · ')) + (x.d.top != null ? ' · ' + DT.fmt(x.d.top) : '') + '</option>'; }).join('');
    var konak = function (det) { var t = HR.tur(det); return t && t[1] === 'Konaklama'; };
    openSheet('<h3>' + (r ? 'Harcamayı düzenle' : 'Harcama ekle') + '</h3><form id="hrform">' +
      '<div class="field"><label>Donör</label><select class="inp" name="donor">' + opts + '</select></div>' +
      '<div class="row" style="gap:8px"><div class="field grow"><label>Tarih</label><input class="inp" type="date" name="tarih" value="' + h(cur.tarih != null ? DT.iso(cur.tarih) : '') + '"></div>' +
      '<div class="field grow"><label>Tutar (₺)</label><input class="inp" type="number" inputmode="decimal" step="0.01" min="0" name="tutar" value="' + h(cur.tutar === '' ? '' : cur.tutar) + '" placeholder="0,00"></div></div>' +
      '<div class="field"><label>Harcama türü</label><select class="inp" name="detay">' + HR.TURLER.map(function (t) {
        return '<option value="' + h(t[0]) + '"' + (t[0] === cur.detay ? ' selected' : '') + '>' + h(t[0]) + (t[1] !== t[0] ? ' · ' + h(t[1]) : '') + '</option>'; }).join('') + '</select>' +
      '<div class="hint" id="hrKalem"></div></div>' +
      '<div id="hrKonak"' + (konak(cur.detay) ? '' : ' hidden') + '><div class="row" style="gap:8px"><div class="field grow"><label>Refakatçi</label><select class="inp" name="refakatci">' +
        [['', 'Bilinmiyor'], ['VAR', 'Var'], ['YOK', 'Yok']].map(function (v) { return '<option value="' + v[0] + '"' + (S(cur.refakatci) === v[0] ? ' selected' : '') + '>' + v[1] + '</option>'; }).join('') + '</select></div>' +
        '<div class="field grow"><label>Gece</label><input class="inp" type="number" min="0" step="1" name="gece" value="' + h(cur.gece || '') + '"></div></div></div>' +
      '<div class="field"><label>Not</label><input class="inp" name="not" value="' + h(cur.not || '') + '" placeholder="isteğe bağlı"></div>' +
      '<div class="btns">' + (r ? '<button type="button" class="btn danger" id="hrDel">Sil</button>' : '<button type="button" class="btn" data-act="closeSheet">Vazgeç</button>') +
      '<button class="btn pri">Kaydet</button></div></form>');
    var f = $('#hrform');
    var upd = function () { var t = HR.tur(f.detay.value); $('#hrKalem').textContent = t ? t[3] + (t[2] ? ' · ' + t[2] : '') : ''; $('#hrKonak').hidden = !konak(f.detay.value); };
    f.detay.addEventListener('change', upd); upd();
    if (r) $('#hrDel').onclick = function () {
      confirmSheet('Harcamayı sil', r.detay + ' · ' + DT.fmt(r.tarih) + ' · ' + tl(r.tutar, true), 'Sil', true, function () {
        state.harcama = state.harcama.filter(function (z) { return z.id !== r.id; }); commit(); toast('Harcama silindi');
      });
    };
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var tutar = parseFloat(String(f.tutar.value).replace(',', '.')), tarih = DT.fromIso(f.tarih.value);
      if (!f.donor.value && !(r && !r.donorId)) { toast('Donör seçin'); return; }
      if (tarih == null) { toast('Tarih seçin'); return; }
      if (!(tutar > 0)) { toast('Tutar girin'); return; }
      var x = byId[f.donor.value];
      var nw = HR.yeni({ id: r ? r.id : null, tarih: tarih, detay: f.detay.value, tutar: tutar, donorId: f.donor.value || null, ad: x ? x.d.ad : (r ? r.ad : ''),
        refakatci: f.refakatci.value, gece: f.gece.value, not: f.not.value.trim(), sira: r ? r.sira : null });
      if (r) state.harcama = state.harcama.map(function (z) { return z.id === r.id ? nw : z; }); else state.harcama.push(nw);
      closeSheet(); commit(); toast(r ? 'Harcama kaydedildi' : 'Harcama eklendi · ' + tl(tutar, true));
    });
  }
  function hrImport(buf, name) {
    busy(true, 'Harcamalar okunuyor…');
    HR.importWorkbook(buf, state).then(function (res) {
      busy(false);
      var rp = res.rapor, toplam = res.harcama.reduce(function (a, r) { return a + r.tutar; }, 0);
      confirmSheet('Excel’den harcamaları al', name + '\n\n' + rp.satir + ' harcama satırı · ' + tl(toplam, true) + '\n' + rp.eslesen + ' satır donöre bağlandı' +
        (rp.eslesmeyen ? ' · ' + rp.eslesmeyen + ' satır Excel’de de eşleşmemiş' : '') + (rp.donorBulunamadi ? '\n' + rp.donorBulunamadi + ' Excel donörü uygulamada bulunamadı.' : '') +
        (state.harcama.length ? '\n\nUygulamadaki ' + state.harcama.length + ' harcama silinip yerine bunlar yüklenecek.' : ''), 'Al', !!state.harcama.length, function () {
        state.harcama = res.harcama; state.ilEslesme = Object.assign({}, state.ilEslesme || {}, res.ilEslesme);
        commit(); toast(rp.satir + ' harcama alındı');
      });
    }).catch(function (e) { busy(false); toast('Okunamadı: ' + e.message); });
  }
  function hrToolbar(cur) {
    return groupSeg('harcama', cur);
  }
  var HR_TABS = [['ozet', 'Özet'], ['ulasim', 'Kategori · Ulaşım'], ['donor', 'Donörler'], ['sehir', 'Şehir'], ['aylik', 'Aylık'], ['yillar', 'Yıl karşılaştırma']];
  function scrHarcama() {
    var card = function (t, inner, note) { return '<div class="card pad"><h2>' + h(t) + '</h2>' + inner + (note ? '<div class="note">' + h(note) + '</div>' : '') + '</div>'; };
    var kpi = function (n, l, s2) { return '<div class="kpi"><div class="n">' + h(n) + '</div><div class="l">' + h(l) + '</div>' + (s2 ? '<div class="l" style="margin-top:4px">' + h(s2) + '</div>' : '') + '</div>'; };
    var html = '<div class="page flush">' + hrToolbar('/harcama');
    if (!hrows.length) {
      return { title: 'Harcama Dashboard', html: html + '<div class="page">' + emptyBox('Harcama kaydı yok', 'Harcama Kayıtları’ndan harcama ekleyin ya da Excel’den (Donor_Harcama_Dashboard) alın.') +
        '<button class="btn pri block" data-act="hrImportPick" style="margin-top:10px">' + I.up + 'Excel’den harcamaları al</button></div></div>' };
    }
    var R = HR.dashboard(state, D, hrows, { yil: ui.hrYil, today: today }), Y = R.Y, P = R.P, ay = DT.AYLAR[R.ayMax - 1];
    var tab = ui.hrTab || 'ozet';
    html += '<div class="seg sub">' + HR_TABS.map(function (t) { return '<button class="' + (tab === t[0] ? 'on' : '') + '" data-act="hrTab" data-v="' + t[0] + '">' + h(t[1]) + '</button>'; }).join('') + '</div>' +
      '<div class="toolbar"><select class="inp" data-ui="hrYil" style="flex:none;width:auto">' + R.yillar.map(function (y) { return '<option value="' + y + '"' + (y === Y ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select>' +
      '<span class="small muted grow">Karşılaştırma: ' + Y + ' ve ' + P + (R.ayMax < 12 ? ' · aynı dönem Ocak–' + ay : '') + '</span>' +
      '<button class="btn" data-act="hrExport" style="flex:none">' + I.down + 'Excel</button><button class="btn" data-act="rpAc" data-v="harcama" style="flex:none">' + I.doc + 'Rapor</button></div>';
    var K = HR.KATEGORI, ulTbl = function (U) {
      return tbl(['Ulaşım türü', 'Harcama', 'Bilet / fiş', 'Ortalama', 'Pay'], U.rows.map(function (u) { return [u.ad, tl(u.tutar), u.adet, tl(u.ort), pct(u.pay)]; }), ['Toplam', tl(U.tutar), U.adet, tl(U.ort), pct(1)]);
    };
    if (tab === 'ozet') {
      html += '<div class="kpis">' + kpi(num(R.toplamDonor), 'Toplam donör', R.sehirIci + ' şehir içi · ' + R.sehirDisi + ' şehir dışı') +
        kpi(num(R.toplamaYapilan), 'Toplama yapılan', pct(R.toplamaYapilan / (R.toplamDonor || 1)) + ' başarı · ' + R.planli + ' planlı') +
        kpi(num(R.duran), 'Süreci duran', pct(R.duran / (R.toplamDonor || 1)) + ' oran') +
        kpi(tl(R.toplam), 'Toplam harcama', R.yilTablo.map(function (y) { return y.yil + ': ' + tl(y.toplam); }).join(' · ')) +
        kpi(tl(R.donorBasi), 'Donör başı ort.', R.harcamaliDonor + ' donöre harcama yapıldı') +
        kpi(num(R.refakatciliDonor), 'Refakatçili donör', 'Ort. ' + tl(R.refakatciOrt) + ' harcama') + '</div>';
      html += card('Yıllara göre harcama', barChart(R.yilTablo.map(function (y) { return String(y.yil); }), K.map(function (k) { return R.yilTablo.map(function (y) { return y.kat[k]; }); }),
        ['#2F6FB0', '#A3262A', '#B7791F', '#7350B8', '#8a8f98'], K, HRCH) +
        tbl(['Yıl'].concat(K, ['Toplam', 'Satır', 'Harcamalı donör', 'Donör başı']), R.yilTablo.map(function (y) {
          return [String(y.yil)].concat(K.map(function (k) { return tl(y.kat[k]); }), [tl(y.toplam), y.satir, y.donor, tl(y.ort)]); }),
          ['Toplam'].concat(K.map(function (k) { return tl(R.katToplam[k]); }), [tl(R.toplam), hrows.length, R.harcamaliDonor, tl(R.donorBasi)])) +
        tbl(['Kategori payı'].concat(K), [['Pay'].concat(K.map(function (k) { return pct(R.katToplam[k] / (R.toplam || 1)); }))]),
        R.yillar.indexOf(P) >= 0 ? Y + ' (Oca–' + ay + ') harcaması, ' + P + '’in aynı dönemine göre ' + degisim(R.gY.toplam, R.gPa.toplam) + ' değişti.' : '');
      if (R.eslesmeyen.length) html += card('Eşleşmeyen harcama', '<div class="small">' + R.eslesmeyen.length + ' harcama satırı (' + tl(R.eslesmeyenTutar, true) + ') bir donöre bağlı değil; toplamlara dahil, donör analizlerine dahil değil.</div>' +
        '<button class="btn block" data-act="goto" data-h="/harcama/kayitlar" style="margin-top:8px" onclick="window.__hrEs=1">Eşleşmeyenleri göster</button>');
      html += card('Süreç durumu', tbl(['Durum', 'Donör', 'Pay', 'Harcama'], R.durum.map(function (d) { return [d.ad, d.n, pct(d.pay), tl(d.tutar)]; }),
        ['Toplam', R.toplamDonor, pct(1), tl(R.durum.reduce(function (a, d) { return a + d.tutar; }, 0))]));
      html += card('Yöntem ve hastane', tbl(['Yöntem / hastane', 'Donör', 'Toplama', 'Başarı', 'Harcama'], R.yontem.concat(R.hastane).map(function (r) { return [r.ad, r.n, r.top, pct(r.basari), tl(r.tutar)]; })));
      html += card('DLİ bağışçıları', dliKart(Y), 'AÇIKLAMA’sında DLİ yazan kayıtlar; harcama ve yemek kartı birlikte.');
    } else if (tab === 'ulasim') {
      html += card('Ulaşım türü ve harcama dağılımı', ulTbl(R.ulasim), 'Şahsi araç = akaryakıt + otopark giderleri.');
      html += card(Y + ' harcama türleri', tbl(['Tür', 'Kategori', P + ' tutar', P + ' adet', Y + ' tutar', Y + ' adet', P + ' Oca–' + ay, 'Değişim'], R.turler.map(function (t) {
        return [t.ad, t.kat, tl(t.p.tutar), t.p.adet, tl(t.y.tutar), t.y.adet, tl(t.pa.tutar), degisim(t.y.tutar, t.pa.tutar)]; })), 'Değişim: ' + Y + ' / ' + P + ' aynı dönem (Ocak–' + ay + ') − 1.');
      var C = R.ceyrek;
      html += card('Çeyreklik harcama', barChart(C.map(function (q) { return q.ad.replace('. Çeyrek', '. Ç'); }), [C.map(function (q) { return q.p.toplam; }), C.map(function (q) { return q.y.toplam; })], ['#A9B7C6', '#A3262A'], [String(P), String(Y)], HRCH) +
        tbl(['Çeyrek', P + ' ulaşım*', P + ' konaklama', P + ' yemek', P + ' toplam', Y + ' toplam'], C.map(function (q) { return [q.ad, tl(q.p.ulasim), tl(q.p.konaklama), tl(q.p.yemek), tl(q.p.toplam), tl(q.y.toplam)]; })), '* Ulaşım, akaryakıt / otopark dahil.');
    } else if (tab === 'donor') {
      html += card('Refakatçi analizi (harcaması olan donörler)', tbl(['Refakatçi', 'Donör', 'Toplam', 'Donör başı', 'Ort. ulaşım', 'Ort. konaklama', 'Ort. yemek', 'Ort. gece'], R.refakatci.map(function (f) {
        return [f.ad, f.n, tl(f.toplam), tl(f.ort), tl(f.ulasim), tl(f.konaklama), tl(f.yemek), (Math.round(f.gece * 100) / 100).toLocaleString('tr-TR')]; })),
        R.refakatci[1].ort ? 'Refakatçili donörün ortalama harcaması refakatçisize göre ' + (R.refakatci[0].ort / R.refakatci[1].ort).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' kat.' : '');
      html += card('En yüksek harcamalı 10 donör', R.top10.map(function (x, i) {
        return '<button class="hrrow" data-act="donor" data-id="' + h(x.d.id) + '"><span class="rank">' + (i + 1) + '</span><span class="grow"><b>' + h(x.d.ad) + '</b><span class="small muted"><br>' + h(x.d.ikamet || '') +
          (x.h.ulasim ? ' · ' + h(x.h.ulasim) : '') + (x.h.refakatci === 'Var' ? ' · refakatçili' : '') + '</span></span><b class="amt">' + tl(x.h.toplam) + '</b></button>'; }).join(''));
      html += '<button class="btn block" data-act="goto" data-h="/harcama/donorler" style="margin:0 12px 12px">Bütün donörlerin harcaması</button>';
    } else if (tab === 'sehir') {
      html += card('Şehir içi (' + DT.ilAd() + ') ve şehir dışı', tbl(['Konum', 'Donör', 'Toplama', 'Başarı', 'Harcamalı', 'Toplam', 'Donör başı', 'Refakatçili', 'Pay'], R.konum.map(function (k) {
        return [k.ad, k.n, k.top, pct(k.basari), k.harcamali, tl(k.tutar), tl(k.ort), k.refakatcili, pct(k.pay)]; })) +
        tbl(['Konum', 'Ort. ulaşım', 'Ort. konaklama', 'Ort. yemek', 'Ort. akaryakıt', 'Ort. gece'], R.konum.map(function (k) {
          return [k.ad, tl(k.ortUlasim), tl(k.ortKonaklama), tl(k.ortYemek), tl(k.ortAkaryakit), (Math.round(k.ortGece * 100) / 100).toLocaleString('tr-TR')]; })),
        'Şehir içi = ikamet ili ' + DT.ilAd() + '. ' + (R.konum[0].ort ? 'Şehir dışı bağışçının ortalama harcaması şehir içine göre ' + (R.konum[1].ort / R.konum[0].ort).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' kat.' : ''));
      html += '<div class="kpis">' + kpi(tl(R.disUlasim), 'Şehir dışı ulaşım*') + kpi(tl(R.disKonaklama), 'Şehir dışı konaklama') + kpi(num(R.disHarcamali), 'Harcamalı şehir dışı donör') + '</div>';
      html += card('Şehir dışı · yıllara göre', tbl(['Yıl', 'Harcamalı donör', 'Ulaşım', 'Akaryakıt / otopark'], R.disYil.map(function (y) { return [String(y.yil), y.donor, tl(y.ulasim), tl(y.akaryakit)]; })) + ulTbl(R.disUlasimTur),
        '* Ulaşım toplamına şahsi araç (akaryakıt / otopark) giderleri dahildir.');
      html += card('Şehir dışı iller · donör ve başarı', tbl(['İl', 'Donör', 'Toplama', 'Başarı', 'Harcama', 'Donör başı'], R.iller.map(function (r) { return [r.il, r.n, r.top, pct(r.basari), tl(r.tutar), tl(r.ort)]; })));
      html += card('İllere göre ulaşım + konaklama', tbl(['İl', 'Harcamalı donör', 'Ulaşım*', 'Konaklama', 'Toplam'], R.illerMaliyet.map(function (r) { return [r.il, r.harcamali, tl(r.ulasim), tl(r.konaklama), tl(r.ulasim + r.konaklama)]; })));
      var KY = R.konumYil, satir = [['Donör kaydı (SK yılı)', 'kayit', 0], ['Toplama yapılan', 'top', 0], ['Toplam harcama', 'toplam', 1], ['Harcama satırı', 'satir', 0], ['Harcamalı donör', 'donor', 0],
        ['Donör başı', 'ort', 1], ['Ulaşım*', 'ulasim', 1], ['Konaklama', 'konaklama', 1], ['Yemek', 'yemek', 1], ['Donör başı ulaşım', 'dbUlasim', 1], ['Donör başı konaklama', 'dbKonaklama', 1], ['Donör başı yemek', 'dbYemek', 1], ['Yıl içindeki payı', 'pay', 2]];
      KY.forEach(function (k) {
        html += card(k.ad + ' · yıllara göre', tbl(['Gösterge', String(P), String(Y), P + ' Oca–' + ay, 'Değişim'], satir.map(function (s2) {
          var f = s2[2] === 1 ? tl : s2[2] === 2 ? pct : num;
          return [s2[0], f(k.p[s2[1]]), f(k.y[s2[1]]), f(k.pa[s2[1]]), s2[2] === 2 ? (((k.y[s2[1]] - k.pa[s2[1]]) * 100) >= 0 ? '+' : '') + ((k.y[s2[1]] - k.pa[s2[1]]) * 100).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' puan' : degisim(k.y[s2[1]], k.pa[s2[1]])]; })));
      });
    } else if (tab === 'aylik') {
      html += card('Aylık harcama · ' + P + ' ve ' + Y, barChart(DT.AYLAR.map(function (a) { return a.slice(0, 3); }), [R.aylik.map(function (m) { return m.p; }), R.aylik.map(function (m) { return m.y; })], ['#A9B7C6', '#A3262A'], [String(P), String(Y)], HRCH) +
        tbl(['Ay', String(P), String(Y), 'Değişim'], R.aylik.map(function (m, i) { return [m.ad, tl(m.p), i < R.ayMax ? tl(m.y) : '–', i < R.ayMax ? degisim(m.y, m.p) : '']; }),
          ['Toplam', tl(R.aylik.reduce(function (a, m) { return a + m.p; }, 0)), tl(R.aylik.reduce(function (a, m) { return a + m.y; }, 0)), '']), Y + ' verisi ' + ay + ' sonuna kadar.');
    } else if (tab === 'yillar') {
      var g = [['Toplam harcama', 'toplam', 1], ['Harcama satırı', 'satir', 0], ['Harcamalı donör', 'donor', 0], ['Donör başı ortalama', 'ort', 1], ['En yüksek donör harcaması', 'enYuksek', 1],
        ['Ulaşım (akaryakıt dahil)', 'ulasim', 1], ['Konaklama', 'konaklama', 1], ['Yemek', 'yemek', 1], ['Donör başı ulaşım', 'dbUlasim', 1], ['Donör başı konaklama', 'dbKonaklama', 1], ['Donör başı yemek', 'dbYemek', 1],
        ['Ulaşımın payı', 'payUlasim', 2], ['Konaklamanın payı', 'payKonaklama', 2], ['Şehir dışı bağışçı payı', 'payDis', 2], ['Ortalama uçak bileti', 'ucak', 1], ['Ortalama otobüs bileti', 'otobus', 1],
        ['Ortalama konaklama fişi', 'konaklamaFis', 1], ['Ortalama yemek fişi', 'yemekFis', 1]];
      html += card('Göstergeler · ' + P + ' ve ' + Y, tbl(['Gösterge', String(P), String(Y), P + ' Oca–' + ay, 'Değişim'], g.map(function (s2) {
        var f = s2[2] === 1 ? tl : s2[2] === 2 ? pct : num, a = R.gY[s2[1]], b = R.gPa[s2[1]];
        return [s2[0], f(R.gP[s2[1]]), f(a), f(b), s2[2] === 2 ? (((a - b) * 100) >= 0 ? '+' : '') + ((a - b) * 100).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' puan' : degisim(a, b)]; })),
        Y + ' ile ' + P + '’in aynı dönemi (Ocak–' + ay + ') karşılaştırılır; pay satırlarında yüzde puan farkı.');
    }
    return { title: 'Harcama Dashboard', html: html + '</div>' };
  }
  function scrHrKayit() {
    var es = window.__hrEs; window.__hrEs = 0;
    if (es) ui.hrKat = 'eslesmeyen';
    var years = {}; hrows.forEach(function (o) { if (o.yil) years[o.yil] = 1; });
    var q = DT.fold(ui.hrAra || ''), kat = ui.hrKat || '', yil = ui.hrKYil || '';
    var list = hrows.filter(function (o) {
      if (yil && String(o.yil) !== String(yil)) return false;
      if (kat === 'eslesmeyen') { if (o.x) return false; } else if (kat && o.r.kategori !== kat) return false;
      if (q) { var t = DT.fold([o.x ? o.x.d.ad : o.r.ad, o.x ? o.x.d.hk : '', o.r.detay, o.r.not].join(' ')); if (t.indexOf(q) < 0) return false; }
      return true;
    }).sort(function (a, b) { return (b.r.tarih || 0) - (a.r.tarih || 0); });
    var top = list.reduce(function (a, o) { return a + o.tutar; }, 0), MAX = 300;
    var html = '<div class="page flush">' + hrToolbar('/harcama/kayitlar') +
      '<div class="toolbar"><div class="search grow">' + I.search + '<input class="inp" type="search" placeholder="Donör, hasta kodu, tür, not…" value="' + h(ui.hrAra || '') + '" data-ui="hrAra"></div></div>' +
      '<div class="toolbar"><select class="inp" data-ui="hrKYil"><option value="">Tüm yıllar</option>' + Object.keys(years).sort().map(function (y) { return '<option' + (String(y) === String(yil) ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select>' +
      '<select class="inp" data-ui="hrKat"><option value="">Tüm kategoriler</option>' + HR.KATEGORI.map(function (k) { return '<option' + (k === kat ? ' selected' : '') + '>' + h(k) + '</option>'; }).join('') +
      '<option value="eslesmeyen"' + (kat === 'eslesmeyen' ? ' selected' : '') + '>Eşleşmeyen</option></select></div>' +
      '<div class="summary">' + list.length + ' harcama · <b>' + tl(top, true) + '</b></div>' +
      '<div class="btns" style="margin:0 12px 10px"><button class="btn pri" data-act="hrNew">' + I.plus + 'Harcama ekle</button><button class="btn" data-act="hrImportPick">' + I.up + 'Excel’den al</button></div>' +
      '<div class="card">' + (list.length ? list.slice(0, MAX).map(function (o) {
        var r = o.r;
        return '<button class="hrrow" data-act="hrEdit" data-id="' + h(r.id) + '"><span class="grow"><b>' + h(o.x ? o.x.d.ad : (r.ad || '—')) + '</b>' + (o.x ? '' : ' <span class="small" style="color:var(--orange)">eşleşmedi</span>') +
          '<span class="small muted"><br>' + h(DT.fmt(r.tarih)) + ' · ' + h(r.detay) + (r.refakatci ? ' · refakatçi ' + h(r.refakatci.toLocaleLowerCase('tr-TR')) : '') + (r.not ? ' · ' + h(r.not) : '') + '</span></span><b class="amt">' + tl(r.tutar, true) + '</b></button>';
      }).join('') + (list.length > MAX ? '<div class="note" style="padding:10px">İlk ' + MAX + ' satır gösteriliyor; aramayı daraltın.</div>' : '') : emptyBox('Harcama yok', '')) + '</div></div>';
    return { title: 'Harcama Kayıtları', html: html, actions: '<button class="icon" data-act="hrExport" aria-label="Excel’e aktar">' + I.down + '</button>' };
  }
  function scrHrDonor() {
    var q = DT.fold(ui.hrDAra || ''), sirala = ui.hrDSira || 'toplam';
    var list = D.filter(function (x) { return (S(x.d.hk) || S(x.d.ad)) && (ui.hrDHepsi || x.h.toplam > 0); }).filter(function (x) {
      return !q || DT.fold([x.d.ad, x.d.hk, x.d.ikamet, x.h.il].join(' ')).indexOf(q) >= 0;
    }).sort(sirala === 'ad' ? function (a, b) { return S(a.d.ad).localeCompare(S(b.d.ad), 'tr'); } : sirala === 'tarih' ? function (a, b) { return (b.d.top || b.d.sk || 0) - (a.d.top || a.d.sk || 0); } :
      function (a, b) { return b.h.toplam - a.h.toplam; });
    var html = '<div class="page flush">' + hrToolbar('/harcama/donorler') +
      '<div class="toolbar"><div class="search grow">' + I.search + '<input class="inp" type="search" placeholder="Ad, hasta kodu, il…" value="' + h(ui.hrDAra || '') + '" data-ui="hrDAra"></div>' +
      '<select class="inp" data-ui="hrDSira" style="flex:none;width:auto"><option value="toplam"' + (sirala === 'toplam' ? ' selected' : '') + '>Harcamaya göre</option><option value="tarih"' + (sirala === 'tarih' ? ' selected' : '') + '>Tarihe göre</option><option value="ad"' + (sirala === 'ad' ? ' selected' : '') + '>Ada göre</option></select></div>' +
      '<label class="opt" style="margin:0 14px 8px"><input type="checkbox" data-ui="hrDHepsi"' + (ui.hrDHepsi ? ' checked' : '') + '><span>Harcaması olmayan donörleri de göster</span></label>' +
      '<div class="summary">' + list.length + ' donör · <b>' + tl(list.reduce(function (a, x) { return a + x.h.toplam; }, 0)) + '</b></div><div class="card">' +
      list.slice(0, 300).map(function (x) {
        var hh = x.h;
        return '<button class="hrrow" data-act="donor" data-id="' + h(x.d.id) + '"><span class="grow"><b>' + h(x.d.ad || x.d.hk) + '</b><span class="small muted"> · ' + h(hh.il || '—') + ' · ' + h(hh.konum) + '</span>' +
          '<span class="small muted"><br>' + h(hh.grup) + (hh.ulasim ? ' · ' + h(hh.ulasim) : '') + (hh.refakatci ? ' · refakatçi ' + h(hh.refakatci.toLocaleLowerCase('tr-TR')) : '') + (hh.gece ? ' · ' + hh.gece + ' gece' : '') + '</span>' +
          (hh.toplam ? '<span class="small"><br>' + HR.KATEGORI.filter(function (k) { return hh.kat[k]; }).map(function (k) { return h(k) + ' ' + tl(hh.kat[k]); }).join(' · ') + '</span>' : '') +
          '</span><b class="amt">' + (hh.toplam ? tl(hh.toplam) : '–') + '</b></button>';
      }).join('') + '</div></div>';
    return { title: 'Donör Harcama', html: html, actions: '<button class="icon" data-act="hrExport" aria-label="Excel’e aktar">' + I.down + '</button>' };
  }

  /* ---------------- Yemek kartı (MetropolCard yükleme detayı) ---------------- */
  function ykSatir(o) {
    var r = o.r;
    return '<button class="hrrow" data-act="ykEdit" data-id="' + h(r.id) + '"><span class="grow"><b>' + h(DT.fmt(r.tarih)) + (r.saat ? ' ' + h(r.saat) : '') + '</b>' +
      '<span class="pillx yk" style="background:' + YK.RENK[o.asama] + '">' + h(o.asama) + '</span>' +
      '<span class="small muted"><br>' + h(o.sebep) + (r.tutar < 0 ? ' · iade' : '') + '</span></span><b class="amt' + (r.tutar < 0 ? ' neg' : '') + '">' + tl(r.tutar, true) + '</b></button>';
  }
  // Toplama süreci ayrıntısı: Ankara içi / Ankara dışı (kemik iliği, aşı kendi ilinde)
  function ykIkametHtml(b) {
    return '<div class="ykik">' + YK.ikametDagilim(b).map(function (g) {
      return '<div><span class="l">' + h(g.ad) + '</span><span class="small muted">' + g.d + ' donör · ' + g.n + ' yükleme' + (YK.ikametAyrinti(g) ? ' · ' + h(YK.ikametAyrinti(g)) : '') + '</span><b>' + tl(g.t, true) + '</b></div>';
    }).join('') + '</div>';
  }
  function ykDonem() {
    var k = ui.ykAy || '';
    if (!k) return { from: null, to: null, ad: 'Tüm yüklemeler' };
    var a = k.split('-'), y = +a[0], m = +a[1];
    return { from: DT.serial(y, m, 1), to: DT.serial(y, m + 1, 1) - 1, ad: DT.AYLAR[m - 1] + ' ' + y };
  }
  function scrYemek() {
    var html = '<div class="page flush">' + hrToolbar('/harcama/yemek');
    var top0 = (state.yemekKart || []).length;
    if (!top0) {
      return { title: 'Yemek Kartı', html: html + '<div class="page">' + emptyBox('Yemek kartı yüklemesi yok', 'MetropolCard’dan aldığınız Yükleme Detay Raporu Excel’ini seçin. Uygulama her yüklemeyi donöre bağlar ve tarihine göre sağlık kontrolü, aşı + toplama, toplama süreci olarak ayırır.') +
        '<button class="btn pri block" data-act="ykPick" style="margin-top:10px">' + I.up + 'Yükleme detayı Excel’ini seç</button></div></div>' };
    }
    var aylar = {}; yrows.forEach(function (o) { var p0 = DT.parts(o.r.tarih); aylar[p0.y + '-' + ('0' + p0.m).slice(-2)] = 1; });
    var ayList = Object.keys(aylar).sort().reverse(), P0 = ykDonem();
    var rows = yrows.filter(function (o) { return P0.from == null || (o.r.tarih >= P0.from && o.r.tarih <= P0.to); });
    var tab = ui.ykTab || 'ozet', toplam = rows.reduce(function (a, o) { return a + o.tutar; }, 0);
    var donor = {}; rows.forEach(function (o) { donor[o.x ? o.x.d.id : 'e:' + o.r.ad] = 1; });
    var nd = Object.keys(donor).length, es = rows.filter(function (o) { return !o.x; }).length, iade = rows.filter(function (o) { return o.tutar < 0; });
    html += '<div class="seg sub">' + [['ozet', 'Özet'], ['liste', 'Yüklemeler']].map(function (t) { return '<button class="' + (tab === t[0] ? 'on' : '') + '" data-act="ykTab" data-v="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>' +
      '<div class="toolbar"><select class="inp" data-ui="ykAy"><option value="">Tüm aylar</option>' + ayList.map(function (k) { var a = k.split('-'); return '<option value="' + k + '"' + (ui.ykAy === k ? ' selected' : '') + '>' + DT.AYLAR[+a[1] - 1] + ' ' + a[0] + '</option>'; }).join('') + '</select>' +
      '<button class="btn" data-act="ykPick" style="flex:none">' + I.up + 'Excel’den al</button><button class="btn" data-act="rpAc" data-v="yemek" style="flex:none">' + I.doc + 'Rapor</button></div>';
    if (tab === 'liste') {
      var q = DT.fold(ui.ykAra || ''), asm = ui.ykAsama || '';
      var list = rows.filter(function (o) { return (!asm || o.asama === asm) && (!q || DT.fold((o.x ? o.x.d.ad + ' ' + o.x.d.hk : '') + ' ' + o.r.ad + ' ' + o.r.aciklama).indexOf(q) >= 0); })
        .sort(function (a, b) { return b.r.tarih - a.r.tarih || S(b.r.saat).localeCompare(S(a.r.saat)); });
      html += '<div class="toolbar"><div class="search grow">' + I.search + '<input class="inp" type="search" placeholder="Ad, hasta kodu…" value="' + h(ui.ykAra || '') + '" data-ui="ykAra"></div>' +
        '<select class="inp" data-ui="ykAsama" style="flex:none;width:auto"><option value="">Tüm aşamalar</option>' + YK.ASAMA.map(function (a) { return '<option' + (asm === a ? ' selected' : '') + '>' + h(a) + '</option>'; }).join('') + '</select></div>' +
        '<div class="summary">' + list.length + ' yükleme · <b>' + tl(list.reduce(function (a, o) { return a + o.tutar; }, 0), true) + '</b> · Aşamayı değiştirmek için yüklemeye dokunun.</div><div class="card">' +
        list.slice(0, 400).map(function (o) {
          var r = o.r;
          return '<button class="hrrow" data-act="ykEdit" data-id="' + h(r.id) + '"><span class="grow"><b>' + h(o.x ? o.x.d.ad : r.ad) + '</b>' + (o.x ? '' : ' <span class="pillx p-red">donör bulunamadı</span>') +
            '<span class="small muted"><br>' + h(DT.fmt(r.tarih)) + (r.saat ? ' ' + h(r.saat) : '') + (o.x && o.x.d.hk ? ' · ' + h(o.x.d.hk) : '') + '</span>' +
            '<span class="small"><br><span class="pillx yk" style="background:' + YK.RENK[o.asama] + ';margin-left:0">' + h(o.asama) + '</span> ' + (o.oto ? '' : '<b>elle</b> · ') + h(o.oto ? o.sebep : '') + '</span></span>' +
            '<b class="amt' + (r.tutar < 0 ? ' neg' : '') + '">' + tl(r.tutar, true) + '</b></button>';
        }).join('') + (list.length ? '' : emptyBox('Eşleşen yükleme yok')) + '</div></div>';
      return { title: 'Yemek Kartı', html: html };
    }
    html += '<div class="kpis rpkpis">' + [[tl(toplam), 'Toplam yükleme'], [num(rows.length), 'Yükleme'], [num(nd), 'Donör'], [tl(nd ? toplam / nd : 0), 'Donör başı ortalama'],
      [iade.length ? tl(iade.reduce(function (a, o) { return a + o.tutar; }, 0)) : '–', 'İade / geri çekim'], [num(es), 'Donörü bulunamayan']].map(function (k) {
      return '<div class="kpi"><div class="n">' + h(k[0]) + '</div><div class="l">' + h(k[1]) + '</div></div>'; }).join('') + '</div>';
    var asamaTop = {}, asamaN = {}, asamaD = {};
    YK.ASAMA.forEach(function (a) { asamaTop[a] = 0; asamaN[a] = 0; asamaD[a] = {}; });
    rows.forEach(function (o) { asamaTop[o.asama] += o.tutar; asamaN[o.asama]++; asamaD[o.asama][o.x ? o.x.d.id : 'e:' + o.r.ad] = 1; });
    var mx = Math.max.apply(null, YK.ASAMA.map(function (a) { return asamaTop[a]; }).concat([1]));
    html += '<div class="card pad"><h2>Aşamalara göre · ' + h(P0.ad) + '</h2><div class="ykasama">' + YK.ASAMA.map(function (a) {
      var nd2 = Object.keys(asamaD[a]).length;
      return '<div><div class="t"><span class="dot" style="background:' + YK.RENK[a] + '"></span><b>' + h(a) + '</b><span class="grow"></span><b>' + tl(asamaTop[a], true) + '</b></div>' +
        '<div class="b"><i style="width:' + Math.max(0, asamaTop[a] / mx * 100).toFixed(1) + '%;background:' + YK.RENK[a] + '"></i></div>' +
        '<div class="small muted">' + asamaN[a] + ' yükleme · ' + nd2 + ' donör' + (nd2 ? ' · donör başı ' + tl(asamaTop[a] / nd2) : '') + ' · ' + pct(toplam ? asamaTop[a] / toplam : null) + '</div>' +
        (a === 'Toplama süreci' && asamaN[a] ? ykIkametHtml(rows.filter(function (o) { return o.asama === a; })) : '') + '</div>';
    }).join('') + '</div><div class="note">Aşama, yükleme tarihinin donörün sağlık kontrolü, aşı ve toplama tarihlerine göre bulunur. Toplama döneminde aşı günlerinde de yükleme varsa “Aşı + toplama”, yalnızca toplama günlerinde ise “Toplama süreci” sayılır. Yanlışsa Yüklemeler’den değiştirin.</div></div>';
    // her aşamanın alt başlığı: donörler
    YK.ASAMA.forEach(function (a) {
      var b = rows.filter(function (o) { return o.asama === a; });
      if (!b.length) return;
      var m = {}, dl = [];
      b.forEach(function (o) { var k = o.x ? o.x.d.id : 'e:' + o.r.ad, d = m[k]; if (!d) { d = m[k] = { o: o, t: 0, n: 0, g: [] }; dl.push(d); } d.t += o.tutar; d.n++; var g = DT.fmtShort(o.r.tarih); if (d.g.indexOf(g) < 0) d.g.push(g); });
      dl.sort(function (p, q2) { return q2.t - p.t; });
      var tsur = a === 'Toplama süreci';
      var satir = function (d) {
        var o = d.o, x = o.x, ikn = tsur ? YK.ikametNot(x, /^Kemik iliği/.test(o.sebep)) : '';
        return '<button class="hrrow" ' + (x ? 'data-act="donor" data-id="' + h(x.d.id) + '"' : 'data-act="ykEdit" data-id="' + h(o.r.id) + '"') + '><span class="grow"><b>' + h(x ? x.d.ad : o.r.ad) + '</b>' +
          (x ? '<span class="small muted"> · ' + h(x.d.hk || '') + '</span>' : ' <span class="pillx p-red">donör bulunamadı</span>') +
          '<span class="small muted"><br>' + h(o.oto ? o.sebep : 'Elle seçildi') + (ikn ? ' · ' + h(ikn) : '') + '</span><span class="small"><br>' + d.n + ' yükleme · ' + h(d.g.join(', ')) + '</span></span><b class="amt">' + tl(d.t) + '</b></button>';
      };
      // toplama süreci: Ankara içi ve Ankara dışı ayrı
      var icerik = !tsur ? dl.map(satir).join('') : YK.ikametDagilim(b).map(function (g) {
        return '<div class="ykikbas"><div class="r1"><b>' + h(g.ad) + '</b><b>' + tl(g.t) + '</b></div><div class="small muted">' + g.d + ' donör · ' + g.n + ' yükleme' + (YK.ikametAyrinti(g) ? ' · ' + h(YK.ikametAyrinti(g)) : '') + '</div></div>' +
          dl.filter(function (d) { return YK.ikamet(d.o.x) === g.k; }).map(satir).join('');
      }).join('');
      html += '<div class="sec-title" style="display:flex;align-items:center;gap:8px"><span class="dot" style="background:' + YK.RENK[a] + '"></span>' + h(a) + ' · ' + tl(asamaTop[a]) + '</div><div class="card">' + icerik + '</div>';
    });
    if (ayList.length > 1 && !ui.ykAy) {
      html += '<div class="card pad" style="margin-top:12px"><h2>Aylara göre</h2>' + tbl(['Ay'].concat(YK.ASAMA, ['Toplam']), ayList.slice().reverse().map(function (k) {
        var a = k.split('-'), y = +a[0], mm = +a[1], b = rows.filter(function (o) { var p0 = DT.parts(o.r.tarih); return p0.y === y && p0.m === mm; });
        return [DT.AYLAR[mm - 1].slice(0, 3) + ' ' + y].concat(YK.ASAMA.map(function (as) { return tl(b.filter(function (o) { return o.asama === as; }).reduce(function (s2, o) { return s2 + o.tutar; }, 0)); }), [tl(b.reduce(function (s2, o) { return s2 + o.tutar; }, 0))]);
      })) + '</div>';
    }
    html += '</div>';
    return { title: 'Yemek Kartı', html: html, actions: '<button class="icon" data-act="ykExcel" aria-label="Excel’e aktar">' + I.down + '</button>' };
  }
  function ykImport(buf, name) {
    busy(true, 'Yükleme detayı okunuyor…');
    YK.importWorkbook(buf).then(function (res) {
      busy(false);
      var rp = res.rapor, mg = YK.merge(state.yemekKart || [], res.rows);
      // yeni gelenlerin kaçı donöre bağlanıyor (önizleme)
      var tmp = { yemekKart: mg.list, ekKons: state.ekKons }, rr = YK.derive(tmp, D), yeniId = {};
      res.rows.forEach(function (r) { yeniId[r.id] = 1; });
      var yeni = rr.filter(function (o) { return yeniId[o.r.id]; }), bag = yeni.filter(function (o) { return o.x; }).length;
      var asm = YK.ASAMA.map(function (a) { var t = yeni.filter(function (o) { return o.asama === a; }).reduce(function (s2, o) { return s2 + o.tutar; }, 0); return t ? a + ' ' + tl(t) : ''; }).filter(Boolean).join(' · ');
      recompute();
      if (!rp.satir) { toast('Dosyada yükleme satırı bulunamadı'); return; }
      confirmSheet('Yemek kartı yüklemeleri', name + '\n\n' + rp.satir + ' yükleme · ' + tl(rp.toplam, true) + (rp.iade ? ' (' + rp.iade + ' iade dahil)' : '') + '\n' + DT.fmt(rp.ilk) + ' – ' + DT.fmt(rp.son) +
        '\n\n' + (mg.ayni ? mg.ayni + ' yükleme zaten vardı, tekrar eklenmeyecek.\n' : '') + mg.eklenen + ' yeni yükleme eklenecek' + (mg.eklenen ? ': ' + bag + ' tanesi donöre bağlandı' + (mg.eklenen - bag ? ', ' + (mg.eklenen - bag) + ' tanesinin donörü bulunamadı' : '') + '.\n' + asm : '.'),
        mg.eklenen ? 'Ekle' : 'Tamam', false, function () {
          if (!mg.eklenen) return;
          state.yemekKart = mg.list; commit(); toast(mg.eklenen + ' yükleme eklendi');
          if (route()[1] !== 'yemek') go('/harcama/yemek');
        });
    }).catch(function (e) { busy(false); recompute(); toast('Okunamadı: ' + e.message); });
  }
  /* ---------------- Excel'den veri al: dosyayı incele, doğrula, önizle, onayla (js/veri-al.js) ---------------- */
  function veriAlBaslat(buf, name) {
    busy(true, 'Dosya inceleniyor…');
    VA.analiz(buf, { state: state, today: today, dosya: name }).then(function (R) {
      busy(false);
      ui.va = { R: R, buf: buf, filtre: 'sorun' }; ui.vaTekrar = true; ui.vaMevcut = false; ui.vaSonuc = null;
      if (route().join('/') === 'harcama/veri') render(); else go('/harcama/veri');
    }).catch(function (e) { busy(false); console.error(e); toast('Dosya incelenemedi: ' + e.message); });
  }
  var VA_DURUM = { yeni: ['Eklenecek', 'var(--g)'], tekrar: ['Dosyada tekrar', 'var(--orange)'], mevcut: ['Uygulamada var', 'var(--ink-3)'], hata: ['Alınmayacak', 'var(--red)'] };
  function vaAlinacak(s) { return s.durum === 'yeni' || (s.durum === 'tekrar' && ui.vaTekrar) || (s.durum === 'mevcut' && ui.vaMevcut); }
  function vaSorunlu(s) { return s.durum !== 'yeni' || s.kodlar.some(function (k) { return VA.KURAL[k][0] === 'uyari'; }); }
  function vaKartlar(R) {
    var card = function (t, inner, note) { return '<div class="card pad"><h2>' + h(t) + '</h2>' + inner + (note ? '<div class="note">' + h(note) + '</div>' : '') + '</div>'; };
    var o = card('Dosya', '<div><b>' + h(R.dosya) + '</b> · ' + (R.boyut > 1048576 ? (R.boyut / 1048576).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' MB' : Math.max(1, Math.round(R.boyut / 1024)) + ' KB') + '</div>' +
      '<div style="margin-top:6px">Tanınan tür: <b>' + h(R.turAd) + '</b></div><div class="small muted" style="margin-top:4px">' + h(R.turNot) + '</div>' +
      (R.oncekiAlim ? '<div class="small" style="margin-top:8px;color:var(--orange)">Bu dosyanın aynısı ' + h(new Date(R.oncekiAlim.t).toLocaleDateString('tr-TR')) + ' tarihinde alınmış (' + h(R.oncekiAlim.dosya) + ': ' +
        R.oncekiAlim.eklenen + ' satır eklendi). Uygulamada olan satırlar tekrar eklenmez.</div>' : '') +
      tbl(['Sayfa', 'Başlık satırı', 'Dolu satır', 'Sütun', 'İçerik'], R.sayfalar.map(function (s) {
        return [s.ad, s.baslikSatiri != null ? s.baslikSatiri : '–', s.profil.satir, s.profil.sutunlar.length, s.tur === 'harcama' ? 'Harcama listesi' : s.tur === 'yemek' ? 'Yemek kartı' : '–'];
      })));
    // sütunların incelemesi (her sayfa): tür, doluluk, okunamayan tarih
    o += '<div class="card">' + R.sayfalar.filter(function (s) { return s.profil.sutunlar.length; }).map(function (s) {
      var hat = s.profil.sutunlar.filter(function (c) { return c.tarihHatali; });
      return '<details class="kl"><summary>' + h(s.ad) + ' · sütunlar' + (hat.length ? ' · ' + hat.length + ' sütunda okunamayan tarih' : '') + '</summary><div>' +
        tbl(['Sütun', 'Başlık', 'Tür', 'Dolu', 'Boş', 'Okunamayan tarih'], s.profil.sutunlar.map(function (c) {
          return [c.harf, c.baslik || '(başlıksız)', c.tur, c.dolu, c.bos, c.tarihHatali ? c.tarihHatali + ' (satır ' + c.hataliSatir.join(', ') + (c.tarihHatali > c.hataliSatir.length ? '…' : '') + ')' : ''];
        })) + '</div></details>';
    }).join('') + '</div>';
    return o;
  }
  function scrVeriAl() {
    var card = function (t, inner, note) { return '<div class="card pad"><h2>' + h(t) + '</h2>' + inner + (note ? '<div class="note">' + h(note) + '</div>' : '') + '</div>'; };
    var kpi = function (n, l, s2, renk) { return '<div class="kpi"><div class="n"' + (renk ? ' style="color:' + renk + '"' : '') + '>' + h(n) + '</div><div class="l">' + h(l) + '</div>' + (s2 ? '<div class="l" style="margin-top:4px">' + h(s2) + '</div>' : '') + '</div>'; };
    var html = '<div class="page flush">' + hrToolbar('/harcama/veri'), V = ui.va, L = state.veriAlKaydi || [];
    var gecmis = function () {
      return L.length ? card('Son alınan dosyalar', tbl(['Tarih', 'Dosya', 'Tür', 'Eklenen', 'Atlanan', 'Hatalı', 'Tutar'], L.slice(-10).reverse().map(function (e) {
        return [new Date(e.t).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' }), e.dosya, e.turAd || e.tur, e.eklenen, e.atlanan, e.hatali, tl(e.tutar)];
      })), 'Her dosyanın parmak izi (SHA-256) saklanır: aynı dosya yeniden gönderilirse tanınır.') : '';
    };
    if (ui.vaSonuc && !V) {
      var z = ui.vaSonuc;
      html += card('Alındı', '<div><b>' + h(z.dosya) + '</b></div><div style="margin-top:6px">' + z.eklenen + ' satır eklendi · ' + tl(z.tutar, true) + '</div>' +
        (z.atlanan ? '<div class="small muted">' + z.atlanan + ' satır zaten vardı ya da seçilmedi.</div>' : '') + (z.hatali ? '<div class="small" style="color:var(--red)">' + z.hatali + ' hatalı satır alınmadı.</div>' : '') +
        '<div class="btns" style="margin-top:12px"><button class="btn pri" data-act="goto" data-h="/dash/surecharcama">' + I.chart + 'Süreç ve harcama</button><button class="btn" data-act="goto" data-h="/harcama/kayitlar">Harcama Kayıtları</button></div>' +
        '<button class="btn block" data-act="veriAlSec" style="margin-top:8px">' + I.up + 'Başka bir Excel dosyası</button>');
      return { title: 'Excel’den Veri Al', html: html + gecmis() + '</div>' };
    }
    if (!V) {
      html += card('Excel’den veri al', '<div class="small">Herhangi bir Excel dosyası seçin ya da başka bir uygulamadan “Paylaş” ile gönderin. Dosya önce incelenir: her sayfa, her sütun, her satır. ' +
        'Hiçbir şey sizin onayınız olmadan eklenmez.</div><button class="btn pri block" data-act="veriAlSec" style="margin-top:12px">' + I.up + 'Excel dosyası seç</button>',
        'Tanınan dosyalar: Donör Takip çalışma kitabı, Eşleşme tablosu, Personel mesai tablosu, MetropolCard yükleme detayı, Donör harcama tablosu ve tarih + tutar sütunu olan her harcama listesi.');
      html += card('Satırlar nasıl denetlenir', tbl(['Kural', 'Sonuç'], Object.keys(VA.KURAL).map(function (k) {
        var r = VA.KURAL[k]; return [r[1], r[0] === 'hata' ? 'Satır alınmaz' : r[0] === 'uyari' ? 'Alınır, uyarı gösterilir' : r[0] === 'mukerrer' ? 'Eklenmez' : 'Bilgi'];
      })), 'Aynı tarih, aynı tutar, aynı kategori ve aynı kişi olan satır mükerrer sayılır. Donör sırasıyla hasta kodu, donör no ve ad soyaddan bulunur; aynı adla birden çok süreç varsa harcama tarihine en yakın süreç seçilir.');
      return { title: 'Excel’den Veri Al', html: html + gecmis() + '</div>' };
    }
    var R = V.R;
    html += vaKartlar(R);
    if (R.devret) {
      html += card('Devam', '<div class="small">Bu dosya uygulamanın kendi içe aktarmasıyla alınır; bir sonraki adımda ne değişeceği gösterilir ve onayınız istenir.</div>' +
        '<div class="btns" style="margin-top:12px"><button class="btn pri" data-act="veriAlDevret">Devam et</button><button class="btn" data-act="veriAlKapat">Vazgeç</button></div>');
    } else if (R.tur === 'yemek') {
      var Y = R.yemek, rp = Y.rapor;
      html += '<div class="kpis">' + kpi(num(rp.satir), 'Yükleme', tl(rp.toplam, true)) + kpi(num(Y.eklenen), 'Yeni', '', 'var(--g)') + kpi(num(Y.ayni), 'Uygulamada var', 'tekrar eklenmez') + '</div>' +
        card('Devam', '<div class="small">' + (rp.atlanan ? rp.atlanan + ' satır okunamadı (tarih ya da tutar yok). ' : '') + 'Yüklemeler eklenirken donöre ve aşamaya bağlanır.</div>' +
          '<div class="btns" style="margin-top:12px"><button class="btn pri" data-act="veriAlDevret"' + (Y.eklenen ? '' : ' disabled') + '>Yemek kartına ekle</button><button class="btn" data-act="veriAlKapat">Vazgeç</button></div>');
    } else if (R.tur === 'bilinmiyor') {
      html += card('Alınacak tablo bulunamadı', '<div class="small">Harcama listesi için en az bir <b>tarih</b> ve bir <b>tutar</b> sütunu, bir de <b>ad soyad</b>, <b>hasta kodu</b>, <b>donör no</b> ya da <b>harcama türü</b> sütunu gerekir. ' +
        'Sütunların içeriği yukarıda.</div><div class="btns" style="margin-top:12px"><button class="btn" data-act="veriAlSec">' + I.up + 'Başka dosya</button><button class="btn" data-act="veriAlKapat">Kapat</button></div>');
    } else {
      var tum = [], toplamAl = 0, nAl = 0;
      R.harcama.forEach(function (sn) { sn.satirlar.forEach(function (s) { s._sayfa = sn.sayfa; tum.push(s); if (vaAlinacak(s)) { nAl++; toplamAl += s.tutar; } }); });
      var S0 = { yeni: 0, tekrar: 0, mevcut: 0, hata: 0, uyari: 0, bagsiz: 0 };
      R.harcama.forEach(function (sn) { Object.keys(S0).forEach(function (k) { S0[k] += sn.say[k]; }); });
      html += '<div class="kpis">' + kpi(num(tum.length), 'Satır', R.harcama.length > 1 ? R.harcama.length + ' sayfa' : R.harcama[0].sayfa) + kpi(num(S0.yeni), 'Yeni', '', 'var(--g)') +
        kpi(num(S0.hata), 'Alınmayacak', 'hatalı satır', S0.hata ? 'var(--red)' : '') + kpi(num(S0.mevcut), 'Uygulamada var', 'tekrar eklenmez') + kpi(num(S0.tekrar), 'Dosyada tekrar', '', S0.tekrar ? 'var(--orange)' : '') +
        kpi(num(S0.bagsiz), 'Donörü bulunamayan', 'bağlanmadan alınır', S0.bagsiz ? 'var(--orange)' : '') + '</div>';
      R.harcama.forEach(function (sn) {
        var esle = sn.esle ? Object.keys(VA.ALAN_AD).filter(function (k) { return sn.esle.sutun[k] != null; }).map(function (k) {
          return [VA.ALAN_AD[k], XLSXIO.colName(sn.esle.sutun[k]) + ' · ' + sn.esle.baslik[k]]; }) : [];
        var kod = Object.keys(sn.kodSay).map(function (k) { return [VA.KURAL[k][1], sn.kodSay[k]]; });
        html += card(sn.sayfa + ' sayfası', (esle.length ? tbl(['Uygulamadaki alan', 'Dosyadaki sütun'], esle) : '') +
          (sn.toplamSatiri ? '<div class="small" style="margin-top:8px;color:' + (sn.toplamTutuyor ? 'var(--g)' : 'var(--red)') + '">Dosyadaki toplam (satır ' + sn.toplamSatiri.satir + '): ' + tl(sn.toplamSatiri.tutar, true) +
            ' · satırların toplamı: ' + tl(sn.toplam, true) + (sn.toplamTutuyor ? ' · tutuyor' : ' · tutmuyor, fark ' + tl(sn.toplamSatiri.tutar - sn.toplam, true)) + '</div>' : '<div class="small muted" style="margin-top:8px">Satırların toplamı: ' + tl(sn.toplam, true) + '</div>') +
          (kod.length ? tbl(['Denetim', 'Satır'], kod) : ''));
      });
      var f = V.filtre || 'sorun', list = tum.filter(function (s) { return f === 'tum' ? true : f === 'al' ? vaAlinacak(s) : vaSorunlu(s); }), MAX = 300;
      html += '<div class="seg sub">' + [['sorun', 'Sorunlu (' + tum.filter(vaSorunlu).length + ')'], ['al', 'Eklenecek (' + nAl + ')'], ['tum', 'Tümü (' + tum.length + ')']].map(function (t) {
        return '<button class="' + (f === t[0] ? 'on' : '') + '" data-act="veriAlFiltre" data-v="' + t[0] + '">' + h(t[1]) + '</button>'; }).join('') + '</div>';
      html += '<div class="card">' + (list.length ? list.slice(0, MAX).map(function (s) {
        var d = VA_DURUM[s.durum], msg = s.kodlar.filter(function (k) { return VA.KURAL[k][0] !== 'mukerrer'; }).map(function (k) {
          var t = VA.KURAL[k][0]; return '<span style="color:' + (t === 'hata' ? 'var(--red)' : t === 'uyari' ? 'var(--orange)' : 'var(--ink-3)') + '">' + h(VA.KURAL[k][1]) + '</span>'; }).join('<br>');
        return '<div class="hrrow"><span class="grow"><b>' + h(s.donorAd || s.ad || '—') + '</b> <span class="small" style="color:' + d[1] + '">' + h(vaAlinacak(s) ? 'Eklenecek' : d[0]) + '</span>' +
          '<span class="small muted"><br>' + h((R.harcama.length > 1 ? s._sayfa + ' · ' : '') + 'satır ' + s.satir + ' · ' + (s.tarih != null ? DT.fmt(s.tarih) : 'tarih yok') + ' · ' + (s.detay || s.turMetni || 'tür yok') +
          (s.aciklama ? ' · ' + s.aciklama : '')) + '</span>' + (msg ? '<span class="small"><br>' + msg + '</span>' : '') + '</span><b class="amt">' + (s.tutar != null ? tl(s.tutar, true) : '–') + '</b></div>';
      }).join('') + (list.length > MAX ? '<div class="note" style="padding:10px">İlk ' + MAX + ' satır gösteriliyor; hepsi hata raporunda.</div>' : '') : emptyBox(f === 'sorun' ? 'Sorunlu satır yok' : 'Satır yok', '')) + '</div>';
      html += '<div class="card pad">' +
        (S0.tekrar ? '<label class="opt"><input type="checkbox" data-ui="vaTekrar"' + (ui.vaTekrar ? ' checked' : '') + '><span>Dosyada iki kez geçen satırlar da eklensin<div class="s">Aynı gün aynı tutarda iki fiş olabilir (ör. gidiş ve dönüş bileti).</div></span></label>' : '') +
        (S0.mevcut ? '<label class="opt"><input type="checkbox" data-ui="vaMevcut"' + (ui.vaMevcut ? ' checked' : '') + '><span>Uygulamada olan satırlar da eklensin<div class="s">Önerilmez: aynı harcama iki kez sayılır.</div></span></label>' : '') +
        '<button class="btn pri block" data-act="veriAlUygula"' + (nAl ? '' : ' disabled') + ' style="margin-top:10px">' + (nAl ? nAl + ' satırı ekle · ' + tl(toplamAl, true) : 'Eklenecek satır yok') + '</button>' +
        '<div class="btns" style="margin-top:8px"><button class="btn" data-act="veriAlRapor">' + I.down + 'Denetim raporu (Excel)</button><button class="btn" data-act="veriAlKapat">Vazgeç</button></div></div>';
    }
    return { title: 'Excel’den Veri Al', html: html + '</div>' };
  }
  // denetim raporu: her satırın durumu ve nedeni (dosyadaki satır numarasıyla), Excel
  function vaRaporXlsx(R) {
    var hd = function (a) { return a.map(function (v) { return { v: v, s: 2 }; }); };
    var rows = [hd(['Sayfa', 'Satır', 'Durum', 'Tarih', 'Ad soyad', 'Bağlanan donör', 'Harcama türü', 'Kategori', 'Tutar', 'Denetim'])];
    (R.harcama || []).forEach(function (sn) {
      sn.satirlar.forEach(function (s) {
        rows.push([sn.sayfa, s.satir, vaAlinacak(s) ? 'Eklenecek' : VA_DURUM[s.durum][0], s.tarih != null ? { v: s.tarih, s: 1 } : '', s.ad, s.donorAd, s.detay || s.turMetni, s.kategori,
          s.tutar != null ? s.tutar : '', s.kodlar.map(function (k) { return VA.KURAL[k][1]; }).join(' · ')]);
      });
    });
    var ozet = [hd(['Bilgi', 'Değer']), ['Dosya', R.dosya], ['Tanınan tür', R.turAd], ['SHA-256', R.sha || ''], ['İnceleme', new Date().toLocaleString('tr-TR')]];
    (R.harcama || []).forEach(function (sn) {
      ozet.push([sn.sayfa + ' · satır', sn.satirlar.length], [sn.sayfa + ' · yeni', sn.say.yeni], [sn.sayfa + ' · hatalı', sn.say.hata], [sn.sayfa + ' · uygulamada var', sn.say.mevcut],
        [sn.sayfa + ' · dosyada tekrar', sn.say.tekrar], [sn.sayfa + ' · satırların toplamı', sn.toplam]);
      if (sn.toplamSatiri) ozet.push([sn.sayfa + ' · dosyadaki toplam', sn.toplamSatiri.tutar]);
    });
    return XLSXIO.buildXlsx([{ name: 'Özet', cols: [34, 60], rows: ozet }, { name: 'Satırlar', cols: [16, 8, 16, 12, 26, 26, 18, 16, 12, 70], rows: rows, freezeRow: 1, filterRow: 1 }]);
  }
  function vaUygula() {
    var V = ui.va; if (!V) return;
    var R = V.R, e = VA.harcamaEkle(state, R, { tekrar: !!ui.vaTekrar, mevcut: !!ui.vaMevcut });
    if (!e.ozet.eklenen) { toast('Eklenecek satır yok'); return; }
    confirmSheet('Harcamaları ekle', R.dosya + '\n\n' + e.ozet.eklenen + ' harcama satırı eklenecek · ' + tl(e.ozet.tutar, true) +
      (e.ozet.atlanan ? '\n' + e.ozet.atlanan + ' satır eklenmeyecek (uygulamada var ya da seçilmedi).' : '') + (e.ozet.hatali ? '\n' + e.ozet.hatali + ' hatalı satır alınmayacak.' : '') +
      '\n\nUygulamadaki harcamalar silinmez; yeni satırlar yanlarına eklenir. Her satırın kaynağı (dosya, sayfa, satır) saklanır.', 'Ekle', false, function () {
      dkKaynak = 'Excel’den veri al · ' + R.dosya;
      state.harcama = e.harcama;
      if (R.tur === 'harcamaDetay' && R.harcama[0].ilEslesme) state.ilEslesme = Object.assign({}, state.ilEslesme || {}, R.harcama[0].ilEslesme);
      state.veriAlKaydi = VA.kayitEkle(state, R, e.ozet);
      dkOlay('Excel’den veri alındı: ' + R.dosya, e.ozet.eklenen + ' satır eklendi (' + tl(e.ozet.tutar, true) + '), ' + e.ozet.atlanan + ' atlandı, ' + e.ozet.hatali + ' hatalı');
      ui.vaSonuc = { dosya: R.dosya, eklenen: e.ozet.eklenen, tutar: e.ozet.tutar, atlanan: e.ozet.atlanan, hatali: e.ozet.hatali };
      ui.va = null;
      commit(); toast(e.ozet.eklenen + ' harcama eklendi');
    });
  }
  // devredilen türler: uygulamanın kendi içe aktarması (onay ekranıyla) devralır; içe aktarma kaydına da yazılır
  function vaDevret() {
    var V = ui.va; if (!V) return;
    var R = V.R, buf = V.buf;
    state.veriAlKaydi = VA.kayitEkle(state, R, { eklenen: R.tur === 'yemek' ? R.yemek.eklenen : 0 }); save();
    ui.va = null;
    if (R.tur === 'yemek') { ykImport(buf, R.dosya); return; }
    if (R.tur === 'eslesme') { esImport(buf, R.dosya); return; }
    if (R.tur === 'mesai') { msExcelImport(buf, R.dosya); return; }
    fileMode = 'xlsx'; busy(true, 'Dosya okunuyor…'); processBuffer(buf, R.dosya);
  }

  /* ---------------- Dashboard › Harcama › Süreç ve Harcama ---------------- */
  function scrSurecHarcama() {
    var card = function (t, inner, note) { return '<div class="card pad"><h2>' + h(t) + '</h2>' + inner + (note ? '<div class="note">' + h(note) + '</div>' : '') + '</div>'; };
    var kpi = function (n, l, s2) { return '<div class="kpi"><div class="n">' + h(n) + '</div><div class="l">' + h(l) + '</div>' + (s2 ? '<div class="l" style="margin-top:4px">' + h(s2) + '</div>' : '') + '</div>'; };
    var esY = esYuklu();
    var yil = ui.shYil == null ? DT.year(today) : ui.shYil;
    var P = VA.panel(state, D, hrows, yrows, today, { yil: yil, asamaOf: function (x) { var r = DT.surec(state, x, today, esDonor(x), { esYuklu: esY }); return { k: r.durdu ? 'durdu' : r.asama }; } });
    var html = '<div class="page flush">' + groupSeg('dashboard', '/dash/surecharcama') +
      '<div class="toolbar"><select class="inp" data-ui="shYil" style="flex:none;width:auto"><option value=""' + (yil === '' ? ' selected' : '') + '>Tüm yıllar</option>' +
      P.yillar.map(function (y) { return '<option value="' + y + '"' + (String(y) === String(yil) ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select>' +
      '<span class="small muted grow">' + (yil === '' ? 'Bütün kayıtlar' : 'Süreci ya da harcaması ' + yil + '’de olan donörler') + '</span>' +
      '<button class="btn" data-act="goto" data-h="/harcama/veri" style="flex:none">' + I.up + 'Excel’den al</button></div>';
    html += '<div class="kpis">' + kpi(num(P.donor), 'Donör', P.surecte + ' süreçte · ' + P.tamam + ' tamamlandı · ' + P.durdu + ' durdu') +
      kpi(tl(P.toplam), 'Toplam harcama', 'Harcama ' + tl(P.harcama) + ' · yemek kartı ' + tl(P.yemek)) +
      kpi(tl(P.donorBasi), 'Donör başı', P.harcamali + ' donöre harcama yapıldı') + '</div>';
    if (!P.toplam && !P.donor) html += emptyBox('Kayıt yok', 'Donör kayıtları ve harcamalar geldikçe bu sayfa dolar. Excel’den Veri Al ile herhangi bir harcama listesi alınabilir.');
    html += card('Aşamalara göre süreç ve harcama', barChart(P.asamalar.map(function (a) { return a.ad; }), [P.asamalar.map(function (a) { return a.harcama; }), P.asamalar.map(function (a) { return a.yemek; })],
      ['#A3262A', '#B7791F'], ['Harcama', 'Yemek kartı'], { fmt: kisaTL, tip: tl, stack: true }) +
      tbl(['Aşama', 'Donör', 'Harcamalı', 'Harcama', 'Yemek kartı', 'Toplam', 'Donör başı'], P.asamalar.map(function (a) { return [a.ad, a.n, a.harcamali, tl(a.harcama), tl(a.yemek), tl(a.toplam), tl(a.ort)]; }),
        ['Toplam', P.donor, P.harcamali, tl(P.asamalar.reduce(function (t, a) { return t + a.harcama; }, 0)), tl(P.asamalar.reduce(function (t, a) { return t + a.yemek; }, 0)),
          tl(P.asamalar.reduce(function (t, a) { return t + a.toplam; }, 0)), tl(P.donorBasi)]),
      'Aşama: Donör Süreci’ndeki yer (eşleşmeden son izlem ve arşive). Bir donörün harcaması, bugün bulunduğu aşamanın satırında toplanır.' + (P.bagsizTutar ? ' Bir donöre bağlı olmayan ' + tl(P.bagsizTutar) + ' toplam satırında yok.' : ''));
    if (P.kalemler.length) html += card('Harcama kalemleri', tbl(['Kalem', 'Tutar', 'Pay'], P.kalemler.map(function (k) { return [k.ad, tl(k.tutar), pct(k.pay)]; }), ['Toplam', tl(P.toplam), pct(1)]));
    if (P.aylik) html += card('Aylık · ' + yil, barChart(P.aylik.map(function (m) { return m.ad.slice(0, 3); }), [P.aylik.map(function (m) { return m.harcama; }), P.aylik.map(function (m) { return m.yemek; })],
      ['#A3262A', '#B7791F'], ['Harcama', 'Yemek kartı'], { fmt: kisaTL, tip: tl, stack: true }) +
      tbl(['Ay', 'Harcama', 'Yemek kartı', 'Toplam'], P.aylik.map(function (m) { return [m.ad, tl(m.harcama), tl(m.yemek), tl(m.harcama + m.yemek)]; })));
    if (P.enYuksek.length) html += card('En yüksek harcamalı 10 donör', P.enYuksek.map(function (e, i) {
      return '<button class="hrrow" data-act="donor" data-id="' + h(e.id) + '"><span class="rank">' + (i + 1) + '</span><span class="grow"><b>' + h(e.ad || e.hk) + '</b><span class="small muted"><br>' + h(e.asama) +
        (e.yemek ? ' · harcama ' + tl(e.harcama) + ' · yemek kartı ' + tl(e.yemek) : '') + '</span></span><b class="amt">' + tl(e.toplam) + '</b></button>'; }).join(''));
    var K = P.kaynak;
    html += card('Veri kaynağı', '<div class="small">' + (P.bagsizSatir ? '<span style="color:var(--orange)">' + P.bagsizSatir + ' satır (' + tl(P.bagsizTutar, true) + ') bir donöre bağlı değil.</span> ' : 'Bütün satırlar bir donöre bağlı. ') +
      (P.tarihsiz ? '<span style="color:var(--red)">' + P.tarihsiz + ' harcama satırının tarihi yok; panele girmez.</span> ' : '') +
      'Harcama satırlarının ' + K.excelden + ' tanesi Excel’den Veri Al ile, ' + K.elle + ' tanesi elle ya da eski içe aktarmayla girildi.</div>' +
      (K.son.length ? tbl(['Son dosyalar', 'Tarih', 'Eklenen'], K.son.map(function (e) { return [e.dosya, new Date(e.t).toLocaleDateString('tr-TR'), e.eklenen]; })) : '') +
      (P.bagsizSatir ? '<button class="btn block" data-act="goto" data-h="/harcama/kayitlar" style="margin-top:8px" onclick="window.__hrEs=1">Bağlı olmayanları göster</button>' : ''));
    return { title: 'Süreç ve Harcama', html: html + '</div>' };
  }
  function ykForm(id) {
    var o = yrows.filter(function (z) { return z.r.id === id; })[0];
    if (!o) return;
    var r = o.r, oto = o.oto ? o.asama : o.otoAsama;
    var donors = D.filter(function (x) { return S(x.d.hk) || S(x.d.ad); }).sort(function (a, b) { return (b.d.top || b.d.sk || 0) - (a.d.top || a.d.sk || 0); });
    var cur = r.donorId || '';
    var dopts = '<option value=""' + (!cur ? ' selected' : '') + '>Otomatik' + (!r.donorId && o.x ? ' (' + h(o.x.d.ad) + (o.x.d.hk ? ' · ' + h(o.x.d.hk) : '') + ')' : !r.donorId ? ' (bulunamadı)' : '') + '</option>' +
      donors.map(function (x) { return '<option value="' + h(x.d.id) + '"' + (x.d.id === cur ? ' selected' : '') + '>' + h([x.d.ad, x.d.hk].filter(Boolean).join(' · ')) + (x.d.sk != null ? ' · SK ' + DT.fmt(x.d.sk) : '') + '</option>'; }).join('');
    openSheet('<h3>Yemek kartı yüklemesi</h3><div class="sub">' + h(DT.fmt(r.tarih)) + (r.saat ? ' ' + h(r.saat) : '') + ' · ' + h(r.ad) + ' · <b>' + tl(r.tutar, true) + '</b>' + (r.kart4 ? ' · kart …' + h(r.kart4) : '') + '</div>' +
      (r.aciklama || r.aciklama2 ? '<div class="calc small" style="margin-bottom:12px">' + h(r.aciklama) + (r.aciklama2 && r.aciklama2 !== r.aciklama ? '<br>' + h(r.aciklama2) : '') + '</div>' : '') +
      '<form id="ykform"><div class="field"><label>Aşama</label><div class="radios">' + [''].concat(YK.ASAMA).map(function (a) {
        var on = (r.asama || '') === a;
        return '<label class="' + (on ? 'on' : '') + '"><input type="radio" name="asama" value="' + h(a) + '"' + (on ? ' checked' : '') + '>' + (a ? h(a) : 'Otomatik: ' + h(oto)) + '</label>';
      }).join('') + '</div></div>' +
      '<div class="field"><label>Donör</label><select class="inp" name="donor">' + dopts + '</select><div class="hint">' + h(o.oto ? o.sebep : 'Aşama elle seçildi · otomatik: ' + oto) + '</div></div>' +
      '<div class="btns"><button type="button" class="btn danger" id="ykDel">Sil</button><button class="btn pri">Kaydet</button></div></form>');
    var f = $('#ykform');
    f.addEventListener('change', function () { f.querySelectorAll('.radios label').forEach(function (l) { l.classList.toggle('on', l.querySelector('input').checked); }); });
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var a = (f.querySelector('input[name=asama]:checked') || {}).value || '';
      r.asama = a || null; r.donorId = f.donor.value || null;
      closeSheet(); commit(); toast('Kaydedildi');
    });
    $('#ykDel').onclick = function () {
      confirmSheet('Yüklemeyi sil', DT.fmt(r.tarih) + ' · ' + r.ad + ' · ' + tl(r.tutar, true), 'Sil', true, function () {
        state.yemekKart = state.yemekKart.filter(function (z) { return z.id !== r.id; }); commit(); toast('Silindi');
      });
    };
  }

  function scrIsYuku() {
    var P = periodOf('iy'), R = DT.isYuku(state, D, pool, P.from, P.to), kesim = DT.kesimOf(state);
    var card = function (t, inner, note) { return '<div class="card pad"><h2>' + h(t) + '</h2>' + inner + (note ? '<div class="note">' + h(note) + '</div>' : '') + '</div>'; };
    var tur = state.lists.isTuru || DT.IS_TURU;
    var html = '<div class="page flush">' + groupSeg('dashboard', '/dash/isyuku') + periodBar('iy') +
      '<div class="summary">Dönem: ' + h(P.label) + ' · ' + (kesim != null ? 'Görev Kayıtları + ' + DT.fmt(kesim) + ' sonrası programdan canlı sayım' : 'programdaki görevlerden canlı sayım (Görev Kayıtları boş)') + '.</div>' +
      (state.gorevKayit.length ? '' : arsivCard('Görev Kayıtları'));
    html += card('Personel özeti', tbl(['Personel', 'Toplam', 'Kayıtlardan', 'Programdan (canlı)', 'Görevli gün', 'Hafta sonu', 'İzin günü'], R.rows.map(function (r) { return [r.ad, r.toplam, r.kayit, r.canli, r.gunN, r.hsonuN, r.izinN]; })),
      'Görevli gün: en az bir görevi olan farklı günler (izin hariç).');
    html += card('Görev türüne göre', tbl(['Personel'].concat(tur.filter(function (t) { return t !== 'İzin'; })), R.rows.map(function (r) { return [r.ad].concat(tur.filter(function (t) { return t !== 'İzin'; }).map(function (t) { return r.tur[t] || 0; })); })));
    var grups = ['Bağışçı takibi', 'Transfer', 'Ürün taşıma', 'Bağışçı kazanımı', 'Ofis / lab / koordinasyon', 'Kargo, eğitim ve diğer'];
    var named = R.rows.filter(function (r) { return r.toplam; });
    html += card('Ana gruplar', named.length ? barChart(named.map(function (r) { return r.ad; }), grups.slice(0, 3).map(function (g) { return named.map(function (r) { return r.ana[g] || 0; }); }), ['#2F6FB0', '#C2410C', '#008F99'], grups.slice(0, 3)) +
      tbl(['Personel'].concat(grups), named.map(function (r) { return [r.ad].concat(grups.map(function (g) { return r.ana[g] || 0; })); })) : emptyBox('Bu dönemde görev yok'));
    if (P.y) {
      var byP = {}; R.recs.forEach(function (rec) { if (rec.tur === 'İzin') return; var n = DT.inPersonel(state.lists, rec.personel) || 'Diğer / listede yok'; var m = DT.parts(rec.tarih); var o = byP[n] = byP[n] || { ad: n, ay: {} }; var key = m.y + '-' + pad2(m.m); o.ay[key] = (o.ay[key] || 0) + 1; });
      html += card('Aylık görev sayısı · ' + P.y, monthTable(Object.keys(byP).map(function (k) { return byP[k]; }), P.y));
    }
    return { title: 'İş Yükü', html: html + '</div>' };
  }
  function scrTasimaIst() {
    var P = periodOf('ts'), R = DT.tasimaStats(state, D, pool, P.from, P.to);
    var card = function (t, inner, note) { return '<div class="card pad"><h2>' + h(t) + '</h2>' + inner + (note ? '<div class="note">' + h(note) + '</div>' : '') + '</div>'; };
    var tot = R.rows.reduce(function (a, r) { return [a[0] + r.ic, a[1] + r.dis, a[2] + r.bizzat, a[3] + r.kurye, a[4] + r.toplam, a[5] + r.benzersiz]; }, [0, 0, 0, 0, 0, 0]);
    var html = '<div class="page flush">' + groupSeg('dashboard', '/dash/tasima') + periodBar('ts') + '<div class="summary">Dönem: ' + h(P.label) + ' · ' + R.n + ' taşıma · Taşıma Kayıtları + programdan gelen taşımalar (yurt dışı hariç).</div>' +
      (state.tasimaKayit.length ? '' : arsivCard('Taşıma Kayıtları')) +
      '<div class="kpis">' + [[tot[4], 'Toplam taşıma'], [tot[0], 'Şehir içi'], [tot[1], 'Şehir dışı'], [tot[2], 'Bizzat gitti'], [tot[3], 'Kurye karşılama / teslim'], [tot[5], 'Benzersiz taşıma']].map(function (k) {
        return '<div class="kpi"><div class="n">' + num(k[0]) + '</div><div class="l">' + h(k[1]) + '</div></div>'; }).join('') + '</div>';
    html += card('Personel başına', tbl(['Personel', 'Şehir içi', 'Şehir dışı', 'Bizzat', 'Kurye', 'Toplam', 'Benzersiz'], R.rows.map(function (r) { return [r.ad, r.ic, r.dis, r.bizzat, r.kurye, r.toplam, r.benzersiz]; }), ['Toplam'].concat(tot.slice(0, 2), tot.slice(2, 4), [tot[4], tot[5]])),
      'Şehir dışında AÇIKLAMA’da “kurye” geçiyorsa yöntem kurye karşılama / teslim sayılır.');
    html += card('Karşı şehir (şehir dışı)', R.sehirler.length ? tbl(['Şehir', 'Taşıma'], R.sehirler.map(function (c) { return [c.ad, c.n]; })) : emptyBox('Şehir dışı taşıma yok'));
    if (P.y) html += card('Aylık dağılım · ' + P.y, monthTable(R.rows.filter(function (r) { return r.toplam; }), P.y));
    return { title: 'Taşıma İstatistiği', html: html + '</div>' };
  }

  /* ================= EŞLEŞME (YENİ EŞLEŞME TABLOSU OABKM) ================= */
  // Kayıtlar IndexedDB'de ("eslesme") tutulur; istatistikler ES modülünde Excel formülleriyle aynı hesaplanır
  var esData = null, esCache = {}, esSaveTimer = null;
  function esYukle() {
    var bitti = function (d) {
      esData = d && d.kayitlar ? d : { kayitlar: [], bas: 2015 }; esCache = {}; dnOnbellek = null; yoOnbellek = null;
      if (dkOnce && window.VD) dkOnce.eslesme = VD.anlikEs(esData);
      var p = route();
      if (!p.length || p[0] === 'es' || (p[0] === 'g' && p[1] === 'eslesme') || (p[0] === 'takip' && p[1] === 'surec') || (p[0] === 'dash' && (p[1] === 'durma' || p[1] === 'asamalar' || p[1] === 'raporlar')) || (p[0] === 'donor' && p[1] !== 'yeni' && p[2] !== 'duzenle') || p[0] === 'kart' || p[0] === 'kartno' || p[0] === 'hasta') render(true);
    };
    IDB.get('eslesme').then(bitti, function () { bitti(null); });
  }
  function esDegisti() {
    dkEsKaydet(); dnOnbellek = null; yoOnbellek = null; pbPlanla();
    esCache = {};
    clearTimeout(esSaveTimer);
    esSaveTimer = setTimeout(function () { IDB.put('eslesme', esData).catch(function () { toast('Eşleşme kayıtları saklanamadı'); }); }, 250);
  }
  function esStats() { if (!esCache.stats) esCache.stats = ES.stats(esData, today); return esCache.stats; }
  function esKontrol() { if (!esCache.kontrol) esCache.kontrol = ES.kontrol(esData, today); return esCache.kontrol; }
  function esKontrolSay() { return esKontrol().reduce(function (a, k) { return a + k.n; }, 0); }
  // mükerrer donör, çok eşleşmeli hasta, çift kayıt (ES.mukerrer); kayıt değişince yeniden hesaplanır
  function esMk() { if (!esCache.mk) esCache.mk = ES.mukerrer(esData, today); return esCache.mk; }
  function esMkRozet(r) {
    var z = esMk().sira[r.id], o = [];
    if (!z) return o;
    if (z.cift) o.push('<span class="pillx p-red">Çift kayıt?</span>');
    if (z.top > 1) o.push('<span class="pillx p-mk">Mükerrer · ' + z.n + '. eşleşme</span>');
    if (z.hk) o.push('<span class="pillx p-hs">Hasta ' + h(ES.hastaYaz(r.hasta)) + (z.hn > 1 ? ' · ' + z.hn + ' eşleşme' : '') + '</span>');
    return o;
  }
  function esBul(id) { return (esData.kayitlar || []).filter(function (r) { return r.id === id; })[0] || null; }
  // donörün eşleşme kaydı (donör no’nun ilk 12 rakamı = Bağışçı Unit No)
  function esDizin() { if (!esData) return {}; if (!esCache.dizin) esCache.dizin = ES.unitDizin(esData); return esCache.dizin; }
  function esDonor(x) { return esData && esData.kayitlar.length ? ES.donorKaydi(esDizin(), x.d, today) : null; }
  function esYuklu() { return !!(esData && esData.kayitlar.length); }
  function esV(v) { return ES.bos(v) ? '' : S(v).trim(); }
  // Sonuç (Durum) boşken uyarı verilmez (1.0.92): kartta sonuç rozeti yalnız Durum girilmişse görünür; numune durumu kendi rozetinde durur
  function esDurumCls(r) {
    var d = DT.fold(esV(r.durum));
    if (d === 'nakil') return 'p-top';
    if (/rezerve/.test(d)) return 'p-asi';
    if (/serbest/.test(d)) return 'p-sk';
    return 'p-grey';
  }
  function esDurumAd(r) { return esV(r.durum); }
  function esDurumPill(r) { return esV(r.durum) ? '<span class="pillx ' + esDurumCls(r) + '">' + h(esV(r.durum)) + '</span>' : ''; }
  function esBos(baslik) {
    return '<div class="card pad"><h2>' + h(baslik || 'Eşleşme tablosunu yükleyin') + '</h2><div class="small muted" style="margin-bottom:12px">YENİ EŞLEŞME TABLOSU ' + h(ES.KOD) + ' Excel dosyanızı seçin; ANA TABLO’daki bütün eşleşmeler uygulamaya alınır, istatistikler Excel’deki gibi hesaplanır. Veriler yalnızca bu telefonda saklanır.</div>' +
      '<div class="btns"><button class="btn pri" data-act="esPick">' + I.up + 'Excel dosyası seç</button><button class="btn" data-act="esYeni">' + I.plus + 'Elle ekle</button></div></div>';
  }
  function esYukleniyor(t) { return { title: t || 'Eşleşme', back: true, html: '<div class="page">' + emptyBox('Eşleşme kayıtları yükleniyor…') + '</div>' }; }

  /* ---- Eşleşme ana sayfası (Excel'deki ANA SAYFA) ---- */
  function scrEsHome() {
    var g = GROUPS.eslesme;
    var html = '<div class="page">' + gBaslik(g.renk, I.link, g.ad, 'Kök hücre bağışçı eşleşmeleri ve devirler; istatistikleri Dashboard › Eşleşme’de');
    if (!esData) return { title: 'Eşleşme', html: html + emptyBox('Eşleşme kayıtları yükleniyor…') + '</div>' };
    var cards = gKartlar;
    if (!esData.kayitlar.length) html += esBos();
    else {
      var R = esStats(), Y = DT.year(today), j = R.Y.indexOf(Y), kn = esKontrolSay(), nt = R.numuneTop;
      var tile = function (n, l, s2, href, cls) { return '<button class="tile' + (cls ? ' ' + cls : '') + '" data-act="goto" data-h="' + href + '"><div class="n">' + h(n) + '</div><div class="l">' + h(l) + '</div><div class="s">' + h(s2) + '</div></button>'; };
      html += '<div class="tiles">' +
        tile(num(j >= 0 ? R.yillikTop.v[j] : 0), 'Bu yıl eşleşme (' + Y + ')', j > 0 ? 'Geçen yıl: ' + num(R.yillikTop.v[j - 1]) : 'Yıllık Eşleşme', '/es/yillik') +
        tile(num(R.bekleyenTop.top), 'Bekleyen eşleşme', 'Numune bekleniyor', '/es/bekleyen', R.bekleyenTop.top ? 'warn' : 'ok') +
        tile(j >= 0 && nt.v[j] != null ? RP.fmt(nt.v[j], 'dec1') + ' gün' : '–', 'Bu yıl ort. numune alım süresi', nt.top != null ? 'Genel ortalama: ' + RP.fmt(nt.top, 'dec1') + ' gün' : '', '/es/numune') +
        tile(num(kn), 'Veri kontrol uyarısı', kn ? 'Düzeltilmesi gereken kayıt' : 'Sorun yok', '/es/kontrol', kn ? 'warn' : 'ok') + '</div>' +
        '<button class="btn newdonor block" data-act="esYeni" style="margin-bottom:6px">' + I.plus + 'Yeni eşleşme ekle</button>';
    }
    html += '<div class="sec-title">Kayıt ve takip</div>' + cards(ES_SAYFA.kayit, g.renk) + dashBagi('eslesme');
    if (esData.kayitlar.length && personelMi()) html += '<div class="small muted" style="margin:10px 4px 0">' + num(esData.kayitlar.length) + ' eşleşme kaydı' + (esData.kaynak ? ' · Excel: ' + h(esData.kaynak) : '') + '. Tabloyu birim yöneticiniz günceller.</div>';
    else if (esData.kayitlar.length) {
      html += '<div class="sec-title">Tablo</div><div class="card pad"><div class="small muted" style="margin-bottom:10px">' + num(esData.kayitlar.length) + ' eşleşme kaydı' + (esData.kaynak ? ' · Excel: ' + h(esData.kaynak) : '') + '</div>' +
        '<div class="row" style="gap:8px;margin-bottom:10px"><span class="small grow">İstatistik başlangıç yılı</span><select class="inp" style="width:110px" data-act-change="esBas">' +
        (function () { var o = ''; for (var y = 2010; y <= DT.year(today); y++) o += '<option' + (y === +esData.bas ? ' selected' : '') + '>' + y + '</option>'; return o; })() + '</select></div>' +
        '<div class="btns"><button class="btn" data-act="esPick">' + I.up + 'Excel’den yeniden al</button><button class="btn" data-act="esExcel">' + I.down + 'Excel’e aktar</button></div></div>';
    }
    html += '<div class="hint" style="margin:8px 4px">Sayfaların üstündeki düğmelerle Eşleşme sayfaları arasında geçebilirsiniz. Kutucuklara dokununca ilgili sayfa açılır.</div></div>';
    return { title: 'Eşleşme', html: html };
  }

  /* ---- Donör süreci ve donör tipi: renkler, rozetler, süzgeç ----
   * Süreç sıralı dört adımdır: tek renk, açıktan koyuya. Tip risk durumudur: yeşil / turuncu / kırmızı, hep yazısıyla birlikte. */
  // süreç renkleri sıralı ölçek denetiminden geçti: tek ton, açıktan koyuya, komşu adımların parlaklık farkı ≥ 0,11, en açığı zeminde 2:1,
  // renk körlüğünde komşu adımlar ΔE ≥ 10; risk renkleri ΔE ≥ 9. Adımlar hep adıyla birlikte; dolgu içi yazı (dolguYazi) her adımda 4,5:1’i geçer.
  var ES_SUREC_RENK = ['#89BFC7', '#4EA0AC', '#1B7783', '#0F4C5C'], ES_TIP_RENK = ['#12805C', '#D97706', '#C62828'], ES_BOS_RENK = '#C5CCD3';
  var ES_SUREC_KISA = ['Beklemede', 'Randevu alındı', 'Numune alındı', 'DTL teslim edildi'], ES_TIP_KISA = ['Düşük riskli', 'Orta riskli', 'Yüksek riskli'];
  var ES_SUREC_BASLIK = ['Beklemede', 'Randevu', 'Numune', 'DTL teslim'];   // dar tablo başlıkları
  function esEkRozet(r) {
    var o = [], s = ES.surecNo(r), t = ES.tipNo(r);
    var st = s > 0 ? ES.adimTarih(r, s) : null;
    if (s >= 0) o.push('<span class="pillx p-s' + s + '">Süreç: ' + ['beklemede', 'randevu alındı', 'numune alındı', 'DTL teslim'][s] + (st != null ? ' ' + DT.fmtShort(st) : '') + '</span>');
    else if (esV(r.surec)) o.push('<span class="pillx p-grey">Süreç: ' + h(esV(r.surec)) + '</span>');
    if (t >= 0) o.push('<span class="pillx ' + ['p-top', 'p-asi', 'p-red'][t] + '">' + ES_TIP_KISA[t] + '</span>');
    else if (esV(r.tip)) o.push('<span class="pillx p-grey">Tip: ' + h(esV(r.tip)) + '</span>');
    return o;
  }
  function esEkSecim(anahtar, hepsi, list, bos) {
    var v = ui[anahtar] == null ? '' : String(ui[anahtar]);
    return '<select class="inp" data-ui="' + anahtar + '" aria-label="' + h(hepsi) + '"><option value="">' + h(hepsi) + '</option>' +
      list.map(function (ad, i) { return '<option value="' + i + '"' + (v === String(i) ? ' selected' : '') + '>' + h(ad) + '</option>'; }).join('') +
      '<option value="-1"' + (v === '-1' ? ' selected' : '') + '>' + h(bos) + '</option></select>';
  }
  /* ---- Eşleşme Kayıtları (ANA TABLO) ---- */
  var ES_FILTRE = [['', 'Tümü'], ['sonuc', 'Sonucu girilmemiş'], ['bekleyen', 'Numune bekleyen'], ['gelen', 'Devirle gelen'], ['giden', 'Devrettiğimiz'], ['mukerrer', 'Mükerrer donör'], ['coklu', 'Çok eşleşmeli hasta']];
  function esListe() {
    var q = DT.fold((ui.esAra || '').trim()), f = ui.esF || '', y = ui.esYil ? +ui.esYil : null, k = ui.esKbm || '';
    var sf = ui.esSurec == null || ui.esSurec === '' ? null : +ui.esSurec, tf = ui.esTip == null || ui.esTip === '' ? null : +ui.esTip;   // 0..2; -1: girilmemiş
    var sonuc = f === 'sonuc' ? ES.bekleyenListe(esData, 'sonuc') : null, bek = f === 'bekleyen' ? ES.bekleyenListe(esData, 'numune') : null, set = sonuc || bek;
    var ids = {}; if (set) set.forEach(function (r) { ids[r.id] = 1; });
    var terms = q ? q.split(/\s+/) : [], mkS = f === 'mukerrer' || f === 'coklu' ? esMk().sira : null;
    var arr = esData.kayitlar.filter(function (r) {
      if (set && !ids[r.id]) return false;
      if (mkS && !(mkS[r.id] && (f === 'mukerrer' ? mkS[r.id].top > 1 : mkS[r.id].hn > 1))) return false;
      if (f === 'gelen' && !ES.eqx(r.devir, 'Devreden GVM')) return false;
      if (f === 'giden' && !ES.eqx(r.devir, 'Devir Yapılan GVM')) return false;
      if (y && !(r.talep != null && DT.year(r.talep) === y)) return false;
      if (k && !ES.eqx(r.kbm, k)) return false;
      if (sf != null && ES.surecNo(r) !== sf) return false;
      if (tf != null && ES.tipNo(r) !== tf) return false;
      if (terms.length) { var hay = DT.fold([r.unit, r.ad, r.kbm, r.not, r.durum, r.devreden, r.devirYapilan, r.pers, r.surec, r.tip, r.gorus, r.hasta].join(' ')); if (!terms.every(function (t) { return hay.indexOf(t) >= 0; })) return false; }
      return true;
    });
    return arr.map(function (r, i) { return [r, i]; }).sort(function (a, b) { var ta = a[0].talep, tb = b[0].talep; return (ta == null) - (tb == null) || (tb || 0) - (ta || 0) || b[1] - a[1]; }).map(function (z) { return z[0]; });
  }
  function esItem(r, ek) {
    var t2 = [esV(r.unit), esV(r.kbm), r.talep != null ? 'Talep ' + DT.fmt(r.talep) : r.talepTx ? 'Talep “' + r.talepTx + '”' : ''].filter(Boolean).join(' · ');
    var chips = esMkRozet(r).concat(esEkRozet(r)), np = ES.npSon(r);
    if (np && np.muayene != null) chips.push('<span class="pillx p-pri">Muayene ' + DT.fmtShort(np.muayene) + (np.muayene === today ? ' · bugün' : '') + '</span>');
    if (esV(r.nDurum)) chips.push('<span class="pillx ' + (ES.eqx(r.nDurum, 'Alındı') ? 'p-top' : ES.eqx(r.nDurum, 'Beklemede') ? 'p-asi' : 'p-grey') + '">Numune: ' + h(esV(r.nDurum)) + (r.numune != null ? ' ' + DT.fmtShort(r.numune) : '') + '</span>');
    if (ES.eqx(r.devir, 'Devreden GVM')) chips.push('<span class="pillx p-sk">Gelen: ' + h(esV(r.devreden).replace(' GVM', '') || '?') + '</span>');
    if (ES.eqx(r.devir, 'Devir Yapılan GVM')) chips.push('<span class="pillx p-or">Devredildi: ' + h(esV(r.devirYapilan).replace(' GVM', '') || '?') + '</span>');
    if (esV(r.tur)) chips.push('<span class="pillx p-grey">' + h(esV(r.tur)) + (esV(r.yas) ? ' · ' + h(esV(r.yas)) : '') + '</span>');
    if (esV(r.pers)) chips.push('<span class="pillx p-grey">' + h(esV(r.pers)) + '</span>');
    return '<a class="item" data-act="goto" data-h="/es/kayit/' + h(r.id) + '"' + basHarfRozet(esV(r.ad) || esV(r.unit)) + '><div class="t1"><span class="name">' + h(esV(r.ad) || esV(r.unit) || '(adsız)') + '</span>' + esDurumPill(r) + '</div>' +
      '<div class="t2 ellipsis">' + h(t2) + '</div>' + (ek ? '<div class="t2">' + ek + '</div>' : '') + (chips.length ? '<div class="t3">' + chips.join('') + '</div>' : '') +
      (esV(r.gorus) ? '<div class="t2 muted ellipsis">Görüş: ' + h(r.gorus) + '</div>' : '') +
      (esV(r.not) ? '<div class="t2 muted ellipsis">' + h(r.not) + '</div>' : '') + '</a>';
  }
  function esListeHtml() {
    var arr = esListe(), lim = ui.esLim || 60;
    if (!arr.length) return '<div class="card">' + emptyBox('Eşleşen kayıt yok', 'Aramayı ya da süzgeçleri değiştirin.') + '</div>';
    return '<div class="summary">' + num(arr.length) + ' kayıt · yeni talep üstte</div><div class="card list">' + arr.slice(0, lim).map(function (r) { return esItem(r); }).join('') + '</div>' +
      (arr.length > lim ? '<button class="btn block" data-act="esMore">Daha fazla göster (' + num(arr.length - lim) + ')</button>' : '');
  }
  function scrEsKayitlar() {
    var html = '<div class="page flush">' + groupSeg('eslesme', '/es/kayitlar');
    if (!esData.kayitlar.length) return { title: 'Eşleşme Kayıtları', html: html + '<div class="page">' + esBos() + '</div></div>' };
    var ys = {}; esData.kayitlar.forEach(function (r) { if (r.talep != null) ys[DT.year(r.talep)] = 1; });
    html += '<div class="seg sub">' + ES_FILTRE.map(function (f) { return '<button class="' + ((ui.esF || '') === f[0] ? 'on' : '') + '" data-act="esF" data-v="' + f[0] + '">' + f[1] + '</button>'; }).join('') + '</div>' +
      '<div class="toolbar"><div class="search grow">' + I.search + '<input class="inp" type="search" placeholder="Unit no, ad soyad, hasta kodu, not…" value="' + h(ui.esAra || '') + '" data-ui="esAra"></div></div>' +
      '<div class="toolbar"><select class="inp" data-ui="esYil"><option value="">Tüm yıllar</option>' + Object.keys(ys).sort().reverse().map(function (y) { return '<option' + (String(ui.esYil) === y ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select>' +
      '<select class="inp" data-ui="esKbm"><option value="">Tüm KBM’ler</option>' + ES.KBM.map(function (k) { return '<option' + (ui.esKbm === k ? ' selected' : '') + '>' + h(k) + '</option>'; }).join('') + '</select></div>' +
      '<div class="toolbar">' + esEkSecim('esSurec', 'Tüm süreçler', ES.SUREC, 'Süreci girilmemiş') + esEkSecim('esTip', 'Tüm tipler', ES.TIP, 'Tipi girilmemiş') + '</div>' +
      '<div id="eslist">' + esListeHtml() + '</div></div><button class="fab" data-act="esYeni" aria-label="Yeni eşleşme">' + I.plus + '</button>';
    return { title: 'Eşleşme Kayıtları', html: html };
  }

  /* ---- Eşleşme formu ---- */
  function scrEsForm(id) {
    var yeni = id === 'yeni', r = yeni ? ES.yeni() : esBul(id);
    if (!r) return { title: 'Eşleşme', back: true, html: '<div class="page">' + emptyBox('Kayıt bulunamadı', 'Silinmiş olabilir.') + '</div>' };
    var sel = function (name, label, list, val, hint, groups) {
      var v = esV(val), found = false, o = '<option value="">— seçin —</option>';
      var opt = function (x) { var on = !found && v && ES.eqx(x, v); if (on) found = true; return '<option' + (on ? ' selected' : '') + '>' + h(x) + '</option>'; };
      if (groups) groups.forEach(function (g2) { o += '<optgroup label="' + h(g2[0]) + '">' + g2[1].map(opt).join('') + '</optgroup>'; });
      else o += list.map(opt).join('');
      if (v && !found) o += '<option selected>' + h(v) + '</option>';
      return '<div class="field"><label>' + label + '</label><select class="inp" name="' + name + '">' + o + '</select>' + (hint ? '<div class="hint">' + hint + '</div>' : '') + '</div>';
    };
    var txt = function (name, label, val, extra) { return '<div class="field"><label>' + label + '</label><input class="inp" name="' + name + '" value="' + h(esV(val)) + '"' + (extra || '') + '></div>'; };
    // tek seçimli düğme grubu (radyo): seçilmedi + listedeki değerler; listede olmayan kayıtlı değer ayrıca gösterilir
    var secim = function (name, label, list, val, cls, hint, sirali) {
      var v = esV(val), var_ = list.indexOf(v) >= 0;
      var dugme = function (deger, ad, c) { return '<label class="sc' + (c ? ' ' + c : '') + '"><input type="radio" name="' + name + '" value="' + h(deger) + '"' + (deger === v ? ' checked' : '') + '><span>' + ad + '</span></label>'; };
      return '<div class="field"><label id="es_' + name + '">' + label + '</label><div class="secim" role="radiogroup" aria-labelledby="es_' + name + '">' +
        dugme('', 'Seçilmedi', 'yok') + list.map(function (x, i) { return dugme(x, (sirali ? '<b>' + (i + 1) + '</b>' : '<i></i>') + h(x), cls + i); }).join('') +
        (v && !var_ ? dugme(v, h(v), '') : '') + '</div>' + (hint ? '<div class="hint">' + hint + '</div>' : '') + '</div>';
    };
    var tarih = function (name, label) {
      var tx = r[name + 'Tx'];
      return '<div class="field"><label>' + label + '</label><input class="inp" type="date" name="' + name + '" value="' + (r[name] != null ? DT.iso(r[name]) : '') + '">' +
        (tx ? '<div class="hint" style="color:var(--red)">Excel’de tarih değil, metin olarak yazılmış: “' + h(tx) + '”. Doğru tarihi seçin.</div>' : '') + '</div>';
    };
    if (!yeni && ui.npKid !== r.id) { ui.npKid = r.id; npSuz('k'); ui.npSuz.k = {}; }   // başka kayıtta süzgeçler sıfırdan
    var mkR = yeni ? [] : esMkRozet(r);
    var html = '<div class="page">' + (mkR.length ? '<div class="esserit">' + mkR.join('') + '<button type="button" class="eslink" data-act="goto" data-h="/es/mukerrer">Mükerrer ve Çoklu ›</button></div>' : '') +
      (yeni ? '' : esDonorBag(r) + npKayitKart(r) + npIlListe()) + '<form id="esform" autocomplete="off"><div class="card pad">' +
      '<div class="formsec">Bağışçı</div>' +
      txt('unit', 'Bağışçı Unit No', r.unit, ' autocapitalize="characters" placeholder="T00…"') + '<div class="esbag" id="esUnitUy" hidden></div>' + txt('ad', 'Bağışçının adı soyadı', r.ad) +
      '<div class="grid2">' + sel('cins', 'Cinsiyet', ES.CINSIYET, r.cins) + sel('kbm', ES.KOD + ' Bağlıları', ES.KBM, r.kbm) + '</div>' +
      sel('gvm', 'Bağışta bulunulan GVM', ES.GVM, r.gvm) +
      '<div class="formsec">Devir</div>' +
      sel('devir', 'Devir durumu', ES.DEVIR, r.devir, 'Devreden GVM: başka bölgeden bize gelen · Devir Yapılan GVM: bizim başka bölgeye devrettiğimiz (istatistiklere girmez).') +
      '<div class="grid2">' + sel('devreden', 'Devreden KHBM', ES.BOLGE, r.devreden) + sel('devirYapilan', 'Devir yapılan KHBM', ES.BOLGE, r.devirYapilan) + '</div>' +
      tarih('devirT', 'Devir tarihi') +
      '<div class="formsec">Eşleşme</div>' +
      '<div class="grid2">' + tarih('talep', 'Talep tarihi') + '<div class="field"><label>Eşleşme oranı</label><input class="inp" name="oran" list="esOran" value="' + h(esV(r.oran)) + '" placeholder="10\\10"><datalist id="esOran">' + ES.ORAN.map(function (o) { return '<option value="' + h(o) + '">'; }).join('') + '</datalist></div></div>' +
      '<div class="field"><label for="esHasta">Hasta kodu</label><input class="inp" id="esHasta" name="hasta" value="' + h(ES.hastaYaz(r.hasta)) + '" autocapitalize="characters" autocomplete="off" placeholder="ör. KK37754P">' +
      '<div class="hint">Eşleşmenin yapıldığı hastanın TÜRKÖK kodu. Aynı hastaya gelen eşleşmeler bu kodla birlikte gösterilir. TC kimlik numarası yazmayın.</div></div>' +
      '<div class="esbag" id="esHastaUy" hidden></div>' +
      '<div class="grid2">' + sel('alim', 'Kök hücre alım yeri', ES.ALIM, r.alim) + sel('yas', 'Hasta yaş', ES.YAS, r.yas) + '</div>' +
      sel('tur', 'Hasta türü', ES.TUR, r.tur) +
      '<div class="formsec">Konfirmasyon numunesi</div>' +
      '<div class="grid2">' + sel('nDurum', 'Numune durumu', ES.NUMUNE, r.nDurum) + tarih('numune', 'Numune alındı / alınmadı tarihi') + '</div>' +
      '<div class="formsec">Donör süreci ve tipi</div>' +
      secim('surec', 'Donör süreci', ES.SUREC, yeni ? ES.SUREC[0] : ES.surecAd(r.surec), 'sr', 'Bağışçıyla yürütülen işin geldiği adım. Numune Alındı ya da DTL Teslim Edildi seçilince ' +
        'konfirmasyon numunesi “Alındı” olur; numune durumu “Alındı” yapılınca süreç Numune Alındı’ya geçer. Dashboard › Eşleşme › Süreç ve Tip’te sayılır.', true) +
      // numune alındı tarihi ayrı alan değil: konfirmasyon numunesinin tarihidir (bu kutu ona bağlı, birini değiştirmek ötekini de değiştirir)
      '<div class="grid2" id="esSurecT">' + '<div data-adim="1">' + tarih('randevuT', 'Randevu alındı tarihi') + '</div>' +
      '<div data-adim="2"><div class="field"><label for="esNumAl">Numune alındı tarihi</label><input class="inp" type="date" id="esNumAl" value="' + (r.numune != null ? DT.iso(r.numune) : '') + '">' +
      '<div class="hint">Konfirmasyon numunesinin tarihi</div></div></div>' +
      '<div data-adim="3">' + tarih('dtlT', 'DTL teslim tarihi') + '</div></div>' +
      secim('tip', 'Donör tipi', ES.TIP, ES.tipAd(r.tip), 'rk', 'Bağışçının risk değerlendirmesi.') +
      '<div class="field"><label for="esGorus">Görüş</label><textarea class="inp" id="esGorus" name="gorus" rows="3" placeholder="Bağışçıyla ilgili değerlendirmeniz; donör tipinin gerekçesi">' + h(S(r.gorus)) + '</textarea></div>' +
      '<div class="formsec">Sonuç</div>' +
      sel('durum', 'Durum', ES.DURUM, r.durum) +
      sel('neden', 'Vazgeçme / inaktivasyon nedeni', null, r.neden, '', [['Vazgeçme nedeni', ES.NEDEN_VAZGECME], ['İnaktivasyon nedeni', ES.NEDEN_INAKTIVASYON]]) +
      sel('pers', 'İlgilenen personel', state.lists.personel, r.pers, 'Personel İstatistiği’nde görüşme olarak sayılır.') +
      '<div class="field"><label>Notlar</label><textarea class="inp" name="not" rows="3">' + h(S(r.not)) + '</textarea></div>' +
      '</div><div class="btns" style="margin-top:4px">' + (yeni ? '<button type="button" class="btn" data-act="back">Vazgeç</button>' : '<button type="button" class="btn danger" id="esSil">Sil</button>') +
      '<button class="btn pri">Kaydet</button></div></form></div>';
    return {
      title: yeni ? 'Yeni eşleşme' : (esV(r.ad) || 'Eşleşme'), back: true, html: html, after: function () {
        var f = $('#esform');
        f.addEventListener('submit', function (ev) {
          ev.preventDefault();
          var o = Object.assign({}, r);
          ['unit', 'ad', 'cins', 'gvm', 'kbm', 'devir', 'devreden', 'devirYapilan', 'alim', 'oran', 'yas', 'tur', 'nDurum', 'durum', 'neden', 'pers'].forEach(function (k) { o[k] = f[k].value.trim(); });
          o.unit = o.unit.toLocaleUpperCase('tr-TR'); o.not = f.not.value.trim();
          o.surec = f.surec.value; o.tip = f.tip.value; o.gorus = f.gorus.value.trim();
          o.hasta = ES.hastaYaz(f.hasta.value);
          var hs = ES.hastaSorun(o.hasta);
          if (hs) { toast(hs); f.hasta.focus(); return; }
          // süreç tarihleri: ulaşılmamış adımın tarihi tutulmaz; süreç seçilmemişse (ya da listede yoksa) tarihlere dokunulmaz
          var adim = ES.SUREC.indexOf(o.surec);
          if (adim >= 0) [['randevuT', 1], ['dtlT', 3]].forEach(function (z) {
            var k = z[0], v = adim >= z[1] ? DT.fromIso(f[k].value) : null;
            if (v != null || adim < z[1]) { o[k] = v; delete o[k + 'Tx']; } else { o[k] = null; if (!r[k + 'Tx'] || r[k] != null) delete o[k + 'Tx']; }
          });
          ['talep', 'devirT', 'numune'].forEach(function (k) {
            var v = DT.fromIso(f[k].value);
            if (v != null) { o[k] = v; delete o[k + 'Tx']; } else { o[k] = null; if (!r[k + 'Tx'] || r[k] != null) delete o[k + 'Tx']; }
          });
          if (!o.unit && !o.ad) { toast('Unit no ya da ad soyad girin'); return; }
          if (o.talep == null && !o.talepTx) { toast('Talep tarihini girin'); return; }
          var sorun = adim >= 1 ? ES.surecSorun(o, today).filter(function (x) { return /tarihi/.test(x); }) : [];
          if (sorun.length) { toast('Tarihi kontrol edin: ' + sorun[0]); return; }
          var kaydet = function () {
            if (yeni) { o.no = esData.kayitlar.reduce(function (m, z) { return Math.max(m, z.no || 0); }, 0) + 1; esData.kayitlar.push(o); }
            else { var i = esData.kayitlar.indexOf(r); if (i >= 0) esData.kayitlar[i] = o; }
            esDegisti(); toast(yeni ? 'Eşleşme eklendi' : 'Kaydedildi'); history.back();
          };
          // çift kayıt: aynı bağışçı aynı talep tarihiyle zaten kayıtlıysa (ve bu durumu bu kayıt yeni yaratıyorsa) onay istenir
          var once = yeni ? {} : ES.benzer(esData, r).cift.reduce(function (m, z) { m[z.id] = 1; return m; }, {});
          var cf = ES.benzer(esData, o).cift.filter(function (z) { return !once[z.id]; });
          if (cf.length) {
            confirmSheet('Çift kayıt olabilir', (esV(cf[0].ad) || esV(cf[0].unit)) + ' · talep ' + DT.fmt(cf[0].talep) + ' zaten kayıtlı' + (esDurumAd(cf[0]) ? ' (' + esDurumAd(cf[0]) + ')' : '') + '.\n\n' +
              'Aynı eşleşmeyse kaydetmeyin. Aynı gün başka bir hasta için gelen ayrı bir eşleşmeyse iki kayda da Hasta Kodu yazın.', 'Yine de kaydet', true, kaydet);
            return;
          }
          kaydet();
        });
        // bağışçının ve hastanın öbür eşleşmeleri: Unit No, talep tarihi ya da hasta kodu yazıldıkça güncellenir (satıra dokununca özet açılır)
        var bagSatir = function (q, hastaIcin) {
          var z = [hastaIcin ? esV(q.ad) || esV(q.unit) || '(adsız)' : '', q.talep != null ? 'Talep ' + DT.fmt(q.talep) : q.talepTx ? 'Talep “' + q.talepTx + '”' : 'Talep tarihi yok'].filter(Boolean).join(' · ');
          var alt = [ES.eqx(q.nDurum, 'Alındı') ? 'numune alındı' + (q.numune != null ? ' ' + DT.fmt(q.numune) : '') : esV(q.nDurum) ? 'numune: ' + esV(q.nDurum).toLocaleLowerCase('tr') : '',
            !hastaIcin && ES.hastaAnahtar(q.hasta) ? 'hasta ' + ES.hastaYaz(q.hasta) : '', esV(q.neden), esV(q.pers)].filter(Boolean).join(' · ');
          return '<button type="button" class="esbs" data-act="esBag" data-id="' + h(q.id) + '"><span class="l1"><b>' + h(z) + '</b>' + esDurumPill(q) + '</span>' +
            (alt ? '<span class="l2">' + h(alt) + '</span>' : '') + '</button>';
        };
        var bagListe = function (L, hastaIcin) { return '<div class="esbl">' + L.slice(0, 4).map(function (q) { return bagSatir(q, hastaIcin); }).join('') + '</div>' + (L.length > 4 ? '<div class="l3">ve ' + (L.length - 4) + ' kayıt daha: Mükerrer ve Çoklu sayfasında.</div>' : ''); };
        var bagGuncelle = function () {
          var o = { id: r.id, unit: f.unit.value, talep: DT.fromIso(f.talep.value), hasta: f.hasta.value }, B = ES.benzer(esData, o);
          var uy = $('#esUnitUy'), hy = $('#esHastaUy'), a = '', b = '';
          if (B.donor.length) {
            var num0 = B.donor.filter(function (q) { return ES.numuneAlT(q) != null; })[0];
            a = '<div class="esbt">' + I.link + '<span>Bu bağışçının <b>' + B.donor.length + '</b> eşleşmesi daha var (mükerrer)</span></div>' +
              (B.cift.length ? '<div class="esbu">Aynı talep tarihiyle kayıtlı: çift kayıt olabilir. Başka bir hasta içinse hasta kodunu yazın.</div>' : '') + bagListe(B.donor, false) +
              (num0 ? '<div class="l3">Bu bağışçıdan daha önce konfirmasyon numunesi alınmış: ' + DT.fmt(ES.numuneAlT(num0)) + '.</div>' : '');
          }
          var hk = ES.hastaAnahtar(f.hasta.value), hs = ES.hastaSorun(f.hasta.value);
          if (hs) b = '<div class="esbu">' + h(hs) + '.</div>';
          else if (hk) {
            var bs = {}, nb = 0; B.hasta.forEach(function (q) { var d = ES.donorAnahtar(q) || q.id; if (!bs[d]) { bs[d] = 1; nb++; } });
            var kart = DT.hastalar(D).some(function (P) { return P.k === hk; });
            b = (B.hasta.length ? '<div class="esbt">' + IK.hasta + '<span>Bu hastaya <b>' + B.hasta.length + '</b> eşleşme daha gelmiş (' + nb + ' bağışçı)</span></div>' + bagListe(B.hasta, true) :
              '<div class="l3">Bu hasta koduyla başka eşleşme yok.</div>') +
              (kart ? '<div class="l3">Donör Takip’te bu hastanın kartı var: Donör Kayıt ve Arşiv › Hasta Kartları.</div>' : '');
          } else {
            // öneri: Donör Takip’te bu bağışçının sürecindeki hasta kodu
            var dk = ES.unitAnahtar(f.unit.value), kodlar = [];
            if (dk) D.forEach(function (x) { var c = ES.hastaYaz(x.d.hk); if (ES.unitAnahtar(x.d.dno) === dk && ES.hastaAnahtar(c) && !ES.hastaSorun(c) && kodlar.indexOf(c) < 0) kodlar.push(c); });
            if (kodlar.length) b = '<div class="l3">Donör Takip’te bu bağışçının hasta kodu:</div><div class="esbk">' + kodlar.slice(0, 4).map(function (c) {
              return '<button type="button" class="chip" data-kod="' + h(c) + '">' + h(c) + ' · kullan</button>'; }).join('') + '</div>';
          }
          // içerik değişmediyse kutu yeniden yazılmaz: alandan çıkarken (change) satır yenilenirse o satıra yapılan dokunuş kaybolur
          if (a !== sonA) { uy.innerHTML = a; sonA = a; }
          if (b !== sonB) { hy.innerHTML = b; sonB = b; }
          uy.hidden = !a; uy.classList.toggle('uyari', B.cift.length > 0);
          hy.hidden = !b; hy.classList.toggle('uyari', !!hs);
        };
        var bagZ, sonA = null, sonB = null;
        ['unit', 'talep', 'hasta'].forEach(function (k) {
          f[k].addEventListener('input', function () { clearTimeout(bagZ); bagZ = setTimeout(bagGuncelle, 180); });
          f[k].addEventListener('change', bagGuncelle);
        });
        $('#esHastaUy').addEventListener('click', function (ev) { var b = ev.target.closest('[data-kod]'); if (b) { f.hasta.value = b.dataset.kod; bagGuncelle(); } });
        bagGuncelle();
        var ayna = $('#esNumAl'), NA = ES.NUMUNE_ADIM;
        var adimGoster = function (doldur) {
          var a = ES.SUREC.indexOf(f.surec.value), kutu = $('#esSurecT');
          kutu.hidden = a < 1;
          Array.prototype.forEach.call(kutu.children, function (el) {
            var n = +el.dataset.adim, inp = el.querySelector('input');
            el.hidden = a < n;
            if (doldur && a === n && !inp.value) { inp.value = DT.iso(today); if (inp === ayna) f.numune.value = ayna.value; }
          });
        };
        // süreç ile konfirmasyon numunesi birlikte yürür (kaydetmeden önce formda görünür):
        // · süreç Numune Alındı ya da sonrası seçilince numune durumu “Alındı” olur (Alınmadı / Devir tarihi numune tarihi sayılmaz, silinir);
        //   süreç yeniden geri alınırsa bu değişiklik geri döner (otoN: açılıştaki değerler).
        // · numune durumu “Alındı” seçilince süreç Beklemede ya da Randevu Alındı’daysa Numune Alındı’ya geçer; “Alındı” geri alınırsa süreç
        //   eski adımına döner (otoS). Kullanıcı ötekini elle değiştirirse kendiliğinden geri alma yapılmaz.
        var ilk = { d: f.nDurum.value, t: f.numune.value }, otoN = false, otoS = null;
        var secDurum = function (v) { f.nDurum.value = v; if (f.nDurum.value !== v) { var o = document.createElement('option'); o.textContent = v; f.nDurum.appendChild(o); f.nDurum.value = v; } };
        var secSurec = function (v) { Array.prototype.forEach.call(f.querySelectorAll('input[name="surec"]'), function (el) { el.checked = el.value === v; }); };
        var alindiMi = function () { return ES.eqx(f.nDurum.value.trim(), 'Alındı'); };
        Array.prototype.forEach.call(f.querySelectorAll('input[name="surec"]'), function (el) {
          el.addEventListener('change', function () {
            var a = ES.SUREC.indexOf(f.surec.value);
            otoS = null;
            if (a >= NA && !alindiMi()) {
              var bos = ES.bos(f.nDurum.value) || ES.eqx(f.nDurum.value.trim(), 'Beklemede');
              secDurum('Alındı'); if (!bos) f.numune.value = '';
              otoN = true;
            } else if (a < NA && otoN) { secDurum(ilk.d); f.numune.value = ilk.t; otoN = false; }
            ayna.value = f.numune.value;
            adimGoster(true);
          });
        });
        f.nDurum.addEventListener('change', function () {
          otoN = false;
          var a = ES.SUREC.indexOf(f.surec.value);
          if (alindiMi() && a >= 0 && a < NA) { otoS = f.surec.value; secSurec(ES.SUREC[NA]); adimGoster(false); }
          else if (!alindiMi() && otoS != null && a === NA) { secSurec(otoS); otoS = null; adimGoster(false); }
        });
        var aynala = function () { ayna.value = f.numune.value; }, geri = function () { f.numune.value = ayna.value; };
        f.numune.addEventListener('input', aynala); f.numune.addEventListener('change', aynala);
        ayna.addEventListener('input', geri); ayna.addEventListener('change', geri);
        adimGoster(false);
        var del = $('#esSil');
        if (del) del.onclick = function () {
          confirmSheet('Eşleşme kaydını sil', (esV(r.ad) || esV(r.unit)) + (r.talep != null ? ' · talep ' + DT.fmt(r.talep) : '') + ' kaydı silinecek.', 'Sil', true, function () {
            esData.kayitlar = esData.kayitlar.filter(function (z) { return z !== r; }); esDegisti(); toast('Kayıt silindi'); history.back();
          });
        };
      }
    };
  }

  /* ---- NAKİL PLANLAMA (TÜRKÖK’teki NAKİL PLANLAMA tablosu) ----
   * Bölümün sayfası bütün kayıtların planlarını, eşleşme kaydının sayfası yalnız o kaydınkini aynı tabloda gösterir: başlık satırı
   * (solda yeni satır ve süzgeçleri temizleme düğmeleri), altında süzgeç satırı (yazı: içinde geçen; tarih: o gün), satırlar, sonda “…” menüsü.
   * İptal edilen satır pembe ve “İPTAL” etiketli. Değerler TÜRKÖK’teki gibi büyük harfle yazılır. */
  var NP_SUZ = ['donor'].concat(ES.NP_ALANLAR.map(function (a) { return a[0]; }));
  var NP_F = [['', 'Tümü'], ['gecerli', 'Geçerli'], ['yakin', 'Yaklaşan muayene'], ['iptal', 'İptal edilen']];
  function npSuz(ctx) { ui.npSuz = ui.npSuz || {}; return (ui.npSuz[ctx] = ui.npSuz[ctx] || {}); }
  function npSuzgec(L, ctx) {
    var F = npSuz(ctx), K = NP_SUZ.filter(function (k) { return F[k] != null && F[k] !== ''; });
    if (!K.length) return L;
    return L.filter(function (z) {
      return K.every(function (k) {
        if (ES.NP_TARIH[k]) return z.p[k] === F[k];
        var t = k === 'donor' ? [esV(z.r.ad), esV(z.r.unit)].join(' ') : S(z.p[k]);
        return DT.fold(t).indexOf(DT.fold(S(F[k]).trim())) >= 0;
      });
    });
  }
  function npHepsi() { return ES.npSirala(ES.npHepsi(esData)); }
  function npKayitSatir(r) { return r ? ES.npSirala((r.nakil || []).map(function (p) { return { r: r, p: p }; })) : []; }
  function npYakin(L) {
    return L.filter(function (z) { return !z.p.iptal && z.p === ES.npSon(z.r) && z.p.muayene != null && z.p.muayene >= today; })
      .sort(function (a, b) { return a.p.muayene - b.p.muayene; });
  }
  function npBolumSatir() {
    var L = npHepsi(), f = ui.npF || '';
    if (f === 'gecerli') return L.filter(function (z) { return !z.p.iptal; });
    if (f === 'iptal') return L.filter(function (z) { return z.p.iptal; });
    if (f === 'yakin') return npYakin(L);
    return L;
  }
  function npIlListe() { return $('#npIller') ? '' : '<datalist id="npIller">' + ((window.HR && HR.ILLER) || []).map(function (il) { return '<option value="' + h(il) + '">'; }).join('') + '</datalist>'; }
  function npSayYazi(ctx, L) { var M = npSuzgec(L, ctx); return (M.length === L.length ? num(L.length) : num(M.length) + ' / ' + num(L.length)) + ' satır'; }
  function npTablo(ctx, L, kid, lim) {
    var F = npSuz(ctx), donorlu = ctx === 's';
    var dug = '<div class="npdug"><button type="button" class="npekle" data-act="npYeni"' + (kid ? ' data-kid="' + h(kid) + '"' : '') + ' aria-label="Yeni nakil planı satırı">' + I.plus + '</button>' +
      '<button type="button" class="npyenile" data-act="npYenile" data-ctx="' + ctx + '" aria-label="Süzgeçleri temizle">' + IK.yenile + '</button></div>';
    var th = '<tr><th class="npb">' + dug + (donorlu ? '<span>BAĞIŞÇI</span>' : '') + '</th>' + ES.NP_ALANLAR.map(function (a) { return '<th>' + h(upperTR(a[1])) + '</th>'; }).join('') +
      '<th class="npm"><span class="sr">Satır işlemleri</span></th></tr>';
    var suz = function (k, ad) {
      var v = F[k], tarih = !!ES.NP_TARIH[k], dolu = v != null && v !== '';
      return '<td><div class="npsz' + (dolu ? ' on' : '') + '">' + (tarih ? '<input class="inp" type="date" data-np="' + k + '" data-ctx="' + ctx + '" value="' + (dolu ? DT.iso(v) : '') + '"' :
        '<input class="inp" type="search" data-np="' + k + '" data-ctx="' + ctx + '" value="' + h(dolu ? v : '') + '"' + (k === 'il' || k === 'il1' ? ' list="npIller"' : '') + ' autocomplete="off"') +
        ' aria-label="' + h(ad) + ' süzgeci">' + IK.suzgec + '</div></td>';
    };
    return '<div class="tscroll npwrap"><table class="t tsticky np np' + ctx + '" data-ctx="' + ctx + '"' + (kid ? ' data-kid="' + h(kid) + '"' : '') + '><thead>' + th +
      '<tr class="npsuz">' + (donorlu ? suz('donor', 'Bağışçı') : '<td></td>') + ES.NP_ALANLAR.map(function (a) { return suz(a[0], a[1]); }).join('') + '<td></td></tr></thead>' +
      '<tbody id="npGovde-' + ctx + '">' + npSatirlar(ctx, L, lim) + '</tbody></table></div>';
  }
  function npSatirlar(ctx, L, lim) {
    var M = npSuzgec(L, ctx), nk = ES.NP_ALANLAR.length + 2, n = lim || M.length;
    if (!M.length) return '<tr class="npbos"><td colspan="' + nk + '">' + (L.length ? 'Süzgece uyan satır yok. ⟳ ile süzgeçleri temizleyin.' : 'Henüz nakil planı yok. + ile ilk satırı ekleyin.') + '</td></tr>';
    return M.slice(0, n).map(function (z, i) {
      var p = z.p, ip = (p.iptal ? '<span class="npiptal">İPTAL</span>' : '') + (ES.izinDolu(p.izin) ? '<span class="npizin">İZİN</span>' : '');
      var ilk = ctx === 's' ? '<td class="npd"><a data-act="goto" data-h="/es/kayit/' + h(z.r.id) + '"><b>' + h(upperTR(esV(z.r.ad) || esV(z.r.unit) || '(adsız)')) + '</b>' +
        (esV(z.r.unit) && esV(z.r.ad) ? '<span>' + h(esV(z.r.unit)) + '</span>' : '') + '</a>' + ip + '</td>' : '<td class="nps">' + (i + 1) + ip + '</td>';
      return '<tr' + (p.iptal ? ' class="npip"' : '') + '>' + ilk + ES.NP_ALANLAR.map(function (a) {
        var v = p[a[0]];
        return ES.NP_TARIH[a[0]] ? '<td class="npt">' + (v != null ? DT.fmt(v) : '') + '</td>' : '<td class="npx">' + h(upperTR(v)) + '</td>';
      }).join('') + '<td class="npm"><button type="button" class="npmenu" data-act="npMenu" data-kid="' + h(z.r.id) + '" data-pid="' + h(p.id) + '" aria-label="Satır işlemleri: ' +
        h(upperTR(p.yapan)) + (p.muayene != null ? ' ' + DT.fmt(p.muayene) : '') + '">' + IK.dots + '</button></td></tr>';
    }).join('') + (M.length > n ? '<tr class="npdaha"><td colspan="' + nk + '"><button type="button" class="btn block" data-act="npMore">Daha fazla göster (' + num(M.length - n) + ')</button></td></tr>' : '');
  }
  var npZaman;
  function npSuzDegisti(el) {
    var ctx = el.dataset.ctx, k = el.dataset.np, F = npSuz(ctx);
    F[k] = ES.NP_TARIH[k] ? DT.fromIso(el.value) : el.value;
    if (F[k] == null || F[k] === '') delete F[k];
    var kutu = el.closest('.npsz'); if (kutu) kutu.classList.toggle('on', F[k] != null);
    clearTimeout(npZaman);
    npZaman = setTimeout(function () { npGovdeYaz(ctx); }, ES.NP_TARIH[k] ? 0 : 150);
  }
  function npGovdeYaz(ctx) {
    var tb = $('#npGovde-' + ctx); if (!tb) return;
    var L = ctx === 's' ? npBolumSatir() : npKayitSatir(esBul(tb.closest('table').dataset.kid));
    tb.innerHTML = npSatirlar(ctx, L, ctx === 's' ? ui.npLim || 100 : 0);
    var say = $('#npSay-' + ctx); if (say) say.textContent = npSayYazi(ctx, L);
  }
  // eşleşme kaydının sayfasındaki kart (formun üstünde; plan eklenince yalnız bu kart yenilenir, formdaki kaydedilmemiş değişiklikler kalır)
  function npKayitKart(r) {
    var L = npKayitSatir(r), son = ES.npSon(r);
    return '<div class="card pad npkart" id="npKart"><div class="nphead"><h2>Nakil planlama</h2><span class="small muted" id="npSay-k">' + npSayYazi('k', L) + '</span>' +
      (son ? '<span class="pillx p-pri">Güncel: ' + h(upperTR(son.yapan)) + (son.muayene != null ? ' · muayene ' + DT.fmt(son.muayene) : '') + '</span>' : '') + '</div>' + npTablo('k', L, r.id) +
      '<div class="hint">' + (L.length ? 'Pembe satır iptal edilmiştir. Satırın sonundaki ⋯ ile düzenleyin, kopyalayın, iptal edin ya da silin.' :
        'TÜRKÖK’teki Nakil Planlama tablosu: işlemi yapan, muayene tarihleri, hücre kaynağı ve aferez ili. + ile ekleyin; yeni satır son plandan doldurulur.') + '</div></div>';
  }
  function npSonra(r) {
    var k = $('#npKart');
    if (k && route()[1] === 'kayit') { k.outerHTML = npKayitKart(r); var y = $('#npKart'); if (y) etiketBagla(y); }
    else render(true);
  }
  function scrEsNakil() {
    var html = '<div class="page flush">' + groupSeg('eslesme', '/es/nakil');
    if (!esData.kayitlar.length) return { title: 'Nakil Planlama', html: html + '<div class="page">' + esBos() + '</div></div>' };
    var H0 = npHepsi(), gec = H0.filter(function (z) { return !z.p.iptal; }), kay = {}, yak = npYakin(H0), hafta = yak.filter(function (z) { return z.p.muayene <= today + 7; }).length;
    gec.forEach(function (z) { kay[z.r.id] = 1; });
    var f = ui.npF || '', L = npBolumSatir();
    var tile = function (n, l, s2, v) { return '<button class="tile' + (f === v ? ' on' : '') + '" data-act="npF" data-v="' + v + '"><div class="n">' + h(n) + '</div><div class="l">' + h(l) + '</div><div class="s">' + h(s2) + '</div></button>'; };
    html += '<div class="tiles">' + tile(num(Object.keys(kay).length), 'Planı olan bağışçı', H0.length ? num(H0.length) + ' satır' : 'Henüz plan yok', '') +
      tile(num(gec.length), 'Geçerli satır', 'İptal edilmemiş', 'gecerli') +
      tile(num(yak.length), 'Yaklaşan muayene', hafta ? '7 gün içinde: ' + num(hafta) : 'Güncel plana göre', 'yakin') +
      tile(num(H0.length - gec.length), 'İptal edilen satır', 'Pembe satırlar', 'iptal') + '</div>';
    html += '<div class="seg sub">' + NP_F.map(function (x) {
      var n = x[0] === '' ? H0.length : x[0] === 'gecerli' ? gec.length : x[0] === 'yakin' ? yak.length : H0.length - gec.length;
      return '<button class="' + (f === x[0] ? 'on' : '') + '" data-act="npF" data-v="' + x[0] + '">' + x[1] + '<span class="c">' + num(n) + '</span></button>';
    }).join('') + '</div>';
    html += '<div class="card pad npkart"><div class="nphead"><h2>Nakil planlama</h2><span class="small muted" id="npSay-s">' + npSayYazi('s', L) + '</span></div>' +
      npTablo('s', L, null, ui.npLim || 100) +
      '<div class="hint">' + (f === 'yakin' ? 'Her bağışçının güncel planı (iptal edilmemiş, en son girilen satır), muayene tarihi en yakın olan üstte. ' : 'Muayene tarihi yeniden eskiye; aynı günde son girilen üstte. ') +
      'Pembe satır iptal edilmiştir. Süzgeç satırına yazınca tablo süzülür; ⟳ süzgeçleri temizler. Bağışçının adına dokununca eşleşme kaydı açılır.</div></div>' +
      '<div class="btns"><button class="btn" data-act="npRapor" data-v="pdf">' + I.doc + 'PDF rapor</button><button class="btn xls" data-act="npRapor" data-v="xlsx">' + I.down + 'Excel</button></div>' +
      npIlListe() + '</div>';
    return { title: 'Nakil Planlama', html: html };
  }
  function npModel() { return RP.build(dnBaglam(), { tur: 'nakil', from: null, to: null, ayrinti: true, filtre: {} }); }
  function npBul(kid, pid) {
    var r = esBul(kid), p = r ? (r.nakil || []).filter(function (x) { return x.id === pid; })[0] : null;
    return p ? { r: r, p: p } : null;
  }
  function npAd(r) { return (esV(r.ad) || esV(r.unit) || '(adsız)') + (esV(r.unit) && esV(r.ad) ? ' · ' + esV(r.unit) : ''); }
  // satırın “…” menüsü
  function npMenu(kid, pid) {
    var z = npBul(kid, pid);
    if (!z) { toast('Satır bulunamadı'); return; }
    var p = z.p, at = ' data-kid="' + h(kid) + '" data-pid="' + h(pid) + '"';
    var d = function (ad, v) { return '<div><span>' + ad + '</span><b>' + (v || '—') + '</b></div>'; };
    var tr = function (v) { return v != null ? DT.fmt(v) : '–'; };
    openSheet('<h3>Nakil planı satırı</h3><div class="sub">' + h(npAd(z.r)) + (p.iptal ? ' · <b class="npkirmizi">İptal edildi</b>' : '') + '</div>' +
      '<div class="npdetay">' + d('İşlem yapan', h(upperTR(p.yapan))) + d('Muayene tarihi', p.muayene != null ? DT.fmt(p.muayene) : '') +
      d('1. · 2. · 3. muayene', tr(p.m1) + ' · ' + tr(p.m2) + ' · ' + tr(p.m3)) + d('Hücre kaynağı', h(upperTR(p.hucre))) +
      d('Aferez ili', h(upperTR(p.il))) + d('1. aferez ili', h(upperTR(p.il1))) + (S(p.not).trim() ? d('Not', h(p.not)) : '') + (p.t ? d('Giriş', h(ES.npGirisYaz(p.t))) : '') +
      d('İzin belgesi', ES.izinDolu(p.izin) ? 'Hazır' + (ES.izinRefakatci(p.izin) ? ' · refakatçi ile' : '') : 'Yok') + '</div>' +
      '<div class="btns" style="margin-bottom:8px"><button class="btn izbtn" data-act="npIs" data-v="izin"' + at + '>' + I.doc + (ES.izinDolu(p.izin) ? 'İzin belgesi' : 'İzin belgesi hazırla') + '</button>' +
      (ES.izinDolu(p.izin) ? '<button class="btn" data-act="npIs" data-v="izinPdf"' + at + '>' + I.down + 'PDF</button>' : '') + '</div>' +
      '<div class="btns" style="margin-bottom:8px"><button class="btn pri" data-act="npIs" data-v="duzen"' + at + '>' + I.edit + 'Düzenle</button><button class="btn" data-act="npIs" data-v="kopya"' + at + '>' + I.copy + 'Kopyala</button></div>' +
      '<div class="btns"><button class="btn" data-act="npIs" data-v="iptal"' + at + '>' + (p.iptal ? IK.check + 'Geçerli yap' : IK.ban + 'İptal et') + '</button><button class="btn danger" data-act="npIs" data-v="sil"' + at + '>Sil</button></div>' +
      (route()[1] !== 'kayit' ? '<button class="btn block" style="margin-top:8px" data-act="npIs" data-v="kayit"' + at + '>' + IK.list + 'Eşleşme kaydını aç</button>' : ''));
  }
  function npIslem(is, kid, pid) {
    var z = npBul(kid, pid);
    if (!z) { closeSheet(); toast('Satır bulunamadı'); return; }
    if (is === 'duzen') { npForm(z.r, z.p, 'duzen'); return; }
    if (is === 'kopya') { var k = Object.assign({}, z.p, { id: DT.uid(), iptal: false }); delete k.t; delete k.d; delete k.izin; npForm(z.r, k, 'kopya'); return; }
    if (is === 'izin') { closeSheet(); go('/es/izin/' + kid + '/' + pid); return; }
    if (is === 'izinPdf') { closeSheet(); izinPdf(z.r, z.p); return; }
    if (is === 'kayit') { closeSheet(); go('/es/kayit/' + kid); return; }
    if (is === 'iptal') {
      z.p.iptal = !z.p.iptal; z.p.d = Date.now(); esDegisti(); closeSheet();
      toast(z.p.iptal ? 'Satır iptal edildi (pembe)' : 'Satır yeniden geçerli'); npSonra(z.r); return;
    }
    if (is === 'sil') confirmSheet('Nakil planı satırını sil', npAd(z.r) + ' · ' + upperTR(z.p.yapan) + (z.p.muayene != null ? ' · muayene ' + DT.fmt(z.p.muayene) : '') +
      ' satırı silinecek. Kaydını tutmak isterseniz silmek yerine iptal edin (satır pembe kalır).', 'Sil', true, function () {
      z.r.nakil = (z.r.nakil || []).filter(function (x) { return x !== z.p; }); esDegisti(); toast('Satır silindi'); npSonra(z.r);
    });
  }
  // ekleme ve düzenleme: kip 'yeni' | 'kopya' | 'duzen' (p0 kayıttaki satırın kendisi)
  function npForm(r, p0, kip) {
    var p = p0;
    var tarih = function (k, ad) { return '<div class="field"><label for="np_' + k + '">' + ad + '</label><input class="inp" type="date" id="np_' + k + '" name="' + k + '" value="' + (p[k] != null ? DT.iso(p[k]) : '') + '"></div>'; };
    var secim = function (name, list, v) {
      var listede = list.some(function (x) { return ES.eqx(x, v); });
      return '<div class="radios">' + list.concat(v && !listede ? [v] : []).map(function (x) {
        var on = !!v && ES.eqx(x, v);
        return '<label class="' + (on ? 'on' : '') + '"><input type="radio" name="' + name + '" value="' + h(x) + '"' + (on ? ' checked' : '') + '>' + h(x) + '</label>';
      }).join('') + '</div>';
    };
    var il = function (k, ad) { return '<div class="field"><label for="np_' + k + '">' + ad + '</label><input class="inp" id="np_' + k + '" name="' + k + '" list="npIller" autocapitalize="characters" autocomplete="off" value="' + h(S(p[k])) + '" placeholder="ANKARA"></div>'; };
    openSheet('<h3>' + (kip === 'duzen' ? 'Nakil planı satırını düzenle' : kip === 'kopya' ? 'Nakil planı · kopyadan yeni satır' : 'Nakil planı satırı ekle') + '</h3><div class="sub">' + h(npAd(r)) + '</div>' +
      '<form id="npform" autocomplete="off"><div class="field"><label id="npYapanL">İşlem yapan</label>' + secim('yapan', ES.NP_YAPAN, p.yapan).replace('<div class="radios">', '<div class="radios" role="radiogroup" aria-labelledby="npYapanL">') + '</div>' +
      '<div class="grid2">' + tarih('muayene', 'Muayene tarihi') + tarih('m1', '1. muayene tarihi') + '</div><div class="grid2">' + tarih('m2', '2. muayene tarihi') + tarih('m3', '3. muayene tarihi') + '</div>' +
      '<div class="field"><label id="npHucreL">Hücre kaynağı</label>' + secim('hucre', ES.NP_HUCRE, p.hucre).replace('<div class="radios">', '<div class="radios" role="radiogroup" aria-labelledby="npHucreL">') + '</div>' +
      '<div class="grid2">' + il('il', 'Aferez ili') + il('il1', '1. aferez ili') + '</div>' +
      '<div class="field"><label for="np_not">Not</label><textarea class="inp" id="np_not" name="not" rows="2" placeholder="Değişikliğin nedeni, görüşme…">' + h(S(p.not)) + '</textarea></div>' +
      '<label class="check"><input type="checkbox" name="iptal"' + (p.iptal ? ' checked' : '') + '> Bu satır iptal edildi (listede pembe görünür)</label>' +
      '<div class="btns" style="margin-top:12px"><button type="button" class="btn" data-act="closeSheet">Vazgeç</button><button class="btn pri">' + (kip === 'duzen' ? 'Kaydet' : 'Ekle') + '</button></div></form>' + npIlListe());
    var f = $('#npform');
    f.addEventListener('change', function () { f.querySelectorAll('.radios label').forEach(function (l) { l.classList.toggle('on', l.querySelector('input').checked); }); });
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var o = Object.assign({}, p0, { yapan: ES.npYapanAd(f.yapan.value), hucre: ES.npHucreAd(f.hucre.value), il: ES.npIl(f.il.value), il1: ES.npIl(f.il1.value), not: f.not.value.trim(), iptal: f.iptal.checked });
      ['muayene', 'm1', 'm2', 'm3'].forEach(function (k) { o[k] = DT.fromIso(f[k].value); });
      var sorun = ES.npDenetle(o);
      if (sorun.length) { toast(sorun[0]); return; }
      var L = r.nakil = r.nakil || [], simdi = Date.now();
      if (kip === 'duzen') {
        var i = L.indexOf(p0);
        if (i < 0) { closeSheet(); toast('Satır bulunamadı (silinmiş olabilir)'); return; }
        o.d = simdi; L[i] = o;
      } else { o.id = o.id || DT.uid(); o.t = simdi; o.d = simdi; L.push(o); }
      esDegisti(); closeSheet(); toast(kip === 'duzen' ? 'Nakil planı kaydedildi' : 'Nakil planı satırı eklendi'); npSonra(r);
    });
  }
  // bölüm sayfasında +: önce eşleşme kaydı seçilir
  function npKayitSec() {
    openSheet('<h3>Nakil planı satırı ekle</h3><div class="sub">Planın ait olduğu eşleşme kaydını seçin</div>' +
      '<div class="search" style="margin-bottom:10px">' + I.search + '<input class="inp" type="search" id="npAra" placeholder="Unit no, ad soyad…" aria-label="Eşleşme kaydı ara" autocomplete="off"></div>' +
      '<div class="card list npaday" id="npAday">' + npAdayHtml('') + '</div>');
    var a = $('#npAra');
    a.addEventListener('input', function () { $('#npAday').innerHTML = npAdayHtml(a.value); });
  }
  function npAdayHtml(q) {
    var t = DT.fold(S(q).trim()).split(/\s+/).filter(Boolean);
    var L = esData.kayitlar.filter(function (r) {
      if (!t.length) return true;
      var hay = DT.fold([r.unit, r.ad, r.kbm].join(' '));
      return t.every(function (x) { return hay.indexOf(x) >= 0; });
    }).map(function (r, i) { return [r, i]; }).sort(function (a, b) { var ta = a[0].talep, tb = b[0].talep; return (ta == null) - (tb == null) || (tb || 0) - (ta || 0) || b[1] - a[1]; })
      .slice(0, 30).map(function (z) { return z[0]; });
    if (!L.length) return emptyBox('Eşleşen kayıt yok', 'Unit no ya da adı kontrol edin.');
    return L.map(function (r) {
      var son = ES.npSon(r);
      return '<a class="item" data-act="npSec" data-kid="' + h(r.id) + '"' + basHarfRozet(esV(r.ad) || esV(r.unit)) + '><div class="t1"><span class="name">' + h(esV(r.ad) || esV(r.unit) || '(adsız)') + '</span>' +
        (son ? '<span class="pillx p-pri">Planı var' + (son.muayene != null ? ' · ' + DT.fmtShort(son.muayene) : '') + '</span>' : '') + '</div>' +
        '<div class="t2 ellipsis">' + h([esV(r.unit), r.talep != null ? 'Talep ' + DT.fmt(r.talep) : '', esV(r.kbm)].filter(Boolean).join(' · ')) + '</div></a>';
    }).join('');
  }

  /* ---- DONÖR İZİN BELGESİ (TÜRKÖKİS’teki form) ----
   * Nakil planı satırına bağlı; satırın ⋯ menüsünden açılır. İki bölüm: DONÖR İÇİN İZİN BELGESİ ve REFAKATÇİ, alanlar TÜRKÖKİS’teki sırayla.
   * Yeni belgede muayene izni planın muayene gününden, izin alınacak yer, makam, adres, telefon ve refakatçi bu bağışçının son belgesinden dolar.
   * Bitişi boş bırakılan izin tek gün sayılır. PDF: izin alınacak yere hitaben resmî yazı (refakatçinin adı varsa ikinci sayfa). */
  function scrEsIzin(kid, pid) {
    var z = npBul(kid, pid);
    if (!z) return { title: 'Donör İzin Belgesi', back: true, html: '<div class="page">' + emptyBox('Plan satırı bulunamadı', 'Silinmiş olabilir.') + '</div>' };
    var r = z.r, p = z.p, var_ = ES.izinDolu(p.izin), son = var_ ? null : ES.izinSon(r, p);
    var sd = son && son.d || {}, sr = son && son.r || {};
    var iz = var_ ? p.izin : { d: { yer: sd.yer, makam: sd.makam, adres: sd.adres, tel: sd.tel, mBas: p.muayene, mBit: p.muayene },
      r: { ad: sr.ad, yer: sr.yer, makam: sr.makam, adres: sr.adres, tel: sr.tel } };
    var alan = function (kim, a, cls) {
      var key = kim + '_' + a[0], v = (iz[kim] || {})[a[0]], lab = h(upperTR(a[1])) + ':', id = ' id="iz_' + key + '" name="' + key + '"';
      if (ES.IZIN_TARIH[a[0]]) return '<div class="field tarih"><label for="iz_' + key + '">' + lab + '</label><input class="inp" type="date"' + id + ' value="' + (v != null ? DT.iso(v) : '') + '"></div>';
      if (a[0] === 'adres') return '<div class="field yazi"><label for="iz_' + key + '">' + lab + '</label><textarea class="inp"' + id + ' rows="3">' + h(S(v)) + '</textarea></div>';
      return '<div class="field yazi' + (cls ? ' ' + cls : '') + '"><label for="iz_' + key + '">' + lab + '</label><input class="inp"' + id + (a[0] === 'tel' ? ' type="tel" inputmode="tel"' : '') +
        ' value="' + h(S(v)) + '" autocomplete="off"></div>';
    };
    var ozet = [upperTR(p.yapan), p.muayene != null ? 'muayene ' + DT.fmt(p.muayene) : '', upperTR(p.hucre), upperTR(p.il)].filter(Boolean).join(' · ');
    var html = '<div class="page"><div class="card pad izplan"><div class="small muted">Nakil planı satırı</div><div class="izad">' + h(upperTR(npAd(r))) + '</div>' +
      '<div class="small">' + h(ozet) + '</div>' + (p.iptal ? '<div class="izuyari">Bu plan satırı iptal edilmiş.</div>' : '') +
      (son ? '<div class="hint">İzin alınacak yer ve refakatçi bilgileri bu bağışçının önceki izin belgesinden dolduruldu; muayene izni planın muayene gününden.</div>' :
        !var_ ? '<div class="hint">Muayene izni planın muayene gününden dolduruldu. Bitişi boş bırakılan izin tek gün sayılır.</div>' : '') + '</div>' +
      '<form id="izform" autocomplete="off">' +
      '<section class="card izkart" aria-labelledby="izBasD"><h2 class="izbas" id="izBasD">DONÖR İÇİN İZİN BELGESİ</h2><div class="izgrid">' +
      ES.IZIN_D.map(function (a) { return alan('d', a); }).join('') + '</div></section>' +
      '<section class="card izkart" aria-labelledby="izBasR"><h2 class="izbas" id="izBasR">REFAKATÇİ<button type="button" class="btn izkopya" id="izKopya">' + I.copy + 'Donörün tarihlerini al</button></h2><div class="izgrid">' +
      ES.IZIN_R.map(function (a) { return alan('r', a, a[0] === 'makam' ? 'tam' : ''); }).join('') + '</div></section>' +
      '<div class="btns"><button type="button" class="btn" data-act="back">Vazgeç</button><button class="btn pri">Kaydet</button></div>' +
      '<button type="button" class="btn block izpdf" id="izPdf">' + I.doc + 'Kaydet ve PDF izin belgesi hazırla</button>' +
      (var_ ? '<button type="button" class="btn danger block" id="izSil" style="margin-top:8px">İzin belgesini sil</button>' : '') + '</form>' +
      '<div class="hint" style="margin:10px 4px">PDF, izin alınacak yere hitaben yazılır: donör için bir sayfa, refakatçinin adı varsa ikinci sayfa. T.C. kimlik numarası yazılmaz. ' +
      'İmzalayan Ayarlar › Raporlar’daki onaylayan (yoksa hazırlayan) kişidir.</div></div>';
    return {
      title: 'Donör İzin Belgesi', back: true, html: html, after: function () {
        var f = $('#izform');
        var oku = function () {
          var o = { d: {}, r: {} };
          [['d', ES.IZIN_D], ['r', ES.IZIN_R]].forEach(function (z2) {
            z2[1].forEach(function (a) { var el = f[z2[0] + '_' + a[0]]; o[z2[0]][a[0]] = ES.IZIN_TARIH[a[0]] ? DT.fromIso(el.value) : el.value.replace(/[ \t]+/g, ' ').trim(); });
            var x = o[z2[0]];
            [['mBas', 'mBit'], ['gBas', 'gBit']].forEach(function (c) { if (x[c[0]] != null && x[c[1]] == null) x[c[1]] = x[c[0]]; else if (x[c[1]] != null && x[c[0]] == null) x[c[0]] = x[c[1]]; });
          });
          return o;
        };
        var kaydet = function () {
          var o = oku(), sorun = ES.izinDenetle(o);
          if (sorun.length) { toast(sorun[0]); return false; }
          if (!ES.izinDolu(o)) { toast('İzin belgesi boş: en az bir alanı doldurun'); return false; }
          if (!ES.izinRefakatci(o)) o.r = {};
          o.t = Date.now(); p.izin = o; p.d = o.t; esDegisti(); return true;
        };
        f.addEventListener('submit', function (ev) { ev.preventDefault(); if (kaydet()) { toast('İzin belgesi kaydedildi'); history.back(); } });
        $('#izPdf').onclick = function () { if (kaydet()) { toast('İzin belgesi kaydedildi'); izinPdf(r, p); } };
        $('#izKopya').onclick = function () {
          ['mBas', 'mBit', 'gBas', 'gBit'].forEach(function (k) { f['r_' + k].value = f['d_' + k].value; });
          toast('Donörün izin tarihleri refakatçiye kopyalandı');
        };
        var sil = $('#izSil');
        if (sil) sil.onclick = function () {
          confirmSheet('İzin belgesini sil', npAd(r) + ' · bu plan satırının izin belgesi silinecek. Plan satırı kalır.', 'Sil', true, function () {
            delete p.izin; p.d = Date.now(); esDegisti(); toast('İzin belgesi silindi'); history.back();
          });
        };
      }
    };
  }
  function izinPdf(r, p) {
    if (!ES.izinDolu(p.izin)) { toast('Önce izin belgesini doldurun'); return; }
    busy(true, 'İzin belgesi hazırlanıyor…');
    setTimeout(function () {
      var m;
      try { m = RP.izinBelgesi({ today: today, state: state }, r, p); } catch (e) { busy(false); toast('Belge hazırlanamadı: ' + e.message); return; }
      RP.toPdf(m).then(function (bytes) {
        busy(false);
        rpSonuc = { m: m, bytes: bytes, bicim: 'pdf', name: m.dosya + '.pdf', mime: 'application/pdf' };
        rpSheet();
      }).catch(function (e) { busy(false); console.error(e); toast('Belge hazırlanamadı: ' + (e && e.message)); });
    }, 40);
  }

  /* ---- Bekleyen Listesi ---- */
  function scrEsBekleyen() {
    var html = '<div class="page flush">' + groupSeg('eslesme', '/es/bekleyen');
    if (!esData.kayitlar.length) return { title: 'Bekleyen Listesi', html: html + '<div class="page">' + esBos() + '</div></div>' };
    var tur = ui.esBek || 'numune', nb = ES.bekleyenListe(esData, 'numune'), sn = ES.bekleyenListe(esData, 'sonuc'), list = tur === 'sonuc' ? sn : nb, lim = ui.esBLim || 100;
    html += '<div class="seg sub"><button class="' + (tur === 'numune' ? 'on' : '') + '" data-act="esBek" data-v="numune">Numune bekleyen<span class="c">' + nb.length + '</span></button>' +
      '<button class="' + (tur === 'sonuc' ? 'on' : '') + '" data-act="esBek" data-v="sonuc">Sonucu girilmemiş<span class="c">' + sn.length + '</span></button></div>' +
      '<div class="summary">' + (tur === 'sonuc' ? 'Numunesi alınmış, Durum’u henüz seçilmemiş eşleşmeler. Sonucu girmek için kayda dokunun.' : 'Konfirmasyon numunesi durumu “Beklemede” olan eşleşmeler. Düzeltmek için kayda dokunun.') + ' Devrettiklerimiz hariç. Gün: talepten bugüne.</div>';
    if (!list.length) html += '<div class="card">' + emptyBox('Şu anda bu listede kayıt yok') + '</div>';
    else html += '<div class="card list">' + list.slice(0, lim).map(function (r) {
      var gun = r.talep != null ? today - r.talep : null;
      return esItem(r, gun != null ? '<b>' + gun + ' gün</b>' + (esV(r.alim) ? ' · ' + h(esV(r.alim)) : '') + (esV(r.oran) ? ' · oran ' + h(esV(r.oran)) : '') : '');
    }).join('') + '</div>' + (list.length > lim ? '<button class="btn block" data-act="esBMore">Daha fazla göster (' + (list.length - lim) + ')</button>' : '');
    return { title: 'Bekleyen Listesi', html: html + '</div>' };
  }

  /* ---- Mükerrer ve Çoklu Eşleşme (1.0.85) ----
   * Mükerrer donör: aynı bağışçının (Bağışçı Unit No) birden çok eşleşmesi. Çok eşleşmeli hasta: aynı hasta koduyla birden çok eşleşme.
   * Çift kayıt: aynı bağışçı aynı talep tarihiyle iki kez girilmiş. Hesap ES.mukerrer’dedir; gruplar en son talebi yeni olan üstte. */
  var MK_TAB = [['donor', 'Mükerrer donör'], ['hasta', 'Çok eşleşmeli hasta'], ['cift', 'Çift kayıt']];
  var MK_F = { donor: [['', 'Tümü'], ['yeni', 'Son 12 ayda yeni talep']], hasta: [['', 'Tümü'], ['cokdonor', 'Birden çok bağışçı'], ['acik', 'Açık eşleşmesi olan']], cift: [] };
  function mkSure(n) { return n <= 45 ? n + ' gün' : n < 365 ? Math.round(n / 30.4) + ' ay' : (Math.round(n / 36.5) / 10).toLocaleString('tr-TR') + ' yıl'; }
  function mkGruplar() {
    var M = esMk(), tab = ui.mkTab || 'donor', f = ui.mkF || '', q = DT.fold((ui.mkAra || '').trim()), terms = q ? q.split(/\s+/) : [];
    var L = tab === 'hasta' ? M.hasta : tab === 'cift' ? M.cift : M.donor;
    if (tab === 'donor' && f === 'yeni') L = L.filter(function (g) { return g.sonT != null && g.sonT >= today - 365; });
    if (tab === 'hasta' && f === 'cokdonor') L = L.filter(function (g) { return g.donor > 1; });
    if (tab === 'hasta' && f === 'acik') L = L.filter(function (g) { return g.acik; });
    if (terms.length) L = L.filter(function (g) {
      var hay = DT.fold([g.ad, g.unit, g.hk].concat(g.L.map(function (r) { return [r.ad, r.unit, r.hasta, r.durum, r.pers, r.kbm].join(' '); })).join(' '));
      return terms.every(function (t) { return hay.indexOf(t) >= 0; });
    });
    return L;
  }
  function mkSatir(r, tab) {
    var z = esMk().sira[r.id] || {}, talep = r.talep != null ? DT.fmt(r.talep) : r.talepTx ? '“' + r.talepTx + '”' : 'tarihi yok';
    var ad = tab === 'hasta' ? esV(r.ad) || esV(r.unit) || '(adsız)' : 'Talep ' + talep;
    var t2 = (tab === 'hasta' ? [esV(r.unit), 'talep ' + talep, esV(r.kbm)] : [z.hk ? 'hasta ' + ES.hastaYaz(r.hasta) : '', esV(r.kbm), esV(r.oran) ? esV(r.oran).replace('\\', '/') + ' eşleşme' : '']).filter(Boolean).join(' · ');
    var chips = [];
    if (tab === 'donor' && z.top > 1) chips.push('<span class="pillx p-mk">' + z.n + '. eşleşme</span>');
    if (tab === 'hasta' && z.top > 1) chips.push('<span class="pillx p-mk">Bağışçının ' + z.n + '. eşleşmesi</span>');
    chips = chips.concat(esEkRozet(r));
    if (esV(r.nDurum)) chips.push('<span class="pillx ' + (ES.eqx(r.nDurum, 'Alındı') ? 'p-top' : ES.eqx(r.nDurum, 'Beklemede') ? 'p-asi' : 'p-grey') + '">Numune: ' + h(esV(r.nDurum)) + (r.numune != null ? ' ' + DT.fmtShort(r.numune) : '') + '</span>');
    if (ES.eqx(r.devir, 'Devreden GVM')) chips.push('<span class="pillx p-sk">Gelen: ' + h(esV(r.devreden).replace(' GVM', '') || '?') + '</span>');
    if (ES.eqx(r.devir, 'Devir Yapılan GVM')) chips.push('<span class="pillx p-or">Devredildi: ' + h(esV(r.devirYapilan).replace(' GVM', '') || '?') + '</span>');
    if (esV(r.pers)) chips.push('<span class="pillx p-grey">' + h(esV(r.pers)) + '</span>');
    return '<a class="item" data-act="goto" data-h="/es/kayit/' + h(r.id) + '"><div class="t1"><span class="name">' + h(ad) + '</span>' + esDurumPill(r) + '</div>' +
      (t2 ? '<div class="t2 ellipsis">' + h(t2) + '</div>' : '') + (esV(r.neden) ? '<div class="t2">Neden: ' + h(esV(r.neden)) + '</div>' : '') + (chips.length ? '<div class="t3">' + chips.join('') + '</div>' : '') + '</a>';
  }
  function mkGrupHtml(g, tab) {
    var ad, alt, cip = [];
    if (tab === 'hasta') {
      ad = 'Hasta ' + g.hk;
      alt = g.L.length + ' eşleşme · ' + (g.donor > 1 ? g.donor + ' bağışçı' : 'aynı bağışçıdan ' + g.L.length + ' talep');
      if (g.say.nakil) cip.push('<span class="pillx p-top">Nakil ' + g.say.nakil + '</span>');
      if (g.say.rezerve) cip.push('<span class="pillx p-asi">Rezerve ' + g.say.rezerve + '</span>');
      if (g.say.serbest) cip.push('<span class="pillx p-sk">Serbest ' + g.say.serbest + '</span>');
      if (g.say.diger) cip.push('<span class="pillx p-grey">Öteki ' + g.say.diger + '</span>');
    } else if (tab === 'cift') {
      ad = g.ad || g.unit || '(adsız)';
      alt = [g.ad ? g.unit : '', 'talep ' + (g.sonT != null ? DT.fmt(g.sonT) : 'tarihi metin'), g.L.length + ' kayıt'].filter(Boolean).join(' · ');
      cip.push('<span class="pillx p-red">Çift kayıt?</span>');
    } else {
      ad = g.ad || g.unit || '(adsız)';
      alt = [g.ad ? g.unit : '', g.L.length + ' eşleşme', g.aralik != null ? 'son iki talep arası ' + mkSure(g.aralik) : '', g.hasta > 1 ? g.hasta + ' ayrı hasta' : ''].filter(Boolean).join(' · ');
      if (g.cift) cip.push('<span class="pillx p-red">Çift kayıt?</span>');
    }
    var hkart = tab === 'hasta' && erisim('/hastalar') && !!(mkHkSet && mkHkSet[g.k]);
    return '<div class="card mkg"><div class="mkh"' + basHarfRozet(tab === 'hasta' ? g.hk : ad) + '><div class="mkb"><b>' + h(ad) + '</b><span>' + h(alt) + '</span></div>' + (cip.length ? '<div class="mkc">' + cip.join('') + '</div>' : '') + '</div>' +
      '<div class="list">' + (tab === 'donor' ? g.L.slice().reverse() : g.L).map(function (r) { return mkSatir(r, tab); }).join('') + '</div>' +
      (hkart ? '<button class="btn ghost block" data-act="goto" data-h="' + h(hastaYol(g.hk)) + '">' + IK.hasta + 'Hasta kartı</button>' : '') + '</div>';
  }
  var mkHkSet = null;   // Donör Takip’te kartı olan hastalar (liste yazılırken bir kez hesaplanır)
  // Donör Takip sürecinin bağlandığı eşleşmenin hasta kodu boşsa sürecin hasta kodu önerilir (iki ayrı hastanın süreci aynı kayda bağlanıyorsa önerilmez)
  function esHastaAday() {
    var dz = esDizin(), m = {}, out = [];
    D.forEach(function (x) {
      var kod = ES.hastaYaz(x.d.hk), hk = ES.hastaAnahtar(kod);
      if (!hk || ES.hastaSorun(kod)) return;
      var r = ES.donorKaydi(dz, x.d, today);
      if (!r || ES.hastaAnahtar(r.hasta)) return;
      if (m[r.id]) { if (m[r.id].hk !== hk) m[r.id].cakisma = true; return; }
      m[r.id] = { r: r, kod: kod, hk: hk }; out.push(m[r.id]);
    });
    return out.filter(function (o) { return !o.cakisma; });
  }
  function mkListeHtml() {
    mkHkSet = {}; DT.hastalar(D).forEach(function (P) { mkHkSet[P.k] = 1; });
    var M = esMk(), tab = ui.mkTab || 'donor', L = mkGruplar(), lim = ui.mkLim || 30, tum = tab === 'hasta' ? M.hasta : tab === 'cift' ? M.cift : M.donor;
    var ozet = tab === 'hasta' ? 'Aynı hasta koduyla birden çok eşleşme. Hastaya eşleşen bağışçılar ve sonuçları bir arada; talep sırasıyla.' :
      tab === 'cift' ? 'Aynı bağışçı aynı talep tarihiyle birden çok kez girilmiş. Aynı eşleşmeyse fazla olanı açıp silin; aynı gün iki ayrı hasta içinse ikisine de hasta kodu yazın.' :
      'Aynı bağışçının (Bağışçı Unit No) birden çok eşleşmesi; en yeni talep üstte. Önceki eşleşmenin numunesi, girilmişse sonucu ve nedeni yeni talepte yol gösterir.';
    var html = '<div class="summary">' + (L.length === tum.length ? num(L.length) : num(L.length) + ' / ' + num(tum.length)) + ' ' + (tab === 'hasta' ? 'hasta' : tab === 'cift' ? 'çift kayıt grubu' : 'bağışçı') + ' · ' + ozet + '</div>';
    if (!L.length) {
      if (tab === 'hasta' && !M.ozet.hastaKodlu) return html + '<div class="card pad"><b>Hasta kodu yazılmış eşleşme yok</b><div class="small muted" style="margin-top:6px">Bir hastaya gelen eşleşmeleri birlikte görmek için eşleşme kaydındaki ' +
        '<b>Hasta kodu</b> alanını doldurun (TÜRKÖK hasta kodu; Donör Kayıt’taki kodla aynı). Aynı kodu taşıyan eşleşmeler burada hastanın altında toplanır.</div></div>';
      return html + '<div class="card">' + emptyBox(tum.length ? 'Süzgece uyan kayıt yok' : tab === 'hasta' ? 'Birden çok eşleşmesi olan hasta yok' : tab === 'cift' ? 'Çift kayıt şüphesi yok' : 'Mükerrer donör yok',
        tum.length ? 'Aramayı ya da süzgeci değiştirin.' : tab === 'donor' ? 'Aynı Bağışçı Unit No ile birden çok eşleşme kaydı yok.' : '') + '</div>';
    }
    return html + L.slice(0, lim).map(function (g) { return mkGrupHtml(g, tab); }).join('') +
      (L.length > lim ? '<button class="btn block" data-act="mkMore">Daha fazla göster (' + num(L.length - lim) + ')</button>' : '');
  }
  function scrEsMukerrer() {
    var html = '<div class="page flush">' + groupSeg('eslesme', '/es/mukerrer');
    if (!esData.kayitlar.length) return { title: 'Mükerrer ve Çoklu', html: html + '<div class="page">' + esBos() + '</div></div>' };
    var M = esMk(), o = M.ozet, tab = ui.mkTab || 'donor', f = ui.mkF || '';
    var tile = function (n, l, s2, t, ff, cls) { return '<button class="tile' + (cls ? ' ' + cls : '') + '" data-act="mkTile" data-v="' + t + '" data-f="' + (ff || '') + '"><div class="n">' + h(n) + '</div><div class="l">' + h(l) + '</div><div class="s">' + h(s2) + '</div></button>'; };
    html += '<div class="tiles">' + tile(num(o.mkDonor), 'Mükerrer donör', num(o.mkKayit) + ' yeniden eşleşme', 'donor', '') +
      tile(num(o.cokHasta), 'Çok eşleşmeli hasta', o.hastaKodlu ? num(o.cokDonorlu) + ' hastada birden çok bağışçı' : 'Hasta kodu yazılı kayıt yok', 'hasta', '') +
      tile(num(M.donor.filter(function (g) { return g.sonT != null && g.sonT >= today - 365; }).length), 'Son 12 ayda yeni talep', 'Yeniden eşleşen bağışçı', 'donor', 'yeni') +
      tile(num(o.ciftGrup), 'Çift kayıt şüphesi', o.ciftGrup ? 'Aynı bağışçı, aynı talep tarihi' : 'Sorun yok', 'cift', '', o.ciftGrup ? 'warn' : 'ok') + '</div>';
    var say = { donor: o.mkDonor, hasta: o.cokHasta, cift: o.ciftGrup };
    html += '<div class="seg sub">' + MK_TAB.map(function (t) { return '<button class="' + (tab === t[0] ? 'on' : '') + '" data-act="mkTab" data-v="' + t[0] + '">' + t[1] + '<span class="c">' + num(say[t[0]]) + '</span></button>'; }).join('') + '</div>';
    if (MK_F[tab].length) html += '<div class="chips" style="margin-bottom:9px">' + MK_F[tab].map(function (z) { return '<button class="chip' + (f === z[0] ? ' on' : '') + '" data-act="mkF" data-v="' + z[0] + '">' + z[1] + '</button>'; }).join('') + '</div>';
    html += '<div class="toolbar"><div class="search grow">' + I.search + '<input class="inp" type="search" placeholder="Unit no, ad soyad, hasta kodu…" value="' + h(ui.mkAra || '') + '" data-ui="mkAra"></div></div>';
    // hasta kodu boş eşleşmeler: Donör Takip’teki süreçten alınabilir
    if (tab === 'hasta' && !personelMi()) {
      var A = esHastaAday();
      if (A.length) html += '<div class="card pad mkal"><b>' + num(A.length) + ' eşleşmenin hasta kodu Donör Takip’ten alınabilir</b><div class="small muted" style="margin:4px 0 10px">Bu eşleşmelerin bağışçısının Donör Takip’te süreci var ve sürecin hasta kodu yazılı; eşleşme kaydında ise hasta kodu boş. ' +
        'Yazılı hasta kodları değişmez.</div><button class="btn" data-act="mkHastaAl">' + I.down + 'Hasta kodlarını al</button></div>';
    }
    html += '<div id="mklist">' + mkListeHtml() + '</div>';
    if (tab === 'donor' && !f && !(ui.mkAra || '').trim() && M.yilTop.kayit) {
      var Y = M.yil.filter(function (y) { return y.kayit; }).slice(-8).reverse();
      html += esKart('Yıllara göre mükerrer eşleşme', tbl(['Talep yılı', 'Eşleşme', 'Mükerrer', 'Oran'], Y.map(function (y) { return [String(y.y), y.kayit, y.mk, pct(y.kayit ? y.mk / y.kayit : null)]; }),
        ['Toplam', M.yilTop.kayit, M.yilTop.mk, pct(M.yilTop.kayit ? M.yilTop.mk / M.yilTop.kayit : null)]),
        'Mükerrer: bağışçının 2. ve sonraki eşleşmesi (talep yılına göre; devirler dahil, çift kayıtlar hariç). Toplam: istatistik başlangıç yılından bugüne.');
    }
    return { title: 'Mükerrer ve Çoklu', html: html + '</div>' };
  }
  // formda “öbür eşleşme” satırına dokununca: kaydın özeti (formdaki kaydedilmemiş değişiklikler kaybolmasın diye sayfa değişmez)
  function esOzetSheet(id) {
    var q = esBul(id); if (!q) return;
    var z = esMk().sira[q.id] || {}, rows = [['Bağışçı Unit No', esV(q.unit)], ['Hasta kodu', ES.hastaYaz(q.hasta)], ['Talep tarihi', q.talep != null ? DT.fmt(q.talep) : S(q.talepTx)],
      ['Eşleşme oranı', esV(q.oran).replace('\\', '/')], ['Hasta', [esV(q.tur), esV(q.yas)].filter(Boolean).join(' · ')], ['KBM', esV(q.kbm)], ['Devir', ES.eqx(q.devir, 'Devir Yok') ? '' : [esV(q.devir), esV(q.devreden), esV(q.devirYapilan)].filter(Boolean).join(' · ')],
      ['Konfirmasyon numunesi', [esV(q.nDurum), q.numune != null ? DT.fmt(q.numune) : ''].filter(Boolean).join(' · ')], ['Donör süreci', ES.surecAd(q.surec)], ['Donör tipi', ES.tipAd(q.tip)],
      ['Durum', esDurumAd(q)], ['Neden', esV(q.neden)], ['İlgilenen personel', esV(q.pers)], ['Görüş', esV(q.gorus)], ['Not', esV(q.not)],
      ['Bağışçının eşleşmeleri', z.top > 1 ? z.n + '. eşleşme (' + z.top + ' eşleşmeden)' : '']].filter(function (r) { return S(r[1]).trim(); });
    openSheet('<h3>' + h(esV(q.ad) || esV(q.unit) || 'Eşleşme') + '</h3><div class="sub">Kayıtlı eşleşme · yalnız görüntüleme</div><dl class="kv">' +
      rows.map(function (r) { return '<dt>' + h(r[0]) + '</dt><dd>' + h(r[1]) + '</dd>'; }).join('') + '</dl>' +
      '<div class="hint" style="margin-top:10px">“Kaydı aç” bu sayfadan çıkar; yazdığınız kaydedilmemiş değişiklikler kaybolur.</div>' +
      '<div class="btns"><button class="btn" data-act="closeSheet">Kapat</button><button class="btn pri" data-act="esBagAc" data-id="' + h(q.id) + '">Kaydı aç</button></div>');
  }

  /* ---- Veri Kontrolü ---- */
  function scrEsKontrol() {
    var html = '<div class="page flush">' + groupSeg('eslesme', '/es/kontrol');
    if (!esData.kayitlar.length) return { title: 'Veri Kontrolü', html: html + '<div class="page">' + esBos() + '</div></div>' };
    var K = esKontrol(), top = esKontrolSay();
    html += '<div class="summary">İstatistiklere girmeyen ya da düzeltilmesi gereken kayıtlar; hepsinin 0 olması beklenir. Toplam <b>' + top + '</b> uyarı. Kayda dokunup düzeltin.</div>';
    ui.esKAc = ui.esKAc || {};
    K.forEach(function (k) {
      var ac = ui.esKAc[k.k], lim = ac ? 500 : 5;
      html += '<div class="card pad eskon"><div class="row" style="align-items:flex-start;gap:10px"><span class="grow"><b>' + h(k.ad) + '</b><div class="small muted" style="margin-top:3px">' + h(k.ne) + '</div></span>' +
        '<span class="pillx ' + (k.n ? 'p-red' : 'p-top') + '" style="font-size:14px">' + k.n + '</span></div>' +
        (k.n ? '<div class="list" style="margin:8px -14px -14px">' + k.list.slice(0, lim).map(function (r) {
          var ek = k.k === 'metin' ? 'Metin: ' + h([r.talepTx ? 'talep “' + r.talepTx + '”' : '', r.numuneTx ? 'numune “' + r.numuneTx + '”' : ''].filter(Boolean).join(' · ')) :
            k.k === 'once' ? 'Talep ' + DT.fmt(r.talep) + ' · numune ' + DT.fmt(r.numune) : k.k === 'ileri' ? 'Talep ' + DT.fmt(r.talep) + (r.numune != null ? ' · numune ' + DT.fmt(r.numune) : '') :
            k.k === 'surec' ? h(ES.surecSorun(r, today).join(' · ')) : k.k === 'cift' ? 'Talep ' + (r.talep != null ? DT.fmt(r.talep) : '“' + h(S(r.talepTx)) + '”') + ' · aynı bağışçı aynı gün' : k.k === 'kbm' ? 'KBM: “' + h(S(r.kbm) || 'boş') + '”' : k.k === 'cins' ? 'Cinsiyet: “' + h(S(r.cins) || 'boş') + '”' : 'Hasta türü: “' + h(S(r.tur) || 'boş') + '”';
          return esItem(r, ek);
        }).join('') + (k.n > lim ? '<button class="btn ghost block" data-act="esKAc" data-v="' + k.k + '">Tümünü göster (' + k.n + ')</button>' : '') + '</div>' : '') + '</div>';
    });
    return { title: 'Veri Kontrolü', html: html + '</div>' };
  }

  /* ---- istatistik tabloları ---- */
  function esTablo(R, rows, tot, opt) {
    opt = opt || {};
    var f = function (v, r) { return v == null ? '–' : r && r.pct ? pct(v) : opt.dec ? RP.fmt(v, 'dec1') : num(v); };
    var tr = function (r, cls) { return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + h(r.ad) + '</td>' + r.v.map(function (v) { return '<td' + (!v && !opt.dec ? ' class="z"' : '') + '>' + f(v, r) + '</td>'; }).join('') + '<td><b>' + f(r.top, r) + '</b></td></tr>'; };
    return '<div class="tscroll"><table class="t tsticky"><tr><th>' + h(opt.bas || '') + '</th>' + R.Y.map(function (y) { return '<th>' + y + '</th>'; }).join('') + '<th>' + h(opt.top || 'TOPLAM') + '</th></tr>' +
      rows.map(function (r, i) { return tr(r, r.ek ? 'ek' : r.pct ? 'oran' + (i && !rows[i - 1].pct ? ' ilk' : '') : ''); }).join('') + (tot ? tr(tot, 'tot') : '') + '</table></div>';
  }
  function esKart(baslik, inner, not) { return '<div class="card pad"><h2>' + h(baslik) + '</h2>' + inner + (not ? '<div class="note">' + h(not) + '</div>' : '') + '</div>'; }
  function esSon(R, n) { var k = Math.max(0, R.Y.length - (n || 12)); return k; }
  function esGrafik(R, seriler, renkler, adlar, opt) {
    var k = esSon(R, 12);
    return barChart(R.Y.slice(k).map(String), seriler.map(function (s2) { return s2.slice(k).map(function (v) { return v || 0; }); }), renkler, adlar, Object.assign({ full: true }, opt || {}));
  }
  function esSayfa(yol, baslik, govde) {
    var html = '<div class="page flush">' + groupSeg('eslesme', yol);
    if (!esData.kayitlar.length) return { title: baslik, html: html + '<div class="page">' + esBos() + '</div></div>' };
    return { title: baslik, html: html + govde() + '</div>' };
  }
  var ES_NOT = 'Yıl = Talep Tarihi yılı. Devirle gelen eşleşmeler dahil, diğer bölgelere devrettiğimiz eşleşmeler hariç.';
  function scrEsYillik() {
    return esSayfa('/es/yillik', 'Yıllık Eşleşme', function () {
      var R = esStats();
      return esKart(ES.KOD + ' yıllık eşleşme', esGrafik(R, [R.yillikTop.v], ['#008F99'], [ES.KOD])) +
        esKart('KBM / BKM bazlı yıllık eşleşme sayıları', esTablo(R, R.yillik, R.yillikTop, { bas: 'KBM / BKM' }), ES_NOT);
    });
  }
  function scrEsBolge() {
    return esSayfa('/es/bolge', 'Bölge Devirleri', function () {
      var R = esStats();
      var ek = function (r) { return Object.assign({ ek: 1 }, r); };
      return esKart('Gelen ve devrettiğimiz · yıllara göre', esGrafik(R, [R.gelenTop.v, R.gidenTop.v], ['#2F6FB0', '#C2410C'], ['Gelen devir', 'Devrettiğimiz'])) +
        esKart('Bölgelerden bize gelen eşleşme devirleri', esTablo(R, R.gelen.filter(function (r) { return r.top; }).concat([ek(R.gelenSecilmemis)]), R.gelenTop, { bas: 'Bölge (GVM)' }),
          'Devir Durumu = Devreden GVM (bölge = Devreden KHBM). Hiç devri olmayan bölgeler gösterilmez.') +
        esKart('Bizim diğer bölgelere devrettiğimiz eşleşmeler', esTablo(R, R.giden.filter(function (r) { return r.top; }).concat([ek(R.gidenSecilmemis)]), R.gidenTop, { bas: 'Bölge (GVM)' }),
          'Devir Durumu = Devir Yapılan GVM (bölge = Devir Yapılan KHBM). Yıl = Talep Tarihi yılı.') +
        '<button class="btn block" data-act="goto" data-h="/es/devirvaz" style="margin:0 0 12px">Devir aldığımız bağışçılar: vazgeçme ve inaktivasyon</button>';
    });
  }
  function scrEsTur() {
    return esSayfa('/es/tur', 'Hasta Türü ve Cinsiyet', function () {
      var R = esStats();
      return esKart('Yurt içi / yurt dışı · yıllara göre', esGrafik(R, [R.tur[0].v, R.tur[1].v, R.tur[2].v], ['#008F99', '#7350B8', '#B7791F'], ['Yurt içi (TC Vatandaşı)', 'Yurt dışı', 'Sağlık turizmi'])) +
        esKart('Yurt içi / yurt dışı eşleşme sayıları (Hasta Türü)', esTablo(R, R.tur.map(function (r, i) { return Object.assign({}, r, { ad: i === 0 ? 'Yurt İçi (TC Vatandaşı)' : r.ad }); }), R.turTop, { bas: 'Hasta türü' }), ES_NOT) +
        esKart('Eşleşen bağışçı cinsiyet dağılımı', '<div class="escins">' + R.cinsiyet.map(function (c, i) {
          return '<div><b>' + h(c.ad) + '</b><span class="b"><i style="width:' + ((c.oran || 0) * 100).toFixed(1) + '%;background:' + ['#2F6FB0', '#C2410C'][i] + '"></i></span><span>' + num(c.n) + ' · ' + pct(c.oran) + '</span></div>';
        }).join('') + '</div>' + tbl(['Cinsiyet', 'Sayı', 'Oran'], R.cinsiyet.map(function (c) { return [c.ad, c.n, pct(c.oran)]; }), ['Toplam', R.cinsiyetTop, pct(R.cinsiyetTop ? 1 : null)]),
          'Başlangıç yılından bugüne toplam; her eşleşme ayrı sayılır.');
    });
  }
  function scrEsBekleyenIst() {
    return esSayfa('/es/bekleyenler', 'Bekleyen Eşleşmeler', function () {
      var R = esStats();
      return '<div class="summary">Toplam bekleyen: <b>' + num(R.bekleyenTop.top) + '</b> · Konfirmasyon numunesi durumu “Beklemede” olan eşleşmeler; ay = talep ayı. Listesi Bekleyen Listesi’nde.</div>' +
        esKart('Aylık bekleyen eşleşme sayıları', esTablo(R, R.bekleyen, R.bekleyenTop, { bas: 'Ay' }), 'Devrettiğimiz eşleşmeler hariç. Durum güncellendikçe tablo kendiliğinden değişir.') +
        '<button class="btn block" data-act="goto" data-h="/es/bekleyen" style="margin:0 0 12px">Bekleyen kayıtların listesi</button>';
    });
  }
  function scrEsNumune() {
    return esSayfa('/es/numune', 'Numune Alım Süresi', function () {
      var R = esStats();
      return esKart('Ortalama numune alım süresi (gün) · ' + ES.KOD, esGrafik(R, [R.numuneTop.v.map(function (v) { return v == null ? 0 : Math.round(v * 10) / 10; })], ['#008F99'], ['Ortalama gün'], { fmt: function (v) { return RP.fmt(v, 'dec1'); } })) +
        esKart('KBM / BKM bazlı yıllık ortalama (gün)', esTablo(R, R.numune, R.numuneTop, { bas: 'KBM / BKM', top: 'GENEL ORT.', dec: true }),
          'Talep tarihi ile konfirmasyon numunesi alındı tarihi arasındaki gün; yalnız “Alındı” kayıtlar. Tarihi metin olan ya da numune tarihi talepten önce girilmiş kayıtlar hesaba girmez (Veri Kontrolü).');
    });
  }
  function scrEsVazgecme() {
    return esSayfa('/es/vazgecme', 'Vazgeçme ve İnaktivasyon', function () {
      var R = esStats();
      return esKart('Vazgeçme ve sistem inaktivasyonu · yıllara göre', esGrafik(R, [R.vazgecmeTop.v, R.inaktivasyonTop.v], ['#C2410C', '#7350B8'], ['Bağışçı vazgeçme', 'Sistem inaktivasyonu'])) +
        esKart('Bağışçı vazgeçme sayıları (Durum = Bağışçı Vazgeçti)', esTablo(R, R.vazgecme, R.vazgecmeTop, { bas: 'KBM / BKM' })) +
        esKart('Sistem inaktivasyon sayıları (Durum = Sistem İnaktivasyonu)', esTablo(R, R.inaktivasyon, R.inaktivasyonTop, { bas: 'KBM / BKM' }), ES_NOT) +
        (R.nedenler.length ? esKart('Vazgeçme / inaktivasyon nedenleri', tbl(['Neden', 'Eşleşme'], R.nedenler.map(function (n) { return [n.ad, n.n]; })), 'Başlangıç yılından bugüne; nedeni seçilmiş eşleşmeler.') : '') +
        '<button class="btn block" data-act="goto" data-h="/es/devirvaz" style="margin:0 0 12px">Devir aldığımız bağışçılar: vazgeçme ve inaktivasyon</button>';
    });
  }
  // Devir aldığımız bağışçılar (Devir Durumu = Devreden GVM): vazgeçme ve sistem inaktivasyonu
  function scrEsDevirVaz() {
    return esSayfa('/es/devirvaz', 'Devir Vazgeçme ve İnaktivasyon', function () {
      var R = esStats(), D = R.devir, yil = +ui.esDvYil || 0, j = yil ? R.Y.indexOf(yil) : -1;
      if (j < 0) yil = 0;
      var top = function (a) { return a.reduce(function (x, y) { return x + y; }, 0); }, al = function (a) { return yil ? a[j] : top(a); };
      var html = '<div class="summary">Devir aldığımız bağışçı: Devir Durumu “Devreden GVM” olan eşleşme. ' + R.Y[0] + ' – ' + R.son + ': <b>' + num(D.gelen.top) +
        '</b> eşleşme · <b>' + num(D.vaz.top) + '</b> bağışçı vazgeçti (' + pct(D.vazOran.top) + ') · <b>' + num(D.ina.top) + '</b> sistem inaktivasyonu (' + pct(D.inaOran.top) + ').</div>';
      if (!D.gelen.top) return html + esKart('Devir aldığımız bağışçılar', '<div class="small muted">Devir Durumu “Devreden GVM” olan eşleşme yok.</div>');
      html += esKart('Vazgeçme ve sistem inaktivasyonu · yıllara göre', esGrafik(R, [D.vaz.v, D.ina.v], ['#C2410C', '#7350B8'], ['Bağışçı vazgeçme', 'Sistem inaktivasyonu']));
      html += esKart('Devir aldığımız bağışçılar · yıllara göre', esTablo(R, [D.gelen, D.vaz, D.ina, D.vazOran, D.inaOran], null, { bas: 'Devir aldığımız' }),
        'Yıl = Talep Tarihi yılı. Vazgeçme: Durum = Bağışçı Vazgeçti; inaktivasyon: Durum = Sistem İnaktivasyonu (Vazgeçme ve İnaktivasyon sayfasındakiyle aynı). Oran = o yıl devir aldığımız eşleşmelere göre.');
      html += '<div class="toolbar"><span class="small grow">Bölge tablosunun yılı</span><select class="inp" style="width:130px;flex:none" data-ui="esDvYil"><option value="0">Tüm yıllar</option>' +
        R.Y.slice().reverse().map(function (y) { return '<option' + (y === yil ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select></div>';
      var bs = D.bolge.concat([D.bolgeSecilmemis]).map(function (b) { return { ad: b.ad, g: al(b.gel), v: al(b.vaz), i: al(b.ina) }; })
        .filter(function (b) { return b.g || b.v || b.i; });
      var son = bs.length && bs[bs.length - 1].ad === 'Bölge seçilmemiş' ? bs.pop() : null;
      bs.sort(function (a, b) { return b.v + b.i - (a.v + a.i) || b.g - a.g; });
      if (son) bs.push(son);
      var tg = al(D.gelen.v), tv = al(D.vaz.v), ti = al(D.ina.v);
      var hc = function (n, g) { return n ? num(n) + (g ? '<span class="orn">' + pct(n / g) + '</span>' : '') : '<span class="z0">0</span>'; };
      var sat = function (ad, g, v2, i2, cls) { return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + h(ad.replace(/ GVM$/, '')) + '</td><td>' + num(g) + '</td><td>' + hc(v2, g) + '</td><td>' + hc(i2, g) + '</td></tr>'; };
      html += esKart('Devreden bölgeye göre · ' + (yil || 'tüm yıllar'), bs.length ? '<div class="tscroll"><table class="t esdv"><tr><th>Bölge (GVM)</th><th>Devir</th><th>Vazgeçti</th><th>İnaktivasyon</th></tr>' +
        bs.map(function (b) { return sat(b.ad, b.g, b.v, b.i); }).join('') + sat('Toplam', tg, tv, ti, 'tot') + '</table></div>' :
        '<div class="small muted">' + yil + ' yılında devir aldığımız eşleşme yok.</div>', 'Bölge = Devreden KHBM. Sayının altındaki yüzde: o bölgeden devir aldığımız eşleşmelere oranı. Vazgeçme ve inaktivasyonu çok olan bölge üstte.');
      if (D.nedenler.length) html += esKart('Vazgeçme / inaktivasyon nedenleri', tbl(['Neden', 'Tür', 'Eşleşme'], D.nedenler.map(function (n) { return [n.ad, n.tur || '–', n.n]; })),
        'Devir aldığımız bağışçılar; başlangıç yılından bugüne, nedeni seçilmiş eşleşmeler.');
      html += esKart('Devir aldığımız bağışçıların durumu', tbl(['Durum', 'Eşleşme', 'Oran'], D.durum.map(function (d) { return [d.ad, d.n, pct(d.oran)]; }), ['Toplam', D.gelen.top, pct(1)]),
        'Başlangıç yılından bugüne.' + (D.durum.some(function (d) { return d.ad === 'Durum girilmemiş'; }) ? ' “Durum girilmemiş”: sonucu henüz yazılmamış eşleşme.' : ''));
      return html;
    });
  }
  function scrEsPersonel() {
    return esSayfa('/es/personel', 'Personel İstatistiği', function () {
      var Y = ui.esPerYil ? +ui.esPerYil : DT.year(today), P = ES.personel(esData, today, state.lists.personel, Y), R = { Y: P.Y };
      var f = function (v) { return v == null ? '–' : num(v); };
      var html = '<div class="summary">Görüşme = İlgilenen Personel’e adı yazılan eşleşme kaydı; yıl ve ay talep tarihine göre. Personeli eşleşme kaydını düzenleyerek seçin.</div>' +
        esKart('Personel bazlı yıllık görüşme sayısı', esTablo(R, P.yillik.concat([Object.assign({ ek: 1 }, P.girilmemis)]), P.toplam, { bas: 'Personel' }));
      html += '<div class="toolbar"><span class="small grow">Seçilen yıl</span><select class="inp" style="width:110px;flex:none" data-ui="esPerYil">' + P.Y.slice().reverse().map(function (y) { return '<option' + (y === Y ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select></div>';
      html += esKart(Y + ' · personel bazlı görüşme sonuçları', tbl(['Personel', 'Görüşme', 'Numune alındı', 'Numune alınmadı', 'Bağışçı vazgeçti', 'Sistem inaktiv.', 'Vazgeçme oranı', 'Ort. süre (gün)'],
        P.sonuc.map(function (o) { return [o.ad, o.gorusme, o.alindi, o.alinmadi, o.vazgecti, o.inaktivasyon, o.oran == null ? '–' : pct(o.oran), o.sure == null ? '–' : RP.fmt(o.sure, 'dec1')]; }),
        ['Toplam', P.sonucTop.gorusme, P.sonucTop.alindi, P.sonucTop.alinmadi, P.sonucTop.vazgecti, P.sonucTop.inaktivasyon, P.sonucTop.oran == null ? '–' : pct(P.sonucTop.oran), P.sonucTop.sure == null ? '–' : RP.fmt(P.sonucTop.sure, 'dec1')]));
      var ay = DT.AYLAR.map(function (a) { return a.slice(0, 3); });
      html += esKart(Y + ' · aylık görüşme sayısı', barChart(ay, [P.aylikHepsi], ['#008F99'], ['Görüşme']) +
        tbl(['Personel'].concat(ay, ['Toplam']), P.aylik.map(function (r) { return [r.ad].concat(r.v, [r.top]); }), ['Toplam'].concat(P.aylikHepsi, [P.aylikHepsi.reduce(function (a, b) { return a + b; }, 0)])));
      return html;
    });
  }
  /* ---- Donör Süreci ve Tipi (Dashboard › Eşleşme › Süreç ve Tip) ----
   * Eşleşme kaydındaki Donör süreci (Beklemede, Donör Randevu Alındı, Numune Alındı, DTL Teslim Edildi) ve Donör tipi (düşük / orta / yüksek riskli).
   * Hesap ES.surecTip'te; Yönetici Özeti, Eşleşme Dashboard, Eşleşme raporu ve Excel'e aktarma aynı sayıları kullanır. */
  /* ---- Dashboard bileşenleri: aşama şeridi, dilimli çubuklar ----
   * Renk işi: süreç adımları sıralıdır (tek renk, açıktan koyuya), risk tipi durumdur (yeşil / turuncu / kırmızı, hep adıyla).
   * Yazılar her zaman yazı renginde; rengi yanındaki işaret taşır. Dolgu içindeki yazı dolgunun parlaklığına göre koyu ya da beyaz. */
  function dolguYazi(hex) {
    var n = parseInt(S(hex).replace('#', ''), 16), f = function (c) { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(n >> 16 & 255) + 0.7152 * f(n >> 8 & 255) + 0.0722 * f(n & 255) > 0.209 ? '#16202B' : '#fff';   // hangisinin karşıtlığı yüksekse
  }
  // Aşama şeridi: sıralı adımlar; her adımda sayı, payı (çubuk) ve kısa bilgiler, adımlar arasında geçiş bilgisi.
  // adimlar: [{ ad, n, renk, pay (0..1), satir: [html], gecis: html (sonraki adıma geçiş) }]
  function asamaSeridi(adimlar, baslik) {
    // beş ve daha çok adım: telefonda sıkı satırlar (pay adın yanında, açıklama geniş ekranda)
    return '<div class="asama' + (adimlar.length >= 5 ? ' cok' : '') + '" role="list"' + (baslik ? ' aria-label="' + h(baslik) + '"' : '') + '>' + adimlar.map(function (a, i) {
      return '<div class="as" role="listitem" style="--c:' + a.renk + ';--cy:' + dolguYazi(a.renk) + '"><div class="au"><span class="no">' + (i + 1) + '</span><span class="ad">' + h(a.ad) + (a.pay != null ? '<small>' + pct(a.pay) + '</small>' : '') + '</span>' +
        '<span class="an">' + h(num(a.n)) + '</span></div>' +
        '<div class="am"><i style="width:' + (Math.max(0, Math.min(1, a.pay || 0)) * 100).toFixed(1) + '%"></i></div>' +
        '<div class="ap">' + (a.pay != null ? pct(a.pay) : '') + '</div>' +
        (a.satir || []).filter(Boolean).map(function (t) { return '<div class="at">' + t + '</div>'; }).join('') + '</div>' +
        (i < adimlar.length - 1 ? '<div class="ag' + (a.gecis ? '' : ' bos') + '">' + I.right + (a.gecis ? '<span>' + a.gecis + '</span>' : '') + '</div>' : '');
    }).join('') + '</div>';
  }
  // Kalın dilimli çubuk: bir bütünün parçaları. Payı sığan blokta içine yazılır; adlar ve sayılar açıklamada.
  // rows: [[ad, sayı, renk]]
  function dilimCubuk(rows, ad) {
    var top = rows.reduce(function (x, r) { return x + (r[1] > 0 ? r[1] : 0); }, 0);
    if (!top) return '<div class="small muted">Kayıt yok</div>';
    return '<div class="dcubuk" role="img" aria-label="' + h((ad ? ad + ': ' : '') + rows.map(function (r) { return r[0] + ' ' + num(r[1]) + ' (' + pct(r[1] / top) + ')'; }).join(', ')) + '">' +
      rows.filter(function (r) { return r[1] > 0; }).map(function (r) {
        var p = r[1] / top;
        return '<i style="flex:' + r[1] + ' 0 0;background:' + r[2] + ';color:' + dolguYazi(r[2]) + '" title="' + h(r[0] + ': ' + num(r[1]) + ' · ' + pct(p)) + '">' + (p >= 0.14 ? pct(p) : '') + '</i>';
      }).join('') + '</div><div class="dlej">' + rows.map(function (r) {
        var p = r[1] / top;
        return '<span><i style="background:' + r[2] + '"></i>' + h(r[0]) + ' <b>' + num(r[1]) + '</b>' + (r[1] > 0 && p < 0.14 ? '<em>' + pct(p) + '</em>' : '') + '</span>';
      }).join('') + '</div>';
  }
  // Dilimli çubuklu liste: her satır bir bütün (merkez, personel, tip); çubuk boyu satırın toplamı, dilimleri aynı sırada. Tek açıklama üstte.
  // satirlar: [{ ad, v: [sayılar], sag: sağdaki değer, alt: html açıklama }]
  function dilimListe(satirlar, renkler, adlar) {
    var top = function (a) { return a.reduce(function (x, y) { return x + (y > 0 ? y : 0); }, 0); };
    var mx = Math.max.apply(null, satirlar.map(function (s) { return top(s.v); }).concat([1]));
    return (adlar.length > 1 ? '<div class="dlej">' + adlar.map(function (a, i) { return '<span><i style="background:' + renkler[i] + '"></i>' + h(a) + '</span>'; }).join('') + '</div>' : '') +
      '<div class="dliste">' + satirlar.map(function (s) {
        var t = top(s.v);
        return '<div class="ds"><div class="du"><span class="ad">' + h(s.ad) + '</span><b>' + h(s.sag == null ? num(t) : s.sag) + '</b></div>' +
          '<div class="dc" role="img" aria-label="' + h(s.ad + ': ' + adlar.map(function (a, i) { return a + ' ' + num(s.v[i] || 0); }).join(', ')) + '"><span style="width:' + (t / mx * 100).toFixed(1) + '%">' +
          s.v.map(function (n, i) { return n > 0 ? '<i style="flex:' + n + ' 0 0;background:' + renkler[i] + '" title="' + h(adlar[i] + ': ' + num(n) + (t ? ' · ' + pct(n / t) : '')) + '"></i>' : ''; }).join('') + '</span></div>' +
          (s.alt ? '<div class="da">' + s.alt + '</div>' : '') + '</div>';
      }).join('') + '</div>';
  }
  function tabloAc(ozet, icerik) { return '<details class="tg"><summary>' + h(ozet) + '</summary>' + icerik + '</details>'; }
  function riskNokta(i) { return '<i class="rn" style="background:' + ES_TIP_RENK[i] + '"></i>'; }
  function esSurecTip(yil) { var k = 'st' + (yil || 0); if (!esCache[k]) esCache[k] = ES.surecTip(esData, today, yil || 0); return esCache[k]; }
  function esSurecSatir(R) { return ES_SUREC_KISA.map(function (ad, i) { return [ad, R.say.surec[i], ES_SUREC_RENK[i]]; }); }
  function esTipSatir(R) { return ES_TIP_KISA.map(function (ad, i) { return [ad, R.say.tip[i], ES_TIP_RENK[i]]; }); }
  function esStModel() {
    var y = +ui.esStYil || 0;
    return RP.build(dnBaglam(), { tur: 'eslesme', from: y ? DT.serial(y, 1, 1) : null, to: y ? DT.serial(y, 12, 31) : null, ayrinti: false, filtre: {} });
  }
  function scrEsSurec() {
    return esSayfa('/es/surec', 'Donör Süreci ve Tipi', function () {
      var R0 = esSurecTip(0), yil = +ui.esStYil || 0;
      if (yil && R0.Y.indexOf(yil) < 0) yil = 0;
      var R = esSurecTip(yil), s = R.say, A = R.asama, donem = yil ? String(yil) : R.Y[0] + ' – ' + R.son, nS = ES.SUREC.length, nT = ES.TIP.length;
      var gun = function (v) { return v == null ? '–' : RP.fmt(v, 'dec1'); };
      var top = function (a) { return a.reduce(function (x, y) { return x + y; }, 0); };
      var html = '<div class="toolbar"><span class="small grow">Talep yılı</span><select class="inp" style="width:130px;flex:none" data-ui="esStYil" aria-label="Talep yılı"><option value="0">Tüm yıllar</option>' +
        R.Y.slice().reverse().map(function (y) { return '<option' + (y === yil ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select></div>';
      if (!R0.say.surecGirilen && !R0.say.tipGirilen) {
        return html + '<div class="card pad"><h2>Henüz donör süreci ya da donör tipi girilmedi</h2><div class="small muted" style="margin-bottom:12px">Eşleşme Kayıtları’nda bir kayda dokunun, ' +
          '“Donör süreci ve tipi” bölümünde süreci (Beklemede, Donör Randevu Alındı, Numune Alındı, DTL Teslim Edildi) ve tipi (düşük, orta, yüksek riskli) seçin, görüşünüzü yazın. Bu sayfa kendiliğinden dolar.</div>' +
          '<button class="btn pri block" data-act="goto" data-h="/es/kayitlar">Eşleşme Kayıtları</button></div>';
      }
      // göstergeler: aşama sayıları aşağıdaki şeritte; burada onları tamamlayan başlıca sayılar
      var kpi = function (deger, ad, alt, renk, cls) {
        return '<div class="kpi" style="--kc:' + renk + '"><div class="n' + (cls ? ' ' + cls : '') + '">' + h(deger) + '</div><div class="l">' + h(ad) + '</div>' + (alt ? '<div class="fk"><span>' + h(alt) + '</span></div>' : '') + '</div>';
      };
      var td = R.sure[R.sure.length - 1], sonA = nS - 1;   // talep → DTL teslim; son adım DTL teslim
      html += '<div class="kpis rpkpis">' +
        kpi(num(s.surecGirilen), 'Süreci izlenen eşleşme', num(R.n) + ' eşleşmeden', NAVY) +
        kpi(num(R.acik.length), 'Açık kayıt', 'Beklemede ' + num(A[0].acik) + ' · randevu ' + num(A[1].acik) + ' · numune ' + num(A[2].acik), ES_SUREC_RENK[2]) +
        kpi(num(R.acikYuksek), 'Yüksek riskli · açık', R.acikYuksek ? 'Öncelikli takip' : 'Açık yüksek riskli yok', ES_TIP_RENK[2], R.acikYuksek ? 'red' : '') +
        kpi(R.ulasan[0] ? pct(R.ulasan[sonA] / R.ulasan[0]) : '–', 'DTL’ye teslim oranı', num(R.ulasan[sonA]) + ' / ' + num(R.ulasan[0]) + ' eşleşme', ES_SUREC_RENK[sonA]) +
        kpi(td.top != null ? gun(td.top) + ' gün' : '–', 'Talepten DTL teslime', td.n ? num(td.n) + ' kaydın ortalaması' : 'Tarihi girilmiş kayıt yok', NAVY) +
        kpi(num(R.buAy.dtl), 'Bu ay DTL’ye teslim', 'Bu ay randevu ' + num(R.buAy.randevu) + ' · numune ' + num(R.buAy.numune), ES_SUREC_RENK[sonA]) + '</div>';
      html += '<div class="summary">' + donem + ' · devrettiklerimiz hariç ' + num(R.n) + ' eşleşme. Donör süreci girilen: <b>' + num(s.surecGirilen) + '</b> · donör tipi girilen: <b>' + num(s.tipGirilen) + '</b>.</div>';
      if (!s.surecGirilen && !s.tipGirilen) return html + '<div class="card">' + emptyBox(yil + ' talepli eşleşmelerde süreç ya da tip girilmemiş', 'Başka bir yıl ya da “Tüm yıllar” seçin.') + '</div>';
      html += '<div class="btns rpgo"><button class="btn pri" data-act="esStRapor" data-v="pdf">' + I.doc + 'PDF rapor</button><button class="btn xls" data-act="esStRapor" data-v="xlsx">' + I.down + 'Excel rapor</button></div>';

      /* 1 · süreç aşamaları */
      if (s.surecGirilen) {
        var acikYazi = function (a, nereden) {
          return a.acik ? '<b>' + num(a.acik) + '</b> açık · ' + nereden + ' ortalama ' + gun(a.bekOrt) + ' gün, en uzun ' + num(a.bekMax) + ' gün' : 'Açık kayıt yok';
        };
        var gecis = function (x, ad) { return x.n ? ad + ' ort. <b>' + gun(x.top) + ' gün</b>' : ''; };
        // adımlar arası: talep → randevu, randevu → numune, numune → DTL (R.sure ilk üçü); açık adımlarda bekleme hangi tarihten sayılır
        var GECIS = ['Talepten randevuya', 'Randevudan numuneye', 'Numuneden DTL teslime'], NEREDEN = ['talepten beri', 'randevudan beri', 'numuneden beri'];
        html += '<div class="sec-title">Süreç aşamaları<span class="cnt">' + num(s.surecGirilen) + ' eşleşme</span></div>' + asamaSeridi(ES.SUREC.map(function (ad, i) {
          var o = { ad: ad, n: A[i].n, renk: ES_SUREC_RENK[i], pay: A[i].n / s.surecGirilen };
          if (i < sonA) { o.gecis = gecis(R.sure[i], GECIS[i]); o.satir = [acikYazi(A[i], NEREDEN[i]), A[i].yuksek ? riskNokta(2) + 'Yüksek riskli: ' + num(A[i].yuksek) : '']; }
          else o.satir = [td.n ? 'Talepten ortalama ' + gun(td.top) + ' gün' : 'Teslim tarihi girilmiş kayıt yok', 'Bu ay teslim: <b>' + num(R.buAy.dtl) + '</b>'];
          return o;
        }), 'Süreç aşamaları') +
          '<div class="summary asozet">Randevuya ulaşan: <b>' + num(R.ulasan[1]) + '</b> (' + pct(R.ulasan[1] / R.ulasan[0]) + ') · numuneye ulaşan: <b>' + num(R.ulasan[2]) + '</b> (' + pct(R.ulasan[2] / R.ulasan[0]) + ')' +
          ' · DTL’ye teslim edilen: <b>' + num(R.ulasan[sonA]) + '</b> (' + pct(R.ulasan[sonA] / R.ulasan[0]) + ').' +
          (s.surecBos ? ' Süreci girilmemiş: ' + num(s.surecBos) + ' eşleşme.' : '') + '</div>';
      }

      /* 2 · bekleyen işler */
      if (R.acik.length) {
        var lim = ui.esStLim || 5;
        html += '<div class="sec-title">Bekleyen işler<span class="cnt">' + num(R.acik.length) + ' açık kayıt</span></div>' +
          esKart('Açık kayıtlar · bekleme süresine göre', barChart(R.yas.ad, R.yas.v, ES_SUREC_RENK.slice(0, sonA), ES_SUREC_KISA.slice(0, sonA), { stack: true, full: true }) +
            tbl(['Aşama'].concat(R.yas.ad.map(function (a) { return a.replace(' gün', ''); }), ['Toplam']),
              R.yas.v.map(function (v, i) { return [ES_SUREC_KISA[i]].concat(v, [A[i].acik]); }),
              ['Toplam'].concat(R.yas.ad.map(function (_, i) { return top(R.yas.v.map(function (v) { return v[i]; })); }), [R.acik.length])),
            'Gün. Beklemede: talepten bugüne. Randevu alındı: randevu tarihinden (tarihi yoksa talepten) bugüne. Numune alındı: numune tarihinden ' +
            '(yoksa randevudan, o da yoksa talepten) bugüne. Açık kayıt: sonucu girilmemiş, DTL’ye teslim edilmemiş eşleşme.') +
          '<div class="summary">Yüksek riskli ve en uzun bekleyen üstte. Kayda dokunup güncelleyin.</div>' +
          '<div class="card list">' + R.acik.slice(0, lim).map(function (a) {
            var ne = ['talepten beri bekliyor', 'randevu alındı, numune bekleniyor', 'numune alındı, DTL teslimi bekleniyor'][a.s];
            var nereden = a.s > 0 && a.bas !== ES.ADIM_TARIH[a.s] ? ' (' + (a.s === 1 ? 'randevu' : 'numune') + ' tarihi yok, ' + (a.bas === 'randevu' ? 'randevudan' : 'talepten') + ' beri)' : '';
            return esItem(a.r, '<b>' + a.gun + ' gün</b> · ' + ne + nereden);
          }).join('') + '</div>' + (R.acik.length > lim ? '<button class="btn block" data-act="esStMore">Daha fazla göster (' + num(R.acik.length - lim) + ')</button>' : '');
      }

      /* 3 · aylık eğilim: seçili yılın ayları, yıl seçilmediyse son 12 ay */
      var eg = yil ? { ad: DT.AYLAR.map(function (a) { return a.slice(0, 3); }), talep: R.ay.talep, randevu: R.ay.randevu, numune: R.ay.numune, dtl: R.ay.dtl, donem: String(R.ay.yil) } : R.son12;
      if (top(eg.randevu) + top(eg.numune) + top(eg.dtl)) {
        html += '<div class="sec-title">Aylık eğilim</div>' + esKart((yil ? yil : 'Son 12 ay') + ' · randevu alınan, numunesi alınan ve DTL’ye teslim edilen',
          rpLineSvg({ labels: eg.ad, f: 'int', series: [{ name: ES_SUREC_KISA[1], color: ES_SUREC_RENK[1], values: eg.randevu }, { name: ES_SUREC_KISA[2], color: ES_SUREC_RENK[2], values: eg.numune },
            { name: ES_SUREC_KISA[3], color: ES_SUREC_RENK[3], values: eg.dtl }] }) +
          tabloAc('Aylık sayılar tablosu', tbl(['Ay', 'Yeni talep', 'Randevu', 'Numune', 'DTL teslim'], eg.ad.map(function (a, i) { return [a, eg.talep[i], eg.randevu[i], eg.numune[i], eg.dtl[i]]; }),
            ['Toplam', top(eg.talep), top(eg.randevu), top(eg.numune), top(eg.dtl)])),
          (yil ? '' : eg.donem + '. ') + 'Randevu, numune ve DTL teslim kendi tarihinin ayına, yeni talep talep tarihinin ayına göre sayılır. Numune: süreci Numune Alındı ya da sonrasında olan kayıtların konfirmasyon numunesi tarihi.');
      }

      /* 4 · donör tipi */
      if (s.tipGirilen) {
        html += '<div class="sec-title">Donör tipi<span class="cnt">' + num(s.tipGirilen) + ' eşleşme</span></div>' +
          esKart('Risk dağılımı', dilimCubuk(esTipSatir(R), 'Donör tipi'), 'Oran: tipi girilmiş eşleşmelere göre.' + (s.tipBos ? ' Tipi girilmemiş: ' + num(s.tipBos) + ' eşleşme.' : ''));
        var capS = R.capraz.map(function (row, i) { return { ad: i < nT ? ES_TIP_KISA[i] : 'Tipi girilmemiş', v: row.slice(0, nS), n: top(row.slice(0, nS)) }; }).filter(function (c) { return c.n; });
        if (s.surecGirilen && capS.length) {
          html += esKart('Tipe göre süreç', dilimListe(capS.map(function (c) { return { ad: c.ad, v: c.v, alt: 'DTL’ye teslim ' + pct(c.v[nS - 1] / c.n) }; }), ES_SUREC_RENK, ES_SUREC_KISA) +
            tbl(['Donör tipi'].concat(ES_SUREC_BASLIK, ['Toplam']), capS.map(function (c) { return [c.ad].concat(c.v, [c.n]); }), ['Toplam'].concat(s.surec, [s.surecGirilen])),
            'Her tipteki bağışçıların süreçte nerede olduğu; süreci girilmiş eşleşmeler.');
        }
        var hc = function (n, g) { return n ? num(n) + (g ? '<span class="orn">' + pct(n / g) + '</span>' : '') : '<span class="z0">0</span>'; };
        html += esKart('Tipe göre sonuç', '<div class="tscroll"><table class="t esdv"><tr><th>Donör tipi</th><th>Eşleşme</th><th>Numune</th><th>Nakil</th><th>Vazgeçti</th></tr>' +
          R.sonuc.filter(function (o) { return o.n; }).map(function (o) {
            return '<tr><td>' + h(o.ad === 'Girilmemiş' ? 'Tipi girilmemiş' : ES_TIP_KISA[ES.TIP.indexOf(o.ad)]) + '</td><td>' + num(o.n) + '</td><td>' + hc(o.alindi, o.n) + '</td><td>' + hc(o.nakil, o.n) + '</td><td>' + hc(o.vaz, o.n) + '</td></tr>';
          }).join('') + '</table></div>',
          'Numune: konfirmasyon numunesi alındı. Nakil ve vazgeçti: Durum alanından. Sayının altındaki yüzde, o tipteki eşleşmelere oranıdır; risk değerlendirmesinin sonuçla ne kadar örtüştüğünü gösterir.');
      }

      /* 5 · merkez ve personel */
      var grupKart = function (baslik, bas, L, not) {
        var sur = L.filter(function (g) { return g.gir; });
        return esKart(baslik, (sur.length ? dilimListe(sur.map(function (g) {
          return { ad: g.ad, v: g.s.slice(0, nS), alt: 'DTL’ye teslim ' + pct(g.dtlOran) + (g.ort != null ? ' · talepten ort. ' + gun(g.ort) + ' gün' : '') + (g.acikY ? ' · ' + riskNokta(2) + 'yüksek riskli açık ' + num(g.acikY) : '') };
        }), ES_SUREC_RENK, ES_SUREC_KISA) : '') +
          '<div class="ikili"><div><div class="lbl">Donör süreci</div>' + tbl([bas].concat(ES_SUREC_BASLIK), L.map(function (g) { return [g.ad].concat(g.s.slice(0, nS)); }), ['Toplam'].concat(s.surec)) + '</div>' +
          '<div><div class="lbl">Donör tipi</div>' + tbl([bas, 'Düşük', 'Orta', 'Yüksek'], L.map(function (g) { return [g.ad].concat(g.t.slice(0, nT)); }), ['Toplam'].concat(s.tip)) + '</div></div>', not);
      };
      if (R.kbm.length || R.pers.length) html += '<div class="sec-title">Merkez ve personel</div>';
      if (R.kbm.length) html += grupKart('KBM / BKM bazında', 'KBM / BKM', R.kbm, 'Çubuğun boyu merkezin süreci girilmiş eşleşme sayısıdır. Süreci ya da tipi girilmiş eşleşmesi olan merkezler.');
      if (R.pers.length) html += grupKart('İlgilenen personel bazında', 'Personel', R.pers);

      /* 6 · yıllara göre */
      var ek = function (r) { return Object.assign({ ek: 1 }, r); };
      html += '<div class="sec-title">Yıllara göre</div>' + esKart('Donör süreci · talep yılına göre', esTablo(R0, R0.surec.concat([ek(R0.surecBos)]), R0.surecTop, { bas: 'Donör süreci' })) +
        esKart('Donör tipi · talep yılına göre', esTablo(R0, R0.tip.concat([ek(R0.tipBos)]), R0.tipTop, { bas: 'Donör tipi' }), ES_NOT);
      return html;
    });
  }
  /* ---- Eşleşme Dashboard ---- */
  function scrEsDash() {
    return esSayfa('/es/dashboard', 'Eşleşme Dashboard', function () {
      var R = esStats(), Y = DT.year(today), j = R.Y.indexOf(Y), p = j - 1, P = ES.personel(esData, today, state.lists.personel, Y);
      var v = function (row) { return j >= 0 ? row.v[j] : 0; }, onc = function (row) { return p >= 0 ? 'Geçen yıl: ' + num(row.v[p]) : ''; };
      var kpi = function (n, l, s2) { return '<div class="kpi"><div class="n">' + h(n) + '</div><div class="l">' + h(l) + '</div>' + (s2 ? '<div class="l" style="margin-top:4px">' + h(s2) + '</div>' : '') + '</div>'; };
      var html = '<div class="kpis rpkpis">' + kpi(num(R.yillikTop.top), 'Toplam eşleşme', R.Y[0] + ' – ' + Y) + kpi(num(v(R.yillikTop)), 'Bu yıl eşleşme', onc(R.yillikTop)) +
        kpi(num(v(R.gelenTop)), 'Bu yıl gelen devir', onc(R.gelenTop)) + kpi(num(v(R.gidenTop)), 'Bu yıl devrettiğimiz', onc(R.gidenTop)) +
        kpi(j >= 0 && R.numuneTop.v[j] != null ? RP.fmt(R.numuneTop.v[j], 'dec1') + ' gün' : '–', 'Bu yıl ort. numune süresi', R.numuneTop.top != null ? 'Genel ort.: ' + RP.fmt(R.numuneTop.top, 'dec1') + ' gün' : '') +
        kpi(num(R.bekleyenTop.top), 'Bekleyen eşleşme', 'Numune bekleniyor') + '</div>';
      var ST = esSurecTip(0);
      if (ST.say.surecGirilen || ST.say.tipGirilen) {
        html += esKart('Donör süreci ve tipi', (ST.say.surecGirilen ? '<div class="rpcap">Donör süreci</div>' + dilimCubuk(esSurecSatir(ST), 'Donör süreci') : '') +
          (ST.say.tipGirilen ? '<div class="rpcap">Donör tipi</div>' + dilimCubuk(esTipSatir(ST), 'Donör tipi') : '') +
          '<div class="small muted" style="margin-top:8px">Açık kayıt: ' + num(ST.acik.length) + (ST.acikYuksek ? ' · yüksek riskli açık: ' + num(ST.acikYuksek) : '') + '.</div>' +
          '<button class="btn ghost block" data-act="goto" data-h="/es/surec" style="margin-top:8px">Ayrıntı</button>');
      }
      var MK = esMk().ozet;
      if (MK.mkDonor || MK.cokHasta || MK.ciftGrup) html += esKart('Mükerrer ve çoklu eşleşme', '<div class="mkoz">' +
        [[MK.mkDonor, 'Mükerrer donör'], [MK.mkKayit, 'Yeniden eşleşme'], [MK.cokHasta, 'Çok eşleşmeli hasta'], [MK.ciftGrup, 'Çift kayıt şüphesi']].map(function (z) { return '<div><b>' + num(z[0]) + '</b><span>' + z[1] + '</span></div>'; }).join('') + '</div>' +
        '<div class="small muted" style="margin-top:8px">Mükerrer donör: birden çok eşleşmesi olan bağışçı (Bağışçı Unit No). Çok eşleşmeli hasta: aynı hasta koduyla birden çok eşleşme.</div>' +
        '<button class="btn ghost block" data-act="goto" data-h="/es/mukerrer" style="margin-top:8px">Ayrıntı</button>');
      html += esKart('Yıllık eşleşme sayısı (' + ES.KOD + ')', esGrafik(R, [R.yillikTop.v], ['#008F99'], [ES.KOD]));
      if (j >= 0) {
        var kb = R.yillik.map(function (r) { return r.ad.replace(' KBM', '').replace('Ankara Batı', 'Ank. Batı'); });
        html += esKart('KBM bazlı eşleşme · ' + (p >= 0 ? R.Y[p] + ' ve ' : '') + Y, barChart(kb, (p >= 0 ? [R.yillik.map(function (r) { return r.v[p]; })] : []).concat([R.yillik.map(function (r) { return r.v[j]; })]),
          p >= 0 ? ['#A9B7C6', '#008F99'] : ['#008F99'], p >= 0 ? [String(R.Y[p]), String(Y)] : [String(Y)], { full: true }));
      }
      html += esKart('Yurt içi / yurt dışı eşleşme', esGrafik(R, [R.tur[0].v, R.tur[1].v], ['#008F99', '#7350B8'], ['Yurt içi', 'Yurt dışı']));
      html += esKart('Bağışçı vazgeçme ve sistem inaktivasyonu', esGrafik(R, [R.vazgecmeTop.v, R.inaktivasyonTop.v], ['#C2410C', '#7350B8'], ['Vazgeçme', 'Sistem inaktivasyonu']));
      html += esKart('Ortalama numune alım süresi (gün)', esGrafik(R, [R.numuneTop.v.map(function (x) { return x == null ? 0 : Math.round(x * 10) / 10; })], ['#2F6FB0'], ['Ortalama gün'], { fmt: function (x) { return RP.fmt(x, 'dec1'); } }));
      html += esKart('Bölge devirleri: gelen / devrettiğimiz', esGrafik(R, [R.gelenTop.v, R.gidenTop.v], ['#2F6FB0', '#C2410C'], ['Gelen', 'Devrettiğimiz']));
      html += esKart('Devir aldığımız bağışçılar: vazgeçme ve inaktivasyon', esGrafik(R, [R.devir.vaz.v, R.devir.ina.v], ['#C2410C', '#7350B8'], ['Vazgeçme', 'Sistem inaktivasyonu']) +
        '<div class="small muted" style="margin-top:6px">Toplam ' + num(R.devir.gelen.top) + ' devir: ' + num(R.devir.vaz.top) + ' vazgeçti (' + pct(R.devir.vazOran.top) + '), ' +
        num(R.devir.ina.top) + ' sistem inaktivasyonu (' + pct(R.devir.inaOran.top) + ').</div>' +
        '<button class="btn ghost block" data-act="goto" data-h="/es/devirvaz" style="margin-top:8px">Ayrıntı</button>');
      var bol = R.gelen.map(function (r, i) { return { ad: r.ad.replace(' GVM', ''), g: r.top, d: R.giden[i].top }; }).filter(function (b) { return b.g || b.d; }).sort(function (a, b) { return (b.g + b.d) - (a.g + a.d); });
      var mx = Math.max.apply(null, bol.map(function (b) { return Math.max(b.g, b.d); }).concat([1]));
      html += esKart('Bölge bazında devirler (toplam)', '<div class="esbol">' + bol.map(function (b) {
        return '<div><span class="l">' + h(b.ad) + '</span><span class="bb"><i style="width:' + (b.g / mx * 100).toFixed(1) + '%;background:#2F6FB0"></i><i style="width:' + (b.d / mx * 100).toFixed(1) + '%;background:#C2410C"></i></span><span class="v">' + b.g + ' / ' + b.d + '</span></div>';
      }).join('') + '</div><div class="small muted" style="margin-top:6px"><span class="dot" style="background:#2F6FB0"></span> gelen  ·  <span class="dot" style="background:#C2410C"></span> devrettiğimiz</div>');
      html += esKart('Eşleşen bağışçı cinsiyet dağılımı', '<div class="escins">' + R.cinsiyet.map(function (c, i) {
        return '<div><b>' + h(c.ad) + '</b><span class="b"><i style="width:' + ((c.oran || 0) * 100).toFixed(1) + '%;background:' + ['#2F6FB0', '#C2410C'][i] + '"></i></span><span>' + num(c.n) + ' · ' + pct(c.oran) + '</span></div>'; }).join('') + '</div>');
      var pr = P.sonuc.filter(function (o) { return o.gorusme; }).sort(function (a, b) { return b.gorusme - a.gorusme; }).slice(0, 10);
      html += esKart('Personel bazında görüşme (bu yıl, ilk 10)', pr.length ? tbl(['Personel', 'Görüşme', 'Numune alındı', 'Vazgeçti'], pr.map(function (o) { return [o.ad, o.gorusme, o.alindi, o.vazgecti]; })) :
        '<div class="small muted">Bu yıl İlgilenen Personel’i seçilmiş eşleşme yok. Eşleşme kaydını düzenleyip personeli seçin.</div>');
      html += esKart('Aylık görüşme sayısı (bu yıl, tüm personel)', barChart(DT.AYLAR.map(function (a) { return a.slice(0, 3); }), [P.aylikHepsi], ['#008F99'], ['Görüşme']));
      return html;
    });
  }
  function scrEs(sayfa, arg, arg2) {
    if (!esData) return esYukleniyor();
    switch (sayfa) {
      case 'kayitlar': return scrEsKayitlar();
      case 'kayit': return scrEsForm(arg);
      case 'nakil': return scrEsNakil();
      case 'izin': return scrEsIzin(arg, arg2);
      case 'bekleyen': return scrEsBekleyen();
      case 'mukerrer': return scrEsMukerrer();
      case 'kontrol': return scrEsKontrol();
      case 'dashboard': return scrEsDash();
      case 'surec': return scrEsSurec();
      case 'yillik': return scrEsYillik();
      case 'bolge': return scrEsBolge();
      case 'tur': return scrEsTur();
      case 'bekleyenler': return scrEsBekleyenIst();
      case 'numune': return scrEsNumune();
      case 'vazgecme': return scrEsVazgecme();
      case 'devirvaz': return scrEsDevirVaz();
      case 'personel': return scrEsPersonel();
      default: return scrEsHome();
    }
  }
  function esImport(buf, name) {
    busy(true, 'Eşleşme tablosu okunuyor…');
    setTimeout(function () {
      ES.importWorkbook(buf).then(function (res) {
        busy(false);
        var K = res.kayitlar, ys = K.filter(function (r) { return r.talep != null; }).map(function (r) { return DT.year(r.talep); });
        if (!K.length) { toast('Dosyada eşleşme kaydı bulunamadı'); return; }
        var eski = esData && esData.kayitlar.length, kr = eski ? ES.ekKoru(esData.kayitlar, K) : { korunan: 0, kayip: [] };
        confirmSheet('Eşleşme tablosunu al', name + '\n\n' + num(K.length) + ' eşleşme kaydı · talep ' + Math.min.apply(null, ys) + ' – ' + Math.max.apply(null, ys) + ' · istatistik başlangıcı ' + res.bas +
          (res.rapor.metin ? '\n' + res.rapor.metin + ' tarih metin olarak yazılmış; Veri Kontrolü’nde görünür.' : '') +
          (eski ? '\n\nUygulamadaki ' + num(eski) + ' eşleşme kaydı bunlarla değiştirilecek (uygulamada yaptığınız değişiklikler dahil).' : '') +
          (res.rapor.nakil && res.rapor.nakil.satir ? '\nNakil Planlama sayfasından ' + num(res.rapor.nakil.satir) + ' plan satırı ' + num(res.rapor.nakil.kayit) + ' kayda bağlandı.' : '') +
          (res.rapor.nakil && res.rapor.nakil.eslesmeyen ? '\nNakil Planlama sayfasında kaydı bulunamayan ' + num(res.rapor.nakil.eslesmeyen) + ' satır alınmaz (Unit No ve talep tarihi ANA TABLO’dakiyle aynı olmalı).' : '') +
          (kr.korunan ? '\nUygulamada girdiğiniz donör süreci, donör tipi, görüş, hasta kodu ve nakil planları ' + num(kr.korunan) + ' kayıtta korunur.' : '') +
          (res.rapor.hastaTc ? '\n' + num(res.rapor.hastaTc) + ' satırda Hasta Kodu 11 rakamlı (TC kimlik numarası gibi): alınmaz.' : '') +
          (kr.kayip.length ? '\nDikkat: süreci, tipi, görüşü, hasta kodu ya da nakil planı girilmiş ' + num(kr.kayip.length) + ' kayıt bu dosyada yok (Unit No ve talep tarihi eşleşmiyor); alırsanız bu bilgileri silinir.' : ''), 'Al', !!eski, function () {
          esData = { kayitlar: K, bas: res.bas, kaynak: name, tarih: Date.now() }; esDegisti();
          toast(num(K.length) + ' eşleşme kaydı alındı');
          if (route()[1] === 'eslesme') render(true); else go('/g/eslesme');
        });
      }).catch(function (e) { busy(false); console.error(e); toast('Okunamadı: ' + e.message); });
    }, 30);
  }

  /* ---------------- PERSONEL MESAİ (Personel_Mesai_Takip.xlsx: Mesai Takip, Aylık Fazla Mesai, Görevlendirme) ---------------- */
  function msCtx() {
    var c = MS.ctx(state, today);
    if (!personelMi()) return c;
    // Personel: personel listesi ve görevlendirmeler bu kişiye süzülür (kayıtlar olduğu gibi durur); bütün mesai sayfaları bunu kullanır
    var ben = benGecerli(), p = ben ? c.m.personel.filter(function (x) { return eqi(x, ben); })[0] : null, gorev = {};
    var k = p ? DT.fold(DT.xtrim(p)).toUpperCase() : null;
    if (k) Object.keys(c.gorev).forEach(function (sn) { if (c.gorev[sn][k]) (gorev[sn] = {})[k] = c.gorev[sn][k]; });
    var m = Object.assign({}, c.m, { personel: p ? [p] : [], gorev: p ? c.m.gorev.filter(function (g) { return eqi(DT.xtrim(g.p), p); }) : [] });
    return Object.assign({}, c, { m: m, gorev: gorev, benYok: !p });
  }
  // Personel'in adı mesai listesinde yoksa
  function msBenYokKart() {
    var ben = benGecerli();
    return '<div class="card pad"><b>' + (ben ? h(ben) + ' mesai listesinde yok.' : 'Adınız seçilmedi.') + '</b><div class="small muted" style="margin-top:6px">' +
      (ben ? 'Birim yöneticiniz Personel Mesai › Ayarlar’dan adınızı eklemeli; sonra mesainiz burada görünür.' : 'Bugün ekranından adınızı seçin.') + '</div></div>';
  }
  function msSa(min, bos) { return MS.saat(min, bos); }
  function msHinp(v) { return v == null ? '' : MS.hhmm(v); }
  // "8" → 08:00, "830" → 08:30, "1730" / "17.30" / "17:30" → 17:30
  function msSaatGir(v) { var t = S(v).trim().replace(/\s+/g, ''); if (!t) return null; if (/^\d{3}$/.test(t)) t = '0' + t; return MS.saatOku(t); }
  function msTamMi(v) { return /^\d{4}$/.test(v) || /^\d{1,2}[:.,]\d{2}$/.test(v); }
  var msTimer;
  function msKaydet() { clearTimeout(msTimer); msTimer = setTimeout(save, 250); }
  function msSayfa(yol, baslik, govde, ek) {
    return Object.assign({ title: baslik, html: '<div class="page flush">' + groupSeg('mesai', yol) + govde + '</div>' }, ek || {});
  }
  function msTile(n, l, s2, href, cls) { return '<button class="tile' + (cls ? ' ' + cls : '') + '" data-act="goto" data-h="' + href + '"><div class="n">' + h(n) + '</div><div class="l">' + h(l) + '</div><div class="s">' + h(s2 || '') + '</div></button>'; }
  function msVar() { var m = state.mesai; return !!m && ((m.gun && Object.keys(m.gun).length > 0) || (m.gorev && m.gorev.length > 0)); }
  function msBosVeri() {
    return '<div class="card pad"><h2>Mesai kayıtlarını getirin</h2><div class="small muted" style="margin-bottom:12px">Personel_Mesai_Takip.xlsx dosyanızdaki saatleri ve görevlendirmeleri alabilir, WhatsApp grubundaki “08:00-17:00” gibi mesai mesajlarını okutabilir ya da saatleri buradan girebilirsiniz. Veriler yalnızca bu telefonda saklanır.</div>' +
      '<div class="btns"><button class="btn pri" data-act="msExcelSec">' + I.up + 'Excel’den al</button><button class="btn" data-act="msWaSec">' + I.wa + 'WhatsApp’tan al</button></div>' +
      '<button class="btn block" data-act="msEkranSec" style="margin-top:8px">' + I.img + 'Ekran görüntüsünden al</button>' +
      '<button class="btn block" data-act="goto" data-h="/mesai/gun" style="margin-top:8px">' + I.plus + 'Saatleri elle gir</button></div>';
  }
  // Ana sayfa düğmesindeki canlı satır
  function msAyAralik(a) { return DT.fmtShort(a.from) + '–' + DT.fmtShort(a.to); }
  function msAyBaslik(c, a) { return a.ayAd + (c.m.donemGun > 1 || a.ozel ? ' (' + msAyAralik(a) + ')' : ''); }
  // gösterilecek ay: bugünü içeren ay; o ayda henüz saat yoksa saat girilen son günün ayı
  function msGuncelAy(c) { var a = MS.donemAraligi(c, today, 0); return c.son != null && c.son < a.from ? MS.ayBul(c.m, c.son) : a; }
  function msSonYazi(c) { return c.son != null ? 'Saat girilen son gün: ' + DT.fmt(c.son) + ' ' + gunAd(c.son) : 'Henüz saat girilmedi'; }
  function msCanli() {
    if (!msVar()) return 'Excel ya da WhatsApp’tan alın, saatleri girin';
    var c = msCtx(), a = msGuncelAy(c), T = MS.toplam(MS.donem(c, a.from, a.to));
    return msAyBaslik(c, a) + ': ' + msSa(T.fazla, '0') + ' sa fazla mesai' + (T.girilmemis ? ' · ' + T.girilmemis + ' giriş eksik' : '');
  }
  function msIzinYazi(iz) { return iz ? MS.izinAd(iz.t) + (iz.s ? ' ' + String(iz.s).replace('.', ',') + ' sa' : '') : ''; }

  /* ---- Özet ---- */
  function scrMsOzet() {
    var g = GROUPS.mesai, c = msCtx(), m = c.m, pm = personelMi();
    var html = pm ? gBaslik(g.renk, I.clock, 'MESAİM', h(benGecerli() || 'Personel') + ' · yalnız kendi mesainiz: fazla mesai, hafta, ay, yemek hakkı, izin ve görevlendirme') :
      gBaslik(g.renk, I.clock, g.ad, 'Fazla mesai, haftalık ve aylık takip, yemek hakkı, izin ve görevlendirme');
    if (pm && !m.personel.length) html += msBenYokKart();
    else if (!m.personel.length) html += '<div class="card pad"><b>Takip edilen personel yok.</b><div class="small muted" style="margin:6px 0 10px">Mesai Ayarları’ndan mesaisi tutulacak personeli seçin.</div><button class="btn pri block" data-act="goto" data-h="/mesai/ayar">Mesai Ayarları</button></div>';
    else if (!msVar()) html += pm ? '<div class="card pad"><b>Henüz mesai kaydı yok.</b><div class="small muted" style="margin:6px 0 10px">Saatlerinizi Günlük giriş’ten yazın.</div><button class="btn pri block" data-act="goto" data-h="/mesai/gun">' + I.clock + 'Günlük giriş</button></div>' : msBosVeri();
    else {
      var a = msGuncelAy(c), R = MS.donem(c, a.from, a.to), T = MS.toplam(R);
      var ws = DT.weekStart(today), W = MS.hafta(c, ws), wf = W.reduce(function (t, r) { return t + r.fazla; }, 0);
      var uy = W.reduce(function (t, r) { return t + r.dinlenme + r.cakisma + (r.asim ? 1 : 0); }, 0);
      html += '<div class="tiles">' +
        msTile(msSa(T.fazla, '0') + ' sa', a.ayAd + ' · fazla mesai', msAyAralik(a) + (T.netTatil ? ' · tatil ' + msSa(T.netTatil) + ' sa dahil' : ''), '/mesai/aylik', T.fazla ? 'warnor' : '') +
        msTile(msSa(wf, '0') + ' sa', 'Bu hafta · fazla mesai', DT.fmtShort(ws) + ' – ' + DT.fmtShort(ws + 6), '/mesai/hafta') +
        msTile(num(T.girilmemis), 'Girilmemiş iş günü', T.girilmemis ? 'Bu ay, kişi-gün' : 'Bu ayın günleri tam', '/mesai/gun', T.girilmemis ? 'warn' : 'ok') +
        msTile(num(uy), 'Bu haftanın uyarıları', uy ? 'Dinlenme, çakışan saat, ' + m.ust + ' saat' : 'Sorun yok', '/mesai/hafta', uy ? 'warn' : 'ok') + '</div>' +
        '<div class="small muted mssongiris">' + h(msSonYazi(c)) + (c.son != null ? ' · bitmemiş ayda zorunlu saat bu güne kadar sayılır' : '') + '</div>' +
        '<button class="btn msana block" data-act="goto" data-h="/mesai/gun" style="margin-bottom:8px">' + I.clock + 'Bugünün saatleri · ' + h(DT.fmt(today)) + '</button>' +
        (pm ? '' : '<div class="btns" style="margin-bottom:10px"><button class="btn" data-act="msEkranSec">' + I.img + 'Ekran görüntüsü</button><button class="btn" data-act="msWaSec">' + I.wa + 'WhatsApp dosyası</button></div>');
      html += '<div class="sec-title">' + h(a.ad + ' · ' + msAyAralik(a)) + (pm ? '' : ' · personel') + '</div><div class="card list">' + R.map(function (r, i) {
        var ek = [];
        if (r.netTatil) ek.push('<span class="pillx p-or">Resmi tatil ' + msSa(r.netTatil) + ' sa</span>');
        if (r.girilmemis) ek.push('<span class="pillx p-red">' + r.girilmemis + ' gün girilmemiş</span>');
        if (r.dinlenme) ek.push('<span class="pillx p-red">' + r.dinlenme + ' dinlenme ihlali</span>');
        if (r.izinGun) ek.push('<span class="pillx p-grey">' + r.izinGun + ' gün izin</span>');
        if (r.gorevGun) ek.push('<span class="pillx p-sk">' + r.gorevGun + ' gün görev</span>');
        return '<a class="item" data-act="goto" data-h="/mesai/kisi/' + i + '"><div class="t1"><span class="name">' + h(r.p) + '</span>' +
          '<span class="msfz' + (r.fazla ? ' on' : '') + '">' + (r.fazla ? '+' + msSa(r.fazla) + ' sa' : '0') + '</span></div>' +
          '<div class="t2">Net ' + msSa(r.net, '0') + ' · zorunlu ' + msSa(r.zor, '0') + (r.eksik ? ' · <b class="mseks">eksik ' + msSa(r.eksik) + '</b>' : '') + ' · ' + r.yemek + ' yemek</div>' +
          (ek.length ? '<div class="t3">' + ek.join('') + '</div>' : '') + '</a>';
      }).join('') + '</div>';
    }
    // Personel’de Dashboard yok: aylık fazla mesai ve dönem özeti (yalnız kendi) burada
    html += '<div class="sec-title">Sayfalar</div>' + gKartlar(g.pages.slice(1).concat(pm ? [['/mesai/aylik', 'Aylık fazla mesai', 'Ay ay fazla mesainiz, yıl toplamı'], ['/mesai/donem', 'Dönem özeti', 'Fazla mesai, hafta sonu, yemek hakkı, izin']] : []), g.renk);
    return msSayfa('/mesai', pm ? 'Mesaim' : 'Personel Mesai', html);
  }

  /* ---- Günlük giriş ---- */
  function msGunTuru(c, s) {
    var t = MS.tatil(c, s), z = MS.zorunluGun(c, s);
    if (t && t.tur === 'tam') return '<span class="pillx p-or">Resmi tatil · ' + h(t.ad) + '</span> <span class="small muted">çalışılan saatin tamamı fazla mesai</span>';
    if (t) return '<span class="pillx p-asi">' + h(t.ad) + '</span> <span class="small muted">zorunlu 4 saat</span>';
    if (MS.hs(s)) return '<span class="pillx p-grey">Hafta sonu</span> <span class="small muted">çalışılan saat fazla mesai, mola düşülmez</span>';
    return '<span class="pillx p-pri">İş günü</span> <span class="small muted">zorunlu ' + msSa(z) + ' saat</span>';
  }
  function msAralikHtml(x) {
    return '<div class="msar"><input class="inp mst" data-ms="g" inputmode="decimal" autocomplete="off" maxlength="5" placeholder="giriş" value="' + h(x ? msHinp(x[0]) : '') + '">' +
      '<span class="tire">–</span><input class="inp mst" data-ms="c" inputmode="decimal" autocomplete="off" maxlength="5" placeholder="çıkış" value="' + h(x ? msHinp(x[1]) : '') + '">' +
      '<button class="btn sm msx" data-act="msArSil" aria-label="Aralığı sil">×</button></div>';
  }
  function msKartOzet(c, s, p) {
    var g = MS.gun(c, s, p), once = MS.gun(c, s - 1, p), dn = MS.dinlenme(c, s, p, g, once), parca = [], uy = [];
    if (g.brut) {
      parca.push('<b>Net ' + msSa(g.net) + ' sa</b>');
      if (g.mola) parca.push('mola ' + (g.mola === 60 ? '1 sa' : '30 dk'));
      if (!(g.tatil && g.tatil.tur === 'tam') && (g.zor || g.net)) { var fark = g.net - g.zor; parca.push((fark >= 0 ? '+' : '−') + msSa(Math.abs(fark), '0') + ' sa'); }
      parca.push(g.yemek + ' yemek');
    } else if (g.izin) parca.push('<b>' + h(msIzinYazi(g.izin)) + '</b>' + (g.izin.s ? '' : ' · tam gün'));
    else if (g.gorev) parca.push('<b>Görevlendirme</b> · saatleri yazın');
    else parca.push(g.zor ? '<span class="mseks">Girilmedi</span>' : 'Kayıt yok');
    if (g.izin && g.brut) parca.push(h(msIzinYazi(g.izin)));
    if (g.tatil && g.tatil.tur === 'tam' && g.net) uy.push('<span class="pillx p-or">Resmi tatil mesaisi ' + msSa(g.net) + ' sa</span>');
    if (g.gorev) uy.push('<span class="pillx p-sk">Şehir dışı görev' + (g.gorev.yer ? ': ' + h(g.gorev.yer) : '') + ' · yemek yok</span>');
    if (g.cakisma) uy.push('<span class="pillx p-red">Aralıklar çakışıyor</span>');
    if (dn != null && dn < 720) uy.push('<span class="pillx p-red">12 saat dinlenme yok: ' + msSa(dn, '0') + ' sa (önceki çıkış ' + (once.son <= 1440 ? MS.hhmm(once.son) : MS.hhmm(once.son - 1440) + ', gece') + ')</span>');
    var wr = MS.hafta(c, DT.weekStart(s)).filter(function (r) { return r.p === p; })[0];
    if (wr) { parca.push('hafta ' + msSa(wr.net, '0') + ' sa'); if (wr.asim) uy.push('<span class="pillx p-red">Haftalık ' + c.m.ust + ' saat aşıldı: ' + msSa(wr.net) + ' sa</span>'); }
    return { oz: parca.join(' · '), uy: uy.join('') };
  }
  function msKartHtml(c, s, p, i) {
    var rec = MS.kayit(c, s, p), a = rec && rec.a && rec.a.length ? rec.a : [null], o = msKartOzet(c, s, p), iz = rec && rec.iz;
    return '<div class="card pad mskart" id="msk-' + i + '" data-i="' + i + '" data-s="' + s + '">' +
      '<div class="row mskb"><b class="grow">' + h(p) + '</b><button class="btn sm msstd" data-act="msStd">' + MS.hhmm(c.m.std[0]) + '–' + MS.hhmm(c.m.std[1]) + '</button></div>' +
      '<div class="msars">' + a.map(msAralikHtml).join('') + '</div>' +
      (rec && rec.ara ? '<div class="small muted" style="margin:0 0 6px">Excel’deki ARA: ' + MS.hhmm(rec.ara) + ' düşülüyor <button class="btn ghost sm" data-act="msAraSil">kaldır</button></div>' : '') +
      '<div class="row msalt"><button class="btn sm" data-act="msArEkle">' + I.plus + 'Aralık</button>' +
      '<select class="inp sm" data-ms="izt"><option value="">İzin yok</option>' + MS.IZIN.map(function (z) { return '<option value="' + z[0] + '"' + (iz && iz.t === z[0] ? ' selected' : '') + '>' + h(z[1]) + '</option>'; }).join('') + '</select>' +
      '<input class="inp sm msizs" data-ms="izs" inputmode="decimal" placeholder="saat"' + (iz ? '' : ' hidden') + ' value="' + h(iz && iz.s != null ? String(iz.s).replace('.', ',') : '') + '" title="Saatlik izin; boşsa tam gün"></div>' +
      '<input class="inp sm msnot" data-ms="n" placeholder="Not" value="' + h(rec && rec.n || '') + '">' +
      '<div class="msoz">' + o.oz + '</div><div class="msuy">' + o.uy + '</div></div>';
  }
  function scrMsGun(arg) {
    var c = msCtx(), m = c.m, s = arg ? DT.fromIso(arg) : null;
    if (s == null) s = ui.msGun != null ? ui.msGun : today;
    ui.msGun = s;
    var html = '<div class="calhead"><button class="icon" data-act="msGunGit" data-v="-1" aria-label="Önceki gün">' + I.left + '</button>' +
      '<div class="m"><input type="date" class="inp msdate" data-act-change="msGunTarih" value="' + DT.iso(s) + '"><div class="small muted">' + h(gunAd(s)) + (s === today ? ' · bugün' : '') + '</div></div>' +
      '<button class="icon" data-act="msGunGit" data-v="1" aria-label="Sonraki gün">' + I.right + '</button></div>' +
      '<div class="msgunturu">' + msGunTuru(c, s) + (s !== today ? ' <button class="btn ghost sm" data-act="goto" data-replace="1" data-h="/mesai/gun/' + DT.iso(today) + '">Bugüne dön</button>' : '') + '</div>';
    if (!m.personel.length) return msSayfa('/mesai/gun', 'Günlük Giriş', html + (personelMi() ? msBenYokKart() : '<div class="card pad">Mesai Ayarları’ndan takip edilecek personeli seçin.</div>'));
    var bos = m.personel.filter(function (p) { return !MS.kayit(c, s, p) && !MS.gorevde(c, s, p); }).length;
    if (MS.zorunluGun(c, s) === 480 && bos && s <= today) html += '<button class="btn block msstdall" data-act="msStdHepsi" style="margin:0 0 10px">Girilmemiş ' + bos + ' kişiye ' + MS.hhmm(m.std[0]) + '–' + MS.hhmm(m.std[1]) + ' yaz</button>';
    html += m.personel.map(function (p, i) { return msKartHtml(c, s, p, i); }).join('');
    html += '<div class="hint" style="margin:4px 4px 12px">Saatler yazıldıkça kaydedilir; “0830” ya da “8.30” yazabilirsiniz. Gece yarısını geçen mesaide çıkışı ertesi günün saatiyle yazın (ör. 21:30–02:20); 00:00–00:00 24 saattir. ' +
      'Hafta içi mola: 3,5 saatin altında yok, 3,5–7,5 saat 30 dk, daha uzunsa 1 saat.</div>';
    return msSayfa('/mesai/gun', 'Günlük Giriş', html);
  }
  function msKartOku(card) {
    var c = msCtx(), p = c.m.personel[+card.dataset.i], s = +card.dataset.s;
    if (!p) return;
    var a = [], yarim = false;
    card.querySelectorAll('.msar').forEach(function (row) {
      var gi = row.querySelector('[data-ms=g]'), ci = row.querySelector('[data-ms=c]');
      var g = msSaatGir(gi.value), cc = msSaatGir(ci.value);
      gi.classList.toggle('bad', !!gi.value.trim() && g == null); ci.classList.toggle('bad', !!ci.value.trim() && cc == null);
      if (g != null && cc != null) a.push([g, cc]); else if (g != null || cc != null) yarim = true;
    });
    var izt = card.querySelector('[data-ms=izt]').value, izsEl = card.querySelector('[data-ms=izs]'), izs = izsEl.value.trim().replace(',', '.');
    izsEl.hidden = !izt;
    var eski = MS.kayit(c, s, p);
    MS.yaz(state, s, p, { a: a, ara: eski && eski.ara, iz: izt ? { t: izt, s: izs !== '' && !isNaN(+izs) && +izs > 0 ? +izs : null } : null, n: card.querySelector('[data-ms=n]').value });
    msKaydet();
    var o = msKartOzet(msCtx(), s, p);
    card.querySelector('.msoz').innerHTML = o.oz + (yarim ? ' · <span class="mseks">giriş ya da çıkış eksik</span>' : '');
    card.querySelector('.msuy').innerHTML = o.uy;
    var sb = $('.msstdall');
    if (sb && MS.kayit(msCtx(), s, p)) { var c2 = msCtx(), kalan = c2.m.personel.filter(function (q) { return !MS.kayit(c2, s, q) && !MS.gorevde(c2, s, q); }).length; if (!kalan) sb.remove(); else sb.textContent = 'Girilmemiş ' + kalan + ' kişiye ' + MS.hhmm(c2.m.std[0]) + '–' + MS.hhmm(c2.m.std[1]) + ' yaz'; }
  }
  function msKartBul(el) { return el && el.closest ? el.closest('.mskart') : null; }

  /* ---- Haftalık ---- */
  function scrMsHafta(arg) {
    var c = msCtx(), m = c.m, ws = arg ? DT.fromIso(arg) : null;
    if (ws == null) ws = ui.msHafta != null ? ui.msHafta : DT.weekStart(today);
    ws = DT.weekStart(ws); ui.msHafta = ws;
    var W = MS.hafta(c, ws), zor = 0, notlar = [];
    for (var d = 0; d < 7; d++) { var t = MS.tatil(c, ws + d); if (t) notlar.push(DT.fmtShort(ws + d) + ' ' + t.ad); zor += c.bas != null && ws + d < c.bas ? 0 : MS.zorunluGun(c, ws + d); }
    var p1 = DT.parts(ws), p2 = DT.parts(ws + 6);
    var html = '<div class="calhead"><button class="icon" data-act="msHaftaGit" data-v="-7" aria-label="Önceki hafta">' + I.left + '</button>' +
      '<div class="m">' + p1.d + (p1.m !== p2.m ? ' ' + DT.AYLAR[p1.m - 1] : '') + ' – ' + p2.d + ' ' + DT.AYLAR[p2.m - 1] + ' ' + p2.y + '<div class="small muted" style="font-weight:500">zorunlu ' + msSa(zor, '0') + ' saat' + (notlar.length ? ' · ' + h(notlar.join(', ')) : '') + '</div></div>' +
      '<button class="icon" data-act="msHaftaGit" data-v="7" aria-label="Sonraki hafta">' + I.right + '</button></div>';
    if (ws !== DT.weekStart(today)) html += '<div style="text-align:center;margin:-2px 0 8px"><button class="btn ghost sm" data-act="goto" data-replace="1" data-h="/mesai/hafta/' + DT.iso(DT.weekStart(today)) + '">Bu haftaya dön</button></div>';
    if (!m.personel.length) return msSayfa('/mesai/hafta', 'Haftalık', html + '<div class="card pad">Mesai Ayarları’ndan personel seçin.</div>');
    var th = '<tr><th>Personel</th>' + MS.GUN3.map(function (g, i) { var s = ws + i, t = MS.tatil(c, s); return '<th class="msc' + (i >= 5 ? ' hs' : '') + (t ? (t.tur === 'tam' ? ' tt' : ' ta') : '') + '">' + g + '<br>' + DT.parts(s).d + '</th>'; }).join('') +
      '<th>Net</th><th>Zor.</th><th>Fazla</th><th class="msdur">Durum</th></tr>';
    var tb = W.map(function (r) {
      return '<tr><td><b>' + h(r.p) + '</b></td>' + r.gunler.map(function (g, i) {
        var cls = ['msc', i >= 5 ? 'hs' : '', g.tatil ? (g.tatil.tur === 'tam' ? 'tt' : 'ta') : '', g.dinlenme != null || g.cakisma ? 'uy' : ''].filter(Boolean).join(' ');
        var v = g.brut ? msSa(g.net) : g.izin ? 'İz' : g.zor && g.s <= today && !g.gorev ? '<span class="mseks">–</span>' : '';
        if (g.gorev) v += '<sup>G</sup>';
        return '<td class="' + cls + '" data-act="goto" data-h="/mesai/gun/' + DT.iso(g.s) + '">' + v + '</td>';
      }).join('') + '<td><b>' + msSa(r.net, '0') + '</b></td><td>' + msSa(r.zor, '0') + '</td><td class="' + (r.fazla ? 'msfzc' : '') + '">' + msSa(r.fazla, '–') + '</td>' +
        '<td class="msdur">' + (MS.durum(c, r) ? h(MS.durum(c, r)) : r.bitti ? '<span class="msok">✓</span>' : '<span class="muted">sürüyor</span>') + '</td></tr>';
    }).join('');
    var tot = W.reduce(function (a, r) { a.net += r.net; a.zor += r.zor; a.fazla += r.fazla; return a; }, { net: 0, zor: 0, fazla: 0 });
    html += '<div class="card pad"><div class="tscroll"><table class="t tsticky mshafta">' + th + tb +
      '<tr class="tot"><td>Toplam</td><td colspan="7"></td><td>' + msSa(tot.net, '0') + '</td><td>' + msSa(tot.zor, '0') + '</td><td>' + msSa(tot.fazla, '–') + '</td><td></td></tr></table></div>' +
      '<div class="note">Hücreye dokununca o günün girişi açılır. Fazla mesai = en çok(0, tatil dışı net − zorunlu) + resmi tatilde çalışılan saat. ' +
      '<span class="lg hs">hafta sonu</span> <span class="lg tt">resmi tatil</span> <span class="lg ta">arife</span> <span class="lg uy">dinlenme / çakışma</span> G: şehir dışı görev, İz: izin</div></div>';
    var aday = MS.standartAdaylar(c, ws, ws + 6);
    if (aday.length) html += '<button class="btn block" data-act="msStdHafta">Girilmemiş ' + aday.length + ' kişi-güne ' + MS.hhmm(m.std[0]) + '–' + MS.hhmm(m.std[1]) + ' yaz</button>';
    return msSayfa('/mesai/hafta', 'Haftalık', html);
  }

  /* ---- Aylık fazla mesai: kullanıcının ay dönemleri (kural + aya özel tarihler) ---- */
  function scrMsAylik() {
    var c = msCtx(), m = c.m, cur = MS.donemAraligi(c, today, 0), y = +ui.msYil || cur.y, A = MS.aylik(c, y), D = A.donemler;
    var AY3 = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
    var y0 = c.bas != null ? Math.min(MS.ayBul(m, c.bas).y, cur.y) : cur.y, yo = '';
    for (var yy = Math.max(cur.y, y); yy >= Math.min(y0, y); yy--) yo += '<option' + (yy === y ? ' selected' : '') + '>' + yy + '</option>';
    var ozelVar = D.some(function (a) { return a.ozel; });
    var html = '<div class="card pad msaykural"><div class="row" style="gap:10px"><div class="grow"><div class="small muted">Ay dönemi</div><b>' + h(MS.kuralYazi(m)) + '</b>' +
      (m.donemGun > 1 ? '<div class="small muted">Ay adı dönemin ' + (m.donemAd === 'bit' ? 'bittiği' : 'başladığı') + ' ay</div>' : '') +
      (ozelVar ? '<div class="small muted">• tarihi elle değiştirilen ay</div>' : '') + '</div>' +
      (personelMi() ? '' : '<button class="btn sm" data-act="msAyTarih" data-y="' + y + '" style="flex:none">' + I.cal + 'Ay tarihleri</button>') + '</div></div>';
    html += '<div class="toolbar"><span class="grow small muted">' + h(msSonYazi(c)) + '</span><select class="inp" style="flex:none;width:100px" data-ui="msYil">' + yo + '</select></div>';
    var aktif = D.map(function (a, i) { return A.some(function (r) { return r.ay[i] != null; }); });
    var tot = D.map(function (a, i) { return aktif[i] ? A.reduce(function (t, r) { return t + (r.ay[i] || 0); }, 0) : null; });
    // sütunlar: saat girilen ilk aydan bu aya kadar (önceki yıllarda yıl sonuna kadar)
    var ilk = aktif.indexOf(true), son = y === cur.y ? cur.m - 1 : y < cur.y ? 11 : -1, idx = [];
    for (var ii = 0; ii < 12; ii++) if (ilk >= 0 && ii >= ilk && ii <= Math.max(son, aktif.lastIndexOf(true))) idx.push(ii);
    if (!idx.length) html += '<div class="card">' + emptyBox(y + ' yılında hesaplanan ay yok', 'Bu yılın aylarında saat girilmemiş ya da takip başlangıcından önce. Ay tarihlerini yine de “Ay tarihleri”nden ayarlayabilirsiniz.') + '</div>';
    else html += '<div class="card pad"><h2>Aylık fazla mesai (saat) · ' + y + '</h2><div class="tscroll"><table class="t tsticky msaylik"><tr><th>Personel</th>' +
      idx.map(function (i) { var a = D[i]; return '<th class="msayth' + (a.k === cur.k ? ' cur' : '') + '" data-act="msAyTarih" data-y="' + y + '">' + AY3[i] + (a.ozel ? ' •' : '') + '<small>' + msAyAralik(a) + '</small></th>'; }).join('') + '<th>Yıl</th></tr>' +
      A.map(function (r, pi) {
        return '<tr><td><b>' + h(r.p) + '</b></td>' + idx.map(function (i) { var v = r.ay[i]; return '<td class="msc' + (v ? ' msfzc' : '') + '"' + (v == null ? '' : ' data-act="goto" data-h="/mesai/kisi/' + pi + '/' + y + '-' + (i + 1) + '"') + '>' + (v == null ? '' : msSa(v, '0')) + '</td>'; }).join('') + '<td><b>' + msSa(r.yil, '0') + '</b></td></tr>';
      }).join('') + '<tr class="tot"><td>Toplam</td>' + idx.map(function (i) { var v = tot[i]; return '<td>' + (v == null ? '' : msSa(v, '0')) + '</td>'; }).join('') + '<td>' + msSa(A.reduce(function (t, r) { return t + r.yil; }, 0), '0') + '</td></tr></table></div>' +
      '<div class="note">Her ay, başlığında yazan tarihler arasında hesaplanır; başlığa dokununca tarihler değiştirilir. Fazla mesai = en çok(0, resmi tatil dışındaki net − o ayın zorunlu saati) + resmi tatilde çalışılan saatin tamamı. ' +
      'Zorunlu: iş günü 8, arife 4 saat; izin günleri düşülür. İçinde bulunulan ay, saat girilen son güne kadar hesaplanır. ' + (c.bas != null ? 'Takip ' + DT.fmt(c.bas) + '’de başlıyor; öncesi hesaba girmez. ' : '') + 'Hücreye dokununca personelin o ayı açılır.</div></div>';
    var uyari = MS.ayKontrol(m, y);
    if (uyari.length) html += '<div class="card pad msayuy"><b>Ay tarihlerinde boşluk / çakışma</b><div class="small" style="margin-top:4px">' + uyari.map(h).join('<br>') + '</div></div>';
    var tt = A.filter(function (r) { return r.tatil; });
    if (tt.length) html += '<div class="card pad"><h2>Resmi tatilde çalışılan saat · ' + y + '</h2>' + tt.map(function (r) { return '<div class="row" style="padding:4px 0"><span class="grow">' + h(r.p) + '</span><b>' + msSa(r.tatil) + ' sa</b></div>'; }).join('') + '<div class="note">Bu saatler yukarıdaki fazla mesaiye dahildir.</div></div>';
    return msSayfa('/mesai/aylik', 'Aylık Fazla Mesai', html);
  }
  // Ay tarihleri: kural (ayın kaçı, ay adı) ve her ayın başlangıç–bitiş tarihi
  function msAyAdOps(g, sec) {
    var o1 = g > 1 ? ': ' + g + ' Kasım – ' + (g - 1) + ' Aralık = Kasım' : '', o2 = g > 1 ? ': ' + g + ' Ekim – ' + (g - 1) + ' Kasım = Kasım' : '';
    return '<option value="bas"' + (sec !== 'bit' ? ' selected' : '') + '>Başladığı ay' + o1 + '</option><option value="bit"' + (sec === 'bit' ? ' selected' : '') + '>Bittiği ay' + o2 + '</option>';
  }
  function msAyTarihSheet(y) {
    var m = MS.hazirla(state), g0 = m.donemGun > 1 ? Math.min(28, m.donemGun) : 1, gunOps = '';
    y = +y || MS.donemAraligi(msCtx(), today, 0).y;
    for (var g = 1; g <= 28; g++) gunOps += '<option value="' + g + '"' + (g === g0 ? ' selected' : '') + '>' + h(MS.kuralYazi({ donemGun: g })) + '</option>';
    var satir = '';
    for (var mo = 1; mo <= 12; mo++) {
      var a = MS.ayDonemi(m, y, mo);
      satir += '<div class="msayt" data-mo="' + mo + '" data-ozel="' + (a.ozel ? 1 : 0) + '"><span class="ayad">' + DT.AYLAR[mo - 1] + '<i>•</i></span>' +
        '<input class="inp" type="date" data-k="bas" value="' + DT.iso(a.from) + '"><input class="inp" type="date" data-k="bit" value="' + DT.iso(a.to) + '">' +
        '<button class="btn sm ghost" data-r="1" title="Kurala döndür" aria-label="Kurala döndür">↺</button></div>';
    }
    openSheet('<h3>Ay tarihleri · ' + y + '</h3><div class="sub">Aylık fazla mesai her ayın bu tarihleri arasında hesaplanır. Kuralı seçin; kuraldan farklı olan ayın tarihlerini ayrıca değiştirin.</div>' +
      '<div class="field"><label>Kural</label><select class="inp" id="msAyGun">' + gunOps + '</select></div>' +
      '<div class="field" id="msAyAdF"' + (g0 > 1 ? '' : ' hidden') + '><label>Ay adı</label><select class="inp" id="msAyAd">' + msAyAdOps(g0, m.donemAd) + '</select></div>' +
      '<div class="msayts"><div class="msayt bas"><span></span><span class="small muted">Başlangıç</span><span class="small muted">Bitiş (dahil)</span><span></span></div>' + satir + '</div>' +
      '<div class="note">• tarihi elle değiştirilen ay; ↺ kurala döndürür. Bitiş günü hesaba dahildir.</div>' +
      '<div class="btns"><button class="btn" data-act="closeSheet">Vazgeç</button><button class="btn pri" id="msAyKaydet">Kaydet</button></div>');
    var sh = $('#sheet');
    var kural = function () { return Object.assign({}, m, { donemGun: +$('#msAyGun').value, donemAd: $('#msAyAd').value, aylar: {} }); };
    var doldur = function (r) { var a = MS.ayDonemi(kural(), y, +r.dataset.mo); r.querySelector('[data-k=bas]').value = DT.iso(a.from); r.querySelector('[data-k=bit]').value = DT.iso(a.to); r.dataset.ozel = '0'; };
    var isaretle = function (r) { var a = MS.ayDonemi(kural(), y, +r.dataset.mo); r.dataset.ozel = r.querySelector('[data-k=bas]').value !== DT.iso(a.from) || r.querySelector('[data-k=bit]').value !== DT.iso(a.to) ? '1' : '0'; };
    $('#msAyGun').onchange = function () {
      var g2 = +$('#msAyGun').value;
      $('#msAyAdF').hidden = g2 <= 1; $('#msAyAd').innerHTML = msAyAdOps(g2, $('#msAyAd').value);
      sh.querySelectorAll('.msayt[data-mo]').forEach(function (r) { if (r.dataset.ozel !== '1') doldur(r); });
    };
    $('#msAyAd').onchange = function () { sh.querySelectorAll('.msayt[data-mo]').forEach(function (r) { if (r.dataset.ozel !== '1') doldur(r); }); };
    sh.querySelectorAll('.msayt[data-mo] input').forEach(function (inp) { inp.onchange = function () { isaretle(inp.closest('.msayt')); }; });
    sh.querySelectorAll('.msayt [data-r]').forEach(function (b) { b.onclick = function () { doldur(b.closest('.msayt')); }; });
    $('#msAyKaydet').onclick = function () {
      var yeni = {}, hata = null;
      sh.querySelectorAll('.msayt[data-mo]').forEach(function (r) {
        isaretle(r);
        if (hata || r.dataset.ozel !== '1') return;
        var mo2 = +r.dataset.mo, b = DT.fromIso(r.querySelector('[data-k=bas]').value), e = DT.fromIso(r.querySelector('[data-k=bit]').value);
        if (b == null || e == null) return;
        if (e < b) { hata = DT.AYLAR[mo2 - 1] + ': bitiş başlangıçtan önce'; return; }
        if (e - b > 62) { hata = DT.AYLAR[mo2 - 1] + ': bir ay en çok 63 gün olabilir'; return; }
        yeni[y + '-' + mo2] = { bas: b, bit: e };
      });
      if (hata) { toast(hata); return; }
      m.donemGun = +$('#msAyGun').value; m.donemAd = $('#msAyAd').value;
      for (var k = 1; k <= 12; k++) delete m.aylar[y + '-' + k];
      Object.assign(m.aylar, yeni);
      save(); closeSheet(); render(true);
      var uy = MS.ayKontrol(m, y);
      toast(uy.length ? 'Kaydedildi · ' + uy[0] : 'Ay tarihleri kaydedildi');
    };
  }

  /* ---- Dönem özeti (Excel'deki Aylık özet: ayın 20'si – ertesi ayın 19'u) ---- */
  // Dönem özeti: kullanıcının ayları (bu ay = bugünü içeren ay dönemi) ya da seçilen tarih aralığı
  function msDonemSec(c) {
    var hz = ui.msDhz || 'donem';
    if (hz === 'ozel') { var d0 = MS.donemAraligi(c, today, 0), a = ui.msDBas != null ? ui.msDBas : d0.from, b = ui.msDBit != null ? ui.msDBit : d0.to; return a <= b ? { from: a, to: b, aralik: true } : { from: b, to: a, aralik: true }; }
    var q = /^(\d{4})-(\d{1,2})$/.exec(hz);
    if (q) return MS.ayDonemi(c.m, +q[1], +q[2]);
    if (hz === 'onceki') return MS.donemAraligi(c, today, -1);
    return msGuncelAy(c);
  }
  function msEtkinYazi(c, R, a) {
    if (!R.etkin) return c.son == null ? 'Henüz saat girilmedi' : 'Bu tarihlerde hesaplanacak gün yok (takip başlangıcından önce ya da saat girilen son günden sonra)';
    var t = 'Hesaplanan: ' + DT.fmt(R.etkin.from) + ' – ' + DT.fmt(R.etkin.to), n = [];
    if (R.etkin.from > a.from) n.push('takip başlangıcı');
    if (R.etkin.to < a.to) n.push('saat girilen son gün');
    return t + (n.length ? ' (' + n.join(' ve ') + ')' : '');
  }
  function scrMsDonem() {
    var c = msCtx(), a = msDonemSec(c), R = MS.donem(c, a.from, a.to), T = MS.toplam(R), G = MS.gorevOzet(c, a.from, a.to);
    var cur = MS.donemAraligi(c, today, 0), ilk = c.bas != null ? MS.ayBul(c.m, c.bas) : cur, ops = [], x = cur;
    for (var n = 0; n < 36; n++) { ops.push(x); if (x.y < ilk.y || (x.y === ilk.y && x.m <= ilk.m)) break; x = MS.ayDonemi(c.m, x.y, x.m - 1); }
    if (!a.aralik && !ops.some(function (o) { return o.k === a.k; })) ops.unshift(a);
    var secili = a.aralik ? 'ozel' : a.y + '-' + a.m;
    var html = '<div class="card pad"><div class="field" style="margin:0 0 10px"><label>Ay</label><select class="inp" data-act-change="msDAy">' +
      ops.map(function (o) { var v = o.y + '-' + o.m; return '<option value="' + v + '"' + (v === secili ? ' selected' : '') + '>' + h(o.ad + ' · ' + msAyAralik(o) + (o.k === cur.k ? ' · bu ay' : '')) + '</option>'; }).join('') +
      '<option value="ozel"' + (secili === 'ozel' ? ' selected' : '') + '>Tarih seç</option></select></div>' +
      '<div class="grid2"><div class="field" style="margin:0"><label>Başlangıç</label><input type="date" class="inp" data-act-change="msDBas" value="' + DT.iso(a.from) + '"></div>' +
      '<div class="field" style="margin:0"><label>Bitiş</label><input type="date" class="inp" data-act-change="msDBit" value="' + DT.iso(a.to) + '"></div></div>' +
      '<div class="small muted" style="margin-top:8px">' + h(msEtkinYazi(c, R, a)) + '</div></div>';
    html += '<div class="kpis">' +
      '<div class="kpi"><div class="n msfzt">' + msSa(T.fazla, '0') + '</div><div class="l">Fazla mesai (saat)</div></div>' +
      '<div class="kpi"><div class="n">' + msSa(T.netTatil, '0') + '</div><div class="l">Resmi tatilde çalışma (saat)</div></div>' +
      '<div class="kpi"><div class="n' + (T.eksik ? ' red' : '') + '">' + msSa(T.eksik, '0') + '</div><div class="l">Eksik (saat)</div></div>' +
      '<div class="kpi"><div class="n">' + num(T.yemek) + '</div><div class="l">Yemek hakkı</div></div>' +
      '<div class="kpi"><div class="n">' + num(T.cmt + T.paz) + '</div><div class="l">Hafta sonu çalışılan gün</div></div>' +
      '<div class="kpi"><div class="n' + (T.dinlenme ? ' red' : '') + '">' + num(T.dinlenme) + '</div><div class="l">12 saat dinlenme ihlali</div></div></div>';
    var tr = function (cells, cls) { return '<tr' + (cls ? ' class="' + cls + '"' : '') + '>' + cells.map(function (x) { return '<td>' + x + '</td>'; }).join('') + '</tr>'; };
    html += '<div class="card pad"><h2>Fazla mesai (saat)</h2><div class="tscroll"><table class="t tsticky"><tr><th>Personel</th><th>Net</th><th>Zorunlu</th><th>Fazla</th><th>Eksik</th><th>Tatil</th></tr>' +
      R.map(function (r, i) { return tr(['<a data-act="goto" data-h="/mesai/kisi/' + i + '"><b>' + h(r.p) + '</b></a>', msSa(r.net, '0'), msSa(r.zor, '0'), r.fazla ? '<b class="msfzt">' + msSa(r.fazla) + '</b>' : '0', r.eksik ? '<span class="mseks">' + msSa(r.eksik) + '</span>' : '–', msSa(r.netTatil, '–')]); }).join('') +
      tr(['Toplam', msSa(T.net, '0'), msSa(T.zor, '0'), msSa(T.fazla, '0'), msSa(T.eksik, '–'), msSa(T.netTatil, '–')], 'tot') + '</table></div></div>';
    html += '<div class="card pad"><h2>Hafta sonu, yemek, izin</h2><div class="tscroll"><table class="t tsticky"><tr><th>Personel</th><th>Cmt</th><th>Paz</th><th>Yemek</th><th>İzin günü</th><th>Görev günü</th><th>Girilmemiş</th></tr>' +
      R.map(function (r) { return tr([h(r.p), r.cmt || '–', r.paz || '–', r.yemek || '–', r.izinGun || '–', r.gorevGun || '–', r.girilmemis ? '<span class="mseks">' + r.girilmemis + '</span>' : '–']); }).join('') +
      tr(['Toplam', T.cmt, T.paz, T.yemek, T.izinGun, T.gorevGun, T.girilmemis], 'tot') + '</table></div>' +
      '<div class="note">Yemek: günlük net (hafta sonu toplam süre) 3,5 saat ve üstü 1, 10 saat ve üstü 2; resmi tatilde ve şehir dışı görevde yemek yok. Girilmemiş: saat, izin ya da görev yazılmamış iş günü (kişi-gün).</div></div>';
    var gt = G.reduce(function (t, r) { t.n += r.n; t.tasima += r.tasima; t.kalmali += r.kalmali; t.gece += r.gece; t.gunubirlik += r.gunubirlik; return t; }, { n: 0, tasima: 0, kalmali: 0, gece: 0, gunubirlik: 0 });
    html += '<div class="card pad"><h2>Görevlendirme</h2>' + (gt.n ? '<div class="tscroll"><table class="t tsticky"><tr><th>Personel</th><th>Görev</th><th>Ürün taşıma</th><th>Kalmalı</th><th>Gece</th><th>Günübirlik</th></tr>' +
      G.map(function (r) { return tr([h(r.p), r.n || '–', r.tasima || '–', r.kalmali || '–', r.gece || '–', r.gunubirlik || '–']); }).join('') +
      tr(['Toplam', gt.n, gt.tasima, gt.kalmali, gt.gece, gt.gunubirlik], 'tot') + '</table></div>' : '<div class="small muted">Bu dönemde görevlendirme yok.</div>') + '</div>';
    if (!personelMi()) html += '<div class="btns" style="margin-bottom:8px"><button class="btn pri" data-act="msRapor">' + I.doc + 'PDF / Excel rapor</button><button class="btn" data-act="msExcel">' + I.down + 'Mesai kayıtları (Excel)</button></div>';
    return msSayfa('/mesai/donem', 'Dönem Özeti', html);
  }

  /* ---- Personelin ayı ---- */
  function scrMsKisi(i, ym) {
    var c = msCtx(), p = c.m.personel[+i];
    if (!p) return msSayfa('/mesai', 'Personel', '<div class="card pad">Personel bulunamadı.</div>', { back: true });
    var mm = /^(\d{4})-(\d{1,2})$/.exec(ym || ''), a = mm ? MS.ayDonemi(c.m, +mm[1], +mm[2]) : MS.donemAraligi(c, today, 0), y = a.y, mo = a.m;
    var E = MS.donem(c, a.from, a.to, { personel: [p], gunler: true })[0];
    var onceki = mo === 1 ? (y - 1) + '-12' : y + '-' + (mo - 1), sonraki = mo === 12 ? (y + 1) + '-1' : y + '-' + (mo + 1);
    var html = '<div class="calhead"><button class="icon" data-act="goto" data-replace="1" data-h="/mesai/kisi/' + i + '/' + onceki + '" aria-label="Önceki ay">' + I.left + '</button><div class="m">' + h(p) + '<div class="small muted" style="font-weight:500">' + h(a.ad + ' · ' + msAyAralik(a)) + '</div></div>' +
      '<button class="icon" data-act="goto" data-replace="1" data-h="/mesai/kisi/' + i + '/' + sonraki + '" aria-label="Sonraki ay">' + I.right + '</button></div>';
    html += '<div class="kpis"><div class="kpi"><div class="n msfzt">' + msSa(E.fazla, '0') + '</div><div class="l">Fazla mesai (saat)</div></div><div class="kpi"><div class="n">' + msSa(E.net, '0') + '</div><div class="l">Net · zorunlu ' + msSa(E.zor, '0') + '</div></div>' +
      '<div class="kpi"><div class="n' + (E.eksik ? ' red' : '') + '">' + msSa(E.eksik, '0') + '</div><div class="l">Eksik (saat)</div></div><div class="kpi"><div class="n">' + num(E.yemek) + '</div><div class="l">Yemek hakkı</div></div>' +
      '<div class="kpi"><div class="n">' + msSa(E.netTatil, '0') + '</div><div class="l">Resmi tatil (saat)</div></div><div class="kpi"><div class="n">' + num(E.cmt + E.paz) + '</div><div class="l">Hafta sonu günü</div></div></div>';
    if (!E.gunler.length) html += '<div class="card">' + emptyBox('Bu ayda hesaplanan gün yok', 'Takip başlangıcından önce, saat girilen son günden sonra ya da ileri tarihli bir ay.') + '</div>';
    else if (E.gunler[E.gunler.length - 1].s < Math.min(a.to, today)) html += '<div class="small muted" style="margin:-2px 4px 8px">' + h(msSonYazi(c)) + '; sonraki günler hesaba girmedi.</div>';
    else html += '<div class="card list">' + E.gunler.slice().reverse().map(function (g) {
      var t = g.tatil, uy = [];
      if (t) uy.push('<span class="pillx ' + (t.tur === 'tam' ? 'p-or' : 'p-asi') + '">' + h(t.ad) + '</span>');
      if (g.izin) uy.push('<span class="pillx p-grey">' + h(msIzinYazi(g.izin)) + '</span>');
      if (g.gorev) uy.push('<span class="pillx p-sk">Görev' + (g.gorev.yer ? ': ' + h(g.gorev.yer) : '') + '</span>');
      if (g.cakisma) uy.push('<span class="pillx p-red">çakışan saat</span>');
      if (g.dinlenme != null) uy.push('<span class="pillx p-red">dinlenme ' + msSa(g.dinlenme) + ' sa</span>');
      var bos = !g.rec && g.zorTam && !g.gorev && g.s !== today;
      return '<a class="item msgs' + (g.hs ? ' hs' : '') + '" data-act="goto" data-h="/mesai/gun/' + DT.iso(g.s) + '"><div class="t1"><span class="name">' + DT.fmtShort(g.s) + ' <span class="muted" style="font-weight:500">' + MS.GUN3[DT.weekday(g.s) - 1] + '</span></span>' +
        '<span>' + (g.brut ? '<b>' + msSa(g.net) + ' sa</b>' : bos ? '<span class="mseks">girilmedi</span>' : '') + '</span></div>' +
        (g.rec && g.rec.a ? '<div class="t2">' + h(MS.aralikYazi(g.rec)) + (g.mola ? ' · mola ' + (g.mola === 60 ? '1 sa' : '30 dk') : '') + (g.yemek ? ' · ' + g.yemek + ' yemek' : '') + '</div>' : '') +
        (g.not ? '<div class="t2 muted">' + h(g.not) + '</div>' : '') + (uy.length ? '<div class="t3">' + uy.join('') + '</div>' : '') + '</a>';
    }).join('') + '</div>';
    return msSayfa('/mesai', p + ' · ' + a.ayAd, html, { back: true });
  }

  /* ---- Görevlendirme ---- */
  function scrMsGorev() {
    var c = msCtx(), fp = ui.msGorevP || '', L = c.m.gorev.slice().sort(function (a, b) { return (b.bas || 0) - (a.bas || 0); });
    if (fp) L = L.filter(function (g) { return eqi(g.p, fp); });
    var pm = personelMi();
    var html = pm ? (c.benYok ? msBenYokKart() : '<div class="small muted" style="margin:0 4px 10px">Şehir dışı görevlendirmeleriniz. Görevlendirmeyi birim yöneticiniz girer.</div>') :
      '<button class="btn msana block" data-act="msGorevYeni" style="margin-bottom:10px">' + I.plus + 'Görevlendirme ekle</button>' +
      '<div class="chips" style="margin-bottom:10px"><button class="chip' + (!fp ? ' on' : '') + '" data-act="msGorevP" data-v="">Tümü</button>' + c.m.personel.map(function (p) { return '<button class="chip' + (eqi(fp, p) ? ' on' : '') + '" data-act="msGorevP" data-v="' + h(p) + '">' + h(p) + '</button>'; }).join('') + '</div>';
    if (!L.length) html += '<div class="card">' + emptyBox('Görevlendirme yok', 'Şehir dışı görevleri buraya yazın; o günlerde yemek hakkı verilmez.') + '</div>';
    else html += '<div class="card list">' + L.map(function (g) {
      var gun = (g.bit != null && g.bit > g.bas ? g.bit : g.bas) - g.bas;
      return '<a class="item"' + (pm ? '' : ' data-act="msGorevAc" data-id="' + h(g.id) + '"') + '><div class="t1"><span class="name">' + h(g.p) + '</span><span class="pillx ' + (gun ? 'p-sk' : 'p-grey') + '">' + (gun ? (gun + 1) + ' gün · ' + gun + ' gece' : 'günübirlik') + '</span></div>' +
        '<div class="t2">' + DT.fmt(g.bas) + (gun ? ' – ' + DT.fmt(g.bit) : '') + (g.tur ? ' · ' + h(g.tur) : '') + (g.yer ? ' · ' + h(g.yer) : '') + '</div>' + (g.not ? '<div class="t2 muted">' + h(g.not) + '</div>' : '') + '</a>';
    }).join('') + '</div>';
    html += '<div class="hint" style="margin:6px 4px">Görevlendirme günlerinde çalışma saatleri normal sayılır ama yemek hakkı verilmez. Saatleri Günlük giriş’ten yazın.</div>';
    return msSayfa('/mesai/gorev', 'Görevlendirme', html);
  }
  function msGorevForm(g) {
    var c = msCtx(), yeni = !g;
    g = g || { p: c.m.personel[0] || '', bas: today, bit: today, tur: MS.GOREV_TURU[0], yer: '', not: '' };
    var turler = MS.GOREV_TURU.slice(); if (g.tur && turler.indexOf(g.tur) < 0) turler.push(g.tur);
    var kisiler = c.m.personel.slice(); if (g.p && !kisiler.some(function (x) { return eqi(x, g.p); })) kisiler.push(g.p);
    openSheet('<h3>' + (yeni ? 'Görevlendirme ekle' : 'Görevlendirme') + '</h3><form id="msgf" onsubmit="return false">' +
      '<div class="field"><label>Personel</label><select class="inp" name="p">' + kisiler.map(function (p) { return '<option' + (eqi(p, g.p) ? ' selected' : '') + '>' + h(p) + '</option>'; }).join('') + '</select></div>' +
      '<div class="grid2"><div class="field"><label>Başlangıç</label><input class="inp" type="date" name="bas" value="' + DT.iso(g.bas) + '"></div><div class="field"><label>Bitiş</label><input class="inp" type="date" name="bit" value="' + DT.iso(g.bit != null ? g.bit : g.bas) + '"></div></div>' +
      '<div class="field"><label>Görev türü</label><select class="inp" name="tur">' + turler.map(function (t) { return '<option' + (t === g.tur ? ' selected' : '') + '>' + h(t) + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label>Gidilen yer</label><input class="inp" name="yer" value="' + h(g.yer || '') + '" placeholder="Şehir, hastane"></div>' +
      '<div class="field"><label>Not</label><input class="inp" name="not" value="' + h(g.not || '') + '"></div></form>' +
      '<div class="btns">' + (yeni ? '<button class="btn" data-act="closeSheet">Vazgeç</button>' : '<button class="btn danger" data-act="msGorevSil" data-id="' + h(g.id) + '">Sil</button>') +
      '<button class="btn pri" data-act="msGorevKaydet" data-id="' + h(g.id || '') + '">Kaydet</button></div>');
  }

  /* ---- Ayarlar ---- */
  function scrMsAyar() {
    var c = msCtx(), m = c.m, L = state.lists.personel.slice();
    m.personel.forEach(function (p) { if (!L.some(function (x) { return eqi(x, p); })) L.push(p); });
    var kayit = 0; Object.keys(m.gun).forEach(function (k) { kayit += Object.keys(m.gun[k]).length; });
    var html = '<div class="card pad"><h2>Takip edilen personel</h2><div class="small muted" style="margin-bottom:4px">Mesaisi tutulacak personeli işaretleyin.</div>' +
      L.map(function (p) { var on = m.personel.some(function (x) { return eqi(x, p); }); return '<label class="opt"><input type="checkbox" data-act-change="msPers" value="' + h(p) + '"' + (on ? ' checked' : '') + '><span>' + h(p) + '</span></label>'; }).join('') +
      '<div class="row" style="margin-top:10px"><input class="inp" id="msYeniP" placeholder="Listede olmayan personel"><button class="btn" data-act="msPEkle" style="flex:none">Ekle</button></div></div>';
    html += '<div class="card pad"><h2>Kurallar</h2>' +
      '<div class="row msayr"><span class="small grow">Takip başlangıcı</span><input class="inp" type="date" style="width:170px;flex:none" data-act-change="msBas" value="' + (m.bas != null ? DT.iso(m.bas) : '') + '"></div>' +
      '<div class="small muted" style="margin:-4px 2px 12px">' + (m.bas == null ? 'Boş: ilk kayıt günü' + (c.bas != null ? ' (' + DT.fmt(c.bas) + ')' : '') + '. ' : '') + 'Bu tarihten önceki günler zorunlu saate ve “girilmemiş” sayısına girmez.</div>' +
      '<div class="row msayr"><span class="small grow">Standart mesai</span><input class="inp center" style="width:84px;flex:none" inputmode="decimal" maxlength="5" data-act-change="msStd0" value="' + MS.hhmm(m.std[0]) + '"><span>–</span><input class="inp center" style="width:84px;flex:none" inputmode="decimal" maxlength="5" data-act-change="msStd1" value="' + MS.hhmm(m.std[1]) + '"></div>' +
      '<div class="row msayr"><div class="grow"><div class="small">Aylık dönem</div><div class="small muted">' + h(MS.kuralYazi(m)) + (m.donemGun > 1 ? ' · ay adı dönemin ' + (m.donemAd === 'bit' ? 'bittiği' : 'başladığı') + ' ay' : '') +
      (Object.keys(m.aylar).length ? ' · ' + Object.keys(m.aylar).length + ' ayın tarihi elle girildi' : '') + '</div></div><button class="btn sm" data-act="msAyTarih" style="flex:none">' + I.cal + 'Ay tarihleri</button></div>' +
      '<div class="row msayr"><span class="small grow">Haftalık üst sınır (saat)</span><input class="inp" type="number" aria-label="Haftalık üst sınır (saat)" min="30" max="80" style="width:80px;flex:none" data-act-change="msUst" value="' + m.ust + '"></div>' +
      '<div class="note" style="line-height:1.5">Net saat: aralıkların toplamı; hafta içi mola 3,5 saatin altında yok, 3,5–7,5 saat 30 dk, daha uzunsa 1 saat; hafta sonu mola düşülmez. Zorunlu: iş günü 8, arife 4 saat; hafta sonu ve resmi tatil 0, izin günleri düşülür. ' +
      'Fazla mesai: en çok(0, tatil dışı net − zorunlu) + resmi tatilde çalışılan saat. Bitmemiş ayda zorunlu saat, saat girilen son güne kadar sayılır. Yemek: 3,5 saat 1, 10 saat 2; resmi tatilde ve şehir dışı görevde yok. 12 saat dinlenme: önceki günün son çıkışı ile günün ilk girişi arası. Resmi tatiller ve arifeler Listeler’den gelir.</div></div>';
    html += '<div class="card pad"><h2>Veri</h2><div class="small muted" style="margin-bottom:10px">' + num(kayit) + ' kişi-gün kaydı · ' + num(m.gorev.length) + ' görevlendirme</div>' +
      '<button class="btn pri block" data-act="msExcelSec" style="margin-bottom:8px">' + I.up + 'Excel’den al (Personel_Mesai_Takip.xlsx)</button>' +
      '<button class="btn block" data-act="msEkranSec" style="margin-bottom:8px">' + I.img + 'Ekran görüntüsünden al</button>' +
      '<div class="btns" style="margin-bottom:8px"><button class="btn" data-act="msWaSec">' + I.wa + 'WhatsApp dosyası</button><button class="btn" data-act="msWaYapistir">' + I.copy + 'Mesajları yapıştır</button></div>' +
      '<button class="btn block" data-act="msExcel" style="margin-bottom:8px">' + I.down + 'Excel’e aktar</button>' +
      (msVar() ? '<button class="btn danger block" data-act="msSil">Mesai kayıtlarını sil</button>' : '') +
      '<div class="hint" style="margin-top:8px">Ekran görüntüsü: WhatsApp’ta mesajların ekran görüntüsünü alın › Paylaş › Donör Takip (birden çok görüntü de olur) ya da buradan seçin; yazı telefonda okunur, internet gerekmez. ' +
      'WhatsApp dosyası: grubu açın › ⋮ › Diğer › Sohbeti dışa aktar › Medya olmadan › Donör Takip. Gönderen personelin adı ve mesajdaki “08:00-17:00” gibi saatler güne yazılır; neyin alınacağı önce gösterilir.</div></div>';
    var hk = Object.keys(m.harita || {}).filter(function (k) { return m.harita[k]; });
    if (hk.length) html += '<div class="card pad"><h2>Eşleştirilen gönderenler</h2><div class="small muted" style="margin-bottom:6px">WhatsApp’ta adı personel adıyla başlamayan kişiler; bir kez seçildi, sonraki alımlarda kendiliğinden kullanılır.</div>' +
      hk.map(function (k) { return '<div class="row" style="gap:8px;padding:4px 0"><span class="grow small">' + h(k) + ' → <b>' + h(m.harita[k]) + '</b></span><button class="btn sm ghost" data-act="msHaritaSil" data-k="' + h(k) + '">Kaldır</button></div>'; }).join('') + '</div>';
    return msSayfa('/mesai/ayar', 'Mesai Ayarları', html);
  }

  /* ---- içe aktarma ---- */
  function msExcelImport(buf, name) {
    busy(true, 'Mesai tablosu okunuyor…');
    setTimeout(function () {
      MS.importWorkbook(buf).then(function (res) {
        busy(false);
        var r = res.rapor;
        if (!r.gun && !r.gorev) { toast('Dosyada mesai saati bulunamadı'); return; }
        MS.hazirla(state);
        var k = MS.karsilastir(state, res.gun);
        confirmSheet('Mesai tablosunu al', name + '\n\n' + r.kisi + ' personel · ' + num(r.gun) + ' kişi-gün · ' + num(r.aralik) + ' giriş–çıkış' + (r.ilk != null ? '\n' + DT.fmt(r.ilk) + ' – ' + DT.fmt(r.son) : '') + (r.gorev ? '\n' + r.gorev + ' görevlendirme' : '') +
          '\n\nUygulamada: ' + k.yeni + ' yeni, ' + k.farkli + ' değişecek, ' + k.ayni + ' aynı.' + (r.uyari.length ? '\n' + r.uyari.length + ' yerde giriş ya da çıkış eksik, o aralıklar alınmadı (ör. ' + r.uyari[0] + ').' : '') +
          '\nDosyada olmayan günlerdeki kayıtlarınız korunur.', 'Al', false, function () {
          var eklenen = MS.uygula(state, res); save();
          toast(num(r.gun) + ' kişi-gün alındı' + (eklenen ? ' · ' + eklenen + ' görevlendirme' : ''));
          if (route()[0] === 'mesai' && !route()[1]) render(true); else go('/mesai');
        });
      }).catch(function (e) { busy(false); console.error(e); toast('Okunamadı: ' + e.message); });
    }, 30);
  }
  function msWaImport(buf, name) {
    MS.waMetin(buf).then(function (t) { busy(false); msWaBaslat(t, name); }).catch(function (e) { busy(false); toast('Okunamadı: ' + e.message); });
  }
  function msWaVarMi(metin) { try { return MS.waMesajlar(metin).some(function (m) { return MS.waAyikla(m).length > 0; }); } catch (e) { return false; } }
  function msWaBaslat(metin, ad) {
    MS.hazirla(state);
    var r = MS.whatsapp(state, metin);
    if (!r.satirlar.length && !Object.keys(r.bilinmeyen).length) { toast(r.mesaj ? 'Mesajlarda “08:00-17:00” gibi saat bulunamadı' : 'WhatsApp mesajı bulunamadı'); return; }
    ui.msWa = { metin: metin, ad: ad || 'Yapıştırılan mesajlar', harita: {}, sec: {} };
    if (route()[0] === 'mesai' && route()[1] === 'wa') render(); else go('/mesai/wa');
  }
  function msWaOn(W, x) { if (x.durum === 'ayni') return false; var k = x.s + '|' + x.p; return W.sec[k] !== undefined ? W.sec[k] : x.durum === 'yeni'; }
  // WhatsApp metni ya da ekran görüntüsü (okunan satırlar) → kişi-gün kayıtları
  function msWaSonuc(W) {
    if (W.kaynak !== 'ekran') return MS.whatsapp(state, W.metin, { harita: W.harita });
    var E = MS.ekran(W.goruntuler, state, { today: today, tarih: W.tarih }), r = MS.whatsapp(state, null, { mesajlar: E.mesajlar, harita: W.harita });
    r.ekran = E;
    return r;
  }
  function scrMsWa() {
    var W = ui.msWa;
    if (!W) return msSayfa('/mesai/ayar', 'WhatsApp’tan Al', '<div class="card">' + emptyBox('Okunacak yazışma yok', 'Mesai Ayarları’ndan WhatsApp dışa aktarma dosyasını, ekran görüntüsünü seçin ya da mesajları yapıştırın.') + '</div>', { back: true });
    var r = msWaSonuc(W), c = msCtx(), ekran = W.kaynak === 'ekran';
    var n = { yeni: 0, farkli: 0, ayni: 0 }; r.satirlar.forEach(function (x) { n[x.durum]++; });
    var sec = r.satirlar.filter(function (x) { return msWaOn(W, x); });
    var html = '<div class="card pad"><h2>' + h(W.ad) + '</h2><div class="small muted">' + (ekran ? num(r.mesaj) + ' mesaj okundu' : num(r.mesaj) + ' mesaj') + ' · ' + num(r.satirlar.length) + ' kişi-gün: ' + n.yeni + ' yeni, ' + n.farkli + ' farklı, ' + n.ayni + ' aynı. ' +
      'Farklı olanlar (uygulamada başka saat yazılı) siz işaretlerseniz değişir.' + (ekran ? ' Okunan saatleri yazmadan önce bir göz atın.' : '') + '</div>' +
      (n.farkli ? '<button class="btn sm" data-act="msWaFarkli" style="margin-top:8px">' + (r.satirlar.some(function (x) { return x.durum === 'farkli' && msWaOn(W, x); }) ? 'Farklıların işaretini kaldır' : 'Farklıları da işaretle') + '</button>' : '') + '</div>';
    if (ekran) {
      // görüntü başına: üstünde gün ayracı görünmeyen mesajların günü
      var tg = {};
      r.satirlar.forEach(function (x) { if (x.tahmin && x.gi != null && tg[x.gi] == null) tg[x.gi] = x.s; });
      var tk = Object.keys(tg);
      if (tk.length) html += '<div class="card pad msekrantarih"><h2>Günü görünmeyen mesajlar</h2><div class="small muted" style="margin-bottom:6px">Bu mesajların üstünde gün ayracı (Bugün, Dün, tarih) görünmüyor; gün tahmin edildi. Yanlışsa düzeltin.</div>' +
        tk.map(function (gi) {
          return '<div class="row msayr"><span class="small grow">' + (W.goruntuler.length > 1 ? (+gi + 1) + '. görüntü' : 'Mesajların günü') + '</span><input type="date" class="inp" style="width:170px;flex:none" data-act-change="msWaTarih" data-gi="' + gi + '" value="' + DT.iso(tg[gi]) + '"></div>';
        }).join('') + '</div>';
    }
    var bil = Object.keys(r.bilinmeyen);
    Object.keys(W.harita).forEach(function (k) { if (W.harita[k] && bil.indexOf(k) < 0) bil.push(k); });   // seçim yapılınca listeden düşmesin
    if (bil.length) html += '<div class="card pad"><h2>Tanınmayan gönderenler</h2><div class="small muted" style="margin-bottom:8px">Saat yazan ama adı takip edilen personelle eşleşmeyen kişiler; doğru personeli seçin. Seçtiğiniz eşleşme sonraki alımlarda da kullanılır.</div>' + bil.map(function (k) {
      return '<div class="row" style="gap:8px;margin-bottom:6px"><span class="grow small">' + h(k) + (r.bilinmeyen[k] ? ' <span class="muted">(' + r.bilinmeyen[k] + ' mesaj)</span>' : '') + '</span><select class="inp" style="width:150px;flex:none" data-act-change="msWaHarita" data-k="' + h(k) + '"><option value="">— alma —</option>' +
        c.m.personel.map(function (p) { return '<option' + (W.harita[k] && eqi(W.harita[k], p) ? ' selected' : '') + '>' + h(p) + '</option>'; }).join('') + '</select></div>';
    }).join('') + '</div>';
    var son = null, gor = r.satirlar.filter(function (x) { return W.ayniGoster || x.durum !== 'ayni'; });
    if (n.ayni) html += '<button class="btn ghost block" data-act="msWaAyni" style="margin:-2px 0 8px">' + (W.ayniGoster ? 'Uygulamadakiyle aynı olan ' + n.ayni + ' kişi-günü gizle' : 'Uygulamadakiyle aynı olan ' + n.ayni + ' kişi-günü de göster') + '</button>';
    if (!gor.length && r.satirlar.length) html += '<div class="card">' + emptyBox('Yeni ya da farklı gün yok', 'Mesajlardaki saatlerin hepsi uygulamada zaten aynı.') + '</div>';
    if (ekran && !r.satirlar.length && !bil.length) html += '<div class="card">' + emptyBox('Saat bulunamadı', 'Ekran görüntüsünde “08:00-17:00” gibi giriş–çıkış saati okunamadı. Aşağıda okunan yazı var.') + '</div>';
    if (gor.length) html += '<div class="card list">' + gor.map(function (x) {
      var k = x.s + '|' + x.p, on = msWaOn(W, x);
      var bas = x.s !== son ? '<div class="msgrp">' + DT.fmt(x.s) + ' · ' + h(gunAd(x.s)) + '</div>' : ''; son = x.s;
      var yeniYazi = MS.aralikYazi(x.rec) || msIzinYazi(x.rec.iz);
      return bas + '<label class="item mswa' + (x.durum === 'ayni' ? ' ayni' : '') + '"><div class="t1"><span class="name"><input type="checkbox" data-act-change="msWaSec" data-k="' + h(k) + '"' + (on ? ' checked' : '') + (x.durum === 'ayni' ? ' disabled' : '') + '>' + h(x.p) + '</span>' +
        '<span class="pillx ' + (x.durum === 'yeni' ? 'p-top' : x.durum === 'farkli' ? 'p-or' : 'p-grey') + '">' + (x.durum === 'yeni' ? 'yeni' : x.durum === 'farkli' ? 'farklı' : 'aynı') + '</span></div>' +
        '<div class="t2"><b>' + h(yeniYazi) + '</b>' + (x.durum === 'farkli' ? ' <span class="muted">· uygulamada: ' + h(MS.aralikYazi(x.mevcut) || msIzinYazi(x.mevcut.iz) || '—') + '</span>' : '') + '</div>' +
        '<div class="t2 muted ellipsis">' + h(x.kim) + ': ' + h(x.kaynak) + '</div>' + (x.uyari.length ? '<div class="t2 msuyari">' + h(x.uyari.join(' · ')) + '</div>' : '') + '</label>';
    }).join('') + '</div>';
    if (ekran) html += '<details class="card pad msokunan"><summary>Okunan yazı</summary><pre>' + h(r.ekran.okunan) + '</pre></details>';
    html += '<div class="mswabar"><button class="btn" data-act="msWaIptal">Vazgeç</button><button class="btn pri grow" data-act="msWaUygula"' + (sec.length ? '' : ' disabled') + '>Seçilen ' + sec.length + ' kişi-günü yaz</button></div>';
    return msSayfa('/mesai/ayar', ekran ? 'Ekran Görüntüsünden Al' : 'WhatsApp’tan Al', html, { back: true });
  }
  function msWaYapistirSheet() {
    openSheet('<h3>WhatsApp mesajlarını yapıştırın</h3><div class="sub">WhatsApp’ta mesajları basılı tutup seçin › ⋮ › Kopyala; sonra buraya yapıştırın. Tarih, saat ve gönderen adı da kopyalanır.</div>' +
      '<textarea class="inp" id="msWaTxt" rows="8" placeholder="[25.11.2026 17:05] Ahmet: 08:00-17:00"></textarea>' +
      '<div class="btns" style="margin-top:10px"><button class="btn" data-act="closeSheet">Vazgeç</button><button class="btn pri" id="msWaOku">Oku</button></div>');
    $('#msWaOku').onclick = function () {
      var t = $('#msWaTxt').value;
      if (!t.trim()) { toast('Mesajları yapıştırın'); return; }
      closeSheet(); msWaBaslat(t, 'Yapıştırılan mesajlar');
    };
  }

  function scrMs(sayfa, a1, a2) {
    MS.hazirla(state);
    switch (sayfa) {
      case 'gun': return scrMsGun(a1);
      case 'hafta': return scrMsHafta(a1);
      case 'aylik': return scrMsAylik();
      case 'donem': return scrMsDonem();
      case 'kisi': return scrMsKisi(a1, a2);
      case 'gorev': return scrMsGorev();
      case 'ayar': return scrMsAyar();
      case 'wa': return scrMsWa();
      default: return scrMsOzet();
    }
  }
  // mesai olayları (ACT'e eklenir)
  var MS_ACT = {
    msExcelSec: function () { pickFile('mesai'); },
    msWaSec: function () { pickFile('mesaiWa'); },
    msEkranSec: function () {
      if (NB && NB.ocrSec) { ui.ocrHedef = { h: 'mesai', t: Date.now() }; try { NB.ocrSec(); } catch (e) { toast('Galeri açılamadı'); } return; }
      toast('Ekran görüntüsü okuma bu sürümde yok; uygulamayı güncelleyin');
    },
    msHaritaSil: function (el) { var m = MS.hazirla(state); delete m.harita[el.dataset.k]; save(); render(true); toast('Eşleştirme kaldırıldı'); },
    msWaYapistir: function () { msWaYapistirSheet(); },
    msGunGit: function (el) { var s = (ui.msGun != null ? ui.msGun : today) + (+el.dataset.v); go('/mesai/gun/' + DT.iso(s), true); },
    msHaftaGit: function (el) { var s = (ui.msHafta != null ? ui.msHafta : DT.weekStart(today)) + (+el.dataset.v); go('/mesai/hafta/' + DT.iso(s), true); },
    msArEkle: function (el) {
      var card = msKartBul(el), box = card && card.querySelector('.msars');
      if (!box) return;
      if (box.querySelectorAll('.msar').length >= MS.MAX_ARALIK) { toast('En çok ' + MS.MAX_ARALIK + ' aralık'); return; }
      box.insertAdjacentHTML('beforeend', msAralikHtml(null));
      var inp = box.lastElementChild.querySelector('input'); if (inp) inp.focus();
    },
    msArSil: function (el) {
      var card = msKartBul(el), row = el.closest('.msar');
      if (!card || !row) return;
      if (card.querySelectorAll('.msar').length > 1) row.remove(); else row.querySelectorAll('input').forEach(function (x) { x.value = ''; x.classList.remove('bad'); });
      msKartOku(card);
    },
    msStd: function (el) {
      var card = msKartBul(el), m = state.mesai;
      if (!card) return;
      card.querySelector('.msars').innerHTML = msAralikHtml([m.std[0], m.std[1]]);
      msKartOku(card);
    },
    msAraSil: function (el) {
      var card = msKartBul(el), c = msCtx(), p = card && c.m.personel[+card.dataset.i], s = card && +card.dataset.s, rec = p && MS.kayit(c, s, p);
      if (!rec) return;
      rec = Object.assign({}, rec); delete rec.ara; MS.yaz(state, s, p, rec); save(); render(true);
    },
    msStdHepsi: function () {
      var c = msCtx(), s = ui.msGun != null ? ui.msGun : today, n = 0;
      c.m.personel.forEach(function (p) { if (!MS.kayit(c, s, p) && !MS.gorevde(c, s, p)) { MS.yaz(state, s, p, { a: [[c.m.std[0], c.m.std[1]]] }); n++; } });
      save(); render(true); toast(n + ' kişiye ' + MS.hhmm(c.m.std[0]) + '–' + MS.hhmm(c.m.std[1]) + ' yazıldı');
    },
    msStdHafta: function () {
      var c = msCtx(), ws = ui.msHafta != null ? ui.msHafta : DT.weekStart(today), aday = MS.standartAdaylar(c, ws, ws + 6);
      if (!aday.length) return;
      confirmSheet('Standart mesai yaz', 'Bu haftada saati, izni ya da görevi olmayan ' + aday.length + ' kişi-güne ' + MS.hhmm(c.m.std[0]) + '–' + MS.hhmm(c.m.std[1]) + ' yazılacak:\n\n' +
        aday.slice(0, 12).map(function (x) { return DT.fmtShort(x.s) + ' ' + MS.GUN3[DT.weekday(x.s) - 1] + ' · ' + x.p; }).join('\n') + (aday.length > 12 ? '\n… ve ' + (aday.length - 12) + ' daha' : ''), 'Yaz', false, function () {
        aday.forEach(function (x) { MS.yaz(state, x.s, x.p, { a: [[c.m.std[0], c.m.std[1]]] }); });
        save(); render(true); toast(aday.length + ' kişi-gün yazıldı');
      });
    },
    msAyTarih: function (el) { if (!personelMi()) msAyTarihSheet(el.dataset.y); },
    msRapor: function () {
      var c = msCtx(), a = msDonemSec(c), hz = ui.msDhz || 'donem';
      ui.rpTur = 'mesai';
      ui.rpHz = hz === 'donem' ? 'msdonem' : hz === 'onceki' ? 'msonceki' : 'ozel';
      ui.rpBas = a.from; ui.rpBit = a.to;
      go('/dash/raporlar');
    },
    msExcel: function () {
      if (personelMi()) return;
      busy(true, 'Excel hazırlanıyor…');
      setTimeout(function () { try { saveFile(MS.exportXlsx(state, today), 'Personel_Mesai_' + stamp() + '.xlsx', XLSX_MIME); } catch (e) { console.error(e); toast('Hata: ' + e.message); } busy(false); }, 30);
    },
    msSil: function () {
      confirmSheet('Mesai kayıtlarını sil', 'Bu telefondaki bütün mesai saatleri ve görevlendirmeler silinecek; personel ve kurallar kalır. Önce “Excel’e aktar” ile kopya almanızı öneririz.', 'Sil', true, function () {
        var m = MS.hazirla(state); m.gun = {}; m.gorev = []; m.bas = null; save(); render(true); toast('Mesai kayıtları silindi');
      });
    },
    msPEkle: function () {
      var inp = $('#msYeniP'), ad = upperTR(S(inp && inp.value).trim());
      if (!ad) { toast('Personelin adını yazın'); return; }
      var m = MS.hazirla(state);
      if (!m.personel.some(function (x) { return eqi(x, ad); })) m.personel.push(ad);
      save(); render(true); toast(ad + ' eklendi');
    },
    msGorevP: function (el) { ui.msGorevP = el.dataset.v; render(true); },
    msGorevYeni: function () { if (!personelMi()) msGorevForm(null); },
    msGorevAc: function (el) {
      if (personelMi()) return; var g = state.mesai.gorev.filter(function (x) { return x.id === el.dataset.id; })[0]; if (g) msGorevForm(g); },
    msGorevKaydet: function (el) {
      var f = $('#msgf'); if (!f) return;
      var bas = DT.fromIso(f.bas.value), bit = DT.fromIso(f.bit.value), p = S(f.p.value).trim();
      if (!p) { toast('Personel seçin'); return; }
      if (bas == null) { toast('Başlangıç tarihini girin'); return; }
      if (bit == null || bit < bas) bit = bas;
      if (bit - bas > 60) { toast('Görev en çok 60 gün olabilir'); return; }
      var m = MS.hazirla(state), id = el.dataset.id, g = id ? m.gorev.filter(function (x) { return x.id === id; })[0] : null;
      if (!g) { g = { id: DT.uid() }; m.gorev.push(g); }
      Object.assign(g, { p: p, bas: bas, bit: bit, tur: f.tur.value, yer: S(f.yer.value).trim(), not: S(f.not.value).trim() });
      save(); closeSheet(); render(true); toast('Görevlendirme kaydedildi');
    },
    msGorevSil: function (el) {
      var id = el.dataset.id;
      closeSheet();
      confirmSheet('Görevlendirmeyi sil', 'Bu görevlendirme silinecek.', 'Sil', true, function () {
        state.mesai.gorev = state.mesai.gorev.filter(function (x) { return x.id !== id; }); save(); render(true); toast('Görevlendirme silindi');
      });
    },
    msWaFarkli: function () {
      var W = ui.msWa; if (!W) return;
      var r = msWaSonuc(W), fk = r.satirlar.filter(function (x) { return x.durum === 'farkli'; });
      var acik = fk.some(function (x) { return msWaOn(W, x); });
      fk.forEach(function (x) { W.sec[x.s + '|' + x.p] = !acik; });
      render(true);
    },
    msWaIptal: function () { ui.msWa = null; go('/mesai/ayar', true); },
    msWaAyni: function () { if (ui.msWa) { ui.msWa.ayniGoster = !ui.msWa.ayniGoster; render(true); } },
    msWaUygula: function () {
      var W = ui.msWa; if (!W) return;
      var r = msWaSonuc(W), sec = r.satirlar.filter(function (x) { return msWaOn(W, x); });
      if (!sec.length) return;
      // tanınmayan gönderen için yapılan seçim kalıcı (ekranda görünmeyen gönderen hariç)
      var mh = MS.hazirla(state).harita;
      Object.keys(W.harita || {}).forEach(function (k) { if (W.harita[k] && !MS.ekranYok(k)) mh[k] = W.harita[k]; });
      sec.forEach(function (x) {
        var eski = x.mevcut || {}, yeniA = x.rec.a && x.rec.a.length;
        MS.yaz(state, x.s, x.p, { a: yeniA ? x.rec.a : eski.a || [], ara: yeniA ? null : eski.ara, iz: x.rec.iz || eski.iz || null, n: x.rec.n || eski.n || '' });
      });
      save(); ui.msWa = null; toast(sec.length + ' kişi-gün yazıldı'); go('/mesai', true);
    }
  };
  // mesai alanlarındaki değişiklikler (change / input)
  var msInputTimer;
  function msAlanDegisti(el, tur) {
    var card = msKartBul(el);
    if (!card) return false;
    var k = el.dataset.ms;
    if (k === 'g' || k === 'c') {
      var v = el.value.trim();
      if (tur === 'change') { var mm = msSaatGir(v); if (mm != null) el.value = MS.hhmm(mm); msKartOku(card); return true; }
      if (!v || msTamMi(v)) {
        msKartOku(card);
        if (v && msSaatGir(v) != null) {
          el.value = MS.hhmm(msSaatGir(v));
          var hepsi = Array.prototype.slice.call(view.querySelectorAll('.mst')), i = hepsi.indexOf(el);
          if (i >= 0 && hepsi[i + 1] && !hepsi[i + 1].value) hepsi[i + 1].focus();
        }
      }
      return true;
    }
    if (tur === 'change') { clearTimeout(msInputTimer); msKartOku(card); return true; }
    clearTimeout(msInputTimer); msInputTimer = setTimeout(function () { msKartOku(card); }, 400);
    return true;
  }
  function msDegisim(el) {
    var a = el.dataset.actChange;
    if (!a || a.indexOf('ms') !== 0) return false;
    var m = MS.hazirla(state);
    switch (a) {
      case 'msGunTarih': { var s = DT.fromIso(el.value); if (s != null) go('/mesai/gun/' + DT.iso(s), true); return true; }
      case 'msDBas': case 'msDBit': {
        var v = DT.fromIso(el.value); if (v == null) return true;
        if (ui.msDhz !== 'ozel') { var a0 = msDonemSec(msCtx()); ui.msDBas = a0.from; ui.msDBit = a0.to; }
        if (a === 'msDBas') ui.msDBas = v; else ui.msDBit = v;
        ui.msDhz = 'ozel'; render(true); return true;
      }
      case 'msPers': {
        m.personel = Array.prototype.slice.call(view.querySelectorAll('[data-act-change=msPers]')).filter(function (x) { return x.checked; }).map(function (x) { return x.value; });
        save(); return true;
      }
      case 'msBas': m.bas = DT.fromIso(el.value); save(); render(true); return true;
      case 'msStd0': case 'msStd1': {
        var t = msSaatGir(el.value);
        if (t == null) { toast('Saat okunamadı'); el.value = MS.hhmm(m.std[a === 'msStd0' ? 0 : 1]); return true; }
        m.std[a === 'msStd0' ? 0 : 1] = t; el.value = MS.hhmm(t); save(); return true;
      }
      case 'msDAy': {
        if (el.value === 'ozel') { var a1 = msDonemSec(msCtx()); ui.msDBas = a1.from; ui.msDBit = a1.to; }
        ui.msDhz = el.value; render(true); return true;
      }
      case 'msUst': { var u = parseInt(el.value, 10); if (u >= 30 && u <= 80) { m.ust = u; save(); } else el.value = m.ust; return true; }
      case 'msWaHarita': if (ui.msWa) { ui.msWa.harita[el.dataset.k] = el.value || null; render(true); } return true;
      case 'msWaSec': if (ui.msWa) { ui.msWa.sec[el.dataset.k] = el.checked; var b = $('[data-act=msWaUygula]'); if (b) { var r = msWaSonuc(ui.msWa), n = r.satirlar.filter(function (x) { return msWaOn(ui.msWa, x); }).length; b.textContent = 'Seçilen ' + n + ' kişi-günü yaz'; b.disabled = !n; } } return true;
      case 'msWaTarih': if (ui.msWa) { var tv = DT.fromIso(el.value); if (tv != null) { ui.msWa.tarih = ui.msWa.tarih || {}; ui.msWa.tarih[el.dataset.gi || 0] = tv; render(true); } } return true;
    }
    return false;
  }

  function msRpCipler() {
    var c = msCtx(), a0 = MS.donemAraligi(c, today, 0), a1 = MS.donemAraligi(c, today, -1);
    return [['msdonem', a0.ayAd + ' (' + msAyAralik(a0) + ')'], ['msonceki', a1.ayAd + ' (' + msAyAralik(a1) + ')']];
  }
  /* ---------------- Raporlar: tarih aralığına göre PDF / Excel ---------------- */
  function rpDonem() {
    if (ui.rpHz === 'ozel') {
      var a = ui.rpBas != null ? ui.rpBas : today, b = ui.rpBit != null ? ui.rpBit : a;
      return a <= b ? { from: a, to: b } : { from: b, to: a };
    }
    if (ui.rpHz === 'msdonem' || ui.rpHz === 'msonceki') return MS.donemAraligi(msCtx(), today, ui.rpHz === 'msdonem' ? 0 : -1);
    return RP.hazir(ui.rpHz, today);
  }
  function rpBilgiOzet(RB) { return RB.imza === false ? 'PDF’te yok' : RB.hazirlayan ? 'Hazırlayan: ' + RB.hazirlayan : 'Hazırlayan / Onaylayan, adlar boş'; }
  function rpAyrinti() { return ui.rpTur !== 'ozet' && !!ui.rpAyr[ui.rpTur]; }
  function rpModel() {
    var r = rpDonem();
    return RP.build({ state: state, D: D, pool: pool, hrows: hrows, yrows: yrows, today: today, es: esData },
      { tur: ui.rpTur, from: r.from, to: r.to, ayrinti: rpAyrinti(), filtre: { durum: ui.rpDurum, hastane: ui.rpHast, yontem: ui.rpYon, olcut: ui.rpOlcut } });
  }
  // önizleme grafikleri (SVG): çizgi ve halka
  var RP_PAL = ['#2F6FB0', '#C2410C', '#008F99', '#7350B8', '#B7791F', '#A3262A', '#15803d', '#1F3A5F', '#8a8f98', '#9D174D'];   // ilk beşi renk körlüğü denetiminden geçti
  function rpKisa(f) { return function (v) { return f === 'tl' || f === 'tl0' ? kisaTL(v) : RP.fmt(v, f === 'pct' ? 'pct' : f === 'dec1' ? 'dec1' : f === 'sa' ? 'sa' : 'int'); }; }
  function rpLineSvg(b, W) {
    var renk = b.series.map(function (s2) { return s2.color; }), ad = b.series.map(function (s2) { return s2.name; });
    var id = grfKaydet(function (W2) { return rpLineSvg(b, W2); }, [b.labels, b.series.map(function (s2) { return s2.values; }), renk, ad, { tip: function (v) { return RP.fmt(v, b.f); } }]);
    W = Math.round(Math.max(260, Math.min(1400, W || 340)));
    var FS = W < 420 ? 11 : 12, FL = W < 420 ? 12 : 13, PH = W < 420 ? 130 : W < 700 ? 170 : 200, UST = 9;
    var n = Math.max(1, b.labels.length), sf = rpKisa(b.f), max = 0;
    b.series.forEach(function (s2) { s2.values.forEach(function (v) { if (v > max) max = v; }); });
    if (b.f === 'pct') max = Math.min(1, Math.max(0.2, max));
    var O = guzelOlcek(max, !b.f || /^(int|intz|tl|tl0|tlz)$/.test(b.f)), tik = [];
    for (var j = 0; j <= O.k; j++) tik.push(j * O.adim);
    var tikYazi = tik.map(function (v) { return String(sf(v)); });
    var pad = Math.ceil(Math.max(12, Math.max.apply(null, tikYazi.map(function (t) { return yaziGen(t, FS); }))) + 9);
    var sag = W - 2, gw = (sag - pad) / n, y0 = UST + PH;
    var gx = function (i) { return pad + gw * (i + 0.5); }, gy = function (v) { return y0 - Math.min(Math.max(v, 0), O.ust) / O.ust * PH; };
    var sey = 1;
    b.labels.forEach(function (l) { var w = yaziGen(S(l), FS); if (w > gw - 4) sey = Math.max(sey, Math.ceil((w + 8) / gw)); });
    var xAlt = y0 + 7 + FS + 3;
    var leg = [], lx = pad, ly = 0;
    if (b.series.length > 1) ad.forEach(function (nm) { var w = 20 + yaziGen(S(nm), FL) + 16; if (lx + w > sag && lx > pad) { lx = pad; ly++; } leg.push([lx, ly]); lx += w; });
    var HT = Math.ceil(leg.length ? xAlt + 10 + (ly + 1) * (FL + 9) : xAlt + 2);
    var svg = '<svg class="chart" data-grf="' + id + '" data-w="' + W + '" viewBox="0 0 ' + W + ' ' + HT + '" role="img" aria-label="' + h(ad.join(', ')) + '">';
    for (var i = 0; i < b.labels.length; i++) svg += '<rect class="hc" data-i="' + i + '" x="' + (pad + i * gw).toFixed(1) + '" y="' + (UST - 5) + '" width="' + gw.toFixed(1) + '" height="' + (xAlt - UST + 5).toFixed(1) + '"/>';
    svg += grfIzgara(tik, tikYazi, pad, sag, function (v) { return gy(v); }, FS) + '<g pointer-events="none">';
    var tek = b.series.length === 1;
    b.series.forEach(function (s2) {
      var pts = []; s2.values.forEach(function (v, i) { if (v != null && isFinite(v)) pts.push([gx(i), gy(v)]); });
      if (!pts.length) return;
      var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
      if (tek && pts.length > 1) svg += '<path d="' + d + ' L' + pts[pts.length - 1][0].toFixed(1) + ' ' + y0 + ' L' + pts[0][0].toFixed(1) + ' ' + y0 + ' Z" fill="' + s2.color + '" fill-opacity=".1"/>';
      svg += '<path d="' + d + '" fill="none" stroke="' + s2.color + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
      var son = pts[pts.length - 1];
      svg += '<circle cx="' + son[0].toFixed(1) + '" cy="' + son[1].toFixed(1) + '" r="4" fill="' + s2.color + '" stroke="#fff" stroke-width="2"/>';
    });
    b.labels.forEach(function (l, i) {
      if ((b.labels.length - 1 - i) % sey) return;
      svg += '<text x="' + gx(i).toFixed(1) + '" y="' + (y0 + 6 + FS) + '" font-size="' + FS + '" text-anchor="middle" fill="#47535F">' + h(l) + '</text>';
    });
    svg += '</g>';
    leg.forEach(function (p, k) {
      var y = xAlt + 10 + p[1] * (FL + 9);
      svg += '<rect x="' + p[0] + '" y="' + (y + 4.75) + '" width="16" height="2.5" rx="1.25" fill="' + (renk[k] || '#8A8F98') + '"/>' +
        '<text x="' + (p[0] + 21) + '" y="' + (y + 10) + '" font-size="' + FL + '" fill="#47535F">' + h(ad[k]) + '</text>';
    });
    return svg + '</svg>';
  }
  function rpDonutHtml(b) {
    var rows = b.rows.filter(function (r) { return r[1] > 0; }), tot = 0;
    rows.forEach(function (r) { tot += r[1]; });
    if (!rows.length) return '<div class="small muted">Veri yok</div>';
    var R = 52, r = 31, cx = 60, cy = 60, a = 0, path = '';
    var pt = function (rad, ang) { return (cx + rad * Math.sin(ang)).toFixed(2) + ' ' + (cy - rad * Math.cos(ang)).toFixed(2); };
    rows.forEach(function (rr, i) {
      var da = rr[1] / tot * Math.PI * 2, a1 = a + (rows.length > 1 ? da : da - 1e-4), big = da > Math.PI ? 1 : 0, col = rr[2] || RP_PAL[i % RP_PAL.length];
      path += '<path d="M' + pt(R, a) + ' A' + R + ' ' + R + ' 0 ' + big + ' 1 ' + pt(R, a1) + ' L' + pt(r, a1) + ' A' + r + ' ' + r + ' 0 ' + big + ' 0 ' + pt(r, a) + ' Z" fill="' + col + '" stroke="#fff" stroke-width="1.2"><title>' + h(rr[0] + ': ' + RP.fmt(rr[1], b.f)) + '</title></path>';
      a += da;
    });
    var mv = b.merkez ? RP.fmt(b.merkez.v, b.merkez.f || b.f) : RP.fmt(tot, b.f);
    return '<div class="rpdonut"><svg viewBox="0 0 120 120" role="img">' + path + '<text x="60" y="' + (b.merkez && b.merkez.l ? 61 : 64) + '" font-size="' + (mv.length > 9 ? 10 : 13) + '" font-weight="700" text-anchor="middle" fill="#1d2733">' + h(mv) + '</text>' +
      (b.merkez && b.merkez.l ? '<text x="60" y="74" font-size="8" text-anchor="middle" fill="#7b8794">' + h(b.merkez.l) + '</text>' : '') + '</svg><div class="lg">' +
      rows.map(function (rr, i) { return '<div><i style="background:' + (rr[2] || RP_PAL[i % RP_PAL.length]) + '"></i><span class="l">' + h(rr[0]) + '</span><b>' + h(RP.fmt(rr[1], b.f)) + '</b><span class="p">' + h(RP.fmt(rr[1] / tot, 'pct')) + '</span></div>'; }).join('') + '</div></div>';
  }
  // önizleme: rapor modelinin bölümleri kartlar hâlinde
  function rpBlockHtml(b) {
    if (!b || b.html === false) return '';
    var F = RP.fmt;
    var cap = b.title ? '<div class="rpcap">' + h(b.title) + '</div>' : '';
    if (b.type === 'row') return b.items.map(rpBlockHtml).join('');
    if (b.type === 'note') return '<div class="note">' + h(b.text) + '</div>';
    if (b.type === 'kpis') return '<div class="kpis rpkpis">' + b.items.map(function (it) {
      var d = it.p != null && it.v != null && window.PDFR ? PDFR.fark(it, F) : null;
      return '<div class="kpi"' + (it.c ? ' style="--kc:' + it.c + '"' : '') + '><div class="n">' + h(F(it.v, it.f)) + '</div><div class="l">' + h(it.l) + '</div>' +
        (d ? '<div class="fk" style="color:' + d.renk + '">' + (d.yon > 0 ? '▲ ' : d.yon < 0 ? '▼ ' : '') + h(d.metin) + '<span> · önceki ' + h(F(it.p, it.f)) + '</span></div>' : '') + '</div>'; }).join('') + '</div>';
    if (b.type === 'bulgular') return '<div class="rpbul"><b>' + h(b.title || 'Öne çıkanlar') + '</b>' + ((b.items || []).length ? '<ul>' + b.items.map(function (it) { return '<li class="k-' + h(it.k || 'bilgi') + '">' + h(it.t) + '</li>'; }).join('') + '</ul>' : '<div class="small muted">Bu dönemde öne çıkan bir bulgu yok.</div>') + '</div>';
    if (b.type === 'line') return cap + rpLineSvg(b);
    if (b.type === 'donut') return cap + rpDonutHtml(b);
    if (b.type === 'oran') return cap + '<div class="rporan">' + b.rows.map(function (r) {
      return '<div><span class="l">' + h(r.l) + '</span><span class="b"><i style="width:' + Math.max(0, Math.min(1, r.v || 0)) * 100 + '%;background:' + (r.c || NAVY) + '"></i></span><b>' + h(r.v == null ? '–' : F(r.v, 'pct')) + '</b><span class="a">' + h(r.alt || '') + '</span></div>'; }).join('') + '</div>';
    if (b.type === 'huni') { var hm = Math.max.apply(null, b.rows.map(function (r) { return r[1] || 0; }).concat([1])); return cap + '<div class="rphuni">' + b.rows.map(function (r, i) {
      return '<div><span class="l">' + h(r[0]) + '</span><span class="b"><i style="width:' + Math.max(8, (r[1] || 0) / hm * 100) + '%;background:' + (r[2] || RP_PAL[i % RP_PAL.length]) + '">' + h(F(r[1], b.f)) + '</i></span><span class="a">' + (i && b.rows[i - 1][1] ? '→ ' + h(F(r[1] / b.rows[i - 1][1], 'pct')) : '') + '</span></div>'; }).join('') + '</div>'; }
    if (b.type === 'bars') return cap +
      barChart(b.labels, b.series.map(function (s2) { return s2.values; }), b.series.map(function (s2) { return s2.color; }), b.series.map(function (s2) { return s2.name; }),
        { fmt: rpKisa(b.f), tip: function (v) { return RP.fmt(v, b.f || 'int'); }, tam: !b.f || /^(int|intz|tl|tl0|tlz)$/.test(b.f), full: true, stack: !!b.stack });
    if (b.type === 'hbars') {
      var rows = b.rows.filter(function (r) { return r[1] > 0; }), mx = Math.max.apply(null, rows.map(function (r) { return r[1]; }).concat([1]));
      return (b.title ? '<div class="rpcap">' + h(b.title) + '</div>' : '') + '<div class="rphb">' + rows.map(function (r) {
        return '<div><span class="l">' + h(r[0]) + '</span><span class="b"><i style="width:' + Math.max(1, r[1] / mx * 100).toFixed(1) + '%;background:' + (r[2] || b.color || NAVY) + '"></i></span><b>' + h(F(r[1], b.f)) + '</b></div>'; }).join('') + '</div>';
    }
    if (b.type === 'table') {
      var lim = b.uzun ? 12 : 60, shown = b.rows.slice(0, lim), num2 = function (c) { return c.f && c.f !== 'txt'; };
      var cell = function (v, c) { return '<td' + (num2(c) ? '' : ' class="l"') + '>' + h(F(v, c.f)) + '</td>'; };
      return (b.title ? '<div class="rpcap">' + h(b.title) + '</div>' : '') + '<div class="tscroll"><table class="t rpt"><tr>' + b.cols.map(function (c) { return '<th' + (num2(c) ? '' : ' class="l"') + '>' + h(c.t) + '</th>'; }).join('') + '</tr>' +
        shown.map(function (r) { var v = r.v || r; return '<tr' + (r.muted ? ' class="mut"' : '') + '>' + b.cols.map(function (c, i) { return cell(v[i], c); }).join('') + '</tr>'; }).join('') +
        (b.tot && b.rows.length <= lim ? '<tr class="tot">' + b.cols.map(function (c, i) { return cell(b.tot[i], c); }).join('') + '</tr>' : '') + '</table></div>' +
        (!b.rows.length ? '<div class="small muted" style="padding:8px 2px">' + h(b.empty || 'Kayıt yok') + '</div>' : '') +
        (b.rows.length > lim ? '<div class="small muted" style="padding:6px 2px">… ve ' + num(b.rows.length - lim) + ' satır daha · PDF ve Excel’de tamamı</div>' : '') +
        (b.note ? '<div class="note">' + h(b.note) + '</div>' : '');
    }
    return '';
  }
  function rpPreview(m) {
    var out = '', open = false;
    m.blocks.forEach(function (b) {
      if (!b || b.html === false) return;
      if (b.type === 'h') {
        if (open) out += '</div>';
        out += '<div class="card pad' + (b.yonetici ? ' rpyon' : '') + '"><h2>' + (b.no != null ? '<span class="rpno">' + b.no + '</span>' : '') + h(b.text) + (b.sub ? ' <span class="small muted" style="font-weight:500">· ' + h(b.sub) + '</span>' : '') + '</h2>';
        open = true; return;
      }
      if (b.type === 'note' && !open) { out += '<div class="note" style="margin:4px 6px 10px">' + h(b.text) + '</div>'; return; }
      out += rpBlockHtml(b);
    });
    if (open) out += '</div>';
    return out;
  }
  function scrRaporlar() {
    var r = rpDonem(), m = null, err = null;
    try { m = rpModel(); } catch (e) { console.error(e); err = e; }
    var opt = function (v, ad, sel) { return '<option value="' + h(v) + '"' + (String(v) === String(sel) ? ' selected' : '') + '>' + h(ad) + '</option>'; };
    var html = '<div class="page flush">' + groupSeg('dashboard', '/dash/raporlar') +
      '<div class="sec-title">Rapor</div><div class="card rpturler">' + RP.TURLER.filter(function (t) { return (t[0] !== 'mesai' || erisim('/mesai')) && koorRaporAcik(t[0]); }).map(function (t) {
        return '<button class="rptur' + (ui.rpTur === t[0] ? ' on' : '') + '" data-act="rpTur" data-v="' + t[0] + '"><span class="dot"></span><span class="grow"><b>' + h(t[1]) + '</b><span>' + h(t[2]) + '</span></span></button>';
      }).join('') + '</div>' +
      '<div class="sec-title">Tarih aralığı</div><div class="card pad"><div class="chips">' + (ui.rpTur === 'mesai' ? msRpCipler().concat(RP.HAZIR.filter(function (z) { return ['buay', 'gecenay', 'son3'].indexOf(z[0]) < 0; })) : RP.HAZIR).map(function (z) {
        return '<button class="chip' + (ui.rpHz === z[0] ? ' on' : '') + '" data-act="rpHz" data-v="' + z[0] + '">' + h(z[1]) + '</button>';
      }).join('') + '</div>' +
      (ui.rpHz === 'tumu' ? '<div class="small muted" style="margin-top:10px">Uygulamadaki bütün kayıtlar raporlanır.</div>' :
        '<div class="grid2" style="margin-top:10px"><div class="field" style="margin:0"><label>Başlangıç</label><input class="inp" type="date" data-ui="rpBas" data-type="date" value="' + DT.iso(r.from) + '"></div>' +
        '<div class="field" style="margin:0"><label>Bitiş</label><input class="inp" type="date" data-ui="rpBit" data-type="date" value="' + DT.iso(r.to) + '"></div></div>') +
      '<div class="rpdonem"><b>' + h(RP.donemAd(r.from, r.to)) + '</b>' + (r.from != null ? ' · ' + (r.to - r.from + 1) + ' gün' : '') + '</div></div>';
    if (ui.rpTur === 'donor') {
      html += '<div class="sec-title">Süzgeç</div><div class="card pad"><div class="grid2">' +
        '<div class="field"><label>Durum</label><select class="inp" data-ui="rpDurum">' + RP.DONOR_DURUM.map(function (z) { return opt(z[0], z[1], ui.rpDurum); }).join('') + '</select></div>' +
        '<div class="field"><label>Tarih ölçütü</label><select class="inp" data-ui="rpOlcut">' + RP.OLCUT.map(function (z) { return opt(z[0], z[1], ui.rpOlcut); }).join('') + '</select></div>' +
        '<div class="field" style="margin:0"><label>Hastane</label><select class="inp" data-ui="rpHast">' + opt('', 'Tümü', ui.rpHast) + state.lists.hastane.map(function (e) { return opt(e.ad, e.ad, ui.rpHast); }).join('') + '</select></div>' +
        '<div class="field" style="margin:0"><label>Yöntem</label><select class="inp" data-ui="rpYon">' + opt('', 'Tümü', ui.rpYon) + (state.lists.yontem || []).map(function (y) { return opt(y, y, ui.rpYon); }).join('') + '</select></div></div></div>';
    }
    if (m && m.ayrinti) {
      html += '<label class="opt rpayr"><input type="checkbox" data-act-change="rpAyr"' + (rpAyrinti() ? ' checked' : '') + '><span>' + h(m.ayrinti.ad) + ' PDF’te de olsun<div class="s">' +
        num(m.ayrinti.n) + ' satır' + (m.ayrinti.n > 300 ? ' · uzun bir liste, PDF çok sayfa olur' : '') + '. Excel’de her zaman vardır.</div></span></label>';
    }
    var RB = state.settings.rapor || {}, rbi = function (k, ph) { return '<input class="inp" data-act-change="rpBilgi" data-k="' + k + '" value="' + h(RB[k] || '') + '" placeholder="' + h(ph) + '">'; };
    html += '<details class="card pad rpbilgi"' + (ui.rpBilgiAcik ? ' open' : '') + '><summary data-act="rpBilgiAc"><b>İmza alanı</b><span class="small muted rpbozet"> · ' + h(rpBilgiOzet(RB)) + '</span></summary>' +
      '<label class="opt" style="margin:10px 0 6px"><input type="checkbox" data-act-change="rpImza"' + (RB.imza === false ? '' : ' checked') + '><span>PDF’in sonunda imza alanı olsun<div class="s">Hazırlayan ve Onaylayan: ad soyad, unvan, tarih, imza. Ad yazılmazsa boş çizgi olur.</div></span></label>' +
      '<div class="grid2"><div class="field"><label>Hazırlayan</label>' + rbi('hazirlayan', 'Ad soyad') + '</div><div class="field"><label>Unvan</label>' + rbi('hUnvan', 'Unvan') + '</div>' +
      '<div class="field" style="margin:0"><label>Onaylayan</label>' + rbi('onaylayan', 'Ad soyad') + '</div><div class="field" style="margin:0"><label>Unvan</label>' + rbi('oUnvan', 'Unvan') + '</div></div></details>';
    html += '<div class="btns rpgo"><button class="btn pri" data-act="rpUret" data-v="pdf"' + (m ? '' : ' disabled') + '>' + I.doc + 'PDF oluştur</button>' +
      '<button class="btn xls" data-act="rpUret" data-v="xlsx"' + (m ? '' : ' disabled') + '>' + I.down + 'Excel oluştur</button></div>';
    if (err) html += '<div class="card pad"><b>Rapor hazırlanamadı.</b><div class="small muted">' + h(err.message) + '</div></div>';
    if (m) {
      html += '<div class="sec-title">Önizleme · ' + h(m.title) + ' · ' + h(m.period) + '</div>' +
        (m.info.length > 1 ? '<div class="note" style="margin:-2px 6px 8px">' + m.info.slice(1).map(h).join('<br>') + '</div>' : '') + rpPreview(m);
    }
    return { title: 'Raporlar', html: html + '</div>' };
  }
  var rpSonuc = null;
  function rpUret(bicim, mf) {
    busy(true, (bicim === 'pdf' ? 'PDF' : 'Excel') + ' hazırlanıyor…');
    setTimeout(function () {
      var m;
      try { m = (mf || rpModel)(); } catch (e) { busy(false); toast('Rapor hazırlanamadı: ' + e.message); return; }
      (bicim === 'pdf' ? RP.toPdf(m) : RP.toXlsxZ(m)).then(function (bytes) {
        busy(false);
        rpSonuc = { m: m, bytes: bytes, bicim: bicim, name: m.dosya + (bicim === 'pdf' ? '.pdf' : '.xlsx'), mime: bicim === 'pdf' ? 'application/pdf' : XLSX_MIME };
        rpSheet();
      }).catch(function (e) { busy(false); console.error(e); toast('Rapor hazırlanamadı: ' + (e && e.message)); });
    }, 40);
  }
  function rpSheet() {
    var r = rpSonuc, kb = r.bytes.length < 1048576 ? Math.max(1, Math.round(r.bytes.length / 1024)) + ' KB' : (r.bytes.length / 1048576).toFixed(1).replace('.', ',') + ' MB';
    var sayfa = r.bicim === 'pdf' && r.m.sayfa ? ' · ' + r.m.sayfa + ' sayfa' : '';
    openSheet('<h3>' + h(r.m.title) + ' hazır</h3><div class="sub">' + h(r.m.period) + ' · ' + (r.bicim === 'pdf' ? 'PDF' : 'Excel') + sayfa + ' · ' + kb + '</div>' +
      '<div class="small muted" style="margin:-4px 0 14px">' + h(r.m.ozet) + '</div>' +
      '<div class="btns" style="margin-bottom:8px"><button class="btn pri" data-act="rpSend" data-v="open">' + I.open + 'Aç</button><button class="btn" data-act="rpSend" data-v="save">' + I.down + 'Telefona kaydet</button></div>' +
      '<div class="btns" style="margin-bottom:8px"><button class="btn outlook" data-act="rpSend" data-v="email">' + I.mail + 'Outlook ile gönder</button><button class="btn wa" data-act="rpSend" data-v="whatsapp">' + I.wa + 'WhatsApp’ta gönder</button></div>' +
      '<button class="btn block" data-act="rpSend" data-v="share">' + I.share + 'Başka uygulamayla paylaş</button>');
  }

  /* ================= KALİTE VE DOĞRULAMA: veri denetimi · değişiklik kaydı · hesap doğrulama =================
   * Veri denetimi (VD.denetle) kayıtları değiştirmez, yalnız gösterir. Değişiklik kaydı her kaydetmede (save) eklenen, silinen ve
   * değişen kayıtları alan alan tutar (IndexedDB, 'dk:<cihaz>:<sıra>'); satırlar SHA-256 ile zincirlenir. Öz-test (VD.ozTest)
   * uydurma verilerle hesapları bu cihazda sınar. */
  var dnOnbellek = null;
  function dnBaglam() { return { state: state, D: D, pool: pool, hrows: hrows, yrows: yrows, today: today, es: esYuklu() ? esData : null }; }
  function dnSonuc() { if (!dnOnbellek) dnOnbellek = VD.denetle(dnBaglam()); return dnOnbellek; }
  function dnModel() { return RP.build(dnBaglam(), { tur: 'denetim', from: null, to: null, ayrinti: true, filtre: {} }); }
  function scrDenetim() {
    var R = null, err = null;
    try { R = dnSonuc(); } catch (e) { console.error(e); err = e; }
    var html = '<div class="page flush">' + groupSeg('arsiv', '/arsiv/denetim');
    if (!R) return { title: 'Veri Denetimi', html: html + '<div class="card pad"><b>Denetim yapılamadı.</b><div class="small muted">' + h(err ? err.message : '') + '</div></div></div>' };
    var SEV = {}, sec = ui.dnSev || 'hepsi', K = R.kurallar, KN = R.kontrol;
    VD.SEVIYE.forEach(function (z) { SEV[z[0]] = z; });
    var tile = function (k, n, l, s2, cls) { return '<button class="tile' + (cls ? ' ' + cls : '') + (sec === k ? ' on' : '') + '" data-act="dnSev" data-v="' + k + '"><div class="n">' + n + '</div><div class="l">' + l + '</div><div class="s">' + s2 + '</div></button>'; };
    html += '<div class="tiles">' + tile('hata', R.say.hata, 'Hata', 'Büyük olasılıkla yanlış: düzeltin', R.say.hata ? 'warn' : 'ok') +
      tile('uyari', R.say.uyari, 'Uyarı', 'Eksik ya da şüpheli: bakın', R.say.uyari ? 'warn' : 'ok') + tile('bilgi', R.say.bilgi, 'Bilgi', 'Olağan olabilir: gözden geçirin') +
      tile('hepsi', R.temizOran == null ? '–' : RP.fmt(R.temizOran, 'pct'), 'Temiz donör kaydı', num(R.temiz) + ' / ' + num(R.donor) + ' hatasız ve uyarısız', 'ok') + '</div>' +
      '<div class="note" style="margin:0 6px 10px">Denetlenen: ' + num(KN.donor) + ' donör · ' + num(KN.harcama) + ' harcama · ' + num(KN.yemek) + ' yemek kartı · ' + num(KN.mesai) + ' mesai günü · ' +
      (esYuklu() ? num(KN.eslesme) + ' eşleşme kaydı' : 'eşleşme tablosu yüklü değil') + ' · ' + K.length + ' kural. Kurallar kayıtları değiştirmez; bir kayda dokununca düzeltileceği sayfa açılır.</div>' +
      '<div class="btns rpgo"><button class="btn pri" data-act="dnRapor" data-v="pdf">' + I.doc + 'PDF oluştur</button><button class="btn xls" data-act="dnRapor" data-v="xlsx">' + I.down + 'Excel oluştur</button></div>';
    if (sec !== 'hepsi') html += '<div class="note" style="margin:0 6px 8px">Yalnız <b>' + h(SEV[sec][1].toLocaleLowerCase('tr')) + '</b> düzeyi gösteriliyor · <a href="#" data-act="dnSev" data-v="hepsi">tümünü göster</a></div>';
    var bos = true;
    VD.ALAN.forEach(function (a) {
      var SIRA = { hata: 0, uyari: 1, bilgi: 2 };
      var L = K.filter(function (k) { return k.alan === a[0] && k.kayitlar.length && (sec === 'hepsi' || k.sev === sec); })
        .sort(function (x, y) { return SIRA[x.sev] - SIRA[y.sev] || y.kayitlar.length - x.kayitlar.length; });
      if (!L.length) return;
      bos = false;
      html += '<div class="sec-title">' + h(a[1]) + '</div><div class="card">' + L.map(function (k) {
        var z = SEV[k.sev], lim = 100;
        return '<details class="dnk"' + (k.sev === 'hata' ? ' open' : '') + '><summary><span class="dnsev" style="background:' + z[2] + '">' + h(z[1]) + '</span><span class="dnad">' + h(k.ad) + '</span><span class="dnn">' + num(k.kayitlar.length) + '</span></summary>' +
          '<div class="dnneden">' + h(k.neden) + (k.excel ? ' <span class="muted">· Excel KONTROL sütunu</span>' : '') + '</div>' +
          k.kayitlar.slice(0, lim).map(function (r) { return '<button class="dnr"' + (r.git ? ' data-act="goto" data-h="' + h(r.git) + '"' : '') + '><b>' + h(r.etiket) + '</b>' + (r.detay ? '<span>' + h(r.detay) + '</span>' : '') + '</button>'; }).join('') +
          (k.kayitlar.length > lim ? '<div class="small muted" style="padding:8px 12px">+' + num(k.kayitlar.length - lim) + ' kayıt daha · tamamı PDF ve Excel’de</div>' : '') + '</details>';
      }).join('') + '</div>';
    });
    if (bos) html += '<div class="card">' + emptyBox(sec === 'hepsi' ? 'Bulgu yok' : 'Bu düzeyde bulgu yok', 'Bütün kurallardan temiz geçti.') + '</div>';
    var tem = K.filter(function (k) { return !k.kayitlar.length; });
    if (tem.length && sec === 'hepsi') html += '<div class="sec-title">Bulgu çıkmayan kurallar (' + tem.length + ')</div><div class="card pad small dntemiz">' + tem.map(function (k) { return '<div>✓ ' + h(k.ad) + '</div>'; }).join('') + '</div>';
    html += '<div class="note" style="margin:12px 6px 6px">Düzeltme dosyası (ör. aynı ad soyad kararları ve birkaç alanın düzeltmesi): yüklenince önce ne değişeceği gösterilir; onaylarsanız uygulanır ve Değişiklik Kaydı’na yazılır.</div>' +
      '<button class="btn block" data-act="dzYukle" style="margin:0 0 12px">' + I.up + 'Düzeltme dosyası yükle</button>';
    return { title: 'Veri Denetimi', html: html + '</div>' };
  }

  // ---- donör geçmişi (d.gecmis) ----
  // Her kayıtta: önceki kaydedilmiş hâlin izlenen alanları (gcOnce) ile şimdiki karşılaştırılır, farklar kaydın geçmişine yazılır
  // (DT.gecmisFark). Uygulama açılınca, yedek ya da Excel yüklenince başlangıç anlığı yeniden alınır.
  var gcOnce = null, GC_AKTARIM = 'donorTakip.gecmisAktarim';
  function gcAnlik() { var m = {}; (state.donors || []).forEach(function (d) { m[d.id] = DT.gecmisAnlik(d); }); return m; }
  function gcBaslat() { try { gcOnce = gcAnlik(); } catch (e) { console.error(e); gcOnce = null; } }
  function gcKaydet(o) {
    if (!gcOnce) return;
    try {
      o = o || dkSecenek();
      var yeni = gcAnlik(), m = { z: o.t, k: o.k, c: o.c, kay: o.kay };
      state.donors.forEach(function (d) {
        var a = gcOnce[d.id], b = yeni[d.id];
        if (a && JSON.stringify(a) === JSON.stringify(b)) return;
        DT.gecmisEkle(d, DT.gecmisFark(a || null, b, today, null), m);
      });
      gcOnce = yeni;
    } catch (e) { console.error(e); }
  }
  // Excel’den yeniden yüklemede: telefondaki geçmiş eşleşen yeni kayda taşınır, Excel’in getirdiği farklar da yazılır;
  // Excel’de yeni olan kayda “Excel’den alındı”. Gelen veride geçmiş varsa (yedek) olduğu gibi kalır.
  function gcRelink(eski, yeni, kay) {
    if (!eski || !eski.length || !yeni || !yeni.length) return;
    if (yeni.some(function (d) { return Array.isArray(d.gecmis) && d.gecmis.length; })) return;
    var byId = {}, kul = {}, o = dkSecenek(), m = { z: o.t, k: o.k, c: o.c, kay: kay };
    yeni.forEach(function (d) { byId[d.id] = d; });
    eski.forEach(function (od) {
      var nd = byId[od.id] && !kul[od.id] ? byId[od.id] : null;
      if (!nd) {
        var c = yeni.filter(function (d) { return !kul[d.id] && eqi(d.ad, od.ad) && eqi(d.hk, od.hk) && eqi(d.dno, od.dno); });
        if (c.length > 1) { var b = c.filter(function (d) { return d.sk === od.sk && d.top === od.top; }); if (b.length) c = b; }
        nd = c[0] || null;
      }
      if (!nd) return;
      kul[nd.id] = 1;
      if (Array.isArray(od.gecmis) && od.gecmis.length) nd.gecmis = od.gecmis.slice();
      DT.gecmisEkle(nd, DT.gecmisFark(DT.gecmisAnlik(od), DT.gecmisAnlik(nd), today, null), m);
    });
    yeni.forEach(function (d) { if (!kul[d.id]) DT.gecmisEkle(d, [{ tur: 'kayit', g: today }], m); });
  }
  // Değişiklik kaydında (1.0.59’dan beri) olan donör değişiklikleri bir kez kayıtların geçmişine aktarılır (aynı satır iki kez girmez)
  function gecmisAktar() {
    var surum = '1';
    try { if (localStorage.getItem(GC_AKTARIM) === surum) return; } catch (e) { return; }
    if (!window.VD || !state.donors.length) return;
    dkOku().then(function (rows) {
      var byIdD = {}, n = 0;
      state.donors.forEach(function (d) { byIdD[d.id] = d; });
      var gunOf = function (z) { var t = new Date(z); return DT.serial(t.getFullYear(), t.getMonth() + 1, t.getDate()); };
      var bos = DT.gecmisAnlik({});
      rows.filter(function (e) { return e && e.tur === 'donor' && byIdD[e.id] && (e.is === 'ekle' || e.is === 'degis'); })
        .sort(function (a, b) { return a.t - b.t; })
        .forEach(function (e) {
          var d = byIdD[e.id], a = Object.assign({}, bos), b = Object.assign({}, bos), izli = {}, F = e.f || [];
          Object.keys(bos).forEach(function (k) { izli[k] = 1; });
          F.forEach(function (z) {
            if (!izli[z[0]]) return;
            var p = {}, q = {}; p[z[0]] = z[1]; q[z[0]] = z[2];
            a[z[0]] = DT.gecmisAnlik(p)[z[0]]; b[z[0]] = DT.gecmisAnlik(q)[z[0]];
          });
          var E = DT.gecmisFark(e.is === 'ekle' ? null : a, b, gunOf(e.t), null);
          var var0 = {};
          (d.gecmis || []).forEach(function (q) { var0[DT.gecmisAnahtar(q)] = 1; });
          E = E.filter(function (q) { return !var0[DT.gecmisAnahtar(Object.assign({ z: e.t }, q))]; });
          if (!E.length) return;
          DT.gecmisEkle(d, E, { z: e.t, k: e.k, c: e.c, kay: (e.kay || 'Uygulama') + ' · değişiklik kaydından' });
          n += E.length;
        });
      state.donors.forEach(function (d) { if (Array.isArray(d.gecmis)) d.gecmis.sort(function (p, q) { return (p.z || 0) - (q.z || 0); }); });
      try { localStorage.setItem(GC_AKTARIM, surum); } catch (e) { /* yok */ }
      if (n) { save(); var p = route(); if (p[0] === 'kart' || p[0] === 'donor') render(true); }
    }, function () { /* değişiklik kaydı okunamadı: sonra yeniden denenir */ });
  }

  // ---- değişiklik kaydı ----
  var DK_CIHAZ = 'donorTakip.cihaz', DK_KULLANICI = 'donorTakip.kullanici';
  var dkOnce = null, dkKaynak = '', dkCache = null, dkKuyruk = Promise.resolve(), sonBaslik = '';
  function dkCihaz() {
    try { var c = localStorage.getItem(DK_CIHAZ); if (!c) { c = (window.DTMasaustu ? 'PC-' : 'TEL-') + Math.random().toString(36).slice(2, 7).toUpperCase(); localStorage.setItem(DK_CIHAZ, c); } return c; }
    catch (e) { return 'CIHAZ'; }
  }
  function dkKullanici() { var v = ''; try { v = localStorage.getItem(DK_KULLANICI) || ''; } catch (e) { v = ''; } return v || (personelMi() ? benGecerli() : ''); }
  function dkAnahtar(c, n) { return PON + 'dk:' + c + ':' + ('0000000000' + n).slice(-10); }
  function dkBaslat() { try { dkOnce = window.VD ? VD.anlik(state, null) : null; } catch (e) { console.error(e); dkOnce = null; } }
  function dkDonorEt(id) {
    var x = byId[id], d = x ? x.d : (state.donors || []).filter(function (q) { return q.id === id; })[0];
    return d ? [S(d.hk), S(d.ad)].filter(Boolean).join(' · ') || '(adsız kayıt)' : '(silinmiş kayıt)';
  }
  var DK_LISTE = { personel: 'Personel', hastane: 'Hastaneler', yontem: 'Yöntem', ulasim: 'Ulaşım türü', konaklama: 'Konaklama', asiCift: 'Sabah-akşam aşı hastaneleri',
    tatiller: 'Resmi tatiller', tasAnahtar: 'Nakil merkezi anahtar kelimeleri', basAnahtar: 'Başlık anahtar kelimeleri', bolgePersonel: 'Diğer bölge personeli', prog: 'Programdaki yazılışlar' };
  function dkEtiket(tur, id, A, B) {
    var o = B || A || {}, p = String(id).split('|');
    if (tur === 'donor') return [S(o.hk), S(o.ad)].filter(Boolean).join(' · ') || '(adsız kayıt)';
    if (tur === 'izlem') return dkDonorEt(id);
    if (tur === 'atama' || tur === 'gunici') { var k = DT.taskKind(+p[1]); return dkDonorEt(p[0]) + (k ? ' · ' + (kindName(k) || k) : '') + (p[2] ? ' · ' + DT.fmt(+p[2]) : ''); }
    if (tur === 'harcama') return [o.tarih != null ? DT.fmt(o.tarih) : '', S(o.detay), RP.fmt(+o.tutar || 0, 'tl'), o.donorId ? dkDonorEt(o.donorId) : S(o.ad)].filter(Boolean).join(' · ');
    if (tur === 'ekkons') return [S(o.hastaKodu), o.tarih != null ? DT.fmt(o.tarih) : '', S(o.bolum)].filter(Boolean).join(' · ') || 'ek konsültasyon';
    if (tur === 'mesai') return p[1] + ' · ' + DT.fmt(+p[0]);
    if (tur === 'liste') return DK_LISTE[id] || id;
    if (tur === 'eslesme') return [S(o.unit), S(o.ad)].filter(Boolean).join(' · ') || 'eşleşme kaydı';
    return S(id);
  }
  function dkSecenek() { return { t: Date.now(), k: dkKullanici(), c: dkCihaz(), kay: dkKaynak || sonBaslik || 'Uygulama', etiket: dkEtiket }; }
  function dkKaydet(o) {
    if (!window.VD || !dkOnce) return;
    try {
      var yeni = VD.anlik(state, null);
      if (dkOnce.eslesme) yeni.eslesme = dkOnce.eslesme;   // eşleşme ayrı izlenir (esDegisti)
      var satir = VD.farklar(dkOnce, yeni, o || dkSecenek());
      dkOnce = yeni; dkKaynak = '';
      if (satir.length) dkYaz(satir);
    } catch (e) { console.error(e); }
  }
  function dkEsKaydet() {
    if (!window.VD || !dkOnce || !esData) return;
    try {
      var y = VD.anlikEs(esData);
      if (dkOnce.eslesme) { var satir = VD.farklar({ eslesme: dkOnce.eslesme }, { eslesme: y }, dkSecenek()); if (satir.length) dkYaz(satir); }
      dkOnce.eslesme = y;
    } catch (e) { console.error(e); }
  }
  function dkOlay(metin, ayrinti) {
    if (!window.VD) return;
    var o = dkSecenek();
    dkYaz([{ t: o.t, k: o.k, c: o.c, kay: metin, tur: 'olay', id: '', et: metin, is: 'olay', f: ayrinti ? [['', null, ayrinti]] : [] }]);
  }
  // satırlar tek işlemde yazılır: sıra numarası ve önceki satırın özeti (ph) depodan okunur, satırın özeti (h) hesaplanır
  function dkYaz(satir) {
    var c = dkCihaz();
    dkKuyruk = dkKuyruk.then(function () {
      return IDB.open().then(function (db) {
        return new Promise(function (res) {
          var tx = db.transaction('dosya', 'readwrite'), st = tx.objectStore('dosya'), q = st.get(PON + 'dk_meta:' + c);
          q.onsuccess = function () {
            var m = q.result || { son: 0, h: '' };
            satir.forEach(function (e) { e.n = ++m.son; e.ph = m.h; e.h = VD.ozet(e); m.h = e.h; st.put(e, dkAnahtar(c, e.n)); });
            st.put(m, PON + 'dk_meta:' + c);
          };
          tx.oncomplete = function () { if (dkCache) dkCache = dkCache.concat(satir); res(); };
          tx.onerror = tx.onabort = function () { res(); };
        });
      });
    }).catch(function () { /* dosya deposu yok: kayıt tutulamaz */ });
    return dkKuyruk;
  }
  function dkOku() {
    if (dkCache) return Promise.resolve(dkCache);
    return dkKuyruk.then(function () {
      return IDB.open().then(function (db) {
        return new Promise(function (res, rej) {
          var st = db.transaction('dosya', 'readonly').objectStore('dosya'), r = IDBKeyRange.bound(PON + 'dk:', PON + 'dk:￿');
          if (st.getAll) { var q = st.getAll(r); q.onsuccess = function () { res(q.result || []); }; q.onerror = function () { rej(q.error); }; return; }
          var out = [], cq = st.openCursor(r);
          cq.onsuccess = function () { var cur = cq.result; if (cur) { out.push(cur.value); cur.continue(); } else res(out); };
          cq.onerror = function () { rej(cq.error); };
        });
      });
    }).then(function (a) { dkCache = a; return a; });
  }
  // yedekteki kayıtlar: bu cihazda olmayanlar eklenir; bu cihazın kendi zinciri yedekten uzunsa sıra numarası ilerletilir
  function dkIceAl(L) {
    var c = dkCihaz();
    dkKuyruk = dkKuyruk.then(function () {
      return IDB.open().then(function (db) {
        return new Promise(function (res) {
          var tx = db.transaction('dosya', 'readwrite'), st = tx.objectStore('dosya'), enSon = null;
          L.forEach(function (e) {
            if (!e || !e.c || !e.n || !e.h) return;
            if (e.c === c && (!enSon || e.n > enSon.n)) enSon = e;
            var k = dkAnahtar(e.c, e.n), q = st.get(k);
            q.onsuccess = function () { if (!q.result) st.put(e, k); };
          });
          if (enSon) { var mq = st.get(PON + 'dk_meta:' + c); mq.onsuccess = function () { var m = mq.result; if (!m || m.son < enSon.n) st.put({ son: enSon.n, h: enSon.h }, PON + 'dk_meta:' + c); }; }
          tx.oncomplete = function () { dkCache = null; res(); };
          tx.onerror = tx.onabort = function () { res(); };
        });
      });
    }).catch(function () { /* yok */ });
  }
  function dkZincir(a) {
    var by = {}, out = { tamam: true, n: 0, cihaz: 0, bozuk: 0, eksik: 0 };
    a.forEach(function (e) { (by[e.c] = by[e.c] || []).push(e); });
    Object.keys(by).forEach(function (c) {
      var r = VD.zincirDenetle(by[c].slice().sort(function (x, y) { return x.n - y.n; }));
      out.cihaz++; out.n += r.n; out.bozuk += r.bozuk.length; out.eksik += r.eksik.length; if (!r.tamam) out.tamam = false;
    });
    return out;
  }
  function dkZaman(t) { var d = new Date(t); return ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + d.getFullYear() + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function dkIlgili(e, id) { return e.id === id || (e.tur !== 'donor' && String(e.id).indexOf(id + '|') === 0); }
  function dkSatirHtml(e) {
    var F = e.f || [], f = F.slice(0, 12).map(function (z) {
      var ad = VD.alanAd(e.tur, z[0]);
      return '<div class="dkf">' + (ad ? '<span class="dka">' + h(ad) + '</span> ' : '') + (e.is === 'degis' ? '<s>' + h(VD.degerYaz(z[0], z[1])) + '</s> → ' : '') + '<b>' + h(VD.degerYaz(z[0], z[2])) + '</b></div>';
    }).join('') + (F.length > 12 ? '<div class="dkf muted">+' + (F.length - 12) + ' alan</div>' : '');
    var git = e.tur === 'donor' && e.is !== 'sil' && byId[e.id] ? ' data-act="goto" data-h="/donor/' + h(e.id) + '"' : '';
    var pill = e.is === 'sil' ? 'p-red' : e.is === 'ekle' ? 'p-top' : e.is === 'degis' ? 'p-or' : 'p-grey';
    return '<div class="dkr"' + git + '><div class="dkt"><span class="pillx ' + pill + '">' + h(VD.IS[e.is] || e.is) + '</span> <b>' + h(VD.TUR[e.tur] || e.tur) + '</b> · ' + h(e.et) + '</div>' +
      '<div class="dkm">' + h(dkZaman(e.t)) + ' · ' + h(e.k || 'kullanıcı adı yok') + ' · ' + h(e.kay) + ' · ' + h(e.c) + ' #' + e.n + '</div>' + f + '</div>';
  }
  function dkDonorKart(id) {
    if (!window.VD) return '';
    if (!dkCache) { dkOku().then(function () { var p = route(); if (p[0] === 'donor' && p[1] === id) render(true); }, function () { /* yok */ }); return ''; }
    var L = dkCache.filter(function (e) { return dkIlgili(e, id); }).sort(function (a, b) { return b.t - a.t; });
    return '<div class="sec-title">Değişiklik geçmişi</div><div class="card">' +
      (L.length ? L.slice(0, 5).map(dkSatirHtml).join('') : '<div class="pad small muted">Bu kayıtta henüz değişiklik yok. Değişiklik kaydı 1.0.59 sürümüyle başladı.</div>') +
      '<button class="btn ghost block" data-act="goto" data-h="/arsiv/degisiklik/' + h(id) + '">Tüm geçmiş' + (L.length > 5 ? ' (' + L.length + ')' : '') + '</button></div>';
  }
  function scrDegisiklik(id) {
    var html = '<div class="page flush">' + groupSeg('arsiv', '/arsiv/degisiklik');
    if (!dkCache) {
      dkOku().then(function () { render(true); }, function () { dkCache = []; render(true); });
      return { title: 'Değişiklik Kaydı', html: html + '<div class="card">' + emptyBox('Değişiklik kaydı yükleniyor…') + '</div></div>' };
    }
    var ku = dkKullanici(), Z = dkZincir(dkCache), tur = ui.dkTur || '', ara = DT.fold(DT.xtrim(ui.dkAra || ''));
    var L = dkCache.filter(function (e) {
      if (id && !dkIlgili(e, id)) return false;
      if (tur && e.tur !== tur) return false;
      return !ara || DT.fold([e.et, e.kay, e.k].join(' ')).indexOf(ara) >= 0;
    }).sort(function (a, b) { return b.t - a.t || (a.c < b.c ? -1 : a.c > b.c ? 1 : b.n - a.n); });
    html += '<div class="card pad"><div class="dkbas"><div><b>' + num(dkCache.length) + '</b> kayıt · ' + Z.cihaz + ' cihaz</div><div class="' + (Z.tamam ? 'dkok' : 'dkbad') + '">' +
      (Z.tamam ? '✓ Bütünlük zinciri sağlam' : '⚠ ' + (Z.bozuk + Z.eksik) + ' kayıtta bütünlük bozulmuş') + '</div></div>' +
      '<div class="field" style="margin:10px 0 0"><label>Kayıtları tutan (bu cihaz · ' + h(dkCihaz()) + ')</label><input class="inp" data-act-change="dkKullanici" value="' + h(ku) + '" placeholder="Ad soyad" autocapitalize="characters"></div>' +
      '<div class="small dkuyari" style="color:var(--red);margin-top:4px"' + (ku ? ' hidden' : '') + '>Adınızı yazın: değişikliklerin kime ait olduğu kayda geçsin.</div>' +
      '<div class="small muted" style="margin-top:8px;line-height:1.5">Her kaydetmede eklenen, silinen ve değişen kayıtlar alan alan; zaman, sayfa ve kullanıcıyla tutulur. Satırlar zincirlenir: biri sonradan silinir ya da değiştirilirse burada görünür. Kayıt bu cihazdadır; yedekle taşınır.</div></div>' +
      '<div class="btns" style="margin:0 0 10px"><button class="btn xls" data-act="dkExcel">' + I.down + 'Excel’e aktar</button></div>';
    if (id) html += '<div class="note" style="margin:0 6px 8px">Yalnız bu donör: <b>' + h(dkDonorEt(id)) + '</b> · <a href="#/arsiv/degisiklik">tümünü göster</a></div>';
    html += '<div class="toolbar"><select class="inp" data-ui="dkTur" style="flex:0 0 auto;width:auto;max-width:46%"><option value="">Tüm türler</option>' + Object.keys(VD.TUR).map(function (k) { return '<option value="' + k + '"' + (tur === k ? ' selected' : '') + '>' + h(VD.TUR[k]) + '</option>'; }).join('') + '</select>' +
      '<input class="inp" data-ui="dkAra" value="' + h(ui.dkAra || '') + '" placeholder="Ara: donör, sayfa, kişi"></div>';
    var lim = ui.dkN || 100;
    if (!L.length) html += '<div class="card">' + emptyBox(dkCache.length ? 'Bu süzgeçte kayıt yok' : 'Henüz değişiklik yok', 'Kayıt 1.0.59 ile başladı; bundan sonraki her değişiklik burada görünür.') + '</div>';
    else html += '<div class="card">' + L.slice(0, lim).map(dkSatirHtml).join('') + '</div>' + (L.length > lim ? '<button class="btn block" data-act="dkDaha">' + num(L.length - lim) + ' kayıt daha</button>' : '');
    return { title: 'Değişiklik Kaydı', html: html + '</div>' };
  }

  // ---- hesap doğrulama (öz-test) ----
  var ozSonuc = null;
  function ozCihaz() { return window.DTMasaustu ? 'Windows' : window.AndroidBridge || /Android/i.test(navigator.userAgent) ? 'Android' : 'Tarayıcı'; }
  function ozSurum() { return 'Donör Takip ' + (NB && NB.appVersion ? NB.appVersion() : 'web'); }
  function ozModel() {
    var m = RP.build({ state: state, D: D, pool: pool, hrows: hrows, yrows: yrows, today: today, es: null, oz: ozSonuc, cihaz: ozCihaz(), surum: ozSurum() }, { tur: 'oztest', from: null, to: null, ayrinti: true, filtre: {} });
    m.period = 'Öz-test · ' + ozCihaz();
    return m;
  }
  function scrOzTest() {
    if (!ozSonuc) { try { ozSonuc = VD.ozTest(); } catch (e) { ozSonuc = { sonuc: [{ grup: 'Çalıştırma', ad: 'Öz-test', ok: false, bulunan: e.message, beklenen: 'hatasız' }], n: 1, basarili: 0, tamam: false, bugun: today }; } ozSonuc.zaman = Date.now(); }
    var r = ozSonuc, G = [], html = '<div class="page flush">' + groupSeg('arsiv', '/arsiv/oztest');
    html += '<div class="card pad"><div class="ozbas ' + (r.tamam ? 'dkok' : 'dkbad') + '">' + (r.tamam ? '✓ ' + r.n + ' testin tamamı geçti' : '⚠ ' + (r.n - r.basarili) + ' / ' + r.n + ' test başarısız') + '</div>' +
      '<div class="small muted" style="margin-top:6px">' + h(ozSurum()) + ' · ' + h(ozCihaz()) + ' · ' + h(dkZaman(r.zaman)) + '</div>' +
      '<div class="small" style="margin-top:8px;line-height:1.5">Uydurma (gerçek olmayan) donör, harcama ve mesai verileriyle uygulamanın hesapları bu cihazda çalıştırılır; sonuçlar, uygulamanın yazılı kurallarından elle çıkarılmış beklenen değerlerle karşılaştırılır. Kayıtlı verileriniz kullanılmaz ve değişmez.</div>' +
      '<div class="btns" style="margin-top:10px"><button class="btn" data-act="ozTekrar">Yeniden çalıştır</button><button class="btn pri" data-act="ozRapor">' + I.doc + 'PDF tutanak</button></div></div>';
    r.sonuc.forEach(function (s) { if (G.indexOf(s.grup) < 0) G.push(s.grup); });
    G.forEach(function (g) {
      var L = r.sonuc.filter(function (s) { return s.grup === g; }), ok = L.filter(function (s) { return s.ok; }).length;
      html += '<div class="sec-title">' + h(g) + ' · ' + ok + '/' + L.length + '</div><div class="card">' + L.map(function (s) {
        return '<div class="ozr"><span class="' + (s.ok ? 'dkok' : 'dkbad') + '">' + (s.ok ? '✓' : '✗') + '</span> ' + h(s.ad) +
          (s.ok ? '' : '<div class="small">Beklenen: ' + h(JSON.stringify(s.beklenen)) + ' · Bulunan: ' + h(JSON.stringify(s.bulunan)) + '</div>') + '</div>';
      }).join('') + '</div>';
    });
    return { title: 'Hesap Doğrulama', html: html + '</div>' };
  }

  /* ---------------- Ayarlar ---------------- */
  // rolü uygular: sekmeler, sabah tablosu ve bildirimler role göre yeniden kurulur; bilgisayarda sol menü de
  function rolUygula(yeni) {
    try { if (yeni === 'koordinator') localStorage.removeItem(ROL_KEY); else localStorage.setItem(ROL_KEY, yeni); } catch (e) { /* yok */ }
    // Koordinasyon ile bölge ayrı veri alanlarıdır: profil değişiyorsa bekleyen eşleşme kaydı yazılır ve sayfa öbür profille yeniden açılır
    if ((/^(koordinasyon$|koor-)/.test(yeni) ? 'koor' : '') !== PROFIL) {
      try { sessionStorage.setItem('dt.rolBildirim', '1'); } catch (e) { /* yok */ }
      busy(true, 'Veri alanı değişiyor…');
      clearTimeout(esSaveTimer);
      (esData ? IDB.put('eslesme', esData) : Promise.resolve()).catch(function () { /* geç */ }).then(function () { location.hash = '#/'; location.reload(); });
      return;
    }
    rol = rolAl(); sekmeleriKur(); syncReminder(); giBildirimGuncelle(true);
    if (!erisim('/' + route().join('/'))) go('/', true); else render(true);
    toast('Rol: ' + rolAd(rol) + ' · ana sayfa ' + (rol === 'personel' ? 'Bugün' : rol === 'genel' ? 'Türkiye Geneli' : koorMu() ? (koorBirim() ? KOOR_AD[koorBirim()] + ' ve 18 bölge' : 'bölümler ve 18 bölge') : 'bölümler') + ' oldu');
    tgKendi = null; tgOnbellek = {};
    try { window.dispatchEvent(new CustomEvent('dt-rol', { detail: rol })); } catch (e) { /* yok */ }
  }
  // şifre varsa sorar (rol şifresi ya da kurtarma kodu); doğruysa fn
  function kilitSor(baslik, aciklama, fn) {
    if (!kilitVar()) { fn(); return; }
    openSheet('<h3>' + IK.kilit + ' ' + h(baslik) + '</h3><div class="small muted" style="margin-bottom:10px">' + h(aciklama) + '</div>' +
      '<form id="klf" autocomplete="off"><div class="field"><label for="klPin">Rol şifresi</label><input class="inp" id="klPin" type="password" inputmode="numeric" maxlength="16" autocomplete="off"></div>' +
      '<button type="button" class="btn ghost sm" id="klKod" style="margin:-4px 0 8px">Şifreyi unuttum: kurtarma koduyla aç</button>' +
      '<div class="small kluy" id="klUy" role="alert"></div><div class="btns"><button type="button" class="btn" data-act="closeSheet">Vazgeç</button><button class="btn pri">Aç</button></div></form>');
    var inp = $('#klPin'), uy = $('#klUy');
    $('#klKod').onclick = function () { inp.setAttribute('inputmode', 'text'); inp.type = 'text'; inp.setAttribute('autocapitalize', 'characters'); $('label[for=klPin]').textContent = 'Kurtarma kodu (XXXX-XXXX-XXXX)'; inp.value = ''; inp.focus(); this.hidden = true; };
    setTimeout(function () { try { inp.focus(); } catch (e) { /* yok */ } }, 60);
    $('#klf').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var b = kilitBekleme();
      if (b) { uy.textContent = 'Çok fazla yanlış deneme: ' + b + ' sn sonra yeniden deneyin.'; return; }
      if (kilitDene(inp.value)) { closeSheet(); fn(); return; }
      b = kilitBekleme(); inp.value = '';
      uy.textContent = b ? 'Yanlış. Çok fazla deneme: ' + b + ' sn bekleyin.' : 'Şifre ya da kurtarma kodu yanlış.';
    });
  }
  // Personel görünümüne geçiş: personelin adı (zorunlu) ve rol şifresi (birim yöneticisi koyar; şifresiz de geçilebilir)
  function personelKurSheet() {
    var L = state.lists.personel || [], mevcut = kilitVar();
    if (!L.length) { toast('Personel listesi boş: önce verileri aktarın ya da Listeler’den personel ekleyin'); return; }
    openSheet('<h3>Personel görünümü</h3><div class="small muted" style="margin-bottom:10px">Bu cihazda yalnız eşleşme, donör kayıt ve arşiv, personele atanan işler ve görevler ve kendi mesaisi görünür. ' +
      'Mali İşler, Dashboard, raporlar, planlama ve takip sayfaları, veri aktarma ve yedek kapanır.</div>' +
      '<form id="pkf" autocomplete="off"><div class="field"><label for="pkBen">Personelin adı</label><select class="inp" id="pkBen">' + persOptions(benGecerli(), '— seçin —') + '</select></div>' +
      (mevcut ? '<div class="small" style="margin:0 2px 10px">Rol şifresi var: Personel görünümünden çıkmak ve adı değiştirmek için gerekir.</div>' :
        '<div class="grid2"><div class="field"><label for="pkPin">Rol şifresi (4–8 rakam)</label><input class="inp" id="pkPin" type="password" inputmode="numeric" maxlength="8" autocomplete="new-password"></div>' +
        '<div class="field"><label for="pkPin2">Şifre (tekrar)</label><input class="inp" id="pkPin2" type="password" inputmode="numeric" maxlength="8" autocomplete="new-password"></div></div>' +
        '<div class="hint" style="margin:-4px 2px 10px">Şifreyi birim yöneticisi koyar ve personelle paylaşmaz. Boş bırakılırsa görünümü herkes değiştirebilir.</div>') +
      '<div class="small kluy" id="pkUy" role="alert"></div><div class="btns"><button type="button" class="btn" data-act="closeSheet">Vazgeç</button><button class="btn pri">Personel görünümüne geç</button></div></form>');
    $('#pkf').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var ben = $('#pkBen').value, uy = $('#pkUy'), kod = null;
      if (!ben) { uy.textContent = 'Personelin adını seçin.'; return; }
      if (!mevcut) {
        var p1 = $('#pkPin').value.trim(), p2 = $('#pkPin2').value.trim();
        if (p1 || p2) {
          if (!/^\d{4,8}$/.test(p1)) { uy.textContent = 'Şifre 4–8 rakam olmalı.'; return; }
          if (p1 !== p2) { uy.textContent = 'İki şifre aynı değil.'; return; }
          kod = kilitKur(p1);
        }
      }
      try { localStorage.setItem(BEN_KEY, ben); } catch (e) { /* yok */ }
      closeSheet(); rolUygula('personel');
      if (kod) kurtarmaGoster(kod);
    });
  }
  function kurtarmaGoster(kod) {
    openSheet('<h3>' + IK.kilit + ' Kurtarma kodu</h3><div class="small muted" style="margin-bottom:10px">Rol şifresi unutulursa bu kodla açılır. Kod yalnız şimdi gösterilir: bir yere not edin, personelle paylaşmayın.</div>' +
      '<div class="kurtkod" id="kurtKod">' + h(kod) + '</div><div class="btns" style="margin-top:12px"><button class="btn" data-act="kurtKopya" data-v="' + h(kod) + '">' + I.copy + 'Kopyala</button>' +
      '<button class="btn pri" data-act="closeSheet">Not ettim</button></div>');
  }
  // Personel görünümünün Ayarlar’ı: ad, görünüm (rol şifresiyle), kılavuz; veri aktarma, yedek ve listeler yok
  function scrSettingsPersonel() {
    var ben = benGecerli(), kl = kilitVar();
    var html = '<div class="page"><div class="sec-title">Kullanım</div><div class="card pad perskart">' +
      '<div class="row" style="gap:12px;align-items:center"><span class="kapik" aria-hidden="true">' + IK.kilit + '</span><span class="grow"><b>Personel görünümü</b>' +
      '<div class="small muted">' + (ben ? h(ben) : 'Ad seçilmedi') + ' · ' + (kl ? 'rol şifresiyle kilitli' : 'rol şifresi yok') + '</div></span></div>' +
      '<div class="small" style="margin:10px 0;line-height:1.5"><b>Açık:</b> eşleşme, donör kayıt ve arşiv, size atanan işler ve görevler, kendi mesainiz.<br><b>Kapalı:</b> Mali İşler, Dashboard, raporlar, planlama ve takip, veri aktarma ve yedek.</div>' +
      '<div class="btns"><button class="btn" data-act="benDegis">' + I.users + (ben ? 'Adı değiştir' : 'Adınızı seçin') + '</button><button class="btn" data-act="rolCik">' + IK.kilit + 'Görünümü değiştir</button></div></div>' +
      '<div class="sec-title">Yardım</div><div class="card pad"><button class="btn block" data-act="goto" data-h="/arsiv/kilavuz">' + I.doc + 'Kılavuz: sayfaların kullanım açıklamaları</button></div>' +
      (window.DTMasaustu && NB && NB.guncellemeDenetle ? '<div class="sec-title">Güncelleme</div><div class="card pad"><button class="btn block" data-act="guncelDenetle">' + I.down + 'Güncellemeleri denetle</button></div>' : '') +
      '<div class="note right" style="margin:8px 6px">Donör Takip ' + h(NB && NB.appVersion ? NB.appVersion() : 'web') + '</div></div>';
    return { title: 'Ayarlar', back: true, html: html, tab: 'home' };
  }
  function kilitKarti() {
    var kl = kilitVar();
    return '<div class="card pad kilitkart"><div class="row" style="gap:10px;align-items:center"><span class="kapik" aria-hidden="true">' + IK.kilit + '</span><span class="grow"><b>Rol şifresi</b>' +
      '<div class="small muted">' + (kl ? 'Var: Personel görünümünden çıkmak ve personelin adını değiştirmek bu şifreyi ister.' : 'Yok: Personel görünümüne geçerken konabilir. Şifresiz görünümü herkes değiştirebilir.') + '</div></span></div>' +
      '<div class="btns" style="margin-top:10px"><button class="btn" data-act="kilitDegis">' + (kl ? 'Şifreyi değiştir' : 'Şifre koy') + '</button>' + (kl ? '<button class="btn" data-act="kilitSil">Şifreyi kaldır</button>' : '') + '</div></div>';
  }
  function scrSettings() {
    if (personelMi()) return scrSettingsPersonel();
    var prev = null; try { prev = localStorage.getItem(PREV); } catch (e) { /* yok */ }
    var size = 0; try { size = (localStorage.getItem(KEY) || '').length; } catch (e) { /* yok */ }
    var html = '<div class="page"><div class="sec-title">Kullanım</div><div class="note" style="margin:-2px 6px 8px">Bu cihazda uygulama kime göre açılsın? ' +
      'Birim Yöneticisi bütün bölümleri görür; Genel Müdürlük Türkiye geneli ekranlarıyla açılır. ' +
      'Personel rolü kısıtlıdır: yalnız eşleşme, donör kayıt ve arşiv, kendine atanan işler ve kendi mesaisi görünür. Ayın özeti Dashboard › Mihmandarlık’ta.</div>' +
      '<div class="card rpturler rolsec">' + ROLLER.map(function (r) {
        return '<button class="rptur' + (rol === r[0] ? ' on' : '') + '" data-act="rolSec" data-v="' + r[0] + '"><span class="dot"></span><span class="grow"><b>' + h(r[1]) + '</b><span>' + h(r[2]) + '</span></span></button>';
      }).join('') + '</div>' +
      kilitKarti() + merkezKarti() +
      '<div class="sec-title">Veri</div><div class="card pad">' +
      '<div class="small muted" style="margin-bottom:12px">' + state.donors.length + ' donör · ' + Object.keys(state.overrides).length + ' personel ataması · ' + state.ekGorevler.length + ' ek görev · ' + state.ekKons.length + ' ek konsültasyon · ' + state.ajanda.length + ' ajanda notu · ' + Math.round(size / 1024) + ' KB. Veriler yalnızca bu telefonda saklanır; düzenli yedek alın.</div>' +
      '<button class="btn pri block" data-act="import" style="margin-bottom:8px">' + I.up + 'Excel’den içe aktar (.xlsx)</button>' +
      '<button class="btn block" data-act="exportXlsx" style="margin-bottom:8px">' + I.down + 'Excel’e aktar (Donör Kayıt)</button>' +
      '<button class="btn block" data-act="arsivAl" style="margin-bottom:8px">' + I.up + 'Excel’den yalnızca geçmiş kayıtları al</button>' +
      '<button class="btn block" data-act="hrImportPick" style="margin-bottom:8px">' + I.up + 'Excel’den donör harcamalarını al</button>' +
      '<button class="btn block" data-act="ykPick" style="margin-bottom:8px">' + I.up + 'Yemek kartı yükleme detayını al</button>' +
      '<button class="btn block" data-act="esPick" style="margin-bottom:8px">' + I.up + 'Eşleşme tablosunu Excel’den al</button>' +
      '<button class="btn block" data-act="msExcelSec" style="margin-bottom:8px">' + I.up + 'Personel mesai tablosunu Excel’den al</button>' +
      '<div class="btns" style="margin-bottom:8px"><button class="btn" data-act="backup">' + I.down + 'Yedek al</button><button class="btn" data-act="importJson">' + I.up + 'Yedekten yükle</button></div>' +
      (prev ? '<button class="btn ghost block" data-act="restorePrev">İçe aktarmadan önceki veriye dön</button>' : '') +
      '</div>' + tabloCard() + (window.PB ? pbCard() : '') + '<div class="sec-title">Listeler</div><div class="card pad"><div class="small muted" style="margin-bottom:10px">Personel, hastaneler, resmi tatiller, nakil merkezi anahtar kelimeleri ve programdaki yazılışlar.</div>' +
      '<button class="btn block" data-act="goto" data-h="/ayarlar/listeler">Listeleri düzenle</button>' +
      '<button class="btn block" data-act="goto" data-h="/arsiv/kilavuz" style="margin-top:8px">' + I.doc + 'Kılavuz: sayfaların kullanım açıklamaları</button></div>' +
      '<div class="sec-title">Kalite ve doğrulama</div><div class="card pad">' +
      '<div class="field"><label>Kullanıcı adı (değişiklik kaydı için)</label><input class="inp" data-act-change="dkKullanici" value="' + h(dkKullanici()) + '" placeholder="Ad soyad" autocapitalize="characters"></div>' +
      '<div class="btns" style="margin-bottom:8px"><button class="btn" data-act="goto" data-h="/arsiv/denetim">Veri denetimi</button><button class="btn" data-act="goto" data-h="/arsiv/degisiklik">Değişiklik kaydı</button></div>' +
      '<button class="btn block" data-act="goto" data-h="/arsiv/oztest">Hesap doğrulama (öz-test)</button></div>' +
      '<div class="sec-title">Nasıl çalışır?</div><div class="card pad small" style="line-height:1.55">' +
      'Toplama tarihi girilince aşı 4 gün önce (ONKOLOJİ’de 20 kg ve altı için 3 gün önce; o donörde aşı 3 gün sürer) başlar; toplama günü aşı yazılmaz; kemik iliğinde aşı yoktur. Son izlem toplamadan 20 gün sonradır: 10 gün önce donörle görüşme, sonra sonucun hastane ile paylaşılması ve evrak arşivi Son İzlem Takip’te işaretlenir. ' +
      'Sağlık kontrolü, aşı (1.–4. gün; sabah-akşam hastanelerinde iki ayrı görev), toplama, ürün taşıma ve yatış hastanelerinde (Listeler) kemik iliği için hastane yatış görevleri kendiliğinden oluşur. ' +
      'Açıklamaya iptal, erteleme, red, vazgeç ya da hasta ex yazılan donör tüm plan ve listelerden çıkar. Görevlere kişi atamak için görevin yanındaki personel düğmesine dokunun.</div>' +
      '<div class="sec-title">Tehlikeli bölge</div><div class="card pad"><button class="btn danger block" data-act="wipe">Tüm verileri sil</button></div>' +
      (window.DTMasaustu && NB && NB.guncellemeDenetle ? '<div class="sec-title">Güncelleme</div><div class="card pad"><div class="small muted" style="margin-bottom:10px">Program açılınca ve pencere öne gelince yeni sürüme kendiliğinden bakar; indirilen güncelleme pencere kapanınca kurulur. Hemen bakmak için:</div>' +
        '<button class="btn block" data-act="guncelDenetle">' + I.down + 'Güncellemeleri denetle</button></div>' : '') +
      '<div class="note right" style="margin:8px 6px">Donör Takip ' + h(NB && NB.appVersion ? NB.appVersion() : 'web') + '</div></div>';
    return { title: 'Ayarlar', back: true, html: html, tab: 'home' };
  }
  function scrLists() {
    var L = state.lists;
    var ta = function (name, label, lines, hint) {
      return '<div class="field"><label>' + label + '</label><textarea class="inp" name="' + name + '" rows="' + Math.min(10, Math.max(3, lines.length + 1)) + '">' + h(lines.join('\n')) + '</textarea>' + (hint ? '<div class="hint">' + hint + '</div>' : '') + '</div>';
    };
    var html = '<div class="page flush">' + groupSeg('arsiv', '/ayarlar/listeler') + '<form id="lform"><div class="card pad">' +
      ta('personel', 'Personel', L.personel, 'Her satıra bir kişi. Çalışma Programı’ndaki sıra bu sıradır.') +
      ta('hastane', 'Hastane | Programdaki adı', L.hastane.map(function (e) { return e.ad + (e.prog ? ' | ' + e.prog : ''); }), 'ör. ONKOLOJİ | ONKOLOJİ HASTANESİ') +
      ta('yontem', 'Yöntem', L.yontem) + ta('ulasim', 'Ulaşım türü', L.ulasim) + ta('konaklama', 'Konaklama', L.konaklama) +
      ta('asiCift', 'Sabah-akşam aşı hastaneleri', L.asiCift, 'Bu hastanelerde aşı sabah ve akşam iki ayrı görev olur.') +
      ta('tatiller', 'Resmi tatiller (GG.AA.YYYY | Ad)', L.tatiller.slice().sort(function (a, b) { return a.tarih - b.tarih; }).map(function (t) { return DT.fmt(t.tarih) + ' | ' + t.ad; }), 'Adında “arife” geçen günler yarım gün sayılır (sabit satırlar yazılır).') +
      ta('tasAnahtar', 'Nakil merkezi anahtar kelimesi | Şehir', L.tasAnahtar.map(function (e) { return e.kelime + ' | ' + e.sehir; }), 'Ürün taşıma uyarısı için şehir. Listede en altta eşleşen kelime geçerlidir.') +
      ta('basAnahtar', 'Başlık anahtar kelimesi | Başlık', L.basAnahtar.map(function (e) { return e.kelime + ' | ' + e.baslik; }), 'Takvim ve programdaki “HASTANE-BAŞLIK” satırı için (ör. AVRUPA). Başlığı ANKARA olan merkezler nakil merkezi adıyla yazar.') +
      ta('bolgePersonel', 'Diğer bölge personeli (ürün taşıma)', DT.bolgePersSatirlari(L), 'Her satıra bir bölge: “Antalya: TARIK KAYOZ, REZAN HAN VE ERGÜN DÖNMEZ”. Ürün taşımada seçilir; programda “ÜRÜN TAŞIMA” yazısından sonra yazılır.') +
      '<div class="formsec">Programdaki yazılışlar</div>' +
      DT.PROG_KEYS.map(function (k) { return '<div class="field"><label>' + h(k[1]) + '</label><input class="inp" name="prog_' + k[0] + '" value="' + h(L.prog[k[0]] || '') + '"></div>'; }).join('') +
      '</div><button class="btn pri block">Kaydet</button></form></div>';
    return {
      title: 'Listeler', back: true, html: html, tab: 'home', after: function () {
        $('#lform').addEventListener('submit', function (e) { e.preventDefault(); saveLists(e.target); });
      }
    };
  }
  function saveLists(f) {
    var lines = function (n) { return f[n].value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean); };
    var pairs = function (n) { return lines(n).map(function (l) { var k = l.indexOf('|'); return k < 0 ? [l.trim(), ''] : [l.slice(0, k).trim(), l.slice(k + 1).trim()]; }); };
    var L = state.lists, bad = [];
    L.personel = lines('personel');
    L.hastane = pairs('hastane').map(function (p) { return { ad: p[0], prog: p[1] }; });
    L.yontem = lines('yontem'); L.ulasim = lines('ulasim'); L.konaklama = lines('konaklama'); L.asiCift = lines('asiCift');
    L.tatiller = pairs('tatiller').map(function (p) { var t = DT.parseDateText(p[0]); if (t == null) bad.push(p[0]); return { tarih: t, ad: p[1] }; }).filter(function (t) { return t.tarih != null; });
    L.tasAnahtar = pairs('tasAnahtar').map(function (p) { return { kelime: p[0], sehir: p[1] }; });
    L.basAnahtar = pairs('basAnahtar').map(function (p) { return { kelime: p[0], baslik: p[1] }; });
    L.bolgePersonel = DT.bolgePersOku(upperTR(f.bolgePersonel.value));
    DT.PROG_KEYS.forEach(function (k) { L.prog[k[0]] = f['prog_' + k[0]].value.trim(); });
    commit(false);
    toast(bad.length ? 'Kaydedildi · okunamayan tarih: ' + bad.slice(0, 3).join(', ') : 'Listeler kaydedildi');
  }

  /* ---------------- dosya, paylaşım ---------------- */
  function b64(u8) { var s = '', CH = 0x8000; for (var i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH)); return btoa(s); }
  function saveFile(bytes, name, mime) {
    if (NB && NB.saveFile) { window.onNativeFileSaved = function (ok) { toast(ok ? 'Dosya kaydedildi' : 'Dosya kaydedilmedi'); }; NB.saveFile(b64(bytes), name, mime); return; }
    var url = URL.createObjectURL(new Blob([bytes], { type: mime })), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  function copyText(text) {
    if (NB && NB.copyText) { NB.copyText(text); toast('Panoya kopyalandı'); return; }
    var done = function () { toast('Panoya kopyalandı'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
    function fallback() { var t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); done(); } catch (e) { toast('Kopyalanamadı'); } t.remove(); }
  }
  function shareText(text, wa) {
    if (NB) { if (wa && NB.shareWhatsApp) NB.shareWhatsApp(text); else NB.shareText(text); return; }
    if (wa) { window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank'); return; }
    if (navigator.share) navigator.share({ text: text }).catch(function () { /* iptal */ }); else copyText(text);
  }
  var fileMode = 'xlsx';
  function pickFile(mode) {
    fileMode = mode;
    var inp = $('#fileInput'); inp.value = '';
    inp.multiple = mode === 'paket' || mode === 'gm';
    inp.setAttribute('accept', mode === 'gm' ? '.xlsx,.xlsm,.json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/json' : mode === 'json' || mode === 'duzeltme' || mode === 'paket' ? '.json,application/json' : mode === 'pdf' ? '.pdf,application/pdf' : mode === 'mesaiWa' ? '.txt,.zip,text/plain,application/zip' :
      '.xlsx,.xlsm,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    inp.click();
  }
  function onFile(file) {
    if (!file) return;
    var reader = new FileReader();
    busy(true, 'Dosya okunuyor…');
    reader.onload = function () { processBuffer(reader.result, file.name); };
    reader.onerror = function () { busy(false); toast('Dosya okunamadı'); };
    reader.readAsArrayBuffer(file);
  }
  function processBuffer(buf, fname, gmBakildi) {
    var file = { name: fname || 'dosya' };
    (function () {
      var isJson = /\.json$/i.test(file.name) || (fileMode === 'json' || fileMode === 'duzeltme') && !/\.xlsx$/i.test(file.name);
      var head = new Uint8Array(buf, 0, Math.min(5, buf.byteLength));
      if (/\.pdf$/i.test(file.name) || String.fromCharCode.apply(null, head) === '%PDF-') {
        PDFText.extract(buf).then(function (res) { busy(false); handlePdf(res, file.name); })
          .catch(function (e) { busy(false); console.error(e); toast('PDF okunamadı: ' + e.message); });
        return;
      }
      if (isJson) {
        busy(false);
        try {
          var s = JSON.parse(new TextDecoder('utf-8').decode(new Uint8Array(buf)));
          // Türkiye geneli merkez paketi (DT_Merkez_KOD.json): Türkiye Geneli ekranına eklenir, verilere dokunmaz
          if (window.TG && s && s.tur === TG.TUR) { var tr = tgPaketEkle([{ ad: file.name, paket: s }], 'dosya'); tgKaydet().then(function () { tgPaketSonuc(tr); }); return; }
          // Türkiye verisi (DT_Turkiye_Verisi.json; Genel Müdürlük Excel dosyalarından okunmuş): Türkiye Geneli'ne alınır, kayıtlara dokunmaz
          if (window.GM && s && s.tur === GM.TUR) {
            var gv = GM.dogrula(s);
            if (!gv.ok || !gmDepo) { toast('Türkiye verisi alınamadı' + (gv.hata ? ': ' + gv.hata : '')); return; }
            var ga = gmJsonAl(s); gmKaydet().then(function () { toast('Alındı: ' + ga); go('/gm'); });
            return;
          }
          // düzeltme dosyası: kayıtların yerine geçmez; önizlenir, seçilenler uygulanır
          if (DT.duzeltmeMi(s)) { duzeltmeSheet(s); return; }
          if (fileMode === 'duzeltme') { toast('Bu dosya bir düzeltme dosyası değil'); return; }
          var esd = s.eslesme && s.eslesme.kayitlar ? s.eslesme : null;
          var dkY = Array.isArray(s.degisiklikKaydi) ? s.degisiklikKaydi : null;
          delete s.eslesme; delete s.degisiklikKaydi; s = migrate(s);
          if (!Array.isArray(s.donors)) throw new Error('Yedek dosyası tanınmadı');
          confirmSheet('Yedekten yükle', s.donors.length + ' donör ve ' + Object.keys(s.overrides).length + ' personel ataması' + (esd ? ', ' + esd.kayitlar.length + ' eşleşme kaydı' : '') + ' yüklenecek. Telefondaki mevcut veriler (' + state.donors.length + ' donör) bunlarla değiştirilecek.', 'Yükle', false, function () {
            dkKaynak = 'Yedekten yükleme';
            if (esd) { esData = esd; esDegisti(); }
            replaceState(s, 'Yedek yüklendi');
            if (dkY) dkIceAl(dkY);
          });
        } catch (e) { toast('Yedek okunamadı: ' + e.message); }
        return;
      }
      // Koordinasyon / Genel Müdürlük dosyası (URUN_TASIMA ya da GİDER sayfalı) bölge içe aktarma düğmesinden seçildiyse: bölge biçimi değildir,
      // Türkiye verisine alınır ve ilgili Türkiye sayfası açılır; değilse bölge içe aktarması olduğu gibi sürer
      if (!gmBakildi && (!fileMode || fileMode === 'xlsx' || fileMode === 'analiz' || fileMode === 'harcama')) {
        gmDosyaYakala(buf, file.name).then(function (yakalandi) { if (!yakalandi) processBuffer(buf, fname, true); });
        return;
      }
      if (fileMode === 'arsiv') { busy(false); arsivYukle(buf, file.name); return; }
      if (fileMode === 'analiz') { veriAlBaslat(buf, file.name); return; }
      if (fileMode === 'harcama') { busy(false); hrImport(buf, file.name); return; }
      if (fileMode === 'yemek') { busy(false); ykImport(buf, file.name); return; }
      if (fileMode === 'eslesme') { busy(false); esImport(buf, file.name); return; }
      if (fileMode === 'mesai') { busy(false); msExcelImport(buf, file.name); return; }
      if (fileMode === 'mesaiWa') { msWaImport(buf, file.name); return; }
      if (fileMode === 'sablon') {
        XLSXTablo.check(buf).then(function () { return saveTemplate(buf, file.name); })
          .then(function () { busy(false); render(true); toast('Excel şablonu kaydedildi'); })
          .catch(function (e) { busy(false); toast(e.message); });
        return;
      }
      setTimeout(function () {
        YK.detect(buf).then(function (yk) {
          if (yk) { busy(false); ykImport(buf, file.name); return null; }
          return XLSXIO.openWorkbook(buf).then(function (wb) {
            // Eşleşme tablosu (ANA TABLO) mı?
            if (wb.sheetNames.indexOf('ANA TABLO') >= 0 && wb.sheetNames.indexOf('Donör Kayıt') < 0) { busy(false); esImport(buf, file.name); return null; }
            // Personel mesai tablosu (Mesai Takip) mı?
            if (wb.sheetNames.some(function (n) { return fold(n).replace(/\s+/g, ' ').trim() === 'mesai takip'; }) && wb.sheetNames.indexOf('Donör Kayıt') < 0) { busy(false); msExcelImport(buf, file.name); return null; }
            return XLSXIO.importWorkbook(buf, window.DT_DEFAULT_LISTS);
          });
        }).then(function (res) {
          if (!res) return;
          busy(false);
          var r = res.report;
          confirmSheet('Excel’den içe aktar', file.name + '\n\n' + r.donors + ' donör · ' + r.overrides + ' personel ataması · ' + r.ekGorevler + ' ek görev · ' + (r.ekKons || 0) + ' ek konsültasyon · ' + (r.ajanda || 0) + ' ajanda notu · ' + (r.gorevKayit || 0) + ' görev kaydı · ' + (r.tasimaKayit || 0) + ' taşıma kaydı' + (r.lists ? ' · listeler' : '') +
            '\n\nTelefondaki mevcut veriler (' + state.donors.length + ' donör) bunlarla değiştirilecek. Önceki veri saklanır; Ayarlar’dan geri dönebilirsiniz.', 'İçe aktar', false, function () { dkKaynak = 'Excel’den içe aktarma'; replaceState(res.state, r.donors + ' donör aktarıldı'); saveTemplate(buf, file.name).then(function () { render(true); }, function () { /* şablon saklanamadı */ }); });
        }).catch(function (e) { busy(false); console.error(e); toast('İçe aktarılamadı: ' + e.message); });
      }, 30);
    })();
  }
  // Outlook vb. uygulamalardan "Paylaş" ile gelen dosya (Android tarafı /paylasilan/ adresinden sunar)
  // Ekran görüntüsü okuma (Android ML Kit): başladı, ilerleme, sonuç
  window.ocrBasladi = function (n) { busy(true, n > 1 ? n + ' ekran görüntüsü okunuyor…' : 'Ekran görüntüsü okunuyor…', true); };
  window.ocrIlerleme = function (i, n) { busy(true, 'Ekran görüntüsü okunuyor… ' + i + '/' + n, true); };
  window.receiveOcr = function (json) {
    busy(false);
    var G = null;
    try { G = JSON.parse(json); } catch (e) { G = null; }
    var hedef = ui.ocrHedef && Date.now() - ui.ocrHedef.t < 15 * 60000 ? ui.ocrHedef.h : null;
    ui.ocrHedef = null;
    if (!G || !G.length) { toast('Ekran görüntüsü okunamadı'); return; }
    var iyi = G.filter(function (g) { return !g.hata; });
    if (!iyi.length) { toast('Okunamadı: ' + S(G[0].hata).slice(0, 120)); return; }
    // Çalışma Programı ekran görüntüsü (gelen programı al): düğmeden seçildiyse ya da paylaşılan görüntüde program başlığı varsa
    if (hedef === 'program' || (!hedef && window.PA && PA.ekranProgramMi(iyi))) {
      paBaslat({ goruntuler: iyi }, iyi.length > 1 ? iyi.length + ' ekran görüntüsü' : 'Ekran görüntüsü', iyi.length < G.length ? (G.length - iyi.length) + ' görüntü okunamadı' : null);
      return;
    }
    if (personelMi()) { toast('Bu ekran görüntüsünde Çalışma Programı bulunamadı. Mesai ekran görüntüleri Birim Yöneticisi görünümünde alınır.'); return; }
    MS.hazirla(state);
    ui.msWa = { kaynak: 'ekran', goruntuler: G, ad: G.length > 1 ? G.length + ' ekran görüntüsü' : 'Ekran görüntüsü', harita: {}, sec: {}, tarih: {} };
    if (route()[0] === 'mesai' && route()[1] === 'wa') render(); else go('/mesai/wa');
  };
  window.receiveSharedFile = function (name, mime) {
    busy(true, 'Dosya alınıyor…');
    fetch('/paylasilan/' + encodeURIComponent(name || 'dosya')).then(function (r) {
      if (!r.ok) throw new Error('dosya açılamadı');
      return r.arrayBuffer();
    }).then(function (buf) {
      var nm = name || 'dosya';
      // Personel görünümünde yalnız PDF (donör kaydı) alınır; Excel, yedek ve WhatsApp dosyası birim yöneticisinin işidir
      if (personelMi() && !/\.pdf$/i.test(nm) && !/pdf/.test(mime || '')) { busy(false); toast('Bu dosya Birim Yöneticisi görünümünde alınır'); return; }
      // WhatsApp "Sohbeti dışa aktar" (.txt / .zip): personel mesai saatleri
      if (/\.(txt|zip)$/i.test(nm) || /^text\/plain|\/zip\b|x-zip/.test(mime || '')) { msWaImport(buf, nm); return; }
      if (!/\.(pdf|xlsx|xlsm|json)$/i.test(nm)) nm += /pdf/.test(mime) ? '.pdf' : /json/.test(mime) ? '.json' : '.xlsx';
      // Excel önce incelenir (Excel’den Veri Al): tür tanınır, satırlar doğrulanır, onaydan sonra alınır
      fileMode = /\.json$/i.test(nm) ? 'json' : /\.(xlsx|xlsm)$/i.test(nm) ? 'analiz' : 'xlsx';
      processBuffer(buf, nm);
    }).catch(function (e) { busy(false); toast('Paylaşılan dosya okunamadı: ' + e.message); });
  };
  function emailText(subject, text) {
    if (NB && NB.shareEmail) { NB.shareEmail(subject, text); return; }
    location.href = 'mailto:?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(text);
  }
  function emailFile(bytes, name, mime, subject, text) {
    if (NB && NB.shareFile) { NB.shareFile(b64(bytes), name, mime, subject, text); return; }
    try {
      var f = new File([bytes], name, { type: mime });
      if (navigator.canShare && navigator.canShare({ files: [f] })) { navigator.share({ files: [f], title: subject, text: text }).catch(function () {}); return; }
    } catch (e) { /* desteklenmiyor */ }
    saveFile(bytes, name, mime);
  }
  /* ---- WhatsApp'ta güncel tablo: kullanıcının Excel'i (şablon) + güncel veriler ---- */
  var XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  var IDB = {
    db: null,
    open: function () {
      if (IDB.db) return Promise.resolve(IDB.db);
      return new Promise(function (res, rej) {
        if (!window.indexedDB) { rej(new Error('Telefonda dosya deposu yok')); return; }
        var r = indexedDB.open('donorTakip', 1);
        r.onupgradeneeded = function () { r.result.createObjectStore('dosya'); };
        r.onsuccess = function () { IDB.db = r.result; res(r.result); };
        r.onerror = function () { rej(r.error || new Error('Depo açılamadı')); };
      });
    },
    // profile özel anahtar: Türkiye verisi ('gm') ve bölge paketleri ('turkiye') bütün profillerde ortaktır
    yol: function (k) { return k === 'gm' || k === 'turkiye' || /^kt[df]?:/.test(k) ? k : PON + k; },   // kt…: Koordinasyon kayıt tabloları
    del: function (k) {
      k = IDB.yol(k);
      return IDB.open().then(function (db) {
        return new Promise(function (res, rej) {
          var tx = db.transaction('dosya', 'readwrite'); tx.objectStore('dosya').delete(k);
          tx.oncomplete = function () { res(); }; tx.onerror = tx.onabort = function () { rej(tx.error || new Error('Silinemedi')); };
        });
      });
    },
    put: function (k, v) {
      k = IDB.yol(k);
      return IDB.open().then(function (db) {
        return new Promise(function (res, rej) {
          var tx = db.transaction('dosya', 'readwrite'); tx.objectStore('dosya').put(v, k);
          tx.oncomplete = function () { res(); }; tx.onerror = tx.onabort = function () { rej(tx.error || new Error('Kaydedilemedi')); };
        });
      });
    },
    get: function (k) {
      k = IDB.yol(k);
      return IDB.open().then(function (db) {
        return new Promise(function (res, rej) {
          var q = db.transaction('dosya', 'readonly').objectStore('dosya').get(k);
          q.onsuccess = function () { res(q.result || null); }; q.onerror = function () { rej(q.error); };
        });
      });
    }
  };
  function saveTemplate(buf, name) {
    return IDB.put('sablon', { ad: name, buf: buf, tarih: Date.now() }).then(function () { return IDB.put('sadeHafif', null).catch(function () { /* yok */ }); }).then(function () {
      state.settings.sablon = { ad: name, tarih: Date.now(), boyut: buf.byteLength };
      try { localStorage.removeItem('dt_yama_hata'); } catch (e) { /* yok */ }
      save();
    });
  }
  // Şablonun formül düzeltmeleri bir kez yapılır (toplama gününe düşen aşı günü vb.); düzeltilmiş şablon telefonda saklanır
  function sablonYama(t) {
    var hata = 0; try { hata = +(localStorage.getItem('dt_yama_hata') || 0); } catch (e) { /* yok */ }
    if ((t.yama | 0) >= XLSXTablo.YAMA || !XLSXTablo.yamala || hata >= 2) return Promise.resolve(t);
    var t0 = Date.now();
    busy(true, 'Excel şablonu bir kez güncelleniyor…', true);
    GL.ekle('Şablon güncelleme', 'başladı');
    return XLSXTablo.yamala(t.buf, function (p) { busy(true, 'Excel şablonu bir kez güncelleniyor… %' + p); }).then(function (r) {
      if (!r) { GL.ekle('Şablon güncelleme', 'telefon desteklemiyor'); return t; }
      var b = r.bytes, t2 = { ad: t.ad, buf: b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), tarih: t.tarih, yama: XLSXTablo.YAMA };
      GL.ekle('Şablon güncellendi', r.rep.gorev + ' aşı görevi · ' + r.rep.kutu + ' aşı kutusu · ' + ((Date.now() - t0) / 1000).toFixed(1).replace('.', ',') + ' sn');
      return IDB.put('sablon', t2).then(function () {
        if (state.settings.sablon) { state.settings.sablon.boyut = t2.buf.byteLength; save(); }
        return t2;
      }, function () { return t2; });
    }).catch(function (e) {
      console.error(e);
      try { localStorage.setItem('dt_yama_hata', String(hata + 1)); } catch (e2) { /* yok */ }
      GL.ekle('Şablon güncellenemedi', e && e.message);
      return t;
    });
  }
  // Hafif sade: Hesap'ın kırpılmış hâli ve gereken sütunlar bir kez hazırlanır, telefonda saklanır
  // (şablon değişince ya da donör sayısı payı aşınca yenilenir); olmazsa sade tablo hafifletilmeden gider
  function sadeHafif(t) {
    if (!XLSXTablo.sadeHazirla) return Promise.resolve(null);
    var K = XLSXTablo.hafifK(state.donors.length);
    var anahtar = [S(t.tarih), t.yama | 0, t.buf.byteLength, XLSXTablo.HAFIF].join('|');
    return IDB.get('sadeHafif').then(function (H) {
      if (H && H.anahtar === anahtar && H.istenen === K && H.hesap) return H;
      var onceki = H && H.anahtar === anahtar ? H : null, t0 = Date.now();
      busy(true, 'Sade tablo bir kez hazırlanıyor…', true);
      GL.ekle('Hafif hazırlık', onceki ? 'kırpma (' + K + ' donör)' : 'inceleme ve kırpma (' + K + ' donör)');
      return XLSXTablo.sadeHazirla(t.buf, { K: K, onceki: onceki, onProg: function (ad, p) { busy(true, 'Sade tablo bir kez hazırlanıyor… ' + ad + ' %' + p); } }).then(function (r) {
        if (!r) { GL.ekle('Hafif hazırlık', 'yapılamadı; sade tablo hafifletilmeden gider'); return null; }
        r.anahtar = anahtar;
        GL.ekle('Hafif hazırlandı', 'Hesap ' + mbYazi(r.boyut.once) + ' → ' + mbYazi(r.boyut.sonra) + ' · ' + ((Date.now() - t0) / 1000).toFixed(1).replace('.', ',') + ' sn');
        return IDB.put('sadeHafif', r).then(function () { return r; }, function () { return r; });
      });
    }).catch(function (e) { console.error(e); GL.ekle('Hafif hazırlık hatası', e && e.message); return null; });
  }
  function tabloAyar() { return state.settings.tablo || { on: false, saat: '08:30', tel: '', gun: 'haftaici' }; }
  // Sabah (hatırlatmayla) gönderilen tablo: sade (varsayılan) ya da tam
  function tabloTur() { return tabloAyar().tur === 'tam' ? 'tam' : 'sade'; }
  function syncReminder() {
    if (!NB || !NB.hatirlatmaKur) return;
    var t = tabloAyar(), m = /^(\d{1,2}):(\d{2})$/.exec(t.saat || '08:30') || [0, 8, 30];
    if (personelMi()) t = Object.assign({}, t, { on: false });   // Personel görünümünde sabah tablosu gönderilmez
    var tatil = (state.lists.tatiller || []).map(function (x) { return DT.iso(x.tarih); }).join(',');
    try {
      NB.hatirlatmaKur(JSON.stringify({ on: !!t.on, saat: +m[1], dakika: +m[2], tatil: tatil, hergun: t.gun === 'hergun' }));
    } catch (e) { console.error(e); }
  }
  // Telefonun durumu: bildirim izni, tam saat alarmı, pil kısıtlaması, son çalışma
  function hDurum() {
    if (!NB || !NB.hatirlatmaDurum) return null;
    try { return JSON.parse(NB.hatirlatmaDurum()); } catch (e) { return null; }
  }
  var GUN_AD = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  function msYazi(ms) {
    var d = new Date(ms), p2 = function (n) { return ('0' + n).slice(-2); };
    return p2(d.getDate()) + '.' + p2(d.getMonth() + 1) + '.' + d.getFullYear() + ' ' + GUN_AD[d.getDay()] + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
  }
  function tbDurumHtml() {
    var t = tabloAyar(), d = hDurum();
    if (!d) return '<div class="hint">Durum bilgisi yalnızca Android uygulamasında görünür.</div>';
    var satir = function (ok, ad, alt, ne, dugme) {
      return '<div class="tbd"><span class="ic ' + (ok ? 'ok' : 'no') + '">' + (ok ? '✓' : '!') + '</span><div class="l">' + ad + (alt ? '<div class="s">' + alt + '</div>' : '') + '</div>' +
        (ok || !ne ? '' : '<button class="btn sm" data-act="tbAyar" data-ne="' + ne + '">' + dugme + '</button>') + '</div>';
    };
    var html = satir(d.bildirim, 'Bildirim izni', d.bildirim ? '' : 'Kapalıysa hatırlatma görünmez', 'bildirim', 'Aç') +
      satir(d.tamAlarm, 'Tam saatinde çalışma', d.tamAlarm ? '' : 'İzin yoksa telefon hatırlatmayı geciktirebilir', 'alarm', 'İzin ver') +
      satir(d.pil, 'Pil kısıtlaması yok', d.pil ? '' : 'Pil tasarrufu uygulamayı uyutup saati kaçırabilir', 'pil', 'Kaldır');
    var k = GL.oku();
    html += '<div class="calc small" style="margin-top:10px">' +
      '<div><b>Sonraki:</b> ' + (t.on && d.sonraki ? msYazi(d.sonraki) : 'kapalı') + '</div>' +
      '<div><b>Son çalışma:</b> ' + (d.son ? msYazi(d.son) + (d.sonSonuc ? ' · ' + h(d.sonSonuc) : '') : 'henüz yok') + '</div>' +
      (k ? '<div><b>Son gönderim:</b> ' + h(gonderimOzet(k)) + '</div>' : '') + '</div>';
    return html;
  }
  function mbYazi(n) { return ((n || 0) / 1048576).toFixed(1).replace('.', ',') + ' MB'; }
  // Gönderim günlüğü: her adım saklanır; takılırsa ya da uygulama kapanırsa "Gönderim bilgisi"nde görünür
  var GL = {
    k: null,
    bas: function (hedef) { GL.k = { t0: Date.now(), hedef: hedef, adim: [], bitti: false }; GL.yaz(); },
    ekle: function (ad, ek) {
      if (!GL.k || GL.k.bitti) return;
      GL.k.adim.push([Date.now() - GL.k.t0, ad, ek == null ? '' : String(ek)]);
      if (GL.k.adim.length > 40) GL.k.adim.splice(1, 1);
      GL.yaz();
    },
    bitir: function (ok, mesaj) {
      if (!GL.k || GL.k.bitti) return;
      GL.k.bitti = true; GL.k.ok = !!ok; GL.k.sonuc = S(mesaj); GL.k.sure = Date.now() - GL.k.t0; GL.yaz();
    },
    yaz: function () { try { localStorage.setItem('dt_gonderim', JSON.stringify(GL.k)); } catch (e) { /* yer yok */ } },
    oku: function () { if (GL.k) return GL.k; try { return JSON.parse(localStorage.getItem('dt_gonderim') || 'null'); } catch (e) { return null; } }
  };
  function tabloGonder(target, tur) {
    var sade = (tur || tabloTur()) !== 'tam', ad = sade ? 'Sade tablo' : 'Güncel tablo';
    GL.bas(target);
    GL.ekle('Tablo', sade ? 'sade' : 'tam');
    busy(true, ad + ' hazırlanıyor…', true);
    setTimeout(function () {
      var t1 = Date.now();
      IDB.get('sablon').then(function (t) {
        if (!t || !t.buf) throw new Error('SABLON_YOK');
        GL.ekle('Şablon', S(t.ad) + ' · ' + mbYazi(t.buf.byteLength));
        return sablonYama(t).then(function (t) {
          return (sade ? sadeHafif(t) : Promise.resolve(null)).then(function (H) {
            return XLSXTablo.build(t.buf, state, D, pool, today, function (sy, i, n, boyut) {
              busy(true, ad + ' hazırlanıyor… ' + sy + (sy === 'Sade tablo' ? '' : ' (' + (i + 1) + '/' + n + ')'));
              GL.ekle('Sayfa: ' + sy, boyut ? mbYazi(boyut) : '');
            }, { sade: sade, hafif: H });
          }).then(function (r) { r.name = XLSXTablo.fileName(t.ad, today, sade); return r; });
        });
      }).then(function (r) {
        GL.ekle('Tablo hazır', mbYazi(r.bytes.length) + ' · ' + ((Date.now() - t1) / 1000).toFixed(1).replace('.', ',') + ' sn' +
          (r.sade ? ' · ' + r.sade.gorunen + ' sayfa görünür, ' + r.sade.gizlenen + ' gizli' + (r.sade.hafif ? ' · hafif (' + r.sade.hafif.K + ' donör yeri)' : '') : ''));
        var act = D.filter(function (x) { return !x.stopped && x.d.top != null && x.d.top >= today; }).length;
        var bugun = DT.calendarTasks(pool, D, today, today + 1, '').length;
        var cap = 'Donör Takip · ' + (sade ? 'sade tablo' : 'güncel tablo') + ' · ' + DT.fmt(today) + ' ' + gunAd(today) + '\n' + state.donors.length + ' donör · süreçte ' + act + ' · bugün ' + bugun + ' görev';
        sendBigFile(r.bytes, r.name, XLSX_MIME, target, cap);
        if (r.warn.length) toast(r.warn[0]);
      }).catch(function (e) {
        busy(false);
        if (e && e.message === 'SABLON_YOK') {
          GL.bitir(false, 'Excel şablonu yok');
          confirmSheet('Excel tablonuzu bir kez seçin', 'Güncel tablo, sizin Excel dosyanızın aynısı olarak hazırlanır. Telefondaki Donör Takip Excel’ini seçin; uygulamadaki veriler değişmez.', 'Excel’i seç', false, function () { pickFile('sablon'); });
          return;
        }
        console.error(e);
        GL.bitir(false, 'Tablo hazırlanamadı: ' + (e && e.message));
        gonderimHata('Tablo hazırlanamadı', e && e.message, false);
      });
    }, 60);
  }
  function nbHata() { try { var m = NB && NB.sonHata ? NB.sonHata() : ''; return m ? ' (' + m + ')' : ''; } catch (e) { return ''; } }
  // Bir adım hata verince kalıcı pencere; dosya hazırsa paylaş menüsüyle ya da kaydederek gönderme
  function gonderimHata(baslik, mesaj, dosyaHazir) {
    openSheet('<h3>' + h(baslik) + '</h3><div class="sub">' + h(mesaj || 'Bilinmeyen hata') + '</div>' +
      (dosyaHazir && NB && NB.sonDosyayiPaylas ? '<button class="btn wa block" data-act="gonPaylas" style="margin-top:12px">' + I.wa + 'Paylaş menüsüyle gönder</button>' +
        '<button class="btn block" data-act="gonKaydet" style="margin-top:8px">' + I.down + 'Telefona kaydet</button>' : '') +
      '<div class="btns" style="margin-top:8px"><button class="btn" data-act="gonBilgi">Gönderim bilgisi</button><button class="btn pri" data-act="closeSheet">Kapat</button></div>');
  }
  function waUygulamalari() { try { return NB && NB.whatsappUygulamalari ? JSON.parse(NB.whatsappUygulamalari()) : []; } catch (e) { return []; } }
  function waTercihAd(app, apps) {
    if (app === 'secici') return 'Paylaş menüsü';
    if (app === 'com.whatsapp.w4b') return 'WhatsApp Business';
    if (app === 'com.whatsapp') return 'WhatsApp';
    apps = apps || waUygulamalari();
    return apps.length ? apps[0].ad + ' (otomatik)' : 'Paylaş menüsü (WhatsApp yok)';
  }
  function gonderimOzet(k) {
    if (!k) return '';
    return msYazi(k.t0) + ' · ' + (k.bitti ? (k.ok ? '' : 'Hata: ') + k.sonuc : 'yarıda kaldı');
  }
  // Sorun olduğunda ekran görüntüsü alınacak sayfa: telefon, WebView, WhatsApp, şablon ve son gönderimin adımları
  function gonderimBilgisi() {
    var c = {}, apps = waUygulamalari(), k = GL.oku(), t = tabloAyar(), sb = state.settings.sablon;
    try { c = NB && NB.cihazBilgisi ? JSON.parse(NB.cihazBilgisi()) : {}; } catch (e) { c = {}; }
    var ua = navigator.userAgent, cr = /Chrome\/([\d.]+)/.exec(ua), ver = '';
    try { ver = NB && NB.appVersion ? NB.appVersion() : ''; } catch (e) { ver = ''; }
    var satir = function (a, b) { return '<tr><th>' + h(a) + '</th><td>' + h(b) + '</td></tr>'; };
    var html = '<h3>Gönderim bilgisi</h3><div class="sub">Tablo gitmiyorsa bu ekranın görüntüsünü gönderin.</div>' +
      '<table class="gbilgi"><tbody>' +
      satir('Uygulama', 'Donör Takip ' + (ver || '?')) +
      satir('Telefon', (c.cihaz || '?') + ' · Android ' + (c.android || '?') + (c.sdk ? ' (' + c.sdk + ')' : '')) +
      satir('WebView', (cr ? 'Chrome ' + cr[1] : ua.slice(0, 80)) + (typeof DecompressionStream === 'undefined' ? ' · açma yok' : '') + (typeof CompressionStream === 'undefined' ? ' · sıkıştırma yok' : '')) +
      satir('Boş alan', c.bosMB != null ? c.bosMB + ' MB' : '?') +
      satir('WhatsApp', apps.length ? apps.map(function (a) { return a.ad + ' ' + S(a.surum) + (a.etkin === false ? ' (kapalı)' : ''); }).join(' · ') : 'yüklü görünmüyor') +
      satir('Gönderim', waTercihAd(S(t.app), apps) + (S(t.tel).replace(/\D/g, '') ? ' · numaralı' : ' · numarasız')) +
      satir('Şablon', sb ? S(sb.ad) + (sb.boyut ? ' · ' + mbYazi(sb.boyut) : '') : 'yok') +
      '</tbody></table>';
    if (k) {
      html += '<div class="glbas">Son gönderim · ' + h(msYazi(k.t0)) + '</div><div class="glog">' +
        k.adim.map(function (a) { return '<div><span>+' + (a[0] / 1000).toFixed(1).replace('.', ',') + ' sn</span>' + h(a[1]) + (a[2] ? ' · ' + h(a[2]) : '') + '</div>'; }).join('') +
        '<div class="' + (k.bitti && k.ok ? 'ok' : 'no') + '">' + (k.bitti ? (k.ok ? 'Sonuç: ' : 'Hata: ') + h(k.sonuc) : 'Yarıda kaldı: uygulama bu adımda kapanmış ya da takılmış') + '</div></div>';
    } else html += '<div class="hint" style="margin:12px 2px">Henüz gönderim denenmedi.</div>';
    html += '<div class="btns" style="margin-top:12px"><button class="btn pri" data-act="closeSheet">Kapat</button></div>';
    openSheet(html);
  }
  // Büyük dosya: Android'e parça parça aktarılır (WhatsApp, e-posta ya da kaydet)
  // opt: { label: 'Tablo' | 'Rapor', subject: e-posta konusu, phone: WhatsApp numarası (verilmezse tablo ayarındaki) }
  function sendBigFile(bytes, name, mime, target, text, opt) {
    opt = opt || {};
    var label = opt.label || 'Tablo';
    // Bu telefonda seçilen WhatsApp (WhatsApp, WhatsApp Business ya da paylaş menüsü)
    if (target === 'whatsapp' && S(tabloAyar().app)) target = 'whatsapp:' + S(tabloAyar().app);
    if (NB && NB.fileBegin) {
      var CH = 3 * 256 * 1024, i = 0, t0 = Date.now();
      var hata = function (msg) { busy(false); GL.bitir(false, msg); gonderimHata(label + ' telefona aktarılamadı', msg, false); };
      try {
        if (!NB.fileBegin(name)) { hata('Dosya oluşturulamadı' + nbHata()); return; }
      } catch (e) { hata(e && e.message); return; }
      GL.ekle('Aktarım', name);
      var step = function () {
        try {
          if (i >= bytes.length) {
            busy(false);
            GL.ekle('Aktarım bitti', ((Date.now() - t0) / 1000).toFixed(1).replace('.', ',') + ' sn · ' + target);
            if (target === 'save') window.onNativeFileSaved = function (ok) { toast(ok ? label + ' kaydedildi' : label + ' kaydedilmedi'); };
            NB.fileFinish(target, mime, opt.subject != null ? opt.subject : name.replace(/\.xlsx$/i, ''), text, opt.phone != null ? opt.phone : S(tabloAyar().tel));
            return;
          }
          busy(true, label + ' telefona aktarılıyor… %' + Math.round(i * 100 / bytes.length));
          if (!NB.fileAppend(b64(bytes.subarray(i, i + CH)))) { hata('Dosya yazılamadı' + nbHata()); return; }
          i += CH; setTimeout(step, 0);
        } catch (e) { hata((e && e.message) || String(e)); }
      };
      step();
      return;
    }
    busy(false);
    if (target === 'save') { saveFile(bytes, name, mime); return; }
    if (target === 'open') { var u = URL.createObjectURL(new Blob([bytes], { type: mime })); window.open(u, '_blank'); setTimeout(function () { URL.revokeObjectURL(u); }, 60000); return; }
    emailFile(bytes, name, mime, opt.subject || name, text);
  }
  window.onNativeAction = function (a) {
    if (DT.today() !== today) { recompute(); render(true); }
    if (a === 'tabloGonder' && !personelMi()) tabloGonder('whatsapp', tabloTur());
    if (a === 'gunici' && personelMi()) { closeSheet(); if (route().length) go('/'); else render(true); return; }
    if (a === 'gunici') { closeSheet(); ui.giDate = null; if (route()[0] === 'gunici' && !route()[1]) render(true); else go('/gunici'); }
  };
  window.onNativeResume = function () { var el = $('#tbDurum'); if (el) el.innerHTML = tbDurumHtml(); };
  // Android dosyayı hedefe verdi mi: {target, ok, mesaj}
  // WhatsApp hedefinde ikinci bildirim "whatsappKontrol": WhatsApp gerçekten öne geldi mi
  window.onNativeShare = function (r) {
    r = r || {};
    if (r.target === 'whatsappKontrol') {
      var k = GL.k;
      if (k) {
        k.adim.push([Date.now() - k.t0, r.ok ? 'WhatsApp öne geldi' : 'WhatsApp açılmadı', S(r.mesaj)]);
        k.bitti = true; k.ok = !!r.ok; k.sonuc = S(r.mesaj); GL.yaz();
      }
      if (!r.ok) waAcilmadi(r.mesaj);
    } else {
      if (GL.k && !GL.k.bitti) { GL.ekle(r.ok ? 'Verildi' : 'Hata', r.mesaj); GL.bitir(!!r.ok, r.mesaj); }
      if (!r.ok) gonderimHata('Dosya gönderilemedi', r.mesaj, true);
      else if (/^whatsapp/.test(S(r.target)) && !/secici/.test(S(r.target))) toast('WhatsApp açılıyor…');
    }
    var el = $('#tbDurum'); if (el) el.innerHTML = tbDurumHtml();
  };
  // WhatsApp tabloyu almadıysa: sohbet listesiyle, paylaş menüsüyle ya da kaydederek gönderme
  function waAcilmadi(mesaj) {
    var ts = $('#toast'); if (ts) ts.classList.remove('on');
    var numarali = !!S(tabloAyar().tel).replace(/\D/g, '');
    openSheet('<h3>WhatsApp açılmadı</h3><div class="sub">' + h(mesaj || '') + '</div>' +
      '<div class="hint" style="margin:8px 2px 0">' + (numarali
        ? 'Bu telefondaki WhatsApp, tabloyu doğrudan numaranın sohbetinde açmayı kabul etmiyor. Sohbeti seçerek gönderin.'
        : 'WhatsApp tabloyu almadı. Paylaş menüsüyle ya da telefona kaydedip WhatsApp’tan gönderin.') + '</div>' +
      (numarali ? '<button class="btn wa block" data-act="gonListe" style="margin-top:12px">' + I.wa + 'WhatsApp’ta sohbeti seçerek gönder</button>' : '') +
      '<button class="btn ' + (numarali ? '' : 'wa ') + 'block" data-act="gonPaylas" style="margin-top:8px">' + (numarali ? '' : I.wa) + 'Paylaş menüsüyle gönder</button>' +
      '<button class="btn block" data-act="gonKaydet" style="margin-top:8px">' + I.down + 'Telefona kaydet</button>' +
      (numarali ? '<button class="btn ghost block" data-act="gonNumaraSil" style="margin-top:4px">Bu telefonda numarayı kaldır (hep sohbet listesi)</button>' : '') +
      '<div class="btns" style="margin-top:8px"><button class="btn" data-act="gonBilgi">Gönderim bilgisi</button><button class="btn pri" data-act="closeSheet">Kapat</button></div>');
  }
  window.onNotifPermission = function (ok) { if (!ok) toast('Bildirim izni verilmedi; hatırlatma görünmez. Telefon ayarlarından Donör Takip’e bildirim izni verin.'); };
  // Telefonda hangi WhatsApp ile gönderileceği (her telefonda ayrı)
  function waAppField(t) {
    if (!NB || !NB.whatsappUygulamalari) return '';
    var apps = waUygulamalari(), cur = S(t.app);
    if (!cur && apps.length) cur = apps[0].paket;
    var opts = apps.map(function (a) { return [a.paket, a.ad]; });
    opts.push(['secici', 'Paylaş menüsü (uygulamayı her seferinde seçerim)']);
    return '<div class="field" style="margin:6px 0 8px"><label>Gönderim uygulaması</label><select class="inp" id="tbApp">' +
      opts.map(function (o) { return '<option value="' + h(o[0]) + '"' + (o[0] === cur ? ' selected' : '') + '>' + h(o[1]) + '</option>'; }).join('') + '</select></div>';
  }
  // Ayarlar kartında numara ya da gönderim uygulaması değiştirilip Kaydet'e basılmadıysa önce kaydet
  function tabloKartKaydet() {
    var tel = $('#tbTel'); if (!tel) return true;
    var t = tabloAyar(), app = $('#tbApp'), apps = app ? waUygulamalari() : [];
    var varsayilan = S(t.app) || (apps[0] ? apps[0].paket : 'secici');
    var tur = $('#tbTur');
    if (tel.value.trim() === S(t.tel) && (!app || app.value === varsayilan) && (!tur || tur.value === tabloTur())) return true;
    return tabloAyarKaydet(true);
  }
  function tabloAyarKaydet(sessiz) {
    var on = $('#tbOn').checked, saat = $('#tbSaat').value || '08:30', tel = $('#tbTel').value.trim(), gun = $('#tbGun').value === 'hergun' ? 'hergun' : 'haftaici';
    if (!/^\d{1,2}:\d{2}$/.test(saat)) { toast('Saat seçin'); return false; }
    var appSel = $('#tbApp');
    var turSel = $('#tbTur');
    state.settings.tablo = { on: on, saat: saat, tel: tel, gun: gun, app: appSel ? appSel.value : S(tabloAyar().app), tur: turSel ? (turSel.value === 'tam' ? 'tam' : 'sade') : tabloTur() };
    save(); syncReminder();
    var el = $('#tbDurum'); if (el) el.innerHTML = tbDurumHtml();
    if (sessiz) return true;
    if (on && !state.settings.sablon) toast('Kuruldu. Excel şablonunu da seçin.');
    else toast(on ? 'Hatırlatma kuruldu: ' + (gun === 'hergun' ? 'her gün ' : 'hafta içi ') + saat : 'Hatırlatma kapalı');
    if (on && !NB) toast('Hatırlatma yalnızca Android uygulamasında çalışır');
    return true;
  }
  function tabloCard() {
    var t = tabloAyar(), sb = state.settings.sablon;
    var mb = function (n) { return (n / 1048576).toFixed(1).replace('.', ',') + ' MB'; };
    return '<div class="sec-title">WhatsApp’ta güncel tablo</div><div class="card pad">' +
      '<div class="small muted" style="margin-bottom:10px">Excel tablonuz uygulamadaki güncel bilgilerle hazırlanır ve WhatsApp’ta gönderime açılır. Gönder’e siz basarsınız. <b>Sade tablo</b>: yalnız Planlama (Takvim, Çalışma Programı, Haftalık Plan), Takip ve Donör Kayıt / Donör Raporu sayfaları; gereksiz hesaplar atıldığı için küçüktür, hızlı açılır. <b>Tam tablo</b>: bütün sayfalar.</div>' +
      '<div class="calc small" style="margin-bottom:10px">' + (sb ? '<b>Excel şablonu:</b> ' + h(sb.ad) + (sb.boyut ? ' · ' + mb(sb.boyut) : '') + (sb.tarih ? ' · ' + (function (dt) { return ('0' + dt.getDate()).slice(-2) + '.' + ('0' + (dt.getMonth() + 1)).slice(-2) + '.' + dt.getFullYear(); })(new Date(sb.tarih)) : '') : '<b>Excel şablonu yok.</b> Excel’den içe aktardığınızda kendiliğinden saklanır; ya da aşağıdan bir kez seçin.') + '</div>' +
      '<button class="btn block" data-act="tabloSablon" style="margin-bottom:12px">' + I.up + (sb ? 'Excel şablonunu değiştir' : 'Excel şablonunu seç') + '</button>' +
      '<label class="opt" style="padding:6px 2px"><input type="checkbox" id="tbOn"' + (t.on ? ' checked' : '') + '><span>Günlük hatırlatma<div class="s">Seçtiğiniz saatte bildirim gelir; dokununca tablo hazırlanır ve WhatsApp sohbette açılır, Gönder’e siz basarsınız.</div></span></label>' +
      '<div class="row" style="gap:8px;margin:6px 0 10px"><div class="field grow" style="margin:0"><label>Günler</label><select class="inp" id="tbGun"><option value="haftaici"' + (t.gun !== 'hergun' ? ' selected' : '') + '>Hafta içi (tatiller hariç)</option><option value="hergun"' + (t.gun === 'hergun' ? ' selected' : '') + '>Her gün</option></select></div>' +
      '<div class="field" style="margin:0;width:132px"><label for="tbSaat">Saat</label><input class="inp" type="time" id="tbSaat" value="' + h(t.saat || '08:30') + '"></div></div>' +
      '<div class="field" style="margin:0 0 8px"><label>Sabah gönderilen tablo</label><select class="inp" id="tbTur"><option value="sade"' + (tabloTur() === 'sade' ? ' selected' : '') + '>Sade tablo</option><option value="tam"' + (tabloTur() === 'tam' ? ' selected' : '') + '>Tam tablo (bütün sayfalar)</option></select></div>' +
      waAppField(t) +
      '<div class="field" style="margin:6px 0 4px"><label>WhatsApp numarası</label><input class="inp" type="tel" id="tbTel" value="' + h(t.tel || '') + '" placeholder="isteğe bağlı · 05xx…"></div>' +
      '<div class="hint" style="margin:0 2px 10px">Numara yazarsanız WhatsApp doğrudan o kişinin sohbetinde açılır (kendi numaranız = kendinize mesaj). Boşsa sohbeti siz seçersiniz. Tablo gitmiyorsa ya da yanlış WhatsApp açılıyorsa “Gönderim uygulaması”ndan Paylaş menüsü’nü seçin.</div>' +
      '<button class="btn pri block" data-act="tabloKaydet" style="margin-bottom:10px">Kaydet</button>' +
      '<div id="tbDurum">' + tbDurumHtml() + '</div>' +
      (NB && NB.hatirlatmaDene ? '<button class="btn block" data-act="tabloDene" style="margin:10px 0 8px">Dene: 1 dakika sonra çalıştır</button>' : '') +
      '<button class="btn ghost block" data-act="gonBilgi" style="margin:0 0 6px">Gönderim bilgisi</button>' +
      '<div class="small muted" style="margin:4px 2px 6px">Şimdi gönder</div>' +
      '<div class="btns"><button class="btn wa" data-act="tabloWa" data-tur="sade">' + I.wa + 'Sade tablo</button><button class="btn wa" data-act="tabloWa" data-tur="tam">' + I.wa + 'Tam tablo</button></div>' +
      '<div class="btns" style="margin-top:8px"><button class="btn" data-act="tabloSave" data-tur="sade">' + I.down + 'Sade’yi kaydet</button><button class="btn" data-act="tabloSave" data-tur="tam">' + I.down + 'Tam’ı kaydet</button></div></div>';
  }
  /* ---------------- Power BI veri dosyası ----------------
   * Telefon: dosya hazırlanır, paylaşılır ya da kaydedilir (OneDrive, Teams, e-posta).
   * Bilgisayar: seçilen klasördeki (OneDrive / SharePoint) dosya her kayıttan sonra kendiliğinden yenilenir.
   */
  var PB_AYAR = 'dt.powerbi', pbZaman = null, pbCalisiyor = false, pbTekrar = false;
  function pbAyar() { try { return JSON.parse(localStorage.getItem(PB_AYAR) || '{}') || {}; } catch (e) { return {}; } }
  function pbAyarYaz(o) { try { localStorage.setItem(PB_AYAR, JSON.stringify(o)); } catch (e) { /* yer yok */ } }
  function pbMasaustu() { return !!(window.DTMasaustu && window.PB && NB && NB.pbDurum && NB.pbBasla); }
  function pbDurum() { if (!pbMasaustu()) return null; try { return JSON.parse(NB.pbDurum() || '{}'); } catch (e) { return null; } }
  function pbEs() {
    if (esData !== null) return Promise.resolve(esData);
    return IDB.get('eslesme').then(function (d) { return d && d.kayitlar ? d : null; }, function () { return null; });
  }
  function pbOlustur() {
    if (DT.today() !== today) recompute();
    return pbEs().then(function (es) {
      return PB.olustur({ state: state, D: D, pool: pool, hrows: hrows, yrows: yrows, es: es, today: today,
        kaynak: window.DTMasaustu ? 'Bilgisayar programı' : 'Telefon uygulaması', surum: NB && NB.appVersion ? NB.appVersion() : 'web' }, { adlar: !!pbAyar().adlar });
    });
  }
  /** kendiliğinden güncelleme açıksa dosyayı ms sonra yazar (art arda kayıtlarda bir kez) */
  function pbPlanla(ms) {
    if (!pbMasaustu() || personelMi() || PROFIL) return;   // Koordinasyon profili bölgenin Power BI dosyasının üstüne yazmaz
    var d = pbDurum();
    if (!d || !d.oto) return;
    clearTimeout(pbZaman);
    pbZaman = setTimeout(function () {
      // kullanıcı yazarken değil, sayfa boşta iken
      if (window.requestIdleCallback) requestIdleCallback(function () { pbYaz(false); }, { timeout: 10000 }); else pbYaz(false);
    }, ms == null ? 10000 : ms);
  }
  /** bilgisayar: dosyayı seçilen klasöre yazar (önce geçici dosya, sonra tek adımda yerine) · Promise<{ok, mesaj}> */
  function pbYaz(elle) {
    if (!pbMasaustu()) return Promise.resolve({ ok: false, mesaj: 'Bu cihazda yok' });
    if (pbCalisiyor) { pbTekrar = true; return Promise.resolve({ ok: false, mesaj: 'Yazılıyor' }); }
    pbCalisiyor = true; pbTekrar = false; clearTimeout(pbZaman);
    var t0 = Date.now();
    return pbOlustur().then(function (u8) {
      if (!NB.pbBasla()) throw new Error('Geçici dosya açılamadı' + nbHata());
      var CH = 3 * 256 * 1024;
      for (var i = 0; i < u8.length; i += CH) if (!NB.pbEkle(b64(u8.subarray(i, i + CH)))) throw new Error('Dosya yazılamadı' + nbHata());
      var r = JSON.parse(NB.pbBitir(JSON.stringify({ donor: state.donors.length, sure: Date.now() - t0 })) || '{}');
      if (!r.ok) throw new Error(r.mesaj || 'Dosya yazılamadı');
      return r;
    }).then(function (r) {
      if (elle) toast('Power BI dosyası güncellendi');
      return r;
    }, function (e) {
      var m = (e && e.message) || String(e);
      try { NB.pbHata(m); } catch (x) { /* yok */ }
      if (elle) toast('Power BI dosyası yazılamadı: ' + m, 6000);
      else { clearTimeout(pbZaman); pbZaman = setTimeout(function () { pbYaz(false); }, 60000); }   // açık dosya kapanınca yeniden
      return { ok: false, mesaj: m };
    }).then(function (r) {
      pbCalisiyor = false;
      var el = $('#pbDurum'); if (el) el.innerHTML = pbDurumHtml(pbDurum());
      if (pbTekrar) pbPlanla(1500);
      return r;
    });
  }
  window.onTgKlasor = function (secildi) {
    if (!secildi) return;
    if (rol === 'genel') tgKlasordenOku(false).then(function () { render(true); });
    else tgYaz(true).then(function () { return tgKlasordenOku(true); }).then(function () { render(true); });
  };
  window.onPbKlasor = function (secildi) {
    if (route()[0] === 'ayarlar') render(true);
    if (secildi) pbYaz(true);
  };
  function pbZamanYazi(t) {
    var x = new Date(t), i = function (n) { return (n < 10 ? '0' : '') + n; };
    return i(x.getDate()) + '.' + i(x.getMonth() + 1) + '.' + x.getFullYear() + ' ' + i(x.getHours()) + ':' + i(x.getMinutes());
  }
  function pbDurumHtml(d) {
    d = d || {};
    var boyut = function (n) { return n < 1048576 ? Math.max(1, Math.round((n || 0) / 1024)) + ' KB' : mbYazi(n); };
    var s = '<b>Dosya:</b> ' + h(d.yol || PB.DOSYA) + (d.secildi ? '' : ' <span class="muted">(varsayılan klasör)</span>') + '<br>';
    s += d.bulut ? 'OneDrive / SharePoint klasöründe: Power BI hizmeti zamanlanmış yenilemeyle güncel tutar (Power BI’da dosyayı OneDrive / SharePoint bağlantısıyla açın, bilgisayardaki yoldan değil).<br>'
      : '<span class="muted">Bu klasör yalnız bu bilgisayarda: Power BI Desktop’ta Yenile ile güncellenir. Power BI hizmetinde kendiliğinden yenileme için OneDrive ya da SharePoint ile eşitlenen bir klasör seçin.</span><br>';
    if (d.son) s += d.ok ? '<b>Son güncelleme:</b> ' + pbZamanYazi(d.son) + ' · ' + (d.donor || 0) + ' donör · ' + boyut(d.boyut)
      : '<b style="color:var(--red)">Son deneme yazılamadı (' + pbZamanYazi(d.son) + '):</b> ' + h(d.sonuc || '') + (d.oto ? '<br><span class="muted">Dakikada bir yeniden denenir.</span>' : '');
    else s += 'Dosya henüz yazılmadı.';
    if (!d.oto) s += '<br><b>Kendiliğinden güncelleme kapalı.</b>';
    return s;
  }
  function pbCard() {
    var a = pbAyar(), m = pbMasaustu(), d = m ? pbDurum() || {} : null;
    var html = '<div class="sec-title">Power BI</div><div class="card pad">' +
      '<div class="small muted" style="margin-bottom:10px">Power BI’ın doğrudan okuyacağı veri dosyası (' + PB.DOSYA + '): donörler, görevler, harcama, yemek kartı, mesai, eşleşme, personel ve takvim, her biri ayrı Excel tablosu. ' +
      'Tarihler ve tutarlar doğru türde gelir; tablolar arası bağlantıları Power BI kendisi kurar.</div>';
    if (m) {
      html += '<div class="calc small" id="pbDurum" style="margin-bottom:10px;line-height:1.55">' + pbDurumHtml(d) + '</div>' +
        '<button class="btn pri block" data-act="pbKlasor" style="margin-bottom:8px">' + (d.secildi ? 'Klasörü değiştir' : 'Klasör seç (OneDrive / SharePoint önerilir)') + '</button>' +
        '<label class="opt" style="padding:6px 2px"><input type="checkbox" data-act-change="pbOto"' + (d.oto ? ' checked' : '') + '><span>Kendiliğinden güncel tut<div class="s">Her kayıttan kısa süre sonra, program açılınca ve gün değişince dosya yeniden yazılır. Power BI aynı dosyayı yeniler; rapor bozulmaz.</div></span></label>' +
        '<div class="btns" style="margin:8px 0"><button class="btn" data-act="pbSimdi">' + I.down + 'Şimdi güncelle</button><button class="btn" data-act="pbAc">Klasörü aç</button></div>';
    } else {
      html += '<div class="btns" style="margin-bottom:8px"><button class="btn pri" data-act="pbGonder" data-t="share">Paylaş (OneDrive, Teams, e-posta)</button><button class="btn" data-act="pbGonder" data-t="save">' + I.down + 'Telefona kaydet</button></div>' +
        '<div class="hint" style="margin:0 2px 8px">Power BI raporunun kendiliğinden güncel kalması için bilgisayar programını kullanın; telefondan gönderilen dosya o anın kopyasıdır.</div>';
    }
    html += '<label class="opt" style="padding:6px 2px"><input type="checkbox" data-act-change="pbAdlar"' + (a.adlar ? ' checked' : '') + '><span>Ad soyad, telefon ve açıklamalar da eklensin<div class="s">Kapalıyken dosyada kişisel bilgi olmaz; donörler donör no ve hasta koduyla yer alır (KVKK). Açarsanız dosyayı ve raporu yalnız yetkili kişilerle paylaşın.</div></span></label>' +
      '<div class="hint" style="margin:6px 2px 0">Power BI’da: Veri al › Excel çalışma kitabı › ' + PB.DOSYA + ' › tablo listesinde Donorler, Gorevler, Harcama, YemekKarti, Mesai, Eslesme, NakilPlan, Personel ve Takvim’i seçip Yükle. ' +
      'Dosya OneDrive / SharePoint’teyse onu web bağlantısıyla açın (OneDrive’da dosya › Ayrıntılar › Yol’u kopyala › Power BI’da Veri al › Web); bilgisayardaki yolla açılırsa Power BI hizmeti ağ geçidi ister. Sütun açıklamaları Sozluk tablosunda.</div></div>';
    return html;
  }
  function pbGonder(target) {
    GL.bas('powerbi:' + target); GL.ekle('Power BI dosyası', target);
    busy(true, 'Power BI dosyası hazırlanıyor…');
    setTimeout(function () {
      pbOlustur().then(function (u8) {
        GL.ekle('Dosya hazır', mbYazi(u8.length));
        sendBigFile(u8, PB.DOSYA, XLSX_MIME, target, 'Donör Takip · Power BI veri dosyası · ' + DT.fmt(today) + (pbAyar().adlar ? '\nKişisel bilgi içerir: yalnız yetkili kişilerle paylaşın.' : ''),
          { label: 'Power BI dosyası', subject: 'Donör Takip Power BI verisi ' + DT.fmt(today) });
      }).catch(function (e) { busy(false); GL.bitir(false, e && e.message); toast('Power BI dosyası hazırlanamadı: ' + ((e && e.message) || e), 6000); });
    }, 30);
  }
  /* ================= TÜRKİYE GENELİ (ortak klasör) =================
   * Merkez cihazı: kendi merkez paketini (TG.paket) ortak klasöre yazar (bilgisayar programı, kendiliğinden) ya da paylaşır (telefon).
   * Genel Müdürlük: ortak klasördeki (bilgisayar) ya da seçilen / paylaşılan (telefon) paketleri okur; Türkiye Geneli ekranları ve
   * birleşik Power BI dosyası. Okunan paketler bu cihazda IndexedDB'de (anahtar 'turkiye') durur. Merkez cihazında bu merkezin
   * güncel verisi de (canlı paket) ekranlara katılır. */
  var TG_RENK = '#A3122A', TG_AYAR = 'dt.turkiye';
  var TG_SUREC_RENK = ES_SUREC_RENK.concat([ES_BOS_RENK]), TG_TIP_RENK = ES_TIP_RENK.concat([ES_BOS_RENK]);
  var TG_KAT_RENK = ['#2563EB', '#7C3AED', '#D97706', '#0D9488', '#94A3B8'];
  var tgData = null, tgKendi = null, tgOnbellek = {}, tgZaman = null, tgCalisiyor = false, tgSonHata = [];
  function tgAyar() { try { return JSON.parse(localStorage.getItem(TG_AYAR) || '{}') || {}; } catch (e) { return {}; } }
  function tgAyarYaz(o) { try { localStorage.setItem(TG_AYAR, JSON.stringify(o)); } catch (e) { /* yer yok */ } }
  function tgMasaustu() { return !!(window.DTMasaustu && window.TG && NB && NB.tgDurum && NB.tgYaz); }
  function tgDurum() { if (!tgMasaustu()) return null; try { return JSON.parse(NB.tgDurum() || '{}'); } catch (e) { return null; } }
  function tgMerkezHazir() { return !!(state.settings && state.settings.merkez); }
  function tgBaglam() {
    return { state: state, D: D, pool: pool, hrows: hrows, yrows: yrows, es: esYuklu() ? esData : null, today: today,
      kaynak: window.DTMasaustu ? 'Bilgisayar programı' : 'Telefon uygulaması', surum: NB && NB.appVersion ? NB.appVersion() : 'web' };
  }
  // bu merkezin güncel paketi (kayıt değişince yeniden hazırlanır)
  function tgKendiPaket() {
    if (!window.TG || rol === 'genel' || PROFIL || !tgMerkezHazir() || (!state.donors.length && !esYuklu())) return null;
    if (!tgKendi) tgKendi = TG.paket(tgBaglam(), { personelAdlari: !!tgAyar().personelAdlari });
    return tgKendi;
  }
  function tgYukle() {
    IDB.get('turkiye').then(function (d) { tgData = d && d.paketler ? d : { paketler: {} }; }, function () { tgData = { paketler: {} }; })
      .then(function () { tgOnbellek = {}; var p = route(); if (p[0] === 'turkiye' || (!p.length && rol === 'genel')) render(true); });
  }
  function tgKaydet() { tgOnbellek = {}; return IDB.put('turkiye', tgData).catch(function (e) { toast('Türkiye verisi saklanamadı: ' + ((e && e.message) || e)); }); }
  // ekrandaki paketler: saklananlar ve (merkez cihazında) bu merkezin canlı paketi
  function tgPaketler() {
    var m = {};
    if (tgData) Object.keys(tgData.paketler).forEach(function (k) { m[k] = tgData.paketler[k]; });
    var kp = tgKendiPaket();
    if (kp) m[kp.merkez.kod] = kp;
    return Object.keys(m).map(function (k) { return m[k]; });
  }
  /** dosyalar: [{ ad, metin } ya da { ad, paket }] → { eklenen, hata } (aynı merkezin daha eski paketi yenisinin yerine geçmez) */
  function tgPaketEkle(dosyalar, kaynak) {
    if (!tgData) tgData = { paketler: {} };
    var ekl = [], hata = [];
    dosyalar.forEach(function (f) {
      var r = f.paket ? (TG.dogrula(f.paket).ok ? { paket: f.paket } : { hata: TG.dogrula(f.paket).hata }) : TG.oku(f.metin);
      if (r.hata) { hata.push(f.ad + ': ' + r.hata); return; }
      var p = r.paket, eski = tgData.paketler[p.merkez.kod];
      if (eski && String(eski.olusturma) > String(p.olusturma)) { hata.push(f.ad + ': elde daha yeni paket var'); return; }
      p.kaynakDosya = kaynak;
      tgData.paketler[p.merkez.kod] = p; ekl.push(p.merkez.kod);
    });
    tgData.zaman = Date.now();
    return { eklenen: ekl, hata: hata };
  }
  /* ---- bilgisayar: ortak klasör ---- */
  function tgKlasordenOku(sessiz) {
    if (!tgMasaustu()) return Promise.resolve(null);
    var d = tgDurum() || {};
    if (!d.secildi) { if (!sessiz) toast('Önce ortak klasörü seçin'); return Promise.resolve(null); }
    var liste = [];
    try { liste = JSON.parse(NB.tgListe() || '[]'); } catch (e) { liste = []; }
    var dosyalar = liste.filter(function (f) { return TG.DOSYA_RE.test(f.ad); }).map(function (f) { return { ad: f.ad, metin: NB.tgOku(f.ad) || '' }; });
    var onceki = tgData && tgData.paketler ? tgData.paketler : {};
    tgData = { paketler: {} };   // klasör tek kaynaktır: klasörden kaldırılan merkez listeden de çıkar
    Object.keys(onceki).forEach(function (k) { if (onceki[k].kaynakDosya === 'dosya') tgData.paketler[k] = onceki[k]; });   // elle eklenenler kalır
    var r = tgPaketEkle(dosyalar, 'klasor');
    tgData.okunma = Date.now(); tgSonHata = r.hata;
    return tgKaydet().then(function () {
      if (!sessiz) toast(r.eklenen.length + ' merkez paketi okundu' + (r.hata.length ? ' · ' + r.hata.length + ' dosya okunamadı' : ''), r.hata.length ? 6000 : 3000);
      if (rol === 'genel' && tgAyar().pbOto !== false) tgPbYaz(true);
      return r;
    });
  }
  // Türkiye ekranı açılınca: klasör seçiliyse ve son okumadan 3 dakika geçtiyse sessizce yeniden okunur
  function tgOtomatikOku() {
    if (!tgMasaustu() || !tgData || tgCalisiyor) return;
    if (tgData.okunma && Date.now() - tgData.okunma < 180000) return;
    var d = tgDurum(); if (!d || !d.secildi) return;
    tgData.okunma = Date.now();
    setTimeout(function () { tgKlasordenOku(true).then(function () { if (route()[0] === 'turkiye' || (!route().length && rol === 'genel')) render(true); }); }, 50);
  }
  function tgPlanla(ms) {
    if (!tgMasaustu() || rol === 'genel' || PROFIL || !tgMerkezHazir()) return;
    var d = tgDurum();
    if (!d || !d.secildi || !d.oto) return;
    clearTimeout(tgZaman);
    tgZaman = setTimeout(function () {
      if (window.requestIdleCallback) requestIdleCallback(function () { tgYaz(false); }, { timeout: 15000 }); else tgYaz(false);
    }, ms == null ? 15000 : ms);
  }
  /** bilgisayar: bu merkezin paketini ortak klasöre yazar (önce geçici dosya, sonra tek adımda yerine) */
  function tgYaz(elle) {
    if (personelMi() && !elle) return Promise.resolve({ ok: false, mesaj: 'Personel görünümünde yazılmaz' });
    if (!tgMasaustu()) return Promise.resolve({ ok: false, mesaj: 'Bu cihazda yok' });
    if (tgCalisiyor) return Promise.resolve({ ok: false, mesaj: 'Yazılıyor' });
    tgCalisiyor = true;
    return Promise.resolve().then(function () {
      if (DT.today() !== today) recompute();
      tgKendi = null;
      var p = tgKendiPaket();
      if (!p) throw new Error(tgMerkezHazir() ? 'Bu cihazda merkez verisi yok' : 'Önce merkezinizi seçin (Ayarlar › Merkez)');
      var r = JSON.parse(NB.tgYaz(TG.dosyaAdi(p.merkez.kod), JSON.stringify(p), '') || '{}');
      if (!r.ok) throw new Error((r.mesaj || 'Yazılamadı') + nbHata());
      if (elle) toast('Merkez paketi ortak klasöre yazıldı');
      return r;
    }).catch(function (e) {
      var m = (e && e.message) || String(e);
      if (elle) toast('Merkez paketi yazılamadı: ' + m, 6000);
      return { ok: false, mesaj: m };
    }).then(function (r) {
      tgCalisiyor = false;
      var el = $('#tgDurum'); if (el) el.innerHTML = tgDurumHtml(tgDurum());
      return r;
    });
  }
  function tgDurumHtml(d) {
    d = d || {};
    var s = '<b>Ortak klasör:</b> ' + (d.secildi ? h(d.klasor) : '<span class="muted">seçilmedi</span>') + '<br>';
    if (d.secildi) s += d.bulut ? 'OneDrive / SharePoint ile eşitleniyor: dosyalar Genel Müdürlüğe kendiliğinden ulaşır.<br>'
      : '<span style="color:var(--red)">Bu klasör yalnız bu bilgisayarda. Kızılay’ın SharePoint / OneDrive ortak klasörünü seçin.</span><br>';
    if (rol !== 'genel') {
      if (d.son) s += d.ok ? '<b>Son yazım:</b> ' + pbZamanYazi(d.son) + ' · ' + h(d.dosya || '') : '<b style="color:var(--red)">Son deneme yazılamadı (' + pbZamanYazi(d.son) + '):</b> ' + h(d.sonuc || '');
      else if (d.secildi) s += 'Merkez paketi henüz yazılmadı.';
      if (d.secildi && !d.oto) s += '<br><b>Kendiliğinden yazma kapalı.</b>';
    } else if (d.secildi) s += (d.paket || 0) + ' merkez paketi var' + (tgData && tgData.okunma ? ' · son okuma ' + pbZamanYazi(tgData.okunma) : '');
    return s;
  }
  /* ---- Türkiye Power BI dosyası ---- */
  function tgPbYaz(sessiz) {
    if (!tgMasaustu()) return Promise.resolve(null);
    var P = tgPaketler();
    if (!P.length) { if (!sessiz) toast('Henüz merkez paketi yok'); return Promise.resolve(null); }
    return TG.pbOlustur(P, today).then(function (u8) {
      var r = JSON.parse(NB.tgYaz(TG.PB_DOSYA, b64(u8), '1') || '{}');
      if (!r.ok) throw new Error(r.mesaj || 'Yazılamadı');
      if (!sessiz) toast('Türkiye Power BI dosyası ortak klasöre yazıldı');
      return r;
    }).catch(function (e) { if (!sessiz) toast('Türkiye Power BI dosyası yazılamadı: ' + ((e && e.message) || e), 6000); return null; });
  }
  function tgPbGonder(target) {
    var P = tgPaketler();
    if (!P.length) { toast('Henüz merkez paketi yok'); return; }
    busy(true, 'Türkiye Power BI dosyası hazırlanıyor…');
    setTimeout(function () {
      TG.pbOlustur(P, today).then(function (u8) {
        sendBigFile(u8, TG.PB_DOSYA, XLSX_MIME, target, 'Donör Takip · Türkiye geneli Power BI veri dosyası · ' + P.length + ' merkez · ' + DT.fmt(today),
          { label: 'Power BI dosyası', subject: 'Donör Takip Türkiye geneli ' + DT.fmt(today) });
      }).catch(function (e) { busy(false); toast('Hazırlanamadı: ' + ((e && e.message) || e), 6000); });
    }, 30);
  }
  /* ---- telefon: paketi paylaş, paket dosyası ekle ---- */
  function tgPaketGonder(target) {
    if (!tgMerkezHazir()) { toast('Önce merkezinizi seçin (Ayarlar › Merkez)'); return; }
    busy(true, 'Merkez paketi hazırlanıyor…');
    setTimeout(function () {
      try {
        tgKendi = null;
        var p = tgKendiPaket();
        if (!p) throw new Error('Bu cihazda merkez verisi yok');
        var u8 = new TextEncoder().encode(JSON.stringify(p));
        sendBigFile(u8, TG.dosyaAdi(p.merkez.kod), 'application/json', target, 'Donör Takip · ' + p.merkez.ad + ' merkez paketi · ' + DT.fmt(today) + '\nTürkiye geneli ortak klasöre kaydedin.',
          { label: 'Merkez paketi', subject: 'Donör Takip merkez paketi ' + p.merkez.kod + ' ' + DT.fmt(today) });
      } catch (e) { busy(false); toast('Merkez paketi hazırlanamadı: ' + ((e && e.message) || e), 6000); }
    }, 30);
  }
  function tgDosyalar(files) {
    var L = Array.prototype.slice.call(files || []);
    if (!L.length) return;
    busy(true, 'Merkez paketleri okunuyor…');
    var oku = function (f) {
      return new Promise(function (res) {
        var r = new FileReader();
        r.onload = function () { res({ ad: f.name, metin: String(r.result || '') }); };
        r.onerror = function () { res({ ad: f.name, metin: '' }); };
        r.readAsText(f, 'utf-8');
      });
    };
    Promise.all(L.map(oku)).then(function (dos) {
      var r = tgPaketEkle(dos, 'dosya');
      return tgKaydet().then(function () { return r; });
    }).then(function (r) { tgPaketSonuc(r); });
  }
  function tgPaketSonuc(r) {
    busy(false);
    tgSonHata = r.hata;
    toast(r.eklenen.length ? r.eklenen.length + ' merkez paketi eklendi: ' + r.eklenen.join(', ') + (r.hata.length ? ' · ' + r.hata.length + ' dosya alınmadı' : '') : 'Paket eklenmedi: ' + r.hata.join(' · '), r.hata.length ? 7000 : 3500);
    if (route()[0] !== 'turkiye') go('/turkiye'); else render(true);
  }

  /* ---- model ve ekranlar ---- */
  function tgDonem() { var k = ui.tgHz || 'buyil'; return k === 'tumu' ? { from: null, to: null } : RP.hazir(k, today); }
  function tgModel() {
    var r = tgDonem(), P = tgPaketler();
    var key = (ui.tgHz || 'buyil') + '|' + today + '|' + P.map(function (p) { return p.merkez.kod + '@' + p.olusturma; }).join(',');
    if (tgOnbellek.key !== key) tgOnbellek = { key: key, m: TG.model(P, r.from == null ? -1e9 : r.from, r.to == null ? 1e9 : r.to, today) };
    return tgOnbellek.m;
  }
  var TG_SAYFA = [['', 'Özet'], ['merkezler', 'Merkezler'], ['eslesme', 'Eşleşme'], ['mali', 'Mali ve Mesai'], ['veri', 'Veri ve Power BI']];
  function tgGun(v) { return v == null ? '–' : (Math.round(v * 10) / 10).toLocaleString('tr-TR') + ' gün'; }
  function tgSaat(v) { return v == null ? '–' : Math.round(v).toLocaleString('tr-TR') + ' sa'; }
  function tgKpi(n, l, s2, renk) {
    return '<div class="kpi" style="--kc:' + renk + '"><div class="n" style="color:' + renk + '">' + h(n) + '</div><div class="l">' + h(l) + '</div>' + (s2 ? '<div class="l" style="margin-top:4px">' + h(s2) + '</div>' : '') + '</div>';
  }
  function tgKart(baslik, ic, not) { return '<div class="card pad"><h2>' + h(baslik) + '</h2>' + ic + (not ? '<div class="note">' + h(not) + '</div>' : '') + '</div>'; }
  function tgEskiMi(o) { return o.gecikme != null && o.gecikme > 2; }
  function tgUst(sub, M) {
    var r = tgDonem(), n = M ? M.merkezler.length : 0;
    var alt = (n ? n + ' / ' + DT.MERKEZLER.length + ' bölge kan merkezi' : 'Henüz merkez paketi yok') + (sub === 'veri' ? '' : ' · ' + h(RP.donemAd(r.from, r.to)));
    var o = gBaslik(TG_RENK, I.chart, 'TÜRKİYE GENELİ', alt);
    if (rol !== 'genel') o += '<div class="seg">' + TG_SAYFA.map(function (s) {
      var on = s[0] === sub || (sub === 'merkez' && s[0] === 'merkezler');
      return '<button class="' + (on ? 'on' : '') + '" data-act="goto" data-h="/turkiye' + (s[0] ? '/' + s[0] : '') + '" data-replace="1">' + h(s[1]) + '</button>';
    }).join('') + '</div>';
    if (sub !== 'veri' && n) o += '<div class="chips" style="margin:2px 2px 12px">' + RP.HAZIR.map(function (z) {
      return '<button class="chip' + ((ui.tgHz || 'buyil') === z[0] ? ' on' : '') + '" data-act="tgHz" data-v="' + z[0] + '">' + h(z[1]) + '</button>';
    }).join('') + '</div>';
    return o;
  }
  function tgBosHtml() {
    var m = tgMasaustu(), d = m ? tgDurum() || {} : null;
    return '<div class="card pad"><h2>Merkez paketlerini toplayın</h2><div class="small" style="line-height:1.6">' +
      'Her bölge kan merkezi Donör Takip’te <b>Ayarlar › Merkez</b>’den merkezini seçer; bilgisayar programı merkez paketini (DT_Merkez_KOD.json) Kızılay’ın OneDrive / SharePoint ' +
      'ortak klasörüne kendiliğinden yazar. Telefon kullanan merkez paketi aynı klasöre Paylaş ile gönderir.<br><br>' +
      (m ? (d.secildi ? 'Ortak klasör seçili, ama içinde paket yok. Merkezler paket yazınca burada görünür.' : 'Bu bilgisayarda ortak klasörü seçin; paketler oradan okunur.')
        : 'Bu telefonda paket dosyalarını seçerek ekleyin (OneDrive uygulamasındaki ortak klasörden).') + '</div>' +
      '<div class="btns" style="margin-top:12px">' + (m ? '<button class="btn pri" data-act="tgKlasor">' + (d.secildi ? 'Klasörü değiştir' : 'Ortak klasörü seç') + '</button>' +
        (d.secildi ? '<button class="btn" data-act="tgOku">' + I.down + 'Klasörden yenile</button>' : '') : '<button class="btn pri" data-act="tgEkle">' + I.up + 'Paket dosyası ekle</button>') + '</div>' +
      (!tgMerkezHazir() && rol !== 'genel' ? '<div class="hint" style="margin-top:10px">Bu cihazın merkezi seçilmedi: Ayarlar › Merkez.</div>' : '') + '</div>';
  }
  function tgEskiUyari(M) {
    if (!M.eski.length) return '';
    return '<div class="card pad" style="border-left:5px solid #D97706"><b>' + M.eski.length + ' merkezin verisi güncel değil</b><div class="small muted" style="margin-top:4px">' +
      M.eski.map(function (o) { return h(o.kod) + ' (' + o.gecikme + ' gün önce)'; }).join(' · ') + '. Paket o merkezin bilgisayar programı açılınca ya da telefondan gönderilince güncellenir.</div></div>';
  }
  // merkez sırası (çok olandan aza) ve yatay grafik
  function tgSirali(M, alan) { return M.merkezler.slice().sort(function (a, b) { return (b[alan] || 0) - (a[alan] || 0) || a.ad.localeCompare(b.ad, 'tr'); }); }
  function tgYatay(M, alan, renk, ad, fmt) {
    var L = tgSirali(M, alan);
    return barChart(L.map(function (o) { return o.kod; }), [L.map(function (o) { return o[alan] || 0; })], [renk], [ad], { cr: L.map(function () { return renk; }), full: true, tip: fmt });
  }
  // merkez başına parçalı yatay çubuk (her satır bir merkez; çubuk boyu toplamla, parçalar dağılımla orantılı): telefonda da okunur
  function tgYigin(M, alan, adlar, renkler, fmt) {
    fmt = fmt || num;
    var L = M.merkezler.map(function (o) { return { o: o, v: o[alan] || [], t: (o[alan] || []).reduce(function (a, x) { return a + (x || 0); }, 0) }; })
      .sort(function (a, b) { return b.t - a.t || a.o.ad.localeCompare(b.o.ad, 'tr'); });
    var mx = Math.max.apply(null, L.map(function (z) { return z.t; }).concat([1]));
    return '<div class="tgsr-l">' + L.map(function (z) {
      var ip = adlar.map(function (ad, i) { return ad + ': ' + fmt(z.v[i] || 0); }).join(' · ');
      return '<div class="tgsr" title="' + h(z.o.ad + ' · ' + ip) + '"><b>' + h(z.o.kod) + '</b><span class="b" style="width:' + (z.t / mx * 100).toFixed(1) + '%">' +
        z.v.map(function (x, i) { return x > 0 ? '<i style="flex:' + x + ';background:' + renkler[i] + '"></i>' : ''; }).join('') + '</span><span class="n">' + h(fmt(z.t)) + '</span></div>';
    }).join('') + '</div><div class="tgsr-a">' + adlar.map(function (ad, i) { return '<span><i style="background:' + renkler[i] + '"></i>' + h(ad) + '</span>'; }).join('') + '</div>';
  }
  function tgOneCikan(M) {
    var L = M.merkezler, B = [];
    var en = function (alan, buyuk, kosul) {
      var x = L.filter(function (o) { return o[alan] != null && (!kosul || kosul(o)); }).sort(function (a, b) { return buyuk ? b[alan] - a[alan] : a[alan] - b[alan]; });
      return x.length ? x[0] : null;
    };
    var a = en('toplama', true); if (a && a.toplama) B.push('<b>' + h(a.ad) + '</b> dönemin en çok toplama yapan merkezi: ' + num(a.toplama) + ' toplama (Türkiye’nin %' + Math.round(a.toplama / Math.max(1, M.top.toplama) * 100) + '’i).');
    var b = en('talepTopOrt', false, function (o) { return o.toplama >= 3; }); if (b) B.push('Talepten toplamaya en kısa süre <b>' + h(b.ad) + '</b>: ' + tgGun(b.talepTopOrt) + ' (Türkiye ortalaması ' + tgGun(M.top.talepTopOrt) + ').');
    var c = en('vazOran', true, function (o) { return o.talep >= 10; }); if (c && c.vazOran) B.push('Bağışçı vazgeçme oranı en yüksek <b>' + h(c.ad) + '</b>: ' + pct(c.vazOran) + ' (Türkiye ' + pct(M.top.vazOran) + ').');
    var d2 = en('acikYuksek', true); if (d2 && d2.acikYuksek) B.push('Yüksek riskli açık eşleşme en çok <b>' + h(d2.ad) + '</b>’nde: ' + num(d2.acikYuksek) + ' kayıt.');
    var e = en('donorBasi', true, function (o) { return o.harcamaDonor >= 3; }); if (e) B.push('Donör başına harcama en yüksek <b>' + h(e.ad) + '</b>: ' + tl(e.donorBasi) + ' (Türkiye ' + tl(M.top.donorBasi) + ').');
    var esk = M.merkezler.filter(function (o) { return !o.esYuklu; }); if (esk.length) B.push('Eşleşme tablosu yüklü olmayan merkez: ' + esk.map(function (o) { return h(o.kod); }).join(', ') + '.');
    return B.length ? '<div class="card pad"><h2>Öne çıkanlar</h2><ul class="small" style="margin:6px 0 0;padding-left:18px;line-height:1.6">' + B.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul></div>' : '';
  }
  function tgOzetHtml(M) {
    var T = M.top, A = M.aylik;
    var html = tgEskiUyari(M) + '<div class="kpis">' +
      tgKpi(num(T.toplama), 'Kök hücre toplama', (T.yurtDisi ? num(T.yurtDisi) + ' yurt dışına · ' : '') + num(T.kemik) + ' kemik iliği', '#B3122E') +
      tgKpi(num(T.aktif), 'Süreçteki donör', 'Bugün', '#1D4ED8') +
      tgKpi(num(T.sk), 'Sağlık kontrolü', 'Dönemde yapılan', '#0F766E') +
      tgKpi(num(T.talep), 'Eşleşme talebi', num(T.dtl) + ' DTL teslimi', ES_SUREC_RENK[3]) +
      tgKpi(num(T.acikYuksek), 'Yüksek riskli açık', num(T.acik) + ' açık eşleşme', ES_TIP_RENK[2]) +
      tgKpi(tgGun(T.talepTopOrt), 'Talepten toplamaya', 'Ortalama', '#7C3AED') +
      tgKpi(kisaTL(T.harcama) + ' ₺', 'Donör harcaması', 'Donör başı ' + tl(T.donorBasi), '#D97706') +
      tgKpi(kisaTL(T.yemek) + ' ₺', 'Yemek kartı', 'MetropolCard yüklemesi', '#B45309') +
      tgKpi(tgSaat(T.fazlaSaat), 'Fazla mesai', num(T.personel) + ' personel', '#475569') + '</div>';
    html += tgOneCikan(M);
    html += tgKart('Kök hücre toplama · merkezlere göre', tgYatay(M, 'toplama', '#B3122E', 'Toplama'), 'Dönemde toplaması yapılan donör sayısı (süreci duranlar hariç).');
    html += tgKart('Eşleşme · donör süreci', tgYigin(M, 'surec', ['Beklemede', 'Randevu', 'Numune', 'DTL teslim', 'Girilmemiş'], TG_SUREC_RENK), 'Dönemde talebi gelen eşleşmelerin şu anki adımı (devir yapılanlar hariç).');
    html += tgKart('Son 12 ay · Türkiye geneli', barChart(A.ad, [A.toplama, A.talep, A.dtl], ['#B3122E', ES_SUREC_RENK[1], ES_SUREC_RENK[3]], ['Toplama', 'Eşleşme talebi', 'DTL teslimi'], { full: true }));
    html += tgKart('Donör harcaması · merkezlere göre', tgYatay(M, 'harcama', '#D97706', 'Harcama', function (v) { return tl(v); }));
    html += '<div class="btns rpgo"><button class="btn pri" data-act="goto" data-h="/turkiye/merkezler">' + I.grid + 'Merkez karşılaştırması</button><button class="btn" data-act="goto" data-h="/turkiye/veri">' + I.down + 'Power BI dosyası</button></div>';
    return html;
  }
  var TG_SIRA = [['toplama', 'Toplama'], ['talep', 'Eşleşme'], ['harcama', 'Harcama'], ['fazlaSaat', 'Fazla mesai'], ['ad', 'Ad']];
  function tgMerkezlerHtml(M) {
    var sira = ui.tgSira || 'toplama';
    var L = sira === 'ad' ? M.merkezler.slice() : tgSirali(M, sira), T = M.top;
    var kol = [['Merkez', 'l'], ['Toplama'], ['Süreçte'], ['Talep → toplama'], ['Eşleşme talebi'], ['DTL teslim'], ['Vazgeçme'], ['Yüksek riskli açık'], ['Harcama'], ['Donör başı'], ['Yemek kartı'], ['Fazla mesai'], ['Veri günü']];
    var satir = function (o, tot) {
      var v = [num(o.toplama), num(o.aktif), tgGun(o.talepTopOrt), num(o.talep), num(o.dtl), pct(o.vazOran), num(o.acikYuksek), tl(o.harcama), tl(o.donorBasi), tl(o.yemek), tgSaat(o.fazlaSaat),
        tot ? '' : DT.fmt(o.veriGunu) + (tgEskiMi(o) ? ' ⚠' : '')];
      return '<tr' + (tot ? ' class="tot"' : ' class="tik" data-act="goto" data-h="/turkiye/merkez/' + h(o.kod) + '"') + '><td><b>' + h(o.kod) + '</b>' + (tot ? '' : '<div class="small muted">' + h(o.ad.replace(/ Bölge Kan Merkezi$/, '')) + '</div>') + '</td>' +
        v.map(function (x) { return '<td>' + h(x) + '</td>'; }).join('') + '</tr>';
    };
    return tgEskiUyari(M) + '<div class="chips" style="margin:0 2px 10px">' + TG_SIRA.map(function (z) {
      return '<button class="chip' + (sira === z[0] ? ' on' : '') + '" data-act="tgSira" data-v="' + z[0] + '">Sıra: ' + h(z[1]) + '</button>';
    }).join('') + '</div>' +
      '<div class="card"><div class="tscroll"><table class="t tgt"><tr>' + kol.map(function (k) { return '<th>' + h(k[0]) + '</th>'; }).join('') + '</tr>' +
      L.map(function (o) { return satir(o, false); }).join('') + satir(T, true) + '</table></div></div>' +
      '<div class="note" style="margin:6px">Satıra dokununca merkezin ayrıntısı açılır. Süreçte: bugün süreci süren donör. Vazgeçme: dönemde talebi gelen eşleşmelerde bağışçının vazgeçme oranı. ' +
      'Fazla mesai: her personelin dönem toplamında zorunlu saati aşan çalışması. ⚠ veri 2 günden eski.</div>';
  }
  function tgMerkezHtml(M, kod) {
    var o = M.merkezler.filter(function (z) { return z.kod === kod; })[0];
    if (!o) return '<div class="card">' + emptyBox('Merkez bulunamadı', 'Bu merkezin paketi yok ya da kaldırıldı.') + '</div>';
    var T = M.top, A = M.aylik.merkez[kod] || { toplama: [], talep: [], dtl: [], harcama: [] };
    var pay = function (a, b) { return b ? 'Türkiye’nin %' + Math.round(a / b * 100) + '’i' : ''; };
    var html = '<div class="card pad" style="border-left:5px solid ' + TG_RENK + '"><h2 style="margin:0">' + h(o.ad) + '</h2><div class="small muted" style="margin-top:4px">' +
      h([o.kod, o.il ? DT.ilBaslik(o.il) : '', o.gvm].filter(Boolean).join(' · ')) + '<br>Veri günü ' + h(DT.fmt(o.veriGunu)) + (o.gecikme ? ' · ' + o.gecikme + ' gün önce' : ' · bugün') +
      (o.uygulama ? ' · sürüm ' + h(o.uygulama) : '') + '</div>' + (tgEskiMi(o) ? '<div class="small" style="color:#B45309;margin-top:6px"><b>Veri güncel değil.</b></div>' : '') + '</div>';
    html += '<div class="kpis">' +
      tgKpi(num(o.toplama), 'Toplama', pay(o.toplama, T.toplama), '#B3122E') + tgKpi(num(o.aktif), 'Süreçteki donör', 'Bugün', '#1D4ED8') +
      tgKpi(tgGun(o.talepTopOrt), 'Talepten toplamaya', 'Türkiye ' + tgGun(T.talepTopOrt), '#7C3AED') +
      tgKpi(num(o.talep), 'Eşleşme talebi', num(o.dtl) + ' DTL teslimi', ES_SUREC_RENK[3]) + tgKpi(pct(o.vazOran), 'Vazgeçme oranı', 'Türkiye ' + pct(T.vazOran), ES_TIP_RENK[1]) +
      tgKpi(num(o.acikYuksek), 'Yüksek riskli açık', num(o.acik) + ' açık eşleşme', ES_TIP_RENK[2]) +
      tgKpi(kisaTL(o.harcama) + ' ₺', 'Donör harcaması', 'Donör başı ' + tl(o.donorBasi), '#D97706') + tgKpi(kisaTL(o.yemek) + ' ₺', 'Yemek kartı', '', '#B45309') +
      tgKpi(tgSaat(o.fazlaSaat), 'Fazla mesai', num(o.personel) + ' personel', '#475569') + '</div>';
    html += tgKart('Son 12 ay', barChart(M.aylik.ad, [A.toplama, A.talep, A.dtl], ['#B3122E', ES_SUREC_RENK[1], ES_SUREC_RENK[3]], ['Toplama', 'Eşleşme talebi', 'DTL teslimi'], { full: true }));
    if (o.esYuklu) {
      html += tgKart('Eşleşme · donör süreci', barChart(['Beklemede', 'Randevu', 'Numune', 'DTL teslim', 'Girilmemiş'], [o.surec], [TG_SUREC_RENK[0]], ['Süreç'], { cr: TG_SUREC_RENK, full: true }), 'Dönemde talebi gelen eşleşmeler.');
      html += tgKart('Eşleşme · donör tipi', barChart(['Düşük riskli', 'Orta riskli', 'Yüksek riskli', 'Girilmemiş'], [o.tip], [TG_TIP_RENK[0]], ['Tip'], { cr: TG_TIP_RENK, full: true }));
    } else html += '<div class="card">' + emptyBox('Eşleşme tablosu yok', 'Bu merkezin paketinde eşleşme kaydı bulunmuyor.') + '</div>';
    if (o.harcama) html += tgKart('Harcama · kategorilere göre', barChart(TG.KATEGORI, [o.kategori], [TG_KAT_RENK[0]], ['Harcama'], { cr: TG_KAT_RENK, full: true, tip: function (v) { return tl(v); } }));
    if (o.gorevTop) html += tgKart('İş yükü · görevler', barChart(TG.GOREV, [o.gorev], ['#0F766E'], ['Görev'], { cr: TG.GOREV.map(function () { return '#0F766E'; }), full: true }), 'Dönemde planlanan görev sayısı.');
    return html;
  }
  function tgEslesmeHtml(M) {
    var L = M.merkezler.filter(function (o) { return o.esYuklu; }), T = M.top;
    if (!L.length) return '<div class="card">' + emptyBox('Eşleşme verisi yok', 'Paketlerde eşleşme kaydı bulunmuyor.') + '</div>';
    var M2 = { merkezler: L };
    var html = '<div class="kpis">' + tgKpi(num(T.talep), 'Eşleşme talebi', '', ES_SUREC_RENK[1]) + tgKpi(num(T.dtl), 'DTL teslimi', 'Talepten ' + tgGun(T.talepDtlOrt), ES_SUREC_RENK[3]) +
      tgKpi(num(T.nakil), 'Nakil', '', '#0F766E') + tgKpi(num(T.vazgecti), 'Bağışçı vazgeçti', pct(T.vazOran), ES_TIP_RENK[1]) + tgKpi(num(T.inaktivasyon), 'Sistem inaktivasyonu', '', '#64748B') +
      tgKpi(num(T.acikYuksek), 'Yüksek riskli açık', num(T.acik) + ' açık', ES_TIP_RENK[2]) + '</div>';
    html += tgKart('Donör süreci · merkezlere göre', tgYigin(M2, 'surec', ['Beklemede', 'Randevu', 'Numune', 'DTL teslim', 'Girilmemiş'], TG_SUREC_RENK));
    html += tgKart('Donör tipi · merkezlere göre', tgYigin(M2, 'tip', ['Düşük', 'Orta', 'Yüksek', 'Girilmemiş'], TG_TIP_RENK));
    var bas = ['Merkez', 'Talep', 'Beklemede', 'Randevu', 'Numune', 'DTL', 'Girilmemiş', 'Düşük', 'Orta', 'Yüksek', 'Nakil', 'Vazgeçti', 'Vazgeçme %', 'İnaktivasyon', 'Talep → DTL', 'Açık', 'Yüksek riskli açık'];
    var satir = function (o) { return [o.kod, o.talep].concat(o.surec, o.tip.slice(0, 3), [o.nakil, o.vazgecti, pct(o.vazOran), o.inaktivasyon, tgGun(o.talepDtlOrt), o.acik, o.acikYuksek]); };
    html += tgKart('Merkez tablosu', tbl(bas, L.map(satir), satir(T).map(function (v, i) { return i === 0 ? 'Türkiye' : v; })),
      'Süreç ve tip dönemde talebi gelen kayıtlarda sayılır; açık kayıtlar bugünkü durumdur (DTL’ye teslim edilmemiş, sonucu girilmemiş).');
    return html;
  }
  function tgMaliHtml(M) {
    var T = M.top;
    var html = '<div class="kpis">' + tgKpi(kisaTL(T.harcama) + ' ₺', 'Donör harcaması', num(T.harcamaDonor) + ' donör', '#D97706') + tgKpi(tl(T.donorBasi), 'Donör başı', '', '#B45309') +
      tgKpi(kisaTL(T.yemek) + ' ₺', 'Yemek kartı', '', '#9A3412') + tgKpi(tgSaat(T.netSaat), 'Çalışma saati', num(T.personel) + ' personel', '#334155') +
      tgKpi(tgSaat(T.fazlaSaat), 'Fazla mesai', T.personel ? 'Kişi başı ' + tgSaat(T.fazlaSaat / T.personel) : '', '#475569') + tgKpi(num(T.gorevTop), 'Görev', 'Planlanan iş', '#0F766E') + '</div>';
    html += tgKart('Donör harcaması · merkezlere göre', tgYatay(M, 'harcama', '#D97706', 'Harcama', function (v) { return tl(v); }));
    html += tgKart('Harcama kategorileri · merkezlere göre', tgYigin(M, 'kategori', TG.KATEGORI, TG_KAT_RENK, function (v) { return kisaTL(v) + ' ₺'; }));
    html += tgKart('Fazla mesai · merkezlere göre', tgYatay(M, 'fazlaSaat', '#475569', 'Fazla mesai', function (v) { return tgSaat(v); }), 'Her personelin dönem toplamında zorunlu saati aşan çalışması.');
    var bas = ['Merkez', 'Harcama', 'Harcamalı donör', 'Donör başı'].concat(TG.KATEGORI, ['Yemek kartı', 'Personel', 'Çalışma', 'Fazla mesai', 'Görev']);
    var satir = function (o) { return [o.kod, tl(o.harcama), o.harcamaDonor, tl(o.donorBasi)].concat(o.kategori.map(function (v) { return tl(v); }), [tl(o.yemek), o.personel, tgSaat(o.netSaat), tgSaat(o.fazlaSaat), o.gorevTop]); };
    html += tgKart('Merkez tablosu', tbl(bas, M.merkezler.map(satir), satir(T).map(function (v, i) { return i === 0 ? 'Türkiye' : v; })));
    return html;
  }
  function tgVeriHtml(M) {
    var m = tgMasaustu(), d = m ? tgDurum() || {} : null, a = tgAyar(), P = tgPaketler(), kendi = tgKendiPaket();
    var html = '<div class="card pad"><h2>Genel Müdürlük Excel dosyaları</h2><div class="small muted" style="margin-bottom:10px">Türkiye Geneli, Genel Müdürlüğün Eşleşme, Mihmandarlık – Ürün Taşıma ve Mali İşler dosyalarından da kurulur: yönetici özeti, bölge karnesi, uyarılar.</div>' +
      '<button class="btn pri block" data-act="goto" data-h="/gm/veri">' + I.down + (gmVar() ? 'Türkiye verisi ve Excel dosyaları' : 'Excel dosyası al') + '</button></div>' +
      '<div class="card pad"><h2>Bölge paketleri nasıl çalışır?</h2><ol class="small" style="margin:6px 0 0;padding-left:18px;line-height:1.6">' +
      '<li>Her merkez <b>Ayarlar › Merkez</b>’den merkezini seçer.</li>' +
      '<li>Merkezin bilgisayar programı, merkez paketini Kızılay’ın OneDrive / SharePoint <b>ortak klasörüne</b> kendiliğinden yazar (her kayıttan kısa süre sonra). Telefondan Paylaş ile de gönderilebilir.</li>' +
      '<li>Genel Müdürlük aynı klasörü seçer: bütün merkezler bu ekranlarda ve tek Power BI dosyasında birleşir.</li></ol>' +
      '<div class="hint" style="margin-top:8px">Pakette kişisel bilgi yoktur: ad soyad, telefon, açıklama, not, görüş, donör no, hasta kodu, bağışçı unit no ve kilo girmez; personel adları ' +
      (a.personelAdlari ? '<b>açık</b> yazılır' : 'takma adla (Personel 01, 02…) yazılır') + '. Klasöre kimin erişeceğini SharePoint izinleri belirler.</div></div>';
    if (m) {
      html += '<div class="sec-title">Ortak klasör</div><div class="card pad"><div class="calc small" id="tgDurum" style="margin-bottom:10px;line-height:1.55">' + tgDurumHtml(d) + '</div>' +
        '<div class="btns" style="margin-bottom:8px"><button class="btn pri" data-act="tgKlasor">' + (d.secildi ? 'Klasörü değiştir' : 'Ortak klasörü seç') + '</button>' +
        (d.secildi ? '<button class="btn" data-act="tgOku">' + I.down + 'Klasörden yenile</button><button class="btn" data-act="tgAc">Klasörü aç</button>' : '') + '</div>' +
        (rol !== 'genel' && d.secildi ? '<label class="opt" style="padding:6px 2px"><input type="checkbox" data-act-change="tgOto"' + (d.oto ? ' checked' : '') + '><span>Merkez paketini kendiliğinden yaz<div class="s">Her kayıttan kısa süre sonra ve program açılınca bu merkezin paketi klasöre yazılır.</div></span></label>' +
          '<button class="btn block" data-act="tgYaz" style="margin-top:6px">' + I.up + 'Merkez paketini şimdi yaz</button>' : '') + '</div>';
    } else {
      html += '<div class="sec-title">Paketler</div><div class="card pad"><div class="btns">' + (kendi || tgMerkezHazir() ? '<button class="btn pri" data-act="tgGonder" data-t="share">' + I.share + 'Merkez paketini paylaş</button>' : '') +
        '<button class="btn" data-act="tgEkle">' + I.up + 'Paket dosyası ekle</button></div><div class="hint" style="margin-top:8px">Paylaş’ta OneDrive’ı seçip ortak klasöre kaydedin. ' +
        'Genel Müdürlük paket dosyalarını OneDrive’daki ortak klasörden seçerek ekler. Otomatik güncel tutmak için bilgisayar programını kullanın.</div></div>';
    }
    html += '<div class="sec-title">Merkez paketleri<span class="cnt">' + P.length + ' / ' + DT.MERKEZLER.length + '</span></div><div class="card list">' +
      (P.length ? P.slice().sort(function (x, y) { return S(x.merkez.ad).localeCompare(S(y.merkez.ad), 'tr'); }).map(function (p) {
        var g = today - p.veriGunu, canli = kendi && p === kendi, T = p.tablolar || {}, say = function (k) { return T[k] ? T[k].satirlar.length : 0; };
        return '<div class="li"><div class="grow"><div class="t1">' + h(p.merkez.ad) + ' <span class="pill ' + (canli ? 'p-pri' : g > 2 ? 'p-or' : 'p-grey') + '">' + h(canli ? 'bu cihaz · canlı' : g ? g + ' gün önce' : 'bugün') + '</span></div>' +
          '<div class="small muted">' + h(p.merkez.kod) + ' · veri günü ' + h(DT.fmt(p.veriGunu)) + ' · ' + num(say('Donorler')) + ' donör · ' + num(say('Eslesme')) + ' eşleşme · ' + num(say('Harcama')) + ' harcama · ' + num(say('Mesai')) + ' mesai satırı' +
          (p.kvkk && p.kvkk.personel === 'ad' ? ' · personel adları açık' : '') + (p.uygulama ? ' · ' + h(p.uygulama) : '') + '</div></div>' +
          (canli ? '' : '<button class="icon" data-act="tgSil" data-v="' + h(p.merkez.kod) + '" aria-label="' + h(p.merkez.kod) + ' paketini kaldır">×</button>') + '</div>';
      }).join('') : emptyBox('Paket yok', 'Merkezler paket yazınca ya da paket dosyası eklenince burada görünür.')) + '</div>' +
      (tgSonHata.length ? '<div class="note" style="margin:6px;color:var(--red)">Alınmayan dosyalar: ' + tgSonHata.map(h).join(' · ') + '</div>' : '');
    var eksik = DT.MERKEZLER.filter(function (r) { return !P.some(function (p) { return p.merkez.gvm === r[0]; }); });
    if (P.length && eksik.length) html += '<div class="note" style="margin:6px">Paketi gelmeyen: ' + eksik.map(function (r) { return h(r[1].replace(' Bölge Kan Merkezi', '')); }).join(', ') + '.</div>';
    html += '<div class="sec-title">Türkiye Power BI dosyası</div><div class="card pad"><div class="small muted" style="margin-bottom:10px">' + h(TG.PB_DOSYA) + ': bütün merkezlerin donör, görev, harcama, yemek kartı, mesai ve eşleşme tabloları ' +
      'alt alta; ilk sütunlar Merkez Kodu ve Merkez. Merkezler ve Takvim tabloları da var. Power BI’da Merkez Kodu ile süzün, Merkezler tablosuyla ilişkilendirin.</div>' +
      (m ? '<button class="btn pri block" data-act="tgPbYaz" style="margin-bottom:8px">' + I.down + 'Ortak klasöre yaz</button>' +
        (rol === 'genel' ? '<label class="opt" style="padding:6px 2px"><input type="checkbox" data-act-change="tgPbOto"' + (a.pbOto !== false ? ' checked' : '') + '><span>Klasör her okunduğunda yeniden yaz<div class="s">Power BI hizmeti dosyayı SharePoint’ten zamanlanmış yenilemeyle günceller.</div></span></label>' : '') : '') +
      '<div class="btns"><button class="btn" data-act="tgPbGonder" data-t="share">' + I.share + 'Paylaş</button><button class="btn" data-act="tgPbGonder" data-t="save">' + I.down + 'Kaydet</button></div></div>';
    if (rol !== 'genel') html += '<label class="opt card pad" style="display:flex"><input type="checkbox" data-act-change="tgPersonel"' + (a.personelAdlari ? ' checked' : '') + '><span>Personel adları pakette açık yazılsın' +
      '<div class="s">Kapalıyken (önerilen) Genel Müdürlük personeli takma adla görür; merkez karşılaştırmaları değişmez.</div></span></label>';
    return html;
  }
  function scrTurkiye(sub, arg) {
    sub = sub || '';
    if (!window.TG) return { title: 'Türkiye Geneli', html: '<div class="page">' + emptyBox('Türkiye geneli bu sürümde yok') + '</div>' };
    if (tgData === null) return { title: 'Türkiye Geneli', html: '<div class="page">' + emptyBox('Merkez paketleri yükleniyor…') + '</div>' };
    tgOtomatikOku();
    var M = null, err = null;
    try { M = tgModel(); } catch (e) { console.error(e); err = e; }
    var html = '<div class="page home">' + tgUst(sub, M);
    if (err) html += '<div class="card pad"><b>Türkiye geneli hesaplanamadı.</b><div class="small muted">' + h(err.message) + '</div></div>';
    else if (sub === 'veri') html += tgVeriHtml(M);
    else if (!M.merkezler.length) html += tgBosHtml();
    else if (sub === 'merkezler') html += tgMerkezlerHtml(M);
    else if (sub === 'merkez') html += tgMerkezHtml(M, yolCoz(arg || ''));
    else if (sub === 'eslesme') html += tgEslesmeHtml(M);
    else if (sub === 'mali') html += tgMaliHtml(M);
    else html += tgOzetHtml(M);
    html += '<div class="note" style="margin:8px 6px">Sayılar merkez paketlerinden hesaplanır; her merkezin verisi paketin hazırlandığı güne aittir. Kişisel bilgi içermez.</div></div>';
    var baslik = sub === 'merkez' ? S(arg) : TG_SAYFA.filter(function (s) { return s[0] === sub; }).map(function (s) { return s[1]; })[0] || 'Türkiye Geneli';
    return { title: sub ? 'Türkiye · ' + baslik : 'Türkiye Geneli', html: html, actions: ayarDugmesi(), back: sub === 'merkez' };
  }

  /* ================= TÜRKİYE GENELİ · GENEL MÜDÜRLÜK EXCEL DOSYALARINDAN (js/gm.js) =================
   * Bölge uygulaması bir bölgenin Excel dosyasından kuruldu; bu bölüm Genel Müdürlüğün üç dosyasından kurulur: Eşleşme tablosu,
   * Mihmandarlık – Ürün Taşıma, Mali İşler Takip. Dosyalar Veri sayfasından alınır (telefonda da bilgisayarda da), bu cihazda
   * IndexedDB'de (anahtar 'gm') durur; ad soyad, hasta kodu ve notlar alınmaz. Sayfalar #/gm altında: yönetici özeti, bölgeler
   * (karne ve bölge ayrıntısı), eşleşme, mihmandarlık, mali işler, uyarılar, veri. Bölge paketleriyle çalışan eski Türkiye Geneli
   * ekranları (#/turkiye) yerinde durur; Genel Müdürlük verisi yüklü değilken #/gm de onları gösterir. */
  var GM_S = ['#2563EB', '#0D9488', '#7C3AED'], GM_GRI = '#94A3B8', GM_ISI = ['#F3F7FF', '#DCE8FF', '#BCD2FF', '#98B9FA', '#739FF3'];
  var GM_DURUM = { 2: ['#B42318', 'Kritik'], 1: ['#B54708', 'Dikkat'], 0: ['#475467', 'Bilgi'] }, GM_IYI = '#067647';
  var GM_FONK = ['Kazanım', 'Mihmandarlık', 'Ürün taşıma', 'Diğer'], GM_FRENK = GM_S.concat([GM_GRI]);
  var GM_SAYFA = [['', 'Yönetici özeti'], ['bolgeler', 'Bölgeler'], ['eslesme', 'Eşleşme'], ['surec', 'Mihmandarlık'], ['mali', 'Mali işler'], ['uyari', 'Uyarılar'], ['veri', 'Veri']];
  var gmDepo = null, gmOn = {}, gmSonHata = [], gmSonTur = '';
  function gmYukle() {
    if (!window.GM) { gmDepo = false; return; }
    IDB.get('gm').then(function (d) { gmDepo = d && GM.dogrula(d).ok ? d : GM.bos(); }, function () { gmDepo = GM.bos(); })
      .then(function () { gmOn = {}; var p = route(); if (p[0] === 'gm' || p[0] === 'turkiye' || p[0] === 'bolumler' || !p.length) render(true); });
  }
  function gmKaydet() { gmOn = {}; return IDB.put('gm', GM.disa(gmDepo)).catch(function (e) { toast('Türkiye verisi saklanamadı: ' + ((e && e.message) || e)); }); }
  function gmAlan() { var b = koorBirim(); return b ? KOOR_GM[b] : ''; }   // Koordinasyon birim rolünün Türkiye verisindeki alanı (es | mih | mali)
  function gmVar() { var a = gmAlan(); return !!(gmDepo && (a ? gmDepo[a] : (gmDepo.es || gmDepo.mih || gmDepo.mali))); }
  // 18 bölgeye bakan roller: Türkiye Geneli ekranları veri yokken de açılır (harita, boş durum)
  function gmRolu() { return rol === 'genel' || koorMu(); }
  function gmDonem() { var k = ui.gmHz || 'buyil'; return k === 'tumu' ? { from: null, to: null } : RP.hazir(k, today); }
  function gmModel() {
    var r = gmDonem(), key = (ui.gmHz || 'buyil') + '|' + today + '|' + ['es', 'mih', 'mali'].map(function (a) { return gmDepo[a] ? gmDepo[a].zaman : 0; }).join(',');
    var a = gmAlan(); key += '|' + a;
    if (gmOn.key !== key) {
      var d = gmDepo;
      if (a) { d = GM.bos(); d[a] = gmDepo[a]; }   // birim rolü: model yalnız kendi dosyasından
      var m = GM.model(d, r.from, r.to, today, r.from == null ? null : RP.oncekiDonem(r.from, r.to, today));
      if (a) m.uyari = m.uyari.filter(function (u) { return !(u.alan === 'veri' && /yüklenmedi$/.test(u.baslik)); });
      gmOn = { key: key, m: m };
    }
    return gmOn.m;
  }
  function gmTL(v) { return v == null ? '–' : Math.abs(v) >= 1e6 ? (v / 1e6).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' Mn ₺' : tl(v); }
  // Excel'de BÜYÜK HARFLE yazılmış etiket: okunur hâle (yalnız tamamı büyük harf olanlar)
  function gmAd(v) {
    v = S(v);
    if (!v || v !== v.toLocaleUpperCase('tr-TR') || !/[A-ZÇĞİÖŞÜ]{3}/.test(v)) return v;
    return v.toLocaleLowerCase('tr-TR').replace(/(^|[\s\-\/(.])([a-zçğıiöşü])/g, function (m, a, b) { return a + b.toLocaleUpperCase('tr-TR'); });
  }
  var GM_SON_KISA = ['Nakil', 'Rezerve', 'Serbest', 'Bağışçı vazgeçti', 'Bağışçı kaynaklı iptal', 'Sistem inaktivasyonu', 'Bağışçı kay. inaktivasyon', 'Daha önce CT çalışıldı', 'DTL teslim edildi', 'Diğer durum',
    'Teslim edildi, sonuç yok', 'Teslim bekleniyor', 'Numune bekleniyor', 'Alınmadı, durum yok', 'Durum girilmemiş'];
  function gmSon12(a) { return a.slice(-12); }
  function gmOnd(v, n) { return v == null ? '–' : (+v).toLocaleString('tr-TR', { maximumFractionDigits: n == null ? 1 : n }); }
  function gmZaman(ms) { var d = new Date(ms), z = function (x) { return (x < 10 ? '0' : '') + x; }; return z(d.getDate()) + '.' + z(d.getMonth() + 1) + '.' + d.getFullYear() + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()); }
  // önceki döneme göre değişim: yön ok ve yazıyla, renk yalnız destek · yon 1 artış iyi, -1 azalış iyi, 0 yorumsuz
  function gmFark(v, o, yon) {
    if (v == null || o == null || !o) return '';
    var d = (v - o) / Math.abs(o);
    if (!isFinite(d)) return '';
    var yuk = d > 0.0005, dus = d < -0.0005, cls = (!yuk && !dus) || !yon ? 'n' : (yuk ? yon > 0 : yon < 0) ? 'i' : 'k';
    return '<span class="gmd ' + cls + '">' + (yuk ? '▲ ' : dus ? '▼ ' : '') + pct(Math.abs(d)) + '</span>';
  }
  function gmSpark(v, renk) {
    if (!v || v.length < 2) return '';
    var mx = Math.max.apply(null, v.concat([1])), W = 120, H = 30;
    var d = v.map(function (x, i) { return (i ? 'L' : 'M') + (i / (v.length - 1) * W).toFixed(1) + ' ' + (H - 3 - (x || 0) / mx * (H - 6)).toFixed(1); }).join('');
    return '<svg class="gmsp" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true"><path d="' + d + 'L' + W + ' ' + H + 'L0 ' + H + 'Z" fill="' + renk + '" opacity=".1"/>' +
      '<path d="' + d + '" fill="none" stroke="' + renk + '" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>';
  }
  // büyük gösterge kutusu: { l: ad, v: değer (yazı), alt: açıklama, fark: gmFark çıktısı, spark: [..], renk }
  function gmHero(L) {
    return '<div class="gmhs">' + L.filter(Boolean).map(function (o) {
      return '<div class="gmh" style="--kc:' + o.renk + '"><div class="l">' + h(o.l) + '</div><div class="n">' + h(o.v) + '</div>' +
        '<div class="a">' + (o.fark || '') + (o.alt ? '<span>' + h(o.alt) + '</span>' : '') + '</div>' + (o.spark ? gmSpark(o.spark, o.renk) : '') + '</div>';
    }).join('') + '</div>';
  }
  // geniş ekranda kartlar iki sütuna dizilir (.gmgrid); tablo gibi geniş kartlar iki sütunu da kaplar
  function gmTam(kart) { return kart.replace('class="card pad"', 'class="card pad tam"'); }
  function gmKpis(L) { return '<div class="kpis">' + L.filter(Boolean).map(function (k) { return tgKpi(k[0], k[1], k[2] || '', k[3] || NAVY); }).join('') + '</div>'; }
  // sıralı yatay çubuklar: rows [[ad, değer]]
  function gmYatay(rows, renk, ad, fmt) {
    rows = rows.filter(function (r) { return r[1] > 0; });
    if (!rows.length) return '<div class="small muted">Bu dönemde kayıt yok.</div>';
    return barChart(rows.map(function (r) { return gmAd(r[0]); }), [rows.map(function (r) { return r[1]; })], [renk], [ad], { cr: rows.map(function () { return renk; }), full: true, tip: fmt || num });
  }
  // bir bütünün payları: kalın dilimli çubuk ve altında ad · sayı · pay
  function gmPay(rows, fmt) {
    fmt = fmt || num;
    rows = rows.filter(function (r) { return r[1] > 0; });
    var top = rows.reduce(function (a, r) { return a + r[1]; }, 0);
    if (!top) return '<div class="small muted">Bu dönemde kayıt yok.</div>';
    return '<div class="gmpy">' + rows.map(function (r) { return '<i style="flex:' + r[1] + ';background:' + r[2] + '" title="' + h(r[0] + ': ' + fmt(r[1])) + '"></i>'; }).join('') + '</div><div class="gmpa">' +
      rows.map(function (r) { return '<span><i style="background:' + r[2] + '"></i>' + h(r[0]) + ' <b>' + h(fmt(r[1])) + '</b> <em>' + pct(r[1] / top) + '</em></span>'; }).join('') + '</div>';
  }
  // her satır bir bölge: parçalı yatay çubuk (boyu toplamla, parçaları dağılımla orantılı)
  function gmYigin(L, adlar, renkler, fmt) {
    fmt = fmt || num;
    L = L.map(function (z) { return { kod: z.kod, ad: z.ad, v: z.v, t: z.v.reduce(function (a, x) { return a + (x > 0 ? x : 0); }, 0) }; }).filter(function (z) { return z.t > 0; })
      .sort(function (a, b) { return b.t - a.t || a.ad.localeCompare(b.ad, 'tr'); });
    if (!L.length) return '<div class="small muted">Bu dönemde kayıt yok.</div>';
    var mx = Math.max.apply(null, L.map(function (z) { return z.t; }));
    return '<div class="tgsr-l gmyg">' + L.map(function (z) {
      var ip = adlar.map(function (ad, i) { return ad + ': ' + fmt(z.v[i] || 0); }).join(' · ');
      return '<div class="tgsr" title="' + h(z.ad + ' · ' + ip) + '"' + (z.kod && z.kod !== 'GM' && z.kod !== 'DIGER' ? ' data-act="goto" data-h="/gm/bolge/' + h(z.kod) + '"' : '') + '><b>' + h(z.ad) + '</b><span class="b" style="width:' + (z.t / mx * 100).toFixed(1) + '%">' +
        z.v.map(function (x, i) { return x > 0 ? '<i style="flex:' + x + ';background:' + renkler[i] + '"></i>' : ''; }).join('') + '</span><span class="n">' + h(fmt(z.t)) + '</span></div>';
    }).join('') + '</div>' + (adlar.length > 1 ? '<div class="tgsr-a">' + adlar.map(function (ad, i) { return '<span><i style="background:' + renkler[i] + '"></i>' + h(ad) + '</span>'; }).join('') + '</div>' : '');
  }
  // huni: rows [[ad, sayı]] · ilk satır %100
  function gmHuni(rows) {
    var ilk = rows[0][1] || 0;
    if (!ilk) return '<div class="small muted">Bu dönemde talep yok.</div>';
    return '<div class="gmhn">' + rows.map(function (r, i) {
      var onc = i ? rows[i - 1][1] : null;
      return '<div class="r"><span class="l">' + h(r[0]) + '</span><span class="b"><i style="width:' + Math.max(1.5, r[1] / ilk * 100).toFixed(1) + '%"></i></span><span class="n">' + num(r[1]) + '</span>' +
        '<span class="p">' + (i ? pct(r[1] / ilk) : '') + '</span>' + (i && onc ? '<span class="g">bir önceki adımın ' + pct(r[1] / onc) + '’i</span>' : '') + '</div>';
    }).join('') + '</div>';
  }
  function gmIlerle(v, max, renk, sol, sag) {
    var o = max ? Math.max(0, Math.min(1, v / max)) : 0;
    return '<div class="gmil"><div class="t"><span>' + h(sol) + '</span><b>' + h(sag) + '</b></div><div class="b"><i style="width:' + (o * 100).toFixed(1) + '%;background:' + renk + '"></i></div></div>';
  }
  // çizgi grafiği: sütun grafiğiyle aynı altyapı (genişliğe göre yeniden çizilir, dokununca değerler); boş (null) değer çizgiyi keser
  function cizgiGrafik(labels, series, colors, names, opt) {
    opt = opt || {};
    var id = grfKaydet(function (W2) { return cizgiGrafik(labels, series, colors, names, Object.assign({}, opt, { W: W2 })); }, [labels, series, colors, names, opt]);
    var n = Math.max(1, labels.length), fmt = opt.fmt || function (v) { return v.toLocaleString('tr-TR'); };
    var W = Math.round(Math.max(260, Math.min(1400, opt.W || 340)));
    var FS = W < 420 ? 11 : 12, FL = W < 420 ? 12 : 13, PH = W < 420 ? 150 : W < 700 ? 180 : 220, UST = 9, max = 0, j;
    series.forEach(function (s) { s.forEach(function (v) { if (v > max) max = v; }); });
    var O = guzelOlcek(max, !opt.fmt), tik = [];
    for (j = 0; j <= O.k; j++) tik.push(j * O.adim);
    var tikYazi = tik.map(function (v) { return String(fmt(v)); });
    var pad = Math.ceil(Math.max(12, Math.max.apply(null, tikYazi.map(function (t) { return yaziGen(t, FS); }))) + 9);
    var sag = W - 8, gw = (sag - pad) / n, y0 = UST + PH;
    var yY = function (v) { return y0 - v / O.ust * PH; }, xX = function (i) { return pad + i * gw + gw / 2; };
    var enGenis = Math.max.apply(null, labels.map(function (l) { return yaziGen(S(l), FS); })), sey = Math.max(1, Math.ceil((enGenis + 10) / gw));
    var xAlt = y0 + 7 + FS + 3, leg = [], lx = pad, ly = 0;
    if (names.length > 1) names.forEach(function (nm) { var w = 15 + yaziGen(S(nm), FL) + 16; if (lx + w > sag && lx > pad) { lx = pad; ly++; } leg.push([lx, ly]); lx += w; });
    var HT = Math.ceil(leg.length ? xAlt + 10 + (ly + 1) * (FL + 9) : xAlt + 2);
    var svg = '<svg class="chart" data-grf="' + id + '" data-w="' + W + '" viewBox="0 0 ' + W + ' ' + HT + '" role="img" aria-label="' + h(names.join(', ')) + '">';
    for (var i = 0; i < labels.length; i++) svg += '<rect class="hc" data-i="' + i + '" x="' + (pad + i * gw).toFixed(1) + '" y="' + (UST - 5) + '" width="' + gw.toFixed(1) + '" height="' + (xAlt - UST + 5).toFixed(1) + '"/>';
    svg += grfIzgara(tik, tikYazi, pad, sag, yY, FS) + '<g pointer-events="none" fill="none" stroke-linejoin="round" stroke-linecap="round">';
    series.forEach(function (s, kk) {
      var d = '', acik = false, son = -1;
      s.forEach(function (v, q) { if (v == null) { acik = false; return; } d += (acik ? 'L' : 'M') + xX(q).toFixed(1) + ' ' + yY(v).toFixed(1); acik = true; son = q; });
      if (!d) return;
      svg += '<path d="' + d + '" stroke="' + colors[kk] + '" stroke-width="2"/><circle cx="' + xX(son).toFixed(1) + '" cy="' + yY(s[son]).toFixed(1) + '" r="4" fill="' + colors[kk] + '" stroke="#fff" stroke-width="2"/>';
    });
    svg += '</g><g pointer-events="none">';
    labels.forEach(function (l, q) {
      if ((labels.length - 1 - q) % sey) return;
      var w = yaziGen(S(l), FS), x = Math.max(pad - 4 + w / 2, Math.min(W - 1 - w / 2, xX(q)));
      svg += '<text x="' + x.toFixed(1) + '" y="' + (y0 + 6 + FS) + '" font-size="' + FS + '" text-anchor="middle" fill="#47535F">' + h(S(l)) + '</text>';
    });
    svg += '</g>';
    leg.forEach(function (p, kk) {
      var y = xAlt + 10 + p[1] * (FL + 9);
      svg += '<rect x="' + p[0] + '" y="' + (y + 1) + '" width="10" height="10" rx="2.5" fill="' + (colors[kk] || '#8A8F98') + '"/><text x="' + (p[0] + 15) + '" y="' + (y + 10) + '" font-size="' + FL + '" fill="#47535F">' + h(names[kk]) + '</text>';
    });
    return svg + '</svg>';
  }

  function gmUst(sub, M) {
    var r = gmDonem(), ga = gmAlan(), n = ['es', 'mih', 'mali'].filter(function (a) { return gmDepo[a] && (!ga || a === ga); }).length;
    var donemli = sub !== 'veri' && sub !== 'uyari';
    // birim rolünde yalnız kendi dosyası sayılır
    var o = gBaslik(TG_RENK, I.chart, 'TÜRKİYE GENELİ', (koorMu() ? 'Koordinasyon' : 'Genel Müdürlük') + ' · ' + (ga ? h(GM.AD[ga]) + (n ? '' : ' bekleniyor') : n ? n + ' / 3 Excel dosyası' : 'Excel dosyası bekleniyor') +
      (donemli && n ? ' · ' + h(RP.donemAd(r.from, r.to)) : ''));
    // bölge rollerinde veri yokken yalnız Veri sayfası açıktır: sekme şeridi gösterilmez
    if (n || gmRolu()) o += '<div class="seg">' + GM_SAYFA.filter(function (s) { return erisim('/gm' + (s[0] ? '/' + s[0] : '')); }).map(function (s) {
      var on = s[0] === sub || (sub === 'bolge' && s[0] === 'bolgeler');
      var uy = s[0] === 'uyari' && M ? M.uyari.filter(function (u) { return u.onem === 2; }).length : 0;
      return '<button class="' + (on ? 'on' : '') + '" data-act="goto" data-h="/gm' + (s[0] ? '/' + s[0] : '') + '" data-replace="1">' + h(s[1]) + (uy ? '<span class="c">' + uy + '</span>' : '') + '</button>';
    }).join('') + '</div>';
    if (donemli && n) o += '<div class="chips" style="margin:2px 2px 12px">' + RP.HAZIR.map(function (z) {
      return '<button class="chip' + ((ui.gmHz || 'buyil') === z[0] ? ' on' : '') + '" data-act="gmHz" data-v="' + z[0] + '">' + h(z[1]) + '</button>';
    }).join('') + '</div>';
    return o;
  }
  function gmYok(alan) {
    return '<div class="card pad">' + emptyBox(GM.AD[alan] + ' yüklenmedi', 'Bu sayfa Genel Müdürlüğün “' + GM.AD[alan] + '” Excel dosyasından kurulur.') +
      '<button class="btn pri block" data-act="goto" data-h="/gm/veri">' + I.down + 'Excel dosyasını al</button></div>';
  }
  function gmOncekiYazi(M) { return M.onceki ? 'önceki dönem: ' + RP.donemAd(M.onceki.from, M.onceki.to) + (M.onceki.kismi ? ' (aynı gün sayısı)' : '') : ''; }
  function gmUyariSatir(u, tam) {
    var d = GM_DURUM[u.onem];
    return '<div class="gmu" style="--uc:' + d[0] + '"><span class="s">' + (u.onem === 2 ? I.warn : u.onem === 1 ? I.clock : I.doc) + '</span><div class="grow"><div class="b">' + h(u.baslik) + '</div>' +
      (tam && u.metin ? '<div class="m">' + h(u.metin) + '</div>' : '') +
      (tam && u.bolge && u.bolge.length ? '<div class="bl">' + u.bolge.slice(0, 6).map(function (b) { return '<span' + (b[0] < 18 ? ' data-act="goto" data-h="/gm/bolge/' + h(GM.BOLGE[b[0]].kod) + '"' : '') + '>' + h(GM.BOLGE[b[0]].ad) + ' <b>' + num(b[1]) + '</b></span>'; }).join('') +
        (u.bolge.length > 6 ? '<span class="d">ve ' + (u.bolge.length - 6) + ' bölge daha</span>' : '') + '</div>' : '') +
      '</div><span class="e">' + h(d[1]) + '</span><span class="n">' + (u.alan === 'veri' ? '' : num(u.sayi)) + '</span></div>';
  }

  /* ---- yönetici özeti ---- */
  function gmOzetHtml(M) {
    var E = M.es && M.es.T, Q = M.mih && M.mih.T, F = M.mali && M.mali.T, o = M.on, html = '', son12 = function (a) { return a.slice(-12); };
    html += gmHero([
      E && { l: 'Eşleşme talebi', v: num(E.talep), fark: gmFark(E.talep, o.es && o.es.talep, 1), alt: gmOncekiYazi(M) ? 'önceki döneme göre' : 'bütün kayıtlar', spark: son12(M.seri.es.aylik.talep), renk: GM_S[0] },
      E && { l: 'Numune alımı', v: num(E.aNumune), alt: 'talepten ort. ' + tgGun(E.nSure), fark: gmFark(E.aNumune, o.es && o.es.aNumune, 1), spark: son12(M.seri.es.aylik.numune), renk: GM_S[1] },
      E && { l: 'DTL’ye teslim', v: num(E.aDtl), alt: 'alımdan ort. ' + tgGun(E.atSure), fark: gmFark(E.aDtl, o.es && o.es.aDtl, 1), spark: son12(M.seri.es.aylik.dtl), renk: GM_S[2] },
      Q && { l: 'Toplanan ürün', v: num(Q.top), alt: 'yurt içi ' + num(Q.topYI) + ' · yurt dışı ' + num(Q.topYD), fark: gmFark(Q.top, o.mih && o.mih.top, 1),
        spark: son12(M.seri.mih.aylik.topYI.map(function (v, i) { return v + M.seri.mih.aylik.topYD[i]; })), renk: GM_S[0] },
      Q && { l: 'Sağlık kontrolü', v: num(Q.sk), alt: 'uygun bulunan ' + pct(Q.uygunOran), fark: gmFark(Q.sk, o.mih && o.mih.sk, 1), spark: son12(M.seri.mih.aylik.sk), renk: GM_S[1] },
      F && { l: 'Toplam gider', v: gmTL(F.toplam), alt: Q && Q.top ? 'nakil başına ' + gmTL(F.toplam / Q.top) : 'kazanım, mihmandarlık, ürün taşıma', fark: gmFark(F.toplam, o.mali && o.mali.toplam, 0),
        spark: M.seri.mali.ay.map(function (a) { return a[0] + a[1] + a[2] + a[3]; }), renk: GM_S[2] }]);
    if (gmOncekiYazi(M)) html += '<div class="note" style="margin:-2px 4px 10px">Oklar ' + h(gmOncekiYazi(M)) + ' ile karşılaştırır.</div>';
    // dikkat gerektirenler
    var U = M.uyari.filter(function (u) { return u.onem >= 1; }).slice(0, 4);
    if (U.length) html += '<div class="card pad"><h2>Dikkat gerektirenler</h2>' + U.map(function (u) { return gmUyariSatir(u, false); }).join('') +
      '<button class="btn sm" style="margin-top:10px" data-act="goto" data-h="/gm/uyari">Bütün uyarılar (' + M.uyari.length + ')</button></div>';
    if (M.mih) html += tgKart('Süreç hunisi · talepten toplamaya', gmHuni([['Talep (tüm süreç)', M.mih.huni.talep], ['Sağlık kontrolüne gitti', M.mih.huni.sk], ['Uygun bulundu', M.mih.huni.uygun], ['Ürün toplandı', M.mih.huni.top]]),
      'Dönemde talebi gelen süreçlerin bugünkü durumu.' + (M.mih.huni.suruyor ? ' ' + num(M.mih.huni.suruyor) + ' sürecin toplaması ileri tarihte planlı.' : ''));
    if (M.es) html += tgKart('Eşleşme · son 24 ay', cizgiGrafik(M.seri.es.aylik.ad, [M.seri.es.aylik.talep, M.seri.es.aylik.numune, M.seri.es.aylik.dtl], GM_S, ['Talep', 'Numune alımı', 'DTL teslimi']),
      'Her olay kendi tarihinin ayına yazılır (talep tarihi, numune alım tarihi, teslim tarihi).');
    if (M.mih) html += tgKart('Ürün toplama · son 12 ay', barChart(son12(M.seri.mih.aylik.ad), [son12(M.seri.mih.aylik.topYI), son12(M.seri.mih.aylik.topYD)], [GM_S[0], GM_S[1]], ['Yurt içi', 'Yurt dışı'], { stack: true, full: true }));
    if (M.mali && M.mali.butce) html += gmButceKart(M.mali.butce);
    // bölgeler
    var B = M.bolgeler.slice(0, 18).filter(function (b) { return b.veri; });
    if (M.es) html += tgKart('Bölgelere göre eşleşme talebi', gmYigin(B.map(function (b) { return { kod: b.kod, ad: b.ad, v: [b.es.nAlindi, b.es.nBekliyor, b.es.nAlinmadi] }; }), ['Numune alındı', 'Bekliyor', 'Alınmadı'], [GM_S[0], GM_S[1], GM_GRI]),
      'Bölge: bağışta bulunulan KHBM. Satıra dokununca bölgenin ayrıntısı açılır.');
    html += '<div class="btns rpgo"><button class="btn pri" data-act="goto" data-h="/gm/bolgeler">' + I.grid + 'Bölge karnesi</button><button class="btn pdfbtn" data-act="gmPdf">' + I.doc + 'Yönetici raporu (PDF)</button></div>';
    return html;
  }
  function gmButceKart(Bt) {
    var html = '';
    if (Bt.butce) html += gmIlerle(Bt.gider || 0, Bt.butce, Bt.gider > Bt.butce ? GM_DURUM[2][0] : GM_S[0], 'Gider / yıl bütçesi', tl(Bt.gider) + ' / ' + tl(Bt.butce) + ' · ' + pct((Bt.gider || 0) / Bt.butce));
    if (Bt.butce && Bt.gelir != null) html += gmIlerle(Bt.gelir, Bt.butce, GM_S[1], 'Tahsil edilen gelir', tl(Bt.gelir) + ' · ' + pct(Bt.gelir / Bt.butce));
    if (Bt.tupHedef) html += gmIlerle(Bt.tupTeslim || 0, Bt.tupHedef, GM_S[2], 'Teslim edilen tüp / yıl hedefi', num(Bt.tupTeslim || 0) + ' / ' + num(Bt.tupHedef) + ' · ' + pct((Bt.tupTeslim || 0) / Bt.tupHedef));
    html += gmKpis([[gmTL(Bt.durum), 'Gelir – gider farkı', Bt.durum != null && Bt.durum < 0 ? 'gider geliri aştı' : '', Bt.durum != null && Bt.durum < 0 ? GM_DURUM[2][0] : GM_IYI],
      Bt.beklenen != null && [gmTL(Bt.beklenen), 'Bakanlıktan beklenen', '', NAVY], Bt.dilim.length ? [num(Bt.dilim.length), 'Tahsilat dilimi', 'son: ' + DT.fmt(Bt.dilim[Bt.dilim.length - 1].tarih), NAVY] : null]);
    return tgKart((Bt.yil || '') + ' bütçesi', html, (Bt.birim != null ? 'Tüp başı bedel ' + tl(Bt.birim, true) + '. ' : '') + 'Mali İşler dosyasının Gelir-Gider Raporu sayfasından; seçili dönemden bağımsızdır.');
  }


  /* ---- 18 bölgenin haritası (js/harita.js · DT_HARITA) ----
   * Üç boyutlu görünüm SVG ile kurulur: bölgeler hafif yatırılmış düzlemde, altlarında koyu yan yüzler ve yer gölgesi; fareyle
   * üzerine gelinen bölge yükselir. Bölgeye ya da merkezindeki iğneye dokununca bölge açılır (#/gm/bolge/KOD). Renkler bölgeyi
   * (Kızılay bölge haritasındaki gibi) ya da seçilen ölçütü gösterir; iğnenin rengi ve işareti bölgenin uyarı durumudur. */
  var GM_HRENK = { ABKM: '#9FD4EE', KMBKM: '#F3C9A2', BKBKM: '#CFC9EC', GMBKM: '#BFE384', BANBKM: '#DCC768', EBKM: '#F2B3D3', GEBKM: '#86BBC6', BAKBKM: '#F5A28F', OABKM: '#C9C4B5', IABKM: '#D09CB4',
    OKBKM: '#88BCC7', DKBKM: '#E9CB58', DANBKM: '#C1C576', GDBKM: '#DBAC94', GABKM: '#C4BBEC', GBABKM: '#8ABAC5', DAKBKM: '#FAB0BC', OAKBKM: '#95BDE2' };
  // etiketin yeri: ağırlık merkezinden kayma [dx, dy]; üçüncü değer 1 ise etiket bölgenin dışındadır (çizgiyle bağlanır)
  var GM_HETIKET = { KMBKM: [58, -52, 1], ABKM: [-24, -8], BKBKM: [34, 6], GMBKM: [-22, 12], OAKBKM: [-30, -2], EBKM: [16, -6], OABKM: [-6, 34], OKBKM: [-4, 22], DKBKM: [-44, 10], DAKBKM: [30, 14] };
  var GM_HIGNE = { ABKM: -24, KMBKM: 24 };   // yan yana iki merkez (İstanbul): iğneler ayrı yana yatık
  function gmKoyu(hex, o) {
    var n = parseInt(hex.slice(1), 16), k = [n >> 16, (n >> 8) & 255, n & 255], t = [23, 50, 90];
    return '#' + k.map(function (v, i) { v = Math.round(v * (1 - o) + t[i] * o); return (v < 16 ? '0' : '') + v.toString(16); }).join('');
  }
  var gmKodBolge = null;
  function gmBolgeKod(kod) {
    if (!gmKodBolge) { gmKodBolge = {}; GM.BOLGE.slice(0, 18).forEach(function (b) { gmKodBolge[b.kod] = b; }); }
    return gmKodBolge[kod] || null;
  }
  function gmMerkezIl(kod) { var m = DT.MERKEZLER.filter(function (r) { return r[2] === kod; })[0]; return m && m[3] ? DT.ilBaslik(m[3]) : ''; }
  // bölgenin açık uyarıları: { KOD: { k: kritik, d: dikkat } } (veri denetimi uyarıları sayılmaz)
  function gmBolgeDurum(M) {
    var o = {};
    if (M) M.uyari.forEach(function (u) {
      if (u.onem < 1 || u.alan === 'veri' || u.kalite || !u.bolge) return;
      u.bolge.forEach(function (b) { if (b[0] >= 18) return; var k = GM.BOLGE[b[0]].kod; o[k] = o[k] || { k: 0, d: 0 }; o[k][u.onem === 2 ? 'k' : 'd'] += b[1]; });
    });
    return o;
  }
  // sec: GM_OLCU satırı (ölçüte göre renk) ya da null (bölge renkleri)
  function gmHarita(M, sec) {
    var H = window.DT_HARITA;
    if (!H || !window.GM) return '';
    var SQ = 0.86, DR = 15, UST = 50, W = H.gen, HT = Math.round(H.yuk * SQ + UST + DR + 18), yy = function (y) { return y * SQ + UST; };
    var kodlar = Object.keys(H.bolge).sort(function (a, b) { return H.bolge[a].c[1] - H.bolge[b].c[1]; });   // kuzeyden güneye: yükselen bölge kuzey komşusunun üstünde kalır
    var durum = gmBolgeDurum(M), deger = {}, renk = {}, sirali = [];
    kodlar.forEach(function (k) {
      var b = M && sec ? M.bolgeler[gmBolgeKod(k).i] : null, v = b ? sec[3](b) : null;
      deger[k] = v != null && v > 0 ? v : null;
      if (deger[k] != null) sirali.push(deger[k]);
    });
    sirali.sort(function (a, b) { return a - b; });
    kodlar.forEach(function (k) {
      if (!sec) { renk[k] = GM_HRENK[k]; return; }
      if (deger[k] == null) { renk[k] = '#E7EAF0'; return; }
      var i = 0; while (i < sirali.length - 1 && sirali[i] < deger[k]) i++;
      renk[k] = ['#DCE8FF', '#BCD2FF', '#94B6FA', '#6C97F0', '#4479E4'][Math.min(4, Math.floor(i / sirali.length * 5))];
    });
    var dy = (DR * 10 / SQ), svg = '<svg class="gmhr" viewBox="0 0 ' + W + ' ' + HT + '" role="img" aria-label="Türkiye haritası: 18 bölge kan merkezi. Bölgeler aşağıda liste olarak da vardır.">';
    svg += '<defs>' + kodlar.map(function (k) { return '<path id="hb' + k + '" d="' + H.bolge[k].d + '"/>'; }).join('') +
      '<filter id="hbgolge" x="-10%" y="-20%" width="120%" height="150%"><feGaussianBlur stdDeviation="70"/></filter>' +
      '<linearGradient id="hbisik" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#17325A" stop-opacity=".10"/></linearGradient></defs>';
    svg += '<g transform="translate(0,' + UST + ') scale(0.1,' + (0.1 * SQ).toFixed(4) + ')">';
    // yer gölgesi
    svg += '<g filter="url(#hbgolge)" opacity=".30" transform="translate(40,' + (dy + 150).toFixed(0) + ')" fill="#0B1F3A">' + kodlar.map(function (k) { return '<use href="#hb' + k + '"/>'; }).join('') + '</g>';
    // yan yüzler: aşağı kaydırılmış koyu kopyalar
    svg += '<g stroke-linejoin="round" stroke-width="16">' + kodlar.map(function (k) {
      var c = gmKoyu(renk[k], 0.42);
      return [1, 0.66, 0.33].map(function (j) { return '<use href="#hb' + k + '" transform="translate(0,' + (dy * j).toFixed(0) + ')" fill="' + c + '" stroke="' + c + '"/>'; }).join('');
    }).join('') + '</g>';
    // üst yüzler
    svg += kodlar.map(function (k) {
      var b = gmBolgeKod(k), o = H.bolge[k], ip = b.tam + (deger[k] != null ? ' · ' + sec[1] + ': ' + sec[4](deger[k]) : '') + (o.il.length ? ' · ' + o.il.join(', ') : '');
      return '<g class="hb" data-act="goto" data-h="/gm/bolge/' + k + '"><title>' + h(ip) + '</title><use href="#hb' + k + '" fill="' + renk[k] + '" stroke="#fff" stroke-width="10" stroke-linejoin="round"/>' +
        '<use href="#hb' + k + '" fill="url(#hbisik)" pointer-events="none"/>' + (o.i ? '<path d="' + o.i + '" fill="none" stroke="#fff" stroke-opacity=".72" stroke-width="5" stroke-linejoin="round" pointer-events="none"/>' : '') + '</g>';
    }).join('') + '</g>';
    // etiketler
    svg += '<g class="hl" pointer-events="none" text-anchor="middle">' + kodlar.map(function (k) {
      var o = H.bolge[k], e = GM_HETIKET[k], x = o.c[0] + (e ? e[0] : 0), y = yy(o.c[1]) + (e ? e[1] : 0), ad = gmBolgeKod(k).ad.split(' '), st = [];
      if (ad.length >= 3) st = [ad.slice(0, 2).join(' '), ad.slice(2).join(' ')]; else st = ad;
      if (deger[k] != null) st = st.concat([sec[4](deger[k])]);
      var y0 = y - (st.length - 1) * 7.5;
      // elle yer verilmemişse ve etiket merkez iğnesiyle çakışıyorsa: iğne bölgenin güneyindeyse etiket iğnenin üstüne, değilse altına
      if (!e) {
        var gen = Math.max.apply(null, st.map(function (t) { return t.length; })) * 7.6 / 2, px0 = o.m[0], py0 = yy(o.m[1]);
        if (x - gen < px0 + 14 && x + gen > px0 - 14 && y0 - 12 < py0 + 4 && y0 + (st.length - 1) * 15 + 4 > py0 - 35) {
          x = px0;
          y0 = o.m[1] > o.c[1] + 8 ? py0 - 40 - (st.length - 1) * 15 : py0 + 17;
          y = y0 + (st.length - 1) * 7.5;
        }
      }
      e = e || [0, 0];
      var cizgi = e[2] ? '<line x1="' + o.c[0].toFixed(1) + '" y1="' + yy(o.c[1]).toFixed(1) + '" x2="' + x.toFixed(1) + '" y2="' + (y + st.length * 7.5).toFixed(1) + '" stroke="#17325A" stroke-width="1.2"/>' : '';
      return cizgi + '<text x="' + x.toFixed(1) + '" y="' + y0.toFixed(1) + '">' + st.map(function (t, q) {
        return '<tspan x="' + x.toFixed(1) + '"' + (q ? ' dy="15"' : '') + (deger[k] != null && q === st.length - 1 ? ' class="v"' : '') + '>' + h(t) + '</tspan>';
      }).join('') + '</text>';
    }).join('') + '</g>';
    // merkez iğneleri (durum rengi ve işaretiyle)
    svg += kodlar.map(function (k) {
      var o = H.bolge[k], d = durum[k], x = o.m[0], y = yy(o.m[1]), aci = GM_HIGNE[k] || 0;
      var c = !M ? '#C8102E' : d && d.k ? GM_DURUM[2][0] : d && d.d ? GM_DURUM[1][0] : GM_IYI, isaret = !M ? '' : d && d.k ? '!' : d && d.d ? '•' : '✓';
      return '<g class="hi" data-act="goto" data-h="/gm/bolge/' + k + '" transform="translate(' + x.toFixed(1) + ',' + y.toFixed(1) + ')"><title>' + h(gmBolgeKod(k).tam + (gmMerkezIl(k) ? ' · ' + gmMerkezIl(k) : '')) + '</title>' +
        '<ellipse cx="0" cy="1" rx="6" ry="2.4" fill="#0B1F3A" opacity=".35"/><g transform="rotate(' + aci + ')"><circle cx="0" cy="-21" r="17" fill="#fff" fill-opacity="0"/>' +
        '<path d="M0 0C-7.5-10-11-14.5-11-20.5a11 11 0 1 1 22 0C11-14.5 7.5-10 0 0z" fill="' + c + '" stroke="#fff" stroke-width="1.6"/><circle cx="0" cy="-20.5" r="5.6" fill="#fff"/>' +
        (isaret ? '<text x="0" y="-17.2" text-anchor="middle" font-size="9.5" font-weight="800" fill="' + c + '" transform="rotate(' + (-aci) + ' 0 -20.5)">' + isaret + '</text>' : '') + '</g></g>';
    }).join('');
    svg += '</svg>';
    // açıklama
    var acik = '';
    if (sec && sirali.length) acik = '<div class="gmha"><span>' + h(sec[1]) + ':</span><span>' + h(sec[4](sirali[0])) + '</span><i style="background:#DCE8FF"></i><i style="background:#BCD2FF"></i><i style="background:#94B6FA"></i><i style="background:#6C97F0"></i><i style="background:#4479E4"></i><span>' + h(sec[4](sirali[sirali.length - 1])) + '</span></div>';
    if (M) acik += '<div class="gmha"><span>İğne:</span><span><b style="color:' + GM_DURUM[2][0] + '">!</b> kritik uyarı</span><span><b style="color:' + GM_DURUM[1][0] + '">•</b> dikkat</span><span><b style="color:' + GM_IYI + '">✓</b> açık uyarı yok</span></div>';
    return '<div class="card gmhc"><div class="tscroll gmhk"><div class="gmhi">' + svg + '</div></div>' + acik +
      '<div class="note gmhn">Bölgeye ya da merkezindeki iğneye dokununca o bölge açılır.<span class="dar"> Haritayı yana kaydırabilirsiniz.</span></div></div>';
  }
  // bölge listesi: haritanın altında, dokunmak için (küçük bölgeler ve ekran okuyucu için de)
  function gmBolgeListe(M, sec) {
    var H = window.DT_HARITA, durum = gmBolgeDurum(M);
    return '<div class="gmbl">' + GM.BOLGE.slice(0, 18).map(function (b) {
      var d = durum[b.kod], il = H && H.bolge[b.kod] ? H.bolge[b.kod].il.length : 0, mb = M ? M.bolgeler[b.i] : null, v = mb && sec ? sec[3](mb) : null;
      return '<button class="gmb" data-act="goto" data-h="/gm/bolge/' + b.kod + '"><i style="background:' + GM_HRENK[b.kod] + '"></i><span class="grow"><b>' + h(b.ad) + '</b><small>' + h([gmMerkezIl(b.kod), il ? il + ' il' : ''].filter(Boolean).join(' · ')) + '</small></span>' +
        (v != null ? '<span class="v">' + h(sec[4](v)) + '</span>' : '') +
        (M ? d && d.k ? '<span class="u" style="--uc:' + GM_DURUM[2][0] + '">! ' + num(d.k) + '</span>' : d && d.d ? '<span class="u" style="--uc:' + GM_DURUM[1][0] + '">• ' + num(d.d) + '</span>' : '<span class="u" style="--uc:' + GM_IYI + '">✓</span>' : '') + '</button>';
    }).join('') + '</div>';
  }
  // Koordinasyon Birimi ana sayfası: 18 bölgenin haritasına giriş (küçük harita görünümüyle)
  function gmAnaHarita() {
    var H = window.DT_HARITA, M = null, canli = '';
    if (gmVar()) try { M = gmModel(); } catch (e) { M = null; }
    if (M) { var kr = M.uyari.filter(function (u) { return u.onem === 2 && u.alan !== 'veri'; }).reduce(function (a, u) { return a + u.sayi; }, 0); canli = (kr ? num(kr) + ' kritik uyarı' : 'Kritik uyarı yok') + (M.es ? ' · ' + num(M.es.T.bekleyen) + ' bekleyen numune' : M.mih ? ' · ' + num(M.mih.T.plan30) + ' planlı toplama' : ''); }
    else canli = gmDepo === null ? 'Yükleniyor…' : 'Sayılar için Genel Müdürlük Excel dosyalarını alın';
    var mini = H ? '<svg class="mini" viewBox="0 0 ' + H.gen + ' ' + H.yuk + '" aria-hidden="true"><g transform="scale(0.1)" stroke="#fff" stroke-width="12" stroke-linejoin="round">' +
      Object.keys(H.bolge).map(function (k) { return '<path d="' + H.bolge[k].d + '" fill="' + GM_HRENK[k] + '"/>'; }).join('') + '</g></svg>' : '';
    return '<div class="anabtns"><button class="anabtn gmah" style="' + renkStil(TG_RENK) + '" data-act="goto" data-h="/gm/bolgeler"><span class="ai">' + I.grid + '</span>' +
      '<span class="grow"><span class="gt">18 BÖLGE</span><span class="gs">Türkiye haritası: bölgeye girin, durumuna bakın</span><span class="gc">' + h(canli) + '</span></span>' + mini + '</button></div>';
  }

  /* ---- bölgeler: harita, sıralama, karne ---- */
  var GM_OLCU = [
    ['talep', 'Eşleşme talebi', 'es', function (b) { return b.es.talep; }, num, 0], ['nOran', 'Numune alma oranı', 'es', function (b) { return b.es.nOran; }, pct, 1],
    ['dtlOran', 'DTL teslim oranı', 'es', function (b) { return b.es.dtlOran; }, pct, 1], ['vazOran', 'Vazgeçme oranı', 'es', function (b) { return b.es.vazOran; }, pct, -1],
    ['nSure', 'Numune alım süresi (gün)', 'es', function (b) { return b.es.nSure; }, function (v) { return gmOnd(v); }, -1], ['bekleyen', 'Bekleyen numune', 'es', function (b) { return b.es.bekleyen; }, num, -1],
    ['top', 'Toplanan ürün', 'mih', function (b) { return b.mih.top; }, num, 0], ['uygun', 'Uygun bulunma oranı', 'mih', function (b) { return b.mih.uygunOran; }, pct, 1],
    ['tasima', 'Ürün taşıma', 'mih', function (b) { return b.mih.tasima; }, num, 0], ['gider', 'Toplam gider', 'mali', function (b) { return b.mali.toplam; }, gmTL, 0],
    ['topBasi', 'Ürün başına mihmandarlık gideri', 'mali', function (b) { return b.mih ? b.topBasi : null; }, gmTL, -1]];
  function gmOlculer(M) { return GM_OLCU.filter(function (o) { return M.var[o[2]]; }); }
  function gmBolgelerHtml(M) {
    var O = M ? gmOlculer(M) : [], sec = O.filter(function (o) { return o[0] === ui.gmOlcu; })[0] || null, B = M ? M.bolgeler.slice(0, 18) : [];
    var html = gmHarita(M, sec);
    if (M) html += '<div class="lbl" style="margin:2px 4px 6px">Haritayı ve listeyi şuna göre göster</div><div class="chips" style="margin:0 2px 10px"><button class="chip' + (!sec ? ' on' : '') + '" data-act="gmOlcu" data-v="">Bölgeler</button>' +
      O.map(function (o) { return '<button class="chip' + (o === sec ? ' on' : '') + '" data-act="gmOlcu" data-v="' + o[0] + '">' + h(o[1]) + '</button>'; }).join('') + '</div>';
    html += gmBolgeListe(M, sec);
    if (!M) return html + '<div class="card pad"><div class="small muted" style="margin-bottom:10px">Bölgelerin sayıları (eşleşme, mihmandarlık, gider, uyarılar) Genel Müdürlük Excel dosyaları alınınca gelir.</div>' +
      '<button class="btn pri block" data-act="goto" data-h="/gm/veri">' + I.down + 'Excel dosyası al</button></div>';
    if (sec) {
      var L = B.map(function (b) { return [b.ad, sec[3](b)]; }).filter(function (r) { return r[1] != null && r[1] > 0; }).sort(function (a, b) { return b[1] - a[1]; });
      html += tgKart(sec[1], gmYatay(L, GM_S[0], sec[1], sec[4]), sec[5] > 0 ? 'Yüksek olması iyidir.' : sec[5] < 0 ? 'Düşük olması iyidir.' : '');
    }
    // ısı tablosu: sütun içinde beşte birlik dilimler, koyu = yüksek
    var kol = O.map(function (o) {
      var v = B.map(function (b) { return o[3](b); }).filter(function (x) { return x != null && x > 0; }).sort(function (a, b) { return a - b; });
      return { o: o, v: v };
    });
    var ton = function (k, x) { if (x == null || !(x > 0) || !k.v.length) return ''; var i = 0; while (i < k.v.length - 1 && k.v[i] < x) i++; return GM_ISI[Math.min(4, Math.floor(i / k.v.length * 5))]; };
    var kisa = { talep: 'Talep', nOran: 'Numune %', dtlOran: 'DTL %', vazOran: 'Vazg. %', nSure: 'Num. gün', bekleyen: 'Bekleyen', top: 'Toplanan', uygun: 'Uygun %', tasima: 'Taşıma', gider: 'Gider', topBasi: 'Ürün başı' };
    var satir = function (b, tot) {
      return '<tr' + (tot ? ' class="tot"' : ' class="tik" data-act="goto" data-h="/gm/bolge/' + h(b.kod) + '"') + '><td><b>' + h(b.ad) + '</b></td>' + kol.map(function (k) {
        var x = k.o[3](b), bg = tot ? '' : ton(k, x);
        return '<td' + (bg ? ' style="background:' + bg + '"' : '') + '>' + h(x == null ? '–' : k.o[4](x)) + '</td>';
      }).join('') + '</tr>';
    };
    var T = { ad: 'Türkiye', kod: '', es: M.es && M.es.T, mih: M.mih && M.mih.T, mali: M.mali && M.mali.T };
    T.topBasi = T.mali && T.mih && T.mih.top ? T.mali.fonk[1] / T.mih.top : null;
    html += tgKart('Bölge karnesi', '<div class="tscroll"><table class="t tgt gmkr"><tr><th>Bölge</th>' + kol.map(function (k) { return '<th title="' + h(k.o[1]) + '">' + h(kisa[k.o[0]]) + (k.o[5] < 0 ? ' ↓' : '') + '</th>'; }).join('') + '</tr>' +
      B.filter(function (b) { return b.veri; }).map(function (b) { return satir(b); }).join('') + satir(T, true) + '</table></div>',
      'Hücre rengi sütun içindeki sırayı gösterir: koyu mavi yüksek değerdir. ↓ işaretli sütunlarda düşük değer iyidir. Satıra dokununca bölgenin ayrıntısı açılır.' +
      (M.mali ? ' Kan Hizmetleri (Genel Müdürlük) gideri bölgelere dağıtılmaz: ' + gmTL(M.bolgeler[GM.B_GM].mali.toplam) + '.' : ''));
    return html;
  }
  function gmSira(M, o, b) {
    var L = M.bolgeler.slice(0, 18).map(function (x) { return [x.kod, o[3](x)]; }).filter(function (r) { return r[1] != null && r[1] > 0; }).sort(function (a, c) { return c[1] - a[1]; });
    for (var i = 0; i < L.length; i++) if (L[i][0] === b.kod) return (i + 1) + '. / ' + L.length;
    return '';
  }
  function gmBolgeHtml(M, kod) {
    var bg = gmBolgeKod(kod);
    if (!bg) return '<div class="card pad">' + emptyBox('Bölge bulunamadı', kod) + '</div>';
    var H = window.DT_HARITA, hb = H && H.bolge[kod], b = M ? M.bolgeler[bg.i] : { i: bg.i, kod: kod, ad: bg.ad, tam: bg.tam }, il = gmMerkezIl(kod);
    var pk = tgData ? tgPaketler().filter(function (p) { return p.merkez && p.merkez.kod === kod; })[0] : null, dr = gmBolgeDurum(M)[kod];
    var html = '<div class="gmbb" style="--kc:' + GM_HRENK[kod] + '"><div class="ad">' + h(bg.tam) + '</div><div class="alt">' + h([il ? 'Merkez: ' + il : '', hb ? hb.il.length + ' il' : ''].filter(Boolean).join(' · ')) + '</div>' +
      (hb ? '<div class="il">' + hb.il.map(function (x) { return '<span>' + h(x) + '</span>'; }).join('') + '</div>' : '') +
      (M ? '<div class="dr">' + (dr && dr.k ? '<span style="--uc:' + GM_DURUM[2][0] + '">! ' + num(dr.k) + ' kritik uyarı</span>' : '') + (dr && dr.d ? '<span style="--uc:' + GM_DURUM[1][0] + '">• ' + num(dr.d) + ' dikkat</span>' : '') +
        (!dr ? '<span style="--uc:' + GM_IYI + '">✓ Açık uyarı yok</span>' : '') + '</div>' : '') + '</div>';
    html += '<div class="card pad tam"><h2>Bölgenin kendi uygulamasından</h2>' + (pk ? '<div class="small" style="margin-bottom:10px">Son paket: <b>' + h(S(pk.olusturma).slice(0, 10).split('-').reverse().join('.')) + '</b>. Günlük işleyiş (donör süreci, görevler, harcama) bölge paketindedir.</div>' +
      '<button class="btn pri block" data-act="goto" data-h="/turkiye/merkez/' + h(kod) + '">' + I.open + 'Bölgenin günlük işleyişini aç</button>' :
      '<div class="small muted">Bu bölgeden paket gelmedi. Bölge, Donör Takip’te merkez paketini ortak klasöre yazınca ya da paylaşınca günlük işleyişi (donör süreci, görevler, harcama) burada açılır.</div>' +
      '<button class="btn sm" style="margin-top:10px" data-act="goto" data-h="/turkiye/veri">Bölge paketleri</button>') + '</div>';
    if (!M) return html + '<div class="card pad tam"><div class="small muted" style="margin-bottom:10px">Bölgenin eşleşme, mihmandarlık ve gider sayıları Genel Müdürlük Excel dosyaları alınınca gelir.</div>' +
      '<button class="btn pri block" data-act="goto" data-h="/gm/veri">' + I.down + 'Excel dosyası al</button></div>';
    var olcu = function (k) { return GM_OLCU.filter(function (o) { return o[0] === k; })[0]; };
    var E = b.es, Q = b.mih, F = b.mali, TE = M.es && M.es.T, TQ = M.mih && M.mih.T;
    var kp = function (k, renk, alt) { var o = olcu(k), v = o[3](b), s2 = gmSira(M, o, b); return [v == null ? '–' : o[4](v), o[1], [s2 ? 'sıra ' + s2 : '', alt || ''].filter(Boolean).join(' · '), renk]; };
    if (E) {
      html += gmKpis([kp('talep', GM_S[0], 'Türkiye’nin ' + pct(TE.talep ? E.talep / TE.talep : null) + '’i'), kp('nOran', GM_S[1], 'Türkiye ' + pct(TE.nOran)), kp('dtlOran', GM_S[2], 'Türkiye ' + pct(TE.dtlOran)),
        kp('vazOran', NAVY, 'Türkiye ' + pct(TE.vazOran)), kp('nSure', NAVY, 'Türkiye ' + gmOnd(TE.nSure)), kp('bekleyen', E.bekleyen ? GM_DURUM[1][0] : NAVY, 'numune ' + E.bekN + ' · teslim ' + E.bekT)]);
      html += tgKart('Eşleşme · son durum', gmPay([['Nakil', E.nakil, GM_IYI], ['Rezerve', E.rezerve, GM_S[1]], ['Serbest', E.serbest, GM_S[0]], ['Sonuç girilmemiş', E.sonucYok, GM_GRI],
        ['Sistem inaktivasyonu', E.sInak + E.bInak, '#64748B'], ['Vazgeçme / iptal', E.vazTop, GM_DURUM[1][0]], ['Bekleyen', E.bekleyen, GM_S[2]]]),
        'Devir: bu bölgeden başka bölgeye ' + num(E.devirGiden) + ', başka bölgeden bu bölgeye ' + num(E.devirGelen) + ' kayıt.');
    }
    if (Q) {
      html += gmKpis([[num(Q.talep), 'Mihmandarlık talebi', '', GM_S[0]], [num(Q.sk), 'Sağlık kontrolü', 'uygun ' + pct(Q.uygunOran) + ' · Türkiye ' + pct(TQ.uygunOran), GM_S[1]],
        kp('top', GM_S[0], 'yurt içi ' + Q.topYI + ' · yurt dışı ' + Q.topYD), [num(Q.topIptal), 'İptal edilen toplama planı', pct(Q.topIptalOran), NAVY],
        kp('tasima', GM_S[2], 'hava ' + Q.hava + ' · kara ' + Q.kara), [num(Q.kurye), 'Taşımaya çıkan kurye', Q.kurye ? 'kurye başına ' + gmOnd(Q.tasima * 2 / Q.kurye) + ' görev' : '', NAVY],
        [tgGun(Q.talepTop), 'Talepten toplamaya', 'Türkiye ' + tgGun(TQ.talepTop), NAVY], [num(Q.plan30), 'Önümüzdeki 30 gün', 'planlı toplama', GM_S[1]]]);
    }
    if (F) {
      html += tgKart('Gider · ' + gmTL(F.toplam), gmPay(F.fonk.map(function (v, i) { return [GM_FONK[i], v, GM_FRENK[i]]; }), tl) +
        gmKpis([[gmTL(F.bagisci), 'Bağışçı gideri', num(F.bagisciSayi) + ' bağışçı · kişi başı ' + gmTL(F.bagisciBasi), GM_S[1]], [gmTL(F.personel), 'Personel ve hizmet gideri', '', NAVY],
          b.topBasi != null && [gmTL(b.topBasi), 'Ürün başına mihmandarlık gideri', 'sıra ' + gmSira(M, olcu('topBasi'), b), NAVY], b.tasBasi != null && [gmTL(b.tasBasi), 'Taşıma başına gider', '', NAVY],
          F.gun ? [num(F.gun), 'Konaklama günü', 'refakatçili ' + F.refVar, NAVY] : null]));
    }
    var bek = GM.esBekleyen(gmDepo, today, b.i).slice(0, 25);
    if (bek.length) html += gmTam(tgKart('En uzun bekleyen numuneler', gmBekTablo(bek, false), 'Bugüne göre; dönem seçiminden bağımsızdır.'));
    var pl = GM.mihPlan(gmDepo, today, 30, b.i);
    if (pl.length) html += gmTam(tgKart('Önümüzdeki 30 günde planlı toplamalar', gmPlanTablo(pl, false)));
    return html;
  }
  function gmPlanTablo(L, bolgeli) {
    return '<table class="t gmls"><tr><th>Toplama</th><th>Toplama merkezi</th><th>Gideceği yer</th></tr>' + L.map(function (r) {
      return '<tr><td><b>' + h(DT.fmt(r.top)) + '</b><div class="small muted">' + h(r.barkod) + '</div></td><td>' + h(gmAd(r.merkez)) + (bolgeli ? '<div class="small muted">' + h(r.bolge >= 0 ? GM.BOLGE[r.bolge].ad : '') + '</div>' : '') + '</td><td>' + h(gmAd(r.nmil)) + '</td></tr>';
    }).join('') + '</table>';
  }
  function gmBekTablo(L, bolgeli) {
    return '<table class="t gmls"><tr><th>Bağışçı barkodu</th>' + (bolgeli ? '<th>Bölge</th>' : '') + '<th>Talep</th><th>Bekleme</th></tr>' + L.map(function (r) {
      return '<tr><td>' + h(r.unit) + '<div class="small muted">' + h(r.tur) + '</div></td>' + (bolgeli ? '<td>' + h(r.bolge >= 0 ? GM.BOLGE[r.bolge].ad : '') + '</td>' : '') + '<td>' + h(DT.fmt(r.talep)) + '</td><td><b>' + num(r.gun) + ' gün</b></td></tr>';
    }).join('') + '</table>';
  }

  /* ---- eşleşme ---- */
  function gmEslesmeHtml(M) {
    if (!M.es) return gmYok('es');
    var E = M.es.T, o = M.on.es, Sr = M.seri.es, B = M.bolgeler.slice(0, 18).filter(function (b) { return b.es.talep; });
    var html = gmHero([{ l: 'Eşleşme talebi', v: num(E.talep), fark: gmFark(E.talep, o && o.talep, 1), alt: 'T.C. ' + num(E.hTC) + ' · yurt dışı ' + num(E.hYD) + (E.hST ? ' · sağlık turizmi ' + num(E.hST) : ''), renk: GM_S[0] },
      { l: 'Numune alımı', v: num(E.aNumune), fark: gmFark(E.aNumune, o && o.aNumune, 1), alt: 'talepten ort. ' + tgGun(E.nSure), renk: GM_S[1] },
      { l: 'DTL’ye teslim', v: num(E.aDtl), fark: gmFark(E.aDtl, o && o.aDtl, 1), alt: 'alımdan ort. ' + tgGun(E.atSure), renk: GM_S[2] }]);
    html += '<div class="sec-title">Dönemde talebi gelen kayıtların bugünkü durumu</div>';
    html += gmKpis([[num(E.nAlindi), 'Numunesi alınan', pct(E.nOran), GM_S[1]], [num(E.dtl), 'DTL’ye teslim edilen', pct(E.dtlOran), GM_S[2]], [num(E.nakil), 'Nakil', pct(E.nakilOran), GM_IYI], [num(E.rezerve), 'Rezerve', '', GM_S[1]], [num(E.serbest), 'Serbest', '', GM_S[0]],
      [num(E.vazTop), 'Vazgeçme ve iptal', pct(E.vazOran), GM_DURUM[1][0]], [num(E.inakTop), 'İnaktivasyon', pct(E.inakOran) + ' · kalıcı red ' + num(E.kalici), '#64748B'],
      [num(E.sonucYok), 'Teslim edildi, sonuç yok', '', GM_GRI], [num(E.bekN), 'Numune bekleniyor', '', GM_DURUM[1][0]], [num(E.bekT), 'Teslim bekleniyor', '', GM_DURUM[1][0]],
      [num(E.devirGiden), 'Bölgeler arası devir', pct(E.talep ? E.devirGiden / E.talep : null), NAVY]]);
    html += tgKart('Son durum dağılımı', gmYatay(M.es.sonDurum.map(function (r) { return [GM_SON_KISA[r[2]] || r[0], r[1]]; }), GM_S[0], 'Kayıt'), 'Her kayıt tek bir son duruma düşer; toplam ' + num(E.talep) + '.');
    html += tgKart('Yıllara göre · talep, numune, teslim', barChart(Sr.yillik.yil.map(String), [Sr.yillik.talep, Sr.yillik.numune, Sr.yillik.dtl], GM_S, ['Talep', 'Numune alındı', 'DTL’ye teslim'], { full: true }), 'Talep yılına göre; dönem seçiminden bağımsızdır.');
    html += tgKart('Numune alım süresi · yıllara göre (gün)', cizgiGrafik(Sr.yillik.yil.map(String), [Sr.yillik.nSure], [GM_S[1]], ['Talepten numune alımına ortalama gün'], { fmt: function (v) { return gmOnd(v); } }));
    html += tgKart('Bölgelere göre numune durumu', gmYigin(B.map(function (b) { return { kod: b.kod, ad: b.ad, v: [b.es.nAlindi, b.es.nBekliyor, b.es.nAlinmadi] }; }), ['Numune alındı', 'Bekliyor', 'Alınmadı'], [GM_S[0], GM_S[1], GM_GRI]));
    html += tgKart('Vazgeçme ve iptal nedenleri', gmYatay(M.es.vazNeden.slice(0, 10), GM_S[2], 'Kayıt'));
    html += tgKart('İnaktivasyon nedenleri', gmYatay(M.es.inakNeden.slice(0, 8), GM_S[0], 'Kayıt'), 'Kalıcı red ' + num(E.kalici) + ' · geçici red ' + num(E.gecici) + '.');
    html += tgKart('Bağışçı ve hasta', '<div class="lbl">Cinsiyet</div>' + gmPay([['Erkek', E.erkek, GM_S[0]], ['Kadın', E.kadin, GM_S[2]]]) +
      '<div class="lbl" style="margin-top:12px">Hasta türü</div>' + gmPay([['T.C. vatandaşı', E.hTC, GM_S[0]], ['Yurt dışı', E.hYD, GM_S[1]], ['Sağlık turizmi', E.hST, GM_S[2]]]) +
      '<div class="lbl" style="margin-top:12px">Bağışçı yaşı (bütün kayıtlar)</div>' + barChart(['18–24', '25–34', '35–44', '45–54', '55+'], [Sr.yasGrup], [GM_S[0]], ['Bağışçı'], { full: true }), 'Dönemdeki ortalama bağışçı yaşı ' + gmOnd(E.yasOrt) + '.');
    var bk = ['0–7 gün', '8–30 gün', '31–90 gün', '90 günden çok'];
    html += tgKart('Bekleyenler ne kadardır bekliyor', barChart(bk, [Sr.bekYas.n, Sr.bekYas.t], [GM_S[0], GM_S[1]], ['Numune bekleniyor', 'Numune alındı, teslim bekleniyor'], { full: true }), 'Bugüne göre; dönem seçiminden bağımsızdır.');
    if (Sr.devirAkis.length) html += tgKart('En çok devir yapılan yönler', '<div class="tscroll"><table class="t gmls"><tr><th>Kayıt bölgesi</th><th>Devredilen bölge</th><th>Kayıt</th></tr>' +
      Sr.devirAkis.map(function (r) { return '<tr><td>' + h(GM.BOLGE[r[0]].ad) + '</td><td>' + h(GM.BOLGE[r[1]].ad) + '</td><td><b>' + num(r[2]) + '</b></td></tr>'; }).join('') + '</table></div>', 'Bütün kayıtlar.');
    return html;
  }

  /* ---- mihmandarlık – ürün taşıma ---- */
  function gmSurecHtml(M) {
    if (!M.mih) return gmYok('mih');
    var Q = M.mih.T, o = M.on.mih, Sr = M.seri.mih, B = M.bolgeler.filter(function (b) { return b.mih; });
    var html = gmHero([{ l: 'Mihmandarlık talebi', v: num(Q.talep), fark: gmFark(Q.talep, o && o.talep, 1), alt: 'G-CSF başlayan ' + num(Q.gcsf), renk: GM_S[0] },
      { l: 'Sağlık kontrolü', v: num(Q.sk), fark: gmFark(Q.sk, o && o.sk, 1), alt: 'uygun ' + pct(Q.uygunOran) + ' · talepten ' + tgGun(Q.talepSk), renk: GM_S[1] },
      { l: 'Toplanan ürün', v: num(Q.top), fark: gmFark(Q.top, o && o.top, 1), alt: 'yurt içi ' + num(Q.topYI) + ' · yurt dışı ' + num(Q.topYD), renk: GM_S[2] }]);
    html += gmKpis([[num(Q.top - Q.kemik - Q.dli), 'Periferik', '', GM_S[0]], [num(Q.kemik), 'Kemik iliği', '', GM_S[1]], [num(Q.dli), 'DLI', '', GM_S[2]],
      [num(Q.ikinciGun), 'İkinci gün toplama', pct(Q.ikinciOran), NAVY], [num(Q.topIptal), 'İptal edilen toplama planı', pct(Q.topIptalOran), GM_DURUM[1][0]], [num(Q.topErtele), 'Toplama ertelemesi', '', NAVY],
      [num(Q.tasima), 'Teslim edilen taşıma', 'şehir dışı ' + num(Q.tasSehirDisi), GM_S[0]], [num(Q.kurye), 'Görev alan kurye', '', NAVY], [tgGun(Q.talepTop), 'Talepten toplamaya', 'sağlık kontrolünden ' + tgGun(Q.skTop), NAVY],
      [num(Q.idm), 'IDM tekrarı istenen', '', NAVY], [num(Q.topSehirDisi), 'Şehir dışında toplanan', pct(Q.top ? Q.topSehirDisi / Q.top : null), NAVY], [num(Q.plan30), 'Önümüzdeki 30 gün', 'planlı toplama', GM_S[1]]]);
    html += tgKart('Süreç hunisi · talepten toplamaya', gmHuni([['Talep (tüm süreç)', M.mih.huni.talep], ['Sağlık kontrolüne gitti', M.mih.huni.sk], ['Uygun bulundu', M.mih.huni.uygun], ['Ürün toplandı', M.mih.huni.top]]),
      'Dönemde talebi gelen süreçlerin bugünkü durumu.' + (M.mih.huni.suruyor ? ' ' + num(M.mih.huni.suruyor) + ' sürecin toplaması ileri tarihte planlı.' : ''));
    html += tgKart('Ürün toplama · son 12 ay', barChart(gmSon12(Sr.aylik.ad), [gmSon12(Sr.aylik.topYI), gmSon12(Sr.aylik.topYD)], [GM_S[0], GM_S[1]], ['Yurt içi', 'Yurt dışı'], { stack: true, full: true }), 'Ürün taşıma tarihinin ayına göre.');
    html += tgKart('Talep, sağlık kontrolü ve iptal · son 24 ay', cizgiGrafik(Sr.aylik.ad, [Sr.aylik.talep, Sr.aylik.sk, Sr.aylik.iptal], GM_S, ['Talep', 'Sağlık kontrolü', 'Toplama iptali']));
    html += tgKart('Önümüzdeki beş hafta', barChart(['Bu hafta', '2. hafta', '3. hafta', '4. hafta', '5. hafta'], [Sr.planSk, Sr.planTop], [GM_S[1], GM_S[0]], ['Planlı sağlık kontrolü', 'Planlı toplama'], { full: true }), 'Bugünden başlayarak yedişer gün.');
    html += tgKart('Sağlık değerlendirme sonucu', gmYatay(M.mih.sds, GM_S[1], 'Süreç'), 'Sağlık kontrolü dönemde olan süreçler.');
    html += tgKart('Bölgelere göre toplanan ürün', gmYigin(B.map(function (b) { return { kod: b.kod, ad: b.ad, v: [b.mih.topYI, b.mih.topYD] }; }), ['Yurt içi', 'Yurt dışı'], [GM_S[0], GM_S[1]]), 'Bölge: süreci takip eden KHBM.');
    html += tgKart('Bölgelere göre ürün taşıma', gmYigin(B.map(function (b) { return { kod: b.kod, ad: b.ad, v: [b.mih.hava, b.mih.kara, b.mih.demir] }; }), ['Havayolu', 'Karayolu', 'Demiryolu'], GM_S), 'Bölge: taşımayı yapan kuryenin bölgesi. Teslim edilen taşımalar.');
    html += tgKart('En çok toplama yapılan merkezler', gmYatay(M.mih.merkez.slice(0, 12), GM_S[0], 'Toplama'));
    html += tgKart('Ürünün gittiği nakil merkezi illeri', gmYatay(M.mih.nmil.slice(0, 10), GM_S[2], 'Ürün'));
    if (M.mih.topNeden.length) html += tgKart('Toplama planı iptal nedenleri', gmYatay(M.mih.topNeden, GM_S[2], 'Süreç'));
    if (M.mih.skNeden.length) html += tgKart('Sağlık kontrolü iptal, erteleme ve vazgeçme nedenleri', gmYatay(M.mih.skNeden, GM_S[1], 'Süreç'));
    var ky = M.mih.kuryeYuk;
    if (ky.length) html += tgKart('Kurye iş yükü', gmKpis([[num(ky.length), 'Görev alan kurye', '', NAVY], [num(ky[0]), 'En yoğun kuryenin görevi', '', GM_DURUM[1][0]], [num(ky[Math.floor(ky.length / 2)]), 'Ortanca görev sayısı', '', NAVY],
      [num(ky.filter(function (x) { return x <= 2; }).length), 'En çok iki görev alan', '', NAVY]]), 'Kurye adları alınmaz; sayılar isimsizdir. Her taşımada birinci ve ikinci kurye ayrı görev sayılır.');
    return html;
  }

  /* ---- mali işler ---- */
  function gmMaliHtml(M) {
    if (!M.mali) return gmYok('mali');
    var F = M.mali.T, o = M.on.mali, Sr = M.seri.mali, ay = DT.AYLAR.map(function (a) { return a.slice(0, 3); });
    var html = gmHero([{ l: 'Toplam gider', v: gmTL(F.toplam), fark: gmFark(F.toplam, o && o.toplam, 0), alt: num(F.satir) + ' gider satırı', renk: GM_S[0] },
      { l: 'Bağışçı gideri', v: gmTL(F.bagisci), alt: num(F.bagisciSayi) + ' bağışçı · kişi başı ' + gmTL(F.bagisciBasi), renk: GM_S[1] },
      { l: 'Personel ve hizmet gideri', v: gmTL(F.personel), alt: pct(F.toplam ? F.personel / F.toplam : null) + ' pay', renk: GM_S[2] }]);
    html += tgKart('Fonksiyona göre gider', gmPay(F.fonk.map(function (v, i) { return [GM_FONK[i], v, GM_FRENK[i]]; }), tl));
    if (M.mali.butce) html += gmButceKart(M.mali.butce);
    html += tgKart(Sr.yil + ' · aylık gider', barChart(ay, [0, 1, 2].map(function (f) { return Sr.ay.map(function (a) { return Math.round(a[f]); }); }), GM_S, GM_FONK.slice(0, 3), { stack: true, full: true, fmt: kisaTL, tip: tl }), 'Giderdeki AY sütununa göre; dönem seçiminden bağımsızdır.');
    if (M.birim) {
      var Bm = M.birim.ay, dolu = Bm.filter(function (a) { return a.toplam > 0; });
      html += tgKart('Birim maliyetler · ' + M.birim.yil, cizgiGrafik(ay, [Bm.map(function (a) { return a.kazBirim != null ? Math.round(a.kazBirim) : null; }), Bm.map(function (a) { return a.mihBirim != null ? Math.round(a.mihBirim) : null; }),
        Bm.map(function (a) { return a.tasBirim != null ? Math.round(a.tasBirim) : null; })], GM_S, ['Bir bağışçının kazanımı', 'Bir bağışçının mihmandarlığı', 'Bir ürün taşıma'], { fmt: kisaTL, tip: tl }),
        'Ürün taşıma gideri ÷ yurt içi ürün taşıma · mihmandarlık gideri ÷ hizmet verilen bağışçı · kazanım gideri ÷ kazanım sayısı. Sayılar Aylık Rapor sayfasından; sayfada yoksa mihmandarlık dosyasından alınır.');
      var fk = Bm.filter(function (a) { return a.kaynak.yi === 'rapor' && a.mihYi != null && (a.mihYi !== a.yi || a.mihYd !== a.yd); });
      html += gmTam(tgKart('Aylık birim maliyet tablosu', '<div class="tscroll"><table class="t"><tr><th>Ay</th><th>Yurt içi taşıma</th><th>Yurt dışı toplama</th><th>Mihm. bağışçı</th><th>Kazanım</th><th>Taşıma birim</th><th>Mihm. birim</th><th>Kazanım birim</th><th>Nakil başına</th></tr>' +
        dolu.map(function (a) {
          return '<tr><td>' + h(DT.AYLAR[a.ay]) + '</td><td>' + num(a.yi) + '</td><td>' + num(a.yd) + '</td><td>' + num(a.mb) + '</td><td>' + num(a.kz) + '</td><td>' + tl(a.tasBirim) + '</td><td>' + tl(a.mihBirim) + '</td><td>' + tl(a.kazBirim) + '</td><td><b>' + tl(a.nakilBasi) + '</b></td></tr>';
        }).join('') + '</table></div>', 'Nakil başına: ayın bütün gideri ÷ (yurt içi + yurt dışı).' + (fk.length ? ' Aylık Rapor’daki sayılar mihmandarlık dosyasıyla tutmuyor: ' +
          fk.map(function (a) { return DT.AYLAR[a.ay] + ' (rapor ' + a.yi + ' / ' + a.yd + ', dosya ' + a.mihYi + ' / ' + a.mihYd + ')'; }).join(', ') + '.' : '')));
    }
    html += tgKart('Bölgelere göre gider', gmYigin(M.bolgeler.filter(function (b) { return b.mali && b.mali.toplam; }).map(function (b) { return { kod: b.kod, ad: b.ad, v: b.mali.fonk.slice(0, 3) }; }), GM_FONK.slice(0, 3), GM_S, gmTL));
    html += tgKart('Harcama kalemleri', gmYatay(M.mali.kalem.slice(0, 14), GM_S[0], 'Gider', tl));
    var Sf = M.mali.sarf;
    if (Sf) html += tgKart('Tıbbi sarf', (Sf.aylik.some(function (v) { return v; }) ? barChart(ay, [Sf.aylik.map(function (v) { return v || 0; })], [GM_S[1]], ['Tıbbi sarf'], { full: true, fmt: kisaTL, tip: tl }) : '') +
      (Sf.kalem.length ? '<div class="lbl" style="margin-top:12px">Kalemler (yıl toplamı)</div>' + gmYatay(Sf.kalem.slice(0, 8).map(function (k) { return [k.ad.length > 42 ? k.ad.slice(0, 40) + '…' : k.ad, k.toplam]; }), GM_S[1], 'Tutar', tl) : ''),
      'Mali İşler dosyasının Aylık Tıbbi Sarf ve aylık sarf sayfalarından.');
    return html;
  }

  /* ---- uyarılar ---- */
  function gmUyariHtml(M) {
    var html = '', say = [2, 1, 0].map(function (k) { return M.uyari.filter(function (u) { return u.onem === k; }).length; });
    html += gmKpis([[num(say[0]), 'Kritik', '', GM_DURUM[2][0]], [num(say[1]), 'Dikkat', '', GM_DURUM[1][0]], [num(say[2]), 'Bilgi', '', GM_DURUM[0][0]]]);
    html += M.uyari.length ? '<div class="card pad">' + M.uyari.map(function (u) { return gmUyariSatir(u, true); }).join('') + '</div>' : '<div class="card pad">' + emptyBox('Uyarı yok', 'Bütün denetimler temiz.') + '</div>';
    var bek = GM.esBekleyen(gmDepo, today, null).slice(0, 40);
    if (bek.length) html += tgKart('En uzun bekleyen numuneler', gmBekTablo(bek, true), 'İlk 40 kayıt. Kişisel bilgi gösterilmez; kayıt Excel’de barkoduyla bulunur.');
    var pl = GM.mihPlan(gmDepo, today, 14, null);
    if (pl.length) html += tgKart('Önümüzdeki 14 günde planlı toplamalar · ' + pl.length, gmPlanTablo(pl.slice(0, 60), true));
    return html + '<div class="note" style="margin:8px 6px">Uyarılar bugüne göre hesaplanır; dönem seçiminden bağımsızdır.</div>';
  }

  /* ---- veri: Excel dosyaları, mutabakat, başka cihaza aktarma ---- */
  function gmVeriHtml(M) {
    var html = '<div class="card pad"><h2>Genel Müdürlük Excel dosyaları</h2>' + ['es', 'mih', 'mali'].filter(function (a) { return !gmAlan() || a === gmAlan(); }).map(function (a) {
      var d = gmDepo[a];
      return '<div class="gmdf' + (d ? ' var' : '') + '"><span class="s">' + (d ? '✓' : '–') + '</span><div class="grow"><div class="b">' + h(GM.AD[a]) + '</div><div class="m">' +
        (d ? h(d.dosya || 'dosya') + ' · ' + num(d.n) + ' kayıt · ' + h(gmZaman(d.zaman)) : a === 'es' ? 'ANA TABLO sayfası olan eşleşme çalışma kitabı' : a === 'mih' ? 'URUN_TASIMA sayfası olan çalışma kitabı' : 'GİDER sayfası olan çalışma kitabı') + '</div></div></div>';
    }).join('') + '<div class="btns" style="margin-top:12px"><button class="btn pri" data-act="gmAl">' + I.down + 'Excel dosyası al</button></div>' +
      (gmSonHata.length ? '<div class="hint" style="margin-top:10px;border-left:4px solid ' + GM_DURUM[2][0] + '"><b>Alınmayan dosya</b>' + gmSonHata.map(function (x) { return '<div>' + h(x) + '</div>'; }).join('') + '</div>' : '') +
      '<div class="note">Üç dosyayı birlikte ya da tek tek seçebilirsiniz; hangi dosya olduğu sayfa ve sütun adlarından anlaşılır. Aynı dosyanın yenisi alınınca eskisinin yerine geçer.</div></div>';
    if (M && M.mutabakat.length) html += tgKart('Mutabakat · alınan sayılar Excel ile tutuyor mu', '<div class="tscroll"><table class="t gmls"><tr><th>Denetim</th><th>Alınan</th><th>Excel’deki</th><th>Sonuç</th></tr>' +
      M.mutabakat.map(function (r) {
        var f = r.para ? function (v) { return tl(v, true); } : num;
        return '<tr><td>' + h(r.ad) + '<div class="small muted">' + h(r.not) + '</div></td><td>' + h(f(r.alinan)) + '</td><td>' + h(r.dosya == null ? '–' : f(r.dosya)) + '</td><td><b style="color:' + (r.ok ? GM_IYI : GM_DURUM[2][0]) + '">' + (r.ok ? '✓ Tutuyor' : '✗ Fark var') + '</b></td></tr>';
      }).join('') + '</table></div>');
    html += '<div class="card pad"><h2>Kişisel veri</h2><div class="small" style="line-height:1.5">Excel’deki <b>bağışçı adı soyadı, hasta kodu, notlar ve serbest metin açıklamalar alınmaz</b>. Giderdeki bağışçı adı yalnız “kaç farklı bağışçı” sayımı için sıra numarasına çevrilir; kurye adları da sıra numarası olur. ' +
      'Saklanan tek kimlik bağışçının barkodudur: bekleyen kaydı Excel’de bulabilmek için.</div></div>';
    if (gmVar()) html += '<div class="card pad"><h2>Başka cihaza aktarma</h2><div class="small muted" style="margin-bottom:10px">Okunan veri tek dosya olarak (' + h(GM.DOSYA) + ') paylaşılır; öbür telefonda ya da bilgisayarda “Excel dosyası al” ile aynı yerden alınır. Excel dosyalarını yeniden okumaya gerek kalmaz.</div>' +
      '<div class="btns"><button class="btn" data-act="gmPaylas" data-t="share">' + I.share + 'Paylaş</button><button class="btn" data-act="gmPaylas" data-t="save">' + I.down + 'Kaydet</button><button class="btn pdfbtn" data-act="gmPdf">' + I.doc + 'Yönetici raporu (PDF)</button></div>' +
      '<button class="btn danger block" style="margin-top:10px" data-act="gmSil">Türkiye verisini bu cihazdan sil</button></div>';
    html += '<div class="card pad"><h2>Bölge paketleri</h2><div class="small muted" style="margin-bottom:10px">Bölge uygulamalarının ortak klasöre yazdığı isimsiz paketlerle çalışan ekranlar (karşılaştırma, Power BI dosyası) ayrıca durur.</div>' +
      '<button class="btn block" data-act="goto" data-h="/turkiye">' + I.grid + 'Bölge paketleri ekranlarını aç</button></div>';
    return html;
  }
  function gmBosHtml() {
    return '<div class="card pad">' + emptyBox('Genel Müdürlük Excel dosyaları bekleniyor', 'Türkiye Geneli üç dosyadan kurulur: Eşleşme tablosu, Mihmandarlık – Ürün Taşıma, Mali İşler Takip.') +
      '<button class="btn pri block" data-act="gmAl">' + I.down + 'Excel dosyası al</button><div class="note">Dosyalar bu cihazda okunur; ad soyad, hasta kodu ve notlar alınmaz. Büyük eşleşme tablosunun okunması telefonda yarım dakika kadar sürebilir.</div></div>';
  }
  function scrGm(sub, arg) {
    sub = sub || '';
    if (gmDepo === false) return { title: 'Türkiye Geneli', html: '<div class="page">' + emptyBox('Türkiye geneli bu sürümde yok') + '</div>' };
    if (gmDepo === null) return { title: 'Türkiye Geneli', html: '<div class="page">' + emptyBox('Türkiye verisi yükleniyor…') + '</div>' };
    // Genel Müdürlük verisi yokken bölge rolleri bölge paketleri ekranını görür (Veri sayfası hep açıktır: dosya oradan alınır)
    if (!gmVar() && !gmRolu() && sub !== 'veri') return scrTurkiye('', null);
    var M = null, err = null;
    if (gmVar()) try { M = gmModel(); } catch (e) { console.error(e); err = e; }
    var html = '<div class="page home gm">' + gmUst(sub, M);
    if (err) html += '<div class="card pad"><b>Türkiye geneli hesaplanamadı.</b><div class="small muted">' + h(err.message) + '</div></div>';
    else if (sub === 'veri') html += gmVeriHtml(M);
    else if (sub === 'bolgeler') html += gmBolgelerHtml(M);
    else if (sub === 'bolge') html += '<div class="gmgrid">' + gmBolgeHtml(M, yolCoz(arg || '')) + '</div>';
    else if (!M) html += gmBosHtml();
    else if (sub === 'eslesme') html += '<div class="gmgrid">' + gmEslesmeHtml(M) + '</div>';
    else if (sub === 'surec') html += '<div class="gmgrid">' + gmSurecHtml(M) + '</div>';
    else if (sub === 'mali') html += '<div class="gmgrid">' + gmMaliHtml(M) + '</div>';
    else if (sub === 'uyari') html += gmUyariHtml(M);
    else html += '<div class="gmgrid">' + gmOzetHtml(M) + '</div>';
    if (M && sub !== 'veri') html += '<div class="note" style="margin:8px 6px">Sayılar Genel Müdürlük Excel dosyalarından hesaplanır: ' + ['es', 'mih', 'mali'].filter(function (a) { return gmDepo[a]; }).map(function (a) { return GM.AD[a] + ' (' + gmZaman(gmDepo[a].zaman) + ')'; }).join(' · ') + '.</div>';
    html += '</div>';
    var baslik = sub === 'bolge' ? S(arg) : GM_SAYFA.filter(function (s) { return s[0] === sub; }).map(function (s) { return s[1]; })[0] || 'Türkiye Geneli';
    return { title: sub ? 'Türkiye · ' + baslik : 'Türkiye Geneli', html: html, actions: ayarDugmesi(), back: sub === 'bolge' };
  }

  /* ================= KOORDİNASYON · TÜRKİYE KAYIT TABLOLARI (js/koor-tablo.js) =================
   * Koordinasyon rollerinde bölüm = birimin kendi Türkiye tablosu (Eşleşme: ANA TABLO · Mihmandarlık: URUN_TASIMA · Mali İşler: GİDER).
   * Kayıt listesi (arama, bölge, yıl, durum), kayıt kartı (tablonun bütün sütunları, dosyadaki adlarıyla), yeni kayıt, takip listeleri ve
   * Excel’e geri yazma. Tablo ve özgün dosya yalnız bu cihazda durur (IndexedDB · kt:<tür> temel tablo, ktd:<tür> Excel’e yazılmamış
   * değişiklikler, ktf:<tür> özgün dosya; anahtarlar profil ön eki almaz). Her değişiklikte Türkiye istatistikleri (GM) tablodan
   * yeniden üretilir; istatistiğe ad soyad, hasta kodu ve not girmez. */
  var ktT = {}, ktHazir = {};
  var KT_RENK = { es: GROUPS.eslesme.renk, mih: MIH.renk, mali: GROUPS.harcama.renk }, KT_IKON = { es: I.link, mih: I.users, mali: I.tl };
  var KT_GMSAYFA = { es: 'eslesme', mih: 'surec', mali: 'mali' }, XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  function ktAcik(tur) { return koorMu() && (!koorBirim() || KOOR_GM[koorBirim()] === tur); }
  function ktYukle(tur) {
    if (ktHazir[tur] || !window.KT) return;
    ktHazir[tur] = 1;
    Promise.all([IDB.get('kt:' + tur), IDB.get('ktd:' + tur)]).then(function (r) { ktT[tur] = r[0] ? KT.yukle(r[0], r[1]) : null; }, function () { ktT[tur] = null; })
      .then(function () { ktHazir[tur] = 2; var p = route(); if (p[0] === 'kt' || !p.length) render(true); });
  }
  function ktDeltaYaz(tur) {
    var T = ktT[tur]; if (!T) return Promise.resolve();
    var ds = KT.degisimSay(T);
    return (ds.deg + ds.yeni ? IDB.put('ktd:' + tur, KT.delta(T)) : IDB.del('ktd:' + tur)).catch(function (e) { toast('Değişiklik saklanamadı: ' + ((e && e.message) || e)); });
  }
  // Türkiye istatistiklerinin bu tabloya ait bölümü düzenlenmiş tablodan yeniden üretilir (bütçe, Kontrol gibi öbür sayfalar eskisinden taşınır)
  function ktGmYenile(tur) {
    var T = ktT[tur]; if (!T || !gmDepo) return Promise.resolve();
    return KT.gmVeri(T, null, gmDepo[tur]).then(function (D) { gmDepo[tur] = D; gmOn = {}; return gmKaydet(); }, function (e) { console.error(e); });
  }
  function ktTurAyarla(tur) { if (ui.ktTur !== tur) { ui.ktTur = tur; ui.ktAra = ''; ui.ktBolge = ''; ui.ktYil = ''; ui.ktKat = ''; ui.ktDeg = false; ui.ktLim = 60; ui.ktAc = {}; ui.ktSub = ''; } }
  // Mihmandarlık: Donör Kayıt = süreci süren iş emirleri, Arşiv = tamamlanan ve kapananlar
  function ktSuz() { return { ara: ui.ktAra || '', bolge: ui.ktBolge == null ? '' : ui.ktBolge, yil: ui.ktYil || '', kat: ui.ktKat || '', degisen: !!ui.ktDeg, arsiv: ui.ktTur === 'mih' && !ui.ktDeg ? ui.ktSub === 'arsiv' : null }; }
  function ktItem(T, tur, i, ek) {
    var o = KT.ozet(T, i, today), R = o.rozet.map(function (z) { return '<span class="pillx ' + z[1] + '">' + h(z[0]) + '</span>'; });
    if (KT.yeniMi(T, i)) R.unshift('<span class="pillx p-mk">Yeni · Excel’e yazılmadı</span>'); else if (KT.degistiMi(T, i)) R.unshift('<span class="pillx p-mk">Değişti · Excel’e yazılmadı</span>');
    return '<a class="item" data-act="goto" data-h="/kt/' + tur + (tur === 'mih' ? '/kart/' : '/kayit/') + i + '"' + basHarfRozet(o.ad) + '><div class="t1"><span class="name">' + h(o.ad) + '</span>' +
      (o.tutar != null ? '<span class="kttl">' + tl(o.tutar, 2) + '</span>' : '') + '<span class="pillx ' + o.durum[1] + '">' + h(o.durum[0]) + '</span></div>' +
      '<div class="t2 ellipsis">' + h(o.alt) + '</div>' + (ek ? '<div class="t2"><b>' + h(ek) + '</b></div>' : '') + (R.length ? '<div class="t3">' + R.join('') + '</div>' : '') +
      (o.not ? '<div class="t2 muted ellipsis">' + h(o.not) + '</div>' : '') + '</a>';
  }
  function ktListeHtml(tur) {
    var T = ktT[tur], L = KT.liste(T, ktSuz(), today), lim = ui.ktLim || 60, top = 0;
    if (!L.length) return '<div class="card">' + emptyBox('Eşleşen kayıt yok', 'Aramayı ya da süzgeçleri değiştirin.') + '</div>';
    if (tur === 'mali') L.forEach(function (i) { var v = KT.alan(T, i, 'tutar'); if (typeof v === 'number') top += v; });
    return '<div class="summary">' + num(L.length) + ' kayıt' + (tur === 'mali' ? ' · toplam ' + tl(top, 2) : '') + ' · yeni tarih üstte</div><div class="card list">' + L.slice(0, lim).map(function (i) { return ktItem(T, tur, i); }).join('') + '</div>' +
      (L.length > lim ? '<button class="btn block" data-act="ktMore">Daha fazla göster (' + num(L.length - lim) + ')</button>' : '');
  }
  function ktBolgeSec() {
    var o = '<select class="inp" data-ui="ktBolge" aria-label="Bölge"><option value="">18 bölgenin tümü</option>';
    GM.BOLGE.forEach(function (b) { o += '<option value="' + b.i + '"' + (String(ui.ktBolge) === String(b.i) ? ' selected' : '') + '>' + h(b.ad) + '</option>'; });
    return o + '<option value="' + GM.B_GM + '"' + (String(ui.ktBolge) === String(GM.B_GM) ? ' selected' : '') + '>Kan Hizmetleri (Genel Müdürlük)</option><option value="' + GM.B_DIGER + '"' + (String(ui.ktBolge) === String(GM.B_DIGER) ? ' selected' : '') + '>Diğer / tanınmayan</option></select>';
  }
  function ktBosHtml(tur) {
    var tn = KT.TANIM[tur];
    return '<div class="card pad"><h2>' + h(tn.ad) + ' bekleniyor</h2><div class="small muted">Koordinasyon ' + h(tn.kisa) + ' biriminin Türkiye tablosunu alın (' + h(tn.sayfa[0]) + ' sayfalı Excel dosyası). 18 bölgenin kayıtları burada listelenir; ' +
      'kayıt açar, düzenler, yeni kayıt ekler, işleri takip eder ve değişiklikleri aynı dosyaya geri yazarsınız.</div><button class="btn pri block" style="margin-top:12px" data-act="gmAl">' + I.up + 'Excel dosyası al</button>' +
      '<div class="note">Dosya bu cihazda okunur ve bu cihazda kalır. Türkiye istatistiklerine ad soyad, hasta kodu ve not girmez.</div></div>';
  }
  function ktTakipHtml(tur, bolgesiz) {
    var T = ktT[tur], G = KT.takip(T, today, ui.ktBolge), o = bolgesiz ? '' : '<div class="toolbar">' + ktBolgeSec() + '</div>';
    G.forEach(function (g) {
      var ac = ui.ktAc && ui.ktAc[g.k], L = g.L.slice(0, ac ? 300 : 6);
      o += '<div class="card pad ktgr"><div class="kth"><h2>' + h(g.ad) + '</h2><span class="pillx ' + (g.L.length ? g.cls : 'p-grey') + '">' + num(g.L.length) + '</span></div><div class="small muted">' + h(g.acik) + '</div></div>' +
        (L.length ? '<div class="card list">' + L.map(function (z) { return ktItem(T, tur, z[0], z[1]); }).join('') + '</div>' +
          (g.L.length > L.length ? '<button class="btn block" data-act="ktAc" data-v="' + g.k + '">' + (ac ? 'İlk 300 kayıt gösteriliyor (' + num(g.L.length) + ')' : 'Tümünü göster (' + num(g.L.length) + ')') + '</button>' : '') : '');
    });
    return o;
  }
  function ktDosyaHtml(tur) {
    var T = ktT[tur], tn = KT.TANIM[tur], ds = KT.degisimSay(T), dn = ds.deg + ds.yeni, L = KT.degisenler(T), fmAd = T.H.filter(function (x, c) { return T.fm[c]; });
    var sr = function (a, b) { return '<div class="ktsr"><span>' + a + '</span><b>' + h(b) + '</b></div>'; };
    return '<div class="page"><div class="card pad"><h2>' + h(tn.ad) + '</h2>' + sr('Dosya', T.dosya || '–') + sr('Alındı', gmZaman(T.zaman)) + sr('Sayfa', T.sayfa + ' · başlık ' + T.bas + '. satırda') +
      sr('Kayıt', num(T.n) + ' kayıt · ' + T.nc + ' sütun') + sr('Excel’e yazılmamış', dn ? [ds.deg ? ds.deg + ' kayıt değişti' : '', ds.yeni ? ds.yeni + ' kayıt eklendi' : ''].filter(Boolean).join(', ') : 'yok') +
      (T.yazildi ? sr('Son yazma', gmZaman(T.yazildi)) : '') +
      '<button class="btn pri block" style="margin-top:12px" data-act="ktYaz" data-v="' + tur + '">' + I.down + (dn ? 'Excel’e yaz ve kaydet' : 'Excel dosyasını kaydet') + '</button>' +
      '<div class="btns" style="margin-top:8px"><button class="btn" data-act="ktYaz" data-v="' + tur + '" data-m="1">E-postayla gönder</button><button class="btn" data-act="gmAl">' + I.up + 'Yeni dosya al</button></div>' +
      '<div class="note">Excel’e yaz: aldığınız dosyanın aynısı üretilir; yalnız değiştirdiğiniz hücreler ve eklediğiniz kayıtlar işlenir. Öbür sayfalar, formüller ve biçimler olduğu gibi kalır; Excel dosyayı açınca yeniden hesaplar.' +
      (fmAd.length ? ' Formüllü sütunlar (' + h(fmAd.slice(0, 4).join(', ')) + (fmAd.length > 4 ? '…' : '') + ') Excel’de hesaplanır; uygulamada değiştirilmez.' : '') +
      ' Tablo, ad soyad ve hasta kodu yalnız bu cihazda durur; Türkiye istatistiklerine ve paylaşılan özete girmez.</div></div>' +
      (L.length ? '<div class="card pad ktgr"><div class="kth"><h2>Excel’e yazılmamış değişiklikler</h2><span class="pillx p-mk">' + L.length + '</span></div></div><div class="card list">' +
        L.slice(0, 60).map(function (i) { return ktItem(T, tur, i); }).join('') + '</div><button class="btn danger block" data-act="ktGeri" data-v="' + tur + '">Bütün değişiklikleri geri al</button>' : '') +
      '<button class="btn danger block" style="margin-top:10px" data-act="ktSil" data-v="' + tur + '">Tabloyu bu cihazdan sil</button></div>';
  }
  /* ---- Koordinasyon Mihmandarlık: donör kartı, haftalık plan ve takvim (iş emirleri = tablonun kayıtları) ---- */
  var KT_OLAY = { sk: ['Sağlık kontrolü', 'p-sk'], top: ['Ürün toplama', 'p-top'], top2: ['Toplama · 2. gün', 'p-top'], tas: ['Ürün taşıma', 'p-tas'], teslim: ['Teslim', 'p-izl'] };
  var KT_ADIM = { tamam: ['✓', 'p-top'], bekliyor: ['…', 'p-pri'], sorun: ['!', 'p-red'], yok: ['–', 'p-grey'] };
  function ktOlayItem(T, tur, e) {
    var a = function (k) { return S(KT.alan(T, e.i, k)).trim(); }, ad = a('ad') || a('barkod') || '(adsız)';
    var alt = (e.tip === 'tas' || e.tip === 'teslim' ? [a('kurye') && 'Kurye: ' + a('kurye') + (a('kurye2') ? ' / ' + a('kurye2') : ''), a('vasita') && KT.basHarf(a('vasita')), a('nm') || a('nmIl')] :
      e.tip === 'sk' ? [a('tm'), a('tmIl')] : [a('tm'), a('nmIl') && 'Nakil: ' + a('nmIl')]).filter(Boolean).join(' · ');
    return '<a class="item" data-act="goto" data-h="/kt/' + tur + '/kart/' + e.i + '"' + basHarfRozet(ad) + '><div class="t1"><span class="name">' + h(ad) + '</span><span class="pillx ' + KT_OLAY[e.tip][1] + '">' + KT_OLAY[e.tip][0] + '</span></div>' +
      '<div class="t2 ellipsis">' + h([a('barkod'), a('bolge')].filter(Boolean).join(' · ')) + '</div>' + (alt ? '<div class="t2 ellipsis">' + h(alt) + '</div>' : '') +
      '<div class="t3">' + (e.durum === 'tamam' ? '<span class="pillx p-top">Tamamlandı</span>' : '') + (e.plansiz ? '<span class="pillx p-or">Taşıma planı girilmemiş</span>' : '') +
      (a('yontem') ? '<span class="pillx p-grey">' + h(KT.basHarf(a('yontem'))) + '</span>' : '') + '</div></a>';
  }
  function ktPlanHtml(tur) {
    var T = ktT[tur], kip = ui.ktPlanKip === 'ay' || ui.ktPlanKip === 'bek' ? ui.ktPlanKip : 'hafta';
    var o = '<div class="toolbar"><div class="seg sub ktkip">' + [['hafta', 'Hafta'], ['ay', 'Ay'], ['bek', 'Bekleyen']].map(function (k) { return '<button class="' + (kip === k[0] ? 'on' : '') + '" data-act="ktPlanKip" data-v="' + k[0] + '">' + k[1] + '</button>'; }).join('') + '</div></div><div class="toolbar">' + ktBolgeSec() + '</div>';
    if (kip === 'ay') return o + ktAyHtml(T);
    if (kip === 'bek') return o + ktTakipHtml(tur, true);   // bekleyen işler: planlı ve tarihi geçmiş toplamalar, ertelenenler, sağlık kontrolü bekleyenler
    var buHafta = DT.weekStart(today), bas = ui.ktHafta != null ? ui.ktHafta : buHafta, O = KT.mihOlaylar(T, bas, bas + 6, ui.ktBolge), say = { sk: 0, top: 0, top2: 0, tas: 0, teslim: 0 }, plansiz = 0;
    O.forEach(function (e) { say[e.tip]++; if (e.plansiz) plansiz++; });
    o += ktHaftaBas(bas) +
      '<div class="summary">' + say.top + ' toplama · ' + say.tas + ' ürün taşıma · ' + say.sk + ' sağlık kontrolü' + (plansiz ? ' · ' + plansiz + ' toplamanın taşıma planı girilmemiş' : '') + '</div>' +
      (bas !== buHafta ? '<div class="toolbar"><button class="btn sm" data-act="ktHafta" data-v="0">Bu haftaya dön</button></div>' : '');
    for (var g = 0; g < 7; g++) {
      var gun = bas + g, L = O.filter(function (e) { return e.gun === gun; });
      o += '<div class="card pad ktgr' + (gun === today ? ' ktbugun' : '') + '"><div class="kth"><h2>' + DT.GUNLER[g] + ' · ' + DT.fmtShort(gun) + (gun === today ? ' · bugün' : '') + '</h2><span class="pillx ' + (L.length ? 'p-pri' : 'p-grey') + '">' + L.length + '</span></div></div>' +
        (L.length ? '<div class="card list">' + L.map(function (e) { return ktOlayItem(T, tur, e); }).join('') + '</div>' : '');
    }
    return o;
  }
  function ktAyHtml(T) {
    if (ui.ktAyY == null) { var p0 = DT.parts(today); ui.ktAyY = p0.y; ui.ktAyM = p0.m; }
    var first = DT.serial(ui.ktAyY, ui.ktAyM, 1), start = DT.weekStart(first), next = DT.serial(ui.ktAyY, ui.ktAyM + 1, 1), O = KT.mihOlaylar(T, start, start + 41, ui.ktBolge), G = {};
    O.forEach(function (e) { (G[e.gun] = G[e.gun] || []).push(e); });
    var ay = O.filter(function (e) { return e.gun >= first && e.gun < next; }), c = function (t) { return ay.filter(function (e) { return e.tip === t; }).length; };
    var o = '<div class="calhead"><button class="icon" data-act="ktAy" data-v="-1" aria-label="Önceki ay">' + I.left + '</button><div class="m">' + DT.AYLAR[ui.ktAyM - 1] + ' ' + ui.ktAyY + '</div>' +
      '<button class="icon" data-act="ktAy" data-v="1" aria-label="Sonraki ay">' + I.right + '</button></div><div class="summary">Bu ay · ' + c('top') + ' toplama · ' + c('tas') + ' ürün taşıma · ' + c('sk') + ' sağlık kontrolü</div>' +
      '<div class="cal">' + ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].map(function (g) { return '<div class="wd">' + g + '</div>'; }).join('');
    for (var k = 0; k < 42; k++) {
      var s = start + k, L = G[s] || [], p = DT.parts(s);
      o += '<button class="day' + (p.m !== ui.ktAyM ? ' out' : '') + (s === today ? ' today' : '') + '" data-act="ktGun" data-v="' + s + '" aria-label="' + p.d + ' ' + DT.AYLAR[p.m - 1] + ' · ' + L.length + ' iş"><span class="num">' + p.d + '</span><span class="dots">' +
        L.slice(0, 6).map(function (e) { return '<i class="dot k-' + (e.tip === 'sk' ? 'sk' : e.tip === 'tas' || e.tip === 'teslim' ? 'tas' : 'top') + '"></i>'; }).join('') + '</span>' + (L.length ? '<span class="ktcnt">' + L.length + '</span>' : '') + '</button>';
    }
    return o + '</div><div class="note">Güne dokununca o haftanın planı açılır. Çizgiler: sağlık kontrolü, toplama ve ürün taşıma; sayı o günün iş sayısıdır. İptal edilen toplama ve sağlık kontrolleri takvime girmez.</div>';
  }
  function scrKtKart(tur, arg) {
    var T = ktT[tur], i = parseInt(arg, 10);
    if (!T || tur !== 'mih' || !(i >= 0 && i < T.n)) return { title: 'Donör kartı', back: true, html: '<div class="page">' + emptyBox('Kayıt bulunamadı', 'Liste yenilenmiş olabilir; kayıtlara dönün.') + '</div>' };
    var o = KT.ozet(T, i, today), a = function (k) { return S(KT.alan(T, i, k)).trim(); }, A = KT.mihAdimlar(T, i, today);
    var sr = function (x, y) { return y ? '<div class="ktsr"><span>' + x + '</span><b>' + h(y) + '</b></div>' : ''; };
    var grup = function (baslik, L) { return !L.length ? '' : '<div class="card pad ktgr"><div class="kth"><h2>' + baslik + '</h2><span class="pillx p-grey">' + L.length + '</span></div></div><div class="card list">' + L.slice(0, 20).map(function (j) { return ktItem(T, tur, j); }).join('') + '</div>'; };
    var html = '<div class="page kt"><div class="card pad"><div class="kth"><h2>' + h(o.ad) + '</h2><span class="pillx ' + o.durum[1] + '">' + h(o.durum[0]) + '</span></div><div class="small muted" style="margin-bottom:6px">' + h(o.alt) + '</div>' +
      sr('Hasta kodu', a('hasta')) + sr('Hasta türü', a('htur')) + sr('Bağışçının adres ili', a('il')) + sr('Toplama merkezi', [a('tm'), a('tmIl')].filter(Boolean).join(' · ')) + sr('Nakil merkezi', [a('nm'), a('nmIl')].filter(Boolean).join(' · ')) + sr('Not', a('not')) +
      '<button class="btn pri block" style="margin-top:12px" data-act="goto" data-h="/kt/' + tur + '/kayit/' + i + '">İş emrini düzenle (bütün alanlar)</button>' +
      '<div class="note">Excel satırı ' + KT.satir(T, i) + (KT.yeniMi(T, i) ? ' · uygulamada eklendi, Excel’e yazılmadı' : KT.degistiMi(T, i) ? ' · ' + Object.keys(T.deg[i]).length + ' alan değişti, Excel’e yazılmadı' : '') + '</div></div>' +
      '<div class="card pad"><div class="formsec">Süreç</div>' + A.map(function (d) {
        return '<div class="ktad"><span class="pillx ' + KT_ADIM[d.durum][1] + ' ktan" aria-hidden="true">' + KT_ADIM[d.durum][0] + '</span><div class="grow"><div class="b">' + h(d.ad) + '</div><div class="t">' + h(d.ana) + '</div>' + (d.alt ? '<div class="m">' + h(d.alt) + '</div>' : '') + '</div>' +
          '<button class="btn sm" data-act="goto" data-h="/kt/' + tur + '/kayit/' + i + '/' + d.bolum + '" aria-label="' + h(d.ad) + ' düzenle">Düzenle</button></div>';
      }).join('') + '<div class="note">Red, erteleme, iptal ve vazgeçme ilgili adımın “Düzenle” düğmesinden işlenir (tablodaki aynı sütunlara yazılır).</div></div>' +
      grup('Aynı bağışçının öbür süreçleri', KT.ayniOlan(T, i, 'barkod')) + grup('Aynı hastanın öbür bağışçıları', KT.ayniOlan(T, i, 'hasta').filter(function (j) { return KT.alan(T, j, 'barkod') !== KT.alan(T, i, 'barkod'); })) + '</div>';
    return { title: 'Donör kartı', back: true, html: html };
  }
  /* ---- Koordinasyon Mihmandarlık · Planlama: haftalık ürün taşıma planı ve personel ataması (bütün bölgelerin personeli) ---- */
  function ktHaftaBas(bas) {
    return '<div class="calhead"><button class="icon" data-act="ktHafta" data-v="-7" aria-label="Önceki hafta">' + I.left + '</button><div class="m">' + DT.fmtShort(bas) + ' – ' + DT.fmt(bas + 6) + '</div>' +
      '<button class="icon" data-act="ktHafta" data-v="7" aria-label="Sonraki hafta">' + I.right + '</button></div>';
  }
  function ktHaftaCubuk(bas) {   // bölgedeki Haftalık Plan’ın tarih çubuğu
    var a = DT.parts(bas), b = DT.parts(bas + 6);
    return '<div class="datebar"><button class="icon" data-act="ktHafta" data-v="-7" aria-label="Önceki hafta">' + I.left + '</button><div class="inp center">' + a.d + ' ' + DT.AYLAR[a.m - 1] + ' – ' + b.d + ' ' + DT.AYLAR[b.m - 1] + ' ' + b.y +
      '</div><button class="icon" data-act="ktHafta" data-v="7" aria-label="Sonraki hafta">' + I.right + '</button></div>' + (bas !== DT.weekStart(today) ? '<button class="btn sm block" data-act="ktHafta" data-v="0" style="margin-bottom:8px">● Bu hafta</button>' : '');
  }
  var ktKisaAd = function (ad) { var w = S(ad).trim().split(/\s+/); return w.length < 2 ? w[0] || '' : w.slice(0, -1).join(' ') + ' ' + w[w.length - 1].charAt(0) + '.'; };
  /* Haftalık planlayıcı (defter görünümü; bölgedeki Haftalık Plan ve Excel’deki haftalık planlayıcı gibi): her gün bir sayfa, görevler şu sırayla:
   * kök hücre toplama, kemik iliği toplama, sağlık kontrolü, ürün taşıma. Sağdaki düğme ürün taşımada atanan personeldir (dokununca atama açılır);
   * toplama ve sağlık kontrolünde süreci izleyen bölge yazar (bu işlerin personeli tabloda tutulmaz). */
  function ktDefterHtml(T, tur, bas) {
    var yalniz = !!ui.ktPlanYalniz, O = yalniz ? [] : KT.mihOlaylar(T, bas, bas + 6, ui.ktBolge), L = KT.mihTasimalar(T, bas, bas + 6, ui.ktBolge);
    var say = { 1: 0, 2: 0, 5: 0, 6: 0 }, persSay = {}, a = function (i, k) { return S(KT.alan(T, i, k)).trim(); };
    var satirlar = function (gun) {
      var R = [];
      O.forEach(function (e) {
        if (e.gun !== gun || (e.tip !== 'top' && e.tip !== 'top2' && e.tip !== 'sk')) return;
        var kemik = DT.fold(a(e.i, 'yontem')).indexOf('kemik') >= 0, g = e.tip === 'sk' ? 5 : kemik ? 2 : 1;
        R.push({ g: g, i: e.i, pill: (PLAN_RENK[g][0]) + (e.tip === 'top2' ? ' · 2. GÜN' : ''), cls: PLAN_RENK[g][1], ad: [a(e.i, 'ad') || a(e.i, 'barkod') || '(adsız)', a(e.i, 'tm') || a(e.i, 'tmIl')].filter(Boolean).join(' · '),
          kim: '<span class="ktwho ro">' + h(a(e.i, 'bolge').replace(/\s*KHBM$/i, '') || '—') + '</span>', bitti: e.durum === 'tamam' });
      });
      L.forEach(function (e) {
        if (e.gun !== gun) return;
        var k1 = a(e.i, 'kurye'), k2 = a(e.i, 'kurye2'), yok = !k1 && !k2, etiket = yok ? 'Ata' : k1 && k2 ? ktKisaAd(k1) + ' / ' + ktKisaAd(k2) : ktKisaAd(k1 || k2);
        [k1, k2].forEach(function (k) { if (k) persSay[k] = (persSay[k] || 0) + 1; }); if (yok) persSay['—'] = (persSay['—'] || 0) + 1;
        R.push({ g: 6, i: e.i, pill: PLAN_RENK[6][0], cls: PLAN_RENK[6][1], ad: [a(e.i, 'tm') || a(e.i, 'tmIl') || a(e.i, 'ad'), a(e.i, 'nm') || a(e.i, 'nmIl')].filter(Boolean).join(' → ') + (e.tarihli ? '' : ' · tarih girilmemiş'),
          kim: '<button class="ktwho' + (yok ? ' none' : '') + '" data-act="goto" data-h="/kt/' + tur + '/ata/' + e.i + '" aria-label="Personel ata: ' + h(a(e.i, 'ad') || a(e.i, 'barkod')) + '">' + h(etiket) + '</button>', bitti: e.teslim });
      });
      return R.sort(function (x, y) { return x.g - y.g || x.i - y.i; });
    };
    var html = '';
    for (var k = 0; k < 7; k++) {
      var gun = bas + k, p = DT.parts(gun), R = satirlar(gun);
      R.forEach(function (r) { say[r.g]++; });
      html += '<div class="nb' + (gun === today ? ' today' : '') + '"><div class="nbh' + (holMap[gun] ? ' hol' : '') + '"><b>' + DT.GUNLER_B[k] + '</b> ' + pad2(p.d) + '.' + pad2(p.m) + (holMap[gun] ? ' · ' + h(holMap[gun]) : '') +
        '<span class="grow"></span><span class="tiny">' + R.length + ' görev</span></div>' + (R.length ? R.map(function (r) {
          return '<div class="nbr' + (r.bitti ? ' ktbitti' : '') + '"><span class="pillx ' + r.cls + '">' + h(r.pill) + '</span><span class="grow ellipsis" data-act="goto" data-h="/kt/' + tur + '/kart/' + r.i + '">' + h(r.ad) + '</span>' + r.kim + '</div>';
        }).join('') : '<div class="nbr"><span class="grow muted">Görev yok</span></div>') + '</div>';
    }
    var bekleyen = L.filter(function (e) { return !e.atanan && !e.teslim; }).length;
    return '<div class="summary">' + L.length + ' ürün taşıma · ' + L.filter(function (e) { return e.atanan; }).length + ' taşımaya personel atandı' + (bekleyen ? ' · ' + bekleyen + ' taşıma personel bekliyor' : '') + '</div>' + html +
      '<div class="sec-title">Hafta özeti</div><div class="card pad">' + tbl(['İşlem', 'Görev'], (yalniz ? [6] : [1, 2, 5, 6]).map(function (g) { return [PLAN_RENK[g][0], say[g]]; })) + '<div class="hr"></div>' +
      tbl(['Ürün taşıma personeli', 'Görev'], Object.keys(persSay).sort(function (x, y) { return (x === '—') - (y === '—') || persSay[y] - persSay[x] || x.localeCompare(y, 'tr'); }).map(function (n) { return [n === '—' ? 'Atanmamış' : n, persSay[n]]; })) +
      '<div class="note">Ürün taşıma satırındaki düğmeye dokunup taşıma tarihini ve personeli seçin; satırın adına dokununca donör kartı açılır. Taşıma tarihi girilmemiş iş emirleri toplama gününde yazılır. ' +
      'Toplama ve sağlık kontrolünde sağda süreci izleyen bölge yazar. İptal edilen toplama ve sağlık kontrolleri plana girmez.</div></div>';
  }
  function ktPersonelListe(T, tur, bas) {
    var G = KT.mihGorevler(T, bas, bas + 6), ara = DT.fold(ui.ktPerAra || '').trim(), P = KT.mihPersonel(T).filter(function (p) { return !ara || DT.fold(p.ad + ' ' + p.bolge).indexOf(ara) >= 0; });
    if (!P.length) return '<div class="card">' + emptyBox('Personel bulunamadı', ara ? 'Aramayı değiştirin.' : 'Çalışma kitabının LİSTE sayfasında personel ve bölge listesi yok; tabloda da kurye adı geçmiyor.') + '</div>';
    var grup = {}, sira = [], gorevli = 0;
    P.forEach(function (p) { var b = p.bolge || 'Bölgesi yazılmamış'; if (!grup[b]) { grup[b] = []; sira.push(b); } grup[b].push(p); if (G[KT.adAnahtar(p.ad)]) gorevli++; });
    return '<div class="summary">' + P.length + ' personel · ' + sira.length + ' bölge · bu hafta ' + gorevli + ' kişi görevli</div>' + sira.map(function (b) {
      return '<div class="card pad ktgr"><div class="kth"><h2>' + h(b) + '</h2><span class="pillx p-grey">' + grup[b].length + '</span></div></div><div class="card list">' + grup[b].map(function (p) {
        var gv = (G[KT.adAnahtar(p.ad)] || []).slice().sort(function (x, y) { return x.gun - y.gun; });
        return '<div class="item ktper"' + basHarfRozet(p.ad) + '><div class="t1"><span class="name">' + h(p.ad) + '</span><span class="pillx ' + (gv.length ? 'p-pri' : 'p-grey') + '">' + (gv.length ? gv.length + ' görev' : 'boş') + '</span></div>' +
          (gv.length ? '<div class="t3">' + gv.map(function (x) {
            return '<button class="pillx p-tas ktgv" data-act="goto" data-h="/kt/' + tur + '/ata/' + x.i + '">' + DT.GUNLER[DT.weekday(x.gun) - 1].slice(0, 3) + ' ' + DT.fmtShort(x.gun) + ' · ' + x.rol + '. kurye · ' + h(S(KT.alan(T, x.i, 'nmIl') || KT.alan(T, x.i, 'nm') || KT.alan(T, x.i, 'barkod') || '')) + '</button>';
          }).join('') + '</div>' : '') + '</div>';
      }).join('') + '</div>';
    }).join('');
  }
  function ktAtamaHtml(tur) {
    var T = ktT[tur], kip = ui.ktAtaKip === 'per' ? 'per' : 'tas', bas = ui.ktHafta != null ? ui.ktHafta : DT.weekStart(today);
    var o = '<div class="toolbar"><div class="seg sub ktkip">' + [['tas', 'Planlayıcı'], ['per', 'Personel']].map(function (k) { return '<button class="' + (kip === k[0] ? 'on' : '') + '" data-act="ktAtaKip" data-v="' + k[0] + '">' + k[1] + '</button>'; }).join('') + '</div>' +
      (kip === 'tas' ? ktBolgeSec() : '<div class="search grow">' + I.search + '<input class="inp" type="search" placeholder="Personel ya da bölge ara…" value="' + h(ui.ktPerAra || '') + '" data-ui="ktPerAra" aria-label="Personel ara"></div>') + '</div>';
    if (kip === 'per') return o + '<div class="page">' + ktHaftaCubuk(bas) + '</div><div id="ktper">' + ktPersonelListe(T, tur, bas) + '</div>';
    return o + '<div class="page ktdefter">' + ktHaftaCubuk(bas) + '<button class="btn sm' + (ui.ktPlanYalniz ? ' pri' : '') + '" data-act="ktPlanYalniz" style="margin-bottom:8px">' + (ui.ktPlanYalniz ? '✓ ' : '') + 'Yalnız ürün taşıma</button>' + ktDefterHtml(T, tur, bas) + '</div>';
  }
  function scrKtAta(tur, arg) {
    var T = ktT[tur], i = parseInt(arg, 10);
    if (!T || tur !== 'mih' || !(i >= 0 && i < T.n)) return { title: 'Personel ataması', back: true, html: '<div class="page">' + emptyBox('Kayıt bulunamadı', 'Liste yenilenmiş olabilir; planlamaya dönün.') + '</div>' };
    var a = function (k) { return KT.alan(T, i, k); }, st = function (k) { return S(a(k)).trim(); }, o = KT.ozet(T, i, today), gn = function (v) { return typeof v === 'number' && v > 20000 && v < 80000 ? Math.floor(v) : null; };
    var rt = gn(a('rtop')), top = rt != null ? rt : gn(a('top')), t2 = gn(a('top2')), tast = gn(a('tast')), oneri = tast != null ? tast : t2 != null ? t2 : top;
    var hb = DT.weekStart(oneri != null ? oneri : today), G = KT.mihGorevler(T, hb, hb + 6), P = KT.mihPersonel(T), grup = {}, sira = [];
    P.forEach(function (p) { var b = p.bolge || 'Bölgesi yazılmamış'; if (!grup[b]) { grup[b] = []; sira.push(b); } grup[b].push(p); });
    var sec = function (ad, deger) {
      var bulundu = false, ic = sira.map(function (b) {
        return '<optgroup label="' + h(b) + '">' + grup[b].map(function (p) {
          var gv = (G[KT.adAnahtar(p.ad)] || []).filter(function (x) { return x.i !== i; }), ayni = oneri != null && gv.some(function (x) { return x.gun === oneri; }), on = !!deger && KT.adAnahtar(deger) === KT.adAnahtar(p.ad);
          if (on) bulundu = true;
          return '<option value="' + h(p.ad) + '"' + (on ? ' selected' : '') + '>' + h(p.ad) + (gv.length ? ' · bu hafta ' + gv.length + ' görev' + (ayni ? ' (aynı gün)' : '') : '') + '</option>';
        }).join('') + '</optgroup>';
      }).join('');
      return '<select class="inp" id="kta_' + ad + '" name="' + ad + '"><option value="">— atanmadı —</option>' + ic + (deger && !bulundu ? '<option selected>' + h(deger) + '</option>' : '') + '</select>';
    };
    var cv = KT.C(T, 'vasita'), va = null; KT.alanlar(T).forEach(function (b) { b.alan.forEach(function (x) { if (x.c === cv) va = x; }); });
    var vL = va ? (va.sec || va.oner || []) : [], vs = st('vasita');
    var sr = function (x, y) { return y ? '<div class="ktsr"><span>' + x + '</span><b>' + h(y) + '</b></div>' : ''; };
    var html = '<div class="page kt"><div class="card pad"><div class="kth"><h2>' + h(o.ad) + '</h2><span class="pillx ' + o.durum[1] + '">' + h(o.durum[0]) + '</span></div><div class="small muted" style="margin-bottom:6px">' + h(o.alt) + '</div>' +
      sr('Toplama', [top != null ? DT.fmt(top) + (t2 != null ? ' ve ' + DT.fmt(t2) : '') : '', st('tm'), st('tmIl')].filter(Boolean).join(' · ')) + sr('Nakil merkezi', [st('nm'), st('nmIl')].filter(Boolean).join(' · ')) + sr('Yöntem', KT.basHarf(st('yontem'))) +
      '<button class="btn block" style="margin-top:10px" data-act="goto" data-h="/kt/' + tur + '/kart/' + i + '">Donör kartını aç</button></div>' +
      '<form id="ktata" autocomplete="off"><div class="card pad"><div class="formsec">Ürün taşıma ataması</div>' +
      (KT.C(T, 'tast') >= 0 ? '<div class="field"><label for="kta_tast">ÜRÜN TAŞIMA TARİHİ</label><input class="inp" type="date" id="kta_tast" name="tast" value="' + (oneri != null ? DT.iso(oneri) : '') + '">' + (tast == null && oneri != null ? '<div class="hint">Toplama tarihinden önerildi; kaydedince tabloya yazılır.</div>' : '') + '</div>' : '') +
      (KT.C(T, 'kurye') >= 0 ? '<div class="field"><label for="kta_kurye">1. KURYE</label>' + sec('kurye', st('kurye')) + '</div>' : '') +
      (KT.C(T, 'kurye2') >= 0 ? '<div class="field"><label for="kta_kurye2">2. KURYE (TESLİM EDEN)</label>' + sec('kurye2', st('kurye2')) + '</div>' : '') +
      (cv >= 0 ? '<div class="field"><label for="kta_vasita">VASITA</label><select class="inp" id="kta_vasita" name="vasita"><option value="">— boş —</option>' + vL.map(function (x) { return '<option' + (x === vs ? ' selected' : '') + '>' + h(x) + '</option>'; }).join('') + (vs && vL.indexOf(vs) < 0 ? '<option selected>' + h(vs) + '</option>' : '') + '</select></div>' : '') +
      '<div class="note">Listede bütün bölgelerin personeli bölgesine göre sıralıdır (' + P.length + ' kişi). Görev sayıları ' + DT.fmtShort(hb) + ' – ' + DT.fmt(hb + 6) + ' haftasına göredir.</div></div>' +
      '<div class="btns"><button class="btn pri" type="submit">Atamayı kaydet</button>' + (st('kurye') || st('kurye2') ? '<button type="button" class="btn danger" data-act="ktAtaKaldir" data-v="' + tur + '" data-i="' + i + '">Personeli kaldır</button>' : '') + '</div></form></div>';
    return { title: 'Personel ataması', back: true, html: html, after: function () {
      var f = $('#ktata'); if (f) f.addEventListener('submit', function (e) { e.preventDefault(); ktAtaKaydet(tur, i, f, false); });
    } };
  }
  function ktAtaKaydet(tur, i, f, onayli) {
    var T = ktT[tur]; if (!T) return;
    var al = function (ad) { var el = f.elements[ad]; return el ? el.value : undefined; }, tv = al('tast'), o = { kurye: al('kurye'), kurye2: al('kurye2'), vasita: al('vasita') };
    if (tv !== undefined) o.tast = KT.cevir(T, KT.C(T, 'tast'), tv);
    if (o.kurye && o.kurye2 && KT.adAnahtar(o.kurye) === KT.adAnahtar(o.kurye2)) { toast('1. ve 2. kurye aynı kişi olamaz'); return; }
    if ((o.kurye || o.kurye2) && typeof o.tast !== 'number') { toast('Personel atamak için ürün taşıma tarihini girin'); return; }
    if (!onayli && typeof o.tast === 'number') {   // aynı gün başka taşımada görevli personel: uyarılır, engellenmez
      var G = KT.mihGorevler(T, o.tast, o.tast), cakisan = [o.kurye, o.kurye2].filter(function (ad) { return ad && (G[KT.adAnahtar(ad)] || []).some(function (x) { return x.i !== i; }); });
      if (cakisan.length) { confirmSheet('Aynı gün başka görevi var', cakisan.join(', ') + ' ' + DT.fmt(o.tast) + ' günü başka bir ürün taşımada da görevli.', 'Yine de ata', false, function () { ktAtaKaydet(tur, i, f, true); }); return; }
    }
    var r = KT.mihAta(T, i, o);
    if (!r.degisen) { toast('Değişiklik yok'); return; }
    ktDeltaYaz(tur).then(function () { return ktGmYenile(tur); });
    toast('Atama kaydedildi · Excel’e yazılmadı');
    history.back();
  }
  function scrKt(tur, sub, arg, arg2) {
    var tn = window.KT && KT.TANIM[tur];
    if (!tn) return { title: 'Koordinasyon', back: true, html: '<div class="page">' + emptyBox('Sayfa bulunamadı', 'Ana sayfadan bölümünüzü açın.') + '</div>' };
    ktYukle(tur); ktTurAyarla(tur);
    var baslik = 'Türkiye · ' + tn.kisa, T = ktT[tur];
    if (ktHazir[tur] !== 2) return { title: baslik, html: '<div class="page"><div class="card pad muted">Tablo yükleniyor…</div></div>' };
    if (sub === 'kayit') return scrKtKayit(tur, arg, arg2);
    if (sub === 'kart') return scrKtKart(tur, arg);
    if (sub === 'ata') return scrKtAta(tur, arg);
    var mih = tur === 'mih';
    sub = sub === 'takip' || sub === 'dosya' || (mih && (sub === 'plan' || sub === 'arsiv')) ? sub : '';
    if ((sub === '' || sub === 'arsiv') && ui.ktSub !== sub) { ui.ktSub = sub; ui.ktKat = ''; ui.ktLim = 60; }
    var ds = T ? KT.degisimSay(T) : { deg: 0, yeni: 0 }, dn = ds.deg + ds.yeni;
    if (!dn) ui.ktDeg = false;   // değişiklik kalmadıysa “yalnız değişenler” süzgeci de kalkar
    var html = '<div class="page flush kt">' + gBaslik(KT_RENK[tur], KT_IKON[tur], upperTR('Koordinasyon · ' + tn.kisa), T ? num(T.n) + ' kayıt · 18 bölge · ' + h(T.sayfa) : h(tn.sayfa[0]) + ' sayfalı Excel dosyası bekleniyor') +
      '<div class="seg sub">' + (mih ? [['', 'Donör Kayıt'], ['plan', 'Planlama'], ['takip', 'Takip'], ['arsiv', 'Arşiv'], ['dosya', 'Dosya']] : [['', 'Kayıtlar'], ['takip', 'Takip'], ['dosya', 'Dosya']]).map(function (s) { return '<button class="' + (sub === s[0] ? 'on' : '') + '" data-act="goto" data-h="/kt/' + tur + (s[0] ? '/' + s[0] : '') + '">' + s[1] + '</button>'; }).join('') +
      '<button data-act="goto" data-h="/gm/' + KT_GMSAYFA[tur] + '">İstatistik</button></div>';
    if (!T) return { title: baslik, html: html + '<div class="page">' + ktBosHtml(tur) + '</div></div>' };
    if (dn && sub !== 'dosya') html += '<div class="ktbant"><span><b>' + [ds.deg ? ds.deg + ' kayıt değişti' : '', ds.yeni ? ds.yeni + ' kayıt eklendi' : ''].filter(Boolean).join(', ') + '</b> · Excel’e yazılmadı</span>' +
      '<button class="btn sm pri" data-act="ktYaz" data-v="' + tur + '">Excel’e yaz</button></div>';
    // Mihmandarlık: Takip = haftanın işleri, aylık takvim ve bekleyen işler · Planlama = haftalık ürün taşıma planı ve personel ataması
    if (sub === 'takip') return { title: baslik, html: html + (mih ? ktPlanHtml(tur) : ktTakipHtml(tur)) + '</div>' };
    if (sub === 'plan') return { title: baslik, html: html + ktAtamaHtml(tur) + '</div>' };
    if (sub === 'dosya') return { title: baslik, html: html + ktDosyaHtml(tur) + '</div>' };
    var Y = KT.yillar(T);
    html += '<div class="toolbar"><div class="search grow">' + I.search + '<input class="inp" type="search" placeholder="' + h(tur === 'es' ? 'Unit no, hasta kodu, il, not…' : tur === 'mih' ? 'Ad soyad, barkod, hasta kodu, merkez…' : 'Harcama kalemi, ad, not…') + '" value="' + h(ui.ktAra || '') + '" data-ui="ktAra" aria-label="Kayıt ara"></div></div>' +
      '<div class="toolbar">' + ktBolgeSec() + '<select class="inp" data-ui="ktYil" aria-label="Yıl"><option value="">Tüm yıllar</option>' + Y.map(function (y) { return '<option' + (String(ui.ktYil) === String(y) ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select></div>' +
      (mih && sub === '' && !dn ? '' : '<div class="toolbar">' + (mih && sub === '' ? '' : '<select class="inp" data-ui="ktKat" aria-label="Durum"><option value="">' + (mih ? 'Arşivin tümü' : 'Tüm durumlar') + '</option>' +
        tn.kat.filter(function (k) { return !mih || k[0] !== 'surec'; }).map(function (k) { return '<option value="' + k[0] + '"' + (ui.ktKat === k[0] ? ' selected' : '') + '>' + h(k[1]) + '</option>'; }).join('') + '</select>') +
      (dn ? '<button class="btn sm' + (ui.ktDeg ? ' pri' : '') + '" data-act="ktDeg">Yalnız değişenler (' + dn + ')</button>' : '') + '</div>') +
      '<div id="ktlist">' + ktListeHtml(tur) + '</div></div><button class="fab" data-act="goto" data-h="/kt/' + tur + '/kayit/yeni" aria-label="' + (mih ? 'Yeni iş emri' : 'Yeni kayıt') + '">' + I.plus + '</button>';
    return { title: baslik, html: html };
  }
  /* ---- kayıt kartı: tablonun bütün sütunları, dosyadaki adları ve sırasıyla ---- */
  function scrKtKayit(tur, arg, bolumNo) {
    var T = ktT[tur], tn = KT.TANIM[tur], yeni = arg === 'yeni', i = yeni ? -1 : parseInt(arg, 10), mih = tur === 'mih';
    var VS = yeni && T ? KT.yeniVarsayilan(T) : {}, BL = T ? KT.alanlar(T) : [], bn = bolumNo != null && !yeni && BL[+bolumNo] ? +bolumNo : -1;
    if (!T || (!yeni && !(i >= 0 && i < T.n))) return { title: 'Kayıt', back: true, html: '<div class="page">' + emptyBox('Kayıt bulunamadı', 'Liste yenilenmiş olabilir; kayıtlara dönün.') + '</div>' };
    var secenek = function (L, v) { var var_ = false, o = L.map(function (x) { var on = v != null && x === v; if (on) var_ = true; return '<option' + (on ? ' selected' : '') + '>' + h(x) + '</option>'; }).join(''); return '<option value="">— boş —</option>' + o + (v != null && !var_ ? '<option selected>' + h(v) + '</option>' : ''); };
    var alanHtml = function (a) {
      var v = yeni ? (VS[a.c] == null ? null : VS[a.c]) : KT.al(T, i, a.c), ad = 'c' + a.c, lab = '<label for="kt_' + ad + '">' + h(a.ad) + '</label>', cls = 'field' + (a.uzun ? ' genis' : '');
      if (a.gizli) return '<div class="' + cls + '"><label>' + h(a.ad) + '</label><div class="ktro"><span class="muted">Uygulamaya alınmaz; Excel dosyasında durur</span></div></div>';
      if (a.ustune && (v == null || typeof v === 'number')) return '<div class="' + cls + '">' + lab + '<input class="inp" type="date" id="kt_' + ad + '" name="' + ad + '" value="' + (v != null ? DT.iso(Math.floor(v)) : '') + '">' +
        '<div class="hint">Dosyada formülle hesaplanır. Buraya başka bir tarih yazarsanız o kayıtta formülün yerine geçer.</div></div>';
      if (a.hesap) return '<div class="' + cls + '"><label>' + h(a.ad) + '</label><div class="ktro">' + (v != null ? h(KT.goster(T, a.c, v)) : '<span class="muted">Excel hesaplar</span>') + '</div></div>';
      if (a.tip === 'tarih' && (v == null || typeof v === 'number')) return '<div class="' + cls + '">' + lab + '<input class="inp" type="date" id="kt_' + ad + '" name="' + ad + '" value="' + (v != null ? DT.iso(Math.floor(v)) : '') + '"></div>';
      if (a.sec) return '<div class="' + cls + '">' + lab + '<select class="inp" id="kt_' + ad + '" name="' + ad + '">' + secenek(a.sec, v == null ? null : S(v)) + '</select></div>';
      if (a.uzun) return '<div class="' + cls + '">' + lab + '<textarea class="inp" rows="3" id="kt_' + ad + '" name="' + ad + '">' + h(v == null ? '' : v) + '</textarea></div>';
      var deger = v == null ? '' : typeof v === 'number' ? String(v).replace('.', ',') : v;
      return '<div class="' + cls + '">' + lab + '<input class="inp" id="kt_' + ad + '" name="' + ad + '" value="' + h(deger) + '"' + (a.tip === 'sayi' ? ' inputmode="decimal"' : '') + (a.oner ? ' list="ktdl_' + a.c + '"' : '') + '>' +
        (a.oner ? '<datalist id="ktdl_' + a.c + '">' + a.oner.map(function (x) { return '<option value="' + h(x) + '">'; }).join('') + '</datalist>' : '') +
        (a.tip === 'tarih' ? '<div class="hint" style="color:var(--red)">Excel’de tarih değil, yazı olarak girilmiş. GG.AA.YYYY biçiminde düzeltin.</div>' : '') + '</div>';
    };
    var ust = '';
    if (!yeni) {
      var o = KT.ozet(T, i, today);
      ust = '<div class="card pad"><div class="kth"><h2>' + h(o.ad) + '</h2><span class="pillx ' + o.durum[1] + '">' + h(o.durum[0]) + '</span></div><div class="small muted">' + h(o.alt) + '</div>' +
        (o.rozet.length ? '<div class="t3" style="margin-top:8px">' + o.rozet.map(function (z) { return '<span class="pillx ' + z[1] + '">' + h(z[0]) + '</span>'; }).join('') + '</div>' : '') +
        '<div class="note">Excel satırı ' + KT.satir(T, i) + (KT.yeniMi(T, i) ? ' · uygulamada eklendi, Excel’e yazılmadı' : KT.degistiMi(T, i) ? ' · ' + Object.keys(T.deg[i]).length + ' alan değişti, Excel’e yazılmadı' : '') + '</div></div>';
    } else ust = '<div class="card pad"><h2>' + (mih ? 'Yeni iş emri' : 'Yeni kayıt') + '</h2><div class="small muted">' + h(tn.ad) + ' tablosunun sonuna eklenir (Excel satırı ' + (T.sonSatir + 1 + (T.n - T.n0)) + '). Formüllü sütunları Excel doldurur.' +
      (Object.keys(VS).length ? ' Excel’de bu satırda hazır duran değerler forma getirildi.' : '') + '</div></div>';
    var html = '<div class="page kt">' + ust + '<form id="ktform" autocomplete="off">' + BL.map(function (b, j) {
      return bn >= 0 && j !== bn ? '' : '<div class="card pad"><div class="formsec">' + h(b.ad) + '</div><div class="ktgrid">' + b.alan.map(alanHtml).join('') + '</div></div>';
    }).join('') + '<div class="btns"><button class="btn pri" type="submit">' + (yeni ? (mih ? 'İş emrini ekle' : 'Kaydı ekle') : 'Kaydet') + '</button>' +
      (!yeni && KT.yeniMi(T, i) ? '<button type="button" class="btn danger" data-act="ktKayitSil" data-v="' + tur + '" data-i="' + i + '">Kaydı sil</button>' : '') +
      (!yeni && !KT.yeniMi(T, i) && KT.degistiMi(T, i) ? '<button type="button" class="btn" data-act="ktKayitGeri" data-v="' + tur + '" data-i="' + i + '">Değişiklikleri geri al</button>' : '') + '</div></form></div>';
    return { title: yeni ? (mih ? 'Yeni iş emri' : 'Yeni kayıt · ' + tn.kisa) : bn >= 0 ? BL[bn].ad : mih ? 'İş emri' : tn.kisa + ' kaydı', back: true, html: html, after: function () {
      var f = $('#ktform'); if (f) f.addEventListener('submit', function (e) { e.preventDefault(); ktFormKaydet(tur, i, f, false); });
    } };
  }
  function ktFormKaydet(tur, i, f, onayli) {
    var T = ktT[tur], V = {};
    if (!T) return;
    Array.prototype.forEach.call(f.elements, function (el) { var m = /^c(\d+)$/.exec(el.name || ''); if (m) V[+m[1]] = KT.cevir(T, +m[1], el.value); });
    var D = KT.denetle(T, i, V, today);
    if (D.hata.length) { openSheet('<h3>Kayıt eksik ya da hatalı</h3><div class="sub">' + D.hata.map(h).join('<br>') + '</div><div class="btns"><button class="btn pri" data-act="closeSheet">Tamam</button></div>'); return; }
    if (D.uyari.length && !onayli) { confirmSheet('Kaydetmeden önce bakın', D.uyari.join(' · '), 'Yine de kaydet', false, function () { ktFormKaydet(tur, i, f, true); }); return; }
    var r = KT.kaydet(T, i, V);
    if (!r.yeni && !r.degisen) { toast('Değişiklik yok'); return; }
    ktDeltaYaz(tur).then(function () { return ktGmYenile(tur); });
    toast(r.yeni ? 'Kayıt eklendi · Excel’e yazılmadı' : r.degisen + ' alan değişti · Excel’e yazılmadı');
    if (r.yeni) go('/kt/' + tur + (tur === 'mih' ? '/kart/' : '/kayit/') + r.i, true); else if (tur === 'mih') history.back(); else render(true);   // Mihmandarlık: donör kartına dönülür
  }
  // Excel’e yaz: özgün dosya + değişiklikler → aynı çalışma kitabı; yazılan dosya bu cihazda yeni temel olur
  function ktExcelYaz(tur, eposta) {
    var T = ktT[tur]; if (!T) return;
    busy(true, 'Excel dosyası hazırlanıyor…', true);
    IDB.get('ktf:' + tur).then(function (f) {
      if (!f || !f.buf) throw new Error('özgün dosya bu cihazda yok; dosyayı yeniden alın');
      return XLSXTablo.tabloYaz(f.buf, KT.yazim(T)).then(function (R) {
        var ad = KT.dosyaAdi(T, today), yeniBuf = R.bytes.buffer.slice(R.bytes.byteOffset, R.bytes.byteOffset + R.bytes.byteLength);
        KT.temelYap(T, ad);
        return Promise.all([IDB.put('kt:' + tur, KT.disa(T)), IDB.put('ktf:' + tur, { ad: ad, buf: yeniBuf }), IDB.del('ktd:' + tur)]).then(function () {
          busy(false);
          if (eposta) emailFile(R.bytes, ad, XLSX_MIME, 'Koordinasyon · ' + KT.TANIM[tur].ad, KT.TANIM[tur].ad + ' (Donör Takip’te güncellendi). Excel dosyayı açınca formülleri yeniden hesaplar.');
          else saveFile(R.bytes, ad, XLSX_MIME);
          toast('Excel’e yazıldı: ' + R.degisen + ' hücre' + (R.eklenen ? ', ' + R.eklenen + ' yeni kayıt' : '') + (R.formulAtlandi ? ' · ' + R.formulAtlandi + ' formül hücresi atlandı' : ''));
          ktGmYenile(tur); render(true);
        });
      });
    }).catch(function (e) { busy(false); console.error(e); toast('Excel’e yazılamadı: ' + ((e && e.message) || e)); });
  }
  // Koordinasyon ana sayfası: bölüm düğmeleri birimin Türkiye tablosunu açar
  function ktAnaBtns() {
    var btn = function (h0, renk, ikon, ad, alt, canli) {
      return '<button class="anabtn" style="' + renkStil(renk) + '" data-act="goto" data-h="' + h0 + '"><span class="wm" aria-hidden="true">' + ikon + '</span><span class="ai">' + ikon + '</span>' +
        '<span class="grow"><span class="gt">' + h(ad) + '</span><span class="gs">' + h(alt) + '</span>' + (canli ? '<span class="gc">' + h(canli) + '</span>' : '') + '</span><span class="ar">' + I.right + '</span></button>';
    };
    var ALT = { es: 'Türkiye eşleşme kayıtları: numune, DTL teslim, durum', mih: 'Türkiye süreçleri: sağlık kontrolü, toplama, ürün taşıma', mali: 'Türkiye giderleri: bölge, fonksiyon, harcama kalemi' };
    var kart = function (tur) {
      if (!ktAcik(tur) || !window.KT) return '';
      ktYukle(tur);
      var T = ktT[tur], ds = T ? KT.degisimSay(T) : null, dn = ds ? ds.deg + ds.yeni : 0;
      return btn('/kt/' + tur, KT_RENK[tur], KT_IKON[tur], upperTR(KT.TANIM[tur].kisa), ALT[tur],
        ktHazir[tur] !== 2 ? 'Yükleniyor…' : !T ? 'Tabloyu alın (' + KT.TANIM[tur].sayfa[0] + ' sayfalı Excel)' : num(T.n) + ' kayıt · 18 bölge' + (dn ? ' · ' + dn + ' değişiklik Excel’e yazılmadı' : ''));
    };
    return '<div class="anabtns">' + kart('es') + kart('mih') + kart('mali') +
      btn(koorBirim() ? '/gm/' + KOOR_GMSAYFA[koorBirim()] : '/gm', GROUPS.dashboard.renk, I.chart, GROUPS.dashboard.ad, 'Türkiye istatistikleri · 18 bölge birlikte', gmVar() ? 'Tablolarınızdan kendiliğinden güncellenir' : 'Tablo alınınca dolar') + '</div>';
  }

  /* ---- dosya alma ---- */
  function gmDosyalar(files) {
    var L = Array.prototype.slice.call(files || []), ok = [], hata = [];
    if (!L.length || !window.GM) return;
    busy(true, 'Excel dosyası okunuyor…', true);
    var oku = function (f) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = function () { rej(new Error('okunamadı')); }; r.readAsArrayBuffer(f); }); };
    var sira = Promise.resolve();
    L.forEach(function (f, i) {
      sira = sira.then(function () {
        busy(true, (L.length > 1 ? (i + 1) + ' / ' + L.length + ' · ' : '') + f.name + ' okunuyor…', true);
        return new Promise(function (r) { setTimeout(r, 30); }).then(function () { return oku(f); }).then(function (buf) { return gmBufferAl(buf, f.name); })
          .then(function (ad) { ok.push(ad); }, function (e) { console.warn(e); hata.push(f.name + ': ' + ((e && e.message) || e)); });
      });
    });
    sira.then(function () { return ok.length ? gmKaydet() : null; }).then(function () {
      busy(false);
      gmSonHata = hata;
      toast((ok.length ? 'Alındı: ' + ok.join(', ') : 'Dosya alınmadı') + (hata.length ? ' · ' + hata.length + ' dosya alınmadı (Veri sayfasında)' : ''));
      if (hata.length && !(route()[0] === 'gm' && route()[1] === 'veri')) go('/gm/veri');
      else if (koorMu() && ok.length && gmSonTur && ktAcik(gmSonTur) && route()[0] !== 'gm') { if (location.hash === '#/kt/' + gmSonTur) render(true); else go('/kt/' + gmSonTur); }   // Koordinasyon: tablonun kayıtları açılır
      else if (route()[0] !== 'gm') go('/gm'); else render(true);
    });
  }
  // Bölge içe aktarma düğmesinden (Ana sayfa, Ayarlar, Excel’den veri al, harcama) seçilen dosya bir Koordinasyon / Genel Müdürlük dosyası mı
  // (URUN_TASIMA ya da GİDER sayfası)? Öyleyse Türkiye verisine alır, sayfasını açar ve true döner; değilse false (bölge içe aktarması sürer).
  function gmDosyaYakala(buf, ad) {
    if (!window.GM || !gmDepo || personelMi()) return Promise.resolve(false);
    return XLSXIO.openWorkbook(buf).then(function (wb) {
      var t = GM.tani(wb.sheetNames);
      if ((t !== 'mih' && t !== 'mali') || wb.sheetNames.indexOf('Donör Kayıt') >= 0) return false;
      var a = gmAlan(), sayfa = ktAcik(t) ? '/kt/' + t : '/gm/' + (t === 'mih' ? 'surec' : 'mali');
      if (a && a !== t) { busy(false); toast(GM.AD[t] + ' dosyası ' + rolAd(rol) + ' rolünde alınmaz'); return true; }
      busy(true, GM.AD[t] + ' okunuyor…', true);
      return gmBufferAl(buf, ad).then(function (sonuc) {
        return gmKaydet().then(function () { busy(false); gmSonHata = []; toast('Alındı: ' + sonuc + (ktAcik(t) ? '' : ' · Türkiye ekranında açıldı')); go(sayfa); return true; });
      }, function (e) { busy(false); console.error(e); toast(GM.AD[t] + ' alınamadı: ' + ((e && e.message) || e)); return true; });
    }, function () { return false; });
  }
  // tek dosya: Excel (tür kendiliğinden) ya da başka cihazdan gelen Türkiye verisi (.json) · alınanın adı döner
  function gmBufferAl(buf, ad) {
    var bas = new Uint8Array(buf, 0, Math.min(1, buf.byteLength))[0];
    if (/\.json$/i.test(ad) || bas === 0x7B) {
      var d = JSON.parse(new TextDecoder('utf-8').decode(new Uint8Array(buf))), v = GM.dogrula(d);
      if (!v.ok) return Promise.reject(new Error(v.hata));
      return Promise.resolve(gmJsonAl(d));
    }
    // Excel: tablo bütün sütunlarıyla okunur (Koordinasyon kayıt tablosu, yalnız bu cihazda), Türkiye istatistikleri o tablodan üretilir
    return XLSXIO.openWorkbook(buf).then(function (wb) {
      var tur = GM.tani(wb.sheetNames);
      // Mihmandarlık’ın kendi çalışma kitabı: kayıtlar ANA SAYFA’dadır (başlıklar okurken doğrulanır; bölgenin Donör Takip dosyası değil)
      if (!tur && window.KT && wb.sheetNames.indexOf('Donör Kayıt') < 0 && wb.sheetNames.some(function (n) { return DT.fold(n).trim() === DT.fold('ANA SAYFA'); })) tur = 'mih';
      if (!tur) throw new Error('Bu dosya Koordinasyon / Genel Müdürlük dosyalarından biri değil (ANA TABLO, URUN_TASIMA, ANA SAYFA ya da GİDER sayfası yok)');
      if (gmAlan() && gmAlan() !== tur) throw new Error(GM.AD[tur] + ' dosyası ' + rolAd(rol) + ' rolünde alınmaz');
      var bitir = function (veri) { gmDepo[tur] = veri; gmOn = {}; gmSonTur = tur; return GM.AD[tur] + ' (' + num(veri.n) + ' kayıt)'; };
      if (!window.KT) return GM.oku(buf, { dosya: ad }).then(function (r) { return bitir(r.veri); });
      return IDB.get('ktd:' + tur).catch(function () { return null; }).then(function (dl) {
        var bekleyen = dl ? Object.keys(dl.deg || {}).length + (dl.yeni || []).length : 0;
        if (bekleyen) throw new Error(GM.AD[tur] + ': uygulamada Excel’e yazılmamış ' + bekleyen + ' değişiklik var. Önce Koordinasyon › Dosya’dan “Excel’e yaz” ile dosyayı alın ya da değişiklikleri geri alın');
        return KT.oku(wb, tur, { dosya: ad });
      }).then(function (T) {
        return KT.gmVeri(T, wb, null).then(function (veri) {
          ktT[tur] = T; ktHazir[tur] = 2;
          return Promise.all([IDB.put('kt:' + tur, KT.disa(T)), IDB.put('ktf:' + tur, { ad: ad, buf: buf })]).then(function () { return bitir(veri); });
        });
      });
    });
  }
  function gmJsonAl(d) {
    var n = 0;
    ['es', 'mih', 'mali'].forEach(function (a) { if (d[a] && (!gmDepo[a] || d[a].zaman >= gmDepo[a].zaman)) { gmDepo[a] = d[a]; n++; } });
    gmOn = {};
    return 'Türkiye verisi (' + n + ' bölüm)';
  }
  function gmPaylas(hedef) {
    if (!gmVar()) return;
    var bytes = new TextEncoder().encode(JSON.stringify(GM.disa(gmDepo)));
    if (hedef === 'save') saveFile(bytes, GM.DOSYA, 'application/json');
    else emailFile(bytes, GM.DOSYA, 'application/json', 'Donör Takip · Türkiye verisi', 'Türkiye Geneli verisi (Genel Müdürlük Excel dosyalarından; ad soyad içermez). Donör Takip › Türkiye Geneli › Veri › Excel dosyası al ile açılır.');
  }
  function gmPdf() {
    if (!gmVar()) return;
    busy(true, 'Yönetici raporu hazırlanıyor…');
    setTimeout(function () {
      var m;
      try { var gr = gmDonem(); m = GM.rapor(gmModel(), gmDepo, gr.from, gr.to, today, RP.donemAd(gr.from, gr.to)); } catch (e) { busy(false); console.error(e); toast('Rapor hazırlanamadı: ' + e.message); return; }
      RP.toPdf(m).then(function (bytes) { busy(false); rpSonuc = { m: m, bytes: bytes, bicim: 'pdf', name: m.dosya + '.pdf', mime: 'application/pdf' }; rpSheet(); })
        .catch(function (e) { busy(false); console.error(e); toast('Rapor hazırlanamadı: ' + (e && e.message)); });
    }, 40);
  }

  /* ---- Merkez ayarı (Ayarlar › Merkez) ---- */
  function merkezUyari() {
    if (tgMerkezHazir() || rol === 'genel' || koorMu()) return '';
    return '<div class="card pad" style="border-left:5px solid ' + TG_RENK + '"><h2 style="margin:0 0 4px">Merkezinizi seçin</h2><div class="small muted">Donör Takip artık Türkiye genelinde kullanılıyor. ' +
      'Bu cihazın bölge kan merkezini seçin: şehir içi / dışı hesapları, eşleşme listeleri ve Türkiye geneli paylaşım buna göre çalışır.</div>' +
      '<button class="btn pri block" data-act="goto" data-h="/ayarlar/merkez" style="margin-top:10px">Merkezi seç</button></div>';
  }
  function merkezKarti() {
    var m = tgMerkezHazir() ? DT.MERKEZ : null;
    return '<div class="sec-title">Merkez ve Türkiye geneli</div><div class="card pad">' +
      (m ? '<div style="font-weight:700">' + h(m.ad) + ' · ' + h(m.birim) + '</div><div class="small muted" style="margin:2px 0 10px">' + h(m.kod) + ' · merkez ili ' + h(DT.ilAd()) + ' · ' + h(m.gvm) +
        ' · ' + m.kbm.length + ' bağlı KBM</div>' : '<div class="small muted" style="margin-bottom:10px">Bu cihazın merkezi seçilmedi.</div>') +
      '<div class="btns"><button class="btn' + (m ? '' : ' pri') + '" data-act="goto" data-h="/ayarlar/merkez">' + (m ? 'Merkezi düzenle' : 'Merkezi seç') + '</button>' +
      '<button class="btn" data-act="goto" data-h="/turkiye/veri">' + I.chart + 'Türkiye geneli paylaşım</button></div></div>';
  }
  function scrMerkez() {
    var m = tgMerkezHazir() ? DT.merkezNormal(state.settings.merkez) : null, v = m || DT.merkezVarsayilan('OABKM'), bos = !state.donors.length;
    var html = '<div class="page">' + gBaslik(TG_RENK, I.users, 'MERKEZ', m ? h(v.ad) : 'Bu cihazın bölge kan merkezini seçin') +
      '<form id="mform"><div class="card pad">' +
      '<div class="field"><label for="mf_gvm">Bölge kan merkezi</label><select class="inp" id="mf_gvm" name="gvm">' + (PROFIL === 'koor' ? '<option value="Koordinasyon"' + (v.gvm === 'Koordinasyon' ? ' selected' : '') + '>Koordinasyon Birimi (18 bölge)</option>' : '') + DT.MERKEZLER.map(function (r) {
        return '<option value="' + h(r[0]) + '"' + (r[0] === v.gvm ? ' selected' : '') + '>' + h(r[1]) + '</option>';
      }).join('') + '</select><div class="hint">Eşleşme tablosundaki GVM’nizle aynıdır; devir bölgeleri bundan çıkarılır.</div></div>' +
      '<div class="grid2"><div class="field"><label for="mf_kod">Kısa kod</label><input class="inp" id="mf_kod" name="kod" value="' + h(v.kod) + '" maxlength="12" autocapitalize="characters"></div>' +
      '<div class="field"><label for="mf_il">Merkez ili</label><input class="inp" id="mf_il" name="il" value="' + h(v.il) + '" list="mfIller" autocapitalize="characters"></div></div>' +
      '<datalist id="mfIller">' + HR.ILLER.map(function (il) { return '<option value="' + h(il) + '">'; }).join('') + '</datalist>' +
      '<div class="field"><label for="mf_ad">Merkezin adı</label><input class="inp" id="mf_ad" name="ad" value="' + h(v.ad) + '"></div>' +
      '<div class="field"><label for="mf_birim">Birim</label><input class="inp" id="mf_birim" name="birim" value="' + h(v.birim) + '"></div>' +
      '<div class="field"><label for="mf_ilce">Merkez ilinin ilçeleri</label><textarea class="inp" id="mf_ilce" name="ilceler" rows="3">' + h(v.ilceler.join(', ')) + '</textarea>' +
      '<div class="hint">Harcamada yalnız ilçe yazılan ikamet (ör. KEÇİÖREN) merkez ili sayılır. Virgülle ayırın.</div></div>' +
      '<div class="field"><label for="mf_kbm">Bağlı kan bağış merkezleri (KBM)</label><textarea class="inp" id="mf_kbm" name="kbm" rows="3">' + h(v.kbm.join('\n')) + '</textarea>' +
      '<div class="hint">Her satıra bir KBM, eşleşme tablosundaki yazılışıyla (ör. Ankara KBM).</div></div>' +
      (bos ? '<label class="opt" style="padding:6px 2px" id="mf_temizS"' + (v.gvm === 'Orta Anadolu GVM' ? ' hidden' : '') + '><input type="checkbox" name="temizle" checked><span>Hastane listesini boşalt' +
        '<div class="s">Varsayılan liste Orta Anadolu BKM’nin hastaneleridir (ONKOLOJİ, BİLKENT, ETLİK). Kendi hastanelerinizi Ayarlar › Listeler’den girin.</div></span></label>' : '') +
      '<div class="hint" style="margin-top:6px">Şehir içi / dışı hesapları (aşı yeri, uyarı günleri, harcama konumu) merkez iline göre yapılır. Merkez ayarı yedeğe girer.</div>' +
      '</div><button class="btn pri block">Kaydet</button></form></div>';
    return {
      title: 'Merkez', back: true, html: html, tab: 'home', after: function () {
        var f = $('#mform');
        f.gvm.addEventListener('change', function () {
          var y = DT.merkezVarsayilan(f.gvm.value);
          f.kod.value = y.kod; f.ad.value = y.ad; f.il.value = y.il; f.ilceler.value = y.ilceler.join(', '); f.kbm.value = y.kbm.join('\n');
          var ts = $('#mf_temizS'); if (ts) ts.hidden = f.gvm.value === 'Orta Anadolu GVM';
        });
        f.addEventListener('submit', function (e) {
          e.preventDefault();
          var yeni = DT.merkezNormal({ gvm: f.gvm.value, kod: f.kod.value, ad: f.ad.value, birim: f.birim.value, il: f.il.value, ilceler: f.ilceler.value, kbm: f.kbm.value });
          if (!yeni.il) { toast('Merkez ilini yazın'); f.il.focus(); return; }
          var L = state.lists, eskiKod = m ? m.kod : 'OABKM';
          if (L.prog && (!S(L.prog.Sabit1).trim() || L.prog.Sabit1 === eskiKod)) L.prog.Sabit1 = yeni.kod;   // programdaki merkez başlığı
          if (f.temizle && f.temizle.checked && !(f.temizle.closest('[hidden]'))) { L.hastane = []; L.asiCift = []; L.yatis = []; }
          state.settings.merkez = yeni;
          tgKendi = null;
          commit(false);
          toast('Merkez kaydedildi: ' + yeni.kod + ' · ' + DT.ilAd());
          go(m ? '/ayarlar' : '/', true);
        });
      }
    };
  }
  function replaceState(s, msg) {
    try { if (state.donors.length) localStorage.setItem(PREV, JSON.stringify(state)); } catch (e) { /* yer yoksa geç */ }
    // telefona özgü ayarlar (tablo şablonu, WhatsApp hatırlatması) korunur
    s.settings = s.settings || {};
    if (state.settings && state.settings.tablo && !s.settings.tablo) s.settings.tablo = state.settings.tablo;
    if (state.settings && state.settings.merkez && !s.settings.merkez) s.settings.merkez = state.settings.merkez;   // Excel'den alınan veride merkez yok
    // Excel şablonu bu telefonun belleğindedir; yedekteki şablon bilgisi (başka telefon ya da eski kurulum) taşınmaz
    if (state.settings && state.settings.sablon) s.settings.sablon = state.settings.sablon; else delete s.settings.sablon;
    // Excel'den içe aktarmada harcamalar korunur; donör kimlikleri yeni kayıtlara yeniden bağlanır
    if ((!s.harcama || !s.harcama.length) && state.harcama && state.harcama.length) {
      s.harcama = HR.relink(state.harcama, state.donors, s.donors || []);
      s.ilEslesme = Object.assign({}, state.ilEslesme || {}, s.ilEslesme || {});
    }
    if ((!s.yemekKart || !s.yemekKart.length) && state.yemekKart && state.yemekKart.length) s.yemekKart = HR.relink(state.yemekKart, state.donors, s.donors || []);
    // personel mesai kayıtları: gelen veride yoksa telefondakiler korunur
    var msBos = function (m) { return !m || (!Object.keys(m.gun || {}).length && !(m.gorev || []).length); };
    if (msBos(s.mesai) && !msBos(state.mesai)) s.mesai = state.mesai;
    // gün içi takip işaretleri: gelen veride yoksa telefondakiler yeni kayıtlara bağlanır
    if ((!s.isTakip || !Object.keys(s.isTakip).length) && state.isTakip && Object.keys(state.isTakip).length) s.isTakip = giRelink(state.isTakip, state.donors, s.donors);
    if ((!s.giPlan || !Object.keys(s.giPlan).length) && state.giPlan && Object.keys(state.giPlan).length) s.giPlan = giRelink(state.giPlan, state.donors, s.donors, true);
    if (state.settings && state.settings.gi && !(s.settings && s.settings.gi)) { s.settings = s.settings || {}; s.settings.gi = state.settings.gi; }
    // son izlem görev işaretleri ve ayarları: gelen veride yoksa telefondakiler yeni kayıtlara bağlanır
    if ((!s.izlem || !Object.keys(s.izlem).length) && state.izlem && Object.keys(state.izlem).length) s.izlem = giRelink(state.izlem, state.donors, s.donors, true);
    if (state.settings && state.settings.izlem && !s.settings.izlem) s.settings.izlem = state.settings.izlem;
    if (state.settings && state.settings.rapor && !s.settings.rapor) s.settings.rapor = state.settings.rapor;
    // süreç durma tarihi Excel’de yoktur: telefondaki tarihler yeni kayıtlara bağlanır
    var dtEski = {};
    (state.donors || []).forEach(function (d) { if (d.durTarih != null) dtEski[d.id] = d.durTarih; });
    if (Object.keys(dtEski).length && !(s.donors || []).some(function (d) { return d.durTarih != null; })) {
      var dtYeni = giRelink(dtEski, state.donors, s.donors, true);
      (s.donors || []).forEach(function (d) { if (dtYeni[d.id] != null) d.durTarih = dtYeni[d.id]; });
    }
    // diğer bölge personeli (ürün taşıma) Excel’de yoktur: listesi ve donörlerdeki seçim telefondakinden korunur
    if (state.lists && state.lists.bolgePersonel && s.lists && !s.lists.bolgePersonel) s.lists.bolgePersonel = state.lists.bolgePersonel;
    var bpEski = {};
    (state.donors || []).forEach(function (d) { if (DT.xtrim(d.bolgePers)) bpEski[d.id] = d.bolgePers; });
    if (Object.keys(bpEski).length && !(s.donors || []).some(function (d) { return DT.xtrim(d.bolgePers); })) {
      var bpYeni = giRelink(bpEski, state.donors, s.donors, true);
      (s.donors || []).forEach(function (d) { if (bpYeni[d.id]) d.bolgePers = bpYeni[d.id]; });
    }
    // şehir dışında aşı işareti Excel’de yoktur: gelen donörlerin hiçbirinde yoksa telefondakiler yeni kayıtlara taşınır
    var adEski = {};
    (state.donors || []).forEach(function (d) { if (d.asiDis) adEski[d.id] = d.asiDis; });
    if (Object.keys(adEski).length && !(s.donors || []).some(function (d) { return d.asiDis; })) {
      var adYeni = giRelink(adEski, state.donors, s.donors, true);
      (s.donors || []).forEach(function (d) { if (adYeni[d.id]) d.asiDis = adYeni[d.id]; });
    }
    // aynı kişi kararı Excel’de yoktur: gelen donörlerin hiçbirinde yoksa telefondaki kararlar yeni kayıtlara taşınır
    if ((state.donors || []).some(function (d) { return DT.kisiKod(d); }) && !(s.donors || []).some(function (d) { return DT.kisiKod(d); })) kisiRelink(state.donors, s.donors || []);
    // donör geçmişi Excel’de yoktur: telefondaki geçmiş yeni kayıtlara taşınır, Excel’in getirdiği değişiklikler geçmişe yazılır
    gcRelink(state.donors || [], s.donors || [], /yedek/i.test(S(msg)) ? 'Yedekten yükleme' : 'Excel’den içe aktarma');
    s = migrate(s);
    state = s; gcBaslat(); save(); recompute(); ui.calY = null; ui.calSel = null; ui.progDate = null;
    go('/', true); render(); toast(msg);
  }
  function stamp() { return DT.iso(today); }

  /* ---------------- olaylar ---------------- */
  var ACT = {
    goto: function (el) { go(el.dataset.h, !!el.dataset.replace); },
    back: function () { history.back(); },
    closeSheet: function () { closeSheet(); },
    donor: function (el) { go('/donor/' + el.dataset.id); },
    newDonor: function () { go('/donor/yeni'); },
    editDonor: function (el) { go('/donor/' + el.dataset.id + '/duzenle'); },
    delDonor: function (el) {
      var x = byId[el.dataset.id]; if (!x) return;
      confirmSheet('Kaydı sil', (x.d.ad || x.d.hk) + ' kaydı ve görev atamaları silinecek.', 'Sil', true, function () {
        state.donors = state.donors.filter(function (d) { return d.id !== x.d.id; });
        Object.keys(state.overrides).forEach(function (k) { if (k.indexOf(x.d.id + '|') === 0) delete state.overrides[k]; });
        Object.keys(state.isTakip || {}).forEach(function (k) { if (k.indexOf(x.d.id + '|') === 0) delete state.isTakip[k]; });
        if (state.giPlan) delete state.giPlan[x.d.id];
        if (state.izlem) delete state.izlem[x.d.id];
        save(); recompute(); toast('Kayıt silindi'); history.back();
      });
    },
    copyDonor: function (el) { var x = byId[el.dataset.id]; if (x) copyText(DT.donorLine(state.lists, x)); },
    pick: function (el) { pickPersonnel(el.dataset.id, el.dataset.slots.split(',').map(Number)); },
    dfilter: function (el) { ui.dfilter = el.dataset.v; ui.dlimit = 60; render(true); },
    more: function () { ui.dlimit += 100; render(true); },
    kontrolList: function () { ui.dfilter = 'kontrol'; ui.search = ''; go('/donorler'); },
    calMove: function (el) { var m = ui.calM + (+el.dataset.v), y = ui.calY; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } ui.calM = m; ui.calY = y; render(true); },
    calDay: function (el) { ui.calSel = +el.dataset.v; var p = DT.parts(ui.calSel); if (p.m !== ui.calM) { ui.calM = p.m; ui.calY = p.y; } render(true); },
    calToday: function () { var p = DT.parts(today); ui.calY = p.y; ui.calM = p.m; ui.calSel = today; if (route()[1] === 'takvim') render(true); else go('/plan/takvim'); },
    progFor: function (el) { ui.progDate = +el.dataset.v; go('/plan/program', true); },
    progMove: function (el) { ui.progDate = (ui.progDate || today + 1) + (+el.dataset.v); render(true); },
    progSet: function (el) { ui.progDate = +el.dataset.v; render(true); },
    giMove: function (el) { var g = (ui.giDate != null ? ui.giDate : today) + (+el.dataset.v); ui.giDate = g === today ? null : g; render(true); },
    giSet: function (el) { var g = +el.dataset.v; ui.giDate = g === today ? null : g; if (route()[0] === 'gunici') render(true); else go('/gunici'); },
    giMark: function (el) { giMark(el.dataset.k, el.dataset.adim); },
    giAyar: function () { giAyarSheet(); },
    giPlan: function (el) { giPlanSheet(el.dataset.id); },
    giHz: function (el) { ui.giHz = el.dataset.v; var r = RP.hazir(ui.giHz, today); ui.giBas = r.from; ui.giBit = r.to; render(true); },
    giRapor: function (el) { rpUret(el.dataset.v, giModel); },
    adHz: function (el) { ui.adHz = el.dataset.v; var r = RP.hazir(ui.adHz, today); ui.adBas = r.from; ui.adBit = r.to; render(true); },
    adRapor: function (el) { rpUret(el.dataset.v, adModel); },
    adIsaretAc: function () { adIsaretSheet(); },
    izMark: function (el) { izMark(el.dataset.id, el.dataset.k); },
    izAyar: function () { izAyarSheet(); },
    bpFormSec: function (el) { bpFormSheet(el.dataset.id); },
    rpBilgiAc: function (el) { ui.rpBilgiAcik = !ui.rpBilgiAcik; var d = el.closest('details'); if (d) d.open = ui.rpBilgiAcik; },
    srAsama: function (el) { ui.srAsama = ui.srAsama === el.dataset.v ? '' : el.dataset.v; render(true); },
    srHz: function (el) { ui.srHz = el.dataset.v; var r = RP.hazir(ui.srHz, today); ui.srBas = r.from; ui.srBit = r.to; render(true); },
    srRapor: function (el) { rpUret(el.dataset.v, srModel); },
    pbGonder: function (el) { pbGonder(el.dataset.t === 'save' ? 'save' : 'share'); },
    pbKlasor: function () { if (pbMasaustu()) NB.pbKlasorSec(); },
    // Türkiye geneli
    tgHz: function (el) { ui.tgHz = el.dataset.v; render(true); },
    // Türkiye geneli · Genel Müdürlük Excel dosyaları
    gmHz: function (el) { ui.gmHz = el.dataset.v; render(true); },
    gmOlcu: function (el) { ui.gmOlcu = el.dataset.v || ''; render(true); },
    gmAl: function () { pickFile('gm'); },
    ktMore: function () { ui.ktLim = (ui.ktLim || 60) + 200; var l = $('#ktlist'); if (l && ui.ktTur) l.innerHTML = ktListeHtml(ui.ktTur); },
    ktAc: function (el) { ui.ktAc = ui.ktAc || {}; ui.ktAc[el.dataset.v] = !ui.ktAc[el.dataset.v]; render(true); },
    ktDeg: function () { ui.ktDeg = !ui.ktDeg; ui.ktLim = 60; render(true); },
    ktPlanKip: function (el) { ui.ktPlanKip = el.dataset.v; render(true); },
    ktAtaKip: function (el) { ui.ktAtaKip = el.dataset.v; render(true); },
    ktPlanYalniz: function () { ui.ktPlanYalniz = !ui.ktPlanYalniz; render(true); },
    ktAtaKaldir: function (el) {
      var tur = el.dataset.v, T = ktT[tur], i = +el.dataset.i;
      confirmSheet('Personeli kaldır', 'Bu ürün taşımadaki 1. ve 2. kurye ataması kaldırılacak. Taşıma tarihi yerinde kalır.', 'Kaldır', true, function () {
        if (T && KT.mihAta(T, i, { kurye: null, kurye2: null }).degisen) { ktDeltaYaz(tur).then(function () { return ktGmYenile(tur); }); toast('Personel kaldırıldı · Excel’e yazılmadı'); }
        history.back();
      });
    },
    ktHafta: function (el) { var v = +el.dataset.v; ui.ktHafta = v ? (ui.ktHafta != null ? ui.ktHafta : DT.weekStart(today)) + v : null; render(); },
    ktAy: function (el) { var m = ui.ktAyM + (+el.dataset.v), y = ui.ktAyY; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } ui.ktAyM = m; ui.ktAyY = y; render(true); },
    ktGun: function (el) { ui.ktHafta = DT.weekStart(+el.dataset.v); ui.ktPlanKip = 'hafta'; render(); },
    ktYaz: function (el) { ktExcelYaz(el.dataset.v, !!el.dataset.m); },
    ktKayitSil: function (el) {
      var tur = el.dataset.v, T = ktT[tur], i = +el.dataset.i;
      confirmSheet('Kaydı sil', 'Uygulamada eklenen ve Excel’e henüz yazılmamış bu kayıt silinecek.', 'Sil', true, function () {
        if (T && KT.sil(T, i)) { ktDeltaYaz(tur).then(function () { return ktGmYenile(tur); }); toast('Kayıt silindi'); go('/kt/' + tur, true); }
      });
    },
    ktKayitGeri: function (el) {
      var tur = el.dataset.v, T = ktT[tur];
      if (T && KT.geriAl(T, +el.dataset.i)) { ktDeltaYaz(tur).then(function () { return ktGmYenile(tur); }); toast('Değişiklikler geri alındı'); render(true); }
    },
    ktGeri: function (el) {
      var tur = el.dataset.v, T = ktT[tur];
      confirmSheet('Değişiklikleri geri al', 'Uygulamada yapılan ve Excel’e yazılmamış bütün değişiklikler ile eklenen kayıtlar silinecek; tablo dosyadaki hâline döner.', 'Geri al', true, function () {
        if (!T) return;
        KT.hepsiniGeriAl(T); ktDeltaYaz(tur).then(function () { return ktGmYenile(tur); }); ui.ktDeg = false; toast('Tablo dosyadaki hâline döndü'); render(true);
      });
    },
    ktSil: function (el) {
      var tur = el.dataset.v;
      confirmSheet('Tabloyu sil', KT.TANIM[tur].ad + ' tablosu ve Excel’e yazılmamış değişiklikler bu cihazdan silinecek. Excel dosyanıza dokunulmaz; Türkiye istatistikleri kalır.', 'Sil', true, function () {
        ktT[tur] = null; ktHazir[tur] = 2;
        Promise.all([IDB.del('kt:' + tur), IDB.del('ktd:' + tur), IDB.del('ktf:' + tur)]).then(function () { toast('Tablo silindi'); go('/kt/' + tur, true); render(true); });
      });
    },
    gmPaylas: function (el) { gmPaylas(el.dataset.t === 'save' ? 'save' : 'share'); },
    gmPdf: function () { gmPdf(); },
    gmSil: function () {
      confirmSheet('Türkiye verisini sil', 'Excel dosyalarından okunan Türkiye verisi ve Koordinasyon kayıt tabloları (Excel’e yazılmamış değişiklikler dahil) bu cihazdan silinecek. Excel dosyalarına ve bölge kayıtlarına dokunulmaz.', 'Sil', true, function () {
        gmDepo = GM.bos(); ['es', 'mih', 'mali'].forEach(function (t) { ktT[t] = null; ktHazir[t] = 2; IDB.del('kt:' + t); IDB.del('ktd:' + t); IDB.del('ktf:' + t); });
        gmKaydet().then(function () { toast('Türkiye verisi silindi'); history.back(); });
      });
    },
    tgSira: function (el) { ui.tgSira = el.dataset.v; render(true); },
    tgKlasor: function () { if (tgMasaustu()) NB.tgKlasorSec(); },
    tgOku: function () { tgKlasordenOku(false).then(function () { render(true); }); },
    tgAc: function () { if (tgMasaustu()) NB.tgKlasorAc(); },
    tgYaz: function () { tgYaz(true).then(function () { render(true); }); },
    tgGonder: function (el) { tgPaketGonder(el.dataset.t || 'share'); },
    tgEkle: function () { pickFile('paket'); },
    tgSil: function (el) {
      var k = el.dataset.v, p = tgData && tgData.paketler[k];
      if (!p) return;
      confirmSheet('Paketi kaldır', p.merkez.ad + ' paketi bu cihazdaki Türkiye geneli listeden kaldırılacak. Ortak klasördeki dosyaya dokunulmaz; klasör yeniden okununca geri gelir.', 'Kaldır', true, function () {
        delete tgData.paketler[k]; tgKaydet().then(function () { render(true); toast(k + ' kaldırıldı'); });
      });
    },
    tgPbYaz: function () { busy(true, 'Türkiye Power BI dosyası hazırlanıyor…'); tgPbYaz(false).then(function () { busy(false); }); },
    tgPbGonder: function (el) { tgPbGonder(el.dataset.t || 'share'); },
    pbSimdi: function () { if (!pbMasaustu()) return; toast('Power BI dosyası yazılıyor…'); pbYaz(true); },
    pbAc: function () { if (pbMasaustu()) NB.pbKlasorAc(); },
    guncelDenetle: function () { try { NB.guncellemeDenetle(); toast('Güncelleme denetleniyor…'); } catch (e) { toast('Güncelleme denetlenemedi'); } },
    drHz: function (el) { ui.drHz = el.dataset.v; var r = RP.hazir(ui.drHz, today); ui.drBas = r.from; ui.drBit = r.to; render(true); },
    drRapor: function (el) { rpUret(el.dataset.v, drModel); },
    saHz: function (el) { ui.saHz = el.dataset.v; var r = RP.hazir(ui.saHz, today); ui.saBas = r.from; ui.saBit = r.to; render(true); },
    saRapor: function (el) { rpUret(el.dataset.v, saModel); },
    drSurec: function () { ui.srAsama = 'durdu'; ui.srHz = ui.drHz; ui.srBas = ui.drBas; ui.srBit = ui.drBit; go('/takip/surec'); },
    drIst: function () { ui.drHz = ui.srHz; ui.drBas = ui.srBas; ui.drBit = ui.srBit; go('/dash/durma'); },
    siHz: function (el) { ui.siHz = el.dataset.v; var r = RP.hazir(ui.siHz, today); ui.siBas = r.from; ui.siBit = r.to; render(true); },
    siRapor: function (el) { rpUret(el.dataset.v, siModel); },
    dlHz: function (el) { ui.dlHz = el.dataset.v; var r = RP.hazir(ui.dlHz, today); ui.dlBas = r.from; ui.dlBit = r.to; render(true); },
    dlRapor: function (el) { rpUret(el.dataset.v, dlModel); },
    mailProg: function () {
      var p = DT.parts(ui.progDate);
      emailText(('0' + p.d).slice(-2) + '.' + ('0' + p.m).slice(-2) + '.' + p.y + ' Çalışma Programı', DT.program(state, D, pool, ui.progDate).text);
    },
    mailRapor: function () {
      busy(true, 'Rapor hazırlanıyor…');
      setTimeout(function () {
        try {
          var rows = raporRows(), yap = rows.filter(function (x) { return x.durum === 'Toplama yapıldı'; }).length, dur = rows.filter(function (x) { return x.stopped; }).length;
          emailFile(XLSXIO.exportReport(state, D, today, rows), 'Donor_Raporu_' + stamp() + '.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Donör Raporu · ' + DT.fmt(today),
            'Merhaba,\n\nDonör Raporu ektedir (' + DT.fmt(today) + ').\n' + rows.length + ' donör · Toplama yapıldı: ' + yap + ' · Devam eden: ' + (rows.length - yap - dur) + ' · Süreç durdu: ' + dur + '\n\nİyi çalışmalar.');
        } catch (e) { toast('Hata: ' + e.message); }
        busy(false);
      }, 30);
    },
    copyProg: function () { copyText(DT.program(state, D, pool, ui.progDate).text); },
    shareProg: function (el) { shareText(DT.program(state, D, pool, ui.progDate).text, !!el.dataset.wa); },
    shareTomorrow: function () { shareText(DT.program(state, D, pool, today + 1).text, true); },
    ekNew: function (el) { if (el.dataset.v) ui.progDate = +el.dataset.v; ekForm(null); },
    ekEdit: function (el) { var e = state.ekGorevler.find(function (z) { return z.id === el.dataset.id; }); if (e) ekForm(e); },
    soon: function () { toast('Bu sayfa sonraki sürümde eklenecek'); },
    pnNew: function (el) { pnForm(null, +el.dataset.v); },
    pnEdit: function (el) { var n = state.planNotlar.find(function (z) { return z.id === el.dataset.id; }); if (n) pnForm(n); },
    kpStart: function () { state.kapanis.kesim = DT.weekStart(today); commit(); },
    kpWeek: function (el) { ui.weekStart = +el.dataset.v; go('/plan/haftalik'); },
    kpClose: function () {
      var w = DT.pendingWeeks(state, today)[0]; if (!w) return;
      var lr = DT.liveRecords(state, D, pool, w.bas, w.son);
      confirmSheet('Haftayı kapat', DT.fmt(w.bas) + ' – ' + DT.fmt(w.son) + ': ' + lr.rows.length + ' görev Görev Kayıtları’na yazılacak.' + (lr.eksik ? '\n' + lr.eksik + ' görevde personel seçilmediği için arşive girmeyecek.' : ''), 'Kapat', false, function () {
        lr.rows.forEach(function (r) { r.id = DT.uid(); r.hafta = DT.weekStart(w.bas); state.gorevKayit.push(r); });
        state.kapanis.kesim = w.son + 1; commit(); toast('Hafta kapatıldı');
      });
    },
    gkNew: function () { gkForm(null); },
    gkEdit: function (el) { var r = state.gorevKayit.find(function (z) { return z.id === el.dataset.id; }); if (r) gkForm(r); },
    gkMore: function () { ui.gkLimit = (ui.gkLimit || 100) + 300; render(true); },
    tkrMore: function () { ui.tkrLimit = (ui.tkrLimit || 100) + 300; render(true); },
    weekMove: function (el) { ui.weekStart = (ui.weekStart || DT.weekStart(today)) + (+el.dataset.v); render(true); },
    weekNow: function () { ui.weekStart = DT.weekStart(today); render(true); },
    ajMove: function (el) { ui.ajDate = (ui.ajDate || today) + (+el.dataset.v); render(true); },
    ajSet: function (el) { ui.ajDate = +el.dataset.v; render(true); },
    ajNew: function (el) { ajForm(null, el.dataset.saat); },
    ajEdit: function (el) { var a = state.ajanda.find(function (z) { return z.id === el.dataset.id; }); if (a) ajForm(a); },
    konsNew: function () { konsForm(null); },
    konsEdit: function (el) { var e = state.ekKons.find(function (z) { return z.id === el.dataset.id; }); if (e) konsForm(e); },
    rpF: function (el) { ui.rpF = el.dataset.v; ui.rpLimit = 80; render(true); },
    rpMore: function () { ui.rpLimit = (ui.rpLimit || 80) + 200; render(true); },
    exportRapor: function () {
      busy(true, 'Excel hazırlanıyor…');
      setTimeout(function () { try { saveFile(XLSXIO.exportReport(state, D, today, raporRows()), 'Donor_Raporu_' + stamp() + '.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); } catch (e) { toast('Hata: ' + e.message); } busy(false); }, 30);
    },
    import: function () { pickFile('xlsx'); },
    pdfPick: function () { pickFile('pdf'); },
    hrNew: function (el) { hrForm({ donor: el && el.dataset ? el.dataset.donor : null }); },
    hrEdit: function (el) { hrForm({ id: el.dataset.id }); },
    hrTab: function (el) { ui.hrTab = el.dataset.v; render(); },
    hrImportPick: function () { pickFile('harcama'); },
    veriAlSec: function () { pickFile('analiz'); },
    veriAlFiltre: function (el) { if (ui.va) ui.va.filtre = el.dataset.v; render(true); },
    veriAlUygula: function () { vaUygula(); },
    veriAlDevret: function () { vaDevret(); },
    veriAlKapat: function () { ui.va = null; ui.vaSonuc = null; render(); },
    veriAlRapor: function () {
      if (!ui.va) return;
      try { saveFile(vaRaporXlsx(ui.va.R), 'Veri_Denetimi_' + S(ui.va.R.dosya).replace(/\.[^.]+$/, '').replace(/[^\wçğıöşüÇĞİÖŞÜ-]+/g, '_').slice(0, 40) + '_' + stamp() + '.xlsx', XLSX_MIME); } catch (e) { toast('Hata: ' + e.message); }
    },
    ykPick: function () { pickFile('yemek'); },
    esPick: function () { pickFile('eslesme'); },
    esYeni: function () { go('/es/kayit/yeni'); },
    esF: function (el) { ui.esF = el.dataset.v; ui.esLim = 60; render(true); },
    npYeni: function (el) {
      if (!el.dataset.kid) { npKayitSec(); return; }
      var r = esBul(el.dataset.kid); if (r) npForm(r, ES.npYeni(r), 'yeni');
    },
    npSec: function (el) { var r = esBul(el.dataset.kid); if (r) npForm(r, ES.npYeni(r), 'yeni'); },
    npYenile: function (el) {
      var ctx = el.dataset.ctx; npSuz(ctx); ui.npSuz[ctx] = {};
      if (ctx === 's') { ui.npF = ''; ui.npLim = 100; render(true); }
      else { var r = esBul(ui.npKid); if (r) npSonra(r); }
      toast('Süzgeçler temizlendi');
    },
    npMenu: function (el) { npMenu(el.dataset.kid, el.dataset.pid); },
    npIs: function (el) { npIslem(el.dataset.v, el.dataset.kid, el.dataset.pid); },
    npF: function (el) { ui.npF = el.dataset.v; ui.npLim = 100; render(true); },
    npMore: function () { ui.npLim = (ui.npLim || 100) + 300; npGovdeYaz('s'); },
    npRapor: function (el) { rpUret(el.dataset.v, npModel); },
    esStMore: function () { ui.esStLim = (ui.esStLim || 5) + 50; render(true); },
    esStRapor: function (el) { rpUret(el.dataset.v, esStModel); },
    esMore: function () { ui.esLim = (ui.esLim || 60) + 200; var l = $('#eslist'); if (l) l.innerHTML = esListeHtml(); },
    mkTab: function (el) { ui.mkTab = el.dataset.v; ui.mkF = ''; ui.mkLim = 30; render(true); },
    mkTile: function (el) { ui.mkTab = el.dataset.v; ui.mkF = el.dataset.f || ''; ui.mkLim = 30; render(true); },
    mkF: function (el) { ui.mkF = el.dataset.v; ui.mkLim = 30; render(true); },
    mkMore: function () { ui.mkLim = (ui.mkLim || 30) + 60; var l = $('#mklist'); if (l) l.innerHTML = mkListeHtml(); },
    mkHastaAl: function () {
      if (personelMi()) return;
      var A = esHastaAday();
      if (!A.length) { toast('Alınacak hasta kodu yok'); return; }
      confirmSheet('Hasta kodlarını Donör Takip’ten al', num(A.length) + ' eşleşme kaydının hasta kodu boş; bağışçısının Donör Takip’teki sürecinde hasta kodu yazılı.\n\n' +
        'Sürecin hasta kodu eşleşme kaydına yazılacak. Yazılı hasta kodları değişmez; sonradan kayıttan düzeltebilirsiniz.', 'Hasta kodlarını yaz', false, function () {
        var n = 0;
        esHastaAday().forEach(function (o) { if (!ES.hastaAnahtar(o.r.hasta)) { o.r.hasta = o.kod; n++; } });
        esDegisti(); toast(num(n) + ' eşleşmeye hasta kodu yazıldı'); render(true);
      });
    },
    esBag: function (el) { esOzetSheet(el.dataset.id); },
    esBagAc: function (el) { closeSheet(); go('/es/kayit/' + el.dataset.id); },
    esBek: function (el) { ui.esBek = el.dataset.v; ui.esBLim = 100; render(true); },
    esBMore: function () { ui.esBLim = (ui.esBLim || 100) + 300; render(true); },
    esKAc: function (el) { ui.esKAc = ui.esKAc || {}; ui.esKAc[el.dataset.v] = 1; render(true); },
    esExcel: function () {
      busy(true, 'Excel hazırlanıyor…');
      setTimeout(function () {
        ES.exportXlsx(esData, today, state.lists.personel).then(function (b) { busy(false); saveFile(b, 'Eslesme_Tablosu_' + stamp() + '.xlsx', XLSX_MIME); }, function (e) { busy(false); toast('Hata: ' + e.message); });
      }, 30);
    },
    ykTab: function (el) { ui.ykTab = el.dataset.v; render(); },
    ykEdit: function (el) { ykForm(el.dataset.id); },
    ykExcel: function () {
      var P0 = ykDonem();
      busy(true, 'Excel hazırlanıyor…');
      setTimeout(function () {
        try {
          var m = RP.build({ state: state, D: D, pool: pool, hrows: hrows, yrows: yrows, today: today }, { tur: 'yemek', from: P0.from, to: P0.to, ayrinti: true });
          RP.toXlsxZ(m).then(function (b) { busy(false); saveFile(b, m.dosya + '.xlsx', XLSX_MIME); }, function (e) { busy(false); toast('Hata: ' + e.message); });
        } catch (e) { busy(false); toast('Hata: ' + e.message); }
      }, 30);
    },
    hrExport: function () {
      try { saveFile(HR.exportXlsx(state, D, hrows), 'Donor_Harcama_' + stamp() + '.xlsx', XLSX_MIME); } catch (e) { toast('Hata: ' + e.message); }
    },
    tabloSablon: function () { pickFile('sablon'); },
    arsivAl: function () {
      // Kayıtlı Excel şablonu varsa onu kullan, yoksa dosya seçtir
      IDB.get('sablon').then(function (t) { if (t && t.buf) arsivYukle(t.buf, t.ad); else pickFile('arsiv'); }, function () { pickFile('arsiv'); });
    },
    tabloWa: function (el) { if (personelMi()) return; if (!tabloKartKaydet()) return; tabloGonder('whatsapp', el && el.dataset.tur); },
    rpTur: function (el) {
      ui.rpTur = el.dataset.v;
      // mesai raporu kullanıcının aylarıyla (Ay tarihleri), diğerleri takvim ayıyla
      if (ui.rpTur !== 'mesai' && /^ms/.test(ui.rpHz)) ui.rpHz = ui.rpHz === 'msonceki' ? 'gecenay' : 'buay';
      else if (ui.rpTur === 'mesai' && ['buay', 'gecenay', 'son3'].indexOf(ui.rpHz) >= 0) ui.rpHz = ui.rpHz === 'gecenay' ? 'msonceki' : 'msdonem';
      render(true);
    },
    rpHz: function (el) { ui.rpHz = el.dataset.v; var r = RP.hazir(ui.rpHz, today); ui.rpBas = r.from; ui.rpBit = r.to; render(true); },
    rpAc: function (el) { ui.rpTur = el.dataset.v || ui.rpTur; go('/dash/raporlar'); },
    rpUret: function (el) { rpUret(el.dataset.v); },
    rpSend: function (el) {
      var r = rpSonuc, t = el.dataset.v; if (!r) return;
      closeSheet();
      var konu = r.m.title + ' · ' + r.m.period;
      var metin = t === 'email' ? 'Merhaba,\n\n' + r.m.title + ' (' + r.m.period + ') ektedir.\n' + r.m.ozet + '\n\nİyi çalışmalar.' : t === 'whatsapp' || t === 'share' ? konu + '\n' + r.m.ozet : '';
      busy(true, 'Rapor hazırlanıyor…');
      setTimeout(function () { sendBigFile(r.bytes, r.name, r.mime, t, metin, { label: 'Rapor', subject: konu, phone: '' }); }, 30);
    },
    tabloSave: function (el) { if (!tabloKartKaydet()) return; tabloGonder('save', el && el.dataset.tur); },
    tabloKaydet: function () { tabloAyarKaydet(false); },
    tabloDene: function () {
      if (!tabloAyarKaydet(true)) return;
      NB.hatirlatmaDene();
      toast('Deneme: 1 dakika sonra bildirim gelecek');
      setTimeout(window.onNativeResume, 300);
    },
    tbAyar: function (el) { if (NB && NB.ayarAc) NB.ayarAc(el.dataset.ne); },
    gonBilgi: function () { gonderimBilgisi(); },
    gonPaylas: function () { closeSheet(); GL.bas('whatsapp:secici'); GL.ekle('Hazır dosya yeniden'); NB.sonDosyayiPaylas('whatsapp:secici'); },
    gonListe: function () {
      closeSheet();
      var app = S(tabloAyar().app), hedef = 'whatsapp:' + (/^com\./.test(app) ? app + '|' : '') + 'numarasiz';
      GL.bas(hedef); GL.ekle('Hazır dosya yeniden'); NB.sonDosyayiPaylas(hedef);
    },
    gonNumaraSil: function () {
      closeSheet();
      var t = tabloAyar(); t.tel = ''; state.settings.tablo = t; save(); syncReminder();
      var el = $('#tbTel'); if (el) el.value = '';
      toast('Numara bu telefonda kaldırıldı: WhatsApp sohbet listesiyle açılacak');
    },
    gonKaydet: function () { closeSheet(); window.onNativeFileSaved = function (ok) { toast(ok ? 'Tablo kaydedildi' : 'Tablo kaydedilmedi'); }; NB.sonDosyayiPaylas('save'); },
    mailDurum: function () { mailPasteSheet(); },
    durumNew: function (el) { durumSheet({ id: el.dataset.id }); },
    kisiSec: function (el) { kisiSheet(el.dataset.id); },
    kartF: function (el) { ui.kartF = el.dataset.v; ui.kartN = 60; render(true); },
    kgF: function (el) { ui.kgF = el.dataset.v; ui.kgTum = false; render(true); },
    kisiAc: function (el) { closeSheet(); go('/donor/' + el.dataset.id); },
    kgTum: function () { ui.kgTum = !ui.kgTum; render(true); },
    kartDaha: function () { ui.kartN = (ui.kartN || 60) + 60; var l = $('#klist'); if (l) l.innerHTML = kartListeHtml(); },
    hsF: function (el) { ui.hsF = el.dataset.v; ui.hsN = 60; render(true); },
    hsDaha: function () { ui.hsN = (ui.hsN || 60) + 60; var l = $('#hlist'); if (l) l.innerHTML = hastaListeHtml(); },
    dzYukle: function () { pickFile('duzeltme'); },
    dnSev: function (el) { ui.dnSev = el.dataset.v === ui.dnSev ? 'hepsi' : el.dataset.v; render(true); },
    dnRapor: function (el) { rpUret(el.dataset.v, dnModel); },
    dkDaha: function () { ui.dkN = (ui.dkN || 100) + 200; render(true); },
    dkExcel: function () {
      busy(true, 'Excel hazırlanıyor…');
      dkOku().then(function (a) {
        var L = a.slice().sort(function (x, y) { return x.t - y.t || (x.c < y.c ? -1 : x.c > y.c ? 1 : x.n - y.n); }), Z = dkZincir(a);
        var hd = function (r) { return r.map(function (v) { return { v: v, s: 2 }; }); };
        var rows = [[{ v: 'Donör Takip · Değişiklik kaydı', s: 3 }], ['Dışa aktarma ' + dkZaman(Date.now()) + ' · ' + a.length + ' kayıt · ' + ozSurum() + ' · bütünlük zinciri ' + (Z.tamam ? 'sağlam' : 'BOZUK (' + (Z.bozuk + Z.eksik) + ' kayıt)')], [],
          hd(['Cihaz', 'Sıra', 'Zaman', 'Kullanıcı', 'Kaynak (sayfa)', 'Kayıt türü', 'Kayıt', 'İşlem', 'Alan', 'Eski değer', 'Yeni değer', 'Özet (SHA-256)', 'Önceki özet'])];
        L.forEach(function (e) {
          var F = e.f && e.f.length ? e.f : [['', null, null]];
          F.forEach(function (z, i) {
            rows.push([e.c, e.n, dkZaman(e.t), e.k || '', e.kay || '', VD.TUR[e.tur] || e.tur, e.et || '', VD.IS[e.is] || e.is, VD.alanAd(e.tur, z[0]),
              z[1] == null ? '' : VD.degerYaz(z[0], z[1]), z[2] == null ? '' : VD.degerYaz(z[0], z[2]), i === 0 ? e.h : '', i === 0 ? e.ph || '' : '']);
          });
        });
        return XLSXIO.buildXlsxZ([{ name: 'Değişiklik kaydı', cols: [10, 7, 17, 16, 22, 16, 34, 12, 18, 28, 28, 66, 66], rows: rows, freezeRow: 4, filterRow: 4 }]);
      }).then(function (bytes) { busy(false); saveFile(bytes, 'DonorTakip_degisiklik_kaydi_' + stamp() + '.xlsx', XLSX_MIME); },
        function (e) { busy(false); toast('Aktarılamadı: ' + (e && e.message)); });
    },
    ozTekrar: function () { ozSonuc = null; render(true); toast('Testler yeniden çalıştırıldı'); },
    ozRapor: function () { rpUret('pdf', ozModel); },
    importJson: function () { pickFile('json'); },
    exportXlsx: function () {
      busy(true, 'Excel hazırlanıyor…');
      setTimeout(function () { try { saveFile(XLSXIO.exportDonors(state, D, today), 'Donor_Kayit_' + stamp() + '.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); } catch (e) { toast('Hata: ' + e.message); } busy(false); }, 30);
    },
    backup: function () {
      var yaz = function (dk) {
        var o = Object.assign({}, state);
        if (esData && esData.kayitlar.length) o.eslesme = esData;
        if (dk && dk.length) o.degisiklikKaydi = dk;
        saveFile(new TextEncoder().encode(JSON.stringify(o)), 'DonorTakip_yedek_' + stamp() + '.json', 'application/json');
        dkOlay('Yedek alındı', state.donors.length + ' donör' + (dk && dk.length ? ' · ' + dk.length + ' değişiklik kaydı' : ''));
      };
      dkOku().then(yaz, function () { yaz(null); });
    },
    restorePrev: function () {
      var p; try { p = JSON.parse(localStorage.getItem(PREV)); } catch (e) { p = null; }
      if (!p) { toast('Önceki veri yok'); return; }
      confirmSheet('Önceki veriye dön', 'Son içe aktarmadan önceki ' + (p.donors || []).length + ' donörlük veri geri yüklenecek.', 'Geri yükle', false, function () {
        var cur = state; state = migrate(p); gcBaslat(); try { localStorage.setItem(PREV, JSON.stringify(cur)); } catch (e) { /* geç */ } dkKaynak = 'İçe aktarmadan önceki veriye dönüş'; save(); recompute(); go('/', true); render(); toast('Önceki veri yüklendi');
      });
    },
    wipe: function () {
      confirmSheet('Tüm verileri sil', 'Bu telefondaki tüm donör kayıtları, atamalar ve listeler silinecek. Önce yedek almanızı öneririz.', 'Hepsini sil', true, function () {
        try { localStorage.setItem(PREV, JSON.stringify(state)); } catch (e) { /* geç */ }
        state = DT.newState(window.DT_DEFAULT_LISTS); gcBaslat(); dkKaynak = 'Tüm verileri silme'; save(); recompute(); go('/', true); render(); toast('Veriler silindi');
      });
    }
  };
  Object.assign(ACT, MS_ACT);
  Object.assign(ACT, PA_ACT);
  Object.assign(ACT, {
    // rol: bu cihazda ana sayfa ve alt sekmeler; bilgisayarda sol menü de yeniden kurulur
    rolSec: function (el) {
      var yeni = el.dataset.v;
      if (yeni !== 'koordinator' && !ROL_GECERLI[yeni]) return;
      if (yeni === rol) return;
      if (yeni === 'personel') { personelKurSheet(); return; }
      if (rol === 'personel') { kilitSor('Görünümü değiştir', 'Personel görünümünden çıkmak için rol şifresi gerekir.', function () { rolUygula(yeni); }); return; }
      rolUygula(yeni);
    },
    // Personel Ayarlar’ı: görünümü değiştir (şifre), adı değiştir (şifre)
    rolCik: function () {
      kilitSor('Görünümü değiştir', 'Personel görünümünden çıkmak için rol şifresi gerekir.', function () {
        openSheet('<h3>Görünümü seçin</h3><div class="card rpturler rolsec">' + ROLLER.filter(function (r) { return r[0] !== 'personel'; }).map(function (r) {
          return '<button class="rptur" data-act="rolGec" data-v="' + r[0] + '"><span class="dot"></span><span class="grow"><b>' + h(r[1]) + '</b><span>' + h(r[2]) + '</span></span></button>';
        }).join('') + '</div><div class="btns" style="margin-top:10px"><button class="btn" data-act="closeSheet">Vazgeç</button></div>');
      });
    },
    rolGec: function (el) { closeSheet(); rolUygula(el.dataset.v); },
    benDegis: function () {
      var ac = function () {
        openSheet('<h3>Personelin adı</h3><div class="field"><select class="inp" id="bdSec">' + persOptions(benGecerli(), '— seçin —') + '</select></div>' +
          '<div class="btns"><button class="btn" data-act="closeSheet">Vazgeç</button><button class="btn pri" id="bdTamam">Kaydet</button></div>');
        $('#bdTamam').onclick = function () {
          var v = $('#bdSec').value;
          if (!v) { toast('Bir ad seçin'); return; }
          try { localStorage.setItem(BEN_KEY, v); } catch (e) { /* yok */ }
          closeSheet(); giBildirimGuncelle(true); render(true); toast('Ad: ' + v);
        };
      };
      if (benGecerli()) kilitSor('Adı değiştir', 'Personelin adını değiştirmek için rol şifresi gerekir.', ac); else ac();
    },
    kilitDegis: function () {
      openSheet('<h3>' + IK.kilit + ' Rol şifresi</h3><div class="small muted" style="margin-bottom:10px">Personel görünümünden çıkmak ve personelin adını değiştirmek bu şifreyi ister. 4–8 rakam.</div>' +
        '<form id="kdf" autocomplete="off"><div class="grid2"><div class="field"><label for="kdPin">Yeni şifre</label><input class="inp" id="kdPin" type="password" inputmode="numeric" maxlength="8" autocomplete="new-password"></div>' +
        '<div class="field"><label for="kdPin2">Yeni şifre (tekrar)</label><input class="inp" id="kdPin2" type="password" inputmode="numeric" maxlength="8" autocomplete="new-password"></div></div>' +
        '<div class="small kluy" id="kdUy" role="alert"></div><div class="btns"><button type="button" class="btn" data-act="closeSheet">Vazgeç</button><button class="btn pri">Kaydet</button></div></form>');
      $('#kdf').addEventListener('submit', function (ev) {
        ev.preventDefault();
        var a = $('#kdPin').value.trim(), b = $('#kdPin2').value.trim();
        if (!/^\d{4,8}$/.test(a)) { $('#kdUy').textContent = 'Şifre 4–8 rakam olmalı.'; return; }
        if (a !== b) { $('#kdUy').textContent = 'İki şifre aynı değil.'; return; }
        var kod = kilitKur(a); closeSheet(); render(true); kurtarmaGoster(kod);
      });
    },
    kilitSil: function () {
      confirmSheet('Rol şifresini kaldır', 'Şifre kaldırılınca Personel görünümünden şifresiz çıkılır ve ad şifresiz değiştirilir.', 'Kaldır', true, function () { kilitKaldir(); render(true); toast('Rol şifresi kaldırıldı'); });
    },
    kurtKopya: function (el) { copyText(el.dataset.v); },
    yoPdf: function () { rpUret('pdf', yoModel); }
  });
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    var a = el.dataset.act;
    if (ACT[a]) { e.preventDefault(); e.stopPropagation(); ACT[a](el, e); }
  });
  // nakil planlama tarih süzgeci: farenin tıklamasında takvimi aç (telefonda dokununca zaten açılır)
  document.addEventListener('click', function (e) {
    var el = e.target;
    if (el && el.matches && el.matches('input[type="date"][data-np]') && e.pointerType === 'mouse' && el.showPicker) { try { el.showPicker(); } catch (x) { /* açılamadı */ } }
  });
  // grafik ipucu: telefonda dokununca, bilgisayarda üzerine gelince; başka yere dokununca / kaydırınca kapanır
  document.addEventListener('click', function (e) {
    var hc = e.target.closest ? e.target.closest('svg.chart .hc') : null;
    if (hc) ipucuGoster(hc); else ipucuGizle();
  }, true);
  document.addEventListener('mouseover', function (e) {
    var hc = e.target.closest ? e.target.closest('svg.chart .hc') : null;
    if (hc) ipucuGoster(hc); else if (ipucu) ipucuGizle();
  });
  view.addEventListener('scroll', function () { if (ipucu) ipucuGizle(); }, { passive: true });
  var grfZaman;
  window.addEventListener('resize', function () { ipucuGizle(); clearTimeout(grfZaman); grfZaman = setTimeout(grafikOlcekle, 120); });
  var searchTimer;
  document.addEventListener('input', function (e) {
    var el = e.target;
    if (el.dataset && el.dataset.ms) { msAlanDegisti(el, 'input'); return; }
    if (el.dataset && el.dataset.np) { npSuzDegisti(el); return; }
    if (el.dataset && el.dataset.ui === 'esAra') {
      ui.esAra = el.value; ui.esLim = 60;
      clearTimeout(searchTimer); searchTimer = setTimeout(function () { var l = $('#eslist'); if (l) l.innerHTML = esListeHtml(); }, 150);
      return;
    }
    if (el.dataset && el.dataset.ui === 'ktPerAra') {
      ui.ktPerAra = el.value;
      clearTimeout(searchTimer); searchTimer = setTimeout(function () { var l = $('#ktper'); if (l && ktT.mih) l.innerHTML = ktPersonelListe(ktT.mih, 'mih', ui.ktHafta != null ? ui.ktHafta : DT.weekStart(today)); }, 180);
      return;
    }
    if (el.dataset && el.dataset.ui === 'ktAra') {
      ui.ktAra = el.value; ui.ktLim = 60;
      clearTimeout(searchTimer); searchTimer = setTimeout(function () { var l = $('#ktlist'); if (l && ui.ktTur && ktT[ui.ktTur]) l.innerHTML = ktListeHtml(ui.ktTur); }, 180);
      return;
    }
    if (el.dataset && el.dataset.ui === 'mkAra') {
      ui.mkAra = el.value; ui.mkLim = 30;
      clearTimeout(searchTimer); searchTimer = setTimeout(function () { var l = $('#mklist'); if (l) l.innerHTML = mkListeHtml(); }, 150);
      return;
    }
    if (el.dataset && el.dataset.ui === 'hsAra') {
      ui.hsAra = el.value; ui.hsN = 60;
      clearTimeout(searchTimer); searchTimer = setTimeout(function () { var l = $('#hlist'); if (l) l.innerHTML = hastaListeHtml(); }, 120);
      return;
    }
    if (el.dataset && el.dataset.ui === 'kartAra') {
      ui.kartAra = el.value; ui.kartN = 60;
      clearTimeout(searchTimer); searchTimer = setTimeout(function () { var l = $('#klist'); if (l) l.innerHTML = kartListeHtml(); }, 120);
      return;
    }
    if (el.dataset && el.dataset.ui === 'search') {
      ui.search = el.value; ui.dlimit = 60;
      clearTimeout(searchTimer); searchTimer = setTimeout(function () { var l = $('#dlist'); if (l) l.innerHTML = donorListHtml(); }, 120);
    }
  });
  document.addEventListener('change', function (e) {
    var el = e.target;
    if (el.dataset && el.dataset.ms) { msAlanDegisti(el, 'change'); return; }
    if (el.dataset && el.dataset.np) { npSuzDegisti(el); return; }
    if (el.dataset && el.dataset.actChange === 'pbAdlar') {
      var pa = pbAyar(); pa.adlar = el.checked; pbAyarYaz(pa);
      toast(el.checked ? 'Power BI dosyasına ad soyad ve telefon eklenecek' : 'Power BI dosyasında kişisel bilgi olmayacak');
      if (pbMasaustu() && (pbDurum() || {}).oto) pbYaz(false);
      return;
    }
    if (el.dataset && el.dataset.actChange === 'tgOto') {
      if (tgMasaustu()) { NB.tgAyarla(JSON.stringify({ oto: el.checked })); if (el.checked) tgYaz(true); else clearTimeout(tgZaman); }
      return;
    }
    if (el.dataset && el.dataset.actChange === 'tgPbOto') { var ta = tgAyar(); ta.pbOto = el.checked; tgAyarYaz(ta); return; }
    if (el.dataset && el.dataset.actChange === 'tgPersonel') {
      var tp = tgAyar(); tp.personelAdlari = el.checked; tgAyarYaz(tp); tgKendi = null; tgOnbellek = {};
      toast(el.checked ? 'Personel adları pakette açık yazılacak' : 'Personel adları pakette takma adla yazılacak'); tgPlanla(2000); render(true);
      return;
    }
    if (el.dataset && el.dataset.actChange === 'pbOto') {
      if (pbMasaustu()) { NB.pbAyarla(JSON.stringify({ oto: el.checked })); if (el.checked) pbYaz(true); else { clearTimeout(pbZaman); var pe = $('#pbDurum'); if (pe) pe.innerHTML = pbDurumHtml(pbDurum()); } }
      return;
    }
    if (el.dataset && el.dataset.actChange === 'dkKullanici') {
      try { localStorage.setItem(DK_KULLANICI, upperTR(el.value.trim())); } catch (x) { /* yok */ }
      el.value = dkKullanici();
      var uy = el.closest('.field') && el.closest('.field').nextElementSibling; if (uy && uy.classList.contains('dkuyari')) uy.hidden = !!el.value;
      toast(el.value ? 'Kullanıcı adı kaydedildi' : 'Kullanıcı adı silindi'); return;
    }
    if (el.dataset && el.dataset.actChange === 'benSec') {
      if (personelMi() && benGecerli()) { el.value = benGecerli(); toast('Adı değiştirmek için Ayarlar › Adı değiştir'); return; }
      if (!el.value) return;
      try { localStorage.setItem(BEN_KEY, el.value); } catch (x) { /* yok */ }
      giBildirimGuncelle(true); render(true); toast('Ad: ' + el.value); return;
    }
    if (el.dataset && el.dataset.actChange && paDegisim(el)) return;
    if (el.dataset && el.dataset.actChange && msDegisim(el)) return;
    if (el.dataset && el.dataset.ui && el.dataset.ui !== 'search' && el.dataset.ui !== 'esAra' && el.dataset.ui !== 'ktAra' && el.dataset.ui !== 'ktPerAra' && el.dataset.ui !== 'mkAra' && el.dataset.ui !== 'kartAra' && el.dataset.ui !== 'hsAra') {
      var v = el.type === 'checkbox' ? el.checked : el.value;
      if (el.dataset.type === 'date') { v = DT.fromIso(el.value); if (v == null) return; }
      ui[el.dataset.ui] = v;
      if (el.dataset.ui === 'rpBas' || el.dataset.ui === 'rpBit') { var r0 = rpDonem(); if (ui.rpHz !== 'ozel') { ui.rpBas = el.dataset.ui === 'rpBas' ? v : r0.from; ui.rpBit = el.dataset.ui === 'rpBit' ? v : r0.to; } ui.rpHz = 'ozel'; }
      if (el.dataset.ui === 'adBas' || el.dataset.ui === 'adBit') { var a0 = RP.hazir(ui.adHz, today); if (ui.adHz !== 'ozel') { ui.adBas = el.dataset.ui === 'adBas' ? v : a0.from; ui.adBit = el.dataset.ui === 'adBit' ? v : a0.to; } ui.adHz = 'ozel'; }
      if (el.dataset.ui === 'dlBas' || el.dataset.ui === 'dlBit') { var l0 = RP.hazir(ui.dlHz, today); if (ui.dlHz !== 'ozel') { ui.dlBas = el.dataset.ui === 'dlBas' ? v : l0.from; ui.dlBit = el.dataset.ui === 'dlBit' ? v : l0.to; } ui.dlHz = 'ozel'; }
      if (el.dataset.ui === 'saBas' || el.dataset.ui === 'saBit') { var a1 = RP.hazir(ui.saHz, today); if (ui.saHz !== 'ozel') { ui.saBas = el.dataset.ui === 'saBas' ? v : a1.from; ui.saBit = el.dataset.ui === 'saBit' ? v : a1.to; } ui.saHz = 'ozel'; }
      if (el.dataset.ui === 'drBas' || el.dataset.ui === 'drBit') { var d0 = RP.hazir(ui.drHz, today); if (ui.drHz !== 'ozel') { ui.drBas = el.dataset.ui === 'drBas' ? v : d0.from; ui.drBit = el.dataset.ui === 'drBit' ? v : d0.to; } ui.drHz = 'ozel'; }
      if (el.dataset.ui === 'siBas' || el.dataset.ui === 'siBit') { var s0 = RP.hazir(ui.siHz, today); if (ui.siHz !== 'ozel') { ui.siBas = el.dataset.ui === 'siBas' ? v : s0.from; ui.siBit = el.dataset.ui === 'siBit' ? v : s0.to; } ui.siHz = 'ozel'; }
      if (el.dataset.ui === 'srBas' || el.dataset.ui === 'srBit') { var r1 = RP.hazir(ui.srHz, today); if (ui.srHz !== 'ozel') { ui.srBas = el.dataset.ui === 'srBas' ? v : r1.from; ui.srBit = el.dataset.ui === 'srBit' ? v : r1.to; } ui.srHz = 'ozel'; }
      if (el.dataset.ui === 'giBas' || el.dataset.ui === 'giBit') { var g0 = RP.hazir(ui.giHz, today); if (ui.giHz !== 'ozel') { ui.giBas = el.dataset.ui === 'giBas' ? v : g0.from; ui.giBit = el.dataset.ui === 'giBit' ? v : g0.to; } ui.giHz = 'ozel'; }
      render(true);
    } else if (el.dataset && el.dataset.actChange === 'esBas') {
      esData.bas = +el.value; esDegisti(); render(true);
    } else if (el.dataset && el.dataset.actChange === 'rpAyr') {
      ui.rpAyr[ui.rpTur] = el.checked; render(true);
    } else if (el.dataset && (el.dataset.actChange === 'rpBilgi' || el.dataset.actChange === 'rpImza')) {
      var rb = state.settings.rapor = state.settings.rapor || {};
      if (el.dataset.actChange === 'rpImza') rb.imza = el.checked; else rb[el.dataset.k] = el.value.trim();
      ui.rpBilgiAcik = true; save();
      var oz = $('.rpbozet'); if (oz) oz.textContent = ' · ' + rpBilgiOzet(rb);
    } else if (el.dataset && el.dataset.actChange === 'giAyr') {
      ui.rpAyr.gunici = el.checked; render(true);
    } else if (el.dataset && el.dataset.actChange === 'adAyr') {
      ui.rpAyr.asidis = el.checked; render(true);
    } else if (el.dataset && el.dataset.actChange === 'drAyr') {
      ui.rpAyr.durma = el.checked; render(true);
    } else if (el.dataset && el.dataset.actChange === 'siAyr') {
      ui.rpAyr.sonizlem = el.checked; render(true);
    } else if (el.dataset && el.dataset.actChange === 'dlAyr') {
      ui.rpAyr.dli = el.checked; render(true);
    } else if (el.dataset && el.dataset.actChange === 'adIsaret') {
      var adD = state.donors.filter(function (d) { return d.id === el.dataset.id; })[0];
      if (adD) { if (el.checked) adD.asiDis = true; else delete adD.asiDis; commit(); }
      var adL = el.closest('label'); if (adL) adL.classList.toggle('on', el.checked);
    } else if (el.dataset && el.dataset.actChange === 'esik') {
      var n = parseInt(el.value, 10); if (n > 0) { state.settings.esik = n; commit(); }
    }
  });
  $('#fileInput').addEventListener('change', function (e) { if (fileMode === 'paket') tgDosyalar(e.target.files); else if (fileMode === 'gm') gmDosyalar(e.target.files); else onFile(e.target.files[0]); });
  $('#btnBack').addEventListener('click', function () { history.back(); });
  $('#btnBack').innerHTML = I.back;
  sekmeleriKur();
  $('#tabs').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var cur = route()[0] || 'home';
    go(b.dataset.h, cur !== 'home');
  });
  window.addEventListener('hashchange', function (e) {
    var old = (e.oldURL || '').split('#')[1];
    if (old != null) ui.scroll['#' + old] = view.scrollTop;
    closeSheet();
    if (pdfPrefill && !/\/donor\/[^/]+(\/duzenle)?$/.test(location.hash)) pdfPrefill = null;
    render();
  });
  // gün içi takip: bugün açık iş varsa (saati yaklaşan, geciken, süren, yoldaki) süreler ve uyarılar dakikada bir yenilenir;
  // Ana Sayfa yalnız uyarı sayısı değişince
  var giSonSay = 0;
  function giCanliMi() {
    var r = route(), a = document.activeElement;
    if (!$('#sheet').hidden || (a && view.contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName))) return false;
    if (!r.length && rol !== 'personel') return giUyarilar().filter(function (it) { return it.sev >= 1; }).length !== giSonSay;
    // Personel rolünün Bugün ekranı Gün İçi Takip gibi dakikada bir yenilenir
    if (!(r[0] === 'gunici' && !r[1] && (ui.giDate == null || ui.giDate === today)) && r[0] !== 'mihmandarlik' && r.length) return false;
    return DT.gunIci(state, D, pool, today, giSimdi()).items.some(function (it) { return it.durum !== 'tamam'; }) || giUyarilar().length > 0;
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) return;
    if (DT.today() !== today) { recompute(); render(true); } else if (giCanliMi()) render(true);
    giBildirimGuncelle(true);
  });
  setInterval(function () { if (DT.today() !== today) { recompute(); render(true); giBildirimGuncelle(true); pbPlanla(5000); } else if (giCanliMi()) render(true); }, 60000);

  /* ---------------- Android köprüsü ---------------- */
  window.setInsets = function (top, bottom) {
    document.documentElement.style.setProperty('--sat', (top || 0) + 'px');
    document.documentElement.style.setProperty('--sab', (bottom || 0) + 'px');
  };
  window.handleBack = function () { return closeSheet(); };
  window.DTApp = { state: function () { return state; }, recompute: recompute, render: render, ui: ui, replaceState: function (s, m) { replaceState(s, m || ''); },
    degisiklik: function () { return dkOku(); },   // değişiklik kaydı satırları (bilgisayar öz-testi okur)
    // bilgisayar sürümünün sol menüsü bölüm ve sayfaları buradan okur (telefonda kullanılmaz)
    nav: { GROUPS: GROUPS, MIH: MIH, ES_SAYFA: ES_SAYFA, TABS: TABS, groupOf: groupOf, ikon: I, DASH: DASH, BIRLESIK: BIRLESIK, baslikYolu: baslikYolu,
      rol: function () { return rol; }, rolSekmeleri: function () { return ROL_SEKME[rol] || (koorMu() ? koorSekme() : null); }, erisim: erisim, merkez: function () { return tgMerkezHazir() ? DT.MERKEZ : null; } },
    // Power BI dosyası (bilgisayar öz-testi dener)
    pbYaz: function () { return pbYaz(false); }, pbPlanla: pbPlanla,
    // Türkiye geneli (bilgisayar öz-testi dener)
    tgYaz: function () { return tgYaz(false); }, tgPaket: function () { tgKendi = null; return tgKendiPaket(); },
    // Türkiye geneli · Genel Müdürlük Excel dosyaları (testler dener): tek dosya alır, saklar, ekranı yeniler
    gmAl: function (buf, ad) { return gmBufferAl(buf, ad).then(function (a) { return gmKaydet().then(function () { render(true); return a; }); }); },
    kt: function (tur) { return ktT[tur] || null; },
    gmDurum: function () { return gmDepo ? { es: gmDepo.es ? gmDepo.es.n : 0, mih: gmDepo.mih ? gmDepo.mih.n : 0, mali: gmDepo.mali ? gmDepo.mali.n : 0 } : null; } };

  load(); recompute(); dkBaslat(); gcBaslat(); render();
  setTimeout(gecmisAktar, 1500);
  giBildirimGuncelle(true);
  // uygulama yeniden kurulup yedek yüklendiyse Excel şablonu bellekte yoktur: ayarlarda “seçili” görünmesin
  setTimeout(function () {
    if (!state.settings || !state.settings.sablon) return;
    IDB.get('sablon').then(function (t) { if (t && t.buf) return; delete state.settings.sablon; save(); render(true); }, function () { /* okunamadı */ });
  }, 900);
  esYukle();
  tgYukle();
  gmYukle();
  try { if (sessionStorage.getItem('dt.rolBildirim')) { sessionStorage.removeItem('dt.rolBildirim'); setTimeout(function () { toast('Rol: ' + rolAd(rol) + (PROFIL ? ' · Koordinasyon kayıtları bölgeninkinden ayrıdır' : ' · bölgenin kayıtları')); }, 400); } } catch (e) { /* yok */ }
  setTimeout(function () { tgPlanla(0); }, 9000);   // bilgisayar: açılışta merkez paketi tazelenir
  setTimeout(syncReminder, 500);
  setTimeout(function () { pbPlanla(0); }, 6000);   // bilgisayar: açılışta Power BI dosyası tazelenir
})();
