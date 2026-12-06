import { test } from 'node:test';
import assert from 'node:assert/strict';
import { engine } from './helpers.ts';
import { PICKS_MAX, STORE_KEY, Store } from '../src/core/state.ts';
import type { StorageLike } from '../src/core/state.ts';
import { TRAY_SIZE } from '../src/core/rolls.ts';
import { rngFromString } from '../src/core/rng.ts';
import { ART_IDS, VIEW_IDS } from '../src/core/art.ts';
import { STACK_IDS } from '../src/core/stacks.ts';
import { MECHANICS, VIBES } from '../src/core/genremix.ts';
import { DEFAULT_SETTINGS, SLOTS } from '../src/core/types.ts';
import type { SlotName } from '../src/core/types.ts';

/** Settings without the three look reels (Art style, Vibe, Mechanic), which a Roll turns unless they are held. */
const withoutLooks = (s: Record<string, unknown>): Record<string, unknown> => {
  const { art: _a, vibe: _v, mechanic: _m, ...rest } = s;
  return rest;
};

const memory = (): StorageLike & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
};

const DAY = 86_400_000;
const setup = (seed = 's') => {
  const clock = { t: Date.UTC(2026, 11, 3, 12, 0, 0) };
  const storage = memory();
  const make = (s = seed, opts: { storage?: StorageLike | null } = {}) =>
    new Store(engine, { storage: opts.storage === undefined ? storage : opts.storage, rng: rngFromString(s), now: () => clock.t });
  return { clock, storage, make, store: make() };
};
const ids = (s: Store) => SLOTS.map((k) => s.idea?.[k]?.id ?? 'none').join('|');
const rollN = (s: Store, n: number) => { for (let i = 0; i < n; i++) assert.equal(s.rollAll(), true); };

test('a roll fills the screen, the code decodes to the same idea, and it lands in the tray', () => {
  const { store: s } = setup();
  assert.ok(s.rollAll());
  assert.ok(s.idea && s.code);
  const d = engine.decode(s.code!);
  assert.ok(d.ok);
  assert.equal(SLOTS.map((k) => d.idea[k]?.id ?? 'none').join('|'), ids(s));
  assert.equal(s.idea!.rarity, engine.analyze(d.idea).rarity);
  assert.deepEqual(s.rolls, [s.code]);
  assert.equal(s.view, 0);
  assert.deepEqual(s.origin, { kind: 'roll' });
});

test('rolling has no limit: two hundred rolls in a row all deal, and the tray keeps the newest five', () => {
  const { store: s } = setup('unlimited');
  const dealt: string[] = [];
  for (let i = 0; i < 200; i++) {
    assert.equal(s.rollAll(), true, `roll ${i + 1}`);
    dealt.push(s.code!);
  }
  assert.equal(s.notice, null);
  assert.deepEqual(s.rolls, dealt.slice(-TRAY_SIZE));
  assert.equal(s.rolls.length, TRAY_SIZE);
  assert.equal(s.view, TRAY_SIZE - 1);
  assert.equal(s.code, dealt.at(-1));
});

test('a roll never touches the network: the store has nothing to call', () => {
  const real = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (() => { calls++; return Promise.reject(new Error('no network in a roll')); }) as typeof fetch;
  try {
    const { store: s } = setup('offline');
    rollN(s, 30);
    s.remix(s.remixes()[0]);
    assert.equal(calls, 0);
    assert.equal(s.notice, null);
  } finally { globalThis.fetch = real; }
});

test('midnight UTC empties the tray, keeps the picks, and the next roll starts a new tray', () => {
  const { clock, store: s } = setup('midnight');
  rollN(s, TRAY_SIZE);
  s.viewRoll(2);
  s.togglePick();
  const picked = s.rolls[2];
  clock.t = Date.UTC(2026, 11, 4, 0, 0, 1);
  assert.equal(s.refreshDay(), true);
  assert.equal(s.refreshDay(), false);
  assert.deepEqual(s.rolls, []);
  assert.equal(s.pick, null);
  assert.equal(s.isRoll, false);
  assert.deepEqual(s.picks, [{ day: '2026-12-03', code: picked }]);
  assert.equal(s.rollAll(), true);
  assert.equal(s.rolls.length, 1);
});

test('a page left open across midnight starts the new day on the next roll', () => {
  const { clock, store: s } = setup('open-tab');
  rollN(s, TRAY_SIZE);
  clock.t += DAY;
  assert.equal(s.rollAll(), true, 'the roll itself refreshes the day');
  assert.equal(s.day, '2026-12-04');
  assert.equal(s.rolls.length, 1);
});

test('looking at your rolls deals nothing, and the pick is one a day that you can change', () => {
  const { store: s } = setup('pick');
  rollN(s, 3);
  const seen = s.recent.codes.length;
  assert.equal(s.togglePick(), true);
  assert.equal(s.pick, 2);
  assert.ok(s.isPicked);
  assert.ok(s.viewRoll(0));
  assert.equal(s.isPicked, false);
  assert.equal(s.togglePick(), true);
  assert.equal(s.pick, 0, 'choosing another roll moves the pick');
  assert.equal(s.picks.length, 1, 'still one pick for the day');
  assert.equal(s.pickedCode, s.rolls[0]);
  assert.equal(s.togglePick(), true);
  assert.equal(s.pick, null);
  assert.equal(s.picks.length, 0);
  assert.equal(s.viewRoll(7), false);
  assert.equal(s.recent.codes.length, seen, 'nothing new was dealt');
});

test('the picked roll stays in the tray and keeps its star while newer rolls come in', () => {
  const { store: s } = setup('pick-stays');
  rollN(s, 3);
  s.viewRoll(0);
  s.togglePick();
  const picked = s.rolls[0];
  rollN(s, 40);
  assert.equal(s.rolls.length, TRAY_SIZE);
  assert.ok(s.rolls.includes(picked), 'the oldest roll is the picked one, and it did not drop out');
  assert.equal(s.pickedCode, picked);
  assert.equal(s.pick, 0);
  assert.equal(s.picks.length, 1);
  assert.equal(s.view, TRAY_SIZE - 1, 'the newest roll is on screen');
});

