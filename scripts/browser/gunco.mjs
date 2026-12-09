import assert from 'node:assert/strict';
export default async function gunco({$,wait}){
  const rows=$('#guncoResultsBody tbody tr');
  await wait(()=>document.querySelector('#guncoResultsBody tbody tr'));
  const before=await rows.count();
  await $('#guncoSearch').fill('zzzzzz-no-weapon');
  assert(await $('#guncoEmpty').isVisible());
  assert.equal(await rows.count(),0);
  await $('#guncoClear').click();
  assert.equal(await rows.count(),before);
  await $('#guncoFilters [data-group="Stances"]').click();
  assert(await rows.count()>0);
  await $('#guncoFilters [data-group="All"]').click();
  await $('#guncoSearch').fill('Torid');
  assert.match(await $('#guncoResultsBody').innerText(),/Torid/i);
}
