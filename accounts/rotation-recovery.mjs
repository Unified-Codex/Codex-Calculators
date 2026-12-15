import {dashboardFields} from './dashboard.mjs';

// These three small health records are local to the Worker isolate. Never
// retain a request, a user ID, or a running promise between requests.
export async function fetchSnapshots(health,{full,tenno,alternate},inspect){
  const cooling=url=>health.get(url)?.retryAt>Date.now();
  async function read(url,cancel){
    const start=Date.now();
    const timeout=cancel&&setTimeout(()=>cancel.abort('timeout'),3800);
    let data=null,state='failed';
    try{
      const reply=await fetch(url,{redirect:'manual',signal:cancel?.signal??AbortSignal.timeout(url===full?2400:3800),
        headers:{'User-Agent':'UnifiedTools/10.2 (+https://unified-tools.com/)',Accept:'application/json'}});
      if(reply.ok){
        data=await reply.json();
        state=inspect(url,data,Date.now());
      }else await reply.body?.cancel();
    }catch{/* Treat timeouts and malformed feeds like unavailable hosts. */}
    finally{if(timeout)clearTimeout(timeout)}
    if(cancel?.signal.reason==='unneeded')return null;
    const prior=health.get(url);
    if(!prior||prior.start<=start){
      const failures=state==='failed'?Math.min(5,(prior?.failures||0)+1):0;
      const retryAt=failures<3?0:Date.now()+60000*2**(failures-3);
      health.set(url,{start,state,failures,retryAt,latency:Date.now()-start});
    }
    return {data:state==='failed'?null:data,state};
  }

  // Keep at least one full-world provider available, even during a broad outage.
  // A partial primary can still supply healthy panels. Hedge slow or unreliable
  // primaries early, while leaving fast, complete responses on the cheap path.
  const prior=health.get(full);
  const primary=cooling(full)&&!cooling(alternate)?Promise.resolve({data:null,state:'failed'}):read(full);
  const mirror=cooling(tenno)?null:read(tenno);
  let timer;
  const delay=prior&&(prior.state!=='ok'||prior.latency>1500)?200:800;
  const first=await Promise.race([primary,new Promise(resolve=>{timer=setTimeout(resolve,delay)})]);
  clearTimeout(timer);
  const controller=new AbortController();
  const extra=first?.state==='ok'||cooling(alternate)?null:read(alternate,controller);
  const result=await primary;
  if(result.state==='ok'&&extra)controller.abort('unneeded');
  const results=[result,await mirror,result.state==='ok'?null:await extra];
  return results.map(r=>r?.data??null);
}

const ageLimit=600000;
const current=(stamp,now)=>Number.isSafeInteger(stamp)&&stamp>=now-ageLimit&&stamp<=now+60000;
const live=(r,now)=>Date.parse(r?.activation)<=now&&Date.parse(r?.expiry)>now;

// This private cache key holds only the previously validated public projection.
// Recheck expirations on *every* hit, including during the 45-second fast path.
function retained(value,now){
  if(!value)return;
  const {cetusTime}=value;
  // Mixed-source snapshots age row by row. A newer mirror cannot renew the
  // normal provider's old missions, or the other way around.
  const usable=r=>current(r?.sourceTime,now)&&live(r,now);
  const fissures=value.fissures.filter(usable);
  const syndicateMissions=value.syndicateMissions.filter(usable);
  const cycle=current(cetusTime,now)&&live(value.cetusCycle,now);
  const dashboard={};
  for(const [key,field] of Object.entries(value.dashboard)){
    if(!current(field.time,now))continue;
    const input=key==='CTLAB'||key==='CTHEX'?{archimedeas:[field.value]}:{[key]:field.value};
    const fields=dashboardFields(input,now);
    if(Object.hasOwn(fields,key))dashboard[key]={time:field.time,value:fields[key]};
  }
  // Do not prolong an empty confirmation through an outage.
  const emptyConfirmed=current(value.fissureTime,now)&&value.emptyConfirmed&&now-value.fissureTime<45000;
  const fissureTime=emptyConfirmed?value.fissureTime:Math.max(0,...fissures.map(m=>m.sourceTime));
  const boardTime=Math.max(0,...syndicateMissions.map(b=>b.sourceTime));
  const time=Math.max(fissureTime,boardTime,cycle?cetusTime:0,...Object.values(dashboard).map(d=>d.time));
  if(!time)return;
  return {time,fissures,syndicateMissions,dashboard,...(cycle&&{cetusCycle:value.cetusCycle,cetusTime}),
    ...(syndicateMissions.length&&{boardTime}),...((fissures.length||emptyConfirmed)&&{fissureTime}),
    ...(emptyConfirmed&&{emptyConfirmed:true})};
}

export async function readSnapshot(cache,key){
  if(!cache)return;
  try{
    const hit=await cache.match(key);
    if(!hit)return;
    const {checked,value}=await hit.json(),now=Date.now();
    if(current(checked,now)&&checked<=now)return {checked,value:retained(value,now)};
  }catch{/* A corrupt or unavailable cache is a miss. */}
}

export async function rememberSnapshot(cache,key,value,checked){
  if(!cache)return;
  // Setting a new probe time never extends a row's original freshness limit.
  const seconds=Math.ceil((Math.min(checked,value.time)+ageLimit-checked)/1000);
  if(seconds<=0)return;
  try{
    await cache.put(key,Response.json({checked,value},{headers:{'Cache-Control':'public, max-age='+seconds}}));
  }catch{/* A cache write is never required for recovery. */}
}

export function supplement(fresh,previous,now){
  const prior=retained(previous,now);
  if(!prior)return fresh;
  if(!fresh)return prior;
  // Never fill individual holes in a current rotation from the cache. Doing
  // so could resurrect cancelled missions. Cross-provider repair happens first.
  if(!fresh.fissureTime&&prior.fissures.length){
    fresh.fissures=prior.fissures;
    fresh.fissureTime=prior.fissureTime;
  }
  // A missing entire planet is independent of jobs on another planet.
  const tag=b=>b.id.replace(/^\d+/,'');
  const present=new Set(fresh.syndicateMissions.map(tag));
  for(const board of prior.syndicateMissions){
    if(present.has(tag(board)))continue;
    fresh.syndicateMissions.push(board);
    fresh.boardTime=Math.max(fresh.boardTime||0,board.sourceTime);
  }
  if(!fresh.cetusCycle&&prior.cetusCycle){
    fresh.cetusCycle=prior.cetusCycle;
    fresh.cetusTime=prior.cetusTime;
  }
  for(const [key,field] of Object.entries(prior.dashboard)){
    if(!Object.hasOwn(fresh.dashboard,key)||field.time>fresh.dashboard[key].time)fresh.dashboard[key]=field;
  }
  fresh.time=Math.max(fresh.fissureTime||0,fresh.boardTime||0,fresh.cetusTime||0,
    ...Object.values(fresh.dashboard).map(field=>field.time));
  return fresh;
}
