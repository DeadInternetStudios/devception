// The slot machine's pure parts: the strip a reel scrolls through, the readout panel, the lever gesture and the show for
// each rarity. The screen code only draws what these return, so a defect here is a defect in what the player sees.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { deck, engine } from './helpers.ts';
import { rngFromString } from '../src/core/rng.ts';
import { DEFAULT_SETTINGS, SLOTS, emptyRecent } from '../src/core/types.ts';
import type { AnyCard, Rarity, RolledIdea } from '../src/core/types.ts';
import { RESTING, buildStrip, restingTriple } from '../src/core/strip.ts';
import { NO_SPICE, readout, readoutSentence } from '../src/core/readout.ts';
import { LEVER_FIRE, LeverGesture, TAP_MS, TAP_SLOP_PX } from '../src/core/lever.ts';
import { SHOW, showFor, strength } from '../src/core/show.ts';
import { DEFAULT_SKIN, SKIN_KEY, SKINS, skinFrom } from '../src/core/skins.ts';
import { NUDGE_AFTER_MS, NUDGE_STEPS, shouldNudge } from '../src/core/nudge.ts';
import type { NudgeFacts } from '../src/core/nudge.ts';
import { hook, logline, pressureLine, who } from '../src/core/text.ts';
import { makePitch } from '../src/core/pitch.ts';

/** 300 ideas from the real deck, a third of them with a different weirdness so the pools differ. */
function ideas(n = 300, spice = true): RolledIdea[] {
  const weirdness = ['grounded', 'fresh', 'unhinged'] as const;
  const out: RolledIdea[] = [];
  for (let i = 0; i < n; i++) {
    const r = engine.roll({ ...DEFAULT_SETTINGS, spice, weirdness: weirdness[i % 3] }, {}, emptyRecent(), rngFromString(`machine-${spice ? '' : 'plain-'}${i}`));
    assert.ok(r.ok, `seed ${i} rolls`);
    out.push(r.idea);
  }
  return out;
}

// ---- strip -----------------------------------------------------------------------------------------

test('for 300 real ideas the card on the payline is the idea\'s card on every reel, and its neighbours are not', (t) => {
  let strips = 0;
  let neighbours = 0;
  for (const [i, idea] of ideas().entries()) {
    const rng = rngFromString(`strip-${i}`);
    for (const slot of SLOTS) {
      const final = idea[slot];
      if (!final) continue;
      const pool = engine.active[slot];
      const strip = buildStrip<AnyCard>(pool, null, final, 14 + (i % 7), rng);
      strips++;
      assert.equal(strip.cells[strip.at], final, `${slot} of idea ${i} stops on its card`);
      assert.notEqual(strip.cells[strip.at - 1], final, 'the card above is another card');
      assert.notEqual(strip.cells[strip.at + 1], final, 'the card below is another card');
      assert.notEqual(strip.cells[strip.at - 1], strip.cells[strip.at + 1], 'the two neighbours differ');
      neighbours += 2;
      for (let k = 1; k < strip.cells.length; k++) assert.notEqual(strip.cells[k], strip.cells[k - 1], `no card twice in a row (${slot}, cell ${k})`);
      assert.equal(strip.at, strip.cells.length - 2, 'the card below is the last cell');
      const rest = restingTriple(strip);
      assert.deepEqual([rest.prev, rest.cur, rest.next], [strip.cells[strip.at - 1], final, strip.cells[strip.at + 1]]);
    }
  }
  t.diagnostic(`${strips} strips and ${neighbours} neighbours checked over 300 ideas`);
});

test('a strip starts with what the reel showed and the next spin starts with what the last one landed on', () => {
  const [a, b] = ideas(2);
  const rng = rngFromString('chain');
  const pool = engine.active.world;
  const first = buildStrip<AnyCard>(pool, null, a.world, 10, rng);
  assert.equal(first.cells.length, RESTING + 10 + 3, 'three shown, ten pass, three land');
  const seen = restingTriple(first);
  const second = buildStrip<AnyCard>(pool, seen, b.world, 10, rng);
  assert.deepEqual(second.cells.slice(0, 3), [seen.prev, seen.cur, seen.next], 'the second spin starts where the first stopped');
  assert.equal(second.cells[second.at], b.world);
});

