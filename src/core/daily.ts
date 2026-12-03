// The Daily for a UTC date. One function, so the page, the Worker's link preview and the tests agree on which idea it is.

import type { Engine } from './engine.ts';
import { rngFromString } from './rng.ts';
import { DAILY_SETTINGS, dailyNumber, dailySeed, dateOfDaily, utcDate } from './share.ts';
import { emptyRecent } from './types.ts';

/** The curated pick for the date when the table has one that decodes, otherwise the seeded roll. */
export function dailyCodeFor(engine: Engine, table: Record<string, string>, date: string): string {
  const curated = table[date];
  if (curated && engine.decode(curated).ok) return curated;
  const r = engine.roll(DAILY_SETTINGS, {}, emptyRecent(), rngFromString(dailySeed(date)));
  if (!r.ok) throw new Error('the deck cannot deal a daily');
  return engine.encode(r.idea);
}

/** The number a `/daily/N` link points at: N when it is a day that has started, otherwise today's. */
export function dailyForLink(n: number | null, now: number): { n: number; date: string } {
  const today = utcDate(now);
  if (n !== null && Number.isInteger(n) && n >= 1 && dateOfDaily(n) <= today) return { n, date: dateOfDaily(n) };
  return { n: dailyNumber(today), date: today };
}
