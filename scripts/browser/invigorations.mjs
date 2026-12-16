import assert from 'node:assert/strict';
export default async function({page,$,overflow}){
  const calls=[],frames=await page.evaluate(()=>window.invigorationsData.frames);
  const predict=$('#invRun'),name=$('#invName'),mode=$('#invMode'),cards=$('#invWeeks article');
  const platform=$('#invPlatform'),tag=$('#invTag');
  const primary=$('#invPrimary'),accuracy=$('#invAccuracy');
  assert.match(await $('#calcChoiceTitle-invigorations').textContent(),/\(Beta\)/);
  assert.match(await $('#invTitle').innerText(),/\(Beta\)/);
  assert(await accuracy.isHidden());
  assert(await primary.isVisible());
  assert.match(await primary.innerText(),/multiple platforms.*primary account/i);
  assert.equal(await name.getAttribute('aria-describedby'),'invPrimary');
  assert.equal(await platform.getAttribute('aria-describedby'),'invPrimary');
  let broken=false,unlisted=false,missingCurrent=false,distinct=false,tagDown=false;
  const future='/Lotus/Powersuits/Future/FutureBaseSuit';
  assert.equal(frames.Narin,'/Lotus/Powersuits/Duelist/DuelistBaseSuit');
  assert.equal(frames.Brysko,'/Lotus/Powersuits/Brysko/BryskoBaseSuit');
  await page.route('https://oracle.browse.wf/invigorations?*',async route=>{
    const req=JSON.parse(decodeURIComponent(route.request().url().split('?')[1]));
    calls.push(req);
    if(req.s.includes(frames.Brysko))return route.fulfill({body:'bad request',headers:{'access-control-allow-origin':'*'}});
    const upgrade=(type,key)=>'/Lotus/Upgrades/Invigorations/'+type+'/'+type+'Invigoration'+key;
    const suits=(req.p?['Valkyr','Revenant','Excalibur']:['Harrow','Garuda','Limbo']).map(f=>frames[f]);
    const json={suits,offensiveUpgrades:['PowerDuration','MeleeCritChance','MeleeDamage'].map(k=>upgrade('Offensive',k)),
      defensiveUpgrades:['Armor','PowerEfficiency','Energy'].map(k=>upgrade('Utility',k))};
    if(distinct&&req.n==='Test_Tenno#077')json.offensiveUpgrades[0]=upgrade('Offensive','PowerRange');
    if(distinct&&req.n==='Test_Tenno\uE002')json.offensiveUpgrades[0]=upgrade('Offensive','PowerStrength');
    if(unlisted&&!req.p){suits[1]=future;json.offensiveUpgrades[2]=upgrade('Offensive','FutureBoost')}
    await route.fulfill({json:broken||missingCurrent&&!req.p||tagDown&&req.n==='Test_Tenno#077'?{suits:[]}:json,headers:{'access-control-allow-origin':'*'}});
  });
  const ready=()=>cards.nth(5).waitFor();
  assert.equal(await cards.count(),0);
  await name.fill('Test_Tenno#123');await predict.click();await ready();
  assert(await accuracy.isVisible());
  assert.match(await accuracy.innerText(),/Warframes are often incorrect.*buffs should be accurate.*in-game name and platform.*Hildryn or Lavos/i);
  assert(await accuracy.evaluate(note=>note.getBoundingClientRect().bottom<=document.getElementById('invWeeks').getBoundingClientRect().top+1));
  assert.deepEqual(calls[0],{n:'Test_Tenno',s:[],p:false});
  assert.deepEqual(calls[1],{n:'Test_Tenno',s:[frames.Harrow,frames.Garuda,frames.Limbo],p:true});
  assert.match(await cards.nth(2).innerText(),/Limbo/);
  assert.equal(await page.evaluate(()=>localStorage.getItem('codex-invigorations-v1')),null);
  await $('#invCorrect').click();
  assert.equal(await mode.inputValue(),'current');
  assert(await primary.isVisible());
  assert.equal(await $('#invSlot1').inputValue(),'Harrow');
  await $('#invSlot3').selectOption('Harrow');await predict.click();
  assert.match(await $('#invStatus').innerText(),/three different/);
  assert.equal(calls.length,2);
  await $('#invSlot3').selectOption('Wukong');await $('#invRemember').check();
  await predict.click();await ready();
  const confirmed=[frames.Harrow,frames.Garuda,frames.Wukong];
  assert.deepEqual(calls.at(-1).s,confirmed);
  assert.match(await cards.nth(2).innerText(),/Wukong/);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('codex-invigorations-v1')).slots[2]),'Wukong');
  // Simulate a second tab opting out just before this prediction completes.
  await page.evaluate(()=>localStorage.removeItem('codex-invigorations-v1'));
  await predict.click();await ready();
  assert.equal(await page.evaluate(()=>localStorage.getItem('codex-invigorations-v1')),null);
  assert(!await $('#invRemember').isChecked());
  await $('#invRemember').check();
  await page.evaluate(()=>{
    const key='codex-invigorations-v1';
    localStorage.removeItem(key);
    window.dispatchEvent(new StorageEvent('storage',{key,storageArea:localStorage}));
  });
  assert(!await $('#invRemember').isChecked());
  assert.equal(await name.inputValue(),'Test_Tenno#123');
  missingCurrent=true;
  await predict.click();
  await cards.first().filter({hasText:'Unknown'}).waitFor();
  assert.match(await cards.first().innerText(),/Harrow/);
  assert.match(await cards.nth(3).innerText(),/Valkyr/);
  missingCurrent=false;
  await $('#invCodex').click();await ready();
  assert.equal(await $('#invUser').innerText(),'Unified_Codex');
  assert(await accuracy.isVisible(),'The public Codex forecast needs the same accuracy note');
  assert.equal(calls.at(-1).n,'Unified_Codex');
  assert(await overflow()<=3);
  await $('#invCodex').click();
  assert.equal(await $('#invUser').innerText(),'Test_Tenno');
  assert.equal(await name.inputValue(),'Test_Tenno#123');
  await $('#invRemember').uncheck();
  await mode.selectOption('previous');
  assert(await primary.isVisible());
  for(const [i,f] of ['Mag','Frost','Ash'].entries())await $('#invSlot'+(i+1)).selectOption(f);
  await predict.click();await ready();
  assert.deepEqual(calls.at(-2),{n:'Test_Tenno',s:[frames.Mag,frames.Frost,frames.Ash],p:false});
  assert.equal(calls.at(-1).s[2],frames.Limbo);
  unlisted=true;await predict.click();await cards.nth(1).filter({hasText:'Unknown'}).waitFor();
  assert.match(await cards.nth(0).innerText(),/Harrow/);
  assert.match(await cards.nth(2).innerText(),/Limbo/);
  assert.match(await cards.nth(2).innerText(),/Unknown/);
  assert.equal(calls.at(-1).s[1],future);
  unlisted=false;
  await $('#invSlot3').selectOption('Brysko');await predict.click();
  await $('#invStatus').filter({hasText:'rejected this frame history'}).waitFor();
  assert(await $('#invResults').isHidden());
  await $('#invSlot3').selectOption('Ash');
  broken=true;await predict.click();
  await $('#invStatus').filter({hasText:'unavailable'}).waitFor();
  assert.equal(await $('#invResults').isVisible(),false);
  assert(await accuracy.isHidden());
  // Only an observed rotation can seed the public shortcut. A stale forecast must
  // never become a saved visit, a name-only result, or an outage fallback.
  const offline=await page.evaluate(async()=>{
    const m=window.invigorationsModel;
    const opts={name:'Unified_Codex',mode:'auto',slots:[],publicView:true,now:m.anchor};
    const data=await m.predict(opts);
    const unavailable=await m.predict({...opts,now:m.anchor+m.week}).then(()=>false,()=>true);
    return [data.source,m.suitNames(data.offers),data.next,unavailable];
  });
  assert.deepEqual(offline,['verified',['Harrow','Garuda','Wukong'],null,true]);
  assert.deepEqual(calls.at(-1).s,confirmed);
  broken=false;
  const audit=await page.evaluate(async()=>{
    const m=window.invigorationsModel,now=m.anchor;
    const saved={name:'Player',week:now,mode:'current',slots:['Mag','Frost','Ash']};
    const opts={name:'Unified_Codex',mode:'auto',slots:[],publicView:true,now:now+m.week};
    const after=await m.predict(opts),later=await m.predict({...opts,now:now+2*m.week});
    const manual=await m.predict({...opts,publicView:false});
    return [m.start(now-1)===now-m.week,m.start(now)===now,m.history(saved,now+m.week).mode,
      m.history(saved,now+3*m.week).slots,m.history({...saved,mode:'previous'},now+2*m.week).mode,
      m.history(saved,now-m.week),m.history({...saved,week:now-1},now),m.history({...saved,mode:'auto'},now),
      after.source,after.prior,later.source,later.prior,manual.source,manual.prior];
  });
  assert.deepEqual(audit,[true,true,'previous',['Mag','Frost','Ash'],'previous',null,null,null,
    'forecast',confirmed,'estimate',[],'estimate',[]]);
  assert.deepEqual(calls.at(-6),{n:'Unified_Codex',s:confirmed,p:false});
  assert.deepEqual(calls.at(-2),{n:'Unified_Codex',s:[],p:false});
  assert(await overflow()<=3);

  // Oracle week 670. A change to one frame can change the utility pool for all
  // three slots, including when a correction removes the last energy-free suit.
  const corrections=await page.evaluate(async()=>{
    const m=window.invigorationsModel,now=Date.UTC(2026,11,14);
    const run=async(name,slots,offers)=>(await m.predict({name,now,mode:'current',slots,sample:{offers}})).offers;
    const sample=[['Garuda','PrimaryDamage','Health'],['Sirius & Orion','PrimaryCritChance','EnergyRegen'],['Excalibur','PowerDuration','MovementSpeed']];
    const actual=['Citrine','Temple','Lavos'];
    return [
      await run('Fixture243',actual,sample),
      await run('Fixture125',['Gauss','Hildryn','Ash'],[
        ['Rhino','MeleeCritChance','Armor'],['Follie','PowerRange','Health'],['Nezha','PrimaryCritChance','EnergyRegen']]),
      await run('Fixture1396',['Vauban','Excalibur','Dante'],[
        ['Vauban','PowerRange','ParkourSpeed'],['Lavos','PowerDuration','Jumps'],['Dante','PrimaryCritChance','Health']]),
      await run('DifferentName',actual,sample)
    ];
  });
  assert.deepEqual(corrections[0],[['Citrine','PrimaryDamage','ParkourSpeed'],['Temple','PrimaryCritChance','Jumps'],['Lavos','PowerDuration','MovementSpeed']]);
  assert.deepEqual(corrections.slice(1).map(offers=>offers.map(row=>row[2])),[
    ['HealthRegen','ParkourSpeed','Jumps'],['Health','EnergyRegen','Energy'],[null,null,null]]);
  assert.deepEqual(calls.at(-1),{n:'DifferentName',s:[frames.Citrine,frames.Temple,frames.Lavos],p:true});

  // Checking alternate name formats must use the same frame correction as the cards.
  const matched=await page.evaluate(async()=>{
    const m=window.invigorationsModel;
    const buffs=[['PowerDuration','HealthRegen'],['MeleeCritChance','PowerEfficiency'],['MeleeDamage','Health']];
    const found=await m.matchBuffs({name:'Unified_Codex',platform:'pc',format:'tag',source:'entered',now:m.anchor,
      prior:[],offers:[['Hildryn','PowerRange','Health'],['Garuda','PrimaryDamage','Armor'],['Wukong','MeleeDamage','Jumps']],buffs});
    return found?.format;
  });
  assert.equal(matched,'plain');

  // A pasted platform tag is an identity hint, never a reason to change the
  // Oracle seed by itself. Only a unique match of all six buffs can do that.
  assert.deepEqual(await platform.locator('option').allTextContents(),['PC','PlayStation','Xbox','Nintendo Switch','iOS','Android']);
  assert.deepEqual(await page.evaluate(()=>{
    const m=window.invigorationsModel;
    return Object.keys(m.platforms).map(id=>{
      const a=m.aliases('[DE]Steve',id);
      return [a.tag,m.detect(a.tag),m.detect(a.profile),m.clean(a.profile)];
    });
  }),['277','163','771','561','584','685'].map((n,i)=>{
    const id=['pc','ps','xbox','switch','ios','android'][i];
    return ['[DE]Steve#'+n,id,id,'[DE]Steve'];
  }));
  await name.fill('Test_Tenno#077');
  assert.equal(await platform.inputValue(),'xbox');
  assert.equal(await mode.inputValue(),'auto');
  await predict.click();await ready();
  assert.equal(await tag.innerText(),'Xbox · #077');
  assert.deepEqual(calls.at(-2),{n:'Test_Tenno',s:[],p:false});
  await $('#invCheck summary').click();
  const buffs=$('#invPairs select'),match=$('#invMatch'),feedback=$('#invFeedback');
  const before=calls.length;
  await match.click();await feedback.filter({hasText:'six buffs'}).waitFor();
  assert.equal(calls.length,before);
  for(const [i,key] of ['PowerDuration','Armor','MeleeCritChance','PowerEfficiency','MeleeDamage','Energy'].entries()){
    await buffs.nth(i).selectOption(key);
  }
  await match.click();await feedback.filter({hasText:'No unique match'}).waitFor();
  assert.equal(calls.length,before+2);
  assert(await $('#invPlain').isHidden());
  distinct=true;
  await buffs.first().selectOption('PowerRange');
  await buffs.nth(5).selectOption('Jumps');
  await match.click();await feedback.filter({hasText:'No unique match'}).waitFor();
  assert(await $('#invPlain').isHidden());
  await buffs.nth(5).selectOption('Energy');
  await $('#invRemember').check();
  const start=calls.length;
  await match.click();await feedback.filter({hasText:'All three pairs match'}).waitFor();
  assert.equal(calls.length,start+3,'Check two alternatives and use the winning response for this week');
  assert.equal(calls.slice(start).filter(q=>!q.p&&q.n==='Test_Tenno#077').length,1);
  assert.equal(calls.at(-1).n,'Test_Tenno#077');
  assert.equal(calls.at(-1).p,true);
  assert.match(await cards.first().innerText(),/Ability Range/);
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('codex-invigorations-v1')));
  assert.equal((await saved()).platform,'xbox');
  assert.equal((await saved()).format,'tag');
  assert.equal((await saved()).name,'Test_Tenno');
  assert(await overflow()<=3);
  await $('#invCodex').click();await ready();
  assert.match(await tag.innerText(),/^PC ·/);
  assert.equal(calls.at(-1).n,'Unified_Codex');
  assert.equal((await saved()).platform,'xbox');
  await $('#invCodex').click();
  assert.equal(await tag.innerText(),'Xbox · #077');
  tagDown=true;
  await predict.click();
  await $('#invStatus').filter({hasText:'unavailable'}).waitFor();
  assert.equal((await saved()).format,'tag');
  await $('#invPlain').click();await ready();
  tagDown=false;
  assert.equal(calls.at(-1).n,'Test_Tenno');
  assert.equal((await saved()).format,'plain');
  await $('#invCorrect').click();
  await platform.selectOption('ps');
  assert.equal(await mode.inputValue(),'auto');
  assert.equal(await $('#invSlot1').inputValue(),'');
  assert.equal(await name.inputValue(),'Test_Tenno');
  assert(await $('#invResults').isHidden());
  assert.equal((await saved()).platform,'xbox','Changing inputs must not overwrite a successful prediction');
  await predict.click();await ready();
  assert.equal(await tag.innerText(),'PlayStation · #469');
  assert.equal(calls.at(-1).n,'Test_Tenno');
  assert.equal((await saved()).platform,'ps');
  await $('#invRemember').uncheck();assert.equal(await saved(),null);
  // Pasting the first complete identity after the frames must not discard them.
  await name.fill('');
  await mode.selectOption('current');
  for(const [i,f] of ['Mag','Frost','Ash'].entries())await $('#invSlot'+(i+1)).selectOption(f);
  await name.fill('Test_Tenno#077');
  assert.equal(await platform.inputValue(),'xbox');
  assert.equal(await mode.inputValue(),'current');
  assert.equal(await $('#invSlot3').inputValue(),'Ash');
  missingCurrent=true;
  await predict.click();await ready();
  assert.match(await cards.first().innerText(),/Unknown/);
  missingCurrent=false;
  await $('#invCheck summary').click();
  // Arabic instructions use the in-game left-to-right order, also for buff pairs.
  await buffs.first().waitFor();
  for(const lang of ['ar','auto']){
    await page.evaluate(l=>{const select=document.getElementById('rivenLanguage');select.value=l;select.dispatchEvent(new Event('change',{bubbles:true}))},lang);
    await page.waitForFunction(l=>document.documentElement.lang===l,lang==='auto'?'en':lang);
    for(const selector of ['#invSlots','#invPairs','#invWeeks .iv-cards']){
      const layout=await $(selector).first().evaluate(grid=>{
        const axis=matchMedia('(max-width:740px)').matches?'top':'left';
        return [...grid.children].map(el=>[el.getBoundingClientRect()[axis],getComputedStyle(el).direction]);
      });
      assert.equal(layout.length,3);
      assert(layout[0][0]<layout[1][0]&&layout[1][0]<layout[2][0],selector+' slot order '+lang);
      assert(layout.every(([,dir])=>dir===(lang==='ar'?'rtl':'ltr')),selector+' content direction '+lang);
    }
  }
  for(const [i,key] of ['PowerDuration','Armor','MeleeCritChance','PowerEfficiency','MeleeDamage','Energy'].entries()){
    await buffs.nth(i).selectOption(key);
  }
  await match.click();await feedback.filter({hasText:'All three pairs match'}).waitFor();
  assert.match(await cards.first().innerText(),/Ability Duration/);
  assert.match(await cards.first().innerText(),/Mag/);
  assert.equal(calls.at(-1).n,'Test_Tenno');
  assert.deepEqual(calls.at(-1).s,[frames.Mag,frames.Frost,frames.Ash]);
  await buffs.first().selectOption('PowerStrength');
  await match.click();await feedback.filter({hasText:'All three pairs match'}).waitFor();
  assert.match(await cards.first().innerText(),/Ability Strength/);
  assert.equal(calls.at(-1).n,'Test_Tenno\uE002');
  assert.equal(await $('#invUser').innerText(),'Test_Tenno');
  // The same alias on another platform cannot inherit a verified PC rotation.
  const other=await page.evaluate(async()=>{
    const m=window.invigorationsModel;
    return (await m.predict({name:'Unified_Codex',platform:'ps',mode:'auto',slots:[],now:m.anchor})).source;
  });
  assert.equal(other,'estimate');
  assert(await overflow()<=3);
}
