import assert from 'node:assert/strict';

export default async function nightwave({$,page,wait,width,overflow}){
  assert.equal(await $('#nightwaveTitle').textContent(),'Nightwave');
  assert.equal(await $('#calcChoiceTitle-nightwave').textContent(),'Nightwave');
  assert.match(await $('#nightwaveCardDescription').textContent(),/challenges/);
  await wait(()=>!nwRefresh.disabled&&nwActs.children.length===3);
  assert.deepEqual(await $('#nwActs h3').allTextContents(),['Weekly','Elite Weekly','Daily']);
  assert.deepEqual(await $('#nwActs strong').allTextContents(),[
    'Permanent','Bow Offense','Test <b>act</b>','Patrol','Eximus','Expert','Kill Shot','Visit','Mods','Melee'
  ]);
  assert.equal(await $('#nwActs b').count(),0,'Live text is never markup');
  assert.equal(await $('#nwActs p').nth(1).textContent(),'Kill 150 enemies with a Primary Bow.');
  assert.match(await $('#nwActs p').nth(2).textContent(),/below 80% health\.$/);
  assert.deepEqual(await $('.nw-standing').allTextContents(),[
    ...Array(5).fill('4,500 Standing'),...Array(2).fill('7,000 Standing'),...Array(3).fill('1,000 Standing')
  ]);
  assert.equal(await $('#nwTotal').textContent(),'39,500 Standing');
  assert.equal(await $('#nwActs time').count(),5,'Two shared deadlines and three distinct dailies');
  assert(await overflow()<=3);
  if(width===393){
    await $('#nwJump').focus();await page.keyboard.press('Enter');
    assert(await page.evaluate(()=>document.activeElement===nwChallengesTitle&&nwChallengesTitle.getBoundingClientRect().top<80));
  }else assert(await $('#nwJump').isHidden());
  const clock=await $('#codexClockFormat').inputValue();
  await $('#codexClockFormat').selectOption('h23',{force:true});
  assert.doesNotMatch(await $('#nwActs time').first().textContent(),/\b[AP]M\b/);
  await $('#codexClockFormat').selectOption('h12',{force:true});
  assert.match(await $('#nwActs time').first().textContent(),/\b[AP]M\b/);
  await $('#codexClockFormat').selectOption(clock,{force:true});
  await $('#rivenLanguage').selectOption('ar',{force:true});
  await wait(()=>document.documentElement.lang==='ar');
  assert(await page.evaluate(()=>getComputedStyle(nwChallenges).direction==='rtl'&&
    nwActs.querySelector('h3').textContent===dashboardWords.ar.actWeekly&&
    nwChallengesTitle.textContent===codex_nightwave_strings.acts.ar.challenges));
  assert(await overflow()<=3);
  await $('#rivenLanguage').selectOption('auto',{force:true});
  await wait(()=>document.documentElement.lang==='en');
  assert.equal(await $('#nwTargetRank').inputValue(),'30');
  for(const [id,value] of Object.entries({nwCurrentRank:29,nwProgress:9000,nwWeeklies:0,nwElites:0,nwDailies:1})){
    await $('#'+id).fill(String(value));
  }
  await $('#nwCalculate').click();
  assert.match(await $('#nwResult').innerText(),/Target reachable today/);
  const endpoint='**/pc/nightwave';
  const serve=json=>page.route(endpoint,route=>route.fulfill({json,headers:{'access-control-allow-origin':'*'}}),{times:1});
  async function refresh(){
    await $('#nwRefresh').click();
    await wait(()=>!nwRefresh.disabled);
  }
  await serve({activeChallenges:null});
  await refresh();
  assert.equal(await $('#nwStatus').textContent(),'Last known data');
  assert.equal(await $('#nwActs li').count(),10);
  await serve({activeChallenges:[]});
  await refresh();
  assert.equal(await $('#nwStatus').textContent(),'Nothing active');
  assert.equal(await $('#nwTotal').textContent(),'');
  assert.equal(await $('#nwActs li').count(),0);
  const noon=Date.UTC(2027,0,1,12),midnight=Date.UTC(2027,0,2);
  await page.evaluate(t=>{window.realNightwaveNow=Date.now;Date.now=()=>t},noon);
  await $('#nwCalculate').click();
  const expires=new Date(noon+300000).toISOString();
  await serve({expiry:expires,activeChallenges:[{title:'Short season',desc:'Do one thing.',
    reputation:12500,expiry:new Date(noon+600000).toISOString()}]});
  await refresh();
  assert.equal(await $('#nwActs time').getAttribute('datetime'),expires);
  assert.equal(await $('#nwTotal').textContent(),'12,500 Standing');
  assert.equal(await $('#nwCurrentRank').inputValue(),'29');
  assert.match(await $('#nwResult').innerText(),/Target reachable today/);
  await $('#nwDailies').fill('0');
  await $('#nwCalculate').click();
  assert.match(await $('#nwResult').innerText(),/before the season ends/);
  // Keep the same manual inputs and result while the feed refines the
  // deadline. The next reset counts only when strictly before expiry.
  for(const offset of [1,0,-1]){
    await serve({expiry:new Date(midnight+offset).toISOString(),activeChallenges:[]});
    await refresh();
    assert.match(await $('#nwResult').innerText(),offset>0?/Daily resets: 1/:/before the season ends/);
    assert.equal(await $('#nwProgress').inputValue(),'9000');
  }
  await serve({expiry:expires,activeChallenges:[]});
  await refresh();
  await page.evaluate(t=>{Date.now=()=>t;document.dispatchEvent(new Event('visibilitychange'))},noon+300000);
  assert.match(await $('#nwResult').innerText(),/season ended/i);
  await wait(()=>!nwRefresh.disabled);
  await page.evaluate(()=>{Date.now=window.realNightwaveNow;delete window.realNightwaveNow});
  await serve({activeChallenges:[]});
  await refresh();
  await $('#nwCalculate').click();
  assert.match(await $('#nwResult').innerText(),/Season end unknown/);
  assert.match(await $('#nwResult').innerText(),/Daily resets: 1/);
  await $('#nwDailies').fill('4');
  await $('#nwCalculate').click();
  assert.match(await $('#nwResult').innerText(),/Check your inputs/);
  await $('#nwDailies').fill('0');
  await $('#nwCalculate').click();await wait(()=>document.querySelector('#nwResult').textContent.trim().length>0);
  const forecast=await page.evaluate(()=>{
    const now=Date.now,fmt=window.codexTime.format;
    try{
      window.codexTime.format=date=>new Date(date).toISOString();
      for(const [id,value] of Object.entries({nwCurrentRank:0,nwTargetRank:1,nwProgress:0,nwWeeklies:0,nwElites:0}))document.getElementById(id).value=value;
      const monday=Date.UTC(2026,11,7);
      return [monday-1,monday].map(time=>{
        Date.now=()=>time;
        document.getElementById('nwCalculate').click();
        return document.getElementById('nwResult').textContent;
      });
    }finally{Date.now=now;window.codexTime.format=fmt}
  });
  // Simulate a suspended tab returning after the weekly reset. Expired
  // challenges must disappear even while the replacement feed is loading.
  const reset=await page.evaluate(()=>{
    const now=Date.now;
    try{
      Date.now=()=>Date.UTC(2030,0,6,23,59);nwCalculate.click();
      Date.now=()=>Date.UTC(2030,0,7);
      document.dispatchEvent(new Event('visibilitychange'));
      document.dispatchEvent(new Event('codex-timezone-change'));
      return {message:nwResult.textContent,acts:nwActs.textContent};
    }finally{Date.now=now}
  });
  assert.match(reset.message,/reset has passed/);
  assert.equal(reset.acts,'');
  await wait(()=>!nwRefresh.disabled&&nwActs.querySelectorAll('li').length===10);
  await $('#nwTargetRank').fill('0');
  assert(await $('#nwResult').isHidden());
  assert.equal(await $('#nwResult').textContent(),'');
  assert(forecast[0].includes('2026-12-07T00:00:00.000Z'),forecast[0]);
  assert(forecast[1].includes('2026-12-14T00:00:00.000Z'),forecast[1]);
}
