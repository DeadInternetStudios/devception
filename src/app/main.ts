// The machine. This file wires the store, the reels, the pitch card, the sheets, sharing and keys together.
// Everything the player sees comes from one pitch object per idea (src/core/pitch.ts), which is why the idea on screen,
// the shared link and the copied prompt are always the same idea.

import deckJson from '../../data/deck.json';
import { createEngine } from '../core/engine.ts';
import type { Deck, Settings, SlotName } from '../core/types.ts';
import { SLOTS } from '../core/types.ts';
import { Store } from '../core/state.ts';
import { ROLLS_PER_DAY, untilReset } from '../core/rolls.ts';
import { makePitch } from '../core/pitch.ts';
import type { Pitch } from '../core/pitch.ts';
import {
  ORIGIN, absolute, dailyNumber, ideaPath, parseDare, parseSettings, redditSearchUrl, redditSubmitUrl, shareText, utcDate,
} from '../core/share.ts';
import { $, el, icon, reducedMotion, setIcon } from './dom.ts';
import { Reels } from './reels.ts';
import { GOAL_LABEL, SCOPE_LABEL, WEIRD_LABEL, renderNotice, renderPitch } from './views.ts';
import { blip, chord, chime, haptic, setMuted } from './audio.ts';
import { confetti } from './confetti.ts';
import { Jam } from './jam.ts';
import { dailyForLink } from '../core/daily.ts';
import { beacon } from './analytics.ts';
import { drawShareCard, toBlob } from './sharecard.ts';
import { cardSheet, firstRunSheet, savedSheet, shareSheet, tuneSheet } from './sheets.ts';
import { godCode, httpGate, takeGodFromAddress } from './gate.ts';
import type { ShareItem } from './sheets.ts';

const engine = createEngine(deckJson as unknown as Deck);

let storage: Storage | null = null;
try {
  storage = window.localStorage;
  storage.setItem('dc:probe', '1');
  storage.removeItem('dc:probe');
} catch { storage = null; }

const store = new Store(engine, { storage, gate: httpGate, unlimited: () => godCode() !== '' });
setMuted(store.muted);

const pitchEl = $('#pitch');
const cabinet = $('#cabinet');
const noticeEl = $('#notice');
const toastEl = $('#toast');
const rollBtn = $<HTMLButtonElement>('#btn-roll');
const copyBtn = $<HTMLButtonElement>('#btn-copy');
const shareBtn = $<HTMLButtonElement>('#btn-share');
const pickBtn = $<HTMLButtonElement>('#btn-pick');
const trayEl = $('#tray');
const statusEl = $('#status');
const soundBtn = $<HTMLButtonElement>('#btn-sound');
const confettiCanvas = $<HTMLCanvasElement>('#confetti');

let focusSlot: SlotName = 'verb';
let current: Pitch | null = null;
let seq = 0;
let busy = false;

const reels = new Reels($('#reels'), engine, {
  hold: (slot) => { store.toggleHold(slot); blip(); void render({ animate: false }); },
  more: (slot) => openCardSheet(slot),
  focus: (slot) => { focusSlot = slot; },
});

const jam = new Jam($('#jam'), () => {
  toast("Time's up. Built it? Post it.");
  haptic(40);
  openShare();
});

// ---- small helpers ------------------------------------------------------------------------------------

let toastTimer = 0;
function toast(msg: string): void {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { toastEl.hidden = true; }, 3200);
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = el('textarea', { 'aria-hidden': 'true', style: 'position:fixed;left:-9999px;top:0;opacity:0' });
    ta.value = text;
    document.body.append(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  }
}

const isDaily = (): boolean => store.origin.kind === 'daily';
const nextOf = <T extends string>(list: readonly T[], v: T): T => list[(list.indexOf(v) + 1) % list.length];
const beaconBase = (t: 'copy' | 'share' | 'post') => ({
  t, c: store.code ?? '', s: store.settings.scope, w: store.settings.weirdness, g: store.settings.goal, st: store.settings.stack, d: (isDaily() ? 1 : 0) as 0 | 1,
});

/** After the player rolls anything, the address goes back to `/`, so a reload does not bring back the shared idea. */
function leaveSharedUrl(): void {
  if (location.pathname !== '/') { try { history.replaceState(null, '', '/'); } catch { /* ignore */ } }
}

// ---- rendering --------------------------------------------------------------------------------------------

interface RenderOpts { animate: boolean; celebrate?: boolean }

