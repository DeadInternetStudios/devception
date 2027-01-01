import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildKit } from '../src/core/kit.ts';
import { makePitch } from '../src/core/pitch.ts';
import { rngFromString } from '../src/core/rng.ts';
import { DEFAULT_SETTINGS, emptyRecent } from '../src/core/types.ts';
import type { Idea, Settings } from '../src/core/types.ts';
import { deck, engine } from './helpers.ts';

const settings = { ...DEFAULT_SETTINGS, weirdness: 'unhinged' } as const;

function fromCode(code: string): Idea {
  const decoded = engine.decode(code);
  assert.ok(decoded.ok, code);
  return decoded.idea;
}

function trial(code: string, input: Settings['input'] = 'any') {
  const locks = fromCode(code);
  const tuned = { ...settings, input, jamRule: locks.spice?.id ?? 'none' };
  const roll = engine.roll(tuned, locks, emptyRecent(), rngFromString(code));
  assert.ok(roll.ok, roll.ok ? code : `${code}: ${roll.message}`);
  const { idea } = roll;
  assert.equal(engine.encode(idea), code);
  const pitch = makePitch(engine, idea, tuned);
  const { mvp } = buildKit({ idea, pitch, settings: tuned });
  return { pitch, mvp };
}

test('Time moves uses a catch, a drop or movement with a load as the clock trigger', () => {
  const cases = [
    ['CATI-ONNI-00', /0\.75 seconds each time a catch lands in the basket/],
    ['METI-SHNI-00', /0\.75 seconds each time a piece is dropped, even if it never merges/],
    ['DLTI-CHNI-00', /full speed while walking with a load/],
  ] as const;

  for (const [code, trigger] of cases) {
    const { pitch, mvp } = trial(code);
    const rule = pitch.howItPlays[1];
    assert.match(rule, trigger, code);
    assert.match(rule, /every timer, foe and physics step runs at 5% speed/, code);
    assert.match(rule, /input responsive/i, code);
    assert.ok(pitch.prompt.includes(rule), code);
    assert.ok(mvp.includes(`**Twist** ${rule}`), code);
  }
});

test('Lob banks a shot in the marked cup and only earns a higher multiplier during play', () => {
  const { pitch, mvp } = trial('LOBA-LINI-00');
  const rule = mvp.split('\n').find((line) => line.startsWith('- **Twist** '));
  assert.ok(rule);
  assert.match(pitch.room, /bank cup.*out-of-bounds drop/);
  for (const copy of [rule, pitch.prompt]) {
    assert.match(copy, /(?:land|sink) a shot in the (?:marked )?bank cup/i);
    assert.match(copy, /0\.1[^.\n]*(?:five|5) seconds/i);
    assert.match(copy, /only[^.\n]*(?:moves|shots)/i);
    assert.match(copy, /(?:fail|loss)[^.\n]*(?:only the pot|unbanked)/i);
  }
  assert.match(pitch.prompt, /reset the multiplier to 1/i);
});

test('Boss Only banks on a hold of the same button used for parrying', () => {
  const boss = trial('PABA-RINI-BO', 'onebutton');
  const regular = trial('PABA-RINI-00', 'onebutton');

  assert.match(regular.pitch.howItPlays[1], /reflect the marked banking strike/i);
  assert.match(boss.pitch.howItPlays[0], /same single button/);
  assert.match(boss.pitch.howItPlays[1], /hold the parry control for one second between strikes/i);
  assert.match(boss.pitch.room, /hold to bank for one second in the pause/i);
  assert.match(boss.pitch.prompt, /one limb perform the same action as the player/i);
  assert.match(boss.mvp, /\*\*Win\*\* Win three rounds against the giant/);
});

