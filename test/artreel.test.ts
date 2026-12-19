// The look reels: Art style, Vibe and Mechanic. They turn with every Roll, and a card you pick or hold stays. The pure part is src/core/looks.ts;
// the part that remembers is the Store. Neither touches the page, so these run without a browser.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { engine } from './helpers.ts';
import { STORE_KEY, Store } from '../src/core/state.ts';
import type { StorageLike } from '../src/core/state.ts';
import { rngFromString } from '../src/core/rng.ts';
import { ART_STYLES } from '../src/core/art.ts';
import { buildStrip, restingTriple } from '../src/core/strip.ts';
import { DEFAULT_SETTINGS, SLOTS } from '../src/core/types.ts';
import { LOOK_LABEL, LOOK_SLOTS, looksOf, lookCard, lookPool, noLookHeld, pinsFromSettings, rollLooks } from '../src/core/looks.ts';

const memory = (): StorageLike & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
};
const store = (seed = 'looks', opts: { storage?: StorageLike; lookSeed?: string } = {}): Store =>
  new Store(engine, { storage: opts.storage ?? null, rng: rngFromString(seed), lookRng: rngFromString(opts.lookSeed ?? seed + '-look') });
const ideaIds = (s: Store): string => SLOTS.map((k) => s.idea?.[k]?.id ?? 'none').join('|');

test('every art style is a card on the Art reel, with a symbol that no other style has', () => {
  assert.deepEqual(LOOK_SLOTS, ['art', 'vibe', 'mechanic'], 'the machine has three look reels');
  const pool = lookPool('art');
  assert.equal(pool.length, ART_STYLES.length, 'one card for each choice in Tune');
  assert.deepEqual(pool.map((c) => c.id), ART_STYLES.map((x) => x.id), "the order of Tune's list");
  assert.deepEqual(pool.map((c) => c.name), ART_STYLES.map((x) => x.label), 'the name is the label Tune and the prompt use');
  assert.equal(new Set(pool.map((c) => c.emoji)).size, pool.length, 'no two cards share a symbol');
  for (const c of pool) {
    assert.ok(c.emoji.length > 0 && c.emoji.trim() === c.emoji, `${c.id} has a symbol`);
    assert.equal(c.slot, 'art');
    assert.equal(lookCard('art', c.id), c, 'the same object every time, so a reel can tell it is showing the same card');
  }
  assert.ok(pool.length >= 70);
});

test("an id this version does not know shows the reel's first card, and the card follows the settings", () => {
  assert.equal(lookCard('art', 'mosaic').id, 'shapes');
  const any = { vibe: 'any', mechanic: 'any' };
  assert.equal(looksOf({ art: 'pixel', ...any }).art.id, 'pixel');
  assert.deepEqual(LOOK_LABEL, { art: 'Art', vibe: 'Vibe', mechanic: 'Genre' });
  assert.equal(lookCard('vibe', 'any').id, 'any', 'the genre reels can rest on Any');
  assert.equal(lookCard('vibe', 'nope').id, 'any', 'an unknown genre id is Any, so the prompt leaves it out');
  assert.ok(!lookPool('vibe').some((c) => c.id === 'any') && !lookPool('mechanic').some((c) => c.id === 'any'), 'a roll never deals Any');
});

test('an art roll gives a free reel a different card than it shows, leaves a held reel out, and reaches every card in time', () => {
  const rng = rngFromString('look-roll');
  const seen = new Set<string>();
  let cur = { ...DEFAULT_SETTINGS };
  for (let i = 0; i < 4000; i++) {
    const next = rollLooks(cur, noLookHeld(), rng);
    assert.notEqual(next.art, cur.art, 'a roll never lands on the card it shows');
    seen.add(next.art!);
    cur = { ...cur, ...next };
  }
  assert.equal(seen.size, lookPool('art').length, 'every card comes up');
  assert.deepEqual(rollLooks(cur, { art: true, vibe: true, mechanic: true }, rng), {}, 'held: nothing moves');
  assert.deepEqual(Object.keys(rollLooks(cur, { art: true, vibe: false, mechanic: true }, rng)), ['vibe'], 'only the free reel moves');
  const a = rollLooks(DEFAULT_SETTINGS, noLookHeld(), rngFromString('same'));
  const b = rollLooks(DEFAULT_SETTINGS, noLookHeld(), rngFromString('same'));
  assert.deepEqual(a, b, 'the same seed rolls the same style');
});

