import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {checkPush} from './ci-summary.mjs';
import {developmentTests,summarize} from './report.mjs';

const cli=(file,args,cwd)=>spawnSync(process.execPath,[fileURLToPath(new URL(file,import.meta.url)),...args],{cwd,encoding:'utf8'});
const context=(...args)=>cli('context.mjs',args);
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');

test('development runs the checks required by CI, including these tests',()=>{
  const workflow=read('.github/workflows/verify-translations.yml');
  assert(workflow.split(/\r?\n/).some(line=>line.trim()==='- run: node --test '+developmentTests.join(' ')));
  assert(developmentTests.includes('scripts/check-workflow.mjs'));
});

test('briefs keep relevant instructions and default source paths without unrelated guidance',()=>{
  for(const [topic,section,expected] of [
    ['arbitrations','sharing','Unknown grades'],['accounts',null,'revision checks'],
    ['sharing',null,'successful sync'],['development','reports','allowlist'],
    ['release','notes','CODEX_DISPLAY_VERSION'],['portau',null,'rematches']
  ]){
    const args=section?[topic,section]:[topic];
    const result=context(...args,'--brief');
    assert.equal(result.status,0,result.stderr);
    assert(result.stdout.startsWith(context(...args).stdout));
    assert(result.stdout.includes(expected),topic);
    assert(!result.stdout.includes('## Source index'));
  }
  for(const [id,hint] of [['ui','RTL'],['performance','--metrics'],['site','npm run production'],
    ['browser','--audit-layout'],['extend','tools.json'],['ci','codex/benchmark/'],['startup','upgrades']]){
    assert(context('--guide',id).stdout.includes(hint));
  }
  assert.notEqual(context('--guide','unknown').status,0);
  assert.equal(context('--check').status,0);
});

test('source searches use bounded literal snippets, including long translation lines and data',()=>{
  const result=context('weekly','--find','natahgasa');
  assert.equal(result.status,0,result.stderr);
  assert.match(result.stdout,/data\/weekly\.js:\d+ .*natahgasa/);
  assert.match(result.stdout,/i18n\/tools\/weekly\.js:\d+ .*natahgasa/);
  assert.match(result.stdout,/more matching lines/);
  const rows=result.stdout.trim().split('\n');
  assert(rows.length<=9&&rows.every(s=>s.length<270));
  assert.match(context('weekly','writes','--find','.*unlikely.*').stdout,/No literal matches/);
  assert.match(context('weekly','writes','--find','function transact').stdout,/tools\/weekly\.js:\d+/);
  for(const args of [['weekly','--find'],['weekly','--find',''],['weekly','--find','x'.repeat(121)],
    ['weekly','--brief','--index'],['weekly','missing','--brief'],['../','--find','cookie']])
    assert.notEqual(context(...args).status,0);
});

test('compact output includes skipped tests, warnings, measured coverage and failure locations',()=>{
  const raw=['# pass 12','# fail 0','# skipped 2','ℹ pass 3','ℹ fail 0','::warning::missing fixture',
    'source 393x900 · 17 tools passed',
    JSON.stringify({mode:'source',target:'all',toolCount:17,viewports:[393],elapsedMs:485,passed:true})].join('\n');
  const brief=summarize(raw,0);
  for(const hint of ['pass 15','skipped 2','missing fixture','17','393','485ms'])assert(brief.includes(hint),hint);
  assert(!brief.includes('fail 0'));
  assert.match(summarize('Public counter unavailable. Keeping previous snapshot.',0),/1 diagnostic\nPublic counter unavailable/);
  const fail=summarize('warning: repeated\n'.repeat(12)+'Error: first failure\n'+
    'at runner.mjs:1\n'.repeat(20)+'Trace: test-results/example.zip\n'+'more details\n'.repeat(100),7);
  assert.match(fail,/FAILED \(exit 7\)/);
  assert(fail.includes('first failure')&&fail.includes('example.zip'));
});

