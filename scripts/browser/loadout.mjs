import assert from 'node:assert/strict';

export default async function loadout({$,page,wait}){
  const saved=()=>page.evaluate(()=>localStorage.getItem('codex-loadout-settings-v1'));
  // A daily refresh must not write an empty setup or overwrite another tab.
  await $('#lrRefresh:enabled').waitFor();
  await page.evaluate(()=>{
    const key='codex-loadout-settings-v1';
    localStorage.removeItem(key);
    window.dispatchEvent(new StorageEvent('storage',{key,storageArea:localStorage}));
  });
  await $('#lrRefresh').click();await $('#lrRefresh:enabled').waitFor();
  assert.equal(await saved(),null);
  const modifier=$('#lrModifierChoices input[value="no-companion"]');
  await modifier.focus();await modifier.press('Space');
  assert(await modifier.evaluate(el=>el===document.activeElement&&el.checked));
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
  const prior=await saved();
  await $('#lrImport').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{"version":2,"excluded":[],"genesis":{}}')});
  await wait(()=>document.querySelector('#lrDataStatus').textContent.includes('Invalid'));
  assert.equal(await saved(),prior);
  await $('#lrImport').setInputFiles({name:'legacy.json',mimeType:'application/json',buffer:Buffer.from('{"version":1,"excluded":[]}')});
  await wait(()=>document.querySelector('#lrDataStatus').textContent.includes('Imported'));
  assert.deepEqual(JSON.parse(await saved()).excluded,[]);
  await wait(()=>!!localStorage.getItem('codex-loadout-catalog-v2')&&!lrRefresh.disabled);
  const items=await page.evaluate(()=>JSON.parse(localStorage.getItem('codex-loadout-catalog-v2')).categories.primary);
  assert(!items.some(x=>x.name==='Sirocco'));
  assert(items.some(x=>x.name==='Vinquibus'));
  // Constrain the real pool, without relying on the order of random draws.
  const only=async names=>{
    const excluded=items.filter(x=>!names.includes(x.name)).map(x=>x.id.replace('family:primary:','primary|'));
    await $('#lrImport').setInputFiles({name:'pool.json',mimeType:'application/json',
      buffer:Buffer.from(JSON.stringify({version:2,excluded,only:'none'}))});
    await page.waitForFunction(count=>JSON.parse(localStorage.getItem('codex-loadout-settings-v1')).excluded.length===count,excluded.length);
  };
  await only(['Vinquibus']);
  await $('#lrRollAll').click();
  const primary=$('[data-lr-result=primary]'),melee=$('[data-lr-result=melee]');
  assert.equal(await primary.textContent(),'Vinquibus');
  assert.equal(await melee.textContent(),'Vinquibus');
  assert(await $('[data-lr-roll=melee]').isDisabled()&&await $('[data-lr-lock=melee]').isDisabled());
  await only(['Vinquibus','Braton']);
  await $('[data-lr-roll=primary]').click();
  assert.equal(await primary.textContent(),'Braton');
  assert(await $('[data-lr-lock=melee]').isEnabled());
  await $('[data-lr-lock=melee]').check();
  const locked=await melee.textContent();
  await $('#lrRollAll').click();
  assert.equal(await primary.textContent(),'Braton');
  assert.equal(await melee.textContent(),locked);
  await $('[data-lr-lock=melee]').uncheck();
  await $('[name=lrOnly][value=primary]').check();
  await $('#lrRollAll').click();
  assert.equal(await primary.textContent(),'Braton');
  await only([]);
  await $('#rivenLanguage').selectOption('ru',{force:true});
  await wait(()=>document.documentElement.lang==='ru');
  await $('#lrExcludeCategory').selectOption('primary');
  const search=$('#lrExcludeSearch'),choice=$('#lrExcludeList input');
  for(const term of ['Acceltra','Акцельтра']){
    await search.fill(term);
    assert.equal(await choice.count(),1);
    assert.match(await choice.getAttribute('aria-label'),/Акцельтра/);
  }
  const was=await choice.isChecked();
  await choice.click();await search.fill('Acceltra');
  assert.equal(await choice.isChecked(),!was);
  await choice.click();await $('#rivenLanguage').selectOption('auto',{force:true});
}
