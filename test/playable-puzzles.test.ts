import assert from 'node:assert/strict';
import { test } from 'node:test';
import createChoir from '../src/playables/games/fossil-choir.ts';
import createPost from '../src/playables/games/shadow-post.ts';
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

test('Fossil Choir replays the same manual call after a mistake and accepts it in reverse', () => {
  const game = createChoir();
  const opening = game.view();

  function readCall(length: number): string[] {
    press(game, 'manual');
    assert.equal(game.running?.(), false);
    return Array.from({ length }, (_, index) => {
      const { status } = game.view();
      const prefix = `Call ${index + 1} of ${length} · `;
      assert.ok(status.startsWith(prefix), status);
      press(game, 'step');
      return status.slice(prefix.length);
    });
  }

  function answer(names: string[]): void {
    for (const name of names) {
      const pad = game.view().rows.flat().find(({ label }) => label.replace(/^\d+ /, '') === name);
      assert.ok(pad, `missing answer pad for ${name}`);
      press(game, pad.id);
    }
  }

  for (let hall = 1; hall <= 4; hall++) {
    const length = hall + 2;
    assert.deepEqual(game.view().hud, [`Hall ${hall}/4`, `Length ${length}`]);
    const call = readCall(length);
    const reply = [...call].reverse();
    const wrong = call.findIndex((name, index) => name !== reply[index]);
    assert.notEqual(wrong, -1, `hall ${hall} must distinguish a forward reply`);
    answer(call.slice(0, wrong + 1));
    assert.equal(game.view().state, 'lost');
    assert.match(game.view().status, /answer last to first/);

    assert.deepEqual(readCall(length), call);
    answer(reply);
    assert.equal(game.view().state, 'won');
    if (hall === 4) assert.match(game.view().status, /Four calls answered with 4 mistakes/);
    press(game, 'next');
  }

  assert.deepEqual(game.view(), opening);
});

function leafGrids(game: Cartridge) {
  const grids = game.view().description?.match(/Target ([01 /]+)\. Your leaf ([01 /]+)\./);
  assert.ok(grids, 'the leaf and target must both be described');
  return { target: grids[1], leaf: grids[2] };
}

function gridMask(grid: string): number {
  return Number.parseInt(grid.replaceAll(' / ', ''), 2);
}

test('Sporeprint erases and undoes stamps, and the clues solve every leaf at par', () => {
  const game = createSporeprint();
  const opening = game.view();
  const blank = leafGrids(game).leaf;
  assert.equal(button(game, 'undo').disabled, true);

  press(game, 'F', 'clue');
  const stamped = leafGrids(game).leaf;
  assert.notEqual(stamped, blank);
  assert.match(game.view().status, /Apply F again to erase its effect/);
  press(game, 'F');
  assert.equal(leafGrids(game).leaf, blank);
  press(game, 'undo');
  assert.equal(leafGrids(game).leaf, stamped);
  press(game, 'undo');
  assert.deepEqual(game.view(), opening);

  for (let level = 1; level <= 4; level++) {
    const view = game.view();
    assert.deepEqual(view.hud, [`Leaf ${level}/4`, '0 prints']);
    const stamps = view.rows.slice(0, 2).flat().map(({ id }) => id);
    assert.equal(stamps.length, 6);
    const masks = stamps.map((id) => {
      const grid = view.description?.match(new RegExp(`${id}: ([01 /]+)`))?.[1];
      assert.ok(grid, `missing grid for stamp ${id}`);
      return gridMask(grid);
    });
    const targetMask = gridMask(leafGrids(game).target);
    const par = Number(view.status.match(/Try for (\d+) prints/)?.[1]);
    assert.ok(Number.isInteger(par));
    let shortest = Infinity;

    // Two copies of the same stamp cancel, so an optimal solution uses each stamp at most once.
    for (let mask = 0; mask < 2 ** stamps.length; mask++) {
      const candidate = masks.filter((_, index) => mask & (1 << index));
      const result = candidate.reduce((bits, stamp) => bits ^ stamp, 0);
      if (result === targetMask) shortest = Math.min(shortest, candidate.length);
    }
    assert.equal(shortest, par, `leaf ${level} must advertise its real minimum`);

    for (let count = 1; count <= par; count++) {
      press(game, 'clue');
      const hint = game.view().status.match(/^Try ([A-F])\./)?.[1];
      assert.ok(hint);
      const before = gridMask(leafGrids(game).leaf);
      press(game, hint);
      assert.equal(gridMask(leafGrids(game).leaf), before ^ masks[stamps.indexOf(hint)]);
      assert.equal(game.view().state, count === par ? 'won' : undefined);
    }
    const { leaf, target } = leafGrids(game);
    assert.equal(leaf, target);
    assert.match(game.view().status, /fewest possible stamps/);
    press(game, 'next');
  }

  assert.deepEqual(game.view(), opening);
});

test('Shadow Post can deliver on every route after recovering from late and exposed moves', () => {
  const game = createPost();
  const initial = game.view();
  const paths = ['WWURRRURRDRRR', 'WWLLULULLLLLUU', 'RRRDRWWLRRUURLRRURU'];
  const directions: Record<string, string> = { W: 'wait', U: 'up', L: 'left', D: 'down', R: 'right' };

  for (const [route, path] of paths.entries()) {
    const opening = game.view();
    assert.equal(opening.hud[0], `Route ${route + 1}/3`);
    const blocked = opening.rows.flat().find(({ disabled }) => disabled);
    assert.ok(blocked);
    game.act(blocked.id);
    assert.deepEqual(game.view(), opening);

    const limit = Number.parseInt(opening.hud[1], 10);
    for (let turn = 0; turn < limit; turn++) press(game, 'wait');
    assert.equal(game.view().state, 'lost');
    assert.match(game.view().status, /last collection has gone/);
    press(game, 'retry');
    assert.deepEqual(game.view(), opening);

    const moves = [...path].map((letter) => directions[letter]);
    let spotted = false;
    for (const [turn, id] of moves.entries()) {
      const exposed = game.view().rows.flat().find(({ hint }) => hint === 'Exposed');
      if (!spotted && exposed) {
        assert.equal(exposed.tone, 'warn');
        press(game, exposed.id);
        assert.equal(game.view().state, 'lost');
        assert.match(game.view().status, /Spotted in the beam/);
        press(game, 'retry', ...moves.slice(0, turn));
        spotted = true;
      }
      assert.notEqual(button(game, id).hint, 'Exposed');
      press(game, id);
      assert.equal(game.view().hud[1], `${limit - turn - 1} turns left`);
    }

    assert.ok(spotted, `route ${route + 1} must expose an unsafe move`);
    assert.equal(game.view().state, 'won');
    press(game, 'next');
  }

  assert.deepEqual(game.view(), initial);
});
