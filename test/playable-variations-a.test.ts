import assert from 'node:assert/strict';
import { test } from 'node:test';
import createChoir from '../src/playables/games/fossil-choir.ts';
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

test('Last Ferry keeps each shy request hidden until that ghost refuses, then remembers it through undo', () => {
  const game = createFerry(true);
  const opening = game.view();
  const nights = [
    { shy: '1', companion: '5', refused: '2', otherPair: '23', trips: ['03', '15', '24'], request: 'With Pip or Ash' },
    { shy: '3', companion: '1', refused: '0', otherPair: '02', trips: ['24', '05', '13'], request: 'With Kit or Rue or Bea' },
    { shy: '0', companion: '4', refused: '2', otherPair: '12', trips: ['13', '04', '25'], request: 'Avoids Rue & Ash' },
  ];

  for (const [index, { shy, companion, refused, otherPair, trips, request }] of nights.entries()) {
    const name = button(game, shy).label;
    assert.equal(button(game, shy).hint, 'Secret request');

    press(game, ...otherPair);
    assert.equal(button(game, 'sail').disabled, true);
    assert.equal(button(game, shy).hint, 'Secret request');
    press(game, ...otherPair, shy, companion);
    assert.equal(button(game, 'sail').disabled, false);
    assert.equal(button(game, shy).hint, 'Secret request');

    press(game, shy, companion, ...trips[0], 'sail', shy, refused);
    assert.ok(game.view().status.startsWith(`${name} won’t travel`));
    assert.equal(button(game, 'sail').disabled, true);
    assert.equal(button(game, shy).hint, request);
    press(game, 'undo');
    assert.deepEqual(game.view().hud, [`Night ${index + 1}/3`, '0/3 trips']);
    assert.equal(button(game, shy).hint, request);

    for (const pair of trips) press(game, ...pair, 'sail');
    assert.equal(game.view().state, 'won');
    press(game, index === nights.length - 1 ? 'again' : 'next');
  }

  assert.deepEqual(game.view(), opening);
});

test('Signal Run can dispatch the two-space Birch freight only after a full green turn', () => {
  const game = createSignal(true);
  const opening = game.view();
  press(game, 'a', 'b', 'b');
  const freightAtFront = game.view();
  assert.equal(button(game, 'b').label, 'Birch · 2/4');
  assert.equal(button(game, 'b').hint, 'Send freight');
  assert.deepEqual(freightAtFront.hud, ['Turn 4/11', '5 sent']);

  press(game, 'a');
  const beforeSwitch = game.view();
  assert.equal(button(game, 'b').hint, 'Switch only');
  press(game, 'b');
  assert.deepEqual(game.view().hud, ['Turn 6/11', '6 sent']);
  assert.equal(button(game, 'b').label, 'Birch · 4/4');
  assert.equal(button(game, 'b').hint, 'Send freight');
  press(game, 'undo');
  assert.deepEqual(game.view(), beforeSwitch);
  press(game, 'undo');
  assert.deepEqual(game.view(), freightAtFront);

  press(game, 'b');
  assert.equal(button(game, 'b').label, 'Birch · 0/4');
  assert.deepEqual(game.view().hud, ['Turn 5/11', '6 sent']);
  press(game, 'undo');
  assert.deepEqual(game.view(), freightAtFront);

  press(game, ...'baabbbaa');
  assert.equal(game.view().state, 'won');
  assert.deepEqual(game.view().hud, ['Turn 11/11', '17 sent']);
  press(game, 'again');
  assert.deepEqual(game.view(), opening);
});

test('Pocket Orbit predicts successful interceptions through all four moons, including the drifting pair', () => {
  const game = createOrbit(true);
  const opening = game.view();
  const step = game.step;
  assert.ok(step);
  const inRange = () => /in range/.test(game.view().description ?? '');
  const inFlight = () => button(game, 'launch').disabled === true;

  function advanceUntil(reached: () => boolean, target: string): void {
    for (let frame = 0; frame < 1200 && !reached(); frame++) step!(1 / 120);
    assert.ok(reached(), `${target} must occur within 10 seconds`);
  }

  function fly(): void {
    press(game, 'launch');
    assert.ok(inFlight());
    advanceUntil(() => !inFlight(), 'the end of the flight');
  }

  press(game, 'launch');
  for (let moon = 1; moon <= 2; moon++) {
    advanceUntil(inRange, `alignment for moon ${moon}`);
    fly();
    assert.deepEqual(game.view().hud, [`${moon}/4 moons`, '0 retries']);
  }

  // At this launch time the third moon's drift carries it into the ship's path.
  assert.match(game.view().status, /ring is moving/);
  for (let frame = 0; frame < 440; frame++) step(1 / 120);
  assert.ok(inRange());
  fly();
  assert.deepEqual(game.view().hud, ['3/4 moons', '0 retries']);

  assert.match(game.view().status, /ring is moving/);
  for (let frame = 0; frame < 170; frame++) step(1 / 120);
  assert.equal(inRange(), false);
  fly();
  assert.equal(game.view().state, 'lost');
  assert.deepEqual(game.view().hud, ['3/4 moons', '0 retries']);

  press(game, 'launch');
  advanceUntil(inRange, 'alignment for the final moon');
  fly();
  assert.equal(game.view().state, 'won');
  assert.deepEqual(game.view().hud, ['4/4 moons', '1 retry']);
  press(game, 'launch');
  assert.deepEqual(game.view(), opening);
});

test('Fossil Choir rejects a plain reversal in the mirror hall and accepts mirrored manual replies', () => {
  const game = createChoir(true);
  const mirror: Record<string, string> = { Horn: 'Fang', Rex: 'Crest', Crest: 'Rex', Fang: 'Horn' };

  function readCall(length: number): string[] {
    press(game, 'manual');
    assert.equal(game.running?.(), false);
    const call: string[] = [];
    for (let index = 1; index <= length; index++) {
      const { status } = game.view();
      const prefix = `Call ${index} of ${length} · `;
      assert.ok(status.startsWith(prefix), status);
      call.push(status.slice(prefix.length));
      press(game, 'step');
    }
    return call;
  }

  function answer(name: string): void {
    const pad = game.view().rows[0].find(({ label }) => label.endsWith(` ${name}`));
    assert.ok(pad, `missing answer pad for ${name}`);
    press(game, pad.id);
  }

  for (let hall = 1; hall <= 4; hall++) {
    const length = hall + 2;
    const call = readCall(length);
    if (hall === 1) {
      answer(call[length - 1]);
      assert.equal(game.view().state, 'lost');
      assert.match(game.view().status, /Reverse the order, then swap/);
      assert.deepEqual(readCall(length), call);
    }

    for (const name of call.toReversed()) answer(mirror[name]);
    assert.equal(game.view().state, 'won');
    if (hall < 4) press(game, 'next');
  }

  assert.match(game.view().status, /Four calls answered with 1 mistake/);
});
