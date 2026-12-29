importScripts('./version.js','./js/catalog-validation.js');
const CACHE_VERSION='v'+self.CODEX_VERSION;
const BUILD_ID=/*BUILD*/'dev';
const SHELL_CACHE='riven-calculator-shell-'+CACHE_VERSION+'-'+BUILD_ID;
const FONT_CACHE='riven-calculator-google-fonts-v1';
const APP_INDEX=new URL('./index.html',self.registration.scope).href;
const APP_ORIGIN=new URL(self.registration.scope).origin;
const REVISIONS=/*REVISIONS*/{};
const ALERT_TOOLS=/*ALERT_TOOLS*/[];
const CATALOG_CACHE='codex-calcs-catalogs-v3';
const REWARD_FILE='data/bounty-rewards.js';
const rewardURL=new URL('./'+REWARD_FILE+'?v='+self.CODEX_VERSION,self.registration.scope).href;
const MARKER=new URL('./__revisions__',self.registration.scope).href;

const INDEX_HASH=/*INDEX_HASH*/'dev';
const CORE=/*ASSETS*/[];
const shellFiles=new Map(CORE.map(path=>[new URL(path,self.registration.scope).href,path.split('?')[0].slice(2)]));
function isApp(url){
  return url.origin===APP_ORIGIN&&[self.registration.scope,APP_INDEX].includes(url.origin+url.pathname);
}
async function shellVersion(response){
  if(!response.ok||!/^text\/html\b/i.test(response.headers.get('content-type')||''))return false;
  if(response.url&&!isApp(new URL(response.url)))return false;
  const html=await response.clone().text();
  const version=html.match(/<meta\s+name=["']riven-version["']\s+content=["'](\d+(?:\.\d+)+)["']/i)?.[1];
  return version&&html.includes('id="calculatorHome"')&&
    html.includes('src="./js/generated-home.js?v='+version+'"')&&/<\/html>\s*$/i.test(html)?version:null;
}
async function matchesRevision(response,key,expected=REVISIONS[key]){
  if(!response?.ok)return false;
  const digest=await crypto.subtle.digest('SHA-256',await response.clone().arrayBuffer());
  return Array.from(new Uint8Array(digest,0,12),b=>b.toString(16).padStart(2,'0')).join('')===expected;
}
// On a reward-only deployment the pinned digest in the document changes too.
// Compare all other markup before sharing a replacement table.
function comparablePage(html){
  return html.replace(/(<meta name="riven-version" content="[\d.]+") data-shell="[a-f0-9]{24}">/,'$1>')
    .replace(/(script-src 'self') (?:'sha256-[A-Za-z0-9+/=]+' )+/,"$1 ");
}
// Some browsers receive a valid version with extra markup. Never persist
// those bytes or try to remove the changes. The root build also publishes
// the exact same public document as plain text for this case only.
async function exactPage(page,signal){
  if(await matchesRevision(page,null,INDEX_HASH))return page;
  const url=new URL('./offline-shell.txt',self.registration.scope);
  const copy=await fetch(new Request(url,{cache:'reload',credentials:'omit',redirect:'error',signal}));
  if(copy.status!==200||(copy.url&&copy.url!==url.href)||
     !/^text\/plain\b/i.test(copy.headers.get('Content-Type')||'')||
     !await matchesRevision(copy,null,INDEX_HASH))throw Error('Invalid offline shell');
  // The downloaded text has no authority to set document policies. Retain
  // the HTML response's security headers and discard its transfer metadata.
  const headers=new Headers(page.headers);
  for(const name of ['Content-Encoding','Content-Length','Transfer-Encoding','ETag','Last-Modified'])headers.delete(name);
  headers.set('Content-Type','text/html; charset=utf-8');
  const restored=new Response(copy.body,{headers});
  if(await shellVersion(restored)!==self.CODEX_VERSION)throw Error('Wrong offline shell version');
  return restored;
}
async function precacheCore(){
  const cache=await caches.open(SHELL_CACHE);
  // A complete build is immutable. Never write into an active shell during install.
  if(await cache.match(MARKER)&&await cache.match(APP_INDEX))return;
  const response=await fetch(new Request(APP_INDEX,{cache:'reload',credentials:'omit',redirect:'error'}));
  if(await shellVersion(response)!==self.CODEX_VERSION)throw new Error(`Unable to cache the calculator: HTTP ${response.status}`);
  await cache.put(APP_INDEX,await exactPage(response));
  const older=(await caches.keys()).filter(k=>k.startsWith('riven-calculator-shell-')&&k!==SHELL_CACHE).reverse();
  let prior,priorName,revisions={};
  for(const name of older){
    const candidate=await caches.open(name),marker=await candidate.match(MARKER);
    if(!marker)continue;
    try{revisions=await marker.json();if(!revisions||typeof revisions!=='object')continue}catch{continue}
    prior=candidate;priorName=name;break;
  }
  const results=await Promise.allSettled(CORE.map(async path=>{
    const key=path.split('?')[0].slice(2),url=new URL(path,self.registration.scope).href;
    const saved=prior&&revisions[key]===REVISIONS[key]?await prior.match(url,{ignoreSearch:true}).catch(()=>null):null;
    let asset=saved;
    if(!asset||!await matchesRevision(asset,key).catch(()=>false)){
      asset=await fetch(url,{cache:'no-cache'});
      if(!await matchesRevision(asset,key))throw Error('Missing or invalid shell asset '+key);
    }
    await cache.put(url,asset);
  }));
  const failed=results.find(r=>r.status==='rejected');
  if(failed)throw failed.reason;
  await cache.put(MARKER,buildMarker());
  // Share only an isolated reward refresh. Leave the running worker in control.
  const reward=REWARD_FILE;
  if(priorName?.startsWith('riven-calculator-shell-'+CACHE_VERSION+'-')&&
    REVISIONS[reward]&&revisions[reward]&&REVISIONS[reward]!==revisions[reward]&&
    Object.keys(REVISIONS).length===Object.keys(revisions).length&&
    Object.keys(REVISIONS).every(k=>k===reward||REVISIONS[k]===revisions[k])){
    const before=await prior.match(APP_INDEX),after=await cache.match(APP_INDEX);
    if(before&&after&&comparablePage(await before.text())===comparablePage(await after.text())){
      // A busy controller can delay activation. Publish the complete table to
      // the current release separately, without modifying its immutable shell.
      const updated=await cache.match(rewardURL);
      if(updated){
        await (await caches.open(CATALOG_CACHE)).put(rewardURL,updated);
        for(const client of await self.clients.matchAll({type:'window',includeUncontrolled:true})){
          client.postMessage({type:'REWARDS_READY',version:self.CODEX_VERSION,build:BUILD_ID});
        }
      }
    }
  }
}

self.addEventListener('install',event=>{
  event.waitUntil(precacheCore().catch(async error=>{
    const cache=await caches.open(SHELL_CACHE);
    if(!await cache.match(MARKER))await caches.delete(SHELL_CACHE);
    throw error;
  }));
  // Keep an existing active session in place until the user accepts an update.
});
// A tab can still request lazy tools from its original release after another
// tab updates. Remember only client IDs present when a shell was retired.
const RETIRED=new URL('./__retired_clients__',self.registration.scope).href;
async function cleanShells(activating=false){
  const older=(await caches.keys()).filter(k=>k.startsWith('riven-calculator-shell-')&&k!==SHELL_CACHE);
  if(!older.length)return;
  const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const live=new Set(windows.filter(c=>isApp(new URL(c.url))).map(c=>c.id));
  await Promise.all(older.map(async name=>{
    const cache=await caches.open(name);
    const record=await cache.match(RETIRED);
    // During normal operation a cache without a retirement marker may be installing.
    if(!record&&!activating)return;
    if(record){
      if((await record.json()).some(id=>live.has(id)))return;
    }else if(live.size&&!name.startsWith('riven-calculator-shell-'+CACHE_VERSION+'-')&&await cache.match(MARKER)){
      await cache.put(RETIRED,new Response(JSON.stringify([...live])));
      return;
    }
    await caches.delete(name);
  }));
}
async function retiredAsset(request,clientId){
  const url=new URL(request.url),version=url.searchParams.get('v');
  // CSS image URLs have no version. Only an existing tab may reuse its retired artwork.
  const artwork=clientId&&!url.search&&/\.(png|webp)$/.test(url.pathname);
  if(!artwork&&(!version||version===self.CODEX_VERSION||!/^\d+(?:\.\d+)+$/.test(version)))return;
  const prefix='riven-calculator-shell-v'+(artwork?'':version+'-');
  for(const name of (await caches.keys()).reverse()){
    if(!name.startsWith(prefix))continue;
    const cache=await caches.open(name);
    const record=await cache.match(RETIRED);
    if(!record||(artwork&&!(await record.json()).includes(clientId)))continue;
    const hit=await cache.match(request);
    if(hit)return hit;
  }
}
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    await cleanShells(true).catch(()=>{});
    // When all tabs have closed, the new shell owns the current table.
    try{
      const catalogs=await caches.open(CATALOG_CACHE);
      for(const req of await catalogs.keys()){
        if(new URL(req.url).pathname===new URL(rewardURL).pathname)await catalogs.delete(req);
      }
    }catch{/* Online requests must still work without Cache Storage. */}
    await self.clients.claim();
  })());
});
self.addEventListener('message',event=>{
  if(event.data?.type==='CACHE_CATALOGS'){
    event.waitUntil(Promise.allSettled([cleanShells(),repairShell(),...catalogs.map(url=>catalogResponse(url,false,true))]));
  }
  if(event.data?.type==='SKIP_WAITING')self.skipWaiting();
  if(event.data?.type==='GET_VERSION')event.ports?.[0]?.postMessage({type:'RIVEN_SW_VERSION',version:CACHE_VERSION});
  if(event.data?.type==='CHECK_OFFLINE_READY'){
    event.waitUntil((async()=>{
      const cached=await (await caches.open(SHELL_CACHE)).match(APP_INDEX);
      event.source?.postMessage({type:'OFFLINE_READY',ready:!!cached});
    })());
  }
});

