import {nodes} from './rotation-nodes.mjs';

// Fixed public feeds only. Never pass caller URLs, cookies or headers upstream.
const tenno='https://api.tenno.tools/worldstate/pc/fissures';
const full='https://api.warframestat.us/pc';
const tiers=['','Lith','Meso','Neo','Axi','Requiem','Omnia'];
const name=v=>typeof v==='string'?v.trim().slice(0,180):'';
const iso=v=>new Date(v).toISOString();
const locations=new Map(Object.entries(nodes).map(([key,[label]])=>[label,key]));

export function rotations(world,mirror,now=Date.now()){
  const current=t=>Number.isSafeInteger(t)&&t>=now-600000&&t<=now+60000;
  const active=(start,end)=>start>0&&start<=now&&end>now&&end<now+26*3600000;
  const stamp=Date.parse(world?.timestamp),backup=Number(mirror?.time)*1000;
  const missions=new Map(),syndicateMissions=[];
  if(current(stamp)){
    for(const m of Array.isArray(world.fissures)?world.fissures:[]){
      if(!m||!active(Date.parse(m.activation),Date.parse(m.expiry))||!name(m.id)||
         !name(m.node)||!name(m.missionType)||typeof m.isStorm!=='boolean'||tiers.indexOf(m.tier)<1)continue;
      missions.set(m.id,{id:name(m.id),node:name(m.node),nodeKey:name(m.nodeKey),
        missionType:name(m.missionType),enemy:name(m.enemy),tier:m.tier,tierNum:tiers.indexOf(m.tier),
        isStorm:m.isStorm,isHard:m.isHard===true,activation:m.activation,expiry:m.expiry});
    }
    for(const b of Array.isArray(world.syndicateMissions)?world.syndicateMissions:[]){
      if(!/^\d*(Cetus|Solaris|Entrati|TauFornax)Syndicate$/.test(name(b?.id))||
         !active(Date.parse(b.activation),Date.parse(b.expiry)))continue;
      const jobs=[];
      for(const j of Array.isArray(b.jobs)?b.jobs:[]){
        if(!name(j?.type)||!Array.isArray(j.enemyLevels)||!j.enemyLevels.every(Number.isFinite))continue;
        jobs.push({id:name(j.id),type:name(j.type),uniqueName:name(j.uniqueName),enemyLevels:j.enemyLevels,
          standingStages:Array.isArray(j.standingStages)?j.standingStages.filter(Number.isFinite):[]});
      }
      syndicateMissions.push({id:b.id,activation:b.activation,expiry:b.expiry,jobs});
    }
  }
  // Tenno Tools' outer timestamp is the snapshot time. The inner one is the last rotation change.
  if(current(backup)&&Array.isArray(mirror.fissures?.data)){
    for(const f of mirror.fissures.data){
      const start=f?.start*1000,end=f?.end*1000,id=name(f?.id);
      if(!id||missions.has(id)||!active(start,end)||typeof f.hard!=='boolean'||tiers.indexOf(f.tier)<1)continue;
      const [planet,place]=name(f.location).split('/');
      if(!planet||!place||!name(f.missionType))continue;
      const node=place+' ('+planet+')';
      missions.set(id,{id,node,nodeKey:locations.get(node)||'',missionType:name(f.missionType),
        enemy:name(f.faction),tier:f.tier,tierNum:tiers.indexOf(f.tier),isStorm:false,isHard:f.hard,
        activation:iso(start),expiry:iso(end)});
    }
  }
  if(!missions.size&&!syndicateMissions.length)throw Error('No current rotations');
  return {time:Math.max(current(stamp)?stamp:0,current(backup)?backup:0),fissures:[...missions.values()],syndicateMissions};
}

async function read(url){
  try{
    const reply=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(5000),
      headers:{'User-Agent':'CodexCalculators/9.0.1 (+https://unified-codex.github.io/Codex-Calculators/)',Accept:'application/json'}});
    return reply.ok?await reply.json():null;
  }catch{return null}
}

export async function publicRotations(origin){
  const cache=globalThis.caches?.default;
  const key=origin+'/api/rotations';
  const hit=await cache?.match(key).catch(()=>null);
  if(hit)return hit;
  const unavailable=reason=>Response.json({reason},{status:503,headers:{'Cache-Control':'no-store'}});
  const [world,mirror]=await Promise.all([read(full),read(tenno)]);
  let payload;
  try{payload=rotations(world,mirror)}catch{return unavailable('no-current-rotations')}
  const response=Response.json(payload,{headers:{
    'Access-Control-Allow-Origin':'*','Cache-Control':'public, max-age=45',
    'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"
  }});
  if(cache)await cache.put(key,response.clone()).catch(()=>{});
  return response;
}
