(()=>{
  'use strict';
  const $=id=>document.getElementById('bt'+id);
  const {order,world,oracle,match,fold,dailyTypes}=window.bountyBoards;
  const {nodes,tasks,missions,labels}=window.bountyCatalog;
  const fields=['Board','Path','Tier','Mission','Task'];
  const sources=[
    ['https://api.warframestat.us/pc/syndicateMissions',world],
    ['https://oracle.browse.wf/bounty-cycle',oracle]
  ];
  const key='codex-bounties-v1',read=(suffix,fallback)=>{
    try{return JSON.parse(localStorage.getItem(key+suffix))??fallback}catch{return fallback}
  };
  const write=(suffix,value)=>{
    try{localStorage.setItem(key+suffix,JSON.stringify(value))}catch{if(!suffix)$('Notice').textContent=w[20]}
  };
  const create=(tag,s)=>{const e=document.createElement(tag);if(s!=null)e.textContent=s;return e};
  const click=(s,label,fn)=>{const b=create('button',s);b.type='button';b.title=label;b.setAttribute('aria-label',label);b.onclick=fn;return b};
  const active=()=>document.documentElement.dataset.calculatorView==='bounties'&&!document.hidden;
  const stored=read('',[]),saved=Array.isArray(stored)?stored.filter(x=>x&&typeof x==='object'&&Object.values(x).every(v=>typeof v==='string')):[];
  let w,lang,terms,options,rows=[],busy=false,timer,next=0,failed=false,cached=true;
  const feeds=sources.map((_,i)=>{
    const a=read('-'+i,null);
    return Array.isArray(a?.rows)&&a.rows.every(r=>r&&typeof r.mission==='string'&&order.includes(r.board))?a:{rows:[],stamp:0};
  });
  const boardName=b=>w[28+order.indexOf(b)];
  const tierName=t=>t==='daily'?w[23]:t==='N'?'Narmer':t.startsWith('V')?w[24]+' '+t.slice(1):w[5]+' '+t;
  const pathName=p=>p==='both'?w[9]+' / '+w[10]:w[p==='steel'?10:9];
  const title=s=>s.toUpperCase()===s?s.slice(0,1)+s.slice(1).toLowerCase():s;
  function missionName(id,locale=lang){
    const text=labels[locale],node=nodes[id],job=missions[id];
    if(node){
      const name=text[node[1]],kind=title(text[node[2]]);
      return name===kind?name:name+' · '+kind;
    }
    if(job)return title(text[job[1]]);
    if(id.startsWith('vault'))return w[24]+' '+id.slice(5);
    if(id.startsWith('type:'))return terms.get(id.slice(5))||id.slice(5);
    return id.replace(/^@/,'');
  }
  function taskName(id,locale=lang){
    const task=tasks[id];
    return task?labels[locale][task[1]].replaceAll('#',String(task[2])):id.replace(/Challenge$/,'').replace(/([a-z])([A-Z])/g,'$1 $2');
  }
  // Some challenge IDs share the same requirement, including the count.
  const canonical=new Map();
  const taskKey=id=>{
    if(!tasks[id])return id;
    const k=tasks[id][0]+':'+taskName(id,'en');
    if(!canonical.has(k))canonical.set(k,id);
    return canonical.get(k);
  };
  Object.keys(tasks).forEach(taskKey);
  function decorate(r){
    const kind=nodes[r.mission]?labels.en[nodes[r.mission][2]]:r.type;
    const type=kind?'type:'+kind:'';
    const name=missionName(r.mission)+(r.type?' · '+missionName(type):'');
    const objective=taskName(r.task);
    const search=fold([boardName(r.board),window.bountyWords.en.split('|')[28+order.indexOf(r.board)],name,objective,
      r.title,r.type,r.ally,missionName(r.mission,'en'),taskName(r.task,'en'),tierName(r.tier),pathName(r.path)].join(' '));
    return {...r,kind:type,name,objective,search,taskKey:taskKey(r.task)};
  }
  const filters=()=>({board:$('Board').value,path:$('Path').value,tier:$('Tier').value,
    mission:$('Mission').value,task:$('Task').value,search:$('Search').value.trim()});
  const signature=r=>['board','path','tier','mission','task','search'].map(k=>r[k]||'').join('\u0000');
  const index=r=>saved.findIndex(f=>signature(f)===signature(r));
  function toggle(r){
    const i=index(r);
    if(i<0)saved.push(r);else saved.splice(i,1);
    write('',saved);render();
  }
  function configure(rule=filters()){
    const within=b=>!rule.board||rule.board===b;
    const choices=new Map(),objectives=new Map(),tiers=new Set();
    for(const [id,[b,,type]] of Object.entries(nodes))if(within(b)){
      choices.set(id,missionName(id));
      choices.set('type:'+labels.en[type],title(labels[lang][type]));
    }
    for(const [id,[b]] of Object.entries(missions))if(within(b))choices.set(id,missionName(id));
    for(const [id,[b]] of Object.entries(tasks))if(within(b))objectives.set(taskKey(id),taskName(id));
    if(within('d'))for(const letter of 'ABC')choices.set('vault'+letter,w[24]+' '+letter);
    if(!rule.board||order.indexOf(rule.board)>=6){
      tiers.add('daily');
      for(const type of new Set(dailyTypes.values()))if(type)choices.set('type:'+type,missionName('type:'+type));
    }
    if(!rule.board||order.indexOf(rule.board)<6){
      const max=within('h')?7:['e','v','d'].includes(rule.board)?6:5;
      for(let i=1;i<=max;i++)tiers.add(String(i));
      if(within('e')||within('v'))tiers.add('N');
      if(within('d'))for(const t of ['V1','V2','V3'])tiers.add(t);
    }
    for(const r of rows)if(within(r.board)){
      choices.set(r.mission,r.name);
      if(r.task)objectives.set(r.taskKey,r.objective);
      tiers.add(r.tier);
    }
    for(const r of saved)if(!rule.board||r.board===rule.board){
      if(r.mission&&!choices.has(r.mission))choices.set(r.mission,missionName(r.mission));
      if(r.task&&!objectives.has(r.task))objectives.set(r.task,taskName(r.task));
    }
    const sorted=m=>[...m].sort((a,b)=>a[1].localeCompare(b[1],lang));
    options={Board:order.map(b=>[b,boardName(b)]),Path:['base','steel'].map(p=>[p,pathName(p)]),
      Tier:[...tiers].map(t=>[t,tierName(t)]),Mission:sorted(choices),Task:sorted(objectives)};
    for(const id of fields){
      const select=$(id),value=rule[id.toLowerCase()]||'';
      select.replaceChildren(new Option(w[8],''),...options[id].map(([v,s])=>new Option(s,v)));
      select.value=value;if(select.selectedIndex<0)select.value='';
      select.disabled=!options[id].length;
    }
    $('Search').value=rule.search||'';
  }
  function describe(f){
    return [f.board&&boardName(f.board),f.path&&pathName(f.path),f.tier&&tierName(f.tier),
      f.mission&&missionName(f.mission),f.task&&taskName(f.task),f.search].filter(Boolean).join(' · ');
  }
  function render(){
    const filter=filters(),only=$('Only').checked,host=$('Boards'),fav=$('Saved');
    host.replaceChildren();fav.replaceChildren();
    $('Save').disabled=!describe(filter)||index(filter)>=0;
    for(const f of saved){
      const label=describe(f),count=rows.filter(r=>match(r,f)).length;
      const chip=create('div'),apply=click('★ '+label+' ('+count+')',label,()=>{configure(f);render()});
      if(count)apply.className='bt-live';
      chip.append(apply,click('×',w[15]+' · '+label,()=>toggle(f)));fav.append(chip);
    }
    let count=0;
    for(const board of order){
      const group=rows.filter(r=>r.board===board&&match(r,filter));
      const section=create('section'),head=create('div'),time=create('time');
      head.className='bt-line';head.append(create('h2',boardName(board)),time);section.append(head);
      for(const r of group){
        const liked=saved.some(f=>(!filter.path||!f.path||filter.path===f.path)&&match(r,f));
        if(only&&!liked)continue;
        const rule={board,path:r.path==='both'?filter.path:r.path,tier:r.tier,mission:r.mission,task:r.taskKey};
        const exact=index(rule)>=0,card=create('article'),content=create('div');
        const star=click(exact?'★':'☆',(exact?w[15]:w[12])+' · '+r.name+' · '+tierName(r.tier),()=>toggle(rule));
        star.setAttribute('aria-pressed',String(exact));
        if(liked)card.className='bt-match';
        content.append(create('small',[tierName(r.tier),pathName(filter.path||r.path),r.levels,r.ally].filter(Boolean).join(' · ')),create('strong',r.name));
        if(r.objective)content.append(create('span',r.objective));
        card.append(content,star);section.append(card);count++;time.dataset.end=r.end;
      }
      if(section.childElementCount>1)host.append(section);
    }
    $('Count').textContent=count+' / '+rows.length;
    if(!count)host.append(create('p',busy?w[16]:rows.length?w[17]:w[27]));
    const stamp=Math.max(...feeds.map(x=>x.stamp));
    const status=busy?w[16]:[failed?w[18]:'',cached&&rows.length?w[19]:'',stamp&&rows.length?w[25]+' '+window.codexTime.format(stamp,{hour:'numeric',minute:'2-digit'},lang):''].filter(Boolean).join(' · ');
    $('Status').textContent=status;$('Refresh').disabled=busy;clocks();
  }
  function clocks(){
    for(const el of $('Boards').querySelectorAll('time')){
      const s=Math.max(0,Math.ceil((Number(el.dataset.end)-Date.now())/1000));
      el.textContent=[Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(v=>String(v).padStart(2,'0')).join(':');
    }
  }
  function rebuild(){
    rows=feeds.flatMap(f=>f.rows).filter(r=>r.end>Date.now()).map(decorate);
    configure();render();
  }
  async function refresh(){
    if(busy||!active())return;
    busy=true;render();
    const results=await Promise.allSettled(sources.map(async([url,parse],i)=>{
      const controller=new AbortController(),stop=setTimeout(()=>controller.abort(),12000);
      try{
        const reply=await fetch(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal});
        if(!reply.ok)throw Error();
        const incoming=parse(await reply.json(),Date.now());
        if(!incoming.length)throw Error();
        feeds[i]={stamp:Date.now(),rows:incoming};write('-'+i,feeds[i]);
      }finally{clearTimeout(stop)}
    }));
    busy=false;cached=results.some(x=>x.status==='rejected');
    failed=cached||order.some(b=>!feeds.some(f=>f.rows.some(r=>r.board===b&&r.end>Date.now())));
    next=Date.now()+(failed?60000:300000);rebuild();
  }
  function translate(){
    lang=window.codexResolvedLanguage?.()||'en';if(!labels[lang])lang='en';
    w=window.bountyWords[lang].split('|');
    const types=window.codexMissionTerms[lang].split('|');
    terms=new Map(window.codexMissionTerms.en.split('|').map((s,i)=>[s,types[i]]));
    for(const [id,i] of Object.entries({Title:0,Refresh:2,BoardLabel:3,PathLabel:4,TierLabel:5,MissionLabel:6,TaskLabel:7,Save:12,Reset:13,OnlyLabel:14,Hint:21,Info:22}))$(id).textContent=w[i];
    $('Search').placeholder=w[11];$('Search').setAttribute('aria-label',w[11]);rebuild();
  }
  function tick(){
    if(rows.some(r=>r.end<=Date.now())){next=0;rebuild()}
    else clocks();
    if(Date.now()>=next)void refresh();
  }
  function view(){
    clearInterval(timer);if(!active())return;
    tick();timer=setInterval(tick,1000);
  }
  $('Refresh').onclick=refresh;
  $('Board').onchange=()=>{configure(filters());render()};
  for(const name of [...fields.slice(1),'Only'])$(name).onchange=render;
  $('Search').oninput=render;
  $('Save').onclick=()=>toggle(filters());
  $('Reset').onclick=()=>{$('Only').checked=false;configure({});render()};
  document.addEventListener('calculator-view-change',view);
  document.addEventListener('visibilitychange',view);
  document.addEventListener('codex-language-changed',translate);
  document.addEventListener('codex-timezone-change',render);
  window.addEventListener('online',refresh);
  translate();view();
})();
