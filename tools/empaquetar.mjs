// Junta y encoge el código de la app para publicarla: un solo archivo en vez de veinte, y sin comentarios ni espacios.
// Lo hace «Publicar web» justo antes de tools/version.mjs; en el repositorio el código se queda como está.
//   node tools/empaquetar.mjs   (usa esbuild; otra copia con ESBUILD=ruta)
// Si esbuild no está o falla, no toca nada: la app funciona igual sin empaquetar.
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

const VERSION = "0.25.12"; // fija, para que lo publicado no cambie solo
const run = (args) => process.env.ESBUILD ? execFileSync(process.env.ESBUILD, args, { stdio: ["ignore", "ignore", "inherit"] })
  : execFileSync("npx", ["--yes", `esbuild@${VERSION}`, ...args], { stdio: ["ignore", "ignore", "inherit"] });
const TARGET = "--target=es2022,safari16", tmp = await fs.mkdtemp(path.join(os.tmpdir(), "app-"));
const SUELTOS = ["js/qrcode.js", "js/tipo.js"]; // el QR se carga solo si hace falta; las fotos de muestra cambian a menudo y el resto del código no
const size = async (fs_) => (await Promise.all(fs_.map((f) => fs.stat(f)))).reduce((a, s) => a + s.size, 0);
try {
  const before = (await fs.readdir("js")).map((f) => `js/${f}`), antes = await size([...before, "styles.css"]);
  run(["js/app.js", "--bundle", "--format=esm", "--minify", "--charset=utf8", "--legal-comments=none", "--external:./tipo.js", TARGET, `--outfile=${tmp}/app.js`, `--metafile=${tmp}/meta.json`]);
  run(["styles.css", "--minify", "--charset=utf8", TARGET, `--outfile=${tmp}/styles.css`]);
  for (const f of SUELTOS) run([f, "--minify", "--charset=utf8", "--legal-comments=inline", TARGET, `--outfile=${tmp}/${path.basename(f)}`]);
  // Lo que ha entrado en app.js ya no hace falta suelto.
  const dentro = new Set(Object.keys(JSON.parse(await fs.readFile(`${tmp}/meta.json`, "utf8")).inputs));
  const fuera = before.filter((f) => dentro.has(f) && f !== "js/app.js");
  const html = (await fs.readFile("index.html", "utf8")).replace(/^<link rel="modulepreload" href="(js\/[^"]+)">\n/gm, (l, f) => (fuera.includes(f) ? "" : l));
  const sw = (await fs.readFile("sw.js", "utf8")).replace(/"(js\/[\w.-]+)",?\s*/g, (l, f) => (fuera.includes(f) ? "" : l));
  const raros = before.filter((f) => !dentro.has(f) && !SUELTOS.includes(f));
  if (raros.length) throw new Error(`no los usa nadie: ${raros.join(", ")}`);
  await fs.copyFile(`${tmp}/app.js`, "js/app.js"); await fs.copyFile(`${tmp}/styles.css`, "styles.css");
  for (const f of SUELTOS) await fs.copyFile(`${tmp}/${path.basename(f)}`, f);
  await fs.writeFile("index.html", html); await fs.writeFile("sw.js", sw);
  for (const f of fuera) await fs.rm(f);
  console.log(`Código: ${Math.round(antes / 1024)} → ${Math.round((await size(["js/app.js", ...SUELTOS, "styles.css"])) / 1024)} KB, de ${before.length} archivos a ${1 + SUELTOS.length}`);
} catch (e) {
  console.log(`::warning title=Sin empaquetar::${String(e.message).split("\n")[0]}`);
} finally { await fs.rm(tmp, { recursive: true, force: true }); }