test('the Daily, a shared link and the Weekly are not rolls and cannot be picked', () => {
  const { store: s } = setup('free');
  s.openDaily('2026-12-03');
  assert.deepEqual(s.origin, { kind: 'daily', date: '2026-12-03', n: 1 });
  assert.equal(s.isRoll, false);
  assert.equal(s.togglePick(), false);
  s.openWeekly('2026-12-03');
  assert.deepEqual(s.origin, { kind: 'weekly', week: '2026-W49' });
  assert.equal(s.isRoll, false);
  assert.equal(s.loadCode('DC-STTI-FLSN-MO'), null);
  assert.equal(s.origin.kind, 'shared');
  assert.equal(s.togglePick(), false);
  assert.equal(s.rolls.length, 0);
});

test('a shared link to one of your own rolls is that roll', () => {
  const { store: s } = setup('own');
  rollN(s, 2);
  const mine = s.rolls[0];
  s.loadCode('DC-STTI-FLSN-MO');
  assert.equal(s.view, -1);
  assert.equal(s.loadCode(mine), null);
  assert.equal(s.view, 0);
  assert.deepEqual(s.origin, { kind: 'roll' });
  assert.equal(s.togglePick(), true);
});

test('held cards stay through every roll', () => {
  const { store: s } = setup('held');
  s.rollAll();
  const world = s.idea!.world.id;
  const verb = s.idea!.verb.id;
  s.toggleHold('world');
  s.toggleHold('verb');
  rollN(s, 30);
  for (const code of s.rolls) {
    const d = engine.decode(code);
    assert.ok(d.ok);
    assert.equal(d.idea.world.id, world);
    assert.equal(d.idea.verb.id, verb);
  }
  assert.equal(s.unlockedCount, 3);
  s.toggleHold('world');
  assert.equal(s.unlockedCount, 4);
});

test('a conflict between held cards is named, and no roll is dealt', () => {
  const { store: s } = setup('conflict');
  s.rollAll();
  const trade = engine.get('verb', 'trade')!;
  const bad = engine.active.pressure.find((p) => !engine.fits(p, trade as never, (trade as never as { aff: never[] }).aff))!;
  s.held.verb = true;
  s.held.pressure = true;
  s.idea = { ...s.idea!, verb: trade as never, pressure: bad as never };
  const tray = [...s.rolls];
  assert.equal(s.rollAll(), false);
  assert.equal(s.notice?.kind, 'conflict');
  assert.deepEqual(s.notice?.unlock, ['verb', 'pressure']);
  assert.deepEqual(s.rolls, tray);
});

test('a remix chip is a new roll, and it is there on every roll', () => {
  const { store: s } = setup('remix');
  rollN(s, 2);
  const chips = s.remixes();
  assert.ok(chips.length > 0);
  const before = s.idea!.twist.id;
  assert.ok(s.remix(chips[0]));
  assert.equal(s.rolls.length, 3);
  assert.equal(s.idea!.twist.id, chips[0].id);
  assert.notEqual(s.idea!.twist.id, before);
  rollN(s, 20);
  assert.ok(s.remixes().length > 0, 'still offered after twenty more rolls');
  assert.ok(s.remix(s.remixes()[0]));
});

test('a code loads only when every part is a known card', () => {
  const { store: s } = setup('code');
  assert.equal(s.loadCode('DC-STTI-FLSN-MO'), null);
  assert.equal(s.idea!.verb.id, 'stack');
  assert.equal(s.idea!.rarity, 'Legendary');
  assert.equal(s.origin.kind, 'shared');
  const code = s.code;
  assert.match(String(s.loadCode('DC-ZZZZ-FLSN-MO')), /No verb has the code ZZ/);
  assert.equal(s.code, code, 'a bad code changes nothing');
  assert.ok(s.loadCode('nope'));
});

test('a hand-written code that breaks a deck rule loads with a notice', () => {
  const { store: s } = setup('bad-code');
  const trade = engine.get('verb', 'trade')!;
  const bad = engine.active.pressure.find((p) => !engine.fits(p, trade as never, (trade as never as { aff: never[] }).aff))!;
  const code = engine.encode({ verb: trade, twist: engine.active.twist[0], pressure: bad, world: engine.active.world[0], spice: null } as never);
  assert.equal(s.loadCode(code), null);
  assert.equal(s.notice?.kind, 'code');
});

test('storage round trip restores the tray, the view, the pick, settings, bans and mute', () => {
  const { make, store: a, storage } = setup('persist');
  a.set('promptType', 'chat');
  a.set('stack', 'godot');
  a.chooseLook('art', 'pixel'); // chosen in Tune: held, so the rolls below keep it
  a.chooseLook('vibe', 'horror'); // chosen from the list: held too
  a.chooseLook('mechanic', 'idler');
  a.set('view', 'top');
  rollN(a, 4);
  a.viewRoll(1);
  a.togglePick();
  a.ban('twist');
  a.setMuted(true);
  const b = make('other', { storage });
  assert.equal(b.settings.promptType, 'chat');
  assert.equal(b.settings.stack, 'godot');
  assert.equal(b.settings.art, 'pixel');
  assert.equal(b.settings.view, 'top');
  assert.deepEqual(b.lookHeld, { art: true, vibe: true, mechanic: true }, 'the held art style and the held genre pair are saved too');
  assert.deepEqual([b.settings.vibe, b.settings.mechanic], ['horror', 'idler']);
  assert.deepEqual(b.rolls, a.rolls);
  assert.equal(b.view, 1);
  assert.equal(b.pick, 1);
  assert.equal(ids(b), ids(a));
  assert.deepEqual(b.picks, a.picks);
  assert.deepEqual([...b.banned], [...a.banned]);
  assert.equal(b.muted, true);
});

