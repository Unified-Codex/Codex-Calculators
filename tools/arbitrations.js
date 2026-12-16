(()=>{
'use strict';
const $=name=>document.getElementById('arb'+name);
const ltr=window.codexLtrText||String;
const {nodes}=window.arbitrationData,engine=window.arbitrationSchedule;
const {grades}=engine,key='codex-arbitrations-v1';
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}};
const strings=a=>Array.isArray(a)?a.filter(v=>typeof v==='string'):[];
const pairs=(a,valid)=>Array.isArray(a)?a.filter(v=>Array.isArray(v)&&v.length===2&&typeof v[0]==='string'&&valid(v[1])):[];
const clips=window.warframeCues?.ids||[];
const isTone=v=>['','void','sonar','orokin','surge'].includes(v)||clips.includes(v);
const prefs=read(key,{}),favorites=new Set(strings(prefs.favorites)),plan=new Set(strings(prefs.plan));
const paletteKey=key+'-palette';
const defaults={S:'#eab84f',A:'#57bf91',B:'#66aaff',C:'#b594ed',D:'#ed945f',F:'#e65a75'};
const savedPalette=read(paletteKey,{});
let colorMode=['row','grade','off'].includes(savedPalette.mode)?savedPalette.mode:'grade';
let colors={...defaults};
for(const g of Object.keys(defaults)){
  if(/^#[0-9a-f]{6}$/i.test(savedPalette.colors?.[g]))colors[g]=savedPalette.colors[g];
}
const overrides=Object.fromEntries(Object.entries(prefs.grades||{}).filter(([,g])=>grades.includes(g))),hidden=new Set(strings(prefs.hidden));
const tones=new Map(pairs(prefs.tones,isTone));
const toneFor=id=>tones.get(id)??sound;
const choices=()=>[['',words[11]],['void','Void'],['sonar','Railjack'],['orokin','Orokin'],['surge','Surge'],
  ...clips.map(id=>[id,window.warframeCues.label(id,lang)])];
const desktop=window.codexDesktop;
const audible=()=>[...favorites].some(toneFor);
const armed=()=>audible()||!!(favorites.size&&desktop.enabled('arbitrations'));
const audio=window.createFissureAudio(audible);
const previewAudio=(cue,volume=55)=>(audio.preview||audio.play)(cue,volume);
let cache,busy=false,error=false,clockTimer,renderHour,limit=48,words,lang,items,all=[],visible=[],timeFmt,dateFmt,compareFmt;
const configKey=key+'-configs';
const savedConfigs=read(configKey,{}),configs=engine.profiles(savedConfigs.entries);
let sharedEntries=savedConfigs.shared||{};
function syncEntries(config){
  sharedEntries=config.shared||{};
  configs.clear();
  for(const [id,list] of engine.profiles(config.entries))configs.set(id,list);
}
const selectedConfig=id=>id==='all'||configs.has(id)?id:'basic';
let active=selectedConfig(savedConfigs.active),draft='',copying=false;
const baseline=()=>engine.baseline(active,configs);
let selected=baseline();
// Share unsaved grade edits while each screen keeps its own view.
window.codexArbitrationGrades=()=>selected;
function heard(){try{const v=localStorage.getItem(key+'-heard')||'';return v.startsWith('"')?JSON.parse(v):v}catch{return ''}}
let sound=isTone(prefs.sound)?prefs.sound:'',lastAlert=heard(),renderFeed;
cache=engine.watch(next=>{
  cache=next;error=false;
  if(busy)return;
  if(inView())render();else if(armed())checkCurrent();
});
const now=()=>Math.floor(Date.now()/1000);
const inView=()=>document.documentElement.dataset.calculatorView==='arbitrations';
const el=(tag,text,klass)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(klass)e.className=klass;return e};
const on=(name,fn)=>$(name).addEventListener('change',fn);
const button=(text,title,fn,klass)=>{const e=el('button',text,klass);e.type='button';e.title=title;e.setAttribute('aria-label',title);e.onclick=fn;return e};
const opt=(name,values,value)=>{const box=$(name);box.replaceChildren(...values.map(([id,label])=>new Option(label,id)));box.value=String(value);if(box.selectedIndex<0)box.selectedIndex=0};
const filters=()=>({hidden:[...hidden],days:$('Days').value,quiet:$('Exclude').checked,from:$('From').value,until:$('Until').value,q:$('Search').value});

