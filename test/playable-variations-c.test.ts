import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rngFromString } from '../src/core/rng.ts';
import createFaultLine from '../src/playables/games/fault-line.ts';
import createHoneyHeist from '../src/playables/games/honey-heist.ts';
import createLowTide from '../src/playables/games/low-tide.ts';
import createSporeprint from '../src/playables/games/sporeprint.ts';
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

test('Sporeprint Quarter Turn rotates clockwise once, supports undo, and matches all four leaves at par', () => {
  const game = createSporeprint(true);
  const opening = game.view();
  assert.equal(button(game, 'turn').disabled, true);
  press(game, 'D');
  const stamped = game.view();
  assert.equal(button(game, 'turn').label, 'Turn 90°');
  press(game, 'turn');
  const turned = game.view();
  assert.match(turned.description ?? '', /Your leaf 00110 \/ 00101 \/ 00101 \/ 00101 \/ 00110\./);
  assert.deepEqual(turned.hud, ['Leaf 1/4', '2 moves']);
  assert.equal(button(game, 'turn').disabled, true);
  game.act('turn');
  assert.deepEqual(game.view(), turned);
  press(game, 'undo');
  assert.deepEqual(game.view(), stamped);
  press(game, 'undo');
  assert.deepEqual(game.view(), opening);

  for (const [index, recipe] of ['DRA', 'FREA', 'FERCA', 'DEFRAB'].entries()) {
    assert.equal(button(game, 'turn').disabled, true);
    press(game, ...[...recipe].map((id) => id === 'R' ? 'turn' : id));
    assert.deepEqual(game.view().hud, [`Leaf ${index + 1}/4`, `${recipe.length} moves`]);
    assert.equal(game.view().state, 'won');
    assert.match(game.view().status, /fewest possible moves/);
    if (index === 3) assert.match(game.view().status, /All four leaves matched/);
    press(game, 'next');
  }
  assert.deepEqual(game.view(), opening);
});

test('Low Tide banks a balloon lift once per dive and keeps it through an emergency ascent', () => {
  const game = createLowTide(true, () => 0.99);
  press(game, 'down');
  const shell = game.view();
  assert.match(button(game, 'lift').label, /Bank 2 now/);
  press(game, 'lift');
  assert.equal(game.view().hud[2], '2/60 banked');
  assert.equal(game.view().description, shell.description);
  assert.equal(button(game, 'take').disabled, true);

  press(game, 'down');
  const pearl = game.view();
  assert.ok(!pearl.rows.flat().some(({ id }) => id === 'lift'));
  game.act('lift');
  assert.deepEqual(game.view(), pearl);

  press(game, 'take', 'down', 'down');
  assert.equal(button(game, 'down').tone, 'warn');
  press(game, 'down');
  assert.match(game.view().status, /emergency ascent.*lost this bag of 5 coins.*boat keeps 2/);
  assert.match(game.view().description ?? '', /bag worth 0/);
  assert.equal(game.view().hud[2], '2/60 banked');

  press(game, 'next', 'down', 'lift');
  assert.deepEqual(game.view().hud, ['Dive 2/3', 'Depth 1', '7/60 banked']);
});

test('Low Tide buys the boat with exactly 60 coins from lifts and surfaced treasure', () => {
  const game = createLowTide(true, () => 0);
  const opening = game.view();
  const dives = [
    { depth: 6, take: 2, lifted: 19, surfaced: 24 },
    { depth: 6, take: 1, lifted: 43, surfaced: 48 },
    { depth: 5, take: 0, lifted: 60, surfaced: 60 },
  ];

  for (const [index, { depth, take, lifted, surfaced }] of dives.entries()) {
    for (let level = 1; level <= depth; level++) {
      press(game, 'down');
      if (level === take) press(game, 'take');
    }
    press(game, 'lift');
    assert.equal(game.view().hud[2], `${lifted}/60 banked`);
    assert.equal(game.view().state, undefined);
    press(game, 'up');
    assert.equal(game.view().hud[2], `${surfaced}/60 banked`);
    assert.equal(game.view().state, index === 2 ? 'won' : undefined);
    if (index < 2) press(game, 'next');
  }
  assert.match(game.view().status, /Enough for a new boat/);
  press(game, 'next');
  assert.deepEqual(game.view(), opening);
});

