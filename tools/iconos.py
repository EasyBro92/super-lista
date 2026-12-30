# Dibujos 3D (Fluent Emoji de Microsoft, licencia MIT) para los emojis que usa la app, en img/emo.
# Así se ven igual en todos los móviles, también en los antiguos, donde los emojis nuevos salen como un cuadro vacío.
#   npm pack @lobehub/fluent-emoji-3d && tar xzf … && python3 tools/iconos.py package/assets
import glob, json, os, re, sys
from PIL import Image
src = sys.argv[1]
NO = set("→✓☆★⬇⬆↻✎✕↺↩↑↓▢☐□↗←")  # signos que van como texto
rx = re.compile(r"[\U0001F1E6-\U0001FAFF\u2190-\u21FF\u2300-\u27BF\u2B00-\u2BFF](?:\uFE0F|\u200D[\u2640\u2642\u2695\u2764\U0001F300-\U0001FAFF]|[\U0001F3FB-\U0001F3FF])*")
flag = re.compile(r"[\U0001F1E6-\U0001F1FF]{2}")
txt = open("index.html").read() + "".join(open(f).read() for f in glob.glob("js/*.js") if "qrcode" not in f and "imagenes" not in f) + open("data/recetas.json").read()
txt += "🥦🧄🥚🦞🐙🐰🐄🦴🥃🫗🍾🧻🪒🪥🧼🧹🧺🪣🗑️🛁🐱🐶🐾👶🍼🚼🫖🍵🥤🧋🥮🍡🍥🥠🧇🍿🧈🫔🌰🍒🍑🥥🥬🫛🥯🌾🍏"
found = set(flag.findall(txt)) | {e for e in rx.findall(flag.sub(" ", txt)) if e not in NO}
os.makedirs("img/emo", exist_ok=True)
SWAP = {"👥": "👫", "👤": "🙂"}  # las siluetas negras no se ven en modo oscuro
ok, no = [], []
for e in sorted(found):
    cps = [f"{ord(c):x}" for c in SWAP.get(e, e)]
    base = [c for c in cps if c != "fe0f"]
    for name in ("-".join(cps), "-".join(base), "-".join(base) + "-fe0f"):
        p = f"{src}/{name}.webp"
        if os.path.exists(p): break
    else: no.append(e); continue
    out = "-".join(f"{ord(c):x}" for c in e if c != "\uFE0F")
    Image.open(p).convert("RGBA").resize((144, 144), Image.LANCZOS).save(f"img/emo/{out}.webp", "WEBP", quality=80, method=6)
    ok.append(out)
ok = sorted(set(ok))
print(len(ok), "dibujos,", sum(os.path.getsize(f"img/emo/{o}.webp") for o in ok) // 1024, "KB; sin dibujo:", " ".join(no))
s = open("js/imagenes.js").read()
s = re.sub(r'const EMO = "[^"]*"', 'const EMO = "' + " ".join(ok) + '"', s)
open("js/imagenes.js", "w").write(s)
