// Drawing the pitch card and the notice. Every string goes in as text, never as markup.

import type { Idea, Settings, SlotName } from '../core/types.ts';
import { DEFAULT_SETTINGS, SLOTS } from '../core/types.ts';
import { artOf, viewOf } from '../core/art.ts';
import { STACKS } from '../core/stacks.ts';
import type { Pitch } from '../core/pitch.ts';
import type { Notice, Origin, Store } from '../core/state.ts';
import { pressureLine, who } from '../core/text.ts';
import { el } from './dom.ts';

export const SCOPE_LABEL: Record<Settings['scope'], string> = { hour: '1 hour', weekend: 'Weekend', week: 'Week' };
export const WEIRD_LABEL: Record<Settings['weirdness'], string> = { grounded: 'Grounded', fresh: 'Fresh', unhinged: 'Unhinged' };
export const GOAL_LABEL: Record<Settings['goal'], string> = { practice: 'Practice', prototype: 'Prototype', ship: 'Ship' };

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

export function metaLine(origin: Origin, s: Settings): string {
  const scope = SCOPE_LABEL[s.scope];
  switch (origin.kind) {
    case 'daily': return `Daily #${origin.n} · ${origin.date} · 1 hour`;
    case 'weekly': return `Weekly ${origin.week} · Weekend`;
    case 'shared': return `Shared idea · ${scope}`;
    case 'earlier': return 'An earlier idea';
    default: return `${scope} · ${GOAL_LABEL[s.goal]} roll`;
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

const METER: Record<string, number> = { Strong: 4, Fair: 3, Tough: 2, 'Very tough': 1 };

function details(title: string, body: HTMLElement, open = false): HTMLElement {
  return el('details', { open }, el('summary', {}, title), body);
}

export function renderPitch(host: HTMLElement, store: Store, p: Pitch): void {
  const idea = store.idea!;
  const s = store.settings;
  const t = p.theme;
  host.style.setProperty('--w-bg', t.bg);
  host.style.setProperty('--w-ink', t.ink);
  host.style.setProperty('--w-a', t.a);
  host.style.setProperty('--w-b', t.b);
  host.dataset.rarity = p.rarity;

  const from = FROM_TAG[store.origin.kind];
  // Before the fold: the stamp, the rarity, the title and the hook. Everything else is behind one key.
  const wasOpen = host.querySelector<HTMLDetailsElement>('details.more')?.open ?? false;
  const fold = el('details', { class: 'more', open: wasOpen },
    el('summary', {}, 'More'),
    el('div', { class: 'more__body' },
      el('p', { class: 'pitch__meta' }, [metaLine(store.origin, s), lookLine(s)].filter(Boolean).join(' · ')),
      el('p', { class: 'pitch__who' }, `${who(idea)} ${pressureLine(idea)}`),
      el('div', { class: 'fact' }, el('span', { class: 'fact__k' }, 'The tension'), el('p', { class: 'fact__v' }, p.tension)),
      p.clicks ? el('div', { class: 'fact' }, el('span', { class: 'fact__k' }, 'Why this combo clicks'), el('p', { class: 'fact__v' }, p.clicks)) : null,
      marketBlock(p),
      details('How it plays', el('ul', {}, ...p.howItPlays.map((x) => el('li', {}, x)))),
      details('First playable in 4 steps', el('ol', {}, ...p.milestones.map((x) => el('li', {}, x)))),
      details('Juice list', el('ul', {}, ...p.juice.map((x) => el('li', {}, x)))),
      remixBlock(store),
      el('p', { class: 'pitch__note' }, p.goalNote),
    ),
  );
  host.replaceChildren(
    el('div', { class: 'pitch__head' }, stampEl(p.code),
      el('span', { class: 'pitch__tags' }, from ? el('span', { class: 'pitch__from' }, from) : null, el('span', { class: 'rarity-tag' }, p.rarity))),
    el('h2', { class: 'pitch__title', style: `--n:${Math.max(...p.title.split(/\s+/).map((w) => w.length))}` }, p.title),
    el('p', { class: 'pitch__lede' }, p.hook),
    fold,
  );
}

function marketBlock(p: Pitch): HTMLElement {
  const m = p.market;
  const band = m.band ?? 'Practice';
  const filled = m.band ? METER[m.band] : 0;
  const meter = el('span', { class: 'meter', 'aria-hidden': 'true' }, ...[1, 2, 3, 4].map((i) => el('i', { class: i <= filled ? 'on' : '' })));
  return el('div', { class: 'market' },
    el('span', { class: 'fact__k' }, 'Market signal'),
    el('div', { class: 'market__row' }, meter, el('span', { class: 'market__band' }, band), el('span', { class: 'market__text' }, m.text)),
    el('div', { class: 'market__row' },
      m.sourceUrl ? el('a', { href: m.sourceUrl, rel: 'noopener', target: '_blank' }, 'Source') : null,
      el('button', { type: 'button', 'data-genre': '' }, 'Compare genres'),
      el('a', { href: '/reality/' }, 'The Reality page'),
    ),
  );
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
