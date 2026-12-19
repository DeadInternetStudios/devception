import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
const token=execFileSync('gh',['auth','token'],{encoding:'utf8'}).trim();
const repo='DeadInternetStudios/devception';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const get=async p=>{
  const r=await fetch('https://api.github.com'+p,{headers:{accept:'application/vnd.github+json',authorization:'Bearer '+token,'user-agent':'forecast'}});
  const d=await r.json();
  if(!r.ok){throw new Error(r.status+' '+JSON.stringify(d));}
  return d;
};
const info=await get('/repos/'+repo);
const stars=info.stargazers_count;
console.log('stars',stars,'desc length',info.description.length);
const phrases=['game idea generator','game ideas generator','random game idea generator','vibe coding game ideas','game jam idea generator','game jam generator','game prompt for Claude Code','game concept generator','game idea maker','game design prompt generator','game idea tool','game idea website','game idea brainstorm','what game should I make','video game idea generator','game prompt for Claude Code','Claude Code game','Codex game','vibe coding game'];
const rows=[];
for(const phrase of phrases){
  const a=await get('/search/repositories?per_page=1&q='+encodeURIComponent(phrase+' stars:>'+stars));
  await sleep(2300);
  const t=await get('/search/repositories?per_page=1&q='+encodeURIComponent(phrase));
  rows.push({phrase,repos:t.total_count,ahead:a.total_count});
  console.log(String(t.total_count).padStart(4),'repos,',String(a.total_count).padStart(4),'ahead |',phrase);
  await sleep(2300);
}
fs.writeFileSync('forecast.json',JSON.stringify({repo,stars,measuredAt:new Date().toISOString(),rows},null,2)+'\n');
