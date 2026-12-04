import { test } from 'node:test';
import assert from 'node:assert/strict';
import { engine } from './helpers.ts';
import { detail, shortName, timesText } from '../src/core/genre.ts';
import { DECK_SOURCE, SOURCES } from '../src/reality/data.ts';

const market = engine.deck.market;
const KEYS = Object.keys(market.niches);
const bandFor = (ratio: number): string => market.bands.find((b) => ratio >= b.min)!.label;

test('one genre reads out exactly the deck\'s numbers, its own source and its own band', () => {
  assert.ok(KEYS.length >= 20);
  for (const key of KEYS) {
    const n = market.niches[key]!;
    const d = detail(market, key);
    assert.equal(d.ratio, n.ratio);
    assert.equal(d.times, timesText(n.ratio));
    assert.equal(d.band, bandFor(n.ratio), key);
    assert.equal(d.hitRate, n.hitRate);
    assert.equal(d.baseline, n.baseline);
    assert.deepEqual(d.source, SOURCES[DECK_SOURCE[n.source]!], key);
    assert.ok(d.source.url.startsWith('https://'));
    assert.equal(d.source.url, market.sources[n.source], 'the same address as the deck\'s');
  }
});

test('a figure prints with one decimal at 1x and above, and two under it', () => {
  assert.equal(timesText(6.74), '6.7x');
  assert.equal(timesText(1), '1.0x');
  assert.equal(timesText(0.11), '0.11x');
  assert.equal(timesText(0.06), '0.06x');
});

test('a link wears its source\'s short name, and every source has one that is not empty', () => {
  assert.equal(shortName(SOURCES.niche), 'Steam Niche Index');
  assert.equal(shortName(SOURCES.htmag24), 'HTMAG');
  assert.equal(shortName(SOURCES.ssrn), 'Ma (2024)');
  assert.equal(shortName(SOURCES.oracle), 'Game Oracle');
  assert.equal(shortName(SOURCES.revenue), 'Steam Revenue Report');
  for (const s of Object.values(SOURCES)) assert.ok(shortName(s).length > 2 && !shortName(s).includes(','), s.name);
});
