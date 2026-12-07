import { test } from 'node:test';
import assert from 'node:assert/strict';
import { engine } from './helpers.ts';
import { rngFromString } from '../src/core/rng.ts';
import { DEFAULT_SETTINGS, SLOTS, emptyRecent } from '../src/core/types.ts';
import type { Idea } from '../src/core/types.ts';
import { makePitch } from '../src/core/pitch.ts';
import {
  DAILY_ONE, ORIGIN, absolute, dailyNumber, dateOfDaily, fullCode, ideaPath, isoWeek, msUntilNextDaily, parseDare, parseSettings,
  redditSearchUrl, redditSubmitUrl, redditTitle, scopeMinutes, scopeOfOrigin, shareText, utcDate, weeklySeed, dailySeed,
} from '../src/core/share.ts';
import { know } from '../worker/card.ts';
import { looksOf } from '../src/core/looks.ts';
import { ART_IDS, VIEW_IDS } from '../src/core/art.ts';
import { STACK_IDS } from '../src/core/stacks.ts';

function ideas(n: number): Idea[] {
  const out: Idea[] = [];
  for (let i = 0; i < n; i++) {
    const r = engine.roll({ ...DEFAULT_SETTINGS }, {}, emptyRecent(), rngFromString(`share-${i}`));
    assert.ok(r.ok);
    out.push(r.idea);
  }
  return out;
}

test('the page and the Worker describe one idea: same title, same logline, same cards, same code', () => {
  for (const idea of ideas(60)) {
    const code = engine.encode(idea);
    const pitch = makePitch(engine, idea, DEFAULT_SETTINGS);
    for (const form of [code, fullCode(code), code.toLowerCase(), `dc-${code.toLowerCase()}`]) {
      const k = know(form);
      assert.ok(k, form);
      assert.equal(k.code, code);
      assert.equal(k.title, pitch.title);
      assert.equal(k.description, pitch.logline);
      assert.equal(k.spec.rarity, pitch.rarity);
      // Five idea cards as they are rolled, then the look's Art card and the genre pair, which the page shows on every idea.
      assert.deepEqual(k.spec.chips, [
        ...SLOTS.flatMap((s) => (idea[s] ? [{ slot: s, name: idea[s]!.name }] : [])),
        { slot: 'art', name: looksOf(DEFAULT_SETTINGS).art.name },
        { slot: 'vibe', name: looksOf(DEFAULT_SETTINGS).vibe.name },
        { slot: 'mechanic', name: looksOf(DEFAULT_SETTINGS).mechanic.name },
      ]);
    }
  }
});

test('the copied prompt names the idea it was made for', () => {
  for (const idea of ideas(30)) {
    const pitch = makePitch(engine, idea, DEFAULT_SETTINGS);
    assert.ok(pitch.prompt.includes(pitch.title), 'the prompt carries the title');
    assert.ok(pitch.prompt.includes(idea.verb.name) || pitch.prompt.toLowerCase().includes(idea.verb.phrase.toLowerCase().slice(0, 12)));
  }
});

test('Daily numbers count from the build day and go both ways', () => {
  assert.equal(DAILY_ONE, '2026-12-03');
  assert.equal(dailyNumber('2026-12-03'), 1);
  assert.equal(dailyNumber('2026-12-04'), 2);
  assert.equal(dailyNumber('2027-01-01'), 30);
  assert.equal(dateOfDaily(1), '2026-12-03');
  assert.equal(dateOfDaily(30), '2027-01-01');
  for (const d of ['2026-12-03', '2027-02-28', '2028-02-29', '2028-03-01', '2030-12-31']) assert.equal(dateOfDaily(dailyNumber(d)), d);
});

test('the ISO week is the one a calendar prints, including the year-end weeks', () => {
  assert.equal(isoWeek('2026-12-03'), '2026-W49');
  assert.equal(isoWeek('2026-01-01'), '2026-W01');
  assert.equal(isoWeek('2024-12-30'), '2025-W01');
  assert.equal(isoWeek('2021-01-03'), '2020-W53');
  assert.equal(isoWeek('2027-01-03'), '2026-W53');
  assert.equal(isoWeek('2026-12-07'), '2026-W50');
  assert.equal(weeklySeed('2026-12-03'), 'weekly-2026-W49');
  assert.equal(dailySeed('2026-12-03'), 'daily-2026-12-03');
});

test('the next Daily is at midnight UTC', () => {
  const midnight = Date.UTC(2026, 11, 4);
  assert.equal(msUntilNextDaily(midnight - 1000), 1000);
  assert.equal(msUntilNextDaily(midnight), 86_400_000);
  assert.equal(msUntilNextDaily(midnight + 1), 86_400_000 - 1);
  assert.equal(utcDate(midnight - 1), '2026-12-03');
  assert.equal(utcDate(midnight), '2026-12-04');
});

