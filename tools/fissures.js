(()=>{
  'use strict';
  const get=id=>document.getElementById('fx'+id);
  const modes=get('Modes'),tier=get('Tier'),sort=get('Sort'),rows=get('Rows'),refresh=get('Refresh');
  const url='https://api.warframestat.us/pc/fissures';
  const tiers=['Lith','Meso','Neo','Axi','Requiem','Omnia'];
  let mode=0,missions=[],updated=0,failed=false,pending=null,timer=0,nextCheck=0,words;
  const visible=()=>document.documentElement.dataset.calculatorView==='fissures'&&!document.hidden;
  const active=()=>visible()||favorites.armed();
  const lang=()=>window.codexResolvedLanguage?.()||'en';
  const clock=ms=>window.codexTime.format(ms,{hour:'numeric',minute:'2-digit'},lang());
  const element=(tag,label)=>{const el=document.createElement(tag);if(label!=null)el.textContent=label;return el};
  const terms=window.codexMissionTerms,en=terms.en.split('|');
  let vocabulary=new Map();
  const names=s=>vocabulary.get(s)||window.rivenLongTranslate?.(s)||s;
  const {group,isTau,TAU,live,identity,needsCheck,suspiciousRotation,recoverSnapshot,observe,snapshot,snapshotKey}=window.codexFissureModel;
  let backup=false;
  const missing=()=>!updated||(!missions.length?failed:!missions.some(m=>live(m,Date.now())));
  function status(){
    const label=failed?words[13]:backup?words[21]:words[12];
    const unavailable=failed||updated?words[20]:words[14];
    get('Status').textContent=pending?words[11]:missing()?unavailable:label+' · '+clock(updated);
    refresh.disabled=!!pending;
  }
  function counts(now){
    for(const time of rows.querySelectorAll('time')){
      const seconds=Math.max(0,Math.ceil((Number(time.dataset.end)-now)/1000));
      time.textContent=[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
      time.classList.toggle('fx-soon',seconds<=300);
    }
  }
  const favorites=window.createFissureFavorites({get,group,isTau,TAU,names,render,visibility,
    showFavorites:tab=>{
      mode=tab;tier.value='';render();
      modes.children[tab].focus();
    },
    current:m=>missions.some(row=>identity(row)===identity(m)&&live(row,Date.now()))});
  let boundary=Infinity,received=new Set();
  function checkAlerts(current){
    if(!pending&&Date.now()<nextCheck&&active()&&favorites.armed()&&received.size){
      favorites.check(current.filter(m=>received.has(m.id)),words);
    }
  }
  function render(){
    const now=Date.now(),current=missions.filter(m=>live(m,now));
    checkAlerts(current);
    boundary=Infinity;
    for(const m of missions)for(const t of [m.start,m.end])if(t>now)boundary=Math.min(boundary,t);
    if(!visible()){status();return}
    favorites.draw(current,mode,words);
    const tabs=[[],[],[],[]];
    for(const m of current)tabs[isTau(m)?TAU:group(m)].push(m);
    [...modes.children].forEach((b,i)=>{
      b.setAttribute('aria-pressed',String(i===mode));
      const n=tabs[i].length;
      const marked=tabs[i].some(favorites.watched);
      b.classList.toggle('fx-watched',marked);
      b.replaceChildren((marked?'★ ':'')+(i===TAU?words[19]:words[2+i]),element('b',missing()?'—':n));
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
    if(!list.length&&!missing())fragment.append(element('p',words[15]));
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
    const controller=new AbortController(),started=Date.now();
    pending=controller;status();
    const timeout=setTimeout(()=>controller.abort(),12000);
    try{
      const fallback=window.codexBackupRequest();
      let data,raw,other;
      try{
        const result=await window.codexRotationRead('fissures',controller,async()=>{
          const response=await fetch(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal});
          if(!response.ok)throw Error('Feed unavailable');
          return response.json();
        },fallback,b=>window.codexRotationTime(b,'fissureTime')>=Math.max(updated,started-60000)&&
          !suspiciousRotation(b.fissures,Date.now(),missions));
        if(controller!==pending)return;
        raw=result.primary;other=result.other;
        if(!other&&!needsCheck(raw))data=observe(raw,started);
      }catch{/* Retry via the same shared fallback. */}
      if(controller!==pending)return;
      if(!other)window.codexRotationResult('fissures',!!data);
      if(!data){
        other??=await fallback();
        if(controller!==pending)return;
        data=recoverSnapshot(raw,started,other);
      }
      backup=data.backup;
      missions=data.rows;received=data.fresh;failed=data.partial;
      updated=data.time;
    }catch{if(controller===pending){restoreSnapshot();received.clear();failed=true}}
    finally{
      clearTimeout(timeout);
      if(controller===pending){pending=null;nextCheck=Date.now()+60000;render()}
    }
  }
  function tick(){
    const now=Date.now();
    if(now>=boundary)render();else if(visible())counts(now);
    if(now>=nextCheck)void update();
    else if(favorites.awaitingAudio())checkAlerts(missions.filter(m=>live(m,now)));
  }
  function restoreSnapshot(){
    const saved=snapshot();
    if(!saved||saved.time<=updated&&!saved.partial&&!failed)return;
    missions=saved.rows;backup=saved.backup;updated=saved.time;failed=saved.partial;received.clear();
  }
  function sharedChange(){if(!pending){restoreSnapshot();if(active())render()}}
  window.addEventListener(snapshotKey,sharedChange);
  window.codexPreferences.watch(snapshotKey,sharedChange);
  function visibility(){
    if(!active()){
      clearInterval(timer);timer=0;
      if(pending){pending.abort();pending=null;nextCheck=0}
    }else{
      if(!timer){restoreSnapshot();tick();timer=setInterval(tick,1000)}
      render();
    }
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
  translate();void favorites.restore();visibility();
})();
