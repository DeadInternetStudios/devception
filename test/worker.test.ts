import { test } from 'node:test';
import assert from 'node:assert/strict';
import { metaFor, shorten } from '../worker/meta.ts';
import { handleBeacon } from '../worker/events.ts';
import { dailyCodeFor, dailyForLink } from '../src/core/daily.ts';
import { engine as workerEngine } from '../worker/card.ts';
import deck from '../data/deck.json' with { type: 'json' };
import { createEngine } from '../src/core/engine.ts';
import type { Deck } from '../src/core/types.ts';
import type { Env } from '../worker/index.ts';

// The page builds its engine from the same file, in the browser. A second one here stands in for it.
const engine = createEngine(deck as unknown as Deck);
const noon = (date: string): number => Date.parse(`${date}T12:00:00Z`);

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
  assert.equal((await handleBeacon(post('{"t":"roll"}'), env)).status, 400, 'rolls are counted by the server, not by a beacon');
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

// ---- POST /r, with a stand-in for the counter so no Durable Object is needed ----

import { handleRoll } from '../worker/roll.ts';

function rollEnv(): { env: Env; touched: string[] } {
  const touched: string[] = [];
  const env = {
    LEDGER: { getByName: () => ({ take: async (code: string) => { touched.push(code); return { ok: true, day: '2026-12-03', codes: [code], resetAt: Date.now() + 1000 }; } }) },
  } as unknown as Env;
  return { env, touched };
}
const rollReq = (code: string, nonce = 'nonce-12345678'): Request => {
  const body = JSON.stringify({ code, nonce });
  return new Request('https://devception.com/r', { method: 'POST', body, headers: { origin: 'https://devception.com', 'content-type': 'application/json', 'content-length': String(body.length), 'cf-connecting-ip': '203.0.113.9' } });
};

test('a roll of a real idea reaches the counter', async () => {
  const { env, touched } = rollEnv();
  const res = await handleRoll(rollReq('STTI-FLSN-MO'), env);
  assert.equal(res.status, 200);
  assert.deepEqual(touched, ['STTI-FLSN-MO']);
});

test('a code that looks like an idea code but is not one is refused before the counter, so the day only ever holds real ideas', async () => {
  const { env, touched } = rollEnv();
  for (const code of ['STTI-FLSN-MB', 'ZZZZ-ZZZZ-ZZ', '0000-0000-00', 'STTI-FLSN-M0']) {
    const res = await handleRoll(rollReq(code), env);
    assert.equal(res.status, 400, code);
  }
  assert.deepEqual(touched, [], 'nothing reached the counter');
});
