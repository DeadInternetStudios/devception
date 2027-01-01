// The machine. This file wires the store, the reels, the pitch card, the sheets, sharing and keys together.
// Everything the player sees comes from one pitch object per idea (src/core/pitch.ts), which is why the idea on screen,
// the shared link and the copied prompt are always the same idea.

import deckJson from '../../data/deck.json';
import { createEngine } from '../core/engine.ts';
import type { Deck, Idea, Locks, Rarity, RolledIdea, SlotName } from '../core/types.ts';
import { DEFAULT_SETTINGS, SLOTS } from '../core/types.ts';
import { STORE_KEY, Store, ticketSettings } from '../core/state.ts';
import type { Pitch } from '../core/pitch.ts';
import {
  APP_URL, BASE_PATH, ideaPath, parseDare, parseSettings, scopeMinutes, utcDate,
} from '../core/links.ts';
import { jamLength, jamLengthLabel } from '../core/jam.ts';
import { $, el, icon, reducedMotion, setIcon } from './dom.ts';
import { Reels, isGenreSlot, isIdeaSlot } from './reels.ts';
import type { OffFn, ReelCard, ReelSlot } from './reels.ts';
import { LOOK_SLOTS, looksOf } from '../core/looks.ts';
import { pairSentence } from '../core/genremix.ts';
import { LeverGesture } from '../core/lever.ts';
import { NUDGE_AFTER_MS, NUDGE_KEY, NUDGE_STEPS, shouldNudge } from '../core/nudge.ts';
import { readoutSentence } from '../core/readout.ts';
import { keyAction } from '../core/keys.ts';
import { showFor } from '../core/show.ts';
import { renderNotice, renderPitch, renderWaiting } from './views.ts';
import { blip, chord, chime, fanfare, haptic, holdClick, leverPull, setMuted, thud } from './audio.ts';
import { confetti } from './confetti.ts';
import { Jam } from './jam.ts';
import { beacon } from './analytics.ts';
import { signage } from './pixels.ts';
import { skyline } from './skyline.ts';
import { mountShelf } from '../playables/shelf.ts';
import { gameById } from '../playables/catalog.ts';
import type { Game, Mode } from '../playables/catalog.ts';

signage();
skyline();
const engine = createEngine(deckJson as unknown as Deck);
const sample = engine.decode('SNEC-SRAR-CO');
if (!sample.ok) throw new Error(sample.error);
const example = sample.idea;

let storage: Storage | null = null;
try {
  storage = window.localStorage;
  storage.setItem('dc:probe', '1');
  storage.removeItem('dc:probe');
} catch { storage = null; }

const store = new Store(engine, { storage });
setMuted(store.muted);

// A downloaded cabinet can only write the fragment of its own file URL.
// Present the same virtual paths to the rest of the app on both platforms.
const portable = import.meta.env.MODE === 'portable';
const address = () => portable
  ? new URL(APP_URL + (location.hash.startsWith('#/') ? location.hash.slice(1) : ''))
  : new URL(location.href);
function visit(page: URL, mode: 'push' | 'replace'): void {
  const href = portable ? '#' + page.pathname.slice(BASE_PATH.length) + page.search : page.href;
  try {
    if (mode === 'push') history.pushState(null, '', href);
    else history.replaceState(null, '', href);
    ticketLocation = page.pathname + page.search;
  } catch { /* The ticket stays playable if the browser blocks history writes. */ }
}
if (portable) {
  for (const jump of document.querySelectorAll('a[href="#machine"]')) {
    jump.addEventListener('click', (event) => {
      event.preventDefault();
      $('#machine').scrollIntoView();
      $('#btn-roll').focus({ preventScroll: true });
    });
  }
}

let selectGame: ReturnType<typeof mountShelf> | undefined;
async function openGames(game?: Game, mode: Mode = 'play', variant = false): Promise<void> {
  const { library } = await import('../playables/library.ts');
  if (document.querySelector('dialog[open]')) return;
  library({
    copyText, deck: engine.deck, settings: store.nextSettings,
    select: (chosen) => selectGame?.(chosen),
    find: (id) => {
      const verb = engine.deck.verbs.find((v) => v.id === id);
      openFinder('verb', { verb });
    },
    close: () => {
      const page = address();
      if (!page.searchParams.has('play')) return;
      page.searchParams.delete('play');
      page.searchParams.delete('variant');
      visit(page, 'replace');
    },
  }, game, mode, variant);
}
function browseGames(game?: Game, mode?: Mode, variant = false): void {
  void openGames(game, mode, variant).catch(() => toast('Could not load the games. Try again.'));
}
$('#btn-games').addEventListener('click', () => browseGames());

