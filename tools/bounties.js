(()=>{
  'use strict';
  const $=id=>document.getElementById('bt'+id);
  const {order,world,oracle,match,alertMatch,fold,field,cetus,permanent,priority,eligible}=window.bountyBoards;
  const {nodes,tasks,missions,labels}=window.bountyCatalog;
  const fields=['Board','Tier','Mission','Task'];
  const sources=[
    ['https://api.warframestat.us/pc/syndicateMissions',world],
    ['https://oracle.browse.wf/bounty-cycle',oracle],
    ['https://oracle.browse.wf/location-bounties',field],
    ['https://api.warframestat.us/pc/cetusCycle',cetus]
  ];
  const key='codex-bounties-v1',read=(suffix,fallback)=>{
    try{return JSON.parse(localStorage.getItem(key+suffix))??fallback}catch{return fallback}
  };
  const write=(suffix,value)=>{
    try{localStorage.setItem(key+suffix,JSON.stringify(value))}catch{if(!suffix||suffix==='-hidden'||suffix==='-audio')$('Notice').textContent=w[20]}
  };
  const hiddenIds=read('-hidden',[]);
  const hidden=new Set(order.filter(b=>Array.isArray(hiddenIds)&&hiddenIds.includes(b)));
  const create=(tag,s)=>{const e=document.createElement(tag);if(s!=null)e.textContent=s;return e};
  const click=(s,label,fn)=>{const b=create('button',s);b.type='button';b.title=label;b.setAttribute('aria-label',label);b.onclick=fn;return b};
  const alerts=window.createBountyAlerts($,read,write,key,view);
  const active=()=>document.documentElement.dataset.calculatorView==='bounties'&&(!document.hidden||alerts.armed()&&saved.some(f=>f.mission&&f.tier));
  const safeId=id=>typeof id==='string'&&!Object.hasOwn(Object.prototype,id);
  function validRow(r){
    if(!r||!order.includes(r.board)||!Number.isSafeInteger(r.end)||r.end>Date.now()+26*3600000)return false;
    if(r.clock===true)return true;
    if(![r.mission,r.tier,r.task].every(safeId)||!['base','steel','both'].includes(r.path))return false;
    if(['title','levels','ally','rotation','site'].some(k=>r[k]!=null&&typeof r[k]!=='string'))return false;
    if(['xp','stages'].some(k=>r[k]!=null&&!Number.isFinite(r[k])))return false;
    if(r.tier==='field')return Array.isArray(r.sites)&&r.sites.length>0&&r.sites.every(s=>typeof s==='string'&&/^(Tent[ABC]|Chamber[ABC]|Bounty\w+)$/.test(s));
    return !r.sites;
  }
  function preferences(){
  const stored=read('',[]),rules=Array.isArray(stored)?stored.filter(x=>x&&typeof x==='object'&&Object.values(x).every(v=>typeof v==='string')
    &&[x.mission??'',x.task??'',x.tier??''].every(safeId)
      &&(!x.board||order.includes(x.board))&&x.tier!=='daily'&&(!x.mission?.startsWith('@')||x.board)
    &&(!x.mission?.startsWith('type:')||Object.values(nodes).some(n=>'type:'+labels.en[n[2]]===x.mission))):[];
  // Older versions filed both planets' Narmer jobs under Cetus.
  for(const f of rules)if(f.board&&f.mission?.startsWith('N:')&&missions[f.mission])f.board=missions[f.mission][0];
  return rules;
  }
  const expanded=new Set(),openRewards=new Map();
  let w,d,lang,payout,extra,legacyFavorite,rows=[],busy=false,timer,next=0,failed=false,cached=true;
  const feeds=sources.map((_,i)=>{
    const a=read('-boards-'+i,null);
    if(a&&!Number.isFinite(a.stamp))return {rows:[],stamp:0};
    if(Array.isArray(a?.rows))for(const r of a.rows){
      if(r?.tier==='N'&&['e','v'].includes(r.origin))r.board=r.origin;
    }
    return Array.isArray(a?.rows)?{stamp:a.stamp,rows:a.rows.filter(validRow)}:{rows:[],stamp:0};
  });
  const initialized=feeds.map(()=>false);
  let tau;
  const boardName=b=>b==='t'?'Tau · Fornax':b==='n'?d[11]:w[28+order.indexOf(b)];
  const tierName=t=>({field:d[7],heist:d[9],hunt:d[10],N:'Narmer'})[t]||
    (t.startsWith('V')?w[24]+' '+t.slice(1):t.startsWith('A')?'Arcana '+t.slice(1):w[5]+' '+t);
  const pathName=p=>p==='both'?w[9]+' / '+w[10]:w[p==='steel'?10:9];
  const title=(s,locale=lang)=>locale==='en'?s.toLowerCase().replace(/(^|[\s(:-])([a-z]+)/g,(_,a,b)=>a+(a===' '&&/^(and|the|of|for|to)$/.test(b)?b:b[0].toUpperCase()+b.slice(1))):
    s.toUpperCase()===s?s.slice(0,1)+s.slice(1).toLowerCase():s;
  function missionName(id,locale=lang){
    if(id.startsWith('tau:'))return tau.mission(id);
    const text=labels[locale],node=nodes[id],job=missions[id];
    if(node){
      const name=text[node[1]],kind=title(text[node[2]],locale);
      return name===kind?name:name+' · '+kind;
    }
    if(job)return title(text[job[1]],locale);
    if(extra[id])return extra[id][1];
    if(id.startsWith('arcana'))return 'Arcana · '+d[23]+' '+id.slice(6);
    if(id.startsWith('vault'))return w[24]+' '+id.slice(5);
    if(id.startsWith('type:'))return title(text[labels.en.indexOf(id.slice(5))]||id.slice(5),locale);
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
    const kind=nodes[r.mission]?labels.en[nodes[r.mission][2]]:'';
    const type=kind?'type:'+kind:'';
    const name=missionName(r.mission);
    const location=(r.site||'').replace(/^Tent/,d[8]+' ').replace(/^Chamber/,d[23]+' ')
      .replace(/^Bounty/,'').replace(/([a-z])([A-Z])/g,'$1 $2');
    const objective=taskName(r.task);
    const search=fold([boardName(r.board),window.bountyWords.en.split('|')[28+order.indexOf(r.board)],name,objective,
      r.title,location,r.board==='d'?'Deimos Cambion Drift':'',r.board==='e'?'Plains of Eidolon':'',r.board==='v'?'Orb Vallis':'',
      r.ally,missionName(r.mission,'en'),taskName(r.task,'en'),tierName(r.tier),pathName(r.path)].join(' '));
    return {...r,kind:type,name,location,objective,search,taskKey:taskKey(r.task)};
  }
  // Scope repeated mission types to their group while keeping stored mission IDs stable.
  function filters(){
    const [mission,scope]=$('Mission').value.split('|');
    return {board:$('Board').value||scope||'',mission,path:legacyFavorite?.path||'',tier:$('Tier').value,
      task:$('Task').value,search:$('Search').value.trim()};
  }
  const menuState=()=>({...filters(),board:$('Board').value,mission:$('Mission').value});
  const signature=r=>['board','path','tier','mission','task','search'].map(k=>r[k]||'').join('\u0000');
  const boardOnly=r=>r.board&&signature(r)===signature({board:r.board});
  // Separate pins from matching rules. Read and write the existing format for returning players.
  const pins=new Set(),saved=[];
  function readFavorites(){
    pins.clear();saved.length=0;
    for(const rule of preferences()){
      if(boardOnly(rule))pins.add(rule.board);else saved.push(rule);
    }
  }
  readFavorites();
  window.codexPreferences.watch(key,()=>{readFavorites();render();view()});
  window.codexPreferences.watch(key+'-hidden',()=>{
    const ids=read('-hidden',[]);
    hidden.clear();
    for(const b of order)if(Array.isArray(ids)&&ids.includes(b))hidden.add(b);
    configure();render();
  });
  const persist=()=>write('',[...saved,...Array.from(pins,board=>({board}))]);
  const index=r=>saved.findIndex(f=>signature(f)===signature(r));
  const visibleBoards=()=>order.filter(b=>!hidden.has(b));
  function togglePin(board){
    if(pins.has(board))pins.delete(board);else pins.add(board);
    persist();render();
  }
  function hideBoard(board,hide){
    if(hide)hidden.add(board);else hidden.delete(board);
    write('-hidden',[...hidden]);
    configure();render();
  }
  function toggle(r){
    if(legacyFavorite===r)legacyFavorite=null;
    const i=index(r);
    if(i<0)saved.push(r);else saved.splice(i,1);
    persist();
    render();
  }
  function configure(rule=menuState()){
    if(hidden.has(rule.board)||hidden.has(rule.mission?.split('|')[1])){
      legacyFavorite=null;
      rule={search:rule.search};
    }else rule={...rule};
    const within=b=>!hidden.has(b)&&(!rule.board||rule.board===b);
    const boards=visibleBoards().filter(within);
    const groups=()=>new Map(boards.map(b=>[b,new Map()]));
    const choices=groups(),objectives=groups(),tiers=new Set();
    const accepts=t=>!rule.tier||rule.tier===t;
    const offer=(id,b,t)=>{
      if(!within(b))return;
      tiers.add(t);
      if(accepts(t))choices.get(b).set(id,missionName(id));
    };
    const kindId=(b,type)=>'type:'+labels.en[type]+(rule.board?'':'|'+b);
    for(const [id,[b,,type]] of Object.entries(nodes))if(within(b)){
      for(const t of new Set(Object.values(window.bountyRules[id]).join('')))tiers.add(t);
      const possible=eligible(id,rule.tier);
      if(!possible.length)continue;
      choices.get(b).set(id,missionName(id));
      choices.get(b).set(kindId(b,type),title(labels[lang][type]));
    }
    for(const [id,[b]] of Object.entries(missions)){
      if(id.startsWith('N:')){offer(id,b,'N');continue}
      if(id.includes('Endless')){offer(id,b,'3');continue}
      for(const t of ['1','2','3','4','5','6','field']){
        if(b==='d'&&t==='3')continue;
        offer(id,b,t);
      }
    }
    if(within('t'))for(const type of window.fornaxGuide.types){
      for(const t of ['1','2','3','4'])offer('tau:'+type,'t',t);
    }
    for(const [id,[b,,t]] of Object.entries(extra))offer(id,b,t);
    for(const [i,letter] of [...'BAC'].entries()){
      offer('vault'+letter,'d','V'+(i+1));
      offer('arcana'+letter,'d','A'+(i+1));
    }
    for(const r of rows)offer(r.mission,r.board,r.tier);
    if(rule.tier&&!tiers.has(rule.tier))return configure({...rule,tier:''});
    if(rule.board&&rule.mission?.startsWith('type:'))rule.mission=rule.mission.split('|')[0];
    const legacyType=!rule.board&&rule.mission?.startsWith('type:')&&!rule.mission.includes('|')&&
      boards.some(b=>choices.get(b).has(rule.mission+'|'+b));
    if(!legacyType&&!boards.some(b=>choices.get(b).has(rule.mission)))rule.mission='';
    const acceptsMission=(b,id,kind)=>!rule.mission||rule.mission===id||rule.mission===kind||
      rule.mission===kind+'|'+b;
    for(const [id,[b,,type]] of Object.entries(nodes)){
      if(!within(b)||!acceptsMission(b,id,'type:'+labels.en[type]))continue;
      for(const task of eligible(id,rule.tier))objectives.get(b).set(taskKey(task),taskName(task));
    }
    // A new live objective can appear before the next catalog refresh.
    for(const r of rows)if(r.task&&within(r.board)&&accepts(r.tier)&&
      acceptsMission(r.board,r.mission,r.kind))objectives.get(r.board).set(r.taskKey,r.objective);
    const sorted=m=>[...m].sort((a,b)=>a[1].localeCompare(b[1],lang));
    const sequence=['1','2','3','4','5','6','7','field','hunt','heist','V1','V2','V3','A1','A2','A3','N'];
    const sortedTiers=[...tiers].sort((a,b)=>sequence.indexOf(a)-sequence.indexOf(b));
    function grouped(map){
      const result=[];
      for(const [b,items] of map){
        if(!items.size)continue;
        const children=sorted(items).map(([v,s])=>new Option(s,v));
        if(rule.board)result.push(...children);
        else{
          const group=create('optgroup');group.label=boardName(b);
          group.append(...children);result.push(group);
        }
      }
      return result;
    }
    const options={Board:visibleBoards().map(b=>new Option(boardName(b),b)),
      Tier:sortedTiers.map(t=>new Option(tierName(t),t)),Mission:grouped(choices),Task:grouped(objectives)};
    if(legacyType)options.Mission.unshift(new Option(missionName(rule.mission),rule.mission));
    for(const id of fields){
      const select=$(id),value=rule[id.toLowerCase()]||'';
      select.replaceChildren(new Option(w[8],''),...options[id]);
      select.value=value;if(select.selectedIndex<0)select.value='';
      select.disabled=!options[id].length;
    }
    $('Search').value=rule.search||'';
  }
  function describe(f){
    return [f.board&&boardName(f.board),f.path&&pathName(f.path),f.tier&&tierName(f.tier),
      f.mission&&missionName(f.mission),f.task&&taskName(f.task),f.search].filter(Boolean).join(' · ');
  }
  // Keep board order stable while each column grows independently as rewards open.
  const stacks=typeof ResizeObserver==='function'&&new ResizeObserver(()=>{
    const host=$('Boards'),tops=[0,0],gap=parseFloat(getComputedStyle(host).rowGap);
    const heights=Array.from(host.children,el=>el.getBoundingClientRect().height);
    heights.forEach((height,i)=>{
      host.children[i].style.setProperty('--bt-offset',tops[i%2]+'px');
      tops[i%2]+=height+gap;
    });
    host.classList.add('bt-stacked');
  });
  function render(changed){
    const partial=changed instanceof Set;
    const filter=filters(),only=$('Only').checked,host=$('Boards'),fav=$('Saved');
    if(stacks)stacks.disconnect();
    host.classList.remove('bt-stacked');
    const keep=new Map();
    if(partial){
      for(const el of [...host.children]){
        if(!el.dataset.board||changed.has(el.dataset.board))el.remove();
        else keep.set(el.dataset.board,el);
      }
    }else host.replaceChildren();
    fav.replaceChildren();
    const [pin,unpin,hide,hiddenTitle,show]=window.bountyGroupLabels[lang];
    const visible=rows.filter(r=>!hidden.has(r.board));
    $('Hidden').hidden=!hidden.size;
    $('HiddenTitle').textContent=hiddenTitle+' ('+hidden.size+')';
    $('Restore').replaceChildren();
    for(const b of hidden){
      const label=show+' · '+boardName(b);
      const restore=click(label,label,()=>hideBoard(b,false));
      restore.dataset.board=b;$('Restore').append(restore);
    }
    $('Save').disabled=filter.board==='t'||filter.mission.startsWith('tau:')||!describe(filter)||!!boardOnly(filter)||index(filter)>=0;
    for(const f of saved){
      if(hidden.has(f.board))continue;
      const label=describe(f),count=visible.filter(r=>match(r,f)).length;
      const chip=create('div'),apply=click('★ '+label+' ('+count+')',label,()=>{
        legacyFavorite=f.path&&legacyFavorite!==f?f:null;
        configure(f);render();
      });
      if(f.path)apply.setAttribute('aria-pressed',String(legacyFavorite===f));
      if(count)apply.className='bt-live';
      chip.append(apply,click('×',w[15]+' · '+label,()=>toggle(f)));fav.append(chip);
    }
    const labelsByGroup=new Map([
      ['field',d[7]],['hunt',d[10]],['heist',d[9]],['V',w[24]],['A','Arcana'],['N','Narmer']
    ]);
    let count=0;
    const sequence=visibleBoards().sort((a,b)=>Number(pins.has(b))-Number(pins.has(a)));
    let position=0;
    for(const board of sequence){
      const group=visible.filter(r=>r.board===board&&match(r,filter));
      const prior=keep.get(board);
      if(prior){
        position++;count+=prior.querySelectorAll('article').length;
        continue;
      }
      const section=create('section'),head=create('div'),time=create('time');
      const isPinned=pins.has(board),actions=create('div'),name=boardName(board);
      const star=click(isPinned?'★':'☆',(isPinned?unpin:pin)+' · '+name,()=>togglePin(board));
      star.className='bt-pin';star.setAttribute('aria-pressed',String(isPinned));
      const hideButton=click(hide,hide+' · '+name,()=>hideBoard(board,true));
      hideButton.className='bt-hide';actions.className='bt-board-actions';
      actions.append(time,star,hideButton);
      section.dataset.board=board;section.classList.toggle('bt-pinned',isPinned);
      head.className='bt-line';head.append(create('h2',name),actions);section.append(head);
      let end=Infinity;
      const subgroups=new Map(),sites=new Map();
      function disclosure(id,label,className){
        const key=board+'-'+id,el=create('details');
        el.className=className;
        el.append(create('summary',label));
        el.open=expanded.has(key);
        el.ontoggle=()=>{
          if(!el.isConnected||expanded.has(key)===el.open)return;
          el.open?expanded.add(key):expanded.delete(key);
          if(board==='e'&&id==='field'){
            // Expand Cetus on a real parent toggle, preserving manual folds on redraw.
            for(const site of ['TentA','TentB','TentC']){
              const child=board+'-field-'+site;
              el.open?expanded.add(child):expanded.delete(child);
              const tent=sites.get(site);
              if(tent)tent.open=el.open;
            }
          }
        };
        return el;
      }
      function container({tier,site,location}){
        const id=tier.replace(/^([VA])\d+$/,'$1');
        if(!labelsByGroup.has(id))return section;
        if(!subgroups.has(id)){
          const sub=disclosure(id,labelsByGroup.get(id),'bt-subgroup');
          sub.dataset.tier=id;
          if(id==='field')sub.append(create('small',pathName('base')+' · '+d[17]));
          subgroups.set(id,sub);
        }
        if(!site)return subgroups.get(id);
        if(!sites.has(site)){
          const block=disclosure('field-'+site,location,'bt-location');
          block.dataset.site=site;
          sites.set(site,block);
        }
        return sites.get(site);
      }
      for(const r of group){
        const liked=saved.some(f=>match(r,f));
        if(only&&!liked)continue;
        const rule={board,tier:r.tier,mission:r.mission,task:r.taskKey};
        const existing=saved.find(f=>signature({...f,path:''})===signature(rule)&&match(r,f));
        const exact=!!existing,card=create('article'),content=create('div');
        const star=click(exact?'★':'☆',(exact?w[15]:w[12])+' · '+r.name+' · '+tierName(r.tier),()=>toggle(existing||rule));
        star.setAttribute('aria-pressed',String(exact));
        if(liked)card.className='bt-match';
        if(!r.site)content.append(create('small',[!labelsByGroup.has(r.tier)&&tierName(r.tier),r.path!=='both'&&pathName(r.path),r.levels,r.ally,r.fixed?d[18]:'',r.tier==='hunt'?d[27]:''].filter(Boolean).join(' · ')));
        content.append(create('strong',r.name));
        if(r.objective)content.append(create('span',r.objective));
        for(const s of payout.earnings(r).split('\n').filter(Boolean)){
          const line=create('div',s);line.className='bt-earn';content.append(line);
        }
        if(r.mission==='Exploiter')content.append(create('small','Lazulite Toroid · 12,000 Vox Solaris · Hildryn'));
        else if(r.tier!=='hunt')content.append(payout.details(r,rows,false,openRewards));
        card.append(content,star);container(r).append(card);count++;
        if(r.end&&r.tier!=='hunt')end=Math.min(end,r.end);
      }
      for(const site of [...sites.keys()].sort())subgroups.get('field').append(sites.get(site));
      for(const tier of labelsByGroup.keys())if(subgroups.has(tier))section.append(subgroups.get(tier));
      if(board==='t'&&!only){
        const clock=feeds[0].rows.find(r=>r.board==='t'&&r.clock&&r.end>Date.now());
        if(clock)end=clock.end;
        tau.draw({section,filter,disclosure,create,w,d});
      }
      if(board==='n'&&!only&&!filter.task&&(!filter.board||filter.board==='n')){
        const candidates=rows.filter(r=>r.board==='n'&&match(r,filter));
        if(candidates.length){
          const note=create('p',d[15]);note.className='bt-info';section.append(note);
          const ref=create('details');ref.append(create('summary',d[16]));
          for(const r of candidates)ref.append(create('b',r.name),create('small',payout.earnings(r,'steel')),payout.details(r,rows,true,openRewards));
          section.append(ref);
        }
      }
      if(end!==Infinity)time.dataset.end=end;
      else if(board!=='t'&&(board==='n'||group.every(r=>r.fixed)))time.textContent=d[18];
      if(section.childElementCount>1)host.insertBefore(section,host.children[position++]||null);
    }
    $('Count').textContent=count+' / '+visible.length;
    if(!host.children.length)host.append(create('p',busy?w[16]:rows.length?w[17]:w[27]));
    if(stacks&&host.children.length>1)for(const section of host.children)stacks.observe(section,{box:'border-box'});
    status();
  }
  function status(){
    const stamp=Math.max(...feeds.map(x=>x.stamp));
    const status=busy?w[16]:[failed?w[18]:'',cached&&rows.length?w[19]:'',stamp&&rows.length?w[25]+' '+window.codexTime.format(stamp,{hour:'numeric',minute:'2-digit'},lang):''].filter(Boolean).join(' · ');
    $('Status').textContent=status;$('Refresh').disabled=busy;clocks();
  }
  function clocks(){
    for(const el of $('Boards').querySelectorAll('time[data-end]')){
      const s=Math.max(0,Math.ceil((Number(el.dataset.end)-Date.now())/1000));
      el.textContent=[Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(v=>String(v).padStart(2,'0')).join(':');
    }
  }
  function rebuild(changed){
    const before=signature(filters());
    for(const [key,end] of openRewards){
      if(end&&end<=Date.now())openRewards.delete(key);
    }
    const current=feeds.flatMap((f,source)=>f.rows.map(r=>({...r,source}))).filter(r=>r.end>Date.now()&&!r.clock);
    const arcana=current.filter(r=>r.tier.startsWith('V')).map(r=>({...r,arcana:true,stages:undefined,mission:r.mission.replace('vault','arcana'),tier:r.tier.replace('V','A')}));
    // Each field location lists its own offers. Favorites and alerts still share the mission ID.
    rows=[...current,...arcana,...permanent].sort((a,b)=>priority(a)-priority(b))
      .flatMap(r=>r.tier==='field'&&r.sites?.length
        ?[...new Set(r.sites)].map(site=>({...r,site})):[r]).map(decorate);
    configure();render(before===signature(filters())?changed:null);
  }
  // Check each provider independently. A field location or hunt cannot stand
  // in for the regular board. Keep unexpired slots from the same rotation.
  function combine(parse,incoming,previous,now,damaged){
    const expected=parse===oracle?['z','c','h']:parse===cetus?['e']:['e','v','d'];
    const rows=incoming.slice();
    let incomplete=damaged.size>0;
    for(const board of expected){
      const fresh=incoming.filter(r=>r.board===board);
      if(!fresh.length)incomplete=true;
      for(const old of previous){
        if(old.board!==board||old.end<=now)continue;
        if(fresh.length){
          if(parse===cetus||!fresh.some(r=>r.end===old.end))continue;
          if(parse===field){
            // A partial site can confirm individual missions, but cannot cancel the rest.
            const sites=old.sites.filter(site=>!fresh.some(r=>r.sites.includes(site)&&
              (!damaged.has(board+'|'+site)||r.mission===old.mission)));
            if(sites.length){rows.push({...old,sites,retained:true});incomplete=true}
            continue;
          }
          if(fresh.some(r=>r.tier===old.tier))continue;
        }
        rows.push({...old,retained:true});incomplete=true;
      }
    }
    if(parse===world&&!rows.some(r=>r.board==='t')){
      const clock=previous.find(r=>r.board==='t'&&r.clock&&r.end>now);
      if(clock){rows.push({...clock,retained:true});incomplete=true}
    }
    return {rows,incomplete};
  }
  async function refresh(){
    if(busy||!active())return;
    busy=true;status();
    const changed=new Set();
    const results=await Promise.allSettled(sources.map(async([url,parse],i)=>{
      const controller=new AbortController(),stop=setTimeout(()=>controller.abort(),12000);
      try{
        const reply=await fetch(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal});
        if(!reply.ok)throw Error();
        const json=await reply.json(),now=Date.now();
        const damaged=new Set();
        const incoming=parse(json,now,damaged);
        if(!incoming.length||!incoming.every(validRow))throw Error('Invalid bounty data');
        const {rows,incomplete}=combine(parse,incoming,feeds[i].rows,now,damaged);
        for(const board of new Set([...rows,...feeds[i].rows].map(r=>r.board))){
          const content=list=>JSON.stringify(list.filter(r=>r.board===board));
          if(content(rows)!==content(feeds[i].rows))changed.add(board);
        }
        feeds[i]={stamp:now,rows};write('-boards-'+i,feeds[i]);
        return incomplete;
      }finally{clearTimeout(stop)}
    }));
    busy=false;
    failed=results.some(x=>x.status==='rejected'||x.value);
    cached=feeds.some((f,i)=>f.rows.some(r=>r.end>Date.now()&&
      (results[i].status==='rejected'||r.retained)));
    next=Date.now()+(failed?60000:300000);
    if(changed.size)rebuild(changed);else status();
    alerts.observe(rows,r=>!r.retained&&initialized[r.source]&&results[r.source].status==='fulfilled'&&
      !hidden.has(r.board)&&saved.some(f=>alertMatch(r,f)),active(),
      r=>saved.some(f=>!f.search&&alertMatch(r,f)));
    results.forEach((result,i)=>{if(result.status==='fulfilled')initialized[i]=true});
  }
  function translate(){
    lang=window.codexResolvedLanguage?.()||'en';if(!labels[lang])lang='en';
    tau=window.fornaxGuide.localize(lang);
    w=window.bountyWords[lang].split('|');
    alerts.translate(lang);
    d=window.bountyDetails[lang].split('|');w[22]=d[20];
    payout=window.bountyPayouts.display(d,w,lang);
    extra={Critter:['n',d[12],'1'],Corporate:['n',d[13],'2'],Garden:['n',d[14],'3'],
      Teralyst:['e','Teralyst','hunt'],Tridolon:['e','Teralyst · Gantulyst · Hydrolyst','hunt'],
      Exploiter:['v','Exploiter Orb','heist']};
    for(let i=1;i<=4;i++)extra['Profit'+i]=['v','Profit-Taker · '+d[26]+' '+i,'heist'];
    for(const [id,i] of Object.entries({Title:0,Refresh:2,BoardLabel:3,TierLabel:5,MissionLabel:6,TaskLabel:7,Save:12,Reset:13,OnlyLabel:14,Hint:21,Info:22}))$(id).textContent=w[i];
    $('Search').placeholder=w[11];$('Search').setAttribute('aria-label',w[11]);rebuild();
  }
  function tick(){
    if(feeds.some(f=>f.rows.some(r=>r.end<=Date.now()))){
      for(const f of feeds)f.rows=f.rows.filter(r=>r.end>Date.now());
      next=0;rebuild();
    }
    else clocks();
    if(Date.now()>=next)void refresh();
  }
  function view(){
    clearInterval(timer);if(!active())return;
    tick();timer=setInterval(tick,1000);
  }
  $('Refresh').onclick=refresh;
  for(const name of ['Board','Tier','Mission'])$(name).onchange=()=>{
    legacyFavorite=null;
    const state=menuState();
    if(name==='Board'&&!state.board)state.mission='';
    configure(state);render();
  };
  $('Only').onchange=render;
  $('Task').onchange=$('Search').oninput=()=>{legacyFavorite=null;render()};
  $('Save').onclick=()=>toggle(filters());
  $('Reset').onclick=()=>{legacyFavorite=null;$('Only').checked=false;configure({});render()};
  document.addEventListener('calculator-view-change',view);
  document.addEventListener('visibilitychange',view);
  document.addEventListener('codex-language-changed',translate);
  document.addEventListener('codex-timezone-change',render);
  window.addEventListener('online',refresh);
  // An already open tracker may outlive a same-version catalog deployment.
  navigator.serviceWorker?.addEventListener('message',({data})=>{
    if(data?.type!=='REWARDS_READY'||data.version!==window.CODEX_VERSION)return;
    const script=document.createElement('script');
    script.src='./data/bounty-rewards.js?v='+window.CODEX_VERSION+'&catalog='+encodeURIComponent(data.build);
    script.onload=()=>{script.remove();rebuild()};
    script.onerror=()=>script.remove();
    document.head.append(script);
  });
  translate();
})();
