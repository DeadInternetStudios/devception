// The app's state: settings, locks, today's latest rolls, the one pick per day, bans and the recent list.
// It holds no DOM. Storage, random numbers and the clock come in as arguments, so tests drive it directly.
//
// Rolling has no limit and sends nothing anywhere. A roll is anything that deals cards: Roll and the remix chips.
// Opening the Daily or a shared link is not a roll. The tray keeps the newest five rolls of the day (src/core/rolls.ts).

import type { Engine } from './engine.ts';
import type { Conflict, Idea, Locks, Recent, Rng, RolledIdea, Settings, SlotName, Twist } from './types.ts';
import { DEFAULT_SETTINGS, SLOTS, emptyRecent } from './types.ts';
import { randomSeed, rngFromString } from './rng.ts';
import { dailyCodeFor, weeklyCodeFor } from './daily.ts';
import { dailyNumber, weeklySeed } from './share.ts';
import { TRAY_SIZE, addToTray, utcDay } from './rolls.ts';
import { ART_IDS, VIEW_IDS } from './art.ts';
import { STACK_IDS } from './stacks.ts';
import { isMechanicId, isVibeId } from './genremix.ts';
import { LOOK_SLOTS, noLookHeld, pinsFromSettings, rollLooks } from './looks.ts';
import type { LookHeld, LookSlot } from './looks.ts';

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
  /** Whether the Art reel is held. Missing in what an older page saved: a style that is not the default counts as held. */
  pins?: Partial<Record<LookSlot, boolean>>;
}

export interface Notice { kind: 'conflict' | 'invalid' | 'code'; message: string; unlock: SlotName[] }

export type Listener = () => void;

const noHeld = (): Held => ({ verb: false, twist: false, pressure: false, world: false, spice: false });

/**
 * What each setting may be. A value saved by another version of the page may not be on its list. Scope, Weirdness and Goal are
 * not here on purpose: they are fixed at Weekend, Fresh and Practice, so whatever a saved state or a link carries, they stay.
 */
const KNOWN = {
  input: ['any', 'mouse', 'keys', 'touch', 'onebutton'],
  stack: STACK_IDS,
  art: ART_IDS,
  view: VIEW_IDS,
  promptType: ['agent', 'chat'],
} as const;

/** Keep the settings this version knows. Anything else, a value or a whole key, falls back to the default, so a roll is never refused over old saved data. */
function sanitize(s: Settings): Settings {
  const out: Settings = { ...DEFAULT_SETTINGS };
  for (const k of Object.keys(KNOWN) as (keyof typeof KNOWN)[]) {
    if ((KNOWN[k] as readonly unknown[]).includes(s[k])) (out as unknown as Record<string, unknown>)[k] = s[k];
  }
  if (isVibeId(s.vibe)) out.vibe = s.vibe;
  if (isMechanicId(s.mechanic)) out.mechanic = s.mechanic;
  if (typeof s.spice === 'boolean') out.spice = s.spice;
  return out;
}

export class Store {
  engine: Engine;
  settings: Settings = { ...DEFAULT_SETTINGS };
  /** The visitor's own saved settings while a shared link's settings are in use. `null` when `settings` is all their own. */
  private own: Settings | null = null;
  held: Held = noHeld();
  /** The look reels that keep their card on a Roll. Unlike `held`, this is saved: an art style you chose is a choice you keep. */
  lookHeld: LookHeld = noLookHeld();
  /** The UTC day the rolls below belong to. */
  day: string;
  /** Today's latest rolls, oldest first, at most five. Codes, not ideas. */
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
  // Sound is off until the visitor asks for it. A fresh device, or a save with no muted field, starts quiet.
  muted = true;
  origin: Origin = { kind: 'roll' };
  notice: Notice | null = null;
  /** The slots that changed in the last action. Used by the reels to know what to spin. */
  changed: SlotName[] = [];
  /** The look reels (Art) that changed in the last action, for the same reason. */
  lookChanged: LookSlot[] = [];
  /** The idea on screen. It is always a decoded code. */
  idea: RolledIdea | null = null;

  private storage: StorageLike | null;
  private rng: Rng;
  /** Its own stream, so rolling looks never moves the stream the ideas are dealt from. */
  private lookRng: Rng;
  private now: () => number;
  private listeners = new Set<Listener>();
  private dailyTable: Record<string, string>;

