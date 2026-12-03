// Curates the Daily. For each date it rolls 60 candidates with the Daily's fixed settings (1 hour, Fresh, spice on),
// keeps the ones that read cleanly, avoids a verb or world used in the last six days, and picks the highest spark.
// Legendary is allowed one day in seven, so it stays a hook.
// The result is data/daily.json, date -> idea code. Delete a line and the seeded roll is the fallback; edit a line to override a day.
//   node scripts/make-daily.mjs [days=400] [startDate=2026-12-03]

import { readFileSync, writeFileSync } from 'node:fs';
import { createEngine } from '../src/core/engine.ts';
import { rngFromString } from '../src/core/rng.ts';
import { emptyRecent } from '../src/core/types.ts';
import { DAILY_SETTINGS, DAILY_ONE, dailySeed } from '../src/core/share.ts';
import { makePitch } from '../src/core/pitch.ts';
import { lintText } from '../src/core/text.ts';

const days = Number(process.argv.find((a) => /^\d+$/.test(a)) ?? 400);
const start = process.argv.find((a) => /^\d{4}-\d{2}-\d{2}$/.test(a)) ?? DAILY_ONE;
const deck = JSON.parse(readFileSync(new URL('../data/deck.json', import.meta.url), 'utf8'));
const engine = createEngine(deck);
const outPath = new URL('../data/daily.json', import.meta.url);

let old = {};
try { old = JSON.parse(readFileSync(outPath, 'utf8')); } catch { /* first run */ }

const addDays = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const recentVerbs = [];
const recentWorlds = [];
const out = {};
const tally = { Rare: 0, Epic: 0, Legendary: 0, Common: 0 };

for (let d = 0; d < days; d++) {
  const date = addDays(start, d);
  if (old[date]) {
    // A day that is already curated stays as it is. The owner may have edited it by hand.
    out[date] = old[date];
    const dec = engine.decode(old[date]);
    if (dec.ok) { recentVerbs.unshift(dec.idea.verb.id); recentWorlds.unshift(dec.idea.world.id); }
    continue;
  }
  let best = null;
  for (let i = 0; i < 60; i++) {
    const r = engine.roll(DAILY_SETTINGS, {}, emptyRecent(), rngFromString(`${dailySeed(date)}#${i}`));
    if (!r.ok) continue;
    const idea = r.idea;
    if (recentVerbs.slice(0, 6).includes(idea.verb.id) || recentWorlds.slice(0, 6).includes(idea.world.id)) continue;
    const p = makePitch(engine, idea, { stack: 'html', promptType: 'agent', goal: 'practice' });
    const text = [p.title, p.logline, p.tension, p.clicks, ...p.howItPlays, p.prompt].join('\n');
    if (lintText(text).length) continue;
    // Legendary is a hook only while it is rare, so it is allowed one day in seven (and on day one). Other days cap at Epic.
    if (p.rarity === 'Legendary' && d % 7 !== 0) continue;
    const rank = (p.rarity === 'Common' ? -100 : 0) + idea.spark * 10 + r.idea.score;
    if (!best || rank > best.rank) best = { rank, idea, p };
  }
  if (!best) throw new Error(`no candidate for ${date}`);
  out[date] = best.p.code;
  tally[best.p.rarity]++;
  recentVerbs.unshift(best.idea.verb.id);
  recentWorlds.unshift(best.idea.world.id);
}

writeFileSync(outPath, `${JSON.stringify(out, null, 1)}\n`);
console.log(`Wrote ${Object.keys(out).length} days from ${start}: ${Object.entries(tally).map(([k, v]) => `${k} ${v}`).join(', ')}`);
