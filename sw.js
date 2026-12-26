const PREFIX = 'bangso-'; // the three apps share one origin, so only ever touch our own caches
const CACHE = `${PREFIX}v2.4.0`;
const SHELL = ['./', 'index.html', 'styles.css', 'bangso.css', 'calcs.js', 'app.js', 'manifest.webmanifest', 'corak.svg', 'icons/bangso-v2-192.png', 'icons/bangso-v2-512.png', 'icons/bangso-v2-touch-180.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// Keep good responses only; an error page must not replace the working copy. Cross-origin images come back opaque.
function keep(req, res) {
  if (!res.ok && res.type !== 'opaque') return;
  const copy = res.clone();
  caches.open(CACHE).then((c) => c.put(req, copy));
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname.endsWith('script.google.com') || url.hostname.endsWith('googleusercontent.com')) return;
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      keep(req, res);
      return res;
    })));
    return;
  }
  // App shell: network first so updates arrive, cache when offline.
  if (url.origin === location.origin) {
    // A navigation Request cannot be re-fetched with a RequestInit (Chrome throws), which used to drop every
    // page load into the cached shell; fetch navigations by URL instead.
    const fresh = req.mode === 'navigate' ? fetch(url.href, { cache: 'no-cache' }) : fetch(req, { cache: 'no-cache' });
    e.respondWith(fresh.then((res) => {
      keep(req, res);
      return res;
    }).catch(() => caches.open(CACHE).then((c) => c.match(req, { ignoreSearch: true })).then((hit) => hit || caches.open(CACHE).then((c) => c.match('index.html')))));
  }
});
