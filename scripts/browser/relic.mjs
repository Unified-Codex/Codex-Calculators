import assert from 'node:assert/strict';

export default async function relic({$,wait,page}){
  for(const bad of ['0','1.5','1000','']){
    await $('#relicRuns').fill(bad);
    assert.equal(await $('#relicRuns').getAttribute('aria-invalid'),'true');
    assert.equal(await $('#relicTotal').textContent(),'—');
  }
  await $('#relicRuns').fill('2');await wait(()=>document.querySelector('#relicTotal').textContent.includes('56.95'));
  assert.equal(await $('#relicExpected').textContent(),'0.6878');
  await $('#relicRuns').fill('999');
  assert.equal(await $('#relicTotal').textContent(),'99.99%');
  const restored=await page.evaluate(()=>{
    const key='codex-calcs-relic-settings-v1',bad={toString:null};
    const value=JSON.stringify({rarity:bad,refine:bad,squad:bad,runs:bad});
    localStorage.setItem(key,value);
    window.dispatchEvent(new StorageEvent('storage',{key,storageArea:localStorage,newValue:value}));
    return ['relicRarity','relicRefinement','relicSquad','relicRuns'].map(id=>document.getElementById(id).value);
  });
  assert.deepEqual(restored,['rare','radiant','4','1']);
  await $('#relicRuns').fill('2');
}
