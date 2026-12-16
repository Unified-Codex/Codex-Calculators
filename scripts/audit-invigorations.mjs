// Standalone read-only comparison with browse.wf. Only the built-in public
// account and test names. No local data, cookies, inventory or login.
import fs from 'node:fs';
import vm from 'node:vm';
import {chromium} from 'playwright';
const log=(...args)=>console.log('[Oracle comparison]',...args);
const url='https://oracle.browse.wf/invigorations?';
const box={window:{},TextEncoder,AbortController,setTimeout,clearTimeout};
for(const file of ['data/invigorations.js','tools/invigoration-model.js'])
  vm.runInNewContext(fs.readFileSync(file,'utf8'),box);
const {frames,codex}=box.window.invigorationsData,m=box.window.invigorationsModel;
vm.runInNewContext(fs.readFileSync('scripts/oracle-candidate.js','utf8'),box);
const candidate=box.window.invigorationsModel;
const results=new Map();
const now=m.start(Date.now());
const pretty=rows=>JSON.stringify(rows);
async function get(q){
  const key=JSON.stringify(q);
  if(!results.has(key))results.set(key,(async()=>{
    const res=await fetch(url+encodeURIComponent(key),{signal:AbortSignal.timeout(10000),redirect:'error'});
    const txt=await res.text();
    log('GET',q.n,q.s.map(s=>s.split('/').at(-1)).join(','),q.p,res.status,res.headers.get('access-control-allow-origin'),res.headers.get('cache-control'));
    if(!res.ok||!txt.startsWith('{'))throw Error('Non-JSON or HTTP failure: '+res.status+' '+txt.length);
    const data=JSON.parse(txt);
    log('offers',pretty(m.parse(data)));
    return data;
  })());
  return results.get(key);
}
const calls=[];
box.fetch=async raw=>{
  const query=JSON.parse(decodeURIComponent(raw.slice(url.length)));
  calls.push(query);
  const data=await get(query);
  return {ok:true,json:async()=>data};
};
async function run(name,prior){
  // Match the browse.wf form. Last visit = current roll. This week = next roll.
  const entered={n:name,s:prior.map(f=>frames[f]),p:false};
  const ref=await get(entered);await get({n:name,s:[],p:false});
  const current=m.suitNames(m.parse(ref));
  if(!m.valid(current))throw Error('Unknown live suit');
  const nextRef=await get({n:name,s:ref.suits,p:true});
  for(const [version,model] of [['before',m],['beta',candidate]])for(const mode of ['previous','current','auto']){
    calls.length=0;
    const r=await model.predict({name,now,mode,slots:mode==='auto'?[]:mode==='current'?current:prior});
    log(version,name,mode,'current with previous history',pretty(m.parse(ref))===pretty(r.offers),'next with current history',pretty(m.parse(nextRef))===pretty(r.next),'actual current',pretty(r.offers),'history sent',calls.map(q=>[q.p,q.s.length]));
  }
}
log(new Date(now).toISOString());
for(const [n,prior] of [[codex.name,m.suitNames(codex.confirmed)],['Fixture125',['Nidus','Excalibur','Atlas']],['Fixture243',['Gauss','Ember','Excalibur']],['Fixture1396',['Gyre','Hildryn','Kullervo']]]){
  try{await run(n,prior)}catch(e){log('sample failed',n,e.message,e.cause?.code)}
}
try{await get({n:'TestTenno164',s:[],p:false});await get({n:'TestTenno164',s:[frames.Brysko,frames.Frost,frames.Excalibur],p:false})}catch(e){log('Brysko history test',e.message)}
try{
  const html=await (await fetch('https://browse.wf/invigorations',{signal:AbortSignal.timeout(9000)})).text();
  log('live browse.wf strips #, sends peek, reads inventory, uses same API',html.includes('value.split("#")[0]'),html.includes('getElementById("peek").checked'),html.includes('InvigorationSuitOfferings'),html.includes(url));
}catch(e){log('site read failed',e.message)}
const browser=await chromium.launch();
try{
  const context=await browser.newContext({serviceWorkers:'block'});
  const page=await context.newPage();
  page.setDefaultTimeout(10000);
  await context.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(route.request().method()==='GET'&&['https://unified-tools.com','https://oracle.browse.wf'].includes(u.origin))return route.continue();
    return route.abort();
  });
  page.on('response',r=>{if(r.url().startsWith(url))log('guest Oracle status',r.status(),r.headers()['access-control-allow-origin'])});
  await page.goto('https://unified-tools.com/?guest=1&tool=invigorations',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.invigorationsModel);
  const active=await page.evaluate(async()=>{
    const w=window.invigorationsModel;
    const p=await w.predict({name:window.invigorationsData.codex.name,mode:'auto',slots:[],now:w.start(Date.now())});
    return {source:p.source,offers:p.offers,next:p.next};
  });
  log('guest actual result',JSON.stringify(active));
}catch(e){log('guest error',e.message.slice(0,190))}finally{await browser.close()}
