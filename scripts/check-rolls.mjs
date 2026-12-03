// End-to-end check of the five-rolls rule against a running Worker.
//   npm run check:rolls -- http://127.0.0.1:8788 --spoof      (wrangler dev: separate networks are made with a header)
//   npm run check:rolls -- https://devception.com             (production: spends the caller's own five rolls for today)
// Exits 1 on the first thing that does not hold.

import { readFileSync } from 'node:fs';

const base = (process.argv[2] ?? 'http://127.0.0.1:8788').replace(/\/$/, '');
const spoof = process.argv.includes('--spoof');
const origin = new URL(base).origin;
const stamp = Date.now().toString(36);
let failed = 0;

const ok = (cond, what, extra = '') => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${extra ? `  (${extra})` : ''}`);
  if (!cond) failed++;
};

async function roll(code, nonce, { ip, headers = {}, body } = {}) {
  const res = await fetch(`${base}/r`, {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json', ...(ip ? { 'cf-connecting-ip': ip } : {}), ...headers },
    body: body ?? JSON.stringify({ code, nonce }),
  });
  let json = null;
  try { json = await res.json(); } catch { /* not JSON */ }
  return { status: res.status, json, headers: res.headers };
}

const ip = spoof ? `198.51.100.${(Date.now() % 200) + 1}` : undefined;
// Five real idea codes (the Worker refuses a code that does not decode): the first Dailies.
const REAL = Object.values(JSON.parse(readFileSync(new URL('../data/daily.json', import.meta.url), 'utf8'))).slice(0, 6);
const code = (i) => REAL[i];

// ---- refusals that must never reach the counter ----
const get = await fetch(`${base}/r`);
ok(get.status === 405, 'GET /r is refused', `status ${get.status}`);
const wrongOrigin = await roll(code(0), `nonce-${stamp}-x`, { ip, headers: { origin: 'https://example.com' } });
ok(wrongOrigin.status === 403, 'a request from another origin is refused', `status ${wrongOrigin.status}`);
const wrongType = await roll(code(0), '', { ip, headers: { 'content-type': 'text/plain' } });
ok(wrongType.status === 415, 'a body that is not JSON is refused', `status ${wrongType.status}`);
const badCode = await roll('<script>', `nonce-${stamp}-y`, { ip });
ok(badCode.status === 400, 'a code that is not a code is refused', `status ${badCode.status}`);
const bigBody = await roll('', '', { ip, body: JSON.stringify({ code: 'x'.repeat(2000), nonce: 'y' }) });
ok(bigBody.status === 413, 'a large body is refused', `status ${bigBody.status}`);

// ---- the rule ----
const seen = [];
for (let i = 0; i < 5; i++) {
  const r = await roll(code(i), `nonce-${stamp}-${i}`, { ip });
  seen.push(r);
  ok(r.status === 200 && r.json?.ok === true && r.json.codes.length === i + 1 && r.json.left === 4 - i, `roll ${i + 1} of 5 is counted`, `status ${r.status}, left ${r.json?.left}`);
}
ok(seen[4].json.codes.join() === [0, 1, 2, 3, 4].map(code).join(), 'the five codes come back in order');
ok(seen[0].headers.get('cache-control') === 'no-store', 'the answer is not cacheable');

const sixth = await roll(code(5), `nonce-${stamp}-5`, { ip });
ok(sixth.status === 429 && sixth.json?.ok === false && sixth.json.left === 0, 'roll 6 is refused with 429', `status ${sixth.status}`);
ok(sixth.json?.codes.length === 5, 'a refusal still returns the five codes, so a cleared browser gets them back');
ok(Number(sixth.headers.get('retry-after')) > 0, 'a refusal says when to come back', `retry-after ${sixth.headers.get('retry-after')}`);
ok(sixth.json?.resetAt > Date.now(), 'and the reset time is in the future');

const again = await roll(code(4), `nonce-${stamp}-4`, { ip });
ok(again.status === 200 && again.json?.codes.length === 5, 'a retry of the fifth tap is answered, not refused and not counted twice', `status ${again.status}`);

if (spoof) {
  const other = await roll(code(0), `nonce-${stamp}-o`, { ip: `203.0.113.${(Date.now() % 200) + 1}` });
  ok(other.status === 200 && other.json?.codes.length === 1, 'another network starts at one roll');
  const v6a = `2001:db8:${stamp.length}:${(Date.now() % 9000) + 1}::1`;
  const v6b = v6a.replace('::1', ':abcd:1:2:3');
  const first = await roll(code(0), `nonce-${stamp}-a`, { ip: v6a });
  const second = await roll(code(1), `nonce-${stamp}-b`, { ip: v6b });
  ok(first.json?.codes.length === 1 && second.json?.codes.length === 2, 'two IPv6 addresses in one /64 share one counter');
}

console.log(failed ? `\n${failed} check${failed === 1 ? '' : 's'} failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
