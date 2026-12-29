
/* Loadout Randomizer. Only the site account host can send or acknowledge shares. */
(()=>{'use strict';
const app=document.getElementById('loadoutApp');if(!app)return;
const $=id=>document.getElementById(id);
const {CAT,familyKey,keyOf,canonicalExclusions,makeFamilies,isNative,isGenesis}=window.codexFamilies;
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
let fullCatalog=false;
let settings=defaults();let catalog=null,shown=90,checking=false,retry=false,lastStatus=()=>'';
function saved(key){try{return localStorage.getItem(key);}catch{return null;}}
function setSaved(key,val){try{localStorage.setItem(key,val);return true;}catch{return false;}}
function parseJSON(text){try{return JSON.parse(text);}catch{return null;}}
function currentIncarnon(){return ['primary','secondary','melee'].some(cat=>{if(!enabled(cat)||!catalog)return false;const result=settings.rolls[cat];if(!result)return false;const item=(catalog.categories[cat]||[]).find(i=>keyOf(cat,i)===familyKey(cat,result.name));return item&&!settings.excluded.includes(keyOf(cat,item))&&(isNative(cat,item)||(isGenesis(cat,item)&&settings.genesis.includes(keyOf(cat,item))));});}
function eligibleModifier(id){if(id==='no-incarnon')return currentIncarnon();if(id==='no-companion')return settings.companion;return true;}
const sirocco=item=>item&&keyOf('primary',item)==='primary|sirocco';
const dual=item=>item&&keyOf('primary',item)==='primary|vinquibus';
const linked=()=>settings.only==='none'&&dual(settings.rolls.primary);
function reconcileSlots(){
 // Resolve legacy collisions in favor of a locked melee. Hidden slots may
 // retain their independent rolls while a single-weapon challenge is active.
 if(sirocco(settings.rolls.primary)||dual(settings.rolls.primary)&&
    (settings.only==='primary'||linked()&&settings.locks.includes('melee')&&settings.rolls.melee)){
   settings.rolls.primary=null;
 }
 if(linked())settings.rolls.melee=null;
 settings.locks=settings.locks.filter(cat=>settings.rolls[cat]);
}
function reconcileIncarnonModifier(){
 const excluded=new Set(settings.excluded);
 for(const cat of CAT){
  const item=settings.rolls[cat];
  if(item&&excluded.has(keyOf(cat,item)))settings.rolls[cat]=null;
 }
 reconcileSlots();
 settings.modifiers=settings.modifiers.filter(id=>{
  if(id==='no-incarnon'&&!fullCatalog)return true;
  return eligibleModifier(id);
 });
}
function setStatus(value){lastStatus=typeof value==='function'?value:()=>tr(value);dom.status.textContent=lastStatus();}
// Only the selected preset lives in the original fields. Keep other profiles
// (including the player's own rolls and locks) separately when switching.
const own={id:'own',from:''};
const validSender=(id,from)=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id)
 &&typeof from==='string'&&/^[A-Za-z0-9_]{3,20}$/.test(from);
let presets=[],activePreset=own.id,snapshot;
function loadSettings(){
 snapshot=saved(KEY);
 const s=parseJSON(snapshot);
 presets=Array.isArray(s?.presets)?s.presets.filter(row=>row&&(row.id===own.id||validSender(row.id,row.from))):[];
 activePreset=presets.some(p=>p.id===s.activePreset)?s.activePreset:own.id;
 settings=defaults();if(!s||typeof s!=='object')return;
 settings.excluded=canonicalExclusions(s.excluded);
 settings.genesis=canonicalExclusions(s.genesis);
 settings.modifiers=Array.isArray(s.modifiers)?[...new Set(s.modifiers.filter(x=>MODS.some(m=>m[0]===x)))]:[];
 settings.locks=Array.isArray(s.locks)?s.locks.filter(x=>CAT.includes(x)):[];
 settings.only=['none','primary','secondary','melee'].includes(s.only)?s.only:'none';
 settings.rolls=(s.rolls&&typeof s.rolls==='object')?Object.fromEntries(CAT.map(c=>[c,(s.rolls[c]&&typeof s.rolls[c].name==='string')?{name:s.rolls[c].name.slice(0,95),id:String(s.rolls[c].id||'').slice(0,200)}:null])):{};
 for(const p of ['companion','archgun'])settings[p]=s[p]!==false;
 reconcileSlots();
}
function encode(value=settings,rows=presets,active=activePreset){
 return JSON.stringify(rows.length?{...value,presets:rows,activePreset:active}:value);
}
function persist(value){
 // A delayed edit must not discard a newly accepted preset in another tab.
 if(saved(KEY)!==snapshot)return false;
 if(!window.codexPreferences.write(KEY,value)||saved(KEY)!==value){
  if(window.codexMemory&&saved(KEY)===snapshot)window.codexPreferences.write(KEY,snapshot);
  return false;
 }
 snapshot=value;return true;
}
function save(){
 if(!persist(encode())){restore();setStatus('failed')}
}
// Apply launch additions to starter, offline and daily catalogs. Prefer provider entries.
const launchFamilies={warframe:['Brysko'],primary:['Vondar'],melee:['Dabormu','Rain & Shine']};
function validate(data,strict=true){if(!data||typeof data!=='object'||!data.categories||typeof data.categories!=='object')return null;
 const result={schema:2,source:data.source||'WFCD/warframe-items',updated_at:String(data.updated_at||''),categories:{}};
 for(const cat of CAT){const arr=data.categories[cat];if(!Array.isArray(arr))return null;
 const families=makeFamilies(arr,cat).filter(item=>cat!=='primary'||!sirocco(item));
 if(!families.length||strict&&families.length<MIN[cat])return null;
 const originalSize=families.length;
 for(const name of launchFamilies[cat]||[]){
   if(families.some(i=>familyKey(cat,i.name)===familyKey(cat,name)))continue;
   families.push({id:'family:'+cat+':'+name.toLowerCase(),name,aliases:[]});
 }
 if(families.length!==originalSize)families.sort((a,b)=>a.name.localeCompare(b.name));
 result.categories[cat]=families;
 }return result;
}
function displayCatalog(data,origin){catalog=data;
 // Reconcile known variants only. A temporary feed omission must not erase a selection or lock.
 for(const cat of CAT){const previous=settings.rolls[cat];if(!previous)continue;const item=data.categories[cat].find(i=>familyKey(cat,i.name)===familyKey(cat,previous.name));if(item)settings.rolls[cat]={name:item.name,id:item.id};}
 reconcileIncarnonModifier();
 // Catalog refreshes are read-only for player settings. Persist reconciled
 // values on the player's next edit, never over a newer tab or cloud save.
 const counts=CAT.map(c=>data.categories[c].length).reduce((a,b)=>a+b,0);
 const stamp=Date.parse(data.updated_at);
 setStatus(()=>[tr('gear')+' · '+counts.toLocaleString(language()),tr(origin),Number.isFinite(stamp)?new Date(stamp).toLocaleDateString(language()):''].filter(Boolean).join(' · '));
 renderSlots();renderMods();renderExcluded();
}
const DAY=86400000;
async function check(force=false){
 if(checking)return;
 const age=Date.now()-Number(saved(CHECK_KEY));
 if(!force&&!retry&&fullCatalog&&age>=0&&age<DAY)return;
 checking=true;dom.refresh.disabled=true;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
 setStatus('checking');
 try{
  const r=await window.codexPublicCatalog('loadouts',force,controller.signal);
  if(!r.ok)throw Error();
  const data=validate(globalThis.codexCatalog.loadouts(await r.json()));
  if(!data)throw Error();
  retry=r.headers.get('X-Codex-Stale')==='1';
  if(retry){
   if(!fullCatalog){fullCatalog=true;displayCatalog(data,'saved')}
   setStatus('stale');return;
  }
  fullCatalog=true;displayCatalog(data,'daily');
  if(setSaved(CATALOG_KEY,JSON.stringify(catalog)))setSaved(CHECK_KEY,r.headers.get('X-Codex-Cached-At')||String(Date.now()));
 }catch{
  retry=true;setStatus(catalog?'stale':'unavailable');
 }finally{clearTimeout(timer);checking=false;dom.refresh.disabled=false}
}
function pool(cat){if(!catalog)return [];
 const blockDual=cat==='primary'&&(settings.only!=='none'||settings.locks.includes('melee'));
 return (catalog.categories[cat]||[]).filter(i=>!(blockDual&&dual(i))&&!settings.excluded.includes(keyOf(cat,i)));
}
function enabled(cat){if(cat==='melee'&&linked())return false;if(cat==='companion')return settings.companion&&!settings.modifiers.includes('no-companion');if(cat==='archgun')return settings.archgun&&settings.only==='none';if(settings.only!=='none'&&['primary','secondary','melee'].includes(cat))return settings.only===cat;return true;}
function roll(cat,bypassLock=false){if(!enabled(cat)||!catalog||(!bypassLock&&settings.locks.includes(cat)))return;
 const list=pool(cat);if(!list.length){settings.rolls[cat]=null;setStatus('empty');return;}
 const current=settings.rolls[cat];const choices=list.length>1?list.filter(i=>i.id!==current?.id):list;
 const item=choices[Math.floor(Math.random()*choices.length)];settings.rolls[cat]={name:item.name,id:item.id};
}
function rollAll(){if(!catalog){setStatus('unavailable');return;}
 for(const cat of CAT)roll(cat);reconcileIncarnonModifier();save();renderSlots();renderMods();}
function renderSlots(){
 for(const radio of dom.only)if(radio.value==='primary')radio.disabled=!!dual(settings.rolls.primary)&&settings.locks.includes('primary');
 for(const cat of CAT){const slot=app.querySelector(`[data-lr-slot="${cat}"]`),active=enabled(cat),result=settings.rolls[cat];if(!slot)continue;
 slot.classList.toggle('is-disabled',!active);const name=slot.querySelector('[data-lr-result]');name.textContent=cat==='melee'&&linked()?'Vinquibus':active?(result?.name||'—'):tr('unequipped');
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
const modifierBoxes=MODS.map(([id,label])=>{
 const wrap=document.createElement('label'),box=document.createElement('input');
 box.type='checkbox';box.value=id;
 box.addEventListener('change',()=>{
  settings.modifiers=box.checked?[...settings.modifiers,id]:settings.modifiers.filter(x=>x!==id);
  save();renderMods();renderSlots();
 });
 wrap.append(box,document.createTextNode(label));dom.mods.append(wrap);
 return box;
});
function renderMods(){
 for(const box of modifierBoxes){
  box.checked=settings.modifiers.includes(box.value);
  box.disabled=!eligibleModifier(box.value)&&!box.checked;
 }
 dom.active.replaceChildren();const selected=[...settings.modifiers.map(x=>MODS.find(m=>m[0]===x)?.[1]).filter(Boolean)];if(settings.only!=='none')selected.unshift(settings.only.charAt(0).toUpperCase()+settings.only.slice(1)+' only');
 if(!selected.length)dom.active.textContent='None';else for(const s of selected){const chip=document.createElement('span');chip.className='lr-chip';chip.textContent=s;dom.active.append(chip);}
}
let exclusionLanguage,exclusionIndex=new WeakMap();
function displayEquipment(name){return window.codexEquipmentName?.(name,window.codexResolvedLanguage?.())||name}
function searchable(item){
 const lang=window.codexResolvedLanguage?.();
 if(lang!==exclusionLanguage){exclusionLanguage=lang;exclusionIndex=new WeakMap()}
 if(!exclusionIndex.has(item)){
  const terms=[item.name,...(item.aliases||[])];
  exclusionIndex.set(item,[...terms,...terms.map(displayEquipment)].join('\n').toLowerCase());
 }
 return exclusionIndex.get(item);
}
function renderExcluded(start=0){if(!catalog){dom.excludeList.textContent=tr('loading');return;}
 const cat=dom.category.value,query=dom.search.value.trim().toLocaleLowerCase('en-US');
 const items=catalog.categories[cat]||[];
 // Opening the list or switching languages with an empty query only needs
 // the visible page. Build the localized search index on the first search.
 const filtered=query?items.filter(x=>searchable(x).includes(query)):items;
 const excluded=new Set(settings.excluded),prefix=tr('exclude')+' · ';
 const page=document.createDocumentFragment();
 dom.excludeCount.textContent=tr('excluded')+' · '+settings.excluded.length;
 if(!filtered.length)page.textContent=tr('noMatch');
 for(const item of filtered.slice(start,shown)){
  const name=displayEquipment(item.name);
  const label=document.createElement('label');label.className='lr-exclude-row';
  const input=document.createElement('input');input.type='checkbox';input.checked=excluded.has(keyOf(cat,item));
  input.setAttribute('aria-label',prefix+name);
  input.addEventListener('change',()=>{const key=keyOf(cat,item);
   const locked=input.checked&&settings.locks.includes(cat)&&settings.rolls[cat]&&keyOf(cat,settings.rolls[cat])===key;
   settings.excluded=input.checked?[...new Set([...settings.excluded,key])]:settings.excluded.filter(x=>x!==key);reconcileIncarnonModifier();save();
   if(locked)setStatus(()=>tr('cleared')+' · '+item.name);
   dom.excludeCount.textContent=tr('excluded')+' · '+settings.excluded.length;renderSlots();renderMods();});
  label.append(input,document.createTextNode(name));page.append(label);
 }
 if(start)dom.excludeList.append(page);
 else dom.excludeList.replaceChildren(page);
 dom.more.hidden=filtered.length<=shown;dom.more.textContent=tr('remaining')+' · '+Math.max(0,filtered.length-shown);
}
function syncForm(){for(const id of ['companion','archgun']){
 const el=$({companion:'lrEnableCompanion',archgun:'lrEnableArchgun'}[id]);el.checked=settings[id];
 el.addEventListener('change',()=>{settings[id]=el.checked;reconcileIncarnonModifier();save();renderSlots();renderMods();});}
 for(const radio of dom.only){radio.checked=settings.only===radio.value;radio.addEventListener('change',()=>{if(radio.checked){settings.only=radio.value;reconcileIncarnonModifier();save();renderMods();renderSlots();}});}
 renderMods();renderSlots();}
const preset=$('lrPreset'),review=$('lrReview'),accept=$('lrAccept');
const shareText=window.codexShareText,ltr=window.codexLtrText||String;
const removePreset=$('lrDeletePreset'),deleteDialog=$('lrDeleteDialog');
let deletion;
function presetName(p,i){return p.id===own.id?tr('mine'):ltr('@'+p.from+' · '+i)}
function renderPresets(){
 $('lrPresetField').hidden=!presets.length;
 $('lrPresetLabel').textContent=tr('preset');
 preset.title='';
 preset.replaceChildren(...presets.map((p,i)=>{
  const option=new Option(presetName(p,i),p.id);
  option.title=p.id===own.id?tr('mine'):tr('fromPreset').replace('@{sender}',ltr('@'+p.from));
  if(p.id===activePreset)preset.title=option.title;
  return option;
 }));
 preset.value=activePreset;
 removePreset.hidden=activePreset===own.id;
 removePreset.textContent=$('lrDeleteConfirm').textContent=tr('deletePreset');
 $('lrDeleteCancel').textContent=tr('cancelDelete');
 $('lrDeleteHint').textContent=tr('deleteQuestion');
 if(deletion&&(deletion.before!==snapshot||deletion.id!==activePreset)){
  deletion=null;deleteDialog.close();setStatus('changedPreset');
 }
 $('lrSend').hidden=!window.codexSendShare;
 $('lrSend').textContent=shareText('send');
}
function restore(){
 loadSettings();reconcileIncarnonModifier();syncFormValues();renderSlots();renderMods();renderExcluded();renderPresets();
}
preset.onchange=()=>{
 const selected=presets.find(p=>p.id===preset.value);
 if(!selected?.value||selected.id===activePreset)return;
 const next=presets.map(p=>p===selected?{id:p.id,from:p.from}:p.id===activePreset?{...p,value:settings}:p);
 if(!persist(encode(selected.value,next,selected.id)))setStatus('failed');
 restore();
};
// Pin the exact received preset and revision displayed by the confirmation.
removePreset.onclick=()=>{
 const index=presets.findIndex(p=>p.id===activePreset);
 if(activePreset===own.id||preset.value!==activePreset||index<0||deleteDialog.open)return;
 if(snapshot!==saved(KEY)){restore();setStatus('changedPreset');return}
 deletion={id:activePreset,before:snapshot};
 $('lrDeleteTitle').textContent=presetName(presets[index],index);
 deleteDialog.showModal();$('lrDeleteCancel').focus();
};
$('lrDeleteCancel').onclick=()=>{deletion=null;deleteDialog.close()};
deleteDialog.onclose=()=>{if(!deleteDialog.open)deletion=null};
$('lrDeleteConfirm').onclick=()=>{
 const target=deletion;
 if(!target||!deleteDialog.open||target.id===own.id)return;
 deletion=null;deleteDialog.close();
 if(target.id!==activePreset||target.before!==snapshot||snapshot!==saved(KEY)){
  restore();setStatus('changedPreset');return;
 }
 const raw=parseJSON(snapshot),mine=presets.find(p=>p.id===own.id)?.value;
 // Never substitute defaults for a missing personal setup or drop an unrecognized row.
 if(raw?.activePreset!==target.id||raw.presets?.length!==presets.length||
    new Set(presets.map(p=>p.id)).size!==presets.length||!Array.isArray(mine?.excluded)||
    Object.hasOwn(mine,'presets')||Object.hasOwn(mine,'activePreset')){
  setStatus('failed');return;
 }
 const next=presets.filter(p=>p.id!==target.id).map(p=>p.id===own.id?own:p);
 if(!persist(encode(mine,next.length>1?next:[],own.id)))setStatus('failed');
 restore();
 (presets.length?preset:dom.rollAll).focus();
};
// Keep author, saved profiles, rolled gear and local lock state out of the wire format.
function decodeShare(payload){
 if(typeof payload!=='string'||payload.length>48000||new TextEncoder().encode(payload).length>48000)return null;
 const data=parseJSON(payload);
 const gear=id=>typeof id==='string'&&/^(warframe|primary|secondary|melee|companion|archgun)\|[^|<>\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]{1,95}$/.test(id)&&id.split('|')[1].trim();
 const unique=(a,test)=>Array.isArray(a)&&a.length<=5000&&new Set(a).size===a.length&&a.every(test);
 if(data?.version!==2||JSON.stringify(data)!==payload||Object.keys(data).length!==7||
    !unique(data.excluded,gear)||!unique(data.genesis,gear)||!unique(data.modifiers,id=>MODS.some(m=>m[0]===id))||
    !['none','primary','secondary','melee'].includes(data.only)||
    typeof data.companion!=='boolean'||typeof data.archgun!=='boolean')return null;
 const {excluded,genesis,modifiers,only,companion,archgun}=data;
 return {excluded,genesis,modifiers,only,companion,archgun};
}
$('lrSend').onclick=()=>{
 if(!window.codexSendShare)return;
 const {excluded,genesis,modifiers,only,companion,archgun}=settings;
 const payload=JSON.stringify({version:2,excluded,genesis,modifiers,only,companion,archgun});
 if(!decodeShare(payload)){setStatus('shareError');return}
 window.codexSendShare('loadout',payload);
};
function describe(value,from){
 $('lrReviewTitle').textContent=tr('preset')+' · '+ltr('@'+from);
 $('lrReviewHint').textContent=tr('review');
 $('lrClose').textContent=shareText('close');accept.textContent=shareText('accept');
 const details=$('lrReviewDetails');details.replaceChildren();
 function group(label,items){
  const heading=document.createElement('strong'),line=document.createElement('p');
  heading.textContent=label+' · '+items.length;
  line.textContent=items.join(' · ')||'—';details.append(heading,line);
 }
 const names=new Map();
 for(const cat of CAT)for(const item of catalog?.categories[cat]||[])names.set(keyOf(cat,item),item.name);
 const display=id=>displayEquipment(names.get(id)||id.split('|')[1]);
 group(tr('excluded'),value.excluded.map(display));
 group(tr('genesis'),value.genesis.map(display));
 group(app.querySelector('.lr-active-heading strong').textContent,
  value.modifiers.map(id=>modifierBoxes.find(box=>box.value===id).parentElement.textContent.trim()));
 const options=document.createElement('p');
 options.textContent=[dom.only.find(radio=>radio.value===value.only).parentElement.textContent.trim(),
  ...['companion','archgun'].map(cat=>(value[cat]?'✓ ':'✕ ')+dom.category.querySelector('[value="'+cat+'"]').textContent)].join(' · ');
 details.append(options);
}
let pending;
$('lrClose').onclick=()=>review.close();
review.oncancel=event=>{if(accept.disabled)event.preventDefault()};
review.onclose=()=>{if(!review.open)pending=null};
window.codexShareTypes.loadout=async(payload,from,id)=>{
 const value=decodeShare(payload);
 if(!value||!validSender(id,from)||!window.codexShareAccepted||review.open)return false;
 pending={id,from,value};describe(value,from);$('lrReviewStatus').textContent='';
 review.showModal();$('lrClose').focus();
 return true;
};
accept.onclick=async()=>{
 if(!pending||accept.disabled)return;
 const {id,from,value}=pending;
 accept.disabled=$('lrClose').disabled=true;
 try{
  if(saved(KEY)!==snapshot)restore();
  const original=snapshot===null?settings:parseJSON(snapshot);
  if(!original||typeof original!=='object'||Array.isArray(original)||
    (original.presets!==undefined&&(!Array.isArray(original.presets)||original.presets.length!==presets.length))){
   $('lrReviewStatus').textContent=tr('failed');return;
  }
  if(!presets.some(p=>p.id===id)){
   const next=[...(presets.length?presets:[own]),{id,from,value}];
   if(!persist(encode(original,next))){restore();$('lrReviewStatus').textContent=tr('failed');return}
   presets=next;renderPresets();
  }
  // A failed inbox acknowledgement can be retried without adding a duplicate.
  if(await window.codexShareAccepted(id))review.close();
  else $('lrReviewStatus').textContent=tr('failed');
 }catch{$('lrReviewStatus').textContent=tr('failed')}
 finally{accept.disabled=$('lrClose').disabled=false}
};
let importSequence=0;
async function importFile(file,request){
 if(!file||file.size>1024*1024){setStatus('fileSize');return}
 // An older read must never land on a different preset or supersede a newer file.
 const target=activePreset,before=snapshot,original=settings;
 const contents=await file.text();
 if(request!==importSequence)return;
 if(target!==activePreset||before!==snapshot||original!==settings||before!==saved(KEY)){
   if(snapshot!==saved(KEY))restore();
   setStatus('changedImport');return;
 }
 const data=parseJSON(contents);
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
   if(!persist(encode()))throw Error();
 }catch(error){settings=prior;throw error}
 syncFormValues();renderExcluded();renderMods();renderSlots();setStatus(()=>tr('imported')+' · '+settings.excluded.length);
}
function syncFormValues(){for(const id of ['companion','archgun'])$({companion:'lrEnableCompanion',archgun:'lrEnableArchgun'}[id]).checked=settings[id];for(const radio of dom.only)radio.checked=settings.only===radio.value;}
loadSettings();syncForm();renderPresets();
window.codexPreferences.watch(KEY,restore);
app.querySelectorAll('[data-lr-roll]').forEach(btn=>btn.addEventListener('click',()=>{
 const wasLinked=linked();
 roll(btn.dataset.lrRoll,true);
 if(wasLinked&&!linked())roll('melee');
 reconcileIncarnonModifier();save();renderSlots();renderMods();
}));
app.querySelectorAll('[data-lr-lock]').forEach(btn=>btn.addEventListener('change',()=>{settings.locks=btn.checked?[...new Set([...settings.locks,btn.dataset.lrLock])]:settings.locks.filter(x=>x!==btn.dataset.lrLock);save();renderSlots();}));
dom.rollAll.addEventListener('click',rollAll);
$('lrClearRoll').addEventListener('click',()=>{settings.rolls={};reconcileIncarnonModifier();save();renderSlots();renderMods();});
$('lrSurprise').addEventListener('click',()=>{const selection=MODS.map(x=>x[0]).filter(eligibleModifier);if(!selection.length)return;const chosen=selection[Math.floor(Math.random()*selection.length)];settings.modifiers=[chosen];save();renderMods();renderSlots();});
$('lrClearModifiers').addEventListener('click',()=>{settings.modifiers=[];settings.only='none';reconcileSlots();save();syncFormValues();renderMods();renderSlots();});
dom.category.addEventListener('change',()=>{shown=90;dom.search.value='';renderExcluded();});
dom.search.addEventListener('input',()=>{shown=90;renderExcluded();});
dom.more.addEventListener('click',event=>{
 const start=shown,keyboard=event.detail===0&&document.activeElement===dom.more;
 shown+=90;renderExcluded(start);
 if(keyboard)dom.excludeList.children[start]?.querySelector('input')?.focus();
});
dom.refresh.addEventListener('click',()=>{check(true);});
$('lrImport').addEventListener('change',async e=>{
 const file=e.target.files[0],request=++importSequence;
 e.target.value='';
 try{await importFile(file,request)}catch{if(request===importSequence)setStatus('fileError')}
});
$('lrResetExclusions').addEventListener('click',()=>{if(!settings.excluded.length)return;if(!confirm(window.rivenLongTranslate('Clear equipment exclusions?')+' ('+settings.excluded.length+')'))return;settings.excluded=[];save();renderExcluded();renderSlots();});
// Load once on page initialization. The in-browser 24-hour window prevents repeated downloads.
function readCatalog(){
 try{
  const raw=saved(CATALOG_KEY);
  // An incomplete saved catalog must never authorize clearing rolls or locks.
  if(raw)return validate(globalThis.codexCatalog.loadouts(JSON.parse(raw)));
  return validate(parseJSON(saved('codex-loadout-catalog-v1')));
 }catch{return null}
}
const cached=readCatalog();
fullCatalog=!!cached;
const starter=validate(parseJSON($('lrStarterCatalog')?.textContent||''),false);
if(cached)displayCatalog(cached,'saved');else if(starter)displayCatalog(starter,'starter');
retry=!cached;
function storageNote(){
 if(window.codexAccountText)document.querySelector('#loadoutApp .lr-panel-settings .lr-small').textContent=window.codexAccountText().loadout;
}
storageNote();
document.addEventListener('codex-language-changed',()=>{
 storageNote();renderPresets();
 if(review.open&&pending)describe(pending.value,pending.from);
 dom.status.textContent=lastStatus();renderSlots();renderExcluded();renderMods();
});
window.addEventListener('online',()=>{if(retry&&document.documentElement.dataset.calculatorView==='loadout')check(true)});
document.addEventListener('calculator-view-change',e=>{if(e.detail.view==='loadout')check()});
check(false);
})();
