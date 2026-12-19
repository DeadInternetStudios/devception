// Propose GitHub repository-search phrases for a repo, and measure where it lands.
import {execFileSync} from 'node:child_process';
const repo = process.argv[2];
const phrases = JSON.parse(process.argv[3]);
const sleep = (ms) => new Promise(r=>setTimeout(r,ms));
const rows = [];
for (const phrase of phrases) {
  const out = execFileSync('gh',['api','-X','GET','/search/repositories?per_page=100&q='+encodeURIComponent(phrase)],{encoding:'utf8',maxBuffer:64*1024*1024});
  const j = JSON.parse(out);
  const idx = j.items.findIndex(x=>x.full_name===repo);
  rows.push({phrase,total:j.total_count,page:idx>=0?Math.floor(idx/20)+1:null,place:idx>=0?idx+1:null});
  await sleep(1500);
}
console.log(JSON.stringify({repo,measuredAt:new Date().toISOString(),rows},null,2));
