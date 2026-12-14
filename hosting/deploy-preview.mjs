// Invoked by a dedicated staging build only. Never run on production or a pull request.
// A short-lived random capability stays inside this process. Only its digest leaves
// for Wrangler. Authorization is never included in URLs, logs, or public assets.
import {execFileSync} from 'node:child_process';
import {createHash,randomBytes} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {setTimeout as pause} from 'node:timers/promises';
import assert from 'node:assert/strict';
import {preview} from './targets.mjs';
import {fingerprint} from './preview.mjs';
const run=(cmd,args)=>execFileSync(cmd,args,{stdio:'inherit'});
const sha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
assert.equal(process.env.WORKERS_CI_BRANCH,'staging/unified-tools');
assert.equal(process.env.WORKERS_CI_COMMIT_SHA,sha);
for(const args of [['scripts/build.mjs'],['scripts/production.mjs','--preview'],['hosting/check.mjs','--dist']])run('node',args);
const key='Bearer '+randomBytes(32).toString('base64url'),digest=await fingerprint(key);
const expires=Date.now()+9*60*1000;
run('npx',['--yes','wrangler@4.173.1','deploy','--config','hosting/preview.jsonc','--var','DIGEST:'+digest,'--var','UNTIL:'+expires]);
const read=async(path,allowed)=>fetch(preview+path,{redirect:'error',signal:AbortSignal.timeout(15000),
  headers:allowed?{Authorization:key}:{}});
for(let attempt=0;attempt<25;attempt++){
  const active=await read('/version.js',true).then(r=>r.ok).catch(()=>false);
  if(active)break;
  await pause(3000);
}
for(const path of ['/','/sw.js','/move.html','/manifest.json','/index.html','/data/drops.json']){
  const denied=await read(path,false);
  assert.equal(denied.status,404);
  assert(denied.headers.get('x-robots-tag')?.includes('noindex'));
}
const hash=data=>createHash('sha256').update(data).digest('hex');
const files=readdirSync('dist',{recursive:true,withFileTypes:true}).filter(f=>f.isFile()).map(f=>join(f.parentPath,f.name).slice(5));
const checks=['?tool=weekly',...files];
for(let i=0;i<checks.length;i+=5)await Promise.all(checks.slice(i,i+5).map(async file=>{
  const local=readFileSync(join('dist',file.startsWith('?')?'index.html':file));
  const response=await read('/'+file,true);
  assert.equal(response.status,200,file);
  assert.match(response.headers.get('x-robots-tag'),/noindex/);
  assert.match(response.headers.get('content-security-policy'),/connect-src 'self'/);
  assert.equal(hash(Buffer.from(await response.arrayBuffer())),hash(local),file);
}));
console.log('Verified protected preview at',sha,checks.length,'resources. Unauthorized checks blocked. Access expires',new Date(expires).toISOString());
