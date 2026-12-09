import assert from 'node:assert/strict';

export default async function drops({$,wait,dropRequests}){
  await $('#ddSearch').fill('Calda Toroid');await wait(()=>document.querySelector('#ddResults').textContent.includes('Calda Toroid'));
  assert.equal(dropRequests(),1);
  assert((await $('#ddResults').innerText()).includes('Scyto Raknoid'));
  await $('#ddSearch').fill('Brysko Systems');
  await wait(()=>document.querySelector('#ddResults').textContent.includes('Tau Fornax Docks'));
  assert.match(await $('#ddResults').innerText(),/13.89%/);
  await $('#ddSearch').fill('zzzzzz-no-result');
  await wait(()=>document.querySelector('#ddMore').hidden&&document.querySelector('#ddResults .dd-empty'));
}
