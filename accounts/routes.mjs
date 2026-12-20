import {publicRotations} from './rotations.mjs';
import {random,digest,lifetime,deviceLifetime,exchange,totalAccounts,moveOwner} from './identity.mjs';
import {valid,tools} from './preferences.mjs';
const sessionCookie='__Host-codex',flowCookie='__Host-pkce';
const pages=env=>env.PAGES||'https://unified-codex.github.io/Codex-Calculators/';
const root=env=>env.ROOT_SITE||'https://unified-tools.com/';
function client(req,env){
  const origin=req.headers.get('Origin');
  if(origin===new URL(pages(env)).origin)return 'pages';
  if(origin===new URL(root(env)).origin)return 'root';
  return false;
}
const clientCookie=site=>site==='root'?'__Host-codex-root':'__Host-codex-pages';
const partition=(site,id,ttl)=>clientCookie(site)+'='+id+'; Secure; HttpOnly; SameSite=None; Partitioned; Path=/; Max-Age='+ttl;
const portauNames=new Set(['claim','request','accept','decline','cancel','remove','block','unblock','invite','join','dismiss']);
function validShareTitle(kind,title){
  const limit=['arbitrations','fissures','bounties'].includes(kind)?40:kind==='riven'?80:0;
  return typeof title==='string'&&title.length>0&&title.length<=limit&&title===title.trim()&&
    !/[\x00-\x1f\x7f-\x9f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]|<(?!\s|\d|$)/.test(title);
}
function validPortau(body){
  if(!proof(body.binding))return false;
  const size=Object.keys(body).length;
  if(['list','watch','erase','inbox'].includes(body.action))return size===2;
  if(body.action==='reviewShare'||body.action==='finishShare')
    return size===3&&typeof body.id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(body.id);
  if(body.action==='sendShare'){
    const limits={arbitrations:4096,plan:512,riven:1004,loadout:48000,fissures:48000,bounties:48000};
    const titled=Object.hasOwn(body,'title');
    if(titled&&!validShareTitle(body.kind,body.title))return false;
    return size===(titled?6:5)&&typeof body.name==='string'&&/^[A-Za-z0-9_]{3,20}$/.test(body.name)&&
      typeof body.kind==='string'&&Object.hasOwn(limits,body.kind)&&typeof body.payload==='string'&&
      body.payload.length>0&&new TextEncoder().encode(body.payload).length<=limits[body.kind];
  }
  return size===3&&portauNames.has(body.action)&&typeof body.name==='string'&&/^[A-Za-z0-9_]{3,20}$/.test(body.name);
}
const proof=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{43}$/.test(value);
const returnTo=(env,tool,site,moving)=>(site==='root'?root(env):pages(env))+'?account=1'+
  (tools.has(tool)?'&tool='+tool:'')+(moving?'&move=1':'');
