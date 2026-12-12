import assert from 'node:assert/strict';
import {installFeeds} from './feeds.mjs';

// Shared coverage for the real guest shell and the opaque signed-in frame.
export default async function sitewide(ctx,url,account=false){
  const label=account?'account':'guest';
  ctx.setDefaultTimeout(10000);
  await installFeeds(ctx);
  const root=page=>account?page.frameLocator('iframe'):page;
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
  let mission='first',expiry=Date.now()+3600000;
  const reply=(route,json)=>route.fulfill({json,headers:{'access-control-allow-origin':'*'}});
  await ctx.route('https://api.warframestat.us/pc/fissures',r=>reply(r,[{
    id:mission,node:'Hepit (Void)',missionType:'Capture',tier:'Lith',isStorm:false,isHard:false,
    activation:new Date(Date.now()-60000).toISOString(),expiry:new Date(Date.now()+600000).toISOString()
  }]));
  await ctx.route('https://api.warframestat.us/pc/syndicateMissions',r=>reply(r,[{
    id:expiry+'CetusSyndicate',expiry:new Date(expiry).toISOString(),jobs:[{
      id:'CaptureBountyCapTwo'+expiry,type:'Spy Catcher',enemyLevels:[5,15],standingStages:[500,500]}]
  }]));
  ctx.on('response',r=>{if(r.request().isNavigationRequest())console.log('Document',r.status(),r.url().split('#')[0])});
  const home=await ctx.newPage();
  await home.goto(url+'?tool=home');
  if(account)await home.locator('iframe:not([aria-busy])').waitFor();
  await at(home,'#calculatorHome').waitFor();
  await closeIntro(home);
  async function open(tool,options){
    const [p]=await Promise.all([ctx.waitForEvent('page'),at(home,'[data-open-calculator="'+tool+'"]').click(options)]);
    try{
      await p.waitForURL(u=>u.searchParams.get('tool')===tool,{waitUntil:'domcontentloaded'});
      if(account)await p.locator('iframe:not([aria-busy])').waitFor();
      await at(p,'#'+tool+'App:not([aria-busy])').waitFor();
    }catch(error){
      console.log('Tool navigation',label,tool,p.url().split('#')[0],p.frames().map(f=>f.url().split('#')[0]));
      console.log('Outer status',await p.locator('body').evaluate(b=>[b.querySelector('h1')?.innerText,b.querySelector('#status')?.innerText,!!b.querySelector('iframe')]));
      if(p.frames().length>1)console.log('Frame view',await p.frames()[1].evaluate(()=>[location.search,document.documentElement.dataset.calculatorView]));
      throw error;
    }
    await closeIntro(p);
    assert.equal(new URL(p.url()).origin,new URL(url).origin);
    assert.equal(new URL(p.url()).searchParams.get('tool'),tool);
    assert(await at(home,'#calculatorHome').isVisible());
    return p;
  }
  const f=await open('fissures',{modifiers:['Control']});
  const b=await open('bounties',{button:'middle'});
  console.log(label+' modifier clicks opened both tools separately.');
  const legacy=at(b,'#btMission option').filter({hasText:/^Legacyte Harvest$/});
  await at(b,'#btBoards [data-board=h] article').first().waitFor();
  assert.equal(await legacy.count(),1);
  await at(b,'#btMission').selectOption({label:'Legacyte Harvest'});
  assert.equal(await at(b,'#btBoards article').count(),2);
  await at(b,'#btReset').click();
  await at(b,'#btSound').selectOption('orokin');
  await at(b,'#btPreview').click();
  await at(f,'#fxRows .fx-star').first().waitFor();
  await Promise.all([
    at(f,'#fxRows .fx-star').first().click(),
    at(b,'#btBoards [data-board=e] article').filter({hasText:'Spy Catcher'}).locator(':scope > button').first().click()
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
  const tabs=[f,b,home];
  await Promise.all(tabs.map(p=>at(p,'body').evaluate(()=>{
    window.notesPlayed=0;
    const original=OscillatorNode.prototype.start;
    OscillatorNode.prototype.start=function(...a){window.notesPlayed++;return original.apply(this,a)};
  })));
  const total=async()=>(await Promise.all(tabs.map(p=>at(p,'body').evaluate(()=>window.notesPlayed)))).reduce((a,b)=>a+b,0);
  const poll=async()=>Promise.all(tabs.map(p=>at(p,'body').evaluate(()=>window.dispatchEvent(new Event('online')))));
  mission='new-fissure';expiry+=5400000;
  await poll();
  await wait(async()=>await total()>=13,'expected one five-note fissure and one eight-note bounty cue');
  await poll();
  await wait(async()=> (await Promise.all(tabs.map(p=>at(p,'body').evaluate(()=>!fxRefresh.disabled&&!btRefresh.disabled)))).every(Boolean),'refresh did not settle');
  assert.equal(await total(),13,'duplicate cross-tab audio');
  assert(await at(home,'#calculatorHome').isVisible());
  assert(await at(f,'#relicApp').isVisible());
  console.log(label+' alerts sounded once per event across three open tabs.');
  await Promise.all(tabs.map(p=>p.close()));
}
