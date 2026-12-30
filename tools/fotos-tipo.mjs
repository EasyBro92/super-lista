// Una foto de muestra para cada producto básico o ingrediente («Fresas», «Harina»), sacada de los catálogos de los súpers.
// La app la enseña cuando el súper de la lista no tiene ese producto en su catálogo, en vez de un dibujo.
//   node tools/fotos-tipo.mjs            → js/tipo.js (mantiene las ya elegidas que sigan en venta y cambia las demás)
//   node tools/fotos-tipo.mjs --todas    → vuelve a elegirlas todas
// Se prefieren productos sin marca o de marcas que están en todas partes; las marcas de la casa, solo si no hay otra cosa.
import fs from "node:fs/promises";
import { indexCatalog, search, tokens, norm, guess } from "../js/parser.js";
import { BASICS } from "../js/basics.js";

const FIJAS = JSON.parse(await fs.readFile("tools/fotos-tipo.json", "utf8")); // elegidas a mano: nombre → texto que buscar, o "" si es mejor el dibujo
const CASA = /\b(hacendado|deliplus|bosque verde|compy|auchan|alcampo|producto economico|cosmia|ifa|eliges|sabe|unnia|gadis|alipende|ahorramas|el corte ingles|special line|aliada|hipercor|la despensa|veckia|eroski|seleqtia|dia|consum|carrefour)\b/;
const PEGA = /\b(pack|sabor|infantil|bebe|mini|light|sin gluten|ecologic[oa]s?|bio|gourmet)\b/;
const FRESCO = new Set(["Frutas y verduras", "Carne", "Pescado"]);
const ORDEN = ["mercadona", "elcorteingles", "gadis", "ahorramas", "alcampo"];

const recetas = JSON.parse(await fs.readFile("data/recetas.json", "utf8"));
const nombres = new Map(); for (const n of [...Object.values(BASICS).flat(), ...recetas.flatMap((r) => r.i.map((x) => x[0]))]) { const k = tokens(n).join(" "); if (!nombres.has(k)) nombres.set(k, n); }
const cat = {}, vivas = new Set();
for (const s of ORDEN) { cat[s] = indexCatalog(JSON.parse(await fs.readFile(`data/stores/${s}.json`, "utf8")), s); for (const p of cat[s]) if (p.img) vivas.add(p.img); }
const corta = (u) => u.replace(/^https:\/\/prod-mercadona\.imgix\.net\/images\/(\w+)\.jpg\?.*$/, "$1");
const larga = (u) => (/^\w+$/.test(u) ? `https://prod-mercadona.imgix.net/images/${u}.jpg?fit=crop&h=300&w=300` : u);

function elegir(n) {
  const fija = FIJAS[n]; if (fija === "") return null;
  const q = fija ?? n, t = tokens(q), c = guess(n).cat; let mejor = null;
  for (const [k, s] of ORDEN.entries()) for (const [r, p] of search(cat[s], q, 40).entries()) {
    if (!p.img) continue;
    const at = p._t.indexOf(t[0]); if (at < 0 || at > 1 || !t.every((w) => p._t.includes(w))) continue;
    const nn = norm(`${p.n} ${p.b ?? ""}`);
    const nota = (fija ? 0 : (CASA.test(nn) ? 30 : 0) + (p.c === c ? 0 : 12) + (FRESCO.has(c) && p.b ? 14 : 0)) + at * 8 + (p._t.length - t.length) * 1.5 + (PEGA.test(nn) ? 8 : 0) + r * 0.4 + k * 4;
    if (!mejor || nota < mejor.nota) mejor = { nota, p, s };
  }
  return mejor;
}
const antes = process.argv.includes("--todas") ? {} : (await import("../js/tipo.js").catch(() => ({ TIPO: {} }))).TIPO;
const out = {}, info = {}; let nuevas = 0;
for (const n of [...nombres.values()].sort((a, b) => a.localeCompare(b, "es"))) {
  if (antes[n] && vivas.has(larga(antes[n]))) { out[n] = antes[n]; continue; }
  const m = elegir(n); if (!m) continue;
  out[n] = corta(m.p.img); info[n] = `${m.p.n} · ${m.s}`; nuevas++;
}
await fs.writeFile("js/tipo.js", `// Foto de muestra de cada producto básico (lo escribe tools/fotos-tipo.mjs): si no es una dirección, es una foto de Mercadona.\nexport const TIPO = ${JSON.stringify(out, null, 0).replace(/","/g, '",\n"')};\n`);
console.log(`${Object.keys(out).length} de ${nombres.size} con foto, ${nuevas} nuevas`);
if (process.argv.includes("--ver")) for (const [n, x] of Object.entries(info)) console.log(`${n} → ${x}`);
