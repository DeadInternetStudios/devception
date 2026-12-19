import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
const token=execFileSync('gh',['auth','token'],{encoding:'utf8'}).trim();
const repo='DeadInternetStudios/devception';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const phrases=JSON.parse(fs.readFileSync('phrases.json','utf8')).rows.map(r=>r.phrase);
const out=[];
for(const phrase of phrases){
  const r=await fetch('https://api.github.com/search/repositories?per_page=1&q='+encodeURIComponent(`repo:${repo} ${phrase}`),{headers:{accept:'application/vnd.github+json',authorization:'Bearer '+token,'user-agent':'match'}});
  const d=await r.json();
  out.push({phrase,matches:d.total_count>0});
  console.log(d.total_count>0?'match  ':'NO     ',phrase);
  await sleep(2300);
}
fs.writeFileSync('match.json',JSON.stringify(out,null,2)+'\n');
