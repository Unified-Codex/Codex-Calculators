(()=>{
  const root=$('dashboardApp'),grid=$('dashGrid');
  const visible=()=>!document.hidden&&document.documentElement.dataset.calculatorView==='dashboard';
  const expanded=new Set(),feed=window.createDashboardFeed(queue),layout=window.createDashboardLayout(settingsChanged);
  const {state}=layout,day=86400000;
  let w,lang,timer,frame,boundary=0,notice='',columns=0;
  const relative=new Map();
  const date=ms=>window.codexTime.format(ms,{weekday:'short',hour:'numeric',minute:'2-digit'},lang);
  function el(tag,cls,text){
    const item=document.createElement(tag);
    if(cls)item.className='dash-'+cls;
    if(text!=null)item.textContent=text;
    return item;
  }
  function button(cls,text,fn,key){
    const b=el('button',cls,text);
    b.type='button';b.onclick=fn;b.dataset.focus=key;
    return b;
  }
  const details=window.createDashboardDetails({root,el,button,queue});
  function clock(end){
    const item=el('time');
    item.dataset.end=end;item.dateTime=new Date(end).toISOString();
    item.title=date(end);item.dir='ltr';
    boundary=Math.min(boundary,end);
    return item;
  }
  function tick(now){
    const pad=x=>String(x).padStart(2,'0');
    for(const t of root.querySelectorAll('time[data-end]')){
      const sec=Math.max(0,Math.ceil((Number(t.dataset.end)-now)/1000)),hours=Math.floor(sec/3600);
      const digits=(hours>=24?relative.get(lang).format(Math.floor(hours/24))+' ':'')+
        (hours?pad(hours%24)+':':'')+pad(Math.floor(sec/60)%60)+':'+pad(sec%60);
      if(t.textContent!==digits)t.textContent=digits;
      t.classList.toggle('soon',sec<=300);
    }
  }
  function link(tool,text,cls,key){
    const a=el('a',cls,text);
    a.href=window.codexToolURL(tool);
    a.dataset.dashboardTool=tool;a.dataset.focus=key;
    return a;
  }
  function netracellRow(row){
    const box=el('div','row'),steps=el('div','steps');
    const {count,max,increase,decrease}=row.runs;
    box.classList.toggle('complete',row.done);
    box.append(el('strong','name',row.title));
    steps.setAttribute('role','group');steps.setAttribute('aria-label',row.title);
    const change=(delta,label)=>{
      const control=button('step',delta===1?'+':'−',async()=>{
        notice=await window.codexWeeklies.adjustNetracells(delta)||'';
        queue();
      },'netracells-'+delta);
      control.setAttribute('aria-label',label+' '+row.title);
      control.disabled=delta===1?count>=max:count===0;
      return control;
    };
    const total=el('output','runs',count+' / '+max);total.dir='ltr';
    steps.append(change(-1,decrease),total,change(1,increase));
    box.append(steps);return box;
  }
  function line(row,id,i,now){
    if(row.runs)return netracellRow(row);
    const key=id+'-'+i;
    const box=row.task?el('label','row'):row.tool?link(row.tool,'','row',key):el(row.href?'a':'div','row');
    if(row.href){box.href=row.href;box.rel='noopener noreferrer';box.target='_blank';box.dataset.focus=key}
    if(row.star)box.append(el('span','star','★'));
    if(row.task){
      const input=el('input');
      input.type='checkbox';input.checked=row.done;input.dataset.focus='task-'+row.task;
      input.onchange=async()=>{notice=await window.codexWeeklies.toggle(row.task,input.checked)||'';queue()};
      box.classList.toggle('complete',row.done);
      box.append(input);
    }
    const body=el('div','body');
    body.append(el('strong','name',row.title||'—'));
    if(row.desc)body.append(el('span','desc',row.desc));
    if(row.modifiers)body.append(details.modifiers(row.modifiers,key,w));
    box.append(body);
    if(row.tag||row.end>now){
      const side=el('div','side');
      if(row.tag)side.append(el('span','tag',row.tag));
      if(row.end>now)side.append(clock(row.end));
      if(row.cycle)side.dataset.cycle=row.cycle;
      box.append(side);
    }
    return box;
  }
  function panel(id,card,now){
    const section=el('section','card'),head=el('div','head'),closed=state.closed.includes(id);
    section.dataset.panel=id;
    const title=el('h2');
    const fold=button('fold','',()=>layout.toggle('closed',id),id);
    fold.setAttribute('aria-expanded',String(!closed));
    fold.append(el('span','chevron'),el('span','title',card.title));
    if(card.tag)fold.append(el('span','count',card.tag));
    if(card.end>now)fold.append(clock(card.end));
    title.append(fold);head.append(title);
    if(card.tool){
      const go=link(card.tool,'↗','open',id+'-link');
      go.title=w.open+' · '+card.title;go.setAttribute('aria-label',go.title);head.append(go);
    }
    section.append(head);
    if(closed)return section;
    const select=value=>{expanded.delete(id);layout.select(id,value)};
    if(card.tabs){
      const tabs=el('div','tabs');
      for(const [value,text] of card.tabs){
        const tab=button('tab',text,()=>select(value),id+'-tab-'+value);
        tab.setAttribute('aria-pressed',String(value===card.selected));tabs.append(tab);
      }
      section.append(tabs);
    }
    if(card.options?.length){
      const menu=el('select','select');
      menu.dataset.focus=id+'-select';menu.setAttribute('aria-label',card.title);
      for(const [value,label] of card.options)menu.add(new Option(label,value));
      menu.value=card.selected;menu.onchange=()=>select(menu.value);section.append(menu);
    }
    if(card.days?.size){
      section.append(details.calendar(card,w,lang));
      return section;
    }
    if(card.summary){
      const summary=el('div','summary',card.summary);
      if(card.shard)summary.append(details.shard(card.shard,w));
      section.append(summary);
    }
    if(card.personal?.length){
      const area=el('div','summary');
      area.append(el('strong','name',w.personal),details.modifiers(card.personal,id+'-personal',w));
      section.append(area);
    }
    if(id==='weekly'&&notice){
      const alert=el('div','warning',notice);alert.setAttribute('role','alert');section.append(alert);
    }
    const limit=card.limit||5,more=expanded.has(id),rows=card.rows;
    if(!rows.length){
      const missing=card.unknown??!feed.state.time;
      section.append(el('div','empty',missing?(feed.state.busy?w.checking:w.unavailable):card.empty||w.none));
    }
    rows.slice(0,more?rows.length:limit).forEach((r,i)=>{
      if(card.tiers&&rows[i-1]?.tier!==r.tier){
        const heading=el('h3','tier',card.tiers[r.tier]);
        heading.dataset.tier=r.tier;
        section.append(heading);
      }
      section.append(line(r,id,i,now));
    });
    if(rows.length>limit){
      section.append(button('more',more?w.less:w.more+' (+'+(rows.length-limit)+')',()=>{
        if(more)expanded.delete(id);else expanded.add(id);
        queue();
      },id+'-more'));
    }
    return section;
  }
  // Move the real navigation button into the modal so it stays operable in the spotlight.
  const intro=$('dashIntro'),back=root.querySelector('.dash-top [data-calc-back]'),top=back.parentElement;
  function finishIntro(focus=false){
    if(!intro.contains(back))return;
    if(intro.open)intro.close();
    top.prepend(back);
    if(focus&&visible())back.focus({preventScroll:true});
  }
  function welcome(){
    const start=window.codexStart;
    if(!intro.open&&(!start.pending()||root.hasAttribute('aria-busy')))return;
    $('dashIntroTitle').textContent=w.introTitle;
    $('dashIntroMessage').textContent=w.introMessage;
    $('dashGotIt').textContent=w.gotIt;
    if(intro.open)return;
    intro.prepend(back);
    intro.showModal();
    // Do not put a second welcome overlay between the tour and the tools.
    window.rivenShowSharePromptOnce=false;
    start.seen();
  }
  $('dashGotIt').onclick=()=>finishIntro(true);
  intro.addEventListener('cancel',event=>{event.preventDefault();finishIntro(true)});
  window.codexPreferences.watch(window.codexStart.tour,value=>{
    if(value==='seen')window.codexStart.seen();
  });
  function status(){
    const info=$('dashStatus'),{busy}=feed.state,{time,cached,failed,active}=feed.status();
    info.hidden=!active;$('dashRefresh').hidden=!active;
    const value=busy?w.checking:time?(cached?w.saved:w.updated)+' · '+date(time):w.unavailable;
    info.textContent=value+(!busy&&failed?' · '+w.partial:'');
    info.classList.toggle('stale',!busy&&(cached||failed));
    $('dashRefresh').disabled=busy||!navigator.onLine;
  }
  function render(){
    frame=0;if(!visible())return;
    const now=Date.now(),daily=Math.floor(now/day)*day+day;
    boundary=now-now%60000+60000;
    lang=window.codexResolvedLanguage();w=window.dashboardWords[lang];
    if(!relative.has(lang))relative.set(lang,new Intl.NumberFormat(lang,{style:'unit',unit:'day',unitDisplay:'narrow'}));
    const {cards,weekEnd}=window.dashboardPanels(feed.state,lang,state.selection,now,state.hidden);
    layout.update(cards,w);
    $('dashTitle').textContent=w.title;
    $('dashRefresh').title=w.refresh;$('dashRefresh').setAttribute('aria-label',w.refresh);
    for(const [id,label] of Object.entries({Edit:w.edit,Done:w.done,Hint:w.hint,Reset:w.reset,DialogTitle:w.edit}))$('dash'+id).textContent=label;
    status();
    const resets=$('dashResets');resets.replaceChildren();
    for(const [label,end] of [[w.daily,daily],[w.week,weekEnd]]){
      const block=el('div');
      block.append(el('strong','',label),el('span','',date(end)),clock(end));resets.append(block);
    }
    const focus=grid.contains(document.activeElement)&&document.activeElement.dataset.focus;
    const order=state.order.filter(id=>!state.hidden.includes(id));
    columns=columnCount();
    const stacks=Array.from({length:Math.min(order.length,columns)},()=>el('div','stack'));
    order.forEach((id,i)=>stacks[i%stacks.length].append(panel(id,cards[id],now)));
    const effect=details.snapshot();
    grid.replaceChildren(...stacks);
    if(!order.length)grid.append(button('more',w.edit,()=>$('dashEdit').click(),'edit'));
    if(focus){
      const target=grid.querySelector('[data-focus="'+CSS.escape(focus)+'"]');
      (target?.disabled?target.closest('.dash-steps')?.querySelector('button:enabled'):target)?.focus({preventScroll:true});
    }
    details.restore(effect);
    welcome();
    tick(now);
  }
  function columnCount(){
    const width=grid.clientWidth/parseFloat(getComputedStyle(document.documentElement).fontSize);
    if(width>=135)return 5;
    if(width>=100)return 4;
    return width>=67.5?3:width>=44?2:1;
  }
  function queue(){
    if(visible()&&!frame)frame=requestAnimationFrame(render);
  }
  function settingsChanged(force=false){
    if(!visible())return;
    feed.selectFeeds(state);feed.refresh(force===true);queue();
  }
  function watch(event){
    clearInterval(timer);timer=null;
    if(!visible()){
      if(document.documentElement.dataset.calculatorView!=='dashboard')finishIntro();
      details.hide();feed.pause();notice='';
      if($('dashDialog').open)$('dashDialog').close();
      return;
    }
    feed.restoreMissions();feed.restoreBoards();settingsChanged(event?.type==='online');
    timer=setInterval(()=>{
      const now=Date.now();
      if(now>=boundary)queue();else tick(now);
      feed.refresh();
    },1000);
  }
  $('dashRefresh').onclick=()=>feed.refresh(true);
  new ResizeObserver(()=>{if(columns!==columnCount())queue()}).observe(grid);
  for(const event of ['visibilitychange','calculator-view-change'])document.addEventListener(event,watch);
  for(const event of ['codex-language-changed','codex-timezone-change'])document.addEventListener(event,queue);
  for(const event of ['online','offline','pageshow'])window.addEventListener(event,watch);
  // A locked edit can finish after this tab is back on the Dashboard. Native
  // storage events only reach other tabs. Listen for the local commit too.
  function watchEdit(key,refresh){
    window.codexPreferences.watch(key,refresh);
    window.addEventListener(key,refresh);
  }
  for(const name of ['arbitrations','fissure-favorites','bounties'])watchEdit('codex-'+name+'-v1',settingsChanged);
  for(const name of ['calcs-weekly-tracker','circuit-wishlist'])watchEdit('codex-'+name+'-v1',queue);
  for(const name of ['calcs-weekly-hidden','teshin-weekly-purchase'])window.codexPreferences.watch('codex-'+name+'-v1',queue);
  window.codexPreferences.watch('codex-arbitrations-v1-configs',queue);
  watchEdit('codex-bounties-v1-hidden',settingsChanged);
  watch();
})();
