import assert from 'node:assert/strict';
import {checkDisplay} from './widescreen.mjs';

if(process.env.PORTAU_TEST_ORIGIN&&process.env.GITHUB_ACTIONS)await import('../check-portau-runtime.mjs');

async function checkLayout(page,display){
  await checkDisplay(page,display);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2),
    'Portau fits the page at '+display.width+'x'+display.height);
}

async function checkResult(page,opponent){
  const dialog=page.locator('#ptResultDialog');
  await dialog.waitFor();
  assert(await dialog.evaluate(el=>el.matches(':modal')));
  assert(await dialog.evaluate(el=>{
    const box=el.getBoundingClientRect();
    return box.left>=0&&box.right<=document.documentElement.clientWidth&&box.top>=0&&box.bottom<=innerHeight&&
      el.scrollWidth===el.clientWidth&&el.scrollHeight===el.clientHeight;
  }),'The full scorecard and its actions fit the viewport');
  const scores=await dialog.locator('dd').allTextContents();
  assert.deepEqual(scores,[await page.locator('#ptMyScore').innerText(),await page.locator('#ptOtherScore').innerText()]);
  assert.deepEqual(await dialog.locator('dt').allTextContents(),['You',opponent]);
  const [mine,other]=scores.map(Number);
  const outcome=mine===other?'Draw':mine>other?'Win':'Loss';
  await dialog.getByRole('heading',{name:outcome,exact:true}).waitFor();
  assert(await dialog.getByRole('button',{name:'Leave Lobby',exact:true}).isEnabled());
  assert(await dialog.getByRole('button',{name:'Rematch',exact:true}).isEnabled());
}

async function dragPath(page,source,target){
  await page.locator('#ptBoard').evaluate(board=>board.scrollIntoView({block:'center',behavior:'instant'}));
  const center=async el=>{
    const r=await el.boundingBox();
    return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};
  };
  return [await center(source),await center(target)];
}

async function mouseDrag(page,source,target,release=true){
  const [a,b]=await dragPath(page,source,target);
  await page.mouse.move(a.x,a.y);
  await page.mouse.down();
  await page.mouse.move(b.x,b.y,{steps:5});
  if(release)await page.mouse.up();
}

