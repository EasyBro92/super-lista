// Recetas: qué cocinar con lo que tienes en casa y apuntar en la lista lo que falta.
import { entero } from "./numeros.js";
import { tokens, guess, norm } from "./parser.js";
import { nutrition, NUT } from "./nutricion.js";
import { ALLERGENS, ALLER, allergensOf, avoidSet, substitute } from "./alergias.js";
import { mountSocial, openComunidad, comReady } from "./comunidad.js";
import { ready as fotosReady, getFoto, allFotos, setFoto } from "./fotos.js";
import { recipeCost } from "./coste.js";
import { photoBox, photoLayer, dishPhoto, ingImg, icon, mini, warmGroup } from "./imagenes.js";

// Sección de cada ingrediente, para ordenar «Lo que tengo en casa» como en el súper.
const SECTIONS = {
  "Frutas y verduras": "Plátanos, Manzanas, Naranjas, Mandarinas, Limones, Fresas, Uvas, Peras, Melón, Sandía, Aguacates, Tomates, Lechuga, Cebollas, Ajos, Patatas, Zanahorias, Pimientos, Calabacín, Pepino, Brócoli, Champiñones, Espinacas, Berenjenas, Puerros, Calabaza, Coliflor, Judías verdes, Cebolla morada, Tomates cherry, Perejil, Cilantro, Albahaca, Jengibre, Rúcula, Maíz dulce, Limas, Mango, Piña, Arándanos, Repollo, Kiwis, Frutos rojos, Batatas, Brotes de soja, Cebolletas, Hierbabuena, Menta",
  "Carne": "Pechuga de pollo, Muslos de pollo, Pollo entero, Carne picada, Ternera, Filetes de ternera, Lomo de cerdo, Costillas, Hamburguesas, Salchichas, Bacon, Panceta, Cordero, Pavo picado, Alitas de pollo, Carne picada de cordero",
  "Pescado": "Salmón, Merluza, Gambas, Bacalao, Calamares, Mejillones, Atún fresco, Lubina, Dorada, Sepia, Almejas, Langostinos, Surimi, Salmón ahumado",
  "Charcutería y quesos": "Jamón serrano, Jamón cocido, Pechuga de pavo, Chorizo, Salchichón, Queso en lonchas, Queso curado, Queso fresco, Queso rallado, Mozzarella, Queso parmesano, Queso de cabra, Queso crema, Queso feta, Mascarpone, Morcilla, Queso brie",
  "Lácteos y huevos": "Leche, Huevos, Yogures, Yogur griego, Mantequilla, Nata, Nata para cocinar, Leche de coco, Bebida de avena, Leche condensada",
  "Panadería": "Pan, Pan de molde, Pan rallado, Pan de hamburguesa, Pan de pita, Tortillas de trigo, Masa de pizza, Hojaldre, Masa de empanadillas, Masa quebrada, Bizcochos de soletilla, Galletas, Croissants, Tortitas de arroz, Nachos, Tortillas de maíz",
  "Despensa": "Aceite de oliva, Aceite de girasol, Arroz, Arroz basmati, Macarrones, Espaguetis, Fideos, Lasaña, Tallarines, Gnocchi, Tortellini, Cuscús, Quinoa, Garbanzos, Lentejas, Alubias, Tomate frito, Tomate triturado, Atún en lata, Sardinas en lata, Vinagre, Mayonesa, Ketchup, Mostaza, Salsa de soja, Caldo de pollo, Caldo de verduras, Caldo de pescado, Aceitunas, Alcaparras, Pimiento del piquillo, Frutos secos, Nueces, Almendras, Pasas, Hummus, Guacamole, Pesto, Salsa barbacoa, Tahini, Edamame, Fideos de arroz, Salsa de ostras, Vino blanco, Vino tinto, Cerveza, Anís, Alubias con tomate, Crema de cacao, Crema de cacahuete, Alga nori, Arroz para sushi, Fideos ramen, Lentejas rojas, Papel de arroz, Pasta de curry verde, Salsa de pescado, Salsa sriracha, Vinagre de arroz, Aceite de sésamo, Anacardos, Cacahuetes, Caldo de carne, Gochujang, Pasta de soja picante, Wasabi, Kimchi, Tofu, Alubias negras, Bulgur, Chipotle, Harina de maíz precocida, Limones en conserva, Almidón de yuca",
  "Especias y repostería": "Sal, Pimienta negra, Pimentón, Comino, Orégano, Laurel, Canela, Curry, Azafrán, Colorante alimentario, Guindilla, Tomillo, Romero, Nuez moscada, Sésamo, Azúcar, Harina, Levadura, Maicena, Gelatina, Azúcar glas, Esencia de vainilla, Coco rallado, Miel, Chocolate, Cacao en polvo, Mermelada, Copos de avena, Cereales, Café, Granola, Semillas de chía, Pepitas de chocolate, Levadura de panadería, Cúrcuma, Garam masala, Pimienta de Sichuan, Pimienta de Jamaica, Anís estrellado, Ají amarillo",
  "Congelados": "Guisantes, Menestra, Patatas congeladas, Croquetas, Varitas de merluza, Pizza, Helado, Gyozas, Verduras para wok",
};
const ORDER = [...Object.keys(SECTIONS), "Otros"];
const keys = new Map(); // los mismos ingredientes salen cientos de veces
const key = (n) => { let k = keys.get(n); if (k == null) keys.set(n, k = tokens(n).join(" ")); return k; };
// Dato que se calcula la primera vez que hace falta, no al abrir la app.
const lazy = (o, k, f) => Object.defineProperty(o, k, { configurable: true, enumerable: true, get() { const v = f(); lazyDone(o, k, v); return v; }, set(v) { lazyDone(o, k, v); } });
const lazyDone = (o, k, value) => Object.defineProperty(o, k, { configurable: true, enumerable: true, writable: true, value });
// Tablas por ingrediente: se preparan la primera vez que se usan, para que la app abra antes.
const once = (f) => { let v; return () => (v ??= f()); };
const sections = once(() => new Map(Object.entries(SECTIONS).flatMap(([s, names]) => names.split(", ").map((n) => [key(n), s]))));
// Calorías: por nombre exacto o, en mis recetas, por las mismas palabras («2 huevos» → Huevos).
const nutKeys = once(() => new Map(Object.entries(NUT).map(([n, v]) => [key(n), v])));
const nutFind = (n) => NUT[n] ?? nutKeys().get(key(n));
const kcal = (n) => `${entero(n)} kcal`;
const sectionOf = (n) => sections().get(key(n)) ?? (ORDER.includes(guess(n).cat) ? guess(n).cat : "Otros");

// Lo que casi todo el mundo tiene; se puede quitar en «En casa».
const STAPLES = ["Sal", "Aceite de oliva", "Pimienta negra", "Azúcar", "Harina"];
const FILTERS = ["Todas", "Favoritas", "Mis recetas", "Del mundo", "Rápidas", "Española", "Vegetariana", "Pasta y arroz", "Legumbres", "Carne", "Pescado", "Ensaladas",
  "Sopas y cremas", "Cenas ligeras", "Desayunos", "Postres", "Internacional", "Para niños", "Más baratas", "Ya hechas", "Sin fuego", "Al horno", "Microondas", "Freidora de aire", "Con productos del súper"];
// Momentos del día y, dentro de cada uno, sus tipos (campo «m» de cada receta). Una receta puede estar en varios.
const MOMENTS = [
  ["Desayuno", "☕", "Para desayunar", ["Dulce", "Salado", "Saludable", "Batidos y zumos"]],
  ["Brunch", "🥐", "Para el brunch", ["Huevos", "Tostadas y bocadillos", "Horneados", "Dulce"]],
  ["Comida", "🍲", "Para comer", ["Arroces", "Pasta", "Legumbres y guisos", "Carne", "Pescado", "Verduras y ensaladas", "Internacional", "Postres"]],
  ["Merienda", "🧁", "Para merendar", ["Bizcochos y repostería", "Dulce rápido", "Salado", "Fruta y batidos"]],
  ["Cena", "🌙", "Para cenar", ["Ligera", "Huevos", "Sopas y cremas", "Para picar", "Pizza y hamburguesas", "Postres"]],
];
const ALL = "Todo";
// País de origen (campo «z») de las recetas de fuera.
const FLAGS = { "Argentina": "🇦🇷", "Austria": "🇦🇹", "Brasil": "🇧🇷", "Chile": "🇨🇱", "China": "🇨🇳", "Colombia": "🇨🇴", "Corea del Sur": "🇰🇷", "Cuba": "🇨🇺",
  "Egipto": "🇪🇬", "Estados Unidos": "🇺🇸", "Filipinas": "🇵🇭", "Hungría": "🇭🇺", "Polonia": "🇵🇱", "Portugal": "🇵🇹",
  "Francia": "🇫🇷", "Grecia": "🇬🇷", "Hawái": "🌺", "India": "🇮🇳", "Indonesia": "🇮🇩", "Italia": "🇮🇹", "Jamaica": "🇯🇲", "Japón": "🇯🇵",
  "Líbano": "🇱🇧", "Marruecos": "🇲🇦", "México": "🇲🇽", "Perú": "🇵🇪", "Reino Unido": "🇬🇧", "Senegal": "🇸🇳", "Suecia": "🇸🇪",
  "Tailandia": "🇹🇭", "Turquía": "🇹🇷", "Túnez": "🇹🇳", "Venezuela": "🇻🇪", "Vietnam": "🇻🇳" };
const origin = (r) => r.z ? `${FLAGS[r.z] ?? "🌍"} ${r.z}` : "";
const MOMENT = new Map(MOMENTS.map((m) => [m[0], m]));
// Filtros de siempre que siguen a mano dentro de cada momento.
const EXTRA = ["Favoritas", "Mis recetas", "Más baratas", "Ya hechas", "Del mundo", "Rápidas", "Vegetariana", "Para niños", "Española", "Internacional", "Sin fuego", "Al horno", "Microondas", "Freidora de aire", "Con productos del súper"];
// El momento según la hora: lo primero que ves es lo que toca ahora.
function nowMoment(d = new Date()) {
  const h = d.getHours() + d.getMinutes() / 60, finde = d.getDay() === 0 || d.getDay() === 6;
  if (h >= 5 && h < (finde ? 10 : 11.5)) return "Desayuno";
  if (h >= 5 && h < 13) return finde ? "Brunch" : "Comida";
  if (h >= 5 && h < 16.5) return "Comida";
  if (h >= 5 && h < 20) return "Merienda";
  return "Cena";
}
const chipsFor = (mo) => mo === ALL ? FILTERS : ["Todas", ...MOMENT.get(mo)[3], ...EXTRA.filter((t) => !MOMENT.get(mo)[3].includes(t))];
function matches(r) {
  if (ui.moment !== ALL && !r.m?.[ui.moment]) return false;
  if (ui.tag === "Todas") return true;
  if (ui.moment !== ALL && MOMENT.get(ui.moment)[3].includes(ui.tag)) return r.m[ui.moment].includes(ui.tag);
  if (ui.tag === "Favoritas") return isFav(r);
  if (ui.tag === "Ya hechas") return !!cooked()[r.n];
  if (ui.tag === "Más baratas") return true;
  return r.filters.includes(ui.tag);
}

let A; // funciones de la app (lista, guardar, pintar…)
let recipes = null, loading = null;
const ui = { view: "list", mode: "todas", moment: null, tag: "Todas", q: "", id: null, pq: "", scroll: 0, serv: {}, step: 0, from: null, pickDay: null };

export function initCocina(api) {
  A = api;
  // Deslizar a la izquierda una receta del menú la quita.
  A.swipeDel.p = (k) => { plan().splice(+k, 1); A.save(); showPlan(); };
  // En el modo cocinar la pantalla no se apaga; al salir se deja de pedir.
  A.sheet.addEventListener("close", () => setView("closed"));
  document.addEventListener("visibilitychange", () => { if (ui.view === "cook" && A.sheet.open) lockScreen(); });
  document.addEventListener("keydown", (e) => {
    if (ui.view !== "cook" || !A.sheet.open || e.target.closest?.("input, textarea")) return;
    if (e.key === "ArrowRight") { e.preventDefault(); stepTo(ui.step + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); stepTo(ui.step - 1); }
  });
}
function setView(v) {
  ui.view = v;
  if (v === "cook") lockScreen(); else { screenLock?.release?.().catch(() => {}); screenLock = null; }
}
let screenLock = null;

// Cabecera de recetas que se encoge al bajar, como las barras del iPhone: sigue al dedo,
// al soltar se queda abierta o cerrada del todo, y vuelve en cuanto subes un poco.
let headObs = null;
function shrinkHead() {
  headObs?.disconnect();
  const head = $$("chead"), top = $$("cheadTop"), l = $$("clist");
  if (!head || !top || !l) return;
  let H = 0, p = 0, last = 0, tEnd = 0, tSnap = 0;
  const paint = (y) => {
    const k = H ? p / H : 0;
    head.style.transform = `translate3d(0,${-p}px,0)`;
    // Al estirar hacia abajo arriba del todo, la cabecera se estira un poco, como en iOS.
    const pull = y < 0 ? Math.min(-y, 120) / 900 : 0;
    top.style.transform = `scale(${1 - 0.08 * k + pull})`;
    top.style.opacity = String(Math.max(0, 1 - k * 1.25));
    top.style.pointerEvents = k > 0.5 ? "none" : "";
    head.classList.toggle("lifted", y > 4);
  };
  const measure = () => {
    H = top.offsetHeight + parseFloat(getComputedStyle(head).rowGap || 0);
    l.style.paddingTop = `${head.offsetHeight}px`;
    p = Math.min(p, H); paint(l.scrollTop);
  };
  const snap = () => {
    const y = l.scrollTop;
    if (y < H || p === 0 || p === H) return;
    head.classList.add("snap");
    p = p > H / 2 ? H : 0; paint(y);
    clearTimeout(tSnap); tSnap = setTimeout(() => head.classList.remove("snap"), 380);
  };
  l.addEventListener("scroll", () => {
    const raw = l.scrollTop, y = Math.max(0, raw);
    head.classList.remove("snap");
    p = Math.min(Math.max(0, p + y - last), H, y); last = y;
    paint(raw);
    clearTimeout(tEnd); tEnd = setTimeout(snap, 140);
  }, { passive: true });
  headObs = new ResizeObserver(measure); headObs.observe(head);
  measure();
}
async function lockScreen() {
  if (screenLock || !("wakeLock" in navigator) || document.visibilityState !== "visible") return;
  try { screenLock = await navigator.wakeLock.request("screen"); screenLock.addEventListener("release", () => { screenLock = null; }); } catch {}
}

const veggie = (r) => r.tags.includes("Vegetariana") || r.tags.includes("Vegana");
function prep(r, idx) {
  r.id = idx;
  r.ings = r.i.map(([n, q]) => ({ n, q, k: key(n), opt: !!r.o?.includes(n) }));
  lazy(r, "toks", () => new Set(tokens(`${r.n} ${r.z ?? ""} ${r.i.map((x) => x[0]).join(" ")}`)));
  // Lo que pide leer los pasos o los ingredientes se calcula al usarlo: hacerlo con todas al arrancar retrasa la app.
  lazy(r, "lleva", () => allergens(r));
  lazy(r, "llevaOpt", () => allergens(r, true).filter((a) => !r.lleva.includes(a)));
  lazy(r, "kit", () => needsOf(r));
  lazy(r, "filters", () => {
    const f = [...r.tags, ...(r.t <= 20 ? ["Rápidas"] : []), ...(veggie(r) && !r.tags.includes("Vegetariana") ? ["Vegetariana"] : []), ...(r.z ? ["Del mundo"] : [])], hace = (k) => r.kit.some((g) => g.includes(k));
    if (!r.kit.flat().some((k) => k !== "batidora")) f.push("Sin fuego");
    if (hace("horno")) f.push("Al horno");
    if (hace("micro")) f.push("Microondas");
    if (hace("freidora") && !f.includes("Freidora de aire")) f.push("Freidora de aire");
    return f;
  });
  lazy(r, "nut", () => { const nu = nutrition(r, nutFind); return nu.kcal ? nu : null; });
  return r;
}
let baseCount = 0;
// Datos para las tarjetas de la pantalla de inicio.
export async function homeInfo() {
  await loadRecipes();
  const [mo, emo, para] = MOMENT.get(nowMoment());
  const staples = new Set(STAPLES.map(key));
  const ready = recipes.filter((r) => !check(r).missing.length && ingsOf(r).some((i) => !i.opt && !staples.has(i.k)) && allowed(r)).length;
  const hoy = plan().filter((e) => e.d === ymd()).map((e) => e.n);
  return {
    total: recipes.length, moment: mo, momentEmo: emo, para, inMoment: recipes.filter((r) => r.m?.[mo]).length,
    ready, pantryN: Object.keys(pantry()).length, soon: expiring(2), planN: plan().length, hoy,
  };
}
function loadRecipes() {
  const get = (u, d) => fetch(u).then((r) => (r.ok ? r.json() : d)).catch(() => d);
  loading ??= Promise.all([get("data/recetas.json", []), get("data/recetas-fotos.json", {}), fotosReady]).then(([rs, fotos]) => {
    rs.forEach((r, idx) => { prep(r, idx); r.foto = fotos[r.n] ?? null; });
    A.markGeneric(rs.flatMap((r) => r.i.map((x) => x[0])));
    baseCount = rs.length;
    recipes = rs;
    addMine();
    return recipes;
  });
  return loading;
}

