import assert from 'node:assert/strict';
import {checkDisplay} from './widescreen.mjs';

export default async function coin({$,page,wait}){
  const outcomes=await page.evaluate(async()=>{
    const random=crypto.getRandomValues;
    try{
      const results=[];
      for(const pair of [[0,1],[1,1],[0,0]]){
        crypto.getRandomValues=bytes=>{bytes[0]=pair.shift()?0xffffffff:0;return bytes};
        document.querySelector('#coinFlipOnce').click();await Promise.resolve();
        results.push(document.querySelector('#coinOutcome').textContent);
      }
      return results;
    }finally{crypto.getRandomValues=random}
  });
  assert.deepEqual(outcomes,['Lotus Wins','Natah Wins','The Void always wins in the end, Kiddo']);
  await $('#coinFlipTen').click();await $('#coinSummary').waitFor({state:'visible'});
  // An automatic language switch to an already loaded locale does not
  // dispatch a change on the selector. It must preserve the last ten flips.
  const sequence=await $('#coinSummary .coin-sequence').textContent();
  await $('#rivenLanguage').selectOption('auto',{force:true});
  try{
    await page.evaluate(()=>{
      Object.defineProperty(navigator,'languages',{configurable:true,value:['fr']});
      window.dispatchEvent(new Event('languagechange'));
    });
    await wait(()=>document.documentElement.lang==='fr');
    assert.equal(await $('#coinFlipOnce').textContent(),'Lancer');
  }finally{
    await page.evaluate(()=>{delete navigator.languages;window.dispatchEvent(new Event('languagechange'))});
  }
  await wait(()=>document.documentElement.lang==='en');
  assert.equal(await $('#coinFlipOnce').textContent(),'Flip Coin');
  assert.equal(await $('#coinSummary strong').textContent(),'Last 10 tosses');
  assert.equal(await $('#coinSummary .coin-sequence').textContent(),sequence);
  await checkSpin(page);
}

// Read the rendered portrait from screenshot pixels. DOM visibility alone
// cannot detect a compositor painting the wrong side of a rotating coin.
async function portrait(page,box){
  const clip={x:Math.round(box.x+box.width*.25),y:Math.round(box.y+box.height*.25),
    width:Math.round(box.width*.5),height:Math.round(box.height*.5)};
  const png=await page.screenshot({clip});
  return page.evaluate(async base64=>{
    const image=new Image();
    image.src='data:image/png;base64,'+base64;
    await image.decode();
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=8;
    const ctx=canvas.getContext('2d');
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(image,0,0,8,8);
    return Array.from(ctx.getImageData(0,0,8,8).data);
  },png.toString('base64'));
}
function distance(a,b){return a.reduce((sum,value,i)=>sum+Math.abs(value-b[i]),0)/a.length;}

async function flipTo(page,side,button='#coinFlipOnce'){
  await page.evaluate(({side,button})=>{
    const original=crypto.getRandomValues;
    const draws=[side,1]; // Winner, then a non-Void single toss.
    try{
      crypto.getRandomValues=bytes=>{bytes[0]=draws.shift()?0xffffffff:0;return bytes};
      document.querySelector(button).click();
    }finally{crypto.getRandomValues=original}
  },{side,button});
}

async function checkSpin(original){
  const viewport=original.viewportSize();
  const ctx=await original.context().browser().newContext({viewport,screen:viewport,
    locale:'en-US',reducedMotion:'no-preference',serviceWorkers:'block'});
  try{
    await ctx.route('https://**',route=>route.abort());
    const page=await ctx.newPage();
    const url=new URL(original.url());
    url.searchParams.set('tool','coin');
    await page.goto(url.href);
    await checkDisplay(page,viewport);
    const disc=page.locator('#coinDisc'),quick=page.locator('#coinQuickMode');
    await page.locator('#coinApp:not([aria-busy])').waitFor();
    const welcome=page.locator('#shareWelcomeClose');
    if(await welcome.isVisible())await welcome.click();
    await page.evaluate(()=>Promise.all([...document.querySelectorAll('#coinDisc img')].map(i=>i.decode())));
    await disc.scrollIntoViewIfNeeded();
    const rest=await disc.boundingBox();
    // Freeze real animation frames for reproducible mid-flip screenshots.
    const now=Date.now();
    await page.clock.install({time:new Date(now)});
    await page.clock.pauseAt(new Date(now+1000));
    await quick.evaluate(input=>input.checked=true);
    const refs=[];
    for(const side of [1,0]){
      await flipTo(page,side);
      refs[side]=await portrait(page,rest);
    }
    const separation=distance(refs[0],refs[1]);
    assert(separation>10,'Lotus and Natah must paint different portraits at rest');
    await quick.evaluate(input=>input.checked=false);
    for(const winner of [1,0]){
      await flipTo(page,winner,'#coinFlipTouch');
      const seen=[];
      async function sample(){
        const box=await disc.boundingBox();
        if(box.width<rest.width*.70)return;
        const pixels=await portrait(page,box);
        const errors=refs.map(ref=>distance(ref,pixels));
        const face=errors[0]<errors[1]?0:1;
        assert(errors[face]<separation*.55,`Unrecognizable portrait (errors ${errors.map(Math.round)}, reference distance ${Math.round(separation)})`);
        if(seen.at(-1)!==face)seen.push(face);
        return face;
      }
      for(let elapsed=0;elapsed<1200;elapsed+=100){
        await page.clock.runFor(100);
        await sample();
      }
      assert(seen.length>=3,'Both portraits should repeatedly appear before landing: '+seen);
      await page.clock.runFor(1750);
      assert.equal(await sample(),winner,'Wrong face just before landing');
      await page.clock.runFor(100);
      assert.equal(await sample(),winner,'Artwork changed on landing');
      assert.equal(await page.locator('#coinOutcome').textContent(),winner?'Natah Wins':'Lotus Wins');
      assert.equal(await page.locator('#coinFlipOnce').isEnabled(),true);
    }
    await flipTo(page,0,'#coinFlipTen');
    await page.clock.runFor(5000);
    assert.equal(await page.locator('#coinSummary').isVisible(),true);
    assert.equal(await page.locator('#coinFlipTen').isEnabled(),true);
  }finally{await ctx.close()}
}
