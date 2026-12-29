import assert from 'node:assert/strict';
export default async function({$,page,wait,overflow,width}){
  const card=id=>$('#dashGrid [data-panel="'+id+'"]');
  // Hold an edit until after navigation and the first Dashboard paint.
  // The writing window must refresh without another navigation or a poll.
  async function delayedReturn(key,edit,panel){
    await page.evaluate(key=>new Promise((ready,reject)=>{
      navigator.locks.request(key,()=>new Promise(release=>{
        window.releaseDashboardEdit=release;
        ready();
      })).catch(reject);
    }),key);
    try{
      await edit();
      await page.goBack();
      await panel.waitFor();
      await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
    }finally{
      await page.evaluate(()=>{window.releaseDashboardEdit();delete window.releaseDashboardEdit});
    }
  }
  assert.equal(await $('#dashIntro[open]').count(),0,'An explicit hub launch does not defer the tour to a later view');
  await card('fissures').locator('.dash-row').first().waitFor();
  await wait(()=>!document.getElementById('dashRefresh').disabled);
  assert.equal(await $('#dashGrid .dash-card').count(),20);
  assert.equal(await card('cycles').locator('time').count(),5);
  await $('#dashEdit').click();
  await page.evaluate(()=>{
    for(const box of document.querySelectorAll('#dashOrder [data-panel]:not([data-panel=weekly]) input:checked'))box.click();
  });
  await $('#dashDone').click();
  await $('#dashRefresh').waitFor({state:'hidden'});
  assert.equal(await $('#dashGrid .dash-card').count(),1);
  await $('#dashEdit').click();await $('#dashReset').click();await $('#dashDone').click();
  await $('#dashRefresh').waitFor({state:'visible'});
  assert.match(await card('cycles').locator('.dash-row').first().innerText(),/Earth .*Plains of Eidolon\s+Night/);
  const nw=card('nightwave');
  assert.deepEqual(await nw.locator('.dash-tier').allTextContents(),['Daily','Weekly','Elite Weekly']);
  assert.deepEqual(await nw.locator('.dash-name').allTextContents(),['Patrol','Weekly test','Elite test']);
  assert.doesNotMatch(await nw.innerText(),/\[PH\]/);
  await wait(()=>!!localStorage.getItem('codex-live-data-v1'));
  const transitions=await page.evaluate(()=>{
    const feed=JSON.parse(localStorage.getItem('codex-live-data-v1'));
    const anchor=Date.parse('2026-12-10T10:00:08Z');
    const sample=(delta,cycle)=>{
      feed.world.vallisCycle=cycle;
      const row=window.dashboardPanels(feed,'en',{},anchor+delta).cards.cycles.rows[1];
      return [row.tag,row.end-anchor];
    };
    const cold={state:'cold',expiry:new Date(anchor).toISOString()};
    const warm={state:'warm',expiry:new Date(anchor+400000).toISOString()};
    return [sample(-1,cold),sample(0,cold),sample(399999,warm),sample(400000,warm),sample(1600000,cold),sample(0,null)];
  });
  assert.deepEqual(transitions,[['Cold',0],['Warm',400000],['Warm',400000],['Cold',1600000],['Warm',2000000],['Warm',400000]]);
  const staleCycles=await page.evaluate(()=>{
    const feed=JSON.parse(localStorage.getItem('codex-live-data-v1'));
    const expiry='2026-12-10T10:00:00Z', now=Date.parse(expiry);
    feed.world.cetusCycle={state:'day',expiry};
    feed.world.cambionCycle={state:'fass',expiry};
    feed.world.duviriCycle={state:'anger',expiry};
    feed.world.zarimanCycle={state:'corpus',expiry:'invalid'};
    return window.dashboardPanels(feed,'en',{},now).cards.cycles.rows
      .filter((_,i)=>i!==1).map(row=>[row.tag,row.end?(row.end-now)/60000:null,Boolean(row.desc)]);
  });
  assert.deepEqual(staleCycles,[['Night',50,true],['Vome',50,true],['Envy',120,true],['Waiting for cycle data',null,false]]);
  const partial=await page.evaluate(()=>{
    const cached=JSON.parse(localStorage.getItem('codex-live-data-v1')),now=Date.now();
    const at=ms=>new Date(now+ms).toISOString();
    const render=sections=>window.dashboardPanels({...cached,time:now,
      world:{cetusCycle:cached.world.cetusCycle,...sections}},'en',{},now,['arb','favorites']).cards;
    const missing=render({});
    const empty=render({news:[],invasions:[],nightwave:{activeChallenges:[]}});
    const activeChallenges=[{title:'Valid',expiry:at(120000)},{title:'Expired',expiry:at(0)},
      {title:'Season Weekly Bow Offense',desc:'[PH] Season Weekly Bow Offense Desc',expiry:at(120000),reputation:4500},
      {title:'Unavailable',expiry:at(120000),reputation:-100},{title:'Future',activation:at(5000),expiry:at(120000)}];
    const old=render({nightwave:{expiry:at(0),activeChallenges},kinepage:{message:'Later',timestamp:at(1000)}});
    const live=render({nightwave:{expiry:at(60000),activeChallenges},kinepage:{translations:{en:'Hello'},timestamp:at(-1)}});
    return {
      missing:['news','invasions','nightwave','kine'].every(k=>missing[k].unknown&&!missing[k].rows.length),
      empty:['news','invasions','nightwave'].every(k=>empty[k].unknown===false&&!empty[k].rows.length),
      stale:old.nightwave.rows.length+old.kine.rows.length,
      acts:live.nightwave.rows.map(row=>[row.title,row.end-now]),message:live.kine.rows[0]?.title
    };
  });
  assert.deepEqual(partial,{missing:true,empty:true,stale:0,acts:[['Valid',60000],['Bow Offense',60000]],message:'Hello'});
  assert.equal(await card('incursions').locator('.dash-row').count(),6);
  assert.match(await card('incursions').innerText(),/Shklovsky \(Phobos\)/);
  assert.match(await card('incursions').innerText(),/Coral \(Perita\)/);
  assert.equal(await card('news').locator('a').count(),0);
  const arb=card('arb'),fav=arb.getByRole('button',{name:'Favorites Only',exact:true});
  const all=arb.getByRole('button',{name:'All',exact:true});
  assert.equal(await fav.getAttribute('aria-pressed'),'true');
  if(await page.evaluate(()=>!JSON.parse(localStorage.getItem('codex-arbitrations-v1'))?.favorites?.length)){
    assert.match(await arb.innerText(),/Star a node/);
    assert.equal(await arb.locator('.dash-row').count(),0);
  }
  await all.click();
  await arb.locator('.dash-row').nth(2).waitFor();
  assert.equal(await all.getAttribute('aria-pressed'),'true');
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('codex-dashboard-v1')).selection.arb),'all');
  const snapshot=async()=>{
    const expected=await page.evaluate(()=>{
      const cache=JSON.parse(localStorage.getItem('codex-arbitrations-v1-schedule'));
      const engine=window.arbitrationSchedule,items=engine.names('en');
      return engine.rows(Date.now()/1000,cache).slice(0,3).map(r=>items[r.index].type+' · '+items[r.index].node);
    });
    assert.deepEqual(await arb.locator('.dash-name').allTextContents(),expected);
    assert.match(await arb.locator('.dash-desc').first().innerText(),/^Now/);
  };
  await snapshot();
  // A tracker search and the Planned view cannot narrow the All snapshot.
  await card('arb').locator('.dash-open').click();
  await $('#arbitrationsApp').waitFor({state:'visible'});
  await $('#arbSearch').fill('Tyana Pass');
  const star=$('#arbRows .ar-star').first();
  if(await star.getAttribute('aria-pressed')==='false')await star.click();
  await $('#arbView').selectOption('plan');
  await page.goBack();
  await arb.locator('.dash-row').nth(2).waitFor();
  assert.equal(await all.getAttribute('aria-pressed'),'true');
  await snapshot();
  // Favorites looks beyond the next two hours for repeated Tyana Pass slots.
  await fav.click();
  await arb.locator('.dash-name').filter({hasText:'Tyana Pass'}).nth(2).waitFor();
  await arb.locator('.dash-tab[aria-pressed=true]').filter({hasText:'Favorites Only'}).waitFor();
  assert.equal(await arb.locator('.dash-star').count(),3);
  assert.equal(await $('#arbView').inputValue(),'plan');
  await card('arb').locator('.dash-open').click();
  await $('#arbView').selectOption('all');
  await $('#arbSearch').fill('no-such-node');
  await page.goBack();
  await arb.getByText('No matches').waitFor();
  await all.click();
  await arb.locator('.dash-row').nth(2).waitFor();
  await snapshot();
  await fav.click();
  await arb.getByText('No matches').waitFor();
  await card('arb').locator('.dash-open').click();
  await delayedReturn('codex-arbitrations-v1',()=>$('#arbSearch').fill(''),arb);
  await arb.locator('.dash-row').nth(2).waitFor();
  assert.equal(await arb.locator('.dash-star').count(),3);
  await all.click();
  await arb.locator('.dash-tab[aria-pressed=true]').filter({hasText:'All'}).waitFor();
  assert.equal(await $('#dashResets time').count(),2);
  assert(await overflow()<=3,'Dashboard horizontal overflow '+width);
  // The grid uses 1999 dates even west of UTC. Each day owns all of its options.
  const cal=card('calendar');
  const date=d=>cal.locator('[data-date="1999-'+d+'"]');
  await date('10-03').waitFor();
  assert.equal(await cal.locator('.dash-weekday').count(),7);
  assert.equal(await cal.locator('.dash-quiet,.dash-date').count(),31);
  assert.match(await cal.innerText(),/Complete a task/);
  await date('10-12').click();
  await cal.getByText('Second prize',{exact:true}).waitFor();
  assert.equal(await cal.locator('.dash-option').count(),2);
  await cal.locator('.dash-month').nth(1).click();
  await cal.getByText('November prize',{exact:true}).waitFor();
  assert.equal(await cal.locator('.dash-legend [data-event]').count(),3);
  assert.equal(await cal.locator('[data-event="birthday"]').count(),0);
  assert.equal(await date('11-02').count(),0);
  assert.equal(await date('11-08').count(),0);
  assert.equal(await date('11-03').getAttribute('data-event'),'prize');
  assert.doesNotMatch(await cal.innerText(),/Birthday|Eleanor|Arthur/i);
  await cal.locator('.dash-month').nth(2).click();
  await date('12-25').waitFor();
  assert.equal(await date('12-04').count(),0);
  assert.match(await cal.innerText(),/Test buff\s+Bonus effect/);
  assert.match(await cal.innerText(),/Clone Companion/);
  assert.doesNotMatch(await cal.innerText(),/\[PH\]|Clone Companion Desc/i);
  assert.equal(await cal.locator('.dash-option .dash-desc').count(),1);
  const vendors=card('vendors');
  const item=await page.evaluate(()=>window.codexHonorsNow());
  assert.equal(await vendors.locator('.dash-name').first().innerText(),'Teshin');
  const reward=await vendors.locator('.dash-desc').first().innerText();
  assert(reward.includes(item.name)&&reward.includes(item.price+' Steel Essence'));
  const count=card('weekly').locator('.dash-runs');
  const plus=card('weekly').locator('.dash-step').last(),minus=card('weekly').locator('.dash-step').first();
  await count.waitFor();
  assert.equal(await count.innerText(),'0 / 5');
  assert(await minus.isDisabled());
  await plus.click();
  await wait(()=>document.querySelector('.dash-runs')?.textContent==='1 / 5');
  await card('weekly').locator('.dash-open').click();
  await $('#weeklyApp [data-weekly-id=netracells] .weekly-step-count').waitFor();
  assert.equal(await $('#weeklyPulseCount').innerText(),'1 / 5');
  await delayedReturn('codex-calcs-weekly-tracker-v1',()=>$('[data-w-id=netracells][data-w-change="1"]').click(),count);
  await wait(()=>document.querySelector('.dash-runs')?.textContent==='2 / 5');
  await minus.click();
  await wait(()=>document.querySelector('.dash-runs')?.textContent==='1 / 5');
  await minus.click();
  await wait(()=>document.querySelector('.dash-runs')?.textContent==='0 / 5');
  assert.equal(await card('hunt').locator('.dash-shard').innerText(),'Amber Archon Shard');
  assert.deepEqual(await page.evaluate(()=>{
    const cached=JSON.parse(localStorage.getItem('codex-live-data-v1'));
    return ['Amar','Boreal','Nira','Unknown'].map(name=>{
      cached.world.archonHunt.boss='Archon '+name;
      return window.dashboardPanels({...cached,schedule:null},'en',{},Date.now()).cards.hunt.shard||null;
    });
  }),['crimson','azure','amber',null]);
  // Accept either mission field. Prefer the full title and any live description.
  assert(await page.evaluate(()=>{
    const cached=JSON.parse(localStorage.getItem('codex-live-data-v1'));
    cached.world.CTLAB={missions:[{type:'Defense'},{missionType:'Spy',type:'Defense'}],personalModifiers:[
      {key:'AbilityLockout',description:'[PH] AbilityLockout'},
      {key:'AbilityLockout',description:'Live description'},
      {key:'UnknownModifier'}
    ]};
    const terms=window.codexMissionTerms.en.split('|');
    return ['en',...Object.keys(window.codexArchimedeaLocales||{})].every(lang=>{
      const {personal,rows}=window.dashboardPanels({...cached,schedule:null},lang,{},Date.now()).cards.deep;
      const missions=window.codexMissionTerms[lang].split('|');
      const source=lang==='en'?window.codexArchimedeaEffects:window.codexArchimedeaLocales[lang];
      return rows[0].title==='1. '+missions[terms.indexOf('Defense')]&&rows[1].title==='2. '+missions[terms.indexOf('Spy')]&&
        personal[0].desc===source.AbilityLockout&&personal[1].desc==='Live description'&&
        personal[2].desc===window.dashboardWords[lang].unavailable;
    });
  }),'Archimedea mission names and effect descriptions');
  const tip=$('#dashEffect');
  for(const id of ['deep','temporal']){
    const mod=kind=>card(id).locator('[data-kind='+kind+']');
    await mod('personal').hover();
    await tip.waitFor({state:'visible'});
    assert.match(await tip.innerText(),/500/);
    await mod('deviation').hover();
    assert.match(await tip.innerText(),/Deviation effect/);
    await mod('risk').click();
    assert.match(await tip.innerText(),/Risk effect/);
    await page.evaluate(()=>new Promise(resolve=>{
      document.dispatchEvent(new Event('codex-timezone-change'));
      requestAnimationFrame(()=>resolve());
    }));
    assert(await tip.isVisible(),'Pinned modifier survived a refresh');
    await page.keyboard.press('Escape');
    await tip.waitFor({state:'hidden'});
    await mod('risk').focus();
    await page.keyboard.press('Tab');
    await wait(()=>document.activeElement?.dataset.kind==='elite');
    // A stationary pointer can re-enter Risk when scrolling or replacing dashboard cards.
    await mod('risk').dispatchEvent('pointerenter',{pointerType:'mouse'});
    await tip.filter({hasText:'Elite effect'}).waitFor();
    assert.equal(await mod('elite').getAttribute('aria-describedby'),'dashEffect');
    await page.keyboard.press('Escape');
  }
  assert(await overflow()<=3,'Calendar or effect overflow '+width);
  await page.evaluate(async()=>{
    const key='codex-dashboard-v1';
    await navigator.locks.request(key,()=>{});
    const latest=JSON.parse(localStorage.getItem(key));
    latest.closed=['news'];
    localStorage.setItem(key,JSON.stringify(latest));
  });
  await card('fissures').locator('.dash-tab').nth(2).click();
  assert(await page.evaluate(async()=>{
    const key='codex-dashboard-v1';
    await navigator.locks.request(key,()=>{});
    return JSON.parse(localStorage.getItem(key)).closed.includes('news');
  }),'Changing a tab keeps another window’s collapsed panels');
  await wait(()=>document.querySelector('#dashGrid [data-panel=fissures]').textContent.includes('Fornax'));
  await card('cycles').locator('.dash-fold').click();
  await card('cycles').locator('.dash-row').first().waitFor({state:'hidden'});
  await $('#dashEdit').click();
  await $('#dashOrder [data-panel=cycles] .dash-down').click();
  await $('#dashOrder [data-panel=arb] input').uncheck();
  await $('#dashDone').click();
  await card('arb').waitFor({state:'detached'});
  assert.equal(await $('#dashGrid .dash-card').first().getAttribute('data-panel'),'fissures');
  // A cached world must shed expired rows even when disconnected.
  const expired=await page.evaluate(()=>{
    const cached=JSON.parse(localStorage.getItem('codex-live-data-v1'));
    const now=Math.max(...cached.missions.map(m=>m.end))+1;
    const {cards}=window.dashboardPanels({...cached,schedule:null},'en',{},now);
    return [cards.fissures.rows.length,cards.sortie.rows.length,cards.nightwave.rows.length];
  });
  assert.deepEqual(expired,[0,0,0]);
  assert(await $('#dashDefault').isChecked());
  await $('#dashDefault').uncheck();
  assert.equal(await page.evaluate(()=>localStorage.getItem('codex-tools-default-page-v1')),'home');
  await $('#dashDefault').check();
  assert.equal(await page.evaluate(()=>localStorage.getItem('codex-tools-default-page-v1')),'dashboard');
  await $('#dashDefault').uncheck();
  const weekly=card('weekly').locator('input[type=checkbox]').first();
  const checked=await weekly.isChecked();
  // Another tab can commit the same change before its storage event repaints
  // this checkbox. An explicit check must never undo that completion.
  const committed=await weekly.evaluate(async el=>{
    const key='codex-calcs-weekly-tracker-v1';
    const prior=JSON.parse(localStorage.getItem(key));
    const id=el.dataset.focus.slice('task-'.length);
    prior.counts[id]=el.checked?0:1;
    localStorage.setItem(key,JSON.stringify(prior));
    el.click();
    await navigator.locks.request(key,()=>{});
    return !!JSON.parse(localStorage.getItem(key)).counts[id];
  });
  assert.equal(committed,!checked);
  await page.waitForFunction(before=>document.querySelector('.dash-card[data-panel=weekly] input').checked!==before,checked);
  await card('weekly').locator('.dash-open').click();
  await $('#weeklyApp').waitFor({state:'visible'});
  await page.goBack();await $('#dashboardApp').waitFor({state:'visible'});
  assert.equal(await card('arb').count(),0);
  assert.equal(await weekly.isChecked(),!checked);
  await weekly.click();
  await $('#dashEdit').click();await $('#dashReset').click();await $('#dashDone').click();
  await card('arb').waitFor();
  assert.equal(await fav.getAttribute('aria-pressed'),'true');
  assert.equal(await card('cycles').locator('time').count(),5);
}