// ---------- Dieta y alergias ----------
// Se deduce de los ingredientes (js/alergias.js); es una ayuda, no sustituye mirar las etiquetas.
function allergens(r, opt = false) {
  return [...new Set(r.i.filter(([n]) => !!r.o?.includes(n) === opt).flatMap(([n]) => allergensOf(n)))];
}
// Con qué ingrediente se enseña cada alergia (su foto está en img/ing).
const ALLER_PHOTO = { gluten: "@Gluten", lactosa: "Leche", leche: "Queso curado", huevo: "Huevos", frutos: "Frutos secos", marisco: "Gambas", pescado: "Salmón", soja: "Tofu", sesamo: "Sésamo", mostaza: "@Semillas de mostaza", apio: "Apio", sulfitos: "Vino tinto", cerdo: "Chorizo" };
// st.diet = { tipo: "" | "vegetariana" | "vegana", evita: [alergias], modo: "adaptar" | "ocultar", asked: ya se preguntó }
const diet = () => { const d = (A.st.diet ??= { tipo: "", evita: [] }); d.modo ??= "adaptar"; return d; };
const dietSig = () => { const d = diet(); return `${d.modo}|${[...d.evita].sort().join(",")}`; };
// La receta cambiada para lo que no puedes tomar: «Leche» → «Leche sin lactosa». ok = false si algo no tiene cambio.
function adapt(r) {
  const sig = dietSig();
  if (r._ad?.sig === sig) return r._ad;
  const avoid = avoidSet(diet().evita);
  const out = { sig, ok: true, changes: [], stuck: [], ings: r.ings };
  if (avoid.size && diet().modo === "adaptar") {
    out.ings = r.ings.map((i) => {
      const s = substitute(i.n, r, avoid, i.opt);
      if (!s) { out.ok = false; out.stuck.push(i.n); return i; }
      if (!s.why.length) return i;
      out.changes.push({ from: i.n, to: s.to, why: s.why });
      return s.to ? { ...i, n: s.to, k: key(s.to), from: i.n, why: s.why } : { ...i, opt: true, gone: true, from: i.n, why: s.why };
    });
  } else if (avoid.size) {
    out.stuck = r.ings.filter((i) => !i.opt && allergensOf(i.n).some((a) => avoid.has(a))).map((i) => i.n);
    out.ok = !out.stuck.length;
  }
  return (r._ad = out);
}
const ingsOf = (r) => adapt(r).ings;
// Si la receta adaptada quita o cambia algo que sale en un paso, se avisa en ese paso («Saltea las gambas…» sin gambas).
function stepNote(r, step) {
  const t = ` ${norm(step)} `, bits = [];
  for (const i of ingsOf(r)) {
    if (!i.from) continue;
    const f = norm(i.from), w = f.split(" ")[0];
    if (!(t.includes(` ${f} `) || (w.length >= 4 && t.includes(` ${w}`)))) continue;
    bits.push(i.gone ? `sin ${i.from.toLowerCase()}: sáltate esa parte` : `usa ${shopName(i.n).toLowerCase()} en vez de ${i.from.toLowerCase()}`);
  }
  return bits.length ? `🛡️ Adaptada para ti: ${bits.join("; ")}.` : "";
}
// Para la lista de la compra, sin la explicación entre paréntesis: «Tamari (salsa de soja sin gluten)» → «Tamari».
const shopName = (n) => n.replace(/\s*\(.*\)\s*$/, "");
function allowed(r) { return allowedDiet(r) && kitOK(r); }
function allowedDiet(r) {
  const d = diet();
  if (d.tipo === "vegana" && !r.tags.includes("Vegana")) return false;
  if (d.tipo === "vegetariana" && !veggie(r)) return false;
  return adapt(r).ok;
}
const algName = (k) => ALLER.get(k)[2].replace(" (alergia)", "").toLowerCase();
const dietLabel = () => {
  const d = diet(), bits = [d.tipo && cap(d.tipo), ...d.evita.map((a) => `sin ${algName(a)}`)].filter(Boolean);
  return bits.length ? bits.join(", ") : "Ninguna";
};
const shortDiet = () => { const d = diet(), n = d.evita.length + (d.tipo ? 1 : 0); return !n ? "Marcar" : n <= 2 ? dietLabel() : `${n} marcadas`; };
function showDiet() {
  keepScroll();
  setView("diet");
  A.setTitle("Alergias y dieta", true);
  const d = diet();
  d.asked = true; A.save();
  const ALG = ALLERGENS.filter(([k]) => k !== "cerdo");
  const btn = ([k, e, t, x]) => `<button type="button" class="dbtn" data-evita="${k}" aria-pressed="${d.evita.includes(k)}"><span class="dph" aria-hidden="true">${photoBox(null, e, ALLER_PHOTO[k] ?? "")}</span>${A.esc(t)}<small>${A.esc(x)}</small></button>`;
  A.body().innerHTML = `
    <button type="button" class="back" id="cback">‹ ${A.esc((ui.dietBack && ui.dietLabel) || "Recetas")}</button>
    <div class="plan diet">
      <h3 class="cgroup">¿Qué no puedes tomar? <span>toca para marcar</span></h3>
      <div class="dgrid" id="devita">${ALG.map(btn).join("")}</div>
      <h3 class="cgroup">Si una receta lo lleva</h3>
      <div class="seg" id="dmodo" role="group" aria-label="Qué hacer con las recetas que lo llevan">
        <button type="button" data-modo="adaptar" aria-pressed="${d.modo === "adaptar"}">🔄 Adáptala</button>
        <button type="button" data-modo="ocultar" aria-pressed="${d.modo === "ocultar"}">🙈 No me la enseñes</button></div>
      <p class="note" id="dmodonote"></p>
      <h3 class="cgroup">Tu dieta</h3>
      <div class="dgrid" id="dtipo">${[["", "🍽️", "Como de todo"], ["vegetariana", "🥕", "Vegetariana"], ["vegana", "🌱", "Vegana"]].map(([v, e, t]) =>
        `<button type="button" class="dbtn" data-tipo="${v}" aria-pressed="${d.tipo === v}"><span aria-hidden="true">${e}</span>${t}</button>`).join("")}
        <span class="dsep"></span>${btn(ALLER.get("cerdo"))}</div>
      <p class="note">Se mira por los ingredientes de cada receta y por la etiqueta de los productos cuando el súper la publica. Es una ayuda: revisa siempre el envase.</p>
    </div>
    <div class="bfoot"><span id="dcount"></span><button class="btn" type="button" id="ddone">Ver recetas</button></div>`;
  const count = () => {
    A.render();
    let same = 0, ad = 0;
    for (const r of recipes) if (allowed(r)) adapt(r).changes.length ? ad++ : same++;
    const hid = recipes.length - same - ad;
    $$("dcount").innerHTML = `<b>${same + ad}</b> de ${recipes.length} recetas para ti${ad ? ` · ${ad} adaptadas` : ""}${hid ? ` · ${hid} ocultas` : ""}`;
    $$("dmodonote").textContent = d.modo === "adaptar"
      ? "Cambio los ingredientes por otros que sí puedes tomar (por ejemplo, leche sin lactosa o pan sin gluten). Si no hay cambio posible, la receta no sale."
      : "Las recetas que lo lleven no saldrán en Recetas, en los menús ni en «¿Qué cocino hoy?».";
  };
  count();
  $$("dtipo").onclick = (e) => {
    const c = e.target.closest("[data-evita]");
    if (c) return toggle(c);
    const b = e.target.closest("[data-tipo]"); if (!b) return;
    d.tipo = b.dataset.tipo;
    for (const x of $$("dtipo").querySelectorAll("[data-tipo]")) x.setAttribute("aria-pressed", String(x === b));
    A.buzz(); A.save(); count();
  };
  const toggle = (b) => {
    const k = b.dataset.evita, i = d.evita.indexOf(k);
    if (i >= 0) d.evita.splice(i, 1); else d.evita.push(k);
    b.setAttribute("aria-pressed", String(i < 0));
    A.buzz(); A.save(); count();
  };
  $$("devita").onclick = (e) => { const b = e.target.closest("[data-evita]"); if (b) toggle(b); };
  $$("dmodo").onclick = (e) => {
    const b = e.target.closest("[data-modo]"); if (!b) return;
    d.modo = b.dataset.modo;
    for (const c of $$("dmodo").children) c.setAttribute("aria-pressed", String(c === b));
    A.buzz(); A.save(); count();
  };
  $$("cback").onclick = () => cookBack();
  $$("ddone").onclick = () => { const b = ui.dietBack; ui.dietBack = null; b ? b() : showList(); };
}

function pantry() {
  const st = A.st;
  if (!st.pantry) { st.pantry = {}; for (const n of STAPLES) st.pantry[key(n)] = n; }
  return st.pantry;
}
const has = (k) => k in pantry();
const inList = (k) => A.list().items.some((i) => !i.done && key(i.label) === k);

function check(r) {
  const need = ingsOf(r).filter((i) => !i.opt);
  const missing = need.filter((i) => !has(i.k));
  return { need, missing, have: need.length - missing.length };
}

// Lo comprado al terminar la compra pasa a «En casa».
export function learnPurchase(items) {
  const p = pantry();
  for (const i of items) p[key(i.label)] = i.label;
}

// Se vuelve a abrir donde lo dejaste: mismos filtros, búsqueda y posición.
export async function openRecipes(id, moment, view, back = null, backLabel = "") {
  A.openSheet("Recetas", recipes ? "" : `<p class="note">Cargando recetas…</p>`, "browsing cooking");
  if (!recipes) await loadRecipes();
  if (!A.sheet.open) return;
  ui.from = null; ui.pickDay = null;
  if (!view) ui.mode = "todas";
  if (moment && (MOMENT.has(moment) || moment === ALL) && moment !== ui.moment) { ui.moment = moment; ui.tag = "Todas"; ui.scroll = 0; }
  if (view === "plan") return showPlan();
  if (view === "diet") { ui.dietBack = back; ui.dietLabel = backLabel; return showDiet(); }
  if (view === "kit") return showKit(back);
  if (view === "pantry") return showPantry();
  if (view === "tengo") return showTengo();
  if (view?.startsWith("use:")) { ui.q = view.slice(4); ui.mode = "todas"; ui.moment = ALL; ui.tag = "Todas"; return showList(); }
  if (id != null && recipes[id]) { ui.view = "list"; return showRecipe(id); }
  showList(true);
}

// Botón de cerrar, gesto de atrás o deslizar hacia abajo: un paso atrás (paso a paso → receta → recetas o menú).
export function cookBack() {
  if (ui.view === "cook" || ui.view === "done") { showRecipe(ui.id); return true; }
  if (ui.view === "recipe" && (ui.from === "ask" || ui.from === "tengo") && ui.tw) { showTw(); return true; }
  if ((ui.view === "list" && ui.mode === "tengo") || (ui.view === "pantry" && ui.pantryBack)) { ui.mode = "todas"; ui.pantryBack = false; showTw(); return true; }
  // En el asistente, atrás es la pregunta anterior; desde la primera, se cierra (si vino del inicio) o vuelve a Recetas.
  if ((ui.view === "ask" || ui.view === "tengo") && twBack()) return true;
  if (ui.view === "tengo") return false;
  if (ui.view === "diet" && ui.dietBack) { const b = ui.dietBack; ui.dietBack = null; b(); return true; }
  if (ui.view === "kit" && ui.kitBack) { const b = ui.kitBack; ui.kitBack = null; b(); return true; }
  // Comunidad y cuenta: cada pantalla dice adónde vuelve; sin destino, se cierra.
  if (ui.view === "com") { if (ui.viewBack) { ui.viewBack(); return true; } return false; }
  if (ui.view === "recipe" && ui.from === "com") { (ui.comBack ?? showList)(); return true; }
  if (ui.view === "recipe" && ui.from === "gen") { showGen(); return true; }
  if (ui.view === "gen") { showPlan(); return true; }
  if ((ui.view === "recipe" && ui.from === "plan") || (ui.view === "list" && ui.pickDay)) { showPlan(); return true; }
  if (ui.view === "edit" && ui.editId != null) { showRecipe(ui.editId); return true; }
  if (["recipe", "pantry", "plan", "diet", "edit", "kit", "ask"].includes(ui.view)) { showList(true); return true; }
  return false;
}

// «¿Qué cocino hoy?» debajo de la lista: unas cuantas recetas con foto para que se vean sin buscarlas.
let ideasHTML = "";
export async function renderIdeas(el) {
  await loadRecipes();
  if (!recipes.length) { el.hidden = true; return; }
  const staples = new Set(STAPLES.map(key));
  const cooking = Object.keys(pantry()).some((k) => !staples.has(k));
  const day = Math.floor(Date.now() / 864e5);
  const rot = (r) => ((r.id * 7919 + day * 104729) % 9973);
  // Ideas del momento del día que toca (desayuno por la mañana, cena por la noche…).
  const [mo, emo, para] = MOMENT.get(nowMoment());
  const inMo = (r) => !!r.m?.[mo];
  // Lo que tienes en el menú de hoy va primero.
  const hoy = new Set(plan().filter((e) => e.d === ymd()).map((e) => e.n)), np = plan().length;
  // Y luego las que aprovechan lo que caduca pronto.
  const soon = expiring(2), soonK = new Map(soon.map((x) => [x.k, x.n]));
  const uses = (r) => r.ings.find((i) => soonK.has(i.k))?.n;
  const rows = recipes.filter((r) => hoy.has(r.n) || (r.foto && allowed(r))).map((r) => ({ r, c: check(r) }));
  rows.sort((a, b) => hoy.has(b.r.n) - hoy.has(a.r.n) || !!uses(b.r) - !!uses(a.r) || inMo(b.r) - inMo(a.r) || (cooking ? Math.min(a.c.missing.length, 4) - Math.min(b.c.missing.length, 4) : 0) || rot(a.r) - rot(b.r));
  const pick = rows.slice(0, 8);
  const html = `<div class="ideas-head"><h2>¿Qué cocino hoy?</h2><button type="button" class="lnk" data-cook-all>Ver las ${recipes.length} recetas</button></div>
    ${soon.length ? `<button type="button" class="expbar" data-cook-use="${A.esc(soon[0].n)}"><span aria-hidden="true">⏰</span>
      <span><b>${A.esc(soon.slice(0, 3).map((x) => `${x.n} (${whenTxt(x.left).replace("caduca ", "").replace("caducó ", "caducó ")})`).join(", "))}</b> · Recetas para aprovecharlo ›</span></button>` : ""}
    <div class="ideas-pills"><button type="button" class="ideas-mo" data-cook-moment="${mo}"><span aria-hidden="true">${emo}</span> ${para} · ver ${recipes.filter(inMo).length} recetas</button>
      <button type="button" class="ideas-mo" data-cook-plan><span aria-hidden="true">📅</span> ${np ? `Tu menú · ${plural(np, "receta", "recetas")}` : "Planificar el menú"}</button></div>
    <div class="ideas-row">${pick.map(({ r, c }) => `<button type="button" class="idea" data-recipe="${r.id}">
      <span class="idea-ph">${dishPhoto(r.foto?.img, r.e)}</span>
      <span class="idea-n">${A.esc(r.n)}</span>
      <span class="idea-m${c.missing.length && !hoy.has(r.n) ? "" : " ok"}">${hoy.has(r.n) ? "📅 En tu menú de hoy" : uses(r) ? `⏰ Aprovecha: ${A.esc(uses(r))}` : c.missing.length ? (cooking ? `Faltan ${c.missing.length}` : mins(r.t)) : "✓ Tienes todo"}</span></button>`).join("")}</div>`;
  if (html !== ideasHTML) { el.innerHTML = html; ideasHTML = html; }
  el.hidden = false;
}

const hue = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
const mins = (t) => t < 60 ? `${t} min` : `${Math.floor(t / 60)} h${t % 60 ? ` ${t % 60} min` : ""}`;
const meta = (r, s = r.r) => `${r.z ? `${origin(r)} · ` : ""}${mins(r.t)} · ${s} ${s === 1 ? "ración" : "raciones"} · ${r.d}`;
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;

function showList(restore = false) {
  dropShared();
  setView("list");
  ui.moment ??= nowMoment();
  if (!chipsFor(ui.moment).includes(ui.tag)) ui.tag = "Todas";
  A.setTitle(ui.pickDay ? "Elige una receta" : "Recetas", !!ui.pickDay);
  const n = Object.keys(pantry()).length, np = plan().length;
  const tabs = [...MOMENTS, [ALL, "📖"]].map(([mo, emo]) => `<button type="button" data-moment="${mo}" aria-pressed="${mo === ui.moment}">
      <span class="mo-e" aria-hidden="true">${photoBox(null, emo, `@Momento ${mo}`)}</span><span class="mo-n">${mo}</span></button>`).join("");
  A.body().innerHTML = `<div class="cwrap"><div class="chead" id="chead"><div class="chead-top" id="cheadTop">
    <div class="moments" id="cmoment" role="group" aria-label="Momento del día">${tabs}</div>
    ${ui.pickDay ? `<div class="pickbar"><span>📅 Toca una receta para el menú <b>${A.esc(delDay(ui.pickDay))}</b></span><button type="button" class="lnk" id="cpickx">Cancelar</button></div>`
    : ui.mode === "tengo" ? `<div class="pickbar tg-bar"><span>🏠 Con lo que tienes en casa</span><button type="button" class="lnk" id="ctgx">Ver todas</button></div>`
    : `<div class="cacts" id="cacts">
      <button type="button" class="cact main" id="cask">👩‍🍳 Ayúdame a elegir</button>
      <button type="button" class="cact cmore" id="cmore" aria-expanded="${!!ui.more}">Más<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>${diet().asked || diet().evita.length || diet().tipo ? "" : `<i class="cdot" aria-label="sin marcar"></i>`}</button></div>
      <div class="cacts cacts2${ui.more ? " open" : ""}" id="cacts2">
      <button type="button" class="cact" id="cplan">📅 Menú${np ? ` <b>${np}</b>` : ""}</button>
      <button type="button" class="cact${diet().evita.length || diet().tipo ? " on" : ""}" id="cdiet">🛡️ ${diet().evita.length || diet().tipo ? A.esc(shortDiet()) : "Alergias"}${diet().asked || diet().evita.length || diet().tipo ? "" : `<i class="cdot" aria-label="sin marcar"></i>`}</button>
      <button type="button" class="cact${A.st.kit ? " on" : ""}" id="ckit">🍳 Aparatos</button>
      ${comReady() ? `<button type="button" class="cact" id="ccom">👥 Comunidad</button>` : ""}</div>`}
    </div>
    <div class="srow"><label class="vh" for="cq">Buscar receta o ingrediente</label>
    <input id="cq" class="bsearch" type="search" placeholder="Busca una receta o un ingrediente…" value="${A.esc(ui.q)}" enterkeyhint="search" autocomplete="off">
    <button type="button" class="round" id="cnew" title="Crear o pegar tu propia receta" aria-label="Crear tu receta"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></button></div>
    <div class="btabs" id="ctags">${tagChips()}</div></div>
    <div class="clist" id="clist"></div></div>`;
  fillList();
  shrinkHead();
  const on = $$("ctags").querySelector('[aria-pressed="true"]');
  if (on && on.dataset.tag !== "Todas") $$("ctags").scrollLeft = on.offsetLeft - $$("ctags").offsetLeft - 16;
  if (restore) { const l = $$("clist"), y = ui.scroll; growTo(y); l.scrollTop = y; requestAnimationFrame(() => { l.scrollTop = y; }); }
  if ($$("ctgx")) $$("ctgx").onclick = () => { ui.mode = "todas"; showList(); };
  $$("cmoment").onclick = (e) => {
    const b = e.target.closest("[data-moment]"); if (!b || b.dataset.moment === ui.moment) return;
    ui.moment = b.dataset.moment; ui.tag = "Todas";
    for (const c of $$("cmoment").children) c.setAttribute("aria-pressed", String(c === b));
    $$("ctags").innerHTML = tagChips(); $$("ctags").scrollLeft = 0;
    A.buzz(); fillList(); $$("clist").scrollTop = 0;
  };
  $$("ctags").onclick = (e) => {
    const b = e.target.closest("[data-tag]"); if (!b) return;
    ui.tag = b.dataset.tag;
    for (const c of $$("ctags").querySelectorAll("[data-tag]")) c.setAttribute("aria-pressed", String(c === b));
    fillList();
  };
  let tmo;
  $$("cq").oninput = (e) => { clearTimeout(tmo); tmo = setTimeout(() => { ui.q = e.target.value.trim(); fillList(); }, 160); };
  if (ui.pickDay) $$("cpickx").onclick = showPlan;
  else if ($$("cacts")) {
    $$("cplan").onclick = showPlan; $$("cdiet").onclick = () => { diet().asked = true; A.save(); showDiet(); }; $$("ckit").onclick = () => showKit();
    $$("cask").onclick = () => startAsk();
    $$("cmore").onclick = () => { ui.more = !ui.more; $$("cacts2").classList.toggle("open", ui.more); $$("cmore").setAttribute("aria-expanded", String(ui.more)); A.buzz(); };
  }
  if ($$("ccom")) $$("ccom").onclick = () => { keepScroll(); openComunidad({ from: "recipes" }); };
  $$("cnew").onclick = () => showEdit(null);
  $$("clist").onclick = (e) => {
    const h = e.target.closest("[data-fav-r]");
    if (h) { const on = toggleFav(recipes[+h.dataset.favR]); h.setAttribute("aria-pressed", String(on)); h.innerHTML = heartIn(on); if (ui.tag === "Favoritas") fillList(); return; }
    const b = e.target.closest("[data-r]");
    if (b && ui.pickDay) { addToPlan(+b.dataset.r, ui.pickDay); return showPlan(); }
    if (b) { ui.from = ui.mode === "tengo" ? "tengo" : null; return showRecipe(+b.dataset.r); }
    if (e.target.closest("[data-gopantry]")) showTengo();
    if (e.target.closest("[data-all]")) { ui.mode = "todas"; showList(); }
    if (e.target.closest("[data-new]")) showEdit(null);
    if (e.target.closest("[data-diet]")) showDiet();
    if (e.target.closest("[data-kit]")) showKit();
  };
  ensurePrices();
}
const $$ = (id) => document.getElementById(id);
// Tipos del momento elegido (Dulce, Salado…) y, tras una raya, los filtros de siempre.
function tagChips() {
  const subs = ui.moment === ALL ? [] : MOMENT.get(ui.moment)[3];
  return chipsFor(ui.moment).map((t, k, all) => `${subs.length && k === subs.length + 1 ? `<span class="chip-sep" aria-hidden="true"></span>` : ""}<button type="button" class="chip${subs.includes(t) ? " sub" : ""}" data-tag="${A.esc(t)}" aria-pressed="${t === ui.tag}">${A.esc(t)}</button>`).join("");
}

