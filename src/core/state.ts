// The app's state: settings, locks, today's five rolls, the one pick per day, bans and the recent list.
// It holds no DOM. Storage, random numbers, the clock and the roll counter come in as arguments, so tests drive it directly.
//
// The rule (src/core/rolls.ts): five rolls per network per UTC day, counted on the server before an idea is shown.
// A roll is anything that deals cards: Roll and the remix chips. Opening the Daily or a shared link is not a roll.

import type { Engine } from './engine.ts';
import type { Conflict, Idea, Locks, Recent, Rng, RolledIdea, Settings, SlotName, Twist } from './types.ts';
import { DEFAULT_SETTINGS, SLOTS, emptyRecent } from './types.ts';
import { randomSeed, rngFromString } from './rng.ts';
import { dailyCodeFor } from './daily.ts';
import { WEEKLY_SETTINGS, dailyNumber, weeklySeed } from './share.ts';
import { ROLLS_PER_DAY, mergeTray, nextResetMs, utcDay } from './rolls.ts';
import type { RollGate } from './rolls.ts';

export const STORE_KEY = 'dc:v2';
const RECENT_MAX = 30;
const CODES_MAX = 50;
export const PICKS_MAX = 60;

export interface StorageLike { getItem(k: string): string | null; setItem(k: string, v: string): void }

/** What the idea on screen came from, for the meta line above the title. */
export type Origin =
  | { kind: 'roll' }
  | { kind: 'daily'; date: string; n: number }
  | { kind: 'weekly'; week: string }
  | { kind: 'shared' }
  | { kind: 'earlier' };

export type Held = Record<SlotName, boolean>;

/** The idea a player chose to build on a given day. */
export interface PickEntry { day: string; code: string }

export interface Saved {
  v: 2;
  settings: Settings;
  day: string;
  rolls: string[];
  view: number;
  pick: number | null;
  picks: PickEntry[];
  banned: string[];
  recent: Recent;
  seen: { hint: boolean; firstRun: boolean };
  muted: boolean;
}

export interface Notice { kind: 'conflict' | 'invalid' | 'code' | 'limit' | 'offline'; message: string; unlock: SlotName[] }

export type Listener = () => void;

const noHeld = (): Held => ({ verb: false, twist: false, pressure: false, world: false, spice: false });

export class Store {
  engine: Engine;
  settings: Settings = { ...DEFAULT_SETTINGS };
  held: Held = noHeld();
  /** The UTC day the rolls below belong to. */
  day: string;
  /** Today's rolls, oldest first, at most five. Codes, not ideas. */
  rolls: string[] = [];
  /** Which of today's rolls is on screen, or -1 when the idea on screen is a Daily, a shared idea or an earlier day's. */
  view = -1;
  /** The roll the player chose to build today, an index into `rolls`. */
  pick: number | null = null;
  /** One pick per past or present day, newest first. This is the saved list. */
  picks: PickEntry[] = [];
  banned = new Set<string>();
  recent: Recent = emptyRecent();
  seen = { hint: false, firstRun: false };
  muted = false;
  origin: Origin = { kind: 'roll' };
  notice: Notice | null = null;
  /** The slots that changed in the last action. Used by the reels to know what to spin. */
  changed: SlotName[] = [];
  /** The idea on screen. It is always a decoded code. */
  idea: RolledIdea | null = null;
  /** True while a roll waits for the counter. One at a time. */
  pending = false;

  private storage: StorageLike | null;
  private rng: Rng;
  private gate: RollGate | null;
  private unlimited: () => boolean;
  private now: () => number;
  private listeners = new Set<Listener>();
  private dailyTable: Record<string, string>;

  /** The curated Daily file loads on demand, so the first page does not pay for it. */
  setDailyTable(table: Record<string, string>): void { this.dailyTable = table; }

  constructor(engine: Engine, opts: { storage?: StorageLike | null; rng?: Rng; daily?: Record<string, string>; gate?: RollGate | null; now?: () => number; unlimited?: () => boolean } = {}) {
    this.engine = engine;
    this.storage = opts.storage ?? null;
    this.rng = opts.rng ?? rngFromString(randomSeed());
    this.dailyTable = opts.daily ?? {};
    this.gate = opts.gate ?? null;
    this.unlimited = opts.unlimited ?? (() => false);
    this.now = opts.now ?? Date.now;
    this.day = utcDay(this.now());
    this.load();
  }

