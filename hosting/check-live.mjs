import {test} from 'node:test';
import assert from 'node:assert/strict';
import {confirm,manifest,verifyAccountPreflight} from './verify-live.mjs';
import {handle} from '../accounts/routes.mjs';
import site from './site.mjs';
import {searchPage} from './search-routes.mjs';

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

test('public HTML can revalidate by deployment date when the edge omits ETag',async()=>{
  const stamp='2025-01-02T03:04:05.678Z',modified='Thu, 02 Jan 2025 03:04:05 GMT';
  const tag='10.6.3-'+'a'.repeat(24),etag='W/"ut-'+tag+'"';
  const since={'If-Modified-Since':modified};
  async function load(headers={},method='GET',timestamp=stamp){
    const request=new Request('https://unified-tools.com/?account=1&code=discard',{
      method,headers:{Cookie:'private',Authorization:'private',...headers}
    });
    return site.fetch(request,{CF_VERSION_METADATA:timestamp===null?undefined:{timestamp},ASSETS:{fetch(asset){
      assert.equal(asset.url,'https://unified-tools.com/index.html');
      assert.equal(asset.method,method);
      assert(!asset.headers.has('cookie')&&!asset.headers.has('authorization'));
      if(asset.headers.has('if-modified-since'))return new Response(null,{status:304});
      assert.deepEqual([...asset.headers],[]);
      return new Response(method==='HEAD'?null:'page',{headers:{
        'X-Unified-Shell':tag,'Content-Length':'4','Content-Type':'text/html'
      }});
    }}});
  }
  const first=await load();
  assert.equal(first.status,200);
  assert.equal(await first.text(),'page');
  assert.equal(first.headers.get('Last-Modified'),modified);
  assert.equal(first.headers.get('Cache-Control'),'no-cache');
  for(const method of ['GET','HEAD']){
    for(const headers of [since,{...since,'If-None-Match':etag},{'If-None-Match':etag,'If-Modified-Since':'bad'},{'If-None-Match':'*'}]){
      const fresh=await load(headers,method);
      assert.equal(fresh.status,304);
      assert.equal(fresh.body,null);
      assert.equal(fresh.headers.get('Content-Length'),null);
      assert.equal(fresh.headers.get('Last-Modified'),modified);
      assert.equal(fresh.headers.get('ETag'),etag);
    }
    for(const headers of [{...since,'If-None-Match':'"older"'},{'If-Modified-Since':'bad'}])
      assert.equal((await load(headers,method)).status,200);
    for(const time of ['2025-01-02T03:04:04Z','2025-01-02T03:04:06Z',null,'invalid','2999-01-01T00:00:00Z']){
      const changed=await load(since,method,time);
      assert.equal(changed.status,200);
      assert.notEqual(changed.headers.get('Last-Modified'),modified);
    }
  }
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
    const tool=root&&searchPage(url.search);
    if(!tool)assert.equal(url.search,'?check=fixture');
    const file=tool||url.href.slice(base.length).split('?')[0]||'index.html';
    requests.push(file);
    const total='{"count":12,"time":12345}\n';
    if(file==='robots.txt')return new Response(changes[file]??'# Managed policy\nSitemap: '+base+'sitemap.xml\n');
    if(file==='offline-shell.txt')return new Response(changes[file]??'index.html',{
      headers:{'Content-Type':type,'X-Content-Type-Options':'nosniff'}
    });
    if(tool||file==='sitemap.xml')return new Response(changes[file]??file,{
      headers:{'Content-Type':tool?'text/html':'application/xml','X-Robots-Tag':changes.robots||''}
    });
    return new Response(changes[file]??(['data/site-summary.json','data/visits.json'].includes(file)?total:file));
  }
  return {requests,run:()=>confirm(target,expected,'fixture',get)};
}

test('root promotion needs both current catalogs even when version.js is unchanged',async()=>{
  await fixture('root').run();
  await assert.rejects(fixture('root',{},'text/html').run(),/must be plain text/);
  await assert.rejects(fixture('root',{robots:'noindex'}).run(),/noindex/);
  await assert.rejects(fixture('root',{'robots.txt':'# Managed policy'}).run(),/Missing sitemap/);
  for(const file of ['index.html','offline-shell.txt','sw.js','data/drops.json','data/loadouts.json','data/riven-stats-and-weapons.js',
    'sitemap.xml','_search/ar/riven.html','_search/en/dashboard.html','_search/zh-Hant/drops.html']){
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
