# Recorta en vertical las fotos de las tarjetas de Inicio (bajadas en grande por tools/inicio-fotos.mjs) y las deja en
# img/recetas/inicio-*.jpg y en su copia webp. Uso: python3 tools/inicio.py CARPETA
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image, ImageFilter
from realce import realce
import json

# Qué parte de cada foto se ve: centro horizontal, centro vertical y aumento.
CORTE = {"lista": (0.24, 0.5, 1), "recetas": (0.5, 0.5, 1), "menu": (0.5, 0.5, 1), "en-casa": (0.5, 0.5, 1), "compras": (0.5, 0.5, 1), "comunidad": (0.26, 0.5, 1)}
W, H = 900, 1058
d = json.load(open("data/recetas-fotos.json", encoding="utf8"))
for k, (cx, cy, z) in CORTE.items():
    src = f"{sys.argv[1]}/inicio-{k}.jpg"
    if not os.path.exists(src): print("falta", src); continue
    im = Image.open(src).convert("RGB")
    w = min(im.width, im.height * W / H) / z; h = w * H / W
    x = min(max(im.width * cx - w / 2, 0), im.width - w); y = min(max(im.height * cy - h / 2, 0), im.height - h)
    im = im.crop((round(x), round(y), round(x + w), round(y + h)))
    if im.width > W: im = im.resize((W, H), Image.LANCZOS)
    # La del carro solo existe en pequeño: se agranda aquí con cuidado, que queda mejor que si la estira el móvil.
    if im.width < 640: im = im.resize((im.width * 2, im.height * 2), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.6, 70, 2))
    im = realce(im); f = f"img/recetas/inicio-{k}.jpg"
    im.save(f, "JPEG", quality=74, optimize=True, progressive=True)
    im.save(f"img/recetas/mini/inicio-{k}.webp", "WEBP", quality=62, method=6)
    for x in d.values():
        if x["img"] == f: x["realce"] = 1
    print(k, im.size, os.path.getsize(f) // 1024, os.path.getsize(f"img/recetas/mini/inicio-{k}.webp") // 1024, "KB")
json.dump(d, open("data/recetas-fotos.json", "w", encoding="utf8"), ensure_ascii=False, indent=1)
