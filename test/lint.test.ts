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

/** Run the lint on a copy of the deck changed by `change`. */
const lintChanged = (change: (d: any) => void) => {
  const copy = JSON.parse(JSON.stringify(deck));
  change(copy);
  const file = join(mkdtempSync(join(tmpdir(), 'dc-lint-')), 'deck.json');
  writeFileSync(file, JSON.stringify(copy));
  return lint(file);
};

test('planted defect: an id with capitals or a dash fails the lint and names the card', () => {
  const r = lintChanged((d) => { d.verbs[0].id = 'Stack-Up'; });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /verb:Stack-Up: id must be lowercase letters, digits and underscores/);
});

test('a verb phrase over 12 words is a warning that names its length, not a failure', () => {
  const words = (n: number) => Array.from({ length: n }, (_, i) => `w${i}`).join(' ');
  const long = lintChanged((d) => { d.verbs[0].phrase = words(13); });
  assert.match(long.stdout + long.stderr, /the phrase is 13 words, the spec's guideline is 12/);
  assert.equal(long.status, 0, 'the deck is the owner\'s: flagged, not failed');
  const exact = lintChanged((d) => { d.verbs[0].phrase = words(12); });
  assert.doesNotMatch(exact.stdout + exact.stderr, /the phrase is 12 words/);
});

test('planted defect: a verb with no mechanics, or a world with no genres, fails the lint and names the card', () => {
  const noMechanics = lintChanged((d) => { delete d.verbs[0].mechanics; });
  assert.equal(noMechanics.status, 1);
  assert.match(noMechanics.stdout, /verb:stack: mechanics must list at least one mechanic id/);
  const noGenres = lintChanged((d) => { d.worlds[0].genres = []; });
  assert.equal(noGenres.status, 1);
  assert.match(noGenres.stdout, /world:night_bakery: genres must list at least one vibe id/);
});

test('planted defect: an affinity that names a reel id that does not exist fails the lint', () => {
  const r = lintChanged((d) => { d.worlds[0].genres = ['cosy']; });
  assert.equal(r.status, 1, 'a typo silently stops the reel steering, so it fails');
  assert.match(r.stdout, /world:night_bakery: genres names \"cosy\", which is not a vibe id/);
});

test('planted defect: a pairing with no bonus fails the lint and names the pair', () => {
  const r = lintChanged((d) => { d.synergies[0].bonus = 0; });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /synergy verb:stack \+ pressure:flood: bonus must be positive/);
});

test('the reason a pair of cards shows players is 20 to 160 characters, and the edges count', () => {
  const text = (n: number) => 'x'.repeat(n);
  const reason = (n: number) => lintChanged((d) => { d.synergies[0].reason = text(n); });
  for (const n of [19, 161]) {
    const r = reason(n);
    assert.equal(r.status, 1, `${n} characters`);
    assert.match(r.stdout, /the reason is shown to players and should be 20 to 160 characters/, `${n} characters`);
  }
  for (const n of [20, 160]) assert.equal(reason(n).status, 0, `${n} characters`);
});
