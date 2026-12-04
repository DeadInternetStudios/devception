import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CODE_RE, TRAY_SIZE, addToTray, utcDay } from '../src/core/rolls.ts';
import { engine } from './helpers.ts';
import { rngFromString } from '../src/core/rng.ts';
import { DEFAULT_SETTINGS, emptyRecent } from '../src/core/types.ts';

const noon = Date.UTC(2026, 11, 3, 12, 0, 0);

test('the tray holds the newest five, oldest first, and a new roll goes last', () => {
  let tray: string[] = [];
  for (let i = 1; i <= TRAY_SIZE; i++) {
    tray = addToTray(tray, `R${i}`);
    assert.equal(tray.length, i);
    assert.equal(tray[tray.length - 1], `R${i}`);
  }
  assert.equal(TRAY_SIZE, 5);
  assert.deepEqual(addToTray(tray, 'R6'), ['R2', 'R3', 'R4', 'R5', 'R6'], 'the oldest one goes');
  assert.deepEqual(tray, ['R1', 'R2', 'R3', 'R4', 'R5'], 'the old list is not changed');
});

test('a roll you get twice moves to the end and is not kept twice', () => {
  assert.deepEqual(addToTray(['A', 'B', 'C'], 'A'), ['B', 'C', 'A']);
  assert.deepEqual(addToTray(['A', 'B', 'C', 'D', 'E'], 'C'), ['A', 'B', 'D', 'E', 'C']);
});

test('the picked roll is never the one that goes', () => {
  const full = ['A', 'B', 'C', 'D', 'E'];
  assert.deepEqual(addToTray(full, 'F', 'A'), ['A', 'C', 'D', 'E', 'F'], 'A is oldest and stays, B goes');
  assert.deepEqual(addToTray(full, 'F', 'E'), ['B', 'C', 'D', 'E', 'F']);
  assert.deepEqual(addToTray(full, 'F', null), ['B', 'C', 'D', 'E', 'F']);
  assert.deepEqual(addToTray(full, 'A', 'A'), ['B', 'C', 'D', 'E', 'A'], 'rolling the picked idea again keeps it once');
});

test('any run of rolls leaves at most five, newest last, with the picked roll still in', () => {
  const rng = rngFromString('tray-run');
  let tray: string[] = [];
  let keep: string | null = null;
  for (let i = 0; i < 500; i++) {
    const code = `C${Math.floor(rng() * 12)}`;
    const next = addToTray(tray, code, keep);
    assert.ok(next.length <= TRAY_SIZE);
    assert.equal(next[next.length - 1], code);
    assert.equal(new Set(next).size, next.length, 'no code twice');
    if (keep !== null) assert.ok(next.includes(keep));
    if (i % 7 === 0) keep = next[Math.floor(rng() * next.length)];
    tray = next;
  }
});

test('the day is the UTC date', () => {
  assert.equal(utcDay(noon), '2026-12-03');
  assert.equal(utcDay(Date.UTC(2026, 11, 3, 23, 59, 59, 999)), '2026-12-03');
  assert.equal(utcDay(Date.UTC(2026, 11, 4, 0, 0, 0, 0)), '2026-12-04');
});

test('every code the deck deals has the shape the beacon route accepts', () => {
  const rng = rngFromString('codes');
  let n = 0;
  for (let i = 0; i < 300; i++) {
    const r = engine.roll({ ...DEFAULT_SETTINGS }, {}, emptyRecent(), rng);
    if (!r.ok) continue;
    assert.match(engine.encode(r.idea), CODE_RE);
    n++;
  }
  assert.ok(n > 250);
  for (const bad of ['', 'DC-STTI-FLSN-MO', 'stti-flsn-mo', 'STTI-FLSN-M', 'STTI-FLSN-MOO', 'STTI FLSN MO', '<script>']) assert.doesNotMatch(bad, CODE_RE);
});
