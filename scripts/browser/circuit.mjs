import assert from 'node:assert/strict';

export default async function circuit({$,page,wait,welcome}){
  const key='codex-circuit-wishlist-v1';
  await $('#codexClockFormat').selectOption('h12',{force:true});
  assert.match(await $('#circuitResetWhen').innerText(),/AM|PM/);
  await $('#codexClockFormat').selectOption('h23',{force:true});
  assert.doesNotMatch(await $('#circuitResetWhen').innerText(),/AM|PM/);
  await $('#codexClockFormat').selectOption('auto',{force:true});
  // A concurrent Steel Path edit lands before the normal view gets its
  // storage event. Both stars must survive after the write and reload.
  await page.evaluate(key=>{
    const saved=JSON.parse(localStorage.getItem(key));
    saved.steel.push('Lato');
    localStorage.setItem(key,JSON.stringify(saved));
  },key);
  const star=$('#circuitWeekCards .circuit-star[aria-pressed=false]').first();
  await star.focus();
  await star.press('Space');
  // Wait for the edit itself, including when IndexedDB handles the lock.
  await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.normal?.length===2,key);
  const lists=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  assert(lists.normal.includes('Trinity')&&lists.normal.length===2);
  assert.deepEqual(lists.steel,['Braton','Lato']);
  assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('aria-pressed')),'true');
  await page.reload();await welcome();
  await wait(()=>document.querySelector('#circuitWeekCards .circuit-star'));
  assert.equal(await $('[data-circuit-path][aria-pressed="true"]').getAttribute('data-circuit-path'),'normal');
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('codex-circuit-wishlist-v1'))),lists);
}
