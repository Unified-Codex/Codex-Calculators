import assert from 'node:assert/strict';

export default async function duplicate({$,wait,page}){
  const labels=await page.evaluate(async()=>{
    const select=document.getElementById('rivenLanguage'),saved=select.value;
    const text=()=>['#dupeBondHint','#dupeBuildHeading','label:has(#dupeBase)','label:has(#dupeRiven)','#dupeModMenu summary','#dupeArcMenu summary']
      .map(sel=>document.querySelector(sel).firstChild.textContent.trim());
    const en=text(),missing=[];
    const choose=async lang=>{
      select.value=lang;select.dispatchEvent(new Event('change',{bubbles:true}));
      for(let i=0;i<150&&select.hasAttribute('aria-busy');i++)await new Promise(resolve=>setTimeout(resolve,20));
    };
    for(const lang of window.codexSupportedLanguages.filter(code=>code!=='en')){
      await choose(lang);
      if(document.documentElement.lang!==lang||text().some((s,i)=>!s||s===en[i]))missing.push(lang);
    }
    await choose(saved);return missing;
  });
  assert.deepEqual(labels,[]);
  await $('#duplicateCritMultiplier').fill('3');
  assert.equal(await $('#duplicateOptimalCC').textContent(),'125.0%');
  assert.equal(await $('#duplicateExpectedDamage').textContent(),'6.13x');
  await $('#dupeBase').fill('25');
  await $('#dupeBloodRush').evaluate(el=>el.click());
  assert.deepEqual((await $('#dupeCurrent strong').allTextContents()).slice(1),['135.0%','135.0%']);
  await $('#dupeBloodRush').evaluate(el=>el.click());
  await $('#dupeRiven').fill('-162');
  assert.deepEqual((await $('#dupeCurrent strong').allTextContents()).slice(1),['0.0%','0.0%']);
  assert.doesNotMatch(await $('#dupeRankResults').textContent(),/-\d/);
  await $('#dupeBase').fill('50');
  await $('#dupeRiven').fill('100');
  await $('#dupeGalvSteel').evaluate(el=>el.click());
  assert.match(await $('#dupeRankResults').textContent(),/Galvanized Steel R4Normal 125\.0%/);
  const bond=$('#dupeTenaciousBond');
  assert(!await bond.isChecked());
  await bond.check();
  assert.equal(await $('#duplicateCritMultiplier').inputValue(),'3');
  assert.equal(await $('#dupeEffective').innerText(),'3× → 4.2×');
  assert.equal(await $('#duplicateOptimalCC').textContent(),'134.4%');
  assert.equal(await $('#duplicateExpectedDamage').textContent(),'8.78x');
  assert.equal(await $('#dupeCurrent strong').first().innerText(),'134.4%');
  assert.match(await $('#dupeRankResults').textContent(),/Galvanized Steel R6Normal 135\.0%/);
  await $('#duplicateCritMultiplier').fill('0');
  assert.equal(await $('#dupeEffective').textContent(),'');
  assert.equal(await $('#dupeRankResults').textContent(),'');
  await $('#duplicateCritMultiplier').fill('2');
  assert.equal(await $('#duplicateOptimalCC').textContent(),'127.3%');
  await bond.uncheck();
  assert.equal(await $('#dupeEffective').textContent(),'');
  await wait(()=>document.querySelector('#duplicateExpectedDamage').textContent.includes('4.00'));
  await $('#duplicateCritMultiplier').fill('0');
  assert.equal(await $('#duplicateCritMultiplier').getAttribute('aria-invalid'),'true');
  assert.equal(await $('#dupeRankResults').textContent(),'');
  await $('#duplicateCritMultiplier').fill('2');
  assert.equal(await $('#duplicateCritMultiplier').getAttribute('aria-invalid'),null);
}
