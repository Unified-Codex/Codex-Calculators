import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {checkPush} from './ci-summary.mjs';
import {contextText,refreshIndex} from './context.mjs';
import {focus,shared} from './owners.mjs';
import {checkStatus,commands,developmentTests,summarize} from './report.mjs';

const cli=(file,args,cwd)=>spawnSync(process.execPath,[fileURLToPath(new URL(file,import.meta.url)),...args],{cwd,encoding:'utf8'});
const context=(...args)=>cli('context.mjs',args);
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');

test('development runs the checks required by CI, including these tests',()=>{
  const workflow=read('.github/workflows/verify-translations.yml');
  assert(workflow.split(/\r?\n/).some(line=>line.trim()==='- run: node --test '+developmentTests.join(' ')));
  assert(developmentTests.includes('scripts/check-workflow.mjs'));
});

test('source index refresh changes only the marked lists and leaves them out of briefs',async()=>{
  const docs=read('docs/DEVELOPMENT.md').replace(/\r?\n/g,'\r\n');
  const out=context('--list');
  assert.equal(out.status,0,out.stderr);
  const lists=out.stdout.trim().split(/\r?\n/);
  assert.equal(lists.length,3);
  const synced=await refreshIndex(docs);
  for(const line of lists){
    assert(synced.includes(line));
    assert(!contextText(['development','--brief']).includes(line));
    assert.equal(await refreshIndex(synced.replace(line,line+' stale')),synced);
  }
  const marker='<!-- context:Tools -->';
  await assert.rejects(refreshIndex(synced.replace(marker,'')),/Restore/);
  await assert.rejects(refreshIndex(synced+'\n'+lists[0]+' '+marker),/Restore/);
  await assert.rejects(refreshIndex(synced.replace('## Source index','## Other')),/Source index/);
});

test('briefs keep relevant instructions and default source paths without unrelated guidance',()=>{
  for(const [topic,section,expected] of [
    ['arbitrations','sharing','Unknown grades'],['accounts',null,'revision checks'],
    ['sharing',null,'successful sync'],['development','reports','allowlist'],
    ['release','notes','CODEX_DISPLAY_VERSION'],['portau',null,'rematches']
  ]){
    const args=section?[topic,section]:[topic];
    const result=contextText([...args,'--brief']);
    assert(result.startsWith(contextText(args)));
    assert(result.includes(expected),topic);
    assert(!result.includes('## Source index'));
  }
  for(const [id,hint] of [['ui','RTL'],['performance','--metrics'],['site','npm run production'],
    ['browser','--audit-layout'],['extend','tools.json'],['ci','codex/benchmark/'],['startup','upgrades']]){
    assert(contextText(['--guide',id]).includes(hint));
  }
  assert.notEqual(context('--guide','unknown').status,0);
  assert.equal(context('--check').status,0);
});

test('every mapped topic and section supports a single brief with a source excerpt',()=>{
  for(const id of Object.keys({...shared,...JSON.parse(read('tools.json'))})){
    for(const part of [[],...Object.keys(focus[id]||{}).map(name=>[name])]){
      const args=[id,...part];
      const full=contextText(args);
      const info=JSON.parse(contextText([...args,'--measure']));
      assert.equal(info.manifestBytes,Buffer.byteLength(full+'\n'));
      assert(contextText([...args,'--brief']).startsWith(full));
      const first=Object.keys(info.bytesByFile)[0]+':1';
      assert(contextText([...args,'--brief','--lines',first]).startsWith(first+'\n'));
    }
  }
});

test('source searches use bounded literal snippets, including long translation lines and data',()=>{
  const result=context('weekly','--find','natahgasa');
  assert.equal(result.status,0,result.stderr);
  assert.match(result.stdout,/data\/weekly\.js:\d+ .*natahgasa/);
  assert.match(result.stdout,/i18n\/tools\/weekly\.js:\d+ .*natahgasa/);
  assert.match(result.stdout,/more matching lines/);
  const rows=result.stdout.trim().split('\n');
  assert(rows.length<=9&&rows.every(s=>s.length<270));
  assert.match(contextText(['weekly','writes','--find','.*unlikely.*']),/No literal matches/);
  assert.match(contextText(['weekly','writes','--find','function transact']),/tools\/weekly\.js:\d+/);
  for(const args of [['weekly','--find'],['weekly','--find',''],['weekly','--find','x'.repeat(121)],
    ['weekly','--brief','--index'],['weekly','missing','--brief'],['../','--find','cookie']])
    assert.throws(()=>contextText(args),/Usage/);
});

