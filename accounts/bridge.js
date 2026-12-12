(()=>{
  'use strict';
  // The frame is sandboxed without allow-same-origin. No credentials, account
  // methods, raw storage, third-party scripts or service workers in this context.
  const {scripts,keys}=document.currentScript.dataset;
  const synced=new Set(keys.split(','));
  const {port1,port2}=new MessageChannel();
  const guest='https://unified-codex.github.io/Codex-Calculators/';
  const nonce=location.hash.slice(1);
  if(parent===window || !/^[a-f0-9-]{36}$/.test(nonce))return;
  history.replaceState(null,'','#');
  parent.postMessage({nonce},new URL(location.href).origin,[port2]);
  port1.onmessage=async event=>{
    port1.onmessage=null;
    const data=new Map(Object.entries(event.data));
    function write(key,value) {
      if((data.get(key)??null)===value)return;
      if(value===null)data.delete(key);else data.set(key,value);
      if(synced.has(key))port1.postMessage({key,value});
    }
    window.codexMemory=Object.freeze({
      getItem:key=>data.get(key)??null,
      setItem:(key,value)=>write(key,String(value)),removeItem:key=>write(key,null)
    });
    document.addEventListener('click',e=>{
      const btn=e.target.closest('[data-open-calculator="portau"],[data-dashboard-tool="portau"],#feedbackOpen');
      if(!btn)return;
      e.stopImmediatePropagation();e.preventDefault();
      window.open(guest+'?tool='+(btn.id==='feedbackOpen'?'home':'portau'),'_blank','noopener,noreferrer');
    },true);
    document.getElementById('vc')?.remove();
    for(const url of scripts.split(',')) {
      const ok=await new Promise(resolve=>{
        const script=document.createElement('script');
        script.onload=()=>resolve(true);script.onerror=()=>resolve(false);
        script.src=url;document.head.append(script);
      });
      if(!ok){port1.postMessage({error:true});return}
    }
    port1.postMessage({ready:true});
  };
})();
