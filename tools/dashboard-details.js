// Calendar and Archimedea controls share the dashboard's focus restoration and feed clock.
window.createDashboardDetails=({root,el,button,queue})=>{
  const paths={
    todo:'M8 5H5v16h14V5h-3 M9 3h6v4H9z M8 14l3 3 5-6',
    prize:'M3 9h18v4H3z M5 13v8h14v-8 M12 9v12 M12 9C1 9 6-3 12 9C18-3 23 9 12 9Z',
    override:'M14 2 5 14h6l-1 8 9-13h-6z',
    birthday:'M4 21v-9h16v9z M4 16q2 3 4 0t4 0 4 0 4 0 M8 12V8m4 4V8m4 4V8 M8 5V4m4 1V3m4 2V4'
  };
  function icon(key){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    const path=document.createElementNS(svg.namespaceURI,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    svg.classList.add('dash-symbol');path.setAttribute('d',paths[key]);svg.append(path);
    return svg;
  }
  function shard(color,w){
    const label=el('span','shard');
    const art=el('span','shard-art');art.setAttribute('aria-hidden','true');
    label.dataset.shard=color;label.append(art,w[color]);return label;
  }

  // Keep one tooltip outside the cards so long effects can cross a panel edge.
  const tip=el('div','effect');
  tip.id='dashEffect';tip.hidden=true;tip.setAttribute('role','tooltip');root.append(tip);
  let active,pinned=false,keyboard=false;
  document.addEventListener('keydown',event=>{if(event.key==='Tab')keyboard=true},true);
  document.addEventListener('pointerdown',()=>{keyboard=false},true);
  document.addEventListener('pointermove',event=>{
    if(!keyboard||(!event.movementX&&!event.movementY))return;
    keyboard=false;
    const hovered=event.target.closest?.('button[data-effect]');
    if(hovered&&root.contains(hovered)&&!pinned&&event.pointerType!=='touch')show(hovered);
  },true);
  function hide(){
    active?.removeAttribute('aria-describedby');
    tip.hidden=true;active=null;pinned=false;
  }
  function position(){
    if(!active)return;
    const r=active.getBoundingClientRect(),width=document.documentElement.clientWidth;
    if(!active.isConnected||r.bottom<=0||r.top>=innerHeight){hide();return}
    const x=Math.max(10,Math.min(width-tip.offsetWidth-10,r.left+(r.width-tip.offsetWidth)/2));
    const top=r.top-tip.offsetHeight-8;
    const y=top>=8?top:Math.max(8,Math.min(innerHeight-tip.offsetHeight-8,r.bottom+8));
    tip.style.left=Math.round(x)+'px';tip.style.top=Math.round(y)+'px';
  }
  function show(b,pin=false){
    hide();active=b;pinned=pin;
    tip.replaceChildren(el('strong','',b.dataset.kindLabel+' · '+b.textContent),el('span','',b.dataset.effect));
    tip.hidden=false;b.setAttribute('aria-describedby',tip.id);position();
  }
  // Replacing the grid blurs the old button. Preserve a tapped effect across a feed refresh.
  function snapshot(){return active&&{key:active.dataset.focus,name:active.textContent,pinned}}
  function restore(previous){
    if(keyboard&&!previous?.pinned){
      const focused=document.activeElement;
      if(root.contains(focused)&&focused.matches('button[data-effect]:focus-visible')){
        show(focused);return;
      }
    }
    if(!previous)return;
    const b=root.querySelector('[data-focus="'+CSS.escape(previous.key)+'"]');
    if(b&&b.textContent===previous.name&&(previous.pinned||b.matches(':focus-visible,:hover')))show(b,previous.pinned);
    else hide();
  }
  root.addEventListener('keydown',e=>{if(e.key==='Escape')hide()});
  document.addEventListener('pointerdown',e=>{if(active&&!active.contains(e.target)&&!tip.contains(e.target))hide()});
  window.addEventListener('scroll',position,{passive:true});
  window.addEventListener('resize',position);
  function modifiers(items,prefix,w){
    const group=el('div','mods');
    items.forEach(({name,kind,desc},i)=>{
      const b=button('mod',name,()=>active===b&&pinned?hide():show(b,true),prefix+'-mod-'+i);
      b.dataset.effect=desc;b.dataset.kindLabel=w[kind];b.dataset.kind=kind;
      b.setAttribute('aria-label',w[kind]+' · '+name);
      b.onpointerenter=e=>{if(e.pointerType!=='touch'&&!pinned&&!keyboard)show(b)};
      b.onpointerleave=()=>{if(active===b&&!pinned&&!keyboard&&!b.matches(':focus-visible'))hide()};
      b.onfocus=()=>{if(b.matches(':focus-visible'))show(b)};
      b.onblur=()=>{if(active===b)hide()};
      group.append(b);
    });
    return group;
  }

  let seasonEnd,selected;
  function calendar({days,end},w,lang){
    const first=days.keys().next().value,season=Math.floor(new Date(first).getUTCMonth()/3);
    if(seasonEnd!==end||!days.has(selected)){seasonEnd=end;selected=first}
    const month=new Date(selected).getUTCMonth();
    const fmt=opts=>new Intl.DateTimeFormat(lang,{calendar:'gregory',timeZone:'UTC',...opts});
    const monthName=fmt({month:'short'}),full=fmt({month:'long',day:'numeric'}),weekday=fmt({weekday:'short'});
    const monthStarts=[0,1,2].map(i=>Date.UTC(1999,season*3+i,1));
    const box=el('div','calendar'),months=el('div','months'),grid=el('div','dates'),legend=el('div','legend');
    months.append(el('strong','season',w[['winter','spring','summer','autumn'][season]]));
    for(const start of monthStarts){
      const index=new Date(start).getUTCMonth();
      const next=[...days.keys()].find(ms=>new Date(ms).getUTCMonth()===index);
      const b=button('month',monthName.format(start),()=>{
        if(index!==month&&next){selected=next;queue()}
      },'month-'+index);
      b.disabled=!next;b.setAttribute('aria-pressed',String(index===month));months.append(b);
    }
    for(const key of ['todo','prize','override','birthday']){
      const badge=el('span');badge.dataset.event=key;badge.append(icon(key),w[key]);legend.append(badge);
    }
    // Jan 3, 1999 was Sunday. Real-world timezone preferences must not shift the cells.
    for(let n=0;n<7;n++)grid.append(el('span','weekday',weekday.format(Date.UTC(1999,0,n+3))));
    const offset=new Date(Date.UTC(1999,month,1)).getUTCDay();
    const last=new Date(Date.UTC(1999,month+1,0)).getUTCDate();
    for(let i=0;i<offset;i++)grid.append(el('span'));
    for(let n=1;n<=last;n++){
      const ms=Date.UTC(1999,month,n),entries=days.get(ms);
      if(!entries){grid.append(el('span','quiet',n));continue}
      const cell=button('date','',()=>{selected=ms;queue()},'day-'+ms);
      const kinds=[...new Set(entries.map(e=>e.kind))];
      cell.dataset.event=kinds[0];cell.dataset.date=new Date(ms).toISOString().slice(0,10);
      cell.setAttribute('aria-label',full.format(ms)+' · '+kinds.map(k=>w[k]).join(' · '));
      cell.setAttribute('aria-pressed',String(ms===selected));
      cell.append(el('span','',n),icon(kinds[0]));grid.append(cell);
    }
    const detail=el('div','day-detail'),entries=days.get(selected);
    detail.setAttribute('aria-live','polite');
    detail.append(el('strong','date-label',full.format(selected)));
    for(const kind of new Set(entries.map(e=>e.kind))){
      const group=entries.filter(e=>e.kind===kind);
      const heading=el('div','day-kind');
      heading.dataset.event=kind;heading.append(icon(kind),w[kind]);
      if(group.length>1&&['prize','override'].includes(kind))heading.append(el('span','choice',w.choose));
      detail.append(heading);
      for(const entry of group){
        const row=el('div','option');row.append(el('strong','name',entry.title));
        if(entry.desc)row.append(el('span','desc',entry.desc));
        detail.append(row);
      }
    }
    box.append(months,grid,legend,detail);
    return box;
  }
  return {modifiers,calendar,shard,hide,snapshot,restore};
};
