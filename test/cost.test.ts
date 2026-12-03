import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
// @ts-expect-error a plain .mjs script with no types
import { fitsFree, freeCeiling, model, monthly } from '../scripts/cost.mjs';

test('the traffic model, worked by hand for 1,000 visitors', () => {
  const m = model({ visitors: 1000 });
  assert.equal(m.rollers, 350); // 35% of visitors roll
  assert.equal(m.rolls, 1225); // 3.5 rolls each
  assert.equal(m.links, 100); // 10% arrive by a shared link
  assert.equal(m.og, 50); // half of those links are unfurled by a chat app
  assert.equal(m.beacons, 300);
  assert.equal(m.worker, 1225 + 100 + 50 + 300);
  assert.equal(m.doReq, 1225 + 350); // each roll plus one alarm per network
  assert.equal(m.doRows, 350 * (3.5 + 2));
});

test('reading costs nothing: a visitor who never rolls adds only the beacon and link terms', () => {
  const m = model({ visitors: 10_000, roll: 0, linkShare: 0, beaconsPerVisitor: 0 });
  assert.equal(m.worker, 0);
  assert.equal(m.doReq, 0);
  assert.equal(monthly(m).total, 5, 'just the plan');
});

test('a hundred thousand visitors a day is inside the paid plan but over the free one, and costs about five dollars sixty', () => {
  const m = model({ visitors: 100_000 });
  assert.equal(fitsFree(m), false);
  const c = monthly(m);
  assert.equal(c.workers, 0, '5.0 million Worker requests a month is under the 10 million included');
  assert.ok(Math.abs(c.doRequests - 0.55875) < 1e-9, `Durable Object requests: ${c.doRequests}`);
  assert.ok(Math.abs(c.total - 5.55875) < 1e-9, `total: ${c.total}`);
});

test('the free plan ceiling is where its tightest limit gives out, and it is a real boundary', () => {
  const ceiling = freeCeiling() as number;
  assert.ok(ceiling > 40_000 && ceiling < 60_000, `ceiling ${ceiling}`);
  assert.equal(fitsFree(model({ visitors: ceiling })), true);
  assert.equal(fitsFree(model({ visitors: ceiling + 1000 })), false);
});

test('the free plan holds only while all four of its limits hold, and a limit met exactly still holds', () => {
  const edge = { worker: 100_000, doReq: 100_000, doRows: 100_000, ae: 100_000 };
  assert.equal(fitsFree(edge), true);
  for (const k of Object.keys(edge)) assert.equal(fitsFree({ ...edge, [k]: 100_001 }), false, k);
});

test('at a million visitors a day the CPU line is 3.45 million milliseconds over the included 30 million, at two cents a million', () => {
  // rolls 1,225,000 x 0.6 ms + links 100,000 x 1.2 ms + pictures 50,000 x 4 ms + beacons 300,000 x 0.2 ms = 1,115,000 ms a day
  const m = model({ visitors: 1_000_000 });
  assert.equal(m.cpuMs, 1_115_000);
  assert.ok(Math.abs(monthly(m).cpu - (1_115_000 * 30 - 30e6) / 1e6 * 0.02) < 1e-9, `cpu: ${monthly(m).cpu}`);
  assert.ok(Math.abs(monthly(m).cpu - 0.069) < 1e-9);
});

test('the command line prints the table, and takes one number of visitors and a share who roll', () => {
  const run = (...args: string[]) => spawnSync(process.execPath, ['scripts/cost.mjs', ...args], { encoding: 'utf8' });
  const table = run();
  assert.equal(table.status, 0, table.stderr);
  assert.match(table.stdout, /visitors\/day/);
  assert.match(table.stdout, /1,000,000 .*\$31\.83/);
  const one = run('1000', '--roll=0');
  const rows = one.stdout.split('\n');
  assert.match(rows[1], /^\s+1,000\s+0\s/, 'one row, for 1,000 visitors, and nobody rolls');
  assert.doesNotMatch(one.stdout, /10,000/, 'a number of visitors replaces the table');
});
