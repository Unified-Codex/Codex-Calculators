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
  // Keep each public section on its own clock. A recent tracker refresh
  // must not make last night's saved Sortie outrank a new rotation.
  const fields={
    cycles:['cambionCycle','duviriCycle','vallisCycle','zarimanCycle'],
    vendors:['dailyDeals'],sortie:['sortie'],baro:['voidTrader'],hunt:['archonHunt'],
    events:['alerts','events'],invasions:['invasions'],deep:['CTLAB'],temporal:['CTHEX'],
    news:['news'],nightwave:['nightwave'],kine:['kinepage'],calendar:['calendar']
  };
  const names=[...new Set(Object.values(fields).flat())],observed={};
  const arch=name=>name==='CTLAB'||name==='CTHEX';
  function section(data,name){
    if(arch(name)&&Array.isArray(data?.archimedeas))return data.archimedeas.find(x=>
      String(x?.typeKey||x?.type||'').toUpperCase().replace(/[^A-Z]/g,'')===name);
    return data?.[name];
  }
  // Use the explicit boolean when a feed omits its phase name, but don't
  // let contradictory clocks outrank a valid observation from another feed.
  function cycleValue(name,value){
    if(!value||typeof value!=='object'||!['cetusCycle','vallisCycle'].includes(name))return value;
    const cetus=name==='cetusCycle',flag=cetus?value.isDay:value.isWarm;
    const state=String(value.state??'').trim().toLowerCase();
    if(typeof flag!=='boolean')return {...value,state};
    const phase=cetus?(flag?'day':'night'):(flag?'warm':'cold');
    return state&&state!==phase?null:{...value,state:phase};
  }
  const recent=t=>Number.isSafeInteger(t)&&t<=now+minute&&t>now-day;
  for(const name of [...names,'cetusCycle']){
    const t=saved.observed?.[name]??saved.world?.[name]?.observed??saved.time;
    if(recent(t)&&cycleValue(name,section(saved.world,name)))observed[name]=t;
  }
  const valid=recent(saved.time);
  const fx=window.codexFissureModel;
  const initial=fx.snapshot();
  // Phobos uses SettlementNode. Keep the six Origin slots and allow extra Tau slots.
  const validIncursions=nodes=>Array.isArray(nodes)&&nodes.length>=6&&
    nodes.every(id=>typeof id==='string'&&/^(?:Sol|Clan|Settlement|Tau)Node\d+$/.test(id))&&
    new Set(nodes).size===nodes.length;
  const state={
    world:Object.fromEntries(Object.keys(observed).map(name=>[name,cycleValue(name,section(saved.world,name))])), time:valid?saved.time:0,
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
    const {world,time,boards,boardTimes,incursions}=state;
    const confirmed=fx.snapshot(false),missions=confirmed?.rows||[],missionTime=confirmed?.time||0;
    try{localStorage.setItem(key,JSON.stringify({world,time,observed,missions,missionTime,boards,boardTimes,incursions}))}catch{}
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
  function observeMissions(observed){
    state.missions=observed.rows;state.missionTime=observed.time;
    return observed.partial;
  }
  const lists=new Set(['alerts','events','invasions','news','dailyDeals']);
  function currentList(value,now,timed=false){
    return Array.isArray(value)&&(!value.length||value.some(row=>row&&typeof row==='object'&&
      !(Date.parse(row.activation)>now)&&(!timed&&!row.expiry||Date.parse(row.expiry)>now)));
  }
  function usable(name,value,now){
    if(lists.has(name))return currentList(value,now,name!=='news'&&name!=='invasions');
    if(!value||typeof value!=='object'||Array.isArray(value))return false;
    if(name==='kinepage')return !!(value.message||value.translations)&&!(Date.parse(value.timestamp)>now);
    if(name!=='voidTrader'&&Date.parse(value.activation)>now)return false;
    if(name==='nightwave')return currentList(value.activeChallenges,now,true)&&(!value.expiry||Date.parse(value.expiry)>now);
    if(!(Date.parse(value.expiry)>now))return false;
    if(name.endsWith('Cycle')){
      if(name==='vallisCycle')return ['warm','cold'].includes(value.state)||typeof value.isWarm==='boolean';
      return window.dashboardCyclePhases[name.slice(0,-5)].some(([phase])=>phase===String(value.state||'').trim().toLowerCase());
    }
    if(name==='voidTrader')return !!value.location&&Number.isFinite(Date.parse(value.activation));
    if(name==='calendar')return Array.isArray(value.days)&&value.days.length>0;
    const jobs=name==='sortie'?value.variants:value.missions;
    return Array.isArray(jobs)&&jobs.length>0&&jobs.every(job=>(arch(name)||job?.node)&&(job?.type||job?.missionType));
  }
  function accept(name,value,stamp,backup=false){
    value=cycleValue(name,value);
    const now=Date.now(),prior=state.world[name],clock=name.endsWith('Cycle');
    if(!usable(name,value,now)){
      // An expired phase can anchor the estimated clock while the feed
      // catches up. Never let an estimate replace a confirmed phase.
      if(!backup&&clock&&!prior&&Date.parse(value?.expiry)<=now&&usable(name,value,Date.parse(value.expiry)-1)){
        state.world[name]={...value,observed:stamp};observed[name]=stamp;
      }
      return false;
    }
    if(stamp<observed[name]&&usable(name,prior,now))return false;
    if(clock&&Date.parse(prior?.expiry)>Date.parse(value.expiry))return false;
    if(lists.has(name))value=value.filter(x=>x&&typeof x==='object');
    else{
      value={...value};
      if(clock)value.observed=stamp;
      if(name==='nightwave')delete value.possibleChallenges;
      if(name==='voidTrader')delete value.schedule;
      if(name==='duviriCycle')delete value.choices;
    }
    state.world[name]=value;observed[name]=stamp;
    return true;
  }
  function world(data){
    const stamp=Date.parse(data?.timestamp);
    if(!Number.isFinite(stamp)||stamp>Date.now()+minute||stamp<Date.now()-30*minute||stamp<state.time||
       !Array.isArray(data.fissures)&&!data.cetusCycle&&!names.some(name=>section(data,name)!=null))throw Error('Invalid world state');
    const stale=Date.now()-stamp>5*minute,panels=[];
    const missing={fissures:stale||fx.needsCheck(data.fissures),boards:stale,cetus:stale,panels};
    for(const name of names){
      const ok=accept(name,section(data,name),stamp);
      if(visibleFields.has(name)&&(!ok||stale))panels.push(name);
    }
    if(!accept('cetusCycle',data.cetusCycle,stamp))missing.cetus=true;
    // A stranded mission in an expired rotation must not supersede the tracker's
    // last good snapshot before the independent feed has had a chance to respond.
    if(!missing.fissures){
      try{missing.fissures=observeMissions(fx.observe(data.fissures,stamp))}catch{missing.fissures=true}
    }
    for(const [id,i,parser,part] of [['boards',0,boards.world,data.syndicateMissions],['cetus',3,boards.cetus,data.cetusCycle]]){
      try{if(merge(i,parser,part,stamp))missing[id]=true}catch{missing[id]=true}
    }
    state.time=stamp;
    const partial=!!(panels.length||needFissures&&missing.fissures||needBoards&&missing.boards||needCetus&&missing.cetus);
    return {partial,missing};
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
  let wanted=new Set(),visibleFields=new Set(),lastExpired=0,dirty=false,needFissures=false,needBoards=false,needCetus=false;
  function flush(){
    state.busy=!!pending.size;
    if(!state.busy&&dirty){store();dirty=false}
  }
  function selectFeeds(layout){
    const shown=new Set(layout.order.filter(id=>!layout.hidden.includes(id)));
    const next=new Set();
    const selected=new Set([...shown].flatMap(id=>fields[id]||[]));
    if([...selected].some(key=>!visibleFields.has(key)))due.world=0;
    visibleFields=selected;
    if(selected.size||shown.has('fissures'))next.add('world');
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
    const world=Math.max(state.time,needFissures?state.missionTime:0,needBoards?state.boardTimes[0]:0,
      needCetus?Math.max(observed.cetusCycle||0,state.boardTimes[3]):0,...Array.from(visibleFields,k=>observed[k]||0));
    const stamps={world,oracle:state.boardTimes[1],field:state.boardTimes[2],
      arbitration:(state.schedule?.checked||0)*1000,incursions:state.incursions?state.incursions.end-day:0};
    const names=[...wanted];
    return {active:!!names.length,time:Math.max(0,...names.map(k=>Math.max(state.updated[k]||0,stamps[k]))),
      cached:!navigator.onLine||!names.some(k=>state.updated[k])||wanted.has('world')&&Date.now()-stamps.world>5*minute,
      failed:names.some(k=>state.failed.has(k))};
  }
  function coversVisible(other){
    const now=Date.now(),recent=(key,last)=>window.codexRotationTime(other,key)>=Math.max(now-minute,last||0);
    if(needFissures&&(!recent('fissureTime',state.missionTime)||fx.suspiciousRotation(other.fissures,now,state.missions)))return false;
    if(needBoards&&(!recent('boardTime',state.boardTimes[0])||boards.missingWorld(boards.world(other.syndicateMissions,now),now).length))return false;
    if(needCetus&&(!recent('cetusTime',observed.cetusCycle)||!boards.cetus(other.cetusCycle,now).length))return false;
    return [...visibleFields].every(key=>{
      const field=other.dashboard?.[key];
      return field&&Number.isSafeInteger(field.time)&&field.time<=now+minute&&
        field.time>=Math.max(now-minute,observed[key]||0)&&usable(key,cycleValue(key,field.value),now);
    });
  }
  async function recover(task,fallback,missing={fissures:true,boards:true,cetus:true},primary){
    const missions=needFissures&&missing.fissures,board=needBoards&&missing.boards,cetus=needCetus&&missing.cetus;
    const panels=(missing.panels??[...visibleFields]).filter(name=>visibleFields.has(name));
    if(!missions&&!board&&!cetus&&!panels.length)return;
    const started=Date.now();
    const other=await fallback();
    if(task!==pending.get('world'))return;
    if(missions&&needFissures){
      try{
        const result=fx.recoverSnapshot(primary?.fissures,state.time,other);
        observeMissions(result);
        if(!result.partial)dirty=true;
      }catch{/* Keep the last usable rotation. */}
    }
    if(!other)return;
    for(const name of panels){
      const field=other.dashboard?.[name];
      if(!visibleFields.has(name)||!Number.isSafeInteger(field?.time)||field.time>started+minute||started-field.time>10*minute)continue;
      if(accept(name,field.value,Math.min(started,field.time),true)){
        state.updated.world=Math.max(state.updated.world||0,observed[name]);
        dirty=true;
      }
    }
    // A damaged backup section must not prevent other panels from recovering.
    const stamp=window.codexRotationTime(other,'boardTime');
    if(board&&needBoards&&stamp&&other.syndicateMissions?.length){
      try{merge(0,boards.world,other.syndicateMissions,Math.min(started,stamp),primary?.syndicateMissions);dirty=true}catch{}
    }
    if(cetus&&needCetus&&other.cetusCycle){
      const cycle=other.cetusCycle,prior=state.world.cetusCycle;
      const cycleTime=Math.min(started,window.codexRotationTime(other,'cetusTime'));
      if(!cycleTime)return;
      if(Date.parse(prior?.expiry)>Date.now()&&
         (cycleTime<prior.observed||Date.parse(cycle.expiry)<Date.parse(prior.expiry)))return;
      // Only an explicit live clock can create hunts. Estimated phases remain display-only.
      if(merge(3,boards.cetus,cycle,cycleTime)===null)return;
      state.world.cetusCycle={...cycle,state:cycle.isDay?'day':'night',observed:cycleTime};
      observed.cetusCycle=cycleTime;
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
      const fallback=window.codexBackupRequest();
      const read=async()=>{
        const response=await fetch(url,{cache:'no-cache',credentials:'omit',referrerPolicy:'no-referrer',signal:task.signal});
        if(!response.ok)throw Error();
        return text?response.text():response.json();
      };
      try{
        const {primary:payload,other}=name==='world'?
          await window.codexRotationRead(name,task,read,fallback,coversVisible):{primary:await read()};
        if(pending.get(name)!==task)return;
        if(other){
          state.failed.add(name);
          await recover(task,fallback);
          return;
        }
        const result=parse(payload),incomplete=name==='world'?result.partial:result;
        dirty=true;
        if(incomplete)state.failed.add(name);else state.failed.delete(name);
        const now=Date.now();
        state.updated[name]=name==='world'?state.time:now;
        if(name==='incursions')due[name]=state.incursions.end;
        else if(name==='arbitration')due[name]=now+360*minute;
        else if(name==='world'){
          window.codexRotationResult(name,!incomplete);
          if(incomplete)await recover(task,fallback,result.missing,payload).catch(()=>{});
        }else{
          due[name]=Math.min(now+10*minute,Math.max(now+15000,Number(payload.expiry)+1000||now+minute));
          if(incomplete)due[name]=Math.min(due[name],now+minute);
        }
      }catch{
        if(pending.get(name)!==task)return;
        state.failed.add(name);due[name]=Date.now()+minute;
        if(name==='world'){
          window.codexRotationResult(name,false);
          await recover(task,fallback).catch(()=>{});
        }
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
    if(observed&&(observed.partial||observed.time>=state.missionTime)){state.missions=observed.rows;state.missionTime=observed.time;paint()}
  }
  window.addEventListener(fx.snapshotKey,restoreMissions);
  window.codexPreferences.watch(fx.snapshotKey,restoreMissions);
  function cancel(name){
    pending.get(name).abort();pending.delete(name);
  }
  function pause(){for(const name of pending.keys())cancel(name);flush()}
  return {state,selectFeeds,status,refresh,pause,restoreBoards,restoreMissions};
};
