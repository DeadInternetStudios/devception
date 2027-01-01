// The service worker, run in Node with a stand-in for its world. It decides what a page request shows: the network when it
// answers, the saved app shell when it fails or does not answer in time.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { BASE_PATH } from '../src/core/share.ts';

const source = readFileSync(new URL('../src/app/sw.template.js', import.meta.url), 'utf8').replace('__BASE_PATH__', '/vibe-coding-game-ideas').replace('__VERSION__', 'test').replace('__PRECACHE__', '["/vibe-coding-game-ideas","/vibe-coding-game-ideas/reality/","/vibe-coding-game-ideas/assets/main.js"]');

interface Page { body: string }
const deferred = <T>() => {
  let resolve!: (v: T) => void; let reject!: (e: Error) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
};

function worker(saved: Record<string, string>) {
  const listeners: Record<string, (e: unknown) => void> = {};
  const timers: { ms: number; fn: () => void }[] = [];
  const net = deferred<Page>();
  const cache = { match: async (k: string): Promise<Page | undefined> => (saved[k] === undefined ? undefined : { body: saved[k] }) };
  const world = {
    self: { addEventListener: (type: string, fn: (e: unknown) => void) => { listeners[type] = fn; }, location: { origin: 'https://x.test' } },
    caches: { open: async () => cache, match: async () => undefined },
    fetch: () => net.promise,
    setTimeout: (fn: () => void, ms: number) => { timers.push({ ms, fn }); return timers.length; },
    Response: { error: () => ({ body: 'error' }) },
    URL, Promise,
  };
  vm.runInNewContext(source, world);
  const navigate = (path: string): Promise<Page> => {
    let answer!: Promise<Page>;
    listeners.fetch({ request: { method: 'GET', url: `https://x.test${path}`, mode: 'navigate' }, respondWith: (p: Promise<Page>) => { answer = p; } });
    return answer;
  };
  return { navigate, timers, net };
}

test('a page the network answers is the network\'s page', async () => {
  const w = worker({ '/vibe-coding-game-ideas': 'shell' });
  const p = w.navigate('/vibe-coding-game-ideas/i/STTI-FLSN-MO');
  w.net.resolve({ body: 'fresh' });
  assert.equal((await p).body, 'fresh');
});

test('the installed app, the saved home page and play links all use the canonical mount', async () => {
  const manifest = JSON.parse(readFileSync(new URL('../public/manifest.webmanifest', import.meta.url), 'utf8'));
  for (const key of ['id', 'start_url', 'scope']) assert.equal(manifest[key], BASE_PATH);
  const headers = readFileSync(new URL('../public/_headers', import.meta.url), 'utf8');
  assert.ok(headers.includes('Service-Worker-Allowed: ' + BASE_PATH));
  for (const { src } of manifest.icons) {
    const url = new URL(src, 'https://x.test' + BASE_PATH + '/manifest.webmanifest');
    assert.ok(url.pathname.startsWith(BASE_PATH + '/'));
    assert.ok(readFileSync(new URL('../public/' + src, import.meta.url)).length > 0);
  }
  const w = worker({ [BASE_PATH]: 'shell' });
  const p = w.navigate(BASE_PATH + '?play=last-ferry');
  w.net.reject(new Error('offline'));
  assert.equal((await p).body, 'shell');
  assert.equal(w.navigate(BASE_PATH + '-elsewhere'), undefined);
});

test('a network that fails shows the saved app shell, and /reality/ shows its own saved page', async () => {
  const a = worker({ '/vibe-coding-game-ideas': 'shell', '/vibe-coding-game-ideas/reality/': 'reality' });
  const p = a.navigate('/vibe-coding-game-ideas/i/STTI-FLSN-MO');
  a.net.reject(new Error('offline'));
  assert.equal((await p).body, 'shell');
  const b = worker({ '/vibe-coding-game-ideas': 'shell', '/vibe-coding-game-ideas/reality/': 'reality' });
  const q = b.navigate('/vibe-coding-game-ideas/reality/');
  b.net.reject(new Error('offline'));
  assert.equal((await q).body, 'reality');
  const c = worker({ '/vibe-coding-game-ideas': 'shell' });
  const r = c.navigate('/vibe-coding-game-ideas/reality/');
  c.net.reject(new Error('offline'));
  assert.equal((await r).body, 'shell', 'with no saved Reality page the shell stands in');
});

test('a network that never answers is given four seconds, then the saved shell is shown', async () => {
  const w = worker({ '/vibe-coding-game-ideas': 'shell' });
  const p = w.navigate('/vibe-coding-game-ideas/');
  assert.equal(w.timers.length, 1);
  assert.equal(w.timers[0].ms, 4000);
  w.timers[0].fn();
  assert.equal((await p).body, 'shell');
  w.net.reject(new Error('late failure')); // must not surface anywhere
  await new Promise((r) => setImmediate(r));
});

