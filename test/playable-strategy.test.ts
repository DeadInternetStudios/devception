import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rngFromString } from '../src/core/rng.ts';
import createFaultLine from '../src/playables/games/fault-line.ts';
import createHoneyHeist from '../src/playables/games/honey-heist.ts';
import createLowTide from '../src/playables/games/low-tide.ts';
import type { Cartridge } from '../src/playables/model.ts';

function button(game: Cartridge, id: string) {
  const control = game.view().rows.flat().find((item) => item.id === id);
  assert.ok(control, `${id} must be available`);
  return control;
}

function press(game: Cartridge, ...ids: string[]): void {
  for (const id of ids) {
    assert.ok(!button(game, id).disabled, `${id} must be enabled`);
    game.act(id);
  }
}

test('Low Tide lets you pass treasure, surface on exactly enough air, and keep coins from earlier dives', () => {
  const game = createLowTide(false, rngFromString('low-tide-loss'));
  const opening = game.view();
  press(game, 'down', 'down');
  assert.match(game.view().status, /^Pearl/);
  assert.equal(button(game, 'up').hint, 'Bank 0 coins');

  press(game, 'down', 'take');
  assert.match(game.view().description ?? '', /10 air in tank, 5 needed to return, bag worth 7/);
  assert.equal(button(game, 'take').disabled, true);
  press(game, 'down', 'take');
  assert.match(game.view().description ?? '', /8 air in tank, 8 needed to return, bag worth 16/);
  assert.equal(button(game, 'down').disabled, true);
  press(game, 'up');
  assert.match(game.view().status, /Banked 16 coins with 0 air left/);
  assert.equal(game.view().hud[2], '16/45 banked');

  press(game, 'next', 'down', 'take', 'down', 'down', 'take', 'down');
  assert.match(game.view().description ?? '', /9 air in tank, 7 needed to return, bag worth 12/);
  assert.equal(button(game, 'down').tone, 'warn');
  press(game, 'down');
  assert.match(game.view().status, /emergency ascent.*lost this bag of 12 coins/);
  assert.match(game.view().description ?? '', /bag worth 0/);
  assert.equal(game.view().hud[2], '16/45 banked');

  press(game, 'next', 'down', 'up');
  assert.equal(game.view().state, 'lost');
  assert.match(game.view().status, /boatyard needed 45/);
  press(game, 'next');
  assert.deepEqual(game.view(), opening);
});

test('Low Tide buys the boat with exactly 45 banked coins', () => {
  const game = createLowTide(false, rngFromString('low-tide-win'));
  const dives = [
    { take: [1, 2, 3, 4], bank: 23 },
    { take: [2, 4], bank: 34 },
    { take: [1, 4], bank: 45 },
  ];
  for (const [index, { take, bank }] of dives.entries()) {
    for (let depth = 1; depth <= 4; depth++) {
      press(game, 'down');
      if (take.includes(depth)) press(game, 'take');
    }
    press(game, 'up');
    assert.equal(game.view().hud[2], `${bank}/45 banked`);
    assert.equal(game.view().state, index === 2 ? 'won' : undefined);
    if (index < 2) press(game, 'next');
  }
  assert.match(game.view().status, /Enough for a new boat/);
});

test('Honey Heist rejects blocked moves, picks the richest flower alphabetically on ties, and undoes both claims', () => {
  const game = createHoneyHeist();
  const opening = game.view();
  assert.equal(button(game, 'undo').disabled, true);
  game.act('C');
  assert.deepEqual(game.view(), opening);

  press(game, 'B');
  const firstTurn = game.view();
  assert.match(firstTurn.status, /wasp took D/);
  assert.match(firstTurn.description ?? '', /D 5 wasp/);
  assert.match(firstTurn.description ?? '', /O 5 free/);
  game.act('D');
  assert.deepEqual(game.view(), firstTurn);

  press(game, 'H');
  assert.match(game.view().status, /wasp took C/);
  assert.deepEqual(game.view().hud, ['Field 1/3', 'You 12', 'Wasp 12']);
  press(game, 'undo');
  assert.deepEqual(game.view(), firstTurn);
  press(game, 'undo');
  assert.deepEqual(game.view(), opening);
});