// A visitor who turned sound on last time still hears nothing until they touch the page: that is what browsers allow,
// and it keeps the first visit quiet. The first gesture gives permission.
window.addEventListener('pointerdown', () => setMuted(store.muted), { once: true, capture: true });
window.addEventListener('keydown', () => setMuted(store.muted), { once: true, capture: true });

const pitchEl = $('#pitch');
const cabinet = $('#cabinet');
const noticeEl = $('#notice');
const toastEl = $('#toast');
const rollBtn = $<HTMLButtonElement>('#btn-roll');
const copyBtn = $<HTMLButtonElement>('#btn-copy');
const promptBtn = $<HTMLButtonElement>('#btn-prompt');
const shareBtn = $<HTMLButtonElement>('#btn-share');
const saveBtn = $<HTMLButtonElement>('#btn-save');
const pipsEl = $('#pips');
const bannerEl = $('#banner');
const heardEl = $('#heard');
const marqueeIdea = $('#marquee-idea');
const leverEl = $<HTMLButtonElement>('#lever');
const soundBtn = $<HTMLButtonElement>('#btn-sound');
const confettiCanvas = $<HTMLCanvasElement>('#confetti');
const homeTitle = 'Games You Will Never Finish Building — vibe coding game ideas';

/** The machine says the idea's name on its marquee. Blank while the reels turn, lit when they stop. */
function sayTitle(title: string, lit: boolean): void {
  marqueeIdea.textContent = title;
  marqueeIdea.classList.remove('is-lit');
  if (lit) { void marqueeIdea.offsetWidth; marqueeIdea.classList.add('is-lit'); }
}

const chaos = $<HTMLSelectElement>('#chaos');
const again = $<HTMLButtonElement>('#again');
const mutate = $<HTMLButtonElement>('#mutate');
const turbo = $<HTMLButtonElement>('#turbo');
const speech = $('#quip');
let turn = 0;
let quip: typeof import('../core/operator.ts').quip | undefined;
function comment(): void {
  const idea = store.idea;
  const pitch = current;
  if (!idea || !pitch) return;
  if (quip) {
    speech.textContent = quip(idea, pitch.rarity, turn);
    return;
  }
  const line = turn;
  speech.textContent = '';
  void import('../core/operator.ts').then((operator) => {
    quip = operator.quip;
    if (current === pitch && turn === line && !speech.textContent) comment();
  }).catch(() => undefined);
}

$('#operator').addEventListener('click', () => {
  if (busy) return;
  if (!store.idea) { openFinder(); return; }
  turn++;
  comment();
  blip();
});

let coins = 0;
$('#coin').addEventListener('click', () => {
  if (busy) return;
  const lines = ['Free play. Keep your money.', 'That was my lunch slot.', 'Fine. Have some confetti.'];
  speech.textContent = lines[coins++ % lines.length];
  if (coins % 3) chime();
  else { confetti(confettiCanvas, 65); fanfare(); }
});
chaos.addEventListener('change', () => {
  store.set('weirdness', chaos.value as typeof store.settings.weirdness);
  updateAddress('replace');
  cabinet.dataset.chaos = chaos.value;
  holdClick(true);
  noticeEl.hidden = true;
  speech.textContent = ['Next roll: keep it simple.', 'Next roll: surprise me.', 'Next roll: absolutely no chill.'][chaos.selectedIndex];
});

let focusSlot: SlotName = 'verb';
let current: Pitch | null = null;
let ticketLocation = '';
let seq = 0;
let busy = false;
/** True while the spin on screen is a roll. A tray ticket's spin is not, and Roll skips them and rolls. */
let rollSpin = false;

const reelOff: OffFn = (slot, card) => slot === 'spice' && (store.idea ? !card : !engine.jamOn(store.settings));

