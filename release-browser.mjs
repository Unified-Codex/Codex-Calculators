// QA only. Read public static files. A fresh, nonpersistent Chromium context
// handles each run. No real identity, account API, analytics, feed or push traffic.
import assert from 'node:assert/strict';
import {checkToolIcons} from './scripts/browser/icons.mjs';
import {chromium} from 'playwright';

const pages='https://unified-codex.github.io/Codex-Calculators/';
const root='https://unified-tools.com/';
const www='https://www.unified-tools.com/';
const bases=[pages,root];
const viewports=[{width:393,height:900},{width:1440,height:900},{width:3840,height:2160}];
const name='QA R4';
const setup=Buffer.from(JSON.stringify({rank:4,w:0,weaponCategory:'Rifle',c:3,d:1,
  sel:[11,8,10,30],weaponName:'Soma Prime'})).toString('base64url');
const fragment='#setup='+setup;
const browser=await chromium.launch({args:[
  '--disable-background-networking',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE unified-codex.github.io, EXCLUDE unified-tools.com, EXCLUDE www.unified-tools.com'
]});
const failures=[];
for(const host of [root,pages]){
 let match=false;
 for(let i=0;i<20&&!match;i++){
   const version=await (await fetch(host+'version.js?check='+process.env.GITHUB_RUN_ID+'-'+i,{redirect:'error',signal:AbortSignal.timeout(15000)})).text();
   console.log(host,version.match(/CODEX_VERSION\s*=\s*"[\d.]+"/)?.[0]);
   match=version.includes('CODEX_VERSION = "10.1.4"');
   if(!match)await new Promise(r=>setTimeout(r,7500));
 }
 assert(match,'version at '+host);
}
const timer=setTimeout(()=>{console.error('Public QA exceeded six minutes');process.exit(1)},360000);

