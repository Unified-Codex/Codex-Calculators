// Turn the shared tracker models and public feeds into plain text rows.
// Dynamic text is inserted with textContent. Only approved news URLs may navigate.
window.dashboardPanels=(feed,lang,selection,now,hiddenPanels=[])=>{
  const w=window.dashboardWords[lang],ws=feed.world,fx=window.codexFissureModel;
  const read=key=>window.codexPreferences.readJSON(key,{});
  const array=x=>Array.isArray(x)?x.filter(Boolean):[];
  const text=x=>typeof x==='string'?x.trim():'';
  const join=(...parts)=>parts.filter(x=>typeof x==='number'||text(x)).join(' · ');
  const tr=key=>key?window.rivenLongTranslate?.(key)||key:'';
  const time=x=>Date.parse(x?.expiry),current=x=>x&&!(Date.parse(x.activation)>now)&&(!x.expiry||time(x)>now);
  const rowsOf=list=>array(list).filter(current);
  const local=window.codexMissionTerms[lang].split('|');
  const names=new Map(window.codexMissionTerms.en.split('|').map((key,i)=>[key,local[i]]));
  names.set('Exterminate',names.get('Extermination'));
  const mission=key=>names.get(key)||tr(text(key));
  const path=window.codexFissures[lang],modes=[path[2],path[3],path[4],path[19]];
  const labels=window.codexBountyLabels(lang),starred=[];
  const cards={},make=(id,rows,options={})=>cards[id]={title:w[id]||id,rows,...options};
  const stamp=date=>window.codexTime.format(date,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'},lang);
  const until=x=>current(x)?time(x):undefined;
  const table=window.bountyBoards;
  const week=window.codexWeeklies.summary();
  // WFCD VallisCycle uses a 400 s warm phase followed by 1200 s cold.
  // Use the feed's transition as the anchor, even if its next update arrives late.
  function vallis(c){
    const expiry=time(c),warm=c?.state==='warm'||c?.isWarm===true;
    const start=Number.isFinite(expiry)&&(warm||c.state==='cold'||c.isWarm===false)
      ?expiry-(warm?400000:1600000):Date.parse('2026-02-04T19:46:48Z');
    const cycle=start+Math.floor((now-start)/1600000)*1600000;
    return now<cycle+400000?{state:'warm',end:cycle+400000}:{state:'cold',end:cycle+1600000};
  }
  const cycles=[['cetus',tr('Earth')+' / '+tr('Plains of Eidolon')],['vallis',tr('Orb Vallis')],
    ['cambion',tr('Cambion Drift')],['duviri',tr('Duviri')],['zariman',tr('Zariman')]];
  const phases=window.dashboardCyclePhases;
  function cycleFromFeed(key,c){
    const state=text(c?.state).toLowerCase();
    const expiry=time(c), schedule=phases[key];
    let index=schedule.findIndex(([name])=>name===state);
    if(index<0||!Number.isFinite(expiry)||Date.parse(c.activation)>now)return {state:''};
    if(expiry>now)return {state,end:expiry};
    const period=schedule.reduce((sum,[,minutes])=>sum+minutes*60000,0);
    let end=expiry+Math.floor((now-expiry)/period)*period;
    while(end<=now){
      index=(index+1)%schedule.length;
      end+=schedule[index][1]*60000;
    }
    return {state:schedule[index][0],end,estimated:true};
  }
  make('cycles',cycles.map(([key,title])=>{
    const c=ws[key+'Cycle'];
    const {state,end,estimated}=key==='vallis'?vallis(c):cycleFromFeed(key,c);
    const tag=Object.hasOwn(w,state)?w[state]:tr(state.charAt(0).toUpperCase()+state.slice(1));
    return {title,tag:end?tag:w.cycleWaiting,end,cycle:state,desc:estimated?w.cycleEstimate:undefined};
  }));
  const savedFx=array(read('codex-fissure-favorites-v1').nodes).filter(r=>[0,1,2].includes(r.mode)&&typeof r.node==='string');
  const watches=new Set(savedFx.map(r=>fx.key(r.mode,window.codexTauFissures.get(r.node)?.[0]||r.node)));
  const groups=[[],[],[],[]];
  for(const m of feed.missions){
    if(!m||typeof m.node!=='string'||!fx.live(m,now))continue;
    const mode=fx.group(m),tau=fx.isTau(m),star=watches.has(fx.key(mode,m.node));
    const row={title:join(m.tier,mission(m.missionType)),desc:join(m.node,tau?modes[mode]:'',mission(m.enemy)),end:m.end,star};
    groups[tau?3:mode].push(row);
    if(star)starred.push({...row,desc:join(modes[mode],m.node),tool:'fissures'});
  }
  const byEnd=(a,b)=>Number(!!b.star)-Number(!!a.star)||a.end-b.end;
  const tabs=[0,1,3,2].map(i=>[String(i),modes[i]+' ('+groups[i].length+')']);
  const pathId=Object.hasOwn(groups,selection.fissures)&&/^[0-3]$/.test(selection.fissures)?+selection.fissures:[0,1,3,2].find(i=>groups[i].length)||0;
  make('fissures',groups[pathId].sort(byEnd),{tool:'fissures',tabs,selected:String(pathId),limit:6,unknown:!(feed.missionTime??feed.time)||(feed.missions.length>0&&!groups.some(group=>group.length))});

  const engine=window.arbitrationSchedule,config=read('codex-arbitrations-v1-configs');
  const arb={...read('codex-arbitrations-v1'),...engine.shared(config)};
  const plan=new Set(array(arb.plan)),nodes=new Set(array(arb.favorites)),items=engine.names(lang);
  const hour=Math.floor(now/3600000)*3600;
  const needArb=!hiddenPanels.includes('arb'),needFavorite=!hiddenPanels.includes('favorites')&&(nodes.size||plan.size);
  const roster=needArb||needFavorite?engine.rows(hour,feed.schedule):[];
  const rank=n=>engine.grades.includes(arb.grades?.[n.id])?arb.grades[n.id]:arb.base?.[n.id]||n.grade;
  const view=selection.arb==='all'?'all':'fav';
  // All is a three-hour snapshot. Only Favorites searches ahead with tracker filters.
  function favoriteFilter(){
    const selected=window.codexArbitrationGrades?.()||engine.baseline(config.active,engine.profiles(config.entries));
    return engine.match(Math.floor(now/1000),items,{...arb,view:'fav',selected,hidden:new Set(array(arb.hidden)),favorites:nodes,plan,rank});
  }
  const matches=view==='all'?r=>r.epoch<hour+3*3600:favoriteFilter();
  const arbRow=(r,label)=>{
    const n=items[r.index];
    return {title:join(n.type,n.node),desc:join(label,n.planet,n.faction),star:nodes.has(r.id)||plan.has(r.key),tag:rank(n)};
  };
  const arbRows=[];
  let first;
  for(const r of needArb?roster:[]){
    if(!matches(r))continue;
    first??=r;
    arbRows.push(arbRow(r,r.epoch===hour?w.current:stamp(r.epoch*1000)));
    if(arbRows.length===3)break;
  }
  const favorite=needFavorite&&roster.find(r=>nodes.has(r.id)||plan.has(r.key));
  if(favorite)starred.push({...arbRow(favorite,join(w.arb,favorite.epoch===hour?w.current:w.next)),end:(favorite.epoch===hour?hour+3600:favorite.epoch)*1000,tool:'arbitrations'});
  make('arb',arbRows,{end:first&&(first.epoch===hour?hour+3600:first.epoch)*1000,tool:'arbitrations',
    tabs:[['fav',w.arbFav],['all',w.arbAll]],selected:view,unknown:!roster.length,
    empty:view==='fav'&&!nodes.size?w.arbEmpty:(window.arbitrationWords[lang]||window.arbitrationWords.en).split('|')[34]});

  const rules=table.preferences(read('codex-bounties-v1'));
  const pins=new Set(rules.filter(f=>f.board&&!f.tier&&!f.path&&!f.mission&&!f.task&&!f.search).map(r=>r.board));
  const filters=rules.filter(f=>f.mission||f.tier||f.path||f.task||f.search);
  const hidden=new Set(array(read('codex-bounties-v1-hidden')));
  const boards=table.order.filter(id=>!hidden.has(id)).sort((a,b)=>Number(pins.has(b))-Number(pins.has(a)));
  const activeRows=feed.boards.flat().filter(r=>r.end>now&&boards.includes(r.board));
  const arcana=activeRows.filter(r=>r.tier?.startsWith('V')).map(r=>({...r,arcana:true,mission:r.mission.replace('vault','arcana'),tier:r.tier.replace('V','A')}));
  const options=boards.map(id=>[id,(pins.has(id)?'★ ':'')+labels.boardName(id)]);
  const chosen=boards.includes(selection.bounties)?selection.bounties:boards.find(id=>activeRows.some(r=>r.board===id))||boards[0];
  const offers=[],boardEnd=activeRows.find(r=>r.board===chosen)?.end;
  for(const entry of [...activeRows,...arcana,...table.permanent].sort((a,b)=>table.priority(a)-table.priority(b))){
    if(entry.clock||!boards.includes(entry.board))continue;
    for(const site of new Set(entry.sites||[''])){
      const r=labels.decorate({...entry,site}),star=filters.some(f=>table.match(r,f));
      const row={title:join(r.name||r.title,r.location),desc:join(r.objective,r.ally,r.levels,r.rotation?labels.d[21]+' '+r.rotation:''),tag:labels.tierName(r.tier),star};
      if(star)starred.push({...row,desc:join(labels.boardName(r.board),row.desc),end:r.end,tool:'bounties'});
      if(r.board===chosen)offers.push({...row,end:!r.end||r.end===boardEnd?null:r.end});
    }
  }
  if(chosen==='t')offers.push({title:'Tau · Fornax',desc:window.fornaxTerms[lang].split('|')[0],tool:'bounties'});
  make('bounties',offers.sort((a,b)=>Number(b.star)-Number(a.star)),{tool:'bounties',options,selected:chosen,end:boardEnd,limit:6,unknown:!!chosen&&!boardEnd});
  const circuit=['normal','steel'].map((type,i)=>{
    const drops=window.codexCircuitNow(type).map(r=>{
      const name=window.codexEquipmentName(r.name);
      if(r.wanted)starred.push({title:name,desc:join(w.circuit,modes[i]),end:week.end,tool:'circuit',star:true});
      return (r.wanted?'★ ':'')+name;
    });
    return {title:modes[i],desc:join(...drops)};
  });
  make('circuit',circuit,{tool:'circuit',end:week.end});
  const tasks=week.tasks.map(t=>({
    title:t.title,task:t.id,done:t.done,tag:t.max>1?t.count+' / '+t.max:'',
    runs:t.id==='netracells'?{count:t.count,max:t.max,increase:week.increase,decrease:week.decrease}:null
  }));
  make('weekly',tasks,{tool:'weekly',unknown:false,limit:6,summary:week.pulses+' / 5 '+w.pulses,tag:tasks.filter(t=>t.done).length+' / '+tasks.length});
  make('favorites',starred.sort((a,b)=>(a.end||Infinity)-(b.end||Infinity)),{limit:5,tag:String(starred.length),empty:w.empty,unknown:false});

  const honors=window.codexHonorsNow(),baro=ws.voidTrader;
  const vendors=[{title:'Teshin',desc:join(tr(honors.name),honors.price+' '+labels.d[4],honors.bought?'✓ '+w.purchased:''),tool:'teshin',end:honors.end}];
  for(const deal of rowsOf(ws.dailyDeals)){
    vendors.push({title:'Darvo',desc:join(deal.item,deal.salePrice+' Platinum','−'+deal.discount+'%',(deal.total-deal.sold)+' / '+deal.total),end:time(deal)});
  }
  make('vendors',vendors);
  const arrives=Date.parse(baro?.activation),waiting=now<arrives;
  const trader=time(baro)>now?[{title:baro.location,desc:join(waiting?w.start:w.end,stamp(waiting?arrives:time(baro)))}]:[];
  if(!waiting&&trader.length)for(const item of array(baro.inventory))trader.push({title:item.item,desc:join(item.ducats+' Ducats',item.credits?.toLocaleString(lang)+' Cr')});
  make('baro',trader,{title:"Baro Ki’Teer",end:waiting?arrives:until(baro),unknown:!trader.length});
  for(const [id,source] of [['sortie',ws.sortie],['hunt',ws.archonHunt]]){
    const jobs=until(source)?array(id==='sortie'?source.variants:source.missions):[];
    const boss=jobs.length?text(source.boss):'';
    const archon=id==='hunt'&&boss.toLowerCase().match(/\b(amar|nira|boreal)\b/)?.[1];
    const shard=({amar:'crimson',nira:'amber',boreal:'azure'})[archon];
    make(id,jobs.map((m,i)=>({title:(i+1)+'. '+mission(m.missionType||m.type),desc:join(m.node,m.modifier)})),{summary:boss,shard,end:until(source),unknown:!jobs.length});
  }
  function modifier(m,kind){
    const key=text(m?.key),name=text(m?.name)||key;
    if(!name)return null;
    const raw=text(m.description),effects=window.codexArchimedeaEffects;
    const fallback=key==='AnemicShields'?w.anemic:Object.hasOwn(effects,key)?effects[key]:'';
    const desc=raw&&raw!==name&&raw!==key&&!/^(?:\[PH\]|<PH>|\/Lotus\/)/i.test(raw)?raw:fallback;
    return {name,kind,desc:desc.replace('enemies burts','enemies burst')||w.unavailable};
  }
  for(const [id,key] of [['deep','CTLAB'],['temporal','CTHEX']]){
    const run=current(ws[key])?ws[key]:rowsOf(ws.archimedeas).find(x=>text(x.typeKey||x.type).toUpperCase().replace(/[^A-Z]/g,'')===key);
    const personal=array(run?.personalModifiers).map(m=>modifier(m,'personal')).filter(Boolean);
    const list=array(run?.missions).map((m,i)=>({
      title:(i+1)+'. '+mission(m.missionType),
      modifiers:[modifier(m.deviation,'deviation'),...array(m.risks).map(r=>modifier(r,r.isHard?'elite':'risk'))].filter(Boolean)
    }));
    make(id,list,{personal,end:until(run),unknown:!run});
  }
  const inc=feed.incursions;
  make('incursions',inc?.end>now?inc.nodes.map(id=>{
    const [title,kind]=window.codexIncursionNodes[id]||[id,''];
    return {title,tag:mission(kind)};
  }):[],{end:inc?.end,unknown:!(inc?.end>now),limit:6});

  // A partial feed can have a fresh timestamp without these sections.
  // Only a published list can confirm that there are no entries.
  const translated=x=>text(x.translations?.[lang])||text(x.message);
  const news=array(ws.news).filter(x=>Date.parse(x.date)>0&&Date.parse(x.date)<=now).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
  make('news',news.map(x=>{
    let href;
    try{
      const link=new URL(x.link);
      if(link.protocol==='https:'&&(/(^|\.)warframe\.com$/.test(link.hostname)||['wrfr.me','discord.com'].includes(link.hostname)))href=link.href;
    }catch{}
    return {title:translated(x),desc:stamp(Date.parse(x.date)),href};
  }),{limit:4,unknown:!Array.isArray(ws.news)});
  const reward=r=>join(...array(r?.items).map(text),...array(r?.countedItems).map(x=>x.count>1?x.count+'× '+x.type:x.type),r?.credits?r.credits.toLocaleString(lang)+' Cr':'');
  const liveEvents=rowsOf(ws.events).map(e=>({title:e.description,desc:join(e.node,e.tooltip),end:time(e)}));
  for(const a of rowsOf(ws.alerts))liveEvents.unshift({title:join(mission(a.mission?.type),a.mission?.node),desc:reward(a.mission?.reward),end:time(a)});
  make('events',liveEvents,{unknown:!Array.isArray(ws.alerts)||!Array.isArray(ws.events)});
  make('invasions',rowsOf(ws.invasions).filter(x=>!x.completed).map(x=>{
    const a=reward(x.attacker?.reward),d=reward(x.defender?.reward);
    return {title:join(x.node,x.desc),desc:a&&d&&a!==d?a+' / '+d:a||d,tag:Number.isFinite(x.completion)?Math.floor(x.completion)+'%':''};
  }),{unknown:!Array.isArray(ws.invasions)});
  // Some world-state entries repeat the title as "[PH] <title> Desc".
  const cleanText=value=>text(value).replace(/\[ph\]\s*/gi,'').trim();
  function description(raw,title){
    const desc=cleanText(raw);
    const stub=/\[ph\]/i.test(text(raw))&&/\bdesc(?:ription)?[.!]?$/i.test(desc);
    return stub||desc===title?'':desc;
  }
  const tiers=[w.actDaily,w.actWeekly,w.actElite];
  const challenges=current(ws.nightwave)?ws.nightwave.activeChallenges:null,seasonEnd=time(ws.nightwave);
  const acts=rowsOf(challenges).map(x=>({
    title:cleanText(x.title),desc:description(x.desc,cleanText(x.title)),tag:x.reputation?.toLocaleString(lang),
    end:Number.isFinite(seasonEnd)?Math.min(seasonEnd,time(x)||seasonEnd):time(x),
    tier:x.isDaily?0:x.isElite?2:1
  })).sort((a,b)=>a.tier-b.tier||a.end-b.end);
  make('nightwave',acts,{tool:'nightwave',tiers,limit:acts.length,unknown:!Array.isArray(challenges)});
  // Dates are fixed days in 1999. Only the season reset belongs to the player's timezone.
  const birthdays={'01-01':'Kaya','02-14':'Lettie','03-15':'Minerva','05-23':'Amir','06-15':'Flare',
    '07-10':'Aoi','11-02':'Eleanor','11-03':'Arthur','12-04':'Quincy','12-21':'Velimir'};
  const days=new Map();
  for(const day of until(ws.calendar)?array(ws.calendar.days):[]){
    const date=text(day.date).slice(0,10),ms=Date.parse(date+'T00:00:00Z');
    if(!date.startsWith('1999-')||!Number.isFinite(ms)||new Date(ms).toISOString().slice(0,10)!==date)continue;
    const birthday=birthdays[date.slice(5)],entries=days.get(ms)||[];
    for(const e of array(day.events)){
      const kind=e.challenge?'todo':e.upgrade?'override':e.reward?'prize':e.dialogueName||e.type==='Birthday'?'birthday':'';
      const item=e.challenge||e.upgrade;
      const title=cleanText(item?.title)||cleanText(item?.name)||cleanText(e.reward)||cleanText(e.dialogueName)||cleanText(e.type);
      if(title)entries.push({kind:kind||'todo',title,desc:description(item?.description,title)});
    }
    if(birthday&&!entries.some(e=>e.kind==='birthday'))entries.push({kind:'birthday',title:birthday});
    if(entries.length)days.set(ms,entries);
  }
  make('calendar',[],{days:new Map([...days].sort(([a],[b])=>a-b)),end:until(ws.calendar),unknown:!until(ws.calendar)});
  const msg=ws.kinepage,ts=Date.parse(msg?.timestamp);
  const message=msg&&!(ts>now)&&translated(msg);
  make('kine',message?[{title:message,desc:Number.isFinite(ts)?stamp(ts):''}]:[],{title:'KinePage',unknown:!message});
  return {cards,weekEnd:week.end};
};
