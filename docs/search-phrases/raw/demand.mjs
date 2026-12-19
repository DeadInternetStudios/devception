import fs from 'node:fs';
const phrases = JSON.parse(fs.readFileSync('candidates.json', 'utf8'));
const out = {};
for (const p of phrases) {
  if (out[p]) continue;
  const url = 'https://suggestqueries.google.com/complete/search?client=firefox&hl=en&q=' + encodeURIComponent(p);
  try {
    const r = await fetch(url, {signal: AbortSignal.timeout(8000)});
    const d = await r.json();
    const list = d[1].map(s => String(s).toLowerCase());
    const exact = list.includes(p.toLowerCase());
    const prefix = list.filter(s => s.startsWith(p.toLowerCase()));
    out[p] = {exact, prefixCount: prefix.length, top: list.slice(0, 6)};
  } catch (e) { out[p] = {error: e.message}; }
  await new Promise(r => setTimeout(r, 350));
}
fs.writeFileSync('demand.json', JSON.stringify(out, null, 2) + '\n');
const rows = Object.entries(out).sort((a,b) => (b[1].exact?1:0)-(a[1].exact?1:0));
for (const [k,v] of rows) console.log(v.error?'ERR':(v.exact?'EXACT':'     '), String(v.prefixCount).padStart(2), k);