test('a Roll turns the Art reel when it is not held, and the ideas are dealt the same with or without it', () => {
  const a = store('same-ideas', { lookSeed: 'one' });
  const b = store('same-ideas', { lookSeed: 'two' });
  const seenA: string[] = [];
  const seenB: string[] = [];
  for (let i = 0; i < 6; i++) {
    const before = a.settings.art;
    assert.ok(a.rollAll() && b.rollAll());
    assert.notEqual(a.settings.art, before, 'a roll changes the style');
    assert.deepEqual(a.lookChanged, ['art', 'vibe', 'mechanic'], 'and says which reels moved');
    seenA.push(ideaIds(a));
    seenB.push(ideaIds(b));
  }
  assert.deepEqual(seenA, seenB, 'the style stream is its own: the ideas do not depend on it');
});

test('a held Art reel keeps its card through every Roll, and letting it go lets the next Roll move it', () => {
  const s = store('hold-look');
  assert.ok(s.rollAll());
  const art = s.settings.art;
  s.toggleLookHold('art');
  assert.equal(s.lookHeld.art, true);
  for (let i = 0; i < 20; i++) {
    const before = s.settings;
    assert.ok(s.rollAll());
    assert.equal(s.settings.art, art);
    assert.deepEqual(s.lookChanged, LOOK_SLOTS.filter((slot) => before[slot] !== s.settings[slot]));
  }
  s.toggleLookHold('art');
  assert.ok(s.rollAll());
  assert.notEqual(s.settings.art, art);
  assert.equal(s.lookUnlockedCount, 3);
});

test('a ticket restores its art style, and a remix and a hold keep it', () => {
  const s = store('quiet-looks');
  assert.ok(s.rollAll());
  const art = s.settings.art;
  assert.ok(s.rollAll());
  s.viewRoll(0);
  assert.ok(s.lookChanged.includes('art'));
  s.toggleHold('verb');
  s.release('verb');
  const tw = s.remixes()[0];
  if (tw) { s.remix(tw); assert.deepEqual(s.lookChanged, []); }
  assert.equal(s.settings.art, art);
});

test('with every idea reel held, Roll keeps both looks for the same idea in the tray', () => {
  const s = store('looks-only');
  assert.ok(s.rollAll());
  for (const k of SLOTS) if (k !== 'spice' || s.settings.spice) s.toggleHold(k);
  assert.equal(s.unlockedCount, 0);
  const ticket = s.rolls[0];
  const idea = ideaIds(s);
  const before = s.settings;
  assert.equal(s.rollAll(), true);
  assert.deepEqual(s.rolls.map(({ code }) => code), [ticket.code, ticket.code]);
  assert.equal(ideaIds(s), idea, 'the idea did not change');
  assert.notEqual(s.settings.art, before.art, 'the style did');
  assert.deepEqual(s.changed, []);
  assert.deepEqual(s.lookChanged, LOOK_SLOTS.filter((slot) => before[slot] !== s.settings[slot]));
  for (const k of LOOK_SLOTS) s.toggleLookHold(k);
  assert.equal(s.rollAll(), false, 'every reel held: there is nothing to roll');
});

test('a style picked in Tune is held and kept across visits; one that was only rolled is not', () => {
  const storage = memory();
  const a = store('keep', { storage });
  assert.ok(a.rollAll());
  a.chooseLook('art', 'gameboy');
  assert.equal(a.lookHeld.art, true);
  assert.equal(a.settings.art, 'gameboy');
  assert.ok(a.rollAll());
  const saved = JSON.parse(storage.data.get(STORE_KEY)!) as { settings: Record<string, string>; pins: Record<string, boolean> };
  assert.deepEqual(saved.pins, { art: true, vibe: false, mechanic: false });
  assert.equal(saved.settings.art, 'gameboy');
  const b = store('keep-2', { storage });
  assert.deepEqual(b.lookHeld, { art: true, vibe: false, mechanic: false });
  assert.equal(b.settings.art, 'gameboy');
  assert.ok(b.rollAll());
  assert.equal(b.settings.art, 'gameboy', 'still held after a reload');

  b.toggleLookHold('art');
  assert.ok(b.rollAll());
  const c = store('keep-3', { storage });
  assert.deepEqual(c.lookHeld, { art: false, vibe: false, mechanic: false });
  assert.equal(c.settings.art, b.settings.art, 'the rolled style is the one on screen when the page closed');
});

