import model from './generated.mjs';
const {arbitrationData:arb,codexFissureModel:fx,bountyBoards:bt,codexAlertWords:labels,codexAlertTools:tools}=model;
const scopes=Object.keys(tools);
const honors=model.codexHonorsRotation;
const rewards=new Map(honors.REWARDS.map(item=>[item.id,item]));
const rewardTopic=id=>'teshin|'+id;
const feeds={
  fissures:'https://api.warframestat.us/pc/fissures',
  world:'https://api.warframestat.us/pc/syndicateMissions',
  field:'https://oracle.browse.wf/location-bounties',
  oracle:'https://oracle.browse.wf/bounty-cycle',
  cetus:'https://api.warframestat.us/pc/cetusCycle',
  arbitrations:'https://browse.wf/arbys.txt'
};
const ids=new Map(arb.nodes.map((n,i)=>[n[0],i]));
const langData=new Map();
function bounty(lang){
  if(!langData.has(lang))langData.set(lang,model.codexBountyLabels(lang));
  return langData.get(lang);
}
const topic=(tier,mission,task)=>JSON.stringify([tier,mission,task||'']);
export function preferences(input){
  const {lang,guest,filters}=input;
  if(typeof lang!=='string'||!Object.hasOwn(labels,lang)||typeof guest!=='boolean')throw Error('settings');
  const topics=new Map(),saved={};
  for(const scope of scopes){
    const list=filters[scope];
    if(!list)continue;
    if(!Array.isArray(list)||list.length>256)throw Error('favorites');
    if(scope==='teshin'&&(list.length>rewards.size||new Set(list).size!==list.length))throw Error('rewards');
    saved[scope]=list;
    for(const item of list){
      if(scope==='arbitrations'){
        if(!ids.has(item))throw Error('node');
        topics.set(item,scope);
      }else if(scope==='teshin'){
        if(!rewards.has(item))throw Error('reward');
        topics.set(rewardTopic(item),scope);
      }else if(scope==='fissures'){
        if(![0,1,2].includes(item.mode)||typeof item.node!=='string'||!item.node||item.node.length>150)throw Error('fissure');
        topics.set(fx.key(item.mode,model.codexTauFissures.get(item.node)?.[0]||item.node),scope);
      }else if(scope==='bounties'){
        if(!item.tier||!item.mission||!bt.preferences([item]).length||
          Object.entries(item).some(([k,v])=>!['board','tier','task','mission','path','search'].includes(k)||v.length>160))throw Error('rule');
        const feed=item.tier==='hunt'?'cetus':item.tier==='field'?'field':
          /^(SolNode\d+|type:)/.test(item.mission)?'oracle':'world';
        topics.set(topic(item.tier,item.mission,item.task),feed);
      }else throw Error('scope');
    }
    // An empty list still needs an implemented backend adapter.
    if(!['fissures','bounties','arbitrations','teshin'].includes(scope))throw Error('scope');
  }
  if(topics.size>320)throw Error('too many');
  const hidden=Array.isArray(input.hidden)?bt.order.filter(x=>input.hidden.includes(x)):[];
  // Discard old clients' quiet windows and device zones. These constant
  // placeholders keep new rows readable if the prior Worker is restored.
  return {prefs:{lang,guest,hidden,filters:saved,zone:'UTC',quiet:[0,0]},topics};
}
export function parse(feed,raw,now,backupBoards){
  if(feed==='teshin'){
    // Teshin's offer lasts a week. Only notify during the first hour after
    // reset, using the same occurrence and cutoff as the open-site tracker.
    const {number,start,end:next}=honors.stateAt(now),end=start+3600000;
    const reward=honors.REWARDS[number].id;
    return {next,events:now>=end?[]:[{scope:feed,id:'teshin|'+start,start,end,
      topics:[rewardTopic(reward)],row:{reward}}]};
  }
  if(feed==='fissures'){
    const {rows,partial}=fx.normalize(raw,[],now);
    const live=rows.filter(r=>fx.live(r,now)&&r.end<=now+93600000&&
      bt.activation(r.activation)===r.start&&bt.activation(r.expiry)===r.end);
    return {next:now+60000,incomplete:partial||fx.suspiciousRotation(live,now),
      events:live.map(r=>({scope:'fissures',id:r.id,alias:fx.identity(r),end:r.end,start:r.start,
      topics:[fx.key(fx.group(r),r.node)],row:{node:r.node,tier:r.tier,type:r.missionType,path:fx.group(r)}}))};
  }
  if(feed==='arbitrations'){
    const hour=Math.floor(now/3600000)*3600;
    const index=raw?.[hour]??(arb.rotation.charCodeAt((hour-arb.start)/3600)-35);
    if(!arb.nodes[index])throw Error('schedule');
    const node=arb.nodes[index][0],end=(hour+3600)*1000;
    return {next:end+500,events:[{scope:feed,id:hour+'-'+node,topics:[node],start:hour*1000,end,row:{index}}]};
  }
  const damaged=new Set();
  let rows=bt[feed](raw,now,damaged);
  if(feed==='world'){
    // Apply the same duplicate and conflict checks to each source.
    rows=bt.mergeWorld([],rows,now);
    if(backupBoards)rows=bt.mergeWorld(rows,bt.world(backupBoards,now),now);
  }
  if(!rows.length)throw Error('empty board');
  // A live clock or a single board is not a complete provider rotation.
  // Use the same missing-board and damaged-site checks as the tracker.
  const {incomplete}=bt.combine(bt[feed],rows,[],now,damaged);
  const groups=[...new Set(rows.map(r=>r.board))];
  const ends=rows.map(r=>r.end);
  const extra=rows.filter(r=>r.tier?.startsWith('V')).map(r=>({...r,mission:r.mission.replace('vault','arcana'),tier:r.tier.replace('V','A')}));
  const events=[...rows,...extra].filter(r=>r.mission).map(row=>{
    const {mission,kind,tier,taskKey,board,start,end}=bounty('en').decorate(row);
    const topics=[topic(tier,mission,taskKey)];
    if(kind)topics.push(topic(tier,kind,taskKey));
    return {scope:'bounties',group:board,id:[board,tier,mission,taskKey,Math.round(end/60000)].join('|'),start,end,topics,row};
  });
  return {events,groups,incomplete,next:Math.max(now+30000,Math.min(...ends)+3000)};
}
async function fetchFeed(url,signal=AbortSignal.timeout(7000)){
  // Keep this compatible with the deployed Worker and reject every redirect.
  const response=await fetch(url,{redirect:'manual',signal,
    headers:{'User-Agent':'UnifiedTools/10.1 (+https://unified-tools.com/)'}});
  if(!response.ok){await response.body?.cancel().catch(()=>{});throw Error('feed')}
  return response;
}
const stampOf=(feed,backup)=>
  (feed==='world'?backup?.boardTime:feed==='cetus'?backup?.cetusTime:backup?.fissureTime)??backup?.time;
