// Entiende frases como «apunta 2 kilos de naranjas, leche y quita los huevos»
// y busca cada producto en los catálogos de los supermercados. Todo funciona en el móvil, sin IA de pago.

export const norm = (s) => {
  s = String(s ?? "").toLowerCase();
  // La mayoría de nombres no llevan tildes: ahí se ahorra el paso lento (se llama miles de veces al abrir un catálogo).
  if (/[^\x00-\x7f]/.test(s)) s = s.normalize("NFD").replace(/[̀-ͯ]/g, "");
  return s.replace(/[-_/.,()'"]/g, " ").replace(/\s+/g, " ").trim();
};

// «limones» → «limon», «tomates» → «tomate», «naranjas» → «naranja»
export function stem(w) {
  if (w.length <= 3 || !w.endsWith("s")) return w;
  let s = w.slice(0, -1);
  if (s.endsWith("e") && /[lnrdzj]e$/.test(s) && s.length > 3) s = s.slice(0, -1);
  return s;
}

const STOP = new Set(["de", "del", "la", "las", "el", "los", "un", "una", "unos", "unas", "al", "y", "e", "para", "por", "favor", "mas", "algo", "poco", "pocos", "unas"]);
const SYN = { banana: "platano", cocacola: "coca cola", yogurt: "yogur", yoghourt: "yogur", jabon: "jabon", papel: "papel", huevo: "huevo", birra: "cerveza", pasta_dientes: "dentifrico" };

const PHRASES = [[/pasta de dientes|crema dental/g, "dentifrico"], [/espagueti/g, "spaghetti"]];

const HAS_PHRASE = /pasta de dientes|crema dental|espagueti/;
export function tokens(s) {
  let t = norm(s);
  if (HAS_PHRASE.test(t)) for (const [re, r] of PHRASES) t = t.replace(re, r);
  const out = [];
  for (const w of t.split(" ")) if (w && !STOP.has(w)) out.push(stem(SYN[w] ?? w));
  return out;
}

const NUMW = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, media: 0.5, medio: 0.5 };
const UNITS = "kilos?|kg|gramos?|g|litros?|l|paquetes?|botes?|bolsas?|latas?|botellas?|cajas?|docenas?|bandejas?|briks?|bricks?|packs?|tarros?|barras?|mallas?|rollos?|unidades?|piezas?";
const QTY_RE = new RegExp(`^(\\d+(?:[.,]\\d+)?|${Object.keys(NUMW).join("|")})\\s+(?:(${UNITS})\\s+)?(?:de\\s+)?(.+)$`, "i");

const ADD = /^(por favor\s+)?(ap[uú]ntame|apunta|a[ñn]ade|a[ñn]ádeme|pon(me)?|compra|agrega|mete|necesito|hay que comprar|falta|faltan|quiero|y)\b[:,]?\s*/i;
const REMOVE = /^(quita|qu[ií]tame|borra|elimina|saca|tacha)\b\s*/i;
const CHECK = /^(ya\s+(he\s+)?(comprado|tengo|cogido|cog[ií])|marca(\s+como\s+comprado)?|tengo)\b\s*/i;
const VERB_SPLIT = /\s*(?:,|;|\by\b)?\s*(?=\b(?:quita|qu[ií]tame|borra|elimina|saca|tacha|ya tengo|ya he comprado|ya he cogido|apunta|ap[uú]ntame|a[ñn]ade|pon|ponme|necesito)\b)/i;

export function parseQty(text) {
  const m = text.trim().match(QTY_RE);
  if (!m) return { query: text.trim(), qty: "", count: 1 };
  const n = NUMW[m[1].toLowerCase()] ?? parseFloat(m[1].replace(",", "."));
  // «0 yogures» es un despiste: se apunta uno.
  if (!(n > 0)) return { query: m[3].trim(), qty: "", count: 1 };
  const unit = m[2] ? m[2].toLowerCase() : "";
  const count = !unit || /paquete|bote|bolsa|lata|botella|caja|bandeja|brik|brick|pack|tarro|barra|malla|rollo|unidad|pieza/.test(unit) ? n : 1;
  return { query: m[3].trim(), qty: unit ? `${String(n).replace(".", ",")} ${unit}` : `${n}`, count };
}

// Devuelve una lista de acciones: { op: "add" | "remove" | "check", query, qty, count }
export function parseCommand(text) {
  const acts = [];
  // «1,5 kg» o «1.5 kg» es un número con decimales, no dos cosas: la coma se guarda aparte para no cortar ahí.
  const clean = String(text).replace(/(\d)[.,](\d)/g, "$1\u0001$2").replace(/(^|[\s,;])-\s*(?=\d)/g, "$1").replace(/[.!¡¿?]+/g, " ").trim();
  for (let clause of clean.split(VERB_SPLIT).filter((c) => c && c.trim())) {
    clause = clause.trim();
    let op = "add";
    if (REMOVE.test(clause)) { op = "remove"; clause = clause.replace(REMOVE, ""); }
    else if (CHECK.test(clause)) { op = "check"; clause = clause.replace(CHECK, ""); }
    else clause = clause.replace(ADD, "");
    const parts = clause.split(/\s*(?:,|;|\by\b|\be\b|\bmas\b|\bmás\b|\btambien\b|\btambién\b)\s*/i)
      .map((p) => p.replace(/^(de|del|la|las|el|los|unos|unas)\s+/i, "").trim())
      .filter(Boolean);
    for (const p of parts) acts.push({ op, ...parseQty(p.replace(/\u0001/g, ",")) });
  }
  return acts;
}

// Muchos móviles mandan frases «acumuladas» («leche», luego «leche en polvo»): devuelve solo lo nuevo.
export function voiceDelta(prev, t) {
  const pw = norm(prev).split(" ").filter(Boolean), tw = t.trim().split(/\s+/).filter(Boolean);
  if (!pw.length) return t.trim();
  const tn = tw.map(norm);
  let k = 0;
  while (k < pw.length && k < tn.length && tn[k] === pw[k]) k++;
  return k === pw.length ? tw.slice(k).join(" ") : t.trim();
}

// ---------- Búsqueda en catálogo ----------

export function indexCatalog(items, store) {
  for (const it of items) {
    if (store) it.s = store;
    it._t = tokens(it.n);
    it._first = it._t[0] || "";
  }
  return items;
}

export function score(it, qt, prefCat) {
  let s = 0;
  let miss = 0;
  for (const q of qt) {
    if (it._t.includes(q)) s += 3;
    else if (q.length >= 3 && it._t.some((t) => t.startsWith(q))) s += 2;
    else miss++;
  }
  if (miss && (qt.length < 2 || miss > qt.length / 3)) return -1;
  s -= miss * 2;
  if (it._first === qt[0]) s += 3;
  if (!miss && it._t.length === qt.length) s += 2;
  if (prefCat && it.c === prefCat) s += 2.5;
  s -= it._t.length * 0.25;
  s -= it.r * 0.0004;
  if (it.img) s += 0.5;
  if (it.p != null) s += 0.6; // con precio, mejor
  return s;
}

// Índice «palabra → productos que la llevan», para no mirar los miles de productos en cada letra que escribes.
// Se hace una vez por catálogo, la primera vez que se busca en él.
const INDEX = new WeakMap();
function wordIndex(catalog) {
  let ix = INDEX.get(catalog);
  if (ix && ix.n === catalog.length) return ix;
  const map = new Map();
  catalog.forEach((it, k) => { for (const t of it._t) { const a = map.get(t); if (!a) map.set(t, [k]); else if (a[a.length - 1] !== k) a.push(k); } });
  ix = { n: catalog.length, map, words: [...map.keys()].sort() };
  INDEX.set(catalog, ix);
  return ix;
}
// Posición de la primera palabra que no va antes que «q».
function firstAt(words, q) {
  let lo = 0, hi = words.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (words[m] < q) lo = m + 1; else hi = m; }
  return lo;
}

