#!/usr/bin/env node
// Does every roll make sense? The part that can be answered, and the part that cannot.
//
// The engine's rules are declarations in data/deck.json (needs, avoid, needsInput, clashes), and it applies them to
// every deal. So "the machine never deals an idea its own rules forbid" holds by construction. What the deck cannot see
// is two cards that are individually fine and impossible together: "everything happens on one screen, no scrolling"
// and "the screen scrolls on its own". Those are written down, by hand, in src/core/coherence.ts; this prints the audit
// that test/coherence.test.ts also asserts, so npm run check fails on a new contradiction before a deploy can.
//
//   node scripts/coherence.mjs              the audit, quick (3 seeds per pair per setting)
//   node scripts/coherence.mjs --deep       more seeds; run it after touching the deck or the table
//   node scripts/coherence.mjs --sample 8   print eight real rolls for a human to read, the part no script can judge
//
// Exit code 1 on a failure or on a rule that can never fire, so it can gate a deploy.

import { readFileSync } from 'node:fs';
import { createEngine } from '../src/core/engine.ts';
import { ALL_DEALS, DISAGREEMENTS, auditPairs } from '../src/core/coherence.ts';
import { DEFAULT_SETTINGS, emptyRecent } from '../src/core/types.ts';
import { rngFromString } from '../src/core/rng.ts';

const deck = JSON.parse(readFileSync(new URL('../data/deck.json', import.meta.url), 'utf8'));
const engine = createEngine(deck);
const flag = (name) => { const i = process.argv.indexOf(name); return i > -1 ? process.argv[i + 1] : undefined; };
const deep = process.argv.includes('--deep');
const sample = Number(flag('--sample') ?? 0);
const perSetting = deep ? 12 : 3;

const audit = auditPairs(deck, engine, ALL_DEALS, perSetting);

// The sample: a human reads these. Nothing below can tell whether a game is worth making, only whether it is a game.
if (sample > 0) {
  const settings = { ...DEFAULT_SETTINGS, spice: true };
  for (let i = 0; i < sample; i++) {
    const r = engine.roll(settings, {}, emptyRecent(), rngFromString('sample-' + i));
    if (!r.ok) { console.log('(no idea)', r.message); continue; }
    const idea = r.idea;
    const rest = idea.spice ? ' + ' + idea.spice.name : '';
    console.log('');
    console.log(idea.rarity + ' - ' + idea.verb.name + ' + ' + idea.twist.name + ' + ' + idea.pressure.name + ' + ' + idea.world.name + rest);
    console.log('  ' + idea.verb.phrase + '; ' + idea.twist.clause + '.');
    console.log('  ' + idea.pressure.line + ' ' + idea.world.hero);
  }
  console.log('');
}

for (const n of audit.notes) console.log('note  ' + n);
for (const d of audit.dead) console.log('dead  ' + d);
for (const f of audit.failures) console.log('FAIL  ' + f);
const pairs = new Set(DISAGREEMENTS.map((d) => [d.a, d.b].sort().join('+')));
const verdict = audit.failures.length || audit.dead.length ? 'FAILED' : 'ok';
console.log(verdict + ': ' + pairs.size + ' disagreements, up to ' + (ALL_DEALS.length * perSetting) + ' locked rolls each, ' + audit.failures.length + ' failures, ' + audit.dead.length + ' dead rules');
process.exit(audit.failures.length || audit.dead.length ? 1 : 0);
