// The dashboard and trackers share one public fallback request during an outage.
(()=>{
  let pending,last,checked=0;
  const current=t=>Number.isSafeInteger(t)&&t<=Date.now()+60000&&t>=Date.now()-600000;
  // A fresh section must not grant a stale section another ten minutes.
  window.codexRotationTime=(other,field)=>{
    const time=other?.[field]??other?.time;
    return current(time)?Math.min(Date.now(),time):0;
  };
  window.codexRotations=async()=>{
    if(last&&Date.now()-checked<30000&&current(last.time))return last;
    if(pending)return pending;
    const origin=window.codexApiOrigin||'https://codex-accounts.unified-codex.workers.dev';
    pending=(async()=>{
      const response=await fetch(origin+'/api/rotations',{credentials:'omit',referrerPolicy:'no-referrer',
        redirect:'error',signal:AbortSignal.timeout(8000)});
      if(!response.ok)throw Error('Backup unavailable');
      const data=await response.json();
      if(!current(data?.time)||
         !Array.isArray(data.fissures)||!Array.isArray(data.syndicateMissions))throw Error('Invalid backup');
      checked=Date.now();
      return last=data;
    })().finally(()=>{pending=null});
    return pending;
  };
  // One attempt per refresh even if the delayed request fails before the
  // primary. The global cache above also coalesces reads across trackers.
  window.codexBackupRequest=()=>{
    let attempt;
    return ()=>attempt??=window.codexRotations().catch(()=>null);
  };
  const health=new Map();
  window.codexRotationResult=(name,ok)=>{
    const state=health.get(name)||{failures:0};
    state.failures=ok?0:Math.min(3,state.failures+1);
    if(state.failures>=2)state.retry=Date.now()+120000;
    health.set(name,state);
  };
  // On a slow connection race a validated backup against the primary body,
  // including JSON decoding. A partial backup never cancels the primary.
  window.codexRotationRead=async(name,controller,read,backup,usable)=>{
    const state=health.get(name),started=Date.now();
    const delay=state?.failures>=2&&started<state.retry?100:2000;
    let timer;
    const alternate=new Promise(resolve=>{
      timer=setTimeout(async()=>{
        if(controller.signal.aborted)return;
        try{
          const other=await backup();
          if(other&&!controller.signal.aborted&&usable(other))resolve({other});
        }catch{/* Primary or its timeout still decides the result. */}
      },delay);
    });
    try{
      const result=await Promise.race([read().then(primary=>({primary})),alternate]);
      if(result.other){
        controller.abort();
        window.codexRotationResult(name,false);
      }
      return result;
    }finally{clearTimeout(timer)}
  };
})();