// Foto de la receta (la pequeña; las fotos se cargan al acercarse a la pantalla, ver js/imagenes.js).
const pic = (r) => `<span class="re${r.foto ? " has-foto" : ""}" style="--h:${hue(r.n)}">${dishPhoto(r.foto?.img, r.e)}</span>`;
// Listas largas: se pintan las primeras tarjetas y el resto según vas bajando.
let moreObs = null, growTo = () => {};
function paintCards(el, head, parts) {
  moreObs?.disconnect(); moreObs = null;
  let at = 0;
  const end = document.createElement("div"); end.className = "cend"; end.setAttribute("aria-hidden", "true");
  const add = (n) => {
    end.insertAdjacentHTML("beforebegin", parts.slice(at, at + n).map((f) => (typeof f === "string" ? f : f())).join(""));
    at += n;
    if (at >= parts.length) { moreObs?.disconnect(); end.remove(); }
  };
  el.innerHTML = head; el.append(end); add(8);
  growTo = (y) => { while (at < parts.length && end.isConnected && el.scrollHeight < y + el.clientHeight * 2) add(24); };
  if (at >= parts.length) return;
  if (!("IntersectionObserver" in window)) return add(parts.length);
  moreObs = new IntersectionObserver((es) => {
    if (!es.at(-1).isIntersecting) return;
    add(8); // de pocas en pocas, para no parar la pantalla
    if (end.isConnected) { moreObs.unobserve(end); moreObs.observe(end); } // por si sigue a la vista
  }, { root: el, rootMargin: "2400px 0px" });
  moreObs.observe(end);
}

// Recetas favoritas (corazón en la foto y en la receta).
const favs = () => (A.st.favR ??= []);
const isFav = (r) => favs().includes(r.n);
function toggleFav(r) {
  const f = favs(), k = f.indexOf(r.n);
  if (k >= 0) f.splice(k, 1); else f.push(r.n);
  A.buzz(); A.save();
  A.setStatus(k >= 0 ? `Quitada de favoritas: ${r.n}.` : `❤️ Guardada en favoritas: ${r.n}.`);
  return k < 0;
}
const heartIn = (on) => on ? icon("❤️") : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.3S3.6 15.4 3.6 9.3A4.6 4.6 0 0 1 12 6.8a4.6 4.6 0 0 1 8.4 2.5c0 6.1-8.4 11-8.4 11z"/></svg>`;
const heart = (r) => `<button type="button" class="rfav" data-fav-r="${r.id}" aria-pressed="${isFav(r)}" aria-label="${isFav(r) ? "Quitar de" : "Guardar en"} favoritas">${heartIn(isFav(r))}</button>`;
// Etiqueta de la tarjeta: «Adaptada: sin gluten» o, si se ve igual (tus recetas), un aviso.
function adaptTag(r) {
  const a = adapt(r);
  if (!a.ok) return `<span class="radapt bad">⚠️ Lleva ${A.esc([...new Set(r.lleva.filter((k) => avoidSet(diet().evita).has(k)).map(algName))].join(", ") || a.stuck.join(", "))}</span>`;
  if (!a.changes.length) return "";
  return `<span class="radapt">🔄 Adaptada: sin ${A.esc([...new Set(a.changes.flatMap((c) => c.why))].map(algName).join(", sin "))}</span>`;
}
function card(r, c) {
  const miss = c.missing.map((i) => i.n);
  const line = !miss.length ? `<span class="rh ok">✓ Tienes todo lo necesario</span>`
    : `<span class="rh">${miss.length === 1 ? "Te falta" : `Te faltan ${miss.length}`}: ${A.esc(miss.slice(0, 4).join(", "))}${miss.length > 4 ? "…" : ""}</span>`;
  const co = costOf(r), done = cooked()[r.n];
  const extra = (co?.ok ? `<span class="rprice">≈ ${A.esc(P().eur(co.per))}/ración</span>` : "") + (done ? `<span class="rdone">✓ ${done.n === 1 ? "Hecha 1 vez" : `Hecha ${done.n} veces`}${done.stars ? ` · ${"★".repeat(done.stars)}` : ""}</span>` : "");
  return `<div class="rcw"><button type="button" class="rc" data-r="${r.id}">${pic(r)}${co?.ok ? `<span class="rprice-pill">${A.esc(P().eur(co.per))}</span>` : ""}
    <span class="ri"><span class="rn">${A.esc(r.n)}</span><span class="rm">${A.esc(meta(r))}${r.nut ? ` · ${kcal(r.nut.kcal)}` : ""}</span>${adaptTag(r)}${extra ? `<span class="rx">${extra}</span>` : ""}${line}</span></button>${heart(r)}</div>`;
}

function fillList() {
  const qt = tokens(ui.q);
  // Al buscar se busca en todas, sin importar el momento elegido.
  let rs = recipes.filter((r) => (qt.length || matches(r))
    && qt.every((w) => [...r.toks].some((t) => t.startsWith(w))));
  const hidden = rs.filter((r) => !allowedDiet(r) && !r.mine).length, hiddenKit = rs.filter((r) => allowedDiet(r) && !kitOK(r) && !r.mine).length;
  rs = rs.filter((r) => allowed(r) || r.mine);
  const hideNote = (hidden ? `<button type="button" class="dnote" data-diet>🛡️ ${plural(hidden, "receta oculta", "recetas ocultas")} porque llevan algo que no tomas (${A.esc(dietLabel().toLowerCase())}) · Cambiar</button>` : "")
    + (hiddenKit ? `<button type="button" class="dnote" data-kit>🍳 ${plural(hiddenKit, "receta oculta", "recetas ocultas")} porque necesitan ${A.esc(kitMissingLabel())} · Cambiar</button>` : "");
  const rows = rs.map((r) => ({ r, c: check(r) }));
  const el = $$("clist");
  if (ui.mode === "todas" && ui.tag === "Del mundo" && !qt.length) {
    // Recetas de fuera agrupadas por país.
    const by = new Map();
    for (const x of rows.sort((a, b) => a.r.z.localeCompare(b.r.z, "es") || a.c.missing.length - b.c.missing.length)) {
      if (!by.has(x.r.z)) by.set(x.r.z, []);
      by.get(x.r.z).push(x);
    }
    paintCards(el, hideNote || (by.size ? "" : `<p class="note">No hay recetas de fuera para este momento.</p>`),
      [...by].flatMap(([z, g]) => [`<h3 class="cgroup">${FLAGS[z] ?? "🌍"} ${A.esc(z)}</h3>`, ...g.map(({ r, c }) => () => card(r, c))]));
    return;
  }
  if (ui.tag === "Mis recetas" && !rows.length && !qt.length) {
    el.innerHTML = `<div class="empty"><span class="empty-art" aria-hidden="true">📝</span><b>Guarda aquí tus recetas</b>
      <span>Escríbela o pega una receta de cualquier web y la app separa ingredientes y pasos. Luego puedes apuntar lo que falta y cocinarla paso a paso.</span>
      <button class="btn" type="button" data-new>Crear mi receta</button></div>`;
    return;
  }
  if (ui.tag === "Favoritas" && !rows.length && !qt.length) {
    el.innerHTML = `<div class="empty"><span class="empty-art" aria-hidden="true">🤍</span><b>Aún no tienes favoritas</b>
      <span>Toca el corazón de una receta para guardarla aquí.</span></div>`;
    return;
  }
  // Favoritas y Mis recetas salen siempre todas, tengas o no los ingredientes.
  if (ui.tag === "Más baratas" || ui.tag === "Ya hechas") {
    if (ui.tag === "Ya hechas" && !rows.length && !qt.length) {
      el.innerHTML = `<div class="empty"><span class="empty-art" aria-hidden="true">👩‍🍳</span><b>Aún no has marcado ninguna</b>
        <span>Cuando termines de cocinar una receta paso a paso, o toques «La he hecho», saldrá aquí con tus estrellas y tu nota.</span></div>`;
      return;
    }
    if (ui.tag === "Más baratas" && !costStore()) { el.innerHTML = `<p class="note">Aún no tengo los precios. Prueba en un momento.</p>`; return; }
    if (ui.tag === "Más baratas" && !finder(costStore())) { el.innerHTML = `<p class="note">💶 Mirando precios en ${A.esc(P().name[costStore()])}…</p>`; ensurePrices(); return; }
    const per = (r) => { const c = costOf(r); return c?.ok ? c.per : Infinity; };
    if (ui.tag === "Más baratas") rows.sort((a, b) => per(a.r) - per(b.r));
    else rows.sort((a, b) => cooked()[b.r.n].n - cooked()[a.r.n].n || (cooked()[b.r.n].last ?? "").localeCompare(cooked()[a.r.n].last ?? ""));
    paintCards(el, hideNote + (ui.tag === "Más baratas" ? `<p class="note cgroup-note">💶 Precio por ración en ${A.esc(P().name[costStore()])}, contando solo lo que gastas de cada ingrediente.</p>` : ""), rows.map(({ r, c }) => () => card(r, c)));
    return;
  }
  if (ui.mode === "todas" || ui.tag === "Favoritas" || ui.tag === "Mis recetas") {
    rows.sort((a, b) => a.c.missing.length - b.c.missing.length || !!b.r.foto - !!a.r.foto || a.r.n.localeCompare(b.r.n, "es"));
    paintCards(el, hideNote + (rows.length ? "" : `<p class="note">No hay recetas con eso. Prueba con otra palabra.</p>`), rows.map(({ r, c }) => () => card(r, c)));
    return;
  }
  // «Con lo que tengo»: primero lo que puedes hacer ya, luego lo que necesita 1, 2 o 3 cosas más.
  const staples = new Set(STAPLES.map(key));
  const usable = ({ r, c }) => c.missing.length <= 3 && ingsOf(r).some((i) => !i.opt && !staples.has(i.k) && has(i.k));
  const useful = rows.filter(usable);
  if (!useful.length && recipes.some((r) => usable({ r, c: check(r) }))) {
    const mo = ui.moment === ALL ? "" : ` ${MOMENT.get(ui.moment)[2].toLowerCase()}`;
    el.innerHTML = `<div class="empty"><b>Con lo que tienes no sale nada${A.esc(mo)}${ui.tag === "Todas" ? "" : ` (${A.esc(ui.tag)})`}</b>
      <span>Prueba otro momento del día o mira todas las recetas de aquí y lo que te faltaría.</span>
      <button class="btn" type="button" data-all>Ver todas las recetas</button></div>`;
    return;
  }
  if (!useful.length) {
    const n = Object.keys(pantry()).length;
    el.innerHTML = `<div class="empty"><b>${n ? `Con ${n === 1 ? "1 ingrediente" : `${n} ingredientes`} aún no sale ninguna receta` : "Dime qué tienes en casa"}</b>
      <span>${n ? "Marca algunas cosas más que tengas (verduras, carne, pasta, huevos…) y te diré qué puedes cocinar." : "Marca los ingredientes que tienes y te diré qué puedes cocinar. Lo que compres con «Terminar compra» se apunta solo."}</span>
      <button class="btn" type="button" data-gopantry>Marcar lo que tengo</button>
      <button class="btn ghost" type="button" data-all>Ver todas las recetas</button></div>`;
    return;
  }
  useful.sort((a, b) => a.c.missing.length - b.c.missing.length || b.c.have - a.c.have);
  const groups = [[0, "Puedes hacerlas ya"], [1, "Te falta 1 ingrediente"], [2, "Te faltan 2"], [3, "Te faltan 3"]];
  paintCards(el, hideNote, groups.flatMap(([m, t]) => {
    const g = useful.filter((x) => x.c.missing.length === m);
    return g.length ? [`<h3 class="cgroup">${t}</h3>`, ...g.map(({ r, c }) => () => card(r, c))] : [];
  }));
}

// ---------- Raciones ----------
// Las cantidades se recalculan al cambiar las raciones: «1/2 cucharadita» × 2 = «1 cucharadita».
const FRAC = { 0.25: "¼", 0.5: "½", 0.75: "¾" };
const PLURAL = new Set(("cucharada cucharadita rebanada diente bote trozo barra lata oblea rama hoja lámina rodaja loncha yema bolsa sobre "
  + "tarrina vasito filete lomo contramuslo muslo bola cabeza cogollo envase paquete puñado ramita rulo tarro manojo onza panecillo estrella "
  + "guindilla chile chorrito taza vaso pieza tira rojo roja verde maduro madura grande mediano mediana pequeño pequeña fresco fresca "
  + "blanco blanca cocido cocida troceado deshuesado entero entera").split(" "));
const MEASURE = new Set(["g", "kg", "ml", "l", "cl", "cm", "cucharada", "cucharadas", "cucharadita", "cucharaditas", "taza", "tazas", "vaso", "vasos", "vasito", "vasitos"]);
// Lo que se cuenta por piezas (huevos, dientes, lonchas) va en enteros o medios; lo que se mide, en cuartos.
function roundQty(v, dec, pieces) {
  if (v >= 20) v = Math.max(5, Math.round(v / 5) * 5);
  else if (dec) v = Math.max(0.1, Math.round(v * 10) / 10);
  else if (pieces) v = v >= 2 ? Math.round(v) : Math.max(0.5, Math.round(v * 2) / 2);
  else if (v >= 3) v = Math.round(v * 2) / 2;
  else v = Math.max(0.25, Math.round(v * 4) / 4);
  const ent = Math.floor(v), fr = +(v - ent).toFixed(2);
  return [!dec && FRAC[fr] ? (ent ? `${ent} ${FRAC[fr]}` : FRAC[fr]) : String(v).replace(".", ","), v];
}
export function scaleQty(q, f) {
  if (!q || Math.abs(f - 1) < 1e-9) return q;
  // Lo que va entre paréntesis («1 envase (125 g)») es el tamaño de cada uno: no cambia.
  return q.split(/(\([^)]*\))/).map((part, k) => k % 2 ? part
    : part.replace(/(\d+(?:[.,]\d+)?)(?:\/(\d+))?(\s+)?([a-záéíóúüñ]+)?/gi, (m, a, b, sp = "", w) => {
      const n = b ? parseFloat(a) / +b : parseFloat(a.replace(",", "."));
      const [txt, v] = roundQty(n * f, /[.,]/.test(a), !MEASURE.has(w?.toLowerCase()));
      if (!w) return txt + sp;
      const lw = w.toLowerCase();
      if ((lw === "g" || lw === "ml") && v >= 1000) return `${String(Math.round(v / 100) / 10).replace(".", ",")}${sp}${lw === "g" ? "kg" : "l"}`;
      if (v > 1 && PLURAL.has(lw)) w += "s";
      else if (v <= 1 && lw.endsWith("s") && PLURAL.has(lw.slice(0, -1))) w = w.slice(0, -1);
      return `${txt}${sp}${w}`;
    })).join("");
}
const servOf = (r) => ui.serv[r.id] ?? r.r;
function setServ(r, s) {
  s = Math.max(1, Math.min(24, s));
  ui.serv[r.id] = s;
  // Si vienes del menú, las raciones se guardan en ese día.
  const e = ui.from === "plan" ? plan()[ui.planIdx] : null;
  if (e && e.n === r.n) { e.s = s; A.save(); }
}