  // ---- persistence ---------------------------------------------------------------------------

  private decodable = (c: unknown): c is string => typeof c === 'string' && this.engine.decode(c).ok;

  private load(): void {
    let saved: Partial<Saved> | null = null;
    try {
      const raw = this.storage?.getItem(STORE_KEY);
      if (raw) saved = JSON.parse(raw) as Partial<Saved>;
    } catch { saved = null; }
    if (!saved || saved.v !== 2) return;
    this.settings = { ...DEFAULT_SETTINGS, ...(saved.settings ?? {}) };
    this.banned = new Set(saved.banned ?? []);
    this.recent = { ...emptyRecent(), ...(saved.recent ?? {}) };
    this.seen = { hint: !!saved.seen?.hint, firstRun: !!saved.seen?.firstRun };
    this.muted = !!saved.muted;
    this.picks = (saved.picks ?? []).filter((p) => p && typeof p.day === 'string' && this.decodable(p.code)).slice(0, PICKS_MAX);
    if (saved.day !== this.day) return; // a new day: the old rolls are gone, the picks stay
    this.rolls = (saved.rolls ?? []).filter(this.decodable).slice(0, ROLLS_PER_DAY);
    this.pick = typeof saved.pick === 'number' && saved.pick >= 0 && saved.pick < this.rolls.length ? saved.pick : null;
    const v = typeof saved.view === 'number' && saved.view >= 0 && saved.view < this.rolls.length ? saved.view : this.rolls.length - 1;
    if (v >= 0 && this.show(this.rolls[v])) this.view = v;
  }

  save(): void {
    if (!this.storage) return;
    const s: Saved = {
      v: 2, settings: this.settings, day: this.day, rolls: this.rolls, view: this.view, pick: this.pick, picks: this.picks,
      banned: [...this.banned], recent: this.recent, seen: this.seen, muted: this.muted,
    };
    try { this.storage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* storage full or blocked: the app keeps working */ }
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    this.save();
    for (const fn of this.listeners) fn();
  }

  // ---- reading -------------------------------------------------------------------------------

  get code(): string | null { return this.idea ? this.engine.encode(this.idea) : null; }
  /** Rolls still available today on this device. The server has the final word. */
  /** The owner's browser only: the server skips its counter, so the tray keeps the newest five and the Roll key never runs out. */
  get god(): boolean { return this.unlimited(); }
  get left(): number { return this.god ? ROLLS_PER_DAY : Math.max(0, ROLLS_PER_DAY - this.rolls.length); }
  /** When the next five arrive, in ms since the epoch. */
  get resetAt(): number { return nextResetMs(this.now()); }
  get isRoll(): boolean { return this.view >= 0; }
  get isPicked(): boolean { return this.pick !== null && this.pick === this.view; }
  get pickedCode(): string | null { return this.pick !== null ? (this.rolls[this.pick] ?? null) : null; }
  get unlockedCount(): number {
    return SLOTS.filter((s) => (s !== 'spice' || this.settings.spice) && !this.held[s]).length;
  }

  private locks(): Locks {
    const out: Locks = {};
    if (!this.idea) return out;
    for (const s of SLOTS) {
      if (!this.held[s]) continue;
      (out as Record<string, unknown>)[s] = this.idea[s];
    }
    return out;
  }

  private show(code: string): boolean {
    const d = this.engine.decode(code);
    if (!d.ok) return false;
    const a = this.engine.analyze(d.idea);
    this.idea = { ...d.idea, score: 0, spark: a.spark, reasons: a.reasons, rarity: a.rarity };
    return true;
  }

  /** Midnight UTC passed while the page was open: today's tray is empty again. Returns true when something changed. */
  refreshDay(): boolean {
    const today = utcDay(this.now());
    if (today === this.day) return false;
    this.startDay(today);
    this.emit();
    return true;
  }

  private startDay(day: string): void {
    this.day = day;
    this.rolls = [];
    this.pick = null;
    if (this.view >= 0) { this.view = -1; this.origin = { kind: 'earlier' }; }
    if (this.notice?.kind === 'limit') this.notice = null;
  }

  // ---- dealing -------------------------------------------------------------------------------

