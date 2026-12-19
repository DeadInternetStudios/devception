import {execFileSync} from 'node:child_process';
const q = process.argv[2];
const sort = process.argv[3];
const per=100, maxPages=10;
let page=1, found=null, total=null;
while(page<=maxPages){
  const url='/search/repositories?per_page='+per+'&page='+page+'&q='+encodeURIComponent(q)+(sort?'&sort='+sort:'');
  const out=execFileSync('gh',['api','-X','GET',url],{encoding:'utf8',maxBuffer:128*1024*1024});
  const j=JSON.parse(out); total=j.total_count;
  const idx=j.items.findIndex(x=>x.full_name==='DeadInternetStudios/devception');
  if(idx>=0){found=(page-1)*per+idx+1; break;}
  if(j.items.length<per) break;
  page++;
}
console.log(JSON.stringify({q,sort:sort??'best match',total,place:found,scanned:(page-1)*per+ ' +' }));
