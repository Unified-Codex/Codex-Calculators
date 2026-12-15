import assert from 'node:assert/strict';
export default async function({page,$,overflow}){
  const calls=[],frames=await page.evaluate(()=>window.invigorationsData.frames);
  const predict=$('#invRun'),name=$('#invName'),mode=$('#invMode'),cards=$('#invWeeks article');
  let broken=false,unlisted=false,missingCurrent=false;
  const future='/Lotus/Powersuits/Future/FutureBaseSuit';
  assert.equal(frames.Narin,'/Lotus/Powersuits/Duelist/DuelistBaseSuit');
  assert.equal(frames.Brysko,'/Lotus/Powersuits/Brysko/BryskoBaseSuit');
  await page.route('https://oracle.browse.wf/invigorations?*',async route=>{
    const req=JSON.parse(decodeURIComponent(route.request().url().split('?')[1]));
    calls.push(req);
    const upgrade=(type,key)=>'/Lotus/Upgrades/Invigorations/'+type+'/'+type+'Invigoration'+key;
    const suits=(req.p?['Valkyr','Revenant','Excalibur']:['Harrow','Garuda','Limbo']).map(f=>frames[f]);
    const json={suits,offensiveUpgrades:['PowerDuration','MeleeCritChance','MeleeDamage'].map(k=>upgrade('Offensive',k)),
      defensiveUpgrades:['Armor','PowerEfficiency','Energy'].map(k=>upgrade('Utility',k))};
    if(unlisted&&!req.p){suits[1]=future;json.offensiveUpgrades[2]=upgrade('Offensive','FutureBoost')}
    await route.fulfill({json:broken||missingCurrent&&!req.p?{suits:[]}:json,headers:{'access-control-allow-origin':'*'}});
  });
  const ready=()=>cards.nth(5).waitFor();
  assert.equal(await cards.count(),0);
  await name.fill('Test_Tenno#123');await predict.click();await ready();
  assert.deepEqual(calls[0],{n:'Test_Tenno',s:[],p:false});
  assert.deepEqual(calls[1],{n:'Test_Tenno',s:[frames.Harrow,frames.Garuda,frames.Limbo],p:true});
  assert.match(await cards.nth(2).innerText(),/Limbo/);
  assert.equal(await page.evaluate(()=>localStorage.getItem('codex-invigorations-v1')),null);
  await $('#invCorrect').click();
  assert.equal(await mode.inputValue(),'current');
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
  assert.equal(calls.at(-1).n,'Unified_Codex');
  assert(await overflow()<=3);
  await $('#invCodex').click();
  assert.equal(await $('#invUser').innerText(),'Test_Tenno');
  assert.equal(await name.inputValue(),'Test_Tenno#123');
  await $('#invRemember').uncheck();
  await mode.selectOption('previous');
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
  broken=true;await predict.click();
  await $('#invStatus').filter({hasText:'unavailable'}).waitFor();
  assert.equal(await $('#invResults').isVisible(),false);
  // Monday UTC boundaries and screenshot evidence must remain independent of the test date.
  const audit=await page.evaluate(async()=>{
    const m=window.invigorationsModel,now=m.anchor;
    const saved={name:'Player',week:now,mode:'current',slots:['Mag','Frost','Ash']};
    const data=await m.predict({name:'Unified_Codex',mode:'auto',now,slots:[]});
    const after=await m.predict({name:'Unified_Codex',mode:'auto',now:now+m.week,slots:[]});
    return [m.start(now-1)===now-m.week,m.start(now)===now,m.history(saved,now+m.week).mode,
      m.history(saved,now+2*m.week),data.source,m.suitNames(data.offers),m.suitNames(data.next),after.source,after.next];
  });
  assert.deepEqual(audit,[true,true,'previous',null,'verified',['Harrow','Garuda','Wukong'],['Valkyr','Revenant','Excalibur'],'forecast',null]);
  assert.deepEqual(calls.at(-2).s,confirmed);
  assert(await overflow()<=3);
}
