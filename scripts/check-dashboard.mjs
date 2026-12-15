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
const context=vm.createContext({window,navigator:{onLine:true},AbortController,AbortSignal,setTimeout,clearTimeout,Event,
  Date:class extends Date{static now(){return now}},
  localStorage:{setItem:(key,value)=>storage.set(key,JSON.parse(value))},
  fetch:async url=>{requests.push(new URL(url).pathname);return {ok:false}}});
for(const path of ['js/rotations.js','data/bounties.js','tools/bounty-boards.js','tools/dashboard-data.js',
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
await expectRequests(['favorites'],['/pc','/arbys.txt','/api/rotations']);
await expectRequests(['weekly'],[],true);
await expectRequests(['bounties','arb','incursions'],['/pc','/arbys.txt','/bounty-cycle','/location-bounties','/sp-incursions.txt','/api/rotations'],true);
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

const tauRaw={...old,node:'TauNode155',tier:'Omnia',isHard:true};
const tauLabel={...tauRaw,node:'Coral (Perita)',id:'mirror'};
const otherPath={...tauLabel,isHard:false,id:'normal'};
assert.deepEqual(Array.from(fx.recoverRotation([tauRaw],[tauLabel,otherPath],now),m=>m.id).sort(),['normal','old']);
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
// A fresh install may show only a single panel. Recovery must work without
// fissures or bounties enabled and persist independently of their dates.
{
  storage.clear();
  const date=delta=>new Date(now+delta).toISOString();
  const active={activation:date(-360000),expiry:date(360000)};
  const sortie=boss=>({...active,boss,variants:[{node:'Earth',missionType:'Spy'}]});
  const primary={timestamp:date(-10000),sortie:sortie('Primary'),fissures:[]};
  let payload,backups=0;
  const field=(value,age=60000)=>({time:now-age,value});
  const backup={time:now,fissures:[],syndicateMissions:[],dashboard:{
    sortie:field(sortie('Recovered')),archonHunt:field({...active,missions:[{node:'Mars',type:'Defense'}]}),
    voidTrader:field({...active,activation:date(60000),location:'Relay',inventory:[]}),
    nightwave:field({...active,activeChallenges:[]}),duviriCycle:field({...active,state:'joy'}),
    cambionCycle:field({...active,state:'fass'}),vallisCycle:field({...active,state:'cold'}),
    zarimanCycle:field({...active,state:'corpus'})
  }};
  context.fetch=async()=>payload?Response.json(payload):new Response(null,{status:503});
  window.codexRotations=async()=>{backups++;return structuredClone(backup)};
  const fresh=window.createDashboardFeed(()=>{});
  fresh.selectFeeds({order:['sortie','hunt'],hidden:['hunt']});
  await fresh.refresh();
  assert.equal(backups,1);
  assert.equal(fresh.state.world.sortie.boss,'Recovered');
  assert.equal(fresh.state.world.archonHunt,undefined);
  assert.equal(fresh.status().time,now-60000,'Do not date a recovered Sortie with the fissure timestamp');
  const resumed=window.createDashboardFeed(()=>{});
  resumed.selectFeeds({order:['sortie'],hidden:[]});
  assert.equal(resumed.state.world.sortie.boss,'Recovered');
  assert.equal(resumed.status().cached,true);
  payload=primary;
  await resumed.refresh(true);
  assert.equal(backups,1,'Missing hidden panels cannot trigger recovery');
  assert.equal(resumed.status().failed,false,'Missing hidden boards do not mark a healthy Sortie as stale');
  assert.equal(resumed.state.world.sortie.boss,'Primary');
  const run={...active,missions:[{missionType:'Spy'}]};
  backup.dashboard.CTHEX=field({...run,typeKey:'CTHEX'});
  backup.dashboard.CTLAB=field({...run,typeKey:'CTLAB'});
  payload={...primary,timestamp:date(-3000),sortie:sortie('New'),
    archimedeas:[{...active,type:'C T_ L A B',missions:[{missionType:'Defense'}]},
      {...run,typeKey:'CTHEX',expiry:date(-1000)}],
    nightwave:{...active,activeChallenges:[{title:'Expired',expiry:date(-30000)}]}};
  resumed.selectFeeds({order:['sortie','hunt','baro','nightwave','cycles','deep','temporal'],hidden:[]});
  await resumed.refresh();
  assert.equal(backups,2,'One backup request for all missing fields');
  assert.equal(resumed.state.world.sortie.boss,'New');
  assert.equal(resumed.state.world.archonHunt.missions[0].type,'Defense');
  assert.equal(resumed.state.world.voidTrader.location,'Relay');
  assert.equal(resumed.state.world.nightwave.activeChallenges.length,0);
  assert.equal(resumed.state.world.CTLAB.missions[0].missionType,'Defense');
  assert.equal(resumed.state.world.CTHEX.missions[0].missionType,'Spy');
  assert.equal(resumed.state.world.duviriCycle.state,'joy');
  payload=null;
  backup.dashboard.archonHunt=field({...active,missions:[]},0);
  backup.dashboard.duviriCycle=field({...active,state:'anger'},700000);
  await resumed.refresh(true);
  assert.equal(resumed.state.world.sortie.boss,'New','An older backup must not replace a newer panel');
  assert.equal(resumed.state.world.archonHunt.missions[0].type,'Defense');
  assert.equal(resumed.state.world.duviriCycle.state,'joy');
  const previous=storage.get(key);
  storage.clear();
  const cycles=window.createDashboardFeed(()=>{});
  cycles.selectFeeds({order:['cycles'],hidden:[]});
  payload={...primary,cetusCycle:{...active,state:'day',isDay:false},vallisCycle:{...active,state:'warm',isWarm:false}};
  backup.cetusCycle={...active,state:'night',isDay:false};
  backup.cetusTime=now-10500;
  await cycles.refresh(true);
  assert.equal(cycles.state.world.cetusCycle.state,'night','A contradictory clock cannot block a healthy mirror');
  assert.equal(cycles.state.world.vallisCycle.state,'cold');
  assert.equal(cycles.state.boards[3].length,2);
  payload={...primary,timestamp:date(-1000),cetusCycle:{...active,isDay:true},vallisCycle:{...active,isWarm:true}};
  await cycles.refresh(true);
  assert.equal(cycles.state.world.cetusCycle.state,'day');
  assert.equal(cycles.state.world.vallisCycle.state,'warm');
  payload=null;
  storage.clear();
  backup.fissureTime=now;
  backup.fissures=Array.from({length:4},(_,i)=>({...old,id:'backup'+i,node:'Station '+i}));
  const mirror=window.createDashboardFeed(()=>{});
  mirror.selectFeeds({order:['fissures'],hidden:[]});
  await mirror.refresh(true);
  assert.equal(mirror.state.missions.length,4);
  assert.equal(mirror.status().time,backup.fissureTime);
  storage.set(key,previous);
  let respond;
  window.codexRotations=()=>new Promise(done=>{respond=done});
  const late=window.createDashboardFeed(()=>{});
  late.selectFeeds({order:['sortie'],hidden:[]});
  const pending=late.refresh();
  await new Promise(done=>setImmediate(done));
  late.pause();
  backup.dashboard.sortie=field(sortie('Too late'),0);
  respond(backup);await pending;
  assert.equal(late.state.world.sortie.boss,'New');
}
console.log('Passed dashboard cache, feed selection, shared schedules and daylight saving checks');
