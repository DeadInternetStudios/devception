// Deck lint: the checks that keep shared links alive and the cards readable. Run on every deck change (CI does).
//   node scripts/lint-deck.mjs            check
//   node scripts/lint-deck.mjs --update   add new cards to data/codes.lock.json (never changes or removes an entry)
//   node scripts/lint-deck.mjs --deck f   check another deck file, for example a copy with a planted defect
//   node scripts/lint-deck.mjs --update-pairs   accept the pairings the deck now has (data/pairs.lock.json)
//
// A card's two-letter code is permanent: an idea code like DC-STTI-FLSN-MO in someone's post must keep meaning the same
// five cards. The lock file is what makes that a failing check instead of a promise.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createEngine } from '../src/core/engine.ts';
import { MECHANICS, VIBES } from '../src/core/genremix.ts';
import { TWIST_TASTE } from '../src/core/affinity.ts';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const flag = (name) => { const i = process.argv.indexOf(name); return i > -1 ? process.argv[i + 1] : undefined; };
const deckFile = flag('--deck');
const deck = deckFile ? JSON.parse(readFileSync(deckFile, 'utf8')) : read('../data/deck.json');
const lockUrl = new URL('../data/codes.lock.json', import.meta.url);
const update = process.argv.includes('--update');
const updatePairs = process.argv.includes('--update-pairs');
const pairsUrl = new URL('../data/pairs.lock.json', import.meta.url);

const engineForPairs = createEngine(deck);
const SLOT_KEYS = { verb: 'verbs', twist: 'twists', pressure: 'pressures', world: 'worlds', spice: 'spices' };
const errors = [];
const warnings = [];
const err = (m) => errors.push(m);
const words = (s) => String(s).trim().split(/\s+/).filter(Boolean).length;

// ---- cards -----------------------------------------------------------------------------------------------------------

const ids = new Set();
for (const [slot, key] of Object.entries(SLOT_KEYS)) {
  const seenId = new Set();
  const seenCode = new Set();
  for (const c of deck[key]) {
    const at = `${slot}:${c.id ?? '(no id)'}`;
    if (!/^[a-z0-9_]+$/.test(c.id ?? '')) err(`${at}: id must be lowercase letters, digits and underscores`);
    if (!/^[A-Z0-9]{2}$/.test(c.code ?? '')) err(`${at}: code "${c.code}" must be two characters from A-Z and 0-9`);
    if (seenId.has(c.id)) err(`${at}: duplicate id`);
    if (seenCode.has(c.code)) err(`${at}: code ${c.code} is used by another ${slot}`);
    seenId.add(c.id);
    seenCode.add(c.code);
    ids.add(at);
    if (!c.name || c.name.length > 28) err(`${at}: name is missing or longer than 28 characters`);
    if (!c.emoji) err(`${at}: no emoji`);
    // The deck file is the owner's and is never edited here, so a guideline miss is flagged, not failed.
    if (slot === 'verb' && words(c.phrase) > 12) warnings.push(`${at}: the phrase is ${words(c.phrase)} words, the spec's guideline is 12`);
  }
}

// ---- what a card sounds like -----------------------------------------------------------------------------------------
// A world lists the vibes it already sounds like and a verb lists the mechics it is honestly built on. The reels deal
// from those lists first, so a card with a typo in it stops steering the deal and the ticket goes back to contradicting
// itself (a library of overdue books dealt Post-apocalypse + Soulslike). So both lists are checked against the real reels.

const vibeIds = new Set(VIBES.map((v) => v.id));
const mechanicIds = new Set(MECHANICS.map((m) => m.id));
/** `what` is the reel the ids come from (a mechanic or a vibe); the card's own slot names it in the message. */
const affinity = (card, field, valid, slot, what) => {
  const at = `${slot}:${card.id}`;
  const list = card[field];
  if (!Array.isArray(list) || !list.length) { err(`${at}: ${field} must list at least one ${what} id`); return; }
  for (const id of list) if (!valid.has(id)) err(`${at}: ${field} names \"${id}\", which is not a ${what} id`);
  if (new Set(list).size !== list.length) err(`${at}: ${field} lists the same id twice`);
};
for (const v of deck.verbs) affinity(v, 'mechanics', mechanicIds, 'verb', 'mechanic');
for (const w of deck.worlds) affinity(w, 'genres', vibeIds, 'world', 'vibe');