test('Honey Heist can cut off the wasp and win all three fields', () => {
  const game = createHoneyHeist();
  const opening = game.view();
  const fields = [
    { block: 'BHINK', finish: 'LAGM', yours: 27, wasp: 18 },
    { block: 'GHINB', finish: 'MKAL', yours: 27, wasp: 22 },
    { block: 'BHDGLC', finish: 'KA', yours: 35, wasp: 26 },
  ];
  for (const [index, { block, finish, yours, wasp }] of fields.entries()) {
    press(game, ...block);
    assert.match(game.view().status, /wasp is cut off/);
    assert.equal(game.view().hud[2], `Wasp ${wasp}`);
    press(game, ...finish);
    assert.deepEqual(game.view().hud, [`Field ${index + 1}/3`, `You ${yours}`, `Wasp ${wasp}`]);
    assert.equal(game.view().state, 'won');
    if (index === 2) assert.match(game.view().status, /All three fields won/);
    press(game, 'next');
  }
  assert.deepEqual(game.view(), opening);
});

function fallingLane(game: Cartridge): string {
  const { rows, status } = game.view();
  const control = rows.flat().find(({ label, disabled }) => !disabled && status.startsWith(`${label} ·`));
  assert.ok(control, `missing lane control for ${status}`);
  return control.id;
}

function stepUntil(game: Cartridge, reached: () => boolean, target: string): void {
  const { step } = game;
  assert.ok(step);
  for (let frame = 0; frame < 300 && !reached(); frame++) step(1 / 120);
  assert.ok(reached(), `${target} must occur within 300 frames`);
}

test('Fault Line costs one heart each for an early parry, a wrong lane, and a late parry', () => {
  const game = createFaultLine(false, rngFromString('fault-line'));
  const opening = game.view();
  const falling = () => game.view().status.includes('Wait for the band');
  press(game, 'start');

  assert.ok(falling());
  press(game, fallingLane(game));
  assert.equal(game.view().status, 'Too early');
  assert.deepEqual(game.view().hud, ['2 hearts', '1/12', '0 perfect']);
  assert.equal(button(game, '0').disabled, true);

  stepUntil(game, falling, 'second rock');
  stepUntil(game, () => game.view().status.includes('Parry now'), 'second rock in the band');
  const lane = fallingLane(game);
  const wrong = game.view().rows.flat().find(({ id, disabled }) => !disabled && id !== lane);
  assert.ok(wrong);
  press(game, wrong.id);
  assert.equal(game.view().status, 'Wrong lane');
  assert.deepEqual(game.view().hud, ['1 heart', '2/12', '0 perfect']);

  stepUntil(game, falling, 'third rock');
  stepUntil(game, () => game.view().status === 'Too late', 'missed parry window');
  assert.deepEqual(game.view().hud, ['0 hearts', '3/12', '0 perfect']);
  stepUntil(game, () => game.view().state === 'lost', 'broken shield');
  assert.equal(game.running?.(), false);
  assert.match(game.view().status, /shield broke on rock 3/);
  press(game, 'again');
  assert.deepEqual(game.view(), opening);
});

test('Fault Line completes a twelve-rock wave with a perfect return and all three hearts', () => {
  const game = createFaultLine(false, rngFromString('fault-line'));
  const { step } = game;
  assert.ok(step);
  press(game, 'start');
  for (let rock = 1; rock <= 12; rock++) {
    assert.equal(game.running?.(), true);
    stepUntil(game, () => game.view().status.includes('Parry now'), `parry window for rock ${rock}`);
    if (rock === 1) {
      // Give the first rock time to reach the middle of the band.
      for (let frame = 0; frame < 16; frame++) step(1 / 120);
    }
    press(game, fallingLane(game));
    assert.equal(game.view().status, rock === 1 ? 'Perfect return!' : 'Deflected!');
    assert.deepEqual(game.view().hud, ['3 hearts', `${rock}/12`, '1 perfect']);
    if (rock < 12) {
      stepUntil(game, () => game.view().status.includes('Wait for the band'), `fall of rock ${rock + 1}`);
    }
  }
  stepUntil(game, () => game.view().state === 'won', 'saved foundry');
  assert.equal(game.running?.(), false);
  assert.match(game.view().status, /Foundry saved/);
});
