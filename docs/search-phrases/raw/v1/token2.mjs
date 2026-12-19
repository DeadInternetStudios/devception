import {execFileSync} from 'node:child_process';
const token=execFileSync('gh',['auth','token'],{encoding:'utf8'}).trim();
const repo='DeadInternetStudios/devception';
const words=['game','games','game-development','game-ideas','vibe-coding','prompt-engineering','typescript','vite','indie','indie-games','cloudflare','workers','worker','engineering','engineer','flutter','developer','gaming','gamedev','reels','ticket','six','combinations','sign','signup','sign-up'];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
for (const w of words){
  const q=`repo:${repo} ${w}`;
  const r=await fetch('https://api.github.com/search/repositories?per_page=1&q='+encodeURIComponent(q),{headers:{accept:'application/vnd.github+json',authorization:'Bearer '+token,'user-agent':'tokens2'}});
  const d=await r.json();
  if(!r.ok){console.log('ERR',r.status,w,d.message); await sleep(30000); continue;}
  console.log(d.total_count>0?'yes ':'no  ',w);
  await sleep(2300);
}
