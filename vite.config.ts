import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { CODE_RE, ROLLS_PER_DAY, nextResetMs, take, utcDay } from './src/core/rolls.ts';
import type { RollState } from './src/core/rolls.ts';
import deck from './data/deck.json' with { type: 'json' };
import { renderReality } from './src/reality/render.ts';
import type { Market } from './src/reality/render.ts';

const sprite = () => readFileSync(new URL('./src/styles/sprite.html', import.meta.url), 'utf8');

/** Put the icon sprite inline in every page, so icons draw on first paint with no extra request. */
const inlineSprite = (): Plugin => ({
  name: 'devception-sprite',
  transformIndexHtml: { order: 'pre', handler: (html) => html.replace('<!--sprite-->', sprite()) },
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
    handler: (html, ctx) => (ctx.path.startsWith('/reality') ? html.replace('<!--reality-->', renderReality((deck as unknown as { market: Market }).market)) : html),
  },
});

/**
 * Dev only: the roll counter, in memory, with the same contract as the Worker's POST /r (worker/roll.ts).
 * GET /__reset-rolls forgets the day, so a test can roll five times again.
 */
const devLedger = (): Plugin => ({
  name: 'devception-dev-ledger',
  apply: 'serve',
  configureServer(server) {
    let state: RollState | null = null;
    server.middlewares.use('/__reset-rolls', (_req, res) => { state = null; res.end('reset'); });
    server.middlewares.use('/r', (req, res) => {
      const send = (status: number, body: unknown): void => {
        res.statusCode = status;
        res.setHeader('content-type', 'application/json');
        res.setHeader('cache-control', 'no-store');
        res.end(JSON.stringify(body));
      };
      if (req.method !== 'POST') return send(405, { error: 'POST only' });
      let raw = '';
      req.on('data', (c: Buffer) => { raw += c.toString(); });
      req.on('end', () => {
        let code = '';
        let nonce = '';
        try { const b = JSON.parse(raw) as { code?: string; nonce?: string }; code = b.code ?? ''; nonce = b.nonce ?? ''; } catch { return send(400, { error: 'bad JSON' }); }
        if (!CODE_RE.test(code) || !/^[A-Za-z0-9_-]{8,40}$/.test(nonce)) return send(400, { error: 'bad code or id' });
        const now = Date.now();
        const r = take(state, utcDay(now), code, nonce);
        state = r.state;
        const body = { ok: r.result !== 'limit', day: r.state.d, codes: r.state.c, left: Math.max(0, ROLLS_PER_DAY - r.state.c.length), resetAt: nextResetMs(now) };
        send(r.result === 'limit' ? 429 : 200, body);
      });
    });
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
  name: 'devception-sw',
  apply: 'build',
  closeBundle() {
    const dist = new URL('./dist', import.meta.url).pathname;
    const skip = new Set(['sw.js', '_headers', '_redirects']);
    const files = walk(dist).map((p) => `/${relative(dist, p)}`).filter((p) => !skip.has(p.slice(1)) && !p.endsWith('.map') && !p.startsWith('/og/'));
    const pages = ['/', '/reality/'];
    const assets = files.filter((f) => !/\.html$/.test(f));
    const version = createHash('sha256').update(files.map((f) => `${f}:${statSync(join(dist, f)).size}`).join('\n')).digest('hex').slice(0, 10);
    const template = readFileSync(new URL('./src/app/sw.template.js', import.meta.url), 'utf8');
    writeFileSync(join(dist, 'sw.js'), template.replace('__VERSION__', version).replace('__PRECACHE__', JSON.stringify([...pages, ...assets])));
  },
});

export default defineConfig({
  plugins: [inlineSprite(), marketModule(), realityPage(), devLedger(), serviceWorker()],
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
