// The app's state: settings, locks, the roll history with undo and redo, favorites, bans and the recent list.
// It holds no DOM and takes its storage and random numbers as arguments, so tests drive it directly.

import type { Engine } from './engine.ts';
import type { Conflict, Idea, Locks, Recent, Rng, RolledIdea, Settings, SlotName, Twist } from './types.ts';
import { DEFAULT_SETTINGS, SLOTS, emptyRecent } from './types.ts';
import { randomSeed, rngFromString } from './rng.ts';
import { DAILY_SETTINGS, WEEKLY_SETTINGS, dailyNumber, dailySeed, weeklySeed } from './share.ts';

export const HISTORY_MAX = 50;
export const STORE_KEY = 'dc:v1';
const RECENT_MAX = 30;
const CODES_MAX = 50;

export interface StorageLike { getItem(k: string): string | null; setItem(k: string, v: string): void }

/** What the idea on screen came from, for the meta line above the title. */
export type Origin =
  | { kind: 'roll' }
  | { kind: 'daily'; date: string; n: number }
  | { kind: 'weekly'; week: string }
  | { kind: 'shared' };

export type Held = Record<SlotName, boolean>;

export interface Saved {
  v: 1;
  settings: Settings;
  history: string[];
  cursor: number;
  favorites: string[];
  banned: string[];
  recent: Recent;
  seen: { hint: boolean; firstRun: boolean };
  muted: boolean;
}

export interface Notice { kind: 'conflict' | 'invalid' | 'code'; message: string; unlock: SlotName[] }

export type Listener = () => void;

const noHeld = (): Held => ({ verb: false, twist: false, pressure: false, world: false, spice: false });

export class Store {
  engine: Engine;
  settings: Settings = { ...DEFAULT_SETTINGS };
  held: Held = noHeld();
  history: string[] = [];
  cursor = -1;
  favorites: string[] = [];
  banned = new Set<string>();
  recent: Recent = emptyRecent();
  seen = { hint: false, firstRun: false };
  muted = false;
  origin: Origin = { kind: 'roll' };
  notice: Notice | null = null;
  /** The slot that changed in the last action, or all of them. Used by the reels to know what to spin. */
  changed: SlotName[] = [];
  /** The idea on screen. It is always a decoded history entry. */
  idea: RolledIdea | null = null;

  private storage: StorageLike | null;
  private rng: Rng;
  private listeners = new Set<Listener>();
  private dailyTable: Record<string, string>;

  constructor(engine: Engine, opts: { storage?: StorageLike | null; rng?: Rng; daily?: Record<string, string> } = {}) {
    this.engine = engine;
    this.storage = opts.storage ?? null;
    this.rng = opts.rng ?? rngFromString(randomSeed());
    this.dailyTable = opts.daily ?? {};
    this.load();
  }

  // ---- persistence ---------------------------------------------------------------------------

  private load(): void {
    let saved: Partial<Saved> | null = null;
    try {
      const raw = this.storage?.getItem(STORE_KEY);
      if (raw) saved = JSON.parse(raw) as Partial<Saved>;
    } catch { saved = null; }
    if (!saved || saved.v !== 1) return;
    this.settings = { ...DEFAULT_SETTINGS, ...(saved.settings ?? {}) };
    this.history = (saved.history ?? []).filter((c) => this.engine.decode(c).ok).slice(-HISTORY_MAX);
    this.cursor = Math.min(Math.max(saved.cursor ?? this.history.length - 1, this.history.length ? 0 : -1), this.history.length - 1);
    this.favorites = (saved.favorites ?? []).filter((c) => this.engine.decode(c).ok);
    this.banned = new Set(saved.banned ?? []);
    this.recent = { ...emptyRecent(), ...(saved.recent ?? {}) };
    this.seen = { hint: !!saved.seen?.hint, firstRun: !!saved.seen?.firstRun };
    this.muted = !!saved.muted;
    if (this.cursor >= 0) this.show(this.history[this.cursor]);
  }