test('a page that comes before the four seconds are up is shown, not the saved shell', async () => {
  const w = worker({ '/vibe-coding-game-ideas': 'shell' });
  const p = w.navigate('/vibe-coding-game-ideas/');
  w.net.resolve({ body: 'fresh' });
  assert.equal((await p).body, 'fresh');
  w.timers[0].fn();
  assert.equal((await p).body, 'fresh');
});

test('with nothing saved yet, a slow network is waited for', async () => {
  const w = worker({});
  const p = w.navigate('/vibe-coding-game-ideas/');
  w.timers[0].fn();
  w.net.resolve({ body: 'slow but here' });
  assert.equal((await p).body, 'slow but here');
});

test('with nothing saved and no network, the request fails and nothing is invented', async () => {
  const w = worker({});
  const p = w.navigate('/vibe-coding-game-ideas/');
  w.net.reject(new Error('offline'));
  assert.equal((await p).body, 'error');
});

// ---- the rest of what the worker does: install, activate, and what it leaves alone ---------------------------------------

interface Res { ok: boolean; body: string; vary?: boolean; clone: () => Res }
// `vary` marks a copy saved from a server that sent `Vary`, as vite preview does. The cache then only hands it back to a
// request carrying the same header values, and a reload does not repeat them.
const res = (body: string, ok = true, vary = false): Res => ({ ok, body, vary, clone: () => res(body, ok, vary) });

function kit(fetchImpl: (url: string) => Promise<Res> = async (url) => res(`net ${url}`)) {
  const listeners: Record<string, (e: unknown) => void> = {};
  const caches = new Map<string, Map<string, Res>>();
  // A cache holds whole URLs: a saved "/" is stored, and looked up, as it resolves against the worker's own origin.
  const whole = (k: string | { url: string }) => (typeof k === 'string' ? new URL(k, 'https://x.test').href : k.url);
  const log = { claimed: 0, skipped: 0, fetched: [] as string[], deleted: [] as string[], order: [] as string[] };
  const cacheOf = (name: string) => {
    let m = caches.get(name);
    if (!m) { m = new Map(); caches.set(name, m); }
    const map = m;
    return {
      match: async (k: string | { url: string }, init?: { ignoreVary?: boolean }) => {
        const hit = map.get(whole(k));
        if (hit?.vary && !init?.ignoreVary) return undefined;
        return hit;
      },
      addAll: async (list: string[]) => { log.order.push('addAll'); for (const u of list) map.set(whole(u), res(`saved ${u}`, true, true)); },
      put: async (k: string | { url: string }, v: Res) => { map.set(whole(k), v); },
    };
  };
  const world = {
    self: {
      addEventListener: (type: string, fn: (e: unknown) => void) => { listeners[type] = fn; },
      location: { origin: 'https://x.test' },
      skipWaiting: async () => { log.skipped++; log.order.push('skipWaiting'); },
      clients: { claim: async () => { log.claimed++; } },
    },
    caches: {
      open: async (n: string) => cacheOf(n),
      keys: async () => [...caches.keys()],
      delete: async (k: string) => { log.deleted.push(k); return caches.delete(k); },
      match: async (req: { url: string }, init?: { ignoreVary?: boolean }) => {
        for (const m of caches.values()) {
          const h = m.get(whole(req));
          if (h?.vary && !init?.ignoreVary) continue;
          if (h) return h;
        }
        return undefined;
      },
    },
    fetch: (req: { url: string }) => { log.fetched.push(req.url); return fetchImpl(req.url); },
    setTimeout: () => 0,
    Response: { error: () => res('error', false) },
    URL, Promise,
  };
  vm.runInNewContext(source, world);
  const lifecycle = async (type: 'install' | 'activate') => {
    let waited: Promise<unknown> | undefined;
    listeners[type]!({ waitUntil: (p: Promise<unknown>) => { waited = p; } });
    await waited;
  };
  const request = (path: string, init: { method?: string; origin?: string } = {}) => {
    let answered: Promise<Res> | undefined;
    listeners.fetch!({
      request: { method: init.method ?? 'GET', url: `${init.origin ?? 'https://x.test'}${path}`, mode: 'cors' },
      respondWith: (p: Promise<Res>) => { answered = p; },
    });
    return answered;
  };
  const settle = () => new Promise((r) => setImmediate(r));
  return { caches, log, lifecycle, request, settle };
}

