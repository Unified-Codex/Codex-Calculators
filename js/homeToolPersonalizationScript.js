
(()=>{'use strict';
// v8 resets the old grid for everyone once. Only subsequent drags write this new order key.
const KEYS={hidden:'codex-hidden-tools-v1',order:'codex-tool-order-v2',default:'codex-tools-default-page-v1'};
const grid=document.querySelector('#calculatorHome .calc-choice-grid');
const section=document.getElementById('hiddenToolsSection');
if(!grid||!section)return;
const valid=Object.keys(window.codexTools);
const cards=new Map([...grid.querySelectorAll('.calc-choice-item')].map(card=>[card.querySelector('[data-open-calculator]')?.dataset.openCalculator,card]));
const count=document.getElementById('hiddenToolsCount'),toggle=document.getElementById('hiddenToolsToggle'),list=document.getElementById('hiddenToolsList'),items=document.getElementById('hiddenToolsItems');
let hidden=[],order=[...valid],expanded=false;
const {readJSON:read,writeJSON:save,watch}=window.codexPreferences;
function restoreHidden(){
 const stored=read(KEYS.hidden);
 hidden=Array.isArray(stored)?valid.filter(id=>stored.includes(id)):[];
}
function restoreOrder(){
 const stored=read(KEYS.order);
 order=Array.isArray(stored)?[...new Set([...stored.filter(id=>valid.includes(id)),...valid])]:[...valid];
}
restoreHidden();restoreOrder();
for(const [key,restore] of [[KEYS.hidden,restoreHidden],[KEYS.order,restoreOrder]]){
 watch(key,()=>{
  if(drag)endDrag(true);
  restore();render();
  if(key===KEYS.hidden)document.dispatchEvent(new Event('codex-hidden-change'));
 });
}
function name(id){return cards.get(id)?.querySelector('.choice-title')?.textContent?.trim()||id;}
function syncLabels(){
 const text=window.rivenLongTranslate;
 const visible=order.filter(id=>!hidden.includes(id));
 const number=new Intl.NumberFormat(document.documentElement.lang);
 for(const [id,card] of cards){
  const handle=card.querySelector('[data-drag-tool]'),title=name(id);
  const position=visible.indexOf(id)+1;
  const counter=position?' · '+number.format(position)+' / '+number.format(visible.length):'';
  handle.setAttribute('aria-label',title+' · '+text('Drag to reorder; use arrow keys to move')+counter);
  card.querySelector('[data-hide-tool]').setAttribute('aria-label',text('Hide Tool')+' · '+title);
 }
 // Hidden rows are created from the current title, which may already be translated.
 for(const row of items.children){
  const title=name(row.dataset.tool);
  row.firstElementChild.textContent=title;
  row.lastElementChild.setAttribute('aria-label',text('Show Tool')+' · '+title);
 }
}
document.addEventListener('codex-language-changed',syncLabels);
function commitHidden(next){
 if(!save(KEYS.hidden,next))return false;
 hidden=next;
 if(!hidden.length)expanded=false;
 try{
  if(hidden.includes(localStorage.getItem(KEYS.default)))window.codexPreferences.write(KEYS.default,'home');
 }catch{window.codexPreferences.warn()}
 render();
 document.dispatchEvent(new Event('codex-hidden-change'));
 return true;
}
function render(){
 order.forEach(id=>{const card=cards.get(id);if(!card)return;card.hidden=hidden.includes(id);grid.appendChild(card);});
 section.hidden=hidden.length===0;count.textContent=String(hidden.length);
 list.hidden=!expanded;toggle.setAttribute('aria-expanded',String(expanded));document.getElementById('hiddenToolsChevron').textContent=expanded?'▴':'▾';
 items.replaceChildren();
 order.filter(id=>hidden.includes(id)).forEach(id=>{
  const row=document.createElement('div');row.className='hidden-tool-row';row.dataset.tool=id;
  const label=document.createElement('span'),show=document.createElement('button');
  show.type='button';show.textContent='Show Tool';
  show.addEventListener('click',event=>{
   restoreHidden();
   if(!commitHidden(hidden.filter(x=>x!==id)))return;
   if(!event.detail)cards.get(id).querySelector('[data-open-calculator]').focus();
  });
  row.append(label,show);items.append(row);
 });
 syncLabels();
}
function setOrderFromVisible(){
 const visible=shownCards().map(e=>e.querySelector('[data-open-calculator]').dataset.openCalculator);
 let i=0;
 const next=order.map(id=>hidden.includes(id)?id:visible[i++]);
 if(!save(KEYS.order,next)){restoreOrder();render();return}
 order=next;syncLabels();
}
for(const btn of document.querySelectorAll('[data-hide-tool]'))btn.addEventListener('click',event=>{
 const id=btn.dataset.hideTool;restoreHidden();
 if(!hidden.includes(id)){
  const index=shownCards().indexOf(cards.get(id));
  if(!commitHidden([...hidden,id]))return;
  if(!event.detail){
   const visible=shownCards();
   (visible[Math.min(index,visible.length-1)]?.querySelector('[data-open-calculator]')||toggle).focus();
  }
 }
});
toggle.addEventListener('click',()=>{expanded=!expanded;render();});
document.getElementById('showAllTools').addEventListener('click',event=>{
 const first=order.find(id=>hidden.includes(id));
 if(!commitHidden([]))return;
 if(!event.detail)cards.get(first)?.querySelector('[data-open-calculator]').focus();
});
let drag=null, frame=0, autoScroll=0;
const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const shownCards=()=>[...grid.querySelectorAll('.calc-choice-item:not([hidden])')];
function animateReflow(mutation){
 // Capture where cards are ACTUALLY being painted, then stop earlier animations
 // before changing layout. Otherwise the next move measures animated positions
 // and repeatedly reverses the previous move.
 const visible=shownCards();
 const before=new Map(visible.map(card=>[card,card.getBoundingClientRect()]));
 for(const card of visible)card.getAnimations().filter(a=>a.id==='codex-reorder').forEach(a=>a.cancel());
 mutation();
 if(reduced())return;
 for(const card of shownCards()){
  if(drag&&card===drag.card)continue;
  const prev=before.get(card);if(!prev)continue;
  const now=card.getBoundingClientRect();const dx=prev.left-now.left,dy=prev.top-now.top;
  if(Math.abs(dx)+Math.abs(dy)<.5)continue;
  const a=card.animate([{transform:`translate(${dx}px, ${dy}px)`},{transform:'translate(0, 0)'}],{duration:230,easing:'cubic-bezier(.22,.75,.28,1)'});
  a.id='codex-reorder';
 }
}
function shiftOrder(card, before){
 if(card===before)return;
 animateReflow(()=>grid.insertBefore(card,before));
}
function dragMove(x,y){
 if(!drag)return;
 drag.x=x;drag.y=y;
 if(!frame)frame=requestAnimationFrame(()=>{
  frame=0;if(!drag)return;
  const d=drag;
  if(!d.started&&Math.hypot(d.x-d.startX,d.y-d.startY)<5)return;
  if(!d.started){
   d.started=true;
   // Freeze the grid's slot geometry before any card starts animating.
   const initial=shownCards();
   d.baseX=scrollX;d.baseY=scrollY;
   d.slots=initial.map(card=>{const r=card.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};});
   d.slotIndex=initial.indexOf(d.card);
   d.lastShift=-Infinity;
   const r=d.card.getBoundingClientRect();
   d.ghost=d.card.cloneNode(true);
   d.ghost.classList.add('tool-drag-preview');d.ghost.removeAttribute('hidden');
   Object.assign(d.ghost.style,{position:'fixed',left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px',margin:'0',zIndex:'2147483000',pointerEvents:'none',boxSizing:'border-box',transform:'translate3d(0,0,0)',transition:'none'});
   document.body.appendChild(d.ghost);
   d.card.classList.add('tool-drag-placeholder');
   d.ghostLeft=r.left;d.ghostTop=r.top;
  }
  const dx=d.x-d.startX,dy=d.y-d.startY;
  d.ghost.style.transform=`translate3d(${dx}px,${dy}px,0)`;
  // The target slots are captured when dragging STARTS. Do NOT derive targets
  // from the moving, animated cards: that creates a feedback loop/flicker.
  if(!d.slots?.length)return;
  const pageX=d.x+scrollX-d.baseX,pageY=d.y+scrollY-d.baseY;
  let bestIndex=d.slotIndex,bestDistance=Infinity;
  for(let i=0;i<d.slots.length;i++){
   const slot=d.slots[i];
   const distance=(pageX-slot.x)**2+(pageY-slot.y)**2;
   if(distance<bestDistance){bestDistance=distance;bestIndex=i;}
  }
  if(bestIndex===d.slotIndex)return;
  const active=d.slots[d.slotIndex];
  const activeDistance=(pageX-active.x)**2+(pageY-active.y)**2;
  // Require a definite advantage before changing insertion slots. Briefly
  // lock after a move to avoid ping-pong on a row/column boundary.
  if(activeDistance-bestDistance<Math.pow(26,2)||performance.now()-d.lastShift<110)return;
  const items=shownCards();
  const oldIndex=items.indexOf(d.card);
  const targetIndex=Math.min(bestIndex,items.length-1);
  if(oldIndex===targetIndex){d.slotIndex=targetIndex;return;}
  const others=items.filter(card=>card!==d.card);
  const target=others[targetIndex]||null;
  animateReflow(()=>grid.insertBefore(d.card,target));
  d.slotIndex=targetIndex;
  d.lastShift=performance.now();
 });
}
function endDrag(cancelled=false){
 const d=drag;if(!d)return;drag=null;
 cancelAnimationFrame(frame);frame=0;cancelAnimationFrame(autoScroll);autoScroll=0;
 document.body.classList.remove('tool-sort-active');
 if(d.ghost){
  const destination=d.card.getBoundingClientRect();
  const x=destination.left-d.ghostLeft,y=destination.top-d.ghostTop;
  const animation=d.ghost.animate([{transform:d.ghost.style.transform},{transform:`translate3d(${x}px,${y}px,0)`,opacity:.9}],{duration:reduced()?0:150,easing:'ease-out'});
  animation.finished.catch(()=>{}).then(()=>d.ghost.remove());
  if(!cancelled)setOrderFromVisible();
 }
 d.card.classList.remove('tool-drag-placeholder');
 if(cancelled&&d.started)render();
}
for(const handle of document.querySelectorAll('[data-drag-tool]')){
 handle.setAttribute('aria-keyshortcuts','ArrowUp ArrowDown ArrowLeft ArrowRight');
 handle.addEventListener('pointerdown',e=>{
  if(e.button!==0||drag)return;
  const card=cards.get(handle.dataset.dragTool);if(!card||card.hidden)return;
  drag={card,id:e.pointerId,startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY,started:false,ghost:null};
  document.body.classList.add('tool-sort-active');if(!autoScroll)autoScroll=requestAnimationFrame(scrollLoop);e.preventDefault();
 });
 handle.addEventListener('keydown',e=>{
  if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();const card=cards.get(handle.dataset.dragTool),visible=shownCards(),idx=visible.indexOf(card);
  const style=getComputedStyle(grid),cols=style.gridTemplateColumns.split(' ').length;
  const forward=style.direction==='rtl'?'ArrowLeft':'ArrowRight';
  const delta=e.key==='ArrowUp'?-cols:e.key==='ArrowDown'?cols:e.key===forward?1:-1;
  const destination=Math.max(0,Math.min(visible.length-1,idx+delta));
  if(idx===destination)return;
  const other=visible[destination];
  animateReflow(()=>grid.insertBefore(card,destination<idx?other:other.nextSibling));
  setOrderFromVisible();handle.focus();
 });
}
window.addEventListener('pointermove',e=>{if(drag&&e.pointerId===drag.id){dragMove(e.clientX,e.clientY);e.preventDefault();}},{passive:false});
window.addEventListener('pointerup',e=>{if(drag&&e.pointerId===drag.id)endDrag();});
window.addEventListener('pointercancel',e=>{if(drag&&e.pointerId===drag.id)endDrag(true);});
window.addEventListener('blur',()=>endDrag(true));
// Scroll the page smoothly if the pointer approaches the viewport edges.
function scrollLoop(){
 if(drag&&drag.started){const edge=85,y=drag.y,h=innerHeight;const amount=y<edge?-Math.min(14,(edge-y)*.16):y>h-edge?Math.min(14,(y-(h-edge))*.16):0;if(amount){window.scrollBy(0,amount);dragMove(drag.x,drag.y);}}
 if(drag)autoScroll=requestAnimationFrame(scrollLoop);else autoScroll=0;
}
render();
})();
