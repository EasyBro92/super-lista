// Catálogos y precios: se usan los que ya hay guardados en el móvil (la app abre al momento, con o sin cobertura)
// y, por detrás, se bajan los nuevos. Cada archivo se pide con su fecha (?v=…): mientras no cambie, no se vuelve a bajar.
const CACHE = "datos";
const open = () => (globalThis.caches ? caches.open(CACHE).catch(() => null) : Promise.resolve(null));
const parse = (r) => r?.json().catch(() => null) ?? null;

async function keep(c, path, url, res) {
  if (!c) return;
  try {
    await c.put(url, res);
    const full = new URL(url, location.href).href;
    for (const k of await c.keys(path, { ignoreSearch: true })) if (k.url !== full) await c.delete(k);
  } catch {} // sin sitio en el móvil: se seguirá pidiendo a la red
}

// Devuelve los datos de «path». Si hay una versión anterior guardada y se pasa «onNew», se devuelve ya esa
// y se avisa con la nueva cuando llegue. Sin conexión, lo último guardado.
const going = new Map();
export async function getData(path, v = "", onNew = null) {
  const url = v ? `${path}?v=${encodeURIComponent(v)}` : path;
  const c = await open();
  const hit = v && c ? await c.match(url).catch(() => null) : null;
  if (hit) { const d = await parse(hit); if (d) return d; }
  if (!going.has(url)) {
    going.set(url, fetch(url).then(async (r) => {
      if (!r.ok) throw new Error(r.status);
      const copy = r.clone(), d = await r.json();
      keep(c, path, url, copy);
      return d;
    }).finally(() => setTimeout(() => going.delete(url), 0)));
  }
  const net = going.get(url);
  const old = c ? await c.match(path, { ignoreSearch: true }).catch(() => null) : null;
  if (old && onNew) {
    const d = await parse(old);
    if (d) { net.then(onNew, () => {}); return d; }
  }
  try { return await net; } catch (e) { return old ? parse(old) : null; }
}

// ---------- Qué hay y de cuándo es (data/meta.json) ----------
let meta = null;
export const getMeta = () => meta;
const META = "data/meta.json";
async function netMeta(opts) {
  const r = await fetch(META, { cache: "no-cache", ...opts });
  if (!r.ok) throw new Error(r.status);
  const copy = r.clone(), m = await r.json();
  open().then((c) => c?.put(META, copy)).catch(() => {});
  return m;
}
// Primero lo guardado; si no hay nada (primera vez), se espera a la red un poco.
export const metaReady = (async () => {
  const c = await open(), hit = c ? await c.match(META).catch(() => null) : null;
  if (hit) meta = await parse(hit);
  if (!meta) meta = await Promise.race([netMeta().catch(() => null), new Promise((ok) => setTimeout(ok, 6000, null))]);
  return meta;
})();
// Mira si hay catálogos nuevos. Devuelve { ok, nuevos: [súpers que han cambiado] }.
export async function checkMeta() {
  await metaReady;
  const before = meta;
  const m = await netMeta().catch(() => null);
  if (!m) return { ok: false, nuevos: [] };
  meta = m;
  return { ok: true, nuevos: Object.keys(m.stores ?? {}).filter((s) => m.stores[s].updated !== before?.stores?.[s]?.updated) };
}
export const storeVersion = (slug) => meta?.stores?.[slug]?.updated ?? "";

// ---------- Trozos por palabra para comparar entre súpers ----------
// Al publicar, los productos con precio de todos los súpers se reparten en archivos pequeños por el principio de sus
// primeras palabras (data/alt/lech.json, ver tools/repartir.mjs). Así la ficha de un producto baja unos pocos KB
// y no los catálogos enteros. Si no están (p. ej. en local), devuelve null y se usan los catálogos.
export const altKey = (word) => word.slice(0, 4).replace(/[^a-z0-9]/g, "_");
let altIdx = null;
export async function altProducts(words) {
  await metaReady;
  const v = meta?.generated ?? "";
  altIdx ??= getData("data/alt/index.json", v);
  const idx = await altIdx;
  if (!Array.isArray(idx)) { altIdx = null; return null; }
  const have = new Set(idx), keys = [...new Set(words.map(altKey))].filter((k) => have.has(k));
  const parts = await Promise.all(keys.map((k) => getData(`data/alt/${k}.json`, v)));
  if (parts.some((p) => !p)) return null;
  const seen = new Set(), out = [];
  for (const part of parts) for (const [s, ps] of Object.entries(part)) for (const p of ps) {
    const id = `${s}|${p.id ?? p.e ?? ""}|${p.n}|${p.f ?? ""}`;
    if (!seen.has(id)) { seen.add(id); p.s = s; out.push(p); }
  }
  return out;
}
