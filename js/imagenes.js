// Todo lo que se ve con foto o dibujo pasa por aquí:
//  · las fotos de productos y recetas se piden un poco antes de aparecer en pantalla, entran suaves y, si fallan, queda
//    la foto del ingrediente o su dibujo (nunca un cuadro vacío);
//  · los emojis se cambian por dibujos 3D (Fluent Emoji, licencia MIT): los del móvil cambian de un teléfono a otro
//    y en los antiguos faltan muchos.
import { tokens } from "./parser.js";
import { foto } from "./tamano.js";
import { TIPO } from "./tipo.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const css = (u) => String(u).replace(/'/g, "%27").replace(/"/g, "%22").replace(/\s/g, "%20");

// ---------- Fotos ----------
// Copia pequeña de una foto de receta (tools/minis.py), para las tarjetas.
export const mini = (u) => String(u ?? "").replace(/^img\/recetas\/([^/]+)\.jpg$/, "img/recetas/mini/$1.webp");
const ok = new Set(); // fotos que ya han llegado en esta sesión: al repintar salen a la primera
// Capa con una foto. «alt» es otra dirección por si la primera falla (la receta en grande si falta la pequeña).
export function photoLayer(url, cls = "photo-img", alt = "") {
  return ok.has(url) ? `<span class="${cls} on" style="background-image:url('${esc(css(url))}')"></span>`
    : `<span class="${cls}" data-src="${esc(url)}"${alt ? ` data-alt="${esc(alt)}"` : ""}></span>`;
}
// Fotos que ya estaban puestas al abrir la app (las tarjetas de Inicio).
export const seenPhotos = (el) => { for (const x of el.querySelectorAll(".hc-img.on")) ok.add((x.style.backgroundImage.match(/url\("?([^")]+)/) ?? [])[1]); };
// Deja bajadas y listas las fotos de recetas que se van a ver enseguida (si el móvil no está ahorrando datos).
export function warm(urls) {
  if (navigator.connection?.saveData) return;
  for (const u of urls.map(mini)) if (!ok.has(u)) { const i = new Image(); i.src = u; i.decode().then(() => ok.add(u), () => {}); }
}
// Lo mismo con las fotos de un grupo: los pasillos («@Pasillo»), los momentos del día («@Momento»)…
export const warmGroup = (...gs) => warm(ING.split("|").filter((n) => gs.some((g) => n.startsWith(g))).map(ingImg));
// Cuadro con la foto de un producto. Debajo queda preparada la del ingrediente («Fresas») o el dibujo, por si no llega.
export function photoBox(url, emoji, label = "", extra = "") {
  url = url && foto(url);
  const own = ingImg(label), aria = url || own ? ` role="img" aria-label="${esc(label)}"` : "";
  const cls = own && !own.startsWith("img/") ? "photo-own prod" : "photo-own"; // la de un producto se ve entera, sin recortar
  const em = `<span class="emo" data-emo="${esc(emoji || "🛒")}" aria-hidden="true"></span>`; // vacío: solo se dibuja si fallan las fotos
  if (!url) return `<span class="photo alone${own && ok.has(own) ? " ok" : ""}"${aria}>${own ? em + photoLayer(own, cls) : emo(emoji)}${extra}</span>`;
  return `<span class="photo${ok.has(url) ? " ok" : ""}"${aria}>${em}${own ? `<span class="${cls}" data-own="${esc(own)}"></span>` : ""}${photoLayer(url)}${extra}</span>`;
}
// Lo de dentro de un cuadro con la foto de una receta; si no hay (o falla), su dibujo.
export const dishPhoto = (img, emoji, big = false) => img
  ? `<span class="emo" data-emo="${esc(emoji || "🍲")}" aria-hidden="true"></span>${photoLayer(mini(img), "ph-cover", mini(img) === img ? "" : img)}${big && mini(img) !== img ? photoLayer(img, "ph-cover") : ""}`
  : emo(emoji || "🍲");
