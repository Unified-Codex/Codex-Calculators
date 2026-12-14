// Start only the trackers with active sound or desktop alerts. The hub stays lazy otherwise.
(()=>{
  const {readJSON,watch}=window.codexPreferences;
  const fissures='codex-fissure-favorites-v1',bounties='codex-bounties-v1',arb='codex-arbitrations-v1';
  const tone=value=>['void','sonar','orokin','surge','custom'].includes(value);
  const desktop=window.codexDesktop.enabled;
  function start(){
    const f=readJSON(fissures),b=readJSON(bounties),a=readJSON(arb);
    if(Array.isArray(f?.nodes)&&f.nodes.length&&(desktop('fissures')||tone(f.sound??'void')))void window.loadCodexTool('fissures');
    if(Array.isArray(b)&&b.some(r=>r?.mission&&r.tier)&&(desktop('bounties')||tone(readJSON(bounties+'-audio')?.sound)))
      void window.loadCodexTool('bounties');
    if(Array.isArray(a?.favorites)&&a.favorites.length){
      const tones=new Map(Array.isArray(a.tones)?a.tones.filter(Array.isArray):[]);
      if(desktop('arbitrations')||a.favorites.some(id=>tone(tones.get(id)??a.sound)))void window.loadCodexTool('arbitrations');
    }
  }
  // The guest ledger is checked inside the lock. An opaque frame delegates
  // coordination to its parent, which keeps only short-lived occurrence IDs.
  function once(scope,events,play){
    if(!events.length)return;
    if(window.codexMemory)return window.codexClaimAlert(scope,events,play);
    if(navigator.locks){
      void navigator.locks.request('codex-'+scope+'-heard',play).catch(()=>{});
    }else play();
  }
  window.codexAlerts={once};
  for(const key of [fissures,bounties,bounties+'-audio',arb])watch(key,start);
  document.addEventListener('codex-desktop-change',start);
  window.addEventListener('online',start);
  window.addEventListener('pageshow',start);
  // The signed-in frame is bootstrapped after its load event.
  queueMicrotask(start);
  window.codexPushControls.changed();
})();
