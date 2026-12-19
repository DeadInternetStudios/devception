import {execFileSync} from 'node:child_process';
const token=execFileSync('gh',['auth','token'],{encoding:'utf8'}).trim();
const repo='DeadInternetStudios/devception';
const words=['generator','generate','generated','random','video','jam','claude','code','vibe','coding','should','make','concept','design','idea','ideas','prompt','prompts','agent','agents','dev','development','gaming','small','worth','build','building','slot','machine','roll'];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const present=[];
for (const w of words){
  const q=`repo:${repo} ${w}`;
  const r=await fetch('https://api.github.com/search/repositories?per_page=1&q='+encodeURIComponent(q),{headers:{accept:'application/vnd.github+json',authorization:'Bearer '+token,'user-agent':'tokens'}});
  const d=await r.json();
  if(!r.ok){console.log('ERR',r.status,w,d.message); await sleep(30000); continue;}
  if(d.total_count>0) present.push(w);
  console.log(d.total_count>0?'yes ':'no  ',w);
  await sleep(2300);
}
console.log('present:',present.join(' '));
