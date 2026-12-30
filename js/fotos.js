// Dirección de la foto de un producto con el tamaño justo para la app: algunos súpers dan por defecto la foto de imprenta
// (hasta 700 KB en Dia). Aparte de lo demás para poder usarlo también desde tools/.
export function foto(u) {
  u = String(u ?? "");
  if (/imgix\.net/.test(u)) return u.replace(/([?&])h=\d+&w=\d+/, "$1h=300&w=300") + (/fm=/.test(u) ? "" : "&fm=webp&q=60");
  if (/^https:\/\/www\.dia\.es\/[^?]+$/.test(u)) return `${u}?imwidth=392`;
  return u;
}
