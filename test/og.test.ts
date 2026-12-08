import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { crc32 as nodeCrc32, inflateSync } from 'node:zlib';
import { H, W, asciiFold, drawCard, renderCard, wrap } from '../worker/og.ts';
import { crc32, encodeDoubled, zlibRuns } from '../worker/png.ts';
import { DEFAULT_SPEC, know } from '../worker/card.ts';
import { engine } from './helpers.ts';
import { rngFromString } from '../src/core/rng.ts';
import { DEFAULT_SETTINGS, SLOTS, emptyRecent } from '../src/core/types.ts';

interface Decoded { width: number; height: number; depth: number; colorType: number; palette: number[]; pixels: Uint8Array; chunks: string[] }

/** A small PNG reader: checks every chunk's CRC, inflates with Node's zlib, undoes the Up and None filters. */
function decode(png: Uint8Array): Decoded {
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], 'PNG signature');
  const dv = new DataView(png.buffer, png.byteOffset, png.byteLength);
  let at = 8;
  const chunks: string[] = [];
  let width = 0, height = 0, depth = 0, colorType = 0;
  let palette: number[] = [];
  const idat: Uint8Array[] = [];
  while (at < png.length) {
    const len = dv.getUint32(at);
    const type = String.fromCharCode(...png.subarray(at + 4, at + 8));
    const data = png.subarray(at + 8, at + 8 + len);
    assert.equal(dv.getUint32(at + 8 + len), nodeCrc32(png.subarray(at + 4, at + 8 + len)), `CRC of ${type}`);
    chunks.push(type);
    if (type === 'IHDR') { width = dv.getUint32(at + 8); height = dv.getUint32(at + 12); depth = data[8]; colorType = data[9]; }
    if (type === 'PLTE') for (let i = 0; i < len; i += 3) palette.push((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
    if (type === 'IDAT') idat.push(data);
    at += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const rowBytes = Math.ceil((width * depth) / 8);
  assert.equal(raw.length, (rowBytes + 1) * height, 'inflated size');
  const out = new Uint8Array(rowBytes * height);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (rowBytes + 1)];
    for (let x = 0; x < rowBytes; x++) {
      const v = raw[y * (rowBytes + 1) + 1 + x];
      out[y * rowBytes + x] = f === 0 ? v : f === 2 ? (v + (y ? out[(y - 1) * rowBytes + x] : 0)) & 255 : -1;
      assert.ok(f === 0 || f === 2, `filter ${f}`);
    }
  }
  palette = palette.slice();
  return { width, height, depth, colorType, palette, pixels: out, chunks };
}

test('crc32 matches Node', () => {
  const data = new Uint8Array(5000).map((_, i) => (i * 31 + 7) & 255);
  assert.equal(crc32(data), nodeCrc32(data));
  assert.equal(crc32(new Uint8Array(0)), 0);
});

test('the deflate writer round-trips through zlib for runs of every awkward length', () => {
  const lengths = [1, 2, 3, 4, 5, 257, 258, 259, 260, 261, 262, 516, 517, 518, 519, 600, 601, 1000, 70000];
  for (const n of lengths) {
    for (const [lead, run] of [[9, 0], [0, 0], [255, 7]] as const) {
      const data = new Uint8Array(n + 3).fill(run, 2);
      data[0] = lead; data[1] = 3;
      assert.deepEqual(new Uint8Array(inflateSync(zlibRuns(data))), data, `run ${n}`);
    }
  }
  const noisy = new Uint8Array(20000).map((_, i) => ((i * 2654435761) >>> 24) & 255);
  assert.deepEqual(new Uint8Array(inflateSync(zlibRuns(noisy))), noisy, 'noise (all literals)');
  assert.deepEqual(new Uint8Array(inflateSync(zlibRuns(new Uint8Array(0)))), new Uint8Array(0), 'empty');
});

