// Drawing the pitch card and the notice. Every string goes in as text, never as markup.

import type { Idea, Settings, SlotName } from '../core/types.ts';
import { DEFAULT_SETTINGS, SLOTS } from '../core/types.ts';
import { shortName } from '../core/genre.ts';
import type { Link } from '../core/genre.ts';
import type { Meter, Reading } from '../core/genremix.ts';
import { artOf, viewOf } from '../core/art.ts';
import { ANY } from '../core/genremix.ts';
import { looksOf } from '../core/looks.ts';
import { STACKS } from '../core/stacks.ts';
import type { Pitch } from '../core/pitch.ts';
import type { Notice, Origin, Store } from '../core/state.ts';
import { pressureLine } from '../core/words.ts';
import { el } from './dom.ts';

/** The prompt in a text box to copy by hand, for a browser that refuses the clipboard: read only, and selected when it takes focus. */
export function promptBox(text: string): HTMLTextAreaElement {
  const box = el('textarea', { class: 'prompt-box', readonly: true, rows: 10, 'aria-label': 'The prompt for your AI' });
  box.value = text;
  // Selecting everything scrolls the box to its last line in Chrome, so the reader opens on "Done means" instead of the brief.
  // Select first, then put the scroll back at the top: the whole prompt is still selected for a copy, and the first line is what
  // a visitor sees.
  box.addEventListener('focus', () => {
    box.select();
    box.scrollTop = 0;
  });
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

/**
 * Where the idea on screen came from. It never says how long the build is: the machine deals one size of thing, and a ticket that
 * names a length reads like a brief, which is exactly the wrong ask of it. A plain roll has no origin, so it says nothing and the
 * line falls back to the look the visitor chose.
 */
export function metaLine(origin: Origin): string {
  switch (origin.kind) {
    case 'weekly': return `Weekly ${origin.week}`;
    case 'shared': return 'Shared idea';
    case 'earlier': return 'An earlier idea';
    default: return '';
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

/** A source label for ideas opened from the Weekly or a shared link. */
export const FROM_TAG: Partial<Record<Origin['kind'], string>> = { weekly: 'Weekly', shared: 'Shared' };

function details(title: string, body: HTMLElement, open = false): HTMLElement {
  return el('details', { open }, el('summary', {}, title), body);
}

/**
 * The name on the ticket is set as big as the card allows, so one long word can shrink the whole title. A capital is not a fixed
 * width, and the stylesheet's 0.64 em estimate is too wide for a wide word (MUSHROOM, UNDERWATER, LAUNDROMAT), which then breaks
 * inside the word. This measures the longest word in the font that actually loaded and tightens `--n` when, and only when, the title
 * would otherwise break. It reads no layout and returns the tree it was given.
 */
export function fitTitle(h: HTMLElement): HTMLElement {
  const words = (h.textContent ?? '').split(/\s+/).filter(Boolean);
  if (!words.length) return h;
  // The count the stylesheet divides by has to cover the widest word, and the longest word is not always the widest one:
  // "controls" and "Shuffled" are eight letters each, and controls is 0.19 em wider.
  const longest = words.reduce((a, b) => (b.length > a.length ? b : a), '');
  // 3% of headroom, because the sums are of letters set on their own and the browser also kerns and tracks the pair. Without it a
  // word that lands exactly on the boundary ("PROOFTEETER" is 11.0 capitals wide) still breaks by one letter.
  const n = words.reduce((need, w) => Math.max(need, Math.ceil((advance(w) * 1.03) / 0.64)), longest.length);
  if (n > longest.length) h.style.setProperty('--n', String(n));
  return h;
}

/**
 * How wide a word is in the title's own font, in em, at weight 800 with the display tracking: the measured advance of each capital
 * in Bricolage Grotesque, less 0.01 em of tracking per gap. Wide letters (M is 0.955 em, W 1.001) are why a letter count is not a width.
 */
export function advance(word: string): number {
  const upper = word.toUpperCase();
  let em = 0;
  for (const c of upper) em += LETTER_EM.get(c) ?? 0.75;
  return em - 0.01 * Math.max(0, upper.length - 1);
}

/** Measured in Bricolage Grotesque at weight 800, from the font the page loads. A capital the font has never seen counts 0.75. */
const LETTER_EM = new Map<string, number>(Object.entries({
  A: 0.712, B: 0.692, C: 0.685, D: 0.705, E: 0.632, F: 0.601, G: 0.729, H: 0.73, I: 0.303, J: 0.382, K: 0.697, L: 0.509, M: 0.955,
  N: 0.79, O: 0.725, P: 0.654, Q: 0.726, R: 0.688, S: 0.658, T: 0.579, U: 0.733, V: 0.682, W: 1.001, X: 0.719, Y: 0.662, Z: 0.576,
  0: 0.67, 1: 0.36, 2: 0.613, 3: 0.611, 4: 0.638, 5: 0.615, 6: 0.662, 7: 0.517, 8: 0.661, 9: 0.658,
  '-': 0.359, "'": 0.187, '&': 0.754, '!': 0.303,
}));

/** Four segments, `step` of them filled. Null is all empty. Printed, flat, and never the only sign: the words sit beside it. */
export function meterEl(step: number | null): HTMLElement {
  return el('span', { class: 'meter', 'aria-hidden': 'true' }, ...[1, 2, 3, 4].map((i) => el('i', { class: step !== null && i <= step ? 'on' : '' })));
}

/**
 * The waiting ticket: what the page shows in place of the idea while the reels turn.
 *
 * It keeps the height the printed ticket had. A ticket that collapsed to one line would shorten the page under a reader who was
 * reading it, and the browser would clamp the scroll and drop them hundreds of pixels up the page, then throw them back down when
 * the idea printed. `--hold` is that height; the stylesheet pins the waiting card to it.
 */
export function renderWaiting(host: HTMLElement, text: string): void {
  host.dataset.state = 'waiting';
  host.setAttribute('aria-busy', 'true');
  host.classList.remove('is-printing');
  const held = Math.round(host.getBoundingClientRect().height);
  if (held > 0) host.style.setProperty('--hold', `${held}px`);
  else host.style.removeProperty('--hold');
  host.replaceChildren(el('p', { class: 'pitch__wait' }, text));
}

/**
 * The look this roll actually dealt: the vibe and the genre, named on the ticket. The reels spin them, the prompt spends them, and
 * without this line the visitor has no way to see that either happened. Art is left to the prompt box: it is not a kind of game.
 */
function genreEl(s: Settings): HTMLElement {
  const { vibe, mechanic } = looksOf(s);
  const parts = [vibe.id === ANY ? null : vibe.name, mechanic.id === ANY ? null : mechanic.name].filter(Boolean) as string[];
  const line = parts.length ? parts.join(' + ') : 'Open: any vibe and any genre';
  return el('p', { class: 'pitch__genre' },
    el('span', { class: 'pitch__genre-k' }, 'Vibe + genre'),
    el('span', { class: 'pitch__genre-v', 'aria-label': `Vibe and genre: ${line}` }, line));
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
  host.style.removeProperty('--hold'); // the printed ticket sizes itself again

  const from = FROM_TAG[store.origin.kind];
  const genre = genreEl(s);
  // Keep the protagonist and hook visible; put the full plan and genre ratings in More.
  const meta = [metaLine(store.origin), lookLine(s)].filter(Boolean).join(' · ');
  const wasOpen = host.querySelector<HTMLDetailsElement>('details.more')?.open ?? false;
  const fold = el('details', { class: 'more', open: wasOpen },
    el('summary', {}, 'Build plan & stats'),
    el('div', { class: 'more__body' },
      el('p', { class: 'pitch__who' }, el('strong', {}, 'Start here: '), p.milestones[0].replace(/^The verb (?:in grey boxes|with circles): /, '')),
      el('div', { class: 'fact first-room' }, el('span', { class: 'fact__k' }, 'First room' + (p.roomTitle ? ' · ' + p.roomTitle : '')), el('p', { class: 'fact__v' }, p.room),
        el('p', { class: 'pitch__note' }, el('strong', {}, 'Watch someone play twice. '), p.question)),
      p.genreNote ? el('p', { class: 'pitch__note' }, p.genreNote) : null,
      meta ? el('p', { class: 'pitch__meta' }, meta) : null,
      el('p', { class: 'pitch__who' }, pressureLine(idea)),
      p.jamTheme ? el('div', { class: 'fact' }, el('span', { class: 'fact__k' }, 'Jam theme'), el('p', { class: 'fact__v' }, p.jamTheme)) : null,
      el('div', { class: 'fact' }, el('span', { class: 'fact__k' }, 'The tension'), el('p', { class: 'fact__v' }, p.tension)),
      p.clicks ? el('div', { class: 'fact' }, el('span', { class: 'fact__k' }, 'Why this combo clicks'), el('p', { class: 'fact__v' }, p.clicks)) : null,
      details('How it plays', el('ul', {}, ...p.howItPlays.map((x) => el('li', {}, x)))),
      details('First playable in 4 steps', el('ol', {}, ...p.milestones.map((x) => el('li', {}, x)))),
      details('Juice list', el('ul', {}, ...p.juice.map((x) => el('li', {}, x)))),
      remixBlock(store),
      p.pair ? readoutEl(p.pair, p.milestones[0]) : null,
    ),
  );
  host.replaceChildren(
    el('div', { class: 'ticket__band' },
      el('div', { class: 'pitch__head' }, stampEl(p.code),
        el('span', { class: 'pitch__tags' }, from ? el('span', { class: 'pitch__from' }, from) : null, el('span', { class: 'rarity-tag' }, p.rarity))),
      fitTitle(el('h2', { class: 'pitch__title', style: `--n:${Math.max(...p.title.split(/\s+/).map((w) => w.length))}` }, p.title))),
    el('div', { class: 'ticket__paper' },
      el('div', { class: 'scene', role: 'group', 'aria-label': `Pixel scene in ${idea.world.name}` }),
      el('p', { class: 'pitch__lede' }, el('strong', {}, p.scene), ' ', p.hook),
      genre,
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

/** The genre pair's readout leads with Steam Viable, followed by Hard to build, Sellable and the method. */
export function readoutEl(r: Reading, firstStep = ''): HTMLElement {
  const name = [r.vibe?.label, r.mechanic?.label].filter(Boolean).join(' + ');
  const sell = r.sellable.step === null ? '' : r.sellable.ours ? 'our estimate' : 'Steam figure';
  return el('section', { class: 'gx', 'aria-label': `Genre readout: ${name}` },
    el('div', { class: 'gx__head' },
      el('span', { class: 'gx__pair' }, name)),
    el('div', { class: 'gx__main' },
      el('span', { class: 'gx__k' }, 'Steam Viable'),
      el('span', { class: 'gx__big' }, r.viable.label),
      meterEl(r.viable.step),
      el('span', { class: 'gauge__b' }, BASIS.viable)),
    el('div', { class: 'gx__grid' }, gauge('Hard to build', r.build, BASIS.build), gauge('Sellable', r.sellable, sell)),
    el('p', { class: 'gx__line' }, r.viable.line),
    r.start && !firstStep.includes(r.start) ? el('p', { class: 'gx__line' }, el('b', {}, 'Start with: '), r.start) : null,
    details('How we worked it out', el('div', { class: 'gx__how' },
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

/** A conflict or a refused roll, in plain words, with one-tap fixes for held cards. */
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
