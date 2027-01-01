// The reels. Each is a module: a key that carries its name, and under it a window with a strip of cards. A card is a symbol
// on the slot's hue and its name printed beside or under it, so the reels carry all the words the machine needs. Five reels
// deal the idea (Action, Twist, Difficulty, World, Jam rule), the sixth deals the Art style, and two more deal the genre pair
// (a Vibe and a Mechanic), which goes into the prompt and not into the description.
// A roll spins only the reels that changed and stops them 165 ms apart, the Twist last. The first stops after 0.78 s and a
// full roll of all eight ends after about 1.94 s. The Roll key turns into a Stop key meanwhile (`stop()` below).

import type { Engine } from '../core/engine.ts';
import type { AnyCard, RolledIdea, SlotName } from '../core/types.ts';
import { SLOTS } from '../core/types.ts';
import { LOOK_LABEL, LOOK_SLOTS, lookPool } from '../core/looks.ts';
import type { LookCard, LookSlot } from '../core/looks.ts';
import { NO_SPICE } from '../core/readout.ts';
import { buildStrip, restingTriple } from '../core/strip.ts';
import type { Triple } from '../core/strip.ts';
import { $, el, icon, reducedMotion, setIcon, sleep } from './dom.ts';
import { tileImage } from './symbols.ts';
import { clunk, haptic, stopTicks, tick } from './audio.ts';

/** The names on the page. The deck, the code and the prompt keep their own words (verb, pressure, spice); this is the only table that renames them. */
export const SLOT_LABEL: Record<SlotName, string> = { verb: 'Action', twist: 'Twist', pressure: 'Difficulty', world: 'World', spice: 'Jam rule' };

/** A reel is one of the five idea slots, the Art reel, or one of the two genre reels. */
export type ReelSlot = SlotName | LookSlot;
export type ReelCard = AnyCard | LookCard;

/** The reels as they sit on the page, left to right and top to bottom. */
export const REEL_SLOTS: readonly ReelSlot[] = [...SLOTS, ...LOOK_SLOTS];
export const isIdeaSlot = (slot: ReelSlot): slot is SlotName => (SLOTS as readonly string[]).includes(slot);
export const REEL_LABEL: Record<ReelSlot, string> = { ...SLOT_LABEL, ...LOOK_LABEL };

/** The order the reels stop in: the page's reading order, with the Twist last because it is the reveal. */
export const STOP_ORDER: readonly ReelSlot[] = ['verb', 'pressure', 'world', 'spice', 'art', 'vibe', 'mechanic', 'twist'];
/** The two genre reels, which have a list to choose from. */
export const isGenreSlot = (slot: ReelSlot): slot is 'vibe' | 'mechanic' => slot === 'vibe' || slot === 'mechanic';

const BEZIER: [number, number, number, number] = [0.12, 0.55, 0.08, 1];
const BASE_MS = 780;
const GAP_MS = 165;
const SOLO_MS = 850;
const PASSES = 18;

export interface ReelHooks {
  /** Tap a reel or its Hold key: keep the card, or let it go. Never spends a roll. */
  hold(slot: ReelSlot): void;
  /** Long press or right click: the card's own sheet, where it can be banned (idea reels), Tune (the Art reel), or the list (a genre reel). */
  more(slot: ReelSlot): void;
  /** The list key on a genre reel: pick the Vibe or the Mechanic by name. */
  choose(slot: 'vibe' | 'mechanic'): void;
  focus(slot: ReelSlot): void;
  /** A roll begins, and these reels will spin. */
  started(spinning: ReelSlot[]): void;
  /** A reel has come to rest on its card. */
  stopped(slot: ReelSlot): void;
}

/** True when a reel is switched off (the Spice reel with Spice off), given the card it would show. */
export type OffFn = (slot: ReelSlot, card: ReelCard | null) => boolean;

// ---- easing, so ticks can land when a card actually passes the payline ----------------------------

function bezierY(t: number): number {
  const [x1, y1, x2, y2] = BEZIER;
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  let lo = 0, hi = 1;
  for (let i = 0; i < 24; i++) {
    const s = (lo + hi) / 2;
    const x = ((ax * s + bx) * s + cx) * s;
    if (x < t) lo = s; else hi = s;
  }
  const s = (lo + hi) / 2;
  return ((ay * s + by) * s + cy) * s;
}

