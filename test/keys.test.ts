import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keyAction } from '../src/core/keys.ts';
import type { KeyPress } from '../src/core/keys.ts';

const press = (key: string, extra: Partial<KeyPress> = {}): KeyPress => ({ key, code: key.length === 1 ? `Key${key.toUpperCase()}` : key, repeat: false, onButton: false, ...extra });
const digit = (n: number, repeat = false): KeyPress => ({ key: String(n), code: `Digit${n}`, repeat, onButton: false });

test('Space and Enter roll, and a button answers its own Space and Enter', () => {
  for (const key of [' ', 'Enter']) {
    const r = keyAction(press(key));
    assert.deepEqual(r?.action, { kind: 'roll' }, key);
    assert.equal(r?.run, true);
    assert.equal(r?.swallow, true, 'the page does not scroll');
    assert.equal(keyAction(press(key, { onButton: true })), null, `${key} on a button`);
  }
});

test('a key that is held down is one press: 30 repeats after the first press roll once', () => {
  const run = (k: KeyPress): number => (keyAction(k)?.run ? 1 : 0);
  for (const key of [' ', 'Enter', 'p', 'c', 'v', 's', 'b']) {
    const total = run(press(key)) + Array.from({ length: 30 }, () => run(press(key, { repeat: true }))).reduce((a, b) => a + b, 0);
    assert.equal(total, 1, `${JSON.stringify(key)} held`);
  }
  const held = [1, 2, 3, 4, 5, 6].map((n) => run(digit(n)) + run(digit(n, true)) + run(digit(n, true)));
  assert.deepEqual(held, [1, 1, 1, 1, 1, 1]);
});

test('a held roll key still keeps the page from scrolling', () => {
  const r = keyAction(press(' ', { repeat: true }));
  assert.equal(r?.run, false);
  assert.equal(r?.swallow, true);
  assert.equal(keyAction(digit(3, true))?.swallow, true);
});

test('the stepping keys go on stepping while held, and do not take the key from the browser', () => {
  for (const [key, by] of [['[', -1], ['ArrowLeft', -1], [']', 1], ['ArrowRight', 1]] as const) {
    for (const repeat of [false, true]) {
      const r = keyAction(press(key, { repeat }));
      assert.deepEqual(r?.action, { kind: 'step', by }, key);
      assert.equal(r?.run, true);
      assert.equal(r?.swallow, false);
    }
  }
});

test('1 to 5 hold the five cards in order, 6 the Art reel, 7 the Vibe, 8 the Mechanic, and nothing else is a card key', () => {
  for (let n = 1; n <= 8; n++) assert.deepEqual(keyAction(digit(n))?.action, { kind: 'hold', slot: n - 1 });
  for (const n of [0, 9]) assert.equal(keyAction(digit(n)), null, `Digit${n}`);
});

test('P, C, V, S and B work in either case and nothing else is a command', () => {
  const kinds = { p: 'save', c: 'copy', v: 'prompt', s: 'share', b: 'ban' } as const;
  for (const [key, kind] of Object.entries(kinds)) {
    assert.deepEqual(keyAction(press(key))?.action, { kind });
    assert.deepEqual(keyAction(press(key.toUpperCase()))?.action, { kind });
  }
  for (const key of ['Tab', 'Escape', 'a', 'x', 'F5', 'Shift', 'Dead', '']) assert.equal(keyAction(press(key)), null, JSON.stringify(key));
});
