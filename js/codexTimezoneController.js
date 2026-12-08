
(()=>{'use strict';
const chooser=document.getElementById('codexTimezone');
const field=document.getElementById('codexTimezoneSearch');
const picker=document.getElementById('codexZonePicker');
const results=document.getElementById('codexTimezoneResults');
const toggle=document.getElementById('codexTimezoneToggle');
if(!chooser||!field||!picker||!results||!toggle)return;
const KEY='codex-timezone-preference-v1';
const major=['UTC','Pacific/Honolulu','America/Anchorage','America/Los_Angeles','America/Phoenix','America/Denver','America/Chicago','America/New_York','America/Halifax','America/St_Johns','America/Toronto','America/Vancouver','America/Mexico_City','America/Bogota','America/Lima','America/Caracas','America/Santiago','America/Sao_Paulo','America/Argentina/Buenos_Aires','Atlantic/Azores','Atlantic/Reykjavik','Europe/London','Europe/Dublin','Europe/Lisbon','Europe/Paris','Europe/Madrid','Europe/Berlin','Europe/Rome','Europe/Amsterdam','Europe/Brussels','Europe/Zurich','Europe/Vienna','Europe/Prague','Europe/Warsaw','Europe/Stockholm','Europe/Oslo','Europe/Copenhagen','Europe/Helsinki','Europe/Athens','Europe/Bucharest','Europe/Kyiv','Europe/Istanbul','Europe/Moscow','Africa/Casablanca','Africa/Lagos','Africa/Cairo','Africa/Johannesburg','Africa/Nairobi','Asia/Jerusalem','Asia/Beirut','Asia/Riyadh','Asia/Dubai','Asia/Tehran','Asia/Karachi','Asia/Kolkata','Asia/Kathmandu','Asia/Dhaka','Asia/Bangkok','Asia/Jakarta','Asia/Singapore','Asia/Kuala_Lumpur','Asia/Hong_Kong','Asia/Shanghai','Asia/Taipei','Asia/Manila','Asia/Seoul','Asia/Tokyo','Asia/Novosibirsk','Asia/Vladivostok','Australia/Perth','Australia/Adelaide','Australia/Darwin','Australia/Brisbane','Australia/Sydney','Australia/Melbourne','Australia/Hobart','Pacific/Auckland','Pacific/Fiji','Pacific/Guam','Pacific/Apia'];
const browser=(()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'}catch{return 'UTC'}})();
const valid=tz=>{if(tz==='auto')return true;try{new Intl.DateTimeFormat('en',{timeZone:tz});return true}catch{return false}};
const human=tz=>tz==='UTC'?'UTC':tz.replaceAll('_',' ').replaceAll('/',' / ');
const normal=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'');
const alias={'America/New_York':'eastern est edt newyork nyc','America/Chicago':'central cst cdt','America/Denver':'mountain mst mdt','America/Los_Angeles':'pacific pst pdt la','America/Phoenix':'arizona mst','America/Toronto':'eastern canada','America/Vancouver':'pacific canada','Europe/London':'britain uk england bst gmt','Europe/Dublin':'ireland','Asia/Kolkata':'india ist','Asia/Tokyo':'japan jst','Asia/Singapore':'sgt','Asia/Dubai':'uae gulf','Australia/Sydney':'australia aest aedt','Pacific/Auckland':'new zealand nzst nzdt'};
const set=new Set(['auto']);
const zones=[{value:'auto',label:'Auto (Browser: '+human(browser)+')',major:true}];
for(const name of major){if(valid(name)&&!set.has(name)){zones.push({value:name,label:human(name),major:true});set.add(name)}}
let available=[];try{available=Intl.supportedValuesOf('timeZone')}catch{}
for(const name of available){if(valid(name)&&!set.has(name)){zones.push({value:name,label:human(name),major:false});set.add(name)}}
let pref='auto';try{pref=localStorage.getItem(KEY)||'auto'}catch{}
if(!valid(pref))pref='auto';
if(!set.has(pref)){zones.push({value:pref,label:human(pref),major:true});set.add(pref)}
// Keep the hidden select as the canonical preference for older integrations.
for(const item of zones){const option=document.createElement('option');option.value=item.value;option.textContent=item.label;chooser.append(option)}
chooser.value=pref;
function zone(){return pref==='auto'?browser:pref}
function format(date,options={},language){let loc=language||document.documentElement.lang||'en';if(loc==='zh')loc='zh-CN';if(loc==='pt')loc='pt-BR';const opts={...options,timeZone:zone()};try{return new Intl.DateTimeFormat(loc,opts).format(new Date(date))}catch{return new Date(date).toUTCString()}}
window.codexTime={zone,format,detected:browser};
function bindPicker({chooser,field,picker,results,toggle,zones,pref,commit}){
let matches=[];let active=-1;let isOpen=false;
const current=()=>zones.find(z=>z.value===pref)||zones[0];
function reflect(){field.value=current().label;field.title=current().label;chooser.value=pref}
function place(){
  if(!isOpen)return;
  results.style.left='0px';
  const box=results.getBoundingClientRect();
  const adjusted=Math.max(8-box.left,Math.min(0,window.innerWidth-8-box.right));
  results.style.left=adjusted+'px';
}
function setActive(n){
  if(!matches.length){active=-1;field.removeAttribute('aria-activedescendant');return}
  const visible=Math.min(matches.length,75);active=(n+visible)%visible;
  for(const element of results.querySelectorAll('[role="option"]'))element.classList.toggle('codex-zone-active',Number(element.dataset.index)===active);
  const item=results.querySelector('[data-index="'+active+'"]');
  if(item){field.setAttribute('aria-activedescendant',item.id);item.scrollIntoView({block:'nearest'})}
}
function matchZone(item,search){
  if(!search)return item.major;
  return normal(item.value).includes(search)||normal(item.label).includes(search)||normal(alias[item.value]||'').includes(search);
}
function render(query=''){
  const search=normal(query.trim());
  matches=zones.filter(z=>matchZone(z,search));
  if(search){matches.sort((a,b)=>{
    const rank=z=>{const city=normal(z.value.split('/').pop());const path=normal(z.value);return city===search?0:city.startsWith(search)?1:path.startsWith(search)?2:z.major?3:4};
    return rank(a)-rank(b)||a.label.localeCompare(b.label);
  })}
  results.replaceChildren();
  const LIMIT=75;
  const shown=matches.slice(0,LIMIT);
  for(let i=0;i<shown.length;i++){
    const item=shown[i];
    const btn=document.createElement('button');
    btn.type='button';btn.className='codex-zone-option';btn.role='option';btn.id=field.id+'Option'+i;
    btn.dataset.index=String(i);btn.dataset.zone=item.value;
    btn.setAttribute('aria-selected',String(item.value===pref));
    const name=document.createElement('span');name.textContent=item.label;btn.append(name);
    if(item.value===pref){const selected=document.createElement('span');selected.className='codex-zone-selected';selected.textContent='Selected';btn.append(selected)}
    results.append(btn);
  }
  if(!matches.length){const empty=document.createElement('div');empty.className='codex-zone-empty';empty.textContent='No matching timezone. Try searching by city or region.';results.append(empty)}
  else if(matches.length>LIMIT){const more=document.createElement('div');more.className='codex-zone-hint';more.textContent='Showing '+LIMIT+' of '+matches.length+' matches. Keep typing to narrow the list.';results.append(more)}
  active=-1;field.removeAttribute('aria-activedescendant');
  if(search&&shown.length)setActive(0);
  place();
}
function open(query=''){
  if(!isOpen){
    document.dispatchEvent(new Event('codex-timezone-open'));
    isOpen=true;results.scrollTop=0;results.hidden=false;field.setAttribute('aria-expanded','true');toggle.setAttribute('aria-expanded','true');
  }
  render(query);
}
function close(restore=true){
  if(!isOpen&&(!restore||field.value===current().label))return;
  isOpen=false;results.hidden=true;
  field.setAttribute('aria-expanded','false');toggle.setAttribute('aria-expanded','false');
  field.removeAttribute('aria-activedescendant');active=-1;
  if(restore)reflect();
}
function choose(value){
  if(!zones.some(z=>z.value===value))return;
  const changed=value!==pref;
  pref=value;field.focus({preventScroll:true});close(false);reflect();
  if(changed)commit(value);
}
field.addEventListener('focus',()=>{field.value='';open()});
field.addEventListener('click',()=>{if(!isOpen){field.value='';open()}});
field.addEventListener('input',()=>open(field.value));
field.addEventListener('keydown',event=>{
  if(event.key==='ArrowDown'||event.key==='ArrowUp'){
    event.preventDefault();
    if(!isOpen)open();
    if(matches.length){setActive(active<0?(event.key==='ArrowDown'?0:Math.min(matches.length,75)-1):active+(event.key==='ArrowDown'?1:-1));}
  }else if(event.key==='Enter'&&isOpen){
    event.preventDefault();const selected=matches[active<0?0:active];if(selected)choose(selected.value);
  }else if(event.key==='Escape'&&isOpen){event.preventDefault();close()}
  else if(event.key==='Tab')close();
});
toggle.addEventListener('click',()=>{
  if(isOpen){close();field.blur()}
  else{field.focus();open();field.select()}
});
results.addEventListener('mousedown',event=>{if(event.target.closest('[data-zone]'))event.preventDefault()});
document.addEventListener('codex-theme-open',()=>close());
results.addEventListener('click',event=>{const item=event.target.closest('[data-zone]');if(item)choose(item.dataset.zone)});
document.addEventListener('pointerdown',event=>{if(isOpen&&!picker.contains(event.target))close()});
field.addEventListener('blur',()=>{queueMicrotask(()=>{if(!picker.contains(document.activeElement))close()})});
window.addEventListener('resize',place);
chooser.addEventListener('change',()=>choose(chooser.value));
reflect();
return (value,label,hint)=>{
  zones[0].label=label;field.placeholder=hint;
  pref=zones.some(z=>z.value===value)?value:zones[0].value;
  close();reflect();
};
}
bindPicker({chooser,field,picker,results,toggle,zones,pref,commit:value=>{
  pref=value;try{localStorage.setItem(KEY,pref)}catch{}
  document.dispatchEvent(new Event('codex-timezone-change'));
}});
window.codexTime.bindComparison=(picker,commit)=>{
  const chooser=picker.querySelector('select');
  const options=[{value:'',label:'',major:true},...zones.slice(1)];
  chooser.replaceChildren(...options.map(z=>new Option(z.label,z.value)));
  return bindPicker({chooser,picker,field:picker.querySelector('input'),results:picker.querySelector('[role=listbox]'),toggle:picker.querySelector('button'),zones:options,pref:'',commit});
};
})();
