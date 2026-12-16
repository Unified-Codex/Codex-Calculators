import assert from 'node:assert/strict';

export default async function bounties({$,page,wait,overflow,width,advanceExpiry}){
  await wait(()=>document.querySelectorAll('#btBoards section').length===8&&!document.querySelector('#btRefresh').disabled);
  assert.equal(await $('#btMission option').filter({hasText:/^Legacyte Harvest$/}).count(),1);
  const cards=$('#btBoards article');
  const total=33+2+3+8+6; // Main, special and Narmer jobs, night hunts, then field offers by board.
  assert.equal(await cards.count(),total);
  // Each board follows its own column, including after lazy reward tables change height.
  const boardRects=()=>$('#btBoards section').evaluateAll(async list=>{
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
    // Clicking a summary can scroll it into view on a short screen.
    const origin=list[0].getBoundingClientRect().top;
    return list.map(el=>{
      const {x,top,bottom}=el.getBoundingClientRect();
      return {x,top:top-origin,bottom:bottom-origin};
    });
  });
  const columns=width===3840?4:width>=1072?2:1;
  const checkGaps=rects=>rects.slice(columns).forEach((rect,i)=>{
    assert.equal(rect.x,rects[i].x);
    assert(Math.abs(rect.top-rects[i].bottom-16)<1,'Unexpected gap between bounty boards');
  });
  const before=await boardRects();
  checkGaps(before);
  const rewards=$('#btBoards section').first().locator('article details > summary').first();
  await rewards.click();
  await wait(()=>document.querySelector('#btBoards section article details[open]')?.children.length>1);
  const expanded=await boardRects();
  await $('#btSearch').fill(' ');
  await wait(()=>document.querySelector('#btBoards section article details[open]')?.children.length>1);
  await $('#btSearch').fill('');
  checkGaps(expanded);
  assert(expanded[columns].top>before[columns].top);
  for(let i=columns+1;i<2*columns;i++)assert.equal(expanded[i].top,before[i].top);
  await rewards.click();
  const closed=await boardRects();
  checkGaps(closed);
  assert.equal(closed[columns].top,before[columns].top);
  const tau=$('#btBoards section[data-board="t"]');
  assert.equal(await tau.locator('time[data-end]').count(),1);
  assert.equal(await tau.locator('article').count(),0);
  assert.equal(await tau.locator('[data-hub]').count(),3);
  assert.equal(await tau.locator('.bt-location').count(),12);
  await $('#btBoard').selectOption('t');
  assert(await $('#btSave').isDisabled());
  await $('#btMission').selectOption('tau:Spy');
  assert.deepEqual(await tau.locator('[data-hub]').evaluateAll(list=>list.map(x=>x.dataset.hub)),['Docks','Junkyard']);
  await $('#btReset').click();
  await $('#btSearch').fill('Brysko Neuroptics');
  assert.equal(await tau.locator('[data-hub]').count(),1);
  const casino=tau.locator('[data-hub="Casino"]');
  await casino.locator(':scope > summary').click();
  await casino.locator('.bt-location summary').first().click();
  await wait(()=>document.querySelector('[data-hub="Casino"] .bt-location p'));
  assert.match(await casino.innerText(),/13.16%/);
  assert(!(await casino.innerText()).includes('270000X Chips'));
  assert(await overflow()<=3);
  await casino.locator('.bt-location summary').first().click();
  await casino.locator(':scope > summary').click();
  await $('#btReset').click();
  const nightcap=$('#btBoards section[data-board="n"]');
  const boardOrder=await $('#btBoard option').allTextContents();
  // Edits are serialized with other tabs. A click can finish while its
  // preference lock is still queued. Observe the committed UI before reading.
  async function pinNightcap(value){
    await nightcap.locator('.bt-pin').click();
    await nightcap.locator('.bt-pin[aria-pressed="'+value+'"]').waitFor();
  }
  async function changeFavorite(button,expected){
    await button.click();
    await page.waitForFunction(count=>document.querySelectorAll('#btSaved > div').length===count,expected);
  }
  await pinNightcap(true);
  assert.equal(await $('#btBoards section').first().getAttribute('data-board'),'n');
  assert.equal(await $('#btSaved button').count(),0);
  assert.deepEqual(await $('#btBoard option').allTextContents(),boardOrder);
  await $('#btOnly').check();
  assert.equal(await cards.count(),0);
  await $('#btOnly').uncheck();
  await nightcap.locator('.bt-hide').click();
  await nightcap.waitFor({state:'detached'});
  assert.equal(await $('#btBoard option[value="n"]').count(),0);
  assert.equal(await $('#btMission optgroup[label*="Nightcap"]').count(),0);
  await $('#btReset').click();
  assert.equal(await cards.count(),total-3);
  await $('#btHiddenTitle').click();
  await $('#btRestore [data-board="n"]').click();
  await nightcap.waitFor();
  assert.equal(await nightcap.locator('.bt-pin').getAttribute('aria-pressed'),'true');
  await pinNightcap(false);
  assert.equal(await cards.count(),total);
  assert(!(await $('#btBoard').innerText()).includes('Steel Meridian'));
  assert((await $('#btBoard').innerText()).includes('Entrati · Necralisk'));
  assert(!(await $('#btMission').innerText()).includes('Terrorem'));
  assert.equal(await $('#btMission option').filter({hasText:/^Void Armageddon$/}).count(),1);
  const cetus=$('#btBoards section').filter({hasText:'Ostrons'});
  assert((await cetus.locator('article').first().innerText()).includes('Search and Rescue'));
  const boardPanel=b=>$('#btBoards section[data-board="'+b+'"]');
  const subgroup=(b,tier)=>boardPanel(b).locator('.bt-subgroup[data-tier="'+tier+'"]');
  const locations=b=>boardPanel(b).locator('.bt-location');
  const toggleGroup=el=>el.locator(':scope > summary').click();
  assert.equal(await $('#btBoards details[open]').count(),0);
  await $('#btSearch').fill('Tent C');
  await toggleGroup(subgroup('e','field'));
  await locations('e').first().locator('article').first().waitFor({state:'visible'});
  await $('#btSearch').fill('');
  assert.equal(await boardPanel('e').locator('.bt-location[open]').count(),3);
  await toggleGroup(subgroup('e','field'));
  await wait(()=>!document.querySelector('#btBoards [data-board="e"] .bt-location[open]'));
  for(const [b,tiers,sites] of [
    ['e',['field','hunt','N'],['TentA','TentB','TentC']],
    ['v',['field','heist','N'],['BountyCoolantCoil','BountyDigSite','BountyNefsHead','BountyPufferFarm','BountyRepairBay','BountySunDial','BountyWarehouse']],
    ['d',['field','V','A'],['ChamberA','ChamberB','ChamberC','TentA','TentB']]
  ]){
    assert.deepEqual(await boardPanel(b).locator('.bt-subgroup').evaluateAll(list=>list.map(x=>x.dataset.tier)),tiers);
    assert.deepEqual(await locations(b).evaluateAll(list=>list.map(x=>x.dataset.site)),sites);
    await toggleGroup(subgroup(b,'field'));
    if(b==='e'){
      for(const tent of await locations(b).all())await tent.locator('article').first().waitFor({state:'visible'});
      await toggleGroup(locations(b).first());
      await locations(b).first().locator('article').first().waitFor({state:'hidden'});
      assert(await locations(b).last().locator('article').first().isVisible());
      await toggleGroup(subgroup(b,'field'));
      await toggleGroup(subgroup(b,'field'));
      await locations(b).first().locator('article').first().waitFor({state:'visible'});
    }else assert(await locations(b).first().locator('article').first().isHidden());
  }
  const chamber=locations('d').first(),warehouse=locations('v').last();
  for(const [site,label,names] of [[chamber,'Chamber A',["Reclaim What's Ours",'Cleanse the Land']],
    [warehouse,'Warehouse',['Tax the Taxmen','Financial Liberation']]]){
    await toggleGroup(site);
    assert.equal(await site.locator(':scope > summary').textContent(),label);
    assert.deepEqual(await site.locator('strong').allInnerTexts(),names);
    assert(await site.locator('article').first().isVisible());
    await changeFavorite(site.locator('button').first(),1);
    assert.equal(await $('#btBoards .bt-location button[aria-pressed="true"]').count(),2);
    assert.equal(await $('#btSaved > div').count(),1);
    await changeFavorite(site.locator('button').first(),0);
  }
  assert.equal(await $('#btBoards .bt-location[open]').count(),5);
  assert(await overflow()<=3,'Expanded field locations overflow');
  checkGaps(await boardRects());
  await $('#btSearch').fill('Chamber B');
  assert.equal(await locations('d').count(),1);
  assert.equal(await locations('d').first().getAttribute('data-site'),'ChamberB');
  await $('#btReset').click();
  const tents=locations('e');
  assert.deepEqual(await tents.locator('strong').allTextContents(),['Capture the Grineer Agent','Find the Hidden Artifact','Capture the Grineer Agent']);
  await changeFavorite(tents.first().locator('button'),1);
  assert.equal(await tents.locator('button[aria-pressed="true"]').count(),2);
  assert.equal(await $('#btSaved > div').count(),1);
  await $('#btSearch').fill('Tent C');
  assert.equal(await tents.count(),1);
  assert.equal(await tents.first().getAttribute('data-site'),'TentC');
  await changeFavorite(tents.first().locator('button'),0);
  await $('#btReset').click();
  for(const [b,local,foreign] of [['e','Unum','Crush'],['v','Crush','Unum']]){
    const panel=$('#btBoards section[data-board="'+b+'"]');
    assert.equal(await subgroup(b,'N').getAttribute('open'),null);
    await toggleGroup(subgroup(b,'N'));
    const narmer=panel.locator('.bt-subgroup[data-tier="N"] article');
    assert.equal(await narmer.count(),1);
    assert(await narmer.isVisible());
    assert((await narmer.innerText()).includes(local));
    await $('#btBoard').selectOption(b);
    await $('#btTier').selectOption('N');
    assert.equal(await cards.count(),1);
    const options=await $('#btMission').innerText();
    assert(options.includes(local)&&!options.includes(foreign));
    await $('#btReset').click();
  }
  await $('#btBoard').selectOption('n');
  assert.equal(await cards.count(),3);
  await cards.first().locator('summary').click();
  await wait(()=>document.querySelector('#btBoards').textContent.includes('Nokko Chassis Blueprint'));
  await $('#btReset').click();
  assert.equal(await $('#btPath').count(),0);
  const groups=async id=>$(id+' optgroup').evaluateAll(gs=>gs.map(g=>g.label));
  const boards=await $('#btBoard option').allTextContents();
  assert.deepEqual(await groups('#btMission'),boards.slice(1));
  assert.deepEqual(await groups('#btTask'),boards.slice(1,4));
  assert((await $('#btBoards').innerText()).includes('Arthur'));
  for(const [b,location] of [['z','Zariman'],['c','Cavia'],['h','Höllvania']]){
    await $('#btMission').selectOption('type:EXTERMINATE|'+b);
    assert.equal(await $('#btBoard').inputValue(),'');
    assert.equal(await cards.count(),1);
    assert.equal(await $('#btBoards section').getAttribute('data-board'),b);
    assert.equal(await $('#btTask optgroup').count(),1);
    assert((await $('#btTask optgroup').getAttribute('label')).includes(location));
    const pay=await cards.locator('.bt-earn').allTextContents();
    assert.equal(pay.length,2);
    assert(pay[0].includes('Base')&&pay[1].includes('Steel Path'));
  }
  await $('#btReset').click();
  await $('#btBoard').selectOption('z');
  assert.equal(await $('#btMission optgroup, #btTask optgroup').count(),0);
  await $('#btTier').selectOption('1');
  await $('#btMission').selectOption('SolNode231');
  assert(!/Rupture|Vitoplast|Exolizer|Argozene|Void Angel/.test(await $('#btTask').innerText()));
  await $('#btTask').selectOption('ZarimanExterminateFastCompleteChallenge');
  await $('#btSave').click();
  // The cross-tab preference lock can complete after the click handler returns.
  await wait(()=>document.querySelector('#btBoards .bt-match'));
  assert.equal(await $('#btBoards .bt-match').count(),1);
  await $('#btTier').selectOption('2');
  assert.equal(await cards.count(),0);
  await $('#btReset').click();
  await $('#btOnly').check();
  assert.equal(await cards.count(),1);
  assert((await cards.first().innerText()).includes('6 minutes'));
  await $('#btReset').click();
  await $('#btSearch').fill('spy catcher');
  assert.equal(await cards.count(),1);
  assert((await cards.first().innerText()).includes('1,500 Standing'));
  await cards.first().locator('summary').click();
  await wait(()=>document.querySelector('#btBoards').textContent.includes('Redirection'));
  assert(!(await cards.first().innerText()).includes('Rotation B'));
  await changeFavorite(cards.locator('button'),2);
  await $('#btReset').click();
  await $('#btOnly').check();
  assert.equal(await cards.count(),2);
  await $('#btBoard').selectOption('e');
  assert.equal(await cards.count(),1);
  assert(await $('#btPreview').isDisabled());
  await page.evaluate(()=>{
    window.bountyNotes=0;
    const proto=AudioContext.prototype,original=proto.createOscillator;
    window.restoreBountyAudio=()=>{proto.createOscillator=original};
    proto.createOscillator=function(...args){window.bountyNotes++;return original.apply(this,args)};
  });
  await $('#btSound').selectOption('orokin');
  await $('#btVolume').fill('38');
  await $('#btPreview').click();
  const tones=()=>page.evaluate(()=>window.bountyNotes);
  const initialNotes=await tones();
  assert(initialNotes>0);
  await $('#btRefresh').click();
  await wait(()=>document.querySelector('#btStatus').textContent.includes('Saved rotation'));
  assert.equal(await cards.count(),1);
  assert.equal(await tones(),initialNotes);
  const refreshBoard=async()=>{
    await $('#btRefresh').click();
    await wait(()=>!document.querySelector('#btRefresh').disabled);
  };
  advanceExpiry();
  await refreshBoard();
  await page.waitForFunction(before=>window.bountyNotes===before+8,initialNotes);
  assert.equal(await tones(),initialNotes+8,'One Orokin alert for both favorites');
  await refreshBoard();
  assert.equal(await tones(),initialNotes+8,'Duplicate alert on unchanged feed');
  const world='https://api.warframestat.us/pc/syndicateMissions';
  const clock='https://api.warframestat.us/pc/cetusCycle';
  const once=(url,json)=>page.route(url,r=>r.fulfill({headers:{'access-control-allow-origin':'*'},json}),{times:1});
  const expiry=new Date(Number(await boardPanel('e').locator('time').getAttribute('data-end'))).toISOString();
  const expired=new Date(Date.now()-60000).toISOString();
  const board=(id,...jobs)=>({id:id+'Syndicate',jobs,expiry});
  const job=type=>({type,enemyLevels:[5,15]});
  const tauClock=board('TauFornax');
  const backup=[board('Cetus',{...job('Spy Catcher'),id:'CaptureBountyCapTwo'}),
    board('Solaris',job('Backup Venus')),board('Entrati',{type:'Backup Deimos',enemyLevels:[15,25]})];
  await page.evaluate(data=>{
    window.restoreBountyBackup=window.codexRotations;
    window.bountyRequests=0;
    window.codexRotations=async()=>{window.bountyRequests++;return {...data,time:Date.now()}};
  },{syndicateMissions:backup,fissures:[],cetusCycle:{expiry,isDay:true,state:'day'}});
  const requests=()=>page.evaluate(()=>window.bountyRequests);
  await refreshBoard();
  assert.equal(await requests(),0,'Complete boards do not need a backup');
  await once(world,[tauClock,...backup.map(r=>({...r,expiry:expired}))]);
  await once(clock,{expiry,isDay:false,state:'day'});
  await refreshBoard();
  assert.equal(await requests(),1,'A live Tau clock and a broken Cetus phase share a single fallback');
  assert.equal(await tones(),initialNotes+8,'Recovering the same occurrence must not replay it');
  assert.equal(await cards.count(),1);
  await $('#btReset').click();
  assert.equal(await subgroup('e','hunt').count(),0,'A valid daytime fallback removes the night hunts');
  const ordinary=b=>boardPanel(b).locator(':scope > article strong').allTextContents();
  assert.deepEqual(await ordinary('v'),['Backup Venus']);
  assert.deepEqual(await ordinary('d'),['Backup Deimos']);
  assert.equal(await tau.locator('time[data-end]').count(),1);
  const primary={...board('Cetus',job('Primary Plains')),expiry:new Date(Date.now()+2400000).toISOString()};
  await once(world,[primary,board('Solaris',job('Narmer job')),tauClock]);
  await page.route(clock,r=>r.abort('timedout'),{times:1});
  await refreshBoard();
  assert.equal(await requests(),2);
  assert.deepEqual(await ordinary('e'),['Primary Plains']);
  assert.deepEqual(await ordinary('v'),['Backup Venus']);
  assert.equal(await subgroup('v','N').locator('article').count(),1);
  assert.equal(await tones(),initialNotes+8);
  await page.evaluate(()=>{window.codexRotations=window.restoreBountyBackup});
  await $('#btSound').selectOption('');
  advanceExpiry();
  await refreshBoard();
  assert.equal(await tones(),initialNotes+8,'Silent mode');
  await page.evaluate(()=>window.restoreBountyAudio());
  await $('#btReset').click();
  for(const lang of ['es','ar','auto']){
    await page.evaluate(l=>{const select=document.getElementById('rivenLanguage');select.value=l;select.dispatchEvent(new Event('change',{bubbles:true}))},lang);
    await page.waitForFunction(l=>document.querySelector('#btTitle').textContent===window.bountyWords[l].split('|')[0],lang==='auto'?'en':lang);
    assert.equal(await $('#calcChoiceTitle-bounties').textContent(),await $('#btTitle').textContent());
    assert(await overflow()<=3,'Bounty layout '+lang);
    if(lang==='es'){
      const expected=await page.evaluate(()=>window.bountyWords.es.split('|')[11]);
      for(const attr of ['placeholder','aria-label'])assert.equal(await $('#btSearch').getAttribute(attr),expected);
    }
  }
  // An unchanged feed keeps the actual card and the keyboard user's place.
  const focused=await $('#btBoards article button').first().elementHandle();
  await focused.evaluate(el=>{el.focus();document.querySelector('#btRefresh').click()});
  await wait(()=>!document.querySelector('#btRefresh').disabled);
  assert(await focused.evaluate(el=>el===document.activeElement));
  const original=await $('#btBoards [data-board=z] article strong').allTextContents();
  await page.route('https://oracle.browse.wf/bounty-cycle',r=>r.fulfill({headers:{'access-control-allow-origin':'*'},
    json:{expiry:Date.now()+3600000,bounties:{ZarimanSyndicate:[230,232,233,235].map(n=>({node:'SolNode'+n}))}}}),{times:1});
  await refreshBoard();
  assert.equal(original.length,5);
  assert.deepEqual(await $('#btBoards [data-board=z] article strong').allTextContents(),original);
  // Other providers still list Entrati field jobs during a partial world feed.
  await page.route(world,r=>r.fulfill({headers:{'access-control-allow-origin':'*'},json:[
    {id:'CetusSyndicate',expiry:new Date(Date.now()+3600000).toISOString(),jobs:[{type:'Spy Catcher',enemyLevels:[5,15]}]}
  ]}),{times:1});
  await refreshBoard();
  assert.match(await $('#btStatus').textContent(),/Saved rotation/);
  assert(await page.evaluate(()=>JSON.parse(localStorage.getItem('codex-bounties-v1-boards-0')).rows.some(r=>r.board==='d'&&r.tier==='V1')));
  await once(world,[primary,board('Solaris',job('Narmer job')),backup[2],tauClock]);
  await refreshBoard();
  assert.match(await $('#btStatus').textContent(),/Tier 1–5 .*Solaris/);
  assert.equal(await locations('v').count(),7,'Still show separate field offers while the normal board is missing');
  await refreshBoard();
  assert.doesNotMatch(await $('#btStatus').textContent(),/unavailable|Saved rotation/);
  // An open tracker must switch Narmer at the job cutoff, without waiting
  // for the longer board rotation or a manual refresh.
  const dusk=Date.now()+60000,activation=new Date(Date.now()-60000).toISOString();
  const timed=[...backup.map(b=>({...b,activation})),tauClock];
  timed[0].jobs.push({...job('Narmer Plains'),timeBound:'day',expiry:new Date(dusk).toISOString()});
  timed[1].jobs.push({...job('Narmer Vallis'),timeBound:'night',expiry});
  await once(world,timed);
  await refreshBoard();
  assert.equal(await subgroup('e','N').count(),1);
  assert.equal(await subgroup('v','N').count(),0);
  assert.equal(Number(await boardPanel('e').locator('time').getAttribute('data-end')),dusk);
  // Hold a second provider while the latest world response crosses dusk.
  // Tick must remember to refresh even if the previous request is busy.
  await once(world,timed);
  const lastStamp=await page.evaluate(()=>{
    const original=window.fetch;
    const delayed=new Promise(resolve=>{window.releaseField=resolve});
    window.fetch=async(...args)=>{
      if(String(args[0]).endsWith('/location-bounties')){
        window.fetch=original;
        const response=await original(...args);
        await delayed;
        return response;
      }
      return original(...args);
    };
    window.restoreField=()=>{window.fetch=original;window.releaseField()};
    window.bountyNow=Date.now;
    return JSON.parse(localStorage.getItem('codex-bounties-v1-boards-0')).stamp;
  });
  try{
    await $('#btRefresh').click();
    await page.waitForFunction(prior=>JSON.parse(localStorage.getItem('codex-bounties-v1-boards-0')).stamp>prior,lastStamp);
    await once(world,timed);
    await page.evaluate(t=>{Date.now=()=>t},dusk);
    await wait(()=>document.querySelector('#btRefresh').disabled&&!document.querySelector('#btBoards [data-board=e] [data-tier=N]'));
    await page.evaluate(()=>window.releaseField());
    await wait(()=>!document.querySelector('#btRefresh').disabled&&document.querySelector('#btBoards [data-board=v] [data-tier=N]'));
    assert.equal(await subgroup('e','N').count(),0);
  }finally{await page.evaluate(()=>{
    Date.now=window.bountyNow;window.restoreField();
    delete window.bountyNow;delete window.restoreField;delete window.releaseField;
  })}
  await refreshBoard();
  const fallback=await page.evaluate(()=>{
    const d=window.bountyDetails.en.split('|'),w=window.bountyWords.en.split('|');
    const r={board:'d',tier:'5',levels:'40–60',rotation:'Z',path:'base'};
    const panel=window.bountyPayouts.display(d,w,'en').details(r,[]);
    panel.open=true;panel.ontoggle();
    return panel.querySelector('small')?.textContent===d[22];
  });
  assert(fallback);
  await pinNightcap(true);
  await $('#btBoards section[data-board="e"] .bt-hide').click();
  await boardPanel('e').waitFor({state:'detached'});
  // Share exact mission filters and pins. Hidden boards still keep their
  // favorites, but visibility and audio are private to each recipient.
  const group=part=>$('#btGroups '+part);
  const snapshot=()=>page.evaluate(()=>{
    const read=suffix=>JSON.parse(localStorage.getItem('codex-bounties-v1'+suffix));
    return {favorites:read(''),hidden:read('-hidden'),audio:read('-audio')};
  });
  const beforeSharing=await snapshot();
  await page.evaluate(()=>{
    window.codexSendShare=(kind,payload,title)=>{window.sentBounties={kind,payload,title};return true};
    window.codexShareAccepted=async id=>!!id;
    document.dispatchEvent(new Event('codex-language-changed'));
  });
  await group('.fg-open').click();
  assert.equal(await group('.fg-list input[type=checkbox]:checked').count(),3);
  assert.match(await group('.fg-list').innerText(),/Pin board to top/);
  await group('.fg-name').fill('Bounty routes');
  await group('.fg-send').click();
  await group('.fg-dialog').waitFor({state:'hidden'});
  const sent=await page.evaluate(()=>window.sentBounties);
  assert.equal(sent.kind,'bounties');assert.equal(sent.title,'Bounty routes');
  const outgoing=JSON.parse(sent.payload);
  for(const item of outgoing){
    assert.deepEqual(Object.keys(item).sort(),['board','mission','path','search','task','tier']);
    assert(Object.values(item).every(v=>typeof v==='string'));
  }
  assert(outgoing.some(f=>f.board==='n'&&Object.values(f).filter(Boolean).length===1));
  assert(outgoing.some(f=>f.board==='z'&&f.task==='ZarimanExterminateFastCompleteChallenge'));
  assert(outgoing.some(f=>f.board==='e'&&f.mission));
  assert.deepEqual(await snapshot(),beforeSharing);
  await pinNightcap(false);
  await changeFavorite($('#btSaved > div button').last(),0);
  const beforeAccept=await snapshot(),shareID='602f9fef-948b-482d-9f09-064be0614708';
  assert.equal(await page.evaluate(id=>{
    const {payload,title}=window.sentBounties;
    const item=JSON.parse(payload).find(f=>f.board==='z');
    return window.codexShareTypes.bounties(JSON.stringify([{...item,board:'v'}]),'Bounty_Friend',id,title);
  },shareID),false);
  assert.equal(await page.evaluate(id=>{
    const {payload,title}=window.sentBounties;
    return window.codexShareTypes.bounties(payload,'Bounty_Friend',id,title);
  },shareID),true);
  await group('.fg-accept').click();
  await group('.fg-dialog').waitFor({state:'hidden'});
  assert.deepEqual(await snapshot(),beforeAccept);
  await group('.fg-open').click();
  await group('.fg-select').selectOption(shareID);
  assert.match(await group('.fg-select option:checked').getAttribute('title'),/Bounty_Friend/);
  // A concurrent pin arrives after the preview, before its storage event.
  await page.evaluate(()=>{
    const key='codex-bounties-v1',favorites=JSON.parse(localStorage.getItem(key));
    localStorage.setItem(key,JSON.stringify([...favorites,{board:'v'}]));
  });
  await group('.fg-add').click();
  await group('.fg-dialog').waitFor({state:'hidden'});
  const merged=await snapshot();
  assert.equal(merged.favorites.length,4);
  assert.deepEqual(merged.hidden,beforeSharing.hidden);assert.deepEqual(merged.audio,beforeSharing.audio);
  assert.equal(await boardPanel('e').count(),0);
  assert.equal(await $('#btSaved > div').count(),1);
  for(const id of ['v','n'])assert.equal(await boardPanel(id).locator('.bt-pin').getAttribute('aria-pressed'),'true');
  await group('.fg-open').click();
  await group('.fg-select').selectOption(shareID);
  assert.match(await group('.fg-hint').innerText(),/3\s*\/\s*3.*already/i);
  assert.equal(await group('.fg-check:checked:disabled').count(),3);
  for(const part of ['.fg-all','.fg-none','.fg-add','.fg-views'])assert(await group(part).isHidden());
  await group('.fg-delete').click();await group('.fg-confirm').click();
  await group('.fg-dialog').waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('codex-favorite-groups-v1')||'[]').some(g=>g.kind==='bounties')),false);
  assert.deepEqual(await snapshot(),merged);
  await boardPanel('v').locator('.bt-pin').click();
  await boardPanel('v').locator('.bt-pin[aria-pressed="false"]').waitFor();
  await page.evaluate(()=>{
    delete window.codexSendShare;delete window.codexShareAccepted;delete window.sentBounties;
    document.dispatchEvent(new Event('codex-language-changed'));
  });
}
