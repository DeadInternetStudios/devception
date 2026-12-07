// The share card: a 1080 x 1350 PNG drawn on a canvas from the same tokens as the page. It is the slot machine: the title on
// the marquee, six cream reels (the five idea slots and the Art style), the names under them, the genre pair on its own strip
// with the three readings, the code on its stamp and the one-sentence hook. The rolled world's palette is the margin and the
// bulbs, and the rarity is the frame. It wears the cabinet skin the visitor chose. It is made in the browser on demand, so
// serving it costs nothing.

import type { Idea, Settings, SlotName } from '../core/types.ts';
import type { Pitch } from '../core/pitch.ts';
import { looksOf } from '../core/looks.ts';
import { ORIGIN, ideaPath } from '../core/share.ts';
import { SLOT_LABEL } from './reels.ts';

const W = 1080;
const H = 1350;
const EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
const DISPLAY = '"Bricolage Grotesque", system-ui, sans-serif';
const MONO = '"DM Mono", ui-monospace, Menlo, monospace';

/** The reels in the order the page deals them: the five idea slots, then the Art style. */
const REELS: readonly (SlotName | 'art')[] = ['verb', 'twist', 'pressure', 'world', 'spice', 'art'];

const tok = (name: string): string => getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim() || '#fff';
const hue = (slot: SlotName | 'art'): string => tok(slot);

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