  private remember(idea: Idea): void {
    for (const s of SLOTS) {
      const c = idea[s];
      if (!c) continue;
      this.recent[s].unshift(c.id);
      this.recent[s].length = Math.min(this.recent[s].length, RECENT_MAX);
    }
    this.recent.codes.unshift(this.engine.encode(idea));
    this.recent.codes.length = Math.min(this.recent.codes.length, CODES_MAX);
  }

  /**
   * Spend one roll on `next`. The counter is asked first, and the idea is shown only when it says yes.
   * Whatever the counter returns, the list of today's codes it sends back is merged into the tray.
   */
  private async deal(next: Idea): Promise<boolean> {
    if (this.pending) return false;
    this.refreshDay();
    if (this.left <= 0) return false;
    const code = this.engine.encode(next);
    this.pending = true;
    this.emit();
    try {
      const res = this.gate ? await this.gate.commit(code) : { ok: true as const, day: this.day, codes: [...this.rolls, code] };
      if ('day' in res && res.day !== this.day) this.startDay(res.day);
      if (!res.ok) {
        if (res.reason === 'limit') {
          this.rolls = mergeTray(this.rolls, res.codes);
          this.notice = { kind: 'limit', message: `This network has already rolled ${ROLLS_PER_DAY} times today. Today's ideas are in the tray.`, unlock: [] };
        } else {
          this.notice = { kind: 'offline', message: 'Could not reach the machine, so nothing was rolled. Rolls are counted on our server. Check your connection and try again.', unlock: [] };
        }
        this.changed = [];
        return false;
      }
      if ('god' in res && res.god) this.rollUnlimited(code);
      else {
        this.rolls = mergeTray(this.rolls, res.codes, code);
        if (this.pick !== null && this.pick >= this.rolls.length) this.pick = null;
      }
      const prev = this.idea;
      this.show(code);
      this.view = this.rolls.lastIndexOf(code);
      this.remember(next);
      const moved = SLOTS.filter((s) => !this.held[s] && (!prev || prev[s]?.id !== next[s]?.id));
      this.changed = moved.length ? moved : SLOTS.filter((s) => !this.held[s]);
      this.origin = { kind: 'roll' };
      this.notice = null;
      return true;
    } finally {
      this.pending = false;
      this.emit();
    }
  }

  /** An unlimited roll: the new code goes last, the oldest of six drops off, and the pick follows its roll or goes with it. */
  private rollUnlimited(code: string): void {
    const before = this.rolls;
    const next = [...before.filter((c) => c !== code), code];
    this.rolls = next.slice(Math.max(0, next.length - ROLLS_PER_DAY));
    if (this.pick !== null) {
      const at = this.rolls.indexOf(before[this.pick]);
      this.pick = at >= 0 ? at : null;
    }
  }

  /** Roll every unlocked slot. */
  async rollAll(): Promise<boolean> {
    this.refreshDay();
    if (this.left <= 0 || this.pending) return false;
    const r = this.engine.roll(this.settings, this.locks(), this.recent, this.rng, { banned: this.banned });
    if (!r.ok) return this.conflict(r);
    return this.deal(r.idea);
  }

  /** Swap the twist for one of the remix chips. It costs a roll. */
  async remix(twist: Twist): Promise<boolean> {
    if (!this.idea) return false;
    this.refreshDay();
    if (this.left <= 0 || this.pending) return false;
    const next = { ...this.idea, twist } as Idea;
    const why = this.engine.whyInvalid(next, this.settings);
    if (why) {
      this.notice = { kind: 'invalid', message: why.message, unlock: why.slots };
      this.emit();
      return false;
    }
    return this.deal(next);
  }

  remixes(): Twist[] {
    return this.idea ? this.engine.remixes(this.idea, this.settings, this.recent, this.banned) : [];
  }

  // ---- locks, the tray and the pick (none of these cost a roll) ------------------------------

  toggleHold(slot: SlotName): void {
    if (!this.idea) return;
    this.held[slot] = !this.held[slot];
    if (this.held[slot]) this.seen.hint = true;
    this.notice = null;
    this.changed = [];
    this.emit();
  }

  release(slot: SlotName): void {
    if (!this.held[slot]) return;
    this.held[slot] = false;
    this.notice = null;
    this.changed = [];
    this.emit();
  }

