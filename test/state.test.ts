import { test } from 'node:test';
import assert from 'node:assert/strict';
import { engine } from './helpers.ts';
import { STORE_KEY, Store } from '../src/core/state.ts';
import type { StorageLike } from '../src/core/state.ts';
import { ROLLS_PER_DAY, take, utcDay } from '../src/core/rolls.ts';
import type { GateResult, RollGate, RollState } from '../src/core/rolls.ts';
import { rngFromString } from '../src/core/rng.ts';
import { SLOTS } from '../src/core/types.ts';

const memory = (): StorageLike & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
};

/** The roll counter, in memory: what the Worker's Durable Object does for one network. */
class FakeServer {
  state: RollState | null = null;
  calls = 0;
  offline = false;
  private clock: { t: number };
  constructor(clock: { t: number }) { this.clock = clock; }
  gate(): RollGate {
    return {
      commit: async (code): Promise<GateResult> => {
        if (this.offline) return { ok: false, reason: 'offline' };
        this.calls++;
        const r = take(this.state, utcDay(this.clock.t), code, `req-${this.calls}`);
        this.state = r.state;
        return r.result === 'limit' ? { ok: false, reason: 'limit', day: r.state.d, codes: r.state.c } : { ok: true, day: r.state.d, codes: r.state.c };
      },
    };
  }
}

const DAY = 86_400_000;
const setup = (seed = 's') => {
  const clock = { t: Date.UTC(2026, 11, 3, 12, 0, 0) };
  const server = new FakeServer(clock);
  const storage = memory();
  const make = (s = seed, opts: { storage?: StorageLike | null; server?: FakeServer } = {}) =>
    new Store(engine, { storage: opts.storage === undefined ? storage : opts.storage, rng: rngFromString(s), gate: (opts.server ?? server).gate(), now: () => clock.t });
  return { clock, server, storage, make, store: make() };
};
const ids = (s: Store) => SLOTS.map((k) => s.idea?.[k]?.id ?? 'none').join('|');
const rollN = async (s: Store, n: number) => { for (let i = 0; i < n; i++) assert.equal(await s.rollAll(), true); };

test('a roll fills the screen, the code decodes to the same idea, and it lands in the tray', async () => {
  const { store: s } = setup();
  assert.ok(await s.rollAll());
  assert.ok(s.idea && s.code);
  const d = engine.decode(s.code!);
  assert.ok(d.ok);
  assert.equal(SLOTS.map((k) => d.idea[k]?.id ?? 'none').join('|'), ids(s));
  assert.equal(s.idea!.rarity, engine.analyze(d.idea).rarity);
  assert.deepEqual(s.rolls, [s.code]);
  assert.equal(s.view, 0);
  assert.equal(s.left, ROLLS_PER_DAY - 1);
  assert.deepEqual(s.origin, { kind: 'roll' });
});

test('the sixth roll of a day is refused and the idea on screen stays', async () => {
  const { store: s, server } = setup('six');
  await rollN(s, ROLLS_PER_DAY);
  assert.equal(s.left, 0);
  const shown = s.code;
  assert.equal(await s.rollAll(), false);
  assert.equal(s.code, shown);
  assert.equal(s.rolls.length, ROLLS_PER_DAY);
  assert.equal(server.calls, ROLLS_PER_DAY, 'the sixth tap never reached the server');
});

test('a second tap while a roll is in flight does nothing', async () => {
  const { store: s, server } = setup('double');
  const a = s.rollAll();
  const b = s.rollAll();
  assert.equal(s.pending, true);
  assert.equal(await b, false);
  assert.equal(await a, true);
  assert.equal(server.calls, 1);
  assert.equal(s.rolls.length, 1);
});

test('clearing the browser does not help: the server hands the day back', async () => {
  const { server, make, store: first } = setup('clear');
  await rollN(first, ROLLS_PER_DAY);
  const second = make('other', { storage: memory() }); // a fresh browser on the same network
  assert.equal(second.left, ROLLS_PER_DAY, 'it believes it has five until it asks');
  assert.equal(await second.rollAll(), false);
  assert.equal(second.notice?.kind, 'limit');
  assert.deepEqual(second.rolls, first.rolls, 'the tray comes back in full');
  assert.equal(second.left, 0);
  assert.equal(server.calls, ROLLS_PER_DAY + 1);
});

test('a second device that joins a day in progress gets the earlier rolls and the right count', async () => {
  const { make, store: first } = setup('join');
  await rollN(first, 3);
  const second = make('other', { storage: memory() });
  assert.equal(await second.rollAll(), true);
  assert.equal(second.rolls.length, 4);
  assert.deepEqual(second.rolls.slice(0, 3), first.rolls);
  assert.equal(second.left, 1);
  assert.equal(second.view, 3);
});

