# Da más vida a las fotos de recetas: luz, contraste y color, sin cambiar lo que se ve. Cada foto se toca una sola vez
# (la lista de las ya hechas está en data/recetas-fotos.json, campo «realce»). Uso: python3 tools/realce.py [--todas-a CARPETA]
import json, os, sys
from PIL import Image, ImageEnhance, ImageStat


def realce(im):
    im = im.convert("RGB")
    # 1. Dominante de color (amarillo de bombilla, azul de flash): se corrige solo en parte, para no dejar fría la comida.
    r, g, b = ImageStat.Stat(im).mean
    m = (r + g + b) / 3
    k = [1 + 0.28 * (m / max(c, 1) - 1) for c in (r, g, b)]
    k = [min(1.12, max(0.9, x)) for x in k]
    im = Image.merge("RGB", [c.point(lambda v, f=f: min(255, round(v * f))) for c, f in zip(im.split(), k)])
    # 2. Negros y blancos de verdad, estirando la luz como mucho un poco.
    h = im.convert("L").histogram(); n = sum(h)
    def corte(p):
        a = 0
        for i, x in enumerate(h):
            a += x
            if a >= n * p: return i
        return 255
    lo, hi = min(corte(0.003), 16), max(corte(0.995), 205)
    im = im.point(lambda v: max(0, min(255, round((v - lo) * 255 / max(1, hi - lo)))))
    # 3. Claridad: las oscuras suben (curva suave), las claras se quedan como están.
    med = ImageStat.Stat(im.convert("L")).median[0]
    import math
    gam = math.log(0.47) / math.log(max(0.05, min(0.95, med / 255)))
    gam = min(1, max(0.7, 1 + (gam - 1) * 0.75))
    im = im.point(lambda v: round(255 * (v / 255) ** gam))
    # 4. Un poco más de color; a las que ya van cargadas, menos.
    s = ImageStat.Stat(im.convert("HSV").split()[1]).mean[0]
    im = ImageEnhance.Color(im).enhance(1.22 if s < 95 else 1.12 if s < 140 else 1.0)
    return ImageEnhance.Contrast(im).enhance(1.02)


if __name__ == "__main__":
    f = "data/recetas-fotos.json"
    d = json.load(open(f, encoding="utf8"))
    out = sys.argv[sys.argv.index("--todas-a") + 1] if "--todas-a" in sys.argv else None
    n = 0
    for x in d.values():
        if x.get("realce") and not out: continue
        im = realce(Image.open(x["img"]))
        if out:
            im.save(os.path.join(out, os.path.basename(x["img"])), "JPEG", quality=80); continue
        im.save(x["img"], "JPEG", quality=78, optimize=True, progressive=True); x["realce"] = 1; n += 1
        m = x["img"].replace("img/recetas/", "img/recetas/mini/").replace(".jpg", ".webp")
        if os.path.exists(m): os.remove(m)  # tools/minis.py la vuelve a hacer
    if not out:
        json.dump(d, open(f, "w", encoding="utf8"), ensure_ascii=False, indent=1)
        print(n, "fotos con realce")
