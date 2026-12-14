// Keep explicit .html filenames and return index.html at / without a redirect.
// All other static files are asset-first. No SPA fallback for an unknown path.
export default {
  async fetch(request,env){
    const url=new URL(request.url);
    if(url.origin!=='https://unified-tools.com'||url.pathname!=='/'||!['GET','HEAD'].includes(request.method))
      return new Response(null,{status:404});
    // Revalidate the public shell without forwarding account queries or credentials.
    const headers=new Headers();
    for(const name of ['If-None-Match','If-Modified-Since']){
      if(request.headers.has(name))headers.set(name,request.headers.get(name));
    }
    return env.ASSETS.fetch(new Request(url.origin+'/index.html',{method:request.method,headers}));
  }
};