async function render(opts: RenderOpts): Promise<void> {
  const idea = store.idea;
  const s = store.settings;
  syncChips();
  renderNotice(noticeEl, store.notice, store, (slot) => { store.release(slot); void render({ animate: false }); }, () => { store.notice = null; void render({ animate: false }); });
  renderTray();
  renderControls();
  reels.syncHeld(store.held, s, idea);
  if (!idea) return;

  const pitch = makePitch(engine, idea, s);
  current = pitch;
  renderPitch(pitchEl, store, pitch);
  document.title = `${pitch.title} · DEVCEPTION`;
  syncPick();

  const token = ++seq;
  const changed = store.changed.length ? store.changed : [...SLOTS];
  busy = !!opts.animate && !!store.changed.length;
  copyBtn.disabled = busy;
  shareBtn.disabled = busy;
  pitchEl.style.opacity = busy ? '0.45' : '';
  if (busy) cabinet.classList.remove('is-revealed');
  await reels.show(idea, s, changed, !!opts.animate && store.changed.length > 0);
  if (token !== seq) return;
  busy = false;
  copyBtn.disabled = false;
  shareBtn.disabled = false;
  pitchEl.style.opacity = '';

  cabinet.dataset.rarity = pitch.rarity;
  $('#rarity-line').textContent = `${pitch.rarity} combo`;
  void cabinet.offsetWidth; // restart the one-time frame animation
  cabinet.classList.add('is-revealed');
  if (opts.celebrate) {
    if (pitch.rarity === 'Rare') chime();
    else if (pitch.rarity === 'Epic') { chime(); chord(); haptic(20); }
    else if (pitch.rarity === 'Legendary') { chord(); confetti(confettiCanvas); haptic([20, 40, 30]); }
  }
}

// The tray: five numbered keys, one per roll of the day. Built once, updated on every render.
const tickets: HTMLButtonElement[] = [];
for (let i = 0; i < ROLLS_PER_DAY; i++) {
  const star = icon('star', 14);
  star.classList.add('ticket__star');
  const t = el('button', { class: 'ticket', type: 'button', onclick: () => {
    if (store.pending || !store.viewRoll(i)) return;
    blip();
    void render({ animate: !reducedMotion() });
  } }, String(i + 1), star);
  tickets.push(t);
  trayEl.append(t);
}

function renderTray(): void {
  tickets.forEach((t, i) => {
    const filled = i < store.rolls.length;
    const picked = store.pick === i;
    t.disabled = !filled;
    t.setAttribute('aria-pressed', String(filled && i === store.view));
    t.querySelector<SVGElement>('.ticket__star')!.style.display = picked ? '' : 'none';
    t.setAttribute('aria-label', !filled ? `Roll ${i + 1}, not rolled yet` : `Roll ${i + 1}${i === store.view ? ', on screen' : ''}${picked ? ', your pick' : ''}`);
  });
  trayEl.setAttribute('aria-label', store.god ? "Today's rolls. Unlimited." : `Today's rolls. ${store.left} of ${ROLLS_PER_DAY} left.`);
}

/** The Roll key and the line under it: how many rolls are left, and what to do when none are. */
function renderControls(): void {
  const left = store.left;
  const out = left === 0;
  const n = store.unlockedCount;
  const shared = store.origin.kind === 'shared';
  const wait = untilReset(Date.now());
  const label = store.pending ? 'Rolling' : out ? 'Out of rolls' : n === 0 ? 'Unlock a card' : shared ? 'Roll your own' : 'Roll';
  $('#roll-label').textContent = label;
  $('#roll-count').textContent = store.pending || n === 0 ? '' : out ? `back in ${wait}` : store.god ? '∞' : `${left} left`;
  rollBtn.disabled = out || n === 0 || store.pending;
  rollBtn.setAttribute('aria-label', out ? `Out of rolls. New rolls in ${wait}.` : n === 0 ? 'Every card is locked. Unlock one to roll.' : `Roll ${n} unlocked card${n === 1 ? '' : 's'}. ${store.god ? 'Unlimited rolls.' : `${left} roll${left === 1 ? '' : 's'} left today.`}`);
  let text = '';
  if (out) text = store.pick !== null ? `Today's pick is roll ${store.pick + 1}. You can change it until the day ends. New rolls in ${wait}.` : 'That was your last roll. Look through your five, then tap the star on the one you will build.';
  else if (store.rolls.length === 0) text = `${store.god ? 'Unlimited rolls in this browser.' : `${ROLLS_PER_DAY} rolls a day.`} Tap a card to lock it, then roll the rest.`;
  statusEl.hidden = !text;
  statusEl.textContent = text;
}

