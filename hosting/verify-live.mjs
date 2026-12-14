// The failed deployment retry and catalog-only releases can share a version
// with the site that is already live. Compare bytes from the tested build.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const common=['version.js','index.html','sw.js'];
const targets={
  root:{
    base:'https://unified-tools.com/',dir:'dist',
    files:[...common,'data/riven-stats-and-weapons.js','data/drops.json','data/loadouts.json']
  },
  redirect:{
    base:'https://unified-codex.github.io/Codex-Calculators/',dir:'redirect-dist',
    files:[...common,'move.html','stop-alerts.html','css/legacy-alerts.css','js/legacy-alerts.js']
  }
};
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
export function manifest(target,read=readFileSync){
  const {dir,files}=targets[target];
  return Object.fromEntries(files.map(file=>[file,digest(read(dir+'/'+file))]));
}

export async function confirm(target,expected,attempt,request=fetch){
  const {base,files}=targets[target];
  const get=async file=>{
    const url=new URL(file==='index.html'?'./':file,base);
    url.searchParams.set('check',attempt);
    const response=await request(url,{redirect:'error',signal:AbortSignal.timeout(20000)});
    assert.equal(response.status,200,file+' HTTP '+response.status);
    return Buffer.from(await response.arrayBuffer());
  };
  // Check small markers before downloading full catalogs during propagation.
  for(const file of files){
    assert.equal(digest(await get(file)),expected[file],file+' differs from verified build');
  }
  if(target==='root'){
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
