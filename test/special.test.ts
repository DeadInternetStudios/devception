import { test } from 'node:test';
import assert from 'node:assert/strict';
import { engine } from './helpers.ts';
import { LOOK_SLOTS } from '../src/core/looks.ts';
import { rngFromString } from '../src/core/rng.ts';
import { Store } from '../src/core/state.ts';
import type { Idea } from '../src/core/types.ts';
import { SLOTS } from '../src/core/types.ts';

function openIdea(store = new Store(engine, { rng: rngFromString('mutate'), lookRng: rngFromString('looks') })): Store {
  assert.equal(store.loadCode('STTI-FLSN-MO'), null);
  return store;
}

const changedCards = (before: Idea, after: Idea) => SLOTS.filter((slot) => before[slot]?.id !== after[slot]?.id);

test('Mutate prefers a compatible, unbanned twist and keeps the rest of the idea and looks', () => {
  const store = openIdea();
  store.toggleHold('verb');
  store.toggleHold('spice');
  store.set('spice', false);
  store.set('weirdness', 'grounded');
  const before = store.idea!;
  const settings = { ...store.settings };
  const held = { ...store.held };
  const eligible = engine.picker('twist', before, settings).filter(({ ok, current }) => ok && !current);
  assert.ok(eligible.length > 1);
  store.banned.add(`twist:${eligible[0].card.id}`);

  assert.ok(store.mutate());
  assert.deepEqual(changedCards(before, store.idea!), ['twist']);
  assert.deepEqual(store.changed, ['twist']);
  assert.deepEqual(store.lookChanged, []);
  assert.deepEqual(store.settings, settings);
  assert.deepEqual(store.held, held);
  assert.ok(engine.valid(store.idea!, settings));
  assert.notEqual(store.idea!.twist.id, eligible[0].card.id);
  assert.deepEqual(store.rolls.map(({ code }) => code), [store.code]);
  assert.deepEqual(store.recent.codes, [store.code]);
});

test('Mutate tries the other free idea slots when twist alternatives are exhausted', () => {
  const store = openIdea();
  for (const slot of ['verb', 'pressure', 'spice'] as const) store.toggleHold(slot);
  for (const card of engine.active.twist) store.banned.add(`twist:${card.id}`);
  const before = store.idea!;

  assert.ok(store.mutate());
  assert.deepEqual(changedCards(before, store.idea!), ['world']);
  assert.deepEqual(store.changed, ['world']);
  assert.deepEqual(store.lookChanged, []);

  for (const card of engine.active.world) store.banned.add(`world:${card.id}`);
  const code = store.code;
  const rolls = [...store.rolls];
  const recent = structuredClone(store.recent);
  const settings = { ...store.settings };
  assert.equal(store.mutate(), false);
  assert.equal(store.code, code);
  assert.deepEqual(store.lookChanged, []);
  assert.deepEqual(store.settings, settings);
  assert.deepEqual(store.rolls, rolls);
  assert.deepEqual(store.recent, recent);
  assert.equal(store.notice?.kind, 'conflict');
});

test('With all idea cards held, Mutate turns one look reel and Overdrive turns free reels with alternatives', () => {
  const store = openIdea();
  for (const slot of SLOTS) store.toggleHold(slot);
  store.chooseLook('art', 'gameboy');
  const code = store.code;
  const recent = structuredClone(store.recent);
  const settings = { ...store.settings };
  const free = ['vibe', 'mechanic'] as const;

  assert.ok(store.mutate());
  const changed = LOOK_SLOTS.filter((slot) => store.settings[slot] !== settings[slot]);
  assert.equal(changed.length, 1);
  assert.ok(changed[0] === 'vibe' || changed[0] === 'mechanic');
  assert.deepEqual(store.lookChanged, changed);
  assert.deepEqual(store.changed, []);

  const beforeOverdrive = store.settings;
  assert.ok(store.overdrive());
  assert.deepEqual(store.lookChanged, ['vibe']);
  assert.notEqual(store.settings.vibe, beforeOverdrive.vibe);
  assert.equal(store.settings.mechanic, beforeOverdrive.mechanic, 'the only suitable Genre stays put');
  assert.deepEqual(store.changed, []);
  assert.equal(store.code, code);
  assert.deepEqual(store.rolls.map(({ code }) => code), [code, code]);
  assert.deepEqual(store.recent, recent);
  for (const slot of free) store.toggleLookHold(slot);
  assert.equal(store.mutate(), false);
  assert.equal(store.overdrive(), false);
});

test('Overdrive picks the highest-spark roll from ten samples and commits it once', () => {
  const seed = 'overdrive';
  let rolls = 0;
  let lookDraws = 0;
  const observed = {
    ...engine,
    roll(...args: Parameters<typeof engine.roll>) {
      rolls++;
      return engine.roll(...args);
    },
  };
  const store = openIdea(new Store(observed, { rng: rngFromString(seed), lookRng: () => { lookDraws++; return 0; } }));
  store.toggleHold('world');
  store.chooseLook('art', 'gameboy');
  store.set('input', 'keys');
  store.ban('verb');
  const locks = { world: store.idea!.world };
  const recent = structuredClone(store.recent);
  const rng = rngFromString(seed);
  const candidates = Array.from({ length: 10 }, () => {
    const r = engine.roll(store.settings, locks, recent, rng, { banned: store.banned });
    assert.ok(r.ok);
    return r.idea;
  });
  const winner = [...candidates].sort((a, b) => b.spark - a.spark || b.score - a.score)[0];
  const code = engine.encode(winner);
  let commits = 0;
  store.subscribe(() => { commits++; });

  const shown: typeof candidates = [];
  assert.ok(store.overdrive(shown));
  assert.deepEqual(shown, candidates);
  assert.equal(rolls, 10);
  assert.equal(commits, 1);
  assert.equal(store.code, code);
  assert.equal(store.idea!.world.id, locks.world.id);
  assert.ok(store.idea!.verb.inputs.includes('keys'));
  assert.ok(!store.banned.has(`verb:${store.idea!.verb.id}`));
  assert.deepEqual(store.rolls.map(({ code }) => code), [code]);
  assert.deepEqual(store.recent.codes, [code]);
  for (const slot of SLOTS) {
    const card = winner[slot];
    assert.deepEqual(store.recent[slot], card ? [card.id] : []);
  }
  assert.equal(lookDraws, 2);
  assert.equal(store.settings.art, 'gameboy');
  assert.deepEqual(store.lookChanged, ['vibe', 'mechanic']);
});
