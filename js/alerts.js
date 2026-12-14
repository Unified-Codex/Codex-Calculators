// Start only the trackers with active sound or desktop alerts. The hub stays lazy otherwise.
(()=>{
  const {readJSON,watch}=window.codexPreferences;
  const tools=window.codexAlertTools,adapters=window.codexAlertAdapters,names=window.codexPush.names;
  const desktop=window.codexDesktop.enabled;
  function start(){
    for(const scope of names)if(adapters[scope].monitor(readJSON(tools[scope].key),readJSON,desktop(scope)))
      void window.loadCodexTool(scope);
  }
  // The guest ledger is checked inside the lock. An opaque frame delegates
  // coordination to its parent, which keeps only short-lived occurrence IDs.
  function once(scope,events,play){
    if(!names.includes(scope)||!events.length)return;
    if(window.codexMemory)return window.codexClaimAlert(scope,events,play);
    if(navigator.locks){
      void navigator.locks.request('codex-'+scope+'-heard',play).catch(()=>{});
    }else play();
  }
  window.codexAlerts={once};
  for(const scope of names)for(const key of [tools[scope].key,...adapters[scope].watch])watch(key,start);
  document.addEventListener('codex-desktop-change',start);
  window.addEventListener('online',start);
  window.addEventListener('pageshow',start);
  // The signed-in frame is bootstrapped after its load event.
  queueMicrotask(start);
  window.codexPushControls.changed();
})();
