'use strict';
/*
 * Uydurma “kabul ve ret kriterleri” belgeleri (yalnız test için; tıbbi içerik değildir) ve bunları PDF’e yazan küçük bir üretici.
 * Depoya gerçek belge girmez: testler PDF’i burada, çalışırken üretir. Üretici, okuyucunun karşılaşacağı yapıları bilerek kurar:
 *   yazı tipi   'basit' : Type1 + WinAnsi + Differences (Türkçe harfler harf adıyla), genişlik tablosu (Widths)
 *               'cid'   : Type0 / Identity-H + ToUnicode eşlemi + W genişlikleri (Word, Chrome ve LibreOffice’in yazdığı biçim)
 *   yazım       'satir' : her satır tek dizgi (Tj) · 'harf': her harf ayrı Tj (konum yalnız harf genişliğiyle ilerler) ·
 *               'tj'    : kelimeler TJ dizisinde, aralarında boşluk harfi yok (boşluk yalnız kaydırmadan anlaşılır)
 *   çizgi       'tam' (kenarlıklı tablo; m/l/S) · 'yatay' (yalnız satır altı; ince dolu dikdörtgen, hücre hücre) · 'dikey' (dış kenarlık ve
 *               dikey çizgiler; satırlar arasında çizgi yok) · 'yok'
 *   dosya       akışlar sıkıştırılmış (Flate) ya da açık; nesneler nesne akışında (ObjStm); sayfa Rotate 90; üst bilgi tablosu
 * Sayfa sonları üreticinin elindedir: her maddenin hangi sayfada olduğu bilinir (beklenen).
 */
const zlib = require('zlib');

const SATIRLAR = (function () {
  const DURUM = ['Akne tedavisi', 'Akupunktur', 'Alerjik rinit', 'Ameliyat (büyük)', 'Ameliyat (küçük)', 'Anemi', 'Astım', 'Aşı (canlı)', 'Aşı (inaktif)', 'Böbrek taşı', 'Bronşit', 'Çölyak hastalığı', 'Diş çekimi',
    'Diyabet (tip 1)', 'Diyabet (tip 2)', 'Dövme ve piercing', 'Emzirme', 'Endoskopi', 'Epilepsi', 'Fıtık', 'Gebelik', 'Glokom', 'Guatr', 'Gut', 'Hemoroid', 'Hepatit A', 'Hepatit B', 'Hepatit C', 'Hipertansiyon', 'Hipotiroidi',
    'İlaç kullanımı (antibiyotik)', 'İlaç kullanımı (kan sulandırıcı)', 'Kalp kapak hastalığı', 'Kalp ritim bozukluğu', 'Kan transfüzyonu', 'Kanser', 'Kırık', 'Kilo (vücut kitle indeksi)', 'Kolesterol yüksekliği', 'Migren',
    'Multipl skleroz', 'Organ nakli', 'Osteoporoz', 'Psikiyatrik hastalık', 'Romatoid artrit', 'Sedef hastalığı', 'Sıtma', 'Sigara kullanımı', 'Şeker hastalığı (bkz. Diyabet)', 'Talasemi taşıyıcılığı', 'Tüberküloz', 'Uyku apnesi',
    'Ülser', 'Varis', 'Yaş', 'Zona'];
  const KARAR = ['Örnek karar A', 'Örnek karar B (süreli)', 'Örnek karar C', 'Örnek karar D (hekim)'];
  const CUMLE = ['Belirti yoksa ve tedavi tamamlanmışsa değerlendirilir.', 'İşlemden sonra altı ay beklenir.', 'Düzenli ilaç kullanımı varsa ilacın adı sorulur.', 'Son on iki ay içinde atak geçirilmemiş olmalıdır.',
    'Kontrol altında ise ve organ hasarı yoksa uygundur.', 'Tanı kesinleşene kadar işlem yapılmaz.', 'Uzman hekim raporu istenir; raporda son muayene tarihi yer almalıdır.', 'Aile öyküsü tek başına engel değildir.',
    'Tedavi bitiminden sonra en az dört hafta geçmiş olmalıdır.', 'Toplama yöntemi seçilirken bu durum göz önünde tutulur.', 'Ayrıntı için birim sorumlu hekimine danışılır.', 'Yurt dışı seyahat öyküsü ayrıca sorgulanır.'];
  return DURUM.map(function (d, i) {
    const n = 1 + (i * 5) % 4 + (i % 11 === 5 ? 3 : 0), ac = [];
    for (let j = 0; j < n; j++) ac.push(CUMLE[(i * 3 + j * 5) % CUMLE.length]);
    return [d, KARAR[(i * 7 + 3) % 4], d.indexOf('bkz.') > 0 ? 'Diyabet (tip 1) ve Diyabet (tip 2) satırlarına bakınız.' : ac.join(' ')];
  });
})();
const BASLIK = ['Hastalık / Durum', 'Karar', 'Açıklama'];
const UNVAN = 'ÖRNEK BELGE (UYDURMA) · Bağışçı Kabul ve Ret Kriterleri', GIRIS = 'Bu belge yalnız yazılım denemesi için üretilmiştir; tıbbi bir kaynak değildir.';