test("a friend's link shapes this visit and leaves the visitor's own saved settings alone", () => {
  const { make, storage } = setup('link-settings');
  const mine = make('mine');
  mine.set('stack', 'godot');
  mine.set('input', 'touch');
  const saved = (): { settings: Record<string, unknown> } => JSON.parse(storage.data.get(STORE_KEY)!) as { settings: Record<string, unknown> };
  const before = saved().settings;

  const visit = make('visit');
  visit.applyLink({ input: 'keys', promptType: 'chat', stack: 'unity', art: 'pixel', view: 'top', vibe: 'horror', mechanic: 'idler' });
  assert.equal(visit.settings.stack, 'unity', 'the link is used for this visit');
  assert.equal(visit.settings.art, 'pixel');
  assert.ok(visit.rollAll());
  assert.equal(visit.settings.stack, 'unity', 'a roll never touches the tool, so the link\'s lasts for this visit');
  assert.notEqual(visit.settings.art, 'pixel', 'the art style is not held, so a roll deals a new one');
  assert.equal(visit.settings.input, 'keys', 'the link\'s other settings are still used for this visit');
  assert.equal(visit.settings.promptType, 'chat');
  assert.deepEqual(withoutLooks(saved().settings), withoutLooks(before), 'a roll saved the page, and the settings saved are still the visitor\'s own');
  assert.equal(saved().settings.stack, 'godot', 'the tool saved is still the visitor\'s own');
  assert.equal(saved().settings.art, visit.settings.art, 'an art style that was rolled belongs to the visitor, and is saved');

  const next = make('next');
  assert.equal(next.settings.stack, 'godot', 'the next plain visit has the visitor\'s tool');
  assert.equal(next.settings.input, 'touch');
});

test("a choice the visitor makes on a link's page is saved, and the link's other settings are not", () => {
  const { make, storage } = setup('link-then-choice');
  const first = make('first');
  first.set('stack', 'godot');
  const visit = make('visit');
  visit.applyLink({ stack: 'unity', art: 'pixel', view: 'top' });
  visit.set('promptType', 'chat');
  assert.deepEqual([visit.settings.stack, visit.settings.art, visit.settings.promptType], ['unity', 'pixel', 'chat'], 'the page shows both');
  const saved = JSON.parse(storage.data.get(STORE_KEY)!) as { settings: Record<string, unknown> };
  assert.deepEqual([saved.settings.stack, saved.settings.art, saved.settings.view, saved.settings.promptType], ['godot', DEFAULT_SETTINGS.art, DEFAULT_SETTINGS.view, 'chat']);
  // Choosing the same tool the link had is a choice too, and a later one wins over the saved copy.
  visit.set('stack', 'unreal');
  assert.equal((JSON.parse(storage.data.get(STORE_KEY)!) as { settings: { stack: string } }).settings.stack, 'unreal');
});

test('choosing the setting you already have does nothing, and a link with no settings leaves the screen as it is', () => {
  const { store: s } = setup('same-value');
  assert.ok(s.rollAll());
  const changed = [...s.changed];
  assert.ok(changed.length > 0);
  let calls = 0;
  s.subscribe(() => { calls++; });
  s.set('promptType', s.settings.promptType);
  assert.equal(calls, 0, 'the same value is not a change, so nothing redraws or saves');
  assert.deepEqual(s.changed, changed);
  s.applyLink({});
  assert.equal(calls, 0);
  assert.deepEqual(s.changed, changed, 'a link without settings does not touch what changed on screen');
  s.set('promptType', s.settings.promptType === 'chat' ? 'agent' : 'chat');
  assert.equal(calls, 1);
  assert.deepEqual(s.changed, [], 'a real change leaves nothing marked as new');
});

test('a link with no settings changes nothing, and a link that repeats the visitor\'s settings changes nothing', () => {
  const { make, storage } = setup('link-nothing');
  const a = make('a');
  a.chooseLook('art', 'pixel');
  const before = (JSON.parse(storage.data.get(STORE_KEY)!) as { settings: unknown }).settings;
  const b = make('b');
  b.applyLink({});
  assert.equal(b.settings.art, 'pixel');
  b.applyLink({ art: 'pixel' });
  assert.ok(b.rollAll());
  const after = (JSON.parse(storage.data.get(STORE_KEY)!) as { settings: Record<string, unknown> }).settings;
  assert.equal(after.art, 'pixel', 'the held art style survived the roll');
  assert.deepEqual(withoutLooks(after), withoutLooks(before as Record<string, unknown>));
  assert.equal(b.settings.art, 'pixel');
});

test('a tool, a style, a view or a genre that this version does not know falls back to the default', () => {
  const storage = memory();
  const saved = { v: 2, settings: { stack: 'cobol', art: 'mosaic', view: 'underwater', vibe: 'zzz', mechanic: 'nope', promptType: 'chat' }, day: '2026-12-03', rolls: [], view: -1, pick: null, picks: [], banned: [], recent: {}, seen: {}, muted: false };
  storage.data.set(STORE_KEY, JSON.stringify(saved));
  const { make } = setup('unknown-settings');
  const s = make('x', { storage });
  assert.equal(s.settings.stack, DEFAULT_SETTINGS.stack);
  assert.equal(s.settings.art, DEFAULT_SETTINGS.art);
  assert.equal(s.settings.view, DEFAULT_SETTINGS.view);
  assert.deepEqual([s.settings.vibe, s.settings.mechanic], ['any', 'any'], 'a genre this version does not know is Any');
  assert.equal(s.settings.promptType, 'chat', 'what it does know is kept');
});

