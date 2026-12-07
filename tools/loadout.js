
/* Loadout Randomizer — no user identity, login or tracking. */
(()=>{'use strict';
const app=document.getElementById('loadoutApp');if(!app)return;
const $=id=>document.getElementById(id);
const CAT=['warframe','primary','secondary','melee','companion','archgun'];
const SOURCE={warframe:['Warframes.json'],primary:['Primary.json'],secondary:['Secondary.json'],melee:['Melee.json'],companion:['Pets.json','Sentinels.json'],archgun:['Arch-Gun.json']};
const MIN={warframe:50,primary:75,secondary:65,melee:90,companion:12,archgun:10};
const KEY='codex-loadout-settings-v1',CATALOG_KEY='codex-loadout-catalog-v2',CHECK_KEY='codex-loadout-last-check-v1';
const DAY=86400000, SOURCE_BASE='https://raw.githubusercontent.com/WFCD/warframe-items/master/data/json/';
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
let settings=defaults();let catalog=null,shown=90,checking=false,initialDone=false;
function saved(key){try{return localStorage.getItem(key);}catch{return null;}}
function setSaved(key,val){try{localStorage.setItem(key,val);return true;}catch{return false;}}
function parseJSON(text){try{return JSON.parse(text);}catch{return null;}}
// One roll per equipment family. Preserve true one-off names such as Kuva Bramma.
const PREFIX=/^(?:MK1[-\s]*|Kuva |Tenet |Coda |Prisma |Telos |Synoid |Rakta |Vaykor |Secura |Sancti |Dex |Carmine |Mara |Mutalist |Proboscis )/i;
const SUFFIX=/(?: Prime| Vandal| Wraith| Umbra)$/i;
const NATIVE_INCARNON=new Set(['felarx','innodem','laetum','phenmor','praedos','onos','ruvox','thalys']);
const GENESIS_INCARNON=new Set(['braton','lato','skana','paris','kunai','boar','gammacor','angstrum','gorgon','anku','bo','latron','furis','furax','strun','lex','magistar','boltor','bronco','ceramic dagger','torid','dual toxocyst','dual ichor','miter','atomos','ack & brunt','soma','vasto','nami solo','burston','zylok','sibear','dread','despair','hate','dera','sybaris','cestra','sicarus','okina','vectis','stug','ballistica','destreza','obex']);
function familyName(raw,cat){let n=String(raw||'').trim();if(cat==='warframe'&&/^(?:sirius\s*(?:&|and)\s*orion|orion\s*(?:&|and)\s*sirius|sirius|orion)$/i.test(n))return 'Sirius & Orion';if(cat==='warframe'&&/^Excalibur Umbra$/i.test(n))return 'Excalibur';
 let previous='';for(let i=0;i<4&&n!==previous;i++){previous=n;n=n.replace(PREFIX,'').replace(SUFFIX,'').trim();}
 if(cat==='archgun'&&/^Dual Decurions$/i.test(n))n='Dual Decurion';
 return n||String(raw||'').trim();}
function familyKey(cat,name){return cat+'|'+familyName(name,cat).toLocaleLowerCase('en-US');}
function keyOf(cat,obj){return familyKey(cat,obj.name);}
function canonicalExclusions(items){return [...new Set((items||[]).filter(x=>typeof x==='string'&&x.includes('|')&&CAT.includes(x.split('|')[0])).map(x=>{const [cat,...rest]=x.split('|');return familyKey(cat,rest.join('|'));}))].slice(0,5000);}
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
function reconcileIncarnonModifier(){if(!currentIncarnon())settings.modifiers=settings.modifiers.filter(m=>m!=='no-incarnon');}
function setStatus(text){dom.status.textContent=text;}
function loadSettings(){const s=parseJSON(saved(KEY));if(!s||typeof s!=='object')return;settings={...defaults(),...s};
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
 const families=makeFamilies(arr,cat);if(strict&&families.length<MIN[cat])return null;
 result.categories[cat]=families;
 }return result;
}
function cleanUpstream(items,cat){const output=new Map();
 for(const i of items){if(!i||typeof i!=='object'||typeof i.name!=='string'||typeof i.uniqueName!=='string'||!i.uniqueName.startsWith('/Lotus/'))continue;
 const name=i.name.trim();if(name.length<2||name.length>90||/\b(blueprint|chassis|neuroptics|systems|receiver|barrel|stock|link|harness|carapace|skin|research|glyph|sigil)\b/i.test(name))continue;
 if(i.masterable===false||(i.codexSecret===true&&!i.wikiAvailable))continue;
 if(['None','Unarmed','Fists','Placeholder','Unknown'].includes(name))continue;
 if(cat==='warframe'&&i.type!=='Warframe')continue;
 if(['Exalted Weapon','Kitgun Component'].includes(i.type)||['Resources','Skins','Components','Mods'].includes(i.category))continue;
 const rel=i.releaseDate||(i.introduced&&i.introduced.date);
 if(typeof rel==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(rel)&&Date.parse(rel)>Date.now())continue;
 output.set(i.uniqueName,{id:i.uniqueName,name,prime:!!i.isPrime||name.endsWith(' Prime'),variant:name.startsWith('Kuva ')?'Kuva':name.startsWith('Tenet ')?'Tenet':name.startsWith('Coda ')?'Coda':''});
 }
 return [...output.values()];
}
function displayCatalog(data,origin){catalog=data;
 // Convert saved variant rolls to the corresponding family, including after a daily refresh.
 for(const cat of CAT){const previous=settings.rolls[cat];if(!previous)continue;const item=data.categories[cat].find(i=>familyKey(cat,i.name)===familyKey(cat,previous.name));settings.rolls[cat]=item?{name:item.name,id:item.id}:null;}
 reconcileIncarnonModifier();save();
 const counts=CAT.map(c=>data.categories[c].length).reduce((a,b)=>a+b,0);
 let last=data.updated_at?new Date(data.updated_at).toLocaleDateString():'';
 setStatus(`${counts.toLocaleString()} equipment entries loaded (${origin}).${last?' Catalog: '+last+'.':''} Items update automatically when the source publishes them.`);
 renderSlots();renderMods();renderExcluded();
}
async function localCatalog(){const response=await fetch('./data/loadouts.json',{cache:'no-store'});if(!response.ok)throw Error('Local catalog unavailable');return validate(await response.json(),false);}
async function directCatalog(){const results={};
 for(const cat of CAT){const entries=[];for(const filename of SOURCE[cat]){
 const r=await fetch(SOURCE_BASE+filename,{cache:'no-store'});if(!r.ok)throw Error('WFCD '+filename+': '+r.status);const data=await r.json();if(!Array.isArray(data))throw Error('Invalid upstream '+filename);entries.push(...data);
 }results[cat]=cleanUpstream(entries,cat);if(results[cat].length<MIN[cat])throw Error('Unexpected '+cat+' count: '+results[cat].length);
 }
 return validate({schema:1,source:'WFCD/warframe-items (live)',updated_at:new Date().toISOString(),categories:results},true);
}
async function check(force=false){if(checking)return;checking=true;dom.refresh.disabled=true;
 try{
  if(!catalog){const previous=validate(parseJSON(saved(CATALOG_KEY)),false);if(previous)displayCatalog(previous,'saved copy');}
  let fresh=null;
  const last=Number(saved(CHECK_KEY))||0;
  const due=force||!last||Date.now()-last>=DAY;
  if(!due&&catalog)return;
  setStatus(catalog?'Checking for updated equipment…':'Loading equipment database…');
  try{fresh=await localCatalog();if(fresh){const oldDate=Date.parse(catalog?.updated_at||'')||0,newDate=Date.parse(fresh.updated_at)||0;
   if(!catalog||newDate>=oldDate)displayCatalog(fresh,'daily GitHub catalog');}}
  catch(e){console.info('Loadout local catalog not available',e.message);}
  const catalogAge=Date.now()-(Date.parse(fresh?.updated_at||catalog?.updated_at||'')||0);
  // Daily browser fallback: if the GitHub Action has not refreshed in 36 hours,
  // retrieve and validate the official WFCD categories directly.
  if(force||!catalog||catalogAge>36*3600000){
   try{const live=await directCatalog();if(live){displayCatalog(live,'WFCD live data');fresh=live;}}
   catch(e){if(!catalog)setStatus('Unable to download equipment. Connect to the internet and choose Check for New Equipment.');else setStatus('Using saved catalog — online update unavailable. '+e.message);}
  }
  if(catalog){setSaved(CATALOG_KEY,JSON.stringify(catalog));setSaved(CHECK_KEY,String(Date.now()));}
 }finally{checking=false;dom.refresh.disabled=false;}
}
function pool(cat){if(!catalog)return [];
 return (catalog.categories[cat]||[]).filter(i=>!settings.excluded.includes(keyOf(cat,i)));
}
function enabled(cat){if(cat==='companion')return settings.companion&&!settings.modifiers.includes('no-companion');if(cat==='archgun')return settings.archgun&&settings.only==='none';if(settings.only!=='none'&&['primary','secondary','melee'].includes(cat))return settings.only===cat;return true;}
function roll(cat,bypassLock=false){if(!enabled(cat)||!catalog||(!bypassLock&&settings.locks.includes(cat)))return;
 const list=pool(cat);if(!list.length){settings.rolls[cat]=null;setStatus(`No eligible ${cat} equipment. Adjust your exclusions.`);return;}
 const current=settings.rolls[cat];const choices=list.length>1?list.filter(i=>i.id!==current?.id):list;
 const item=choices[Math.floor(Math.random()*choices.length)];settings.rolls[cat]={name:item.name,id:item.id};
}
function rollAll(){if(!catalog){setStatus('Catalog not ready. Use Check for New Equipment.');return;}
 for(const cat of CAT)roll(cat);reconcileIncarnonModifier();save();renderSlots();renderMods();}
function renderSlots(){for(const cat of CAT){const slot=app.querySelector(`[data-lr-slot="${cat}"]`),active=enabled(cat),result=settings.rolls[cat];if(!slot)continue;
 slot.classList.toggle('is-disabled',!active);const name=slot.querySelector('[data-lr-result]');name.textContent=active?(result?.name||'—'):'Not equipped';
 const count=slot.querySelector('[data-lr-count]');count.textContent=catalog?(active?pool(cat).length+' families available':'Disabled'):'Waiting for data';
 const lock=slot.querySelector('[data-lr-lock]');lock.checked=settings.locks.includes(cat);lock.disabled=!active;
 slot.querySelector('[data-lr-roll]').disabled=!catalog||!active||settings.locks.includes(cat);
 const inc=slot.querySelector('[data-lr-incarnon]');if(inc){
  const item=active&&result&&(catalog?.categories[cat]||[]).find(i=>keyOf(cat,i)===familyKey(cat,result.name));
  inc.hidden=!item||(!isNative(cat,item)&&!isGenesis(cat,item));
  if(item&&isNative(cat,item)){inc.replaceChildren();inc.textContent='Built-in Incarnon';}
  else if(item&&isGenesis(cat,item)){
   inc.replaceChildren();const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.checked=settings.genesis.includes(keyOf(cat,item));checkbox.setAttribute('aria-label','Genesis installed on '+item.name);
   checkbox.addEventListener('change',()=>{const key=keyOf(cat,item);settings.genesis=checkbox.checked?[...new Set([...settings.genesis,key])]:settings.genesis.filter(x=>x!==key);reconcileIncarnonModifier();save();renderMods();});
   const label=document.createElement('label');label.append(checkbox,document.createTextNode('Genesis installed'));inc.append(label);
  }
 }
 }}
function renderMods(){dom.mods.replaceChildren();for(const [id,label] of MODS){const wrap=document.createElement('label');const box=document.createElement('input');box.type='checkbox';box.value=id;box.checked=settings.modifiers.includes(id);box.disabled=!eligibleModifier(id)&&!box.checked;box.addEventListener('change',()=>{
 settings.modifiers=box.checked?[...settings.modifiers,id]:settings.modifiers.filter(x=>x!==id);save();renderMods();renderSlots();
 });wrap.append(box,document.createTextNode(label));dom.mods.append(wrap);}
 dom.active.replaceChildren();const selected=[...settings.modifiers.map(x=>MODS.find(m=>m[0]===x)?.[1]).filter(Boolean)];if(settings.only!=='none')selected.unshift(settings.only.charAt(0).toUpperCase()+settings.only.slice(1)+' only');
 if(!selected.length)dom.active.textContent='None';else for(const s of selected){const chip=document.createElement('span');chip.className='lr-chip';chip.textContent=s;dom.active.append(chip);}
}
function renderExcluded(){if(!catalog){dom.excludeList.textContent='Catalog loading…';return;}
 const cat=dom.category.value,query=dom.search.value.trim().toLocaleLowerCase('en-US');const items=catalog.categories[cat]||[];const filtered=items.filter(x=>x.name.toLocaleLowerCase('en-US').includes(query)||x.aliases?.some(a=>a.toLocaleLowerCase('en-US').includes(query)));
 dom.excludeCount.textContent=settings.excluded.length+' excluded';dom.excludeList.replaceChildren();
 if(!filtered.length)dom.excludeList.textContent='No matches.';
 for(const item of filtered.slice(0,shown)){
  const label=document.createElement('label');label.className='lr-exclude-row';const input=document.createElement('input');input.type='checkbox';input.checked=settings.excluded.includes(keyOf(cat,item));input.setAttribute('aria-label','Exclude '+item.name);
  input.addEventListener('change',()=>{const key=keyOf(cat,item);settings.excluded=input.checked?[...new Set([...settings.excluded,key])]:settings.excluded.filter(x=>x!==key);reconcileIncarnonModifier();save();dom.excludeCount.textContent=settings.excluded.length+' excluded';renderSlots();renderMods();});
  label.append(input,document.createTextNode(item.name));dom.excludeList.append(label);
 }
 dom.more.hidden=filtered.length<=shown;dom.more.textContent=`Show more (${filtered.length-shown} remaining)`;
}
function syncForm(){for(const id of ['companion','archgun']){
 const el=$({companion:'lrEnableCompanion',archgun:'lrEnableArchgun'}[id]);el.checked=settings[id];
 el.addEventListener('change',()=>{settings[id]=el.checked;reconcileIncarnonModifier();save();renderSlots();renderMods();});}
 for(const radio of dom.only){radio.checked=settings.only===radio.value;radio.addEventListener('change',()=>{if(radio.checked){settings.only=radio.value;reconcileIncarnonModifier();save();renderMods();renderSlots();}});}
 renderMods();renderSlots();}
function saveFile(){const payload=JSON.stringify({version:2,exported_at:new Date().toISOString(),excluded:settings.excluded,genesis:settings.genesis,modifiers:settings.modifiers,only:settings.only,companion:settings.companion,archgun:settings.archgun},null,2);
 const blob=new Blob([payload],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Codex_Loadout_Exclusions.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
async function importFile(file){if(!file||file.size>1024*1024){setStatus('Import must be a JSON file under 1 MB.');return;}
 const data=parseJSON(await file.text());if(!data||![1,2].includes(data.version)||!Array.isArray(data.excluded)){setStatus('This is not a valid Codex Loadout exclusions file.');return;}
 settings.excluded=canonicalExclusions(data.excluded);
 settings.genesis=canonicalExclusions(data.genesis);
 settings.modifiers=Array.isArray(data.modifiers)?data.modifiers.filter(id=>MODS.some(m=>m[0]===id)):settings.modifiers;
 if(['none','primary','secondary','melee'].includes(data.only))settings.only=data.only;
 for(const key of ['companion','archgun'])if(typeof data[key]==='boolean')settings[key]=data[key];
 reconcileIncarnonModifier();
 save();syncFormValues();renderExcluded();renderMods();renderSlots();setStatus(`Imported ${settings.excluded.length} exclusions.`);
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
dom.refresh.addEventListener('click',()=>{setSaved(CHECK_KEY,'0');check(true);});
$('lrExport').addEventListener('click',saveFile);
$('lrImport').addEventListener('change',async e=>{try{await importFile(e.target.files[0]);}catch{setStatus('Could not read exclusions file.');}e.target.value='';});
$('lrResetExclusions').addEventListener('click',()=>{if(!settings.excluded.length)return;if(!confirm(`Clear all ${settings.excluded.length} equipment exclusions?`))return;settings.excluded=[];save();renderExcluded();renderSlots();});
// Load once on page initialization. The in-browser 24-hour window prevents repeated downloads.
const cached=validate(parseJSON(saved(CATALOG_KEY)||saved('codex-loadout-catalog-v1')),false);
const starter=validate(parseJSON($('lrStarterCatalog')?.textContent||''),false);
if(cached)displayCatalog(cached,'saved copy');else if(starter)displayCatalog(starter,'bundled starter list');
check(false);
})();