const keepScroll = () => { const l = $$("clist"); if (l) ui.scroll = l.scrollTop; };
function showRecipe(id) {
  const r = recipes[id]; if (!r) return;
  keepScroll();
  const same = ui.view === "recipe" && ui.id === id, prev = same ? A.body().querySelector(".cdetail")?.scrollTop ?? 0 : 0;
  setView("recipe"); ui.id = id;
  A.setTitle(r.n, true);
  const c = check(r), sv = servOf(r), f = sv / r.r;
  const toAdd = c.missing.filter((i) => !inList(i.k));
  const ad = adapt(r), avoid = avoidSet(diet().evita);
  const ings = ingsOf(r).map((i) => {
    if (i.gone) return `<li><div class="ing gone"><span class="ie" aria-hidden="true">🚫</span>
      <span class="inm"><s>${A.esc(i.from)}</s><small>Quítalo: lleva ${A.esc(i.why.map(algName).join(" y "))}</small></span></div></li>`;
    const st = has(i.k) ? "have" : inList(i.k) ? "list" : i.opt ? "optional" : "miss";
    const label = { have: "En casa", list: "En la lista", optional: "Opcional", miss: "Falta" }[st];
    const bad = !i.from && allergensOf(i.n).filter((a) => avoid.has(a));
    return `<li><button type="button" class="ing ${st}${i.from ? " swapped" : ""}${bad?.length ? " risky" : ""}" data-ing="${A.esc(i.k)}" data-n="${A.esc(i.n)}" aria-pressed="${st === "have"}">
      <span class="ic" aria-hidden="true">${A.CHECK_SVG}</span><span class="ie" aria-hidden="true">${ingPic(i.n)}</span>
      <span class="inm">${A.esc(i.n)}<small>${i.from ? `🔄 en vez de ${A.esc(i.from)} · ` : bad?.length ? `⚠️ lleva ${A.esc(bad.map(algName).join(" y "))} · ` : ""}${A.esc(scaleQty(i.q, f) || "")}</small></span><span class="ist">${label}</span></button></li>`;
  }).join("");
  const adaptBox = !avoid.size ? "" : !ad.ok
    ? `<div class="adbox bad"><b>⚠️ Ojo: esta receta lleva ${A.esc(ad.stuck.join(", "))}</b><span>No tiene un cambio fácil para lo que has marcado (${A.esc(dietLabel().toLowerCase())}).</span></div>`
    : ad.changes.length ? `<div class="adbox"><b>🔄 Adaptada para ti</b><span>${ad.changes.map((c) => c.to ? `${A.esc(c.from)} → <b>${A.esc(c.to)}</b>` : `sin ${A.esc(c.from.toLowerCase())}`).join(" · ")}</span>
      <small>En los pasos, donde ponga el ingrediente de antes usa el nuevo.</small></div>` : "";
  const btn = !c.missing.length ? `<p class="ready">🎉 Tienes todo para hacerla.</p>`
    : toAdd.length ? `<button class="btn" type="button" id="cadd">Apuntar lo que falta (${toAdd.length})</button>`
    : `<p class="ready">Ya tienes en la lista todo lo que falta.</p>`;
  const days = nextDays(), inPlan = new Set(plan().filter((e) => e.n === r.n).map((e) => e.d));
  A.body().innerHTML = `
    <button type="button" class="back" id="cback">‹ ${ui.from === "plan" ? "Menú de la semana" : ui.from === "gen" ? "Menú propuesto" : ui.from === "com" ? "Comunidad" : ui.from === "ask" ? "Tus ideas" : ui.from === "tengo" ? "Con lo que tengo" : "Recetas"}</button>
    <div class="cdetail">
      ${r.foto ? `<figure class="hero"><span class="hero-img" role="img" aria-label="${A.esc(r.n)}">${dishPhoto(r.foto.img, r.e, true)}</span>${heart(r)}</figure>` : ""}
      <div class="rhead">${r.foto ? "" : `<span class="re big" style="--h:${hue(r.n)}">${dishPhoto(null, r.e)}</span>${heart(r)}`}
        <div><p class="rm">${A.esc(meta(r, sv))}</p><p class="rtags">${r.tags.map(A.esc).join(" · ")}</p>
          ${r.nut ? `<p class="rnut"><b>≈ ${kcal(r.nut.kcal)}</b> por ración · ${r.nut.p} g proteína · ${r.nut.h} g hidratos · ${r.nut.g} g grasa</p>` : ""}
          ${r.kit?.length ? `<p class="rkit">Necesitas: ${A.esc(kitText(r))}</p>` : ""}
          ${r.lleva.length || r.llevaOpt?.length ? `<p class="rlleva">Lleva${ad.changes.length ? " (la original)" : ""}: ${[...r.lleva.filter((a) => a !== "leche").map((a) => `${ALLER.get(a)[1]} ${algName(a)}`), ...(r.llevaOpt ?? []).filter((a) => a !== "leche").map((a) => `${ALLER.get(a)[1]} ${algName(a)} (si pones lo opcional)`)].join(" · ")}</p>` : ""}
          ${r.m ? `<p class="rmo">${Object.keys(r.m).filter((m) => MOMENT.has(m)).map((m) => `<button type="button" class="mo-tag" data-go-moment="${m}">${MOMENT.get(m)[1]} ${m}</button>`).join("")}</p>` : ""}</div></div>
      <div class="rtools">
        <div class="serv" role="group" aria-label="Raciones"><span>Raciones</span>
          <button type="button" class="round" id="sminus" aria-label="Menos raciones"${sv <= 1 ? " disabled" : ""}>−</button>
          <b aria-live="polite">${sv}</b><button type="button" class="round" id="splus" aria-label="Más raciones">+</button></div>
        ${r.com ? "" : `<button type="button" class="btn ghost small" id="cplanadd" aria-expanded="false">📅 ${inPlan.size ? "En tu menú" : "Al menú"}</button>`}
      </div>
      ${r.mine ? `<div class="row"><button type="button" class="btn ghost small" id="cedit">✏️ Editar mi receta</button>
        <button type="button" class="btn danger small" id="cdel">Borrar</button></div>` : ""}
      <div class="pdays" id="pdays" hidden><span>¿Qué día la haces?</span><div>${days.map((d) =>
        `<button type="button" class="chip" data-day="${d}" aria-pressed="${inPlan.has(d)}">${A.esc(dayShort(d))}</button>`).join("")}</div></div>
      ${cooked()[r.n]?.note ? `<p class="rnote-top">📝 <b>Tu nota:</b> ${A.esc(cooked()[r.n].note)}</p>` : ""}
      ${costStore() ? `<div class="rcost" id="rcost"><p class="note">💶 Calculando lo que cuesta…</p></div>` : ""}
      ${adaptBox}
      <h3 class="cgroup">Ingredientes <span>toca para marcar lo que tienes</span></h3>
      <ul class="ings">${ings}</ul>
      <div class="row">${btn}</div>
      <h3 class="cgroup">Preparación</h3>
      <button class="btn cookgo" type="button" id="ccook">👩‍🍳 Cocinar paso a paso</button>
      <ol class="steps">${r.p.map((s) => { const nt = stepNote(r, s); return `<li>${A.esc(s)}${nt ? `<br><small>${A.esc(nt)}</small>` : ""}</li>`; }).join("")}</ol>
      <section class="rdone-box" id="rdonebox" aria-label="La he hecho">${doneBoxHTML(r)}</section>
      <section class="social" id="csocial" aria-label="Opiniones"></section>
    </div>`;
  $$("cback").onclick = () => cookBack();
  A.body().querySelector(".rmo")?.addEventListener("click", (e) => {
    const b = e.target.closest("[data-go-moment]"); if (!b) return;
    if (ui.moment !== b.dataset.goMoment) { ui.moment = b.dataset.goMoment; ui.tag = "Todas"; ui.scroll = 0; }
    ui.from = null; showList(true);
  });
  A.body().querySelector(".ings").onclick = (e) => {
    const b = e.target.closest("[data-ing]"); if (!b) return;
    const p = pantry();
    if (b.dataset.ing in p) delete p[b.dataset.ing]; else p[b.dataset.ing] = b.dataset.n;
    A.buzz(); A.save(); showRecipe(id);
  };
  $$("sminus").onclick = () => { setServ(r, sv - 1); A.buzz(); showRecipe(id); };
  $$("splus").onclick = () => { setServ(r, sv + 1); A.buzz(); showRecipe(id); };
  if ($$("cplanadd")) $$("cplanadd").onclick = (e) => {
    const open = $$("pdays").hidden;
    $$("pdays").hidden = !open; e.currentTarget.setAttribute("aria-expanded", String(open));
  };
  $$("pdays").onclick = (e) => {
    const b = e.target.closest("[data-day]"); if (!b) return;
    const d = b.dataset.day, k = plan().findIndex((x) => x.d === d && x.n === r.n);
    if (k >= 0) { plan().splice(k, 1); A.setStatus(`Quitada del menú ${delDay(d)}: ${r.n}.`); }
    else { addToPlan(id, d); A.setStatus(`Añadida al menú ${delDay(d)}: ${r.n}.`); }
    b.setAttribute("aria-pressed", String(k < 0)); A.buzz(); A.save();
    $$("cplanadd").textContent = `📅 ${plan().some((x) => x.n === r.n) ? "En tu menú" : "Al menú"}`;
  };
  $$("ccook").onclick = () => showCook(id, 0);
  wireDoneBox(r, $$("rdonebox"));
  fillCost(r, sv);
  if (r.mine) {
    $$("cedit").onclick = () => showEdit(id);
    $$("cdel").onclick = (e) => {
      const b = e.currentTarget;
      if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "Toca otra vez para borrarla"; return; }
      const k = A.st.myR.findIndex((x) => x.uid === r.uid);
      if (k >= 0) A.st.myR.splice(k, 1);
      delPhoto(r.uid); A.save(); addMine(); A.setStatus(`Receta borrada: ${r.n}.`); showList(true);
    };
  }
  A.body().querySelector(".cdetail").addEventListener("click", (e) => {
    const h = e.target.closest("[data-fav-r]"); if (!h) return;
    const on = toggleFav(r); h.setAttribute("aria-pressed", String(on)); h.innerHTML = heartIn(on);
  });
  const add = $$("cadd");
  if (add) add.onclick = async () => {
    add.disabled = true;
    for (const i of toAdd) await A.addItem({ query: shopName(i.n) });
    A.save(); A.render(); A.buzz(20);
    A.setStatus(`Apuntado para ${r.n}: ${toAdd.map((i) => i.n).join(", ")}.`);
    showRecipe(id);
  };
  A.body().querySelector(".cdetail").scrollTop = prev;
  mountSocial($$("csocial"), r, () => { const k = r.com ? recipes.findIndex((x) => x.com?.id === r.com.id) : recipes.indexOf(r); if (k >= 0) showRecipe(k); else showList(true); });
}

// ---------- Comunidad (js/comunidad.js) ----------
// Las recetas de la comunidad se añaden al final mientras las miras y se quitan al volver a la lista.
function dropShared() { if (recipes) for (let k = recipes.length - 1; k >= 0 && recipes[k].com; k--) recipes.pop(); }
export function comView(back) { setView("com"); ui.viewBack = back; }
export function showRecipesList() { ui.viewBack = ui.comBack = null; showList(true); }
export async function newRecipe() { await loadRecipes(); ui.editId = null; showEdit(null); }
export const readPhoto = getFoto;
export async function openShared(row, back) {
  await loadRecipes();
  const d = row.datos ?? {};
  const k0 = recipes.findIndex((x) => x.com?.id === row.id);
  const idx = k0 >= 0 ? k0 : recipes.length;
  const r = prep({ n: String(d.n ?? "Receta"), e: d.e ?? "🍲", t: +d.t || 30, r: +d.r || 2, d: d.d ?? "Fácil", tags: (d.tags ?? []).filter((t) => typeof t === "string"),
    m: d.m && typeof d.m === "object" ? d.m : {}, i: (d.i ?? []).filter((x) => Array.isArray(x)).map(([n, q]) => [String(n), String(q ?? "")]), p: (d.p ?? []).map(String) }, idx);
  r.com = { id: row.id, autor: row.autor, ia: !!row.autor_ia, mia: row.mia, creado: row.creado };
  r.src = d;
  r.foto = row.fotoURL ? { img: row.fotoURL } : null;
  recipes[idx] = r;
  A.sheet.className = "sheet browsing cooking";
  ui.comBack = back; ui.from = "com"; ui.view = "list";
  showRecipe(idx);
}
// «Guardar en mis recetas» desde una receta de la comunidad. false si ya la tenías.
export function saveCopy(r) {
  A.st.myR ??= [];
  if (A.st.myR.some((m) => m.from === r.com.id)) return false;
  const d = r.src, uid = Math.random().toString(36).slice(2, 10);
  A.st.myR.push({ uid, from: r.com.id, n: r.n, e: r.e, t: r.t, r: r.r, d: r.d, tags: ["Mis recetas", ...r.tags.filter((t) => t !== "Mis recetas")], m: r.m, i: r.i, p: r.p });
  if (r.foto?.img) setFoto(uid, r.foto.img);
  A.save(); addMine();
  // addMine deja solo las recetas de la app y las tuyas: la de la comunidad que estás viendo vuelve al final.
  r.id = ui.id = recipes.length; recipes.push(r);
  return true;
}

// ---------- Cocinar paso a paso ----------
// Pasos grandes de uno en uno, la pantalla no se apaga y los tiempos del paso («20 minutos») son temporizadores.
const TIME_RE = /(\d+(?:[.,]\d+)?)(?:\s*(?:-|–|a|o)\s*(\d+))?\s*(minutos?|min\b|horas?|segundos?)/gi;
function stepTimers(s) {
  const out = [];
  for (const m of s.matchAll(TIME_RE)) {
    const n = parseFloat(m[1].replace(",", ".")), u = m[3][0].toLowerCase();
    const sec = Math.round(n * (u === "h" ? 3600 : u === "s" ? 1 : 60));
    if (sec >= 10 && sec <= 12 * 3600 && !out.includes(sec)) out.push(sec);
  }
  return out;
}
const fmtDur = (sec) => sec >= 3600 ? `${Math.floor(sec / 3600)} h${sec % 3600 >= 60 ? ` ${Math.round((sec % 3600) / 60)} min` : ""}`
  : sec >= 60 ? `${Math.round(sec / 60)} min` : `${sec} s`;
const clock = (ms) => { const t = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t % 60;
  return `${h ? `${h}:${String(m).padStart(2, "0")}` : m}:${String(s).padStart(2, "0")}`; };
const timers = []; // { id, name, sec, end, rang }
let tick = null, audio = null;
function startTimer(r, sec) {
  try { audio ??= new (window.AudioContext || window.webkitAudioContext)(); audio.resume?.(); } catch {}
  timers.push({ id: Math.random().toString(36).slice(2), name: r.n, sec, end: Date.now() + sec * 1000, rang: false });
  tick ??= setInterval(onTick, 1000);
  paintTimers();
}
function onTick() {
  for (const t of timers) if (!t.rang && t.end <= Date.now()) { t.rang = true; ring(t); }
  if (!timers.some((t) => !t.rang)) { clearInterval(tick); tick = null; }
  paintTimers();
}
function ring(t) {
  try { navigator.vibrate?.([400, 200, 400, 200, 600]); } catch {}
  try {
    if (audio) for (let k = 0; k < 4; k++) {
      const o = audio.createOscillator(), g = audio.createGain(), t0 = audio.currentTime + k * 0.45;
      o.frequency.value = k % 2 ? 660 : 880; o.connect(g); g.connect(audio.destination);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.35, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.38);
      o.start(t0); o.stop(t0 + 0.4);
    }
  } catch {}
  A.setStatus(`⏰ ¡Tiempo! ${fmtDur(t.sec)} de ${t.name}`);
}
function paintTimers() {
  const el = $$("ctimers"); if (!el) return;
  el.hidden = !timers.length;
  el.innerHTML = timers.map((t) => `<div class="ctimer${t.rang ? " rang" : ""}"><span>⏱ ${t.rang ? "¡Tiempo!" : clock(t.end - Date.now())}</span>
    <small>${A.esc(fmtDur(t.sec))} · ${A.esc(t.name)}</small><button type="button" class="lnk" data-tstop="${t.id}">${t.rang ? "Vale" : "Parar"}</button></div>`).join("");
}
function stepTo(k) {
  const r = recipes[ui.id]; if (!r) return;
  if (k >= r.p.length) { markCooked(r); A.buzz(30); return showDone(ui.id); }
  if (k >= 0) showCook(ui.id, k);
}
function showCook(id, step) {
  const r = recipes[id]; if (!r) return;
  setView("cook"); ui.id = id; ui.step = Math.max(0, Math.min(step, r.p.length - 1));
  A.setTitle(r.n, true);
  const n = r.p.length, s = r.p[ui.step], last = ui.step === n - 1, sv = servOf(r), f = sv / r.r;
  const tms = stepTimers(s);
  A.body().innerHTML = `
    <button type="button" class="back" id="cback">‹ Receta</button>
    <div class="cook" id="cook">
      <div class="cook-top"><span>Paso ${ui.step + 1} de ${n}</span><span class="cook-bar"><span style="width:${((ui.step + 1) / n) * 100}%"></span></span></div>
      <div class="ctimers" id="ctimers" hidden></div>
      <p class="cook-t">${A.esc(s)}</p>
      ${stepNote(r, s) ? `<p class="note">${A.esc(stepNote(r, s))}</p>` : ""}
      ${tms.length ? `<div class="cook-tm">${tms.map((t) => `<button type="button" class="btn ghost" data-timer="${t}">⏱ Temporizador ${fmtDur(t)}</button>`).join("")}</div>` : ""}
      <details class="cook-ings"${ui.step === 0 ? " open" : ""}><summary>Ingredientes para ${plural(sv, "ración", "raciones")}</summary>
        <ul>${ingsOf(r).filter((i) => !i.gone).map((i) => `<li><span>${A.esc(i.n)}${i.from ? ` <em>(en vez de ${A.esc(i.from.toLowerCase())})</em>` : ""}</span><small>${A.esc(scaleQty(i.q, f) || "")}</small></li>`).join("")}</ul></details>
    </div>
    <div class="bfoot"><button type="button" class="btn ghost" id="cprev"${ui.step ? "" : " disabled"}>‹ Anterior</button>
      <button type="button" class="btn" id="cnext">${last ? "Terminar 🎉" : "Siguiente ›"}</button></div>`;
  paintTimers();
  $$("cback").onclick = () => cookBack();
  $$("cprev").onclick = () => stepTo(ui.step - 1);
  $$("cnext").onclick = () => stepTo(ui.step + 1);
  $$("cook").onclick = (e) => {
    const t = e.target.closest("[data-timer]");
    if (t) { startTimer(r, +t.dataset.timer); A.buzz(); A.setStatus(`Temporizador de ${fmtDur(+t.dataset.timer)} en marcha.`); return; }
    const x = e.target.closest("[data-tstop]");
    if (x) { const k = timers.findIndex((tt) => tt.id === x.dataset.tstop); if (k >= 0) timers.splice(k, 1); paintTimers(); }
  };
  // Deslizar a los lados también pasa de paso (con las manos ocupadas es más fácil).
  let x0 = null;
  $$("cook").onpointerdown = (e) => { x0 = e.clientX; };
  $$("cook").onpointerup = (e) => {
    if (x0 == null) return; const dx = e.clientX - x0; x0 = null;
    if (Math.abs(dx) > 70) stepTo(ui.step + (dx < 0 ? 1 : -1));
  };
}