/** The time fraction at which the eased progress reaches `p`. */
function timeAtProgress(p: number): number {
  let lo = 0, hi = 1;
  for (let i = 0; i < 20; i++) {
    const m = (lo + hi) / 2;
    if (bezierY(m) < p) lo = m; else hi = m;
  }
  return (lo + hi) / 2;
}

// ---- what a reel shows ---------------------------------------------------------------------------

/** A name this long is set smaller on a short phone, where a reel holds two lines of it (cabinet.css). */
const LONG_NAME = 20;

/**
 * One cell of a strip: the card's symbol on a tile in the slot's hue, and its name under it. No card means a blank cell,
 * and Spice with no card is a dashed outline that says so.
 */
export function cellEl(card: ReelCard | null, off = false): HTMLElement {
  if (!card && !off) return el('div', { class: 'cell' });
  return el('div', { class: `cell${off ? ' cell--off' : ''}` },
    el('span', { class: 'tile', 'aria-hidden': 'true' }, card ? tileImage(card) : '–'),
    el('span', card && card.name.length > LONG_NAME ? { class: 'cell__name', 'data-long': '' } : { class: 'cell__name' }, card ? card.name : NO_SPICE));
}

export class Reels {
  private root: HTMLElement;
  private engine: Engine;
  private hooks: ReelHooks;
  private running: Animation[] = [];
  private triples: Partial<Record<ReelSlot, Triple<ReelCard>>> = {};
  private pressTimer = 0;
  private longFired = false;
  private gen = 0;
  /** True while reels are being finished by hand, so six stops do not make six clunks. */
  private quiet = false;

  constructor(root: HTMLElement, engine: Engine, hooks: ReelHooks) {
    this.root = root;
    this.engine = engine;
    this.hooks = hooks;
    for (const slot of REEL_SLOTS) {
      const lock = icon('unlock', 18);
      lock.classList.add('hold__lock');
      this.reel(slot).replaceChildren(
        el('div', { class: 'reel__head' },
          el('button', { class: 'hold', type: 'button', 'aria-pressed': 'false', 'aria-label': `Hold ${REEL_LABEL[slot]}` },
            isGenreSlot(slot) ? null : el('i', { class: 'pip', 'aria-hidden': 'true' }), el('span', { class: 'hold__t', 'aria-hidden': 'true' }, REEL_LABEL[slot]), lock),
          isGenreSlot(slot) ? el('button', { class: 'choose', type: 'button', 'aria-label': `Choose the ${REEL_LABEL[slot].toLowerCase()} from a list` }, icon('chevron', 20)) : null),
        el('div', { class: 'reel__window' },
          el('button', { class: 'reel__body', type: 'button', 'aria-label': REEL_LABEL[slot] }, el('div', { class: 'reel__strip' }))),
      );
    }
    this.wire();
  }

  /** True while any reel is turning. */
  get spinning(): boolean { return this.running.length > 0; }

  private reel(slot: ReelSlot): HTMLElement { return $(`.reel[data-slot="${slot}"]`, this.root); }
  private body(slot: ReelSlot): HTMLElement { return $('.reel__body', this.reel(slot)); }
  private strip(slot: ReelSlot): HTMLElement { return $('.reel__strip', this.reel(slot)); }
  private pool(slot: ReelSlot): readonly ReelCard[] { return isIdeaSlot(slot) ? this.engine.active[slot] : lookPool(slot); }

