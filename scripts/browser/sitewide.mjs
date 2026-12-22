import assert from 'node:assert/strict';
import {installFeeds} from './feeds.mjs';
import {checkDisplay} from './widescreen.mjs';

export async function installLobbies(context,site){
  const host='codex-portau.unified-codex.workers.dev';
  const cors={'access-control-allow-origin':site,
    'access-control-allow-methods':'GET, POST, OPTIONS','access-control-allow-headers':'Authorization'};
  await context.route('https://'+host+'/health',r=>r.fulfill({headers:cors,json:{service:'portau'}}));
  const state={game:null,ready:[false,false],seat:0,round:0,revision:0,closed:false};
  await context.route('https://'+host+'/rooms/*/{create,join,resume}',r=>{
    const req=r.request();
    if(req.method()==='OPTIONS')return r.fulfill({status:204,headers:cors});
    assert.equal(req.headers().origin,site);
    assert.match(req.headers().authorization,/^Bearer [a-f0-9]{32}$/);
    assert(!req.headers().cookie);
    if(req.url().endsWith('/join')){
      assert(req.url().endsWith('/rooms/ABCD2345/join'));
      return r.fulfill({status:404,headers:cors,json:{error:'missing'}});
    }
    return r.fulfill({headers:cors,json:{state,now:Date.now()}});
  });
  await context.routeWebSocket('wss://'+host+'/rooms/*/connect',ws=>{
    ws.onMessage(raw=>{
      assert.equal(JSON.parse(raw).type,'leave');
      ws.send(JSON.stringify({state:{...state,closed:true,revision:1}}));
    });
    ws.send(JSON.stringify({state}));
  });
}

// Check the real clipboard in a disposable browser. The site only needs write access.
async function checkLobbyCopy(page,root){
  await page.bringToFront();
  const ctx=page.context();
  const at=id=>root.locator('#pt'+id);
  await at('Create').click();
  await at('Status').filter({hasText:/waiting/i}).waitFor();
  const code=(await at('RoomName').innerText()).slice(-8);
  assert.match(code,/^[A-HJ-NP-Z2-9]{8}$/);
  const copy=at('Copy'),field=at('ManualCode');
  await ctx.grantPermissions(['clipboard-write','clipboard-read']);
  const check=async(blocked=false)=>{
    await page.evaluate(()=>navigator.clipboard.writeText('before'));
    if(blocked)await copy.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,
      value:{writeText:async()=>{throw Error('Clipboard blocked')}}}));
    await copy.click();
    await copy.filter({hasText:/copied/i}).waitFor();
    if(blocked)await copy.evaluate(()=>{delete navigator.clipboard});
    assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),code);
    assert.match(await at('Status').innerText(),/waiting/i);
    assert(await field.isHidden());
  };
  try{
    await check();
    await check(true);
    await copy.evaluate(()=>{
      delete navigator.clipboard;
      Object.defineProperty(navigator,'clipboard',{configurable:true,value:undefined});
      document.execCommand=()=>false;
    });
    await copy.click();
    await field.waitFor();
    assert.equal(await field.inputValue(),code);
    assert(await field.evaluate(el=>el.readOnly&&el===document.activeElement&&el.selectionStart===0&&el.selectionEnd===8));
    assert.match(await at('Status').innerText(),/waiting/i);
  }finally{
    await copy.evaluate(()=>{delete navigator.clipboard;delete document.execCommand});
    await ctx.clearPermissions();
  }
  await at('Leave').click();
  await at('Menu').waitFor();
  assert.equal(await field.inputValue(),'');
  console.log('Portau copied only the join code, recovered from blocked writes and offered manual copy.');
}

