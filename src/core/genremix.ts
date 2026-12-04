// The genre pair: a Vibe (the mood, "Horror") and a Mechanic (how it plays, "Idler"). They ride in the prompt and never in the
// description. This file is pure, so a test can read every pair. What it says about a pair:
//   Sellable      from Steam figures, the deck's `market` (games that reached 1,000 reviews, against the Steam rate).
//   Hard to build our rating of the Mechanic, plus a step for a Vibe that needs a lot of art or sound.
//   Viable        our rule over the other two, one step lower for a Mechanic the sources call crowded.
// No source counts pairs. A pair's Sellable is the geometric midpoint of its two halves' figures and is called our estimate.
// A half with no figure is left out and the readout says so. Nothing is printed without its source or the words "our rating".

import type { Market } from './types.ts';
import { GENRE_KINDS, GROWTH, SOURCES } from '../reality/data.ts';
import { detail } from './genre.ts';
import type { Link } from './genre.ts';
import { nicheName } from './text.ts';

export const ANY = 'any';

/** A multiple of the Steam rate, with the two decimals the deck's own figures have: 1.31x. */
export const x2 = (r: number): string => `${r.toFixed(2)}x`;

export interface Vibe {
  id: string;
  label: string;
  emoji: string;
  /** Deck niches that stand for this mood. Most vibes have none, and then they have no Steam figure. */
  niches: readonly string[];
  /** 1 when the mood needs a lot of art, sound or content on top of the mechanic. Our rating. */
  extra: 0 | 1;
  /** What goes in the prompt. */
  line: string;
}

export interface Mechanic {
  id: string;
  label: string;
  emoji: string;
  /** The deck niche with this mechanic's Steam figure, or null when no source counts it. */
  niche: string | null;
  /** The name Ma's kinds list it under, when that differs from the niche's name or there is no niche. */
  kind: string | null;
  /** 1 a weekend or two, 2 a few weeks, 3 a few months, 4 six months or more, for one person. Our rating. */
  effort: 1 | 2 | 3 | 4;
  /** What to build first when the whole thing is too big. */
  slice: string;
  /** What goes in the prompt. */
  line: string;
}

export const VIBES: readonly Vibe[] = [
  { id: 'horror', label: 'Horror', emoji: '🩸', niches: ['psychological_horror', 'survival_horror'], extra: 1, line: 'Dread over action: the player is hunted or watched, supplies are thin, and sound and pacing do the scaring.' },
  { id: 'cozy', label: 'Cozy', emoji: '🧸', niches: ['cozy'], extra: 0, line: 'Low stakes and warm: nothing worse than a slow day, soft colors, gentle sounds, and a small reward for every action.' },
  { id: 'fantasy', label: 'Fantasy', emoji: '🐉', niches: [], extra: 1, line: 'Old worlds and magic: spells, creatures and ruins, with a few made-up rules the player learns by playing.' },
  { id: 'western', label: 'Western', emoji: '🤠', niches: [], extra: 0, line: 'Dust, duels and long silences: wide empty spaces, quick draws, outlaws, and one town that matters.' },
  { id: 'apocalypse', label: 'Post-apocalypse', emoji: '☢️', niches: [], extra: 0, line: 'After the end: scavenged parts, scarce food and water, ruins taken back by nature, and every choice costs a resource.' },
  { id: 'cyberpunk', label: 'Cyberpunk', emoji: '🌃', niches: [], extra: 1, line: 'Neon, rain and corporate power: hacking, implants, and a city that watches back.' },
  { id: 'noir', label: 'Noir', emoji: '🕵️', niches: [], extra: 0, line: 'A detective story in hard light: moody shadows, double-crosses, and clues the player pieces together.' },
  { id: 'absurd', label: 'Absurd comedy', emoji: '🤡', niches: [], extra: 0, line: 'Deadpan nonsense: the rules are ridiculous, everyone treats them as normal, and the jokes come from the mechanics.' },
  { id: 'space', label: 'Space', emoji: '🚀', niches: [], extra: 0, line: 'Out among the stars: tiny ships, huge distances, odd planets, and silence between events.' },
  { id: 'ocean', label: 'Ocean', emoji: '🐙', niches: [], extra: 0, line: 'On and under the sea: pressure, currents, strange creatures, and light that fades with depth.' },
  { id: 'mystery', label: 'Mystery', emoji: '🔎', niches: [], extra: 0, line: 'A puzzle about people: a secret to uncover, red herrings, and answers the player earns bit by bit.' },
  { id: 'folklore', label: 'Folklore', emoji: '🦊', niches: [], extra: 0, line: 'Old tales retold: spirits, tricksters, bargains, and village rules that punish the careless.' },
  { id: 'surreal', label: 'Surreal', emoji: '👁️', niches: [], extra: 0, line: 'Dream logic: places that change when you look away, objects that mean something else, and no explanation.' },
  { id: 'war', label: 'War', emoji: '🪖', niches: [], extra: 1, line: 'The pressure of conflict: limited forces, hard trade-offs, and consequences that carry from one battle to the next.' },
  { id: 'pirate', label: 'Pirates', emoji: '🦜', niches: [], extra: 0, line: 'Salt and rivalry: ships, crews, maps, and a reputation that grows or sinks.' },
  { id: 'heist', label: 'Heist', emoji: '🗝️', niches: [], extra: 0, line: 'A plan, a crew and a clock: case the place, pick roles, and watch the plan go wrong in a fun way.' },
];

