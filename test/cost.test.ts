import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
// @ts-expect-error a plain .mjs script with no types
import { fitsFree, freeCeiling, model, monthly, worstMillion } from '../scripts/cost.mjs';

const near = (a: number, b: number, what: string) => assert.ok(Math.abs(a - b) < 1e-6, `${what}: ${a} is not ${b}`);

test('the traffic model, worked by hand for 1,000 visitors', () => {
  const m = model({ visitors: 1000 });
  assert.equal(m.links, 100); // 10% arrive by a shared link
  assert.equal(m.og, 50); // half of those links are unfurled by a chat app
  assert.equal(m.beacons, 300);
  assert.equal(m.worker, 100 + 50 + 300);
  near(m.cpuMs, 100 * 1.2 + 50 * 4 + 300 * 0.2, 'CPU');
  assert.equal(m.ae, 300);
  assert.equal('rolls' in m, false, 'rolling is in the browser and is not in the model');
});

test('reading and rolling cost nothing: with no links and no beacons the Worker is never asked', () => {
  const m = model({ visitors: 10_000_000, linkShare: 0, beaconsPerVisitor: 0 });
  assert.equal(m.worker, 0);
  assert.equal(m.cpuMs, 0);
  assert.equal(monthly(m).total, 5, 'just the plan');
});

test('a hundred thousand visitors a day is over the free plan and still just the five dollars', () => {
  const m = model({ visitors: 100_000 });
  assert.equal(m.worker, 45_000);
  assert.equal(fitsFree(m), true, '45,000 Worker requests a day is under 100,000');
  const c = monthly(m);
  assert.equal(c.workers, 0, '1.35 million Worker requests a month is under the 10 million included');
  assert.equal(c.cpu, 0);
  assert.equal(c.total, 5);
});

test('a million visitors a day costs $6.05, and ten million costs $44.18', () => {
  const one = monthly(model({ visitors: 1_000_000 }));
  near(one.workers, (450_000 * 30 - 10e6) / 1e6 * 0.30, 'Worker');
  assert.equal(one.cpu, 0, '11.4 million CPU milliseconds is under the 30 million included');
  near(one.total, 6.05, 'total at a million');
  const ten = monthly(model({ visitors: 10_000_000 }));
  near(ten.workers, 37.5, 'Worker at ten million');
  near(ten.cpu, (3_800_000 * 30 - 30e6) / 1e6 * 0.02, 'CPU at ten million');
  near(ten.total, 44.18, 'total at ten million');
});

test('the free plan ceiling is where its Worker request limit gives out, and it is a real boundary', () => {
  const ceiling = freeCeiling() as number;
  assert.ok(ceiling > 200_000 && ceiling < 240_000, `ceiling ${ceiling}`);
  assert.equal(fitsFree(model({ visitors: ceiling })), true);
  assert.equal(fitsFree(model({ visitors: ceiling + 1000 })), false);
});

test('the free plan holds only while both of its limits hold, and a limit met exactly still holds', () => {
  const edge = { worker: 100_000, ae: 100_000 };
  assert.equal(fitsFree(edge), true);
  for (const k of Object.keys(edge)) assert.equal(fitsFree({ ...edge, [k]: 100_001 }), false, k);
});

test('a million abusive requests for fresh preview pictures cost under forty cents, and a slower picture costs more', () => {
  const w = worstMillion();
  near(w.worker, 0.30, 'Worker');
  near(w.cpu, 0.08, 'CPU, 4 ms each');
  near(w.total, 0.38, 'total');
  assert.ok(worstMillion({ ogMs: 23 }).total > w.total);
});

test('the command line prints the table, and takes one number of visitors', () => {
  const run = (...args: string[]) => spawnSync(process.execPath, ['scripts/cost.mjs', ...args], { encoding: 'utf8' });
  const table = run();
  assert.equal(table.status, 0, table.stderr);
  assert.match(table.stdout, /visitors\/day/);
  assert.match(table.stdout, /1,000,000 .*\$6\.05/);
  assert.match(table.stdout, /10,000,000 .*\$44\.18/);
  assert.match(table.stdout, /at most \$0\.38/);
  const one = run('1000');
  const rows = one.stdout.split('\n');
  assert.match(rows[1], /^\s+1,000\s+450\s+380\s+yes\s+\$5\.00/, 'one row, for 1,000 visitors');
  assert.doesNotMatch(one.stdout, /10,000/, 'a number of visitors replaces the table');
});
