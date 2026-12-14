// Replace the old cache-first worker at its existing URL and scope. Keep
// open tabs, browser saves, pending sync operations and subscriptions intact.
// Only registrations that already exist need this worker.
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('message',event=>{
  if(event.data?.type==='GET_VERSION')event.ports?.[0]?.postMessage({type:'RIVEN_SW_VERSION',version:CACHE_VERSION});
  if(event.data?.type==='SKIP_WAITING')event.waitUntil(self.skipWaiting());
});
function isApp(url){
  const scope=self.registration.scope;
  return [scope,scope+'index.html'].includes(url.origin+url.pathname);
}
// Revalidate the original HTML even if the browser still has a fresh HTTP
// cache entry for an older release. Never answer navigations from Cache Storage.
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.mode==='navigate'&&req.method==='GET'&&req.url.startsWith(self.registration.scope))
    event.respondWith(fetch(req,{cache:'no-cache'}));
});
// openWindow works through this origin's relay, without reusing or navigating
// a suspended calculator tab that could still have uncommitted changes.
self.addEventListener('notificationclick',event=>{
  const {tool,guest}=event.notification.data||{};
  if(!ALERT_TOOLS.includes(tool)||typeof guest!=='boolean')return;
  event.notification.close();
  event.waitUntil((async()=>{
    try{await self.navigator?.clearAppBadge?.()}catch{}
    const url=new URL(self.registration.scope);
    url.searchParams.set(guest?'guest':'account','1');
    url.searchParams.set('tool',tool);
    await self.clients.openWindow(url.href);
  })());
});
