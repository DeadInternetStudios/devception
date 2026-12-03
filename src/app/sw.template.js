// DEVCEPTION service worker. Built into dist/sw.js with the file list and a version (see vite.config.ts).
// Cache first for built files, network first for pages with the cached app shell as the offline fallback,
// so a shared /i/CODE link still opens an idea after the first visit, with no connection.

const VERSION = '__VERSION__';
const CACHE = `dc-${VERSION}`;
const PRECACHE = __PRECACHE__;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('dc-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Never cache the beacon or the preview images. They are dynamic and not needed offline.
  if (url.pathname === '/e' || url.pathname.startsWith('/og/')) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(async () => {
        const cache = await caches.open(CACHE);
        const path = url.pathname;
        if (path.startsWith('/reality')) return (await cache.match('/reality/')) || (await cache.match('/'));
        return (await cache.match('/')) || Response.error();
      }),
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok && url.pathname.startsWith('/assets/')) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
      }
      return res;
    })),
  );
});