test('Honey Heist grows H until either side claims it, restores it on undo, and allows all three wins', () => {
  const game = createHoneyHeist(true);
  const opening = game.view();
  press(game, 'B');
  const firstTurn = game.view();
  assert.match(firstTurn.description ?? '', /H 3 free/);
  press(game, 'C');
  const secondTurn = game.view();
  assert.equal(button(game, 'H').label, 'H · 5');
  press(game, 'undo');
  assert.deepEqual(game.view(), firstTurn);

  press(game, 'C', 'A');
  assert.match(game.view().status, /wasp took H/);
  assert.deepEqual(game.view().hud, ['Field 1/3', 'You 11', 'Wasp 15']);
  press(game, 'G');
  assert.match(game.view().description ?? '', /H 5 wasp/);
  press(game, 'undo', 'undo');
  assert.deepEqual(game.view(), secondTurn);
  press(game, 'undo', 'undo');
  assert.deepEqual(game.view(), opening);

  const fields = [
    { approach: 'BC', nectar: 5, finish: 'AGKL', yours: 25, wasp: 16 },
    { approach: 'BCG', nectar: 7, finish: 'AKL', yours: 29, wasp: 26 },
    { approach: 'ABC', nectar: 7, finish: 'DK', yours: 31, wasp: 28 },
  ];
  for (const [index, { approach, nectar, finish, yours, wasp }] of fields.entries()) {
    assert.match(game.view().description ?? '', /H 1 free/);
    press(game, ...approach);
    assert.equal(button(game, 'H').label, `H · ${nectar}`);
    const beforeClaim = game.view();
    press(game, 'H');
    assert.match(game.view().status, new RegExp(`You took H for ${nectar}`));
    press(game, 'undo');
    assert.deepEqual(game.view(), beforeClaim);
    press(game, 'H', ...finish);
    assert.ok(game.view().description?.includes(`H ${nectar} yours`));
    assert.deepEqual(game.view().hud, [`Field ${index + 1}/3`, `You ${yours}`, `Wasp ${wasp}`]);
    assert.equal(game.view().state, 'won');
    if (index === 2) assert.match(game.view().status, /All three fields won/);
    press(game, 'next');
  }
  assert.deepEqual(game.view(), opening);
});

function stepUntil(game: Cartridge, reached: () => boolean, target: string): void {
  const { step } = game;
  assert.ok(step);
  for (let frame = 0; frame < 300 && !reached(); frame++) step(1 / 120);
  assert.ok(reached(), `${target} must occur within 300 frames`);
}

function perfectParry(game: Cartridge, rock: number): void {
  const { step } = game;
  assert.ok(step);
  stepUntil(game, () => game.view().status.includes('Parry now'), `parry window for rock ${rock}`);
  // Give the rock another tenth of a second to reach the middle of the gold band.
  for (let frame = 0; frame < 12; frame++) step(1 / 120);
  const { rows, status } = game.view();
  const lane = rows.flat().find(({ label }) => status.startsWith(`${label} ·`));
  assert.ok(lane, `missing lane control for ${status}`);
  press(game, lane.id);
  assert.equal(game.view().status, 'Perfect return!');
}

test('Fault Line Glass Rain shatters glass and loses a heart even with a well-timed strike in its lane', () => {
  const game = createFaultLine(true, rngFromString('fault-line-glass'));
  const { step } = game;
  assert.ok(step);
  press(game, 'start');
  for (let rock = 1; rock <= 3; rock++) perfectParry(game, rock);
  stepUntil(game, () => game.view().status.startsWith('Glass in the'), 'first glass rock');
  for (let frame = 0; frame < 108; frame++) step(1 / 120);
  const { rows, status } = game.view();
  const lane = rows.flat().find(({ label }) => status.includes(`the ${label.toLowerCase()} lane`));
  assert.ok(lane, `missing glass lane for ${status}`);
  press(game, lane.id);
  assert.equal(game.view().status, 'Glass shattered');
  assert.deepEqual(game.view().hud, ['2 hearts', '4/12', '3 perfect']);
});

test('Fault Line Glass Rain wins with nine perfect returns and all three glass rocks untouched', () => {
  const game = createFaultLine(true, rngFromString('fault-line-glass'));
  const opening = game.view();
  let perfect = 0;
  press(game, 'start');
  for (let rock = 1; rock <= 12; rock++) {
    if (rock % 4 === 0) {
      stepUntil(game, () => game.view().status.startsWith('Glass in the'), `fall of glass rock ${rock}`);
      stepUntil(game, () => game.view().status === 'Glass passed safely!', `safe passage of rock ${rock}`);
    } else {
      perfectParry(game, rock);
      perfect++;
    }
    assert.deepEqual(game.view().hud, ['3 hearts', `${rock}/12`, `${perfect} perfect`]);
  }
  stepUntil(game, () => game.view().state === 'won', 'saved foundry');
  assert.equal(game.running?.(), false);
  assert.match(game.view().status, /Foundry saved! 9 perfect returns/);
  press(game, 'again');
  assert.deepEqual(game.view(), opening);
});
