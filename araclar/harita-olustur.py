#!/usr/bin/env python3
"""Türkiye Geneli haritasının verisini üretir: app/src/main/assets/www/js/harita.js

Kaynak: Natural Earth 1:10m "Admin 1 – States, Provinces" (kamu malı, naturalearthdata.com;
github.com/nvkelso/natural-earth-vector › geojson/ne_10m_admin_1_states_provinces.geojson).
İl sınırları 18 bölge kan merkezine göre birleştirilir (İstanbul iki yakaya ayrılır), ortak sınırlar iki komşuda da
aynı kalacak biçimde sadeleştirilir ve 1000 birim genişliğinde düzleme izdüşürülür. Bölge – il eşlemesi aşağıdadır
(Türk Kızılay bölge kan merkezleri haritasına göre); değişirse yalnız BOLGE sözlüğü düzeltilip betik yeniden çalıştırılır:

    python3 araclar/harita-olustur.py ne_10m_admin_1_states_provinces.geojson
"""
import json, math, sys, os
from collections import defaultdict

IL = {1:'Adana',2:'Adıyaman',3:'Afyonkarahisar',4:'Ağrı',5:'Amasya',6:'Ankara',7:'Antalya',8:'Artvin',9:'Aydın',10:'Balıkesir',11:'Bilecik',12:'Bingöl',13:'Bitlis',14:'Bolu',15:'Burdur',16:'Bursa',
 17:'Çanakkale',18:'Çankırı',19:'Çorum',20:'Denizli',21:'Diyarbakır',22:'Edirne',23:'Elazığ',24:'Erzincan',25:'Erzurum',26:'Eskişehir',27:'Gaziantep',28:'Giresun',29:'Gümüşhane',30:'Hakkâri',
 31:'Hatay',32:'Isparta',33:'Mersin',34:'İstanbul',35:'İzmir',36:'Kars',37:'Kastamonu',38:'Kayseri',39:'Kırklareli',40:'Kırşehir',41:'Kocaeli',42:'Konya',43:'Kütahya',44:'Malatya',45:'Manisa',
 46:'Kahramanmaraş',47:'Mardin',48:'Muğla',49:'Muş',50:'Nevşehir',51:'Niğde',52:'Ordu',53:'Rize',54:'Sakarya',55:'Samsun',56:'Siirt',57:'Sinop',58:'Sivas',59:'Tekirdağ',60:'Tokat',61:'Trabzon',
 62:'Tunceli',63:'Şanlıurfa',64:'Uşak',65:'Van',66:'Yozgat',67:'Zonguldak',68:'Aksaray',69:'Bayburt',70:'Karaman',71:'Kırıkkale',72:'Batman',73:'Şırnak',74:'Bartın',75:'Ardahan',76:'Iğdır',
 77:'Yalova',78:'Karabük',79:'Kilis',80:'Osmaniye',81:'Düzce'}
# bölge kodu (DT.MERKEZLER) → (merkez şehri [boylam, enlem], iller; '34A' İstanbul Avrupa yakası, '34B' Anadolu yakası)
BOLGE = {
 'ABKM':   ((28.87, 41.03), ['34A', 22, 39, 59]),
 'KMBKM':  ((29.22, 40.93), ['34B']),
 'BKBKM':  ((31.16, 40.84), [81, 14, 67, 74, 78, 54, 41]),
 'GMBKM':  ((29.06, 40.19), [16, 10, 17, 77]),
 'BANBKM': ((30.52, 39.78), [26, 11, 43, 3]),
 'EBKM':   ((27.14, 38.42), [35, 45, 9]),
 'GEBKM':  ((29.09, 37.77), [20, 48, 64]),
 'BAKBKM': ((30.70, 36.89), [7, 15, 32]),
 'OABKM':  ((32.85, 39.93), [6, 71, 18, 37, 19, 42, 70]),
 'IABKM':  ((35.49, 38.72), [38, 58, 66, 40, 50, 51, 68]),
 'OKBKM':  ((36.33, 41.29), [55, 57, 5, 60, 52]),
 'DKBKM':  ((39.72, 41.00), [61, 28, 53, 8, 29]),
 'DANBKM': ((41.27, 39.90), [25, 24, 62, 36, 75, 69]),
 'GDBKM':  ((43.38, 38.50), [65, 30, 13, 49, 4, 76]),
 'GABKM':  ((40.22, 37.91), [21, 12, 72, 56, 47, 73]),
 'GBABKM': ((38.31, 38.35), [44, 23, 2]),
 'DAKBKM': ((37.38, 37.07), [27, 79, 63, 46]),
 'OAKBKM': ((35.32, 37.00), [1, 33, 80, 31]),
}
GEN, LON0, LAT0, ENLEM = 1000.0, 25.55, 42.2, 39.0     # düzlem genişliği, sol üst köşe, ölçek enlemi
K = GEN / ((44.95 - LON0) * math.cos(math.radians(ENLEM)))
def izd(lon, lat): return ((lon - LON0) * math.cos(math.radians(ENLEM)) * K, (LAT0 - lat) * K)

