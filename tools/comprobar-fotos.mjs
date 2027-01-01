// Comprueba que las fotos de los productos de cada súper se ven y no pesan demasiado, tal como las pide la app.
//   node tools/comprobar-fotos.mjs [cuántas por súper]
// Necesita salir a internet: se lanza con el workflow «Capturas».
import fs from "node:fs/promises";
import { foto } from "../js/tamano.js";

const N = +(process.argv[2] ?? 8), UA = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";
const pesa = async (u) => {
  try {
    const r = await fetch(u, { headers: { "User-Agent": UA, Accept: "image/avif,image/webp,*/*", Origin: "https://example.com" }, signal: AbortSignal.timeout(15000) });
    const b = await r.arrayBuffer();
    return { s: r.status, kb: Math.round(b.byteLength / 1024), cors: !!r.headers.get("access-control-allow-origin"), t: r.headers.get("content-type") };
  } catch (e) { return { s: 0, kb: 0, t: e.message }; }
};
const filas = await Promise.all((await fs.readdir("data/stores")).filter((f) => f.endsWith(".json")).map(async (f) => {
  const l = JSON.parse(await fs.readFile(`data/stores/${f}`, "utf8")).filter((p) => p.img);
  const m = await Promise.all(Array.from({ length: N }, async (_, i) => { const p = l[Math.floor((i + 0.5) * l.length / N)]; return [p, await pesa(foto(p.img))]; }));
  const ok = m.filter(([, r]) => r.s === 200), kb = ok.map(([, r]) => r.kb).sort((a, b) => a - b);
  return { súper: f.slice(0, -5), bien: `${ok.length}/${N}`, "KB medio": kb[kb.length >> 1] ?? 0, "KB máx": kb.at(-1) ?? 0, "se guardan": ok.some(([, r]) => r.cors), fallo: m.filter(([, r]) => r.s !== 200).slice(0, 2).map(([p, r]) => `${r.s} ${p.img}`).join(" · ") };
}));
console.table(filas);