const latePushWords={
  "ko": "알림이 늦게 도착했습니다. 추적기를 열어 지금 가능한 임무를 확인하세요.",
  "tr": "Bir bildirim gecikti. Şu anda nelerin mevcut olduğunu görmek için takip ekranını açın.",
  "uk": "Сповіщення надійшло із запізненням. Відкрийте відстежувач, щоб переглянути, що доступно зараз.",
  "th": "การแจ้งเตือนมาถึงล่าช้า เปิดตัวติดตามเพื่อดูว่าตอนนี้มีอะไรบ้าง",
  "zh-Hant": "通知延遲送達。請開啟追蹤器查看目前可用的內容。",

  en:'An alert arrived late. Open the tracker to see what’s available now.',
  es:'Un aviso llegó tarde. Abre el rastreador para ver qué hay disponible ahora.',
  pt:'Um alerta chegou atrasado. Abra o rastreador para ver o que está disponível agora.',
  fr:'Une alerte est arrivée en retard. Ouvrez le suivi pour voir ce qui est disponible en ce moment.',
  ru:'Оповещение пришло с задержкой. Откройте трекер, чтобы узнать, что доступно сейчас.',
  de:'Eine Benachrichtigung kam verspätet an. Öffne den Tracker, um zu sehen, was jetzt verfügbar ist.',
  it:'Un avviso è arrivato in ritardo. Apri il tracker per vedere cosa è disponibile ora.',
  pl:'Powiadomienie dotarło z opóźnieniem. Otwórz tracker, aby zobaczyć, co jest teraz dostępne.',
  zh:'通知延迟送达。打开追踪器查看当前可用内容。',
  ja:'通知の到着が遅れました。現在利用できる内容はトラッカーで確認してください。',
  ar:'وصل تنبيه متأخرًا. افتح المتتبع لمعرفة ما هو متاح الآن.'
};
const pushText=(value,limit)=>value.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,' ').trim().slice(0,limit);
async function reportPush(receipt){
  // This is a local receipt, not analytics or proof that an OS banner appeared.
  // The Pages host checks the current owner before forwarding to its tool frame.
  let windows;
  try{windows=await self.clients.matchAll({type:'window',includeUncontrolled:true})}catch{return}
  for(const client of windows){
    try{
      if(client.frameType==='nested')continue;
      const url=new URL(client.url),guest=url.searchParams.has('guest');
      if(!isApp(url)||guest&&!receipt.guest||!guest&&url.searchParams.has('account')&&receipt.guest)continue;
      // Neutral URLs can be either mode; the host has the authoritative context.
      client.postMessage(receipt);
    }catch{/* A window may close between matching and posting. */}
  }
}
// Encrypted pushes contain display text and a built-in route, never an external URL.
self.addEventListener('push',event=>{
  let data;
  try{data=event.data?.json()}catch{return}
  if(!data||!ALERT_TOOLS.includes(data.tool)||
     typeof data.guest!=='boolean'||typeof data.title!=='string'||typeof data.body!=='string'||
     typeof data.tag!=='string'||data.tag.length>64||
     !/^((codex-[a-zA-Z0-9_-]{43})|(push-test-\d+))$/.test(data.tag)||
     !Number.isSafeInteger(data.end))return;
  const {tool,guest,tag,end}=data,receivedAt=Date.now(),late=end<=receivedAt;
  const lang=typeof data.lang==='string'&&Object.hasOwn(latePushWords,data.lang)?data.lang:'en';
  // Existing dispatchers still use the old prefix. Keep the localized mission title.
  const title=pushText(data.title.replace(/^Codex Calcs(?= · |$)/,'Unified Tools'),100)||'Unified Tools';
  const body=pushText(late?latePushWords[lang]:data.body,240);
  event.waitUntil((async()=>{
    // APNs requires a visible notification for every valid received push. TTL
    // limits delivery on the server; a late wake or clock skew must not be silent.
    let display='submitted';
    try{
      await self.registration.showNotification(title,{
        body,tag,data:{tool,guest},lang:lang==='zh'?'zh-Hans':lang,dir:lang==='ar'?'rtl':'ltr',
        silent:false,icon:new URL('icon-192.png',self.registration.scope).href
      });
    }catch{display='failed'}
    await reportPush({type:'CODEX_PUSH_RECEIPT',tool,guest,tag,end,receivedAt,display,late,title,body});
    if(display==='failed')throw Error('Notification display failed');
    // An unread indicator, not an accumulating count. Tests and late alerts don't mark unread.
    if(!late&&tag.startsWith('codex-'))try{await self.navigator?.setAppBadge?.()}catch{}
  })());
});

