// Prepara la cartella www/ dell'app Android copiando la PWA dalla radice del repo (stessa pagina, stessa logica JS).
// Differenze solo per l'app: niente service worker (i file sono già dentro l'APK) e in più nativo.js
// (notifiche a schermo spento, vibrazione, copia di sicurezza dei dati, Esporta con la condivisione di Android).
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const QUI = dirname(fileURLToPath(import.meta.url)), RADICE = join(QUI, ".."), WWW = join(QUI, "www");
rmSync(WWW, { recursive: true, force: true }); mkdirSync(WWW, { recursive: true });
for (const f of ["index.html", "manifest.webmanifest", "font", "icone"]) if (existsSync(join(RADICE, f))) cpSync(join(RADICE, f), join(WWW, f), { recursive: true });
cpSync(join(QUI, "nativo.js"), join(WWW, "nativo.js"));
let html = readFileSync(join(WWW, "index.html"), "utf8");
const prima = html.length;
html = html.replace(/<script>if \("serviceWorker" in navigator\)[^<]*<\/script>\n?/, "");
if (html.length === prima) console.warn("Attenzione: registrazione del service worker non trovata (ok se è stata tolta)");
const ver = process.env.EHIRAIL_VERSIONE || "sviluppo";
html = html.replace("</body>", `<script>window.EHIRAIL_APK = ${JSON.stringify(ver)};</script>\n<script src="nativo.js"></script>\n</body>`);
writeFileSync(join(WWW, "index.html"), html);
console.log("www pronta, versione", ver);
