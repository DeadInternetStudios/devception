import fs from 'node:fs';
const cands = [
 'game jam name generator','game jam word generator','game jam genre generator','game jam pitch generator','game jam names','game jam randomizer','random game jam theme generator','game jam theme maker','game jam theme picker','game jam topic picker','game jam title generator','game jam name ideas','game jam generator prompt','game jam prompt generator','game jam idea randomizer','game jam challenge ideas','game jam constraint generator','game jam build prompt','game jam code prompt','game jam prompt for claude'
];
const cache = {};
async function suggest(q){
  if(cache[q]) return cache[q];
  try{
    const r=await fetch('https://suggestqueries.google.com/complete/search?client=firefox&hl=en&q='+encodeURIComponent(q),{signal:AbortSignal.timeout(8000)});
    cache[q]=(await r.json())[1].map(s=>String(s).toLowerCase());
  }catch(e){cache[q]=[];}
  await new Promise(r=>setTimeout(r,280));
  return cache[q];
}
const out={};
for(const p of cands){
  const w=p.toLowerCase().split(/\s+/);
  const prefixes=new Set();
  if(w.length>1) prefixes.add(w.slice(0,-1).join(' '));
  if(w.length>2) prefixes.add(w.slice(0,-2).join(' '));
  prefixes.add(p.toLowerCase().slice(0,Math.max(6,p.length-4)));
  let best=null;
  for(const pre of prefixes){
    const list=await suggest(pre);
    const i=list.indexOf(p.toLowerCase());
    if(i>=0){best={prefix:pre,rank:i+1,top:list.slice(0,8)};break;}
  }
  out[p]={prefixDemand:!!best,...(best||{}),prefixes:[...prefixes]};
  console.log((best?'YES r'+best.rank:'no   ').padEnd(8),p,'|',best?best.prefix:'');
}
fs.writeFileSync('jam-extra-prefix.json',JSON.stringify(out,null,2)+'\n');
