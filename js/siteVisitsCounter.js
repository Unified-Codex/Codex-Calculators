// Only the aggregate display reads this public snapshot. The existing
// GoatCounter integration in the page shell handles visits independently.
(function(){
  'use strict';
  const box=document.getElementById('vc'),num=document.getElementById('vcn');
  if(!box||!num)return;
  const KEY='riven-calculator-public-views-v1';
  const HOUR=3600000;
  let shown=null,lastCheck=0,inFlight=false;
  function render(data){
    if(!Number.isSafeInteger(data?.count)||data.count<1||!Number.isSafeInteger(data.time)||
       data.time<=0||data.time>Date.now()+300000||data.time<(shown?.time||0))return false;
    const stale=!navigator.onLine||Date.now()-data.time>6*HOUR;
    const label=(stale?'≈':'')+data.count.toLocaleString('en-US');
    if(num.textContent!==label)num.textContent=label;
    if(shown&&shown.count!==data.count){
      box.classList.remove('bump');void box.offsetWidth;box.classList.add('bump');
    }
    shown=data;
    return true;
  }
  async function refresh(){
    if(shown)render(shown);
    if(inFlight||!navigator.onLine||Date.now()-lastCheck<HOUR)return;
    inFlight=true;
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),8000);
    try{
      const response=await fetch(window.codexMemory?'https://unified-codex.github.io/Codex-Calculators/data/visits.json':'./data/visits.json',{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-cache',signal:controller.signal});
      if(!response.ok)return;
      const data=await response.json();
      if(!render(data))return;
      lastCheck=Date.now();
      try{localStorage.setItem(KEY,JSON.stringify({count:data.count,time:data.time}));}catch{}
    }catch{
      // A failed refresh must never replace a known total with a dash.
    }finally{clearTimeout(timeout);inFlight=false}
  }
  try{render(JSON.parse(localStorage.getItem(KEY)))}catch{}
  function visible(){if(document.visibilityState==='visible')refresh()}
  setTimeout(visible,1000);
  setInterval(visible,HOUR);
  document.getElementById('versionBtn')?.addEventListener('click',refresh);
  addEventListener('online',refresh);
  addEventListener('offline',()=>{if(shown)render(shown)});
  document.addEventListener('visibilitychange',visible);
})();