  save(): void {
    if (!this.storage) return;
    const s: Saved = {
      v: 1, settings: this.settings, history: this.history, cursor: this.cursor, favorites: this.favorites,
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

  get code(): string | null { return this.cursor >= 0 ? this.history[this.cursor] : null; }
  get canUndo(): boolean { return this.cursor > 0; }
  get canRedo(): boolean { return this.cursor < this.history.length - 1; }
  get unlockedCount(): number {
    return SLOTS.filter((s) => (s !== 'spice' || this.settings.spice) && !this.held[s]).length;
  }
  get isFavorite(): boolean { return !!this.code && this.favorites.includes(this.code); }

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

  // ---- history -------------------------------------------------------------------------------

  private remember(idea: Idea): void {
    for (const s of SLOTS) {
      const c = idea[s];
      if (!c) continue;
      this.recent[s].unshift(c.id);
      this.recent[s].length = Math.min(this.recent[s].length, RECENT_MAX);
    }
    const code = this.engine.encode(idea);
    this.recent.codes.unshift(code);
    this.recent.codes.length = Math.min(this.recent.codes.length, CODES_MAX);
  }

  private push(idea: Idea, changed: SlotName[], origin: Origin): void {
    const code = this.engine.encode(idea);
    this.history = this.history.slice(0, this.cursor + 1);
    this.history.push(code);
    if (this.history.length > HISTORY_MAX) this.history.splice(0, this.history.length - HISTORY_MAX);
    this.cursor = this.history.length - 1;
    this.show(code);
    this.remember(idea);
    this.changed = changed;
    this.origin = origin;
    this.notice = null;
  }

  // ---- actions -------------------------------------------------------------------------------

  /** Roll every unlocked slot. */
  rollAll(): boolean {
    const r = this.engine.roll(this.settings, this.locks(), this.recent, this.rng, { banned: this.banned });
    if (!r.ok) return this.conflict(r);
    const prev = this.idea;
    const changed = SLOTS.filter((s) => !this.held[s] && (!prev || prev[s]?.id !== r.idea[s]?.id));
    this.push(r.idea, changed.length ? changed : SLOTS.filter((s) => !this.held[s]), { kind: 'roll' });
    this.emit();
    return true;
  }

  /** Roll one slot with the other four fixed. */
  rollOne(slot: SlotName): boolean {
    if (!this.idea) return this.rollAll();
    const r = this.engine.rollSlot(this.idea, slot, this.settings, this.recent, this.rng, this.banned);
    if (!r.ok) return this.conflict(r);
    this.push(r.idea, [slot], { kind: 'roll' });
    this.emit();
    return true;
  }

  /** Put a chosen card in a slot (the picker). The caller only offers cards that fit. */
  setCard(slot: SlotName, id: string | null): boolean {
    if (!this.idea) return false;
    const card = id === null ? null : this.engine.get(slot, id);
    if (id !== null && !card) return false;
    if (id === null && slot !== 'spice') return false;
    const next = { ...this.idea, [slot]: card } as Idea;
    const why = this.engine.whyInvalid(next, this.settings);
    if (why) {
      this.notice = { kind: 'invalid', message: why.message, unlock: why.slots };
      this.emit();
      return false;
    }
    this.push(next, [slot], { kind: 'roll' });
    this.emit();
    return true;
  }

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

  undo(): boolean {
    if (!this.canUndo) return false;
    return this.goto(this.cursor - 1);
  }

  redo(): boolean {
    if (!this.canRedo) return false;
    return this.goto(this.cursor + 1);
  }

  private goto(i: number): boolean {
    const prev = this.idea;
    if (!this.show(this.history[i])) return false;
    this.cursor = i;
    this.changed = prev ? SLOTS.filter((s) => prev[s]?.id !== this.idea![s]?.id) : [...SLOTS];
    this.notice = null;
    this.emit();
    return true;
  }

  /** Swap the twist for one of the remix chips. */
  remix(twist: Twist): boolean {
    return this.setCard('twist', twist.id);
  }

  remixes(): Twist[] {
    return this.idea ? this.engine.remixes(this.idea, this.settings, this.recent, this.banned) : [];
  }

  /** Load an idea from a code (a shared link or typed). Returns an error message when it is not a code of this deck. */
  loadCode(input: string, origin: Origin = { kind: 'shared' }): string | null {
    const d = this.engine.decode(input);
    if (!d.ok) return d.error;
    const a = this.engine.analyze(d.idea);
    const why = this.engine.whyInvalid(d.idea, { scope: 'week', weirdness: 'unhinged' });
    this.held = noHeld();
    this.push(d.idea, [...SLOTS], origin);
    if (why) this.notice = { kind: 'code', message: `This code was not dealt by the machine. ${why.message}`, unlock: why.slots };
    void a;
    this.emit();
    return null;
  }

  /** The Daily for a UTC date: the curated pick when there is one, otherwise the seeded roll. */
  dailyCode(date: string): string {
    const curated = this.dailyTable[date];
    if (curated && this.engine.decode(curated).ok) return curated;
    const r = this.engine.roll(DAILY_SETTINGS, {}, emptyRecent(), rngFromString(dailySeed(date)));
    if (!r.ok) throw new Error('the deck cannot deal a daily');
    return this.engine.encode(r.idea);
  }

  weeklyCode(date: string): string {
    const r = this.engine.roll(WEEKLY_SETTINGS, {}, emptyRecent(), rngFromString(weeklySeed(date)));
    if (!r.ok) throw new Error('the deck cannot deal a weekly');
    return this.engine.encode(r.idea);
  }

  openDaily(date: string): void {
    const code = this.dailyCode(date);
    this.held = noHeld();
    const d = this.engine.decode(code);
    if (!d.ok) return;
    this.push(d.idea, [...SLOTS], { kind: 'daily', date, n: dailyNumber(date) });
    this.emit();
  }

  openWeekly(date: string): void {
    const code = this.weeklyCode(date);
    this.held = noHeld();
    const d = this.engine.decode(code);
    if (!d.ok) return;
    this.push(d.idea, [...SLOTS], { kind: 'weekly', week: weeklySeed(date).replace('weekly-', '') });
    this.emit();
  }

  set<K extends keyof Settings>(key: K, value: Settings[K]): void {
    if (this.settings[key] === value) return;
    this.settings = { ...this.settings, [key]: value };
    this.notice = null;
    this.changed = [];
    // Turning Spice off drops the card. Turning it on deals one with the other four cards held.
    if (key === 'spice' && this.idea) {
      if (!value) {
        this.held.spice = false;
        const next = { ...this.idea, spice: null } as Idea;
        this.push(next, ['spice'], this.origin);
      } else if (!this.idea.spice) {
        const r = this.engine.rollSlot(this.idea, 'spice', this.settings, this.recent, this.rng, this.banned);
        if (r.ok) this.push(r.idea, ['spice'], { kind: 'roll' });
      }
    }
    this.emit();
  }

  toggleFavorite(): void {
    const c = this.code;
    if (!c) return;
    this.favorites = this.favorites.includes(c) ? this.favorites.filter((x) => x !== c) : [c, ...this.favorites];
    this.emit();
  }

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