test('the doubled-rows encoder writes the same stream as the general one over the explicit picture', () => {
  const idatOf = (png: Uint8Array): Uint8Array => {
    const parts: Uint8Array[] = [];
    for (let at = 8; at < png.length; ) {
      const len = new DataView(png.buffer, png.byteOffset + at, 4).getUint32(0);
      const type = String.fromCharCode(...png.subarray(at + 4, at + 8));
      if (type === 'IDAT') parts.push(png.subarray(at + 8, at + 8 + len));
      at += 12 + len;
    }
    return Buffer.concat(parts);
  };
  const explicit = (pixels: Uint8Array, w: number, h: number): Uint8Array => {
    const stride = w + 1;
    const raw = new Uint8Array(stride * h * 2);
    for (let y = 0; y < h; y++) {
      const o = y * 2 * stride;
      raw[o] = y === 0 ? 0 : 2;
      for (let x = 0; x < w; x++) {
        const v = pixels[y * w + x] * 17;
        const up = y === 0 ? 0 : pixels[(y - 1) * w + x] * 17;
        raw[o + 1 + x] = (v - up) & 255;
      }
      raw[o + stride] = 2; // the repeat line, zeros after it
    }
    return raw;
  };
  const palette = Array.from({ length: 16 }, (_, i) => i * 0x101010);
  const rng = rngFromString('same-stream');
  const cases: [string, number, number, (x: number, y: number) => number][] = [
    ['flat', 600, 40, () => 5],
    ['stripes', 600, 40, (x) => (x >> 3) & 15],
    ['noise', 97, 33, () => Math.floor(rng() * 16)],
    ['blocks and noise', 600, 60, (x, y) => ((x >> 5) + (y >> 4)) % 16 + (rng() < 0.02 ? 1 : 0) & 15],
    ['aligned, pairs of equal lines', 100, 24, (x, y) => (((y >> 1) * 3) + (x >> 3)) & 15],
    ['aligned, a line equal to the one above only in the middle', 8, 7, (x, y) => (y === 3 ? x & 15 : 4)],
    ['one column wide', 1, 9, (_x, y) => y & 15],
    ['two columns wide', 2, 9, (x, y) => (x + y) & 15],
  ];
  for (const [name, w, h, f] of cases) {
    const pixels = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) pixels[y * w + x] = f(x, y);
    const mine = idatOf(encodeDoubled(pixels, w, h, palette));
    const general = zlibRuns(explicit(pixels, w, h));
    assert.deepEqual(new Uint8Array(mine), new Uint8Array(general), name);
  }
});

test('a picture round-trips: the PNG decodes to the logical pixels, doubled in both directions', () => {
  const w = 37, h = 11;
  const rng = rngFromString('png');
  const pixels = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) pixels[y * w + x] = ((x >> 2) + (y >> 1) + (rng() < 0.1 ? 3 : 0)) & 15;
  const palette = Array.from({ length: 16 }, (_, i) => i * 0x101010);
  const png = decode(encodeDoubled(pixels, w, h, palette));
  assert.equal(png.width, w * 2);
  assert.equal(png.height, h * 2);
  assert.equal(png.depth, 4);
  assert.equal(png.colorType, 3);
  assert.deepEqual(png.chunks, ['IHDR', 'PLTE', 'IDAT', 'IEND']);
  assert.deepEqual(png.palette, palette);
  const rowBytes = Math.ceil((w * 2 * 4) / 8);
  for (let y = 0; y < h * 2; y++) {
    for (let x = 0; x < w * 2; x++) {
      const byte = png.pixels[y * rowBytes + (x >> 1)];
      const px = x & 1 ? byte & 15 : byte >> 4;
      assert.equal(px, pixels[(y >> 1) * w + (x >> 1)], `pixel ${x},${y}`);
    }
  }
});

