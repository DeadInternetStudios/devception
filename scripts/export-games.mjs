// Run the same Vite source transform and the same exporter as the in-app Download button.
// No listening port, no network requests and no writes unless a destination is specified.
import { createServer } from 'vite';
import { Script } from 'node:vm';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';
import { GAMES } from '../src/playables/catalog.ts';

const destination = process.argv[2] ? resolve(process.argv[2]) : null;
const server = await createServer({
  appType: 'custom',
  server: { host: '127.0.0.1', middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});

try {
  const { standalone } = await server.ssrLoadModule('/src/playables/download.ts');
  const games = new Map();
  for (const game of GAMES) {
    assert.match(game.id, /^[a-z0-9-]+$/);
    const name = game.id + '.html';
    const html = await standalone(game);
    assert.ok(!games.has(name), 'Duplicate file ' + name);
    assert.match(html, /<!doctype html>/i);
    assert.doesNotMatch(html, /<(?:link|iframe|img|audio|video)\b|<script\s|@import\s|url\(/i, name);
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    assert.equal(scripts.length, 1, name);
    const js = scripts[0][1];
    assert.match(js, /function createGame\(/, name);
    assert.match(js, /function mountGame\(/, name);
    assert.match(js, /mountGame\(document\.getElementById\("game"\), createGame, \{ label: "[^"]+", active: false \}\);/, name);
    const alternate = await standalone(game, true);
    assert.equal(alternate, html.replace('active: false });', 'active: true });'), 'Rule switch in ' + name);
    assert.doesNotMatch(js, /\b(?:fetch|import|eval)\s*\(/, name);
    new Script(js, { filename: name });
    games.set(name, html);
  }

  if (destination) {
    await mkdir(destination, { recursive: false });
    for (const [file, text] of games) await writeFile(join(destination, file), text, { flag: 'wx' });
  }
  console.log(`Verified ${games.size} self-contained HTML games` + (destination ? ' in ' + destination : '') + '.');
} finally {
  await server.close();
}
