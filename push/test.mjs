import './build.mjs';
import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {DatabaseSync} from 'node:sqlite';
import {createECDH,createDecipheriv,hkdfSync,randomBytes,createPublicKey,verify} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {readJSON} from './http.mjs';
const {Dispatch}=await import('./store.mjs');
const {describe,parse,preferences,poll}=await import('./missions.mjs');
const {identity,deliver,validate,encode,decode,destination}=await import('./webpush.mjs');
const {default:model}=await import('./generated.mjs');
const now=Date.now();
const hour=Math.floor(now/3600000)*3600;
const fixture=i=>{
  const peer=createECDH('prime256v1');
  const endpoint='https://fcm.googleapis.com/fcm/send/dummy-not-a-real-subscription-'+i;
  const record={endpoint,op:'save',token:encode(randomBytes(32)),keys:{auth:encode(randomBytes(16)),p256dh:encode(peer.generateKeys())},
    lang:'en',guest:true,filters:{arbitrations:['SolNode25']}};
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
    assert.equal(options.headers['User-Agent'],'UnifiedTools/10.1 (+https://unified-tools.com/)');
    if(url===primary)return cancelableResponse(status,{fissures:[fissure]},()=>cancelled.push(url),
      {Location:'https://unapproved.invalid/mission-feed'});
    assert.equal(url,fallback);assert.deepEqual(cancelled,[primary],'Release the rejected feed before starting its fallback');
    return Response.json({time:clock,fissures:[fissure]});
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
function rotationFixture(t){
  const replies={},requests=[];
  t.mock.method(globalThis,'fetch',async url=>{
    const key=new URL(url).pathname.split('/').pop();
    requests.push(key);
    return replies[key]===undefined?new Response(null,{status:503}):Response.json(replies[key]);
  });
  return {replies,requests};
}
test('a stranded live fissure triggers one mirror read, retaining its own ID, path and real start',async t=>{
  // Every stage of parsing must use the alarm's supplied clock.
  t.mock.method(Date,'now',()=>now+86400000);
  const {replies,requests}=rotationFixture(t),data=feedFixture('fissures');
  const [live]=data.raw(now-5000,now+600000),[other]=data.raw(now-30000,now+900000);
  const expired=[1,2,3,4].map(i=>data.raw(now-3600000,now-120000*i)[0]);
  replies.fissures=[...expired,live];
  replies.rotations={time:now,fissures:[{...live,isHard:true},other,other,...expired]};
  const {events}=await poll('fissures',now);
  assert.deepEqual(requests,['fissures','rotations']);
  assert.deepEqual(events.map(e=>[e.id,e.start,e.row.path]),[[live.id,now-5000,0],[other.id,now-30000,0]]);
  for(const backup of [undefined,{}, {time:now,fissures:[]},{time:now-20000,fissures:[other]},
    {time:now+60001,fissures:[other]},{time:now,fissures:[{...other,activation:'invalid'}]}]){
    requests.length=0;replies.rotations=backup;
    assert.deepEqual((await poll('fissures',now)).events.map(e=>e.id),[live.id]);
    assert.deepEqual(requests,['fissures','rotations']);
  }
  for(const sparse of [[],[live],[...expired.slice(0,1),live]]){
    requests.length=0;replies.fissures=sparse;
    replies.rotations={time:now,fissures:[other]};
    const result=await poll('fissures',now);
    assert.equal(result.events.length,sparse.length?2:1);
    assert.deepEqual(requests,['fissures','rotations']);
  }
});
const rotation=(start,end,count=4)=>Array.from({length:count},(_,i)=>{
  const [row]=feedFixture('fissures').raw(start,end);
  return i?{...row,id:'row-'+i,node:'Other '+i}:row;
});
test('empty primary must be confirmed; a stale fissure stamp cannot borrow a fresh clock',async t=>{
  const {replies}=rotationFixture(t);
  replies.fissures=[];
  replies.rotations={time:now,fissureTime:now-600001,fissures:rotation(now-700000,now+60000)};
  await assert.rejects(poll('fissures',now),/Stale rotations/);
  replies.rotations={time:now,fissures:[]};
  await assert.rejects(poll('fissures',now),/Missing backup/);
  replies.rotations.emptyConfirmed=true;
  assert.deepEqual((await poll('fissures',now)).events,[]);
});
test('a slow primary yields to a complete fallback after two seconds and releases the losing request',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  let reads=0,canceled=false;
  t.mock.method(globalThis,'fetch',async(url,{signal})=>{
    reads++;
    if(url.endsWith('/rotations'))return Response.json({time:now,fissures:rotation(now-1000,now+600000)});
    return new Promise((_,reject)=>signal.addEventListener('abort',()=>{canceled=true;reject(Error('aborted'))}));
  });
  const task=poll('fissures',now);
  t.mock.timers.tick(1999);assert.equal(reads,1);
  t.mock.timers.tick(1);assert.equal(reads,2);
  assert.equal((await task).events.length,4);assert(canceled);
});
test('older fallback cannot beat a delayed healthy primary or schedule another read',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  let release,reads=0;
  const pending=new Promise(resolve=>{release=resolve});
  t.mock.method(globalThis,'fetch',async url=>{
    reads++;
    return url.endsWith('/rotations')?
      Response.json({time:now,fissureTime:now-75000,fissures:rotation(now-90000,now+60000)}):pending;
  });
  const task=poll('fissures',now);
  t.mock.timers.tick(2000);await new Promise(resolve=>setImmediate(resolve));
  release(Response.json(rotation(now-1000,now+600000)));
  assert.equal((await task).events[0].start,now-1000);assert.equal(reads,2);
});
test('unparseable activations and expiry during fetch never turn into eligible push jobs',async t=>{
  const {engine,posts}=harness(),{filters,raw}=feedFixture('fissures');
  let clock=now-1000;
  t.mock.method(Date,'now',()=>clock);
  await engine.api({...fixture(345).record,filters});
  const [live]=raw(now,now+500);
  engine.read=async()=>{
    clock=now+1000;
    return parse('fissures',[live,{...live,id:'invalid',activation:new Date(now).toUTCString(),
      expiry:new Date(now+600000).toISOString()}],now);
  };
  clock=now;await engine.run();
  assert.equal(posts.length,0);assert.equal(engine.one('SELECT count(*) AS n FROM jobs').n,0);
  assert.deepEqual(engine.get('recent-fissures'),[]);
});
test('a frozen or abruptly shortened rotation gets checked even above the sparse threshold',async t=>{
  const {replies,requests}=rotationFixture(t),{engine,posts,s}=harness();
  let clock=now-1000;
  t.mock.method(Date,'now',()=>clock);engine.read=poll;
  const {filters}=feedFixture('fissures');
  await engine.api({...fixture(341).record,filters});
  clock=now;
  replies.fissures=rotation(now-30000,now+2000000,10).slice(1);
  await engine.run();assert.deepEqual(requests,['fissures']);
  replies.rotations={time:now+600000,fissures:rotation(now+500000,now+3000000)};
  requests.length=0;clock+=600000;
  const restarted=new Dispatch(s,{},engine.send,poll);
  await restarted.run();assert.deepEqual(requests,['fissures','rotations']);
  assert.equal(posts.length,1);
  clock+=60000;requests.length=0;replies.fissures=replies.fissures.slice(0,4);
  await restarted.run();assert.deepEqual(requests,['fissures','rotations']);assert.equal(posts.length,1);
});
test('outage recovery delivers only active favorites and deduplicates provider switches across restart',async t=>{
  const {replies}=rotationFixture(t),{engine,posts,s}=harness();
  let clock=now-500;
  t.mock.method(Date,'now',()=>clock);engine.read=poll;
  const {filters,raw}=feedFixture('fissures');
  const early={...fixture(342).record,filters};
  await engine.api(early);clock=now;await engine.run();
  assert.equal(engine.get('recent-fissures'),null);
  clock+=30000;await engine.api({...fixture(343).record,filters});
  clock=now+90000;
  const [live]=raw(now+10000,now+600000);
  replies.rotations={time:clock,fissures:[live,...raw(now+5000,clock-1),...raw(clock+10,now+700000)]};
  await engine.run();
  assert.deepEqual(posts.map(p=>p.sub.endpoint),[early.endpoint]);
  delete replies.rotations;
  replies.fissures=[{...live,id:'alternate-id'}];
  clock+=60000;
  const restarted=new Dispatch(s,{},engine.send,poll);
  await restarted.run();assert.equal(posts.length,1);
  // Simulate an upgrade with the old provider ID and a live, completed job.
  restarted.put('recent-fissures',[[live.id,now+600000]]);
  clock+=60000;await restarted.run();assert.equal(posts.length,1);
  replies.fissures=raw(clock+1000,now+1200000);
  clock+=60000;await restarted.run();
  assert.equal(posts.length,3,'both watches are eligible for the next occurrence');
});
test('partial world recovery fills missing boards only and skips ambiguous or unverified rotations',async t=>{
  const {replies,requests}=rotationFixture(t),[e]=feedFixture('world').raw(now-30000,now+3600000);
  const v={...e,id:'SolarisSyndicate'},d={...e,id:'EntratiSyndicate'};
  replies.syndicateMissions=[e,e,{...e,id:'TauFornaxSyndicate'}];
  replies.rotations={time:now,syndicateMissions:[{...e,expiry:new Date(now+120000).toISOString()},v,v,d]};
  const filled=await poll('world',now);
  assert.deepEqual(requests,['syndicateMissions','rotations']);
  assert.equal(filled.incomplete,false);
  assert.deepEqual(filled.events.map(e=>e.group).sort(),['d','e','v']);
  assert(filled.events.every(e=>e.start===now-30000&&e.end===now+3600000));
  replies.rotations.boardTime=now-600001;
  assert.deepEqual((await poll('world',now)).events.map(e=>e.group),['e']);
  delete replies.rotations.boardTime;
  replies.rotations.syndicateMissions=[{...v,activation:undefined},d,{...d,expiry:new Date(now+900000).toISOString()}];
  const partial=await poll('world',now);
  assert.equal(partial.incomplete,true);assert.deepEqual(partial.events.map(e=>e.group),['e']);
  requests.length=0;replies.syndicateMissions=[e,v,d];
  assert.equal((await poll('world',now)).incomplete,false);
  assert.deepEqual(requests,['syndicateMissions']);
});
test('an expired or unavailable Cetus clock only recovers verified day/night intervals',async t=>{
  const {replies,requests}=rotationFixture(t),data=feedFixture('cetus');
  const current=data.raw(now-60000,now+120000);
  replies.cetusCycle=data.raw(now-3600000,now-1000);
  replies.rotations={time:now,cetusCycle:current};
  const night=await poll('cetus',now);
  assert.deepEqual(requests,['cetusCycle','rotations']);
  assert.deepEqual(night.events.map(e=>e.start),[now-60000,now-60000]);
  delete replies.cetusCycle;
  replies.rotations.cetusCycle={...current,isDay:true};
  assert.deepEqual((await poll('cetus',now)).events,[]);
  for(const backup of [{time:now-600001,cetusCycle:current},{time:now,cetusTime:now-600001,cetusCycle:current},
    {time:now,cetusCycle:{...current,activation:undefined}},
    {time:now,cetusCycle:data.raw(now+1000,now+90000)},{time:now,cetusCycle:{...current,state:'day'}}]){
    replies.rotations=backup;
    await assert.rejects(poll('cetus',now));
  }
  requests.length=0;replies.cetusCycle=current;
  assert.equal((await poll('cetus',now)).events.length,2);
  assert.deepEqual(requests,['cetusCycle']);
});
test('one alarm shares the backup, then rechecks next time without double alerts or replay to late watches',async t=>{
  const {engine,posts}=harness(),{replies,requests}=rotationFixture(t);
  const f=feedFixture('fissures'),w=feedFixture('world'),c=feedFixture('cetus');
  const filters={...f.filters,bounties:[...w.filters.bounties,...c.filters.bounties]};
  const early={...fixture(305).record,filters},late={...fixture(306).record,filters};
  let clock=now-500;
  t.mock.method(Date,'now',()=>clock);
  engine.read=poll;
  await engine.api(early);clock=now+500;await engine.api(late);
  replies.rotations={time:now,fissures:f.raw(now,now+600000),syndicateMissions:w.raw(now,now+3600000),
    cetusCycle:c.raw(now,now+1800000)};
  for(let i=0;i<2;i++){
    requests.length=0;engine.put('times',{});await engine.run();
    assert.deepEqual(requests,['fissures','rotations','syndicateMissions','cetusCycle']);
    await engine.drain(clock);await engine.drain(clock);
    assert.equal(posts.length,3);assert(posts.every(p=>p.sub.endpoint===early.endpoint));
    assert.equal(new Set(posts.map(p=>p.msg.tag)).size,3);
    clock+=60000;
  }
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
  env.PAUSED='yes';await engine.api({...record,op:'off'});
  assert(s.next>=engine.one('SELECT expires FROM jobs').expires,'only the expiry sweep remains');
  assert.equal(engine.one('select count(*) n from watch').n,0);
  assert.equal(engine.one('select count(*) n from devices').n,0);
});
test('an ambiguous Arbitration hour uses the bundled fallback and retries at the next boundary',async t=>{
  const first=model.arbitrationData.start,time=first*1000;
  const baseline=parse('arbitrations',null,time).events[0];
  const alternative=model.arbitrationData.nodes.find(([id])=>id!==baseline.topics[0])[0];
  const rows=Array.from({length:24},(_,i)=>(first+i*3600)+','+baseline.topics[0]);
  rows.push(first+','+alternative);
  t.mock.method(globalThis,'fetch',async()=>new Response(rows.join('\n')));
  const {events,schedule}=await poll('arbitrations',time);
  assert.deepEqual(events,[baseline]);assert.equal(schedule.next,time+3600000);
  assert.equal(schedule.slots,undefined);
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
test('legacy quiet hours cannot suppress first or later Arbitration occurrences',async t=>{
  const h=arbitrationHarness(t),record={...h.record(208),quiet:[1320,480]};await h.engine.api(record);
  const stored=JSON.parse(h.engine.one('SELECT prefs FROM devices').prefs);
  assert.deepEqual(stored.quiet,[0,0]);assert.equal(stored.zone,'UTC');
  h.at(h.target+500);await h.engine.run();assert.equal(h.posts.length,1);assert.equal(h.engine.budget(Date.now()).attempts,1);
  assert((await h.engine.api({...record,op:'test',scope:'arbitrations'})).ok);
  h.at(h.target+3600000+500);await h.engine.run();assert.equal(h.posts.length,3);
  assert.equal(h.posts.filter(p=>p.msg.tag.startsWith('codex-')).length,2);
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
for(const known of [true,false])test('a Bounty clock alone cannot hide a delayed board for an entire rotation, known start='+known,async t=>{
  const data=feedFixture('world'),duration=3600000;
  let step=0;
  const h=timedHarness(t,'world',data.filters,time=>{
    const start=h.target+(step===2?duration:0),end=start+duration;
    const [board]=data.raw(start,end);
    if(!known)delete board.activation;
    const rows=[{id:'TauFornaxSyndicate',expiry:board.expiry}];
    if(step)rows.push(board,...['Solaris','Entrati'].map(id=>({...board,id:id+'Syndicate'})));
    return parse('world',rows,time);
  });
  await h.engine.api(h.record(300));
  await h.tick(h.target+500);
  assert.equal(h.posts.length,0);assert.equal(h.engine.get('times').world,h.target+90500);
  step=1;h.reopen();await h.tick(h.target+90500);
  assert.equal(h.posts.length,+known,'an unobserved board needs activation evidence to recover its first occurrence');
  assert.equal(h.engine.get('times').world,h.target+duration+3000,'healthy boards resume expiry-based checks');
  step=2;h.reopen();await h.tick(h.target+duration+3000);
  assert.equal(h.posts.length,+known+1,'later rotations continue normally');
});

test('persistent partial Bounty feeds back off across restarts without delaying the next rotation',async t=>{
  const data=feedFixture('world'),duration=5400000;
  const h=timedHarness(t,'world',data.filters,time=>{
    const start=time<h.target+duration?h.target:h.target+duration;
    return parse('world',data.raw(start,start+duration),time);
  });
  const record=h.record(302);await h.engine.api(record);
  let time=h.target+500;
  for(const delay of [90,180,360,720,900,900,900,900]){
    h.reopen();await h.tick(time);time+=delay*1000;
    assert.equal(h.engine.get('times').world,time);
  }
  await h.tick(time);
  assert.equal(h.engine.get('times').world,h.target+duration+3000);
  assert.equal(h.posts.length,1);
  await h.tick(h.target+duration+3000);
  assert.equal(h.engine.get('times').world,h.target+duration+93000);
  assert.equal(h.posts.length,2);
  await h.engine.api({...record,filters:{bounties:[]}});await h.engine.api(record);
  await h.tick(h.target+duration+5000);
  assert.equal(h.engine.get('times').world,h.target+duration+95000);
  assert.equal(h.posts.length,2);
});

test('delayed Oracle board returns after a previous complete baseline and dispatches once',async t=>{
  const data=feedFixture('oracle'),duration=3600000;
  let step=0;
  const h=timedHarness(t,'oracle',data.filters,time=>{
    const raw=data.raw(0,h.target+(step?2:1)*duration);
    const jobs=ids=>ids.map(id=>({node:'SolNode'+id}));
    raw.bounties.EntratiLabSyndicate=jobs([715,716,717,718,719]);
    raw.bounties.HexSyndicate=jobs([850,851,852,856,858,850,854]);
    if(step===1)raw.bounties.ZarimanSyndicate.pop();
    return parse('oracle',raw,time);
  });
  await h.engine.api(h.record(301));await h.tick(h.target+500);assert.equal(h.posts.length,0);
  step=1;await h.tick(h.target+duration+3000);assert.equal(h.posts.length,0);
  step=2;h.reopen();await h.tick(h.target+duration+93000);
  assert.equal(h.posts.length,1);assert.equal(h.posts[0].msg.tool,'bounties');
  await h.tick(h.target+duration+183000);assert.equal(h.posts.length,1);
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
for(const offline of [false,true])test('a slow feed must not reinstate an old deadline for a newly watched source, offline='+offline,async t=>{
  const h=arbitrationHarness(t),record=h.record(230),fissures=[{mode:0,node:'Hepit (Void)'}];
  // First remove the last Arbitration watch. Its previous deadline is intentionally retained.
  await h.engine.api(record);await h.engine.run();
  await h.engine.api({...record,filters:{fissures}});
  assert.equal(h.engine.get('times').arbitrations,h.target+500);
  let entered,release;
  const ready=new Promise(resolve=>entered=resolve),gate=new Promise(resolve=>release=resolve);
  h.engine.read=async()=>{entered();await gate;if(offline)throw Error('fixture outage');return {next:Date.now()+60000,events:[]}};
  const reading=h.engine.capture('fissures',Date.now());await ready;
  await h.engine.api({...record,filters:{...record.filters,fissures}});
  assert.equal(h.engine.get('times').arbitrations,undefined);
  release();await reading;await h.engine.schedule();
  assert.equal(h.engine.get('times').arbitrations,undefined);
  assert.equal(h.s.next,Date.now()+1000,'the re-armed feed gets its own first scan promptly');
});

test('a rotation expiring while another feed loads does not claim the last daily attempt',async t=>{
  const h=arbitrationHarness(t),record=h.record(231);
  await h.engine.api(record);h.at(h.target+500);await h.engine.capture('arbitrations',Date.now());
  h.engine.put('budget',{day:Math.floor(Date.now()/86400000),attempts:2499,edits:0});
  h.at(h.target+3600000);
  await h.engine.drain(Date.now());
  assert.equal(h.posts.length,0);assert.equal(h.engine.budget(Date.now()).attempts,2499);
  h.at(h.target+3600000+500);await h.engine.run();
  assert.equal(h.posts.length,1);assert.equal(h.posts[0].msg.end,h.target+7200000);
});

for(const change of ['path','search','hidden'])test('current '+change+' preferences suppress an already-claimed Bounty before sending',async t=>{
  const data=feedFixture('world');
  const h=timedHarness(t,'world',data.filters,time=>parse('world',data.raw(h.target,h.target+3600000),time));
  const record=h.record(226);await h.engine.api(record);h.at(h.target+500);await h.engine.capture('world',Date.now());
  const signingKey=await h.engine.key();let entered,release;
  const ready=new Promise(resolve=>entered=resolve),gate=new Promise(resolve=>release=resolve);
  h.engine.key=async()=>{entered();await gate;return signingKey};
  const sending=h.engine.drain(Date.now());await ready;h.at(h.target+600);
  const changed=structuredClone(record);
  if(change==='hidden')changed.hidden=['e'];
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
test('late field sites reach only newly matching favorites across restart',async t=>{
  const data=feedFixture('field'),hour=3600000;
  let phase=0;
  const h=timedHarness(t,'field',data.filters,time=>{
    const raw=data.raw(0,h.target+(phase?2:1)*hour);
    if(phase>=2)raw.CetusSyndicate.TentC=raw.CetusSyndicate.TentA;
    if(phase===3)delete raw.CetusSyndicate.TentA;
    return parse('field',raw,time);
  });
  const broad=h.record(411),specific=h.record(412),both=h.record(413);
  specific.filters.bounties[0].search='Tent C';
  both.filters.bounties.push(specific.filters.bounties[0]);
  for(const record of [broad,specific,both])await h.engine.api(record);
  await h.tick(h.target);assert.equal(h.posts.length,0);
  phase=1;await h.tick(h.target+hour+4000);
  assert.deepEqual(h.posts.map(p=>p.sub.endpoint),[broad.endpoint,both.endpoint]);
  phase=2;h.reopen();await h.tick(h.engine.get('times').field);
  assert.equal(h.posts.length,3);assert.equal(h.posts[2].sub.endpoint,specific.endpoint);
  assert.match(h.posts[2].msg.body,/Tent C/);assert.equal(h.posts[2].msg.tag,h.posts[0].msg.tag);
  phase=3;h.reopen();await h.tick(h.engine.get('times').field);
  phase=4;await h.tick(h.engine.get('times').field);assert.equal(h.posts.length,3);
  const legacy=h.engine.get('recent-field').map(row=>row.slice(0,2));
  h.engine.put('recent-field',legacy);h.reopen();
  await h.tick(h.engine.get('times').field);assert.equal(h.posts.length,3);
});
test('delayed test is canceled only when its own tracker is disabled',async()=>{
  const {engine,posts}=harness(),{record}=fixture(414);
  const other=feedFixture('fissures').filters;
  const both={...record,filters:{...record.filters,...other}};
  assert((await engine.api(both)).ok);
  assert((await engine.api({...record,op:'test',scope:'arbitrations',delay:15})).ok);
  await engine.api(record);
  assert.equal(engine.one('SELECT count(*) n FROM test_jobs').n,1);
  await engine.api(both);
  await engine.api({...record,filters:other});
  assert.equal(engine.one('SELECT count(*) n FROM test_jobs').n,0);
  assert.equal(engine.one('SELECT count(*) n FROM test_results').n,0);
  await engine.api(both);
  await engine.drainTests(Date.now()+16000);
  assert.equal(posts.length,0);
});
test('opting out during test preparation still cancels a claimed test after re-enabling',async()=>{
  const {engine,posts}=harness(),{record}=fixture(415);
  const other=feedFixture('fissures').filters;
  const both={...record,filters:{...record.filters,...other}};
  assert((await engine.api(both)).ok);
  assert((await engine.api({...record,op:'test',scope:'arbitrations',delay:15})).ok);
  engine.sql('UPDATE test_jobs SET due=1');
  const key=engine.key.bind(engine);
  let changed=false;
  engine.key=async()=>{
    await engine.api({...record,filters:other});
    await engine.api(both);
    changed=true;
    return key();
  };
  await engine.drainTests(Date.now());
  assert(changed);
  assert.equal(posts.length,0);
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
  assert.equal(posts[0].msg.title,'Unified Tools · Test notification');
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
    if(!i)record=item;
    assert((await engine.api(item)).ok);
  }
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
  assert.equal(posts.filter(p=>p.message.tag===queued.tag).length,1);assert.equal(normal,9);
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
const outcome=engine=>JSON.parse(engine.one('SELECT event FROM jobs').event).delivery;
for(const mode of ['last device removed','last watch removed','provider retirement'])
test('completed job expires without another enrollment after '+mode,async t=>{
  const h=arbitrationHarness(t),record=h.record(760);
  assert((await h.engine.api(record)).ok);
  if(mode==='provider retirement')h.engine.send=async()=>410;
  h.at(h.target+500);await h.engine.run();
  const expiry=h.target+3600000;
  if(mode==='last device removed')assert((await h.engine.api({...record,op:'off'})).ok);
  if(mode==='last watch removed')assert((await h.engine.api({...record,filters:{arbitrations:[]}})).ok);
  const device=h.engine.one('SELECT expires FROM devices');
  assert.equal(!!device,mode==='last watch removed');
  assert.equal(h.engine.one('SELECT count(*) n FROM watch').n,0);
  assert.equal(outcome(h.engine).attempted,1);assert.equal(h.s.next,expiry);
  h.reopen();h.at(expiry-2000);await h.engine.run();
  assert.equal(outcome(h.engine).attempted,1,'keep the deduplication row until expiry');
  assert.equal(h.s.next,expiry);
  h.at(expiry);await h.engine.run();
  assert.equal(h.engine.one('SELECT count(*) n FROM jobs').n,0);
  assert.equal(h.reads,1,'no polling for an unwatched feed');
  assert.equal(h.engine.budget(Date.now()).attempts,1);
  assert.equal(h.s.next,device?.expires??null,'no recurring job sweep');
});
test('filtered and expired devices are counted before claim without spending the daily budget',async t=>{
  const data=feedFixture('world');
  const h=timedHarness(t,'world',data.filters,time=>parse('world',data.raw(h.target,h.target+3600000),time));
  assert((await h.engine.api({...h.record(770),hidden:['e']})).ok);
  assert((await h.engine.api(h.record(771))).ok);
  h.engine.sql('UPDATE devices SET expires=? WHERE id=2',h.target);
  await h.tick(h.target+500);
  const totals=outcome(h.engine);
  assert.equal(totals.matched,2);assert.equal(totals.filtered,1);assert.equal(totals.expired,1);
  assert.equal(totals.claimed,0);assert.equal(totals.attempted,0);
  h.reopen();await h.tick(h.target+1500);
  assert.deepEqual(outcome(h.engine),totals);
  assert.equal(h.engine.budget(Date.now()).attempts,0);assert.equal(h.posts.length,0);
});
test('two Cerberus watches at 10 AM Eastern both send after restart despite a stored legacy quiet window',async t=>{
  const target=Date.UTC(2026,11,14,15);
  let clock=target-3600000+12000;
  t.mock.method(Date,'now',()=>clock);
  // Use the actual schedule parser, alarm, stored preferences and localized renderer.
  const schedule=Array.from({length:48},(_,i)=>(target/1000+(i-1)*3600)+','+(i===1?'SolNode43':'ClanNode11')).join('\n');
  let reads=0;
  t.mock.method(globalThis,'fetch',async()=>{reads++;return new Response(schedule)});
  const {s,engine,env,posts}=harness();
  engine.read=poll;
  for(const n of [0,1]){
    const record={...fixture(500+n).record,guest:false,filters:{arbitrations:['SolNode43']}};
    assert((await engine.api(record)).ok);
  }
  const saved=JSON.parse(engine.one('SELECT prefs FROM devices WHERE id=2').prefs);
  engine.sql('UPDATE devices SET prefs=? WHERE id=2',JSON.stringify({...saved,zone:'America/New_York',quiet:[240,0]}));
  clock=s.next;await engine.run();
  assert.equal(s.next,target+500);
  const resumed=new Dispatch(s,env,engine.send,poll);
  clock=s.next;await resumed.run();
  assert.equal(reads,1);assert.equal(posts.length,2);assert.notEqual(posts[0].sub.endpoint,posts[1].sub.endpoint);
  assert.equal(posts[0].msg.body,'Cerberus · Pluto · Interception');
  assert(!Object.hasOwn(posts[0].msg,'delivery'));
  assert.deepEqual(outcome(resumed),{v:1,matched:2,filtered:0,expired:0,claimed:2,canceled:0,
    attempted:2,accepted:2,retired:0,rejected:0,preparation:0,transport:0,unconfirmed:0,failures:{}});
  clock+=1000;await resumed.run();assert.equal(outcome(resumed).accepted,2);assert.equal(posts.length,2);
  clock=target+3600000+500;await resumed.run();assert.equal(resumed.one('SELECT count(*) n FROM jobs').n,0);
});
test('legacy job outcomes keep only allowlisted categories, including expired, retired and transport failures',async()=>{
  const {engine}=harness();
  const responses=[201,404,410,{status:429,reason:'TooManyRequests'},{status:502,reason:'private text'},
    {status:0,reason:'ProviderTransport'},{status:0,reason:'SenderPrepare'},{status:0,expired:true}];
  for(let i=0;i<=responses.length;i++)await engine.api(fixture(600+i).record);
  queuedMission(engine,now);
  const raw=JSON.parse(engine.one('SELECT event FROM jobs').event);
  engine.sql('UPDATE jobs SET cursor=1');
  engine.send=async()=>responses.shift();
  await engine.drain(now);
  const {delivery,...event}=JSON.parse(engine.one('SELECT event FROM jobs').event);
  assert.deepEqual(event,raw);assert.equal(responses.length,0);
  assert.deepEqual(delivery,{v:1,partial:true,matched:8,filtered:0,expired:1,claimed:8,canceled:0,
    attempted:6,accepted:1,retired:2,rejected:2,preparation:1,transport:1,unconfirmed:0,
    failures:{subscription:2,TooManyRequests:1,unavailable:1,ProviderTransport:1,SenderPrepare:1}});
  assert.equal(engine.budget(now).attempts,8,'an expired or failed send does not refund a conservative claim');
  assert.equal(engine.one('SELECT count(*) n FROM devices').n,7);
});
test('interruption is unconfirmed, cancellation is counted and signing failure cannot look accepted',async()=>{
  const {engine,posts}=harness();
  const record=fixture(701).record;
  await engine.api(record);queuedMission(engine,now);
  const signer=await engine.key();
  let entered,release;
  const ready=new Promise(resolve=>entered=resolve),gate=new Promise(resolve=>release=resolve);
  engine.key=async()=>{entered();await gate;return signer};
  const pending=engine.drain(now);await ready;
  const snapshot=outcome(engine);
  await engine.api({...record,filters:{arbitrations:[]}});
  release();await pending;
  assert.equal(snapshot.unconfirmed,1);assert.equal(snapshot.attempted,0);
  assert.equal(outcome(engine).unconfirmed,0);assert.equal(outcome(engine).canceled,1);
  assert.equal(posts.length,0);
  engine.sql('DELETE FROM jobs');
  await engine.api(record);queuedMission(engine,now);
  engine.key=async()=>{throw Error('private text')};await engine.drain(now);
  assert.equal(outcome(engine).preparation,1);assert.equal(outcome(engine).accepted,0);
  assert.deepEqual(outcome(engine).failures,{SenderPrepare:1});
});
test('a payload expiring during preparation reports expiry instead of synthetic provider acceptance',async t=>{
  t.mock.method(globalThis,'fetch',async()=>assert.fail('expired payload must stay local'));
  const sent=await deliver(await identity(),fixture(702).record,{tag:'expired',end:Date.now()-1},{details:true});
  assert.deepEqual(sent,{status:0,expired:true});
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
  assert.equal(outcome(engine).retired,14);assert.equal(outcome(engine).claimed,14);
  assert.equal(outcome(engine).attempted,14);assert.equal(outcome(engine).unconfirmed,0);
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
const pages='https://unified-codex.github.io',unified='https://unified-tools.com';
function apiRequest(origin,method='GET',data){
  return new Request('https://fixture.invalid/v1',{method,
    headers:{...(origin?{Origin:origin}:{}),'Content-Type':'application/json'},body:JSON.stringify(data)});
}
test('only the two canonical sites can use push enrollment, preflight and removal',async()=>{
  const worker=await workerFixture();
  let handled=0;
  const env={ENROLL:{limit:()=>({success:true})},PUSH:{getByName:()=>({handle(){handled++;return {ok:true}}})}};
  for(const method of ['GET','POST','OPTIONS']){
    const data=method==='POST'?{op:'off'}:undefined;
    for(const source of [undefined,'null',pages+'/',unified+'/',unified+':8443',unified+'.invalid',
      'https://www.unified-tools.com','http://unified-tools.com','https://preview.unified-codex.workers.dev']){
      const response=await worker.fetch(apiRequest(source,method,data),env);
      assert.equal(response.status,403);assert.equal(response.headers.get('Access-Control-Allow-Origin'),null);
    }
    for(const source of [pages,unified]){
      const response=await worker.fetch(apiRequest(source,method,data),env);
      assert.equal(response.status,method==='OPTIONS'?204:200);
      assert.equal(response.headers.get('Access-Control-Allow-Origin'),source);
      assert.equal(response.headers.get('Vary'),'Origin');
    }
  }
  assert.equal(handled,4);
});
test('origin handoff removes only the old installation before delayed first scans of all three trackers',async t=>{
  const target=Date.UTC(2026,11,14,15),worker=await workerFixture();
  let clock=target-60000;
  t.mock.method(Date,'now',()=>clock);
  const h=harness(),env={ENROLL:{limit:()=>({success:true})},PUSH:{getByName:name=>{
    assert.equal(name,'missions-v1');
    return {handle:data=>h.engine.api(data)};
  }}};
  const filters={...feedFixture('fissures').filters,...feedFixture('world').filters,arbitrations:['SolNode43']};
  const clients=[pages,unified,pages].map((site,i)=>({site,data:{...fixture(710+i).record,guest:i===2,filters}}));
  const submit=async({site,data},op,extra={})=>(await worker.fetch(apiRequest(site,'POST',{...data,op,...extra}),env)).status;
  for(const client of clients)assert.equal(await submit(client,'save'),200);
  const [oldSite,newSite,secondDevice]=clients;
  assert.equal(await submit(oldSite,'off',{token:newSite.data.token}),403);
  assert.equal(await submit(newSite,'save'),200,'A repeat confirmation must not duplicate a registration');
  assert.equal(await submit(oldSite,'off'),200);
  assert.equal(await submit(oldSite,'off'),200);
  clock=target+90000;
  const index=model.arbitrationData.nodes.findIndex(n=>n[0]==='SolNode43');
  const read=async(feed,time)=>parse(feed,feed==='arbitrations'?{[target/1000]:index}:
    feedFixture(feed).raw(target,target+3600000),time);
  // The dispatcher drains one job per alarm. Simulate sleep between all
  // three jobs and a subsequent poll that sees the very same occurrences.
  for(let i=0;i<4;i++){
    h.engine=new Dispatch(h.s,h.env,h.engine.send,read);
    await h.engine.run();
    if(i<2)assert.equal(h.s.next,clock+1000);
    clock=h.s.next;
  }
  assert.equal(h.posts.length,6);
  for(const client of [newSite,secondDevice]){
    const messages=h.posts.filter(p=>p.sub.endpoint===client.data.endpoint).map(p=>p.msg);
    assert.deepEqual(messages.map(m=>m.tool).sort(),['arbitrations','bounties','fissures']);
    assert(messages.every(m=>m.guest===client.data.guest));
    assert(!JSON.stringify(messages).includes('https://'),'Routes belong to the receiving service worker');
  }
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
for(const feed of ['world','fissures'])test('legacy device hours cannot mute '+feed+' after an upgrade',async t=>{
  const data=feedFixture(feed);
  const h=timedHarness(t,feed,data.filters,time=>parse(feed,data.raw(h.target,h.target+3600000),time));
  const record=h.record(303);await h.engine.api(record);
  const prefs=JSON.parse(h.engine.one('SELECT prefs FROM devices').prefs);
  h.engine.sql('UPDATE devices SET prefs=?',JSON.stringify({...prefs,quiet:[0,1439]}));
  h.reopen();await h.tick(h.target+500);
  assert.equal(h.posts.length,1);assert.equal(outcome(h.engine).accepted,1);
  const armed=h.engine.one('SELECT armed FROM watch').armed;
  assert((await h.engine.api({...record,quiet:[0,1439]})).ok);
  assert.equal(h.engine.one('SELECT armed FROM watch').armed,armed);
  assert.deepEqual(JSON.parse(h.engine.one('SELECT prefs FROM devices').prefs).quiet,[0,0]);
});

test('push settings keep only canonical language IDs, including the Chinese script',()=>{
  const {record}=fixture(1);
  for(const lang of ['zh','zh-Hant','ko','tr','uk','th']){
    assert.equal(preferences({...record,lang}).prefs.lang,lang);
  }
  for(const lang of ['auto','zh-TW','zh-hant','xx',null,['zh-Hant']]){
    assert.throws(()=>preferences({...record,lang}),/settings/);
  }
});

test('matches tracker keys, exact objectives, hidden boards and localized alerts',()=>{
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
      assert(rendered.body&&rendered.title.startsWith('Unified Tools · ')&&!rendered.guest);
    }
    assert.equal(describe(b,{...prefs,hidden:['z']}),null);
    assert.equal(describe(b,{...prefs,filters:{bounties:[{...board,task:''}]}}),null);
  }
  assert.throws(()=>preferences({...record,filters:{bounties:[{board:'z'}]}}));
});

const honorsReset=Date.UTC(2026,10,9),week=7*86400000;
test('Steel Path Honors shares the eight-week UTC rotation, validates reward IDs and never fetches a feed',async t=>{
  const network=t.mock.method(globalThis,'fetch',async()=>{throw Error('unexpected request')});
  const ids=['umbra','kuva','kitgun','forma','zaw','endo','rifle','shotgun'];
  const saved={lang:'en',guest:false,filters:{teshin:ids}};
  const {topics,prefs}=preferences(saved);
  assert.deepEqual([...topics],ids.map(id=>['teshin|'+id,'teshin']));
  for(const invalid of [['umbra','umbra'],['invalid'],[{id:'kuva'}],[null],[1]])
    assert.throws(()=>preferences({...saved,filters:{teshin:invalid}}));
  for(let i=-1;i<=8;i++){
    const start=honorsReset+i*week,reward=ids[(i+8)%8];
    const {events,next}=await poll('teshin',start);
    assert.equal(next,start+week);
    assert.deepEqual(events,[{scope:'teshin',id:'teshin|'+start,start,end:start+3600000,
      topics:['teshin|'+reward],row:{reward}}]);
    assert.deepEqual((await poll('teshin',start+3600000)).events,[]);
    assert.equal(describe(events[0],{...prefs,filters:{teshin:[]}}),null);
    for(const lang of Object.keys(model.codexAlertWords)){
      const msg=describe(events[0],{...prefs,lang}),labels=model.codex_teshin_strings.TEXT[lang];
      assert.equal(msg.title,'Unified Tools · '+labels.title);assert(msg.body.includes(labels.essence));
      const name=model.honorsLabels[lang][reward];
      assert(name&&msg.body.startsWith(name+' · '),lang+' '+reward);
      if(lang!=='en'&&reward==='umbra')assert.notEqual(name,'Umbra Forma Blueprint');
      assert.equal(msg.tool,'teshin');assert.equal(msg.guest,false);
    }
  }
  assert.equal(network.mock.callCount(),0);
});
for(const baseline of [false,true])test('Steel Path Honors sends one alert to pre-reset favorites, baseline='+baseline,async t=>{
  const h=timedHarness(t,'teshin',{teshin:['umbra']},time=>poll('teshin',time));
  h.at(honorsReset-60000);
  const early={...h.record(1001),guest:false},late=h.record(1002),other=h.record(1003);
  assert.deepEqual(await h.engine.api(early),{ok:true,teshin:true});
  assert.deepEqual(await h.engine.api({...other,filters:{arbitrations:[],teshin:['kuva']}}),{ok:true,teshin:true});
  if(baseline){await h.engine.run();assert.equal(h.s.next,honorsReset)}
  h.at(honorsReset+100);assert((await h.engine.api(late)).ok);
  h.reopen();h.at(honorsReset+2000);await h.engine.run();
  assert.equal(h.posts.length,1);assert.equal(h.posts[0].sub.endpoint,early.endpoint);
  assert.equal(h.posts[0].msg.body,'Umbra Forma Blueprint · 150 Steel Essence');
  assert.equal(h.posts[0].msg.guest,false);assert.equal(h.s.next,honorsReset+3600000);
  h.reopen();h.engine.put('times',{});await h.engine.run();
  assert.equal(h.posts.length,1,'A restart and repeated scan cannot duplicate the alert');
  h.at(honorsReset+3600000);await h.engine.run();assert.equal(h.s.next,honorsReset+week);
  h.at(honorsReset+week);await h.engine.run();
  assert.equal(h.posts.length,2);assert.equal(h.posts[1].sub.endpoint,other.endpoint);
  assert.equal(h.posts[1].msg.body,'50,000 Kuva · 55 Steel Essence');
  h.at(honorsReset+8*week);await h.engine.run();
  assert.equal(h.posts.length,4,'A midweek favorite waits for its next appearance');
  assert.notEqual(h.posts[0].msg.tag,h.posts[2].msg.tag);
});
test('Steel Path Honors ignores expired alerts and rechecks favorites after a captured reset',async t=>{
  const h=timedHarness(t,'teshin',{teshin:['umbra','kuva']},time=>poll('teshin',time));
  h.at(honorsReset-10000);const record=h.record(1004);assert((await h.engine.api(record)).ok);
  h.at(honorsReset);await h.engine.capture('teshin',Date.now());
  assert.equal(h.engine.one('SELECT count(*) n FROM jobs WHERE due>0').n,1);
  h.at(honorsReset+1000);
  assert((await h.engine.api({...record,filters:{teshin:['kuva']}})).ok);
  assert((await h.engine.api(record)).ok);
  await h.engine.drain(Date.now());assert.equal(h.posts.length,0);
  h.at(honorsReset+week+3600000);await h.engine.run();assert.equal(h.posts.length,0);
  assert.equal(h.s.next,honorsReset+2*week);
});
