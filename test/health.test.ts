import { test } from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error a plain .mjs script with no types; the function is the point of the test
import { MIN_IMPRESSIONS, cardHealth, copyRanking } from '../scripts/card-health.mjs';

// A hand-worked table. Two ideas share the verb "stack"; the rest of each idea is distinct.
const ideas: Record<string, Record<string, { id: string }>> = {
  A: { verb: { id: 'stack' }, twist: { id: 'mirror' } },
  B: { verb: { id: 'stack' }, twist: { id: 'ever_faster' } },
  C: { verb: { id: 'sling' } },
};
const decode = (code: string) => ideas[code] ?? null;
type Row = { kind: string; code: string; n: number };
const rows: Row[] = [
  { kind: 'roll', code: 'A', n: 300 }, { kind: 'copy', code: 'A', n: 60 },
  { kind: 'roll', code: 'B', n: 100 }, { kind: 'copy', code: 'B', n: 10 },
  { kind: 'roll', code: 'C', n: 150 }, { kind: 'copy', code: 'C', n: 90 },
  { kind: 'share', code: 'A', n: 999 }, // not an impression or a copy
  { kind: 'roll', code: 'NOPE', n: 999 }, // not a code of this deck
];

test('health is the copy rate per card: copies over impressions, credited to each card of the idea', () => {
  const out = cardHealth(rows, decode) as { card: string; impressions: number; copies: number; copyRate: number; health: number; scored: boolean }[];
  const by = Object.fromEntries(out.map((c) => [c.card, c]));
  assert.equal(by['verb:stack'].impressions, 400);
  assert.equal(by['verb:stack'].copies, 70);
  assert.equal(by['verb:stack'].health, 70 / 400);
  assert.equal(by['twist:mirror'].health, 60 / 300);
  assert.equal(by['twist:ever_faster'].health, 10 / 100);
  assert.equal(by['verb:sling'].health, 90 / 150);
  assert.equal(out.length, 4, 'shares and unknown codes add no cards');
});

test('a card needs 200 impressions to be scored', () => {
  assert.equal(MIN_IMPRESSIONS, 200);
  const out = cardHealth(rows, decode) as { card: string; scored: boolean }[];
  const scored = Object.fromEntries(out.map((c) => [c.card, c.scored]));
  assert.deepEqual(scored, { 'verb:stack': true, 'twist:mirror': true, 'twist:ever_faster': false, 'verb:sling': false });
  assert.equal((cardHealth(rows, decode, 100) as { scored: boolean }[]).filter((c) => c.scored).length, 4);
});

test('no rows, no cards, no division by zero', () => {
  assert.deepEqual(cardHealth([], decode), []);
  const out = cardHealth([{ kind: 'copy', code: 'A', n: 5 }], decode) as { copyRate: number; health: number }[];
  assert.ok(out.every((c) => c.copyRate === 0 && c.health === 0));
});

test('with no roll counts, which is what the live site sends, cards are ranked by copies and that is a count, not a rate', () => {
  const copiesOnly = rows.filter((r) => r.kind === 'copy' || r.kind === 'share');
  assert.ok((cardHealth(copiesOnly, decode) as { impressions: number }[]).every((c) => c.impressions === 0), 'nothing to divide by');
  const ranked = copyRanking(copiesOnly, decode) as { card: string; copies: number }[];
  assert.deepEqual(ranked, [
    { card: 'verb:sling', copies: 90 },
    { card: 'verb:stack', copies: 70 },
    { card: 'twist:mirror', copies: 60 },
    { card: 'twist:ever_faster', copies: 10 },
  ]);
  assert.deepEqual(copyRanking([], decode), []);
  assert.deepEqual(copyRanking([{ kind: 'copy', code: 'NOPE', n: 5 }], decode), []);
});
