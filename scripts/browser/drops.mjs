import assert from 'node:assert/strict';

export default async function drops({$,wait,dropRequests}){
  await $('#ddSearch').fill('Calda Toroid');await wait(()=>document.querySelector('#ddResults').textContent.includes('Calda Toroid'));
  assert.equal(dropRequests(),1);
  assert((await $('#ddResults').innerText()).includes('Scyto Raknoid'));
  if(await $('#ddHotfix').isVisible()){
    for(const [query,result] of [['Meso V21 Relic (Intact)','Lex Prime Blueprint'],['Meso V20 Relic','Owned relics only'],['Ancient Thumper','Rate pending']]){
      await $('#ddSearch').fill(query);
      await $('#ddResults .dd-entry').filter({hasText:result}).first().waitFor();
    }
    assert.match(await $('#ddResults .dd-entry').filter({hasText:'Vespidae Lashalus'}).first().innerText(),/100\.00%/);
  }
  await $('#ddSearch').fill('Brysko Systems');
  await wait(()=>document.querySelector('#ddResults').textContent.includes('Tau Fornax Docks'));
  assert.match(await $('#ddResults').innerText(),/13.89%/);
  await $('#ddCategories [data-category="Bounties"]').click();
  for(const [hub,area] of [['Lastbloom Lounge','Casino'],['Manifold 90-BF','Docks'],['Elder Rustgarden','Junkyard']]){
    await $('#ddSearch').fill(hub);
    await wait(()=>document.querySelector('#ddResults .dd-entry'));
    await $('#ddResults .dd-entry-source').first().filter({hasText:'Tau Fornax '+area}).waitFor();
  }
  await $('#ddSearch').fill('zzzzzz-no-result');
  await wait(()=>document.querySelector('#ddMore').hidden&&document.querySelector('#ddResults .dd-empty'));
}
