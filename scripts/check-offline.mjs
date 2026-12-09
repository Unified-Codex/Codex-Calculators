import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {packDrops} from './catalog.mjs';
const read=p=>fs.readFileSync(p,'utf8');
const scope='https://example.test/Codex-Calculators/',home=scope+'index.html',url=scope+'data/drops.json';
const db=new Map([[home,new Response('known good')]]),listeners={};
const cache={put:async(k,v)=>db.set(k,v),match:async k=>db.get(k)?.clone()};
let network=()=>new Response('{"oops":1}',{headers:{'Content-Type':'application/json'}});
const sandbox=vm.createContext({
  self:{registration:{scope},CODEX_VERSION:'7.0',addEventListener:(s,f)=>listeners[s]=f},
  caches:{open:async()=>cache,delete:async()=>true},importScripts(){},
  AbortController,URL,Response,Headers,Request,TextDecoder,setTimeout,clearTimeout,fetch:(...args)=>network(...args)
});
for(const file of ['js/catalog-validation.js','templates/sw.js'])vm.runInContext(read(file),sandbox);
const navigate=url=>{
  let reply;
  listeners.fetch({request:{method:'GET',mode:'navigate',url},respondWith:x=>reply=x});
  return reply;
};
assert.equal(navigate(scope+'manifest.json'),undefined);
await navigate(home);
network=()=>new Response('<meta name="riven-version" content="9.0">',{headers:{'Content-Type':'text/html'}});
await navigate(scope+'?tool=weekly');
network=()=>{throw Error('offline')};
assert.equal(await (await navigate(scope)).text(),'known good');
const packed=packDrops(JSON.parse(read('data/drops.json')));
sandbox.codexCatalog.drops(packed);
packed.columns[3].pop();
const old=new Response('cached',{headers:{'X-Codex-Cached-At':'1000'}});
db.set(url,old);
network=()=>new Response(JSON.stringify(packed));
const result=await vm.runInContext("catalogResponse(catalogs[0],true)",sandbox);
assert.equal(result.headers.get('X-Codex-Stale'),'1');
assert.equal(result.headers.get('X-Codex-Cached-At'),'1000');
assert.equal(db.get(url),old);
const gear=JSON.parse(read('data/loadouts.json'));
gear.categories.primary[0].aliases=[null];
assert.throws(()=>sandbox.codexCatalog.loadouts(gear));
