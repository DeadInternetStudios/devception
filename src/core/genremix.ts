// The genre pair: a Vibe (the mood, "Horror") and a Mechanic (how it plays, "Idler"). They ride in the prompt and never in the
// description. This file is pure, so a test can read every pair. What it says about a pair:
//   Sellable      from Steam figures, the deck's `market` (games that reached 1,000 reviews, against the Steam rate).
//   Hard to build our rating of the Mechanic, plus a step for a Vibe that needs a lot of art or sound.
//   Steam Viable  our rule over the other two, one step lower for a Mechanic the sources call crowded.
// No source counts pairs. A pair's Sellable is the geometric midpoint of its two halves' figures and is called our estimate.
// A half with no figure is left out and the readout says so. Nothing is printed without its source or the words "our rating".

import type { Idea, Market } from './types.ts';
import { GENRE_KINDS, GROWTH, SOURCES } from '../reality/data.ts';
import { detail } from './genre.ts';
import type { Link } from './genre.ts';
import { fill, nicheName } from './text.ts';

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
  /** 1 easy, 4 the most work, for one person. Our rating. It rates how much work, never how long it takes. */
  effort: 1 | 2 | 3 | 4;
  /** What to build first when the whole thing is too big. */
  slice: string;
  /** What goes in the prompt. */
  line: string;
}

