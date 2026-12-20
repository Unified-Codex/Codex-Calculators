import assert from 'node:assert/strict';
export default async function teshin({$,page}){
  assert.equal(await $('#teshinWeeks article').count(),8);
  const size=await $('#teshinApp .steel-essence-art').evaluate(async icon=>{
    const image=new Image();
    image.src=getComputedStyle(icon).backgroundImage.slice(5,-2);
    await image.decode();
    return [icon.offsetWidth,image.naturalWidth];
  });
  assert.deepEqual(size,[72,224],'Steel Path Honors uses its larger artwork');
  const umbra='#teshinWeeks button[data-reward="umbra"]';
  assert.equal(await $('#teshinWeeks button[data-reward]').count(),8);
  assert.equal(await $('#desktop-toggle-teshin').count(),1);
  assert.equal(await $('[data-push="teshin"]').count(),1);
  await $('#teshinSound').selectOption('');
  await $('#teshinPreview:disabled').waitFor();
  await $(umbra).click();
  await $(umbra+'[aria-pressed="true"]').waitFor();
  assert.deepEqual(await page.evaluate(()=>window.codexPreferences.readJSON('codex-teshin-v1')),
   {favorites:['umbra'],sound:'',volume:55});
  const result=await page.evaluate(()=>{
    const now=Date.now,format=window.codexTime.format;
    const desktop=window.codexDesktop,{enabled,notify}=desktop,alerts=[];
    desktop.enabled=scope=>scope==='teshin'||enabled(scope);
    desktop.notify=(scope,id,end,body,watch)=>alerts.push([scope,id,end,body,watch.matches()]);
    function at(t){
      Date.now=()=>t;
      document.dispatchEvent(new Event('codex-timezone-change'));
      return ['teshinCurrentName','teshinCurrentCost'].map(id=>document.getElementById(id).textContent);
    }
    try{
      const change=Date.UTC(2026,10,9);
      const last=at(change-1);
      const box=document.getElementById('teshinPurchased');
      if(!box.checked)box.click();
      window.codexTime.format=(time,options)=>new Intl.DateTimeFormat('en-US',{...options,timeZone:'UTC'}).format(time);
      const next=at(change);
      const range=document.getElementById('teshinCurrentDates').textContent;
      if(range!=='Nov 9 – Nov 15')throw Error('Unexpected UTC date range '+range);
      const star=document.getElementById('teshinCurrentStar').getAttribute('aria-pressed');
      const week=7*86400000;
      at(change);at(change+week);
      const repeated=at(change+8*week+3600000); // old reset after a suspended tab resumes
      at(change+16*week);
      return [last,next,box.checked,repeated,star,alerts];
    }finally{desktop.enabled=enabled;desktop.notify=notify;window.codexTime.format=format;Date.now=now;document.dispatchEvent(new Event('codex-timezone-change'))}
  });
  const events=[0,16].map(index=>{
    const start=Date.UTC(2026,10,9)+index*7*86400000;
    return ['teshin','teshin|'+start,start+3600000,'Umbra Forma Blueprint · 150 Steel Essence',true];
  });
  assert.deepEqual(result,[['Shotgun Riven Mod','75'],['Umbra Forma Blueprint','150'],false,['Umbra Forma Blueprint','150'],'true',events]);
  await $(umbra).click();
  await $(umbra+'[aria-pressed="false"]').waitFor();
  // Simulate a second tab making the same edit (and changing another star)
  // while this tab is waiting for the preference lock.
  for(const favorites of [['umbra','forma'],[]]){
    const stored=await page.evaluate(async({selector,favorites})=>{
      const key='codex-teshin-v1';
      await navigator.locks.request(key,()=>{
        document.querySelector(selector).click();
        const latest=window.codexPreferences.readJSON(key);
        localStorage.setItem(key,JSON.stringify({...latest,favorites}));
      });
      return navigator.locks.request(key,()=>window.codexPreferences.readJSON(key).favorites);
    },{selector:umbra,favorites});
    assert.deepEqual(stored,favorites);
    assert.equal(await $(umbra).getAttribute('aria-pressed'),String(favorites.includes('umbra')));
  }
}
