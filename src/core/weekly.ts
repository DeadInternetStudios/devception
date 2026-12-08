import type { Engine } from './engine.ts';
import { rngFromString } from './rng.ts';
import { WEEKLY_SETTINGS, weeklySeed } from './share.ts';
import { emptyRecent } from './types.ts';

/** The Weekly for the ISO week that holds the UTC date: one seeded roll with fixed settings, the same for everyone that week. */
export function weeklyCodeFor(engine: Engine, date: string): string {
  const r = engine.roll(WEEKLY_SETTINGS, {}, emptyRecent(), rngFromString(weeklySeed(date)));
  if (!r.ok) throw new Error('the deck cannot deal a weekly');
  return engine.encode(r.idea);
}
