import assert from 'node:assert/strict';
const get=async url=>{const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(14000)});console.log('PUBLIC',url,r.status);return r};
for(const host of ['https://unified-tools.com/','https://unified-codex.github.io/Codex-Calculators/']){
 console.log('VERSION',await(await get(host+'version.js')).text());
}
const link=await(await get('https://unified-codex.github.io/Codex-Calculators/')).text();
console.log('REDIRECT',link.includes('unified-tools.com'),link.includes('redirect'));
const current=await get('https://api.warframestat.us/pc');
if(current.ok)console.log('PRIMARY', (await current.json()).timestamp);
const r=await get('https://warframe-nexus-zjm.onrender.com/api/worldstate?lang=en&region=global');
const {meta,data}=await r.json();
console.log('INFO',JSON.stringify([meta.fetchedAtMs,data.timestamp,meta.stale,Object.keys(data)]));
for(const k of ['cetusCycle','cambionCycle','vallisCycle','zarimanCycle','duviriCycle','sortie','archonHunt','voidTrader','nightwave','alerts','events','calendar','archimedeas','news','invasions','dailyDeals','kinepage']){
 const v=data[k]; console.log('SHAPE',k,Array.isArray(v)?v.length:typeof v,JSON.stringify(v,(key,val)=>Array.isArray(val)&&val.length>1?val.slice(0,1):val)?.slice(0,1550));
}
console.log('DONE');