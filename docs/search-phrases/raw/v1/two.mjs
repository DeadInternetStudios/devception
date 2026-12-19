import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
const token=execFileSync('gh',['auth','token'],{encoding:'utf8'}).trim();
const repo='DeadInternetStudios/devception';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const get=async p=>{
  const r=await fetch('https://api.github.com'+p,{headers:{accept:'application/vnd.github+json',authorization:'Bearer '+token,'user-agent':'devception-phrases'}});
  const d=await r.json();
  if(!r.ok) throw new Error(r.status+' '+JSON.stringify(d));
  return d;
};
const info=await get('/repos/'+repo); const stars=info.stargazers_count;
const rows=[];
for(const phrase of ['game pitch generator','game idea maker']){
  const d=await get('/search/repositories?per_page=100&page=1&q='+encodeURIComponent(phrase)); await sleep(2300);
  const a=await get('/search/repositories?per_page=1&q='+encodeURIComponent(phrase+' stars:>'+stars)); await sleep(2300);
  const m=await get('/search/repositories?per_page=1&q='+encodeURIComponent(`repo:${repo} ${phrase}`)); await sleep(2300);
  const idx=d.items.findIndex(x=>x.full_name===repo);
  rows.push({phrase,total:d.total_count,incomplete:!!d.incomplete_results,place:idx>=0?idx+1:null,pageOne:idx>=0&&idx<20,ahead:a.total_count,matched:m.total_count>0,top:d.items.slice(0,3).map(x=>({repo:x.full_name,stars:x.stargazers_count,description:x.description??''}))});
  console.log(phrase,'| repos',d.total_count,'| place',idx>=0?idx+1:'-','| ahead',a.total_count,'| matched',m.total_count>0);
  await sleep(2300);
}
fs.writeFileSync('two.json',JSON.stringify({repo,stars,measuredAt:new Date().toISOString(),rows},null,2)+'\n');
