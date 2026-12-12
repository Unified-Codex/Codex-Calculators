// The dashboard and trackers share one public fallback request during an outage.
(()=>{
  let pending,last,checked=0;
  window.codexRotations=async()=>{
    if(last&&Date.now()-checked<30000)return last;
    if(pending)return pending;
    const origin=window.codexMemory?location.origin:'https://codex-accounts.unified-codex.workers.dev';
    pending=(async()=>{
      const response=await fetch(origin+'/api/rotations',{credentials:'omit',referrerPolicy:'no-referrer',
        redirect:'error',signal:AbortSignal.timeout(8000)});
      if(!response.ok)throw Error('Backup unavailable');
      const data=await response.json();
      if(!Number.isSafeInteger(data?.time)||Math.abs(Date.now()-data.time)>600000||
         !Array.isArray(data.fissures)||!Array.isArray(data.syndicateMissions))throw Error('Invalid backup');
      checked=Date.now();
      return last=data;
    })().finally(()=>{pending=null});
    return pending;
  };
})();
