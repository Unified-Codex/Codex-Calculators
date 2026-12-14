import {setTimeout as delay} from 'node:timers/promises';

// A Promise can satisfy waitForFunction's truthiness check before it resolves.
// Evaluate one probe at a time and require an explicit true. A probe may instead
// return a short diagnostic string to explain why it is still waiting.
export async function waitForCheck(page,label,probe,{arg=null,timeout=10000}={}){
  let timer,last='no reply';
  const deadline=new Promise((_,reject)=>{
    timer=setTimeout(()=>reject(Error(`${label} timed out after ${timeout} ms (${last})`)),timeout);
  });
  try{
    while(true){
      const result=await Promise.race([page.evaluate(probe,arg),deadline]);
      if(result===true)return;
      last=typeof result==='string'?result:'not ready';
      await Promise.race([delay(100),deadline]);
    }
  }finally{clearTimeout(timer)}
}

export function waitForCatalogs(page){
  return waitForCheck(page,'Offline catalog warm-up',async()=>{
    const state=navigator.serviceWorker.controller?.state;
    if(state!=='activated')return 'controller '+(state||'missing');
    const cache=await caches.open('codex-calcs-catalogs-v3');
    for(const file of ['data/drops.json','data/loadouts.json']){
      const entry=await cache.match(new URL(file,location.href));
      if(!entry?.ok||!(Number(entry.headers.get('X-Codex-Cached-At'))>0))return 'missing validated '+file;
    }
    return true;
  },{timeout:25000});
}
