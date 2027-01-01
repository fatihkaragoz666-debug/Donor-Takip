/* Mine simgeler (1.0.138, docs/gorunum.md): madalyonlarda, düğmelerde, seçili alt sekmede ve bilgisayar menüsünde görünen dolu, ışıklı simgeler.
 *
 * Çizgi simgeler (app.js › I, IK) satır içinde kalır; her birinin adı data-simge özniteliğindedir. Aynı adın burada dolu karşılığı
 * varsa SIMGE.zengin(çizgiSimge) onu verir, yoksa çizgi simgeyi olduğu gibi döndürür. Düğmelerdeki (.btn) ve üst çubuktaki adlı
 * simgeleri SIMGE.izle() kendiliğinden dolu karşılığıyla değiştirir (SIMGE.SECICI).
 *
 * Bir simge katmanlardan oluşur (24 × 24 birim, sırayla üst üste):
 *   g  gövde: yazı rengi (currentColor; madalyonda bölümün rengi). Üstüne ışık katmanı biner: sol üst aydınlık, sağ alt gölge.
 *   h  ikincil gövde: aynı renk, yarı ton (arkadaki kişi, kısa çubuk)
 *   k  oyuk: kendinden önce çizilenlerin içinden kesilir (kapı, sayfa, kadran); opacity verilirse yarı saydam kalır
 *   b  oyuk çizgi: gövdenin içinden kesilen çizgi (satır, onay işareti)
 *   a  altın ayrıntı: küçük vurgu (halka, ataş, para) · y  altın üstünde çizgi (koyu altın)
 *   c  oyuğun içinde çizgi (gövde renginde: akrep ve yelkovan, sayfadaki satırlar)
 * Oyuklar boyanmaz, kesilir (maske): arkadaki zemin görünür. Bu yüzden simge her zeminde doğru durur: porselen madalyonda oyuk
 * beyazdır, lacivert düğmede lacivert. Zemine göre ayrı kural yazılmaz.
 * Işık, altın ve maskeler ortak tanımlardadır (SIMGE.TANIM); betik yüklenirken sayfanın başına bir kez eklenir.
 */
