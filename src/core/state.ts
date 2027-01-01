// The app's state: settings, locks, recent rolls, saved ideas, and bans.
// It holds no DOM. Storage, random numbers and the clock come in as arguments, so tests drive it directly.
//
// Rolling has no limit and sends nothing anywhere.
// Opening a shared link is not a roll. The tray keeps the newest five rolls.

import type { Engine } from './engine.ts';
import type { Conflict, Idea, Locks, Recent, Rng, RolledIdea, Settings, SlotName, Twist } from './types.ts';
import { DEFAULT_SETTINGS, SLOTS, emptyRecent } from './types.ts';
import { pick, randomSeed, rngFromString } from './rng.ts';
import { weeklyCodeFor } from './weekly.ts';
import { WEIRDS, weeklySeed } from './links.ts';
import { addToTray } from './rolls.ts';
import { ART_IDS, VIEW_IDS } from './art.ts';
import { STACK_IDS } from './stacks.ts';
import { ANY, isMechanicId, isVibeId } from './genremix.ts';
import { LOOK_SLOTS, noLookHeld, pinsFromSettings, rollLooks } from './looks.ts';
import { mechanicFits, suitedLooks } from './affinity.ts';
import type { LookHeld, LookSlot } from './looks.ts';
import { cleanJamMinutes, cleanJamTheme, isJamRuleSetting } from './jam.ts';
import { rememberDeal, rotateRooms } from './variety.ts';

export const STORE_KEY = 'dc:v2';
const OVERDRIVE_ROLLS = 10;
const MUTATION_SLOTS: readonly SlotName[] = ['twist', ...SLOTS.filter((slot) => slot !== 'twist')];
export const BOOKMARKS_MAX = 60;

export interface StorageLike { getItem(k: string): string | null; setItem(k: string, v: string): void }

/** What the idea on screen came from, for the meta line above the title. */
export type Origin =
  | { kind: 'roll' }
  | { kind: 'weekly'; week: string }
  | { kind: 'shared' }
  | { kind: 'earlier' };

export type Held = Record<SlotName, boolean>;

const TICKET_KEYS = ['art', 'vibe', 'mechanic', 'stack', 'view', 'promptType', 'weirdness', 'input', 'jamRule', 'jamTheme', 'jamMinutes'] as const;
type TicketSettings = Pick<Settings, (typeof TICKET_KEYS)[number]>;

/** The code carries the idea cards. These settings carry the look reels and the rest of the brief. */
export interface Ticket {
  readonly code: string;
  readonly settings: Readonly<TicketSettings>;
}

export const ticketSettings = (settings: Settings): TicketSettings =>
  Object.fromEntries(TICKET_KEYS.map((key) => [key, settings[key]])) as TicketSettings;
export const ticketKey = ({ code, settings }: Ticket): string => JSON.stringify([code, ...TICKET_KEYS.map((key) => settings[key])]);

export interface Saved {
  v: 2;
  settings: Settings;
  rolls: Ticket[];
  view: number;
  bookmarks: Ticket[];
  banned: string[];
  recent: Recent;
  seen: { hint: boolean; firstRun: boolean };
  muted: boolean;
  /** Whether the Art reel is held. Missing in what an older page saved: a style that is not the default counts as held. */
  pins?: Partial<Record<LookSlot, boolean>>;
}

type StoredState = Partial<Omit<Saved, 'rolls' | 'bookmarks'>> & { rolls?: unknown; bookmarks?: unknown; picks?: unknown };

export interface Notice { kind: 'conflict' | 'invalid' | 'code'; message: string; unlock: SlotName[] }

export type Listener = () => void;

const noHeld = (): Held => ({ verb: false, twist: false, pressure: false, world: false, spice: false });
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/**
 * What each setting may be. A value saved by another version of the page may not be on its list.
 * Scope and Goal are fixed at Week and Practice.
 */
const KNOWN = {
  input: ['any', 'mouse', 'keys', 'touch', 'onebutton'],
  weirdness: WEIRDS,
  stack: STACK_IDS,
  art: ART_IDS,
  view: VIEW_IDS,
  promptType: ['agent', 'chat'],
} as const;

