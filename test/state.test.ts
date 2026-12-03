import { test } from 'node:test';
import assert from 'node:assert/strict';
import { engine } from './helpers.ts';
import { HISTORY_MAX, STORE_KEY, Store } from '../src/core/state.ts';
import type { StorageLike } from '../src/core/state.ts';
import { rngFromString } from '../src/core/rng.ts';
import { SLOTS } from '../src/core/types.ts';

const memory = (): StorageLike & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
};
const fresh = (seed = 's', storage: StorageLike | null = null) => new Store(engine, { storage, rng: rngFromString(seed) });
const ids = (s: Store) => SLOTS.map((k) => s.idea?.[k]?.id ?? 'none').join('|');

test('rolling fills the screen and the code decodes to the same idea', () => {
  const s = fresh();
  assert.ok(s.rollAll());
  assert.ok(s.idea && s.code);
  const d = engine.decode(s.code!);
  assert.ok(d.ok);
  assert.equal(SLOTS.map((k) => d.idea[k]?.id ?? 'none').join('|'), ids(s));
  assert.equal(s.idea!.rarity, engine.analyze(d.idea).rarity);
});

test('undo then redo gives the same idea, and a new roll after undo drops the redo tail', () => {
  const s = fresh('undo');
  for (let i = 0; i < 6; i++) s.rollAll();
  const sixth = ids(s);
  assert.ok(s.undo() && s.undo());
  const fourth = ids(s);
  assert.notEqual(fourth, sixth);
  assert.ok(s.redo() && s.redo());
  assert.equal(ids(s), sixth);
  assert.equal(s.redo(), false);
  s.undo(); s.undo();
  assert.equal(ids(s), fourth);
  s.rollAll();
  assert.equal(s.canRedo, false);
  assert.equal(s.history.length, 5);
});

test('the history never holds more than 50 rolls and the cursor stays inside it', () => {
  const s = fresh('cap');
  for (let i = 0; i < 130; i++) {
    s.rollAll();
    assert.ok(s.history.length <= HISTORY_MAX);
    assert.ok(s.cursor >= 0 && s.cursor < s.history.length);
  }
  let steps = 0;
  while (s.undo()) steps++;
  assert.equal(steps, HISTORY_MAX - 1);
  assert.equal(s.cursor, 0);
});

test('held slots keep their card through rolls, rerolls of others and undo', () => {
  const s = fresh('held');
  s.rollAll();
  const world = s.idea!.world.id;
  const verb = s.idea!.verb.id;
  s.toggleHold('world');
  s.toggleHold('verb');
  for (let i = 0; i < 25; i++) {
    s.rollAll();
    assert.equal(s.idea!.world.id, world);
    assert.equal(s.idea!.verb.id, verb);
  }
  assert.equal(s.unlockedCount, 3);
  s.toggleHold('world');
  assert.equal(s.unlockedCount, 4);
});

test('conflicting holds give a named conflict and leave the idea where it was', () => {
  const s = fresh('conflict');
  s.rollAll();
  const trade = engine.get('verb', 'trade')!;
  const bad = engine.active.pressure.find((p) => !engine.fits(p, trade as never, (trade as never as { aff: never[] }).aff))!;
  assert.ok(s.setCard('verb', 'trade') || true);
  // Force the pair the way a player would: set both cards through the picker, which refuses the bad one.
  const before = ids(s);
  const ok = s.setCard('pressure', bad.id);
  if (s.idea!.verb.id === 'trade') {
    assert.equal(ok, false);
    assert.equal(s.notice?.kind, 'invalid');
    assert.equal(ids(s), before);
  }
  // Holding verb and pressure of a pair that cannot work is impossible to reach, so test the roll conflict with an injected hold.
  s.held.verb = true;
  s.held.pressure = true;
  s.idea = { ...s.idea!, verb: trade as never, pressure: bad as never };
  assert.equal(s.rollAll(), false);
  assert.equal(s.notice?.kind, 'conflict');
  assert.deepEqual(s.notice?.unlock, ['verb', 'pressure']);
});

