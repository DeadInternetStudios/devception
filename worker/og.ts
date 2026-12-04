// The preview image for a link: 1200 x 630, drawn in a 600 x 315 grid of 16 flat colors and shown at double size.
// It is the machine from the page: the idea's title on the marquee, five cream reels with the slot's own shape on a tile in
// its hue, the five card names on the readout, the code on a stamp and the rarity. There is no emoji here, the renderer only
// has an 8 x 8 pixel font, so a reel shows its slot's shape (triangle, diamond, square, circle, star) and the name sits below.

import { GLYPHS } from './pixelfont.ts';
import { encodeDoubled } from './png.ts';

export const W = 600;
export const H = 315;

export interface CardSpec {
  title: string;
  logline: string;
  code: string; // without DC-
  rarity: 'Common' | 'Rare' | 'Epic' | 'Legendary';
  chips: { slot: 'verb' | 'twist' | 'pressure' | 'world' | 'spice'; name: string }[];
  theme: { bg: string; ink: string; a: string; b: string };
}

const SLOT_HUE: Record<string, number> = { verb: 0xff7a59, twist: 0xb592ff, pressure: 0xffc53d, world: 0x3ccfc0, spice: 0xb4e94a };
// The machine's own colors, the same as the page's cabinet tokens.
const LACQUER = 0x5a1a2f;
const BRASS_C = 0xcaa86a;
const GLASS_C = 0x14101a;
const REEL_C = 0xf3eee4;
const REEL_INK_C = 0x17151c;
const BULB_C = 0xffe9b8;
const LAMP_C = 0xcf1f45;
const SLOT_ORDER = ['verb', 'twist', 'pressure', 'world', 'spice'] as const;

const rgb = (h: string): number => parseInt(h.replace('#', ''), 16);

/** The deck writes straight and curly quotes, dashes and the odd symbol. The pixel font has ASCII only. */
export function asciiFold(s: string): string {
  return s
    .replace(/[\u2018\u2019\u201B]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014\u2212]/g, '-')
    .replace(/\u2026/g, '...').replace(/\u00D7/g, 'x').replace(/\u00A0/g, ' ')
    .replace(/[^\x20-\x7E]/g, '');
}

/** The glyph rows as bytes, read once. */
const GLYPH_BYTES = Uint8Array.from({ length: GLYPHS.length / 2 }, (_, i) => parseInt(GLYPHS.substr(i * 2, 2), 16));

/** One canvas for the life of the isolate. A render is synchronous, so two requests never draw on it at once, and
 *  not allocating 190 KB per image keeps garbage collection out of the render time. */
const SHARED = new Uint8Array(W * H);

class Canvas {
  px = SHARED;
  fill(c: number): void { this.px.fill(c); }
  rect(x: number, y: number, w: number, h: number, c: number): void {
    const x0 = Math.max(0, x), x1 = Math.min(W, x + w), y0 = Math.max(0, y), y1 = Math.min(H, y + h);
    for (let j = y0; j < y1; j++) this.px.fill(c, j * W + x0, j * W + x1);
  }
  /** A rectangle with its four corners cut by `r` pixels in steps, so it reads as rounded on a pixel grid. */
  plate(x: number, y: number, w: number, h: number, c: number, r = 2): void {
    this.rect(x + r, y, w - r * 2, h, c);
    this.rect(x, y + r, w, h - r * 2, c);
    if (r >= 2) this.rect(x + 1, y + 1, w - 2, h - 2, c);
  }
  disc(cx: number, cy: number, r: number, c: number): void {
    for (let j = -r; j <= r; j++) {
      const half = Math.round(Math.sqrt(Math.max(0, r * r - (j + 0.5) * (j + 0.5))));
      this.rect(cx - half, cy + j, half * 2, 1, c);
    }
  }
  /** Fill a polygon, even-odd, one pixel row at a time. */
  poly(pts: readonly (readonly [number, number])[], c: number): void {
    const ys = pts.map((p) => p[1]);
    for (let y = Math.ceil(Math.min(...ys)); y <= Math.floor(Math.max(...ys)); y++) {
      const xs: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const [x1, y1] = pts[i];
        const [x2, y2] = pts[(i + 1) % pts.length];
        if ((y1 <= y + 0.5 && y2 > y + 0.5) || (y2 <= y + 0.5 && y1 > y + 0.5)) xs.push(x1 + ((y + 0.5 - y1) / (y2 - y1)) * (x2 - x1));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) this.rect(Math.round(xs[i]), y, Math.round(xs[i + 1]) - Math.round(xs[i]), 1, c);
    }
  }
  /** Draw ASCII text with its top-left at (x, y). Each glyph is 8 wide at scale 1. Returns the width drawn. */
  text(s: string, x: number, y: number, scale: number, c: number): number {
    let cx = x;
    for (let k = 0; k < s.length; k++) {
      const code = s.charCodeAt(k);
      const g = code >= 32 && code <= 126 ? (code - 32) * 8 : 0;
      for (let row = 0; row < 8; row++) {
        const bits = GLYPH_BYTES[g + row];
        if (!bits) continue;
        for (let col = 0; col < 8; col++) if (bits & (0x80 >> col)) this.rect(cx + col * scale, y + row * scale, scale, scale, c);
      }
      cx += 8 * scale;
    }
    return cx - x;
  }
}

