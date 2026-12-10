"""Derlenen .exe dosyalarının Windows'tan yönetici izni istemediğini denetler.

Her .exe'nin içindeki uygulama bildiriminde (manifest) requestedExecutionLevel aranır:
asInvoker = programı çalıştıran kullanıcının yetkisiyle çalışır, yönetici onayı (UAC) çıkmaz.
requireAdministrator / highestAvailable bulunursa derleme durdurulur.
"""
import glob
import os
import re
import sys

dist = sys.argv[1] if len(sys.argv) > 1 else "dist"
dosyalar = sorted(glob.glob(os.path.join(dist, "*.exe")) + glob.glob(os.path.join(dist, "win-unpacked", "*.exe")))
if not dosyalar:
    print("exe bulunamadı:", dist)
    sys.exit(1)
hata = False
for f in dosyalar:
    with open(f, "rb") as fp:
        veri = fp.read()
    seviyeler = sorted(set(m.decode() for m in re.findall(rb'requestedExecutionLevel\s+level=["\'](\w+)["\']', veri)))
    boyut = os.path.getsize(f) / 1048576
    # bildirimi olmayan exe de kullanıcı yetkisiyle çalışır; kurulum dosyalarında bildirim şart
    kurulum = re.search(r"Kurulum|Tasinabilir", os.path.basename(f)) is not None
    durum = "TAMAM" if seviyeler == ["asInvoker"] or (not seviyeler and not kurulum) else "SORUN"
    if durum != "TAMAM":
        hata = True
    print(f"{durum}  {os.path.basename(f)}  ({boyut:.1f} MB)  izin: {', '.join(seviyeler) or 'bildirim yok'}")
sys.exit(1 if hata else 0)
