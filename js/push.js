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
  async function call(data){
    const init={cache:'no-store',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)};
    if(data)Object.assign(init,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),keepalive:data.op==='off'});
    const res=await fetch(api,init);
    if(!res.ok)throw Object.assign(Error('Push unavailable'),{status:res.status});
    return res.json();
  }
  function serial(fn){return navigator.locks?navigator.locks.request(key,fn):fn()}
  async function turnOff(s){
    if(!s||read()?.token!==s.token)return;
    const pending={token:s.token,endpoint:s.endpoint,owner:s.owner,pending:true};
    localStorage.setItem(key,JSON.stringify(pending));
    const results=await Promise.allSettled([call({op:'off',token:s.token,endpoint:s.endpoint}),
      (async()=>{
        const sw=await navigator.serviceWorker?.getRegistration();
        const sub=await sw?.pushManager?.getSubscription();
        if(sub?.endpoint===s.endpoint&&!await sub.unsubscribe())throw Error('unsubscribe');
      })()]);
    if(results[0].status==='fulfilled'&&read()?.token===s.token){localStorage.removeItem(key);clearBadge()}
    else throw Error('pending');
  }
  function host(login,update,alive){
    const owner=login||'guest';
    let prepared,working=false,notice='',noticeScope='',stopped=false;
    const supported=()=>!!(window.isSecureContext&&navigator.serviceWorker&&window.PushManager&&window.Notification);
    const mine=s=>s?.owner===owner&&!s.pending;
    const snapshot=()=>{
      const s=read(),own=mine(s);
      return {supported:supported(),mobile:mobile(),ios,enabled:own?s.enabled:[],other:!!s&&!own&&!s.pending,
        quiet:own?s.quiet:[0,0],working,notice,noticeScope,pending:!!s?.pending};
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
    async function handle(req){
      const {scope,op}=req;
      if(!names.includes(scope)||!['ready','enable','disable','allOff','sync','quiet','test','delayedTest'].includes(op)||!alive()||stopped)return;
      if(op==='ready'){
        if(!supported()||!gesture())return;
        try{await ready();notice=''}catch{notice='error';noticeScope=scope}
        update();return;
      }
      if(working||op!=='sync'&&!gesture())return;
      const initial=read();
      if(op!=='allOff'&&initial&&!mine(initial))return;
      if(!initial&&op!=='enable')return;
      working=true;notice='';noticeScope=scope;update();
      try{
        // Ask for permission in the original tap, before awaiting a cross-tab lock.
        if(op==='enable'&&Notification.permission!=='granted'&&await Notification.requestPermission()!=='granted'){
          notice='permission';return;
        }
        await serial(async()=>{
          const s=read();
          if(!alive()||stopped||s?.token!==initial?.token)return;
          if(op==='allOff'||op==='disable'&&s.enabled.length===1&&s.enabled.includes(scope)){
            await turnOff(s);return;
          }
          if(op==='test'||op==='delayedTest'){
            const result=await call({op:'test',scope,token:s.token,endpoint:s.endpoint,...(op==='delayedTest'?{delay:15}:{})});
            notice=result.delayed===true?'queued':'sent';return;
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
          if(op==='sync'&&!sub){await turnOff(s);notice='error';return}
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
      }catch(e){notice=e.status===429?'limit':e.name==='NotAllowedError'?'permission':'error'}
      finally{working=false;update()}
    }
    function cleanup(){
      const s=read();
      if(s?.pending||mine(s)&&supported()&&Notification.permission==='denied')
        void serial(()=>turnOff(s)).catch(()=>{}).finally(()=>update());
    }
    window.addEventListener('online',cleanup);
    queueMicrotask(cleanup);
    return {handle,snapshot,storageKey:key,stop(){stopped=true;window.removeEventListener('online',cleanup)}};
  }
  async function logout(login){
    const s=read();
    if(s&&login&&s.owner===login)await serial(()=>turnOff(s)).catch(()=>{});
  }
  window.codexPush={host,logout,sanitize,names};
})();
