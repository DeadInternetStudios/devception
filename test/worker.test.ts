import { test } from 'node:test';
import assert from 'node:assert/strict';
import { metaFor, shorten } from '../worker/meta.ts';
import { handleBeacon } from '../worker/events.ts';
import { PICTURE_VERSION } from '../worker/og-route.ts';
import { dailyCodeFor, dailyForLink, weeklyCodeFor } from '../src/core/daily.ts';
import { engine as workerEngine } from '../worker/card.ts';
import deck from '../data/deck.json' with { type: 'json' };
import dailyData from '../data/daily.json' with { type: 'json' };
import { DAILY_SETTINGS } from '../src/core/share.ts';
import { createEngine } from '../src/core/engine.ts';
import type { Deck } from '../src/core/types.ts';
import type { Env } from '../worker/index.ts';

// The page builds its engine from the same file, in the browser. A second one here stands in for it.
const engine = createEngine(deck as unknown as Deck);
const noon = (date: string): number => Date.parse(`${date}T12:00:00Z`);
const dailyTable = dailyData as Record<string, string>;

test('a shared idea gets its own title, description and image, and is not indexed', () => {
  const m = metaFor('/i/stti-flsn-mo', noon('2026-12-10'))!;
  assert.ok(m);
  assert.equal(m.url, 'https://devception.com/i/STTI-FLSN-MO');
  assert.equal(m.image, 'https://devception.com/og/STTI-FLSN-MO.png');
  assert.ok(m.title.endsWith('| DEVCEPTION'));
  assert.ok(m.description.length > 40 && m.description.length <= 200);
  assert.equal(m.noindex, true);
  assert.equal(metaFor('/i/DC-STTI-FLSN-MO/', 0)!.url, m.url, 'DC- prefix and trailing slash are the same idea');
});

test('a code that is not in the deck gets no tags, so the page falls back to the front page', () => {
  assert.equal(metaFor('/i/ZZZZ-ZZZZ-ZZ', 0), null);
  assert.equal(metaFor('/i/', 0), null);
  assert.equal(metaFor('/i/' + 'A'.repeat(40), 0), null);
  assert.equal(metaFor('/elsewhere', 0), null);
});

