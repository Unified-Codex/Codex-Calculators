import {storageLabels} from './words.mjs';
import {keys,tools,valid} from './preferences.mjs';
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
  const policy=document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content||'';
  const staged=new Map();
  const publicFile=path=>typeof path==='string'&&path.length<=160&&/^(js|css|tools|data|i18n)\/[\w/-]+\.(js|css)$/.test(path);
  async function decode(path,bytes){
    try{
      if(!(bytes instanceof ArrayBuffer))return;
      if(path.endsWith('.js')){
        const hash=await crypto.subtle.digest('SHA-256',bytes);
        const pin="'sha256-"+btoa(String.fromCharCode(...new Uint8Array(hash)))+"'";
        if(!policy.includes(pin))return;
      }
      return new TextDecoder().decode(bytes);
    }catch{}
  }
  // This channel accepts only one bounded batch of static bytes before
  // sign-in. Verify scripts here but never apply, execute or fetch anything.
  const stage=policy.includes("'sha256-")&&typeof window.codexPreload==='function';
  parent.postMessage({nonce,version,stage},new URL(location.href).origin,[port2]);
  function frameInset(value){
    if(typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=100)
      document.documentElement.style.setProperty('--codex-parent-bottom',value+'px');
  }
  port1.onmessage=async event=>{
    if(!event.data||typeof event.data!=='object'||Array.isArray(event.data)||event.ports.length)return;
    if(Object.hasOwn(event.data,'assets')){
      const {assets}=event.data;
      if(!stage||staged.size||Object.keys(event.data).length!==1||
         !Array.isArray(assets)||!assets.length||assets.length>32)return;
      let size=0;
      const names=new Set();
      for(const item of assets){
        if(!Array.isArray(item)||item.length!==2)return;
        const [path,bytes]=item;
        if(!publicFile(path)||names.has(path)||!(bytes instanceof ArrayBuffer)||!bytes.byteLength||
           (size+=bytes.byteLength)>2097152)return;
        names.add(path);
      }
      for(const [path,bytes] of assets)staged.set(path,decode(path,bytes));
      return;
    }
    const {desktop,cachedAssets,startupFiles,initialTool,entryLanguage,frameBottom,firstVisit,portauSocialEnabled,publicName,sharedRiven,...settings}=event.data;
    if(typeof cachedAssets!=='boolean'||typeof firstVisit!=='boolean'||!valid(settings))return;
    if(entryLanguage!==undefined&&(entryLanguage==='auto'||!valid({'riven-language-preference':entryLanguage})))return;
    if(initialTool!==undefined){
      if(!stage||destination!==null||!tools.has(initialTool))return;
      history.replaceState(null,'','#tool='+encodeURIComponent(initialTool));
    }
    port1.onmessage=null;
    if(stage&&!cachedAssets&&Array.isArray(startupFiles)&&
       startupFiles.length<=32&&startupFiles.every(publicFile)){
      for(const path of startupFiles)window.codexPreload('./'+path+'?v='+version);
    }
    const validName=value=>typeof value==='string'&&/^[A-Za-z0-9_]{3,20}$/.test(value)?value:'';
    let handle=validName(publicName);
    window.codexShareUsername=()=>handle;
    // No recipient selection, roster or account tokens in this frame. Only
    // a confirmed review from the parent can finish an item in its inbox.
    let reviewing;
    if(portauSocialEnabled){
      window.codexSendShare=(kind,payload,title)=>{
        if(!validShareBody(kind,payload,title))return false;
        port1.postMessage({sendShare:true,kind,payload,title});
        return true;
      };
      window.codexShareAccepted=async id=>{
        if(!reviewing||id!==reviewing.id||reviewing.saving)return false;
        const item=reviewing,channel=new MessageChannel();
        item.saving=true;
        const ok=await new Promise(resolve=>{
          function done(value){clearTimeout(timer);channel.port1.close();resolve(value)}
          const timer=setTimeout(()=>done(false),120000);
          channel.port1.onmessage=({data})=>done(data===true);
          port1.postMessage({shareAccepted:id},[channel.port2]);
        });
        item.saving=false;
        if(ok&&reviewing===item)reviewing=null;
        return ok;
      };
    }
    async function reviewShare(share,reply){
      let shown=false;
      const previous=reviewing;
      let item;
      try{
        if(!portauSocialEnabled||!validShareReview(share)||previous?.saving||previous?.loading)return;
        // The account bar lives outside the calculator. Opening it must
        // never replace another tool's pending confirmation or unsaved input.
        if(document.querySelector('#setupOverlay:not([hidden]),#lrReview[open],#arbShareDialog[open],#arbDeleteDialog[open],#lrDeleteDialog[open],.fg-dialog[open]'))return;
        const {kind,payload,from,id,title}=share,tool=kind==='plan'?'arbitrations':kind;
        item=reviewing={id,saving:false,loading:true};
        const view=document.getElementById(tool+'App');
        const deadline=performance.now()+18000;
        // A prior navigation may already be loading the same lazy scripts.
        // Wait for their completion instead of starting a second copy.
        if(view.hasAttribute('aria-busy')){
          await new Promise(resolve=>{
            const watcher=new MutationObserver(()=>{if(!view.hasAttribute('aria-busy'))done()});
            function done(){clearTimeout(timer);watcher.disconnect();resolve()}
            const timer=setTimeout(done,18000);
            watcher.observe(view,{attributes:true,attributeFilter:['aria-busy']});
          });
        }else await window.loadCodexTool(tool);
        if(reviewing!==item||performance.now()>=deadline||view.hasAttribute('aria-busy')||
           view.querySelector('[data-tool-retry]')||typeof window.codexShareTypes?.[kind]!=='function')return;
        if(document.documentElement.dataset.calculatorView!==tool)
          document.querySelector('[data-open-calculator="'+tool+'"]')?.click();
        if(document.documentElement.dataset.calculatorView!==tool)return;
        shown=await window.codexShareTypes[kind](payload,from,id,title)!==false;
      }catch{
        // A malformed share or unavailable tool leaves the item in the inbox.
      }finally{
        if(item&&reviewing===item){
          item.loading=false;
          if(!shown)reviewing=previous;
        }
        reply.postMessage(shown);reply.close();
      }
    }
    function applyRiven(hash){
      const fragment=window.codexRivenFragment(hash);
      if(!fragment)return false;
      history.replaceState(history.state,'','#tool=riven&'+fragment.slice(1));
      return true;
    }
    applyRiven(sharedRiven);
    window.codexPortauFriends=!!portauSocialEnabled;
    frameInset(frameBottom);
    function enableCachedAssets(){
      if(window.codexCachedAsset||!policy.includes("'sha256-"))return;
      // No access to origin storage, credentials, or arbitrary URLs. A missed
      // cache lookup falls back to the normal external script or stylesheet.
      window.codexCachedAsset=async path=>{
        try{
          if(staged.has(path)){
            const source=staged.get(path);
            staged.delete(path);
            return source;
          }
          const bytes=await new Promise(resolve=>{
            const channel=new MessageChannel();
            function finish(value){clearTimeout(timer);channel.port1.close();resolve(value)}
            const timer=setTimeout(()=>finish(null),1200);
            channel.port1.onmessage=e=>finish(e.data);
            port1.postMessage({asset:path},[channel.port2]);
          });
          return decode(path,bytes);
        }catch{}
      };
    }
    if(cachedAssets===true)enableCachedAssets();
    const data=new Map(Object.entries(settings));
    window.codexDesktop.connect(request=>port1.postMessage({desktop:request}),desktop||{});
    const invalid=new Set();
    function write(key,value) {
      const previous=data.get(key)??null;
      if(previous===value){
        if(entryLanguage&&key==='riven-language-preference')port1.postMessage({resumeLanguage:true});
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
      entryLanguage,
      firstVisit:firstVisit===true&&data.size===0,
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
    // The outer page can arm a single foreground activity signal. Never
    // forward the key, pointer position, target or any calculator contents.
    function activeInput(event){
      if(!event.isTrusted||event.repeat||document.hidden||!navigator.userActivation?.isActive)return;
      window.removeEventListener('pointerup',activeInput,true);
      window.removeEventListener('keydown',activeInput,true);
      port1.postMessage({activity:true});
    }
    port1.onmessage=({data:message,ports})=>{
      if(message?.cachedAssets!==undefined){
        if(message.cachedAssets===true&&Object.keys(message).length===1&&!ports.length)enableCachedAssets();
        return;
      }
      if(message?.listenForActivity===true&&Object.keys(message).length===1&&!ports.length){
        window.addEventListener('pointerup',activeInput,true);
        window.addEventListener('keydown',activeInput,true);
        return;
      }
      if(message.shareReview&&ports.length===1){void reviewShare(message.shareReview,ports[0]);return}
      if(Object.hasOwn(message,'publicName')){
        const next=validName(message.publicName);
        if(handle!==next){handle=next;window.dispatchEvent(new Event('codex-username-change'))}
        return;
      }
      if(Object.hasOwn(message,'sharedRiven')){
        if(applyRiven(message.sharedRiven)){
          if(document.documentElement.dataset.calculatorView!=='riven')window.dispatchEvent(new PopStateEvent('popstate'));
          window.dispatchEvent(new HashChangeEvent('hashchange'));
        }
        return;
      }
      if(message.feedbackClosed===true||message.supportClosed===true){
        // Firefox can still be restoring focus to the frame after it was inert.
        // Don't override a new keyboard or pointer selection in the meantime.
        const button=document.getElementById(message.supportClosed===true?'supportOpen':'feedbackOpen');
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
      const button=e.target.closest('#feedbackOpen,#supportOpen');
      if(!button)return;
      e.stopImmediatePropagation();e.preventDefault();
      // The outer document owns both forms. No URL or form data crosses the channel.
      if(e.isTrusted||navigator.userActivation?.isActive)
        port1.postMessage(button.id==='supportOpen'?{support:true}:{feedback:true});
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
    finally{staged.clear()}
    // Keep the channel private. Older cached home bundles can still open
    // support on click while an update is waiting.
    window.codexWatchSupport?.(document.getElementById('supportOpen'),start=>{
      if(typeof start==='boolean'&&(!start||current==='home'))
        port1.postMessage({prepareSupport:start});
    });
    port1.postMessage({ready:true});
  };
})();
