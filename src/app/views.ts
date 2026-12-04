// Drawing the pitch card and the notice. Every string goes in as text, never as markup.

import type { Idea, Settings, SlotName } from '../core/types.ts';
import { DEFAULT_SETTINGS, SLOTS } from '../core/types.ts';
import { shortName } from '../core/genre.ts';
import type { Link } from '../core/genre.ts';
import type { Meter, Reading } from '../core/genremix.ts';
import { artOf, viewOf } from '../core/art.ts';
import { STACKS } from '../core/stacks.ts';
import type { Pitch } from '../core/pitch.ts';
import type { Notice, Origin, Store } from '../core/state.ts';
import { pressureLine, who } from '../core/text.ts';
import { el } from './dom.ts';

/** The prompt in a text box to copy by hand, for a browser that refuses the clipboard: read only, and selected when it takes focus. */
export function promptBox(text: string): HTMLTextAreaElement {
  const box = el('textarea', { class: 'prompt-box', readonly: true, rows: 10, 'aria-label': 'The prompt for your AI' });
  box.value = text;
  box.addEventListener('focus', () => box.select());
  return box;
}

/** `STTI-FLSN-MO` as a stamp: each pair tinted by its slot, `DC-` and the dashes in muted ink. */
export function stampEl(code: string): HTMLElement {
  const pairs = [code.slice(0, 2), code.slice(2, 4), code.slice(5, 7), code.slice(7, 9), code.slice(10, 12)];
  const out = el('span', { class: 'stamp', 'aria-label': `Idea code DC-${code}`, role: 'text' }, el('span', { class: 'stamp__dc' }, 'DC-'));
  pairs.forEach((p, i) => {
    out.append(el('b', { 'data-slot': SLOTS[i], style: 'font-weight:500' }, p));
    if (i === 1 || i === 3) out.append(el('span', { class: 'stamp__sep' }, '-'));
  });
  return out;
}

export function metaLine(origin: Origin): string {
  switch (origin.kind) {
    case 'daily': return `Daily #${origin.n} · ${origin.date} · 1 hour`;
    case 'weekly': return `Weekly ${origin.week} · Weekend`;
    case 'shared': return 'Shared idea';
    case 'earlier': return 'An earlier idea';
    default: return 'A weekend build';
  }
}

/** What the visitor chose in Tune that is not the default, as "Unity · Pixel art · Top down". Empty when all three are default. */
export function lookLine(s: Settings): string {
  const parts: string[] = [];
  if (s.stack !== DEFAULT_SETTINGS.stack) parts.push(STACKS.find((x) => x.id === s.stack)?.label ?? s.stack);
  if (s.art !== DEFAULT_SETTINGS.art) parts.push(artOf(s.art).label);
  if (s.view !== DEFAULT_SETTINGS.view) parts.push(viewOf(s.view).label);
  return parts.join(' · ');
}

/** One word on the pitch for an idea that came from somewhere: today's Daily, the Weekly, or a link. A plain roll and an earlier roll have none. */
export const FROM_TAG: Partial<Record<Origin['kind'], string>> = { daily: 'Daily', weekly: 'Weekly', shared: 'Shared' };

function details(title: string, body: HTMLElement, open = false): HTMLElement {
  return el('details', { open }, el('summary', {}, title), body);
}

/** Four segments, `step` of them filled. Null is all empty. Printed, flat, and never the only sign: the words sit beside it. */
export function meterEl(step: number | null): HTMLElement {
  return el('span', { class: 'meter', 'aria-hidden': 'true' }, ...[1, 2, 3, 4].map((i) => el('i', { class: step !== null && i <= step ? 'on' : '' })));
}

/** The waiting ticket: what the page shows in place of the idea while the reels turn. */
export function renderWaiting(host: HTMLElement, text: string): void {
  host.dataset.state = 'waiting';
  host.setAttribute('aria-busy', 'true');
  host.classList.remove('is-printing');
  host.replaceChildren(el('p', { class: 'pitch__wait' }, text));
}

