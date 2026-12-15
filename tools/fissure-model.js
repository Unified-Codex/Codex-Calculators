window.codexFissureModel=(()=>{
  const fold=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const key=(mode,node)=>mode+'|'+fold(node);
  const group=m=>m.isStorm?2:m.isHard?1:0;
  // Mirrors can use different IDs or timestamp precision for the same occurrence.
  const tauNode=m=>window.codexTauFissures.get(m.node)||window.codexTauFissures.get(m.nodeKey);
  const identity=m=>JSON.stringify([key(group(m),tauNode(m)?.[0]||m.node),m.tier,
    Math.floor(Date.parse(m.activation)/1000),Math.floor(Date.parse(m.expiry)/1000)]);
  // Tau is a display tab. Keep actual paths for stars, saved nodes and alerts.
  const TAU=3;
  const isTau=m=>!m.isStorm&&(/^TauNode\d+$/.test(m.nodeKey)||/^TauNode\d+$/.test(m.node)||/\((?:Fornax|Perita|Tau)\)$/.test(m.node));
  const live=(m,now)=>m.start<=now&&now<m.end;
  const mission=m=>m&&typeof m.isStorm==='boolean'&&(m.isStorm||typeof m.isHard==='boolean')&&
    ['id','tier','node','missionType'].every(k=>typeof m[k]==='string'&&m[k].trim());
  // A stalled rotation can have one long-running mission left. Allow a minute
  // of clock skew and ordinary overlap at a rotation boundary.
  function staleRotation(raw,now=Date.now()){
    if(!Array.isArray(raw)||raw.length<4)return false;
    let expired=0;
    for(const m of raw){
      if(!mission(m))continue;
      const end=Date.parse(m.expiry);
      if(end<=now-60000&&Date.parse(m.activation)<end)expired++;
    }
    return expired>=4&&expired>raw.length/2;
  }
  function suspiciousRotation(raw,now=Date.now(),previous=[]){
    if(!Array.isArray(raw)||staleRotation(raw,now))return true;
    const active=new Set();
    for(const m of raw){
      if(!mission(m))return true;
      const start=Date.parse(m.activation),end=Date.parse(m.expiry);
      if(!(start<end)||end>now+26*3600000)return true;
      if(start<=now&&now<end)active.add(m.id);
    }
    return active.size<4||active.size*2<previous.filter(m=>live(m,now)).length;
  }
  // A plausible but frozen feed can keep returning 200 well after it stalls.
  // Compare occurrences, not ordering or transport metadata.
  let signature,unchangedSince;
  function needsCheck(raw,now=Date.now()){
    if(suspiciousRotation(raw,now,snapshot(false)?.rows))return true;
    const next=raw.map(identity).sort().join('\n');
    if(next!==signature||now<unchangedSince){signature=next;unchangedSince=now}
    return now-unchangedSince>=10*60000;
  }
  function recoverRotation(primary,backup,now=Date.now()){
    const byId=new Map(),preferred=new Map();
    function add(rows){
      if(!Array.isArray(rows))return;
      for(const m of rows){
        if(!mission(m)||!(Date.parse(m.activation)<=now&&now<Date.parse(m.expiry)&&Date.parse(m.expiry)<=now+26*3600000))continue;
        byId.set(m.id,m);
        preferred.set(identity(m),m);
      }
    }
    add(backup);
    if(!byId.size)throw Error('Missing backup fissures');
    // Keep the primary's path metadata and any live missions missing from
    // the mirror. normalize() still combines difficulty variants of a storm.
    add(primary);
    return [...byId.values()].filter(m=>preferred.get(identity(m))===m);
  }
  function normalize(data,missions=[],now=Date.now(),unverified=false){
    if(!Array.isArray(data))throw Error('Expected missions');
    const byId=new Map(),stale=staleRotation(data,now);
    let partial=stale||unverified;
    for(const m of data){
      if(!mission(m)){partial=true;continue}
      const start=Date.parse(m.activation),end=Date.parse(m.expiry);
      if(!(start<end)||end>now+26*3600000){partial=true;continue}
      // Difficulty variants of a single storm share one card and one alert.
      const id=m.isStorm?JSON.stringify(['storm',m.node,m.tier,end]):m.id;
      const row={...m,id,start,end};
      const tau=tauNode(m);
      if(tau){
        [row.node,row.missionType]=tau;
        if(/^TauNode\d+$/.test(row.enemy))delete row.enemy;
      }
      byId.set(id,row);
    }
    if(data.length&&!byId.size)throw Error('Invalid missions');
    // A successful HTTP response can contain an entire expired rotation.
    // Do not overwrite a newer live snapshot or reset alert history with it.
    // Callers cross-check unexpected empty lists before committing a snapshot.
    if(data.length&&![...byId.values()].some(m=>live(m,now)))throw Error('No current fissures');
    // A damaged response can add missions but cannot silently cancel live ones.
    const fresh=new Set(byId.keys());
    if(partial){
      const seen=new Set([...byId.values()].map(identity));
      for(const m of missions)if(live(m,now)&&!byId.has(m.id)&&!seen.has(identity(m)))byId.set(m.id,m);
    }
    return {rows:[...byId.values()],partial,fresh,stale};
  }
  const snapshotKey='codex-fissures-snapshot-v1';
  let memory;
  function usable(s){
    const now=Date.now();
    return s&&Number.isFinite(s.time)&&s.time<=now+300000&&s.time>now-86400000&&Array.isArray(s.rows);
  }
  const partialKey='codex-fissures-partial-v1';
  function snapshot(includePartial=true){
    const prefs=window.codexPreferences;
    let disk=prefs.readJSON(snapshotKey,null);
    if(!usable(disk)){
      const legacy=prefs.readJSON('codex-live-data-v1',{});
      disk={time:legacy.missionTime??legacy.time,rows:legacy.missions};
    }
    if(usable(disk)&&(!usable(memory)||disk.time>memory.time)){
      memory={time:disk.time,backup:!!disk.backup,partial:!!disk.partial,rows:disk.rows.filter(m=>
        typeof m?.id==='string'&&typeof m.node==='string'&&typeof m.tier==='string'&&
        typeof m.missionType==='string'&&Number.isSafeInteger(m.start)&&Number.isSafeInteger(m.end))};
    }
    const confirmed=usable(memory)?memory:null;
    // A reload between tools must retain valid new rows even if the rest of
    // the rotation could not be verified. Never use these as an alert baseline
    // or let them block a slightly older, complete snapshot from another feed.
    if(includePartial)try{
      const pending=JSON.parse(sessionStorage.getItem(partialKey)),now=Date.now();
      if(pending&&pending.base===(confirmed?.time??0)&&Number.isSafeInteger(pending.time)&&
         pending.time<=now+60000&&now-pending.time<600000){
        const data=normalize(pending.rows,confirmed?.rows,now,true);
        return {time:confirmed?.time??pending.time,rows:data.rows,partial:true,backup:false};
      }
    }catch{/* Unavailable storage or expired provisional rows. */}
    return confirmed;
  }
  function observe(raw,time,backup=false,unverified=false){
    const previous=snapshot(false);
    const data=normalize(raw,previous?.rows,Date.now(),unverified);
    if(previous&&time<previous.time&&(!previous.rows.length||previous.rows.some(m=>live(m,Date.now()))))return {...previous,fresh:new Set()};
    // If recovery failed, display what remains without dating a stale feed
    // as fresh and blocking the next successful, slightly older mirror.
    if(data.stale||unverified){
      const rows=data.rows.filter(m=>data.fresh.has(m.id)&&live(m,Date.now()));
      if(rows.length){
        try{sessionStorage.setItem(partialKey,JSON.stringify({base:previous?.time??0,time,rows}))}catch{}
        window.dispatchEvent(new Event(snapshotKey));
      }else{
        const last=snapshot();
        if(last?.partial)return {...last,fresh:new Set()};
      }
      return {...data,time:previous?.time??time,backup};
    }
    try{sessionStorage.removeItem(partialKey)}catch{}
    memory={rows:data.rows,time,backup,partial:data.partial};
    try{localStorage.setItem(snapshotKey,JSON.stringify(memory))}catch{}
    window.dispatchEvent(new Event(snapshotKey));
    return {...memory,fresh:data.fresh};
  }
  function recoverSnapshot(primary,time,other){
    const now=Date.now(),stamp=other?.fissureTime??other?.time;
    if(Number.isSafeInteger(stamp)&&stamp<=now+60000&&stamp>=now-600000){
      if(other.emptyConfirmed===true&&other.fissures?.length===0&&(!primary||!primary.length))
        return observe([],Math.min(stamp,now),true);
      try{
        const rows=recoverRotation(primary,other.fissures,now);
        const prior=snapshot(false)?.rows?.filter(m=>live(m,now)).length||0;
        // A second sparse feed may be echoing the first provider. Don't
        // silently drop the rest of a known rotation on that evidence.
        const result=observe(rows,Math.min(stamp,now),true,rows.length*2<prior);
        // An older mirror returns the newer local snapshot with no fresh
        // alert IDs. Only reconsider the primary if it has a live addition.
        if(result.fresh.size||!Array.isArray(primary)||!primary.some(m=>mission(m)&&
          Date.parse(m.activation)<=now&&now<Date.parse(m.expiry)&&Date.parse(m.expiry)<=now+26*3600000))return result;
      }catch{/* Keep any usable primary rows if the backup is damaged. */}
    }
    return observe(primary,time,false,true);
  }
  return {fold,key,group,isTau,TAU,live,identity,staleRotation,suspiciousRotation,needsCheck,recoverRotation,recoverSnapshot,normalize,snapshot,observe,snapshotKey};
})();
