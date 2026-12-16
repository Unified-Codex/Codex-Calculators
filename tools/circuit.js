
(function(){
'use strict';
const {ANCHOR,WEEK,CYCLE,weekIndex,rot,getGroups,STORE}=window.codexCircuitRotation;
const { STRINGS } = window.codex_circuit_strings;
const $=id=>document.getElementById(id), page=$('circuitApp');
if(!page)return;
const PREF='codex-circuit-mode-v1';
let mode='steel', pageOffset=0, selected='';
let wanted={normal:[],steel:[]};
function restoreWanted(raw){
 wanted={normal:[],steel:[]};
 try{
  const v=JSON.parse(raw||'{}');
  for(const type of ['normal','steel']) if(Array.isArray(v?.[type]))wanted[type]=[...new Set(v[type].filter(name=>getGroups(type).some(group=>group.includes(name))))];
}catch{}
}
try{restoreWanted(localStorage.getItem(STORE))}catch{}
try{
  if(['normal','steel'].includes(localStorage.getItem(PREF)))mode=localStorage.getItem(PREF);
}catch(e){}
const pad=n=>String(n).padStart(2,'0');
function locale(){const l=document.documentElement.lang||'en';return STRINGS[l]?l:'en';}
function t(key){return (STRINGS[locale()]||STRINGS.en)[key]||STRINGS.en[key]||key;}
function fmt(ms,opts){const lang=locale()==='zh'?'zh-CN':locale()==='pt'?'pt-BR':locale();try{return window.codexTime.format(ms,opts,lang);}catch(e){return new Date(ms).toISOString().slice(0,10);}}
function dateRange(ms){return fmt(ms,{month:'short',day:'numeric'})+' – '+fmt(ms+WEEK-1,{month:'short',day:'numeric',year:'numeric'});}
window.codexPreferences.watch(STORE,raw=>{restoreWanted(raw);render()});
function allNames(){return getGroups(mode).flat();}
function isWanted(name){return wanted[mode].includes(name);}
function toggleWanted(name){
 const type=mode,remove=isWanted(name);
 window.codexPreferences.edit(STORE,()=>{
   let raw;
   try{raw=localStorage.getItem(STORE)}catch{window.codexPreferences.warn();return}
   restoreWanted(raw);
   if(remove)wanted[type]=wanted[type].filter(n=>n!==name);
   else if(!wanted[type].includes(name))wanted[type].push(name);
   if(!window.codexPreferences.writeJSON(STORE,wanted))restoreWanted(raw);
   else window.dispatchEvent(new Event(STORE));
   render();
 });
}
function tag(name){const node=document.createElement('span');node.className='circuit-reward'+(isWanted(name)?' wanted':'');
  const button=document.createElement('button');button.className='circuit-star';button.type='button';
  button.textContent=isWanted(name)?'★':'☆';button.setAttribute('aria-pressed',String(isWanted(name)));
  button.setAttribute('aria-label',codexEquipmentName(name)+' — '+(isWanted(name)?t('wanted'):t('notWanted')));
  button.title=isWanted(name)?t('wanted'):t('notWanted');button.addEventListener('click',()=>toggleWanted(name));
  const label=document.createElement('span');label.textContent=codexEquipmentName(name);node.append(button,label);return node;}
function weekData(offset){const idx=weekIndex()+offset;const date=ANCHOR+idx*WEEK;return {date,rotation:rot(mode,idx),names:getGroups(mode)[rot(mode,idx)]};}
function setText(key,id){const n=$(id);if(n)n.textContent=t(key);}
function renderLabels(){page.querySelectorAll('[data-circuit-t]').forEach(el=>{
   el.textContent=el.dataset.circuitT==='wishlistTip'&&window.codexAccountText?window.codexAccountText().circuit:t(el.dataset.circuitT);
 });
 page.querySelectorAll('[data-circuit-path]').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.circuitPath===mode));});
 page.querySelector('.circuit-paths').setAttribute('aria-label',t('title'));
 $('circuitPrevious').setAttribute('aria-label',t('prevPage'));
 $('circuitNext').setAttribute('aria-label',t('nextPage'));
 $('circuitRewardSelect').setAttribute('aria-label',t('selectReward'));
 $('circuitPathNote').textContent=t(mode==='normal'?'normalDesc':'steelDesc');
}
function fillSelector(){const select=$('circuitRewardSelect'), old=selected;
 select.replaceChildren();const first=document.createElement('option');first.value='';first.textContent=t('choose');select.append(first);
 for(const name of allNames().sort((a,b)=>codexEquipmentName(a).localeCompare(codexEquipmentName(b),locale()))){const opt=document.createElement('option');opt.value=name;opt.textContent=(isWanted(name)?'★ ':'')+codexEquipmentName(name);select.append(opt);}
 select.value=allNames().includes(old)?old:'';selected=select.value;
}
function renderLookup(){const box=$('circuitNextReward');box.replaceChildren();
 $('circuitWantedCount').textContent='★ '+window.codexLtrText(wanted[mode].length+' / '+allNames().length);
 if(!selected){box.textContent=t('noSelection');return;}
 const offset=Array.from({length:CYCLE[mode]},(_,i)=>i).find(i=>weekData(i).names.includes(selected));
 if(offset===undefined){box.textContent=t('noSelection');return;}
 const row=document.createElement('div');const lead=document.createElement('strong');lead.textContent=codexEquipmentName(selected)+' — '+t('nextAvailable')+': ';
 const detail=document.createElement('span');
 detail.textContent=offset===0?t('currentlyAvailable'):dateRange(weekData(offset).date)+' · '+new Intl.RelativeTimeFormat(locale()).format(offset,'week');
 row.append(lead,detail);box.append(row);
}
function render(){
 const focused=document.activeElement?.classList.contains('circuit-star')?
   [...page.querySelectorAll('.circuit-star')].indexOf(document.activeElement):-1;
 renderLabels();fillSelector();renderLookup();
 const current=weekData(0);
 $('circuitCurrentTitle').textContent=String(current.rotation+1)+' · '+dateRange(current.date);
 $('circuitCurrentItems').replaceChildren(...current.names.map(tag));
 const cards=$('circuitWeekCards');cards.replaceChildren();
 const pageSize=CYCLE[mode];
 $('circuitCalendarWindow').textContent=dateRange(weekData(pageOffset).date)+'  →  '+dateRange(weekData(pageOffset+pageSize-1).date);
 for(let i=0;i<pageSize;i++){
   const off=pageOffset+i, data=weekData(off);
   const article=document.createElement('article');article.className='circuit-week'+(off===0?' active':'')+(data.names.some(isWanted)?' has-wanted':'');
   const header=document.createElement('div');header.className='circuit-week-head';
   const left=document.createElement('div'),strong=document.createElement('strong'),dates=document.createElement('span');
   strong.textContent=t('week').replace('{n}',(data.rotation+1).toLocaleString(locale()));
   dates.textContent=dateRange(data.date);left.append(strong,dates);header.append(left);
   if(off===0){const badge=document.createElement('span');badge.className='circuit-week-badge';badge.textContent=t('current');header.append(badge)}
   const rewards=document.createElement('div');rewards.className='circuit-rewards';rewards.append(...data.names.map(tag));
   article.append(header,rewards);cards.append(article);
 }
 $('circuitPrevious').disabled=pageOffset===0;
 if(focused>=0)page.querySelectorAll('.circuit-star')[focused]?.focus({preventScroll:true});
 updateTimer();
}
function updateTimer(){const next=ANCHOR+(weekIndex()+1)*WEEK,ms=Math.max(0,next-Date.now());
 const d=Math.floor(ms/86400000),h=Math.floor(ms%86400000/3600000),m=Math.floor(ms%3600000/60000),sec=Math.floor(ms%60000/1000);
 $('circuitTimer').textContent=d+'d '+pad(h)+'h '+pad(m)+'m';
 $('circuitResetWhen').textContent=window.codexTime.format(next,{weekday:'short',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false,timeZoneName:'short'},locale());
}
page.querySelectorAll('[data-circuit-path]').forEach(b=>b.addEventListener('click',()=>{
 if(mode!==b.dataset.circuitPath){mode=b.dataset.circuitPath;pageOffset=0;selected='';window.codexPreferences.write(PREF,mode);render();}
}));
$('circuitRewardSelect').addEventListener('change',e=>{selected=e.target.value;renderLookup();});
$('circuitPrevious').addEventListener('click',()=>{pageOffset=Math.max(0,pageOffset-CYCLE[mode]);render();});
$('circuitToday').addEventListener('click',()=>{pageOffset=0;render();});
$('circuitNext').addEventListener('click',()=>{pageOffset+=CYCLE[mode];render();});
document.addEventListener('codex-language-changed',render);document.addEventListener('codex-timezone-change',render);
document.addEventListener('calculator-view-change',watch);
let last=weekIndex(),timer;
function watch(){
 clearInterval(timer);
 if(document.hidden||document.documentElement.dataset.calculatorView!=='circuit')return;
 last=weekIndex();render();
 timer=setInterval(()=>{const now=weekIndex();if(now!==last){last=now;render()}else updateTimer()},30000);
}
document.addEventListener('visibilitychange',watch);
})();
