// Exercise the production Worker against a local --root build. No network fetches.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {site} from '../hosting/targets.mjs';
import {toolIds,toolPage} from '../hosting/search-routes.mjs';
import {locales} from './languages.mjs';

export function searchEnvironment(directory='dist'){
  const dir=directory instanceof URL?fileURLToPath(directory):directory;
  const variants=new Set(locales.flatMap(lang=>toolIds.map(id=>'/'+toolPage(id,lang))));
  const rules=readFileSync(join(dir,'_headers'),'utf8');
  const shell=rules.match(/X-Unified-Shell:\s*([\d.]+-[a-f0-9]{24})/i)?.[1];
  assert(shell,'Build production with --root before checking search pages');
  return {CF_VERSION_METADATA:{timestamp:new Date().toISOString()},ASSETS:{fetch(request){
    const url=new URL(request.url);
    assert(url.origin===site&&!url.search&&!url.hash,'Private route reached static assets');
    assert(['GET','HEAD'].includes(request.method));
    for(const name of request.headers.keys())assert(['if-none-match','if-modified-since'].includes(name),'Unexpected forwarded header '+name);
    const path=url.pathname;
    const headers={'Cache-Control':'no-cache','Content-Type':'text/html; charset=utf-8'};
    if(path==='/index.html')headers['X-Unified-Shell']=shell;
    else if(path==='/sitemap.xml')headers['Content-Type']='application/xml';
    else if(variants.has(path))headers['X-Robots-Tag']='noindex';
    else return new Response(null,{status:404});
    const data=readFileSync(join(dir,path));
    return new Response(request.method==='HEAD'?null:data,{headers});
  }}};
}
