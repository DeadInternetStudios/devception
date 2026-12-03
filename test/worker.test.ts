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

const rollReqWith = (headers: Record<string, string>, body = JSON.stringify({ code: 'STTI-FLSN-MO', nonce: 'nonce-12345678' }), method = 'POST'): Request =>
  new Request('https://devception.com/r', { method, body: method === 'GET' ? undefined : body, headers: { origin: 'https://devception.com', 'content-type': 'application/json', 'content-length': String(body.length), ...headers } });

test('/r turns away a wrong method, origin, type, size or body before the counter is touched', async () => {
  const { env, touched } = rollEnv();
  const get = await handleRoll(rollReqWith({}, '', 'GET'), env);
  assert.equal(get.status, 405);
  assert.equal(get.headers.get('allow'), 'POST');
  assert.equal((await handleRoll(rollReqWith({ origin: 'https://evil.example' }), env)).status, 403);
  assert.equal((await handleRoll(new Request('https://devception.com/r', { method: 'POST', body: '{}', headers: { 'content-type': 'application/json', 'content-length': '2' } }), env)).status, 403, 'no Origin at all');
  assert.equal((await handleRoll(rollReqWith({ 'content-type': 'text/plain' }), env)).status, 415);
  assert.equal((await handleRoll(rollReqWith({}, JSON.stringify({ code: 'STTI-FLSN-MO', nonce: 'x'.repeat(300) })), env)).status, 413);
  assert.equal((await handleRoll(rollReqWith({ 'content-length': '0' }), env)).status, 413);
  assert.equal((await handleRoll(rollReqWith({}, 'not json at all'), env)).status, 400);
  assert.equal((await handleRoll(rollReqWith({}, JSON.stringify({ code: 'STTI-FLSN-MO', nonce: 'short' })), env)).status, 400, 'the request id is 8 to 40 characters');
  assert.deepEqual(touched, []);
});

test('a refused roll answers 429 with the day\'s codes, nothing left and a retry-after in seconds, and is never cached', async () => {
  const resetAt = Date.now() + 3_600_000;
  const codes = ['AAAA-BBBB-C1', 'AAAA-BBBB-C2', 'AAAA-BBBB-C3', 'AAAA-BBBB-C4', 'AAAA-BBBB-C5'];
  const env = { LEDGER: { getByName: () => ({ take: async () => ({ ok: false, day: '2026-12-03', codes, resetAt }) }) } } as unknown as Env;
  const res = await handleRoll(rollReq('STTI-FLSN-MO'), env);
  assert.equal(res.status, 429);
  const wait = Number(res.headers.get('retry-after'));
  assert.ok(wait >= 3599 && wait <= 3600, `retry-after ${wait}`);
  assert.equal(res.headers.get('content-type'), 'application/json');
  assert.equal(res.headers.get('cache-control'), 'no-store');
  const body = await res.json() as { ok: boolean; codes: string[]; left: number };
  assert.deepEqual([body.ok, body.codes, body.left], [false, codes, 0]);
});

test('only a counted roll is written as an event, and its point says which of the five it was', async () => {
  const points: { indexes: string[]; blobs: string[]; doubles: number[] }[] = [];
  const envFor = (ok: boolean, codes: string[]): Env => ({
    LEDGER: { getByName: () => ({ take: async () => ({ ok, day: '2026-12-03', codes, resetAt: Date.now() + 1000 }) }) },
    EVENTS: { writeDataPoint: (p: { indexes: string[]; blobs: string[]; doubles: number[] }) => { points.push(p); } },
  } as unknown as Env);
  await handleRoll(rollReq('STTI-FLSN-MO'), envFor(true, ['AAAA-BBBB-C1', 'STTI-FLSN-MO']));
  assert.deepEqual(points, [{ indexes: ['roll'], blobs: ['roll', 'STTI-FLSN-MO'], doubles: [2] }]);
  await handleRoll(rollReq('STTI-FLSN-MO'), envFor(false, ['AAAA-BBBB-C1', 'STTI-FLSN-MO']));
  await handleRoll(rollReq('STTI-FLSN-MO'), envFor(true, ['STTI-FLSN-MO', 'AAAA-BBBB-C1']));
  assert.equal(points.length, 1, 'a refusal and a repeat of an earlier tap write nothing');
});

// ---- The owner's unlimited rolls ----

import { isGod } from '../worker/god.ts';

const OWNER = 'owner-code-0123456789abcdef';
const sha256 = async (s: string): Promise<string> =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');

test('the owner code skips the counter and writes no event, and a wrong code, no secret or a bad idea code gets nothing extra', async () => {
  const hash = await sha256(OWNER);
  const points: unknown[] = [];
  const { env, touched } = rollEnv();
  const withSecret = { ...env, GOD_HASH: hash, EVENTS: { writeDataPoint: (p: unknown) => { points.push(p); } } } as unknown as Env;

  const yes = await handleRoll(rollReqWith({ 'x-god': OWNER }), withSecret);
  assert.equal(yes.status, 200);
  const body = await yes.json() as { ok: boolean; god: boolean; codes: string[]; left: number; day: string; resetAt: number };
  assert.deepEqual([body.ok, body.god, body.codes, body.left], [true, true, ['STTI-FLSN-MO'], 5]);
  assert.match(body.day, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(body.resetAt > Date.now());
  assert.deepEqual([touched.length, points.length], [0, 0], 'no Durable Object request and no data point');

  await handleRoll(rollReqWith({ 'x-god': `${OWNER}x` }), withSecret);
  assert.equal(touched.length, 1, 'a wrong code is an ordinary roll');
  const plain = await handleRoll(rollReqWith({ 'x-god': OWNER }), env);
  assert.equal(touched.length, 2, 'with no secret set the right code is only a header');
  assert.equal(((await plain.json()) as { god?: boolean }).god, undefined);

  const bad = rollReqWith({ 'x-god': OWNER }, JSON.stringify({ code: 'STTI-FLSN-MB', nonce: 'nonce-12345678' }));
  assert.equal((await handleRoll(bad, withSecret)).status, 400, 'the owner still rolls only real ideas');
});

test('the owner check says yes to exactly one code, and never when the secret is missing or malformed', async () => {
  const hash = await sha256(OWNER);
  assert.equal(await isGod(OWNER, hash), true);
  assert.equal(await isGod(`${OWNER}x`, hash), false);
  assert.equal(await isGod(OWNER.slice(1), hash), false);
  assert.equal(await isGod(null, hash), false);
  assert.equal(await isGod('', hash), false);
  assert.equal(await isGod('x'.repeat(65), hash), false);
  assert.equal(await isGod(OWNER, undefined), false);
  assert.equal(await isGod(OWNER, ''), false);
  assert.equal(await isGod(OWNER, hash.toUpperCase()), false, 'the secret is lower-case hex');
  assert.equal(await isGod(OWNER, hash.slice(0, 63)), false);
  assert.equal(await isGod(hash, hash), false, 'the hash is not the code');
});