// The twist narrows that deal: a beat clock deals Rhythm, a corpse you stand on deals a factory. Its taste map names tags,
// so a tag the deck no longer carries, or a vibe id that does not exist, would quietly stop steering.
const twistTags = new Set(deck.twists.flatMap((t) => t.tags ?? []));
for (const [tag, taste] of Object.entries(TWIST_TASTE)) {
  if (!twistTags.has(tag)) err(`affinity: tag "${tag}" is in the taste map but no twist carries it`);
  for (const id of taste.vibe) if (!vibeIds.has(id)) err(`affinity: tag "${tag}" names "${id}", which is not a vibe id`);
  for (const id of taste.mechanic) if (!mechanicIds.has(id)) err(`affinity: tag "${tag}" names "${id}", which is not a mechanic id`);
  if (!taste.vibe.length && !taste.mechanic.length) err(`affinity: tag "${tag}" steers nothing, so it should not be in the map`);
}
for (const t of deck.twists) if (!t.tags?.length) err(`twist:${t.id}: tags must list at least one tag, or the twist never narrows the genre`);

// ---- synergies and clashes -------------------------------------------------------------------------------------------

const pairKey = (a, b) => [a, b].sort().join(' + ');
/** A side is a card (`verb:stack`) or a tag the engine derives from tags, affordances, tensions and genres (`tag:cost`). */
const known = (side) => ids.has(side) || /^tag:[a-z0-9_]+$/.test(side);
const seenSyn = new Set();
for (const s of deck.synergies) {
  for (const side of [s.a, s.b]) if (!known(side)) err(`synergy ${s.a} + ${s.b}: ${side} is not a card or a tag`);
  if (!(s.bonus > 0)) err(`synergy ${s.a} + ${s.b}: bonus must be positive`);
  const named = ids.has(s.a) && ids.has(s.b); // a pair of cards explains itself to the player; a pair of tags may stay silent
  if (named && (!s.reason || s.reason.length < 20 || s.reason.length > 160)) err(`synergy ${s.a} + ${s.b}: the reason is shown to players and should be 20 to 160 characters`);
  if (!named && s.reason && s.reason.length > 160) err(`synergy ${s.a} + ${s.b}: the reason is longer than 160 characters`);
  const k = pairKey(s.a, s.b);
  if (seenSyn.has(k)) err(`synergy ${k}: listed twice`);
  seenSyn.add(k);
}
const seenClash = new Set();
for (const [a, b] of deck.clashes) {
  for (const side of [a, b]) if (!known(side)) err(`clash ${a} + ${b}: ${side} is not a card or a tag`);
  const k = pairKey(a, b);
  if (seenClash.has(k)) err(`clash ${k}: listed twice`);
  if (seenSyn.has(k)) err(`${k} is both a synergy and a clash`);
  seenClash.add(k);
}

// ---- the permanent-codes lock ----------------------------------------------------------------------------------------

const lock = existsSync(lockUrl) ? JSON.parse(readFileSync(lockUrl, 'utf8')) : {};
const next = structuredClone(lock);
for (const [slot, key] of Object.entries(SLOT_KEYS)) {
  const locked = lock[slot] ?? {};
  const byCode = Object.fromEntries(deck[key].map((c) => [c.code, c.id]));
  const byId = Object.fromEntries(deck[key].map((c) => [c.id, c.code]));
  for (const [code, id] of Object.entries(locked)) {
    if (byCode[code] !== undefined && byCode[code] !== id) err(`${slot}: code ${code} was ${id} and is now ${byCode[code]}. Codes are permanent.`);
    if (byCode[code] === undefined && byId[id] !== undefined) err(`${slot}: ${id} had code ${code} and now has ${byId[id]}. Codes are permanent.`);
    // Deleting a card breaks every shared link that has its code. Retiring keeps the card in the file and out of the rolls.
    if (byCode[code] === undefined && byId[id] === undefined) err(`${slot}: ${id} (${code}) is gone from the deck. Mark it "retired": true instead, so old links still resolve.`);
  }
  next[slot] ??= {};
  for (const c of deck[key]) {
    if (locked[c.code] === undefined) {
      if (update) next[slot][c.code] = c.id;
      else warnings.push(`${slot}: ${c.id} (${c.code}) is not in the lock yet. Run with --update before you ship.`);
    }
  }
}
if (update && !errors.length) {
  writeFileSync(lockUrl, `${JSON.stringify(next, null, 1)}\n`);
  console.log('wrote data/codes.lock.json');
}

