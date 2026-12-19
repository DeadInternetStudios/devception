import {execFileSync} from 'node:child_process';
const token=execFileSync('gh',['auth','token'],{encoding:'utf8'}).trim();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
for(const q of ['game idea generator stars:>138','game ideas generator stars:>138','game idea website stars:>138','game idea machine stars:>138','indie game ideas stars:>138','video game idea generator stars:>138','random game idea generator stars:>138','small game ideas stars:>138','game idea tool stars:>138','what game should I make stars:>138']){
  const r=await fetch('https://api.github.com/search/repositories?per_page=10&q='+encodeURIComponent(q),{headers:{accept:'application/vnd.github+json',authorization:'Bearer '+token,'user-agent':'ahead-detail'}});
  const d=await r.json();
  console.log('\n',q,'total',d.total_count);
  (d.items||[]).forEach(x=>console.log('  ',x.stargazers_count,x.full_name,'|',(x.description||'').slice(0,100)));
  await sleep(2300);
}
