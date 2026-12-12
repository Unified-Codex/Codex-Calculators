// Choose a storage context before any tool, feedback or analytics script runs.
(()=>{
  'use strict';
  window.codexApiOrigin='https://codex-accounts.unified-codex.workers.dev';
  const params=new URLSearchParams(location.search);
  const sandbox=parent!==window&&/^#[a-f0-9-]{36}$/.test(location.hash);
  const controls=document.getElementById('accountControls');
  const account=document.getElementById('accountScripts').content;
  const programs=[...document.getElementById('calculatorScripts').content.querySelectorAll('script')];
  function load(source) {
    return new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      if(!source.async)script.async=false;
      for(const a of source.attributes)script.setAttribute(a.name,a.value);
      script.onload=resolve;script.onerror=reject;
      document.head.append(script);
    });
  }
  function visible(){document.body.hidden=false}
  window.codexPrograms=async()=>{
    const pending=[];
    for(const source of programs){
      if(sandbox&&(source.id==='rivenShareVisitGuard'||source.id==='goatcounterConfig'||source.async))continue;
      if(source.async)void load(source).catch(()=>{});
      else pending.push(load(source));
    }
    await Promise.all(pending);
    visible();
  };
  let resume=false;
  try{resume=parent===window&&localStorage.getItem('codex-account-enabled-v1')==='1'}catch{}
  if(sandbox){
    void load(account.querySelector('script[src*="bridge"]'));
  }else if(parent===window&&!params.has('guest')&&!/^#setup=/.test(location.hash)&&
    (params.has('account')||location.hash.startsWith('#finish=')||(resume&&navigator.onLine))){
    for(const sheet of document.querySelectorAll('link[rel="stylesheet"]'))sheet.remove();
    document.head.append(account.querySelector('link'));
    document.body.replaceChildren(controls.content);
    visible();
    void load(account.querySelector('script[src*="profile"]')).catch(()=>{
      document.querySelector('#entry a[data-t="2"]').textContent='Continue as guest';
    });
  }else{
    void window.codexPrograms().catch(visible);
  }
})();
