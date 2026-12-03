// The rolled world re-themes the pitch card. World palettes in the deck are four colors in no fixed order
// (nine of them are light worlds), so the roles are derived here and the text contrast is ensured.

export interface Theme { bg: string; ink: string; a: string; b: string; dark: boolean }

const hex = (h: string): [number, number, number] => {
  const s = h.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16)) as [number, number, number];
};
const toHex = (c: readonly number[]): string =>
  `#${c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`.toUpperCase();

export function luminance(h: string): number {
  const c = hex(h).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function mix(a: string, b: string, t: number): string {
  const x = hex(a);
  const y = hex(b);
  return toHex(x.map((v, i) => v + (y[i] - v) * t));
}

/** Move `color` toward `target` until it reaches `min` contrast against `bg`. */
function ensure(color: string, bg: string, target: string, min: number): string {
  if (contrast(color, bg) >= min) return color;
  for (let t = 0.1; t <= 1.0001; t += 0.1) {
    const c = mix(color, target, t);
    if (contrast(c, bg) >= min) return c;
  }
  return target;
}

export function themeFor(palette: readonly string[]): Theme {
  const [bg, ...rest] = palette.map((c) => c.toUpperCase());
  const bgLight = luminance(bg) > 0.4;
  const plain = bgLight ? '#17151C' : '#F3EEE4';
  // Ink: the palette color that reads best on the background, or plain cream or ink when none reaches 4.5.
  const ranked = rest.slice().sort((x, y) => contrast(y, bg) - contrast(x, bg));
  const ink = contrast(ranked[0], bg) >= 4.5 ? ranked[0] : plain;
  const others = rest.filter((c) => c !== ink);
  const accents = (others.length >= 2 ? others : rest).slice().sort((x, y) => contrast(y, bg) - contrast(x, bg));
  // Accents are fills and rules, so 3:1 is enough. They move toward the ink, never away from it.
  const a = ensure(accents[0], bg, ink, 3);
  const b = ensure(accents[1] ?? accents[0], bg, ink, 3);
  return { bg, ink, a, b, dark: !bgLight };
}

/** The best text color for sitting on a given fill. */
export const onColor = (fill: string): string => (contrast('#17151C', fill) >= contrast('#F3EEE4', fill) ? '#17151C' : '#F3EEE4');
