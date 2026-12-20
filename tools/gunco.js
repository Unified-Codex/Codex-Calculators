
(()=>{'use strict';const app=document.getElementById('guncoApp');if(!app)return;
const data=JSON.parse(document.getElementById('guncoData').textContent);
const { I18N } = window.codex_gunco_strings;

const $=id=>document.getElementById(id),state={tab:'All',limit:45,query:''};
const groups=['All','Archgun','Primary','Secondary','Melee','Stances'];
const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const lang=()=>I18N[document.documentElement.lang]||I18N.en;
const t=key=>lang()[key]||I18N.en[key];
const className=key=>({All:'all',Archgun:'arch',Primary:'primary',Secondary:'secondary',Melee:'melee',Stances:'stances'})[key];
function label(key){return key==='General'?'General':t(className(key))}
function fmt(v){return v?String(v):'—';}
function cellState(v){const normalized=String(v).toLowerCase();const status=normalized==='adds'?'add':normalized==='multiplies'?'mult':'other';return `<span class="gunco-state ${status}">${esc(status==='add'?t('adds'):status==='mult'?t('mult'):v||'—')}</span>`}
function notes(row){if(!row.notes?.length)return `<span class="gunco-no-notes">—</span>`;return `<details class="gunco-notes-toggle"><summary>${esc(t('viewNotes'))} (${row.notes.length})</summary><div>${row.notes.map(note=>`<p>${esc(note)}</p>`).join('')}</div></details>`}
// Attack labels in the chart may extend a canonical weapon name.
const weaponPrefixes=new Set(WP.map(([name])=>name));
function baseWeapon(name){
  while(name&&!weaponPrefixes.has(name)){
    const end=name.lastIndexOf(' ');
    if(end<0)return;
    name=name.slice(0,end);
  }
  return name;
}
const chartWeaponNames=new Map(data.weapons.map(({weapon})=>[weapon,baseWeapon(weapon)]));
let indexedLanguage,searchIndex;
function chartWeaponName(name){
  if(!Object.hasOwn(CODEX_EQUIPMENT_NAMES,rivenLang()))return name;
  const base=chartWeaponNames.get(name);
  if(!base)return name;
  const suffix=name.slice(base.length).replace(/Incarnon Form|Alt-Fire|\(Prime\)/g,part=>
    part==='(Prime)'?'('+rivenUi('Prime')+')':rivenUi(part));
  return codexEquipmentName(base)+suffix;
}
// Keep the active button mounted so keyboard focus survives a filter change.
const filters=groups.map(key=>{
  const b=document.createElement('button');
  b.type='button';b.dataset.group=key;
  b.addEventListener('click',()=>{state.tab=key;state.limit=45;render()});
  $('guncoFilters').append(b);
  return b;
});
function renderFilters(){
  for(const b of filters){
    const key=b.dataset.group,text=label(key);
    if(b.textContent!==text)b.textContent=text;
    b.setAttribute('aria-pressed',String(key===state.tab));
  }
}
function render(){const L=lang();$('guncoTitle').textContent=L.title;$('guncoSubtitle').textContent=L.sub;$('guncoSearchLabel').textContent=L.search;$('guncoSearch').placeholder=L.placeholder;$('guncoClear').setAttribute('aria-label',L.clear);$('guncoClear').hidden=!state.query;$('guncoAddText').textContent=L.adds;$('guncoMultText').textContent=L.mult;$('guncoOtherText').textContent=L.other;$('guncoSourceNote').textContent=L.source;$('guncoTotal').textContent=(data.weapons.length+data.stances.length)+' '+L.total;renderFilters();
const q=normalize(state.query);const isStance=state.tab==='Stances';const source=isStance?data.stances:state.tab==='All'?[...data.weapons,...data.stances]:data.weapons.filter(x=>x.group===state.tab);
if(q&&indexedLanguage!==L){
  searchIndex=new Map([...data.weapons,...data.stances].map(x=>[x,normalize(x.weapon+' '+chartWeaponName(x.weapon)+' '+(x.subgroup||'')+' '+x.group)]));
  indexedLanguage=L;
}
const visible=q?source.filter(x=>searchIndex.get(x).includes(q)):source;
$('guncoResultsHeading').textContent=isStance?L.stanceHeading:L.interactions;$('guncoCount').textContent=visible.length+' '+L.rows;
$('guncoEmpty').hidden=visible.length!==0;
$('guncoResultsBody').replaceChildren();
$('guncoMore').textContent=L.more;
$('guncoMore').onclick=()=>{
  const start=state.limit;
  state.limit+=50;
  appendRows(visible,start);
};
appendRows(visible,0);
}
// Append only the new rows so open notes and horizontal scroll survive pagination.
function appendRows(visible,start){
  const body=$('guncoResultsBody'),L=lang(),batch=visible.slice(start,state.limit);
  for(const stance of [false,true]){
    const rows=batch.filter(x=>Array.isArray(x.values)===stance);
    if(!rows.length)continue;
    let target=body.querySelector(stance?'.gunco-stances tbody':'.gunco-table:not(.gunco-stances) tbody');
    if(!target){
      const wrap=document.createElement('div'),hs=L.headers;
      wrap.className='gunco-table-wrap';
      wrap.innerHTML=stance
        ?`<table class="gunco-table gunco-stances"><colgroup><col style="width:180px"><col style="width:130px">${hs.map(()=>'<col style="width:82px">').join('')}</colgroup><thead><tr><th scope="col">${esc(L.weapon)}</th><th scope="col">${esc(L.class)}</th>${hs.map(h=>`<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody></tbody></table>`
        :`<table class="gunco-table"><colgroup><col style="width:26%"><col style="width:12%"><col style="width:14%"><col style="width:15%"><col style="width:33%"></colgroup><thead><tr><th scope="col">${esc(L.weapon)}</th><th scope="col">${esc(L.factor)}</th><th scope="col">${esc(L.math)}</th><th scope="col">${esc(L.target)}</th><th scope="col">${esc(L.notes)}</th></tr></thead><tbody></tbody></table>`;
      target=wrap.querySelector('tbody');
      body.append(wrap);
    }
    target.insertAdjacentHTML('beforeend',stance
      ?rows.map(x=>`<tr><td class="gunco-weapon">${esc(x.weapon)}</td><td>${esc(x.group)}</td>${x.values.map(v=>`<td class="gunco-number">${esc(fmt(v))}</td>`).join('')}</tr>`).join('')
      :rows.map(x=>`<tr><td class="gunco-weapon">${esc(chartWeaponName(x.weapon))}<span class="gunco-sub">${esc(label(x.group))}${x.subgroup&&x.subgroup!=='General'?' · '+esc(x.subgroup):''}</span></td><td class="gunco-number">${esc(fmt(x.factor))}</td><td>${cellState(x.math)}</td><td class="gunco-number">${esc(fmt(x.target))}</td><td class="gunco-cell-notes">${notes(x)}</td></tr>`).join(''));
  }
  $('guncoMore').hidden=state.limit>=visible.length;
}
$('guncoSearch').addEventListener('input',e=>{state.query=e.target.value;state.limit=45;render()});
$('guncoSearch').addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();$('guncoSearch').value='';state.query='';render()};if(e.key==='Enter'){e.preventDefault();$('guncoResults').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth',block:'start'})}});
$('guncoClear').addEventListener('click',()=>{state.query='';$('guncoSearch').value='';render();$('guncoSearch').focus()});
document.addEventListener('codex-language-changed',render);
document.addEventListener('calculator-view-change',e=>{if(e.detail?.view==='gunco')render()});
})();
