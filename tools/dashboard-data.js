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
  const minute=60000,day=86400000,key='codex-live-data-v1',arbKey='codex-arbitrations-v1-schedule';
  const saved=prefs.readJSON(key,{}),now=Date.now();
  const valid=saved.world&&typeof saved.world==='object'&&Number.isFinite(saved.time)&&saved.time<=now+minute&&now-saved.time<day;
  const cachedArb=prefs.readJSON(arbKey);
  const fx=window.codexFissureModel;
  const initial=fx.snapshot();
  // Phobos uses SettlementNode. Keep the six Origin slots and allow extra Tau slots.
  const validIncursions=nodes=>Array.isArray(nodes)&&nodes.length>=6&&
    nodes.every(id=>typeof id==='string'&&/^(?:Sol|Clan|Settlement|Tau)Node\d+$/.test(id))&&
    new Set(nodes).size===nodes.length;
  const state={
    world:valid&&saved.world||{}, time:valid?saved.time:0,
    missions:initial?.rows||[],missionTime:initial?.time||0,
    boards:[[],[],[],[]],boardTimes:[0,0,0,0],schedule:window.arbitrationSchedule.validate(cachedArb),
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
  function merge(i,parse,data,stamp=Date.now()){
    const now=Date.now(),damaged=new Set(),fresh=parse(data,now,damaged);
    if(!fresh.length||!fresh.every(boards.validRow))throw Error('No current rotation');
    restoreTrackerBoard(i);
    if(stamp<state.boardTimes[i])return false;
    const result=boards.combine(parse,fresh,state.boards[i],now,damaged);
    state.boards[i]=result.rows;state.boardTimes[i]=stamp;
    return result.incomplete;
  }
  function world(data){
    const stamp=Date.parse(data?.timestamp);
    if(!Number.isFinite(stamp)||stamp>Date.now()+5*minute||stamp<Date.now()-30*minute||
       stamp<state.time||!Array.isArray(data.fissures)&&!data.cetusCycle)throw Error('Invalid world state');
    let partial=false;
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
         Date.parse(value.activation)>Date.now()||
         Date.parse(value.expiry)<Date.parse(next[name]?.expiry))){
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
    try{
      const observed=fx.observe(data.fissures,stamp);
      state.missions=observed.rows;state.missionTime=observed.time;partial||=observed.partial;
    }catch{partial=true}
    for(const [i,parser,part] of [[0,boards.world,data.syndicateMissions],[3,boards.cetus,data.cetusCycle]]){
      try{if(merge(i,parser,part,stamp))partial=true}catch{partial=true}
    }
    state.time=stamp;state.world=next;
    return partial;
  }
  function incursions(text){
    const start=Math.floor(Date.now()/day)*day;
    const row=text.split('\n').find(line=>line.startsWith(start/1000+';'));
    const nodes=row?.trim().split(';')[1]?.split(',');
    if(!validIncursions(nodes))throw Error('No daily schedule');
    state.incursions={nodes,end:start+day};
  }
  function arbitration(text){
    const schedule=window.arbitrationSchedule.parse(text,Math.floor(Date.now()/1000));
    state.schedule=schedule;
    try{localStorage.setItem(arbKey,JSON.stringify(schedule))}catch{}
  }
  const urls={
    world:['https://api.warframestat.us/pc',world],
    oracle:['https://oracle.browse.wf/bounty-cycle',json=>merge(1,boards.oracle,json)],
    field:['https://oracle.browse.wf/location-bounties',json=>merge(2,boards.field,json)],
    arbitration:['https://browse.wf/arbys.txt',arbitration,true],
    incursions:['https://browse.wf/sp-incursions.txt',incursions,true]
  };
  const due={world:0,oracle:0,field:0,arbitration:(state.schedule?.checked||0)*1000+360*minute,incursions:state.incursions?.end||0};
  const pending=new Map();
  let wanted=new Set(),lastExpired,dirty=false,needFissures=false,needBoards=false;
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
  async function recover(task){
    if(!needFissures&&!needBoards)return;
    const other=await window.codexRotations();
    if(task!==pending.get('world'))return;
    if(needFissures&&other.fissures.length){
      const observed=fx.observe(other.fissures,other.time,true);
      state.missions=observed.rows;state.missionTime=observed.time;dirty=true;
    }
    if(needBoards&&other.syndicateMissions.length){
      merge(0,boards.world,other.syndicateMissions,other.time);
      dirty=true;
    }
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
        const incomplete=parse(payload);
        dirty=true;
        if(incomplete)state.failed.add(name);else state.failed.delete(name);
        const now=Date.now();
        state.updated[name]=name==='world'?state.time:now;
        if(name==='incursions')due[name]=state.incursions.end;
        else if(name==='arbitration')due[name]=now+360*minute;
        else if(name==='world'){
          const ends=Object.entries(state.world).filter(([k])=>k.endsWith('Cycle')).map(([,v])=>Date.parse(v.expiry));
          const expired=Math.max(...ends.filter(t=>t<=now));
          const retry=Number.isFinite(expired)&&expired!==lastExpired;
          lastExpired=expired;
          const soon=Math.min(now+(retry?15000:2*minute),...ends.filter(t=>t>now).map(t=>t+1000));
          due[name]=Math.max(now+15000,soon);
        }
        else due[name]=Math.min(now+10*minute,Math.max(now+15000,Number(payload.expiry)+1000||now+minute));
        if(incomplete)due[name]=Math.min(due[name],now+minute);
        if(name==='world'&&incomplete&&((needFissures&&!state.missions.some(m=>fx.live(m,now)))||
           (needBoards&&!state.boards[0].some(m=>m.end>now))))await recover(task).catch(()=>{});
      }catch{
        if(pending.get(name)!==task)return;
        state.failed.add(name);due[name]=Date.now()+minute;
        if(name==='world')await recover(task).catch(()=>{});
      }finally{
        clearTimeout(timeout);
        if(pending.get(name)===task){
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