const set=(name,value,seconds)=>name+'='+value+'; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age='+seconds;
function read(req,name) {
  const pair=(req.headers.get('Cookie')||'').split(/;\s*/).find(x=>x.startsWith(name+'='));
  const value=pair?.slice(name.length+1);
  return /^[a-zA-Z0-9_-]{43}$/.test(value||'')?value:null;
}
function headers() {
  return {
    'Cache-Control':'private, no-store',
    'Referrer-Policy':'no-referrer',
    'X-Robots-Tag':'noindex, nofollow',
    'X-Content-Type-Options':'nosniff',
    'Strict-Transport-Security':'max-age=31536000',
    'Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=()',
    'Cross-Origin-Opener-Policy':'same-origin',
    'Content-Security-Policy':"default-src 'none'; base-uri 'none'; object-src 'none'; form-action 'none'; "+
      "frame-ancestors 'none'; style-src 'self'; img-src 'self'"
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
async function object(env,prefix,id,newRoot=false){
  const name=prefix+':'+await digest(id);
  // The two provider reads and any refresh originate in this vault. Only
  // hint a new root session, never a lookup, OAuth flow or handoff ticket.
  if(newRoot&&prefix==='session'&&env.SESSION_LOCATION==='wnam')
    return env.VAULT.getByName(name,{locationHint:'wnam'});
  return env.VAULT.getByName(name);
}
async function authorize(env,provider,tool,challenge,site,moving) {
  const id=random(),verifier=random(),until=Date.now()+600000;
  const target=await object(env,'flow',id);
  await target.save('flow',{until,verifier,provider,tool,challenge,site,moving},until);
  const params=new URLSearchParams({provider,redirect_to:env.ORIGIN+'/callback',
    code_challenge:await digest(verifier),code_challenge_method:'s256'});
  const url=env.SUPABASE_URL+'/auth/v1/authorize?'+params;
  const r=challenge?redirect(url):json(200,{url});
  r.headers.set('Set-Cookie',set(flowCookie,id,600));
  return r;
}
async function create(env,result,tool,pagesMode=false) {
  const id=random();
  const target=await object(env,'session',id,pagesMode==='root');
  if(pagesMode){
    result.record.client=pagesMode;
    result.record.signedAt??=result.record.until-lifetime*1000;
    result.record.until=Date.now()+deviceLifetime*1000;
  }
  await target.save('session',result.record,result.record.until);
  if(pagesMode) {
    const response=json(200);
    response.headers.set('Set-Cookie',partition(pagesMode,id,deviceLifetime));
    return response;
  }
  const cookie=set(sessionCookie,id,lifetime);
  return redirect('/?signed-in=1'+(tools.has(tool)?'&tool='+tool:''),[cookie,set(flowCookie,'',0)]);
}
const failure=()=>redirect('/?error=signin',[set(flowCookie,'',0)]);
async function callback(env,req,url) {
  const id=read(req,flowCookie),code=url.searchParams.get('code');
  if(!id) return failure();
  const target=await object(env,'flow',id);
  const flow=await target.consume();
  const failed=()=>flow?.challenge?redirect(returnTo(env,flow.tool,flow.site,flow.moving)+'&error=signin',[set(flowCookie,'',0)]):failure();
  if(!flow || !config(env).includes(flow.provider) || url.searchParams.has('error') ||
     url.searchParams.getAll('code').length!==1 || !/^[\w-]{20,256}$/.test(code||'')) return failed();
  const result=await exchange(env,code,flow).catch(()=>null);
  if(!result?.record) return failed();
  if(flow.challenge) {
    // Never expose a provider token or a reusable session handle to Pages.
    const ticket=random(),until=Date.now()+60000;
    const handoff=await object(env,'handoff',ticket);
    await handoff.save('flow',{until,challenge:flow.challenge,record:result.record,site:flow.site,moving:flow.moving},until);
    return redirect(returnTo(env,flow.tool,flow.site,flow.moving)+'#finish='+ticket,[set(flowCookie,'',0)]);
  }
  return create(env,result,flow.tool);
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
  if(url.protocol!=='https:' || env.ORIGIN!==url.origin) return json(503);
  // Old links remain useful even while sign-in is disabled. The API host
  // never renders pages or forwards arbitrary query strings.
  if(req.method==='GET'){
    if(['/privacy.html','/terms.html'].includes(path))return redirect(pages(env)+path.slice(1));
    if(['/', '/index.html','/tools.html','/account.html'].includes(path)){
      const tool=url.searchParams.get('tool');
      if(url.searchParams.has('error'))return redirect(returnTo(env,tool)+'&error=signin');
      return redirect(tools.has(tool)?returnTo(env,tool):pages(env));
    }
  }
  if(env.ENABLED!=='yes' ||
     !/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(env.SUPABASE_URL) ||
     !/^sb_publishable_[A-Za-z0-9_-]{20,}$/.test(env.SUPABASE_PUBLISHABLE_KEY) ||
     !env.LOGIN || !env.TRAFFIC ||
     !env.VAULT || !config(env).length) {
    return json(503);
  }
  const ip=req.headers.get('CF-Connecting-IP')||'local';
  if(path==='/api/rotations' && req.method==='GET' && !url.search){
    if(!(await env.TRAFFIC.limit({key:ip})).success)return json(429);
    return publicRotations(url.origin);
  }
  if(path==='/api/total-accounts' && req.method==='GET' && !url.search) {
    if(!(await env.TRAFFIC.limit({key:ip})).success)return json(429);
    const cache=globalThis.caches?.default;
    const key=new Request(url.origin+'/api/total-accounts');
    const cached=await cache?.match(key).catch(()=>null);
    if(cached)return cached;
    const count=await totalAccounts(env);
    if(count===null)return json(503);
    // Public tally. Never forward cookies or session data.
    const response=json(200,{count});
    response.headers.set('Access-Control-Allow-Origin','*');
    response.headers.set('Cache-Control','public, max-age=300');
    if(cache)await cache.put(key,response.clone()).catch(()=>{});
    return response;
  }
  if(path==='/callback' && req.method==='GET') {
    if(!(await env.LOGIN.limit({key:ip})).success) return json(429);
    // Always leave the one-time code URL, including on upstream timeouts.
    return callback(env,req,url).catch(failure);
  }
  if(path==='/start'&&req.method==='GET') {
    if(!(await env.LOGIN.limit({key:ip})).success)return json(429);
    const provider=url.searchParams.get('provider'),tool=url.searchParams.get('tool');
    const challenge=url.searchParams.get('challenge');
    const site=url.searchParams.get('site')??'pages',moving=url.searchParams.has('move');
    if(!['pages','root'].includes(site)||(moving&&(site!=='root'||url.searchParams.get('move')!=='1'))||
       [...url.searchParams.keys()].some(k=>!['provider','tool','challenge','site','move'].includes(k)||url.searchParams.getAll(k).length!==1)||
       !proof(challenge)||!config(env).includes(provider)||(tool!==null&&!tools.has(tool)))return bad();
    return authorize(env,provider,tool,challenge,site,moving);
  }
  if(!path.startsWith('/api/')) {
    if(req.method!=='GET')return json(404);
    if(!['/account-manifest.json','/icon-192.png','/icon-512.png','/apple-touch-icon.png'].includes(path))return json(404);
    const res=await env.ASSETS.fetch(new Request(url.origin+path));
    if(res.status!==200)return json(404);
    const h=headers();
    h['Content-Type']=res.headers.get('Content-Type')||'application/octet-stream';
    h['Cache-Control']='public, max-age=3600';
    return new Response(res.body,{headers:h});
  }
  const fromPages=client(req,env);
  if(req.method!=='POST' || (!fromPages&&(req.headers.get('Origin')!==env.ORIGIN ||
     (req.headers.has('Sec-Fetch-Site') && req.headers.get('Sec-Fetch-Site')!=='same-origin'))) ||
     req.headers.get('X-Codex')!=='1' || req.headers.get('Content-Type')!=='application/json' || url.search) return bad();
  const op=path.slice(5);
  if(!(await env.TRAFFIC.limit({key:ip})).success) return json(429);
  if((op==='oauth'&&fromPages)||(op==='claim'&&!fromPages))return bad();
  if((op==='portau'||op==='renew')&&fromPages!=='root')return bad();
  if(!['options','claim','oauth','load','save','logout','delete','portau','renew'].includes(op)) return json(404);
  // An escaped loadout JSON string may need twice its raw 48,000-byte
  // limit in transit. Check the actual payload separately before forwarding.
  const body=await parse(req,op==='save'?210000:op==='portau'?98304:2048);
  if(!body) return json(400);
  const providers=config(env);
  if(op==='options') return json(200,{providers});
  if(['load','save','logout','delete','portau','renew'].includes(op)) {
    const id=read(req,fromPages?clientCookie(fromPages):sessionCookie);
    if(!id) return json(401);
    if(op==='delete' && (body.confirmation!=='DELETE'||typeof body.binding!=='string'||Object.keys(body).length!==2)) return json(400);
    if(op==='save' && !valid(body.prefs)) return json(400);
    if(op==='portau'&&!validPortau(body))return json(400);
    if(op==='renew'&&(!proof(body.binding)||Object.keys(body).length!==1))return json(400);
    const target=await object(env,'session',id);
    const start=performance.now();
    const result=await target.run(op,body,fromPages);
    const vault=Math.round(performance.now()-start);
    if(result.status!==200) return json(result.status);
    if(op==='portau')return json(200,result.social);
    if(op==='renew')return json(200,{renewAfter:result.renewAfter});
    if(op==='logout'||op==='delete') {
      if(fromPages) {
        const out=json(200);
        out.headers.set('Set-Cookie',partition(fromPages,'',0));
        return out;
      }
      const flow=read(req,flowCookie);
      if(flow)await (await object(env,'flow',flow)).consume();
      const out=json(200);
      out.headers.append('Set-Cookie',set(sessionCookie,'',0));
      out.headers.append('Set-Cookie',set(flowCookie,'',0));
      out.headers.set('Clear-Site-Data','"cache", "storage"');
      return out;
    }
    if(!valid(result.prefs)) return json(422);
    const {prefs,revision,binding,owner,move,renewAfter}=result;
    const response=json(200,{prefs,revision,binding,owner,move,renewAfter});
    // DevTools only, on verified loads. No cross-origin timing grant, user
    // metadata, logs or extra request. Both parallel reads start after refresh.
    if(op==='load'&&result.timing){
      const {refresh,identity,settings,service}=result.timing;
      // vault - service includes queueing AND the private RPC round trip.
      response.headers.set('Server-Timing','refresh;dur='+refresh+', identity;dur='+identity+', settings;dur='+settings+
        ', vault;dur='+vault+', service;dur='+service);
    }
    if(fromPages&&result.renew)response.headers.set('Set-Cookie',partition(fromPages,id,deviceLifetime));
    return response;
  }
  if(!(await env.LOGIN.limit({key:ip})).success) return json(429);
  if(op==='claim') {
    if(!proof(body.ticket)||!proof(body.verifier))return bad();
    const handoff=await object(env,'handoff',body.ticket);
    const result=await handoff.consume();
    if(!result||(result.site||'pages')!==fromPages||result.challenge!==await digest(body.verifier))return bad();
    if(result.moving&&(!proof(body.identity)||body.identity!==await moveOwner(result.record,body.challenge)))return json(409);
    return create(env,result,null,fromPages);
  }
  if(op==='oauth') {
    const {provider,tool}=body;
    if(!providers.includes(provider)||Object.keys(body).some(k=>k!=='provider'&&k!=='tool')||
       (tool!==undefined&&!tools.has(tool)))return bad();
    return authorize(env,provider,tool);
  }
  return json(404);
}
export async function handle(req,env) {
  const url=new URL(req.url);
  const origin=req.headers.get('Origin');
  const site=client(req,env);
  const trusted=site&&url.origin===env.ORIGIN&&url.protocol==='https:'&&!url.search&&
    (/^\/api\/(?:options|claim|load|save|logout|delete)$/.test(url.pathname)||
     (site==='root'&&(url.pathname==='/api/portau'||url.pathname==='/api/renew')));
  let response;
  try {
    if(trusted&&req.method==='OPTIONS') {
      const allow='Content-Type, X-Codex'+(url.pathname==='/api/load'?', Cache-Control':'');
      response=new Response(null,{status:204,headers:{
        'Access-Control-Allow-Headers':allow,'Access-Control-Allow-Methods':'POST',
        'Access-Control-Max-Age':'86400','Cache-Control':'no-store'}});
    } else response=await route(req,env);
  } catch {response=json(503)}
  if(trusted) {
    response.headers.set('Access-Control-Allow-Origin',origin);
    response.headers.set('Access-Control-Allow-Credentials','true');
    response.headers.set('Vary','Origin');
  }
  return response;
}
