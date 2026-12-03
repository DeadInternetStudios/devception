// Bottom sheets: Tune, a card's own sheet (ban), your picks, share, and the four first-run cards. They are native <dialog>s,
// so focus is trapped, Escape closes them and the page behind is inert without any script of ours.

import type { Engine } from '../core/engine.ts';
import type { Settings, SlotName } from '../core/types.ts';
import type { Store } from '../core/state.ts';
import { titleFor } from '../core/text.ts';
import { ROLLS_PER_DAY } from '../core/rolls.ts';
import { $, el, icon } from './dom.ts';
import { SLOT_LABEL } from './reels.ts';
import { stampEl } from './views.ts';

export interface Sheet { dialog: HTMLDialogElement; close(): void; body: HTMLElement }

export function openSheet(title: string, build: (body: HTMLElement, sheet: Sheet) => void, opts: { cls?: string; noPad?: boolean } = {}): Sheet {
  const root = $('#sheet-root');
  const dialog = el('dialog', { class: `sheet ${opts.cls ?? ''}`.trim(), 'aria-label': title });
  const body = el('div', { class: 'sheet__body' });
  if (opts.noPad) body.style.padding = '0';
  const sheet: Sheet = { dialog, body, close: () => dialog.close() };
  dialog.append(
    el('div', { class: 'sheet__head' },
      el('h2', { class: 'sheet__title' }, title),
      el('button', { class: 'icon', type: 'button', 'aria-label': 'Close', onclick: () => dialog.close() }, icon('close'))),
    body,
  );
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => dialog.remove());
  build(body, sheet);
  root.append(dialog);
  dialog.showModal();
  return sheet;
}

function seg<T extends string>(label: string, options: { value: T; label: string }[], current: T, pick: (v: T) => void, help?: string): HTMLElement {
  const row = el('div', { class: 'seg', role: 'group', 'aria-label': label });
  for (const o of options) {
    row.append(el('button', { type: 'button', 'aria-pressed': String(o.value === current), onclick: () => { pick(o.value); } }, o.label));
  }
  return el('div', { class: 'field' }, el('span', { class: 'field__k' }, label), row, help ? el('span', { class: 'field__help' }, help) : null);
}

// ---- Tune ------------------------------------------------------------------------------------------