export const MECHANICS: readonly Mechanic[] = [
  { id: 'idler', label: 'Idler', emoji: '⏳', niche: 'idler', kind: null, effort: 1, slice: 'One number that grows by itself, three upgrades, one reset.', line: 'Numbers grow on their own while the player is away; each visit is a choice about what to upgrade, and a reset restarts with a bonus.' },
  { id: 'shop', label: 'Shop keeper', emoji: '🏪', niche: 'shop_keeper', kind: null, effort: 2, slice: 'One counter, five items, one kind of customer.', line: 'The player runs a small shop: stock items, set prices, serve customers who come and go, and grow the shop with what it earns.' },
  { id: 'bullet', label: 'Bullet heaven', emoji: '💫', niche: 'bullet_heaven', kind: null, effort: 2, slice: 'One weapon, one enemy type, ten upgrades.', line: 'Waves of enemies swarm in while the player auto-fires and moves; every level-up offers a new weapon or upgrade until the screen is full of bullets.' },
  { id: 'deck', label: 'Deckbuilder', emoji: '🃏', niche: 'roguelike_deckbuilder', kind: null, effort: 3, slice: 'Ten cards, three enemies, one reward screen.', line: 'Fights are played with a deck of cards; after each fight the player adds or removes a card, and the run is the deck they built.' },
  { id: 'action', label: 'Action roguelike', emoji: '🗡️', niche: 'action_roguelike', kind: null, effort: 3, slice: 'One room, one weapon, three enemy types.', line: 'Short runs through rooms of enemies with real-time combat; each room gives a reward, dying resets the run, and a small unlock stays.' },
  { id: 'survival', label: 'Survival craft', emoji: '🪓', niche: 'open_world_survival_craft', kind: null, effort: 4, slice: 'One island, five recipes, a day and a night.', line: 'Gather resources, craft tools, build a shelter, and survive hunger and weather as the days pass.' },
  { id: 'colony', label: 'Colony sim', emoji: '🏘️', niche: 'colony_sim', kind: null, effort: 4, slice: 'Three workers, four needs, one disaster.', line: 'The player directs a small group of people who gather, build and have needs; their moods and needs make the stories.' },
  { id: 'city', label: 'City builder', emoji: '🏙️', niche: 'city_builder', kind: null, effort: 3, slice: 'A grid, six buildings, one happiness number.', line: 'Place roads and buildings on a map and keep a growing town working: supply, space, and a balance of needs.' },
  { id: 'factory', label: 'Factory automation', emoji: '🏭', niche: 'automation', kind: null, effort: 3, slice: 'One belt, two machines, one goal.', line: 'Build chains of machines that turn raw material into products; the fun is making the chain faster and fixing bottlenecks.' },
  { id: 'farming', label: 'Farming', emoji: '🌾', niche: 'farming_sim', kind: null, effort: 2, slice: 'One field, three crops, a day timer.', line: 'Plant, water and harvest crops over days, and spend the harvest on more land, tools and seeds.' },
  { id: 'cooking', label: 'Cooking', emoji: '🍳', niche: 'cooking', kind: null, effort: 2, slice: 'One recipe, one customer, a timer.', line: 'Combine ingredients into dishes under time pressure; orders pile up and the player gets faster by learning the kitchen.' },
  { id: 'life', label: 'Life sim', emoji: '🏡', niche: 'life_sim', kind: null, effort: 3, slice: 'One character, three needs, one day.', line: 'A character with needs, relationships and a daily schedule; small choices add up to a life story.' },
  { id: 'boomer', label: 'Boomer shooter', emoji: '🔫', niche: 'boomer_shooter', kind: null, effort: 3, slice: 'One level, three weapons, five enemy types.', line: 'Fast first-person shooting with big weapons, keys and doors, and levels that reward speed and aim.' },
  { id: 'souls', label: 'Soulslike', emoji: '⚔️', niche: 'souls_like', kind: null, effort: 4, slice: 'One boss, one arena, three attack patterns.', line: 'Slow, deliberate combat where every attack and dodge costs stamina, enemies hit hard, and dying teaches the pattern.' },
  { id: 'metroidvania', label: 'Metroidvania', emoji: '🗺️', niche: 'metroidvania', kind: null, effort: 4, slice: 'Four rooms, one locked door, one new ability.', line: 'A connected map where new abilities open old doors; the player explores, backtracks and finds secrets.' },
  { id: 'collector', label: 'Creature collector', emoji: '🥚', niche: 'creature_collector', kind: null, effort: 3, slice: 'Five creatures, one battle, one catch.', line: 'Find, catch and train creatures; each has strengths and weaknesses, and the player builds a team.' },
  { id: 'tactics', label: 'Tactical RPG', emoji: '♟️', niche: 'tactical_rpg', kind: null, effort: 4, slice: 'A 6x6 grid, three units a side.', line: 'Turn-based fights on a grid; the player moves units, uses abilities and plans several turns ahead.' },
  { id: 'novel', label: 'Visual novel', emoji: '💬', niche: 'visual_novel', kind: null, effort: 1, slice: 'One scene, three choices, two endings.', line: 'A story told in text and pictures; the player makes choices that change what happens and which ending they reach.' },
  { id: 'td', label: 'Tower defense', emoji: '🗼', niche: 'tower_defense', kind: null, effort: 2, slice: 'One path, three towers, ten waves.', line: 'Enemies walk a path while the player builds towers to stop them; waves get harder and resources for towers are limited.' },
  { id: 'precision', label: 'Precision platformer', emoji: '🧗', niche: 'precision_platformer', kind: null, effort: 2, slice: 'Ten tiny rooms, one jump, instant restart.', line: 'Tight, hard jumping with no health bar: one mistake sends you back a few seconds, and mastering a room feels great.' },
  { id: 'platformer', label: 'Platformer', emoji: '🏃', niche: 'platformer_2d', kind: null, effort: 2, slice: 'One level, run and jump, one enemy.', line: 'Run, jump and collect through levels with simple enemies and hazards; the jump has to feel good.' },
  { id: 'puzzle', label: 'Puzzle', emoji: '🧩', niche: 'puzzle', kind: null, effort: 2, slice: 'Ten levels of one idea.', line: 'One clear rule explored through levels that each add a small twist; no timer, and failing only means trying again.' },
  { id: 'racing', label: 'Racing', emoji: '🏎️', niche: 'racing', kind: null, effort: 3, slice: 'One track, one car, a lap timer.', line: 'Fast driving with tight handling on tracks, lap times, and a ghost of the best run.' },
  { id: 'pointclick', label: 'Point and click', emoji: '🖱️', niche: null, kind: 'Point & Click', effort: 2, slice: 'Three screens, five items, one lock.', line: 'Explore scenes, collect items, combine them and talk to people to solve puzzles and move the story on.' },
  { id: 'rhythm', label: 'Rhythm', emoji: '🎵', niche: null, kind: null, effort: 2, slice: 'One song, four lanes, a combo count.', line: 'Actions happen on the beat; hitting the beat builds a combo and each level is a song.' },
  { id: 'twinstick', label: 'Twin-stick shooter', emoji: '🎯', niche: null, kind: null, effort: 2, slice: 'One arena, one gun, one enemy type.', line: 'Move with one hand and aim with the other in an arena; waves of enemies arrive and the player survives.' },
  { id: 'walking', label: 'Walking sim', emoji: '🚶', niche: null, kind: null, effort: 1, slice: 'One house and a story told through objects.', line: 'Slow exploration of a place where the story is told through objects, sounds and text; there is no fail state.' },
];