// Lo que hay debajo de una foto que falla o que tarda: la de muestra del ingrediente o, si no, su dibujo.
function under(box) {
  const own = box.querySelector("[data-own]"), em = box.querySelector("[data-emo]");
  if (own) { own.dataset.src = own.dataset.own; delete own.dataset.own; load(own, 1); }
  else if (em) { em.innerHTML = icon(em.dataset.emo); delete em.dataset.emo; }
}
function load(el, tries = 0) {
  const url = el.dataset.src; if (!url) return;
  const im = new Image(), box = el.parentElement, top = !el.classList.contains("photo-own"); im.decoding = "async";
  // Open Food Facts (Lidl, Carrefour, Aldi, Eroski) tarda mucho a ratos: a los 2 s ya se enseña lo de debajo.
  const slow = top && !tries && box && /openfoodfacts/.test(url) ? setTimeout(() => el.isConnected && under(box), 2000) : 0;
  im.onload = async () => {
    await im.decode?.().catch(() => {});
    clearTimeout(slow); ok.add(url);
    el.style.backgroundImage = `url('${css(url)}')`; el.removeAttribute("data-src"); el.classList.add("on");
    el.parentElement?.classList.add("ok");
    if (top) for (const x of el.parentElement?.querySelectorAll(".photo-own,.emo") ?? []) x.remove();
  };
  im.onerror = () => {
    clearTimeout(slow);
    if (el.dataset.alt) { el.dataset.src = el.dataset.alt; delete el.dataset.alt; return load(el, tries); }
    if (!tries) setTimeout(() => el.isConnected && load(el, 1), 2500);
    if (!el.parentElement) return;
    el.parentElement.classList.add("bad"); el.parentElement.classList.remove("has-foto");
    under(el.parentElement);
  };
  im.src = url;
}
// Cada zona que se desliza vigila sus fotos: así se piden antes de que lleguen a la pantalla.
const SCROLL = ".clist,.bgrid,.cdetail,.pgrid,.cook,.plan,.aq,.tg,.sheet.peeking,.sheet:not(.cooking):not(.browsing) .sheet-in";
const eyes = new WeakMap();
function watch(el) {
  if (!("IntersectionObserver" in globalThis)) return load(el);
  const root = el.closest(SCROLL), k = root ?? document;
  let io = eyes.get(k);
  if (!io) {
    io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); load(e.target); } }, { root, rootMargin: "700px 400px" });
    eyes.set(k, io);
  }
  io.observe(el);
}

