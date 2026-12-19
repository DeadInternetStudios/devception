import fs from 'node:fs';
const phrases = JSON.parse(fs.readFileSync('jam-candidates.json', 'utf8'));
const out = {};
for (const p of phrases) {
  const url = 'https://suggestqueries.google.com/complete/search?client=firefox&hl=en&q=' + encodeURIComponent(p);
  try {
    const r = await fetch(url, {signal: AbortSignal.timeout(8000)});
    const d = await r.json();
    const list = d[1].map(s => String(s).toLowerCase());
    const exact = list.includes(p.toLowerCase());
    const prefix = list.filter(s => s.startsWith(p.toLowerCase()));
    out[p] = {exact, prefixCount: prefix.length, top: list.slice(0, 8)};
  } catch (e) { out[p] = {error: e.message}; }
  await new Promise(r => setTimeout(r, 350));
}
fs.writeFileSync('demand-jam.json', JSON.stringify(out, null, 2) + '\n');
for (const [k,v] of Object.entries(out)) console.log(v.error?'ERR':(v.exact?'EXACT':'     '), String(v.prefixCount).padStart(2), k, '=>', v.top.slice(0,4).join(' | '));
