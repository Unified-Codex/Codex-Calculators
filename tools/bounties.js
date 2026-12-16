(()=>{
  'use strict';
  const $=id=>document.getElementById('bt'+id);
  const {validRow,preferences,combine,order,world,missingWorld,mergeWorld,oracle,match,alertMatch,fold,field,cetus,permanent,priority,eligible}=window.bountyBoards;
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
    try{
      localStorage.setItem(key+suffix,JSON.stringify(value));
      if(!suffix||suffix==='-hidden'){
        window.dispatchEvent(new Event(key+suffix));
        window.codexPushControls.changed();
      }
      return true;
    }catch{if(!suffix||suffix==='-hidden'||suffix==='-audio')$('Notice').textContent=w[20];return false}
  };
  const hiddenIds=read('-hidden',[]);
  const hidden=new Set(order.filter(b=>Array.isArray(hiddenIds)&&hiddenIds.includes(b)));
  const create=(tag,s)=>{const e=document.createElement(tag);if(s!=null)e.textContent=s;return e};
  const click=(s,label,fn)=>{const b=create('button',s);b.type='button';b.title=label;b.setAttribute('aria-label',label);b.onclick=fn;return b};
  const alerts=window.createBountyAlerts($,read,write,key,view,
    r=>[boardName(r.board),tierName(r.tier),r.name,r.objective].filter(Boolean).join(' · '));
  const visible=()=>document.documentElement.dataset.calculatorView==='bounties'&&!document.hidden;
  const active=()=>visible()||(alerts.enabled()&&saved.some(f=>f.mission&&f.tier&&!hidden.has(f.board)));
  const expanded=new Set(),openRewards=new Map();
  let w,d,lang,payout,extra,legacyFavorite,rows=[],busy=false,expiredDuringRefresh=false,timer,next=0,failed=false,cached=true;
  const feeds=sources.map((_,i)=>{
    const a=read('-boards-'+i,null);
    if(a&&!Number.isFinite(a.stamp))return {rows:[],stamp:0};
    if(Array.isArray(a?.rows))for(const r of a.rows){
      if(r?.tier==='N'&&['e','v'].includes(r.origin))r.board=r.origin;
    }
    return Array.isArray(a?.rows)?{stamp:a.stamp,rows:a.rows.filter(validRow)}:{rows:[],stamp:0};
  });
  const initialized=feeds.map(()=>false);
  function restoreDashboard(){
    // The dashboard stores four independent observation times. Its world
    // timestamp cannot date Oracle objectives or field offers.
    const snapshot=window.codexPreferences.readJSON('codex-live-data-v1',{}),now=Date.now();
    for(let i=0;i<feeds.length;i++){
      const stamp=snapshot.boardTimes?.[i],rows=snapshot.boards?.[i];
      if(!Number.isFinite(stamp)||stamp<=feeds[i].stamp||stamp>now+60000||!Array.isArray(rows))continue;
      const current=rows.filter(r=>validRow(r)&&r.end>now);
      if(!current.length)continue;
      feeds[i]={stamp,rows:current};
      cached=true;
    }
  }
  let tau,boardName,tierName,pathName,title,missionName,taskName,taskKey,decorate;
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
    for(const rule of preferences(read('',[]))){
      if(boardOnly(rule))pins.add(rule.board);else saved.push(rule);
    }
  }
  readFavorites();
  window.codexPreferences.watch(key,()=>{readFavorites();render();view()});
  function readHidden(){
    const ids=read('-hidden',[]);
    hidden.clear();
    for(const b of order)if(Array.isArray(ids)&&ids.includes(b))hidden.add(b);
  }
  window.codexPreferences.watch(key+'-hidden',()=>{readHidden();configure();render();view()});
  const persist=()=>write('',[...saved,...Array.from(pins,board=>({board}))]);
  const index=r=>saved.findIndex(f=>signature(f)===signature(r));
  const visibleBoards=()=>order.filter(b=>!hidden.has(b));
  function editFavorites(apply){
    window.codexPreferences.edit(key,()=>{
      readFavorites();
      apply();
      persist();render();view();
    });
  }
  function togglePin(board){
    const remove=pins.has(board);
    editFavorites(()=>{if(remove)pins.delete(board);else pins.add(board)});
  }
  function hideBoard(board,hide){
    window.codexPreferences.edit(key+'-hidden',()=>{
      readHidden();
      if(hide)hidden.add(board);else hidden.delete(board);
      write('-hidden',[...hidden]);
      configure();render();view();
    });
  }
  function toggle(r){
    if(legacyFavorite===r)legacyFavorite=null;
    const remove=index(r)>=0;
    editFavorites(()=>{
      const i=index(r);
      if(remove&&i>=0)saved.splice(i,1);
      if(!remove&&i<0)saved.push(r);
    });
  }
  function catalogJobs(offer){
    for(const [id,[b]] of Object.entries(missions)){
      if(id.startsWith('N:')){offer(id,b,'N');continue}
      if(id.includes('Endless')){offer(id,b,'3');continue}
      for(const t of ['1','2','3','4','5','6','field']){
        if(b==='d'&&t==='3')continue;
        offer(id,b,t);
      }
    }
    for(const [id,[b,,t]] of Object.entries(extra))offer(id,b,t);
    for(const [i,letter] of [...'BAC'].entries()){
      offer('vault'+letter,'d','V'+(i+1));
      offer('arcana'+letter,'d','A'+(i+1));
    }
  }
  // Honor the same mission, tier and objective combinations as the picker.
  // A currently observed Oracle row can precede a catalog update.
  function supportedFavorite(f){
    if(boardOnly(f))return true;
    if(f.board==='t'||f.mission.startsWith('tau:'))return false;
    if(!f.tier&&!f.task&&!f.mission)return true;
    const fits=b=>!f.board||f.board===b;
    const accepts=(id,b,t)=>fits(b)&&(!f.tier||f.tier===t)&&(!f.mission||f.mission===id);
    if(rows.some(r=>(accepts(r.mission,r.board,r.tier)||r.kind&&accepts(r.kind,r.board,r.tier))&&
      (!f.task||f.task===r.taskKey)))return true;
    for(const [id,[b,,type]] of Object.entries(nodes)){
      if(!fits(b)||f.mission&&f.mission!==id&&f.mission!=='type:'+labels.en[type])continue;
      if(eligible(id,f.tier).some(task=>!f.task||taskKey(task)===f.task))return true;
    }
    if(f.task)return false;
    // World-state jobs with no public catalog ID use a board-specific title.
    if(f.mission.startsWith('@'))return f.mission.length>1&&['e','v','d'].includes(f.board)&&
      (!f.tier||/^[1-6N]$/.test(f.tier));
    let found=false;
    catalogJobs((id,b,t)=>{if(accepts(id,b,t))found=true});
    return found;
  }
  const groupFields=['board','path','tier','mission','task','search'];
  const project=f=>Object.fromEntries(groupFields.map(k=>[k,f[k]??'']));
  function cleanFavorite(item){
    if(!item||Array.isArray(item)||typeof item!=='object'||Object.keys(item).length!==groupFields.length||
      !groupFields.every(k=>Object.hasOwn(item,k)&&typeof item[k]==='string'&&item[k].length<=160&&
        item[k]===item[k].trim()&&!/[\x00-\x1f\x7f-\x9f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]/.test(item[k])&&
        !(k==='search'?/<(?!\s|\d|$)/:/[<>]/).test(item[k])))return null;
    const [rule]=preferences([project(item)]);
    if(!rule||!Object.values(rule).some(Boolean)||!['','base','steel','both'].includes(rule.path)||
      rule.tier&&!/^(?:[1-7]|[AV][1-3]|N|field|hunt|heist)$/.test(rule.tier))return null;
    rule.task=taskKey(rule.task);
    return supportedFavorite(rule)?rule:null;
  }
  function parseFavorites(list){
    if(!Array.isArray(list)||!list.length||list.length>200||new TextEncoder().encode(JSON.stringify(list)).length>48000)
      throw Error('Invalid bounty group');
    const unique=new Map();
    for(const item of list){
      const rule=cleanFavorite(item);
      if(!rule||unique.has(signature(rule)))throw Error('Invalid bounty favorite');
      unique.set(signature(rule),rule);
    }
    return [...unique.values()];
  }
  function groupFavorites(){
    const unique=new Map();
    for(const f of preferences(read('',[]))){
      const rule=cleanFavorite(project(f));
      if(rule)unique.set(signature(rule),rule);
    }
    return [...unique.values()];
  }
  function addFavorites(list){
    const incoming=parseFavorites(list);
    return new Promise(resolve=>{
      // Read again under the normal favorite lock. Leave board visibility,
      // audio, and any unrelated preferences on the recipient's device alone.
      const result=window.codexPreferences.edit(key,()=>{
        try{
          const latest=JSON.parse(localStorage.getItem(key)??'[]');
          if(!Array.isArray(latest))return resolve(false);
          const known=new Set(preferences(latest).map(f=>signature({...f,task:taskKey(f.task||'')})));
          const additions=incoming.filter(f=>!known.has(signature(f))).map(f=>boardOnly(f)?{board:f.board}:f);
          if(additions.length&&!write('',[...latest,...additions]))return resolve(false);
          readFavorites();render();view();resolve(true);
        }catch{resolve(false)}
      });
      result?.catch(()=>resolve(false));
    });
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
    catalogJobs(offer);
    if(within('t'))for(const type of window.fornaxGuide.types){
      for(const t of ['1','2','3','4'])offer('tau:'+type,'t',t);
    }
    for(const r of rows)offer(r.mission,r.board,r.tier);
    if(rule.tier&&!tiers.has(rule.tier))return configure({...rule,tier:''});
    if(rule.board&&rule.mission?.startsWith('type:'))rule.mission=rule.mission.split('|')[0];
    // A one-node mission can have the same label as its category (Legacyte Harvest).
    // Keep the broad filter and translate existing node favorites for display only.
    for(const [b,items] of choices)for(const [id,label] of items){
      const node=nodes[id];
      if(!node)continue;
      const kind=kindId(b,node[2]);
      if(items.get(kind)!==label)continue;
      items.delete(id);
      if(rule.mission===id)rule.mission=kind;
    }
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
    const host=$('Boards'),sections=Array.from(host.children),style=getComputedStyle(host);
    const count=Math.min(sections.length,Number(style.getPropertyValue('--bt-capacity'))||1);
    host.classList.toggle('bt-stacked',count>1);
    if(count<=1)return;
    const tops=Array(count).fill(0),gap=parseFloat(style.rowGap);
    host.style.setProperty('--bt-columns',count);
    sections.forEach((section,i)=>section.style.setProperty('--bt-column',1+i%count));
    // Place all columns before measuring. Text wraps differently after a resize.
    const heights=sections.map(section=>section.getBoundingClientRect().height);
    sections.forEach((section,i)=>{
      const column=i%count;
      section.style.setProperty('--bt-offset',tops[column]+'px');
      tops[column]+=heights[i]+gap;
    });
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
    $('Count').textContent=window.codexLtrText(count+' / '+visible.length);
    if(!host.children.length)host.append(create('p',busy?w[16]:rows.length?w[17]:w[27]));
    if(stacks&&host.children.length>1){
      stacks.observe(host);
      for(const section of host.children)stacks.observe(section,{box:'border-box'});
    }
    status();
  }
  function status(){
    const stamp=Math.max(...feeds.map(x=>x.stamp));
    const missing=failed?missingWorld(feeds[0].rows).filter(b=>!hidden.has(b)):[];
    const status=busy?w[16]:[failed?w[18]:'',missing.length?w[5]+' 1–5 · '+missing.map(boardName).join(', '):'',
      cached&&rows.length?w[19]:'',stamp&&rows.length?w[25]+' '+window.codexTime.format(stamp,{hour:'numeric',minute:'2-digit'},lang):''].filter(Boolean).join(' · ');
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
    if(visible()){configure();render(before===signature(filters())?changed:null)}
  }
  // Check each provider independently. A field location or hunt cannot stand
  // in for the regular board. Keep unexpired slots from the same rotation.
  async function refresh(){
    if(busy||!active())return;
    busy=true;expiredDuringRefresh=false;status();
    const changed=new Set();
    const backup=window.codexBackupRequest();
    const results=await Promise.allSettled(sources.map(async([url,parse],i)=>{
      const controller=new AbortController(),stop=setTimeout(()=>controller.abort(),12000);
      const damaged=new Set();
      const recoverable=parse===world||parse===cetus;
      const source=parse===world?'boards':'cetus',field=source==='boards'?'boardTime':'cetusTime';
      const read=async()=>{
        const reply=await fetch(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal});
        if(!reply.ok)throw Error();
        return reply.json();
      };
      const coversBoard=other=>{
        const now=Date.now();
        if(window.codexRotationTime(other,field)<Math.max(feeds[i].stamp,now-60000))return false;
        const rows=parse(parse===world?other.syndicateMissions:other.cetusCycle,now);
        return rows.length&&rows.every(validRow)&&(parse===cetus||!missingWorld(rows,now).length);
      };
      let incoming=[],alternate;
      try{
        const result=recoverable?await window.codexRotationRead(source,controller,read,backup,coversBoard):{primary:await read()};
        alternate=result.other;
        if(!alternate)incoming=parse(result.primary,Date.now(),damaged);
        if(parse===world)incoming=incoming.filter(validRow);
      }catch(error){
        if(parse!==world&&parse!==cetus)throw error;
      }finally{clearTimeout(stop)}
      let stamp=Date.now();
      const needsBackup=parse===world?missingWorld(incoming,stamp).length:parse===cetus&&!incoming.length;
      if(recoverable&&!alternate)window.codexRotationResult(source,!needsBackup);
      if(needsBackup){
        // Both requests share one attempt, even if a slow primary fails after
        // the other request's fallback already failed.
        const other=alternate||await backup();
        const observed=window.codexRotationTime(other,field);
        if(observed){
          const now=Date.now(),older=observed<feeds[i].stamp;
          const saved=feeds[i].rows.filter(r=>r.end>now);
          if(!incoming.length)stamp=Math.max(saved.length?feeds[i].stamp:0,observed);
          if(parse===world){
            // An older snapshot can fill a gap, never replace a saved slot
            // or displace a newer rotation on the same board.
            const extra=world(other.syndicateMissions,now).filter(r=>validRow(r)&&(!older||
              !saved.some(p=>p.board===r.board&&((p.boardEnd??p.end)!==(r.boardEnd??r.end)||p.tier===r.tier))));
            incoming=mergeWorld(incoming,extra,now);
          }else if(!older||!saved.length)incoming=cetus(other.cetusCycle,now);
        }
      }
      const now=Date.now();
      if(!incoming.length||!incoming.every(validRow))throw Error('Invalid bounty data');
      const {rows,incomplete}=combine(parse,incoming,feeds[i].rows,now,damaged);
      for(const board of new Set([...rows,...feeds[i].rows].map(r=>r.board))){
        const content=list=>JSON.stringify(list.filter(r=>r.board===board));
        if(content(rows)!==content(feeds[i].rows))changed.add(board);
      }
      feeds[i]={stamp,rows};write('-boards-'+i,feeds[i]);
      return incomplete;
    }));
    busy=false;
    failed=results.some(x=>x.status==='rejected'||x.value);
    cached=feeds.some((f,i)=>f.rows.some(r=>r.end>Date.now()&&
      (results[i].status==='rejected'||r.retained)));
    // A job can roll over while another provider's response is pending.
    // Preserve the request made by tick() for the next available second.
    next=expiredDuringRefresh?0:Date.now()+(failed?60000:300000);
    if(changed.size)rebuild(changed);else status();
    alerts.observe(rows,r=>!r.retained&&initialized[r.source]&&results[r.source].status==='fulfilled'&&
      !hidden.has(r.board)&&saved.some(f=>alertMatch(r,f)),active(),
      r=>saved.some(f=>!f.search&&alertMatch(r,f)));
    results.forEach((result,i)=>{if(result.status==='fulfilled')initialized[i]=true});
  }
  function translate(){
    lang=window.codexResolvedLanguage?.()||'en';if(!labels[lang])lang='en';
    ({tau,w,d,extra,boardName,tierName,pathName,title,missionName,taskName,taskKey,decorate}=window.codexBountyLabels(lang));
    alerts.translate(lang);
    payout=window.bountyPayouts.display(d,w,lang);
    for(const [id,i] of Object.entries({Title:0,Refresh:2,BoardLabel:3,TierLabel:5,MissionLabel:6,TaskLabel:7,Save:12,Reset:13,OnlyLabel:14,Hint:21,Info:22}))$(id).textContent=w[i];
    $('Search').placeholder=w[11];$('Search').setAttribute('aria-label',w[11]);rebuild();
  }
  function tick(){
    alerts.flush();
    if(feeds.some(f=>f.rows.some(r=>r.end<=Date.now()))){
      for(const f of feeds)f.rows=f.rows.filter(r=>r.end>Date.now());
      if(busy)expiredDuringRefresh=true;
      next=0;rebuild();
    }
    else if(visible())clocks();
    if(Date.now()>=next)void refresh();
  }
  let showing=false;
  function view(){
    clearInterval(timer);
    const entering=visible()&&!showing;
    showing=visible();
    if(!active())return;
    if(entering){restoreDashboard();rebuild()}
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
  // The isolated account frame cannot access service workers, even with optional chaining.
  let rewardBuild;
  function updateRewards(build){
    if(typeof build!=='string'||!/^[a-f0-9]{24}$/.test(build)||build===rewardBuild)return;
    rewardBuild=build;
    const script=document.createElement('script');
    script.async=false;
    script.src='./data/bounty-rewards.js?v='+window.CODEX_VERSION+'&catalog='+build;
    script.onload=()=>{script.remove();rebuild()};
    script.onerror=()=>{script.remove();if(build===rewardBuild)rewardBuild=null};
    document.head.append(script);
  }
  if(window.codexMemory){
    window.addEventListener('codex-rewards-ready',()=>updateRewards(window.codexRewardBuild));
    updateRewards(window.codexRewardBuild);
  }else navigator.serviceWorker?.addEventListener('message',({data})=>{
    if(data?.type==='REWARDS_READY'&&data.version===window.CODEX_VERSION)updateRewards(data.build);
  });
  translate();
  window.createFavoriteGroups({
    kind:'bounties',host:$('Groups'),items:groupFavorites,parse:parseFavorites,key:signature,add:addFavorites,
    describe:f=>boardOnly(f)?window.bountyGroupLabels[lang][0]+' · '+boardName(f.board):describe(f)
  });
  view();
})();
