import assert from 'node:assert/strict';

async function odds({$,page}){
  // Add known rows to this response only, after decoding either catalog format.
  // The normal catalog validator, search, filters and result renderer still run.
  // A distinct context keeps the reference Focus Fire rate stable across updates.
  const examples=[
    ['Enemy Drops','Alliance Clotholyst','Focus Fire',0.54,3,'Mod','0.0162%'],
    ['Enemy Drops','Rare enemy','Tiny mod',0.01,0.01,'Mod','0.000001%'],
    ['Enemy Drops','High table','Capped mod',50,75,'Mod','37.50%'],
    ['Enemy Drops','Uncommon Corpus Storage Container','Container mod',37.94,5,'Mod','1.897%'],
    ['Enemy Drops','Orm Gox','Railjack mod',51.52,15,'Mod','7.728%'],
    ['Enemy Drops','Test enemy','Repeated mod',7.52,100,'Mod','7.52%'],
    ['Enemy Drops','Scyto Raknoid','Calda Toroid',100,20,'Resource','20.00%'],
    ['Enemy Drops','Unlisted table','Conditional mod',25,null,'Mod','25.00%'],
    ['Missions','Mercury','One percent',1,null,'','1.00%'],
    ['Relics','Radiant','Certain reward',100,null,'','100.00%'],
    ['Bounties','Stage','Near certain',99.9999,null,'','99.9999%'],
    ['Dynamic Rewards','Rotation','Small roll',0.0001,null,'','0.0001%'],
    ['Keys','Cache','Fractional roll',1.125,null,'','1.125%'],
    ['Sorties','Daily','Quarter roll',25,null,'','25.00%']
  ];
  assert.equal(await $('#dropsApp .dd-search-panel [data-category], #ddCategories').count(),0);
  assert.deepEqual(await $('#dropsApp .dd-search-panel select').evaluateAll(nodes=>nodes.map(n=>n.id)),
    ['ddScope','ddSort','ddMinimum']);
  await page.evaluate(examples=>{
    const decode=window.decodeCodexDrops;
    window.decodeCodexDrops=payload=>{
      window.decodeCodexDrops=decode;
      const catalog=decode(payload);
      for(const [category,source,item,conditional,table,kind] of examples){
        catalog.sections?.push([catalog.rows.length,source]);
        catalog.rows.push([category,source,'Odds fixture',item,conditional,'',table,kind]);
        catalog.coverage[category]++;
        if(item==='Repeated mod'){
          catalog.rows.push(catalog.rows.at(-1).slice());
          catalog.coverage[category]++;
        }
      }
      return catalog;
    };
  },examples);
  await $('#ddRefresh').click();
  await $('#ddRefresh:enabled').waitFor();
  await $('#ddSearch').fill('Odds fixture');
  const entries=$('#ddResults .dd-entry');
  const card=item=>entries.filter({has:page.getByRole('heading',{name:item,exact:true})});
  const trigger=item=>card(item).locator('button.dd-rate');
  const modal=$('#ddChance');
  const rows=$('#ddChanceRows .dd-odds-row');
  const focus=trigger('Focus Fire');
  const open=async(item,key)=>{
    const button=trigger(item);
    if(key)await button.press(key);else await button.click();
    await modal.waitFor();
    assert(await modal.evaluate(d=>d.matches(':modal')&&d.contains(document.activeElement)));
    assert(await modal.evaluate(d=>{
      const r=d.getBoundingClientRect();
      return r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1&&d.scrollWidth<=d.clientWidth+1;
    }),'Odds dialog overflows the viewport');
  };
  const close=async(item,method='Escape')=>{
    if(method==='button')await $('#ddChanceClose').click();
    else if(method==='outside')await page.mouse.click(1,1);
    else await page.keyboard.press(method);
    await modal.waitFor({state:'hidden'});
    await $('#ddResults button.dd-rate:focus').waitFor();
    assert(await trigger(item).evaluate(button=>button===document.activeElement),'Return focus to '+item);
  };
  const compare=async(rates,unit)=>{
    assert.equal(await rows.count(),rates.length);
    for(const [i,[percent,oneIn]] of rates.entries()){
      const row=rows.nth(i);
      assert.equal(await row.getAttribute('data-mode'),['base','steel','booster','both'][i]);
      assert.equal(await row.locator('.dd-odds-percent').textContent(),percent);
      const ratio=(await row.locator('.dd-odds-ratio').innerText()).replace(/\s+/g,' ');
      assert.equal(ratio.replace(/^≈ /,''),percent==='100.00%'?'1 in 1':'1 in '+oneIn+' '+unit);
    }
  };
  await focus.waitFor();
  assert.equal(await entries.count(),examples.length);
  await $('#ddScope').selectOption('item');
  await $('#ddResults .dd-empty').waitFor();
  await $('#ddScope').selectOption('source');
  assert.equal(await entries.count(),examples.length,'One source query must include all reward tables');
  await $('#ddScope').selectOption('all');
  for(const [,,item,,,,rate] of examples)assert.equal(await trigger(item).locator('strong').textContent(),rate,item);
  // Moving to the next rate before the close event must not lose a Space press.
  assert(await modal.evaluate(async dialog=>{
    const [first,second]=document.querySelectorAll('#ddResults button.dd-rate');
    first.focus();
    first.click();
    if(!dialog.open)return false;
    const closed=new Promise(done=>dialog.addEventListener('close',done,{once:true}));
    dialog.close();
    second.focus();
    await closed;
    return document.activeElement===second;
  }),'Closing the previous odds dialog stole focus from the next result');
  // A locale refresh can replace the original trigger before the dialog closes.
  await open('Focus Fire','Enter');
  await page.evaluate(()=>document.dispatchEvent(new Event('codex-language-changed')));
  await close('Focus Fire');
  // Close two different results before the browser delivers either close event.
  assert(await modal.evaluate(async dialog=>{
    const [first,second]=document.querySelectorAll('#ddResults button.dd-rate');
    for(const button of [first,second]){
      button.focus();
      button.click();
      if(!dialog.open)return false;
      dialog.close();
    }
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
    return document.activeElement===second;
  }),'Rapid closes must return focus to the last rate button');
  const components=card('Focus Fire').locator('.dd-breakdown');
  assert.deepEqual((await components.innerText()).match(/[\d.]+%/g),['3.00%','0.54%']);
  await open('Focus Fire');
  assert.equal(await $('#ddChanceTitle').textContent(),'Focus Fire');
  assert.match(await $('#ddChanceSource').textContent(),/Alliance Clotholyst/);
  assert.deepEqual(await $('#ddChanceMath strong').allTextContents(),['3.00%','0.54%','0.0162%']);
  assert.deepEqual(await rows.locator('.dd-odds-factor').allTextContents(),['2×','2×','4×']);
  await compare([['0.0162%','6,173'],['0.0324%','3,086'],['0.0324%','3,086'],['0.0648%','1,543']],'kills');
  assert((await rows.locator('.dd-odds-ratio').allTextContents()).every(t=>t.includes('≈')));
  await close('Focus Fire','button');
  assert.equal(await focus.locator('strong').innerText(),'0.0162%');
  await components.locator('.dd-times').click();
  await modal.waitFor();
  assert.equal(await $('#ddChanceTitle').textContent(),'Focus Fire');
  await close('Focus Fire');
  await open('Tiny mod','Enter');
  await compare([['0.000001%','100,000,000'],['0.000002%','50,000,000'],['0.000002%','50,000,000'],['0.000004%','25,000,000']],'kills');
  await close('Tiny mod');
  await open('Capped mod','Space');
  assert.deepEqual(await rows.locator('.dd-odds-percent').allTextContents(),['37.50%','50.00%','50.00%','50.00%']);
  await close('Capped mod','outside');
  assert.match(await trigger('Container mod').innerText(),/Per reward roll/i);
  assert.doesNotMatch(await trigger('Container mod').getAttribute('aria-label'),/per enemy/i);
  await open('Container mod');
  await compare([['1.897%','52.71']],'reward rolls');
  assert.match(await $('#ddChanceMath').innerText(),/Per reward roll/i);
  await close('Container mod');
  await open('Railjack mod');
  assert.deepEqual(await rows.evaluateAll(nodes=>nodes.map(node=>node.dataset.mode)),['base','booster']);
  assert.deepEqual(await rows.locator('.dd-odds-percent').allTextContents(),['7.728%','15.456%']);
  assert.match(await $('#ddChanceNote').innerText(),/no mod bonus in Railjack/i);
  await close('Railjack mod');
  await open('Repeated mod');
  assert.match(await $('#ddChanceNote').innerText(),/2 identical slots/i);
  await close('Repeated mod');
  for(const [item,rate,oneIn,unit,approximate=false] of [
    ['Calda Toroid','20.00%','5','kills'],['Conditional mod','25.00%','4','drops'],
    ['One percent','1.00%','100','reward rolls'],['Certain reward','100.00%','1','reward rolls'],
    ['Near certain','99.9999%','1.000001','reward rolls',true],
    ['Small roll','0.0001%','1,000,000','reward rolls'],
    ['Fractional roll','1.125%','88.89','reward rolls',true],
    ['Quarter roll','25.00%','4','reward rolls']
  ]){
    await open(item);
    await compare([[rate,oneIn]],unit);
    assert.equal((await rows.innerText()).includes('≈'),approximate);
    assert.equal(await $('#ddChanceMath').isVisible(),unit==='kills');
    if(item==='Conditional mod')assert.match(await $('#ddChanceNote').innerText(),/table chance is unknown/i);
    await close(item);
  }
  await $('#ddSort').selectOption('low');
  assert.equal(await entries.first().locator('h3').innerText(),'Tiny mod');
  assert.equal(await entries.last().locator('h3').innerText(),'Conditional mod');
  await $('#ddMinimum').selectOption('1');
  for(const item of ['Tiny mod','Focus Fire','Small roll','Conditional mod'])assert.equal(await card(item).count(),0);
  assert.equal(await card('One percent').count(),1);
  await $('#ddMinimum').selectOption('0');
  await $('#ddSort').selectOption('relevance');
  // Check the actual translated dialog, including the RTL layout, while
  // keeping a precise percentage and the same four comparison rows.
  for(const lang of ['es','fr','de','it','pl','zh','zh-Hant','ru','ja','ar','pt','ko','tr','uk','th','auto']){
    await page.selectOption('#rivenLanguage',lang,{force:true});
    const code=lang==='auto'?'en':lang;
    await page.waitForFunction(code=>document.documentElement.lang===code&&
      !document.getElementById('rivenLanguage').hasAttribute('aria-busy'),code);
    assert(await $('#dropsApp .dd-results-head').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Drop controls overflow in '+code);
    await open('Focus Fire','Enter');
    const labels=await page.evaluate(code=>window.codexDropChanceLabels[code].split('|'),code);
    assert.equal(await $('#ddChanceLabel').textContent(),labels[0]);
    assert.equal(await $('#ddChanceClose').getAttribute('aria-label'),labels[1]);
    assert.equal(await $('#ddChanceHint').textContent(),labels[13]);
    assert.equal(await $('#ddChanceNote').textContent(),'');
    assert(await $('#ddChanceNote').isHidden());
    assert.deepEqual(await rows.locator('.dd-odds-factor').allTextContents(),['2×','2×','4×']);
    assert.deepEqual(await rows.locator('.dd-odds-percent').allTextContents(),['0.0162%','0.0324%','0.0324%','0.0648%']);
    await close('Focus Fire');
  }
  await open('Focus Fire');
  await page.goBack();
  await $('#calculatorHome').waitFor();
  assert(!await modal.evaluate(d=>d.open),'Navigating away left the modal active');
  await $('[data-open-calculator="drops"]').click();
  await focus.waitFor();
  assert.equal(await $('#ddSearch').inputValue(),'Odds fixture');
  // A refresh which completes while a popup is visible must retire old odds.
  await open('Focus Fire');
  await page.evaluate(()=>document.getElementById('ddRefresh').click());
  await modal.waitFor({state:'hidden'});
  await $('#ddRefresh:enabled').waitFor();
  assert.equal(await entries.count(),0);
}

export default async function drops({$,page,wait,dropRequests}){
  await $('#ddSearch').fill('Calda Toroid');await wait(()=>document.querySelector('#ddResults').textContent.includes('Calda Toroid'));
  assert.equal(dropRequests(),1);
  const layout=await page.evaluate(()=>{
    const box=selector=>document.querySelector('#dropsApp '+selector).getBoundingClientRect();
    const results=box('.dd-results');
    return {
      width:innerWidth,summary:box('.dd-overview').height,heading:box('.dd-results-head h2').height,
      gap:Math.round(box('.dd-entry').top-box('.dd-search-panel').bottom),
      helpBelow:[...document.querySelectorAll('#dropsApp .dd-tip')].every(p=>p.getBoundingClientRect().top>=results.bottom-1),
      rate:box('.dd-rate').width,refresh:box('#ddRefresh').width,count:box('#ddResultCount').width
    };
  });
  assert(layout.rate>0&&layout.refresh>0&&layout.count>0,'Drop rates, update button and result count stay visible');
  if(layout.width<=660){
    assert.equal(layout.summary,0);
    assert(layout.heading<=1&&layout.helpBelow,'Keep mobile help and headings out of the way of rates');
    assert(layout.gap>=0&&layout.gap<=72,'Excess space before the first drop rate: '+layout.gap);
    console.log('Mobile drop results start '+layout.gap+'px below filters at '+layout.width+'px');
  }else if(layout.width>960){
    assert(layout.summary>0&&layout.heading>1&&!layout.helpBelow,'Keep desktop drop summary and tips');
  }
  assert((await $('#ddResults').innerText()).includes('Scyto Raknoid'));
  // Check the displayed enemy odds against both components, without
  // hard-coding today's percentages into tomorrow's catalog release.
  const combined=await $('#ddResults .dd-entry:has(.dd-breakdown)').evaluateAll(entries=>entries.map(entry=>[
    ...entry.querySelector('.dd-breakdown').textContent.match(/[\d.]+%/g),entry.querySelector('.dd-rate strong').textContent
  ]));
  assert(combined.length>0);
  for(const [table,item,rate] of combined){
    const percentage=Number.parseFloat(table)*Number.parseFloat(item)/100;
    assert.match(rate,/^\d+\.\d{2,}%$/);
    assert(Math.abs(Number.parseFloat(rate)-percentage)<=4*Number.EPSILON*percentage,table+' × '+item+' ≠ '+rate);
  }
  if(await $('#ddHotfix').isVisible()){
    for(const [query,result] of [['Meso V21 Relic (Intact)','Lex Prime Blueprint'],['Meso V20 Relic','Owned relics only'],['Ancient Thumper','Rate pending']]){
      await $('#ddSearch').fill(query);
      await $('#ddResults .dd-entry').filter({hasText:result}).first().waitFor();
    }
    assert.match(await $('#ddResults .dd-entry').filter({hasText:'Vespidae Lashalus'}).first().innerText(),/100\.00%/);
    assert.equal(await $('#ddResults .dd-entry').filter({hasText:'Rate pending'}).locator('button.dd-rate').count(),0);
  }
  await $('#ddSearch').fill('Gravimag');
  await $('#ddResults .dd-entry').filter({hasText:'First Completion'}).first().waitFor();
  assert.match(await $('#ddResults').innerText(),/PROFIT-TAKER - PHASE 3/i);
  await $('#ddSearch').fill('270000X Chips');
  const chips=$('#ddResults .dd-entry').filter({hasText:'Tau Fornax Docks'});
  await chips.nth(1).waitFor();
  assert.equal(await chips.count(),2);
  assert.notEqual(await chips.first().innerText(),await chips.nth(1).innerText());
  await $('#ddSearch').fill('Brysko Systems');
  await $('#ddResults .dd-entry').filter({hasText:'Brysko Systems Blueprint'}).first().waitFor();
  assert.match(await $('#ddResults').innerText(),/13.89%/);
  for(const [hub,area] of [['Lastbloom Lounge','Casino'],['Manifold 90-BF','Docks'],['Elder Rustgarden','Junkyard']]){
    await $('#ddSearch').fill(hub);
    await wait(()=>document.querySelector('#ddResults .dd-entry'));
    await $('#ddResults .dd-entry-source').first().filter({hasText:'Tau Fornax '+area}).waitFor();
  }
  await $('#ddSearch').fill('zzzzzz-no-result');
  await wait(()=>document.querySelector('#ddMore').hidden&&document.querySelector('#ddResults .dd-empty'));
  // Clearing a pending search renders immediately. Its old timer must not
  // discard the second page or destroy keyboard focus after Show more.
  const expanded=await page.evaluate(async()=>{
    const field=document.getElementById('ddSearch');
    field.value='Prime';field.dispatchEvent(new Event('input'));
    document.getElementById('ddClear').click();
    document.getElementById('ddMore').click();
    const first=document.querySelector('#ddResults .dd-entry');
    await new Promise(done=>setTimeout(done,200));
    return [first.isConnected,document.querySelectorAll('#ddResults .dd-entry').length];
  });
  assert.deepEqual(expanded,[true,100],'A pending search must not replace the expanded result set');
  await odds({$,page});
  // A corrected device clock must not leave a future-dated entry fresh indefinitely.
  await page.evaluate(()=>{
    const read=window.codexPublicCatalog;
    window.codexPublicCatalog=async(name,...args)=>{
      if(name!=='drops')return read(name,...args);
      window.codexPublicCatalog=read;
      const response=await read(name,...args);
      const headers=new Headers(response.headers);
      headers.set('X-Codex-Cached-At',String(Date.now()+7*86400000));
      return new Response(response.body,{headers});
    };
    document.querySelector('#ddRefresh').click();
  });
  await $('#ddRefresh:enabled').waitFor();
  const before=dropRequests();
  await $('#dropsApp [data-calc-back]').click();
  await $('[data-open-calculator="drops"]').click();
  await $('#ddRefresh:enabled').waitFor();
  assert.equal(dropRequests(),before+1);
}