test('every card the deck deals draws to a valid 1200 x 630 PNG under 40 KB, and decodes to what was drawn', () => {
  const rng = rngFromString('og');
  let n = 0, biggest = 0;
  const seen = new Set<string>();
  for (let i = 0; i < 400 && n < 120; i++) {
    const r = engine.roll({ ...DEFAULT_SETTINGS, weirdness: i % 3 === 0 ? 'unhinged' : 'fresh' }, {}, emptyRecent(), rng);
    if (!r.ok) continue;
    const known = know(engine.encode(r.idea))!;
    seen.add(known.spec.rarity);
    const bytes = renderCard(known.spec);
    biggest = Math.max(biggest, bytes.length);
    assert.ok(bytes.length < 40_000, `${known.code} is ${bytes.length} bytes`);
    if (n < 12) {
      const png = decode(bytes);
      assert.equal(png.width, 1200);
      assert.equal(png.height, 630);
      const { pixels, palette } = drawCard(known.spec);
      assert.deepEqual(png.palette, palette);
      const rowBytes = 600;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        assert.equal(png.pixels[y * 2 * rowBytes + x], pixels[y * W + x] * 17);
        assert.equal(png.pixels[(y * 2 + 1) * rowBytes + x], pixels[y * W + x] * 17);
      }
    }
    n++;
  }
  assert.ok(n >= 100);
  assert.ok(seen.size >= 3, `rarities seen: ${[...seen].join(', ')}`);
  console.log(`  ${n} cards, largest ${biggest} bytes, rarities ${[...seen].join(', ')}`);
});

test('each rarity has its own frame, so one idea has one look in the preview', () => {
  const base = know('STTI-FLSN-MO')!.spec;
  const frames = new Map<string, string>();
  for (const rarity of ['Common', 'Rare', 'Epic', 'Legendary'] as const) {
    const { pixels } = drawCard({ ...base, rarity });
    const edge = [...pixels.subarray(0, W * 12), ...pixels.subarray(W * (H - 12))].join('');
    frames.set(rarity, edge);
  }
  assert.equal(new Set(frames.values()).size, 4);
});

test('the pixel font draws, and text outside ASCII is folded and never throws', () => {
  assert.equal(asciiFold('You\u2019re a \u201Ccat\u201D \u2014 and 3\u00D7 faster\u2026'), `You're a "cat" - and 3x faster...`);
  assert.equal(asciiFold('caf\u00E9 \u{1F600}'), 'caf ');
  const spec = { ...DEFAULT_SPEC, title: 'x'.repeat(200), logline: 'word '.repeat(400), chips: DEFAULT_SPEC.chips.map((c) => ({ ...c, name: 'N'.repeat(80) })) };
  assert.ok(renderCard(spec).length > 100, 'absurdly long text still renders');
  const blank = drawCard({ ...DEFAULT_SPEC, title: '', logline: '' });
  assert.ok(blank.pixels.some((p) => p === 1), 'the code and chips still draw');
});

test('every card text the deck can put on a preview survives folding without losing a letter', () => {
  const dropped = new Map<string, number>();
  const check = (s: string) => {
    for (const ch of s) { const folded = asciiFold(ch); if (ch !== folded && /[\p{L}\p{N}]/u.test(ch) && !folded) dropped.set(ch, (dropped.get(ch) ?? 0) + 1); }
  };
  for (const slot of SLOTS) for (const c of engine.active[slot]) check(c.name);
  const rng = rngFromString('fold');
  for (let i = 0; i < 300; i++) {
    const r = engine.roll({ ...DEFAULT_SETTINGS }, {}, emptyRecent(), rng);
    if (!r.ok) continue;
    const k = know(engine.encode(r.idea))!;
    check(k.title); check(k.description);
  }
  assert.deepEqual([...dropped], [], 'letters that would vanish from a preview');
});

test('wrapping keeps words whole, respects the line count and marks a cut', () => {
  assert.deepEqual(wrap('one two three', 20, 3), ['one two three']);
  assert.deepEqual(wrap('one two three four five', 9, 5), ['one two', 'three', 'four five']);
  const cut = wrap('alpha beta gamma delta epsilon zeta eta theta', 11, 2);
  assert.equal(cut.length, 2);
  assert.ok(cut[1].endsWith('...'), cut.join(' | '));
  assert.ok(cut.every((l) => l.length <= 11), cut.join(' | '));
  assert.deepEqual(wrap('', 10, 2), []);
});

