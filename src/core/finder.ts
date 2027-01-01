import { mechanicFits } from './affinity.ts';
import type { Engine } from './engine.ts';
import { ANY, mechanicOf, vibeOf } from './genremix.ts';
import { pick, rngFromString, shuffle } from './rng.ts';
import { CODE_RE } from './rolls.ts';
import { firstRoom, roomTitle, hook, pressureLine, titleFor, who } from './text.ts';
import { emptyRecent, SLOTS } from './types.ts';
import type { Aff, Card, Idea, Locks, Pressure, Rng, Settings, SlotName, Spice, Twist, Verb, World } from './types.ts';
import { rotateActions } from './variety.ts';

export interface FinderOptions {
  banned: ReadonlySet<string>;
  mechanic?: string;
  seed: string;
}

interface PressureChoice {
  pressure: Pressure;
  aff: Aff[];
  spices: Spice[];
}

function available<C extends Card>(cards: readonly C[], slot: SlotName, filter: C | undefined, banned: ReadonlySet<string>): C[] {
  return cards.filter((card) => !card.retired && (!filter || card.id === filter.id) && !banned.has(`${slot}:${card.id}`));
}

function dealPair(
  engine: Engine, settings: Settings, verb: Verb, twist: Twist, pressureChoices: PressureChoice[],
  worlds: World[], allowNoSpice: boolean, rng: Rng,
): Idea | undefined {
  const choices = shuffle(pressureChoices.filter(({ aff }) => engine.fits(twist, verb, aff)), rng);
  for (const withSpice of [true, false]) {
    if (!withSpice && !allowNoSpice) break;
    for (const world of worlds) {
      for (const { pressure, spices } of choices) {
        const flavors = withSpice ? shuffle(spices, rng) : [null];
        for (const spice of flavors) {
          const idea = { verb, twist, pressure, world, spice };
          if (engine.valid(idea, settings)) return idea;
        }
      }
    }
  }
}

function mixActions(groups: Map<Verb, Idea[]>, rng: Rng): Idea[] {
  const ideas: Idea[] = [];
  const recent = emptyRecent();
  while (groups.size) {
    const round = shuffle([...groups.keys()], rng);
    while (round.length) {
      const verb = rotateActions(round.slice(0, 5), recent)[0];
      round.splice(round.indexOf(verb), 1);
      const group = groups.get(verb)!;
      ideas.push(group.pop()!);
      if (!group.length) groups.delete(verb);
      recent.verb.unshift(verb.id);
      if (recent.verb.length > 12) recent.verb.pop();
    }
  }
  return ideas;
}

/** Deal a real representative of every reachable Action and Twist pair. */
export function findIdeas(engine: Engine, settings: Settings, filters: Locks, options: FinderOptions): Idea[] {
  const { deck } = engine;
  const { banned, mechanic = ANY, seed } = options;
  const pin = engine.jamPin(settings);
  const jamOn = engine.jamOn(settings);
  if (pin && filters.spice !== undefined && filters.spice?.id !== pin.id) return [];
  if (!jamOn && filters.spice) return [];

  const fixedSpice = pin ?? filters.spice;
  const allowNoSpice = !fixedSpice;
  const spices = jamOn && fixedSpice !== null
    ? available(deck.spices, 'spice', fixedSpice, banned).filter((spice) => engine.supportsFlavorInput(spice, settings.input))
    : [];
  if (!spices.length && !allowNoSpice) return [];

  const verbs = available(deck.verbs, 'verb', filters.verb, banned).filter((verb) => engine.supportsInput(verb, settings.input));
  const twists = available(deck.twists, 'twist', filters.twist, banned);
  const pressures = available(deck.pressures, 'pressure', filters.pressure, banned);
  const worlds = available(deck.worlds, 'world', filters.world, banned);
  if (!worlds.length) return [];

  // Worlds only change hard validity when a clash involves their ID or a tag they supply.
  const worldKeys = new Set(worlds.flatMap((world) => [`world:${world.id}`, ...(world.tags ?? []).map((tag) => `tag:${tag}`)]));
  const worldClashes = deck.clashes.some((pair) => pair.some((key) => worldKeys.has(key)));
  const rng = rngFromString(seed);
  const groups = new Map<Verb, Idea[]>();
  for (const verb of verbs) {
    const pressureChoices: PressureChoice[] = [];
    for (const pressure of pressures) {
      if (!engine.fits(pressure, verb, verb.aff) || !mechanicFits({ verb, pressure, spice: null }, mechanic, settings.view)) continue;
      const aff = engine.affFor(verb, pressure);
      pressureChoices.push({
        pressure, aff,
        spices: spices.filter((spice) => engine.fits(spice, verb, aff) && mechanicFits({ verb, pressure, spice }, mechanic, settings.view)),
      });
    }
    if (!pressureChoices.length) continue;

    const fitting = worlds.filter((world) => world.fits.includes(verb.id));
    const other = worlds.filter((world) => !world.fits.includes(verb.id));
    const group: Idea[] = [];
    for (const twist of shuffle(twists, rng)) {
      const pairRng = rngFromString(`${seed}:${verb.id}:${twist.id}`);
      const orderedWorlds = worldClashes
        ? [...shuffle(fitting, pairRng), ...shuffle(other, pairRng)]
        : [pick(fitting.length ? fitting : worlds, pairRng)];
      const idea = dealPair(engine, settings, verb, twist, pressureChoices, orderedWorlds, allowNoSpice, pairRng);
      if (idea) group.push(idea);
    }
    if (group.length) groups.set(verb, group);
  }
  return mixActions(groups, rng);
}

