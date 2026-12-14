// Public mission feeds, isolated generated test preferences and a local notification sink.
// No signed-in sessions, subscriptions or network delivery.
import {poll,preferences,describe} from './push/missions.mjs';
import model from './push/generated.mjs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {shell} from './scripts/shell.mjs';
import {webcrypto} from 'node:crypto';
const actualFetch=fetch;
globalThis.fetch=async(url,options)=>{
 assert.equal(options.method||'GET','GET');
 const response=await actualFetch(url,options);
 console.log('Public input',new URL(url).hostname,new URL(url).pathname,response.status);
 if(response.ok && !url.endsWith('.txt')){
  const b=await response.clone().json().catch(()=>null);
  const clock=Date.now();
  const stat=(a)=>Array.isArray(a)?{items:a.length,unexpired:a.filter(x=>Date.parse(x?.expiry)>clock).length,latest:new Date(Math.max(0,...a.map(x=>Date.parse(x?.expiry)||0))).toISOString()}:null;
  console.log('Data',JSON.stringify({at:new Date(clock).toISOString(),server:response.headers.get('date'),age:response.headers.get('age'),stamp:b?.timestamp||b?.time,expiry:b?.expiry,isDay:b?.isDay,rows:stat(b),world:stat(b?.syndicateMissions),fissures:stat(b?.fissures),boards:(Array.isArray(b)?b:b?.syndicateMissions)?.filter(x=>/Cetus|Solaris|Entrati|TauFornax/.test(x?.id)).map(x=>[x.id,x.expiry,x.jobs?.length])}));
 }
 return response;
};
await fetch('https://api.warframestat.us/pc',{redirect:'manual',signal:AbortSignal.timeout(12000)}).catch(()=>{});
const handlers={},shown=[],scope='https://unified-tools.com/';
const sandbox=vm.createContext({self:{registration:{scope,showNotification:async(title,options)=>shown.push({title,options})},clients:{matchAll:async()=>[]},addEventListener:(k,fn)=>handlers[k]=fn,CODEX_VERSION:'10.1.2'},caches:{},crypto:webcrypto,importScripts(){},AbortController,URL,Response,Headers,Request,TextDecoder,setTimeout,clearTimeout});
vm.runInContext(readFileSync('js/catalog-validation.js','utf8'),sandbox);
vm.runInContext(shell(readFileSync('templates/sw.js','utf8'),[],()=>Buffer.from('known good')),sandbox);
const now=Date.now(),profiles=Object.keys(model.codexAlertWords),checks=new Map();
for (const feed of ['arbitrations','fissures','world','field','oracle','cetus']) {
 let result;
 try{result=await poll(feed,now)}catch(e){console.log('Feed unavailable',feed,e.name,String(e.message).slice(0,50));continue;}
 const {events,schedule,incomplete}=result;
 console.log('Public feed',feed,'events',events.length,'incomplete',!!incomplete,schedule?(schedule.slots?'published rotation':'bundled rotation'):'');
 let matched=0;
 for(const ev of events){
   if(ev.end<=Date.now())continue;
   const scopeKey=ev.scope;
   let rule;
   if(scopeKey==='bounties'){
    const [tier,mission,task]=JSON.parse(ev.topics[0]);
    rule={tier,mission,task,board:ev.group};
   }else if(scopeKey==='arbitrations')rule=ev.topics[0];
   else rule={mode:ev.row.path,node:ev.row.node};
   const input={lang:'en',guest:false,filters:{[scopeKey]:[rule]}};
   const {prefs,topics}=preferences(input);
   if(!ev.topics.some(t=>topics.get(t)===feed)||!describe(ev,prefs))continue;
   if(matched++>0)continue;
   for(const lang of profiles){
    const payload={...describe(ev,{...prefs,lang}),lang,tag:'codex-'+'x'.repeat(43)};
    let work;
    handlers.push({data:{json:()=>payload},waitUntil:p=>work=p});
    await work;
    const displayed=shown.pop();
    assert.equal(displayed.options.data.tool,scopeKey);
    assert.match(displayed.title,/^Unified Tools/);
    assert(displayed.options.body.trim());
    assert.equal(displayed.options.silent,false);
   }
   checks.set(scopeKey,true);
 }
 console.log('Eligible current favorites',feed,matched,'of',events.length,'display languages checked',matched?profiles.length:0);
}
for(const scope of ['arbitrations','bounties','fissures'])assert(checks.has(scope),scope+' has no verifiable public match');
console.log('PASS mission favorites for all three trackers reached simulated display with zero live notifications');
