(()=>{
  'use strict';
  const get=id=>document.getElementById('fx'+id);
  const modes=get('Modes'),tier=get('Tier'),sort=get('Sort'),rows=get('Rows'),refresh=get('Refresh');
  const url='https://api.warframestat.us/pc/fissures';
  const tiers=['Lith','Meso','Neo','Axi','Requiem','Omnia'];
  let mode=0,missions=[],updated=0,failed=false,pending=null,timer=0,nextCheck=0,words;
  const active=()=>document.documentElement.dataset.calculatorView==='fissures'&&(!document.hidden||favorites.armed());
  const lang=()=>window.codexResolvedLanguage?.()||'en';
  const clock=ms=>window.codexTime.format(ms,{hour:'numeric',minute:'2-digit'},lang());
  const element=(tag,label)=>{const el=document.createElement(tag);if(label!=null)el.textContent=label;return el};
  const terms=window.codexMissionTerms,en=terms.en.split('|');
  let vocabulary=new Map();
  const names=s=>vocabulary.get(s)||window.rivenLongTranslate?.(s)||s;
  const group=m=>m.isStorm?2:m.isHard?1:0;
  // Tau is a display tab. Keep actual paths for stars, saved nodes and alerts.
  const TAU=3;
  const isTau=m=>!m.isStorm&&(/^TauNode\d+$/.test(m.nodeKey)||/^TauNode\d+$/.test(m.node)||/\((?:Fornax|Perita|Tau)\)$/.test(m.node));
  const live=(m,now)=>m.start<=now&&now<m.end;
  function normalize(data){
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
  function status(){
    get('Status').textContent=pending?words[11]:updated?(failed?words[13]:words[12])+' · '+clock(updated):words[14];
    refresh.disabled=!!pending;
  }
  function counts(now){
    for(const time of rows.querySelectorAll('time')){
      const seconds=Math.max(0,Math.ceil((Number(time.dataset.end)-now)/1000));
      time.textContent=[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
      time.classList.toggle('fx-soon',seconds<=300);
    }
  }
  const favorites=window.createFissureFavorites({get,group,isTau,TAU,names,render,visibility});
  let boundary=Infinity,received=new Set();
  function checkAlerts(current){
    if(!pending&&Date.now()<nextCheck&&active()&&favorites.armed()&&received.size){
      favorites.check(current.filter(m=>received.has(m.id)));
    }
  }
  function render(){
    const now=Date.now(),current=missions.filter(m=>live(m,now));
    favorites.draw(current,mode,words);
    checkAlerts(current);
    boundary=Infinity;
    for(const m of missions)for(const t of [m.start,m.end])if(t>now)boundary=Math.min(boundary,t);
    const tabs=[[],[],[],[]];
    for(const m of current)tabs[isTau(m)?TAU:group(m)].push(m);
    [...modes.children].forEach((b,i)=>{
      b.setAttribute('aria-pressed',String(i===mode));
      const n=tabs[i].length;
      const marked=tabs[i].some(favorites.watched);
      b.classList.toggle('fx-watched',marked);
      b.replaceChildren((marked?'★ ':'')+(i===TAU?words[19]:words[2+i]),element('b',!updated?'—':n));
    });
    const note=get('Note');
    note.hidden=mode!==2;
    note.textContent=note.hidden?'':words[16];
    const list=tabs[mode].filter(m=>favorites.show(m)&&(!tier.value||m.tier===tier.value));
    list.sort((a,b)=>(mode===TAU?group(a)-group(b):0)||Number(favorites.watched(b))-Number(favorites.watched(a))||(sort.value==='tier'?(a.tierNum||99)-(b.tierNum||99):0)||a.end-b.end);
    const fragment=document.createDocumentFragment();
    let lastPath;
    for(const m of list){
      if(mode===TAU&&lastPath!==group(m)){
        lastPath=group(m);
        fragment.append(element('h2',words[2+lastPath]));
      }
      const card=element('article'),where=element('div'),kind=element('div'),ends=element('div'),time=element('time');
      const node=m.node.match(/^(.+) \(([^()]+)\)$/);
      where.append(element('b',node?names(node[1]):m.node));
      if(node)where.append(element('small',names(node[2])));
      kind.append(element('span',names(m.missionType)));
      if(typeof m.enemy==='string')kind.append(element('small',names(m.enemy)));
      time.dataset.end=m.end;time.dateTime=new Date(m.end).toISOString();time.title=words[18];
      ends.append(time,element('small',words[17]+' '+clock(m.end)));
      const label=element('strong');label.append(favorites.star(m),m.tier);
      card.classList.toggle('fx-watched',favorites.watched(m));
      card.append(label,where,kind,ends);fragment.append(card);
    }
    if(!list.length&&updated)fragment.append(element('p',words[15]));
    rows.replaceChildren(fragment);
    get('Zone').textContent=window.codexTime.zone().replaceAll('_',' ');
    status();counts(now);
  }
  function translate(){
    const localized=(terms[lang()]||terms.en).split('|');
    vocabulary=new Map(en.map((key,i)=>[key,localized[i]]));
    vocabulary.set('Exterminate',vocabulary.get('Extermination'));
    favorites.translate(lang());
    words=window.codexFissures[lang()]||window.codexFissures.en;
    get('Title').textContent=words[0];refresh.textContent=words[5];
    get('TierLabel').textContent=words[6];get('SortLabel').textContent=words[8];
    tier.options[0].textContent=words[7];sort.options[0].textContent=words[9];sort.options[1].textContent=words[10];
    render();
  }
  async function update(){
    if(pending||!active())return;
    const controller=new AbortController();
    pending=controller;status();
    const timeout=setTimeout(()=>controller.abort(),12000);
    try{
      const response=await fetch(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal});
      if(!response.ok)throw Error('Feed unavailable');
      const data=normalize(await response.json());
      if(controller!==pending)return;
      missions=data.rows;received=data.fresh;failed=data.partial;
      if(!failed||!updated)updated=Date.now();
    }catch{if(controller===pending){received.clear();failed=true}}
    finally{
      clearTimeout(timeout);
      if(controller===pending){pending=null;nextCheck=Date.now()+60000;render()}
    }
  }
  function tick(){
    const now=Date.now();
    if(now>=boundary)render();else counts(now);
    if(now>=nextCheck)void update();
    else if(favorites.awaitingAudio())checkAlerts(missions.filter(m=>live(m,now)));
  }
  function visibility(){
    if(!active()){
      clearInterval(timer);timer=0;
      if(pending){pending.abort();pending=null;nextCheck=0}
    }else if(!timer){render();tick();timer=setInterval(tick,1000)}
  }
  for(let i=0;i<=TAU;i++){
    const b=element('button');b.type='button';b.dataset.mode=i;
    b.addEventListener('click',()=>{mode=i;render()});modes.append(b);
  }
  tier.add(new Option('',''));for(const t of tiers)tier.add(new Option(t,t));
  sort.add(new Option('','tier'));sort.add(new Option('','expiry'));
  tier.addEventListener('change',render);sort.addEventListener('change',render);
  refresh.addEventListener('click',update);
  document.addEventListener('calculator-view-change',visibility);
  document.addEventListener('visibilitychange',visibility);
  document.addEventListener('codex-language-changed',translate);
  document.addEventListener('codex-timezone-change',render);
  window.addEventListener('online',update);
  window.addEventListener('offline',()=>{received.clear();failed=true;status()});
  translate();void favorites.restore();
})();
