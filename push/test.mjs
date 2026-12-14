import './build.mjs';
import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {DatabaseSync} from 'node:sqlite';
import {createECDH,createDecipheriv,hkdfSync,randomBytes,createPublicKey,verify} from 'node:crypto';
const {Dispatch}=await import('./store.mjs');
const {muted,describe,parse,preferences}=await import('./missions.mjs');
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
function harness(){
  const db=new DatabaseSync(':memory:');
  const s={sql:{exec:(q,...args)=>db.prepare(q).all(...args)},setAlarm(t){this.next=t},deleteAlarm(){this.next=null},
    transactionSync(fn){db.exec('begin');try{fn();db.exec('commit')}catch(e){db.exec('rollback');throw e}}};
  const env={},posts=[],polls=[];
  let index=0;
  const engine=new Dispatch(s,env,async(k,sub,msg)=>{posts.push({sub,msg});return env.status??201},
    async(feed,t)=>{polls.push(feed);return parse(feed,{[hour]:index},t)});
  return {engine,posts,polls,s,env,rotate(){index=model.arbitrationData.nodes.findIndex(n=>n[0]==='SolNode25');engine.put('times',{arbitrations:now-1})}};
}
test('encrypted Web Push round trip, ES256 VAPID scope, TTL and no redirects',async t=>{
  const {peer,record}=fixture(0);
  const key=await identity();
  const msg={body:'Mission · 試験',tag:'codex-123',end:now+120000};
  t.mock.method(globalThis,'fetch',async(url,{headers,body,redirect})=>{
    assert.equal(redirect,'error');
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
test('only browser push service endpoints, never arbitrary URLs',()=>{
  for(const u of ['http://example.com','https://localhost/any','https://fcm.googleapis.com.evil.invalid/fcm/send/123412341234',
    'https://user@push.apple.com/123456789012','https://push.apple.com:81/123456789012','https://fcm.googleapis.com/fcm/send/../../../foo','https://push.apple.com.example.org/123456789012'])
    assert.throws(()=>destination(u));
  for(const u of ['https://web.push.apple.com/abc123456789','https://updates.push.services.mozilla.com/wpush/v2/foobar1234'])assert(destination(u));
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
  rotate();await engine.run();assert.equal(posts.length,2);
  env.PAUSED='yes';await engine.api({...record,op:'off'});assert.equal(s.next,null);
  assert.equal(engine.one('select count(*) n from watch').n,0);
  assert.equal(engine.one('select count(*) n from devices').n,0);
});
test('delayed lock-screen test survives the page closing, respects limits and cancels on opt-out',async()=>{
  const {engine,posts,s,env}=harness(),{record}=fixture(11);
  await engine.api(record);await engine.run();
  const test={...record,scope:'arbitrations',op:'test',delay:15};
  assert.equal((await engine.api({...test,delay:1})).status,400);
  assert.deepEqual(await engine.api(test),{ok:true,delayed:true});
  const job=engine.one('SELECT * FROM test_jobs');
  assert(job.due>Date.now());assert(s.next<=job.due);
  assert.equal((await engine.api(test)).status,429);
  await engine.run();assert.equal(posts.length,0);
  engine.sql('UPDATE test_jobs SET due=1');
  await engine.run();await engine.run();
  assert.equal(posts.length,1);assert.match(posts[0].msg.tag,/^push-test-/);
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
