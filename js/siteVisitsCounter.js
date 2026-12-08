
/* Public GoatCounter site-wide visitor counter. Does not use a secret API key.
   GoatCounter requires Settings > Allow adding visitor counts on your website.
   Public counter responses may be cached for up to four hours. */
(function(){
  'use strict';
  const box=document.getElementById('vc'),num=document.getElementById('vcn');
  if(!box||!num)return;
  const URL='https://unified-codex.goatcounter.com/counter/TOTAL.json';
  const REFRESH=60*60*1000;
  let lastCheck=0,shown=null,inFlight=false;
  const KEY='riven-calculator-public-views-v1';
  const MAX_CACHE_AGE=6*60*60*1000;
  box.hidden=false;
  function render(value,cacheResult=false){
    if(!Number.isSafeInteger(value)||value<0)return;
    num.textContent=(cacheResult?'':'≈')+value.toLocaleString('en-US');
    if(shown!==null&&shown!==value){
      box.classList.remove('bump');void box.offsetWidth;box.classList.add('bump');
    }
    shown=value;
    if(cacheResult){
      try{localStorage.setItem(KEY,JSON.stringify({count:value,time:Date.now()}));}catch(e){}
    }
  }
  async function load(){
    if(inFlight||!navigator.onLine)return;
    inFlight=true;lastCheck=Date.now();
    try{
      const r=await fetch(URL,{cache:'no-store',mode:'cors'});
      if(!r.ok)throw new Error('GoatCounter counter returned HTTP '+r.status);
      const data=await r.json();
      const raw=String(data?.count??'').trim();
      if(!/^\d[\d,\s]*$/.test(raw))throw new Error('Invalid count');
      const n=Number(raw.replace(/[,\s]/g,''));
      render(n,true);
    }catch(e){
      if(shown===null){
        num.textContent='—';
      } else {
        num.textContent='≈'+shown.toLocaleString('en-US');
      }
    }finally{inFlight=false;}
  }
  // On a blocked request, show a recently fetched value instead of a blank counter.
  // It is a last-known value, not a claim that every visit can be tracked.
  try{
    const cached=JSON.parse(localStorage.getItem(KEY)||'null');
    if(cached&&Number.isFinite(cached.time)&&Date.now()-cached.time<MAX_CACHE_AGE){
      render(cached.count);
    }
  }catch(e){}
  setTimeout(load,1000);
  setInterval(function(){if(document.visibilityState==='visible')load()},REFRESH);
  addEventListener('online',load);
  document.addEventListener('visibilitychange',function(){
    if(document.visibilityState==='visible'&&Date.now()-lastCheck>=REFRESH)load();
  });
})();
