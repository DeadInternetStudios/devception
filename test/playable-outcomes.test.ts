import assert from 'node:assert/strict';
import { test } from 'node:test';
import createPaper from '../src/playables/games/paper-trail.ts';
import createLander from '../src/playables/games/soft-landing.ts';
import createStall from '../src/playables/games/steam-salt.ts';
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

test('Paper Trail verifies three headlines when both cited records support each one', () => {
  const game = createPaper();
  const initial = game.view();
  press(game, 'r0');
  assert.equal(button(game, 'write').disabled, true);
  const singleCitation = game.view();
  game.act('write');
  assert.deepEqual(game.view(), singleCitation);

  press(game, 'r1', 'write', 'back', 'r2', 'write');
  assert.match(game.view().status, /Crew clock \+ Tunnel log/);
  press(game, 'h1');
  assert.match(game.view().status, /Dispatch shut the line.*Story verified/);
  assert.equal(game.view().hud[1], '1 verified');

  press(game, 'next');
  assert.equal(button(game, 'write').disabled, true);
  press(game, 'r3', 'r0', 'write', 'h2');
  assert.match(game.view().status, /Palace orchids rode through.*Story verified/);
  assert.equal(game.view().hud[1], '2 verified');

  press(game, 'next', 'r1', 'r2', 'write', 'h0');
  assert.match(game.view().status, /City rail office took a 900-coin priority fee.*Story verified/);
  assert.equal(game.view().hud[1], '3 verified');
  press(game, 'next');
  assert.equal(game.view().state, 'won');
  assert.match(game.view().status, /Every story holds up/);
  press(game, 'again');
  assert.deepEqual(game.view(), initial);
});

test('Paper Trail distinguishes weak citations, an unsupported headline and a partial series', () => {
  const game = createPaper();
  press(game, 'r0', 'r2', 'write', 'h1');
  assert.match(game.view().status, /Right headline, weak citations/);
  assert.equal(game.view().hud[1], '0 verified');

  press(game, 'next', 'r0', 'r3', 'write', 'h1');
  assert.match(game.view().status, /Palace orders citywide shutdown.*Correction due/);
  assert.equal(game.view().hud[1], '0 verified');

  press(game, 'next', 'r1', 'r2', 'write', 'h0', 'next');
  assert.equal(game.view().hud[1], '1 verified');
  assert.equal(game.view().state, 'lost');
  assert.match(game.view().status, /One story holds up/);
});

test('Steam & Salt deducts the entire batch, gates stock by cash and can finish short of rent', () => {
  const game = createStall();
  const initial = game.view();
  assert.equal(button(game, 'pot9').hint, 'Costs 18');
  assert.equal(button(game, 'price2').hint, '2 guests');
  press(game, 'pot9', 'price2', 'open');
  assert.match(game.view().status, /Sold 2 of 9 bowls\. 16 in, 18 spent\. Net -2 coins/);
  assert.deepEqual(game.view().hud, ['Night 1/5', '16/116 coins']);
  assert.equal(game.view().state, undefined);

  press(game, 'next');
  assert.equal(button(game, 'pot9').disabled, true);
  const lowCash = game.view();
  game.act('pot9');
  assert.deepEqual(game.view(), lowCash);
  assert.equal(button(game, 'pot3').tone, 'selected');
  assert.match(game.view().description ?? '', /2 bowls served so far/);

  press(game, 'price0', 'open', 'next', 'open', 'next');
  assert.deepEqual(game.view().hud, ['Night 4/5', '28/116 coins']);
  assert.equal(button(game, 'price1').label, '6 coins');
  assert.equal(button(game, 'price1').hint, '3 guests');
  press(game, 'pot9', 'price1', 'open');
  assert.match(game.view().status, /Sold 3 of 9 bowls\. 18 in, 18 spent\. Net \+0 coins/);
  assert.deepEqual(game.view().hud, ['Night 4/5', '28/116 coins']);
  assert.equal(game.view().state, undefined);

  press(game, 'next', 'pot3', 'price0', 'open');
  assert.deepEqual(game.view().hud, ['Night 5/5', '34/116 coins']);
  assert.equal(game.view().state, 'lost');
  assert.match(game.view().status, /Short by 82 coins/);
  press(game, 'again');
  assert.deepEqual(game.view(), initial);
});

test('Steam & Salt pays rent with the exact amount or with coins to spare', () => {
  const weeks = [
    { batches: [6, 9, 6, 6, 9], prices: [1, 0, 2, 0, 2], cash: [36, 54, 90, 94, 116] },
    { batches: [6, 9, 6, 3, 9], prices: [1, 0, 2, 1, 1], cash: [36, 54, 90, 102, 138] },
  ];
  for (const { batches, prices, cash } of weeks) {
    const game = createStall();
    for (const [night, batch] of batches.entries()) {
      press(game, `pot${batch}`, `price${prices[night]}`, 'open');
      assert.deepEqual(game.view().hud, [`Night ${night + 1}/5`, `${cash[night]}/116 coins`]);
      if (night < batches.length - 1) {
        assert.equal(game.view().state, undefined);
        press(game, 'next');
      }
    }
    assert.equal(game.view().state, 'won');
    assert.ok(game.view().status.includes(`Rent paid! ${cash[4] - 116} coins to spare.`));
  }
});

test('Soft Landing crashes in free fall, retries and lands all three drops within their limits', () => {
  const game = createLander();
  const { step, running } = game;
  assert.ok(step);
  assert.ok(running);
  const firstDrop = game.view();

  const advance = (frames: number): void => {
    for (let frame = 0; frame < frames && running(); frame++) step(1 / 120);
  };

  const touchdownSpeed = (): number => {
    advance(1200);
    assert.equal(running(), false, 'the drop must finish within ten seconds');
    const speed = /Touchdown speed (\d+\.\d+) m\/s/.exec(game.view().status);
    assert.ok(speed);
    return Number(speed[1]);
  };

  press(game, 'start');
  advance(240);
  assert.equal(game.view().description, '67.6 metres high, 10.4 metres per second down.');
  assert.equal(game.view().hud[2], '4.2s fuel');
  assert.equal(touchdownSpeed(), 28.48);
  assert.equal(game.view().state, 'lost');
  press(game, 'retry');
  assert.deepEqual(game.view(), firstDrop);

  // Start braking slightly after the timing that would bring the pod to rest at the surface.
  const drops = [
    { coastFrames: 533, limit: 5 },
    { coastFrames: 449, limit: 4 },
    { coastFrames: 408, limit: 3 },
  ];
  for (const [index, { coastFrames, limit }] of drops.entries()) {
    assert.deepEqual(game.view().hud, [`Drop ${index + 1}/3`, `Limit ${limit} m/s`, '4.2s fuel']);
    press(game, 'start');
    advance(coastFrames);
    press(game, 'burn');
    const speed = touchdownSpeed();
    assert.ok(speed > 0 && speed <= limit, `drop ${index + 1} touched down at ${speed} m/s`);
    assert.equal(game.view().state, 'won');
    if (index === drops.length - 1) assert.match(game.view().status, /All three seed deliveries are safe/);
    press(game, 'next');
  }
  assert.deepEqual(game.view(), firstDrop);
});
