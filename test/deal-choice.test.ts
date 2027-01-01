import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mechanicFits } from '../src/core/affinity.ts';
import { findIdeas } from '../src/core/finder.ts';
import { rngFromString } from '../src/core/rng.ts';
import { TRAY_SIZE } from '../src/core/rolls.ts';
import { ideaPath, parseSettings } from '../src/core/share.ts';
import { STORE_KEY, Store } from '../src/core/state.ts';
import type { StorageLike } from '../src/core/state.ts';
import { SLOTS } from '../src/core/types.ts';
import type { Idea, Locks, Settings } from '../src/core/types.ts';
import { deck, engine } from './helpers.ts';

const stack = deck.verbs.find((card) => card.id === 'stack')!;
const bakery = deck.worlds.find((card) => card.id === 'night_bakery')!;
const noWords = deck.spices.find((card) => card.id === 'no_words')!;
const oldCode = 'STTI-FLSN-MO';

function memory(): StorageLike {
  const saved = new Map<string, string>();
  return { getItem: (key) => saved.get(key) ?? null, setItem: (key, value) => void saved.set(key, value) };
}

function makeStore(seed: string, storage?: StorageLike): Store {
  return new Store(engine, { storage, rng: rngFromString(seed), lookRng: rngFromString(seed + ':look') });
}

function browse(store: Store, filters: Locks = {}): Idea[] {
  const settings = store.nextSettings;
  return findIdeas(engine, settings, filters, {
    banned: store.banned,
    mechanic: store.lookHeld.mechanic ? settings.mechanic : undefined,
    seed: 'deal-choice',
  });
}

test('choosing a suggestion deals its exact cards and the next roll keeps only the selected filters', () => {
  const store = makeStore('filtered-roll');
  for (let i = 0; i < TRAY_SIZE; i++) assert.ok(store.rollAll());
  store.toggleHold('pressure');
  const oldTray = store.rolls.slice();
  const oldSpices = store.recent.spice.slice();
  const filters = { verb: stack, world: bakery, spice: null };
  const [picked] = browse(store, filters);
  assert.ok(picked);
  const code = engine.encode(picked);

  assert.ok(store.dealChoice(picked, filters));
  assert.equal(store.code, code);
  for (const slot of SLOTS) assert.equal(store.idea?.[slot], picked[slot], slot);
  assert.equal(store.idea?.rarity, engine.analyze(picked).rarity);
  assert.equal(store.origin.kind, 'roll');
  assert.equal(store.view, TRAY_SIZE - 1);
  assert.deepEqual(store.rolls.map((ticket) => ticket.code), [...oldTray.slice(1).map((ticket) => ticket.code), code]);
  assert.deepEqual(store.locks(), filters);
  assert.equal(store.unlockedCount, 2);
  assert.equal(store.recent.codes[0], code);
  assert.equal(store.recent.openings[0], picked.verb.code + picked.twist.code);
  assert.deepEqual(store.recent.spice, oldSpices);

  assert.ok(store.rollAll());
  assert.deepEqual(store.locks(), filters);
  assert.notEqual(store.code, code);
});

test('the finder distinguishes a chosen Jam rule from a Tune pin and the off setting', () => {
  const store = makeStore('jam-choice');
  const chosen = { verb: stack, spice: noWords };
  const [filtered] = browse(store, chosen);
  assert.ok(filtered && store.dealChoice(filtered, chosen));
  assert.deepEqual(store.locks(), chosen);
  assert.ok(store.rollAll());
  assert.equal(store.idea?.spice, noWords);

  store.set('spice', false);
  store.set('jamRule', noWords.id);
  const filters = { verb: stack };
  const [pinned] = browse(store, filters);
  assert.ok(pinned && store.dealChoice(pinned, filters));
  assert.deepEqual(store.locks(), filters);
  assert.equal(store.idea?.spice, noWords);
  assert.ok(store.rollAll());
  assert.equal(store.idea?.spice, noWords);

  store.set('jamRule', 'none');
  const previous = store.code;
  assert.equal(store.dealChoice(pinned, filters), false);
  assert.equal(store.code, previous);
  const [plain] = browse(store, filters);
  assert.ok(plain && store.dealChoice(plain, filters));
  assert.equal(store.idea?.spice, null);
  assert.deepEqual(store.locks(), filters);
  assert.ok(store.rollAll());
  assert.equal(store.idea?.spice, null);
});

test('stale suggestions cannot replace the ticket after another tab changes bans, input or held Genre', () => {
  const storage = memory();
  const store = makeStore('finder-tab', storage);
  const other = makeStore('tune-tab', storage);
  assert.ok(store.rollAll());
  store.toggleHold('world');
  const filters = { verb: deck.verbs.find((card) => card.id === 'shoot')! };
  const [picked] = browse(store, filters);
  assert.ok(picked);
  const code = engine.encode(picked);
  assert.equal(other.loadCode(code), null);
  assert.ok(engine.valid(picked, store.nextSettings));

  const checkRefusal = () => {
    const snapshot = () => ({ code: store.code, settings: store.settings, locks: store.locks(),
      tray: store.rolls, view: store.view, recent: store.recent, saved: storage.getItem(STORE_KEY) });
    const before = structuredClone(snapshot());
    assert.equal(store.dealChoice(picked, filters), false);
    assert.deepEqual(snapshot(), before);
  };
  const ban = 'world:' + picked.world.id;
  other.ban('world');
  assert.ok(store.syncFromStorage());
  assert.ok(store.banned.has(ban));
  checkRefusal();
  const [replacement] = browse(store, filters);
  assert.ok(replacement && store.dealChoice(replacement, filters));
  assert.notEqual(store.idea?.world, picked.world);
  assert.ok(store.rollAll());
  assert.notEqual(store.idea?.world, picked.world);

  other.unban(ban);
  other.set('input', 'onebutton');
  assert.ok(store.syncFromStorage());
  assert.ok(!engine.valid(picked, store.nextSettings));
  checkRefusal();

  other.set('input', 'any');
  other.chooseLook('mechanic', 'puzzle');
  assert.ok(store.syncFromStorage());
  assert.ok(engine.valid(picked, store.nextSettings));
  assert.ok(!mechanicFits(picked, store.nextSettings.mechanic));
  checkRefusal();
});

