import assert from 'node:assert/strict';
export default async function({$,page,wait,overflow,width}){
  const card=id=>$('#dashGrid [data-panel="'+id+'"]');
  await $('#dashGotIt').click();
  await card('fissures').locator('.dash-row').first().waitFor();
  await wait(()=>!document.getElementById('dashRefresh').disabled);
  assert.equal(await $('#dashGrid .dash-card').count(),20);
  assert.equal(await card('cycles').locator('time').count(),6);
  assert.equal(await card('incursions').locator('.dash-row').count(),6);
  assert.equal(await card('news').locator('a').count(),0);
  assert.equal(await card('arb').locator('.dash-row').count(),3);
  assert.equal(await $('#dashResets time').count(),2);
  assert(await overflow()<=3,'Dashboard horizontal overflow '+width);
  // The grid uses 1999 dates even west of UTC. Each day owns all of its options.
  const cal=card('calendar');
  const date=d=>cal.locator('[data-date="1999-'+d+'"]');
  await date('10-03').waitFor();
  assert.equal(await cal.locator('.dash-weekday').count(),7);
  assert.equal(await cal.locator('.dash-quiet,.dash-date').count(),31);
  assert.match(await cal.innerText(),/Complete a task/);
  await date('10-12').click();
  await cal.getByText('Second prize',{exact:true}).waitFor();
  assert.equal(await cal.locator('.dash-option').count(),2);
  await cal.locator('.dash-month').nth(1).click();
  await cal.getByText('Eleanor',{exact:true}).waitFor();
  await cal.locator('.dash-month').nth(2).click();
  await date('12-25').waitFor();
  assert.match(await cal.innerText(),/Test buff\s+Bonus effect/);
  assert.equal(await card('hunt').locator('.dash-shard').innerText(),'Amber Archon Shard');
  assert.deepEqual(await page.evaluate(()=>{
    const cached=JSON.parse(localStorage.getItem('codex-live-data-v1'));
    return ['Amar','Boreal','Nira','Unknown'].map(name=>{
      cached.world.archonHunt.boss='Archon '+name;
      return window.dashboardPanels({...cached,schedule:null},'en',{},Date.now()).cards.hunt.shard||null;
    });
  }),['crimson','azure','amber',null]);
  const tip=$('#dashEffect');
  for(const id of ['deep','temporal']){
    const mod=kind=>card(id).locator('[data-kind='+kind+']');
    await mod('personal').hover();
    await tip.waitFor({state:'visible'});
    assert.match(await tip.innerText(),/500/);
    await mod('deviation').hover();
    assert.match(await tip.innerText(),/Deviation effect/);
    await mod('risk').click();
    assert.match(await tip.innerText(),/Risk effect/);
    await page.evaluate(()=>new Promise(resolve=>{
      document.dispatchEvent(new Event('codex-timezone-change'));
      requestAnimationFrame(()=>resolve());
    }));
    assert(await tip.isVisible(),'Pinned modifier survived a refresh');
    await page.keyboard.press('Escape');
    await tip.waitFor({state:'hidden'});
    await mod('risk').focus();
    await page.keyboard.press('Tab');
    await tip.waitFor({state:'visible'});
    assert.match(await tip.innerText(),/Elite effect/);
    await page.keyboard.press('Escape');
  }
  assert(await overflow()<=3,'Calendar or effect overflow '+width);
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
  assert(await $('#dashDefault').isChecked());
  await $('#dashDefault').uncheck();
  assert.equal(await page.evaluate(()=>localStorage.getItem('codex-tools-default-page-v1')),'home');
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