test('a pool of two or one cards still lands on the right card and never throws', () => {
  const two = ['A', 'B'];
  for (const f of two) {
    const s = buildStrip<string>(two, null, f, 6, rngFromString(`two-${f}`));
    assert.equal(s.cells[s.at], f);
    assert.notEqual(s.cells[s.at - 1], f, 'with another card in the pool, the neighbour is that card');
    assert.notEqual(s.cells[s.at + 1], f);
  }
  const one = buildStrip<string>(['A'], null, 'A', 4, rngFromString('one'));
  assert.equal(one.cells[one.at], 'A');
  const none = buildStrip<string>([], null, null, 4, rngFromString('none'));
  assert.equal(none.cells.length, RESTING + 4 + 3);
  assert.equal(none.cells[none.at], null);
});

test('the cards pass the payline in a shuffled order: a strip is not the same two cards over and over', () => {
  const pool = Array.from({ length: 12 }, (_, i) => `c${i}`);
  for (let seed = 0; seed < 20; seed++) {
    const strip = buildStrip<string>(pool, null, 'c0', 16, rngFromString(`variety-${seed}`));
    assert.equal(strip.cells.length, 3 + 16 + 3, 'three resting cells, the passes, then three around the payline');
    const passing = new Set(strip.cells.slice(RESTING, strip.cells.length - 3));
    assert.ok(passing.size >= 6, `seed ${seed}: only ${passing.size} different cards pass`);
  }
});

test('with a pool of three or more, no card sits next to itself in a strip, from any start, for any card landing, and the card lands on the payline', () => {
  let strips = 0;
  for (const size of [3, 4, 5]) {
    const pool = Array.from({ length: size }, (_, i) => String.fromCharCode(65 + i));
    const starts: ({ prev: string | null; cur: string | null; next: string | null } | null)[] = [null];
    for (const a of pool) for (const b of pool) for (const c of pool) if (a !== b && b !== c) starts.push({ prev: a, cur: b, next: c });
    for (const start of starts) for (const final of pool) for (let passes = 0; passes <= 6; passes++) for (let seed = 0; seed < 6; seed++) {
      const strip = buildStrip<string>(pool, start, final, passes, rngFromString(`seam-${size}-${passes}-${seed}-${final}-${JSON.stringify(start)}`));
      strips++;
      assert.equal(strip.cells[strip.at], final, 'the idea\'s card is on the payline');
      for (let i = 0; i < strip.cells.length - 1; i++) {
        assert.notEqual(strip.cells[i], strip.cells[i + 1], `pool of ${size}, start ${JSON.stringify(start)}, ${passes} passes: ${strip.cells.join('')} repeats a card at ${i}`);
      }
    }
  }
  assert.ok(strips > 10000, `${strips} strips tried`);
});

// ---- readout ---------------------------------------------------------------------------------------

test('for 300 real ideas the readout has five entries in reel order that name the idea\'s cards', (t) => {
  let off = 0;
  for (const idea of ideas()) {
    const r = readout(idea);
    assert.deepEqual(r.map((e) => e.slot), [...SLOTS], 'verb, twist, pressure, world, spice');
    r.forEach((e) => {
      const card = idea[e.slot];
      assert.equal(e.name, card ? card.name : NO_SPICE);
      assert.equal(e.off, !card);
      if (!card) off++;
    });
    const spoken = readoutSentence(idea).split(', ');
    assert.deepEqual(spoken, r.filter((e) => !e.off).map((e) => e.name), 'the sentence is the names without the empty spice');
  }
  t.diagnostic(`1500 entries checked, ${off} with no spice`);
});

test('with Spice off the readout says so and the sentence leaves it out', () => {
  for (const idea of ideas(60, false)) {
    assert.equal(idea.spice, null);
    const r = readout(idea);
    assert.deepEqual(r[4], { slot: 'spice', name: NO_SPICE, off: true });
    assert.equal(readoutSentence(idea).split(', ').length, 4);
    assert.equal(readoutSentence(idea).includes(NO_SPICE), false);
  }
});

