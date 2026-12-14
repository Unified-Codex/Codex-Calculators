
(()=>{'use strict';
const app=document.getElementById('dropsApp');if(!app)return;
const $=id=>document.getElementById(id);
const language=()=>window.codexResolvedLanguage?.()||'en';
const labels=()=> (window.codexDropLabels[language()]||window.codexDropLabels.en).split('|');
const chanceLabels=()=> (window.codexDropChanceLabels[language()]||window.codexDropChanceLabels.en).split('|');
const corrections=()=> (window.codexDropHotfixLabels[language()]||window.codexDropHotfixLabels.en).split('|');
let fixes=corrections(),words=labels(),lastCheck=0,stale=false;
const categories=['All','Missions','Relics','Bounties','Enemy Drops','Dynamic Rewards','Keys','Sorties'];
let catalog=null,rows=[],matches=[],limit=50,selected='All',busy=false,searchTimer=0;
const clean=value=>String(value??'').trim().replace(/\s+/g,' ');
const el=(tag,klass,value)=>{const x=document.createElement(tag);if(klass)x.className=klass;if(value!==undefined)x.textContent=value;return x;};

const fmt=n=>n.toLocaleString(language(),{maximumFractionDigits:2});
const {percent,displayPercent,chanceFor,details,perKill}=window.codexDropOdds;
const rateLabel=row=>row[0]!=='Enemy Drops'?words[10]:!Number.isFinite(row[6])?words[8]:perKill(row)?words[9]:words[10];
const dialog=$('ddChance');
let chanceWords=chanceLabels(),openRow=null;
$('ddChanceHint').textContent=chanceWords[15];
function ratioText(rate,unit){
 if(!rate.oneIn)return chanceWords[9];
 if(rate.oneIn==='1')return chanceWords[14];
 const [whole,fraction]=rate.oneIn.split('.');
 const locale=language();
 let n=BigInt(whole).toLocaleString(locale);
 if(fraction){
  // Do not round the reciprocal a second time when localizing a near-certain roll.
  const formatter=new Intl.NumberFormat(locale);
  const separator=formatter.formatToParts(1.1).find(part=>part.type==='decimal').value;
  n+=separator+fraction.replace(/\d/g,digit=>formatter.format(digit));
 }
 return (rate.approximate?'≈ ':'')+chanceWords[unit].replace('{n}',n);
}
function showRates(row){
 const [category,source,context,item,conditional,,tableChance,kind]=row;
 const {unit,boosted,railjack,conditionalOnly,rates}=details(row);
 const enemy=category==='Enemy Drops';
 $('ddChanceLabel').textContent=chanceWords[0];
 $('ddChanceClose').setAttribute('aria-label',chanceWords[1]);
 $('ddChanceTitle').textContent=item;
 const origin=$('ddChanceSource');
 origin.replaceChildren(el('bdi','',source));
 for(const part of [context,kind,row.tableNumber?'#'+fmt(row.tableNumber):'']){
  if(part&&part!==source)origin.append(' · ',el('bdi','',part));
 }
 const math=$('ddChanceMath');
 math.replaceChildren();
 function term(label,value){
  const cell=el('div','dd-odds-term');
  const number=el('strong','',value);
  number.dir='ltr';
  cell.append(el('span','',label),number);
  math.append(cell);
 }
 if(enemy&&!conditionalOnly){
  term(words[7],percent(tableChance));
  math.append(el('span','dd-odds-sign','×'));
  term(words[8],percent(conditional));
  math.append(el('span','dd-odds-sign','='));
  term(rateLabel(row),rates[0].percent);
 }
 math.hidden=!math.childElementCount;
 const rows=$('ddChanceRows');
 rows.replaceChildren();
 function add(mode,label,rate){
  const entry=el('li','dd-odds-row');
  entry.dataset.mode=mode;
  const name=el('div','dd-odds-name',label);
  if(rate.factor>1)name.append(el('bdi','dd-odds-factor',rate.factor+'×'));
  const odds=el('div','dd-odds-value');
  const value=el('strong','dd-odds-percent',rate.percent);
  value.dir='ltr';
  odds.append(value,el('span','dd-odds-ratio',ratioText(rate,unit==='kills'?6:unit==='drops'?7:8)));
  entry.append(name,odds);
  rows.append(entry);
 }
 add('base',conditionalOnly?words[8]:enemy?chanceWords[2]:words[10],rates[0]);
 if(boosted){
  if(!railjack)add('steel',chanceWords[3],rates[1]);
  add('booster',chanceWords[4],rates[1]);
  if(!railjack)add('both',chanceWords[5],rates[2]);
 }
 const note=$('ddChanceNote');
 const average=rates[0].oneIn&&rates[0].oneIn!=='1';
 const slots=row.slots?chanceWords[17].replace('{n}',fmt(row.slots.length)):'';
 const model=conditionalOnly?chanceWords[10]:railjack?chanceWords[16]:boosted?chanceWords[11]:'';
 note.textContent=[slots,model,average?chanceWords[12]:''].filter(Boolean).join(' ');
 note.hidden=!note.textContent;
}
function openChance(row){
 openRow=row;
 showRates(row);
 dialog.showModal();
 dialog.scrollTop=0;
}
$('ddChanceClose').onclick=()=>dialog.close();
dialog.addEventListener('click',event=>{
 if(event.target!==dialog)return;
 const rect=dialog.getBoundingClientRect();
 if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();
});
dialog.addEventListener('close',()=>{
 // Rapid reopen and close can queue two events for the same dialog.
 if(dialog.open||!openRow)return;
 // A language change redraws the trigger while the browser's modal is open.
 const index=matches.indexOf(openRow);
 openRow=null;
 if(document.documentElement.dataset.calculatorView==='drops')($('ddRate'+index)||$('ddSearch')).focus({preventScroll:true});
});
function setStatus(msg){$('ddStatus').textContent=msg;}
const overall=row=>row.odds;
function summary(){
 fixes=corrections();
 $('ddHotfix').hidden=!catalog.hotfix;
 $('ddHotfix').textContent=catalog.hotfix?fixes[0]:'';
 $('ddRows').textContent=fmt(catalog.rows.length);
 $('ddSources').textContent=fmt(catalog.sources);
 $('ddUpdated').textContent=catalog.source_date||'—';
 $('ddDetails').textContent=words[5]+': '+(catalog.source_date||'—')+(catalog.tauFallback?' · Tau / Fornax 2026-12-09':'');
 setStatus(stale?words[13]:words[4]+' · '+fmt(catalog.rows.length));
}
function display(data){
 globalThis.codexCatalog.drops(data);
 data.hotfix=globalThis.codexDropHotfix.apply(data);
 // Supplement older validated offline catalogs until the daily feed includes Tau.
 const tau=window.codexFornax;
 const aliases=new Map();
 const known=new Set(data.rows.filter(row=>row[0]==='Bounties').map(row=>row[1]));
 for(const hub of tau.hubs)for(const i of tau.levels.keys()){
   const source=tau.source(hub,i);
   aliases.set(source,hub.name);
   if(known.has(source))continue;
   data.tauFallback=true;
   data.sections?.push([data.rows.length,source]);
   for(const [item,p] of tau.rewards(hub,i)){
     data.rows.push(['Bounties',source,'Final stage',item,p,p<10?'Rare':'Uncommon',null,hub.name]);
     data.coverage.Bounties++;
   }
 }
 // Keep every source slot and its original probability. Group only within one table.
 const distinct=[],groups=new Map(),sections=data.sections||[];
 const lowercase=new Map();
 function lower(s){
   if(!s)return '';
   if(!lowercase.has(s))lowercase.set(s,s.toLowerCase());
   return lowercase.get(s);
 }
 const tableCounts=new Map(),tableNumbers=new Map();
 for(const [start] of sections){
   const r=data.rows[start],key=JSON.stringify([r[0],r[1]]);
   const n=(tableCounts.get(key)||0)+1;
   tableNumbers.set(start,[key,n]);tableCounts.set(key,n);
 }
 let section=-1,previousSource;
 for(const [i,row] of data.rows.entries()){
  if(sections[section+1]?.[0]===i){section++;groups.clear()}
  // Older caches lack table boundaries. Never invent global slot numbers.
   if(!sections.length){
     const source=JSON.stringify([row[0],row[1],row[7]]);
     if(source!==previousSource)groups.clear();
     previousSource=source;
   }
   const key=JSON.stringify(row),first=groups.get(key);
  const slot=i-(sections[section]?.[0]||0)+1;
  if(first){(first.slots??=[first.slot]).push(slot);continue}
  groups.set(key,row);distinct.push(row);row.section=sections[section]?.[1];row.slot=slot;
  const table=tableNumbers.get(sections[section]?.[0]);
  if(table&&tableCounts.get(table[0])>1)row.tableNumber=table[1];
  row.odds=chanceFor(row);
  row.lookup=[row[3],row[1],row[2],row[7]||aliases.get(row[1])].map(lower);
 }
 data.sources=new Set(data.rows.map(r=>r[1])).size;
 // A refresh may have finished while the previous catalog was being read.
 // A source slot can change or disappear, so never leave stale odds open.
 if(dialog.open)dialog.close();
 catalog=data;rows=distinct;summary();search();
}
function search(){if(!catalog)return;
 const q=clean($('ddSearch').value).toLowerCase(),scope=$('ddScope').value,min=Number($('ddMinimum').value)||0,sort=$('ddSort').value;
 if(!q&&!min&&selected==='All'&&!['low','high','name'].includes(sort)){matches=rows;limit=50;paint();return}
 const scored=[];
 for(const row of rows){
  const known=overall(row);if((selected!=='All'&&row[0]!==selected)||(min>0&&(known===null||known<min)))continue;
  const [item,src,context,kind]=row.lookup;
  if(q&&!(scope==='item'?item.includes(q):scope==='source'?(src.includes(q)||context.includes(q)||kind.includes(q)):(item.includes(q)||src.includes(q)||context.includes(q)||kind.includes(q))))continue;
  const score=q?(item===q?6:item.startsWith(q)?5:src===q?4:item.includes(q)?3:src.startsWith(q)?2:1):0;
  scored.push([row,score]);
 }
 if(sort==='high')scored.sort((a,b)=>(overall(b[0])??-1)-(overall(a[0])??-1));
 else if(sort==='low')scored.sort((a,b)=>(overall(a[0])??Infinity)-(overall(b[0])??Infinity));
 else if(sort==='name')scored.sort((a,b)=>a[0][3].localeCompare(b[0][3]));
 else if(q)scored.sort((a,b)=>b[1]-a[1]||((overall(b[0])??-1)-(overall(a[0])??-1)));
 matches=scored.map(x=>x[0]);limit=50;paint();
}
function paint(start=0){const out=$('ddResults');if(!start)out.replaceChildren();
 if(!matches.length){out.append(el('div','dd-empty',words[1]));$('ddMore').hidden=true;$('ddResultCount').textContent=words[1];return;}
 const frag=document.createDocumentFragment();
 let index=start;
 for(const row of matches.slice(start,limit)){
  const [category,source,context,item,conditional,rarity,tableChance,kind]=row;
  const actual=overall(row),shown=displayPercent(row),enemy=category==='Enemy Drops',combined=enemy&&Number.isFinite(tableChance);
  const id='ddRate'+index++;
  const card=el('article','dd-entry'),body=el('div','dd-entry-body'),top=el('div','dd-entry-tags'),meta=el('div','dd-meta'),right=el(row.pending?'div':'button','dd-rate');
  top.append(el('span','dd-group',category));if(row.retired)top.append(el('span','dd-kind',fixes[1]));if(kind)top.append(el('span','dd-kind',kind));
  body.append(top,el('h3','',item));
  const sourceLine=el('div','dd-entry-source');sourceLine.append(el('span','dd-source-prefix',words[6]+': '),el('strong','',source));body.append(sourceLine);
  if(row.pending){
   right.append(el('strong','','—'),el('span','',fixes[2]));
   card.append(body,right);frag.append(card);continue;
  }
  right.id=id;
  right.type='button';
  right.setAttribute('aria-haspopup','dialog');
  right.setAttribute('aria-controls','ddChance');
  right.setAttribute('aria-label',[shown,rateLabel(row),item,source,chanceWords[13]].join(' · '));
  right.onclick=()=>openChance(row);
  if(row.tableNumber)meta.append(el('span','dd-context','#'+fmt(row.tableNumber)));
  if(row.slots&&!row.section){
   meta.append(el('span','',words[6]+' ×'+fmt(row.slots.length)));
  }else if(row.slots){
   const slots=el('details','dd-meta');
   slots.append(el('summary','',words[6]+' ×'+fmt(row.slots.length)),el('span','',(row.section||'')+' #'+row.slots.join(', #')));
   body.append(slots);
  }
  if(context)meta.append(el('span','dd-context',context));
  if(combined){
   // The component percentages activate the same button without extra tab stops.
   const breakdown=el('label','dd-breakdown');
   breakdown.htmlFor=id;
   breakdown.append(el('span','',words[7]+': '+percent(tableChance)));
   breakdown.append(el('span','dd-times','×'));
   breakdown.append(el('span','',words[8]+': '+percent(conditional)));
   body.append(breakdown);
  }else if(enemy){
   const label=el('label','',words[8]+': '+percent(conditional));
   label.htmlFor=id;
   meta.append(label);
   meta.append(el('span','dd-unknown',words[11]));
  }
  if(rarity)meta.append(el('span','dd-rarity',words[12]+': '+rarity));
  if(meta.childNodes.length)body.append(meta);
  right.append(el('strong','',shown),el('span','',rateLabel(row)));
  if(enemy&&!combined)right.classList.add('dd-rate-conditional');
  if(actual!==null){const bar=el('i','dd-bar'),fill=el('i');fill.style.width=Math.min(100,Math.max(0,actual))+'%';bar.append(fill);right.append(bar);}
  card.append(body,right);frag.append(card);
 }
 out.append(frag);$('ddMore').hidden=limit>=matches.length;
 $('ddResultCount').textContent=words[0].replace('{n}',fmt(Math.min(limit,matches.length))).replace('{total}',fmt(matches.length));
}
for(const c of categories){const button=el('button','dd-chip',c);button.type='button';button.dataset.category=c;button.setAttribute('aria-pressed',String(c==='All'));button.addEventListener('click',()=>{selected=c;for(const b of $('ddCategories').children)b.setAttribute('aria-pressed',String(b===button));search();});$('ddCategories').append(button);}
$('ddSearch').addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(search,130);});
for(const id of ['ddScope','ddSort','ddMinimum'])$(id).addEventListener('change',search);
$('ddClear').addEventListener('click',()=>{$('ddSearch').value='';search();$('ddSearch').focus();});
$('ddMore').addEventListener('click',()=>{limit+=50;paint(limit-50);});
$('ddRefresh').addEventListener('click',()=>refresh(true));
async function getJSON(manual){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
 try{
  const r=await window.codexPublicCatalog('drops',manual,controller.signal);
  if(!r.ok)throw Error('HTTP '+r.status);
  return {data:await r.json(),fallback:r.headers.get('X-Codex-Stale')==='1',checked:Number(r.headers.get('X-Codex-Cached-At'))||Date.now()};
 }finally{clearTimeout(timer)}
}
async function refresh(manual=false){
 const age=Date.now()-lastCheck;
 if(busy||(!manual&&!stale&&catalog&&age>=0&&age<86400000))return;
 busy=true;$('ddRefresh').disabled=true;setStatus(words[2]);
 try{const {data,fallback,checked}=await getJSON(manual);
  stale=fallback;
  if(!fallback||!catalog)display(window.decodeCodexDrops(data));else summary();
  if(!fallback)lastCheck=checked;}
 catch{stale=true;setStatus(words[catalog?13:3]);if(!catalog)$('ddResults').replaceChildren(el('div','dd-empty',words[3]));}
 finally{busy=false;$('ddRefresh').disabled=false;}
}
document.addEventListener('codex-language-changed',()=>{
 words=labels();chanceWords=chanceLabels();$('ddChanceHint').textContent=chanceWords[15];
 if(catalog){summary();paint();}else setStatus(words[busy?2:3]);
 if(dialog.open&&openRow)showRates(openRow);
});
window.addEventListener('online',()=>{if(stale&&document.documentElement.dataset.calculatorView==='drops')refresh(true)});
document.addEventListener('calculator-view-change',e=>{
 if(e.detail?.view==='drops')refresh();
 else if(dialog.open)dialog.close();
});
if(document.documentElement.dataset.calculatorView==='drops')refresh();
})();
