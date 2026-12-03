// The share card: a 1080 x 1350 PNG drawn on a canvas from the same tokens as the page. The rolled world's palette is the
// background, the five cards are chips in their slot hues, and the rarity is the frame. It is made in the browser on demand,
// so serving it costs nothing.

import type { Idea, Settings, SlotName } from '../core/types.ts';
import { SLOTS } from '../core/types.ts';
import type { Pitch } from '../core/pitch.ts';
import type { Origin } from '../core/state.ts';
import { ORIGIN, ideaPath } from '../core/share.ts';
import { metaLine } from './views.ts';

const W = 1080;
const H = 1350;
const EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
const DISPLAY = '"Bricolage Grotesque", system-ui, sans-serif';
const MONO = '"DM Mono", ui-monospace, Menlo, monospace';
const PLANE = '#0f0e13';

function hue(name: SlotName): string {
  return getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim() || '#fff';
}

function wrap(g: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (g.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

function foil(g: CanvasRenderingContext2D): CanvasGradient {
  const colors = (['verb', 'twist', 'pressure', 'world', 'spice'] as SlotName[]).map(hue);
  const grad = typeof g.createConicGradient === 'function' ? g.createConicGradient(0.4, W / 2, H / 2) : g.createLinearGradient(0, 0, W, H);
  [...colors, colors[0]].forEach((c, i, a) => grad.addColorStop(i / (a.length - 1), c));
  return grad;
}

function pipPath(g: CanvasRenderingContext2D, slot: SlotName, cx: number, cy: number, r: number): void {
  g.beginPath();
  switch (slot) {
    case 'verb': g.moveTo(cx, cy - r); g.lineTo(cx + r, cy + r * 0.85); g.lineTo(cx - r, cy + r * 0.85); break;
    case 'twist': g.moveTo(cx, cy - r); g.lineTo(cx + r, cy); g.lineTo(cx, cy + r); g.lineTo(cx - r, cy); break;
    case 'pressure': g.rect(cx - r * 0.85, cy - r * 0.85, r * 1.7, r * 1.7); break;
    case 'world': g.arc(cx, cy, r, 0, Math.PI * 2); break;
    case 'spice': {
      const k = 0.38;
      g.moveTo(cx, cy - r); g.lineTo(cx + r * k, cy - r * k); g.lineTo(cx + r, cy); g.lineTo(cx + r * k, cy + r * k);
      g.lineTo(cx, cy + r); g.lineTo(cx - r * k, cy + r * k); g.lineTo(cx - r, cy); g.lineTo(cx - r * k, cy - r * k);
      break;
    }
  }
  g.closePath();
}

export async function drawShareCard(idea: Idea, pitch: Pitch, settings: Settings, origin: Origin): Promise<HTMLCanvasElement> {
  await Promise.all([
    document.fonts.load(`800 120px ${DISPLAY}`), document.fonts.load(`600 40px ${DISPLAY}`), document.fonts.load(`700 34px ${DISPLAY}`),
    document.fonts.load(`500 30px ${MONO}`),
  ]).catch(() => undefined);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d')!;
  const t = pitch.theme;

  g.fillStyle = t.bg;
  g.fillRect(0, 0, W, H);

  // Rarity frame, structure and not hue (Legendary's foil is all five slot hues at once).
  const inset = 36;
  g.lineWidth = 4;
  g.strokeStyle = `${t.ink}66`;
  rr(g, inset, inset, W - inset * 2, H - inset * 2, 40); g.stroke();
  if (pitch.rarity !== 'Common') { g.strokeStyle = t.ink; g.lineWidth = 3; rr(g, inset + 14, inset + 14, W - (inset + 14) * 2, H - (inset + 14) * 2, 28); g.stroke(); }
  if (pitch.rarity === 'Epic' || pitch.rarity === 'Legendary') {
    g.strokeStyle = t.ink; g.lineWidth = 10; g.lineCap = 'round';
    const L = 70, o = inset - 4;
    for (const [x, y, dx, dy] of [[o, o, 1, 1], [W - o, o, -1, 1], [o, H - o, 1, -1], [W - o, H - o, -1, -1]] as const) {
      g.beginPath(); g.moveTo(x, y + dy * L); g.lineTo(x, y); g.lineTo(x + dx * L, y); g.stroke();
    }
  }
  if (pitch.rarity === 'Legendary') { g.strokeStyle = foil(g); g.lineWidth = 12; rr(g, inset - 6, inset - 6, W - (inset - 6) * 2, H - (inset - 6) * 2, 46); g.stroke(); }

  const left = 96;
  const inner = W - left * 2;

  // Stamp plate and rarity.
  const code = pitch.code;
  const pairs = [code.slice(0, 2), code.slice(2, 4), code.slice(5, 7), code.slice(7, 9), code.slice(10, 12)];
  g.font = `500 34px ${MONO}`;
  const cw = g.measureText('M').width;
  const stampText = 'DC-' + pairs[0] + pairs[1] + '-' + pairs[2] + pairs[3] + '-' + pairs[4];
  const plateW = Math.ceil(cw * stampText.length + 40);
  g.fillStyle = PLANE;
  rr(g, left, 96, plateW, 64, 12); g.fill();
  g.textBaseline = 'middle';
  let x = left + 20;
  const seq: [string, string][] = [['DC-', '#a8a3b3'], [pairs[0], hue('verb')], [pairs[1], hue('twist')], ['-', '#a8a3b3'], [pairs[2], hue('pressure')], [pairs[3], hue('world')], ['-', '#a8a3b3'], [pairs[4], hue('spice')]];
  for (const [txt, col] of seq) { g.fillStyle = col; g.fillText(txt, x, 129); x += cw * txt.length; }
  g.fillStyle = t.ink;
  g.font = `700 30px ${DISPLAY}`;
  g.textAlign = 'right';
  g.fillText(pitch.rarity.toUpperCase(), W - left, 129);
  g.textAlign = 'left';

  // Meta line.
  g.font = `500 28px ${MONO}`;
  g.globalAlpha = 0.8;
  g.fillStyle = t.ink;
  g.fillText(metaLine(origin, settings).toUpperCase(), left, 206);
  g.globalAlpha = 1;

  // Chips are anchored to the bottom; title and logline use what is left above them.
  const chipH = 66, chipGap = 10;
  const chipsH = chipH * 5 + chipGap * 4;
  const footerY = H - 120;
  const chipsTop = footerY - 36 - chipsH;
  const textTop = 244;
  const textBottom = chipsTop - 28;

  // Title: as large as fits in three lines.
  let size = 128, lines: string[] = [];
  const title = pitch.title.toUpperCase();
  for (; size >= 64; size -= 4) {
    g.font = `800 ${size}px ${DISPLAY}`;
    lines = wrap(g, title, inner);
    if (lines.length <= 3 && lines.every((l) => g.measureText(l).width <= inner)) break;
  }
  g.fillStyle = t.ink;
  g.textBaseline = 'alphabetic';
  const lead = size * 0.94;
  lines.forEach((l, i) => g.fillText(l, left, textTop + size * 0.86 + i * lead));
  let y = textTop + lines.length * lead + 30;

  // Logline.
  g.font = `500 38px ${DISPLAY}`;
  const lh = 54;
  const room = Math.max(2, Math.floor((textBottom - y) / lh));
  let ll = wrap(g, pitch.logline, inner);
  if (ll.length > room) { ll = ll.slice(0, room); ll[room - 1] = `${ll[room - 1].replace(/[\s,.;:]+\S*$/, '')}…`; }
  ll.forEach((l, i) => g.fillText(l, left, y + 38 + i * lh));

  // The five cards.
  SLOTS.forEach((slot, i) => {
    const card = idea[slot];
    const cy = chipsTop + i * (chipH + chipGap);
    g.fillStyle = PLANE;
    rr(g, left, cy, inner, chipH, 14); g.fill();
    g.fillStyle = hue(slot);
    rr(g, left + 8, cy + 8, 50, 50, 8); g.fill();
    g.font = `30px ${EMOJI}`;
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.fillStyle = '#000';
    g.fillText(card?.emoji ?? '–', left + 33, cy + chipH / 2 + 2);
    g.textAlign = 'left';
    pipPath(g, slot, left + 90, cy + chipH / 2, 9);
    g.fillStyle = hue(slot); g.fill();
    g.font = `700 24px ${DISPLAY}`;
    g.fillText(slot.toUpperCase(), left + 112, cy + chipH / 2 + 1);
    g.font = `700 32px ${DISPLAY}`;
    g.fillStyle = '#f3eee4';
    let name = card?.name ?? 'No spice';
    const maxName = inner - 300;
    while (g.measureText(name).width > maxName && name.length > 4) name = `${name.slice(0, -2)}…`;
    g.fillText(name, left + 290, cy + chipH / 2 + 1);
  });

  // Footer: the link is the call to action.
  g.textBaseline = 'alphabetic';
  g.fillStyle = t.ink;
  g.font = `500 34px ${MONO}`;
  const url = `${ORIGIN.replace('https://', '')}${ideaPath(pitch.code)}`;
  g.fillText(url, left, footerY + 22);
  g.font = `700 24px ${DISPLAY}`;
  g.globalAlpha = 0.85;
  g.textAlign = 'right';
  g.fillText('ROLL YOUR OWN', W - left, footerY + 22);
  g.globalAlpha = 1;
  g.textAlign = 'left';
  return canvas;
}

export const toBlob = (c: HTMLCanvasElement): Promise<Blob> =>
  new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('canvas is empty'))), 'image/png'));
