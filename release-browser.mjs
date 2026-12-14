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
 const version=await (await fetch(host+'version.js?check='+process.env.GITHUB_RUN_ID,{redirect:'error',signal:AbortSignal.timeout(15000)})).text();
 console.log(host,version.match(/CODEX_VERSION\s*=\s*"[\d.]+"/)?.[0]);
 assert(version.includes('CODEX_VERSION = "10.0.2"'));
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
  await app.locator('#ddSearch').fill('Focus Fire');
  const card=app.locator('#ddResults .dd-entry').filter({hasText:'Alliance Clotholyst'}).filter({hasText:'Focus Fire'});
  await card.waitFor();
  const button=card.locator('button.dd-rate');
  assert.equal(await button.locator('strong').textContent(),'0.0162%');
  if(viewport.width===393&&await page.evaluate(()=>navigator.maxTouchPoints>0))await button.tap();
  else await button.click();
  const popup=app.locator('#ddChance');
  await popup.waitFor();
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
async function site(page,base,viewport){
  await go(page,base+'?tool=home');
  await page.locator('#moveToUnified').waitFor();
  await page.waitForFunction(()=>document.querySelector('#versionBtn span')?.textContent==='v10.0.2');
  await welcome(page);
  assert.equal(await page.getAttribute('meta[name=riven-version]','content'),'10.0.2');
  assert.equal(await page.locator('#versionBtn span').first().textContent(),'v10.0.2');
  assert.equal(await page.locator('[data-open-calculator]').count(),17);
  assert.deepEqual(await page.evaluate(()=>[innerWidth,innerHeight,screen.width,screen.height]),
    [viewport.width,viewport.height,viewport.width,viewport.height]);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  await checkToolIcons(page);
  await page.click('#versionBtn');
  const launch=page.locator('#patchNotesList .launch.major').first();
  await launch.waitFor();
  assert.equal(await launch.locator('.patch-level').textContent(),'Major');
  assert.match(await launch.locator('h3').textContent(),/10\.0\.0/);
  assert.equal(await launch.locator('.launch-url').getAttribute('href'),root);
  await page.click('#versionClose');
  assert.equal(await page.title(),base===root?'Unified Tools':'Codex Calcs | Warframe Tools & Circuit Calendar');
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
  assert.equal(await panel.locator('[data-push-quiet],input[type=time]').count(),0);
  await go(page,base+'?from=guide'+fragment);
  await riven(page);
  await welcome(page);
  await page.click('#rivenApp [data-calc-back]');
  await page.locator('#calculatorHome').waitFor();
  assert.equal(page.url(),base+'?from=guide');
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
    await checkToolIcons(p,f);
    await f.locator('[data-open-calculator="drops"]').click();
    await focusFire(p,f,viewport);
    await f.locator('#dropsApp [data-calc-back]').click();
    await f.locator('#calculatorHome').waitFor();
    await p.emulateMedia({forcedColors:'active'});
    await checkToolIcons(p,f);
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
  for(const viewport of viewports){
    const ctx=await profile(viewport);
    try{
      const page=await ctx.newPage();
      for(const base of bases)await check(viewport.width+' '+base+' hub, picker UI, Arbitration controls, legacy R4',()=>site(page,base,viewport));
      for(const base of bases)await check(viewport.width+' '+base+' all 17 icons in simulated account and forced colors',()=>icons(viewport,base));
      await check(viewport.width+' www setup and authentication filtering',()=>relay(page));
    }finally{await ctx.close()}
  }
  for(const base of bases)await check('3840 '+base+' offline Weekly and exact drops',()=>offline(base,viewports[2]));
}finally{clearTimeout(timer);await browser.close()}
if(failures.length)throw Error('Failed public checks: '+failures.join(', '));
