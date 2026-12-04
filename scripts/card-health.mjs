// Card health, from the anonymous counters. The spec's formula:
//   health = 1.0 * copyRate + 0.5 * lockRate - 0.5 * fastRejectRate - 0.3 * slotRerollRate
// The site collects prompt copies, shares and posts (with the idea code) and nothing else. A roll happens in the browser and
// is never sent, so there are no impressions to divide by: a copy RATE cannot be worked out from live data, and locks, fast
// rejects and slot rerolls are not collected either. With no "roll" rows this script ranks cards by how often their ideas were
// copied, and says that it is a count and not a rate. Given "roll" rows (impressions, from any source) it scores a card with
// at least 200 impressions by its copy rate alone.
//
// Export the counts from Workers Analytics Engine (one row per kind and idea code), then:
//   node scripts/card-health.mjs counts.json
// counts.json: [{ "kind": "copy", "code": "STTI-FLSN-MO", "n": 4 }, ...]  (plus "roll" rows when you have impressions)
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

/** Cards ranked by the copies of the ideas they were part of, most first. A count, not a rate: it needs no impressions. */
export function copyRanking(rows, decode) {
  const copies = new Map();
  for (const { kind, code, n } of rows) {
    if (kind !== 'copy') continue;
    const idea = decode(code);
    if (!idea) continue;
    for (const slot of SLOTS) {
      if (!idea[slot]) continue;
      const k = `${slot}:${idea[slot].id}`;
      copies.set(k, (copies.get(k) ?? 0) + n);
    }
  }
  return [...copies].map(([card, n]) => ({ card, copies: n })).sort((a, b) => b.copies - a.copies || a.card.localeCompare(b.card));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const file = process.argv[2];
  if (!file) { console.error('usage: node scripts/card-health.mjs counts.json'); process.exit(2); }
  const deck = JSON.parse(readFileSync(new URL('../data/deck.json', import.meta.url), 'utf8'));
  const engine = createEngine(deck);
  const rows = JSON.parse(readFileSync(file, 'utf8'));
  const decode = (code) => { const d = engine.decode(code); return d.ok ? d.idea : null; };
  const all = cardHealth(rows, decode);
  if (!all.some((c) => c.impressions > 0)) {
    // The live site sends no roll counts, so this is the normal case.
    console.log('No "roll" rows, so there are no impressions and no card can be scored as a rate.');
    console.log('The site never sends rolls, and locks, fast rejects and slot rerolls are not collected either.\n');
    console.log('Cards by copies of their ideas (a count, not a rate; common cards are copied more simply because they are dealt more):');
    for (const c of copyRanking(rows, decode).slice(0, 15)) console.log(`  ${c.card.padEnd(28)} ${c.copies} copies`);
    process.exit(0);
  }
  const scored = all.filter((c) => c.scored).sort((a, b) => a.health - b.health);
  console.log(`${all.length} cards seen, ${scored.length} with at least ${MIN_IMPRESSIONS} impressions.`);
  console.log('Locks, fast rejects and slot rerolls are not collected, so health is the copy rate alone.\n');
  const cut = Math.max(1, Math.floor(scored.length * 0.1));
  console.log(`Bottom ${cut} (the 10% to rewrite or retire):`);
  for (const c of scored.slice(0, cut)) console.log(`  ${c.card.padEnd(28)} health ${c.health.toFixed(3)}  (${c.copies} copies / ${c.impressions} impressions)`);
  console.log('\nTop 5:');
  for (const c of scored.slice(-5).reverse()) console.log(`  ${c.card.padEnd(28)} health ${c.health.toFixed(3)}  (${c.copies} copies / ${c.impressions} impressions)`);
}
