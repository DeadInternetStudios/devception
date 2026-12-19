import {execFileSync} from 'node:child_process';
const token = execFileSync('gh',['auth','token'],{encoding:'utf8'}).trim();
const repo = 'DeadInternetStudios/devception';
const words = ['generator','generate','game idea generator','brainstorm','game jam','indie game','indie games','claude code','cursor','codex','vibe coding','slot machine','game ideas','game development','game design','prompt','build prompt','reels','six reels','ticket','14,100,480','chaos','mutate','turbо','game concept','ai game','coding agent','prompt engineering','game jam idea','random game idea','game pitch','code','no sign-up'];
const sleep = ms => new Promise(r=>setTimeout(r,ms));
const out=[];
for (const w of words) {
  const q = `repo:${repo} ${w}`;
  const r = await fetch('https://api.github.com/search/repositories?per_page=1&q='+encodeURIComponent(q),{headers:{accept:'application/vnd.github+json',authorization:'Bearer '+token,'user-agent':'devception-fields'}});
  const d = await r.json();
  if (!r.ok) { console.error('ERR',r.status,d.message); if(r.status===403||r.status===429){await sleep((Number(r.headers.get('x-ratelimit-reset')||0)*1000-Date.now()+500));} continue; }
  out.push({term:w,total:d.total_count});
  console.log(String(d.total_count).padStart(3), w);
  await sleep(2300);
}
execFileSync('sh',['-c','true']);
