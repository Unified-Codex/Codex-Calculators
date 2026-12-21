// The failed deployment retry and catalog-only releases can share a version
// with the site that is already live. Compare bytes from the tested build.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {toolQuery,toolPage} from './search-routes.mjs';

const common=['version.js','index.html','sw.js'];
// Prove the Worker actually serves the localized files, including RTL and
// Chinese variants. The build checks every pair before producing hashes.
const samples=new Map([['riven','ar'],['dashboard','en'],['drops','zh-Hant']]
  .map(([id,lang])=>[toolQuery(id,lang),toolPage(id,lang)]));
const targets={
  root:{
    base:'https://unified-tools.com/',dir:'dist',
    files:[...common,'offline-shell.txt','sitemap.xml',...samples.keys(),'data/riven-stats-and-weapons.js','data/drops.json','data/loadouts.json']
  },
  redirect:{
    base:'https://unified-codex.github.io/Codex-Calculators/',dir:'redirect-dist',
    files:[...common,'move.html','stop-alerts.html','css/legacy-alerts.css','js/legacy-alerts.js']
  }
};
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
// The account Worker deploys separately. Check the browser's new request
// contract before promoting a shell that depends on it. No cookie or login.
export async function verifyAccountPreflight(request=fetch){
  const origin=new URL(targets.root.base).origin;
  const names=['content-type','x-codex','cache-control'];
  const {status,headers}=await request('https://codex-accounts.unified-codex.workers.dev/api/load',{
    method:'OPTIONS',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(15000),
    headers:{Origin:origin,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':names.join(', ')}
  });
  assert.equal(status,204);
  assert.equal(headers.get('access-control-allow-origin'),origin);
  assert.equal(headers.get('access-control-allow-credentials'),'true');
  assert.equal(headers.get('access-control-allow-methods'),'POST');
  const allowed=headers.get('access-control-allow-headers')?.toLowerCase().split(',').map(v=>v.trim());
  for(const name of names)assert(allowed?.includes(name),'Account Worker must allow '+name+' on /api/load');
}
export function manifest(target,read=readFileSync){
  const {dir,files}=targets[target];
  return Object.fromEntries(files.map(file=>[file,digest(read(dir+'/'+(samples.get(file)||file)))]));
}

export async function confirm(target,expected,attempt,request=fetch){
  const {base,files}=targets[target];
  const get=async file=>{
    const url=new URL(file==='index.html'?'./':file,base);
    if(!samples.has(file))url.searchParams.set('check',attempt);
    const response=await request(url,{redirect:'error',signal:AbortSignal.timeout(20000)});
    assert.equal(response.status,200,file+' HTTP '+response.status);
    if(samples.has(file)||file==='sitemap.xml'){
      assert.doesNotMatch(response.headers.get('x-robots-tag')||'',/noindex|none/i);
      assert.match(response.headers.get('content-type')||'',samples.has(file)?/^text\/html\b/i:/xml/i);
    }
    if(file==='offline-shell.txt'){
      assert.match(response.headers.get('content-type')||'',/^text\/plain\b/i,'Recovery copy must be plain text');
      assert.equal(response.headers.get('x-content-type-options'),'nosniff');
    }
    return Buffer.from(await response.arrayBuffer());
  };
  // Check small markers before downloading full catalogs during propagation.
  for(const file of files){
    assert.equal(digest(await get(file)),expected[file],file+' differs from verified build');
  }
  if(target==='root'){
    assert.equal(expected['offline-shell.txt'],expected['index.html'],'Recovery copy differs from the public shell');
    // Cloudflare can prepend its managed directives to this file.
    const robots=(await get('robots.txt')).toString('utf8').split(/\r?\n/);
    assert(robots.includes('Sitemap: '+base+'sitemap.xml'),'Missing sitemap in robots.txt');
    // Workers Builds takes its own snapshot after CI. Its counter may already
    // have advanced, but the primary and fallback must be the same valid total.
    const visits=await get('data/visits.json');
    assert(visits.equals(await get('data/site-summary.json')),'Visit snapshots differ');
    const {count,time}=JSON.parse(visits);
    assert(Number.isSafeInteger(count)&&count>0&&Number.isSafeInteger(time)&&time>0&&time<=Date.now()+300000,
      'Invalid visit snapshot');
  }
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const target=process.argv[2];
  if(target==='account'){
    await verifyAccountPreflight();
    console.log('Verified the signed-in load preflight for Unified Tools.');
    process.exit(0);
  }
  assert(Object.hasOwn(targets,target),'Expected root or redirect');
  if(process.argv[3]==='--manifest'){
    console.log(target+'='+JSON.stringify(manifest(target)));
  }else{
    const expected=JSON.parse(process.env.EXPECTED);
    assert(targets[target].files.every(file=>/^[0-9a-f]{64}$/.test(expected[file])),'Missing release hashes');
    const until=Date.now()+6*60000;
    for(let attempt=1;;attempt++){
      try{
        await confirm(target,expected,process.env.GITHUB_RUN_ID+'-'+attempt);
        console.log('Verified',targets[target].base,expected);
        break;
      }catch(error){
        if(Date.now()>=until)throw error;
        console.log('Waiting for',target,error.message.slice(0,130));
        await wait(10000);
      }
    }
  }
}
