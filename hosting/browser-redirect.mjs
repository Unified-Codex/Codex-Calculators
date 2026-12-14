// Chromium fixture for the original Pages path. No public navigation, live
// subscriptions or account calls. Only the local fixture serves the old app.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {functionalViewports} from '../scripts/browser/widescreen.mjs';
import {waitForCheck} from '../scripts/browser/wait.mjs';

const repo=fileURLToPath(new URL('../',import.meta.url));
const previous=path.resolve(process.env.CODEX_PREVIOUS_DIR||path.join(repo,'dist'));
const relay=path.join(repo,'redirect-dist');
const release=fs.readFileSync(path.join(relay,'version.js'),'utf8').match(/CODEX_VERSION\s*=\s*"([\d.]+)"/)[1];
const prefix='/Codex-Calculators/',target='https://unified-tools.com/';
const api='https://codex-alerts.unified-codex.workers.dev/v1';
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json',
  '.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'};
let dir=relay;
const server=http.createServer((req,res)=>{
  const {pathname}=new URL(req.url,'http://localhost');
  if(!pathname.startsWith(prefix))return res.writeHead(404).end();
  const name=pathname.slice(prefix.length)||'index.html';
  if(name==='fixture.html'&&dir===previous)
    return res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><title>Open tab</title>');
  let file=path.resolve(dir,name),status=200;
  if(!file.startsWith(dir+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile()){
    if(dir===previous)return res.writeHead(404).end();
    file=path.join(relay,'404.html');status=404;
  }
  res.writeHead(status,{'Cache-Control':'no-store','Content-Type':mime[path.extname(file)]||'application/octet-stream'});
  // Only this utility is bound to the old origin. Keep the redirect
  // markup and its inline script hash byte-for-byte unchanged.
  const bytes=fs.readFileSync(file);
  res.end(name==='stop-alerts.html'?bytes.toString().replace(
    'data-old-site="https://unified-codex.github.io/Codex-Calculators/"','data-old-site="'+base+'"'):bytes);
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const origin='http://127.0.0.1:'+server.address().port,base=origin+prefix;
const setup='eyJ3IjowLCJjIjowLCJuYW1lIjoieHg+Iiwic2VsIjpbLTEsLTFdfQ==';
const saved={'riven-calculator-saved-setups-v1':JSON.stringify([{name:'Local R4',w:0,c:0,rank:4}]),
  'codex-timezone-preference-v1':'Asia/Tokyo'};
const device={owner:'guest',enabled:['arbitrations'],token:'x'.repeat(43),endpoint:'https://web.push.apple.com/synthetic-only'};
const enrolled={...saved,'codex-desktop-v1-guest-arbitrations':'1','codex-mission-push-v1':JSON.stringify(device)};
const snapshot=page=>page.evaluate(()=>({...localStorage}));

async function oldInstall(page){
  // Use a plain in-scope tab to isolate the real previous worker install
  // from app startup, provider traffic and catalog refreshes.
  dir=previous;
  await page.goto(base+'fixture.html');
  await page.evaluate(async state=>{
    for(const [key,value] of Object.entries(state))localStorage.setItem(key,value);
    await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'});
  },enrolled);
  await page.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated',null,{timeout:30000});
  assert(await page.evaluate(async()=>!!await caches.match(new URL('./index.html',location.href))),
    'The original offline calculator must be installed first');
  dir=relay;
  await page.evaluate(async()=>{
    window.originalWorker=navigator.serviceWorker.controller;
    await (await navigator.serviceWorker.ready).update();
  });
  await waitForCheck(page,'Retirement worker did not take over',async version=>{
    const worker=navigator.serviceWorker.controller;
    if(worker?.state!=='activated'||worker===window.originalWorker)return 'original controller';
    const channel=new MessageChannel();
    const result=new Promise(resolve=>{channel.port1.onmessage=e=>resolve(e.data)});
    worker.postMessage({type:'GET_VERSION'},[channel.port2]);
    const reply=await result;
    return reply?.type==='RIVEN_SW_VERSION'&&reply.version==='v'+version;
  },{arg:release,timeout:20000});
  assert.equal(page.url(),base+'fixture.html','Retirement navigated an open tab');
  assert.deepEqual(await snapshot(page),enrolled);
}

async function verify(browser,viewport,installed){
  const context=await browser.newContext({viewport,screen:viewport,hasTouch:viewport.width===393,locale:'en-US'});
  const errors=[],stops=[];
  try{
    const page=await context.newPage();
    page.setDefaultTimeout(10000);
    page.on('pageerror',e=>errors.push(e.message));
    if(installed)await oldInstall(page);
    await context.route(target+'**',route=>{
      const request=route.request();
      if(request.headers().referer||request.method()!=='GET'||!request.isNavigationRequest())errors.push('unexpected destination request');
      return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Arrived</title>'});
    });
    await context.route(api,route=>{
      const req=route.request(),headers={'access-control-allow-origin':origin,'access-control-allow-methods':'POST',
        'access-control-allow-headers':'content-type'};
      if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
      if(req.method()!=='POST'||req.headers().referer)errors.push('unexpected alert service request');
      stops.push(req.postDataJSON());
      if(viewport.width===3840&&stops.length===1)return route.fulfill({status:503,headers,json:{ok:false}});
      return route.fulfill({headers,json:{ok:true}});
    });
    for(const [from,to] of [
      ['?tool=weekly&guest=1&code=discard#finish=discard','?tool=weekly&guest=1'],
      ['?tool=riven&state=discard#setup='+setup+'&access_token=discard','?tool=riven#setup='+encodeURIComponent(setup)],
      ['account.html?tool=arbitrations&code=discard#finish=discard','?account=1&tool=arbitrations'],
      ['?account=1&tool=fissures&_codex_update='+release,'?tool=fissures&account=1'],
      ['index.html?tool=drops','index.html?tool=drops'],
      ['privacy.html?code=discard','privacy.html'],['terms.html','terms.html'],
      ['move.html?next=discard#finish=discard',''],
      ['outdated-link?tool=bounties#access_token=discard','?tool=bounties'],
      ['?tool=%2F%2Funtrusted.invalid&next=discard#setup=bad%20value',''],
      ['','']
    ]){
      await page.goto(base+from,{waitUntil:'commit'});
      await page.waitForURL(target+to);
      assert.equal(page.url(),target+to);
      assert.equal(await page.title(),'Arrived');
      assert.deepEqual(await snapshot(page),{},'The redirect must not copy device or guest data');
    }
    await page.goto(base+'stop-alerts.html');
    assert.equal(page.url(),base+'stop-alerts.html');
    assert.deepEqual(stops,[],'Visiting the old site must not stop notifications');
    assert.deepEqual(await snapshot(page),installed?enrolled:{});
    if(installed){
      await page.evaluate(endpoint=>{
        window.stoppedCount=0;
        const sub={endpoint,unsubscribe:async()=>{window.stoppedCount++;return true}};
        const pushManager={getSubscription:async()=>window.stoppedCount?null:sub};
        Object.defineProperty(ServiceWorkerRegistration.prototype,'pushManager',{configurable:true,value:pushManager});
      },device.endpoint);
      await page.click('#legacy-stop');
      const expected={op:'off',token:device.token,endpoint:device.endpoint};
      if(viewport.width===3840){
        await page.locator('#legacy-status[data-state="failed"]').waitFor();
        assert.deepEqual(stops,[expected]);
        assert.equal(JSON.parse((await snapshot(page))['codex-mission-push-v1']).pending,true);
        await page.click('#legacy-stop');
      }
      await page.locator('#legacy-status[data-state="stopped"]').waitFor();
      assert.deepEqual(stops,viewport.width===3840?[expected,expected]:[expected]);
      assert.equal(await page.evaluate(()=>window.stoppedCount),1);
      assert.deepEqual(await snapshot(page),saved,'Opting out must leave other saved data intact');
    }else{
      await page.locator('#legacy-status[data-state="none"]').waitFor({state:'attached'});
      assert(await page.locator('#legacy-stop').isHidden());
    }
    assert.deepEqual(errors,[]);
    console.log(viewport.width,installed?'Installed worker retired, opt-out and local data checks passed.':'Fresh browser.',
      'Public links and filtered redirects passed.');
  }finally{await context.close()}
}

let browser;
try{
  browser=await chromium.launch({args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  await verify(browser,functionalViewports.find(v=>v.width===393),false);
  for(const viewport of functionalViewports)await verify(browser,viewport,true);
}finally{
  await browser?.close();
  server.closeAllConnections();server.close();
}