test('rendering is fast enough for a free-plan Worker (CPU time, not wall time)', () => {
  const rng = rngFromString('speed');
  const specs = [];
  while (specs.length < 200) {
    const r = engine.roll({ ...DEFAULT_SETTINGS }, {}, emptyRecent(), rng);
    if (r.ok) specs.push(know(engine.encode(r.idea))!.spec);
  }
  for (let i = 0; i < 20; i++) renderCard(specs[i]); // warm the JIT, as a Worker that has served a few requests is
  // Wall time on a busy laptop measures the scheduler. CPU time of this process measures the work.
  const ms: number[] = [];
  for (const s of specs) {
    const before = process.cpuUsage();
    renderCard(s);
    const d = process.cpuUsage(before);
    ms.push((d.user + d.system) / 1000);
  }
  ms.sort((a, b) => a - b);
  const p50 = ms[100], p95 = ms[190], max = ms[199];
  console.log(`  200 renders, Node CPU time: p50 ${p50.toFixed(2)} ms, p95 ${p95.toFixed(2)} ms, max ${max.toFixed(2)} ms`);
  assert.ok(p95 < 8, `p95 ${p95.toFixed(2)} ms is over the 8 ms budget`);
});


// ---- the machine in the preview -----------------------------------------------------------------------

const px = (pixels: Uint8Array, x: number, y: number): number => pixels[y * W + x];
// Six reels of 85 px with a 6 px gap, starting 6 px inside the window; the genre pair has its own strip below.
const REEL_X0 = 30, REEL_STEP = 91, REEL_W = 85;
const count = (pixels: Uint8Array, x0: number, y0: number, w: number, h: number, v: number): number => {
  let n = 0;
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (px(pixels, x, y) === v) n++;
  return n;
};

test('the preview is the machine: six cream reels, each with its mark on a tile, a payline, the names and the stamp', () => {
  const spec = know('STTI-FLSN-MO')!.spec;
  const { pixels, palette } = drawCard(spec);
  assert.equal(palette.length, 16, 'a 4-bit PNG holds sixteen colors');
  const REEL = palette.indexOf(0xf3eee4), LAMP = palette.indexOf(0xcf1f45), BULB = palette.indexOf(0xf8f3e6), GLASS = palette.indexOf(0x1d1a26);
  const BRASS = palette.indexOf(0xcdbf9f);
  const HUE = palette.indexOf(0xff7a59);
  for (let i = 0; i < 6; i++) {
    const x = REEL_X0 + i * REEL_STEP;
    const band = i < 5 ? HUE + i : BRASS; // the sixth reel is Art, which wears brass: the palette has no seventh hue
    // Art's tile is ink with a bone frame on it, so a look reads as a different kind of reel and not as a sixth card.
    const tileColor = i < 5 ? band : palette.indexOf(0x17151c);
    assert.equal(px(pixels, x + 3, 100), REEL, `reel ${i} is cream`);
    // The tile is 44 px, centred in the 85 px window: its inner corner as seen past a 4 px edge.
    assert.equal(px(pixels, x + 27, 107), tileColor, `reel ${i} has a tile in its own color`);
    assert.equal(px(pixels, x + 50, 85), band, `reel ${i} has its band`);
    assert.ok(count(pixels, x, 155, REEL_W, 8, palette.indexOf(0x17151c)) > 10, `the name under reel ${i} is in ink`);
  }
  // The payline runs behind the reels at the middle of their tiles, so it shows in the 6 px gaps between them.
  for (let i = 0; i < 5; i++) assert.equal(px(pixels, REEL_X0 + REEL_W + 2 + i * REEL_STEP, 123), LAMP, `the payline shows in the gap after reel ${i}`);
  assert.equal(px(pixels, 26, 123), LAMP, 'and in the margin at the left');
  assert.ok(count(pixels, 24, 30, 552, 34, BULB) > 100, 'the title is lit on the marquee');
  assert.ok(count(pixels, 24, 244, 380, 38, HUE) > 20 && px(pixels, 30, 248) === GLASS, 'the stamp plate carries the code in pair colors');
});

