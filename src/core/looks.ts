// The look reels: Art style, and the genre pair (Vibe, Mechanic). They spin with every Roll, so a roll lands a whole brief:
// what to make, how it looks and what kind of game it is. None of them is part of the idea code. They are settings that
// already shape the prompt and the share link (`settings.art`, `.vibe`, `.mechanic`), turned into reels. This file is pure:
// the symbols, the pools and the roll are here, and the page draws them.

import { ART_STYLES } from './art.ts';
import type { ArtId } from './art.ts';
import { ANY, MECHANICS, VIBES } from './genremix.ts';
import { pick } from './rng.ts';
import type { Rng, Settings } from './types.ts';

export const LOOK_SLOTS = ['art', 'vibe', 'mechanic'] as const;
export type LookSlot = (typeof LOOK_SLOTS)[number];

/** The word above the reel. Tune calls the same choice "Art style". */
export const LOOK_LABEL: Record<LookSlot, string> = { art: 'Art', vibe: 'Vibe', mechanic: 'Genre' };

/** A card on a look reel: a symbol and the name that goes in the prompt and in Tune. */
export interface LookCard { slot: LookSlot; id: string; name: string; emoji: string }

/** The ids as `Settings` types them. */
export interface LookIds { art: ArtId; vibe: string; mechanic: string }

export type LookHeld = Record<LookSlot, boolean>;
export const noLookHeld = (): LookHeld => ({ art: false, vibe: false, mechanic: false });

// One symbol for each art style. `Record` over the id type makes the type checker refuse a new art style that has no
// symbol, and test/lookreels.test.ts checks that no two styles share one.
const ART_EMOJI: Record<ArtId, string> = {
  shapes: '🔷', pixel: '👾', pixel1bit: '⬛', gameboy: '🟩', nes: '🎮', snes: '💾', pico: '🔮', chunky: '🔳', dither: '🏁', cga: '💻', hdpixel: '✨',
  flat: '📐', vexel: '🔺', geometric: '🔵', outline: '⭕', duotone: '🌗', gradient: '🌈', papercut: '📄', memphis: '🎉', bauhaus: '🔶', deco: '💎',
  silhouette: '👤', stained: '🪟',
  sketch: '✏️', doodle: '📓', crayon: '🖍️', watercolor: '💧', ink: '🖋️', comic: '💥', manga: '🍥', woodblock: '🌊', riso: '🖨️', newspaper: '📰',
  blueprint: '📘', chalk: '🏫', poster: '🪧',
  origami: '🦢', felt: '🧶', crossstitch: '🪡', clay: '🏺', bricks: '🧱', woodtoy: '🪀', sticker: '🔖', cardboard: '📦', puppet: '🎭',
  crt: '📺', phosphor: '📟', vector: '🛸', wireframe: '🕸️', ascii: '🔡', teletext: '📡', synthwave: '🌆', vaporwave: '🗿', neon: '💡', cyberpunk: '🦾',
  glitch: '🌀', lcd: '🔋',
  lowpoly: '🔻', voxel: '🟫', ps1: '🕹️', cel: '🖌️', tiltshift: '🚂', mono3d: '🎱', lowres3d: '🧩', chrome: '🪞',
  noir: '🎩', pastel: '🍬', cozy: '☕', picturebook: '📖', cute: '🐱', eerie: '👻', darkfairy: '🧚', goldenhour: '🌇', acid: '🍄', cartoon: '🐰',
};

/** Every card on each look reel, in the order of Tune's list. The objects are made once, so a card is the same object every time. */
const POOLS: Record<LookSlot, readonly LookCard[]> = {
  art: ART_STYLES.map((d) => ({ slot: 'art', id: d.id, name: d.label, emoji: ART_EMOJI[d.id] })),
  vibe: VIBES.map((v) => ({ slot: 'vibe', id: v.id, name: v.label, emoji: v.emoji })),
  mechanic: MECHANICS.map((m) => ({ slot: 'mechanic', id: m.id, name: m.label, emoji: m.emoji })),
};

/** The genre reels can also rest on "Any": no vibe, or no mechanic, and then the prompt leaves it out. A roll never deals it. */
const ANY_CARDS: Partial<Record<LookSlot, LookCard>> = {
  vibe: { slot: 'vibe', id: ANY, name: 'Any vibe', emoji: '🔀' },
  mechanic: { slot: 'mechanic', id: ANY, name: 'Any genre', emoji: '🔀' },
};

export const lookPool = (slot: LookSlot): readonly LookCard[] => POOLS[slot];

/** The card for an id. An id this version does not know gets the reel's first card, as Tune does. */
export function lookCard(slot: LookSlot, id: string): LookCard {
  if (id === ANY && ANY_CARDS[slot]) return ANY_CARDS[slot]!;
  return POOLS[slot].find((c) => c.id === id) ?? ANY_CARDS[slot] ?? POOLS[slot][0];
}

export type Looks = Record<LookSlot, LookCard>;

/** The card that goes with these settings. */
export function looksOf(s: Pick<Settings, LookSlot>): Looks {
  return { art: lookCard('art', s.art), vibe: lookCard('vibe', s.vibe), mechanic: lookCard('mechanic', s.mechanic) };
}

/**
 * Roll the look reels that are not held. Each lands on a different card than the one it shows now, so a roll always
 * changes something. Returns the new ids for the reels that moved, and nothing for a held reel.
 */
export function rollLooks(
  current: Pick<Settings, LookSlot>,
  held: Readonly<LookHeld>,
  rng: Rng,
  prefer?: Partial<Record<LookSlot, readonly string[]>>,
): Partial<LookIds> {
  const out: Record<string, string> = {};
  for (const slot of LOOK_SLOTS) {
    if (held[slot]) continue;
    const free = POOLS[slot].filter((c) => c.id !== current[slot]); // the pool is built from the typed id list
    const wants = prefer?.[slot];
    const suited = wants?.length ? free.filter((c) => wants.includes(c.id)) : [];
    out[slot] = pick(suited.length ? suited : free, rng).id;
  }
  return out as Partial<LookIds>;
}

/**
 * Which look reels start the page held. A device that saved an art style in Tune before it was a reel keeps it: a choice
 * that is not the default is a choice, so the first Roll does not take it away. Anything else rolls.
 */
export function pinsFromSettings(s: Pick<Settings, LookSlot>, defaults: Pick<Settings, LookSlot>): LookHeld {
  return { art: s.art !== defaults.art, vibe: s.vibe !== defaults.vibe, mechanic: s.mechanic !== defaults.mechanic };
}
