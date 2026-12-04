// One hue, one slot. The cabinet's chrome (lacquer, brass, cream, bulbs, glass and the lamp) must never look like a slot's
// colour, or a lit bulb would read as a Verb and a held lamp as chrome. The colours are read from the tokens file.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync('src/styles/tokens.css', 'utf8');
const root = css.slice(css.indexOf(':root'), css.indexOf('[data-surface="paper"]'));

function token(name: string): string {
  const m = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})\\b`).exec(root);
  assert.ok(m, `--${name} is a six-digit hex colour in :root`);
  return m[1];
}

const lin = (c: number): number => { const s = c / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
/** sRGB to CIELAB (D65). */
function lab(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16)));
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t: number): number => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}
export const distance = (a: string, b: string): number => {
  const [p, q] = [lab(a), lab(b)];
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
};

const SLOT_HUES = ['verb', 'twist', 'pressure', 'world', 'spice'];
const CHROME = ['cab', 'cab-hi', 'cab-lo', 'brass', 'brass-hi', 'brass-lo', 'reel', 'bulb', 'lamp', 'lamp-hi', 'lamp-lo', 'glass'];

test('every cabinet colour sits at least 25 CIELAB units from each of the five slot hues', (t) => {
  const rows: string[] = [];
  for (const c of CHROME) {
    const dists = SLOT_HUES.map((h) => [h, distance(token(c), token(h))] as const);
    const min = Math.min(...dists.map(([, d]) => d));
    rows.push(`${c.padEnd(9)} ${token(c)}  nearest ${dists.find(([, d]) => d === min)![0].padEnd(8)} ${min.toFixed(1)}   ${dists.map(([h, d]) => `${h} ${d.toFixed(0)}`).join('  ')}`);
    for (const [h, d] of dists) assert.ok(d >= 25, `--${c} is only ${d.toFixed(1)} from --${h}`);
  }
  t.diagnostic(`\n${rows.join('\n')}`);
});

test('the five slot hues are far apart from each other, so a lamp can name its slot', () => {
  for (let i = 0; i < SLOT_HUES.length; i++) {
    for (let j = i + 1; j < SLOT_HUES.length; j++) {
      const d = distance(token(SLOT_HUES[i]), token(SLOT_HUES[j]));
      assert.ok(d >= 40, `${SLOT_HUES[i]} and ${SLOT_HUES[j]} are ${d.toFixed(1)} apart`);
    }
  }
});

test('the distance function is right: it is 0 for the same colour and large from black to white', () => {
  assert.equal(distance('#336699', '#336699'), 0);
  assert.ok(distance('#000000', '#ffffff') > 99);
});
