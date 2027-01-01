#!/usr/bin/env python3
"""Türk Kızılay amblemini kurumun kendi görselinden (img/kizilay-banner.jpg) yüksek çözünürlükte ve ışıklı üretir.

Biçim çizilmez, ölçülür: hilalin kenarı ve yazı görseldeki piksellerden çıkarılır, yalnız kenar yumuşatılır ve büyütülür.
Eklenen tek şey ışıktır: hilal kabartma mine gibi (yuvarlatılmış kenar, hafif kubbe, parlak üst kat;
istenirse görseldeki iplik sıralarını izleyen ince oluklar: oluk > 0) ve zemine düşen yumuşak gölge. Ayrıntı: docs/gorunum.md.

Çalıştırma (depo kökünden):  python3 araclar/amblem-uret.py            bütün dosyaları yeniden yazar
                            python3 araclar/amblem-uret.py --onizleme D  yalnız D klasörüne önizleme yazar
Gerekenler: numpy, scipy, scikit-image, opencv (cv2), Pillow. Çıktılar: www/img/kizilay-logo.webp, www/img/hilal.webp, www/js/pdf-logo.js,
res/drawable-xxhdpi/acilis_logo.webp, res/mipmap-*/ic_launcher_foreground.png, masaustu/gorsel/icon.png ve icon.ico.
"""
import base64, io, os, sys
import numpy as np
import cv2
from PIL import Image
from scipy import ndimage as ndi
from scipy.interpolate import splprep, splev
from scipy.spatial import cKDTree

KOK = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
WWW = os.path.join(KOK, 'app/src/main/assets/www')
RES = os.path.join(KOK, 'app/src/main/res')

# ---------------------------------------------------------------- ölçme
def olc():
    """Görseldeki hilalin dış ve iç kenarı (alt piksel doğrulukta, yumuşatılmış) ve yazının kutusu."""
    ban = np.asarray(Image.open(os.path.join(WWW, 'img/kizilay-banner.jpg')).convert('RGB')).astype(np.float32)
    kirmizi = ban[..., 0] - np.maximum(ban[..., 1], ban[..., 2])          # kâğıtta 0’a yakın, amblemde yüksek
    m = (kirmizi > 45).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(m, 8)
    buyuk = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA])); x, y, w, h, _a = st[buyuk]
    yumusak = cv2.GaussianBlur(np.where(lab == buyuk, kirmizi, np.minimum(kirmizi, 10)), (0, 0), 0.9)
    from skimage import measure
    cnt = max(measure.find_contours(yumusak, 45.0), key=len)[:, ::-1]     # (x, y), alt piksel
    cy = y + h / 2.0
    ust = int(np.argmin(np.where(cnt[:, 1] < cy, cnt[:, 0], 1e9))); alt = int(np.argmin(np.where(cnt[:, 1] > cy, cnt[:, 0], 1e9)))
    i, j = sorted((ust, alt)); a = cnt[i:j + 1]; b = np.r_[cnt[j:], cnt[:i + 1]]
    dis, ic = (a, b) if a[:, 0].max() > b[:, 0].max() else (b, a)          # dış kenar sağa daha çok uzanır
    def yumusat(P, sigma):
        t = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; k = np.r_[True, np.diff(t) > 1e-6]; P, t = P[k], t[k]
        w = np.ones(len(P)); w[[0, -1]] = 40                                 # uçlar yerinde kalır
        tck, _ = splprep([P[:, 0], P[:, 1]], u=t, w=w, s=len(P) * sigma ** 2, k=3)
        return np.array(splev(np.arange(0, t[-1], 0.1), tck)).T
    dis, ic = yumusat(dis, 0.55), yumusat(ic, 0.55)
    if np.hypot(*(dis[0] - ic[0])) > np.hypot(*(dis[0] - ic[-1])): ic = ic[::-1]   # ikisi de aynı uçtan başlar
    alt_m = (kirmizi > 22).astype(np.uint8); alt_m[:y + h + 12, :] = 0      # yazı: hilalin altı
    ys, xs = np.where(alt_m > 0)
    return dict(ban=ban, kirmizi=kirmizi, dis=dis, ic=ic, hilal=(x, y, x + w, y + h), yazi=(xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))

