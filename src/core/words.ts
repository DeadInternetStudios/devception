// Small helpers shared by the cabinet, links and the full pitch.
import type { Idea, Verb, World } from './types.ts';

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

export function pressureLine(idea: Idea): string {
  if (idea.spice?.id === 'boss_only') {
    if (idea.pressure.id === 'chaser') return 'The giant gains speed the longer you stay out of reach.';
    if (idea.pressure.id === 'rival') return 'The giant copies your moves and improves each round.';
  }
  return fill(idea.pressure.line, idea.verb, idea.world);
}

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