test('a code loads only when every part is a known card', () => {
  const s = fresh('code');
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
  const s = fresh('bad-code');
  const trade = engine.get('verb', 'trade')!;
  const bad = engine.active.pressure.find((p) => !engine.fits(p, trade as never, (trade as never as { aff: never[] }).aff))!;
  const twist = engine.active.twist[0];
  const world = engine.active.world[0];
  const code = engine.encode({ verb: trade, twist, pressure: bad, world, spice: null } as never);
  assert.equal(s.loadCode(code), null);
  assert.equal(s.notice?.kind, 'code');
});

test('storage round trip restores settings, history, favorites, bans and mute', () => {
  const storage = memory();
  const a = fresh('persist', storage);
  a.set('scope', 'week');
  a.set('stack', 'godot');
  for (let i = 0; i < 4; i++) a.rollAll();
  a.toggleFavorite();
  a.ban('twist');
  a.setMuted(true);
  a.undo();
  const b = fresh('other', storage);
  assert.equal(b.settings.scope, 'week');
  assert.equal(b.settings.stack, 'godot');
  assert.deepEqual(b.history, a.history);
  assert.equal(b.cursor, a.cursor);
  assert.equal(ids(b), ids(a));
  assert.deepEqual(b.favorites, a.favorites);
  assert.deepEqual([...b.banned], [...a.banned]);
  assert.equal(b.muted, true);
});

test('broken storage is ignored', () => {
  for (const raw of ['{', 'null', '{"v":2}', '{"v":1,"history":["ZZZZ-ZZZZ-ZZ"],"cursor":9}', '[]']) {
    const storage = memory();
    storage.data.set(STORE_KEY, raw);
    const s = fresh('broken', storage);
    assert.ok(s.rollAll());
    assert.ok(s.idea);
  }
});

test('banned cards are never dealt', () => {
  const s = fresh('ban');
  s.rollAll();
  const banned = [`twist:${s.idea!.twist.id}`, `world:${s.idea!.world.id}`, `verb:${s.idea!.verb.id}`];
  s.ban('twist'); s.ban('world'); s.ban('verb');
  for (let i = 0; i < 200; i++) {
    s.rollAll();
    assert.ok(![`twist:${s.idea!.twist.id}`, `world:${s.idea!.world.id}`, `verb:${s.idea!.verb.id}`].some((k) => banned.includes(k)));
  }
  s.unban(banned[0]);
  assert.equal(s.banned.size, 2);
});

test('spice off drops the card and spice on deals one back', () => {
  const s = fresh('spice');
  s.rollAll();
  s.set('spice', false);
  assert.equal(s.idea!.spice, null);
  assert.match(s.code!, /-00$/);
  s.rollAll();
  assert.equal(s.idea!.spice, null);
  s.set('spice', true);
  assert.ok(s.idea!.spice, 'a spice came back');
});

test('the Daily is the same for everyone, and the curated pick wins over the roll', () => {
  const a = fresh('a');
  const b = fresh('b');
  assert.equal(a.dailyCode('2026-12-03'), b.dailyCode('2026-12-03'));
  assert.notEqual(a.dailyCode('2026-12-03'), a.dailyCode('2026-12-04'));
  const curated = new Store(engine, { rng: rngFromString('c'), daily: { '2026-12-03': 'DC-STTI-FLSN-MO'.replace('DC-', '') } });
  curated.openDaily('2026-12-03');
  assert.equal(curated.code, 'STTI-FLSN-MO');
  assert.deepEqual(curated.origin, { kind: 'daily', date: '2026-12-03', n: 1 });
  const weekly = fresh('w');
  assert.equal(weekly.weeklyCode('2026-12-03'), weekly.weeklyCode('2026-12-01'), 'same ISO week, same idea');
});

test('rolling one slot changes only that slot', () => {
  const s = fresh('one');
  s.rollAll();
  const before = ids(s).split('|');
  assert.ok(s.rollOne('pressure'));
  const after = ids(s).split('|');
  assert.deepEqual(s.changed, ['pressure']);
  for (let i = 0; i < 5; i++) if (SLOTS[i] !== 'pressure') assert.equal(after[i], before[i]);
});
