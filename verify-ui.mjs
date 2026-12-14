// Separate read-only browser check on fresh profiles. Only current public
// assets and the public rotations response can leave the test process.
import {publicRotations} from './accounts/rotations.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
const domain='https://unified-tools.com/';
const api='https://codex-accounts.unified-codex.workers.dev/api/rotations';
const permit={'Access-Control-Allow-Origin':'*'};
export async function smoke(snapshot,live){
 const browser=await chromium.launch({args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE unified-tools.com, EXCLUDE codex-accounts.unified-codex.workers.dev']});
 const expired=Array.from({length:36},(_,i)=>({...snapshot.fissures[0],id:'old'+i,activation:new Date(Date.now()-7200000).toISOString(),expiry:new Date(Date.now()-600000).toISOString()}));
 const stranded=[...expired,snapshot.fissures[0]];
 const tau=snapshot.syndicateMissions.filter(b=>b.id.endsWith('TauFornaxSyndicate'));
 const incomplete={fissures:stranded,syndicateMissions:tau,cetusCycle:{isDay:false,expiry:new Date(Date.now()-3600000).toISOString()}};
 const paths=new Map([['/pc',{...incomplete,timestamp:new Date(Date.now()-7200000).toISOString()}],...Object.entries(incomplete).map(([key,v])=>['/pc/'+key,v])]);
 try{
 for(const tool of ['bounties','fissures','dashboard']){
  const ctx=await browser.newContext({serviceWorkers:'block',locale:'en-US',viewport:{width:1440,height:900},reducedMotion:'reduce'});
  let calls=0;
  const replies=[],errors=[];
  try{
   await ctx.route('**/*',r=>{
    const req=r.request(),u=new URL(req.url());
    if(req.method()!=='GET')return r.abort();
    if(u.href===api){
     calls++;
     if(live)return r.continue();
     if(calls>1||tool!=='bounties')return publicRotations(new URL(api).origin).then(async resp=>r.fulfill({json:await resp.json(),headers:permit,status:resp.status}));
     return r.fulfill({json:snapshot,headers:permit});
    }
    if(u.origin==='https://api.warframestat.us'&&paths.has(u.pathname))
      return r.fulfill({json:paths.get(u.pathname),headers:permit});
    if(u.origin+'/'===domain&&(u.pathname==='/'||/^\/[\w./-]+\.(html|css|js|json|svg|webp|png|woff2?|ico|webmanifest)$/.test(u.pathname))){
     if(live)return r.continue();
     const file=u.pathname.slice(1)||'index.html';
     if(!file.includes('..')&&existsSync(file))return r.fulfill({path:file});
    }
    return r.abort();
   });
   await ctx.routeWebSocket(/.*/,s=>s.close());
   await ctx.addInitScript(()=>{
    for(const k of ['codex-account-tip-v1','codex-dashboard-intro-v1','riven-calculator-share-prompt-seen-v1'])localStorage.setItem(k,'seen');
    const actual=window.fetch.bind(window);
    window.fetch=(input,opts)=>{
     const u=new URL(input.url||input,location.href);
     if(u.host==='codex-accounts.unified-codex.workers.dev'){
      if(u.pathname==='/api/load')return Promise.resolve(Response.json({},{status:401}));
      if(u.pathname==='/api/options')return Promise.resolve(Response.json({providers:['google','discord']}));
     }
     return actual(input,opts);
    };
   });
   const page=await ctx.newPage();
   page.on('response',r=>{if(r.url()===api)replies.push(r.json().catch(()=>null))});
   page.on('pageerror',e=>errors.push(e.message.slice(0,140)));
   page.setDefaultTimeout(23000);
   try{
    await page.goto(domain+'?tool='+tool,{waitUntil:'domcontentloaded'});
    if(tool==='fissures'){
     await page.waitForFunction(()=>!document.querySelector('#fxRefresh')?.disabled&&[...document.querySelectorAll('#fxModes b')].reduce((s,e)=>s+Number(e.textContent),0)>1);
     const counts=[];
     for(let i=0;i<4;i++){
      const tab=page.locator('#fxModes button').nth(i);
      await tab.click();
      const count=Number(await tab.locator('b').textContent());
      const rows=await page.locator('#fxRows > article').evaluateAll(nodes=>nodes.map(n=>[+n.querySelector('time').dataset.end,n.querySelector('div > b').textContent,n.querySelector('div > span').textContent]));
      assert.equal(rows.length,count);
      assert(rows.every(([end,name,type])=>end>Date.now()-1000&&name&&type));
      counts.push(count);
     }
     assert(counts[2]>0);
     console.log('CHECK rendered Base, Steel Path, Railjack and Tau',counts,await page.textContent('#fxStatus'));
    }else if(tool==='bounties'){
     await page.waitForFunction(()=>!document.querySelector('#btRefresh')?.disabled&&['e','v','d'].every(b=>document.querySelector('#btBoards > section[data-board='+b+'] > article > div > small')));
     for(const id of ['e','v','d']){
      const board=page.locator('#btBoards > section[data-board='+id+']');
      const jobs=board.locator(':scope > article').filter({has:page.locator('div > small:first-child').filter({hasText:/^Tier [1-5]\b/})});
      const labels=await jobs.locator('div > small:first-child').allTextContents();
      console.log('CHECK bounty',id,labels.length,'regular tiers',labels[0]);
      assert.equal(labels.length,5);
      for(let i=0;i<5;i++){
       const offer=jobs.nth(i);
       await offer.locator('summary').click();
       await offer.locator('details p').first().waitFor({state:'attached',timeout:4000});
       assert.match(await offer.locator('details p').first().textContent(),/%/);
       await offer.locator('summary').click();
      }
     }
     const offers=page.locator('#btBoards section .bt-subgroup[data-tier=N]');
     const actual=await offers.evaluateAll(els=>els.map(t=>t.closest('section').dataset.board));
     const data=await replies[0];
     const dayJob=data.syndicateMissions.flatMap(b=>b.jobs).find(j=>j.timeBound==='day');
     if(dayJob)assert.deepEqual(actual,[Date.now()<Date.parse(dayJob.expiry)?'e':'v']);
     assert(actual.length<=1);
     console.log('CHECK Narmer shown on',actual,'15 reward tables opened');
     const at=Date.parse(dayJob?.expiry);
     const delay=at-Date.now();
     if(!live&&actual[0]==='e'&&delay>0&&delay<180000){
      console.log('CHECK watching open tracker until',dayJob.expiry,'from',new Date().toISOString());
      await page.waitForFunction(at=>{
       const o=[...document.querySelectorAll('#btBoards section .bt-subgroup[data-tier=N]')];
       if(Date.now()<at&&o.some(t=>t.closest('section').dataset.board==='v'))throw Error('Premature Narmer switch');
       if(o.length>1)throw Error('Simultaneous Narmer rows');
       return Date.now()>=at&&o.length===1&&o[0].closest('section').dataset.board==='v'&&!document.querySelector('#btRefresh').disabled;
      },at,{timeout:delay+52000,polling:250});
      console.log('PASS live open Bounty Tracker switched from Cetus to Solaris',Date.now()-at,'ms after Narmer cutoff without a reload');
     }
    }else{
     await page.locator('#dashGrid [data-panel=fissures] .dash-row').first().waitFor();
     await page.waitForFunction(()=>!document.querySelector('#dashRefresh')?.disabled);
     const rows=await page.locator('#dashGrid [data-panel=fissures] .dash-row').count();
     const phase=await page.locator('#dashGrid [data-panel=cycles] .dash-row').first().textContent();
     console.log('CHECK dashboard visible fissure rows',rows,'cycle',phase.slice(0,100));
     assert.match(phase,/Day|Night/i);
    }
    assert(calls>=1&&calls<6,'unexpected backup calls '+calls);
    const data=await replies[0];
    assert(data&&Math.abs(Date.now()-data.time)<600000);
    assert.deepEqual(errors,[]);
    console.log('PASS rendered '+tool+' with current '+(live?'deployed':'candidate')+' rotations and simulated stalled primary');
   }catch(e){
    console.log('CHECK error',tool,'calls',calls,'errors',errors,await page.evaluate(()=>[document.documentElement.dataset.calculatorView,document.querySelector('#btStatus')?.textContent,document.querySelector('#fxStatus')?.textContent,document.querySelector('#dashStatus')?.textContent]));
    throw e;
   }
  }finally{await ctx.close()}
 }
 }finally{await browser.close()}
}
