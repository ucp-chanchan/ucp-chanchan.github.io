/* Lluvias Tschudi — guarda la app y el mapa en el equipo para abrirlos sin señal.
   La versión cambia en cada publicación (construir_web.py), así se renuevan página y capas. */
const V = "tschudi-app-20261204234819";
const MAPA = "tschudi-mapa-v1";              // mosaicos de la foto 2018 (no cambian)
const BASE = ["./", "index.html", "app.enc", "manifest.webmanifest", "icono-180.png", "icono-192.png", "icono-512.png",
  "mapa/o2018.webp", "mapa/mosaicos.json", "capas/agua_5mm.webp", "capas/agua_10mm.webp", "capas/agua_20mm.webp",
  "capas/agua_40mm.webp", "capas/datos_punto.png", "membrete.png",
  "mapa/mosaicos17.json", "capas/techos-norte.webp", "capas/techos-sur.webp", "capas/agua_umbral.png"];
const EXT = ["https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/pannellum/2.5.6/pannellum.css",
  "https://cdnjs.cloudflare.com/ajax/libs/pannellum/2.5.6/pannellum.js"];

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(V);
    await c.addAll(BASE);
    for (const u of EXT) { try { await c.add(new Request(u)); } catch (_) {} }
    const j = await (await fetch("mapa/mosaicos.json")).json();
    const m = await caches.open(MAPA);
    await Promise.all(j.t3.map(k => m.match("mapa/t3/" + k + ".webp").then(h => h || m.add("mapa/t3/" + k + ".webp")).catch(() => {})));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== V && k !== MAPA) await caches.delete(k);
    await self.clients.claim();
  })());
});
// Mapa detallado (~12 MB): se guarda de a poco, en segundo plano
self.addEventListener("message", e => { if (e.data === "mapa-detallado") e.waitUntil(cachearDetalle()); });
async function cachearDetalle() {
  const r = await caches.match("mapa/mosaicos.json") || await fetch("mapa/mosaicos.json");
  const j = await r.json();
  const m = await caches.open(MAPA);
  for (const k of j.t7) { const u = "mapa/t7/" + k + ".webp"; if (!(await m.match(u))) { try { await m.add(u); } catch (_) {} } }
}
const conTiempo = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("lento")), ms))]);

self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (u.origin === location.origin) {
    if (u.pathname.includes("/r360/")) return;   // recorrido virtual 360: solo con señal (son ~150 MB, no se guardan)
    if (/\/(mapa|capas)\//.test(u.pathname) || /\.(png|webmanifest)$/.test(u.pathname)) {
      e.respondWith(caches.match(r, { ignoreSearch: true }).then(c => c || fetch(r).then(res => {
        if (res.ok && u.pathname.includes("/mapa/")) { const cl = res.clone(); caches.open(MAPA).then(m => m.put(r, cl)); }
        return res;
      })));
      return;
    }
    // La página: primero la red (para recibir mejoras); si no hay señal o tarda, la copia guardada
    e.respondWith(conTiempo(fetch(r), 6000).then(res => {
      if (res.ok) { const cl = res.clone(); caches.open(V).then(c => c.put(r, cl)); }
      return res;
    }).catch(() => caches.match(r, { ignoreSearch: true }).then(c => c || caches.match("index.html"))));
    return;
  }
  if (u.hostname === "cdnjs.cloudflare.com" || u.hostname.endsWith("fonts.googleapis.com") || u.hostname.endsWith("fonts.gstatic.com")) {
    e.respondWith(caches.match(r).then(c => c || fetch(r).then(res => { const cl = res.clone(); caches.open(V).then(cc => cc.put(r, cl)); return res; })));
  }
});
