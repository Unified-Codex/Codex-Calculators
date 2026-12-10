window.codexFissureModel=(()=>{
  const fold=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const key=(mode,node)=>mode+'|'+fold(node);
  const group=m=>m.isStorm?2:m.isHard?1:0;
  // Tau is a display tab. Keep actual paths for stars, saved nodes and alerts.
  const TAU=3;
  const isTau=m=>!m.isStorm&&(/^TauNode\d+$/.test(m.nodeKey)||/^TauNode\d+$/.test(m.node)||/\((?:Fornax|Perita|Tau)\)$/.test(m.node));
  const live=(m,now)=>m.start<=now&&now<m.end;
  function normalize(data,missions=[]){
    if(!Array.isArray(data))throw Error('Expected missions');
    const byId=new Map();
    let partial=false;
    for(const m of data){
      if(!m||typeof m.isStorm!=='boolean'||(!m.isStorm&&typeof m.isHard!=='boolean')||
        !['id','tier','node','missionType'].every(k=>typeof m[k]==='string'&&m[k].trim())){partial=true;continue}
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
    // A valid complete feed remains authoritative, even when it is empty.
    // A damaged response can add missions but cannot silently cancel live ones.
    const fresh=new Set(byId.keys());
    if(partial)for(const m of missions){
      if(m.end>Date.now()&&!byId.has(m.id))byId.set(m.id,m);
    }
    return {rows:[...byId.values()],partial,fresh};
  }
  return {fold,key,group,isTau,TAU,live,normalize};
})();