// ---------- Mis recetas ----------
// Se guardan en el móvil; la foto va aparte para no hacer pesado el guardado de la lista.
// Las fotos de tus recetas están en js/fotos.js.
const delPhoto = (uid) => setFoto(uid, null);
function addMine() {
  if (!recipes) return;
  recipes.length = baseCount;
  const fotos = allFotos();
  for (const m of A.st.myR ?? []) {
    const r = prep(structuredClone(m), recipes.length);
    // «com» en tus recetas es el número de la compartida, no una receta de la comunidad: sin esto desaparecían de «Mis recetas».
    delete r.com; delete r.comFoto; delete r.comFotoK;
    r.mine = true; r.foto = fotos[m.uid] ? { img: fotos[m.uid] } : null;
    recipes.push(r);
  }
  A.markGeneric((A.st.myR ?? []).flatMap((r) => r.i.map((x) => x[0])));
}
// «200 g de harina», «Harina: 200 g», «- 2 huevos», «1/2 cebolla» → [nombre, cantidad]
const UNITS = "kg|g|gr|grs|gramos?|mg|l|litros?|ml|cl|dl|cucharadas?|cucharaditas?|cdas?|cdtas?|tazas?|vasos?|vasitos?|dientes?|latas?|botes?|sobres?|unidades?|uds?|rebanadas?|lonchas?|ramitas?|ramas?|hojas?|pizcas?|pu[ñn]ados?|chorritos?|trozos?|filetes?|piezas?|paquetes?";
function parseIng(line) {
  let t = line.replace(/^\s*([-•*·▢☐□✓]|\d+[.)]\s)\s*/, "").trim();
  if (!t) return null;
  let m = t.match(/^(.+?)\s*(?::|\s[–-]\s)\s*(.+)$/);
  if (m && !/^[\d\s/.,½¼¾-]+$/.test(m[1]) && /\d|al gusto|pizca/i.test(m[2])) return [capFirst(m[1]), m[2].trim()];
  m = t.match(new RegExp(`^((?:\\d+(?:[.,/]\\d+)?|[½¼¾])(?:\\s*(?:-|a)\\s*\\d+)?\\s*(?:(?:${UNITS})\\.?\\b)?)\\s*(?:de\\s+)?(.+)$`, "i"));
  if (m) return [capFirst(m[2]), m[1].trim()];
  m = t.match(/^(.+?)\s+(al gusto|una pizca|un poco|c\/n)$/i);
  if (m) return [capFirst(m[1]), m[2]];
  return [capFirst(t), ""];
}
const capFirst = (s) => { s = s.trim().replace(/[.;,]$/, ""); return s.charAt(0).toUpperCase() + s.slice(1); };
// Texto pegado de una web: lo de antes de «Preparación» son ingredientes; lo de después, pasos.
function splitPasted(txt) {
  const lines = txt.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const out = { name: "", ings: [], steps: [] };
  let zone = "start";
  for (const l of lines) {
    const n = norm(l);
    if (/^(ingredientes|ingredients)\b/.test(n)) { zone = "ings"; continue; }
    if (/^(preparacion|elaboracion|pasos|instrucciones|modo de preparacion|como se hace|procedimiento)\b/.test(n)) { zone = "steps"; continue; }
    if (zone === "start") {
      if (!out.name && l.length < 80 && !/\d/.test(l)) { out.name = l; continue; }
      zone = "ings";
    }
    if (zone === "ings") out.ings.push(l); else out.steps.push(l.replace(/^(paso\s*)?\d+[.):-]?\s*/i, ""));
  }
  return out;
}
async function shrink(file) {
  const img = await createImageBitmap(file).catch(() => null);
  if (!img) return null;
  const w = Math.min(640, img.width), h = Math.round(img.height * (w / img.width));
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  c.getContext("2d").drawImage(img, 0, 0, w, h);
  return c.toDataURL("image/jpeg", 0.72);
}
const EMOJIS = ["🍲", "🥘", "🍝", "🍛", "🥗", "🍳", "🥩", "🍗", "🐟", "🍤", "🥪", "🌮", "🍕", "🍔", "🥞", "🍰", "🧁", "🍪", "🥤", "🍜"];
function showEdit(id) {
  keepScroll();
  const r = id != null ? recipes[id] : null;
  setView("edit"); ui.editId = id;
  A.setTitle(r ? "Editar mi receta" : "Nueva receta", true);
  const st = { emoji: r?.e ?? "🍲", photo: r?.foto?.img ?? null, moms: r ? Object.keys(r.m ?? {}) : [nowMoment()] };
  A.body().innerHTML = `
    <button type="button" class="back" id="cback">‹ ${r ? "Receta" : "Recetas"}</button>
    <div class="plan editr" id="eform">
      ${r ? "" : `<details class="paste"><summary>📋 Pegar una receta de internet</summary>
        <textarea id="epaste" rows="5" placeholder="Copia la receta entera (título, ingredientes y preparación) y pégala aquí: la separo yo."></textarea></details>`}
      <label class="photo-pick" id="ephoto"><input type="file" accept="image/*" id="efile" hidden>
        <span class="pp-img" id="epimg"${st.photo ? ` style="background-image:url('${st.photo}')"` : ""}>${st.photo ? "" : `<span>📷</span>Añadir foto`}</span></label>
      <label class="field">Nombre<input id="ename" value="${A.esc(r?.n ?? "")}" placeholder="Lentejas de la abuela" autocomplete="off"></label>
      <div class="field"><span>Dibujo</span><div class="emojis" id="eemo">${EMOJIS.map((e) => `<button type="button" data-e="${e}" aria-pressed="${e === st.emoji}">${e}</button>`).join("")}</div></div>
      <div class="erow"><label class="field">Raciones<input id="eserv" type="number" min="1" max="24" value="${r?.r ?? 2}" inputmode="numeric"></label>
        <label class="field">Minutos<input id="etime" type="number" min="1" max="1440" value="${r?.t ?? 30}" inputmode="numeric"></label></div>
      <div class="field"><span>¿Para cuándo?</span><div class="emojis moms" id="emoms">${MOMENTS.map(([m, e]) => `<button type="button" data-m="${m}" aria-pressed="${st.moms.includes(m)}">${e} ${m}</button>`).join("")}</div></div>
      <label class="field">Ingredientes (uno por línea: «200 g de harina», «2 huevos»)<textarea id="eings" rows="7">${A.esc(r ? r.i.map(([n, q]) => q ? `${q} ${n}` : n).join("\n") : "")}</textarea></label>
      <label class="field">Preparación (un paso por línea)<textarea id="esteps" rows="7">${A.esc(r ? r.p.join("\n") : "")}</textarea></label>
      <p class="note" id="eerr" hidden></p>
    </div>
    <div class="bfoot"><span>Se guarda en este móvil</span><button class="btn" type="button" id="esave">${r ? "Guardar cambios" : "Guardar receta"}</button></div>`;
  $$("cback").onclick = () => cookBack();
  $$("eemo").onclick = (e) => { const b = e.target.closest("[data-e]"); if (!b) return; st.emoji = b.dataset.e; for (const c of $$("eemo").children) c.setAttribute("aria-pressed", String(c === b)); };
  $$("emoms").onclick = (e) => {
    const b = e.target.closest("[data-m]"); if (!b) return;
    const k = st.moms.indexOf(b.dataset.m); if (k >= 0) st.moms.splice(k, 1); else st.moms.push(b.dataset.m);
    b.setAttribute("aria-pressed", String(k < 0));
  };
  $$("efile").onchange = async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    st.photo = await shrink(f);
    if (st.photo) { $$("epimg").style.backgroundImage = `url('${st.photo}')`; $$("epimg").textContent = ""; }
  };
  const paste = $$("epaste");
  if (paste) paste.oninput = () => {
    const x = splitPasted(paste.value);
    if (x.name && !$$("ename").value) $$("ename").value = x.name;
    if (x.ings.length) $$("eings").value = x.ings.join("\n");
    if (x.steps.length) $$("esteps").value = x.steps.join("\n");
  };
  $$("esave").onclick = async () => {
    const name = $$("ename").value.trim();
    const ings = $$("eings").value.split(/\n/).map(parseIng).filter(Boolean);
    const steps = $$("esteps").value.split(/\n/).map((x) => x.trim()).filter(Boolean);
    const err = !name ? "Ponle un nombre a la receta." : !ings.length ? "Añade al menos un ingrediente." : !steps.length ? "Añade al menos un paso." : "";
    if (err) { $$("eerr").hidden = false; $$("eerr").textContent = err; $$("eerr").scrollIntoView({ block: "center" }); return; }
    const uid = r?.uid ?? Math.random().toString(36).slice(2, 10);
    const mins = Math.max(1, +$$("etime").value || 30);
    const rec = { uid, n: name, e: st.emoji, t: mins, r: Math.max(1, Math.min(24, +$$("eserv").value || 2)), d: "Fácil",
      tags: ["Mis recetas"], m: Object.fromEntries((st.moms.length ? st.moms : [nowMoment()]).map((m) => [m, []])), i: ings, p: steps };
    A.st.myR ??= [];
    const k = A.st.myR.findIndex((x) => x.uid === uid);
    // Si el nombre cambia, el menú sigue apuntando a la receta.
    if (k >= 0 && A.st.myR[k].n !== name) for (const e of plan()) if (e.n === A.st.myR[k].n) e.n = name;
    if (k >= 0) A.st.myR[k] = rec; else A.st.myR.push(rec);
    const photoDone = st.photo !== (r?.foto?.img ?? null) ? setFoto(uid, st.photo) : Promise.resolve(true);
    A.save(); A.buzz(20);
    if (!r) A.setStatus(`📝 Receta guardada: ${name}.`);
    await photoDone.then((ok) => { if (!ok) A.setStatus("La receta se ha guardado, pero la foto no cabe en el móvil.", true); });
    addMine();
    showRecipe(recipes.findIndex((x) => x.uid === uid));
  };
}

// ---------- Menú de la semana ----------
const ymd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const nextDays = () => Array.from({ length: 7 }, (_, k) => { const d = new Date(); d.setDate(d.getDate() + k); return ymd(d); });
const dateOf = (d) => new Date(`${d}T12:00`);
function dayName(d) {
  const [hoy, man] = nextDays();
  return d === hoy ? "hoy" : d === man ? "mañana" : dateOf(d).toLocaleDateString("es-ES", { weekday: "long", day: "numeric" });
}
const delDay = (d) => { const n = dayName(d); return n === "hoy" || n === "mañana" ? `de ${n}` : `del ${n}`; };
const dayShort = (d) => { const [hoy, man] = nextDays(); return d === hoy ? "Hoy" : d === man ? "Mañana" : cap(dateOf(d).toLocaleDateString("es-ES", { weekday: "short", day: "numeric" }).replace(".", "")); };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// Los días que ya han pasado se quitan solos.
function plan() {
  const st = A.st, hoy = ymd();
  if (!Array.isArray(st.plan)) st.plan = [];
  if (st.plan.some((e) => e.d < hoy)) st.plan = st.plan.filter((e) => e.d >= hoy);
  return st.plan;
}
function addToPlan(id, d) {
  const r = recipes[id]; if (!r) return;
  plan().push({ d, n: r.n, s: servOf(r) });
  A.st.plan.sort((a, b) => a.d.localeCompare(b.d));
  A.save();
}
// Lo que falta para todo el menú, sin repetir lo que se usa en varias recetas ni lo que ya está en la lista.
function planMissing() {
  const by = new Map(recipes.map((r) => [r.n, r])), out = new Map();
  for (const e of plan()) {
    const r = by.get(e.n); if (!r) continue;
    for (const i of check(r).missing) if (!inList(i.k) && !out.has(i.k)) out.set(i.k, i.n);
  }
  return [...out.values()];
}
function showPlan() {
  keepScroll();
  setView("plan"); ui.pickDay = null; ui.from = null;
  A.setTitle("Menú de la semana", true);
  const by = new Map(recipes.map((r) => [r.n, r])), p = plan(), miss = planMissing();
  A.body().innerHTML = `
    <button type="button" class="back" id="cback">‹ Recetas</button>
    <div class="plan" id="cplanl">
      <h3 class="cgroup">Menús ya hechos <span>te propongo las recetas</span></h3>
      <div class="mtypes" id="cmtypes">${MENU_TYPES.map((t) => `<button type="button" class="mtype" data-mtype="${t.id}" style="--h:${t.h}">
        <span class="mt-ph" aria-hidden="true">${dishPhoto(fotoOf(t.f), t.e)}<span class="mt-e">${icon(t.e)}</span></span><b>${A.esc(t.n)}</b><small>${A.esc(t.d)}</small></button>`).join("")}</div>
      <h3 class="cgroup">Tu menú <span>o elige tú cada receta</span></h3>
      ${nextDays().map((d) => { const dk = p.filter((e) => e.d === d).reduce((t, e) => t + (by.get(e.n)?.nut?.kcal ?? 0), 0);
        return `<section class="pday"><h4 class="pday-h">${A.esc(cap(dayName(d)))}${dk ? ` <span>${kcal(dk)} por persona, aprox.</span>` : ""}</h4>
        ${p.map((e, k) => [e, k]).filter(([e]) => e.d === d).sort(([a], [b]) => slotIdx(a.m) - slotIdx(b.m)).map(([e, k]) => {
          const r = by.get(e.n); if (!r) return "";
          const m = check(r).missing.length;
          return `<div class="sw" data-sw="p:${k}"><div class="sw-act"><button type="button" class="sw-del">${A.TRASH_SVG}Quitar</button></div><div class="pent sw-in"><button type="button" class="rc" data-open="${k}">${pic(r)}<span class="ri">${e.m ? `<span class="pslot">${A.esc(e.m)}</span>` : ""}<span class="rn">${A.esc(r.n)}</span>
            <span class="rm">${A.esc(`${mins(r.t)} · ${plural(e.s, "ración", "raciones")}`)}</span>${adaptTag(r)}
            <span class="rh${m ? "" : " ok"}">${m ? `Te ${m === 1 ? "falta 1 ingrediente" : `faltan ${m} ingredientes`}` : "✓ Tienes todo"}</span></span></button>
            <button type="button" class="pdel only-mouse" data-del="${k}" aria-label="Quitar ${A.esc(r.n)} del menú">×</button></div></div>`;
        }).join("")}
        <button type="button" class="padd" data-addday="${d}">+ Añadir receta</button></section>`; }).join("")}
    </div>
    <div class="bfoot"><span>${p.length ? plural(p.length, "receta", "recetas") : "Menú vacío"}</span>
      ${miss.length ? `<button class="btn" type="button" id="pmiss">Apuntar lo que falta (${miss.length})</button>`
        : p.length ? `<span class="ready">✓ Nada que comprar</span>` : ""}</div>`;
  $$("cback").onclick = () => cookBack();
  $$("cplanl").onclick = (e) => {
    const o = e.target.closest("[data-open]");
    if (o) { const k = +o.dataset.open, r = by.get(p[k].n); ui.from = "plan"; ui.planIdx = k; ui.serv[r.id] = p[k].s; return showRecipe(r.id); }
    const del = e.target.closest("[data-del]");
    if (del) { p.splice(+del.dataset.del, 1); A.buzz(); A.save(); return showPlan(); }
    const add = e.target.closest("[data-addday]");
    if (add) { ui.pickDay = add.dataset.addday; ui.mode = "todas"; ui.q = ""; return showList(); }
    const mt = e.target.closest("[data-mtype]");
    if (mt) { ui.gen = { type: mt.dataset.mtype, days: ui.gen?.days ?? 7, slots: ui.gen?.slots ?? [...SLOTS], seed: 1 }; makeGen(); return showGen(); }
  };
  const pm = $$("pmiss");
  if (pm) pm.onclick = async () => {
    pm.disabled = true;
    for (const n of miss) await A.addItem({ query: shopName(n) });
    A.save(); A.render(); A.buzz(20);
    A.setStatus(`Apuntado para el menú: ${miss.join(", ")}.`);
    showPlan();
  };
}

// ---------- Menús ya hechos (saludable, para bajar o subir de peso…) ----------
// Cada tipo elige recetas para desayuno, comida y cena según sus calorías y proteínas aproximadas (js/nutricion.js)
// y respeta la dieta y alergias de «Dieta». Es una orientación, no un consejo médico.
const SLOTS = ["Desayuno", "Comida", "Cena"];
const slotIdx = (m) => (m ? SLOTS.indexOf(m) : 3);
const kc = (r) => r.nut?.kcal ?? 0;
const pr = (r) => r.nut?.p ?? 0;
const tag = (r, t) => r.filters.includes(t);
const sub = (r, slot, t) => !!r.m?.[slot]?.includes(t);
const isSweet = (r) => tag(r, "Postres");
const fried = (r) => r.i.some(([n, q]) => /^aceite/i.test(n) && /para fre[ií]r|\b[2-9]\d\d\s*ml|\b\d\s*l\b|litro/i.test(q ?? ""));
const ingTxt = (r) => norm(r.i.map((x) => x[0]).join(" | "));
const CARO = /\b(salmon|ternera|solomillo|gambas|langostinos|lubina|dorada|atun fresco|cordero|bacalao|pinones|mascarpone|jamon serrano|mozzarella|queso parmesano|anacardos|almejas|pulpo|aguacates?)\b/;
const greens = (r, slot) => sub(r, slot, "Verduras y ensaladas") || sub(r, slot, "Ligera") || tag(r, "Ensaladas") || tag(r, "Sopas y cremas");
const healthy = (r, slot) => (tag(r, "Legumbres") ? 3 : 0) + (tag(r, "Pescado") ? 3 : 0) + (greens(r, slot) ? 3 : 0) + (sub(r, slot, "Saludable") ? 3 : 0)
  - (tag(r, "Carne") ? 1 : 0) - (tag(r, "Con productos del súper") ? 2 : 0) - (sub(r, slot, "Pizza y hamburguesas") ? 3 : 0);
