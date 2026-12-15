// Order is read across columns. Only panel preferences live here, separate from tracker data.
window.createDashboardLayout=(paint)=>{
  const prefs=window.codexPreferences,key='codex-dashboard-v1';
  const ids=['cycles','fissures','arb','favorites','bounties','weekly','vendors','sortie','circuit','baro',
    'incursions','hunt','events','invasions','deep','news','nightwave','temporal','kine','calendar'];
  function restore(saved={}){
    const valid=list=>Array.isArray(list)?list.filter(id=>ids.includes(id)):[];
    const selection={};
    for(const id of ['fissures','arb','bounties'])if(typeof saved.selection?.[id]==='string')selection[id]=saved.selection[id];
    return {order:[...new Set([...valid(saved.order),...ids])],hidden:valid(saved.hidden),closed:valid(saved.closed),selection};
  }
  const state=restore(prefs.readJSON(key,{})),list=$('dashOrder'),dialog=$('dashDialog');
  let revision=0;
  function save(apply){
    // Keep controls responsive while serializing only this edit against the
    // latest layout. A slow write must not undo a later local interaction.
    const current=++revision;
    apply(state);
    paint();
    prefs.edit(key,()=>{
      const next=restore(prefs.readJSON(key,{}));
      apply(next);
      if(!prefs.writeJSON(key,next)||current!==revision||JSON.stringify(state)===JSON.stringify(next))return;
      Object.assign(state,next);
      if(dialog.open&&!drag)render();
      paint();
    });
  }
  function toggle(group,id){
    const include=!state[group].includes(id);
    save(next=>{
      const set=new Set(next[group]);
      if(include)set.add(id);else set.delete(id);
      next[group]=[...set];
    });
  }
  let cards,w,drag;
  function move(from,to){
    if(to<0||to>=state.order.length||from===to)return;
    state.order.splice(to,0,...state.order.splice(from,1));
    const row=list.children[from],target=list.children[to];
    if(from<to)target.after(row);else target.before(row);
    for(const [i,item] of [...list.children].entries()){
      item.querySelector('.dash-up').disabled=i===0;
      item.querySelector('.dash-down').disabled=i===state.order.length-1;
    }
    const order=state.order.slice();
    save(next=>{next.order=order});
  }
  function render(){
    list.replaceChildren();
    state.order.forEach((id,i)=>{
      const row=document.createElement('div'),label=document.createElement('label'),box=document.createElement('input');
      const name=cards[id].title;
      row.dataset.panel=id;
      const grip=document.createElement('span');
      grip.className='dash-grip';grip.textContent='⠿';grip.setAttribute('aria-hidden','true');
      box.type='checkbox';box.checked=!state.hidden.includes(id);
      box.onchange=()=>toggle('hidden',id);
      label.append(box,name);row.append(grip,label);
      for(const [dir,step,icon] of [['up',-1,'↑'],['down',1,'↓']]){
        const button=document.createElement('button');
        button.className='dash-'+dir;button.textContent=icon;
        button.setAttribute('aria-label',w[dir]+' '+name);
        button.disabled=!state.order[i+step];
        button.onclick=()=>{
          const from=state.order.indexOf(id);
          move(from,from+step);
          (button.disabled?row.querySelector('button:enabled'):button).focus();
        };
        row.append(button);
      }
      list.append(row);
    });
  }
  list.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary||!e.target.closest('.dash-grip'))return;
    const row=e.target.parentNode;
    list.setPointerCapture(e.pointerId);row.classList.add('moving');
    drag={row,pointer:e.pointerId};
  };
  list.onpointermove=e=>{
    if(drag?.pointer!==e.pointerId)return;
    const rect=list.getBoundingClientRect();
    if(e.clientY<rect.top+32)list.scrollTop-=16;
    if(e.clientY>rect.bottom-32)list.scrollTop+=16;
    const target=document.elementFromPoint(rect.left+rect.width/2,e.clientY)?.closest('#dashOrder [data-panel]');
    if(target)move(state.order.indexOf(drag.row.dataset.panel),state.order.indexOf(target.dataset.panel));
  };
  list.onlostpointercapture=()=>{drag?.row.classList.remove('moving');drag=null};
  $('dashEdit').onclick=()=>{render();dialog.showModal();list.scrollTop=0};
  $('dashDone').onclick=()=>dialog.close();
  $('dashReset').onclick=()=>{save(next=>Object.assign(next,restore()));render()};
  prefs.watch(key,()=>{
    Object.assign(state,restore(prefs.readJSON(key,{})));
    if(dialog.open)render();
    paint();
  });
  return {state,toggle,select(id,value){save(next=>{next.selection[id]=value})},
    update(next,words){
      const changed=w!==words;
      cards=next;w=words;
      if(changed&&dialog.open)render();
    }};
};