test('the genre pair has its own strip, ink paper with the pair in bone and the three readings in brass', () => {
  const spec = know('STTI-FLSN-MO')!.spec;
  const { pixels, palette } = drawCard(spec);
  const BRASS = palette.indexOf(0xcdbf9f), BULB = palette.indexOf(0xf8f3e6), GLASS = palette.indexOf(0x1d1a26);
  assert.equal(px(pixels, 30, 184), GLASS, 'the strip is ink paper');
  assert.equal(px(pixels, 33, 192), BRASS, 'a brass rule marks each half');
  assert.ok(count(pixels, 40, 186, 120, 8, BRASS) > 8, 'the first half is named');
  assert.ok(count(pixels, 40, 196, 120, 8, BULB) > 8, 'and its card is in bone');
  assert.ok(count(pixels, 330, 186, 160, 8, BRASS) > 8, 'the second half is named too');
  assert.ok(count(pixels, 24, 212, 552, 18, BRASS) > 40, 'the three readings sit under the pair');
  // With no pair in the link the strip still stands, and says the pair rides in the link.
  const none = drawCard({ ...spec, genre: null });
  assert.ok(count(none.pixels, 24, 212, 552, 18, palette.indexOf(0xcdbf9f)) > 40, 'the line says where the pair is');
});

test('with Spice off its reel is an empty dashed tile and the name under it says so', () => {
  const spec = know('STTI-FLSN-MO')!.spec;
  const off = { ...spec, chips: spec.chips.filter((c) => c.slot !== 'spice') };
  const { pixels, palette } = drawCard(off);
  const SPICE = palette.indexOf(0xb4e94a);
  const x = REEL_X0 + 4 * REEL_STEP;
  assert.notEqual(px(pixels, x + 43, 123), SPICE, 'no filled tile');
  assert.equal(px(pixels, x + 22, 101), SPICE, 'a dashed outline starts at the corner of where the tile would be');
  const BRASS = palette.indexOf(0xcdbf9f);
  assert.ok(count(pixels, x, 155, REEL_W, 8, BRASS) > 10, 'the name under the reel is OFF');
});

test('a long title wraps to two lines on the marquee and a huge one is cut, never spilling out of it', () => {
  const spec = { ...know('STTI-FLSN-MO')!.spec, title: 'Everything Disappears Underwater At Midnight Today Again And Again And Again' };
  const { pixels, palette } = drawCard(spec);
  const BULB = palette.indexOf(0xf8f3e6);
  assert.ok(count(pixels, 24, 30, 552, 34, BULB) > 100);
  assert.equal(count(pixels, 24, 72, 552, 8, BULB), 0, 'nothing of the title below the marquee');
  assert.equal(count(pixels, 0, 0, W, 22, BULB), 0, 'nothing above it');
  assert.equal(count(pixels, 0, 22, 24, 50, BULB) + count(pixels, W - 24, 22, 24, 50, BULB), 0, 'nothing of the title beside it, so it was wrapped and not run off both ends');
});

