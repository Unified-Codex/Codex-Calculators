import assert from 'node:assert/strict';

export default async function loadout({$,page,wait}){
  const saved=()=>page.evaluate(()=>localStorage.getItem('codex-loadout-settings-v1'));
  const reroll=$('#lrSurprise');
  const checkName=async()=>{
    const visible=(await reroll.textContent()).trim();
    assert(visible&&await reroll.getAttribute('title'));
    assert.equal(await page.getByRole('button',{name:visible,exact:true}).and(reroll).count(),1);
    return visible;
  };
  const english=await checkName();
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
  assert.equal(await $('#lrExport').count(),0);
  assert(await $('#lrSend').isHidden());
  const sent=await page.evaluate(()=>{
    let sent;
    try{
      window.codexSendShare=(kind,payload)=>{sent={kind,payload}};
      document.getElementById('lrSend').click();
      return sent;
    }finally{delete window.codexSendShare}
  });
  assert.equal(sent.kind,'loadout');
  const data=JSON.parse(sent.payload),mine=JSON.parse(prior);
  assert.deepEqual(Object.keys(data).sort(),['archgun','companion','excluded','genesis','modifiers','only','version']);
  assert.deepEqual(data.excluded,mine.excluded);
  const id='97500fa4-3f95-498a-a69d-9b79dd380919';
  const incoming={...data,only:'secondary',excluded:['warframe|excalibur'],companion:false};
  await page.evaluate(()=>{
    window.loadoutAcks=[];
    window.codexShareAccepted=async id=>{window.loadoutAcks.push(id);return true};
  });
  const review=value=>page.evaluate(([payload,id])=>window.codexShareTypes.loadout(payload,'Test_Tenno',id),[JSON.stringify(value),id]);
  assert.equal(await review({...incoming,author:'Other'}),false);
  assert.equal(await review({...incoming,excluded:['bad|test']}),false);
  assert.equal(await review(incoming),true);
  assert.match(await $('#lrReviewTitle').innerText(),/@Test_Tenno/);
  assert.match(await $('#lrReviewDetails').innerText(),/excalibur/i);
  await $('#lrClose').click();
  assert.equal(await saved(),prior);
  await review(incoming);
  await page.evaluate(()=>{
    const prefs=window.codexPreferences,write=prefs.write;
    prefs.write=(key,value)=>key==='codex-loadout-settings-v1'?false:write(key,value);
    try{document.getElementById('lrAccept').click()}finally{prefs.write=write}
  });
  assert.deepEqual(await page.evaluate(()=>window.loadoutAcks),[]);
  assert.equal(await saved(),prior);
  await $('#lrAccept').click();await $('#lrReview').waitFor({state:'hidden'});
  assert.deepEqual(await page.evaluate(()=>window.loadoutAcks),[id]);
  const after=JSON.parse(await saved());
  assert.equal(after.presets.length,2);
  assert.equal(after.activePreset,'own');
  for(const k of Object.keys(mine))assert.deepEqual(after[k],mine[k]);
  await review(incoming);await $('#lrAccept').click();await $('#lrReview').waitFor({state:'hidden'});
  assert.deepEqual(JSON.parse(await saved()),after);
  assert(await $('#lrDeletePreset').isHidden());
  assert.match(await $('#lrPreset option[value="'+id+'"]').getAttribute('title'),/@Test_Tenno/);
  const holdImport=async()=>{
    await page.evaluate(()=>{
      const text=File.prototype.text;
      File.prototype.text=async function(){
        File.prototype.text=text;
        const value=await text.call(this);
        await new Promise(resolve=>{window.resumeImport=resolve});
        return value;
      };
    });
    await $('#lrImport').setInputFiles({name:'delayed.json',mimeType:'application/json',
      buffer:Buffer.from(JSON.stringify({version:2,excluded:['warframe|ash','warframe|mag']}))});
    await wait(()=>!!window.resumeImport);
  };
  const finishImport=async(canceled=true)=>{
    const before=await saved();
    await page.evaluate(()=>{window.resumeImport();delete window.resumeImport});
    if(canceled)assert.match(await $('#lrDataStatus').textContent(),/Import canceled/);
    assert.equal(await saved(),before,'A stale file must not change any preset');
  };
  await holdImport();
  await $('#lrPreset').selectOption(id);
  await finishImport();
  assert.match(await $('#lrPreset').getAttribute('title'),/@Test_Tenno/);
  assert.equal(await $('#lrEnableCompanion').isChecked(),false);
  assert(await $('[name="lrOnly"][value="secondary"]').isChecked());
  assert.deepEqual(JSON.parse(await saved()).excluded,incoming.excluded);
  await $('#lrPreset').selectOption('own');
  assert.deepEqual(JSON.parse(await saved()).excluded,mine.excluded);
  assert.deepEqual(JSON.parse(await saved()).rolls,mine.rolls);
  assert(await $('#lrDeletePreset').isHidden());
  assert.doesNotMatch(await $('#lrPreset').getAttribute('title'),/@Test_Tenno/);
  await $('#lrPreset').selectOption(id);
  const selectedCopy=await saved();
  await $('#lrDeletePreset').click();
  assert.match(await $('#lrDeleteTitle').innerText(),/@Test_Tenno/);
  await $('#lrDeleteCancel').click();
  assert.equal(await saved(),selectedCopy);
  await $('#lrDeletePreset').click();
  // Simulate a newer write before this tab receives its storage event.
  await holdImport();
  const changed=await page.evaluate(()=>{
    const key='codex-loadout-settings-v1',value=JSON.parse(localStorage.getItem(key));
    value.archgun=!value.archgun;
    localStorage.setItem(key,JSON.stringify(value));return value;
  });
  await $('#lrDeleteConfirm').click();
  await finishImport();
  assert.deepEqual(JSON.parse(await saved()),changed);
  await holdImport();
  await $('#lrDeletePreset').click();await $('#lrDeleteConfirm').click();
  await finishImport();
  assert(await $('#lrPresetField').isHidden());
  assert.deepEqual(JSON.parse(await saved()),changed.presets.find(p=>p.id==='own').value);
  assert.deepEqual(JSON.parse(await saved()).excluded,mine.excluded);
  assert.deepEqual(JSON.parse(await saved()).rolls,mine.rolls);
  await page.evaluate(original=>{
    delete window.loadoutAcks;delete window.codexShareAccepted;
    const key='codex-loadout-settings-v1';
    localStorage.setItem(key,original);
    window.dispatchEvent(new StorageEvent('storage',{key,storageArea:localStorage}));
  },prior);
  await $('#lrImport').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{"version":2,"excluded":[],"genesis":{}}')});
  await wait(()=>document.querySelector('#lrDataStatus').textContent.includes('Invalid'));
  assert.equal(await saved(),prior);
  await holdImport();
  await $('#lrImport').setInputFiles({name:'legacy.json',mimeType:'application/json',buffer:Buffer.from('{"version":1,"excluded":[]}')});
  await wait(()=>document.querySelector('#lrDataStatus').textContent.includes('Imported'));
  await finishImport(false);
  assert.match(await $('#lrDataStatus').textContent(),/Imported/);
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
  assert.notEqual(await checkName(),english);
  await $('#lrExcludeCategory').selectOption('primary');
  const search=$('#lrExcludeSearch'),choice=$('#lrExcludeList input');
  const first=await choice.first().elementHandle(),shown=await choice.count();
  await $('#lrMoreItems').focus();
  await $('#lrMoreItems').press('Enter');
  assert(await choice.count()>shown);
  assert(await first.evaluate(el=>el.isConnected),'More must retain existing exclusion rows');
  assert(await choice.nth(shown).evaluate(el=>el===document.activeElement&&
    el.getAttribute('aria-label').endsWith(el.parentElement.textContent)),'Continue at the first new translated row');
  await first.dispose();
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
