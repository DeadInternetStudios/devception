import {execFileSync} from 'node:child_process';
const token=execFileSync('gh',['auth','token'],{encoding:'utf8'}).trim();
for (const repo of ['ManojKumarPatnaik/Major-project-list','AlterLab-IEU/AlterLab_GameForge','alinebastos/dev-practice']){
  const r=await fetch('https://api.github.com/repos/'+repo,{headers:{accept:'application/vnd.github+json',authorization:'Bearer '+token,'user-agent':'why'}});
  const d=await r.json();
  console.log('\n',repo,d.stargazers_count);
  console.log(' desc:',d.description);
  console.log(' topics:',(d.topics||[]).join(', '));
  await new Promise(r=>setTimeout(r,1000));
}
