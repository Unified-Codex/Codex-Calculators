// All times are Unix seconds. Reject partial feeds and unknown node IDs rather than shifting a rotation.
window.arbitrationSchedule=(()=>{
  const {nodes,start,rotation,labels}=window.arbitrationData;
  const ids=new Map(nodes.map((n,i)=>[n[0],i]));
  const hour=3600;
  function parse(text,now){
    const first=Math.floor(now/hour)*hour,slots=new Map();
    for(const line of text.split('\n')){
      const [raw,id]=line.trim().split(','),epoch=Number(raw);
      if(epoch<first||epoch>first+91*86400)continue;
      if(!Number.isInteger(epoch)||epoch%hour||!ids.has(id)||slots.has(epoch))throw Error('Unexpected schedule');
      slots.set(epoch,ids.get(id));
    }
    const count=91*24+1;
    if(slots.size!==count)throw Error('Incomplete schedule');
    return {start:first,rotation:Array.from({length:count},(_,i)=>String.fromCharCode(35+slots.get(first+i*hour))).join(''),checked:now};
  }
  let prior;
  function rows(now,cache){
    const first=Math.floor(now/hour)*hour,out=[];
    if(prior?.first===first&&prior.start===cache?.start&&prior.rotation===cache?.rotation)return prior.rows;
    for(let i=0;i<=90*24;i++){
      const epoch=first+i*hour;
      const code=cache?.rotation?.charCodeAt((epoch-cache.start)/hour);
      const index=Number.isInteger(code)&&nodes[code-35]?code-35:rotation.charCodeAt((epoch-start)/hour)-35;
      if(nodes[index])out.push({epoch,index,id:nodes[index][0],key:epoch+'-'+nodes[index][0]});
    }
    prior={first,start:cache?.start,rotation:cache?.rotation,rows:out};
    return out;
  }
  function excluded(time,from,to){
    return from<to?time>=from&&time<to:from>to&&(time>=from||time<to);
  }
  function validate(cache){
    if(cache&&(typeof cache.rotation!=='string'||cache.rotation.length!==91*24+1||!Number.isSafeInteger(cache.start)||!Number.isSafeInteger(cache.checked)||Math.floor(cache.checked/hour)*hour!==cache.start||cache.checked>Date.now()/1000||[...cache.rotation].some(c=>!nodes[c.charCodeAt(0)-35])))cache=null;
    return cache||null;
  }
  // One schedule per window. Storage events alone cannot refresh the other
  // already-loaded view in this tab, or reach an in-memory account frame.
  const cacheKey='codex-arbitrations-v1-schedule',listeners=new Set();
  let shared;
  function accept(next){
    if(!next||shared&&next.checked<shared.checked&&shared.checked<=Date.now()/1000)return;
    shared=next;
    for(const notify of listeners)notify(next);
  }
  function watch(notify){
    if(!listeners.size){
      const read=()=>validate(window.codexPreferences.readJSON(cacheKey));
      shared=read();
      window.codexPreferences.watch(cacheKey,()=>accept(read()));
    }
    listeners.add(notify);
    return shared;
  }
  function publish(text){
    const next=parse(text,Math.floor(Date.now()/1000));
    try{localStorage.setItem(cacheKey,JSON.stringify(next))}catch{}
    accept(next);
  }
  const grades=['S','A','B','C','D','F','?'];
  const recommended=new Set();
  for(const n of nodes){
    const type=labels.en[n[3]];
    const allowed=['Interception','Defense'].includes(type)?['S','A','B','C']:type==='Mirror Defense'?['S']:[];
    for(const grade of allowed)recommended.add(n[3]+':'+grade);
  }
  const baseline=(id,configs)=>id==='all'?new Set():new Set(configs.get(id)||recommended);
  function profiles(entries){
    return new Map(Array.isArray(entries)?entries.filter(pair=>Array.isArray(pair)&&pair.length===2&&
      typeof pair[0]==='string'&&Array.isArray(pair[1])&&pair[1].every(v=>typeof v==='string')):[]);
  }
  const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  let lastLanguage,catalog;
  function names(lang){
    if(catalog&&lastLanguage===lang)return catalog;
    const words=(window.arbitrationWords[lang]||window.arbitrationWords.en).split('|');
    lastLanguage=lang;
    const text=labels[lang]||labels.en;
    return catalog=nodes.map(([id,a,b,c,d,grade,tile,family],i)=>{
      const [node,planet,type]=[a,b,c].map(k=>text[k]);
      // Public exports carry a single default faction for mixed and rotating missions.
      const faction=id==='SolNode450'?'Grineer + Corpus':tile==='Zariman Ten Zero'?words[50]:text[d];
      return {id,node,planet,type,faction,grade,tile,family,i,search:norm([id,node,planet,type,faction,tile,...[a,b,c,d].map(k=>labels.en[k])].join(' '))};
    });
  }
  function searchTest(items,value){
    const query=norm(value).trim().replace(/\bdefence\b/g,'defense'),terms=query.split(/\s+/);
    // A full mission name targets its type, including variants for base types.
    const mission=items.find(n=>norm(n.type)===query||norm(labels.en[nodes[n.i][3]])===query);
    const familySearch=mission&&['Defense','Survival'].includes(labels.en[nodes[mission.i][3]]);
    if(mission)return familySearch?n=>n.family===mission.family:n=>nodes[n.i][3]===nodes[mission.i][3];
    return n=>terms.every(q=>n.search.includes(q));
  }
  // Keep the tracker and dashboard on the same local-time and mission filters.
  const minutes=new Map();
  let minuteFmt,zone,firstHour;
  function match(t,items,{q,days,quiet,from,until,view,hidden,selected,favorites,plan,rank}){
    const end=t+([1,3,7,30,60,90].includes(+days)?+days:30)*86400;
    const matchesSearch=searchTest(items,typeof q==='string'?q:'');
    if(quiet&&(!minuteFmt||zone!==window.codexTime.zone()||firstHour!==Math.floor(t/hour))){
      minutes.clear();firstHour=Math.floor(t/hour);zone=window.codexTime.zone();
      minuteFmt=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:zone,hourCycle:'h23'});
    }
    return r=>{
      const n=items[r.index];
      if(view==='plan')return plan.has(r.key);
      if(r.epoch>=end||hidden.has(n.id)||view==='fav'&&!favorites.has(n.id))return false;
      if(selected.size&&!selected.has(nodes[n.i][3]+':'+rank(n)))return false;
      if(!matchesSearch(n))return false;
      if(!quiet)return true;
      if(!minutes.has(r.epoch))minutes.set(r.epoch,minuteFmt.format(r.epoch*1000));
      return !excluded(minutes.get(r.epoch),from||'22:00',until||'06:00');
    };
  }
  return {parse,rows,excluded,validate,watch,publish,grades,baseline,profiles,names,searchTest,match};
})();