export function search(catalog, query, limit = 12) {
  const qt = tokens(query);
  const g = guess(query).cat;
  const prefCat = g === "Otros" ? null : g;
  if (!qt.length || !catalog.length) return [];
  const { map, words } = wordIndex(catalog), cand = new Set();
  for (const q of qt) {
    if (q.length < 3) { for (const k of map.get(q) ?? []) cand.add(k); continue; }
    for (let i = firstAt(words, q); i < words.length && words[i].startsWith(q); i++) for (const k of map.get(words[i])) cand.add(k);
  }
  const res = [];
  for (const k of cand) {
    const s = score(catalog[k], qt, prefCat);
    if (s > 0) res.push([s, k]);
  }
  res.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  return res.slice(0, limit).map((r) => catalog[r[1]]);
}

// ---------- Respaldo cuando un producto no está en el catálogo ----------

const GUESS = [
  // Nombres que antes caían en el dibujo de otro («estropajos» en «ajo») o en el carro.
  [/\bestropajo|\bbayeta/, "🧽", "Limpieza"], [/\bsuavizante|\bdetergente|\bquitamanchas/, "🧴", "Limpieza"], [/\blejia|\bfriegasuelos|\bfregona/, "🪣", "Limpieza"],
  [/\bbolsas? de basura/, "🗑️", "Limpieza"], [/\blimpiacristales|\blavavajillas/, "🫧", "Limpieza"],
  [/\bpapel (de cocina|higienico|de cocina absorbente)/, "🧻", "Higiene"], [/\bpanuelo|\bservilleta/, "🧻", "Higiene"],
  [/\bcepillos? de dientes|\bpasta de dientes|\bdentifrico/, "🪥", "Higiene"], [/\bmaquinilla|\bcuchillas? de afeitar/, "🪒", "Higiene"], [/\bjabon|\bgel de bano|\bgel de ducha/, "🧼", "Higiene"],
  [/\bcomida para gatos?|\barena para gatos?|\bpienso.*gato/, "🐱", "Bebé y mascotas"], [/\bcomida para perros?|\bpienso/, "🐶", "Bebé y mascotas"], [/\bpanal(es)?\b|\btoallita/, "👶", "Bebé y mascotas"],
  [/\bnatillas|\bcuajada/, "🍮", "Lácteos y huevos"], [/\binfusion|\bmanzanilla|\bte (verde|negro|rojo)/, "🍵", "Dulces y desayuno"], [/\bquesitos?\b/, "🧀", "Charcutería y quesos"],
  [/\bbogavante|\blangosta/, "🦞", "Pescado"], [/\bpulpo/, "🐙", "Pescado"], [/\banchoa|\bbonito\b/, "🐟", "Pescado"], [/\bconejo/, "🐰", "Carne"], [/\brabo de toro|\bcarrillera/, "🐄", "Carne"], [/\blacon\b/, "🍖", "Carne"],
  [/\bwhisky|\bbrandy|\bconac|\bron\b/, "🥃", "Bebidas"], [/\bseta|\bchampinon/, "🍄", "Frutas y verduras"], [/\bgrelos|\bapio|\brabano|\besparrago|\bespinaca/, "🥬", "Frutas y verduras"], [/\beneldo/, "🌿", "Frutas y verduras"],
  [/\balioli|\bajo en polvo/, "🧄", "Despensa"], [/\bzumaque|\bclavo\b/, "🧂", "Despensa"], [/\bcanelon/, "🍝", "Despensa"], [/\bplatano macho/, "🍌", "Frutas y verduras"], [/\bmacarron/, "🍝", "Despensa"],
  // Primero lo concreto, para que «salchichas» no caiga en «sal» ni «panceta» en «pan».
  [/\bmasa de pizza/, "🍕", "Panadería"], [/\bpan de hamburguesa/, "🍔", "Panadería"], [/\btortillas? de trigo|\bwrap|\bpan de pita|\bfajita/, "🫓", "Panadería"],
  [/\bhojaldre|\bmasa\b|\bempanadilla|\bbizcocho|\bsoletilla/, "🥐", "Panadería"],
  [/\bbebida de (avena|soja|almendra|arroz)/, "🥛", "Lácteos y huevos"], [/\bleche de coco|\bcoco\b/, "🥥", "Despensa"],
  [/\bsalchicha/, "🌭", "Carne"], [/\bbacon|\bpanceta|\btocino/, "🥓", "Carne"], [/\bcostilla|\bcordero|\bchuleta/, "🍖", "Carne"],
  [/\bmorcilla/, "🌭", "Charcutería y quesos"], [/\bmozzarella|\bburrata|\bmascarpone/, "🧀", "Charcutería y quesos"],
  [/\bcalamar|\bsepia|\bpulpo/, "🦑", "Pescado"], [/\bmejillon|\balmeja|\bberberecho/, "🦪", "Pescado"], [/\bgamba|\blangostino/, "🦐", "Pescado"],
  [/\batun fresco|\blubina|\bdorada|\bsardina|\bboquer|\bsurimi|\bpescado/, "🐟", "Pescado"],
  [/\bcaldo/, "🍲", "Despensa"], [/\bgelatina|\bflan\b/, "🍮", "Dulces y desayuno"],
  [/\bpimienta|\bpimenton|\bcomino|\bcanela|\bcurry|\bazafran|\bcolorante|\bguindilla|\bnuez moscada|\bsesamo|\bespecia/, "🧂", "Despensa"],
  [/\boregano|\blaurel|\btomillo|\bromero/, "🌿", "Despensa"], [/\bperejil|\bcilantro|\balbahaca|\bhierbabuena|\bmenta\b/, "🌿", "Frutas y verduras"],
  [/\bberenjena/, "🍆", "Frutas y verduras"], [/\bpuerro|\brucula|\bcanonigo|\brepollo|\bcol\b/, "🥬", "Frutas y verduras"], [/\bcalabaza\b/, "🎃", "Frutas y verduras"],
  [/\bcoliflor/, "🥦", "Frutas y verduras"], [/\bjudias? verde|\bguisante|\bedamame/, "🫛", "Frutas y verduras"], [/\bjengibre/, "🫚", "Frutas y verduras"],
  [/\bmaiz/, "🌽", "Despensa"], [/\blima\b|\blimas\b/, "🍋", "Frutas y verduras"], [/\bmango/, "🥭", "Frutas y verduras"], [/\bpina\b|\bpinas\b/, "🍍", "Frutas y verduras"],
  [/\barandano/, "🫐", "Frutas y verduras"], [/\bfrutos rojos|\bfrutas del bosque/, "🫐", "Frutas y verduras"], [/\bkiwi/, "🥝", "Frutas y verduras"],
  [/\bgranola|\bmuesli/, "🥣", "Despensa"], [/\bnori\b|\balga/, "🍙", "Despensa"], [/\btofu\b/, "🧈", "Despensa"], [/\bkimchi/, "🥬", "Despensa"],
  [/\bbatata|\bboniato/, "🍠", "Frutas y verduras"], [/\bcebollet|\bcebollino/, "🧅", "Frutas y verduras"], [/\bmenta\b|\bhierbabuena/, "🌿", "Frutas y verduras"],
  [/\bbrotes de soja/, "🌱", "Frutas y verduras"], [/\bbulgur|\byuca/, "🌾", "Despensa"], [/\baji\b|\bchipotle|\bsriracha|\bgochujang|\bwasabi/, "🌶️", "Despensa"],
  [/\banacardo|\bcacahuete/, "🥜", "Despensa"], [/\bcurcuma|\bgaram masala|\bpimienta de|\banis estrellado/, "🧂", "Especias y repostería"], [/\bchia\b/, "🌱", "Despensa"], [/\bnachos?\b/, "🌽", "Despensa"], [/\banis\b/, "🍶", "Despensa"], [/\bmenestra|\bverduras para wok/, "🥦", "Congelados"], [/\bgyoza/, "🥟", "Congelados"], [/\bcroqueta/, "🧆", "Congelados"],
  [/\bfideo|\blasana|\btallarin|\bgnocchi|\btortellini|\bpasta\b|\bmacarron|\bespagueti|\bspaghetti/, "🍝", "Despensa"],
  [/\bcuscus|\bquinoa/, "🌾", "Despensa"], [/\bgarbanzo|\blenteja|\balubia|\bjudion|\blegumbre/, "🫘", "Despensa"],
  [/\baceituna|\balcaparra/, "🫒", "Despensa"], [/\bnuez|\bnueces|\balmendra|\bfrutos secos|\bpasas\b|\bavellana|\bpistacho|\bcacahuete/, "🥜", "Despensa"],
  [/\bmiel\b/, "🍯", "Dulces y desayuno"], [/\bmermelada/, "🫙", "Dulces y desayuno"], [/\bavena|\bcopos/, "🥣", "Dulces y desayuno"],
  [/\bguacamole/, "🥑", "Despensa"], [/\bsalsa|\bmayonesa|\bketchup|\bmostaza|\bpesto|\btahini|\bhummus|\bvinagre/, "🫙", "Despensa"],
  [/\blevadura|\bmaicena|\bvainilla/, "🧂", "Despensa"],
  [/platano|banana/, "🍌", "Frutas y verduras"], [/manzana/, "🍎", "Frutas y verduras"], [/naranja|mandarina/, "🍊", "Frutas y verduras"],
  [/limon/, "🍋", "Frutas y verduras"], [/tomate/, "🍅", "Frutas y verduras"], [/patata/, "🥔", "Frutas y verduras"],
  [/cebolla/, "🧅", "Frutas y verduras"], [/ajo/, "🧄", "Frutas y verduras"], [/lechuga|ensalada/, "🥬", "Frutas y verduras"],
  [/zanahoria/, "🥕", "Frutas y verduras"], [/aguacate/, "🥑", "Frutas y verduras"], [/pimiento/, "🫑", "Frutas y verduras"],
  [/fresa/, "🍓", "Frutas y verduras"], [/sandia/, "🍉", "Frutas y verduras"], [/melon/, "🍈", "Frutas y verduras"],
  [/pepino|calabacin/, "🥒", "Frutas y verduras"], [/brocoli|espinaca|champi/, "🥦", "Frutas y verduras"], [/uva/, "🍇", "Frutas y verduras"], [/pera/, "🍐", "Frutas y verduras"],
  [/pollo|pavo/, "🍗", "Carne"], [/carne|ternera|cerdo|filete|hamburguesa/, "🥩", "Carne"],
  [/pescado|salmon|merluza|bacalao|gamba|langostino/, "🐟", "Pescado"],
  [/jamon|chorizo|salchichon|fuet|embutido/, "🥓", "Charcutería y quesos"], [/queso/, "🧀", "Charcutería y quesos"],
  [/leche|yogur|mantequilla|nata/, "🥛", "Lácteos y huevos"], [/huevo/, "🥚", "Lácteos y huevos"],
  [/\bpan\b|baguette|\bbarra/, "🥖", "Panadería"], [/croissant|bollo|magdalena/, "🥐", "Panadería"],
  [/arroz/, "🍚", "Despensa"], [/pasta|macarron|espagueti/, "🍝", "Despensa"], [/aceite/, "🫒", "Despensa"],
  [/atun|conserva|lata/, "🥫", "Despensa"], [/\bsal\b|azucar|harina/, "🧂", "Despensa"],
  [/galleta|oreo/, "🍪", "Dulces y desayuno"], [/chocolate|cacao|nutella/, "🍫", "Dulces y desayuno"], [/cafe/, "☕", "Dulces y desayuno"],
  [/cereal/, "🥣", "Dulces y desayuno"], [/agua/, "💧", "Bebidas"], [/cerveza/, "🍺", "Bebidas"], [/vino/, "🍷", "Bebidas"],
  [/zumo|refresco|cola/, "🧃", "Bebidas"], [/helado/, "🍨", "Congelados"], [/pizza/, "🍕", "Congelados"],
  [/detergente|lejia|friegasuelos|lavavajillas|limpia|estropajo|basura/, "🧽", "Limpieza"],
  [/papel higienico|champu|gel|jabon|dentifrico|pasta de dientes|desodorante|compresa/, "🧴", "Higiene"],
  [/panal|toallita|pienso|gato|perro/, "🍼", "Bebé y mascotas"],
];

const guessed = new Map();
export function guess(query) {
  let g = guessed.get(query);
  if (!g) {
    const q = norm(query), hit = GUESS.find(([re]) => re.test(q));
    g = hit ? { emoji: hit[1], cat: hit[2] } : { emoji: "🛍️", cat: "Otros" };
    if (guessed.size > 4000) guessed.clear();
    guessed.set(query, g);
  }
  return g;
}

export const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);