  private wire(): void {
    this.root.addEventListener('click', (e) => {
      const li = (e.target as HTMLElement).closest<HTMLElement>('.reel');
      if (!li) return;
      if (this.longFired) { this.longFired = false; return; }
      const slot = li.dataset.slot as ReelSlot;
      if (isGenreSlot(slot) && (e.target as HTMLElement).closest('.choose')) { this.hooks.choose(slot); return; }
      this.hooks.hold(slot);
    });
    // Long press opens the card's sheet. A right click does the same on desktop.
    this.root.addEventListener('pointerdown', (e) => {
      const body = (e.target as HTMLElement).closest<HTMLElement>('.reel__body');
      if (!body) return;
      const slot = body.closest<HTMLElement>('.reel')!.dataset.slot as ReelSlot;
      this.longFired = false;
      window.clearTimeout(this.pressTimer);
      this.pressTimer = window.setTimeout(() => { this.longFired = true; haptic(15); this.hooks.more(slot); }, 480);
    });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel', 'scroll']) {
      this.root.addEventListener(ev, () => window.clearTimeout(this.pressTimer), { passive: true });
    }
    this.root.addEventListener('contextmenu', (e) => {
      const li = (e.target as HTMLElement).closest<HTMLElement>('.reel__body');
      if (!li) return;
      e.preventDefault();
      this.hooks.more(li.closest<HTMLElement>('.reel')!.dataset.slot as ReelSlot);
    });
    this.root.addEventListener('focusin', (e) => {
      const li = (e.target as HTMLElement).closest<HTMLElement>('[data-slot]');
      if (li) this.hooks.focus(li.dataset.slot as ReelSlot);
    });
    this.root.addEventListener('pointerover', (e) => {
      const li = (e.target as HTMLElement).closest<HTMLElement>('[data-slot]');
      if (li) this.hooks.focus(li.dataset.slot as ReelSlot);
    });
  }

  /** Light the hold lamps, frame the held reels, and dim a reel that is off (Spice, when it is off). */
  syncHeld(held: Record<ReelSlot, boolean>, cards: Record<ReelSlot, ReelCard | null | undefined>, off: OffFn, example = false): void {
    for (const slot of REEL_SLOTS) {
      const on = !!held[slot];
      const card = cards[slot] ?? null;
      const dim = off(slot, card);
      const label = REEL_LABEL[slot];
      const name = card ? `: ${card.name}` : '';
      const li = this.reel(slot);
      const key = $<HTMLButtonElement>('.hold', li);
      const choose = example && isIdeaSlot(slot);
      if (choose) key.removeAttribute('aria-pressed');
      else key.setAttribute('aria-pressed', String(on));
      key.setAttribute('aria-label', `${choose ? 'Choose' : on ? 'Unlock' : 'Lock'} ${label}${name}`);
      // An explicit “No jam rule” selection is a lock too. It must remain releasable.
      key.disabled = !on && (dim || (!card && isIdeaSlot(slot)));
      setIcon(key, on ? 'lock' : 'unlock');
      li.classList.toggle('is-held', on);
      li.classList.toggle('is-off', dim);
      const body = $<HTMLButtonElement>('.reel__body', li);
      body.setAttribute('aria-label', `${label}${name}. ${choose ? 'Example. Tap to find ideas.' : on ? 'Locked, tap to unlock.' : 'Tap to lock.'}`);
      body.disabled = key.disabled;
    }
  }

  /** Stop whatever is spinning and show the final cards at once, without a sound. */
  settle(): void {
    this.quiet = true;
    stopTicks();
    // Only reels still turning are finished. One that already landed was cancelled, and finish() on a cancelled animation
    // would play it again and leave its strip pushed out of view.
    for (const a of this.running) {
      if (a.playState !== 'running' && a.playState !== 'paused') continue;
      try { a.finish(); } catch { /* already done */ }
    }
    this.running = [];
  }

  /** The Stop key: show the result now, with one clunk and not six. Returns false when nothing was spinning. */
  stop(): boolean {
    if (!this.running.length) return false;
    this.settle();
    clunk(); haptic(15);
    return true;
  }

  /** Put three cells in a reel and park it with the middle one on the payline. CSS keeps it there at any size. */
  private park(slot: ReelSlot, triple: Triple<ReelCard>, off: boolean): void {
    this.triples[slot] = triple;
    const strip = this.strip(slot);
    strip.classList.remove('reel--blur', 'reel--turbo');
    strip.style.removeProperty('transform');
    strip.replaceChildren(cellEl(triple.prev), cellEl(triple.cur, off), cellEl(triple.next));
  }

  /** A reel that does not spin: keep what it shows if the card is the same, and deal it neighbours if not. */
  private still(slot: ReelSlot, card: ReelCard | null, off: boolean): void {
    const had = this.triples[slot];
    if (had && had.cur === card && card) { this.park(slot, had, off); return; }
    if (!card) { this.park(slot, { prev: null, cur: null, next: null }, off); return; }
    this.park(slot, restingTriple(buildStrip(this.pool(slot), null, card, 0, Math.random)), off);
  }

  /**
   * Show these cards. Reels in `changed` spin (or crossfade under reduced motion), the rest are set at once.
   * Resolves when the last reel has stopped.
   */
  async show(cards: Record<ReelSlot, ReelCard | null | undefined>, changed: readonly ReelSlot[], animate: boolean, off: OffFn,
    candidates: readonly RolledIdea[] = [], onRound?: (round: number, total: number) => void): Promise<void> {
    this.settle();
    this.quiet = false;
    const gen = ++this.gen; // a handler from an older roll must never touch the cards of this one
    const card = (slot: ReelSlot): ReelCard | null => cards[slot] ?? null;
    const spinning = animate ? STOP_ORDER.filter((s) => changed.includes(s) && !off(s, card(s))) : [];
    this.hooks.started([...spinning]);

    for (const slot of REEL_SLOTS) {
      if (!spinning.includes(slot)) this.still(slot, card(slot), off(slot, card(slot)));
    }
    if (!spinning.length) return;

    if (reducedMotion()) {
      for (const slot of spinning) {
        this.still(slot, card(slot), false);
        this.strip(slot).animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: 'ease-out' });
        this.hooks.stopped(slot);
      }
      clunk();
      await sleep(150);
      return;
    }

    // Two cells per burst, with a brief hold on each scored combination.
    const rounds = candidates.length;
    const beat = 145;
    const base = spinning.length === 1 ? SOLO_MS : BASE_MS;
    const done: Promise<void>[] = [];
    spinning.forEach((slot, k) => {
      const strip = this.strip(slot);
      const body = this.body(slot);
      const stopAt = rounds ? rounds * beat + 180 + k * 48 : base + k * GAP_MS;
      const passes = PASSES + Math.floor(Math.random() * 7) + k * 2; // a few more symbols go by on the later reels
      const run = buildStrip(this.pool(slot), this.triples[slot] ?? null, card(slot), rounds ? rounds * 2 - 1 : passes, Math.random);
      if (isIdeaSlot(slot)) candidates.forEach((idea, i) => { run.cells[3 + i * 2] = idea[slot] ?? null; });
      strip.replaceChildren(...run.cells.map((c) => cellEl(c)));
      strip.classList.add(rounds ? 'reel--turbo' : 'reel--blur');
      const cell = (strip.firstElementChild as HTMLElement).offsetHeight;
      const winH = body.offsetHeight;
      // With the window `winH` tall, the cell at index i sits on the payline when the strip is shifted by this much.
      const shift = (i: number): number => (winH - cell) / 2 - i * cell;
      const frame = (i: number, ms: number): Keyframe => ({ transform: `translateY(${shift(i)}px)`, offset: ms / stopAt });
      const frames = [frame(1, 0)];
      for (let i = 0; i < rounds; i++) {
        frames.push(frame(3 + 2 * i, i * beat + 81), frame(3 + 2 * i, (i + 1) * beat));
      }
      frames.push(frame(run.at, stopAt));
      const anim = strip.animate(frames, {
        duration: stopAt, easing: rounds ? 'linear' : `cubic-bezier(${BEZIER.join(',')})`, fill: 'forwards',
      });
      if (rounds && k === 0) {
        let last = 0;
        const count = () => {
          if (gen !== this.gen || anim.playState !== 'running') return;
          const round = Math.min(rounds, 1 + Math.floor(Number(anim.currentTime) / beat));
          if (round !== last) onRound?.(round, rounds);
          last = round;
          if (round < rounds) requestAnimationFrame(count);
        };
        count();
      }
      this.running.push(anim);
      // The ticks of the last reel to stop, rising in pitch, each when a symbol crosses the payline.
      if (rounds && k === 0) {
        for (let i = 0; i < rounds; i++) tick((i * beat + 81) / 1000, (i + 1) / rounds);
      } else if (!rounds && k === spinning.length - 1) {
        const n = Math.min(run.at - 1, 18);
        for (let i = 1; i <= n; i++) tick((stopAt * timeAtProgress(i / n)) / 1000, i / n);
      }
      done.push(anim.finished.then(() => {
        if (gen !== this.gen) { anim.cancel(); return; } // a newer show owns this strip now, but this one must not hold it
        this.park(slot, restingTriple(run), false);
        anim.cancel();
        if (!this.quiet) {
          clunk(); haptic(10);
          // A mechanical settle: the strip drops a hair past its card and comes back, so each stop is seen as well as heard.
          strip.classList.remove('is-settling');
          void strip.offsetWidth;
          strip.classList.add('is-settling');
        }
        this.hooks.stopped(slot);
      }, () => { /* cancelled by a newer roll */ }));
    });
    await Promise.all(done);
    if (gen === this.gen) this.running = [];
  }
}
