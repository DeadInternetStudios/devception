import {execFileSync} from 'node:child_process';
const token = execFileSync('gh',['auth','token'],{encoding:'utf8'}).trim();
const qs = ['repo:DeadInternetStudios/devception generator','repo:DeadInternetStudios/devception generator in:readme','repo:DeadInternetStudios/devception Frostshadow','repo:DeadInternetStudios/devception Frostshadow in:readme','repo:DeadInternetStudios/devception game idea generator in:readme','repo:DeadInternetStudios/devception game idea generator','repo:DeadInternetStudios/devception slot machine game ideas','repo:DeadInternetStudios/devception slot machine game ideas in:readme,description,name,topics'];
const sleep = ms=>new Promise(r=>setTimeout(r,ms));
for (const q of qs) {
  const r = await fetch('https://api.github.com/search/repositories?per_page=1&q='+encodeURIComponent(q), {headers:{accept:'application/vnd.github+json',authorization:'Bearer '+token,'user-agent':'x'}});
  const d = await r.json();
  console.log(r.status, d.total_count, q, d.message||'');
  await sleep(2300);
}
