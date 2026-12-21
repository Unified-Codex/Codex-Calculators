import {searchPage} from './search-routes.mjs';

// Keep explicit .html filenames and serve public pages without a redirect.
// All other static files are asset-first. No SPA fallback for an unknown path.
export default {
  async fetch(request,env){
    const url=new URL(request.url);
    if(url.origin!=='https://unified-tools.com'||!['/','/index.html'].includes(url.pathname)||!['GET','HEAD'].includes(request.method))
      return new Response(null,{status:404});
    // One static read per request. Opaque frames, account transitions, shared
    // sessions and unrecognized queries stay on the original verified shell.
    let page=searchPage(url.search);
    // Revalidate the public shell without forwarding account queries or credentials.
    const ifNone=request.headers.get('If-None-Match');
    const since=request.headers.get('If-Modified-Since');
    // HTML transforms can strip the ETag at the edge. Scope a second validator
    // to this deployment, including same-version rebuilds and rollbacks.
    const created=Date.parse(env.CF_VERSION_METADATA?.timestamp);
    const modified=created>0&&created<=Date.now()?new Date(created).toUTCString():null;
    // The asset store has its own clock. Retain legacy ETag forwarding on
    // unbound hosts, but never let a date alone validate an unrelated build.
    const headers=new Headers();
    if(!env.CF_VERSION_METADATA&&ifNone!==null){
      headers.set('If-None-Match',ifNone);
      if(since!==null)headers.set('If-Modified-Since',since);
    }
    const read=file=>env.ASSETS.fetch(new Request(url.origin+'/'+file,{method:request.method,headers}));
    let asset=await read(page||'index.html');
    if(page&&asset.status!==200&&asset.status!==304){
      // An unavailable translation must not take the underlying tool down.
      await asset.body?.cancel();
      page=null;
      asset=await read('index.html');
    }
    const tag=asset.headers.get('X-Unified-Shell');
    if(!page&&(asset.status!==200||!/^\d+(?:\.\d+)+-[a-f0-9]{24}$/.test(tag||'')))return asset;
    const out=new Headers(asset.headers);
    out.delete('X-Unified-Shell');
    if(page){
      out.delete('X-Robots-Tag');
      out.set('Cache-Control','no-cache');
      if(!modified||asset.status===304)return new Response(asset.body,{status:asset.status,headers:out});
    }
    // Keep translated documents distinct even when they share a deployment
    // timestamp and the same public frame. Never reflect arbitrary input.
    const validator='"ut-'+(page?created+'-'+page:tag)+'"';
    out.set('ETag','W/'+validator);
    if(modified)out.set('Last-Modified',modified);
    // Reuse only the public HTML of the exact deployed build in an iframe.
    // Redirects, recovery, normal navigation and unknown queries revalidate.
    const frame=/^\?(?:tool=[a-z]{1,32}&)?_codex_frame=([\d.]+)&_codex_build=([a-f0-9]{24})(?:&_codex_preload=1)?$/.exec(url.search);
    const exact=frame&&tag===frame[1]+'-'+frame[2];
    if(exact)out.append('Vary','Sec-Fetch-Dest');
    out.set('Cache-Control',exact&&request.headers.get('Sec-Fetch-Dest')==='iframe'?
      'private, max-age=900, immutable':'no-cache');
    // Weak comparison permits the edge to negotiate compression. The
    // worker still checks the full decoded index hash before storing it.
    // If-None-Match takes priority. A later date cannot validate a rollback.
    const match=ifNone!==null
      ?ifNone==='*'||ifNone.split(',').some(s=>s.trim().replace(/^W\//,'')===validator)
      :modified&&since===modified;
    if(match){
      await asset.body?.cancel();
      out.delete('Content-Length');out.delete('Content-Encoding');
      return new Response(null,{status:304,headers:out});
    }
    return new Response(asset.body,{headers:out});
  }
};