export function renderPitch(host: HTMLElement, store: Store, p: Pitch, opts: { print?: boolean } = {}): void {
  const idea = store.idea!;
  const s = store.settings;
  const t = p.theme;
  host.style.setProperty('--w-bg', t.bg);
  host.style.setProperty('--w-ink', t.ink);
  host.style.setProperty('--w-a', t.a);
  host.style.setProperty('--w-b', t.b);
  host.dataset.rarity = p.rarity;
  host.dataset.state = 'ready';
  host.setAttribute('aria-busy', 'false');

  const from = FROM_TAG[store.origin.kind];
  // Before the fold: the stamp, the rarity, the title, the hook and the genre readout. Everything else is behind one key.
  const wasOpen = host.querySelector<HTMLDetailsElement>('details.more')?.open ?? false;
  const fold = el('details', { class: 'more', open: wasOpen },
    el('summary', {}, 'More'),
    el('div', { class: 'more__body' },
      el('p', { class: 'pitch__meta' }, [metaLine(store.origin), lookLine(s)].filter(Boolean).join(' · ')),
      el('p', { class: 'pitch__who' }, `${who(idea)} ${pressureLine(idea)}`),
      el('div', { class: 'fact' }, el('span', { class: 'fact__k' }, 'The tension'), el('p', { class: 'fact__v' }, p.tension)),
      p.clicks ? el('div', { class: 'fact' }, el('span', { class: 'fact__k' }, 'Why this combo clicks'), el('p', { class: 'fact__v' }, p.clicks)) : null,
      details('How it plays', el('ul', {}, ...p.howItPlays.map((x) => el('li', {}, x)))),
      details('First playable in 4 steps', el('ol', {}, ...p.milestones.map((x) => el('li', {}, x)))),
      details('Juice list', el('ul', {}, ...p.juice.map((x) => el('li', {}, x)))),
      remixBlock(store),
    ),
  );
  host.replaceChildren(
    el('div', { class: 'ticket__band' },
      el('div', { class: 'pitch__head' }, stampEl(p.code),
        el('span', { class: 'pitch__tags' }, from ? el('span', { class: 'pitch__from' }, from) : null, el('span', { class: 'rarity-tag' }, p.rarity))),
      el('h2', { class: 'pitch__title', style: `--n:${Math.max(...p.title.split(/\s+/).map((w) => w.length))}` }, p.title)),
    el('div', { class: 'ticket__paper' },
      el('p', { class: 'pitch__lede' }, p.hook),
      p.pair ? readoutEl(p.pair) : null,
      fold),
  );
  host.classList.remove('is-printing');
  if (opts.print) { void host.offsetWidth; host.classList.add('is-printing'); }
}

const BASIS = { build: 'our rating', viable: 'our rule' };

function gauge(k: string, m: Meter, basis: string): HTMLElement {
  return el('div', { class: 'gauge' },
    el('span', { class: 'gauge__k' }, k),
    el('span', { class: 'gauge__v' }, m.label),
    meterEl(m.step),
    basis ? el('span', { class: 'gauge__b' }, basis) : null);
}

const link = (l: Link, text: string): HTMLElement => el('a', { href: l.url, rel: 'noopener', target: '_blank', 'aria-label': `${text}: ${l.name}. Opens in a new tab.` }, text);

/** The genre pair's readout: Viable as the headline, Hard to build and Sellable under it, and how each was worked out behind one key. Never part of the description. */
export function readoutEl(r: Reading): HTMLElement {
  const name = [r.vibe?.label, r.mechanic?.label].filter(Boolean).join(' + ');
  const sell = r.sellable.step === null ? '' : r.sellable.ours ? 'our estimate' : 'Steam figure';
  return el('section', { class: 'gx', 'aria-label': `Genre readout: ${name}` },
    el('div', { class: 'gx__head' },
      el('span', { class: 'gx__pair' }, name),
      el('span', { class: 'gx__note' }, 'Goes in the prompt')),
    el('div', { class: 'gx__main' },
      el('span', { class: 'gx__k' }, 'Viable'),
      el('span', { class: 'gx__big' }, r.viable.label),
      meterEl(r.viable.step),
      el('span', { class: 'gauge__b' }, BASIS.viable)),
    el('div', { class: 'gx__grid' }, gauge('Hard to build', r.build, BASIS.build), gauge('Sellable', r.sellable, sell)),
    el('p', { class: 'gx__line' }, r.viable.line),
    r.start ? el('p', { class: 'gx__line' }, el('b', {}, 'Start with: '), r.start) : null,
    details('How this was worked out', el('div', { class: 'gx__how' },
      el('ul', {},
        el('li', {}, r.build.line),
        el('li', {}, r.sellable.line),
        ...r.figures.flatMap((f) => f.parts.map((x) => el('li', {}, `${x.name}: ${x.times} the Steam rate. Source: `, link(x.source, shortName(x.source))))),
        r.crowded ? el('li', {}, `${r.crowded.text} Source: `, link(r.crowded.source, shortName(r.crowded.source))) : null),
      el('p', { class: 'pitch__note' }, r.how))));
}

function remixBlock(store: Store): HTMLElement | Node {
  const twists = store.remixes();
  if (!twists.length) return document.createComment('no remixes');
  return el('div', { class: 'remix' },
    el('span', { class: 'fact__k' }, 'Remix the twist'),
    el('div', { class: 'remix__row' }, ...twists.map((tw) =>
      el('button', { type: 'button', 'data-remix': tw.id, 'aria-label': `Swap the twist for ${tw.name}.` }, el('i', { class: 'pip', 'data-slot': 'twist' }), tw.name))),
  );
}

/** A conflict or a refused pick, in plain words, with one-tap fixes for held cards. */
export function renderNotice(host: HTMLElement, n: Notice | null, store: Store, onFix: (slot: SlotName) => void, onDismiss: () => void): void {
  if (!n) { host.hidden = true; host.replaceChildren(); return; }
  const idea = store.idea;
  const fixes = n.unlock
    .filter((slot) => store.held[slot] && idea?.[slot])
    .map((slot) => el('button', { class: 'key', type: 'button', onclick: () => onFix(slot) }, `Unlock ${(idea as Idea)[slot]!.name}`));
  host.hidden = false;
  host.replaceChildren(
    el('span', {}, n.message),
    el('div', { class: 'notice__fixes' }, ...fixes, el('button', { class: 'key', type: 'button', onclick: onDismiss }, 'Dismiss')),
  );
}
