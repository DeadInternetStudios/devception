// What the cards say to each other.
//
// The generator's rules (needs, avoid, clashes) are declarations in data/deck.json, and the engine enforces them on every
// deal. They cannot enforce a disagreement nobody wrote down: "One screen — everything happens on one screen, no
// scrolling" paired with "The screen scrolls on its own" is two true cards and one impossible game. Nothing in the deck
// notices that, because both cards are individually fine.
//
// So each disagreement is written here, by hand, as a pair of cards and the exact sentence from each one. The audit
// (auditPairs below, run by scripts/coherence.mjs and by test/coherence.test.ts inside npm run check) checks four things
// and fails loudly on any of them:
//   1. both sentences still exist in the cards, so a copy edit cannot leave a rule quietly pointing at nothing;
//   2. the engine refuses to deal the pair, under every deal the site can be asked for and every seed;
//   3. a pair the deck already declares is reported, not hidden: the entry documents that rule and holds the words to it;
//   4. no clash in the deck is one that can never fire (two cards of one slot, or a tag no card carries), because a dead
//      rule reads like a guarantee and enforces nothing.
//
// An entry is not a style opinion ("a cozy world with a grim twist is the product"). It is a claim that cannot be true at
// the same time as the other claim. A rate may be slowed by another card (an autoscroll whose camera inherits a 5% time
// scale is a design, not a contradiction); a promise of "never stops" cannot. That distinction is the whole judgement.

import type { AnyCard, Card, Deck, Locks, Pressure, RolledIdea, Settings, SlotName, Spice, Twist, Verb, World } from './types.ts';
import { DEFAULT_SETTINGS, emptyRecent } from './types.ts';
import type { Engine } from './engine.ts';
import { rngFromString } from './rng.ts';

export interface Disagreement {
  /** 'slot:id', the same shape the deck's clashes use, for example 'spice:one_screen'. */
  a: string;
  /** The sentence from card A, verbatim, so rewriting the card fails this audit instead of silently dropping the rule. */
  quoteA: string;
  b: string;
  quoteB: string;
  /** One line for the failure output: what cannot both be true. */
  why: string;
}

/** Every string a card carries, flattened, for quote checks. Placeholders ({foes}, {noun}) stay as written. */
export const textOf = (card: Card): string => JSON.stringify(card);

