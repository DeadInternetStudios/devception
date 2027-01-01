import type { Idea } from './types.ts';
import { pick, rngFromString } from './rng.ts';
import air from '../../data/titles/air.json' with { type: 'json' };
import routes from '../../data/titles/routes.json' with { type: 'json' };
import skirmish from '../../data/titles/skirmish.json' with { type: 'json' };
import tempo from '../../data/titles/tempo.json' with { type: 'json' };
import under from '../../data/titles/under.json' with { type: 'json' };
import workshop from '../../data/titles/workshop.json' with { type: 'json' };

// One title per playable opening, with a second for its Boss only encounter.
export const TITLES: Readonly<Record<string, Readonly<Record<string, readonly string[]>>>> = {
  ...air, ...routes, ...skirmish, ...tempo, ...under, ...workshop,
};

export function roomTitle({ verb, twist, spice }: Idea): string {
  const pair = TITLES[verb.id]?.[twist.id];
  return pair?.[spice?.id === 'boss_only' ? 1 : 0] ?? pair?.[0] ?? '';
}

// Retain the cabinet's best compound names. Let the decision in the room supply the rest.
const compounds = new Set([
  'Frostshadow', 'Frostline', 'Nightshift', 'Nightshot', 'Gearshift', 'Cloudshift',
  'Cloudcatch', 'Iceblink', 'Buzzcut', 'Glowline', 'Emberdrift',
]);

/** The same title for the same code, always: the random draw is seeded by the code. */
export function titleFor(idea: Idea, code: string): string {
  const rng = rngFromString(`title:${code}`);
  const W = pick(idea.world.title, rng);
  const V = pick(idea.verb.title, rng);
  const T = pick(idea.twist.title, rng);
  const options = [`${W} ${V}`, `${W} ${T}`];
  const blend = W + V.toLowerCase();
  const choice = compounds.has(blend) ? blend : roomTitle(idea);
  // Keep the original draw size so existing two-word titles stay stable on old links.
  if (choice && blend.length <= 11 && !blend.includes(' ') && W.toLowerCase() !== V.toLowerCase()) {
    options.push(choice);
  }
  const unique = options.filter((o) => {
    const [a, b] = o.split(' ');
    return !b || a.toLowerCase() !== b.toLowerCase();
  });
  return pick(unique.length ? unique : options, rng);
}
