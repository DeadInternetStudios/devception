// The machine. This file wires the store, the reels, the pitch card, the sheets, sharing and keys together.
// Everything the player sees comes from one pitch object per idea (src/core/pitch.ts), which is why the idea on screen,
// the shared link and the copied prompt are always the same idea.

import deckJson from '../../data/deck.json';
import { createEngine } from '../core/engine.ts';
import type { Deck, Rarity, SlotName } from '../core/types.ts';
import { SLOTS } from '../core/types.ts';
import { STORE_KEY, Store } from '../core/state.ts';
import { TRAY_SIZE } from '../core/rolls.ts';
import { makePitch } from '../core/pitch.ts';
import type { Pitch } from '../core/pitch.ts';
import {
  ORIGIN, absolute, ideaPath, parseDare, parseSettings, redditSearchUrl, redditSubmitUrl, scopeMinutes, scopeOfOrigin, shareText, utcDate,
} from '../core/share.ts';
import { $, el, icon, reducedMotion, setIcon } from './dom.ts';
import { Reels, isIdeaSlot } from './reels.ts';
import type { OffFn, ReelCard, ReelSlot } from './reels.ts';
import { LOOK_SLOTS, looksOf, looksSentence } from '../core/looks.ts';
import { LeverGesture } from '../core/lever.ts';
import { NUDGE_AFTER_MS, NUDGE_KEY, NUDGE_STEPS, shouldNudge } from '../core/nudge.ts';
import { readoutSentence } from '../core/readout.ts';
import { keyAction } from '../core/keys.ts';
import { showFor } from '../core/show.ts';
import { GOAL_LABEL, SCOPE_LABEL, WEIRD_LABEL, renderNotice, renderPitch } from './views.ts';
import { blip, chord, chime, fanfare, haptic, holdClick, leverPull, setMuted } from './audio.ts';
import { confetti } from './confetti.ts';
import { Jam } from './jam.ts';
import { dailyForLink } from '../core/daily.ts';
import { beacon } from './analytics.ts';
import { drawShareCard, toBlob } from './sharecard.ts';
import { cardSheet, promptSheet, savedSheet, shareSheet, tuneSheet } from './sheets.ts';
import type { ShareItem } from './sheets.ts';

const engine = createEngine(deckJson as unknown as Deck);

let storage: Storage | null = null;
try {
  storage = window.localStorage;
  storage.setItem('dc:probe', '1');
  storage.removeItem('dc:probe');
} catch { storage = null; }

const store = new Store(engine, { storage });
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
const bannerEl = $('#banner');
const heardEl = $('#heard');
const marqueeIdea = $('#marquee-idea');
const leverEl = $<HTMLButtonElement>('#lever');
const soundBtn = $<HTMLButtonElement>('#btn-sound');
const confettiCanvas = $<HTMLCanvasElement>('#confetti');

/** The machine says the idea's name on its marquee. Blank while the reels turn, lit when they stop. */
function sayTitle(title: string, lit: boolean): void {
  marqueeIdea.textContent = title;
  marqueeIdea.classList.remove('is-lit');
  if (lit) { void marqueeIdea.offsetWidth; marqueeIdea.classList.add('is-lit'); }
}

let focusSlot: SlotName = 'verb';
let current: Pitch | null = null;
let seq = 0;
let busy = false;
/** True while the spin on screen is a roll. The opening spin and a tray ticket's spin are not, and Roll skips them and rolls. */
let rollSpin = false;

/** The Spice reel is dim when Spice is off, or when the idea has no spice card. */
const reelOff: OffFn = (slot, card) => slot === 'spice' && (!card || !store.settings.spice);
const NO_CARDS: Record<ReelSlot, null> = { verb: null, twist: null, pressure: null, world: null, spice: null, art: null };

