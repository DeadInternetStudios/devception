// The readout panel under the reels prints the five card names, one per slot, in reel order.
// A reel is too narrow for "Everything disappears", so the names live here and the reels carry the symbols.

import type { AnyCard, Idea, SlotName } from './types.ts';
import { SLOTS } from './types.ts';

export interface ReadoutEntry {
  slot: SlotName;
  name: string;
  /** Spice is optional. An entry for a slot with no card says so and is dimmed. */
  off: boolean;
}

export const NO_SPICE = 'No jam rule';

export function readout(idea: Pick<Idea, SlotName> | null): ReadoutEntry[] {
  return SLOTS.map((slot) => {
    const card: AnyCard | null | undefined = idea?.[slot];
    return { slot, name: card ? card.name : NO_SPICE, off: !card };
  });
}

/** The sentence a screen reader hears when a roll lands. */
export function readoutSentence(idea: Pick<Idea, SlotName> | null): string {
  return readout(idea).filter((e) => !e.off).map((e) => e.name).join(', ');
}