export const vibeOf = (id: string): Vibe | null => VIBES.find((v) => v.id === id) ?? null;
export const mechanicOf = (id: string): Mechanic | null => MECHANICS.find((m) => m.id === id) ?? null;
export const isVibeId = (id: string): boolean => id === ANY || vibeOf(id) !== null;
export const isMechanicId = (id: string): boolean => id === ANY || mechanicOf(id) !== null;

/** Every pair, Vibe first. */
export function* allPairs(): Generator<[Vibe, Mechanic]> {
  for (const v of VIBES) for (const m of MECHANICS) yield [v, m];
}

// ---- the three readings ----------------------------------------------------------------------------

export type Step = 1 | 2 | 3 | 4;

/** Words for the four steps, lowest first. Sellable uses the deck's own band names (Very tough, Tough, Fair, Strong). */
export const BUILD_LABELS = ['Easy', 'Medium', 'Hard', 'Brutal'] as const;
export const VIABLE_LABELS = ['Steep climb', 'Risky', 'Worth a try', 'Go for it'] as const;
/** What each build step means for one person. */
export const BUILD_TIME = ['a weekend or two', 'a few weeks', 'a few months', 'six months or more'] as const;

export interface Meter {
  /** 1 to 4, or null when there is nothing to read. */
  step: Step | null;
  label: string;
  line: string;
  /** True when the label is our rating or our rule, and not a Steam figure. */
  ours: boolean;
}