async function checkChannelSupport(page,app,requests,releasePanel){
  const trigger=app.locator('#supportOpen'),dialog=page.locator('#supportDialog');
  const tip=dialog.locator('#kofiframe');
  assert.deepEqual(requests,[],'Opening the site and its introduction must not contact Ko-fi');
  assert.equal(await tip.count(),0);
  if(app!==page)assert.equal(await app.locator('#supportDialog,#kofiframe').count(),0);
  assert.equal(await trigger.innerText(),'Support the Channel');
  await trigger.scrollIntoViewIfNeeded();
  await trigger.press('Enter');
  await dialog.waitFor();
  assert(await dialog.evaluate(el=>el.matches(':modal')&&el.scrollWidth<=el.clientWidth));
  const status=dialog.locator('#supportEmbed [role=status]'),links=dialog.locator('a');
  const pendingLink=await links.first().boundingBox();
  try{
    assert.equal(await status.innerText(),'Loading Ko-fi…');
    assert(pendingLink&&pendingLink.y+pendingLink.height<=page.viewportSize().height);
    assert(await status.evaluate(el=>getComputedStyle(el).pointerEvents==='none'&&
      (!matchMedia('(prefers-reduced-motion:reduce)').matches||getComputedStyle(el,'::before').animationName==='none')));
  }finally{releasePanel()}
  const fixture=page.frameLocator('#kofiframe').getByRole('button',{name:'Fixture'});
  await fixture.waitFor();
  await status.waitFor({state:'detached'});
  assert.deepEqual(await links.first().boundingBox(),pendingLink,'Keep the fallback link still when the form loads');
  assert.deepEqual(requests,[['https://ko-fi.com/unified_codex/?hidefeed=true&widget=true&embed=true&preview=true','document','']]);
  assert(await tip.evaluate(el=>el.title==='Ko-fi · One Time Donation'&&new URL(el.src).origin!==location.origin&&
    el.referrerPolicy==='no-referrer'&&el.sandbox.contains('allow-forms')&&!el.sandbox.contains('allow-top-navigation')));
  assert(await links.first().evaluate(link=>{
    const frame=document.getElementById('kofiframe').getBoundingClientRect(),direct=link.getBoundingClientRect();
    return frame.bottom<=direct.top&&direct.bottom<=innerHeight&&frame.width>0;
  }),'The direct link should be visible below the tip panel on opening');
  assert.deepEqual(await links.evaluateAll(nodes=>nodes.map(a=>[a.innerText,a.href])),[
    ['Visit Ko-fi','https://ko-fi.com/unified_codex'],
    ['Become a YouTube Member','https://www.youtube.com/@Unified_Codex/join'],
    ['Become a Patreon Supporter','https://www.patreon.com/c/UnifiedCodex/membership'],
    ['Follow on Twitch!','https://www.twitch.tv/unified_codex']
  ]);
  assert(await links.evaluateAll(nodes=>nodes.every(a=>a.target==='_blank'&&a.relList.contains('noopener')&&
    a.relList.contains('noreferrer')&&a.referrerPolicy==='no-referrer'&&a.offsetHeight>=44)));
  const logo=trigger.locator('img');
  await logo.evaluate(el=>el.decode());
  const donationLogo=links.first().locator('img');
  await donationLogo.evaluate(el=>el.decode());
  assert.equal(await donationLogo.getAttribute('src'),await logo.getAttribute('src'));
  assert(await trigger.evaluate(el=>!matchMedia('(prefers-reduced-motion:reduce)').matches||
    [getComputedStyle(el,'::after'),getComputedStyle(el.querySelector('img'))].every(style=>style.animationName==='none')));
  await page.keyboard.press('Tab');
  assert(await fixture.evaluate(el=>el===document.activeElement));
  for(const link of await links.all()){
    await page.keyboard.press('Tab');
    assert(await link.evaluate(el=>el===document.activeElement));
  }
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  await tip.waitFor({state:'detached'});
  await app.locator('#supportOpen:focus').waitFor();
  // A blocked widget must never hide the direct link or disable Close.
  const blocked=page.waitForEvent('requestfailed',req=>req.url()===requests[0][0]);
  await trigger.click();
  await blocked;
  await links.first().waitFor();
  await page.locator('#supportClose').click();
  await tip.waitFor({state:'detached'});
  await status.waitFor({state:'detached'});
  await app.locator('#supportOpen:focus').waitFor();

  // A delayed open must reuse the exact frame. A closed dialog cannot share
  // its opt-in with the opaque calculator or turn a hover into a modal.
  const early=dialog.locator('#supportEarly');
  const moveAway=()=>page.mouse.move(1,1);
  async function hover(){
    await moveAway();
    await trigger.evaluate(el=>{
      el.scrollIntoView({block:'center',behavior:'instant'});
      return new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())));
    });
    const b=await trigger.boundingBox();
    // The first move into a cross-site calculator can report zero motion.
    await page.mouse.move(b.x+b.width/2-5,b.y+b.height/2);
    await page.mouse.move(b.x+b.width/2,b.y+b.height/2);
  }
  await hover();
  await page.mouse.down();
  await page.waitForTimeout(300);
  assert.equal(requests.length,2,'No speculative traffic by default');
  assert.equal(await tip.count(),0);
  await page.mouse.up();
  await fixture.waitFor();
  assert(!await early.isChecked());
  await early.check();
  await page.locator('#supportClose').click();
  await app.locator('#supportOpen:focus').waitFor();
  await hover();
  const prepared=page.frameLocator('#kofiframe').locator('button');
  await prepared.waitFor({state:'attached'});
  assert(!await dialog.isVisible());
  if(app!==page)assert.equal(await app.locator('#supportEarly,#kofiframe').count(),0);
  await moveAway();
  await tip.waitFor({state:'detached'});
  assert.equal(requests.length,4,'Leaving cancels a prepared panel');
  await hover();
  await page.mouse.down();
  await prepared.waitFor({state:'attached'});
  assert(!await dialog.isVisible());
  await tip.evaluate(el=>el.dataset.fixture='same');
  await page.mouse.up();
  await dialog.waitFor();
  await fixture.waitFor();
  assert.equal(await tip.getAttribute('data-fixture'),'same');
  assert.equal(requests.length,5,'Only one navigation for the press and click');
  assert(requests.every(([url,type,ref])=>url===requests[0][0]&&type==='document'&&!ref));
  await early.uncheck();
  await page.keyboard.press('Escape');
  await app.locator('#supportOpen:focus').waitFor();
  await hover();
  await page.waitForTimeout(300);
  await moveAway();
  assert.equal(requests.length,5,'Opting out stops early loading');
}

