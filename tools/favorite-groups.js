// Inbox groups are a library of snapshots. Only the separate "Add" action
// touches the tracker's favorites and its alert subscriptions.
'use strict';
window.createFavoriteGroups=({kind,host,items,parse,describe,key,add,views})=>{
  const storage='codex-favorite-groups-v1',prefs=window.codexPreferences;
  const read=()=>{
    const data=JSON.parse(localStorage.getItem(storage)??'[]');
    if(!Array.isArray(data))throw Error('Invalid groups');
    return data;
  };
  function write(data){
    const before=localStorage.getItem(storage);
    if(prefs.writeJSON(storage,data))return true;
    // The signed-in adapter marks a rejected setting as unsaved. Clear only
    // this rejection so other edits can still sync and the share can be retried.
    if(window.codexMemory&&localStorage.getItem(storage)===before)prefs.write(storage,before);
    return false;
  }
  const labels=()=>window.codexFavoriteGroupWords[window.codexResolvedLanguage?.()]||window.codexFavoriteGroupWords.en;
  const ltr=window.codexLtrText||String;
  const from=by=>labels().from.replace('@{name}',ltr('@'+by));
  function node(parent,tag,cls,text){
    const el=document.createElement(tag);
    el.className='fg-'+cls;
    if(text!==undefined)el.textContent=text;
    parent.append(el);
    return el;
  }
  function button(parent,cls,click){
    const el=node(parent,'button',cls);
    el.type='button';el.onclick=click;
    return el;
  }
  const open=button(host,'open',()=>show(null)),dialog=node(host,'dialog','dialog');
  open.setAttribute('aria-haspopup','dialog');
  const heading=node(dialog,'h2','heading'),select=node(dialog,'select','select'),author=node(dialog,'div','sender');
  heading.id=host.id+'Title';heading.dir='auto';
  dialog.setAttribute('aria-labelledby',heading.id);
  const field=node(dialog,'label','field'),caption=node(field,'span','caption'),name=node(field,'input','name');
  name.maxLength=40;name.autocomplete='off';name.dir='auto';
  const hint=node(dialog,'p','hint'),bar=node(dialog,'div','bar');
  const countLabel=node(bar,'span','selection'),count=node(bar,'strong','count');
  const all=button(bar,'all',()=>toggle(true)),none=button(bar,'none',()=>toggle(false));
  count.setAttribute('aria-live','polite');
  const list=node(dialog,'div','list'),links=node(dialog,'div','views');
  const status=node(dialog,'div','status'),actions=node(dialog,'div','actions');
  status.setAttribute('role','status');
  const close=button(actions,'close',()=>dialog.close());
  const send=button(actions,'send',sendSelection),accept=button(actions,'accept',acceptGroup);
  const apply=button(actions,'add',addSelection),remove=button(actions,'delete',()=>confirming(true));
  const cancel=button(actions,'cancel',()=>confirming(false)),confirm=button(actions,'confirm',deleteGroup);
  let group,review,busy=false,removing=false,rows=[];
  function refresh(){
    const w=labels(),shared=window.codexShareText;
    host.hidden=typeof window.codexSendShare!=='function';
    open.textContent=w.open;
    select.setAttribute('aria-label',w.saved);
    caption.textContent=w.name;name.placeholder=w.optional;
    all.textContent=w.all;none.textContent=w.none;
    close.textContent=shared('close');send.textContent=shared('send');accept.textContent=shared('accept');
    apply.textContent=w.add;confirm.textContent=remove.textContent=w.remove;cancel.textContent=w.cancel;
    if(dialog.open&&!busy)display();
  }
  function update(){
    // A locked check means the recipient owns the favorite. Only count
    // selectable rows towards a new transfer or addition.
    const available=rows.filter(r=>!r.box.disabled).length,n=chosen().length;
    countLabel.hidden=!group;
    countLabel.textContent=labels().newSelection;
    count.textContent=ltr(n+' / '+available);
    all.disabled=n===available;none.disabled=!n;
    send.disabled=apply.disabled=busy||!n||n>200;
    accept.disabled=busy;
    if(!busy)status.textContent=n>200?labels().limit:'';
  }
  function toggle(on){
    for(const {box} of rows)if(!box.disabled)box.checked=on;
    update();
  }
  function display(){
    const w=labels(),personal=!group;
    const own=items(),current=new Set(own.map(key));
    status.textContent='';list.replaceChildren();links.replaceChildren();rows=[];
    links.hidden=true;
    heading.textContent=group?.name||w[kind];
    heading.title=select.title=author.textContent=group?from(group.by):'';
    author.hidden=personal;
    select.hidden=!!review||removing||select.options.length<2;
    accept.hidden=!review;cancel.hidden=confirm.hidden=!removing;
    close.hidden=removing;
    remove.hidden=!group||!!review||removing;
    field.hidden=send.hidden=!personal;
    apply.hidden=remove.hidden;
    bar.hidden=!!review||removing;
    list.hidden=removing;
    if(removing){hint.textContent=w.confirm;return}
    hint.textContent=review?w.review:personal?(own.length?w.choose:w.empty):w.use;
    let values;
    try{values=personal?own:parse(group.items)}
    catch{status.textContent=w.unavailable;bar.hidden=apply.hidden=true;return}
    for(const item of values){
      const existing=!personal&&current.has(key(item));
      const line=node(list,review?'div':'label','row');
      if(!review){
        const box=node(line,'input','check');
        box.type='checkbox';box.disabled=existing;box.checked=true;
        box.onchange=update;
        rows.push({box,item});
      }
      node(line,'span','item',describe(item)).dir='auto';
      if(existing)node(line,'small','existing',w.already);
    }
    if(group&&!review&&rows.length&&rows.every(r=>r.box.disabled)){
      bar.hidden=apply.hidden=true;
      hint.textContent=ltr(rows.length+' / '+rows.length)+' · '+w.complete;
      for(const [label,show] of views?.(values)||[]){
        button(links,'view',()=>{dialog.close();show()}).textContent=w.view+' · '+label;
        links.hidden=false;
      }
    }
    update();
  }
  function show(incoming){
    if(dialog.open||busy)return false;
    group=review=incoming;removing=false;name.value='';
    select.replaceChildren(new Option(labels().mine,''));
    if(!review){
      try{
        for(const saved of read())if(saved.kind===kind){
          const option=new Option(saved.name,saved.id);
          option.title=from(saved.by);
          select.append(option);
        }
      }catch{prefs.warn();return false}
    }
    display();
    dialog.showModal();dialog.scrollTop=0;
    return true;
  }
  select.onchange=()=>{
    try{
      group=read().find(row=>row.kind===kind&&row.id===select.value)||null;
      if(!group)select.value='';
      display();
    }catch{status.textContent=labels().unavailable}
  };
  function confirming(on){
    removing=on;display();(on?cancel:remove).focus();
  }
  const chosen=()=>rows.filter(r=>r.box.checked&&!r.box.disabled).map(r=>r.item);
  function sendSelection(){
    try{
      const data=parse(chosen()),title=name.value.trim()||undefined;
      if(window.codexSendShare(kind,JSON.stringify(data),title)===false)throw Error();
      dialog.close();
    }catch{status.textContent=labels().invalid}
  }
  async function save(action){
    if(busy)return;
    busy=true;actions.inert=select.disabled=bar.inert=list.inert=links.inert=true;
    try{
      if(await action())dialog.close();
      else status.textContent=labels().error;
    }catch{status.textContent=labels().error}
    finally{busy=false;actions.inert=select.disabled=bar.inert=list.inert=links.inert=false}
  }
  dialog.oncancel=event=>{if(busy)event.preventDefault()};
  function acceptGroup(){
    const target=review;
    if(!target)return;
    save(async()=>{
      const written=await prefs.edit(storage,()=>{
        const data=read(),known=data.find(row=>row.id===target.id);
        if(known)return known.by===target.by&&known.kind===kind;
        const used=new Set(data.filter(row=>row.kind===kind).map(row=>row.name.toLowerCase()));
        used.add(labels().mine.toLowerCase());
        let name=target.name,n=2;
        while(used.has(name.toLowerCase())){
          const suffix=' '+n++;
          name=target.name.slice(0,40-suffix.length).replace(/[\ud800-\udbff]$/,'').trimEnd()+suffix;
        }
        return write([...data,{...target,name}]);
      });
      return written&&window.codexShareAccepted(target.id);
    });
  }
  const same=(a,b)=>a?.id===b.id&&a.kind===kind&&a.by===b.by&&a.name===b.name&&JSON.stringify(a.items)===JSON.stringify(b.items);
  function deleteGroup(){
    if(!removing||!group||review)return;
    const target=group;
    save(()=>prefs.edit(storage,()=>{
      const data=read(),index=data.findIndex(row=>same(row,target));
      if(index<0)return false;
      data.splice(index,1);
      return write(data);
    }));
  }
  function addSelection(){
    const selected=chosen();
    if(!group||review||removing||!selected.length)return;
    save(()=>read().some(row=>same(row,group))&&add(parse(selected)));
  }
  window.codexShareTypes[kind]=async(payload,by,id,title)=>{
    try{
      if(!/^[A-Za-z0-9_]{3,20}$/.test(by)||!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/.test(id)||
         typeof payload!=='string'||payload.length>48000||title!==undefined&&
         (typeof title!=='string'||!title.trim()||title!==title.trim()||title.length>40))return false;
      const values=parse(JSON.parse(payload));
      if(!Array.isArray(values)||!values.length||values.length>200)return false;
      return show({id,by,kind,name:title||by,items:values});
    }catch{return false}
  };
  document.addEventListener('codex-language-changed',refresh);
  refresh();
  return {refresh};
};
