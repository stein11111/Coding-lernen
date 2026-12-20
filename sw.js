/* Offline-Support: App-Dateien + Python (Pyodide) werden zwischengespeichert. */
const VERSION = "codelernen-v1";
const SHELL = ["./", "index.html", "style.css?v=1", "app.js?v=1", "courses.js?v=1", "jscpp.js", "c-worker.js", "py-worker.js", "manifest.json", "icons/icon-192.png", "icons/apple-touch-icon.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== "pyodide").map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (url.hostname === "cdn.jsdelivr.net") {
    // Python-Laufzeit: einmal laden, dann aus dem Cache
    e.respondWith(caches.open("pyodide").then((c) => c.match(e.request).then((hit) => hit || fetch(e.request).then((res) => { if (res.ok) c.put(e.request, res.clone()); return res; }))));
    return;
  }
  if (url.origin === location.origin) {
    // App-Dateien: erst Netz (für Updates), sonst Cache
    e.respondWith(fetch(e.request).then((res) => { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); return res; }).catch(() => caches.match(e.request, { ignoreSearch: false }).then((r) => r || caches.match("index.html"))));
  }
});
