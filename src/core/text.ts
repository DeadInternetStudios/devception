// The ticket, link preview and brief all read the same opening, including on a direct visit.
import type { Idea } from './types.ts';
import { cap, fill, pressureLine } from './words.ts';
import { OPENINGS } from './openings.ts';
import { ENCOUNTERS } from './encounters.ts';
import { SCENES } from './scenes.ts';

export { cap, fill, pressureLine, nicheName } from './words.ts';
export { titleFor, roomTitle } from './titles.ts';

export const who = ({ verb, world }: Idea): string => SCENES[world.id]?.[verb.id] ?? `You're ${world.hero} ${world.place}.`;

// Old links can describe combinations that the current cabinet would never deal.
// Only those should ever need the plain card wording.
function entry({ verb, twist, spice }: Idea) {
  const encounter = spice?.id === 'boss_only' ? ENCOUNTERS[verb.id]?.[twist.id] : undefined;
  return encounter ?? OPENINGS[verb.id]?.[twist.id];
}

export function hook(idea: Idea): string {
  const { verb, twist, world } = idea;
  const opening = entry(idea);
  return opening ? fill(opening[0], verb, world) : `${cap(fill(verb.phrase, verb, world))}, but ${fill(twist.clause, verb, world)}.`;
}

export function firstRoom(idea: Idea): string {
  return fill(entry(idea)?.[1] ?? idea.verb.m1, idea.verb, idea.world);
}

export const logline = (idea: Idea): string => `${who(idea)} ${hook(idea)} ${pressureLine(idea)}`;

export const tension = (idea: Idea): string => fill(idea.twist.why, idea.verb, idea.world);

export const juiceList = (idea: Idea): string[] => [idea.verb.juice[0], idea.verb.juice[1], idea.world.juice].filter(Boolean);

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
