// The Genre check: what the sources say about one genre, or about two mixed. Pure, so a test can read every genre and every
// blend. Every figure is read from the deck's `market` or from the Reality page's own data, so the two cannot drift. A blend
// is never given a number of its own: no source counts blends, so it is shown as the two halves.

import type { Market } from './types.ts';
import { nicheName } from './text.ts';
import { DECK_SOURCE, GENRE_KINDS, GROWTH, SOURCES } from '../reality/data.ts';
import { MULTIPLIER, VALVE_CUT } from '../reality/net.ts';

export const GENRE_MAX = 2;

export interface Link { name: string; url: string }
export interface Note { text: string; source: Link | null }
export interface Fact { k: string; v: string }

/** One genre as the sheet draws it. */
export interface Detail {
  key: string;
  name: string;
  band: string;
  /** The multiple of the Steam rate, as printed: 6.7x, or 0.11x under one. */
  times: string;
  ratio: number;
  facts: Fact[];
  notes: Note[];
  source: Link;
}

export type Reading =
  | { kind: 'none' }
  | { kind: 'one'; title: string; genre: Detail }
  | { kind: 'blend'; title: string; halves: [Detail, Detail]; lines: string[]; notes: Note[] };

export interface Choice { value: string; name: string; keys: string[] }

/** Pairs that make a game you can picture in one line. Only names live here; every number is read from the sources. */
export const BLEND_KEYS: readonly (readonly [string, string])[] = [
  ['idler', 'survival_horror'],
  ['idler', 'psychological_horror'],
  ['cozy', 'survival_horror'],
  ['roguelike_deckbuilder', 'tower_defense'],
  ['colony_sim', 'survival_horror'],
  ['shop_keeper', 'idler'],
  ['bullet_heaven', 'roguelike_deckbuilder'],
  ['metroidvania', 'souls_like'],
  ['cooking', 'automation'],
  ['creature_collector', 'cozy'],
  ['farming_sim', 'roguelike_deckbuilder'],
  ['city_builder', 'roguelike_deckbuilder'],
];

/**
 * Figures the Reality page prints for one genre, in its own words. `figure` is the exact piece of the page's text the number
 * comes from; a test finds it there, so a figure cannot be changed here and drift from the page.
 */
export interface Extra { text: string; figure: string; source: keyof typeof SOURCES }
const FOLLOWERS = '2024 games with 700+ followers (roughly 7,000 wishlists)';
export const EXTRAS: Record<string, Extra[]> = {
  farming_sim: [{ text: `HTMAG's "Farming": 52.6% of ${FOLLOWERS} reached 1,000 reviews.`, figure: 'Farming 52.6%', source: 'htmag24' }],
  open_world_survival_craft: [{ text: `HTMAG's "Survival Craft": 40.4% of ${FOLLOWERS} reached 1,000 reviews.`, figure: 'Survival Craft 40.4%', source: 'htmag24' }],
  survival_horror: [{ text: `HTMAG's "Horror": 12.3% of ${FOLLOWERS} reached 1,000 reviews.`, figure: 'Horror 12.3%', source: 'htmag24' }],
  psychological_horror: [{ text: `HTMAG's "Horror": 12.3% of ${FOLLOWERS} reached 1,000 reviews.`, figure: 'Horror 12.3%', source: 'htmag24' }],
  platformer_2d: [{ text: 'In 2024, 0.25% of 2D platformers reached 1,000 reviews.', figure: '0.25% of 2D platformers', source: 'htmag24' }],
  puzzle: [{ text: 'In 2024, 0.36% of puzzle games reached 1,000 reviews.', figure: '0.36% of puzzle games', source: 'htmag24' }],
  roguelike_deckbuilder: [{ text: 'Only 212 came out in 2025, and 5.1% reached 1,000 reviews.', figure: 'Only 212 came out in 2025, and 5.1% reached 1,000 reviews', source: 'htmag25' }],
};

export const CAVEAT = 'A rough band, not a promise. The sources measure differently.';
export const NO_SALES = 'No source counts sales by genre. These figures count games that reached 1,000 reviews.';
export const NO_BLEND = 'No source counts this mix.';
export const BLEND_FACT = 'Low-saturation indie winners are mostly genre blends.';

/** The name a link wears: the source up to its first comma ("HTMAG", "Steam Niche Index"). The full name is the link's spoken label. */
export const shortName = (l: Link): string => l.name.split(',')[0]!.trim();
const link = (id: string | undefined): Link => (id ? SOURCES[id] : undefined) ?? SOURCES.niche;
const n0 = (n: number): string => Math.round(n).toLocaleString('en-US');
export const timesText = (r: number): string => `${r >= 1 ? r.toFixed(1) : r.toFixed(2)}x`;
const squash = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, '');

function bandOf(market: Market, ratio: number): string {
  for (const b of market.bands) if (ratio >= b.min) return b.label;
  return market.bands[market.bands.length - 1]?.label ?? '';
}

function kindOf(name: string): (typeof GENRE_KINDS)[number] | null {
  const t = squash(name);
  return GENRE_KINDS.find((k) => k.examples.split(',').some((e) => squash(e) === t)) ?? null;
}

// ---- the list -----------------------------------------------------------------------------------