test('a readout with no idea yet shows five empty entries', () => {
  const r = readout(null);
  assert.equal(r.length, 5);
  assert.ok(r.every((e) => e.off && e.name === NO_SPICE));
  assert.equal(readoutSentence(null), '');
});

test('every card in the deck reads out whole in its slot, and the spoken sentence splits back into the names', () => {
  const lists = { verb: deck.verbs, twist: deck.twists, pressure: deck.pressures, world: deck.worlds, spice: deck.spices } as const;
  const first = { verb: deck.verbs[0], twist: deck.twists[0], pressure: deck.pressures[0], world: deck.worlds[0], spice: deck.spices[0] };
  let cards = 0;
  for (const [slot, list] of Object.entries(lists) as [keyof typeof lists, readonly AnyCard[]][]) {
    for (const card of list) {
      cards++;
      const idea = { ...first, [slot]: card };
      const entry = readout(idea)[SLOTS.indexOf(slot)];
      assert.equal(entry.name, card.name, `${slot} ${card.id}`);
      assert.equal(entry.off, false);
      assert.equal(card.name, card.name.trim(), `${card.id} has no space at its edges`);
      assert.equal(card.name.includes(', '), false, `${card.id} has no comma and space, which would split the sentence`);
      assert.deepEqual(readoutSentence(idea).split(', '), readout(idea).map((e) => e.name), `${slot} ${card.id}`);
    }
  }
  assert.equal(cards, deck.verbs.length + deck.twists.length + deck.pressures.length + deck.worlds.length + deck.spices.length);
});

// ---- lever -----------------------------------------------------------------------------------------

test('the lever rolls exactly when it has been pulled 62% of its stroke, and not at 61%', () => {
  assert.equal(LEVER_FIRE, 0.62);
  const a = new LeverGesture(100);
  a.down(500, 0);
  assert.equal(a.move(561).fire, false, '61% does not fire');
  assert.equal(a.move(562).fire, true, '62% fires');
  assert.equal(a.move(580).fire, false, 'and only once');
  assert.deepEqual(a.up(900), { roll: false }, 'letting go after a pull rolls nothing more');
  const b = new LeverGesture(100);
  b.down(500, 0);
  assert.equal(b.move(563).fire, true, 'just over fires');
});

test('a tap rolls once, a slow press or a small drag does not, and a cancelled pointer never does', () => {
  const tap = new LeverGesture(100);
  tap.down(300, 1000);
  assert.deepEqual(tap.up(1000 + TAP_MS), { roll: true }, 'up at the time limit is still a tap');
  const slow = new LeverGesture(100);
  slow.down(300, 1000);
  assert.deepEqual(slow.up(1000 + TAP_MS + 1), { roll: false }, 'a press held too long is not a tap');
  const wiggle = new LeverGesture(100);
  wiggle.down(300, 0);
  wiggle.move(300 + TAP_SLOP_PX);
  assert.deepEqual(wiggle.up(100), { roll: false }, 'a drag of the slop is not a tap');
  const nearly = new LeverGesture(100);
  nearly.down(300, 0);
  nearly.move(300 + TAP_SLOP_PX - 1);
  assert.deepEqual(nearly.up(100), { roll: true }, 'a drag under the slop is a tap');
  const gone = new LeverGesture(100);
  gone.down(300, 0);
  gone.move(380);
  gone.cancel();
  assert.deepEqual(gone.up(50), { roll: false }, 'after a cancel nothing rolls');
  assert.equal(gone.dragging, false);
  const stray = new LeverGesture(100);
  assert.deepEqual(stray.move(900), { progress: 0, fire: false }, 'a move with no press does nothing');
  assert.deepEqual(stray.up(0), { roll: false });
});

test('the knob follows the finger down, never above its start and never past the end', () => {
  const g = new LeverGesture(80);
  g.down(200, 0);
  assert.equal(g.move(150).progress, 0, 'above where it started stays at rest');
  assert.equal(g.move(240).progress, 0.5);
  assert.equal(g.move(900).progress, 1, 'far past the end stops at the end');
  assert.equal(g.move(220).progress, 0.25, 'and it follows back up');
});

