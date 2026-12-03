// Roll audit: the rarity split, how often each card is dealt, and how many rolls repeat. Run it after any deck or tuning change.
//   node scripts/audit-rolls.mjs [rolls=6000] [--json]
// The spec expects roughly 58 / 32 / 7 / 3 (Common / Rare / Epic / Legendary) at the default Fresh setting.

import { readFileSync } from 'node:fs';
import { createEngine } from '../src/core/engine.ts';
import { rngFromString } from '../src/core/rng.ts';
import { DEFAULT_SETTINGS, SLOTS, emptyRecent } from '../src/core/types.ts';

const rolls = Number(process.argv.find((a) => /^\d+$/.test(a)) ?? 6000);
const asJson = process.argv.includes('--json');
const deck = JSON.parse(readFileSync(new URL('../data/deck.json', import.meta.url), 'utf8'));
const engine = createEngine(deck);

function run(settings, label) {
  const rng = rngFromString(`audit-${label}`);
  const recent = emptyRecent();
  const rarity = { Common: 0, Rare: 0, Epic: 0, Legendary: 0 };
  const air = Object.fromEntries(SLOTS.map((s) => [s, new Map()]));
  const codes = new Set();
  let repeats = 0;
  for (let n = 0; n < rolls; n++) {
    const r = engine.roll(settings, {}, recent, rng);
    if (!r.ok) throw new Error(`roll failed: ${r.message}`);
    const idea = r.idea;
    rarity[idea.rarity]++;
    for (const s of SLOTS) if (idea[s]) air[s].set(idea[s].id, (air[s].get(idea[s].id) ?? 0) + 1);
    const code = engine.encode(idea);
    if (codes.has(code)) repeats++;
    codes.add(code);
    for (const s of SLOTS) {
      const c = idea[s];
      if (c) recent[s].unshift(c.id);
      recent[s].length = Math.min(recent[s].length, 30);
    }
    recent.codes.unshift(code);
    recent.codes.length = Math.min(recent.codes.length, 50);
  }
  const pct = (x) => Math.round((x / rolls) * 1000) / 10;
  const split = Object.fromEntries(Object.entries(rarity).map(([k, v]) => [k, pct(v)]));
  const slots = {};
  for (const s of SLOTS) {
    const all = engine.active[s].map((c) => ({ id: c.id, share: (air[s].get(c.id) ?? 0) / rolls }));
    all.sort((a, b) => b.share - a.share);
    const even = 1 / all.length;
    slots[s] = {
      cards: all.length,
      never: all.filter((c) => c.share === 0).map((c) => c.id),
      top: all.slice(0, 3).map((c) => `${c.id} ${(c.share * 100).toFixed(1)}%`),
      bottom: all.slice(-3).map((c) => `${c.id} ${(c.share * 100).toFixed(1)}%`),
      maxVsEven: Math.round((all[0].share / even) * 10) / 10,
    };
  }
  return { label, split, repeats: pct(repeats), unique: codes.size, slots };
}

const results = [
  run({ ...DEFAULT_SETTINGS, weirdness: 'fresh' }, 'fresh-weekend'),
  run({ ...DEFAULT_SETTINGS, weirdness: 'grounded' }, 'grounded-weekend'),
  run({ ...DEFAULT_SETTINGS, weirdness: 'unhinged' }, 'unhinged-weekend'),
  run({ ...DEFAULT_SETTINGS, weirdness: 'fresh', scope: 'hour' }, 'fresh-hour'),
  run({ ...DEFAULT_SETTINGS, weirdness: 'fresh', scope: 'week' }, 'fresh-week'),
];

if (asJson) console.log(JSON.stringify(results, null, 2));
else {
  console.log(`Roll audit, ${rolls} rolls per row. Spec target at Fresh: Common 58, Rare 32, Epic 7, Legendary 3.\n`);
  for (const r of results) {
    const s = r.split;
    console.log(`${r.label.padEnd(18)} Common ${s.Common}  Rare ${s.Rare}  Epic ${s.Epic}  Legendary ${s.Legendary}   repeats ${r.repeats}%`);
  }
  console.log('\nAirtime at fresh-weekend (a share of 1 / cards would be even):');
  for (const s of SLOTS) {
    const x = results[0].slots[s];
    console.log(`  ${s.padEnd(9)} ${String(x.cards).padStart(2)} cards, busiest ${x.maxVsEven}x even; top ${x.top.join(', ')}; rarest ${x.bottom.join(', ')}${x.never.length ? `; NEVER: ${x.never.join(', ')}` : ''}`);
  }
}
