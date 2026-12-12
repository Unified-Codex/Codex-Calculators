import {publicRotations} from './rotations.mjs';
import {random,digest,lifetime,exchange,totalAccounts} from './identity.mjs';
import {valid,tools} from './preferences.mjs';
import {languages} from './words.mjs';
const sessionCookie='__Host-codex',flowCookie='__Host-pkce';
const pages=env=>env.PAGES||'https://unified-codex.github.io/Codex-Calculators/';
const pagesCookie='__Host-codex-pages';
const partition=(id,ttl)=>pagesCookie+'='+id+'; Secure; HttpOnly; SameSite=None; Partitioned; Path=/; Max-Age='+ttl;
const proof=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{43}$/.test(value);
const returnTo=(env,tool)=>pages(env)+'?account=1'+(tools.has(tool)?'&tool='+tool:'');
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
const closedMessage={
  en:'Sign-in isn’t open yet. You can still use all the tools as a guest.',
  es:'El inicio de sesión aún no está disponible. Puedes usar todas las herramientas como invitado.',
  pt:'O login ainda não está disponível. Todas as ferramentas continuam disponíveis como visitante.',
  fr:'La connexion n’est pas encore disponible. Vous pouvez utiliser tous les outils en tant qu’invité.',
  de:'Die Anmeldung ist noch nicht verfügbar. Als Gast kannst du alle Tools nutzen.',
  it:'L’accesso non è ancora disponibile. Puoi usare tutti gli strumenti come ospite.',
  pl:'Logowanie jest jeszcze niedostępne. Możesz korzystać ze wszystkich narzędzi jako gość.',
  ru:'Вход пока недоступен. Все инструменты доступны без авторизации.',
  zh:'暂未开放登录。你仍可作为访客使用所有工具。',
  ja:'ログインはまだご利用いただけません。ゲストでもすべてのツールを利用できます。',
  ar:'تسجيل الدخول غير متاح بعد. يمكنك استخدام جميع الأدوات كضيف.'
};
function closed(req){
  const language=(req.headers.get('Accept-Language')||'').slice(0,2).toLowerCase();
  const lang=Object.hasOwn(closedMessage,language)?language:'en';
  const [title,,guest]=languages[lang];
  return new Response(`<!doctype html><html lang="${lang}" dir="${lang==='ar'?'rtl':'ltr'}">
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Codex Calcs</title><link rel="stylesheet" href="/account.css">
<main id="entry"><section class="panel"><header>Codex Calcs</header>
<h1>${title}</h1><p>${closedMessage[lang]}</p>
<a href="https://unified-codex.github.io/Codex-Calculators/?guest=1">${guest}</a></section></main></html>`,
  {status:503,headers:{...headers(),'Content-Type':'text/html; charset=utf-8','Vary':'Accept-Language'}});
}
const config=env=>['google','discord'].filter(p=>(env.PROVIDERS||'').split(',').includes(p));
const object=async(env,prefix,id)=>env.VAULT.getByName(prefix+':'+await digest(id));
async function authorize(env,provider,tool,challenge) {
  const id=random(),verifier=random(),until=Date.now()+600000;
  const target=await object(env,'flow',id);
  await target.save('flow',{until,verifier,provider,tool,challenge},until);
  const params=new URLSearchParams({provider,redirect_to:env.ORIGIN+'/callback',
    code_challenge:await digest(verifier),code_challenge_method:'s256'});
  const url=env.SUPABASE_URL+'/auth/v1/authorize?'+params;
  const r=challenge?redirect(url):json(200,{url});
  r.headers.set('Set-Cookie',set(flowCookie,id,600));
  return r;
}
async function create(env,result,tool,pagesMode=false) {
  const id=random();
  const target=await object(env,'session',id);
  await target.save('session',result.record,result.record.until);
  if(pagesMode) {
    const response=json(200);
    response.headers.set('Set-Cookie',partition(id,lifetime));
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
  if(!flow || !config(env).includes(flow.provider) || url.searchParams.has('error') ||
     url.searchParams.getAll('code').length!==1 || !/^[\w-]{20,256}$/.test(code||'')) return failure();
  const result=await exchange(env,code,flow);
  if(!result.record) return failure();
  if(flow.challenge) {
    // Never expose a provider token or a reusable session handle to Pages.
    const ticket=random(),until=Date.now()+60000;
    const handoff=await object(env,'handoff',ticket);
    await handoff.save('flow',{until,challenge:flow.challenge,record:result.record},until);
    return redirect(returnTo(env,flow.tool)+'#finish='+ticket,[set(flowCookie,'',0)]);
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
  const legal=['/privacy.html','/terms.html'].includes(path);
  if(env.ENABLED!=='yes' ||
     !/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(env.SUPABASE_URL) ||
     !/^sb_publishable_[A-Za-z0-9_-]{20,}$/.test(env.SUPABASE_PUBLISHABLE_KEY) ||
     !env.LOGIN || !env.TRAFFIC ||
     !env.VAULT || !config(env).length) {
    if(req.method==='GET' && path==='/') return closed(req);
    if(req.method!=='GET' || (!legal && path!=='/account.css')) return json(503);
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
    if(!proof(challenge)||!config(env).includes(provider)||(tool!==null&&!tools.has(tool)))return bad();
    return authorize(env,provider,tool,challenge);
  }
  if(!path.startsWith('/api/')) {
    if(req.method!=='GET')return json(404);
    if(path==='/'||path==='/tools.html') {
      const dest=returnTo(env,url.searchParams.get('tool'));
      return redirect(dest+(url.searchParams.has('error')?'&error=signin':''));
    }
    if(!legal&&!['/account.css','/account-manifest.json','/icon-192.png','/icon-512.png','/apple-touch-icon.png'].includes(path))return json(404);
    const res=await env.ASSETS.fetch(new Request(url.origin+path));
    if(res.status!==200)return json(404);
    const h=headers();
    h['Content-Type']=res.headers.get('Content-Type')||'application/octet-stream';
    h['Cache-Control']='public, max-age=3600';
    return new Response(res.body,{headers:h});
  }
  const fromPages=req.headers.get('Origin')===new URL(pages(env)).origin;
  if(req.method!=='POST' || (!fromPages&&(req.headers.get('Origin')!==env.ORIGIN ||
     (req.headers.has('Sec-Fetch-Site') && req.headers.get('Sec-Fetch-Site')!=='same-origin'))) ||
     req.headers.get('X-Codex')!=='1' || req.headers.get('Content-Type')!=='application/json' || url.search) return bad();
  const op=path.slice(5);
  if(!(await env.TRAFFIC.limit({key:ip})).success) return json(429);
  if((op==='oauth'&&fromPages)||(op==='claim'&&!fromPages))return bad();
  if(!['options','claim','oauth','load','save','logout','delete'].includes(op)) return json(404);
  const body=await parse(req,op==='save'?210000:2048);
  if(!body) return json(400);
  const providers=config(env);
  if(op==='options') return json(200,{providers});
  if(['load','save','logout','delete'].includes(op)) {
    const id=read(req,fromPages?pagesCookie:sessionCookie);
    if(!id) return json(401);
    if(op==='delete' && (body.confirmation!=='DELETE'||typeof body.binding!=='string'||Object.keys(body).length!==2)) return json(400);
    if(op==='save' && !valid(body.prefs)) return json(400);
    const target=await object(env,'session',id);
    const result=await target.run(op,body);
    if(result.status!==200) return json(result.status);
    if(op==='logout'||op==='delete') {
      if(fromPages) {
        const out=json(200);
        out.headers.set('Set-Cookie',partition('',0));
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
    const {prefs,revision,binding,owner}=result;
    return json(200,{prefs,revision,binding,owner});
  }
  if(!(await env.LOGIN.limit({key:ip})).success) return json(429);
  if(op==='claim') {
    if(!proof(body.ticket)||!proof(body.verifier))return bad();
    const handoff=await object(env,'handoff',body.ticket);
    const result=await handoff.consume();
    if(!result||result.challenge!==await digest(body.verifier))return bad();
    return create(env,result,null,true);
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
  const origin=new URL(pages(env)).origin;
  const trusted=req.headers.get('Origin')===origin&&url.origin===env.ORIGIN&&
    /^\/api\/(?:options|claim|load|save|logout|delete)$/.test(url.pathname)&&!url.search;
  let response;
  try {
    if(trusted&&req.method==='OPTIONS') {
      response=new Response(null,{status:204,headers:{
        'Access-Control-Allow-Headers':'Content-Type, X-Codex','Access-Control-Allow-Methods':'POST',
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