// Personal filters stay in their existing preference. The editor swaps to
// an isolated working copy only when the recipient selects a shared preset.
let personal,scope,lastCode,personalMatrix;
function currentFilter(){
  return {...filters(),view:$('View').value,grades:{...overrides}};
}
function displayFilter(data){
  hidden.clear();for(const id of strings(data.hidden))hidden.add(id);
  for(const id of Object.keys(overrides))delete overrides[id];
  for(const [id] of nodes)if(grades.includes(data.grades?.[id]))overrides[id]=data.grades[id];
  $('View').value=data.view||'all';
  $('Days').value=[1,3,7,30,60,90].includes(+data.days)?data.days:30;
  $('Search').value=data.q||'';$('From').value=data.from??'22:00';$('Until').value=data.until??'06:00';
  $('Exclude').checked=!!data.quiet;
  editor();
}
function profile(){
  const {view,...filter}=personal||currentFilter();
  return {favorites:[...favorites],plan:[...plan],tones:[...tones],sound,...filter,compare:$('Compare').value};
}
const filterPayload=(matrix=selected)=>engine.encodeFilter({...currentFilter(),selected:matrix,hidden,base:scope?.base});
function switchScope(config,id){
  const data=engine.shared(config,id);
  if(data&&!scope){
    personal=currentFilter();
    personalMatrix={id:active,selection:new Set(selected)};
  }
  scope=data;
  if(scope){
    displayFilter(scope);
    lastCode=filterPayload(engine.baseline(id,configs));
  }else if(personal){
    displayFilter(personal);
    personal=null;
  }
}
function choose(config,id){
  switchScope(config,id);
  active=id;
  selected=!scope&&personalMatrix?.id===active?personalMatrix.selection:baseline();
  if(!scope)personalMatrix=null;
}
const chunks=s=>s.match(/.{1,480}/g);
function saveSharedFilter(){
  const id=active,sourceId=sharedEntries[engine.shareKey(id)]?.id,code=filterPayload(baseline());
  if(lastCode===code)return;
  lastCode=code;
  window.codexPreferences.edit(configKey,()=>{
    const current=read(configKey,{}),entry=current.shared?.[engine.shareKey(id)];
    if(!entry||entry.id!==sourceId)return;
    entry.working=chunks(code);
    try{localStorage.setItem(configKey,JSON.stringify(current));window.dispatchEvent(new Event(key))}
    catch{lastCode='';window.codexPreferences.warn()}
  });
}
let previous,revision=0;
// Apply only this gesture's changes. A second tab can edit stars, plans or
// tones before its storage event reaches a tab that's still typing a search.
function reconcile(before,after,latest){
  const next={...after};
  for(const field of ['favorites','plan','hidden']){
    const old=new Set(before[field]),now=new Set(after[field]),merged=new Set(strings(latest[field]));
    for(const id of old)if(!now.has(id))merged.delete(id);
    for(const id of now)if(!old.has(id))merged.add(id);
    next[field]=[...merged];
  }
  function merge(old,now,merged){
    for(const id of old.keys())if(!now.has(id))merged.delete(id);
    for(const [id,value] of now)if(old.get(id)!==value)merged.set(id,value);
    return merged;
  }
  const ranks=data=>new Map(Object.entries(data.grades||{}).filter(([,g])=>grades.includes(g)));
  next.grades=Object.fromEntries(merge(ranks(before),ranks(after),ranks(latest)));
  next.tones=[...merge(new Map(before.tones),new Map(after.tones),new Map(pairs(latest.tones,isTone)))];
  for(const field of ['sound','days','quiet','from','until','q','compare']){
    if(before[field]===after[field]&&typeof latest[field]===typeof after[field])next[field]=latest[field];
  }
  return next;
}
function save(){
  if(scope)saveSharedFilter();
  const before=previous,after=profile();
  if(scope&&JSON.stringify(before)===JSON.stringify(after))return;
  const ticket=++revision;
  previous=after;
  window.codexPreferences.edit(key,()=>{
    const next=reconcile(before,after,read(key,{})),encoded=JSON.stringify(next);
    try{localStorage.setItem(key,encoded)}
    catch{window.codexPreferences.warn();return}
    // A guest can return to the Dashboard before the cross-tab lock is granted.
    // The writing window receives no storage event. Signal only the key here.
    window.dispatchEvent(new Event(key));
    window.codexPushControls.changed();
    if(ticket===revision&&(previous!==after||encoded!==JSON.stringify(after)))restoreProfile();
  });
}
const baseGrade=n=>scope?.base[n.id]||n.grade;
const rank=n=>overrides[n.id]||baseGrade(n);
const rankName=g=>g==='?'?words[35]:g;
const moment=t=>new Date(t*1000);
function formatters(){
  const zone=window.codexTime.zone(),date={weekday:'short',month:'short',day:'numeric'};
  const clock=window.codexTime.clockOptions({hour:'numeric',minute:'2-digit'});
  timeFmt=new Intl.DateTimeFormat(lang,{...clock,timeZone:zone});
  dateFmt=new Intl.DateTimeFormat(lang,{...date,timeZone:zone});
  compareFmt=$('Compare').value?new Intl.DateTimeFormat(lang,{...clock,weekday:'short',timeZone:$('Compare').value}):null;
  $('Zone').textContent=window.codexTime.city(zone)+(compareFmt?' / '+window.codexTime.city($('Compare').value):'');
}
function editor(){
  const n=items[+$('Node').value];if(!n)return;
  opt('Grade',[['',words[36]+' · '+rankName(baseGrade(n))],...grades.map(g=>[g,rankName(g)])],overrides[n.id]||'');
  $('Hidden').checked=hidden.has(n.id);
}
const reflectComparison=window.codexTime.bindComparison($('ZonePicker'),()=>{formatters();change()});
let comparisonReady=false;
function colorControls(){
  $('Colors').textContent=$('ColorTitle').textContent=words[60];
  $('ColorCancel').textContent=words[56];
  $('ColorSave').textContent=words[23];
  $('ColorReset').textContent=words[36];
  $('ColorMode').setAttribute('aria-label',words[60]);
  opt('ColorMode',[['row',words[61]],['grade',words[62]],['off',words[63]]],colorMode);
  $('Swatches').replaceChildren();
  for(const g of Object.keys(defaults)){
    const label=el('label',g),input=el('input');
    input.type='color';input.name=g;input.value=colors[g];
    label.append(input);$('Swatches').append(label);
  }
}
$('Colors').onclick=()=>{colorControls();$('ColorDialog').showModal()};
$('ColorCancel').onclick=()=>$('ColorDialog').close();
$('ColorReset').onclick=()=>{
  $('ColorMode').value='grade';
  for(const input of $('Swatches').querySelectorAll('input'))input.value=defaults[input.name];
};
window.codexFormAction($('ColorForm'),$('ColorSave'),null,()=>{
  colorMode=$('ColorMode').value;
  colors=Object.fromEntries(new FormData($('ColorForm')));
  $('ColorDialog').close();render();
  try{localStorage.setItem(paletteKey,JSON.stringify({mode:colorMode,colors}))}
  catch{$('Message').textContent=words[59]}
});
function configure(refresh=true){
  const c=filters(),compare=$('Compare').value;
  lang=window.codexResolvedLanguage?.()||'en';words=(window.arbitrationWords[lang]||window.arbitrationWords.en).split('|');
  items=engine.names(lang);
  for(const [id,i] of Object.entries({Title:0,Refresh:5,Targets:8,FavoriteLabel:9,AudioLabel:10,Test:12,AlertNote:13,Schedule:14,FiltersLabel:19,ExcludeLabel:25,HiddenLabel:26,CompareLabel:27,Reset:28,PlanAll:29,Clear:31,More:33,Forecast:2,Rankings:37,Credit:38}))$(id).textContent=words[i];
  for(const [id,i] of Object.entries({Search:15,Favorite:9,Audio:10,Days:16,View:14,From:39,Until:40,Node:44,Grade:43,CompareSearch:27,CompareToggle:27,CompareResults:27}))$(id).setAttribute('aria-label',words[i]);
  $('Search').placeholder=words[15];
  opt('Days',[1,3,7,30,60,90].map(d=>[d,d+' '+words[16]]),c.days||prefs.days||30);
  opt('View',[['all',words[17]],['fav','★ '+words[8]],['plan',words[18]]],$('View').value||'all');
  opt('Audio',choices(),sound);
  $('Favorite').placeholder=words[15];
  $('AudioLabel').textContent=words[10]+' · '+words[36];
  const sorted=[...items].sort((a,b)=>a.node.localeCompare(b.node,lang)).map(n=>[n.i,n.node+' · '+n.planet]);
  opt('Node',sorted,$('Node').value||sorted[0][0]);
  reflectComparison(comparisonReady?compare:prefs.compare||'',words[41],words[27]);
  comparisonReady=true;
  $('Test').disabled=!sound;editor();configOptions();colorControls();matrix();formatters();shareLabels();if(refresh&&inView())render();
}
function configOptions(){
  const options=[['basic',words[52]],['all',words[17]],...Array.from(configs.keys(),id=>[id,id.slice(2)])];
  if(draft)options.push(['draft',draft]);
  options.push(['create',words[53]]);
  opt('Config',options,active);
  for(const option of $('Config').options){
    const by=sharedEntries[engine.shareKey(option.value)]?.by;
    if(by)option.title=shareWords()[0]+' · '+ltr(by);
  }
  $('Config').setAttribute('aria-label',words[19]);
  $('NewConfig').textContent=words[55];$('SaveConfig').textContent=words[23];
  $('NameLabel').textContent=words[54];$('CancelName').textContent=words[56];
  $('ConfirmName').textContent=copying?words[23]:words[57];
  updateConfig();
}
function updateConfig(){
  $('ShowShared').hidden=!scope;
  $('DeleteConfig').hidden=!active.startsWith('c:')||!configs.has(active)||!$('NameForm').hidden;
  $('Sender').textContent=$('Config').title=$('Config').selectedOptions[0]?.title||'';
  const original=baseline(),dirty=original.size!==selected.size||[...selected].some(k=>!original.has(k));
  $('NewConfig').hidden=!!draft||!dirty||!$('NameForm').hidden;
  $('SaveConfig').hidden=!draft||!$('NameForm').hidden;
}
let configSequence=0;
function persistConfigs(id,entry,onSaved){
  const sequence=++configSequence,copy=entry&&scope?engine.shareKey(active):null;
  // Navigation can discard an outstanding Web Lock request. Flush only
  // pending changes on pagehide, in order, and never replay them on return.
  let pending=true;
  function commit(){
    if(!pending)return;
    pending=false;
    window.removeEventListener('pagehide',commit);
    // A preset switch changes only the active ID. Another tab may already
    // have added profiles whose storage events are still waiting.
    const current=read(configKey,{}),next=engine.profiles(current.entries);
    if(entry){
      if([...next.keys()].some(k=>k.toLowerCase()===id.toLowerCase())){
        $('ConfigError').textContent=words[58];return;
      }
      next.set(id,entry);
      if(copy&&current.shared?.[copy])current.shared[engine.shareKey(id)]={...current.shared[copy],namedShare:true};
    }else if(id.startsWith('c:')&&!next.has(id)){
      restoreConfigs();return;
    }
    const updated={...current,entries:[...next],active:id};
    try{localStorage.setItem(configKey,JSON.stringify(updated))}
    catch{$('ConfigError').textContent=words[59];return}
    syncEntries(updated);
    // A later selection wins while a different tab holds the lock.
    if(sequence===configSequence)onSaved?.();
    configOptions();
  }
  window.addEventListener('pagehide',commit,{once:true});
  window.codexPreferences.edit(configKey,commit);
}
function closeName(){
  $('NameForm').hidden=true;$('ConfigName').value='';$('ConfigError').textContent='';
  $('Config').value=active;updateConfig();
}
function askName(copy){
  copying=copy;$('NameForm').hidden=false;$('ConfigName').value='';$('ConfigError').textContent='';
  $('ConfirmName').textContent=copy?words[23]:words[57];updateConfig();$('ConfigName').focus();
}
function loadConfig(id){
  choose(read(configKey,{}),id);draft='';closeName();
  persistConfigs(id);configOptions();matrix();change();
}
function saveConfig(name){
  const id='c:'+name;
  persistConfigs(id,[...selected],()=>{
    active=id;draft='';closeName();$('Config').focus();
  });
}
on('Config',()=>{
  const id=$('Config').value;
  if(id==='create')askName(false);else loadConfig(id);
});
$('NewConfig').onclick=()=>askName(true);
$('CancelName').onclick=closeName;
$('NameForm').onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();closeName();$('Config').focus()}};
window.codexFormAction($('NameForm'),$('ConfirmName'),$('ConfigName'),()=>{
  const name=$('ConfigName').value.trim();
  if(!name){$('ConfigName').focus();return}
  if(Array.from($('Config').options).some(o=>o.text.trim().toLowerCase()===name.toLowerCase())){
    $('ConfigError').textContent=words[58];$('ConfigName').focus();return;
  }
  if(copying){saveConfig(name);return}
  configSequence++;
  switchScope({},'draft');personalMatrix=null;draft=name;active='draft';selected.clear();closeName();configOptions();matrix();change();
});
$('SaveConfig').onclick=()=>{if(draft)saveConfig(draft)};
const shareWords=()=>window.arbitrationShare[lang]||window.arbitrationShare.en;
function reviewFilter(data){
  const w=shareWords(),{choices,base,grades:custom,hidden,days,quiet,from,until,q,view}=data;
  const summary=[words[{all:17,fav:8,plan:18}[view]],days+' '+words[16]];
  if(quiet)summary.push(words[25]+' '+(from||'22:00')+'–'+(until||'06:00'));
  if(q)summary.push('“'+q+'”');
  $('Summary').textContent=summary.join(' · ');
  const rules=[];
  for(const id of new Set(nodes.map(n=>n[3]))){
    const list=grades.filter(g=>choices.has(id+':'+g));
    if(list.length)rules.push(window.arbitrationData.labels[lang]?.[id]||window.arbitrationData.labels.en[id],list.join(' '));
  }
  $('Criteria').textContent=rules.length?rules.join(' · '):words[17];
  const table=el('table'),head=table.createTHead().insertRow(),body=table.createTBody();
  for(const title of [words[44],w[1],w[2]])head.append(el('th',title));
  const order=n=>custom[n.id]?0:hidden.includes(n.id)?1:2;
  for(const n of [...items].sort((a,b)=>order(a)-order(b)||a.node.localeCompare(b.node,lang))){
    const row=body.insertRow();
    const title=el('th',n.node+' · '+n.planet);
    title.scope='row';title.append(el('small',n.type+(hidden.includes(n.id)?' · '+w[3]:'')));
    row.append(title,el('td',base[n.id]),el('td',custom[n.id]||'—',custom[n.id]?'ar-custom':''));
  }
  $('Ratings').replaceChildren(table);$('Ratings').scrollTop=0;
}
function parsePlan(payload){
  const list=JSON.parse(payload);
  if(!Array.isArray(list)||!list.length||list.length>10||new Set(list).size!==list.length||!list.every(slot=>{
    if(typeof slot!=='string'||!/^\d{10}-(?:SolNode|SettlementNode|ClanNode)\d{1,5}$/.test(slot))return false;
    const [t,id]=slot.split('-');
    return +t%3600===0&&nodes.some(n=>n[0]===id);
  }))throw Error('Invalid plan');
  return list;
}
function reviewPlan(slots){
  $('Summary').textContent='';$('Criteria').textContent='';
  $('Ratings').replaceChildren(...slots.map(key=>{
    const [time,id]=key.split('-'),n=items.find(n=>n.id===id),date=moment(+time);
    const row=el('div',n.node+' · '+n.planet+' · '+n.type,'ar-slot');
    row.append(el('small',dateFmt.format(date)+' · '+timeFmt.format(date)));
    return row;
  }));
}
const plansFor=c=>Array.isArray(c.friendPlans)?c.friendPlans.filter(p=>p&&typeof p.name==='string'&&Array.isArray(p.slots)):[];
let displayedPlans=[];
function planOptions(config){
  if(config)displayedPlans=plansFor(config);
  $('FriendPlans').hidden=!displayedPlans.length;
  opt('FriendPlan',displayedPlans.map(p=>[p.id,p.name+' · '+ltr(p.by)]),$('FriendPlan').value);
}
const deleteWords=()=>window.arbitrationDelete[lang]||window.arbitrationDelete.en;
let deletion;
function askDelete(plan){
  const id=plan?$('FriendPlan').value:active;
  const entry=plan?displayedPlans.find(p=>p.id===id):sharedEntries[engine.shareKey(id)];
  if(plan?!entry:!id.startsWith('c:')||!configs.has(id)||id!==$('Config').value)return;
  deletion={plan,id,source:entry?.id,choices:plan?null:configs.get(id)};
  $('DeleteTitle').textContent=deleteWords()[plan?2:1];
  $('DeleteName').textContent=plan?entry.name:id.slice(2);
  $('DeleteStatus').textContent='';
  $('ConfirmDelete').disabled=false;
  $('DeleteDialog').showModal();$('CancelDelete').focus();
}
$('DeleteConfig').onclick=()=>askDelete(false);
$('DeletePlan').onclick=()=>askDelete(true);
$('CancelDelete').onclick=()=>$('DeleteDialog').close();
$('DeleteDialog').onclose=()=>{if(!$('DeleteDialog').open)deletion=null};
$('ConfirmDelete').onclick=()=>{
  const target=deletion;
  if(!target||!$('DeleteDialog').open||$('ConfirmDelete').disabled)return;
  $('ConfirmDelete').disabled=true;
  window.codexPreferences.edit(configKey,()=>{
    if(target!==deletion||!$('DeleteDialog').open)return;
    const {id,plan,source,choices}=target,next=read(configKey,{});
    // Recheck the displayed copy under the same lock used by saves and
    // imports. Another tab may have reused the name for a different share.
    const same=plan?next.friendPlans?.some(p=>p?.id===id):
      next.shared?.[engine.shareKey(id)]?.id===source&&
      JSON.stringify(engine.profiles(next.entries).get(id))===JSON.stringify(choices);
    if(!same){
      restoreConfigs();$('DeleteStatus').textContent=deleteWords()[3];return;
    }
    if(plan)next.friendPlans=next.friendPlans.filter(p=>p?.id!==id);
    else{
      next.entries=next.entries.filter(pair=>pair?.[0]!==id);
      delete next.shared?.[engine.shareKey(id)];
      if(next.active===id)next.active='basic';
    }
    try{localStorage.setItem(configKey,JSON.stringify(next))}
    catch{$('DeleteStatus').textContent=deleteWords()[4];$('ConfirmDelete').disabled=false;return}
    $('DeleteDialog').close();
    if(plan){
      planOptions(next);
      $(displayedPlans.length?'FriendPlan':'Config').focus();
    }else{
      restoreConfigs();$('Config').focus();
    }
  });
};
let incoming;
function shareLabels(){
  const w=shareWords(),label=window.codexShareText;
  $('Send').textContent=$('SendPlan').textContent=label('send');
  $('Send').hidden=$('SendPlan').hidden=!window.codexSendShare;
  $('SignInHint').textContent=window.codexSendShare?'':label('signin');
  $('ShowShared').textContent=w[4];
  $('FriendPlansLabel').textContent=w[6];
  planOptions();
  $('DeleteConfig').textContent=$('DeletePlan').textContent=$('ConfirmDelete').textContent=deleteWords()[0];
  $('CancelDelete').textContent=words[56];
  if(deletion)$('DeleteTitle').textContent=deleteWords()[deletion.plan?2:1];
  $('ShowPlan').textContent=words[12];
  $('ImportLabel').textContent=words[22];$('ImportWarning').textContent=w[5];
  $('CloseShare').textContent=label('close');$('Apply').textContent=label('accept');
  if(incoming){
    $('By').textContent=w[0]+' · '+ltr(incoming.by);
    $('ShareTitle').textContent=incoming.title||(incoming.slots?words[47]:words[19]);
    if(incoming.slots)reviewPlan(incoming.slots);else reviewFilter(incoming.data);
  }
}
function nameTaken(name,config){
  const target=name.toLowerCase();
  return Array.from($('Config').options).some(o=>o.text.trim().toLowerCase()===target)||
    plansFor(config).some(p=>p.name.toLowerCase()===target)||
    [...engine.profiles(config.entries).keys()].some(k=>k.slice(2).toLowerCase()===target);
}
function openReview(item){
  incoming=item;
  $('ShareStatus').textContent='';
  $('ImportFields').hidden=$('Apply').hidden=!item.id;
  $('Apply').disabled=false;
  if(item.id){
    const config=read(configKey,{}),base=item.title||item.by;
    let name=base,i=2;
    while(nameTaken(name,config)){
      const suffix=' '+i++;
      name=base.slice(0,40-suffix.length).replace(/[\ud800-\udbff]$/,'').trimEnd()+suffix;
    }
    $('ImportName').value=name;
  }
  shareLabels();
  $('ShareDialog').showModal();$('ShareDialog').scrollTop=0;
}
$('CloseShare').onclick=()=>$('ShareDialog').close();
$('ShareDialog').onclose=()=>{
  if(!$('ShareDialog').open){incoming=null;$('Ratings').replaceChildren()}
};
$('Send').onclick=()=>{
  const source=sharedEntries[engine.shareKey(active)];
  let title=active.startsWith('c:')?active.slice(2):draft||undefined;
  // Older untitled imports used a friend's username as a local label.
  if(source&&!source.namedShare&&title?.replace(/ \d+$/,'')===source.by)title=undefined;
  $('ConfigError').textContent=window.codexSendShare('arbitrations',filterPayload(),title)===false?deleteWords()[5]:'';
};
$('SendPlan').onclick=()=>window.codexSendShare('plan',JSON.stringify(scheduledPlan.slice(0,10).map(r=>r.key)));
$('ShowShared').onclick=()=>{
  const entry=read(configKey,{}).shared?.[engine.shareKey(active)];
  if(entry)openReview({by:entry.by,title:active.slice(2),data:engine.parseFilter(entry.source.join(''))});
};
$('ShowPlan').onclick=()=>{
  const entry=plansFor(read(configKey,{})).find(p=>p.id===$('FriendPlan').value);
  if(entry)openReview({by:entry.by,title:entry.name,slots:entry.slots});
};
window.codexShareTypes.arbitrations=async(payload,by,id,title)=>openReview({by,id,title,data:engine.parseFilter(payload),payload});
window.codexShareTypes.plan=async(payload,by,id)=>openReview({by,id,slots:parsePlan(payload)});
// Always append to the latest inactive list. In particular, don't run
// loadConfig() or save() here — both would change the recipient's view.
$('Apply').onclick=()=>{
  const item=incoming,name=$('ImportName').value.trim(),error=$('ShareStatus');
  if(!item?.id||$('Apply').disabled)return;
  if(!name||name.length>40||/[\x00-\x1f]|<(?!\s|\d|$)/.test(name)||item.slots&&name.includes('>')){
    error.textContent=words[59];$('ImportName').focus();return;
  }
  $('Apply').disabled=true;
  window.codexPreferences.edit(configKey,async()=>{
    try{
      const config=read(configKey,{}),plans=plansFor(config);
      const known=plans.some(p=>p.id===item.id)||Object.values(config.shared||{}).some(p=>p?.id===item.id);
      if(!known){
        if(nameTaken(name,config)){error.textContent=words[58];$('ImportName').focus();return}
        const id='c:'+name,record={id:item.id,by:item.by};
        if(item.slots)config.friendPlans=[...plans,{...record,name,slots:item.slots}];
        else{
          config.entries=[...engine.profiles(config.entries),[id,[...item.data.choices]]];
          config.shared={...config.shared,[engine.shareKey(id)]:{...record,namedShare:!!item.title,source:chunks(item.payload)}};
        }
        localStorage.setItem(configKey,JSON.stringify(config));
        if(item.slots)planOptions(config);
        else{
          syncEntries(config);
          configOptions();
        }
      }
      if(await window.codexShareAccepted(item.id)&&incoming===item)$('ShareDialog').close();
    }catch{if(incoming===item)error.textContent=words[59]}
    finally{if(incoming===item)$('Apply').disabled=false}
  });
};

