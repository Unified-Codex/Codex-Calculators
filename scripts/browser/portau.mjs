import assert from 'node:assert/strict';
export default async function portau({page,ctx,$}){
  if(process.env.PORTAU_TEST_ORIGIN){
    await $('#ptJoin button').click();
    assert.match(await $('#ptStatus').innerText(),/eight/);
  }else{
    await $('#ptRetry').waitFor();
    assert(await $('#ptCreate').isHidden());
    assert.match(await $('#ptStatus').innerText(),/unavailable/i);
  }
  await $('#ptSolo').click();
  await $('#ptTable').waitFor();
  assert.equal(await $('#ptOtherHand .pt-face').count(),4);
  assert.equal(await $('#ptBoard button').count(),13);
  const play=async p=>{
    const discard=p.locator('#ptTradeAll');
    if(await discard.isVisible()){await discard.click();return}
    const cards=p.locator('#ptHand [data-card]');
    for(let i=0;i<4;i++){
      await cards.nth(i).click();
      const legal=p.locator('#ptBoard button:enabled').first();
      if(await legal.count()){await legal.click();return}
    }
    throw Error('No legal play in an active turn');
  };
  await page.waitForFunction(()=>document.querySelector('#ptHand button:not(:disabled)'));
  await play(page);
  if(!process.env.PORTAU_TEST_ORIGIN){await $('#ptLeave').click();return}
  // Play a complete solo game and restart without a network seat.
  for(let i=0;!(await $('#ptAgain').isVisible());i++){
    assert(i<100);
    await page.waitForFunction(()=>document.querySelector('#ptHand button:enabled')||!document.querySelector('#ptAgain').hidden);
    if(!await $('#ptAgain').isVisible())await play(page);
  }
  await $('#ptAgain').click();
  assert.match(await $('#ptRoomName').innerText(),/Round 2/);
  await $('#ptLeave').click();
  await $('#ptCreate').click();
  await page.waitForFunction(()=>/Join code · [A-Z2-9]{8}/.test(document.getElementById('ptRoomName').textContent));
  const code=(await $('#ptRoomName').innerText()).slice(-8);
  const guest=await ctx.newPage(),third=await ctx.newPage();
  try{
    async function join(p){
      await p.goto(page.url());
      const welcome=p.locator('#shareWelcomeClose');
      if(await welcome.isVisible())await welcome.click();
      await p.locator('#ptCode').fill(code);await p.locator('#ptJoin button').click();
    }
    await join(guest);await guest.locator('#ptTable').waitFor();await $('#ptTable').waitFor();
    await join(third);await third.getByText('Lobby is full.',{exact:true}).waitFor();
    await page.reload();
    await $('#ptTable').waitFor();
    assert((await $('#ptRoomName').innerText()).includes(code));
    for(let i=0;!await $('#ptAgain').isVisible();i++){
      assert(i<150);
      await Promise.race([page,guest].map(p=>p.waitForFunction(()=>document.querySelector('#ptHand button:enabled')||!document.querySelector('#ptAgain').hidden)));
      if(await $('#ptAgain').isVisible())break;
      const actor=await page.locator('#ptHand button:enabled').count()?page:guest;
      const before=await actor.locator('#ptBoard button:not(.pt-empty)').count();
      await play(actor);
      await actor.waitForFunction(old=>document.querySelectorAll('#ptBoard button:not(.pt-empty)').length!==old||!document.querySelector('#ptHand button:enabled'),before);
      // Wait for both clients to see the same turn before selecting the next actor.
      if(!await actor.locator('#ptAgain').isVisible()){
        const next=actor===page?guest:page;
        await next.waitForFunction(()=>document.querySelector('#ptHand button:enabled')||!document.querySelector('#ptAgain').hidden);
      }
    }
    await guest.locator('#ptAgain').waitFor();
    assert.equal(await $('#ptMyScore').innerText(),await guest.locator('#ptOtherScore').innerText());
    await $('#ptAgain').click();await guest.getByText('Opponent wants a rematch.',{exact:true}).waitFor();
    await guest.locator('#ptAgain').click();
    for(const p of [page,guest]){
      await p.waitForFunction(()=>document.getElementById('ptRoomName').textContent.includes('Round 2'));
      assert((await p.locator('#ptRoomName').innerText()).includes(code));
      assert.equal(await p.locator('#ptMyScore').innerText(),'0');
      assert.equal(await p.locator('#ptBoard button:not(.pt-empty)').count(),1);
    }
    await $('#ptLeave').click();await $('#ptMenu').waitFor();
    await guest.getByText('This lobby is closed.',{exact:true}).waitFor();
  }finally{await guest.close();await third.close()}
}