function syncPick(): void {
  const can = store.isRoll;
  pickBtn.disabled = !can;
  pickBtn.setAttribute('aria-pressed', String(store.isPicked));
  pickBtn.setAttribute('aria-label', store.isPicked ? "Picked as today's idea. Tap to take the pick back." : can ? 'Pick this roll as the idea you will build today' : 'Roll first, then pick');
}

function syncChips(): void {
  const s = store.settings;
  $('#chip-scope .chip__v').textContent = SCOPE_LABEL[s.scope];
  $('#chip-weirdness .chip__v').textContent = WEIRD_LABEL[s.weirdness];
  $('#chip-goal .chip__v').textContent = GOAL_LABEL[s.goal];
  $('#chip-scope').setAttribute('aria-label', `Scope: ${SCOPE_LABEL[s.scope]}. Tap to change.`);
  $('#chip-weirdness').setAttribute('aria-label', `Weirdness: ${WEIRD_LABEL[s.weirdness]}. Tap to change.`);
  $('#chip-goal').setAttribute('aria-label', `Goal: ${GOAL_LABEL[s.goal]}. Tap to change.`);
  soundBtn.setAttribute('aria-pressed', String(!store.muted));
  soundBtn.setAttribute('aria-label', store.muted ? 'Sound is off. Turn on.' : 'Sound is on. Turn off.');
  setIcon(soundBtn, store.muted ? 'mute' : 'sound');
}

// ---- actions ------------------------------------------------------------------------------------------------

// True until the four first-run cards have been shown. The first tap on Roll opens them, and closing them deals the roll.
let introDue = false;

function showFirstRun(then: () => void): void {
  const f = deckJson.market.steamFacts;
  const niches = deckJson.market.niches;
  firstRunSheet({
    median: `$${f.medianLifetimeGross.toLocaleString('en-US')}`,
    top1: `${Math.round(f.top1ShareOfRevenue * 100)}%`,
    shop: `${niches.shop_keeper.hitRate}%`,
    puzzle: `${niches.puzzle.hitRate}%`,
  }, () => { store.markFirstRunSeen(); then(); });
}

async function doRoll(): Promise<void> {
  if (store.pending) return;
  if (introDue) { introDue = false; showFirstRun(() => void doRoll()); return; }
  // The Roll key is disabled while the reels run, and a disabled key drops focus to the page. Hand it back so a keyboard
  // player can press Enter again, or Tab on, from where they were.
  const hadFocus = document.activeElement === rollBtn;
  const run = store.rollAll();
  renderControls();
  const ok = await run;
  renderControls();
  if (hadFocus && !rollBtn.disabled) rollBtn.focus({ preventScroll: true });
  if (ok) { leaveSharedUrl(); $('#dare').hidden = true; }
  void render({ animate: ok, celebrate: ok });
}

function openCardSheet(slot: SlotName): void {
  cardSheet(store, slot, () => { toast('Banned. It will not be dealt again.'); void render({ animate: false }); });
}

async function copyPrompt(): Promise<void> {
  if (!current || busy) return;
  const ok = await copyText(current.prompt);
  toast(ok ? 'Copied. Paste it into Claude Code, Cursor or your chat AI.' : 'Could not copy. Select the prompt from the share menu.');
  if (ok) {
    blip();
    haptic(12);
    beacon(beaconBase('copy'));
    const label = $('span', copyBtn);
    const before = label.textContent;
    label.textContent = 'Copied';
    window.setTimeout(() => { label.textContent = before; }, 1600);
  }
}

function linkForIdea(): string {
  if (store.origin.kind === 'daily') return `${ORIGIN}/daily/${store.origin.n}`;
  return absolute(ideaPath(store.code ?? '', { scope: store.settings.scope, stack: store.settings.stack, goal: store.settings.goal, weirdness: store.settings.weirdness, promptType: store.settings.promptType }));
}

