import {random,digest,lifetime,exchange} from './identity.mjs';
import {valid} from './preferences.mjs';
const sessionCookie='__Host-codex',flowCookie='__Host-pkce';
const set=(name,value,seconds)=>name+'='+value+'; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age='+seconds;
function read(req,name) {
  const pair=(req.headers.get('Cookie')||'').split(/;\s*/).find(x=>x.startsWith(name+'='));
  const value=pair?.slice(name.length+1);
  return /^[a-zA-Z0-9_-]{43}$/.test(value||'')?value:null;
}
function headers(mode='auth') {
  const frame=mode==='frame';
  return {
    'Cache-Control':'private, no-store',
    'Referrer-Policy':'no-referrer',
    'X-Robots-Tag':'noindex, nofollow',
    'X-Content-Type-Options':'nosniff',
    'Strict-Transport-Security':'max-age=31536000',
    'Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=()',
    'Cross-Origin-Opener-Policy':'same-origin',
    'Content-Security-Policy':"default-src 'none'; base-uri 'none'; object-src 'none'; form-action 'none'; "+
      (frame?
        "frame-ancestors 'self'; sandbox allow-scripts allow-downloads allow-modals allow-popups allow-popups-to-escape-sandbox; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob: data:; font-src 'self' data:; connect-src 'self' https://browse.wf https://oracle.browse.wf https://api.warframestat.us":
        "frame-ancestors 'none'; frame-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'")
  };
}
const json=(status,data={})=>Response.json(data,{status,headers:headers()});
const redirect=(url,cookies=[])=>{
  const h=new Headers(headers());h.set('Location',url);
  for(const cookie of cookies) h.append('Set-Cookie',cookie);
  return new Response(null,{status:303,headers:h});
};
const bad=()=>json(403);
const config=env=>['google','discord'].filter(p=>(env.PROVIDERS||'').split(',').includes(p));
const object=async(env,prefix,id)=>env.VAULT.getByName(prefix+':'+await digest(id));
async function create(env,result) {
  const id=random();
  const target=await object(env,'session',id);
  await target.save('session',result.record,result.record.until);
  const cookie=set(sessionCookie,id,lifetime);
  return redirect('/?signed-in=1',[cookie,set(flowCookie,'',0)]);
}
async function callback(env,req,url) {
  const failure=()=>redirect('/?error=signin',[set(flowCookie,'',0)]);
  const id=read(req,flowCookie),code=url.searchParams.get('code');
  if(!id) return failure();
  const target=await object(env,'flow',id);
  const flow=await target.consume();
  if(!flow || !config(env).includes(flow.provider) || url.searchParams.has('error') ||
     url.searchParams.getAll('code').length!==1 || !/^[\w-]{20,256}$/.test(code||'')) return failure();
  const result=await exchange(env,code,flow);
  if(!result.record) return failure();
  return create(env,result);
}
async function parse(req,limit) {
  if(!req.body || Number(req.headers.get('Content-Length'))>limit) return null;
  const stream=req.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
  let text='',length=0;
  try {
    for(;;) {
      const {done,value}=await stream.read();
      if(done) break;
      length+=value.byteLength;
      if(length>limit) {await stream.cancel();return null}
      text+=decoder.decode(value,{stream:true});
    }
    const body=JSON.parse(text+decoder.decode());
    return body && typeof body==='object' && !Array.isArray(body)?body:null;
  } catch { return null; }
}
async function route(req,env) {
  const url=new URL(req.url),path=url.pathname;
  // Fail closed, including all preview hosts. Never allow an admin key as the API key.
  if(url.protocol!=='https:' || env.ORIGIN!==url.origin || env.ENABLED!=='yes' ||
     !/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(env.SUPABASE_URL) ||
     !/^sb_publishable_[A-Za-z0-9_-]{20,}$/.test(env.SUPABASE_PUBLISHABLE_KEY) ||
     !env.LOGIN || !env.TRAFFIC ||
     !env.VAULT || !config(env).length) return json(503);
  const ip=req.headers.get('CF-Connecting-IP')||'local';
  if(path==='/callback' && req.method==='GET') {
    if(!(await env.LOGIN.limit({key:ip})).success) return json(429);
    return callback(env,req,url);
  }
  if(!path.startsWith('/api/')) {
    if(req.method!=='GET' || (path!=='/' && !/^\/[\w./-]+\.(?:js|mjs|json|css|png|svg|woff2|webp|jpg|ico|html)$/.test(path))) return json(404);
    if(path==='/tools.html' && req.headers.get('Sec-Fetch-Dest')!=='iframe') return bad();
    if(path.endsWith('.html') && path!=='/tools.html') return json(404);
    const target=path==='/'?'/account.html':path;
    const res=await env.ASSETS.fetch(new Request(url.origin+target));
    if(res.status!==200) return json(404);
    const h=headers(path==='/tools.html'?'frame':'auth');
    h['Content-Type']=res.headers.get('Content-Type')||'application/octet-stream';
    if(!target.endsWith('.html')) {
      // Only public calculator assets are readable from the opaque tool frame.
      h['Access-Control-Allow-Origin']='*';
      h['Cache-Control']='public, max-age=0, must-revalidate';
    }
    return new Response(res.body,{headers:h});
  }
  if(req.method!=='POST' || req.headers.get('Origin')!==env.ORIGIN ||
     (req.headers.has('Sec-Fetch-Site') && req.headers.get('Sec-Fetch-Site')!=='same-origin') ||
     req.headers.get('X-Codex')!=='1' || req.headers.get('Content-Type')!=='application/json' || url.search) return bad();
  const op=path.slice(5);
  if(!(await env.TRAFFIC.limit({key:ip})).success) return json(429);
  if(!['options','oauth','load','save','logout'].includes(op)) return json(404);
  const body=await parse(req,op==='save'?210000:2048);
  if(!body) return json(400);
  const providers=config(env);
  if(op==='options') return json(200,{providers});
  if(['load','save','logout'].includes(op)) {
    const id=read(req,sessionCookie);
    if(!id) return json(401);
    if(op==='save' && !valid(body.prefs)) return json(400);
    const target=await object(env,'session',id);
    const result=await target.run(op,body);
    if(result.status!==200) return json(result.status);
    if(op==='logout') {
      const flow=read(req,flowCookie);
      if(flow)await (await object(env,'flow',flow)).consume();
      const out=json(200);
      out.headers.append('Set-Cookie',set(sessionCookie,'',0));
      out.headers.append('Set-Cookie',set(flowCookie,'',0));
      out.headers.set('Clear-Site-Data','"cache", "storage"');
      return out;
    }
    if(!valid(result.prefs)) return json(422);
    const {prefs,revision,binding}=result;
    return json(200,{prefs,revision,binding});
  }
  if(!(await env.LOGIN.limit({key:ip})).success) return json(429);
  if(op==='oauth') {
    const provider=body.provider;
    if(Object.keys(body).length!==1 || !providers.includes(provider)) return bad();
    const id=random(),verifier=random(),until=Date.now()+600000;
    const target=await object(env,'flow',id);
    await target.save('flow',{until,verifier,provider},until);
    const params=new URLSearchParams({provider,redirect_to:env.ORIGIN+'/callback',
      code_challenge:await digest(verifier),code_challenge_method:'s256'});
    const r=json(200,{url:env.SUPABASE_URL+'/auth/v1/authorize?'+params});
    r.headers.set('Set-Cookie',set(flowCookie,id,600));
    return r;
  }
  return json(404);
}
export async function handle(req,env) {
  try {return await route(req,env)} catch {return json(503)}
}