/** Keep the settings this version knows. Anything else, a value or a whole key, falls back to the default, so a roll is never refused over old saved data. */
function sanitize(raw: unknown): Settings {
  const s = raw && typeof raw === 'object' ? raw as Partial<Settings> : {};
  const out: Settings = { ...DEFAULT_SETTINGS };
  for (const k of Object.keys(KNOWN) as (keyof typeof KNOWN)[]) {
    if ((KNOWN[k] as readonly unknown[]).includes(s[k])) (out as unknown as Record<string, unknown>)[k] = s[k];
  }
  if (s.vibe !== undefined && isVibeId(s.vibe)) out.vibe = s.vibe;
  if (s.mechanic !== undefined && isMechanicId(s.mechanic)) out.mechanic = s.mechanic;
  if (typeof s.spice === 'boolean') out.spice = s.spice;
  if (isJamRuleSetting(s.jamRule)) out.jamRule = s.jamRule;
  out.jamTheme = cleanJamTheme(s.jamTheme);
  const jamMinutes = cleanJamMinutes(s.jamMinutes);
  if (jamMinutes !== null) out.jamMinutes = jamMinutes;
  return out;
}

export class Store {
  engine: Engine;
  private preferences: Settings = { ...DEFAULT_SETTINGS };
  /** Settings explicitly supplied by a link also tune rolls made during that visit. */
  private linked: Partial<Settings> = {};
  /** The settings printed on the ticket stay local when another tab changes preferences for future rolls. */
  private displayed: Ticket['settings'] | null = null;
  get settings(): Settings { return { ...this.preferences, ...this.linked, ...this.displayed }; }
  held: Held = noHeld();
  /** The look reels that keep their card on a Roll. Unlike `held`, this is saved: an art style you chose is a choice you keep. */
  lookHeld: LookHeld = noLookHeld();
  /** Recent rolls, oldest first, at most five. */
  rolls: Ticket[] = [];
  /** The selected recent roll, or -1 for an idea opened outside the tray. */
  view = -1;
  /** Saved tickets, newest first. */
  bookmarks: Ticket[] = [];
  banned = new Set<string>();
  recent: Recent = emptyRecent();
  seen = { hint: false, firstRun: false };
  // Sound is off until the visitor asks for it. A fresh device, or a save with no muted field, starts quiet.
  muted = true;
  origin: Origin = { kind: 'roll' };
  notice: Notice | null = null;
  /** The slots that changed in the last action. Used by the reels to know what to spin. */
  changed: SlotName[] = [];
  /** The look reels that changed in the last action, for the same reason. */
  lookChanged: LookSlot[] = [];
  /** The idea on screen. It is always a decoded code. */
  idea: RolledIdea | null = null;

  private storage: StorageLike | null;
  private rng: Rng;
  /** Its own stream, so rolling looks never moves the stream the ideas are dealt from. */
  private lookRng: Rng;
  private listeners = new Set<Listener>();
  constructor(engine: Engine, opts: { storage?: StorageLike | null; rng?: Rng; lookRng?: Rng } = {}) {
    this.engine = engine;
    this.storage = opts.storage ?? null;
    this.rng = opts.rng ?? rngFromString(randomSeed());
    this.lookRng = opts.lookRng ?? rngFromString(randomSeed());
    this.load();
  }

  // ---- persistence ---------------------------------------------------------------------------

  /** Older rolls and bookmarks were codes, and older picks were objects with a code. Missing settings get defaults. */
  private readTicket(raw: unknown): Ticket | null {
    const record = raw && typeof raw === 'object' ? raw : null;
    const code = record && 'code' in record ? record.code : raw;
    if (typeof code !== 'string') return null;
    const d = this.engine.decode(code);
    if (!d.ok) return null;
    const settings = sanitize(record && 'settings' in record ? record.settings : undefined);
    return { code: this.engine.encode(d.idea), settings: ticketSettings(settings) };
  }

