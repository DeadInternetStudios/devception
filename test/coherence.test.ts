// Is this roll allowed to exist? The deck's rules answer that for anything it declares. These tests answer it for the
// disagreements that had to be written down by hand, because no rule could see them: a timer that never stops and a
// world whose clock only runs while you move are two true cards and one impossible game.
//
// The table lives in src/core/coherence.ts, the audit code behind it is shared with scripts/coherence.mjs, and this file
// is what makes npm run check fail before a contradiction can reach the site.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deck, engine } from './helpers.ts';
import { ALL_DEALS, DISAGREEMENTS, auditPairs } from '../src/core/coherence.ts';

// One seed per deal: the audit's point is that no setting courses the pair, not how many times it says no.
const audit = auditPairs(deck, engine, ALL_DEALS, 1);

test('the engine refuses every pair the table calls a disagreement', () => {
  assert.deepEqual(audit.failures, [], audit.failures.join('\n'));
});

test('the deck declares no clash that can never fire', () => {
  assert.deepEqual(audit.dead, [], audit.dead.join('\n'));
});

test('every disagreement names two cards and quotes both of them', () => {
  assert.ok(DISAGREEMENTS.length >= 8, 'the table is the record of what the deck cannot see; do not empty it');
  for (const d of DISAGREEMENTS) {
    assert.notEqual(d.a, d.b);
    assert.match(d.a, /^(verb|twist|pressure|world|spice):/, d.a + ' is not a card reference');
    assert.match(d.b, /^(verb|twist|pressure|world|spice):/, d.b + ' is not a card reference');
    assert.ok(d.quoteA.length >= 12 && d.quoteB.length >= 12, d.a + ' + ' + d.b + ': quote the sentence, not a word');
    assert.ok(d.why.length >= 12, d.a + ' + ' + d.b + ': say what cannot both be true');
  }
});
