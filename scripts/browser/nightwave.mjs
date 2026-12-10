import assert from 'node:assert/strict';

export default async function nightwave({$,page,wait}){
  assert.equal(await $('#nwTargetRank').inputValue(),'30');
  await $('#nwCalculate').click();await wait(()=>document.querySelector('#nwResult').textContent.trim().length>0);
  const forecast=await page.evaluate(()=>{
    const now=Date.now,fmt=window.codexTime.format;
    try{
      Date.now=()=>Date.UTC(2026,11,6,23,59);
      window.codexTime.format=date=>new Date(date).toISOString();
      for(const [id,value] of Object.entries({nwCurrentRank:0,nwTargetRank:1,nwProgress:0,nwWeeklies:0,nwElites:0}))document.getElementById(id).value=value;
      document.getElementById('nwCalculate').click();
      return document.getElementById('nwResult').textContent;
    }finally{Date.now=now;window.codexTime.format=fmt}
  });
  // Simulate an uninterrupted tab returning after the weekly reset.
  const reset=await page.evaluate(()=>{
    const now=Date.now;
    try{
      Date.now=()=>Date.UTC(2030,0,6,23,59);nwCalculate.click();
      Date.now=()=>Date.UTC(2030,0,7);
      document.dispatchEvent(new Event('visibilitychange'));
      document.dispatchEvent(new Event('codex-timezone-change'));
      return nwResult.textContent;
    }finally{Date.now=now}
  });
  assert.match(reset,/reset has passed/);
  await $('#nwTargetRank').fill('0');
  assert(await $('#nwResult').isHidden());
  assert.equal(await $('#nwResult').textContent(),'');
  assert(forecast.includes('2026-12-07T00:00:00.000Z'),forecast);
}