// Calorías orientativas por comida para no pasarse (bajar) o llegar (subir).
const near = (v, goal) => -Math.abs(v - goal) / 100;
const MENU_TYPES = [
  { id: "sano", f: "Bowl de quinoa con garbanzos asados", e: "🥗", n: "Saludable", h: 140, d: "Equilibrado: verdura, legumbre y pescado, poca fritura.",
    ok: (r, s) => !isSweet(r) && !fried(r) && (!kc(r) || kc(r) <= 800), score: (r, s) => healthy(r, s) + near(kc(r), s === "Desayuno" ? 350 : 550) },
  { id: "bajar", f: "Pechuga a la plancha con verduras", e: "⚖️", n: "Para bajar de peso", h: 190, d: "Ligero y saciante: unas 1.000–1.300 kcal en las tres comidas.",
    ok: (r, s) => !isSweet(r) && !fried(r) && kc(r) > 0 && kc(r) <= { Desayuno: 380, Comida: 560, Cena: 460 }[s],
    score: (r, s) => (pr(r) * 4) / Math.max(kc(r), 100) * 10 + healthy(r, s) / 2 },
  { id: "subir", f: "Lasaña de carne", e: "💪", n: "Para subir de peso", h: 25, d: "Platos completos y energéticos: más de 2.000 kcal al día.",
    ok: (r, s) => kc(r) >= { Desayuno: 380, Comida: 650, Cena: 550 }[s] && !(s !== "Desayuno" && isSweet(r)), score: (r) => kc(r) / 100 + pr(r) / 10 },
  { id: "prote", f: "Pollo tandoori", e: "🍗", n: "Alto en proteína", h: 10, d: "Para hacer deporte o ganar músculo.",
    ok: (r, s) => pr(r) >= (s === "Desayuno" ? 14 : 30) && !isSweet(r), score: (r) => pr(r) / 5 + (pr(r) * 4) / Math.max(kc(r), 100) * 5 },
  { id: "medi", f: "Ensalada griega", e: "🫒", n: "Mediterráneo", h: 80, d: "Cocina de aquí: aceite de oliva, pescado, legumbre y verdura.",
    ok: (r, s) => !tag(r, "Con productos del súper") && !sub(r, s, "Pizza y hamburguesas") && (s === "Desayuno" ? !isSweet(r) || tag(r, "Española") : !isSweet(r)),
    score: (r, s) => (tag(r, "Española") ? 3 : 0) + (/\b(italia|grecia|libano|marruecos|turquia|tunez)\b/.test(norm(r.z ?? "")) ? 2 : 0) + healthy(r, s) + (/aceite de oliva/.test(ingTxt(r)) ? 1 : 0) },
  { id: "veggie", f: "Lasaña de verduras", e: "🥕", n: "Vegetariano", h: 100, d: "Sin carne ni pescado.",
    ok: (r, s) => tag(r, "Vegetariana") && (s === "Desayuno" || !isSweet(r)), score: (r, s) => healthy(r, s) + near(kc(r), 500) },
  { id: "vegan", f: "Escalivada", e: "🌱", n: "Vegano", h: 120, d: "Solo vegetal: sin carne, pescado, huevo ni lácteos.",
    ok: (r, s) => tag(r, "Vegana"), score: (r, s) => healthy(r, s) },
  { id: "barato", f: "Lentejas con verduras", e: "💶", n: "Económico", h: 50, d: "Ingredientes baratos y lo que ya tienes en casa.",
    ok: (r, s) => !CARO.test(ingTxt(r)), score: (r, s) => -check(r).missing.length * 1.5 - r.ings.length / 3 + (tag(r, "Legumbres") || tag(r, "Pasta y arroz") || sub(r, s, "Huevos") ? 3 : 0) },
  { id: "rapido", f: "Tostadas de aguacate con huevo", e: "⏱️", n: "Rápido", h: 210, d: "Recetas de 25 minutos o menos.",
    ok: (r) => r.t <= 25, score: (r, s) => -r.t / 10 + healthy(r, s) / 3 },
  { id: "ninos", f: "Macarrones con queso", e: "🧒", n: "Para niños", h: 330, d: "Lo que suele gustar a los peques.",
    ok: (r, s) => tag(r, "Para niños") || (s !== "Desayuno" && healthy(r, s) >= 3 && r.t <= 40), score: (r, s) => (tag(r, "Para niños") ? 3 : 0) + healthy(r, s) / 2 - (fried(r) ? 1 : 0) },
  { id: "casa", f: "Tortilla de patatas", e: "🏠", n: "Con lo que tengo", h: 260, d: "Lo que menos te obliga a comprar.",
    ok: () => true, score: (r, s) => -check(r).missing.length * 3 + healthy(r, s) / 3 },
];
const MTYPE = new Map(MENU_TYPES.map((t) => [t.id, t]));
// Números al azar repetibles: «Otra propuesta» cambia la semilla.
const rng = (seed) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
function genDays() { const d = nextDays(); return ui.gen.days === 7 ? d : [d[ui.gen.days === 2 ? 1 : 0]]; }
function candidates(t, slot) {
  return recipes.filter((r) => !r.mine && r.m?.[slot] && allowed(r) && t.ok(r, slot)).map((r) => ({ r, sc: t.score(r, slot) })).sort((a, b) => b.sc - a.sc);
}
// Elige entre las mejores (no siempre la primera) y sin repetir en todo el menú mientras se pueda.
function pickFor(t, slot, used, rand) {
  const c = candidates(t, slot);
  if (!c.length) return null;
  const fresh = c.filter((x) => !used.has(x.r.n)), pool = (fresh.length ? fresh : c).slice(0, Math.max(4, Math.ceil(c.length * 0.4)));
  const x = pool[Math.floor(rand() * pool.length)].r;
  used.add(x.n); return x;
}
function makeGen() {
  const g = ui.gen, t = MTYPE.get(g.type), rand = rng(g.seed * 7919 + g.type.length * 31), used = new Set();
  g.menu = genDays().map((d) => ({ d, meals: SLOTS.filter((s) => g.slots.includes(s)).map((s) => ({ s, r: pickFor(t, s, used, rand) })) }));
}
function swapMeal(di, mi) {
  const g = ui.gen, t = MTYPE.get(g.type), m = g.menu[di].meals[mi];
  const used = new Set(g.menu.flatMap((d) => d.meals.map((x) => x.r?.n)).filter(Boolean));
  g.swaps = (g.swaps ?? 0) + 1;
  m.r = pickFor(t, m.s, used, rng(g.seed * 104729 + g.swaps * 7 + di * 13 + mi)) ?? m.r;
}
function showGen() {
  keepScroll();
  setView("gen"); ui.from = null; ui.pickDay = null;
  const g = ui.gen, t = MTYPE.get(g.type);
  A.setTitle(t.n, true);
  const total = g.menu.reduce((n, d) => n + d.meals.filter((m) => m.r).length, 0);
  const seg = [[1, "Hoy"], [2, "Mañana"], [7, "7 días"]].map(([v, l]) => `<button type="button" data-gdays="${v}" aria-pressed="${g.days === v}">${l}</button>`).join("");
  A.body().innerHTML = `
    <button type="button" class="back" id="cback">‹ Menú de la semana</button>
    <div class="plan gen" id="cgen">
      <div class="ghero" style="--h:${t.h}"><span class="mt-e" aria-hidden="true">${t.e}</span><div><b>${A.esc(t.n)}</b><small>${A.esc(t.d)}</small></div></div>
      <div class="gopts"><div class="seg" role="group" aria-label="Para cuándo">${seg}</div>
        <div class="gslots" role="group" aria-label="Qué comidas">${SLOTS.map((s) => `<button type="button" class="chip" data-gslot="${s}" aria-pressed="${g.slots.includes(s)}">${s}</button>`).join("")}</div></div>
      ${diet().tipo || diet().evita.length ? `<p class="note">🛡️ Respeta lo que has marcado: ${A.esc(dietLabel().toLowerCase())}.</p>` : ""}
      ${g.menu.map((d, di) => {
        const dk = d.meals.reduce((n, m) => n + kc(m.r ?? {}), 0), dp = d.meals.reduce((n, m) => n + pr(m.r ?? {}), 0);
        return `<section class="pday"><h4 class="pday-h">${A.esc(cap(dayName(d.d)))}${dk ? ` <span>${kcal(dk)} · ${dp} g proteína</span>` : ""}</h4>
        ${d.meals.map((m, mi) => m.r ? `<div class="pent"><button type="button" class="rc" data-gopen="${m.r.id}">${pic(m.r)}<span class="ri"><span class="pslot">${A.esc(m.s)}</span><span class="rn">${A.esc(m.r.n)}</span>
            <span class="rm">${A.esc(`${mins(m.r.t)}${m.r.nut ? ` · ${kcal(m.r.nut.kcal)} · ${m.r.nut.p} g proteína` : ""}`)}</span>${adaptTag(m.r)}</span></button>
            <button type="button" class="pdel pswap" data-gswap="${di}.${mi}" aria-label="Cambiar ${A.esc(m.r.n)} por otra receta" title="Cambiar por otra">↻</button></div>`
          : `<p class="note">No hay recetas de ${A.esc(m.s.toLowerCase())} de este tipo${diet().evita.length || diet().tipo ? " con tu dieta" : ""}.</p>`).join("")}</section>`; }).join("")}
      <p class="note gfoot">Calorías por persona, aproximadas. Es una orientación, no sustituye el consejo de un profesional.</p>
    </div>
    <div class="bfoot"><button class="btn ghost" type="button" id="gagain">↻ Otra propuesta</button>
      <button class="btn" type="button" id="gsave"${total ? "" : " disabled"}>Guardar en mi menú</button></div>`;
  $$("cback").onclick = () => cookBack();
  $$("cgen").onclick = (e) => {
    const dd = e.target.closest("[data-gdays]");
    if (dd) { g.days = +dd.dataset.gdays; makeGen(); A.buzz(); return showGen(); }
    const sl = e.target.closest("[data-gslot]");
    if (sl) { const s = sl.dataset.gslot, on = g.slots.includes(s); if (on && g.slots.length === 1) return; g.slots = on ? g.slots.filter((x) => x !== s) : [...g.slots, s]; makeGen(); A.buzz(); return showGen(); }
    const sw = e.target.closest("[data-gswap]");
    if (sw) { const [di, mi] = sw.dataset.gswap.split(".").map(Number); swapMeal(di, mi); A.buzz(); return showGen(); }
    const o = e.target.closest("[data-gopen]");
    if (o) { ui.from = "gen"; return showRecipe(+o.dataset.gopen); }
  };
  $$("gagain").onclick = () => { g.seed++; makeGen(); A.buzz(); showGen(); };
  $$("gsave").onclick = () => {
    // Sustituye lo que hubiera esos días en las comidas elegidas; lo demás se queda.
    const days = new Set(g.menu.map((d) => d.d)), p = plan();
    A.st.plan = p.filter((e) => !(days.has(e.d) && (!e.m || g.slots.includes(e.m))));
    for (const d of g.menu) for (const m of d.meals) if (m.r) A.st.plan.push({ d: d.d, n: m.r.n, s: ui.serv[m.r.id] ?? (+A.st.tw?.pax || m.r.r), m: m.s }); // para las personas que dijiste en el asistente
    A.st.plan.sort((a, b) => a.d.localeCompare(b.d));
    A.save(); A.buzz(20);
    A.setStatus(`📅 Menú ${t.n.toLowerCase()} guardado: ${plural(total, "receta", "recetas")}.`);
    showPlan();
  };
}

// ---------- Caducidades ----------
const exps = () => (A.st.exp ??= {});
const daysLeft = (d) => Math.round((dateOf(d) - dateOf(ymd())) / 864e5);
const whenTxt = (n) => n < 0 ? (n === -1 ? "caducó ayer" : `caducó hace ${-n} días`) : n === 0 ? "caduca hoy" : n === 1 ? "caduca mañana" : `caduca en ${n} días`;
// Lo que caduca en los próximos días (y lo caducado hace poco), de lo que sigue en casa.
export function expiring(days = 3) {
  if (!A) return [];
  const p = pantry(), e = exps();
  for (const k of Object.keys(e)) if (!(k in p) || daysLeft(e[k]) < -7) delete e[k];
  return Object.entries(e).map(([k, d]) => ({ k, n: p[k], d, left: daysLeft(d) })).filter((x) => x.left <= days).sort((a, b) => a.left - b.left);
}
function showPantry() {
  keepScroll();
  setView("pantry");
  A.setTitle("Lo que tengo en casa", true);
  ui.pmode ??= "have";
  const all = new Map();
  for (const r of recipes) for (const i of r.ings) if (!all.has(i.k)) all.set(i.k, i.n);
  for (const [k, n] of Object.entries(pantry())) if (!all.has(k)) all.set(k, n);
  const last = A.st.history.at(-1);
  A.body().innerHTML = `
    <button type="button" class="back" id="cback">‹ ${ui.pantryBack ? "Con lo que tengo" : "Recetas"}</button>
    <div class="seg" id="pmode" role="group" aria-label="Qué hacer">
      <button type="button" data-pm="have" aria-pressed="${ui.pmode === "have"}">🏠 Lo que tengo</button>
      <button type="button" data-pm="exp" aria-pressed="${ui.pmode === "exp"}">⏰ Caducidades</button></div>
    <p class="note" id="pnote"></p>
    <label class="vh" for="pq">Buscar ingrediente</label>
    <input id="pq" class="bsearch" type="search" placeholder="Buscar ingrediente…" autocomplete="off">
    <div class="row" id="pacts">${last ? `<button class="btn ghost small" type="button" id="plast">Lo de mi última compra</button>` : ""}
      <button class="btn ghost small" type="button" id="pclear">Desmarcar todo</button></div>
    <div class="pgrid" id="pgrid"></div>
    <div class="bfoot"><span id="pcount"></span><button class="btn" type="button" id="pdone">Ver recetas</button></div>`;
  let editing = null;
  const fill = () => {
    const ex = ui.pmode === "exp", e = exps();
    $$("pnote").textContent = ex ? "Toca un ingrediente para ponerle fecha. Lo que caduca pronto sale primero en las ideas de recetas."
      : "Marca lo que tienes. Al pulsar «Terminar compra», lo comprado se marca solo.";
    $$("pacts").hidden = ex;
    const qt = tokens($$("pq").value);
    const items = [...all].filter(([k]) => (!ex || has(k)) && qt.every((w) => k.split(" ").some((t) => t.startsWith(w))));
    const by = {};
    for (const [k, n] of items) (by[sectionOf(n)] ??= []).push([k, n]);
    const soon = expiring(3);
    const chip = ([k, n]) => {
      const d = e[k], left = d ? daysLeft(d) : null;
      const badge = d ? `<small class="pexp${left <= 0 ? " bad" : left <= 3 ? " soon" : ""}">${left < 0 ? "caducado" : left === 0 ? "hoy" : left === 1 ? "mañana" : dateOf(d).toLocaleDateString("es-ES", { day: "numeric", month: "short" })}</small>` : "";
      return `<button type="button" class="pc${ex ? " ex" : ""}" data-k="${A.esc(k)}" data-n="${A.esc(n)}" aria-pressed="${ex ? k === editing : has(k)}"><span class="pc-i" aria-hidden="true">${ingPic(n)}</span>${A.esc(n)}${badge}</button>`;
    };
    const panel = editing ? (() => {
      const n = pantry()[editing] ?? all.get(editing), d = e[editing];
      const q = (k, t) => { const x = new Date(); x.setDate(x.getDate() + k); return `<button type="button" class="chip" data-set="${ymd(x)}">${t}</button>`; };
      return `<div class="pexpbox" id="pexpbox"><b><span class="pc-i" aria-hidden="true">${ingPic(n)}</span>${A.esc(n)}</b><span>${d ? A.esc(whenTxt(daysLeft(d))) : "¿Cuándo caduca?"}</span>
        <div class="row">${q(0, "Hoy")}${q(1, "Mañana")}${q(3, "En 3 días")}${q(7, "En una semana")}${q(30, "En un mes")}</div>
        <div class="row"><label class="vh" for="pdate">Otra fecha</label><input type="date" id="pdate" value="${d ?? ""}" min="${ymd()}">
          ${d ? `<button type="button" class="btn danger small" data-set="">Quitar fecha</button>` : ""}<button type="button" class="lnk" data-close>Cerrar</button></div></div>`;
    })() : "";
    $$("pgrid").innerHTML = panel + (soon.length && !qt.length ? `<h3 class="cgroup">⏰ Caduca pronto</h3><div class="pchips">${soon.map((x) => chip([x.k, x.n])).join("")}</div>` : "")
      + (ex && !items.length ? `<p class="note">Primero marca en «Lo que tengo» los ingredientes que hay en casa.</p>` : "")
      + ORDER.filter((s) => by[s]).map((s) => `<h3 class="cgroup">${A.esc(s)}</h3><div class="pchips">${
      by[s].sort((a, b) => a[1].localeCompare(b[1], "es")).map(chip).join("")
    }</div>`).join("") || `<p class="note">No encuentro ese ingrediente.</p>`;
    const pd = $$("pdate"); if (pd) pd.onchange = () => { if (pd.value) { exps()[editing] = pd.value; A.save(); editing = null; fill(); } };
    count();
  };
  const count = () => {
    const n = Object.keys(pantry()).length, s = expiring(3).length;
    $$("pcount").textContent = `${plural(n, "ingrediente", "ingredientes")} en casa${s ? ` · ${s} caduca${s === 1 ? "" : "n"} pronto` : ""}`;
  };
  fill();
  $$("pq").oninput = fill;
  $$("pmode").onclick = (e) => {
    const b = e.target.closest("[data-pm]"); if (!b) return;
    ui.pmode = b.dataset.pm; editing = null;
    for (const c of $$("pmode").children) c.setAttribute("aria-pressed", String(c === b));
    A.buzz(); fill();
  };
  $$("pgrid").onclick = (e) => {
    const set = e.target.closest("[data-set]");
    if (set) { if (set.dataset.set) exps()[editing] = set.dataset.set; else delete exps()[editing]; A.buzz(); A.save(); editing = null; return fill(); }
    if (e.target.closest("[data-close]")) { editing = null; return fill(); }
    const b = e.target.closest("[data-k]"); if (!b) return;
    if (ui.pmode === "exp") { editing = editing === b.dataset.k ? null : b.dataset.k; fill(); $$("pgrid").scrollTop = 0; return; }
    const p = pantry();
    if (b.dataset.k in p) { delete p[b.dataset.k]; delete exps()[b.dataset.k]; } else p[b.dataset.k] = b.dataset.n;
    b.setAttribute("aria-pressed", String(b.dataset.k in p));
    A.buzz(); A.save(); count();
  };
  const pl = $$("plast");
  if (pl) pl.onclick = () => { learnPurchase(last.items); A.save(); fill(); A.buzz(); };
  $$("pclear").onclick = () => { A.st.pantry = {}; A.st.exp = {}; A.save(); fill(); };
  $$("cback").onclick = () => { if (!cookBack()) showList(true); };
  $$("pdone").onclick = () => { ui.pantryBack = false; ui.tw ? showTw() : showTengo(); };
}


// Ingredientes para «¿Qué más tienes en casa?» (más abajo). Palabras de andar por casa: «pasta» encuentra macarrones, espaguetis…
const TG_SYN = { pasta: ["macarrones", "espaguetis", "fideos", "tallarines", "lasana", "gnocchi", "tortellini"], carne: ["ternera", "carne", "cerdo", "lomo", "pollo", "pechuga", "muslos"],
  pescado: ["merluza", "salmon", "bacalao", "atun", "lubina", "dorada", "sardinas"], fruta: ["platanos", "manzanas", "naranjas", "fresas", "peras", "uvas", "kiwis", "limones"],
  verdura: ["calabacin", "pimientos", "cebollas", "zanahorias", "tomates", "berenjenas", "espinacas", "brocoli", "lechuga"], legumbres: ["garbanzos", "lentejas", "alubias"] };
function tgPool() {
  const staples = new Set(STAPLES.map(key)), uses = new Map(), names = new Map();
  for (const r of recipes) if (!r.mine && !r.com) for (const i of r.ings) if (!i.opt && !staples.has(i.k)) { uses.set(i.k, (uses.get(i.k) ?? 0) + 1); names.set(i.k, i.n); }
  for (const [k, n] of Object.entries(pantry())) if (!names.has(k) && !staples.has(k)) { names.set(k, n); uses.set(k, 0); }
  return { uses, names, staples };
}
// Foto real del ingrediente: la del producto del súper (Mercadona si está, que tiene las fotos más claras).
function photoStore() { const all = P()?.stores() ?? []; return all.includes("mercadona") ? "mercadona" : costStore(); }
function ingPhoto(n) { const s = photoStore(), f = s && finder(s); return f ? f(n)?.img ?? null : null; }
// Primero la foto propia del ingrediente suelto (se reconoce mejor y va con la app, también sin cobertura);
// si no hay, la del producto del súper y, si no, su dibujo.
const ingPic = (n) => photoBox(ingImg(n) ? null : ingPhoto(n), guess(n).emoji, n);

// ---------- Precio de cada receta ----------
// Con los precios del súper de tu lista (si no tiene precios, Mercadona): lo que gastas de cada ingrediente,
// no el paquete entero. Aparte, lo que pagarías por comprar lo que te falta.
const P = () => A.prices;
function costStore() {
  const all = P()?.stores() ?? [];
  if (!all.length) return null;
  const s = A.list().store;
  return all.includes(s) ? s : all.includes("mercadona") ? "mercadona" : all[0];
}
const prodMemo = new Map(); // súper -> { cat, m: ingrediente -> producto }; si llega un catálogo nuevo, se empieza otra vez
function finder(store) {
  const cat = store && P().cat(store); if (!cat) return null;
  if (prodMemo.get(store)?.cat !== cat) { prodMemo.set(store, { cat, m: new Map() }); costMemo.clear(); }
  const { m } = prodMemo.get(store);
  return (n) => {
    const q = shopName(n), k = key(q);
    if (!m.has(k)) m.set(k, P().mem(q, store) ?? P().best(cat, q));
    return m.get(k);
  };
}
const costMemo = new Map();
function costOf(r, store = costStore(), sv = servOf(r)) {
  const find = finder(store); if (!find) return null;
  const k = `${store}|${r.n}|${r.i.length}|${sv}|${dietSig()}`;
  if (!costMemo.has(k)) {
    const c = recipeCost(ingsOf(r).filter((i) => !i.gone && !i.opt), sv / r.r, find);
    c.per = c.total / sv; c.ok = c.need > 0 && c.found / c.need >= 0.6 && c.total > 0;
    costMemo.set(k, c);
  }
  return costMemo.get(k);
}
// Con la app ya abierta y el móvil libre se deja hecho lo lento de «Recetas» (precios y fotos de las primeras), para que abra al momento.
export async function warmRecipes(rest, load) {
  await loadRecipes();
  const s = costStore(), mo = ui.moment ?? nowMoment();
  const first = recipes.filter((r) => r.m?.[mo] && allowed(r)).map((r) => ({ r, c: check(r) }))
    .sort((a, b) => a.c.missing.length - b.c.missing.length || !!b.r.foto - !!a.r.foto || a.r.n.localeCompare(b.r.n, "es")).slice(0, 16);
  load(first.slice(0, 8).map((x) => x.r.foto?.img).filter(Boolean));
  if (s && !P().cat(s)) await P().load(s);
  for (const { r } of first) { await rest(); costOf(r); r.nut; }
}
let pricing = null;
function ensurePrices() {
  const s = costStore(); if (!s || P().cat(s) || pricing === s) return;
  pricing = s;
  P().load(s).then(() => { pricing = null; if (ui.view === "list" && $$("clist")) fillList(); });
}
async function fillCost(r, sv) {
  const s = costStore(); if (!s || !$$("rcost")) return;
  await P().load(s);
  const el = $$("rcost"); if (!el || ui.view !== "recipe" || ui.id !== r.id) return;
  const c = costOf(r, s, sv), name = P().name[s], eur = P().eur;
  if (!c?.found) { el.innerHTML = `<p class="note">💶 No encuentro precios de esta receta en ${A.esc(name)}.</p>`; return; }
  const find = finder(s), miss = check(r).missing.filter((i) => !i.gone);
  const buy = miss.reduce((a, i) => a + (find(i.n)?.p ?? 0), 0);
  el.innerHTML = `<div class="rc-top"><span class="rc-logo" style="background-image:url('img/logos/${s}.png')" aria-hidden="true"></span>
      <span class="rc-txt"><b>${c.ok ? "≈ " : ""}${eur(c.total)}</b> en ${A.esc(name)}<small>${eur(c.per)} por ración · lo que gastas de cada ingrediente</small></span></div>
    ${miss.length ? `<p class="rc-buy">🛒 Comprar lo que te falta (${miss.length}): <b>${eur(buy)}</b> <small>con paquetes enteros</small></p>`
      : `<p class="rc-buy ok">✓ Lo tienes todo en casa: no tienes que comprar nada.</p>`}
    <details class="rc-more"><summary>Ver lo que cuesta cada ingrediente</summary><ul>${c.rows.map((x) => `<li><span>${A.esc(x.i.n)}<small>${x.prod ? A.esc(x.prod.n) : x.need ? "No lo encuentro" : "Al gusto: no se cuenta"}</small></span><b>${x.cost == null ? "—" : !x.need ? "" : x.cost < 0.01 ? "< 0,01 €" : eur(x.cost)}</b></li>`).join("")}</ul></details>
    ${P().stores().length > 1 ? `<button type="button" class="btn ghost small" id="rcmp">⚖️ ¿En qué súper sale más barata?</button><div id="rcmpout"></div>` : ""}`;
  if ($$("rcmp")) $$("rcmp").onclick = async (e) => {
    const b = e.currentTarget; b.disabled = true; b.textContent = "Mirando todos los súpers…";
    const all = P().stores(); await Promise.all(all.map((x) => P().load(x)));
    if (!$$("rcmpout")) return;
    const res = all.map((x) => ({ s: x, c: costOf(r, x, sv) })).filter((x) => x.c?.ok).sort((a, b) => a.c.total - b.c.total);
    b.remove();
    $$("rcmpout").innerHTML = res.length ? `<ul class="rc-cmp">${res.map((x, k) => `<li class="${k ? "" : "best"}${x.s === s ? " cur" : ""}"><span class="rc-logo" style="background-image:url('img/logos/${x.s}.png')" aria-hidden="true"></span>
      <span>${A.esc(P().name[x.s])}${k ? "" : ` <em>Más barata</em>`}</span><b>${eur(x.c.total)}<small>${eur(x.c.per)}/ración</small></b></li>`).join("")}</ul>
      <p class="note">Precio aproximado con el producto que más se parece en cada súper.</p>` : `<p class="note">No encuentro bastantes precios para comparar.</p>`;
  };
}

