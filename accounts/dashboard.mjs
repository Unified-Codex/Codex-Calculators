// Project only public card data. Keep invalid sections absent so an incomplete
// snapshot cannot clear a good panel. An explicitly empty list can be valid.
const day=86400000;
const name=v=>typeof v==='string'?v.trim().slice(0,180):'';
const description=v=>typeof v==='string'?v.trim().slice(0,640):'';
const amount=n=>Number.isSafeInteger(n)&&n>=0;
const rows=(list,max,project)=>Array.isArray(list)?list.slice(0,max).map(project).filter(Boolean):[];
const time=v=>typeof v==='string'&&v.length<=35&&/^\d{4}-\d\d-\d\dT/.test(v)?Date.parse(v):NaN;
const phases={cambionCycle:['fass','vome'],vallisCycle:['warm','cold'],
  zarimanCycle:['grineer','corpus'],duviriCycle:['joy','anger','envy','sorrow','fear']};

function message(row){
  const translations={};
  for(const lang of ['en','ar','de','es','fr','it','ja','pl','pt','ru','zh']){
    const text=description(row.translations?.[lang]);
    if(text)translations[lang]=text;
  }
  return {message:description(row.message),translations};
}
function newsLink(value){
  if(typeof value!=='string'||value.length>1024)return;
  try{
    const link=new URL(value);
    if(link.protocol==='https:'&&!link.username&&!link.password&&
       (/(^|\.)warframe\.com$/.test(link.hostname)||['wrfr.me','discord.com'].includes(link.hostname)))return link.href;
  }catch{}
}
function reward(r){
  const countedItems=rows(r?.countedItems,12,x=>name(x?.type)&&amount(x.count)&&{type:name(x.type),count:x.count});
  return {items:rows(r?.items,12,name),countedItems,credits:amount(r?.credits)?r.credits:0};
}
function modifier(m){
  const key=name(m?.key),label=name(m?.name);
  if(key||label)return {key,name:label,description:description(m.description),isHard:m.isHard===true};
}
function calendarDay(row){
  const date=name(row?.date).slice(0,10);
  if(!/^1999-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||
     new Date(date).toISOString().slice(0,10)!==date||!Array.isArray(row.events))return;
  const events=rows(row.events,8,e=>{
    const event={type:name(e?.type),dialogueName:name(e?.dialogueName),reward:name(e?.reward)};
    for(const key of ['challenge','upgrade']){
      const item=e?.[key],title=name(item?.title)||name(item?.name);
      if(title)event[key]={title,description:description(item.description)};
    }
    if(Object.values(event).some(Boolean))return event;
  });
  return {date,events};
}

