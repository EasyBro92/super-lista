// Permite abrir la app al momento y sin conexión (por ejemplo, dentro del súper sin cobertura).
// «Publicar web» cambia VERSION por una huella de los archivos de la app: si cambia algo, el móvil baja la versión nueva
// entera por detrás y la usa la próxima vez que se abre.
const VERSION = "v59";
const CORE = ["index.html", "styles.css", "js/app.js", "js/parser.js", "js/basics.js", "js/cocina.js", "js/sync.js", "js/comunidad.js", "js/config.js", "js/barcode.js",
  "js/nutricion.js", "js/ticket.js", "js/ficha.js", "js/alergias.js", "js/instalar.js", "js/gestos.js", "js/fotos.js", "js/enviar.js", "js/coste.js", "js/datos.js",
  "js/imagenes.js", "js/tamano.js", "js/tipo.js", "js/numeros.js", "data/recetas.json", "data/recetas-fotos.json", "data/ingredientes-fotos.json", "manifest.webmanifest"];
const EXTRA = ["js/qrcode.js", "fonts/bricolage.woff2", "fonts/figtree.woff2", "icons/icon.svg", "icons/icon-192.png",
  ...["alcampo", "aldi", "carrefour", "consum", "dia", "elcorteingles", "eroski", "lidl", "mercadona", "ahorramas", "gadis"].map((s) => `img/logos/${s}.png`)];
const SHELL = `shell-${VERSION}`, IMG = "img-1", SHOP = "fotos-2";
const MAX_SHOP = 700; // fotos de productos que se guardan en el móvil
const ROOT = new URL("./", location.href).href;

self.addEventListener("install", (e) => {
  // Todo o nada: así nunca se mezclan archivos de dos versiones.
  const add = async (c, u) => { const r = await fetch(u, { cache: "no-cache" }); if (!r.ok) throw new Error(`${u} ${r.status}`); await c.put(u, r); };
  e.waitUntil(caches.open(SHELL).then(async (c) => { await Promise.all(CORE.map((u) => add(c, u))); await Promise.allSettled(EXTRA.map((u) => add(c, u))); })
    .then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  const mine = [SHELL, IMG, SHOP, "datos"];
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => !mine.includes(k) && /^(shell-|img-|fotos)/.test(k)).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const { request: req } = e, url = new URL(req.url);
  if (req.method !== "GET") return;
  if (url.href.startsWith(ROOT)) {
    const path = url.href.slice(ROOT.length).split(/[?#]/)[0];
    if (req.mode === "navigate") { if (path === "" || path === "index.html") e.respondWith(fromShell("index.html", req)); return; }
    if (path.startsWith("img/recetas/") || path.startsWith("img/ing/") || path.startsWith("img/emo/")) return e.respondWith(saved(IMG, req));
    // De los catálogos se encarga js/datos.js.
    if (CORE.includes(path) || EXTRA.includes(path)) e.respondWith(fromShell(path, req));
    return;
  }
  if (req.destination === "image" && url.protocol === "https:") e.respondWith(shopPhoto(req, url));
});

// Archivos de la app: lo guardado, al momento. Si faltara, la red.
async function fromShell(path, req) {
  const hit = await (await caches.open(SHELL)).match(path);
  return hit ?? fetch(req.mode === "navigate" ? path : req, { cache: "no-cache" });
}
async function saved(name, req) {
  const c = await caches.open(name), hit = await c.match(req, { ignoreSearch: true });
  if (hit) return hit;
  const res = await fetch(req, { cache: "no-cache" }); // se guarda para mucho tiempo: que no sea una copia vieja del navegador
  if (res.ok) c.put(req, res.clone()).catch(() => {});
  return res;
}

// Fotos de los súpers: se guardan solo las que han llegado bien y como mucho MAX_SHOP (se van las más antiguas).
// Pedirlas con permiso («cors») deja saber si han fallado; las tiendas que no lo dan se quedan en la memoria del navegador.
const noCors = new Set(["www.ahorramas.com", "www.compraonline.alcampo.es", "cdn-consum.aktiosdigitalservices.com", "www.dia.es",
  "cdn.grupoelcorteingles.es", "storage.gadisline.com", "prd.an-pcm.com"]); // ya se sabe que no lo dan: se piden una sola vez
let puts = 0;
async function shopPhoto(req, url) {
  const c = await caches.open(SHOP), hit = await c.match(req.url);
  if (hit) return hit;
  if (noCors.has(url.host)) return fetch(req);
  const res = await fetch(req.url, { mode: "cors", credentials: "omit" }).catch(() => null);
  if (!res) { const r = await fetch(req); noCors.add(url.host); return r; } // si ahora sí llega, es que no da permiso
  if (res.ok) c.put(req.url, res.clone()).then(() => (++puts % 40 === 0 ? trim(c) : null)).catch(() => {});
  return res;
}
async function trim(c) {
  const ks = await c.keys();
  await Promise.all(ks.slice(0, Math.max(0, ks.length - MAX_SHOP)).map((k) => c.delete(k)));
}
