import assert from 'node:assert/strict';
import {installFeeds} from './feeds.mjs';

// The functional suite starts each display at its native size. The layout
// suite also resizes live pages and exercises scaled and ultrawide screens.
export const functionalViewports=[
  {width:1440,height:900},{width:393,height:900},{width:3840,height:2160}
];
export async function checkDisplay(page,{width,height},dpr=1){
  assert.deepEqual(await page.evaluate(()=>[innerWidth,innerHeight,screen.width,screen.height,devicePixelRatio]),
    [width,height,width,height,dpr],'Viewport, screen and display scale');
}

const displays=[
  {dpr:1,sizes:[[2560,1080],[3440,1440],[3840,2160],[5120,1440]]},
  {dpr:1.5,sizes:[[2560,1440]]},
  {dpr:2,sizes:[[1920,1080]]}
];
export const layoutDisplays=displays.flatMap(({sizes,dpr})=>sizes.map(([width,height])=>({width,height,dpr})));
const settled=page=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));

async function boardLayout(page){
  await settled(page);
  const {boxes,gap}=await page.locator('#btBoards').evaluate(host=>({
    gap:parseFloat(getComputedStyle(host).rowGap),
    boxes:Array.from(host.children,section=>{
      const {left,top,bottom}=section.getBoundingClientRect();
      return {left:Math.round(left),top,bottom};
    })
  }));
  const columns=new Set(boxes.map(box=>box.left)).size;
  assert(columns>=2,'Bounty boards should use multiple columns');
  for(const [i,box] of boxes.entries()){
    if(i<columns)continue;
    const above=boxes[i-columns];
    assert.equal(box.left,above.left);
    assert(Math.abs(box.top-above.bottom-gap)<2,'Bounty overlap or unused vertical space');
  }
  return columns;
}

async function checkLayout(page,id,width){
  await settled(page);
  const root=id==='home'?'#calculatorHome':'#'+id+'App';
  const metrics=await page.locator(root).evaluate(main=>{
    const box=(main.querySelector('.teshin-shell,.gunco-shell,.dd-shell')||main).getBoundingClientRect();
    const grid=selector=>(getComputedStyle(document.querySelector(selector)).gridTemplateColumns.match(/[\d.]+px/g)||[])
      .filter(track=>parseFloat(track)>0).length;
    const columns=main.id==='calculatorHome'?grid('.calc-choice-grid'):main.id==='dropsApp'?grid('#ddResults'):
      main.id==='circuitApp'?grid('#circuitWeekCards'):main.id==='loadoutApp'?grid('#lrSlotGrid'):null;
    return {width:box.width,center:(box.left+box.right)/2,viewport:document.documentElement.clientWidth,
      overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,
      font:parseFloat(getComputedStyle(document.documentElement).fontSize),columns};
  });
  assert(metrics.overflow<=2,'Page scrolls horizontally by '+metrics.overflow+'px');
  assert(Math.abs(metrics.center-metrics.viewport/2)<2,'Content is off center');
  assert(metrics.font>16&&metrics.font<=24,'Unexpected large-screen type size '+metrics.font);
  if(id==='home')assert.equal(metrics.columns,width>=2176?6:5);
  if(id==='dashboard'){
    const expected=width>=3440?5:4;
    await page.waitForFunction(n=>document.querySelectorAll('#dashGrid .dash-stack').length===n,expected);
    assert.equal(await page.locator('#dashGrid .dash-card').count(),20);
  }
  if(id==='drops')assert(metrics.columns>=2);
  if(id==='circuit'||id==='loadout')assert(metrics.columns>=3);
  if(id==='gunco'){
    assert(metrics.width>=1550,'The table is constrained by the generic main width');
    assert(await page.locator('.gunco-table-wrap').first().evaluate(el=>el.scrollWidth<=el.clientWidth+2));
  }
  if(['duplicate','coin','relic'].includes(id))assert(metrics.width/metrics.font<=63);
  if(id==='nightwave'){
    const calc=await page.locator('.nw-calculator').boundingBox();
    const acts=await page.locator('#nwChallenges').boundingBox();
    assert(calc.width/metrics.font<=40&&calc.x+calc.width<acts.x&&Math.abs(calc.y-acts.y)<2,
      'Nightwave keeps the calculator compact beside the weekly acts');
  }
  if(id==='bounties'){
    const columns=await boardLayout(page);
    if(width===3840){
      assert.equal(columns,4);
      const reward=page.locator('#btBoards > section').first().locator('article details > summary').first();
      await reward.click();
      assert.equal(await boardLayout(page),4);
      await reward.click();
    }
  }
}
export default async function widescreen(browser,url,ids){
  for(const {dpr,sizes} of displays){
    const viewport={width:sizes[0][0],height:sizes[0][1]};
    const context=await browser.newContext({serviceWorkers:'block',reducedMotion:'reduce',locale:'en-US',
      viewport,screen:viewport,deviceScaleFactor:dpr});
    let where='';
    try{
      await context.route('https://**',r=>r.abort());
      await installFeeds(context);
      const page=await context.newPage(),errors=[];
      page.on('pageerror',error=>errors.push(error.message+' '+(error.stack||'').split('\n').slice(1,3).join(' ')));
      page.setDefaultTimeout(10000);
      for(const id of ids){
        where=id+' at '+dpr+'x';
        await page.goto(url+'?tool='+id);
        const root=id==='home'?'#calculatorHome':'#'+id+'App:not([aria-busy])';
        await page.locator(root).waitFor();
        for(const selector of ['#shareWelcomeClose','#dashGotIt']){
          const button=page.locator(selector);
          if(await button.isVisible())await button.click();
        }
        if(id==='dashboard')await page.locator('#dashGrid .dash-card').first().waitFor();
        if(id==='bounties')await page.waitForFunction(()=>document.querySelectorAll('#btBoards > section').length===8);
        if(id==='gunco')await page.locator('#guncoFilters [data-group=Stances]').click();
        if(id==='drops')await page.locator('.dd-entry').first().waitFor();
        for(const [width,height] of sizes){
          where=id+' at '+width+'x'+height+' ('+dpr+'x)';
          await page.setViewportSize({width,height});
          await checkDisplay(page,{width,height},dpr);
          await checkLayout(page,id,width);
        }
      }
      assert.deepEqual(errors,[]);
    }catch(error){throw new Error('Widescreen '+where+' · '+error.message,{cause:error})}
    finally{await context.close()}
  }
  console.log('Widescreen layouts passed for '+ids.length+' views at '+layoutDisplays.length+' display settings');
}
