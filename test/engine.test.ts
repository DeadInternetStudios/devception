import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deck, engine } from './helpers.ts';
import { createEngine } from '../src/core/engine.ts';
import { rngFromString, pick } from '../src/core/rng.ts';
import { DEFAULT_SETTINGS, SLOTS, emptyRecent } from '../src/core/types.ts';
import type { Idea, Locks, Recent, Settings, SlotName } from '../src/core/types.ts';
import { lintText } from '../src/core/text.ts';
import { makePitch } from '../src/core/pitch.ts';
import { STACK_IDS } from '../src/core/stacks.ts';
import { rememberDeal } from '../src/core/variety.ts';

const SCOPES = ['hour', 'weekend', 'week'] as const;
const WEIRDS = ['grounded', 'fresh', 'unhinged'] as const;
const GOALS = ['practice', 'prototype', 'ship'] as const;
const COMBOS: Settings[] = SCOPES.flatMap((scope) => WEIRDS.flatMap((weirdness) => GOALS.map((goal) => ({ ...DEFAULT_SETTINGS, scope, weirdness, goal }))));

const ids = (i: Idea): string => SLOTS.map((s) => i[s]?.id ?? 'none').join('|');

function push(recent: Recent, idea: Idea): void {
  rememberDeal(recent, idea, engine.encode(idea));
}

test('the deck has the cards the spec says', () => {
  assert.equal(deck.verbs.length + deck.twists.length + deck.pressures.length + deck.worlds.length + deck.spices.length, 147);
  for (const slot of SLOTS) {
    const codes = engine.lists[slot].map((c) => c.code);
    assert.equal(new Set(codes).size, codes.length, `${slot} codes are unique`);
    for (const c of codes) assert.match(c, /^[A-Z0-9]{2}$/);
  }
  assert.ok(!engine.lists.spice.some((c) => c.code === '00'), '00 is reserved for no spice');
});

test('every twist and pressure has at least two verbs it can land on', () => {
  for (const t of engine.active.twist) {
    const verbs = engine.active.verb.filter((v) =>
      engine.active.pressure.some((p) => engine.fits(p as never, v as never, (v as never as { aff: never[] }).aff) && engine.fits(t, v as never, engine.affFor(v as never, p as never))));
    assert.ok(verbs.length >= 2, `${t.id} lands on ${verbs.length} verbs`);
  }
  for (const p of engine.active.pressure) {
    const verbs = engine.active.verb.filter((v) => engine.fits(p, v as never, (v as never as { aff: never[] }).aff));
    assert.ok(verbs.length >= 2, `${p.id} lands on ${verbs.length} verbs`);
  }
});

test('the same seed and settings give the same idea, on a fresh engine too', () => {
  const other = createEngine(JSON.parse(JSON.stringify(deck)));
  for (let i = 0; i < 60; i++) {
    const settings = COMBOS[i % COMBOS.length];
    const a = engine.roll(settings, {}, emptyRecent(), rngFromString(`seed-${i}`));
    const b = other.roll(settings, {}, emptyRecent(), rngFromString(`seed-${i}`));
    assert.ok(a.ok && b.ok);
    assert.equal(ids(a.idea), ids(b.idea));
    assert.equal(a.idea.rarity, b.idea.rarity);
  }
});

// `npm test` runs a lighter pass. `npm run test:full` (and CI) sets ROLLS=20000, the number in the project's property list.
const ROLLS = Number(process.env.ROLLS ?? 4_000);

test(`${ROLLS.toLocaleString('en-US')} rolls over all 27 setting combinations deal only valid ideas`, () => {
  const recents = COMBOS.map(() => emptyRecent());
  const rng = rngFromString('many-rolls');
  let bad = 0;
  for (let n = 0; n < ROLLS; n++) {
    const k = n % COMBOS.length;
    const settings = COMBOS[k];
    const r = engine.roll(settings, {}, recents[k], rng);
    assert.ok(r.ok, `roll ${n} failed: ${r.ok ? '' : r.message}`);
    const idea = r.idea;
    const why = engine.whyInvalid(idea, settings);
    if (!engine.valid(idea, settings) || why) {
      bad++;
      assert.fail(`roll ${n} dealt an invalid idea ${engine.encode(idea)}: ${why?.message}`);
    }
    assert.equal(engine.valid(idea, settings), why === null);
    push(recents[k], idea);
  }
  assert.equal(bad, 0);
});

test('every active card can be dealt across the settings', () => {
  const seen = new Set<string>();
  const rng = rngFromString('reach');
  const recent = emptyRecent();
  const settings = COMBOS.map((c) => c);
  for (let n = 0; n < ROLLS * 0.75; n++) {
    const r = engine.roll(settings[n % settings.length], {}, recent, rng);
    assert.ok(r.ok);
    for (const s of SLOTS) if (r.idea[s]) seen.add(`${s}:${r.idea[s]!.id}`);
    push(recent, r.idea);
  }
  const missing: string[] = [];
  for (const s of SLOTS) for (const c of engine.active[s]) if (!seen.has(`${s}:${c.id}`)) missing.push(`${s}:${c.id}`);
  assert.deepEqual(missing, [], `cards that never came up: ${missing.join(', ')}`);
});

