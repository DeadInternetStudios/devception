import assert from 'node:assert/strict';
import { test } from 'node:test';
import createFerry from '../src/playables/games/last-ferry.ts';
import createOrbit from '../src/playables/games/pocket-orbit.ts';
import createSignal from '../src/playables/games/signal-run.ts';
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

type Crossing = [string, string];

function matchings([first, ...others]: string[], crossings: Crossing[]): Crossing[][] {
  if (first === undefined) return [[]];
  return others.flatMap((second) => {
    const crossing = crossings.find(([a, b]) => a === first && b === second);
    if (!crossing) return [];
    const remaining = others.filter((id) => id !== second);
    return matchings(remaining, crossings).map((rest) => [crossing, ...rest]);
  });
}

test('Last Ferry has one full pairing and a recoverable trap on each night', () => {
  const game = createFerry();
  const initial = game.view();

  press(game, '2', '3');
  const disagreement = game.view();
  assert.match(disagreement.status, /won’t travel/);
  assert.equal(button(game, 'sail').disabled, true);
  game.act('sail');
  assert.deepEqual(game.view(), disagreement);
  press(game, '2', '3');

  for (let night = 1; night <= 3; night++) {
    const opening = game.view();
    assert.deepEqual(opening.hud, [`Night ${night}/3`, '0/3 trips']);
    const passengers = opening.rows.slice(0, 2).flat().map(({ id }) => id);
    assert.equal(passengers.length, 6);
    const crossings: Crossing[] = [];
    let hasTrap = false;

    for (const [index, first] of passengers.entries()) {
      for (const second of passengers.slice(index + 1)) {
        press(game, first, second);
        if (button(game, 'sail').disabled) {
          press(game, first, second);
          continue;
        }
        crossings.push([first, second]);
        press(game, 'sail');
        assert.equal(button(game, first).disabled, true);
        assert.equal(button(game, second).disabled, true);
        if (/no willing companion left/.test(game.view().status)) hasTrap = true;
        press(game, 'undo');
        assert.deepEqual(game.view(), opening);
      }
    }

    const solutions = matchings(passengers, crossings);
    assert.equal(solutions.length, 1, `night ${night} must have one solution`);
    assert.ok(hasTrap, `night ${night} must allow a stranded passenger`);
    for (const crossing of solutions[0]) press(game, ...crossing, 'sail');
    assert.equal(game.view().state, 'won');
    assert.deepEqual(game.view().hud, [`Night ${night}/3`, '3/3 trips']);
    press(game, night === 3 ? 'again' : 'next');
  }

  assert.deepEqual(game.view(), initial);
});

test('Signal Run can undo both an overflow and a closing-time loss to win the shift', () => {
  const game = createSignal();
  const initial = game.view();
  press(game, 'a');
  const beforeOverflow = game.view();
  assert.deepEqual(beforeOverflow.hud, ['Turn 2/11', '2 sent']);
  press(game, 'a');
  const overflow = game.view();
  assert.equal(overflow.state, 'lost');
  assert.match(overflow.status, /Birch overflowed/);
  assert.equal(button(game, 'b').disabled, true);
  game.act('b');
  assert.deepEqual(game.view(), overflow);
  assert.deepEqual(createSignal().view(), initial);

  press(game, 'undo');
  assert.deepEqual(game.view(), beforeOverflow);
  press(game, 'b');
  assert.deepEqual(game.view().hud, ['Turn 3/11', '3 sent']);
  press(game, ...'baabbbba');
  const beforeClosing = game.view();
  press(game, 'b');
  assert.equal(game.view().state, 'lost');
  assert.match(game.view().status, /closed with 2 waiting/);
  assert.equal(button(game, 'a').disabled, true);

  press(game, 'undo');
  assert.deepEqual(game.view(), beforeClosing);
  press(game, 'a');
  assert.equal(game.view().state, 'won');
  assert.deepEqual(game.view().hud, ['Turn 11/11', '18 sent']);
  press(game, 'again');
  assert.deepEqual(game.view(), initial);
});

function stepUntil(game: Cartridge, reached: () => boolean, target: string): void {
  assert.ok(game.step);
  for (let frame = 0; frame < 1200 && !reached(); frame++) game.step(1 / 120);
  assert.ok(reached(), `${target} must occur within 10 seconds of flight or orbit`);
}

test('Pocket Orbit retries a missed launch, catches all four moons, and restarts', () => {
  const game = createOrbit();
  const initial = game.view();
  const inRange = () => /in range/.test(game.view().description ?? '');
  const inFlight = () => button(game, 'launch').disabled === true;

  press(game, 'launch');
  assert.equal(inRange(), false);
  press(game, 'launch');
  assert.ok(inFlight());
  stepUntil(game, () => !inFlight(), 'the miss');
  assert.equal(game.view().state, 'lost');
  assert.deepEqual(game.view().hud, ['0/4 moons', '0 retries']);
  assert.equal(game.running?.(), false);
  assert.deepEqual(createOrbit().view(), initial);

  press(game, 'launch');
  assert.equal(game.view().state, undefined);
  assert.deepEqual(game.view().hud, ['0/4 moons', '1 retry']);
  for (let moon = 1; moon <= 4; moon++) {
    stepUntil(game, inRange, `alignment for moon ${moon}`);
    press(game, 'launch');
    assert.ok(inFlight());
    stepUntil(game, () => !inFlight(), `arrival at moon ${moon}`);
    assert.deepEqual(game.view().hud, [`${moon}/4 moons`, '1 retry']);
    assert.equal(game.view().state, moon === 4 ? 'won' : undefined);
  }

  assert.equal(game.running?.(), false);
  press(game, 'launch');
  assert.deepEqual(game.view(), initial);
});