function recover(feed,now,backup,primary,raw){
  const stamp=stampOf(feed,backup);
  if(!Number.isSafeInteger(stamp)||stamp<now-600000||stamp>now+60000||
    primary?.events.some(e=>e.start>stamp))throw Error('Stale rotations');
  // The snapshot time is never a substitute for a mission's activation.
  const active=row=>{
    const start=bt.activation(row?.activation),end=bt.activation(row?.expiry);
    return start<=Math.min(now,stamp)&&end>now&&end<=now+93600000;
  };
  if(feed==='cetus'){
    if(!active(backup.cetusCycle))throw Error('Invalid Cetus rotation');
    return parse(feed,backup.cetusCycle,now);
  }
  if(feed==='world')return parse(feed,primary?raw:[],now,backup.syndicateMissions.filter(active));
  if(backup.emptyConfirmed===true&&Array.isArray(backup.fissures)&&!backup.fissures.length&&!primary?.events.length)
    return {events:[],incomplete:false,next:now+60000};
  return parse(feed,fx.recoverRotation(primary&&raw,backup.fissures.filter(active),now),now);
}
export async function poll(feed,now,schedule,cycle={}){
  if(feed==='teshin')return parse(feed,null,now);
  if(feed==='arbitrations'){
    if(!schedule||now>=schedule.next){
      const hour=Math.floor(now/3600000)*3600;
      try{
        const lines=(await (await fetchFeed(feeds[feed])).text()).split('\n');
        const slots={};
        for(const line of lines){
          const [t,id]=line.trim().split(','),sec=Number(t);
          if(sec<hour||sec>=hour+86400)continue;
          // Match the tracker's rejection of ambiguous or malformed hours.
          if(!Number.isInteger(sec)||sec%3600||!ids.has(id)||Object.hasOwn(slots,sec))throw Error('schedule');
          slots[sec]=ids.get(id);
        }
        if(Object.keys(slots).length!==24)throw Error('partial');
        schedule={slots,next:(hour+86400)*1000};
      }catch{schedule={next:(hour+3600)*1000}}
    }
    return {...parse(feed,schedule.slots,now),schedule};
  }
  const read=async(url,signal)=>(await fetchFeed(url,signal)).json();
  if(!['world','cetus','fissures'].includes(feed))return parse(feed,await read(feeds[feed]),now);
  const mirror=()=>cycle.rotations??=read('https://codex-accounts.unified-codex.workers.dev/api/rotations');
  const controller=new AbortController();
  const limit=setTimeout(()=>controller.abort(),7000);
  const request=read(feeds[feed],controller.signal).then(raw=>({raw,primary:parse(feed,raw,now)})).catch(()=>({}));
  // Only a fresh, complete rotation can beat a slow primary. Give partial
  // or older data a chance to merge. All three feeds share one mirror read.
  let timer;
  const hedge=new Promise(resolve=>{
    timer=setTimeout(()=>{
      mirror().then(backup=>{
        if(stampOf(feed,backup)<now-60000)return;
        const early=recover(feed,now,backup);
        if(!early.incomplete&&(feed!=='fissures'||early.events.length))resolve({early});
      }).catch(()=>{/* The primary may still succeed. */});
    },2000);
  });
  const {raw,primary,early}=await Promise.race([request,hedge]);
  clearTimeout(timer);clearTimeout(limit);
  if(early){
    controller.abort();
    if(feed==='fissures')cycle.checked=true;
    return early;
  }
  const probe=feed==='fissures'&&(now>=cycle.fissureCheck||primary?.events.length*2<cycle.fissureSize);
  if(primary&&!primary.incomplete&&!probe)return primary;
  try{
    const result=recover(feed,now,await mirror(),primary,raw);
    if(feed==='fissures')cycle.checked=true;
    return result;
  }catch(error){
    if(primary&&(feed!=='fissures'||primary.events.length))return primary;
    throw error;
  }
}
export function describe(event,prefs){
  const {lang,guest,filters}=prefs,{scope,row:r,end}=event;
  if(!Object.hasOwn(tools,scope))return null;
  let parts;
  if(scope==='fissures'){
    const i=model.codexMissionTerms.en.split('|').indexOf(r.type==='Exterminate'?'Extermination':r.type);
    parts=[r.node,r.tier,model.codexMissionTerms[lang].split('|')[i]||r.type,model.codexFissures[lang][2+r.path]];
  }else if(scope==='arbitrations'){
    const [,node,planet,type]=arb.nodes[r.index],names=arb.labels[lang]||arb.labels.en;
    parts=[names[node],names[planet],names[type]];
  }else if(scope==='teshin'){
    const reward=rewards.get(r.reward);
    if(!reward||!filters.teshin?.includes(reward.id))return null;
    parts=[model.honorsLabels[lang]?.[reward.id]||reward.name,reward.price+' '+model.codex_teshin_strings.TEXT[lang].essence];
  }else if(scope==='bounties'){
    const b=bounty(lang);
    const rows=r.sites?r.sites.map(site=>b.decorate({...r,site})):[b.decorate(r)];
    const wanted=item=>filters.bounties?.some(rule=>!prefs.hidden.includes(r.board)&&bt.alertMatch(item,rule));
    if(event.priorSites?.some(site=>wanted(b.decorate({...r,site}))))return null;
    const matches=rows.filter(wanted);
    if(!matches.length)return null;
    parts=[b.boardName(r.board),b.tierName(r.tier),matches[0].name,matches[0].objective,matches.map(m=>m.location).filter(Boolean).join(', ')];
  }else return null;
  return {title:'Unified Tools · '+labels[lang].split('|')[tools[scope].title],
    body:parts.filter(Boolean).join(' · ').replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g,' ').slice(0,200),
    end,tool:scope,guest};
}
