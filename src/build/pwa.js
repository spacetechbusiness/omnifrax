// What makes a generated app install like an app on Android and iPhone, open without a connection, and tell people
// on a browser that is too old what to do instead of showing a blank page.

/** The Omnifrax mark. scripts/make-icons.js draws the same shapes as PNG for the phones that need PNG. */
export const ICON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0b6156"/><stop offset="1" stop-color="#04343d"/></linearGradient></defs><rect width="512" height="512" rx="112" fill="url(#g)"/><path d="M98 161.1A184.3 184.3 0 0 1 414 161.1" fill="none" stroke="#7fe6ff" stroke-width="22.5" stroke-linecap="round" opacity=".95"/><circle cx="256" cy="256" r="128" fill="none" stroke="#fff" stroke-width="61.4"/><circle cx="256" cy="256" r="38.4" fill="#fff"/></svg>\n';
export const ICON_PNGS = ['icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];

/** The web app manifest. With the PNG icons, Android and iPhone show the mark on the home screen. */
export function manifest(doc, { pngs = false } = {}) {
  const { title, about, language = 'en' } = doc.app;
  const icons = [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
    ...(pngs ? [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] : [])];
  const shortcuts = [doc.targets.includes('glasses_meta') && { name: 'On glasses', url: './glasses.html' }, doc.targets.includes('holographic') && { name: 'Floating panels', url: './holo.html' }].filter(Boolean);
  return JSON.stringify({ name: title, short_name: title.length > 24 ? `${title.slice(0, 23).trimEnd()}…` : title, ...(about && { description: about }), lang: language, id: './', start_url: './', scope: './',
    display: 'standalone', orientation: 'any', background_color: '#ffffff', theme_color: '#0b6156', icons, ...(shortcuts.length && { shortcuts }) }, null, 2) + '\n';
}

/** A service worker that keeps the page and its files, so the app opens offline. Records are never kept by it. */
export function serviceWorker(doc, files) {
  return `// Lets ${doc.app.title.replace(/[\r\n*/]/g, ' ')} open without a connection. The page and its files are kept on the device.
// The records are not: anything under /api always comes from the server.
const CACHE = ${JSON.stringify(`omnifrax-${doc.approval.fingerprint.slice(0, 16)}`)};
const FILES = ${JSON.stringify(files)};
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith('omnifrax-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok && r.type === 'basic') { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('./'))));
});
`;
}

/** A plain script that runs in any browser. On one that can't run the app it says so, in words. */
export const CHECK_JS = `// Runs before the app, in any browser. A browser that can't run the app gets a sentence instead of a blank page.
(function () {
  var ok = typeof structuredClone === 'function' && typeof Object.hasOwn === 'function' && typeof [].at === 'function' && typeof Promise !== 'undefined';
  if (ok) return;
  document.addEventListener('DOMContentLoaded', function () {
    var el = document.getElementById('app') || document.body, p = document.createElement('p');
    p.style.cssText = 'font:18px/1.5 system-ui,sans-serif;max-width:36em;margin:2em auto;padding:0 1em';
    p.textContent = 'This browser is too old for this app. Please update it, or open the app in a current browser: Chrome, Edge or Samsung Internet 98 or newer, Safari 15.4 or newer (on an iPhone or iPad, update iOS), or Firefox 103 or newer.';
    el.innerHTML = ''; el.appendChild(p);
  });
})();
`;

/** Registers the service worker where browsers allow one: https, or localhost while you try it. */
export const REGISTER = "if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('./sw.js').catch(() => {});\n";
