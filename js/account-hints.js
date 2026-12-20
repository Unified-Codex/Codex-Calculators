// Hash-pinned production startup. The opaque frame only preloads public files.
(()=>{
  const release=document.querySelector('meta[name="riven-version"]'),version=release.content;
  const params=new URLSearchParams(location.search);
  function hint(path,as){
    const link=document.createElement('link');
    link.rel='preload';link.as=as;link.href='./'+path+'?v='+version;
    document.head.append(link);
  }
  // Public startup files shared by guests and the opaque calculator.
  // Defer execution, analytics, tool choice and language choice as before.
  function calculator(){
    hint('css/bundle.css','style');
    for(const name of ['theme-preference','registry','calculatorRouteBoot','generated-home'])hint('js/'+name+'.js','script');
  }
  if(parent!==window){
    if(params.get('_codex_frame')===version&&/^#[a-f0-9-]{36}$/.test(location.hash)){
      hint('js/generated-bridge.js','script');
      if(params.get('_codex_preload')==='1')calculator();
      else if(release.dataset?.shell&&params.get('_codex_build')===release.dataset.shell){
        // Ask while the bridge downloads. This one-bit hint cannot start
        // scripts, supply a URL or receive any part of the account handoff.
        const {port1,port2}=new MessageChannel();
        port1.onmessage=({data})=>{
          port1.close();
          if(data===true&&!window.codexMemory)calculator();
        };
        window.addEventListener('load',()=>port1.close(),{once:true});
        parent.postMessage({preload:location.hash.slice(1),version},new URL(location.href).origin,[port2]);
      }
    }
    return;
  }
  if(params.has('guest')){
    if(navigator.onLine)calculator();
    return;
  }
  if(location.hash.startsWith('#setup='))return;
  let remembered=false;
  try{remembered=navigator.onLine&&localStorage.getItem('codex-account-enabled-v1')==='1'}catch{}
  if(!remembered&&!params.has('account')&&!location.hash.startsWith('#finish=')){
    if(navigator.onLine)calculator();
    return;
  }
  hint('js/generated-profile.js','script');
  hint('css/generated-profile.css','style');
  // Only a normal online return can start the existing session read here.
  // Leave guest, shared links, login handoff and migration to the launcher.
  if(!remembered||location.hash||params.has('move')||params.has('error')||
     !window.isSecureContext||typeof BroadcastChannel!=='function'||!AbortSignal.any)return;
  const channel=new BroadcastChannel('codex-accounts');
  const challenge=crypto.randomUUID(),controller=new AbortController();
  let changed=false;
  channel.onmessage=({data})=>{
    if(data==='login'||data==='logout'){changed=true;controller.abort()}
  };
  const origin=document.querySelector('meta[name="codex-accounts"]').content;
  // Request a fresh, non-storable POST explicitly. Fetch's no-store mode
  // also discards Chromium's separate CORS permission for this origin and
  // endpoint. Only that permission can be reused between launches.
  const response=fetch(origin+'/api/load',{method:'POST',
    headers:{'Content-Type':'application/json','X-Codex':'1','Cache-Control':'no-store, no-cache'},
    body:JSON.stringify({challenge}),credentials:'include',redirect:'error',
    signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)])}).then(res=>{
      if(res.ok&&!res.headers.get('Cache-Control')?.toLowerCase().split(',').some(v=>v.trim()==='no-store'))return null;
      return res;
    }).catch(()=>null);
  function clear(){
    delete window.codexOpening;
    window.removeEventListener('pagehide',cancel);
  }
  function cancel(){
    clear();
    controller.abort();channel.close();
  }
  // Consumed synchronously when the trusted profile controller starts. No
  // response is parsed here, cached, or passed through the broadcast channel.
  window.addEventListener('pagehide',cancel);
  window.codexOpening={cancel,take(){
    if(document.currentScript?.getAttribute('src')!=='./js/generated-profile.js?v='+version)return;
    try{remembered=localStorage.getItem('codex-account-enabled-v1')==='1'}catch{remembered=false}
    if(changed||!remembered||location.hash||!navigator.onLine){cancel();return}
    clear();
    channel.onmessage=null;
    return {channel,challenge,response};
  }};
})();
