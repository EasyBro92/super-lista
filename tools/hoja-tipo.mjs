// Hoja con todas las fotos de muestra (js/tipo.js), para repasarlas a ojo. Se lanza con el workflow «Capturas».
//   node tools/hoja-tipo.mjs carpeta
import { chromium } from "playwright";
import { TIPO } from "../js/tipo.js";
import { foto } from "../js/tamano.js";
const OUT = process.argv[2] ?? ".", N = 100, all = Object.entries(TIPO);
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
await Promise.all(Array.from({ length: Math.ceil(all.length / N) }, async (_, k) => {
  const p = await b.newPage({ viewport: { width: 1300, height: 1500 } });
  await p.setContent(`<style>body{margin:6px;font:600 11px sans-serif;display:grid;grid-template-columns:repeat(10,1fr);gap:6px}div{text-align:center}img{width:112px;height:112px;object-fit:contain;display:block;margin:auto;background:#fdd}</style>`
    + all.slice(k * N, (k + 1) * N).map(([n, u]) => `<div><img src="${foto(/^\w+$/.test(u) ? `https://prod-mercadona.imgix.net/images/${u}.jpg?fit=crop&h=300&w=300` : u)}">${n}</div>`).join(""));
  await p.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 40000 }).catch(() => {});
  const mal = await p.evaluate(() => [...document.images].filter((i) => !i.naturalWidth).map((i) => i.parentElement.textContent));
  if (mal.length) console.log("No cargan:", mal.join(", "));
  await p.screenshot({ path: `${OUT}/tipo-${k + 1}.jpg`, type: "jpeg", quality: 80 });
}));
await b.close();
