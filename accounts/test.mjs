import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {publicRotations,rotations} from './rotations.mjs';
import {fetchSnapshots,supplement} from './rotation-recovery.mjs';
import {fake,sizedSetups} from './fixture.mjs';
import {handle} from './routes.mjs';
import {keys,valid,validSnapshot,merge,audioKey,honorsKey,fissureKey,groupKey} from './preferences.mjs';
import {digest,random,deviceLifetime,cleanPortau} from './identity.mjs';
import {languages,storageLabels,handleLabels} from './words.mjs';
import {inboxWords} from './share-words.mjs';
import {moveText} from './move-text.mjs';
const cookie=res=>res.headers.getSetCookie()[0].split(';')[0];

test('account move actions and proof notices cover every language',()=>{
  const en=moveText('en');
  for(const lang of Object.keys(languages)){
    const labels=moveText(lang);
    assert.equal(labels.move===en.move,lang==='en',lang);
    for(const [k,value] of Object.entries(labels)){
      assert(value?.trim(),lang+' '+k);
      assert.deepEqual(value.match(/\{\w+\}/g),en[k].match(/\{\w+\}/g),lang+' '+k);
    }
  }
});
test('dual-host OAuth is closed to other clients, binds tickets and cancels on the initiating site',async()=>{
  const {api,env,origin,authorize,callback}=fake();
  const root='https://unified-tools.com',pages='https://unified-codex.github.io';
  const get=path=>handle(new Request(origin+path),env);
  for(const Origin of [root,pages,root+'.invalid','https://www.unified-tools.com','http://unified-tools.com',
    'https://preview.workers.dev','null',root+':8080']){
    const trusted=[root,pages].includes(Origin);
    const r=await handle(new Request(origin+'/api/load',{method:'OPTIONS',headers:{Origin}}),env);
    assert.equal(r.status,trusted?204:403);
    assert.equal(r.headers.get('Access-Control-Allow-Origin'),trusted?Origin:null);
    assert.equal((await api('options',{},'',{Origin})).status,trusted?200:403);
  }
  const base='/start?provider=discord&challenge='+await digest(random());
  for(const suffix of ['&site=www','&site=https://other.invalid','&site=root&site=pages','&move=1',
    '&site=root&redirect=other','&site=root&move=true','&site=root&tool=bad']){
    assert.equal((await get(base+suffix)).status,403);
  }
  const start=await get(base+'&site=root&move=1&tool=weekly');
  const stopped=await callback(origin+'/callback?error=denied&extra=untrusted',cookie(start));
  assert.equal(stopped.headers.get('Location'),root+'/?account=1&tool=weekly&move=1&error=signin');
  for(const [site,other] of [['root',pages],['pages',root]]){
    const verifier=random();
    const started=await get('/start?provider=discord&site='+site+'&challenge='+await digest(verifier));
    const r=await callback(authorize(started.headers.get('Location'),random()),cookie(started));
    const dest=new URL(r.headers.get('Location'));
    assert.equal(dest.origin,site==='root'?root:pages);
    assert.equal(dest.search,'?account=1');
    assert.equal((await api('claim',{ticket:dest.hash.slice(8),verifier},'',{Origin:other})).status,403);
  }
});
test('same save, separate sessions, owner proof before a move, conditional updates and logout',async()=>{
  const {api,env,origin,authorize,callback,users,rows}=fake();
  const pages={Origin:'https://unified-codex.github.io'},root={Origin:'https://unified-tools.com'};
  const id=random(),challenge=crypto.randomUUID();
  async function login(headers,user,move,provider='google'){
    const site=headers===root?'root':'pages';
    const verifier=random(),proof=await digest(verifier);
    const start=await handle(new Request(origin+'/start?site='+site+'&provider='+provider+'&challenge='+proof+(move?'&move=1':'')),env);
    const r=await callback(authorize(start.headers.get('Location'),user),cookie(start));
    const dest=new URL(r.headers.get('Location'));
    assert.equal(dest.origin,headers.Origin);
    assert.equal(dest.searchParams.has('move'),!!move);
    return api('claim',{ticket:dest.hash.slice(8),verifier,...move},'',headers);
  }
  const original=cookie(await login(pages,id));
  const old=(op,body)=>api(op,body,original,pages);
  const {binding}=await (await old('load')).json();
  const prefs={'rc-pal':'gold','codex-arbitrations-v1':'{"favorites":["Cerberus"]}'};
  assert.equal((await old('save',{binding,revision:null,prefs})).status,200);
  const before=await (await old('load',{challenge,moving:true})).json();
  assert.equal(before.move.provider,'google');
  assert.notEqual(before.move.identity,before.owner);
  assert.notEqual(before.move.identity,(await (await old('load',{challenge:crypto.randomUUID(),moving:true})).json()).move.identity);
  const proof={challenge,identity:before.move.identity};
  users.get(id).identities.push({provider:'discord'});
  for(const attempt of [await login(root,random(),proof),await login(root,id,proof,'discord'),
    await login(root,id,{...proof,identity:random()}),await login(root,id,{})]){
    assert.equal(attempt.status,409);
    assert(!attempt.headers.has('Set-Cookie'));
  }
  const ok=await login(root,id,proof);
  assert.equal(ok.status,200);
  assert.match(ok.headers.get('Set-Cookie'),/^__Host-codex-root=[\w-]{43}; Secure; HttpOnly; SameSite=None; Partitioned;/);
  const next=cookie(ok);
  assert.equal((await api('load',{},original.replace('-pages=','-root='),root)).status,401);
  assert.equal((await api('load',{},next.replace('-root=','-pages='),pages)).status,401);
  const current=(op,body)=>api(op,body,next,root);
  const after=await (await current('load',{challenge:crypto.randomUUID(),moving:true,moveChallenge:challenge})).json();
  assert.deepEqual(after.move,before.move);
  assert.deepEqual(after.prefs,prefs);
  assert.notEqual(after.binding,binding);
  assert.notEqual(after.owner,before.owner);
  assert.equal(after.revision,before.revision);
  assert.equal((await current('save',{binding:after.binding,revision:after.revision,prefs:{...prefs,'rc-pal':'red'}})).status,200);
  assert.equal((await old('save',{binding,revision:before.revision,prefs})).status,409);
  assert.equal((await current('logout',{binding:after.binding})).status,200);
  assert.equal((await current('load')).status,401);
  assert.equal((await (await old('load')).json()).prefs['rc-pal'],'red');
  assert.equal(rows.size,1);
});

