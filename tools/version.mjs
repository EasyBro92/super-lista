// Pone en sw.js una huella de los archivos de la app, para que los móviles sepan cuándo hay algo nuevo que bajar.
// Antes comprueba que no falta nada en la lista de sw.js. Lo hace «Publicar web»; no hay que tocar VERSION a mano.
//   node tools/version.mjs          → comprueba y cambia sw.js
//   node tools/version.mjs --mirar  → solo comprueba
import fs from "node:fs/promises";
import crypto from "node:crypto";

let sw = await fs.readFile("sw.js", "utf8");
// Las fotos de la app se quedan guardadas en el móvil: si alguna cambia, cambia el nombre del sitio donde se guardan y se bajan otra vez.
const hf = crypto.createHash("sha1");
for (const d of ["img/recetas", "img/recetas/mini", "img/ing", "img/emo"]) for (const f of (await fs.readdir(d, { withFileTypes: true })).filter((x) => x.isFile()).map((x) => `${d}/${x.name}`).sort()) hf.update(f).update(await fs.readFile(f));
sw = sw.replace(/IMG = "img-[^"]*"/, `IMG = "img-${hf.digest("hex").slice(0, 8)}"`);
const list = (name) => { const m = sw.match(new RegExp(`const ${name} = (\\[[\\s\\S]*?\\]);`)); return Function(`return ${m[1]}`)(); };
const core = list("CORE"), extra = list("EXTRA"), bad = [];
const h = crypto.createHash("sha1").update(sw.replace(/const VERSION = "[^"]*"/, ""));
for (const f of [...core, ...extra]) {
  const b = await fs.readFile(f).catch(() => null);
  if (b) h.update(f).update(b); else bad.push(`${f} está en sw.js y no existe`);
}
// Todo el código que carga la app tiene que estar en la lista: si no, sin cobertura no abriría.
const all = new Set([...core, ...extra]);
for (const f of (await fs.readdir("js")).map((x) => `js/${x}`)) {
  if (!all.has(f)) bad.push(`${f} no está en sw.js`);
  for (const [, m] of (await fs.readFile(f, "utf8")).matchAll(/from "\.\/([\w.-]+)"/g)) if (!core.includes(`js/${m}`)) bad.push(`js/${m} (lo usa ${f}) no está en sw.js`);
}
const html = await fs.readFile("index.html", "utf8");
for (const [, f] of html.matchAll(/(?:href|src)="((?:js|fonts|img|icons)\/[^"]+|styles\.css|manifest\.webmanifest)"/g)) if (!(await fs.stat(f).catch(() => null))) bad.push(`index.html pide ${f}, que no existe`);
// Cada foto de receta con su copia pequeña, y cada foto de ingrediente en su sitio.
const fotos = JSON.parse(await fs.readFile("data/recetas-fotos.json", "utf8"));
for (const { img } of Object.values(fotos)) for (const f of [img, img.replace(/^img\/recetas\/(.+)\.jpg$/, "img/recetas/mini/$1.webp")]) if (!(await fs.stat(f).catch(() => null))) bad.push(`falta ${f}`);
const ing = JSON.parse(await fs.readFile("data/ingredientes-fotos.json", "utf8").catch(() => "{}"));
for (const [n, x] of Object.entries(ing)) if (!(await fs.stat(x.img).catch(() => null))) bad.push(`falta ${x.img} (${n})`);
if (bad.length) { console.error([...new Set(bad)].join("\n")); process.exit(1); }
const v = h.digest("hex").slice(0, 10);
if (!process.argv.includes("--mirar")) await fs.writeFile("sw.js", sw.replace(/const VERSION = "[^"]*"/, `const VERSION = "${v}"`));
console.log(`Versión ${v}: ${core.length + extra.length} archivos, todo en su sitio`);