test('a code decodes to the same five cards, with or without DC- and in lower case', () => {
  const rng = rngFromString('codes');
  const recent = emptyRecent();
  for (let n = 0; n < ROLLS / 4; n++) {
    const r = engine.roll(COMBOS[n % COMBOS.length], {}, recent, rng);
    assert.ok(r.ok);
    const code = engine.encode(r.idea);
    assert.match(code, /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{2}$/);
    for (const form of [code, `DC-${code}`, code.toLowerCase(), `dc-${code.toLowerCase()}`, code.replaceAll('-', '')]) {
      const d = engine.decode(form);
      assert.ok(d.ok, `${form} did not decode`);
      assert.equal(ids(d.idea), ids(r.idea));
    }
    push(recent, r.idea);
  }
  assert.equal(engine.decode('nonsense').ok, false);
  assert.equal(engine.decode('DC-ZZZZ-ZZZZ-ZZ').ok, false);
});

test('valid and whyInvalid agree on arbitrary card combinations', () => {
  const rng = rngFromString('arbitrary');
  let invalid = 0;
  for (let n = 0; n < 6_000; n++) {
    const idea = {
      verb: pick(engine.active.verb, rng), twist: pick(engine.active.twist, rng), pressure: pick(engine.active.pressure, rng),
      world: pick(engine.active.world, rng), spice: rng() < 0.7 ? pick(engine.active.spice, rng) : null,
    } as unknown as Idea;
    const settings = COMBOS[n % COMBOS.length];
    const why = engine.whyInvalid(idea, settings);
    assert.equal(engine.valid(idea, settings), why === null, `${engine.encode(idea)} ${JSON.stringify(why)}`);
    if (why) {
      invalid++;
      assert.ok(why.message.length > 10 && !lintText(why.message).length, `message reads cleanly: ${why.message}`);
      assert.ok(why.slots.length >= 1);
    }
  }
  assert.ok(invalid > 1_000, 'the sample should include plenty of invalid ideas');
});

test('a roll keeps every locked card and still passes the rules', () => {
  const rng = rngFromString('locks');
  const recent = emptyRecent();
  for (let n = 0; n < 1_500; n++) {
    const settings = COMBOS[n % COMBOS.length];
    const base = engine.roll(settings, {}, recent, rng);
    assert.ok(base.ok);
    const locks: Locks = {};
    const slots = SLOTS.filter(() => rng() < 0.4);
    for (const s of slots) (locks as Record<string, unknown>)[s] = base.idea[s];
    const r = engine.roll(settings, locks, recent, rng);
    assert.ok(r.ok, 'a lock set taken from a valid idea always has an answer');
    for (const s of slots) assert.equal(r.idea[s]?.id ?? null, base.idea[s]?.id ?? null, `${s} stayed`);
    assert.ok(engine.valid(r.idea, settings));
    push(recent, r.idea);
  }
});

test('rolling one slot changes only that slot and never repeats it', () => {
  const rng = rngFromString('slot');
  const recent = emptyRecent();
  let changed = 0;
  for (let n = 0; n < 600; n++) {
    const settings = COMBOS[n % COMBOS.length];
    const base = engine.roll(settings, {}, recent, rng);
    assert.ok(base.ok);
    const slot = pick(['verb', 'twist', 'pressure', 'world'] as SlotName[], rng);
    const r = engine.rollSlot(base.idea, slot, settings, recent, rng);
    if (!r.ok) continue;
    changed++;
    for (const s of SLOTS) if (s !== slot) assert.equal(r.idea[s]?.id ?? null, base.idea[s]?.id ?? null);
    assert.notEqual(r.idea[slot]?.id, base.idea[slot]?.id);
    assert.ok(engine.valid(r.idea, settings));
  }
  assert.ok(changed > 400, `most single-slot rerolls find an alternative (${changed} of 600)`);
});

test('locks that cannot work together give a named conflict with a fix', () => {
  const trade = engine.get('verb', 'trade')!;
  const flood = engine.active.pressure.find((p) => !engine.fits(p, trade as never, (trade as never as { aff: never[] }).aff));
  assert.ok(flood, 'the deck has a pressure that Trade cannot use');
  const r = engine.roll(DEFAULT_SETTINGS, { verb: trade as never, pressure: flood as never }, emptyRecent(), rngFromString('conflict'));
  assert.equal(r.ok, false);
  if (!r.ok) {
    assert.equal(r.kind, 'pair');
    assert.deepEqual(r.unlock, ['verb', 'pressure']);
    assert.ok(r.message.includes('Trade') && r.message.includes(flood!.name), r.message);
    assert.deepEqual(lintText(r.message), []);
  }
});