export const VIBES: readonly Vibe[] = [
  { id: 'horror', label: 'Horror', emoji: '🩸', niches: ['psychological_horror', 'survival_horror'], extra: 1, line: 'Dread over action: the player is hunted or watched, supplies are thin, and sound and pacing do the scaring.' },
  { id: 'cozy', label: 'Cozy', emoji: '🧸', niches: ['cozy'], extra: 0, line: 'Use soft colors and gentle sounds. Give successes a small reward and let setbacks feel forgiving.' },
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
  { id: 'idler', label: 'Idler', emoji: '⏳', niche: 'idler', kind: null, effort: 1, slice: 'One passive source of income and one upgrade.', line: 'Numbers grow on their own between runs, even while the player is away. Use the active loop to set up or improve that passive income.' },
  { id: 'shop', label: 'Shop keeper', emoji: '🏪', niche: 'shop_keeper', kind: null, effort: 2, slice: 'One counter, one item in stock and one customer order.', line: 'Use the Action to acquire or prepare stock. Customers order that stock and pay when served so the shop can grow.' },
  { id: 'bullet', label: 'Bullet heaven', emoji: '💫', niche: 'bullet_heaven', kind: null, effort: 2, slice: 'One arena, one auto-firing weapon, one enemy type and one upgrade.', line: 'The player moves and dodges while a weapon auto-fires. Defeating enough enemies earns an upgrade.' },
  { id: 'deck', label: 'Deckbuilder', emoji: '🃏', niche: 'roguelike_deckbuilder', kind: null, effort: 3, slice: 'A two-card hand, one obstacle and a choice of one new card.', line: 'Draw cards to choose which tools are available. Playing a card performs the Action with that tool. Small rewards change the deck between encounters.' },
  { id: 'action', label: 'Action roguelike', emoji: '🗡️', niche: 'action_roguelike', kind: null, effort: 3, slice: 'One encounter with a reward you can carry into the next attempt.', line: 'The Action solves short, real-time encounters. Take an upgrade between encounters and restart the run when you lose.' },
  { id: 'survival', label: 'Survival craft', emoji: '🪓', niche: 'open_world_survival_craft', kind: null, effort: 4, slice: 'One resource, one recipe and one use for what you craft.', line: 'Use the Action to gather a resource. Turn it into a tool or supply that helps you withstand the Pressure.' },
  { id: 'colony', label: 'Colony sim', emoji: '🏘️', niche: 'colony_sim', kind: null, effort: 4, slice: 'One shared task, two settlers and one need they can meet.', line: 'The Action gives a small settlement a destination, resource or job. Show one way the settlers use it to meet a need.' },
  { id: 'city', label: 'City builder', emoji: '🏙️', niche: 'city_builder', kind: null, effort: 3, slice: 'Two buildings and one connection that provides a service.', line: 'Put buildings and routes on a small map. Make the Action determine whether part of the town gets the service it needs.' },
  { id: 'factory', label: 'Factory automation', emoji: '🏭', niche: 'automation', kind: null, effort: 3, slice: 'One source, one processor and one destination.', line: 'Use the Action to set up how materials flow between machines. Once they are connected, the line runs on its own.' },
  { id: 'farming', label: 'Farming', emoji: '🌾', niche: 'farming_sim', kind: null, effort: 2, slice: 'One plot or pen and one product you can harvest.', line: 'Tend a crop or a small herd over short days. Spend the harvest on one improvement to the farm.' },
  { id: 'cooking', label: 'Cooking', emoji: '🍳', niche: 'cooking', kind: null, effort: 2, slice: 'One recipe and one customer waiting for the dish.', line: 'Use the Action to prepare and combine ingredients. Serve the result when it matches the order.' },
  { id: 'life', label: 'Life sim', emoji: '🏡', niche: 'life_sim', kind: null, effort: 3, slice: 'One daily task, one character need and one neighbor who responds.', line: 'The Action is part of the character’s routine. Doing it helps fill a need or changes a relationship.' },
  { id: 'boomer', label: 'Boomer shooter', emoji: '🔫', niche: 'boomer_shooter', kind: null, effort: 3, slice: 'One first-person encounter, one weapon and a key that opens the exit.', line: 'Move quickly and aim from first person. Fight through a short route and use the key to open the exit.' },
  { id: 'souls', label: 'Soulslike', emoji: '⚔️', niche: 'souls_like', kind: null, effort: 4, slice: 'One opponent, one telegraphed attack and one chance to punish it.', line: 'Attacks are deliberate and have readable tells. The player learns when to act from the opponent’s pattern.' },
  { id: 'metroidvania', label: 'Metroidvania', emoji: '🗺️', niche: 'metroidvania', kind: null, effort: 4, slice: 'Two connected rooms and one obstacle the Action helps you unlock or bypass.', line: 'Build a small connected map. Let the player encounter a blocked route, learn a new use for the Action and return to it.' },
  { id: 'collector', label: 'Creature collector', emoji: '🥚', niche: 'creature_collector', kind: null, effort: 3, slice: 'One creature to catch, with one trait that helps in play.', line: 'Use the Action to find or catch creatures. Give a saved creature one ability the player can use.' },
  { id: 'tactics', label: 'Tactical RPG', emoji: '♟️', niche: 'tactical_rpg', kind: null, effort: 4, slice: 'One small grid, two units and one contested tile.', line: 'Units take turns on a grid. Make the Action an ability the player uses to change position or deny a tile.' },
  { id: 'novel', label: 'Visual novel', emoji: '💬', niche: 'visual_novel', kind: null, effort: 1, slice: 'One conversation whose outcome changes with the Action.', line: 'Show a brief scene with a choice. The outcome of the Action helps decide what the character does or says next.' },
  { id: 'td', label: 'Tower defense', emoji: '🗼', niche: 'tower_defense', kind: null, effort: 2, slice: 'One path, one defense and one wave.', line: 'Enemies follow a path while the player places defenses with a limited budget. The first wave shows how placement matters.' },
  { id: 'precision', label: 'Precision platformer', emoji: '🧗', niche: 'precision_platformer', kind: null, effort: 2, slice: 'A short crossing with one precise move and a checkpoint next to it.', line: 'Use the Action to clear tight jumps or gaps. Give each obstacle a readable setup and a quick retry.' },
  { id: 'platformer', label: 'Platformer', emoji: '🏃', niche: 'platformer_2d', kind: null, effort: 2, slice: 'One short route across platforms with a clear landing goal.', line: 'Use the Action to reach ledges and platforms. Make takeoff and landing easy to read.' },
  { id: 'puzzle', label: 'Puzzle', emoji: '🧩', niche: 'puzzle', kind: null, effort: 2, slice: 'One layout with a visible goal that demonstrates the rule.', line: 'Explore one clear rule through small layouts. Let the player see the result of a move and restart the layout easily.' },
  { id: 'racing', label: 'Racing', emoji: '🏎️', niche: 'racing', kind: null, effort: 3, slice: 'One short route with a start, a finish and a time to beat.', line: 'Use the Action to get around a route faster. Make the difference between a clean line and a mistake easy to feel.' },
  { id: 'pointclick', label: 'Point and click', emoji: '🖱️', niche: null, kind: 'Point & Click', effort: 2, slice: 'One scene, one interactive object and one obstacle it can solve.', line: 'Explore a small scene by selecting objects. The Action changes something in the scene and gives the player a clue.' },
  { id: 'rhythm', label: 'Rhythm', emoji: '🎵', niche: null, kind: null, effort: 2, slice: 'One short beat pattern. A bright click on the beat adds to the combo. A soft tick marks an early action and a low thud marks a late one. Both reset the combo.', line: 'Time the Action against a beat.' },
  { id: 'twinstick', label: 'Twin-stick shooter', emoji: '🎯', niche: null, kind: null, effort: 2, slice: 'One arena, one weapon and one enemy type.', line: 'The player moves and aims independently in a small arena. Enemies create pressure from more than one direction.' },
  { id: 'walking', label: 'Walking sim', emoji: '🚶', niche: null, kind: null, effort: 1, slice: 'One short route with an object that reveals a piece of the story.', line: 'Tell the story through a place and its details. Make the Action reveal a small change or clue along the route.' },
];

