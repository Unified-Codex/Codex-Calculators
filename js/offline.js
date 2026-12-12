/* Offline mobile app support (the calculator itself remains fully client-side). */
(function initOfflineApp(){
  if(window.codexMemory)return;
  const button=$('installOfflineBtn');
  const installContainer=$('mobileOfflineInstall');
  const guide=$('offlineInstallOverlay');
  const guideClose=$('offlineInstallClose');
  const guideSteps=$('offlineInstallSteps');
  const updateNotice=$('pwaUpdateNotice');
  let deferredInstallPrompt=null;
  let installedInThisSession=false;
  let serviceWorkerRegistration=null;
  let refreshingForUpdate=false;
  let requestedUpdate=false;
  let lastUpdateCheck=0;
  const modeQuery=window.matchMedia('(display-mode: standalone)');
  const isRunningInstalled=()=>modeQuery.matches||
    window.matchMedia('(display-mode: fullscreen)').matches||
    window.navigator.standalone===true;
  function refreshInstallButton(){
    const onMobile=window.matchMedia('(max-width:620px)').matches;
    installContainer.hidden=!onMobile||isRunningInstalled()||installedInThisSession;
  }
  refreshInstallButton();
  if(modeQuery.addEventListener)modeQuery.addEventListener('change',refreshInstallButton);
  window.addEventListener('resize',refreshInstallButton);
  window.addEventListener('beforeinstallprompt',event=>{
    if(isRunningInstalled())return;
    event.preventDefault();
    deferredInstallPrompt=event;
    refreshInstallButton();
  });
  window.addEventListener('appinstalled',()=>{
    installedInThisSession=true;
    deferredInstallPrompt=null;
    guide.hidden=true;
    refreshInstallButton();
  });
  function openGuide(){
    const ua=navigator.userAgent||'';
    const isiOS=/iPhone|iPad|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
    const isAndroid=/Android/.test(ua);
    const steps=isiOS
      ? ['Open Codex Calcs in a browser that supports Add to Home Screen (Safari is a reliable choice).',
         'Tap Share, then choose Add to Home Screen.',
         'Enable Open as Web App if the option appears, then tap Add.',
         'Launch Codex Calcs from your Home Screen.']
      : isAndroid
      ? ['Open Codex Calcs in Chrome or another browser that supports installing web apps.',
         'Open the browser menu (⋮) and select Install app or Add to Home screen.',
         'Confirm installation, then launch the calculator from your Home Screen.']
      : ['Open this page in a browser that supports installing websites as apps.',
         'Use the browser menu to choose Install app or Add to Home Screen.'];
    guideSteps.replaceChildren(...steps.map(step=>{const li=document.createElement('li');li.textContent=window.rivenLongTranslate?.(step)||step;return li;}));
    guide.hidden=false;
    guideClose.focus();
  }
  function closeGuide(){guide.hidden=true;button.focus();}
  guideClose.addEventListener('click',closeGuide);
  guide.addEventListener('click',e=>{if(e.target===guide)closeGuide();});
  guide.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();closeGuide();}
    if(e.key==='Tab'){
      // Only one interactive control in the guide: keep focus within the dialog.
      e.preventDefault();guideClose.focus();
    }
  });
  button.addEventListener('click',async()=>{
    if(isRunningInstalled()){refreshInstallButton();return;}
    const prompt=deferredInstallPrompt;
    if(!prompt){openGuide();return;}
    deferredInstallPrompt=null;
    try{
      await prompt.prompt();
      const result=await prompt.userChoice;
      if(result&&result.outcome==='accepted'){
        installedInThisSession=true;
        refreshInstallButton();
      }
    }catch(e){openGuide();}
  });

  // Only notify when the waiting worker belongs to a genuinely newer release.
  // The old implementation prompted on ANY waiting worker, including stale ones.
  const currentVersion=document.querySelector('meta[name="riven-version"]')?.content||'0';
  const versionNumbers=value=>String(value||'').replace(/^v\.?/i,'').split('.').map(part=>Number(part)||0);
  function compareVersions(a,b){
    const aa=versionNumbers(a),bb=versionNumbers(b);
    for(let i=0;i<Math.max(aa.length,bb.length);i++){
      if((aa[i]||0)!==(bb[i]||0))return (aa[i]||0)>(bb[i]||0)?1:-1;
    }
    return 0;
  }
  let updateCheckGeneration=0;
  let newestPublishedVersion=null;
  function hideUpdateNotice(){updateNotice.hidden=true;}
  async function getPublishedVersion(){
    // Cache-busting avoids both the service worker's shell-asset cache and HTTP cache.
    const url=new URL('./version.js',location.href);
    url.searchParams.set('_release_check',String(Date.now()));
    const response=await fetch(url.href,{cache:'no-store',redirect:'follow'});
    if(!response.ok)throw Error('Release check unavailable');
    const html=await response.text();
    return /CODEX_VERSION\s*=\s*"([0-9.]+)"/.exec(html)?.[1]||null;
  }
  function workerVersion(worker){
    return new Promise(resolve=>{
      if(!worker){resolve(null);return;}
      const channel=new MessageChannel();
      const timeout=setTimeout(()=>{channel.port1.close();resolve(null);},1200);
      channel.port1.onmessage=e=>{
        clearTimeout(timeout);channel.port1.close();
        resolve(e.data?.type==='RIVEN_SW_VERSION'?e.data.version:null);
      };
      try{worker.postMessage({type:'GET_VERSION'},[channel.port2]);}
      catch(_){clearTimeout(timeout);resolve(null);}
    });
  }
  async function showUpdateReady(){
    const generation=++updateCheckGeneration;
    const waiting=serviceWorkerRegistration?.waiting;
    if(!waiting||!navigator.serviceWorker.controller){hideUpdateNotice();return;}
    const workerRelease=await workerVersion(waiting);
    if(generation!==updateCheckGeneration||waiting!==serviceWorkerRegistration?.waiting)return;
    // Never show a prompt unless we can verify a version newer than the page.
    // On older workers without GET_VERSION, use a fresh published-page check.
    let candidate=workerRelease;
    if(!candidate){
      try{candidate=await getPublishedVersion();}catch(_){hideUpdateNotice();return;}
    }
    if(generation!==updateCheckGeneration||waiting!==serviceWorkerRegistration?.waiting)return;
    updateNotice.hidden=!(candidate&&compareVersions(candidate,currentVersion)>0);
  }
  function watchNewWorker(worker){
    if(!worker)return;
    worker.addEventListener('statechange',()=>{
      if(worker.state==='installed'||worker.state==='activated')void showUpdateReady();
    });
  }
  function watchRegistration(reg){
    serviceWorkerRegistration=reg;
    void showUpdateReady();
    watchNewWorker(reg.installing);
    reg.addEventListener('updatefound',()=>watchNewWorker(reg.installing));
  }
  async function checkForUpdates(force=false){
    if(!serviceWorkerRegistration||!navigator.onLine)return;
    const now=Date.now();
    if(!force&&now-lastUpdateCheck<60000)return;
    lastUpdateCheck=now;
    // Check the current published HTML, not simply whether the browser happens
    // to have a waiting worker. A version match dismisses stale prompts.
    try{
      newestPublishedVersion=await getPublishedVersion();
      if(newestPublishedVersion&&compareVersions(newestPublishedVersion,currentVersion)<=0){
        hideUpdateNotice();
      }
    }catch(_){/* Offline or blocked: do not manufacture an update alert. */}
    try{await serviceWorkerRegistration.update();await showUpdateReady();}
    catch(_){/* Try again on reconnect/focus. */}
  }
  updateNotice.querySelector('#pwaUpdateNow').addEventListener('click',async()=>{
    const waiting=serviceWorkerRegistration?.waiting;
    if(!waiting){hideUpdateNotice();return;}
    const workerRelease=await workerVersion(waiting);
    if(workerRelease&&compareVersions(workerRelease,currentVersion)<=0){hideUpdateNotice();return;}
    requestedUpdate=true;
    hideUpdateNotice();
    waiting.postMessage({type:'SKIP_WAITING'});
  });
  updateNotice.querySelector('#pwaUpdateLater').addEventListener('click',hideUpdateNotice);
  if('serviceWorker' in navigator&&window.isSecureContext){
    // Give the first view and its scripts priority over optional offline data.
    function scheduleCatalogs(){
      if(!navigator.onLine)return;
      navigator.serviceWorker.ready.then(reg=>{
        const warm=()=>{if(navigator.onLine)reg.active?.postMessage({type:'CACHE_CATALOGS'})};
        if(window.requestIdleCallback)window.requestIdleCallback(warm,{timeout:5000});
        else setTimeout(warm,1500);
      }).catch(()=>{});
    }
    if(document.readyState==='complete')scheduleCatalogs();
    else window.addEventListener('load',scheduleCatalogs,{once:true});
    window.addEventListener('online',scheduleCatalogs);
    navigator.serviceWorker.addEventListener('controllerchange',()=>{
      hideUpdateNotice();
      if(requestedUpdate&&!refreshingForUpdate){
        refreshingForUpdate=true;
        window.location.reload();
      }else{void showUpdateReady();}
    });
    navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
      .then(reg=>{watchRegistration(reg);void checkForUpdates(true);})
      .catch(()=>{/* Browser settings may block offline use; online calculator still works. */});
    window.addEventListener('online',()=>void checkForUpdates(true));
    window.addEventListener('focus',()=>void checkForUpdates());
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)void checkForUpdates();});
    setInterval(()=>{if(!document.hidden)void checkForUpdates();},30*60*1000);
  }
})();
