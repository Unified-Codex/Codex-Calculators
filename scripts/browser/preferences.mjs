import assert from 'node:assert/strict';
import {installFeeds,testClip} from './feeds.mjs';
import {checkDisplay} from './widescreen.mjs';

// An independent origin profile keeps this exercise out of the normal feed counters.
export default async function preferences(browser,url,viewport){
  const ctx=await browser.newContext({viewport,screen:viewport,serviceWorkers:'block',reducedMotion:'reduce'});
  try{
    await ctx.route('https://**',route=>route.abort());
    await installFeeds(ctx);
    const errors=[];
    const tabs=await Promise.all([ctx.newPage(),ctx.newPage()]);
    for(const tab of tabs){
      tab.setDefaultTimeout(8000);
      tab.on('pageerror',err=>errors.push(err.message));
    }
    const [a,b]=tabs;
    for(const tab of tabs)await checkDisplay(tab,viewport);
    const open=async(tab,id)=>{
      await tab.goto(url+'?tool='+id);
      await tab.waitForFunction(id=>!document.getElementById(id+'App').hasAttribute('aria-busy'),id);
      await tab.evaluate(()=>document.querySelector('#shareWelcomeClose').click());
    };
    for(const [id,selector,key,field] of [
      ['circuit','#circuitWeekCards .circuit-star','codex-circuit-wishlist-v1','steel'],
      ['teshin','#teshinWeeks button[data-reward]','codex-teshin-v1','favorites'],
      ['bounties','#btBoards [data-board="n"] article > button','codex-bounties-v1',''],
      ['arbitrations','#arbRows .ar-star','codex-arbitrations-v1','favorites'],
      ['fissures','#fxRows .fx-star','codex-fissure-favorites-v1','nodes']
    ]){
      await open(a,id);await open(b,id);
      for(const tab of tabs)await tab.locator(selector).first().waitFor({state:'attached'});
      await a.locator(selector).first().evaluate(el=>el.click());
      await b.waitForFunction(selector=>document.querySelector(selector+'[aria-pressed="true"]'),selector);
      if(id==='bounties'){
        await b.selectOption('#btBoard','z');
        await a.locator('#btBoards section[data-board=z] .bt-hide').click();
        await b.waitForFunction(()=>!btBoard.value&&btTier.options.length>1&&btMission.options.length>1&&btTask.options.length>1);
        await a.selectOption('#btSound','orokin',{force:true});
        await b.waitForFunction(()=>document.querySelector('#btSound').value==='orokin');
        await b.selectOption('#btSound','',{force:true});
        await a.waitForFunction(()=>document.querySelector('#btSound').value==='');
      }
      if(id==='fissures')await b.locator('#fxModes [data-mode="1"]').evaluate(el=>el.click());
      await b.locator(selector+'[aria-pressed="false"]').first().evaluate(el=>el.click());
      // Lock requests run after the click handler. Queue behind the write,
      // then assert the persisted count from the other tab.
      await b.evaluate(k=>navigator.locks.request(k,()=>{}),key);
      const stored=await a.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
      assert.equal((field?stored[field]:stored).length,2,id+' lost a favorite');
    }
    await b.evaluate(()=>{
      window.audioPeaks=[];
      window.clipDecodes=0;
      const decode=AudioContext.prototype.decodeAudioData;
      AudioContext.prototype.decodeAudioData=async function(...a){
        const buffer=await decode.apply(this,a);
        window.clipDecodes++;return buffer;
      };
      const start=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(...args){
        audioPeaks.push(Math.max(...this.buffer.getChannelData(0)));
        return start.apply(this,args);
      };
    });
    for(const tab of tabs)await tab.click('#fxSummary');
    for(const sample of [1000,25000]){
      await a.setInputFiles('#fxFile',testClip(sample));
      await b.waitForFunction(n=>window.clipDecodes>=n,sample===1000?1:2);
      await b.waitForFunction(()=>fxSound.value==='custom');
      await b.click('#fxPreview');
    }
    assert(await b.evaluate(()=>audioPeaks.length===2&&audioPeaks[1]>10*audioPeaks[0]));
    await a.click('#fxDelete');
    await b.waitForFunction(()=>fxSound.value==='void'&&!fxSound.querySelector('[value="custom"]'));
    await a.evaluate(()=>{codexPreferences.write('codex-timezone-preference-v1','Asia/Tokyo')});
    await b.waitForFunction(()=>codexTime.zone()==='Asia/Tokyo');
    // The zone write has landed, but the clock tab has not seen a storage event.
    await b.evaluate(()=>{
      localStorage.setItem('codex-timezone-preference-v1','Asia/Seoul');
      const clock=document.getElementById('codexClockFormat');
      clock.value='h23';clock.dispatchEvent(new Event('change'));
    });
    await b.waitForFunction(()=>codexTime.zone()==='Asia/Seoul'&&codexTime.cycle()==='h23');
    await a.waitForFunction(()=>codexTime.zone()==='Asia/Seoul'&&codexTime.cycle()==='h23');
    await a.evaluate(()=>codexPreferences.write('codex-timezone-preference-v1','Asia/Tokyo'));
    await b.waitForFunction(()=>codexTime.zone()==='Asia/Tokyo'&&codexTime.cycle()==='h23');
    await b.selectOption('#codexClockFormat','h12',{force:true});
    await a.waitForFunction(()=>codexTime.zone()==='Asia/Tokyo'&&codexTime.cycle()==='h12');
    await b.selectOption('#codexClockFormat','h23',{force:true});
    await a.waitForFunction(()=>codexTime.zone()==='Asia/Tokyo'&&codexTime.cycle()==='h23');
    assert.equal(await a.evaluate(()=>codexTime.format(Date.UTC(2026,0,1,15,5),{hour:'numeric',minute:'2-digit'},'en-US')),'00:05');
    await a.selectOption('#rivenLanguage','ja',{force:true});
    await b.waitForFunction(()=>document.documentElement.lang==='ja');
    assert.equal(await b.inputValue('#codexClockFormat'),'h23');
    assert.equal(await b.locator('#codexClockFormat').getAttribute('aria-label'),'時刻表示');
    for(const code of ['ko','tr','uk','th','zh','zh-Hant']){
      await a.selectOption('#rivenLanguage',code,{force:true});
      await b.waitForFunction(code=>document.documentElement.lang===code&&
        window.codexResolvedLanguage()===code&&document.getElementById('rivenLanguage').value===code,code);
      assert.equal(await b.evaluate(()=>localStorage.getItem('riven-language-preference')),code);
    }
    // A manual choice wins over the browser, but Auto follows each tab's browser.
    const browserLanguage=region=>b.evaluate(region=>{
      if(region)Object.defineProperty(navigator,'languages',{configurable:true,value:['xx-XX',region,'en']});
      else delete navigator.languages;
      window.dispatchEvent(new Event('languagechange'));
    },region);
    await browserLanguage('zh-CN');
    assert.equal(await b.evaluate(()=>document.documentElement.lang),'zh-Hant');
    await a.selectOption('#rivenLanguage','auto',{force:true});
    await b.waitForFunction(()=>document.documentElement.lang==='zh'&&document.getElementById('rivenLanguage').value==='auto');
    for(const [region,expected] of [['zh-Hant-TW','zh-Hant'],['zh-Hans','zh'],['zh-HK','zh-Hant'],['zh-CN','zh'],['zh-MO','zh-Hant']]){
      await browserLanguage(region);
      await b.waitForFunction(code=>document.documentElement.lang===code,expected);
      assert.equal(await b.inputValue('#rivenLanguage'),'auto');
    }
    await browserLanguage(null);
    await b.waitForFunction(()=>document.documentElement.lang==='en');
    assert.equal(await a.evaluate(()=>localStorage.getItem('riven-language-preference')),'auto');
    const settings='codex-loadout-settings-v1',catalog='codex-loadout-catalog-v2';
    await open(a,'loadout');await a.waitForFunction(k=>!!localStorage.getItem(k),catalog);
    assert.deepEqual(await a.evaluate(()=>[codexTime.cycle(),codexTime.zone()]),['h23','Asia/Tokyo']);
    await a.selectOption('#codexClockFormat','auto',{force:true});
    await b.waitForFunction(()=>codexTime.zone()==='Asia/Tokyo'&&codexTime.cycle()==='auto');
    await open(b,'loadout');
    await a.locator('#lrExcludeList input').first().evaluate(el=>el.click());
    await b.waitForFunction(()=>document.querySelector('#lrExcludeList input:checked'));
    await b.locator('#lrRollAll').evaluate(el=>el.click());
    assert.equal((await a.evaluate(k=>JSON.parse(localStorage.getItem(k)),settings)).excluded.length,1);
    const weekly='codex-calcs-weekly-tracker-v1';
    // A lock can be released before another renderer sees the storage event.
    // Require each writer to see every fixture deletion and committed result.
    const both=probe=>Promise.all(tabs.map(tab=>tab.waitForFunction(probe,weekly)));
    const clearWeek=async()=>{
      await a.evaluate(k=>localStorage.removeItem(k),weekly);
      await both(k=>localStorage.getItem(k)===null);
    };
    await open(a,'weekly');await open(b,'weekly');
    await a.locator('#weekly-check-eta').evaluate(el=>el.click());
    await b.waitForFunction(()=>document.querySelector('#weekly-check-eta').checked);
    await clearWeek();
    await b.waitForFunction(()=>!document.querySelector('#weekly-check-eta').checked);
    await b.locator('#weekly-check-eda').evaluate(el=>el.click());
    await both(k=>JSON.parse(localStorage.getItem(k))?.counts.eda===1);
    await clearWeek();
    await Promise.all([a.evaluate(()=>codexWeeklies.toggle('eta')),b.evaluate(()=>codexWeeklies.toggle('eda'))]);
    const counts=()=>a.evaluate(k=>JSON.parse(localStorage.getItem(k)).counts,weekly);
    await both(k=>{
      const counts=JSON.parse(localStorage.getItem(k))?.counts;
      return counts?.eta===1&&counts.eda===1;
    });
    assert.deepEqual(await counts(),{eta:1,eda:1});
    await Promise.all(tabs.map(tab=>tab.evaluate(()=>codexWeeklies.adjustNetracells(1))));
    await both(k=>JSON.parse(localStorage.getItem(k))?.counts.netracells===1);
    assert.equal((await counts()).netracells,1,'Only one tab can claim the fifth pulse');
    await clearWeek();
    await Promise.all(tabs.map(tab=>tab.evaluate(()=>codexWeeklies.adjustNetracells(1))));
    // Lock release can precede the other renderer seeing the storage update.
    // Require both tabs to converge, including the writer of the first value.
    await both(k=>JSON.parse(localStorage.getItem(k))?.counts?.netracells===2);
    assert.equal((await counts()).netracells,2);
    // A runs out of space. B saves an unrelated checkbox and a run before
    // A recovers. Its pending checkbox is intent, its run is an increment.
    await clearWeek();
    assert.deepEqual(await a.evaluate(async key=>{
      const set=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){
        if(k===key)throw new DOMException('Full','QuotaExceededError');
        return set.call(this,k,v);
      };
      try{
        await codexWeeklies.toggle('archon',true);
        await codexWeeklies.adjustNetracells(1);
        return [!document.querySelector('#storageWarning').hidden,localStorage.getItem(key)];
      }finally{Storage.prototype.setItem=set}
    },weekly),[true,null]);
    await b.evaluate(async()=>{
      await codexWeeklies.toggle('bird',true);
      await codexWeeklies.adjustNetracells(1);
    });
    await a.waitForFunction(()=>document.querySelector('#weekly-check-bird').checked&&
      document.querySelector('#weekly-check-archon').checked&&codexWeeklies.summary().pulses===2);
    await a.evaluate(()=>codexWeeklies.toggle('desc_normal',true));
    await both(k=>JSON.parse(localStorage.getItem(k)).counts.desc_normal===1);
    assert.deepEqual(await counts(),{archon:1,bird:1,desc_normal:1,netracells:2});
    await b.evaluate(()=>codexWeeklies.toggle('archon',false));
    await a.waitForFunction(()=>!document.querySelector('#weekly-check-archon').checked);
    assert.deepEqual(await a.evaluate(async()=>{
      const denied={configurable:true,get(){throw new DOMException('Blocked','SecurityError')}};
      const db=Object.getOwnPropertyDescriptor(window,'indexedDB');
      Object.defineProperty(window,'indexedDB',denied);
      Object.defineProperty(navigator,'locks',denied);
      try{
        document.querySelector('#weekly-check-archon').click();
        await codexWeeklies.adjustNetracells(1);
        return [document.querySelector('#weekly-check-archon').checked,codexWeeklies.summary().pulses];
      }finally{Object.defineProperty(window,'indexedDB',db);delete navigator.locks}
    }),[true,3],'A blocked lock and database must not lose or double an action');
    assert.deepEqual(await a.evaluate(async()=>{
      const transaction=IDBDatabase.prototype.transaction;
      const events=[];
      Object.defineProperty(navigator,'locks',{value:undefined,configurable:true});
      IDBDatabase.prototype.transaction=function(...args){
        const tx=transaction.apply(this,args);
        if(this.name==='codex-weekly-lock')tx.addEventListener('complete',()=>events.push('complete'));
        return tx;
      };
      try{
        await codexWeeklies.adjustNetracells(1);
        events.push('returned');
        return [events,codexWeeklies.summary().pulses];
      }finally{IDBDatabase.prototype.transaction=transaction;delete navigator.locks}
    }),[['complete','returned'],4],'The fallback must finish its write transaction before reporting success');
    await clearWeek();
    await open(a,'relic');await open(b,'relic');
    // Browsers without Web Locks serialize edits via IndexedDB. A caller
    // awaiting the edit must receive its result and see the completed write.
    const fallback=await Promise.all(tabs.map(tab=>tab.evaluate(async()=>{
      const key='fixture-serialized-edit';
      Object.defineProperty(navigator,'locks',{value:undefined,configurable:true});
      try{
        const value=await window.codexPreferences.edit(key,()=>{
          const next=Number(localStorage.getItem(key))+1;
          localStorage.setItem(key,String(next));
          return next;
        });
        return [value,Number(localStorage.getItem(key))>=value];
      }finally{delete navigator.locks}
    })));
    assert.deepEqual(fallback.sort(),[[1,true],[2,true]]);
    assert.deepEqual(await a.evaluate(async()=>{
      let calls=0;
      const result=await window.codexPreferences.edit('fixture-denied-edit',()=>{
        calls++;
        throw new DOMException('Write blocked','SecurityError');
      });
      return [result,calls];
    }),[false,1],'Do not replay a callback that already ran');
    await a.fill('#relicRuns','17');
    await b.waitForFunction(()=>document.querySelector('#relicRuns').value==='17');
    await b.locator('#relicApp [data-calc-back]').click();
    await b.locator('[data-open-calculator="relic"]').click();
    assert.equal(await a.evaluate(()=>JSON.parse(localStorage.getItem('codex-calcs-relic-settings-v1')).runs),17);
    for(const tab of tabs)await tab.locator('#relicApp [data-calc-back]').click();
    assert.deepEqual(await a.evaluate(()=>{
      const key='codex-tools-default-page-v1',before=localStorage.getItem(key);
      localStorage.setItem(key,'nightwave');
      const set=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){
        if(k==='codex-hidden-tools-v1')throw new DOMException('Full','QuotaExceededError');
        return set.call(this,k,v);
      };
      try{
        const hide=document.querySelector('[data-hide-tool="nightwave"]');
        hide.click();
        return [localStorage.getItem(key),hide.closest('.calc-choice-item').hidden,document.querySelector('#storageWarning').hidden];
      }finally{
        Storage.prototype.setItem=set;
        if(before===null)localStorage.removeItem(key);else localStorage.setItem(key,before);
      }
    }),['nightwave',false,false],'A failed hide must preserve the startup tool');
    await a.locator('[data-hide-tool="weekly"]').evaluate(el=>el.click());
    await b.waitForFunction(()=>document.querySelector('[data-open-calculator="weekly"]').closest('.calc-choice-item').hidden);
    await b.locator('[data-hide-tool="coin"]').evaluate(el=>el.click());
    await a.waitForFunction(()=>document.querySelector('#hiddenToolsCount').textContent==='2');
    await b.close();
    await open(a,'arbitrations');
    // Keep the profile lock occupied until navigation destroys this renderer.
    // The pending edit still has to be durable when the new document starts.
    await a.evaluate(()=>new Promise(held=>{
      void navigator.locks.request('codex-arbitrations-v1-configs',()=>{
        held();return new Promise(()=>{});
      });
    }));
    await a.selectOption('#arbConfig','all',{force:true});
    await open(a,'arbitrations');
    assert.equal(await a.inputValue('#arbConfig'),'all');
    const name=await a.evaluate(([sk,ck])=>{
      const s=JSON.parse(localStorage.getItem(sk)),c=JSON.parse(localStorage.getItem(ck));
      s.rolls.warframe=c.categories.warframe[5];s.locks=['warframe'];
      for(const key in c.categories)c.categories[key]=c.categories[key].slice(0,1);
      localStorage.setItem(sk,JSON.stringify(s));localStorage.setItem(ck,JSON.stringify(c));
      localStorage.setItem('codex-tools-default-page-v1','relic');
      return s.rolls.warframe.name;
    },[settings,catalog]);
    await open(a,'loadout');
    await a.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).categories.primary.length>=75,catalog);
    const restored=await a.evaluate(k=>JSON.parse(localStorage.getItem(k)),settings);
    assert.equal(restored.rolls.warframe.name,name);
    assert.deepEqual(restored.locks,['warframe']);
    // A valid refresh missing one family must preserve its roll and lock.
    const reduced=await a.evaluate(k=>JSON.parse(localStorage.getItem(k)),catalog);
    for(const [category,label] of [['warframe','Brysko'],['primary','Vondar'],['melee','Dabormu'],['melee','Rain & Shine']]){
      assert.equal(reduced.categories[category].filter(i=>i.name===label).length,1);
    }
    reduced.categories.warframe=reduced.categories.warframe.filter(i=>i.name!==name);
    await a.route('**/data/loadouts.json',r=>r.fulfill({json:reduced}),{times:1});
    await a.locator('#lrRefresh').click();
    await a.waitForFunction(([k,n])=>!document.querySelector('#lrRefresh').disabled&&
      !JSON.parse(localStorage.getItem(k)).categories.warframe.some(i=>i.name===n),[catalog,name]);
    const preserved=await a.evaluate(k=>JSON.parse(localStorage.getItem(k)),settings);
    assert.equal(preserved.rolls.warframe.name,name);
    assert.deepEqual(preserved.locks,['warframe']);
    const share=Buffer.from(JSON.stringify({rank:0,w:0,c:3,sel:[11,8,10,30]})).toString('base64url');
    await a.goto(url+'#setup='+share);
    await a.waitForFunction(()=>document.documentElement.dataset.calculatorView==='riven'&&document.querySelector('#toolStatus').textContent.includes('loaded'));
    assert.equal(await a.evaluate(()=>setupSnapshot().rank),0);
    await a.evaluate(()=>document.querySelector('#shareWelcomeClose').click());
    await a.locator('#cfg button').nth(1).click();
    assert.deepEqual(await a.evaluate(()=>setupSnapshot().sel),[11,8,30]);
    await a.locator('#cfg button').nth(3).click();
    assert.deepEqual(await a.evaluate(()=>setupSnapshot().sel),[11,8,-1,30]);
    await a.locator('#rivenApp [data-calc-back]').click();
    assert.equal(new URL(a.url()).hash,'');
    await a.locator('[data-open-calculator="relic"]').click();
    await a.locator('#relicApp [data-calc-back]').click();
    await a.locator('#calculatorHome').waitFor({state:'visible'});
    await a.evaluate(()=>{
      const original=Storage.prototype.setItem;
      try{
        Storage.prototype.setItem=()=>{throw new DOMException('Full','QuotaExceededError')};
        window.codexPreferences.write('codex-test','value');
      }finally{Storage.prototype.setItem=original}
    });
    assert(await a.locator('#storageWarning').isVisible());
    // This test isolates manual handoff from automatic favorite monitoring.
    await a.evaluate(()=>localStorage.removeItem('codex-fissure-favorites-v1'));
    // Both directions must retain the latest active mission if the second feed fails.
    const world='https://api.warframestat.us/pc',fissures=world+'/fissures';
    const mission=node=>({id:node,node,tier:'Lith',missionType:'Capture',isHard:false,isStorm:false,
      activation:new Date(Date.now()-60000).toISOString(),expiry:new Date(Date.now()+3600000).toISOString()});
    let phase='joy',faction='corpus',worldAvailable=true,standalone;
    await a.route(world,r=>worldAvailable?r.fulfill({json:{timestamp:new Date().toISOString(),fissures:[mission('Dashboard node')],
      duviriCycle:{state:phase,expiry:mission('').expiry},zarimanCycle:{state:faction,expiry:mission('').expiry}}}):r.abort());
    await a.route(fissures,r=>standalone?r.fulfill({json:standalone}):r.abort());
    await open(a,'dashboard');
    assert.equal(await a.locator('#dashIntro[open]').count(),0,'The Dashboard tip belongs only to the first launch');
    const cycle=a.locator('[data-panel=cycles]'),dash=a.locator('[data-panel=fissures]');
    await dash.filter({hasText:'Dashboard node'}).waitFor();
    phase='unrecognized';faction='grineer';
    await a.locator('#dashRefresh').click();
    await cycle.filter({hasText:'Grineer'}).waitFor();
    assert.match(await cycle.innerText(),/Joy/);
    await open(a,'fissures');
    const fxRows=a.locator('#fxRows');
    await fxRows.filter({hasText:'Dashboard node'}).waitFor();
    standalone=[mission('Standalone node')];
    await a.locator('#fxRefresh').click();
    await fxRows.filter({hasText:'Standalone node'}).waitFor();
    worldAvailable=false;
    await open(a,'dashboard');
    await dash.filter({hasText:'Standalone node'}).waitFor();
    standalone=[];await open(a,'fissures');
    await a.waitForFunction(()=>!document.querySelector('#fxRefresh').disabled);
    await fxRows.filter({hasText:'Standalone node'}).waitFor();
    // A second source must confirm the empty list before clearing both views.
    await a.route('**/api/rotations',r=>r.fulfill({headers:{'access-control-allow-origin':'*'},
      json:{time:Date.now(),emptyConfirmed:true,fissures:[],syndicateMissions:[]}}));
    await a.locator('#fxRefresh').click();
    await a.waitForFunction(()=>document.querySelector('#fxRows p')&&!document.querySelector('#fxRefresh').disabled);
    await open(a,'dashboard');
    await a.waitForFunction(()=>!document.querySelector('[data-panel=fissures] .dash-row')&&!document.querySelector('#dashRefresh').disabled);
    assert.deepEqual(errors,[]);
  }finally{await ctx.close()}
}
