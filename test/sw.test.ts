// The service worker, run in Node with a stand-in for its world. It decides what a page request shows: the network when it
// answers, the saved app shell when it fails or does not answer in time.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/app/sw.template.js', import.meta.url), 'utf8').replace('__VERSION__', 'test').replace('__PRECACHE__', '["/","/reality/"]');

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
  const w = worker({ '/': 'shell' });
  const p = w.navigate('/i/STTI-FLSN-MO');
  w.net.resolve({ body: 'fresh' });
  assert.equal((await p).body, 'fresh');
});

test('a network that fails shows the saved app shell, and /reality/ shows its own saved page', async () => {
  const a = worker({ '/': 'shell', '/reality/': 'reality' });
  const p = a.navigate('/i/STTI-FLSN-MO');
  a.net.reject(new Error('offline'));
  assert.equal((await p).body, 'shell');
  const b = worker({ '/': 'shell', '/reality/': 'reality' });
  const q = b.navigate('/reality/');
  b.net.reject(new Error('offline'));
  assert.equal((await q).body, 'reality');
  const c = worker({ '/': 'shell' });
  const r = c.navigate('/reality/');
  c.net.reject(new Error('offline'));
  assert.equal((await r).body, 'shell', 'with no saved Reality page the shell stands in');
});

test('a network that never answers is given four seconds, then the saved shell is shown', async () => {
  const w = worker({ '/': 'shell' });
  const p = w.navigate('/');
  assert.equal(w.timers.length, 1);
  assert.equal(w.timers[0].ms, 4000);
  w.timers[0].fn();
  assert.equal((await p).body, 'shell');
  w.net.reject(new Error('late failure')); // must not surface anywhere
  await new Promise((r) => setImmediate(r));
});

test('a page that comes before the four seconds are up is shown, not the saved shell', async () => {
  const w = worker({ '/': 'shell' });
  const p = w.navigate('/');
  w.net.resolve({ body: 'fresh' });
  assert.equal((await p).body, 'fresh');
  w.timers[0].fn();
  assert.equal((await p).body, 'fresh');
});

test('with nothing saved yet, a slow network is waited for', async () => {
  const w = worker({});
  const p = w.navigate('/');
  w.timers[0].fn();
  w.net.resolve({ body: 'slow but here' });
  assert.equal((await p).body, 'slow but here');
});

test('with nothing saved and no network, the request fails and nothing is invented', async () => {
  const w = worker({});
  const p = w.navigate('/');
  w.net.reject(new Error('offline'));
  assert.equal((await p).body, 'error');
});
