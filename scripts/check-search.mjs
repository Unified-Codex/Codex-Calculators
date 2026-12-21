// Run against a pinned --root build. Exercise the real Worker with a static
// asset binding that rejects forwarded credentials and arbitrary query data.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {site} from '../hosting/targets.mjs';
import worker from '../hosting/site.mjs';
import {toolIds,toolPage,toolQuery} from '../hosting/search-routes.mjs';
import {locales} from './languages.mjs';
import {searchCopy} from './search-copy.mjs';
import {searchEnvironment} from './search-fixture.mjs';

const read=file=>readFileSync('dist/'+file,'utf8');
const root=site+'/',shell=read('index.html'),env=searchEnvironment();
const fetchURL=(path,method='GET')=>worker.fetch(new Request(new URL(path,root),{method,
  headers:{Cookie:'session=discard',Authorization:'Bearer discard',Referer:root+'?account=1'}}),env);
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const csp=doc=>doc.match(/<meta http-equiv="Content-Security-Policy"[^>]+>/)?.[0];
const list=read('sitemap.xml'),expected=new Set([root]);
assert.equal(read('robots.txt'),'Sitemap: '+root+'sitemap.xml\n');
const documents=new Set(),distinct={title:new Set(),description:new Set(),guide:new Set()};
assert(list.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
assert(!/&(?!amp;)/.test(list)&&list.trimEnd().endsWith('</urlset>'));
assert(!read('sw.js').includes('_search/'),'Do not precache search documents');
assert(csp(shell)?.includes("'sha256-"));
assert(read('_headers').includes('/_search/*\n  X-Robots-Tag: noindex'));
assert(JSON.parse(readFileSync('hosting/site.jsonc')).assets.run_worker_first.includes('/_search/*'));
for(const id of toolIds){
  assert(shell.includes('href="'+escape(toolQuery(id,'en'))+'" class="calc-choice"'));
  const legacy=await fetchURL('?tool='+id);
  assert.equal(legacy.status,200);
  assert(await legacy.text()===read(toolPage(id,'en')),id+' legacy route');
  const alternate=new Map([...locales,'x-default'].map(lang=>[lang==='zh'?'zh-Hans':lang,
    escape(root+toolQuery(id,lang==='x-default'?'en':lang))]));
  for(const lang of locales){
    const file=toolPage(id,lang),query=toolQuery(id,lang),url=root+query,escaped=escape(url);
    documents.add(file);
    expected.add(url);
    const res=await fetchURL(query),page=await res.text(),head=page.split('</head>')[0];
    assert.equal(res.status,200,query);
    assert.equal(res.headers.get('x-robots-tag'),null);
    assert.equal(res.headers.get('set-cookie'),null);
    assert.equal(res.headers.get('cache-control'),'no-cache');
    assert((await fetchURL(file)).status===404);
    assert(page===read(file),file+' binding mismatch');
    assert(head.includes('<html lang="'+lang+'" dir="'+(lang==='ar'?'rtl':'ltr')+'"'),query);
    assert(!/name="(?:robots|googlebot)"[^>]*noindex/i.test(head));
    assert(csp(page)===csp(shell),query+' modified CSP');
    assert.deepEqual([...head.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map(m=>m[1]),[escaped]);
    const links=[...head.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map(m=>[m[1],m[2]]);
    assert.equal(links.length,alternate.size,query);
    assert.deepEqual(new Map(links),alternate,query);
    const copy=searchCopy(id,lang);
    for(const key in distinct){
      const text=copy[key];
      assert.equal(text,text.trim().normalize('NFC'),file);
      assert(!/[\u0000-\u001f\ufffd]|\{\{/.test(text),file);
      distinct[key].add(text);
    }
    const title=copy.title+' · Warframe | Unified Tools';
    assert(head.includes('<title data-fixed>'+escape(title)+'</title>'),file);
    assert(head.includes('<meta name="description" content="'+escape(copy.description)+'">'),file);
    for(const [attr,name,value] of [['property','og:title',escape(title)],['property','og:url',escaped],
      ['property','og:description',escape(copy.description)],['name','twitter:title',escape(title)]])
      assert(head.includes('<meta '+attr+'="'+name+'" content="'+value+'">'),file+' '+name);
    const data=JSON.parse(head.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
    assert.equal(data.url,url);assert.equal(data.name,title);assert.equal(data.description,copy.description);
    assert.equal(data.inLanguage,lang==='zh'?'zh-Hans':lang);
    assert.deepEqual(data.breadcrumb.itemListElement.map(v=>v.item),[root,url]);
    const guide=page.match(/<aside data-search-guide="([^"]+)" data-localized>(.*?)<\/aside>/s);
    assert.equal(guide?.[1],id,file);
    for(const value of Object.values(copy))assert(guide[2].includes(escape(value)),file+' visible information');
    const cards=[...page.matchAll(/href="([^"]+)" class="calc-choice"/g)].map(m=>m[1]);
    assert.deepEqual(cards,toolIds.map(tool=>escape(toolQuery(tool,lang))),file);
  }
}
const submitted=[...list.matchAll(/<url><loc>([^<]+)<\/loc><\/url>/g)].map(m=>m[1].replaceAll('&amp;','&'));
assert.equal(submitted.length,expected.size);
assert.deepEqual(new Set(submitted),expected);
assert.deepEqual(new Set(readdirSync('dist/_search',{recursive:true,withFileTypes:true}).filter(e=>e.isFile())
  .map(e=>(e.parentPath+'/'+e.name).replaceAll('\\','/').replace(/^dist\//,''))),documents);
for(const [name,values] of Object.entries(distinct))assert.equal(values.size,documents.size,'Repeated '+name);
for(const q of ['?tool=__proto__&lang=en','?tool=bad&lang=fr','?tool=riven&lang=en&lang=ar',
  '?tool=weekly&lang=../en','?tool=weekly&lang=auto','?tool=drops&lang=en&account=1',
  '?tool=fissures&lang=en&code=ignore','?tool=riven&_codex_frame=10.6.4','?tool=weekly&lang=th&guest=1']){
  assert(await (await fetchURL(q)).text()===shell,'Noncanonical query must use the public app only');
}
const head=await fetchURL(toolQuery('riven','ar'),'HEAD');
assert.equal(head.status,200);assert.equal(await head.text(),'');
const tag=head.headers.get('etag'),modified=head.headers.get('last-modified');
assert(tag&&modified);
for(const headers of [{'If-None-Match':tag},{'If-Modified-Since':modified}]){
  const fresh=await worker.fetch(new Request(root+toolQuery('riven','ar'),{headers}),env);
  assert.equal(fresh.status,304);assert.equal(fresh.body,null);
}
const other=await worker.fetch(new Request(root+toolQuery('riven','en'),{
  headers:{'If-None-Match':tag,'If-Modified-Since':modified}}),env);
assert.equal(other.status,200);assert.notEqual(other.headers.get('etag'),tag);
assert.equal((await fetchURL(toolQuery('riven','en'),'POST')).status,404);
console.log(documents.size,'search documents,',expected.size,'sitemap URLs, reciprocal alternates, metadata, guides and isolated routing passed');