test('the local runner keeps raw output, literal arguments and the real exit code',t=>{
  const dir=mkdtempSync(join(tmpdir(),'unified-test-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  writeFileSync(join(dir,'demo file.mjs'),
    "console.log('line '.repeat(5000));console.log(process.argv[2]);console.error('Error: example');process.exitCode=7");
  const failed=cli('report.mjs',['demo file.mjs','a b & c'],dir);
  assert.equal(failed.status,7,failed.stderr);
  assert(failed.stdout.includes('Error: example')&&failed.stdout.length<1100);
  const locate=result=>join(dir,result.stdout.trim().split(' · ').at(-1));
  const full=readFileSync(locate(failed),'utf8');
  assert(full.includes('a b & c')&&full.includes('Error: example')&&full.length>25000);
  writeFileSync(join(dir,'pass.mjs'),"console.log('OK')");
  const passed=cli('report.mjs',['pass.mjs'],dir);
  assert.equal(passed.status,0,passed.stderr);
  assert.notEqual(locate(passed),locate(failed));
  assert.match(readFileSync(locate(passed),'utf8'),/^OK/);
  assert.notEqual(cli('report.mjs',['test','unexpected'],dir).status,0);
  assert.notEqual(cli('report.mjs',['--test'],dir).status,0);
  assert.equal(readdirSync(join(dir,'test-results')).length,2);
});

const sha='b'.repeat(40);
const good={status:'completed',conclusion:'success'};
const push={...good,id:57,name:'Calculator release checks',event:'push',head_sha:sha,head_branch:'main'};
function fixture(jobs,run=push){
  return async path=>{
    if(path.startsWith('runs?')){
      const query=new URLSearchParams(path.split('?')[1]);
      assert.equal(query.get('event'),'push');
      assert.equal(query.get('head_sha'),sha);
      assert.equal(query.get('branch'),'main');
      return {total_count:4,workflow_runs:[run,{...push,id:58,head_branch:'codex/other'},
        {...push,id:59,head_sha:'a'.repeat(40)},{...push,id:60,event:'schedule'}]};
    }
    assert.match(path,/^runs\/57\/jobs\?/);
    return {jobs,total_count:jobs.length};
  };
}

test('a new status read revalidates both public responses and sends no credentials',async t=>{
  let complete=false;
  const fetch=t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(new URL(url).origin,'https://api.github.com');
    assert.equal(options.credentials,'omit');
    assert.equal(options.redirect,'error');
    assert.equal(options.cache,'no-store');
    assert.deepEqual(options.headers,{'Cache-Control':'no-cache'});
    const status=complete?good:{status:'in_progress',conclusion:null};
    const data=await fixture([{name:'build',...status}],{...push,...status})(url.split('/actions/')[1]);
    return Response.json(data);
  });
  const pending=await checkPush(sha,'main');
  assert.equal(pending.code,2);
  complete=true;
  const done=await checkPush(sha,'main',pending.key);
  assert.equal(done.code,0);
  assert.match(done.text,/1 passed/);
  assert.equal(fetch.mock.callCount(),4);
});

test('only exact pushes can report results and unchanged pending checks still revalidate',async()=>{
  const running={...push,status:'in_progress',conclusion:null};
  const get=fixture([{name:'build',status:'queued'}],running);
  const first=await checkPush(sha,'main',null,get);
  assert.equal(first.code,2);
  assert.equal((await checkPush(sha,'main',first.key,get)).text,'Pending, unchanged');
  const green=await checkPush(sha,'main',first.key,fixture([
    {...good,name:'Development checks and release scope'},{...good,name:'deploy-root',conclusion:'skipped'}]));
  assert.equal(green.code,0);
  assert.match(green.text,/skipped deploy-root/);
  assert(!green.text.includes('deploy-root steps OK'));
  assert.equal((await checkPush(sha,'main',null,fixture([],{...push,event:'pull_request'}))).code,2);
  await assert.rejects(checkPush('bad','main',null,get),/Usage/);
  await assert.rejects(checkPush(sha,'main',null,async()=>({total_count:2,workflow_runs:[]})),/Incomplete/);
});

test('failures, cancellations and skipped publish steps stay visible',async()=>{
  const failed=await checkPush(sha,'main',null,fixture([{id:12,name:'browser',status:'completed',conclusion:'failure'}]));
  assert.equal(failed.code,1);
  assert.match(failed.text,/browser failure #12/);
  const cancelled=await checkPush(sha,'main',null,fixture([],{...push,conclusion:'cancelled'}));
  assert.equal(cancelled.code,1);
  const skipped=await checkPush(sha,'main',null,fixture([{...good,name:'publish',steps:[{name:'Deploy Pages',conclusion:'skipped'}]}]));
  assert.equal(skipped.code,1);
  assert.match(skipped.text,/review Deploy Pages/);
});