test('install saves the whole file list under this version before it takes over', async () => {
  const k = kit();
  await k.lifecycle('install');
  assert.deepEqual([...k.caches.keys()], ['devception-app-test']);
  assert.deepEqual([...k.caches.get('devception-app-test')!.keys()].sort(), ['https://x.test/vibe-coding-game-ideas', 'https://x.test/vibe-coding-game-ideas/assets/main.js', 'https://x.test/vibe-coding-game-ideas/reality/']);
  assert.deepEqual(k.log.order, ['addAll', 'skipWaiting'], 'the new worker waits for the files, then takes over');
});

test('activate drops every older version of our cache, keeps this one and anyone else\'s, then claims the open pages', async () => {
  const k = kit();
  for (const name of ['devception-app-old', 'devception-app-older', 'devception-app-test', 'other-app', 'dcx']) k.caches.set(name, new Map());
  await k.lifecycle('activate');
  assert.deepEqual(k.log.deleted.sort(), ['devception-app-old', 'devception-app-older']);
  assert.deepEqual([...k.caches.keys()].sort(), ['dcx', 'devception-app-test', 'other-app']);
  assert.equal(k.log.claimed, 1);
});

test('what is not ours to answer is left to the network: other methods, other sites, the beacon and the preview pictures', async () => {
  const k = kit();
  assert.equal(k.request('/vibe-coding-game-ideas/assets/a.js', { method: 'POST' }), undefined, 'POST');
  assert.equal(k.request('/vibe-coding-game-ideas/assets/a.js', { method: 'HEAD' }), undefined, 'HEAD');
  assert.equal(k.request('/vibe-coding-game-ideas/assets/a.js', { origin: 'https://cdn.example' }), undefined, 'another origin');
  assert.equal(k.request('/'), undefined, 'origin root');
  assert.equal(k.request('/vibe-coding-game-ideas-lookalike'), undefined, 'lookalike path');
  assert.equal(k.request('/vibe-coding-game-ideas/e'), undefined, 'the beacon');
  assert.equal(k.request('/vibe-coding-game-ideas/og/ABC.png'), undefined, 'a preview picture');
  assert.equal(k.request('/vibe-coding-game-ideas/og/'), undefined, 'the preview folder');
  assert.notEqual(k.request('/vibe-coding-game-ideas/assets/a.js'), undefined, 'a built file is ours');
  assert.notEqual(k.request('/vibe-coding-game-ideas/e2'), undefined, 'only /e itself is the beacon');
  await k.settle();
});

test('a built file comes from the saved copy first, and a saved copy is not fetched again', async () => {
  const k = kit();
  k.caches.set('devception-app-test', new Map([['https://x.test/vibe-coding-game-ideas/assets/a.js', res('saved a')]]));
  const r = await k.request('/vibe-coding-game-ideas/assets/a.js');
  assert.equal(r!.body, 'saved a');
  assert.deepEqual(k.log.fetched, []);
});

test('a saved file comes back offline even though the server that saved it sent Vary', async () => {
  // vite preview sends Vary: Origin. A copy saved under it only matches a request with the same Origin, and a reload's
  // script requests do not repeat it, so the worker asked for the file, missed, and the offline page came up bare.
  const k = kit();
  await k.lifecycle('install');
  const r = await k.request('/vibe-coding-game-ideas/assets/main.js');
  assert.equal(r!.body, 'saved /vibe-coding-game-ideas/assets/main.js', 'the saved shell brings its own scripts');
  assert.deepEqual(k.log.fetched, [], 'and does not go to a network that is not there');
});

test('a file saved by a server that sent Vary is matched without the header', async () => {
  const k = kit();
  k.caches.set('devception-app-test', new Map([['https://x.test/vibe-coding-game-ideas/assets/a.js', res('saved a', true, true)]]));
  const r = await k.request('/vibe-coding-game-ideas/assets/a.js');
  assert.equal(r!.body, 'saved a');
  assert.deepEqual(k.log.fetched, []);
});

test('a built file that arrives whole is saved for next time; a failed one, or a file outside /assets/, is not', async () => {
  const k = kit(async (url) => (url.endsWith('/gone.js') ? res('missing', false) : res(`net ${url}`)));
  const ok = await k.request('/vibe-coding-game-ideas/assets/new.js');
  assert.equal(ok!.body, 'net https://x.test/vibe-coding-game-ideas/assets/new.js');
  const gone = await k.request('/vibe-coding-game-ideas/assets/gone.js');
  assert.equal(gone!.ok, false, 'the failure is shown as it is');
  const other = await k.request('/vibe-coding-game-ideas/data/deck.json');
  assert.equal(other!.ok, true);
  await k.settle();
  const saved = [...(k.caches.get('devception-app-test')?.keys() ?? [])];
  assert.deepEqual(saved, ['https://x.test/vibe-coding-game-ideas/assets/new.js']);
});
