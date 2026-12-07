// One hue, one slot. The cabinet's chrome (enamel, ink, paper, the well and the lamp) must never look like a slot's
// colour, or a pip would read as a Verb and the enamel as a slot. The colours are read from the tokens file.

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

// The five slots and the Art reel's hue: each of them means something on the machine, so none of them may look like chrome or like each other.
const SLOT_HUES = ['verb', 'twist', 'pressure', 'world', 'spice', 'art'];
const CHROME = ['body', 'body-hi', 'body-lo', 'outline', 'well', 'reel', 'ticket', 'lamp', 'lamp-hi', 'lamp-lo'];

// The cabinet skins: every block in skins.css is the base set with its own colours on top.
const skinsCss = readFileSync('src/styles/skins.css', 'utf8');
const skinBlocks = [...skinsCss.matchAll(/:root\[data-skin="([a-z]+)"\]\s*\{([^}]*)\}/g)].map((m) => ({
  id: m[1],
  tokens: Object.fromEntries([...m[2].matchAll(/--([a-z-]+):\s*(#[0-9a-fA-F]{6})\b/g)].map((t) => [t[1], t[2]])) as Record<string, string>,
}));
const wear = (skin: Record<string, string>, name: string): string => skin[name] ?? token(name);

test('every cabinet colour sits at least 25 CIELAB units from each of the five slot hues and the art hue', (t) => {
  const rows: string[] = [];
  for (const c of CHROME) {
    const dists = SLOT_HUES.map((h) => [h, distance(token(c), token(h))] as const);
    const min = Math.min(...dists.map(([, d]) => d));
    rows.push(`${c.padEnd(9)} ${token(c)}  nearest ${dists.find(([, d]) => d === min)![0].padEnd(8)} ${min.toFixed(1)}   ${dists.map(([h, d]) => `${h} ${d.toFixed(0)}`).join('  ')}`);
    for (const [h, d] of dists) assert.ok(d >= 25, `--${c} is only ${d.toFixed(1)} from --${h}`);
  }
  t.diagnostic(`\n${rows.join('\n')}`);
});

test('the five slot hues and the art hue are far apart from each other, so a lamp can name its slot', () => {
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

test('under every skin, every cabinet colour stays at least 25 CIELAB units from each slot hue and the art hue', (t) => {
  const rows: string[] = [];
  for (const b of skinBlocks) {
    for (const c of CHROME) {
      const dists = SLOT_HUES.map((h) => [h, distance(wear(b.tokens, c), token(h))] as const);
      const min = Math.min(...dists.map(([, d]) => d));
      rows.push(`${b.id.padEnd(7)} ${c.padEnd(9)} ${wear(b.tokens, c)}  nearest ${dists.find(([, d]) => d === min)![0].padEnd(8)} ${min.toFixed(1)}`);
      for (const [h, d] of dists) assert.ok(d >= 25, `${b.id}: --${c} is only ${d.toFixed(1)} from --${h}`);
    }
  }
  t.diagnostic(`\n${rows.join('\n')}`);
});

test('under every skin the Roll label, the marquee name and the reels stay readable', () => {
  for (const b of [{ id: DEFAULT_SKIN, tokens: {} as Record<string, string> }, ...skinBlocks]) {
    const w = (n: string): string => wear(b.tokens, n);
    assert.ok(contrast('#ffffff', w('lamp')) >= 4.5, `${b.id}: white on the Roll key is ${contrast('#ffffff', w('lamp')).toFixed(2)}`);
    assert.ok(contrast(w('reel'), w('outline')) >= 7, `${b.id}: the marquee name on its plate is ${contrast(w('reel'), w('outline')).toFixed(2)}`);
    assert.ok(contrast(w('body-ink'), w('body')) >= 7, `${b.id}: ink on the enamel is ${contrast(w('body-ink'), w('body')).toFixed(2)}`);
    assert.ok(contrast(w('body-muted'), w('body')) >= 4.5, `${b.id}: the muted ink on the enamel is ${contrast(w('body-muted'), w('body')).toFixed(2)}`);
    assert.ok(contrast(w('reel'), w('well')) >= 7, `${b.id}: the genre cards on the well are ${contrast(w('reel'), w('well')).toFixed(2)}`);
    assert.ok(contrast(w('reel-ink'), w('reel')) >= 7, `${b.id}: symbol ink on the reel is ${contrast(w('reel-ink'), w('reel')).toFixed(2)}`);
  }
});

// ---- colours the stylesheet makes up from the tokens -------------------------------------------------------

/** Two sRGB colours mixed in OKLab, as `color-mix(in oklab, a p%, b)` does. */
function mixOklab(a: string, p: number, b: string): string {
  const toOk = (hex: string): number[] => {
    const [r, g, bl] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16)));
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * bl);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * bl);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * bl);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  };
  const [A, B] = [toOk(a), toOk(b)];
  const [L, x, y] = A.map((v, i) => v * p + B[i] * (1 - p));
  const l = (L + 0.3963377774 * x + 0.2158037573 * y) ** 3;
  const m = (L - 0.1055613458 * x - 0.0638541728 * y) ** 3;
  const s = (L - 0.0894841775 * x - 1.291485548 * y) ** 3;
  const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  return '#' + rgb.map((v) => Math.round(255 * Math.min(1, Math.max(0, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055))).toString(16).padStart(2, '0')).join('');
}

