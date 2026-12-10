import assert from 'node:assert/strict';

export default async function weekly({$,page,wait,welcome}){
  for(const name of ['eta','eda','netracells'])await $('#weekly-check-'+name).evaluate(box=>box.click());
  assert.equal(await $('#weeklyPulseCount').textContent(),'5 / 5');
  const counts=await page.evaluate(()=>JSON.parse(localStorage.getItem('codex-calcs-weekly-tracker-v1')).counts);
  assert.equal(counts.netracells,1);
  await page.reload();await welcome();
  await wait(()=>document.querySelector('#weeklyPulseCount').textContent==='5 / 5');
  assert(await $('#weekly-check-netracells').isChecked());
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
  const note=await $('.weekly-note').textContent();
  assert(note.includes('週'));
  await $('#weekly-check-catulast').evaluate(el=>el.click());
  assert.equal(await $('.weekly-note').textContent(),note);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('codex-calcs-weekly-tracker-v1')).counts.catulast),3);
  await page.selectOption('#rivenLanguage','auto',{force:true});
  await wait(()=>document.documentElement.lang==='en');
  const countsAtReset=await page.evaluate(()=>{
    const original=Date.now;
    try{
      const next=Date.UTC(2030,0,7);
      Date.now=()=>next-10;
      document.dispatchEvent(new Event('visibilitychange'));
      const add=()=>document.querySelector('[data-w-id="catulast"][data-w-change="1"]');
      add().focus();add().click();add().click();
      const count=()=>JSON.parse(localStorage.getItem('codex-calcs-weekly-tracker-v1')).counts.catulast;
      const previous=count();
      Date.now=()=>next+10;
      add().click();
      return [previous,count(),document.activeElement===add()];
    }finally{Date.now=original;document.dispatchEvent(new Event('visibilitychange'))}
  });
  assert.deepEqual(countsAtReset,[2,1,true]);
  assert.equal(calls,0,'Repeated countdown updates reused the reset label');
}