// Keep the card printed on the idle machine and the one selected by a tap in sync.
function sampleCard(slot: SlotName) {
  const pinned = slot === 'spice' && engine.jamPin(store.settings);
  if (pinned) return pinned;
  const card = example[slot];
  if (card && !store.banned.has(`${slot}:${card.id}`)) return card;
  return engine.active[slot].find((item) => !store.banned.has(`${slot}:${item.id}`)) ?? null;
}

// Play juice: every reel that lands thuds, rocks the cabinet and kicks its own window, so a roll is felt in the machine
// and not only heard. Reduced motion keeps the sound and drops the motion.
let tiltTimer = 0;
function tiltCabinet(): void {
  if (reducedMotion()) return;
  window.clearTimeout(tiltTimer);
  cabinet.classList.remove('is-tilted');
  void cabinet.offsetWidth; // let the rock start over on the next landing
  cabinet.classList.add('is-tilted');
  tiltTimer = window.setTimeout(() => cabinet.classList.remove('is-tilted'), 480);
}
function thudReel(slot: ReelSlot): void {
  thud();
  tiltCabinet();
  if (reducedMotion()) return;
  const li = cabinet.querySelector<HTMLElement>(`.reel[data-slot="${slot}"]`);
  if (!li) return;
  li.classList.remove('is-just-stopped');
  void li.offsetWidth;
  li.classList.add('is-just-stopped');
  window.setTimeout(() => li.classList.remove('is-just-stopped'), 340);
}

// Eight reels: the five idea reels, the Art reel and the genre pair. A tap holds one. A long press opens a card's sheet,
// Tune for the Art reel, or the list for a genre reel, where a vibe or a mechanic can be picked by name.
const reels = new Reels($('#window'), engine, {
  hold: (slot) => {
    if (busy) return;
    if (!store.idea && isIdeaSlot(slot)) { openFinder(slot); return; }
    if (isIdeaSlot(slot)) { store.toggleHold(slot); holdClick(!!store.held[slot]); } else { store.toggleLookHold(slot); holdClick(store.lookHeld[slot]); }
    haptic(8);
    void render({ animate: false });
  },
  more: (slot) => { if (isIdeaSlot(slot)) openCardSheet(slot); else if (isGenreSlot(slot)) openGenreList(slot); else openTune(); },
  choose: (slot) => openGenreList(slot),
  focus: (slot) => { if (isIdeaSlot(slot)) focusSlot = slot; },
  started: () => undefined,
  stopped: (slot) => { pips.get(slot)?.classList.add('is-on'); thudReel(slot); },
});

/** The marquee's pips, one for each reel: dark while it turns, lit when it has stopped. */
const pips = new Map<ReelSlot, HTMLElement>([...pipsEl.querySelectorAll<HTMLElement>('i[data-slot]')].map((i) => [i.dataset.slot as ReelSlot, i]));
function setPips(moving: readonly ReelSlot[]): void {
  for (const [slot, i] of pips) i.classList.toggle('is-on', !moving.includes(slot));
}

