importScripts('./version.js');
const CACHE_VERSION='v'+self.CODEX_VERSION;
const SHELL_CACHE=`riven-calculator-shell-${CACHE_VERSION}-share-once-v1`;
const FONT_CACHE='riven-calculator-google-fonts-v1';
const APP_INDEX=new URL('./index.html',self.registration.scope).href;
const APP_ORIGIN=new URL(self.registration.scope).origin;
const OPTIONAL_ASSETS=['./','./manifest.json','./icon-192.png','./icon-512.png','./apple-touch-icon.png','./favicon-32.png','./tool-riven.png','./tool-duplicate.png','./data/loadouts.json','./data/drops.json'];

const CORE=[
  "./tool-nightwave.png",
  "./tool-relic.png",
  "./assets/void.png",
  "./assets/steel-essence.webp",
  "./assets/riven.png",
  "./assets/duplicate.png",
  "./assets/relic.png",
  "./assets/lotus.webp",
  "./assets/natah.webp",
  "./version.js",
  "./js/calculatorRouteBoot.js",
  "./css/base.css",
  "./css/damage-icons.css",
  "./css/combined-icons.css",
  "./css/themes.css",
  "./css/critical-icons.css",
  "./css/stat-icons.css",
  "./css/riven.css",
  "./css/dialogs.css",
  "./css/hub.css",
  "./js/rivenShareVisitGuard.js",
  "./js/goatcounterConfig.js",
  "./css/arabicBidiFix.css",
  "./css/coinTossStyle.css",
  "./css/feedbackStyle.css",
  "./css/aiDisclaimerStyles.css",
  "./css/homeToolPersonalizationStyles.css",
  "./css/nightwaveStyles.css",
  "./css/v6FixedToolLayouts.css",
  "./css/dupeCritCompactStyles.css",
  "./css/codexGlobalSelectorStyles.css",
  "./css/codexTimezoneSearchStyles.css",
  "./css/codexGuncoStyles.css",
  "./css/teshinToolStyles.css",
  "./css/loadoutRandomizerStyle.css",
  "./css/rivenControlStyles.css",
  "./js/codexTimezoneController.js",
  "./i18n/rivenDisplayTranslations.js",
  "./i18n/rivenPatchTranslation.js",
  "./data/riven-stats-and-weapons.js",
  "./i18n/equipment.js",
  "./tools/riven.js",
  "./tools/roll-cost.js",
  "./data/patchNotesData.js",
  "./js/patchNotesRenderer.js",
  "./js/siteVisitsCounter.js",
  "./i18n/locales/ar.js",
  "./i18n/locales/es.js",
  "./i18n/locales/pt.js",
  "./i18n/locales/fr.js",
  "./i18n/locales/ru.js",
  "./i18n/locales/de.js",
  "./i18n/locales/it.js",
  "./i18n/locales/pl.js",
  "./i18n/locales/zh.js",
  "./i18n/locales/ja.js",
  "./i18n/rivenI18n.js",
  "./data/guncoData.js",
  "./tools/gunco.js",
  "./js/calculatorRouter.js",
  "./js/homeToolPersonalizationScript.js",
  "./tools/duplicate.js",
  "./tools/duplicate-crit.js",
  "./js/shareWelcomeController.js",
  "./tools/weekly.js",
  "./tools/relic.js",
  "./tools/circuit.js",
  "./tools/coin.js",
  "./js/feedbackScript.js",
  "./tools/nightwave.js",
  "./js/weakpointExplanationLogic.js",
  "./js/aiDisclaimerLogic.js",
  "./i18n/aiDisclaimerTranslations.js",
  "./data/lrStarterCatalog.js",
  "./tools/loadout.js",
  "./tools/teshin.js",
  "./tools/drops.js",
  "./js/version-display.js"
];
async function precacheCore(){
  const cache=await caches.open(SHELL_CACHE);
  const response=await fetch(new Request(APP_INDEX,{cache:'reload'}));
  if(!response.ok)throw new Error(`Unable to cache the calculator: HTTP ${response.status}`);
  await cache.put(APP_INDEX,response);
  await cache.addAll(CORE.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'})));
  // A missing optional asset must not abort service-worker installation.
  await Promise.allSettled(OPTIONAL_ASSETS.map(async path=>{
    const url=new URL(path,self.registration.scope).href;
    const result=await fetch(new Request(url,{cache:'reload'}));
    if(result.ok)await cache.put(url,result);
  }));
}

self.addEventListener('install',event=>{
  event.waitUntil(precacheCore());
  // Keep an existing active session in place until the user accepts an update.
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(key=>key.startsWith('riven-calculator-shell-')&&key!==SHELL_CACHE).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('message',event=>{
  if(event.data?.type==='SKIP_WAITING')self.skipWaiting();
  if(event.data?.type==='GET_VERSION')event.ports?.[0]?.postMessage({type:'RIVEN_SW_VERSION',version:CACHE_VERSION});
  if(event.data?.type==='CHECK_OFFLINE_READY'){
    event.waitUntil((async()=>{
      const cached=await caches.match(APP_INDEX);
      event.source?.postMessage({type:'OFFLINE_READY',ready:!!cached});
    })());
  }
});

// Network-first when connected. Fall back to the known-good, precached HTML
// for *any* navigation under this GitHub Pages project path, including / and
// /index.html. A timeout avoids a long hang on flaky phone networks.
async function servePage(request){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),3500);
  try{
    const result=await fetch(request,{cache:'no-store',signal:controller.signal});
    if(!result.ok)throw new Error('Navigation unavailable');
    try{
      const cache=await caches.open(SHELL_CACHE);
      await cache.put(APP_INDEX,result.clone());
    }catch(e){/* An exhausted device cache must not break online use. */}
    return result;
  }catch(error){
    return (await caches.match(APP_INDEX))||new Response('Offline copy not ready. Reconnect and open the calculator once.',{
      status:503,headers:{'Content-Type':'text/plain;charset=utf-8'}
    });
  }finally{clearTimeout(timer);}
}
async function serveShellAsset(request){
  const cached=await caches.match(request);
  if(cached)return cached;
  try{
    const response=await fetch(request);
    if(response.ok){
      try{const cache=await caches.open(SHELL_CACHE);await cache.put(request,response.clone());}catch(e){}
    }
    return response;
  }catch(error){return Response.error();}
}
// Data is refreshed by the daily GitHub Action. Do not serve an old
// service-worker copy forever: network first, cached catalog when offline.
async function serveEquipmentCatalog(request){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),4500);
  try{
    const response=await fetch(request,{cache:'no-store',signal:controller.signal});
    if(!response.ok)throw new Error('Catalog unavailable');
    try{const cache=await caches.open(SHELL_CACHE);await cache.put(request.url,response.clone());}catch(e){}
    return response;
  }catch(e){
    return (await caches.match(request))||Response.error();
  }finally{clearTimeout(timer);}
}
async function serveGoogleFont(request){
  const cache=await caches.open(FONT_CACHE);
  const cached=await cache.match(request);
  if(cached)return cached;
  try{
    const response=await fetch(request);
    if(response.ok||response.type==='opaque'){
      try{await cache.put(request,response.clone());}catch(e){}
    }
    return response;
  }catch(error){return Response.error();}
}
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.hostname==='fonts.googleapis.com'||url.hostname==='fonts.gstatic.com'){
    event.respondWith(serveGoogleFont(req));
    return;
  }
  if(url.origin!==APP_ORIGIN||!url.pathname.startsWith(new URL(self.registration.scope).pathname))return;
  if(url.pathname===new URL('./data/loadouts.json',self.registration.scope).pathname||url.pathname===new URL('./data/drops.json',self.registration.scope).pathname){event.respondWith(serveEquipmentCatalog(req));return;}
  if(url.searchParams.has('_release_check'))return;
  if(req.mode==='navigate')event.respondWith(servePage(req));
  else event.respondWith(serveShellAsset(req));
});
