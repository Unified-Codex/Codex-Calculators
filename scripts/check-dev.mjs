import assert from 'node:assert/strict';
import {existsSync,mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {request} from 'node:http';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {setTimeout as delay} from 'node:timers/promises';
import {isSource,serve} from './dev.mjs';

test('the watcher ignores its own outputs and picks up nested source edits',()=>{
  for(const file of ['tools.json','templates/icons/relic.html','tools/riven/grades.js','js/launch.js',
    'accounts/account.mjs','data/drops.json','css/dialogs.css','scripts/build.mjs','assets/icons/coin.webp'])
    assert(isSource(file),file);
  for(const file of ['dist/index.html','index.html','privacy.html','terms.html','sw.js','build-assets.json',
    'js/registry.js','js/generated-home.js','css/generated-riven.css','css/bundle.css','i18n/generated-es.js',
    'data/bounty-rewards.js','accounts/public/index.html','node_modules/a/index.js','.git/config'])
    assert(!isSource(file),file);
});

test('the local server publishes only complete public builds and recovers from a failed edit',{timeout:15000},async t=>{
  const root=mkdtempSync(join(tmpdir(),'unified-dev-'));
  let close;
  t.after(()=>{close?.();rmSync(root,{recursive:true,force:true})});
  for(const dir of ['scripts','templates','tools'])mkdirSync(join(root,dir));
  const write=(file,body)=>writeFileSync(join(root,file),body);
  write('templates/title.html','First');
  write('tools/portau-link.js','');
  write('portau-link.html','<html><head></head></html>');
  write('scripts/build.mjs',`
    import {readFileSync,writeFileSync} from 'node:fs';
    const title=readFileSync('templates/title.html','utf8');
    writeFileSync('index.html','<html><head></head><body>'+title+'</body></html>');
    if(title==='Broken'){writeFileSync('failed','');process.exit(1)}
    writeFileSync('build-assets.json',JSON.stringify({assets:['index.html']}));
  `);
  const server=await serve({root,port:0});
  close=server.close;
  const {url}=server;
  assert.equal(new URL(url).hostname,'127.0.0.1');
  const read=async()=>await (await fetch(url+'?tool=home')).text();
  const first=await read();
  assert.match(first,/First/);
  assert.match(first,/data-dev-server/);
  assert.match(first,/__dev\/reload\.js/);
  const head=await fetch(url,{method:'HEAD'});
  assert.equal(Number(head.headers.get('content-length')),Buffer.byteLength(first));
  assert.equal(await head.text(),'');
  assert.equal((await fetch(url,{method:'POST'})).status,405);
  for(const path of ['templates/title.html','scripts/build.mjs','build-assets.json','.git/config','sw.js','%2e%2e%2ftemplates/title.html'])
    assert.equal((await fetch(url+path)).status,404,path);
  const hostStatus=await new Promise((resolve,reject)=>request(url,{headers:{host:'untrusted.invalid'}},res=>{
    res.resume();resolve(res.statusCode);
  }).on('error',reject).end());
  assert.equal(hostStatus,403);
  const events=await fetch(url+'__dev/events',{signal:AbortSignal.timeout(9000)});
  const reader=events.body.pipeThrough(new TextDecoderStream()).getReader();
  const next=async()=>Number((await reader.read()).value.match(/data: (\d+)/)[1]);
  const before=await next();
  assert(first.includes('data-build="'+before+'"'));
  const failed=t.mock.method(console,'error',()=>{});
  write('templates/title.html','Broken');
  for(let n=0;n<150&&!existsSync(join(root,'failed'));n++)await delay(30);
  assert(existsSync(join(root,'failed')));
  assert.match(failed.mock.calls[0].arguments[0],/last good build/);
  assert.equal(await read(),first);
  write('templates/title.html','Fixed');
  assert.equal(await next(),before+1);
  assert.match(await read(),/Fixed/);
  await reader.cancel();
});