test('a newly chosen ticket uses the active Tune settings after a tab sync', () => {
  const storage = memory();
  const store = makeStore('displayed-ticket', storage);
  store.chooseLook('art', 'pixel');
  store.chooseLook('mechanic', 'puzzle');
  assert.ok(store.rollAll());

  const other = makeStore('new-tune-settings', storage);
  other.chooseLook('art', 'clay');
  other.chooseLook('mechanic', 'td');
  other.set('input', 'touch');
  other.set('view', 'top');
  other.set('weirdness', 'grounded');
  assert.ok(store.syncFromStorage());
  assert.equal(store.settings.art, 'pixel', 'the earlier ticket still has its own look');
  assert.equal(store.settings.mechanic, 'puzzle');
  const defend = deck.verbs.find((card) => card.id === 'defend')!;
  const filters = { verb: defend };
  const [picked] = browse(store, filters);
  assert.ok(picked && store.dealChoice(picked, filters));
  const { art, mechanic, view, input, weirdness } = store.rolls.at(-1)!.settings;
  assert.deepEqual({ art, mechanic, view, input, weirdness }, {
    art: 'clay', mechanic: 'td', view: 'top', input: 'touch', weirdness: 'grounded',
  });
  assert.ok(mechanicFits(picked, mechanic, view));
  assert.ok(store.rollAll());
  assert.ok(store.idea && engine.valid(store.idea, store.settings));
  assert.ok(mechanicFits(store.idea, 'td', 'top'));
});

test('a chosen ticket uses link settings for the visit and preserves the visitor’s own preferences', () => {
  const storage = memory();
  const store = makeStore('link-choice', storage);
  store.set('stack', 'godot');
  store.set('input', 'touch');
  const linkSettings = {
    stack: 'unity', input: 'onebutton', promptType: 'chat', jamRule: 'none', jamTheme: 'Night Shift', jamMinutes: 90,
  } satisfies Partial<Settings>;
  const link = new URL(ideaPath(oldCode, linkSettings), 'https://example.test');
  store.applyLink(parseSettings(link.searchParams));
  assert.equal(store.loadCode(oldCode), null);
  const filters = { verb: stack };
  const [picked] = browse(store, filters);
  assert.ok(picked && store.dealChoice(picked, filters));
  assert.ok(engine.valid(picked, store.settings));
  assert.equal(store.idea?.spice, null);
  const ticket = store.rolls.at(-1)!;
  const shared = new URL(ideaPath(ticket.code, ticket.settings), link);
  const parsed = parseSettings(shared.searchParams);
  for (const key of Object.keys(linkSettings) as (keyof typeof linkSettings)[]) {
    assert.equal(ticket.settings[key], linkSettings[key], key);
    assert.equal(parsed[key], linkSettings[key], key);
  }
  const restored = makeStore('later-visit', storage);
  restored.clearTicket();
  assert.equal(restored.settings.stack, 'godot');
  assert.equal(restored.settings.input, 'touch');
  assert.equal(restored.settings.jamRule, 'any');
});

test('chosen tickets persist alongside legacy codes and their opening history', () => {
  const storage = memory();
  storage.setItem(STORE_KEY, JSON.stringify({
    v: 2, rolls: ['DC-' + oldCode], view: 0, picks: [{ code: 'DC-' + oldCode }], recent: { codes: [oldCode] },
  }));
  const store = makeStore('legacy-choice', storage);
  assert.equal(store.code, oldCode);
  assert.deepEqual(store.recent.openings, ['STTI']);
  const filters = { world: bakery };
  const [picked] = browse(store, filters);
  assert.ok(picked && store.dealChoice(picked, filters));
  assert.ok(store.toggleBookmark());
  const code = engine.encode(picked);
  const restored = makeStore('restored-choice', storage);
  assert.equal(restored.code, code);
  assert.equal(restored.view, 1);
  assert.deepEqual(restored.rolls.map((ticket) => ticket.code), [oldCode, code]);
  assert.deepEqual(restored.rolls, store.rolls);
  assert.deepEqual(restored.bookmarks.map((ticket) => ticket.code), [code, oldCode]);
  assert.deepEqual(restored.recent, store.recent);
  assert.equal(restored.recent.openings[0], picked.verb.code + picked.twist.code);
  assert.ok(restored.recent.openings.includes('STTI'));
  assert.ok(restored.viewRoll(0));
  assert.equal(restored.code, oldCode);
});
