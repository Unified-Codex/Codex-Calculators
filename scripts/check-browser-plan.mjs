import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import test from 'node:test';
import {browserPlan,browserMatrix,accountPlan,accountShards,runBrowserChecks} from './browser/plan.mjs';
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

test('parallel jobs overlap independent contexts, preserve local order and propagate failures',async()=>{
  const events=[];
  const checks={
    async sitewide(){events.push('sitewide');await Promise.resolve();events.push('done')},
    async functional(){events.push('functional')},
    async layout(){events.push('layout')}
  };
  await runBrowserChecks(undefined,checks);
  assert.deepEqual(events.splice(0),['sitewide','done','functional','layout']);
  await runBrowserChecks('393',checks);
  assert.deepEqual(events.splice(0),['sitewide','functional','done','layout']);
  await assert.rejects(runBrowserChecks('393',{...checks,
    async functional(){throw Error('tools')},
    async layout(){events.push('layout');throw Error('layout')}
  }),error=>error instanceof AggregateError&&error.errors.map(e=>e.message).join(',')==='layout,tools');
  assert.deepEqual(events,['sitewide','done','layout']);
});

test('local parallel mode preserves full and focused plans and rejects incompatible fixtures',()=>{
  for(const tool of [undefined,'arbitrations']){
    assert.deepEqual(browserPlan({tool,parallel:true}),browserPlan({tool}));
  }
  for(const opts of [{shard:'393'},{wide:true}])
    assert.throws(()=>browserPlan({...opts,parallel:true}),/--parallel/);
  assert.throws(()=>browserPlan({parallel:true,tool:'portau'},'http://127.0.0.1:8080'),/PORTAU_TEST_ORIGIN/);
});

test('parallel widths start once, wait for the slowest context and surface all failures',async()=>{
  const plan=browserPlan({parallel:true}),events=[];
  await assert.rejects(runBrowserChecks(undefined,{
    async sitewide(){events.push('sitewide')},
    functional(views){
      assert.equal(views.length,1);
      events.push(views[0].width);
      if(views[0].width===393)throw Error('phone');
      return new Promise(resolve=>setImmediate(resolve)).then(()=>events.push('done '+views[0].width));
    },
    async layout(){events.push('layout');throw Error('layout')}
  },plan.functional),error=>error instanceof AggregateError&&error.errors.map(e=>e.message).join(',')==='layout,phone');
  assert.deepEqual(events,['sitewide',...functionalViewports.map(v=>v.width),'layout','done 1440','done 3840']);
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
