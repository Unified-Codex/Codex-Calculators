importScripts('./version.js');
const CACHE_VERSION='v'+self.CODEX_VERSION;
const SHELL_CACHE=`riven-calculator-shell-${CACHE_VERSION}-share-once-v1`;
const FONT_CACHE='riven-calculator-google-fonts-v1';
const APP_INDEX=new URL('./index.html',self.registration.scope).href;
const APP_ORIGIN=new URL(self.registration.scope).origin;
const OPTIONAL_ASSETS=["./","./data/loadouts.json","./data/drops.json"];

const CORE=[
  "./apple-touch-icon.png",
  "./assets/duplicate.png",
  "./assets/lotus.webp",
  "./assets/natah.webp",
  "./assets/relic.png",
  "./assets/riven.png",
  "./assets/steel-essence.webp",
  "./assets/void.png",
  "./css/aiDisclaimerStyles.css?v=6.23",
  "./css/arabicBidiFix.css?v=6.23",
  "./css/base.css?v=6.23",
  "./css/codexGlobalSelectorStyles.css?v=6.23",
  "./css/codexGuncoStyles.css?v=6.23",
  "./css/codexTimezoneSearchStyles.css?v=6.23",
  "./css/coinTossStyle.css?v=6.23",
  "./css/combined-icons.css?v=6.23",
  "./css/critical-icons.css?v=6.23",
  "./css/damage-icons.css?v=6.23",
  "./css/dialogs.css?v=6.23",
  "./css/dupeCritCompactStyles.css?v=6.23",
  "./css/feedbackStyle.css?v=6.23",
  "./css/homeToolPersonalizationStyles.css?v=6.23",
  "./css/hub.css?v=6.23",
  "./css/loadoutRandomizerStyle.css?v=6.23",
  "./css/nightwaveStyles.css?v=6.23",
  "./css/riven.css?v=6.23",
  "./css/rivenControlStyles.css?v=6.23",
  "./css/stat-icons.css?v=6.23",
  "./css/teshinToolStyles.css?v=6.23",
  "./css/themes.css?v=6.23",
  "./css/v6FixedToolLayouts.css?v=6.23",
  "./data/guncoData.js?v=6.23",
  "./data/lrStarterCatalog.js?v=6.23",
  "./data/patchNotesData.js?v=6.23",
  "./data/riven-stats-and-weapons.js?v=6.23",
  "./data/weekly.js?v=6.23",
  "./favicon-32.png",
  "./i18n/aiDisclaimerTranslations.js?v=6.23",
  "./i18n/codex_game_terms.js?v=6.23",
  "./i18n/equipment.js?v=6.23",
  "./i18n/gunco_home_translations.js?v=6.23",
  "./i18n/locales/ar.js?v=6.23",
  "./i18n/locales/de.js?v=6.23",
  "./i18n/locales/es.js?v=6.23",
  "./i18n/locales/fr.js?v=6.23",
  "./i18n/locales/it.js?v=6.23",
  "./i18n/locales/ja.js?v=6.23",
  "./i18n/locales/pl.js?v=6.23",
  "./i18n/locales/pt.js?v=6.23",
  "./i18n/locales/ru.js?v=6.23",
  "./i18n/locales/zh.js?v=6.23",
  "./i18n/rivenDisplayTranslations.js?v=6.23",
  "./i18n/rivenI18n.js?v=6.23",
  "./i18n/rivenPatchTranslation.js?v=6.23",
  "./i18n/riven_long_extra.js?v=6.23",
  "./i18n/tools/circuit.js?v=6.23",
  "./i18n/tools/coin.js?v=6.23",
  "./i18n/tools/gunco.js?v=6.23",
  "./i18n/tools/nightwave.js?v=6.23",
  "./i18n/tools/relic.js?v=6.23",
  "./i18n/tools/roll-cost.js?v=6.23",
  "./i18n/tools/teshin.js?v=6.23",
  "./i18n/tools/weekly.js?v=6.23",
  "./i18n/weekly_launch_translations.js?v=6.23",
  "./icon-192.png",
  "./js/aiDisclaimerLogic.js?v=6.23",
  "./js/calculatorRouteBoot.js?v=6.23",
  "./js/calculatorRouter.js?v=6.23",
  "./js/codexTimezoneController.js?v=6.23",
  "./js/feedbackScript.js?v=6.23",
  "./js/goatcounterConfig.js?v=6.23",
  "./js/homeToolPersonalizationScript.js?v=6.23",
  "./js/offline.js?v=6.23",
  "./js/patchNotesRenderer.js?v=6.23",
  "./js/registry.js?v=6.23",
  "./js/rivenShareVisitGuard.js?v=6.23",
  "./js/shareWelcomeController.js?v=6.23",
  "./js/siteVisitsCounter.js?v=6.23",
  "./js/themes.js?v=6.23",
  "./js/tool-loader.js?v=6.23",
  "./js/version-display.js?v=6.23",
  "./js/weakpointExplanationLogic.js?v=6.23",
  "./manifest.json",
  "./tool-nightwave.png",
  "./tool-relic.png",
  "./tools/circuit.js?v=6.23",
  "./tools/coin.js?v=6.23",
  "./tools/drops.js?v=6.23",
  "./tools/duplicate-crit.js?v=6.23",
  "./tools/duplicate.js?v=6.23",
  "./tools/gunco.js?v=6.23",
  "./tools/loadout.js?v=6.23",
  "./tools/nightwave.js?v=6.23",
  "./tools/relic.js?v=6.23",
  "./tools/riven.js?v=6.23",
  "./tools/riven/codes.js?v=6.23",
  "./tools/riven/dialog.js?v=6.23",
  "./tools/riven/export.js?v=6.23",
  "./tools/riven/grades.js?v=6.23",
  "./tools/riven/options.js?v=6.23",
  "./tools/riven/picker.js?v=6.23",
  "./tools/riven/render.js?v=6.23",
  "./tools/riven/restore.js?v=6.23",
  "./tools/riven/saved.js?v=6.23",
  "./tools/riven/stats.js?v=6.23",
  "./tools/riven/tables.js?v=6.23",
  "./tools/roll-cost.js?v=6.23",
  "./tools/teshin.js?v=6.23",
  "./tools/weekly.js?v=6.23",
  "./version.js?v=6.23"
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