function matrix(){
  const table=el('table'),head=el('tr');head.append(el('th',words[43]));
  for(const g of grades){const h=el('th',g);h.title=rankName(g);head.append(h)}
  table.append(head);
  for(const [i,type] of new Map(items.map(n=>[nodes[n.i][3],n.type]))){
    const tr=el('tr');tr.append(el('th',type));
    for(const g of grades){
      const td=el('td'),input=el('input'),id=i+':'+g;input.type='checkbox';input.checked=selected.has(id);
      input.setAttribute('aria-label',type+' · '+rankName(g));
      input.onchange=()=>{if(input.checked)selected.add(id);else selected.delete(id);updateConfig();change()};td.append(input);tr.append(td);
    }
    table.append(tr);
  }
  $('Matrix').replaceChildren(table,el('small','? = '+words[35]+' · '+words[51]));
}
function resetFilters(){
  if(scope){loadConfig('basic');return}
  hidden.clear();editor();
  $('View').value='all';$('Exclude').checked=false;$('From').value='22:00';$('Until').value='06:00';
  $('Search').value='';$('Days').value=30;loadConfig('basic');
}
function change(){limit=48;save();render()}
function toggle(set,id){if(set.has(id))set.delete(id);else set.add(id)}
function star(n){
  const yes=favorites.has(n.id),b=button(yes?'★':'☆',words[yes?49:9]+' · '+n.node,()=>{toggle(favorites,n.id);if(!favorites.has(n.id))tones.delete(n.id);else if(toneFor(n.id))audio.unlock();save();render()},'ar-star');
  b.setAttribute('aria-pressed',String(yes));return b;
}
function row(r){
  const n=items[r.index],card=el('article',null,'ar-row'),date=moment(r.epoch),g=rank(n);
  if(colors[g]&&colorMode!=='off'){
    card.style.setProperty('--grade-color',colors[g]);
    card.dataset.tint=colorMode;
  }
  card.dataset.slot=r.key;
  card.classList.toggle('is-fav',favorites.has(n.id));
  const when=el('div',timeFmt.format(date),'ar-when'),place=el('div',null,'ar-place'),type=el('div',n.type,'ar-type');
  if(compareFmt)when.append(el('small',compareFmt.format(date)));
  place.append(el('b',n.node),el('small',n.planet));type.append(el('small',n.faction+' · '+n.tile));
  const badge=button(g,words[43]+' · '+rankName(g)+' · '+n.node,()=>{
    $('Filters').open=true;$('Node').value=n.i;editor();$('Grade').focus();
  },'ar-rank');badge.dataset.grade=g;
  const box=el('input');box.type='checkbox';box.checked=plan.has(r.key);box.setAttribute('aria-label',words[18]+' · '+n.node+' '+when.textContent);
  box.onchange=()=>{toggle(plan,r.key);save();render()};
  card.append(star(n),when,place,type,badge,box,missionCopy(r,n));return card;
}
function searchFavorites(){
  const field=$('Favorite'),host=$('Matches');
  host.replaceChildren();host.hidden=!field.value.trim();
  if(host.hidden)return;
  const matches=engine.searchTest(items,field.value);
  const results=items.filter(n=>!favorites.has(n.id)&&matches(n)).sort((a,b)=>a.node.localeCompare(b.node,lang));
  if(!results.length)host.append(el('small',words[34]));
  for(const n of results){
    const add=button('',words[9]+' · '+n.node+' · '+n.planet+' · '+n.type,()=>{
      favorites.add(n.id);if(toneFor(n.id))audio.unlock();
      field.value='';change();field.focus();
    },'ar-add');
    add.append(el('b','☆ '+n.node+' · '+n.planet),el('small',n.type+' · '+n.faction+' · '+n.tile));
    host.append(add);
  }
  host.scrollTop=0;
}
function missionCopy(r,n){
  if(!window.codexSendShare||!r)return document.createDocumentFragment();
  const label=window.codexShareText('send');
  return button(label,label+' · '+n.node,()=>window.codexSendShare('plan',JSON.stringify([r.key])),'ar-copy');
}
function upcoming(t){
  const next=$('Next'),first=new Map();
  next.replaceChildren();
  for(const r of all)if(r.epoch>t&&favorites.has(r.id)&&!first.has(r.id))first.set(r.id,r);
  const entries=items.filter(n=>favorites.has(n.id)).sort((a,b)=>(first.get(a.id)?.epoch??Infinity)-(first.get(b.id)?.epoch??Infinity));
  for(const n of entries){
    const r=first.get(n.id),card=el('article'),top=el('div',null,'ar-line');
    top.append(el('b',n.node),star(n));card.append(top,el('small',n.type+' · '+n.planet));
    if(r){
      const time=el('time');time.dataset.epoch=r.epoch;
      card.append(el('small',dateFmt.format(moment(r.epoch))+' · '+timeFmt.format(moment(r.epoch))),time);
    }else card.append(el('small',words[42]));
    const controls=el('div',null,'ar-tone'),select=el('select');
    const label=el('label',words[46]);
    select.id='arbTone-'+n.i;label.htmlFor=select.id;
    select.setAttribute('aria-label',words[46]+' · '+n.node);
    select.add(new Option(words[36]+' · '+choices().find(([v])=>v===sound)?.[1],'default'));
    for(const [id,label] of choices())select.add(new Option(label,id));
    select.value=tones.get(n.id)??'default';
    const preview=button(words[12],words[12]+' · '+n.node,()=>previewAudio(toneFor(n.id)));
    preview.disabled=!toneFor(n.id);
    select.onchange=()=>{
      if(select.value==='default')tones.delete(n.id);else tones.set(n.id,select.value);
      preview.disabled=!toneFor(n.id);audio.stop();if(!preview.disabled)previewAudio(toneFor(n.id));save();
    };
    const copy=missionCopy(r,n);
    controls.append(label,select,preview);card.append(controls,copy);next.append(card);
  }
}
let scheduledPlan=[];
function planned(t){
  scheduledPlan=plan.size?all.filter(r=>plan.has(r.key)):[];
  const limitLabel=window.arbitrationPlanLimit[lang]||window.arbitrationPlanLimit.en;
  $('CopyLimit').textContent=!window.codexSendShare?window.codexShareText('signin'):scheduledPlan.length>10?limitLabel:'';
  $('Planned').hidden=!scheduledPlan.length;
  $('PlannedTitle').textContent=(window.arbitrationPlanTitle[lang]||window.arbitrationPlanTitle.en)+' ('+scheduledPlan.length+')';
  const frame=document.createDocumentFragment();
  for(const r of scheduledPlan){
    const card=row(r),when=card.querySelector('.ar-when');
    when.prepend(el('small',dateFmt.format(moment(r.epoch))));
    const timer=el('time');
    if(r.epoch>t)timer.dataset.epoch=r.epoch;
    else timer.textContent=words[6];
    when.append(timer);
    frame.append(card);
  }
  $('PlannedRows').replaceChildren(frame);
}
function schedule(t){
  const host=$('Rows'),frame=document.createDocumentFragment();
  const matches=all.filter(engine.match(t,items,{...filters(),view:$('View').value,hidden,selected,favorites,plan,rank}));
  visible=matches.slice(0,limit);
  let day='';
  for(const r of visible){
    const label=dateFmt.format(moment(r.epoch));
    if(day!==label){day=label;frame.append(el('h3',day))}
    frame.append(row(r));
  }
  if(!visible.length)frame.append(el('p',words[34]));
  host.replaceChildren(frame);$('More').hidden=visible.length>=matches.length;
  $('Count').textContent=ltr(visible.length+' / '+matches.length)+' · '+words[18]+' '+scheduledPlan.length;
  $('PlanAll').disabled=!visible.length;$('SendPlan').disabled=$('Clear').disabled=!scheduledPlan.length;
}
function notify(current){
  if(!current||!favorites.has(current.id))return;
  if(desktop.enabled('arbitrations')){
    const n=items[current.index];
    if(n)desktop.notify('arbitrations',current.key,(current.epoch+3600)*1000,[n.node,n.planet,n.type,n.faction].join(' · '),
      {start:current.epoch*1000,matches:()=>favorites.has(current.id)&&engine.rows(now(),cache).some(r=>r.key===current.key)});
  }
  if(lastAlert===current.key||!toneFor(current.id)||!audio.ready())return;
  if(heard()===current.key){lastAlert=current.key;return}
  const end=(current.epoch+3600)*1000;
  window.codexAlerts.once('arbitrations',[[current.key,end]],()=>{
    if(end<=Date.now()||lastAlert===current.key||heard()===current.key||!favorites.has(current.id)||!toneFor(current.id)||!audio.ready())return;
    lastAlert=current.key;audio.play(toneFor(current.id),55);
    try{localStorage.setItem(key+'-heard',lastAlert)}catch{}
  });
}
function render(){
  if(!inView())return;
  const focus=document.activeElement,card=focus.closest('.ar-row[data-slot]');
  const host=card?.parentElement,index=card?[...card.children].indexOf(focus):-1;
  const t=now(),hour=Math.floor(t/3600);
  if(renderHour!==hour||renderFeed!==cache){
    renderHour=hour;renderFeed=cache;
    all=engine.rows(t,cache);
    // A fallback schedule cannot invalidate saved plans. Reconcile only
    // slots covered by the current feed, and always expire past hours.
    const fresh=cache?.checked>t-21600;
    const available=new Set(all.map(r=>r.key));
    for(const k of plan){
      const epoch=Number(k.split('-')[0]);
      const covered=fresh&&epoch>=cache.start&&epoch<cache.start+cache.rotation.length*3600&&epoch<=all.at(-1)?.epoch;
      if(!Number.isSafeInteger(epoch)||epoch%3600||epoch<hour*3600||(covered&&!available.has(k)))plan.delete(k);
    }
  }
  const current=all.find(r=>r.epoch<=t&&t<r.epoch+3600),head=el('div',null,'ar-line');
  $('Now').replaceChildren(head);$('Refresh').disabled=busy;
  $('Status').textContent=(cache?.checked&&!error?words[3]+' '+dateFmt.format(moment(cache.checked))+' '+timeFmt.format(moment(cache.checked)):words[4])+(busy?' …':'');
  if(current){
    const timer=el('time');timer.dataset.epoch=current.epoch+3600;
    head.append(el('small',words[6]),timer);$('Now').append(row(current));
    notify(current);
  }else head.append(el('small',words[42]));
  searchFavorites();upcoming(t);planned(t);schedule(t);countdown();
  if(index>=0){
    const slot='[data-slot="'+CSS.escape(card.dataset.slot)+'"]';
    const next=host.querySelector(slot)||$('Rows').querySelector(slot)||host.querySelector('.ar-row');
    (next?.children[index]||$('Search')).focus({preventScroll:true});
  }
}
function untilMission(s){
  const [pattern,d,h,m,sec]=window.arbitrationCountdown[lang]||window.arbitrationCountdown.en;
  const hours=Math.floor(s/3600),minutes=Math.floor(s/60)%60;
  const duration=hours>=24?Math.floor(hours/24)+d+' '+hours%24+h:
    hours?hours+h+' '+minutes+m:minutes?minutes+m+' '+s%60+sec:s+sec;
  return pattern.replace('%',duration);
}
function countdown(){
  const t=now();
  for(const e of document.querySelectorAll('#arbitrationsApp time[data-epoch]')){
    const s=Math.max(0,+e.dataset.epoch-t);
    const label=!$('Now').contains(e)?untilMission(s):
      [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(x=>String(x).padStart(2,'0')).join(':');
    if(e.textContent!==label)e.textContent=label;
  }
}
async function sync(force=false){
  if(busy||!navigator.onLine||!force&&cache?.checked>now()-21600)return;
  busy=true;$('Refresh').disabled=true;
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);
  try{
    const r=await fetch('https://browse.wf/arbys.txt',{cache:force?'reload':'no-cache',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal});
    if(!r.ok)throw Error('Unavailable');
    engine.publish(await r.text());
  }catch{error=true}finally{clearTimeout(timeout);busy=false;if(inView())render();else if(armed())checkCurrent()}
}
function checkCurrent(){
  const t=now();
  notify(engine.rows(t,cache).find(r=>r.epoch<=t&&t<r.epoch+3600));
}
function visibility(){
  clearInterval(clockTimer);
  const visible=()=>inView()&&!document.hidden;
  if(!visible()&&!armed())return;
  let hour=Math.floor(now()/3600);
  if(visible()){formatters();render()}else checkCurrent();
  void sync();
  clockTimer=setInterval(()=>{
    if(!visible()&&!armed()){clearInterval(clockTimer);return}
    const next=Math.floor(now()/3600);
    if(next!==hour){hour=next;if(visible())render();void sync()}
    else if(visible())countdown();
    if(armed()&&(desktop.enabled('arbitrations')||audio.ready()))checkCurrent();
  },1000);
}
$('PlanAll').onclick=()=>{for(const r of visible)plan.add(r.key);change()};
$('Clear').onclick=()=>{plan.clear();change()};
$('More').onclick=()=>{limit+=48;schedule(now())};
$('Refresh').onclick=()=>sync(true);
$('Reset').onclick=resetFilters;
on('Node',editor);
on('Grade',()=>{const n=items[+$('Node').value];if($('Grade').value)overrides[n.id]=$('Grade').value;else delete overrides[n.id];matrix();change()});
on('Hidden',()=>{toggle(hidden,items[+$('Node').value].id);change()});
$('Favorite').oninput=searchFavorites;
$('Favorite').onkeydown=e=>{
  const first=$('Matches').querySelector('button');
  if(e.key==='Escape'){$('Favorite').value='';searchFavorites()}
  if(first&&e.key==='ArrowDown'){e.preventDefault();first.focus()}
  if(first&&e.key==='Enter'){e.preventDefault();first.click()}
};
$('Matches').onkeydown=e=>{
  if(e.key==='Escape'){$('Favorite').value='';searchFavorites();$('Favorite').focus()}
  if(e.key==='ArrowDown'){e.preventDefault();e.target.nextElementSibling?.focus()}
  if(e.key==='ArrowUp'){e.preventDefault();(e.target.previousElementSibling||$('Favorite')).focus()}
};