function openShare(): void {
  const idea = store.idea;
  if (!idea || !current) return;
  const p = current;
  const code = p.code;
  const text = shareText(engine, idea, p.rarity, { daily: store.origin.kind === 'daily' ? store.origin.n : undefined, settings: store.settings });
  const items: ShareItem[] = [
    {
      icon: 'image', label: 'Share card image', hint: '1080 x 1350',
      run: async () => {
        try {
          const canvas = await drawShareCard(idea, p, store.settings, store.origin);
          const blob = await toBlob(canvas);
          const file = new File([blob], `devception-${code}.png`, { type: 'image/png' });
          beacon(beaconBase('share'));
          if (navigator.canShare?.({ files: [file] })) {
            await navigator.share({ files: [file], title: p.title, text: `${p.title}, DC-${code}` });
          } else {
            const a = el('a', { href: URL.createObjectURL(blob), download: file.name });
            document.body.append(a);
            a.click();
            a.remove();
            toast('Saved the share card.');
          }
        } catch (e) {
          if ((e as Error).name !== 'AbortError') toast('Could not make the card on this device.');
        }
      },
    },
    { icon: 'copy', label: 'Copy share text', hint: 'Pastes anywhere', run: async () => { toast((await copyText(text)) ? 'Copied the share text.' : 'Could not copy.'); beacon(beaconBase('share')); } },
    { icon: 'link', label: 'Copy link', run: async () => { toast((await copyText(linkForIdea())) ? 'Copied the link.' : 'Could not copy.'); } },
  ];
  if (typeof navigator.share === 'function') {
    items.push({ icon: 'share', label: 'Share link', run: async () => { try { await navigator.share({ title: p.title, text: `${p.title}, DC-${code}`, url: linkForIdea() }); beacon(beaconBase('share')); } catch { /* cancelled */ } } });
  }
  items.push(
    { icon: 'out', label: 'Built it? Post it', hint: 'Reddit', run: () => { beacon(beaconBase('post')); window.open(redditSubmitUrl(idea, code, store.settings), '_blank', 'noopener'); } },
    { icon: 'search', label: 'See who built this', hint: `DC-${code}`, run: () => { window.open(redditSearchUrl(code), '_blank', 'noopener'); } },
  );
  const mins = store.settings.scope === 'hour' ? 60 : store.settings.scope === 'weekend' ? 48 * 60 : 7 * 24 * 60;
  items.push({ icon: 'timer', label: `Start a ${SCOPE_LABEL[store.settings.scope].toLowerCase()} jam`, hint: mins === 60 ? '1 hour' : mins === 2880 ? '48 hours' : '7 days', run: () => { jam.start(mins, code); toast('Jam started. The timer sits in the corner.'); } });
  shareSheet(items, code);
}

function cycle(key: 'scope' | 'weirdness' | 'goal'): void {
  const s = store.settings;
  if (key === 'scope') store.set('scope', nextOf(['hour', 'weekend', 'week'] as const, s.scope));
  else if (key === 'weirdness') store.set('weirdness', nextOf(['grounded', 'fresh', 'unhinged'] as const, s.weirdness));
  else {
    const g = nextOf(['practice', 'prototype', 'ship'] as const, s.goal);
    store.set('goal', g);
    if (g === 'ship' && store.settings.scope !== 'week') store.set('scope', 'week'); // Ship plans a week of work
  }
  blip();
  void render({ animate: false });
}

function openDaily(): void {
  leaveSharedUrl();
  void import('../../data/daily.json').then((m) => {
    store.setDailyTable((m.default ?? m) as Record<string, string>);
    store.openDaily(utcDate());
    void render({ animate: true, celebrate: true });
  });
}

// ---- wiring --------------------------------------------------------------------------------------------------

rollBtn.addEventListener('click', () => void doRoll());
copyBtn.addEventListener('click', () => void copyPrompt());
shareBtn.addEventListener('click', openShare);
pickBtn.addEventListener('click', () => {
  if (!store.togglePick()) return;
  blip();
  haptic(12);
  toast(store.isPicked ? `Picked roll ${store.view + 1} as today's idea.` : 'Pick taken back.');
  void render({ animate: false });
});
$('#btn-daily').addEventListener('click', openDaily);
$('#btn-tune').addEventListener('click', () => tuneSheet(store, engine, () => void render({ animate: store.changed.length > 0 && store.changed.length < 5 })));
$('#btn-saved').addEventListener('click', () => savedSheet(store, engine, {
  roll: (i) => { if (store.viewRoll(i)) void render({ animate: true }); },
  pick: (code) => { store.loadCode(code, { kind: 'earlier' }); void render({ animate: true }); },
}));
soundBtn.addEventListener('click', () => { store.setMuted(!store.muted); setMuted(store.muted); syncChips(); blip(); });
for (const chip of document.querySelectorAll<HTMLElement>('.chip')) chip.addEventListener('click', () => cycle(chip.dataset.setting as 'scope' | 'weirdness' | 'goal'));

pitchEl.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-remix]');
  if (!b || store.pending) return;
  const tw = engine.get('twist', b.dataset.remix!);
  if (!tw) return;
  const run = store.remix(tw as never);
  renderControls();
  void run.then((ok) => {
    if (ok) { blip(); leaveSharedUrl(); }
    void render({ animate: ok, celebrate: false });
  });
});

