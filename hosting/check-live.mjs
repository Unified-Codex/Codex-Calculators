import {test} from 'node:test';
import assert from 'node:assert/strict';
import {confirm,manifest,verifyAccountPreflight} from './verify-live.mjs';
import {handle} from '../accounts/routes.mjs';
import site from './site.mjs';

test('root forwards only public shell validators and returns the asset response',async()=>{
  const root='https://unified-tools.com/';
  const modified='Mon, 14 Dec 2026 12:00:00 GMT';
  const etag='"current"';
  async function get(method,validators={}){
    const request=new Request(root+'?account=1&code=private',{method,headers:{
      authorization:'Bearer private',cookie:'session=private',origin:'https://example.org',
      'x-test':'private',...validators
    }});
    return site.fetch(request,{ASSETS:{async fetch(asset){
      assert.equal(asset.url,root+'index.html');
      assert.equal(asset.method,method);
      assert.deepEqual(Object.fromEntries(asset.headers),validators);
      const fresh=asset.headers.get('if-none-match')===etag;
      return new Response(fresh||method==='HEAD'?null:'current shell',{
        status:fresh?304:200,headers:{etag,'last-modified':modified}
      });
    }}});
  }
  const first=await get('GET');
  assert.equal(first.status,200);
  assert.equal(await first.text(),'current shell');
  const validators={'if-none-match':first.headers.get('etag'),'if-modified-since':first.headers.get('last-modified')};
  for(const method of ['GET','HEAD']){
    const fresh=await get(method,validators);
    assert.equal(fresh.status,304);
    assert.equal(fresh.headers.get('etag'),etag);
    assert.equal(fresh.body,null);
  }
  const stale=await get('GET',{'if-none-match':'"previous"'});
  assert.equal(stale.status,200);
  assert.equal(await stale.text(),'current shell');
});

test('only promote after the account Worker accepts the non-storable load request',async()=>{
  await verifyAccountPreflight((url,options)=>{
    assert.equal(options.credentials,'omit');
    assert.equal(options.method,'OPTIONS');
    assert.equal(options.redirect,'error');
    assert.equal(options.body,undefined);
    const req=new Request(url,options);
    assert(!req.headers.has('cookie')&&!req.headers.has('authorization'));
    return handle(req,{ORIGIN:new URL(url).origin});
  });
  for(const change of [{'Access-Control-Allow-Headers':'Content-Type, X-Codex'},{'Access-Control-Allow-Origin':'*'}]){
    await assert.rejects(verifyAccountPreflight(async(url,options)=>{
      const res=await handle(new Request(url,options),{ORIGIN:new URL(url).origin});
      for(const [key,value] of Object.entries(change))res.headers.set(key,value);
      return res;
    }));
  }
});

function fixture(target,changes={},type='text/plain'){
  const root=target==='root';
  const base=root?'https://unified-tools.com/':'https://unified-codex.github.io/Codex-Calculators/';
  const dir=root?'dist/':'redirect-dist/';
  const expected=manifest(target,path=>{
    assert(path.startsWith(dir));
    return path.endsWith('/offline-shell.txt')?'index.html':path.slice(dir.length);
  });
  const requests=[];
  async function get(url,options){
    assert(url.href.startsWith(base));
    assert.equal(options.redirect,'error');
    assert.equal(url.search,'?check=fixture');
    const file=url.href.slice(base.length).split('?')[0]||'index.html';
    requests.push(file);
    const total='{"count":12,"time":12345}\n';
    if(file==='offline-shell.txt')return new Response(changes[file]??'index.html',{
      headers:{'Content-Type':type,'X-Content-Type-Options':'nosniff'}
    });
    return new Response(changes[file]??(['data/site-summary.json','data/visits.json'].includes(file)?total:file));
  }
  return {requests,run:()=>confirm(target,expected,'fixture',get)};
}

test('root promotion needs both current catalogs even when version.js is unchanged',async()=>{
  await fixture('root').run();
  await assert.rejects(fixture('root',{},'text/html').run(),/must be plain text/);
  for(const file of ['index.html','offline-shell.txt','sw.js','data/drops.json','data/loadouts.json','data/riven-stats-and-weapons.js']){
    await assert.rejects(fixture('root',{[file]:'older bytes'}).run(),/differs from verified build/);
  }
  await assert.rejects(fixture('root',{'data/site-summary.json':'{}'}).run(),/snapshots differ/);
});

test('Pages serves the redirect and alert cleanup without a visit snapshot or calculator catalogs',async()=>{
  const pages=fixture('redirect');
  await pages.run();
  assert(!pages.requests.some(name=>name.startsWith('data/')));
  for(const file of ['index.html','sw.js','move.html','stop-alerts.html','js/legacy-alerts.js']){
    assert(pages.requests.includes(file));
    await assert.rejects(fixture('redirect',{[file]:'old app'}).run(),/differs from verified build/);
  }
});
