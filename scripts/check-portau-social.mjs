import assert from 'node:assert/strict';
import {social,recordResult,purgeSocial,consumeWatch} from '../portau-server/social.mjs';

// The room service and directory are private bindings. No HTTP client, real
// account, durable data or provider credential is involved in this fixture.
function memory(){
  let rows=new Map(),alarm=null;
  return {
    get:key=>structuredClone(rows.get(key)),
    put:values=>{for(const [k,v] of Object.entries(values))rows.set(k,structuredClone(v))},
    delete:keys=>keys.forEach(k=>rows.delete(k)),
    list:({prefix,limit=Infinity})=>new Map([...rows.keys()].filter(k=>k.startsWith(prefix))
      .sort().slice(0,limit).map(k=>[k,structuredClone(rows.get(k))])),
    async transaction(cb){
      const before=structuredClone(rows);
      try{await cb(this)}catch(err){rows=before;throw err}
    },
    getAlarm:()=>alarm,setAlarm:t=>{alarm=t},deleteAlarm:()=>{alarm=null}
  };
}
const storage=memory(),rooms=new Map();
let collisions=1;
const env={ROOMS:{idFromName:name=>name,get:code=>({async fetch(request){
  const {hostname,pathname}=new URL(request.url);
  assert.equal(hostname,'private');
  assert.equal(request.method,'POST');
  const data=await request.json();
  if(pathname==='/reserve'){
    if(collisions-- > 0||rooms.has(code))return {status:409};
    rooms.set(code,data);
    return {status:200};
  }
  const found=rooms.get(code)?.match===data.match;
  if(pathname==='/check')return {status:found?200:410};
  assert.equal(pathname,'/cancel');
  if(found)rooms.delete(code);
  return {status:200};
}})}};
const account=letter=>(action='list',name)=>social(storage,env,{id:letter.repeat(43),action,name});
const alice=account('a'),bob=account('b'),cara=account('c'),dan=account('d');
const now=Date.now;
let clock=now();
Date.now=()=>clock;
try{
  assert.equal((await bob()).profile,null);
  assert.equal((await bob('watch')).ticket,undefined);
  for(const bad of ['ab','es pa','bad/name','<tag>','x'.repeat(21),123]){
    assert.equal((await alice('claim',bad)).problem,'invalid');
  }
  assert.equal((await alice('claim','Alice_1')).profile.name,'Alice_1');
  assert.equal((await bob('claim','aLiCe_1')).problem,'taken');
  assert.equal((await alice('claim','Duplicate')).problem,'invalid');
  const {ticket}=await alice('watch');
  assert.equal(await consumeWatch(storage,ticket),'a'.repeat(43));
  assert.equal(await consumeWatch(storage,ticket),null);
  const old=await alice('watch');clock+=30001;
  assert.equal(await consumeWatch(storage,old.ticket),null);
  const unused=await alice('watch');clock+=30001;await purgeSocial(storage);
  assert.equal(storage.get('watch:'+unused.ticket),undefined);
  await bob('claim','Bob');await cara('claim','Cara');await dan('claim','Dan');
  assert.equal((await alice('request','alice_1')).problem,'invalid');
  assert.equal((await alice('request','Nobody')).problem,'missing');
  assert.equal((await alice('invite','Bob')).problem,'invalid');
  assert.deepEqual((await alice('request','bob')).profile.outgoing,['Bob']);
  assert.deepEqual((await bob()).profile.incoming,['Alice_1']);
  assert.equal((await alice('accept','Bob')).problem,'invalid');
  assert.equal((await bob('invite','Alice_1')).problem,'invalid');
  await alice('cancel','Bob');
  assert.deepEqual((await bob()).profile.incoming,[]);
  await alice('request','Bob');await bob('decline','Alice_1');
  assert.deepEqual((await alice()).profile.outgoing,[]);
  await alice('request','Bob');
  assert.deepEqual((await bob('accept','ALICE_1')).profile.friends,['Alice_1']);
  assert.deepEqual((await alice()).profile.friends,['Bob']);

  const first=await alice('invite','Bob');
  assert.match(first.seat.code,/^[A-HJ-NP-Z2-9]{8}$/);
  assert.match(first.seat.token,/^[a-f0-9]{32}$/);
  assert.equal(first.seat.op,'resume');
  assert.equal((await cara('join','Alice_1')).problem,'invalid');
  const mail=await bob();
  assert.deepEqual(mail.profile.invites,['Alice_1']);
  assert.deepEqual(Object.keys(mail.profile).sort(),['blocked','friends','incoming','invites','name','outgoing','stats']);
  assert(!JSON.stringify(mail).includes('a'.repeat(43)));
  assert(!JSON.stringify(mail).includes(first.seat.code));
  const second=await alice('invite','Bob');
  assert(!rooms.has(first.seat.code));
  await bob('dismiss','Alice_1');
  assert(!rooms.has(second.seat.code));
  assert.equal((await bob('join','Alice_1')).problem,'expired');

  const gone=await alice('invite','Bob');
  rooms.delete(gone.seat.code);
  assert.equal((await bob('join','Alice_1')).problem,'expired');
  await alice('invite','Bob');
  clock+=1800001;
  assert.deepEqual((await bob()).profile.invites,[]);
  const expired=[];
  await purgeSocial(storage,id=>expired.push(id));
  assert.deepEqual(expired,['b'.repeat(43)]);
  assert.equal(storage.getAlarm(),null);
  assert.equal((await bob('join','Alice_1')).problem,'expired');

  const host=await alice('invite','Bob'),guest=await bob('join','alice_1');
  const {players,match,tokens}=rooms.get(host.seat.code);
  assert.deepEqual(guest.seat,{code:host.seat.code,token:tokens[1],op:'join'});
  assert.equal(host.seat.token,tokens[0]);
  assert.notEqual(tokens[0],tokens[1]);
  assert.equal((await bob('join','Alice_1')).problem,'expired');
  const game=(round,winner,scores,reason='score')=>recordResult(storage,{players,match,round,winner,scores,reason});
  assert.equal(await game(1,0,[1,9]),false);
  assert.equal(await game(1,0,[18,8]),true);
  assert.equal(await game(1,0,[18,8]),false);
  await game(2,0,[12,16],'timeout');
  await game(3,-1,[12,12]);
  assert.deepEqual((await alice()).profile.stats,{wins:2,losses:0,draws:1,points:42,bestScore:18,streak:0,bestStreak:2});
  await game(4,1,[10,0],'left');
  assert.deepEqual((await bob()).profile.stats,{wins:1,losses:2,draws:1,points:36,bestScore:16,streak:1,bestStreak:1});

  const remove=await bob('invite','Alice_1');
  await alice('remove','Bob');
  assert(!rooms.has(remove.seat.code));
  assert.deepEqual((await bob()).profile.friends,[]);
  await bob('request','Alice_1');await alice('accept','Bob');
  const blocked=await alice('invite','Bob');
  assert.deepEqual((await bob('block','Alice_1')).profile.blocked,['Alice_1']);
  assert(!rooms.has(blocked.seat.code));
  assert.equal((await alice('request','Bob')).problem,'missing');
  assert.deepEqual((await alice()).profile.friends,[]);
  await bob('unblock','Alice_1');
  await bob('request','Alice_1');await alice('accept','Bob');
  await cara('block','Alice_1');await dan('request','Alice_1');
  const pending=await bob('invite','Alice_1');
  const obsolete=await alice('watch');
  assert.deepEqual(await alice('erase'),{profile:null});
  assert(!rooms.has(pending.seat.code));
  assert.deepEqual((await bob()).profile.friends,[]);
  assert.deepEqual((await cara()).profile.blocked,[]);
  assert.deepEqual((await dan()).profile.outgoing,[]);
  assert.equal((await alice('claim','Alice_1')).profile.name,'Alice_1');
  assert.equal(await consumeWatch(storage,obsolete.ticket),null);
  await game(5,0,[20,10]);
  assert.equal((await alice()).profile.stats.wins,0);
  assert.deepEqual(await alice('delete'),{profile:null});
  assert.deepEqual(await alice('delete'),{profile:null});
  assert.equal((await alice('claim','NewAlice')).problem,'unavailable');
  assert.equal((await account('e')('claim','Alice_1')).profile.name,'Alice_1');
  clock+=8*86400000;
  await purgeSocial(storage);
  assert.equal(storage.getAlarm(),null);
  assert.equal(storage.list({prefix:'result:'}).size,0);
  assert.equal(storage.list({prefix:'deleted:'}).size,0);
}finally{Date.now=now}
console.log('Portau directory, private invitations, erasure, expiry, score receipts and streaks passed.');
