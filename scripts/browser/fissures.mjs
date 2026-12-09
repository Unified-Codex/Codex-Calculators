import assert from 'node:assert/strict';

export default async function fissures({$,page,wait,overflow}){
  await $('#fxRows article').first().waitFor();
  await page.evaluate(()=>{const select=document.getElementById('rivenLanguage');select.value='es';select.dispatchEvent(new Event('change',{bubbles:true}))});
  await wait(()=>document.querySelector('#fxRows').textContent.includes('Captura'));
  assert.equal(await $('#calcChoiceTitle-fissures').textContent(),'Fisuras del Vacío');
  await page.evaluate(()=>{const select=document.getElementById('rivenLanguage');select.value='auto';select.dispatchEvent(new Event('change',{bubbles:true}))});
  await wait(()=>document.querySelector('#fxRows').textContent.includes('Capture'));
  await page.evaluate(()=>{
    window.cueCount=0;
    const start=OscillatorNode.prototype.start;
    OscillatorNode.prototype.start=function(...args){window.cueCount++;return start.apply(this,args)};
  });
  await $('#fxSearch').fill('hepit');
  await $('#fxSuggestions .fx-star').first().click();
  await $('#fxSearch').fill('test 0');
  await $('#fxRows .fx-star').click();
  await wait(()=>window.cueCount>0);
  assert.equal(await $('#fxRows article.fx-watched').count(),1);
  const once=await page.evaluate(()=>window.cueCount);
  await $('#fxSaved').click();
  await $('#fxSaved').click();
  assert.equal(await page.evaluate(()=>window.cueCount),once);
  await $('#fxSummary').click();
  for(const sound of ['sonar','orokin','surge','void']){
    const count=await page.evaluate(()=>window.cueCount);
    await $('#fxSound').selectOption(sound);
    assert(await page.evaluate(()=>window.cueCount)>count);
  }
  const wav=Buffer.alloc(1644);
  wav.write('RIFF');wav.writeUInt32LE(1636,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);
  wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);
  wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(1600,40);
  await $('#fxFile').setInputFiles({name:'test.wav',mimeType:'audio/wav',buffer:wav});
  await wait(()=>document.querySelector('#fxSound').value==='custom');
  await $('#fxPreview').click();await $('#fxDelete').click();
  await wait(()=>document.querySelector('#fxDelete').hidden);
  await $('#fxSound').selectOption({value:''});
  assert(await $('#fxPreview').isDisabled());
  assert(await overflow()<=3);
  await $('#fxSummary').click();
  assert.equal(await $('#fxModes button').count(),3);
  for(let i=0;i<3;i++){
    await $('#fxModes button').nth(i).click();
    assert.equal(await $('#fxRows article').count(),1);
    assert((await $('#fxRows').innerText()).includes('Test '+i));
    assert.match(await $('#fxRows time').innerText(),/^[0-9]{2}:[0-9]{2}:[0-9]{2}$/);
  }
  await $('#fxTier').selectOption('Axi');assert.equal(await $('#fxRows article').count(),0);
  await $('#fxTier').selectOption('');
  assert((await $('#fxNote').innerText()).includes('share the same'));
  await $('#fxRows .fx-star').click();
  await $('#fxRefresh').click();
  await wait(()=>!document.querySelector('#fxRefresh').disabled);
  assert.equal(await $('#fxRows article.fx-watched').count(),1);
  await $('#fxRefresh').click();
  await wait(()=>document.querySelector('#fxStatus').textContent.includes('Last known'));
  assert.equal(await $('#fxRows article').count(),1);
  await page.route('https://api.warframestat.us/pc/fissures',r=>r.fulfill({
    headers:{'access-control-allow-origin':'*'},json:[{id:'broken'},{
      id:'partial',node:'Other (Earth)',tier:'Lith',missionType:'Capture',isStorm:false,isHard:false,
      activation:new Date(Date.now()-1000).toISOString(),expiry:new Date(Date.now()+60000).toISOString()
    }]
  }),{times:1});
  await $('#fxRefresh').click();
  await wait(()=>!document.querySelector('#fxRefresh').disabled);
  assert.match(await $('#fxStatus').textContent(),/Last known/);
  assert.match(await $('#fxRows').innerText(),/Test 2/);
  await page.route('https://api.warframestat.us/pc/fissures',r=>r.fulfill({
    headers:{'access-control-allow-origin':'*'},json:[104,124,155,156].map((id,i)=>({
      id:String(id),node:'TauNode'+id,enemy:'TauNode'+id,tier:'Omnia',
      missionType:['Void Cascade','Survival','Defense','Convoy_defense'][i],isStorm:false,isHard:i%2===0,
      activation:new Date(Date.now()-1000).toISOString(),expiry:new Date(Date.now()+600000).toISOString()
    }))
  }),{times:1});
  await $('#fxRefresh').click();
  await wait(()=>!document.querySelector('#fxRefresh').disabled);
  for(const [mode,a,b] of [[0,'Survival','Convoy'],[1,'Void Cascade','Harvest']]){
    await $('#fxModes button').nth(mode).click();
    const text=await $('#fxRows').innerText();
    assert(text.includes('Fornax')&&text.includes('Perita')&&text.includes(a)&&text.includes(b));
    assert(!text.includes('TauNode'));
  }
  assert(await overflow()<=3);
}
