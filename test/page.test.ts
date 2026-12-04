// The page is wired to the rest of the app: every key does only its own job, every path the page handles is served, and a
// jam survives a closed tab. These read the page's files, because the DOM itself has no test runner here.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JAM_KEY, readJam } from '../src/app/jam.ts';
import { FROM_TAG } from '../src/app/views.ts';

const html = readFileSync('index.html', 'utf8');
const main = readFileSync('src/app/main.ts', 'utf8');

test('the only keys that cycle a setting are the three setting chips, and the Daily key is not one of them', () => {
  const chips = [...html.matchAll(/<button\b[^>]*\bclass="chip[ "][^>]*>/g)].map((m) => m[0]);
  assert.equal(chips.length, 4, 'the Daily key and the three setting chips');
  const withSetting = chips.filter((c) => /\bdata-setting="(scope|weirdness|goal)"/.test(c));
  assert.equal(withSetting.length, 3);
  const daily = chips.find((c) => /id="btn-daily"/.test(c))!;
  assert.ok(daily && !/data-setting/.test(daily), 'the Daily key has no setting to cycle');
  // The script wires cycling to chips that name a setting, never to every `.chip`.
  assert.ok(/querySelectorAll<HTMLElement>\('\.chip\[data-setting\]'\)/.test(main), 'cycling is bound to .chip[data-setting]');
  assert.equal(/querySelectorAll[^)]*\('\.chip'\)/.test(main), false, 'no loop over every .chip');
  assert.ok(/\$\('#btn-daily'\)\.addEventListener\('click', openDaily\)/.test(main), 'the Daily key opens the Daily');
});

test('every path the page handles on load is a path the Worker runs first, so the host serves it', () => {
  const boot = main.slice(main.indexOf('async function boot()'));
  const handled = new Set<string>();
  for (const m of boot.matchAll(/path === '\/([a-z]+)'/g)) handled.add(`/${m[1]}`);
  for (const m of boot.matchAll(/\/\^\\\/([a-z]+)/g)) handled.add(`/${m[1]}`);
  assert.deepEqual([...handled].sort(), ['/daily', '/i', '/weekly'], 'the page handles /i/<code>, /daily and /weekly');

  const config = readFileSync('wrangler.jsonc', 'utf8').replace(/^\s*\/\/.*$/gm, '');
  const first = (JSON.parse(config) as { assets: { run_worker_first: string[] } }).assets.run_worker_first;
  for (const path of handled) {
    const probe = path === '/i' ? '/i/ABCD-EFGH-IJ' : path;
    const served = first.some((p) => (p.endsWith('/*') ? probe.startsWith(p.slice(0, -1)) : p === probe));
    assert.ok(served, `${path} is in run_worker_first (${first.join(', ')})`);
  }
});

test('a jam is kept as a clock time, so it is still there after a closed tab, and anything that is not a jam is dropped', () => {
  const now = Date.parse('2026-12-05T10:00:00Z');
  const hour = JSON.stringify({ end: now + 60 * 60_000, code: 'STTI-FLSN-MO', minutes: 60 });
  const weekend = JSON.stringify({ end: now + 48 * 3_600_000, code: 'STTI-FLSN-MO', minutes: 2880 });
  assert.deepEqual(readJam(hour, now)?.minutes, 60);
  assert.deepEqual(readJam(weekend, now + 30 * 3_600_000)?.end, now + 48 * 3_600_000, 'thirty hours later it is still running');
  assert.equal(readJam(weekend, now + 49 * 3_600_000), null, 'a jam that ended while the tab was closed is gone');
  for (const bad of [null, '', 'not json', 'null', '[]', '{}', '{"end":"soon","code":"x","minutes":1}', JSON.stringify({ end: now + 9 * 24 * 3_600_000, code: 'x', minutes: 1 }), JSON.stringify({ end: now + 1000, minutes: 1 })]) {
    assert.equal(readJam(bad, now), null, String(bad));
  }
  assert.equal(JAM_KEY, 'dc:jam');
  // It is saved where a closed tab keeps it.
  const jam = readFileSync('src/app/jam.ts', 'utf8');
  assert.equal(/sessionStorage/.test(jam.replace(/^\/\/.*$/gm, '')), false, 'the jam does not use sessionStorage');
  assert.ok(/localStorage\.setItem\(JAM_KEY/.test(jam));
});

test('the pitch shows the stamp, the rarity, the title and the hook, and everything else sits in the one closed fold', () => {
  const views = readFileSync('src/app/views.ts', 'utf8');
  const body = views.slice(views.indexOf('export function renderPitch'), views.indexOf('function marketBlock'));
  const shownAt = body.indexOf('host.replaceChildren(');
  assert.ok(shownAt > 0, 'renderPitch fills the card in one call');
  const shown = body.slice(shownAt);
  const fold = body.slice(body.indexOf("el('details', { class: 'more'"), shownAt);
  assert.ok(/stampEl\(p\.code\)/.test(shown) && /rarity-tag/.test(shown) && /p\.title/.test(shown) && /p\.hook/.test(shown), 'the head, the title and the hook are outside the fold');
  assert.ok(/\{ class: 'pitch__from' \}, from/.test(shown), 'a Daily, Weekly or shared idea says so before the fold');
  assert.deepEqual(Object.values(FROM_TAG), ['Daily', 'Weekly', 'Shared'], 'one word each');
  assert.ok(/^\s*fold,\s*$/m.test(shown), 'the fold is the last child');
  assert.ok(/\{ class: 'more', open: wasOpen \}/.test(fold), 'the fold starts closed and keeps the visitor\'s choice across rolls');
  for (const part of ['p.tension', 'p.clicks', 'marketBlock(p)', 'p.howItPlays', 'p.milestones', 'p.juice', 'remixBlock(store)', 'p.goalNote', 'pressureLine(idea)', 'metaLine(']) {
    assert.ok(fold.includes(part), `${part} is in the fold`);
    assert.equal(shown.includes(part), false, `${part} is not outside the fold`);
  }
  assert.equal(/p\.logline/.test(body), false, 'the page never shows the whole logline before the fold');
});