  /** The curated Daily file loads on demand, so the first page does not pay for it. */
  setDailyTable(table: Record<string, string>): void { this.dailyTable = table; }

  constructor(engine: Engine, opts: { storage?: StorageLike | null; rng?: Rng; lookRng?: Rng; daily?: Record<string, string>; now?: () => number } = {}) {
    this.engine = engine;
    this.storage = opts.storage ?? null;
    this.rng = opts.rng ?? rngFromString(randomSeed());
    this.lookRng = opts.lookRng ?? rngFromString(randomSeed());
    this.dailyTable = opts.daily ?? {};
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
    if (!saved || typeof saved !== 'object' || saved.v !== 2) return;
    try {
      this.restore(saved);
    } catch {
      // Saved data in a shape this version cannot read must never stop the site. Start clean; the next save replaces it.
      this.settings = { ...DEFAULT_SETTINGS };
      this.lookHeld = noLookHeld();
      this.banned = new Set();
      this.recent = emptyRecent();
      this.seen = { hint: false, firstRun: false };
      this.muted = true;
      this.picks = [];
      this.rolls = [];
      this.pick = null;
      this.view = -1;
      this.idea = null;
    }
  }

  /**
   * Read what every tab on this device shares: the settings, bans, recent cards, flags, sound and the saved picks. Only what has
   * the right shape is kept. The settings come back so the caller can tell a shared link's settings from the visitor's own.
   */
  private readShared(saved: Partial<Saved>): Settings {
    const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
    this.banned = new Set(list(saved.banned).filter((x): x is string => typeof x === 'string'));
    const recent = emptyRecent();
    const savedRecent = saved.recent && typeof saved.recent === 'object' ? (saved.recent as unknown as Record<string, unknown>) : {};
    for (const k of Object.keys(recent) as (keyof Recent)[]) recent[k] = list(savedRecent[k]).filter((x): x is string => typeof x === 'string');
    this.recent = recent;
    const seen = saved.seen && typeof saved.seen === 'object' ? saved.seen : { hint: false, firstRun: false };
    this.seen = { hint: !!seen.hint, firstRun: !!seen.firstRun };
    // Only an explicit false turns sound on: a save written before this field existed must not become a noise on load.
    this.muted = saved.muted !== false;
    this.picks = list(saved.picks)
      .filter((p): p is PickEntry => !!p && typeof (p as PickEntry).day === 'string' && this.decodable((p as PickEntry).code))
      .slice(0, PICKS_MAX);
    const settings = sanitize({ ...DEFAULT_SETTINGS, ...(saved.settings && typeof saved.settings === 'object' ? saved.settings : {}) });
    const pins = saved.pins && typeof saved.pins === 'object' && !Array.isArray(saved.pins) ? saved.pins : null;
    const legacy = pinsFromSettings(settings, DEFAULT_SETTINGS);
    this.lookHeld = pins ? (Object.fromEntries(LOOK_SLOTS.map((k) => [k, pins[k] === true])) as LookHeld) : legacy;
    return settings;
  }

  /** Read every field of a saved state, keeping only what has the right shape. */
  private restore(saved: Partial<Saved>): void {
    const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
    this.settings = this.readShared(saved);
    if (saved.day !== this.day) return; // a new day: the old rolls are gone, the picks stay
    const raw = list(saved.rolls);
    this.rolls = raw.filter(this.decodable).slice(0, TRAY_SIZE);
    // `pick` and `view` count into the saved list. Find the same roll again, in case the filter dropped one before it.
    const indexOf = (i: unknown): number => (typeof i === 'number' && Number.isInteger(i) && i >= 0 ? this.rolls.indexOf(raw[i] as string) : -1);
    const pick = indexOf(saved.pick);
    this.pick = pick >= 0 ? pick : null;
    const view = indexOf(saved.view);
    const v = view >= 0 ? view : this.rolls.length - 1;
    if (v >= 0 && this.show(this.rolls[v])) this.view = v;
  }

