
(()=>{'use strict';
const app=document.getElementById('dropsApp');if(!app)return;
const $=id=>document.getElementById(id);
const LOCAL='./data/drops.json';
const language=()=>window.codexResolvedLanguage?.()||'en';
const labels=()=> (window.codexDropLabels[language()]||window.codexDropLabels.en).split('|');
const corrections=()=> (window.codexDropHotfixLabels[language()]||window.codexDropHotfixLabels.en).split('|');
let fixes=corrections(),words=labels(),lastCheck=0,stale=false;
const categories=['All','Missions','Relics','Bounties','Enemy Drops','Dynamic Rewards','Keys','Sorties'];
let catalog=null,rows=[],matches=[],limit=50,selected='All',busy=false,searchTimer=0;
const clean=value=>String(value??'').trim().replace(/\s+/g,' ');
const el=(tag,klass,value)=>{const x=document.createElement(tag);if(klass)x.className=klass;if(value!==undefined)x.textContent=value;return x;};

const fmt=n=>n.toLocaleString(language(),{maximumFractionDigits:2});
function percent(value){if(value>0&&value<.005)return '<0.01%';if(value<100&&value>99.99)return '99.99%';return value.toFixed(2)+'%';}
const chanceFor=row=>row.pending?null:row[0]==='Enemy Drops'&&!Number.isFinite(row[6])?null:Number.isFinite(row[6])?row[4]*row[6]/100:row[4];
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
 for(const row of matches.slice(start,limit)){
  const [category,source,context,item,conditional,rarity,tableChance,kind]=row;
  const actual=overall(row),shown=actual??conditional,enemy=category==='Enemy Drops',combined=enemy&&Number.isFinite(tableChance);
  const card=el('article','dd-entry'),body=el('div','dd-entry-body'),top=el('div','dd-entry-tags'),meta=el('div','dd-meta'),right=el('div','dd-rate');
  top.append(el('span','dd-group',category));if(row.retired)top.append(el('span','dd-kind',fixes[1]));if(kind)top.append(el('span','dd-kind',kind));
  body.append(top,el('h3','',item));
  const sourceLine=el('div','dd-entry-source');sourceLine.append(el('span','dd-source-prefix',words[6]+': '),el('strong','',source));body.append(sourceLine);
  if(row.pending){
   right.append(el('strong','','—'),el('span','',fixes[2]));
   card.append(body,right);frag.append(card);continue;
  }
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
   const breakdown=el('div','dd-breakdown');
   breakdown.append(el('span','',words[7]+': '+percent(tableChance)));
   breakdown.append(el('span','dd-times','×'));
   breakdown.append(el('span','',words[8]+': '+percent(conditional)));
   body.append(breakdown);
  }else if(enemy){
   meta.append(el('span','',words[8]+': '+percent(conditional)));
   meta.append(el('span','dd-unknown',words[11]));
  }
  if(rarity)meta.append(el('span','dd-rarity',words[12]+': '+rarity));
  if(meta.childNodes.length)body.append(meta);
  right.append(el('strong','',percent(shown)),el('span','',combined?words[9]:enemy?words[8]:words[10]));
  if(enemy&&!combined)right.classList.add('dd-rate-conditional');
  if(actual!==null){const bar=el('div','dd-bar'),fill=el('i');fill.style.width=Math.min(100,Math.max(0,actual))+'%';bar.append(fill);right.append(bar);}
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
async function getJSON(url,manual){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);try{const r=window.codexPublicCatalog?await window.codexPublicCatalog('drops',manual,controller.signal):await fetch(url,{cache:manual?'reload':'no-cache',signal:controller.signal});if(!r.ok)throw Error('HTTP '+r.status);return {data:await r.json(),fallback:r.headers.get('X-Codex-Stale')==='1',checked:Number(r.headers.get('X-Codex-Cached-At'))||Date.now()};}finally{clearTimeout(timer);}}
async function refresh(manual=false){
 if(busy||(!manual&&!stale&&catalog&&Date.now()-lastCheck<86400000))return;
 busy=true;$('ddRefresh').disabled=true;setStatus(words[2]);
 try{const {data,fallback,checked}=await getJSON(LOCAL,manual);
  stale=fallback;
  if(!fallback||!catalog)display(window.decodeCodexDrops(data));else summary();
  if(!fallback)lastCheck=checked;}
 catch{stale=true;setStatus(words[catalog?13:3]);if(!catalog)$('ddResults').replaceChildren(el('div','dd-empty',words[3]));}
 finally{busy=false;$('ddRefresh').disabled=false;}
}
document.addEventListener('codex-language-changed',()=>{words=labels();if(catalog){summary();paint();}else setStatus(words[busy?2:3]);});
window.addEventListener('online',()=>{if(stale&&document.documentElement.dataset.calculatorView==='drops')refresh(true)});
document.addEventListener('calculator-view-change',e=>{if(e.detail?.view==='drops')refresh();});
if(document.documentElement.dataset.calculatorView==='drops')refresh();
})();
