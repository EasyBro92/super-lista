// Sonda de un solo uso: qué variantes de dirección funcionan en Consum y Aldi.
import fs from "node:fs/promises";
const UA = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";
const go = async (u) => { try { const r = await fetch(u, { headers: { "User-Agent": UA, Accept: "image/avif,image/webp,*/*" }, signal: AbortSignal.timeout(15000) }); const b = await r.arrayBuffer(); console.log(r.status, Math.round(b.byteLength / 1024) + "KB", r.headers.get("content-type"), u); } catch (e) { console.log(0, e.message, u); } };
const c = JSON.parse(await fs.readFile("data/stores/consum.json", "utf8")), a = JSON.parse(await fs.readFile("data/stores/aldi.json", "utf8")).filter((p) => /an-pcm/.test(p.img));
for (const p of [a[3], a[90]]) { const b = p.img.replace(/\?.*/, ""); console.log(p.n); for (const q of ["?width=300", "?width=200", "?width=300&format=webp", "?width=300&format=webply&optimize=medium", "?width=300&format=jpg", "?width=300&quality=60", "?width=300&fmt=webp"]) await go(b + q); }
