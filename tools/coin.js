
(()=>{'use strict';
const disc=document.getElementById('coinDisc'), outcome=document.getElementById('coinOutcome'),flip=document.getElementById('coinFlipOnce'),ten=document.getElementById('coinFlipTen'),touch=document.getElementById('coinFlipTouch'),quick=document.getElementById('coinQuickMode'),summary=document.getElementById('coinSummary');
if(!disc)return;
const { labels } = window.codex_coin_strings;
let lang='en',facing=0,busy=false,shown=null,results=null;
const faces=[disc.querySelector('.coin-front'),disc.querySelector('.coin-back')];
// Start loading both portraits when the tool opens, including the hidden one.
const artworkReady=Promise.all(faces.map(face=>{
  const image=face.querySelector('img');
  image.loading='eager';
  return image.decode().catch(()=>{});
}));
const voidFace=document.getElementById('coinVoidFace');
const L=(i)=>(labels[lang]||labels.en)[i];
function getLang(){const selected=document.getElementById('rivenLanguage')?.value||'auto';const code=(window.codexResolvedLanguage?.()||document.documentElement.lang||'en').toLowerCase().split('-')[0];return labels[code]?code:'en';}
function update(){lang=getLang();document.getElementById('coinAppTitle').textContent=L(0);flip.textContent=L(1);ten.textContent=L(2);document.getElementById('coinQuickLabel').textContent=L(3);outcome.textContent=shown===null?L(4):shown===2?'The Void always wins in the end, Kiddo':shown===0?L(5):L(6);if(results)displayResults(results);}
function randomUnit(){const bytes=new Uint32Array(1);if(globalThis.crypto?.getRandomValues){crypto.getRandomValues(bytes);return bytes[0]/4294967296;}return Math.random();}
function sample(){return randomUnit()<.5?0:1;}
function setBusy(v){busy=v;flip.disabled=v;ten.disabled=v;touch.disabled=v;}
function resetVoid(){voidFace.hidden=true;voidFace.classList.remove('coin-glitch');}
function showFace(side){
  if(side===facing)return;
  faces[facing].hidden=true;
  faces[side].hidden=false;
  facing=side;
}
async function animateSide(side,batch){
  await artworkReady;
  const start=facing*Math.PI;
  const halfTurns=(batch?2:6)+(facing===side?0:1);
  const duration=batch?440:3000;
  // The sign selects the portrait. Its magnitude projects the disc's width.
  // Both come from one angle, so faces always meet at the thin edge.
  return new Promise(resolve=>{
    let started;
    function frame(now){
      started??=now;
      const progress=Math.min((now-started)/duration,1);
      const rotation=1-(1-progress)**1.6;
      const width=Math.cos(start+halfTurns*Math.PI*rotation);
      showFace(width<0?1:0);
      if(progress===1){
        disc.style.removeProperty('transform');
        resolve();
        return;
      }
      const lift=-10*Math.sin(Math.PI*progress);
      disc.style.transform=`translateY(${lift}%) scaleX(${Math.abs(width)})`;
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
}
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
    if(fast)showFace(arr[i]);
    else await animateSide(arr[i],n>1);
    shown=arr[i];
    outcome.textContent=shown===0?L(5):L(6);
  }
  if(voidRoll)await voidInterruption(fast);
  if(n>1){results=arr;displayResults(arr);}
  setBusy(false);
}
flip.addEventListener('click',()=>toss(1));ten.addEventListener('click',()=>toss(10));touch.addEventListener('click',()=>toss(1));document.getElementById('rivenLanguage')?.addEventListener('change',update);document.addEventListener('calculator-view-change',e=>{if(e.detail.view==='coin')update()});update();
})();
