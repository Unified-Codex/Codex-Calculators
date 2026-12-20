// Keep explicit .html filenames and return index.html at / without a redirect.
// All other static files are asset-first. No SPA fallback for an unknown path.
export default {
  async fetch(request,env){
    const url=new URL(request.url);
    if(url.origin!=='https://unified-tools.com'||!['/','/index.html'].includes(url.pathname)||!['GET','HEAD'].includes(request.method))
      return new Response(null,{status:404});
    // Revalidate the public shell without forwarding account queries or credentials.
    const headers=new Headers();
    for(const name of ['If-None-Match','If-Modified-Since']){
      if(request.headers.has(name))headers.set(name,request.headers.get(name));
    }
    const asset=await env.ASSETS.fetch(new Request(url.origin+'/index.html',{method:request.method,headers}));
    const tag=asset.headers.get('X-Unified-Shell');
    if(asset.status!==200||!/^\d+(?:\.\d+)+-[a-f0-9]{24}$/.test(tag||''))return asset;
    const out=new Headers(asset.headers);
    out.delete('X-Unified-Shell');
    const validator='"ut-'+tag+'"';
    out.set('ETag','W/'+validator);
    // Reuse only the public HTML of the exact deployed build in an iframe.
    // Redirects, recovery, normal navigation and unknown queries revalidate.
    const frame=/^\?(?:tool=[a-z]{1,32}&)?_codex_frame=([\d.]+)&_codex_build=([a-f0-9]{24})(?:&_codex_preload=1)?$/.exec(url.search);
    const exact=frame&&tag===frame[1]+'-'+frame[2];
    if(exact)out.append('Vary','Sec-Fetch-Dest');
    out.set('Cache-Control',exact&&request.headers.get('Sec-Fetch-Dest')==='iframe'?
      'private, max-age=900, immutable':'no-cache');
    // Weak comparison permits the edge to negotiate compression. The
    // worker still checks the full decoded index hash before storing it.
    const match=headers.get('If-None-Match')?.split(',').some(s=>s.trim().replace(/^W\//,'')===validator);
    if(match){
      await asset.body?.cancel();
      out.delete('Content-Length');out.delete('Content-Encoding');
      return new Response(null,{status:304,headers:out});
    }
    return new Response(asset.body,{headers:out});
  }
};
