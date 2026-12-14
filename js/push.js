// The calculator can request push for a tracker. Only the trusted top-level page
// handles PushSubscription, the device secret and the cross-origin API.
(()=>{
  'use strict';
  const names=['fissures','bounties','arbitrations'];
  const key='codex-mission-push-v1',api='https://codex-alerts.unified-codex.workers.dev/v1';
  const validTime=t=>Number.isInteger(t)&&t>=0&&t<1440;
  const select=(item,fields)=>Object.fromEntries(fields.filter(k=>typeof item?.[k]==='string').map(k=>[k,item[k]]));
  const list=a=>Array.isArray(a)?a:[];
  function sanitize(scope,values){
    const a=list(values);
    if(scope==='arbitrations')return a.filter(x=>typeof x==='string');
    if(scope==='fissures')return a.filter(x=>[0,1,2].includes(x?.mode)&&typeof x.node==='string').map(({mode,node})=>({mode,node}));
    return a.filter(x=>x?.mission&&x.tier&&!['daily','heist'].includes(x.tier)&&!['Critter','Corporate','Garden'].includes(x.mission))
      .map(x=>select(x,['board','tier','mission','task','path','search']));
  }
  const read=()=>{try{return JSON.parse(localStorage.getItem(key))}catch{return null}};
  const ios=/iPhone|iPad|iPod/.test(navigator.userAgent||'')||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const mobile=()=>ios||navigator.maxTouchPoints>0||window.matchMedia?.('(max-width:620px)').matches===true;
  function clearBadge(){try{void navigator.clearAppBadge?.().catch(()=>{})}catch{}}
  if(parent===window){
    const seen=()=>{if(!document.hidden)clearBadge()};
    window.addEventListener('pageshow',seen);
    window.addEventListener('focus',seen);
    document.addEventListener('visibilitychange',seen);
    queueMicrotask(seen);
  }
  const urlBytes=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
  const token=()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
    .replaceAll('/','_').replaceAll('+','-').slice(0,43);
  const codes=new Set(['subscription','vapid','payload','provider','unavailable','limit']);
  const reasons=new Set(['BadTtl','BadUrgency','BadWebPushRequest','BadWebPushTopic','VapidPkHashMismatch',
    'IdleTimeout','BadAuthorizationHeader','BadJwtToken','BadVapidPublicKey','BadPath','MethodNotAllowed',
    'PayloadTooLarge','TooManyRequests','InternalServerError','ServiceUnavailable','Shutdown']);
  // Diagnostic identifiers are fixed public values, never a provider response,
  // subscription URL or device secret. Sanitize again before rendering them.
  const publicFailure=e=>({
    ...(Number.isInteger(e?.status)&&e.status>=400&&e.status<=599?{status:e.status}:{}),
    ...(codes.has(e?.code)?{code:e.code}:{}),...(reasons.has(e?.reason)?{reason:e.reason}:{})
  });
  function errorDetail(error){
    const {status,code,reason}=publicFailure(error);
    return [code||status&&'HTTP '+status,reason].filter(Boolean).join(': ');
  }
  const unavailable=(status,body)=>Object.assign(Error('Push unavailable'),
    {service:true,...publicFailure({...body,status})});
  async function call(data){
    const init={cache:'no-store',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)};
    if(data)Object.assign(init,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),keepalive:data.op==='off'});
    let res;
    try{res=await fetch(api,init)}catch{throw unavailable(undefined,{code:'unavailable'})}
    if(!res.ok){
      let body;try{body=await res.json()}catch{}
      throw unavailable(res.status,body);
    }
    try{return await res.json()}catch{throw unavailable(undefined,{code:'unavailable'})}
  }
  function serial(fn){return navigator.locks?navigator.locks.request(key,fn):fn()}
  const same=(a,b)=>a?.token===b?.token&&a?.endpoint===b?.endpoint&&a?.owner===b?.owner;
  async function turnOff(s,expired=s?.expired===true){
    if(!s||!same(read(),s))return false;
    const pending={token:s.token,endpoint:s.endpoint,owner:s.owner,pending:true,...(expired?{expired:true}:{})};
    localStorage.setItem(key,JSON.stringify(pending));
    const results=await Promise.allSettled([expired?Promise.resolve():call({op:'off',token:s.token,endpoint:s.endpoint}),
      (async()=>{
        const sw=await navigator.serviceWorker?.getRegistration();
        const sub=await sw?.pushManager?.getSubscription();
        if(same(read(),pending)&&sub?.endpoint===s.endpoint&&!await sub.unsubscribe()){
          const remaining=await sw.pushManager.getSubscription();
          if(same(read(),pending)&&remaining?.endpoint===s.endpoint)throw Error('unsubscribe');
        }
      })()]);
    if(!same(read(),pending))return false;
    if(results.every(r=>r.status==='fulfilled')){localStorage.removeItem(key);clearBadge();return true}
    else throw results.find(r=>r.status==='rejected').reason;
  }
  function host(login,update,alive){
    const owner=login||'guest';
    let prepared,working=false,notice='',noticeScope='',failure,stopped=false;
    const supported=()=>!!(window.isSecureContext&&navigator.serviceWorker&&window.PushManager&&window.Notification);
    const mine=s=>s?.owner===owner&&!s.pending;
    const snapshot=()=>{
      const s=read(),own=mine(s);
      return {supported:supported(),mobile:mobile(),ios,enabled:own?s.enabled:[],other:!!s&&!own&&!s.pending,
        quiet:own?s.quiet:[0,0],working,notice,noticeScope,failure,pending:!!s?.pending};
    };
    async function prepare(){
      const reg=await navigator.serviceWorker.getRegistration();
      if(!reg?.active||!reg.pushManager)throw Error('worker');
      const {publicKey}=await call();
      return {reg,applicationServerKey:urlBytes(publicKey)};
    }
    function ready(){
      if(!prepared)prepared=prepare().catch(e=>{prepared=null;throw e});
      return prepared;
    }
    const gesture=()=>navigator.userActivation?.isActive!==false;
    function failed(error){
      notice=error.status===429?'limit':error.name==='NotAllowedError'?'permission':error.service?'service':'error';
      failure=error.service?publicFailure(error):undefined;
    }
    async function handle(req){
      const {scope,op}=req;
      if(!names.includes(scope)||!['ready','enable','disable','allOff','sync','quiet','test','delayedTest'].includes(op)||!alive()||stopped)return;
      if(op==='ready'){
        if(!supported()||!gesture())return;
        noticeScope=scope;failure=undefined;
        try{await ready();notice=''}catch(e){failed(e)}
        update();return;
      }
      if(working||op!=='sync'&&!gesture())return;
      const initial=read();
      if(op!=='allOff'&&initial&&!mine(initial))return;
      if(!initial&&op!=='enable')return;
      working=true;notice='';noticeScope=scope;failure=undefined;update();
      try{
        // Ask for permission in the original tap, before awaiting a cross-tab lock.
        if(op==='enable'&&Notification.permission!=='granted'&&await Notification.requestPermission()!=='granted'){
          notice='permission';return;
        }
        await serial(async()=>{
          const s=read();
          if(!alive()||stopped||!same(s,initial))return;
          if(op==='allOff'||op==='disable'&&s.enabled.length===1&&s.enabled.includes(scope)){
            await turnOff(s);return;
          }
          if(op==='test'||op==='delayedTest'){
            if(Notification.permission!=='granted'){if(await turnOff(s))notice='permission';return}
            const reg=await navigator.serviceWorker?.getRegistration();
            const sub=await reg?.pushManager?.getSubscription();
            if(!alive()||stopped||!same(read(),s))return;
            if(!sub||sub.endpoint!==s.endpoint){if(await turnOff(s))notice='expired';return}
            try{
              const result=await call({op:'test',scope,token:s.token,endpoint:s.endpoint,...(op==='delayedTest'?{delay:15}:{})});
              if(alive()&&!stopped&&same(read(),s))notice=result.delayed===true?'queued':'sent';
            }catch(e){
              if(!alive()||stopped||!same(read(),s))return;
              if(e.status!==404&&e.status!==410)throw e;
              // The service confirmed this registration is gone. Retire it,
              // then require a new explicit opt-in; never resend the test.
              if(!await turnOff(s,true)||!alive()||stopped)return;
              prepared=null;
              notice='expired';failure=publicFailure(e);
            }
            return;
          }
          if(Notification.permission!=='granted'){await turnOff(s);notice='permission';return}
          const enabled=new Set(s?.enabled||[]);
          if(op==='enable')enabled.add(scope);
          if(op==='disable')enabled.delete(scope);
          const quiet=op==='quiet'&&list(req.quiet).length===2&&req.quiet.every(validTime)?req.quiet:s?.quiet||[0,0];
          const settings={guest:!login,lang:Object.hasOwn(window.codexAlertWords,req.lang)?req.lang:'en',
            zone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC',quiet,
            hidden:enabled.has('bounties')?list(req.hidden).filter(id=>/^[zchevdnt]$/.test(id)):[],filters:{}};
          for(const name of enabled){
            if(!Array.isArray(req.filters?.[name]))return;
            settings.filters[name]=sanitize(name,req.filters[name]);
          }
          const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(settings)));
          const signature=btoa(String.fromCharCode(...new Uint8Array(digest)));
          const reg=await navigator.serviceWorker.getRegistration();
          let sub=await reg?.pushManager?.getSubscription();
          if(op==='sync'&&!sub){await turnOff(s);notice='expired';return}
          if(op==='sync'&&s.signature===signature&&s.endpoint===sub.endpoint&&Date.now()-s.updated<7*86400000)return;
          if(!sub){
            const p=await ready();
            sub=await p.reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:p.applicationServerKey});
          }
          const record={owner,token:s?.token||token(),endpoint:sub.endpoint,quiet,enabled:[...enabled],signature,updated:Date.now()};
          if(!alive()||stopped)return;
          if(!s)localStorage.setItem(key,JSON.stringify({...record,pending:true}));
          try{
            await call({op:'save',token:record.token,endpoint:sub.endpoint,keys:sub.toJSON().keys,...settings});
            if(stopped||!alive()){await turnOff(record);return}
            localStorage.setItem(key,JSON.stringify(record));
          }catch(e){
            if(!s)await turnOff(record).catch(()=>{});
            throw e;
          }
        });
      }catch(e){failed(e)}
      finally{working=false;update()}
    }
    function cleanup(){
      if(stopped||!alive())return;
      const s=read();
      if(s?.pending||mine(s)&&supported()&&Notification.permission==='denied')
        void serial(()=>!stopped&&alive()?turnOff(s):undefined).catch(()=>{}).finally(()=>update());
    }
    window.addEventListener('online',cleanup);
    queueMicrotask(cleanup);
    return {handle,snapshot,storageKey:key,stop(){stopped=true;window.removeEventListener('online',cleanup)}};
  }
  async function logout(login){
    const s=read();
    if(s&&login&&s.owner===login)await serial(()=>turnOff(s)).catch(()=>{});
  }
  window.codexPush={host,logout,sanitize,names,errorDetail};
})();
