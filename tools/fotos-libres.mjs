// Busca fotos libres más vistosas que las de Wikimedia en Openverse (Flickr, StockSnap, Rawpixel…), para elegirlas a ojo.
//   node tools/fotos-libres.mjs   → deja varias opciones por nombre en out/cand (y candidatas.json con autor y licencia)
// Se lanza desde el workflow «Fotos de recetas» con modo «libres». Nombres y búsquedas: tools/libres-busquedas.json
// («+Plato» receta, «#Sección» pasillo de la lista, «=Algo» otras). Sin clave, Openverse deja 20 peticiones por minuto y 200 al día.
import fs from "node:fs/promises";

const UA = "food-photo-picker/1.0 (node fetch)", POR = +(process.env.POR ?? 6), TOPE = Date.now() + 30 * 6e4;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const cuenta = {};
async function get(u, pausa) {
  for (let i = 0; i < 3 && Date.now() < TOPE; i++) {
    const r = await fetch(u, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(30000) }).catch(() => null);
    const k = `${new URL(u).host} ${r?.status ?? "red"}`; cuenta[k] = (cuenta[k] ?? 0) + 1;
    await wait(pausa);
    if (r?.ok) return r;
    if (r && ![429, 500, 502, 503].includes(r.status)) return null;
    await wait(Math.min(120, Math.max(+(r?.headers.get("retry-after") ?? 0) || 0, 8 * (i + 1))) * 1000);
  }
  return null;
}
const NOMBRE = { by: "CC BY", "by-sa": "CC BY-SA", cc0: "CC0", pdm: "Dominio público" };
// Flickr guarda cada foto en varios tamaños: con 640 px basta.
const medida = (x) => x.source === "flickr" ? x.url.replace(/(_[a-z])?\.jpg$/, "_z.jpg") : x.url;

await fs.mkdir("out/cand", { recursive: true });
const todo = Object.entries(JSON.parse(await fs.readFile("tools/libres-busquedas.json", "utf8"))), res = [];
for (const [i, [n, qs]] of todo.entries()) {
  const c = [], vistos = new Set();
  for (const q of qs) {
    const u = new URL("https://api.openverse.org/v1/images/");
    for (const [k, v] of Object.entries({ q, license: "by,by-sa,cc0,pdm", extension: "jpg", page_size: "20", mature: "false" })) u.searchParams.set(k, v);
    const d = await get(u, 3300).then((r) => r?.json()).catch(() => null);
    const buenas = (d?.results ?? []).filter((x) => x.url && (x.width ?? 999) >= 600 && (x.height ?? 999) >= 400 && !vistos.has(x.creator + x.title) && vistos.add(x.creator + x.title));
    for (const x of buenas.slice(0, POR)) {
      const r = (await get(medida(x), 250)) ?? (x.source === "flickr" ? await get(x.url, 250) : null);
      if (!r) continue;
      const local = `${i}-${c.length}.jpg`; await fs.writeFile(`out/cand/${local}`, Buffer.from(await r.arrayBuffer()));
      c.push({ local, file: x.foreign_landing_url, pagina: x.foreign_landing_url, titulo: x.title, autor: (x.creator || "Desconocido").slice(0, 80), lic: `${NOMBRE[x.license] ?? x.license}${/^by/.test(x.license) ? ` ${x.license_version}` : ""}`, w: x.width, h: x.height, sitio: x.source });
    }
  }
  res.push({ i, n, c });
}
await fs.writeFile("out/cand/candidatas.json", JSON.stringify(res, null, 1));
console.log(`${res.reduce((s, r) => s + r.c.length, 0)} fotos de ${res.length} nombres`, JSON.stringify(cuenta), "sin foto:", res.filter((r) => !r.c.length).map((r) => r.n).join(", "));
