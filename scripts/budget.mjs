// Size budgets, measured on the built site in dist/. Run after `npm run build`; CI does.
//   node scripts/budget.mjs
//
// "First load" is what a cold visitor downloads before the page is usable: the HTML, the stylesheet, the scripts the HTML
// loads, and the fonts the stylesheet names. Text files count gzipped (what the edge sends); fonts count as they are.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const dist = new URL('../dist/', import.meta.url).pathname;
if (!existsSync(join(dist, 'index.html'))) { console.error('No dist/. Run `npm run build` first.'); process.exit(2); }

const KB = 1024;
const budgets = { '/': 150 * KB, '/reality/': 130 * KB, '/404.html': 70 * KB };

const size = (file) => {
  const buf = readFileSync(join(dist, file));
  return /\.(woff2|png|jpg|webp)$/.test(file) ? buf.length : gzipSync(buf, { level: 9 }).length;
};

/** The files a page pulls in on first load, found by reading the HTML and the CSS it links. */
function firstLoad(htmlFile) {
  const html = readFileSync(join(dist, htmlFile), 'utf8');
  const files = new Set([htmlFile]);
  for (const m of html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)) files.add(m[1].slice(1));
  for (const f of [...files]) {
    if (!f.endsWith('.css')) continue;
    for (const m of readFileSync(join(dist, f), 'utf8').matchAll(/url\(([^)]+\.woff2)\)/g)) files.add(m[1].replace(/^["']|["']$/g, '').replace(/^\/?/, '').replace(/^\.\.\//, ''));
  }
  return [...files].filter((f) => existsSync(join(dist, f)));
}

let failed = false;
for (const [url, budget] of Object.entries(budgets)) {
  const file = url === '/' ? 'index.html' : url.endsWith('/') ? `${url.slice(1)}index.html` : url.slice(1);
  const files = firstLoad(file);
  const total = files.reduce((n, f) => n + size(f), 0);
  const ok = total <= budget;
  failed ||= !ok;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${url.padEnd(10)} ${(total / KB).toFixed(1).padStart(6)} KB of ${(budget / KB).toFixed(0)} KB   (${files.length} files)`);
  for (const f of files.sort((a, b) => size(b) - size(a))) console.log(`       ${(size(f) / KB).toFixed(1).padStart(6)} KB  ${f}`);
}
process.exit(failed ? 1 : 0);
