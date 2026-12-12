import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fake} from './fixture.mjs';
import {handle} from './routes.mjs';
import {keys,valid,merge} from './preferences.mjs';
import {random} from './identity.mjs';
import {languages} from './words.mjs';
const cookie=res=>res.headers.get('Set-Cookie').split(';')[0];

test('fail closed on missing settings, incorrect host, insecure requests and elevated keys',async()=>{
  const {env,origin}=fake();
  for(const invalid of [{ENABLED:undefined},{SUPABASE_PUBLISHABLE_KEY:random()},{ALIAS_KEY:''},{LOGIN:null},{ORIGIN:origin+'.invalid'}])
    assert.equal((await handle(new Request(origin),{...env,...invalid})).status,503);
  assert.equal((await handle(new Request(origin.replace('https','http')) ,env)).status,503);
});
test('deny foreign origins, sandbox, forged requests, large input and throttled logins',async()=>{
  const {api,env}=fake();
  for(const headers of [{Origin:'null'},{Origin:'https://example.invalid'},{'Sec-Fetch-Site':'cross-site'},{'X-Codex':''},{'Content-Type':'text/plain'}])
    assert.equal((await api('login',{},'',headers)).status,403);
  assert.equal((await api('load',{x:'a'.repeat(3000)})).status,400);
  assert.equal((await api('load')).status,401);
  env.LOGIN.limit=()=>({success:false});
  assert.equal((await api('login')).status,429);
});
test('only opaque host cookie crosses boundary, no provider errors or tokens',async()=>{
  const {api,email,password,issued,env}=fake();
  const wrong=await api('login',{id:email,password:random()});
  assert.equal(wrong.status,401);assert.equal(await wrong.text(),'{}');
  const ok=await api('login',{id:email,password});
  assert.equal(ok.status,200);assert.equal(await ok.text(),'{}');
  assert.equal(ok.headers.get('cache-control'),'private, no-store');
  assert.equal(ok.headers.has('access-control-allow-origin'),false);
  assert.ok(/^__Host-codex=[\w-]{43}; Secure; HttpOnly; SameSite=Lax; Path=\/; Max-Age=/.test(ok.headers.get('set-cookie')));
  const data=await (await api('load',{},cookie(ok))).text();
  for(const secret of [env.ALIAS_KEY,env.SUPABASE_PUBLISHABLE_KEY,email,password,...issued.keys()])
    assert.ok(!data.includes(secret) && !cookie(ok).includes(secret));
});
test('separate sessions, encrypted alias lookup, stale writes and logout invalidation',async()=>{
  const {api,email,password}=fake();
  const sign=async id=>cookie(await api('login',{id,password}));
  const a=await sign(email), b=await sign(random()+'@example.invalid');
  const load=async c=>(await api('load',{},c)).json();
  const first=await load(a),second=await load(b);
  const alias=random().slice(0,10).toLowerCase().replaceAll('-','_');
  assert.equal((await api('alias',{alias,binding:first.binding},a)).status,200);
  assert.equal((await api('alias',{alias,binding:second.binding},b)).status,409);
  const prefs={'rc-pal':'gold'},post={...first,prefs};
  assert.equal((await api('save',post,b)).status,401);
  assert.equal((await api('save',post,a)).status,200);
  assert.equal((await api('save',post,a)).status,409);
  assert.deepEqual((await load(b)).prefs,{});
  const other=await sign(alias);
  assert.deepEqual((await load(other)).prefs,prefs);
  const update={...await load(a),prefs:{'rc-pal':'red'}};
  assert.equal((await api('save',update,a)).status,200);
  assert.equal((await api('save',update,a)).status,409);
  assert.equal((await api('logout',first,a)).status,200);
  assert.equal((await api('load',{},a)).status,401);
  assert.equal((await api('load',{},other)).status,200);
});
test('PKCE verifier remains private and callbacks are browser-bound and single use',async()=>{
  const {api,env,origin}=fake();
  const r=await api('oauth',{provider:'discord'}), url=new URL((await r.json()).url);
  assert.equal(url.searchParams.get('redirect_to'),origin+'/callback');
  assert.equal(url.searchParams.get('code_challenge_method'),'s256');
  assert.equal(url.searchParams.has('code_verifier'),false);
  const cb=async c=>handle(new Request(origin+'/callback?code='+random(),{headers:{cookie:c}}),env);
  assert.equal((await cb('')).headers.get('location'),'/?error=signin');
  assert.equal((await cb(cookie(r))).headers.get('location'),'/');
  assert.equal((await cb(cookie(r))).headers.get('location'),'/?error=signin');
  env.PROVIDERS='google';
  assert.equal((await api('oauth',{provider:'discord'})).status,403);
  assert.equal((await api('signup')).status,403);
});
test('signup requires confirmation and resetting invalidates all earlier sessions',async()=>{
  const {api,email,password}=fake(),id=email,otp=String(crypto.getRandomValues(new Uint32Array(1))[0]%900000+100000);
  for(const action of ['signup','forgot']) {
    const r=await api(action,{id,password});
    assert.equal(r.status,202);assert.ok(!r.headers.has('Set-Cookie'));
  }
  const a=cookie(await api('verify',{id,otp})),b=cookie(await api('login',{id,password}));
  assert.equal((await api('load',{},a)).status,200);
  assert.equal((await api('reset',{id,otp,password:random()})).status,200);
  assert.equal((await api('load',{},a)).status,401);
  assert.equal((await api('load',{},b)).status,401);
});
test('expiry and failed refresh clear the server session',async()=>{
  const {api,email,password,stores}=fake();
  const c=cookie(await api('login',{id:email,password}));
  const store=[...stores.values()].find(s=>s.get('session'));
  const record=store.get('session');
  record.expires=0;
  const token=record.token;
  assert.equal((await api('load',{},c)).status,200);
  assert.ok(token!==store.get('session').token);
  record.expires=0;
  globalThis.fetch=async()=>Response.json({},{status:400});
  assert.equal((await api('load',{},c)).status,401);
  assert.ok(!store.get('session'));
});
test('account artifacts contain no server credentials or guest service worker',()=>{
  const sources=['routes.mjs','worker.mjs','identity.mjs','account.html','account.css','account.mjs','preferences.mjs','bridge.js','words.mjs','wrangler.jsonc'];
  for(const source of sources){
    const body=fs.readFileSync(new URL('./'+source,import.meta.url),'utf8');
    assert.ok(!/(?:sb_(?:publishable|secret)_[\w-]{15,}|eyJ[\w-]{10,}\.[\w-]{8,}|-----BEGIN .*PRIVATE KEY|https:\/\/[a-z0-9]{20}\.supabase\.co|(?:password|access_token|refresh_token|client_secret|api_key)\s*[:=]\s*['"][^'"]{5,}['"])/i.test(body),source);
  }
  const manifest=JSON.parse(fs.readFileSync(new URL('../build-assets.json',import.meta.url),'utf8'));
  assert.ok(manifest.assets.every(p=>!p.startsWith('accounts/')));
});
test('field policy, merge and translations',()=>{
  for(const key of keys)assert.ok(fs.readFileSync(new URL('./schema.sql',import.meta.url),'utf8').includes("'"+key+"'"));
  assert.ok(valid({'rc-pal':'','codex-calcs-weekly-tracker-v1':'{"counts":{"test":1}}'}));
  for(const key of ['email','login','private-audio','codex-portau','feedback','__proto__'])assert.ok(!valid({[key]:'x'}));
  for(const value of ['{"token":"x"}','{"__proto__":{}}','{"a":"<b>"}','x'.repeat(210000)])assert.ok(!valid({'codex-dashboard-v1':value}));
  const local={'rc-pal':'red'},remote={'rc-pal':'gold','rc-pal-manual':'1'};
  assert.deepEqual(merge({},local,remote),{prefs:{...remote,...local},conflicts:['rc-pal']});
  assert.deepEqual(merge(local,{},remote).conflicts,['rc-pal']);
  assert.deepEqual(merge(local,local,remote),{prefs:remote,conflicts:[]});
  for(const words of Object.values(languages))assert.equal(words.length,33);
});
