// Busca en Wikimedia Commons fotos libres de cada ingrediente y producto básico para elegirlas a ojo.
//   node tools/ingredientes-fotos.mjs   → deja varias opciones por nombre en out/cand (y candidatas.json con autor y licencia)
// Se lanza desde el workflow «Fotos de recetas» con modo «ingredientes». Las elegidas van en img/ing y data/ingredientes-fotos.json.
import fs from "node:fs/promises";

const UA = "food-photo-picker/1.0 (node fetch)";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const LIBRE = /^(cc0|public domain|pd|cc by(-sa)? [\d.]+|cc by(-sa)?|attribution|gfdl)/i;
const strip = (h) => String(h ?? "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

// Si el servidor pide calma (429), se espera lo que diga y todas las descargas van más despacio.
const T0 = Date.now(), TOPE = +(process.env.MINUTOS ?? 12) * 6e4; // pasado este tiempo se guarda lo que haya
const fin = () => Date.now() - T0 > TOPE;
const cuenta = {};
let calma = 0, ritmo = 80;
async function get(u) {
  for (let i = 0; i < 4 && !fin(); i++) {
    while (Date.now() < calma) await wait(calma - Date.now() + 20);
    const r = await fetch(u, { headers: { "User-Agent": UA } }).catch(() => null);
    const k = r?.status ?? "red"; cuenta[k] = (cuenta[k] ?? 0) + 1;
    if (r?.ok) { await wait(ritmo); return r; }
    if (r && ![429, 500, 502, 503].includes(r.status)) return r;
    if (r?.status === 429) { ritmo = Math.min(ritmo + 60, 700); calma = Date.now() + Math.min(20, +(r.headers.get("retry-after") ?? 0) || 3) * 1000; }
    await wait(700 * (i + 1));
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
async function pageImage(host, title) {
  const d = await api(host, { action: "query", titles: title, prop: "pageimages", piprop: "name", redirects: "1" });
  const n = d.query?.pages?.[0]?.pageimage;
  return n ? `File:${n.replace(/_/g, " ")}` : null;
}

await fs.mkdir("out/cand", { recursive: true });
// De paso: qué hosts de fotos de las tiendas dejan guardarlas en el móvil (CORS) y cuánto pesan a distintos tamaños.
const hosts = [];
for (const f of await fs.readdir("data/stores").catch(() => [])) {
  if (!f.endsWith(".json")) continue;
  const urls = JSON.parse(await fs.readFile(`data/stores/${f}`, "utf8")).map((p) => p.img).filter(Boolean);
  for (const u of [urls[0], urls[Math.floor(urls.length / 2)]].filter(Boolean)) {
    const tries = [u];
    if (/imgix/.test(u)) tries.push(u.replace(/h=\d+&w=\d+/, "h=200&w=200") + "&fm=webp&q=60");
    if (/openfoodfacts/.test(u)) tries.push(u.replace(/\.\d+\.jpg$/, ".400.jpg"));
    if (/sw=300/.test(u)) tries.push(u.replace("sw=300&sh=300", "sw=200&sh=200"));
    if (/300x300/.test(u)) tries.push(u.replace("300x300", "200x200"));
    if (/dia\.es/.test(u)) tries.push(u + "?imwidth=200", u + "?imwidth=392");
    for (const t of tries) {
      const r = await fetch(t, { headers: { Origin: "https://example.com", "User-Agent": "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36", Accept: "image/avif,image/webp,*/*" } }).catch((e) => ({ status: String(e.message), headers: new Map() }));
      const b = r.arrayBuffer ? (await r.arrayBuffer()).byteLength : 0;
      hosts.push({ f, t, status: r.status, cors: r.headers.get("access-control-allow-origin"), cache: r.headers.get("cache-control"), type: r.headers.get("content-type"), kb: Math.round(b / 1024) });
    }
  }
}
await fs.writeFile("out/cand/hosts.json", JSON.stringify(hosts, null, 1));

const busq = JSON.parse(await fs.readFile("tools/ingredientes-busquedas.json", "utf8"));
const only = process.env.SOLO ? new Set(process.env.SOLO.split("|")) : null;
const todo = Object.entries(busq).map(([n, q], i) => ({ i, n, q })).filter((x) => !only || only.has(x.n));
await fs.mkdir("out/cand", { recursive: true });
const res = [];
let k = 0, errs = 0;
async function worker() {
  while (k < todo.length && !fin()) {
    const { i, n, q } = todo[k++];
    const files = [];
    try {
      const plato = n.startsWith("+");
      const max = plato ? 12 : 5;
      const [en, es, s1] = await Promise.all([
        pageImage("en.wikipedia.org", q[0]).catch(() => null),
        plato ? null : pageImage("es.wikipedia.org", n.replace(/^@/, "")).catch(() => null),
        api("commons.wikimedia.org", { action: "query", list: "search", srsearch: `${q[1]} filetype:bitmap`, srnamespace: "6", srlimit: String(max) }),
      ]);
      const hits = (s1.query?.search ?? []).map((s) => s.title);
      files.push(...hits.slice(0, 2), ...[en, es].filter(Boolean), ...hits.slice(2));
      const uniq = [...new Set(files)].slice(0, max + 1);
      const d = uniq.length ? await api("commons.wikimedia.org", { action: "query", titles: uniq.join("|"), prop: "imageinfo", iiprop: "url|extmetadata|size", iiurlwidth: plato ? 960 : 330 }) : {};
      const c = (d.query?.pages ?? []).map(info).filter(Boolean).sort((a, b) => uniq.indexOf(a.file) - uniq.indexOf(b.file));
      for (const [j, x] of c.entries()) {
        const r = await get(x.thumb);
        if (r?.ok) { x.local = `${i}-${j}.${/\.png/i.test(x.thumb) ? "png" : "jpg"}`; await fs.writeFile(`out/cand/${x.local}`, Buffer.from(await r.arrayBuffer())); }
        else errs++;
        await wait(60);
      }
      res.push({ i, n, c: c.filter((x) => x.local) });
    } catch (e) { errs++; res.push({ i, n, c: [], error: String(e.message ?? e) }); }
    if (res.length % 25 === 0) console.log(`${res.length}/${todo.length}, fallos ${errs}`, JSON.stringify(cuenta), ritmo);
  }
}
await Promise.all(Array.from({ length: 3 }, worker));
res.sort((a, b) => a.i - b.i);
await fs.writeFile("out/cand/candidatas.json", JSON.stringify(res, null, 1));

console.log(`${res.reduce((s, r) => s + r.c.length, 0)} fotos de ${res.length} nombres, ${errs} fallos`, JSON.stringify(cuenta), `${Math.round((Date.now() - T0) / 1000)} s`);