export function tuneSheet(store: Store, engine: Engine, changed: () => void): Sheet {
  return openSheet('Tune', (body) => {
    const draw = (): void => {
      const s = store.settings;
      const set = <K extends keyof Settings>(k: K) => (v: Settings[K]): void => { store.set(k, v); changed(); draw(); };
      const banned = [...store.banned].map((key) => {
        const [slot, id] = key.split(':') as [SlotName, string];
        const c = engine.get(slot, id);
        return { key, slot, name: c?.name ?? id };
      });
      body.replaceChildren(
        seg('Scope', [{ value: 'hour', label: '1 hour' }, { value: 'weekend', label: 'Weekend' }, { value: 'week', label: 'Week' }], s.scope, set('scope'), 'How much work the idea may ask for.'),
        seg('Weirdness', [{ value: 'grounded', label: 'Grounded' }, { value: 'fresh', label: 'Fresh' }, { value: 'unhinged', label: 'Unhinged' }], s.weirdness, set('weirdness')),
        seg('Goal', [{ value: 'practice', label: 'Practice' }, { value: 'prototype', label: 'Prototype' }, { value: 'ship', label: 'Ship' }], s.goal, set('goal'), 'Practice ignores the market. Prototype adds a playtest step. Ship weighs Steam odds and adds a ship plan.'),
        seg('Input', [{ value: 'any', label: 'Any' }, { value: 'mouse', label: 'Mouse' }, { value: 'keys', label: 'Keyboard' }, { value: 'onebutton', label: 'One button' }, { value: 'touch', label: 'Touch' }], s.input, set('input'), 'The machine deals only verbs that can be played this way.'),
        seg('Build with', [{ value: 'html', label: 'HTML canvas' }, { value: 'phaser', label: 'Phaser' }, { value: 'three', label: 'Three.js' }, { value: 'godot', label: 'Godot' }, { value: 'pygame', label: 'Pygame' }], s.stack, set('stack')),
        seg('Prompt for', [{ value: 'agent', label: 'An agent' }, { value: 'chat', label: 'A chat AI' }], s.promptType, set('promptType'), 'An agent (Claude Code, Cursor, Codex) works in a folder. A chat AI replies with the code.'),
        seg('Spice', [{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }], s.spice ? 'on' : 'off', (v) => { store.set('spice', v === 'on'); changed(); draw(); }, 'A jam constraint on top of the four main cards. Applies to the next roll.'),
        el('div', { class: 'field' },
          el('span', { class: 'field__k' }, 'Cards you banned'),
          banned.length
            ? el('div', { class: 'list' }, ...banned.map((b) => el('div', { class: 'list__item' },
              el('span', { class: 'pip', 'data-slot': b.slot }),
              el('span', {}, el('span', { class: 'list__name' }, b.name), el('br'), el('span', { class: 'list__why' }, SLOT_LABEL[b.slot])),
              el('button', { class: 'key', type: 'button', onclick: () => { store.unban(b.key); draw(); } }, 'Allow'))))
            : el('span', { class: 'empty' }, 'None. Long-press a card to ban it.')),
        el('div', { class: 'field' },
          el('span', { class: 'field__k' }, 'On this device'),
          el('span', { class: 'field__help' }, `Today's rolls, your picks, bans and settings live in this browser. Our server keeps only the count of today's ${ROLLS_PER_DAY} rolls for your network. That is why forgetting everything here does not give you more.`),
          el('div', { class: 'seg' }, el('button', { type: 'button', onclick: () => {
            if (!confirm('Forget today\'s rolls, your picks, bans and settings on this device? Your roll count stays.')) return;
            try { localStorage.removeItem('dc:v2'); sessionStorage.clear(); } catch { /* ignore */ }
            location.href = '/';
          } }, 'Forget everything'))),
      );
    };
    draw();
  });
}

// ---- A card's own sheet --------------------------------------------------------------------------

export function cardSheet(store: Store, slot: SlotName, onBanned: () => void): Sheet | null {
  const card = store.idea?.[slot];
  if (!card) return null;
  return openSheet(card.name, (body, sheet) => {
    body.append(
      el('div', { class: 'list', 'data-slot': slot },
        el('div', { class: 'list__item', style: 'grid-template-columns:auto 1fr' },
          el('span', { class: 'reel__tile', 'aria-hidden': 'true' }, card.emoji),
          el('span', {}, el('span', { class: 'list__name' }, card.name), el('br'), el('span', { class: 'list__why' }, SLOT_LABEL[slot])))),
      el('span', { class: 'field__help' }, 'Banning keeps this card out of every roll you make from now on. The idea on screen stays as it is. You can allow it again in Tune.'),
      el('button', { class: 'key', type: 'button', style: 'justify-content:flex-start;min-height:52px', onclick: () => { store.ban(slot); sheet.close(); onBanned(); } },
        icon('ban'), `Never deal ${card.name} again`),
    );
  });
}

// ---- Picks --------------------------------------------------------------------------------------

export function savedSheet(store: Store, engine: Engine, open: { roll: (i: number) => void; pick: (code: string) => void }): Sheet {
  return openSheet('Your picks', (body, sheet) => {
    const row = (code: string, right: string, go: () => void): HTMLElement => {
      const d = engine.decode(code);
      if (!d.ok) return el('span');
      return el('button', { class: 'list__item', type: 'button', style: 'grid-template-columns:1fr auto', onclick: () => { sheet.close(); go(); } },
        el('span', {}, el('span', { class: 'list__name' }, titleFor(d.idea, code)), el('br'), stampEl(code)),
        el('span', { class: 'list__go' }, right));
    };
    const past = store.picks.filter((p) => p.day !== store.day);
    body.append(
      el('div', { class: 'field' }, el('span', { class: 'field__k' }, `Today, ${store.rolls.length} of ${ROLLS_PER_DAY} rolls`),
        store.rolls.length
          ? el('div', { class: 'list' }, ...store.rolls.map((c, i) => row(c, i === store.pick ? 'Picked' : `Roll ${i + 1}`, () => open.roll(i))))
          : el('span', { class: 'empty' }, 'Nothing rolled yet today.')),
      el('div', { class: 'field' }, el('span', { class: 'field__k' }, 'Past picks'),
        past.length
          ? el('div', { class: 'list' }, ...past.map((p) => row(p.code, p.day, () => open.pick(p.code))))
          : el('span', { class: 'empty' }, "Each day's pick moves here when the day ends.")),
    );
  });
}

