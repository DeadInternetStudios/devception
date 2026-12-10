// The genre reels must describe the game the ticket describes.
//
// The bug this covers: a library of overdue books sorted on the beat of the music was dealt "Space + Idler". The world
// and the verb are the floor, the twist narrows inside that floor, and a reel preference only ever narrows, so a free
// reel cannot land outside what the cards already allow.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PRESSURE_BARS, TWIST_TASTE, suitedLooks, twistTaste } from '../src/core/affinity.ts';
import { DEFAULT_SETTINGS } from '../src/core/types.ts';
import { MECHANICS, VIBES } from '../src/core/genremix.ts';
import { noLookHeld, rollLooks } from '../src/core/looks.ts';
import { rngFromString } from '../src/core/rng.ts';
import type { Idea, Twist, Verb, World } from '../src/core/types.ts';

const deck = JSON.parse(readFileSync(new URL('../data/deck.json', import.meta.url), 'utf8')) as {
  verbs: Verb[]; twists: Twist[]; worlds: World[]; pressures: Idea['pressure'][];
};
const verb = (id: string) => deck.verbs.find((v) => v.id === id)!;
const world = (id: string) => deck.worlds.find((w) => w.id === id)!;
const twist = (id: string) => deck.twists.find((t) => t.id === id)!;
const idea = (v: string, t: string, w: string): Idea => ({ verb: verb(v), twist: twist(t), world: world(w), pressure: deck.pressures[0], spice: null });

test('every twist tag in the taste map is carried by a twist in the deck', () => {
  const carried = new Set(deck.twists.flatMap((t) => t.tags ?? []));
  for (const tag of Object.keys(TWIST_TASTE)) assert.ok(carried.has(tag), `tag "${tag}" is mapped but no twist carries it`);
});

test('every twist carries at least one tag, so it can narrow the deal', () => {
  for (const t of deck.twists) assert.ok(t.tags?.length, `twist "${t.id}" carries no tags`);
});

test('a library sorted on the beat is dealt Mystery or Horror with Rhythm, never a card the cards did not allow', () => {
  const it = idea('sort', 'on_beat', 'library');
  const looks = suitedLooks(it);
  assert.deepEqual(looks.vibe, ['mystery', 'horror']);
  assert.deepEqual(looks.mechanic, ['rhythm'], 'the floor lists rhythm, so the beat clock narrows to it and nothing else');
  const seen = new Set<string>();
  for (let i = 0; i < 60; i++) {
    const pick = rollLooks(DEFAULT_SETTINGS, noLookHeld(), rngFromString(`beat-${i}`), looks);
    seen.add(`${pick.vibe}+${pick.mechanic}`);
    assert.ok(looks.vibe.includes(pick.vibe!), 'the vibe stays inside the world');
    assert.ok(looks.mechanic.includes(pick.mechanic!), 'the genre stays inside the verb and the twist');
  }
  assert.equal(seen.size, 2, 'two vibes and one genre: exactly the two pairs that describe the ticket');
});

test('the twist narrows to a genre the verb actually offers, and falls back to the verb when they share nothing', () => {
  // A beat clock on a verb with no rhythm or precision work: the twist has nothing to narrow, so the verb stands.
  const it = idea('trade', 'on_beat', 'night_bakery');
  assert.ok(!verb('trade').mechanics!.includes('rhythm'));
  assert.deepEqual(suitedLooks(it).mechanic, verb('trade').mechanics);
  // A corpse platform on a verb that already offers a factory narrows to the factory.
  assert.deepEqual(suitedLooks(idea('draw', 'corpse_platform', 'orbital_junkyard')).mechanic, ['factory']);
});

test('a twist with no mapped tags steers nothing, so the deal is exactly the cards', () => {
  const plain = { ...twist('on_beat'), tags: ['a_tag_this_version_does_not_know'] };
  assert.deepEqual(twistTaste(plain.tags), { vibe: [], mechanic: [] });
  const it: Idea = { ...idea('sort', 'on_beat', 'library'), twist: plain };
  assert.deepEqual(suitedLooks(it).vibe, world('library').genres);
  assert.deepEqual(suitedLooks(it).mechanic, verb('sort').mechanics);
});

