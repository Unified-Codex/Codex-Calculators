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
  const result=await page.evaluate(()=>{
    const now=Date.now,format=window.codexTime.format;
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
      return [last,next,box.checked,at(change+8*7*86400000)];
    }finally{window.codexTime.format=format;Date.now=now;document.dispatchEvent(new Event('codex-timezone-change'))}
  });
  assert.deepEqual(result,[['Shotgun Riven Mod','75'],['Umbra Forma Blueprint','150'],false,['Umbra Forma Blueprint','150']]);
}
