import assert from 'node:assert/strict';
import { test } from 'node:test';
import { quip } from '../src/core/operator.ts';
import type { Card, Idea, Rarity } from '../src/core/types.ts';
import { deck } from './helpers.ts';

function card<T extends Card>(cards: readonly T[], id: string): T {
  const found = cards.find((entry) => entry.id === id);
  assert.ok(found, id);
  return found;
}

const idea: Idea = {
  verb: card(deck.verbs, 'jump'),
  twist: card(deck.twists, 'gravity_flip'),
  pressure: card(deck.pressures, 'one_hit'),
  world: card(deck.worlds, 'laundromat'),
  spice: card(deck.spices, 'only_circles'),
};

const bath: Idea = {
  ...idea,
  world: card(deck.worlds, 'bathtub_seas'),
  pressure: card(deck.pressures, 'flood'),
};

test('successive rolls give the operator a different part of the idea to talk about', () => {
  assert.match(quip(idea, 'Common', 0), /ghosts.*sheet/);
  assert.match(quip(idea, 'Common', 1), /ceiling/);
  assert.match(quip(idea, 'Common', 2), /corners/);
  assert.doesNotMatch(quip({ ...idea, spice: null }, 'Common', 2), /corners/);
  assert.match(quip(bath, 'Common', 1), /faucet/);
  assert.equal(quip(idea, 'Common', 1), quip({ ...idea }, 'Common', 1));
});

test('worlds and flavors each have a line of their own', () => {
  const worlds = new Set(deck.worlds.map((world) => quip({ ...idea, world }, 'Common', 0)));
  const flavors = new Set(deck.spices.map((spice) => quip({ ...idea, spice }, 'Common', 2)));
  assert.equal(worlds.size, deck.worlds.length);
  assert.equal(flavors.size, deck.spices.length);
});

test('the jackpot and an occasional long session get their own comments', () => {
  const lines = (rarity: Rarity) => Array.from({ length: 26 }, (_, roll) => quip(idea, rarity, roll));
  assert.ok(lines('Legendary').some((line) => /jackpot/.test(line)));
  const ordinary = lines('Common');
  assert.ok(ordinary.every((line) => !/jackpot/.test(line)));
  assert.equal(ordinary.filter((line) => /editor|last roll/i.test(line)).length, 2);
});

test('the operator gives one sign-sized line across the deck and rarities', () => {
  const rarities: Rarity[] = ['Common', 'Rare', 'Epic', 'Legendary'];
  const ideas: Idea[] = [
    bath,
    { ...idea, spice: null },
    ...deck.worlds.map((world) => ({ ...idea, world })),
    ...deck.twists.map((twist) => ({ ...idea, twist })),
    ...deck.spices.map((spice) => ({ ...idea, spice })),
    ...deck.pressures.map((pressure) => ({ ...idea, pressure })),
    ...deck.verbs.map((verb) => ({ ...idea, verb })),
  ];

  for (const sample of ideas) for (const rarity of rarities) for (let roll = 0; roll < 65; roll++) {
    const line = quip(sample, rarity, roll);
    assert.ok(line.length > 0 && line.length <= 44, line);
    assert.equal(line, line.trim());
    assert.doesNotMatch(line, /[\r\n]/);
  }
});
