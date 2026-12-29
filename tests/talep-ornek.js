'use strict';
/* TÜRKÖK “Organizasyon Talebi” formunun PDF’ten okunmuş hâli gibi satırlar (uydurma): PDFText.layout’a verilecek parçalar.
 * o: { hk, dno, ad, tel, ilce, il, yontem, tm, sk, top, izlem, nm, kg } · tarihler "gg.aa.yyyy" */
module.exports = function (o) {
  let y = 800; const I = [];
  const sat = (...p) => { y -= 14; p.forEach((q) => I.push({ s: q[1], x: q[0], y: y, size: 9, page: 1 })); };
  sat([40, 'Hücresel Ürün Toplama / Taşıma Hizmeti Organizasyon Talebi']); sat([40, 'Hizmet Takip No : TK-2026-0001']);
  sat([40, 'TÜRKÖK Hasta Numarası'], [300, 'TÜRKÖK Donör Numarası']); sat([40, o.hk || ''], [300, o.dno || '']);
  sat([40, 'Toplama Yöntemi : ' + (o.yontem || '')]); sat([40, ' ']);
  sat([40, 'Ürün Toplama Merkezi']); sat([40, o.tm || 'ETLİK ŞEHİR HASTANESİ']);
  sat([40, 'Sağlık Kontrol Tarihi'], [200, 'Ürün Toplama Tarihi'], [360, 'Son İzlem Tarihi']); sat([40, o.sk || ''], [200, o.top || ''], [360, o.izlem || '']);
  sat([40, 'Donör Adı Soyadı']); sat([40, o.ad || '']);
  sat([40, 'Telefon : (GSM1)']); sat([40, o.tel || '0555 000 00 01']);
  sat([40, 'Adres'], [320, 'İlçe / İl']); sat([320, o.ilce || 'ÖRNEKİLÇE']); sat([320, o.il || 'KONYA']);
  sat([40, 'HASTA BİLGİLERİ']); sat([40, 'Hasta Kg : ' + (o.kg || '45')]);
  sat([40, 'Nakil Merkezi :']); sat([40, o.nm || 'ÖRNEK NAKİL MERKEZİ İSTANBUL']);
  return I;
};
