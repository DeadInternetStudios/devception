// Art, Vibe and Genre settings shape the prompt and the share link. These pools supply their reel symbols and roll outcomes.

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

// Each art style has a symbol, checked for uniqueness in test/artreel.test.ts.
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

/** The Vibe and Genre reels rest on Any when there are no suitable cards. */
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
 * Roll the free look reels among the suitable cards and return only IDs that changed.
 * A missing preference opens the whole reel. An empty preference lets it settle on Any when available.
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
    const wants = prefer?.[slot];
    const suited = wants ? POOLS[slot].filter((c) => wants.includes(c.id)) : POOLS[slot];
    const alternatives = suited.filter((c) => c.id !== current[slot]);
    const next = alternatives.length ? pick(alternatives, rng) : suited[0] ?? ANY_CARDS[slot];
    if (next && next.id !== current[slot]) out[slot] = next.id;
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
