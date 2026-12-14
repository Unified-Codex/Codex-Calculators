// The dashboard uses one world-state request and independent rotation feeds.
// An unavailable source must not erase another board's still-active rotation.
window.dashboardCyclePhases={
    cetus:[['day',100],['night',50]],
    cambion:[['fass',100],['vome',50]],
    duviri:[['joy',120],['anger',120],['envy',120],['sorrow',120],['fear',120]],
    zariman:[['grineer',150],['corpus',150]]
  };
window.createDashboardFeed=paint=>{
  const prefs=window.codexPreferences,boards=window.bountyBoards;
  const minute=60000,day=86400000,key='codex-live-data-v1';
  const saved=prefs.readJSON(key,{}),now=Date.now();
  const valid=saved.world&&typeof saved.world==='object'&&Number.isFinite(saved.time)&&saved.time<=now+minute&&now-saved.time<day;
  const fx=window.codexFissureModel;
  const initial=fx.snapshot();
  // Phobos uses SettlementNode. Keep the six Origin slots and allow extra Tau slots.
  const validIncursions=nodes=>Array.isArray(nodes)&&nodes.length>=6&&
    nodes.every(id=>typeof id==='string'&&/^(?:Sol|Clan|Settlement|Tau)Node\d+$/.test(id))&&
    new Set(nodes).size===nodes.length;
  const state={
    world:valid&&saved.world||{}, time:valid?saved.time:0,
    missions:initial?.rows||[],missionTime:initial?.time||0,
    boards:[[],[],[],[]],boardTimes:[0,0,0,0],schedule:window.arbitrationSchedule.watch(next=>{
      state.schedule=next;
      state.failed.delete('arbitration');
      state.updated.arbitration=next.checked*1000;
      due.arbitration=state.updated.arbitration+360*minute;
      paint();
    }),
    incursions:saved.incursions?.end>now&&saved.incursions.end<=now+day&&validIncursions(saved.incursions.nodes)?saved.incursions:null,
    busy:false,failed:new Set(),updated:{}
  };
  function restoreBoard(i,rows,stamp){
    const now=Date.now();
    if(!Array.isArray(rows)||!Number.isFinite(stamp)||stamp<0||stamp>now+minute||
       stamp<state.boardTimes[i]||(stamp===state.boardTimes[i]&&state.boards[i].length))return false;
    const active=rows.filter(r=>boards.validRow(r)&&r.end>now);
    if(!active.length)return false;
    state.boards[i]=active;state.boardTimes[i]=stamp;
    return true;
  }
  function restoreTrackerBoard(i){
    const other=prefs.readJSON('codex-bounties-v1-boards-'+i,{});
    return restoreBoard(i,other.rows,other.stamp);
  }
  function restoreBoards(){
    for(let i=0;i<4;i++)restoreTrackerBoard(i);
  }
  for(let i=0;i<4;i++){
    // Older dashboard saves have only the world stamp, which does not date the Oracle feeds.
    const legacy=(i===0||i===3)&&valid?saved.time:0;
    restoreBoard(i,saved.boards?.[i],saved.boardTimes?.[i]??legacy);
    prefs.watch('codex-bounties-v1-boards-'+i,()=>{if(restoreTrackerBoard(i))paint()});
  }
  restoreBoards();
  function store(){
    const {world,time,missions,boards,boardTimes,incursions}=state;
    try{localStorage.setItem(key,JSON.stringify({world,time,missions,boards,boardTimes,incursions}))}catch{}
  }
  function merge(i,parse,data,stamp=Date.now(),primary){
    const now=Date.now(),damaged=new Set();
    let fresh=parse(data,now,damaged);
    if(!fresh.length||!fresh.every(boards.validRow))throw Error('No current rotation');
    restoreTrackerBoard(i);
    if(primary){
      // A slightly earlier mirror may fill missing boards, never replace
      // confirmed jobs from this response or a newer tracker snapshot.
      const confirmed=boards.world(primary,now);
      if(confirmed.length){
        if(stamp<state.boardTimes[i]){
          const saved=state.boards[i].filter(r=>r.end>now);
          fresh=fresh.filter(r=>!saved.some(p=>p.board===r.board&&
            ((p.boardEnd??p.end)!==(r.boardEnd??r.end)||p.tier===r.tier)));
        }
        fresh=boards.mergeWorld(confirmed,fresh,now);
        stamp=Math.max(stamp,state.time);
      }
    }
    if(stamp<state.boardTimes[i]&&state.boards[i].some(r=>r.end>now))return null;
    const result=boards.combine(parse,fresh,state.boards[i],now,damaged);
    state.boards[i]=result.rows;state.boardTimes[i]=stamp;
    return result.incomplete;
  }
  function observeMissions(raw,stamp,backup=false){
    const observed=fx.observe(raw,stamp,backup);
    state.missions=observed.rows;state.missionTime=observed.time;
    return observed.partial;
  }
  function world(data){
    const stamp=Date.parse(data?.timestamp);
    if(!Number.isFinite(stamp)||stamp>Date.now()+5*minute||stamp<Date.now()-30*minute||
       stamp<state.time||!Array.isArray(data.fissures)&&!data.cetusCycle)throw Error('Invalid world state');
    let partial=false;
    const stale=Date.now()-stamp>5*minute;
    const missing={fissures:stale||fx.staleRotation(data.fissures),boards:stale,cetus:stale};
    const next={...state.world};
    delete next.earthCycle; // Earth follows Cetus since Update 38.5.
    for(const name of ['alerts','events','invasions','news','dailyDeals','archimedeas']){
      if(Array.isArray(data[name]))next[name]=data[name].filter(x=>x&&typeof x==='object');
      else partial=true;
    }
    for(const name of ['cetusCycle','cambionCycle','vallisCycle','zarimanCycle','duviriCycle',
      'sortie','archonHunt','voidTrader','nightwave','kinepage','calendar']){
      const value=data[name];
      if(name.endsWith('Cycle')&&(!Number.isFinite(Date.parse(value?.expiry))||
         (name==='vallisCycle'?(!['warm','cold'].includes(value?.state)&&typeof value?.isWarm!=='boolean'):
          !window.dashboardCyclePhases[name.slice(0,-5)]?.some(([phase])=>phase===String(value?.state||'').trim().toLowerCase()))||
         Date.parse(value.activation)>Date.now()||stamp<next[name]?.observed||
         Date.parse(value.expiry)<Date.parse(next[name]?.expiry))){
        if(name==='cetusCycle')missing.cetus=true;
        partial=true;
        continue;
      }
      if(value&&typeof value==='object'&&!Array.isArray(value))next[name]=name.endsWith('Cycle')?{...value,observed:stamp}:value;
      else if(name!=='kinepage'&&name!=='calendar')partial=true;
    }
    // These catalogs can be very large. Keep just the active challenges and vendor offers.
    if(next.nightwave)delete next.nightwave.possibleChallenges;
    if(next.voidTrader)delete next.voidTrader.schedule;
    if(next.duviriCycle)delete next.duviriCycle.choices;
    // A stranded mission in an expired rotation must not supersede the tracker's
    // last good snapshot before the independent feed has had a chance to respond.
    if(!missing.fissures){
      try{missing.fissures=observeMissions(data.fissures,stamp)}catch{missing.fissures=true}
    }
    for(const [id,i,parser,part] of [['boards',0,boards.world,data.syndicateMissions],['cetus',3,boards.cetus,data.cetusCycle]]){
      try{if(merge(i,parser,part,stamp))missing[id]=true}catch{missing[id]=true}
    }
    state.time=stamp;state.world=next;
    return {partial:partial||Object.values(missing).some(Boolean),missing};
  }
  function incursions(text){
    const start=Math.floor(Date.now()/day)*day;
    const row=text.split('\n').find(line=>line.startsWith(start/1000+';'));
    const nodes=row?.trim().split(';')[1]?.split(',');
    if(!validIncursions(nodes))throw Error('No daily schedule');
    state.incursions={nodes,end:start+day};
  }
  const urls={
    world:['https://api.warframestat.us/pc',world],
    oracle:['https://oracle.browse.wf/bounty-cycle',json=>merge(1,boards.oracle,json)],
    field:['https://oracle.browse.wf/location-bounties',json=>merge(2,boards.field,json)],
    arbitration:['https://browse.wf/arbys.txt',window.arbitrationSchedule.publish,true],
    incursions:['https://browse.wf/sp-incursions.txt',incursions,true]
  };
  const due={world:0,oracle:0,field:0,arbitration:(state.schedule?.checked||0)*1000+360*minute,incursions:state.incursions?.end||0};
  const pending=new Map();
  let wanted=new Set(),lastExpired=0,dirty=false,needFissures=false,needBoards=false,needCetus=false;
  function flush(){
    state.busy=!!pending.size;
    if(!state.busy&&dirty){store();dirty=false}
  }
  function selectFeeds(layout){
    const shown=new Set(layout.order.filter(id=>!layout.hidden.includes(id)));
    const next=new Set();
    const remoteWorld=['cycles','fissures','vendors','sortie','baro','hunt','events','invasions','deep','news','nightwave','temporal','kine','calendar'];
    if(remoteWorld.some(id=>shown.has(id)))next.add('world');
    if(shown.has('arb'))next.add('arbitration');
    if(shown.has('incursions'))next.add('incursions');
    const hidden=prefs.readJSON('codex-bounties-v1-hidden',[]);
    const available=boards.order.filter(b=>!Array.isArray(hidden)||!hidden.includes(b));
    let bountyBoards=shown.has('bounties')?available:[];
    if(shown.has('favorites')){
      const arb=prefs.readJSON('codex-arbitrations-v1',{});
      if(arb.favorites?.length||arb.plan?.length)next.add('arbitration');
      if(prefs.readJSON('codex-fissure-favorites-v1',{}).nodes?.length)next.add('world');
      if(!shown.has('bounties')){
        const rules=boards.preferences(prefs.readJSON('codex-bounties-v1',[]))
          .filter(f=>f.mission||f.tier||f.path||f.task||f.search);
        bountyBoards=available.filter(b=>rules.some(f=>!f.board||f.board===b));
      }
    }
    if(bountyBoards.some(b=>['e','v','d','t'].includes(b)))next.add('world');
    if(bountyBoards.some(b=>['e','v','d'].includes(b)))next.add('field');
    if(bountyBoards.some(b=>['z','c','h'].includes(b)))next.add('oracle');
    needFissures=shown.has('fissures')||!!(shown.has('favorites')&&prefs.readJSON('codex-fissure-favorites-v1',{}).nodes?.length);
    needBoards=bountyBoards.some(b=>['e','v','d','t'].includes(b));
    needCetus=shown.has('cycles')||bountyBoards.includes('e');
    wanted=next;
    for(const name of pending.keys())if(!wanted.has(name))cancel(name);
    flush();
  }
  function status(){
    const stamps={world:state.time,oracle:state.boardTimes[1],field:state.boardTimes[2],
      arbitration:(state.schedule?.checked||0)*1000,incursions:state.incursions?state.incursions.end-day:0};
    const names=[...wanted];
    return {active:!!names.length,time:Math.max(0,...names.map(k=>state.updated[k]||stamps[k])),
      cached:!navigator.onLine||!names.some(k=>state.updated[k])||wanted.has('world')&&Date.now()-state.time>5*minute,
      failed:names.some(k=>state.failed.has(k))};
  }
  async function recover(task,missing={fissures:true,boards:true,cetus:true},primary){
    const missions=needFissures&&missing.fissures,board=needBoards&&missing.boards,cetus=needCetus&&missing.cetus;
    if(!missions&&!board&&!cetus)return;
    const started=Date.now();
    const other=await window.codexRotations().catch(()=>null);
    if(task!==pending.get('world'))return;
    if(!other){
      if(missions&&primary)observeMissions(primary.fissures,state.time);
      return;
    }
    const stamp=Math.min(started,other.time);
    // A damaged backup section must not prevent other panels from recovering.
    if(missions){
      try{
        observeMissions(fx.recoverRotation(primary?.fissures,other.fissures),stamp,true);
        dirty=true;
      }catch{
        if(primary)try{observeMissions(primary.fissures,state.time)}catch{}
      }
    }
    if(board&&other.syndicateMissions.length){
      try{merge(0,boards.world,other.syndicateMissions,stamp,primary?.syndicateMissions);dirty=true}catch{}
    }
    if(cetus&&other.cetusCycle){
      const cycle=other.cetusCycle,prior=state.world.cetusCycle;
      if(Date.parse(prior?.expiry)>Date.now()&&
         (stamp<prior.observed||Date.parse(cycle.expiry)<Date.parse(prior.expiry)))return;
      // Only an explicit live clock can create hunts. Estimated phases remain display-only.
      if(merge(3,boards.cetus,cycle,stamp)===null)return;
      state.world.cetusCycle={...cycle,state:cycle.isDay?'day':'night',observed:stamp};
      dirty=true;
    }
  }
  function scheduleWorld(){
    // Schedule after recovery. A timed job (notably Narmer) can change between
    // the Cetus clock transition and the end of its parent bounty board.
    const now=Date.now();
    let next=now+(state.failed.has('world')?minute:2*minute),expired=lastExpired;
    function consider(end){
      if(end>now)next=Math.min(next,end+1000);
      else if(end>expired)expired=end;
    }
    for(const [key,value] of Object.entries(state.world))if(key.endsWith('Cycle'))consider(Date.parse(value?.expiry));
    for(const [i,needed] of [[0,needBoards],[3,needCetus]]){
      if(needed)for(const row of state.boards[i])if(!row.retained||row.end>now)consider(row.end);
    }
    // One short retry for a newly expired transition, even if a stale feed
    // keeps advertising it or alternates between two past expirations.
    due.world=expired>lastExpired?now+15000:Math.max(now+15000,next);
    lastExpired=expired;
  }
  async function refresh(force=false){
    if(!navigator.onLine)return;
    const names=[...wanted].filter(k=>!pending.has(k)&&(force||Date.now()>=due[k]));
    if(!names.length)return;
    state.busy=true;paint();
    await Promise.allSettled(names.map(async name=>{
      const [url,parse,text]=urls[name],task=new AbortController();
      pending.set(name,task);
      const timeout=setTimeout(()=>task.abort(),12000);
      try{
        const response=await fetch(url,{cache:'no-cache',credentials:'omit',referrerPolicy:'no-referrer',signal:task.signal});
        if(!response.ok)throw Error();
        const payload=await (text?response.text():response.json());
        if(pending.get(name)!==task)return;
        const result=parse(payload),incomplete=name==='world'?result.partial:result;
        dirty=true;
        if(incomplete)state.failed.add(name);else state.failed.delete(name);
        const now=Date.now();
        state.updated[name]=name==='world'?state.time:now;
        if(name==='incursions')due[name]=state.incursions.end;
        else if(name==='arbitration')due[name]=now+360*minute;
        else if(name==='world'){
          if(incomplete)await recover(task,result.missing,payload).catch(()=>{});
        }else{
          due[name]=Math.min(now+10*minute,Math.max(now+15000,Number(payload.expiry)+1000||now+minute));
          if(incomplete)due[name]=Math.min(due[name],now+minute);
        }
      }catch{
        if(pending.get(name)!==task)return;
        state.failed.add(name);due[name]=Date.now()+minute;
        if(name==='world')await recover(task).catch(()=>{});
      }finally{
        clearTimeout(timeout);
        if(pending.get(name)===task){
          if(name==='world')scheduleWorld();
          pending.delete(name);flush();
          paint();
        }
      }
    }));
  }
  function restoreMissions(){
    const observed=fx.snapshot();
    if(observed&&observed.time>state.missionTime){state.missions=observed.rows;state.missionTime=observed.time;paint()}
  }
  window.addEventListener(fx.snapshotKey,restoreMissions);
  window.codexPreferences.watch(fx.snapshotKey,restoreMissions);
  function cancel(name){
    pending.get(name).abort();pending.delete(name);
  }
  function pause(){for(const name of pending.keys())cancel(name);flush()}
  return {state,selectFeeds,status,refresh,pause,restoreBoards,restoreMissions};
};
