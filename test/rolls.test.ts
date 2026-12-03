import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CODE_RE, ROLLS_PER_DAY, mergeTray, nextResetMs, take, untilReset, utcDay } from '../src/core/rolls.ts';
import type { RollState } from '../src/core/rolls.ts';
import { counterName, networkOf } from '../worker/network.ts';
import { engine } from './helpers.ts';
import { rngFromString } from '../src/core/rng.ts';
import { DEFAULT_SETTINGS, emptyRecent } from '../src/core/types.ts';

const noon = Date.UTC(2026, 11, 3, 12, 0, 0);
const DAY = '2026-12-03';

test('take counts five rolls, refuses the sixth and never changes the list when it refuses', () => {
  let state: RollState | null = null;
  for (let i = 1; i <= ROLLS_PER_DAY; i++) {
    const r = take(state, DAY, `AAAA-BBBB-C${i}`, `req-${i}`);
    assert.equal(r.result, 'ok');
    assert.equal(r.state.c.length, i);
    state = r.state;
  }
  const six = take(state, DAY, 'AAAA-BBBB-C9', 'req-6');
  assert.equal(six.result, 'limit');
  assert.deepEqual(six.state.c, state!.c);
  assert.equal(ROLLS_PER_DAY, 5);
});

test('take does not mutate what it was given', () => {
  const before: RollState = { d: DAY, c: ['AAAA-BBBB-CC'], n: 'x' };
  const snapshot = JSON.stringify(before);
  take(before, DAY, 'AAAA-BBBB-DD', 'y');
  assert.equal(JSON.stringify(before), snapshot);
});

test('the same request id is answered again and not counted twice', () => {
  const a = take(null, DAY, 'AAAA-BBBB-CC', 'same-id-1');
  const b = take(a.state, DAY, 'AAAA-BBBB-CC', 'same-id-1');
  assert.equal(b.result, 'again');
  assert.equal(b.state.c.length, 1);
  const c = take(b.state, DAY, 'AAAA-BBBB-DD', 'other-id-2');
  assert.equal(c.result, 'ok');
  assert.equal(c.state.c.length, 2);
});

test('a new UTC day starts empty, even after a full day', () => {
  let state: RollState | null = null;
  for (let i = 0; i < ROLLS_PER_DAY; i++) state = take(state, DAY, 'AAAA-BBBB-CC', `r${i}`).state;
  assert.equal(take(state, DAY, 'AAAA-BBBB-CC', 'late').result, 'limit');
  const next = take(state, '2026-12-04', 'AAAA-BBBB-CC', 'morning');
  assert.equal(next.result, 'ok');
  assert.equal(next.state.d, '2026-12-04');
  assert.deepEqual(next.state.c, ['AAAA-BBBB-CC']);
});

test('the day and the reset time are UTC', () => {
  assert.equal(utcDay(noon), DAY);
  assert.equal(utcDay(Date.UTC(2026, 11, 3, 23, 59, 59, 999)), DAY);
  assert.equal(utcDay(Date.UTC(2026, 11, 4, 0, 0, 0, 0)), '2026-12-04');
  assert.equal(nextResetMs(noon), Date.UTC(2026, 11, 4));
  assert.equal(nextResetMs(Date.UTC(2026, 11, 31, 23, 0)), Date.UTC(2027, 0, 1));
  assert.equal(untilReset(noon), '12 h 0 m');
  assert.equal(untilReset(Date.UTC(2026, 11, 3, 23, 31, 10)), '29 m');
  assert.equal(untilReset(Date.UTC(2026, 11, 3, 23, 59, 59)), '1 m');
});

test('mergeTray puts the server first, adds only what this browser alone knows, and keeps at most five', () => {
  assert.deepEqual(mergeTray([], ['A', 'B']), ['A', 'B']);
  assert.deepEqual(mergeTray(['A', 'B'], ['A', 'B', 'C'], 'C'), ['A', 'B', 'C']);
  assert.deepEqual(mergeTray(['X'], ['A', 'B']), ['A', 'B', 'X']);
  const crowded = mergeTray(['L1', 'L2', 'L3'], ['S1', 'S2', 'S3', 'NEW'], 'NEW');
  assert.equal(crowded.length, 5);
  assert.ok(crowded.includes('NEW'));
  assert.deepEqual(crowded, ['S3', 'NEW', 'L1', 'L2', 'L3'], 'the oldest of the server list go first, the new roll never does');
});

test('every code the deck deals is accepted by the Worker\'s code check', () => {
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

test('one network is one IPv4 address or one IPv6 /64', () => {
  assert.equal(networkOf('203.0.113.7'), '203.0.113.7');
  assert.equal(networkOf('::ffff:203.0.113.7'), '203.0.113.7');
  assert.equal(networkOf('2001:db8:1:2:3:4:5:6'), '2001:0db8:0001:0002/64');
  assert.equal(networkOf('2001:db8:1:2::9'), '2001:0db8:0001:0002/64');
  assert.equal(networkOf('2001:DB8:1:2:ffff:ffff:ffff:ffff'), '2001:0db8:0001:0002/64');
  assert.equal(networkOf('2001:db8::1'), '2001:0db8:0000:0000/64');
  assert.equal(networkOf('fe80::1%en0'), 'fe80:0000:0000:0000/64');
  assert.equal(networkOf('::1'), '0000:0000:0000:0000/64');
  assert.equal(networkOf('not an address:'), 'not an address:');
});

test('addresses in the same /64 share a counter, others do not, and the name hides the address', async () => {
  const a = await counterName('2001:db8:1:2:aaaa:bbbb:cccc:dddd');
  const b = await counterName('2001:db8:1:2::1');
  const c = await counterName('2001:db8:1:3::1');
  assert.equal(a, b);
  assert.notEqual(a, c);
  assert.notEqual(await counterName('203.0.113.7'), await counterName('203.0.113.8'));
  assert.match(a, /^[0-9a-f]{32}$/);
  assert.ok(!a.includes('2001'));
});

test('a request with no id is never taken for a retry of the one before it', () => {
  const a = take(null, DAY, 'AAAA-BBBB-CC', '');
  const b = take(a.state, DAY, 'AAAA-BBBB-DD', '');
  assert.equal(a.result, 'ok');
  assert.equal(b.result, 'ok');
  assert.deepEqual(b.state.c, ['AAAA-BBBB-CC', 'AAAA-BBBB-DD']);
});

test('an address with two :: is not an address, so it stays as it was sent and shares no counter with a real one', async () => {
  assert.equal(networkOf('2001::db8::1'), '2001::db8::1');
  assert.notEqual(await counterName('2001::db8::1'), await counterName('2001:0:0:0::1'));
});
