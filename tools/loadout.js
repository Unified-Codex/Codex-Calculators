
/* Loadout Randomizer — no user identity, login or tracking. */
(()=>{'use strict';
const app=document.getElementById('loadoutApp');if(!app)return;
const $=id=>document.getElementById(id);
const CAT=['warframe','primary','secondary','melee','companion','archgun'];
const MIN=globalThis.codexCatalog.equipment;
const language=()=>window.codexResolvedLanguage?.()||'en';
const tr=k=>window.loadoutWords[k][language()];
const KEY='codex-loadout-settings-v1',CATALOG_KEY='codex-loadout-catalog-v2',CHECK_KEY='codex-loadout-last-check-v1';
const MODS=[
 ['empty-frame','Must leave two EMPTY mod slots on Warframe'],
 ['no-rivens','No Rivens allowed'],
 ['no-exilus','No Exilus mods on Warframe or weapons'],
 ['no-shards','No Archon Shards allowed'],
 ['no-combined','No combined elemental damage modding'],
 ['no-arcanes','No Arcanes allowed'],
 ['no-companion','No companion allowed'],
 ['no-prime-mods','No Primed mods allowed'],
 ['no-galvanized','No Galvanized mods allowed'],
 ['no-augments','No Warframe augment mods'],
 ['no-aura','No Aura mods'],
 ['no-multishot','No Multishot mods'],
 ['no-incarnon','No Incarnon evolutions'],
 ['no-corrupted','No Corrupted mods'],
 ['no-ability','No Warframe abilities allowed']
];
const dom={status:$('lrDataStatus'),rollAll:$('lrRollAll'),only:[...app.querySelectorAll('input[name="lrOnly"]')],mods:$('lrModifierChoices'),active:$('lrActiveMods'),excludeList:$('lrExcludeList'),excludeCount:$('lrExcludedCount'),category:$('lrExcludeCategory'),search:$('lrExcludeSearch'),more:$('lrMoreItems'),refresh:$('lrRefresh')};
const defaults=()=>({excluded:[],genesis:[],modifiers:[],only:'none',companion:true,archgun:true,locks:[],rolls:{}});
let settings=defaults();let catalog=null,shown=90,checking=false,retry=false,lastStatus=()=>'';
function saved(key){try{return localStorage.getItem(key);}catch{return null;}}
function setSaved(key,val){try{localStorage.setItem(key,val);return true;}catch{return false;}}
function parseJSON(text){try{return JSON.parse(text);}catch{return null;}}
// One roll per equipment family. Preserve true one-off names such as Kuva Bramma.
const PREFIX=/^(?:MK1[-\s]*|Kuva |Tenet |Coda |Prisma |Telos |Synoid |Rakta |Vaykor |Secura |Sancti |Dex |Carmine |Mara |Mutalist |Proboscis )/i;
const SUFFIX=/(?: Prime| Vandal| Wraith| Umbra)$/i;
const NATIVE_INCARNON=new Set(['felarx','innodem','laetum','phenmor','praedos','onos','ruvox','thalys']);
const GENESIS_INCARNON=new Set(window.codexGenesisWeeks.flat().map(n=>n.toLowerCase()));
function familyName(raw,cat){let n=String(raw||'').trim();if(cat==='warframe'&&/^(?:sirius\s*(?:&|and)\s*orion|orion\s*(?:&|and)\s*sirius|sirius|orion)$/i.test(n))return 'Sirius & Orion';if(cat==='warframe'&&/^Excalibur Umbra$/i.test(n))return 'Excalibur';
 let previous='';for(let i=0;i<4&&n!==previous;i++){previous=n;n=n.replace(PREFIX,'').replace(SUFFIX,'').trim();}
 if(cat==='archgun'&&/^Dual Decurions$/i.test(n))n='Dual Decurion';
 return n||String(raw||'').trim();}
function familyKey(cat,name){return cat+'|'+familyName(name,cat).toLocaleLowerCase('en-US');}
function keyOf(cat,obj){return familyKey(cat,obj.name);}
function canonicalExclusions(items){return [...new Set((Array.isArray(items)?items:[]).filter(x=>typeof x==='string'&&x.includes('|')&&CAT.includes(x.split('|')[0])).map(x=>{const [cat,...rest]=x.split('|');return familyKey(cat,rest.join('|'));}))].slice(0,5000);}
function makeFamilies(items,cat){const groups=new Map();for(const item of items){if(!item||typeof item.name!=='string'||typeof item.id!=='string'||item.name.trim().length<2||item.name.length>95||item.id.length>250)continue;
 const names=[item.name,...(Array.isArray(item.aliases)?item.aliases:[])].filter(x=>typeof x==='string'&&x.trim().length>=2);
 const root=familyName(item.name,cat),key=root.toLocaleLowerCase('en-US');
 let group=groups.get(key);if(!group){group={root,all:new Set(),direct:false,source:[]};groups.set(key,group);}
 names.forEach(n=>group.all.add(n.trim()));group.source.push(item.name.trim());if(item.name.trim().toLocaleLowerCase('en-US')===key)group.direct=true;
 }
 return [...groups.values()].map(g=>{const names=[...g.all],single=g.source[0];const specialOnly=/^(?:Kuva |Tenet |Coda )/i.test(single),trueStandalone=new Set(['gotva prime','dakra prime','reaper prime']).has(single.toLowerCase());
 const name=g.direct||names.length>1||(!specialOnly&&!trueStandalone)?g.root:single;
 return {id:'family:'+cat+':'+g.root.toLocaleLowerCase('en-US'),name,aliases:names.filter(x=>x!==name).sort((a,b)=>a.localeCompare(b))};
 }).sort((a,b)=>a.name.localeCompare(b.name));}
function isNative(cat,item){return ['primary','secondary','melee'].includes(cat)&&NATIVE_INCARNON.has(familyName(item?.name||'',cat).toLowerCase());}
function isGenesis(cat,item){return ['primary','secondary','melee'].includes(cat)&&GENESIS_INCARNON.has(familyName(item?.name||'',cat).toLowerCase());}
function currentIncarnon(){return ['primary','secondary','melee'].some(cat=>{if(!enabled(cat)||!catalog)return false;const result=settings.rolls[cat];if(!result)return false;const item=(catalog.categories[cat]||[]).find(i=>keyOf(cat,i)===familyKey(cat,result.name));return item&&!settings.excluded.includes(keyOf(cat,item))&&(isNative(cat,item)||(isGenesis(cat,item)&&settings.genesis.includes(keyOf(cat,item))));});}
function eligibleModifier(id){if(id==='no-incarnon')return currentIncarnon();if(id==='no-companion')return settings.companion;return true;}
function reconcileIncarnonModifier(){
 const excluded=new Set(settings.excluded);
 for(const cat of CAT){
  const item=settings.rolls[cat];
  if(item&&excluded.has(keyOf(cat,item)))settings.rolls[cat]=null;
 }
 settings.locks=settings.locks.filter(cat=>settings.rolls[cat]);
 if(!currentIncarnon())settings.modifiers=settings.modifiers.filter(m=>m!=='no-incarnon');}
function setStatus(value){lastStatus=typeof value==='function'?value:()=>tr(value);dom.status.textContent=lastStatus();}
function loadSettings(){const s=parseJSON(saved(KEY));if(!s||typeof s!=='object')return;settings=defaults();
 settings.excluded=canonicalExclusions(s.excluded);
 settings.genesis=canonicalExclusions(s.genesis);
 settings.modifiers=Array.isArray(s.modifiers)?[...new Set(s.modifiers.filter(x=>MODS.some(m=>m[0]===x)))]:[];
 settings.locks=Array.isArray(s.locks)?s.locks.filter(x=>CAT.includes(x)):[];
 settings.only=['none','primary','secondary','melee'].includes(s.only)?s.only:'none';
 settings.rolls=(s.rolls&&typeof s.rolls==='object')?Object.fromEntries(CAT.map(c=>[c,(s.rolls[c]&&typeof s.rolls[c].name==='string')?{name:s.rolls[c].name.slice(0,95),id:String(s.rolls[c].id||'').slice(0,200)}:null])):{};
 for(const p of ['companion','archgun'])settings[p]=s[p]!==false;
}
function save(){setSaved(KEY,JSON.stringify(settings));}
function validate(data,strict=true){if(!data||typeof data!=='object'||!data.categories||typeof data.categories!=='object')return null;
 const result={schema:2,source:data.source||'WFCD/warframe-items',updated_at:String(data.updated_at||''),categories:{}};
 for(const cat of CAT){const arr=data.categories[cat];if(!Array.isArray(arr))return null;
 const families=makeFamilies(arr,cat);if(!families.length||strict&&families.length<MIN[cat])return null;
 result.categories[cat]=families;
 }return result;
}
function displayCatalog(data,origin){catalog=data;
 // Convert saved variant rolls to the corresponding family, including after a daily refresh.
 for(const cat of CAT){const previous=settings.rolls[cat];if(!previous)continue;const item=data.categories[cat].find(i=>familyKey(cat,i.name)===familyKey(cat,previous.name));if(item||origin!=='starter')settings.rolls[cat]=item?{name:item.name,id:item.id}:null;}
 reconcileIncarnonModifier();save();
 const counts=CAT.map(c=>data.categories[c].length).reduce((a,b)=>a+b,0);
 const stamp=Date.parse(data.updated_at);
 setStatus(()=>[tr('gear')+' · '+counts.toLocaleString(language()),tr(origin),Number.isFinite(stamp)?new Date(stamp).toLocaleDateString(language()):''].filter(Boolean).join(' · '));
 renderSlots();renderMods();renderExcluded();
}
const DAY=86400000;
async function check(force=false){
 if(checking)return;
 const age=Date.now()-Number(saved(CHECK_KEY));
 if(!force&&!retry&&catalog&&age>=0&&age<DAY)return;
 checking=true;dom.refresh.disabled=true;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
 setStatus('checking');
 try{
  const r=await fetch('./data/loadouts.json',{cache:force?'reload':'no-cache',signal:controller.signal});
  if(!r.ok)throw Error();
  const data=validate(globalThis.codexCatalog.loadouts(await r.json()));
  if(!data)throw Error();
  retry=r.headers.get('X-Codex-Stale')==='1';
  if(retry){
   if(!catalog||!saved(CATALOG_KEY))displayCatalog(data,'saved');
   setStatus('stale');return;
  }
  displayCatalog(data,'daily');
  if(setSaved(CATALOG_KEY,JSON.stringify(catalog)))setSaved(CHECK_KEY,r.headers.get('X-Codex-Cached-At')||String(Date.now()));
 }catch{
  retry=true;setStatus(catalog?'stale':'unavailable');
 }finally{clearTimeout(timer);checking=false;dom.refresh.disabled=false}
}
function pool(cat){if(!catalog)return [];
 return (catalog.categories[cat]||[]).filter(i=>!settings.excluded.includes(keyOf(cat,i)));
}
function enabled(cat){if(cat==='companion')return settings.companion&&!settings.modifiers.includes('no-companion');if(cat==='archgun')return settings.archgun&&settings.only==='none';if(settings.only!=='none'&&['primary','secondary','melee'].includes(cat))return settings.only===cat;return true;}
function roll(cat,bypassLock=false){if(!enabled(cat)||!catalog||(!bypassLock&&settings.locks.includes(cat)))return;
 const list=pool(cat);if(!list.length){settings.rolls[cat]=null;setStatus('empty');return;}
 const current=settings.rolls[cat];const choices=list.length>1?list.filter(i=>i.id!==current?.id):list;
 const item=choices[Math.floor(Math.random()*choices.length)];settings.rolls[cat]={name:item.name,id:item.id};
}
function rollAll(){if(!catalog){setStatus('unavailable');return;}
 for(const cat of CAT)roll(cat);reconcileIncarnonModifier();save();renderSlots();renderMods();}
function renderSlots(){for(const cat of CAT){const slot=app.querySelector(`[data-lr-slot="${cat}"]`),active=enabled(cat),result=settings.rolls[cat];if(!slot)continue;
 slot.classList.toggle('is-disabled',!active);const name=slot.querySelector('[data-lr-result]');name.textContent=active?(result?.name||'—'):tr('unequipped');
 const count=slot.querySelector('[data-lr-count]');count.textContent=catalog?(active?tr('families')+' · '+pool(cat).length:tr('disabled')):tr('loading');
 const lock=slot.querySelector('[data-lr-lock]');lock.checked=settings.locks.includes(cat);lock.disabled=!active||!result;
 slot.querySelector('[data-lr-roll]').disabled=!catalog||!active||settings.locks.includes(cat);
 const inc=slot.querySelector('[data-lr-incarnon]');if(inc){
  const item=active&&result&&(catalog?.categories[cat]||[]).find(i=>keyOf(cat,i)===familyKey(cat,result.name));
  inc.hidden=!item||(!isNative(cat,item)&&!isGenesis(cat,item));
  if(item&&isNative(cat,item)){inc.replaceChildren();inc.textContent='Built-in Incarnon';}
  else if(item&&isGenesis(cat,item)){
   inc.replaceChildren();const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.checked=settings.genesis.includes(keyOf(cat,item));checkbox.setAttribute('aria-label',tr('genesis')+' · '+item.name);
   checkbox.addEventListener('change',()=>{const key=keyOf(cat,item);settings.genesis=checkbox.checked?[...new Set([...settings.genesis,key])]:settings.genesis.filter(x=>x!==key);reconcileIncarnonModifier();save();renderMods();});
   const label=document.createElement('label');label.append(checkbox,document.createTextNode(tr('genesis')));inc.append(label);
  }
 }
 }}
function renderMods(){dom.mods.replaceChildren();for(const [id,label] of MODS){const wrap=document.createElement('label');const box=document.createElement('input');box.type='checkbox';box.value=id;box.checked=settings.modifiers.includes(id);box.disabled=!eligibleModifier(id)&&!box.checked;box.addEventListener('change',()=>{
 settings.modifiers=box.checked?[...settings.modifiers,id]:settings.modifiers.filter(x=>x!==id);save();renderMods();renderSlots();
 });wrap.append(box,document.createTextNode(label));dom.mods.append(wrap);}
 dom.active.replaceChildren();const selected=[...settings.modifiers.map(x=>MODS.find(m=>m[0]===x)?.[1]).filter(Boolean)];if(settings.only!=='none')selected.unshift(settings.only.charAt(0).toUpperCase()+settings.only.slice(1)+' only');
 if(!selected.length)dom.active.textContent='None';else for(const s of selected){const chip=document.createElement('span');chip.className='lr-chip';chip.textContent=s;dom.active.append(chip);}
}
function renderExcluded(){if(!catalog){dom.excludeList.textContent=tr('loading');return;}
 const cat=dom.category.value,query=dom.search.value.trim().toLocaleLowerCase('en-US');const items=catalog.categories[cat]||[];const filtered=items.filter(x=>x.name.toLocaleLowerCase('en-US').includes(query)||x.aliases?.some(a=>a.toLocaleLowerCase('en-US').includes(query)));
 dom.excludeCount.textContent=tr('excluded')+' · '+settings.excluded.length;dom.excludeList.replaceChildren();
 if(!filtered.length)dom.excludeList.textContent=tr('noMatch');
 for(const item of filtered.slice(0,shown)){
  const label=document.createElement('label');label.className='lr-exclude-row';const input=document.createElement('input');input.type='checkbox';input.checked=settings.excluded.includes(keyOf(cat,item));input.setAttribute('aria-label',tr('exclude')+' · '+item.name);
  input.addEventListener('change',()=>{const key=keyOf(cat,item);
   const locked=input.checked&&settings.locks.includes(cat)&&settings.rolls[cat]&&keyOf(cat,settings.rolls[cat])===key;
   settings.excluded=input.checked?[...new Set([...settings.excluded,key])]:settings.excluded.filter(x=>x!==key);reconcileIncarnonModifier();save();
   if(locked)setStatus(()=>tr('cleared')+' · '+item.name);
   dom.excludeCount.textContent=tr('excluded')+' · '+settings.excluded.length;renderSlots();renderMods();});
  label.append(input,document.createTextNode(item.name));dom.excludeList.append(label);
 }
 dom.more.hidden=filtered.length<=shown;dom.more.textContent=tr('remaining')+' · '+Math.max(0,filtered.length-shown);
}
function syncForm(){for(const id of ['companion','archgun']){
 const el=$({companion:'lrEnableCompanion',archgun:'lrEnableArchgun'}[id]);el.checked=settings[id];
 el.addEventListener('change',()=>{settings[id]=el.checked;reconcileIncarnonModifier();save();renderSlots();renderMods();});}
 for(const radio of dom.only){radio.checked=settings.only===radio.value;radio.addEventListener('change',()=>{if(radio.checked){settings.only=radio.value;reconcileIncarnonModifier();save();renderMods();renderSlots();}});}
 renderMods();renderSlots();}
function saveFile(){const payload=JSON.stringify({version:2,exported_at:new Date().toISOString(),excluded:settings.excluded,genesis:settings.genesis,modifiers:settings.modifiers,only:settings.only,companion:settings.companion,archgun:settings.archgun},null,2);
 const blob=new Blob([payload],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Codex_Loadout_Exclusions.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
async function importFile(file){if(!file||file.size>1024*1024){setStatus('fileSize');return;}
 const data=parseJSON(await file.text());
 const validKeys=a=>Array.isArray(a)&&a.length<=5000&&a.every(k=>{
   if(typeof k!=='string'||k.length>255)return false;
   const sep=k.indexOf('|');
   return sep>0&&CAT.includes(k.slice(0,sep))&&!!k.slice(sep+1).trim();
 });
 if(![1,2].includes(data?.version)||!validKeys(data.excluded)||
   (data.genesis!==undefined&&!validKeys(data.genesis))||
   (data.modifiers!==undefined&&(!Array.isArray(data.modifiers)||data.modifiers.some(id=>!MODS.some(m=>m[0]===id))))||
   (data.only!==undefined&&!['none','primary','secondary','melee'].includes(data.only))||
   ['companion','archgun'].some(k=>data[k]!==undefined&&typeof data[k]!=='boolean')){
   setStatus('invalid');return;
 }
 // Validate before modifying any live selection. Roll back if storage is full.
 const prior=settings;
 settings={...prior,rolls:{...prior.rolls},locks:[...prior.locks],
   excluded:canonicalExclusions(data.excluded),genesis:canonicalExclusions(data.genesis??prior.genesis),
   modifiers:[...new Set(data.modifiers??prior.modifiers)],only:data.only??prior.only,
   companion:data.companion??prior.companion,archgun:data.archgun??prior.archgun};
 try{
   reconcileIncarnonModifier();
   if(!setSaved(KEY,JSON.stringify(settings)))throw Error();
 }catch(error){settings=prior;throw error}
 syncFormValues();renderExcluded();renderMods();renderSlots();setStatus(()=>tr('imported')+' · '+settings.excluded.length);
}
function syncFormValues(){for(const id of ['companion','archgun'])$({companion:'lrEnableCompanion',archgun:'lrEnableArchgun'}[id]).checked=settings[id];for(const radio of dom.only)radio.checked=settings.only===radio.value;}
loadSettings();syncForm();
app.querySelectorAll('[data-lr-roll]').forEach(btn=>btn.addEventListener('click',()=>{roll(btn.dataset.lrRoll,true);reconcileIncarnonModifier();save();renderSlots();renderMods();}));
app.querySelectorAll('[data-lr-lock]').forEach(btn=>btn.addEventListener('change',()=>{settings.locks=btn.checked?[...new Set([...settings.locks,btn.dataset.lrLock])]:settings.locks.filter(x=>x!==btn.dataset.lrLock);save();renderSlots();}));
dom.rollAll.addEventListener('click',rollAll);
$('lrClearRoll').addEventListener('click',()=>{settings.rolls={};reconcileIncarnonModifier();save();renderSlots();renderMods();});
$('lrSurprise').addEventListener('click',()=>{const selection=MODS.map(x=>x[0]).filter(eligibleModifier);if(!selection.length)return;const chosen=selection[Math.floor(Math.random()*selection.length)];settings.modifiers=[chosen];save();renderMods();renderSlots();});
$('lrClearModifiers').addEventListener('click',()=>{settings.modifiers=[];settings.only='none';save();syncFormValues();renderMods();renderSlots();});
dom.category.addEventListener('change',()=>{shown=90;dom.search.value='';renderExcluded();});
dom.search.addEventListener('input',()=>{shown=90;renderExcluded();});
dom.more.addEventListener('click',()=>{shown+=90;renderExcluded();});
dom.refresh.addEventListener('click',()=>{check(true);});
$('lrExport').addEventListener('click',saveFile);
$('lrImport').addEventListener('change',async e=>{try{await importFile(e.target.files[0]);}catch{setStatus('fileError');}e.target.value='';});
$('lrResetExclusions').addEventListener('click',()=>{if(!settings.excluded.length)return;if(!confirm(`Clear all ${settings.excluded.length} equipment exclusions?`))return;settings.excluded=[];save();renderExcluded();renderSlots();});
// Load once on page initialization. The in-browser 24-hour window prevents repeated downloads.
const cached=validate(parseJSON(saved(CATALOG_KEY)||saved('codex-loadout-catalog-v1')),false);
const starter=validate(parseJSON($('lrStarterCatalog')?.textContent||''),false);
if(cached)displayCatalog(cached,'saved');else if(starter)displayCatalog(starter,'starter');
retry=!cached;
document.addEventListener('codex-language-changed',()=>{
 dom.status.textContent=lastStatus();renderSlots();renderExcluded();renderMods();
});
window.addEventListener('online',()=>{if(retry&&document.documentElement.dataset.calculatorView==='loadout')check(true)});
document.addEventListener('calculator-view-change',e=>{if(e.detail.view==='loadout')check()});
check(false);
})();

