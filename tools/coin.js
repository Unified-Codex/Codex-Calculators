
(()=>{'use strict';
const disc=document.getElementById('coinDisc'), outcome=document.getElementById('coinOutcome'),flip=document.getElementById('coinFlipOnce'),ten=document.getElementById('coinFlipTen'),touch=document.getElementById('coinFlipTouch'),quick=document.getElementById('coinQuickMode'),summary=document.getElementById('coinSummary');
if(!disc)return;
const { labels } = window.codex_coin_strings;
let lang='en', angle=0,busy=false,shown=null,results=null;
const voidFace=document.getElementById('coinVoidFace');
const L=(i)=>(labels[lang]||labels.en)[i];
function getLang(){const selected=document.getElementById('rivenLanguage')?.value||'auto';const code=(window.codexResolvedLanguage?.()||document.documentElement.lang||'en').toLowerCase().split('-')[0];return labels[code]?code:'en';}
function update(){lang=getLang();document.getElementById('coinAppTitle').textContent=L(0);flip.textContent=L(1);ten.textContent=L(2);document.getElementById('coinQuickLabel').textContent=L(3);outcome.textContent=shown===null?L(4):shown===2?'The Void always wins in the end, Kiddo':shown===0?L(5):L(6);if(results)displayResults(results);}
function randomUnit(){const bytes=new Uint32Array(1);if(globalThis.crypto?.getRandomValues){crypto.getRandomValues(bytes);return bytes[0]/4294967296;}return Math.random();}
function sample(){return randomUnit()<.5?0:1;}
function setBusy(v){busy=v;flip.disabled=v;ten.disabled=v;touch.disabled=v;}
function resetVoid(){voidFace.hidden=true;voidFace.classList.remove('coin-glitch');}
function animateSide(side,duration){
  // Each 180° is a genuine face change. Finish on exactly the requested face,
  // using an even count of extra half-turns, with no final image swap.
  const current=angle;
  const normalized=((current%360)+360)%360;
  const currentSide=Math.round(normalized/180)%2;
  const additionalHalfTurns=12+(currentSide===side?0:1);
  const target=current+additionalHalfTurns*180;
  const keyframes=[];
  for(let i=0;i<=additionalHalfTurns;i++){
    const progress=i/additionalHalfTurns;
    keyframes.push({offset:progress,transform:`rotateY(${current+i*180}deg) rotateZ(${Math.sin(progress*Math.PI)*3}deg)`});
  }
  const animation=disc.animate(keyframes,{duration,easing:'cubic-bezier(.20,.48,.25,1)',fill:'forwards'});
  disc.classList.add('coin-spinning');
  return animation.finished.catch(()=>{}).then(()=>{
    angle=target;
    disc.style.transform=`rotateY(${angle}deg)`;
    animation.cancel();
    disc.classList.remove('coin-spinning');
  });
}
function instantSide(side){resetVoid();angle=(Math.floor(angle/360)+2)*360+(side?180:0);disc.style.transform=`rotateY(${angle}deg)`;}
function displayResults(arr){const lotus=arr.filter(x=>x===0).length,natah=arr.length-lotus;summary.hidden=false;summary.innerHTML=`<strong>${L(9)}</strong><div class="coin-bars"><span class="coin-lotus-bar" style="width:${lotus*10}%"></span><span class="coin-natah-bar" style="width:${natah*10}%"></span></div><div class="coin-stats"><span>${L(7)}: ${lotus}</span><span>${L(8)}: ${natah}</span></div><div class="coin-sequence">${arr.map(x=>x===0?L(7):L(8)).join(' · ')}</div>`;}
async function voidInterruption(fast){
  // Show the exact asset used by the Wally's Domain theme, on the coin itself.
  voidFace.hidden=false;
  if(!fast){voidFace.classList.remove('coin-glitch');void voidFace.offsetWidth;voidFace.classList.add('coin-glitch');await new Promise(resolve=>setTimeout(resolve,850));}
  else voidFace.classList.remove('coin-glitch');
  shown=2;outcome.textContent='The Void always wins in the end, Kiddo';
}
async function toss(n){
  if(busy)return;setBusy(true);resetVoid();results=null;summary.hidden=true;
  const arr=Array.from({length:n},sample);
  const fast=quick.checked||matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Easter egg is checked only on deliberate single flips, never Flip ×10.
  const voidRoll=n===1&&randomUnit()<0.01;
  outcome.textContent='…';
  for(let i=0;i<n;i++){
    if(fast)instantSide(arr[i]);
    else await animateSide(arr[i],n===1?3000:440);
    shown=arr[i];
    outcome.textContent=shown===0?L(5):L(6);
  }
  if(voidRoll)await voidInterruption(fast);
  if(n>1){results=arr;displayResults(arr);}
  setBusy(false);
}
flip.addEventListener('click',()=>toss(1));ten.addEventListener('click',()=>toss(10));touch.addEventListener('click',()=>toss(1));document.getElementById('rivenLanguage')?.addEventListener('change',update);document.addEventListener('calculator-view-change',e=>{if(e.detail.view==='coin')update()});update();
})();
