import assert from 'node:assert/strict';

export default async function loadout({$,page,wait}){
  await $('#lrModifierChoices input[value="no-companion"]').evaluate(el=>el.click());
  await $('#lrEnableCompanion').evaluate(el=>el.click());
  assert(!(await $('#lrModifierChoices input[value="no-companion"]').isChecked()));
  await $('#lrEnableCompanion').evaluate(el=>el.click());
  await $('#lrRollAll').click();
  const lock=$('[data-lr-lock="warframe"]'),slot=$('[data-lr-slot="warframe"] [data-lr-result]');
  await lock.check();
  const selected=await slot.innerText();
  await $('#lrExcludeSearch').fill(selected);
  await page.evaluate(name=>[...document.querySelectorAll('#lrExcludeList label')].find(el=>el.textContent===name).querySelector('input').click(),selected);
  assert(!(await lock.isChecked())&&await lock.isDisabled());
  assert.notEqual(await slot.innerText(),selected);
  const saved=()=>page.evaluate(()=>localStorage.getItem('codex-loadout-settings-v1'));
  const prior=await saved();
  await $('#lrImport').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{"version":2,"excluded":[],"genesis":{}}')});
  await wait(()=>document.querySelector('#lrDataStatus').textContent.includes('Invalid'));
  assert.equal(await saved(),prior);
  await $('#lrImport').setInputFiles({name:'legacy.json',mimeType:'application/json',buffer:Buffer.from('{"version":1,"excluded":[]}')});
  await wait(()=>document.querySelector('#lrDataStatus').textContent.includes('Imported'));
  assert.deepEqual(JSON.parse(await saved()).excluded,[]);
}