test('the preview pictures are pinned: one fixed card in each rarity, and one with Spice off, draw to the pixels that were looked at', () => {
  // Every pixel and every palette entry is hashed, so a nudged shape, a wrong frame color or a moved word fails here. When a
  // change to the picture is meant, render the five cards, look at them, and take the new hashes from this failure.
  const base = know('STTI-FLSN-MO')!.spec;
  const hash = (spec: typeof base): string => {
    const { pixels, palette } = drawCard(spec);
    return createHash('sha1').update(pixels).update(JSON.stringify(palette)).digest('hex').slice(0, 16);
  };
  assert.deepEqual(
    {
      Common: hash({ ...base, rarity: 'Common' }),
      Rare: hash({ ...base, rarity: 'Rare' }),
      Epic: hash({ ...base, rarity: 'Epic' }),
      Legendary: hash({ ...base, rarity: 'Legendary' }),
      NoSpice: hash({ ...base, chips: base.chips.filter((c) => c.slot !== 'spice') }),
    },
    { Common: 'a7053caa47199daa', Rare: '46fb5606c293bfc6', Epic: '1cdde3aea64cc764', Legendary: 'b78eeb4586494c78', NoSpice: '1d6eb172a113e385' },
  );
});

test('a title of 44 letters is set in two lines at the second size, the first as wide as the marquee allows, and never one line shrunk to the smallest size', () => {
  const spec = { ...know('STTI-FLSN-MO')!.spec, title: 'Everything Disappears Underwater At Midnight' };
  assert.equal(spec.title.length, 44);
  const { pixels, palette } = drawCard(spec);
  const BULB = palette.indexOf(0xf8f3e6);
  const rows = (y0: number, y1: number): { n: number; min: number; max: number } => {
    let n = 0, min = W, max = -1;
    for (let y = y0; y < y1; y++) for (let x = 24; x < W - 24; x++) if (px(pixels, x, y) === BULB) { n++; min = Math.min(min, x); max = Math.max(max, x); }
    return { n, min, max };
  };
  const first = rows(30, 46), second = rows(48, 64);
  assert.ok(first.n > 100 && second.n > 100, 'two lines of letters, one above the other');
  assert.ok(first.min < 60 && first.max > 540, `the first line runs nearly the width of the marquee (${first.min} to ${first.max})`);
  assert.equal(rows(22, 30).n + rows(64, 72).n, 0, 'nothing above or below the two lines');
});

test('a title is set as large as the marquee fits: 4, then 3, then 2 pixels per font pixel, then two lines, and it sits in the middle', () => {
  const base = know('STTI-FLSN-MO')!.spec;
  const BULB_AT = (title: string): { height: number; lines: number; mid: number } => {
    const { pixels, palette } = drawCard({ ...base, title });
    const bulb = palette.indexOf(0xf8f3e6);
    const hasRow: boolean[] = [];
    let min = W, max = -1;
    for (let y = 30; y < 66; y++) {
      let any = false;
      for (let x = 24; x < W - 24; x++) if (px(pixels, x, y) === bulb) { any = true; min = Math.min(min, x); max = Math.max(max, x); }
      hasRow.push(any);
    }
    const first = hasRow.indexOf(true), last = hasRow.lastIndexOf(true);
    let lines = 0;
    hasRow.forEach((v, i) => { if (v && !hasRow[i - 1]) lines++; });
    return { height: last - first + 1, lines, mid: (min + max) / 2 };
  };
  const unit = BULB_AT('H').height / 4;
  assert.ok(Number.isInteger(unit) && unit > 4, `one letter at size 4 is ${unit * 4} rows high`);
  for (const [letters, scale, lines] of [[1, 4, 1], [16, 4, 1], [17, 3, 1], [22, 3, 1], [23, 2, 1], [33, 2, 1]] as const) {
    const got = BULB_AT('H'.repeat(letters));
    assert.deepEqual({ height: got.height, lines: got.lines }, { height: unit * scale, lines }, `${letters} letters are set at size ${scale}`);
    assert.ok(Math.abs(got.mid - 298) <= 1.5, `${letters} letters sit in the middle of the marquee (${got.mid})`);
  }
  const two = BULB_AT(`${'H'.repeat(20)} ${'H'.repeat(20)}`);
  assert.equal(two.lines, 2, '41 letters no longer fit on a line at the smallest size');
  assert.ok(Math.abs(two.mid - 298) <= 1.5, `two lines sit in the middle too (${two.mid})`);
});
