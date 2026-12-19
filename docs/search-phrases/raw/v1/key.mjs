import {execFileSync} from 'node:child_process';
const token=execFileSync('gh',['auth','token'],{encoding:'utf8'}).trim();
const repo='DeadInternetStudios/devception';
const qs=['game idea generator','vibe coding game ideas','game idea generator','vibe coding game ideas'];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
for(const q of qs){
  const r=await fetch('https://api.github.com/search/repositories?per_page=20&page=1&q='+encodeURIComponent(q),{headers:{accept:'application/vnd.github+json',authorization:'Bearer '+token,'user-agent':'key'}});
  const d=await r.json();
  console.log('\n==',q,'total',d.total_count,'incomplete',d.incomplete_results);
  d.items.slice(0,10).forEach((x,i)=>console.log(i+1,x.stargazers_count,x.full_name,'|',(x.description||'').slice(0,110)));
  await sleep(2300);
}
const r2=await fetch('https://api.github.com/search/repositories?per_page=100&q='+encodeURIComponent('game idea generator'),{headers:{accept:'application/vnd.github+json',authorization:'Bearer '+token,'user-agent':'key'}});
const d2=await r2.json();
const idx=d2.items.findIndex(x=>x.full_name===repo); console.log('game idea generator 100-list idx',idx);
const r3=await fetch('https://api.github.com/repos/'+repo,{headers:{accept:'application/vnd.github+json',authorization:'Bearer '+token,'user-agent':'key'}});
const d3=await r3.json();
console.log('desc',JSON.stringify(d3.description),'len',d3.description.length,'topics',d3.topics.join(' '));
