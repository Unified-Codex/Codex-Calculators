
// New visitors always see the hub. Only an explicit per-tool opt-in skips it.
(function(){
  var route='home';
  try{var saved=localStorage.getItem('codex-tools-default-page-v1');
    if(Object.hasOwn(window.codexTools,saved)){var hidden=JSON.parse(localStorage.getItem('codex-hidden-tools-v1')||'[]');if(!Array.isArray(hidden)||!hidden.includes(saved))route=saved;else localStorage.removeItem('codex-tools-default-page-v1');}
  }catch(e){} // Storage can be disabled (private / hardened browsers).
  const requested=new URL(location.href).searchParams.get('tool');
  if(Object.hasOwn(window.codexTools,requested))route=requested;
  else if(/(?:^|[#&])setup=/.test(location.hash))route='riven';
  document.documentElement.setAttribute('data-calculator-view',route);
})();
