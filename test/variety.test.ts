import test from 'node:test';
import assert from 'node:assert/strict';
import { engine } from './helpers.ts';
import { Store, STORE_KEY } from '../src/core/state.ts';
import { rngFromString } from '../src/core/rng.ts';
import { weeklyCodeFor } from '../src/core/weekly.ts';
import { rotateRooms } from '../src/core/variety.ts';
import { emptyRecent } from '../src/core/types.ts';

const fresh = () => new Store(engine, { rng: rngFromString('first-room'), lookRng: rngFromString('look') });

test('new history does not change pre-existing weekly seeds', () => {
  for (const [date, code] of [
    ['2025-12-29', 'LOBA-ALTO-BY'], ['2026-09-14', 'GOSE-COLI-FO'],
    ['2026-12-28', 'CORU-RIMA-NH'], ['2027-01-04', 'GOTM-SRBE-CO'],
  ]) assert.equal(weeklyCodeFor(engine, date), code);
});

test('fresh rolls keep the previous dozen actions out of the way and spread out the openings', () => {
  const s = fresh();
  const rooms = new Set();
  for (let i = 0; i < 80; i++) {
    const last = s.recent.verb.slice(0, 12);
    assert.ok(s.rollAll());
    assert.ok(!last.includes(s.idea!.verb.id), s.code!);
    rooms.add(s.code!.slice(0, 4));
  }
  assert.ok(rooms.size >= 78);
  assert.equal(s.recent.openings.length, rooms.size);
  assert.equal(s.recent.codes.length, 50);
});

test('a change of scenery does not hide a repeat, even for an older save', () => {
  const old = JSON.stringify({ v: 2, recent: { codes: ['GOIN-DYPE-TH', 'GOIN-DYJU-MO'] } });
  const s = new Store(engine, { storage: { getItem: (key) => key === STORE_KEY ? old : null, setItem: () => {} } });
  assert.deepEqual(s.recent.openings, ['GOIN']);
  const pool = ['GOIN-DYPE-TH', 'GOIN-DYJU-MO', 'STTI-FLSN-MO'].map((code) => {
    const d = engine.decode(code);
    assert.ok(d.ok);
    return d.idea;
  });
  assert.deepEqual(rotateRooms(pool, s.recent), [pool[2]]);
  assert.deepEqual(rotateRooms(pool.slice(0, 2), s.recent), pool.slice(0, 2));
  assert.deepEqual(rotateRooms(pool, emptyRecent()), pool);
});

test('Mutate changes a single free card and can escape a short twist cycle', () => {
  const s = fresh();
  assert.ok(s.rollAll());
  s.toggleHold('world');
  const fixed = s.idea!.world;
  const actions = new Set<string>();
  for (let i = 0; i < 30; i++) {
    assert.ok(s.mutate());
    assert.equal(s.changed.length, 1);
    actions.add(s.idea!.verb.id);
    assert.equal(s.idea!.world, fixed);
    assert.ok(engine.valid(s.idea!, s.settings));
  }
  assert.ok(actions.size > 2);
});

test('a weekly that formerly combined 20-second levels and a 30-second loop is redealt', () => {
  const old = engine.decode('HELO-CHPE-TE');
  assert.ok(old.ok && !engine.coreValid(old.idea));
  const code = weeklyCodeFor(engine, '2027-03-18');
  assert.equal(weeklyCodeFor(engine, '2027-03-21'), code);
  const updated = engine.decode(code);
  assert.ok(updated.ok && engine.coreValid(updated.idea));
});
