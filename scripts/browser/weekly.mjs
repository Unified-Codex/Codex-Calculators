import assert from 'node:assert/strict';

export default async function weekly({$,page,wait,welcome,width}){
  const settle=()=>page.evaluate(()=>navigator.locks.request('codex-calcs-weekly-tracker-v1',()=>{}));
  const add=$('[data-w-id=netracells][data-w-change="1"]');
  const remove=$('[data-w-id=netracells][data-w-change="-1"]');
  const counter=$('[data-weekly-id=netracells] .weekly-step-count');
  const shop=$('.weekly-group[aria-label="Weekly Vendors & Resources"] [data-weekly-id=natahgasa]');
  const shopCheck=$('#weekly-check-natahgasa');
  assert.equal(await shop.locator('.weekly-task-title').innerText(),'Natahgasa — Weekly Shop');
  assert.match(await shop.locator('.weekly-task-why').innerText(),/Rank 5 with the Fornax Alliance/);
  assert.equal(await shop.locator('.weekly-steps').count(),0);
  assert(await remove.isDisabled());
  assert.equal(await $('[data-weekly-id=netracells] [data-w-change=max],#weekly-check-netracells').count(),0);
  for(let i=1;i<=3;i++){
    await add.click();await settle();
    assert.equal(await counter.innerText(),i+' / 5');
    assert.equal(await $('#weeklyPulseCount').textContent(),i+' / 5');
  }
  await $('#weekly-check-eta').click();await settle();
  assert.equal(await counter.innerText(),'3 / 3');
  assert(await add.isDisabled());
  await $('#weekly-check-eda').click();await settle();
  assert(!await $('#weekly-check-eda').isChecked());
  assert.equal(await $('#weeklyPulseCount').textContent(),'5 / 5');
  await remove.click();await settle();
  assert.equal(await counter.innerText(),'2 / 3');
  await remove.click();await settle();await remove.click();await settle();
  assert(await remove.isDisabled());
  await $('#weekly-check-eda').click();await settle();
  assert.equal(await counter.innerText(),'0 / 1');
  await add.click();await settle();
  assert.equal(await $('#weeklyPulseCount').textContent(),'5 / 5');
  await shopCheck.click();await settle();
  const counts=await page.evaluate(()=>JSON.parse(localStorage.getItem('codex-calcs-weekly-tracker-v1')).counts);
  assert.equal(counts.netracells,1);
  assert.equal(counts.natahgasa,1);
  await page.reload();await welcome();
  await wait(()=>document.querySelector('#weeklyPulseCount').textContent==='5 / 5');
  assert(await shopCheck.isChecked());
  assert.equal(await counter.innerText(),'1 / 1');
  assert(await add.isDisabled());
  await $('#codexClockFormat').selectOption('h12',{force:true});
  assert.match(await $('#weeklyResetDate').innerText(),/AM|PM/);
  await $('#codexClockFormat').selectOption('h23',{force:true});
  assert.doesNotMatch(await $('#weeklyResetDate').innerText(),/AM|PM/);
  await $('#codexClockFormat').selectOption('auto',{force:true});
  const calls=await page.evaluate(()=>{
    const format=window.codexTime.format;
    let n=0;
    try{
      window.codexTime.format=(...args)=>{n++;return format(...args)};
      for(let i=0;i<2;i++)document.dispatchEvent(new Event('codex-timezone-change'));
      return n;
    }finally{window.codexTime.format=format}
  });
  await page.selectOption('#rivenLanguage','ja',{force:true});
  await wait(()=>document.documentElement.lang==='ja');
  assert.equal(await shopCheck.getAttribute('aria-label'),'Natahgasa — 週間ショップ');
  assert(await shopCheck.isChecked());
  const note=await $('.weekly-note').textContent();
  assert(note.includes('週'));
  await $('#weekly-check-catulast').evaluate(el=>el.click());await settle();
  assert.equal(await $('.weekly-note').textContent(),note);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('codex-calcs-weekly-tracker-v1')).counts.catulast),3);
  if(width===393){
    const viewport=page.viewportSize();
    await page.setViewportSize({...viewport,width:320});
    // Long localized completion labels must wrap inside the clipped card,
    // keeping the minus, count and plus together on one line.
    for(const lang of ['tr','uk','th']){
      await page.selectOption('#rivenLanguage',lang,{force:true});
      await page.waitForFunction(code=>document.documentElement.lang===code,lang);
      assert(await $('.weekly-steps').evaluateAll(groups=>groups.every(group=>{
        const box=group.closest('.weekly-task-actions').getBoundingClientRect();
        const [minus,count,plus,done]=[...group.children].map(el=>el.getBoundingClientRect());
        return minus.top===plus.top&&count.top<minus.bottom&&(!done||done.left>=box.left-1&&done.right<=box.right+1);
      })),lang+' weekly counter and completion button');
    }
    await page.setViewportSize(viewport);
  }
  await page.selectOption('#rivenLanguage','auto',{force:true});
  await wait(()=>document.documentElement.lang==='en');
  const countsAtReset=await page.evaluate(async()=>{
    const settle=()=>navigator.locks.request('codex-calcs-weekly-tracker-v1',()=>{});
    const original=Date.now;
    try{
      const next=Date.UTC(2030,0,7);
      Date.now=()=>next-10;
      document.dispatchEvent(new Event('visibilitychange'));
      const add=()=>document.querySelector('[data-w-id="catulast"][data-w-change="1"]');
      add().focus();add().click();add().click();await settle();
      const count=()=>JSON.parse(localStorage.getItem('codex-calcs-weekly-tracker-v1')).counts.catulast;
      const previous=count();
      Date.now=()=>next+10;
      add().click();await settle();
      return [previous,count(),document.activeElement===add()];
    }finally{Date.now=original;document.dispatchEvent(new Event('visibilitychange'))}
  });
  assert.deepEqual(countsAtReset,[2,1,true]);
  const staleUndo=await page.evaluate(async()=>{
    const original=Date.now,next=Date.UTC(2030,0,14);
    try{
      Date.now=()=>next-10;
      await window.codexWeeklies.toggle('catulast',true);
      const undo=document.querySelector('[data-w-id=catulast][data-w-change=max]');
      if(undo.closest('[data-weekly-id]').dataset.done!=='true')throw Error('Expected Undo');
      Date.now=()=>next+10;
      undo.click();
      await navigator.locks.request('codex-calcs-weekly-tracker-v1',()=>{});
      return JSON.parse(localStorage.getItem('codex-calcs-weekly-tracker-v1')).counts.catulast||0;
    }finally{Date.now=original;document.dispatchEvent(new Event('visibilitychange'))}
  });
  assert.equal(staleUndo,0,'Undo from the previous week cannot finish the new week');
  const separateResets=await page.evaluate(async()=>{
    const original=Date.now;
    const friday=Date.UTC(2030,0,4);
    const completed=()=>window.codexWeeklies.summary().tasks.filter(t=>t.done).map(t=>t.id);
    try{
      Date.now=()=>friday-1;
      await window.codexWeeklies.toggle('conclave',true);
      await window.codexWeeklies.toggle('archon',true);
      await window.codexWeeklies.toggle('natahgasa',true);
      const before=completed();
      Date.now=()=>friday;
      const after=completed();
      await window.codexWeeklies.toggle('conclave',true);
      Date.now=()=>friday+3*86400000;
      return [before,after,completed()];
    }finally{Date.now=original;document.dispatchEvent(new Event('visibilitychange'))}
  });
  assert.deepEqual(separateResets,[['archon','natahgasa','conclave'],['archon','natahgasa'],['conclave']]);
  const hidden=await page.evaluate(async()=>{
    // A peer has just written, but its storage event has not been delivered yet.
    const key='codex-calcs-weekly-hidden-v1';
    localStorage.setItem(key,'["eta"]');
    document.querySelector('[data-w-hide=eda]').click();
    await navigator.locks.request(key,()=>{});
    const both=JSON.parse(localStorage.getItem(key)).sort();
    for(const id of ['eta','eda']){
      document.querySelector('[data-w-show='+id+']').click();
      await navigator.locks.request(key,()=>{});
    }
    return both;
  });
  assert.deepEqual(hidden,['eda','eta']);
  await $('[data-w-hide=archon]').press('Enter');
  await wait(()=>document.activeElement.dataset.wHide==='bird');
  await $('#weeklyHiddenPanel summary').press('Enter');
  await $('[data-w-show=archon]').press('Enter');
  await wait(()=>document.activeElement.dataset.wHide==='archon');
  const recovered=await page.evaluate(async()=>{
    const now=Date.now,key='codex-calcs-weekly-tracker-v1',monday=Date.UTC(2030,0,7);
    const denied={configurable:true,get(){throw new DOMException('Blocked','SecurityError')}};
    const storage=Object.getOwnPropertyDescriptor(window,'localStorage');
    const db=Object.getOwnPropertyDescriptor(window,'indexedDB');
    try{
      Date.now=()=>monday-1;
      Object.defineProperty(navigator,'locks',{configurable:true,value:{request(){return Promise.reject(new DOMException('Blocked','SecurityError'))}}});
      Object.defineProperty(window,'indexedDB',denied);
      Object.defineProperty(window,'localStorage',denied);
      await codexWeeklies.toggle('bird',true);
      await codexWeeklies.toggle('conclave',true);
      const active=document.querySelector('#weekly-check-bird').checked&&!document.querySelector('#storageWarning').hidden;
      Object.defineProperty(window,'localStorage',storage);
      Date.now=()=>monday;
      // Another tab already saved the new week while this one was asleep.
      localStorage.setItem(key,JSON.stringify({week:String(monday),friday:String(monday-3*86400000),counts:{natahgasa:1}}));
      await codexWeeklies.toggle('archon',true);
      return [active,JSON.parse(localStorage.getItem(key)).counts];
    }finally{
      Date.now=now;delete navigator.locks;
      Object.defineProperty(window,'localStorage',storage);
      Object.defineProperty(window,'indexedDB',db);
      document.dispatchEvent(new Event('visibilitychange'));
    }
  });
  assert.deepEqual(recovered,[true,{archon:1,conclave:1,natahgasa:1}],'Unsaved changes respect the two different reset days');
  assert.equal(calls,0,'Repeated countdown updates reused the reset label');
}
