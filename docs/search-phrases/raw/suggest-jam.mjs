const seeds = ['game jam idea','game jam ideas','game jam prompt','game jam challenge','game jam constraint','game jam rule','game jam theme','game jam starter','game jam beginner','game jam project','vibe coding game','game jam generator','game jam time limit','game jam timer','game jam 2026','game jam for beginners'];
const out = {};
for (const s of seeds) {
  try {
    const r = await fetch('https://suggestqueries.google.com/complete/search?client=firefox&hl=en&q=' + encodeURIComponent(s), {signal: AbortSignal.timeout(8000)});
    out[s] = (await r.json())[1];
  } catch(e) { out[s] = ['ERROR']; }
  await new Promise(r=>setTimeout(r,300));
}
import fs from 'node:fs';
fs.writeFileSync('google-suggest-jam.json', JSON.stringify(out,null,2)+'\n');
for (const [k,v] of Object.entries(out)) console.log(k, '=>', v.join(' | '));
