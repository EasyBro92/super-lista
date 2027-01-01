// Reparte los productos con precio de todos los súpers en archivos pequeños por palabra (data/alt/xxx.json) para que
// la ficha de un producto («Hay uno más barato») no tenga que bajar los catálogos enteros. Lo hace «Publicar web»
// justo antes de subir la web; no se guarda en el repositorio.
//   node tools/repartir.mjs [carpeta de la web]
import fs from "node:fs/promises";
import path from "node:path";
import { tokens } from "../js/parser.js";
const altKey = (word) => word.slice(0, 4).replace(/[^a-z0-9]/g, "_"); // igual que en js/datos.js

const VACIAS = new Set(["con", "sin", "en", "a", "que"]); // palabras por las que nunca empieza un producto
const root = process.argv[2] ?? ".";
const meta = JSON.parse(await fs.readFile(path.join(root, "data/meta.json"), "utf8"));
const out = new Map();
let total = 0;
for (const [s, m] of Object.entries(meta.stores)) {
  if (!m.prices) continue;
  for (const p of JSON.parse(await fs.readFile(path.join(root, `data/stores/${s}.json`), "utf8"))) {
    if (p.p == null) continue;
    total++;
    for (const k of new Set(tokens(p.n).filter((t) => !VACIAS.has(t)).slice(0, 3).map(altKey))) {
      if (!out.has(k)) out.set(k, {});
      (out.get(k)[s] ??= []).push(p);
    }
  }
}
const dir = path.join(root, "data/alt");
await fs.rm(dir, { recursive: true, force: true });
await fs.mkdir(dir, { recursive: true });
let bytes = 0, max = ["", 0];
for (const [k, v] of out) {
  const t = JSON.stringify(v); bytes += t.length;
  if (t.length > max[1]) max = [k, t.length];
  await fs.writeFile(path.join(dir, `${k}.json`), t);
}
await fs.writeFile(path.join(dir, "index.json"), JSON.stringify([...out.keys()].sort()));
if (total < 1000) { console.error(`Solo ${total} productos con precio: algo va mal`); process.exit(1); }
console.log(`${total} productos en ${out.size} archivos, ${(bytes / 1e6).toFixed(1)} MB; el mayor, ${max[0]} (${Math.round(max[1] / 1024)} KB)`);
