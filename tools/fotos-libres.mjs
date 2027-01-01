// Busca fotos libres más vistosas que las de Wikimedia para elegirlas a ojo. Usa Open Images, el catálogo abierto de Google con
// unos 9 millones de fotos de Flickr con licencia CC BY, su autor y su título; se busca en los títulos.
//   node tools/fotos-libres.mjs   → deja varias opciones por nombre en out/cand (y candidatas.json con autor y licencia)
// Se lanza desde el workflow «Fotos de recetas» con modo «libres». Nombres y búsquedas: tools/libres-busquedas.json
// («+Plato» receta, «#Sección» pasillo de la lista, «=Algo» otras). En una búsqueda tienen que salir todas las palabras; «-palabra» la quita.
// SOLO_CONTAR=1 enseña cuántas hay de cada una sin bajarlas.
import fs from "node:fs/promises";

const CSV = "https://storage.googleapis.com/openimages/2018_04/image_ids_and_rotation.csv";
const UA = "food-photo-picker/1.0 (node fetch)", POR = +(process.env.POR ?? 18), TROZOS = 8;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const raiz = (w) => new RegExp(`(^|[^a-zñáéíóú])${esc(w.replace(/s$/, ""))}`);

const busq = Object.entries(JSON.parse(await fs.readFile("tools/libres-busquedas.json", "utf8"))).map(([n, qs], i) => ({
  i, n, qs: qs.map((q) => { const p = q.toLowerCase().split(/\s+/); return { si: p.filter((w) => w[0] !== "-").map(raiz), no: p.filter((w) => w[0] === "-").map((w) => raiz(w.slice(1))), c: [] }; }),
}));
const todas = busq.flatMap((b) => b.qs);
// Criba rápida de la fila entera antes de mirarla bien: la palabra más larga de cada búsqueda.
const criba = new RegExp([...new Set(Object.values(JSON.parse(await fs.readFile("tools/libres-busquedas.json", "utf8"))).flat().map((q) => esc(q.toLowerCase().split(/\s+/).filter((w) => w[0] !== "-").sort((a, b) => b.length - a.length)[0].replace(/s$/, ""))))].join("|"), "i");

// Una fila del CSV (los títulos con comas van entre comillas).
function campos(l) {
  const out = []; let s = "", q = false;
  for (let k = 0; k < l.length; k++) {
    const ch = l[k];
    if (q) { if (ch === '"') { if (l[k + 1] === '"') { s += ch; k++; } else q = false; } else s += ch; }
    else if (ch === '"') q = true; else if (ch === ",") { out.push(s); s = ""; } else s += ch;
  }
  out.push(s); return out;
}
let filas = 0;
function fila(l) {
  filas++; if (!criba.test(l)) return;
  const c = campos(l); if (c.length !== 12 || !/^[0-9a-f]{16}$/.test(c[0])) return;
  const t = c[7].toLowerCase(); if (!t || t.length > 110) return;
  for (const q of todas) if (q.si.every((r) => r.test(t)) && !q.no.some((r) => r.test(t))) q.c.push({ url: c[10] || c[2], pagina: c[3], lic: c[4], autor: c[6], titulo: c[7], peso: +c[8] || 0, giro: +c[11] || 0 });
}
async function trozo(a, b) {
  const r = await fetch(CSV, { headers: { Range: `bytes=${a}-${b}`, "User-Agent": UA } });
  if (r.status !== 206) throw new Error(`catálogo: ${r.status}`);
  const dec = new TextDecoder(); let resto = "", primera = a > 0;
  for await (const x of r.body) {
    const l = (resto + dec.decode(x, { stream: true })).split("\n"); resto = l.pop();
    if (primera && l.length) { l.shift(); primera = false; }
    for (const y of l) fila(y);
  }
}
const largo = +(await fetch(CSV, { method: "HEAD" })).headers.get("content-length"), paso = Math.ceil(largo / TROZOS);
await Promise.all(Array.from({ length: TROZOS }, (_, i) => trozo(i * paso, Math.min((i + 1) * paso, largo) - 1)));
console.log(`${filas} fotos en el catálogo`);

// De cada nombre, hasta POR fotos: primero las de más calidad (pesan más), una por autor.
const res = busq.map(({ i, n, qs }) => {
  const vistos = new Set(), c = [];
  for (const q of qs) for (const x of q.c.sort((a, b) => Math.min(b.peso, 3e6) - Math.min(a.peso, 3e6))) {
    if (c.length >= POR) break;
    if (vistos.has(x.autor) || !/^https?:\/\/creativecommons\.org\/licenses\/by\/2\.0/.test(x.lic)) continue;
    vistos.add(x.autor); c.push({ local: `${i}-${c.length}.jpg`, file: x.pagina, pagina: x.pagina, titulo: x.titulo, autor: (x.autor || "Desconocido").slice(0, 80), lic: "CC BY 2.0", giro: x.giro, url: x.url });
  }
  return { i, n, c, hay: qs.map((q) => q.c.length) };
});
if (process.env.SOLO_CONTAR) { for (const r of res) console.log(r.n, r.hay.join("+"), "→", r.c.length); process.exit(); }

await fs.mkdir("out/cand", { recursive: true });
const cuenta = {}, cola = res.flatMap((r) => r.c);
async function obrero() {
  for (let x; (x = cola.shift());) for (let k = 0; k < 2; k++) {
    const r = await fetch(x.url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(20000) }).catch(() => null);
    const e = r?.status ?? "red"; cuenta[e] = (cuenta[e] ?? 0) + 1;
    if (r?.ok && /image/.test(r.headers.get("content-type") ?? "")) { await fs.writeFile(`out/cand/${x.local}`, Buffer.from(await r.arrayBuffer())); x.ok = true; break; }
    if (r && ![429, 500, 502, 503].includes(r.status)) break;
    await wait(4000);
  }
}
await Promise.all(Array.from({ length: 6 }, obrero));
for (const r of res) { r.c = r.c.filter((x) => x.ok); for (const x of r.c) delete x.ok; }
await fs.writeFile("out/cand/candidatas.json", JSON.stringify(res, null, 1));
console.log(`${res.reduce((s, r) => s + r.c.length, 0)} fotos de ${res.length} nombres`, JSON.stringify(cuenta), "sin foto:", res.filter((r) => !r.c.length).map((r) => r.n).join(", "));