async function checkDrag(page){
  const card=id=>page.locator('#ptHand [data-card="'+id+'"]');
  const slot=id=>page.locator('#ptBoard [data-slot="'+id+'"]');
  const floats=page.locator('.pt-floating');
  await page.locator('#ptSolo').evaluate(button=>{
    Object.defineProperty(crypto,'getRandomValues',{configurable:true,value:array=>array.fill(0)});
    try{button.click()}finally{delete crypto.getRandomValues}
  });
  try{
    assert.match(await page.locator('#ptHint').innerText(),/Drag a card/);
    // The Ace has one legal slot. Releasing over the occupied 2 must do nothing.
    await mouseDrag(page,card(0),slot(0),false);
    assert.equal(await floats.count(),1);
    assert.equal(await page.locator('#ptBoard .pt-target').count(),1);
    assert.equal(await page.locator('#ptBoard .pt-drop').getAttribute('data-slot'),'0');
    const bad=await slot(1).boundingBox();
    await page.mouse.move(bad.x+bad.width/2,bad.y+bad.height/2);
    assert.equal(await page.locator('.pt-drop').count(),0);
    await page.mouse.up();
    assert.equal(await floats.count(),0);
    assert.equal(await page.locator('#ptHand [aria-pressed=true]').count(),0);
    assert.equal(await page.locator('#ptMyScore').textContent(),'0');
    await mouseDrag(page,card(54),slot(4),false);
    assert.equal(await page.locator('#ptBoard .pt-target').count(),12);
    await page.keyboard.press('Escape');await page.mouse.up();
    assert.equal(await page.locator('.pt-floating,.pt-drop,.pt-target').count(),0);
    assert.equal(await page.locator('#ptBoard .pt-empty').count(),12);
    // A previous keyboard selection must not determine where the dragged Joker can land.
    await card(0).press('Space');
    assert.equal(await card(0).getAttribute('aria-pressed'),'true');
    assert(await slot(0).isEnabled());assert(await slot(4).isDisabled());
    // Exercise real touch events on the phone layout, including OS cancellation.
    if(page.viewportSize().width===393&&page.context().browser().browserType().name()==='chromium'){
      const session=await page.context().newCDPSession(page);
      const touch=(type,...touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
      try{
        await session.send('Emulation.setTouchEmulationEnabled',{enabled:true});
        const original=page.viewportSize();
        try{
          await page.setViewportSize({width:393,height:310});
          await card(54).evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
          await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
          const r=await card(54).boundingBox(),x=Math.round(r.x+r.width/2);
          assert((await slot(0).boundingBox()).y<0,'First row starts above the short display');
          await touch('touchStart',{x,y:Math.round(r.y+r.height/2)});
          await touch('touchMove',{x,y:10});
          await page.waitForFunction(()=>document.querySelector('#ptBoard').getBoundingClientRect().top>=-1);
          await touch('touchCancel');
          await floats.waitFor({state:'detached'});
        }finally{await page.setViewportSize(original)}
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
        const [a,b]=await dragPath(page,card(54),slot(4));
        await touch('touchStart',a);await touch('touchMove',b);
        await page.locator('#ptBoard .pt-drop').waitFor();
        await touch('touchCancel');
        await floats.waitFor({state:'detached'});
        assert.equal(await page.locator('#ptBoard .pt-empty').count(),12);
        await touch('touchStart',a);await touch('touchMove',b);await touch('touchEnd');
      }finally{
        await session.send('Emulation.setTouchEmulationEnabled',{enabled:false});
        await session.detach();
      }
    }else await mouseDrag(page,card(54),slot(4));
    await slot(4).locator('.pt-joker').waitFor();
    assert.equal(await page.locator('#ptMyScore').textContent(),'2');
    assert.equal(await page.locator('.pt-floating,.pt-flight,.pt-drop').count(),0);
    await page.locator('#ptHome[aria-current=true] button:enabled').first().waitFor();
    await page.emulateMedia({reducedMotion:'no-preference'});
    await mouseDrag(page,card(52),slot(3));
    assert.equal(await page.locator('#ptMyScore').textContent(),'9');
    // The bot can take its turn 320 ms after impact, between locator polls.
    await page.waitForFunction(()=>document.querySelector('#ptEffects .pt-gain.pt-perfect')?.textContent.includes('+7'));
    assert.equal(await floats.count(),0);
  }finally{
    await page.mouse.up();
    await page.locator('#ptLeave').click();
    await page.emulateMedia({reducedMotion:'reduce'});
  }
}

async function checkTurnAndFlight(page){
  await page.emulateMedia({reducedMotion:'no-preference'});
  try{
    await page.locator('#ptSolo').evaluate(button=>{
      Object.defineProperty(crypto,'getRandomValues',{configurable:true,value:array=>array.fill(0)});
      try{button.click()}finally{delete crypto.getRandomValues}
    });
    assert.equal(await page.locator('#ptTurn').innerText(),'Your turn');
    assert.equal(await page.locator('.pt-side[aria-current=true]').getAttribute('id'),'ptHome');
    assert.equal(await page.locator('#ptAwayOrder').textContent(),'Up next');
    const play=async(card,slot)=>page.evaluate(({card,slot})=>{
      const hand=()=>document.querySelector('#ptHand [data-card="'+card+'"]');
      hand().click();
      const source=hand().getBoundingClientRect();
      const target=()=>document.querySelector('#ptBoard [data-slot="'+slot+'"]');
      target().click();
      const flight=document.querySelector('#ptEffects .pt-flight');
      const anim=flight.getAnimations()[0];
      anim.pause();anim.currentTime=0;
      const start=flight.getBoundingClientRect(),end=target().getBoundingClientRect();
      const distance=(a,b)=>Math.hypot(a.left-b.left,a.top-b.top);
      const label=flight.textContent;
      anim.currentTime=anim.effect.getTiming().duration;
      const landed=flight.getBoundingClientRect();
      anim.finish();
      return {from:distance(source,start),to:distance(end,landed),label,
        active:document.querySelector('.pt-side[aria-current=true]').id,
        turn:document.querySelector('#ptTurn').textContent,
        perfect:flight.classList.contains('pt-perfect')};
    },{card,slot});
    // The fixed shuffle deals two Jokers. The computer puts its Joker on 3,
    // leaving the 4 exactly between it and the first Joker on 5.
    const first=await play(54,4);
    assert(first.from<2&&first.to<2&&!first.perfect&&first.label==='Joker',JSON.stringify(first));
    assert.equal(first.active,'ptAway');assert.equal(first.turn,'Computer’s turn');
    await page.locator('#ptHome[aria-current=true] button:enabled').first().waitFor();
    assert.equal(await page.locator('#ptOtherScore').innerText(),'4');
    const second=await play(52,3);
    assert(second.perfect&&second.from<2&&second.to<2,JSON.stringify(second));
    await page.locator('#ptEffects .pt-burst').waitFor();
    assert.match(await page.locator('.pt-gain.pt-perfect').textContent(),/Perfect\s+\+7/);
    assert.equal(await page.locator('#ptMyScore').innerText(),'9');
  }finally{
    await page.locator('#ptLeave').click();
    await page.emulateMedia({reducedMotion:'reduce'});
  }
  assert.equal(await page.locator('#ptEffects > *').count(),0);
}

async function checkCardLayout(page){
  const original=page.viewportSize();
  // Exercise the real solo deal and play with a Joker in each hand.
  await page.locator('#ptSolo').evaluate(button=>{
    Object.defineProperty(crypto,'getRandomValues',{configurable:true,value:array=>array.fill(0)});
    try{button.click()}finally{delete crypto.getRandomValues}
  });
  await page.locator('#ptHand button').filter({hasText:'Joker'}).first().click();
  await page.locator('#ptBoard button:enabled').first().click();
  await page.locator('#ptBoard .pt-joker').first().waitFor();
  assert.equal(await page.locator('.pt-flight,.pt-burst').count(),0,'Reduced motion skips flights and bursts');
  try{
    for(const width of [320,393,768,1440,2048,2560,3840]){
      const height=width===3840?2160:900;
      await page.setViewportSize({width,height});
      await checkLayout(page,{width,height});
      const layout=await page.evaluate(async()=>{
        await document.fonts.ready;
        const board=document.querySelector('#ptBoard');
        const cells=[...board.children];
        const labels=[...document.querySelectorAll('#ptTable .pt-face, #ptBoard .pt-value')];
        const misplaced=labels.filter(label=>{
          const cell=label.classList.contains('pt-face')?label:label.parentElement;
          const box=cell.getBoundingClientRect(),range=document.createRange();
          range.selectNodeContents(label);
          const text=range.getBoundingClientRect();
          const centered=Math.abs(text.left+text.width/2-box.left-box.width/2)<=2;
          const fits=text.left>=box.left&&text.right<=box.right&&text.top>=box.top&&text.bottom<=box.bottom;
          return !centered||!fits;
        }).map(el=>el.textContent);
        const joker=board.querySelector('.pt-joker'),face=joker.getBoundingClientRect();
        const slot=joker.parentElement,box=slot.getBoundingClientRect();
        const rect=board.getBoundingClientRect();
        return {misplaced,columns:cells.filter(el=>el.offsetTop===cells[0].offsetTop).length,
          verticallyCentered:Math.abs(face.top+face.height/2-box.top-box.height/2)<=2,
          clearCaption:slot.querySelector('small').getBoundingClientRect().bottom<=face.top,
          boardWidth:rect.width,center:rect.left+rect.width/2,viewport:document.documentElement.clientWidth,
          rem:parseFloat(getComputedStyle(document.documentElement).fontSize)};
      });
      assert.deepEqual(layout.misplaced,[],'Card text at '+width+'px');
      assert(layout.verticallyCentered&&layout.clearCaption,'Joker alignment at '+width+'px');
      assert(Math.abs(layout.center-layout.viewport/2)<=2,'Board centering at '+width+'px');
      if(width>=1440){
        assert.equal(layout.columns,13);
        // The game surface caps its width at 150rem on large displays.
        const available=width===3840?Math.min(layout.viewport,150*layout.rem):layout.viewport;
        assert(layout.boardWidth>=.88*available,'Desktop board width at '+width+'px');
      }else assert(layout.columns<13);
    }
  }finally{await page.setViewportSize(original)}
}

export default async function portau({page,ctx,$}){
  const display=page.viewportSize();
  const rules=$('#ptRules'),dialog=$('#ptRulesDialog');
  await rules.click();
  await dialog.waitFor();
  assert(await dialog.evaluate(el=>el.matches(':modal')));
  assert.deepEqual(await dialog.locator('.pt-points strong').allTextContents(),['2','4','7']);
  assert.equal(await dialog.locator('footer a').getAttribute('href'),'https://www.warframe.com/en/portau-rules');
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  assert(await rules.evaluate(el=>el===document.activeElement));
  if(process.env.PORTAU_TEST_ORIGIN){
    await $('#ptJoin button').click();
    assert.match(await $('#ptStatus').innerText(),/eight/);
  }else{
    await $('#ptRetry').waitFor();
    assert(await $('#ptCreate').isHidden());
    assert.match(await $('#ptStatus').innerText(),/unavailable/i);
  }
  await checkDrag(page);
  await checkTurnAndFlight(page);
  await checkCardLayout(page);
  await $('#ptTable').waitFor();
  await rules.click();
  await dialog.getByRole('button',{name:'Close',exact:true}).click();
  await dialog.waitFor({state:'hidden'});
  assert(await $('#ptTable').isVisible());
  assert.equal(await $('#ptOtherHand .pt-face').count(),4);
  assert.equal(await $('#ptBoard button').count(),13);
  const play=async(p,drag=false)=>{
    const discard=p.locator('#ptTradeAll');
    if(await discard.isVisible()){await discard.click();return}
    const cards=p.locator('#ptHand [data-card]');
    for(let i=0;i<4;i++){
      await cards.nth(i).click();
      const legal=p.locator('#ptBoard button:enabled').first();
      if(await legal.count()){
        if(drag)await mouseDrag(p,cards.nth(i),legal);
        else await legal.click();
        return;
      }
    }
    throw Error('No legal play in an active turn');
  };
  await page.waitForFunction(()=>document.querySelector('#ptHand button:not(:disabled)'));
  await play(page);
  if(!process.env.PORTAU_TEST_ORIGIN){await $('#ptLeave').click();return}
  // Play a complete solo game and restart without a network seat.
  for(let i=0;!(await $('#ptAgain').isVisible());i++){
    assert(i<100);
    await page.waitForFunction(()=>document.querySelector('#ptHand button:enabled, #ptResultDialog[open]'));
    if(!await $('#ptAgain').isVisible())await play(page);
  }
  await checkResult(page,'Computer');
  await page.keyboard.press('Escape');
  await $('#ptResultDialog').waitFor({state:'hidden'});
  await $('#ptViewResult').click();
  await $('#ptAgain').click();
  await $('#ptResultDialog').waitFor({state:'hidden'});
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
    await Promise.all([page,guest,third].map(p=>checkLayout(p,display)));
    await page.reload();
    await $('#ptTable').waitFor();
    await checkLayout(page,display);
    assert((await $('#ptRoomName').innerText()).includes(code));
    for(let i=0;!await $('#ptAgain').isVisible();i++){
      assert(i<150);
      await Promise.race([page,guest].map(p=>p.waitForFunction(()=>document.querySelector('#ptHand button:enabled, #ptResultDialog[open]'))));
      if(await $('#ptAgain').isVisible())break;
      const actor=await page.locator('#ptHand button:enabled').count()?page:guest;
      assert.equal(await actor.locator('#ptTable').getAttribute('data-turn'),'home');
      assert.equal(await actor.locator('#ptTurn').innerText(),'Your turn');
      const before=await actor.locator('#ptBoard button:not(.pt-empty)').count();
      // Exercise the multiplayer acknowledgement path from each seat.
      await play(actor,i<2);
      await actor.waitForFunction(old=>document.querySelectorAll('#ptBoard button:not(.pt-empty)').length!==old||!document.querySelector('#ptHand button:enabled'),before);
      // Wait for both clients to see the same turn before selecting the next actor.
      if(!await actor.locator('#ptAgain').isVisible()){
        const next=actor===page?guest:page;
        await next.waitForFunction(()=>document.querySelector('#ptHand button:enabled, #ptResultDialog[open]'));
      }
    }
    await Promise.all([page,guest].map(p=>checkResult(p,'Opponent')));
    assert.equal(await $('#ptMyScore').innerText(),await guest.locator('#ptOtherScore').innerText());
    await $('#ptAgain').click();
    await $('#ptResultDialog').getByText(/Waiting for a rematch/).waitFor();
    assert(await $('#ptAgain').isDisabled());
    assert.equal(await $('#ptAgain').getAttribute('title'),null);
    const invited=guest.getByRole('button',{name:'Rematch',exact:true});
    const invitation='Other player requested rematch';
    await guest.locator('#ptResultDialog').getByText(invitation,{exact:true}).waitFor();
    await guest.emulateMedia({reducedMotion:'no-preference'});
    await invited.hover();
    assert.equal(await invited.getAttribute('title'),invitation);
    assert.equal(await invited.evaluate(el=>getComputedStyle(el).animationName),'pt-rematch-glow');
    const gold=await invited.evaluate(el=>getComputedStyle(el).borderTopColor);
    await guest.emulateMedia({reducedMotion:'reduce'});
    assert.equal(await invited.evaluate(el=>getComputedStyle(el).animationName),'none');
    await guest.reload();
    await guest.locator('#ptResultDialog[open] #ptAgain.pt-rematch-requested:enabled').waitFor();
    await invited.click();
    for(const p of [page,guest]){
      await p.waitForFunction(()=>document.getElementById('ptRoomName').textContent.includes('Round 2'));
      await checkLayout(p,display);
      assert(await p.locator('#ptResultDialog').isHidden());
      assert((await p.locator('#ptRoomName').innerText()).includes(code));
      assert.equal(await p.locator('#ptMyScore').innerText(),'0');
      assert.equal(await p.locator('#ptBoard button:not(.pt-empty)').count(),1);
    }
    await $('#ptLeave').click();await $('#ptMenu').waitFor();
    const ended=guest.locator('#ptResultDialog');
    await ended.getByRole('heading',{name:'Win',exact:true}).waitFor();
    await ended.getByText('This lobby is closed.',{exact:true}).waitFor();
    assert(await invited.isDisabled());
    const exit=ended.getByRole('button',{name:'Leave Lobby',exact:true});
    const style=el=>{
      const s=getComputedStyle(el);
      return [s.borderTopColor,s.animationName];
    };
    // Reduced motion keeps the gold outline. The visible exit inherits the
    // rematch pulse when motion is enabled, including after dismissing scores.
    assert.deepEqual(await exit.evaluate(style),[gold,'none']);
    assert.equal(await exit.getAttribute('aria-describedby'),'ptResultStatus');
    await guest.emulateMedia({reducedMotion:'no-preference'});
    assert.deepEqual(await exit.evaluate(style),[gold,'pt-rematch-glow']);
    assert.equal(await invited.evaluate(el=>getComputedStyle(el).animationName),'none');
    assert(await ended.locator('#ptResultStatus').evaluate(el=>Number(getComputedStyle(el).fontWeight)>=700));
    await guest.keyboard.press('Escape');
    await ended.waitFor({state:'hidden'});
    await guest.locator('#ptClosed').waitFor();
    assert.equal(await guest.locator('#ptClosed').textContent(),'This lobby is closed.');
    assert.deepEqual(await guest.locator('#ptLeave').evaluate(style),[gold,'pt-rematch-glow']);
    assert(await guest.locator('#ptCopy').isHidden());
    await checkLayout(guest,display);
    await guest.locator('#ptViewResult').click();
    await exit.click();
    await guest.locator('#ptMenu').waitFor();
    assert(await ended.isHidden());
    assert.equal(await guest.locator('.pt-closed-exit').count(),0);
    await guest.locator('#ptSolo').click();
    assert(await guest.locator('#ptClosed').isHidden());
    assert.equal(await guest.locator('#ptLeave').evaluate(el=>getComputedStyle(el).animationName),'none');
    await guest.locator('#ptLeave').click();
  }finally{await guest.close();await third.close()}
}
