import assert from 'node:assert/strict';

export default async function nightwave({$,page,wait}){
  assert.equal(await $('#nwTargetRank').inputValue(),'30');
  for(const [id,value] of Object.entries({nwCurrentRank:29,nwProgress:9000,nwWeeklies:0,nwElites:0,nwDailies:1})){
    await $('#'+id).fill(String(value));
  }
  await $('#nwCalculate').click();
  assert.match(await $('#nwResult').innerText(),/Target reachable today/);
  await $('#nwDailies').fill('0');
  await $('#nwCalculate').click();
  assert.match(await $('#nwResult').innerText(),/Daily resets: 1/);
  await $('#nwDailies').fill('4');
  await $('#nwCalculate').click();
  assert.match(await $('#nwResult').innerText(),/Check your inputs/);
  await $('#nwDailies').fill('0');
  await $('#nwCalculate').click();await wait(()=>document.querySelector('#nwResult').textContent.trim().length>0);
  const forecast=await page.evaluate(()=>{
    const now=Date.now,fmt=window.codexTime.format;
    try{
      window.codexTime.format=date=>new Date(date).toISOString();
      for(const [id,value] of Object.entries({nwCurrentRank:0,nwTargetRank:1,nwProgress:0,nwWeeklies:0,nwElites:0}))document.getElementById(id).value=value;
      const monday=Date.UTC(2026,11,7);
      return [monday-1,monday].map(time=>{
        Date.now=()=>time;
        document.getElementById('nwCalculate').click();
        return document.getElementById('nwResult').textContent;
      });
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
  assert(forecast[0].includes('2026-12-07T00:00:00.000Z'),forecast[0]);
  assert(forecast[1].includes('2026-12-14T00:00:00.000Z'),forecast[1]);
}
