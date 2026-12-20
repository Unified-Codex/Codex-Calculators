import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync,mkdtempSync,renameSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {isDevelopment,isTest,selectScope} from './release-scope.mjs';
import {commands} from './report.mjs';

const main={event:'push',ref:'refs/heads/main',base:'a'.repeat(40)};
const diff=(input,files)=>selectScope(input,()=>files.join('\0')+'\0').scope;

test('only known development paths bypass a release',()=>{
  const dev=['AGENTS.md','tools/AGENTS.md','README.md','docs/migration/RUNBOOK.md',
    '.editorconfig','.github/workflows/verify-translations.yml','.github/workflows/portau.yml',
    '.github/workflows/accounts.yml','.github/workflows/migration.yml','.github/actions/setup-chromium/action.yml',
    '.github/workflows/coin-browsers.yml','scripts/release-scope.mjs',
    'scripts/context.mjs','scripts/owners.mjs','scripts/browser/drops.mjs',
    'scripts/dev.mjs','scripts/check-dev.mjs','scripts/audit-account-startup.mjs',
    'scripts/check-release-scope.mjs','scripts/test_catalogs.py','accounts/test.mjs','hosting/check-redirect.mjs'];
  assert.equal(diff(main,dev),'development');
  assert.deepEqual(dev.filter(isTest),['scripts/browser/drops.mjs','accounts/test.mjs','hosting/check-redirect.mjs']);
  for(const file of ['tools.json','templates/home.html','i18n/interface.json','tools/riven.js',
    'accounts/privacy.md','accounts/terms.md','accounts/routes.mjs','hosting/www.mjs',
    'push/worker.mjs','data/drops.json','scripts/build.mjs','scripts/production.mjs',
    'scripts/locales.mjs','scripts/check-refresh.sh','scripts/visit-snapshot.mjs',
    '.github/workflows/refresh-drop-database.yml','package-lock.json','version.js',
    'unknown-file','scripts/context.mjs.bak','README.md\napp.js']){
    assert.equal(isDevelopment(file),false,file);
    assert.equal(diff(main,[...dev,file]),'full',file);
  }
  const many=Array.from({length:400},(_,i)=>'docs/'+i+'.md');
  assert.equal(diff(main,[...many,'js/offline.js']),'full');
});

test('development context points to lightweight checks and development files only',()=>{
  const context=execFileSync(process.execPath,['scripts/context.mjs','development'],{encoding:'utf8'});
  const lines=context.trim().split(/\r?\n/);
  assert.equal(lines.pop(),'node scripts/report.mjs development');
  assert.deepEqual(commands(['development']),[
    [process.execPath,'--test','scripts/check-release-scope.mjs','scripts/check-browser-plan.mjs','scripts/check-dev.mjs','scripts/check-workflow.mjs'],
    [process.execPath,'scripts/context.mjs','--check']
  ]);
  assert.equal(lines.pop(),'Sections context reports scope');
  assert(lines.includes('scripts/dev.mjs'));
  assert(lines.includes('scripts/release-scope.mjs'));
  assert(lines.every(isDevelopment));
});

test('reporting helpers never exempt a mixed release or another script',()=>{
  for(const file of ['scripts/report.mjs','scripts/ci-summary.mjs','scripts/check-workflow.mjs','docs/DEVELOPMENT.md']){
    assert.equal(diff(main,[file]),'development',file);
    assert.equal(isTest(file),false);
    for(const source of ['tools/weekly.js','accounts/worker.mjs','scripts/catalog.mjs'])
      assert.equal(diff(main,[file,source]),'full');
  }
  assert.equal(diff(main,['scripts/report-copy.mjs']),'full');
});

test('benchmark branch runs everything while the same test-only diff on main stays lightweight',()=>{
  const files=['AGENTS.md','scripts/browser.mjs','accounts/browser.mjs','scripts/browser/plan.mjs',
    'scripts/check-browser-plan.mjs','.github/workflows/accounts.yml','.github/workflows/migration.yml',
    '.github/actions/setup-chromium/action.yml','.github/workflows/verify-translations.yml'];
  assert.equal(diff({...main,ref:'refs/heads/codex/benchmark/browser'},files),'full');
  assert.equal(diff(main,files),'development');
  assert.equal(diff({event:'schedule'},files),'probe');
  assert.equal(diff(main,[...files,'js/preferences.js']),'full');
});

test('manual releases, catalog callers and unknown comparisons keep the full checks',()=>{
  for(const input of [{event:'workflow_dispatch'},{event:'workflow_call'},
    {event:'schedule',catalog:'b'.repeat(40)},{event:'push',catalog:'b'.repeat(40)},
    {...main,base:'0'.repeat(40)},{event:'pull_request'},{}]){
    assert.equal(diff(input,['AGENTS.md']),'full');
  }
  assert.equal(selectScope(main,()=>{throw Error('missing commit')}).scope,'full');
});

test('scheduled checks compare against hosting and probe both live bundles for development drift',()=>{
  const calls=[];
  const result=selectScope({event:'schedule'},(...args)=>{
    calls.push(args);
    return 'scripts/owners.mjs\0';
  });
  assert.equal(result.scope,'probe');
  assert.deepEqual(calls,[['diff','--no-renames','--name-only','-z','refs/remotes/origin/hosting/unified-tools','HEAD','--']]);
  assert.equal(diff({event:'schedule'},[]),'probe');
  assert.equal(diff({event:'schedule'},['AGENTS.md','css/themes.css']),'full');
});

test('a first push, follow-up and PR use the whole candidate, including both sides of renames',t=>{
  const cwd=mkdtempSync(join(tmpdir(),'unified-checks-'));
  t.after(()=>rmSync(cwd,{recursive:true,force:true}));
  const git=(...args)=>execFileSync('git',args,{cwd,encoding:'utf8'});
  const commit=()=>{
    git('add','-A');
    git('-c','user.name=Test','-c','user.email=test@example.invalid','-c','commit.gpgsign=false','commit','-qm','fixture');
    return git('rev-parse','HEAD').trim();
  };
  git('init','-q');
  git('config','core.autocrlf','false');
  writeFileSync(join(cwd,'app.js'),'original\n');
  const base=commit();
  git('update-ref','refs/remotes/origin/main',base);
  writeFileSync(join(cwd,'AGENTS.md'),'guide\n');
  commit();
  const candidate={event:'push',ref:'refs/heads/codex/example',base:'0'.repeat(40)};
  const pr={event:'pull_request',base};
  for(const input of [candidate,pr,{...main,base}])assert.equal(selectScope(input,git).scope,'development');
  mkdirSync(join(cwd,'docs'));
  renameSync(join(cwd,'app.js'),join(cwd,'docs','example.md'));
  const mixed=commit();
  writeFileSync(join(cwd,'README.md'),'another docs-only commit\n');
  commit();
  for(const input of [{...candidate,base:mixed},pr,{...main,base}])assert.equal(selectScope(input,git).scope,'full');
  assert.equal(selectScope({...main,base:mixed},git).scope,'development');
});