test('saved settings of any kind that this version does not know never stop a roll', () => {
  const junk = { scope: 'forever', weirdness: 'zzz', goal: 7, input: 'telepathy', promptType: null, spice: 'yes', vibe: 'zzz', mechanic: 7, extra: 'kept?' };
  for (const [key, bad] of Object.entries(junk)) {
    const storage = memory();
    storage.data.set(STORE_KEY, JSON.stringify({ v: 2, settings: { [key]: bad } }));
    const { make } = setup('junk-' + key);
    const s = make('x', { storage });
    assert.equal(s.rollAll(), true, `a roll with a saved ${key} of ${JSON.stringify(bad)}`);
    assert.deepEqual(withoutLooks({ ...s.settings }), withoutLooks({ ...DEFAULT_SETTINGS }), `${key} fell back to the default and nothing else changed`);
  }
  const storage = memory();
  storage.data.set(STORE_KEY, JSON.stringify({ v: 2, settings: { scope: 'hour', weirdness: 'unhinged', goal: 'ship', input: 'touch', promptType: 'chat', spice: false, vibe: 'horror', mechanic: 'idler' } }));
  const s = setup('known').make('x', { storage });
  assert.deepEqual(s.settings, { ...DEFAULT_SETTINGS, input: 'touch', promptType: 'chat', spice: false, vibe: 'horror', mechanic: 'idler' }, 'what it does know is kept, and Scope, Weirdness and Goal stay fixed');
});

test('every value a setting can have is kept when it is saved and loaded again', () => {
  const all = {
    vibe: ['any', ...VIBES.map((v) => v.id)],
    mechanic: ['any', ...MECHANICS.map((m) => m.id)],
    input: ['any', 'mouse', 'keys', 'touch', 'onebutton'],
    promptType: ['agent', 'chat'],
    spice: [true, false],
  };
  for (const [key, values] of Object.entries(all)) {
    for (const value of values) {
      const storage = memory();
      storage.data.set(STORE_KEY, JSON.stringify({ v: 2, settings: { [key]: value } }));
      const s = setup('keep-' + key).make('x', { storage });
      assert.deepEqual(s.settings, { ...DEFAULT_SETTINGS, [key]: value }, `${key} ${String(value)}`);
    }
  }
});

test('Scope, Weirdness and Goal are fixed at Weekend, Fresh and Practice: a saved state, a link or a code for another value never moves them', () => {
  const fixed = { scope: 'weekend', weirdness: 'fresh', goal: 'practice' };
  const storage = memory();
  storage.data.set(STORE_KEY, JSON.stringify({ v: 2, settings: { scope: 'hour', weirdness: 'unhinged', goal: 'ship', stack: 'godot' } }));
  const s = setup('fixed').make('x', { storage });
  assert.equal(s.settings.stack, 'godot', 'the rest of a saved state is kept');
  assert.deepEqual({ scope: s.settings.scope, weirdness: s.settings.weirdness, goal: s.settings.goal }, fixed, 'a saved state cannot move them');
  s.applyLink({ scope: 'week', weirdness: 'grounded', goal: 'ship', view: 'top' } as never);
  assert.deepEqual({ scope: s.settings.scope, weirdness: s.settings.weirdness, goal: s.settings.goal }, fixed, 'neither can a link');
  assert.equal(s.settings.view, 'top', 'but the link\'s other settings still apply');
  for (let i = 0; i < 20; i++) assert.ok(s.rollAll());
  assert.deepEqual({ scope: s.settings.scope, weirdness: s.settings.weirdness, goal: s.settings.goal }, fixed, 'and a roll leaves them where they are');
});

test('every tool, style and view can be chosen, saved and loaded again', () => {
  const { make, store: a, storage } = setup('all-settings');
  for (const stack of STACK_IDS) { a.set('stack', stack); assert.equal(make('r', { storage }).settings.stack, stack); }
  for (const art of ART_IDS) { a.set('art', art); assert.equal(make('r', { storage }).settings.art, art); }
  for (const view of VIEW_IDS) { a.set('view', view); assert.equal(make('r', { storage }).settings.view, view); }
});

test("yesterday's tray is gone after a reload, but the pick is kept", () => {
  const { clock, make, store: a, storage } = setup('yesterday');
  rollN(a, 3);
  a.togglePick();
  clock.t += DAY;
  const b = make('next', { storage });
  assert.deepEqual(b.rolls, []);
  assert.equal(b.idea, null);
  assert.equal(b.picks.length, 1);
  assert.equal(b.picks[0].day, '2026-12-03');
});

test('broken storage is ignored', () => {
  for (const raw of ['{', 'null', '{"v":1}', '{"v":2,"rolls":["ZZZZ-ZZZZ-ZZ"],"day":"2026-12-03","view":9,"pick":7}', '[]']) {
    const storage = memory();
    storage.data.set(STORE_KEY, raw);
    const { make } = setup('broken');
    const s = make('broken', { storage });
    assert.ok(s.rollAll());
    assert.ok(s.idea);
    assert.equal(s.rolls.length, 1);
    assert.equal(s.pick, null);
  }
});

test('banned cards are never dealt', () => {
  const { clock, store: s } = setup('ban');
  s.rollAll();
  const banned = [`twist:${s.idea!.twist.id}`, `world:${s.idea!.world.id}`, `verb:${s.idea!.verb.id}`];
  s.ban('twist'); s.ban('world'); s.ban('verb');
  for (let day = 0; day < 40; day++) {
    clock.t += DAY;
    for (let i = 0; i < TRAY_SIZE; i++) {
      assert.ok(s.rollAll());
      assert.ok(![`twist:${s.idea!.twist.id}`, `world:${s.idea!.world.id}`, `verb:${s.idea!.verb.id}`].some((k) => banned.includes(k)));
    }
  }
  s.unban(banned[0]);
  assert.equal(s.banned.size, 2);
});

test('turning spice off or on changes the next roll, not the idea on screen', () => {
  const { store: s } = setup('spice');
  s.rollAll();
  const shown = s.code;
  s.set('spice', false);
  assert.equal(s.code, shown);
  s.rollAll();
  assert.equal(s.idea!.spice, null);
  assert.match(s.code!, /-00$/);
  s.set('spice', true);
  assert.match(s.code!, /-00$/);
  s.rollAll();
  assert.ok(s.idea!.spice, 'a spice comes with the next roll');
});