test('fail closed on missing settings, incorrect host, insecure requests and elevated keys',async()=>{
  const {env,origin}=fake();
  for(const invalid of [{ENABLED:undefined},{SUPABASE_PUBLISHABLE_KEY:random()},{PROVIDERS:'email'},{LOGIN:null},{ORIGIN:origin+'.invalid'}])
    assert.equal((await handle(new Request(origin+'/api/options'),{...env,...invalid})).status,503);
  assert.equal((await handle(new Request(origin.replace('https','http')) ,env)).status,503);
});
test('old site links only redirect to Pages, even when sign-in is disabled',async()=>{
  const {env,origin,api}=fake();
  const home='https://unified-codex.github.io/Codex-Calculators/';
  for(const ENABLED of ['yes','no'])for(const path of ['/','/index.html','/account.html','/tools.html']){
    const r=await handle(new Request(origin+path+'?next=wrong&tool=unknown'),{...env,ENABLED});
    assert.equal(r.status,303);
    assert.equal(r.headers.get('Location'),home);
    assert.match(r.headers.get('Cache-Control'),/no-store/);
    assert.equal(r.headers.get('Set-Cookie'),null);
    assert.equal(await r.text(),'');
  }
  delete env.ENABLED;
  for(const path of ['/account.mjs','/callback','/api/options','/api/load']){
    const r=await handle(new Request(origin+path),env);
    assert.equal(r.status,503);
    assert.deepEqual(await r.json(),{});
  }
  assert.equal((await api('oauth',{provider:'google'})).status,503);
});
test('deny foreign origins, sandbox, forged requests, large input and throttled logins',async()=>{
  const {api,env}=fake();
  for(const headers of [{Origin:'null'},{Origin:'https://example.invalid'},{'Sec-Fetch-Site':'cross-site'},{'X-Codex':''},{'Content-Type':'text/plain'}])
    assert.equal((await api('oauth',{},'',headers)).status,403);
  assert.equal((await api('load',{x:'a'.repeat(3000)})).status,400);
  assert.equal((await api('load')).status,401);
  env.LOGIN.limit=()=>({success:false});
  assert.equal((await api('oauth')).status,429);
});
test('only Google and Discord can start a sign-in and old routes are absent',async()=>{
  const {api,env}=fake();
  env.PROVIDERS='password,google,discord,other';
  assert.deepEqual((await (await api('options')).json()).providers,['google','discord']);
  for(const path of ['login','signup','reset','forgot','verify','alias'])assert.equal((await api(path)).status,404);
  for(const provider of ['email','password','other'])assert.equal((await api('oauth',{provider})).status,403);
  assert.equal((await api('oauth',{provider:'google',redirect:'any'})).status,403);
  env.PROVIDERS='google';
  assert.equal((await api('oauth',{provider:'discord'})).status,403);
  for(const path of ['account.mjs','account.html','words.mjs','identity.mjs','routes.mjs','worker.mjs']){
    const source=fs.readFileSync(new URL('./'+path,import.meta.url),'utf8');
    assert.doesNotMatch(source,/password|forgot|signup|ALIAS_KEY|otp|<input[^>]+type="email"/i,path);
    // The optional public name is display text, never a sign-in method.
    if(path!=='words.mjs')assert.doesNotMatch(source,/username/i,path);
    else for(const words of Object.values(languages))assert.doesNotMatch(words.join('|'),/username/i);
  }
});
test('only opaque host cookie crosses boundary, no provider errors, addresses or tokens',async()=>{
  const {api,sign,users,issued,refresh,env}=fake();
  for(const provider of ['google','discord']){
    const id=random(),ok=await sign(id,provider);
    assert.equal(ok.status,303);assert.equal(await ok.text(),'');
    assert.equal(ok.headers.get('location'),'/?signed-in=1');
    assert.equal(ok.headers.get('cache-control'),'private, no-store');
    assert.equal(ok.headers.has('access-control-allow-origin'),false);
    assert.ok(/^__Host-codex=[\w-]{43}; Secure; HttpOnly; SameSite=Lax; Path=\/; Max-Age=/.test(ok.headers.getSetCookie()[0]));
    const data=await (await api('load',{},cookie(ok))).text();
    for(const secret of [env.SUPABASE_PUBLISHABLE_KEY,users.get(id).email,...refresh.keys(),...issued.keys()])
      assert.ok(!data.includes(secret) && !cookie(ok).includes(secret));
  }
});
test('upstream redirects and network failures leave the callback without creating a session',async()=>{
  for(const provider of ['google','discord']){
    for(const status of [301,302,303,307,308,null]){
      const {sign}=fake();
      let requests=0,mode;
      globalThis.fetch=async(url,options)=>{
        requests++;
        mode=options.redirect;
        if(!status)throw new Error('temporary connection failure');
        return Response.redirect('https://other.invalid/',status);
      };
      const response=await sign(random(),provider);
      assert.equal(requests,1);
      assert.equal(mode,'manual');
      assert.equal(response.status,303);
      assert.equal(response.headers.get('location'),'/?error=signin');
      assert.equal(response.headers.get('referrer-policy'),'no-referrer');
      assert.equal(response.headers.getSetCookie().length,1);
      assert.match(response.headers.get('set-cookie'),/^__Host-pkce=; .*Max-Age=0$/);
    }
  }
});
test('separate sessions, stale writes and logout invalidation',async()=>{
  const {api,sign}=fake();
  const one=random(),a=cookie(await sign(one)),b=cookie(await sign(random(),'discord'));
  const load=async c=>(await api('load',{},c)).json();
  const first=await load(a);
  const prefs={'rc-pal':'gold'},post={...first,prefs};
  assert.equal((await api('save',post,b)).status,401);
  assert.equal((await api('save',post,a)).status,200);
  assert.equal((await api('save',post,a)).status,409);
  assert.deepEqual((await load(b)).prefs,{});
  const other=cookie(await sign(one));
  assert.deepEqual((await load(other)).prefs,prefs);
  const update={...await load(a),prefs:{'rc-pal':'red'}};
  assert.equal((await api('save',update,a)).status,200);
  assert.equal((await api('save',update,a)).status,409);
  assert.equal((await api('logout',first,a)).status,200);
  assert.equal((await api('load',{},a)).status,401);
  assert.equal((await api('load',{},other)).status,200);
});
test('PKCE is browser-bound and one-use, including cancelled and mismatched flows',async()=>{
  const {api,env,authorize,callback,stores}=fake();
  async function flow(identity,confirmed){
    const response=await api('oauth',{provider:'discord'});
    const url=authorize((await response.json()).url,random(),identity,confirmed);
    return [url,cookie(response)];
  }
  const fail=async (...args)=>{
    const r=await callback(...args);
    assert.equal(r.headers.get('location'),'/?error=signin');
    assert.ok(!r.headers.get('set-cookie').includes('__Host-codex'));
  };
  const [url,c]=await flow();
  await fail(url,'');
  assert.equal((await callback(url,c)).headers.get('location'),'/?signed-in=1');
  await fail(url,c);
  await fail(...await flow('google'));
  await fail(...await flow('discord',false));
  const [cancelled,cc]=await flow();
  await fail(env.ORIGIN+'/callback?error=access_denied',cc);
  await fail(cancelled,cc);
  const [other]=await flow(),[,different]=await flow();
  await fail(other,different);
  const expired=await flow();
  for(const store of stores.values())if(store.get('flow'))store.get('flow').until=0;
  await fail(...expired);
});
test('expiry and failed refresh clear the server session',async()=>{
  const {api,sign,stores}=fake();
  const c=cookie(await sign(random()));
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
test('startup overlaps reads after refresh and withholds preferences until identity is verified',{timeout:4000},async()=>{
  const {api,sign,stores,rows,users}=fake();
  const id=random(),c=cookie(await sign(id));
  const record=[...stores.values()].find(s=>s.get('session')).get('session');
  const old=record.token,preferences={'rc-pal':'gold'};
  rows.set(users.get(id).id,{revision:crypto.randomUUID(),preferences});
  record.expires=0;
  const original=globalThis.fetch,calls=[],tokens=[];
  const gates=Object.fromEntries(['refresh','auth','preferences'].map(key=>[key,Promise.withResolvers()]));
  const started=Object.fromEntries(Object.keys(gates).map(key=>[key,Promise.withResolvers()]));
  const readDone=Promise.withResolvers();
  globalThis.fetch=async(url,options)=>{
    const path=new URL(url).pathname;
    const key=path==='/auth/v1/token'?'refresh':path==='/auth/v1/user'?'auth':'preferences';
    calls.push(key);started[key].resolve();
    if(key!=='refresh')tokens.push(options.headers.Authorization);
    await gates[key].promise;
    const response=await original(url,options);
    if(key==='preferences')readDone.resolve();
    return response;
  };
  let finished=false;
  const pending=api('load',{challenge:crypto.randomUUID()},c).then(response=>{finished=true;return response});
  try{
    await started.refresh.promise;
    assert.deepEqual(calls,['refresh']);
    gates.refresh.resolve();
    await Promise.all([started.auth.promise,started.preferences.promise]);
    assert.notEqual(record.token,old);
    assert.deepEqual(tokens,['Bearer '+record.token,'Bearer '+record.token]);
    gates.preferences.resolve();await readDone.promise;
    await new Promise(setImmediate);
    assert.equal(finished,false,'Account data must wait for identity verification');
    gates.auth.resolve();
    const response=await pending;
    assert.equal(response.status,200);
    assert.match(response.headers.get('cache-control'),/no-store/);
    const header=response.headers.get('server-timing');
    assert.match(header,/^refresh;dur=\d+, identity;dur=\d+, settings;dur=\d+, vault;dur=\d+, service;dur=\d+$/);
    const [refresh,identity,settings,vault,service]=header.match(/\d+/g).map(Number);
    assert(vault>=service&&service>=Math.max(refresh,identity,settings));
    assert(!response.headers.has('timing-allow-origin'));
    assert(!response.headers.has('access-control-expose-headers'));
    const data=await response.json();
    assert.deepEqual(data.prefs,preferences);
    assert(!Object.hasOwn(data,'timing'));
    assert(!Object.hasOwn(data,'renewAfter'),'The same-origin legacy client gets no renewal hint');
    const write=await api('save',{binding:data.binding,revision:data.revision,prefs:preferences},c);
    assert.equal(write.status,200);
    assert(!write.headers.has('server-timing'));
  }finally{for(const gate of Object.values(gates))gate.resolve();await pending}
});
test('activity renewal accepts only a bound root session and returns no session data',async t=>{
  const {api,env,origin,root,auth,binding,store}=await signedPortau();
  const renew=(body={binding},headers=root)=>api('renew',body,auth,headers);
  for(const Origin of [root.Origin,'https://unified-codex.github.io',origin,'null',root.Origin+'.invalid']){
    const r=await handle(new Request(origin+'/api/renew',{method:'OPTIONS',headers:{Origin}}),env);
    assert.equal(r.status,Origin===root.Origin?204:403);
    assert.equal(r.headers.get('access-control-allow-origin'),Origin===root.Origin?Origin:null);
    if(Origin!==root.Origin)assert.equal((await renew({binding},{Origin})).status,403);
  }
  for(const headers of [{'Content-Type':'text/plain'},{'X-Codex':''}])
    assert.equal((await renew({binding},{...root,...headers})).status,403);
  for(const body of [{},{binding:1},{binding:null},{binding:'x'},{binding,force:true},{binding,expires:0}])
    assert.equal((await renew(body)).status,400);
  assert.equal((await api('renew',{binding},'',root)).status,401);
  assert.equal((await renew({binding:random()})).status,401);
  const record=store.get('session'),before={...record};
  const fresh=await renew(),data=await fresh.json();
  assert.deepEqual(Object.keys(data),['renewAfter']);
  assert(Number.isSafeInteger(data.renewAfter)&&data.renewAfter>0&&data.renewAfter<=3540000);
  assert.match(fresh.headers.get('cache-control'),/private, no-store/);
  for(const field of ['set-cookie','server-timing','timing-allow-origin','access-control-expose-headers'])
    assert(!fresh.headers.has(field),field);
  assert.deepEqual(record,before,'Early requests cannot force token rotation');
  for(const op of ['load','save']){
    const r=await api(op,op==='save'?{binding,prefs:{},revision:null}:{},auth,root);
    assert.equal(r.status,200);
    const {renewAfter}=await r.json();
    assert(Number.isSafeInteger(renewAfter)&&renewAfter>0&&renewAfter<=data.renewAfter);
  }
  // Verification may straddle the last-minute boundary. Keep the next
  // action armed without forcing a second grant or changing the login.
  let now=Date.now();
  t.mock.method(Date,'now',()=>now);
  record.expires=now+60100;
  const fetch=globalThis.fetch;
  t.mock.method(globalThis,'fetch',(...args)=>{now+=200;return fetch(...args)});
  assert.equal((await (await api('load',{},auth,root)).json()).renewAfter,1);
  assert.equal(record.token,before.token);
  env.TRAFFIC.limit=()=>({success:false});
  assert.equal((await renew()).status,429);
});

// Load the actual entry points in Node, replacing Cloudflare's base class.
function workerURL(file=new URL('./worker.mjs',import.meta.url)){
  const source=fs.readFileSync(file,'utf8')
    .replace("import {DurableObject} from 'cloudflare:workers';",
      'class DurableObject {constructor(ctx,env){this.ctx=ctx;this.env=env}}')
    .replace(/from '(\.[^']+)'/g,(_,path)=>{
      const dependency=new URL(path,file);
      return "from '"+(path.endsWith('/worker.mjs')?workerURL(dependency):dependency.href)+"'";
    });
  return 'data:text/javascript;base64,'+Buffer.from(source).toString('base64');
}
// The default HTTP fixture does not serialize requests. Implement just the
// event gate here to exercise the real vault's use of blockConcurrencyWhile.
async function serialVault(env,storage){
  const {AccountVault}=await import(workerURL());
  let tail=Promise.resolve();
  return new AccountVault({storage,blockConcurrencyWhile(task){
    const next=tail.then(task);tail=next.catch(()=>{});return next;
  }},env);
}
test('racing active tabs rotate once, keep the old login deadline and still verify every read',{timeout:4000},async()=>{
  const {api,env,root,auth,binding,store}=await signedPortau();
  const record=store.get('session'),old=record.token,oldRefresh=record.refresh;
  record.expires=Date.now()+30000;
  record.signedAt-=2*86400000;record.until-=2*86400000;store.setAlarm(record.until);
  const {signedAt,until}=record;
  const vault=await serialVault(env,store);
  env.VAULT.getByName=()=>vault;
  const gate=Promise.withResolvers(),started=Promise.withResolvers();
  const original=globalThis.fetch,calls=[];
  globalThis.fetch=async(url,options)=>{
    const path=new URL(url).pathname;
    calls.push(path);
    if(path==='/auth/v1/token'){
      started.resolve();await gate.promise;
    }else assert.equal(options.headers.Authorization,'Bearer '+record.token);
    return original(url,options);
  };
  const renew=()=>api('renew',{binding},auth,root);
  const first=renew();
  await started.promise;
  const second=renew();
  await new Promise(setImmediate);
  try{assert.deepEqual(calls,['/auth/v1/token'])}finally{gate.resolve()}
  for(const r of await Promise.all([first,second])){
    assert.equal(r.status,200);
    assert(!r.headers.has('set-cookie'));
    const body=await r.json();
    assert.deepEqual(Object.keys(body),['renewAfter']);
    assert(body.renewAfter>0);
  }
  assert.deepEqual(calls,['/auth/v1/token','/auth/v1/user','/auth/v1/user']);
  assert.notEqual(record.token,old);
  assert.notEqual(record.refresh,oldRefresh);
  assert.equal(record.until,until);
  assert.equal(record.signedAt,signedAt);
  assert.equal(store.get('alarm'),until);
  assert.equal((await api('delete',{binding,confirmation:'DELETE'},auth,root)).status,412);
  const read=await api('load',{challenge:crypto.randomUUID()},auth,root);
  assert.equal(read.status,200);
  assert.deepEqual(calls.slice(-2).sort(),['/auth/v1/user','/rest/v1/calculator_settings']);
  assert.equal(calls.filter(path=>path==='/auth/v1/token').length,1);
  assert.equal((await api('logout',{binding},auth,root)).status,200);
  assert.equal((await renew()).status,401);
});
test('activity renewal fails closed on expired sessions, bad grants, throttling or rejected identities',async()=>{
  for(const failure of ['expired','grant','identity','mismatch','limited','outage']){
    const {api,auth,binding,root,store}=await signedPortau();
    const record=store.get('session'),original=globalThis.fetch,paths=[];
    record.expires=0;
    if(failure==='expired')record.until=Date.now()-1;
    globalThis.fetch=async(url,options)=>{
      const path=new URL(url).pathname;
      paths.push(path);
      if(failure==='grant')return Response.json({},{status:400});
      if(failure==='limited')return Response.json({},{status:429});
      if(failure==='outage')throw Error('Provider unreachable');
      if(path==='/auth/v1/user'){
        if(failure==='mismatch')return Response.json({id:crypto.randomUUID()});
        return Response.json({},{status:401});
      }
      return original(url,options);
    };
    const r=await api('renew',{binding},auth,root);
    assert.equal(r.status,failure==='limited'?429:failure==='outage'?503:401);
    assert.deepEqual(await r.json(),{});
    assert(!r.headers.has('set-cookie')&&!r.headers.has('server-timing'));
    assert.equal(!!store.get('session'),['limited','outage'].includes(failure));
    assert.deepEqual(paths,failure==='expired'?[]:['identity','mismatch'].includes(failure)?
      ['/auth/v1/token','/auth/v1/user']:['/auth/v1/token']);
  }
});
test('account runtime mirrors the deployed compatibility settings with an isolated provider',()=>{
  const deployed=JSON.parse(fs.readFileSync(new URL('./wrangler.jsonc',import.meta.url),'utf8'));
  const runtime=fs.readFileSync(new URL('./runtime-test.capnp',import.meta.url),'utf8');
  const dates=[...runtime.matchAll(/compatibilityDate\s*=\s*"([^"]+)"/g)].map(m=>m[1]);
  assert.deepEqual(dates,[deployed.compatibility_date,deployed.compatibility_date]);
  assert.deepEqual(deployed.compatibility_flags||[],[]);
  assert.doesNotMatch(runtime,/compatibilityFlags/);
  assert.match(runtime,/network = \(allow = \[\]\)/);
  assert.match(runtime,/durableObjectStorage = \(inMemory = void\)/);
});
test('only new root sessions receive the configured placement hint',async()=>{
  const config=JSON.parse(fs.readFileSync(new URL('./wrangler.jsonc',import.meta.url),'utf8'));
  assert.ok([undefined,'default','wnam'].includes(config.vars.SESSION_LOCATION));
  for(const location of [undefined,'default','wnam','other']){
    const fixture=fake(),{env,sign,api,authorize,callback,origin}=fixture;
    env.SESSION_LOCATION=location;
    const lookup=env.VAULT.getByName.bind(env.VAULT),hints=[];
    env.VAULT.getByName=(name,options)=>{
      if(options)hints.push([name.split(':')[0],options]);
      return lookup(name);
    };
    // Same-origin and Pages logins must not inherit the new root policy.
    const legacy=cookie(await sign(random()));
    assert.equal((await api('load',{},legacy)).status,200);
    const pages={Origin:'https://unified-codex.github.io'},verifier=random();
    const start=await handle(new Request(origin+'/start?site=pages&provider=google&challenge='+await digest(verifier)),env);
    const result=await callback(authorize(start.headers.get('Location'),random()),cookie(start));
    const ticket=new URL(result.headers.get('Location')).hash.slice(8);
    const previous=cookie(await api('claim',{ticket,verifier},'',pages));
    assert.equal((await api('load',{},previous,pages)).status,200);
    assert.deepEqual(hints,[]);
    const {auth,root,binding}=await signedPortau(fixture);
    const expected=location==='wnam'?[['session',{locationHint:'wnam'}]]:[];
    assert.deepEqual(hints,expected);
    // A configuration change cannot move a live session or change its saves.
    env.SESSION_LOCATION=location==='wnam'?'default':'wnam';
    const prefs={'rc-pal':'gold'};
    const save=await api('save',{binding,revision:null,prefs},auth,root);
    assert.equal(save.status,200);
    const read=await api('load',{locationHint:'wnam'},auth,root);
    assert.deepEqual((await read.json()).prefs,prefs);
    assert.equal((await api('logout',{binding},auth,root)).status,200);
    assert.deepEqual(hints,expected);
  }
});
test('placement trial only hints new disposable sessions and refuses production bindings and writes',async()=>{
  const {default:worker,PlacementVault}=await import(workerURL(new URL('../scripts/account-placement.mjs',import.meta.url)));
  for(const location of ['default','wnam']){
    const {env,authorize}=fake(),hints=[];
    const app='https://ut-trial-app.example.workers.dev',origin=env.ORIGIN='https://ut-trial-api.example.workers.dev';
    const trial={TRIAL_APP:app,TRIAL_ORIGIN:origin,TRIAL_LOCATION:location,TRIAL_VAULT:{getByName(name,options){
      if(options)hints.push([name.split(':')[0],options]);
      return env.VAULT.getByName(name);
    }},TRIAL_SUPABASE_URL:env.SUPABASE_URL,TRIAL_SUPABASE_PUBLISHABLE_KEY:env.SUPABASE_PUBLISHABLE_KEY,
      PROVIDERS:env.PROVIDERS,LOGIN:env.LOGIN,TRAFFIC:env.TRAFFIC,ENABLED:'yes'};
    assert.deepEqual(new PlacementVault({},trial).env,{
      SUPABASE_URL:env.SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY:env.SUPABASE_PUBLISHABLE_KEY});
    const post=(op,body={},cookie='',extra={},Origin=app)=>worker.fetch(new Request(origin+'/api/'+op,{method:'POST',
      headers:{'X-Codex':'1','Content-Type':'application/json',Origin,Cookie:cookie},body:JSON.stringify(body)}),{...trial,...extra});
    for(const bad of [{TRIAL_APP:'https://unified-tools.com'},{TRIAL_LOCATION:'wrong'},{TRIAL_VAULT:null},
      {VAULT:env.VAULT},{SUPABASE_URL:env.SUPABASE_URL},{SUPABASE_PUBLISHABLE_KEY:env.SUPABASE_PUBLISHABLE_KEY}])
      assert.equal((await post('options',{},'',bad)).status,404);
    assert.equal((await post('options',{},'',{},'https://unified-tools.com')).status,404);
    for(const op of ['delete','save','portau'])assert.equal((await post(op)).status,404);
    const verifier=random();
    const start=await worker.fetch(new Request(origin+'/start?site=root&provider=discord&challenge='+await digest(verifier)),trial);
    const callback=authorize(start.headers.get('location'),random());
    const result=await worker.fetch(new Request(callback,{headers:{Cookie:cookie(start)}}),trial);
    const ticket=new URL(result.headers.get('location')).hash.slice(8);
    const auth=cookie(await post('claim',{ticket,verifier}));
    const read=await post('load',{},auth);
    assert.equal(read.status,200);
    const {binding}=await read.json();
    assert.equal((await post('logout',{binding},auth)).status,200);
    assert.deepEqual(hints,location==='wnam'?[['session',{locationHint:'wnam'}]]:[]);
  }
});
test('a fresh owner-scoped GET per launch keeps write and read headers separate',async()=>{
  const {api,env,auth,root,user,binding}=await signedPortau(),send=globalThis.fetch;
  const calls=[];
  globalThis.fetch=async(input,options)=>{
    const url=new URL(input);
    assert.equal(url.origin,env.SUPABASE_URL);
    assert.equal(options.cache,'no-store');
    assert.equal(options.redirect,'manual');
    assert.ok(options.headers.Authorization?.startsWith('Bearer '));
    assert.ok(options.headers.apikey===env.SUPABASE_PUBLISHABLE_KEY);
    if(options.method==='GET'){
      assert.equal(options.headers.Prefer,undefined);
      assert.equal(options.headers['Content-Type'],undefined);
      assert.equal(options.body,undefined);
    }else{
      assert.equal(options.headers.Prefer,'return=representation');
      assert.equal(options.headers['Content-Type'],'application/json');
    }
    if(url.pathname==='/rest/v1/calculator_settings'){
      assert.equal(url.searchParams.get('select'),'revision,preferences');
      if(options.method==='GET')assert.equal(url.searchParams.get('user_id'),'eq.'+user.id);
    }
    calls.push(options.method+' '+url.pathname);
    return send(input,options);
  };
  try{
    const first=await api('save',{binding,prefs:{'rc-pal':'red'},revision:null},auth,root);
    assert.equal(first.status,200);
    let {revision}=await first.json();
    for(const palette of ['red','gold']){
      if(palette==='gold'){
        const update=await api('save',{binding,prefs:{'rc-pal':palette},revision},auth,root);
        revision=(await update.json()).revision;
      }
      calls.length=0;
      const challenge=crypto.randomUUID();
      const reply=await api('load',{challenge},auth,root);
      assert.equal(reply.status,200);
      const data=await reply.json();
      assert.equal(data.owner,await digest(user.id+':'+challenge));
      assert.equal(data.revision,revision);
      assert.deepEqual(data.prefs,{'rc-pal':palette});
      assert.deepEqual(calls.sort(),['GET /auth/v1/user','GET /rest/v1/calculator_settings']);
    }
  }finally{globalThis.fetch=send}
});
test('failed identity closes the pending settings request and discarded provider bodies',{timeout:3000},async()=>{
  for(const failure of [401,429,503,'throw','wrong user']){
    const {api,auth,root}=await signedPortau(),send=globalThis.fetch;
    let cancelled=0;
    const stopped=Promise.withResolvers();
    globalThis.fetch=async(url,options)=>{
      if(new URL(url).pathname==='/rest/v1/calculator_settings'){
        return new Promise((_,reject)=>{
          options.signal.addEventListener('abort',()=>{
            stopped.resolve();reject(options.signal.reason);
          },{once:true});
        });
      }
      if(failure==='throw')throw Error('disconnected');
      if(failure==='wrong user')return Response.json({id:crypto.randomUUID()});
      return new Response(new ReadableStream({cancel(){cancelled++}}),{status:failure});
    };
    try{
      const result=await api('load',{challenge:crypto.randomUUID()},auth,root);
      assert.equal(result.status,[401,'wrong user'].includes(failure)?401:failure===429?429:503);
      assert.deepEqual(await result.json(),{});
      assert.equal(result.headers.get('server-timing'),null);
      assert.match(result.headers.get('cache-control'),/no-store/);
      await stopped.promise;
      assert.equal(cancelled,typeof failure==='number'?1:0);
    }finally{globalThis.fetch=send}
  }
});
test('rejected identity discards speculative data and handles a late read failure',async()=>{
  for(const status of [200,401,403,404,503,null])for(const failedRead of [false,true]){
    const {api,sign,stores}=fake();
    const c=cookie(await sign(random())),original=globalThis.fetch;
    const store=[...stores.values()].find(s=>s.get('session'));
    const release=Promise.withResolvers(),readDone=Promise.withResolvers();
    globalThis.fetch=async(url,options)=>{
      if(new URL(url).pathname==='/auth/v1/user'){
        if(status===null)throw Error('Auth connection failed');
        return Response.json({},{status});
      }
      await release.promise;
      try{
        if(failedRead)throw Error('Read connection failed');
        return await original(url,options);
      }finally{readDone.resolve()}
    };
    const response=await api('load',{},c);
    const unavailable=status===503||status===null;
    assert.equal(response.status,unavailable?503:401);
    assert(!response.headers.has('server-timing'));
    assert.deepEqual(await response.json(),{});
    assert.equal(!!store.get('session'),unavailable);
    release.resolve();await readDone.promise;await new Promise(setImmediate);
  }
});
test('nested settings check every key and array element including the last saved setup',()=>{
  const key='riven-calculator-saved-setups-v1';
  const accepted=Array.from({length:1500},(_,i)=>({name:'Build '+i,sel:[0,1,2],rank:i%9}));
  const wrap=value=>({[key]:JSON.stringify([...accepted,value])});
  assert(valid(wrap({name:'Riven > 400 < 500',sel:[1,2,3]})));
  for(const name of ['__proto__','constructor','prototype','AUTHORIZATION','Cookie','refresh_Token','a'.repeat(121),'<key>'])
    assert(!valid(wrap({data:[{[name]:'denied'}]})),name);
  assert(!valid(wrap({name:'<script>'})));
  assert(!valid(wrap({values:['a'.repeat(513)]})));
  assert(!valid(wrap(Array.from({length:11}).reduce(x=>[x],0))));
  assert(!valid(wrap(Array(1800).fill('😀'.repeat(40)))));
  // Some legacy config names explicitly allow a comparison at index zero.
  const config='codex-arbitrations-v1-configs';
  assert(valid({[config]:'{"pairs":[["c:>40",5]]}'}));
  assert(!valid({[config]:'{"pairs":[[5,"c:>40"]]}'}));
});
test('saving and deletion still wait for identity verification before writing',async()=>{
  for(const op of ['save','delete']){
    const {api,sign,rows}=fake();
    const c=cookie(await sign(random()));
    const {binding,revision}=await (await api('load',{},c)).json();
    const release=Promise.withResolvers(),started=Promise.withResolvers();
    const calls=[];
    globalThis.fetch=async(url)=>{
      calls.push(new URL(url).pathname);started.resolve();await release.promise;
      return Response.json({},{status:401});
    };
    const body=op==='save'?{binding,revision,prefs:{'rc-pal':'red'}}:{binding,confirmation:'DELETE'};
    const pending=api(op,body,c);
    await started.promise;await new Promise(setImmediate);
    assert.deepEqual(calls,['/auth/v1/user']);
    release.resolve();
    assert.equal((await pending).status,401);
    assert.deepEqual(calls,['/auth/v1/user']);
    assert.equal(rows.size,0);
  }
});
test('account artifacts contain no server credentials or guest service worker',()=>{
  const sources=['rotations.mjs','rotation-recovery.mjs','dashboard.mjs','routes.mjs','worker.mjs','identity.mjs','account.html','account.css','account.mjs','preferences.mjs','bridge.js','words.mjs','wrangler.jsonc'];
  for(const source of sources){
    const body=fs.readFileSync(new URL('./'+source,import.meta.url),'utf8');
    assert.ok(!/(?:sb_(?:publishable|secret)_[\w-]{15,}|eyJ[\w-]{10,}\.[\w-]{8,}|-----BEGIN .*PRIVATE KEY|https:\/\/[a-z0-9]{20}\.supabase\.co|(?:password|access_token|refresh_token|client_secret|api_key)\s*[:=]\s*['"][^'"]{5,}['"])/i.test(body),source);
  }
  const manifest=JSON.parse(fs.readFileSync(new URL('../build-assets.json',import.meta.url),'utf8'));
  assert.ok(manifest.assets.every(p=>!p.startsWith('accounts/')));
  for(const file of ['privacy.html','terms.html'])assert(manifest.assets.includes(file));
  assert(!fs.readdirSync(new URL('./public',import.meta.url)).some(name=>/\.(html|js|css)$/.test(name)));
  for(const path of ['../index.html','../js/accountLink.js']){
    assert.doesNotMatch(fs.readFileSync(new URL(path,import.meta.url),'utf8'),/href=["']https:\/\/codex-accounts\./);
  }
});
test('one Pages app, one-use sign-in, cookie isolation, existing saves and logout',async()=>{
  const {digest,random}=await import('./identity.mjs');
  const {api,env,sign,authorize,callback,origin,users,issued,refresh,stores}=fake();
  const site='https://unified-codex.github.io',pages=site+'/Codex-Calculators/';
  const headers={Origin:site,'Sec-Fetch-Site':'cross-site'};
  const get=path=>handle(new Request(origin+path),env);
  const id=random(),legacy=cookie(await sign(id));
  const {binding}=await (await api('load',{},legacy)).json();
  assert.equal((await api('save',{binding,revision:null,prefs:{'rc-pal':'red'}},legacy)).status,200);
  assert.equal((await get('/?tool=weekly')).headers.get('Location'),pages+'?account=1&tool=weekly');
  assert.equal((await get('/js/generated-home.js')).status,404);
  const preflight=await handle(new Request(origin+'/api/load',{method:'OPTIONS',headers}),env);
  assert.equal(preflight.status,204);
  assert.equal(preflight.headers.get('access-control-allow-origin'),site);
  assert.equal(preflight.headers.get('access-control-allow-credentials'),'true');
  assert.equal(preflight.headers.get('access-control-allow-methods'),'POST');
  assert.equal(preflight.headers.get('access-control-allow-headers'),'Content-Type, X-Codex, Cache-Control');
  assert.equal(preflight.headers.get('access-control-max-age'),'86400');
  assert.equal(preflight.headers.get('cache-control'),'no-store');
  const write=await handle(new Request(origin+'/api/save',{method:'OPTIONS',headers}),env);
  assert.equal(write.headers.get('access-control-allow-headers'),'Content-Type, X-Codex');
  const foreign=await handle(new Request(origin+'/api/load',{method:'OPTIONS',headers:{Origin:'https://example.org'}}),env);
  assert(!foreign.headers.has('access-control-allow-headers'));
  assert(!foreign.headers.has('access-control-allow-origin'));
  assert.equal((await api('load',{},legacy,headers)).status,401);
  assert.equal((await api('oauth',{provider:'google'},'',headers)).status,403);
  async function login(){
    const verifier=random();
    const start=await get('/start?provider=google&tool=weekly&challenge='+await digest(verifier));
    const redirect=authorize(start.headers.get('Location'),id);
    const response=await callback(redirect,cookie(start));
    const destination=new URL(response.headers.get('location'));
    assert.equal(destination.origin+destination.pathname+destination.search,pages+'?account=1&tool=weekly');
    assert.match(destination.hash,/^#finish=[\w-]{43}$/);
    return {ticket:destination.hash.slice(8),verifier};
  }
  const wrong=await login();
  assert.equal((await api('claim',{...wrong,verifier:random()},'',headers)).status,403);
  assert.equal((await api('claim',wrong,'',headers)).status,403);
  const proof=await login();
  const response=await api('claim',proof,'',headers);
  assert.equal(response.status,200);
  assert.match(response.headers.get('set-cookie'),/^__Host-codex-pages=[\w-]{43}; Secure; HttpOnly; SameSite=None; Partitioned; Path=\//);
  assert.ok(response.headers.get('set-cookie').endsWith('Max-Age='+deviceLifetime));
  const session=cookie(response);
  assert.equal((await api('claim',proof,'',headers)).status,403);
  assert.equal((await api('load',{},session,{Origin:'null'})).status,403);
  assert.deepEqual(await response.json(),{});
  const untrusted=await api('load',{},session,{Origin:site+'.invalid'});
  assert.equal(untrusted.status,403);
  assert(!untrusted.headers.has('access-control-allow-origin'));
  const read=await api('load',{challenge:crypto.randomUUID()},session,headers);
  assert.equal(read.headers.get('cache-control'),'private, no-store');
  assert.equal(read.headers.get('access-control-allow-origin'),site);
  const data=await read.json();
  assert.deepEqual(Object.keys(data).sort(),['binding','owner','prefs','revision']);
  const user=users.get(id);
  for(const secret of [env.SUPABASE_PUBLISHABLE_KEY,user.email,user.id,proof.ticket,proof.verifier,
    ...issued.keys(),...refresh.keys()]){
    assert(!JSON.stringify(data).includes(secret)&&!session.includes(secret),'Private field returned to Pages');
  }
  assert.equal(data.prefs['rc-pal'],'red');
  const vault=[...stores.values()].find(s=>s.get('session')?.binding===data.binding);
  const record=vault.get('session'),day=86400000;
  assert.equal(read.headers.has('set-cookie'),false);
  assert.equal(record.until,vault.get('alarm'));
  assert.ok(record.until>Date.now()+399*day);
  // Upgrade an unexpired v9.2 session, retaining the old authentication time.
  delete record.signedAt;
  record.until=Date.now()+day;
  record.expires=0;
  const upgraded=await api('load',{},session,headers);
  assert.equal(upgraded.status,200);
  assert.ok(upgraded.headers.get('set-cookie')?.startsWith(session+';'));
  assert.ok(upgraded.headers.get('set-cookie')?.endsWith('Max-Age='+deviceLifetime));
  assert.ok(record.until>Date.now()+399*day);
  assert.equal(record.until,vault.get('alarm'));
  const signedAt=record.signedAt;
  assert.ok(signedAt<Date.now()-5*day);
  assert.equal((await api('delete',{binding:data.binding,confirmation:'DELETE'},session,headers)).status,412);
  assert.equal((await api('load',{},session,headers)).headers.has('set-cookie'),false);
  record.until-=35*day;
  const renewed=await api('save',{binding:data.binding,revision:data.revision,prefs:data.prefs},session,headers);
  assert.equal(renewed.status,200);
  assert.ok(renewed.headers.get('set-cookie')?.endsWith('Max-Age='+deviceLifetime));
  assert.equal(record.signedAt,signedAt);
  assert.equal(record.until,vault.get('alarm'));
  const out=await api('logout',{binding:data.binding},session,headers);
  assert.match(out.headers.get('set-cookie'),/Max-Age=0$/);
  assert.equal(vault.get('session'),undefined);
  assert.equal(out.status,200);
  assert(!out.headers.has('clear-site-data'));
  assert.equal((await api('load',{},session,headers)).status,401);
});
test('tool links survive both providers and accept registered destinations only',async()=>{
  for(const provider of ['google','discord']){
    const {api,authorize,callback}=fake();
    const start=await api('oauth',{provider,tool:'portau'});
    const ok=await callback(authorize((await start.json()).url,random()),cookie(start));
    assert.equal(ok.headers.get('location'),'/?signed-in=1&tool=portau');
    assert.equal((await api('oauth',{provider,tool:'unknown'})).status,403);
  }
});
test('recover only the same user and store Bounty tone separately from rules',async()=>{
  const {api,sign,rows}=fake(),id=random(),challenge=crypto.randomUUID();
  const first=cookie(await sign(id));
  const load=async c=>(await api('load',{challenge},c)).json();
  const initial=await load(first),key='codex-bounties-v1';
  assert.ok(initial.owner);
  const prefs={[key]:'[{"board":"z"}]',[audioKey]:'{"sound":"sonar","volume":48}'};
  assert.equal((await api('save',{...initial,prefs},first)).status,200);
  assert.deepEqual(Object.keys([...rows.values()][0].preferences),[key]);
  const next=await load(cookie(await sign(id)));
  assert.deepEqual(next.prefs,prefs);
  assert.equal(next.owner,initial.owner);
  assert.notEqual(next.owner,(await load(cookie(await sign(random())))).owner);
  assert.notEqual(next.owner,(await (await api('load',{challenge:crypto.randomUUID()},first)).json()).owner);
  for(const sound of ['zarium','cache','duviri','clem','ordis','wally','arbiter'])assert(valid({[audioKey]:JSON.stringify({sound,volume:48})}));
  assert(!valid({[audioKey]:'{"sound":"custom","volume":48}'}));
  assert(valid({'riven-calculator-saved-setups-v1':'[{"name":"Crit > Damage"}]','codex-arbitrations-v1':'{"q":"level > 80"}'}));
});
test('Honors favorites and weekly purchases stay independent under the existing account key',async()=>{
  const {api,sign,rows}=fake(),session=cookie(await sign(random()));
  const load=async()=>(await api('load',{},session)).json();
  const purchase='codex-teshin-weekly-purchase-v1',bought={[purchase]:'{"start":1794182400000,"bought":true}'};
  const stars={[honorsKey]:'{"favorites":["umbra"],"sound":"void","volume":55}'};
  for(const prefs of [bought,{...bought,...stars},stars,{...stars,[audioKey]:'{"sound":"surge","volume":45}'},bought]){
    const {binding,revision}=await load();
    assert.equal((await api('save',{binding,revision,prefs},session)).status,200);
    const stored=[...rows.values()][0].preferences;
    assert(Object.hasOwn(stored,purchase)&&!Object.hasOwn(stored,honorsKey));
    assert.deepEqual((await load()).prefs,prefs);
  }
  assert.deepEqual(merge({},stars,bought),{prefs:{...bought,...stars},conflicts:[]});
});
const fissureFavorite={mode:1,node:'Hepit (Void)',missionType:'Capture'};
const boardPin={board:'z',path:'',tier:'',mission:'',task:'',search:''};
const bountyFavorite={...boardPin,tier:'5',mission:'SolNode231',task:'ZarimanExterminateFastCompleteChallenge',search:'S>A <90'};
test('favorite groups and tracker preferences round-trip independently in the existing database slot',async()=>{
  const {api,sign,rows}=fake(),session=cookie(await sign(random()));
  const load=async()=>(await api('load',{},session)).json();
  const group={kind:'fissures',by:'Amber',name:'S>A',id:crypto.randomUUID(),items:[fissureFavorite]};
  const board={...group,kind:'bounties',id:crypto.randomUUID(),items:[boardPin,bountyFavorite]};
  const groups=list=>({[groupKey]:JSON.stringify(list)});
  const tracker={[fissureKey]:JSON.stringify({nodes:[fissureFavorite],sound:'void',volume:70})};
  const rules={'codex-bounties-v1':JSON.stringify([bountyFavorite,{board:'z'}])};
  const both=groups([group,board]);
  const items=Array.from({length:200},(_,i)=>({...boardPin,search:'foo'+i}));
  const large=groups(Array.from({length:9},(_,i)=>({...board,id:crypto.randomUUID(),name:'List '+i,items})));
  for(const prefs of [tracker,{...tracker,...both,...rules},both,groups([]),{...tracker,...large},tracker]){
    const {binding,revision}=await load();
    assert.equal((await api('save',{binding,revision,prefs},session)).status,200);
    const stored=[...rows.values()][0].preferences;
    assert(Object.hasOwn(stored,fissureKey)&&!Object.hasOwn(stored,groupKey));
    if(!prefs[groupKey])assert.equal(stored[fissureKey],tracker[fissureKey]);
    else{
      const packed=stored[fissureKey];
      assert.equal(typeof packed,'object');
      assert.equal(packed.tracker,prefs[fissureKey]);
      assert.equal(packed.favoriteGroups,prefs[groupKey]);
      assert(Buffer.byteLength(JSON.stringify(stored))<262144);
    }
    assert.deepEqual((await load()).prefs,prefs);
  }
  assert.deepEqual(merge({},tracker,both),{prefs:{...tracker,...both},conflicts:[]});
  assert.deepEqual(merge(both,groups([group]),groups([board])).conflicts,[groupKey]);
  assert.deepEqual(merge(both,groups([]),{...both,...tracker}),{prefs:{...tracker,...groups([])},conflicts:[]});
  assert(!valid({[fissureKey]:'{"favoriteGroups":"[]"}'}));
  const stored=[...rows.values()][0].preferences;
  for(const malformed of [{tracker:'{}'},{favoriteGroups:[]},{favoriteGroups:'[]',tracker:{}},
    {favoriteGroups:'[]',unexpected:true}]){
    stored[fissureKey]=malformed;
    assert.equal((await api('load',{},session)).status,422);
  }
  assert(!valid(groups([group,group])));
  for(const bad of [{name:'<script>'},{id:'bad'},{by:'invalid user'},{kind:'loadout'},{items:[]},
    {secret:'private'},{items:[{...fissureFavorite,sound:'custom'}]}])
    assert(!valid(groups([{...group,...bad}])));
});
test('signed-in clock and timezone edits merge independently without hiding conflicts',()=>{
  const key='codex-timezone-preference-v1',attempted=new Set([key]);
  const pref=value=>value===undefined?{}:{[key]:value};
  for(const [base,clock,zone,both] of [
    [undefined,'h12/auto','Asia/Tokyo','h12/Asia/Tokyo'],
    ['UTC','h23/UTC','Asia/Tokyo','h23/Asia/Tokyo'],
    ['h12/Asia/Seoul','h23/Asia/Seoul','h12/Europe/Paris','h23/Europe/Paris'],
    ['h23/Europe/Paris','Europe/Paris','h23/auto','auto']
  ]){
    for(const [local,remote] of [[clock,zone],[zone,clock]]){
      const combined=merge(pref(base),pref(local),pref(remote),attempted);
      assert.deepEqual(combined,{prefs:pref(both),conflicts:[]});
      assert(valid(combined.prefs));
    }
  }
  for(const [local,remote] of [['h12/UTC','h23/UTC'],['Asia/Tokyo','Europe/Paris'],
    [undefined,'h12/UTC'],['h23/UTC',undefined],['UTC','h23/UTC'],['h12/UTC','a'.repeat(80)]]){
    assert.deepEqual(merge(pref('UTC'),pref(local),pref(remote),attempted),{prefs:pref(local),conflicts:[key]});
  }
});
test('merged preferences respect the inclusive 200,000 byte UTF-8 limit',()=>{
  const key='riven-calculator-saved-setups-v1';
  const exact={[key]:sizedSetups({},200000)},over={[key]:sizedSetups({},200001)};
  assert(JSON.stringify(over).length<200000);
  assert(valid(exact));assert(!valid(over));
  const base={[key]:sizedSetups({},199950)};
  const local={...base,'codex-tools-default-page-v1':'nightwave'},cloud={...base,'codex-circuit-mode-v1':'normal'};
  const combined=merge(base,local,cloud);
  assert.deepEqual([base,local,cloud,combined.prefs].map(x=>Buffer.byteLength(JSON.stringify(x))),[199950,199992,199983,200025]);
  assert.deepEqual(combined.conflicts,[]);
  assert(valid(local)&&valid(cloud)&&!valid(combined.prefs));
  local[key]=JSON.stringify(JSON.parse(local[key]).slice(1));
  assert(valid(merge(base,local,cloud).prefs));
});
test('reconcile an undone write whose acknowledgement was lost without replacing unrelated fields',()=>{
  const key='rc-pal',base={[key]:'gold'},other={'riven-language-preference':'ja'};
  const attempted=new Set([key]);
  assert.deepEqual(merge(base,base,{...other,[key]:'red'},attempted),{
    prefs:{...other,...base},conflicts:[key]
  });
  assert.deepEqual(merge(base,base,{...other,...base},attempted),{prefs:{...other,...base},conflicts:[]});
  assert.deepEqual(merge({},{},{[key]:'red'},attempted),{prefs:{},conflicts:[key]});
  assert.deepEqual(merge(base,base,{...other,[key]:'red'}),{prefs:{...other,[key]:'red'},conflicts:[]});
});
test('a damaged preferences row never becomes a new account or a successful write',async t=>{
  const {api,sign}=fake(),c=cookie(await sign(random()));
  const first=await (await api('load',{},c)).json();
  assert.equal(first.revision,null);
  const revision=crypto.randomUUID(),original=globalThis.fetch;
  let payload;
  t.mock.method(globalThis,'fetch',(url,opts)=>new URL(url).pathname==='/rest/v1/calculator_settings'?
    Response.json(payload):original(url,opts));
  for(payload of [{},[null],[{revision}],[{revision,preferences:null}],[{revision,preferences:[]}],
    [{preferences:{}}],[{revision:null,preferences:{}}],[{revision,preferences:{}},{revision,preferences:{}}]]){
    for(const op of ['load','save']){
      const response=await api(op,op==='save'?first:{},c);
      assert.equal(response.status,503);
      assert.deepEqual(await response.json(),{});
    }
  }
});
test('require proof for bootstrap and recovery, and exact confirmation for saves',()=>{
  const request={challenge:crypto.randomUUID()};
  const initial={binding:random(),owner:random(),revision:null,prefs:{}};
  const prefs={'rc-pal':'red'},existing={...initial,revision:crypto.randomUUID(),prefs};
  assert(validSnapshot(initial,request));
  assert(validSnapshot(existing,request));
  assert(!validSnapshot({...initial,owner:undefined},request));
  assert(!validSnapshot({...existing,owner:'invalid'},request));
  assert(validSnapshot({...existing,owner:undefined},{}));
  assert(!validSnapshot({...initial,prefs},request));
  assert(!validSnapshot({...existing,prefs:undefined},request));
  assert(!validSnapshot(initial,{prefs:{}}));
  assert(!validSnapshot(existing,{prefs:{}}));
  assert(validSnapshot({...existing,owner:undefined},{prefs}));
});
test('field policy, merge and translations',()=>{
  assert(valid({'riven-calculator-saved-setups-v1':'[{"name":"Crit>Damage"}]',
    'codex-arbitrations-v1':'{"q":"S>A"}',
    'codex-arbitrations-v1-configs':'{"active":"c:S>A","entries":[["c:S>A",[]]]}'}));
  assert(!valid({'riven-calculator-saved-setups-v1':'[{"name":"<b>Crit</b>"}]'}));
  assert(!valid({'codex-arbitrations-v1':'{"q":"<script>"}'}));
  assert(!valid({'codex-arbitrations-v1-configs':'{"active":"c:<img>"}'}));
  assert(!valid({'codex-dashboard-v1':'{"name":"S>A"}'}));
  for(const key of keys.filter(k=>![audioKey,honorsKey,groupKey].includes(k)))assert.ok(fs.readFileSync(new URL('./schema.sql',import.meta.url),'utf8').includes("'"+key+"'"));
  assert.ok(valid({'rc-pal':'','codex-calcs-weekly-tracker-v1':'{"counts":{"test":1}}'}));
  const honors=favorites=>valid({[honorsKey]:JSON.stringify({favorites,volume:55,sound:'void'})});
  assert(honors(['umbra','kuva','kitgun','forma','zaw','endo','rifle','shotgun']));
  assert(!honors(['umbra','umbra']));
  assert(!honors(['invalid']));
  assert(!honors([{id:'kuva',email:'private'}]));
  for(const key of ['email','login','private-audio','codex-portau','publicName','feedback','__proto__'])assert.ok(!valid({[key]:'x'}));
  for(const value of ['{"token":"x"}','{"__proto__":{}}','{"a":"<b>"}','x'.repeat(210000)])assert.ok(!valid({'codex-dashboard-v1':value}));
  const local={'rc-pal':'red'},remote={'rc-pal':'gold','rc-pal-manual':'1'};
  assert.deepEqual(merge({},local,remote),{prefs:{...remote,...local},conflicts:['rc-pal']});
  assert.deepEqual(merge(local,{},remote).conflicts,['rc-pal']);
  assert.deepEqual(merge(local,local,remote),{prefs:remote,conflicts:[]});
  for(const [lang,words] of Object.entries(languages)){
    assert.equal(words.length,34);
    assert(words.every(word=>typeof word==='string'&&word.trim()),lang);
    assert(Object.values(storageLabels(lang)).every(Boolean));
    assert(Object.values(handleLabels(lang)).every(word=>word?.trim()),lang);
    assert.equal(handleLabels(lang).title===handleLabels('en').title,lang==='en');
    for(const key of ['searchFriends','noFriendsFound']){
      assert(inboxWords(lang)[key]?.trim(),lang+' '+key);
      assert.equal(inboxWords(lang)[key]===inboxWords('en')[key],lang==='en',lang+' '+key);
    }
  }
});

async function signedPortau(fixture=fake()){
  const {api,env,origin,authorize,callback,users,stores}=fixture;
  const root={Origin:'https://unified-tools.com'};
  const id=random(),verifier=random(),challenge=await digest(verifier);
  const start=await handle(new Request(origin+'/start?site=root&provider=discord&challenge='+challenge),env);
  const result=await callback(authorize(start.headers.get('Location'),id),cookie(start));
  const ticket=new URL(result.headers.get('Location')).hash.slice(8);
  const auth=cookie(await api('claim',{ticket,verifier},'',root));
  const {binding}=await (await api('load',{},auth,root)).json();
  const user=users.get(id);
  const store=[...stores.values()].find(s=>s.get('session')?.binding===binding);
  const player=await digest('portau:v1:'+user.id),calls=[];
  const reply={profile:{name:'Rook',friends:[],incoming:[],outgoing:[],blocked:[],invites:[],stats:{}}};
  env.PORTAU={getByName:key=>({async fetch(request){
    calls.push([key,request.url,request.method,await request.json(),
      request.headers.get('Authorization'),request.headers.get('Cookie')]);
    return Response.json(reply);
  }})};
  const social=(body,headers=root)=>api('portau',{binding,...body},auth,headers);
  return {...fixture,root,auth,binding,store,player,user,calls,reply,social};
}

test('Portau accepts only a bound root session and fixed commands on the private game binding',async()=>{
  const {api,env,origin,root,auth,binding,player,user,calls,reply,social,rows}=await signedPortau();
  for(const Origin of [root.Origin,'https://unified-codex.github.io',origin,'null','https://unified-tools.com.invalid']){
    const allowed=Origin===root.Origin;
    const r=await handle(new Request(origin+'/api/portau',{method:'OPTIONS',headers:{Origin}}),env);
    assert.equal(r.status,allowed?204:403);
    assert.equal(r.headers.get('Access-Control-Allow-Origin'),allowed?Origin:null);
    if(!allowed)assert.equal((await social({action:'list'},{Origin})).status,403);
  }
  assert.equal((await api('portau',{binding,action:'list'},'',root)).status,401);
  assert.equal((await social({binding:random(),action:'list'})).status,401);
  for(const body of [{},{binding:null,action:'list'},{action:'erase',name:'Rook'},{action:'delete'},
    {action:'list',id:player},{action:'join',code:'ABCDEFGH'},{action:'claim',name:'A B'},
    {action:'claim',name:'ab'},{action:'request',name:'a'.repeat(21)},{action:'claim',name:['Rook']},
    {action:'watch',name:'Rook'},{action:'watch',id:player},{action:'join',name:'Rook',op:'resume'},{action:'invite',name:'Rook',score:9},{action:'accept'}])
    assert.equal((await social(body)).status,400);
  assert.deepEqual(calls,[]);
  for(const action of ['list','watch','claim','request','accept','decline','cancel','remove','block','unblock','invite','join','dismiss','erase']){
    const cmd=['list','watch','erase'].includes(action)?{action}:{action,name:'Rook_01'};
    if(action==='join')reply.seat={code:'ABCDEFGH',token:'a'.repeat(32),op:'resume'};
    if(action==='dismiss'){delete reply.seat;reply.problem='expired'}
    if(action==='erase'){delete reply.problem;reply.profile=null}
    const r=await social(cmd);
    assert.equal(r.status,200);
    assert.match(r.headers.get('Cache-Control'),/no-store/);
    assert.equal(r.headers.get('Access-Control-Allow-Origin'),root.Origin);
    assert.equal(r.headers.get('Access-Control-Allow-Credentials'),'true');
    assert.equal(r.headers.get('Set-Cookie'),null);
    assert.deepEqual(await r.json(),reply);
    assert.deepEqual(calls.pop(),['social:v1','https://private/social','POST',{id:player,...cmd},null,null]);
  }
  assert.equal(rows.size,0);
  user.email_confirmed_at=null;
  assert.equal((await social({action:'list'})).status,401);
  assert.equal((await api('load',{},auth,root)).status,401);
  assert.deepEqual(calls,[]);
});

test('the friend inbox binds both users, hides payloads and accepts only recipient decisions',async()=>{
  const {bindings}=await import('../scripts/portau-fixture.mjs');
  const rooms=bindings(),fixture=fake(),a=await signedPortau(fixture),b=await signedPortau(fixture),c=await signedPortau(fixture);
  for(const [actor,name] of [[a,'Amber'],[b,'Birch'],[c,'Cedar']]){
    actor.env.PORTAU=rooms;
    assert.equal((await (await actor.social({action:'claim',name})).json()).profile.name,name);
  }
  const submit=async(actor,body)=>{
    const response=await actor.social(body);
    assert.equal(response.status,200);assert.match(response.headers.get('Cache-Control'),/no-store/);
    return response.json();
  };
  const payload=JSON.stringify({version:2,excluded:Array.from({length:1800},(_,i)=>'primary|weapon '+i),
    genesis:[],modifiers:['no-shards'],only:'none',companion:true,archgun:false});
  const cmd={action:'sendShare',name:'Birch',kind:'loadout',payload};
  assert.deepEqual(await submit(a,cmd),{problem:'missing'});
  await submit(a,{action:'request',name:'Birch'});
  await submit(b,{action:'accept',name:'Amber'});
  for(const bad of [{...cmd,from:'Birch'},{...cmd,id:c.player},{...cmd,kind:'script'},
    {...cmd,payload:'x'.repeat(48001)},{...cmd,payload:'あ'.repeat(17000)},{action:'inbox',name:'Amber'},
    {action:'reviewShare',id:b.player},{action:'finishShare',id:'no'}])
    assert.equal((await a.social(bad)).status,400);
  assert.equal((await a.social({...cmd,binding:b.binding})).status,401);
  assert.deepEqual(await submit(a,cmd),{ok:true});
  const {inbox}=await submit(b,{action:'inbox'});
  assert.equal(inbox.length,1);
  const [{id,created}]=inbox;
  assert.deepEqual(inbox,[{id,created,from:'Amber',kind:'loadout'}]);
  const review={action:'reviewShare',id},done={action:'finishShare',id};
  for(const actor of [a,c])for(const action of [review,done])
    assert.deepEqual(await submit(actor,action),{problem:'missing'});
  assert.deepEqual(await submit(b,review),{share:{...inbox[0],payload}});
  assert.deepEqual(await submit(b,done),{ok:true});
  assert.deepEqual(await submit(b,{action:'inbox'}),{inbox:[]});
  assert.deepEqual(await submit(b,review),{problem:'missing'});
  const named={...cmd,kind:'riven',title:'Crit > 100% / Zoom <2',payload:'RV1-OCyCnlNvbWEgUHJpbWU1PQ'};
  for(const bad of [{...cmd,title:'No title here'},{...named,from:'Cedar'},{...named,id:c.player},
    {...named,kind:'plan'},{...named,kind:'arbitrations',title:'a'.repeat(41)},
    ...[null,{},[],1,'','  ',' trailing','trailing ','<img>','A\nB','A\u202eB','x'.repeat(81)].map(title=>({...named,title}))])
    assert.equal((await a.social(bad)).status,400);
  assert.deepEqual(await submit(a,named),{ok:true});
  assert.deepEqual(await submit(a,named),{ok:true});
  const {inbox:namedInbox}=await submit(b,{action:'inbox'});
  assert.equal(namedInbox.length,1);
  const [entry]=namedInbox;
  assert.deepEqual(entry,{id:entry.id,from:'Amber',kind:'riven',created:entry.created,title:named.title});
  assert.deepEqual(await submit(b,{action:'reviewShare',id:entry.id}),{share:{...entry,payload:named.payload}});
  assert.deepEqual(await submit(b,{action:'finishShare',id:entry.id}),{ok:true});
  for(const [kind,items] of [['fissures',[fissureFavorite]],['bounties',[boardPin,bountyFavorite]]]){
    const send={...cmd,kind,title:'S>A',payload:JSON.stringify(items)};
    assert.equal((await a.social({...send,title:'a'.repeat(41)})).status,400);
    assert.deepEqual(await submit(c,send),{problem:'missing'});
    assert.deepEqual(await submit(a,send),{ok:true});
    const [summary]=(await submit(b,{action:'inbox'})).inbox;
    const read={action:'reviewShare',id:summary.id},finish={action:'finishShare',id:summary.id};
    assert.equal(summary.title,send.title);assert.equal(summary.from,'Amber');
    assert.deepEqual(await submit(b,read),{share:{...summary,payload:send.payload}});
    assert.deepEqual(await submit(c,read),{problem:'missing'});
    assert.deepEqual(await submit(a,finish),{problem:'missing'});
    assert.equal((await b.social({...finish,binding:c.binding})).status,401);
    assert.deepEqual(await submit(b,finish),{ok:true});
  }
  b.env.PORTAU=null;
  assert.deepEqual(await submit(b,{action:'inbox'}),{problem:'unavailable'});
});

test('Portau outages preserve preferences and leave durable account deletion retries without credentials',async()=>{
  const {api,env,auth,root,binding,store,player,social,users}=await signedPortau();
  const commands=[];
  let down=true;
  env.PORTAU={getByName:()=>({async fetch(request){
    commands.push(await request.json());
    if(down)throw Error('offline');
    return Response.json({profile:null});
  }})};
  assert.equal((await social({action:'list'})).status,503);
  assert.equal((await api('load',{},auth,root)).status,200);
  assert.deepEqual(commands.splice(0),[{id:player,action:'list'}]);
  const remove=()=>api('delete',{binding,confirmation:'DELETE'},auth,root);
  const record=store.get('session');
  record.signedAt-=610000;
  assert.equal((await remove()).status,412);
  assert.equal(commands.length,0);
  record.signedAt+=610000;
  assert.equal((await remove()).status,200);
  assert.equal(users.size,0);
  assert.deepEqual(commands,[{id:player,action:'delete'}]);
  assert.deepEqual(store.get('session'),{portauCleanup:player,attempt:1});
  assert.ok(store.get('alarm')>Date.now());
  assert.equal((await social({action:'list'})).status,401);
  assert.equal((await api('load',{},auth,root)).status,401);
  const retry=()=>{
    const {portauCleanup,attempt}=store.get('session');
    return cleanPortau(store,env,portauCleanup,attempt);
  };
  await retry();
  assert.deepEqual(store.get('session'),{portauCleanup:player,attempt:2});
  down=false;
  await retry();
  assert.deepEqual(commands,Array(3).fill({id:player,action:'delete'}));
  assert.equal(store.get('session'),undefined);
  assert.equal(store.get('alarm'),undefined);
});

test('self deletion requires a recent bound session and does not reduce the public tally',async()=>{
  const {env,origin,api,sign,stores,users,rows}=fake();
  const id=random(),a=cookie(await sign(id)),other=cookie(await sign(id)),b=cookie(await sign(random(),'discord'));
  const totals=async()=>{
    const r=await handle(new Request(origin+'/api/total-accounts'),env);
    assert.equal(r.headers.get('access-control-allow-origin'),'*');
    assert.equal(r.headers.has('set-cookie'),false);
    assert.deepEqual(await r.json(),{count:2});
  };
  await totals();
  const data=await (await api('load',{},a)).json();
  assert.equal((await api('save',{...data,prefs:{'rc-pal':'gold'}},a)).status,200);
  const payload={binding:data.binding,confirmation:'DELETE'};
  assert.equal((await api('delete',payload)).status,401);
  assert.equal((await api('delete',payload,b)).status,401);
  assert.equal((await api('delete',payload,a,{Origin:'null'})).status,403);
  assert.equal((await api('delete',{...payload,uid:random()},a)).status,400);
  assert.equal((await api('delete',{...payload,confirmation:'delete'},a)).status,400);
  const record=[...stores.values()].map(s=>s.get('session')).find(s=>s?.binding===payload.binding);
  record.signedAt-=601000;
  assert.equal((await api('delete',payload,a)).status,412);
  record.signedAt+=601000;
  assert.equal(rows.size,1);
  const r=await api('delete',payload,a);
  assert.equal(r.status,200);
  assert.match(r.headers.get('set-cookie'),/Max-Age=0/);
  assert.equal(rows.size,0);
  assert(!users.has(id));
  for(const c of [a,other])assert.equal((await api('load',{},c)).status,401);
  assert.equal((await api('load',{},b)).status,200);
  await totals();
});
test('privacy and terms are public with the sign-in gate open or closed',async()=>{
  const {env,origin}=fake();
  for(const path of ['/privacy.html','/terms.html'])for(const ENABLED of ['yes','no']){
    const r=await handle(new Request(origin+path),{...env,ENABLED});
    assert.equal(r.status,303);
    assert.equal(r.headers.get('Location'),'https://unified-codex.github.io/Codex-Calculators'+path);
    assert.equal(r.headers.has('set-cookie'),false);
    const html=fs.readFileSync(new URL('..'+path,import.meta.url),'utf8');
    assert.doesNotMatch(html,/<script|\[support email\]|workers\.dev/);
    assert.match(html,/href="\.\/css\/generated-profile\.css\?v=/);
  }
  const r=await handle(new Request(origin+'/account-manifest.json'),env);
  assert.equal((await r.json()).start_url,'/');
  for(const path of ['/apple-touch-icon.png','/icon-192.png','/icon-512.png'])
    assert.equal((await handle(new Request(origin+path),env)).status,200);
});

function policyMarkdown(html) {
  // A readable GitHub copy for providers that don't accept workers.dev links.
  const main=html.split('</header>')[1].split('<nav')[0];
  return main.trim().split('\n').map(line=>line
    .replace('<h1>','# Unified Tools · ').replace('<h2>','## ')
    .replace(/<\/?strong>/g,'**').replace(/<\/?p>|<\/h[12]>/g,'')
    .replace('<a href="./privacy.html">Privacy Policy</a>','[Privacy Policy](privacy.md)')
  ).join('\n\n');
}
test('GitHub policy copies match the published account pages',()=>{
  for(const name of ['privacy','terms']){
    const read=ext=>fs.readFileSync(new URL('./'+name+'.'+ext,import.meta.url),'utf8').replaceAll('\r\n','\n').trim();
    assert.equal(read('md'),policyMarkdown(read('html')));
  }
});

test('fixed public rotation fallback strips credentials, rejects stale data and maps missions',async()=>{
  const {origin,env}=fake();
  const now=Date.now(),date=n=>new Date(now+n).toISOString();
  const base={activation:date(-60000),expiry:date(600000)};
  const world={timestamp:date(0),fissures:[{...base,id:'storm',isStorm:true,node:'R-9 Cloud (Veil)',tier:'Axi',missionType:'Exterminate'}],
    syndicateMissions:[{...base,id:'123CetusSyndicate',jobs:[{id:'CaptureBountyCapTwo123',type:'Capture',enemyLevels:[5,15]}]}],unused:'private'};
  const f={start:Math.floor(now/1000)-60,end:Math.floor(now/1000)+600,id:'one',location:'Neptune/Galatea',tier:'Meso',missionType:'Capture',hard:true};
  const mirror={time:Math.floor(now/1000),fissures:{data:[f,{...f,id:'expired',end:f.start+1}]}};
  assert.throws(()=>rotations({...world,timestamp:date(-3600000)},{...mirror,time:mirror.time-3600}));
  assert.equal(rotations(null,mirror).fissures.length,1);
  assert.equal(rotations(world,null).fissures.length,1);
  assert.equal(rotations({...world,fissures:[{...world.fissures[0],id:'one'}]},mirror).fissures.length,1);
  let calls=0;
  globalThis.fetch=async(url,options)=>{
    calls++;
    assert.equal(options.redirect,'manual');assert.deepEqual(Object.keys(options.headers).sort(),['Accept','User-Agent']);
    if(url==='https://api.tenno.tools/worldstate/pc/fissures')return Response.json(mirror);
    if(url==='https://warframe-nexus-zjm.onrender.com/api/worldstate?lang=en&region=global')return new Response(null,{status:503});
    assert.equal(url,'https://api.warframestat.us/pc');
    return Response.json(world);
  };
  const get=s=>handle(new Request(origin+'/api/rotations'+s,{headers:{Cookie:'test=ignore'}}),env);
  assert.equal((await get('?url=test')).status,403);
  const r=await get('');
  assert.equal(r.status,200);
  assert.equal(r.headers.get('access-control-allow-origin'),'*');
  assert.equal(r.headers.has('set-cookie'),false);
  const body=await r.json();
  assert.equal(body.unused,undefined);
  assert.deepEqual(body.fissures.map(m=>[m.node,m.tier,m.isHard,m.isStorm]),
    [['R-9 Cloud (Veil)','Axi',false,true],['Galatea (Neptune)','Meso',true,false]]);
  assert.equal(body.syndicateMissions[0].jobs[0].id,'CaptureBountyCapTwo123');
  assert.equal(calls,3,'Missing ordinary boards and Cetus trigger one independent attempt');
  globalThis.fetch=async()=>new Response('upstream details',{status:503});
  const down=await get('');
  assert.equal(down.status,503);
  assert.deepEqual(await down.json(),{reason:'no-current-rotations'});
});

test('an independent, fresh global snapshot restores storms, active jobs and the Cetus phase',async t=>{
  const {origin,env}=fake();
  const now=Date.now(),date=delta=>new Date(now+delta).toISOString();
  const live={activation:date(-300000),expiry:date(3600000)};
  const meta={region:'global',lang:'en',upstream:'https://api.warframe.com/cdn/worldState.php',
    fetchedAtMs:now,stale:false};
  const regular={id:'SabotageBountySab'+(now+3600000),type:'Sabotage Bounty',enemyLevels:[5,15]};
  const special={id:'AttritionBountyLib'+(now+3600000),type:'Narmer',enemyLevels:[50,70],timeBound:'day',expiry:date(600000)};
  const data={timestamp:date(-30000),cetusCycle:{...live,state:'day',isDay:true,unexpected:'unused'},
    fissures:[{...live,id:'storm',isStorm:true,node:'Brom Cluster (Neptune)',tier:'Neo',missionType:'Spy'}],
    syndicateMissions:['Cetus','Solaris','Entrati'].map(tag=>({...live,id:'123'+tag+'Syndicate',
      jobs:tag==='Cetus'?[regular,special]:[regular]}))};
  const stale={...data,timestamp:date(-7200000)};
  const output=rotations(stale,null,now,{meta,data});
  assert.equal(output.fissures.length,1);
  assert.equal(output.fissures[0].isStorm,true);
  assert.equal(output.syndicateMissions.length,3);
  assert.equal(output.syndicateMissions[0].jobs[1].timeBound,'day');
  assert.equal(output.syndicateMissions[0].jobs[1].expiry,special.expiry);
  assert.deepEqual(output.cetusCycle,{...live,isDay:true,state:'day'});
  assert.equal(output.time,Date.parse(data.timestamp));
  for(const change of [{stale:true},{region:'cn'},{upstream:'invalid'},{fetchedAtMs:now-900000},{lang:'zh'}])
    assert.throws(()=>rotations(stale,null,now,{meta:{...meta,...change},data}));
  assert.throws(()=>rotations(stale,null,now,{meta,data:stale}));
  const expired={timestamp:date(0),cetusCycle:{...data.cetusCycle,expiry:date(0)},
    syndicateMissions:data.syndicateMissions.map(b=>({...b,expiry:date(-1)}))};
  assert.throws(()=>rotations(null,null,now,{meta,data:expired}));
  const prior=globalThis.fetch;
  t.after(()=>{globalThis.fetch=prior});
  let primary=stale;
  const urls=[];
  globalThis.fetch=async(url,options)=>{
    urls.push(url);
    assert.equal(options.redirect,'manual');
    assert.deepEqual(Object.keys(options.headers).sort(),['Accept','User-Agent']);
    if(url==='https://api.warframestat.us/pc')return Response.json(primary);
    if(url==='https://api.tenno.tools/worldstate/pc/fissures')return new Response(null,{status:503});
    assert.equal(url,'https://warframe-nexus-zjm.onrender.com/api/worldstate?lang=en&region=global');
    return Response.json({meta,data});
  };
  const request=()=>handle(new Request(origin+'/api/rotations',{headers:{Cookie:'private=never-forward'}}),env);
  assert.deepEqual(await (await request()).json(),output);
  assert.equal(urls.length,3);
  const mission={node:'Test (Earth)',type:'Spy'};
  const sections={
    cambionCycle:{...live,state:'fass'},duviriCycle:{...live,state:'joy'},vallisCycle:{...live,isWarm:false},
    zarimanCycle:{...live,state:'corpus'},sortie:{...live,variants:[mission]},archonHunt:{...live,missions:[mission]},
    voidTrader:{...live,location:'Relay'},nightwave:{...live,activeChallenges:[]},
    alerts:[],events:[],dailyDeals:[],invasions:[],calendar:{...live,days:[{date:'1999-01-02',events:[]}]},
    archimedeas:['CTLAB','CTHEX'].map(typeKey=>({...live,typeKey,missions:[{missionType:'Defense'}]}))
  };
  primary={...data,...sections,fissures:Array.from({length:6},(_,i)=>({...data.fissures[0],id:'storm'+i}))};
  assert.deepEqual(await (await request()).json(),rotations(primary,null,now));
  const alternateCalls=()=>urls.filter(u=>u.includes('warframe-nexus')).length;
  assert.equal(alternateCalls(),1,'A healthy complete feed does not call the alternate host');
  const complete=primary.fissures;
  primary.fissures=complete.slice(0,3);
  assert.equal((await (await request()).json()).fissures.length,4,'A sparse rotation prompts independent verification');
  assert.equal(alternateCalls(),2);
  primary.fissures=complete;
  Object.assign(data,sections);
  delete primary.sortie;
  assert.equal((await (await request()).json()).dashboard.sortie.value.variants[0].node,mission.node);
  assert.equal(alternateCalls(),3,'A missing Sortie is recovered even with intact bounty and fissure feeds');
});

test('recovery ages public data across cache hits, simultaneous source failure and reconnection',async t=>{
  const base=Date.now(),at=d=>new Date(base+d).toISOString();
  let now=base,calls=0;
  t.mock.method(Date,'now',()=>now);
  const prior=globalThis.caches;
  t.after(()=>{if(prior===undefined)delete globalThis.caches;else globalThis.caches=prior});
  const store=new Map();
  globalThis.caches={default:{
    match:async key=>store.has(key)?Response.json(store.get(key)):null,
    put:async(key,response)=>store.set(key,await response.json())
  }};
  const live={activation:at(-60000),expiry:at(1800000)};
  const fissure={...live,id:'kept',node:'Earth',tier:'Lith',isStorm:false,isHard:false,missionType:'Rescue'};
  const start={timestamp:at(0),fissures:[fissure,{...fissure,id:'short',expiry:at(30000)},
    {...fissure,id:'future',activation:at(30000)},{...fissure,id:'bad',activation:'oops'}],
    cetusCycle:{...live,isDay:true,expiry:at(30000)},syndicateMissions:[{...live,id:'123CetusSyndicate',
      jobs:[{id:'Capture',type:'Capture',enemyLevels:[5,15]}]}],
    sortie:{...live,variants:[{node:'Test',missionType:'Spy'}]},events:[{...live,description:'short',expiry:at(30000)}],
    private:'must not persist'};
  let primary=start;
  t.mock.method(globalThis,'fetch',async url=>{
    calls++;
    if(primary&&url==='https://api.warframestat.us/pc')return Response.json(primary);
    return new Response(null,{status:503});
  });
  const providers=new Map();
  const get=async()=>publicRotations('https://test.example',providers);
  const body=async()=>await (await get()).json();
  const first=await body();
  assert.deepEqual(first.fissures.map(r=>r.id),['kept','short']);
  assert.equal(first.fissureTime,base);
  assert.equal(store.size,1);
  assert.doesNotMatch(JSON.stringify([...store.values()]),/must not persist|future/);
  primary=null;
  now+=30001;
  const second=await body();
  assert.equal(calls,3,'fast hit does not contact any provider');
  assert.deepEqual(second.fissures.map(r=>r.id),['kept']);
  assert(!second.cetusCycle&&!second.dashboard.events,'expired fields disappear before the next probe');
  now=base+60000;
  const outage=await body();
  assert.equal(calls,6);
  assert.equal(outage.time,base);
  assert.equal(outage.dashboard.sortie.time,base);
  assert.equal(outage.boardTime,base);
  now=base+120000;
  primary={timestamp:at(120000),fissures:[{...fissure,id:'new'}]};
  const partial=await body();
  assert.deepEqual(partial.fissures.map(r=>r.id),['new'],'a cancelled mission is not resurrected');
  assert.equal(partial.fissureTime,now);
  assert.equal(partial.boardTime,base,'missing boards retain their original time');
  assert.equal(partial.dashboard.sortie.time,base);
  primary=null;
  now=base+600001;
  const expired=await body();
  assert.deepEqual(expired.fissures.map(r=>r.id),['new']);
  assert(!expired.boardTime&&!expired.dashboard.sortie);
  now=base+720001;
  assert.equal((await get()).status,503,'a succession of cache hits cannot renew stale data');
  now=base+86400000;
  primary={timestamp:at(86400000),fissures:[{...fissure,id:'recovered',activation:at(86370000),expiry:at(87000000)}]};
  assert.deepEqual((await body()).fissures.map(r=>r.id),['recovered']);
});

test('an empty response needs a second current source and cannot override live mirror rows',()=>{
  const now=Date.now(),world={timestamp:new Date(now).toISOString(),fissures:[]};
  const meta={region:'global',lang:'en',upstream:'https://api.warframe.com/cdn/worldState.php',fetchedAtMs:now,stale:false};
  assert.throws(()=>rotations(world,null,now));
  assert.throws(()=>rotations(world,null,now,{meta:{...meta,stale:true},data:world}));
  const empty=rotations(world,null,now,{meta,data:world});
  assert.equal(empty.emptyConfirmed,true);
  assert.equal(empty.fissureTime,now);
  const time=Math.floor(now/1000);
  const mirror={time,fissures:{data:[{id:'one',start:time-60,end:time+120,hard:false,tier:'Lith',
    location:'Neptune/Galatea',missionType:'Capture'}]}};
  const recovered=rotations(world,mirror,now,{meta,data:world});
  assert.equal(recovered.emptyConfirmed,undefined);
  assert.equal(recovered.fissures[0].id,'one');
});

test('a recent alternate does not renew old rows or repopulate a cancelled board slot',()=>{
  const now=Date.now(),iso=d=>new Date(now+d).toISOString(),timing={activation:iso(-900000),expiry:iso(900000)};
  const mission={...timing,isStorm:false,isHard:false,node:'Earth',tier:'Lith',missionType:'Spy'};
  const job={type:'Capture',enemyLevels:[5,15]};
  const board=(id,name)=>({...timing,id:id+'Syndicate',jobs:[{...job,id:name}]});
  const meta={region:'global',lang:'en',upstream:'https://api.warframe.com/cdn/worldState.php',fetchedAtMs:now,stale:false};
  const original=rotations({timestamp:iso(-590000),fissures:[{...mission,id:'old'}],
    syndicateMissions:[board('Cetus','old')]},null,now,{meta,data:{
    timestamp:iso(0),fissures:[{...mission,id:'new'}],syndicateMissions:[board('Solaris','new')]}});
  const later=supplement(null,original,now+11000);
  assert.deepEqual(later.fissures.map(r=>r.id),['new']);
  assert.deepEqual(later.syndicateMissions.map(b=>b.id),['SolarisSyndicate']);
  const updated=rotations({timestamp:iso(5000),syndicateMissions:[board('Cetus','replacement')]},null,now+5000);
  assert.deepEqual(supplement(updated,original,now+5000).syndicateMissions.map(b=>b.jobs[0].id),['replacement','new']);
});

test('upstream failure cooldown is bounded and an independent probe covers a slow primary',async t=>{
  const urls={full:'main',tenno:'mirror',alternate:'extra'},calls=[],health=new Map();
  let slow=false,failed=true,finish;
  t.mock.method(globalThis,'fetch',async url=>{
    calls.push(url);
    if(url==='main'&&slow)return new Promise(resolve=>{finish=resolve});
    if(url==='extra'&&slow)finish(Response.json('main'));
    return url==='main'&&failed?new Response(null,{status:503}):Response.json(url);
  });
  const read=()=>fetchSnapshots(health,urls,()=> 'ok');
  for(let i=0;i<3;i++)assert.deepEqual(await read(),[null,'mirror','extra']);
  assert(health.get('main').retryAt>Date.now());
  calls.length=0;
  assert.deepEqual(await read(),[null,'mirror','extra']);
  assert(!calls.includes('main'));
  health.get('main').retryAt=0;
  failed=false;
  slow=true;
  calls.length=0;
  assert.deepEqual(await read(),['main','mirror',null]);
  assert.deepEqual(calls,['main','mirror','extra']);
  assert.equal(health.get('main').failures,0);
  slow=false;
  calls.length=0;
  await read();
  assert.deepEqual(calls,['main','mirror']);
});

test('world panels use their own source times, reject invalid snapshots and strip unused fields',()=>{
  const now=Date.now(),iso=d=>new Date(now+d).toISOString();
  const live={activation:iso(-180000),expiry:iso(3600000)},stage={node:'Earth',missionType:'Defense',unused:'omit'};
  const meta={region:'global',lang:'en',upstream:'https://api.warframe.com/cdn/worldState.php',fetchedAtMs:now,stale:false};
  const world={timestamp:iso(-30000),sortie:{...live,boss:'current',variants:[stage]},events:[],
    news:[{date:iso(-60000),message:'News',link:'https://untrusted.invalid/'}],archonHunt:{...live,expiry:iso(0),missions:[stage]}};
  const data={timestamp:iso(-120000),sortie:{...live,boss:'old',variants:[stage]},
    archonHunt:{...live,boss:'Archon Boreal',missions:[stage]},voidTrader:{activation:iso(8*86400000),expiry:iso(10*86400000),location:'Relay',schedule:['omit']},
    nightwave:{...live,possibleChallenges:['omit'],activeChallenges:[{...live,title:'Active',reputation:1000},{...live,title:'Expired',expiry:iso(-1),reputation:500}]},
    duviriCycle:{...live,state:'joy',choices:['omit']},vallisCycle:{...live,state:'cold',isWarm:true},
    zarimanCycle:{...live,state:'invalid'},dailyDeals:[null],calendar:{...live,days:[{date:'1999-02-30',events:[]}]},
    events:[{...live,description:'older event'}],unrelated:'omit'};
  const result=rotations(world,null,now,{meta,data}),d=result.dashboard;
  assert.equal(d.sortie.value.boss,'current');
  assert.equal(d.sortie.time,now-30000);
  assert.deepEqual(d.events.value,[],'An explicit empty list stays empty');
  assert.equal(d.archonHunt.time,now-120000);
  assert.equal(d.archonHunt.value.boss,'Archon Boreal');
  assert.equal(d.voidTrader.value.location,'Relay');
  assert.deepEqual(d.nightwave.value.activeChallenges.map(c=>c.title),['Active']);
  assert.equal(d.duviriCycle.value.state,'joy');
  assert.equal(d.news.value[0].link,undefined);
  assert.doesNotMatch(JSON.stringify(result),/omit|untrusted/);
  for(const key of ['dailyDeals','zarimanCycle','vallisCycle','calendar'])assert(!Object.hasOwn(d,key));
  assert.throws(()=>rotations(null,null,now,{meta:{...meta,stale:true},data}));
  assert.throws(()=>rotations({timestamp:iso(0),sortie:{...live,variants:[stage,null]}},null,now));
});