/** The slot's own shape, the same five as the page's pips. */
function pip(c: Canvas, slot: number, cx: number, cy: number, r: number, color: number): void {
  switch (slot) {
    case 0: c.poly([[cx, cy - r], [cx + r, cy + r * 0.85], [cx - r, cy + r * 0.85]], color); break;
    case 1: c.poly([[cx, cy - r], [cx + r, cy], [cx, cy + r], [cx - r, cy]], color); break;
    case 2: c.rect(Math.round(cx - r * 0.85), Math.round(cy - r * 0.85), Math.round(r * 1.7), Math.round(r * 1.7), color); break;
    case 3: c.disc(cx, cy, r, color); break;
    default: {
      const k = 0.38;
      c.poly([[cx, cy - r], [cx + r * k, cy - r * k], [cx + r, cy], [cx + r * k, cy + r * k], [cx, cy + r], [cx - r * k, cy + r * k], [cx - r, cy], [cx - r * k, cy - r * k]], color);
    }
  }
}

/** Break `s` into lines of at most `chars` characters at spaces. A line that cannot fit is cut. */
export function wrap(s: string, chars: number, maxLines: number): string[] {
  const lines: string[] = [];
  let line = '';
  const words = s.split(/\s+/).filter(Boolean);
  for (let i = 0; i < words.length; i++) {
    const w = words[i].length > chars ? `${words[i].slice(0, chars - 1)}.` : words[i];
    if (!line) line = w;
    else if (line.length + 1 + w.length <= chars) line += ` ${w}`;
    else {
      lines.push(line);
      line = w;
    }
    if (lines.length === maxLines) break;
  }
  if (lines.length < maxLines && line) lines.push(line);
  else if (lines.length === maxLines && (line || words.length)) {
    const last = lines[maxLines - 1];
    const consumed = lines.join(' ').split(' ').length;
    if (consumed < words.length || line) lines[maxLines - 1] = last.length > chars - 3 ? `${last.slice(0, chars - 3)}...` : `${last}...`;
  }
  return lines;
}

