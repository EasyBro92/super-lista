// De un solo uso: las mismas pantallas con la versión publicada y con la nueva, con fotos reales.
import { chromium } from "playwright";
const [ANTES, AHORA, OUT] = process.argv.slice(2);
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const it = (label, k) => ({ id: "i" + k, label, qty: "1", count: 1, done: false, prod: null, cat: "Otros", emoji: "🛒", added: 1000 + k });
const base = (store) => ({ lists: [{ id: "a", name: "Casa", store, items: [] }], current: "a", active: "a" });
const tab = (p, k) => p.evaluate((k) => { const d = document.querySelector("dialog[open]"); (d ?? document).querySelector(`.tabbar [data-tab="${k}"]`).click(); }, k);
async function pag(url, v) {
  const mk = async () => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: "block", locale: "es-ES", timezoneId: "Europe/Madrid" }); const p = await c.newPage(); await p.goto(url); await p.waitForSelector("#hcards .hcard"); await p.waitForTimeout(5000); return p; };
  const s = (p, n) => p.screenshot({ path: `${OUT}/cmp-${n}-${v}.jpg`, type: "jpeg", quality: 82 });
  const jobs = {
    async consum() { const p = await mk(); await tab(p, "list"); await p.evaluate(() => { document.querySelector("[data-stores]")?.click(); document.querySelector('[data-s="consum"]').click(); }); await p.waitForTimeout(3000); await p.fill("#q", "leche, huevos, tomates, plátanos, pechuga de pollo, arroz, aceite de oliva y yogures"); await p.click("#bar button[type=submit]"); await p.waitForTimeout(8000); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(800); await s(p, "consum"); },
    async carrefour() { const p = await mk(); await tab(p, "list"); await p.evaluate(() => { document.querySelector("[data-stores]")?.click(); document.querySelector('[data-s="carrefour"]').click(); }); await p.waitForTimeout(2500); await p.evaluate(() => document.querySelector("[data-browse]").click()); await p.waitForTimeout(2500); for (const c of ["Frutas", "Carne", "Limpieza"]) { await p.evaluate((c) => [...document.querySelectorAll("#btabs [data-tab]")].find((x) => x.textContent.includes(c)).click(), c); await p.waitForTimeout(6000); await s(p, `carrefour-${c.toLowerCase()}`); } },
    async cocina() { const p = await mk(); await p.evaluate(() => { const c = document.getElementById("hcards"); c.scrollLeft = c.scrollWidth; }); await p.waitForTimeout(2500); await s(p, "comunidad"); await tab(p, "recipes"); await p.waitForTimeout(2500); await s(p, "recetas"); await p.evaluate(() => document.getElementById("cmore").click()); await p.waitForTimeout(400); await p.evaluate(() => document.getElementById("ckit").click()); await p.waitForTimeout(2500); await s(p, "aparatos"); await p.evaluate(() => document.querySelector("#sheetGear").click()); await p.waitForTimeout(500); await p.evaluate(() => document.querySelector("#setDiet").click()); await p.waitForTimeout(4000); await s(p, "alergias"); await tab(p, "plan"); await p.waitForTimeout(3000); await s(p, "menu"); },
  };
  await Promise.all(Object.entries(jobs).map(([k, f]) => f().catch((e) => console.log("fallo", v, k, e.message.split("\n")[0]))));
}
await Promise.all([pag(ANTES, "antes"), pag(AHORA, "ahora")]);
await b.close();