test('switching network does not help either: the browser keeps its own count of five', async () => {
  const { clock, make, store: first } = setup('hop');
  await rollN(first, ROLLS_PER_DAY);
  const elsewhere = new FakeServer(clock); // a different network: a counter that has seen nothing
  const same = make('x', { server: elsewhere }); // same browser storage
  assert.equal(same.left, 0);
  assert.equal(await same.rollAll(), false);
  assert.equal(elsewhere.calls, 0);
});

test('offline: nothing is rolled, nothing is spent, and the message says so', async () => {
  const { server, store: s } = setup('offline');
  await rollN(s, 2);
  const shown = s.code;
  server.offline = true;
  assert.equal(await s.rollAll(), false);
  assert.equal(s.notice?.kind, 'offline');
  assert.equal(s.code, shown);
  assert.equal(s.left, ROLLS_PER_DAY - 2);
  server.offline = false;
  assert.equal(await s.rollAll(), true);
  assert.equal(s.notice, null);
  assert.equal(s.left, ROLLS_PER_DAY - 3);
});

test('a retry of the same tap is not counted twice', async () => {
  const clock = { t: Date.UTC(2026, 11, 3, 12) };
  let n = 0;
  let state: RollState | null = null;
  // A server that answers the same request id twice, as it does after a dropped connection.
  const gate: RollGate = { commit: async (code) => {
    const r = take(state, utcDay(clock.t), code, 'same-request-id');
    state = r.state;
    n++;
    return { ok: true, day: r.state.d, codes: r.state.c };
  } };
  const s = new Store(engine, { rng: rngFromString('retry'), gate, now: () => clock.t });
  await s.rollAll();
  const retry = await gate.commit(s.code!);
  assert.equal(retry.ok && retry.codes.length, 1, 'the retry added nothing');
  assert.equal(n, 2);
});

test('midnight UTC gives five new rolls, keeps the picks and empties the tray', async () => {
  const { clock, store: s } = setup('midnight');
  await rollN(s, ROLLS_PER_DAY);
  s.viewRoll(2);
  s.togglePick();
  const picked = s.rolls[2];
  assert.equal(await s.rollAll(), false);
  clock.t = Date.UTC(2026, 11, 4, 0, 0, 1);
  assert.equal(s.refreshDay(), true);
  assert.equal(s.refreshDay(), false);
  assert.deepEqual(s.rolls, []);
  assert.equal(s.pick, null);
  assert.equal(s.left, ROLLS_PER_DAY);
  assert.equal(s.isRoll, false);
  assert.deepEqual(s.picks, [{ day: '2026-12-03', code: picked }]);
  assert.equal(await s.rollAll(), true);
  assert.equal(s.rolls.length, 1);
});

test('a page left open across midnight starts the new day on the next roll', async () => {
  const { clock, store: s } = setup('open-tab');
  await rollN(s, ROLLS_PER_DAY);
  clock.t += DAY;
  assert.equal(await s.rollAll(), true, 'the roll itself refreshes the day');
  assert.equal(s.day, '2026-12-04');
  assert.equal(s.rolls.length, 1);
});

test('looking at your rolls costs nothing, and the pick is one a day that you can change', async () => {
  const { server, store: s } = setup('pick');
  await rollN(s, 3);
  const calls = server.calls;
  assert.equal(s.togglePick(), true);
  assert.equal(s.pick, 2);
  assert.ok(s.isPicked);
  assert.ok(s.viewRoll(0));
  assert.equal(s.isPicked, false);
  assert.deepEqual(s.changed.every((k) => SLOTS.includes(k)), true);
  assert.equal(s.togglePick(), true);
  assert.equal(s.pick, 0, 'choosing another roll moves the pick');
  assert.equal(s.picks.length, 1, 'still one pick for the day');
  assert.equal(s.pickedCode, s.rolls[0]);
  assert.equal(s.togglePick(), true);
  assert.equal(s.pick, null);
  assert.equal(s.picks.length, 0);
  assert.equal(s.viewRoll(7), false);
  assert.equal(server.calls, calls);
  assert.equal(s.left, ROLLS_PER_DAY - 3);
});

test('the Daily, a shared link and the Weekly are not rolls and cannot be picked', async () => {
  const { server, store: s } = setup('free');
  s.openDaily('2026-12-03');
  assert.deepEqual(s.origin, { kind: 'daily', date: '2026-12-03', n: 1 });
  assert.equal(s.left, ROLLS_PER_DAY);
  assert.equal(s.isRoll, false);
  assert.equal(s.togglePick(), false);
  s.openWeekly('2026-12-03');
  assert.equal(s.loadCode('DC-STTI-FLSN-MO'), null);
  assert.equal(s.origin.kind, 'shared');
  assert.equal(s.togglePick(), false);
  assert.equal(server.calls, 0);
  assert.equal(s.rolls.length, 0);
});

