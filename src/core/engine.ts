// The generator. Validity is a hard filter, scoring only shifts the odds (docs/spec.md, "The generator heuristic").
// Everything here is a pure function of the deck, the settings, the locks, the history and an RNG.
// `createEngine(deck)` takes the deck as an argument so tests can run it on a damaged copy.

import type {
  Aff, AnyCard, Card, Conflict, Deck, Idea, Input, Locks, Pressure, Rarity, Recent, RolledIdea, RollResult,
  Rng, Scored, Settings, SlotName, Spice, Synergy, Twist, Verb, World,
} from './types.ts';
import { SLOTS } from './types.ts';
import { pick, shuffle, weightedPick } from './rng.ts';
import { mechanicFits, pressureFavors } from './affinity.ts';
import { ANY } from './genremix.ts';
import { rotateActions, rotateRooms } from './variety.ts';

const AUDIENCE_LIFT = 0.4;

const AFF_WORDS: Record<Aff, string> = {
  avatar: 'a character you steer', moves: 'a moving character', topdown: 'a top-down view', dirs: 'directional input',
  aim: 'aiming', discrete: 'distinct, countable actions', place: 'placing things', projectile: 'projectiles',
  physics: 'physics', gravity: 'gravity', grid: 'a grid', turns: 'turns', realtime: 'real-time play',
  targets: 'targets', build: 'building', crowd: 'a crowd', timing: 'timing', foes: 'enemies',
  economy: 'an economy', orders: 'orders', travel: 'travel', always_on: 'an always-on action',
};
const INPUT_WORDS = { mouse: 'a mouse', keys: 'a keyboard', touch: 'touch', onebutton: 'one button' } as const;
const FLAVOR_INPUTS: Readonly<Record<string, { allows: readonly Input[]; requires: string }>> = {
  couch_coop: { allows: ['keys'], requires: 'a keyboard' },
  mouse_only: { allows: ['mouse', 'onebutton'], requires: 'a mouse' },
  phone_first: { allows: ['touch', 'mouse', 'onebutton'], requires: 'touch or a mouse' },
};
/** Player-facing reel names. */
const SLOT_WORD: Record<SlotName, string> = { verb: 'action', twist: 'twist', pressure: 'difficulty', world: 'world', spice: 'jam rule' };

export const affWord = (a: Aff): string => AFF_WORDS[a] ?? a;