test('the Daily preview names the day and shows the curated idea for it', () => {
  const m = metaFor('/daily/1', noon('2026-12-05'))!;
  assert.equal(m.url, 'https://devception.com/daily/1');
  assert.equal(m.image, 'https://devception.com/og/PAON-SHLA-TI.png');
  assert.match(m.title, /^Daily #1, /);
  assert.equal(m.noindex, false);
  assert.equal(metaFor('/daily', noon('2026-12-05'))!.url, 'https://devception.com/daily/3', '/daily is today');
  assert.equal(metaFor('/daily/900', noon('2026-12-05'))!.url, 'https://devception.com/daily/3', 'a day that has not started is today');
  assert.equal(metaFor('/daily/0', noon('2026-12-05'))!.url, 'https://devception.com/daily/3');
});

test('the page and the Worker pick the same Daily', () => {
  for (const date of ['2026-12-03', '2027-06-15', '2028-12-31', '2029-03-01']) {
    const table = { '2026-12-03': 'PAON-SHLA-TI', '2027-06-15': 'NOT-ACODE-XX' };
    const a = dailyCodeFor(engine, table, date);
    const b = dailyCodeFor(workerEngine, table, date);
    assert.equal(a, b, date);
    assert.ok(engine.decode(a).ok, `${date} decodes`);
  }
  assert.deepEqual(dailyForLink(5, noon('2026-12-03')), { n: 1, date: '2026-12-03' });
  assert.deepEqual(dailyForLink(null, noon('2026-12-04')), { n: 2, date: '2026-12-04' });
  assert.deepEqual(dailyForLink(1.5, noon('2026-12-04')), { n: 2, date: '2026-12-04' });
});

test('every curated Daily decodes, is valid at the Daily\'s fixed settings, and is Rare or better', () => {
  const days = Object.entries(dailyTable);
  assert.ok(days.length >= 400, 'at least the 400 days that were curated');
  let prev = '';
  for (const [date, code] of days) {
    assert.ok(date > prev, `${date} is in order`);
    prev = date;
    const d = engine.decode(code);
    assert.ok(d.ok, `${date} ${code} decodes`);
    assert.equal(engine.whyInvalid(d.idea, DAILY_SETTINGS), null, `${date} breaks no rule at the Daily's settings`);
    assert.notEqual(engine.analyze(d.idea).rarity, 'Common', `${date} is Rare or better`);
  }
});

test('the Weekly preview names the ISO week and shows the idea the app shows for that week', () => {
  // 2026-12-07 is a Monday and 2026-12-13 the Sunday that ends the same ISO week; 2026-12-14 starts the next.
  const mon = metaFor('/weekly', noon('2026-12-07'))!;
  const sun = metaFor('/weekly', noon('2026-12-13'))!;
  const next = metaFor('/weekly', noon('2026-12-14'))!;
  assert.ok(mon && sun && next);
  assert.equal(mon.url, 'https://devception.com/weekly');
  assert.match(mon.title, /^Weekly 2026-W50, .+: a game idea \| DEVCEPTION$/);
  assert.equal(mon.image, sun.image, 'one idea for the whole week');
  assert.match(next.title, /^Weekly 2026-W51, /);
  assert.notEqual(next.image, mon.image, 'the next week is another idea');
  assert.equal(mon.noindex, false);
  assert.ok(mon.description.length > 40 && mon.description.length <= 200);
  // The page deals the Weekly with the same function the Worker uses, in both engines.
  for (const date of ['2026-12-07', '2026-12-14', '2027-01-04', '2027-06-15']) {
    const a = weeklyCodeFor(engine, date);
    assert.equal(a, weeklyCodeFor(workerEngine, date), date);
    assert.ok(engine.decode(a).ok, `${date} decodes`);
  }
});

test('a deck that cannot deal makes the Daily and the Weekly fail loudly, never hand out a made-up code', () => {
  const broken = { roll: () => ({ ok: false, reason: 'no cards' }), encode: () => 'ZZZZ-ZZZZ-ZZ', decode: () => ({ ok: false }) } as unknown as Parameters<typeof weeklyCodeFor>[0];
  assert.throws(() => weeklyCodeFor(broken, '2026-12-07'), /cannot deal a weekly/);
  assert.throws(() => dailyCodeFor(broken, {}, '2026-12-07'), /cannot deal a daily/);
});

test('descriptions are cut at a word and never longer than 200', () => {
  assert.equal(shorten('short'), 'short');
  const long = shorten('word '.repeat(80));
  assert.ok(long.length <= 200 && long.endsWith('...'));
  assert.ok(!/\bwor\.\.\.$/.test(long), 'cut at a space');
});

function beaconEnv(): { env: Env; points: { indexes: string[]; blobs: string[]; doubles: number[] }[] } {
  const points: { indexes: string[]; blobs: string[]; doubles: number[] }[] = [];
  const env = { EVENTS: { writeDataPoint: (p: { indexes: string[]; blobs: string[]; doubles: number[] }) => { points.push(p); } } } as unknown as Env;
  return { env, points };
}
const post = (body: string, headers: Record<string, string> = {}): Request =>
  new Request('https://devception.com/e', { method: 'POST', body, headers: { 'content-length': String(new TextEncoder().encode(body).length), ...headers } });

test('/e writes one data point for a good beacon and nothing for anything else', async () => {
  const { env, points } = beaconEnv();
  const good = JSON.stringify({ t: 'copy', c: 'STTI-FLSN-MO', s: 'week', w: 'fresh', g: 'ship', st: 'web', d: 1 });
  assert.equal((await handleBeacon(post(good, { origin: 'https://devception.com' }), env)).status, 204);
  assert.equal((await handleBeacon(post(good), env)).status, 204, 'sendBeacon from some browsers sends no Origin');
  assert.equal(points.length, 2);
  assert.deepEqual(points[0], { indexes: ['copy'], blobs: ['copy', 'STTI-FLSN-MO', 'week', 'fresh', 'ship', 'web'], doubles: [1] });

  assert.equal((await handleBeacon(post(good, { origin: 'https://evil.example' }), env)).status, 403);
  assert.equal((await handleBeacon(post('{"t":"roll"}'), env)).status, 400, 'there is no roll beacon: a roll sends nothing');
  assert.equal((await handleBeacon(post('not json'), env)).status, 400);
  assert.equal((await handleBeacon(post('x'.repeat(600)), env)).status, 413);
  assert.equal((await handleBeacon(new Request('https://devception.com/e'), env)).status, 405);
  assert.equal(points.length, 2, 'nothing else was written');

  const messy = JSON.stringify({ t: 'share', c: '<script>', s: 'A'.repeat(100), w: 'ok', g: 5, st: '', d: 7 });
  assert.equal((await handleBeacon(post(messy), env)).status, 204);
  assert.deepEqual(points[2], { indexes: ['share'], blobs: ['share', '', '', 'ok', '', ''], doubles: [0] }, 'unknown fields are dropped, not stored');
});

test('without the Analytics Engine binding the beacon still answers', async () => {
  const res = await handleBeacon(post(JSON.stringify({ t: 'copy', c: 'STTI-FLSN-MO' })), {} as Env);
  assert.equal(res.status, 204);
});

test('a preview description keeps exactly 200 characters and cuts 201 at a word', () => {
  const s200 = 'word '.repeat(40);
  assert.equal(s200.length, 200);
  assert.equal(shorten(s200), s200);
  const cut = shorten(`${s200}x`);
  assert.ok(cut.endsWith('...') && cut.length < 200, cut.length.toString());
  assert.ok(!cut.includes('x'));
});

test('/e tells a GET what it takes, and its answer is never cached', async () => {
  const { env } = beaconEnv();
  const get = await handleBeacon(new Request('https://devception.com/e'), env);
  assert.equal(get.status, 405);
  assert.equal(get.headers.get('allow'), 'POST');
  const ok = await handleBeacon(post(JSON.stringify({ t: 'copy', c: 'STTI-FLSN-MO' })), env);
  assert.equal(ok.status, 204);
  assert.equal(ok.headers.get('cache-control'), 'no-store');
});

// ---- Rolling is in the browser: the Worker has no roll route and no counter ----

import worker from '../worker/index.ts';
import { readFileSync } from 'node:fs';

test('the Worker does not answer /r, so a request to it goes to the static files and costs no Worker CPU', async () => {
  const seen: string[] = [];
  const env = { ASSETS: { fetch: async (r: Request) => { seen.push(new URL(r.url).pathname); return new Response('static', { status: 404 }); } } } as unknown as Env;
  const ctx = { waitUntil: () => {}, passThroughOnException: () => {} } as unknown as ExecutionContext;
  for (const path of ['/r', '/roll', '/api/roll', '/__reset-rolls', '/god']) {
    const res = await worker.fetch(new Request(`https://devception.com${path}`, { method: 'POST', body: '{}' }), env, ctx);
    assert.equal(res.status, 404, path);
  }
  assert.deepEqual(seen, ['/r', '/roll', '/api/roll', '/__reset-rolls', '/god']);
});

test('the deploy file runs the Worker first on its six routes only, keeps no Durable Object, has one public address and deletes the old one', () => {
  const text = readFileSync('wrangler.jsonc', 'utf8');
  const config = text.replace(/^\s*\/\/.*$/gm, '');
  const json = JSON.parse(config) as { assets: { run_worker_first: string[] }; migrations: { tag: string; deleted_classes?: string[] }[]; durable_objects?: unknown; workers_dev?: boolean };
  assert.deepEqual(json.assets.run_worker_first, ['/e', '/i/*', '/daily', '/daily/*', '/weekly', '/og/*']);
  assert.equal(json.workers_dev, false, 'the site answers on its two custom domains and on no workers.dev address');
  assert.equal(json.durable_objects, undefined);
  assert.deepEqual(json.migrations.at(-1), { tag: 'v2', deleted_classes: ['RollLedger'] });
  assert.equal(/GOD|LEDGER/.test(text.replace(/RollLedger/g, '')), false, 'no owner code and no counter binding');
});

// ---- The routes the Worker does answer ----

class FakeRewriter { on(): this { return this; } transform(r: Response): Response { return r; } }
(globalThis as unknown as { HTMLRewriter: unknown }).HTMLRewriter = FakeRewriter;

function routeEnv(): { env: Env; seen: string[] } {
  const seen: string[] = [];
  const env = { ASSETS: { fetch: async (r: Request) => { seen.push(new URL(r.url).pathname); return new Response('<html><title>x</title></html>', { status: 200, headers: { 'content-type': 'text/html' } }); } } } as unknown as Env;
  return { env, seen };
}
const ctx0 = { waitUntil: () => {}, passThroughOnException: () => {} } as unknown as ExecutionContext;

test('an idea link, the Daily, the Weekly and an unknown idea code all get the front page shell, and a path that only looks like them does not', async () => {
  for (const path of ['/i/STTI-FLSN-MO', '/i/', '/i/ZZZZ-ZZZZ-ZZ', '/daily', '/daily/2', '/weekly']) {
    const { env, seen } = routeEnv();
    const res = await worker.fetch(new Request(`https://devception.com${path}`), env, ctx0);
    assert.equal(res.status, 200, path);
    assert.deepEqual(seen, ['/'], `${path} is answered with the front page`);
    assert.match(res.headers.get('content-type') ?? '', /text\/html/);
    assert.equal(res.headers.get('cache-control'), 'no-cache');
  }
  for (const path of ['/dailyx', '/weeklyx', '/idea/STTI-FLSN-MO', '/inbox', '/', '/reality/', '/assets/app.css']) {
    const { env, seen } = routeEnv();
    await worker.fetch(new Request(`https://devception.com${path}`), env, ctx0);
    assert.deepEqual(seen, [path], `${path} goes straight to the static files`);
  }
});

test('idea links, the Daily and the Weekly take GET and HEAD, and turn every other method away with the list that works', async () => {
  for (const path of ['/i/STTI-FLSN-MO', '/daily', '/daily/2', '/weekly']) {
    for (const method of ['POST', 'PUT', 'DELETE', 'PATCH']) {
      const { env, seen } = routeEnv();
      const res = await worker.fetch(new Request(`https://devception.com${path}`, { method, body: method === 'DELETE' ? undefined : '{}' }), env, ctx0);
      assert.equal(res.status, 405, `${method} ${path}`);
      assert.equal(res.headers.get('allow'), 'GET, HEAD');
      assert.deepEqual(seen, [], 'the page was not even fetched');
    }
    const { env } = routeEnv();
    assert.equal((await worker.fetch(new Request(`https://devception.com${path}`, { method: 'HEAD' }), env, ctx0)).status, 200, `HEAD ${path}`);
  }
});

test('/e and the preview pictures are answered by the Worker and never reach the static files', async () => {
  const stash = (globalThis as { caches?: unknown }).caches;
  const stored: string[] = [];
  (globalThis as { caches?: unknown }).caches = { default: { match: async () => undefined, put: async (r: Request) => void stored.push(new URL(r.url).pathname) } };
  try {
    const { env, points } = beaconEnv();
    const { env: assets, seen } = routeEnv();
    const both = { ...env, ASSETS: assets.ASSETS } as Env;

    const beacon = await worker.fetch(post(JSON.stringify({ t: 'copy', c: 'STTI-FLSN-MO' })), both, ctx0);
    assert.equal(beacon.status, 204);
    assert.equal(points.length, 1, '/e wrote its one data point');

    const png = await worker.fetch(new Request('https://devception.com/og/STTI-FLSN-MO.png'), both, ctx0);
    assert.equal(png.status, 200);
    assert.equal(png.headers.get('content-type'), 'image/png');
    assert.equal((await worker.fetch(new Request('https://devception.com/og/not-a-code.png'), both, ctx0)).status, 404);
    assert.deepEqual(seen, [], 'none of the three requests went to the static files');
  } finally { (globalThis as { caches?: unknown }).caches = stash; }
});

test('a preview picture saved at the edge before the drawing changed is not served: the cache key names the drawing', async () => {
  const stash = (globalThis as { caches?: unknown }).caches;
  const stored: string[] = [];
  const old = new Response('the old picture', { headers: { 'content-type': 'image/png' } });
  (globalThis as { caches?: unknown }).caches = {
    default: {
      // what the edge held before this version: the same path with no version in the key
      match: async (r: Request) => (new URL(r.url).search === '' ? old.clone() : undefined),
      put: async (r: Request) => void stored.push(new URL(r.url).pathname + new URL(r.url).search),
    },
  };
  try {
    const { env } = beaconEnv();
    for (const path of ['/og/default.png', '/og/STTI-FLSN-MO.png']) {
      const res = await worker.fetch(new Request(`https://devception.com${path}`), env, ctx0);
      assert.equal(res.status, 200, path);
      assert.notEqual(await res.text(), 'the old picture', `${path} came from the old entry`);
    }
    assert.deepEqual(stored, [`/og/default.png?v=${PICTURE_VERSION}`, `/og/STTI-FLSN-MO.png?v=${PICTURE_VERSION}`], 'a new picture is saved under the versioned key');
  } finally { (globalThis as { caches?: unknown }).caches = stash; }
});

test('a Daily link with a number that is too big, too small or not whole opens today and never throws', () => {
  const now = noon('2026-12-04');
  const today = { n: 2, date: '2026-12-04' };
  for (const n of [3, 99_999, 2_900_000, 3_000_000, 99_999_999, 100_000_000, 1e20, Infinity, 0, -1, 1.5, NaN]) assert.deepEqual(dailyForLink(n, now), today, String(n));
  assert.deepEqual(dailyForLink(1, now), { n: 1, date: '2026-12-03' });
  // A clock before the launch day is the launch day: there is no Daily #0 and no negative number.
  for (const when of ['1970-01-01', '2000-01-01', '2026-12-02']) assert.deepEqual(dailyForLink(null, noon(when)), { n: 1, date: '2026-12-03' }, when);
});
