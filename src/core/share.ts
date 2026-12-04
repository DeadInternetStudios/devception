// Codes, links, the Daily and share text. No browser APIs here, so the Worker and the tests use the same file.

import type { Engine } from './engine.ts';
import type { Goal, Idea, Rarity, Scope, Settings, Weirdness } from './types.ts';
import { DEFAULT_SETTINGS } from './types.ts';
import { ART_IDS, DEFAULT_ART, DEFAULT_VIEW, VIEW_IDS } from './art.ts';
import { STACK_IDS } from './stacks.ts';
import { ANY, isMechanicId, isVibeId } from './genremix.ts';
import { titleFor } from './text.ts';

export const ORIGIN = 'https://devception.com';
export const DAILY_ONE = '2026-12-03';

export const fullCode = (code: string): string => `DC-${code}`;

// ---- dates -------------------------------------------------------------------------------------

export const utcDate = (now: Date | number = Date.now()): string => new Date(now).toISOString().slice(0, 10);

const dayMs = 86_400_000;
const dayIndex = (date: string): number => Math.floor(Date.parse(`${date}T00:00:00Z`) / dayMs);

/** Daily number, like Wordle: the build day is #1. */
export const dailyNumber = (date: string): number => dayIndex(date) - dayIndex(DAILY_ONE) + 1;
export const dateOfDaily = (n: number): string => new Date((dayIndex(DAILY_ONE) + n - 1) * dayMs).toISOString().slice(0, 10);
export const dailySeed = (date: string): string => `daily-${date}`;

/** ISO 8601 week as `2026-W49`. */
export function isoWeek(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const year = d.getUTCFullYear();
  const week = Math.ceil(((d.getTime() - Date.UTC(year, 0, 1)) / dayMs + 1) / 7);
  return `${year}-W${String(week).padStart(2, '0')}`;
}
export const weeklySeed = (date: string): string => `weekly-${isoWeek(date)}`;

export const msUntilNextDaily = (now: number = Date.now()): number => (Math.floor(now / dayMs) + 1) * dayMs - now;

/** The Daily is rolled with fixed settings, whatever the visitor has chosen. */
export const DAILY_SETTINGS: Settings = { ...DEFAULT_SETTINGS, scope: 'hour', weirdness: 'fresh', goal: 'practice', input: 'any', spice: true };
export const WEEKLY_SETTINGS: Settings = { ...DEFAULT_SETTINGS, scope: 'weekend', weirdness: 'fresh', goal: 'practice', input: 'any', spice: true };

/** The time box of the idea on screen. The Daily is always one hour and the Weekly a weekend; any other idea follows the Scope chip. */
export const scopeOfOrigin = (kind: string, chip: Scope): Scope => (kind === 'daily' ? DAILY_SETTINGS.scope : kind === 'weekly' ? WEEKLY_SETTINGS.scope : chip);

/** The length of a jam in minutes. */
export const scopeMinutes = (scope: Scope): number => (scope === 'hour' ? 60 : scope === 'weekend' ? 48 * 60 : 7 * 24 * 60);

// ---- URLs ----------------------------------------------------------------------------------------

export const SCOPES: Scope[] = ['hour', 'weekend', 'week'];
export const WEIRDS: Weirdness[] = ['grounded', 'fresh', 'unhinged'];
export const GOALS: Goal[] = ['practice', 'prototype', 'ship'];

export interface LinkState { code: string; settings: Partial<Settings>; dare: '1h' | 'weekend' | null }