(function (root) {
  'use strict';
  var YUV = ' stroke-linecap="round" stroke-linejoin="round"';
  function kat(t, p) {
    if (t === 'g' || t === 'h') return '<g class="m' + t + '" fill="currentColor" stroke="currentColor" stroke-width="0"' + YUV + '>' + p + '</g><g class="mi" fill="url(#dt-isik)" stroke="url(#dt-isik)" stroke-width="0"' + YUV + '>' + p + '</g>';
    if (t === 'a') return '<g class="ma" fill="url(#dt-altin)" stroke="url(#dt-altin)" stroke-width="0"' + YUV + '>' + p + '</g>';
    return '<g class="m' + t + '" fill="none" stroke="' + (t === 'c' ? 'currentColor' : '#5C3D07') + '" stroke-width="1.6"' + YUV + '>' + p + '</g>';
  }
  var MASKE = [], ALAN = ' x="-2" y="-2" width="28" height="28"';
  /* Katmanları sırayla kurar. Oyuk katmanı (k, b) kendinden önce çizilen her şeyi keser; sonra gelen katmanlar kesilmez
     (kamyonun tekerleği, tekerlek yuvası kesildikten sonra çizilir). */
  function kur(ad, L) {
    var cizilen = '', bekleyen = '', kes = '', n = 0;
    function uygula() {
      if (kes) { var id = 'dm-' + ad + '-' + (n++); MASKE.push('<mask id="' + id + '" maskUnits="userSpaceOnUse"' + ALAN + '><rect' + ALAN + ' fill="#fff"/>' + kes + '</mask>'); cizilen = '<g mask="url(#' + id + ')">' + cizilen + bekleyen + '</g>'; }
      else cizilen += bekleyen;
      bekleyen = ''; kes = '';
    }
    L.forEach(function (x) {
      if (x[0] === 'k') kes += '<g fill="#000">' + x[1] + '</g>';
      else if (x[0] === 'b') kes += '<g fill="none" stroke="#000" stroke-width="1.6"' + YUV + '>' + x[1] + '</g>';
      else { if (kes) uygula(); bekleyen += kat(x[0], x[1]); }
    });
    uygula();
    return '<svg class="mn" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + cizilen + '</svg>';
  }

  var PANO = '<rect x="4.3" y="3.9" width="15.4" height="17.7" rx="2.9"/>', ATAS = '<rect x="8.6" y="2.1" width="6.8" height="3.7" rx="1.5"/>';
  var TAKVIM = [['g', '<rect x="3" y="4.6" width="18" height="16.6" rx="3.2"/>'], ['k', '<rect x="4.9" y="9.8" width="14.2" height="9.5" rx="1.7"/>']];
  var HALKA = ['a', '<rect x="7" y="2.4" width="2.1" height="4.7" rx="1.05"/><rect x="14.9" y="2.4" width="2.1" height="4.7" rx="1.05"/>'];
  // dişli dişleri mutlak koordinatla yazılır (transform ışığın yönünü de döndürür); köşeleri kalın çizgiyle yuvarlanır
  var DISLI = '<path stroke-width="1.3" d="' + [0, 45, 90, 135, 180, 225, 270, 315].map(function (a) {
    var r = a * Math.PI / 180, c = Math.cos(r), n = Math.sin(r), P = [[-1.3, -9.7], [1.3, -9.7], [1.3, -5.6], [-1.3, -5.6]].map(function (q) { return (12 + q[0] * c - q[1] * n).toFixed(2) + ' ' + (12 + q[0] * n + q[1] * c).toFixed(2); });
    return 'M' + P.join('L') + 'z'; }).join('') + '"/>';
  var LEVHA = '<rect x="3.4" y="2.8" width="17.2" height="18.4" rx="3.2"/>';
  var ONAYLI = TAKVIM.concat([['c', '<path d="m8.7 14.5 2.3 2.3 4.4-4.6" stroke-width="2"/>'], HALKA]);

  var S = {
    home: [['g', '<path d="M12 2.5 2.3 10.8a1.05 1.05 0 0 0 .68 1.85H4.4v6.6A1.75 1.75 0 0 0 6.15 21h11.7a1.75 1.75 0 0 0 1.75-1.75v-6.6h1.42a1.05 1.05 0 0 0 .68-1.85z"/>'],
      ['k', '<path d="M9.9 21v-4.9a2.1 2.1 0 0 1 4.2 0V21z"/>'], ['a', '<circle cx="12" cy="9.7" r="1.55"/>']],
    users: [['h', '<circle cx="16.7" cy="8.3" r="3.05"/><path d="M15.2 13.1c.5-.1 1-.15 1.5-.15 2.9 0 4.9 1.9 5.3 5.3a.85.85 0 0 1-.85.95h-3.9c-.2-2.5-.9-4.5-2.05-6.1z"/>'],
      ['g', '<circle cx="8.9" cy="7.7" r="3.7"/><path d="M1.9 19.9c.45-4 3.2-6.4 7-6.4s6.55 2.4 7 6.4a.95.95 0 0 1-.95 1.1H2.85a.95.95 0 0 1-.95-1.1z"/>']],
    cal: TAKVIM.concat([['c', '<path d="M8 12.9h.01M12 12.9h.01M16 12.9h.01M8 16.3h.01M12 16.3h.01" stroke-width="2.1"/>'], HALKA]),
    bugun: ONAYLI, nakil: ONAYLI,
    grid: [['g', '<rect x="3.3" y="3.3" width="7.9" height="7.9" rx="2.2"/><rect x="12.8" y="12.8" width="7.9" height="7.9" rx="2.2"/>'],
      ['h', '<rect x="3.3" y="12.8" width="7.9" height="7.9" rx="2.2"/>'], ['a', '<rect x="12.8" y="3.3" width="7.9" height="7.9" rx="2.2"/>']],
    track: [['g', LEVHA], ['b', '<path d="m6.5 7.6 1.1 1.1 2.1-2.3M12.3 7.6h5M6.5 12.2l1.1 1.1 2.1-2.3M12.3 12.2h5M6.5 16.8l1.1 1.1 2.1-2.3M12.3 16.8h5" stroke-width="1.5"/>']],
    list: [['g', LEVHA], ['b', '<path d="M7 7.7h.01M7 12h.01M7 16.3h.01" stroke-width="2.2"/><path d="M10.6 7.7h6.6M10.6 12h6.6M10.6 16.3h6.6" stroke-width="1.5"/>']],
    tl: [['a', '<circle cx="12" cy="12" r="9.7"/>'], ['y', '<circle cx="12" cy="12" r="7.6" stroke-width=".8" opacity=".45"/><path d="M10.6 6.5v10.8c3.1 0 5.5-2.1 5.5-5.1M7.9 11.6l6.1-2.3M7.9 14.3l6.1-2.3" stroke-width="2.05"/>']],
    chart: [['h', '<rect x="3.6" y="11" width="4.4" height="8.2" rx="1.4"/>'],
      ['g', '<rect x="9.8" y="4.2" width="4.4" height="15" rx="1.4"/><rect x="2.6" y="20.1" width="18.8" height="1.7" rx=".85"/>'], ['a', '<rect x="16" y="8" width="4.4" height="11.2" rx="1.4"/>']],
    gear: [['g', DISLI + '<circle cx="12" cy="12" r="6.9"/>'], ['k', '<circle cx="12" cy="12" r="3"/>']],
    search: [['a', '<rect x="16.2" y="13.6" width="3.6" height="8.6" rx="1.8" transform="rotate(-45 18 17.9)"/>'], ['g', '<circle cx="10.4" cy="10.4" r="7.6"/>'], ['k', '<circle cx="10.4" cy="10.4" r="5.1"/>'],
      ['c', '<path d="M7.6 10.2a2.9 2.9 0 0 1 2.7-2.7" stroke-width="1.3" opacity=".5"/>']],
    clock: [['g', '<circle cx="12" cy="12" r="9.8"/>'], ['k', '<circle cx="12" cy="12" r="7.5"/>'], ['c', '<path d="M12 7.5V12l3.2 2" stroke-width="1.9"/>'], ['a', '<circle cx="12" cy="12" r="1.25"/>']],
    link: [['a', '<path fill="none" stroke-width="2.7" d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>'], ['g', '<path fill="none" stroke-width="2.7" d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>']],
    doc: [['g', '<path d="M6.6 2.4h7.3l5.7 5.7v11.6a1.9 1.9 0 0 1-1.9 1.9H6.6a1.9 1.9 0 0 1-1.9-1.9V4.3a1.9 1.9 0 0 1 1.9-1.9z"/>'], ['k', '<path d="M13.9 2.4l5.7 5.7h-3.8a1.9 1.9 0 0 1-1.9-1.9z" opacity=".5"/>'],
      ['b', '<path d="M8.2 12h7.6M8.2 15.3h7.6M8.2 18.5h4.4" stroke-width="1.5"/>']],
    mail: [['g', '<rect x="2.4" y="4.8" width="19.2" height="14.4" rx="3.1"/>'], ['b', '<path d="m5 8.3 7 5.1 7-5.1" stroke-width="1.7"/>']],
    img: [['g', '<rect x="2.8" y="3.8" width="18.4" height="16.4" rx="3.2"/>'], ['a', '<circle cx="8.3" cy="9" r="1.9"/>'], ['k', '<path d="M4.9 18.1 9.4 13l2.9 3.1 2.7-2.8 4.1 4.8z"/>']],
    kilit: [['a', '<path fill="none" stroke-width="2.5" d="M8 11V7.9a4 4 0 0 1 8 0V11"/>'], ['g', '<rect x="4.4" y="10.2" width="15.2" height="11.3" rx="2.9"/>'],
      ['k', '<path d="M12 13.6a1.7 1.7 0 0 1 .85 3.17V18.6h-1.7v-1.83A1.7 1.7 0 0 1 12 13.6z"/>']],
    hasta: [['g', PANO], ['k', '<path d="M10.8 9.1h2.4v2.7h2.7v2.4h-2.7v2.7h-2.4v-2.7H8.1v-2.4h2.7z"/>'], ['a', ATAS]],
    clipb: [['g', PANO], ['k', '<rect x="6.5" y="7.6" width="11" height="11.9" rx="1.4"/>'], ['c', '<path d="M8.7 10.8h6.6M8.7 13.6h6.6M8.7 16.4h3.8" stroke-width="1.4"/>'], ['a', ATAS]],
    check: [['g', '<circle cx="12" cy="12" r="9.8"/>'], ['b', '<path d="m7.5 12.4 3.1 3.1 5.9-6.4" stroke-width="2.3"/>']],
    idcard: [['g', '<rect x="1.9" y="4.9" width="20.2" height="14.2" rx="3.1"/>'], ['k', '<circle cx="8" cy="10.3" r="2.25"/><path d="M4.4 16.3c.5-1.9 1.9-2.9 3.6-2.9s3.1 1 3.6 2.9z"/>'], ['b', '<path d="M14.3 9.9h4.4M14.3 13.3h3.1" stroke-width="1.5"/>']],
    history: [['g', '<path fill="none" stroke-width="2.5" d="M4.1 12.6a8.4 8.4 0 1 0 2.7-6.2"/><path fill="none" stroke-width="2.5" d="M3 3.4v5.1h5.1"/><path fill="none" stroke-width="2" d="M12.5 8.1v4.6l3 1.9"/>']],
    shield: [['g', '<path d="M12 2.4 4.2 5.6v6c0 4.8 3.3 8.6 7.8 10.1 4.5-1.5 7.8-5.3 7.8-10.1v-6z"/>'], ['k', '<path d="M12 2.4v19.3c4.5-1.5 7.8-5.3 7.8-10.1v-6z" opacity=".17"/>'], ['b', '<path d="m8.6 11.9 2.4 2.4 4.4-4.6" stroke-width="2"/>']],
    ban: [['g', '<circle cx="12" cy="12" r="8.6" fill="none" stroke-width="2.7"/><path fill="none" stroke-width="2.7" d="m6.1 6.1 11.8 11.8"/>']],
    truck: [['g', '<rect x="1.6" y="5.6" width="12.3" height="11" rx="2"/>'], ['h', '<path d="M14.6 8.9h3.2a1.5 1.5 0 0 1 1.13.52l2.9 3.35a1.5 1.5 0 0 1 .37.98v2.35a.5.5 0 0 1-.5.5h-7.1z"/>'],
      ['k', '<circle cx="6.5" cy="17.4" r="3.1"/><circle cx="17.3" cy="17.4" r="3.1"/>'], ['g', '<circle cx="6.5" cy="17.4" r="2.2"/><circle cx="17.3" cy="17.4" r="2.2"/>'], ['a', '<circle cx="6.5" cy="17.4" r=".85"/><circle cx="17.3" cy="17.4" r=".85"/>']],
    pin: [['g', '<path d="M12 21.9s-7.1-6-7.1-11.7a7.1 7.1 0 0 1 14.2 0c0 5.7-7.1 11.7-7.1 11.7z"/>'], ['k', '<circle cx="12" cy="10.1" r="2.8"/>']],
    book: [['g', '<path d="M4.8 4.7a2.3 2.3 0 0 1 2.3-2.3h12.3v15.4H7.1a2.3 2.3 0 0 0-2.3 2.3z"/>'], ['h', '<path d="M7.1 17.8h12.3v3.8H7.1a1.9 1.9 0 0 1 0-3.8z"/>'], ['b', '<path d="M8.2 19.7h9.6" stroke-width="1"/>'],
      ['a', '<path d="M13.6 2.4h3.2v6.9l-1.6-1.3-1.6 1.3z"/>']],
    flask: [['g', '<path d="M9 2.3h6a.9.9 0 0 1 0 1.8h-.2v4.7l5.2 8.7a2.5 2.5 0 0 1-2.15 3.8H6.15A2.5 2.5 0 0 1 4 17.5l5.2-8.7V4.1H9a.9.9 0 0 1 0-1.8z"/>'],
      ['k', '<path d="M10.9 4.1h2.2v5.2l2.2 3.7H8.7l2.2-3.7z" opacity=".55"/><circle cx="10.3" cy="16.4" r="1.05" opacity=".8"/><circle cx="13.9" cy="17.9" r=".75" opacity=".8"/>']],
    cop: [['g', '<path d="M5.7 8.2h12.6l-.85 11.5a2 2 0 0 1-2 1.9H8.55a2 2 0 0 1-2-1.9z"/><rect x="3.7" y="4.7" width="16.6" height="2.5" rx="1.25"/><path fill="none" stroke-width="1.7" d="M9.5 4.8v-.9a1.3 1.3 0 0 1 1.3-1.3h2.4a1.3 1.3 0 0 1 1.3 1.3v.9"/>'],
      ['b', '<path d="M10 11.4v6.8M14 11.4v6.8" stroke-width="1.5"/>']],
    box: [['g', '<rect x="2.8" y="3.8" width="18.4" height="4.9" rx="1.7"/><path d="M4.4 9.8h15.2v9.3a2.1 2.1 0 0 1-2.1 2.1h-11a2.1 2.1 0 0 1-2.1-2.1z"/>'], ['a', '<rect x="9.3" y="12.5" width="5.4" height="2.2" rx="1.1"/>']],
    yenile: [['g', '<path fill="none" stroke-width="2.5" d="M19.8 10.8A8 8 0 0 0 5.4 6.6M4.1 3.4v4.7h4.7"/><path fill="none" stroke-width="2.5" d="M4.2 13.2a8 8 0 0 0 14.4 4.2M19.9 20.6v-4.7h-4.7"/>']],
    suzgec: [['g', '<path stroke-width="1.6" d="M3.6 4.8h16.8l-6.5 7.8v6.1l-3.8 1.8v-7.9z"/>']],
    pulse: [['g', '<rect x="2.6" y="3.4" width="18.8" height="17.2" rx="3.4"/>'], ['b', '<path d="M5.1 12.6h3.1l1.9-4.9 3.3 9.1 1.9-4.2h3.6" stroke-width="1.8"/>']],
    note: [['g', '<rect x="5.6" y="2.6" width="14.2" height="18.8" rx="2.6"/>'], ['b', '<path d="M9.8 8h6M9.8 12h6M9.8 16h3.6" stroke-width="1.5"/>'],
      ['a', '<rect x="3.5" y="6.1" width="4" height="1.9" rx=".95"/><rect x="3.5" y="11.05" width="4" height="1.9" rx=".95"/><rect x="3.5" y="16" width="4" height="1.9" rx=".95"/>']],
    food: [['g', '<path fill="none" stroke-width="2.1" d="M7.2 3v8.2M4.6 3v4.4a2.6 2.6 0 0 0 5.2 0V3M7.2 11.2V21"/>'],
      ['a', '<path d="M17.9 21.1a1.05 1.05 0 0 1-2.1 0v-7.4h-1.5c-.55 0-1-.45-1-1V10.3c0-3.3 1.2-5.9 3.3-7.3.55-.37 1.3.03 1.3.7z"/>']],
    drop: [['g', '<path d="M12 2.5c3.7 4.3 6.5 8 6.5 11.3a6.5 6.5 0 0 1-13 0c0-3.3 2.8-7 6.5-11.3z"/>'], ['b', '<path d="M9 14.6a3.1 3.1 0 0 0 2.4 3" stroke-width="1.5" opacity=".85"/>']],
    syringe: [['g', '<g transform="rotate(45 12 12)"><rect x="8.7" y="1.4" width="6.6" height="1.9" rx=".95"/><rect x="11.2" y="2.8" width="1.6" height="3.8"/><rect x="7.6" y="6" width="8.8" height="1.8" rx=".9"/><rect x="8.9" y="7" width="6.2" height="10.4" rx="1.5"/></g>'],
      ['k', '<g transform="rotate(45 12 12)"><rect x="10.4" y="9.6" width="3.2" height="6.2" rx=".8"/></g>'], ['a', '<g transform="rotate(45 12 12)"><rect x="11.5" y="17.2" width="1" height="5.2" rx=".5"/></g>']],
    down: [['g', '<path d="M10.4 3.2h3.2a.9.9 0 0 1 .9.9v6.1h2.7a.8.8 0 0 1 .6 1.33l-5.2 5.9a.8.8 0 0 1-1.2 0l-5.2-5.9a.8.8 0 0 1 .6-1.33h2.7V4.1a.9.9 0 0 1 .9-.9z"/>'], ['a', '<rect x="3.6" y="18.7" width="16.8" height="2.8" rx="1.4"/>']],
    up: [['g', '<path d="M12 2.9a.8.8 0 0 1 .6.27l5.2 5.9a.8.8 0 0 1-.6 1.33h-2.7v6.1a.9.9 0 0 1-.9.9h-3.2a.9.9 0 0 1-.9-.9v-6.1H6.8a.8.8 0 0 1-.6-1.33l5.2-5.9a.8.8 0 0 1 .6-.27z"/>'], ['a', '<rect x="3.6" y="18.7" width="16.8" height="2.8" rx="1.4"/>']],
    warn: [['g', '<path d="M10.3 3.6a2 2 0 0 1 3.4 0l8 13.9a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3z"/>'], ['b', '<path d="M12 9.1v4.7" stroke-width="2"/><path d="M12 17.1h.01" stroke-width="2.4"/>']],
    edit: [['g', '<path d="M15.9 3.3a2.2 2.2 0 0 1 3.1 0l1.7 1.7a2.2 2.2 0 0 1 0 3.1L9.3 19.5l-5.2 1.2a.8.8 0 0 1-1-1l1.2-5.1z"/>'], ['k', '<path d="M4.3 14.6l5.1 5.1-5.3 1.1a.8.8 0 0 1-1-1z" opacity=".6"/>'],
      ['a', '<path d="M15.9 3.3a2.2 2.2 0 0 1 3.1 0l1.7 1.7a2.2 2.2 0 0 1 0 3.1l-1.1 1.1-4.8-4.8z"/>']],
    share: [['g', '<path fill="none" stroke-width="1.9" d="M8.6 10.5l6.8-3.8M8.6 13.5l6.8 3.8"/><circle cx="18" cy="5.2" r="3.1"/><circle cx="18" cy="18.8" r="3.1"/>'], ['a', '<circle cx="6" cy="12" r="3.1"/>']],
    copy: [['h', '<rect x="8.2" y="3" width="12.3" height="13.4" rx="2.4"/>'], ['k', '<rect x="2.7" y="6.8" width="13.9" height="15" rx="3"/>'], ['g', '<rect x="3.5" y="7.6" width="12.3" height="13.4" rx="2.4"/>'],
      ['b', '<path d="M6.6 12.2h6M6.6 15.6h4" stroke-width="1.5"/>']],
    phone: [['g', '<path d="M6.7 2.8h2.1a1.6 1.6 0 0 1 1.55 1.2l.75 3a1.6 1.6 0 0 1-.6 1.67l-1.5 1.1a12.4 12.4 0 0 0 5.2 5.2l1.1-1.5a1.6 1.6 0 0 1 1.67-.6l3 .75a1.6 1.6 0 0 1 1.2 1.55v2.1a2.4 2.4 0 0 1-2.6 2.4C10.7 20.2 3.8 13.3 4.3 5.4a2.4 2.4 0 0 1 2.4-2.6z"/>']],
    open: [['g', '<path fill="none" stroke-width="2.4" d="M10.5 5H7a2.5 2.5 0 0 0-2.5 2.5V17A2.5 2.5 0 0 0 7 19.5h9.5A2.5 2.5 0 0 0 19 17v-3.5"/>'], ['a', '<path fill="none" stroke-width="2.4" d="M13.6 3.7h6.7v6.7M19.9 4.1l-8.5 8.5"/>']],
    mesaj: [['g', '<path d="M21 11.2c0 4.6-4 8.3-9 8.3-1.15 0-2.25-.2-3.25-.55L3.5 20.8l1.35-4.3A7.8 7.8 0 0 1 3 11.2C3 6.6 7 2.9 12 2.9s9 3.7 9 8.3z"/>'], ['k', '<circle cx="8.2" cy="11.3" r="1.2"/><circle cx="12" cy="11.3" r="1.2"/><circle cx="15.8" cy="11.3" r="1.2"/>']]
  };

  var HAZIR = {}; Object.keys(S).forEach(function (ad) { HAZIR[ad] = kur(ad, S[ad]); });
  var SIMGE = {
    adlar: Object.keys(S),
    /** Adı verilen dolu simge; yoksa boş metin. */
    mine: function (ad) { return HAZIR.hasOwnProperty(ad) ? HAZIR[ad] : ''; },
    /** Çizgi simgenin (data-simge="ad") dolu karşılığı; yoksa simgenin kendisi. */
    zengin: function (svg) { var m = /^<svg data-simge="([a-z0-9_]+)"/.exec(svg || ''); return m && SIMGE.mine(m[1]) || svg; },
    /** Çizgi simgelere ad yazar: { ad: '<svg …>' } → her biri '<svg data-simge="ad" …>'. */
    adla: function (I) { Object.keys(I).forEach(function (k) { if (typeof I[k] === 'string' && I[k].lastIndexOf('<svg ', 0) === 0 && I[k].lastIndexOf('<svg data-simge=', 0) !== 0) I[k] = '<svg data-simge="' + k + '" ' + I[k].slice(5); }); return I; },
    /** Ortak tanımlar: ışık ve altın geçişleri, simgelerin maskeleri. Sayfada bir kez bulunur (SIMGE.tanimla). */
    TANIM: '<svg class="dt-tanim" width="0" height="0" aria-hidden="true" focusable="false"><defs>' +
      '<linearGradient id="dt-isik" gradientUnits="userSpaceOnUse" x1="5" y1="1" x2="17" y2="23"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".46" stop-color="#fff" stop-opacity=".04"/><stop offset=".54" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".30"/></linearGradient>' +
      '<linearGradient id="dt-altin" gradientUnits="userSpaceOnUse" x1="4" y1="2" x2="20" y2="22"><stop offset="0" stop-color="#FAEFC6"/><stop offset=".42" stop-color="#DDB95F"/><stop offset="1" stop-color="#94691A"/></linearGradient>' +
      MASKE.join('') + '</defs></svg>',
    /** Ortak tanımları sayfanın başına ekler (bir kez). Tanımlar yoksa maskeli gövdeler çizilmez; bu yüzden betik yüklenirken çağrılır. */
    tanimla: function (doc) { doc = doc || root.document; if (!doc || !doc.body || doc.querySelector('svg.dt-tanim')) return false; doc.body.insertAdjacentHTML('afterbegin', SIMGE.TANIM); return true; },
    /** Kendiliğinden dolu simgeye çevrilen yerler: düğmenin ve üst çubuk düğmesinin doğrudan içindeki adlı çizgi simge. */
    SECICI: '.btn > svg[data-simge], #top .icon > svg[data-simge]',
    /** kök içindeki (ve kökün kendisi olan) adlı çizgi simgeleri dolu karşılığıyla değiştirir; değiştirdiği sayıyı verir. */
    donat: function (kok) {
      if (!kok || !kok.querySelectorAll) return 0;
      var L = Array.prototype.slice.call(kok.querySelectorAll(SIMGE.SECICI)), n = 0; if (kok.matches && kok.matches(SIMGE.SECICI)) L.push(kok);
      L.forEach(function (el) { var s = SIMGE.mine(el.getAttribute('data-simge')); if (s && el.parentNode) { el.outerHTML = s; n++; } });
      return n;
    },
    /** Sayfayı izler: sonradan eklenen düğmelerin simgeleri de değişir. Bir kez çağrılır (app.js, açılışta). */
    izle: function (doc) {
      doc = doc || root.document; if (!doc || !doc.body || SIMGE._izleyen || !root.MutationObserver) return false;
      SIMGE.tanimla(doc); SIMGE.donat(doc.body);
      SIMGE._izleyen = new root.MutationObserver(function (D) { for (var i = 0; i < D.length; i++) for (var j = 0, E = D[i].addedNodes; j < E.length; j++) if (E[j].nodeType === 1 && !(E[j].classList && E[j].classList.contains('mn'))) SIMGE.donat(E[j]); });
      SIMGE._izleyen.observe(doc.body, { childList: true, subtree: true }); return true;
    }
  };
  SIMGE.tanimla();
  root.SIMGE = SIMGE;
})(typeof window !== 'undefined' ? window : globalThis);
