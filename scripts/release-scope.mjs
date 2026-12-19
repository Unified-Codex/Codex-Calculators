// Only list inputs that cannot change the public app, Workers or catalogs.
// Unknown paths and unavailable history must keep the full release checks.
import {execFileSync} from 'node:child_process';
import {appendFileSync,existsSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const development=new Set([
  '.editorconfig','.gitignore','.github/dependabot.yml',
  'accounts/.gitignore','push/.gitignore',
  '.github/workflows/verify-translations.yml','.github/workflows/coin-browsers.yml','.github/workflows/portau.yml',
  '.github/workflows/accounts.yml','.github/workflows/migration.yml','.github/actions/setup-chromium/action.yml',
  'scripts/context.mjs','scripts/owners.mjs','scripts/release-scope.mjs','scripts/check-release-scope.mjs',
  'scripts/dev.mjs','scripts/check-dev.mjs',
  'scripts/report.mjs','scripts/ci-summary.mjs','scripts/check-workflow.mjs',
  'scripts/audit-alerts.mjs','scripts/audit-rollback.mjs','scripts/audit-startup.mjs','scripts/audit-account-startup.mjs',
  'scripts/verify-arbitrations.mjs','scripts/test_catalogs.py'
]);
const testFiles=new Set([
  'scripts/portau-fixture.mjs',
  'scripts/browser.mjs','scripts/browser-dual.mjs','scripts/browser-catalog-rollout.mjs',
  'accounts/browser.mjs','accounts/fixture.mjs','accounts/test.mjs',
  'feedback/test.mjs','push/test.mjs','push/runtime-test.mjs','push/runtime-fixture.mjs','push/runtime-check.mjs',
  'portau-server/runtime-test.mjs','hosting/browser-redirect.mjs','hosting/browser-www.mjs',
  'hosting/check-icons.mjs','hosting/check-live.mjs','hosting/check.mjs','hosting/check-redirect.mjs'
]);
export const isTest=file=>!development.has(file)&&(testFiles.has(file)||
  /^scripts\/(browser\/[\w-]+|check(?:-[\w-]+)?)\.mjs$/.test(file));
export function isDevelopment(file){
  return development.has(file)||isTest(file)||/(^|\/)(AGENTS|README)\.md$/.test(file)||
    /^docs\/.+\.md$/.test(file);
}

export function selectScope({event,ref,base,catalog},git){
  if(catalog||!['push','pull_request','schedule'].includes(event))return {scope:'full'};
  // Explicit benchmark pushes exercise the same checks as a site candidate.
  // Main evaluates its own diff, so merging a test-only change stays lightweight.
  if(event==='push'&&ref?.startsWith('refs/heads/codex/benchmark/'))return {scope:'full'};
  try{
    const scheduled=event==='schedule';
    if(scheduled)base='refs/remotes/origin/hosting/unified-tools';
    else if(event==='push'&&ref!=='refs/heads/main'){
      // Includes earlier changes on the candidate even on its first push.
      base=git('merge-base','refs/remotes/origin/main','HEAD').trim();
    }
    // PR checkout is the merge result. Compare it to the event's pinned base.
    if(!scheduled&&(!/^[0-9a-f]{40}$/.test(base)||/^0+$/.test(base)))return {scope:'full'};
    const names=git('diff','--no-renames','--name-only','-z',base,'HEAD','--');
    const files=names.split('\0').filter(Boolean);
    if(!files.every(isDevelopment))return {scope:'full'};
    return {scope:scheduled?'probe':'development',files};
  }catch{return {scope:'full',missingHistory:true}}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const {GITHUB_EVENT_NAME:event,GITHUB_REF:ref,BASE_SHA:base,CATALOG_SHA:catalog,GITHUB_OUTPUT}=process.env;
  const git=(...args)=>execFileSync('git',args,{encoding:'utf8',stdio:['ignore','pipe','pipe']});
  const {scope,files=[],missingHistory}=selectScope({event,ref,base,catalog},git);
  if(missingHistory)console.warn('Cannot compare both revisions. Running the full release checks.');
  console.log('Release scope: '+scope);
  if(scope==='development'){
    for(const file of files)if(file.endsWith('.mjs')&&existsSync(file))
      execFileSync(process.execPath,['--check',file],{stdio:'inherit'});
  }
  if(GITHUB_OUTPUT)appendFileSync(GITHUB_OUTPUT,
    'scope='+scope+'\nunit_tests='+files.some(isTest)+'\ncatalog_tests='+files.includes('scripts/test_catalogs.py')+'\n');
}