const jam = new Jam($('#jam'), () => {
  toast("Time's up. Take a breather.");
  haptic(40);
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
    (document.querySelector('dialog[open]') ?? document.body).append(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  }
}

const beaconBase = (t: 'copy' | 'share' | 'post') => ({
  t, c: store.code ?? '', s: store.settings.scope, w: store.settings.weirdness, g: store.settings.goal, st: store.settings.stack,
});

function updateAddress(mode: 'push' | 'replace'): void {
  const code = store.code;
  if (!code) return;
  const current = address();
  const dare = mode === 'replace' ? parseDare(current.searchParams) : null;
  const next = BASE_PATH + addressForIdea(code, dare) + (mode === 'replace' ? current.hash : '');
  if (next === current.pathname + current.search + current.hash) return;
  visit(new URL(next, current), mode);
}

// ---- rendering --------------------------------------------------------------------------------------------

interface RenderOpts { candidates?: RolledIdea[]; animate: boolean; celebrate?: boolean; /** The spin is a roll (Roll or a remix chip). Only a roll's spin turns the Roll key into Stop. */ roll?: boolean }

const WAITING = 'Printing your next project…';
// One local book for the entire session, also in the service worker's offline cache.
// The cabinet and Playables can start before the ticket copy has been unpacked.
let makePitch: typeof import('../core/pitch.ts').makePitch | undefined;
async function preparePrinter(): Promise<void> {
  makePitch = (await import('../core/pitch.ts')).makePitch;
}

let sceneModule: typeof import('./preview.ts') | undefined;
function lightScene(): void {
  const idea = store.idea;
  const code = store.code;
  const host = pitchEl.querySelector<HTMLElement>('.scene');
  if (!host || !idea || !code) return;
  if (sceneModule) sceneModule.preview(host, idea, code);
  else void import('./preview.ts').then((module) => {
    sceneModule = module;
    if (host.isConnected) module.preview(host, idea, code);
  }).catch(() => { host.hidden = true; });
}

async function render(opts: RenderOpts): Promise<void> {
  const idea = store.idea;
  const s = store.settings;
  const token = ++seq;
  if (!opts.roll) delete cabinet.dataset.mode;
  syncSound();
  renderNotice(noticeEl, store.notice, store, (slot) => { store.release(slot); void render({ animate: false }); }, () => { store.notice = null; void render({ animate: false }); });
  renderControls();
  const looks = looksOf(s);
  const held: Record<ReelSlot, boolean> = { ...store.held, ...store.lookHeld };
  const cards: Record<ReelSlot, ReelCard | null | undefined> = { ...(idea ?? example), ...looks };
  if (!idea) for (const slot of SLOTS) cards[slot] = sampleCard(slot);
  reels.syncHeld(held, cards, reelOff, !idea);
  syncSave();
  $('#machine').classList.toggle('is-idle', !idea);
  $('.reel-help').textContent = idea ? 'Tap to lock · Hold for options' : 'Tap a reel to choose';
  $('#operator').title = idea ? 'Ask the operator for another comment' : 'Find an idea';
  if (!idea) {
    current = null;
    selectGame ??= mountShelf($('#playables'), browseGames);
    busy = rollSpin = false;
    sceneModule?.stopPreview();
    endShow();
    cabinet.classList.remove('is-spinning', 'is-landed');
    cabinet.dataset.rarity = 'Common';
    setPips([]);
    sayTitle('', false);
    heardEl.textContent = '';
    pitchEl.replaceChildren();
    delete pitchEl.dataset.state;
    pitchEl.style.removeProperty('--hold');
    pitchEl.setAttribute('aria-busy', 'false');
    copyBtn.disabled = shareBtn.disabled = promptBtn.disabled = true;
    document.title = homeTitle;
    speech.textContent = 'Pick a reel or roll an idea!';
    renderControls();
    await reels.show(cards, [], false, reelOff);
    if (!makePitch) void preparePrinter().catch(() => undefined);
    return;
  }

  if (!makePitch) {
    copyBtn.disabled = shareBtn.disabled = promptBtn.disabled = true;
    renderWaiting(pitchEl, WAITING);
    try { await preparePrinter(); }
    catch {
      if (token !== seq) return;
      pitchEl.setAttribute('aria-busy', 'false');
      pitchEl.replaceChildren(el('p', { class: 'pitch__wait' }, 'The ticket book didn’t load. ',
        el('button', { type: 'button', class: 'key', onclick: () => void render({ animate: false }) }, 'Try again')));
      return;
    }
    if (token !== seq) return;
  }
  const pitch = makePitch!(engine, idea, s);
  current = pitch;

  const spinIdeas = !!opts.animate && store.changed.length > 0;
  const spinLooks = !!opts.animate && store.lookChanged.length > 0;
  const moving: ReelSlot[] = [...(spinIdeas ? store.changed : []), ...(spinLooks ? store.lookChanged : [])];
  if (opts.candidates?.length && spinIdeas) {
    for (const slot of [...SLOTS, ...LOOK_SLOTS]) {
      if (!held[slot] && !moving.includes(slot)) moving.push(slot);
    }
  }
  busy = spinIdeas || spinLooks;
  rollSpin = busy && !!opts.roll;
  // The idea is explained only once every reel has stopped. While one turns the ticket is a blank, and Copy and Share wait. Under
  // Reduced motion the reels do not turn, so the ticket is there at once.
  const gated = busy && !reducedMotion();
  copyBtn.disabled = gated;
  promptBtn.disabled = gated;
  shareBtn.disabled = gated;
  sceneModule?.stopPreview();
  if (gated) speech.textContent = cabinet.dataset.mode === 'turbo' ? 'Picking the best of ten…'
    : cabinet.dataset.mode === 'mutate' ? 'Just one little mutation…' : 'Consulting the scope creep…';
  const printing = pitchEl.dataset.state === 'waiting';
  if (gated) renderWaiting(pitchEl, WAITING);
  else renderPitch(pitchEl, store, pitch, { print: printing });
  document.title = gated ? 'Rolling · Games You Will Never Finish Building' : `${pitch.title} · Games You Will Never Finish Building`;
  const rolled = busy;
  sayTitle(spinIdeas ? '' : gated ? '' : pitch.title, false);
  setPips(gated ? moving : []);
  if (busy) { endShow(); cabinet.classList.remove('is-landed'); }
  cabinet.classList.toggle('is-spinning', busy);
  renderControls();
  await reels.show(cards, moving, busy, reelOff, opts.candidates, (round, total) => {
    speech.textContent = `TURBO  ${String(round).padStart(2, '0')} / ${total}`;
  });
  if (token !== seq) return;
  busy = false;
  cabinet.classList.remove('is-spinning');
  setPips([]);
  if (gated) renderPitch(pitchEl, store, pitch, { print: true });
  lightScene();
  if (rolled) turn++;
  if (rolled && !reducedMotion()) {
    const key = $('#face');
    key.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-4px) scale(1.09)' }, { transform: 'translateY(0)' }], { duration: 300, easing: 'steps(6)' });
  }
  comment();
  // A roll that dealt something points at the ticket whether or not it was animated: with Reduced motion there is no gate, but the
  // ticket still prints under the machine, and a visitor on a short phone would otherwise never be shown the idea they just asked for.
  if (opts.roll && rolled && !pointedAtTicket) pointAtTicket();
  document.title = `${pitch.title} · Games You Will Never Finish Building`;
  sayTitle(pitch.title, spinIdeas);
  copyBtn.disabled = false;
  shareBtn.disabled = false;
  promptBtn.disabled = false;
  renderControls();

  cabinet.dataset.rarity = pitch.rarity;
  if (rolled) {
    heardEl.textContent = `${readoutSentence(idea)}. Art: ${looks.art.name}. Genre: ${pairSentence(s.vibe, s.mechanic)}. ${spinIdeas ? `${pitch.rarity} combo.` : ''}`.trim();
    landed();
  }
  if (opts.celebrate && spinIdeas) playShow(pitch.rarity);
}