test('a clock never lands a genre whose own line forbids one', () => {
  // The bug this covers: "Cozy + Puzzle" over a 30-second countdown. The world said Cozy, the verb Balance offers a
  // puzzle, and the twist had nothing to narrow, so the deal stood — while the Puzzle line reads "no timer, and failing
  // only means trying again". The pressure is the card that says what the session does, so it has a say too.
  const clock = deck.pressures.find((p) => p.tags?.includes('timer'))!;
  assert.ok(clock, 'the deck carries a pressure tagged timer');
  const it: Idea = { ...idea('balance', 'midas', 'tea_garden'), pressure: clock };
  const looks = suitedLooks(it);
  assert.ok(!looks.mechanic.includes('puzzle'), 'a countdown is not a puzzle');
  assert.deepEqual(looks.mechanic, ['souls', 'precision', 'platformer'], 'Midas narrows nothing, the clock bars the puzzle, and Balance\'s other three genres stand');
  for (let i = 0; i < 40; i++) {
    const pick = rollLooks(DEFAULT_SETTINGS, noLookHeld(), rngFromString(`clock-${i}`), looks);
    assert.ok(looks.mechanic.includes(pick.mechanic!), 'the deal stays inside what the pressure left');
  }
});

test('a pressure only ever narrows, and never adds a genre the verb did not offer', () => {
  for (const pressure of deck.pressures) {
    for (const v of deck.verbs) {
      const it: Idea = { ...idea(v.id, 'midas', 'tea_garden'), pressure };
      const looks = suitedLooks(it);
      for (const id of looks.mechanic) assert.ok((v.mechanics ?? []).includes(id), `pressure "${pressure.id}" added "${id}" to verb "${v.id}"`);
    }
  }
});

test('a bar keeps the deal off the barred genre for every verb under that pressure', () => {
  const clock = deck.pressures.find((p) => p.tags?.includes('timer'))!;
  for (const v of deck.verbs) {
    for (const t of deck.twists) {
      const it: Idea = { verb: v, twist: t, world: world('tea_garden'), pressure: clock, spice: null };
      assert.ok(!suitedLooks(it).mechanic.includes('puzzle'), `${v.id} + ${t.id} under a clock still deals a puzzle`);
    }
  }
});

test('every barred genre is a genre that exists, and a bar never empties a deal on its own', () => {
  const mechs = new Set(MECHANICS.map((m) => m.id));
  for (const [tag, ids] of Object.entries(PRESSURE_BARS)) {
    for (const id of ids) assert.ok(mechs.has(id), `bar "${tag}" names genre "${id}"`);
  }
  // A verb whose every genre is barred still gets a deal: the reel falls back to the whole pool, never to nothing.
  for (const p of deck.pressures) {
    for (const v of deck.verbs) {
      const it: Idea = { ...idea(v.id, 'midas', 'tea_garden'), pressure: p };
      assert.ok(suitedLooks(it).mechanic.length > 0 || !(v.mechanics ?? []).length, `${v.id} + ${p.id} has no genre at all`);
    }
  }
});

test('the taste map only names reels that exist', () => {
  const vibes = new Set(VIBES.map((v) => v.id));
  const mechs = new Set(MECHANICS.map((m) => m.id));
  for (const [tag, taste] of Object.entries(TWIST_TASTE)) {
    for (const id of taste.vibe) assert.ok(vibes.has(id), `tag "${tag}" names vibe "${id}"`);
    for (const id of taste.mechanic) assert.ok(mechs.has(id), `tag "${tag}" names genre "${id}"`);
    assert.ok(taste.vibe.length || taste.mechanic.length, `tag "${tag}" steers nothing`);
  }
});
