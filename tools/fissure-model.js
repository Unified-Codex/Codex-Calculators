window.codexFissureModel=(()=>{
  const fold=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const key=(mode,node)=>mode+'|'+fold(node);
  const group=m=>m.isStorm?2:m.isHard?1:0;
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
  function recoverRotation(primary,backup,now=Date.now()){
    const current=new Map();
    function add(rows){
      if(!Array.isArray(rows))return;
      for(const m of rows)if(mission(m)&&Date.parse(m.activation)<=now&&now<Date.parse(m.expiry))
        current.set(m.id,m);
    }
    add(backup);
    if(!current.size)throw Error('Missing backup fissures');
    // Keep the primary's path metadata and any live missions missing from
    // the mirror. normalize() still combines difficulty variants of a storm.
    add(primary);
    return [...current.values()];
  }
  function normalize(data,missions=[],now=Date.now()){
    if(!Array.isArray(data))throw Error('Expected missions');
    const byId=new Map(),stale=staleRotation(data,now);
    let partial=stale;
    for(const m of data){
      if(!mission(m)){partial=true;continue}
      const start=Date.parse(m.activation),end=Date.parse(m.expiry);
      if(!(start<end)){partial=true;continue}
      // Difficulty variants of a single storm share one card and one alert.
      const id=m.isStorm?JSON.stringify(['storm',m.node,m.tier,end]):m.id;
      const row={...m,id,start,end};
      const tau=window.codexTauFissures.get(m.node)||window.codexTauFissures.get(m.nodeKey);
      if(tau){
        [row.node,row.missionType]=tau;
        if(/^TauNode\d+$/.test(row.enemy))delete row.enemy;
      }
      byId.set(id,row);
    }
    if(data.length&&!byId.size)throw Error('Invalid missions');
    // A successful HTTP response can contain an entire expired rotation.
    // Do not overwrite a newer live snapshot or reset alert history with it.
    // An explicit empty list is authoritative. An expired rotation is not.
    if(data.length&&![...byId.values()].some(m=>live(m,now)))throw Error('No current fissures');
    // A damaged response can add missions but cannot silently cancel live ones.
    const fresh=new Set(byId.keys());
    if(partial)for(const m of missions){
      if(m.end>now&&!byId.has(m.id))byId.set(m.id,m);
    }
    return {rows:[...byId.values()],partial,fresh,stale};
  }
  const snapshotKey='codex-fissures-snapshot-v1';
  let memory;
  function usable(s){
    const now=Date.now();
    return s&&Number.isFinite(s.time)&&s.time<=now+300000&&s.time>now-86400000&&Array.isArray(s.rows);
  }
  function snapshot(){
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
    return usable(memory)?memory:null;
  }
  function observe(raw,time,backup=false){
    const previous=snapshot();
    const data=normalize(raw,previous?.rows);
    if(previous&&time<previous.time&&(!previous.rows.length||previous.rows.some(m=>live(m,Date.now()))))return {...previous,fresh:new Set()};
    // If recovery failed, display what remains without dating a stale feed
    // as fresh and blocking the next successful, slightly older mirror.
    if(data.stale)return {...data,time:previous?.time??time,backup};
    memory={rows:data.rows,time,backup,partial:data.partial};
    try{localStorage.setItem(snapshotKey,JSON.stringify(memory))}catch{}
    window.dispatchEvent(new Event(snapshotKey));
    return {...memory,fresh:data.fresh};
  }
  return {fold,key,group,isTau,TAU,live,staleRotation,recoverRotation,normalize,snapshot,observe,snapshotKey};
})();