/**
 * On a phone the ticket prints under the machine, out of sight. The first roll of a visit scrolls it into view once, so the visitor learns
 * where the idea is. Later rolls leave the page where it is, so a visitor who rolls again and again keeps the Roll key under the thumb.
 */
let pointedAtTicket = false;
function pointAtTicket(): void {
  pointedAtTicket = true;
  if (pitchEl.getBoundingClientRect().top < window.innerHeight * 0.8) return; // beside the machine, or already in view
  // The move is smooth because a jump would lose the cabinet; a visitor who asked for less motion gets it at once.
  pitchEl.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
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

/** The Roll key and the lever. While the reels spin, both stop them. */
function renderControls(): void {
  const n = store.unlockedCount + store.lookUnlockedCount;
  const shared = store.origin.kind === 'shared';
  const label = busy ? 'Stop' : n === 0 ? 'Unlock a card' : shared ? 'Roll yours' : 'Roll idea';
  $('#roll-label').textContent = label;
  rollBtn.disabled = n === 0 && !busy;
  leverEl.disabled = rollBtn.disabled;
  again.disabled = rollBtn.disabled;
  again.textContent = busy ? 'Stop' : n === 0 ? 'All locked' : 'Roll again';
  chaos.value = store.settings.weirdness;
  cabinet.dataset.chaos = chaos.value;
  chaos.disabled = busy;
  $<HTMLButtonElement>('#btn-find').disabled = busy;
  saveBtn.disabled = busy || !store.code;
  mutate.disabled = !store.idea || busy || n === 0;
  turbo.disabled = busy || store.unlockedCount === 0;
  rollBtn.setAttribute('aria-label', busy ? 'Stop the reels now.' : n === 0 ? 'Every card is locked. Unlock one to roll.' : `Roll ${n} unlocked card${n === 1 ? '' : 's'}.`);
}

function syncSave(): void {
  saveBtn.disabled = !store.code;
  saveBtn.setAttribute('aria-pressed', String(store.isBookmarked));
}

function syncSound(): void {
  soundBtn.setAttribute('aria-pressed', String(!store.muted));
  soundBtn.setAttribute('aria-label', store.muted ? 'Sound is off. Turn on.' : 'Sound is on. Turn off.');
  setIcon(soundBtn, store.muted ? 'mute' : 'sound');
}

// ---- actions ------------------------------------------------------------------------------------------------

again.addEventListener('click', () => {
  if (keyRepeating) return;
  doRoll();
  (store.notice ? noticeEl : pitchEl).scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' });
});
mutate.addEventListener('click', () => doRoll('mutate'));
turbo.addEventListener('click', () => doRoll('turbo'));

function doRoll(mode: 'normal' | 'mutate' | 'turbo' = 'normal'): void {
  // While a roll spins, the Roll key is a Stop key: it shows the result now and deals nothing new. Any other spin (a
  // ticket you looked at again) is only finished, and the roll goes ahead.
  if (busy && rollSpin) { reels.stop(); return; }
  if (busy) reels.settle();
  cabinet.dataset.mode = mode;
  if (mode !== 'normal') { blip(); haptic(12); }
  const candidates: RolledIdea[] = [];
  const ok = mode === 'turbo' ? store.overdrive(candidates) : mode === 'mutate' ? store.mutate() : store.rollAll();
  if (ok) showTicketAddress();
  void render({ animate: ok, celebrate: ok, roll: true, candidates });
}

function showSheet(open: (sheets: typeof import('./sheets.ts')) => void): void {
  void import('./sheets.ts').then((sheets) => {
    if (!document.querySelector('dialog[open]')) open(sheets);
  }).catch(() => toast('Could not open this menu. Try again.'));
}

function openFinder(slot?: SlotName, initial?: Locks): void {
  if (busy) return;
  const code = store.code;
  void import('./finder.ts').then(({ finderSheet }) => {
    if (busy || store.code !== code || document.querySelector('dialog[open]')) return;
    const filters = initial ?? store.locks();
    if (slot && !store.idea && initial === undefined) {
      const card = sampleCard(slot);
      if (card && !store.banned.has(`${slot}:${card.id}`)) Object.assign(filters, { [slot]: card });
    }
    finderSheet(store, filters, slot, (idea: Idea, locks: Locks) => {
      if (!store.dealChoice(idea, locks)) return false;
      blip();
      showTicketAddress();
      cabinet.dataset.mode = 'normal';
      void render({ animate: true, roll: true }).then(() => { if (!busy) pointAtTicket(); });
      return true;
    });
  }).catch(() => toast('Could not open the idea finder. Try again.'));
}

function openCardSheet(slot: SlotName): void {
  if (!store.idea) { openFinder(slot); return; }
  const code = store.code;
  showSheet(({ cardSheet }) => {
    if (store.code === code) cardSheet(store, slot, () => { toast('Banned. Allow it again in Tune.'); void render({ animate: false }); }, () => openFinder(slot));
  });
}

async function openKit(pitch: Pitch, failed = false): Promise<void> {
  const idea = store.idea;
  if (!idea || current !== pitch) return;
  const settings = store.settings;
  try {
    const { promptSheet } = await import('./prompt-sheet.ts');
    if (current === pitch && !document.querySelector('dialog[open]')) {
      promptSheet(pitch.prompt, { failed, kit: { idea, pitch, settings }, copy: copyText, storage });
    }
  } catch {
    toast('Could not load the prompt kit. Try again.');
  }
}

let copyTimer = 0;
async function copyPrompt(): Promise<void> {
  if (!current || busy) return;
  const pitch = current;
  const ok = await copyText(pitch.prompt);
  toast(ok ? 'Build prompt copied.' : 'Could not copy. Select the prompt and copy it by hand.');
  if (!ok) void openKit(pitch, true);
  if (ok) {
    blip();
    haptic(12);
    beacon(beaconBase('copy'));
    const label = $('span', copyBtn);
    window.clearTimeout(copyTimer);
    label.textContent = 'Copied';
    copyTimer = window.setTimeout(() => { label.textContent = 'Copy build prompt'; }, 1600);
  }
}

/** Show the prompt: the build brief the Copy key puts on the clipboard, so a visitor can read it or take it by hand. */
function showPrompt(): void {
  if (!current || busy) return;
  blip();
  void openKit(current);
}

function addressForIdea(code: string, dare?: ReturnType<typeof parseDare>): string {
  return ideaPath(code, ticketSettings(store.settings), dare);
}

function showTicketAddress(): void {
  updateAddress('push');
  $('#dare').hidden = true;
}

function openShare(): void {
  const idea = store.idea;
  if (!idea || !current || busy) return;
  const pitch = current;
  const settings = store.settings;
  showSheet(({ shareIdeaSheet }) => {
    if (current !== pitch) return;
    shareIdeaSheet(engine, idea, pitch, settings, {
      copyText, toast,
      onShare: () => beacon(beaconBase('share')),
      startJam: (minutes) => jam.start(minutes, pitch.code),
    });
  });
}

/** The list behind a genre reel. It loads only now, so the first page does not pay for it. A choice is held, so Roll keeps it; Any hands the reel back to the machine. */
function openGenreList(slot: 'vibe' | 'mechanic'): void {
  void import('./genresheet.ts').then((m) => {
    const [kind, other] = slot === 'vibe' ? ['vibe', store.settings.mechanic] as const : ['mechanic', store.settings.vibe] as const;
    m.genreSheet(kind, engine.deck.market, store.settings[slot], other, (id) => {
      if (id === 'any') store.releaseLook(slot); else store.chooseLook(slot, id);
      updateAddress('replace');
      blip();
      haptic(8);
      void render({ animate: false });
    });
  }).catch(() => {
    toast('Could not load the list. Reload the page.');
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
function pullLever(): void {
  leverPull(); haptic(15);
  leverEl.classList.add('is-ratcheting');
  window.setTimeout(() => leverEl.classList.remove('is-ratcheting'), 340);
  doRoll();
}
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
promptBtn.addEventListener('click', showPrompt);
shareBtn.addEventListener('click', openShare);
saveBtn.addEventListener('click', () => {
  if (busy || !store.toggleBookmark()) return;
  blip();
  haptic(12);
  toast(store.isBookmarked ? 'Idea saved.' : 'Idea removed from saved.');
  syncSave();
});
function openTune(): void {
  showSheet(({ tuneSheet }) => tuneSheet(store, engine, () => {
    updateAddress('replace');
    void render({ animate: store.changed.length > 0 && store.changed.length < 5 });
  }));
}

function openRecent(i: number): void {
  if (!store.viewRoll(i)) return;
  showTicketAddress();
  void render({ animate: true });
}

$('#btn-tune').addEventListener('click', openTune);
$('#btn-find').addEventListener('click', () => openFinder());
$('#btn-saved').addEventListener('click', () => {
  void import('./saved.ts').then(({ savedSheet }) => {
    if (document.querySelector('dialog[open]')) return;
    savedSheet(store, {
      storage, roll: openRecent,
      bookmark: (ticket) => {
        if (!store.openBookmark(ticket)) return;
        showTicketAddress();
        void render({ animate: true });
      },
    });
  }).catch(() => toast('Could not open saved ideas. Try again.'));
});
soundBtn.addEventListener('click', () => { store.setMuted(!store.muted); setMuted(store.muted); syncSound(); blip(); });

pitchEl.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-remix]');
  if (!b || busy) return;
  const tw = engine.get('twist', b.dataset.remix!);
  if (!tw) return;
  const ok = store.remix(tw as never);
  if (ok) { cabinet.dataset.mode = 'mutate'; blip(); showTicketAddress(); }
  void render({ animate: ok, celebrate: false, roll: true });
});

// Keys: Space or Enter roll, 1-5 lock a card, 6 locks the art style, 7 the vibe, 8 the mechanic, [ and ] step through recent rolls, P save, C copy, V show the prompt, S share, B ban the card under the pointer.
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
      if (!store.idea && a.slot < SLOTS.length) { openFinder(SLOTS[a.slot]); break; }
      if (a.slot < SLOTS.length) store.toggleHold(SLOTS[a.slot]); else store.toggleLookHold(LOOK_SLOTS[a.slot - SLOTS.length]);
      void render({ animate: false });
      break;
    case 'step': if (store.view >= 0 && !busy) openRecent(store.view + a.by); break;
    case 'save': saveBtn.click(); break;
    case 'copy': void copyPrompt(); break;
    case 'prompt': showPrompt(); break;
    case 'share': if (!busy) openShare(); break;
    case 'ban':
      if (!busy && store.idea?.[focusSlot]) {
        toast(`Banned ${store.idea[focusSlot]!.name}. Allow it again in Tune.`);
        store.ban(focusSlot);
        void render({ animate: false });
      }
      break;
  }
});

