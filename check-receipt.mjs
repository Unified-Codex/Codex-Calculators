// QA only. Run from the repository root after node push/build.mjs.
// External traffic is limited to two fixed public GETs before the test.
// No real endpoints, registrations, subscriptions or user sessions.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { createECDH, createDecipheriv, createPublicKey, hkdfSync, randomBytes, verify } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { pathToFileURL } from 'node:url';
const root=pathToFileURL(process.cwd()+'/');
const local=path=>new URL(path,root);
const live=process.argv.includes('--live');
const arbUrl='https://browse.wf/arbys.txt';
const fallbackUrl='https://codex-accounts.unified-codex.workers.dev/api/rotations';
const origin='https://unified-tools.com/';
async function read(url){
  assert([arbUrl,fallbackUrl].includes(url));
  const r=await fetch(url,{method:'GET',redirect:'error',credentials:'omit',signal:AbortSignal.timeout(12000)});
  assert.ok(r.ok,'Public GET failed for '+new URL(url).pathname+' '+r.status);
  return url===arbUrl?r.text():r.json();
}
function fixture(){
  const now=Date.now(),hour=Math.floor(now/3600000)*3600;
  const span={activation:new Date(now-450000).toISOString(),expiry:new Date(now+1800000).toISOString()};
  return [Array.from({length:48},(_,i)=>(hour+3600*i)+','+(i===0?'SolNode81':'SolNode25')).join('\n'),
    {time:now-1000,fissures:[{...span,id:'fixture-now',isHard:false,isStorm:false,node:'Hepit (Void)',tier:'Lith',missionType:'Capture'}],
      syndicateMissions:['Cetus','Solaris','Entrati'].map((name,i)=>({
        ...span,id:name+'Syndicate',jobs:[{id:(i?'other':'CaptureBountyCapTwo')+(now+1800000),type:'Capture',enemyLevels:[5,15]}]
      }))}];
}
// Avoid sampling the last few seconds of an hour.
if(live&&3600000-Date.now()%3600000<30000)await new Promise(ok=>setTimeout(ok,32000));
const [schedule,snapshot]=live?await Promise.all([read(arbUrl),read(fallbackUrl)]):fixture();
const now=Date.now();
assert(Number.isSafeInteger(snapshot.time)&&Math.abs(snapshot.time-now)<600000);
let clock=now,backupReads=0,providerCalls=0;
const receivers=new Map(), failures=[];
const rejectedPrimary=['/pc/fissures','/pc/syndicateMissions'].map(s=>'https://api.warframestat.us'+s);
// No native fetch calls from this point, even if a production path changes.
globalThis.fetch=async (url,opts={})=>{
  try{
    assert.equal(opts.redirect,'manual');
    if((opts.method||'GET')==='GET'){
      if(url===arbUrl)return new Response(schedule);
      if(url===fallbackUrl){backupReads++;return Response.json(snapshot)}
      if(rejectedPrimary.includes(url))return new Response(null,{status:404});
      throw Error('Unexpected test feed');
    }
    assert.equal(opts.method,'POST');
    const receiver=receivers.get(url);
    assert(receiver,'Unknown simulated receiver');
    providerCalls++;
    await receive(receiver,opts);
    return new Response(null,{status:201});
  }catch(error){failures.push(error.message.slice(0,115));throw error}
};
Date.now=()=>clock;
const {Dispatch}=await import(local('push/store.mjs'));
const {poll,describe,preferences}=await import(local('push/missions.mjs'));
const {shell}=await import(local('scripts/shell.mjs'));
const template=shell(readFileSync(local('templates/sw.js'),'utf8'),[],()=>Buffer.from('qa'));
const choose=(list,fn)=>list.filter(e=>Number.isSafeInteger(e.start)&&e.start<=now&&e.end>now+12000&&fn(e))
  .sort((a,b)=>b.end-a.end)[0];
const cycle={};
const arb=await poll('arbitrations',now,null,cycle);
assert(arb.schedule.slots,'Arbitration schedule incomplete');
const missions=await poll('fissures',now,null,cycle);
const boards=await poll('world',now,null,cycle);
const fissure=choose(missions.events,e=>missions.events.filter(x=>x.topics[0]===e.topics[0]).length===1);
const board=choose(boards.events,e=>/^[1-5]$/.test(e.row.tier)&&e.group==='e');
const arbitration=arb.events[0];
for(const t of [arbitration.end,arbitration.end+3600000]){
 const next=(await poll('arbitrations',t,arb.schedule)).events[0];console.log('NEXT',new Date(next.start).toISOString(),JSON.stringify(describe(next,{lang:'en',guest:false,filters:{}})));
}
assert(fissure&&board&&arbitration,'No suitable current mission');
const expected=[arbitration,fissure,board];
const [tier,mission,task]=JSON.parse(board.topics[0]);
const filters={fissures:[{mode:fissure.row.path,node:fissure.row.node}],arbitrations:arbitration.topics,
  bounties:[{tier,mission,task,board:board.group}]};
assert.equal(backupReads,1);
backupReads=0;
const db=new DatabaseSync(':memory:');
const storage={sql:{exec:(query,...args)=>db.prepare(query).all(...args)},
  transactionSync(fn){db.exec('begin');try{fn();db.exec('commit')}catch(e){db.exec('rollback');throw e}},
  setAlarm(t){this.next=t},deleteAlarm(){this.next=null}};
