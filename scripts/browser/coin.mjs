import assert from 'node:assert/strict';

export default async function coin({$,page,wait}){
  const outcomes=await page.evaluate(async()=>{
    const random=crypto.getRandomValues;
    try{
      const results=[];
      for(const pair of [[0,1],[1,1],[0,0]]){
        crypto.getRandomValues=bytes=>{bytes[0]=pair.shift()?0xffffffff:0;return bytes};
        document.querySelector('#coinFlipOnce').click();await Promise.resolve();
        results.push(document.querySelector('#coinOutcome').textContent);
      }
      return results;
    }finally{crypto.getRandomValues=random}
  });
  assert.deepEqual(outcomes,['Lotus Wins','Natah Wins','The Void always wins in the end, Kiddo']);
  await $('#coinFlipTen').click();await $('#coinSummary').waitFor({state:'visible'});
  await page.evaluate(()=>Promise.all([...document.querySelectorAll('#coinDisc img')].map(i=>i.decode())));
}