# ---------------------------------------------------------------- renk
def dogrusal(c): c = np.asarray(c, np.float64) / 255.0; return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def srgb(c): c = np.clip(c, 0, 1); return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)
def yumusak_adim(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def birim(v): return v / np.linalg.norm(v)

MINE = dogrusal([196, 14, 34])        # hilalin rengi: Kızılay kırmızısı (arayüzdeki --kizilay ile aynı aile)
YAZI = dogrusal([108, 16, 26])        # yazının rengi: görseldeki koyu kırmızı
GOLGE = dogrusal([44, 8, 14])

# ---------------------------------------------------------------- çizim
def hilal_ciz(O, S, x0, y0, W, H, ss=2, golge=1.0, oluk=0.0):
    """Hilali ışıklı çizer. S: görsel pikseli başına çıktı pikseli; (x0, y0): çıktının sol üst köşesinin görseldeki yeri.
    Dönen: önceden çarpılmış RGBA (doğrusal renk), (H, W, 4)."""
    s = S * ss; Wr, Hr = W * ss, H * ss
    don = lambda P: (P - [x0, y0]) * s
    dis, ic = don(O['dis']), don(O['ic'])
    M = np.zeros((Hr, Wr), np.uint8); cv2.fillPoly(M, [np.round(np.r_[dis, ic[::-1]] * 256).astype(np.int32)], 255, lineType=cv2.LINE_AA, shift=8)
    m = cv2.GaussianBlur(M.astype(np.float32) / 255.0, (0, 0), 0.5 * s)     # uçlar ve kenar: iplik pürüzü yerine temiz, hafif yuvarlak
    m = yumusak_adim(0.5 - 0.5 / max(1.0, 0.9 * s), 0.5 + 0.5 / max(1.0, 0.9 * s), m)
    yy, xx = np.nonzero(cv2.dilate((m > 0.002).astype(np.uint8), np.ones((5, 5), np.uint8)))
    def uzaklik(P):
        # eğriye gerçek uzaklık (sık örneklenmiş noktalara en yakın komşu): piksele yuvarlanmış kenar yüzeyde çizik gibi görünür
        t = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; q = np.arange(0, t[-1], 0.25)
        K = cKDTree(np.c_[np.interp(q, t, P[:, 0]), np.interp(q, t, P[:, 1])])
        D = np.full((Hr, Wr), 1e4, np.float32); D[yy, xx] = K.query(np.c_[xx + 0.5, yy + 0.5], workers=-1)[0]; return D
    d_dis, d_ic = uzaklik(dis), uzaklik(ic)
    d = np.minimum(d_dis, d_ic); kalin = d_dis + d_ic; T = float(kalin[m > 0.5].max()); u = d_dis / np.maximum(kalin, 1e-3)
    # yükseklik: yuvarlatılmış kenar + hafif kubbe; oluklar görseldeki iplik sıralarını izler (dıştan içe 12 sıra)
    b = 6.0 * s
    h = 0.52 * b * np.sqrt(np.clip(1 - (1 - np.clip(d / b, 0, 1)) ** 2, 0, 1)) + 0.115 * T * (4 * u * (1 - u)) ** 0.85 * np.clip(kalin / T, 0, 1) ** 1.2
    h = cv2.GaussianBlur(np.where(m > 0.002, h, 0).astype(np.float32), (0, 0), 0.6 * s)
    N = 12.0; sira = kalin / N
    g = np.abs(np.sin(np.pi * N * u)) ** 0.8 * yumusak_adim(2.2, 6.0, sira) * yumusak_adim(0.5 * b, 1.5 * b, d)
    hg = h + oluk * 0.060 * (T / N) * g
    def normal(z):
        gy, gx = np.gradient(z); k = 1.0 / np.sqrt(gx * gx + gy * gy + 1.0); return -gx * k, -gy * k, k
    bx, by, bz = normal(hg); cx, cy_, cz = normal(h)
    L = birim(np.array([-0.50, -0.64, 0.58])); V = np.array([0, 0, 1.0]); Hv = birim(L + V)
    nd = bx * L[0] + by * L[1] + bz * L[2]; w = np.clip((nd + 0.30) / 1.30, 0, 1)
    renk = MINE[None, None, :] * (0.20 + 1.02 * w ** 1.35)[..., None]
    renk = renk * (1 - oluk * 0.10 * (1 - g))[..., None]                                   # oluk sırtları bir ton açık: derinlik
    sb = np.clip(bx * Hv[0] + by * Hv[1] + bz * Hv[2], 0, 1) ** 38 * 0.16
    nh = np.clip(cx * Hv[0] + cy_ * Hv[1] + cz * Hv[2], 0, 1); sc = nh ** 90 * 0.80 + nh ** 16 * 0.12
    rx, ry, rz = 2 * cz * cx, 2 * cz * cy_, 2 * cz * cz - 1                   # üst katta yansıma: sol üstte yumuşak ışık kutusu
    E = birim(np.array([-0.30, -0.80, 0.52])); yans = yumusak_adim(0.58, 0.96, rx * E[0] + ry * E[1] + rz * E[2]) * 0.26
    kenar = (1 - cz) ** 3 * 0.30 * np.clip(nd + 0.2, 0, 1)
    isik = (sb + sc + yans + kenar)[..., None] * np.array([1.0, 0.93, 0.90])
    renk = (renk + isik) * (0.70 + 0.30 * yumusak_adim(0, 1.3 * s, d))[..., None]
    # zemine düşen gölge: yakın ve koyu + uzak ve yumuşak
    def kaydir(a, dx, dy): return cv2.warpAffine(a, np.float32([[1, 0, dx], [0, 1, dy]]), (Wr, Hr))
    g1 = cv2.GaussianBlur(kaydir(m, 0.9 * s, 1.7 * s), (0, 0), 1.2 * s) * 0.46
    g2 = cv2.GaussianBlur(kaydir(m, 2.6 * s, 5.6 * s), (0, 0), 5.5 * s) * 0.24
    ga = (1 - (1 - g1) * (1 - g2)) * golge
    a = m + ga * (1 - m)
    rgb = renk * m[..., None] + GOLGE[None, None, :] * (ga * (1 - m))[..., None]
    out = np.dstack([rgb, a]).astype(np.float32)
    return cv2.resize(out, (W, H), interpolation=cv2.INTER_AREA)

def yazi_ciz(O, S, x0, y0, W, H, ss=2):
    """Yazıyı (TÜRK KIZILAY, yıldız, 1868) görseldeki piksellerden büyütür; kenarı keskinleştirir, rengi düzdür."""
    s = S * ss; Wr, Hr = W * ss, H * ss
    x1, y1, x2, y2 = O['yazi']; ban = O['ban']; par = 0.299 * ban[..., 0] + 0.587 * ban[..., 1] + 0.114 * ban[..., 2]
    # yazının saydamlığı parlaklıktan: tam çözünürlüktedir (kırmızı farkı JPEG’de yarım çözünürlüktedir, kenarı dalgalı çıkar)
    par = cv2.bilateralFilter(par.astype(np.float32), 5, 28, 1.6)                # kâğıdın ve baskının dokusu gider, kenar kalır
    a = np.clip((208.0 - par) / (208.0 - 112.0), 0, 1).astype(np.float32)
    maske = np.zeros_like(a); maske[y1 - 3:y2 + 3, x1 - 3:x2 + 3] = 1; a *= maske
    Mt = np.float32([[1 / s, 0, x0 - 0.5 + 0.5 / s], [0, 1 / s, y0 - 0.5 + 0.5 / s]])
    b = cv2.warpAffine(a, Mt, (Wr, Hr), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP)
    b = cv2.GaussianBlur(np.clip(b, 0, 1), (0, 0), 0.38 * s)
    e = 0.30; b = yumusak_adim(0.5 - e, 0.5 + e, b)
    yy = np.linspace(0, 1, Hr, dtype=np.float32)[:, None]
    renk = YAZI[None, None, :] * np.ones((Hr, Wr, 1))
    g1 = cv2.GaussianBlur(cv2.warpAffine(b, np.float32([[1, 0, 0.35 * s], [0, 1, 0.7 * s]]), (Wr, Hr)), (0, 0), 0.7 * s) * 0.30
    al = b + g1 * (1 - b)
    rgb = renk * b[..., None] + GOLGE[None, None, :] * (g1 * (1 - b))[..., None]
    return cv2.resize(np.dstack([rgb, al]).astype(np.float32), (W, H), interpolation=cv2.INTER_AREA)

def ustune(alt, ust):
    """Önceden çarpılmış iki katman: üstteki alttakinin üstüne."""
    return ust + alt * (1 - ust[..., 3:4])

def resim(P, zemin=None):
    """Önceden çarpılmış doğrusal RGBA → Pillow (sRGB). zemin verilirse saydamlık kalmaz."""
    if zemin is not None:
        rgb = P[..., :3] + dogrusal(zemin)[None, None, :] * (1 - P[..., 3:4]); return Image.fromarray((srgb(rgb) * 255 + 0.5).astype(np.uint8), 'RGB')
    a = P[..., 3:4]; rgb = np.where(a > 1e-4, P[..., :3] / np.maximum(a, 1e-4), 0)
    return Image.fromarray(np.dstack([srgb(rgb) * 255 + 0.5, a * 255 + 0.5]).clip(0, 255).astype(np.uint8), 'RGBA')

# ---------------------------------------------------------------- dosyalar
def logo(O, W, H):
    """Bütün amblem (hilal + yazı): içerik tuvali doldurur (önceki dosyayla aynı yerleşim, 8:9)."""
    x1, y1, x2, y2 = O['yazi']; hx1, hy1, hx2, hy2 = O['hilal']
    S = (W - 6) / float(x2 - x1); x0 = x1 - 3 / S; y0 = hy1 - 4 / S
    return ustune(yazi_ciz(O, S, x0, y0, W, H), hilal_ciz(O, S, x0, y0, W, H))

def hilal(O, W, H, pay=(6, 2, 4, 14), **kw):
    """Yalnız hilal. pay: sol, üst, sağ, alt boşluk (W = 520 için piksel)."""
    hx1, hy1, hx2, hy2 = O['hilal']; k = W / 520.0
    S = (W - (pay[0] + pay[2]) * k) / float(hx2 - hx1); x0 = hx1 - pay[0] * k / S; y0 = hy1 - pay[1] * k / S
    return hilal_ciz(O, S, x0, y0, W, H, **kw)

def yaz(O, kok=KOK):
    www = os.path.join(kok, 'app/src/main/assets/www'); res = os.path.join(kok, 'app/src/main/res')
    L = logo(O, 960, 1080)
    resim(L).save(os.path.join(www, 'img/kizilay-logo.webp'), 'WEBP', quality=92, method=6, alpha_quality=100)
    resim(hilal(O, 780, 912)).save(os.path.join(www, 'img/hilal.webp'), 'WEBP', quality=92, method=6, alpha_quality=100)
    resim(logo(O, 571, 642)).save(os.path.join(res, 'drawable-xxhdpi/acilis_logo.webp'), 'WEBP', quality=94, method=6, alpha_quality=100)
    # PDF raporlarının başlığı: başlık şeridinin renginde (pdf-rapor.js › C.kagit) zemin üstünde JPEG (js/pdf-logo.js)
    buf = io.BytesIO(); resim(logo(O, 394, 442), zemin=[252, 253, 254]).save(buf, 'JPEG', quality=90, optimize=True, subsampling=0)
    p = os.path.join(www, 'js/pdf-logo.js'); eski = open(p, encoding='utf-8').read(); bas = eski[:eski.index('*/') + 2]
    open(p, 'w', encoding='utf-8').write(bas + "\n(function (r) { r.PDF_LOGO = { w: 394, h: 442, b64: '" + base64.b64encode(buf.getvalue()).decode() + "' }; })(typeof window !== 'undefined' ? window : globalThis);\n")
    # uygulama simgesi: hilal güvenli alanı doldurur (önceki ölçüler: 432 pikselde 111–330 × 89–343)
    for klasor, n in (('mdpi', 108), ('hdpi', 162), ('xhdpi', 216), ('xxhdpi', 324), ('xxxhdpi', 432)):
        resim(simge_on(O, n)).save(os.path.join(res, 'mipmap-' + klasor, 'ic_launcher_foreground.png'), optimize=True)
    ik = simge_masaustu(O, 512); ik.save(os.path.join(kok, 'masaustu/gorsel/icon.png'), optimize=True)
    ik.save(os.path.join(kok, 'masaustu/gorsel/icon.ico'), sizes=[(16, 16), (20, 20), (24, 24), (32, 32), (40, 40), (48, 48), (64, 64), (128, 128), (256, 256)])

def simge_on(O, n):
    """Android uyarlanır simgenin ön katmanı (108 dp tuval, hilal ortadaki güvenli alanda)."""
    hx1, hy1, hx2, hy2 = O['hilal']; k = n / 432.0; S = 219.0 * k / float(hx2 - hx1)
    return hilal_ciz(O, S, hx1 - 111 * k / S, hy1 - 90 * k / S, n, n, ss=4 if n < 300 else 2, oluk=0.0)

def simge_masaustu(O, n):
    """Windows simgesi: yuvarlak köşeli porselen kare, Kızılay kırmızısı çerçeve, ortada hilal."""
    k = n / 512.0; ss = 2; N = n * ss
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float32); r = 100 * k * ss; kenar = 8 * k * ss
    def kutu(pay, rr):
        dx = np.maximum(np.abs(xx - N / 2 + 0.5) - (N / 2 - pay - rr), 0); dy = np.maximum(np.abs(yy - N / 2 + 0.5) - (N / 2 - pay - rr), 0)
        return np.clip(rr - np.hypot(dx, dy) + 0.5, 0, 1)
    dis, ic = kutu(kenar, r), kutu(kenar + 11 * k * ss, r - 11 * k * ss)
    cer = dogrusal([150, 16, 42])[None, None, :] * (1.15 - 0.45 * (yy / N))[..., None]
    por = (dogrusal([255, 255, 255])[None, None, :] * (1 - yy / N)[..., None] + dogrusal([236, 240, 246])[None, None, :] * (yy / N)[..., None])
    P = np.dstack([cer * dis[..., None], dis]); P = ustune(P, np.dstack([por * ic[..., None], ic]))
    P = cv2.resize(P.astype(np.float32), (n, n), interpolation=cv2.INTER_AREA)
    hx1, hy1, hx2, hy2 = O['hilal']; S = 318.0 * k / float(hx2 - hx1)
    H = hilal_ciz(O, S, hx1 - 104 * k / S, hy1 - 72 * k / S, n, n)
    return resim(ustune(P, H))

if __name__ == '__main__':
    O = olc()
    if len(sys.argv) > 2 and sys.argv[1] == '--onizleme':
        D = sys.argv[2]; os.makedirs(D, exist_ok=True)
        resim(logo(O, 960, 1080)).save(os.path.join(D, 'logo.png')); resim(hilal(O, 780, 912)).save(os.path.join(D, 'hilal.png'))
        simge_masaustu(O, 512).save(os.path.join(D, 'simge.png')); resim(simge_on(O, 432)).save(os.path.join(D, 'on.png'))
    else:
        yaz(O); print('amblem dosyaları yazıldı')
