import { SLOTS } from './types.ts';
import type { Idea, Recent, Verb } from './types.ts';

// Repeating the same physical decision can feel like a repeat even with different reel art.
// These are preferences, never restrictions. A lock, genre or input can leave just one family.
const families = [
  ['sling', 'grapple', 'orbit', 'jump', 'glide'],
  ['steer', 'dash', 'sneak', 'dig', 'enclose'],
  ['shoot', 'swap', 'possess', 'lob'],
  ['herd', 'deliver', 'grow', 'balance'],
  ['stack', 'merge', 'draw', 'push'],
  ['trade', 'cook', 'connect', 'defend'],
  ['sort', 'slice', 'juggle', 'catch'],
  ['reel', 'parry'],
];
const family = new Map(families.flatMap((group, i) => group.map((id) => [id, i] as const)));

/** Rank a shuffled pool, keeping all ties in seeded order. Empty history must preserve the Weekly draw. */
export function rotateActions(shuffled: Verb[], recent: Recent): Verb[] {
  if (!recent.verb.length) return shuffled;
  const last = recent.verb.slice(0, 12);
  const recentFamilies = last.slice(0, 2).map((id) => family.get(id));
  function cost(v: Verb): number {
    const at = last.indexOf(v.id);
    const same = recentFamilies.indexOf(family.get(v.id));
    return (at < 0 ? 0 : 12 - at) + (same < 0 ? 0 : 3 - same);
  }
  return shuffled.sort((a, b) => cost(a) - cost(b));
}

const pair = (idea: Idea): string => idea.verb.code + idea.twist.code;

/** Keep a small, distinct index of the rooms already dealt, independent of world, difficulty and jam rule. */
export function rememberDeal(recent: Recent, idea: Idea, code: string): void {
  for (const slot of SLOTS) {
    const card = idea[slot];
    if (!card) continue;
    recent[slot].unshift(card.id);
    recent[slot].length = Math.min(recent[slot].length, 30);
  }
  recent.codes.unshift(code);
  recent.codes.length = Math.min(recent.codes.length, 50);
  const key = pair(idea);
  recent.openings = [key, ...recent.openings.filter((other) => other !== key)].slice(0, 768);
}

/**
 * Prefer an unplayed room. If the player has seen every option, rotate through the oldest half.
 * With both core cards fixed, try another difficulty before falling back to a different world.
 * Always keep a pool for scoring and never refuse a legal roll on account of its history.
 */
export function rotateRooms<T extends Idea>(pool: T[], recent: Recent): T[] {
  if (pool.length < 2 || !recent.codes.length) return pool;
  const seen = new Map(recent.openings.map((code, index) => [code, index]));
  const keys = new Set(pool.map(pair));
  if (keys.size > 1) {
    const fresh = pool.filter((c) => !seen.has(pair(c)));
    if (fresh.length) return fresh;
    const ages = [...keys].map((k) => seen.get(k)!).sort((a, b) => a - b);
    const oldestHalf = ages[Math.floor(ages.length / 2)];
    return pool.filter((c) => seen.get(pair(c))! >= oldestHalf);
  }
  const last = recent.codes.slice(0, 12).map((code) => code.slice(0, 7));
  const otherPressure = pool.filter((c) => !last.includes(pair(c) + '-' + c.pressure.code));
  return otherPressure.length ? otherPressure : pool;
}
