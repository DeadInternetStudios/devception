// The preview image for a link: 1200 x 630, drawn in a 600 x 315 grid of flat colors and shown at double size.
// It carries the same facts as the page: title, logline, the five cards, rarity and the code. There is no emoji here,
// the renderer only has an 8 x 8 pixel font, so the cards are chips in their slot color with the name on them.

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
const DARK = 0x17151c;
const GOLD = 0xffc53d;

const rgb = (h: string): number => parseInt(h.replace('#', ''), 16);
const mix = (a: number, b: number, t: number): number => {
  const ch = (s: number): number => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};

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
  const bg = rgb(spec.theme.bg);
  const ink = rgb(spec.theme.ink);
  const a = rgb(spec.theme.a);
  const b = rgb(spec.theme.b);
  const palette = [
    bg, ink, mix(ink, bg, 0.42), mix(bg, ink, 0.09), a, b,
    SLOT_HUE.verb, SLOT_HUE.twist, SLOT_HUE.pressure, SLOT_HUE.world, SLOT_HUE.spice, DARK, GOLD, mix(GOLD, 0x000000, 0.35), mix(ink, bg, 0.7), 0xffffff,
  ];
  const BG = 0, INK = 1, MUTED = 2, PANEL = 3, A = 4, B = 5, DARKI = 11, GOLDI = 12, GOLD2 = 13, LINE = 14;
  const slotIdx: Record<string, number> = { verb: 6, twist: 7, pressure: 8, world: 9, spice: 10 };

  const c = new Canvas();
  c.fill(BG);

  // Frame: structure, not color, says how rare it is. Common one rule, Rare two, Epic two and corner brackets, Legendary a foil edge.
  const r = spec.rarity;
  if (r === 'Legendary') {
    c.rect(0, 0, W, 5, GOLDI); c.rect(0, H - 5, W, 5, GOLDI); c.rect(0, 0, 5, H, GOLDI); c.rect(W - 5, 0, 5, H, GOLDI);
    for (let x = 0; x < W; x += 12) { c.rect(x, 0, 6, 5, GOLD2); c.rect(x + 3, H - 5, 6, 5, GOLD2); }
    for (let y = 0; y < H; y += 12) { c.rect(0, y, 5, 6, GOLD2); c.rect(W - 5, y + 3, 5, 6, GOLD2); }
    c.rect(9, 9, W - 18, 1, GOLDI); c.rect(9, H - 10, W - 18, 1, GOLDI); c.rect(9, 9, 1, H - 18, GOLDI); c.rect(W - 10, 9, 1, H - 18, GOLDI);
  } else {
    const rule = r === 'Common' ? LINE : INK;
    c.rect(0, 0, W, 2, rule); c.rect(0, H - 2, W, 2, rule); c.rect(0, 0, 2, H, rule); c.rect(W - 2, 0, 2, H, rule);
    if (r !== 'Common') {
      c.rect(6, 6, W - 12, 1, MUTED); c.rect(6, H - 7, W - 12, 1, MUTED); c.rect(6, 6, 1, H - 12, MUTED); c.rect(W - 7, 6, 1, H - 12, MUTED);
    }
    if (r === 'Epic') {
      for (const [x, y, sx, sy] of [[0, 0, 1, 1], [W, 0, -1, 1], [0, H, 1, -1], [W, H, -1, -1]] as const) {
        c.rect(sx > 0 ? x : x - 24, sy > 0 ? y : y - 4, 24, 4, GOLDI); // the arm along the edge
        c.rect(sx > 0 ? x : x - 4, sy > 0 ? y : y - 24, 4, 24, GOLDI); // the arm down the side
      }
    }
  }

  const left = 22;
  const textW = W - left * 2;
  c.text('DEVCEPTION', left, 18, 1, MUTED);
  const tag = asciiFold(spec.rarity).toUpperCase();
  c.text(tag, W - left - tag.length * 8, 18, 1, r === 'Common' ? MUTED : r === 'Legendary' || r === 'Epic' ? GOLDI : INK);

  // Title: as large as fits on one or two lines.
  const title = asciiFold(spec.title).toUpperCase();
  let scale = 5;
  let lines = [title];
  for (; scale >= 3; scale--) {
    const per = Math.floor(textW / (8 * scale));
    if (title.length <= per) { lines = [title]; break; }
    const two = wrap(title, per, 2);
    if (two.join(' ') === title) { lines = two; break; }
  }
  if (scale < 3) { scale = 3; lines = wrap(title, Math.floor(textW / 24), 2); }
  let y = 40;
  for (const line of lines) { c.text(line, left, y, scale, INK); y += 8 * scale + 4; }
  c.rect(left, y + 2, 64, 3, A);
  c.rect(left + 68, y + 2, 24, 3, B);

  // Logline.
  y += 16;
  const maxLines = Math.max(2, Math.min(5, Math.floor((H - 104 - y) / 13)));
  for (const line of wrap(asciiFold(spec.logline), Math.floor(textW / 8), maxLines)) { c.text(line, left, y, 1, INK); y += 13; }

  // The five cards as chips.
  const gap = 5;
  const chipW = Math.floor((textW - gap * 4) / 5);
  const chipY = H - 88;
  const perLine = Math.floor((chipW - 8) / 8);
  spec.chips.forEach((chip, i) => {
    const x = left + i * (chipW + gap);
    c.rect(x, chipY, chipW, 40, PANEL);
    c.rect(x, chipY, chipW, 4, slotIdx[chip.slot]);
    c.text(chip.slot.toUpperCase(), x + 5, chipY + 8, 1, MUTED);
    wrap(asciiFold(chip.name), perLine, 2).forEach((line, j) => c.text(line, x + 5, chipY + 19 + j * 10, 1, INK));
  });

  // Footer: the code is the artifact.
  c.text(`DC-${spec.code}`, left, H - 34, 2, INK);
  const site = 'DEVCEPTION.COM';
  c.text(site, W - left - site.length * 8, H - 28, 1, MUTED);
  void DARKI;
  return { pixels: c.px, palette };
}

export function renderCard(spec: CardSpec): Uint8Array {
  const { pixels, palette } = drawCard(spec);
  return encodeDoubled(pixels, W, H, palette);
}
