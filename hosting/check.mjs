import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {targetBytes,preview,site} from './targets.mjs';
import {social} from './social.mjs';
import guarded,{fingerprint} from './preview.mjs';
import root from './site.mjs';
import www,{publicDestination} from './www.mjs';
import {runInNewContext} from 'node:vm';

const read=name=>readFileSync(name,'utf8');
const request=(url,token,method='GET')=>new Request(url,{method,headers:token?{Authorization:token}:{}});
const auth='Bearer '+randomBytes(32).toString('base64url');
let calls=0;
const env={DIGEST:await fingerprint(auth),UNTIL:Date.now()+300000,ASSETS:{fetch(req){
  assert.equal(req.headers.has('authorization'),false);
  assert.equal(new URL(req.url).search,'');
  calls++;
  return new Response(new URL(req.url).pathname);
}}};
for(const [url,bearer,method,extra] of [
  [preview], [preview+'/index.html'], [preview+'/sw.js'], [preview+'/data/drops.json','Bearer no'],
  [preview,auth,'POST'], [preview,auth,'GET',{DIGEST:undefined}],
  [preview,auth,'GET',{UNTIL:Date.now()-100}], [preview,auth,'GET',{UNTIL:Date.now()+900000}],
  [site,auth], [preview+'.invalid',auth], [preview.replace('https:', 'http:'),auth]
]){
  const res=await guarded.fetch(request(url,bearer,method),{...env,...extra});
  assert.equal(res.status,404);
  assert.match(res.headers.get('X-Robots-Tag'),/noindex/);
}
assert.equal(calls,0);
for(const path of ['/?tool=weekly','/manifest.json','/sw.js','/privacy.html','/data/drops.json','/js/generated-launch.js']){
  const res=await guarded.fetch(request(preview+path,auth),env);
  assert.equal(res.status,200);
  assert.equal(await res.text(),path.startsWith('/?')?'/index.html':path);
  assert.match(res.headers.get('cache-control'),/no-store/);
  assert.match(res.headers.get('content-security-policy'),/connect-src 'self'/);
}
assert.equal(await (await root.fetch(request(site+'/?account=1'),env)).text(),'/index.html');
// Versioned frames reuse only the exact public document. Never forward a
// launch query, browser credentials or frame controls to the asset binding.
{
  const build='a'.repeat(24),tag='10.2.3-'+build,validator='W/"ut-'+tag+'"';
  const assets={ASSETS:{fetch(req){
    if(req.url===site+'/_search/en/coin.html'){
      assert.equal([...req.headers].length,0);
      return new Response('public tool',{headers:{'X-Robots-Tag':'noindex'}});
    }
    assert.equal(req.url,site+'/index.html');
    for(const key of req.headers.keys())assert(['if-none-match','if-modified-since'].includes(key));
    return new Response(req.method==='HEAD'?null:'public',{headers:{
      'Content-Type':'text/html','X-Unified-Shell':tag,'X-Content-Type-Options':'nosniff','Content-Length':'6'
    }});
  }}};
  const fetchPage=(path,headers={},method='GET')=>root.fetch(new Request(site+path,{method,
    headers:{Authorization:auth,Cookie:'private=discard',...headers}}),assets);
  for(const path of ['/','/index.html','/?account=1','/?guest=1']){
    const res=await fetchPage(path);
    assert.equal(await res.text(),'public');
    assert.equal(res.headers.get('ETag'),validator);
    assert.equal(res.headers.get('Cache-Control'),'no-cache');
    assert.equal(res.headers.get('X-Content-Type-Options'),'nosniff');
    for(const method of ['GET','HEAD']){
      const same=await fetchPage(path,{'If-None-Match':'"other", '+validator},method);
      assert.equal(same.status,304);
      assert.equal(same.headers.get('ETag'),validator);
      assert.equal(same.headers.get('Content-Length'),null);
      assert.equal(await same.text(),'');
    }
    assert.equal((await fetchPage(path,{'If-None-Match':validator.slice(2)})).status,304);
    assert.equal((await fetchPage(path,{'If-None-Match':'W/"older"'})).status,200);
  }
  const frame='/?tool=weekly&_codex_frame=10.2.3&_codex_build='+build,headers={'Sec-Fetch-Dest':'iframe'};
  for(const path of [frame,frame+'&_codex_preload=1',frame.replace('tool=weekly&','')]){
    const hit=await fetchPage(path,headers);
    assert.equal(hit.headers.get('Cache-Control'),'private, max-age=900, immutable');
    assert.match(hit.headers.get('Vary'),/Sec-Fetch-Dest/);
    assert.equal((await fetchPage(path)).headers.get('Cache-Control'),'no-cache');
  }
  for(const path of [frame.replace('10.2.3','10.2.4'),frame.replace(build,'f'.repeat(24)),
    frame+'&_release_check=1',frame+'&extra=1',frame+'&_codex_frame=10.2.3',frame+'&account=1','/?tool=coin'])
    assert.equal((await fetchPage(path,headers)).headers.get('Cache-Control'),'no-cache');
  assert.equal(await (await fetchPage('/?tool=coin')).text(),'public tool');
}
for(const path of ['/x','/not-a-tool','/missing.js','/_search/es/riven.html']){
  assert.equal((await root.fetch(request(site+path),env)).status,404);
}
const alias='https://www.unified-tools.com';
for(const [before,after] of [
  ['/?tool=weekly&guest=1','/?tool=weekly&guest=1'],
  ['/?tool=weekly&lang=zh-Hant&code=ignore#finish=discard','/?tool=weekly&lang=zh-Hant'],
  ['/?tool=weekly&lang=es&lang=ar','/?tool=weekly'],
  ['/?tool=riven&lang=__proto__','/?tool=riven'],
  ['/Codex-Calculators/?tool=riven#setup=YWJj','/?tool=riven#setup=YWJj'],
  ['/#setup=YWI+%2F%3D','/#setup=YWI%2B%2F%3D'],
  ['/account.html?tool=arbitrations&code=x&state=y#finish=discard','/?account=1&tool=arbitrations'],
  ['/terms.html?next=somewhere','/terms.html'],['/move.html','/'],
  ['//example.org/?access_token=drop#finish=drop','/'],['/?account=1#setup=YWJj&session=x','/?account=1#setup=YWJj']
]){
  assert.equal(publicDestination(alias+before),site+after);
  const response=await www.fetch(request(alias+before));
  const relay=await response.text();
  assert(relay.includes('<title>Unified Tools</title>'));
  assert(relay.includes(social));
  const code=relay.match(/<script nonce="([^"]+)">(.+?)<\/script>/s);
  assert(response.headers.get('content-security-policy').includes("'nonce-"+code[1]+"'"));
  let destination;
  runInNewContext(code[2],{URL,URLSearchParams,location:{href:alias+before,replace:value=>{destination=value}}});
  assert.equal(destination,site+after);
}
for(const name of ['preview','site','www']){
  const cfg=JSON.parse(read('hosting/'+name+'.jsonc'));
  assert.equal(cfg.workers_dev,name==='preview');
  assert.equal(cfg.preview_urls,false);
  assert(!cfg.routes&&!cfg.triggers&&!cfg.kv_namespaces&&!cfg.durable_objects&&!cfg.services);
  if(cfg.assets)assert.equal(cfg.assets.directory,'../dist');
  if(name==='preview')assert.equal(cfg.assets.run_worker_first,true);
  if(name==='site')assert.deepEqual(cfg.version_metadata,{binding:'CF_VERSION_METADATA'});
}
const paths=JSON.parse(read('build-assets.json')).assets;
const files=[...paths,'portau-link.html','tools/portau-link.js','sw.js'];
assert(files.length<20000);
for(const name of files){
  const bytes=readFileSync(name);
  assert(bytes.length<25*1024**2,name);
  if(!/\.(js|html|json|css)$/.test(name))continue;
  const page=targetBytes('preview',name,bytes).toString();
  if(name.endsWith('.html')){
    assert(targetBytes('root',name,bytes).toString().includes('<title data-fixed>Unified Tools</title>'),name);
    assert.deepEqual(targetBytes('pages',name,bytes),bytes);
  }
  assert(!/codex-[a-z-]+\.unified-codex\.workers\.dev|gc\.zgo\.at|goatcounter\.com|challenges\.cloudflare\.com/.test(page),name);
  if(name==='index.html'){
    const live=targetBytes('root',name,bytes).toString().split('</head>')[0];
    assert(live.includes(social));
    for(const [key,value] of Object.entries({
      'og:title':'Unified Tools','twitter:title':'Unified Tools',
      'og:type':'website','og:url':site+'/','og:image':site+'/icon-512.png',
      'apple-mobile-web-app-title':'Unified Tools'
    })){
      const tags=live.split('<meta ').slice(1).filter(tag=>tag.includes('="'+key+'"'));
      assert.equal(tags.length,1,key);
      assert(tags[0].split('>')[0].includes('content="'+value+'"'),key);
    }
    assert(!live.includes('Codex Calcs'));
    assert(page.includes('content="'+preview+'/icon-512.png"'));
    assert(page.includes('noindex,nofollow,noarchive'));
    assert(!page.includes('data-goatcounter='));
    assert(page.includes('data-new-site="'+preview+'/"'));
    assert(targetBytes('root',name,bytes).toString().includes('rel="canonical" href="'+site+'/"'));
  }
}
const manifest=JSON.parse(read('manifest.json'));
assert.equal(manifest.name,'Unified Tools');
assert.equal(manifest.short_name,'Unified Tools');
if(process.argv.includes('--dist')){
  assert.deepEqual(readdirSync('dist',{recursive:true,withFileTypes:true}).filter(e=>e.isFile()).map(e=>
    (e.parentPath+'/'+e.name).replaceAll('\\','/').replace(/^dist\//,'')).sort(),files.sort());
  const body=read('dist/index.html');
  assert(body.includes('data-new-site="'+preview+'/"'));
  assert(!body.includes('data-goatcounter=')&&!body.includes('https://unified-tools.com/'));
}
console.log('Static assets, preview access, both hosts, www routes and fragment filtering passed,',files.length,'public files');
