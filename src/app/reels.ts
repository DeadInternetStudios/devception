// The five reels. Each reel is a row: a card tile, the slot's label, the card's name, and a hold key.
// A roll spins only the slots that changed, stops them 120 ms apart with the Twist last, and finishes inside 900 ms.

import type { Engine } from '../core/engine.ts';
import type { AnyCard, Idea, Settings, SlotName } from '../core/types.ts';
import { SLOTS } from '../core/types.ts';
import { $, el, icon, reducedMotion, setIcon, sleep } from './dom.ts';
import { clunk, haptic, tick } from './audio.ts';
import type { Held } from '../core/state.ts';

export const SLOT_LABEL: Record<SlotName, string> = { verb: 'Verb', twist: 'Twist', pressure: 'Pressure', world: 'World', spice: 'Spice' };

/** Stop order: the Twist is last, it is the reveal. */
const STOP_ORDER: SlotName[] = ['verb', 'pressure', 'world', 'spice', 'twist'];
const BEZIER: [number, number, number, number] = [0.12, 0.7, 0.18, 1];

export interface ReelHooks {
  /** Tap a card or its lock key: keep it, or let it go. Never spends a roll. */
  hold(slot: SlotName): void;
  /** Long press or right click: the card's own sheet, where it can be banned. */
  more(slot: SlotName): void;
  focus(slot: SlotName): void;
}

export const STOP_BASE_MS = 400;
export const STOP_GAP_MS = 120;
export const SOLO_STOP_MS = 520;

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

export function itemEl(slot: SlotName, card: AnyCard | null): HTMLElement {
  const off = slot === 'spice' && !card;
  return el('div', { class: `reel__item${off ? ' reel--off' : ''}` },
    el('span', { class: 'reel__tile', 'aria-hidden': 'true' }, card ? card.emoji : off ? '–' : ''),
    el('span', { class: 'reel__text' },
      el('span', { class: 'reel__tag' }, el('i', { class: 'pip', 'data-slot': slot }), SLOT_LABEL[slot]),
      el('span', { class: 'reel__name' }, card ? card.name : 'No spice'),
    ),
  );
}

export class Reels {
  private root: HTMLElement;
  private engine: Engine;
  private hooks: ReelHooks;
  private running: Animation[] = [];
  private pressTimer = 0;
  private longFired = false;
  private gen = 0;

  constructor(root: HTMLElement, engine: Engine, hooks: ReelHooks) {
    this.root = root;
    this.engine = engine;
    this.hooks = hooks;
    for (const slot of SLOTS) {
      const li = this.reel(slot);
      li.replaceChildren(
        el('button', { class: 'reel__body', type: 'button', 'data-act': 'tap', 'aria-label': SLOT_LABEL[slot] }, el('div', { class: 'reel__strip' })),
        el('button', { class: 'key hold', type: 'button', 'data-act': 'hold', 'aria-pressed': 'false', 'aria-label': `Hold ${SLOT_LABEL[slot]}` }, icon('unlock')),
      );
    }
    this.wire();
  }

  private reel(slot: SlotName): HTMLElement { return $(`.reel[data-slot="${slot}"]`, this.root); }
  private strip(slot: SlotName): HTMLElement { return $('.reel__strip', this.reel(slot)); }

  private wire(): void {
    this.root.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      const li = t.closest<HTMLElement>('.reel');
      const act = t.closest<HTMLElement>('[data-act]')?.dataset.act;
      if (!li || !act) return;
      const slot = li.dataset.slot as SlotName;
      if (this.longFired) { this.longFired = false; return; }
      this.hooks.hold(slot);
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
    this.root.addEventListener('focusin', (e) => {
      const li = (e.target as HTMLElement).closest<HTMLElement>('.reel');
      if (li) this.hooks.focus(li.dataset.slot as SlotName);
    });
    this.root.addEventListener('pointerover', (e) => {
      const li = (e.target as HTMLElement).closest<HTMLElement>('.reel');
      if (li) this.hooks.focus(li.dataset.slot as SlotName);
    });
  }

