// Dirección de la foto de un producto con el tamaño justo para la app: algunos súpers dan por defecto la foto de imprenta
// (700 KB en Dia, 7 MB en Aldi). Aparte de lo demás para poder usarlo también desde tools/.
export function foto(u) {
  u = String(u ?? "");
  if (/imgix\.net/.test(u)) return /fm=/.test(u) ? u : `${u}${u.includes("?") ? "&" : "?"}fm=webp&q=60`; // la mitad de peso
  if (/^https:\/\/www\.dia\.es\/[^?]+$/.test(u)) return `${u}?imwidth=392`;
  // Consum da la dirección sin el «_001» final y así no existe: ninguna de sus fotos se veía.
  if (/aktiosdigitalservices\.com/.test(u)) return u.replace(/\/(\d+)\.jpg(\?.*)?$/, "/$1_001.jpg");
  // Las de Aldi vienen a tamaño de cartel (7 MB) si no se le pide el ancho así.
  if (/an-pcm\.com/.test(u) && !/\?width=/.test(u)) return u.replace(/\?.*$/, "") + "?width=300&format=webply&optimize=medium";
  return u;
}
