// Precios, números y fechas cortas en español, a mano: el formateador del navegador (Intl) tarda en arrancar
// justo cuando la app se está abriendo. Dan lo mismo que él.
const miles = (s) => (s.length > 4 ? s.replace(/\B(?=(\d{3})+$)/g, ".") : s);
// 1234.5 → «1234,50 €», 12345 → «12.345,00 €»
export function eur(n) {
  n = +n || 0;
  const [a, b] = (Math.round((Math.abs(n) + 1e-9) * 100) / 100).toFixed(2).split(".");
  return `${n < 0 && +`${a}.${b}` ? "-" : ""}${miles(a)},${b}\u00a0€`;
}
export const entero = (n) => `${n < 0 ? "-" : ""}${miles(String(Math.abs(Math.round(n))))}`;
const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"];
export const diaMes = (d) => { d = new Date(d); return `${d.getDate()} ${MES[d.getMonth()]}`; };