export const vibeOf = (id: string): Vibe | null => VIBES.find((v) => v.id === id) ?? null;
export const mechanicOf = (id: string): Mechanic | null => MECHANICS.find((m) => m.id === id) ?? null;
export const isVibeId = (id: string): boolean => id === ANY || vibeOf(id) !== null;
export const isMechanicId = (id: string): boolean => id === ANY || mechanicOf(id) !== null;

const STARTS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  action: {
    swap: 'Swap a foe onto a pulsing trap to clear one room. After the encounter, increase the orb’s range for the next room.',
  },
  shop: {
    reel: 'Place one counter beside the fishing spot. A customer orders one of the {critters}. Reel it in, put it on the counter and collect the payment.',
    trade: 'Put one good on the counter. Buy that stock from one supplier, set its price and sell one unit to a customer.',
    cook: 'Take one order at a counter, combine two ingredients and sell the finished item to the customer who ordered it.',
  },
  deck: {
    draw: 'Give the player two cards, a straight ramp and a curved ramp. Play a card to draw that kind of ramp, then guide one rolling object to the goal. Let the player pick one new ramp card on success.',
  },
  idler: {
    stack: 'Build a short stack. Make it earn income between runs in proportion to its height, then spend that income on a slower, easier-to-time dropper.',
    merge: 'Merge two matching pieces to unlock one passive producer. Show its income between runs and let the player spend it on a dropper upgrade.',
    sort: 'Sort a short belt of objects to restock one producer. Let it earn income between runs and use that income to unlock a second bin slot.',
  },
  city: {
    connect: 'Connect a home stop to a work stop. Run one rider along the route and show when the home gets service.',
    enclose: 'Claim a small block of tiles by completing a loop. Place one home and one service building inside it. Give the home service when its street connects to the other building.',
  },
  colony: {
    herd: 'Use the pen as the colony’s food source. Herd a small flock of {critters} into it, then have one settler collect food for another.',
    connect: 'Draw one route between the settlers and a resource. Watch one settler bring a load back to meet a shared need.',
    enclose: 'Claim a loop of safe ground so two settlers can gather materials inside it. Show whether their one shared need is met.',
  },
  factory: {
    connect: 'Draw a route from a source to one machine and on to a drop-off. Once connected, let carriers move parts through both legs automatically.',
    dig: 'Dig out a raw material and open a path to a processor. Let the processor automatically turn any material delivered through that path into one product.',
    draw: 'Draw a ramp that carries raw materials from a hopper to a processor. Once it is set up, run one piece through to the output automatically.',
    merge: 'Merge two raw pieces into one product. Route the product through a simple feeder that supplies the next matching piece automatically.',
    push: 'Push one input crate onto the marked intake tile. Let a machine process it automatically and deliver the result to the output.',
    sort: 'Send an incoming object to the right machine. Watch it process the object and send the product to the finished bin.',
  },
  farming: {
    herd: 'Herd a small flock into one pen. Claim one product when the flock settles, then use it to expand the pen.',
    deliver: 'Carry water to one crop plot. Pick up its harvest when ready and deliver it to the farm shed.',
  },
  cooking: {
    cook: 'Show one order, combine two ingredients at a station and serve that dish to the waiting customer.',
  },
  life: {
    trade: 'A neighbor needs one item for their daily routine. Buy it from a supplier, then sell it to the neighbor. Show the neighbor becoming more willing to trade with you after getting what they need.',
    deliver: 'Deliver one item to a neighbor who needs it that day. Show their routine change when the item arrives.',
  },
  metroidvania: {
    jump: 'Put a high ledge in the first room and teach a longer held jump in the second. Return to the first room to reach its ledge.',
    grapple: 'Put one ledge beyond the starter rope’s reach. Swing to a nearby room for a longer rope, then use it to reach the original ledge.',
  },
  precision: {
    dash: 'Build a short crossing with two narrow platforms. Dash across the gap between them while a foe crosses the route. Put the retry point on the first platform.',
  },
  platformer: {
    dash: 'Put a foe between two low platforms. Let the player dash across the gap to land safely on the second platform.',
  },
  collector: {
    catch: 'Catch a falling object to rescue the creature inside it. Give the rescued creature one trait that helps with the next catch.',
    herd: 'Herd one creature into a holding pen to catch it. Let that creature help guide the next one in.',
    possess: 'Possess one creature to learn its ability. Use that ability to reach a second creature, then let the player add it to their collection.',
  },
  tactics: {
    push: 'Take turns on a small grid. Let the player shove one crate onto a marked tile to block an opposing unit’s route, then let the unit respond.',
  },
  novel: {
    sneak: 'Have one character ask for an object from a patrolled room. Let the player accept or refuse, then give the conversation a different ending if they return unseen.',
    trade: 'A customer asks for a particular item. Let the player decide which merchant to risk approaching, then branch the conversation based on what they bring back.',
  },
  pointclick: {
    trade: 'Let a customer hint at what item they need. Check the supplier’s stock, pick the item and sell it to the customer to get a new clue.',
    swap: 'Use the swap orb on an object that blocks a doorway. Select where to stand, swap places with the object and click the doorway to inspect what it was hiding.',
  },
  walking: {
    deliver: 'Carry an object to its marked destination. Let picking it up and delivering it reveal two short details about who lives here.',
    sneak: 'Walk past one patrol to reach an object that explains why it is guarded. Let the place and that clue tell the story.',
  },
};

