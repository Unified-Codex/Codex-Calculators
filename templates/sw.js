importScripts('./version.js');
const CACHE_VERSION='v'+self.CODEX_VERSION;
const SHELL_CACHE=`riven-calculator-shell-${CACHE_VERSION}-share-once-v1`;
const FONT_CACHE='riven-calculator-google-fonts-v1';
const APP_INDEX=new URL('./index.html',self.registration.scope).href;
const APP_ORIGIN=new URL(self.registration.scope).origin;
const REVISIONS=/*REVISIONS*/{};
const CATALOG_CACHE='codex-calcs-catalogs-v3';
const MARKER=new URL('./__revisions__',self.registration.scope).href;

const CORE=/*ASSETS*/[];
async function precacheCore(){
  const cache=await caches.open(SHELL_CACHE);
  const response=await fetch(new Request(APP_INDEX,{cache:'reload'}));
  if(!response.ok)throw new Error(`Unable to cache the calculator: HTTP ${response.status}`);
  await cache.put(APP_INDEX,response);
  const older=(await caches.keys()).filter(k=>k.startsWith('riven-calculator-shell-')&&k!==SHELL_CACHE).reverse();
  const prior=older.length?await caches.open(older[0]):null;
  const marker=await prior?.match(MARKER);
  const revisions=marker?await marker.json():{};
  await Promise.all(CORE.map(async path=>{
    const key=path.split('?')[0].slice(2),url=new URL(path,self.registration.scope).href;
    const saved=prior&&revisions[key]===REVISIONS[key]?await prior.match(url,{ignoreSearch:true}):null;
    const asset=saved||await fetch(url,{cache:'no-cache'});
    if(!asset.ok)throw Error('Missing shell asset '+key);
    await cache.put(url,asset);
  }));
  await cache.put(MARKER,new Response(JSON.stringify(REVISIONS)));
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
    const response=await fetch(request,{cache:'no-cache',signal:controller.signal});
    if(!response.ok)throw new Error('Catalog unavailable');
    try{const cache=await caches.open(CATALOG_CACHE);await cache.put(request.url,response.clone());
      if(request.url.endsWith('/data/drops.json'))await caches.delete('codex-drop-database-v2');}catch(e){}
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
