// Draws the favicon and the app icons from the brand mark in src/styles/sprite.html (one file, one mark), then asks
// Inkscape for the PNGs. The outputs are committed, so building the site never needs Inkscape.
//   node scripts/make-icons.mjs

import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PLANE = '#0f0e13';
const INK = '#f3eee4';

// The mark, as drawn in the sprite: three nested windows cut by one payline.
const mark = `<g fill="none" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"><rect x="3" y="3" width="26" height="26" rx="8"/><rect x="8" y="8" width="16" height="16" rx="4.5"/></g><rect x="12.5" y="12.5" width="7" height="7" rx="2" fill="${INK}"/><path d="M0 16h3M29 16h3" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`;

/** `scale` is how much of the square the mark takes; a maskable icon keeps it inside the middle 80%. */
const svg = (size, { round, scale }) => {
  const s = scale;
  const t = (32 - 32 * s) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 32 32"><rect width="32" height="32" rx="${round}" fill="${PLANE}"/><g transform="translate(${t} ${t}) scale(${s})">${mark}</g></svg>`;
};

writeFileSync('public/favicon.svg', `${svg(32, { round: 7, scale: 0.78 })}\n`);

const dir = mkdtempSync(join(tmpdir(), 'dc-icons-'));
const make = (name, size, opts) => {
  const src = join(dir, `${name}.svg`);
  writeFileSync(src, svg(size, opts));
  execFileSync('inkscape', [src, '--export-type=png', `--export-width=${size}`, `--export-height=${size}`, `--export-filename=public/${name}.png`], { stdio: 'ignore' });
  console.log(`public/${name}.png`);
};
make('apple-touch-icon', 180, { round: 0, scale: 0.62 });
make('icon-192', 192, { round: 0, scale: 0.62 });
make('icon-512', 512, { round: 0, scale: 0.62 });
