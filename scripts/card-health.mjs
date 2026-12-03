// Card health, from the anonymous counters. The spec's formula, with what v1 collects:
//   health = 1.0 * copyRate + 0.5 * lockRate - 0.5 * fastRejectRate - 0.3 * slotRerollRate
// v1 records rolls (by the Worker, with the idea code) and prompt copies, shares and posts (with the code), and nothing
// about locks, fast rejects or slot rerolls, so those three rates are 0 here and the score is the copy rate alone.
// It says so in the output. A card needs at least 200 impressions to be scored.
//
// Export the counts from Workers Analytics Engine (one row per kind and idea code), then:
//   node scripts/card-health.mjs counts.json
// counts.json: [{ "kind": "roll", "code": "STTI-FLSN-MO", "n": 12 }, { "kind": "copy", "code": "STTI-FLSN-MO", "n": 4 }, ...]
// The query that produces it:
//   SELECT blob1 AS kind, blob2 AS code, SUM(_sample_interval) AS n FROM devception GROUP BY kind, code

import { readFileSync } from 'node:fs';
import { createEngine } from '../src/core/engine.ts';
import { SLOTS } from '../src/core/types.ts';

export const MIN_IMPRESSIONS = 200;
export const WEIGHTS = { copy: 1.0, lock: 0.5, fastReject: -0.5, slotReroll: -0.3 };

/** Per card: impressions and copies from rows of { kind, code, n }, and the score. `decode` maps a code to its five cards. */
export function cardHealth(rows, decode, minImpressions = MIN_IMPRESSIONS) {
  const cards = new Map();
  const get = (slot, id) => {
    const k = `${slot}:${id}`;
    if (!cards.has(k)) cards.set(k, { card: k, impressions: 0, copies: 0 });
    return cards.get(k);
  };
  for (const { kind, code, n } of rows) {
    if (kind !== 'roll' && kind !== 'copy') continue;
    const idea = decode(code);
    if (!idea) continue;
    for (const slot of SLOTS) {
      if (!idea[slot]) continue;
      const c = get(slot, idea[slot].id);
      if (kind === 'roll') c.impressions += n;
      else c.copies += n;
    }
  }
  return [...cards.values()].map((c) => {
    const copyRate = c.impressions ? c.copies / c.impressions : 0;
    return { ...c, copyRate, health: WEIGHTS.copy * copyRate, scored: c.impressions >= minImpressions };
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const file = process.argv[2];
  if (!file) { console.error('usage: node scripts/card-health.mjs counts.json'); process.exit(2); }
  const deck = JSON.parse(readFileSync(new URL('../data/deck.json', import.meta.url), 'utf8'));
  const engine = createEngine(deck);
  const rows = JSON.parse(readFileSync(file, 'utf8'));
  const decode = (code) => { const d = engine.decode(code); return d.ok ? d.idea : null; };
  const all = cardHealth(rows, decode);
  const scored = all.filter((c) => c.scored).sort((a, b) => a.health - b.health);
  console.log(`${all.length} cards seen, ${scored.length} with at least ${MIN_IMPRESSIONS} impressions.`);
  console.log('Locks, fast rejects and slot rerolls are not collected in v1, so health is the copy rate alone.\n');
  const cut = Math.max(1, Math.floor(scored.length * 0.1));
  console.log(`Bottom ${cut} (the 10% to rewrite or retire):`);
  for (const c of scored.slice(0, cut)) console.log(`  ${c.card.padEnd(28)} health ${c.health.toFixed(3)}  (${c.copies} copies / ${c.impressions} impressions)`);
  console.log('\nTop 5:');
  for (const c of scored.slice(-5).reverse()) console.log(`  ${c.card.padEnd(28)} health ${c.health.toFixed(3)}  (${c.copies} copies / ${c.impressions} impressions)`);
}
