// QA only. Read public static files. A fresh, nonpersistent Chromium context
// handles each run. No identity, account API, analytics, feed or push traffic.
import assert from 'node:assert/strict';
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
const timer=setTimeout(()=>{console.error('Public QA exceeded four minutes');process.exit(1)},240000);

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
        if(url.pathname==='/api/load')return Response.json({},{status:401});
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
  assert.equal(await page.title(),'Riven Stat Range Calculator');
  assert.equal(new URL(page.url()).hash,fragment);
}
async function site(page,base,viewport){
  await go(page,base+'?tool=home');
  const version=base===pages?'9.6.0':'10.0.0';
  await page.waitForFunction(v=>document.querySelector('#versionBtn span')?.textContent==='v'+v,version);
  await welcome(page);
  assert.equal(await page.getAttribute('meta[name=riven-version]','content'),version);
  assert.equal(await page.locator('[data-open-calculator]').count(),17);
  assert.deepEqual(await page.evaluate(()=>[innerWidth,innerHeight,screen.width,screen.height]),
    [viewport.width,viewport.height,viewport.width,viewport.height]);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  if(base===pages){
    assert.equal(await page.locator('#moveToUnified').count(),0);
  }else{
  const control=page.locator('#moveToUnified');
  assert.equal(await control.textContent(),base===pages?'Move to Unified Tools':'Restore guest saves');
  assert.equal(await control.evaluate(a=>a.href),base+'move.html');
  await control.click();
  await page.waitForURL(base+'move.html');
  await page.locator('#status[data-state=ready]').waitFor({state:'attached'});
  await page.locator(base===pages?'#send':'#original').waitFor();
  assert.equal(await page.locator('#import').count(),1);
  }
  await go(page,base+'?account=1&tool=weekly');
  for(const p of ['google','discord']){
    await page.locator('#'+p).waitFor();
    assert.match(await page.innerText('#'+p),new RegExp(p,'i'));
  }
  await go(page,base+'?tool=arbitrations');
  await page.locator('#arbFavorite').waitFor();
  await welcome(page);
  const panel=page.locator('[data-push="arbitrations"]');
  await panel.locator(':scope > summary').waitFor();
  assert.equal(await panel.locator('[data-push-quiet],input[type=time]').count(),0);
  await go(page,base+'?from=guide'+fragment);
  await riven(page);
  await welcome(page);
  await page.click('#rivenApp [data-calc-back]');
  await page.locator('#calculatorHome').waitFor();
  assert.equal(page.url(),base+'?from=guide');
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
async function guest(page){
  await go(page,pages+'?tool=riven'+fragment);
  await riven(page);
  await welcome(page);
  await page.click('#saveSetupBtn');
  await page.fill('#setupNameInput',name);
  await page.press('#setupNameInput','Enter');
  await page.locator('#setupOverlay').waitFor({state:'hidden'});
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('riven-calculator-saved-setups-v1')||'[]').length>0);
  const saved=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('riven-calculator-saved-setups-v1')||'[]'));
  const original=await saved(page);
  assert.equal(original[0]?.name,name);
  await go(page,pages+'move.html');
  const [tab]=await Promise.all([page.waitForEvent('popup'),page.click('#send')]);
  try{
    await tab.locator('#review').waitFor();
    assert.equal(tab.url(),root+'move.html');
    assert.deepEqual(await saved(tab),[]);
    await tab.locator('[data-key=riven-calculator-saved-setups-v1]').waitFor();
    for(const keep of await tab.locator('#review input[value=keep]').all())await keep.check();
    await Promise.all([tab.waitForEvent('load'),tab.click('#apply')]);
    await tab.locator('#status[data-state=restored]').waitFor();
    assert.deepEqual(await saved(tab),original);
    assert.deepEqual(await saved(page),original);
    await go(tab,root+'?tool=riven');
    await welcome(tab);
    await tab.click('#loadSetupBtn');
    await tab.locator('#setupDialogContent .saved-load').filter({hasText:name}).click();
    assert.equal(await tab.inputValue('#rivenRank'),'4');
    assert.equal(await tab.inputValue('#wn'),'Soma Prime');
  }finally{await tab.close()}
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
    assert.equal(await page.textContent('#weeklyPulseCount'),'0 / 5');
    assert((await go(page,base+'move.html')).fromServiceWorker());
    await page.locator('#status[data-state=ready]').waitFor({state:'attached'});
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
  console.log('Live public HTTPS. Account picker uses local signed-out responses. No OAuth, push or provider checks.');
  for(const viewport of viewports){
    const ctx=await profile(viewport);
    try{
      const page=await ctx.newPage();
      for(const base of bases)await check(viewport.width+' '+base+' hub, picker UI, Arbitration controls, legacy R4',()=>site(page,base,viewport));
      await check(viewport.width+' www setup and authentication filtering',()=>relay(page));

    }finally{await ctx.close()}
  }
  // One clean full precache per host. The complete isolated workflow also
  // runs its offline matrix at 393, 1440 and 3840.
  for(const base of [root])await check('3840 '+base+' offline Weekly and guest recovery',()=>offline(base,viewports[2]));
}finally{clearTimeout(timer);await browser.close()}
if(failures.length)throw Error('Failed public checks: '+failures.join(', '));
