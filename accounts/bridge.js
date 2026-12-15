import {storageLabels} from './words.mjs';
import {keys,valid} from './preferences.mjs';
(()=>{
  'use strict';
  // The frame is sandboxed without allow-same-origin. No credentials, account
  // methods, raw storage, third-party scripts or service workers in this context.
  const synced=new Set(keys);
  const {port1,port2}=new MessageChannel();
  const nonce=location.hash.slice(1);
  if(parent===window || !/^[a-f0-9-]{36}$/.test(nonce))return;
  const destination=new URL(location.href).searchParams.get('tool');
  history.replaceState(null,'',destination?'#tool='+encodeURIComponent(destination):'#');
  const version=document.querySelector('meta[name="riven-version"]').content;
  parent.postMessage({nonce,version},new URL(location.href).origin,[port2]);
  function frameInset(value){
    if(typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=100)
      document.documentElement.style.setProperty('--codex-parent-bottom',value+'px');
  }
  port1.onmessage=async event=>{
    port1.onmessage=null;
    const {desktop,cachedAssets,frameBottom,portauSocialEnabled,...settings}=event.data;
    window.codexPortauFriends=!!portauSocialEnabled;
    frameInset(frameBottom);
    const policy=document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content||'';
    if(cachedAssets&&policy.includes("'sha256-")){
      // No access to origin storage, credentials, or arbitrary URLs. A missed
      // cache lookup falls back to the normal external script or stylesheet.
      window.codexCachedAsset=async path=>{
        try{
          const bytes=await new Promise(resolve=>{
            const channel=new MessageChannel();
            function finish(value){clearTimeout(timer);channel.port1.close();resolve(value)}
            const timer=setTimeout(()=>finish(null),1200);
            channel.port1.onmessage=e=>finish(e.data);
            port1.postMessage({asset:path},[channel.port2]);
          });
          if(!(bytes instanceof ArrayBuffer))return;
          if(path.endsWith('.js')){
            const hash=await crypto.subtle.digest('SHA-256',bytes);
            const pin="'sha256-"+btoa(String.fromCharCode(...new Uint8Array(hash)))+"'";
            if(!policy.includes(pin))return;
          }
          return new TextDecoder().decode(bytes);
        }catch{}
      };
    }
    const data=new Map(Object.entries(settings));
    window.codexDesktop.connect(request=>port1.postMessage({desktop:request}),desktop||{});
    const invalid=new Set();
    function write(key,value) {
      const previous=data.get(key)??null;
      if(previous===value){
        // Undo can restore the last accepted value without a new save.
        if(invalid.delete(key))port1.postMessage({restored:key,value});
        return;
      }
      if(synced.has(key)){
        const candidate=Object.fromEntries(keys.filter(k=>data.has(k)).map(k=>[k,data.get(k)]));
        if(value===null)delete candidate[key];else candidate[key]=value;
        if(!valid(candidate)){
          invalid.add(key);
          port1.postMessage({rejected:key});
          throw new DOMException('Invalid account setting','DataError');
        }
        invalid.delete(key);
        port1.postMessage({key,value,previous});
      }
      if(value===null)data.delete(key);else data.set(key,value);
    }
    window.codexAccountText=()=>storageLabels(window.codexResolvedLanguage?.()||'en');
    window.codexRemount=id=>port1.postMessage({remount:id});
    window.codexMemory=Object.freeze({
      getItem:key=>data.get(key)??null,
      setItem:(key,value)=>write(key,String(value)),removeItem:key=>write(key,null)
    });
    window.codexPublicCatalog=(name,force,signal)=>new Promise((resolve,reject)=>{
      const channel=new MessageChannel();
      function abort(){channel.port1.close();reject(signal.reason)}
      if(signal.aborted){abort();return}
      signal.addEventListener('abort',abort,{once:true});
      channel.port1.onmessage=({data})=>{
        channel.port1.close();signal.removeEventListener('abort',abort);
        if(data.error)reject(Error('Catalog unavailable'));
        else resolve(new Response(data.bytes,{headers:data.headers}));
      };
      port1.postMessage({catalog:name,force:!!force},[channel.port2]);
    });
    let nextClaim=0;
    const pending=new Map(),requested=new Map();
    window.codexClaimAlert=(scope,events,play)=>{
      const now=Date.now();
      for(const [k,end] of requested)if(end<=now)requested.delete(k);
      events=events.filter(([id])=>!requested.has(scope+':'+id));
      if(!events.length)return;
      for(const [id,end] of events)requested.set(scope+':'+id,end);
      const claim=++nextClaim;
      pending.set(claim,play);
      port1.postMessage({claim,scope,events});
    };
    port1.onmessage=({data:message})=>{
      if(message.feedbackClosed===true){
        // Firefox can still be restoring focus to the frame after it was inert.
        // Don't override a new keyboard or pointer selection in the meantime.
        const button=document.getElementById('feedbackOpen');
        button?.focus({preventScroll:true});
        requestAnimationFrame(()=>{
          if(document.hasFocus()&&document.activeElement===document.body)button?.focus({preventScroll:true});
        });
        return;
      }
      if(Object.hasOwn(message,'rewardBuild')){
        // A lazy tracker may open after the catalog update.
        window.codexRewardBuild=message.rewardBuild;
        window.dispatchEvent(new Event('codex-rewards-ready'));
        return;
      }
      if(Object.hasOwn(message,'frameBottom')){frameInset(message.frameBottom);return}
      if(message.desktop){window.codexDesktop.receive(message.desktop);return}
      if(message.claim){
        const play=pending.get(message.claim);
        pending.delete(message.claim);
        if(message.allow)play?.();
        return;
      }
      // Apply peer changes atomically before existing cross-tab listeners run.
      const updates=[];
      for(const {key,value,previous} of message.patch||[]){
        if(!synced.has(key))continue;
        const current=data.get(key)??null;
        if(current===value||current!==previous)continue;
        if(value===null)data.delete(key);else data.set(key,value);
        if(invalid.delete(key))port1.postMessage({restored:key,value});
        updates.push({key,newValue:value,oldValue:previous,storageArea:window.codexMemory});
      }
      for(const update of updates)window.dispatchEvent(Object.assign(new Event('storage'),update));
    };
    // Keep the parent location in step with the frame's own history, including Back.
    let current;
    document.addEventListener('calculator-view-change',({detail})=>{
      if(current===detail.view)return;
      current=detail.view;
      port1.postMessage({view:current});
    });
    // Open outside the sandbox without an opener or an inherited frame URL.
    function openTool(event){
      if(event.button!==1&&!(event.button===0&&(event.ctrlKey||event.metaKey||event.shiftKey)))return;
      const link=event.target.closest('[data-open-calculator],[data-dashboard-tool]');
      const id=link?.dataset.openCalculator||link?.dataset.dashboardTool;
      if(!id||!Object.hasOwn(window.codexTools||{},id))return;
      event.preventDefault();event.stopImmediatePropagation();
      window.open(window.codexToolURL(id),'_blank','noopener,noreferrer');
    }
    document.addEventListener('click',openTool,true);
    document.addEventListener('auxclick',openTool,true);
    document.addEventListener('click',e=>{
      if(!e.target.closest('#feedbackOpen'))return;
      e.stopImmediatePropagation();e.preventDefault();
      // The outer document handles Turnstile. No draft or token enters this channel.
      if(e.isTrusted||navigator.userActivation?.isActive)port1.postMessage({feedback:true});
    },true);
    // The tool gets a game-only channel, never the account port.
    window.codexPortauLink=()=>{
      const link=new MessageChannel();
      port1.postMessage({portau:true},[link.port2]);
      return link.port1;
    };
    // Native storage is unavailable to this opaque frame. Shared tools see
    // only the validated, per-session in-memory adapter.
    Object.defineProperties(window,{
      localStorage:{value:window.codexMemory},sessionStorage:{value:window.codexMemory}
    });
    try{await window.codexPrograms()}catch{port1.postMessage({error:true});return}
    port1.postMessage({ready:true});
  };
})();