test('the Daily is the same for everyone, and the curated pick wins over the roll', () => {
  const a = setup('a').store;
  const b = setup('b').store;
  assert.equal(a.dailyCode('2026-12-03'), b.dailyCode('2026-12-03'));
  assert.notEqual(a.dailyCode('2026-12-03'), a.dailyCode('2026-12-04'));
  const curated = new Store(engine, { rng: rngFromString('c'), daily: { '2026-12-03': 'STTI-FLSN-MO' } });
  curated.openDaily('2026-12-03');
  assert.equal(curated.code, 'STTI-FLSN-MO');
  assert.deepEqual(curated.origin, { kind: 'daily', date: '2026-12-03', n: 1 });
  const weekly = setup('w').store;
  assert.equal(weekly.weeklyCode('2026-12-03'), weekly.weeklyCode('2026-12-01'), 'same ISO week, same idea');
});

test('every roll is an idea the deck would deal, and the tray never holds more than five', () => {
  const { clock, store: s } = setup('valid');
  for (let day = 0; day < 20; day++) {
    clock.t += DAY;
    for (let i = 0; i < TRAY_SIZE + 2; i++) s.rollAll();
    assert.equal(s.rolls.length, TRAY_SIZE);
    for (const c of s.rolls) {
      const d = engine.decode(c);
      assert.ok(d.ok);
      assert.equal(engine.whyInvalid(d.idea, s.settings), null);
    }
  }
});

test('a pick on the first roll survives a reload', () => {
  const { make, store: a, storage } = setup('pick-zero');
  rollN(a, 2);
  a.viewRoll(0);
  assert.equal(a.togglePick(), true);
  assert.equal(a.pick, 0);
  const b = make('other', { storage });
  assert.equal(b.pick, 0);
  assert.equal(b.pickedCode, a.rolls[0]);
});

test('after midnight the idea still on screen is called an earlier one, and no roll is selected', () => {
  const { clock, store: s } = setup('earlier');
  rollN(s, 2);
  assert.deepEqual(s.origin, { kind: 'roll' });
  clock.t += DAY;
  assert.equal(s.refreshDay(), true);
  assert.deepEqual(s.origin, { kind: 'earlier' });
  assert.equal(s.view, -1);
});

test('a saved view that points past the tray falls back to the newest roll', () => {
  const { make, store: a, storage } = setup('view-fallback');
  rollN(a, 3);
  const saved = JSON.parse(storage.data.get(STORE_KEY)!);
  for (const view of [9, -4, 'x', null]) {
    storage.data.set(STORE_KEY, JSON.stringify({ ...saved, view }));
    const b = make('again', { storage });
    assert.equal(b.view, 2, `view ${String(view)}`);
    assert.equal(b.code, a.rolls[2]);
  }
});

test('a remix the deck refuses deals nothing, names the problem and leaves the tray alone', () => {
  const { store: s } = setup('bad-remix');
  s.set('weirdness', 'grounded');
  rollN(s, 2);
  const wild = engine.active.twist.find((t) => (t.weird ?? 0) >= 3)!;
  assert.ok(wild, 'the deck has a twist that Grounded refuses');
  const tray = [...s.rolls];
  const shown = s.code;
  assert.equal(s.remix(wild as never), false);
  assert.equal(s.notice?.kind, 'invalid');
  assert.deepEqual(s.rolls, tray);
  assert.equal(s.code, shown);
});

test('letting go of a held card makes it rollable again, and letting go of a free one does nothing', () => {
  const { store: s } = setup('release');
  s.rollAll();
  s.toggleHold('twist');
  assert.equal(s.held.twist, true);
  assert.equal(s.unlockedCount, 4);
  s.release('twist');
  assert.equal(s.held.twist, false);
  assert.equal(s.unlockedCount, 5);
  const before = JSON.stringify([s.held, s.notice]);
  s.release('twist');
  assert.equal(JSON.stringify([s.held, s.notice]), before);
});

test('a clock that jumps back two days breaks nothing, empties the tray and keeps the pick', () => {
  const { clock, make, store: a, storage } = setup('clock-back');
  rollN(a, 2);
  a.togglePick();
  clock.t -= 2 * DAY;
  const b = make('back', { storage });
  assert.deepEqual(b.rolls, []);
  assert.equal(b.picks.length, 1);
  assert.equal(b.rollAll(), true);
});

test('a browser store that throws on every read and every write never stops a roll', () => {
  const blocked: StorageLike = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('full'); } };
  const s = setup('blocked').make('x', { storage: blocked });
  rollN(s, 30);
  assert.equal(s.rolls.length, TRAY_SIZE);
});

test('a saved state with ten thousand picks and ten thousand tray codes is cut down to its limits', () => {
  const { make, store: a, storage } = setup('huge');
  rollN(a, 1);
  const code = a.code!;
  storage.data.set(STORE_KEY, JSON.stringify({ v: 2, day: '2026-12-03', rolls: Array(10_000).fill(code), view: 0, pick: 0, picks: Array(10_000).fill({ day: '2026-01-01', code }) }));
  const s = make('x', { storage });
  assert.equal(s.rolls.length, TRAY_SIZE);
  assert.equal(s.picks.length, PICKS_MAX);
});

test('two tabs on one store load each other\'s rolls and both keep rolling', () => {
  const { make, store: a, storage } = setup('two-tabs');
  rollN(a, 1);
  const b = make('other', { storage });
  assert.deepEqual(b.rolls, a.rolls);
  for (let i = 0; i < 10; i++) { rollN(a, 1); rollN(b, 1); }
  assert.equal(make('third', { storage }).rolls.length, TRAY_SIZE);
});

