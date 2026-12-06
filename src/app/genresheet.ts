// The list behind a genre reel: pick the Vibe or the Mechanic by name, or leave it to the machine. It loads on demand (main.ts imports it
// when a genre key is tapped), so the first page does not pay for it. Each option carries the three meters of the pair it would make with
// the other half as it stands, so the choice is an informed one. Every word and figure comes from src/core/genremix.ts.

import type { Market } from '../core/types.ts';
import { ANY, MECHANICS, VIBES, mechanicOf, readPair, vibeOf } from '../core/genremix.ts';
import type { Mechanic, Reading, Step, Vibe } from '../core/genremix.ts';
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

/** One meter as a row shows it: the words always, because a gauge is never the only sign. */
export interface MeterLine { key: string; word: string; step: Step | null }

/** The three meters of a reading, in the order the ticket shows them. */
export function meterLines(r: Reading): MeterLine[] {
  return [
    { key: 'Viable', word: r.viable.label, step: r.viable.step },
    { key: 'Hard to build', word: r.build.label, step: r.build.step },
    { key: 'Sellable', word: r.sellable.label, step: r.sellable.step },
  ];
}

/** Every option of one list, each read as the pair it would make with the other half as it stands (or alone when that is "any"). */
export function rowsFor(kind: Kind, market: Market, other: string = ANY): Row[] {
  const read = (id: string): Reading => (kind === 'vibe' ? readPair(market, id, other) : readPair(market, other, id))!;
  if (kind === 'vibe') {
    return VIBES.map((v: Vibe) => ({ id: v.id, name: v.label, emoji: v.emoji, why: gist(v), reading: read(v.id) }));
  }
  return MECHANICS.map((m: Mechanic) => ({ id: m.id, name: m.label, emoji: m.emoji, why: `First build: ${m.slice}`, reading: read(m.id) }));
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

/** One meter: its key, its gauge when it has a step, and its word. */
const one = (m: MeterLine): HTMLElement =>
  el('span', { class: m.step === null ? 'opt__m opt__m--none' : 'opt__m' },
    el('span', { class: 'opt__mk' }, m.key),
    m.step === null ? null : meterEl(m.step),
    el('span', { class: 'opt__mv' }, m.word));

/** The three meters, one row under the choice. A half read on its own cannot say how hard the pair is to build or whether it is worth
    making, so those two share one short line saying what they wait for, and the meter that does hold still shows its teeth. */
function meters(r: Reading): HTMLElement {
  const lines = meterLines(r);
  const blank = lines.filter((m) => m.step === null);
  if (blank.length > 1) {
    return el('span', { class: 'opt__meters' },
      ...lines.filter((m) => m.step !== null).map(one),
      el('span', { class: 'opt__m opt__m--none' },
        el('span', { class: 'opt__mk' }, blank.map((m) => m.key).join(' and ')),
        el('span', { class: 'opt__mv' }, blank[0]!.word.toLowerCase())));
  }
  return el('span', { class: 'opt__meters' }, ...lines.map(one));
}

/** The tags say what the meters cannot: where a figure came from, that the room is full, that this half costs art work. The meters
    already carry the four-step words, so repeating "Hard to build" here would only make the row longer. */
function tags(kind: Kind, r: Reading): HTMLElement {
  const out: HTMLElement[] = [];
  if (r.figures.some((f) => f.who === 'Vibe') && r.figures.some((f) => f.who === 'Mechanic')) out.push(el('span', { class: 'opt__tag' }, 'Both halves have a figure'));
  if (kind === 'mechanic' && r.crowded) out.push(el('span', { class: 'opt__tag opt__tag--warn' }, 'Crowded'));
  if (kind === 'vibe' && r.vibe?.extra) out.push(el('span', { class: 'opt__tag' }, 'More art work'));
  return out.length ? el('span', { class: 'opt__tags' }, ...out) : el('span', { class: 'opt__tags' });
}

const helpFor = (kind: Kind, other: string): string => {
  const o = kind === 'vibe' ? mechanicOf(other) : vibeOf(other);
  return o ? `${HELP[kind]} The three meters read it with your current ${kind === 'vibe' ? 'mechanic' : 'vibe'}, ${o.label}.` : HELP[kind];
};

export function genreSheet(kind: Kind, market: Market, current: string, other: string, onPick: (id: string) => void): Sheet {
  return openSheet(TITLE[kind], (body, sheet) => {
    const rows = rowsFor(kind, market, other);
    let sort: Sort = 'name';
    const sorts: { v: Sort; label: string }[] = kind === 'mechanic'
      ? [{ v: 'name', label: 'A to Z' }, { v: 'easy', label: 'Easiest first' }, { v: 'steam', label: 'Best Steam odds' }]
      : [{ v: 'name', label: 'A to Z' }, { v: 'steam', label: 'Best Steam odds' }];

    const option = (id: string, emoji: string, name: string, why: string, extra: HTMLElement | null, reading: Reading | null): HTMLElement =>
      el('button', { class: 'opt', type: 'button', 'aria-pressed': String(id === current), onclick: () => { sheet.close(); onPick(id); } },
        el('span', { class: 'reel__tile', 'aria-hidden': 'true' }, emoji),
        el('span', { class: 'opt__main' }, el('span', { class: 'list__name' }, name), el('span', { class: 'list__why' }, why), extra),
        reading ? meters(reading) : null);

    const draw = (): void => {
      const list = el('div', { class: 'list opts' },
        option(ANY, '🔀', ANY_ROW[kind].name, ANY_ROW[kind].why, null, null),
        ...sortRows(rows, kind, sort).map((r) => option(r.id, r.emoji, r.name, r.why, tags(kind, r.reading), r.reading)));
      const head = el('div', { class: 'field' },
        el('span', { class: 'field__help' }, helpFor(kind, other)),
        el('div', { class: 'seg', role: 'group', 'aria-label': 'Sort' }, ...sorts.map((s) =>
          el('button', { type: 'button', 'data-sort': s.v, 'aria-pressed': String(s.v === sort), onclick: () => { sort = s.v; draw(); body.querySelector<HTMLElement>(`[data-sort="${s.v}"]`)?.focus({ preventScroll: true }); } }, s.label))));
      body.replaceChildren(head, list);
    };
    draw();
  }, { cls: 'sheet--genre' });
}