export interface Figure {
  who: 'Vibe' | 'Mechanic';
  name: string;
  /** The multiple of the Steam rate. For a Vibe with two niches, the geometric mean of theirs. */
  ratio: number;
  times: string;
  /** The niches behind it, each with its own figure and source. */
  parts: { name: string; times: string; source: Link }[];
}

export interface Crowded { text: string; source: Link }

export interface Reading {
  vibe: Vibe | null;
  mechanic: Mechanic | null;
  viable: Meter;
  build: Meter;
  sellable: Meter;
  figures: Figure[];
  /** The pair's Sellable ratio: the geometric midpoint of the figures there are. Our estimate. Null when there is none. */
  estimate: number | null;
  crowded: Crowded | null;
  /** What to build first. */
  start: string | null;
  how: string;
}

const squash = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const kindNamed = (name: string): (typeof GENRE_KINDS)[number] | null => {
  const t = squash(name);
  return GENRE_KINDS.find((k) => k.examples.split(',').some((e) => squash(e) === t)) ?? null;
};

/** The sources call this mechanic crowded: a Submarine or Meteor kind, or releases up by more than 100% on 2025. */
export function crowdedBy(market: Market, m: Mechanic): Crowded | null {
  const name = m.kind ?? (m.niche ? nicheName(m.niche) : null);
  const kind = name ? kindNamed(name) : null;
  if (kind && (kind.type === 'Submarine' || kind.type === 'Meteor')) return { text: `${kind.type}: ${kind.what}`, source: SOURCES.ssrn! };
  const g = m.niche ? GROWTH[m.niche] : undefined;
  if (g && g > 100 && m.niche) return { text: `Releases are up ${g}% on 2025. Fast growth is a warning sign.`, source: detail(market, m.niche).source };
  return null;
}

/** The geometric mean: the midpoint that treats 0.5x and 2x as equally far from 1x. One figure is its own midpoint, exactly. */
const geoMean = (xs: readonly number[]): number => (xs.length === 1 ? xs[0]! : Math.exp(xs.reduce((s, x) => s + Math.log(x), 0) / xs.length));

function figureOf(market: Market, who: Figure['who'], name: string, keys: readonly string[]): Figure | null {
  if (!keys.length) return null;
  const parts = keys.map((k) => { const d = detail(market, k); return { name: d.name, times: x2(d.ratio), ratio: d.ratio, source: d.source }; });
  const ratio = geoMean(parts.map((p) => p.ratio));
  return { who, name, ratio, times: x2(ratio), parts: parts.map(({ name: n, times, source }) => ({ name: n, times, source })) };
}

/** The deck's bands, lowest first, so a ratio's step is its position. */
function sellStep(market: Market, ratio: number): { step: Step; label: string } {
  const up = [...market.bands].sort((a, b) => a.min - b.min);
  let at = 0;
  up.forEach((b, i) => { if (ratio >= b.min) at = i; });
  return { step: (Math.min(4, at + 1)) as Step, label: up[at]!.label };
}

const clamp = (n: number): Step => Math.max(1, Math.min(4, Math.round(n))) as Step;

export const HOW = 'How this was worked out: Steam odds are the sources\' own figures for games that reached 1,000 reviews. No source counts pairs, so a pair is read between its halves and called our estimate. Hard to build is our rating. Viable is our rule over both, one step lower for a crowded mechanic.';

