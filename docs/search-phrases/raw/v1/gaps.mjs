import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
const token=execFileSync('gh',['auth','token'],{encoding:'utf8'}).trim();
const phrases=['game idea generator','vibe coding game ideas','game ideas generator','random game idea generator','game jam idea generator','game design prompt generator','what game should I make','indie game ideas','small game ideas','game idea maker'];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const out=[];
for(const phrase of phrases){
  const r=await fetch('https://api.github.com/search/repositories?per_page=100&q='+encodeURIComponent(phrase),{headers:{accept:'application/vnd.github+json',authorization:'Bearer '+token,'user-agent':'gaps'}});
  const d=await r.json();
  if(!r.ok){console.error(r.status,d.message); await sleep(30000); continue;}
  const stars=d.items.map(x=>x.stargazers_count).sort((a,b)=>b-a);
  const row={phrase,total:d.total_count,incomplete:!!d.incomplete_results,topStars:stars.slice(0,10),maxStars:stars[0],median:stars[Math.floor(stars.length/2)],n:stars.length,top:d.items.slice(0,3).map(x=>({repo:x.full_name,stars:x.stargazers_count,description:x.description}))};
  out.push(row);
  console.log(phrase,'| total',row.total,'| top100 max',row.maxStars,'median',row.median,'| top3',row.top.map(x=>x.stars+' '+x.repo).join(' ; '));
  await sleep(2300);
}
fs.writeFileSync('gaps.json',JSON.stringify({measuredAt:new Date().toISOString(),rows:out},null,2)+'\n');
