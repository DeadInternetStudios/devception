import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const lint = (deckFile: string) =>
  spawnSync(process.execPath, ['scripts/lint-deck.mjs', '--deck', deckFile], { encoding: 'utf8' });

const deckPath = 'data/deck.json';
const deck = JSON.parse(readFileSync(deckPath, 'utf8'));

test('control: the untouched deck passes the deck lint', () => {
  const r = lint(deckPath);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /0 errors/);
});

test('planted defect: deleting the needs of Gravity flips fails the lint and names the card', () => {
  const broken = JSON.parse(JSON.stringify(deck));
  const gf = broken.twists.find((t: { id: string }) => t.id === 'gravity_flip');
  assert.ok(gf.needs.includes('gravity'));
  delete gf.needs;
  const file = join(mkdtempSync(join(tmpdir(), 'dc-lint-')), 'deck.json');
  writeFileSync(file, JSON.stringify(broken));
  const r = lint(file);
  assert.equal(r.status, 1, 'the lint exits non-zero');
  assert.match(r.stdout, /FAIL\s+twist: Gravity flips \(gravity_flip\) now pairs with \d+ more verbs/);
});

test('planted defect: a card that is taken out of the deck instead of retired fails the lint', () => {
  const broken = JSON.parse(JSON.stringify(deck));
  const gone = broken.spices.pop();
  const file = join(mkdtempSync(join(tmpdir(), 'dc-lint-')), 'deck.json');
  writeFileSync(file, JSON.stringify(broken));
  const r = lint(file);
  assert.equal(r.status, 1);
  assert.match(r.stdout, new RegExp(`${gone.id} \\(${gone.code}\\) is gone from the deck`));
});
