// Five laws found by attacking the page's own rows in the ship round. None of them was stated by a row, and all of them held.
// They are pinned here so a later change that breaks one fails by name.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { engine } from './helpers.ts';
import { rngFromString } from '../src/core/rng.ts';
import { DEFAULT_SETTINGS, emptyRecent } from '../src/core/types.ts';
import type { RolledIdea, Settings } from '../src/core/types.ts';
import { GOALS, SCOPES, WEIRDS, dailyNumber, dateOfDaily, ideaPath, isoWeek, parseSettings, redditSubmitUrl, redditTitle } from '../src/core/share.ts';
import { STACK_IDS } from '../src/core/stacks.ts';
import { ART_IDS, DEFAULT_ART, DEFAULT_VIEW, VIEW_IDS } from '../src/core/art.ts';
import { makePitch } from '../src/core/pitch.ts';
import { Store } from '../src/core/state.ts';

const weirdness = ['grounded', 'fresh', 'unhinged'] as const;
function ideas(n: number): RolledIdea[] {
  const out: RolledIdea[] = [];
  for (let i = 0; i < n; i++) {
    const r = engine.roll({ ...DEFAULT_SETTINGS, weirdness: weirdness[i % 3] }, {}, emptyRecent(), rngFromString(`laws-${i}`));
    assert.ok(r.ok, `seed ${i} rolls`);
    out.push(r.idea);
  }
  return out;
}

test('a Reddit title fits the 300 characters Reddit allows, and the submit address stays short enough to open', () => {
  for (const idea of ideas(400)) {
    const code = engine.encode(idea);
    assert.ok(redditTitle(idea, code).length <= 300, code);
    assert.ok(redditSubmitUrl(idea, code, { ...DEFAULT_SETTINGS, art: ART_IDS[ART_IDS.length - 1], view: VIEW_IDS[VIEW_IDS.length - 1] }).length <= 2000, code);
  }
});

test('every setting a link carries comes back from the link, one at a time and all together; a default is never written', () => {
  const back = (s: Partial<Settings>) => parseSettings(new URL(`https://x${ideaPath('STTI-FLSN-MO', { ...DEFAULT_SETTINGS, ...s })}`).searchParams);
  for (const scope of SCOPES) assert.equal(back({ scope }).scope, scope);
  for (const goal of GOALS) assert.ok(goal === 'practice' ? back({ goal }).goal === undefined : back({ goal }).goal === goal);
  for (const weirdness of WEIRDS) assert.ok(weirdness === 'fresh' ? back({ weirdness }).weirdness === undefined : back({ weirdness }).weirdness === weirdness);
  for (const stack of STACK_IDS) assert.equal(back({ stack }).stack, stack);
  for (const art of ART_IDS) assert.ok(art === DEFAULT_ART ? back({ art }).art === undefined : back({ art }).art === art, art);
  for (const view of VIEW_IDS) assert.ok(view === DEFAULT_VIEW ? back({ view }).view === undefined : back({ view }).view === view, view);
  const all: Partial<Settings> = { scope: 'week', weirdness: 'unhinged', goal: 'ship', stack: STACK_IDS[STACK_IDS.length - 1], art: ART_IDS[ART_IDS.length - 1], view: VIEW_IDS[VIEW_IDS.length - 1], promptType: 'chat' };
  assert.deepEqual(back(all), all);
});

test('whatever a device saved under dc:v2, the store loads, every setting is one the page knows and every roll decodes', () => {
  const today = new Date().toISOString().slice(0, 10);
  const hostile: unknown[] = [
    null, [], 7, { v: 2 }, { v: 2, settings: null },
    { v: 2, settings: { art: '__proto__', stack: 7, scope: {}, view: [], goal: null } },
    { v: 2, settings: { scope: 'hour', constructor: { prototype: { polluted: 1 } } } },
    { v: 2, banned: 'x', recent: 5, seen: 'no', picks: [null, 1, { day: 1, code: 2 }, { day: 'd', code: 'STTI-FLSN-MO' }] },
    { v: 2, day: today, rolls: ['nope', 7, null, 'STTI-FLSN-MO'], pick: 9, view: -5 },
    { v: 2, day: 'x', rolls: 'abc', pick: 'a', view: 'b', muted: 'yes' },
    { v: 2, picks: Array.from({ length: 5000 }, () => ({ day: 'd', code: 'zzzz' })) },
    { v: 3, settings: { scope: 'hour' } },
  ];
  const raws = [...hostile.map((h) => JSON.stringify(h)), 'not json {', ''];
  for (const raw of raws) {
    const s = new Store(engine, { storage: { getItem: () => raw, setItem: () => {} }, rng: rngFromString('h') });
    const st = s.settings;
    assert.ok((SCOPES as readonly string[]).includes(st.scope) && (WEIRDS as readonly string[]).includes(st.weirdness) && (GOALS as readonly string[]).includes(st.goal), raw.slice(0, 50));
    assert.ok((STACK_IDS as readonly string[]).includes(st.stack) && (ART_IDS as readonly string[]).includes(st.art) && (VIEW_IDS as readonly string[]).includes(st.view), raw.slice(0, 50));
    assert.ok(s.rolls.length <= 5 && s.rolls.every((c) => engine.decode(c).ok), raw.slice(0, 50));
    assert.equal(({} as Record<string, unknown>).polluted, undefined, 'nothing reached Object.prototype');
  }
});

test('no pitch, plan or prompt carries a placeholder, whatever tool, art style, view, prompt type, goal or scope is set', () => {
  const leak = /undefined|\bnull\b|NaN|\[object|\{\{|\}\}|\$\{/;
  const pick = <T,>(a: readonly T[], i: number): T => a[i % a.length];
  ideas(400).forEach((idea, i) => {
    const settings = { ...DEFAULT_SETTINGS, stack: pick(STACK_IDS, i), art: pick(ART_IDS, i * 7), view: pick(VIEW_IDS, i * 3), promptType: i % 2 ? 'chat' : 'agent', goal: pick(GOALS, i), scope: pick(SCOPES, i) } as Settings;
    const strings = (v: unknown, path: string): [string, string][] =>
      typeof v === 'string' ? [[path, v]] : v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => strings(x, `${path}.${k}`)) : [];
    for (const [path, text] of strings(makePitch(engine, idea, settings), 'pitch')) assert.doesNotMatch(text, leak, `${engine.encode(idea)} ${path}`);
  });
});

test('the Weekly label changes only on a Monday and never repeats, across every year end for twelve years, and a Daily number maps back to its date', () => {
  const start = Date.UTC(2020, 0, 1);
  let previous = '';
  const seen = new Set<string>();
  for (let d = 0; d < 366 * 12; d++) {
    const at = new Date(start + d * 86_400_000);
    const date = at.toISOString().slice(0, 10);
    const week = isoWeek(date);
    if (previous && week !== previous) {
      assert.equal(at.getUTCDay(), 1, `${date} changed the week on a day that is not Monday`);
      assert.ok(!seen.has(week), `${week} came round twice`);
    }
    if (previous && week === previous) assert.notEqual(at.getUTCDay(), 1, `Monday ${date} kept ${week}`);
    seen.add(week);
    previous = week;
    assert.equal(dateOfDaily(dailyNumber(date)), date);
  }
  assert.equal(isoWeek('2026-12-28'), '2026-W53');
  assert.equal(isoWeek('2027-01-03'), '2026-W53');
  assert.equal(isoWeek('2027-01-04'), '2027-W01');
});
