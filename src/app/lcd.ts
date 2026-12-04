// The readout panel. It prints the five card names, one per slot, as each reel stops. The reels carry the symbols and
// this carries the words, in the slot's hue with the slot's pip shape beside it.

import { readout } from '../core/readout.ts';
import type { ReadoutEntry } from '../core/readout.ts';
import type { Idea, SlotName } from '../core/types.ts';
import { SLOTS } from '../core/types.ts';
import { el } from './dom.ts';

export class Lcd {
  private items = new Map<SlotName, HTMLElement>();
  private entries = new Map<SlotName, ReadoutEntry>();

  constructor(root: HTMLElement) {
    const list = el('ol', { class: 'lcd__list' });
    for (const slot of SLOTS) {
      const item = el('li', { class: 'lcd__item', 'data-slot': slot }, el('i', { class: 'pip' }), el('span', { class: 'lcd__name' }));
      this.items.set(slot, item);
      list.append(item);
    }
    root.replaceChildren(list);
  }

  /** Show an idea. Reels in `pending` are still turning, so their names wait as dots. */
  set(idea: Pick<Idea, SlotName> | null, pending: readonly SlotName[]): void {
    for (const entry of readout(idea)) {
      this.entries.set(entry.slot, entry);
      const item = this.items.get(entry.slot)!;
      const wait = pending.includes(entry.slot);
      item.classList.toggle('is-off', entry.off);
      item.classList.toggle('is-pending', wait);
      item.classList.remove('is-printed');
      item.lastElementChild!.textContent = entry.name; // a waiting name is hidden by CSS but still takes its room, so Roll does not move as the names print
    }
  }

  /** A reel has stopped: print its name. */
  reveal(slot: SlotName): void {
    const entry = this.entries.get(slot);
    const item = this.items.get(slot);
    if (!entry || !item) return;
    item.classList.remove('is-pending', 'is-printed');
    void item.offsetWidth; // let the print animation run again
    item.classList.add('is-printed');
    item.lastElementChild!.textContent = entry.name;
  }
}
