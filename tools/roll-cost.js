
(function(){'use strict';
const $=id=>document.getElementById(id), overlay=$('rollCostOverlay');if(!overlay)return;
const { dict } = window.codex_roll_cost_strings;

const locale=()=>{let v=$('rivenLanguage')?.value||'auto';if(v==='auto'){v=(window.codexResolvedLanguage?.()||document.documentElement.lang||'en').split('-')[0].toLowerCase();}return dict[v]?v:'en'};
const { rollExtras } = window.codex_roll_cost_strings;

let t=dict.en, chosen=[], previousLayout=null, lastFocus=null;
let generation=0,worker=null,background=true;
function invalidate(){
 generation++;
 // Retain an idle worker's cached plan, cancel obsolete work immediately.
 if(worker&&$('rollOutput').hasAttribute('aria-busy')){
   worker.terminate();worker=null;
 }
 const out=$('rollOutput');out.replaceChildren();out.removeAttribute('aria-busy');
}
function solve(options,id,finish){
 if(background&&typeof Worker==='function'&&location.protocol!=='file:'){
  try{
   worker??=new Worker('./tools/kuva-model.js?v='+self.CODEX_VERSION);
   const current=worker;
   worker.onmessage=({data})=>{if(data.id===id&&id===generation)finish(data.result)};
   worker.onerror=event=>{
    event.preventDefault();if(worker!==current)return;worker.terminate();worker=null;background=false;
    if(id===generation)finish(window.kuvaModel.solve(options));
   };
   worker.postMessage({id,options});return;
  }catch{worker?.terminate();worker=null;background=false}
 }
 finish(window.kuvaModel.solve(options));
}
const fmt=n=>!Number.isFinite(n)?'—':n>=1e12?n.toExponential(2):Math.round(n).toLocaleString();
const pct=p=>p<=0?'0%':p>=.9999?'99.99%':Number((100*p).toPrecision(4))+'%';
const layouts=[{id:'2/0',p:2,n:0},{id:'2/1',p:2,n:1},{id:'3/0',p:3,n:0},{id:'3/1',p:3,n:1}];
const physical=['Impact Damage','Puncture Damage','Slash Damage'];
const spliced=new Set(SR.map(row=>row[0]));
const isStatEligible=(i,negative,excluded)=>avail(i,st.w)&&!excluded.has(S[i][0])&&(!negative||!NONEG.has(S[i][0]))&&!spliced.has(S[i][0]);
function exclusions(){const x=new Set();physical.forEach(name=>{const i=STAT_INDEX.get(name);if(i!==undefined&&restrictedIPS(i))x.add(name)});$('rollIPChecks').querySelectorAll('input:checked').forEach(el=>x.add(el.value));return x;}
function syncExclusions(){const hidden=physical.map(n=>{const i=STAT_INDEX.get(n);return i!==undefined&&restrictedIPS(i)});$('rollIPChecks').querySelectorAll('input').forEach((el,i)=>{el.checked=hidden[i];el.disabled=hidden[i];el.closest('label').title=hidden[i]?rivenUi('Verified weapon-specific restriction'):''})}
function labels(){
 t=dict[locale()]||dict.en;
 ['rollTitle','rollIntro','rollLayoutLabel','rollCyclesLabel','rollBudgetLabel','rollIPTitle','rollIPInfo','rollCompute'].forEach((id,i)=>{$(id).textContent=t[i]});
 $('rollCostOpen').textContent=t[0];$('rollCostClose').setAttribute('aria-label',t[23]);
 $('rollIPChecks').querySelectorAll('label span').forEach((el,i)=>el.textContent=t[24+i]);
 const parts=rollExtras[locale()]||rollExtras.en;
 $('rollClear').textContent=parts[0];
 const p=$('rollIPExample'),strong=document.createElement('strong');strong.textContent=parts[2];
 p.replaceChildren(document.createTextNode(parts[1]),strong,document.createTextNode(parts[3]));
}

function layout(){return layouts.find(x=>x.id===$('rollLayout').value)||layouts[3]}
function updateSlotExclusivity(){
 // Alternatives for a spliced result must all belong to ONE positive slot.
 // Ordinary stats can similarly be selected in only one slot.
 const owners=new Map();let spliceOwner=-1;
 chosen.forEach((set,k)=>set.forEach(i=>{
  owners.set(i,k);
  if(spliced.has(S[i][0])&&spliceOwner<0)spliceOwner=k;
 }));
 $('rollSlots').querySelectorAll('.roll-slot').forEach((card,k)=>{
  card.querySelector('small').textContent=chosen[k].size
    ? [...chosen[k]].map(id=>rivenLabel(S[id][0])).join(' / '):t[10];
  const scroller=card.querySelector('.roll-slot-options');
  const rows=[...scroller.querySelectorAll('label')];
  for(const row of rows){
   const cb=row.querySelector('input[type="checkbox"]'),i=Number(cb.value);
   const selectedElsewhere=owners.has(i)&&owners.get(i)!==k;
   const otherSplice=spliced.has(S[i][0])&&spliceOwner>=0&&spliceOwner!==k;
   cb.disabled=selectedElsewhere||otherSplice;
   cb.title=otherSplice?rivenUi('Only one Spliced stat allowed per riven'):selectedElsewhere?rivenUi('Stat already selected elsewhere'):'';
   row.title=cb.title;
   row.style.opacity=cb.disabled?'0.48':'';
   row.style.cursor=cb.disabled?'not-allowed':'';
  }
  // Keep the main dropdown's priority order for available choices.
  // Move unavailable choices to the bottom, retaining their relative order.
  rows.sort((a,b)=>{
   const ca=a.querySelector('input'),cb=b.querySelector('input');
   return Number(ca.disabled)-Number(cb.disabled)||Number(a.dataset.priority)-Number(b.dataset.priority);
  }).forEach(row=>scroller.append(row));
 });
}
function buildSlots(){
 invalidate();
 const cfg=layout(),old=chosen,prior=previousLayout||cfg;
 chosen=Array.from({length:cfg.p},(_,i)=>i<prior.p&&old[i]?old[i]:new Set());
 if(cfg.n)chosen.push(prior.n&&old[prior.p]?old[prior.p]:new Set());
 previousLayout=cfg;
 const ex=exclusions();
 // Normalize persisted selections: a stat may occupy only one box, and
 // every spliced-stat alternative must share the same positive box.
 const used=new Set();let spliceOwner=-1;
 chosen.forEach((set,k)=>{for(const i of [...set]){
  const isSplice=spliced.has(S[i][0]);
  if(!avail(i,st.w)||ex.has(S[i][0])||(k>=cfg.p&&NONEG.has(S[i][0]))||used.has(i)||(isSplice&&(k>=cfg.p||(spliceOwner>=0&&spliceOwner!==k)))){
   set.delete(i);continue;
  }
  used.add(i);if(isSplice)spliceOwner=k;
 }});
 const root=$('rollSlots');root.replaceChildren();
 for(let k=0;k<chosen.length;k++){
  const neg=k>=cfg.p,card=document.createElement('div');card.className='roll-slot';
  const title=document.createElement('strong');title.textContent=(neg?t[9]:t[8])+' '+(neg?k-cfg.p+1:k+1);card.append(title);
  const tip=document.createElement('small');tip.textContent=t[10];card.append(tip);
  const scroller=document.createElement('div');scroller.className='roll-slot-options';
  // Same category-specific priority order as the main Riven dropdowns.
  const allowed=(neg?ORDN:ORD).filter(i=>isStatEligible(i,neg,ex)||(spliced.has(S[i][0])&&avail(i,st.w)&&!neg));
  for(const i of allowed){
   const line=document.createElement('label'),cb=document.createElement('input');line.dataset.priority=String(allowed.indexOf(i));cb.type='checkbox';cb.value=i;cb.checked=chosen[k].has(i);
   cb.addEventListener('change',()=>{if(cb.checked){const otherSplice=spliced.has(S[i][0])&&chosen.some((set,j)=>j!==k&&[...set].some(v=>spliced.has(S[v][0])));const alreadyElsewhere=chosen.some((set,j)=>j!==k&&set.has(i));if(otherSplice||alreadyElsewhere){cb.checked=false;return}chosen[k].add(i)}else{chosen[k].delete(i)}invalidate();updateSlotExclusivity()});
   const name=document.createElement('span');name.textContent=rivenLabel(S[i][0])+(spliced.has(S[i][0])?' ✧':'');line.append(cb,name);scroller.append(line);
  }
  card.append(scroller);root.append(card);
 }
 updateSlotExclusivity();
}
function compute(){
 const cfg=layout(),ex=exclusions(),out=$('rollOutput');
 invalidate();
 for(const field of [$('rollBudget'),$('rollCycles')])if(!field.reportValidity())return;
 const start=Number($('rollCycles').value);
 const budget=$('rollBudget').value===''?null:Number($('rollBudget').value);
 const ids=S.map((_,i)=>i);
 const pos=ids.filter(i=>isStatEligible(i,false,ex));
 const neg=ids.filter(i=>isStatEligible(i,true,ex));
 const slots=chosen.slice(0,cfg.p);
 const negative=cfg.n?chosen[cfg.p]:null;
 const spliceSlot=slots.findIndex(slot=>[...slot].some(i=>spliced.has(S[i][0])));
 const pairs=[];
 for(const [name,a,b] of SR){
   if(!slots[spliceSlot]?.has(STAT_INDEX.get(name)))continue;
   const left=STAT_INDEX.get(a),right=STAT_INDEX.get(b);
   if(pos.includes(left)&&pos.includes(right))pairs.push([left,right]);
 }
 const options={slots,negative,pos,neg,pairs,spliceSlot,start,budget};
 out.setAttribute('aria-busy','true');out.append(document.createElement('progress'));
 solve(options,generation,result=>renderResult(options,result));
}
function renderResult({start,budget,pairs},result){
 const out=$('rollOutput');
 out.removeAttribute('aria-busy');out.replaceChildren();
 if(!result){out.textContent=t[18];return}
 const words=window.codex_roll_cost_strings.results[locale()].split('|');
 const line=(tag,text)=>{
   const item=document.createElement(tag);
   item.textContent=text;out.append(item);return item;
 };
 line('p',t[11]+' · '+fmt(result.kuva)+' Kuva').className='roll-resultline';
 line('p',words[0]+' · '+Number(result.cycles.toFixed(2)).toLocaleString());
 if(budget!==null)line('p',t[12]+' · '+pct(result.success));
 const table=line('table','');
 for(const [i,amount] of result.thresholds.entries()){
   const row=table.insertRow();
   row.insertCell().textContent=[50,90,95][i]+'%';
   row.insertCell().textContent=fmt(amount)+' Kuva';
 }
 function priorities(title,locks){
   if(!locks.length)return;
   const groups=[];
   for(const lock of locks){
     if(!groups.length||Math.abs(groups.at(-1).value-lock.value)>.01)groups.push({value:lock.value,names:[]});
     groups.at(-1).names.push((lock.negative?'− ':'+ ')+rivenLabel(S[lock.id][0]));
   }
   const details=line('details','');
   const summary=document.createElement('summary');
   summary.textContent=title+' · '+groups[0].names.join(' / ');
   details.append(summary);
   const list=document.createElement('ol');
   for(const group of groups){
     const item=document.createElement('li');
     item.textContent=group.names.join(' / ');list.append(item);
   }
   details.append(list);
 }
 line('p',words[1]);
 priorities(words[2],result.locks);
 if(pairs.length){
   line('p',words[3]+' · '+pairs.map(pair=>pair.map(i=>rivenLabel(S[i][0])).join(' + ')).join(' / '));
   priorities(words[4],result.afterLocks);
 }
 if(result.direct>0){
   const p=result.direct;
   let expected=3500/p;
   for(let i=start;i<9;i++)expected-=(3500-window.kuvaModel.price(i))*(1-p)**(i-start);
   let direct=t[13]+' · '+fmt(expected)+' Kuva · '+t[19]+' '+pct(p);
   if(budget!==null){
     let left=budget,tries=0;
     while(start+tries<9&&left>=window.kuvaModel.price(start+tries)){
       left-=window.kuvaModel.price(start+tries++);
     }
     if(start+tries>=9)tries+=Math.floor(left/3500);
     direct+=' · '+t[12]+' '+pct(-Math.expm1(tries*Math.log1p(-p)));
   }
   line('p',direct);
 }
 line('small',words[5]);
}

function open(){lastFocus=document.activeElement;labels();$('rollLayout').value=C[st.c]?.id||'3/1';syncExclusions();chosen=[];previousLayout=null;const cfg=layout();for(let k=0;k<cfg.p+cfg.n;k++){const i=st.sel[k];chosen.push(new Set(Number.isInteger(i)&&i>=0?[i]:[]))}buildSlots();$('rollOutput').replaceChildren();overlay.dataset.priorOverflow=document.body.style.overflow;overlay.hidden=false;document.body.style.overflow='hidden';$('rollCostClose').focus()}
function close(focus=true){
  if(overlay.hidden)return;
  invalidate();worker?.terminate();worker=null;
  overlay.hidden=true;document.body.style.overflow=overlay.dataset.priorOverflow||'';
  if(focus)lastFocus?.focus?.();
 }
 document.addEventListener('calculator-view-change',e=>{if(e.detail.view!=='riven')close(false)});
 overlay.addEventListener('keydown',e=>{
  if(e.key!=='Tab')return;
  const nodes=[...overlay.querySelectorAll('button,input,select,summary,a[href]')].filter(el=>!el.disabled&&el.getClientRects().length);
  const first=nodes[0],last=nodes.at(-1);
  if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
  else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
 });
$('rollClear').addEventListener('click',()=>{chosen=chosen.map(()=>new Set());syncExclusions();buildSlots();$('rollOutput').replaceChildren()});$('rollCostOpen').addEventListener('click',open);$('rollCostClose').addEventListener('click',close);overlay.addEventListener('click',e=>{if(e.target===overlay)close()});document.addEventListener('keydown',e=>{if(!overlay.hidden&&e.key==='Escape')close()});for(const field of ['rollCycles','rollBudget'])$(field).addEventListener('input',invalidate);
$('rollLayout').addEventListener('change',buildSlots);$('rollIPChecks').addEventListener('change',buildSlots);$('rollCompute').addEventListener('click',compute);$('rivenLanguage')?.addEventListener('change',()=>{labels();if(!overlay.hidden)buildSlots()});labels();
})();
