#!/usr/bin/env bash
# Run only on the CI runner's loopback address. The ephemeral entry adapts
# that address to the fixed origin expected by the production Worker.
set -euo pipefail
node --input-type=module <<'JS'
import fs from 'node:fs';
const cfg=JSON.parse(fs.readFileSync('hosting/site.jsonc'));
cfg.main='loopback.mjs';
fs.writeFileSync('hosting/loopback.jsonc',JSON.stringify(cfg));
fs.writeFileSync('hosting/loopback.mjs',`
  import site from './site.mjs';
  export default {fetch(request,env){
    const url=new URL(request.url);
    url.protocol='https:';
    url.hostname='unified-tools.com';
    url.port='';
    return site.fetch(new Request(url,request),env);
  }};
`);
JS
npx --yes wrangler@4.173.1 dev --config hosting/loopback.jsonc --local --ip 127.0.0.1 --port 8783 > "$RUNNER_TEMP/site.log" 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true; rm -f hosting/loopback.jsonc hosting/loopback.mjs' EXIT
for attempt in {1..60}; do
  if curl -fsS 'http://127.0.0.1:8783/version.js' > /dev/null 2>&1; then break; fi
  if ! kill -0 "$server" 2>/dev/null; then tail -40 "$RUNNER_TEMP/site.log"; exit 1; fi
  sleep 1
done
node --input-type=module <<'JS'
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const url='http://127.0.0.1:8783/';
const paths=JSON.parse(readFileSync('build-assets.json')).assets;
const search=new Map([['?tool=weekly','_search/en/weekly.html'],['?tool=riven&lang=ar','_search/ar/riven.html'],
  ['?tool=drops&lang=zh-Hant','_search/zh-Hant/drops.html']]);
for(const name of [...search.keys(),'sitemap.xml','robots.txt','index.html?account=1','offline-shell.txt','sw.js','portau-link.html','tools/portau-link.js',...paths]){
  const file=search.get(name)||name.split('?')[0]||'index.html';
  const res=await fetch(url+name,{redirect:'manual'});
  assert.equal(res.status,200,name);
  if(search.has(name)||name==='sitemap.xml'){
    assert.equal(res.headers.get('x-robots-tag'),null);
    assert.match(res.headers.get('content-type'),search.has(name)?/^text\/html/:/xml/);
  }
  if(file==='offline-shell.txt'){
    assert.match(res.headers.get('content-type'),/^text\/plain\b/i);
    assert.equal(res.headers.get('x-content-type-options'),'nosniff');
    assert.equal(res.headers.get('x-robots-tag'),'noindex');
    assert(readFileSync('dist/'+file).equals(readFileSync('dist/index.html')));
  }
  assert.equal(res.headers.get('access-control-allow-origin'),
    /^assets\/icons\/[^/]+\.webp$/.test(file)?'*':null,'Anonymous public masks only: '+name);
  assert(Buffer.from(await res.arrayBuffer()).equals(readFileSync('dist/'+file)),name);
}
assert.equal((await fetch(url+'missing.js')).status,404);
assert.equal((await fetch(url+'_search/ar/riven.html',{redirect:'manual'})).status,404);
const page=readFileSync('dist/index.html','utf8');
const [,version,build]=page.match(/<meta name="riven-version" content="([\d.]+)" data-shell="([a-f0-9]{24})">/);
for(const path of ['','index.html']){
  const response=await fetch(url+path);
  const tag=response.headers.get('etag');
  assert.equal(tag,'W/"ut-'+version+'-'+build+'"');
  assert.equal(response.headers.get('cache-control'),'no-cache');
  assert.equal(await response.text(),page);
  const cached=await fetch(url+path,{headers:{'If-None-Match':tag}});
  assert.equal(cached.status,304);
  assert.equal(await cached.text(),'');
  const date=response.headers.get('last-modified');
  assert.ok(Number.isFinite(Date.parse(date)),'Missing deployment date');
  const byDate=await fetch(url+path,{headers:{'If-Modified-Since':date}});
  assert.equal(byDate.status,304);
  assert.equal(byDate.headers.get('last-modified'),date);
  assert.equal(await byDate.text(),'');
  const changed=await fetch(url+path,{headers:{'If-Modified-Since':date,'If-None-Match':'"older"'}});
  assert.equal(changed.status,200);
  assert.equal(await changed.text(),page);
}
const frame=url+'?tool=dashboard&_codex_frame='+version+'&_codex_build='+build;
const iframe={headers:{'Sec-Fetch-Dest':'iframe'}};
assert.equal((await fetch(frame,iframe)).headers.get('cache-control'),'private, max-age=900, immutable');
assert.equal((await fetch(frame)).headers.get('cache-control'),'no-cache');
assert.equal((await fetch(frame+'&_release_check='+version,iframe)).headers.get('cache-control'),'no-cache');
console.log('Local workerd verified root, login, direct links, 404 and every static asset.');
JS
node hosting/check-icons.mjs
