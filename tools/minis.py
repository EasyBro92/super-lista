# Copias pequeñas (webp, 400 px) de las fotos de recetas para las tarjetas: pesan unas 3 veces menos que la foto grande.
#   python3 tools/minis.py            → hace las que falten
from PIL import Image
import glob, os
os.makedirs("img/recetas/mini", exist_ok=True)
n = b = 0
for f in sorted(glob.glob("img/recetas/*.jpg")):
    out = "img/recetas/mini/" + os.path.basename(f)[:-4] + ".webp"
    if os.path.exists(out): continue
    w = 900 if os.path.basename(f).startswith("inicio-") else 400
    im = Image.open(f).convert("RGB")
    if im.width > w: im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    im.save(out, "WEBP", quality=66, method=6)
    n += 1; b += os.path.getsize(out)
print(n, "minis nuevas,", b // 1024, "KB")