test('a device that chose an art style before it was a reel keeps it: a style that is not the default is held', () => {
  const storage = memory();
  storage.data.set(STORE_KEY, JSON.stringify({ v: 2, settings: { ...DEFAULT_SETTINGS, stack: 'unity', art: 'pixel' }, day: '2026-12-03', rolls: [], view: -1, pick: null, picks: [], banned: [], recent: {}, seen: {}, muted: false }));
  const s = store('legacy', { storage });
  assert.deepEqual(s.lookHeld, { art: true, vibe: false, mechanic: false });
  for (let i = 0; i < 5; i++) assert.ok(s.rollAll());
  assert.equal(s.settings.art, 'pixel');
  assert.equal(s.settings.stack, 'unity', 'the tool and the view are plain settings: a roll never touches them');
  assert.deepEqual(pinsFromSettings(DEFAULT_SETTINGS, DEFAULT_SETTINGS), noLookHeld());
});

test('a Roll never changes the tool or the view', () => {
  const s = store('plain-settings');
  s.set('stack', 'godot');
  s.set('view', 'iso');
  for (let i = 0; i < 25; i++) assert.ok(s.rollAll());
  assert.equal(s.settings.stack, 'godot');
  assert.equal(s.settings.view, 'iso');
});

test('saved holds of the wrong shape never stop the machine', () => {
  for (const pins of [null, 'yes', 7, [], [true, true, true], { art: 'true', view: 1, stack: {} }, { art: true, junk: true }, { view: true, stack: true }]) {
    const storage = memory();
    storage.data.set(STORE_KEY, JSON.stringify({ v: 2, settings: DEFAULT_SETTINGS, pins }));
    const s = store('pins-junk', { storage });
    assert.equal(typeof s.lookHeld.art, 'boolean', JSON.stringify(pins));
    assert.deepEqual(Object.keys(s.lookHeld), ['art', 'vibe', 'mechanic'], 'only the look reels can be held');
    assert.ok(s.rollAll(), `a roll with saved holds of ${JSON.stringify(pins)}`);
  }
});

test('a device with no art style yet opens on a rolled one, and a device with a style opens on it', () => {
  const fresh = store('fresh');
  assert.equal(fresh.settings.art, 'shapes');
  fresh.openingLooks();
  assert.notEqual(fresh.settings.art, 'shapes');
  assert.equal(fresh.rolls.length, 0, 'opening is not a roll: there is no ticket');

  const had = store('had');
  had.chooseLook('art', 'gameboy');
  had.openingLooks();
  assert.equal(had.settings.art, 'gameboy', 'a device that has a style keeps it');
});

test("a Roll on a link's page deals the visitor's own style: the link's one lasts until then", () => {
  const storage = memory();
  const s = store('link-look', { storage });
  s.applyLink({ art: 'pixel', view: 'top', stack: 'unity' });
  assert.equal(s.settings.art, 'pixel');
  assert.ok(s.rollAll());
  assert.notEqual(s.settings.art, 'pixel');
  assert.equal(s.settings.stack, 'unity', "the link's tool lasts for the visit");
  const saved = JSON.parse(storage.data.get(STORE_KEY)!) as { settings: Record<string, string> };
  assert.equal(saved.settings.art, s.settings.art, 'the style saved is the rolled one');
  assert.equal(saved.settings.stack, DEFAULT_SETTINGS.stack, "the visitor's own tool is not overwritten");
});

test('for every art style, a spin lands on that card with other cards above and below, from any start', () => {
  const rng = rngFromString('look-strips');
  const pool = lookPool('art');
  for (const final of pool) {
    const start = restingTriple(buildStrip(pool, null, pool[Math.floor(rng() * pool.length)], 0, rng));
    const run = buildStrip(pool, start, final, 9 + Math.floor(rng() * 7), rng);
    const rest = restingTriple(run);
    assert.equal(rest.cur, final, `${final.id} lands on the payline`);
    assert.notEqual(rest.prev, final);
    assert.notEqual(rest.next, final);
    assert.deepEqual([run.cells[0], run.cells[1], run.cells[2]], [start.prev, start.cur, start.next], 'a spin starts from what the reel showed');
  }
});