/** Every genre the deck knows, by name. */
export function genreChoices(market: Market): Choice[] {
  return Object.keys(market.niches)
    .map((key) => ({ value: key, name: nicheName(key), keys: [key] }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** The ready-made blends whose halves are both in the deck, in the order above. */
export function blendChoices(market: Market): Choice[] {
  return BLEND_KEYS
    .filter(([a, b]) => market.niches[a] && market.niches[b])
    .map(([a, b]) => ({ value: `${a}+${b}`, name: `${nicheName(a)} + ${nicheName(b)}`, keys: [a, b] }));
}

/** What a chosen list becomes: only genres the deck has, none twice, at most two. */
export function normalize(market: Market, keys: readonly string[]): string[] {
  const out: string[] = [];
  for (const k of keys) if (Object.hasOwn(market.niches, k) && !out.includes(k) && out.length < GENRE_MAX) out.push(k);
  return out;
}

/** The ready-made blend these two genres make, in either order, or null. */
export function blendOf(market: Market, keys: readonly string[]): Choice | null {
  if (keys.length !== 2) return null;
  return blendChoices(market).find((b) => b.keys.includes(keys[0]!) && b.keys.includes(keys[1]!)) ?? null;
}

/**
 * The first list changed to `value` ('' is the empty choice). A ready-made blend sets both halves. A genre keeps the second
 * half the player chose, unless a ready-made blend was showing: then it is just that genre.
 */
export function pickFirst(market: Market, keys: readonly string[], value: string): string[] {
  if (!value) return [];
  if (value.includes('+')) return normalize(market, value.split('+'));
  return normalize(market, blendOf(market, keys) ? [value] : [value, ...keys.slice(1)]);
}

/** The second list changed to `value` ('' is "just the one"). Without a first genre there is nothing to mix with. */
export function pickSecond(market: Market, keys: readonly string[], value: string): string[] {
  const first = keys.slice(0, 1);
  return first.length && value ? normalize(market, [...first, value]) : first;
}

/** Two different genres, for the Surprise key. `rng` returns a number from 0 up to but not including 1. */
export function randomPair(market: Market, rng: () => number): [string, string] {
  const keys = Object.keys(market.niches);
  const pickAt = (n: number): number => {
    const f = rng();
    return Number.isFinite(f) ? Math.min(n - 1, Math.max(0, Math.floor(f * n))) : 0;
  };
  const a = pickAt(keys.length);
  const rest = keys.filter((_, i) => i !== a);
  return [keys[a]!, rest[pickAt(rest.length)]!];
}

// ---- reading one genre ----------------------------------------------------------------------------

export function detail(market: Market, key: string): Detail {
  const n = market.niches[key]!;
  const name = nicheName(key);
  const source = link(DECK_SOURCE[n.source]);
  const ratio = n.ratio;
  const notes: Note[] = [];
  const kind = kindOf(name);
  if (kind) notes.push({ text: `${kind.type}: ${kind.what}`, source: link('ssrn') });
  const growth = GROWTH[key];
  if (growth) notes.push({ text: `Releases are up ${growth}% on 2025. Fast growth is a warning sign: today's good odds may not last.`, source });
  for (const x of EXTRAS[key] ?? []) notes.push({ text: x.text, source: link(x.source) });
  return {
    key, name, ratio, band: bandOf(market, ratio), times: timesText(ratio), source, notes,
    facts: [
      { k: 'Reached 1,000 reviews', v: `${n.hitRate}%` },
      { k: 'Steam rate, same source', v: `${n.baseline}%` },
    ],
  };
}

/** What 1,000 reviews means, and what a paid Steam game earns. The same under every genre. */
export function steamLines(market: Market): { head: string; lines: string[]; source: Link } {
  const f = market.steamFacts;
  const copies = (m: number): string => n0(m * 1000);
  const lines = [
    `About ${copies(MULTIPLIER.mid)} copies (${copies(MULTIPLIER.low)} to ${copies(MULTIPLIER.high)}), at ${MULTIPLIER.low} to ${MULTIPLIER.high} copies a review.`,
    `Roughly $150,000 or more in gross revenue, before Valve's ${Math.round(VALVE_CUT * 100)}% cut and taxes.`,
    `For scale, half of ${n0(f.paidGamesMeasured ?? 0)} paid Steam games earn under $${n0(f.medianLifetimeGross ?? 0)} in their lifetime. One in ten earns over $${n0(f.p90LifetimeGross ?? 0)}.`,
  ];
  return { head: 'What 1,000 reviews means', lines, source: link('revenue') };
}

// ---- reading a choice -----------------------------------------------------------------------------

export function read(market: Market, chosen: readonly string[]): Reading {
  const keys = normalize(market, chosen);
  if (keys.length === 0) return { kind: 'none' };
  if (keys.length === 1) {
    const genre = detail(market, keys[0]!);
    return { kind: 'one', title: genre.name, genre };
  }
  const a = detail(market, keys[0]!);
  const b = detail(market, keys[1]!);
  const lo = Math.min(a.ratio, b.ratio);
  const hi = Math.max(a.ratio, b.ratio);
  const lines = [`${NO_BLEND} ${lo === hi ? `Both halves sit at ${timesText(lo)} the Steam rate.` : `Its halves sit between ${timesText(lo)} and ${timesText(hi)} the Steam rate.`}`];
  const bases = [market.niches[keys[0]!]!.baseline, market.niches[keys[1]!]!.baseline];
  if (bases[0] !== bases[1]) lines.push(`Different sources counted them, each against its own Steam rate (${bases[0]}% and ${bases[1]}%). Read them side by side, not added up.`);
  return {
    kind: 'blend',
    title: `${a.name} + ${b.name}`,
    halves: [a, b],
    lines,
    notes: [{ text: BLEND_FACT, source: link('oracle') }],
  };
}
