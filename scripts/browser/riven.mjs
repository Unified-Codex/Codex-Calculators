import assert from 'node:assert/strict';

export default async function riven({$,page,wait,width}){
  const rank=page.getByRole('combobox',{name:'Riven rank',exact:true});
  assert.equal(await rank.inputValue(),'8');
  assert.deepEqual(await rank.locator('option').allTextContents(),Array.from({length:9},(_,i)=>'R'+i));
  assert.match(await $('#res .card.n .mid').innerText(),/81\.0%.*-0\.75 × \(-1\)/);
  await $('#bb').click();
  const aligned=await page.evaluate(()=>{
    const box=id=>document.getElementById(id).getBoundingClientRect();
    const sameEdges=(a,b)=>Math.abs(a.left-b.left)<1&&Math.abs(a.right-b.right)<1;
    return sameEdges(box('bp'),box('bb'))&&sameEdges(box('bt'),box('bf'));
  });
  assert(aligned,'Base stat panel must match its toggle and the table must span the category controls');
  if(width===1440){
    const viewport=page.viewportSize();
    try{
      await page.setViewportSize({...viewport,width:621});
      assert(await $('#bt td').evaluateAll(cells=>cells.length>0&&cells.every(cell=>cell.scrollWidth<=cell.clientWidth+1)),
        'Full-rank ranges must fit just above the compact breakpoint');
    }finally{await page.setViewportSize(viewport)}
  }
  await rank.selectOption('0');
  assert.match(await $('#res').innerText(),/16\.9%/);
  assert(await page.evaluate(()=>decodeRivenCode(encodeRivenCode(setupSnapshot())).rank===0));
  const crit=$('#res .card').filter({has:page.getByText('Critical Chance',{exact:true})});
  await crit.locator('.grade-toggle').click();
  await rank.selectOption('4');
  assert.match(await crit.locator('.range').innerText(),/84\.4%\s*to\s*103\.1%/);
  assert.match(await crit.locator('.grade-panel').innerText(),/103\.1%/);
  const base=$('#bt tr').filter({has:page.getByText('Critical Chance',{exact:true})});
  assert.equal(await base.locator('td').last().innerText(),'84.4% to 103.1%');
  await crit.locator('.grade-toggle').click();
  await $('#bb').click();
  assert(await $('#shareSetupBtn').isHidden());
  const send=await page.evaluate(()=>{
    let sent;
    try{
      window.codexSendShare=(kind,payload)=>{sent={kind,payload}};
      refreshRivenSend();
      document.querySelector('#shareSetupBtn').click();
      return sent;
    }finally{delete window.codexSendShare;refreshRivenSend()}
  });
  assert.equal(send.kind,'riven');
  assert.equal(send.payload,await page.evaluate(()=>encodeRivenCode(setupSnapshot())));
  await $('#saveSetupBtn').click();
  await $('#setupNameInput').fill('Rank four');
  assert.equal(await $('#setupNameInput').inputValue(),'Rank four');
  await $('#setupNameInput').press('Enter');
  await $('#setupOverlay').waitFor({state:'hidden'});
  await rank.selectOption('7');
  const code=await page.evaluate(()=>encodeRivenCode(setupSnapshot()));
  await $('#loadSetupBtn').click();
  await $('#setupDialogContent .saved-load').filter({hasText:'Rank four'}).click();
  assert.equal(await rank.inputValue(),'4');
  // Another tab can save or delete this item while Replace is on screen.
  const key='riven-calculator-saved-setups-v1';
  const saved=()=>page.evaluate(k=>localStorage.getItem(k),key);
  const write=value=>page.evaluate(([k,v])=>localStorage.setItem(k,v),[key,value]);
  const original=await saved();
  await page.evaluate(()=>{
    window.rivenSends=[];
    window.codexSendShare=(kind,payload,title)=>{window.rivenSends.push({kind,payload,title});return true};
    refreshRivenSend();
  });
  await $('#shareSetupBtn').click();
  await rank.selectOption('7');
  await $('#shareSetupBtn').click();
  await $('#loadSetupBtn').click();
  await $('#setupDialogContent .saved-item').filter({hasText:'Rank four'}).locator('.saved-send').click();
  assert.equal(await rank.inputValue(),'7');
  const sent=await page.evaluate(()=>{
    const list=window.rivenSends;
    delete window.rivenSends;delete window.codexSendShare;refreshRivenSend();
    return list;
  });
  assert.equal(sent[0].title,'Rank four');
  assert.equal(sent[1].title,undefined);
  assert.equal(sent[1].payload,code);
  assert.deepEqual(sent[2],sent[0]);
  await rank.selectOption('4');
  const changed=JSON.parse(original);
  changed.find(item=>item.name==='Rank four').rank=6;
  const newer=JSON.stringify(changed);
  const submit=async()=>{
    await $('#setupNameInput').fill('Rank four');
    await $('#setupNameInput').press('Enter');
  };
  const confirm=$('#setupDialogActions .primary');
  await $('#saveSetupBtn').click();
  await submit();
  await $('#setupNameInput').waitFor({state:'detached'});
  await write(newer);
  await confirm.click();
  await $('#setupNameInput').waitFor();
  assert.equal(await saved(),newer);
  await submit();
  await $('#setupNameInput').waitFor({state:'detached'});
  await confirm.click();
  await $('#setupOverlay').waitFor({state:'hidden'});
  assert.equal(JSON.parse(await saved())[0].rank,4);
  await write('{');
  await $('#saveSetupBtn').click();
  await submit();
  await $('#setupDialogMessage').filter({hasText:'Could not save'}).waitFor();
  assert.equal(await saved(),'{');
  await page.keyboard.press('Escape');
  // A friend's setup can be reviewed, closed, retried and saved without replacing active selections.
  const id='bbedcb46-0088-4204-af43-a2a19ce3667e';
  const review=()=>page.evaluate(([payload,id])=>window.codexShareTypes.riven(payload,'Test_Tenno',id),[code,id]);
  await page.evaluate(()=>{
    window.acceptedRivens=[];
    window.codexShareAccepted=async id=>{window.acceptedRivens.push(id);return true};
  });
  await review();
  await $('#acceptRiven').click();
  await $('#setupDialogMessage').filter({hasText:'Could not save'}).waitFor();
  assert.equal(await saved(),'{');
  assert.deepEqual(await page.evaluate(()=>window.acceptedRivens),[]);
  await page.keyboard.press('Escape');
  await write(original);
  await review();
  assert.match(await $('#setupDialogTitle').innerText(),/Test_Tenno/);
  assert.match(await $('#rivenSharePreview').innerText(),/R7/);
  assert.match(await $('#rivenSharePreview').innerText(),/Critical Chance/);
  await $('#setupDialogActions button').first().click();
  assert.equal(await saved(),original);
  assert.equal(await rank.inputValue(),'4');
  await review();
  await $('#acceptRiven').click();
  await $('#setupOverlay').waitFor({state:'hidden'});
  const after=JSON.parse(await saved());
  assert.deepEqual(after.slice(0,-1),JSON.parse(original));
  assert.equal(after.at(-1).shareId,id);
  assert.equal(after.at(-1).rank,7);
  assert.equal(await rank.inputValue(),'4');
  assert.deepEqual(await page.evaluate(()=>window.acceptedRivens),[id]);
  await review();
  await $('#acceptRiven').click();
  await $('#setupOverlay').waitFor({state:'hidden'});
  assert.deepEqual(JSON.parse(await saved()),after);
  const namedID='bbedcb46-0088-4204-af43-a2a19ce3667f';
  await page.evaluate(([payload,id])=>window.codexShareTypes.riven(payload,'Test_Tenno',id,'Rank four'),[code,namedID]);
  assert.equal(await $('#setupDialogTitle').innerText(),'Rank four');
  assert.match(await $('#setupDialogTitle').getAttribute('title'),/Test_Tenno/);
  await $('#acceptRiven').click();
  await $('#setupOverlay').waitFor({state:'hidden'});
  const namedSave=JSON.parse(await saved()).at(-1);
  assert.equal(namedSave.name,'Rank four (2)');
  assert.equal(namedSave.sharedBy,'Test_Tenno');
  await $('#loadSetupBtn').click();
  const receivedRow=$('#setupDialogContent .saved-item').filter({hasText:'Rank four (2)'});
  const receivedLoad=receivedRow.locator('.saved-load');
  await receivedLoad.hover();
  assert(await receivedRow.locator('.saved-sender').isVisible());
  assert.match(await receivedLoad.getAttribute('title'),/Test_Tenno/);
  await receivedLoad.focus();
  await $('#setupDialogTitle').hover();
  assert(await receivedRow.locator('.saved-sender').isVisible());
  await receivedRow.locator('.saved-delete').click();
  await confirm.click();
  await $('#setupDialogContent .saved-list').waitFor();
  await receivedRow.waitFor({state:'detached'});
  assert.deepEqual(JSON.parse(await saved()),after);
  assert.equal(await rank.inputValue(),'4');
  await page.keyboard.press('Escape');
  await page.evaluate(()=>{delete window.acceptedRivens;delete window.codexShareAccepted});
  await write(original);
  await $('#importRivenUrlBtn').click();
  await $('#setupDialogContent textarea').focus();
  await page.keyboard.press('Shift+Tab');
  assert(await confirm.evaluate(button=>document.activeElement===button));
  await page.keyboard.press('Tab');
  assert(await $('#setupDialogContent textarea').evaluate(input=>document.activeElement===input));
  await $('#setupDialogContent textarea').fill(code);
  await $('#setupDialogActions .primary').click();
  assert.equal(await rank.inputValue(),'7');
  await rank.selectOption('8');
  assert.match(await $('#res').innerText(),/185\.6%/);
  await $('#s0').fill('Gas Damage');
  await $('#s0').press('ArrowDown');
  assert(await $('#s0').evaluate(input=>document.getElementById(input.getAttribute('aria-activedescendant'))?.getAttribute('role')==='option'));
  await $('#s0').press('Enter');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'s0');
  assert.equal(await $('#s0').getAttribute('aria-expanded'),'false');
  await $('#loadSetupBtn').click();
  await wait(()=>document.querySelector('#setupOverlay').contains(document.activeElement));
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'loadSetupBtn');
  assert.equal(await $('#s0').inputValue(),'Gas Damage');
  await $('#s1').click();
  const replacementsAtBottom=await $('#s1 + ul li').evaluateAll(items=>{
    const start=items.findIndex(item=>item.classList.contains('splice-replacement'));
    return start>0&&items.slice(start).every(item=>item.classList.contains('splice-replacement'));
  });
  assert(replacementsAtBottom,'Replacement splices should be grouped at the bottom');
  await $('#s1').fill('Radiation Damage');
  const replacement=$('#s1 + ul li').getByText('Radiation Damage',{exact:true});
  assert(await replacement.evaluate(item=>item.classList.contains('splice-replacement')&&!item.classList.contains('dis')));
  await replacement.click();
  assert.equal(await $('#s0').inputValue(),'');
  assert.equal(await $('#s1').inputValue(),'Radiation Damage');
  assert.equal(await $('#rivenApp .splv').count(),1);
  const spliceColors=await $('#res .spliced').evaluate(card=>[
    getComputedStyle(card.querySelector('.name')).color,
    getComputedStyle(card.querySelector('.range')).color,
    getComputedStyle(document.querySelector('#s1')).color,
  ]);
  assert.deepEqual(spliceColors.slice(0,2),[spliceColors[2],spliceColors[2]]);
  await $('#spb').click();
  assert.match(await $('#spg .ammo-cap').innerText(),/75%/);
  await $('#spb').click();
  await $('#s1').fill('Ammo Efficiency');
  await $('#s1 + ul li').getByText('Ammo Efficiency',{exact:true}).click();
  assert.match(await $('#res .ammo-cap').innerText(),/75%/);
  await $('#s1').fill('Radiation Damage');
  await $('#s1 + ul li').getByText('Radiation Damage',{exact:true}).click();
  assert.equal(await $('#res .ammo-cap').count(),0);
  await $('#rivenLanguage').selectOption('auto',{force:true});
  await $('#rollCostOpen').click();
  try{
    await page.evaluate(()=>{
      Object.defineProperty(navigator,'languages',{configurable:true,value:['fr']});
      window.dispatchEvent(new Event('languagechange'));
    });
    await wait(()=>document.documentElement.lang==='fr');
    await $('#rollTitle').filter({hasText:'Calculer le coût des cycles'}).waitFor();
    assert.deepEqual(await $('#rollLayout option').allTextContents(),[
      '2 positifs / 0 négatif','2 positifs / 1 négatif',
      '3 positifs / 0 négatif','3 positifs / 1 négatif'
    ]);
    assert.equal(await $('#rollLayout option:checked').textContent(),'3 positifs / 1 négatif');
  }finally{
    await page.evaluate(()=>{delete navigator.languages;window.dispatchEvent(new Event('languagechange'))});
  }
  await wait(()=>document.documentElement.lang==='en');
  await $('#rollTitle').filter({hasText:'Calculate Roll Cost'}).waitFor();
  await $('#rollClear').click();
  await $('#rollLayout').selectOption('3/1');
  const slots=$('#rollSlots .roll-slot');
  assert(await slots.locator('.roll-slot-options label').evaluateAll(labels=>labels.length>0&&labels.every(label=>{
    const box=label.getBoundingClientRect();
    return box.height>=24&&box.width>=24;
  })),'Each stat choice has a touch target of at least 24 × 24 CSS pixels');
  const selectStat=(index,name)=>slots.nth(index).getByText(name,{exact:true}).click();
  const chance=slots.first().getByRole('checkbox',{name:'Critical Chance',exact:true});
  await chance.focus();
  await chance.press('Space');
  assert(await chance.evaluate(input=>input.checked&&document.activeElement===input));
  await selectStat(1,'Critical Damage');
  await selectStat(2,'Damage / Melee Damage');
  await selectStat(3,'Weapon Recoil');
  await $('#rollBudget').fill('3500');
  const cancelled=await page.evaluate(()=>{
    let count=0;
    const original=Worker.prototype.terminate;
    try{
      Worker.prototype.terminate=function(){count++;return original.call(this)};
      document.querySelector('#rollCompute').click();
      document.querySelector('#rollBudget').dispatchEvent(new Event('input'));
      return count;
    }finally{Worker.prototype.terminate=original}
  });
  assert.equal(cancelled,1);
  await $('#rollCompute').click();
  await $('#rollOutput tr').first().waitFor({state:'attached'});
  assert((await $('#rollOutput').innerText()).includes('12,484,349'));
  assert.equal(await $('#rollOutput tr').count(),3);
  await $('#rollCycles').fill('');
  await $('#rollCompute').click();
  assert(await $('#rollCycles').evaluate(input=>input.validity.valueMissing));
  assert.equal(await $('#rollOutput').innerText(),'');
  await $('#rollCycles').fill('0');
  assert.equal(await $('#rollOutput').innerText(),'');
  await $('#rollLayout').selectOption('2/1');
  assert((await slots.nth(2).locator('small').innerText()).includes('Weapon Recoil'));
  await $('#rollClear').click();
  await selectStat(0,'Impact Damage');
  await $('#rollIPTitle').click();
  await $('#rollIPChecks input').first().check();
  assert.equal(await slots.nth(0).locator('input:checked').count(),0);
  await $('#rollClear').click();
  await $('#rollLayout').selectOption('2/0');
  for(const slot of [0,1]){
    for(const name of ['Critical Chance','Critical Damage','Multishot'])await selectStat(slot,name);
    assert.equal(await slots.nth(slot).locator('input:checked').count(),3);
  }
  await $('#rollCompute').click();
  await $('#rollOutput tr').first().waitFor({state:'attached'});
  await $('#rollClear').click();
  await slots.first().getByText(/^Gas Damage/).click();
  assert(await slots.nth(1).locator('label').filter({hasText:'Gas Damage'}).locator('input').isDisabled());
  await $('#rollCompute').click();
  await $('#rollOutput tr').first().waitFor({state:'attached'});
  assert((await $('#rollOutput').innerText()).includes('Heat Damage'));
  await page.goBack();
  await $('#calculatorHome').waitFor({state:'visible'});
  assert(await page.evaluate(()=>document.body.style.overflow!=='hidden'));
  await page.goForward();
  await $('#rivenApp').waitFor({state:'visible'});
  await $('#bb').click();
  await $('#spb').click();
  for(const group of ['wt','cfg','bm','bf','spf']){
    const option=$('#'+group+' button[aria-pressed="false"]').first();
    await option.focus();
    await page.keyboard.press('Enter');
    assert(await $('#'+group+' button[aria-pressed="true"]').evaluate(el=>el===document.activeElement),
      group+' should keep keyboard focus on the selected button');
  }
}
