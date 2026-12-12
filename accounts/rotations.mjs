import {nodes} from './rotation-nodes.mjs';

// Fixed public game feed. Never pass the caller's URL, cookies or headers upstream.
const source='https://api.warframe.com/cdn/worldState.php';
const tiers=['','Lith','Meso','Neo','Axi','Requiem','Omnia'];
const ms=v=>Number(v?.$date?.$numberLong??v?.$date);
const iso=v=>new Date(v).toISOString();
const name=v=>typeof v==='string'?v.slice(0,180):'';
function active(item,now){
  const start=ms(item?.Activation),end=ms(item?.Expiry);
  return Number.isSafeInteger(start)&&start>0&&start<=now&&end>now&&end<now+26*3600000;
}
export function rotations(world,now=Date.now()){
  const time=Number(world?.Time)*1000;
  if(!Number.isSafeInteger(time)||time<now-600000||time>now+60000)throw Error('Stale world state');
  const fissures=[],syndicateMissions=[];
  for(const [key,isStorm] of [['ActiveMissions',false],['VoidStorms',true]]){
    if(!Array.isArray(world[key]))continue;
    for(const item of world[key]){
      if(!active(item,now))continue;
      const id=name(item._id?.$oid||item._id?.$id);
      const nodeKey=name(item.Node),tierNum=Number(/^VoidT([1-6])$/.exec(item.Modifier||item.ActiveMissionTier)?.[1]);
      if(!id||!tierNum||!/^([A-Za-z]+)Node\d+$/.test(nodeKey))continue;
      // Tau labels and new nodes are resolved by the same client as the primary feed.
      const [node,missionType,enemy]=nodes[nodeKey]||[nodeKey,name(item.MissionType)||'—',''];
      fissures.push({id,node,nodeKey,missionType,enemy,tier:tiers[tierNum],tierNum,isStorm,isHard:item.Hard===true,
        activation:iso(ms(item.Activation)),expiry:iso(ms(item.Expiry))});
    }
  }
  for(const board of Array.isArray(world.SyndicateMissions)?world.SyndicateMissions:[]){
    if(!active(board,now)||!/^((Cetus|Solaris|Entrati|TauFornax)Syndicate)$/.test(board.Tag))continue;
    const end=ms(board.Expiry),jobs=[];
    for(const job of Array.isArray(board.Jobs)?board.Jobs:[]){
      const id=name(job?.jobType).split('/').pop();
      if(!id&&!job?.isVault)continue;
      const type=job.isVault?'Isolation Vault '+name(job.locationTag).replace(/Chamber([ABC])$/,'Chamber $1'):id;
      jobs.push({id:id+end,type,uniqueName:name(job.rewards),enemyLevels:[job.minEnemyLevel,job.maxEnemyLevel],
        standingStages:Array.isArray(job.xpAmounts)?job.xpAmounts.filter(Number.isFinite):[]});
    }
    syndicateMissions.push({id:end+board.Tag,activation:iso(ms(board.Activation)),expiry:iso(end),jobs});
  }
  if(!fissures.length&&!syndicateMissions.length)throw Error('No live rotations');
  return {time,fissures,syndicateMissions};
}

export async function publicRotations(origin){
  const cache=globalThis.caches?.default;
  const key=origin+'/api/rotations';
  const hit=await cache?.match(key).catch(()=>null);
  if(hit)return hit;
  const unavailable=reason=>Response.json({reason},{status:503,headers:{'Cache-Control':'no-store'}});
  let reply,data;
  try{
    reply=await fetch(source,{redirect:'manual',signal:AbortSignal.timeout(6000),
      headers:{'User-Agent':'CodexCalculators/9.0.1 (+https://unified-codex.github.io/Codex-Calculators/)',Accept:'application/json'}});
    if(!reply.ok)return unavailable('feed-http-'+reply.status);
    data=await reply.json();
  }catch{return unavailable(reply?'feed-format':'feed-unreachable')}
  let payload;
  try{payload=rotations(data)}catch{return unavailable('no-current-rotations')}
  const response=Response.json(payload,{headers:{
    'Access-Control-Allow-Origin':'*','Cache-Control':'public, max-age=45',
    'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"
  }});
  if(cache)await cache.put(key,response.clone()).catch(()=>{});
  return response;
}