// ---------- Aparatos de cocina ----------
// Se deducen de los pasos («precalienta el horno», «en una sartén»…). Si un paso dice «horno o freidora», vale uno de los dos.
const KIT = [["fuego", "🔥", "Fuego o placa"], ["horno", "♨️", "Horno"], ["micro", "⚡", "Microondas"], ["freidora", "💨", "Freidora de aire"], ["batidora", "🌀", "Batidora"],
  ["robot", "🤖", "Robot de cocina"], ["tostadora", "🍞", "Tostadora"], ["sandwichera", "🥪", "Sandwichera"], ["wok", "🥘", "Wok"]];
// Lo que hace las veces de otro: el robot de cocina tritura como la batidora; con fuego se puede usar sartén en vez de wok o sandwichera,
// y la tostadora se cambia por la sartén o el horno.
const KIT_ALSO = { batidora: ["robot"], wok: ["fuego"], sandwichera: ["fuego"], tostadora: ["fuego", "horno"] };
// Foto de cada aparato (en img/ing, con los ingredientes).
const KIT_PHOTO = { fuego: "Fuego", horno: "Horno", micro: "Microondas", freidora: "Freidora de aire", batidora: "Batidora", robot: "Robot de cocina", tostadora: "Tostadora", sandwichera: "Sandwichera", wok: "Wok" };
const KIT_N = new Map(KIT.map((k) => [k[0], k]));
const KIT_RE = {
  horno: /\bhorno\b|hornea|gratin/, micro: /microondas/, freidora: /freidora/, batidora: /batidora|tritura|turmix|robot de cocina|licua/,
  tostadora: /tostadora/, sandwichera: /sandwichera/, wok: /\bwok\b/,
  fuego: /sarten|cazuela|olla|\bcazo\b|\bfuego\b|plancha|hierv|\bcuece|cocer|sofrie|rehoga|saltea|escalfa|guisa|cuez/,
};
const ALT_RE = /\bo (en )?(el |la |un |una )?(horno|freidora|microondas|sarten|cazo|cazuela|plancha|fuego)/;
function needsOf(r) {
  const groups = [];
  const add = (g) => { const k = [...g].sort().join("|"); if (!groups.some((x) => x.join("|") === k)) groups.push([...g].sort()); };
  for (const p of r.p ?? []) {
    const t = norm(p), hit = Object.keys(KIT_RE).filter((k) => KIT_RE[k].test(t));
    const heat = hit.filter((k) => k !== "batidora");
    if (heat.length > 1 && ALT_RE.test(t)) { add(heat); if (hit.includes("batidora")) add(["batidora"]); }
    else hit.forEach((k) => add([k]));
  }
  if (r.tags?.includes("Freidora de aire") && !groups.some((g) => g.includes("freidora"))) add(["freidora"]);
  // Un «horno o freidora» sobra si el horno ya hace falta en otro paso.
  return groups.filter((g) => g.length === 1 || !g.some((k) => groups.some((x) => x.length === 1 && x[0] === k)));
}
const hasKit = (k) => A.st.kit.includes(k) || (KIT_ALSO[k] ?? []).some((x) => A.st.kit.includes(x));
const kitOK = (r) => !A.st.kit || (r.kit ?? []).every((g) => g.some(hasKit));
const kitName = (k) => KIT_N.get(k)[2].replace("Fuego o placa", "fuego");
const kitText = (r) => (r.kit ?? []).map((g) => g.map((k) => `${KIT_N.get(k)[1]} ${kitName(k).toLowerCase()}`).join(" o ")).join(" · ");
const kitMissing = () => KIT.filter(([k]) => A.st.kit && !hasKit(k) && KIT_RE[k]);
const kitMissingLabel = () => kitMissing().map(([k]) => kitName(k).toLowerCase()).join(" o ");
const shortKit = () => { const m = kitMissing(); return !A.st.kit || !m.length ? "Todos" : m.length === 1 ? `Sin ${kitName(m[0][0]).toLowerCase()}` : `${KIT.length - m.length} de ${KIT.length}`; };
const kitPic = (k, e) => `<span class="dph" aria-hidden="true">${photoBox(null, e, `@${KIT_PHOTO[k] ?? k}`)}</span>`;
function showKit(back = null) {
  keepScroll();
  setView("kit"); ui.kitBack = back;
  A.setTitle("Tu cocina", true);
  const on = (k) => !A.st.kit || A.st.kit.includes(k);
  A.body().innerHTML = `
    <button type="button" class="back" id="cback">‹ ${back ? "Volver" : "Recetas"}</button>
    <div class="plan diet">
      <h3 class="cgroup">¿Qué tienes en tu cocina? <span>quita lo que no tengas</span></h3>
      <div class="dgrid" id="kgrid">${KIT.map(([k, e, t]) => `<button type="button" class="dbtn" data-k="${k}" aria-pressed="${on(k)}">${kitPic(k, e)}${A.esc(t)}</button>`).join("")}</div>
      <p class="note">Las recetas que necesitan algo que no tienes no saldrán. Si una se puede hacer en el horno o en la freidora, sale con tener uno de los dos.</p>
    </div>
    <div class="bfoot"><span id="kcount"></span><button class="btn" type="button" id="kdone">${back ? "Seguir" : "Ver recetas"}</button></div>`;
  const count = () => { const n = recipes.filter((r) => allowed(r)).length; $$("kcount").innerHTML = `<b>${n}</b> de ${recipes.length} recetas para ti`; };
  count();
  $$("kgrid").onclick = (e) => {
    const b = e.target.closest("[data-k]"); if (!b) return;
    A.st.kit ??= KIT.map((k) => k[0]);
    const k = b.dataset.k, i = A.st.kit.indexOf(k);
    if (i >= 0) A.st.kit.splice(i, 1); else A.st.kit.push(k);
    b.setAttribute("aria-pressed", String(i < 0));
    A.buzz(); A.save(); count();
  };
  $$("cback").onclick = () => cookBack();
  $$("kdone").onclick = () => { A.st.kit ??= KIT.map((k) => k[0]); A.save(); if (back) { ui.kitBack = null; back(); } else showList(); };
}

// ---------- «La he hecho»: veces, estrellas y tu nota ----------
// st.cooked = { nombre: { n: veces, last: "2026-11-18", stars: 1-5, note: "menos sal" } }
const cooked = () => (A.st.cooked ??= {});
const doneOf = (r) => { const c = cooked()[r.n]; return c?.n ? c : null; };
// Una vez al día como mucho: acabar el paso a paso y luego tocar «La he hecho hoy» no la cuenta dos veces.
function markCooked(r) { const c = (cooked()[r.n] ??= { n: 0 }); if (c.last === ymd() && c.n) return false; c.n++; c.last = ymd(); A.save(); return true; }
const dayTxt = (d) => d === ymd() ? "hoy" : new Date(`${d}T12:00`).toLocaleDateString("es-ES", { day: "numeric", month: "long" });
const starsHTML = (v, big) => `<div class="stars${big ? " big" : ""}" role="group" aria-label="Tus estrellas">${[1, 2, 3, 4, 5].map((k) =>
  `<button type="button" data-star="${k}" aria-pressed="${k <= (v ?? 0)}" aria-label="${k} ${k === 1 ? "estrella" : "estrellas"}">★</button>`).join("")}</div>`;
function doneBoxHTML(r) {
  const c = cooked()[r.n], d = doneOf(r);
  return `<h3 class="cgroup">¿La has hecho?</h3><div class="rdone-in">
    <p class="rdone-t">${d ? `✓ La has hecho <b>${plural(d.n, "vez", "veces")}</b> · la última ${dayTxt(d.last)}` : "Márcala y apunta cómo te ha salido para la próxima vez."}</p>
    ${comReady() && !r.mine ? "" : starsHTML(c?.stars)}
    <label class="vh" for="rnote">Tu nota</label><textarea id="rnote" class="rnote" rows="2" placeholder="Tu nota: menos sal, 5 minutos más de horno…">${A.esc(c?.note ?? "")}</textarea>
    <div class="row"><button type="button" class="btn ghost small" data-did>✓ La he hecho hoy</button>${d ? `<button type="button" class="lnk" data-undid>Quitar una vez</button>` : ""}</div></div>`;
}
function wireDoneBox(r, box, after) {
  if (!box) return;
  const repaint = () => { box.innerHTML = doneBoxHTML(r); };
  box.onclick = (e) => {
    const s = e.target.closest("[data-star]");
    if (s) {
      const c = (cooked()[r.n] ??= { n: 0 }), v = +s.dataset.star;
      c.stars = c.stars === v ? v - 1 : v;
      if (!c.n) { c.n = 1; c.last = ymd(); }
      A.buzz(); A.save(); after ? after() : repaint(); return;
    }
    if (e.target.closest("[data-did]")) { const nw = markCooked(r); A.buzz(20); A.setStatus(nw ? `👩‍🍳 Apuntado: has hecho ${r.n}.` : `👩‍🍳 Ya estaba apuntado que la has hecho hoy.`); repaint(); return; }
    if (e.target.closest("[data-undid]")) { const c = cooked()[r.n]; c.n = Math.max(0, c.n - 1); A.save(); repaint(); }
  };
  let t;
  box.oninput = (e) => {
    if (!e.target.matches(".rnote")) return;
    clearTimeout(t);
    t = setTimeout(() => { const c = (cooked()[r.n] ??= { n: 0 }); c.note = e.target.value.trim().slice(0, 300); A.save(); }, 400);
  };
}
// Al terminar el paso a paso: «¡Que aproveche!» y qué tal ha salido.
function showDone(id) {
  const r = recipes[id]; if (!r) return;
  setView("done"); ui.id = id;
  A.setTitle(r.n, true);
  const c = cooked()[r.n];
  A.body().innerHTML = `
    <button type="button" class="back" id="cback">‹ Receta</button>
    <div class="donescr" id="donescr">
      ${r.foto ? `<span class="done-ph" aria-hidden="true">${dishPhoto(r.foto.img, r.e)}</span>` : `<span class="done-art" aria-hidden="true">${A.esc(r.e)}</span>`}
      <h2>¡Que aproveche! 🎉</h2>
      <p class="done-sub">${c.n === 1 ? "Es la primera vez que haces esta receta." : `Ya la has hecho ${c.n} veces.`}</p>
      <p class="done-q">¿Qué tal te ha salido?</p>
      ${starsHTML(c.stars, true)}
      <label class="vh" for="dnote">Tu nota</label>
      <textarea id="dnote" class="rnote" rows="3" placeholder="Apunta algo para la próxima: menos sal, 5 minutos más de horno…">${A.esc(c.note ?? "")}</textarea>
    </div>
    <div class="bfoot"><button type="button" class="btn ghost" id="dskip">Ahora no</button><button type="button" class="btn" id="dsave">Guardar</button></div>`;
  $$("donescr").onclick = (e) => {
    const s = e.target.closest("[data-star]"); if (!s) return;
    const v = +s.dataset.star; c.stars = c.stars === v ? v - 1 : v; A.buzz(); A.save();
    for (const b of $$("donescr").querySelectorAll("[data-star]")) b.setAttribute("aria-pressed", String(+b.dataset.star <= c.stars));
  };
  const save = () => { c.note = $$("dnote").value.trim().slice(0, 300); A.save(); };
  $$("cback").onclick = () => { save(); cookBack(); };
  $$("dskip").onclick = () => showRecipe(id);
  $$("dsave").onclick = () => { save(); A.setStatus(`¡Que aproveche! Guardado en «Ya hechas».`); showRecipe(id); };
}

// ---------- «Con lo que tengo»: te pregunto paso a paso ----------
// Una pregunta por pantalla con fotos grandes que se tocan: con qué quieres cocinar, qué cocina, qué más tienes,
// para cuántos, cuánto tiempo y si puedes comprar algo. Al final, las recetas que mejor encajan con todo eso.
// Lo de los aparatos y las alergias solo se pregunta la primera vez. «Ayúdame a elegir» en Recetas abre lo mismo.
const stapleNames = once(() => new Set(STAPLES.map(norm)));
const SWEET = /Dulce|Bizcocho|Postres|Batidos/;
const isDulce = (r) => { const ts = Object.values(r.m ?? {}).flat(); return r.tags.includes("Postres") || (ts.length > 0 && ts.every((t) => SWEET.test(t))); };
// El nombre y los 3 primeros ingredientes de verdad: lo que manda en el plato.
const mainOf = (r) => (r._main ??= norm([r.n, ...r.i.map((x) => x[0]).filter((n) => !stapleNames().has(norm(n))).slice(0, 3)].join(" | ")));
// [valor, texto, icono, cómo se reconoce, receta de la que sale la foto]
const TW_CON = [
  ["pollo", "Pollo", "🍗", /pollo|pechuga|muslo|alitas|pavo/, "Pollo al ajillo"],
  ["carne", "Carne", "🥩", /ternera|cerdo|lomo|carne|chuleta|costilla|cordero|solomillo|hamburguesa|chorizo|salchich|albondiga|secreto|presa|panceta|bacon/, "Estofado de ternera"],
  ["pescado", "Pescado y marisco", "🐟", /merluza|salmon|bacalao|atun|lubina|dorada|sardina|gamba|langostino|calamar|mejillon|pulpo|sepia|boqueron|pescado|marisco|almeja|rape|caballa|emperador/, "Salmón en freidora de aire con limón"],
  ["huevos", "Huevos", "🥚", /huevo/, "Huevos rotos con jamón"],
  ["pasta", "Pasta", "🍝", /pasta|macarr|espagu|fideo|tallar|lasana|noqui|gnocchi|tortellini|penne|tagliatel|spaghetti|ramen|noodle/, "Espaguetis a la carbonara"],
  ["arroz", "Arroz", "🍚", /arroz|paella|risotto/, "Paella de marisco"],
  ["legumbres", "Legumbres", "🫘", /garbanzo|lenteja|alubia|judion|habas|hummus|falafel/, "Lentejas con chorizo"],
  ["verdura", "Verduras", "🥦", /calabac|berenjena|pimiento|espinaca|brocoli|coliflor|champin|seta|calabaza|alcachofa|puerro|judias verdes|zanahoria|lechuga|pepino|esparrago|verdura|acelga|guisante|aguacate/, "Pisto manchego"],
  ["patata", "Patatas", "🥔", /patata/, "Patatas bravas"],
  ["queso", "Queso y jamón", "🧀", /queso|jamon|mozzarella|brie|parmesano/, "Croquetas de jamón"],
  ["dulce", "Algo dulce", "🍰", null, "Tarta de queso al horno"],
  ["*", "Sorpréndeme", "✨", null, null],
];
const TW_CON_M = new Map(TW_CON.map((c) => [c[0], c]));
const inZ = (...zs) => (r) => zs.includes(r.z);
const TW_COC = [
  ["casera", "Casera", "🇪🇸", (r) => r.tags.includes("Española") || (!r.z && !r.tags.includes("Internacional")), "Tortilla de patatas"],
  ["italiana", "Italiana", "🇮🇹", inZ("Italia"), "Pizza margarita"],
  ["asia", "Asiática", "🥢", inZ("China", "Japón", "Tailandia", "India", "Corea del Sur", "Vietnam", "Indonesia", "Filipinas", "Hawái"), "Pad thai de gambas"],
  ["latina", "Mexicana y latina", "🌮", inZ("México", "Perú", "Venezuela", "Argentina", "Brasil", "Cuba", "Colombia", "Chile", "Jamaica"), "Tacos al pastor"],
  ["arabe", "Árabe y griega", "🧆", inZ("Marruecos", "Túnez", "Líbano", "Turquía", "Egipto", "Grecia", "Senegal"), "Falafel con salsa de yogur"],
  ["mundo", "Americana y europea", "🍔", inZ("Estados Unidos", "Francia", "Reino Unido", "Suecia", "Portugal", "Hungría", "Austria", "Polonia"), "Hamburguesa clásica casera"],
  ["*", "Me da igual", "🌍", null, null],
];
const TW_COC_M = new Map(TW_COC.map((c) => [c[0], c]));
const conOK = (r, sel = ["*"]) => sel.some((v) => v === "*" ? !isDulce(r) : v === "dulce" ? isDulce(r) : !isDulce(r) && TW_CON_M.get(v)?.[3].test(mainOf(r)));
const cocOK = (r, sel = ["*"]) => sel.some((v) => v === "*" || TW_COC_M.get(v)?.[3](r));
const PAX_E = ["🙋", "👫", "👨‍👩‍👦", "👨‍👩‍👧‍👦", "👨‍👩‍👧‍👦", "🎉"];
const TW_ICON = { kit: "🍳", alg: "🛡️", con: "🍽️", coc: "🌍", casa: "🧺", pax: "👥", t: "⏱️", compra: "🛒" };
const fotoOf = (n) => n && recipes.find((r) => r.n === n)?.foto?.img;
const twBase = () => recipes.filter((r) => !r.com && allowed(r));
const twFits = (a) => twBase().filter((r) => conOK(r, a.con) && cocOK(r, a.coc));
// Lo que gastas de lo que tienes en casa (sin contar sal, aceite…): cuanto más, mejor.
const usesHome = (r) => { const st = new Set(STAPLES.map(key)); return ingsOf(r).filter((i) => !i.opt && !st.has(i.k) && has(i.k)).length; };