// ---------- Dibujos ----------
const EMO = "1f1e6-1f1f7 1f1e6-1f1f9 1f1e7-1f1f7 1f1e8-1f1f1 1f1e8-1f1f3 1f1e8-1f1f4 1f1e8-1f1fa 1f1ea-1f1ec 1f1ea-1f1f8 1f1eb-1f1f7 1f1ec-1f1e7 1f1ec-1f1f7 1f1ed-1f1fa 1f1ee-1f1e9 1f1ee-1f1f3 1f1ee-1f1f9 1f1ef-1f1f2 1f1ef-1f1f5 1f1f0-1f1f7 1f1f1-1f1e7 1f1f2-1f1e6 1f1f2-1f1fd 1f1f5-1f1ea 1f1f5-1f1ed 1f1f5-1f1f1 1f1f5-1f1f9 1f1f8-1f1ea 1f1f8-1f1f3 1f1f9-1f1ed 1f1f9-1f1f3 1f1f9-1f1f7 1f1fa-1f1f8 1f1fb-1f1ea 1f1fb-1f1f3 1f300 1f30d 1f319 1f32d 1f32e 1f32f 1f330 1f331 1f336 1f33a 1f33d 1f33e 1f33f 1f344 1f345 1f346 1f347 1f348 1f349 1f34a 1f34b 1f34c 1f34d 1f34e 1f34f 1f350 1f351 1f352 1f353 1f354 1f355 1f356 1f357 1f359 1f35a 1f35b 1f35c 1f35d 1f35e 1f35f 1f360 1f361 1f362 1f363 1f364 1f365 1f368 1f369 1f36a 1f36b 1f36e 1f36f 1f370 1f371 1f372 1f373 1f375 1f376 1f377 1f37a 1f37c 1f37d 1f37e 1f37f 1f382 1f383 1f389 1f3e0 1f3f7 1f402 1f404 1f407 1f419 1f41f 1f420 1f430 1f431 1f436 1f437 1f43e 1f44b 1f464 1f465 1f468-200d-1f469-200d-1f466 1f468-200d-1f469-200d-1f467-200d-1f466 1f469-200d-1f373 1f46b 1f476 1f4a1 1f4a7 1f4a8 1f4aa 1f4ac 1f4b3 1f4b6 1f4be 1f4c3 1f4c5 1f4cb 1f4d6 1f4dd 1f4e4 1f4e5 1f4e6 1f4ec 1f4f2 1f4f7 1f504 1f50d 1f511 1f514 1f525 1f532 1f550 1f5d1 1f60c 1f642 1f648 1f64b 1f6ab 1f6bc 1f6c1 1f6cd 1f6d2 1f6e1 1f90d 1f916 1f943 1f950 1f951 1f952 1f953 1f954 1f955 1f956 1f957 1f958 1f959 1f95a 1f95b 1f95c 1f95d 1f95e 1f95f 1f960 1f961 1f962 1f963 1f964 1f965 1f966 1f967 1f969 1f96a 1f96b 1f96c 1f96d 1f96e 1f96f 1f990 1f991 1f99e 1f9aa 1f9b4 1f9c0 1f9c1 1f9c2 1f9c3 1f9c4 1f9c5 1f9c6 1f9c7 1f9c8 1f9ca 1f9cb 1f9d2 1f9ed 1f9f4 1f9f9 1f9fa 1f9fb 1f9fc 1f9fd 1f9fe 1fa92 1faa3 1faa5 1fad0 1fad1 1fad2 1fad3 1fad4 1fad6 1fad7 1fad8 1fad9 1fada 1fadb 1fae7 23f0 23f1 2615 2668 2696 26a0 26a1 2705 270f 2728 2764";
const HAVE = new Set(EMO.split(" "));
const EMOJI = /\p{RI}\p{RI}|\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*/gu;
const QUICK = /[\u2190-\u2BFF\u{1F000}-\u{1FAFF}]/u;
const code = (e) => [...e].filter((c) => c !== "\uFE0F").map((c) => c.codePointAt(0).toString(16)).join("-");
// Si el dibujo no está o no carga, se ve el emoji de siempre.
export const icon = (e) => { const c = code(e); return HAVE.has(c) ? `<img class="e3" src="img/emo/${c}.webp" alt="${esc(e)}" width="20" height="20" decoding="sync" draggable="false">` : esc(e); };
export const emo = (e) => `<span class="emo" aria-hidden="true">${icon(e || "🛒")}</span>`;
const SKIP = new Set(["SCRIPT", "STYLE", "TEXTAREA", "OPTION", "TITLE", "INPUT"]);
function draw(root) {
  if (root.nodeType === 3) { const p = root.parentElement; if (p && !SKIP.has(p.tagName) && QUICK.test(root.data)) swap(root); return; }
  if (root.nodeType !== 1 || SKIP.has(root.tagName)) return;
  if (QUICK.test(root.textContent)) {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), hits = [];
    while (w.nextNode()) if (QUICK.test(w.currentNode.data) && !SKIP.has(w.currentNode.parentElement.tagName) && !w.currentNode.parentElement.closest("svg")) hits.push(w.currentNode);
    hits.forEach(swap);
  }
  if (root.dataset?.src) watch(root);
  for (const el of root.querySelectorAll("[data-src]")) watch(el);
}
function swap(t) {
  const s = t.data; let at = 0, f = null;
  for (const m of s.matchAll(EMOJI)) {
    if (!HAVE.has(code(m[0]))) continue;
    f ??= document.createElement("template");
    f.innerHTML += esc(s.slice(at, m.index)) + icon(m[0]);
    at = m.index + m[0].length;
  }
  if (f) { f.innerHTML += esc(s.slice(at)); t.replaceWith(f.content); }
}
// Se aplica solo a todo lo que se pinta en la página, antes de que se llegue a ver.
export function startImages() {
  draw(document.body);
  new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.isConnected && !(n.nodeType === 1 && n.classList.contains("e3"))) draw(n); })
    .observe(document.body, { childList: true, subtree: true });
}

