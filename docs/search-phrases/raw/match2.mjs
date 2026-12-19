import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const token=execFileSync('gh',['auth','token'],{encoding:'utf8'}).trim();
const repo='DeadInternetStudios/devception';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const phrases=JSON.parse(fs.readFileSync('candidates.json','utf8'));
const out=[];
for(const phrase of phrases){
  if(out.some(o=>o.phrase===phrase)) continue;
  let r=await fetch('https://api.github.com/search/repositories?per_page=1&q='+encodeURIComponent(`repo:${repo} ${phrase}`),{headers:{accept:'application/vnd.github+json',authorization:'Bearer '+token,'user-agent':'match'}});
  if(r.status===403||r.status===429){const reset=Number(r.headers.get('x-ratelimit-reset')||0);await sleep(Math.max(2000,reset*1000-Date.now()+500));r=await fetch('https://api.github.com/search/repositories?per_page=1&q='+encodeURIComponent(`repo:${repo} ${phrase}`),{headers:{accept:'application/vnd.github+json',authorization:'Bearer '+token,'user-agent':'match'}});}
  const d=await r.json();
  out.push({phrase,matches:d.total_count>0});
  fs.writeFileSync('match2.json',JSON.stringify(out,null,2)+'\n');
  console.log(out.length, d.total_count>0?'match':'NO   ', phrase);
  await sleep(2300);
}