/** Look up a ticket with all five slots fixed, even if it is outside the current browse batch. */
export function findByCode(engine: Engine, settings: Settings, filters: Locks, options: FinderOptions, query: string): Idea[] | undefined {
  const code = query.trim().toUpperCase().replace(/^DC-/, '');
  if (!CODE_RE.test(code)) return undefined;

  const decoded = engine.decode(code);
  if (!decoded.ok) return [];
  const { idea } = decoded;
  if (SLOTS.some((slot) => filters[slot] !== undefined && filters[slot]?.id !== idea[slot]?.id)) return [];
  return findIdeas(engine, settings, idea, options);
}

const words = (value: string): string[] => value.normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '').match(/[\p{L}\p{N}]+/gu) ?? [];
const searchIndex = (text: string): string => ` ${words(text).join(' ')}`;

function searchTitle(idea: Idea): string {
  const { verb, twist, pressure, world, spice } = idea;
  const code = `${verb.code}${twist.code}-${pressure.code}${world.code}-${spice?.code ?? '00'}`;
  return words(titleFor(idea, code)).join(' ');
}

function rowText(idea: Idea, title: string): string[] {
  const { verb, twist, pressure, world, spice } = idea;
  return [title, verb.name, twist.name, pressure.name, world.name, spice?.name ?? '', hook(idea)];
}

function searchDetails(idea: Idea): { lines: string[]; genres: string[] } {
  const { verb, world } = idea;
  const mechanics = (verb.mechanics ?? []).filter((id) => mechanicFits(idea, id)).map((id) => mechanicOf(id)?.label ?? id);
  const vibes = (world.genres ?? []).map((id) => vibeOf(id)?.label ?? id);
  return { lines: [firstRoom(idea), roomTitle(idea), who(idea), pressureLine(idea)], genres: [...mechanics, ...vibes, verb.genre] };
}

/** Match all search terms, keeping the browse order and putting exact titles first. */
export function searchIdeas(ideas: readonly Idea[], query: string): Idea[] {
  const terms = words(query);
  if (!terms.length) return ideas.slice();

  const exact: Idea[] = [];
  const matches: Idea[] = [];
  const phrase = terms.join(' ');
  for (const idea of ideas) {
    const title = searchTitle(idea);
    if (title === phrase) {
      exact.push(idea);
      continue;
    }
    const { lines, genres } = searchDetails(idea);
    const index = searchIndex([...rowText(idea, title), ...lines, ...genres].join(' '));
    if (terms.every((term) => index.includes(` ${term}`))) matches.push(idea);
  }
  return [...exact, ...matches];
}

const sentences = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'sentence' }) : undefined;

/** Explain search terms the finder row's title, names and hook do not show. */
export function searchContext(idea: Idea, query: string): string {
  const terms = [...new Set(words(query))];
  if (!terms.length) return '';

  const row = searchIndex(rowText(idea, searchTitle(idea)).join(' '));
  let missing = terms.filter((term) => !row.includes(` ${term}`));
  if (!missing.length) return '';

  const { lines, genres } = searchDetails(idea);
  const excerpts = sentences ? lines.flatMap((line) => Array.from(sentences.segment(line), ({ segment }) => segment.trim())) : lines;
  const fragments = [...genres, ...excerpts].sort((a, b) => a.length - b.length).map((text) => ({ text, index: searchIndex(text) }));
  const evidence: string[] = [];
  while (missing.length) {
    let best = '';
    let remaining = missing;
    for (const { text, index } of fragments) {
      const uncovered = missing.filter((term) => !index.includes(` ${term}`));
      if (uncovered.length >= remaining.length) continue;
      best = text;
      remaining = uncovered;
      if (!remaining.length) break;
    }
    if (!best) return '';
    evidence.push(best);
    missing = remaining;
  }
  return evidence.join(' · ');
}
