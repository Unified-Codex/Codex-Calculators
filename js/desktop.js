// Notification permission belongs to the Pages window, never to its opaque tool frame.
// The only persisted switches are local to this browser and guest or login context.
(()=>{
  'use strict';
  const scopes=window.codexPush.names,tools=window.codexAlertTools;
  const labels=window.codexAlertWords;
  const languageKey=code=>typeof code==='string'&&Object.hasOwn(labels,code)?code:'en';
  const words=lang=>labels[languageKey(lang)].split('|');
  const lang=()=>window.codexResolvedLanguage?.()||document.documentElement.lang;
  const popupWords={
  "ko": "추적기 열기|알림 닫기",
  "tr": "Takip aracını aç|Bildirimi kapat",
  "uk": "Відкрити розклад|Закрити сповіщення",
  "th": "เปิดตัวติดตาม|ปิดการแจ้งเตือนนี้",
  "zh-Hant": "開啟追蹤工具|關閉通知",

    en:'Open tracker|Dismiss notification',es:'Abrir rastreador|Cerrar notificación',
    pt:'Abrir rastreador|Dispensar notificação',fr:'Ouvrir le suivi|Fermer la notification',
    ru:'Открыть трекер|Закрыть уведомление',de:'Tracker öffnen|Mitteilung schließen',
    it:'Apri il tracker|Chiudi notifica',pl:'Otwórz narzędzie|Zamknij powiadomienie',
    zh:'打开追踪器|关闭通知',ja:'トラッカーを開く|通知を閉じる',ar:'فتح المتتبع|إغلاق الإشعار'
  };
  const clean=(text,max)=>text.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,' ').trim().slice(0,max);
  const controls=new Map(),sent=new Map();
  let state={},send,popup,popupTimer,popupScope;
  const displayed=new Map();
  function dismiss(){clearTimeout(popupTimer);if(popup)popup.hidden=true}
  function dismissLater(){clearTimeout(popupTimer);popupTimer=setTimeout(dismiss,15000)}
  function showPopup(data){
    if(document.hidden||!data||!scopes.includes(data.scope)||typeof data.title!=='string'||
      typeof data.body!=='string'||typeof data.tag!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(data.tag))return;
    const now=Date.now();
    for(const [tag,end] of displayed)if(end<=now)displayed.delete(tag);
    if(displayed.has(data.tag))return;
    displayed.set(data.tag,now+5*60000);
    if(displayed.size>512)displayed.delete(displayed.keys().next().value);
    if(!popup){
      popup=document.createElement('section');popup.className='codex-alert-popup';popup.hidden=true;
      const message=document.createElement('div'),title=document.createElement('strong'),body=document.createElement('p');
      message.setAttribute('role','status');message.setAttribute('aria-live','polite');message.setAttribute('aria-atomic','true');
      message.append(title,body);
      const actions=document.createElement('div'),open=document.createElement('button'),close=document.createElement('button');
      actions.className='codex-alert-actions';open.type=close.type='button';
      open.dataset.alertOpen='';close.dataset.alertClose='';
      open.onclick=()=>{dismiss();document.querySelector('[data-open-calculator="'+popupScope+'"]')?.click()};
      close.onclick=dismiss;
      actions.append(open,close);popup.append(message,actions);document.body.append(popup);
      popup.onmouseenter=popup.onfocusin=()=>clearTimeout(popupTimer);
      popup.onmouseleave=dismissLater;
      popup.onfocusout=event=>{if(!popup.contains(event.relatedTarget))dismissLater()};
    }
    const [openText,closeText]=(popupWords[lang()]||popupWords.en).split('|');
    popupScope=data.scope;popup.dataset.alertScope=data.scope;popup.dir=lang()==='ar'?'rtl':'ltr';
    popup.querySelector('strong').textContent=clean(data.title,100);
    popup.querySelector('p').textContent=clean(data.body,240);
    popup.querySelector('[data-alert-open]').textContent=openText;
    popup.querySelector('[data-alert-close]').textContent=closeText;
    popup.hidden=false;
    if(popup.contains(document.activeElement))clearTimeout(popupTimer);else dismissLater();
    // Only the initiating remote test may request a preview after a confirmed
    // receipt. Automatic mission audio already has its own occurrence claim.
    if(data.preview===true&&/^push-test-\d+$/.test(data.tag))try{controls.get(data.scope)?.preview?.()}catch{}
  }
  function receive(next){
    const prev=state;
    state=next;
    window.codexPushControls.receive(next.push,send);
    for(const [scope,ui] of controls){
      ui.render();
      if(prev[scope]!==state[scope])ui.refresh();
    }
    if(scopes.some(k=>prev[k]!==state[k]))document.dispatchEvent(new Event('codex-desktop-change'));
    if(next.popup)showPopup(next.popup);
  }
  const enabled=scope=>state[scope]===true;
  function bind(scope,refresh,preview){
    if(!scopes.includes(scope))return;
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
    test.onclick=()=>{
      // Keep custom audio in this calculator and inside the original gesture.
      // A blocked audio engine must not prevent the visible/native test.
      try{preview?.()}catch{}
      send({action:'test',scope,lang:lang()});
    };
    controls.set(scope,{render,refresh,preview});
    document.addEventListener('codex-language-changed',render);
    document.addEventListener('codex-timezone-change',render);
    render();
  }
  const opened=Date.now();
  function notify(scope,id,end,body,watch){
    if(!enabled(scope))return;
    const time=Date.now(),key=scope+':'+id;
    if(end<=time||sent.get(key)>time)return;
    for(const [k,until] of sent)if(until<=time)sent.delete(k);
    sent.set(key,end);
    const request={action:'notify',scope,id:watch?.pushId||id,end,body:body.slice(0,200),lang:lang()};
    if(!state.push?.enabled?.includes(scope)){send(request);return}
    // Give Web Push the first opportunity. Never replay the initial live
    // snapshot when opening a tracker. Bounties already skip their first scan.
    if(!watch||watch.start!==undefined&&!(watch.start>=opened&&watch.start<=time))return;
    setTimeout(()=>{
      if(!enabled(scope)||!state.push?.enabled?.includes(scope)||end<=Date.now()||!watch.matches())return;
      return send({...request,fallback:true});
    },15000);
  }
  window.codexDesktop={enabled,bind,notify,receive,connect(post,initial){send=post;receive(initial)}};
  if(parent!==window)return;

  let eventDatabase;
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
    let waiting,blocked,permissionStatus,stopped=false,testCount=0;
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
    const foreground=()=>!document.hidden&&document.hasFocus();
    const ledgerKey='codex-desktop-events-v1';
    const liveEntries=entries=>new Map(Array.isArray(entries)?entries.filter(p=>Array.isArray(p)&&p[1]>Date.now()):[]);
    // A different renderer can still read stale localStorage after acquiring
    // the Web Lock. Reserve the opaque tag in one committed transaction.
    async function reserve(tag,end){
      if(!window.indexedDB)return;
      eventDatabase??=new Promise((resolve,reject)=>{
        const request=indexedDB.open('codex-alert-locks',1);
        request.onupgradeneeded=()=>request.result.createObjectStore('events');
        request.onsuccess=()=>{
          const db=request.result;
          db.onversionchange=()=>{db.close();eventDatabase=null};
          db.onclose=()=>{eventDatabase=null};
          resolve(db);
        };
        request.onerror=()=>reject(request.error);
      });
      const db=await eventDatabase;
      return new Promise((resolve,reject)=>{
        const tx=db.transaction('events','readwrite'),store=tx.objectStore('events'),read=store.get(ledgerKey);
        let won=false;
        read.onsuccess=()=>{
          const ledger=liveEntries(read.result);
          if(end&&ledger.has(tag))return;
          if(end)ledger.set(tag,end);else ledger.delete(tag);
          store.put([...ledger].slice(-512),ledgerKey);
          won=true;
        };
        tx.oncomplete=()=>resolve(won);
        tx.onabort=()=>reject(tx.error);
      });
    }
    async function once(tag,end,present,legacy){
      async function deliver(){
        if(stopped||!alive())return;
        let entries=[];
        try{entries=JSON.parse(localStorage.getItem(ledgerKey)||'[]')}catch{}
        const ledger=liveEntries(entries);
        if(ledger.has(tag)||legacy&&ledger.has(legacy))return;
        // Keep the previous lock and local ledger for older or restricted clients.
        const claim=await reserve(tag,end).catch(()=>undefined);
        if(claim===false)return;
        let shown=false;
        try{shown=!stopped&&alive()&&await present()}
        finally{if(!shown&&claim)await reserve(tag,0).catch(()=>{})}
        if(!shown)return;
        ledger.set(tag,end);
        try{localStorage.setItem(ledgerKey,JSON.stringify([...ledger].slice(-512)))}catch{}
      }
      if(navigator.locks)await navigator.locks.request(ledgerKey,deliver);
      else await deliver();
    }
    const submitted=new Map();
    async function receipt(event){
      const data=event.data,now=Date.now();
      if(stopped||!alive()||!data||data.type!=='CODEX_PUSH_RECEIPT'||
        !scopes.includes(data.tool)||data.guest!==!login||
        typeof data.tag!=='string'||data.tag.length>64||!/^(codex-[a-zA-Z0-9_-]{43}|push-test-\d+)$/.test(data.tag)||
        !Number.isSafeInteger(data.end)||!Number.isSafeInteger(data.receivedAt)||
        data.receivedAt<now-5*60000||data.receivedAt>now+60000||
        !['submitted','failed'].includes(data.display)||typeof data.late!=='boolean'||
        typeof data.title!=='string'||data.title.length>100||typeof data.body!=='string'||data.body.length>240||
        event.origin&&event.origin!==location.origin)return;
      try{
        const worker=navigator.serviceWorker;
        const trusted=event.source&&(event.source===worker.controller||event.source===(await worker.getRegistration())?.active);
        if(!trusted||stopped||!alive()||!push.snapshot().enabled.includes(data.tool))return;
        // Forward only fixed public fields; never a provider response, endpoint
        // or token. The push controller matches this host's exact pending test.
        const safe={type:data.type,tool:data.tool,guest:data.guest,tag:data.tag,end:data.end,
          receivedAt:data.receivedAt,display:data.display,late:data.late,
          title:clean(data.title,100),body:clean(data.body,240)};
        if(safe.display==='submitted'&&safe.tag.startsWith('codex-')){
          // A background tab should also yield to a successful native display.
          for(const [tag,end] of submitted)if(end<=now)submitted.delete(tag);
          submitted.set(safe.tag,Math.min(safe.end,now+26*3600000));
          if(submitted.size>512)submitted.delete(submitted.keys().next().value);
        }
        const matched=await push.receipt?.(safe)===true;
        const preview=matched&&safe.display==='submitted';
        if(!foreground())return;
        await once(data.tag,Math.max(now+5*60000,Math.min(data.end,now+26*3600000)),()=>{
          if(!foreground()||!push.snapshot().enabled.includes(data.tool))return false;
          update({popup:{scope:data.tool,title:safe.title,body:safe.body,tag:data.tag,preview}});
          return true;
        });
      }catch{/* A display receipt cannot interrupt the calculator. */}
    }
    navigator.serviceWorker?.addEventListener('message',receipt);
    function stop(clear=false){
      stopped=true;waiting=undefined;push.stop();
      permissionStatus?.removeEventListener('change',focus);
      window.removeEventListener('storage',storage);
      window.removeEventListener('focus',focus);
      window.removeEventListener('pageshow',focus);
      navigator.serviceWorker?.removeEventListener('message',receipt);
      if(clear)for(const scope of scopes)try{localStorage.removeItem(prefix+scope)}catch{}
    }
    async function display({scope,lang,body},test,tag,current=()=>true){
      const w=words(lang);
      const title='Unified Tools · '+w[test?1:tools[scope].title];
      const data={tool:scope,guest:!login};
      const locale=languageKey(lang);
      const options={tag,data,lang:locale==='zh'?'zh-Hans':locale,dir:locale==='ar'?'rtl':'ltr',silent:true,...(test?{renotify:true}:{}),icon:new URL('./icon-192.png',location.href).href,
        body:test?w[7]:clean(body,200)};
      if(stopped||!alive()||!snapshot()[scope]||!current())return false;
      if(foreground())update({popup:{scope,title,body:options.body,tag:test?tag+'-'+Date.now()+'-'+(++testCount):tag}});
      const reg=await navigator.serviceWorker?.getRegistration().catch(()=>null);
      if(stopped||!alive()||!snapshot()[scope]||!current())return false;
      if(reg?.active&&typeof reg.showNotification==='function'){
        await reg.showNotification(title,options);
      }else{
        const alert=new Notification(title,options);
        alert.onclick=()=>{alert.close();window.open('./?'+(login?'account':'guest')+'=1&tool='+scope,'_blank','noopener,noreferrer')};
      }
      return true;
    }
    async function handle(request){
      const {scope,action,id,end,body,on}=request;
      if(stopped||!alive()||!scopes.includes(scope))return;
      try{
        if(action==='push'){await push.handle(request);return}
        if(action==='retire'){
          // This gesture applies to this profile on this installation only.
          // Never infer a device match across websites or sync a removal.
          const prior=push.snapshot();
          if(navigator.userActivation?.isActive===false||waiting||prior.other||prior.pending||prior.working)return;
          for(const name of scopes)localStorage.removeItem(prefix+name);
          if(prior.enabled.length)await push.handle({scope,op:'retire'});
          const after=snapshot(),p=after.push;
          const stoppedHere=!p.other&&!p.pending&&!p.working&&!p.enabled.length&&
            scopes.every(name=>localStorage.getItem(prefix+name)!=='1');
          update(stoppedHere?{retired:scope}:{});return;
        }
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
        const fallback=request.fallback===true;
        if(push.snapshot().enabled.includes(scope)!==fallback)return;
        if(action!=='notify'||typeof id!=='string'||!id||id.length>600||typeof body!=='string'||body.length>200||
          !Number.isSafeInteger(end)||end<=Date.now()||end>Date.now()+26*3600000)return;
        // Only opaque, expiring occurrence hashes are shared across guest and account tabs.
        const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(scope+':'+id));
        // Match the Worker's tag so a late push can replace a fallback banner.
        const tag='codex-'+btoa(String.fromCharCode(...new Uint8Array(hash))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
        const legacy='codex-'+Array.from(new Uint8Array(hash,0,16),b=>b.toString(16).padStart(2,'0')).join('');
        const current=()=>end>Date.now()&&!submitted.has(tag)&&push.snapshot().enabled.includes(scope)===fallback;
        await once(tag,end,()=>display(request,false,tag,current),legacy);
      }catch{update({error:scope})}
    }
    return {snapshot,handle,stop};
  };
  window.codexGuestDesktop=()=>{
    const host=window.codexDesktopHost('',receive,()=>true);
    window.codexDesktop.connect(host.handle,host.snapshot());
  };
})();