  /**
   * Another tab saved. Take in what the tabs share and keep what this tab is showing: its tray, its view and its idea. Every
   * save writes the whole state, so a tab that never heard about a ban or a pick would write it away on its next save.
   * Nothing is written here, so two tabs cannot answer each other for ever. Returns false when what is stored is not ours.
   * When nothing is stored the other tab forgot everything on this device, and the shared things are empty here too.
   */
  syncFromStorage(): boolean {
    let raw: string | null = null;
    try { raw = this.storage?.getItem(STORE_KEY) ?? null; } catch { return false; }
    let saved: Partial<Saved> = {};
    if (raw) {
      try { saved = JSON.parse(raw) as Partial<Saved>; } catch { return false; }
      if (!saved || typeof saved !== 'object' || saved.v !== 2) return false;
    }
    const settings = this.readShared(saved);
    if (this.own) this.own = settings; else this.settings = settings;
    const today = this.picks.find((p) => p.day === this.day);
    const at = today ? this.rolls.indexOf(today.code) : -1;
    this.pick = at >= 0 ? at : null;
    this.notice = null;
    this.changed = [];
    this.lookChanged = [];
    this.notify();
    return true;
  }

  save(): void {
    if (!this.storage) return;
    const s: Saved = {
      v: 2, settings: this.own ?? this.settings, day: this.day, rolls: this.rolls, view: this.view, pick: this.pick, picks: this.picks,
      banned: [...this.banned], recent: this.recent, seen: this.seen, muted: this.muted, pins: this.lookHeld,
    };
    try { this.storage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* storage full or blocked: the app keeps working */ }
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private notify(): void {
    for (const fn of this.listeners) fn();
  }

  private emit(): void {
    this.save();
    this.notify();
  }

  // ---- reading -------------------------------------------------------------------------------

  get code(): string | null { return this.idea ? this.engine.encode(this.idea) : null; }
  get isRoll(): boolean { return this.view >= 0; }
  get isPicked(): boolean { return this.pick !== null && this.pick === this.view; }
  get pickedCode(): string | null { return this.pick !== null ? (this.rolls[this.pick] ?? null) : null; }
  get unlockedCount(): number {
    return SLOTS.filter((s) => (s !== 'spice' || this.settings.spice) && !this.held[s]).length;
  }
  /** How many look reels a Roll would spin. */
  get lookUnlockedCount(): number { return LOOK_SLOTS.filter((s) => !this.lookHeld[s]).length; }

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

  /** Midnight UTC passed while the page was open: the tray starts again. Returns true when something changed. */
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
   * Show `next` as a new roll. It goes last in the tray, the oldest roll drops off when there are more than five, and the
   * picked roll never drops off. Nothing is sent anywhere.
   */
  private deal(next: Idea, lookMoved: LookSlot[] = []): boolean {
    this.refreshDay();
    const code = this.engine.encode(next);
    const picked = this.pick !== null ? (this.rolls[this.pick] ?? null) : null;
    this.rolls = addToTray(this.rolls, code, picked);
    this.pick = picked !== null ? this.rolls.indexOf(picked) : null;
    const prev = this.idea;
    this.show(code);
    this.view = this.rolls.lastIndexOf(code);
    this.remember(next);
    const moved = SLOTS.filter((s) => !this.held[s] && (!prev || prev[s]?.id !== next[s]?.id));
    this.changed = moved.length ? moved : SLOTS.filter((s) => !this.held[s]);
    this.lookChanged = lookMoved;
    this.origin = { kind: 'roll' };
    this.notice = null;
    this.emit();
    return true;
  }

  /**
   * Roll every unlocked slot: the five idea reels and the Art reel. With every idea reel held, a Roll turns only the Art
   * reel, and deals no new ticket: it is the same idea in a new look.
   */
  rollAll(): boolean {
    this.refreshDay();
    if (this.unlockedCount === 0) {
      if (this.lookUnlockedCount === 0) return false;
      this.shuffleLooks();
      this.changed = [];
      this.notice = null;
      this.emit();
      return true;
    }
    const r = this.engine.roll(this.settings, this.locks(), this.recent, this.rng, { banned: this.banned });
    if (!r.ok) return this.conflict(r);
    return this.deal(r.idea, this.shuffleLooks());
  }

  /** Give every look reel that is not held a new card. It is saved with the settings and sent nowhere. Returns the reels that moved. */
  private shuffleLooks(): LookSlot[] {
    const next = rollLooks(this.settings, this.lookHeld, this.lookRng);
    const moved = LOOK_SLOTS.filter((k) => next[k] !== undefined);
    if (!moved.length) return [];
    this.settings = { ...this.settings, ...next };
    // The visitor's own copy takes the new looks too. The shared link's other settings stay this visit's.
    if (this.own) this.own = { ...this.own, ...next };
    this.lookChanged = moved;
    return moved;
  }

  /**
   * A device that has never had an art style opens with a rolled one, so its first screen is not Plain shapes.
   * Every other visit opens on the looks it had. Not a roll: no ticket, and the idea does not change.
   */
  openingLooks(): void {
    if (LOOK_SLOTS.some((k) => this.settings[k] !== DEFAULT_SETTINGS[k])) return;
    if (!this.shuffleLooks().length) return;
    this.save();
  }

  /** Hold a look reel, or let it go. A held look keeps its card on every Roll and across visits. */
  toggleLookHold(slot: LookSlot): void {
    this.lookHeld = { ...this.lookHeld, [slot]: !this.lookHeld[slot] };
    if (this.lookHeld[slot]) this.seen.hint = true;
    this.notice = null;
    this.changed = [];
    this.lookChanged = [];
    this.emit();
  }

  /** Choose an art style by hand, as Tune does: it is held, so Roll keeps it until the reel is let go. */
  chooseLook<K extends LookSlot>(slot: K, id: Settings[K]): void {
    this.set(slot, id);
    if (!this.lookHeld[slot]) {
      this.lookHeld = { ...this.lookHeld, [slot]: true };
      this.emit();
    }
  }

  /** Hand a look reel back to the machine: Any, and not held, so the next Roll deals it. */
  releaseLook(slot: LookSlot): void {
    this.set(slot, DEFAULT_SETTINGS[slot]);
    this.lookHeld = { ...this.lookHeld, [slot]: false };
    this.emit();
  }

  /** Swap the twist for one of the remix chips. It is a new roll. */
  remix(twist: Twist): boolean {
    if (!this.idea) return false;
    this.refreshDay();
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

  // ---- locks, the tray and the pick (none of these deal a new roll) --------------------------

  toggleHold(slot: SlotName): void {
    if (!this.idea) return;
    this.held[slot] = !this.held[slot];
    if (this.held[slot]) this.seen.hint = true;
    this.notice = null;
    this.changed = [];
    this.lookChanged = [];
    this.emit();
  }

  release(slot: SlotName): void {
    if (!this.held[slot]) return;
    this.held[slot] = false;
    this.notice = null;
    this.changed = [];
    this.lookChanged = [];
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
    this.lookChanged = [];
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

  /** Put an idea on screen without dealing a roll. If it is one of today's rolls, it is shown as that roll. */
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
    this.lookChanged = [];
    this.notice = null;
  }

  /** The Daily for a UTC date: the curated pick when there is one, otherwise the seeded roll. */
  dailyCode(date: string): string { return dailyCodeFor(this.engine, this.dailyTable, date); }

  weeklyCode(date: string): string { return weeklyCodeFor(this.engine, date); }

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
    // A choice made here is the visitor's own, so it is saved. The link's other settings are not.
    if (this.own) this.own = { ...this.own, [key]: value };
    this.notice = null;
    this.changed = [];
    this.lookChanged = [];
    this.emit();
  }

  /**
   * Settings that come on a shared link (tool, art style, view, scope...) apply to this visit only. What is saved stays the
   * visitor's own copy, so following a friend's link does not change the next visit.
   */
  applyLink(patch: Partial<Settings>): void {
    const kept: Partial<Settings> = { ...patch };
    delete kept.scope; delete kept.weirdness; delete kept.goal; // fixed, as in sanitize
    if (kept.vibe !== undefined && !isVibeId(kept.vibe)) delete kept.vibe;
    if (kept.mechanic !== undefined && !isMechanicId(kept.mechanic)) delete kept.mechanic;
    if (!Object.keys(kept).length) return;
    this.own ??= { ...this.settings };
    this.settings = { ...this.settings, ...kept };
    this.notice = null;
    this.changed = [];
    this.lookChanged = [];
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

  setMuted(m: boolean): void { this.muted = m; this.emit(); }

  private conflict(c: Conflict): false {
    this.notice = { kind: 'conflict', message: c.message, unlock: c.unlock };
    this.changed = [];
    this.lookChanged = [];
    this.emit();
    return false;
  }
}