let engine=new Dispatch(storage,{});
function device(id,guest,early){
  const peer=createECDH('prime256v1'),auth=randomBytes(16),lang='en';
  const endpoint=(guest?'https://web.push.apple.com/':'https://fcm.googleapis.com/fcm/send/')+'local-only-disposable-'+id;
  const keys={auth:auth.toString('base64url'),p256dh:peer.generateKeys().toString('base64url')};
  const record={endpoint,guest,keys,filters,lang,token:randomBytes(32).toString('base64url')};
  const handler={},displays=[],clicks=[];
  let badge=0;
  const self={CODEX_VERSION:'qa',registration:{scope:origin,showNotification(title,options){displays.push({title,options})}},
    clients:{matchAll:async()=>[],openWindow:async url=>clicks.push(url)},addEventListener(name,fn){handler[name]=fn},
    navigator:{setAppBadge(){badge++},clearAppBadge(){badge--}}};
  runInNewContext(template,{self,Date,URL,importScripts(){}});
  receivers.set(endpoint,{early,peer,auth,record,handler,displays,clicks,badge:()=>badge,seen:new Set()});
}
function plainText(peer,auth,body){
  const derive=(k,s,i,n)=>Buffer.from(hkdfSync('sha256',k,s,i,n));
  assert(body.length>102&&body[20]===65&&body[21]===4);
  const salt=body.slice(0,16),ephemeral=body.slice(21,86),secret=peer.computeSecret(ephemeral);
  const ikm=derive(secret,auth,Buffer.concat([Buffer.from('WebPush: info\0'),peer.getPublicKey(),ephemeral]),32);
  const cipher=createDecipheriv('aes-128-gcm',derive(ikm,salt,'Content-Encoding: aes128gcm\0',16),derive(ikm,salt,'Content-Encoding: nonce\0',12));
  cipher.setAuthTag(body.slice(-16));
  const decoded=Buffer.concat([cipher.update(body.slice(86,-16)),cipher.final()]);
  assert.equal(decoded.at(-1),2);
  return JSON.parse(decoded.subarray(0,-1));
}
async function receive(d,{headers,body}){
  assert(d.early,'Late favorite must not receive existing rotations');
  assert(+headers.TTL>0&&+headers.TTL<=300);
  const [,jwt,pub]=/^vapid t=([\w.-]+), k=([\w-]+)$/.exec(headers.Authorization);
  const [header,payload,signature]=jwt.split('.');
  const claims=JSON.parse(Buffer.from(payload,'base64url'));
  assert.equal(claims.aud,new URL(d.record.endpoint).origin);
  assert(claims.exp>clock/1000);
  const key=Buffer.from(pub,'base64url');
  const signer=createPublicKey({format:'jwk',key:{kty:'EC',crv:'P-256',x:key.subarray(1,33).toString('base64url'),y:key.subarray(33).toString('base64url')}});
  assert(verify('sha256',Buffer.from(header+'.'+payload),{key:signer,dsaEncoding:'ieee-p1363'},Buffer.from(signature,'base64url')));
  const msg=plainText(d.peer,d.auth,body);
  const event=expected.find(e=>e.scope===msg.tool);
  assert(event&&!d.seen.has(event.scope),'Duplicate or unexpected tracker');
  const guest=d.record.guest;
  const intended=describe(event,preferences(d.record).prefs);
  assert.equal(msg.end,event.end);
  assert.equal(msg.guest,guest);
  assert.match(msg.tag,/^codex-[a-zA-Z0-9_-]{43}$/);
  assert.equal(msg.body,intended.body);
  let done;
  d.handler.push({data:{json:()=>msg},waitUntil:p=>done=p});
  await done;
  const shown=d.displays.at(-1);
  assert.equal(shown.title,intended.title);
  assert(shown.title.startsWith('Unified Tools'));
  assert.equal(shown.options.tag,msg.tag);
  assert.equal(shown.options.body,msg.body);
  assert.equal(shown.options.silent,false);
  assert.equal(d.badge(),1);
  d.handler.notificationclick({notification:{...shown.options,close(){}},waitUntil:p=>done=p});
  await done;
  assert.equal(d.clicks.at(-1),origin+'?'+(guest?'guest':'account')+'=1&tool='+event.scope);
  assert.equal(d.badge(),0);
  d.seen.add(event.scope);
}
device(1,false,true);device(2,true,true);device(3,false,false);
for(const d of receivers.values()){
  clock=d.early?Math.min(...expected.map(e=>e.start))-60000:now+1;
  const result=await engine.api({op:'save',...d.record});
  assert(result.ok,'Local enrollment failed');
}
// Reopen against the same disposable SQL state. All three automatic jobs
// must run once, sharing a single fallback read on the first alarm.
clock=now+1000;
for(let i=0;i<3;i++){
  engine=new Dispatch(storage,{});
  await engine.run();
  assert.deepEqual(failures,[]);
  if(i<2){assert(storage.next>clock&&storage.next<=clock+1500);clock=storage.next}
}
assert.equal(backupReads,1);
assert.equal(providerCalls,6);
const saved=engine.sql('SELECT event FROM jobs').map(j=>JSON.parse(j.event));
assert.equal(saved.length,3);
for(const event of saved){
  assert.equal(event.delivery.accepted,2);
  assert.equal(event.delivery.unconfirmed,0);
}
engine.put('times',{});
await engine.run();
assert.deepEqual(failures,[]);
assert.equal(backupReads,2);
assert.equal(providerCalls,6,'Repeat scan must not deliver duplicates');
for(const d of receivers.values()){
  assert.equal(d.displays.length,d.early?3:0);
  assert.equal(d.clicks.length,d.early?3:0);
  assert((await engine.api({op:'off',...d.record})).ok);
}
assert.equal(engine.one('SELECT count(*) AS n FROM devices').n,0);
db.close();
console.log('PASS isolated automatic mission dispatch using '+(live?'public snapshots':'fixtures')+
  ' and simulated clock. SQLite restart, 404 recovery, six verified and decrypted messages, three trackers, two profiles, six SW display and click requests, zero duplicates, zero late enrollments notified, zero external sends.');
