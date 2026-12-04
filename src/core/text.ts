// Pitch text. Everything is assembled from short card fields (docs/spec.md, "Text templates"),
// and every function here is pure: the same idea always gives the same words, on the page, in a link and in the prompt.

import type { Idea, Verb, World } from './types.ts';
import { pick, rngFromString } from './rng.ts';

export const cap = (s: string): string => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** Replace `{act}` `{acts}` `{noun}` `{nouns}` `{ing}` `{greed}` and the world tokens. `{Foes}` capitalizes. */
export function fill(text: string, verb: Verb, world: World): string {
  const [act, acts, noun, nouns, ing] = verb.forms;
  const tokens: Record<string, string> = {
    act, acts, noun, nouns, ing,
    greed: verb.greed,
    objects: world.objects, critters: world.critters, foes: world.foes, hero: world.hero, place: world.place,
  };
  return text.replace(/\{(\w+)\}/g, (whole, key: string) => {
    const lower = key.charAt(0).toLowerCase() + key.slice(1);
    const v = tokens[lower];
    if (v === undefined) return whole;
    return key.charAt(0) !== lower.charAt(0) ? cap(v) : v;
  });
}

const oneWord = (s: string): boolean => !/\s/.test(s);

/** The same title for the same code, always: the random draw is seeded by the code. */
export function titleFor(idea: Idea, code: string): string {
  const rng = rngFromString(`title:${code}`);
  const W = pick(idea.world.title, rng);
  const V = pick(idea.verb.title, rng);
  const T = pick(idea.twist.title, rng);
  const options = [`${W} ${V}`, `${W} ${T}`];
  if (oneWord(W) && oneWord(V) && W.length + V.length <= 11 && W.toLowerCase() !== V.toLowerCase()) {
    options.push(`${W}${V.toLowerCase()}`);
  }
  const unique = options.filter((o) => {
    const [a, b] = o.split(' ');
    return !b || a.toLowerCase() !== b.toLowerCase();
  });
  return pick(unique.length ? unique : options, rng);
}

/** The three sentences of the logline: who you are, what you do and the twist, and the pressure. */
export const who = (idea: Idea): string => `You're ${idea.world.hero} ${idea.world.place}.`;
/** What you do and the twist. This is the one sentence the pitch shows before the player opens anything. */
export const hook = (idea: Idea): string => `${cap(fill(idea.verb.phrase, idea.verb, idea.world))}, but ${fill(idea.twist.clause, idea.verb, idea.world)}.`;
export const pressureLine = (idea: Idea): string => fill(idea.pressure.line, idea.verb, idea.world);

export const logline = (idea: Idea): string => `${who(idea)} ${hook(idea)} ${pressureLine(idea)}`;

export const tension = (idea: Idea): string => fill(idea.twist.why, idea.verb, idea.world);

export function howItPlays(idea: Idea): string[] {
  const { verb, twist, pressure, world, spice } = idea;
  const out = [
    verb.controls,
    fill(twist.rule, verb, world),
    `The run ends when ${fill(pressure.lose, verb, world)}.`,
    `${fill(pressure.goal, verb, world)} Score: ${verb.score}`,
  ];
  if (spice) out.push(`Constraint: ${fill(spice.rule, verb, world)}`);
  return out;
}

export function milestones(idea: Idea): string[] {
  const { verb, twist, pressure, world } = idea;
  return [
    `The verb in grey boxes: ${fill(verb.m1, verb, world)}`,
    `The pressure: ${fill(pressure.m, verb, world)}`,
    `The twist: ${fill(twist.m, verb, world)}`,
    `Feel and flow: ${verb.juice[0]}, ${world.juice}, title screen, game over, best score, instant restart.`,
  ];
}

export const juiceList = (idea: Idea): string[] => [idea.verb.juice[0], idea.verb.juice[1], idea.world.juice].filter(Boolean);

// ---- niche names -----------------------------------------------------------------------------

const NICHE_NAMES: Record<string, string> = {
  platformer_2d: '2D Platformer',
  souls_like: 'Souls-like',
  roguelike_deckbuilder: 'Roguelike Deckbuilder',
  tactical_rpg: 'Tactical RPG',
  open_world_survival_craft: 'Open World Survival Craft',
  simulation: 'Simulation',
};

export const nicheName = (key: string): string =>
  NICHE_NAMES[key] ?? key.split('_').map(cap).join(' ');

// ---- lint (used by tests and the card-health script) --------------------------------------------

/** Problems in a piece of generated text. An empty list means it reads cleanly. */
export function lintText(s: string): string[] {
  const out: string[] = [];
  if (/[{}]/.test(s)) out.push('unfilled token');
  if (/undefined|null|NaN/.test(s)) out.push('undefined value');
  if (/ {2,}/.test(s)) out.push('double space');
  if (/\s[,.;:!?]/.test(s)) out.push('space before punctuation');
  if (/\.\.(?!\.)/.test(s)) out.push('double period');
  if (/,,/.test(s)) out.push('double comma');
  if (/\bbut\b[^.]*\bbut\b/i.test(s)) out.push('two buts in one sentence');
  if (/\b(\w+) \1\b/i.test(s.replace(/\b(had had|that that)\b/gi, ''))) out.push('repeated word');
  return out;
}
