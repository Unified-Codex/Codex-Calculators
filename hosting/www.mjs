import {social} from './social.mjs';
import {locales} from '../scripts/languages.mjs';
// A fragment is never sent to the server. An ordinary 301/308 can carry
// #finish=… across origins. Keep only public tool routes and setup fragments.
export function publicDestination(input,supported=locales){
  const from=new URL(input),to=new URL('https://unified-tools.com/');
  const path=from.pathname.replace(/^\/Codex-Calculators\//,'/');
  if(['/index.html','/privacy.html','/terms.html'].includes(path))to.pathname=path;
  if(path==='/account.html')to.searchParams.set('account','1');
  const tool=from.searchParams.get('tool');
  if(/^[a-z][a-z0-9-]{0,48}$/.test(tool||''))to.searchParams.set('tool',tool);
  const lang=from.searchParams.get('lang');
  if(to.searchParams.has('tool')&&from.searchParams.getAll('lang').length===1&&supported.includes(lang))
    to.searchParams.set('lang',lang);
  for(const key of ['account','guest'])if(from.searchParams.get(key)==='1')to.searchParams.set(key,'1');
  const setup=new URLSearchParams(from.hash.slice(1).replaceAll('+','%2B')).get('setup');
  if(setup&&/^[A-Za-z0-9_+/=-]{1,12000}$/.test(setup))to.hash='setup='+encodeURIComponent(setup);
  return to.href;
}
// The standalone relay has no imports, so supply its bounded allowlist explicitly.
export const relayScript='location.replace(('+publicDestination.toString()+')(location.href,'+JSON.stringify(locales)+'));';
export default {
  fetch(request){
    if(new URL(request.url).origin!=='https://www.unified-tools.com'||!['GET','HEAD'].includes(request.method))
      return new Response(null,{status:404});
    const nonce=crypto.randomUUID();
    const html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="referrer" content="no-referrer">'+
      '<title>Unified Tools</title>'+social+'<script nonce="'+nonce+'">'+relayScript+
      '</script><a href="https://unified-tools.com/">Open Unified Tools</a></html>';
    return new Response(request.method==='HEAD'?null:html,{headers:{
      'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer',
      'X-Robots-Tag':'noindex','Content-Security-Policy':"default-src 'none'; base-uri 'none'; frame-ancestors 'none'; script-src 'nonce-"+nonce+"'"
    }});
  }
};
