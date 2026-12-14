import assert from 'node:assert/strict';

export default async function drops({$,page,wait,dropRequests}){
  await $('#ddSearch').fill('Calda Toroid');await wait(()=>document.querySelector('#ddResults').textContent.includes('Calda Toroid'));
  assert.equal(dropRequests(),1);
  assert((await $('#ddResults').innerText()).includes('Scyto Raknoid'));
  // Check the displayed enemy odds against both components, without
  // hard-coding today's percentages into tomorrow's catalog release.
  const combined=await $('#ddResults .dd-entry:has(.dd-breakdown)').evaluateAll(entries=>entries.map(entry=>{
    const [table,item]=[...entry.querySelectorAll('.dd-breakdown span:not(.dd-times)')].map(el=>Number(el.textContent.match(/[\d.]+(?=%)/)[0]));
    return [table,item,entry.querySelector('.dd-rate strong').textContent];
  }));
  assert(combined.length>0);
  for(const [table,item,rate] of combined){
    const percentage=table*item/100;
    if(percentage>=.01&&percentage<=99.99)assert(Math.abs(Number.parseFloat(rate)-percentage)<.005001);
  }
  if(await $('#ddHotfix').isVisible()){
    for(const [query,result] of [['Meso V21 Relic (Intact)','Lex Prime Blueprint'],['Meso V20 Relic','Owned relics only'],['Ancient Thumper','Rate pending']]){
      await $('#ddSearch').fill(query);
      await $('#ddResults .dd-entry').filter({hasText:result}).first().waitFor();
    }
    assert.match(await $('#ddResults .dd-entry').filter({hasText:'Vespidae Lashalus'}).first().innerText(),/100\.00%/);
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
  await $('#ddCategories [data-category="Bounties"]').click();
  for(const [hub,area] of [['Lastbloom Lounge','Casino'],['Manifold 90-BF','Docks'],['Elder Rustgarden','Junkyard']]){
    await $('#ddSearch').fill(hub);
    await wait(()=>document.querySelector('#ddResults .dd-entry'));
    await $('#ddResults .dd-entry-source').first().filter({hasText:'Tau Fornax '+area}).waitFor();
  }
  await $('#ddSearch').fill('zzzzzz-no-result');
  await wait(()=>document.querySelector('#ddMore').hidden&&document.querySelector('#ddResults .dd-empty'));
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
