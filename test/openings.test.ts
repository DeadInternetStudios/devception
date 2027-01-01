import test from 'node:test';
import assert from 'node:assert/strict';
import { deck, engine } from './helpers.ts';
import { OPENINGS } from '../src/core/openings.ts';
import { BOSS_TESTS, ENCOUNTERS } from '../src/core/encounters.ts';
import { SCENES, PLAYTEST } from '../src/core/scenes.ts';
import { firstRoom, hook, lintText, logline, who } from '../src/core/text.ts';
import { makePitch } from '../src/core/pitch.ts';
import { buildKit } from '../src/core/kit.ts';
import { DEFAULT_SETTINGS } from '../src/core/types.ts';
import type { Idea } from '../src/core/types.ts';

test('each reachable Action × Twist gets its own pitch and playtest layout in every world', (t) => {
  const keys = (obj: object) => Object.keys(obj).sort();
  const ids = (cards: { id: string }[]) => cards.map((c) => c.id).sort();
  assert.deepEqual(keys(OPENINGS), ids(deck.verbs));
  assert.deepEqual(keys(PLAYTEST), ids(deck.verbs));
  assert.deepEqual(keys(SCENES), ids(deck.worlds));
  assert.equal(new Set(Object.values(PLAYTEST)).size, deck.verbs.length);
  const setups = new Set<string>();
  for (const world of deck.worlds) {
    assert.deepEqual(keys(SCENES[world.id]), ids(deck.verbs));
    for (const setup of Object.values(SCENES[world.id])) {
      assert.match(setup, /^[A-Z].+[.!?]$/);
      assert.ok(setup.split(/\s+/).length <= 14, setup);
      assert.ok(!setups.has(setup), 'duplicate scene in ' + world.id + ' ' + setup);
      setups.add(setup);
    }
  }
  assert.equal(setups.size, 1024);

  const hooks = new Set<string>(), rooms = new Set<string>();
  let fills = 0;
  for (const verb of deck.verbs) {
    const allowed = [];
    for (const twist of deck.twists) {
      // A pressure can supply the missing affordance, e.g. a foe.
      const pressure = deck.pressures.find((p) => engine.coreValid({ verb, twist, world: deck.worlds[0], pressure: p, spice: null }));
      if (!pressure) continue;
      allowed.push(twist.id);
      const key = verb.id + '/' + twist.id;
      const pair = OPENINGS[verb.id][twist.id];
      assert.equal(pair?.length, 2, key);
      const [copy, room] = pair;
      assert.ok(!hooks.has(copy) && !rooms.has(room), 'duplicate writing for ' + key);
      hooks.add(copy);
      rooms.add(room);
      assert.match(copy, /^[A-Z].+[.!?]$/, key);
      assert.match(room, /^[A-Z].+[.!?]$/, key);
      for (const world of deck.worlds) {
        const idea: Idea = { verb, twist, world, pressure, spice: null };
        const written = hook(idea);
        assert.equal(who(idea), SCENES[world.id][verb.id]);
        assert.ok(written.split(/\s+/).length <= 28, key + ' ' + written);
        assert.deepEqual(lintText(logline(idea)), [], key + ' in ' + world.id);
        assert.deepEqual(lintText(firstRoom(idea)), [], key + ' in ' + world.id);
        fills++;
      }
      const idea = { verb, twist, world: deck.worlds[0], pressure, spice: null };
      const pitch = makePitch(engine, idea, DEFAULT_SETTINGS);
      const kit = buildKit({ idea, pitch, settings: DEFAULT_SETTINGS });
      assert.ok(pitch.prompt.includes(firstRoom(idea)) && kit.mvp.includes(pitch.room), key);
      assert.ok(kit.polish.includes(PLAYTEST[verb.id]), key);
    }
    assert.deepEqual(keys(OPENINGS[verb.id]), allowed.sort());
  }
  assert.equal(hooks.size, 711);
  t.diagnostic(`${hooks.size} distinct hooks, ${rooms.size} experiments, ${fills} world combinations`);
});

test('Boss Only replaces the normal encounter, build steps and playtest for every legal pair', (t) => {
  const spice = deck.spices.find((s) => s.id === 'boss_only');
  assert.ok(spice);
  const settings = { ...DEFAULT_SETTINGS, scope: 'week', weirdness: 'unhinged', jamRule: spice.id } as const;
  const seen = new Set(Object.values(OPENINGS).flatMap((record) => Object.values(record).flat()));
  const actions: string[] = [];
  let count = 0;
  for (const verb of deck.verbs) {
    const legal = [];
    for (const twist of deck.twists) {
      const sample: Omit<Idea, 'pressure'> = { verb, twist, world: deck.worlds[0], spice };
      const pressure = deck.pressures.find((p) => engine.valid({ ...sample, pressure: p }, settings));
      if (!pressure) continue;
      legal.push(twist.id);
      const key = verb.id + '/' + twist.id;
      const pair = ENCOUNTERS[verb.id]?.[twist.id];
      assert.equal(pair?.length, 2, key);
      for (const line of pair) {
        assert.ok(!seen.has(line), key);
        seen.add(line);
        assert.match(line, /^[A-Z].+[.!?]$/, key);
      }
      for (const world of deck.worlds) {
        const idea: Idea = { ...sample, pressure, world };
        assert.deepEqual(lintText(logline(idea)), [], key + ' in ' + world.id);
        assert.deepEqual(lintText(firstRoom(idea)), [], key + ' in ' + world.id);
        assert.ok(hook(idea).split(/\s+/).length <= 28, key);
        assert.ok(firstRoom(idea).split(/\s+/).length <= 40, key);
        assert.notEqual(hook(idea), hook({ ...idea, spice: null }));
        assert.notEqual(firstRoom(idea), firstRoom({ ...idea, spice: null }));
      }
      const idea: Idea = { ...sample, pressure };
      const pitch = makePitch(engine, idea, settings);
      const kit = buildKit({ idea, pitch, settings });
      assert.ok(pitch.prompt.includes(hook(idea)) && pitch.prompt.includes(firstRoom(idea)), key);
      assert.ok(kit.mvp.includes(firstRoom(idea)) && kit.polish.includes(BOSS_TESTS[verb.id][1]), key);
      assert.doesNotMatch([pitch.prompt, kit.mvp].join('\n'), /waves survived|wave of (?:foes|enemies)|a pack of|clear a wave/i, key);
      count++;
    }
    if (legal.length) actions.push(verb.id);
    assert.deepEqual(Object.keys(ENCOUNTERS[verb.id] ?? {}).sort(), legal.sort());
  }
  assert.deepEqual(Object.keys(ENCOUNTERS).sort(), actions.sort());
  assert.deepEqual(Object.keys(BOSS_TESTS).sort(), actions.sort());
  assert.equal(count, 574);
  t.diagnostic(`${count} custom encounters across ${count * deck.worlds.length} world combinations`);
});
