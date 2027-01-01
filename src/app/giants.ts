import { inks, paint } from './pixels.ts';

const crown = [
  '........K', '.......KYK', '.K....KYWYK....K', 'KYK..KYWYOYK..KYK', 'KWYKKYYYOYYOKKYWK',
  '.KYOOYORRROYOOYK', '.KYYYORWPRYOYYOK', '.KOOOYORROYOOOOK', '..KYYYYYYYYYYYK', '..KKKKKKKKKKKKK',
].join('/');
const fist = [
  '....KKKKKKK', '..KKSSSSSSSK', '.KSWSSSSDDSK', '.KKKKKKKKKKKK',
  '.KYWWWYYYYYOKK', 'KYWYYYYOOOOKYOK', 'KYOOYOOYOOOKYOK', 'KYYKYOKYOKKKYOOK',
  'KYYKYOKYOKYOKOOK', 'KYOKYOKYOKYOKOK', '.KOOKOOKOOKOOK', '..KKKKKKKKKKK',
].join('/');
const joint = [
  '..KKKK', '.KSSSSK', 'KSWYYDSK', 'KDYOOYDK', 'KDYHOYDK', 'KSDYYDSK', '.KSDDDK', '..KKKK',
].join('/');
const scale = [
  '.....K', '....KPK', '...KRVK', '..KKKVKK', '.KWPVVVVK', 'KWPVRRRRVK',
  'KPVROYYORK', 'KVROYWYYOK', 'KVRRRYOORK', '.KVRRRROK', '..KKKKKK',
].join('/');
const feather = [
  '.............KK', '...........KKWK', '.........KKWCCK', '.......KKWWCBK',
  '.....KKWWCCBK', '...KKWWCCBBKKK', '..KWCCBBBKKWSK', '.KWCCBBKKWWCK',
  'KCCCBBKWCCBK', 'KCCBBKCCBBK', 'KBBBKBBKKK', '.KDKKKK',
].join('/');
const lens = [
  '....KKKKKK', '..KKYYYYOOKK', '.KYWOOOOOOYOK', '.KYOKKKKKKOOK',
  'KYOOKWPPRRKYOK', 'KYOKWWPRRRRKOK', 'KYOKWPRRRHRKOK', 'KYOOKRRHHHKYOK',
  '.KYOKKKKKKOOK', '.KOOYYYYYYOOK', '..KKOOYYOOKK', '....KKKKKK',
].join('/');

type Body = 'wing' | 'coil' | 'watch' | 'fist';
function form(verb: string): Body {
  if (['glide', 'shoot', 'grapple', 'orbit', 'sling', 'catch'].includes(verb)) return 'wing';
  if (['dig', 'enclose', 'grow', 'swap', 'possess'].includes(verb)) return 'coil';
  if (['sneak', 'deliver', 'herd', 'cook'].includes(verb)) return 'watch';
  return 'fist';
}

/** The local opponent still identifies the world. Build a body for its attack
 * around that face and return the near edge as an aim point for projectiles. */
export function giant(g: CanvasRenderingContext2D, face: string, verb: string) {
  const shape = form(verb);
  const rows = face.split('/');
  const halfWidth = Math.max(...rows.map((row) => row.length));
  const halfHeight = rows.length;
  const box = (x: number, y: number, w: number, h: number, color: string) => {
    g.fillStyle = color;
    g.fillRect(Math.round(x), Math.round(y), w, h);
  };
  function mirror(sprite: string, x: number, y: number, side: number) {
    g.save();
    g.translate(Math.round(x), Math.round(y));
    g.scale(side, 1);
    paint(g, sprite);
    g.restore();
  }

  return (t: number): [number, number] => {
    const beat = t % 2.4;
    // Slow lift, fast drop and a short recovery in place. The impact line
    // stays visible for the full windup, even in the still from a shared link.
    const strike = beat < .68 ? .42 * (1 - beat / .68)
      : beat < .95 ? Math.pow((beat - .68) / .27, 2)
      : beat < 1.17 ? 1 : .42 + .58 * Math.pow((2.4 - beat) / 1.23, 3);
    const x = Math.round(144 + Math.sin(t * 2.25) * 3);
    const y = Math.round((shape === 'fist' ? 32 + strike * 7 : shape === 'wing' ? 29 : 33) + Math.sin(t * 3.25) * 3);
    box(x - 18, 59, 36, 2, '#1b103e9c');

    if (shape === 'wing') {
      // The wrist leads the outer feathers. Keep both wings behind the head.
      for (const side of [-1, 1]) {
        const wrist = 6 * Math.sin(t * 7.5 + .4);
        const tip = 6 * Math.sin(t * 7.5);
        mirror(feather, x + side * 16, y - 10 - tip, side);
        mirror(feather, x + side * 8, y - 5 - wrist, side);
        mirror(feather, x + side * 5, y + 1 - wrist / 2, side);
      }
    } else if (shape === 'coil') {
      for (let i = 0; i <= 8; i++) {
        const a = i * .43;
        const u = x + 17 + Math.cos(a) * 19;
        const v = 50 + Math.sin(a) * 5 + Math.sin(t * 4 + a * 2) * 3;
        paint(g, scale, Math.round(u) - 5, Math.round(v) - 7);
      }
      paint(g, scale, x - 5, Math.round((y + 47) / 2) - 6);
    } else if (shape === 'watch') {
      const centre = 91 + Math.sin(t * 2.2) * 21;
      for (let v = y; v < 59; v++) {
        const f = (v - y) / (59 - y);
        box(x - 12 + f * (centre - x + 1), v, Math.round(3 + 20 * f), 1, '#ff4a6066');
      }
      box(centre - 11, 58, 23, 2, inks.R);
      box(centre - 9, 58, 18, 1, inks.Y);
    } else {
      const landing = 116;
      const wristX = Math.round(landing + (1 - strike) * 5);
      const wristY = Math.round(17 + 32 * strike);
      box(landing - 9, 58, 18, 2, beat < .95 ? inks.O : inks.K);
      if (beat <= .95) box(landing - 4, 58, 8, 1, inks.W);
      if (beat > .95 && beat < 1.5) {
        const d = (beat - .95) / .55;
        for (const side of [-1, 1]) for (let j = 0; j < 3; j++) {
          const bounce = Math.sin(d * Math.PI) * (4 + 3 * j);
          box(landing + side * (8 + d * (19 - j * 5)), 56 - bounce, 2, 2, j === 0 ? inks.W : inks.Y);
        }
      }
      for (let j = 0; j < 6; j++) {
        const a = j / 6;
        paint(g, joint, Math.round(x - 4 + (wristX - x) * a), Math.round(y - 2 + (wristY - y) * a - 11 * Math.sin(a * Math.PI)));
      }
      mirror(fist, wristX - 8, wristY - 2, 1);
      paint(g, joint, x + 10, y + 1);
      paint(g, joint, x + 14, y + 3);
      mirror(fist, x + 26, y + 4 + 3 * Math.sin(t * 3), -1);
    }

    g.save();
    g.translate(x - halfWidth, y - halfHeight);
    g.scale(2, 2);
    paint(g, face);
    g.restore();
    if (shape === 'watch') paint(g, lens, x - halfWidth - 5, y - 6);
    paint(g, crown, x - 8, y - halfHeight - 8);
    return [x - halfWidth, y - 5];
  };
}