// Shared coverage for the real guest shell and the opaque signed-in frame.
export default async function sitewide(ctx,url,account=false){
  const label=account?'account':'guest';
  ctx.setDefaultTimeout(10000);
  // Emulate OS delivery at the browser boundary. No real user permission prompts.
  await ctx.addInitScript(()=>{
    window.delivered=[];window.requests=0;
    if(parent!==window)return;
    window.Notification=class {
      static get permission(){return localStorage.getItem('fixture-permission')||'default'}
      static async requestPermission(){
        if(!navigator.userActivation.isActive)throw Error('No user activation');
        if(window.holdPrompt)return new Promise(resolve=>window.dismissPrompt=()=>resolve('default'));
        window.requests++;
        localStorage.setItem('fixture-permission','granted');return 'granted';
      }
      constructor(title,options){window.delivered.push({title,...options})}
    };
  });
  await installFeeds(ctx);
  if(!account)await installLobbies(ctx,new URL(url).origin);
  const root=page=>account?page.frameLocator('iframe[title="Unified Tools"]'):page;
  const at=(page,css)=>root(page).locator(css);
  const wait=async(test,why)=>{
    const end=Date.now()+10000;
    while(Date.now()<end){if(await test())return;await new Promise(r=>setTimeout(r,60))}
    throw Error(label+': '+why);
  };
  async function closeIntro(page){
    if(account)return;
    for(const id of ['shareWelcomeClose','accountTipClose']){
      const close=page.locator('#'+id);
      if(await close.isVisible())await close.click();
    }
  }
  // All tabs see the same interval, even if their polls straddle a second.
  // A new mission changes the interval. A provider switch changes only its ID.
  let mission='first',fissureStart=Date.now()-60000,expiry=Date.now()+3600000;
  const reply=(route,json)=>route.fulfill({json,headers:{'access-control-allow-origin':'*'}});
  await ctx.route('https://api.warframestat.us/pc/fissures',r=>reply(r,[{
    id:mission,node:'Hepit (Void)',missionType:'Capture',tier:'Lith',isStorm:false,isHard:false,
    activation:new Date(fissureStart).toISOString(),expiry:new Date(fissureStart+660000).toISOString()
  }]));
  await ctx.route('https://api.warframestat.us/pc/syndicateMissions',r=>reply(r,[{
    id:expiry+'CetusSyndicate',expiry:new Date(expiry).toISOString(),jobs:[{
      id:'CaptureBountyCapTwo'+expiry,type:'Spy Catcher',enemyLevels:[5,15],standingStages:[500,500]}]
  }]));
  const home=await ctx.newPage(),tipRequests=[],panel=Promise.withResolvers();
  await home.route('https://ko-fi.com/**',async route=>{
    const req=route.request();
    tipRequests.push([req.url(),req.resourceType(),req.headers().referer||'']);
    if(tipRequests.length===2)return route.abort();
    await panel.promise;
    return route.fulfill({contentType:'text/html',body:'<!doctype html><button>Fixture</button>'});
  });
  await home.goto(url+'?tool=home');
  await checkDisplay(home,home.viewportSize());
  if(account)await home.locator('iframe[title="Unified Tools"]:not([aria-busy])').waitFor();
  await at(home,'#calculatorHome').waitFor();
  await closeIntro(home);
  await checkChannelSupport(home,root(home),tipRequests,panel.resolve);
  async function open(tool,options){
    const [p]=await Promise.all([ctx.waitForEvent('page'),at(home,'[data-open-calculator="'+tool+'"]').click(options)]);
    await p.waitForURL(u=>u.searchParams.get('tool')===tool,{waitUntil:'domcontentloaded'});
    if(account)await p.locator('iframe[title="Unified Tools"]:not([aria-busy])').waitFor();
    await at(p,'#'+tool+'App:not([aria-busy])').waitFor();
    await closeIntro(p);
    assert.equal(new URL(p.url()).origin,new URL(url).origin);
    assert.equal(new URL(p.url()).searchParams.get('tool'),tool);
    assert(await at(home,'#calculatorHome').isVisible());
    return p;
  }
  const portau=at(home,'[data-open-calculator="portau"]');
  const back=at(home,'#portauApp [data-calc-back]');
  const count=ctx.pages().length;
  await portau.click();
  await at(home,'#portauApp:not([aria-busy]) #ptSolo').waitFor();
  await home.waitForURL(u=>u.searchParams.get('tool')==='portau');
  await at(home,'#ptCreate').waitFor();
  await at(home,'#ptSolo').click();
  await at(home,'#ptTable').waitFor();
  await back.click();
  await portau.waitFor();
  await portau.press('Enter');
  await at(home,'#ptTable').waitFor();
  await at(home,'#ptLeave').click();
  if(ctx.browser().browserType().name()==='chromium')await checkLobbyCopy(home,root(home));
  await back.click();
  await portau.waitFor();
  assert.equal(ctx.pages().length,count,'Portau should stay in this tab');
  for(const options of [{modifiers:['Control']},{button:'middle'}]){
    const game=await open('portau',options);
    await at(game,'#ptSolo').waitFor();
    assert.equal(await game.evaluate(()=>window.opener===null),true);
    await game.close();
  }
  console.log(label+' Portau stayed in-page, preserved play and opened separate tabs only on request.');
  const f=await open('fissures',{modifiers:['Control']});
  assert.equal(await f.evaluate(()=>window.opener===null),true);
  const b=await open('bounties',{button:'middle'});
  assert.equal(await b.evaluate(()=>window.opener===null),true);
  console.log(label+' modifier clicks opened both tools separately.');
  // Chromium can drop the first pointer event in a background account frame.
  if(account)await b.bringToFront();
  const legacy=at(b,'#btMission option').filter({hasText:/^Legacyte Harvest$/});
  await at(b,'#btBoards [data-board=h] article').first().waitFor();
  assert.equal(await legacy.count(),1);
  await at(b,'#btMission').selectOption({label:'Legacyte Harvest'});
  assert.equal(await at(b,'#btBoards article').count(),2);
  await at(b,'#btReset').click();
  const tabs=[f,b,home];
  const notices=async()=> (await Promise.all(tabs.map(p=>p.evaluate(()=>delivered)))).flat();
  async function desktops(p,id){
    const box=at(p,'[data-desktop="'+id+'"]');
    assert(!await box.locator('input').isChecked());
    await box.locator('input').click();
    await box.locator('button:visible').waitFor();
    assert(await box.locator('input').isChecked());
    await wait(async()=>(await Promise.all(tabs.map(t=>at(t,'body').evaluate((_,k)=>codexDesktop.enabled(k),id)))).every(Boolean),'desktop settings did not reach all tabs');
  }
  assert.equal((await Promise.all(tabs.map(p=>p.evaluate(()=>requests)))).join(','),'0,0,0');
  await b.evaluate(()=>localStorage.setItem('fixture-permission','denied'));
  const btDesktop=at(b,'[data-desktop="bounties"]');
  await btDesktop.locator('input').click();
  await btDesktop.locator('small').filter({hasText:'Allow notifications'}).waitFor();
  assert(!await btDesktop.locator('input').isChecked());
  await b.evaluate(()=>localStorage.removeItem('fixture-permission'));
  await b.evaluate(()=>window.holdPrompt=true);
  await btDesktop.locator('label').click();
  await btDesktop.locator('small').filter({hasText:'Choose Allow'}).waitFor();
  assert(await btDesktop.locator('input').isChecked());
  assert(!await at(b,'body').evaluate(()=>codexDesktop.enabled('bounties')));
  await b.evaluate(()=>{window.holdPrompt=false;window.dismissPrompt()});
  await btDesktop.locator('small').filter({hasText:'Notifications are off'}).waitFor();
  await b.evaluate(()=>window.dispatchEvent(new Event('focus')));
  assert(!await btDesktop.locator('input').isChecked());
  await desktops(b,'bounties');
  assert.equal(await b.evaluate(()=>requests),1);
  await btDesktop.locator('button').click();
  await wait(async()=> (await notices()).some(n=>n.title.includes('Test notification')),'test popup');
  if(account)await f.bringToFront();
  if(!await at(f,'#fxAlerts').evaluate(el=>el.open))await at(f,'#fxSummary').click();
  await desktops(f,'fissures');
  await at(b,'#btSound').selectOption('orokin');
  await at(b,'#btPreview').click();
  await at(f,'#fxRows .fx-star').first().waitFor();
  // A headed browser may drop a simultaneous pointer click in the inactive
  // opaque frame. Use keyboard activation there and retain guest pointer coverage.
  const star=control=>account?control.press('Enter'):control.click();
  await Promise.all([
    star(at(f,'#fxRows .fx-star').first()),
    star(at(b,'#btBoards [data-board=e] article').filter({hasText:'Spy Catcher'}).locator(':scope > button').first())
  ]);
  const get=(p,k)=>at(p,'body').evaluate((_,k)=>JSON.parse((window.codexMemory||localStorage).getItem(k)),k);
  const synced=async p=>(await get(p,'codex-fissure-favorites-v1'))?.nodes?.length===1&&
    (await get(p,'codex-bounties-v1'))?.length===1;
  await wait(()=>synced(home),'two independent edits did not reach hub');
  if(account)await wait(async()=>(await Promise.all([f,b].map(p=>p.locator('#status').innerText()))).every(v=>v==='Synced'),'concurrent edits did not converge');
  assert(await synced(b));assert(await synced(f));
  await wait(async()=>!!(await get(home,'codex-bounties-v1-boards-0'))?.rows?.length,'background bounty feed did not load');
  console.log(label+' concurrent favorites and background loading passed.');
  for(const [p,id] of [[f,'fissures'],[b,'bounties']]){
    await at(p,'#'+id+'App [data-calc-back]').click();
    await at(p,'[data-open-calculator="relic"]').click();
    await at(p,'#relicApp').waitFor();
  }
  await Promise.all(tabs.map(p=>at(p,'body').evaluate(()=>{
    window.notesPlayed=0;
    const original=OscillatorNode.prototype.start;
    OscillatorNode.prototype.start=function(...a){window.notesPlayed++;return original.apply(this,a)};
  })));
  const total=async()=>(await Promise.all(tabs.map(p=>at(p,'body').evaluate(()=>window.notesPlayed)))).reduce((a,b)=>a+b,0);
  const poll=async()=>Promise.all(tabs.map(p=>at(p,'body').evaluate(()=>window.dispatchEvent(new Event('online')))));
  await wait(async()=> (await notices()).some(n=>n.body.includes('Hepit')),'initial fissure desktop alert');
  await Promise.all(tabs.map(p=>p.evaluate(()=>{delivered.length=0})));
  mission='new-fissure';fissureStart=Date.now()-1000;expiry+=5400000;
  await poll();
  await wait(async()=>await total()>=13,'expected one five-note fissure and one eight-note bounty cue');
  mission='mirror-fissure';
  await poll();
  await wait(async()=> (await Promise.all(tabs.map(p=>at(p,'body').evaluate(()=>!fxRefresh.disabled&&!btRefresh.disabled)))).every(Boolean),'refresh did not settle');
  assert.equal(await total(),13,'duplicate cross-tab audio');
  assert(await at(home,'#calculatorHome').isVisible());
  assert(await at(f,'#relicApp').isVisible());
  console.log(label+' alerts sounded once per event across three open tabs.');
  await wait(async()=> (await notices()).length>=2,'missing desktop notifications');
  const alerts=await notices();
  assert.deepEqual(alerts.map(n=>n.data.tool).sort(),['bounties','fissures']);
  assert(alerts.some(n=>n.body.includes('Hepit')&&n.body.includes('Lith')));
  assert(alerts.some(n=>n.body.includes('Spy Catcher')));
  assert(alerts.every(n=>n.silent&&n.icon.endsWith('/icon-192.png')&&n.data.guest===!account));
  console.log(label+' permission denial, test popup and one desktop alert per fissure and bounty passed.');
  // Keep the feed and all three consumers on the same hour until we advance
  // them explicitly. A wall-clock rollover must not truncate the fixture.
  const startTime=Date.now(),hour=Math.floor(startTime/3600000)*3600;
  const setTime=epoch=>Promise.all(tabs.map(p=>at(p,'body').evaluate((_,epoch)=>{Date.now=()=>epoch},epoch)));
  await setTime(startTime);
  if(account)await Promise.all(tabs.map(p=>p.evaluate(epoch=>{Date.now=()=>epoch},startTime)));
  await ctx.route('https://browse.wf/arbys.txt',r=>r.fulfill({
    body:Array.from({length:91*24+1},(_,i)=>(hour+i*3600)+','+(i===1?'SolNode711':'SolNode25')).join('\n'),
    headers:{'access-control-allow-origin':'*'}
  }));
  // Queue a per-node override while the general arbitration sound is silent.
  if(account)await home.bringToFront();
  await at(home,'[data-open-calculator="arbitrations"]').click();
  await at(home,'#arbNow [data-slot$="-SolNode25"]').waitFor();
  assert.equal(await at(home,'#arbAudio').inputValue(),'');
  await desktops(home,'arbitrations');
  const before=await total();
  await at(home,'#arbNow .ar-star').click();
  await wait(async()=> (await notices()).some(n=>n.data.tool==='arbitrations'),'silent desktop arbitration');
  assert.equal(await total(),before,'desktop only played a tone');
  // Account peers load their own public schedule. Finish the synthetic feed
  // before changing favorites so the bundled real schedule cannot race it.
  await wait(async()=> (await Promise.all(tabs.map(p=>get(p,'codex-arbitrations-v1-schedule')))).every(v=>v?.start===hour),'arbitration schedule not loaded in peer');
  await at(home,'#arbNow .ar-star').click();
  await at(home,'#arbFavorite').fill('Terrorem');
  await at(home,'#arbFavorite').press('Enter');
  await at(home,'#arbNext .ar-tone select').selectOption('surge');
  await at(home,'#arbitrationsApp [data-calc-back]').click();
  await wait(async()=> (await Promise.all(tabs.map(p=>get(p,'codex-arbitrations-v1')))).every(v=>v?.tones?.some(([id,tone])=>id==='SolNode711'&&tone==='surge')),'arbitration override did not sync');
  const start=await total();
  await setTime((hour+3601)*1000);
  await wait(async()=>await total()>=start+5,'missed hourly arbitration from another tool');
  await Promise.all(tabs.map(p=>at(p,'body').evaluate(()=>document.dispatchEvent(new Event('visibilitychange')))));
  assert.equal(await total(),start+5,'duplicate arbitration cue');
  await wait(async()=> (await notices()).some(n=>n.body.includes('Terrorem')),'arbitration desktop alert');
  const arbitrationNotices=(await notices()).filter(n=>n.data.tool==='arbitrations');
  assert.equal(arbitrationNotices.length,2,JSON.stringify(arbitrationNotices.map(n=>[n.body,n.tag])));
  assert.equal(new Set(arbitrationNotices.map(n=>n.tag)).size,2);
  if(!account){
    // Another renderer can lag behind the lock handoff. Hold its ledger
    // snapshot stale, then race all three windows on the same occurrence.
    const stale=await home.evaluate(()=>localStorage.getItem('codex-desktop-events-v1'));
    const attempt=(tab,fail=false)=>tab.evaluate(async({fail,stale})=>{
      const get=Storage.prototype.getItem,Native=window.Notification;
      const count=window.delivered.length;
      const host=window.codexDesktopHost('',()=>{},()=>true);
      try{
        Storage.prototype.getItem=function(key){
          return key==='codex-desktop-events-v1'?stale:get.call(this,key);
        };
        if(fail)window.Notification=class extends Native{constructor(){throw Error('Fixture display failed')}};
        await host.handle({action:'notify',id:'fixture-stale-ledger',scope:'arbitrations',
          body:'Concurrent fixture',lang:'en',end:Date.now()+60000});
        return window.delivered.length-count;
      }finally{host.stop();Storage.prototype.getItem=get;window.Notification=Native}
    },{fail,stale});
    assert.equal(await attempt(home,true),0);
    const attempts=await Promise.all(tabs.map(tab=>attempt(tab)));
    assert.equal(attempts.reduce((n,count)=>n+count,0),1,'Failed claims must release, then exactly one tab can display');
  }
  console.log(label+' hourly arbitration alerted outside the tracker. Desktop only and both channels passed.');
  if(account)await wait(async()=> (await Promise.all(tabs.map(p=>p.locator('#status').innerText()))).every(v=>v==='Synced'),'final account save');
  await Promise.all(tabs.map(p=>p.close()));
  const fresh=await ctx.newPage();
  await fresh.goto(url+'?tool=home');
  await at(fresh,'#calculatorHome').waitFor();
  await wait(async()=> (await get(fresh,'codex-bounties-v1-audio'))?.sound==='orokin','cold start lost the Bounty tone');
  await wait(async()=> !!(await get(fresh,'codex-bounties-v1-boards-0'))?.rows?.length,'cold start skipped the Bounty tracker');
  if(!account){
    // Hold storage notifications until both tabs have acted on their initial UI.
    const other=await ctx.newPage();
    await other.goto(url+'?tool=home');
    const pair=[fresh,other];
    await Promise.all(pair.map(async(p,i)=>{
      await closeIntro(p);
      await p.evaluate(()=>window.addEventListener('storage',e=>e.stopImmediatePropagation(),true));
      await at(p,'[data-open-calculator="fissures"]').click();
      await at(p,'#fissuresApp:not([aria-busy])').waitFor();
      await at(p,'#fxSearch').fill(i?'Teshub':'Ukko');
      await at(p,'#fxSuggestions .fx-star').first().waitFor();
    }));
    await Promise.all(pair.map(p=>at(p,'#fxSuggestions .fx-star').first().click()));
    await wait(async()=> (await get(fresh,'codex-fissure-favorites-v1')).nodes.length===3,'simultaneous stars overwrote a node');
    await Promise.all(pair.map(async p=>{
      await at(p,'#fissuresApp [data-calc-back]').click();
      await at(p,'[data-open-calculator="bounties"]').click();
      await at(p,'#btBoards .bt-pin').first().waitFor();
    }));
    await Promise.all(pair.map((p,i)=>at(p,'#btBoards [data-board="'+(i?'e':'h')+'"] .bt-pin').first().click()));
    await wait(async()=> (await get(fresh,'codex-bounties-v1')).filter(r=>r.board&&!r.mission).length===2,'simultaneous pins overwrote a board');
    await other.close();
    console.log(label+' simultaneous stars and pins survived delayed storage events.');
  }
  await fresh.close();
  if(account){
    // An explicitly guest tab must stay local even with a remembered session.
    const guest=await ctx.newPage();
    await guest.goto(url+'?guest=1&tool=home');
    await guest.locator('#calculatorHome').waitFor();
    assert(!await guest.evaluate(()=>codexDesktop.enabled('fissures')));
    for(const id of ['shareWelcomeClose','accountTipClose']){
      const close=guest.locator('#'+id);
      if(await close.isVisible())await close.click();
    }
    const [child]=await Promise.all([ctx.waitForEvent('page'),
      guest.locator('[data-open-calculator="portau"]').click({button:'middle'})]);
    await child.locator('#ptSolo').waitFor();
    assert.equal(new URL(child.url()).searchParams.get('guest'),'1');
    assert.equal(await child.locator('#desk').count(),0);
    await child.close();await guest.close();
  }
  // Reproduce the 10 a.m. Eastern Cerberus rollover. Keep the actual
  // tracker and push settings active, but deliver no push from the service.
  const rollover=await ctx.newPage();
  try{
    const saves=[];
    await rollover.route('**/v1',route=>{
      const req=route.request(),op=req.method()==='POST'?req.postDataJSON():{op:'key'};
      if(op.op==='save')saves.push(op);
      return route.fulfill({json:op.op==='key'?{publicKey:'B'+'A'.repeat(86)}:{ok:true},
        headers:{'access-control-allow-origin':'*','access-control-allow-headers':'content-type',
          'access-control-allow-methods':'GET, POST, OPTIONS'}});
    });
    await rollover.route('https://browse.wf/arbys.txt',route=>route.fulfill({
      body:Array.from({length:91*24+1},(_,i)=>(1797256800+i*3600)+','+(i===1?'SolNode43':'SolNode25')).join('\n'),
      headers:{'access-control-allow-origin':'*'}
    }));
    await rollover.addInitScript(()=>{
      if(parent!==window)return;
      localStorage.removeItem('codex-arbitrations-v1-schedule');
      Object.defineProperty(window,'PushManager',{value:class{},configurable:true});
      let subscription=null;
      const registration={active:{},pushManager:{
        getSubscription:async()=>subscription,
        subscribe:async()=>subscription={endpoint:'https://web.push.apple.com/synthetic-only',
          toJSON:()=>({keys:{auth:'fixture',p256dh:'fixture'}})}
      },showNotification:async(title,options)=>window.delivered.push({title,...options})};
      navigator.serviceWorker.getRegistration=async()=>registration;
    });
    await rollover.clock.install({time:new Date('2026-12-14T14:58:00Z')});
    await rollover.goto(url+'?tool=arbitrations');
    const arb=css=>at(rollover,css);
    await arb('#arbNow [data-slot="1797256800-SolNode25"]').waitFor();
    assert(await arb('#desktop-toggle-arbitrations').isChecked());
    const panel=arb('[data-push="arbitrations"]');
    await panel.locator(':scope > summary').click();
    assert.equal(await panel.locator('[data-push-quiet],input[type="time"]').count(),0);
    assert.equal(await panel.getByRole('button',{name:/quiet hours/i}).count(),0);
    await panel.getByRole('button',{name:'Enable on this device'}).click();
    await panel.getByRole('button',{name:'Disable for this tracker'}).waitFor();
    await arb('#arbFavorite').fill('Cerberus');
    await arb('#arbFavorite').press('Enter');
    await wait(async()=>saves.some(s=>s.filters.arbitrations.includes('SolNode43')),'Cerberus favorite did not reach push');
    await panel.locator(':scope > summary').filter({hasText:/On$/}).waitFor();
    assert.equal(saves.at(-1).guest,!account);
    const banners=()=>rollover.evaluate(()=>delivered.filter(n=>n.data.tool==='arbitrations'));
    await rollover.clock.fastForward(120000);
    await arb('#arbNow [data-slot="1797260400-SolNode43"]').waitFor();
    await rollover.clock.fastForward(10000);
    assert.deepEqual(await banners(),[],'Allow Web Push time to arrive first');
    await rollover.clock.fastForward(6000);
    await wait(async()=>(await banners()).length>0,'missing open-page fallback for Cerberus');
    await arb('body').evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
    await rollover.clock.fastForward(20000);
    const received=await banners();
    assert.equal(received.length,1,'duplicate Cerberus fallback');
    assert.match(received[0].body,/Cerberus/);
    assert.equal(received[0].tag,'codex-FqSdDl9PLLEneoSaGGOCnxMlB4M-cZXrjfm0h2DRmEU');
    assert.equal(received[0].data.guest,!account);
    console.log(label+' Cerberus rollover displayed once with push enabled but undelivered.');
  }finally{await rollover.close()}
}