/** Largest size in `sizes` at which `text` fits `maxW`, so a long card name shrinks instead of running out of its window. */
function fit(g: CanvasRenderingContext2D, text: string, maxW: number, sizes: number[], font: (size: number) => string): number {
  for (const s of sizes) { g.font = font(s); if (g.measureText(text).width <= maxW) return s; }
  const last = sizes[sizes.length - 1];
  g.font = font(last);
  return last;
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

/** Art's mark: a picture frame with a hill and a sun, so a look is not read as a sixth card. */
function frameMark(g: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  const w = r * 2, h = r * 1.6;
  g.beginPath();
  g.rect(cx - w / 2, cy - h / 2, w, h);
  g.rect(cx - w / 2 + 8, cy - h / 2 + 8, w - 16, h - 16);
  g.arc(cx + w / 2 - 24, cy - h / 2 + 26, 9, 0, Math.PI * 2);
  g.moveTo(cx - w / 2 + 10, cy + h / 2 - 10);
  g.lineTo(cx - w / 2 + w * 0.42, cy - h * 0.06);
  g.lineTo(cx + w / 2 - 10, cy + h / 2 - 10);
}

export async function drawShareCard(
  idea: Idea,
  pitch: Pitch,
  look: Pick<Settings, 'art' | 'vibe' | 'mechanic'>,
): Promise<HTMLCanvasElement> {
  const looks = looksOf(look);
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

  // The cabinet, in the colors the page is wearing: enamel in a darker rim, an ink well behind the reels, a pale lamp for the lit letters.
  const [LACQ, BRASS, GLASS, REEL, RINK, BULB, LAMP, INK, MUTED] = ['body', 'body-lo', 'well', 'reel', 'reel-ink', 'body-hi', 'lamp', 'body-ink', 'body-muted'].map(tok);
  const cabX = 72, cabY = 72, cabW = W - 144, cabH = H - 144;
  g.fillStyle = BRASS; rr(g, cabX, cabY, cabW, cabH, 48); g.fill();
  g.fillStyle = LACQ; rr(g, cabX + 8, cabY + 8, cabW - 16, cabH - 16, 42); g.fill();
  const left = cabX + 40;
  const inner = cabW - 80;

  // Stamp plate and rarity.
  const code = pitch.code;
  const pairs = [code.slice(0, 2), code.slice(2, 4), code.slice(5, 7), code.slice(7, 9), code.slice(10, 12)];
  g.font = `500 34px ${MONO}`;
  const cw = g.measureText('M').width;
  const stampText = 'DC-' + pairs[0] + pairs[1] + '-' + pairs[2] + pairs[3] + '-' + pairs[4];
  const plateW = Math.ceil(cw * stampText.length + 40);
  const rowY = cabY + 40;
  g.fillStyle = GLASS;
  rr(g, left, rowY, plateW, 64, 12); g.fill();
  g.textBaseline = 'middle';
  let x = left + 20;
  const seq: [string, string][] = [['DC-', '#a8a3b3'], [pairs[0], hue('verb')], [pairs[1], hue('twist')], ['-', '#a8a3b3'], [pairs[2], hue('pressure')], [pairs[3], hue('world')], ['-', '#a8a3b3'], [pairs[4], hue('spice')]];
  for (const [txt, col] of seq) { g.fillStyle = col; g.fillText(txt, x, rowY + 33); x += cw * txt.length; }
  g.fillStyle = pitch.rarity === 'Common' ? REEL : pitch.rarity === 'Rare' ? BRASS : BULB;
  g.font = `700 32px ${DISPLAY}`;
  g.textAlign = 'right';
  g.fillText(pitch.rarity.toUpperCase(), left + inner, rowY + 33);
  g.textAlign = 'left';

  // Marquee: the idea's title in lit letters, with a chase of bulbs in the world's two accent colors.
  const mqY = rowY + 64 + 22, mqH = 240;
  g.fillStyle = GLASS; rr(g, left, mqY, inner, mqH, 22); g.fill();
  for (let bx = left + 30, i = 0; bx < left + inner - 20; bx += 36, i++) {
    g.fillStyle = i % 2 ? t.a : t.b; g.beginPath(); g.arc(bx, mqY + 24, 7, 0, Math.PI * 2); g.fill();
    g.fillStyle = i % 2 ? t.b : t.a; g.beginPath(); g.arc(bx, mqY + mqH - 24, 7, 0, Math.PI * 2); g.fill();
  }
  let size = 124, lines: string[] = [];
  const title = pitch.title.toUpperCase();
  const room = inner - 60;
  for (; size > 52; size -= 4) {
    g.font = `800 ${size}px ${DISPLAY}`;
    lines = wrap(g, title, room);
    if (lines.length <= 2 && lines.every((l) => g.measureText(l).width <= room) && lines.length * size * 0.96 <= mqH - 100) break;
  }
  g.font = `800 ${size}px ${DISPLAY}`;
  lines = wrap(g, title, room).slice(0, 2);
  g.fillStyle = BULB;
  g.textBaseline = 'alphabetic';
  g.textAlign = 'center';
  const lead = size * 0.96;
  const block = lines.length * lead;
  lines.forEach((l, i) => g.fillText(l, left + inner / 2, mqY + mqH / 2 - block / 2 + size * 0.8 + i * lead));
  g.textAlign = 'left';

  // The reels: six cream windows behind glass, each with its hue band, its slot's name, the card's symbol on a tile, and the
  // card's name under it, so the whole idea reads off the reels without a second band.
  const rwY = mqY + mqH + 22, rwH = 330;
  g.fillStyle = GLASS; rr(g, left, rwY, inner, rwH, 22); g.fill();
  const gap = 12, reelW = Math.floor((inner - 40 - gap * 5) / 6);
  const rx0 = left + 20;
  const reelY = rwY + 16, reelH = rwH - 32;
  const tile = reelW - 24, tileY = reelY + 66;
  const payY = tileY + Math.round(tile / 2);
  g.fillStyle = LAMP; g.fillRect(left + 8, payY - 3, inner - 16, 6);
  for (const dir of [1, -1]) {
    const ax = dir === 1 ? left + 4 : left + inner - 4;
    g.beginPath(); g.moveTo(ax, payY - 14); g.lineTo(ax + dir * 16, payY); g.lineTo(ax, payY + 14); g.closePath(); g.fill();
  }
  REELS.forEach((slot, i) => {
    const card = slot === 'art' ? null : idea[slot];
    const rx = rx0 + i * (reelW + gap);
    g.fillStyle = REEL; rr(g, rx, reelY, reelW, reelH, 8); g.fill();
    g.fillStyle = hue(slot); g.fillRect(rx, reelY, reelW, 14);
    const label = slot === 'art' ? 'Art' : SLOT_LABEL[slot as SlotName];
    g.fillStyle = RINK; g.textAlign = 'center'; g.textBaseline = 'middle';
    fit(g, label.toUpperCase(), reelW - 10, [22, 20, 18, 16], (s) => `700 ${s}px ${DISPLAY}`);
    g.fillText(label.toUpperCase(), rx + reelW / 2, reelY + 44);
    const art = slot === 'art' ? looks.art : null;
    const shown: { name: string; emoji?: string } | null = art ?? card ?? null;
    if (shown) {
      g.fillStyle = hue(slot); rr(g, rx + 12, tileY, tile, tile, 18); g.fill();
      if (art) {
        g.strokeStyle = BULB; g.lineWidth = 5;
        frameMark(g, rx + reelW / 2, tileY + tile / 2, tile * 0.42);
        g.stroke();
      } else {
        g.font = `${Math.round(tile * 0.58)}px ${EMOJI}`;
        g.fillStyle = '#000';
        g.fillText(shown.emoji ?? '', rx + reelW / 2, tileY + tile / 2 + 4);
      }
    } else {
      g.strokeStyle = hue(slot); g.lineWidth = 4; g.setLineDash([14, 10]); rr(g, rx + 14, tileY + 2, tile - 4, tile - 4, 16); g.stroke(); g.setLineDash([]);
    }
    // The card's name under its window, whole where it fits and cut at three lines where it does not.
    g.textBaseline = 'alphabetic';
    const name = shown ? shown.name : 'Off';
    const nameSize = fit(g, name, reelW - 10, [24, 22, 20, 18, 16, 15], (s) => `700 ${s}px ${DISPLAY}`);
    const rows = wrap(g, name, reelW - 8).slice(0, 3);
    g.fillStyle = shown ? RINK : BRASS;
    const top = tileY + tile + 30;
    rows.forEach((r, j) => g.fillText(r, rx + reelW / 2, top + j * Math.round(nameSize * 1.2)));
  });
  g.textAlign = 'left';

  // The genre pair: ink paper, bone words, a brass rule on each half, and the three readings under them, the way the page's
  // readout reads. It stands even when the link pins no pair, and then says where the pair comes from.
  const gY = rwY + rwH + 18, gH = 150;
  g.fillStyle = GLASS; rr(g, left, gY, inner, gH, 22); g.fill();
  const pair = pitch.pair;
  const halves: [string, string, string][] = [
    ['VIBE', looks.vibe.name, looks.vibe.emoji],
    ['MECHANIC', looks.mechanic.name, looks.mechanic.emoji],
  ];
  const cardW = Math.floor((inner - 24 - 12) / 2);
  halves.forEach(([label, name, emoji], i) => {
    const hx = left + 12 + i * (cardW + 12);
    g.fillStyle = BRASS; g.fillRect(hx, gY + 20, 4, 30);
    g.fillStyle = BRASS; g.font = `500 20px ${MONO}`; g.textBaseline = 'middle';
    g.fillText(label, hx + 14, gY + 26);
    g.fillStyle = BULB; g.font = `800 34px ${DISPLAY}`;
    g.fillText(`${emoji ? `${emoji} ` : ''}${name}`, hx + 14, gY + 52);
  });
  g.fillStyle = MUTED; g.font = `500 18px ${MONO}`; g.textAlign = 'right';
  g.fillText('GOES IN THE PROMPT', left + inner - 16, gY + 26);
  g.textAlign = 'left';
  const reading = pair
    ? `VIABLE ${pair.viable.label.toUpperCase()}   HARD TO BUILD ${pair.build.label.toUpperCase()}   SELLABLE ${pair.sellable.label.toUpperCase()}`
    : 'THE PAIR RIDES IN THE LINK';
  g.font = `500 22px ${MONO}`; g.textBaseline = 'alphabetic';
  const readRows = wrap(g, reading, inner - 32).slice(0, 2);
  g.fillStyle = BRASS;
  readRows.forEach((r, j) => g.fillText(r, left + 16, gY + 96 + j * 28));

  // The hook: the one sentence of the idea, as big as it can be while still whole (the longest real one is 186 characters).
  // It sits on the enamel, so it takes the enamel's ink: REEL is the reels' cream and reads 1.10:1 on a bone cabinet.
  g.fillStyle = INK;
  const hookTop = gY + gH + 26;
  const footerY = cabY + cabH - 40 - 34;
  const hookRoom = footerY - 24 - hookTop;
  let hookSize = 42, hl: string[] = [];
  for (; hookSize >= 26; hookSize -= 2) {
    g.font = `500 ${hookSize}px ${DISPLAY}`;
    hl = wrap(g, pitch.hook, inner);
    if (hl.length * hookSize * 1.36 <= hookRoom) break;
  }
  hl.forEach((l, i) => g.fillText(l, left, hookTop + hookSize + i * hookSize * 1.36));

  // Footer: the link is the call to action. Both lines sit on the enamel, so they take the enamel's own inks:
  // BULB is the pale bulb cream (1.29:1 on a night cabinet) and BRASS the enamel's rim (1.42:1 on bone).
  g.fillStyle = INK;
  g.font = `500 34px ${MONO}`;
  const url = `${ORIGIN.replace('https://', '')}${ideaPath(pitch.code)}`;
  g.fillText(url, left, footerY + 22);
  g.font = `700 24px ${DISPLAY}`;
  g.fillStyle = MUTED;
  g.textAlign = 'right';
  g.fillText('ROLL YOUR OWN', left + inner, footerY + 22);
  g.textAlign = 'left';
  return canvas;
}

export const toBlob = (c: HTMLCanvasElement): Promise<Blob> =>
  new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('canvas is empty'))), 'image/png'));