on('Audio',()=>{sound=$('Audio').value;$('Test').disabled=!sound;audio.stop();if(sound)previewAudio(sound);save();upcoming(now());countdown()});
$('Test').onclick=()=>{if(sound)previewAudio(sound)};
for(const field of ['Days','View','Exclude','From','Until'])on(field,change);
$('Search').oninput=()=>{
    limit=48;save();
    const t=now();
    if(renderHour!==Math.floor(t/3600))render();else schedule(t);
  };
$('Search').value=prefs.q||'';$('From').value=prefs.from||'22:00';$('Until').value=prefs.until||'06:00';$('Exclude').checked=!!prefs.quiet;
document.addEventListener('calculator-view-change',visibility);
document.addEventListener('visibilitychange',visibility);
document.addEventListener('codex-language-changed',configure);
document.addEventListener('codex-timezone-change',()=>{formatters();render()});
window.addEventListener('online',()=>{if(inView()||armed())void sync()});
$('Filters').open=matchMedia('(min-width: 1200px)').matches;
function restoreProfile(){
  const next=read(key,{});
  for(const [target,values] of [[favorites,next.favorites],[plan,next.plan]]){
    target.clear();for(const value of strings(values))target.add(value);
  }
  tones.clear();for(const [id,value] of pairs(next.tones,isTone))tones.set(id,value);
  if(scope){
    personal={hidden:strings(next.hidden),grades:next.grades||{},days:next.days||'30',q:next.q||'',from:next.from??'22:00',until:next.until??'06:00',quiet:!!next.quiet,view:personal.view};
  }else displayFilter({...next,view:$('View').value});
  sound=isTone(next.sound)?next.sound:'';
  $('Audio').value=sound;$('Test').disabled=!sound;
  reflectComparison(typeof next.compare==='string'?next.compare:'',words[41],words[27]);
  previous=profile();
  editor();matrix();limit=48;visibility();
}
window.codexPreferences.watch(key,restoreProfile);
function restoreConfigs(){
  const next=read(configKey,{});
  syncEntries(next);
  const removed=active.startsWith('c:')&&!configs.has(active);
  if(removed)closeName();
  if(!draft&&$('NameForm').hidden){
    const target=selectedConfig(next.active);
    if(target!==active)choose(next,target);
    else if(scope||engine.shared(next,target))switchScope(next,target);
    matrix();
  }
  planOptions(next);configOptions();render();
}
window.codexPreferences.watch(configKey,restoreConfigs);
desktop.bind('arbitrations',visibility,()=>{if(sound)previewAudio(sound)});
configure(false);
switchScope(savedConfigs,active);updateConfig();planOptions(savedConfigs);
previous=profile();
if(armed())visibility();
})();
