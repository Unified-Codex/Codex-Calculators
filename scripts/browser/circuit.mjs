import assert from 'node:assert/strict';

export default async function circuit({$,page,wait,welcome}){
  await $('#circuitWeekCards .circuit-star[aria-pressed=false]').first().click();
  const lists=await page.evaluate(()=>JSON.parse(localStorage.getItem('codex-circuit-wishlist-v1')));
  assert(lists.normal.includes('Trinity')&&lists.normal.length===2);
  assert.deepEqual(lists.steel,['Braton']);
  await page.reload();await welcome();
  await wait(()=>document.querySelector('#circuitWeekCards .circuit-star'));
  assert.equal(await $('[data-circuit-path][aria-pressed="true"]').getAttribute('data-circuit-path'),'normal');
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('codex-circuit-wishlist-v1'))),lists);
}