test('a link holds only the settings that change the idea, and reads back the same', () => {
  const code = 'STTI-FLSN-MO';
  assert.equal(ideaPath(code), '/i/STTI-FLSN-MO');
  assert.equal(ideaPath(code, { weirdness: 'fresh', goal: 'practice', promptType: 'agent' }), '/i/STTI-FLSN-MO');
  const full = ideaPath(code, { scope: 'hour', stack: 'html', weirdness: 'unhinged', goal: 'ship', promptType: 'chat' }, '1h');
  const [path, qs] = full.split('?');
  assert.equal(path, '/i/STTI-FLSN-MO');
  const q = new URLSearchParams(qs);
  assert.deepEqual(parseSettings(q), { scope: 'hour', stack: 'html', weirdness: 'unhinged', goal: 'ship', promptType: 'chat' });
  assert.equal(parseDare(q), '1h');
  assert.equal(parseDare(new URLSearchParams('dare=weekend')), 'weekend');
  assert.equal(parseDare(new URLSearchParams('dare=forever')), null);
  assert.equal(parseDare(new URLSearchParams('')), null);
});

test('a link carries the tool, art style and view only when they are not the default, and reads them back', () => {
  const code = 'STTI-FLSN-MO';
  assert.equal(ideaPath(code, { art: 'shapes', view: 'any' }), '/i/STTI-FLSN-MO', 'the defaults are left out');
  const q = new URLSearchParams(ideaPath(code, { stack: 'unreal', art: 'pixel', view: 'iso' }).split('?')[1]);
  assert.deepEqual(parseSettings(q), { stack: 'unreal', art: 'pixel', view: 'iso' });
  for (const stack of STACK_IDS) assert.equal(parseSettings(new URLSearchParams(ideaPath(code, { stack }).split('?')[1])).stack, stack, stack);
  for (const art of ART_IDS) assert.equal(parseSettings(new URLSearchParams(ideaPath(code, { art }).split('?')[1])).art, art === 'shapes' ? undefined : art, art);
  for (const view of VIEW_IDS) assert.equal(parseSettings(new URLSearchParams(ideaPath(code, { view }).split('?')[1])).view, view === 'any' ? undefined : view, view);
  assert.deepEqual(parseSettings(new URLSearchParams('art=')), {});
});

test('a link with settings the app does not have is read as no setting at all', () => {
  const q = new URLSearchParams('scope=year&weird=chaos&goal=win&stack=cobol&art=mosaic&view=underwater&prompt=poem&dare=x');
  assert.deepEqual(parseSettings(q), {});
  assert.deepEqual(parseSettings(new URLSearchParams('scope=week&goal=ship')), { scope: 'week', goal: 'ship' });
  assert.deepEqual(parseSettings(new URLSearchParams('scope=<script>')), {});
});

test('the share text is the title, the five cards, the rarity with the full code, and the link, one per line', () => {
  const idea = ideas(1)[0];
  const code = engine.encode(idea);
  const rarity = engine.analyze(idea).rarity;
  const lines = shareText(engine, idea, rarity).split('\n');
  assert.match(lines[0], /^DEVCEPTION .+/);
  assert.equal(lines.length, 1 + 5 + 2);
  assert.equal(lines[lines.length - 2], `${rarity} · DC-${code}`);
  assert.equal(lines[lines.length - 1], `${ORIGIN}/i/${code}`);
  for (const [i, slot] of SLOTS.entries()) assert.equal(lines[1 + i], `${idea[slot]!.emoji} ${idea[slot]!.name}`);
  const daily = shareText(engine, idea, rarity, { daily: 7 }).split('\n');
  assert.equal(daily[0], 'DEVCEPTION Daily #7');
  assert.equal(daily[daily.length - 1], `${ORIGIN}/daily/7`);
  const withSettings = shareText(engine, idea, rarity, { settings: { scope: 'hour' } }).split('\n');
  assert.equal(withSettings[withSettings.length - 1], `${ORIGIN}/i/${code}?scope=hour`);
});

test('the Reddit title and links carry the code, and the code is encoded once', () => {
  const idea = ideas(1)[0];
  const code = engine.encode(idea);
  const title = redditTitle(idea, code);
  assert.ok(title.startsWith(`[DC-${code}] `));
  assert.ok(title.endsWith(`: ${idea.verb.name} + ${idea.twist.name}`));
  const url = new URL(redditSubmitUrl(idea, code, { scope: 'hour' }));
  assert.equal(url.origin + url.pathname, 'https://www.reddit.com/submit');
  assert.equal(url.searchParams.get('url'), `${ORIGIN}/i/${code}?scope=hour`);
  assert.equal(url.searchParams.get('title'), title);
  const search = new URL(redditSearchUrl(code));
  assert.equal(search.origin + search.pathname, 'https://www.reddit.com/search/');
  assert.equal(search.searchParams.get('q'), `DC-${code}`);
  assert.equal(absolute('/x'), `${ORIGIN}/x`);
});

test('a jam is as long as the idea on screen: the Daily one hour, the Weekly a weekend, anything else the Scope chip', () => {
  for (const chip of ['hour', 'weekend', 'week'] as const) {
    assert.equal(scopeOfOrigin('daily', chip), 'hour', `daily with chip ${chip}`);
    assert.equal(scopeOfOrigin('weekly', chip), 'weekend', `weekly with chip ${chip}`);
    for (const kind of ['roll', 'shared', 'earlier', 'pick']) assert.equal(scopeOfOrigin(kind, chip), chip, `${kind} with chip ${chip}`);
  }
  assert.equal(scopeMinutes('hour'), 60);
  assert.equal(scopeMinutes('weekend'), 2880);
  assert.equal(scopeMinutes('week'), 10080);
});