// ---------- Foto de cada ingrediente o producto básico ----------
// Nombres con foto propia en img/ing (de Wikimedia Commons; autores en data/ingredientes-fotos.json). Los demás usan la de
// un producto de muestra (js/tipo.js).
const ING = "@Batidora|@Freidora de aire|@Fuego|@Gluten|@Horno|@Mesa 1|@Mesa 2|@Mesa 3|@Mesa 4|@Mesa 5|@Mesa 6|@Microondas|@Momento Brunch|@Momento Cena|@Momento Comida|@Momento Desayuno|@Momento Merienda|@Momento Todo|@Pasillo Bebidas|@Pasillo Bebé y mascotas|@Pasillo Carne|@Pasillo Charcutería y quesos|@Pasillo Congelados|@Pasillo Despensa|@Pasillo Dulces y desayuno|@Pasillo Frutas y verduras|@Pasillo Higiene|@Pasillo Limpieza|@Pasillo Lácteos y huevos|@Pasillo Otros|@Pasillo Panadería|@Pasillo Pescado|@Robot de cocina|@Sandwichera|@Semillas de mostaza|@Tostadora|@Wok|Ajo en polvo|Alga nori|Almidón de yuca|Anís estrellado|Arroz arborio|Azafrán|Bizcochos de soletilla|Brotes de soja|Bulgur|Carne picada de cordero|Cebolla morada|Chipotle|Edamame|Garam masala|Grelos|Laurel|Limones en conserva|Pan de hamburguesa|Pasta de curry verde|Pasta de soja picante|Pimienta de Jamaica|Pimienta de Sichuan|Pimientos de padrón|Rabo de toro|Salsa de pescado|Tahini|Varitas de merluza|Wasabi|Zumaque";
const slug = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
let OWN = null; // se prepara la primera vez que hace falta una
function own(k) {
  if (!OWN) {
    OWN = new Map(Object.entries(TIPO).map(([n, u]) => [tokens(n).join(" "), foto(/^\w+$/.test(u) ? `https://prod-mercadona.imgix.net/images/${u}.jpg?fit=crop&h=300&w=300` : u)]));
    for (const n of ING.split("|").filter(Boolean)) OWN.set(tokens(n).join(" "), `img/ing/${slug(n)}.webp`);
  }
  return OWN.get(k) ?? null;
}
const NOT_FOOD = /corporal|solar|facial|manos|oxigenada|micelar|limpiador|cosmetic|labial|ambientador|insectic/;
const memo = new Map();
export function ingImg(label) {
  if (!label) return null;
  if (memo.has(label)) return memo.get(label);
  const t = tokens(label), at = label[0] === "@"; // «@Horno» es el aparato, no algo que se compre
  let r = own(t.join(" "));
  if (!r && !at && !NOT_FOOD.test(t.join(" "))) {
    // «Leche entera Hacendado» → la foto de «Leche»; «Filetes de pechuga de pollo» → «Pechuga de pollo».
    for (let n = Math.min(4, t.length); n > 0 && !r; n--) r = own(t.slice(0, n).join(" "));
    for (let i = 1; i < t.length - 1 && !r; i++) for (let n = Math.min(4, t.length - i); n > 1 && !r; n--) r = own(t.slice(i, i + n).join(" "));
  }
  if (memo.size > 3000) memo.clear();
  memo.set(label, r);
  return r;
}
