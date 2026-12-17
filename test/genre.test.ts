import { test } from 'node:test';
import assert from 'node:assert/strict';
import { engine } from './helpers.ts';
import { detail, shortName, timesText } from '../src/core/genre.ts';
import { ANY, MECHANICS, VIBES, readPair } from '../src/core/genremix.ts';
import { meterLines, rowsFor, sortRows } from '../src/app/genresheet.ts';
import { installFakeDocument } from './fake-dom.ts';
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


// The list behind a genre key reads every option as the pair it would make with the other half as it stands, and every row shows the
// three meters of that pair. These read the module's own output, not a picture of it.

test('a row carries the three meters of the pair it would make, each with its key and its word', () => {
  installFakeDocument();
  for (const kind of ['vibe', 'mechanic'] as const) {
    for (const other of [ANY, kind === 'vibe' ? 'puzzle' : 'cozy']) {
      const rows = rowsFor(kind, market, other);
      assert.equal(rows.length, kind === 'vibe' ? VIBES.length : MECHANICS.length, `every ${kind} is listed`);
      for (const r of rows) {
        const lines = meterLines(r.reading);
        assert.deepEqual(lines.map((l) => l.key), ['Steam Viable', 'Hard to build', 'Sellable']);
        assert.equal(lines[0]!.step, r.reading.viable.step);
        assert.equal(lines[1]!.step, r.reading.build.step);
        assert.equal(lines[2]!.step, r.reading.sellable.step);
        if (other !== ANY) for (const l of lines) assert.ok(l.step !== null, `${r.id} reads its ${l.key} with ${other} set`);
        for (const l of lines) assert.ok(l.word.length > 2 && !/\d/.test(l.word), `${r.id} ${l.key}: "${l.word}" is a word, not a number`);
      }
    }
  }
});

test('a half read on its own says in words what it is waiting for, and the meter that holds keeps its step', () => {
  installFakeDocument();
  const vibe = rowsFor('vibe', market, ANY).find((r) => r.id === 'cozy')!;
  const lines = meterLines(vibe.reading);
  assert.equal(lines[1]!.step, null, 'no mechanic, so no build step');
  assert.equal(lines[1]!.word, 'Needs a mechanic');
  assert.equal(lines[2]!.step !== null, true, "the vibe's own Steam figures still sell");
  const mech = rowsFor('mechanic', market, ANY).find((r) => r.id === 'puzzle')!;
  assert.ok(meterLines(mech.reading).every((l) => l.step !== null), 'a mechanic alone has all three');
  assert.equal(readPair(market, 'cozy', 'puzzle')!.build.step, vibe.reading.build.step === null ? readPair(market, 'cozy', 'puzzle')!.build.step : vibe.reading.build.step);
});

test('the list sorts by name, by build effort (mechanic only) and by Steam odds with the no-figure options last', () => {
  installFakeDocument();
  const vibes = rowsFor('vibe', market, ANY);
  assert.deepEqual(sortRows(vibes, 'vibe', 'name').map((r) => r.name), [...vibes].map((r) => r.name).sort((a, b) => a.localeCompare(b)));
  const mechs = rowsFor('mechanic', market, ANY);
  const easy = sortRows(mechs, 'mechanic', 'easy').map((r) => r.reading.build.step ?? 9);
  assert.deepEqual(easy, [...easy].sort((a, b) => a - b), 'easiest first');
  for (const kind of ['vibe', 'mechanic'] as const) {
    const rows = rowsFor(kind, market, ANY);
    const steam = sortRows(rows, kind, 'steam').map((r) => r.reading.sellable.step ?? 0);
    assert.deepEqual(steam, [...steam].sort((a, b) => b - a), `${kind}: best odds first, and the ones with no figure last`);
  }
});
