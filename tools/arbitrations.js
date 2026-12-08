(()=>{
'use strict';
const $=name=>document.getElementById('arb'+name);
const {nodes,labels}=window.arbitrationData,engine=window.arbitrationSchedule;
const grades=['S','A','B','C','D','F','?'],key='codex-arbitrations-v1';
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}};
const prefs=read(key,{}),favorites=new Set(prefs.favorites||[]),plan=new Set(prefs.plan||[]);
const profiles=new Map(prefs.profiles||[]),overrides=prefs.grades||{},hidden=new Set(prefs.hidden||[]);
const audio=window.createFissureAudio();
let cache=read(key+'-schedule',null),busy=false,error=false,clockTimer,renderHour,limit=48,words,lang,items,all=[],visible=[],timeFmt,dateFmt,compareFmt,minuteFmt;
const gradeKeys=new Set(nodes.flatMap(n=>grades.map(g=>n[3]+':'+g)));
function selections(f){
  if(Array.isArray(f.include))return new Set(f.include.filter(k=>gradeKeys.has(k)));
  // Older named profiles stored the inverse of the checked cells.
  const omitted=new Set(f.exclude||[]);
  return new Set(omitted.size?[...gradeKeys].filter(k=>!omitted.has(k)):[]);
}
let selected=selections({include:prefs.include}),watch=prefs.watch||'fav',sound=prefs.sound||'',lastAlert=read(key+'-heard','');
const now=()=>Math.floor(Date.now()/1000);
const inView=()=>document.documentElement.dataset.calculatorView==='arbitrations';
const el=(tag,text,klass)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(klass)e.className=klass;return e};
const on=(name,fn)=>$(name).addEventListener('change',fn);
const button=(text,title,fn,klass)=>{const e=el('button',text,klass);e.type='button';e.title=title;e.setAttribute('aria-label',title);e.onclick=fn;return e};
const opt=(name,values,value)=>{const box=$(name);box.replaceChildren(...values.map(([id,label])=>new Option(label,id)));box.value=String(value);if(box.selectedIndex<0)box.selectedIndex=0};
const save=()=>{try{localStorage.setItem(key,JSON.stringify({favorites:[...favorites],plan:[...plan],profiles:[...profiles],grades:overrides,watch,sound,...filters(),compare:$('Compare').value}))}catch{$('Message').textContent=words[41]}};
const filters=()=>({hidden:[...hidden],include:[...selected],days:$('Days').value,quiet:$('Exclude').checked,from:$('From').value,until:$('Until').value,q:$('Search').value});
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const rank=n=>overrides[n.id]||n.grade;
const rankName=g=>g==='?'?words[35]:g;
const moment=t=>new Date(t*1000);
function formatters(){
  const zone=window.codexTime.zone(),clock={hour:'numeric',minute:'2-digit'},date={weekday:'short',month:'short',day:'numeric'};
  timeFmt=new Intl.DateTimeFormat(lang,{...clock,timeZone:zone});
  dateFmt=new Intl.DateTimeFormat(lang,{...date,timeZone:zone});
  minuteFmt=new Intl.DateTimeFormat('en-GB',{...clock,timeZone:zone,hourCycle:'h23'});
  compareFmt=$('Compare').value?new Intl.DateTimeFormat(lang,{...clock,weekday:'short',timeZone:$('Compare').value}):null;
  $('Zone').textContent=zone.replaceAll('_',' ')+(compareFmt?' / '+$('Compare').value.replaceAll('_',' '):'');
}
function names(){
  const text=labels[lang]||labels.en;
  items=nodes.map(([id,a,b,c,d,grade,tile,family],i)=>{
    const [node,planet,type]=[a,b,c].map(k=>text[k]);
    // Public exports carry a single default faction for mixed and rotating missions.
    const faction=id==='SolNode450'?'Grineer + Corpus':tile==='Zariman Ten Zero'?words[50]:text[d];
    return {id,node,planet,type,faction,grade,tile,family,i,search:norm([node,planet,type,faction,tile,...[a,b,c,d].map(k=>labels.en[k])].join(' '))};
  });
}
function profileOptions(){
  opt('Preset',[['',words[22]],['all',words[20]],['none',words[21]],['top',words[45]],...[...profiles.keys()].map(k=>['p:'+k,k])],'');
}
function editor(){
  const n=items[+$('Node').value];if(!n)return;
  opt('Grade',[['',words[36]+' · '+rankName(n.grade)],...grades.map(g=>[g,rankName(g)])],overrides[n.id]||'');
  $('Hidden').checked=hidden.has(n.id);
}
function configure(){
  const c=filters(),compare=$('Compare').value;
  lang=window.codexResolvedLanguage?.()||'en';words=(window.arbitrationWords[lang]||window.arbitrationWords.en).split('|');
  names();
  for(const [id,i] of Object.entries({Title:0,Refresh:5,Targets:7,FavoriteLabel:9,AudioLabel:10,Test:12,AlertNote:13,Schedule:14,FiltersLabel:19,Save:23,Remove:24,ExcludeLabel:25,HiddenLabel:26,CompareLabel:27,Reset:28,PlanAll:29,Copy:30,Clear:31,More:33,Forecast:2,Rankings:37,Credit:38}))$(id).textContent=words[i];
  for(const [id,i] of Object.entries({Search:15,Profile:22,Watch:7,Favorite:9,Audio:10,Days:16,View:14,Preset:22,From:39,Until:40,Node:44,Grade:43,Compare:27}))$(id).setAttribute('aria-label',words[i]);
  $('Search').placeholder=words[15];$('Profile').placeholder=words[22];
  opt('Days',[1,3,7,30,60,90].map(d=>[d,d+' '+words[16]]),c.days||prefs.days||30);
  opt('View',[['all',words[17]],['fav','★ '+words[8]],['plan',words[18]]],$('View').value||'all');
  opt('Watch',[['fav','★ '+words[8]],['SURVIVAL',words[48]+' · '+items.find(n=>n.family==='SURVIVAL').type],['ARTIFACT',words[48]+' · '+items.find(n=>n.family==='ARTIFACT').type]],watch);
  opt('Audio',[['',words[11]],['void','Void'],['sonar','Railjack'],['orokin','Orokin'],['surge','Surge']],sound);
  const sorted=[...items].sort((a,b)=>a.node.localeCompare(b.node,lang)).map(n=>[n.i,n.node+' · '+n.planet]);
  opt('Node',sorted,$('Node').value||sorted[0][0]);opt('Favorite',[['',words[46]],...sorted],'');
  const zones=Intl.supportedValuesOf?.('timeZone')||['America/New_York','Europe/London','Asia/Tokyo'];
  opt('Compare',[['',words[41]],...['UTC',...zones].map(z=>[z,z.replaceAll('_',' ')])],compare||prefs.compare||'');
  $('Test').disabled=!sound;editor();profileOptions();matrix();formatters();if(inView())render();
}
function matrix(){
  const table=el('table'),head=el('tr');head.append(el('th',words[43]));
  for(const g of grades){const h=el('th',g);h.title=rankName(g);head.append(h)}
  table.append(head);
  for(const [i,type] of new Map(items.map(n=>[nodes[n.i][3],n.type]))){
    const tr=el('tr');tr.append(el('th',type));
    for(const g of grades){
      const td=el('td'),input=el('input'),id=i+':'+g;input.type='checkbox';input.checked=selected.has(id);
      input.setAttribute('aria-label',type+' · '+rankName(g));
      input.onchange=()=>{if(input.checked)selected.add(id);else selected.delete(id);change()};td.append(input);tr.append(td);
    }
    table.append(tr);
  }
  $('Matrix').replaceChildren(table,el('small','? = '+words[35]+' · '+words[51]));
}
function setFilters(f){
  hidden.clear();for(const id of f.hidden||[])hidden.add(id);editor();
  selected=selections(f);$('Exclude').checked=!!f.quiet;$('From').value=f.from||'22:00';$('Until').value=f.until||'06:00';
  $('Search').value=f.q||'';$('Days').value=f.days||30;matrix();change();
}
function change(){limit=48;save();render()}
function toggle(set,id){if(set.has(id))set.delete(id);else set.add(id)}
function star(n){
  const yes=favorites.has(n.id),b=button(yes?'★':'☆',words[yes?49:9]+' · '+n.node,()=>{toggle(favorites,n.id);if(sound)audio.unlock();change()},'ar-star');
  b.setAttribute('aria-pressed',String(yes));return b;
}
function row(r){
  const n=items[r.index],card=el('article',null,'ar-row'),date=moment(r.epoch),g=rank(n);
  card.classList.toggle('is-fav',favorites.has(n.id));
  const when=el('div',timeFmt.format(date),'ar-when'),place=el('div',null,'ar-place'),type=el('div',n.type,'ar-type');
  if(compareFmt)when.append(el('small',compareFmt.format(date)));
  place.append(el('b',n.node),el('small',n.planet));type.append(el('small',n.faction+' · '+n.tile));
  const badge=button(g,words[43]+' · '+rankName(g)+' · '+n.node,()=>{
    $('Filters').open=true;$('Node').value=n.i;editor();$('Grade').focus();
  },'ar-rank');badge.dataset.grade=g;
  const box=el('input');box.type='checkbox';box.checked=plan.has(r.key);box.setAttribute('aria-label',words[18]+' · '+n.node+' '+when.textContent);
  box.onchange=()=>{toggle(plan,r.key);save();render()};
  card.append(star(n),when,place,type,badge,box);return card;
}
function upcoming(t){
  const upcoming=all.filter(r=>r.epoch>t),next=$('Next');next.replaceChildren();
  const entries=watch==='fav'?[...favorites].map(id=>upcoming.find(r=>r.id===id)).filter(Boolean).sort((a,b)=>a.epoch-b.epoch):upcoming.filter(r=>items[r.index].family===watch).slice(0,5);
  if(!entries.length)next.append(el('small',watch==='fav'&&!favorites.size?'☆ '+words[9]:words[34]));
  for(const r of entries){
    const n=items[r.index],card=el('article'),top=el('div',null,'ar-line'),time=el('time');time.dataset.epoch=r.epoch;
    top.append(el('b',n.node),star(n));card.append(top,el('small',n.type+' · '+n.planet),el('small',dateFmt.format(moment(r.epoch))+' · '+timeFmt.format(moment(r.epoch))),time);
    next.append(card);
  }
}
function schedule(t){
  const host=$('Rows'),frame=document.createDocumentFragment(),query=norm($('Search').value).trim().replace(/\bdefence\b/g,'defense'),terms=query.split(/\s+/),view=$('View').value;
  const end=t+Number($('Days').value)*86400;
  // A full mission name targets its type, including variants for base types.
  const mission=items.find(n=>norm(n.type)===query||norm(labels.en[nodes[n.i][3]])===query);
  const familySearch=mission&&['Defense','Survival'].includes(labels.en[nodes[mission.i][3]]);
  const matches=all.filter(r=>{
    const n=items[r.index];
    if(view==='plan')return plan.has(r.key);
    if(r.epoch>=end||hidden.has(n.id)||view==='fav'&&!favorites.has(n.id))return false;
    if(selected.size&&!selected.has(nodes[n.i][3]+':'+rank(n)))return false;
    if(mission ? (familySearch ? n.family!==mission.family : nodes[n.i][3]!==nodes[mission.i][3]) : !terms.every(q=>n.search.includes(q)))return false;
    return !$('Exclude').checked||!engine.excluded(minuteFmt.format(moment(r.epoch)),$('From').value,$('Until').value);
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
  $('Count').textContent=visible.length+' / '+matches.length+' · '+words[18]+' '+plan.size;
  $('PlanAll').disabled=!visible.length;$('Copy').disabled=$('Clear').disabled=!plan.size;
}
function render(){
  if(!inView())return;
  const t=now();renderHour=Math.floor(t/3600);
  all=engine.rows(t,cache);
  const available=new Set(all.map(r=>r.key));
  for(const k of plan)if(!available.has(k))plan.delete(k);
  const current=all.find(r=>r.epoch<=t&&t<r.epoch+3600),head=el('div',null,'ar-line');
  $('Manual').hidden=true;
  $('Now').replaceChildren(head);$('Refresh').disabled=busy;
  $('Status').textContent=(cache?.checked&&!error?words[3]+' '+dateFmt.format(moment(cache.checked))+' '+timeFmt.format(moment(cache.checked)):words[4])+(busy?' …':'');
  if(current){
    const timer=el('time');timer.dataset.epoch=current.epoch+3600;
    head.append(el('small',words[6]+' · '+words[2]),timer);$('Now').append(row(current));
    if(inView()&&sound&&favorites.has(current.id)&&audio.ready()&&lastAlert!==current.key){
      lastAlert=current.key;audio.play(sound,55);try{localStorage.setItem(key+'-heard',lastAlert)}catch{}
    }
  }else head.append(el('small',words[42]));
  upcoming(t);schedule(t);countdown();
}
function countdown(){
  const t=now();
  for(const e of document.querySelectorAll('#arbitrationsApp time[data-epoch]')){
    const s=Math.max(0,+e.dataset.epoch-t);
    e.textContent=[Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(x=>String(x).padStart(2,'0')).join(':');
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
  if(!inView()||document.hidden&&!sound)return;
  formatters();render();void sync();
  clockTimer=setInterval(()=>{if(renderHour!==Math.floor(now()/3600)){render();void sync()}else countdown()},1000);
}
function discord(r){
  const n=items[r.index];
  return '<t:'+r.epoch+':F> (<t:'+r.epoch+':R>) — '+n.node+' ('+n.planet+') · '+n.type+' · '+n.faction+' · '+n.tile+' · '+rankName(rank(n));
}
$('Copy').onclick=async()=>{
  const text=all.filter(r=>plan.has(r.key)).map(discord).join('\n');
  try{await navigator.clipboard.writeText(text);$('Message').textContent=words[32];setTimeout(()=>$('Message').textContent='',2500)}
  catch{$('Manual').hidden=false;$('Manual').value=text;$('Manual').select()}
};
$('PlanAll').onclick=()=>{for(const r of visible)plan.add(r.key);change()};
$('Clear').onclick=()=>{plan.clear();$('Manual').hidden=true;change()};
$('More').onclick=()=>{limit+=48;schedule(now())};
$('Refresh').onclick=()=>sync(true);
$('Reset').onclick=()=>{hidden.clear();$('View').value='all';$('Preset').value='';setFilters({})};
$('Save').onclick=()=>{const name=$('Profile').value.trim();if(!name)return;profiles.set(name,filters());profileOptions();$('Preset').value='p:'+name;save()};
$('Remove').onclick=()=>{if($('Preset').value.startsWith('p:')){profiles.delete($('Preset').value.slice(2));profileOptions();$('Profile').value='';save()}};
on('Preset',()=>{
  const value=$('Preset').value;
  if(value.startsWith('p:')){const name=value.slice(2);$('Profile').value=name;setFilters(profiles.get(name));return}
  if(!value)return;
  selected.clear();
  for(const n of items)for(const g of grades){
    const suggested=['SURVIVAL','ARTIFACT'].includes(n.family)||(['DEFENSE','TERRITORY'].includes(n.family)&&['S','A'].includes(g));
    if(value==='all'||value==='top'&&suggested)selected.add(nodes[n.i][3]+':'+g);
  }
  matrix();change();
});
on('Node',editor);
on('Grade',()=>{const n=items[+$('Node').value];if($('Grade').value)overrides[n.id]=$('Grade').value;else delete overrides[n.id];matrix();change()});
on('Hidden',()=>{toggle(hidden,items[+$('Node').value].id);change()});
on('Favorite',()=>{if($('Favorite').value==='')return;favorites.add(items[+$('Favorite').value].id);$('Favorite').value='';watch=$('Watch').value='fav';change()});
on('Watch',()=>{watch=$('Watch').value;change()});
on('Compare',()=>{formatters();change()});
on('Audio',()=>{sound=$('Audio').value;$('Test').disabled=!sound;audio.stop();if(sound)audio.play(sound,55);save()});
$('Test').onclick=()=>{if(sound)audio.play(sound,55)};
for(const field of ['Days','View','Exclude','From','Until'])on(field,change);
$('Search').oninput=change;
$('Search').value=prefs.q||'';$('From').value=prefs.from||'22:00';$('Until').value=prefs.until||'06:00';$('Exclude').checked=!!prefs.quiet;
document.addEventListener('calculator-view-change',visibility);
document.addEventListener('visibilitychange',visibility);
document.addEventListener('codex-language-changed',configure);
document.addEventListener('codex-timezone-change',()=>{formatters();render()});
window.addEventListener('online',()=>{if(inView())void sync()});
$('Filters').open=matchMedia('(min-width: 1200px)').matches;
configure();visibility();
})();
