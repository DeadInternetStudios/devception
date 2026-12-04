// The five reels. Each reel is a cream strip with big symbols behind glass and a Hold key under it. The names are not on
// the reels: they are printed in the readout panel (lcd.ts) as each reel stops, because a reel is too narrow for them.
// A roll spins only the slots that changed and stops them 400 ms apart with the Twist last. The first reel stops after
// 1.4 s and a full roll ends after about 3 s. The Roll key turns into a Stop key meanwhile (`stop()` below).

import type { Engine } from '../core/engine.ts';
import type { Held } from '../core/state.ts';
import type { AnyCard, Idea, Settings, SlotName } from '../core/types.ts';
import { SLOTS } from '../core/types.ts';
import { buildStrip, restingTriple } from '../core/strip.ts';
import type { Triple } from '../core/strip.ts';
import { $, el, reducedMotion, sleep } from './dom.ts';
import { clunk, haptic, stopTicks, tick } from './audio.ts';

export const SLOT_LABEL: Record<SlotName, string> = { verb: 'Verb', twist: 'Twist', pressure: 'Pressure', world: 'World', spice: 'Spice' };

/** Stop order: the Twist is last, it is the reveal. */
const STOP_ORDER: SlotName[] = ['verb', 'pressure', 'world', 'spice', 'twist'];
const BEZIER: [number, number, number, number] = [0.12, 0.7, 0.18, 1];

export interface ReelHooks {
  /** Tap a reel or its Hold key: keep the card, or let it go. Never spends a roll. */
  hold(slot: SlotName): void;
  /** Long press or right click: the card's own sheet, where it can be banned. */
  more(slot: SlotName): void;
  focus(slot: SlotName): void;
  /** A roll begins, and these reels will spin. */
  started(spinning: SlotName[]): void;
  /** A reel has come to rest on its card. */
  stopped(slot: SlotName): void;
}

/** When the first reel stops, the gap between stops, and when a lone reel stops. A full roll lasts BASE + 4 x GAP. */
export const STOP_BASE_MS = 1400;
export const STOP_GAP_MS = 400;
export const SOLO_STOP_MS = 1800;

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

/** One cell of a strip: a big symbol on the slot's hue. No card means a blank cell, and Spice with no card is a dashed outline. */
export function cellEl(slot: SlotName, card: AnyCard | null, off = false): HTMLElement {
  if (!card && !off) return el('div', { class: 'cell' });
  return el('div', { class: `cell${off ? ' cell--off' : ''}` },
    el('span', { class: 'tile', 'aria-hidden': 'true' }, card ? card.emoji : '–'));
}

export class Reels {
  private root: HTMLElement;
  private holds: HTMLElement;
  private engine: Engine;
  private hooks: ReelHooks;
  private running: Animation[] = [];
  private triples: Partial<Record<SlotName, Triple<AnyCard>>> = {};
  private pressTimer = 0;
  private longFired = false;
  private gen = 0;
  /** True while reels are being finished by hand, so five stops do not make five clunks. */
  private quiet = false;

  constructor(root: HTMLElement, holds: HTMLElement, engine: Engine, hooks: ReelHooks) {
    this.root = root;
    this.holds = holds;
    this.engine = engine;
    this.hooks = hooks;
    for (const slot of SLOTS) {
      this.reel(slot).replaceChildren(
        el('button', { class: 'reel__body', type: 'button', 'data-act': 'tap', 'aria-label': SLOT_LABEL[slot] }, el('div', { class: 'reel__strip' })),
      );
      this.holdLi(slot).replaceChildren(
        el('button', { class: 'hold', type: 'button', 'aria-pressed': 'false', 'aria-label': `Hold ${SLOT_LABEL[slot]}` }, el('span', { class: 'hold__t', 'aria-hidden': 'true' }, 'Hold')),
      );
    }
    this.wire();
  }

  private reel(slot: SlotName): HTMLElement { return $(`.reel[data-slot="${slot}"]`, this.root); }
  private holdLi(slot: SlotName): HTMLElement { return $(`li[data-slot="${slot}"]`, this.holds); }
  private strip(slot: SlotName): HTMLElement { return $('.reel__strip', this.reel(slot)); }

