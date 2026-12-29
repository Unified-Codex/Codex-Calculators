// Choose a storage context before any tool, feedback or analytics script runs.
(()=>{
  'use strict';
  window.codexApiOrigin=document.querySelector('meta[name="codex-accounts"]').content;
  // Guest and signed-in Auto must agree. An explicit Chinese script takes
  // precedence over the region, including for tags with Unicode extensions.
  window.codexBrowserLanguage=available=>{
    for(const value of [...(navigator.languages||[]),navigator.language]){
      const [base,variant]=String(value).toLowerCase().split(/[-_]/);
      const lang=base==='zh'&&['hant','tw','hk','mo'].includes(variant)?'zh-Hant':base;
      if(available.includes(lang))return lang;
    }
    return 'en';
  };
  window.codexLaunchReady=false;
  window.codexLaunchComplete=()=>{
    if(window.codexLaunchReady)return;
    window.codexLaunchReady=true;
    window.dispatchEvent(new Event('codex-launch-ready'));
  };
  // WebKit's installed-app viewport can disagree with vh/dvh when iOS
  // reserves system chrome. Never size beyond the document's actual viewport.
  const ios=/iPhone|iPad|iPod/.test(navigator.userAgent||'')||
    (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const installed=parent===window&&(navigator.standalone===true||
    (ios&&(matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: fullscreen)').matches)));
  if(installed){
    const root=document.documentElement;
    root.dataset.iosStandalone='1';
    // Fixed public palette colors, not arbitrary CSS from the account frame.
    const backgrounds={'':'#12111c',gold:'#14110a',red:'#120708',corpus:'#07111a',
      grineer:'#13110a',infested:'#0c130b',sentient:'#0a0c16',lotus:'#f3f1fa',wally:'#090b0e'};
    window.codexChromePalette=id=>{
      const key=Object.hasOwn(backgrounds,id)&&typeof id==='string'?id:matchMedia('(prefers-color-scheme: dark)').matches?'wally':'lotus';
      const color=backgrounds[key];
      root.style.setProperty('--codex-chrome-bg',color);
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content',color);
    };
    window.codexChromePalette();
  }
  // Both storage modes use this same public request path and Pages cache.
  // Only an explicit refresh should bypass a fresh, validated catalog.
  // A fixed first-party aggregate, not a tracking request. Signed-in frames
  // use the existing public-resource bridge so opaque-origin CORS cannot block it.
  const totalKey='riven-calculator-public-views-v1';
  const validTotal=data=>Number.isSafeInteger(data?.count)&&data.count>0&&Number.isSafeInteger(data.time)&&data.time>0&&data.time<=Date.now()+300000;
  let publicTotal;
  try{const saved=JSON.parse(localStorage.getItem(totalKey));if(validTotal(saved))publicTotal=saved}catch{}
  let totalCheck=0,totalJob;
  const totalResponse=data=>new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json'}});
  async function siteSummary(signal){
    if(publicTotal&&(!navigator.onLine||Date.now()-totalCheck<3600000))return totalResponse(publicTotal);
    if(!totalJob)totalJob=(async()=>{
      try{
        const response=await fetch('./data/site-summary.json',{signal:AbortSignal.timeout(6500),credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-cache'});
        if(!response.ok)throw Error('Summary unavailable');
        const data=await response.json();
        if(!validTotal(data))throw Error('Invalid summary');
        if(!publicTotal||data.time>=publicTotal.time){
          publicTotal={count:data.count,time:data.time};
          try{localStorage.setItem(totalKey,JSON.stringify(publicTotal))}catch{}
        }
        totalCheck=Date.now();
      }catch{if(!publicTotal)throw Error('Summary unavailable')}
      return publicTotal;
    })().finally(()=>{totalJob=null});
    const data=await totalJob;
    if(signal?.aborted)throw signal.reason;
    return totalResponse(data);
  }
  window.codexPublicCatalog=(name,refresh,signal)=>{
    if(name==='summary')return siteSummary(signal);
    if(!['drops','loadouts'].includes(name))throw Error('Unknown catalog');
    return fetch('./data/'+name+'.json',{signal,credentials:'omit',redirect:'error',
      headers:refresh?{'X-Codex-Refresh':'1'}:{},cache:refresh?'reload':'default'});
  };
  const params=new URLSearchParams(location.search);
  if(parent===window&&params.has('_codex_update')){
    const url=new URL(location.href);
    url.searchParams.delete('_codex_update');params.delete('_codex_update');
    history.replaceState(history.state,'',url);
  }
  const sandbox=parent!==window&&/^#[a-f0-9-]{36}$/.test(location.hash);
  if(sandbox)document.documentElement.dataset.accountFrame='1';
  const controls=document.getElementById('accountControls');
  const account=document.getElementById('accountScripts').content;
  const programs=[...document.getElementById('calculatorScripts').content.querySelectorAll('script')];
  const frameScripts=programs.filter(s=>!s.hasAttribute('async')&&s.id!=='rivenShareVisitGuard');
  const homeScript=frameScripts.find(s=>s.getAttribute('src').startsWith('./js/generated-home.js'));
  // Hints only. The private bridge still starts the scripts in order, after
  // version and session checks. Never speculate about a saved tool or language.
  function frameFiles(){
    const style=document.getElementById('calculatorStyles').content.querySelector('link');
    return [style.getAttribute('href'),...frameScripts.map(s=>s.getAttribute('src'))]
      .filter(href=>/^\.\/(?:js|css)\/[\w-]+\.(?:js|css)\?v=[\d.]+$/.test(href));
  }
  function preload(href){
    const existing=document.querySelector('link[rel="preload"][href="'+href+'"]');
    if(existing)return existing;
    const hint=document.createElement('link');
    hint.rel='preload';hint.as=href.split('?')[0].endsWith('.css')?'style':'script';hint.href=href;
    document.head.append(hint);
    return hint;
  }
  if(sandbox)window.codexPreload=preload;
  function load(source,code) {
    return new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      if(!source.hasAttribute('async'))script.async=false;
      for(const a of source.attributes)if(!code||a.name!=='src')script.setAttribute(a.name,a.value);
      if(code)script.text=code;
      script.onload=resolve;script.onerror=reject;
      document.head.append(script);
      if(code)resolve();
    });
  }
  function visible(){document.body.hidden=false}
  async function toolsReady(){
    // Keep the existing worker alive until initial tool scripts finish. A new
    // cached page can otherwise activate its waiting worker mid-download.
    const busy=()=>document.querySelector('main[id$="App"][aria-busy]');
    if(busy())await new Promise(resolve=>{
      const observer=new MutationObserver(()=>{
        if(!busy()){observer.disconnect();resolve()}
      });
      observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:['aria-busy']});
    });
    // A cached tool may finish just before its selected language. Let the
    // picker apply the pack before revealing the frame. A stalled request
    // must still leave a usable English fallback and a working picker.
    const picker=document.getElementById('rivenLanguage');
    if(picker?.hasAttribute('aria-busy'))await new Promise(resolve=>{
      function finish(){clearTimeout(timer);observer.disconnect();resolve()}
      const observer=new MutationObserver(()=>{if(!picker.hasAttribute('aria-busy'))finish()});
      const timer=setTimeout(finish,250);
      observer.observe(picker,{attributes:true,attributeFilter:['aria-busy']});
    });
    window.codexLaunchComplete();
  }
  async function calculatorStyles(){
    const link=document.getElementById('calculatorStyles').content.querySelector('link');
    const css=await window.codexCachedAsset?.('css/bundle.css');
    if(css){
      const style=document.createElement('style');
      style.textContent=css.replaceAll('../assets/','./assets/');
      document.head.append(style);
      return;
    }
    return new Promise(resolve=>{
      link.onload=link.onerror=resolve;
      document.head.append(link);
    });
  }
  window.codexPrograms=async()=>{
    // Don't let a remote font block startup. Keep the main styles ready
    // before showing either calculator and skip them in the account wrapper.
    const font=document.getElementById('codexWebFont');
    if(font.sheet)font.media='all';
    else font.onload=()=>{font.media='all'};
    const styles=calculatorStyles();
    if(window.codexCachedAsset){
      // Start independent reads together. Preserve classic-script dependencies
      // even if a single damaged or evicted file needs an external load.
      const jobs=frameScripts.map(s=>window.codexCachedAsset(s.getAttribute('src').split('?')[0].slice(2)));
      for(const [i,source] of frameScripts.entries()){
        if(source===homeScript){await styles;visible()}
        await load(source,await jobs[i]);
      }
      return toolsReady();
    }
    const pending=[styles];
    // Start the home bundle alongside its prerequisites. It still executes
    // last, after styles and the route decision, in both storage modes.
    preload(homeScript.getAttribute('src'));
    for(const source of sandbox?frameScripts:programs){
      if(source.hasAttribute('async'))void load(source).catch(()=>{});
      else if(source===homeScript){
        await Promise.all(pending);
        visible();
        await load(source);
      }else pending.push(load(source));
    }
    await Promise.all(pending);
    await toolsReady();
  };
  // A remembered account can open a shared Riven inside the signed-in
  // calculator. Only the bounded public payload may cross its private channel.
  window.codexRivenFragment=hash=>{
    if(typeof hash!=='string'||hash.length>12000||!hash.startsWith('#setup='))return '';
    try{
      const value=decodeURIComponent(hash.slice(7).split('&')[0]);
      if(/^[A-Za-z0-9_+\/-]+={0,2}$/.test(value))
        return '#setup='+encodeURIComponent(value);
    }catch{}
    return '';
  };
  let resume=false;
  try{resume=parent===window&&localStorage.getItem('codex-account-enabled-v1')==='1'}catch{}
  if(sandbox){
    // Tip forms run in the outer page. The calculator keeps its opaque sandbox.
    document.getElementById('supportDialog').remove();
    document.getElementById('supportOpen').removeAttribute('aria-controls');
    void load(account.querySelector('script[src*="bridge"]')).catch(()=>{
      // Use the parent's existing single retry for an unusable frame. No
      // version means the parent discards this port before sending settings.
      const {port1,port2}=new MessageChannel();
      parent.postMessage({nonce:location.hash.slice(1)},new URL(location.href).origin,[port2]);
      port1.close();
    });
    if(params.get('_codex_preload')==='1')frameFiles().forEach(preload);
  }else if(parent===window&&!params.has('guest')&&
    (!/^#setup=/.test(location.hash)||(resume&&navigator.onLine&&window.codexRivenFragment(location.hash)))&&
    (params.has('account')||location.hash.startsWith('#finish=')||(resume&&navigator.onLine))){
    window.codexFrameFiles=frameFiles().map(href=>href.split('?')[0].slice(2));
    if(navigator.onLine&&!window.codexOpening){
      const hint=document.createElement('link');
      hint.rel='preconnect';hint.href=window.codexApiOrigin;
      document.head.append(hint);
    }
    for(const sheet of document.querySelectorAll('link[rel="stylesheet"]'))sheet.remove();
    document.head.append(account.querySelector('link'));
    // The account wrapper can change views privately inside its opaque frame.
    // Do not leave a stale public entry title or expose private navigation.
    document.title='Unified Tools';
    // Keep the shared form inert until a signed-in user asks for it.
    const feedback=document.createElement('template');
    feedback.id='accountFeedback';
    feedback.content.append(document.getElementById('feedbackDialog'));
    controls.content.getElementById('accountPolicies').append(document.getElementById('disclaimersOpen'));
    document.body.replaceChildren(controls.content,feedback,document.getElementById('supportDialog'),document.getElementById('legalDialogs'),document.getElementById('pwaUpdateNotice'));
    visible();
    void load(account.querySelector('script[src*="profile"]')).catch(()=>{
      window.codexOpening?.cancel();
      document.querySelector('#entry a[data-t="2"]').textContent='Continue as guest';
    });
  }else{
    // The marker or connectivity may have changed while parsing. Discard
    // the private handoff before any guest or third-party script can run.
    window.codexOpening?.cancel();
    if(parent===window)window.codexGuestDesktop();
    // Set the existing aggregate path before starting the optional counter.
    window.goatcounter={path:'/riven-calculator'};
    void window.codexPrograms().catch(window.codexLaunchFailed||visible);
  }
})();
