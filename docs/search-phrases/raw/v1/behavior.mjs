import {execFileSync} from 'node:child_process';
const token=execFileSync('gh',['auth','token'],{encoding:'utf8'}).trim();
const repo='DeadInternetStudios/devception';
const qs=[
 'vibe coding','vibe','vibe-coding','coding','generator','"game idea generator"',
 'Frostshadow','Frostshadow in:readme','in:name Frostshadow','in:description Frostshadow','in:topics Frostshadow',
 'synergies','yetis','Chaos','game idea generator in:readme','game idea generator in:description','game idea generator in:name','game idea generator in:topics',
 '"game ideas"','"slot machine"','"six reels"','"one ticket"',
];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
for(const q of qs){
  const full=`repo:${repo} ${q}`;
  const r=await fetch('https://api.github.com/search/repositories?per_page=1&q='+encodeURIComponent(full),{headers:{accept:'application/vnd.github+json',authorization:'Bearer '+token,'user-agent':'behavior'}});
  const d=await r.json();
  if(!r.ok){console.log('ERR',r.status,q,d.message); await sleep(30000); continue;}
  console.log(String(d.total_count).padStart(3), JSON.stringify(q));
  await sleep(2200);
}
