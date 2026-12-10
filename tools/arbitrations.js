(()=>{
'use strict';
const $=name=>document.getElementById('arb'+name);
const {nodes,labels}=window.arbitrationData,engine=window.arbitrationSchedule;
const grades=['S','A','B','C','D','F','?'],key='codex-arbitrations-v1';
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}};
const strings=a=>Array.isArray(a)?a.filter(v=>typeof v==='string'):[];
const pairs=(a,valid)=>Array.isArray(a)?a.filter(v=>Array.isArray(v)&&v.length===2&&typeof v[0]==='string'&&valid(v[1])):[];
const isTone=v=>['','void','sonar','orokin','surge'].includes(v);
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
const choices=()=>[['',words[11]],['void','Void'],['sonar','Railjack'],['orokin','Orokin'],['surge','Surge']];
const audio=window.createFissureAudio();
let cache=read(key+'-schedule',null),busy=false,error=false,clockTimer,renderHour,limit=48,words,lang,items,all=[],visible=[],timeFmt,dateFmt,compareFmt,minuteFmt;
const recommended=new Set(),configKey=key+'-configs';
for(const n of nodes){
  const type=labels.en[n[3]];
  const allowed=['Interception','Defense'].includes(type)?['S','A','B','C']:type==='Mirror Defense'?['S']:[];
  for(const grade of allowed)recommended.add(n[3]+':'+grade);
}
const savedConfigs=read(configKey,{}),configs=new Map(pairs(savedConfigs.entries,a=>Array.isArray(a)&&a.every(v=>typeof v==='string')));
const selectedConfig=id=>id==='all'||configs.has(id)?id:'basic';
let active=selectedConfig(savedConfigs.active),draft='',copying=false;
const baseline=()=>active==='basic'?recommended:new Set(configs.get(active)||[]);
let selected=new Set(baseline());
function heard(){try{const v=localStorage.getItem(key+'-heard')||'';return v.startsWith('"')?JSON.parse(v):v}catch{return ''}}
let sound=isTone(prefs.sound)?prefs.sound:'',lastAlert=heard(),renderFeed;
if(cache&&(typeof cache.rotation!=='string'||cache.rotation.length!==91*24+1||!Number.isSafeInteger(cache.start)||cache.start%3600||!Number.isSafeInteger(cache.checked)||cache.checked>Date.now()/1000||[...cache.rotation].some(c=>!nodes[c.charCodeAt(0)-35])))cache=null;
const now=()=>Math.floor(Date.now()/1000);
const inView=()=>document.documentElement.dataset.calculatorView==='arbitrations';
const el=(tag,text,klass)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(klass)e.className=klass;return e};
const on=(name,fn)=>$(name).addEventListener('change',fn);
const button=(text,title,fn,klass)=>{const e=el('button',text,klass);e.type='button';e.title=title;e.setAttribute('aria-label',title);e.onclick=fn;return e};
const opt=(name,values,value)=>{const box=$(name);box.replaceChildren(...values.map(([id,label])=>new Option(label,id)));box.value=String(value);if(box.selectedIndex<0)box.selectedIndex=0};
const save=()=>{try{localStorage.setItem(key,JSON.stringify({favorites:[...favorites],plan:[...plan],grades:overrides,tones:[...tones],sound,...filters(),compare:$('Compare').value}))}catch{window.codexPreferences.warn()}};
const filters=()=>({hidden:[...hidden],days:$('Days').value,quiet:$('Exclude').checked,from:$('From').value,until:$('Until').value,q:$('Search').value});
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const rank=n=>overrides[n.id]||n.grade;
const rankName=g=>g==='?'?words[35]:g;
const moment=t=>new Date(t*1000);
const minutes=new Map();
function formatters(){
  minutes.clear();
  const zone=window.codexTime.zone(),clock={hour:'numeric',minute:'2-digit'},date={weekday:'short',month:'short',day:'numeric'};
  timeFmt=new Intl.DateTimeFormat(lang,{...clock,timeZone:zone});
  dateFmt=new Intl.DateTimeFormat(lang,{...date,timeZone:zone});
  // Match the zero-padded HH:mm values returned by the time controls.
  minuteFmt=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:zone,hourCycle:'h23'});
  compareFmt=$('Compare').value?new Intl.DateTimeFormat(lang,{...clock,weekday:'short',timeZone:$('Compare').value}):null;
  $('Zone').textContent=window.codexTime.city(zone)+(compareFmt?' / '+window.codexTime.city($('Compare').value):'');
}
function names(){
  const text=labels[lang]||labels.en;
  items=nodes.map(([id,a,b,c,d,grade,tile,family],i)=>{
    const [node,planet,type]=[a,b,c].map(k=>text[k]);
    // Public exports carry a single default faction for mixed and rotating missions.
    const faction=id==='SolNode450'?'Grineer + Corpus':tile==='Zariman Ten Zero'?words[50]:text[d];
    return {id,node,planet,type,faction,grade,tile,family,i,search:norm([id,node,planet,type,faction,tile,...[a,b,c,d].map(k=>labels.en[k])].join(' '))};
  });
}
function editor(){
  const n=items[+$('Node').value];if(!n)return;
  opt('Grade',[['',words[36]+' · '+rankName(n.grade)],...grades.map(g=>[g,rankName(g)])],overrides[n.id]||'');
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
$('ColorForm').onsubmit=e=>{
  e.preventDefault();
  colorMode=$('ColorMode').value;
  colors=Object.fromEntries(new FormData(e.currentTarget));
  $('ColorDialog').close();render();
  try{localStorage.setItem(paletteKey,JSON.stringify({mode:colorMode,colors}))}
  catch{$('Message').textContent=words[59]}
};
function configure(refresh=true){
  const c=filters(),compare=$('Compare').value;
  lang=window.codexResolvedLanguage?.()||'en';words=(window.arbitrationWords[lang]||window.arbitrationWords.en).split('|');
  names();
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
  $('Test').disabled=!sound;editor();configOptions();colorControls();matrix();formatters();if(refresh&&inView())render();
}
function configOptions(){
  const options=[['basic',words[52]],['all',words[17]],...Array.from(configs.keys(),id=>[id,id.slice(2)])];
  if(draft)options.push(['draft',draft]);
  options.push(['create',words[53]]);
  opt('Config',options,active);
  $('Config').setAttribute('aria-label',words[19]);
  $('NewConfig').textContent=words[55];$('SaveConfig').textContent=words[23];
  $('NameLabel').textContent=words[54];$('CancelName').textContent=words[56];
  $('ConfirmName').textContent=copying?words[23]:words[57];
  updateConfig();
}
function updateConfig(){
  const original=baseline(),dirty=original.size!==selected.size||[...selected].some(k=>!original.has(k));
  $('NewConfig').hidden=!!draft||!dirty||!$('NameForm').hidden;
  $('SaveConfig').hidden=!draft||!$('NameForm').hidden;
}
function persistConfigs(next,id){
  try{localStorage.setItem(configKey,JSON.stringify({entries:[...next],active:id}));return true}
  catch{$('ConfigError').textContent=words[59];return false}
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
  active=id;draft='';selected=new Set(baseline());closeName();
  persistConfigs(configs,id);configOptions();matrix();change();
}
function saveConfig(name){
  const id='c:'+name,next=new Map(configs);
  next.set(id,[...selected]);
  if(!persistConfigs(next,id))return;
  configs.set(id,next.get(id));active=id;draft='';closeName();configOptions();$('Config').focus();
}
on('Config',()=>{
  const id=$('Config').value;
  if(id==='create')askName(false);else loadConfig(id);
});
$('NewConfig').onclick=()=>askName(true);
$('CancelName').onclick=closeName;
$('NameForm').onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();closeName();$('Config').focus()}};
$('NameForm').onsubmit=e=>{
  e.preventDefault();
  const name=$('ConfigName').value.trim();
  if(!name){$('ConfigName').focus();return}
  if(Array.from($('Config').options).some(o=>o.text.trim().toLowerCase()===name.toLowerCase())){
    $('ConfigError').textContent=words[58];$('ConfigName').focus();return;
  }
  if(copying){saveConfig(name);return}
  draft=name;active='draft';selected.clear();closeName();configOptions();matrix();change();
};
$('SaveConfig').onclick=()=>{if(draft)saveConfig(draft)};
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
function searchTest(value){
  const query=norm(value).trim().replace(/\bdefence\b/g,'defense'),terms=query.split(/\s+/);
  // A full mission name targets its type, including variants for base types.
  const mission=items.find(n=>norm(n.type)===query||norm(labels.en[nodes[n.i][3]])===query);
  const familySearch=mission&&['Defense','Survival'].includes(labels.en[nodes[mission.i][3]]);
  if(mission)return familySearch?n=>n.family===mission.family:n=>nodes[n.i][3]===nodes[mission.i][3];
  return n=>terms.every(q=>n.search.includes(q));
}
function searchFavorites(){
  const field=$('Favorite'),host=$('Matches');
  host.replaceChildren();host.hidden=!field.value.trim();
  if(host.hidden)return;
  const matches=searchTest(field.value);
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
  const copy=button(words[30],words[30]+' · '+n.node,()=>copyText(discord(r),copy),'ar-copy');
  copy.disabled=!r;
  return copy;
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
    const preview=button(words[12],words[12]+' · '+n.node,()=>audio.play(toneFor(n.id),55));
    preview.disabled=!toneFor(n.id);
    select.onchange=()=>{
      if(select.value==='default')tones.delete(n.id);else tones.set(n.id,select.value);
      preview.disabled=!toneFor(n.id);audio.stop();if(!preview.disabled)audio.play(toneFor(n.id),55);save();
    };
    const copy=missionCopy(r,n);
    controls.append(label,select,preview);card.append(controls,copy);next.append(card);
  }
}
let scheduledPlan=[];
function planned(t){
  scheduledPlan=plan.size?all.filter(r=>plan.has(r.key)):[];
  const [bulk,limitLabel]=window.arbitrationBulkCopy[lang]||window.arbitrationBulkCopy.en;
  $('Copy').textContent=bulk;
  $('CopyLimit').textContent=scheduledPlan.length>10?limitLabel:'';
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
  const host=$('Rows'),frame=document.createDocumentFragment(),matchesSearch=searchTest($('Search').value),view=$('View').value;
  const end=t+Number($('Days').value)*86400;
  const matches=all.filter(r=>{
    const n=items[r.index];
    if(view==='plan')return plan.has(r.key);
    if(r.epoch>=end||hidden.has(n.id)||view==='fav'&&!favorites.has(n.id))return false;
    if(selected.size&&!selected.has(nodes[n.i][3]+':'+rank(n)))return false;
    if(!matchesSearch(n))return false;
    if(!$('Exclude').checked)return true;
    if(!minutes.has(r.epoch))minutes.set(r.epoch,minuteFmt.format(moment(r.epoch)));
    return !engine.excluded(minutes.get(r.epoch),$('From').value,$('Until').value);
  });
  visible=matches.slice(0,limit);
  let day='';
  for(const r of visible){
    const label=dateFmt.format(moment(r.epoch));
    if(day!==label){day=label;frame.append(el('h3',day))}
    frame.append(row(r));
  }
  if(!visible.length)frame.append(el('p',words[34]));
  host.replaceChildren(frame);$('More').hidden=visible.length>=matches.length;
  $('Count').textContent=visible.length+' / '+matches.length+' · '+words[18]+' '+scheduledPlan.length;
  $('PlanAll').disabled=!visible.length;$('Copy').disabled=$('Clear').disabled=!scheduledPlan.length;
}
function render(){
  if(!inView())return;
  const focus=document.activeElement,card=focus.closest('.ar-row[data-slot]');
  const host=card?.parentElement,index=card?[...card.children].indexOf(focus):-1;
  const t=now(),hour=Math.floor(t/3600);
  if(renderHour!==hour||renderFeed!==cache){
    renderHour=hour;renderFeed=cache;
    all=engine.rows(t,cache);
    minutes.clear();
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
  $('Manual').hidden=true;
  $('Now').replaceChildren(head);$('Refresh').disabled=busy;
  $('Status').textContent=(cache?.checked&&!error?words[3]+' '+dateFmt.format(moment(cache.checked))+' '+timeFmt.format(moment(cache.checked)):words[4])+(busy?' …':'');
  if(current){
    const timer=el('time');timer.dataset.epoch=current.epoch+3600;
    head.append(el('small',words[6]),timer);$('Now').append(row(current));
    const alertTone=toneFor(current.id);
    if(inView()&&alertTone&&favorites.has(current.id)&&audio.ready()&&lastAlert!==current.key&&heard()!==current.key){
      lastAlert=current.key;audio.play(alertTone,55);try{localStorage.setItem(key+'-heard',lastAlert)}catch{}
    }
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
    cache=engine.parse(await r.text(),now());error=false;
    try{localStorage.setItem(key+'-schedule',JSON.stringify(cache))}catch{}
  }catch{error=true}finally{clearTimeout(timeout);busy=false;if(inView())render()}
}
function visibility(){
  clearInterval(clockTimer);
  if(!inView()||document.hidden&&![...favorites].some(toneFor))return;
  formatters();render();void sync();
  clockTimer=setInterval(()=>{if(renderHour!==Math.floor(now()/3600)){render();void sync()}else countdown()},1000);
}
function discord(r){
  const n=items[r.index];
  return '<t:'+r.epoch+':F> (<t:'+r.epoch+':R>) — '+n.node+' ('+n.planet+') · '+n.type+' · '+n.faction+' · '+n.tile+' · '+rankName(rank(n));
}
async function copyText(text,target){
  const label=target.textContent;
  try{
    await navigator.clipboard.writeText(text);
    target.textContent=words[32];target.disabled=true;
    setTimeout(()=>{target.textContent=label;target.disabled=target===$('Copy')&&!scheduledPlan.length},1600);
  }catch{
    const box=$('Manual');box.hidden=false;box.value=text;box.focus();box.select();
  }
}
$('Copy').onclick=()=>copyText(scheduledPlan.slice(0,10).map(discord).join('\n'),$('Copy'));
$('PlanAll').onclick=()=>{for(const r of visible)plan.add(r.key);change()};
$('Clear').onclick=()=>{plan.clear();$('Manual').hidden=true;change()};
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

on('Audio',()=>{sound=$('Audio').value;$('Test').disabled=!sound;audio.stop();if(sound)audio.play(sound,55);save();upcoming(now());countdown()});
$('Test').onclick=()=>{if(sound)audio.play(sound,55)};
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
window.addEventListener('online',()=>{if(inView())void sync()});
$('Filters').open=matchMedia('(min-width: 1200px)').matches;
window.codexPreferences.watch(key,()=>{
  const next=read(key,{});
  for(const [target,values] of [[favorites,next.favorites],[plan,next.plan],[hidden,next.hidden]]){
    target.clear();for(const value of strings(values))target.add(value);
  }
  tones.clear();for(const [id,value] of pairs(next.tones,isTone))tones.set(id,value);
  for(const id of Object.keys(overrides))delete overrides[id];
  for(const n of nodes)if(grades.includes(next.grades?.[n[0]]))overrides[n[0]]=next.grades[n[0]];
  sound=isTone(next.sound)?next.sound:'';
  $('Audio').value=sound;$('Test').disabled=!sound;
  $('Days').value=[1,3,7,30,60,90].includes(+next.days)?next.days:30;
  $('Search').value=next.q||'';$('From').value=next.from||'22:00';$('Until').value=next.until||'06:00';
  $('Exclude').checked=!!next.quiet;
  reflectComparison(typeof next.compare==='string'?next.compare:'',words[41],words[27]);
  editor();matrix();limit=48;visibility();
});
window.codexPreferences.watch(configKey,()=>{
  const next=read(configKey,{});
  configs.clear();
  for(const [id,list] of pairs(next.entries,a=>Array.isArray(a)&&a.every(v=>typeof v==='string')))configs.set(id,list);
  if(!draft&&$('NameForm').hidden){
    active=selectedConfig(next.active);
    selected=new Set(baseline());matrix();
  }
  configOptions();render();
});
configure(false);
})();
