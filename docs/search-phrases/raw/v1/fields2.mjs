import {execFileSync} from 'node:child_process';
const token = execFileSync('gh',['auth','token'],{encoding:'utf8'}).trim();
const repo='DeadInternetStudios/devception';
const words=['vibe-coding','game-ideas','prompt-engineering','slot-machine','cloudflare-workers','game-development','game-jam','game-jam','indie-games','typescript','vite','slot machine','game ideas','coding agent','build prompt','six reels','ticket','14,100,480','combinations','game idea generator','game idea machine','game ideas generator','generator for game ideas','random game idea generator','prompt for a game idea'];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
for(const w of words){
  const q=`repo:${repo} ${w}`;
  const r=await fetch('https://api.github.com/search/repositories?per_page=1&q='+encodeURIComponent(q),{headers:{accept:'application/vnd.github+json',authorization:'Bearer '+token,'user-agent':'fields'}});
  const d=await r.json();
  if(!r.ok){console.error('ERR',r.status,d.message); if(r.status===403||r.status===429){await sleep(Number(r.headers.get('x-ratelimit-reset'))*1000-Date.now()+500);} await sleep(2000); continue;}
  console.log(String(d.total_count).padStart(3), JSON.stringify(w));
  await sleep(2200);
}