  private load(): void {
    let saved: StoredState | null = null;
    try {
      const raw = this.storage?.getItem(STORE_KEY);
      if (raw) saved = JSON.parse(raw) as StoredState;
    } catch { saved = null; }
    if (!saved || typeof saved !== 'object' || saved.v !== 2) return;
    try {
      this.restore(saved);
    } catch {
      // Saved data in a shape this version cannot read must never stop the site. Start clean; the next save replaces it.
      this.preferences = { ...DEFAULT_SETTINGS };
      this.displayed = null;
      this.lookHeld = noLookHeld();
      this.banned = new Set();
      this.recent = emptyRecent();
      this.seen = { hint: false, firstRun: false };
      this.muted = true;
      this.bookmarks = [];
      this.rolls = [];
      this.view = -1;
      this.idea = null;
    }
  }

  /**
   * Read what every tab on this device shares: the settings, bans, recent cards, flags, sound and saved ideas. Only what has
   * the right shape is kept. Each tab keeps the settings attached to the ticket it is showing.
   */
  private readShared(saved: StoredState): void {
    this.banned = new Set(list(saved.banned).filter((x): x is string => typeof x === 'string'));
    const recent = emptyRecent();
    const savedRecent = saved.recent && typeof saved.recent === 'object' ? (saved.recent as unknown as Record<string, unknown>) : {};
    for (const k of Object.keys(recent) as (keyof Recent)[]) recent[k] = list(savedRecent[k]).filter((x): x is string => typeof x === 'string');
    const rooms = recent.openings.length ? recent.openings : recent.codes.map((code) => code.slice(0, 4));
    recent.openings = [...new Set(rooms.filter((key) => /^[A-Z0-9]{4}$/.test(key)))].slice(0, 768);
    this.recent = recent;
    const seen = saved.seen && typeof saved.seen === 'object' ? saved.seen : { hint: false, firstRun: false };
    this.seen = { hint: !!seen.hint, firstRun: !!seen.firstRun };
    // Only an explicit false turns sound on: a save written before this field existed must not become a noise on load.
    this.muted = saved.muted !== false;
    const bookmarks = Array.isArray(saved.bookmarks) ? saved.bookmarks : list(saved.picks);
    const unique = new Map<string, Ticket>();
    for (const raw of bookmarks) {
      const ticket = this.readTicket(raw);
      if (ticket) unique.set(ticketKey(ticket), ticket);
      if (unique.size === BOOKMARKS_MAX) break;
    }
    this.bookmarks = [...unique.values()];
    this.preferences = sanitize(saved.settings);
    const pins = saved.pins && typeof saved.pins === 'object' && !Array.isArray(saved.pins) ? saved.pins : null;
    const legacy = pinsFromSettings(this.preferences, DEFAULT_SETTINGS);
    this.lookHeld = pins ? (Object.fromEntries(LOOK_SLOTS.map((k) => [k, pins[k] === true])) as LookHeld) : legacy;
  }

  /** Read every field of a saved state, keeping only what has the right shape. */
  private restore(saved: StoredState): void {
    this.readShared(saved);
    const rolls = list(saved.rolls).map((value) => this.readTicket(value));
    this.rolls = rolls.reduce<Ticket[]>((tray, ticket) => ticket ? addToTray(tray, ticket, ticketKey) : tray, []);
    // The stored view indexes the unfiltered list.
    const selected = typeof saved.view === 'number' ? rolls[saved.view] : null;
    const selectedKey = selected ? ticketKey(selected) : null;
    const view = this.rolls.findIndex((ticket) => ticketKey(ticket) === selectedKey);
    const at = view >= 0 ? view : this.rolls.length - 1;
    if (at >= 0) this.reopen(this.rolls[at], { kind: 'roll' }, at);
  }

  /**
   * Another tab saved. Take in what the tabs share and keep what this tab is showing: its tray, its view and its idea. Every
   * save writes the whole state, so a tab that never heard about a ban or a saved idea would write it away on its next save.
   * Nothing is written here, so two tabs cannot answer each other for ever. Returns false when what is stored is not ours.
   * When nothing is stored the other tab forgot everything on this device, and the shared things are empty here too.
   */
  syncFromStorage(): boolean {
    let raw: string | null = null;
    try { raw = this.storage?.getItem(STORE_KEY) ?? null; } catch { return false; }
    let saved: StoredState = {};
    if (raw) {
      try { saved = JSON.parse(raw) as StoredState; } catch { return false; }
      if (!saved || typeof saved !== 'object' || saved.v !== 2) return false;
    }
    this.readShared(saved);
    this.notice = null;
    this.changed = [];
    this.lookChanged = [];
    this.notify();
    return true;
  }

