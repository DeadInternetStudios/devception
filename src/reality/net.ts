// The gross-to-net slider's arithmetic. Reviews x a multiplier gives units, units x price gives gross, and the cuts come
// off. The 20x to 50x band and the 35x middle are the Revenue Report's; the share left after taxes, refunds and regional
// pricing is a placeholder the reader can change, because no source gives one number for everyone.

export const MULTIPLIER = { low: 20, mid: 35, high: 50 } as const;
export const VALVE_CUT = 0.3;
export const DEFAULT_OTHER_CUT = 0.2;

export interface Band { low: number; mid: number; high: number }
export interface Estimate { units: Band; gross: Band; afterValve: Band; net: Band }

const clean = (n: number, max = Infinity): number => (Number.isFinite(n) && n > 0 ? Math.min(n, max) : 0);
const cents = (n: number): number => Math.round(n * 100) / 100; // 0.7 is not exact in binary, and a total of $244,999.99999999997 would be a bug
const each = (f: (m: number) => number): Band => ({ low: cents(f(MULTIPLIER.low)), mid: cents(f(MULTIPLIER.mid)), high: cents(f(MULTIPLIER.high)) });

/** Anything that is not a positive number counts as zero, and a cut is held between 0 and 1. */
export function estimate(reviews: number, price: number, otherCut: number = DEFAULT_OTHER_CUT): Estimate {
  const r = Math.floor(clean(reviews, 10_000_000));
  const p = clean(price, 1000);
  const cut = Math.min(1, clean(otherCut));
  return {
    units: each((m) => r * m),
    gross: each((m) => r * m * p),
    afterValve: each((m) => r * m * p * (1 - VALVE_CUT)),
    net: each((m) => r * m * p * (1 - VALVE_CUT) * (1 - cut)),
  };
}

/** Two significant figures from $1,000 up, so an estimate does not look more exact than it is. */
export function round2(n: number): number {
  if (n < 1000) return Math.round(n);
  const mag = 10 ** (Math.floor(Math.log10(n)) - 1);
  return Math.round(n / mag) * mag;
}

export const usd = (n: number): string => `$${round2(n).toLocaleString('en-US')}`;

/** How many times a median paid game's lifetime gross the figure is, one decimal for small ratios. */
export function timesMedian(gross: number, median: number): number {
  if (!(median > 0)) return 0;
  const x = gross / median;
  return x >= 10 ? Math.round(x) : Math.round(x * 10) / 10;
}
