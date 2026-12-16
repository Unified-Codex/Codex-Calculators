// Called by node accounts/browser.mjs --audit-startup. Reuse the real account
// routes, sandbox and production service worker with a disposable local login.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {desktopSize,phone} from './browser/plan.mjs';
import {waitForCatalogs} from './browser/wait.mjs';

function number(value,min,max){
  const n=Number(value);
  assert(Number.isInteger(n)&&n>=min&&n<=max,'Expected an integer from '+min+' to '+max);
  return n;
}
function median(values){
  const sorted=values.toSorted((a,b)=>a-b);
  return Math.round((sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.floor(sorted.length/2)])/2);
}

export async function auditStartup({values,browser,open,setup,destination,origin,transfers,simulate}){
  const samples=number(values.samples??5,1,100);
  const assets=number(values['asset-ms']??40,0,250),load=number(values['load-ms']??200,0,4000);
  console.log('Signed-in dashboard, added ms per static response / account load',assets,load);
  const seed=await setup(desktopSize);
  await open(seed,randomUUID(),'google','?tool=home',destination);
  // Copy only the synthetic login in memory. Each trial starts with empty caches.
  const storageState=await seed.storageState();
  await seed.close();
  const builds=values.baseline?['baseline','current']:['current'];
  for(const viewport of [desktopSize,phone]){
    const rows=[];
    for(let i=0;i<samples;i++){
      // Alternate the order so one build doesn't always run on a colder machine.
      for(const build of i%2?builds.toReversed():builds){
        simulate(build==='baseline'?values.baseline:'',assets,load);
        const context=await setup(viewport,await browser.newContext({viewport,screen:viewport,storageState,locale:'en-US'}));
        try{
          await context.addInitScript(()=>{
            if(parent===window)addEventListener('codex-launch-ready',()=>performance.mark('signed-in-ready'),{once:true});
          });
          const page=await context.newPage();
          for(const cache of ['cold','warm']){
            transfers.clear();
            await page.goto(destination,{waitUntil:'domcontentloaded'});
            await page.locator('iframe[title="Unified Tools"]:not([aria-busy])').waitFor();
            await page.frameLocator('iframe').locator('#dashboardApp:not([aria-busy])').waitFor();
            const files=await page.frameLocator('iframe').locator('body').evaluate(()=>performance.getEntriesByType('resource')
              .filter(r=>/\/(?:css\/bundle\.css|js\/generated-home\.js)$/.test(new URL(r.name).pathname)).length);
            assert.equal(files,cache==='cold'?2:0,'Shared styles and scripts must load once cold and reuse verified bytes warm');
            const timing=await page.evaluate(url=>{
              const entry=performance.getEntriesByName(url)[0];
              return {ready:Math.round(performance.getEntriesByName('signed-in-ready')[0].startTime),
                loadStart:Math.round(entry.startTime),loadEnd:Math.round(entry.responseEnd)};
            },origin+'/api/load');
            assert.equal(transfers.get('/api/load'),1,'Expected one session check per open');
            assert(timing.ready>=timing.loadEnd,'Dashboard was ready before the session check');
            const row={build,cache,width:viewport.width,sample:i+1,...timing,afterLoad:timing.ready-timing.loadEnd};
            console.log(JSON.stringify(row));rows.push(row);
            if(cache==='cold')await waitForCatalogs(page);
          }
        }finally{await context.close()}
      }
    }
    for(const build of builds)for(const cache of ['cold','warm']){
      const subset=rows.filter(row=>row.build===build&&row.cache===cache);
      const medians=Object.fromEntries(['ready','loadStart','loadEnd','afterLoad'].map(k=>[k,median(subset.map(r=>r[k]))]));
      console.log('Median ms',JSON.stringify({build,cache,width:viewport.width,samples,...medians}));
    }
  }
}