def dp(P, tol):
    """Douglas–Peucker; uçlar korunur"""
    if len(P) < 3: return P[:]
    tut = [False] * len(P); tut[0] = tut[-1] = True; yigin = [(0, len(P) - 1)]
    while yigin:
        a, b = yigin.pop(); (x1, y1), (x2, y2) = P[a], P[b]; dx, dy = x2 - x1, y2 - y1; L = dx * dx + dy * dy; en, ei = 0.0, -1
        for i in range(a + 1, b):
            x, y = P[i]
            if L == 0: d = (x - x1) ** 2 + (y - y1) ** 2
            else:
                t = max(0.0, min(1.0, ((x - x1) * dx + (y - y1) * dy) / L)); d = (x - x1 - t * dx) ** 2 + (y - y1 - t * dy) ** 2
            if d > en: en, ei = d, i
        if ei >= 0 and en > tol * tol: tut[ei] = True; yigin += [(a, ei), (ei, b)]
    return [p for p, t in zip(P, tut) if t]
def alan(R): return sum(R[i][0] * R[(i + 1) % len(R)][1] - R[(i + 1) % len(R)][0] * R[i][1] for i in range(len(R))) / 2.0

def olustur(kaynak, tol=1.1, il_tol=1.6, ada=9.0):
    d = json.load(open(kaynak, encoding='utf-8'))
    il2b = {}
    for b, (_, L) in BOLGE.items():
        for k in L: assert k not in il2b, k; il2b[k] = b
    assert len(il2b) == 82, len(il2b)
    halkalar = []    # (bölge, il anahtarı, [(lon, lat)])
    for f in d['features']:
        p = f['properties']
        if p.get('adm0_a3') != 'TUR': continue
        plaka = int(p['iso_3166_2'].split('-')[1]); g = f['geometry']
        polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
        for pl in polys:
            r = [(round(x, 6), round(y, 6)) for x, y in pl[0]]
            if r[0] == r[-1]: r = r[:-1]
            anahtar = plaka
            if plaka == 34: anahtar = '34A' if sum(x for x, _ in r) / len(r) < 29.02 else '34B'
            halkalar.append((il2b[anahtar], anahtar, r))
    assert len({h[1] for h in halkalar}) == 82
    # yönlü kenarlar: (a, b) → (bölge, il)
    kenar = {}
    for b, il, r in halkalar:
        for i in range(len(r)): kenar[(r[i], r[(i + 1) % len(r)])] = (b, il)
    def sinir(esit):   # ikizi yok ya da ikizi başka bölgede (esit=False) / aynı bölgede başka ilde (esit=True)
        S = defaultdict(list)
        for (a, c), (b, il) in kenar.items():
            t = kenar.get((c, a))
            if not esit and (t is None or t[0] != b): S[b].append((a, c, t[0] if t else None))
            if esit and t is not None and t[0] == b and t[1] != il and a < c: S[b].append((a, c, None))
        return S
    # --- bölge dış sınırları: halkalara zincirle
    SB = sinir(False); bolgeler = {}
    for b, E in SB.items():
        basla = defaultdict(list)
        for e in E: basla[e[0]].append(e)
        ring_list = []
        while any(basla.values()):
            a0 = next(k for k, v in basla.items() if v); e = basla[a0].pop(); R = [e]
            while e[1] != a0:
                e = basla[e[1]].pop(); R.append(e)
            ring_list.append(R)
        bolgeler[b] = ring_list
    # --- yaylara böl (komşunun değiştiği köşeler düğümdür), ortak yayı iki tarafta da aynı sadeleştir
    onbellek = {}
    def sade(noktalar, t):
        P = [izd(*p) for p in noktalar]
        ters = noktalar[0] > noktalar[-1]
        anahtar = (tuple(noktalar[::-1]) if ters else tuple(noktalar), t)
        if anahtar not in onbellek: onbellek[anahtar] = dp(P[::-1] if ters else P, t)
        S = onbellek[anahtar]
        return S[::-1] if ters else S
    cikti = {}
    for b, RL in bolgeler.items():
        yollar = []
        for R in RL:
            n = len(R); dugum = [i for i in range(n) if R[i][2] != R[i - 1][2]]
            if not dugum:      # ada: kapalı halka
                P = [izd(*e[0]) for e in R]
                if abs(alan(P)) < ada: continue
                uz = max(range(n), key=lambda i: (P[i][0] - P[0][0]) ** 2 + (P[i][1] - P[0][1]) ** 2)
                S = dp(P[:uz + 1], tol)[:-1] + dp(P[uz:] + [P[0]], tol)[:-1]
                if len(S) >= 3: yollar.append(S)
                continue
            S = []
            for q, i in enumerate(dugum):
                j = dugum[(q + 1) % len(dugum)]; idx = []; k = i
                while True:
                    idx.append(k); k = (k + 1) % n
                    if k == j: break
                nokta = [R[k][0] for k in idx] + [R[idx[-1]][1]]
                S += sade(nokta, tol)[:-1]
            if len(S) >= 3 and abs(alan(S)) >= ada: yollar.append(S)
        yollar.sort(key=lambda S: -abs(alan(S)))
        cikti[b] = yollar
    # --- bölge içi il sınırları (ince çizgi): zincirle ve sadeleştir
    SI = sinir(True); ic = {}
    for b, E in SI.items():
        kom = defaultdict(list)
        for a, c, _ in E: kom[a].append(c); kom[c].append(a)
        kullan = set(); cizgi = []
        def yuru(a, c):
            L = [a, c]; kullan.add((min(a, c), max(a, c)))
            while len(kom[L[-1]]) == 2:
                n2 = [x for x in kom[L[-1]] if x != L[-2]]
                if not n2: break
                k2 = (min(L[-1], n2[0]), max(L[-1], n2[0]))
                if k2 in kullan: break
                kullan.add(k2); L.append(n2[0])
            return L
        for a in [k for k, v in kom.items() if len(v) != 2] + list(kom):
            for c in kom[a]:
                if (min(a, c), max(a, c)) not in kullan: cizgi.append(dp([izd(*p) for p in yuru(a, c)], il_tol))
        ic[b] = cizgi
    return cikti, ic

