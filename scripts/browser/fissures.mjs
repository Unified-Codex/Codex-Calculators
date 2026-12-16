import {testClip} from './feeds.mjs';
import assert from 'node:assert/strict';

export default async function fissures({$,page,wait,overflow}){
  // Stars and sound preferences share one asynchronous cross-tab writer.
  const settle=()=>page.evaluate(()=>navigator.locks.request('codex-fissure-favorites-v1',()=>{}));
  await $('#fxRows article').first().waitFor();
  const language=async lang=>{
    await page.evaluate(l=>{const select=document.getElementById('rivenLanguage');select.value=l;select.dispatchEvent(new Event('change',{bubbles:true}))},lang);
    await page.waitForFunction(l=>document.documentElement.lang===l,lang==='auto'?'en':lang);
  };
  await language('es');
  await wait(()=>document.querySelector('#fxRows').textContent.includes('Captura'));
  assert.equal(await $('#calcChoiceTitle-fissures').textContent(),'Fisuras del Vacío');
  await language('auto');
  await wait(()=>document.querySelector('#fxRows').textContent.includes('Capture'));
  await page.evaluate(()=>{
    window.cueCount=0;
    const start=OscillatorNode.prototype.start;
    OscillatorNode.prototype.start=function(...args){window.cueCount++;return start.apply(this,args)};
  });
  await $('#fxSearch').fill('hepit');
  await $('#fxSuggestions .fx-star').first().click();
  await settle();
  await $('#fxSearch').fill('test 0');
  await $('#fxRows .fx-star').click();
  await settle();
  await wait(()=>window.cueCount>0);
  assert.equal(await $('#fxRows article.fx-watched').count(),1);
  const once=await page.evaluate(()=>window.cueCount);
  await $('#fxSaved').click();
  await $('#fxSaved').click();
  assert.equal(await page.evaluate(()=>window.cueCount),once);
  await $('#fxSummary').click();
  assert(await $('#fxSound').evaluate(el=>el.offsetWidth<=el.parentElement.clientWidth+1),'Sound picker overflows its label');
  for(const sound of ['sonar','orokin','surge','void']){
    const count=await page.evaluate(()=>window.cueCount);
    await $('#fxSound').selectOption(sound);
    await settle();
    assert(await page.evaluate(()=>window.cueCount)>count);
  }
  const clips=['zarium','cache','duviri','clem','ordis','wally','arbiter'];
  await page.evaluate(()=>{
    const proto=AudioBufferSourceNode.prototype,start=proto.start;
    window.clipStarts=[];
    proto.start=function(...args){
      if(this.buffer?.length>1)window.clipStarts.push([this.buffer.sampleRate,this.buffer.duration,
        this.buffer.getChannelData(0).some(x=>Math.abs(x)>.1)]);
      return start.apply(this,args);
    };
    window.restoreClips=()=>{proto.start=start};
  });
  for(const name of clips){
    await $('#fxSound').selectOption(name);await settle();
    assert.match(await $('#fxSummary').textContent(),/WF ·/);
  }
  const played=await page.evaluate(()=>{window.restoreClips();return window.clipStarts});
  assert.equal(played.length,clips.length);
  assert(played.every(([hz,sec,audible])=>hz===16000&&sec>.5&&sec<5&&audible));
  // Choosing a preset during a slow private upload must not auto-play the file.
  await page.evaluate(()=>{
    const proto=AudioContext.prototype,decode=proto.decodeAudioData;
    proto.decodeAudioData=async function(...args){
      proto.decodeAudioData=decode;
      const result=await decode.apply(this,args);
      return new Promise(resolve=>{window.finishUpload=()=>resolve(result)});
    };
  });
  await $('#fxFile').setInputFiles(testClip());
  await wait(()=>!!window.finishUpload);
  await $('#fxSound').selectOption('ordis');
  await page.evaluate(()=>{window.finishUpload();delete window.finishUpload});
  await wait(()=>!document.querySelector('#fxDelete').hidden);
  await settle();
  assert.equal(await $('#fxSound').inputValue(),'ordis');
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('codex-fissure-favorites-v1')).sound),'ordis');
  await $('#fxDelete').click();await wait(()=>document.querySelector('#fxDelete').hidden);
  await $('#fxFile').setInputFiles(testClip());
  await wait(()=>document.querySelector('#fxSound').value==='custom');
  await settle();
  await $('#fxPreview').click();await $('#fxDelete').click();
  await wait(()=>document.querySelector('#fxDelete').hidden);
  await settle();
  await $('#fxSound').selectOption({value:''});
  await settle();
  assert(await $('#fxPreview').isDisabled());
  assert(await overflow()<=3);
  await $('#fxSummary').click();
  assert.equal(await $('#fxModes button').count(),4);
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
  await settle();
  await $('#fxRefresh').click();
  await wait(()=>!document.querySelector('#fxRefresh').disabled);
  assert.equal(await $('#fxRows article.fx-watched').count(),1);
  await $('#fxRefresh').click();
  await wait(()=>!document.querySelector('#fxRefresh').disabled);
  assert.match(await $('#fxStatus').textContent(),/Last known/);
  assert.equal(await $('#fxRows article').count(),1);
  await $('#fxSummary').click();
  await $('#fxSound').selectOption('void');
  await settle();
  const beforePartial=await page.evaluate(()=>window.cueCount);
  await page.route('https://api.warframestat.us/pc/fissures',r=>r.fulfill({
    headers:{'access-control-allow-origin':'*'},json:[{id:'broken'},{
      id:'partial',node:'Hepit (Void)',tier:'Lith',missionType:'Capture',isStorm:false,isHard:false,
      activation:new Date(Date.now()-1000).toISOString(),expiry:new Date(Date.now()+60000).toISOString()
    }]
  }),{times:1});
  await $('#fxRefresh').click();
  await wait(()=>!document.querySelector('#fxRefresh').disabled);
  assert.match(await $('#fxStatus').textContent(),/Last known/);
  assert.match(await $('#fxRows').innerText(),/Test 2/);
  await page.evaluate(()=>navigator.locks.request('codex-fissures-heard',()=>{}));
  assert(await page.evaluate(()=>window.cueCount)>beforePartial);
  const heard=await page.evaluate(()=>JSON.parse(localStorage.getItem('codex-fissure-heard-v1')));
  assert(heard.partial);
  assert(!Object.keys(heard).some(id=>id.includes('storm')),'Retained Railjack rows are silent');
  await $('#fxSound').selectOption('');
  await settle();
  await $('#fxSummary').click();
  await page.route('https://api.warframestat.us/pc/fissures',r=>r.fulfill({
    headers:{'access-control-allow-origin':'*'},json:[104,124,155,156,155,0].map((id,i)=>({
      id:'fissure'+i,node:id?'TauNode'+id:'Circulus (Lua)',enemy:id?'TauNode'+id:'Grineer',tier:'Omnia',
      missionType:['Void Cascade','Survival','Defense','Convoy_defense','Defense','Survival'][i],isStorm:false,isHard:i===0||i===2||i===5,
      activation:new Date(Date.now()-1000).toISOString(),expiry:new Date(Date.now()+600000).toISOString()
    }))
  }),{times:1});
  await $('#fxRefresh').click();
  await wait(()=>!document.querySelector('#fxRefresh').disabled);
  const modes=$('#fxModes button');
  assert.deepEqual(await $('#fxModes b').allTextContents(),['0','1','0','5']);
  await modes.nth(1).click();
  assert.match(await $('#fxRows').innerText(),/Circulus/);
  await $('#fxSearch').fill('tau');
  assert.equal(await $('#fxSuggestions .fx-star').count(),0);
  assert.equal(await $('#fxRows article').count(),0);
  await modes.nth(3).click();
  assert.match(await modes.nth(3).textContent(),/Tau/);
  assert.deepEqual(await $('#fxRows h2').allTextContents(),['Base Path','Steel Path']);
  const text=await $('#fxRows').innerText();
  for(const name of ['Fornax','Perita','Convoy','Harvest','Survival','Void Cascade'])assert(text.includes(name));
  assert(!/TauNode|Circulus/.test(text));
  assert.equal(await $('#fxSuggestions .fx-star').count(),3);
  assert.match(await $('#fxSuggestions').innerText(),/Steel Path.*Basalt/);
  await $('#fxSearch').fill('Coral');
  const stars=$('#fxRows .fx-star');
  assert.equal(await stars.count(),2);
  await stars.nth(1).click();
  await settle();
  assert.deepEqual(await stars.evaluateAll(nodes=>nodes.map(b=>b.dataset.favorite)),['0|coral (perita)','1|coral (perita)']);
  assert.equal(await stars.first().getAttribute('aria-pressed'),'false');
  assert.equal(await modes.nth(3).evaluate(el=>el.classList.contains('fx-watched')),true);
  await $('#fxSaved').click();
  assert.deepEqual(await $('#fxRows h2').allTextContents(),['Steel Path']);
  assert.equal(await $('#fxRows article').count(),1);
  await $('#fxSaved').click();
  await $('#fxTier').selectOption('Lith');
  assert.equal(await $('#fxRows h2').count(),0);
  await $('#fxTier').selectOption('');
  assert.equal(await $('#fxRows article').count(),5);
  assert(await overflow()<=3);
  // Expired feeds must not overwrite a newer still-live rotation.
  const expired={id:'expired',node:'Gone (Earth)',tier:'Lith',missionType:'Capture',isStorm:false,isHard:false,
    activation:new Date(Date.now()-120000).toISOString(),expiry:new Date(Date.now()-60000).toISOString()};
  await page.route('https://api.warframestat.us/pc/fissures',r=>r.fulfill({
    headers:{'access-control-allow-origin':'*'},json:[expired]}),{times:1});
  await $('#fxRefresh').click();
  await wait(()=>!document.querySelector('#fxRefresh').disabled);
  assert.match(await $('#fxStatus').textContent(),/Last known/);
  assert.equal(await $('#fxRows article').count(),5);

  // A successful HTTP response with a single surviving mission must not
  // displace a healthier rotation or prevent recovery on the next refresh.
  await modes.first().click();
  await $('#fxSearch').fill('');
  const now=Date.now(),date=offset=>new Date(now+offset).toISOString();
  const old=Array.from({length:36},(_,i)=>({...expired,id:'gone-'+i,activation:date(-900000),expiry:date(-300000)}));
  const current=Array.from({length:25},(_,i)=>({...expired,id:'live-'+i,node:'Live '+i+' (Earth)',
    activation:date(-300000),expiry:date(600000)}));
  const mixed=[...old,current[0]];
  const refresh=async json=>{
    await page.route('https://api.warframestat.us/pc/fissures',r=>r.fulfill({
      headers:{'access-control-allow-origin':'*'},json}),{times:1});
    await $('#fxRefresh').click();
    await wait(()=>!document.querySelector('#fxRefresh').disabled);
  };
  // Isolate the shared 30-second cache from the other tracker tests.
  const recovery=await page.evaluateHandle(()=>{
    const original=window.codexRotations;
    const fixture={calls:0,reply:null,restore(){window.codexRotations=original}};
    window.codexRotations=async()=>{
      fixture.calls++;
      if(!fixture.reply)throw Error('Offline');
      return fixture.reply;
    };
    return fixture;
  });
  try{
    const healthy=current.slice(4,12);
    await refresh(healthy);
    assert.equal(await recovery.evaluate(f=>f.calls),0,'A complete rotation avoids the backup');
    const snapshot=()=>page.evaluate(()=>window.codexFissureModel.snapshot());
    const countNode=i=>$('#fxRows article b').filter({hasText:new RegExp('^Live '+i+'$')}).count();
    const saved=await snapshot();
    assert.equal(saved.rows.length,healthy.length);
    await refresh([]);
    assert.equal(await recovery.evaluate(f=>f.calls),1);
    assert.equal(await $('#fxRows article').count(),healthy.length,'Unverified emptiness cannot clear a live snapshot');
    assert.match(await $('#fxStatus').textContent(),/Last known/);
    for(let n=1;n<=3;n++){
      await refresh(current.slice(0,n));
      assert.equal(await recovery.evaluate(f=>f.calls),1+n,'Check sparse rotations independently');
      assert.equal(await countNode(0),1,'Show valid new rows during a backup outage');
      assert.equal(await countNode(4),1,'Keep still-live rows from the confirmed snapshot');
      assert.equal((await snapshot()).time,saved.time,'Partial results cannot advance the confirmed timestamp');
    }
    await refresh([...old.map(row=>({...row,expiry:date(-5000)})),...healthy]);
    assert.equal(await recovery.evaluate(f=>f.calls),4,'Allow ordinary overlap at a rotation boundary');
    await refresh(mixed);
    assert.equal(await recovery.evaluate(f=>f.calls),5);
    assert.match(await $('#fxStatus').textContent(),/Last known/);
    assert.equal(await $('#fxRows article').count(),healthy.length+1,'Keep the surviving primary and previous live missions');
    const mirror=current.map(row=>({...row,id:'mirror-'+row.id}));
    await recovery.evaluate((f,rows)=>{f.reply={time:Date.now()-120000,fissures:rows,syndicateMissions:[]}},mirror);
    await refresh(mixed);
    assert.equal(await countNode(4),1);
    assert.equal(await countNode(24),0,'An older mirror cannot replace the confirmed snapshot');
    await recovery.evaluate(f=>{f.reply.time=Date.now()});
    await refresh(mixed);
    assert.equal(await recovery.evaluate(f=>f.calls),7);
    assert.match(await $('#fxStatus').textContent(),/Backup feed/);
    assert.equal(await $('#fxRows article').count(),25,'The same mission on two providers with different IDs gets one card');
    assert.equal(await countNode(0),1);
    await recovery.evaluate(f=>{f.reply={time:Date.now(),fissures:[],syndicateMissions:[],emptyConfirmed:true}});
    await refresh([]);
    assert.equal(await $('#fxRows article').count(),0,'Independent confirmation allows an empty rotation');
    assert.equal((await snapshot()).rows.length,0);
  }finally{await recovery.evaluate(f=>f.restore());await recovery.dispose()}

  // Personal stars and accepted groups stay separate until an explicit add.
  const groups=$('#fxGroups'),dialog=groups.locator('.fg-dialog');
  assert(await groups.isHidden());
  const before=await page.evaluate(()=>{
    const stars=localStorage.getItem('codex-fissure-favorites-v1');
    const groups=localStorage.getItem('codex-favorite-groups-v1');
    window.codexSendShare=(kind,payload,title)=>{window.fxSent={kind,payload,title};return true};
    window.codexShareAccepted=async id=>{window.fxAck=id;return true};
    document.dispatchEvent(new Event('codex-language-changed'));
    return {stars,groups};
  });
  const own=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('codex-fissure-favorites-v1')));
  const open=async()=>{await groups.locator('.fg-open').click();await dialog.waitFor()};
  const id='61ee9f0c-7953-40dc-9190-1ed118ad311a';
  const checks=groups.locator('.fg-list input[type=checkbox]'),views=groups.locator('.fg-views .fg-view');
  const chosen=()=>checks.evaluateAll(boxes=>boxes.map(b=>[b.checked,b.disabled]));
  const complete=async labels=>{
    assert.deepEqual(await chosen(),Array.from({length:4},()=>[true,true]));
    const hint=await groups.locator('.fg-hint').innerText();
    assert.match(hint,/4\s*\/\s*4/);assert.match(hint,/already/i);
    for(const action of ['.fg-all','.fg-none','.fg-add'])assert(await groups.locator(action).isHidden());
    assert.equal(await views.count(),labels.length);
    for(const label of labels)assert(await views.filter({hasText:label}).isVisible(),label);
    assert(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+2));
  };
  try{
    await open();
    await groups.locator('.fg-name').fill('Omnia runs');
    await groups.locator('.fg-send').click();
    await dialog.waitFor({state:'hidden'});
    const sent=await page.evaluate(()=>window.fxSent);
    assert.equal(sent.kind,'fissures');assert.equal(sent.title,'Omnia runs');
    const shared=JSON.parse(sent.payload);
    assert.equal(shared.length,JSON.parse(before.stars).nodes.length);
    assert(shared.some(row=>row.mode===1&&row.node==='Coral (Perita)'));
    for(const row of shared)assert.deepEqual(Object.keys(row).sort(),['missionType','mode','node']);
    const review=items=>page.evaluate(([items,id])=>
      window.codexShareTypes.fissures(JSON.stringify(items),'Test_Tenno',id,'Relics'),[items,id]);
    const hepit={mode:0,node:'Hepit (Void)',missionType:'Capture'};
    assert.equal(await review([{...hepit,mode:2}]),false);
    assert.equal(await review([hepit,{...hepit,node:'HEPIT (Void)'}]),false);
    assert.equal(await review([{...hepit,volume:99}]),false);
    await review([hepit,{...hepit,mode:1},{mode:0,node:'TauNode155',missionType:'Defense'},
      {mode:2,node:'Erato (Veil)',missionType:'Orphix'}]);
    await dialog.waitFor();
    assert.match(await dialog.innerText(),/Coral/);
    assert.match(await dialog.innerText(),/Railjack/);
    await groups.locator('.fg-accept').click();await dialog.waitFor({state:'hidden'});
    assert.equal(await page.evaluate(()=>window.fxAck),id);
    assert.deepEqual(await own(),JSON.parse(before.stars));
    // Keep the @ on the left of the handle and the selected count first in RTL.
    await language('ar');
    await open();await groups.locator('.fg-select').selectOption(id);
    assert.match(await groups.locator('.fg-sender').textContent(),/\u2066@Test_Tenno\u2069/);
    assert.match(await groups.locator('.fg-select').getAttribute('title'),/\u2066@Test_Tenno\u2069/);
    await groups.locator('.fg-none').click();
    assert.equal(await groups.locator('.fg-count').textContent(),'\u20660 / 3\u2069');
    await groups.locator('.fg-close').click();await dialog.waitFor({state:'hidden'});
    await language('auto');
    await open();
    await groups.locator('.fg-select').selectOption(id);
    assert.match(await groups.locator('.fg-select option[value="'+id+'"]').getAttribute('title'),/Test_Tenno/);
    // Base Hepit is already starred. A locked check is neither a new
    // selection nor something the group can remove from personal favorites.
    assert.deepEqual(await chosen(),[[true,true],[true,false],[true,false],[true,false]]);
    assert.equal(await groups.locator('.fg-count').innerText(),'3 / 3');
    await groups.locator('.fg-none').click();
    assert.deepEqual(await chosen(),[[true,true],[false,false],[false,false],[false,false]]);
    assert.equal(await groups.locator('.fg-count').innerText(),'0 / 3');
    assert(await groups.locator('.fg-add').isDisabled());
    assert.deepEqual(await own(),JSON.parse(before.stars));
    await groups.locator('.fg-all').click();
    assert.deepEqual(await chosen(),[[true,true],[true,false],[true,false],[true,false]]);
    assert.equal(await groups.locator('.fg-count').innerText(),'3 / 3');
    // Another tab writes immediately before the locked union. Simulate a
    // delayed storage event and require the add to preserve the new fields.
    const latest=await page.evaluate(()=>{
      const key='codex-fissure-favorites-v1',data=JSON.parse(localStorage.getItem(key));
      data.volume='31';data.nodes.push({mode:0,node:'Ukko (Void)',missionType:'Capture'});
      localStorage.setItem(key,JSON.stringify(data));return data;
    });
    await groups.locator('.fg-add').click();await dialog.waitFor({state:'hidden'});await settle();
    const merged=await own();
    assert.deepEqual({...merged,nodes:[]},{...latest,nodes:[]});
    assert.equal(merged.nodes.length,latest.nodes.length+3);
    assert.deepEqual(merged.nodes.slice(0,latest.nodes.length),latest.nodes);
    assert(merged.nodes.some(row=>row.mode===0&&row.node==='Coral (Perita)'&&row.missionType==='Harvest'));
    assert(merged.nodes.some(row=>row.mode===2&&row.node==='Erato (Veil)'));
    assert(merged.nodes.some(row=>row.mode===1&&row.node==='Hepit (Void)'));
    await open();await groups.locator('.fg-select').selectOption(id);
    await complete(['Base Path','Steel Path','Tau','Railjack']);
    await groups.locator('.fg-delete').click();await groups.locator('.fg-confirm').click();
    await wait(()=>!JSON.parse(localStorage.getItem('codex-favorite-groups-v1')||'[]').some(g=>g.id==='61ee9f0c-7953-40dc-9190-1ed118ad311a'));
    assert.deepEqual(await own(),merged);
    if(await dialog.isVisible())await groups.locator('.fg-close').click();
    // A Steel-only group used to reopen with four empty boxes and a
    // 0 / 4 counter. Reproduce it with no live rotation on the Base tab.
    const steel=['Casta (Ceres)','Tuvul Commons (Zariman)','Helene (Saturn)','Hydron (Sedna)']
      .map((node,i)=>({mode:1,node,missionType:i===1?'Void Cascade':'Defense'}));
    const steelID='282ddfab-9492-4c26-a1cb-d31ca5e972d5';
    assert(await page.evaluate(([items,id])=>window.codexShareTypes.fissures(
      JSON.stringify(items),'Unified_Codex',id),[steel,steelID]));
    await groups.locator('.fg-accept').click();await dialog.waitFor({state:'hidden'});
    assert.deepEqual(await own(),merged);
    await open();await groups.locator('.fg-select').selectOption(steelID);
    assert.equal(await groups.locator('.fg-count').innerText(),'4 / 4');
    await groups.locator('.fg-add').click();await dialog.waitFor({state:'hidden'});await settle();
    const added=await own();
    assert.equal(added.nodes.length,merged.nodes.length+4);
    for(const item of steel)assert.equal(added.nodes.filter(f=>f.mode===1&&f.node===item.node).length,1);
    await modes.first().click();await $('#fxTier').selectOption('Lith');await $('#fxSearch').fill('no matches');
    await open();await groups.locator('.fg-select').selectOption(steelID);
    await complete(['Steel Path']);
    await views.click();await dialog.waitFor({state:'hidden'});
    assert.equal(await modes.nth(1).getAttribute('aria-pressed'),'true');
    assert.equal(await $('#fxSaved').getAttribute('aria-pressed'),'true');
    assert.equal(await $('#fxTier').inputValue(),'');
    assert.equal(await $('#fxSearch').inputValue(),'');
    const visibleStars=await $('#fxSuggestions .fx-star[aria-pressed=true]').evaluateAll(rows=>rows.map(r=>r.dataset.favorite));
    for(const item of steel)assert(visibleStars.includes('1|'+item.node.toLowerCase()),item.node);
    assert.deepEqual(await own(),added,'Viewing saved favorites never adds duplicates');
    await $('#fxSaved').click();await modes.first().click();
  }finally{
    await page.evaluate(({stars,groups})=>{
      delete window.codexSendShare;delete window.codexShareAccepted;delete window.fxSent;delete window.fxAck;
      for(const [key,value] of [['codex-fissure-favorites-v1',stars],['codex-favorite-groups-v1',groups]]){
        if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value);
        window.dispatchEvent(new StorageEvent('storage',{key,storageArea:localStorage}));
      }
      document.dispatchEvent(new Event('codex-language-changed'));
    },before);
  }
}
