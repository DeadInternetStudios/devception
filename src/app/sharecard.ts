// Print the same ticket and a deterministic frame of its diorama at social portrait size.
import type { Idea, Settings } from '../core/types.ts';
import type { Pitch } from '../core/pitch.ts';
import { looksOf } from '../core/looks.ts';
import { SLOT_LABEL } from './reels.ts';
import { symbol } from './symbols.ts';
import { scene } from './preview.ts';
import { who } from '../core/text.ts';

const DISPLAY = '"Bricolage Grotesque", system-ui, sans-serif';
const MONO = '"DM Mono", ui-monospace, monospace';
const ink = '#271933', paper = '#fff7e2', acid = '#d3ff5a';

export async function drawShareCard(
  idea: Idea, pitch: Pitch, look: Pick<Settings, 'art' | 'vibe' | 'mechanic'>, link: string,
): Promise<HTMLCanvasElement> {
  const looks = looksOf(look);
  await Promise.all([document.fonts.load(`800 96px ${DISPLAY}`), document.fonts.load(`500 30px ${MONO}`)]).catch(() => undefined);
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const g = canvas.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.textBaseline = 'middle';
  const box = (x: number,y: number,w: number,h: number,r: number,color: string) => {
    g.fillStyle = color;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  };
  const label = (text: string,x: number,y: number,font: string,color: string,max: number,align: CanvasTextAlign = 'left') => {
    g.textAlign = align;
    g.fillStyle = color;
    g.font = font;
    g.fillText(text,x,y,max);
  };
  const paragraph = (text: string, top: number, bottom: number) => {
    for (let size=52; size>=22; size-=2) {
      const font = `600 ${size}px ${DISPLAY}`;
      g.font = font;
      const lines = [''];
      for (const word of text.split(/\s+/)) {
        const last = lines.length - 1;
        const next = (lines[last] + ' ' + word).trim();
        if (g.measureText(next).width > 900) lines.push(word);
        else lines[last] = next;
      }
      const step = size * 1.15;
      if (lines.length * step > bottom-top && size > 22) continue;
      const center = (top+bottom)/2;
      lines.forEach((line,i) => label(line,90,center + (i-(lines.length-1)/2)*step,font,ink,900));
      return;
    }
  };

  box(0,0,1080,1350,0,'#1b1038');
  box(26,26,1028,1298,36,'#6d52a3');
  box(34,39,1012,1274,30,'#453069');
  box(48,52,984,1215,20,paper);
  for (let x=60;x<1032;x+=24) box(x-8,1258,16,18,8,'#453069');
  box(78,83,435,60,8,ink);
  label('DC-' + pitch.code, 96,114,`500 36px ${MONO}`,acid,400);
  const rarity = {Common:'#dbcee5',Rare:'#91e7ff',Epic:'#edafff',Legendary:'#ffda4c'}[pitch.rarity];
  box(780,83,216,60,8,rarity);
  label(pitch.rarity.toUpperCase(),888,114,`800 32px ${DISPLAY}`,ink,202,'center');
  label(pitch.title.toUpperCase(),82,222,`800 110px ${DISPLAY}`,ink,916);
  box(72,297,936,363,18,ink);
  const picture = scene(idea, pitch.code);
  picture.frame(.38);
  g.drawImage(picture.canvas,80,305,920,347);
  paragraph(who(idea) + ' ' + pitch.hook,670,939);
  box(76,952,928,184,15,ink);
  const reels = ['verb','twist','pressure','world','spice','art'] as const;
  reels.forEach((slot,i) => {
    const card = slot === 'art' ? looks.art : idea[slot];
    const x = 89 + i*151;
    box(x,966,141,156,9,paper);
    const name = slot === 'art' ? 'Art' : SLOT_LABEL[slot];
    label(name.toUpperCase(),x+70,989,`500 19px ${MONO}`,ink,132,'center');
    if (card) g.drawImage(symbol(card),x+38,1005,64,64);
    label(card?.name ?? 'Off',x+70,1094,`800 21px ${DISPLAY}`,ink,128,'center');
  });
  const tags = [looks.vibe,looks.mechanic].filter(c => c.id !== 'any').map(c => c.name);
  label(tags.join(' + ') || 'Any vibe, any genre',78,1162,`800 34px ${DISPLAY}`,ink,902);
  // Keep the full ticket URL legible, breaking only between query parameters.
  const lines = [''];
  for (const part of link.replace('https://', '').split(/(?=[?&])/)) {
    const last = lines.length - 1;
    if (lines[last] && lines[last].length + part.length > 69) lines.push(part);
    else lines[last] += part;
  }
  const size = lines.length === 1 ? 27 : 22;
  lines.forEach((line, i) => label(line, 78, 1216 + (i - (lines.length - 1) / 2) * 24, `500 ${size}px ${MONO}`, ink, 918));
  return canvas;
}

export const toBlob = (c: HTMLCanvasElement): Promise<Blob> =>
  new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('canvas is empty'))), 'image/png'));