// ---- Share ------------------------------------------------------------------------------------------

export interface ShareItem { icon: string; label: string; hint?: string; run: () => void | Promise<void> }

export function shareSheet(items: ShareItem[], code: string): Sheet {
  return openSheet('Share', (body, sheet) => {
    body.append(
      el('div', {}, stampEl(code)),
      el('div', { class: 'menu' }, ...items.map((it) => el('button', { class: 'key', type: 'button', onclick: async () => { sheet.close(); await it.run(); } },
        icon(it.icon), it.label, it.hint ? el('small', {}, it.hint) : null))),
    );
  });
}

// ---- First run --------------------------------------------------------------------------------------

export interface FirstRunFacts { median: string; top1: string; shop: string; puzzle: string }

export function firstRunSheet(facts: FirstRunFacts, done: () => void): Sheet {
  const cards = [
    { n: '1 of 4', h: `${ROLLS_PER_DAY} rolls a day`, p: `You get ${ROLLS_PER_DAY} rolls a day. Lock the cards you like, roll the rest, then pick the one you will build. The server counts rolls for your network, and ${ROLLS_PER_DAY} new rolls arrive at midnight UTC. Nothing buys more, so choose well.` },
    { n: '2 of 4', h: 'Most games earn little', p: `On Steam, the median paid game has earned about ${facts.median} in its lifetime. The top 1% take ${facts.top1} of all revenue. Making games is worth it. Expecting a hit is the risk.` },
    { n: '3 of 4', h: 'Genre choice matters most', p: `${facts.shop} of Shop Keeper games reach 1,000 reviews. For Puzzle it is ${facts.puzzle}. Every pitch shows its niche's odds. You can ignore them while you practice.` },
    { n: '4 of 4', h: 'Finish small games', p: 'Ten finished small games teach more than one unfinished big one. A one-hour roll is practice, and that is valuable. When an idea survives a playtest, check the odds and plan a launch.' },
  ];
  const sheet = openSheet('Before you roll', (body, s) => {
    body.style.padding = '0';
    body.style.gap = '0';
    const track = el('div', { class: 'cards', tabindex: '0', 'aria-label': 'Four short cards' },
      ...cards.map((c) => el('div', { class: 'card' }, el('span', { class: 'card__n' }, c.n), el('h3', { class: 'card__h' }, c.h), el('p', { class: 'card__p' }, c.p))));
    const dots = el('div', { class: 'dots', 'aria-hidden': 'true' }, ...cards.map((_, i) => el('i', { class: i === 0 ? 'on' : '' })));
    const next = el('button', { class: 'key key--primary', type: 'button' }, 'Next');
    const skip = el('button', { class: 'key', type: 'button', onclick: () => s.close() }, 'Skip');
    const index = (): number => Math.round(track.scrollLeft / Math.max(1, (track.firstElementChild as HTMLElement).offsetWidth + 12));
    const sync = (): void => {
      const i = Math.min(cards.length - 1, index());
      dots.querySelectorAll('i').forEach((d, k) => d.classList.toggle('on', k === i));
      next.textContent = i === cards.length - 1 ? 'Start rolling' : 'Next';
    };
    track.addEventListener('scroll', sync, { passive: true });
    next.addEventListener('click', () => {
      const i = index();
      if (i >= cards.length - 1) { s.close(); return; }
      (track.children[i + 1] as HTMLElement).scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    });
    body.append(el('div', { style: 'padding-top:var(--s5)' }, track), dots, el('div', { class: 'sheet__foot' }, skip, next));
  });
  sheet.dialog.addEventListener('close', done);
  return sheet;
}
