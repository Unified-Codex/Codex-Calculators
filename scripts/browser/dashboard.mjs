import assert from 'node:assert/strict';
export default async function({$,page,wait,overflow,width}){
  const card=id=>$('#dashGrid [data-panel="'+id+'"]');
  await card('fissures').locator('.dash-row').first().waitFor();
  await wait(()=>!document.getElementById('dashRefresh').disabled);
  assert.equal(await $('#dashGrid .dash-card').count(),20);
  assert.equal(await card('cycles').locator('time').count(),6);
  assert.equal(await card('incursions').locator('.dash-row').count(),6);
  assert.equal(await card('news').locator('a').count(),0);
  assert.equal(await card('arb').locator('.dash-row').count(),3);
  assert.equal(await $('#dashResets time').count(),2);
  assert(await overflow()<=3,'Dashboard horizontal overflow '+width);
  await card('fissures').locator('.dash-tab').nth(2).click();
  await wait(()=>document.querySelector('#dashGrid [data-panel=fissures]').textContent.includes('Fornax'));
  await card('cycles').locator('.dash-fold').click();
  await card('cycles').locator('.dash-row').first().waitFor({state:'hidden'});
  await $('#dashEdit').click();
  await $('#dashOrder [data-panel=cycles] .dash-down').click();
  await $('#dashOrder [data-panel=arb] input').uncheck();
  await $('#dashDone').click();
  await card('arb').waitFor({state:'detached'});
  assert.equal(await $('#dashGrid .dash-card').first().getAttribute('data-panel'),'fissures');
  // A cached world must shed expired rows even when disconnected.
  const expired=await page.evaluate(()=>{
    const cached=JSON.parse(localStorage.getItem('codex-live-data-v1'));
    const now=Math.max(...cached.missions.map(m=>m.end))+1;
    const {cards}=window.dashboardPanels({...cached,schedule:null},'en',{},now);
    return [cards.fissures.rows.length,cards.sortie.rows.length,cards.nightwave.rows.length];
  });
  assert.deepEqual(expired,[0,0,0]);
  await $('#dashDefault').check();
  assert.equal(await page.evaluate(()=>localStorage.getItem('codex-tools-default-page-v1')),'dashboard');
  await $('#dashDefault').uncheck();
  const weekly=card('weekly').locator('input[type=checkbox]').first();
  const checked=await weekly.isChecked();
  await weekly.click();
  await page.waitForFunction(before=>document.querySelector('.dash-card[data-panel=weekly] input').checked!==before,checked);
  await card('weekly').locator('.dash-open').click();
  await $('#weeklyApp').waitFor({state:'visible'});
  await page.goBack();await $('#dashboardApp').waitFor({state:'visible'});
  assert.equal(await card('arb').count(),0);
  assert.equal(await weekly.isChecked(),!checked);
  await weekly.click();
  await $('#dashEdit').click();await $('#dashReset').click();await $('#dashDone').click();
  await card('arb').waitFor();
  assert.equal(await card('cycles').locator('time').count(),6);
}