test('the mixing function is right: all of one colour is that colour, and half way is between', () => {
  assert.equal(mixOklab('#cf1f45', 1, '#ffe9b8'), '#cf1f45');
  assert.equal(mixOklab('#cf1f45', 0, '#ffe9b8'), '#ffe9b8');
  const half = mixOklab('#000000', 0.5, '#ffffff');
  assert.ok(half > '#555555' && half < '#999999', half);
});

test('the flash peak of the JACKPOT banner plate stays 25 CIELAB units from the slot hues and keeps its word readable, under every skin', (t) => {
  const css = readFileSync('src/styles/cabinet.css', 'utf8');
  const keyframes = /@keyframes plate \{([^}]*(?:\}[^}]*)*?)\}\s*(?:@|\/\*|\.|$)/.exec(css)?.[0] ?? '';
  const peak = /color-mix\(in oklab, var\(--([a-z-]+)\) (\d+)%, var\(--([a-z-]+)\)\)/.exec(keyframes);
  assert.ok(peak, 'the plate keyframes mix two tokens at their peak');
  const [, from, pct, to] = peak;
  const rows: string[] = [];
  for (const b of [{ id: DEFAULT_SKIN, tokens: {} as Record<string, string> }, ...skinBlocks]) {
    const colour = mixOklab(wear(b.tokens, from), Number(pct) / 100, wear(b.tokens, to));
    const dists = SLOT_HUES.map((h) => [h, distance(colour, token(h))] as const);
    const read = contrast(wear(b.tokens, 'reel'), colour);
    rows.push(`${b.id.padEnd(7)} peak ${colour}  nearest ${Math.min(...dists.map(([, d]) => d)).toFixed(1)}  word ${read.toFixed(2)}:1`);
    for (const [h, d] of dists) assert.ok(d >= 25, `${b.id}: the plate peak ${colour} is only ${d.toFixed(1)} from --${h}`);
    assert.ok(read >= 3, `${b.id}: the banner word on the plate peak is ${read.toFixed(2)}:1, large text needs 3:1`);
  }
  t.diagnostic(`\n${rows.join('\n')}`);
});
// ---- surfaces the app builds out of two tokens -------------------------------------------------------------

test('the dock slab clears the plane behind it in every skin, and its keys stay readable on it', (t) => {
  const slab = /--slab:\s*color-mix\(in oklab, var\(--([a-z-]+)\) (\d+)%, var\(--([a-z-]+)\)\)/.exec(root);
  assert.ok(slab, '--slab is a color-mix of two tokens at a percentage');
  const [, from, pct, to] = slab;
  // The rule that keeps the two halves honest: the dock paints itself in the slab, not in some other colour.
  const app = readFileSync('src/styles/app.css', 'utf8');
  const dock = /\.dock \{([\s\S]*?)\n\}/.exec(app)?.[1] ?? '';
  assert.match(dock, /background: var\(--slab\)/, '.dock paints itself in the slab');
  const rows: string[] = [];
  for (const b of [{ id: DEFAULT_SKIN, tokens: {} as Record<string, string> }, ...skinBlocks]) {
    const w = (n: string): string => wear(b.tokens, n);
    const fill = mixOklab(w(from), Number(pct) / 100, w(to));
    // Ask 4: the slab has to be told apart from the plane the page ends on. WCAG has no rule for two surfaces, so the
    // ask set the floor at 1.5:1 and the keys on the slab are held to the label rule at 7:1.
    const off = contrast(fill, w('plane'));
    const keys = contrast(w('reel'), fill);
    rows.push(`${b.id.padEnd(7)} slab ${fill}  off the plane ${off.toFixed(2)}:1  bone keys ${keys.toFixed(2)}:1`);
    assert.ok(off >= 1.5, `${b.id}: the dock slab is ${off.toFixed(2)}:1 against the plane, the ask is 1.5:1`);
    assert.ok(keys >= 7, `${b.id}: the keys on the dock slab are ${keys.toFixed(2)}:1`);
  }
  t.diagnostic(`\n${rows.join('\n')}`);
});