/** What the sources and our ratings say about this pair. Null when neither half is set. */
export function readPair(market: Market, vibeId: string, mechanicId: string): Reading | null {
  const vibe = vibeOf(vibeId);
  const mechanic = mechanicOf(mechanicId);
  if (!vibe && !mechanic) return null;

  const figures = [
    vibe ? figureOf(market, 'Vibe', vibe.label, vibe.niches) : null,
    mechanic ? figureOf(market, 'Mechanic', mechanic.label, mechanic.niche ? [mechanic.niche] : []) : null,
  ].filter((f): f is Figure => f !== null);
  const estimate = figures.length ? geoMean(figures.map((f) => f.ratio)) : null;
  const crowded = mechanic ? crowdedBy(market, mechanic) : null;

  // Sellable
  const none = [vibe && !figures.some((f) => f.who === 'Vibe') ? vibe.label : null, mechanic && !figures.some((f) => f.who === 'Mechanic') ? mechanic.label : null].filter(Boolean);
  let sellable: Meter;
  if (estimate === null) {
    sellable = { step: null, label: 'No figure', line: `No source has a Steam figure for ${none.join(' or ')}.`, ours: false };
  } else {
    const s = sellStep(market, estimate);
    const lines: string[] = [];
    if (figures.length === 2) {
      lines.push(`The halves sit at ${figures[0]!.times} (${figures[0]!.name}) and ${figures[1]!.times} (${figures[1]!.name}) the Steam rate. Our estimate for the pair: about ${x2(estimate)}.`);
    } else {
      const f = figures[0]!;
      lines.push(`${f.name} sits at ${f.times} the Steam rate.${none.length ? ` ${none.join(' and ')} has no figure, so the pair is read from ${f.name} alone.` : ''}`);
    }
    sellable = { step: s.step, label: s.label, line: lines.join(' '), ours: figures.length === 2 };
  }

  // Hard to build
  let build: Meter;
  let effort: Step | null = null;
  if (mechanic) {
    effort = clamp(mechanic.effort + (vibe?.extra ?? 0));
    const more = vibe?.extra ? ` ${vibe.label} adds art and sound work.` : '';
    build = { step: effort, label: BUILD_LABELS[effort - 1]!, line: `${BUILD_TIME[effort - 1]![0]!.toUpperCase()}${BUILD_TIME[effort - 1]!.slice(1)} for one person.${more}`, ours: true };
  } else {
    build = { step: null, label: 'Needs a mechanic', line: 'Pick a mechanic to see how hard it is to build.', ours: true };
  }

  // Viable
  let viable: Meter;
  if (effort === null) {
    viable = { step: null, label: 'Needs a mechanic', line: 'Pick a mechanic and it says whether it is worth making.', ours: true };
  } else {
    const ease = 5 - effort;
    let v = sellable.step === null ? Math.min(3, ease) : Math.ceil((sellable.step + ease) / 2);
    if (crowded) v -= 1;
    const step = clamp(v);
    const odds = sellable.step === null ? 'No Steam figure' : `${sellable.label} Steam odds`;
    viable = {
      step, label: VIABLE_LABELS[step - 1]!, ours: true,
      line: `${odds}, ${build.label.toLowerCase()} to build${crowded ? `, and ${mechanic!.label} is crowded` : ''}.`,
    };
  }

  return { vibe, mechanic, viable, build, sellable, figures, estimate, crowded, start: mechanic?.slice ?? null, how: HOW };
}

// ---- the prompt --------------------------------------------------------------------------------------

/** The lines of the prompt's Genre section. Empty when neither half is set, and then the prompt has no such section. */
export function genreLines(vibeId: string, mechanicId: string): string[] {
  const vibe = vibeOf(vibeId);
  const mechanic = mechanicOf(mechanicId);
  if (!vibe && !mechanic) return [];
  const lines: string[] = [];
  if (vibe) lines.push(`- Vibe: ${vibe.label}. ${vibe.line}`);
  if (mechanic) lines.push(`- Mechanic: ${mechanic.label}. ${mechanic.line}`);
  if (vibe && mechanic) lines.push('- Mix them into one game: the mechanic is the frame the verb and the twist live in, and the vibe sets the mood, the setting and the sound. Where they clash, the mechanic wins.');
  else if (vibe) lines.push('- Let this set the mood, the setting and the sound. The verb and the twist above still decide what the player does.');
  else lines.push('- This is the frame the verb and the twist live in. Keep both inside it.');
  if (mechanic) lines.push(`- Start with this slice: ${mechanic.slice}`);
  return lines;
}

/** What a screen reader hears for the pair. */
export function pairSentence(vibeId: string, mechanicId: string): string {
  const v = vibeOf(vibeId);
  const m = mechanicOf(mechanicId);
  return [v ? v.label : 'Any vibe', m ? m.label : 'any mechanic'].join(' and ');
}