test('a saved state of the right version and a wrong shape never stops the store, and the next roll works', () => {
  const shapes: Record<string, unknown> = {
    picksString: { v: 2, picks: 'str' }, picksNumber: { v: 2, picks: 5 }, picksObject: { v: 2, picks: { a: 1 } },
    picksJunk: { v: 2, picks: [null, 1, 'x', {}, { day: 1, code: 2 }] },
    bannedNumber: { v: 2, banned: 5 }, bannedObject: { v: 2, banned: { a: 1 } }, bannedTrue: { v: 2, banned: true },
    bannedJunk: { v: 2, banned: [1, null, {}, 'x'] },
    recentNumber: { v: 2, recent: 5 }, recentString: { v: 2, recent: 'abc' },
    recentArrays: { v: 2, recent: { verb: 'x', twist: 5, world: [1, {}, 'ok'] } },
    seenNull: { v: 2, seen: null }, seenString: { v: 2, seen: 'x' },
    settingsNull: { v: 2, settings: null }, settingsString: { v: 2, settings: 'x' }, settingsNumber: { v: 2, settings: 5 },
    rollsString: { v: 2, day: '2026-12-03', rolls: 'abc' }, rollsObject: { v: 2, day: '2026-12-03', rolls: { a: 1 } },
    rollsNumber: { v: 2, day: '2026-12-03', rolls: 5 }, rollsJunk: { v: 2, day: '2026-12-03', rolls: [null, 1, {}, 'x'] },
    dayNumber: { v: 2, day: 5, rolls: ['x'] },
    pickAndViewJunk: { v: 2, day: '2026-12-03', rolls: [], pick: 'a', view: {} },
    topArray: [1, 2], topNumber: 5, topString: 'x', topNull: null,
  };
  for (const [name, value] of Object.entries(shapes)) {
    const { make, storage } = setup(name);
    storage.data.set(STORE_KEY, JSON.stringify(value));
    const s = make('s', { storage });
    assert.equal(s.rollAll(), true, `${name}: a roll works`);
    assert.equal(s.rolls.length, 1, name);
    assert.ok(JSON.parse(storage.data.get(STORE_KEY)!).v === 2, `${name}: the next save is a clean state`);
  }
});

test('the pick and the view still point at the same roll when a damaged code before them is dropped', () => {
  const { make, store: a, storage } = setup('drop');
  rollN(a, 2);
  const [first, second] = a.rolls;
  storage.data.set(STORE_KEY, JSON.stringify({ v: 2, day: '2026-12-03', rolls: ['NOPE-NOPE-NO', first, second], view: 2, pick: 2 }));
  const s = make('x', { storage });
  assert.deepEqual(s.rolls, [first, second]);
  assert.equal(s.pick, 1, 'the pick is the second roll, now at index 1');
  assert.equal(s.view, 1);
  assert.equal(s.code, second);
});

test('what the visitor has seen and chosen comes back after a reload: intro, sound, bans and recent cards, minus anything that is not text', () => {
  const { make, store: a, storage } = setup('keep');
  rollN(a, 2);
  a.seen.firstRun = true;
  a.seen.hint = true;
  a.setMuted(true);
  const banned = `verb:${a.idea!.verb.id}`;
  a.ban('verb');
  const b = make('again', { storage });
  assert.deepEqual(b.seen, { hint: true, firstRun: true });
  assert.equal(b.muted, true);
  assert.ok(b.banned.has(banned));
  assert.deepEqual(b.recent.verb, a.recent.verb);
  assert.ok(b.recent.verb.length > 0);
  // Junk inside a list is dropped and the text next to it is kept.
  storage.data.set(STORE_KEY, JSON.stringify({ v: 2, banned: [1, 'keep-me', {}], recent: { world: [7, 'w1', null], codes: 'nope' } }));
  const c = make('junk', { storage });
  assert.deepEqual([...c.banned], ['keep-me']);
  assert.deepEqual(c.recent.world, ['w1']);
  assert.deepEqual(c.recent.codes, []);
});

test('if reading a saved state throws for a reason nobody planned, the store starts clean instead of dying', () => {
  const { storage } = setup('boom');
  storage.data.set(STORE_KEY, JSON.stringify({ v: 2, seen: { hint: true, firstRun: true }, muted: true, picks: [{ day: '2026-01-01', code: 'x' }] }));
  const broken = { ...engine, decode: () => { throw new Error('boom'); } } as unknown as typeof engine;
  const s = new Store(broken, { storage, rng: rngFromString('s'), now: () => Date.UTC(2026, 11, 3, 12) });
  assert.deepEqual(s.seen, { hint: false, firstRun: false });
  assert.equal(s.muted, true);
  assert.deepEqual(s.picks, []);
  assert.deepEqual(s.rolls, []);
  assert.equal(s.idea, null);
});

// ---- two tabs on one device --------------------------------------------------------------------------------
// Every save writes the whole state, so a tab that never heard about another tab's ban or pick would write it away.

const tabs = () => {
  const { storage, make } = setup('tabs');
  const a = make('tab-a');
  a.rollAll();
  const b = make('tab-b'); // opens after the first roll and shares its tray
  return { storage, make, a, b };
};

test('a ban made in one tab is still there after the other tab saves something else', () => {
  const { make, a, b } = tabs();
  a.ban('verb');
  assert.equal(b.banned.size, 0, 'the second tab has not heard yet');
  assert.equal(b.syncFromStorage(), true);
  assert.deepEqual([...b.banned], [...a.banned]);
  b.setMuted(true);
  assert.deepEqual([...make('third').banned], [...a.banned], 'a third tab still sees the ban');
});

test('a pick made in one tab survives the other tab rolling', () => {
  const { make, a, b } = tabs();
  a.togglePick();
  b.syncFromStorage();
  assert.deepEqual(b.picks, a.picks);
  b.rollAll();
  assert.deepEqual(make('third').picks, a.picks, 'the pick is still saved after the second tab rolled');
});

test('taking a ban back in one tab is not undone by the other tab saving', () => {
  const { make, a, b } = tabs();
  a.ban('verb');
  b.syncFromStorage();
  a.unban([...a.banned][0]);
  b.syncFromStorage();
  assert.equal(b.banned.size, 0);
  b.setMuted(true);
  assert.equal(make('third').banned.size, 0, 'the ban stays gone');
});

