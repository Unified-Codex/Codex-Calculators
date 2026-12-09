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
  if(fromMenu)try{localStorage.setItem('rc-pal',k);localStorage.setItem('rc-pal-manual','1')}catch(e){}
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
$('tl').innerHTML=PAL.map(p=>`<li role="menuitemradio" tabindex="0" data-k="${p[0]}" aria-checked="false"><i style="background:${p[2]}"></i>${p[1]}</li>`).join('');
$('tb').onclick=()=>{
  if(!$('tl').hidden){closeT();return;}
  document.dispatchEvent(new Event('codex-theme-open'));
  $('tl').hidden=false;
  $('tb').setAttribute('aria-expanded','true');
};
$('tb').onkeydown=e=>{if(e.key==='Escape')closeT()};
document.addEventListener('codex-timezone-open',closeT);
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.tm'))closeT()});
$('tl').onclick=e=>{const li=e.target.closest('li');if(li){setPal(li.dataset.k,true);closeT()}};
$('tl').onkeydown=e=>{if((e.key==='Enter'||e.key===' ')&&e.target.dataset.k!==undefined){e.preventDefault();setPal(e.target.dataset.k,true);closeT();$('tb').focus()}else if(e.key==='Escape'){closeT();$('tb').focus()}};
document.addEventListener('click',e=>{if(!e.target.closest('.tm'))closeT()});
setPal(document.documentElement.dataset.pal??'');
$('ca').onclick=()=>{st.sel=st.sel.map(()=>-1);st.cleared=true;render()};