test('No killing lets Swap score intact relocations and requires crumbled tiles to return', () => {
  const { pitch, mvp } = trial('SWCR-CHNI-NK');
  assert.match(pitch.milestones[0], /spring trap.*safe ledge/);
  assert.match(mvp, /relocate their occupants intact and score each successful relocation/);

  const rule = pitch.howItPlays[1];
  for (const copy of [rule, pitch.milestones[2]]) {
    assert.match(copy, /(?:return|regrow)/i);
    assert.match(copy, /(?:30|thirty) seconds/i);
  }
  assert.ok(mvp.includes(`**Twist** ${rule}`));
  assert.doesNotMatch(pitch.prompt, /gone for good/i);
});

test('No killing uses a hot potato blast to push nearby pieces away', () => {
  const { pitch, mvp } = trial('SWHO-STNI-NK');
  const rule = pitch.howItPlays[1];
  assert.match(rule, /(?:10[- ]second fuse|fuse[^.]*\b10\b)/i);
  assert.match(rule, /(?:zero|0) on you[^.]*the run ends/i);
  for (const copy of [rule, pitch.milestones[2]]) {
    assert.match(copy, /(?:push|knock)[^.]*nearby/i);
  }
  assert.match(pitch.milestones[2], /leave them all in play/i);
  assert.ok(mvp.includes(`**Twist** ${rule}`));
  assert.doesNotMatch(pitch.prompt, /clears everything nearby/i);
});

test('No killing makes Turncoats recruit solid allies by tagging', () => {
  const { pitch, mvp } = trial('SWTU-SRNI-NK');
  const rule = pitch.howItPlays[1];
  for (const copy of [rule, pitch.milestones[2]]) {
    assert.match(copy, /\btag(?:s|ged|ging)?\b/i);
    assert.match(copy, /\bsolid\b/i);
    assert.doesNotMatch(copy, /defeat/i);
  }
  assert.match(rule, /\ballies\b/i);
  assert.ok(mvp.includes(`**Twist** ${rule}`));
});

test('every Action that can roll No killing with Turncoats has a tagging instruction', () => {
  const { spice, twist, world } = fromCode('SWTU-SRNI-NK');
  const tuned = { ...settings, jamRule: 'no_killing' };
  for (const verb of deck.verbs) {
    const pressure = deck.pressures.find((card) => engine.valid({ verb, twist, pressure: card, world, spice }, tuned));
    if (!pressure) continue;

    const { pitch } = trial(engine.encode({ verb, twist, pressure, world, spice }));
    assert.doesNotMatch(pitch.howItPlays[1], /\bundefined\b/, verb.name);
  }
});

test('Bouncing swap orbs can return and each contact swaps at most once', () => {
  const { pitch, mvp } = trial('SWBU-SHNI-00');
  const rule = pitch.howItPlays[1];
  assert.match(rule, /keeps bouncing after a swap/i);
  assert.match(rule, /ignore contact until the player and orb separate/i);
  assert.match(rule, /returning orb hurts the player/i);
  assert.match(pitch.room, /landing in its path and beside it/i);
  assert.match(pitch.prompt, /swap once per contact/i);
  assert.ok(mvp.includes(`**Twist** ${rule}`));
});

test('the engine identifies the specific Twist and jam rule that make a deal impossible', () => {
  const cases = [
    ['SLWR-FLNI-00', 'no_killing'],
    ['DALO-CHNI-00', 'ten_levels'],
    ['STRU-FLNI-00', 'ten_levels'],
  ] as const;

  for (const [code, jamRule] of cases) {
    const locks = fromCode(code);
    const legal = engine.roll({ ...settings, jamRule: 'none' }, locks, emptyRecent(), rngFromString(code));
    assert.ok(legal.ok, code);
    const spice = deck.spices.find((card) => card.id === jamRule);
    assert.ok(spice, jamRule);
    const conflict = engine.roll({ ...settings, jamRule }, locks, emptyRecent(), rngFromString(code));
    assert.equal(conflict.ok, false, `${locks.twist.name} / ${spice.name}`);
    assert.equal(conflict.kind, 'pair');
    assert.deepEqual(conflict.unlock.slice().sort(), ['spice', 'twist']);
    assert.ok(conflict.message.includes(locks.twist.name));
    assert.ok(conflict.message.includes(spice.name));
  }
});
