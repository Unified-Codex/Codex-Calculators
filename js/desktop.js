// Notification permission belongs to the Pages window, never to its opaque tool frame.
// The only persisted switches are local to this browser and guest or login context.
(()=>{
  'use strict';
  const scopes=['fissures','bounties','arbitrations'];
  const labels=window.codexAlertWords;
  const words=lang=>(Object.hasOwn(labels,lang)?labels[lang]:labels.en).split('|');
  const lang=()=>window.codexResolvedLanguage?.()||document.documentElement.lang;
  const controls=new Map(),sent=new Map();
  let state={},send;
  function receive(next){
    const prev=state;
    state=next;
    window.codexPushControls.receive(next.push,send);
    for(const [scope,ui] of controls){
      ui.render();
      if(prev[scope]!==state[scope])ui.refresh();
    }
    if(scopes.some(k=>prev[k]!==state[k]))document.dispatchEvent(new Event('codex-desktop-change'));
  }
  const enabled=scope=>state[scope]===true;
  function bind(scope,refresh){
    const box=document.querySelector('[data-desktop="'+scope+'"]');
    if(!box)return;
    const label=document.createElement('label'),input=document.createElement('input');
    const caption=document.createElement('span'),test=document.createElement('button'),hint=document.createElement('small');
    input.type='checkbox';test.type='button';hint.setAttribute('role','status');
    input.id='desktop-toggle-'+scope;
    label.htmlFor=input.id;
    label.append(input,caption);box.append(label,test,hint);
    const renderPush=window.codexPushControls.bind(box,scope);
    function render(){
      const w=words(lang()),on=enabled(scope);
      const waiting=state.waiting===scope,unsupported=state.permission==='unsupported';
      input.checked=on||waiting;
      input.setAttribute('aria-busy',String(waiting));
      test.hidden=!on;test.disabled=!on;
      if(caption.textContent!==w[0])caption.textContent=w[0];
      if(test.textContent!==w[1])test.textContent=w[1];
      hint.id='desktop-status-'+scope;
      input.setAttribute('aria-describedby',hint.id);
      hint.textContent=waiting?w[8]:state.error===scope?w[10]:unsupported?w[3]:
        state.permission==='denied'?w[2]:state.blocked===scope?w[9]:on?w[7]:'';
      hint.hidden=!hint.textContent;
      renderPush(lang(),w);
    }
    // Keep the native click (including Space and label clicks) in the gesture
    // that opens the permission prompt. Don't undo the check while it is open.
    input.onclick=()=>send({action:'set',scope,on:input.checked});
    test.onclick=()=>send({action:'test',scope,lang:lang()});
    controls.set(scope,{render,refresh});
    document.addEventListener('codex-language-changed',render);
    render();
  }
  function notify(scope,id,end,body){
    if(!enabled(scope))return;
    const time=Date.now(),key=scope+':'+id;
    if(end<=time||sent.get(key)>time)return;
    for(const [k,until] of sent)if(until<=time)sent.delete(k);
    sent.set(key,end);
    send({action:'notify',scope,id,end,body:body.slice(0,200),lang:lang()});
  }
  window.codexDesktop={enabled,bind,notify,receive,connect(post,initial){send=post;receive(initial)}};
  if(parent!==window)return;

  window.codexDesktopHost=(login,reply,alive)=>{
    const prefix='codex-desktop-v1-'+(login||'guest')+'-';
    function permission(){
      try{return window.isSecureContext&&typeof Notification?.requestPermission==='function'?Notification.permission:'unsupported'}
      catch{return 'unsupported'}
    }
    function snapshot(){
      const permissionState=permission(),result={permission:permissionState,push:push.snapshot()};
      for(const scope of scopes){
        try{result[scope]=permissionState==='granted'&&localStorage.getItem(prefix+scope)==='1'}catch{result[scope]=false}
      }
      return result;
    }
    let waiting,blocked,permissionStatus,stopped=false;
    const update=extra=>{
      if(stopped||!alive())return;
      const next=snapshot();
      if(next.permission==='granted')blocked=undefined;
      reply({...next,waiting:waiting?.scope,blocked,...extra});
    };
    const push=window.codexPush.host(login,update,alive);
    const storage=e=>{if(!e.key||e.key===push.storageKey||e.key.startsWith(prefix))update()};
    const focus=()=>update();
    // Picking Allow from browser site controls can happen after a quiet prompt.
    navigator.permissions?.query({name:'notifications'}).then(status=>{
      if(stopped)return;
      permissionStatus=status;
      status.addEventListener('change',focus);
    }).catch(()=>{});
    window.addEventListener('storage',storage);
    window.addEventListener('focus',focus);
    window.addEventListener('pageshow',focus);
    function stop(clear=false){
      stopped=true;waiting=undefined;push.stop();
      permissionStatus?.removeEventListener('change',focus);
      window.removeEventListener('storage',storage);
      window.removeEventListener('focus',focus);
      window.removeEventListener('pageshow',focus);
      if(clear)for(const scope of scopes)try{localStorage.removeItem(prefix+scope)}catch{}
    }
    async function display({scope,lang,body},test,tag){
      const w=words(lang);
      const title='Codex Calcs · '+w[test?1:4+scopes.indexOf(scope)];
      const data={tool:scope,guest:!login};
      const options={tag,data,silent:true,icon:new URL('./icon-192.png',location.href).href,
        body:test?w[7]:body.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,' ').trim()};
      const reg=await navigator.serviceWorker?.getRegistration().catch(()=>null);
      if(!alive()||!snapshot()[scope])return;
      if(reg?.active&&typeof reg.showNotification==='function'){
        await reg.showNotification(title,options);
      }else{
        const alert=new Notification(title,options);
        alert.onclick=()=>{alert.close();window.open('./?'+(login?'account':'guest')+'=1&tool='+scope,'_blank','noopener,noreferrer')};
      }
    }
    async function handle(request){
      const {scope,action,id,end,body,on}=request;
      if(!alive()||!scopes.includes(scope))return;
      try{
        if(action==='push'){await push.handle(request);return}
        if(action==='set'&&typeof on==='boolean'){
          blocked=undefined;
          if(!on&&waiting?.scope===scope)waiting=undefined;
          if(on&&permission()==='default'&&navigator.userActivation?.isActive!==false){
            if(waiting){update();return}
            const prompt=waiting={scope};
            update();
            try{await Notification.requestPermission()}
            catch{/* Some browsers reject a dismissed permission request. */}
            if(stopped||!alive()||waiting!==prompt)return;
            waiting=undefined;
          }
          if(on&&permission()!=='granted'){blocked=scope;update();return}
          if(on)localStorage.setItem(prefix+scope,'1');
          else localStorage.removeItem(prefix+scope);
          update();return;
        }
        if(!snapshot()[scope]){update();return}
        if(action==='test'){
          if(navigator.userActivation?.isActive!==false)await display(request,true,'codex-test-'+scope);
          return;
        }
        // When enrolled, the push service owns banners (and quiet hours). Local audio remains independent.
        if(push.snapshot().enabled.includes(scope))return;
        if(action!=='notify'||typeof id!=='string'||!id||id.length>600||typeof body!=='string'||body.length>200||
          !Number.isSafeInteger(end)||end<=Date.now()||end>Date.now()+26*3600000)return;
        // Only opaque, expiring occurrence hashes are shared across guest and account tabs.
        const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(scope+':'+id));
        const tag='codex-'+Array.from(new Uint8Array(hash,0,16),b=>b.toString(16).padStart(2,'0')).join('');
        const key='codex-desktop-events-v1';
        async function deliver(){
          if(!alive()||end<=Date.now()||!snapshot()[scope])return;
          let entries=[];
          try{entries=JSON.parse(localStorage.getItem(key)||'[]')}catch{}
          const ledger=new Map(Array.isArray(entries)?entries.filter(p=>Array.isArray(p)&&p[1]>Date.now()):[]);
          if(ledger.has(tag))return;
          await display(request,false,tag);
          ledger.set(tag,end);
          try{localStorage.setItem(key,JSON.stringify([...ledger].slice(-512)))}catch{}
        }
        if(navigator.locks)await navigator.locks.request(key,deliver);
        else await deliver();
      }catch{update({error:scope})}
    }
    return {snapshot,handle,stop};
  };
  window.codexGuestDesktop=()=>{
    const host=window.codexDesktopHost('',receive,()=>true);
    window.codexDesktop.connect(host.handle,host.snapshot());
  };
})();