/* ---------------- küçük PDF üreticisi ---------------- */
const TR_KOD = { 'ğ': 128, 'Ğ': 129, 'ş': 130, 'Ş': 131, 'ı': 132, 'İ': 133, '’': 134, '·': 135, '–': 136, '“': 137, '”': 138, '…': 139 };
const TR_AD = ['gbreve', 'Gbreve', 'scedilla', 'Scedilla', 'dotlessi', 'Idotaccent', 'quoteright', 'periodcentered', 'endash', 'quotedblleft', 'quotedblright', 'ellipsis'];
const genislik = (ch) => (ch === ' ' ? 280 : /[ilıİ.,;:'’|!()\[\]]/.test(ch) ? 300 : /[mwMW]/.test(ch) ? 820 : /[A-ZÇĞÖŞÜ]/.test(ch) ? 660 : 520);
function yaziGenisligi(t, boy) { let w = 0; for (const ch of t) w += genislik(ch); return w * boy / 1000; }

function MiniPdf(o) {
  this.o = Object.assign({ font: 'cid', yazim: 'satir', sikistir: true, nesneAkisi: false, donus: 0, w: 595, h: 842 }, o || {});
  this.sayfalar = []; this.cid = new Map(); this.cidSira = [];
}
MiniPdf.prototype.sayfa = function () { const s = { ic: [], resim: false }; this.sayfalar.push(s); return this.sayfalar.length; };
MiniPdf.prototype._kod = function (t) {   // metin → içerik akışındaki dizgi
  if (this.o.font === 'basit') {
    let s = '';
    for (const ch of t) { const c = TR_KOD[ch] != null ? TR_KOD[ch] : ch.charCodeAt(0); if (c > 255) throw new Error('basit yazı tipinde olmayan harf: ' + ch); s += c === 40 || c === 41 || c === 92 ? '\\' + String.fromCharCode(c) : c < 128 ? String.fromCharCode(c) : '\\' + c.toString(8); }
    return '(' + s + ')';
  }
  let h = '';
  for (const ch of t) { if (!this.cid.has(ch)) { this.cid.set(ch, this.cidSira.length + 1); this.cidSira.push(ch); } h += this.cid.get(ch).toString(16).padStart(4, '0'); }
  return '<' + h + '>';
};
/** Yazı: (x, y) sol üstten, y satır tabanı. o: { boy, kalin, gorunmez } */
MiniPdf.prototype.yazi = function (x, y, t, o) {
  o = o || {}; const boy = o.boy || 10, s = this.sayfalar[this.sayfalar.length - 1], H = this.o.h, f = o.kalin ? '/F2' : '/F1';
  let ic = 'BT ' + f + ' ' + boy + ' Tf ' + (o.gorunmez ? '3 Tr ' : '') + x.toFixed(2) + ' ' + (H - y).toFixed(2) + ' Td ';
  if (this.o.yazim === 'harf') for (const ch of t) ic += this._kod(ch) + ' Tj ';
  else if (this.o.yazim === 'tj') ic += '[' + t.split(' ').map((k) => this._kod(k)).join(' -' + genislik(' ') + ' ') + '] TJ ';
  else ic += this._kod(t) + ' Tj ';
  s.ic.push(ic + 'ET');
};
MiniPdf.prototype.cizgi = function (x0, y0, x1, y1) { const H = this.o.h; this.sayfalar[this.sayfalar.length - 1].ic.push('0.5 w ' + x0.toFixed(2) + ' ' + (H - y0).toFixed(2) + ' m ' + x1.toFixed(2) + ' ' + (H - y1).toFixed(2) + ' l S'); };
MiniPdf.prototype.dolu = function (x, y, w, h) { const H = this.o.h; this.sayfalar[this.sayfalar.length - 1].ic.push(x.toFixed(2) + ' ' + (H - y - h).toFixed(2) + ' ' + w.toFixed(2) + ' ' + h.toFixed(2) + ' re f'); };
MiniPdf.prototype.resim = function () { this.sayfalar[this.sayfalar.length - 1].resim = true; this.sayfalar[this.sayfalar.length - 1].ic.push('q ' + this.o.w + ' 0 0 ' + this.o.h + ' 0 0 cm /Im1 Do Q'); };
MiniPdf.prototype.bitir = function (ek) {
  ek = ek || {};
  const O = this.o, nes = [], akis = {};   // nes[i]: nesne i+1’in gövdesi (dizgi); akis[no]: Buffer
  const yeni = (govde) => { nes.push(govde); return nes.length; };
  const akisli = (sozluk, veri) => { const b = O.sikistir ? zlib.deflateSync(veri) : veri, no = yeni('<< ' + sozluk + (O.sikistir ? ' /Filter /FlateDecode' : '') + ' /Length ' + b.length + ' >>'); akis[no] = b; return no; };
  const kat = yeni(''), sayfalarNo = yeni('');
  let f1, f2;
  if (O.font === 'basit') {
    const W = []; for (let c = 0; c < 256; c++) { let ch = String.fromCharCode(c); for (const k in TR_KOD) if (TR_KOD[k] === c) ch = k; W.push(c < 32 ? 0 : genislik(ch)); }
    const kod = '<< /Type /Encoding /BaseEncoding /WinAnsiEncoding /Differences [128 ' + TR_AD.map((a) => '/' + a).join(' ') + '] >>', gen = '[' + W.join(' ') + ']';
    f1 = yeni('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /FirstChar 0 /LastChar 255 /Widths ' + gen + ' /Encoding ' + kod + ' >>');
    f2 = yeni('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /FirstChar 0 /LastChar 255 /Widths ' + gen + ' /Encoding ' + kod + ' >>');
  } else {
    // içerik önce yazılmalı ki bütün harfler numara alsın: sayfa akışları aşağıda üretilirken _kod çağrılmıştır
    const cift = this.cidSira.map((ch, i) => '<' + (i + 1).toString(16).padStart(4, '0') + '> <' + Array.from(ch).map((c) => c.charCodeAt(0).toString(16).padStart(4, '0')).join('') + '>');
    let cmap = '/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CMapName /Adobe-Identity-UCS def /CMapType 2 def 1 begincodespacerange <0000> <FFFF> endcodespacerange\n';
    for (let i = 0; i < cift.length; i += 100) cmap += Math.min(100, cift.length - i) + ' beginbfchar\n' + cift.slice(i, i + 100).join('\n') + '\nendbfchar\n';
    cmap += 'endcmap CMapName currentdict /CMap defineresource pop end end';
    const tu = akisli('', Buffer.from(cmap, 'latin1')), w = '[1 [' + this.cidSira.map(genislik).join(' ') + ']]';
    const alt = (ad) => yeni('<< /Type /Font /Subtype /CIDFontType2 /BaseFont /ABCDEF+' + ad + ' /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /DW 500 /W ' + w + ' >>');
    f1 = yeni('<< /Type /Font /Subtype /Type0 /BaseFont /ABCDEF+Ornek /Encoding /Identity-H /DescendantFonts [' + alt('Ornek') + ' 0 R] /ToUnicode ' + tu + ' 0 R >>');
    f2 = yeni('<< /Type /Font /Subtype /Type0 /BaseFont /ABCDEF+Ornek-Bold /Encoding /Identity-H /DescendantFonts [' + alt('Ornek-Bold') + ' 0 R] /ToUnicode ' + tu + ' 0 R >>');
  }
  let im = 0;
  if (this.sayfalar.some((s) => s.resim)) { const no = yeni('<< /Type /XObject /Subtype /Image /Width 2 /Height 2 /ColorSpace /DeviceGray /BitsPerComponent 8 /Length 4 >>'); akis[no] = Buffer.from([255, 255, 255, 255]); im = no; }
  const kaynak = '<< /Font << /F1 ' + f1 + ' 0 R /F2 ' + f2 + ' 0 R >>' + (im ? ' /XObject << /Im1 ' + im + ' 0 R >>' : '') + ' >>', cocuk = [];
  this.sayfalar.forEach((s) => {
    const ic = akisli('', Buffer.from(s.ic.join('\n'), 'latin1'));
    cocuk.push(yeni('<< /Type /Page /Parent ' + sayfalarNo + ' 0 R /Contents ' + ic + ' 0 R >>'));
  });
  nes[kat - 1] = '<< /Type /Catalog /Pages ' + sayfalarNo + ' 0 R >>';
  nes[sayfalarNo - 1] = '<< /Type /Pages /Kids [' + cocuk.map((c) => c + ' 0 R').join(' ') + '] /Count ' + cocuk.length + ' /MediaBox [0 0 ' + O.w + ' ' + O.h + '] /Resources ' + kaynak + (O.donus ? ' /Rotate ' + O.donus : '') + ' >>';
  const parca = [Buffer.from('%PDF-1.7\n%\xe2\xe3\xcf\xd3\n', 'latin1')];
  const yaz = (no) => { parca.push(Buffer.from(no + ' 0 obj\n' + nes[no - 1] + '\n', 'latin1')); if (akis[no]) parca.push(Buffer.from('stream\n', 'latin1'), akis[no], Buffer.from('\nendstream\n', 'latin1')); parca.push(Buffer.from('endobj\n', 'latin1')); };
  if (O.nesneAkisi) {   // akışı olmayan nesneler sıkıştırılmış bir nesne akışına konur
    const ic = [], basliklar = []; let yer = 0;
    for (let no = 1; no <= nes.length; no++) { if (akis[no]) { yaz(no); continue; } basliklar.push(no + ' ' + yer); ic.push(nes[no - 1]); yer += Buffer.byteLength(nes[no - 1], 'latin1') + 1; }
    const bas = basliklar.join(' ') + '\n', veri = zlib.deflateSync(Buffer.from(bas + ic.join('\n'), 'latin1')), no2 = nes.length + 1;
    parca.push(Buffer.from(no2 + ' 0 obj\n<< /Type /ObjStm /N ' + basliklar.length + ' /First ' + Buffer.byteLength(bas, 'latin1') + ' /Filter /FlateDecode /Length ' + veri.length + ' >>\nstream\n', 'latin1'), veri, Buffer.from('\nendstream\nendobj\n', 'latin1'));
  } else for (let no = 1; no <= nes.length; no++) yaz(no);
  parca.push(Buffer.from('trailer\n<< /Size ' + (nes.length + 2) + ' /Root ' + kat + ' 0 R' + (ek.sifreli ? ' /Encrypt 9999 0 R' : '') + ' /Info << /Title (Ornek belge) /Producer (MiniPdf test) >> >>\n%%EOF\n', 'latin1'));
  return new Uint8Array(Buffer.concat(parca));
};

/* ---------------- belgeler ---------------- */
function sar(t, enCok) { const k = t.split(' '), L = []; let s = ''; k.forEach((w) => { if (s && (s + ' ' + w).length > enCok) { L.push(s); s = w; } else s = s ? s + ' ' + w : w; }); if (s) L.push(s); return L; }
/**
 * Tablo belgesi. o: { cizgi: 'tam' | 'yatay' | 'dikey' | 'yok', baslik: true, satirBol: true, grup: [{ ad, n }], ustTablo: false, satir: [...], pdf: MiniPdf seçenekleri,
 *   ustCizgi: true (false: tablonun üstünde çizgi yok; ilk satır ilk çizginin üstünde kalır), bolunenCizgi: true (false: sayfa sonunda bölünen satırın altında çizgi yok) }
 * → { buf, beklenen: [{ b, h: [hücreler], s, s2, g }], sayfa, sutun }
 */
function tabloBelgesi(o) {
  o = Object.assign({ cizgi: 'tam', baslik: true, satirBol: true, satir: SATIRLAR, ustTablo: false, grup: null, pdf: {}, ustCizgi: true, bolunenCizgi: true }, o || {});
  const d = new MiniPdf(o.pdf), boy = 10, adim = 13, grupVar = !!o.grup, X = grupVar ? [50, 140, 250, 340, 545] : [50, 190, 290, 545], ALT = 770, beklenen = [];
  const ad = grupVar ? ['Grup'].concat(BASLIK) : BASLIK, gen = X.slice(1).map((x, i) => Math.floor((x - X[i] - 10) / (boy * 0.56)));
  let y = 0, sn = 0, tabloUst = 0;
  const yatay = (yy, x0, x1) => { if (o.cizgi === 'tam') d.cizgi(x0 == null ? X[0] : x0, yy, x1 == null ? X[X.length - 1] : x1, yy); else if (o.cizgi === 'yatay') for (let c = 0; c + 1 < X.length; c++) d.dolu(X[c], yy, X[c + 1] - X[c], 0.8); };
  const dikeyler = (ya, yb) => { if (o.cizgi === 'tam' || o.cizgi === 'dikey') X.forEach((x) => d.cizgi(x, ya, x, yb)); };
  const disCizgi = (ya, yb) => { if (o.cizgi === 'dikey') { d.cizgi(X[0], ya, X[X.length - 1], ya); d.cizgi(X[0], yb, X[X.length - 1], yb); } };
  const yeniSayfa = () => {
    sn = d.sayfa(); y = 60;
    d.yazi(50, 30, 'Doküman No: ÖRN-001 · Revizyon: 03', { boy: 8 }); d.yazi(480, 820, 'Sayfa ' + sn, { boy: 8 });
    // sayfa üst bilgisindeki tablo: ikinci sayfadan sonra asıl tabloya değer (iki tablo tek blok gibi görünür; okuyucu ayırmalıdır)
    if (o.ustTablo) { const ux = [50, 200, 380, 520]; [40, 58].forEach((yy) => d.cizgi(ux[0], yy, ux[3], yy)); ux.forEach((x) => d.cizgi(x, 40, x, 58)); ['ÖRNEK KURUM', 'Doküman No: ÖRN-002', 'Sayfa ' + sn].forEach((t, i) => d.yazi(ux[i] + 4, 52, t, { boy: 8 })); y = 58; }
    if (sn === 1) { d.yazi(50, y + 14, UNVAN, { boy: 13, kalin: true }); d.yazi(50, y + 34, GIRIS, { boy: 10 }); y += 50; }
    tabloUst = y; if (o.ustCizgi) yatay(y);
    if (o.baslik) { ad.forEach((t, c) => d.yazi(X[c] + 5, y + adim, t, { boy, kalin: true })); y += adim + 6; yatay(y); }
  };
  const sayfaKapat = () => { dikeyler(tabloUst, y); disCizgi(tabloUst, y); };
  yeniSayfa();
  let gi = 0, grupKalan = grupVar ? o.grup[0].n : 0, grupAd = grupVar ? o.grup[0].ad : '', grupIlk = true;
  o.satir.forEach((r) => {
    if (grupVar && grupKalan === 0) { gi++; grupKalan = o.grup[gi].n; grupAd = o.grup[gi].ad; grupIlk = true; }
    const hucre = grupVar ? [''].concat(r) : r.slice(), L = hucre.map((t, c) => sar(t, gen[c])), n = Math.max.apply(null, L.map((l) => l.length));
    let kalan = n, ilk = 0, s1 = 0, s2 = 0, parcaNo = 0;
    while (kalan > 0) {
      let sigar = Math.floor((ALT - y - 6) / adim);
      if (sigar < Math.min(kalan, o.satirBol ? 2 : kalan) || (!o.satirBol && sigar < kalan)) { sayfaKapat(); yeniSayfa(); sigar = Math.floor((ALT - y - 6) / adim); }
      const bu = Math.min(kalan, sigar);
      for (let c = 0; c < L.length; c++) for (let k = 0; k < bu; k++) { const t = L[c][ilk + k]; if (t) d.yazi(X[c] + 5, y + adim * (k + 1), t, { boy }); }
      if (grupVar && grupIlk && parcaNo === 0) { d.yazi(X[0] + 5, y + adim, grupAd, { boy }); grupIlk = false; }
      if (!s1) s1 = sn; s2 = sn;
      y += bu * adim + 6; kalan -= bu; ilk += bu; parcaNo++;
      // satırın altındaki çizgi: grup sütununda yalnız grubun son satırında
      if (kalan > 0 && !o.bolunenCizgi) { /* sayfa sonunda bölünen satır: altında çizgi yok */ } else if (grupVar && !(kalan === 0 && grupKalan === 1)) yatay(y, X[1]); else yatay(y);
    }
    if (grupVar) grupKalan--;
    beklenen.push({ b: r[0], h: r.slice(), s: s1, s2: s2 !== s1 ? s2 : 0, g: grupVar ? grupAd : '' });
  });
  sayfaKapat();
  d.yazi(50, Math.min(800, y + 24), 'Belgenin sonu. Onay: Örnek Kurul.', { boy: 10 });
  return { buf: d.bitir(o.ek), beklenen, sayfa: sn, sutun: ad };
}
/**
 * Farklı düzende dört tablosu olan belge: her tablonun önünde ara başlık, her tablonun kendi başlık satırı ve sütunları (sütun sayısı ya da
 * sınırları farklı); ilk tablo ikinci sayfaya taşar ve başlık satırı orada yinelenir.
 * → { buf, tablo: [{ bolum, ad: [sütun adları], satir: [[hücreler]], s: [satırın sayfası] }], sayfa }
 */
function cokTabloBelgesi(o) {
  o = Object.assign({ pdf: {} }, o || {});
  const d = new MiniPdf(o.pdf), boy = 10, adim = 13, ALT = 770;
  const TAB = [
    { bolum: '1. Geçici durumlar', X: [50, 190, 300, 545], ad: ['Durum', 'Bekleme süresi', 'Açıklama'], satir: SATIRLAR.slice(0, 26).map((r, i) => [r[0], 'Örnek süre ' + (i % 7 + 1) + ' ay', r[2]]) },
    { bolum: '2. Kalıcı durumlar', X: [50, 230, 545], ad: ['Durum', 'Gerekçe'], satir: SATIRLAR.slice(30, 38).map((r, i) => [r[0], 'Örnek gerekçe ' + (i + 1) + ': ' + r[2]]) },
    { bolum: '3. Ölçüm sınırları', X: [50, 200, 290, 380, 545], ad: ['Ölçüm', 'En az', 'En çok', 'Birim'], satir: [['Ağırlık (örnek)', '11', '99', 'kg'], ['Nabız (örnek)', '22', '88', 'atım'], ['Boy (örnek)', '33', '77', 'cm'], ['Ateş (örnek)', '44', '66', 'derece'], ['Uyku (örnek)', '5', '9', 'saat']] },
    { bolum: '4. İstenen belgeler', X: [50, 330, 440, 545], ad: ['Belge', 'Kimden', 'Geçerlilik'], satir: [['Örnek rapor (uzman hekim)', 'Hastane', '6 ay'], ['Örnek onam formu', 'Bağışçı', 'Süresiz'], ['Örnek kimlik fotokopisi', 'Bağışçı', '1 yıl'], ['Örnek tetkik sonucu', 'Laboratuvar', '30 gün']] }];
  let y = 0, sn = 0;
  const yeniSayfa = () => { sn = d.sayfa(); y = 60; d.yazi(50, 30, 'Doküman No: ÖRN-003 · Revizyon: 01', { boy: 8 }); d.yazi(480, 820, 'Sayfa ' + sn, { boy: 8 }); };
  yeniSayfa();
  d.yazi(50, y + 14, UNVAN, { boy: 13, kalin: true }); d.yazi(50, y + 34, GIRIS, { boy: 10 }); y += 50;
  TAB.forEach((T) => {
    const X = T.X, sag = X[X.length - 1], gen = X.slice(1).map((x, i) => Math.floor((x - X[i] - 10) / (boy * 0.56)));
    let ust = 0;
    const baslikCiz = () => { ust = y; d.cizgi(X[0], y, sag, y); T.ad.forEach((t, c) => d.yazi(X[c] + 5, y + adim, t, { boy, kalin: true })); y += adim + 6; d.cizgi(X[0], y, sag, y); };
    const kapat = () => X.forEach((x) => d.cizgi(x, ust, x, y));
    if (y > ALT - 90) yeniSayfa();
    y += 12; d.yazi(50, y + 12, T.bolum, { boy: 11, kalin: true }); y += 24;
    baslikCiz(); T.s = [];
    T.satir.forEach((r) => {
      const L = r.map((t, c) => sar(t, gen[c])), n = Math.max.apply(null, L.map((l) => l.length));
      if (y + n * adim + 6 > ALT) { kapat(); yeniSayfa(); baslikCiz(); }
      for (let c = 0; c < L.length; c++) L[c].forEach((t, k) => d.yazi(X[c] + 5, y + adim * (k + 1), t, { boy }));
      T.s.push(sn); y += n * adim + 6; d.cizgi(X[0], y, sag, y);
    });
    kapat();
  });
  d.yazi(50, Math.min(800, y + 30), 'Belgenin sonu. Onay: Örnek Kurul.', { boy: 10 });
  return { buf: d.bitir(), tablo: TAB.map((T) => ({ bolum: T.bolum, ad: T.ad, satir: T.satir, s: T.s })), sayfa: sn };
}
/** Düz yazı belgesi: harf başlıkları, kalın başlıklı numaralı maddeler. → { buf, beklenen: [{ b, m, s, g }] } */
function paragrafBelgesi(o) {
  o = Object.assign({ satir: SATIRLAR, pdf: {} }, o || {});
  const d = new MiniPdf(o.pdf), boy = 10, adim = 13, beklenen = [];
  let sn = d.sayfa(), y = 70, harf = '';
  const ust = () => { d.yazi(50, 30, 'Doküman No: ÖRN-001 · Revizyon: 03', { boy: 8 }); d.yazi(480, 820, 'Sayfa ' + sn, { boy: 8 }); };
  ust(); d.yazi(50, y, UNVAN, { boy: 13, kalin: true }); y += 20; d.yazi(50, y, GIRIS, { boy }); y += 26;
  o.satir.forEach((r, i) => {
    const govde = r[1] + '. ' + r[2], no = (i + 1) + '. ', bas = no + r[0] + ':', L = sar(govde, 86 - bas.length > 20 ? 78 : 78), ilkGen = yaziGenisligi(bas + ' ', boy);
    const ilkSatir = sar(govde, Math.max(10, Math.floor((495 - ilkGen) / (boy * 0.56)))), ilk = ilkSatir[0], kalanMetin = govde.slice(ilk.length).trim(), diger = kalanMetin ? sar(kalanMetin, 86) : [];
    const yuk = (1 + diger.length) * adim + 8 + (r[0].charAt(0) !== harf ? 24 : 0);
    if (y + yuk > 780) { sn = d.sayfa(); y = 70; ust(); }
    if (r[0].charAt(0) !== harf) { harf = r[0].charAt(0); y += 6; d.yazi(50, y, harf + ' harfi', { boy: 12, kalin: true }); y += 18; }
    d.yazi(50, y, bas, { boy, kalin: true }); d.yazi(50 + ilkGen, y, ilk, { boy }); y += adim;
    diger.forEach((t) => { d.yazi(50, y, t, { boy }); y += adim; });
    y += 8;
    beklenen.push({ b: r[0], m: no + r[0] + ': ' + govde, s: sn, g: harf + ' harfi' });
  });
  return { buf: d.bitir(), beklenen, sayfa: sn };
}
/** Yalnız resimden oluşan (taranmış gibi) belge */
function taramaBelgesi() { const d = new MiniPdf({ sikistir: false }); d.sayfa(); d.resim(); d.sayfa(); d.resim(); return d.bitir(); }

module.exports = { MiniPdf, SATIRLAR, BASLIK, UNVAN, GIRIS, tabloBelgesi, cokTabloBelgesi, paragrafBelgesi, taramaBelgesi, sar, yaziGenisligi };
