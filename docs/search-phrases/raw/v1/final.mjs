import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
const token=execFileSync('gh',['auth','token'],{encoding:'utf8'}).trim();
const repo='DeadInternetStudios/devception';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const get=async p=>{
  const r=await fetch('https://api.github.com'+p,{headers:{accept:'application/vnd.github+json',authorization:'Bearer '+token,'user-agent':'devception-phrases'}});
  const d=await r.json();
  if(!r.ok){throw new Error(r.status+' '+JSON.stringify(d));}
  return d;
};
const phrases=[
  'game idea generator','game ideas generator','random game idea generator','video game idea generator',
  'game jam idea generator','game design prompt generator','game concept generator','vibe coding game ideas',
  'game idea prompt','game idea machine','slot machine game ideas','game ideas slot machine',
  'game idea build prompt','game ideas for coding agents','game dev ideas','build prompt for coding agent',
  'coding agent build prompt','game prompt for Claude Code','what game should I make','game jam generator',
];
const info=await get('/repos/'+repo);
const stars=info.stargazers_count;
const rows=[];
for(const phrase of phrases){
  const d=await get('/search/repositories?per_page=100&page=1&q='+encodeURIComponent(phrase));
  await sleep(2300);
  const a=await get('/search/repositories?per_page=1&q='+encodeURIComponent(phrase+' stars:>'+stars));
  const idx=d.items.findIndex(x=>x.full_name===repo);
  rows.push({phrase,total:d.total_count,incomplete:!!d.incomplete_results,place:idx>=0?idx+1:null,pageOne:idx>=0&&idx<20,ahead:a.total_count,stars:stars,top:d.items.slice(0,3).map(x=>({repo:x.full_name,stars:x.stargazers_count,description:x.description??''}))});
  console.log(String(rows.length).padStart(2),phrase,'|',d.total_count,'repos | place',idx>=0?idx+1:'-','| more stars',a.total_count);
  await sleep(2300);
}
fs.writeFileSync('phrases.json',JSON.stringify({repo,stars,measuredAt:new Date().toISOString(),rows},null,2)+'\n');