export const DISAGREEMENTS: readonly Disagreement[] = [
  {
    a: 'spice:no_killing',
    quoteA: 'Nothing in the game can be killed or destroyed by the player.',
    b: 'twist:wrecking_ball',
    quoteB: 'it smashes whatever it hits',
    why: 'the ball breaks walls on contact in a game where the player cannot destroy anything',
  },
  {
    a: 'spice:ten_levels',
    quoteA: 'Ten hand-made levels under 20 seconds each',
    b: 'twist:loop_30',
    quoteB: 'Every 30 seconds the level resets to its start state.',
    why: 'the level ends at least ten seconds before it could loop',
  },
  {
    a: 'spice:ten_levels',
    quoteA: 'Ten hand-made levels under 20 seconds each',
    b: 'twist:rule_shift',
    quoteB: 'a new random rule kicks in every 20 seconds',
    why: 'the first change would arrive after the player left the room',
  },
  {
    a: 'spice:one_screen',
    quoteA: 'Everything happens on one screen. No scrolling, no moving camera.',
    b: 'pressure:auto_scroll',
    quoteB: 'The screen scrolls on its own',
    why: 'one screen with no scrolling, and a screen that scrolls whether you like it or not',
  },
  {
    a: 'twist:time_moves',
    quoteA: 'Every timer, foe and physics step uses this time scale.',
    b: 'pressure:countdown',
    quoteB: 'A 30-second timer ticks down in real time.',
    why: 'the pressure uses a real-time clock, while the twist slows gameplay timers to 5% between actions',
  },
  {
    a: 'twist:health_ammo',
    quoteA: 'A {noun} that scores refunds 2 HP. At 0 HP the run ends.',
    b: 'pressure:one_hit',
    quoteB: 'One mistake and it',
    why: 'a pool of ten that survives nine mistakes, and a run that ends on the first',
  },
  {
    a: 'twist:inherit',
    quoteA: 'when a foe kills you, you come back in its body',
    b: 'pressure:one_hit',
    quoteB: 'One mistake and it',
    why: 'coming back when you die, and a run that ends when you die',
  },
  {
    a: 'twist:rewind_statue',
    quoteA: 'you can rewind three seconds',
    b: 'pressure:one_hit',
    quoteB: 'One mistake and it',
    why: 'a mistake you can take back, and a run that is over the moment you make it',
  },
  {
    a: 'pressure:limited_moves',
    quoteA: 'You only get 12 {nouns} to finish each level.',
    b: 'twist:exactly_one',
    quoteB: 'you get exactly one {noun} per level',
    why: 'twelve moves per level, and exactly one',
  },
  {
    a: 'twist:pacifist',
    quoteA: "you can't hurt the {foes}, only trick them into hurting each other",
    b: 'verb:shoot',
    quoteB: 'blast {foes} with a single weapon',
    why: 'a weapon you blast them with, and a rule that says you cannot hurt them',
  },
  {
    a: 'spice:no_words',
    quoteA: 'No text anywhere in the game, not even the title or the score.',
    b: 'verb:trade',
    quoteB: 'check prices',
    why: 'prices you have to read, and a game with no text at all',
  },
  {
    a: 'spice:no_words',
    quoteA: 'No text anywhere in the game, not even the title or the score.',
    b: 'verb:cook',
    quoteB: 'read the order',
    why: 'orders you have to read, and a game with no text at all',
  },
];

export interface Audit {
  /** Things that are broken now, printed and exited on by scripts/coherence.mjs. */
  failures: string[];
  /** True but worth a look: a table entry the deck already declares, for example. */
  notes: string[];
  /** Rules that cannot fire: a clash between two cards of one slot, or on a tag no card carries. */
  dead: string[];
}

const slotsOf = (side: string): string | null => (side.startsWith('tag:') ? null : side.split(':')[0]);

/** Every deal the site can be asked for: three scopes, three weirdness settings, five input methods, spice on or off. */
export const ALL_DEALS: readonly Settings[] = ['hour', 'weekend', 'week']
  .flatMap((scope) => ['grounded', 'fresh', 'unhinged'].flatMap((weirdness) => ['any', 'mouse', 'keys', 'touch', 'onebutton'].flatMap((input) => [true, false].map((spice) => ({ ...DEFAULT_SETTINGS, scope, weirdness, input, spice } as Settings)))));

/**
 * The audit. Same code the CLI prints and the test asserts, so a change here lands in npm run check.
 *
 * Settings are the deals to try; perSetting is how many seeds each one gets. Locking both cards of a pair is the
 * only way to ask the engine about that pair specifically: a roll that comes back ok is a deal that contains both.
 */
