const prefixes = ['game jam ', 'game jam g', 'game jam ge', 'game jam gen', 'game jam idea', 'game jam ideas', 'game jam i', 'game jam p', 'game jam pr', 'game jam prom', 'game jam t', 'game jam th', 'game jam time', 'game jam c', 'game jam ch', 'game jam con', 'vibe coding game ', 'vibe coding game j', 'vibe coding game jam', 'game idea g', 'game idea gen', 'game ideas g', 'game ideas gen', 'game idea m', 'game idea p', 'game idea prompt', 'game prompt g', 'game prompt gen', 'game ideas to ', 'game ideas to c', 'what game should i ', 'what game should i m', 'game dev ideas', 'game dev ideas g', 'random game idea ', 'game concept g', 'indie game idea ', 'easy game ideas', 'small game ideas', 'game ideas for b'];
const out = {};
for (const p of prefixes) {
  try {
    const r = await fetch('https://suggestqueries.google.com/complete/search?client=firefox&hl=en&q=' + encodeURIComponent(p), {signal: AbortSignal.timeout(8000)});
    out[p] = (await r.json())[1];
  } catch(e) { out[p] = ['ERROR']; }
  await new Promise(r=>setTimeout(r,300));
}
import fs from 'node:fs';
fs.writeFileSync('typing.json', JSON.stringify(out,null,2)+'\n');
for (const [k,v] of Object.entries(out)) console.log(JSON.stringify(k), '=>', v.join(' | '));
