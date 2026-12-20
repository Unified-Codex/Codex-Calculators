import assert from 'node:assert/strict';
export default async function gunco({$,wait,page}){
  const rows=$('#guncoResultsBody tbody tr');
  await wait(()=>document.querySelector('#guncoResultsBody tbody tr'));
  const before=await rows.count();
  const note=$('#guncoResultsBody .gunco-notes-toggle').first();
  await note.locator('summary').click();
  const table=$('#guncoResultsBody .gunco-table-wrap').first();
  const offset=await table.evaluate(el=>{el.scrollLeft=120;return el.scrollLeft});
  await $('#guncoMore').click();
  assert.equal(await rows.count(),before+50);
  assert(await note.evaluate(el=>el.open),'Showing more weapons must leave expanded notes open');
  assert.equal(await table.evaluate(el=>el.scrollLeft),offset);
  await $('#guncoSearch').fill("Butcher's Revelry");
  assert.equal(await $('#guncoResultsBody .gunco-stances tbody tr').count(),1);
  await $('#guncoSearch').fill('zzzzzz-no-weapon');
  assert(await $('#guncoEmpty').isVisible());
  assert.equal(await rows.count(),0);
  await $('#guncoClear').click();
  assert.equal(await rows.count(),before);
  const stances=$('#guncoFilters [data-group="Stances"]');
  await stances.focus();await stances.press('Enter');
  assert(await stances.evaluate(el=>el===document.activeElement&&el.getAttribute('aria-pressed')==='true'));
  assert(await rows.count()>0);
  for(const lang of ['ja','auto']){
    await $('#rivenLanguage').selectOption(lang,{force:true});
    await page.waitForFunction(lang=>document.documentElement.lang===lang,lang==='ja'?'ja':'en');
    assert.equal(await $('#guncoResultsBody th').nth(2).textContent(),lang==='ja'?'ニュートラル':'Neutral');
  }
  await $('#guncoFilters [data-group="All"]').click();
  await $('#guncoSearch').fill('Torid');
  assert.match(await $('#guncoResultsBody').innerText(),/Torid/i);
}
