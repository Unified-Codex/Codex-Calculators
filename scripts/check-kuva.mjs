import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const ctx=vm.createContext({window:{},$:()=>({}),document:{getElementById:()=>({})}});
const run=source=>vm.runInContext(source,ctx);
const read=path=>fs.readFileSync(path,'utf8');
run(read('data/riven-stats-and-weapons.js'));
run(read('tools/riven/stats.js'));
run(read('tools/riven/options.js').split('const tipEl')[0]);
run(read('i18n/tools/roll-cost.js'));
for(const labels of Object.values(ctx.window.codex_roll_cost_strings.results)){
  assert.equal(labels.split('|').length,6);
}
globalThis.window={};
await import('../tools/kuva-model.js');
const {solve}=window.kuvaModel;
const any=new Set(),only=id=>new Set([id]);
const near=(actual,expected,tolerance=1e-7)=>assert(Math.abs(actual-expected)<tolerance,actual+' vs '+expected);
// Exactly three of the six unordered pairs in a four-stat pool meet this goal.
const anyTwo=new Set([1,2,3]);
const pairs=(slots,pos=[1,2,3,4])=>solve({pos,neg:[],slots,negative:null})?.direct;
near(pairs([anyTwo,anyTwo]),.25*3/6);
assert.equal(pairs([only(1),only(1)]),undefined);
assert.equal(pairs([anyTwo,anyTwo],[1,4]),undefined);
for(const pair of [[1,2],[2,3],[1,3]])near(pairs([anyTwo,anyTwo],pair),.25);
near(pairs([only(1),anyTwo]),pairs([anyTwo,only(1)]));
for(const {pos,neg} of run(`W.map((_,w)=>{
  const pos=S.map((_,i)=>i).filter(i=>avail(i,w)&&!SPLD.has(S[i][0]));
  return {pos,neg:pos.filter(i=>!NONEG.has(S[i][0]))};
})`)){
  for(const count of [2,3])for(const negative of [null,any]){
    const r=solve({pos,neg,slots:Array(count).fill(any),negative,budget:3500});
    near(r.kuva,14000);near(r.cycles,4);near(r.success,.25);
    assert.deepEqual(r.thresholds,[10500,31500,38500]);
  }
}
const pos=Array.from({length:24},(_,i)=>i),neg=pos.slice(0,19);
const shot={pos,neg,slots:[only(0),only(1),only(2)],negative:only(3)};
const result=solve({...shot,budget:3500});
near(result.direct,1/129536);
near(result.success,result.direct);
assert.equal(result.locks[0].id,3);
assert(result.locks[0].negative);
near(solve({...shot,slots:shot.slots.toReversed()}).kuva,result.kuva,.01);
const direct=solve({...shot,adaptive:false,budget:105000000});
near(direct.success,1-(1-1/129536)**30000);
near(direct.kuva,453376000,100);
const gas={pos,neg,slots:[only(24),any],negative:null,pairs:[[19,20]],spliceSlot:0};
near(solve({...gas,budget:3500}).success,1/(4*276));
near(solve({...gas,start:0,budget:899}).success,0);
const mixed=solve({...gas,slots:[new Set([0,24]),any],budget:3500});
near(mixed.success,24/(4*276));
const anyStart=solve({pos,neg,slots:[any,any],negative:null,start:0,budget:900});
near(anyStart.kuva,6079.996490478516);
near(anyStart.success,.25);

// Independently draw distinct positive stats and an eligible negative. No solver
// transition probabilities are used to generate the simulated rolls.
let seed=49273;
function random(n){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return Math.floor(seed/4294967296*n);
}
const rank=new Map(result.locks.map((a,i)=>[a.id+(a.negative?24:0),i]));
let total=0;
const trials=4000;
for(let trial=0;trial<trials;trial++){
  let lock=-1;
  for(;;){
    total+=lock<0?3500:7000;
    if(lock<0&&random(4)!==0)continue;
    let mask=lock>=0&&lock<24?1<<lock:0;
    let count=mask?1:0;
    const rolled=[];
    if(mask)rolled.push(lock);
    while(count<3){
      const id=random(24);
      if(mask&(1<<id)||lock===id+24)continue;
      mask|=1<<id;rolled.push(id);count++;
    }
    let minus=lock>=24?lock-24:random(19);
    while(mask&(1<<minus))minus=random(19);
    if(mask===7&&minus===3)break;
    rolled.push(minus+24);
    lock=-1;
    for(const id of rolled)if(rank.has(id)&&(lock<0||rank.get(id)<rank.get(lock)))lock=id;
  }
}
near(total/trials,result.kuva,result.kuva*.07);
console.log('Kuva simulation mean',Math.round(total/trials),'vs model',Math.round(result.kuva));