  /** Light up the hold keys and dim Spice when it is off. */
  syncHeld(held: Held, settings: Settings, idea: Idea | null): void {
    for (const slot of SLOTS) {
      const li = this.reel(slot);
      const key = $('.hold', li);
      const on = !!held[slot];
      const disabled = slot === 'spice' && !settings.spice;
      key.setAttribute('aria-pressed', String(on));
      key.setAttribute('aria-label', `${on ? 'Unlock' : 'Lock'} ${SLOT_LABEL[slot]}${idea?.[slot] ? `: ${idea[slot]!.name}` : ''}`);
      (key as HTMLButtonElement).disabled = disabled;
      setIcon(key, on ? 'lock' : 'unlock');
      const body = $('.reel__body', li);
      body.setAttribute('aria-label', `${SLOT_LABEL[slot]}${idea?.[slot] ? `: ${idea[slot]!.name}` : ''}. ${on ? 'Locked, tap to unlock.' : 'Tap to lock.'}`);
      (body as HTMLButtonElement).disabled = disabled;
    }
  }

  /** Stop whatever is spinning and show the final cards at once. */
  settle(): void {
    for (const a of this.running) { try { a.finish(); } catch { /* already done */ } }
    this.running = [];
  }

  /**
   * Show an idea. Slots in `changed` spin (or crossfade under reduced motion), the rest are set at once.
   * Resolves when the last reel has stopped.
   */
  async show(idea: Idea, settings: Settings, changed: SlotName[], animate: boolean): Promise<void> {
    this.settle();
    const gen = ++this.gen; // a handler from an older roll must never touch the cards of this one
    const finals = new Map<SlotName, HTMLElement>();
    for (const slot of SLOTS) finals.set(slot, itemEl(slot, idea[slot]));
    const spinning = animate ? STOP_ORDER.filter((s) => changed.includes(s) && !(s === 'spice' && !settings.spice)) : [];

    for (const slot of SLOTS) {
      if (!spinning.includes(slot)) this.strip(slot).replaceChildren(finals.get(slot)!);
    }
    if (!spinning.length) return;

    if (reducedMotion()) {
      for (const slot of spinning) {
        const strip = this.strip(slot);
        strip.replaceChildren(finals.get(slot)!);
        strip.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: 'ease-out' });
      }
      clunk();
      await sleep(150);
      return;
    }

    const base = spinning.length === 1 ? SOLO_STOP_MS : STOP_BASE_MS;
    const done: Promise<void>[] = [];
    spinning.forEach((slot, k) => {
      const strip = this.strip(slot);
      const h = $('.reel__body', this.reel(slot)).offsetHeight;
      const stopAt = base + k * STOP_GAP_MS;
      const count = 8 + Math.floor(Math.random() * 5); // 8 to 12 names pass by
      const pool = this.engine.active[slot];
      const current = strip.firstElementChild as HTMLElement | null;
      const items: HTMLElement[] = current ? [current] : [];
      for (let i = 0; i < count - 1; i++) {
        const card = pool[Math.floor(Math.random() * pool.length)] ?? null;
        items.push(itemEl(slot, card));
      }
      items.push(finals.get(slot)!);
      strip.replaceChildren(...items);
      strip.classList.add('reel--blur');
      const anim = strip.animate(
        [{ transform: 'translateY(0)' }, { transform: `translateY(${-(items.length - 1) * h}px)` }],
        { duration: stopAt, easing: `cubic-bezier(${BEZIER.join(',')})`, fill: 'forwards' },
      );
      this.running.push(anim);
      // The ticks of the last reel to stop, rising in pitch, each when a name crosses the payline.
      if (k === spinning.length - 1) {
        const n = Math.min(items.length - 1, 10);
        for (let i = 1; i <= n; i++) tick((stopAt * timeAtProgress(i / n)) / 1000, i / n);
      }
      done.push(anim.finished.then(() => {
        if (gen !== this.gen) return;
        strip.classList.remove('reel--blur');
        strip.replaceChildren(finals.get(slot)!);
        anim.cancel();
        clunk();
        haptic(10);
      }, () => { /* cancelled by a newer roll */ }));
    });
    await Promise.all(done);
    if (gen === this.gen) this.running = [];
  }
}
