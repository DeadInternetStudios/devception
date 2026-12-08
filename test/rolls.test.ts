import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CODE_RE, TRAY_SIZE, addToTray } from '../src/core/rolls.ts';
import { engine } from './helpers.ts';
import { rngFromString } from '../src/core/rng.ts';
import { DEFAULT_SETTINGS, emptyRecent } from '../src/core/types.ts';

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

test('any run of rolls leaves at most five, newest last', () => {
  const rng = rngFromString('tray-run');
  let tray: string[] = [];
  for (let i = 0; i < 500; i++) {
    const code = `C${Math.floor(rng() * 12)}`;
    const next = addToTray(tray, code);
    assert.ok(next.length <= TRAY_SIZE);
    assert.equal(next[next.length - 1], code);
    assert.equal(new Set(next).size, next.length, 'no code twice');
    tray = next;
  }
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
