// Only the explicitly selected theme can trigger the brief environmental effect.
let wallyChanceTimer=null,wallyEffectTimer=null;
function triggerWallyOmen(){
  if(document.documentElement.dataset.pal!=='wally'||document.hidden||
     window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const body=document.body;
  body.classList.remove('wally-omen');
  void body.offsetWidth; // Restart on deliberate re-selection of Wallys Domain.
  body.classList.add('wally-omen');
  clearTimeout(wallyEffectTimer);
  wallyEffectTimer=setTimeout(()=>body.classList.remove('wally-omen'),400);
}
function clearWallyOmenOnBackground(){
  clearTimeout(wallyEffectTimer);
  document.body.classList.remove('wally-omen');
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)clearWallyOmenOnBackground();
});
window.addEventListener('pagehide',clearWallyOmenOnBackground);
function setPal(k,fromMenu=false){
  if(!PAL.some(p=>p[0]===k))k='';
  applyPalette(k);
  if(fromMenu&&window.codexPreferences.write('rc-pal',k))window.codexPreferences.write('rc-pal-manual','1');
  [...$('tl').children].forEach(li=>li.setAttribute('aria-checked',li.dataset.k===k));
  if(k==='wally'){
    if(!wallyChanceTimer){
      wallyChanceTimer=setInterval(()=>{
        if(!document.hidden&&Math.random()<.01)triggerWallyOmen();
      },30000);
    }
    if(fromMenu)triggerWallyOmen();
  }else{
    if(wallyChanceTimer!==null){clearInterval(wallyChanceTimer);wallyChanceTimer=null;}
    clearTimeout(wallyEffectTimer);
    document.body.classList.remove('wally-omen');
  }
}
const closeT=()=>{$('tl').hidden=true;$('tb').setAttribute('aria-expanded','false')};
$('tl').innerHTML=PAL.map(p=>`<li role="menuitemradio" tabindex="-1" data-k="${p[0]}" aria-checked="false"><i style="background:${p[2]}"></i>${p[1]}</li>`).join('');
function themeFocus(item,focus=true){
  for(const option of $('tl').children)option.tabIndex=option===item?0:-1;
  if(focus)item.focus();
}
function openT(item,focus=true){
  document.dispatchEvent(new Event('codex-theme-open'));
  $('tl').hidden=false;
  $('tb').setAttribute('aria-expanded','true');
  themeFocus(item,focus);
}
$('tb').onclick=e=>{
  if(!$('tl').hidden){closeT();return;}
  openT($('tl').querySelector('[aria-checked=true]'),!e.detail);
};
$('tb').onkeydown=e=>{
  if(e.key==='Escape')closeT();
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.preventDefault();
    openT(e.key==='ArrowDown'?$('tl').firstElementChild:$('tl').lastElementChild);
  }
};
$('tb').closest('.tm').addEventListener('focusout',e=>{
  if(e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget))closeT();
});
document.addEventListener('codex-timezone-open',closeT);
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.tm'))closeT()});
$('tl').onclick=e=>{const li=e.target.closest('li');if(li){setPal(li.dataset.k,true);closeT()}};
$('tl').onkeydown=e=>{
  const menu=$('tl'),item=e.target;
  if(item.dataset.k===undefined)return;
  switch(e.key){
    case 'ArrowDown':themeFocus(item.nextElementSibling||menu.firstElementChild);break;
    case 'ArrowUp':themeFocus(item.previousElementSibling||menu.lastElementChild);break;
    case 'Home':themeFocus(menu.firstElementChild);break;
    case 'End':themeFocus(menu.lastElementChild);break;
    case 'Enter':case ' ':setPal(item.dataset.k,true);closeT();$('tb').focus();break;
    case 'Escape':closeT();$('tb').focus();break;
    default:return;
  }
  e.preventDefault();
};
document.addEventListener('click',e=>{if(!e.target.closest('.tm'))closeT()});
setPal(document.documentElement.dataset.pal??'');