  private wire(): void {
    this.root.addEventListener('click', (e) => {
      const li = (e.target as HTMLElement).closest<HTMLElement>('.reel');
      if (!li) return;
      if (this.longFired) { this.longFired = false; return; }
      this.hooks.hold(li.dataset.slot as SlotName);
    });
    this.holds.addEventListener('click', (e) => {
      const li = (e.target as HTMLElement).closest<HTMLElement>('li[data-slot]');
      if (li && (e.target as HTMLElement).closest('.hold')) this.hooks.hold(li.dataset.slot as SlotName);
    });
    // Long press opens the card's sheet. A right click does the same on desktop.
    this.root.addEventListener('pointerdown', (e) => {
      const body = (e.target as HTMLElement).closest<HTMLElement>('.reel__body');
      if (!body) return;
      const slot = body.closest<HTMLElement>('.reel')!.dataset.slot as SlotName;
      this.longFired = false;
      window.clearTimeout(this.pressTimer);
      this.pressTimer = window.setTimeout(() => { this.longFired = true; haptic(15); this.hooks.more(slot); }, 480);
    });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel', 'scroll']) {
      this.root.addEventListener(ev, () => window.clearTimeout(this.pressTimer), { passive: true });
    }
    this.root.addEventListener('contextmenu', (e) => {
      const li = (e.target as HTMLElement).closest<HTMLElement>('.reel');
      if (!li) return;
      e.preventDefault();
      this.hooks.more(li.dataset.slot as SlotName);
    });
    for (const area of [this.root, this.holds]) {
      area.addEventListener('focusin', (e) => {
        const li = (e.target as HTMLElement).closest<HTMLElement>('[data-slot]');
        if (li) this.hooks.focus(li.dataset.slot as SlotName);
      });
      area.addEventListener('pointerover', (e) => {
        const li = (e.target as HTMLElement).closest<HTMLElement>('[data-slot]');
        if (li) this.hooks.focus(li.dataset.slot as SlotName);
      });
    }
  }

  /** Light the hold lamps, frame the held reels, and dim Spice when it is off. */
  syncHeld(held: Held, settings: Settings, idea: Idea | null): void {
    for (const slot of SLOTS) {
      const on = !!held[slot];
      const off = slot === 'spice' && !settings.spice;
      const name = idea?.[slot] ? `: ${idea[slot]!.name}` : '';
      const key = $<HTMLButtonElement>('.hold', this.holdLi(slot));
      key.setAttribute('aria-pressed', String(on));
      key.setAttribute('aria-label', `${on ? 'Unlock' : 'Lock'} ${SLOT_LABEL[slot]}${name}`);
      key.disabled = off;
      $('.hold__t', key).textContent = on ? 'Held' : 'Hold';
      const li = this.reel(slot);
      li.classList.toggle('is-held', on);
      const body = $<HTMLButtonElement>('.reel__body', li);
      body.setAttribute('aria-label', `${SLOT_LABEL[slot]}${name}. ${on ? 'Locked, tap to unlock.' : 'Tap to lock.'}`);
      body.disabled = off;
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

  /** The Stop key: show the result now, with one clunk and not five. Returns false when nothing was spinning. */
  stop(): boolean {
    if (!this.running.length) return false;
    this.settle();
    clunk();
    haptic(15);
    return true;
  }

  /** Put three cells in a reel and park it with the middle one on the payline. CSS keeps it there at any size. */
  private park(slot: SlotName, triple: Triple<AnyCard>, off: boolean): void {
    this.triples[slot] = triple;
    const strip = this.strip(slot);
    strip.classList.remove('reel--blur');
    strip.style.removeProperty('transform');
    strip.replaceChildren(
      cellEl(slot, triple.prev),
      cellEl(slot, triple.cur, off),
      cellEl(slot, triple.next),
    );
  }

  /** A reel that does not spin: keep what it shows if the card is the same, and deal it neighbours if not. */
  private still(slot: SlotName, card: AnyCard | null, settings: Settings): void {
    const off = slot === 'spice' && (!card || !settings.spice);
    const had = this.triples[slot];
    if (had && had.cur === card && card) { this.park(slot, had, off); return; }
    if (!card) { this.park(slot, { prev: null, cur: null, next: null }, off); return; }
    this.park(slot, restingTriple(buildStrip(this.engine.active[slot], null, card, 0, Math.random)), off);
  }

  /**
   * Show an idea. Slots in `changed` spin (or crossfade under reduced motion), the rest are set at once.
   * Resolves when the last reel has stopped.
   */
  async show(idea: Idea, settings: Settings, changed: SlotName[], animate: boolean): Promise<void> {
    this.settle();
    this.quiet = false;
    const gen = ++this.gen; // a handler from an older roll must never touch the cards of this one
    const spinning = animate ? STOP_ORDER.filter((s) => changed.includes(s) && !(s === 'spice' && !settings.spice)) : [];
    this.hooks.started(spinning);

    for (const slot of SLOTS) {
      if (!spinning.includes(slot)) this.still(slot, idea[slot], settings);
    }
    if (!spinning.length) return;

    if (reducedMotion()) {
      for (const slot of spinning) {
        this.still(slot, idea[slot], settings);
        this.strip(slot).animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: 'ease-out' });
        this.hooks.stopped(slot);
      }
      clunk();
      await sleep(150);
      return;
    }

    const base = spinning.length === 1 ? SOLO_STOP_MS : STOP_BASE_MS;
    const done: Promise<void>[] = [];
    spinning.forEach((slot, k) => {
      const strip = this.strip(slot);
      const body = this.reel(slot);
      const stopAt = base + k * STOP_GAP_MS;
      const passes = 14 + Math.floor(Math.random() * 7) + k * 2; // 14 to 20 symbols pass by, a few more on the later reels
      const run = buildStrip(this.engine.active[slot], this.triples[slot] ?? null, idea[slot], passes, Math.random);
      strip.replaceChildren(...run.cells.map((card) => cellEl(slot, card)));
      strip.classList.add('reel--blur');
      const cell = (strip.firstElementChild as HTMLElement).offsetHeight;
      const winH = body.offsetHeight;
      // With the window `winH` tall, the cell at index i sits on the payline when the strip is shifted by this much.
      const shift = (i: number): number => (winH - cell) / 2 - i * cell;
      const anim = strip.animate(
        [{ transform: `translateY(${shift(1)}px)` }, { transform: `translateY(${shift(run.at)}px)` }],
        { duration: stopAt, easing: `cubic-bezier(${BEZIER.join(',')})`, fill: 'forwards' },
      );
      this.running.push(anim);
      // The ticks of the last reel to stop, rising in pitch, each when a symbol crosses the payline.
      if (k === spinning.length - 1) {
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
          strip.animate([{ translate: '0 6px' }, { translate: '0 -2px', offset: 0.55 }, { translate: '0 0' }], { duration: 240, easing: 'ease-out' });
        }
        this.hooks.stopped(slot);
      }, () => { /* cancelled by a newer roll */ }));
    });
    await Promise.all(done);
    if (gen === this.gen) this.running = [];
  }
}
