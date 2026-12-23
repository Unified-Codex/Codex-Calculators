// Loaded on the first Nightwave visit. The calculator has no feed dependency.
(()=>{
  'use strict';
  const byId=id=>document.getElementById(id);
  const list=byId('nwActs'),refresh=byId('nwRefresh'),status=byId('nwStatus'),total=byId('nwTotal');
  const visible=()=>!document.hidden&&document.documentElement.dataset.calculatorView==='nightwave';
  const minute=60000,day=86400000;
  let snapshot,checked=0,due=0,timer,pending,failed=false;

  // WFCD may return "[PH] Season Weekly Bow Offense Desc" for newer acts.
  // Use the objectives from Warframe Update 43.5 only when the feed lacks one.
  const objectives={
    'Whole Arsenal':'Get a kill with each of your Primary, Secondary and Melee weapons within 10 seconds.',
    'Artist':'Change the colors of a piece of equipment.',
    'To Ashes':'Dissolve an Arcane for Vosfor.',
    'Bow Offense':'Kill 150 enemies with a Primary Bow.',
    'Rifle Offense':'Kill 150 enemies with a Primary Rifle.',
    'Sniper Offense':'Kill 150 enemies with a Primary Sniper Rifle.',
    'Shotgun Offense':'Kill 150 enemies with a Primary Shotgun.',
    'Void Net':'Collect 30 Void Traces.',
    'Elementary, My Dear':'Complete 3 successful Conversions in Alchemy.',
    'Going Down':'Defeat Roathe in Descendia.',
    'Hold the Mushrooms':'Gather 6 mushrooms in the Deepmines.',
    'Battle Hardened':'Finish the Perita Rebellion with at least 6 orders completed.',
    'Spider Hunt':'Finish an Isleweaver mission in Duviri.',
    'Treasure from the Past':'Complete a Netracell.'
  };
  const clean=value=>typeof value==='string'?value.replace(/\[PH\]\s*/gi,'').trim():'';
  function challenge(act,seasonEnd){
    const start=act?.activation==null?0:Date.parse(act.activation);
    const end=Math.min(seasonEnd,Date.parse(act?.expiry));
    const raw=clean(act?.title),title=raw.replace(/^Season (?:Daily|Weekly(?: Hard)?|Elite Weekly) /i,'');
    if(!title||!(end>start))return null;
    const tier=act.isDaily===true?'actDaily':act.isElite===true?'actElite':'actWeekly';
    const value=act.reputation;
    if(!Number.isSafeInteger(value)||value<=0)return null;
    const text=clean(act.desc)||clean(act.description);
    const stub=!text||text===raw||text===title||/\[ph\]/i.test(act.desc)&&/\bdesc(?:ription)?[.!]?$/i.test(text);
    const desc=stub?(Object.hasOwn(objectives,title)?objectives[title]:''):text;
    return {start,end,title,desc,tier,value};
  }
  function parse(season,now){
    const end=season?.expiry==null?Infinity:Date.parse(season.expiry);
    const start=season?.activation==null?0:Date.parse(season.activation);
    if(!(start<=now&&now<end)||!Array.isArray(season?.activeChallenges))return null;
    const acts=season.activeChallenges.map(act=>challenge(act,end)).filter(Boolean);
    if(season.activeChallenges.length&&!acts.some(act=>act.end>now))return null;
    return {acts,end};
  }
  function el(tag,cls,text){
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(text)node.textContent=text;
    return node;
  }
  function draw(){
    const now=Date.now(),lang=window.codexResolvedLanguage();
    const w=window.dashboardWords[lang]||window.dashboardWords.en;
    const labels=window.codex_nightwave_strings.acts;
    const words=labels[lang]||labels.en;
    const fmt=new Intl.NumberFormat(lang,{useGrouping:'always'});
    const reward=value=>words.standing.replace('{n}',fmt.format(value));
    const time=(stamp,full)=>window.codexTime.format(stamp,{
      ...(full?{month:'short',day:'numeric',timeZoneName:'short'}:{}),hour:'numeric',minute:'2-digit'
    },lang);
    function deadline(end){
      const node=el('time','',w.end+' '+time(end,true));
      node.dateTime=new Date(end).toISOString();
      return node;
    }
    const current=snapshot?.end>now?snapshot:null;
    const rows=current?.acts.filter(a=>a.start<=now&&now<a.end).sort((a,b)=>a.end-b.end)||[];
    refresh.disabled=!!pending;
    total.textContent=rows.length?reward(rows.reduce((sum,a)=>sum+a.value,0)):'';
    status.textContent=pending?w.checking:failed?(rows.length?w.saved:w.unavailable):
      !rows.length?w.none:w.updated+' '+time(checked,false);
    const groups=[];
    for(const key of ['actWeekly','actElite','actDaily']){
      const acts=rows.filter(act=>act.tier===key);
      if(!acts.length)continue;
      const group=el('section','nw-group'),head=el('div','nw-group-head');
      head.append(el('h3','',w[key]));
      const shared=acts.every(a=>a.end===acts[0].end);
      if(shared)head.append(deadline(acts[0].end));
      const items=el('ul');
      for(const act of acts){
        const item=el('li','nw-act'),body=el('div','nw-objective');
        // The public feed supplies English names and descriptions even on translated pages.
        const name=el('strong','',act.title),desc=el('p','',act.desc||words.missing);
        name.lang='en';name.dir='auto';
        if(act.desc){desc.lang='en';desc.dir='auto'}
        body.append(name,desc);
        if(!shared)body.append(deadline(act.end));
        item.append(body,el('span','nw-standing',reward(act.value)));
        items.append(item);
      }
      group.append(head,items);
      groups.push(group);
    }
    list.replaceChildren(...groups);
  }
  // Store the next boundary even while away so resuming immediately catches
  // a reset. Never wait for the regular refresh to remove an expired row.
  function schedule(){
    const now=Date.now();
    due=Math.min(now+(failed||!snapshot?.acts.length?1:15)*minute,Math.floor(now/day)*day+day);
    for(const act of snapshot?.acts||[]){
      if(act.start>now)due=Math.min(due,act.start);
      if(act.end>now)due=Math.min(due,act.end);
      // The upstream response may briefly straddle the reset.
      else if(now-act.end<15*minute)due=Math.min(due,now+minute);
    }
    display();
  }
  function display(){
    draw();
    if(!pending)timer=setTimeout(()=>update(true),Math.max(0,due-Date.now())+25);
  }
  function restore(){
    const saved=window.codexPreferences.readJSON('codex-live-data-v1',{});
    const stamp=saved?.observed?.nightwave??saved?.time;
    if(Number.isSafeInteger(stamp)&&stamp>checked&&stamp<=Date.now()+minute&&Date.now()-stamp<day){
      const data=parse(saved.world?.nightwave,Date.now());
      if(data){snapshot=data;checked=stamp}
    }
  }
  async function load(){
    const controller=new AbortController();
    pending=controller;
    if(!snapshot)restore();
    draw();
    const timeout=setTimeout(()=>controller.abort(),8000);
    try{
      const response=await fetch('https://api.warframestat.us/pc/nightwave',{
        credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:controller.signal
      });
      if(!response.ok)throw Error('Nightwave unavailable');
      const data=parse(await response.json(),Date.now());
      if(!data)throw Error('Invalid Nightwave rotation');
      if(pending!==controller)return;
      snapshot=data;checked=Date.now();failed=false;
    }catch{
      if(pending!==controller)return;
      failed=true;
      restore();
      if(navigator.onLine){
        const other=await window.codexRotations().catch(()=>null);
        if(pending!==controller)return;
        const field=other?.dashboard?.nightwave;
        const stamp=field&&window.codexRotationTime(field,'time');
        const data=stamp>checked&&parse(field.value,Date.now());
        if(data){snapshot=data;checked=stamp;failed=false}
      }
    }finally{
      clearTimeout(timeout);
      if(pending===controller){
        pending=null;
        schedule();
      }
    }
  }
  function update(force=false){
    clearTimeout(timer);
    if(!visible()||!navigator.onLine){
      pending?.abort();pending=null;
      if(!visible())return;
    }
    if(!pending&&(force||Date.now()>=due||Date.now()<checked-minute)){
      if(navigator.onLine){load();return}
      failed=true;restore();schedule();return;
    }
    display();
  }
  refresh.addEventListener('click',()=>update(true));
  for(const event of ['calculator-view-change','visibilitychange','codex-language-changed','codex-timezone-change'])
    document.addEventListener(event,()=>update());
  window.addEventListener('online',()=>update(true));
  window.addEventListener('offline',()=>update(true));
  update();
})();
