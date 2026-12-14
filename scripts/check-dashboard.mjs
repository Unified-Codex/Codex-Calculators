import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const now=Date.now(),end=now+3600000;
const row=tier=>({board:'z',mission:'SolNode231',tier,task:'',path:'both',end});
const key='codex-live-data-v1',tracker='codex-bounties-v1-boards-1';
const saved={world:{},time:now,boards:[[],[row('1')],[],[]]};
const storage=new Map([[key,saved],[tracker,{stamp:now-30000,rows:[row('1'),row('2')]}]]);
const watchers=new Map(),requests=[];
const window=Object.assign(new EventTarget(),{
  codexPreferences:{readJSON:(key,fallback)=>structuredClone(storage.get(key)??fallback),watch:(key,fn)=>watchers.set(key,fn)}});
const context=vm.createContext({window,navigator:{onLine:true},AbortController,setTimeout,clearTimeout,Event,
  Date:class extends Date{static now(){return now}},
  localStorage:{setItem:(key,value)=>storage.set(key,JSON.parse(value))},
  fetch:async url=>{requests.push(new URL(url).pathname);return {ok:false}}});
for(const path of ['data/bounties.js','tools/bounty-boards.js','tools/dashboard-data.js',
  'data/arbitrations.js','i18n/tools/arbitrations.js','tools/arbitration-schedule.js',
  'data/fissure-nodes.js','tools/fissure-model.js','data/incarnon.js','tools/weekly-rotations.js']){
  vm.runInContext(fs.readFileSync(new URL('../'+path,import.meta.url),'utf8'),context);
}
const feed=window.createDashboardFeed(()=>{});
const tiers=()=>Array.from(feed.state.boards[1],r=>r.tier);
assert.deepEqual(tiers(),['1','2'],'A legacy world timestamp cannot outrank a newer bounty observation');
storage.set(tracker,{stamp:now-1000,rows:[row('3')]});
watchers.get(tracker)();
assert.deepEqual(tiers(),['3'],'A newer tracker observation must replace the earlier objective');
storage.set(tracker,{stamp:now-60000,rows:[row('1')]});
feed.restoreBoards();
assert.deepEqual(tiers(),['3']);
storage.set(key,{...saved,boardTimes:[0,now-1000,0,0]});
assert.deepEqual(Array.from(window.createDashboardFeed(()=>{}).state.boards[1],r=>r.tier),['1']);
storage.set(tracker,{stamp:now,rows:[{...row('1'),end:now-1},{}]});
feed.restoreBoards();
assert.deepEqual(tiers(),['3'],'An invalid or expired tracker cache cannot erase usable rows');

async function expectRequests(order,expected,force=false){
  requests.length=0;
  feed.selectFeeds({order,hidden:[]});await feed.refresh(force);
  assert.deepEqual(requests.sort(),expected.sort());
}
await expectRequests(['weekly','circuit'],[]);
assert.equal(feed.status().active,false);
await expectRequests(['favorites'],[]);
storage.set('codex-bounties-v1',[{board:'z'}]);
await expectRequests(['favorites'],[]);
storage.set('codex-bounties-v1',[{board:'z',tier:'2',mission:'SolNode231'}]);
await expectRequests(['favorites'],['/bounty-cycle']);
storage.set('codex-fissure-favorites-v1',{nodes:[{node:'Test',mode:0}]});
storage.set('codex-arbitrations-v1',{favorites:['SolNode25']});
await expectRequests(['favorites'],['/pc','/arbys.txt']);
await expectRequests(['weekly'],[],true);
await expectRequests(['bounties','arb','incursions'],['/pc','/arbys.txt','/bounty-cycle','/location-bounties','/sp-incursions.txt'],true);
// A tracker refresh must replace an already-open dashboard's schedule in
// memory. A refresh from another tab must do the same without another poll.
const engine=window.arbitrationSchedule,seconds=Math.floor(now/1000);
const first=Math.floor(seconds/3600)*3600,scheduleKey='codex-arbitrations-v1-schedule';
const source=id=>Array.from({length:91*24+1},(_,i)=>(first+i*3600)+','+id).join('\n');
const current=()=>engine.rows(seconds,feed.state.schedule)[0].id;
engine.publish(source('SolNode25'));
assert.equal(current(),'SolNode25');
await expectRequests(['arb'],[]);
storage.set(scheduleKey,engine.parse(source('SolNode711'),seconds));
watchers.get(scheduleKey)();
assert.equal(current(),'SolNode711');
assert.throws(()=>engine.publish(first+',SolNode25'));
storage.set(scheduleKey,{...storage.get(scheduleKey),start:first+3600});
watchers.get(scheduleKey)();
assert.equal(current(),'SolNode711');

// Both 01:00 slots in New York's fall-back hour are quiet, and spring's
// missing 02:00 hour must not shift the end of the quiet interval.
window.codexTime={zone:()=> 'America/New_York'};
const allowed=(utc,from,until)=>{
  const epoch=Date.parse(utc)/1000;
  return engine.match(epoch,engine.names('en'),{hidden:new Set(),selected:new Set(),quiet:true,from,until})({index:0,epoch});
};
assert.equal(allowed('2026-11-01T05:00:00Z','01:00','02:00'),false);
assert.equal(allowed('2026-11-01T06:00:00Z','01:00','02:00'),false);
assert.equal(allowed('2026-11-01T07:00:00Z','01:00','02:00'),true);
assert.equal(allowed('2026-03-08T06:00:00Z','22:00','03:00'),false);
assert.equal(allowed('2026-03-08T07:00:00Z','22:00','03:00'),true);

const fx=window.codexFissureModel;
fx.observe([],now);
const old={id:'old',tier:'Lith',node:'Old (Earth)',missionType:'Capture',isHard:false,isStorm:false,
  activation:new Date(now-120000).toISOString(),expiry:new Date(end).toISOString()};
assert.equal(fx.observe([old],now-60000,true).rows.length,0,'An older fallback cannot revive a cancelled mission');

const circuit=window.codexCircuitRotation,honors=window.codexHonorsRotation;
for(const monday of [Date.UTC(2026,2,9),Date.UTC(2026,10,2)]){
  assert.equal(honors.stateAt(monday-1).end,monday);
  assert.equal(honors.stateAt(monday).start,monday);
  assert.equal(circuit.weekIndex(monday-1)+1,circuit.weekIndex(monday));
  for(const type of ['normal','steel']){
    const week=circuit.weekIndex(monday);
    assert.equal(circuit.rot(type,week),circuit.rot(type,week+circuit.CYCLE[type]));
  }
}
console.log('Passed dashboard cache, feed selection, shared schedules and daylight saving checks');
