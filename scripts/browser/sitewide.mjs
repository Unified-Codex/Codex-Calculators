import assert from 'node:assert/strict';
import {installFeeds} from './feeds.mjs';

// Shared coverage for the real guest shell and the opaque signed-in frame.
export default async function sitewide(ctx,url,account=false){
  const label=account?'account':'guest';
  ctx.setDefaultTimeout(10000);
  await installFeeds(ctx);
  const root=page=>account?page.frameLocator('iframe[title="Codex Calcs"]'):page;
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
  const hour=Math.floor(Date.now()/3600000)*3600;
  await ctx.route('https://browse.wf/arbys.txt',r=>r.fulfill({
    body:Array.from({length:91*24+1},(_,i)=>(hour+i*3600)+','+(i===1?'SolNode711':'SolNode25')).join('\n'),
    headers:{'access-control-allow-origin':'*'}
  }));
  const home=await ctx.newPage();
  await home.goto(url+'?tool=home');
  if(account)await home.locator('iframe[title="Codex Calcs"]:not([aria-busy])').waitFor();
  await at(home,'#calculatorHome').waitFor();
  await closeIntro(home);
  async function open(tool,options){
    const [p]=await Promise.all([ctx.waitForEvent('page'),at(home,'[data-open-calculator="'+tool+'"]').click(options)]);
    await p.waitForURL(u=>u.searchParams.get('tool')===tool,{waitUntil:'domcontentloaded'});
    if(account)await p.locator('iframe[title="Codex Calcs"]:not([aria-busy])').waitFor();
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
  await at(home,'#ptSolo').waitFor();
  if(account)await at(home,'#ptCreate').waitFor();
  await at(home,'#ptSolo').click();
  await at(home,'#ptTable').waitFor();
  await back.click();
  await portau.waitFor();
  await portau.press('Enter');
  await at(home,'#ptTable').waitFor();
  await at(home,'#ptLeave').click();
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
  // Queue a per-node override while the general arbitration sound is silent.
  await at(home,'[data-open-calculator="arbitrations"]').click();
  await at(home,'#arbNow [data-slot$="-SolNode25"]').waitFor();
  assert.equal(await at(home,'#arbAudio').inputValue(),'');
  await at(home,'#arbFavorite').fill('Terrorem');
  await at(home,'#arbFavorite').press('Enter');
  await at(home,'#arbNext .ar-tone select').selectOption('surge');
  await at(home,'#arbitrationsApp [data-calc-back]').click();
  await wait(async()=> (await Promise.all(tabs.map(p=>get(p,'codex-arbitrations-v1')))).every(v=>v?.tones?.some(([id,tone])=>id==='SolNode711'&&tone==='surge')),'arbitration override did not sync');
  await wait(async()=> (await Promise.all(tabs.map(p=>get(p,'codex-arbitrations-v1-schedule')))).every(v=>v?.start===hour),'arbitration schedule not loaded in peer');
  const start=await total();
  await Promise.all(tabs.map(p=>at(p,'body').evaluate((_,epoch)=>{Date.now=()=>epoch},(hour+3601)*1000)));
  await wait(async()=>await total()>=start+5,'missed hourly arbitration from another tool');
  await Promise.all(tabs.map(p=>at(p,'body').evaluate(()=>document.dispatchEvent(new Event('visibilitychange')))));
  assert.equal(await total(),start+5,'duplicate arbitration cue');
  console.log(label+' hourly arbitration alerted outside the tracker.');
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
}