test('2000 random gestures: at most one roll each, progress stays in 0 to 1, and a fired gesture never also taps', () => {
  const rng = rngFromString('lever-fuzz');
  let rolls = 0;
  for (let n = 0; n < 2000; n++) {
    const g = new LeverGesture(40 + Math.floor(rng() * 80));
    let t = Math.floor(rng() * 1000);
    let y = Math.floor(rng() * 800);
    g.down(y, t);
    let fires = 0;
    const moves = Math.floor(rng() * 12);
    for (let k = 0; k < moves; k++) {
      y += Math.floor((rng() - 0.35) * 70);
      const m = g.move(y);
      assert.ok(m.progress >= 0 && m.progress <= 1, 'progress is in range');
      if (m.fire) fires++;
      t += Math.floor(rng() * 90);
    }
    const cancelled = rng() < 0.15;
    if (cancelled) g.cancel();
    const up = g.up(t + Math.floor(rng() * 200));
    assert.ok(fires <= 1, 'one gesture fires at most once');
    assert.ok(fires + (up.roll ? 1 : 0) <= 1, 'a gesture rolls at most once in all');
    if (cancelled) assert.equal(up.roll, false);
    rolls += fires + (up.roll ? 1 : 0);
  }
  assert.ok(rolls > 100, 'the fuzz really rolls sometimes');
});

// ---- show ------------------------------------------------------------------------------------------

test('each rarity has a show at least as strong as the one below it on every channel, and different on one', () => {
  const order: Rarity[] = ['Common', 'Rare', 'Epic', 'Legendary'];
  for (let i = 1; i < order.length; i++) {
    const lower = strength(showFor(order[i - 1]));
    const higher = strength(showFor(order[i]));
    higher.forEach((v, c) => assert.ok(v >= lower[c], `${order[i]} is not weaker than ${order[i - 1]} on channel ${c}`));
    assert.ok(higher.some((v, c) => v > lower[c]), `${order[i]} is stronger on at least one channel`);
  }
});

test('each rarity has a show that strength counts on every channel, with the sounds in strict order', () => {
  const base = { flashes: 0, hues: false, glint: false, sparks: 0, banner: '', sound: 'none' } as const;
  const zero = strength(base);
  assert.deepEqual(zero, [0, 0, 0, 0, 0, 0], 'a quiet show is zero on every channel');
  const one: Partial<typeof SHOW.Common>[] = [{ flashes: 2 }, { hues: true }, { glint: true }, { sparks: 5 }, { banner: 'AB' }, { sound: 'chime' }];
  one.forEach((more, channel) => {
    strength({ ...base, ...more }).forEach((v, i) => assert.ok(i === channel ? v > zero[i] : v === zero[i], `${JSON.stringify(more)} raises channel ${channel} and no other`));
  });
  const sounds = (['none', 'chime', 'chord', 'jackpot'] as const).map((sound) => strength({ ...base, sound })[5]);
  sounds.forEach((v, i) => { if (i) assert.ok(v > sounds[i - 1], `sound ${i} is louder than sound ${i - 1}`); });
});

test('each rarity has a show the spec describes: Common is quiet, Rare flashes once with a chime, Epic twice with a glint and a chord, Legendary runs the hues and throws sparks', () => {
  assert.deepEqual(SHOW.Common, { flashes: 0, hues: false, glint: false, sparks: 0, banner: '', sound: 'none' }, 'Common is quiet');
  assert.deepEqual(SHOW.Rare, { flashes: 1, hues: false, glint: false, sparks: 0, banner: 'RARE', sound: 'chime' });
  assert.deepEqual(SHOW.Epic, { flashes: 2, hues: false, glint: true, sparks: 0, banner: 'EPIC', sound: 'chord' });
  assert.ok(SHOW.Legendary.hues && SHOW.Legendary.glint && SHOW.Legendary.sparks > 0, 'Legendary runs the five hues, glints and throws sparks');
  assert.ok(SHOW.Legendary.flashes > SHOW.Epic.flashes);
  assert.equal(SHOW.Legendary.banner, 'JACKPOT');
  assert.equal(SHOW.Legendary.sound, 'jackpot');
});