  save(): void {
    if (!this.storage) return;
    const s: Saved = {
      v: 2, settings: this.preferences, rolls: this.rolls, view: this.view, bookmarks: this.bookmarks,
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
  get isBookmarked(): boolean {
    const code = this.code;
    return code !== null && this.hasBookmark({ code, settings: ticketSettings(this.settings) });
  }
  hasBookmark(ticket: Ticket): boolean {
    const key = ticketKey(ticket);
    return this.bookmarks.some((saved) => ticketKey(saved) === key);
  }
  get unlockedCount(): number {
    const settings = this.nextSettings;
    const pin = this.engine.jamPin(settings);
    const freeSpice = pin ? pin.id !== this.idea?.spice?.id : this.engine.jamOn(settings);
    return SLOTS.filter((s) => !this.held[s] && (s !== 'spice' || freeSpice)).length;
  }
  /** How many look reels a Roll would spin. */
  get lookUnlockedCount(): number { return this.freeLooks().length; }

  private freeLooks(): LookSlot[] {
    const free = LOOK_SLOTS.filter((slot) => !this.lookHeld[slot]);
    if (!this.idea || this.unlockedCount > 0) return free;
    const available = suitedLooks(this.idea, this.settings.view);
    return free.filter((slot) => slot === 'art' || (available[slot].length
      ? available[slot].some((id) => id !== this.settings[slot])
      : this.settings[slot] !== ANY));
  }

  get nextSettings(): Settings { return { ...this.preferences, ...this.linked }; }

  locks(): Locks {
    const out: Locks = {};
    if (!this.idea) return out;
    for (const s of SLOTS) {
      if (!this.held[s]) continue;
      (out as Record<string, unknown>)[s] = this.idea[s];
    }
    return out;
  }

  private show(idea: Idea): void {
    const a = this.engine.analyze(idea);
    this.idea = { ...idea, score: 0, spark: a.spark, reasons: a.reasons, rarity: a.rarity };
  }

  // ---- dealing -------------------------------------------------------------------------------

  /** Put a new roll at the end of the tray and drop any beyond the limit. */
  private rememberRoll(idea: Idea, settings = this.settings): void {
    const ticket = { code: this.engine.encode(idea), settings: ticketSettings(settings) };
    this.rolls = addToTray(this.rolls, ticket, ticketKey);
    this.displayed = ticket.settings;
    this.view = this.rolls.length - 1;
    this.origin = { kind: 'roll' };
  }

  private deal(next: Idea, lookMoved: LookSlot[] = [], settings = this.settings): boolean {
    const prev = this.idea;
    this.show(next);
    this.rememberRoll(next, settings);
    rememberDeal(this.recent, next, this.engine.encode(next));
    const moved = SLOTS.filter((s) => !this.held[s] && (!prev || prev[s]?.id !== next[s]?.id));
    this.changed = moved.length ? moved : SLOTS.filter((s) => !this.held[s]);
    this.lookChanged = lookMoved;
    this.notice = null;
    this.emit();
    return true;
  }

  /** Roll every unlocked idea and look reel. With the idea reels held, the tray keeps the idea in its new look. */
  rollAll(): boolean { return this.rollBest(1); }

  /** A choice from the finder is a real roll. Only the filters the player picked stay locked.
   * Recheck the deal because bans and Tune can change in a second tab while the list is open. */
  dealChoice(next: Idea, filters: Locks): boolean {
    const settings = this.nextSettings;
    const pin = this.engine.jamPin(settings);
    if (pin && pin.id !== next.spice?.id || !this.engine.jamOn(settings) && next.spice) return false;
    if (!this.engine.valid(next, settings)) return false;
    if (this.lookHeld.mechanic && !mechanicFits(next, settings.mechanic, settings.view)) return false;
    const held = noHeld();
    for (const slot of SLOTS) {
      const card = next[slot];
      if (card && (!this.engine.active[slot].includes(card) || this.banned.has(`${slot}:${card.id}`))) return false;
      if (filters[slot] === undefined) continue;
      if (filters[slot]?.id !== card?.id) return false;
      held[slot] = slot !== 'spice' || this.engine.jamOn(settings);
    }
    this.held = held;
    return this.dealWithLooks(next, settings);
  }

  /** Sample ten rolls and deal the one with the highest spark. Use the roll score as the tiebreaker. */
  overdrive(candidates?: RolledIdea[]): boolean { return this.rollBest(OVERDRIVE_ROLLS, candidates); }

  private rollBest(attempts: number, candidates?: RolledIdea[]): boolean {
    if (this.unlockedCount === 0) return this.rollLooksOnly();
    const settings = this.nextSettings;
    const locks = this.locks();
    const preferredMechanic = this.lookHeld.mechanic ? settings.mechanic : undefined;
    const opts = { banned: this.banned, preferredMechanic };
    let best = this.engine.roll(settings, locks, this.recent, this.rng, opts);
    if (best.ok) candidates?.push(best.idea);
    for (let i = 1; i < attempts; i++) {
      const next = this.engine.roll(settings, locks, this.recent, this.rng, opts);
      if (!next.ok) continue;
      candidates?.push(next.idea);
      if (!best.ok || next.idea.spark > best.idea.spark ||
          (next.idea.spark === best.idea.spark && next.idea.score > best.idea.score)) best = next;
    }
    if (!best.ok) return this.conflict(best);
    return this.dealWithLooks(best.idea, settings);
  }

  private dealWithLooks(idea: Idea, settings: Settings): boolean {
    // The local view may be an older ticket. A new deal uses the current pins, including changes in another tab.
    const moves = this.shuffleLooks(idea, this.lookHeld, settings);
    const { art, vibe, mechanic } = this.nextSettings;
    return this.deal(idea, moves, { ...settings, art, vibe, mechanic });
  }

  /** Change one free card, trying the twist first. If every idea card is held, turn one free look reel. */
  mutate(): boolean {
    if (!this.idea) return false;
    if (this.unlockedCount === 0) {
      const free = this.freeLooks();
      if (!free.length) return false;
      const slot = pick(free, this.lookRng);
      return this.rollLooksOnly({ art: true, vibe: true, mechanic: true, [slot]: false });
    }

    const mechanic = this.settings.mechanic;
    const repairAction = this.lookHeld.mechanic && !mechanicFits(this.idea, mechanic, this.settings.view);
    // Break out of a short list of twists instead of cycling the same action indefinitely.
    const repeated = this.recent.verb.slice(0, 3);
    const switchAction = repeated.length === 3 && repeated.every((id) => id === this.idea!.verb.id);
    const order = repairAction || switchAction ? ['verb' as const, ...MUTATION_SLOTS.filter((slot) => slot !== 'verb')] : MUTATION_SLOTS;
    for (const slot of order) {
      if (this.held[slot] || (slot === 'spice' && !this.engine.jamOn(this.settings))) continue;
      const next = this.mutationFor(this.idea, slot);
      if (next) {
        const keepGenre = this.lookHeld.mechanic || mechanicFits(next, mechanic, this.settings.view);
        const moved = keepGenre ? [] : this.shuffleLooks(next, { art: true, vibe: true, mechanic: false });
        return this.deal(next, moved);
      }
    }
    return this.conflict({
      ok: false, kind: 'no_alternative', message: 'No single card swap fits this idea. Try rolling again.',
      unlock: SLOTS.filter((slot) => this.held[slot] && (slot !== 'spice' || this.engine.jamOn(this.settings))),
    });
  }

  private mutationFor(idea: Idea, slot: SlotName): Idea | null {
    // A pinned jam rule is not a free card: Mutate must not swap it for another rule.
    if (slot === 'spice' && this.engine.jamPin(this.settings)) return null;
    const choices = this.engine.picker(slot, idea, this.settings, this.banned)
      .filter(({ ok, banned, current }) => ok && !banned && !current)
      .map(({ card }) => ({ ...idea, [slot]: card }))
      .filter((next) => this.engine.supportsInput(next.verb, this.settings.input));
    const matching = choices.filter((next) => mechanicFits(next, this.settings.mechanic, this.settings.view));
    const pool = matching.length ? matching : choices;
    const unseen = pool.filter((next) => !this.recent.codes.includes(this.engine.encode(next)));
    let best: { idea: Idea; score: number } | null = null;
    for (const next of rotateRooms(unseen.length ? unseen : pool, this.recent)) {
      const { score } = this.engine.score(next, this.settings, this.recent, this.rng);
      if (!best || score > best.score) best = { idea: next, score };
    }
    return best?.idea ?? null;
  }

  private rollLooksOnly(held: Readonly<LookHeld> = this.lookHeld): boolean {
    this.changed = [];
    this.lookChanged = this.shuffleLooks(this.idea, held);
    if (!this.lookChanged.length) return false;
    if (this.idea) this.rememberRoll(this.idea);
    this.notice = null;
    this.emit();
    return true;
  }

  /**
   * Give every look reel that is not held a new card. It is saved with the settings and sent nowhere. Returns the reels that moved.
   * When the idea is known, the free Vibe and Genre reels are dealt from the ones that suit it, so the ticket never says
   * "Post-apocalypse + Soulslike" about a library. A held reel and a link's pair still win: only free reels are steered.
   */
  private shuffleLooks(idea: Idea | null = null, held: Readonly<LookHeld> = this.lookHeld, settings = this.settings): LookSlot[] {
    const next = rollLooks(settings, held, this.lookRng, idea ? suitedLooks(idea, settings.view) : undefined);
    const moved = LOOK_SLOTS.filter((k) => next[k] !== undefined);
    if (!moved.length) return [];
    this.preferences = { ...this.preferences, ...next };
    for (const slot of moved) delete this.linked[slot];
    if (this.displayed) this.displayed = { ...this.displayed, ...next };
    return moved;
  }

  /**
   * A device that has never picked a look opens on the example shown in the cabinet.
   * Every other visit opens on the looks it had. Not a roll: no ticket, and the idea does not change.
   */
  openingLooks(): void {
    if (this.idea || this.rolls.length || LOOK_SLOTS.some((k) => this.lookHeld[k] || this.settings[k] !== DEFAULT_SETTINGS[k])) return;
    this.preferences = { ...this.preferences, art: 'pixel', vibe: 'horror', mechanic: 'walking' };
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

  // ---- locks, the tray and bookmarks (none of these deal a new roll) --------------------------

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

  /** Look at a recent roll again. */
  viewRoll(i: number): boolean {
    const ticket = this.rolls[i];
    if (!ticket || !this.reopen(ticket, { kind: 'roll' }, i)) return false;
    this.emit();
    return true;
  }

  /** Save or remove the ticket on screen. */
  toggleBookmark(): boolean {
    const code = this.code;
    if (!code) return false;
    const ticket = { code, settings: ticketSettings(this.settings) };
    const key = ticketKey(ticket);
    const index = this.bookmarks.findIndex((saved) => ticketKey(saved) === key);
    this.bookmarks = index >= 0
      ? this.bookmarks.filter((_, i) => i !== index)
      : [ticket, ...this.bookmarks].slice(0, BOOKMARKS_MAX);
    this.emit();
    return true;
  }

  openBookmark(ticket: Ticket): boolean {
    if (!this.reopen(ticket, { kind: 'earlier' }, -1)) return false;
    this.emit();
    return true;
  }

  private reopen(ticket: Ticket, origin: Origin, view: number): boolean {
    const d = this.engine.decode(ticket.code);
    if (!d.ok) return false;
    this.open(d.idea, origin, view, ticket.settings);
    this.linked = {};
    if (origin.kind === 'earlier') {
      this.held = noHeld();
      this.noteInvalidCode(d.idea);
    }
    return true;
  }

  // ---- ideas that are not rolls --------------------------------------------------------------

  /** Clear the displayed ticket and restore the visitor's preferences. The route can apply new settings before drawing. */
  clearTicket(): void {
    this.idea = null;
    this.view = -1;
    this.origin = { kind: 'roll' };
    this.held = noHeld();
    this.notice = null;
    this.changed = [];
    this.lookChanged = [];
    this.linked = {};
    this.displayed = null;
  }

  /** Show an idea from a code. Returns an error message when it is not a code of this deck. */
  loadCode(input: string, origin: Origin = { kind: 'shared' }): string | null {
    const d = this.engine.decode(input);
    if (!d.ok) return d.error;
    const key = ticketKey({ code: this.engine.encode(d.idea), settings: ticketSettings(this.settings) });
    const at = origin.kind === 'shared' ? this.rolls.findIndex((ticket) => ticketKey(ticket) === key) : -1;
    this.held = noHeld();
    this.open(d.idea, at >= 0 ? { kind: 'roll' } : origin, at);
    this.noteInvalidCode(d.idea);
    this.emit();
    return null;
  }

  private noteInvalidCode(idea: Idea): void {
    const why = this.engine.whyInvalid(idea, { scope: 'week', weirdness: 'unhinged' });
    if (why) this.notice = { kind: 'code', message: `These cards clash under the current rules. ${why.message}`, unlock: why.slots };
  }

  private open(idea: Idea, origin: Origin, view = -1, settings: Ticket['settings'] = ticketSettings(this.settings)): void {
    const prev = this.idea;
    const before = this.settings;
    this.displayed = settings;
    this.show(idea);
    this.view = view;
    this.origin = origin;
    this.changed = prev ? SLOTS.filter((s) => prev[s]?.id !== idea[s]?.id) : [...SLOTS];
    this.lookChanged = LOOK_SLOTS.filter((slot) => before[slot] !== settings[slot]);
    this.notice = null;
  }

  weeklyCode(date: string): string { return weeklyCodeFor(this.engine, date); }

  openWeekly(date: string): void {
    const d = this.engine.decode(this.weeklyCode(date));
    if (!d.ok) return;
    this.held = noHeld();
    this.open(d.idea, { kind: 'weekly', week: weeklySeed(date).replace('weekly-', '') });
    this.emit();
  }

  // ---- settings, bans, flags -----------------------------------------------------------------

  /** Settings shape the next roll. They never change the idea on screen. */
  set<K extends keyof Settings>(key: K, value: Settings[K]): void {
    if (this.settings[key] === value && this.preferences[key] === value) return;
    this.preferences = { ...this.preferences, [key]: value };
    delete this.linked[key];
    if (this.displayed && key in this.displayed) this.displayed = { ...this.displayed, [key]: value };
    this.notice = null;
    this.changed = [];
    this.lookChanged = [];
    this.emit();
  }

  /**
   * Settings that come on a shared link (tool, art style, view, weirdness...) apply to this visit only. What is saved stays the
   * visitor's own copy, so following a friend's link does not change the next visit.
   */
  applyLink(patch: Partial<Settings>): void {
    const kept: Partial<Settings> = { ...patch };
    delete kept.scope; delete kept.goal; // fixed, as in sanitize
    if (kept.weirdness !== undefined && !WEIRDS.includes(kept.weirdness)) delete kept.weirdness;
    if (kept.vibe !== undefined && !isVibeId(kept.vibe)) delete kept.vibe;
    if (kept.mechanic !== undefined && !isMechanicId(kept.mechanic)) delete kept.mechanic;
    if (!Object.keys(kept).length) return;
    this.linked = { ...this.linked, ...kept };
    if (this.displayed) this.displayed = ticketSettings({ ...this.settings, ...kept });
    this.notice = null;
    this.changed = [];
    this.lookChanged = [];
  }

  /** Never deal this card again. The idea on screen stays as it is. */
  ban(slot: SlotName): void {
    const c = this.idea?.[slot];
    if (!c) return;
    this.banned.add(`${slot}:${c.id}`);
    this.held[slot] = false;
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
