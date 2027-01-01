// Baja en grande las fotos de las tarjetas de Inicio (las de data/recetas-fotos.json que empiezan por «Inicio») para
// recortarlas en vertical y que se vean nítidas (tools/inicio.py). Workflow «Fotos de recetas», modo «inicio».
import fs from "node:fs/promises";
const UA = "food-photo-picker/1.0 (node fetch)", wait = (ms) => new Promise((r) => setTimeout(r, ms));
const get = async (u) => { for (let i = 0; i < 4; i++) { const r = await fetch(u, { headers: { "User-Agent": UA } }).catch(() => null); if (r?.ok) return r; console.log(r?.status ?? "red", u.slice(0, 90)); await wait(Math.max(+(r?.headers.get("retry-after") ?? 0), 10 * (i + 1)) * 1000); } return null; };
await fs.mkdir("out/cand", { recursive: true });
const fotos = Object.entries(JSON.parse(await fs.readFile("data/recetas-fotos.json", "utf8"))).filter(([n, f]) => n.startsWith("Inicio") && /commons\.wikimedia/.test(f.fuente));
for (const [n, f] of fotos) {
  const u = new URL("https://commons.wikimedia.org/w/api.php");
  for (const [k, v] of Object.entries({ action: "query", format: "json", formatversion: "2", titles: decodeURIComponent(f.fuente.split("/wiki/")[1]).replace(/_/g, " "), prop: "imageinfo", iiprop: "url|size", iiurlwidth: "2560" })) u.searchParams.set(k, v);
  const ii = (await (await get(u.href))?.json())?.query?.pages?.[0]?.imageinfo?.[0]; if (!ii) { console.log("sin datos", n); continue; }
  const r = await get(ii.width <= 2560 ? ii.url : ii.thumburl); await wait(1500);
  if (r) { await fs.writeFile(`out/cand/${f.img.split("/").pop()}`, Buffer.from(await r.arrayBuffer())); console.log(n, `${ii.width}x${ii.height}`); }
}