  /** Look at one of today's rolls again. */
  viewRoll(i: number): boolean {
    if (i < 0 || i >= this.rolls.length) return false;
    const prev = this.idea;
    if (!this.show(this.rolls[i])) return false;
    this.view = i;
    this.origin = { kind: 'roll' };
    this.changed = prev ? SLOTS.filter((s) => prev[s]?.id !== this.idea![s]?.id) : [...SLOTS];
    this.notice = null;
    this.emit();
    return true;
  }

  /** Choose the roll on screen as today's pick, or take the pick back. One pick a day, changeable until the day ends. */
  togglePick(): boolean {
    if (this.view < 0) return false;
    const code = this.rolls[this.view];
    if (this.pick === this.view) {
      this.pick = null;
      this.picks = this.picks.filter((p) => p.day !== this.day);
    } else {
      this.pick = this.view;
      this.picks = [{ day: this.day, code }, ...this.picks.filter((p) => p.day !== this.day)].slice(0, PICKS_MAX);
    }
    this.emit();
    return true;
  }

  // ---- ideas that are not rolls --------------------------------------------------------------

  /** Show an idea from a code (a shared link or a saved pick). Returns an error message when it is not a code of this deck. */
  loadCode(input: string, origin: Origin = { kind: 'shared' }): string | null {
    const d = this.engine.decode(input);
    if (!d.ok) return d.error;
    const why = this.engine.whyInvalid(d.idea, { scope: 'week', weirdness: 'unhinged' });
    this.open(d.idea, origin);
    if (why) this.notice = { kind: 'code', message: `This code was not dealt by the machine. ${why.message}`, unlock: why.slots };
    this.emit();
    return null;
  }

  /** Put an idea on screen without spending a roll. If it is one of today's rolls, it counts as that roll. */
  private open(idea: Idea, origin: Origin): void {
    const code = this.engine.encode(idea);
    const prev = this.idea;
    this.held = noHeld();
    this.show(code);
    const at = origin.kind === 'shared' ? this.rolls.indexOf(code) : -1;
    this.view = at;
    this.origin = at >= 0 ? { kind: 'roll' } : origin;
    this.changed = prev ? SLOTS.filter((s) => prev[s]?.id !== this.idea![s]?.id) : [...SLOTS];
    if (!this.changed.length) this.changed = [...SLOTS];
    this.notice = null;
  }

  /** The Daily for a UTC date: the curated pick when there is one, otherwise the seeded roll. */
  dailyCode(date: string): string { return dailyCodeFor(this.engine, this.dailyTable, date); }

  weeklyCode(date: string): string {
    const r = this.engine.roll(WEEKLY_SETTINGS, {}, emptyRecent(), rngFromString(weeklySeed(date)));
    if (!r.ok) throw new Error('the deck cannot deal a weekly');
    return this.engine.encode(r.idea);
  }

  openDaily(date: string): void {
    const d = this.engine.decode(this.dailyCode(date));
    if (!d.ok) return;
    this.open(d.idea, { kind: 'daily', date, n: dailyNumber(date) });
    this.emit();
  }

  openWeekly(date: string): void {
    const d = this.engine.decode(this.weeklyCode(date));
    if (!d.ok) return;
    this.open(d.idea, { kind: 'weekly', week: weeklySeed(date).replace('weekly-', '') });
    this.emit();
  }

  // ---- settings, bans, flags -----------------------------------------------------------------

  /** Settings shape the next roll. They never change the idea on screen. */
  set<K extends keyof Settings>(key: K, value: Settings[K]): void {
    if (this.settings[key] === value) return;
    this.settings = { ...this.settings, [key]: value };
    this.notice = null;
    this.changed = [];
    this.emit();
  }

  /** Never deal this card again. The idea on screen stays as it is. */
  ban(slot: SlotName): void {
    const c = this.idea?.[slot];
    if (!c) return;
    this.banned.add(`${slot}:${c.id}`);
    this.emit();
  }

  unban(key: string): void {
    this.banned.delete(key);
    this.emit();
  }

  markFirstRunSeen(): void { this.seen.firstRun = true; this.emit(); }
  setMuted(m: boolean): void { this.muted = m; this.emit(); }

  private conflict(c: Conflict): false {
    this.notice = { kind: 'conflict', message: c.message, unlock: c.unlock };
    this.changed = [];
    this.emit();
    return false;
  }
}
