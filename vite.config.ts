import { defineConfig, transformWithOxc } from 'vite';
import type { Plugin } from 'vite';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, renameSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { BASE_PATH } from './src/core/share.ts';
import deck from './data/deck.json' with { type: 'json' };
import { renderReality } from './src/reality/render.ts';
import type { Market } from './src/reality/render.ts';

const sprite = () => readFileSync(new URL('./src/styles/sprite.html', import.meta.url), 'utf8');

/** Put the icon sprite inline in every page, so icons draw on first paint with no extra request. */
const inlineSprite = (): Plugin => ({
  name: 'devception-sprite',
  transformIndexHtml: { order: 'pre', handler: (html) => html.replace('<!--sprite-->', sprite()) },
});

/** Ship the readable source of the very same game the player ran. Keep the comments and
 * erase only build-time syntax. Cartridges have no runtime imports, even in a file:// tab. */
export const cartridgeSource = (): Plugin => ({
  name: 'devception-editable-source',
  enforce: 'pre',
  async load(id) {
    if (!id.endsWith('.ts?cartridge-js')) return;
    const file = id.split('?')[0];
    this.addWatchFile(file);
    const result = await transformWithOxc(readFileSync(file, 'utf8'), file, { target: 'es2022', sourcemap: false });
    const source = result.code.replace(/^export (?:default )?function /gm, 'function ');
    if (/^(import|export)\b/m.test(source)) throw new Error('A standalone game cannot rely on other modules: ' + file);
    return 'export default ' + JSON.stringify(source);
  },
});

/** `virtual:market` is the deck's market numbers alone, so the Reality page does not download the 126 KB deck for them. */
const marketModule = (): Plugin => ({
  name: 'devception-market',
  resolveId: (id) => (id === 'virtual:market' ? '\0virtual:market' : null),
  load: (id) => (id === '\0virtual:market' ? `export default ${JSON.stringify((deck as unknown as { market: Market }).market)};` : null),
});

/** Write the Reality page's text, tables and charts into reality/index.html. Real HTML, so it reads with no script. */
const realityPage = (): Plugin => ({
  name: 'devception-reality',
  transformIndexHtml: {
    order: 'pre',
    handler: (html, ctx) => (ctx.path.replace(BASE_PATH, '').startsWith('/reality') ? html.replace('<!--reality-->', renderReality((deck as unknown as { market: Market }).market)) : html),
  },
});

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

/**
 * Writes dist/sw.js with the list of built files. Hashed file names change when content changes, so the
 * list's hash is the cache version. Nothing here is metered: a service worker file is a static asset.
 */
const serviceWorker = (): Plugin => ({
  name: 'devception-mount',
  apply: 'build',
  // The cabinet itself has a slashless address. Home links should also work
  // without the network or a redirect to the production domain in a preview.
  transformIndexHtml: {
    order: 'post',
    handler: (html) => html.replaceAll(`href="${BASE_PATH}/"`, `href="${BASE_PATH}"`),
  },
  closeBundle() {
    const dist = new URL('./dist', import.meta.url).pathname;
    // The old photographic marquee remains available by URL but no longer belongs in the offline cabinet.
    const skip = new Set(['sw.js', '_headers', '_redirects', 'game-ideas-arcade.webp']);
    const files = walk(dist).map((p) => `/${relative(dist, p)}`).filter((p) => !skip.has(p.slice(1)) && !p.endsWith('.map') && !p.startsWith('/og/'));
    const pages = [BASE_PATH, `${BASE_PATH}/reality/`];
    const assets = files.filter((f) => !/\.html$/.test(f));
    const version = createHash('sha256').update(files.map((f) => `${f}:${statSync(join(dist, f)).size}`).join('\n')).digest('hex').slice(0, 10);
    const template = readFileSync(new URL('./src/app/sw.template.js', import.meta.url), 'utf8');
    writeFileSync(join(dist, 'sw.js'), template.replace('__VERSION__', version).replace('__BASE_PATH__', BASE_PATH).replace('__PRECACHE__', JSON.stringify([...pages, ...assets.map((p) => BASE_PATH + p)])));

    const mount = join(dist, BASE_PATH.slice(1));
    const entries = readdirSync(dist);
    mkdirSync(mount);
    for (const entry of entries) if (!entry.startsWith('_')) renameSync(join(dist, entry), join(mount, entry));
    const headersFile = join(dist, '_headers');
    const headers = readFileSync(headersFile, 'utf8');
    writeFileSync(headersFile, headers.replace(/^\//gm, BASE_PATH + '/'));
  },
});

export default defineConfig({
  base: `${BASE_PATH}/`,
  plugins: [inlineSprite(), marketModule(), realityPage(), cartridgeSource(), serviceWorker()],
  build: {
    target: 'es2022',
    cssCodeSplit: true,
    assetsInlineLimit: 0,
    reportCompressedSize: true,
    rollupOptions: {
      input: {
        main: new URL('./index.html', import.meta.url).pathname,
        reality: new URL('./reality/index.html', import.meta.url).pathname,
        notFound: new URL('./404.html', import.meta.url).pathname,
      },
    },
  },
  server: { port: 5173 },
});
