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
import { MECHANICS } from '../src/core/genremix.ts';

// One seed per deal: the audit's point is that no setting courses the pair, not how many times it says no.
const audit = auditPairs(deck, engine, ALL_DEALS, 1);

test('the engine refuses every pair the table calls a disagreement', () => {
  assert.deepEqual(audit.failures, [], audit.failures.join('\n'));
});

test('the deck declares no clash that can never fire', () => {
  assert.deepEqual(audit.dead, [], audit.dead.join('\n'));
});


// A genre line is read next to a pressure that always has a way to lose. A line that promises the opposite is a
// contradiction no card pair can catch, and the Walking sim line shipped one ("there is no fail state") until it was
// found by hand: every one of the 18 pressures ends the run.
test('no genre promises a fail state the machine always deals', () => {
  assert.ok(deck.pressures.every((p) => (p.lose ?? '').length > 0), 'every pressure should say how the run ends');
  for (const m of MECHANICS) {
    assert.doesNotMatch(m.line, /no fail state|never lose|cannot lose/i, m.id + ' promises something every pressure breaks');
  }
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
