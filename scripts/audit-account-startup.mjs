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

export async function auditStartup({values,browser,open,setup,destination,origin,transfers,simulate,delays}){
  const samples=number(values.samples??5,1,100);
  const assets=number(values['asset-ms']??40,0,250),load=number(values['load-ms']??200,0,4000);
  const identity=number(values['auth-ms']??0,0,4000);
  const settings=number(values['settings-ms']??0,0,4000);
  const refresh=number(values['refresh-ms']??0,0,4000);
  const preflight=number(values['preflight-ms']??0,0,4000);
  console.log('Signed-in dashboard, simulated delays (ms)',{assets,load,identity,settings,refresh,preflight});
  const seed=await setup(desktopSize);
  await open(seed,randomUUID(),'google','?tool=home',destination);
  // Copy only the synthetic login in memory. Each trial starts with empty caches.
  const storageState=await seed.storageState();
  await seed.close();
  Object.assign(delays,{identity,settings,refresh,preflight});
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
            const [response]=await Promise.all([
              page.waitForResponse(r=>r.url()===origin+'/api/load'&&r.request().method()==='POST'),
              page.goto(destination,{waitUntil:'domcontentloaded'})
            ]);
            assert.equal(response.status(),200);
            const header=await response.headerValue('server-timing');
            assert.match(header,/^refresh;dur=\d+, identity;dur=\d+, settings;dur=\d+, vault;dur=\d+, service;dur=\d+$/);
            const server=Object.fromEntries([...header.matchAll(/(\w+);dur=(\d+)/g)].map(([,k,v])=>[k,Number(v)]));
            await page.locator('iframe[title="Unified Tools"]:not([aria-busy])').waitFor();
            await page.frameLocator('iframe').locator('#dashboardApp:not([aria-busy])').waitFor();
            const files=await page.frameLocator('iframe').locator('body').evaluate(()=>performance.getEntriesByType('resource')
              .filter(r=>/\/(?:css\/bundle\.css|js\/generated-home\.js)$/.test(new URL(r.name).pathname)).length);
            assert.equal(files,cache==='cold'?2:0,'Shared styles and scripts must load once cold and reuse verified bytes warm');
            const timing=await page.evaluate(({url,build})=>{
              const entry=performance.getEntriesByName(url)[0];
              const event=performance.getEntriesByName('signed-in-ready','mark')[0].startTime;
              const marks=performance.getEntriesByName('codex-launch-ready','mark');
              if(build==='current'&&(marks.length!==1||marks[0].startTime>event))
                throw Error('Expected one browser timing mark before the ready event');
              return {ready:Math.round(event),
                loadStart:Math.round(entry.startTime),loadEnd:Math.round(entry.responseEnd)};
            },{url:origin+'/api/load',build});
            assert.equal(transfers.get('/api/load'),1,'Expected one session check per open');
            assert(timing.ready>=timing.loadEnd,'Dashboard was ready before the session check');
            // Only the tail past the parallel settings read is exclusive to
            // identity. A token refresh runs first and delays both requests.
            const authOnly=server.refresh+Math.max(0,server.identity-server.settings);
            const row={build,cache,width:viewport.width,sample:i+1,preflights:transfers.get('load preflight')||0,...timing,
              loadMs:timing.loadEnd-timing.loadStart,afterLoad:timing.ready-timing.loadEnd,
              ...server,vaultWait:Math.max(0,server.vault-server.service),
              authOnly,authOnlyPct:Math.round(100*authOnly/timing.ready)};
            console.log(JSON.stringify(row));rows.push(row);
            if(cache==='cold')await waitForCatalogs(page);
          }
        }finally{await context.close()}
      }
    }
    for(const build of builds)for(const cache of ['cold','warm']){
      const subset=rows.filter(row=>row.build===build&&row.cache===cache);
      const fields=['ready','loadStart','loadMs','loadEnd','afterLoad','refresh','identity','settings','vault','service','vaultWait','authOnly','authOnlyPct'];
      const medians=Object.fromEntries(fields.map(k=>[k,median(subset.map(r=>r[k]))]));
      console.log('Median ms',JSON.stringify({build,cache,width:viewport.width,samples,...medians}));
    }
  }
}