// ---- the page: six reels, two rows of three ----------------------------------------------------------------------

const html = readFileSync('index.html', 'utf8');
const css = readFileSync('src/styles/cabinet.css', 'utf8');

test('the page has six reels in reading order: the five idea reels, then Art', () => {
  const m = /<ol[^>]*id="reels"[^>]*>([\s\S]*?)<\/ol>/.exec(html);
  assert.ok(m, '#reels is in the page');
  assert.deepEqual([...m[1].matchAll(/data-slot="([a-z]+)"/g)].map((x) => x[1]), [...SLOTS, 'art']);
  assert.ok(!html.includes('id="lcd"') && !html.includes('look-reels'), 'no readout panel and no second bank: the reels carry the names');
  assert.ok(html.indexOf('id="reels"') < html.indexOf('id="btn-roll"'), 'Roll sits under the reels');
});

test('the reels are two rows of three, and every window shows the card on the payline with a slice of its neighbours', () => {
  assert.match(css, /\.reels \{[^}]*grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/s, 'three columns, so six reels make two rows');
  assert.match(css, /\.cabinet \{[^}]*--rows: 1\.4;/s);
  for (const m of css.matchAll(/--rows:\s*([\d.]+)/g)) {
    if (m[1] === '1.4') continue;
    const header = css.slice(css.lastIndexOf('@media', m.index), m.index);
    // Two places trim the glimpse, each for a reason: a phone held sideways has no height to spare, and a short laptop window
    // (600-699 px) would otherwise push the Roll key under the fold. Every other window keeps the full 1.4.
    const sideways = header.includes('orientation: landscape');
    const shortLaptop = header.includes('min-width: 62.5em') && header.includes('max-height: 699px');
    assert.ok(sideways || shortLaptop, `--rows: ${m[1]} is set outside the sideways-phone and short-laptop queries`);
  }
});

test('the card size follows the height of the screen, so Roll stays in reach on a phone', () => {
  assert.match(css, /--cell: clamp\(var\(--cell-min\), calc\(\(\(100dvh - var\(--reserve\) - var\(--chrome\)\) \/ 2 - \d+px\) \/ var\(--rows\)\), \d+px\)/);
  assert.match(css, /--cell-min: 84px;/, 'a card is never smaller than a symbol and three lines of name');
  assert.match(css, /@media \(max-height: 839px\) \{ \.cabinet \{ --cell-min: 68px; \} \}/, 'a phone with its browser bars up gets the smallest card that still reads');
  assert.match(css, /@media \(max-width: 62.4375em\) and \(min-height: 840px\) \{ \.cabinet \{ --reserve: 84px; \} \}/, 'a phone that pins the dock leaves room for it');
  const app = readFileSync('src/styles/app.css', 'utf8');
  assert.match(app, /@media \(max-width: 62.4375em\) and \(min-height: 840px\) \{\s*\.pitch-col \{ display: contents; \}/, 'and the dock is pinned at the same height, not lower: below it a pinned dock would hide the Roll key');
});

test('the width breakpoints are in rem, so raising the text size gives the layout the same amount of text needs', () => {
  // A px width breakpoint asks the window how wide it is in pixels, which does not change when a visitor raises their text size: they then get
  // the monitor's two-column layout in a window whose words no longer fit it. Every width query is measured in em instead, so 1024 px of
  // window at 200% text takes the one-column layout it needs. 1000 px = 62.5em and 999 px = 62.4375em at the browser's 16 px default.
  // Heights stay in px: a card's height budget is a count of pixels, and raising the text size must not turn a tall phone into a short one.
  const app = readFileSync('src/styles/app.css', 'utf8');
  for (const sheet of [css, app]) {
    for (const m of sheet.matchAll(/@media([^{]+)\{/g)) {
      // The sideways-phone query is a shape query like the height ones: it asks what the device is, not how much room its words need.
      if (m[1].includes('orientation: landscape')) continue;
      assert.ok(!/width:\s*\d+px/.test(m[1]), `a layout breakpoint is still in px: @media${m[1]}{`);
    }
  }
  assert.match(app, /@media \(min-width: 62\.5em\) \{/, 'the two-column layout starts at 1000 px of window at the default text size');
});