function staticURL(url){
  if(url.origin===new URL(www).origin)return ['/Codex-Calculators/','/account.html'].includes(url.pathname);
  const base=bases.find(b=>url.href.startsWith(b));
  if(!base)return false;
  const file=url.pathname.slice(new URL(base).pathname.length);
  return !file||/^[\w./-]+\.(?:html|js|css|json|webmanifest|ico|png|webp|svg|woff2?)$/.test(file);
}
async function profile(viewport,offline=false){
  const ctx=await browser.newContext({viewport,screen:viewport,locale:'en-US',
    hasTouch:viewport.width===393,reducedMotion:'reduce',serviceWorkers:offline?'allow':'block'});
  ctx.setDefaultTimeout(12000);
  ctx.setDefaultNavigationTimeout(20000);
  if(!offline)await ctx.route('**/*',route=>{
    const r=route.request();
    if(r.method()==='GET'&&staticURL(new URL(r.url())))return route.continue();
    return route.abort('blockedbyclient');
  });
  await ctx.routeWebSocket(/.*/,socket=>socket.close());
  await ctx.addInitScript(()=>{
    // The live picker uses POST even for its signed-out bootstrap. Supply
    // those two responses locally. Never send a request to an account Worker.
    const fetchPublic=window.fetch.bind(window);
    window.fetch=async(input,init)=>{
      const url=new URL(input.url||input,location.href);
      if(url.origin==='https://codex-accounts.unified-codex.workers.dev'){
        if(url.pathname==='/api/load'){
          if(location.search==='?account=1&tool=home')return Response.json({owner:'a'.repeat(43),binding:'b'.repeat(43),revision:'fixture',prefs:{'codex-dashboard-intro-v1':'seen','rc-pal':'wally'}});
          return Response.json({},{status:401});
        }
        if(url.pathname==='/api/options')return Response.json({providers:['google','discord']});
      }
      if(url.origin===location.origin&&(init?.method||input.method||'GET')==='GET')return fetchPublic(input,init);
      throw new TypeError('Blocked in public QA');
    };
  });
  return ctx;
}
async function go(page,url){
  const response=await page.goto(url,{waitUntil:'domcontentloaded'});
  assert(response?.ok(),'Unexpected HTTP '+response?.status()+' at '+new URL(url).pathname);
  return response;
}
async function welcome(page){
  for(const button of ['#shareWelcomeClose','#accountTipClose']){
    if(await page.locator(button).isVisible())await page.click(button);
  }
}
async function riven(page){
  await page.waitForFunction(()=>document.querySelector('#rivenRank')?.value==='4'
    &&document.querySelector('#wn')?.value==='Soma Prime');
  assert.equal(await page.title(),page.url().startsWith(root)?'Unified Tools':'Riven Stat Range Calculator');
  assert.equal(new URL(page.url()).hash,fragment);
}
async function focusFire(page,app,viewport){
  await app.locator('#ddSearch').waitFor();
  assert.equal(await app.locator('#ddCategories, #dropsApp .dd-chips, #dropsApp .dd-chip, #dropsApp [data-category]').count(),0);
  const panel=app.locator('#dropsApp .dd-search-panel');
  assert.deepEqual(await panel.locator('select').evaluateAll(nodes=>nodes.map(n=>n.id)),['ddScope','ddSort','ddMinimum']);
  assert(await panel.evaluate(n=>n.scrollWidth<=n.clientWidth+1),'Search controls must fit within the panel');
  console.log('PASS',viewport.width,'category row removed, search scope, sorting and minimum chance retained');

  await app.locator('#ddSearch').fill('Focus Fire');
  const card=app.locator('#ddResults .dd-entry').filter({hasText:'Alliance Clotholyst'}).filter({hasText:'Focus Fire'});
  await card.waitFor();
  const button=card.locator('button.dd-rate');
  assert.equal(await button.locator('strong').textContent(),'0.0162%');
  if(viewport.width===393&&await page.evaluate(()=>navigator.maxTouchPoints>0))await button.tap();
  else await button.click();
  const popup=app.locator('#ddChance');
  await popup.waitFor();
  assert.equal(await popup.locator('#ddChanceNote').textContent(),'');
  assert(await popup.locator('#ddChanceNote').isHidden());
  assert.deepEqual(await popup.locator('.dd-odds-factor').allTextContents(),['2×','2×','4×']);
  assert.deepEqual(await popup.locator('#ddChanceMath strong').allTextContents(),['3.00%','0.54%','0.0162%']);
  assert.deepEqual(await popup.locator('.dd-odds-percent').allTextContents(),['0.0162%','0.0324%','0.0324%','0.0648%']);
  assert.deepEqual((await popup.locator('.dd-odds-ratio').allTextContents()).map(s=>s.replace(/\s+/g,' ')),['6,173','3,086','3,086','1,543'].map(n=>'≈ 1 in '+n+' kills'));
  assert(await popup.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().right<=innerWidth+1));
  await page.keyboard.press('Escape');
  await popup.waitFor({state:'hidden'});
  await app.locator('#ddResults button.dd-rate:focus').waitFor();
  assert.equal(await button.locator('strong').textContent(),'0.0162%');
  console.log('PASS',viewport.width,'real Focus Fire default, individual boosts and 4x combined on '+page.url().split('?')[0]);
}
async function publicBrand(){
 const read=(url,headers={})=>fetch(url,{headers:{'User-Agent':'Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)',...headers},redirect:'error',signal:AbortSignal.timeout(20000)});
 const checks=[];
 for(const url of [root,root+'?tool=weekly',root+'?v=10.1.4',www,pages]){
  const res=await read(url);
  const html=await res.text();
  const meta=(key)=>html.match(new RegExp('<meta (?:property|name)="'+key+'" content="([^"]*)"','i'))?.[1];
  console.log('Preview',url,res.status,meta('og:title'),meta('og:url'),meta('og:image'),'body bytes',Buffer.byteLength(html),'cache',res.headers.get('cache-control'));
  checks.push(()=>{assert.equal(res.status,200);assert.equal(meta('og:title'),'Unified Tools',url);assert.equal(meta('twitter:title'),'Unified Tools',url);assert.equal(meta('og:url'),root,url);assert.equal(meta('og:image'),root+'icon-512.png',url);assert(meta('og:description')?.includes('relic odds'));});
  if(url===root){
   checks.push(()=>{assert.equal(meta('apple-mobile-web-app-title'),'Unified Tools');assert.equal(meta('riven-version'),'10.1.4');});
   if(res.headers.has('etag')){
    const r=await read(url,{'If-None-Match':res.headers.get('etag')});
    console.log('Conditional root response',r.status);
    if(r.status!==304)assert.equal(await r.text(),html);
   }
  }
 }
 const m=await (await read(root+'manifest.json')).json();
 console.log('Installed names',m.name,m.short_name);
 assert.equal(m.name,'Unified Tools');assert.equal(m.short_name,'Unified Tools');
 const photo=await read(root+'icon-512.png'),bytes=Buffer.from(await photo.arrayBuffer());
 console.log('Icon',photo.status,photo.headers.get('content-type'),bytes.length,bytes.readUInt32BE(16),bytes.readUInt32BE(20));
 assert.equal(photo.status,200);assert.match(photo.headers.get('content-type'),/image\/png/i);
 assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[512,512]);
 for(const test of checks)test();
}
async function site(page,base,viewport){
  await go(page,base+'?tool=home');

  await page.waitForFunction(()=>document.querySelector('#versionBtn span')?.textContent==='v10.1.4');
  await welcome(page);
  assert.equal(await page.getAttribute('meta[name=riven-version]','content'),'10.1.4');
  assert.equal(await page.locator('#versionBtn span').first().textContent(),'v10.1.4');
  assert.equal(await page.locator('[data-open-calculator]').count(),17);
  assert.deepEqual(await page.evaluate(()=>[innerWidth,innerHeight,screen.width,screen.height]),
    [viewport.width,viewport.height,viewport.width,viewport.height]);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  await checkToolIcons(page);
  await page.click('#versionBtn');
  assert.equal(await page.locator('#moveToUnified, a[href*="move.html"]').count(),0);
  assert.match(await page.locator('#patchNotesList h3').first().innerText(),/10\.1\.0/);
  await page.click('#olderNotesToggle');
  const launch=page.locator('#olderPatchNotes .launch.major').first();
  await launch.waitFor();
  assert.equal(await launch.locator('.patch-level').textContent(),'Major');
  assert.match(await launch.locator('h3').textContent(),/10\.0\.0/);
  assert.equal(await launch.locator('.launch-url').getAttribute('href'),root);
  assert.doesNotMatch(await page.locator('#versionPopup').textContent(),/guest saves|restore guest|guest transfer/i);
  await page.click('#versionClose');
  assert.equal(await page.title(),'Unified Tools');
  await go(page,base+'?account=1&tool=weekly');
  for(const p of ['google','discord']){
    await page.locator('#'+p).waitFor();
    assert.match(await page.innerText('#'+p),new RegExp(p,'i'));
  }
  await go(page,base+'?tool=drops');
  await welcome(page);
  await focusFire(page,page,viewport);
  if(base===root)assert.equal(await page.title(),'Unified Tools');
  await go(page,base+'?tool=arbitrations');
  await page.locator('#arbFavorite').waitFor();
  await welcome(page);
  const panel=page.locator('[data-push="arbitrations"]');
  await panel.locator(':scope > summary').waitFor();
  assert.doesNotMatch(await panel.textContent(),/Using both sites|Stop alerts here/i);
  assert.equal(await panel.locator('[data-retire-alerts]').count(),0);
  assert.equal(await panel.locator('[data-push-quiet],input[type=time]').count(),0);
  await go(page,base+'?from=guide'+fragment);
  await riven(page);
  await welcome(page);
  await page.click('#rivenApp [data-calc-back]');
  await page.locator('#calculatorHome').waitFor();
  assert.equal(page.url(),base+'?from=guide');
}
async function signedInFeedback(p,f,viewport){
    const ctx=p.context(),initial=p.url();
    const button=f.locator('#feedbackOpen');
    const links=f.locator('#calculatorHome .codex-policies a');
    await links.first().waitFor();
    assert.deepEqual(await links.allTextContents(),['Privacy Policy','Terms of Service']);
    for(const [i,path] of [[0,'privacy.html'],[1,'terms.html']]){
      const [policy]=await Promise.all([ctx.waitForEvent('page'),links.nth(i).click()]);
      await policy.waitForLoadState('domcontentloaded');
      assert.equal(policy.url(),root+path);
      assert(await policy.evaluate(()=>!window.opener&&!document.referrer));
      assert((await policy.innerText('body')).length>380);
      await policy.close();
    }
    assert.equal(ctx.pages().length,1);
    const captures=[];
    await ctx.route('https://challenges.cloudflare.com/**',r=>r.fulfill({contentType:'application/javascript',body:"window.turnstile={render(el,opts){el.dataset.test='mounted';window.testVerify=()=>opts.callback('simulated');return 1},reset(){},remove(){}}"}));
    await ctx.route('https://codex-tools-feedback.unified-codex.workers.dev/**',r=>{captures.push(r.request().method());return r.abort()});
    await button.click();
    await p.locator('#feedbackMessage:focus').waitFor();
    await p.locator('#feedbackTurnstile[data-test="mounted"]').waitFor({state:'attached'});
    assert.equal(ctx.pages().length,1);
    assert.equal(p.url(),initial);
    await p.keyboard.press('Escape');
    await f.locator('#feedbackOpen:focus').waitFor();
    await button.press('Enter');
    await p.locator('#feedbackMessage:focus').waitFor();
    await p.locator('#feedbackClose').click();
    await f.locator('#feedbackOpen:focus').waitFor();
    assert.equal(ctx.pages().length,1);
    assert.equal(p.url(),initial);
    assert.deepEqual(captures,[]);
    assert(await p.locator('#logout').isVisible());
    console.log('PASS',viewport.width,'policy pages opened, signed-in feedback opened in place with click and keyboard, mock verification, no submissions');
}
async function icons(viewport,base){
  const ctx=await profile(viewport);
  try{
    const p=await ctx.newPage();
    await go(p,base+'?account=1&tool=home');
    const f=p.frameLocator('#surface iframe');
    await f.locator('.choice-icon-mask').first().waitFor();
    assert.equal(await f.locator('html').evaluate(()=>self.origin),'null');
    if(base===root)assert.equal(await p.title(),'Unified Tools');
    assert.equal((await p.locator('#bar strong').first().textContent()).trim(),'Unified Tools');
    await checkToolIcons(p,f);
    await signedInFeedback(p,f,viewport);
    await f.locator('[data-open-calculator="drops"]').click();
    await focusFire(p,f,viewport);
    await f.locator('#dropsApp [data-calc-back]').click();
    await f.locator('#calculatorHome').waitFor();
    await p.emulateMedia({forcedColors:'active'});
    await checkToolIcons(p,f);
  }finally{await ctx.close()}
}
async function enrollment(viewport,scope){
 const {width}=viewport,account=true,site=root;
 const ctx=await browser.newContext({viewport,screen:viewport,locale:'en-US',reducedMotion:'reduce'});
 ctx.setDefaultTimeout(15000);
 await ctx.route('**/*',route=>{
   const r=route.request();
   return r.method()==='GET'&&staticURL(new URL(r.url()))?route.continue():route.abort('blockedbyclient');
 });
 await ctx.routeWebSocket(/.*/,socket=>socket.close());
 await ctx.addInitScript(()=>{
  const orig=fetch;
  if(top!==window)return;
  for(const key of ['codex-account-tip-v1','codex-dashboard-intro-v1','riven-calculator-share-prompt-seen-v1'])localStorage.setItem(key,'seen');
  const sub={endpoint:'https://web.push.apple.com/synthetic-only',toJSON:()=>({keys:{auth:'fixture',p256dh:'fixture'}})};
  window.Notification=class {static permission='default';static requestPermission(){return new Promise(done=>window.reply=choice=>done(this.permission=choice))}};
  window.PushManager=class{};
  navigator.serviceWorker.getRegistration=async()=>({active:{},pushManager:{getSubscription:async()=>null,subscribe:async()=>sub}});
  window.saves=0;
  window.fetch=async(input,init)=>{
   const u=new URL(input.url||input,location.href);
   if(u.origin===location.origin&&(init?.method||input.method||'GET')==='GET')return orig(input,init);
   if(u.pathname==='/api/load')return Response.json({owner:'a'.repeat(43),binding:'b'.repeat(43),revision:'test',prefs:{'codex-dashboard-intro-v1':'seen'}});
   if(u.pathname==='/v1'){
    if(!init.body)return new Promise(done=>window.replyKey=()=>done(Response.json({publicKey:btoa('a'.repeat(65))})));
    if(JSON.parse(init.body).op==='save')return new Promise(done=>{window.saves++;window.replySave=()=>done(Response.json({ok:true}))});
   }
   throw Error('no external data');
  }
 });
 try{
  const p=await ctx.newPage(),app=account?p.frameLocator('#surface iframe'):p;
  p.on('pageerror',e=>console.log('page error',e.stack));
  await p.goto(site+'?'+(account?'account':'guest')+'=1&tool='+scope);
  const panel=app.locator('[data-push="'+scope+'"]'),button=panel.getByRole('button',{name:'Enable on this device'}),status=panel.locator('#push-status-'+scope);
  if(scope==='fissures')await app.locator('#fxSummary').click();
  await panel.locator(':scope > summary').waitFor();
  await p.evaluate(()=>document.fonts.ready);
  await panel.locator(':scope > summary').click();
  await p.waitForFunction(()=>typeof window.replyKey==='function');
  await button.click();
  await status.filter({hasText:'Choose Allow'}).waitFor();
  assert(await panel.getByRole('button',{name:'Enabling\u2026'}).isDisabled());
  await p.evaluate(()=>window.reply('default'));
  await status.filter({hasText:'Notifications are off'}).waitFor();
  await p.evaluate(()=>window.replyKey?.());
  await button.click();
  await status.filter({hasText:'Choose Allow'}).waitFor();
  await p.evaluate(()=>window.reply('granted'));
  await status.filter({hasText:'Registering this device'}).waitFor();
  await p.waitForFunction(()=>typeof window.replyKey==='function');
  await p.evaluate(()=>window.replyKey());
  await p.waitForFunction(()=>window.saves===1);
  assert(await panel.getByRole('button',{name:'Enabling\u2026'}).isDisabled());
  assert(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+2));
  await p.evaluate(()=>window.replySave());
  await panel.getByRole('button',{name:'Disable for this tracker'}).waitFor();
  assert.equal(await panel.locator('[data-retire-alerts]').count(),0);
  assert.equal(await p.evaluate(()=>window.saves),1);
  await p.evaluate(()=>localStorage.removeItem('codex-mission-push-v1'));
  await p.close();
  console.log('PASS',width,account?'signed-in':'guest',scope,'permission, dismissal, retry, registration, single save, enabled');
 }finally{await ctx.close()}
}
async function relay(page){
  // All values are inert. No real OAuth response is involved.
  for(const [from,to] of [
    ['Codex-Calculators/?tool=riven&state=discard&code=discard'+fragment+'&finish=discard','?tool=riven'+fragment],
    ['account.html?tool=weekly&state=discard&code=discard#finish=discard','?account=1&tool=weekly']
  ]){
    await page.goto(www+from,{waitUntil:'commit'});
    await page.waitForURL(root+to,{waitUntil:'domcontentloaded'});
    assert.equal(page.url(),root+to);
    if(to.includes('riven'))await riven(page);
  }
}
async function links(page,viewport){
  for(const [link,to] of [
    ['?tool=weekly&state=discard&code=discard#finish=discard','?tool=weekly'],
    ['?tool=riven&state=discard'+fragment+'&finish=discard','?tool=riven'+fragment],
    ['account.html?tool=weekly&code=discard#finish=discard','?account=1&tool=weekly'],
    ['move.html?next=discard#finish=discard',''],
    ['?tool=drops&guest=1','?tool=drops&guest=1']
  ]){
    await page.goto(pages+link,{waitUntil:'commit'});
    await page.waitForURL(root+to,{waitUntil:'domcontentloaded'});
    assert.equal(page.url(),root+to);
    if(to.includes('riven'))await riven(page);
    if(to.startsWith('?account')) await page.locator('#google').waitFor();
    if(to.includes('drops')){
      await welcome(page);
      await focusFire(page,page,viewport);
    }
    if(to==='?tool=weekly')await page.locator('#weeklyPulseCount').waitFor();
  }
  await go(page,pages+'stop-alerts.html');
  await page.locator('#legacy-status[data-state="none"]').waitFor();
  assert(await page.locator('#legacy-stop').isHidden());
  // A synthetic local desktop setting only, no permission or push subscription.
  const key='codex-desktop-v1-guest-fissures';
  await page.evaluate(k=>localStorage.setItem(k,'1'),key);
  await page.reload();
  await page.locator('#legacy-stop').waitFor();
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),'1');
  await page.locator('#legacy-stop').click();
  await page.locator('#legacy-status[data-state="stopped"]').waitFor();
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null);
  assert.equal(await page.locator('[data-open-calculator]').count(),0);
  assert.equal(await page.locator('a').first().getAttribute('href'),root);
}
async function offline(base,viewport){
  const ctx=await profile(viewport,true);
  try{
    const page=await ctx.newPage();
    await go(page,base+'?tool=home');
    await page.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated',null,{timeout:35000});
    assert.equal(await page.evaluate(async()=>(await navigator.serviceWorker.ready).scope),base);
    await page.waitForFunction(async()=>{const c=await caches.open('codex-calcs-catalogs-v3');return (await Promise.all(['data/drops.json','data/loadouts.json'].map(f=>c.match(new URL(f,location.href))))).every(r=>r?.ok) },null,{timeout:55000});
    await ctx.setOffline(true);
    const response=await go(page,base+'?tool=weekly');
    assert(response.fromServiceWorker(),'Offline navigation did not use the service worker');
    await page.locator('#weeklyPulseCount').waitFor();
    if(base===root)assert.equal(await page.title(),'Unified Tools');
    assert.equal(await page.textContent('#weeklyPulseCount'),'0 / 5');
    assert((await go(page,base+'?tool=drops')).fromServiceWorker());
    await welcome(page);
    await focusFire(page,page,viewport);
  }finally{await ctx.close()}
}
async function check(label,fn){
  try{await fn();console.log('PASS',label)}
  catch(err){
    failures.push(label);
    console.error('FAIL',label,err.message.slice(0,280),err.stack.split('\n').find(s=>s.includes('release-browser.mjs')));
  }
}
try{
  console.log('Public static assets. Account picker and signed-in frame use local fixtures. No OAuth, push or provider checks.');
  await check('Raw social metadata, icon, cache and installed name',publicBrand);
  for (const url of [root+'move.html',pages+'data/drops.json',pages+'js/push.js']) {
    const res=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(20000)});
    assert.equal(res.status,404,'retired app file '+url);
    console.log('PASS no app file at',url);
  }
  for(const viewport of viewports){
    const ctx=await profile(viewport);
    try{
      const page=await ctx.newPage();
      for(const base of [root])await check(viewport.width+' '+base+' hub, picker UI, Arbitration controls, legacy R4',()=>site(page,base,viewport));
      for(const base of [root])await check(viewport.width+' '+base+' all 17 icons in simulated account and forced colors',()=>icons(viewport,base));
      await check(viewport.width+' legacy links, setup, account, credential filtering and separate opt-out',()=>links(page,viewport));
      await check(viewport.width+' www setup and authentication filtering',()=>relay(page));
    }finally{await ctx.close()}
  }
  for(const scope of ['arbitrations','fissures','bounties'])await check('signed-in button in '+scope,()=>enrollment(viewports[2],scope));
  for(const base of [root])await check('3840 '+base+' offline Weekly and exact drops',()=>offline(base,viewports[2]));
}finally{clearTimeout(timer);await browser.close()}
if(failures.length)throw Error('Failed public checks: '+failures.join(', '));
