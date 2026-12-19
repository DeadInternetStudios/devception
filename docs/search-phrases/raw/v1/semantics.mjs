import {execFileSync} from 'node:child_process';
const token=execFileSync('gh',['auth','token'],{encoding:'utf8'}).trim();
const qs=['game idea generator','generator game idea','idea generator game','game random idea','random game idea','game generator random','game jam idea generator','generator jam game idea','claude prompt game','game prompt claude code','prompt game code','vibe coding game ideas','ideas game coding vibe','concept game generator','game concept generator'];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
for(const q of qs){
  const r=await fetch('https://api.github.com/search/repositories?per_page=1&q='+encodeURIComponent(q),{headers:{accept:'application/vnd.github+json',authorization:'Bearer '+token,'user-agent':'sem'}});
  const d=await r.json();
  console.log(String(d.total_count).padStart(5), JSON.stringify(q));
  await sleep(2300);
}