/** The logical picture and its palette. Split from `renderCard` so tests can compare it with a decoded PNG. */
export function drawCard(spec: CardSpec): { pixels: Uint8Array; palette: number[] } {
  // Sixteen colors, which is all a 4-bit PNG holds: the world's own two (the margin and the frame), the machine's seven,
  // the five slot hues and the world's two accents.
  const palette = [
    rgb(spec.theme.bg), rgb(spec.theme.ink), LACQUER, BRASS_C, GLASS_C, REEL_C, REEL_INK_C, BULB_C, LAMP_C,
    SLOT_HUE.verb, SLOT_HUE.twist, SLOT_HUE.pressure, SLOT_HUE.world, SLOT_HUE.spice, rgb(spec.theme.a), rgb(spec.theme.b),
  ];
  const BG = 0, INK = 1, LACQ = 2, BRASS = 3, GLASS = 4, REEL = 5, RINK = 6, BULB = 7, LAMP = 8, HUE = 9, A = 14, B = 15;

  const c = new Canvas();
  c.fill(BG);

  // Frame in the margin: structure, not color, says how rare it is. Common one rule, Rare two, Epic two and corner brackets,
  // Legendary a foil edge of the five slot hues.
  const r = spec.rarity;
  if (r === 'Legendary') {
    for (let x = 0; x < W; x += 12) { const k = HUE + ((x / 12) % 5); c.rect(x, 0, 12, 5, k); c.rect(x, H - 5, 12, 5, k); }
    for (let y = 0; y < H; y += 12) { const k = HUE + ((y / 12) % 5); c.rect(0, y, 5, 12, k); c.rect(W - 5, y, 5, 12, k); }
    c.rect(7, 7, W - 14, 1, BRASS); c.rect(7, H - 8, W - 14, 1, BRASS); c.rect(7, 7, 1, H - 14, BRASS); c.rect(W - 8, 7, 1, H - 14, BRASS);
  } else {
    c.rect(0, 0, W, 2, INK); c.rect(0, H - 2, W, 2, INK); c.rect(0, 0, 2, H, INK); c.rect(W - 2, 0, 2, H, INK);
    if (r !== 'Common') { c.rect(6, 6, W - 12, 1, INK); c.rect(6, H - 7, W - 12, 1, INK); c.rect(6, 6, 1, H - 12, INK); c.rect(W - 7, 6, 1, H - 12, INK); }
    if (r === 'Epic') {
      for (const [x, y, sx, sy] of [[0, 0, 1, 1], [W, 0, -1, 1], [0, H, 1, -1], [W, H, -1, -1]] as const) {
        c.rect(sx > 0 ? x : x - 26, sy > 0 ? y : y - 5, 26, 5, BRASS);
        c.rect(sx > 0 ? x : x - 5, sy > 0 ? y : y - 26, 5, 26, BRASS);
      }
    }
  }

  // The cabinet: lacquer in a brass rim.
  const cx0 = 14, cy0 = 14;
  c.plate(cx0, cy0, W - 28, H - 28, BRASS, 5);
  c.plate(cx0 + 3, cy0 + 3, W - 34, H - 34, LACQ, 4);

  // Marquee: the idea's title, with a chase of bulbs above and below in the rolled world's two accent colors.
  const mx = 24, mw = W - 48;
  c.plate(mx, 22, mw, 50, GLASS, 3);
  for (let x = mx + 8, i = 0; x < mx + mw - 6; x += 12, i++) { c.rect(x, 25, 3, 3, i % 2 ? A : B); c.rect(x, 66, 3, 3, i % 2 ? B : A); }
  const title = asciiFold(spec.title).toUpperCase();
  const room = mw - 16;
  let scale = 4;
  while (scale > 2 && title.length * 8 * scale > room) scale--;
  const titleLines = title.length * 8 * scale <= room ? [title] : wrap(title, Math.floor(room / 16), 2);
  const lineH = 8 * scale + 2;
  let ty = 47 - Math.round((titleLines.length * lineH - 2) / 2);
  for (const line of titleLines) { c.text(line, mx + Math.round((mw - line.length * 8 * scale) / 2), ty, scale, BULB); ty += lineH; }

  // The reels: five cream windows behind glass, each with a slot-hued band, its slot's name, and its shape on a tile.
  c.plate(mx, 80, mw, 112, GLASS, 3);
  const reelW = 100, step = 106, rx0 = mx + 14;
  c.rect(mx + 4, 136, mw - 8, 2, LAMP); // the payline
  c.poly([[mx + 2, 131], [mx + 11, 137], [mx + 2, 143]], LAMP);
  c.poly([[mx + mw - 2, 131], [mx + mw - 11, 137], [mx + mw - 2, 143]], LAMP);
  SLOT_ORDER.forEach((slot, i) => {
    const x = rx0 + i * step;
    c.plate(x, 86, reelW, 100, REEL, 2);
    c.rect(x, 86, reelW, 4, HUE + i);
    const label = slot.toUpperCase();
    c.text(label, x + Math.round((reelW - label.length * 8) / 2), 94, 1, RINK);
    const has = spec.chips.some((k) => k.slot === slot);
    if (has) {
      c.plate(x + 20, 108, 60, 60, HUE + i, 4);
      pip(c, i, x + 50, 138, 18, RINK);
    } else {
      // Spice off: an empty dashed tile, as on the page.
      for (let d = 0; d < 60; d += 8) { c.rect(x + 20 + d, 108, 4, 2, HUE + i); c.rect(x + 20 + d, 166, 4, 2, HUE + i); c.rect(x + 20, 108 + d, 2, 4, HUE + i); c.rect(x + 78, 108 + d, 2, 4, HUE + i); }
    }
  });

  // The readout: the five names in their slot's hue, whole.
  c.plate(mx, 198, mw, 40, GLASS, 3);
  const perLine = Math.floor(reelW / 8);
  SLOT_ORDER.forEach((slot, i) => {
    const x = rx0 + i * step;
    const chip = spec.chips.find((k) => k.slot === slot);
    const lines = chip ? wrap(asciiFold(chip.name), perLine, 2) : ['NO SPICE'];
    lines.forEach((line, j) => c.text(line, x + Math.round((reelW - line.length * 8) / 2), 204 + j * 14 - (lines.length === 1 ? -7 : 0), 1, chip ? HUE + i : BRASS));
  });

  // Footer: the code on its stamp, in the pair colors the page uses, and the rarity beside it. The code is the artifact.
  const stamp = `DC-${spec.code}`;
  c.plate(mx, 246, stamp.length * 24 + 16, 38, GLASS, 3);
  let sx = mx + 8;
  const PAIR_SLOT = [0, 0, 1, 1, -1, 2, 2, 3, 3, -1, 4, 4]; // which slot each character of the code belongs to; -1 is a dash
  for (let k = 0; k < stamp.length; k++) {
    const slot = k < 3 ? -1 : (PAIR_SLOT[k - 3] ?? -1);
    c.text(stamp[k], sx, 253, 3, slot < 0 ? BRASS : HUE + slot);
    sx += 24;
  }
  const tag = asciiFold(spec.rarity).toUpperCase();
  const tagX = W - 24 - tag.length * 16;
  c.text(tag, tagX, 257, 2, r === 'Common' ? REEL : r === 'Rare' ? BRASS : BULB);
  pip(c, 4, tagX - 14, 264, 7, r === 'Common' ? REEL : r === 'Rare' ? BRASS : BULB);
  c.text('DEVCEPTION.COM', mx + 4, 288, 1, BRASS);
  return { pixels: c.px, palette };
}

export function renderCard(spec: CardSpec): Uint8Array {
  const { pixels, palette } = drawCard(spec);
  return encodeDoubled(pixels, W, H, palette);
}
