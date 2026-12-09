import assert from 'node:assert/strict';

export default async function relic({$,wait}){
  for(const bad of ['0','1.5','1000','']){
    await $('#relicRuns').fill(bad);
    assert.equal(await $('#relicRuns').getAttribute('aria-invalid'),'true');
    assert.equal(await $('#relicTotal').textContent(),'—');
  }
  await $('#relicRuns').fill('2');await wait(()=>document.querySelector('#relicTotal').textContent.includes('56.95'));
}
