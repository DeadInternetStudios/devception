import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
const token=execFileSync('gh',['auth','token'],{encoding:'utf8'}).trim();
const phrases=['game idea generator','vibe coding game ideas','game ideas generator','random game idea generator','game jam idea generator','game design prompt generator','game concept generator','video game idea generator','indie game idea generator','indie game ideas','small game ideas','game ideas for coding agents','game idea prompt','slot machine game ideas','game idea machine','build prompt for coding agent','game dev ideas','game idea','game ideas','game idea maker','game jam generator','game idea brainstorm','game pitch generator','prompt for coding agent','what game should I make','coding agent build prompt','game idea tool','game idea website','vibe coding game prompt','game prompt for Claude Code'];
const stars=138;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const rows=[];
for(const phrase of phrases){
  const q=`${phrase} stars:>${stars}`;
  const r=await fetch('https://api.github.com/search/repositories?per_page=1&q='+encodeURIComponent(q),{headers:{accept:'application/vnd.github+json',authorization:'Bearer '+token,'user-agent':'ahead'}});
  const d=await r.json();
  if(!r.ok){console.error(r.status,phrase,d.message); if(r.status===403||r.status===429) await sleep(Number(r.headers.get('x-ratelimit-reset'))*1000-Date.now()+500); continue;}
  rows.push({phrase,ahead:d.total_count});
  console.log(String(d.total_count).padStart(4),'ahead of 138 |',phrase);
  await sleep(2300);
}
fs.writeFileSync('ahead.json',JSON.stringify({measuredAt:new Date().toISOString(),stars,rows},null,2)+'\n');