// Another tab saved. Take in its bans, bookmarks and settings, so this tab's next save does not write them away.
window.addEventListener('storage', (e) => {
  if (e.storageArea !== storage || (e.key !== null && e.key !== STORE_KEY)) return;
  if (!store.syncFromStorage()) return;
  setMuted(store.muted);
  if (busy) syncSound(); else void render({ animate: false });
});

// ---- boot ----------------------------------------------------------------------------------------------------

function showDare(code: string, limit: NonNullable<ReturnType<typeof parseDare>>): void {
  const minutes = Math.min(scopeMinutes(limit === '1h' ? 'hour' : 'weekend'), jamLength(store.settings, store.idea?.spice));
  const dare = $('#dare');
  dare.hidden = false;
  dare.replaceChildren(
    el('span', {}, 'Someone dared you: build this. '),
    el('button', { class: 'key', type: 'button', style: 'margin-left:8px;min-height:44px', onclick: () => { jam.start(minutes, code); toast('Jam started.'); } }, icon('timer', 20), minutes === 60 ? 'Start 1-hour jam' : `Start ${jamLengthLabel(minutes)} jam`),
  );
}

async function boot(): Promise<void> {
  const page = address();
  ticketLocation = page.pathname + page.search;
  store.clearTicket();
  $('#dare').hidden = true;
  const q = page.searchParams;
  const pathname = page.pathname.replace(/\/+$/, '');
  const path = pathname.startsWith(`${BASE_PATH}/`) ? pathname.slice(BASE_PATH.length) : '/';
  const idMatch = /^\/i\/([A-Za-z0-9-]+)$/.exec(path);
  if (idMatch) {
    // The link's settings shape this visit's rolls. They are not saved: the visitor's own settings stay as they were.
    const decoded = engine.decode(idMatch[1]);
    if (!decoded.ok) toast(decoded.error);
    else {
      store.applyLink({ ...ticketSettings(DEFAULT_SETTINGS), ...parseSettings(q) });
      store.loadCode(idMatch[1]);
      const dare = parseDare(q);
      if (dare && store.code) showDare(store.code, dare);
    }
  } else if (path === '/weekly') {
    store.openWeekly(utcDate());
  } else store.openingLooks();
  await render({ animate: false });
  const game = gameById(q.get('play'));
  if (game) browseGames(game, 'play', q.get('variant') === '1');
}

window.addEventListener('popstate', () => {
  const page = address();
  if (ticketLocation === page.pathname + page.search) return;
  document.querySelector<HTMLDialogElement>('dialog[open]')?.close();
  void boot();
});

// Register the offline copy once the page has loaded.
if ('serviceWorker' in navigator && import.meta.env.PROD && !portable) {
  // The canonical cabinet address has no trailing slash. The default worker scope would miss it.
  const register = (): void => { navigator.serviceWorker.register(`${BASE_PATH}/sw.js`, { scope: BASE_PATH }).catch(() => undefined); };
  if (document.readyState === 'complete') register(); else window.addEventListener('load', register, { once: true });
}

boot().catch((err) => {
  console.error(err);
  toast('The deck did not load. Reload the page.');
});

document.addEventListener('visibilitychange', () => {
  document.documentElement.classList.toggle('is-hidden', document.hidden); // the bulbs stop while nobody is looking
});
