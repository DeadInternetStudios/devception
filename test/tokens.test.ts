// One hue, one slot. The cabinet's chrome (lacquer, brass, cream, bulbs, glass and the lamp) must never look like a slot's
// colour, or a lit bulb would read as a Verb and a held lamp as chrome. The colours are read from the tokens file.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEFAULT_SKIN, SKINS } from '../src/core/skins.ts';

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

// The cabinet skins: every block in skins.css is the base set with its own colours on top.
const skinsCss = readFileSync('src/styles/skins.css', 'utf8');
const skinBlocks = [...skinsCss.matchAll(/:root\[data-skin="([a-z]+)"\]\s*\{([^}]*)\}/g)].map((m) => ({
  id: m[1],
  tokens: Object.fromEntries([...m[2].matchAll(/--([a-z-]+):\s*(#[0-9a-fA-F]{6})\b/g)].map((t) => [t[1], t[2]])) as Record<string, string>,
}));
const wear = (skin: Record<string, string>, name: string): string => skin[name] ?? token(name);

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


// ---- skins ---------------------------------------------------------------------------------------------

const luminance = (hex: string): number => [1, 3, 5].reduce((sum, i, k) => sum + [0.2126, 0.7152, 0.0722][k] * lin(parseInt(hex.slice(i, i + 2), 16)), 0);
const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

test('the skins file has a block for each skin but the default, and each is a real skin', () => {
  assert.deepEqual(skinBlocks.map((b) => b.id).sort(), SKINS.filter((s) => s.id !== DEFAULT_SKIN).map((s) => s.id).sort());
  for (const b of skinBlocks) assert.ok(Object.keys(b.tokens).length >= 8, `${b.id} sets its own colours`);
});

test('under every skin, every cabinet colour stays at least 25 CIELAB units from each slot hue', (t) => {
  const rows: string[] = [];
  for (const b of skinBlocks) {
    for (const c of [...CHROME, 'bulb-off']) {
      const dists = SLOT_HUES.map((h) => [h, distance(wear(b.tokens, c), token(h))] as const);
      const min = Math.min(...dists.map(([, d]) => d));
      rows.push(`${b.id.padEnd(7)} ${c.padEnd(9)} ${wear(b.tokens, c)}  nearest ${dists.find(([, d]) => d === min)![0].padEnd(8)} ${min.toFixed(1)}`);
      for (const [h, d] of dists) assert.ok(d >= 25, `${b.id}: --${c} is only ${d.toFixed(1)} from --${h}`);
    }
  }
  t.diagnostic(`\n${rows.join('\n')}`);
});

test('under every skin the Roll label, the marquee name and the reels stay readable', () => {
  for (const b of [{ id: 'claret', tokens: {} as Record<string, string> }, ...skinBlocks]) {
    const w = (n: string): string => wear(b.tokens, n);
    assert.ok(contrast('#ffffff', w('lamp')) >= 4.5, `${b.id}: white on the Roll key is ${contrast('#ffffff', w('lamp')).toFixed(2)}`);
    assert.ok(contrast(w('bulb'), w('cab-lo')) >= 7, `${b.id}: the marquee name on its lacquer is ${contrast(w('bulb'), w('cab-lo')).toFixed(2)}`);
    assert.ok(contrast(w('reel-ink'), w('reel')) >= 7, `${b.id}: symbol ink on the reel is ${contrast(w('reel-ink'), w('reel')).toFixed(2)}`);
    assert.ok(contrast(w('brass'), w('glass')) >= 4.5, `${b.id}: the trim on the glass is ${contrast(w('brass'), w('glass')).toFixed(2)}`);
  }
});
