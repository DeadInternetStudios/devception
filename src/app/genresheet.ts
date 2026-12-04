// The Genre check sheet: pick a genre, or two, and read what the sources say about it. It loads on demand (main.ts imports it
// when the sheet is opened), so the first page does not pay for it. Every word and figure comes from src/core/genre.ts.

import type { Market } from '../core/types.ts';
import { BLEND_KEYS, CAVEAT, NO_SALES, shortName, blendChoices, blendOf, genreChoices, normalize, pickFirst, pickSecond, randomPair, read, steamLines } from '../core/genre.ts';
import type { Detail, Link, Note, Reading } from '../core/genre.ts';
import { el } from './dom.ts';
import { openSheet } from './sheets.ts';
import type { Sheet } from './sheets.ts';

const BAR_SCALE = 7; // the longest bar on the Reality page is 6.74x, so a bar's width is the ratio over 7

const anchor = (l: Link, text: string): HTMLElement =>
  el('a', { href: l.url, rel: 'noopener', target: '_blank', 'aria-label': `${text}: ${l.name}. Opens in a new tab.` }, text);

/** A note names its source when it is not the one the card already names. */
const noteEl = (n: Note, card: Link | null): HTMLElement =>
  el('li', {}, n.text, n.source && n.source.url !== card?.url ? ' ' : null, n.source && n.source.url !== card?.url ? anchor(n.source, shortName(n.source)) : null);

/** One genre's card. A card on its own sits under a title that already names it; a half of a blend names itself. */
function detailEl(d: Detail, named: boolean): HTMLElement {
  return el('section', { class: 'gd', 'aria-label': d.name },
    named ? el('h3', { class: 'gd__name' }, d.name) : null,
    el('p', { class: 'gd__rate' }, el('b', {}, d.band), ` ${d.times} the Steam rate`),
    el('span', { class: 'gd__bar', 'aria-hidden': 'true', style: `--w:${Math.min(100, (d.ratio / BAR_SCALE) * 100)}%` }, el('i')),
    el('dl', { class: 'gd__facts' }, ...d.facts.flatMap((f) => [el('dt', {}, f.k), el('dd', {}, f.v)])),
    d.notes.length ? el('ul', { class: 'gd__notes' }, ...d.notes.map((n) => noteEl(n, d.source))) : null,
    el('p', { class: 'gd__src' }, 'Source: ', anchor(d.source, shortName(d.source))),
  );
}

/** What the sheet shows for one reading. Exported so a test can walk it. */
export function readingNodes(r: Reading, market: Market): HTMLElement[] {
  if (r.kind === 'none') return [el('p', { class: 'empty' }, 'Pick a genre above, or tap Surprise me.')];
  const steam = steamLines(market);
  const tail = [
    el('section', { class: 'gs', 'aria-label': steam.head },
      el('h3', { class: 'gs__head' }, steam.head),
      el('ul', { class: 'gs__lines' }, ...steam.lines.map((l) => el('li', {}, l))),
      el('p', { class: 'gd__src' }, 'Source: ', anchor(steam.source, shortName(steam.source)))),
    el('p', { class: 'field__help' }, `${NO_SALES} ${CAVEAT}`),
  ];
  if (r.kind === 'one') return [el('h3', { class: 'genre__title' }, r.title), detailEl(r.genre, false), ...tail];
  return [
    el('h3', { class: 'genre__title' }, r.title),
    ...r.lines.map((l) => el('p', { class: 'genre__lead' }, l)),
    el('div', { class: 'genre__halves' }, detailEl(r.halves[0], true), detailEl(r.halves[1], true)),
    el('ul', { class: 'gd__notes genre__fact' }, ...r.notes.map((n) => noteEl(n, null))),
    ...tail,
  ];
}

export function genreSheet(market: Market, start: readonly string[], rng: () => number = Math.random): Sheet {
  return openSheet('Genre check', (body) => {
    let keys = normalize(market, start);
    if (!keys.length) keys = normalize(market, BLEND_KEYS[0] ?? []);
    const genres = genreChoices(market);
    const blends = blendChoices(market);
    const out = el('div', { class: 'genre__out', 'aria-live': 'polite' });

    const option = (value: string, label: string): HTMLOptionElement => el('option', { value }, label);
    const first = el('select', { class: 'pick', id: 'genre-first' },
      option('', 'Choose a genre'),
      el('optgroup', { label: 'Blends' }, ...blends.map((b) => option(b.value, b.name))),
      el('optgroup', { label: 'Genres' }, ...genres.map((g) => option(g.value, g.name))));
    const second = el('select', { class: 'pick', id: 'genre-second' },
      option('', 'Nothing, just the one'),
      ...genres.map((g) => option(g.value, g.name)));

    const draw = (): void => {
      const blend = blendOf(market, keys);
      first.value = blend ? blend.value : (keys[0] ?? '');
      second.value = keys[1] ?? '';
      second.disabled = keys.length === 0;
      out.replaceChildren(...readingNodes(read(market, keys), market));
    };

    first.addEventListener('change', () => { keys = pickFirst(market, keys, first.value); draw(); });
    second.addEventListener('change', () => { keys = pickSecond(market, keys, second.value); draw(); });

    body.append(
      el('div', { class: 'genre' },
        el('div', { class: 'genre__pickers' },
          el('div', { class: 'field' }, el('label', { class: 'field__k', for: 'genre-first' }, 'Genre'), first),
          el('div', { class: 'field' }, el('label', { class: 'field__k', for: 'genre-second' }, 'Mix with'), second),
          el('button', { class: 'key', type: 'button', onclick: () => { keys = randomPair(market, rng); draw(); } }, 'Surprise me')),
        out),
    );
    draw();
  }, { cls: 'sheet--genre' });
}
