// What the machine does when a roll lands, by rarity. One table, so the lights, the sound and the banner agree and a
// test can check that a rarer roll is never a weaker show.

import type { Rarity } from './types.ts';

export type Fanfare = 'none' | 'chime' | 'chord' | 'jackpot';

export interface Show {
  /** Times the marquee flashes. */
  flashes: number;
  /** Bulbs run through the five slot hues, which means all five reels. Only the rarest roll earns it. */
  hues: boolean;
  /** A glint across the reel glass. */
  glint: boolean;
  /** Sparks in the burst: brass stars and the five slot shapes. Never coins. */
  sparks: number;
  /** The word on the banner. Empty for no banner. */
  banner: string;
  sound: Fanfare;
}

const FANFARE_RANK: Record<Fanfare, number> = { none: 0, chime: 1, chord: 2, jackpot: 3 };

export const SHOW: Record<Rarity, Show> = {
  Common: { flashes: 0, hues: false, glint: false, sparks: 0, banner: '', sound: 'none' },
  Rare: { flashes: 1, hues: false, glint: false, sparks: 0, banner: 'RARE', sound: 'chime' },
  Epic: { flashes: 2, hues: false, glint: true, sparks: 0, banner: 'EPIC', sound: 'chord' },
  Legendary: { flashes: 5, hues: true, glint: true, sparks: 36, banner: 'JACKPOT', sound: 'jackpot' },
};

export const showFor = (rarity: Rarity): Show => SHOW[rarity];

/** Every channel as a number, so "at least as strong" is a comparison and not an opinion. */
export function strength(s: Show): number[] {
  return [s.flashes, s.hues ? 1 : 0, s.glint ? 1 : 0, s.sparks, s.banner.length, FANFARE_RANK[s.sound]];
}