test('a shared link to one of your own rolls is that roll', async () => {
  const { store: s } = setup('own');
  await rollN(s, 2);
  const mine = s.rolls[0];
  s.loadCode('DC-STTI-FLSN-MO');
  assert.equal(s.view, -1);
  assert.equal(s.loadCode(mine), null);
  assert.equal(s.view, 0);
  assert.deepEqual(s.origin, { kind: 'roll' });
  assert.equal(s.togglePick(), true);
});

test('held cards stay through every roll of the day', async () => {
  const { store: s } = setup('held');
  await s.rollAll();
  const world = s.idea!.world.id;
  const verb = s.idea!.verb.id;
  s.toggleHold('world');
  s.toggleHold('verb');
  await rollN(s, ROLLS_PER_DAY - 1);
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

test('a conflict between held cards is named and costs no roll', async () => {
  const { server, store: s } = setup('conflict');
  await s.rollAll();
  const trade = engine.get('verb', 'trade')!;
  const bad = engine.active.pressure.find((p) => !engine.fits(p, trade as never, (trade as never as { aff: never[] }).aff))!;
  s.held.verb = true;
  s.held.pressure = true;
  s.idea = { ...s.idea!, verb: trade as never, pressure: bad as never };
  const calls = server.calls;
  assert.equal(await s.rollAll(), false);
  assert.equal(s.notice?.kind, 'conflict');
  assert.deepEqual(s.notice?.unlock, ['verb', 'pressure']);
  assert.equal(server.calls, calls);
  assert.equal(s.left, ROLLS_PER_DAY - 1);
});

test('a remix chip costs a roll, and none is offered when the rolls are gone', async () => {
  const { store: s } = setup('remix');
  await rollN(s, 2);
  const chips = s.remixes();
  assert.ok(chips.length > 0);
  const before = s.idea!.twist.id;
  assert.ok(await s.remix(chips[0]));
  assert.equal(s.rolls.length, 3);
  assert.equal(s.idea!.twist.id, chips[0].id);
  assert.notEqual(s.idea!.twist.id, before);
  await rollN(s, 2);
  assert.equal(await s.remix(s.remixes()[0] ?? chips[0]), false);
  assert.equal(s.rolls.length, ROLLS_PER_DAY);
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

test('storage round trip restores the tray, the view, the pick, settings, bans and mute', async () => {
  const { make, store: a, storage } = setup('persist');
  a.set('scope', 'week');
  a.set('stack', 'godot');
  await rollN(a, 4);
  a.viewRoll(1);
  a.togglePick();
  a.ban('twist');
  a.setMuted(true);
  const b = make('other', { storage });
  assert.equal(b.settings.scope, 'week');
  assert.equal(b.settings.stack, 'godot');
  assert.deepEqual(b.rolls, a.rolls);
  assert.equal(b.view, 1);
  assert.equal(b.pick, 1);
  assert.equal(ids(b), ids(a));
  assert.deepEqual(b.picks, a.picks);
  assert.deepEqual([...b.banned], [...a.banned]);
  assert.equal(b.muted, true);
  assert.equal(b.left, 1);
});

test('yesterday\'s tray is gone after a reload, but the pick is kept', async () => {
  const { clock, make, store: a, storage } = setup('yesterday');
  await rollN(a, 3);
  a.togglePick();
  clock.t += DAY;
  const b = make('next', { storage });
  assert.deepEqual(b.rolls, []);
  assert.equal(b.left, ROLLS_PER_DAY);
  assert.equal(b.idea, null);
  assert.equal(b.picks.length, 1);
  assert.equal(b.picks[0].day, '2026-12-03');
});

test('broken storage is ignored', async () => {
  for (const raw of ['{', 'null', '{"v":1}', '{"v":2,"rolls":["ZZZZ-ZZZZ-ZZ"],"day":"2026-12-03","view":9,"pick":7}', '[]']) {
    const storage = memory();
    storage.data.set(STORE_KEY, raw);
    const { make } = setup('broken');
    const s = make('broken', { storage });
    assert.ok(await s.rollAll());
    assert.ok(s.idea);
    assert.equal(s.rolls.length, 1);
    assert.equal(s.pick, null);
  }
});

test('banned cards are never dealt', async () => {
  const { clock, store: s } = setup('ban');
  await s.rollAll();
  const banned = [`twist:${s.idea!.twist.id}`, `world:${s.idea!.world.id}`, `verb:${s.idea!.verb.id}`];
  s.ban('twist'); s.ban('world'); s.ban('verb');
  for (let day = 0; day < 40; day++) {
    clock.t += DAY;
    for (let i = 0; i < ROLLS_PER_DAY; i++) {
      assert.ok(await s.rollAll());
      assert.ok(![`twist:${s.idea!.twist.id}`, `world:${s.idea!.world.id}`, `verb:${s.idea!.verb.id}`].some((k) => banned.includes(k)));
    }
  }
  s.unban(banned[0]);
  assert.equal(s.banned.size, 2);
});

test('turning spice off or on changes the next roll, not the idea on screen', async () => {
  const { store: s } = setup('spice');
  await s.rollAll();
  const shown = s.code;
  s.set('spice', false);
  assert.equal(s.code, shown);
  await s.rollAll();
  assert.equal(s.idea!.spice, null);
  assert.match(s.code!, /-00$/);
  s.set('spice', true);
  assert.match(s.code!, /-00$/);
  await s.rollAll();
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

test('every roll is an idea the deck would deal, and the tray never holds more than five', async () => {
  const { clock, store: s } = setup('valid');
  for (let day = 0; day < 20; day++) {
    clock.t += DAY;
    for (let i = 0; i < ROLLS_PER_DAY + 2; i++) await s.rollAll();
    assert.equal(s.rolls.length, ROLLS_PER_DAY);
    for (const c of s.rolls) {
      const d = engine.decode(c);
      assert.ok(d.ok);
      assert.equal(engine.whyInvalid(d.idea, s.settings), null);
    }
  }
});

test('a pick on the first roll survives a reload', async () => {
  const { make, store: a, storage } = setup('pick-zero');
  await rollN(a, 2);
  a.viewRoll(0);
  assert.equal(a.togglePick(), true);
  assert.equal(a.pick, 0);
  const b = make('other', { storage });
  assert.equal(b.pick, 0);
  assert.equal(b.pickedCode, a.rolls[0]);
});

test('after midnight the idea still on screen is called an earlier one, and no roll is selected', async () => {
  const { clock, store: s } = setup('earlier');
  await rollN(s, 2);
  assert.deepEqual(s.origin, { kind: 'roll' });
  clock.t += DAY;
  assert.equal(s.refreshDay(), true);
  assert.deepEqual(s.origin, { kind: 'earlier' });
  assert.equal(s.view, -1);
});

const unlimitedStore = (seed = 'god') => {
  const clock = { t: Date.UTC(2026, 11, 3, 12, 0, 0) };
  const day = utcDay(clock.t);
  const gate: RollGate = { commit: async (code) => ({ ok: true, day, codes: [code], god: true }) };
  const s = new Store(engine, { storage: memory(), rng: rngFromString(seed), gate, now: () => clock.t, unlimited: () => true });
  return s;
};

test('the owner\'s unlimited rolls keep the newest five in the tray and never run out', async () => {
  const s = unlimitedStore();
  const dealt: string[] = [];
  for (let i = 0; i < 9; i++) {
    assert.equal(await s.rollAll(), true, `roll ${i + 1}`);
    dealt.push(s.code!);
  }
  assert.equal(s.god, true);
  assert.equal(s.left, ROLLS_PER_DAY, 'the Roll key never runs out');
  assert.deepEqual(s.rolls, dealt.slice(-ROLLS_PER_DAY));
  assert.equal(s.view, ROLLS_PER_DAY - 1);
  assert.equal(s.code, dealt.at(-1));
});

test('an unlimited pick follows its roll up the tray and goes when the roll drops out', async () => {
  const s = unlimitedStore('god-pick');
  const dealt: string[] = [];
  const roll = async () => { assert.equal(await s.rollAll(), true); dealt.push(s.code!); };
  for (let i = 0; i < 5; i++) await roll();
  s.viewRoll(3);
  s.togglePick();
  assert.equal(s.pickedCode, dealt[3]);
  await roll();
  assert.equal(s.pick, 2);
  assert.equal(s.pickedCode, dealt[3]);
  for (let i = 0; i < 3; i++) await roll();
  assert.equal(s.pick, null, 'the picked roll was the oldest and is gone from the tray');
  assert.equal(s.picks.length, 1, 'the day\'s pick is still remembered in the saved list');
});

test('a store that is not the owner\'s still stops at five, whatever the gate says', async () => {
  const day = utcDay(Date.UTC(2026, 11, 3, 12));
  const gate: RollGate = { commit: async (code) => ({ ok: true, day, codes: [code] }) };
  const s = new Store(engine, { storage: memory(), rng: rngFromString('plain'), gate, now: () => Date.UTC(2026, 11, 3, 12) });
  assert.equal(s.god, false);
  await rollN(s, 3);
  assert.equal(s.left, 2, 'a plain answer from the server counts three local rolls');
});