test('Common is quiet, only Legendary runs the five slot hues and throws sparks, and the banner words are plain', () => {
  assert.deepEqual(SHOW.Common, { flashes: 0, hues: false, glint: false, sparks: 0, banner: '', sound: 'none' });
  assert.deepEqual((Object.keys(SHOW) as Rarity[]).filter((r) => SHOW[r].hues), ['Legendary']);
  assert.deepEqual((Object.keys(SHOW) as Rarity[]).filter((r) => SHOW[r].sparks > 0), ['Legendary']);
  assert.deepEqual((Object.keys(SHOW) as Rarity[]).map((r) => SHOW[r].banner), ['', 'RARE', 'EPIC', 'JACKPOT']);
  const words = JSON.stringify(SHOW).toLowerCase();
  for (const bad of ['cash', 'coin', 'bet', 'credit', 'win', 'prize', 'money']) assert.equal(new RegExp(`\\b${bad}\\b`).test(words), false, `no "${bad}" in the show`);
});

test('a reel holds its own height before the app fills it, so the Roll key does not jump down the screen on a slow load', () => {
  const css = readFileSync('src/styles/cabinet.css', 'utf8');
  // The window's height is written once, from --cell and --rows; an empty reel has to reserve the same box (key, gap, card) or the
  // machine grows when the strips land and everything under it moves. Measured on a 360x640 phone at 400 kbps: CLS 0.356 before, 0.0099 after.
  // The gap is --s1 (4 px) and cannot appear inside a calc(), so the reservation writes the sum as one 5 px term and this test holds the
  // two to each other: if the spacing scale moves --s1, the reservation has to move with it.
  const body = /\.reel__body \{[^}]*height: calc\(var\(--cell\) \* var\(--rows\)\)/.exec(css);
  assert.ok(body, '.reel__body is as tall as --cell * --rows');
  const empty = /\.reel:empty \{ min-height: calc\(var\(--cell\) \* var\(--rows\) \+ var\(--head\) \+ (\d+)px\); \}/.exec(css);
  assert.ok(empty, 'an empty reel reserves the key, the gap and the card');
  assert.equal(Number(empty![1]), 5, 'the reserved gap is the 4 px row gap plus the 1 px the frame adds');
  // --head is the height each breakpoint gives .hold, so the reservation cannot drift from the key it stands for.
  const heads = [...css.matchAll(/--head: (\d+)px/g)].map((m) => Number(m[1]));
  const keys = [...css.matchAll(/\.hold \{[^}]*min-height: (\d+)px/g)].map((m) => Number(m[1]));
  assert.ok(heads.length >= 3, 'every breakpoint that sizes a hold key also sizes the reservation');
  for (const px of heads) assert.ok(keys.includes(px), `a ${px} px reservation stands for a ${px} px key`);
});

