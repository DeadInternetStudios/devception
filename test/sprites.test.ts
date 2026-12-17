import { test } from 'node:test';
import assert from 'node:assert/strict';
import { oddities } from '../src/app/oddities.ts';
import { places } from '../src/app/places.ts';
import { inks } from '../src/app/pixels.ts';
import { deck } from './helpers.ts';

test('every idea card has its own 16 by 16 illustration using the cabinet palette', () => {
  const all = { ...places, ...oddities };
  const ids = [...deck.verbs, ...deck.worlds, ...deck.twists, ...deck.pressures, ...deck.spices].map(c => c.id);
  assert.deepEqual(Object.keys(all).sort(), ids.sort());
  assert.equal(new Set(Object.values(all)).size, ids.length);
  for (const [id, art] of Object.entries(all)) {
    const rows = art.split('/');
    assert.equal(rows.length, 16, id);
    for (const row of rows) {
      assert.equal(row.length, 16, id);
      for (const p of row) assert.ok(p === '.' || inks[p], id + ' has unknown ink ' + p);
    }
  }
});
