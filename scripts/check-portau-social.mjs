import assert from 'node:assert/strict';
import {groupKey,valid} from '../accounts/preferences.mjs';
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

// Friend shares use the authenticated identity, never a submitted byline.
{
  const db=memory(),events=[];
  const act=(who,action,fields={})=>social(db,env,{id:who.repeat(43),action,...fields},id=>events.push(id));
  const pair=async()=>{
    await act('a','request',{name:'Bravo'});
    await act('b','accept',{name:'Alpha'});
  };
  for(const [id,name] of [['a','Alpha'],['b','Bravo'],['c','Charlie']])await act(id,'claim',{name});
  const submit=(kind,payload)=>act('a','sendShare',{name:'BRAVO',kind,payload});
  const plan=i=>JSON.stringify([(1796706000+i*3600)+'-SolNode87']);
  const code=extra=>{
    const bytes=new TextEncoder().encode(JSON.stringify({matrix:[['Defense','SA']],days:'7',quiet:false,
      q:'',from:'22:00',until:'06:00',view:'all',ranks:'s87?S0.t10AF1',...extra}));
    let hash=2166136261;
    for(const byte of bytes)hash=Math.imul(hash^byte,16777619);
    return 'UA1-'+(hash>>>0).toString(16).padStart(8,'0')+'-'+Buffer.from(bytes).toString('base64url');
  };
  const clear=()=>{
    for(const prefix of ['inbox:','outbox:','payload:'])assert.equal(db.list({prefix}).size,0,prefix);
    assert(![...db.list({prefix:'expiry:'}).keys()].some(key=>key.includes(':inbox:')));
  };
  assert.equal((await submit('plan',plan(0))).problem,'missing');
  await pair();
  for(const [kind,payload] of [['riven','RV1-OCyCnlNvbWEgUHJpbWU1PQ~Fake~abcd'],['riven','RV1-OCyCnlNvbWEgUHJpbWU1PA'],
    ['arbitrations',code({by:'Pretend'})],['arbitrations',code({ranks:'garbage'})],['plan','[]'],['plan','["fake"]'],
    ['plan',JSON.stringify(['1796706000-SolNode87','1796706000-SolNode87'])],['loadout','{"token":"private"}'],
    ['message','Hello']])assert.equal((await submit(kind,payload)).problem,'invalid',kind);
  clear();events.length=0;
  for(const [kind,payload] of [['riven','RV1-OCyCnlNvbWEgUHJpbWU1PQ'],['riven','RV2-eCyCnlNvbWEgUHJpbWUegg'],
    ['arbitrations',code({})],['plan',plan(1)]]){
    clock++;assert.deepEqual(await submit(kind,payload),{ok:true});
    assert.deepEqual(await submit(kind,payload),{ok:true});
    const {inbox}=await act('b','inbox');
    assert.equal(inbox.length,1);
    const [{id}]=inbox;
    assert.deepEqual(inbox,[{id,kind,created:clock,from:'Alpha'}]);
    assert.equal((await act('b','list')).profile.inboxCount,1);
    assert.deepEqual((await act('c','reviewShare',{shareId:id})),{problem:'missing'});
    assert.deepEqual((await act('a','finishShare',{shareId:id})),{problem:'missing'});
    assert.deepEqual((await act('b','reviewShare',{shareId:id})).share,{...inbox[0],payload});
    assert.deepEqual(await act('b','finishShare',{shareId:id}),{ok:true});
    assert.deepEqual(await act('b','inbox'),{inbox:[]});
    clear();
  }
  assert.deepEqual(events,Array(8).fill('b'.repeat(43)),'one inbox event per send or removal');
  const fissure={mode:0,node:'Hepit (Void)',missionType:''};
  const pin={board:'e',path:'',tier:'',mission:'',task:'',search:''};
  const bounty={...pin,board:'z',path:'steel',tier:'5',mission:'SolNode231',task:'Exterminate',search:'S>A <95'};
  const nodes=Array.from({length:200},(_,i)=>({...fissure,node:'Node '+i}));
  for(const [kind,items] of [
    ['fissures',[]],['fissures',[fissure,{...fissure,node:'HEPIT (VOID)',missionType:'Spy'}]],
    ['fissures',[...nodes,fissure]],['fissures',nodes.map(r=>({...r,missionType:'中'.repeat(100)}))],
    ...[{mode:3},{mode:'1'},{node:''},{node:'a'.repeat(151)},{missionType:1},{sound:'void'},{node:'<b>'}]
      .map(change=>['fissures',[{...fissure,...change}]]),
    ['bounties',[pin,pin]],['bounties',[{board:'e'}]],['bounties',[{...pin,board:''}]],
    ...[{board:'x'},{path:'wrong'},{tier:'daily'},{mission:'constructor'},{mission:'tau:1'},{task:'__proto__'},
      {search:'<script>'},{search:'s'.repeat(161)},{board:'t'},{hidden:true},{tier:1}]
      .map(change=>['bounties',[{...bounty,...change}]])
  ]){
    assert.deepEqual(await submit(kind,JSON.stringify(items)),{problem:'invalid'});
    assert(!valid({[groupKey]:JSON.stringify([{id:crypto.randomUUID(),name:'S>A',by:'Alpha',kind,items}])}));
  }
  for(const [kind,items] of [['fissures',nodes],['fissures',[fissure,{...fissure,mode:1},{...fissure,mode:2}]],
    ['bounties',[pin,{...pin,board:'t'},bounty,{...pin,board:'',search:'Tent B'}]]]){
    const payload=JSON.stringify(items);
    assert.deepEqual(await submit(kind,' '+payload),{problem:'invalid'});
    assert(valid({[groupKey]:JSON.stringify([{id:crypto.randomUUID(),name:'S>A',by:'Alpha',kind,items}])}));
    assert.deepEqual(await submit(kind,payload),{ok:true});
    const [entry]=(await act('b','inbox')).inbox;
    assert.equal((await act('b','reviewShare',{shareId:entry.id})).share.payload,payload);
    assert.deepEqual(await act('b','finishShare',{shareId:entry.id}),{ok:true});
  }
  clear();
  const filter={name:'Bravo',kind:'arbitrations',payload:code({})};
  for(const invalid of [{...filter,title:'S>A',from:'Charlie'},{...filter,title:'S>A',sender:'Charlie'},
    {...filter,kind:'plan',payload:plan(1),title:'No title here'},
    ...['',null,1,true,[],{},' A','B ','<b>','A\u2066B','A\rB','x'.repeat(41)].map(title=>({...filter,title}))])
    assert.deepEqual(await act('a','sendShare',invalid),{problem:'invalid'});
  const variants=[filter,{...filter,title:'S>A'},{...filter,title:'x'.repeat(40)},
    {name:'Bravo',kind:'riven',payload:'RV1-OCyCnlNvbWEgUHJpbWU1PQ',title:'x'.repeat(80)}];
  for(const share of variants){
    clock++;
    assert.deepEqual(await act('a','sendShare',share),{ok:true});
    assert.deepEqual(await act('a','sendShare',share),{ok:true});
  }
  const titled=(await act('b','inbox')).inbox;
  assert.deepEqual(titled.map(item=>item.title),variants.map(item=>item.title).reverse());
  for(const entry of titled){
    const {share}=await act('b','reviewShare',{shareId:entry.id});
    assert.equal(share.from,'Alpha');assert.equal(share.title,entry.title);
    assert.deepEqual(await act('b','finishShare',{shareId:entry.id}),{ok:true});
  }
  clear();
  await submit('plan',plan(2));
  const [{id}]=(await act('b','inbox')).inbox;
  const edge='edge:'+'a'.repeat(43)+':'+'b'.repeat(43),saved=db.get(edge);
  db.delete([edge]);
  assert.deepEqual(await act('b','inbox'),{inbox:[]});
  assert.deepEqual(await act('b','reviewShare',{shareId:id}),{problem:'missing'});
  assert.equal((await submit('plan',plan(3))).problem,'missing');
  db.put({[edge]:saved});
  clock+=30*86400000;
  assert.deepEqual(await act('b','inbox'),{inbox:[]});
  assert.deepEqual(await act('b','reviewShare',{shareId:id}),{problem:'missing'});
  events.length=0;await purgeSocial(db,id=>events.push(id));
  assert.deepEqual(events,['b'.repeat(43)]);clear();
  for(let i=0;i<10;i++)assert.deepEqual(await submit('plan',plan(i)),{ok:true});
  assert.deepEqual(await submit('plan',plan(10)),{problem:'limit'});
  for(const action of ['remove','block','erase','delete']){
    await submit('plan',plan(0));
    assert.deepEqual(await act('b','sendShare',{name:'Alpha',kind:'plan',payload:plan(0)}),{ok:true});
    await act('b',action,{name:'Alpha'});
    clear();
    if(action==='delete')break;
    if(action==='block')await act('b','unblock',{name:'Alpha'});
    if(action==='erase')await act('b','claim',{name:'Bravo'});
    await pair();
  }
}
}finally{Date.now=now}
console.log('Portau directory, friend shares, private invitations, erasure, expiry, score receipts and streaks passed.');