const isSubset = <T>(need: readonly T[] | undefined, have: readonly T[]): boolean => !need || need.every((x) => have.includes(x));
const intersects = <T>(a: readonly T[] | undefined, b: readonly T[]): boolean => !!a && a.some((x) => b.includes(x));
const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0);
const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
const listWords = (xs: string[]): string => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const orWords = (xs: string[]): string => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} or ${xs[xs.length - 1]}`);

export interface Violation { kind: Conflict['kind']; message: string; slots: SlotName[] }

export interface PickerEntry { card: AnyCard; ok: boolean; reason: string | null; banned: boolean; current: boolean }

type ValidationSettings = Pick<Settings, 'scope' | 'weirdness'> & Partial<Pick<Settings, 'input'>>;

export function createEngine(deck: Deck) {
  const T = deck.tuning;
  const lists: Record<SlotName, AnyCard[]> = {
    verb: deck.verbs, twist: deck.twists, pressure: deck.pressures, world: deck.worlds, spice: deck.spices,
  };
  const active: Record<SlotName, AnyCard[]> = {
    verb: deck.verbs.filter((c) => !c.retired),
    twist: deck.twists.filter((c) => !c.retired),
    pressure: deck.pressures.filter((c) => !c.retired),
    world: deck.worlds.filter((c) => !c.retired),
    spice: deck.spices.filter((c) => !c.retired),
  };
  const byId: Record<SlotName, Map<string, AnyCard>> = {
    verb: new Map(), twist: new Map(), pressure: new Map(), world: new Map(), spice: new Map(),
  };
  const byCode: Record<SlotName, Map<string, AnyCard>> = {
    verb: new Map(), twist: new Map(), pressure: new Map(), world: new Map(), spice: new Map(),
  };
  for (const slot of SLOTS) for (const c of lists[slot]) { byId[slot].set(c.id, c); byCode[slot].set(c.code, c); }

  const clashSet = new Set(deck.clashes.map(([a, b]) => `${a}|${b}`));

  /** The jam rule pinned in Tune, or null when Any or None is chosen, or the deck has no such card. */
  function jamPin(settings: Pick<Settings, 'jamRule'>): Spice | null {
    if (settings.jamRule === 'any' || settings.jamRule === 'none') return null;
    return (active.spice as Spice[]).find((c) => c.id === settings.jamRule) ?? null;
  }
  /** A pinned rule, or the jam-rule switch being on, lets the next roll deal a jam rule. None turns it off; Any uses the switch. */
  function jamOn(settings: Pick<Settings, 'jamRule' | 'spice'>): boolean {
    return jamPin(settings) !== null || (settings.jamRule !== 'none' && settings.spice);
  }

  // ---- affordances and fit -------------------------------------------------------------

  /** The affordances available to twists and spices: the verb's own, plus what the pressure adds. */
  const affFor = (verb: Verb, pressure: Pressure | null): Aff[] =>
    pressure?.adds?.length ? Array.from(new Set<Aff>([...verb.aff, ...pressure.adds])) : verb.aff;

  function fits(card: Card, verb: Verb, aff: readonly Aff[]): boolean {
    return isSubset(card.needs, aff)
      && (!card.needsAny || card.needsAny.length === 0 || intersects(card.needsAny, aff))
      && !intersects(card.avoid, aff)
      && !(card.avoidIds?.includes(verb.id))
      && !intersects(card.avoidTags, verb.tags ?? [])
      && isSubset(card.needsInput, verb.inputs);
  }

  /** The plain-words reason a card does not fit a verb, or null when it fits. */
  function fitReason(card: Card, verb: Verb, aff: readonly Aff[]): string | null {
    const missing = (card.needs ?? []).filter((a) => !aff.includes(a));
    if (missing.length) return `${card.name} needs ${listWords(missing.map(affWord))}, and ${verb.name} does not give it.`;
    if (card.needsAny?.length && !intersects(card.needsAny, aff)) {
      return `${card.name} needs ${orWords(card.needsAny.map(affWord))}, and ${verb.name} gives none of them.`;
    }
    const bad = (card.avoid ?? []).filter((a) => aff.includes(a));
    if (bad.length) return `${card.name} can't be used with ${listWords(bad.map(affWord))}, and ${verb.name} has it.`;
    if (card.avoidIds?.includes(verb.id)) return `${card.name} never pairs with ${verb.name}.`;
    const tag = (card.avoidTags ?? []).find((t) => verb.tags?.includes(t));
    if (tag) return `${card.name} does not suit ${tag} actions like ${verb.name}.`;
    const input = (card.needsInput ?? []).find((i) => !verb.inputs.includes(i));
    if (input) return `${card.name} needs an action you can play with ${INPUT_WORDS[input]}, and ${verb.name} can't.`;
    return null;
  }

  // ---- keys, costs, weirdness ----------------------------------------------------------

  // The keys that one card contributes never change, so they are built once per card and idea keys are cheap unions.
  const ownKeys = new Map<AnyCard, string[]>();
  function keysOfCard(slot: SlotName, c: AnyCard): string[] {
    let k = ownKeys.get(c);
    if (!k) {
      k = [`${slot}:${c.id}`];
      for (const t of c.tags ?? []) k.push(`tag:${t}`);
      if (slot === 'verb') {
        for (const a of (c as Verb).aff) k.push(`tag:${a}`);
        k.push(`tag:${(c as Verb).genre}`);
      } else if (slot === 'twist') k.push(`tag:${(c as Twist).tension}`);
      else if (slot === 'pressure') for (const a of (c as Pressure).adds ?? []) k.push(`tag:${a}`);
      ownKeys.set(c, k);
    }
    return k;
  }

  const keyCache = new WeakMap<object, Set<string>>();

  /** `verb:id`, `twist:id` and so on, plus `tag:x` for tags, affordances, the twist's tension and the verb's genre. */
  function cardKeys(idea: Idea): Set<string> {
    let k = keyCache.get(idea);
    if (k) return k;
    k = new Set<string>();
    for (const slot of SLOTS) {
      const c = idea[slot];
      if (!c) continue;
      for (const key of keysOfCard(slot, c)) k.add(key);
    }
    keyCache.set(idea, k);
    return k;
  }

  const costs = (idea: Idea): number =>
    (idea.verb.cost ?? 0) + (idea.twist.cost ?? 0) + (idea.pressure.cost ?? 0) + (idea.spice?.cost ?? 0);
  const weirds = (idea: Idea): number =>
    (idea.twist.weird ?? 0) + (idea.world.weird ?? 0) + (idea.pressure.weird ?? 0) + (idea.spice?.weird ?? 0);

  // Pair tables are indexed by their first key, so a lookup touches only the keys an idea has.
  const clashByA = new Map<string, string[]>();
  for (const [a, b] of deck.clashes) clashByA.set(a, [...(clashByA.get(a) ?? []), b]);
  const synByA = new Map<string, Synergy[]>();
  const synOrder = new Map<Synergy, number>();
  deck.synergies.forEach((s, i) => {
    synOrder.set(s, i);
    synByA.set(s.a, [...(synByA.get(s.a) ?? []), s]);
  });

  function clashing(idea: Idea): [string, string] | null {
    const keys = cardKeys(idea);
    for (const a of keys) {
      const list = clashByA.get(a);
      if (list) for (const b of list) if (keys.has(b)) return [a, b];
    }
    return null;
  }

  function matchedSynergies(idea: Idea): Synergy[] {
    const keys = cardKeys(idea);
    const out: Synergy[] = [];
    for (const a of keys) {
      const list = synByA.get(a);
      if (list) for (const s of list) if (keys.has(s.b)) out.push(s);
    }
    return out;
  }

  // ---- validity ------------------------------------------------------------------------

  const supportsInput = (verb: Verb, input: Settings['input']): boolean => input === 'any' || verb.inputs.includes(input);

  function supportsFlavorInput(spice: Spice | null | undefined, input: Settings['input']): boolean {
    const rule = spice ? FLAVOR_INPUTS[spice.id] : undefined;
    return input === 'any' || !rule || rule.allows.includes(input);
  }

  const secondControl = new Set(['time_is_money', 'rewind_statue', 'shuffle_controls']);
  const supportsTwistInput = (twist: Twist | undefined, input: Settings['input']): boolean =>
    input !== 'onebutton' || !twist || !secondControl.has(twist.id);

  function inputViolation(verb: Verb | undefined, twist: Twist | undefined, spice: Spice | null | undefined, input: Settings['input']): Violation | null {
    if (input === 'any') return null;
    if (verb && !supportsInput(verb, input)) {
      const inputs = orWords(verb.inputs.map((id) => INPUT_WORDS[id]));
      return { kind: 'input', message: `${verb.name} works with ${inputs}. Change the input in Tune or unlock ${verb.name}.`, slots: ['verb'] };
    }
    if (spice && !supportsFlavorInput(spice, input)) {
      return { kind: 'input', message: `${spice.name} needs ${FLAVOR_INPUTS[spice.id].requires}. Change the input in Tune or unlock ${spice.name}.`, slots: ['spice'] };
    }
    if (twist && !supportsTwistInput(twist, input)) {
      return { kind: 'input', message: `${twist.name} needs more than one control. Change the input in Tune or unlock ${twist.name}.`, slots: ['twist'] };
    }
    return null;
  }

  /** Fit and clash rules only. Scope and weirdness are settings, so they are not part of the card rules. */
  function coreValid(idea: Idea): boolean {
    const aff = affFor(idea.verb, idea.pressure);
    if (!fits(idea.pressure, idea.verb, idea.verb.aff)) return false;
    if (!fits(idea.twist, idea.verb, aff)) return false;
    if (idea.spice && !fits(idea.spice, idea.verb, aff)) return false;
    return clashing(idea) === null;
  }

  function valid(idea: Idea, settings: ValidationSettings): boolean {
    const input = settings.input ?? 'any';
    return supportsInput(idea.verb, input)
      && supportsFlavorInput(idea.spice, input)
      && supportsTwistInput(idea.twist, input)
      && coreValid(idea)
      && !(settings.weirdness === 'grounded' && (idea.twist.weird ?? 0) >= 3)
      && costs(idea) <= T.scopeBudget[settings.scope];
  }

  const cardName = (key: string): string => {
    const [slot, id] = key.split(':');
    return (byId[slot as SlotName]?.get(id)?.name) ?? key;
  };

  /** The first rule an idea breaks, in plain words, with the slots that could be unlocked to fix it. */
  function whyInvalid(idea: Idea, settings: ValidationSettings): Violation | null {
    const { verb, twist, pressure, spice } = idea;
    const input = inputViolation(verb, twist, spice, settings.input ?? 'any');
    if (input) return input;
    const p = fitReason(pressure, verb, verb.aff);
    if (p) return { kind: 'pair', message: p, slots: ['verb', 'pressure'] };
    const aff = affFor(verb, pressure);
    const t = fitReason(twist, verb, aff);
    if (t) {
      // The pressure is part of the fix only when it adds affordances that the twist might have used.
      const slots: SlotName[] = (pressure.adds?.length ?? 0) > 0 ? ['verb', 'pressure', 'twist'] : ['verb', 'twist'];
      return { kind: 'pair', message: t, slots };
    }
    if (spice) {
      const s = fitReason(spice, verb, aff);
      if (s) return { kind: 'pair', message: s, slots: ['verb', 'spice'] };
    }
    const c = clashing(idea);
    if (c) {
      const slots = c.map((k) => k.split(':')[0]).filter((s): s is SlotName => (SLOTS as readonly string[]).includes(s));
      return { kind: 'pair', message: `${cardName(c[0])} and ${cardName(c[1])} never go together.`, slots: slots.length === 2 ? slots : ['twist', 'pressure'] };
    }
    if (settings.weirdness === 'grounded' && (twist.weird ?? 0) >= 3) {
      return { kind: 'grounded', message: `${twist.name} is too strange for Grounded. Pick Fresh or Unhinged.`, slots: ['twist'] };
    }
    const cost = costs(idea);
    if (cost > T.scopeBudget[settings.scope]) {
      return { kind: 'budget', message: `These cards add up to ${cost} points of work. This build holds ${T.scopeBudget[settings.scope]}.`, slots: ['verb', 'twist', 'pressure', 'spice'] };
    }
    return null;
  }

  // ---- market --------------------------------------------------------------------------

  function bestNiche(verb: Verb): { key: string; ratio: number } | null {
    let best: { key: string; ratio: number } | null = null;
    for (const key of verb.niches ?? []) {
      const n = deck.market.niches[key];
      if (n && (!best || n.ratio > best.ratio)) best = { key, ratio: n.ratio };
    }
    return best;
  }

  function band(ratio: number): 'Strong' | 'Fair' | 'Tough' | 'Very tough' {
    for (const b of deck.market.bands) if (ratio >= b.min) return b.label;
    return deck.market.bands[deck.market.bands.length - 1].label;
  }

  function marketSignal(idea: Idea, goal: Settings['goal']): number {
    const best = bestNiche(idea.verb);
    let signal = best ? clamp(Math.log2(best.ratio), -2, 2) : deck.market.unknownSignal;
    if (goal === 'ship' && idea.world.audience?.length) signal += AUDIENCE_LIFT;
    return signal;
  }

  // ---- scoring -------------------------------------------------------------------------

  const seenCount = (idea: Idea, recent: Recent): number => {
    let n = 0;
    for (const slot of SLOTS) {
      const c = idea[slot];
      if (!c) continue;
      for (const id of recent[slot].slice(0, 15)) if (id === c.id) n++;
    }
    return n;
  };

  /**
   * The noise-free quality of an idea. Rarity comes from this alone and always at Fresh weirdness,
   * so one idea has one rarity on every device and in every link, whatever the viewer's settings.
   */
  function analyze(idea: Idea): { spark: number; rarity: Rarity; reasons: string[]; syn: number; fit: boolean; clone: boolean; off: number } {
    const matched = matchedSynergies(idea);
    const syn = sum(matched.map((m) => m.bonus));
    const fit = idea.world.fits.includes(idea.verb.id);
    const clone = !!idea.pressure.genreHint?.includes(idea.verb.genre) && idea.twist.weird === 1;
    const off = Math.abs(weirds(idea) - T.weirdTarget.fresh);
    const spark = syn + (fit ? 1 : 0) + (off <= 1 ? 1 : 0) - (clone ? 2 : 0);
    const reasons = matched.slice().sort((x, y) => y.bonus - x.bonus || synOrder.get(x)! - synOrder.get(y)!).map((m) => m.reason).filter(Boolean);
    return { spark, rarity: rarityOf(spark), reasons, syn, fit, clone, off };
  }

  function rarityOf(spark: number): Rarity {
    const r = T.rarity;
    return spark >= r.legendary ? 'Legendary' : spark >= r.epic ? 'Epic' : spark >= r.rare ? 'Rare' : 'Common';
  }

  function score(idea: Idea, settings: Settings, recent: Recent, rng: Rng): Scored {
    const a = analyze(idea);
    const w = weirds(idea);
    const off = Math.abs(w - T.weirdTarget[settings.weirdness]);
    // Rotating out played rooms leaves fewer authored pairings in the pool.
    // Favor the remaining ones without changing first rolls, weekly seeds or rarity.
    const weight = recent.openings.length ? T.rotationSynergyWeight : T.synergyWeight;
    let s = weight * Math.min(a.syn, T.synergyCap);
    s += a.fit ? T.fitBonus[settings.weirdness] : 0;
    s -= a.clone ? T.clonePenalty : 0;
    s -= T.weirdPenalty * off;
    s -= T.scopeBudget[settings.scope] - costs(idea) >= 4 ? T.slackPenalty : 0;
    s -= T.recentPenalty * seenCount(idea, recent);
    s += rng() * T.noise;
    s += deck.market.weights[settings.goal] * marketSignal(idea, settings.goal);
    return { score: s, spark: a.spark, reasons: a.reasons };
  }

  // ---- codes ---------------------------------------------------------------------------

  /** `STTI-FLSN-MO`: verb + twist, pressure + world, spice (`00` means none). */
  function encode(idea: Idea): string {
    return `${idea.verb.code}${idea.twist.code}-${idea.pressure.code}${idea.world.code}-${idea.spice ? idea.spice.code : '00'}`;
  }

  type Decoded = { ok: true; idea: Idea } | { ok: false; error: string };

  function decode(input: string): Decoded {
    let s = String(input ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (s.length === 12 && s.startsWith('DC')) s = s.slice(2);
    if (s.length !== 10) return { ok: false, error: 'An idea code has ten letters or digits, like DC-STTI-FLSN-MO.' };
    const parts = [s.slice(0, 2), s.slice(2, 4), s.slice(4, 6), s.slice(6, 8), s.slice(8, 10)];
    const out: Partial<Record<SlotName, AnyCard | null>> = {};
    for (let i = 0; i < 5; i++) {
      const slot = SLOTS[i];
      if (slot === 'spice' && parts[i] === '00') { out.spice = null; continue; }
      const card = byCode[slot].get(parts[i]);
      if (!card) return { ok: false, error: `No ${slot} has the code ${parts[i]}.` };
      out[slot] = card;
    }
    return { ok: true, idea: out as unknown as Idea };
  }

  // ---- rolling -------------------------------------------------------------------------

  interface Cand extends Idea, Scored { _code: string }

  interface RollOptions {
    banned?: ReadonlySet<string>;
    exclude?: ReadonlySet<string>;
    preferredMechanic?: string;
  }

  function buildCandidates(
    verb: Verb,
    settings: Settings,
    locks: Locks,
    recent: Recent,
    rng: Rng,
    opts: RollOptions,
    mechanic?: string,
    exhaustive = false,
  ): Cand[] {
    const blocked = (slot: SlotName, c: AnyCard): boolean => !!(opts.banned?.has(`${slot}:${c.id}`) || opts.exclude?.has(`${slot}:${c.id}`));
    const okCard = (slot: SlotName) => (c: AnyCard): boolean => !blocked(slot, c);
    const lockedSpice = jamPin(settings) ?? (jamOn(settings) ? locks.spice : null);
    const suitsMechanic = (pressure: Pressure, spice: Spice | null): boolean =>
      !mechanic || mechanicFits({ verb, pressure, spice }, mechanic, settings.view);

    const availablePressures: Pressure[] = locks.pressure
      ? [locks.pressure]
      : (active.pressure as Pressure[]).filter((c) => fits(c, verb, verb.aff) && okCard('pressure')(c));
    const pressures = mechanic ? availablePressures.filter((p) => suitsMechanic(p, lockedSpice ?? null)) : availablePressures;
    if (!pressures.length) return [];

    const twistCache = new Map<string, Twist[]>();
    const spiceCache = new Map<string, Spice[]>();
    const twistsFor = (p: Pressure): Twist[] => {
      let l = twistCache.get(p.id);
      if (!l) {
        const aff = affFor(verb, p);
        l = locks.twist ? [locks.twist] : (active.twist as Twist[]).filter((c) => fits(c, verb, aff) && okCard('twist')(c) && supportsTwistInput(c, settings.input));
        twistCache.set(p.id, l);
      }
      return l;
    };
    const spicesFor = (p: Pressure): Spice[] => {
      let l = spiceCache.get(p.id);
      if (!l) {
        const aff = affFor(verb, p);
        l = (active.spice as Spice[]).filter((c) =>
          fits(c, verb, aff) && okCard('spice')(c) && supportsFlavorInput(c, settings.input) && suitsMechanic(p, c));
        spiceCache.set(p.id, l);
      }
      return l;
    };
    const worlds: World[] = locks.world ? [locks.world] : (active.world as World[]).filter(okCard('world'));
    if (!worlds.length) return [];

    const candidateFor = (idea: Idea): Cand | undefined => {
      if (!valid(idea, settings)) return undefined;
      const scored = score(idea, settings, recent, rng);
      if (mechanic) {
        if (idea.world.fits.includes(verb.id)) scored.score += 1.5;
        if (pressureFavors(idea.pressure, mechanic)) scored.score += 2.5;
      }
      return { ...idea, ...scored, _code: encode(idea) };
    };

    // A heavily constrained Genre can have a valid deal that the random sample missed.
    if (exhaustive) {
      for (const pressure of pressures) {
        const flavors = lockedSpice !== undefined ? [lockedSpice] : spicesFor(pressure);
        for (const twist of twistsFor(pressure)) {
          for (const spice of flavors.length ? flavors : [null]) {
            for (const world of worlds) {
              const candidate = candidateFor({ verb, twist, pressure, world, spice });
              if (candidate) return [candidate];
            }
          }
        }
      }
      return [];
    }

    const out: Cand[] = [];
    const K = T.sampling.candidates;
    for (let i = 0; i < K; i++) {
      const pressure = pick(pressures, rng);
      const tw = twistsFor(pressure);
      if (!tw.length) continue;
      const twist = pick(tw, rng);
      let spice = lockedSpice ?? null;
      if (lockedSpice === undefined) {
        const sp = spicesFor(pressure);
        if (sp.length) spice = pick(sp, rng);
      }
      const world = pick(worlds, rng);
      const candidate = candidateFor({ verb, twist, pressure, world, spice });
      if (candidate) out.push(candidate);
    }
    const unseen = out.filter((c) => !recent.codes.includes(c._code));
    return rotateRooms(unseen.length ? unseen : out, recent);
  }

  const bestPer = (cands: Cand[], slot: SlotName): Cand[] => {
    const best = new Map<AnyCard | null, Cand>();
    for (const c of cands) {
      const key = c[slot];
      const cur = best.get(key);
      if (!cur || c.score > cur.score) best.set(key, c);
    }
    return Array.from(best.values());
  };

  function softPick<C extends { score: number }>(items: C[], top: number, temp: number, rng: Rng): C {
    const sorted = items.slice().sort((a, b) => b.score - a.score).slice(0, top);
    const weights = sorted.map((c) => Math.exp((c.score - sorted[0].score) / temp));
    return weightedPick(sorted, weights, rng);
  }

  function lockedCards(locks: Locks): { slot: SlotName; card: AnyCard | null }[] {
    const out: { slot: SlotName; card: AnyCard | null }[] = [];
    for (const slot of SLOTS) {
      const c = locks[slot];
      if (c !== undefined) out.push({ slot, card: c });
    }
    return out;
  }

  /** Test each locked card against the others and the settings, and name the first failing pair. */
  function explainConflict(locks: Locks, settings: Settings, opts: RollOptions = {}): Conflict {
    const L = locks;
    const pin = jamPin(settings);
    const on = jamOn(settings);
    const spiceCard = pin ?? (on ? L.spice : null);
    const input = inputViolation(L.verb, L.twist, spiceCard, settings.input);
    if (input) return { ok: false, kind: input.kind, message: input.message, unlock: input.slots };
    if (L.verb) {
      if (L.pressure) {
        const r = fitReason(L.pressure, L.verb, L.verb.aff);
        if (r) return { ok: false, kind: 'pair', message: r, unlock: ['verb', 'pressure'] };
      }
      const aff = affFor(L.verb, L.pressure ?? null);
      if (L.twist) {
        const r = fitReason(L.twist, L.verb, aff);
        if (r) return { ok: false, kind: 'pair', message: r, unlock: ['verb', ...(L.pressure && L.pressure.adds?.length ? ['pressure' as SlotName] : []), 'twist'] };
      }
      if (spiceCard) {
        const r = fitReason(spiceCard, L.verb, aff);
        if (r) return { ok: false, kind: 'pair', message: r, unlock: ['verb', 'spice'] };
      }
    }
    // Any two locked cards that clash.
    const locked = lockedCards(pin ? { ...L, spice: pin } : L).filter((x) => x.card && (x.slot !== 'spice' || on));
    for (let i = 0; i < locked.length; i++) {
      for (let j = i + 1; j < locked.length; j++) {
        const a = `${locked[i].slot}:${locked[i].card!.id}`;
        const b = `${locked[j].slot}:${locked[j].card!.id}`;
        if (clashSet.has(`${a}|${b}`) || clashSet.has(`${b}|${a}`)) {
          return { ok: false, kind: 'pair', message: `${locked[i].card!.name} and ${locked[j].card!.name} never go together.`, unlock: [locked[i].slot, locked[j].slot] };
        }
      }
    }
    if (L.twist && settings.weirdness === 'grounded' && (L.twist.weird ?? 0) >= 3) {
      return { ok: false, kind: 'grounded', message: `${L.twist.name} is too strange for Grounded. Pick Fresh or Unhinged, or unlock it.`, unlock: ['twist'] };
    }
    const lockCost = sum(locked.map((x) => (x.card as Card).cost ?? 0));
    if (lockCost > T.scopeBudget[settings.scope]) {
      return { ok: false, kind: 'budget', message: `The locked cards add up to ${lockCost} points of work, more than this build holds. Unlock one.`, unlock: locked.map((x) => x.slot) };
    }
    void opts;
    return { ok: false, kind: 'empty', message: 'Those locks leave no valid idea. Unlock one card and roll again.', unlock: locked.map((x) => x.slot) };
  }

  function roll(settings: Settings, locks: Locks, recent: Recent, rng: Rng, opts: RollOptions = {}): RollResult {
    if (opts.banned?.size) {
      const pin = jamPin(settings);
      if (pin && opts.banned.has('spice:' + pin.id)) {
        return { ok: false, kind: 'pair', message: pin.name + ' is both pinned and banned. Allow it or pick another jam rule in Tune.', unlock: [] };
      }
      for (const slot of SLOTS) {
        const card = locks[slot];
        if (slot === 'spice' && (pin || !jamOn(settings))) continue;
        if (card && opts.banned.has(slot + ':' + card.id)) {
          return { ok: false, kind: 'pair', message: card.name + ' is banned. Unlock it or allow it in Tune.', unlock: [slot] };
        }
      }
    }
    const mechanic = opts.preferredMechanic === ANY ? undefined : opts.preferredMechanic;
    const input = inputViolation(locks.verb, locks.twist, jamPin(settings) ?? (jamOn(settings) ? locks.spice : null), settings.input);
    if (input) return { ok: false, kind: input.kind, message: input.message, unlock: input.slots };
    const allowed = (v: Verb) => !opts.banned?.has(`verb:${v.id}`) && !opts.exclude?.has(`verb:${v.id}`) && supportsInput(v, settings.input);
    let verbs: Verb[];
    if (locks.verb) verbs = [locks.verb];
    else {
      const base = (active.verb as Verb[]).filter(allowed);
      verbs = rotateActions(shuffle(base, rng), recent);
    }
    if (!verbs.length) {
      return { ok: false, kind: 'input', message: 'No action works with that input. Change it in Tune.', unlock: [] };
    }
    const firstCandidates = (pool: Verb[], preferred?: string, exhaustive = false): Cand[] => {
      for (const verb of pool) {
        const cands = buildCandidates(verb, settings, locks, recent, rng, opts, preferred, exhaustive);
        if (cands.length) return cands;
      }
      return [];
    };
    let cands: Cand[] = [];
    if (mechanic) {
      const matching = verbs.filter((verb) => verb.mechanics?.includes(mechanic));
      cands = firstCandidates(matching, mechanic);
      if (!cands.length) cands = firstCandidates(matching, mechanic, true);
    }
    if (!cands.length) cands = firstCandidates(verbs);
    if (!cands.length) return explainConflict(locks, settings, opts);

    const twist = softPick(bestPer(cands, 'twist'), T.sampling.twistTop, T.sampling.twistTemp, rng).twist;
    cands = cands.filter((c) => c.twist === twist);
    const pressure = softPick(bestPer(cands, 'pressure'), T.sampling.pressureTop, T.sampling.pressureTemp, rng).pressure;
    cands = cands.filter((c) => c.pressure === pressure);
    const c = softPick(cands, T.sampling.finalTop, T.sampling.finalTemp, rng);
    const idea: RolledIdea = {
      verb: c.verb, twist: c.twist, pressure: c.pressure, world: c.world, spice: c.spice,
      score: c.score, spark: c.spark, reasons: c.reasons, rarity: rarityOf(c.spark),
    };
    return { ok: true, idea };
  }

  /** Reroll one slot: lock the other four, set the current card aside for this call, and roll. */
  function rollSlot(idea: Idea, slot: SlotName, settings: Settings, recent: Recent, rng: Rng, banned?: ReadonlySet<string>): RollResult {
    const locks: Locks = {};
    for (const s of SLOTS) {
      if (s === slot) continue;
      (locks as Record<string, unknown>)[s] = idea[s];
    }
    const pin = jamPin(settings);
    if (slot === 'spice' && pin && idea.spice?.id === pin.id) {
      return { ok: false, kind: 'no_alternative', message: `${pin.name} is pinned in Tune. Choose Any jam rule to roll another.`, unlock: [] };
    }
    if (slot === 'spice' && !jamOn(settings)) return { ok: false, kind: 'no_alternative', message: 'The Jam rule reel is off.', unlock: [] };
    const cur = idea[slot];
    const exclude = new Set<string>(cur ? [`${slot}:${cur.id}`] : []);
    // For the spice slot, "no spice" is an answer too, but a reroll always tries to deal a card.
    const r = roll(settings, locks, recent, rng, { banned, exclude });
    if (r.ok) return r;
    return { ok: false, kind: 'no_alternative', message: `No other ${SLOT_WORD[slot]} fits the rest. Unlock another card to open it up.`, unlock: SLOTS.filter((s) => s !== slot) };
  }

  /** The three best other twists for this combo, scored without noise. */
  function remixes(idea: Idea, settings: Settings, recent: Recent, banned?: ReadonlySet<string>, count = 3): Twist[] {
    const quiet = () => 0.5;
    const aff = affFor(idea.verb, idea.pressure);
    const scored: { t: Twist; s: number }[] = [];
    for (const t of active.twist as Twist[]) {
      if (t.id === idea.twist.id || banned?.has(`twist:${t.id}`)) continue;
      if (!fits(t, idea.verb, aff)) continue;
      const cand: Idea = { ...idea, twist: t };
      if (!valid(cand, settings)) continue;
      scored.push({ t, s: score(cand, settings, recent, quiet).score });
    }
    scored.sort((a, b) => b.s - a.s || (a.t.id < b.t.id ? -1 : 1));
    return scored.slice(0, count).map((x) => x.t);
  }

  /** Every card for a slot, with the ones that would break the rest greyed out and the reason why. */
  function picker(slot: SlotName, idea: Idea, settings: Settings, banned?: ReadonlySet<string>): PickerEntry[] {
    const entries: PickerEntry[] = [];
    for (const card of active[slot]) {
      const cand = { ...idea, [slot]: card } as Idea;
      const why = whyInvalid(cand, settings);
      entries.push({
        card, ok: why === null, reason: why?.message ?? null,
        banned: !!banned?.has(`${slot}:${card.id}`), current: idea[slot]?.id === card.id,
      });
    }
    return entries;
  }

  const get = (slot: SlotName, id: string): AnyCard | undefined => byId[slot].get(id);

  return {
    deck, lists, active, byId, byCode, get,
    fits, fitReason, affFor, cardKeys, costs, weirds, clashing,
    coreValid, valid, whyInvalid, explainConflict,
    bestNiche, band, marketSignal,
    analyze, rarityOf, score,
    encode, decode,
    roll, rollSlot, remixes, picker,
    supportsInput, supportsFlavorInput, jamPin, jamOn,
  };
}

export type Engine = ReturnType<typeof createEngine>;
