// Guest-only, before route selection. Claim the whole tour for this document
// so reloading or leaving midway cannot move a later tip to another visit.
(()=>{
  const key='riven-calculator-share-prompt-seen-v1';
  window.codexFirstVisit=false;
  try{
    const state=localStorage.getItem(key);
    if(state!==null){
      // Older versions could defer the welcome or let it repeat.
      if(state!=='seen')localStorage.setItem(key,'seen');
      return;
    }
    const returning=['codex-dashboard-intro-v1','codex-account-tip-v1',
      'codex-tools-default-page-v1','codex-tool-order-v2','codex-hidden-tools-v1',
      'rc-pal','riven-language-preference','riven-calculator-saved-setups-v1',
      'riven-calculator-public-views-v1'].some(k=>localStorage.getItem(k)!==null);
    localStorage.setItem(key,'seen');
    window.codexFirstVisit=!returning&&localStorage.getItem(key)==='seen';
    if(window.codexFirstVisit)window.addEventListener('pagehide',()=>{window.codexFirstVisit=false},{once:true});
  }catch{/* Without persistence an automatic tour could repeat on every load. */}
})();
