import type { Game } from './catalog.ts';
import { BRIEFS } from './briefs.ts';
import runtime from './player.ts?cartridge-js';
import styles from './screen.css?raw';
import license from '../../LICENSE?raw';

const files = import.meta.glob<string>('./games/*.ts', { import: 'default', query: '?cartridge-js' });

/** Only checked-in files and editorial titles go into HTML. No player data or machine settings. */
export async function standalone(game: Game, variant = false): Promise<string> {
  const source = await files['./games/' + game.id + '.ts']();
  const name = game.name.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${name}</title>
<style>
  body { margin: 0; background: #150f2b; color: #fff3dd; font-family: system-ui, sans-serif; }
  main { max-width: 640px; margin: auto; padding: 16px; }
  h1 { font-size: 28px; margin: 0 0 12px; letter-spacing: -.03em; }
${styles}
</style>
</head>
<body>
<main>
<h1>${name}</h1>
<div id="game"></div>
</main>
<script>
"use strict";
// ${game.name} · Game Idea Machine
// Edit the rules below, save this file and refresh your browser.
// The shared screen and input helpers come after the game.

${source}

// ---------- Screen and input ----------

${runtime}

// Change active to choose the starting rules. The player can switch at any time.
mountGame(document.getElementById("game"), createGame, { label: ${JSON.stringify(BRIEFS[game.id].variant)}, active: ${variant} });
</script>
<!--
${license.trim()}
-->
</body>
</html>
`;
}

export async function downloadGame(game: Game, variant = false): Promise<void> {
  const html = await standalone(game, variant);
  const a = document.createElement('a');
  a.download = game.id + '.html';
  a.href = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