// ---- who pairs with whom ---------------------------------------------------------------------------------------------
// A twist, pressure or spice fits a verb through its `needs`, `avoid` and friends. One deleted word in one of those lists
// quietly changes which ideas the machine deals, and nothing else in the deck notices. So the pairings are locked too: a
// card that gains or loses a verb fails the lint, named, until the owner says (--update-pairs) that it was meant.

const pairsNow = {};
for (const slot of ['twist', 'pressure', 'spice']) {
  pairsNow[slot] = {};
  for (const card of deck[SLOT_KEYS[slot]]) {
    pairsNow[slot][card.id] = deck.verbs.filter((v) => engineForPairs.fits(card, v, v.aff)).map((v) => v.id).sort();
  }
}
const pairsLocked = existsSync(pairsUrl) ? JSON.parse(readFileSync(pairsUrl, 'utf8')) : null;
if (pairsLocked) {
  for (const slot of ['twist', 'pressure', 'spice']) {
    for (const card of deck[SLOT_KEYS[slot]]) {
      const was = pairsLocked[slot]?.[card.id];
      if (!was) { warnings.push(`${slot}: ${card.name} (${card.id}) has no locked pairings yet. Run with --update-pairs before you ship.`); continue; }
      const now = pairsNow[slot][card.id];
      const gained = now.filter((v) => !was.includes(v));
      const lost = was.filter((v) => !now.includes(v));
      if ((gained.length || lost.length) && !updatePairs) {
        const name = (id) => deck.verbs.find((v) => v.id === id)?.name ?? id;
        const parts = [];
        if (gained.length) parts.push(`now pairs with ${gained.length} more verb${gained.length === 1 ? '' : 's'} (${gained.slice(0, 4).map(name).join(', ')}${gained.length > 4 ? ', ...' : ''})`);
        if (lost.length) parts.push(`no longer pairs with ${lost.length} verb${lost.length === 1 ? '' : 's'} (${lost.slice(0, 4).map(name).join(', ')}${lost.length > 4 ? ', ...' : ''})`);
        err(`${slot}: ${card.name} (${card.id}) ${parts.join(' and ')}. Check its needs, avoid and avoidTags. If that was meant, run with --update-pairs.`);
      }
    }
  }
}
if (updatePairs && !deckFile && !errors.length) {
  writeFileSync(pairsUrl, `${JSON.stringify(pairsNow, null, 1)}\n`);
  console.log('wrote data/pairs.lock.json');
} else if (!pairsLocked && !deckFile) {
  writeFileSync(pairsUrl, `${JSON.stringify(pairsNow, null, 1)}\n`);
  console.log('wrote data/pairs.lock.json (first run)');
}

for (const w of warnings) console.log(`warn  ${w}`);
for (const e of errors) console.log(`FAIL  ${e}`);
const cards = Object.values(SLOT_KEYS).reduce((n, k) => n + deck[k].length, 0);
console.log(`  ${Object.entries(SLOT_KEYS).map(([s, k]) => `${deck[k].length} ${s}s`).join(', ')}; ${deck.synergies.length} synergies, ${deck.clashes.length} clashes`);
console.log(`${errors.length ? 'FAILED' : 'ok'}: ${cards} cards; ${errors.length} errors, ${warnings.length} warnings`);
process.exit(errors.length ? 1 : 0);