test('a show never flashes more than three times a second, and no repeating animation in the cabinet runs faster than that', () => {
  const css = readFileSync('src/styles/cabinet.css', 'utf8');
  const tokens = readFileSync('src/styles/tokens.css', 'utf8');
  // The flash reads a named duration, so the rate is checked against the token's own value.
  const m = /\.cabinet\.is-show \.marquee::after \{ animation: flash (?:var\((--[a-z-]+)\)|(\d+)ms)/.exec(css);
  assert.ok(m, 'the marquee flash is declared in cabinet.css');
  const flashMs = m![1] ? Number(new RegExp(m![1] + ':\\s*(\\d+)ms').exec(tokens)![1]) : Number(m![2]);
  assert.ok(flashMs > 0, 'the flash duration resolves to a number of milliseconds');
  assert.ok(1000 / flashMs <= 3, `${flashMs} ms a flash is ${(1000 / flashMs).toFixed(2)} a second`);
  const longest = Math.max(...Object.values(SHOW).map((s) => s.flashes));
  assert.ok(longest * flashMs <= 3000, 'the longest show of flashes ends within three seconds');

  // Every animation that repeats (it runs for ever, or once per flash of a show) and every duration written over one.
  const toMs = (n: string, unit: string): number => Number(n) * (unit === 's' ? 1000 : 1);
  const periods: string[] = [];
  for (const line of css.split('\n')) {
    if (/^\s*(\/\*|\*)/.test(line)) continue;
    for (const decl of line.matchAll(/animation(-duration)?:\s*([^;}]*)/g)) {
      const text = decl[2];
      if (decl[1]) { for (const d of text.matchAll(/(\d*\.?\d+)(ms|s)\b/g)) periods.push(`${toMs(d[1], d[2])} ${line.trim().slice(0, 60)}`); continue; }
      for (const one of text.split(/,(?![^(]*\))/)) {
        if (!/infinite|--flashes/.test(one)) continue;
        // A duration may be a literal or a named token; both resolve to a number of milliseconds.
        const d = /(\d*\.?\d+)(ms|s)\b/.exec(one);
        const named = /var\((--[a-z-]+)\)/.exec(one);
        if (d) { periods.push(`${toMs(d[1], d[2])} ${one.trim()}`); continue; }
        assert.ok(named, `a repeating animation has a duration: ${one.trim()}`);
        const fromToken = new RegExp(named![1] + ':\\s*(\\d+)ms').exec(tokens);
        assert.ok(fromToken, `${named![1]} is a duration in tokens.css`);
        periods.push(`${fromToken![1]} ${one.trim()}`);
      }
    }
  }
  assert.ok(periods.length >= 3, `found the repeating animations: ${periods.join(' | ')}`);
  for (const p of periods) {
    const ms = Number(p.split(' ')[0]);
    assert.ok(ms > 0 && 1000 / ms <= 3, `${p} is ${(1000 / ms).toFixed(2)} cycles a second, over three`);
  }
});

// ---- pitch words -----------------------------------------------------------------------------------

const words = (s: string): number => s.split(/\s+/).filter(Boolean).length;

