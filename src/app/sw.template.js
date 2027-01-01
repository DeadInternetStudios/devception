// Vibe coding game ideas service worker. Built into dist/sw.js with the file list and a version (see vite.config.ts).
// Cache first for built files, network first for pages. The saved app shell stands in for a page when there is no connection,
// or when the network has not answered in four seconds, so a shared /i/CODE link still opens an idea after the first visit.

const BASE_PATH = '__BASE_PATH__';
const HOME = BASE_PATH;
const REALITY = `${BASE_PATH}/reality/`;
const VERSION = '__VERSION__';
const CACHE = `devception-app-${VERSION}`;
const PRECACHE = __PRECACHE__;
const NETWORK_WAIT_MS = 4000;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('devception-app-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || (url.pathname !== HOME && !url.pathname.startsWith(`${BASE_PATH}/`))) return;
  // Never cache the beacon or the preview images. They are dynamic and not needed offline.
  if (url.pathname === `${BASE_PATH}/e` || url.pathname.startsWith(`${BASE_PATH}/og/`)) return;

  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const saved = async () => {
        const cache = await caches.open(CACHE);
        if (url.pathname === REALITY) return (await cache.match(REALITY)) || (await cache.match(HOME));
        return cache.match(HOME);
      };
      const net = fetch(req);
      net.catch(() => undefined); // when the saved page was shown first, a late failure is nobody's business
      // A connection that hangs is as good as none: after a few seconds the saved page is shown. A page that arrives first wins.
      const timer = new Promise((resolve) => setTimeout(() => resolve(null), NETWORK_WAIT_MS));
      try {
        const first = await Promise.race([net, timer]);
        if (first) return first;
        return (await saved()) || net; // nothing saved yet (a first visit): keep waiting for the network
      } catch {
        return (await saved()) || Response.error();
      }
    })());
    return;
  }

  event.respondWith(
    caches.open(CACHE).then((c) => c.match(req, { ignoreVary: true })).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok && url.pathname.startsWith(`${BASE_PATH}/assets/`)) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
      }
      return res;
    })),
  );
});