// Six reels: the five idea reels and the Art reel. A tap holds one. A long press opens a card's sheet, or Tune for the Art reel,
// where an art style can be picked by name.
const reels = new Reels($('#reels'), engine, {
  hold: (slot) => {
    if (isIdeaSlot(slot)) { store.toggleHold(slot); holdClick(!!store.held[slot]); } else { store.toggleLookHold(slot); holdClick(store.lookHeld[slot]); }
    haptic(8);
    void render({ animate: false });
  },
  more: (slot) => { if (isIdeaSlot(slot)) openCardSheet(slot); else openTune(); },
  focus: (slot) => { if (isIdeaSlot(slot)) focusSlot = slot; },
  started: () => undefined,
  stopped: () => undefined,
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

interface RenderOpts { animate: boolean; celebrate?: boolean; /** The spin is a roll (Roll or a remix chip). Only a roll's spin turns the Roll key into Stop. */ roll?: boolean }

async function render(opts: RenderOpts): Promise<void> {
  const idea = store.idea;
  const s = store.settings;
  syncChips();
  renderNotice(noticeEl, store.notice, store, (slot) => { store.release(slot); void render({ animate: false }); }, () => { store.notice = null; void render({ animate: false }); });
  renderTray();
  renderControls();
  const looks = looksOf(s);
  const held: Record<ReelSlot, boolean> = { ...store.held, ...store.lookHeld };
  const cards: Record<ReelSlot, ReelCard | null | undefined> = { ...(idea ?? NO_CARDS), ...looks };
  reels.syncHeld(held, cards, reelOff);
  if (!idea) return;

  const pitch = makePitch(engine, idea, s);
  current = pitch;
  renderPitch(pitchEl, store, pitch);
  document.title = `${pitch.title} · DEVCEPTION`;
  syncPick();

  const token = ++seq;
  const spinIdeas = !!opts.animate && store.changed.length > 0;
  const spinLooks = !!opts.animate && store.lookChanged.length > 0;
  const moving: ReelSlot[] = [...(spinIdeas ? store.changed : []), ...(spinLooks ? store.lookChanged : [])];
  busy = spinIdeas || spinLooks;
  rollSpin = busy && !!opts.roll;
  copyBtn.disabled = busy;
  shareBtn.disabled = busy;
  pitchEl.style.opacity = busy ? '0.45' : '';
  const rolled = busy;
  sayTitle(spinIdeas ? '' : pitch.title, false);
  if (busy) { endShow(); cabinet.classList.remove('is-landed'); }
  cabinet.classList.toggle('is-spinning', busy);
  renderControls();
  await reels.show(cards, moving, busy, reelOff);
  if (token !== seq) return;
  busy = false;
  sayTitle(pitch.title, spinIdeas);
  cabinet.classList.remove('is-spinning');
  copyBtn.disabled = false;
  shareBtn.disabled = false;
  pitchEl.style.opacity = '';
  renderControls();

  cabinet.dataset.rarity = pitch.rarity;
  if (rolled) { heardEl.textContent = `${readoutSentence(idea)}. Art: ${looksSentence(s)}. ${spinIdeas ? `${pitch.rarity} combo.` : ''}`.trim(); landed(); }
  if (opts.celebrate && spinIdeas) playShow(pitch.rarity);
}

// The show for a rarity (src/core/show.ts has the table): marquee flashes, a glint, a banner, a sound and a burst of sparks.
let showTimer = 0;
function endShow(): void {
  window.clearTimeout(showTimer);
  cabinet.classList.remove('is-show');
}
/** Every roll that lands lights the payline for a moment, whatever its rarity. */
let landTimer = 0;
function landed(): void {
  window.clearTimeout(landTimer);
  cabinet.classList.remove('is-landed');
  void cabinet.offsetWidth; // let the animation start over
  cabinet.classList.add('is-landed');
  landTimer = window.setTimeout(() => cabinet.classList.remove('is-landed'), 600);
}
function playShow(rarity: Rarity): void {
  const show = showFor(rarity);
  endShow();
  if (!show.banner) return;
  cabinet.style.setProperty('--flashes', String(show.flashes));
  cabinet.toggleAttribute('data-glint', show.glint);
  bannerEl.textContent = show.banner;
  void cabinet.offsetWidth; // let the animations start over
  cabinet.classList.add('is-show');
  showTimer = window.setTimeout(endShow, 2000);
  if (show.sound === 'chime') chime();
  else if (show.sound === 'chord') { chime(); chord(); }
  else if (show.sound === 'jackpot') { fanfare(); chord(); }
  haptic(show.sound === 'jackpot' ? [20, 40, 30] : show.sound === 'chord' ? 20 : 12);
  if (show.sparks) confetti(confettiCanvas, show.sparks);
}

// The tray: five numbered keys for your latest rolls of the day. Built once, updated on every render.
const tickets: HTMLButtonElement[] = [];
for (let i = 0; i < TRAY_SIZE; i++) {
  const star = icon('star', 14);
  star.classList.add('ticket__star');
  const t = el('button', { class: 'ticket', type: 'button', onclick: () => {
    if (!store.viewRoll(i)) return;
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
  trayEl.setAttribute('aria-label', `Your latest ${TRAY_SIZE} rolls today.`);
}

/** The Roll key and the lever. While the reels spin, both stop them. */
function renderControls(): void {
  const n = store.unlockedCount + store.lookUnlockedCount;
  const shared = store.origin.kind === 'shared';
  const label = busy ? 'Stop' : n === 0 ? 'Unlock a card' : shared ? 'Roll your own' : 'Roll';
  $('#roll-label').textContent = label;
  rollBtn.disabled = n === 0 && !busy;
  leverEl.disabled = rollBtn.disabled;
  rollBtn.setAttribute('aria-label', busy ? 'Stop the reels now.' : n === 0 ? 'Every card is locked. Unlock one to roll.' : `Roll ${n} unlocked card${n === 1 ? '' : 's'}.`);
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

function doRoll(): void {
  // While a roll spins, the Roll key is a Stop key: it shows the result now and deals nothing new. Any other spin (the
  // opening one, or a ticket you looked at again) is only finished, and the roll goes ahead.
  if (busy && rollSpin) { reels.stop(); return; }
  if (busy) reels.settle();
  const ok = store.rollAll();
  if (ok) { leaveSharedUrl(); $('#dare').hidden = true; }
  void render({ animate: ok, celebrate: ok, roll: true });
}

function openCardSheet(slot: SlotName): void {
  cardSheet(store, slot, () => { toast('Banned. Allow it again in Tune.'); void render({ animate: false }); });
}

async function copyPrompt(): Promise<void> {
  if (!current || busy) return;
  const ok = await copyText(current.prompt);
  toast(ok ? 'Copied. Paste it into Claude Code, Cursor or your chat AI.' : 'Could not copy. Select the prompt and copy it by hand.');
  if (!ok) promptSheet(current.prompt);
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
  return absolute(ideaPath(store.code ?? '', { scope: store.settings.scope, stack: store.settings.stack, art: store.settings.art, view: store.settings.view, goal: store.settings.goal, weirdness: store.settings.weirdness, promptType: store.settings.promptType }));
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
          const canvas = await drawShareCard(idea, p);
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
  const jamScope = scopeOfOrigin(store.origin.kind, store.settings.scope);
  const mins = scopeMinutes(jamScope);
  items.push({ icon: 'timer', label: `Start a ${jamScope === 'hour' ? '1-hour' : jamScope} jam`, hint: mins === 60 ? '1 hour' : mins === 2880 ? '48 hours' : '7 days', run: () => { jam.start(mins, code); toast('Jam started. The timer is at the top.'); } });
  shareSheet(items, code);
}

const CYCLED = ['scope', 'weirdness', 'goal'] as const;
type Cycled = (typeof CYCLED)[number];

function cycle(key: Cycled): void {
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

/** Today's Daily. It follows the clock but never goes below #1, so a device with a wrong date still gets a real Daily. */
const todayDaily = (): { n: number; date: string } => dailyForLink(null, Date.now());
/** The Daily key's number. A tab left open past midnight UTC asks again when it is shown. */
const syncDailyLabel = (): void => { $('#daily-n').textContent = `#${todayDaily().n}`; };

function openDaily(): void {
  leaveSharedUrl();
  void import('../../data/daily.json').then((m) => {
    store.setDailyTable((m.default ?? m) as Record<string, string>);
    store.openDaily(todayDaily().date);
    void render({ animate: true, celebrate: true });
  }).catch(() => {
    // A tab left open across a new version asks for a file that no longer exists. Say so instead of doing nothing.
    toast('Could not load the Daily. Reload the page.');
  });
}

/** The Genre check opens on the genre of the idea on screen, and loads only now, so the first page does not pay for it. */
function openGenre(): void {
  const key = current?.market.nicheKey;
  void import('./genresheet.ts').then((m) => { m.genreSheet(engine.deck.market, key ? [key] : []); }).catch(() => {
    toast('Could not load the genre check. Reload the page.');
  });
}

// ---- wiring --------------------------------------------------------------------------------------------------

// A key held down repeats. On a focused Roll key or lever, Enter repeats the click too, and each repeat would stop the reels or deal again.
let keyRepeating = false;
window.addEventListener('keydown', (e) => { keyRepeating = e.repeat; }, { capture: true });
for (const type of ['keyup', 'blur', 'pointerdown'] as const) window.addEventListener(type, () => { keyRepeating = false; }, { capture: true });
rollBtn.addEventListener('click', () => { if (!keyRepeating) doRoll(); });

// The lever. Drag it down 62% of its stroke and it rolls once. A tap rolls once. Enter or Space on it (a click with no
// pointer behind it) rolls once. A pointer that is cancelled rolls nothing and the knob goes home.
const LEVER_STROKE_PX = 64;
const gesture = new LeverGesture(LEVER_STROKE_PX);
const setPull = (p: number): void => { leverEl.style.setProperty('--pull', String(p)); };
function pullLever(): void { leverPull(); haptic(15); doRoll(); }
function leverHome(): void { leverEl.classList.remove('is-dragging'); setPull(0); }
leverEl.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  leverEl.setPointerCapture(e.pointerId);
  gesture.down(e.clientY, e.timeStamp);
  leverEl.classList.add('is-dragging');
});
leverEl.addEventListener('pointermove', (e) => {
  if (!gesture.dragging) return;
  const m = gesture.move(e.clientY);
  setPull(m.progress);
  if (m.fire) pullLever();
});
leverEl.addEventListener('pointerup', (e) => {
  const up = gesture.up(e.timeStamp);
  if (up.roll) { setPull(0.9); window.setTimeout(leverHome, 120); pullLever(); } else leverHome();
});
leverEl.addEventListener('pointercancel', () => { gesture.cancel(); leverHome(); });
leverEl.addEventListener('click', (e) => { if (e.detail === 0 && !keyRepeating) pullLever(); });

// After a quiet eight seconds on a device that has never seen it, the ball nudges once. A press, a tap or a key cancels it.
let touched = false;
let nudgeTimers: number[] = [];
let nudging = false;
function stopNudge(): void {
  nudgeTimers.forEach((t) => window.clearTimeout(t));
  nudgeTimers = [];
  if (nudging) { nudging = false; setPull(0); }
}
function startNudge(): void {
  const saved = (() => { try { return localStorage.getItem(NUDGE_KEY); } catch { return '1'; } })();
  const facts = { saved, reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches, touched, spinning: busy, hidden: document.hidden };
  if (!shouldNudge(facts)) return;
  try { localStorage.setItem(NUDGE_KEY, '1'); } catch { /* the nudge may then show again next visit */ }
  let at = 0;
  NUDGE_STEPS.forEach(([pull, hold], i) => {
    nudgeTimers.push(window.setTimeout(() => { nudging = i < NUDGE_STEPS.length - 1; setPull(pull); }, at));
    at += hold;
  });
}
for (const type of ['pointerdown', 'keydown'] as const) {
  window.addEventListener(type, () => { touched = true; stopNudge(); }, { capture: true });
}
window.setTimeout(startNudge, NUDGE_AFTER_MS);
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
function openTune(): void {
  tuneSheet(store, engine, () => void render({ animate: store.changed.length > 0 && store.changed.length < 5 }), openGenre);
}
$('#btn-tune').addEventListener('click', openTune);
$('#btn-saved').addEventListener('click', () => savedSheet(store, engine, {
  roll: (i) => { if (store.viewRoll(i)) void render({ animate: true }); },
  pick: (code) => { store.loadCode(code, { kind: 'earlier' }); void render({ animate: true }); },
}));
soundBtn.addEventListener('click', () => { store.setMuted(!store.muted); setMuted(store.muted); syncChips(); blip(); });
// Only the three setting chips cycle. The Daily key is a chip in look only, and has its own handler above.
for (const chip of document.querySelectorAll<HTMLElement>('.chip[data-setting]')) {
  const key = CYCLED.find((k) => k === chip.dataset.setting);
  if (key) chip.addEventListener('click', () => cycle(key));
}

pitchEl.addEventListener('click', (e) => {
  if ((e.target as HTMLElement).closest('[data-genre]')) { openGenre(); return; }
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-remix]');
  if (!b || busy) return;
  const tw = engine.get('twist', b.dataset.remix!);
  if (!tw) return;
  const ok = store.remix(tw as never);
  if (ok) { blip(); leaveSharedUrl(); }
  void render({ animate: ok, celebrate: false, roll: true });
});

// Keys: Space or Enter roll, 1-5 lock a card, 6 locks the art style, [ and ] step through today's rolls, P pick, C copy, S share, B ban the card under the pointer.
// src/core/keys.ts says what each press means, and that a held key is one press.
document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
  if (document.querySelector('dialog[open]')) return;
  const target = e.target as HTMLElement;
  if (target.closest('input, textarea, select, [contenteditable]')) return;
  const press = keyAction({ key: e.key, code: e.code, repeat: e.repeat, onButton: !!target.closest('button, a, summary') });
  if (!press) return;
  if (press.swallow) e.preventDefault();
  if (!press.run) return;
  const a = press.action;
  switch (a.kind) {
    case 'roll': doRoll(); break;
    case 'hold':
      if (a.slot < SLOTS.length) store.toggleHold(SLOTS[a.slot]); else store.toggleLookHold(LOOK_SLOTS[a.slot - SLOTS.length]);
      void render({ animate: false });
      break;
    case 'step': if (store.view >= 0 && !busy && store.viewRoll(store.view + a.by)) void render({ animate: !reducedMotion() }); break;
    case 'pick': pickBtn.click(); break;
    case 'copy': void copyPrompt(); break;
    case 'share': openShare(); break;
    case 'ban': if (store.idea?.[focusSlot]) { toast(`Banned ${store.idea[focusSlot]!.name}. Allow it again in Tune.`); store.ban(focusSlot); } break;
  }
});

// Another tab saved. Take in its bans, picks and settings, so this tab's next save does not write them away.
window.addEventListener('storage', (e) => {
  if (e.storageArea !== storage || (e.key !== null && e.key !== STORE_KEY)) return;
  if (!store.syncFromStorage()) return;
  setMuted(store.muted);
  if (busy) syncChips(); else void render({ animate: false });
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
  const q = new URLSearchParams(location.search);
  const path = location.pathname.replace(/\/+$/, '') || '/';
  const idMatch = /^\/i\/([A-Za-z0-9-]+)$/.exec(path);
  const dailyMatch = /^\/daily(?:\/(\d+))?$/.exec(path);
  let fromLink = false;

  syncDailyLabel();
  store.refreshDay();

  // None of these spends a roll. The Daily, a shared idea and the Weekly are the same for everyone.
  if (idMatch) {
    // The link's settings shape this visit's rolls. They are not saved: the visitor's own settings stay as they were.
    store.applyLink(parseSettings(q));
    const err = store.loadCode(idMatch[1]);
    if (err) { toast(err); await loadDailyTable(); store.openDaily(todayDaily().date); } else {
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
    // A first visit today: the machine opens on the Daily, so there is an idea on the first screen before the first roll.
    await loadDailyTable();
    store.openDaily(todayDaily().date);
    store.openingLooks(); // the looks that nobody holds open with a new card too, so the first screen is not Plain shapes
  }

  if (!fromLink && store.idea) { store.changed = [...SLOTS]; store.lookChanged = [...LOOK_SLOTS]; }
  await render({ animate: !fromLink && !reducedMotion(), celebrate: false });
}

// The offline copy. It is asked for once the page has loaded and never waits for the opening spin: the spin ends long after
// the load event, so a listener added after it would never run and the machine would not work offline.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  const register = (): void => { navigator.serviceWorker.register('/sw.js').catch(() => undefined); };
  if (document.readyState === 'complete') register(); else window.addEventListener('load', register, { once: true });
}

boot().catch((err) => {
  console.error(err);
  toast('The deck did not load. Reload the page.');
});

// Midnight UTC starts a new tray. A tab left open past midnight notices when it is shown again.
document.addEventListener('visibilitychange', () => {
  document.documentElement.classList.toggle('is-hidden', document.hidden); // the bulbs stop while nobody is looking
  if (document.hidden) return;
  syncDailyLabel();
  if (store.refreshDay()) void render({ animate: false });
});
