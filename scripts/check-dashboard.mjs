import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const now=Date.now(),end=now+3600000;
const row=tier=>({board:'z',mission:'SolNode231',tier,task:'',path:'both',end});
const key='codex-live-data-v1',tracker='codex-bounties-v1-boards-1';
const saved={world:{},time:now,boards:[[],[row('1')],[],[]]};
const storage=new Map([[key,saved],[tracker,{stamp:now-30000,rows:[row('1'),row('2')]}]]);
const watchers=new Map(),requests=[];
const window={addEventListener(){},arbitrationSchedule:{validate:()=>null},codexFissureModel:{snapshot:()=>null},
  codexPreferences:{readJSON:(key,fallback)=>structuredClone(storage.get(key)??fallback),watch:(key,fn)=>watchers.set(key,fn)}};
const context=vm.createContext({window,navigator:{onLine:true},AbortController,setTimeout,clearTimeout,
  localStorage:{setItem:(key,value)=>storage.set(key,JSON.parse(value))},
  fetch:async url=>{requests.push(new URL(url).pathname);return {ok:false}}});
for(const path of ['data/bounties.js','tools/bounty-boards.js','tools/dashboard-data.js']){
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
console.log('Passed dashboard cache and feed-selection checks');