test('combined briefs include each source, check and guide once and can focus on a literal',()=>{
  const args=['accounts','--brief','sharing','preferences','timezone','ui','site'];
  const result=context(...args);
  assert.equal(result.status,0,result.stderr);
  assert.equal(result.stdout.trimEnd(),contextText(args));
  for(const expected of ['accounts/browser.mjs','node scripts/build.mjs && node scripts/browser.mjs',
    '## Sign-in, preferences and sync','## Friends, inbox and shared setups','## Interface and languages','## Site checks'])
    assert.equal(result.stdout.split('\n').filter(s=>s.trim()===expected).length,1,expected);
  assert.equal(contextText(['--guide','sharing','accounts','preferences']),contextText(['--guide','sharing']));
  const sync=contextText(['accounts','sync','--brief','sharing']);
  assert.match(sync,/accounts\/browser\.mjs:\d+  function checkActions/);
  assert(!sync.split('\n').includes('accounts/browser.mjs'));
  assert(sync.includes('--shard sync'));
  for(const [id,section] of [['hub','routes'],['riven','tables'],['arbitrations','schedule']]){
    const stats=JSON.parse(contextText([id,section,'--measure']));
    assert.equal(stats.manifestBytes,Buffer.byteLength(contextText([id,section])+'\n'));
    assert.equal(stats.files,Object.keys(stats.bytesByFile).length);
  }
  const search=contextText([...args,'--find','function merge(']);
  assert.match(search,/accounts\/preferences\.mjs:\d+ .*function merge\(/);
  assert(search.includes('revision checks')&&search.includes('npm run production'));
  assert(!search.includes('accounts/worker.mjs'));
  assert.equal(contextText(['riven']).split('data/riven-stats-and-weapons.js').length,2);
  assert.throws(()=>contextText([...args,'typo']),/Unknown/);
  assert.throws(()=>contextText(['--guide','ui','typo']),/Available guides/);
});

test('filtered function names and mapped line ranges give bounded, exact source context',()=>{
  const index=contextText(['accounts','--index','MERGE']);
  const entry=index.match(/^accounts\/preferences\.mjs .*?\bmerge:(\d+)\b/m);
  assert(entry,'Expected an exact merge entry among the matching functions');
  assert(!index.includes('validSnapshot'));
  const n=Number(entry[1]);
  const excerpt=contextText(['--lines','accounts/preferences.mjs:'+n+'-'+(n+1),'tools/weekly.js:1']);
  assert.match(excerpt,/export function merge\(/);
  assert.equal(excerpt.split('\n').length,5);
  const longFile='i18n/tools/weekly.js';
  const long=read(longFile).split('\n').findIndex(line=>line.length>240)+1;
  const clipped=contextText(['--lines',longFile+':'+long]).split('\n')[1];
  assert(clipped.length===240&&clipped.endsWith('…'));
  for(const spec of ['../AGENTS.md:1','.git/config:1','tools/weekly.js:0','tools/weekly.js:8-7',
    'tools/weekly.js:100000','tools/weekly.js:1-49','tools/weekly.js:2-'])
    assert.throws(()=>contextText(['--lines',spec]));
  assert.throws(()=>contextText(['--lines','tools/weekly.js:1-48','tools/weekly.js:49']));
});

test('combined lookups keep guides and checks and restrict excerpts to the requested topic',()=>{
  const args=['arbitrations','sharing','--brief','ui','site'];
  const ranges=['tools/arbitrations.js:1-2','tools/arbitration-schedule.js:1'];
  const result=contextText([...args,'--lines',...ranges]);
  assert(result.startsWith(contextText(['--lines',...ranges])+'\n'));
  for(const hint of ['--tool arbitrations','Unknown grades','RTL','npm run production'])assert(result.includes(hint));
  assert(!result.includes('templates/arbitrations.html\nscripts/browser/arbitrations.mjs'));
  const lookup=contextText(['accounts','--brief','site','--index','merge']);
  assert(lookup.startsWith(contextText(['accounts','--index','merge'])+'\n'));
  assert(lookup.includes('revision checks')&&lookup.includes('npm run production'));
  for(const tail of [['--index'],['--lines'],['--lines','tools/weekly.js:1'],['--lines','../AGENTS.md:1'],
    ['--lines','tools/arbitrations.js:1-49'],['--lines','tools/arbitrations.js:1','--find','word']])
    assert.throws(()=>contextText([...args,...tail]));
});

test('compact output includes skipped tests, warnings, measured coverage and failure locations',()=>{
  const raw=['# pass 12','# fail 0','# skipped 2','ℹ pass 3','ℹ fail 0','::warning::missing fixture',
    'source 393x900 · 17 tools passed',
    JSON.stringify({mode:'source',target:'all',toolCount:17,viewports:[393],elapsedMs:485,passed:true})].join('\n');
  const brief=summarize(raw,0);
  for(const hint of ['pass 15','skipped 2','missing fixture','17','393','485ms'])assert(brief.includes(hint),hint);
  assert(!brief.includes('fail 0'));
  assert.match(summarize('Public counter unavailable. Keeping previous snapshot.',0),/1 diagnostic\nPublic counter unavailable/);
  assert.equal(summarize('ok 1 - retries a failed save\n# pass 1\n# skipped 1',0),'Exit 0 · pass 1 · skipped 1');
  const fail=summarize('warning: repeated\n'.repeat(12)+'Error: first failure\n'+
    'at runner.mjs:1\n'.repeat(20)+'Trace: test-results/example.zip\n'+'more details\n'.repeat(100),7);
  assert.match(fail,/FAILED \(exit 7\)/);
  assert(fail.includes('first failure')&&fail.includes('example.zip'));
  const stage=summarize('warning: repeated\n'.repeat(12)+'warning: other\n'+
    'dist 1440px · riven · missing panel\ndist 393px · riven · missing panel\nat riven (scripts/browser/riven.mjs:12:3)\n'+
    'Trace: test-results/trace.zip\n'+'later checks passed\n'.repeat(20),1);
  for(const hint of ['other','1440/393px · riven','riven.mjs:12','trace.zip'])assert(stage.includes(hint),hint);
  assert(!stage.includes('later checks'));
});

test('parallel reports keep the complete npm targets and forward only a fixed browser flag',()=>{
  for(const name of ['test','production']){
    const target=name==='test'?['test']:['run','production'];
    for(const flag of [[],['--parallel']]){
      const args=[...target,...(flag.length?['--','--parallel']:[])];
      assert.deepEqual(commands([name,...flag],'linux'),[['npm',...args]]);
      assert.deepEqual(commands([name,...flag],'win32'),[['cmd.exe','/d','/c','npm.cmd '+args.join(' ')]]);
    }
    for(const args of [['--parallel','--tool','coin'],['--parallel & extra'],['--shard','393']])
      assert.throws(()=>commands([name,...args],'win32'));
  }
  assert.throws(()=>commands(['check','--parallel']));
});

test('the local runner keeps raw output, literal arguments and the real exit code',t=>{
  const dir=mkdtempSync(join(tmpdir(),'unified-test-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  writeFileSync(join(dir,'demo file.mjs'),
    "console.log('line '.repeat(5000));console.log(process.argv[2]);console.error('Error: example');process.exitCode=7");
  const failed=cli('report.mjs',['demo file.mjs','a b & c'],dir);
  assert.equal(failed.status,7,failed.stderr);
  assert(failed.stdout.includes('Error: example')&&failed.stdout.length<1100);
  const locate=result=>join(dir,result.stdout.split(/\r?\n/)[0]);
  const full=readFileSync(locate(failed),'utf8');
  assert(full.includes('a b & c')&&full.includes('Error: example')&&full.length>25000);
  writeFileSync(join(dir,'pass.mjs'),"console.log('OK')");
  const passed=cli('report.mjs',['pass.mjs'],dir);
  assert.equal(passed.status,0,passed.stderr);
  assert.notEqual(locate(passed),locate(failed));
  assert.match(readFileSync(locate(passed),'utf8'),/^OK/);
  const id=result=>result.stdout.match(/check-(\w{6})/)[1];
  const mixed=cli('report.mjs',['--status',id(passed),'check-'+id(failed)],dir);
  assert.equal(mixed.status,7);
  for(const hint of [id(passed),id(failed),'Exit 0','exit 7','Error: example'])assert(mixed.stdout.includes(hint),hint);
  assert.notEqual(cli('report.mjs',['test','unexpected'],dir).status,0);
  assert.notEqual(cli('report.mjs',['--test'],dir).status,0);
  assert.equal(readdirSync(join(dir,'test-results')).length,2);
});

test('status rechecks partial logs without executing commands or inferring success',t=>{
  const dir=mkdtempSync(join(tmpdir(),'unified-status-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const open=mkdtempSync(join(dir,'check-')),key=open.slice(-6);
  writeFileSync(join(open,'output.log'),'# pass 7\nsource 393x900 · 18 tools passed\nstarting 4K\n');
  const partial=checkStatus([key],dir);
  assert.equal(partial.code,2);
  assert.match(partial.text,/No exit recorded · pass 7 · 1 browser size\nstarting 4K/);
  const failed=mkdtempSync(join(dir,'check-'));
  writeFileSync(join(failed,'output.log'),'warning: sample');
  writeFileSync(join(failed,'result.json'),'{"status":7}');
  assert.equal(checkStatus([key,failed.slice(-6)],dir).code,7);
  writeFileSync(join(open,'result.json'),'{}');
  assert.equal(checkStatus([key],dir).code,1);
  writeFileSync(join(open,'result.json'),'{"status":0}');
  assert.equal(checkStatus([key],dir).code,0);
  for(const args of [[],['../bad'],['demo.mjs']])assert.match(checkStatus(args,dir).text,/Usage:/);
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

test('CI reads fresh job lists concurrently and ignores order-only changes',async()=>{
  const running={status:'in_progress',conclusion:null};
  const skipped={status:'completed',conclusion:'skipped'};
  const others=['Portau multiplayer','Coin animation browser checks','Extra checks']
    .map((name,i)=>({...push,name,id:58+i}));
  let done=false,reverse=false,active=0,peak=0,reads=0;
  async function get(path){
    const state=done?good:running;
    if(path.startsWith('runs?')){
      const runs=[{...push,...state},...others];
      return {workflow_runs:reverse?runs.reverse():runs,total_count:runs.length};
    }
    reads++;
    peak=Math.max(peak,++active);
    await new Promise(resolve=>setImmediate(resolve));
    active--;
    const jobs=path.includes('/57/')?[{id:1,name:'build',...state},
      {id:2,name:'deploy-root',...skipped},{id:3,name:'publish',...skipped}]:[{id:4,name:'other',...good}];
    return {jobs:reverse?jobs.reverse():jobs,total_count:jobs.length};
  }
  const first=await checkPush(sha,'main',null,get);
  assert.equal(first.code,2);
  assert.equal(peak,3);
  reverse=true;
  assert.equal((await checkPush(sha,'main',first.key,get)).text,'Pending, unchanged');
  done=true;
  const final=await checkPush(sha,'main',first.key,get);
  assert.equal(final.code,0);
  assert.match(final.text,/skipped deploy-root, publish/);
  assert.equal(reads,12);
});

test('CI names failing steps compactly and rejects partial job lists',async()=>{
  const step=name=>({name,conclusion:'failure'});
  const result=await checkPush(sha,'main',null,fixture([
    {id:12,name:'browser',status:'completed',conclusion:'failure',steps:[
      {...good,name:'checkout'},step('Run\n browser'),{name:'cleanup',conclusion:'skipped'},
      step('x'.repeat(1000)),step('third')]}
  ]));
  assert.equal(result.code,1);
  assert.match(result.text,/browser failure #12 \(Run browser, x{96}, \+1 more\)/);
  assert.doesNotMatch(result.text,/checkout|cleanup|third/);
  await assert.rejects(checkPush(sha,'main',null,path=>path.startsWith('runs?')?
    fixture([])(path):{jobs:[],total_count:1}),/Incomplete GitHub jobs/);
});

test('CI --wait rechecks the exact push until success and stops on failure or API errors',async()=>{
  const waits=[];
  const delay=async ms=>{waits.push(ms)};
  const running={status:'in_progress',conclusion:null};
  const get=path=>{
    const state=waits.length<2?running:good;
    return fixture([{name:'build',...state}],{...push,...state})(path);
  };
  const done=await checkPush(sha,'main','--wait',get,delay);
  assert.equal(done.code,0);
  assert.match(done.text,/success · 1 passed/);
  assert.deepEqual(waits,[60000,60000]);
  const failed=await checkPush(sha,'main','--wait',fixture([
    {name:'browser',id:13,status:'completed',conclusion:'failure'}],{...push,...running}),delay);
  assert.equal(failed.code,1);
  assert.match(failed.text,/browser failure #13/);
  await assert.rejects(checkPush(sha,'main','--wait',async()=>{throw Error('GitHub HTTP 403')},delay),/403/);
  assert.equal(waits.length,2);
});

test('CI --wait stops after ten waits with full pending evidence for missing jobs',async()=>{
  let waits=0;
  const missing=fixture([]);
  const result=await checkPush(sha,'main','--wait',missing,async()=>{waits++});
  assert.equal(waits,10);
  assert.equal(result.code,2);
  assert.match(result.text,/no jobs reported/);
  assert.deepEqual(result,await checkPush(sha,'main',null,missing));
});
