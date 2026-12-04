// Bottom sheets: Tune, a card's own sheet (ban), your picks, share, and the four first-run cards. They are native <dialog>s,
// so focus is trapped, Escape closes them and the page behind is inert without any script of ours.

import type { Engine } from '../core/engine.ts';
import type { Settings, SlotName } from '../core/types.ts';
import type { Store } from '../core/state.ts';
import { STORE_KEY } from '../core/state.ts';
import { titleFor } from '../core/text.ts';
import { ART_STYLES, VIEWS } from '../core/art.ts';
import { STACKS } from '../core/stacks.ts';
import { $, el, icon } from './dom.ts';
import { JAM_KEY } from './jam.ts';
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
    row.append(el('button', { type: 'button', 'data-focus': `${label}:${o.value}`, 'aria-pressed': String(o.value === current), onclick: () => { pick(o.value); } }, o.label));
  }
  return el('div', { class: 'field' }, el('span', { class: 'field__k' }, label), row, help ? el('span', { class: 'field__help' }, help) : null);
}

/** A long list as a native select, so it is one tap on a phone and a keyboard works. Items with a group go under its heading. */
function pick<T extends string>(label: string, items: readonly { id: T; label: string; group: string }[], current: T, choose: (v: T) => void, help?: string): HTMLElement {
  const id = `pick-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  const option = (it: { id: T; label: string }): HTMLOptionElement => {
    const o = el('option', { value: it.id }, it.label);
    o.selected = it.id === current;
    return o;
  };
  const select = el('select', { class: 'pick', id, 'data-focus': label, onchange: (e) => { choose((e.target as HTMLSelectElement).value as T); } });
  const groups: string[] = [];
  for (const it of items) if (it.group && !groups.includes(it.group)) groups.push(it.group);
  for (const it of items) if (!it.group) select.append(option(it));
  for (const g of groups) select.append(el('optgroup', { label: g }, ...items.filter((it) => it.group === g).map(option)));
  return el('div', { class: 'field' }, el('label', { class: 'field__k', for: id }, label), select, help ? el('span', { class: 'field__help' }, help) : null);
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
      const focused = (document.activeElement as HTMLElement | null)?.dataset?.focus;
      body.replaceChildren(
        seg('Scope', [{ value: 'hour', label: '1 hour' }, { value: 'weekend', label: 'Weekend' }, { value: 'week', label: 'Week' }], s.scope, set('scope'), 'How much work the idea may ask for.'),
        seg('Weirdness', [{ value: 'grounded', label: 'Grounded' }, { value: 'fresh', label: 'Fresh' }, { value: 'unhinged', label: 'Unhinged' }], s.weirdness, set('weirdness')),
        seg('Goal', [{ value: 'practice', label: 'Practice' }, { value: 'prototype', label: 'Prototype' }, { value: 'ship', label: 'Ship' }], s.goal, set('goal'), 'Practice ignores the market. Prototype adds a playtest step. Ship weighs Steam odds and adds a ship plan.'),
        seg('Input', [{ value: 'any', label: 'Any' }, { value: 'mouse', label: 'Mouse' }, { value: 'keys', label: 'Keyboard' }, { value: 'onebutton', label: 'One button' }, { value: 'touch', label: 'Touch' }], s.input, set('input'), 'The machine deals only verbs that can be played this way.'),
        pick('Build with', STACKS, s.stack, set('stack'), 'The prompt tells your AI how to make the game in this tool.'),
        pick('Art style', ART_STYLES, s.art, set('art'), 'Adds a line to the prompt that says how to get this look from code. Plain shapes adds nothing.'),
        pick('View', VIEWS.map((v) => ({ ...v, group: '' })), s.view, set('view'), 'Where the camera is. Any view lets your AI choose what fits the game.'),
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
          el('span', { class: 'field__help' }, 'Your latest rolls, picks, bans and settings live in this browser and nowhere else.'),
          el('div', { class: 'seg' }, el('button', { type: 'button', onclick: () => {
            if (!confirm('Forget your latest rolls, picks, bans and settings on this device?')) return;
            try { localStorage.removeItem(STORE_KEY); localStorage.removeItem(JAM_KEY); sessionStorage.clear(); } catch { /* ignore */ }
            location.href = '/';
          } }, 'Forget everything'))),
      );
      if (focused) body.querySelector<HTMLElement>(`[data-focus="${focused}"]`)?.focus({ preventScroll: true });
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
      el('div', { class: 'field' }, el('span', { class: 'field__k' }, 'Your latest rolls today'),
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
    { n: '1 of 4', h: 'Roll as much as you like', p: 'Rolling is free and never runs out. Lock the cards you like, roll the rest, then star the idea you want to build.' },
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
