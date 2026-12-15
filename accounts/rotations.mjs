import {nodes} from './rotation-nodes.mjs';
import {dashboardFields} from './dashboard.mjs';
import {fetchSnapshots,readSnapshot,rememberSnapshot,supplement} from './rotation-recovery.mjs';

// Fixed public feeds only. Never pass caller URLs, cookies or headers upstream.
const tenno='https://api.tenno.tools/worldstate/pc/fissures';
const full='https://api.warframestat.us/pc';
// Warframe Nexus parses the global game feed independently. Its public
// envelope includes job IDs, Railjack storms and the actual Cetus clock.
const alternate='https://warframe-nexus-zjm.onrender.com/api/worldstate?lang=en&region=global';
const official='https://api.warframe.com/cdn/worldState.php';
const tiers=['','Lith','Meso','Neo','Axi','Requiem','Omnia'];
const name=v=>typeof v==='string'?v.trim().slice(0,180):'';
const iso=v=>new Date(v).toISOString();
const locations=new Map(Object.entries(nodes).map(([key,[label]])=>[label,key]));

const current=(t,now)=>Number.isSafeInteger(t)&&t>=now-600000&&t<=now+60000;
const active=(start,end,now)=>start>now-26*3600000&&start<=now&&end>now&&end<now+26*3600000;
const timed=(m,stamp,now)=>typeof m?.activation==='string'&&typeof m.expiry==='string'&&
  Date.parse(m.activation)<=stamp&&active(Date.parse(m.activation),Date.parse(m.expiry),now);
const liveFissure=(m,stamp,now)=>timed(m,stamp,now)&&name(m.id)&&name(m.node)&&name(m.missionType)&&
  typeof m.isStorm==='boolean'&&(m.isStorm||typeof m.isHard==='boolean')&&tiers.indexOf(m.tier)>0;
