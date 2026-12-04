// The list behind a genre reel: pick the Vibe or the Mechanic by name, or leave it to the machine. It loads on demand (main.ts imports it
// when a genre key is tapped), so the first page does not pay for it. Each option carries what the sources and our ratings say about it,
// so the choice is an informed one. Every word and figure comes from src/core/genremix.ts.

import type { Market } from '../core/types.ts';
import { ANY, MECHANICS, VIBES, readPair } from '../core/genremix.ts';
import type { Mechanic, Reading, Vibe } from '../core/genremix.ts';
import { el } from './dom.ts';
import { openSheet } from './sheets.ts';
import type { Sheet } from './sheets.ts';
import { meterEl } from './views.ts';

type Kind = 'vibe' | 'mechanic';
type Sort = 'name' | 'easy' | 'steam';

interface Row {
  id: string;
  name: string;
  emoji: string;
  why: string;
  reading: Reading;
}

const TITLE: Record<Kind, string> = { vibe: 'Choose a vibe', mechanic: 'Choose a mechanic' };
const HELP: Record<Kind, string> = {
  vibe: 'The mood and the setting. It goes into the prompt, and never changes the idea itself.',
  mechanic: 'How it plays. It goes into the prompt, and never changes the idea itself.',
};
const ANY_ROW: Record<Kind, { name: string; why: string }> = {
  vibe: { name: 'Any vibe', why: 'Roll picks a new one every time.' },
  mechanic: { name: 'Any mechanic', why: 'Roll picks a new one every time.' },
};

const gist = (v: Vibe): string => v.line.split(':')[0]!;

export function rowsFor(kind: Kind, market: Market): Row[] {
  if (kind === 'vibe') {
    return VIBES.map((v: Vibe) => ({ id: v.id, name: v.label, emoji: v.emoji, why: gist(v), reading: readPair(market, v.id, ANY)! }));
  }
  return MECHANICS.map((m: Mechanic) => ({ id: m.id, name: m.label, emoji: m.emoji, why: `First build: ${m.slice}`, reading: readPair(market, ANY, m.id)! }));
}

/** The order of a list. Steam odds put the options with no figure last, and the sources' own figure is the tiebreak. */
export function sortRows(rows: readonly Row[], kind: Kind, sort: Sort): Row[] {
  const byName = (a: Row, b: Row): number => a.name.localeCompare(b.name);
  const out = [...rows];
  if (sort === 'easy' && kind === 'mechanic') {
    out.sort((a, b) => (a.reading.build.step ?? 9) - (b.reading.build.step ?? 9) || byName(a, b));
  } else if (sort === 'steam') {
    out.sort((a, b) => (b.reading.sellable.step ?? 0) - (a.reading.sellable.step ?? 0) || (b.reading.estimate ?? 0) - (a.reading.estimate ?? 0) || byName(a, b));
  } else out.sort(byName);
  return out;
}

function tags(kind: Kind, r: Reading): HTMLElement {
  const out: HTMLElement[] = [];
  if (kind === 'mechanic') out.push(el('span', { class: 'opt__tag' }, `${r.build.label} to build`));
  out.push(el('span', { class: 'opt__tag' }, r.sellable.step === null ? 'No Steam figure' : `Steam: ${r.sellable.label}`));
  if (kind === 'mechanic' && r.crowded) out.push(el('span', { class: 'opt__tag opt__tag--warn' }, 'Crowded'));
  if (kind === 'vibe' && r.vibe?.extra) out.push(el('span', { class: 'opt__tag' }, 'More art work'));
  return el('span', { class: 'opt__tags' }, ...out);
}

export function genreSheet(kind: Kind, market: Market, current: string, onPick: (id: string) => void): Sheet {
  return openSheet(TITLE[kind], (body, sheet) => {
    const rows = rowsFor(kind, market);
    let sort: Sort = 'name';
    const sorts: { v: Sort; label: string }[] = kind === 'mechanic'
      ? [{ v: 'name', label: 'A to Z' }, { v: 'easy', label: 'Easiest first' }, { v: 'steam', label: 'Best Steam odds' }]
      : [{ v: 'name', label: 'A to Z' }, { v: 'steam', label: 'Best Steam odds' }];

    const option = (id: string, emoji: string, name: string, why: string, extra: HTMLElement | null): HTMLElement =>
      el('button', { class: 'opt', type: 'button', 'aria-pressed': String(id === current), onclick: () => { sheet.close(); onPick(id); } },
        el('span', { class: 'reel__tile', 'aria-hidden': 'true' }, emoji),
        el('span', { class: 'opt__main' }, el('span', { class: 'list__name' }, name), el('span', { class: 'list__why' }, why), extra),
        kind === 'mechanic' && id !== ANY ? el('span', { class: 'opt__meter' }, meterEl(rows.find((r) => r.id === id)?.reading.build.step ?? null)) : null);

    const draw = (): void => {
      const list = el('div', { class: 'list opts' },
        option(ANY, '🔀', ANY_ROW[kind].name, ANY_ROW[kind].why, null),
        ...sortRows(rows, kind, sort).map((r) => option(r.id, r.emoji, r.name, r.why, tags(kind, r.reading))));
      const head = el('div', { class: 'field' },
        el('span', { class: 'field__help' }, HELP[kind]),
        el('div', { class: 'seg', role: 'group', 'aria-label': 'Sort' }, ...sorts.map((s) =>
          el('button', { type: 'button', 'data-sort': s.v, 'aria-pressed': String(s.v === sort), onclick: () => { sort = s.v; draw(); body.querySelector<HTMLElement>(`[data-sort="${s.v}"]`)?.focus({ preventScroll: true }); } }, s.label))));
      body.replaceChildren(head, list);
    };
    draw();
  }, { cls: 'sheet--genre' });
}