// Only allow click-through to a built-in tracker in this Pages application.
self.addEventListener('notificationclick',event=>{
  const {tool,guest}=event.notification.data||{};
  if(!ALERT_TOOLS.includes(tool)||typeof guest!=='boolean')return;
  event.notification.close();
  event.waitUntil((async()=>{
    try{await self.navigator?.clearAppBadge?.()}catch{}
    const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    for(const client of windows){
      if(client.frameType==='nested')continue;
      const url=new URL(client.url);
      // Neutral tool URLs can belong to either profile. Never focus the wrong
      // profile or replace a tab containing work in progress.
      const mode=url.searchParams.has('guest')?'guest':url.searchParams.has('account')?'account':null;
      if(isApp(url)&&!url.hash&&url.searchParams.get('tool')===tool&&mode===(guest?'guest':'account')){
        try{await client.focus();return}catch{}
      }
    }
    const url=new URL(self.registration.scope);
    url.searchParams.set(guest?'guest':'account','1');
    url.searchParams.set('tool',tool);
    await self.clients.openWindow(url.href);
  })());
});

// Verify cache hits before use. All repairs are constrained to the build manifest.
// Never replace an older tab's script with a different release served at the same path.
const repairs=new Map();
// Cache access is optional for a fetch. Installation and audits, in
// contrast, must never report success without a complete durable copy.
async function optionalCache(name){
  try{return await caches.open(name)}catch{return null}
}
async function verified(cache,url,key,hash=REVISIONS[key]){
  if(!cache)return;
  try{
    const hit=await cache.match(url);
    if(hit&&await matchesRevision(hit,key,hash))return hit;
  }catch{}
}
async function coreAsset(cache,url,key,hash=REVISIONS[key],requireStored=false){
  const saved=await verified(cache,url,key,hash);
  if(saved)return saved;
  if(!repairs.has(url)){
    const job=(async()=>{
      const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
      try{
        const res=await fetch(url,{cache:'reload',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});
        if(!await matchesRevision(res,key,hash))throw Error('Invalid shell asset');
        // An online request and an idle scan may share one transfer. Only
        // the online request can use the response if the cache write fails.
        if(!cache)return {res,stored:false};
        try{await cache.put(url,res.clone())}catch{return {res,stored:false}}
        return {res,stored:true};
      }finally{clearTimeout(timer)}
    })().finally(()=>repairs.delete(url));
    repairs.set(url,job);
  }
  const {res,stored}=await repairs.get(url);
  if(requireStored&&!stored)throw Error('Shell asset not cached');
  return res.clone();
}
function buildMarker(auditedAt){
  const headers={'X-Codex-Index-Hash':INDEX_HASH};
  if(auditedAt){
    headers['X-Codex-Audit-Build']=BUILD_ID;
    headers['X-Codex-Audited-At']=String(auditedAt);
  }
  return new Response(JSON.stringify(REVISIONS),{headers});
}
async function recentlyAudited(cache,files){
  try{
    const marker=await cache.match(MARKER);
    if(!marker?.ok||marker.headers.get('X-Codex-Index-Hash')!==INDEX_HASH||
       marker.headers.get('X-Codex-Audit-Build')!==BUILD_ID)return false;
    const time=Number(marker.headers.get('X-Codex-Audited-At')),age=Date.now()-time;
    if(!Number.isSafeInteger(time)||time<=0||age<0||age>=6*3600000||await marker.text()!==JSON.stringify(REVISIONS))return false;
    // A browser may evict individual entries. Check names only. Every file
    // is still verified against its digest before it can be served.
    const stored=new Set((await cache.keys()).map(request=>request.url));
    return files.every(([url])=>stored.has(url));
  }catch{return false}
}
let audit;
function repairShell(){
  if(audit)return audit;
  audit=(async()=>{
    const cache=await caches.open(SHELL_CACHE),files=[...shellFiles,[APP_INDEX,null,INDEX_HASH]];
    if(await recentlyAudited(cache,files))return;
    let complete=true;
    // Idle coverage for lazy tools. Bound memory usage on phones.
    async function scan(){
      while(files.length){
        const [url,key,hash]=files.pop();
        try{await coreAsset(cache,url,key,hash,true)}catch{complete=false}
      }
    }
    await Promise.all([scan(),scan(),scan()]);
    if(complete&&await verified(cache,APP_INDEX,null,INDEX_HASH)){
      await cache.put(MARKER,buildMarker(Date.now())).catch(()=>{});
    }
  })().finally(()=>{audit=null});
  return audit;
}
// A complete release can serve a normal reload (no-cache) as well as a
// return visit. updates.js revalidates the public version in the background.
// Keep forced reloads and explicit acceptance of a missing update online.
async function completePage(cache,version){
  const marker=await cache.match(MARKER),hash=marker?.headers.get('X-Codex-Index-Hash');
  if(!/^[a-f0-9]{24}$/.test(hash||''))return;
  const page=await verified(cache,APP_INDEX,null,hash);
  if(page&&await shellVersion(page)===version)return page;
}
// A waiting worker writes its marker only after every asset is verified. A new
// tab may use that completed release, while existing tabs keep their own code.
async function newestPage(accepted){
  const candidates=(await caches.keys()).map(name=>({name,version:/^riven-calculator-shell-v(\d+(?:\.\d+)+)-/.exec(name)?.[1]}))
    .filter(({version})=>version&&version.localeCompare(self.CODEX_VERSION,'en',{numeric:true})>0&&(!accepted||version===accepted))
    .reverse().sort((a,b)=>b.version.localeCompare(a.version,'en',{numeric:true}));
  for(const {name,version} of candidates){
    const cache=await caches.open(name);
    if(await cache.match(RETIRED))continue;
    const page=await completePage(cache,version);
    if(page)return page;
  }
}
// A signed-in wrapper pins its opaque frame to the same verified release.
// Activation may change the controller between the wrapper and frame requests.
async function pinnedFrame(version){
  if(!/^\d+(?:\.\d+)+$/.test(version||''))return;
  const prefix='riven-calculator-shell-v'+version+'-';
  for(const name of (await caches.keys()).reverse()){
    if(!name.startsWith(prefix))continue;
    const page=await completePage(await caches.open(name),version);
    if(page)return page;
  }
}
async function servePage(request){
  const cache=await optionalCache(SHELL_CACHE);
  const active=await verified(cache,APP_INDEX,null,INDEX_HASH);
  const params=new URL(request.url).searchParams,accepted=params.get('_codex_update');
  const frameVersion=request.destination==='iframe'?params.get('_codex_frame'):null;
  if(frameVersion&&frameVersion!==self.CODEX_VERSION){
    const pinned=await pinnedFrame(frameVersion).catch(()=>null);
    if(pinned)return pinned;
  }
  if(active&&(request.destination==='iframe'||accepted===self.CODEX_VERSION))return active;
  if(request.destination!=='iframe'&&(accepted||request.cache!=='reload')){
    const newest=await newestPage(accepted).catch(()=>null);
    if(newest)return newest;
    if(active&&!accepted)return active;
  }
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),3500);
  try{
    const result=await fetch(APP_INDEX,{cache:'no-cache',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});
    // A valid newer page can load while its worker waits for activation.
    const version=await shellVersion(result);
    if(!version)throw new Error('Navigation unavailable');
    if(version.localeCompare(self.CODEX_VERSION,'en',{numeric:true})<=0){
      // Unversioned catalog refreshes can republish HTML under the same URL.
      if(active)return active;
      if(version!==self.CODEX_VERSION)throw Error('Invalid cached release');
      const page=await exactPage(result,controller.signal);
      try{await cache?.put(APP_INDEX,page.clone())}catch{}
      // Repair the active release even when this request belongs to another
      // wrapper, but never deliver a mismatched network response to its frame.
      if(frameVersion&&version!==frameVersion)throw Error('Frame release unavailable');
      return page;
    }
    if(frameVersion&&version!==frameVersion)throw Error('Frame release unavailable');
    return result;
  }catch(error){
    return active||new Response('Offline copy not ready. Reconnect and open the calculator once.',{
      status:503,headers:{'Content-Type':'text/plain;charset=utf-8'}
    });
  }finally{clearTimeout(timer);}
}
async function serveRewards(){
  try{
    const ready=await (await caches.open(CATALOG_CACHE)).match(rewardURL);
    if(ready)return ready;
  }catch{}
  return serveShellAsset(new Request(rewardURL));
}
// A new launch can already be using the published HTML while existing tabs
// still own the old worker. The installer writes its manifest last. Read only
// exact verified entries from that completed release, never a partial install.
async function stagedAsset(request){
  const url=new URL(request.url);
  const version=url.searchParams.get('v');
  if(!version||!/^\d+(?:\.\d+)+$/.test(version)||version.localeCompare(self.CODEX_VERSION,'en',{numeric:true})<=0)return;
  const path=url.href.slice(self.registration.scope.length).split('?')[0];
  const prefix='riven-calculator-shell-v'+version+'-';
  for(const name of (await caches.keys()).reverse()){
    if(!name.startsWith(prefix))continue;
    const cache=await caches.open(name),marker=await cache.match(MARKER);
    if(!marker||await cache.match(RETIRED))continue;
    const revisions=await marker.json();
    if(revisions&&Object.hasOwn(revisions,path))return verified(cache,url.href,path,revisions[path]);
  }
}
async function serveShellAsset(request,clientId){
  let url=request.url||request;
  // The standalone recovery page shares the two versioned validation tables
  // with the calculators, including when the player has only visited the hub.
  if(['data/riven-stats-and-weapons.js','data/weekly.js'].some(name=>url===self.registration.scope+name))
    url+='?v='+self.CODEX_VERSION;
  if(shellFiles.has(url)){
    const cache=await optionalCache(SHELL_CACHE);
    try{return await coreAsset(cache,url,shellFiles.get(url))}catch{return Response.error()}
  }
  const staged=await stagedAsset(request).catch(()=>null);
  if(staged)return staged;
  const cached=await retiredAsset(request,clientId).catch(()=>null);
  if(cached)return cached;
  // Unlisted query strings may belong to a newer release. Never pin them here.
  try{return await fetch(request)}catch{return Response.error()}
}
// One shared transfer per catalog, whether requested by a tool or idle warm-up.
const catalogs=['drops','loadouts'].map(name=>new URL('./data/'+name+'.json',self.registration.scope).href);
const catalogRequests=new Map();
async function catalogResponse(url,force=false,background=false){
  const cache=await optionalCache(CATALOG_CACHE);
  let saved=await cache?.match(url).catch(()=>null);
  if(saved)try{
    const digest=saved.headers.get('X-Codex-Hash');
    if(digest){
      if(!await matchesRevision(saved,null,digest))saved=null;
    }else validateCatalog(url,await saved.clone().json());
  }catch{saved=null}
  const age=Date.now()-Number(saved?.headers.get('X-Codex-Cached-At'));
  if(!force&&saved&&age>=0&&age<86400000)return saved;
  if(!catalogRequests.has(url)){
    const task=updateCatalog(url,cache,background).finally(()=>catalogRequests.delete(url));
    catalogRequests.set(url,task);
  }
  try{return (await catalogRequests.get(url)).clone()}
  catch{
    if(!saved)return Response.error();
    const headers=new Headers(saved.headers);
    headers.set('X-Codex-Stale','1');
    return new Response(saved.body,{headers});
  }
}
function validateCatalog(url,data){
  if(url.endsWith('/drops.json'))globalThis.codexCatalog.drops(data);
  else globalThis.codexCatalog.loadouts(data);
}
async function updateCatalog(url,cache,background){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),15000);
  try{
    const response=await fetch(url,{cache:'no-cache',priority:background?'low':'auto',signal:controller.signal});
    if(!response.ok)throw Error('Catalog unavailable');
    const bytes=await response.arrayBuffer();
    const data=JSON.parse(new TextDecoder().decode(bytes));
    validateCatalog(url,data);
    const digest=await crypto.subtle.digest('SHA-256',bytes);
    const hash=Array.from(new Uint8Array(digest,0,12),b=>b.toString(16).padStart(2,'0')).join('');
    const result=new Response(bytes,{headers:{'Content-Type':'application/json','X-Codex-Cached-At':String(Date.now()),'X-Codex-Hash':hash}});
    if(cache)try{
      await cache.put(url,result.clone());
      if(url.endsWith('/drops.json'))await caches.delete('codex-drop-database-v2');
    }catch{/* Storage quota must not block online use. */}
    return result;
  }finally{clearTimeout(timer)}
}
async function serveGoogleFont(request){
  const cache=await optionalCache(FONT_CACHE);
  const cached=await cache?.match(request).catch(()=>null);
  if(cached)return cached;
  try{
    const response=await fetch(request);
    if(response.ok||response.type==='opaque'){
      try{await cache?.put(request,response.clone());}catch(e){}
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
  // The counter keeps its own validated offline copy. Don't pin it to this release.
  if(['visits','site-summary'].some(name=>url.pathname===new URL('./data/'+name+'.json',self.registration.scope).pathname))return;
  if(url.href===rewardURL||url.href.startsWith(rewardURL+'&catalog=')){
    event.respondWith(serveRewards());return;
  }
  if(catalogs.includes(url.href)){
    // Browsers can set reload on their own. Only the tool's Check for updates
    // action opts out of the validated daily cache.
    event.respondWith(catalogResponse(url.href,req.headers?.get('X-Codex-Refresh')==='1'));
    return;
  }
  if(url.searchParams.has('_release_check'))return;
  if(req.mode==='navigate'){
    if(isApp(url))event.respondWith(servePage(req));
    else if(['privacy.html','terms.html'].some(file=>url.href===new URL(file,self.registration.scope).href))
      event.respondWith(serveShellAsset(req,event.clientId));
  }
  else event.respondWith(serveShellAsset(req,event.clientId));
});