export function genreStart(idea: Idea, mechanic: Mechanic): { text: string; includesAction: boolean } {
  const start = STARTS[mechanic.id]?.[idea.verb.id];
  return { text: start ? fill(start, idea.verb, idea.world) : mechanic.slice, includesAction: start !== undefined };
}

/** Every pair, Vibe first. */
export function* allPairs(): Generator<[Vibe, Mechanic]> {
  for (const v of VIBES) for (const m of MECHANICS) yield [v, m];
}

// ---- the three readings ----------------------------------------------------------------------------

export type Step = 1 | 2 | 3 | 4;

/** Words for the four steps, lowest first. Sellable uses the deck's own band names (Very tough, Tough, Fair, Strong). */
export const BUILD_LABELS = ['Easy', 'Medium', 'Hard', 'Brutal'] as const;
export const VIABLE_LABELS = ['Steep climb', 'Risky', 'Worth a try', 'Go for it'] as const;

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

export const HOW = 'How we worked it out: Steam odds are the sources\' own figures for games that reached 1,000 reviews. No source counts pairs, so a pair is read between its halves and called our estimate. Hard to build is our rating. Steam Viable is our rule over both, one step lower for a crowded mechanic.';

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
    build = { step: effort, label: BUILD_LABELS[effort - 1]!, line: `${BUILD_LABELS[effort - 1]!} to build for one person.${more}`, ours: true };
  } else {
    build = { step: null, label: 'Needs a mechanic', line: 'Pick a mechanic to see how hard it is to build.', ours: true };
  }

  // Steam Viable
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
  if (vibe && mechanic) lines.push('- Build the Action and Twist inside the genre loop in step 1. Use the Vibe for mood, setting and sound.');
  else if (vibe) lines.push('- Let this set the mood, the setting and the sound. The Action and Twist decide what the player does.');
  else lines.push('- Build the Action and Twist inside the genre loop in step 1.');
  return lines;
}

/** What a screen reader hears for the pair. */
export function pairSentence(vibeId: string, mechanicId: string): string {
  const v = vibeOf(vibeId);
  const m = mechanicOf(mechanicId);
  return [v ? v.label : 'Any vibe', m ? m.label : 'any mechanic'].join(' and ');
}
