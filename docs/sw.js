// Lets the Omnifrax studio open again without a connection. Everything it does runs in the page, so it all works offline.
const CACHE = 'omnifrax-studio-0.2.0';
const FILES = ["./studio.html","./studio.js","./studio.css","./omnifrax_frontend.js","./omnifrax_backend.js","./omnifrax_studio.js","./samples.json","./demo.json","./holo-demo.json","./icons/icon.svg","./icons/icon-192.png","./manifest.webmanifest"];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith('omnifrax-studio-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok && r.type === 'basic') { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('./studio.html'))));
});
