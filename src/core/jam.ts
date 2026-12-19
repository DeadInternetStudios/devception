// Jam constraints: the theme line, the jam rule you pin, and how long a jam runs. No DOM here, so links,
// the Tune sheet and the tests share the same limits.

import type { Engine } from './engine.ts';
import type { Settings, Spice } from './types.ts';

/** The longest theme line the Tune field and a link accept. */
export const JAM_THEME_MAX = 80;
/** The longest jam the app can start: seven days, the same as the saved timer. */
export const JAM_MAX_MINUTES = 7 * 24 * 60;
export const JAM_MIN_MINUTES = 1;
/** A jam with no length picked and no rule that sets one runs for a weekend. */
export const DEFAULT_JAM_MINUTES = 48 * 60;

export const JAM_RULE_ANY = 'any';
export const JAM_RULE_NONE = 'none';

/** Lengths offered in Tune, in minutes. Anything else from a link is kept but shown as its own option. */
export const JAM_LENGTHS: readonly number[] = [30, 45, 60, 120, 180, 240, 360, 480, 720, 1440, 2880, 4320, 7200, JAM_MAX_MINUTES];

/** One line, no control characters, at most JAM_THEME_MAX characters. Missing or wrong types read as no theme. */
export function cleanJamTheme(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, JAM_THEME_MAX).trim();
}

/** A jam rule setting is Any, None, or the id shape a Spice card has. */
export function isJamRuleSetting(raw: unknown): raw is string {
  return typeof raw === 'string' && (raw === JAM_RULE_ANY || raw === JAM_RULE_NONE || /^[a-z][a-z0-9_]{0,39}$/.test(raw));
}

/** A saved timer is a whole number of minutes from one minute to seven days; anything else is no choice. */
export function cleanJamMinutes(raw: unknown): number | null {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return null;
  const n = Math.round(raw);
  return n >= JAM_MIN_MINUTES && n <= JAM_MAX_MINUTES ? n : null;
}

/** The pinned rule card, or null when the jam rule is Any, None, or an id this deck does not have. */
export function jamRuleCard(engine: Engine, rule: string): Spice | null {
  if (rule === JAM_RULE_ANY || rule === JAM_RULE_NONE) return null;
  return (engine.active.spice as Spice[]).find((card) => card.id === rule) ?? null;
}

/** How long Start a jam counts down: the chosen length, else the rule's own limit, else a weekend. */
export function jamLength(settings: Pick<Settings, 'jamMinutes'>, rule: Pick<Spice, 'jamMinutes'> | null | undefined): number {
  const chosen = cleanJamMinutes(settings.jamMinutes);
  if (chosen !== null) return chosen;
  const own = cleanJamMinutes(rule?.jamMinutes);
  return own ?? DEFAULT_JAM_MINUTES;
}

/** "30 min", "1 hour", "2 days". Own option text can match this label. */
export function jamLengthLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 1440) {
    const hours = minutes / 60;
    return `${Number.isInteger(hours) ? hours : hours.toFixed(1)} ${hours === 1 ? 'hour' : 'hours'}`;
  }
  const days = minutes / 1440;
  return `${Number.isInteger(days) ? days : days.toFixed(1)} ${days === 1 ? 'day' : 'days'}`;
}