def yol(S, kapali=True):
    o, px, py = [], None, None
    for i, (x, y) in enumerate(S):
        x, y = int(round(x * 10)), int(round(y * 10))      # onda bir birim
        if i == 0: o.append('M%d %d' % (x, y))
        elif (x, y) != (px, py): o.append('l%d %d' % (x - px, y - py))
        px, py = x, y
    return ''.join(o).replace(' -', '-') + ('z' if kapali else '')

if __name__ == '__main__':
    kaynak = sys.argv[1]
    hedef = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), '..', 'app', 'src', 'main', 'assets', 'www', 'js', 'harita.js')
    B, IC = olustur(kaynak)
    ust = max(y for L in B.values() for S in L for _, y in S)
    veri = {}
    for b, (merkez, iller) in BOLGE.items():
        S = B[b]; A = abs(alan(S[0])); n = len(S[0])
        cx = sum((S[0][i][0] + S[0][(i + 1) % n][0]) * (S[0][i][0] * S[0][(i + 1) % n][1] - S[0][(i + 1) % n][0] * S[0][i][1]) for i in range(n)) / (6 * alan(S[0]))
        cy = sum((S[0][i][1] + S[0][(i + 1) % n][1]) * (S[0][i][0] * S[0][(i + 1) % n][1] - S[0][(i + 1) % n][0] * S[0][i][1]) for i in range(n)) / (6 * alan(S[0]))
        mx, my = izd(*merkez)
        veri[b] = {'d': ''.join(yol(s) for s in S), 'i': ''.join(yol(s, False) for s in IC.get(b, []) if len(s) > 1), 'm': [round(mx, 1), round(my, 1)], 'c': [round(cx, 1), round(cy, 1)], 'a': round(A),
                   'il': [('İstanbul (Avrupa yakası)' if k == '34A' else 'İstanbul (Anadolu yakası)' if k == '34B' else IL[k]) for k in iller]}
    js = ("/* Türkiye Geneli haritası: 18 bölge kan merkezinin sınırları (araclar/harita-olustur.py üretir; elle düzenlenmez).\n"
          " * Kaynak: Natural Earth 1:10m il sınırları (kamu malı). Koordinatlar onda bir birimdir (genişlik %d birim, yükseklik %d).\n"
          " * d: bölgenin dış sınırı · i: bölge içindeki il sınırları · m: merkez şehri · c: ağırlık merkezi · a: alan · il: bölgenin illeri */\n"
          "(function (root) {\n  'use strict';\n  root.DT_HARITA = { gen: %d, yuk: %d, bolge: %s };\n})(typeof window !== 'undefined' ? window : this);\n"
          % (GEN, math.ceil(ust), GEN, math.ceil(ust), json.dumps(veri, ensure_ascii=False, separators=(',', ':'))))
    open(hedef, 'w', encoding='utf-8').write(js)
    print('yazıldı', hedef, len(js.encode('utf-8')), 'bayt ·', sum(len(S) for L in B.values() for S in L), 'köşe ·', sum(len(L) for L in B.values()), 'halka')