test('the grounded setting never deals a weird 3 twist', () => {
  const rng = rngFromString('grounded');
  const recent = emptyRecent();
  for (let n = 0; n < 1_500; n++) {
    const r = engine.roll({ ...DEFAULT_SETTINGS, weirdness: 'grounded' }, {}, recent, rng);
    assert.ok(r.ok);
    assert.ok((r.idea.twist.weird ?? 0) < 3);
    push(recent, r.idea);
  }
});

test('50 fresh pitches read cleanly in every part', () => {
  const rng = rngFromString('lint');
  const recent = emptyRecent();
  for (let n = 0; n < 50; n++) {
    const settings = { ...COMBOS[n % COMBOS.length], stack: STACK_IDS[n % STACK_IDS.length], promptType: (n % 2 ? 'chat' : 'agent') as 'chat' | 'agent' };
    const r = engine.roll(settings, {}, recent, rng);
    assert.ok(r.ok);
    const p = makePitch(engine, r.idea, settings);
    const parts: [string, string][] = [
      ['title', p.title], ['logline', p.logline], ['tension', p.tension], ['clicks', p.clicks],
      ...p.howItPlays.map((t, i): [string, string] => [`howItPlays ${i}`, t]),
      ...p.milestones.map((t, i): [string, string] => [`milestone ${i}`, t]),
      ...p.juice.map((t, i): [string, string] => [`juice ${i}`, t]),
      ['prompt', p.prompt],
    ];
    for (const [name, text] of parts) assert.deepEqual(lintText(text), [], `${p.code} ${name}: ${text.slice(0, 160)}`);
    assert.ok(p.logline.startsWith(`${p.scene} ${p.hook} `), 'the brief starts with the same two lines as the printed ticket');
    assert.ok(p.prompt.includes(p.room) && p.prompt.includes(p.question), 'the scenario and playtest are carried into the prompt');
    assert.ok(p.title.length >= 3 && p.title.length <= 28, p.title);
    push(recent, r.idea);
  }
});

test('one idea has one rarity whatever the viewer changes', () => {
  const rng = rngFromString('rarity');
  for (let n = 0; n < 200; n++) {
    const r = engine.roll(COMBOS[n % COMBOS.length], {}, emptyRecent(), rng);
    assert.ok(r.ok);
    const d = engine.decode(engine.encode(r.idea));
    assert.ok(d.ok);
    assert.equal(engine.analyze(d.idea).rarity, r.idea.rarity);
  }
});

test('remixes offer other valid twists for the same combo', () => {
  const rng = rngFromString('remix');
  for (let n = 0; n < 200; n++) {
    const settings = COMBOS[n % COMBOS.length];
    const r = engine.roll(settings, {}, emptyRecent(), rng);
    assert.ok(r.ok);
    const rem = engine.remixes(r.idea, settings, emptyRecent());
    assert.ok(rem.length <= 3);
    for (const t of rem) {
      assert.notEqual(t.id, r.idea.twist.id);
      assert.ok(engine.valid({ ...r.idea, twist: t }, settings));
    }
  }
});

test('a card with a deleted rule is caught by the same checks (planted defect)', () => {
  const broken = JSON.parse(JSON.stringify(deck));
  const gf = broken.twists.find((t: { id: string }) => t.id === 'gravity_flip');
  assert.ok(gf?.needs?.includes('gravity'), 'gravity_flip needs gravity in the real deck');
  delete gf.needs;
  const e = createEngine(broken);
  const rng = rngFromString('planted');
  const noGravity = e.active.verb.filter((v) => !(v as never as { aff: string[] }).aff.includes('gravity'));
  let hits = 0;
  for (let n = 0; n < 4_000 && hits === 0; n++) {
    const r = e.roll(DEFAULT_SETTINGS, { twist: e.get('twist', 'gravity_flip') as never, verb: pick(noGravity, rng) as never }, emptyRecent(), rng);
    if (r.ok) hits++;
  }
  assert.ok(hits > 0, 'with the rule deleted, Gravity flips lands on a verb without gravity');
  // The real deck refuses the same pair.
  const real = engine.roll(DEFAULT_SETTINGS, { twist: engine.get('twist', 'gravity_flip') as never, verb: pick(engine.active.verb.filter((v) => !(v as never as { aff: string[] }).aff.includes('gravity')), rng) as never }, emptyRecent(), rng);
  assert.equal(real.ok, false);
});

test('no idea costs more points of work than its scope allows', () => {
  const budget = deck.tuning.scopeBudget;
  const rng = rngFromString('budget');
  let dealt = 0;
  for (const scope of ['hour', 'weekend', 'week'] as const) {
    for (let i = 0; i < 120; i++) {
      const r = engine.roll({ ...DEFAULT_SETTINGS, scope }, {}, emptyRecent(), rng);
      if (!r.ok) continue;
      dealt++;
      const i2 = r.idea;
      const cost = (i2.verb.cost ?? 0) + (i2.twist.cost ?? 0) + (i2.pressure.cost ?? 0) + (i2.spice?.cost ?? 0);
      assert.ok(cost <= budget[scope], `${scope}: ${cost} points`);
    }
  }
  assert.ok(dealt > 300);
});