function twQ(id) {
  const a = ui.tw.a;
  if (id === "kit") return { say: "¡Hola! Te hago unas preguntas rápidas y te digo qué cocinar.", q: "¿Qué tienes en tu cocina?", hint: "Toca todo lo que tengas. Solo te lo pregunto esta vez.", multi: true, cols: 3, pics: true,
    opts: KIT.map(([k, e, t]) => [k, t, e, "", `@${KIT_PHOTO[k] ?? k}`]) };
  if (id === "alg") return { say: "Así no te enseño nada que no podáis comer.", q: "¿Alguien tiene alergias o no come algo?", cols: 2,
    opts: [["no", "Comemos de todo", "🍽️"], ["si", "Sí, quiero marcarlo", "🛡️"]] };
  if (id === "con") return { say: "¡Vamos a cocinar! 👋", q: "¿Con qué quieres cocinar?", hint: "Puedes tocar varias.", multi: true, cols: 3, pics: true,
    opts: TW_CON.map(([v, l, e, , f]) => [v, l, e, "", f]) };
  if (id === "coc") {
    const base = twBase().filter((r) => conOK(r, a.con));
    return { say: "¿De qué te apetece hoy?", q: "¿Qué tipo de cocina?", hint: "Puedes tocar varias.", multi: true, cols: 2, pics: true,
      opts: TW_COC.map(([v, l, e, fn, f]) => { const n = v === "*" ? base.length : base.filter(fn).length; return [v, l, e, plural(n, "receta", "recetas"), f, !n]; }) };
  }
  if (id === "pax") return { say: "Así te calculo las cantidades.", q: "¿Para cuántas personas?", cols: 3, pics: true,
    opts: [1, 2, 3, 4, 5, 6].map((n) => [String(n), n === 6 ? "6 o más" : n === 1 ? "Solo yo" : `${n} personas`, PAX_E[n - 1], "", `@Mesa ${n}`]) };
  if (id === "t") return { say: "Sin agobios.", q: "¿Lo quieres rápido?", cols: 2, pics: true,
    opts: [["15", "Rapidísimo", "⚡", "15 min o menos", "Ensalada caprese"], ["30", "Rápido", "⏱️", "Media hora", "Espaguetis al pesto con tomates cherry"], ["60", "Con calma", "🕐", "Una hora", "Lasaña de carne"], ["999", "Sin prisa", "😌", "Lo que haga falta", "Estofado de ternera"]] };
  if (id === "compra") return { say: "Última pregunta.", q: "¿Puedes comprar algo?", cols: 2,
    opts: [["0", "No, solo lo que tengo", "🏠", "Sin salir de casa"], ["2", "Sí, si es poquito", "🛒", "Hasta 2 cosas"], ["9", "Me da igual", "🛍️", "Compro lo que haga falta"]] };
}

function startTengo(home = false) {
  warmGroup("@Mesa");
  const d = diet(), last = A.st.tw ?? {};
  const qs = [...(A.st.kit ? [] : ["kit"]), ...(d.asked || d.evita.length || d.tipo ? [] : ["alg"]), "con", "coc", "casa", "pax", "t", "compra"];
  // Lo de la última vez sale ya marcado para ir más rápido.
  ui.tw = { qs, i: 0, a: {}, labels: {}, sel: { con: [...(last.con ?? [])], coc: [...(last.coc ?? [])] }, last, home, seed: Date.now() % 100000, n: 10,
    kit: A.st.kit ? [...A.st.kit] : ["fuego", "horno", "micro"], more: false };
  keepScroll();
  showTw();
}
const startAsk = () => startTengo(false);
const showTengo = () => startTengo(true);
function twAnswer(id, v, label) {
  const k = ui.tw;
  k.a[id] = v; k.labels[id] = label; k.n = 10;
  if (id === "alg") { diet().asked = true; A.save(); }
  if (["con", "coc", "pax", "t", "compra"].includes(id)) { A.st.tw = { ...(A.st.tw ?? {}), [id]: v }; A.save(); }
  // Sigue por la siguiente sin contestar; si ya estaban todas (se cambió una desde el final), al resultado.
  const at = k.qs.indexOf(id), next = k.qs.findIndex((q, j) => j > at && k.a[q] == null);
  k.i = next < 0 ? k.qs.length : next;
  if (id === "alg" && v === "si") { ui.dietBack = showTw; return showDiet(); }
  showTw();
}
// Un paso atrás dentro del asistente; false si ya estás en el primero.
function twBack() {
  const k = ui.tw; if (!k || !k.i) return false;
  k.i--; A.buzz(); showTw(); return true;
}
function twPick() {
  const k = ui.tw, a = k.a, T = +a.t, max = +a.compra, rand = rng(k.seed);
  const fits = twFits(a).map((r) => ({ r, c: check(r) }));
  const ok = (x, t, m) => x.r.t <= t && x.c.missing.length <= m;
  let pool = fits.filter((x) => ok(x, T, max)), relaxed = "";
  if (pool.length < 4 && max < 9) { pool = fits.filter((x) => ok(x, T, max + 2)); relaxed = "compra"; }
  if (pool.length < 4 && T < 999) { pool = fits.filter((x) => ok(x, 999, max + 2)); relaxed = "tiempo"; }
  if (pool.length < 4) { pool = twBase().filter((r) => conOK(r, a.con)).map((r) => ({ r, c: check(r) })).filter((x) => ok(x, T, max + 2)); relaxed = "cocina"; }
  if (pool.length < 4) { pool = fits.length >= 4 ? fits : twBase().map((r) => ({ r, c: check(r) })); relaxed = "todo"; }
  for (const x of pool) {
    const me = cooked()[x.r.n];
    x.u = usesHome(x.r);
    x.s = -x.c.missing.length * 3 + x.u * 1.2 + (isFav(x.r) ? 1.5 : 0) + (me?.stars ? me.stars - 3 : 0) + (x.r.foto ? 0.8 : 0)
      - (me?.last && (Date.now() - new Date(me.last)) / 864e5 < 7 ? 2 : 0) + rand() * 1.5;
  }
  pool.sort((x, y) => y.s - x.s);
  return { names: pool.map((x) => x.r.n), relaxed };
}
const twTile = ([v, l, e, sub, foto, off], j, on, pics) => {
  const img = pics && (foto?.[0] === "@" ? ingImg(foto) : fotoOf(foto));
  return `<button type="button" class="aq-t${pics ? " pic" : ""}${img ? "" : " nopic"}${v === "*" ? " any" : ""}" data-v="${A.esc(v)}" data-l="${A.esc(l)}" aria-pressed="${on}"${off ? " data-off" : ""} style="--h:${(j * 47 + 140) % 360}">
  ${img ? photoLayer(mini(img), "aq-img", img) : ""}<span class="aq-ck" aria-hidden="true">✓</span><span class="aq-ic" aria-hidden="true">${e}</span><b>${A.esc(l)}</b>${sub ? `<small>${A.esc(sub)}</small>` : ""}</button>`;
};
function twTop(k) {
  const shown = k.qs.filter((q) => q !== "kit" && q !== "alg"), cur = k.qs[k.i];
  const at = cur ? shown.indexOf(cur) : shown.length;
  return `<div class="tw-steps" role="img" aria-label="${!cur ? "Listo" : at >= 0 ? `Paso ${at + 1} de ${shown.length}` : "Antes de empezar"}">${shown.map((q, j) =>
    `<span class="tw-st${j < at ? " done" : j === at ? " cur" : ""}">${j < at ? "✓" : TW_ICON[q]}</span>`).join(`<i class="tw-ln" aria-hidden="true"></i>`)}</div>`;
}

// Cada pregunta empieza arriba del todo.
const twScroll = () => { A.body().scrollTop = 0; const q = $$("aq"); if (q) q.scrollTop = 0; };
function showTw() {
  const k = ui.tw; if (!k) return startTengo(true);
  setView(k.home ? "tengo" : "ask");
  const cur = k.qs[k.i];
  A.setTitle(k.home ? "Con lo que tengo" : "Te ayudo a elegir", !!k.i || !k.home);
  if (cur === "alg" && diet().asked && k.a.alg == null) { k.a.alg = "si"; k.labels.alg = "Sí, quiero marcarlo"; k.i++; return showTw(); }
  if (!cur) return showTwRes();
  if (cur === "casa") return showTwCasa();
  const q = twQ(cur);
  const sel = q.multi ? (cur === "kit" ? k.kit : (k.sel[cur] ??= [].concat(k.a[cur] ?? []))) : null;
  const was = k.a[cur] ?? k.last[cur];
  const on = (v) => q.multi ? sel.includes(v) : was === v;
  A.body().innerHTML = `
    <div class="aq tw" id="aq">${twTop(k)}
      <div class="aq-chef"><span class="aq-av" aria-hidden="true">👩‍🍳</span><p>${A.esc(q.say)}</p></div>
      <h2 class="aq-q">${A.esc(q.q)}</h2>${q.hint ? `<p class="aq-hint">${A.esc(q.hint)}</p>` : ""}
      <div class="aq-grid c${q.cols}${q.pics ? " pics" : ""}" id="aqgrid" role="group" aria-label="${A.esc(q.q)}">${q.opts.map((o, j) => twTile(o, j, on(o[0]), q.pics)).join("")}</div>
    </div>
    <div class="bfoot"><button type="button" class="btn ghost" id="aqprev"${k.i ? "" : " disabled"}>‹ Atrás</button>
      ${q.multi ? `<button type="button" class="btn" id="aqnext"${sel.length ? "" : " disabled"}>Siguiente ›</button>` : `<span>Toca una opción</span>`}</div>`;
  twScroll();
  $$("aqprev").onclick = () => twBack();
  $$("aqgrid").onclick = (e) => {
    const b = e.target.closest("[data-v]"); if (!b) return;
    const v = b.dataset.v;
    A.buzz();
    if (!q.multi) {
      for (const x of $$("aqgrid").children) x.setAttribute("aria-pressed", String(x === b));
      $$("aqgrid").classList.add("chosen");
      setTimeout(() => twAnswer(cur, v, b.dataset.l), 260);
      return;
    }
    // «Me da igual» quita lo demás, y al revés.
    if (v === "*") sel.splice(0, sel.length, "*");
    else { const z = sel.indexOf("*"); if (z >= 0) sel.splice(z, 1); const i = sel.indexOf(v); if (i >= 0) sel.splice(i, 1); else sel.push(v); }
    for (const x of $$("aqgrid").children) x.setAttribute("aria-pressed", String(sel.includes(x.dataset.v)));
    $$("aqnext").disabled = !sel.length;
  };
  if ($$("aqnext")) $$("aqnext").onclick = () => {
    if (!sel.length) return;
    A.buzz();
    const names = q.opts.filter((o) => sel.includes(o[0])).map((o) => o[1]);
    if (cur === "kit") { A.st.kit = [...sel]; A.save(); return twAnswer("kit", "ok", sel.length === KIT.length ? "Tengo de todo" : names.join(", ")); }
    twAnswer(cur, [...sel], names.length > 2 ? `${names.slice(0, 2).join(", ")} +${names.length - 2}` : names.join(" y "));
  };
}

// «¿Qué más tienes en casa?»: los ingredientes que salen en las recetas que encajan, con su foto.
// Arriba se ve al momento cuántas recetas te salen ya.
function showTwCasa() {
  const k = ui.tw, fits = twFits(k.a), st = new Set(STAPLES.map(key));
  const uses = new Map(), names = new Map();
  for (const r of fits) for (const i of ingsOf(r)) if (!i.opt && !st.has(i.k)) { uses.set(i.k, (uses.get(i.k) ?? 0) + 1); names.set(i.k, i.n); }
  const { names: allN } = tgPool();
  for (const [kk, n] of allN) if (!names.has(kk)) { names.set(kk, n); uses.set(kk, 0); }
  // El orden se fija al entrar (lo que ya tienes primero) para que no salten al tocar.
  const order = [...names.keys()].sort((x, y) => has(y) - has(x) || uses.get(y) - uses.get(x));
  A.body().innerHTML = `
    <div class="aq tw" id="aq">${twTop(k)}
      <div class="aq-chef"><span class="aq-av" aria-hidden="true">👩‍🍳</span><p>Ahora mira tu nevera y tu despensa.</p></div>
      <h2 class="aq-q">¿Qué más tienes en casa?</h2><p class="aq-hint">Toca lo que tengas. Me acuerdo para la próxima vez.</p>
      <div class="tw-live" id="twlive" aria-live="polite"></div>
      <label class="vh" for="tgq">Buscar ingrediente</label>
      <input id="tgq" class="bsearch" type="search" placeholder="🔍 Busca: pollo, arroz, tomate…" autocomplete="off" enterkeyhint="search">
      <div class="tg-grid tw-ings" id="tggrid"></div>
      <div class="tg-foot">
        ${A.st.history.at(-1) ? `<button type="button" class="cact" id="tglast">🧾 Lo de mi última compra</button>` : ""}
        <button type="button" class="cact" id="tgexp">⏰ Caducidades</button></div>
    </div>
    <div class="bfoot"><button type="button" class="btn ghost" id="aqprev">‹ Atrás</button><button type="button" class="btn" id="aqnext">Siguiente ›</button></div>`;
  twScroll();
  const live = () => {
    const rows = fits.map((r) => check(r).missing.length), ready = rows.filter((m) => !m).length, close = rows.filter((m) => m > 0 && m <= 2).length;
    $$("twlive").innerHTML = ready ? `<span class="tw-big">🎉 ${ready}</span><span>${ready === 1 ? "receta que ya puedes hacer" : "recetas que ya puedes hacer"}${close ? ` · y ${close} si compras 1 o 2 cosas` : ""}</span>`
      : close ? `<span class="tw-big">🛒 ${close}</span><span>${close === 1 ? "receta" : "recetas"} comprando solo 1 o 2 cosas. ¡Toca más cosas!</span>`
      : `<span class="tw-big">🧺</span><span>Toca lo que tienes y te digo cuántas recetas salen.</span>`;
  };
  const grid = () => {
    const qt = tokens($$("tgq").value), alts = (w) => [w, ...(TG_SYN[w] ?? [])];
    const ks = order.filter((kk) => qt.every((w) => alts(w).some((x) => kk.split(" ").some((t) => t.startsWith(x)))));
    const limit = qt.length || k.more ? ks.length : 18;
    $$("tggrid").innerHTML = ks.slice(0, limit).map((kk) => {
      const n = names.get(kk);
      return `<button type="button" class="tg-it" data-k="${A.esc(kk)}" data-n="${A.esc(n)}" aria-pressed="${has(kk)}"><span class="tg-e ph" aria-hidden="true">${ingPic(n)}</span><span class="tg-l">${A.esc(n)}</span></button>`;
    }).join("") + (!ks.length ? `<p class="note">No encuentro «${A.esc($$("tgq").value)}».</p>` : "")
      + (ks.length > limit ? `<button type="button" class="btn ghost tg-more" id="tgmore">Ver más ingredientes (${ks.length - limit})</button>` : "");
  };
  live(); grid();
  const ps = photoStore();
  if (ps && !P().cat(ps)) P().load(ps).then(() => { if (ui.tw?.qs[ui.tw.i] === "casa" && $$("tggrid")) grid(); }).catch(() => {});
  let tmo;
  $$("tgq").oninput = () => { clearTimeout(tmo); tmo = setTimeout(grid, 140); };
  $$("tggrid").onclick = (e) => {
    if (e.target.closest("#tgmore")) { k.more = true; return grid(); }
    const b = e.target.closest("[data-k]"); if (!b) return;
    const p = pantry(), kk = b.dataset.k;
    if (kk in p) { delete p[kk]; delete exps()[kk]; } else p[kk] = b.dataset.n;
    b.setAttribute("aria-pressed", String(kk in p));
    A.buzz(); A.save(); live();
  };
  const last = $$("tglast");
  if (last) last.onclick = () => { learnPurchase(A.st.history.at(-1).items); A.save(); A.buzz(); live(); grid(); A.setStatus("Marcado lo de tu última compra."); };
  $$("tgexp").onclick = () => { ui.pantryBack = true; ui.pmode = "exp"; showPantry(); };
  $$("aqprev").onclick = () => twBack();
  $$("aqnext").onclick = () => {
    A.buzz();
    const n = Object.keys(pantry()).filter((kk) => !st.has(kk)).length;
    twAnswer("casa", "ok", n ? `🧺 ${plural(n, "cosa", "cosas")} en casa` : "🧺 Nada en casa");
  };
}

function showTwRes() {
  const k = ui.tw, a = k.a, pax = +a.pax;
  if (!k.res) k.res = twPick();
  const list = k.res.names.map((nm) => recipes.find((r) => r.n === nm)).filter(Boolean), shown = list.slice(0, k.n);
  const store = costStore();
  const ready = list.filter((r) => !check(r).missing.length).length;
  const note = { compra: "Con lo que tienes no llega: te pongo las que necesitan muy poquito.", tiempo: "No hay tantas tan rápidas: te pongo también alguna más larga.",
    cocina: "De esa cocina hay pocas: te pongo de otras.", todo: "Con todo lo que me has dicho hay pocas: mira estas." }[k.res.relaxed];
  const chips = k.qs.filter((id) => id !== "kit" && id !== "alg").map((id) => `<button type="button" class="aq-chip" data-go="${id}">${A.esc(k.labels[id] ?? "")}</button>`).join("");
  const card = (r) => {
    const c = check(r), miss = c.missing.filter((i) => !i.gone), co = store && P().cat(store) ? costOf(r, store, pax) : null;
    return `<button type="button" class="tw-card" data-r="${r.id}">
      <span class="tw-ph${r.foto ? "" : " noph"}" style="--h:${hue(r.n)}">${dishPhoto(r.foto?.img, r.e)}
        <span class="tw-badge${miss.length ? "" : " ok"}">${miss.length ? `🛒 Falta ${miss.length}` : "✓ Lo tienes todo"}</span>${r.z ? `<span class="tw-flag">${FLAGS[r.z] ?? "🌍"}</span>` : ""}</span>
      <span class="tw-in"><b>${A.esc(r.n)}</b>
        <span class="tw-meta"><span>⏱ ${mins(r.t)}</span>${co?.ok ? `<span>💶 ${P().eur(co.per)}/ración</span>` : ""}${isFav(r) ? "<span>❤️</span>" : ""}</span>
        ${miss.length ? `<small class="tw-miss">Te falta: ${A.esc(miss.map((i) => i.n.toLowerCase()).join(", "))}</small>` : ""}</span></button>`;
  };
  A.body().innerHTML = `
    <div class="aq tw" id="aq">${twTop(k)}
      <div class="aq-chef"><span class="aq-av" aria-hidden="true">👩‍🍳</span><p>${list.length ? `¡Listo! ${ready ? `<b>${plural(ready, "receta", "recetas")}</b> sin comprar nada. ` : ""}Para ${plural(pax, "persona", "personas")}, mira estas.` : "Vaya, con eso no encuentro ninguna receta. Toca una respuesta para cambiarla."}${note ? ` <small>${note}</small>` : ""}</p></div>
      <div class="aq-chips" aria-label="Tus respuestas (toca para cambiar)">${chips}</div>
      <div class="tw-res">${shown.map(card).join("")}</div>
      <div class="ask-more">${list.length > shown.length ? `<button type="button" class="btn ghost" id="twmore">Ver más (${list.length - shown.length})</button>` : ""}
        <button type="button" class="btn ghost" id="twagain">🔄 Otras ideas</button><button type="button" class="btn ghost" id="twreset">Empezar de nuevo</button></div>
    </div>`;
  twScroll();
  // Los precios salen en cuanto se carga el súper.
  if (store && !P().cat(store)) P().load(store).then(() => { if (ui.tw === k && !k.qs[k.i] && $$("aq")) showTwRes(); }).catch(() => {});
  $$("aq").onclick = (e) => {
    const b = e.target.closest("[data-r]");
    if (b) { const r = recipes[+b.dataset.r]; ui.from = "ask"; setServ(r, pax); return showRecipe(r.id); }
    const g = e.target.closest("[data-go]");
    if (g) { A.buzz(); k.i = k.qs.indexOf(g.dataset.go); k.res = null; return showTw(); }
    if (e.target.closest("#twmore")) { A.buzz(); k.n += 10; const y = $$("aq").scrollTop; showTwRes(); $$("aq").scrollTop = y; return; }
    if (e.target.closest("#twagain")) { A.buzz(); k.seed++; k.n = 10; k.res = null; showTwRes(); $$("aq").scrollTop = 0; return; }
    if (e.target.closest("#twreset")) { A.buzz(); return startTengo(k.home); }
  };
}
