import { createEngine } from './engine.ts';
import type { Engine } from './engine.ts';
import { rngFromString } from './rng.ts';
import { WEEKLY_SETTINGS, weeklySeed } from './links.ts';
import { emptyRecent } from './types.ts';

// Skipping an invalid candidate also skips its scoring draw, shifting every later random pick.
// Replay the published sampler for Weeklies only. A newly disallowed result gets a fresh deal
// from the current deck using that same week's seed. Normal deals always use the full rules.
const laterClashes = new Set([
  'spice:no_killing|twist:wrecking_ball',
  'spice:ten_levels|twist:loop_30',
  'spice:ten_levels|twist:rule_shift',
]);
const samplers = new WeakMap<Engine, Engine>();

function weeklySampler(engine: Engine): Engine {
  const cached = samplers.get(engine);
  if (cached) return cached;
  const deck = engine.deck;
  if (!deck) return engine;
  const clashes = deck.clashes.filter((pair) => !laterClashes.has(pair.join('|')));
  const sampler = clashes.length === deck.clashes.length ? engine : createEngine({ ...deck, clashes });
  samplers.set(engine, sampler);
  return sampler;
}

/** One seeded roll with fixed settings for everyone in the same UTC week. */
export function weeklyCodeFor(engine: Engine, date: string): string {
  const deal = (e: Engine) => e.roll(WEEKLY_SETTINGS, {}, emptyRecent(), rngFromString(weeklySeed(date)));
  const sampler = weeklySampler(engine);
  let r = deal(sampler);
  if (sampler !== engine && (!r.ok || !engine.valid(r.idea, WEEKLY_SETTINGS))) r = deal(engine);
  if (!r.ok) throw new Error('the deck cannot deal a weekly');
  return engine.encode(r.idea);
}
