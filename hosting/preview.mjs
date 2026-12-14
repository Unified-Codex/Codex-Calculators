import {preview} from './targets.mjs';
const headers={
  'X-Robots-Tag':'noindex, nofollow, noarchive',
  'Cache-Control':'private, no-store',
  'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer',
  'Content-Security-Policy':"default-src 'self'; connect-src 'self'; img-src 'self' blob: data:; media-src 'self' blob: data:; style-src 'self' 'unsafe-inline' data:; font-src 'self' data:; form-action 'none'; object-src 'none'; frame-ancestors 'self'",
  'Permissions-Policy':'geolocation=(), camera=(), microphone=()'
};
const deny=()=>new Response(null,{status:404,headers});
export async function fingerprint(value){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
}
export default {
  async fetch(request,env){
    const url=new URL(request.url),auth=request.headers.get('Authorization')||'';
    const left=Number(env.UNTIL)-Date.now();
    if(url.origin!==preview||!['GET','HEAD'].includes(request.method)||!(left>0&&left<=600000)||
       !/^Bearer [A-Za-z0-9_-]{43}$/.test(auth)||await fingerprint(auth)!==env.DIGEST)return deny();
    // Never forward the access secret, path parameters, cookies or other client headers.
    const asset=new URL(preview);
    asset.pathname=url.pathname==='/'?'/index.html':url.pathname;
    const file=await env.ASSETS.fetch(new Request(asset,{method:request.method}));
    if(!file.ok)return deny();
    const res=new Response(file.body,file);
    for(const [key,value] of Object.entries(headers))res.headers.set(key,value);
    return res;
  }
};
