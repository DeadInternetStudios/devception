// Types for the deck and the generator. They follow the schema in docs/spec.md ("Data model").
// Only erasable TypeScript is used so Node can run these files directly in tests.

import type { ArtId, ViewId } from './art.ts';
import type { DeckStacks, StackId } from './stacks.ts';

export type Aff =
  | 'avatar' | 'moves' | 'topdown' | 'dirs'
  | 'aim' | 'discrete' | 'place' | 'projectile'
  | 'physics' | 'gravity' | 'grid' | 'turns' | 'realtime'
  | 'targets' | 'build' | 'crowd' | 'timing' | 'foes'
  | 'economy' | 'orders' | 'travel' | 'always_on';

export type Input = 'mouse' | 'keys' | 'touch' | 'onebutton';

export type SlotName = 'verb' | 'twist' | 'pressure' | 'world' | 'spice';
export const SLOTS: readonly SlotName[] = ['verb', 'twist', 'pressure', 'world', 'spice'];

export interface Card {
  id: string;
  code: string;
  emoji: string;
  name: string;
  weird?: 0 | 1 | 2 | 3;
  cost?: -1 | 0 | 1 | 2 | 3;
  tags?: string[];
  needs?: Aff[];
  needsAny?: Aff[];
  avoid?: Aff[];
  avoidIds?: string[];
  avoidTags?: string[];
  needsInput?: Input[];
  retired?: boolean;
}

export interface Verb extends Card {
  phrase: string;
  forms: [string, string, string, string, string];
  aff: Aff[];
  inputs: Input[];
  controls: string;
  loop: string;
  greed: string;
  score: string;
  genre: string;
  title: string[];
  m1: string;
  niches?: string[];
  /** The genres this verb is honestly built on, as MECHANICS ids. rollLooks deals from these first. */
  mechanics?: string[];
  juice: string[];
}

export type Tension =
  | 'cost' | 'coupling' | 'time' | 'perception' | 'inversion' | 'accumulation'
  | 'greed' | 'space' | 'physics' | 'mutation' | 'meta';

export interface Twist extends Card {
  clause: string;
  rule: string;
  why: string;
  tension: Tension;
  title: string[];
  m: string;
}

export interface Pressure extends Card {
  line: string;
  rule: string;
  lose: string;
  goal: string;
  screen: string;
  adds?: Aff[];
  genreHint?: string[];
  m: string;
}

export interface World extends Card {
  hero: string;
  place: string;
  objects: string;
  critters: string;
  foes: string;
  title: string[];
  palette: [string, string, string, string];
  mood: string;
  juice: string;
  fits: string[];
  /** The vibes this world already sounds like, as VIBES ids. rollLooks deals from these first. */
  genres?: string[];
  audience?: ('horror' | 'cozy')[];
}

export interface Spice extends Card {
  rule: string;
  jamMinutes?: number;
}

export interface Synergy { a: string; b: string; bonus: number; reason: string }
export type Clash = [string, string];

export interface Niche { hitRate: number; baseline: number; ratio: number; source: string }
export interface Band { min: number; label: 'Strong' | 'Fair' | 'Tough' | 'Very tough' }

export interface Market {
  about: string;
  niches: Record<string, Niche>;
  bands: Band[];
  weights: { practice: number; prototype: number; ship: number };
  unknownSignal: number;
  sources: Record<string, string>;
  steamFacts: Record<string, number>;
}

export type Scope = 'hour' | 'weekend' | 'week';
export type Weirdness = 'grounded' | 'fresh' | 'unhinged';
export type Goal = 'practice' | 'prototype' | 'ship';
export type InputPref = 'any' | Input;
export type { ArtId, StackId, ViewId };
export type PromptType = 'agent' | 'chat';

export interface Settings {
  scope: Scope;
  weirdness: Weirdness;
  goal: Goal;
  input: InputPref;
  stack: StackId;
  art: ArtId;
  view: ViewId;
  /** The genre pair: ids from src/core/genremix.ts, or 'any'. They go in the prompt and never in the description. */
  vibe: string;
  mechanic: string;
  promptType: PromptType;
  spice: boolean;
  /** Any rule, no rule, or one jam rule pinned by id. Pinning turns rules on for the next roll. */
  jamRule: string;
  /** A theme for the jam, written into the prompt. Empty means none. */
  jamTheme: string;
  /** How long the jam timer runs, in minutes. Null uses the rule's own limit, else a weekend. */
  jamMinutes: number | null;
}

export interface Tuning {
  scopeBudget: Record<Scope, number>;
  weirdTarget: Record<Weirdness, number>;
  fitBonus: Record<Weirdness, number>;
  synergyWeight: number;
  rotationSynergyWeight: number;
  synergyCap: number;
  clonePenalty: number;
  weirdPenalty: number;
  slackPenalty: number;
  recentPenalty: number;
  noise: number;
  rarity: { legendary: number; epic: number; rare: number };
  sampling: {
    candidates: number;
    twistTop: number; twistTemp: number;
    pressureTop: number; pressureTemp: number;
    finalTop: number; finalTemp: number;
  };
}

export interface Deck {
  version: number;
  about: string;
  tuning: Tuning;
  verbs: Verb[];
  twists: Twist[];
  pressures: Pressure[];
  worlds: World[];
  spices: Spice[];
  synergies: Synergy[];
  clashes: Clash[];
  stacks: DeckStacks;
  market: Market;
}

export type AnyCard = Verb | Twist | Pressure | World | Spice;

export interface Idea {
  verb: Verb;
  twist: Twist;
  pressure: Pressure;
  world: World;
  spice: Spice | null;
}

export type Rarity = 'Common' | 'Rare' | 'Epic' | 'Legendary';

export interface Scored {
  score: number;
  spark: number;
  reasons: string[];
}

export interface RolledIdea extends Idea, Scored {
  rarity: Rarity;
}

/** A lock holds one card for a slot. `null` on the spice slot means "locked to no spice". */
export interface Locks {
  verb?: Verb;
  twist?: Twist;
  pressure?: Pressure;
  world?: World;
  spice?: Spice | null;
}

/** Recently dealt card ids per slot (newest first) and recently dealt idea codes (newest first). */
export interface Recent {
  /** Distinct Action + Twist prefixes, most recent first. Older saves can recover them from codes. */
  openings: string[];
  verb: string[];
  twist: string[];
  pressure: string[];
  world: string[];
  spice: string[];
  codes: string[];
}

export interface Conflict {
  ok: false;
  kind: 'pair' | 'budget' | 'grounded' | 'input' | 'empty' | 'no_alternative';
  message: string;
  /** Slots whose lock can be removed to fix it, in the order to offer them. */
  unlock: SlotName[];
}

export type RollResult = { ok: true; idea: RolledIdea } | Conflict;

export type Rng = () => number;

export const emptyRecent = (): Recent => ({ verb: [], twist: [], pressure: [], world: [], spice: [], codes: [], openings: [] });

export const DEFAULT_SETTINGS: Settings = {
  scope: 'week',
  weirdness: 'fresh',
  goal: 'practice',
  input: 'any',
  stack: 'html',
  art: 'shapes',
  view: 'any',
  vibe: 'any',
  mechanic: 'any',
  promptType: 'agent',
  spice: true,
  jamRule: 'any',
  jamTheme: '',
  jamMinutes: null,
};
