import assert from 'node:assert/strict';
import { test } from 'node:test';
import createPaper from '../src/playables/games/paper-trail.ts';
import createPost from '../src/playables/games/shadow-post.ts';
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

test('Steam & Salt Regulars earns a two-guest boost after serving everyone and pays the higher rent', () => {
  const game = createStall(true);
  const opening = game.view();
  const nights = [
    { forecast: ['6 guests', '5 guests', '2 guests'], stock: 6, price: 'price1', cash: 36 },
    { forecast: ['14 guests', '6 guests', '3 guests'], stock: 6, price: 'price1', cash: 60 },
    { forecast: ['8 guests', '8 guests', '8 guests'], stock: 9, price: 'price2', cash: 106 },
    { forecast: ['6 guests', '5 guests', '3 guests'], stock: 3, price: 'price2', cash: 124 },
    { forecast: ['12 guests', '11 guests', '7 guests'], stock: 9, price: 'price2', cash: 162 },
  ];
  assert.deepEqual(opening.hud, ['Night 1/5', '18/146 coins']);
  for (const [index, { forecast, stock, price, cash }] of nights.entries()) {
    assert.deepEqual(game.view().rows[1].map(({ hint }) => hint), forecast);
    press(game, `pot${stock}`, price, 'open');
    assert.deepEqual(game.view().hud, [`Night ${index + 1}/5`, `${cash}/146 coins`]);
    if (index < nights.length - 1) {
      assert.equal(game.view().state, undefined);
      assert.match(game.view().status, /Two extra guests tomorrow/);
      press(game, 'next');
    }
  }
  assert.equal(game.view().state, 'won');
  assert.match(game.view().status, /Rent paid! 16 coins to spare/);
  press(game, 'again');
  assert.deepEqual(game.view(), opening);
});

test('Steam & Salt Regulars drops the next night’s boost when demand exceeds stock', () => {
  const game = createStall(true);
  press(game, 'pot6', 'open', 'next');
  assert.equal(button(game, 'price1').hint, '6 guests');
  press(game, 'pot3', 'open');
  assert.match(game.view().status, /Sold 3 of 3 bowls.*No regulars tomorrow/);
  press(game, 'next');
  assert.deepEqual(game.view().rows[1].map(({ hint }) => hint), ['6 guests', '6 guests', '6 guests']);
  press(game, 'pot6', 'open', 'next');
  assert.deepEqual(game.view().rows[1].map(({ hint }) => hint), ['6 guests', '5 guests', '3 guests']);
});

test('Shadow Post Double Drop requires the extra letter on every route and clears each pickup on retry', () => {
  const game = createPost(true);
  const opening = game.view();
  const directions: Record<string, string> = { W: 'wait', U: 'up', L: 'left', D: 'down', R: 'right' };
  const walk = (path: string) => {
    for (const direction of path) {
      const id = directions[direction];
      assert.notEqual(button(game, id).hint, 'Exposed');
      press(game, id);
    }
  };

  walk('WWURRRURRDRR');
  assert.equal(button(game, 'right').hint, 'Need letter');
  walk('R');
  assert.equal(game.view().state, undefined);
  assert.equal(game.view().hud[2], '1 letter');
  assert.match(game.view().status, /Only one letter/);
  press(game, 'retry');
  assert.deepEqual(game.view(), opening);

  const routes = [
    { approach: 'UUDRRRDRRDR', collect: 'D', deliver: 'RRUUU' },
    { approach: 'LUDULULLLL', collect: 'D', deliver: 'ULLUU' },
    { approach: 'RRRDRRRLRLUURRLR', collect: 'D', deliver: 'UUUR' },
  ];
  for (const [index, { approach, collect, deliver }] of routes.entries()) {
    const routeStart = game.view();
    assert.equal(routeStart.hud[0], `Route ${index + 1}/3`);
    walk(approach);
    assert.equal(game.view().hud[2], '1 letter');
    assert.equal(button(game, directions[collect]).hint, 'Letter');
    walk(collect);
    assert.equal(game.view().hud[2], '2 letters');
    assert.doesNotMatch(game.view().description ?? '', /Extra letter at/);
    assert.equal(game.view().state, undefined);

    press(game, 'retry');
    assert.deepEqual(game.view(), routeStart);
    walk(approach + collect + deliver);
    assert.equal(game.view().hud[2], '2 letters');
    assert.equal(game.view().state, 'won');
    assert.match(game.view().status, index === routes.length - 1 ? /Six letters delivered/ : /Both delivered/);
    press(game, 'next');
  }
  assert.deepEqual(game.view(), opening);
});

