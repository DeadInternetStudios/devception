import assert from 'node:assert/strict';
import { test } from 'node:test';
import { genreStart, mechanicOf } from '../src/core/genremix.ts';
import { lintText } from '../src/core/text.ts';
import type { Idea, Verb, World } from '../src/core/types.ts';
import { deck } from './helpers.ts';

const ideaFor = (verb: Verb, world: World): Idea => ({
  verb, world, twist: deck.twists[0], pressure: deck.pressures[0], spice: null,
});

test('every declared Action and Genre pair has a distinct, clean opening in every world', () => {
  for (const world of deck.worlds) {
    const openings = new Map<string, string>();
    for (const verb of deck.verbs) {
      for (const id of verb.mechanics ?? []) {
        const pair = `${verb.id} and ${id}`;
        const context = `${pair} in ${world.id}`;
        const mechanic = mechanicOf(id);
        assert.ok(mechanic, context);

        const { text, includesAction } = genreStart(ideaFor(verb, world), mechanic);
        assert.equal(includesAction, true, context);
        assert.match(text, /^[A-Z].*\.$/, context);
        assert.doesNotMatch(text, /[:;]|\b(?:WASD|arrow keys|spacebar|mouse|keyboard|click|tap|swipe)\b/i, context);
        assert.deepEqual(lintText(text), [], context);

        const key = text.toLowerCase();
        const duplicate = openings.get(key);
        assert.equal(duplicate, undefined, `${context} duplicates ${duplicate}`);
        openings.set(key, pair);
      }
    }
  }
});

test('openings substitute objects, critters and foes from the current world', () => {
  const [first, second] = deck.worlds;
  const cases = [
    { action: 'deliver', genre: 'city', token: 'objects' },
    { action: 'herd', genre: 'colony', token: 'critters' },
    { action: 'shoot', genre: 'bullet', token: 'foes' },
  ] as const;

  for (const { action, genre, token } of cases) {
    const verb = deck.verbs.find((entry) => entry.id === action);
    const mechanic = mechanicOf(genre);
    assert.ok(verb && mechanic);
    const original = genreStart(ideaFor(verb, first), mechanic).text;
    const alternate = genreStart(ideaFor(verb, second), mechanic).text;
    assert.ok(original.includes(first[token]));
    assert.ok(alternate.includes(second[token]));
    assert.ok(!alternate.includes(first[token]));
  }
});

test('an undeclared pair keeps the generic Genre slice', () => {
  const verb = deck.verbs.find((entry) => entry.id === 'stack');
  const mechanic = mechanicOf('racing');
  assert.ok(verb && mechanic);
  assert.deepEqual(genreStart(ideaFor(verb, deck.worlds[0]), mechanic), {
    text: mechanic.slice,
    includesAction: false,
  });
});