test('the pick follows today\'s saved pick into this tab\'s tray, and goes when the other tab takes it back', () => {
  const { a, b } = tabs();
  assert.equal(b.pick, null);
  a.togglePick();
  b.syncFromStorage();
  assert.equal(b.pick, 0);
  assert.equal(b.isPicked, true);
  a.togglePick();
  b.syncFromStorage();
  assert.equal(b.pick, null);
  assert.equal(b.isPicked, false);
});

test('syncing keeps what this tab is showing: its tray, its view and its idea', () => {
  const { a, b } = tabs();
  b.rollAll();
  const shown = { rolls: [...b.rolls], view: b.view, code: b.code, held: { ...b.held } };
  a.set('input', 'touch');
  a.ban('twist');
  b.syncFromStorage();
  assert.deepEqual({ rolls: b.rolls, view: b.view, code: b.code, held: b.held }, shown);
  assert.equal(b.settings.input, 'touch', 'the shared settings did arrive');
});

test('syncing writes nothing, so two tabs cannot answer each other for ever', () => {
  const sets: string[] = [];
  const data = new Map<string, string>();
  const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { sets.push(k); data.set(k, v); } };
  const a = new Store(engine, { storage, rng: rngFromString('x') });
  a.rollAll();
  const b = new Store(engine, { storage, rng: rngFromString('y') });
  const written = sets.length;
  let told = 0;
  b.subscribe(() => { told++; });
  assert.equal(b.syncFromStorage(), true);
  assert.equal(sets.length, written, 'no write came from a sync');
  assert.equal(told, 1, 'the page is told once so it can draw');
});

test('a tab that follows a shared link keeps the link\'s settings and still passes on the other tab\'s', () => {
  const { make, a, b } = tabs();
  b.applyLink({ view: 'top' });
  a.set('input', 'touch');
  b.syncFromStorage();
  assert.equal(b.settings.view, 'top', 'the link still rules this visit');
  b.setMuted(true);
  const third = make('third');
  assert.equal(third.settings.input, 'touch', 'the other tab\'s change was not written away');
  assert.notEqual(third.settings.view, 'top', 'and the link\'s setting was not saved');
});

test('a stored state that is not ours, or damaged, changes nothing', () => {
  const { storage, b } = tabs();
  const before = JSON.stringify({ s: b.settings, r: b.rolls, v: b.view, bn: [...b.banned], p: b.picks });
  for (const junk of ['not json{', 'null', '[]', '{"v":3,"banned":["verb:x"]}', '"str"']) {
    storage.data.set(STORE_KEY, junk);
    assert.equal(b.syncFromStorage(), false, junk);
  }
  assert.equal(JSON.stringify({ s: b.settings, r: b.rolls, v: b.view, bn: [...b.banned], p: b.picks }), before);
});

test('when the other tab forgot everything, the shared things are empty here too and the tray stays', () => {
  const { storage, a, b } = tabs();
  a.ban('verb');
  a.togglePick();
  a.set('goal', 'ship');
  b.syncFromStorage();
  assert.ok(b.banned.size && b.picks.length);
  storage.data.delete(STORE_KEY);
  assert.equal(b.syncFromStorage(), true);
  assert.equal(b.banned.size, 0);
  assert.equal(b.picks.length, 0);
  assert.equal(b.settings.goal, DEFAULT_SETTINGS.goal);
  assert.equal(b.rolls.length, 1, 'what this tab shows is its own');
  assert.equal(b.pick, null);
});

// ---- laws the ledger row did not state before round 1 (the property attack) ---------------------------------

const snapshot = (s: Store) => JSON.stringify({
  rolls: s.rolls, pick: s.pick, view: s.view, code: s.code, day: s.day, banned: [...s.banned].sort(), picks: s.picks,
  settings: s.settings, muted: s.muted, seen: s.seen, held: s.held,
});

test('law: what a store saved is what a new store reads back, after any run of actions', () => {
  for (const seed of ['r1', 'r2', 'r3', 'r4']) {
    const { clock, storage, make } = setup(seed);
    const rng = rngFromString(`walk-${seed}`);
    const s = make(seed);
    const slots = SLOTS as readonly SlotName[];
    for (let i = 0; i < 120; i++) {
      const n = Math.floor(rng() * 8);
      if (n === 0) clock.t += DAY * (1 + Math.floor(rng() * 2));
      else if (n === 1) s.ban(slots[Math.floor(rng() * slots.length)]!);
      else if (n === 2) s.togglePick();
      else if (n === 3) s.toggleHold(slots[Math.floor(rng() * slots.length)]!);
      else if (n === 4) s.viewRoll(Math.floor(rng() * 5));
      else if (n === 5) s.setMuted(rng() < 0.5);
      else s.rollAll();
      if (n === 0) s.refreshDay();
      const back = make(`again-${i}`);
      const shown = (x: Store) => JSON.stringify({ r: x.rolls, k: x.pick, v: x.view, c: x.view >= 0 ? x.code : null, p: x.picks, b: [...x.banned].sort(), s: x.settings, m: x.muted, d: x.day });
      assert.equal(shown(back), shown(s), `${seed} step ${i}`);
    }
    assert.ok(storage.data.get(STORE_KEY), 'something was saved');
  }
});

test('law: the day turning over twice is the day turning over once', () => {
  const { clock, store: s } = setup('midnight');
  rollN(s, 3);
  s.togglePick();
  clock.t += DAY;
  assert.equal(s.refreshDay(), true);
  const once = snapshot(s);
  assert.equal(s.refreshDay(), false);
  assert.equal(snapshot(s), once);
  clock.t += DAY * 40;
  s.refreshDay();
  const later = snapshot(s);
  s.refreshDay();
  assert.equal(snapshot(s), later);
});