// Keys: Space or Enter roll, 1-5 lock a card, [ and ] step through today's rolls, P pick, C copy, S share, B ban the card under the pointer.
document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
  if (document.querySelector('dialog[open]')) return;
  const target = e.target as HTMLElement;
  if (target.closest('input, textarea, select, [contenteditable]')) return;
  const onButton = !!target.closest('button, a, summary');
  const digit = /^Digit([1-5])$/.exec(e.code);
  if (digit) {
    e.preventDefault();
    store.toggleHold(SLOTS[Number(digit[1]) - 1]);
    void render({ animate: false });
    return;
  }
  const step = (d: number): void => { if (store.view >= 0 && !store.pending && store.viewRoll(store.view + d)) void render({ animate: !reducedMotion() }); };
  switch (e.key.toLowerCase()) {
    case ' ': case 'enter': if (onButton) return; e.preventDefault(); void doRoll(); break;
    case '[': case 'arrowleft': step(-1); break;
    case ']': case 'arrowright': step(1); break;
    case 'p': pickBtn.click(); break;
    case 'c': void copyPrompt(); break;
    case 's': openShare(); break;
    case 'b': if (store.idea?.[focusSlot]) { toast(`Banned ${store.idea[focusSlot]!.name}. It will not be dealt again.`); store.ban(focusSlot); } break;
    default: break;
  }
});

// ---- boot ----------------------------------------------------------------------------------------------------

function showDare(minutes: number, code: string): void {
  const dare = $('#dare');
  dare.hidden = false;
  dare.replaceChildren(
    el('span', {}, `Someone dared you: build this in ${minutes === 60 ? '1 hour' : 'a weekend'}. `),
    el('button', { class: 'key', type: 'button', style: 'margin-left:8px;min-height:44px', onclick: () => { jam.start(minutes === 60 ? 60 : 48 * 60, code); toast('Jam started.'); } }, icon('timer', 20), 'Start jam'),
  );
}

async function loadDailyTable(): Promise<void> {
  const m = await import('../../data/daily.json');
  store.setDailyTable((m.default ?? m) as Record<string, string>);
}

async function boot(): Promise<void> {
  const god = takeGodFromAddress();
  if (god) toast(god === 'on' ? 'Unlimited rolls are on in this browser.' : 'Unlimited rolls are off.');
  const q = new URLSearchParams(location.search);
  const path = location.pathname.replace(/\/+$/, '') || '/';
  const idMatch = /^\/i\/([A-Za-z0-9-]+)$/.exec(path);
  const dailyMatch = /^\/daily(?:\/(\d+))?$/.exec(path);
  let fromLink = false;

  $('#daily-n').textContent = `#${dailyNumber(utcDate())}`;
  store.refreshDay();

  // None of these spends a roll. The Daily, a shared idea and the Weekly are the same for everyone.
  if (idMatch) {
    const patch = parseSettings(q);
    for (const [k, v] of Object.entries(patch)) store.set(k as keyof Settings, v as never);
    const err = store.loadCode(idMatch[1]);
    if (err) { toast(err); await loadDailyTable(); store.openDaily(utcDate()); } else {
      fromLink = true;
      const dare = parseDare(q);
      if (dare && store.code) showDare(dare === '1h' ? 60 : 48 * 60, store.code);
    }
  } else if (dailyMatch) {
    await loadDailyTable();
    const asked = dailyMatch[1] ? Number(dailyMatch[1]) : null;
    const link = dailyForLink(asked, Date.now());
    store.openDaily(link.date);
    fromLink = asked === null || asked === link.n;
  } else if (path === '/weekly') {
    store.openWeekly(utcDate());
    fromLink = true;
  } else if (!store.idea) {
    // A first visit today: the machine opens on the Daily, which is free. The five rolls are for the player's own ideas.
    await loadDailyTable();
    store.openDaily(utcDate());
  }

  if (!fromLink && store.idea) store.changed = [...SLOTS];
  await render({ animate: !fromLink && !reducedMotion(), celebrate: false });

  // Four short cards before the first roll, once, on the front page only. They wait for the first tap on Roll, so the first
  // screen is an idea and not a sheet over half of it.
  introDue = path === '/' && !store.seen.firstRun;

  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => undefined); });
  }
}

boot().catch((err) => {
  console.error(err);
  toast('The deck did not load. Reload the page.');
});

// The count under the Roll key tells the time to the next five, and midnight UTC empties the tray, even in a tab left open.
const tickClock = (): void => { if (store.refreshDay()) void render({ animate: false }); else renderControls(); };
window.setInterval(tickClock, 30_000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) tickClock(); });
