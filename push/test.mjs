import './build.mjs';
import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {DatabaseSync} from 'node:sqlite';
import {createECDH,createDecipheriv,hkdfSync,randomBytes,createPublicKey,verify} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {readJSON} from './http.mjs';
const {Dispatch}=await import('./store.mjs');
const {muted,describe,parse,preferences,poll}=await import('./missions.mjs');
const {identity,deliver,validate,encode,decode,destination}=await import('./webpush.mjs');
const {default:model}=await import('./generated.mjs');
const now=Date.now();
const hour=Math.floor(now/3600000)*3600;
const fixture=i=>{
  const peer=createECDH('prime256v1');
  const endpoint='https://fcm.googleapis.com/fcm/send/dummy-not-a-real-subscription-'+i;
  const record={endpoint,op:'save',token:encode(randomBytes(32)),keys:{auth:encode(randomBytes(16)),p256dh:encode(peer.generateKeys())},
    zone:'UTC',lang:'en',guest:true,filters:{arbitrations:['SolNode25']},quiet:[0,0]};
  return {record,peer};
};
function cancelableResponse(status,body,cancel,headers={}){
  return new Response(new ReadableStream({
    start(controller){controller.enqueue(new TextEncoder().encode(JSON.stringify(body)));controller.close()},
    cancel
  }),{status,headers});
}
function harness(){
  const db=new DatabaseSync(':memory:');
  const s={sql:{exec:(q,...args)=>db.prepare(q).all(...args)},setAlarm(t){this.next=t},deleteAlarm(){this.next=null},
    transactionSync(fn){db.exec('begin');try{fn();db.exec('commit')}catch(e){db.exec('rollback');throw e}}};
  const env={},posts=[],polls=[];
  let index=0,started;
  const engine=new Dispatch(s,env,async(k,sub,msg)=>{posts.push({sub,msg});return env.status??201},
    async(feed,t)=>{
      polls.push(feed);const result=parse(feed,{[Math.floor(t/3600000)*3600]:index},t);
      // This fixture rotates within one wall-clock hour. Real hourly parsing
      // and enrollment timing are exercised separately below.
      if(started!==undefined)for(const event of result.events)event.start=started;
      return result;
    });
  return {engine,posts,polls,s,env,rotate(){index=model.arbitrationData.nodes.findIndex(n=>n[0]==='SolNode25');started=Date.now();engine.put('times',{arbitrations:now-1})}};
}
function arbitrationHarness(t){
  const target=Date.UTC(2026,11,14,12),db=new DatabaseSync(':memory:'),posts=[];
  let clock=target-600000,reads=0;
  t.mock.method(Date,'now',()=>clock);t.after(()=>db.close());
  const s={sql:{exec:(q,...args)=>db.prepare(q).all(...args)},setAlarm(time){this.next=time},deleteAlarm(){this.next=null},
    transactionSync(fn){db.exec('begin');try{fn();db.exec('commit')}catch(e){db.exec('rollback');throw e}}};
  // Fixed valid IDs keep this timing fixture independent of snapshot refreshes.
  const node=time=>time===target-3600000?'ClanNode17':time===target?'SolNode81':
    time===target+3600000?'SolNode412':'SolNode25';
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(url,'https://browse.wf/arbys.txt');assert.equal(options.redirect,'manual');reads++;
    return new Response(Array.from({length:48},(_,i)=>{
      const time=target-3600000+i*3600000;return time/1000+','+node(time);
    }).join('\n'));
  });
  const send=async(_key,sub,msg)=>{posts.push({sub,msg});return 201};
  let engine=new Dispatch(s,{},send,poll);
  const reopen=()=>{engine=new Dispatch(s,{},send,poll)};
  return {target,posts,s,node,get engine(){return engine},get reads(){return reads},at(time){clock=time},reopen,
    record(i){return {...fixture(i).record,zone:'America/New_York',filters:{arbitrations:[node(target),node(target+3600000)]}}},
    legacy(){
      db.exec('ALTER TABLE watch RENAME TO old_watch');
      db.exec('CREATE TABLE watch (topic TEXT, id INTEGER, feed TEXT, PRIMARY KEY(topic,id))');
      db.exec('INSERT INTO watch SELECT topic,id,feed FROM old_watch');db.exec('DROP TABLE old_watch');reopen();
    }};
}
function timedHarness(t,feed,filters,read,render=describe){
  const target=Date.UTC(2026,11,14,12);let clock=target-500;
  t.mock.method(Date,'now',()=>clock);
  const h=harness(),send=h.engine.send;
  const reader=async(source,time)=>{assert.equal(source,feed);h.polls.push(source);return read(time)};
  h.engine.read=reader;h.engine.render=render;
  return Object.assign(h,{target,at(time){clock=time},
    record(i){return {...fixture(i).record,zone:'America/New_York',filters:structuredClone(filters)}},
    reopen(){h.engine=new Dispatch(h.s,h.env,send,reader,render)},
    async tick(time){clock=time;await h.engine.capture(feed,time);await h.engine.drain(time)}});
}
function feedFixture(feed){
  const iso=time=>new Date(time).toISOString();
  if(feed==='fissures')return {filters:{fissures:[{mode:0,node:'Hepit (Void)'}]},raw:(start,end)=>[
    {id:'shared-fissure-'+end,node:'Hepit (Void)',tier:'Lith',missionType:'Capture',isHard:false,isStorm:false,
      activation:iso(start),expiry:iso(end)}]};
  if(feed==='world')return {filters:{bounties:[{board:'e',tier:'1',mission:'CaptureBountyCapTwo'}]},raw:(start,end)=>[
    {id:'CetusSyndicate',activation:iso(start),expiry:iso(end),jobs:[
      {id:'CaptureBountyCapTwo'+end,type:'Capture',enemyLevels:[5,15]}]}]};
  if(feed==='cetus')return {filters:{bounties:[{board:'e',tier:'hunt',mission:'Teralyst'}]},
    raw:(start,end)=>({isDay:false,activation:iso(start),expiry:iso(end)})};
  if(feed==='oracle')return {filters:{bounties:[{board:'z',tier:'1',mission:'SolNode231',task:'ZarimanExterminateFastCompleteChallenge'}]},
    raw:(_start,end)=>({expiry:end,bounties:{ZarimanSyndicate:[
      {node:'SolNode231',challenge:'/ZarimanExterminateFastCompleteChallenge'},...[230,232,233,235].map(id=>({node:'SolNode'+id}))]}})};
  return {filters:{bounties:[{board:'e',tier:'field',mission:'ReclamationBountyCap'}]},
    raw:(_start,end)=>({expiry:end,CetusSyndicate:{TentA:['/ReclamationBountyCap']}})};
}
async function workerFixture(){
  // Exercise the real fetch handler. Only Cloudflare's base class is replaced;
  // bindings and storage are disposable fixtures, never production services.
  const source=readFileSync(new URL('./worker.mjs',import.meta.url),'utf8')
    .replace("import {DurableObject} from 'cloudflare:workers';",'class DurableObject {}')
    .replace("from './store.mjs'","from '"+new URL('./store.mjs',import.meta.url).href+"'")
    .replace("from './http.mjs'","from '"+new URL('./http.mjs',import.meta.url).href+"'");
  return (await import('data:text/javascript,'+encodeURIComponent(source))).default;
}
function queuedMission(engine,clock){
  const event={scope:'arbitrations',id:'rate-budget-fixture',end:clock+3600000,topics:['SolNode25'],
    row:{index:model.arbitrationData.nodes.findIndex(n=>n[0]==='SolNode25')}};
  engine.sql('INSERT INTO jobs VALUES(?,?,?,?,?,?)','R'.repeat(43),JSON.stringify(event),event.end,0,
    engine.one('SELECT max(id) AS id FROM devices').id,clock);
}
test('encrypted Web Push round trip, ES256 VAPID scope, TTL and no redirects',async t=>{
  const {peer,record}=fixture(0);
  const key=await identity();
  const msg={body:'Mission · 試験',tag:'codex-123',end:now+120000};
  t.mock.method(globalThis,'fetch',async(url,{headers,body,redirect})=>{
    assert.equal(redirect,'manual');
    assert.equal(url,record.endpoint);
    assert(+headers.TTL<=120&&+headers.TTL>0);
    const [header,payload,signature]=headers.Authorization.slice(8).split(',')[0].split('.');
    assert.equal(JSON.parse(Buffer.from(payload,'base64url')).aud,new URL(url).origin);
    const {d,...publicKey}=key.secret;
    assert(verify('sha256',Buffer.from(header+'.'+payload),{key:createPublicKey({key:publicKey,format:'jwk'}),dsaEncoding:'ieee-p1363'},decode(signature)));
    const salt=body.slice(0,16),ephemeral=body.slice(21,86),secret=peer.computeSecret(ephemeral);
    const hkdf=(k,s,i,n)=>Buffer.from(hkdfSync('sha256',k,s,i,n));
    const ikm=hkdf(secret,decode(record.keys.auth),Buffer.concat([Buffer.from('WebPush: info\0'),peer.getPublicKey(),ephemeral]),32);
    const cipher=createDecipheriv('aes-128-gcm',hkdf(ikm,salt,'Content-Encoding: aes128gcm\0',16),hkdf(ikm,salt,'Content-Encoding: nonce\0',12));
    cipher.setAuthTag(body.slice(-16));
    const plain=Buffer.concat([cipher.update(body.slice(86,-16)),cipher.final()]);
    assert.equal(plain.at(-1),2);assert.deepEqual(JSON.parse(plain.subarray(0,-1)),msg);
    return new Response(null,{status:201});
  });
  assert.equal(await deliver(key,await validate(record),msg),201);
});
test('push redirects cancel unread bodies without following, resending or trusting redirect reasons',async t=>{
  const {record}=fixture(26),key=await identity(),message={body:'Test',tag:'codex-redirect',end:Date.now()+60000};
  let status,cancelled=0;
  const requests=[];
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    requests.push(url);
    assert.equal(options.method,'POST');assert.equal(options.redirect,'manual');
    return cancelableResponse(status,{reason:'BadJwtToken'},()=>cancelled++,
      {Location:'https://unapproved.invalid/do-not-forward'});
  });
  for(status of [301,302,303,307,308])for(const details of [false,true]){
    requests.length=0;cancelled=0;
    const result=await deliver(key,record,message,{details});
    assert.deepEqual(result,details?{status,code:'provider'}:status);
    assert.deepEqual(requests,[record.endpoint],'A redirect must never trigger a follow-up request or retry');
    assert.equal(cancelled,1,'The unread redirect body must be released');
  }
});
test('failed mission feeds cancel their bodies before requesting only the fixed fallback',async t=>{
  const primary='https://api.warframestat.us/pc/fissures';
  const fallback='https://codex-accounts.unified-codex.workers.dev/api/rotations';
  const clock=Date.now(),fissure={node:'Hepit (Void)',tier:'Lith',missionType:'Capture',id:'redirect-fixture',
    isStorm:false,isHard:false,activation:new Date(clock-5000).toISOString(),expiry:new Date(clock+600000).toISOString()};
  let status;
  const requests=[],cancelled=[];
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    requests.push(url);assert.equal(options.redirect,'manual');
    if(url===primary)return cancelableResponse(status,{fissures:[fissure]},()=>cancelled.push(url),
      {Location:'https://unapproved.invalid/mission-feed'});
    assert.equal(url,fallback);assert.deepEqual(cancelled,[primary],'Release the rejected feed before starting its fallback');
    return Response.json({fissures:[fissure]});
  });
  for(status of [301,302,303,307,308,503]){
    requests.length=0;cancelled.length=0;
    const result=await poll('fissures',clock);
    assert.equal(result.events.length,1);assert.equal(result.events[0].id,fissure.id);
    assert.deepEqual(requests,[primary,fallback]);assert.deepEqual(cancelled,[primary]);
  }
});
test('redirecting primary and fallback feeds are both discarded without following or retrying',async t=>{
  const requests=[],cancelled=[];
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    requests.push(url);assert.equal(options.redirect,'manual');
    return cancelableResponse(requests.length===1?302:307,{fissures:[]},()=>cancelled.push(url),
      {Location:'https://unapproved.invalid/mission-feed'});
  });
  await assert.rejects(poll('fissures',Date.now()),/feed/);
  assert.deepEqual(requests,['https://api.warframestat.us/pc/fissures',
    'https://codex-accounts.unified-codex.workers.dev/api/rotations']);
  assert.deepEqual(cancelled,requests);
});
test('only browser push service endpoints, never arbitrary URLs',()=>{
  for(const u of ['http://example.com','https://localhost/any','https://fcm.googleapis.com.evil.invalid/fcm/send/123412341234',
    'https://user@push.apple.com/123456789012','https://push.apple.com:81/123456789012','https://fcm.googleapis.com/fcm/send/../../../foo','https://push.apple.com.example.org/123456789012'])
    assert.throws(()=>destination(u));
  for(const u of ['https://web.push.apple.com/abc123456789','https://updates.push.services.mozilla.com/wpush/v2/foobar1234'])assert(destination(u));
});
test('Apple VAPID headers survive restart, share parallel signing and refresh no earlier than an hour',async t=>{
  const {engine,s,env}=harness(),{record}=fixture(20);
  record.endpoint='https://web.push.apple.com/disposable-test-subscription';
  engine.send=deliver;
  let clock=Date.now();
  t.mock.method(Date,'now',()=>clock);
  const headers=[];
  t.mock.method(globalThis,'fetch',async(_url,options)=>{
    headers.push(options.headers.Authorization);return new Response(null,{status:201});
  });
  const message=()=>({body:'Test',tag:'push-test-'+clock,end:clock+60000});
  await Promise.all(Array.from({length:4},()=>engine.sendMessage(record,message())));
  assert.equal(headers.length,4);assert.equal(new Set(headers).size,1);
  const aud=new URL(record.endpoint).origin,initial=headers[0];
  const saved=engine.get('vapid');
  assert.equal(saved[aud].header,initial);
  for(const secret of [record.endpoint,record.token,record.keys.auth,record.keys.p256dh])
    assert(!JSON.stringify(saved).includes(secret));
  // A new engine must use only persisted state, not a module-local JWT cache.
  const restarted=new Dispatch(s,env);
  clock+=55*60000;
  assert.equal((await restarted.sendMessage(record,message())).status,201);
  assert.equal(headers.at(-1),initial);
  clock+=5*60000;
  assert.equal((await restarted.sendMessage(record,message())).status,201);
  assert.notEqual(headers.at(-1),initial);
  const claims=JSON.parse(Buffer.from(headers.at(-1).slice(8).split(',')[0].split('.')[1],'base64url'));
  assert.equal(claims.aud,aud);assert.equal(claims.exp-Math.floor(clock/1000),12*3600);
  assert.equal(Object.keys(restarted.get('vapid')).length,1);
});
test('origin churn cannot evict a young JWT from either bounded authorization cache',async t=>{
  let clock=Date.now();
  t.mock.method(Date,'now',()=>clock);
  const sent=[];
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    sent.push({aud:new URL(url).origin,header:options.headers.Authorization});
    return new Response(null,{status:201});
  });
  for(const persistent of [true,false]){
    clock+=24*3600000; // Retire entries from unrelated standalone tests.
    const beginning=clock,{s,env}=harness(),{record}=fixture(24);
    let engine=new Dispatch(s,env);
    const key=await engine.key();
    const send=i=>{
      const host=i===0?'web':'origin'+i;
      const sub={...record,endpoint:'https://'+host+'.push.apple.com/disposable-test-subscription'};
      const message={body:'Test',tag:'push-test-'+clock,end:clock+60000};
      return persistent?engine.sendMessage(sub,message):deliver(key,sub,message,{details:true});
    };
    const initial=sent.length;
    for(let i=0;i<20;i++){
      assert.equal((await send(i)).status,201);
      clock+=1000;
    }
    const original=sent[initial].header;
    assert.equal(sent.length-initial,20);
    assert.deepEqual(await send(20),{status:0,code:'unavailable',reason:'SenderPrepare'});
    assert.equal(sent.length-initial,20,'A full cache must refuse before contacting a new provider origin');
    if(persistent)engine=new Dispatch(s,env);
    assert.equal((await send(0)).status,201);
    assert.equal(sent.at(-1).header,original,'Existing origin must retain its original JWT after churn and restart');
    clock=beginning+3599000;
    const before=sent.length;
    assert.deepEqual(await send(20),{status:0,code:'unavailable',reason:'SenderPrepare'});
    assert.equal(sent.length,before);
    assert.equal((await send(0)).status,201);assert.equal(sent.at(-1).header,original);
    clock=beginning+3600000;
    assert.equal((await send(20)).status,201,'A slot becomes eligible exactly after one hour');
    if(persistent)assert.equal(Object.keys(engine.get('vapid')).length,20);
    clock+=20000;
    assert.equal((await send(0)).status,201);assert.notEqual(sent.at(-1).header,original);
    if(persistent)assert(Object.keys(engine.get('vapid')).length<=20);
  }
});
test('provider failures expose only bounded, allowlisted support reasons',{timeout:4000},async t=>{
  const {record}=fixture(21),key=await identity(),message={body:'Test',tag:'codex-123',end:Date.now()+120000};
  let response;
  t.mock.method(globalThis,'fetch',async()=>new Response(response.body,{status:response.status}));
  const cases=[
    ...[301,302,303,307,308].map(status=>[status,{reason:'BadJwtToken'},'provider']),
    [403,{reason:'VapidPkHashMismatch',endpoint:record.endpoint},'vapid','VapidPkHashMismatch'],
    [400,{reason:'BadJwtToken'},'vapid','BadJwtToken'],
    [400,{reason:'BadWebPushRequest'},'payload','BadWebPushRequest'],
    [503,{reason:'ServiceUnavailable'},'unavailable','ServiceUnavailable'],
    [429,{reason:'TooManyRequests'},'limit','TooManyRequests'],
    [410,{reason:'Unregistered'},'subscription'],
    [404,{reason:record.endpoint},'subscription'],
    [400,{reason:record.endpoint},'provider'],
    [503,{reason:'SenderPrepare'},'unavailable'],
    [503,{reason:'ProviderTransport'},'unavailable'],
    [400,{reason:'BadJwtToken',padding:'x'.repeat(1024)},'provider'],
    [500,'not JSON '+record.token,'unavailable']
  ];
  for(const [status,body,code,reason] of cases){
    response={body:typeof body==='string'?body:JSON.stringify(body),status};
    assert.deepEqual(await deliver(key,record,message,{details:true}),{status,code,...(reason?{reason}:{})});
  }
  // Existing standalone callers can still request the numeric provider status.
  response={body:'{}',status:403};
  assert.equal(await deliver(key,record,message),403);
});
test('sender diagnostics separate preparation from provider transport without leaking secrets or retrying',async t=>{
  const {record}=fixture(25),key=await identity(),message={body:'Test',tag:'push-test-'+now,end:Date.now()+60000};
  const privateError=Error([record.endpoint,record.token,record.keys.auth,record.keys.p256dh].join(' '));
  let fetches=0;
  t.mock.method(globalThis,'fetch',async()=>{fetches++;throw privateError});
  const cache={get(){throw privateError}};
  const prepare=await deliver(key,record,message,{cache,details:true});
  assert.deepEqual(prepare,{status:0,code:'unavailable',reason:'SenderPrepare'});
  assert.equal(fetches,0,'Preparation failure never contacts a provider');
  const transport=await deliver(key,record,message,{details:true});
  assert.deepEqual(transport,{status:0,code:'unavailable',reason:'ProviderTransport'});
  assert.equal(fetches,1,'A transport failure is not retried');
  const {engine}=harness();
  engine.key=async()=>{throw privateError};
  let sends=0;engine.send=async()=>{sends++;return 201};
  const signing=await engine.sendMessage(record,message);
  assert.deepEqual(signing,prepare);assert.equal(sends,0);
  for(const result of [prepare,transport,signing])
    for(const secret of [record.endpoint,record.token,record.keys.auth,record.keys.p256dh])
      assert(!JSON.stringify(result).includes(secret));
});
test('provider rejection preserves enrollment; expired endpoints retire it and stop its alarm',async()=>{
  const {engine,env,s}=harness(),{record}=fixture(22),test={...record,op:'test',scope:'arbitrations'};
  assert((await engine.api(record)).ok);
  for(const [provider,expected] of [
    ...[301,302,303,307,308].map(status=>[{status},{status:502,code:'provider'}]),
    [{status:403,reason:'BadJwtToken'},{status:502,code:'vapid',reason:'BadJwtToken'}],
    [{status:503,reason:'ServiceUnavailable'},{status:502,code:'unavailable',reason:'ServiceUnavailable'}],
    [{status:400,code:'subscription',reason:record.endpoint},{status:502,code:'provider'}],
    [429,{status:429,code:'limit'}]
  ]){
    env.status=provider;engine.sql('UPDATE devices SET tested=0');
    assert.deepEqual(await engine.api(test),expected);
    assert.equal(engine.one('SELECT count(*) n FROM devices').n,1);
  }
  env.status=410;engine.sql('UPDATE devices SET tested=0');
  assert.deepEqual(await engine.api(test),{status:410,code:'subscription'});
  assert.deepEqual(await engine.api(test),{status:404,code:'subscription'});
  assert.equal(engine.one('SELECT count(*) n FROM watch').n,0);assert.equal(s.next,null);
  assert((await engine.api(record)).ok);
  engine.send=async()=>{throw Error('Private transport detail '+record.endpoint)};
  assert.deepEqual(await engine.api(test),{status:503,code:'unavailable',reason:'SenderPrepare'});
  assert.equal(engine.one('SELECT count(*) n FROM devices').n,1);
  engine.sql('UPDATE devices SET expires=1');
  assert.deepEqual(await engine.api(test),{status:404,code:'subscription'});
  assert.equal(engine.one('SELECT count(*) n FROM devices').n,0);assert.equal(s.next,null);
  assert((await engine.api({...record,token:fixture(23).record.token})).ok,'An expired endpoint can enroll with a new device secret');
});
test('JSON requests accept absent Content-Length but enforce the actual byte limit',async()=>{
  const request=(body,headers={})=>new Request('https://local.invalid/v1',{
    method:'POST',headers:{'content-type':'application/json',...headers},body,duplex:'half'
  });
  const plain=request('{"op":"test"}');
  assert.equal(plain.headers.get('content-length'),null);
  assert.deepEqual(await readJSON(plain),{op:'test'});
  const text={text:'試験'},bytes=new TextEncoder().encode(JSON.stringify(text));
  const chunks=new ReadableStream({start(c){for(const byte of bytes)c.enqueue(new Uint8Array([byte]));c.close()}});
  assert.deepEqual(await readJSON(request(chunks)),text);
  const limit=49152,overhead=JSON.stringify({text:''}).length,exact={text:'x'.repeat(limit-overhead)};
  assert.deepEqual(await readJSON(request(JSON.stringify(exact))),exact);
  assert.equal(await readJSON(request(JSON.stringify({text:exact.text+'x'}),{'content-length':'1'})),undefined);
  for(const length of ['0','-1','NaN','49153'])
    assert.equal(await readJSON(request('{}',{'content-length':length})),undefined);
  for(const body of ['not JSON','[]','null','"text"',new Uint8Array([255])])
    assert.equal(await readJSON(request(body)),undefined);
  let cancelled=false;
  const oversized=new ReadableStream({start(c){c.enqueue(new Uint8Array(limit+1))},cancel(){cancelled=true}});
  assert.equal(await readJSON(request(oversized)),undefined);assert(cancelled);
});
test('no idle polling, ownership, guest isolation, pause and restart, test cooldown, unsubscribe',async()=>{
  const {engine,env,posts,polls,s,rotate}=harness(),{record}=fixture(1);
  await engine.run();assert.equal(s.next,null);
  assert.equal((await engine.api(record)).ok,true);
  assert.equal((await engine.api({...record,token:fixture(2).record.token,op:'off'})).status,403);
  assert.equal((await engine.api({...record,scope:'arbitrations',op:'test'})).ok,true);
  assert.equal((await engine.api({...record,scope:'arbitrations',op:'test'})).status,429);
  await engine.run();assert.equal(posts.length,1);
  assert.deepEqual(polls,['arbitrations']);
  rotate();env.PAUSED='yes';await engine.run();assert.equal(posts.length,1);
  assert.equal((await engine.api(record)).status,503);
  env.PAUSED='no';await engine.run();assert.equal(posts.length,2);
  assert(posts.every(({msg})=>msg.lang==='en'));
  rotate();await engine.run();assert.equal(posts.length,2);
  env.PAUSED='yes';await engine.api({...record,op:'off'});assert.equal(s.next,null);
  assert.equal(engine.one('select count(*) n from watch').n,0);
  assert.equal(engine.one('select count(*) n from devices').n,0);
});
for(const lead of [500,600000])test('first Arbitration watch survives a delayed initial alarm, '+lead+'ms before the hour',async t=>{
  const h=arbitrationHarness(t),record=h.record(200);h.at(h.target-lead);
  assert((await h.engine.api(record)).ok);assert.equal(h.engine.one('SELECT armed FROM watch').armed,h.target-lead);
  h.reopen();h.at(h.target+500);await h.engine.run();
  assert.equal(h.posts.length,1);assert.equal(h.posts[0].msg.body,'Palus · Pluto · Survival');
  const event=JSON.parse(h.engine.one('SELECT event FROM jobs').event);
  assert.equal(event.start,h.target);assert.equal(event.firstSample,true);
  assert.equal(h.s.next,h.target+3600000+500);assert.equal(h.reads,1);
  h.reopen();h.at(h.target+1000);await h.engine.run();assert.equal(h.posts.length,1,'No repeated alarm delivery');
  h.at(h.target+3600000+500);await h.engine.run();assert.equal(h.posts.length,2,'The next ordinary hour still delivers');
  assert.equal(new Set(h.posts.map(p=>p.msg.tag)).size,2);assert.equal(h.reads,1,'Reuse the schedule across restart');
});
test('Arbitrations already active when starred stay silent; unchanged saves retain the original arming time',async t=>{
  const h=arbitrationHarness(t),record=h.record(201);h.at(h.target+100);
  assert((await h.engine.api(record)).ok);h.at(h.target+1100);await h.engine.run();
  assert.equal(h.posts.length,0);assert.equal(h.engine.one('SELECT count(*) n FROM jobs').n,0);
  h.at(h.target+3600000+100);assert((await h.engine.api({...record,lang:'fr'})).ok);
  assert(h.engine.sql('SELECT armed FROM watch').every(row=>row.armed===h.target+100),'Renewal must not reset unchanged favorites');
  h.at(h.target+3600000+500);await h.engine.run();assert.equal(h.posts.length,1);
  assert.equal(h.posts[0].msg.lang,'fr');
});
test('legacy watch migration preserves unknown times and first-sample recovery selects only pre-hour devices',async t=>{
  const h=arbitrationHarness(t),legacy=h.record(202),early=h.record(203),late=h.record(204);
  assert((await h.engine.api(legacy)).ok);h.legacy();
  assert(h.engine.sql('SELECT armed FROM watch').every(row=>row.armed===0));
  h.reopen();assert(h.engine.sql('SELECT armed FROM watch').every(row=>row.armed===0),'Migration is idempotent');
  h.at(h.target-500);assert((await h.engine.api(early)).ok);
  h.at(h.target+100);assert((await h.engine.api(late)).ok);
  h.at(h.target+500);await h.engine.run();
  assert.deepEqual(h.posts.map(p=>p.sub.endpoint),[early.endpoint],
    'A late device or an unknown legacy timestamp must not inherit the recovered first occurrence');
  h.at(h.target+3600000+500);await h.engine.run();
  assert.deepEqual(new Set(h.posts.slice(1).map(p=>p.sub.endpoint)),new Set([legacy.endpoint,early.endpoint,late.endpoint]),
    'Known and legacy watches keep normal future-hour behavior');
});
test('a legacy-only first snapshot stays silent and its later hour still delivers',async t=>{
  const h=arbitrationHarness(t),record=h.record(205);await h.engine.api(record);h.legacy();
  h.at(h.target+500);await h.engine.run();assert.equal(h.posts.length,0);
  h.at(h.target+3600000+500);await h.engine.run();assert.equal(h.posts.length,1);
});
test('removing and re-adding a favorite after the hour cannot inherit an undrained occurrence',async t=>{
  const h=arbitrationHarness(t),record=h.record(206);await h.engine.api(record);
  h.at(h.target+500);await h.engine.capture('arbitrations',Date.now());
  assert.equal(h.engine.one('SELECT count(*) n FROM jobs WHERE due>0').n,1);
  h.at(h.target+600);await h.engine.api({...record,filters:{arbitrations:[h.node(h.target+3600000)]}});
  h.at(h.target+700);await h.engine.api(record);h.reopen();
  assert.equal(h.engine.one('SELECT armed FROM watch WHERE topic=?',h.node(h.target)).armed,h.target+700);
  await h.engine.drain(Date.now());assert.equal(h.posts.length,0);
  h.at(h.target+3600000+500);await h.engine.run();assert.equal(h.posts.length,1,'The unchanged later favorite remains armed');
});
for(const readd of [false,true])test('Arbitration eligibility is rechecked after signing preparation, re-add='+readd,async t=>{
  const h=arbitrationHarness(t),record=h.record(212),fissures=[{mode:0,node:'Hepit (Void)'}];
  record.filters.fissures=fissures;await h.engine.api(record);
  h.at(h.target+500);await h.engine.capture('arbitrations',Date.now());
  const signingKey=await h.engine.key();
  let entered,release;const ready=new Promise(resolve=>entered=resolve),gate=new Promise(resolve=>release=resolve);
  h.engine.key=async()=>{entered();await gate;return signingKey};
  const sending=h.engine.drain(Date.now());await ready;
  h.at(h.target+600);await h.engine.api({...record,filters:{fissures}});
  if(readd){
    h.at(h.target+700);await h.engine.api(record);
    assert.equal(h.engine.one('SELECT armed FROM watch WHERE topic=?',h.node(h.target)).armed,h.target+700);
  }
  assert.equal(h.engine.one('SELECT count(*) n FROM devices').n,1,'Another enabled tracker keeps the device enrolled');
  release();await sending;assert.equal(h.posts.length,0,'Changed favorites cannot inherit an already-claimed batch');
  assert.equal(h.engine.budget(Date.now()).attempts,1,'Do not refund or replay the conservative claim');
  await h.engine.drain(Date.now());assert.equal(h.posts.length,0);
});
test('an empty enabled Arbitration list arms only when a favorite is actually saved',async t=>{
  const h=arbitrationHarness(t),record=h.record(207);
  await h.engine.api({...record,filters:{arbitrations:[]}});await h.engine.run();
  assert.equal(h.reads,0);assert.equal(h.engine.get('times'),null);
  h.at(h.target-500);await h.engine.api(record);h.at(h.target+500);await h.engine.run();
  assert.equal(h.posts.length,1);assert.equal(h.reads,1);
});
test('recovered first Arbitration occurrences still respect device quiet hours',async t=>{
  const h=arbitrationHarness(t),record={...h.record(208),quiet:[1320,480]};await h.engine.api(record);
  h.at(h.target+500);await h.engine.run();assert.equal(h.posts.length,0);assert.equal(h.engine.budget(Date.now()).attempts,0);
  assert((await h.engine.api({...record,op:'test',scope:'arbitrations'})).ok,'Explicit tests continue to bypass quiet hours');
  h.at(h.target+3600000+500);await h.engine.run();assert.equal(h.posts.length,2,'The next 08:00 occurrence is outside quiet hours');
  assert.equal(h.posts.filter(p=>p.msg.tag.startsWith('codex-')).length,1,'No quiet-hour backfill');
});
test('a successful earlier test can exhaust the daily cap; alarms resume at UTC reset without backfill',async t=>{
  const h=arbitrationHarness(t),midnight=Date.UTC(2026,11,15),record=h.record(209);
  record.filters.arbitrations.push(h.node(midnight));await h.engine.api(record);
  h.engine.put('budget',{day:Math.floor(Date.now()/86400000),attempts:2499,edits:0});
  assert((await h.engine.api({...record,op:'test',scope:'arbitrations'})).ok);
  h.at(h.target+500);await h.engine.run();assert.equal(h.posts.length,1,'No automatic attempt beyond the cap');
  assert.equal(h.engine.budget(Date.now()).attempts,2500);
  assert.equal((await h.engine.api({...record,op:'test',scope:'arbitrations'})).reason,'delivery');
  h.at(h.target+600001);await h.engine.run();assert.equal(h.s.next,midnight+1000);
  h.at(midnight+1000);await h.engine.run();assert.equal(h.posts.length,2);
  assert.equal(h.posts[1].msg.end,midnight+3600000,'Only the current new-day occurrence may send');
  assert.equal(h.engine.budget(Date.now()).attempts,1);
});
test('Arbitration delivery uses the last available attempt once and ignores the registration edit cap',async t=>{
  const h=arbitrationHarness(t),first=h.record(210),second=h.record(211);
  await h.engine.api(first);await h.engine.api(second);
  h.engine.put('budget',{day:Math.floor(Date.now()/86400000),attempts:2499,edits:24000});
  h.at(h.target+500);await h.engine.run();
  assert.deepEqual(h.posts.map(p=>p.sub.endpoint),[first.endpoint]);assert.equal(h.engine.budget(Date.now()).attempts,2500);
  await h.engine.run();assert.equal(h.posts.length,1,'The daily cap also applies between alarm batches');
});
for(const feed of ['fissures','world','cetus'])test('shared activation timing recovers '+feed+' once and excludes late/legacy watches',async t=>{
  const data=feedFixture(feed),duration=3600000;let phase=0;
  const h=timedHarness(t,feed,data.filters,time=>parse(feed,data.raw(h.target+phase*duration,h.target+(phase+1)*duration),time));
  const legacy=h.record(220),early=h.record(221),late=h.record(222);
  await h.engine.api(legacy);h.engine.sql('UPDATE watch SET armed=0');await h.engine.api(early);
  h.at(h.target+100);await h.engine.api(late);h.reopen();await h.tick(h.target+500);
  assert.deepEqual(h.posts.map(p=>p.sub.endpoint),[early.endpoint]);
  const event=JSON.parse(h.engine.one('SELECT event FROM jobs').event);
  assert.equal(event.start,h.target);assert.equal(event.firstSample,true);assert.equal(event.capturedAt,h.target+500);
  h.reopen();await h.tick(h.target+1000);assert.equal(h.posts.length,1,'Restart cannot replay the recovered occurrence');
  phase=1;await h.tick(h.target+duration+4000);
  assert.deepEqual(new Set(h.posts.slice(1).map(p=>p.sub.endpoint)),new Set([legacy.endpoint,early.endpoint,late.endpoint]));
  assert.equal(new Set(h.posts.map(p=>p.msg.tag)).size,2);
});
for(const feed of ['oracle','field'])test('failed first '+feed+' read cannot turn its unknown-start initial snapshot into a delivery',async t=>{
  const data=feedFixture(feed),duration=3600000;let failed=true,phase=0;
  const h=timedHarness(t,feed,data.filters,time=>{
    if(failed)throw Error('disposable first-read outage');
    return parse(feed,data.raw(h.target+phase*duration,h.target+(phase+1)*duration),time);
  });
  await h.engine.api(h.record(223));await h.tick(h.target+500);
  assert.equal(h.engine.get('recent-'+feed),null);assert.equal(h.posts.length,0);
  assert.equal(h.engine.get('times')[feed],h.target+90500);
  failed=false;h.reopen();await h.tick(h.target+90500);assert.equal(h.posts.length,0,'First successful sample must remain silent');
  assert(Array.isArray(h.engine.get('recent-'+feed)));
  phase=1;await h.tick(h.target+duration+4000);assert.equal(h.posts.length,1);
  const event=JSON.parse(h.engine.one('SELECT event FROM jobs').event);
  assert.equal(event.start,undefined);assert.equal(event.firstSample,false);assert.equal(event.capturedAt,h.target+duration+4000);
});
test('a successful empty snapshot survives restart and is written only once',async t=>{
  let event;
  const h=timedHarness(t,'fissures',{fissures:[{mode:0,node:'Hepit (Void)'}]},time=>({next:time+1000,events:event?[event]:[]}));
  await h.engine.api(h.record(224));let writes=0;const put=h.engine.put.bind(h.engine);
  h.engine.put=(key,value)=>{if(key==='recent-fissures')writes++;return put(key,value)};
  await h.tick(h.target);await h.tick(h.target+1000);assert.equal(writes,1);assert.deepEqual(h.engine.get('recent-fissures'),[]);
  event={scope:'fissures',id:'empty-then-new',end:h.target+3600000,topics:['0|hepit (void)'],
    row:{node:'Hepit (Void)',tier:'Lith',type:'Capture',path:0}};
  h.reopen();await h.tick(h.target+2000);assert.equal(h.posts.length,1,'An empty success is an established baseline');
});
test('re-enabling an unwatched unknown-start feed establishes a fresh silent baseline only for that feed',async t=>{
  const data=feedFixture('oracle'),fissures=[{mode:0,node:'Hepit (Void)'}];let phase=0;
  const h=timedHarness(t,'oracle',data.filters,time=>parse('oracle',data.raw(0,h.target+(phase+1)*3600000),time));
  const record=h.record(225);record.filters.fissures=fissures;
  await h.engine.api(record);await h.tick(h.target+500);assert.equal(h.posts.length,0);
  const other=[['untouched-fissure',h.target+7200000]];h.engine.put('recent-fissures',other);
  h.engine.put('times',{...h.engine.get('times'),fissures:h.target+12345});
  h.at(h.target+1000);await h.engine.api({...record,filters:{fissures}});
  h.at(h.target+3600000+4000);phase=1;await h.engine.api(record);
  assert.equal(h.engine.get('recent-oracle'),null);assert.equal(h.engine.get('times').oracle,undefined);
  assert.deepEqual(h.engine.get('recent-fissures'),other);assert.equal(h.engine.get('times').fissures,h.target+12345);
  await h.tick(Date.now());assert.equal(h.posts.length,0,'An earlier inactive watching period cannot authorize this initial snapshot');
  phase=2;await h.tick(h.target+7200000+4000);assert.equal(h.posts.length,1);
});
for(const change of ['path','search','hidden','quiet'])test('current '+change+' preferences suppress an already-claimed Bounty before sending',async t=>{
  const data=feedFixture('world');
  const h=timedHarness(t,'world',data.filters,time=>parse('world',data.raw(h.target,h.target+3600000),time));
  const record=h.record(226);await h.engine.api(record);h.at(h.target+500);await h.engine.capture('world',Date.now());
  const signingKey=await h.engine.key();let entered,release;
  const ready=new Promise(resolve=>entered=resolve),gate=new Promise(resolve=>release=resolve);
  h.engine.key=async()=>{entered();await gate;return signingKey};
  const sending=h.engine.drain(Date.now());await ready;h.at(h.target+600);
  const changed=structuredClone(record);
  if(change==='hidden')changed.hidden=['e'];else if(change==='quiet')changed.quiet=[360,480];
  else changed.filters.bounties[0][change]=change==='path'?'steel':'unmatched-fixture-search';
  assert((await h.engine.api(changed)).ok);assert.equal(h.engine.one('SELECT armed FROM watch').armed,h.target-500);
  release();await sending;assert.equal(h.posts.length,0);assert.equal(h.engine.budget(Date.now()).attempts,1);
  await h.engine.api(record);await h.engine.drain(Date.now());assert.equal(h.posts.length,0,'Suppressed claims never replay');
});
for(const readd of [false,true])test('unknown-start captured jobs recheck watch membership after signing, re-add='+readd,async t=>{
  const data=feedFixture('field');let phase=0;
  const h=timedHarness(t,'field',data.filters,time=>parse('field',data.raw(0,h.target+(phase+1)*3600000),time));
  const record=h.record(227);await h.engine.api(record);await h.tick(h.target+500);
  phase=1;h.at(h.target+3600000+4000);await h.engine.capture('field',Date.now());
  const signingKey=await h.engine.key();let entered,release;
  const ready=new Promise(resolve=>entered=resolve),gate=new Promise(resolve=>release=resolve);
  h.engine.key=async()=>{entered();await gate;return signingKey};
  const sending=h.engine.drain(Date.now());await ready;h.at(Date.now()+100);
  await h.engine.api({...record,filters:{arbitrations:[]}});
  if(readd){h.at(Date.now()+100);await h.engine.api(record)}
  release();await sending;assert.equal(h.posts.length,0);assert.equal(h.engine.budget(Date.now()).attempts,1);
  assert.equal(h.engine.one('SELECT count(*) n FROM devices').n,1);
  await h.engine.drain(Date.now());assert.equal(h.posts.length,0);
});
test('legacy jobs without activation or capture time still require a current matching watch',async t=>{
  const h=timedHarness(t,'fissures',{fissures:[{mode:0,node:'Hepit (Void)'}]},()=>({events:[],next:Date.now()+1000}));
  const record=h.record(228);await h.engine.api(record);
  const event={scope:'fissures',id:'legacy-job',end:h.target+3600000,topics:['0|hepit (void)'],
    row:{node:'Hepit (Void)',tier:'Lith',type:'Capture',path:0}};
  h.engine.sql('INSERT INTO jobs VALUES(?,?,?,?,?,?)','L'.repeat(43),JSON.stringify(event),event.end,0,1,Date.now());
  await h.engine.drain(Date.now());assert.equal(h.posts.length,1,'Preserve legacy eligibility when its watch still matches');
  h.engine.sql('INSERT INTO jobs VALUES(?,?,?,?,?,?)','M'.repeat(43),JSON.stringify({...event,id:'legacy-disabled'}),event.end,0,1,Date.now());
  const signingKey=await h.engine.key();let entered,release;
  const ready=new Promise(resolve=>entered=resolve),gate=new Promise(resolve=>release=resolve);
  h.engine.key=async()=>{entered();await gate;return signingKey};
  const sending=h.engine.drain(Date.now());await ready;
  await h.engine.api({...record,filters:{arbitrations:[]}});release();await sending;
  assert.equal(h.posts.length,1,'Legacy compatibility cannot bypass current opt-out');
});
test('a trusted future adapter inherits timing, future activation guards and bounded topics without API scope access',async t=>{
  const feed='fixture-future-feed',scope='fixture-future',topic='fixture-future|mission';let event;
  const render=(e,prefs)=>({title:'Future fixture',body:e.row.name,tool:e.scope,end:e.end,guest:prefs.guest});
  const h=timedHarness(t,feed,{arbitrations:[]},time=>({events:event?[event]:[],next:time+1000}),render);
  const record=h.record(229);
  assert.equal((await h.engine.api({...record,filters:{[scope]:['mission']}})).status,400,'Registry/API scopes remain fixed');
  assert.equal(describe({scope,row:{},end:h.target+3600000},{lang:'en',guest:true,filters:{}}),null,'Production renderer rejects an unimplemented scope');
  await h.engine.api(record);
  // Simulate a deliberately installed trusted adapter, never a public registry mutation.
  const prefs=JSON.parse(h.engine.one('SELECT prefs FROM devices').prefs);prefs.filters[scope]=[];
  h.engine.sql('UPDATE devices SET prefs=?',JSON.stringify(prefs));
  h.engine.sql('INSERT INTO watch(topic,id,feed,armed) VALUES(?,?,?,?)',topic,1,feed,h.target-500);
  event={scope,id:'future-one',start:h.target,end:h.target+3600000,topics:[topic],row:{name:'First fixture mission'}};
  await h.tick(h.target+500);assert.equal(h.posts.length,1);assert.equal(h.posts[0].msg.tool,scope);
  h.reopen();await h.tick(h.target+1500);assert.equal(h.posts.length,1);
  event={...event,id:'not-active-yet',start:h.target+5000,row:{name:'Later fixture mission'}};
  await h.tick(h.target+2500);assert.equal(h.posts.length,1);
  assert(!h.engine.get('recent-'+feed).some(([id])=>id===event.id),'Future occurrences remain unseen until active');
  await h.tick(h.target+5500);assert.equal(h.posts.length,2);
  event={...event,id:'third-topic',start:h.target+6000,topics:['fixture-future|a','fixture-future|b',topic]};
  await h.tick(h.target+6500);assert.equal(h.posts.length,2,'More than two topics must not partially dispatch');
  assert(!h.engine.get('recent-'+feed).some(([id])=>id===event.id));
  event={...event,topics:['fixture-future|a',topic]};await h.tick(h.target+7500);assert.equal(h.posts.length,3);
});
test('delayed lock-screen test survives the page closing, respects limits and cancels on opt-out',async()=>{
  const {engine,posts,s,env}=harness(),{record}=fixture(11);
  await engine.api(record);await engine.run();
  const test={...record,scope:'arbitrations',op:'test',delay:15};
  assert.equal((await engine.api({...test,delay:1})).status,400);
  const queued=await engine.api(test);
  assert.equal(queued.ok,true);assert.equal(queued.delayed,true);assert.match(queued.tag,/^push-test-\d+$/);
  const job=engine.one('SELECT * FROM test_jobs');
  assert(job.due>Date.now());assert(s.next<=job.due);
  assert.equal((await engine.api(test)).status,429);
  await engine.run();assert.equal(posts.length,0);
  engine.sql('UPDATE test_jobs SET due=1');
  await engine.run();await engine.run();
  assert.equal(posts.length,1);assert.equal(posts[0].msg.tag,queued.tag);
  assert.equal(posts[0].msg.lang,'en');
  assert.equal(engine.one('SELECT count(*) n FROM test_jobs').n,0);
  engine.sql('UPDATE devices SET tested=0');await engine.api(test);
  await engine.api({...record,op:'off'});await engine.run();
  assert.equal(posts.length,1);assert.equal(s.next,null);
  await engine.api(record);await engine.api(test);
  engine.sql('UPDATE test_jobs SET due=1,expires=2');await engine.run();
  assert.equal(posts.length,1);
  engine.sql('UPDATE devices SET tested=0');await engine.api(test);
  engine.sql('UPDATE test_jobs SET due=1');
  env.PAUSED='yes';await engine.run();assert.equal(posts.length,1);
});
test('due lock-screen tests precede slow feeds and ordinary sends, with a durable result',async t=>{
  let clock=Date.UTC(2026,11,14,12);
  const beginning=clock;t.mock.method(Date,'now',()=>clock);
  const {engine,s,env}=harness(),events=[],posts=[];
  let record;
  for(let i=0;i<9;i++){
    const item=fixture(30+i).record;
    if(!i){item.quiet=[0,1439];record=item}
    assert((await engine.api(item)).ok);
  }
  assert(muted({zone:'UTC',quiet:record.quiet},clock),'explicit tests also work during quiet hours');
  for(const feed of ['fissures','oracle','world','field','cetus'])engine.sql('INSERT INTO watch(topic,id,feed) VALUES(?,?,?)','fixture-'+feed,1,feed);
  engine.put('times',Object.fromEntries(['arbitrations','fissures','oracle','world','field','cetus'].map(feed=>[feed,clock-1])));
  const event={scope:'arbitrations',id:'fixture-existing-job',end:clock+3600000,topics:['SolNode25'],
    row:{index:model.arbitrationData.nodes.findIndex(n=>n[0]==='SolNode25')}};
  engine.sql('INSERT INTO jobs VALUES(?,?,?,?,?,?)','Z'.repeat(43),JSON.stringify(event),event.end,0,9,clock);
  let normal=0;
  engine.send=async(_key,_sub,message)=>{
    const test=message.tag.startsWith('push-test-');
    events.push(test?'test':'mission');posts.push({message,at:clock});
    if(!test&&normal++%4===0)clock+=5900;
    return 201;
  };
  engine.read=async feed=>{
    events.push(feed);clock+=['fissures','world'].includes(feed)?13900:6900;
    return {events:[],next:clock+60000};
  };
  const queued=await engine.api({...record,op:'test',scope:'arbitrations',delay:15});
  clock+=15001;await engine.run();
  assert.equal(events[0],'test');assert.equal(posts[0].message.tag,queued.tag);
  assert.equal(posts[0].message.end,posts[0].at+60000);
  assert.equal(posts.filter(p=>p.message.tag===queued.tag).length,1);assert.equal(normal,8);
  assert(clock>beginning+75000,'the previous ordering exhausted the queued test window');
  const restarted=new Dispatch(s,env);
  assert.deepEqual(await restarted.api({...record,op:'testStatus',scope:'arbitrations',tag:queued.tag}),
    {ok:true,tag:queued.tag,state:'sent'});
  assert.equal(engine.one('SELECT count(*) n FROM test_jobs').n,0);
});
test('a test queued during an awaited feed is dispatched before the next feed',async t=>{
  let clock=now+200000;t.mock.method(Date,'now',()=>clock);
  const {engine,posts}=harness(),{record}=fixture(40),events=[];
  await engine.api(record);
  engine.sql('INSERT INTO watch(topic,id,feed) VALUES(?,?,?)','fixture-fissures',1,'fissures');
  let entered,resume;
  const waiting=new Promise(resolve=>entered=resolve),gate=new Promise(resolve=>resume=resolve);
  engine.read=async feed=>{
    events.push(feed);
    if(feed==='arbitrations'){entered();await gate}
    return {events:[],next:clock+60000};
  };
  engine.send=async(_key,_sub,msg)=>{events.push('test');posts.push({msg});return 201};
  const running=engine.run();await waiting;
  const queued=await engine.api({...record,op:'test',scope:'arbitrations',delay:15});
  clock+=20000;resume();await running;
  assert.deepEqual(events,['arbitrations','test','fissures']);
  assert.equal(posts.length,1);assert.equal(posts[0].msg.tag,queued.tag);
  assert.equal(posts[0].msg.end,clock+60000);
});
test('an interrupted claimed test expires after restart without retrying or idle feed polling',async t=>{
  let clock=now+250000;t.mock.method(Date,'now',()=>clock);
  const {engine,s,env,posts,polls}=harness(),{record}=fixture(44);
  record.filters.arbitrations=[];await engine.api(record);
  const queued=await engine.api({...record,op:'test',scope:'arbitrations',delay:15}),queuedAt=clock;
  clock+=15001;
  engine.sendMessage=async()=>{throw Error('simulated interruption after the durable claim')};
  await assert.rejects(engine.run(),/simulated interruption/);
  assert.equal(engine.one('SELECT count(*) n FROM test_jobs').n,0);
  assert.equal(s.next,clock+30000);
  let retries=0;
  const restarted=new Dispatch(s,env,async()=>{retries++;return 201});
  clock+=30001;await restarted.run();
  assert.deepEqual(await restarted.api({...record,op:'testStatus',scope:'arbitrations',tag:queued.tag}),
    {ok:true,tag:queued.tag,state:'expired'});
  assert.equal(s.next,queuedAt+600000);
  clock=queuedAt+600001;await restarted.run();
  assert.equal(restarted.one('SELECT count(*) n FROM test_results').n,0);
  assert.equal(retries,0);assert.equal(posts.length,0);assert.equal(polls.length,0);
});
test('immediate and delayed tests retain only fixed sender diagnostics across restart',async t=>{
  let clock=now+275000;t.mock.method(Date,'now',()=>clock);
  for(const [input,expected] of [['SenderPrepare','SenderPrepare'],['ProviderTransport','ProviderTransport'],
    ['untrusted private error','SenderPrepare'],['BadJwtToken','SenderPrepare']]){
    const {engine,s,env}=harness(),{record}=fixture(45);
    record.filters.arbitrations=[];await engine.api(record);
    let sends=0;
    engine.send=async()=>{sends++;return {status:0,reason:input,endpoint:record.endpoint,token:record.token}};
    const request={...record,op:'test',scope:'arbitrations'};
    assert.deepEqual(await engine.api(request),{status:503,code:'unavailable',reason:expected});
    const immediateTag='push-test-'+clock;
    const check=tag=>({...record,op:'testStatus',scope:'arbitrations',tag});
    const immediate=await engine.api(check(immediateTag));
    assert.deepEqual(immediate,{ok:true,tag:immediateTag,state:'failed',code:'unavailable',reason:expected});
    clock+=31000;
    const queued=await engine.api({...request,delay:15});
    clock+=15000;await engine.run();
    const restarted=new Dispatch(s,env),delayed=await restarted.api(check(queued.tag));
    assert.deepEqual(delayed,{ok:true,tag:queued.tag,state:'failed',code:'unavailable',reason:expected});
    assert.equal(sends,2);assert.equal(engine.one('SELECT count(*) n FROM test_jobs').n,0);
    const persisted=engine.one('SELECT status,reason FROM test_results');
    assert.deepEqual({...persisted},{status:0,reason:expected});
    for(const result of [immediate,delayed,persisted])
      for(const secret of [record.endpoint,record.token,record.keys.auth,record.keys.p256dh])
        assert(!JSON.stringify(result).includes(secret));
    clock+=30001;await engine.run();assert.equal(sends,2,'Observed failures do not resend a test');
  }
  const {engine,s,env,posts}=harness(),{record}=fixture(46);
  record.filters.arbitrations=[];await engine.api(record);
  const queued=await engine.api({...record,op:'test',scope:'arbitrations',delay:15});
  let keyCalls=0;
  engine.key=async()=>{keyCalls++;throw Error('Private signing failure '+record.token)};
  clock+=15000;await engine.run();
  const restarted=new Dispatch(s,env);
  assert.deepEqual(await restarted.api({...record,op:'testStatus',scope:'arbitrations',tag:queued.tag}),
    {ok:true,tag:queued.tag,state:'failed',code:'unavailable',reason:'SenderPrepare'});
  assert.equal(keyCalls,1);assert.equal(posts.length,0);
  assert.equal(engine.one('SELECT count(*) n FROM test_jobs').n,0);
});
test('test results are authenticated, bounded, durable and isolated from an older in-flight test',async t=>{
  let clock=now+300000;t.mock.method(Date,'now',()=>clock);
  const {engine,s,env}=harness(),{record}=fixture(41);
  assert((await engine.api(record)).ok);
  const test={...record,op:'test',scope:'arbitrations',delay:15};
  const status=tag=>({...record,op:'testStatus',scope:'arbitrations',tag});
  let entered,resume,attempts=0;
  const waiting=new Promise(resolve=>entered=resolve),gate=new Promise(resolve=>resume=resolve);
  engine.send=async()=>{
    if(!attempts++){entered();await gate;return 201}
    return {status:403,reason:'BadJwtToken',private:record.endpoint};
  };
  const older=await engine.api(test);clock+=15001;
  const running=engine.run();await waiting;
  clock+=31000;const queued=await engine.api(test);resume();await running;
  assert.notEqual(older.tag,queued.tag);
  assert.deepEqual(await engine.api(status(queued.tag)),{ok:true,tag:queued.tag,state:'queued'});
  assert.deepEqual(await engine.api(status(older.tag)),{ok:true,tag:older.tag,state:'unknown'});
  assert.equal(engine.one('SELECT count(*) n FROM test_results').n,1);
  const foreign={...status(queued.tag),token:fixture(42).record.token};
  assert.deepEqual(await engine.api(foreign),{status:404,code:'subscription'});
  assert.deepEqual(await engine.api({...foreign,endpoint:fixture(43).record.endpoint}),{status:404,code:'subscription'});
  assert.equal((await engine.api({...status(queued.tag),tag:record.endpoint})).status,400);
  assert.deepEqual(await engine.api({...status(queued.tag),scope:'fissures'}),{ok:true,tag:queued.tag,state:'unknown'});
  clock+=15001;await engine.run();
  const restarted=new Dispatch(s,env),failed=await restarted.api(status(queued.tag));
  assert.deepEqual(failed,{ok:true,tag:queued.tag,state:'failed',code:'vapid',reason:'BadJwtToken'});
  for(const secret of [record.endpoint,record.token,record.keys.auth,record.keys.p256dh])assert(!JSON.stringify(failed).includes(secret));
  clock+=600000;
  assert.deepEqual(await restarted.api(status(queued.tag)),{ok:true,tag:queued.tag,state:'unknown'});
  assert.equal(restarted.one('SELECT count(*) n FROM test_results').n,0);
  restarted.send=async()=>201;
  const immediate=await restarted.api({...test,delay:undefined});
  assert.deepEqual(immediate,{ok:true,tag:'push-test-'+clock});
  assert.deepEqual(await restarted.api(status(immediate.tag)),{ok:true,tag:immediate.tag,state:'sent'});
  clock+=31000;
  const expired=await restarted.api(test);
  env.PAUSED='yes';clock+=75001;
  assert.deepEqual(await restarted.api({...status(expired.tag),token:foreign.token}),{status:404,code:'subscription'});
  assert.equal(restarted.one('SELECT state FROM test_results').state,'queued','unowned requests do not mutate the result');
  assert.deepEqual(await restarted.api(status(expired.tag)),{ok:true,tag:expired.tag,state:'expired'});
  assert.equal(restarted.one('SELECT count(*) n FROM test_jobs').n,0);
  assert.equal(attempts,2);
  restarted.sql('UPDATE devices SET expires=1');
  assert.deepEqual(await restarted.api(status(expired.tag)),{status:404,code:'subscription'});
  assert.equal(restarted.one('SELECT count(*) n FROM test_results').n,0);assert.equal(s.next,null);
});
test('indexed delivery, across batches, matching only, stale endpoint removal and daily cap',async()=>{
  const {engine,posts,env,rotate}=harness();
  for(let i=0;i<23;i++){
    const {record}=fixture(i);
    if(i===0)record.filters.arbitrations=['SolNode711'];
    assert((await engine.api(record)).ok);
  }
  await engine.run();rotate();env.status=410;await engine.run();
  assert.equal(posts.length,12);
  assert.equal(engine.one('select count(*) n from devices').n,11);
  engine.sql('update jobs set due=1');
  engine.put('budget',{day:Math.floor(Date.now()/86400000),edits:0,attempts:2498});
  await engine.run();await engine.run();
  assert.equal(posts.length,14);assert.equal(new Set(posts.map(x=>x.sub.endpoint)).size,14);
  assert(posts.every(x=>!x.sub.endpoint.endsWith('-0')));
});
test('accepted delayed tests reserve the last daily slot against ordinary and immediate sends',async t=>{
  let clock=Date.UTC(2026,11,14,12);t.mock.method(Date,'now',()=>clock);
  const {engine,posts,s}=harness(),first=fixture(70).record,second=fixture(71).record;
  await engine.api(first);await engine.api(second);
  engine.put('times',{arbitrations:clock+3600000});
  engine.put('budget',{day:Math.floor(clock/86400000),attempts:2499,edits:0});
  const queued=await engine.api({...first,op:'test',scope:'arbitrations',delay:15});
  assert.equal(queued.ok,true);assert.equal(engine.budget(clock).attempts,2499);
  assert.equal(engine.reserved(clock),1);
  assert.deepEqual(await engine.api({...second,op:'test',scope:'arbitrations'}),
    {status:429,code:'limit',reason:'delivery',retryAfter:43200});
  queuedMission(engine,clock);await engine.drain(clock);await engine.schedule();
  assert.equal(posts.length,0);assert.equal(engine.one('SELECT cursor FROM jobs').cursor,0);
  assert.equal(s.next,clock+15000,'A reservation waits for its test, not a one-second ordinary-job loop');
  clock+=15000;await engine.run();
  assert.equal(posts.length,1);assert.equal(posts[0].msg.tag,queued.tag);
  assert.equal(engine.reserved(clock),0);assert.equal(engine.budget(clock).attempts,2500);
  assert.deepEqual(await engine.api({...first,op:'testStatus',scope:'arbitrations',tag:queued.tag}),
    {ok:true,tag:queued.tag,state:'sent'});
  await engine.drain(clock);assert.equal(posts.length,1);
});
test('concurrent immediate and delayed tests cannot overbook the shared daily cap',async t=>{
  let clock=Date.UTC(2026,11,14,12);t.mock.method(Date,'now',()=>clock);
  const {engine,posts}=harness(),records=Array.from({length:18},(_,i)=>fixture(80+i).record);
  for(const record of records)await engine.api(record);
  engine.put('budget',{day:Math.floor(clock/86400000),attempts:2490,edits:0});
  const results=await Promise.all(records.map((record,i)=>engine.api({...record,op:'test',scope:'arbitrations',...(i%2?{delay:15}:{})})));
  assert.equal(results.filter(result=>result.ok).length,10);
  assert.equal(results.filter(result=>result.status===429&&result.reason==='delivery').length,8);
  assert.equal(engine.budget(clock).attempts+engine.reserved(clock),2500);
  clock+=15000;await engine.drainTests(clock);
  assert.equal(engine.budget(clock).attempts,2500);assert.equal(engine.reserved(clock),0);
  assert.equal(posts.length,10);assert.equal(new Set(posts.map(post=>post.sub.endpoint)).size,10);
});
test('test reservations survive the UTC reset without being counted twice',async t=>{
  let clock=Date.UTC(2026,11,14,23,59,50);t.mock.method(Date,'now',()=>clock);
  const {engine,posts}=harness(),first=fixture(100).record,second=fixture(101).record;
  await engine.api(first);await engine.api(second);
  engine.put('budget',{day:Math.floor(clock/86400000),attempts:2499,edits:23990});
  const queued=await engine.api({...first,op:'test',scope:'arbitrations',delay:15});
  assert.equal(queued.ok,true);assert.equal(engine.budget(clock).edits,24000);
  clock+=10000;
  assert.deepEqual(engine.budget(clock),{day:Math.floor(clock/86400000),attempts:0,edits:0});
  assert.equal(engine.reserved(clock),1);
  // Other deliveries use the new day's allowance while this test still waits.
  engine.put('budget',{day:Math.floor(clock/86400000),attempts:2499,edits:0});
  assert.deepEqual(await engine.api({...second,op:'test',scope:'arbitrations'}),
    {status:429,code:'limit',reason:'delivery',retryAfter:86400});
  clock+=5000;await engine.drainTests(clock);
  assert.equal(posts.length,1);assert.equal(posts[0].msg.tag,queued.tag);
  assert.equal(engine.budget(clock).attempts,2500);assert.equal(engine.reserved(clock),0);
  clock=Date.UTC(2026,11,16);await engine.schedule();
  assert.equal((await engine.api({...second,op:'test',scope:'arbitrations'})).ok,true);
  assert.equal(engine.budget(clock).attempts,1);
});
test('requests crossing midnight during crypto validation cannot reset newer budget counters',async t=>{
  const midnight=Date.UTC(2026,11,15);let clock=midnight-1;
  t.mock.method(Date,'now',()=>clock);
  const {engine}=harness(),record=fixture(107).record;
  await engine.api(record);
  const digest=crypto.subtle.digest.bind(crypto.subtle),importKey=crypto.subtle.importKey.bind(crypto.subtle);
  let phase='test';
  t.mock.method(crypto.subtle,'digest',async(...args)=>{
    const result=await digest(...args);
    if(phase==='test'){
      phase='';clock=midnight;
      engine.put('budget',{day:Math.floor(clock/86400000),attempts:2500,edits:0});
    }
    return result;
  });
  assert.deepEqual(await engine.api({...record,op:'test',scope:'arbitrations'}),
    {status:429,code:'limit',reason:'delivery',retryAfter:86400});
  assert.equal(engine.budget(clock).attempts,2500);
  clock=midnight-1;phase='save';
  t.mock.method(crypto.subtle,'importKey',async(...args)=>{
    const result=await importKey(...args);
    if(phase==='save'){
      phase='';clock=midnight;
      engine.put('budget',{day:Math.floor(clock/86400000),attempts:0,edits:24000});
    }
    return result;
  });
  assert.deepEqual(await engine.api(record),{status:429,code:'limit',reason:'edits',retryAfter:86400});
  assert.equal(engine.budget(clock).edits,24000);
});
test('replacement reuses a test reservation and immediate replacement claims it once',async t=>{
  let clock=Date.UTC(2026,11,14,12);t.mock.method(Date,'now',()=>clock);
  const {engine,posts}=harness(),record=fixture(102).record;
  await engine.api(record);engine.put('budget',{day:Math.floor(clock/86400000),attempts:2499,edits:0});
  const request={...record,op:'test',scope:'arbitrations',delay:15};
  const first=await engine.api(request);clock+=30000;
  const second=await engine.api(request);
  assert(first.ok&&second.ok);assert.notEqual(first.tag,second.tag);
  assert.equal(engine.reserved(clock),1);assert.equal(engine.one('SELECT count(*) n FROM test_jobs').n,1);
  assert.equal(engine.budget(clock).attempts,2499);
  clock+=30000;
  const immediate=await engine.api({...request,delay:undefined});
  assert.equal(immediate.ok,true);assert.equal(engine.reserved(clock),0);
  assert.equal(engine.budget(clock).attempts,2500);assert.equal(posts.length,1);
  assert.equal(posts[0].msg.tag,immediate.tag);await engine.drainTests(clock);assert.equal(posts.length,1);
});
test('opt-out and expiry release unsent reservations without spending an attempt',async t=>{
  let clock=Date.UTC(2026,11,14,12);t.mock.method(Date,'now',()=>clock);
  for(const cancel of ['off','expiry']){
    const {engine,posts}=harness(),first=fixture(103).record,second=fixture(104).record;
    await engine.api(first);await engine.api(second);
    engine.put('budget',{day:Math.floor(clock/86400000),attempts:2499,edits:0});
    const queued=await engine.api({...first,op:'test',scope:'arbitrations',delay:15});assert(queued.ok);
    if(cancel==='off')assert((await engine.api({...first,op:'off'})).ok);else clock+=75000;
    assert.equal(engine.reserved(clock),0);assert.equal(engine.budget(clock).attempts,2499);
    const immediate=await engine.api({...second,op:'test',scope:'arbitrations'});
    assert.equal(immediate.ok,true);assert.equal(posts.length,1);assert.equal(posts[0].msg.tag,immediate.tag);
    engine.expireTests(clock);await engine.drainTests(clock);
    assert.equal(posts.length,1);assert.equal(engine.one('SELECT count(*) n FROM test_jobs').n,0);
    assert.equal(engine.budget(clock).attempts,2500);
  }
});
test('internal cooldown, delivery, edits and device limits return bounded public retry guidance',async t=>{
  let clock=Date.UTC(2026,11,14,12);t.mock.method(Date,'now',()=>clock);
  const {engine}=harness(),record=fixture(105).record,request={...record,op:'test',scope:'arbitrations'};
  await engine.api(record);assert((await engine.api(request)).ok);
  assert.deepEqual(await engine.api(request),{status:429,code:'limit',reason:'cooldown',retryAfter:30});
  clock+=29901;
  assert.deepEqual(await engine.api(request),{status:429,code:'limit',reason:'cooldown',retryAfter:1});
  clock=Date.UTC(2026,11,14,12,1);engine.sql('UPDATE devices SET tested=0');
  engine.put('budget',{day:Math.floor(clock/86400000),attempts:2500,edits:0});
  assert.deepEqual(await engine.api(request),{status:429,code:'limit',reason:'delivery',retryAfter:43140});
  engine.put('budget',{day:Math.floor(clock/86400000),attempts:0,edits:24000});
  for(const input of [request,record])assert.deepEqual(await engine.api(input),
    {status:429,code:'limit',reason:'edits',retryAfter:43140});
  const before=engine.budget(clock);
  await engine.api({op:'key'});
  await engine.api({...record,op:'testStatus',scope:'arbitrations',tag:'push-test-'+clock});
  assert.deepEqual(engine.budget(clock),before,'Read APIs do not spend daily delivery or edit allowance');
  engine.put('budget',{day:Math.floor(clock/86400000),attempts:0,edits:0});
  for(let i=1;i<1000;i++)engine.sql('INSERT INTO devices(name,owner,sub,prefs,expires) SELECT ?,owner,sub,prefs,expires FROM devices WHERE id=1','capacity-fixture-'+i);
  const fresh=fixture(106).record;
  assert.deepEqual(await engine.api(fresh),{status:429,code:'limit',reason:'devices',retryAfter:86400});
  engine.sql('UPDATE devices SET expires=? WHERE id=1',clock+61000);
  const response=await engine.api(fresh);
  assert.deepEqual(response,{status:429,code:'limit',reason:'devices',retryAfter:61});
  for(const secret of [record.endpoint,record.token,record.keys.auth,record.keys.p256dh])assert(!JSON.stringify(response).includes(secret));
});
test('API read, write and opt-out buckets are independent and expose only bounded Retry-After',async()=>{
  const worker=await workerFixture();
  const counts=new Map(),handled=[];
  const env={ENROLL:{limit:async({key})=>{const n=counts.get(key)||0;if(n>=20)return {success:false};counts.set(key,n+1);return {success:true}}},
    PUSH:{getByName:name=>{assert.equal(name,'missions-v1');return {handle:async data=>{handled.push(data.op);return {ok:true}}}}}};
  const headers={origin:'https://unified-codex.github.io','CF-Connecting-IP':'192.0.2.10'};
  const request=op=>new Request('https://fixture.invalid/v1',op==='key'?{headers}:
    {method:'POST',headers:{...headers,'content-type':'application/json'},body:JSON.stringify({op})});
  for(let i=0;i<20;i++)assert.equal((await worker.fetch(request(i%2?'key':'testStatus'),env)).status,200);
  const blocked=await worker.fetch(request('testStatus'),env);
  assert.equal(blocked.status,429);assert.equal(blocked.headers.get('Retry-After'),'60');
  assert.equal(blocked.headers.get('Access-Control-Expose-Headers'),'Retry-After');
  assert.deepEqual(await blocked.json(),{status:429,code:'limit',reason:'api',retryAfter:60});
  assert.equal((await worker.fetch(request('test'),env)).status,200);
  for(let i=1;i<20;i++)assert.equal((await worker.fetch(request('save'),env)).status,200);
  assert.equal((await worker.fetch(request('save'),env)).status,429);
  for(let i=0;i<20;i++)assert.equal((await worker.fetch(request('off'),env)).status,200);
  assert.equal((await worker.fetch(request('off'),env)).status,429,'Opt-out remains bounded independently');
  assert.deepEqual(Object.fromEntries(counts),{'read:192.0.2.10':20,'write:192.0.2.10':20,'off:192.0.2.10':20});
  assert.equal(handled.length,60);
  const pass={ENROLL:{limit:async()=>({success:true})},PUSH:{getByName:()=>({handle:async()=>({status:429,code:'limit',reason:'edits',retryAfter:43200})})}};
  assert.equal((await worker.fetch(request('save'),pass)).headers.get('Retry-After'),'43200');
  for(const retryAfter of [0,86401,1.5,'60']){
    pass.PUSH.getByName=()=>({handle:async()=>({status:429,code:'limit',reason:'edits',retryAfter})});
    assert.equal((await worker.fetch(request('save'),pass)).headers.get('Retry-After'),null);
  }
});
test('Worker failures distinguish pause, limiter and dispatcher using fixed reasons only',async()=>{
  const worker=await workerFixture(),{record}=fixture(107);
  const request=()=>new Request('https://fixture.invalid/v1',{headers:{origin:'https://unified-codex.github.io'}});
  const secrets=[record.endpoint,record.token,record.keys.auth,record.keys.p256dh];
  const privateError=overloaded=>Object.assign(Error(secrets.join(' ')),{overloaded});
  const cases=[
    ['ApiLimiter',{ENROLL:{limit:async()=>{throw privateError(true)}}}],
    ['ApiLimiter',{ENROLL:{limit:async()=>undefined}}],
    ['Dispatch',{PUSH:{getByName:()=>{throw privateError(false)}}}],
    ['Dispatch',{PUSH:{getByName:()=>({handle:async()=>{throw privateError('true')}})}}],
    ['DispatchOverloaded',{PUSH:{getByName:()=>({handle:async()=>{throw privateError(true)}})}}]
  ];
  for(const [reason,override] of cases){
    let calls=0;
    const env={ENROLL:{limit:async()=>({success:true})},PUSH:{getByName:()=>({handle:async()=>{calls++;return {ok:true}}})},...override};
    const response=await worker.fetch(request(),env),body=await response.json();
    assert.equal(response.status,503);assert.deepEqual(body,{code:'unavailable',reason});
    assert.equal(response.headers.get('Retry-After'),null);
    for(const secret of secrets)assert(!JSON.stringify(body).includes(secret));
    if(reason==='ApiLimiter')assert.equal(calls,0,'Failed admission never dispatches or retries');
  }
  const {engine,env}=harness();env.PAUSED='yes';
  const paused=await worker.fetch(request(),{ENROLL:{limit:async()=>({success:true})},
    PUSH:{getByName:()=>({handle:data=>engine.api(data)})}});
  assert.equal(paused.status,503);
  assert.deepEqual(await paused.json(),{status:503,code:'unavailable',reason:'ServicePaused'});
  env.PAUSED='no';
  engine.sql=()=>{throw privateError(false)};
  const storage=await worker.fetch(request(),{ENROLL:{limit:async()=>({success:true})},
    PUSH:{getByName:()=>({handle:data=>engine.api(data)})}});
  assert.deepEqual(await storage.json(),{code:'unavailable',reason:'Dispatch'});
});
test('matches tracker keys, exact objectives, hidden boards, localized alerts and overnight quiet hours',()=>{
  const {record}=fixture(1);
  const board={board:'z',mission:'SolNode231',tier:'1',task:'ZarimanExterminateFastCompleteChallenge'};
  record.filters.bounties=[board,{board:'e',tier:'1',mission:'CaptureBountyCapTwo'}];
  record.filters.fissures=[{mode:2,node:'Hepit (Void)'}];
  const end=now+600000;
  const fissure={node:'Hepit (Void)',tier:'Lith',missionType:'Capture',id:'abc',isStorm:true,isHard:true,activation:new Date(now-5000).toISOString(),expiry:new Date(end).toISOString()};
  const f=parse('fissures',[fissure,{...fissure,isHard:false}],now);
  assert.equal(f.events.length,1);
  const jobs=[231,230,232,233,235].map(node=>({node:'SolNode'+node}));
  jobs[0].challenge='/'+board.task;
  const b=parse('oracle',{expiry:end,bounties:{ZarimanSyndicate:jobs}},now).events[0];
  const a=parse('arbitrations',{[hour]:0},now).events[0];
  for(const lang of Object.keys(model.codexAlertWords)){
    const {topics,prefs}=preferences({...record,lang,guest:false});
    assert(topics.has(f.events[0].topics[0]));assert(topics.has(b.topics[0]));
    for(const e of [a,b,f.events[0]]){
      const rendered=describe(e,prefs);
      assert(rendered.body&&rendered.title&&!rendered.guest);
    }
    assert.equal(describe(b,{...prefs,hidden:['z']}),null);
    assert.equal(describe(b,{...prefs,filters:{bounties:[{...board,task:''}]}}),null);
  }
  assert(muted({zone:'UTC',quiet:[1320,420]},Date.UTC(2026,1,1,3)));
  assert(!muted({zone:'UTC',quiet:[1320,420]},Date.UTC(2026,1,1,7)));
  assert.throws(()=>preferences({...record,filters:{bounties:[{board:'z'}]}}));
});
