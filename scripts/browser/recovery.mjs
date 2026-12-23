import assert from 'node:assert/strict';
import {installFeeds} from './feeds.mjs';
import {checkDisplay} from './widescreen.mjs';

export default async function recovery(browser,url,viewport){
  const ctx=await browser.newContext({viewport,screen:viewport,serviceWorkers:'block',reducedMotion:'reduce'});
  try{
    await ctx.route('https://**',route=>route.abort());
    await installFeeds(ctx);
    const page=await ctx.newPage(),errors=[];
    await checkDisplay(page,viewport);
    page.setDefaultTimeout(8000);
    page.on('pageerror',e=>errors.push(e.message));
    const open=async id=>{
      await page.goto(url+'?tool='+id);
      await page.waitForFunction(id=>!document.getElementById(id+'App').hasAttribute('aria-busy'),id);
      await page.evaluate(()=>document.querySelector('#shareWelcomeClose').click());
    };
    const reply=(r,json)=>r.fulfill({json,headers:{'access-control-allow-origin':'*'}});
    const expiry=Date.now()+3600000;
    const sites={TentA:['/ReclamationBountyCap'],TentB:['/ReclamationBountyCache'],TentC:['/ReclamationBountyCap']};
    const warehouse=['/VenusTheftJobResource','/VenusIntelJobSpy'];
    const locationsFeed={expiry,CetusSyndicate:sites,SolarisSyndicate:{BountyWarehouse:warehouse}};
    const jobs=[231,230,232,233,235].map(n=>({node:'SolNode'+n}));
    await page.route('**/location-bounties',r=>reply(r,locationsFeed));
    await page.route('**/bounty-cycle',r=>reply(r,{expiry,bounties:{ZarimanSyndicate:jobs}}));
    await open('bounties');
    await page.waitForFunction(()=>!btRefresh.disabled&&btBoards.querySelector('[data-site="TentC"]'));
    jobs[0].challenge='/constructor';
    delete sites.TentC;
    warehouse[1]=null;
    await page.click('#btRefresh');
    await page.waitForFunction(()=>!btRefresh.disabled);
    const locations=page.locator('#btBoards [data-board=e] .bt-location');
    assert.equal(await locations.count(),3);
    await page.evaluate(()=>{
      const read=i=>JSON.parse(localStorage['codex-bounties-v1-boards-'+i]);
      if(read(1).rows.some(r=>r.task==='constructor'))throw Error('Invalid objective saved');
      if(!read(2).rows.some(r=>r.retained&&r.sites.includes('TentC')))throw Error('Lost unexpired tent');
    });
    const offers=page.locator('[data-site=BountyWarehouse] article');
    assert.equal(await offers.count(),2,'Malformed path dropped a valid offer');
    const refresh=async()=>{await page.click('#btRefresh');await page.waitForFunction(()=>!btRefresh.disabled)};
    warehouse.pop();
    await refresh();
    assert.equal(await offers.count(),1,'A valid smaller feed must remove an offer');
    warehouse.push('/VenusIntelJobSpy');
    await refresh();
    assert.equal(await offers.count(),2);
    warehouse[1]=null;
    locationsFeed.expiry+=600000;
    await refresh();
    assert.equal(await offers.count(),1,'An old offer crossed into a new rotation');
    await page.evaluate(()=>{
      const bad=JSON.parse(localStorage['codex-bounties-v1-boards-1']);
      bad.rows[0].task='constructor';bad.rows[1].site=42;
      localStorage['codex-bounties-v1-boards-1']=JSON.stringify(bad);
    });
    jobs[0].challenge='/ZarimanExterminateFastCompleteChallenge';
    await open('bounties');
    await page.waitForFunction(()=>!btRefresh.disabled&&btBoards.querySelector('[data-board=z]')&&
      localStorage['codex-bounties-v1-boards-1'].includes('ZarimanExterminateFastCompleteChallenge'));

    // Only the dashboard was able to refresh. The tracker must keep those
    // active objectives when Oracle fails and the backup predates the board.
    await page.evaluate(()=>{
      const keys=[0,1].map(i=>'codex-bounties-v1-boards-'+i);
      const data=keys.map(k=>JSON.parse(localStorage[k]));
      localStorage['codex-live-data-v1']=JSON.stringify({
        boards:data.map(x=>x.rows),boardTimes:data.map(x=>x.stamp)
      });
      for(const k of keys)localStorage.removeItem(k);
    });
    await page.route('**/bounty-cycle',r=>r.abort(),{times:1});
    await page.route('**/syndicateMissions',r=>r.abort(),{times:1});
    await page.route('**/api/rotations',r=>reply(r,{time:Date.now()-120000,fissures:[],
      syndicateMissions:[{id:'CetusSyndicate',expiry:new Date(expiry).toISOString(),
        jobs:[{type:'Old job',enemyLevels:[5,15]}]}]}),{times:1});
    await open('bounties');
    await page.waitForFunction(()=>!btRefresh.disabled&&btStatus.textContent.includes('Saved rotation'));
    assert.equal(await page.locator('#btBoards [data-board=z] article').count(),5);
    assert.match(await page.locator('#btBoards [data-board=e]').innerText(),/Spy Catcher/);

    // The Nightwave view can open directly without starting the dashboard.
    // A fresh envelope must not revive an expired season or date an old field.
    const season={activeChallenges:[{title:'Backup act',desc:'Complete 2 missions.',
      reputation:4500,expiry:new Date(expiry).toISOString()}]};
    const backup=time=>({time:Date.now(),fissures:[],syndicateMissions:[],
      dashboard:{nightwave:{time,value:season}}});
    await page.route('**/pc/nightwave',r=>r.abort(),{times:3});
    await page.route('**/api/rotations',r=>reply(r,backup(Date.now()-660000)),{times:2});
    await open('nightwave');
    await page.waitForFunction(()=>!nwRefresh.disabled&&nwStatus.textContent==='Unavailable');
    assert.equal(await page.locator('#nwActs li').count(),0);
    await page.click('#nwCalculate');
    assert(await page.locator('#nwResult').isVisible());
    await page.evaluate(nightwave=>{
      localStorage['codex-live-data-v1']=JSON.stringify({time:Date.now(),world:{nightwave}});
    },{...season,activeChallenges:[{...season.activeChallenges[0],title:'Dashboard act'}]});
    await open('nightwave');
    await page.waitForFunction(()=>!nwRefresh.disabled&&nwStatus.textContent==='Last known data');
    assert.match(await page.locator('#nwActs').innerText(),/Dashboard act/);
    await page.evaluate(()=>{
      const data=JSON.parse(localStorage['codex-live-data-v1']);
      data.world.nightwave.expiry=new Date(Date.now()-1000).toISOString();
      localStorage['codex-live-data-v1']=JSON.stringify(data);
    });
    await page.route('**/api/rotations',r=>reply(r,backup(Date.now()-10000)),{times:1});
    await open('nightwave');
    await page.waitForFunction(()=>!nwRefresh.disabled&&nwActs.textContent.includes('Backup act'));
    assert.doesNotMatch(await page.locator('#nwActs').innerText(),/Dashboard act/);
    await page.click('#nwRefresh');
    await page.waitForFunction(()=>!nwRefresh.disabled&&nwActs.querySelectorAll('li').length===10);

    // Test the real guest backup request in a separate, service-worker-free context.
    const expired={id:'old',node:'Old (Earth)',tier:'Lith',missionType:'Capture',isStorm:false,isHard:false,
      activation:new Date(Date.now()-120000).toISOString(),expiry:new Date(Date.now()-60000).toISOString()};
    await page.route('https://api.warframestat.us/pc/fissures',r=>reply(r,[expired]));
    let backupRequests=0;
    await page.route('https://codex-accounts.unified-codex.workers.dev/api/rotations',r=>{
      backupRequests++;
      return reply(r,{time:Date.now(),syndicateMissions:[],fissures:[
        {...expired,id:'backup',node:'Hepit (Void)',expiry:new Date(Date.now()+600000).toISOString()}
      ]});
    });
    await open('fissures');
    await page.locator('#fxRows article').filter({hasText:'Hepit'}).waitFor();
    assert.equal(backupRequests,1);
    assert.match(await page.locator('#fxStatus').textContent(),/Backup feed/);
    assert.equal(await page.locator('#fxRows article').count(),1);
    await page.route('**/api/rotations',r=>reply(r,{time:Date.now()-120000,syndicateMissions:[],fissures:[
      {...expired,id:'superseded',node:'Earlier (Earth)',expiry:new Date(expiry).toISOString()}
    ]}),{times:1});
    await open('fissures');
    await page.waitForFunction(()=>!fxRefresh.disabled&&fxStatus.textContent.includes('Backup feed'));
    assert.match(await page.locator('#fxRows').innerText(),/Hepit/);

    // A pending reload must not discard future plans against the bundled fallback.
    await open('arbitrations');
    const key='codex-arbitrations-v1';
    const loaded=()=>page.waitForFunction(k=>!!localStorage[k+'-schedule']&&!arbRefresh.disabled,key);
    await loaded();
    const pick=page.locator('#arbRows input').nth(24);
    await pick.focus();await page.keyboard.press('Space');
    assert(await pick.evaluate(el=>el.checked&&document.activeElement===el));
    const plan=()=>page.evaluate(k=>navigator.locks.request(k,()=>JSON.parse(localStorage[k]).plan),key);
    const before=await plan();
    assert.equal(before.length,1);
    await page.evaluate(k=>localStorage.removeItem(k+'-schedule'),key);
    await installFeeds(ctx);
    await open('arbitrations');
    await loaded();
    assert(await pick.isChecked());
    await page.fill('#arbSearch','a');
    assert.deepEqual(await plan(),before);
    // Simulate another tab removing a plan and adding a favorite before its
    // storage event arrives. Clicking a different star must keep both edits.
    const profile=await page.evaluate(async key=>{
      const latest=JSON.parse(localStorage[key]);
      latest.plan=[];
      latest.favorites=['SolNode87'];
      latest.tones=[['SolNode87','void']];
      localStorage[key]=JSON.stringify(latest);
      const row=document.querySelector('#arbNow .ar-row');
      row.querySelector('.ar-star').click();
      await navigator.locks.request(key,()=>{});
      return {id:row.dataset.slot.split('-')[1],...JSON.parse(localStorage[key])};
    },key);
    assert.deepEqual(profile.favorites.sort(),['SolNode87',profile.id].sort());
    assert.deepEqual(profile.tones,[['SolNode87','void']]);
    assert.deepEqual(profile.plan,[]);
    // Restoring a slow locale must never write it back over a newer selection.
    const second=await ctx.newPage();
    const locale='riven-language-preference';
    await page.selectOption('#rivenLanguage','ja',{force:true});
    await page.waitForFunction(()=>document.documentElement.lang==='ja');
    const delayed=Promise.withResolvers();
    await second.route('**/i18n/generated-ja.js*',route=>delayed.resolve(route));
    const request=second.waitForRequest('**/i18n/generated-ja.js*',{timeout:8000});
    const opening=second.goto(url,{waitUntil:'domcontentloaded'});
    await request;
    const paused=await delayed.promise;
    // A preload can beat the home bundle. Make sure the picker is actually
    // restoring Japanese before the other tab changes its preference.
    await second.waitForFunction(()=>rivenLanguage.value==='ja'&&rivenLanguage.hasAttribute('aria-busy'),null,{timeout:8000});
      // A stalled pack must still allow the fallback app to finish launch.
      await second.waitForFunction(()=>window.codexLaunchReady&&document.documentElement.lang==='en');
    await page.selectOption('#rivenLanguage','en',{force:true});
    await second.waitForFunction(()=>document.documentElement.lang==='en'&&!rivenLanguage.hasAttribute('aria-busy'),null,{timeout:8000});
    await paused.continue();
    await opening;
    await second.waitForFunction(()=>!!window.codexLocaleMaps.ja);
    assert.equal(await second.evaluate(k=>localStorage.getItem(k),locale),'en');
    // An old pack without the new tool dictionaries must not activate
    // half a translation or overwrite the preference. The retry must work.
    await second.route('**/i18n/generated-fr.js*',route=>route.fulfill({
      contentType:'application/javascript',body:'window.codexLocaleMaps.fr={Language:"Langue"};'
    }),{times:1});
    await second.selectOption('#rivenLanguage','fr',{force:true});
    await second.waitForFunction(()=>rivenLanguage.value==='en'&&!rivenLanguage.hasAttribute('aria-busy'));
    assert.equal(await second.evaluate(k=>localStorage.getItem(k),locale),'en');
    await second.selectOption('#rivenLanguage','fr',{force:true});
    await second.waitForFunction(()=>document.documentElement.lang==='fr'&&!!window.dashboardWords.fr);
    assert.deepEqual(errors,[]);
  }finally{await ctx.close()}
}
