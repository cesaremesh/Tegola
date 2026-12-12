// generato da costruisci_pwa.py: versione 71b32ad2f1
const CACHE = "turno-71b32ad2f1", FILE = ["./", "font/0428ef9c99.woff2", "font/1020c1bc28.woff2", "font/17ef8a066a.woff2", "font/44e2801078.woff2", "font/7abf448294.woff2", "font/920dcbe80d.woff2", "font/e05ecec046.woff2", "font/eb4f372776.woff2", "font/font.css", "icone/apple-180.png", "icone/icona-192.png", "icone/icona-512.png", "icone/maskable-192.png", "icone/maskable-512.png", "index.html", "manifest.webmanifest"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// prima la cache (funziona offline), intanto controlla in rete se c'è una versione nuova
self.addEventListener("fetch", e => { if (e.request.method !== "GET") return;
  e.respondWith(caches.match(e.request, {ignoreSearch: true}).then(r => r || fetch(e.request).catch(() => caches.match("./")))); });