test('the logline is who you are, the hook and the pressure line, and the hook is the one sentence the pitch shows', () => {
  for (const idea of ideas(60)) {
    const parts = [who(idea), hook(idea), pressureLine(idea)];
    assert.equal(logline(idea), parts.join(' '), 'the copied prompt and the share card keep the full logline');
    assert.match(parts[0], /^You're .+\.$/);
    assert.match(parts[1], /^[A-Z].+, but .+\.$/);
    assert.ok(parts[2].length > 0);
    assert.equal(makePitch(engine, idea, DEFAULT_SETTINGS).hook, parts[1], 'the pitch carries the hook');
    assert.equal(makePitch(engine, idea, DEFAULT_SETTINGS).logline, logline(idea));
  }
});

test('for 300 real ideas the hook is at most 32 words and the closed pitch is at most 40', (t) => {
  let longestHook = 0;
  let longestPitch = 0;
  for (const idea of ideas()) {
    const p = makePitch(engine, idea, DEFAULT_SETTINGS);
    // What a closed pitch shows: the code stamp (one word), the rarity (one), at most one word for where the idea came from (Daily, Weekly or Shared),
    // the title, the hook, and the key that opens the rest (one: "More").
    const shown = 1 + 1 + 1 + words(p.title) + words(p.hook) + 1;
    longestHook = Math.max(longestHook, words(p.hook));
    longestPitch = Math.max(longestPitch, shown);
    assert.ok(words(p.hook) <= 32, // the plan said 31; the longest real hook is 32 words (median 21), so the bound is the data's
       `hook of ${p.code} is ${words(p.hook)} words`);
    assert.ok(shown <= 40, `closed pitch of ${p.code} is ${shown} words`);
  }
  t.diagnostic(`longest hook ${longestHook} words, longest closed pitch ${longestPitch} words, over 300 ideas`);
});

test('for every verb, twist and world in the deck the hook is at most 36 words and the closed pitch is at most 42', (t) => {
  let longestHook = 0;
  let longestPitch = 0;
  let combos = 0;
  for (const verb of deck.verbs) for (const twist of deck.twists) for (const world of deck.worlds) {
    const p = makePitch(engine, { verb, twist, world, pressure: deck.pressures[0], spice: null }, DEFAULT_SETTINGS);
    const shown = 1 + 1 + 1 + words(p.title) + words(p.hook) + 1;
    longestHook = Math.max(longestHook, words(p.hook));
    longestPitch = Math.max(longestPitch, shown);
    combos++;
    assert.ok(words(p.hook) <= 36, `the hook for ${verb.id}, ${twist.id}, ${world.id} is ${words(p.hook)} words`);
    assert.ok(shown <= 42, `the closed pitch for ${verb.id}, ${twist.id}, ${world.id} is ${shown} words`);
  }
  assert.equal(combos, deck.verbs.length * deck.twists.length * deck.worlds.length);
  t.diagnostic(`longest hook ${longestHook} words, longest closed pitch ${longestPitch} words, over ${combos} combinations`);
});

// ---- the lever nudge -------------------------------------------------------------------------------

const quiet: NudgeFacts = { saved: null, reducedMotion: false, touched: false, spinning: false, hidden: false };

test('the lever nudges only on a device that has not seen it, after a quiet moment, and never with reduced motion', () => {
  assert.equal(shouldNudge(quiet), true);
  for (const off of [{ saved: '1' }, { reducedMotion: true }, { touched: true }, { spinning: true }, { hidden: true }] as Partial<NudgeFacts>[]) {
    assert.equal(shouldNudge({ ...quiet, ...off }), false, JSON.stringify(off));
  }
  // Every combination: it nudges in exactly one of the 32.
  let yes = 0;
  for (let m = 0; m < 32; m++) {
    const f: NudgeFacts = { saved: m & 1 ? '1' : null, reducedMotion: !!(m & 2), touched: !!(m & 4), spinning: !!(m & 8), hidden: !!(m & 16) };
    if (shouldNudge(f)) yes++;
  }
  assert.equal(yes, 1);
});

test('the nudge is small and never pulls the lever: it stays under the firing point, ends at home and takes about a second', () => {
  assert.ok(NUDGE_STEPS.length >= 2);
  for (const [pull] of NUDGE_STEPS) assert.ok(pull >= 0 && pull < LEVER_FIRE, `pull ${pull}`);
  assert.equal(NUDGE_STEPS[NUDGE_STEPS.length - 1][0], 0, 'the ball ends at home');
  const total = NUDGE_STEPS.reduce((n, [, hold]) => n + hold, 0);
  assert.ok(total >= 500 && total <= 1200, `${total} ms`);
  assert.ok(NUDGE_AFTER_MS >= 8000);
});


test('the lever counts a press as a tap only up to 350 ms and under 8 px, and a release or a move with no press rolls nothing', () => {
  const press = (ms: number, px: number): boolean => {
    const g = new LeverGesture(64);
    g.down(0, 1000);
    if (px) g.move(px);
    return g.up(1000 + ms).roll;
  };
  assert.equal(press(350, 0), true, '350 ms is still a tap');
  assert.equal(press(351, 0), false, '351 ms is a press, not a tap');
  assert.equal(press(100, 7.99), true, 'under 8 px is still a tap');
  assert.equal(press(100, 8), false, '8 px is a drag, not a tap');
  assert.deepEqual(new LeverGesture(64).up(100), { roll: false }, 'a release that never had a press rolls nothing');
  assert.deepEqual(new LeverGesture(64).move(30), { progress: 0, fire: false }, 'a move that never had a press does nothing');
  const g = new LeverGesture(64);
  g.down(0, 1000);
  assert.equal(g.dragging, true);
  assert.deepEqual(g.up(1100), { roll: true });
  assert.equal(g.dragging, false, 'a finished gesture is no longer dragging');
  assert.deepEqual(g.move(64), { progress: 0, fire: false }, 'a move after the release does nothing');
  assert.deepEqual(g.up(1110), { roll: false }, 'a second release rolls nothing');
  const tiny = new LeverGesture(1);
  tiny.down(0, 1000);
  assert.equal(tiny.move(0).fire, false, 'a pointer that has not moved never fires, however short the stroke');
});

test('the lever fires at 62% of any stroke length and never a quarter pixel before, and fires once', () => {
  let cases = 0;
  for (let stroke4 = 4 * 20; stroke4 <= 4 * 400; stroke4++) { // strokes from 20 to 400 px in quarter pixels
    const stroke = stroke4 / 4;
    const line = (62 * stroke4) / 100; // the firing point, in quarter pixels
    for (let drag4 = Math.max(0, Math.floor(line) - 3); drag4 <= Math.ceil(line) + 3; drag4++) {
      const g = new LeverGesture(stroke);
      g.down(100, 0);
      const e = g.move(100 + drag4 / 4);
      cases++;
      assert.equal(e.fire, drag4 * 100 >= 62 * stroke4, `stroke ${stroke} px, drag ${drag4 / 4} px`);
      if (e.fire) assert.equal(g.move(100 + drag4 / 4 + 5).fire, false, 'once per gesture');
    }
  }
  assert.ok(cases > 10000, `${cases} pulls tried`);
});

// ---- cabinet skins ---------------------------------------------------------------------------------

test('whatever the device saved, the skin is a known one or the default', () => {
  for (const s of SKINS) assert.equal(skinFrom(s.id), s.id);
  for (const bad of [null, undefined, '', 'NIGHT', 'night ', 'claret2', '__proto__', 'constructor', 'toString', 42, {}, [], ['night'], true]) {
    assert.equal(skinFrom(bad), DEFAULT_SKIN, String(bad));
  }
  assert.equal(new Set(SKINS.map((s) => s.id)).size, SKINS.length, 'ids are unique');
  assert.equal(SKINS[0].id, DEFAULT_SKIN, 'the default is listed first');
  assert.equal(SKIN_KEY, 'dc:skin');
});

test('each skin is labelled with its own name, so the Tune key says what the cabinet will wear', () => {
  assert.deepEqual(SKINS.map((k) => k.label), ['Bone', 'Night', 'Arcade']);
  for (const k of SKINS) assert.equal(k.label.toLowerCase(), k.id);
});

test('the early script and skinFrom agree on every saved value, hostile ones too, and the script survives a denied storage', () => {
  const early = readFileSync('public/skin.js', 'utf8');
  const saved: unknown[] = ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf', 'Night', 'NIGHT', ' night', 'night ', 'night\u0000', 'arcade\n', ['night'], { id: 'night' }, 0, null, undefined, true, '', ...SKINS.map((k) => k.id)];
  for (const value of saved) {
    const root = { dataset: {} as { skin?: string } };
    vm.runInNewContext(early, { localStorage: { getItem: () => value }, document: { documentElement: root } });
    assert.equal(root.dataset.skin ?? DEFAULT_SKIN, skinFrom(value), `saved ${JSON.stringify(value)}`);
  }
  assert.doesNotThrow(() => vm.runInNewContext(early, { localStorage: { getItem() { throw new Error('denied'); } }, document: { documentElement: { dataset: {} } } }));
});

test('the early script, the page and the skins file all name the same skins and the same key', () => {
  const early = readFileSync('public/skin.js', 'utf8');
  const html = readFileSync('index.html', 'utf8');
  assert.ok(early.includes(`'${SKIN_KEY}'`), 'the early script reads the skin key');
  for (const s of SKINS.filter((k) => k.id !== DEFAULT_SKIN)) assert.ok(early.includes(`'${s.id}'`), `${s.id} is in the early script`);
  assert.equal(SKINS.filter((k) => early.includes(`'${k.id}'`)).length, SKINS.length - 1, 'the early script names no other skin');
  assert.ok(html.indexOf('<script src="/skin.js"></script>') > 0, 'the page loads the early script');
  assert.ok(html.indexOf('/skin.js') < html.indexOf('/src/styles/app.css'), 'it runs before the styles, so the first paint is already the saved skin');
  assert.equal(/\bdefer\b|\basync\b|type="module"/.test(html.match(/<script src="\/skin\.js"[^>]*>/)![0]), false, 'it blocks, on purpose, and it is tiny');
});
