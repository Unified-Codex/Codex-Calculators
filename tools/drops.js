
(()=>{'use strict';
const app=document.getElementById('dropsApp');if(!app)return;
const $=id=>document.getElementById(id);
const RAW='https://raw.githubusercontent.com/WFCD/warframe-drop-data/main/data/all.json';
const INFO='https://raw.githubusercontent.com/WFCD/warframe-drop-data/main/data/info.json';
const CHECK='codex-drops-last-check-v2', CACHE='codex-drop-database-v2';
const CACHE_URL=new URL('./data/browser-drop-cache-v2.json',location.href).href,LOCAL='./data/drops.json';
const categories=['All','Missions','Relics','Bounties','Enemy Drops','Dynamic Rewards','Keys','Sorties'];
let catalog=null,rows=[],matches=[],limit=50,selected='All',active=false,started=false,busy=false,searchTimer=0;
const clean=value=>String(value??'').trim().replace(/\s+/g,' ');
const el=(tag,klass,value)=>{const x=document.createElement(tag);if(klass)x.className=klass;if(value!==undefined)x.textContent=value;return x;};
const num=x=>typeof x==='number'&&Number.isFinite(x)?x:typeof x==='string'&&/^\d+(?:\.\d+)?$/.test(x)?Number(x):null;
const fmt=n=>n.toLocaleString('en-US',{maximumFractionDigits:2});
function percent(value){if(value>0&&value<.005)return '<0.01%';if(value<100&&value>99.99)return '99.99%';return value.toFixed(2)+'%';}
const overall=row=>row[0]==='Enemy Drops'&&!Number.isFinite(row[6])?null:Number.isFinite(row[6])?row[4]*row[6]/100:row[4];
const okay=(data,min=15)=>data?.schema===2&&Array.isArray(data.rows)&&data.rows.length>=min&&data.rows.every(row=>Array.isArray(row)&&row.length>=8&&typeof row[0]==='string'&&typeof row[1]==='string'&&row[1].trim()!==''&&!/^(enemy|unknown|source)$/i.test(row[1].trim())&&typeof row[3]==='string'&&Number.isFinite(row[4])&&row[4]>0&&row[4]<=100&&(row[6]===null||(Number.isFinite(row[6])&&row[6]>0&&row[6]<=100)));
function setStatus(msg){$('ddStatus').textContent=msg;}
function priority(data){return data?.sample?1:data?.partial?2:3;}
function display(data,label){
 if(!okay(data))return false;
 // A partial mirror must never replace the complete validated DE catalog, even
 // when the mirror happens to contain more rows.
 if(catalog&&priority(data)<priority(catalog))return false;
 if(catalog&&priority(data)===priority(catalog)&&catalog.source_hash===data.source_hash)return false;
 catalog=data;rows=data.rows;
 $('ddRows').textContent=fmt(rows.length);$('ddSources').textContent=fmt(new Set(rows.map(r=>r[1])).size);
 $('ddUpdated').textContent=data.source_date||'Not listed';
 const coverage=data.sample?'Bundled preview only; this is NOT the full database. ':data.partial?'WFCD mirror: partial category coverage. Run the GitHub DE refresh workflow for the complete official tables, including enemy resource tables. ':'Complete parsed DE table. ';
 $('ddDetails').textContent='Source update: '+(data.source_date||'not specified')+'. '+coverage+'DE notes that its tables may not include every game system or hotfix.';
 setStatus(label+' · '+fmt(rows.length)+' entries'+(data.partial||data.sample?' · incomplete':''));search();return true;
}
function search(){if(!catalog)return;
 const q=clean($('ddSearch').value).toLowerCase(),scope=$('ddScope').value,min=Number($('ddMinimum').value)||0,sort=$('ddSort').value;
 const scored=[];
 for(const row of rows){
  const known=overall(row);if((selected!=='All'&&row[0]!==selected)||(min>0&&(known===null||known<min)))continue;
  const item=row[3].toLowerCase(),src=row[1].toLowerCase(),context=(row[2]||'').toLowerCase(),kind=(row[7]||'').toLowerCase();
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
function paint(){const out=$('ddResults');out.replaceChildren();
 if(!matches.length){out.append(el('div','dd-empty',catalog?.partial?'No matches in the partial mirror. For full enemy/resource coverage, run the daily DE refresh workflow.':'No matching results. Try another search or category.'));$('ddMore').hidden=true;$('ddResultCount').textContent='No matches';return;}
 const frag=document.createDocumentFragment();
 for(const row of matches.slice(0,limit)){
  const [category,source,context,item,conditional,rarity,tableChance,kind]=row;
  const actual=overall(row),shown=actual??conditional,enemy=category==='Enemy Drops',combined=enemy&&Number.isFinite(tableChance);
  const card=el('article','dd-entry'),body=el('div','dd-entry-body'),top=el('div','dd-entry-tags'),meta=el('div','dd-meta'),right=el('div','dd-rate');
  top.append(el('span','dd-group',category));if(kind)top.append(el('span','dd-kind',kind));
  body.append(top,el('h3','',item));
  const sourceLine=el('div','dd-entry-source');sourceLine.append(el('span','dd-source-prefix',enemy?'Enemy / source: ':'Source: '),el('strong','',source));body.append(sourceLine);
  if(context)meta.append(el('span','dd-context',context));
  if(combined){
   const breakdown=el('div','dd-breakdown');
   breakdown.append(el('span','',''+(kind||'Drop')+' table: '+percent(tableChance)));
   breakdown.append(el('span','dd-times','×'));
   breakdown.append(el('span','',item+' in table: '+percent(conditional)));
   body.append(breakdown);
  }else if(enemy){
   meta.append(el('span','','Within-table chance: '+percent(conditional)));
   meta.append(el('span','dd-unknown','Table-roll chance not provided; overall odds unknown'));
  }
  if(rarity)meta.append(el('span','dd-rarity','DE rarity: '+rarity));
  if(meta.childNodes.length)body.append(meta);
  right.append(el('strong','',percent(shown)),el('span','',combined?'Overall per enemy':enemy?'Within-table only':'Per reward roll'));
  if(enemy&&!combined)right.classList.add('dd-rate-conditional');
  if(actual!==null){const bar=el('div','dd-bar'),fill=el('i');fill.style.width=Math.min(100,Math.max(0,actual))+'%';bar.append(fill);right.append(bar);}
  card.append(body,right);frag.append(card);
 }
 out.append(frag);$('ddMore').hidden=limit>=matches.length;
 $('ddResultCount').textContent='Showing '+fmt(Math.min(limit,matches.length))+' of '+fmt(matches.length)+' results';
}
for(const c of categories){const button=el('button','dd-chip',c);button.type='button';button.dataset.category=c;button.setAttribute('aria-pressed',String(c==='All'));button.addEventListener('click',()=>{selected=c;for(const b of $('ddCategories').children)b.setAttribute('aria-pressed',String(b===button));search();});$('ddCategories').append(button);}
$('ddSearch').addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(search,130);});
for(const id of ['ddScope','ddSort','ddMinimum'])$(id).addEventListener('change',search);
$('ddClear').addEventListener('click',()=>{$('ddSearch').value='';search();$('ddSearch').focus();});
$('ddMore').addEventListener('click',()=>{limit+=50;paint();});
$('ddRefresh').addEventListener('click',()=>refresh(true));
function getCheck(){try{return Number(localStorage.getItem(CHECK))||0;}catch{return 0;}}
function setCheck(){try{localStorage.setItem(CHECK,String(Date.now()));}catch{}}
async function storageRead(){try{if(!('caches' in window))return null;const cache=await caches.open(CACHE);const r=await cache.match(CACHE_URL);return r?.ok?await r.json():null;}catch{return null;}}
async function storageWrite(data){try{if(!okay(data,1500)||!('caches' in window))return;const cache=await caches.open(CACHE);await cache.put(CACHE_URL,new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json'}}));}catch{}}
async function getJSON(url){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);try{const r=await fetch(url,{cache:'no-store',signal:controller.signal});if(!r.ok)throw Error('HTTP '+r.status);return await r.json();}finally{clearTimeout(timer);}}
function convertMirror(all,meta){
 const items=[],seen=new Set(),counts={};
 function add(group,source,context,item,p,rarity,table,kind=''){
  const n=num(p),t=num(table);source=clean(source);item=clean(item);
  if(!item||!source||/^(enemy|unknown|source)$/i.test(source)||n===null||n<=0||n>100)return;
  const row=[group,source,clean(context),item,n,clean(rarity)||'Unspecified',t,kind];
  const key=JSON.stringify(row);if(!seen.has(key)){seen.add(key);items.push(row);counts[group]=(counts[group]||0)+1;}
 }
 function walk(group,source,context,entries,table,kind=''){
  if(Array.isArray(entries)){for(const v of entries){
   if(!v||typeof v!=='object')continue;
   if(v.itemName||v.modName||v.item)add(group,source,[context,v.stage||''].filter(Boolean).join(' · '),v.itemName||v.modName||v.item,v.chance,v.rarity,table,kind);
   else if(v.rewards)walk(group,source,context,v.rewards,table,kind);
  }}else if(entries&&typeof entries==='object')for(const [key,value] of Object.entries(entries))walk(group,source,[context,key.length===1?'Rotation '+key:key].filter(Boolean).join(' · '),value,table,kind);
 }
 for(const [planet,places] of Object.entries(all.missionRewards||{}))for(const [name,entry] of Object.entries(places||{}))if(entry?.rewards)walk('Missions',planet+'/'+name+(entry.gameMode?' ('+entry.gameMode+')':''),'',entry.rewards,null);
 for(const r of all.relics||[])if(r?.tier&&r?.relicName)walk('Relics',r.tier+' '+r.relicName+' Relic ('+(r.state||'Intact')+')','',r.rewards,null);
 for(const r of all.transientRewards||[])walk('Dynamic Rewards',r.objectiveName||r.name,'',r.rewards,null);
 walk('Sorties','Sorties','',all.sortieRewards||[],null);
 for(const x of all.enemyModTables||[])walk('Enemy Drops',x.enemyName,'',x.mods,x.enemyModDropChance,'Mod');
 for(const x of all.enemyBlueprintTables||[])walk('Enemy Drops',x.enemyName,'',x.items,x.enemyItemDropChance,'Blueprint/Item');
 for(const x of all.miscItems||[])walk('Enemy Drops',x.enemyName,'',x.items,x.enemyItemDropChance,'Additional Item');
 for(const [key,location] of Object.entries({cetusBountyRewards:'Cetus',solarisBountyRewards:'Orb Vallis',deimosRewards:'Cambion Drift',zarimanRewards:'Zariman',entratiLabRewards:'Albrecht’s Laboratories',hexRewards:'1999'})){
  for(const bounty of all[key]||[])walk('Bounties',location+' · '+(bounty.bountyLevel||bounty.name||'Bounty'),'',bounty.rewards,null);
 }
 for(const entry of all.keyRewards||[])walk('Keys',entry.objectiveName||entry.name||'Key rewards','',entry.rewards,null);
 // Some mirrors store the resource/sigil records by item instead of by enemy.
 // In that case the source MUST come from each nested enemy object. We never
 // substitute the meaningless source label 'Enemy'.
 for(const [key,kind] of Object.entries({resourceByAvatar:'Resource',sigilByAvatar:'Sigil',additionalItemByAvatar:'Additional Item',relicByAvatar:'Relic'})){
  for(const record of all[key]||[]){
   const reward=record.itemName||record.resourceName||record.sigilName||record.relicName||record.item||record.name;
   if(Array.isArray(record.enemies)&&reward){
    for(const enemy of record.enemies){
     const src=enemy.enemyName||enemy.avatarName||enemy.sourceName;
     const table=enemy.enemyResourceDropChance??enemy.resourceDropChance??enemy.enemyItemDropChance??enemy.dropChance;
     add('Enemy Drops',src,'',reward,enemy.chance,enemy.rarity,table,kind);
    }
   }else{
    const src=record.enemyName||record.avatarName||record.sourceName;
    const table=record.enemyResourceDropChance??record.resourceDropChance??record.enemyItemDropChance??record.dropChance;
    if(src)walk('Enemy Drops',src,'',record.items||record.resources||record.rewards||[],table,kind);
   }
  }
 }
 if(items.length<1500)throw Error('Insufficient WFCD mirror records: '+items.length);
 const modified=num(meta?.modified);const source_date=modified?new Date(modified).toLocaleDateString('en-US',{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'}):'';
 return {schema:2,partial:true,source:'Digital Extremes (WFCD mirror with partial category coverage)',source_date,source_hash:'wfcd-'+(meta?.hash||items.length),checked_at:new Date().toISOString(),coverage:counts,rows:items};
}
async function refresh(manual=false){
 if(busy||!active&&!manual)return;
 if(!manual&&catalog?.rows.length>=1500&&getCheck()&&Date.now()-getCheck()<86400000)return;
 busy=true;$('ddRefresh').disabled=true;setStatus('Checking DE data…');
 try{
  let local=null;try{local=await getJSON(LOCAL);}catch{}
  if(okay(local,10000)&&!local.partial&&!local.sample){
   display(local,'Official DE catalog');await storageWrite(local);setCheck();return;
  }
  // The mirror is incomplete, most notably around resources. Mark it as such
  // and never let it overwrite an official catalog already in the browser.
  if(catalog&&!catalog.partial&&!catalog.sample){setCheck();return;}
  const [all,meta]=await Promise.all([getJSON(RAW),getJSON(INFO).catch(()=>null)]);
  const normalized=convertMirror(all,meta);
  if(display(normalized,'DE data via WFCD (partial)'))await storageWrite(normalized);
  setCheck();
 }catch(error){setStatus(catalog?'Data source unavailable · showing last saved copy':'Unable to load full data · try again online');}
 finally{busy=false;$('ddRefresh').disabled=false;}
}
async function start(){if(started)return;started=true;
 const saved=await storageRead();if(okay(saved))display(saved,saved.partial?'WFCD mirror (partial)':'Cached official DE data');
 try{const bundled=await getJSON(LOCAL);if(okay(bundled))display(bundled,bundled.sample?'Bundled preview':'Official DE catalog');}catch{}
 if(!catalog)$('ddResults').replaceChildren(el('div','dd-empty','Loading drop data. Connect once to cache the available tables.'));
 if(!catalog||catalog.sample||Date.now()-getCheck()>=86400000)refresh();
}
document.addEventListener('calculator-view-change',event=>{active=event.detail?.view==='drops';if(active)start();});
active=document.documentElement.getAttribute('data-calculator-view')==='drops';if(active)start();
})();
