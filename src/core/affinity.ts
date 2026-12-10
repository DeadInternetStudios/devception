// What already fits the idea on screen, as reel preferences.
//
// A world says which vibes it already sounds like and a verb says which genres it is honestly built on. A twist says
// what it does to the game: a beat clock wants a rhythm game, a corpse you can stand on wants a Soulslike. So the world
// and the verb are the floor, and the twist narrows the deal inside them. A library of overdue books sorted on the beat
// is dealt Mystery + Rhythm, never Space + Idler.
//
// The floor matters for coverage: the twist never adds a card the world or the verb did not already allow, so every Vibe
// and every Genre still gets dealt, and a twist with no taste of its own leaves the deal exactly as it was.

import type { Idea } from './types.ts';

/** A reel preference: the ids a reel may land on. An empty list means "no opinion". */
export interface Affinity { vibe: string[]; mechanic: string[] }

/**
 * What each twist tag does to the game. Only tags the deck actually carries are keys here; a tag nobody maps simply
 * narrows nothing. `test/affinity.test.ts` checks every key against the deck, so a typo cannot quietly stop steering.
 */
export const TWIST_TASTE: Readonly<Record<string, Affinity>> = {
  // a clock you have to hit
  rhythm: { vibe: [], mechanic: ['rhythm'] },
  music: { vibe: [], mechanic: ['rhythm'] },
  timing: { vibe: [], mechanic: ['precision', 'rhythm'] },
  // a dark room you have to read
  dark: { vibe: ['horror', 'mystery'], mechanic: ['survival'] },
  stealth: { vibe: ['horror', 'noir'], mechanic: ['survival', 'metroidvania'] },
  noise: { vibe: ['horror'], mechanic: ['survival'] },
  perception: { vibe: ['mystery', 'noir'], mechanic: ['survival'] },
  reveal: { vibe: ['mystery'], mechanic: ['pointclick', 'walking'] },
  mystery: { vibe: ['mystery', 'noir'], mechanic: ['pointclick', 'puzzle'] },
  ghost: { vibe: ['folklore', 'horror'], mechanic: ['walking', 'novel'] },
  death: { vibe: ['horror', 'surreal'], mechanic: ['souls', 'survival'] },
  memory: { vibe: ['mystery', 'surreal'], mechanic: ['puzzle', 'walking'] },
  identity: { vibe: ['folklore', 'surreal'], mechanic: ['novel', 'souls'] },
  // money, and what it costs
  greed: { vibe: ['heist'], mechanic: ['shop', 'idler'] },
  economy: { vibe: ['heist'], mechanic: ['shop', 'idler'] },
  cost: { vibe: [], mechanic: ['shop', 'survival'] },
  resource: { vibe: [], mechanic: ['factory', 'survival'] },
  risk: { vibe: ['heist'], mechanic: ['shop', 'racing'] },
  score: { vibe: [], mechanic: ['rhythm', 'action'] },
  // a crowd you move through
  crowd: { vibe: ['war', 'heist'], mechanic: ['colony', 'td'] },
  allies: { vibe: ['war'], mechanic: ['td', 'tactics'] },
  follow: { vibe: ['cozy'], mechanic: ['walking', 'city'] },
  split: { vibe: ['surreal'], mechanic: ['tactics', 'twinstick'] },
  twin: { vibe: ['surreal'], mechanic: ['tactics'] },
  // bullets, and what they do to you
  bullets: { vibe: ['war'], mechanic: ['bullet', 'twinstick'] },
  bomb: { vibe: ['war'], mechanic: ['action', 'bullet'] },
  hp: { vibe: ['war', 'horror'], mechanic: ['action', 'survival'] },
  chase: { vibe: [], mechanic: ['action', 'racing'] },
  // weight, air and water
  gravity: { vibe: ['space'], mechanic: ['platformer'] },
  physics: { vibe: ['ocean', 'space'], mechanic: ['platformer'] },
  weight: { vibe: [], mechanic: ['platformer', 'puzzle'] },
  magnet: { vibe: ['space'], mechanic: ['platformer', 'puzzle'] },
  pull: { vibe: [], mechanic: ['metroidvania', 'platformer'] },
  drift: { vibe: ['ocean'], mechanic: ['racing'] },
  weather: { vibe: ['apocalypse', 'ocean'], mechanic: ['survival'] },
  wrap: { vibe: ['space'], mechanic: ['platformer'] },
  planet: { vibe: ['space'], mechanic: ['platformer', 'colony'] },
  space: { vibe: ['space'], mechanic: ['platformer', 'colony'] },
  // time, and taking it back
  time: { vibe: ['cyberpunk', 'space'], mechanic: ['puzzle', 'racing'] },
  slowmo: { vibe: ['cyberpunk'], mechanic: ['action', 'precision'] },
  replay: { vibe: ['cyberpunk'], mechanic: ['puzzle', 'racing'] },
  rewind: { vibe: ['cyberpunk', 'surreal'], mechanic: ['puzzle', 'platformer'] },
  timer: { vibe: [], mechanic: ['racing', 'precision'] },
  loop: { vibe: ['surreal'], mechanic: ['puzzle', 'walking'] },
  // building it up and breaking it down
  build: { vibe: [], mechanic: ['city', 'factory'] },
  trap: { vibe: ['horror'], mechanic: ['td'] },
  chain: { vibe: [], mechanic: ['factory', 'puzzle'] },
  puzzle: { vibe: ['mystery'], mechanic: ['puzzle'] },
  oneshot: { vibe: [], mechanic: ['precision', 'souls'] },
  size: { vibe: [], mechanic: ['platformer'] },
  paint: { vibe: ['fantasy'], mechanic: ['puzzle'] },
  lure: { vibe: ['folklore'], mechanic: ['td'] },
  // the controls themselves
  chaos: { vibe: ['absurd', 'surreal'], mechanic: ['action'] },
  variety: { vibe: ['absurd'], mechanic: ['action'] },
  control: { vibe: ['absurd'], mechanic: ['action'] },
  ui: { vibe: ['absurd', 'surreal'], mechanic: ['puzzle'] },
  meta: { vibe: ['surreal'], mechanic: ['novel', 'walking'] },
  luck: { vibe: ['absurd'], mechanic: ['deck'] },
  comedy: { vibe: ['absurd'], mechanic: ['walking'] },
  mimic: { vibe: ['surreal'], mechanic: ['puzzle'] },
  mirror: { vibe: ['surreal'], mechanic: ['puzzle'] },
  // moving through a place
  rope: { vibe: ['pirate'], mechanic: ['metroidvania', 'platformer'] },
  trail: { vibe: [], mechanic: ['platformer', 'racing'] },
  momentum: { vibe: [], mechanic: ['racing', 'platformer'] },
  speed: { vibe: [], mechanic: ['racing'] },
  camera: { vibe: ['mystery'], mechanic: ['pointclick'] },
  pacifist: { vibe: ['cozy'], mechanic: ['puzzle', 'walking'] },
};