export function dashboardFields(world,now=Date.now()){
  const result={};
  if(!world||typeof world!=='object')return result;
  function timing(row,days,upcoming=false){
    const start=time(row?.activation),end=time(row?.expiry);
    if(!(end>now&&end<=now+days*day))return;
    if(row.activation===undefined&&!upcoming)return {expiry:row.expiry};
    if(start>0&&start<end&&(upcoming||start<=now))return {activation:row.activation,expiry:row.expiry};
  }
  function list(field,max,project){
    const data=world[field];
    if(!Array.isArray(data))return;
    const valid=rows(data,max,project);
    if(valid.length||!data.length)result[field]=valid;
  }
  for(const [key,values] of Object.entries(phases)){
    const c=world[key],period=timing(c,1);
    if(!period)continue;
    const vallis=key==='vallisCycle',warm=vallis&&typeof c.isWarm==='boolean';
    const state=name(c.state).toLowerCase()||(warm?(c.isWarm?'warm':'cold'):'');
    if(!values.includes(state)||warm&&c.isWarm!==(state==='warm'))continue;
    result[key]={...period,state};
    if(vallis)result[key].isWarm=state==='warm';
  }
  for(const [key,field] of [['sortie','variants'],['archonHunt','missions']]){
    const run=world[key],period=timing(run,key==='sortie'?2:9);
    if(!period)continue;
    const missions=rows(run[field],6,m=>{
      const node=name(m?.node),missionType=name(m?.missionType)||name(m?.type);
      if(node&&missionType)return {node,missionType,modifier:name(m.modifier)};
    });
    // A missing middle stage would change the numbering of every later one.
    if(missions.length&&missions.length===run[field].length)
      result[key]={...period,boss:name(run.boss),[field]:missions};
  }
  const trader=world.voidTrader,visit=timing(trader,60,true);
  if(visit&&name(trader.location)){
    const inventory=rows(trader.inventory,256,x=>name(x?.item)&&amount(x.ducats)&&amount(x.credits)&&
      {item:name(x.item),ducats:x.ducats,credits:x.credits});
    result.voidTrader={...visit,location:name(trader.location),inventory};
  }
  const season=world.nightwave;
  if(Array.isArray(season?.activeChallenges)){
    const period=season.expiry===undefined&&season.activation===undefined?{}:timing(season,730);
    const activeChallenges=rows(season.activeChallenges,64,x=>{
      const active=timing(x,31);
      if(active&&name(x.title)&&amount(x.reputation))return {...active,title:name(x.title),desc:description(x.desc),
        reputation:x.reputation,isDaily:x.isDaily===true,isElite:x.isElite===true};
    });
    if(period&&(activeChallenges.length||!season.activeChallenges.length))result.nightwave={...period,activeChallenges};
  }
  list('dailyDeals',8,x=>{
    const active=timing(x,7);
    if(active&&name(x.item)&&[x.salePrice,x.discount,x.total,x.sold].every(amount)&&x.discount<=100&&x.sold<=x.total)
      return {...active,item:name(x.item),salePrice:x.salePrice,discount:x.discount,total:x.total,sold:x.sold};
  });
  list('alerts',32,x=>{
    const active=timing(x,60),m=x?.mission;
    if(active&&name(m?.node)&&name(m.type))return {...active,mission:{node:name(m.node),type:name(m.type),reward:reward(m.reward)}};
  });
  list('events',32,x=>{
    const active=timing(x,90);
    if(active&&name(x.description))return {...active,description:name(x.description),node:name(x.node),tooltip:description(x.tooltip)};
  });
  list('archimedeas',4,x=>{
    const active=timing(x,9),typeKey=(name(x?.typeKey)||name(x?.type)).toUpperCase().replace(/[^A-Z]/g,'');
    if(!active||!['CTLAB','CTHEX'].includes(typeKey))return;
    const missions=rows(x.missions,6,m=>{
      const missionType=name(m?.missionType);
      if(!missionType)return;
      const deviation=modifier(m.deviation);
      return {missionType,...(deviation&&{deviation}),risks:rows(m.risks,8,modifier)};
    });
    if(missions.length&&missions.length===x.missions.length)
      return {...active,typeKey,missions,personalModifiers:rows(x.personalModifiers,12,modifier)};
  });
  // The two weekly rotations may be published independently.
  for(const run of result.archimedeas||[])result[run.typeKey]=run;
  delete result.archimedeas;
  list('invasions',48,x=>{
    // Invasions normally finish on completion rather than at a known time.
    if(!name(x?.node)||x.completed===true)return;
    const active=x.expiry===undefined?{}:timing(x,90);
    if(!active)return;
    if(x.activation!==undefined){
      const start=time(x.activation);
      if(!(start>0&&start<=now))return;
      active.activation=x.activation;
    }
    const entry={...active,node:name(x.node),desc:name(x.desc),completed:false,
      attacker:{reward:reward(x.attacker?.reward)},defender:{reward:reward(x.defender?.reward)}};
    if(Number.isFinite(x.completion)&&x.completion>=0&&x.completion<=100)entry.completion=x.completion;
    return entry;
  });
  list('news',128,x=>{
    const date=time(x?.date);
    if(!(date>0&&date<=now&&description(x.message)))return;
    const link=newsLink(x.link);
    return {date:x.date,...message(x),...(link&&{link})};
  });
  if(result.news)result.news=result.news.sort((a,b)=>time(b.date)-time(a.date)).slice(0,12);
  const page=world.kinepage,stamp=time(page?.timestamp);
  if(stamp>0&&stamp<=now&&description(page.message))result.kinepage={timestamp:page.timestamp,...message(page)};
  const calendar=world.calendar,week=timing(calendar,9);
  if(week){
    const days=rows(calendar.days,96,calendarDay);
    if(days.length)result.calendar={...week,days};
  }
  return result;
}
