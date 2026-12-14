// Exact public-file checks on a verified release. No client identifiers or service logins.
import fs from "node:fs";
import assert from "node:assert/strict";
import {createHash} from 'node:crypto';
import {setTimeout as wait} from 'node:timers/promises';
const mode=process.argv[2];
assert(['pages','root'].includes(mode));
const root='https://unified-tools.com/',www='https://www.unified-tools.com/';
const base=mode==='root'?root:'https://unified-codex.github.io/Codex-Calculators/';
const hash=b=>createHash('sha256').update(b).digest('hex');
const read=async(path)=>{
  const r=await fetch(base+path,{redirect:'manual',signal:AbortSignal.timeout(20000)});
  assert.equal(r.status,200,path+' HTTP '+r.status);
  return Buffer.from(await r.arrayBuffer());
};
const checked=async file=>{
  let last;
  const expected=hash(fs.readFileSync('dist/'+(file.startsWith('?')?'index.html':file)));
  for(let i=0;i<3;i++){
    if(i)await wait(i*1700);
    try{
      const actual=hash(await read(file));
      assert.equal(actual,expected,'content difference for '+file);
      return;
    }catch(e){last=e}
  }
  throw last;
};
if(mode==='root'){
 for(const domain of [root,www]){
   const res=await fetch(domain.replace('https:','http:')+'?tool=weekly',{redirect:'manual',signal:AbortSignal.timeout(15000)});
   assert([301,302,307,308].includes(res.status),'HTTP to HTTPS '+res.status);
   assert.equal(res.headers.get('location'),domain+'?tool=weekly');
 }
 console.log('PASS both HTTP redirects to HTTPS including public query');
 const relay=await fetch(www+'?tool=weekly',{redirect:'manual'});
 assert.equal(relay.status,200);
 assert.match(await relay.text(),/location\.replace/);
}
const files=fs.readdirSync('dist',{recursive:true,withFileTypes:true}).filter(f=>f.isFile()&&f.name!=='_headers').map(f=>f.parentPath.slice(5)+(f.parentPath==='dist'?'':'/')+f.name);
assert(files.length>=131);
const checks=['?tool=weekly','?account=1',...files];
const errors=[];
for(let i=0;i<checks.length;i+=5)
 await Promise.all(checks.slice(i,i+5).map(f=>checked(f).catch(e=>{errors.push(f);console.error(f,e.message.slice(0,130))})));
for(const f of ['data/drops.json','data/loadouts.json'])
 console.log(base,f,'expected SHA256',hash(fs.readFileSync('dist/'+f)));
const visits=JSON.parse(await read('data/visits.json')),summary=JSON.parse(await read('data/site-summary.json'));
assert.deepEqual(visits,summary);
assert(Number.isSafeInteger(visits.count)&&visits.count>0);
assert.equal(errors.length,0,'files with differences '+errors.join(','));
console.log('PASS',base,checks.length,'resources including both catalogs match the approved release. Both aggregate snapshots agree.');