test('law: syncing twice is syncing once, and neither writes', () => {
  const sets: string[] = [];
  const data = new Map<string, string>();
  const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { sets.push(k); data.set(k, v); } };
  const a = new Store(engine, { storage, rng: rngFromString('a') });
  const b = new Store(engine, { storage, rng: rngFromString('b') });
  a.rollAll(); a.ban('verb'); a.togglePick(); a.setMuted(true); a.set('goal', 'ship');
  const written = sets.length;
  b.syncFromStorage();
  const once = snapshot(b);
  b.syncFromStorage();
  assert.equal(snapshot(b), once);
  assert.equal(sets.length, written);
});

test('law: two tabs that hear each other\'s saves end with the same bans, picks and mute, in any order of actions', () => {
  for (const seed of ['t1', 't2', 't3']) {
    const { storage, make } = setup(seed);
    const a = make('ta');
    const b = make('tb');
    const tabsList = [a, b];
    const rng = rngFromString(`tabs-${seed}`);
    const slots = SLOTS as readonly SlotName[];
    for (let i = 0; i < 80; i++) {
      const me = tabsList[Math.floor(rng() * 2)]!;
      const other = me === a ? b : a;
      const n = Math.floor(rng() * 5);
      if (n === 0) me.rollAll();
      else if (n === 1) me.ban(slots[Math.floor(rng() * slots.length)]!);
      else if (n === 2) { const k = [...me.banned][0]; if (k) me.unban(k); }
      else if (n === 3) me.togglePick();
      else me.setMuted(!me.muted);
      other.syncFromStorage();
      assert.deepEqual([...a.banned].sort(), [...b.banned].sort(), `${seed} step ${i} bans`);
      assert.equal(a.muted, b.muted, `${seed} step ${i} mute`);
      assert.equal(JSON.stringify(a.picks), JSON.stringify(b.picks), `${seed} step ${i} picks`);
    }
    assert.ok(storage.data.get(STORE_KEY));
  }
});

test('law: a roll in either tab never undoes a ban or a pick made in the other', () => {
  const { a, b } = tabs();
  a.ban('verb');
  a.togglePick();
  b.syncFromStorage();
  const bans = [...b.banned].sort();
  const picks = JSON.stringify(b.picks);
  for (let i = 0; i < 20; i++) {
    b.rollAll();
    a.syncFromStorage();
    a.rollAll();
    b.syncFromStorage();
  }
  assert.deepEqual([...a.banned].sort(), bans);
  assert.deepEqual([...b.banned].sort(), bans);
  assert.equal(JSON.stringify(a.picks), picks);
  assert.equal(JSON.stringify(b.picks), picks);
});

// ---- gaps the planted defects found in the sync and restore lines ------------------------------------------

test('a fresh device has seen nothing; a damaged "seen" or "recent" in storage is the same as none', () => {
  const { storage, make } = setup('fresh');
  const fresh = make();
  assert.deepEqual(fresh.seen, { hint: false, firstRun: false });
  assert.equal(fresh.muted, true, 'a fresh device is quiet until asked');
  for (const seen of [null, 'x', 7, [], { hint: 'yes' }]) {
    storage.data.set(STORE_KEY, JSON.stringify({ v: 2, seen, recent: null }));
    const s = make();
    assert.equal(typeof s.seen.hint, 'boolean', JSON.stringify(seen));
    assert.equal(typeof s.seen.firstRun, 'boolean', JSON.stringify(seen));
    assert.equal(s.seen.firstRun, false, JSON.stringify(seen));
    assert.deepEqual(s.recent.codes, [], 'recent from null');
  }
  storage.data.set(STORE_KEY, JSON.stringify({ v: 2, seen: { hint: true } }));
  assert.deepEqual(make().seen, { hint: true, firstRun: false });
});

test('sound stays off until a save says it was turned on, so a first visit never starts talking', () => {
  const { storage, make } = setup('quiet');
  const raws = [
    null,
    {},
    { v: 2 },
    { v: 2, muted: undefined },
    { v: 2, muted: 'yes' },
    { v: 2, muted: null },
    { v: 2, muted: 0 },
  ];
  for (const raw of raws) {
    if (raw === null) storage.data.delete(STORE_KEY); else storage.data.set(STORE_KEY, JSON.stringify(raw));
    assert.equal(make().muted, true, `${JSON.stringify(raw)} starts quiet`);
  }
  storage.data.set(STORE_KEY, JSON.stringify({ v: 2, muted: false }));
  assert.equal(make().muted, false, 'a save that turned sound on is obeyed');
  storage.data.set(STORE_KEY, JSON.stringify({ v: 2, muted: true }));
  assert.equal(make().muted, true);
});

test('the first roll is a roll on screen, and an idea that is not one of today\'s rolls is not', () => {
  const { store: s } = setup('isroll');
  assert.equal(s.isRoll, false);
  s.rollAll();
  assert.equal(s.view, 0);
  assert.equal(s.isRoll, true);
  assert.equal(s.isPicked, false);
  s.togglePick();
  assert.equal(s.pick, 0);
  assert.equal(s.isPicked, true);
});

test('a pick on the first roll of the day, and the roll on screen, survive a reload and a sync', () => {
  const { storage, make, store: a } = setup('first-pick');
  a.rollAll();
  a.togglePick();
  const b = make('again');
  assert.equal(b.pick, 0);
  assert.equal(b.view, 0);
  assert.equal(b.code, a.code);
  const c = make('tab');
  c.rollAll();
  a.syncFromStorage();
  assert.equal(a.pick, 0, 'the same roll is still the pick in the other tab');
  c.togglePick();
  a.syncFromStorage();
  assert.equal(a.pick, null, 'the other tab picked a roll that is not in this tray');
  assert.ok(storage.data.get(STORE_KEY));
});

test('a storage that throws when read changes nothing in a sync', () => {
  const { storage, make } = setup('throws');
  const s = make();
  s.rollAll();
  s.ban('verb');
  const before = snapshot(s);
  const broken: StorageLike = { getItem: () => { throw new Error('denied'); }, setItem: () => undefined };
  const t = new Store(engine, { storage: broken, rng: rngFromString('b') });
  assert.equal(t.syncFromStorage(), false);
  assert.equal(snapshot(s), before);
  assert.ok(storage.data.size);
});