test('Paper Trail Off Record makes tips lead to documents that verify all three stories', () => {
  const game = createPaper(true);
  const opening = game.view();
  press(game, 'r1', 'r2');
  assert.match(game.view().status, /Check the relay/);
  press(game, 't0');
  assert.match(game.view().status, /no record of a closure/);
  press(game, 'back');
  assert.match(button(game, 'r2').label, /Follow a tip/);
  assert.equal(button(game, 'r2').tone, undefined);
  assert.equal(button(game, 'write').disabled, true);
  const deadEnd = game.view();
  game.act('write');
  assert.deepEqual(game.view(), deadEnd);
  press(game, 'r1');

  const stories = [
    { tip: 'r2', location: 't1', document: 'Relay strip', evidence: 'r1', headline: 'h1' },
    { tip: 'r3', location: 't0', document: 'Packing slip', evidence: 'r0', headline: 'h2' },
    { tip: 'r2', location: 't1', document: 'Budget annex', evidence: 'r1', headline: 'h0' },
  ];
  for (const [index, { tip, location, document, evidence, headline }] of stories.entries()) {
    assert.match(button(game, tip).label, /Follow a tip/);
    press(game, tip, location);
    assert.ok(button(game, tip).label.endsWith(document));
    assert.equal(button(game, 'write').disabled, true);
    press(game, evidence, tip, 'write');
    assert.ok(game.view().status.includes(document));
    press(game, headline);
    assert.match(game.view().status, /Story verified/);
    assert.equal(game.view().hud[1], `${index + 1} verified`);
    press(game, 'next');
  }
  assert.equal(game.view().state, 'won');
  assert.match(game.view().status, /Every story holds up/);
  press(game, 'again');
  assert.deepEqual(game.view(), opening);
});

test('Soft Landing Seed Bonus carries fuel rewards past a crash and resets after the final drop', () => {
  const game = createLander(true);
  const { step, running } = game;
  assert.ok(step);
  assert.ok(running);
  const opening = game.view();
  const advance = (frames: number): void => {
    for (let frame = 0; frame < frames && running(); frame++) step(1 / 120);
  };
  const land = (coastFrames: number): void => {
    press(game, 'start');
    advance(coastFrames);
    press(game, 'burn');
    advance(1200);
    assert.equal(running(), false);
    assert.equal(game.view().state, 'won');
  };

  land(533);
  assert.match(game.view().status, /\+21 packets\. 21 saved so far/);
  press(game, 'next');
  const secondDrop = game.view();
  press(game, 'start');
  advance(1200);
  assert.equal(game.view().state, 'lost');
  assert.equal(game.view().hud[2], '4.2s fuel');
  assert.doesNotMatch(game.view().status, /packets/);
  press(game, 'retry');
  assert.deepEqual(game.view(), secondDrop);

  land(449);
  assert.match(game.view().status, /\+16 packets\. 37 saved so far/);
  press(game, 'next');
  land(408);
  assert.match(game.view().status, /\+12 packets\. 49 extra packets delivered in total/);
  press(game, 'next');
  assert.deepEqual(game.view(), opening);
  land(533);
  assert.match(game.view().status, /\+21 packets\. 21 saved so far/);
});
