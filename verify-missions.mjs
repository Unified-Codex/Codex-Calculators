// Public mission feeds, isolated generated test preferences and a local notification sink.
// No signed-in sessions, subscriptions or network delivery.
import {poll,preferences,describe} from './push/missions.mjs';
import model from './push/generated.mjs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {shell} from './scripts/shell.mjs';
import {webcrypto} from 'node:crypto';
import {publicRotations} from './accounts/rotations.mjs';
const origin='https://codex-accounts.unified-codex.workers.dev';
const actualFetch=fetch;
let backupReads=0;
const live=process.env.LIVE==='yes';
const started=Date.now();
if(!live)globalThis.fetch=(url,init)=>url==='https://api.warframestat.us/pc'?Promise.resolve(new Response(null,{status:503})):actualFetch(url,init);
const snapshot=live?await fetch(origin+'/api/rotations',{redirect:'error',signal:AbortSignal.timeout(9000)}):await publicRotations(origin);
assert.equal(snapshot.status,200,'No live backup snapshot');
const restored=await snapshot.json();
globalThis.fetch=actualFetch;
console.log('CHECK size',JSON.stringify(restored).length,'chars, fields',Object.keys(restored.dashboard||{}).join(' '));
for(const key of ['sortie','archonHunt','voidTrader','nightwave','CTLAB','CTHEX','calendar','vallisCycle','cambionCycle','duviriCycle','zarimanCycle'])assert(restored.dashboard?.[key]?.value,key+' missing at endpoint');
const active=m=>Date.parse(m.activation)<=Date.now()&&Date.now()<Date.parse(m.expiry);
const storms=restored.fissures.filter(f=>f.isStorm);
console.log('CHECK rotations',live?'public':'candidate',Date.now()-started,'ms',new Date(restored.time).toISOString(),'fissures',restored.fissures.length,'storms',storms.length,'boards',restored.syndicateMissions.map(b=>[b.id.replace(/^\d+/,''),b.jobs.length]),'phase',restored.cetusCycle?.state);
assert(restored.fissures.length>0&&restored.fissures.every(active));
assert.equal(new Set(restored.fissures.map(m=>m.id)).size,restored.fissures.length);
assert(restored.cetusCycle&&active(restored.cetusCycle));
for(const tag of ['Cetus','Solaris','Entrati'])assert(restored.syndicateMissions.some(b=>b.id.endsWith(tag+'Syndicate')&&active(b)&&b.jobs.length>=5),tag+' incomplete');
globalThis.fetch=async(url,options)=>{
 assert.equal(options.method||'GET','GET');
 if(url===origin+'/api/rotations'){backupReads++;return Response.json(restored)}
 if(url.startsWith('https://api.warframestat.us/pc/')){
   if(url.endsWith('/fissures')){
    const expired=Array.from({length:36},(_,i)=>({...restored.fissures[0],id:'expired'+i,activation:new Date(Date.now()-7200000).toISOString(),expiry:new Date(Date.now()-600000).toISOString()}));
    return Response.json([...expired,restored.fissures[0]]);
   }
   if(url.endsWith('/syndicateMissions'))return Response.json(restored.syndicateMissions.filter(b=>b.id.endsWith('TauFornaxSyndicate')));
   return Response.json({isDay:false,expiry:new Date(Date.now()-60000).toISOString()});
 }
 const response=await actualFetch(url,options);
 console.log('Public input',new URL(url).hostname,new URL(url).pathname,response.status);
 return response;
};
const handlers={},shown=[],scope='https://unified-tools.com/';
const sandbox=vm.createContext({self:{registration:{scope,showNotification:async(title,options)=>shown.push({title,options})},clients:{matchAll:async()=>[]},addEventListener:(k,fn)=>handlers[k]=fn,CODEX_VERSION:'10.1.3'},caches:{},crypto:webcrypto,importScripts(){},AbortController,URL,Response,Headers,Request,TextDecoder,setTimeout,clearTimeout});
vm.runInContext(readFileSync('js/catalog-validation.js','utf8'),sandbox);
vm.runInContext(shell(readFileSync('templates/sw.js','utf8'),[],()=>Buffer.from('known good')),sandbox);
const shared={};const now=Date.now(),profiles=Object.keys(model.codexAlertWords),checks=new Map();
for (const feed of ['arbitrations','fissures','world','field','oracle','cetus']) {
 let result;
 try{result=await poll(feed,now,null,shared)}catch(e){if(['fissures','world','cetus'].includes(feed))throw e;console.log('Feed unavailable',feed,e.name,String(e.message).slice(0,50));continue;}
 const {events,schedule,incomplete}=result;
 console.log('Public feed',feed,'events',events.length,'incomplete',!!incomplete,schedule?(schedule.slots?'published rotation':'bundled rotation'):'');
 if(feed==='world'){
   assert.deepEqual([...new Set(events.map(m=>m.group))].sort(),['d','e','v']);
   assert(events.filter(e=>e.row.levels).every(e=>e.row.levels.includes('–')),'Incorrect bounty range separator');
   const narmer=events.filter(m=>m.row.tier==='N');
   console.log('CHECK Narmer rotation',narmer.map(m=>[m.group,m.row.mission,new Date(m.end).toISOString()]));
   assert(narmer.length<=1,'Conflicting Narmer alerts');
   for(const board of ['e','v','d']) for (const tier of ['1','2','3','4','5'])assert(events.some(e=>e.group===board&&e.row.tier===tier),board+' tier '+tier);
 }
 if(feed==='fissures')assert(events.length>=restored.fissures.filter(f=>!f.isStorm).length);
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
assert.equal(backupReads,1,'Dispatcher must coalesce backup requests');
for(const scope of ['arbitrations','bounties','fissures'])assert(checks.has(scope),scope+' has no verifiable public match');
console.log('PASS mission favorites for all three trackers reached simulated display with zero live notifications');

globalThis.fetch=actualFetch;
if (process.env.SMOKE==='yes') await (await import('./verify-ui.mjs')).smoke(restored,live);

await (await import('./verify-ui.mjs')).smoke(restored,live,true);
