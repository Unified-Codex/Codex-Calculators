import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import test from 'node:test';
import {browserPlan,browserMatrix,accountPlan,accountShards} from './browser/plan.mjs';
import {functionalViewports,layoutDisplays} from './browser/widescreen.mjs';

const dimensions=({width,height})=>width+'x'+height;
const outputs=execFileSync(process.execPath,['scripts/browser/plan.mjs'],{encoding:'utf8'}).trim().split(/\r?\n/);
const matrix=Object.fromEntries(outputs.map(line=>{
  const [key,value]=line.split('=');
  return [key,JSON.parse(value)];
}));

test('each build runs every full viewport, sitewide context and layout exactly once',()=>{
  assert.deepEqual(matrix.browsers,browserMatrix);
  assert.deepEqual(matrix.browsers.build,['source','dist']);
  const full=browserPlan();
  assert.deepEqual(full.functional,functionalViewports);
  assert.deepEqual(full.sitewide,functionalViewports);
  assert.equal(full.layout,true);
  for(const size of ['1440x900','393x900','3840x2160'])
    assert(full.functional.map(dimensions).includes(size),size);
  assert(layoutDisplays.length>=6);
  const parts=matrix.browsers.shard.map(shard=>browserPlan({shard}));
  for(const part of parts){
    assert.equal(part.functional.length,1);
    assert.deepEqual(part.sitewide,part.functional);
  }
  for(const key of ['functional','sitewide'])
    assert.deepEqual(parts.flatMap(part=>part[key]),full[key]);
  assert.deepEqual(parts.flatMap(part=>part.layout?layoutDisplays:[]),layoutDisplays);
});

test('focused and wide browser commands keep their existing selection',()=>{
  assert.deepEqual(browserPlan({tool:'coin'}),{functional:functionalViewports,sitewide:[],layout:false});
  for(const tool of [undefined,'coin'])
    assert.deepEqual(browserPlan({tool,wide:true}),{functional:[],sitewide:[],layout:true});
  for(const opts of [{shard:'0'},{shard:''},{shard:'1440',wide:true},{shard:'393',tool:'coin'}])
    assert.throws(()=>browserPlan(opts),/shard/);
});

test('account jobs preserve the original order, viewport sizes and production transition',()=>{
  const sizes=functionalViewports.map(dimensions);
  const at=(name,list=sizes)=>list.map(size=>name+' '+size);
  const upgrades=['393x870','3840x2160'];
  const expected=['friends',...at('feedback'),...at('rewards'),...at('move'),
    ...at('profiles',['1440x900','3840x2160']),...at('sync'),
    ...at('restart',upgrades),'production',...at('cached',upgrades)];
  const names=plan=>plan.map(([name,size])=>size?name+' '+dimensions(size):name);
  assert.deepEqual(matrix.accounts,accountShards);
  assert.deepEqual(names(accountPlan()),expected);
  assert.deepEqual(names(accountPlan('all')),expected);
  assert.deepEqual(names(matrix.accounts.flatMap(shard=>accountPlan(shard))),expected);
  assert.deepEqual(names(accountPlan('upgrades')),[...at('restart',upgrades),'production',...at('cached',upgrades)]);
  assert.throws(()=>accountPlan('unknown'),/shard/);
});