/** What the twist wants from each reel. Empty when it carries no tag this version maps. */
export function twistTaste(tags: readonly string[] | undefined): Affinity {
  const out: Affinity = { vibe: [], mechanic: [] };
  for (const tag of tags ?? []) {
    const taste = TWIST_TASTE[tag];
    if (!taste) continue;
    for (const id of taste.vibe) if (!out.vibe.includes(id)) out.vibe.push(id);
    for (const id of taste.mechanic) if (!out.mechanic.includes(id)) out.mechanic.push(id);
  }
  return out;
}

/** The floor, narrowed by the twist when the two overlap; the floor alone when they do not. Never a card the world or the verb did not allow. */
const narrowed = (floor: readonly string[] | undefined, narrow: readonly string[]): string[] => {
  if (!floor?.length) return [];
  const shared = narrow.length ? floor.filter((id) => narrow.includes(id)) : [];
  return shared.length ? shared : [...floor];
};

/**
 * The genres a pressure's tag takes off the table, whatever the verb would allow. A bar is only for a contradiction a
 * genre's own line states: the Puzzle line promises "no timer" and an Idler grows while the player is away, so a
 * countdown that ends the run is neither. Softer mismatches are a taste, above, and a bar never empties a deal on its
 * own: the session's own fit stands in when every genre the idea wanted is barred.
 *
 * The Walking sim line used to promise "there is no fail state" and was barred with the clock for it. Every pressure
 * carries a way to lose, so that promise was false in every deal the machine could ever print; the line dropped it
 * instead, and the bar only keeps the clock off a slow walk.
 */
export const PRESSURE_BARS: Readonly<Record<string, readonly string[]>> = {
  timer: ['puzzle', 'walking', 'idler'],
};

const barsOf = (tags: readonly string[] | undefined): Set<string> => new Set((tags ?? []).flatMap((t) => PRESSURE_BARS[t] ?? []));

/**
 * The reel preferences for a dealt idea: the world and the verb are the floor, the twist narrows inside them, the
 * pressure's tags bar the genres it cannot share a screen with, and when nothing the idea wanted survives that, the
 * genre that suits the session stands in. `rollLooks` falls back to the whole reel when a preference is empty, so a
 * preference always only ever narrows.
 */
export function suitedLooks(idea: Idea): Affinity {
  const twist = twistTaste(idea.twist?.tags);
  const pressure = twistTaste(idea.pressure?.tags);
  const bars = barsOf(idea.pressure?.tags);
  const keep = (ids: readonly string[]): string[] => ids.filter((id) => !bars.has(id));
  const wanted = keep(narrowed(idea.verb.mechanics, twist.mechanic));
  const session = keep(narrowed(idea.verb.mechanics, pressure.mechanic));
  return {
    vibe: narrowed(idea.world.genres, [...pressure.vibe, ...twist.vibe]),
    mechanic: wanted.length ? wanted : session.length ? session : narrowed(idea.verb.mechanics, twist.mechanic),
  };
}
