// Busca en Wikimedia Commons fotos libres de cada ingrediente y producto básico para elegirlas a ojo.
//   node tools/ingredientes-fotos.mjs   → deja varias opciones por nombre en out/cand (y candidatas.json con autor y licencia)
// Se lanza desde el workflow «Fotos de recetas» con modo «ingredientes». Las elegidas van en img/ing y data/ingredientes-fotos.json.
import fs from "node:fs/promises";

const UA = "food-photo-picker/1.0 (node fetch)";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const LIBRE = /^(cc0|public domain|pd|cc by(-sa)? [\d.]+|cc by(-sa)?|attribution|gfdl)/i;
const strip = (h) => String(h ?? "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

// De una en una y sin prisa: si el servidor pide calma (429), se espera lo que diga y se sigue más despacio.
const T0 = Date.now(), TOPE = +(process.env.MINUTOS ?? 25) * 6e4; // pasado este tiempo se guarda lo que haya
const fin = () => Date.now() - T0 > TOPE;
const cuenta = {}, avisos = [];
let ritmo = 900;
async function get(u) {
  for (let i = 0; i < 4 && !fin(); i++) {
    const r = await fetch(u, { headers: { "User-Agent": UA } }).catch(() => null);
    const k = `${new URL(u).host} ${r?.status ?? "red"}`; cuenta[k] = (cuenta[k] ?? 0) + 1;
    if (r?.ok) { await wait(ritmo); return r; }
    if (r && ![429, 500, 502, 503].includes(r.status)) return r;
    const pide = +(r?.headers.get("retry-after") ?? 0) || 0;
    if (r?.status === 429) { ritmo = Math.min(ritmo + 400, 6000); avisos.push(pide); }
    await wait(Math.min(180, Math.max(pide, 5 * (i + 1))) * 1000);
  }
  return null;
}
async function api(host, params) {
  const u = new URL(`https://${host}/w/api.php`);
  for (const [k, v] of Object.entries({ format: "json", formatversion: "2", ...params })) u.searchParams.set(k, v);
  const r = await get(u);
  if (!r?.ok) throw new Error(`${host} ${r?.status}`);
  return r.json();
}
function info(page) {
  const ii = page.imageinfo?.[0]; if (!ii?.thumburl) return null;
  const m = ii.extmetadata ?? {}, lic = strip(m.LicenseShortName?.value);
  if (!LIBRE.test(lic) || /nc|nd/i.test(lic.replace(/^cc by(-sa)?/i, ""))) return null;
  return { file: page.title, thumb: ii.thumburl, w: ii.width, h: ii.height, lic, autor: (strip(m.Artist?.value) || "Desconocido").slice(0, 80), pagina: ii.descriptionurl };
}
// La foto principal del artículo de cada nombre en Wikipedia, de 50 en 50.
async function pageImages(host, pares) {
  const out = new Map();
  for (let i = 0; i < pares.length; i += 50) {
    const lote = pares.slice(i, i + 50), d = await api(host, { action: "query", titles: [...new Set(lote.map((x) => x[1]))].join("|"), prop: "pageimages", piprop: "name", pilimit: "50", redirects: "1" }).catch(() => null);
    const va = new Map([...(d?.query?.normalized ?? []), ...(d?.query?.redirects ?? [])].map((x) => [x.from, x.to]));
    const img = new Map((d?.query?.pages ?? []).map((p) => [p.title, p.pageimage]));
    for (const [n, t] of lote) { let x = t; for (let k = 0; k < 4 && va.has(x); k++) x = va.get(x); if (img.get(x)) out.set(n, `File:${img.get(x).replace(/_/g, " ")}`); }
  }
  return out;
}

await fs.mkdir("out/cand", { recursive: true });
const busq = JSON.parse(await fs.readFile("tools/ingredientes-busquedas.json", "utf8"));
const only = process.env.SOLO ? new Set(process.env.SOLO.split("|")) : null;
const todo = Object.entries(busq).map(([n, q], i) => ({ i, n, q })).filter((x) => !only || only.has(x.n));
await fs.mkdir("out/cand", { recursive: true });
const res = [];
const en = await pageImages("en.wikipedia.org", todo.map((x) => [x.n, x.q[0]]));
const es = await pageImages("es.wikipedia.org", todo.filter((x) => !x.n.startsWith("+")).map((x) => [x.n, x.n.replace(/^@/, "")]));
let errs = 0;
// Platos y aparatos: se busca entre varias. Ingredientes: basta la foto del artículo; si no la hay, se busca.
const porNombre = new Map();
for (const { n, q } of todo) {
  const plato = n.startsWith("+"), files = [en.get(n), es.get(n)].filter(Boolean);
  if (plato || n.startsWith("@") || !files.length || q.length > 2) {
    for (const t of q.slice(1)) { // cada búsqueda, corta: Commons solo da las que tienen todas las palabras
      const s = await api("commons.wikimedia.org", { action: "query", list: "search", srsearch: `${t} filetype:bitmap`, srnamespace: "6", srlimit: plato ? "4" : "3" }).catch(() => { errs++; return null; });
      files.push(...(s?.query?.search ?? []).map((x) => x.title));
    }
  }
  porNombre.set(n, [...new Set(files)]);
}
// Autor, licencia y dirección de cada foto, también en lotes.
const datos = new Map();
for (const grande of [true, false]) {
  const t = [...new Set([...porNombre].filter(([n]) => n.startsWith("+") === grande).flatMap(([, f]) => f))];
  for (let i = 0; i < t.length; i += 50) {
    const d = await api("commons.wikimedia.org", { action: "query", titles: t.slice(i, i + 50).join("|"), prop: "imageinfo", iiprop: "url|extmetadata|size", iiurlwidth: grande ? 960 : 330 }).catch(() => { errs++; return null; });
    for (const p of d?.query?.pages ?? []) { const x = info(p); if (x) datos.set(`${grande}${p.title}`, x); }
  }
}
console.log(`${datos.size} fotos libres, ${Math.round((Date.now() - T0) / 1000)} s`, JSON.stringify(cuenta), JSON.stringify(avisos));
for (const { i, n } of todo) {
  const c = porNombre.get(n).map((f) => datos.get(`${n.startsWith("+")}${f}`)).filter(Boolean);
  for (const [j, x] of c.entries()) {
    const r = await get(x.thumb);
    if (r?.ok) { x.local = `${i}-${j}.${/\.png/i.test(x.thumb) ? "png" : "jpg"}`; await fs.writeFile(`out/cand/${x.local}`, Buffer.from(await r.arrayBuffer())); }
    else errs++;
  }
  res.push({ i, n, c });
}
await fs.writeFile("out/cand/candidatas.json", JSON.stringify(res, null, 1));

console.log(`${res.reduce((s, r) => s + r.c.filter((x) => x.local).length, 0)} fotos de ${res.length} nombres, ${errs} fallos`, JSON.stringify(cuenta), JSON.stringify(avisos), `${Math.round((Date.now() - T0) / 1000)} s`);
