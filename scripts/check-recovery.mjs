// No live network or wall-clock sleeps. Drive both sides of the request race.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

let now=Date.UTC(2026,11,15),reads=0;
const timers=new Map(),storage=new Map();
const window=Object.assign(new EventTarget(),{
  codexPreferences:{readJSON:(key,def)=>structuredClone(storage.get(key)??def)},
  codexTauFissures:new Map()
});
const context=vm.createContext({
  window,Event,AbortSignal,Date:class extends Date{static now(){return now}},
  localStorage:{setItem:(k,v)=>storage.set(k,JSON.parse(v))},
  setTimeout(fn,delay){timers.set(fn,delay);return fn},clearTimeout(fn){timers.delete(fn)},
  fetch:async()=>{reads++;return Response.json({time:now,fissures:[],syndicateMissions:[]})}
});
for(const path of ['js/rotations.js','tools/fissure-model.js'])
  vm.runInContext(fs.readFileSync(new URL('../'+path,import.meta.url),'utf8'),context);
const fx=window.codexFissureModel;
const iso=offset=>new Date(now+offset).toISOString();
const rows=Array.from({length:14},(_,i)=>({id:'id'+i,node:'Node '+i,tier:'Lith',missionType:'Capture',
  isHard:false,isStorm:false,activation:iso(-120000),expiry:iso(2400000)}));
assert.equal(fx.needsCheck(rows),false);
fx.observe(rows,now);
for(const raw of [[],rows.slice(0,3),rows.slice(0,6),[...rows,{...rows[0],expiry:'invalid'}]]){
  assert(fx.needsCheck(raw));
  const kept=fx.recoverSnapshot(raw,now+1,null);
  assert(kept.partial);
  assert.equal(kept.rows.length,14);
  assert.equal(fx.snapshot().time,now);
}
const copy={...rows[1],id:'different',activation:iso(-119999)};
assert.equal(fx.identity(copy),fx.identity(rows[1]));
assert.notEqual(fx.identity({...copy,isHard:true}),fx.identity(copy));
assert.equal(fx.recoverRotation(rows,[copy]).length,14);
assert.equal(fx.recoverRotation(rows,[{...rows[1],isStorm:true}]).length,14);
const sparse=fx.recoverSnapshot([rows[1]],now,{time:now,fissures:[copy]});
assert.equal(sparse.rows.length,14);
assert.equal(sparse.fresh.size,1);
assert.equal(window.codexRotationTime({boardTime:now-600001,time:now},'boardTime'),0);
assert.equal(window.codexRotationTime({cetusTime:now+60001,time:now},'cetusTime'),0);
const old=fx.recoverSnapshot([],now,{time:now,fissureTime:now-600001,fissures:[copy]});
assert.equal(old.fresh.size,0);
const tab=new Map();
context.sessionStorage={setItem:(k,v)=>tab.set(k,v),getItem:k=>tab.get(k)??null,removeItem:k=>tab.delete(k)};
const extra={...rows[0],node:'New',id:'extra'};
fx.recoverSnapshot([extra],now,null);
assert.equal(fx.snapshot().rows[0].id,'extra');
assert.equal(fx.snapshot(false).rows.length,14);
assert.equal(fx.recoverSnapshot([],now,null).rows[0].id,'extra');
assert.equal(fx.recoverSnapshot([],now,{time:now,fissures:[],emptyConfirmed:true}).rows.length,0);
assert.equal(tab.size,0);
const recent=fx.recoverSnapshot(undefined,now,{time:now,fissures:[rows[0]]});
const delayed=fx.recoverSnapshot([{...rows[0],expiry:iso(-1000)}],now,{time:now-120000,fissures:[rows[1]]});
assert.equal(delayed.backup,true);
assert.equal(delayed.rows[0].id,recent.rows[0].id);
assert.equal(delayed.fresh.size,0);
fx.observe(rows,now);
now+=600000;
assert(fx.needsCheck([...rows].reverse()),'Frozen responses need a second source even when reordered');
const changed=[...rows,{...rows[0],id:'new',node:'New',activation:iso(-1000)}];
assert.equal(fx.needsCheck(changed),false);

const backup=window.codexBackupRequest();
const deferred=()=>Promise.withResolvers();
const race=(p,usable,ctrl=new AbortController())=>
  window.codexRotationRead('test',ctrl,()=>p,backup,usable);
assert.equal((await race(Promise.resolve('fast'),()=>true)).primary,'fast');
assert.equal(reads,0);
assert.equal(timers.size,0);
const slow=deferred(),ctrl=new AbortController();
const win=race(slow.promise,()=>true,ctrl);
const fire=async delay=>{
  const [[tick,ms]]=timers;
  assert.equal(ms,delay);
  timers.delete(tick);
  await tick();
};
await fire(2000);
assert.equal((await win).other.time,now);
assert(ctrl.signal.aborted);
slow.reject(Error('late abort'));
window.codexRotationResult('test',false);
const good=deferred(),badBackup=race(good.promise,()=>false);
await fire(100);
good.resolve('valid');
assert.equal((await badBackup).primary,'valid');
assert.equal(reads,1,'Share a single attempt per refresh');
window.codexRotationResult('test',true);
const canceled=new AbortController(),pending=deferred();
const paused=race(pending.promise,()=>true,canceled);
canceled.abort();
await fire(2000);
pending.reject(Error('paused'));
await assert.rejects(paused,/paused/);
assert.equal(timers.size,0);
now+=12*3600000;
assert.equal(fx.recoverSnapshot([],now,null).rows.length,0,'Outages never prolong expired missions');
await Promise.all([window.codexRotations(),window.codexRotations()]);
assert.equal(reads,2,'After reconnect all consumers share the next fresh read');
console.log('Passed sparse, frozen, offline, expiry, provider switching and delayed recovery checks');
