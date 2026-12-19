import {execFileSync} from 'node:child_process';
const token=execFileSync('gh',['auth','token'],{encoding:'utf8'}).trim();
const repo='DeadInternetStudios/devception';
const qs=['idea in:description','ideas in:description','agent in:description','agents in:description','game in:description','games in:description','reel in:description','reels in:description','one ticket','a build prompt','for your coding agent'];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
for(const q of qs){
  const r=await fetch('https://api.github.com/search/repositories?per_page=1&q='+encodeURIComponent(`repo:${repo} ${q}`),{headers:{accept:'application/vnd.github+json',authorization:'Bearer '+token,'user-agent':'stem'}});
  const d=await r.json();
  console.log(String(d.total_count).padStart(2),q,d.message||'');
  await sleep(2300);
}
