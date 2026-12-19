// The world and Action supply the compatible Vibes and Genres. Difficulty and Jam rule can rule out a Genre,
// and the Twist can prefer a narrower set among the choices that fit.

import { ANY } from './genremix.ts';
import type { Idea, Pressure } from './types.ts';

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

/** Use the preferred IDs when they overlap the base pool. Otherwise keep the base pool. */
const narrowed = (floor: readonly string[] | undefined, narrow: readonly string[]): string[] => {
  if (!floor?.length) return [];
  const shared = narrow.length ? floor.filter((id) => narrow.includes(id)) : [];
  return shared.length ? shared : [...floor];
};

/** A run clock conflicts with untimed puzzles, offline progress, and slow exploration. */
export const PRESSURE_BARS: Readonly<Record<string, readonly string[]>> = {
  timer: ['puzzle', 'walking', 'idler'],
};

const PRESSURE_CARD_BARS: Readonly<Record<string, readonly string[]>> = {
  dying_light: PRESSURE_BARS.timer,
  auto_scroll: ['metroidvania', 'walking', 'idler'],
};

const FLAVOR_BARS: Readonly<Record<string, readonly string[]>> = {
  one_screen: ['boomer'],
  one_button: ['twinstick', 'boomer'],
  no_words: ['novel'],
};

const BOSS_GENRES = new Set(['action', 'boomer', 'souls', 'survival']);

const PRESSURE_FAVORS: Readonly<Record<string, readonly string[]>> = {
  waves: ['bullet', 'td', 'twinstick'],
  chaser: ['bullet'],
  flood: ['platformer', 'precision'],
  rival: ['racing'],
  auto_scroll: ['platformer', 'precision', 'racing'],
  one_hit: ['precision'],
};

/** The Action supplies the genre, subject to the run rules and Jam rule constraints. */
export function mechanicFits({ verb, pressure, spice }: Pick<Idea, 'verb' | 'pressure' | 'spice'>, id: string, view = ANY): boolean {
  if (id === ANY) return true;
  return !!verb.mechanics?.includes(id)
    && (id !== 'boomer' || view === ANY || view === 'first')
    && !pressure.tags?.some((tag) => PRESSURE_BARS[tag]?.includes(id))
    && !PRESSURE_CARD_BARS[pressure.id]?.includes(id)
    && (spice?.id !== 'boss_only' || BOSS_GENRES.has(id))
    && (!spice || (!FLAVOR_BARS[spice.id]?.includes(id) && !spice.tags?.some((tag) => PRESSURE_BARS[tag]?.includes(id))));
}

/** These Difficulty rules already give the genre part of its core loop. */
export function pressureFavors(pressure: Pressure, id: string): boolean {
  return !!PRESSURE_FAVORS[pressure.id]?.includes(id)
    || !!pressure.tags?.some((tag) => TWIST_TASTE[tag]?.mechanic.includes(id));
}

/** The free reels can deal any of these IDs. An empty list lets that reel settle on Any. */
export function suitedLooks(idea: Idea, view = ANY): Affinity {
  const twist = twistTaste(idea.twist.tags);
  const pressure = twistTaste(idea.pressure.tags);
  const keep = (ids: readonly string[]): string[] => ids.filter((id) => mechanicFits(idea, id, view));
  const wanted = keep(narrowed(idea.verb.mechanics, twist.mechanic));
  return {
    vibe: narrowed(idea.world.genres, [...pressure.vibe, ...twist.vibe]),
    mechanic: wanted.length ? wanted : narrowed(keep(idea.verb.mechanics ?? []), pressure.mechanic),
  };
}