const ordinary=j=>Array.isArray(j?.enemyLevels)&&j.enemyLevels[0]<50&&!/VaultBounty|Narmer/.test(j.uniqueName);
function validAlternate({meta,data}={},now){
  return meta?.region==='global'&&meta.lang==='en'&&meta.stale===false&&meta.upstream===official&&
    current(meta.fetchedAtMs,now)&&current(Date.parse(data?.timestamp),now);
}
function needsRecovery(world,now,fields){
  const stamp=Date.parse(world?.timestamp),cycle=world?.cetusCycle;
  if(!current(stamp,now)||now-stamp>300000||typeof cycle?.isDay!=='boolean'||
    !active(Date.parse(cycle.activation),Date.parse(cycle.expiry),now))return true;
  const fissures=world?.fissures;
  if(!Array.isArray(fissures)||new Set(fissures.filter(m=>liveFissure(m,stamp,now)).map(m=>name(m.id))).size<4||
     fissures.filter(m=>Date.parse(m?.expiry)<now-60000).length>fissures.length/2)return true;
  const boards=Array.isArray(world.syndicateMissions)?world.syndicateMissions:[];
  // The rotation route also repairs a partially published Dashboard, even if
  // the fissures themselves are fine. The alternate does not publish news.
  if(['cambionCycle','duviriCycle','vallisCycle','zarimanCycle','sortie','archonHunt',
    'voidTrader','nightwave','alerts','events','dailyDeals','invasions','CTLAB','CTHEX','calendar']
    .some(key=>!Object.hasOwn(fields,key)))return true;
  return ['Cetus','Solaris','Entrati'].some(tag=>!boards.some(b=>
    name(b?.id).replace(/^\d+/,'')===tag+'Syndicate'&&active(Date.parse(b.activation),Date.parse(b.expiry),now)&&
    Array.isArray(b.jobs)&&b.jobs.some(ordinary)));
}
export function rotations(world,mirror,now=Date.now(),extra){
  const backup=Number(mirror?.time)*1000;
  const missions=new Map(),boards=new Map();
  let cetusCycle,cetusTime;
  const dashboard={};
  const sources=[world];
  if(extra&&validAlternate(extra,now))sources.push(extra.data);
  // Newer verified rows take precedence. A partial response can supplement
  // a missing board, but cannot replace a board with a clock or an empty list.
  for(const world of sources.sort((a,b)=>Date.parse(b?.timestamp)-Date.parse(a?.timestamp))){
    const stamp=Date.parse(world?.timestamp);
    if(!current(stamp,now))continue;
    // A newer Tenno Tools timestamp only dates its fissures. Each dashboard
    // section keeps the timestamp of the snapshot that supplied that section.
    for(const [key,value] of Object.entries(dashboardFields(world,now))){
      if(!Object.hasOwn(dashboard,key))dashboard[key]={time:stamp,value};
    }
    const c=world.cetusCycle;
    if(!cetusCycle&&typeof c?.isDay==='boolean'&&timed(c,stamp,now)&&(!c.state||c.state===(c.isDay?'day':'night'))){
      cetusCycle={activation:c.activation,expiry:c.expiry,isDay:c.isDay,state:c.isDay?'day':'night'};
      cetusTime=stamp;
    }
    for(const m of Array.isArray(world.fissures)?world.fissures:[]){
      if(!liveFissure(m,stamp,now)||missions.has(name(m.id)))continue;
      missions.set(name(m.id),{sourceTime:stamp,id:name(m.id),node:name(m.node),nodeKey:name(m.nodeKey),
        missionType:name(m.missionType),enemy:name(m.enemy),tier:m.tier,tierNum:tiers.indexOf(m.tier),
        isStorm:m.isStorm,isHard:m.isHard===true,activation:m.activation,expiry:m.expiry});
    }
    for(const b of Array.isArray(world.syndicateMissions)?world.syndicateMissions:[]){
      const tag=name(b?.id).replace(/^\d+/,'');
      if(!/^(Cetus|Solaris|Entrati|TauFornax)Syndicate$/.test(tag)||
         !timed(b,stamp,now))continue;
      const jobs=[];
      for(const j of Array.isArray(b.jobs)?b.jobs:[]){
        if(!name(j?.type)||!Array.isArray(j.enemyLevels)||j.enemyLevels.length!==2||!j.enemyLevels.every(Number.isFinite))continue;
        if(j.timeBound&&(!['day','night'].includes(j.timeBound)||!Number.isFinite(Date.parse(j.expiry))))continue;
        jobs.push({id:name(j.id),type:name(j.type),uniqueName:name(j.uniqueName),enemyLevels:j.enemyLevels,
          ...(j.timeBound?{timeBound:j.timeBound,expiry:j.expiry}:{}),
          standingStages:Array.isArray(j.standingStages)?j.standingStages.filter(Number.isFinite):[]});
      }
      const saved=boards.get(tag);
      if(saved&&(saved.jobs.some(ordinary)||!jobs.some(ordinary)))continue;
      if(jobs.length||tag==='TauFornaxSyndicate'){
        boards.set(tag,{sourceTime:stamp,id:name(b.id),activation:b.activation,expiry:b.expiry,jobs});
      }
    }
  }
  // Tenno Tools' outer timestamp is the snapshot time. The inner one is the last rotation change.
  if(current(backup,now)&&Array.isArray(mirror.fissures?.data)){
    for(const f of mirror.fissures.data){
      const start=f?.start*1000,end=f?.end*1000,id=name(f?.id);
      if(!id||missions.has(id)||!active(start,end,now)||start>backup||typeof f.hard!=='boolean'||tiers.indexOf(f.tier)<1)continue;
      const [planet,place]=name(f.location).split('/');
      if(!planet||!place||!name(f.missionType))continue;
      const node=place+' ('+planet+')';
      missions.set(id,{sourceTime:backup,id,node,nodeKey:locations.get(node)||'',missionType:name(f.missionType),
        enemy:name(f.faction),tier:f.tier,tierNum:tiers.indexOf(f.tier),isStorm:false,isHard:f.hard,
        activation:iso(start),expiry:iso(end)});
    }
  }
  const emptyConfirmed=!missions.size&&sources.length===2&&sources.every(s=>
    current(Date.parse(s?.timestamp),now)&&Array.isArray(s.fissures)&&!s.fissures.length);
  const fissures=[...missions.values()],syndicateMissions=[...boards.values()];
  const fissureTime=emptyConfirmed?Math.max(...sources.map(s=>Date.parse(s.timestamp))):
    Math.max(0,...fissures.map(m=>m.sourceTime));
  const boardTime=Math.max(0,...syndicateMissions.map(b=>b.sourceTime));
  const time=Math.max(fissureTime,boardTime,cetusTime||0,...Object.values(dashboard).map(field=>field.time));
  if(!time)throw Error('No current rotations');
  return {time,fissures,syndicateMissions,cetusCycle,cetusTime,dashboard,
    ...(fissureTime&&{fissureTime}),...(boardTime&&{boardTime}),...(emptyConfirmed&&{emptyConfirmed})};
}

const health=new Map();
export async function publicRotations(origin,providers=health){
  const cache=globalThis.caches?.default;
  const key=origin+'/api/rotations?validated=2';
  const saved=await readSnapshot(cache,key);
  let payload=saved?.value;
  if(!payload||Date.now()-saved.checked>=45000){
    const [world,mirror,extra]=await fetchSnapshots(providers,{full,tenno,alternate},(url,data,now)=>{
      if(url===tenno)return current(data?.time*1000,now)&&Array.isArray(data.fissures?.data)&&
        data.fissures.data.some(f=>active(f?.start*1000,f?.end*1000,now))?'ok':'failed';
      if(url===alternate)return data&&validAlternate(data,now)?'ok':'failed';
      if(!current(Date.parse(data?.timestamp),now))return 'failed';
      return needsRecovery(data,now,dashboardFields(data,now))?'partial':'ok';
    });
    const now=Date.now();
    let fresh;
    try{fresh=rotations(world,mirror,now,extra)}catch{/* All sources failed. */}
    payload=supplement(fresh,saved?.value,now);
    if(!payload)return Response.json({reason:'no-current-rotations'},{status:503,headers:{'Cache-Control':'no-store'}});
    await rememberSnapshot(cache,key,payload,now);
  }
  return Response.json(payload,{headers:{
    'Access-Control-Allow-Origin':'*','Cache-Control':'public, max-age=45',
    'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"
  }});
}