export const auditPairs = (deck: Deck, engine: Engine, settings: readonly Settings[], perSetting: number): Audit => {
  const failures: string[] = [];
  const notes: string[] = [];
  const dead: string[] = [];
  const card = (ref: string): Card | null => engine.get(ref.split(':')[0] as SlotName, ref.split(':')[1]) ?? null;

  // 1. the table still describes the cards.
  for (const d of DISAGREEMENTS) {
    for (const [ref, quote] of [[d.a, d.quoteA], [d.b, d.quoteB]] as const) {
      const c = card(ref);
      if (!c) { failures.push(ref + ': no such card, so "' + quote + '" cannot be checked'); continue; }
      if (!textOf(c).includes(quote)) failures.push(ref + ' (' + c.name + '): "' + quote + '" is no longer in the card. Re-read the pair and update the table.');
    }
    if (d.a === d.b) failures.push(d.a + ': a card cannot disagree with itself here');
  }

  // 2. is the pair already declared? Then the table entry documents the rule rather than adding one.
  const declared = new Set(deck.clashes.flatMap(([a, b]) => [a + '+' + b, b + '+' + a]));
  for (const d of DISAGREEMENTS) {
    if (declared.has(d.a + '+' + d.b)) notes.push(d.a + ' + ' + d.b + ': already a declared clash, so the entry is documentation');
  }

  // 3. the engine refuses to deal the pair, under every setting and seed. A refusal has to be a pair rule
  // ("X and Y never go together"), not a side effect of a full budget or a strange twist, or the pair only looks
  // refused under these settings.
  for (const d of DISAGREEMENTS) {
    const a = card(d.a);
    const b = card(d.b);
    if (!a || !b || slotsOf(d.a) === slotsOf(d.b)) continue;
    const locks: Locks = {};
    const lock = (side: string, c: Card): void => {
      const slot = slotsOf(side);
      if (slot === 'verb') locks.verb = c as Verb;
      if (slot === 'twist') locks.twist = c as Twist;
      if (slot === 'pressure') locks.pressure = c as Pressure;
      if (slot === 'world') locks.world = c as World;
      if (slot === 'spice') locks.spice = c as Spice;
    };
    lock(d.a, a);
    lock(d.b, b);
    // A spice only exists when the spice slot is on, so the spice-off deals cannot course it, locked or not.
    const needsSpice = slotsOf(d.a) === 'spice' || slotsOf(d.b) === 'spice';
    let rolls = 0;
    let dealt = 0;
    let pairRefusal = 0;
    const example: RolledIdea[] = [];
    for (const s of settings) {
      if (needsSpice && !s.spice) continue;
      for (let i = 0; i < perSetting; i++) {
        rolls++;
        const r = engine.roll(s, locks, emptyRecent(), rngFromString(d.a + '+' + d.b + '+' + i));
        if (r.ok) { dealt++; if (example.length < 1) example.push(r.idea); continue; }
        if (r.kind === 'pair') pairRefusal++;
      }
    }
    if (!rolls) { notes.push(d.a + ' + ' + d.b + ': never rolled, no setting can course both slots'); continue; }
    if (dealt) {
      const e = example[0];
      const cards = [e.verb.name, e.twist.name, e.pressure.name, e.world.name, e.spice ? e.spice.name : null].filter(Boolean);
      failures.push(d.a + ' + ' + d.b + ' is dealt: ' + d.why + '. Example: ' + cards.join(' / '));
    } else if (!pairRefusal) {
      notes.push(d.a + ' + ' + d.b + ': refused, but never by a pair rule. Check it is refused for a reason.');
    }
  }

  // 4. rules that can never fire. A clash names two cards that must never be dealt together; if both names are in the
  // same slot they can never be dealt together anyway, so no deal changes when the rule is removed. The deck lint
  // checks that a clash names cards and tags it knows, not that the two sides can ever meet.
  const tags = new Set<string>();
  for (const key of Object.keys(deck)) {
    if (!Array.isArray(deck[key as keyof Deck])) continue;
    for (const c of deck[key as keyof Deck] as AnyCard[]) {
      for (const t of c.tags ?? []) tags.add(t);
      for (const t of (c as Verb).aff ?? []) tags.add(t);
      if ((c as Verb).genre) tags.add((c as Verb).genre);
      if ((c as Twist).tension) tags.add((c as Twist).tension);
      for (const t of (c as Pressure).adds ?? []) tags.add(t);
    }
  }
  for (const [x, y] of deck.clashes) {
    const sx = slotsOf(x);
    const sy = slotsOf(y);
    if (sx && sy && sx === sy) dead.push(x + ' + ' + y + ': both sides are ' + sx + ' cards, so this clash can never fire');
    for (const side of [x, y]) {
      if (side.startsWith('tag:') && !tags.has(side.slice(4))) dead.push(x + ' + ' + y + ': ' + side + ' is on no card, so this clash can never fire');
    }
  }

  return { failures, notes, dead };
};
