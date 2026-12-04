// The Daily for a UTC date. One function, so the page, the Worker's link preview and the tests agree on which idea it is.

import type { Engine } from './engine.ts';
import { rngFromString } from './rng.ts';
import { DAILY_SETTINGS, WEEKLY_SETTINGS, dailyNumber, dailySeed, dateOfDaily, utcDate, weeklySeed } from './share.ts';
import { emptyRecent } from './types.ts';

/** The curated pick for the date when the table has one that decodes, otherwise the seeded roll. */
export function dailyCodeFor(engine: Engine, table: Record<string, string>, date: string): string {
  const curated = table[date];
  if (curated && engine.decode(curated).ok) return curated;
  const r = engine.roll(DAILY_SETTINGS, {}, emptyRecent(), rngFromString(dailySeed(date)));
  if (!r.ok) throw new Error('the deck cannot deal a daily');
  return engine.encode(r.idea);
}

/** The Weekly for the ISO week that holds the UTC date: one seeded roll with fixed settings, the same for everyone that week. */
export function weeklyCodeFor(engine: Engine, date: string): string {
  const r = engine.roll(WEEKLY_SETTINGS, {}, emptyRecent(), rngFromString(weeklySeed(date)));
  if (!r.ok) throw new Error('the deck cannot deal a weekly');
  return engine.encode(r.idea);
}

/**
 * The number a `/daily/N` link points at: N when it is a day that has started, otherwise today's. Numbers are compared as numbers,
 * so a huge N never builds a date. A clock before the launch day counts as the launch day, because there is no Daily #0.
 */
export function dailyForLink(n: number | null, now: number): { n: number; date: string } {
  const today = Math.max(1, dailyNumber(utcDate(now)));
  const day = n !== null && Number.isInteger(n) && n >= 1 && n <= today ? n : today;
  return { n: day, date: dateOfDaily(day) };
}
