// A reel strip: the cards that scroll past the payline during one spin, ending on the card of the idea.
// Pure, so a test can check that the card on the payline is the card in the idea, whatever the roll.

import type { Rng } from './types.ts';

/** What one reel window shows when it is still: the card above the payline, the one on it, the one below. */
export interface Triple<C> { prev: C | null; cur: C | null; next: C | null }

export interface Strip<C> {
  /** Every cell in the strip, top to bottom. The first three are what the reel showed before the spin. */
  cells: (C | null)[];
  /** The cell that stops on the payline. It is the idea's card, and the cell after it is the card shown below. */
  at: number;
}

export const RESTING = 3;

/**
 * A card from the pool that is none of `never`, and if the pool allows it none of `prefer` either. A pool too small for
 * that gives the closest it can: the `never` list is only broken when no other card exists at all.
 */
function pickFrom<C>(pool: readonly C[], rng: Rng, never: readonly (C | null)[], prefer: readonly (C | null)[]): C | null {
  const best = pool.filter((c) => !never.includes(c) && !prefer.includes(c));
  const ok = best.length ? best : pool.filter((c) => !never.includes(c));
  const from = ok.length ? ok : pool;
  return from.length ? from[Math.floor(rng() * from.length)] : null;
}

/**
 * Cards for one spin. `passes` cards go by between what was shown and what lands. The card on the payline is `final`,
 * with a different card above it and below it, and no two neighbours in the strip are the same card, so the eye never
 * reads the idea's card twice.
 */
export function buildStrip<C>(pool: readonly C[], start: Triple<C> | null, final: C | null, passes: number, rng: Rng): Strip<C> {
  const cells: (C | null)[] = [];
  const last = (): C | null => cells.at(-1) ?? null;
  if (start) cells.push(start.prev, start.cur, start.next);
  else for (let i = 0; i < RESTING; i++) cells.push(pickFrom(pool, rng, [last()], []));
  for (let i = 0; i < passes; i++) cells.push(pickFrom(pool, rng, [last()], [final]));
  const above = pickFrom(pool, rng, [final], [last()]);
  const below = pickFrom(pool, rng, [final], [above]);
  cells.push(above, final, below);
  return { cells, at: cells.length - 2 };
}

/** The triple a reel shows once it has stopped, so the next spin starts from what the player sees. */
export function restingTriple<C>(strip: Strip<C>): Triple<C> {
  return { prev: strip.cells[strip.at - 1] ?? null, cur: strip.cells[strip.at] ?? null, next: strip.cells[strip.at + 1] ?? null };
}