/** `/i/STTI-FLSN-MO?scope=hour&stack=html&dare=1h`. Only settings that matter to the idea are written. */
export function ideaPath(code: string, s?: Partial<Settings>, dare?: LinkState['dare']): string {
  const q = new URLSearchParams();
  if (s?.scope) q.set('scope', s.scope);
  if (s?.stack) q.set('stack', s.stack);
  if (s?.weirdness && s.weirdness !== 'fresh') q.set('weird', s.weirdness);
  if (s?.art && s.art !== DEFAULT_ART) q.set('art', s.art);
  if (s?.view && s.view !== DEFAULT_VIEW) q.set('view', s.view);
  if (s?.vibe && s.vibe !== ANY && isVibeId(s.vibe)) q.set('vibe', s.vibe);
  if (s?.mechanic && s.mechanic !== ANY && isMechanicId(s.mechanic)) q.set('mech', s.mechanic);
  if (s?.goal && s.goal !== 'practice') q.set('goal', s.goal);
  if (s?.promptType && s.promptType !== 'agent') q.set('prompt', s.promptType);
  if (dare) q.set('dare', dare);
  const qs = q.toString();
  return `/i/${code}${qs ? `?${qs}` : ''}`;
}

const oneOf = <T extends string>(list: readonly T[], v: string | null): T | undefined => (v && (list as readonly string[]).includes(v) ? (v as T) : undefined);

export function parseSettings(q: URLSearchParams): Partial<Settings> {
  const out: Partial<Settings> = {};
  const scope = oneOf(SCOPES, q.get('scope'));
  const weirdness = oneOf(WEIRDS, q.get('weird'));
  const goal = oneOf(GOALS, q.get('goal'));
  const stack = oneOf(STACK_IDS, q.get('stack'));
  const art = oneOf(ART_IDS, q.get('art'));
  const view = oneOf(VIEW_IDS, q.get('view'));
  const prompt = oneOf(['agent', 'chat'] as const, q.get('prompt'));
  const vibe = q.get('vibe');
  const mech = q.get('mech');
  if (scope) out.scope = scope;
  if (weirdness) out.weirdness = weirdness;
  if (goal) out.goal = goal;
  if (stack) out.stack = stack;
  if (art) out.art = art;
  if (view) out.view = view;
  if (prompt) out.promptType = prompt;
  if (vibe && vibe !== ANY && isVibeId(vibe)) out.vibe = vibe;
  if (mech && mech !== ANY && isMechanicId(mech)) out.mechanic = mech;
  return out;
}

export const parseDare = (q: URLSearchParams): LinkState['dare'] => {
  const d = q.get('dare');
  return d === '1h' || d === 'weekend' ? d : null;
};

export const absolute = (path: string): string => `${ORIGIN}${path}`;

// ---- share text ----------------------------------------------------------------------------------

export function shareText(engine: Engine, idea: Idea, rarity: Rarity, opts: { daily?: number; settings?: Partial<Settings> } = {}): string {
  const code = engine.encode(idea);
  const head = opts.daily ? `DEVCEPTION Daily #${opts.daily}` : `DEVCEPTION ${titleFor(idea, code)}`;
  const cards = [idea.verb, idea.twist, idea.pressure, idea.world, idea.spice].filter(Boolean).map((c) => `${c!.emoji} ${c!.name}`);
  const link = opts.daily ? `${ORIGIN}/daily/${opts.daily}` : absolute(ideaPath(code, opts.settings));
  return [head, ...cards, `${rarity} · ${fullCode(code)}`, link].join('\n');
}

/** `[DC-STTI-FLSN-MO] Frost Still: Stack + Time moves when you do` */
export const redditTitle = (idea: Idea, code: string): string =>
  `[${fullCode(code)}] ${titleFor(idea, code)}: ${idea.verb.name} + ${idea.twist.name}`;

export const redditSubmitUrl = (idea: Idea, code: string, settings?: Partial<Settings>): string =>
  `https://www.reddit.com/submit?${new URLSearchParams({ url: absolute(ideaPath(code, settings)), title: redditTitle(idea, code) }).toString()}`;

export const redditSearchUrl = (code: string): string => `https://www.reddit.com/search/?${new URLSearchParams({ q: fullCode(code) }).toString()}`;
