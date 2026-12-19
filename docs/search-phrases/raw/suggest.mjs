const seeds = [
  'game idea', 'game ideas', 'game idea generator', 'game jam', 'game jam idea',
  'vibe coding', 'vibe coding game', 'claude code game', 'codex game', 'cursor game',
  'ai game generator', 'game concept generator', 'game pitch', 'game design idea',
  'what game should i', 'what game should i make', 'game prompt', 'coding agent',
  'ai game idea', 'random game idea', 'indie game idea', 'game dev idea',
  'game idea machine', 'game idea prompt', 'slot machine game',
];
const out = {};
for (const s of seeds) {
  const url = 'https://suggestqueries.google.com/complete/search?client=firefox&hl=en&q=' + encodeURIComponent(s);
  try {
    const r = await fetch(url, {signal: AbortSignal.timeout(8000)});
    const d = await r.json();
    out[s] = d[1];
  } catch (e) { out[s] = ['ERROR ' + e.message]; }
  await new Promise(r => setTimeout(r, 350));
}
import fs from 'node:fs';
fs.writeFileSync('google-suggest.json', JSON.stringify(out, null, 2) + '\n');
for (const [k, v] of Object.entries(out)) console.log(k, '=>', v.join(' | '));
