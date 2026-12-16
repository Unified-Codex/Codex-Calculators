import {validShare,validShareId} from './share-formats.mjs';
// Private directory for signed-in players. The caller serializes access to this
// object. A room never calls back into the directory while handling these RPCs.
const DAY=86400000, TTL=30*60000;
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const code=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>alphabet[n%32]).join('');
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
const user=id=>'user:'+id;
const index=name=>'name:'+name.toLowerCase();
const edge=(id,peer='')=>'edge:'+id+':'+peer;
const blocker=(id,peer='')=>'blocker:'+id+':'+peer;
const invite=(to,from='')=>'invite:'+to+':'+from;
const sent=id=>'sent:'+id;
const removed=id=>'deleted:'+id;
const expiry=(until,key)=>'expiry:'+String(until).padStart(15,'0')+':'+key;
const validId=id=>typeof id==='string'&&/^[\w-]{43}$/.test(id);
const handle=name=>typeof name==='string'&&/^[A-Za-z0-9_]{3,20}$/.test(name);
const stats=()=>({wins:0,losses:0,draws:0,points:0,bestScore:0,streak:0,bestStreak:0});

// A transaction covers both halves of each relationship and its indexes.
// Reserve rooms outside the transaction so a storage retry cannot send twice.
async function commit(storage,rows,drop=[],until=0,temporary=[]){
  if(until){
    rows[expiry(until,temporary[0])]=temporary;
    const alarm=await storage.getAlarm();
    if(alarm===null||alarm>until)await storage.setAlarm(until);
  }
  await storage.transaction(async tx=>{
    for(let i=0;i<drop.length;i+=100)await tx.delete(drop.slice(i,i+100));
    if(Object.keys(rows).length)await tx.put(rows);
  });
}

// Bound each alarm. A late alarm must not clear a newer invite to the same player.
export async function purgeSocial(storage,changed){
  const due=await storage.list({prefix:'expiry:',limit:32}),now=Date.now();
  const drop=[];
  for(const [key,targets] of due){
    const until=Number(key.split(':')[1]);
    if(until>now)break;
    drop.push(key);
    for(const item of targets){
      const value=await storage.get(item);
      if(value===until||value?.until===until)drop.push(item);
    }
  }
  if(drop.length){
    await commit(storage,{},drop);
    for(const key of drop)if(key.startsWith('invite:')||key.startsWith('inbox:'))changed?.(key.split(':')[1]);
  }
  const [next]=(await storage.list({prefix:'expiry:',limit:1})).keys();
  if(next)await storage.setAlarm(Math.max(now+1000,Number(next.split(':')[1])));
  else await storage.deleteAlarm();
}

// Metadata is indexed in both directions. Only an authenticated recipient's
// review fetches the separate payload. A single transaction removes all copies.
const incoming=(to,id='')=>'inbox:'+to+':'+id;
const outgoing=(from,id='')=>'outbox:'+from+':'+id;
const content=id=>'payload:'+id;
const shareKeys=item=>[incoming(item.to,item.id),outgoing(item.sender,item.id),content(item.id)];
function discardShare(item,drop){
  const keys=shareKeys(item);
  drop.push(...keys,expiry(item.until,keys[0]));
}
async function clearShares(storage,id,drop,peer){
  for(const prefix of [incoming(id),outgoing(id)]){
    for(const item of (await storage.list({prefix})).values()){
      if(!peer||item.sender===peer||item.to===peer)discardShare(item,drop);
    }
  }
}
function validShareTitle(kind,title){
  const limit=['arbitrations','fissures','bounties'].includes(kind)?40:kind==='riven'?80:0;
  return typeof title==='string'&&title.length>0&&title.length<=limit&&title===title.trim()&&
    !/[\x00-\x1f\x7f-\x9f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]|<(?!\s|\d|$)/.test(title);
}
const summary=({id,from,kind,created,title})=>({id,from,kind,created,...(title?{title}:{})});
async function mutual(storage,item){
  const [left,right]=await Promise.all([storage.get(edge(item.to,item.sender)),storage.get(edge(item.sender,item.to))]);
  return left?.kind==='friends'&&right?.kind==='friends'&&left.name===item.from;
}
async function inbox(storage,id,me){
  if(!me)return {inbox:[]};
  const items=[...(await storage.list({prefix:incoming(id)})).values()].filter(item=>item.until>Date.now());
  const current=await Promise.all(items.map(async item=>await mutual(storage,item)?summary(item):null));
  return {inbox:current.filter(Boolean).sort((a,b)=>b.created-a.created||a.id.localeCompare(b.id))};
}
async function readShare(storage,id,shareId,action,changed){
  if(!validShareId(shareId))return {problem:'invalid'};
  const item=await storage.get(incoming(id,shareId));
  if(!item||item.to!==id||item.until<=Date.now()||!await mutual(storage,item))return {problem:'missing'};
  if(action==='finishShare'){
    const drop=[];discardShare(item,drop);
    await commit(storage,{},drop);changed?.(id);
    return {ok:true};
  }
  const data=await storage.get(content(shareId));
  if(!data||data.until!==item.until||item.until<=Date.now())return {problem:'missing'};
  return {share:{...summary(item),payload:data.payload}};
}
async function sendShare(storage,sender,from,to,kind,payload,title,changed){
  if(!validShare(kind,payload))return {problem:'invalid'};
  const created=Date.now(),until=created+30*DAY;
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(payload));
  const fingerprint=btoa(String.fromCharCode(...new Uint8Array(digest)));
  const drop=[];
  const live=async prefix=>[...(await storage.list({prefix})).values()].filter(item=>{
    if(item.until>created)return true;
    discardShare(item,drop);return false;
  });
  const sent=await live(outgoing(sender)),pair=sent.filter(item=>item.to===to);
  if(pair.some(item=>item.kind===kind&&item.title===title&&item.fingerprint===fingerprint))return {ok:true};
  if(sent.length>=32||pair.length>=10||(await live(incoming(to))).length>=32)return {problem:'limit'};
  const item={id:crypto.randomUUID(),sender,from,to,created,until,kind,fingerprint,...(title?{title}:{})};
  const keys=shareKeys(item);
  await commit(storage,{[keys[0]]:item,[keys[1]]:item,[keys[2]]:{payload,until}},[...new Set(drop)],until,keys);
  changed?.(to);
  return {ok:true};
}

async function profile(storage,id,me){
  if(!me)return null;
  const view={name:me.name,friends:[],incoming:[],outgoing:[],blocked:[],invites:[],stats:me.stats};
  for(const {kind,name} of (await storage.list({prefix:edge(id)})).values())view[kind].push(name);
  for(const item of (await storage.list({prefix:invite(id)})).values()){
    if(item.until>Date.now()&&view.friends.includes(item.name))view.invites.push(item.name);
  }
  const count=[...(await storage.list({prefix:incoming(id)})).values()]
    .filter(item=>item.until>Date.now()&&view.friends.includes(item.from)).length;
  if(count)view.inboxCount=count;
  for(const names of [view.friends,view.incoming,view.outgoing,view.blocked,view.invites])names.sort();
  return view;
}

async function room(env,roomCode,op,body){
  const target=env.ROOMS.get(env.ROOMS.idFromName(roomCode));
  const response=await target.fetch(new Request('https://private/'+op,{method:'POST',body:JSON.stringify(body)}));
  return response.status;
}

function discard(item,drop){
  drop.push(invite(item.to,item.from),sent(item.from),expiry(item.until,sent(item.from)));
}
// A late departure from an older lobby must never cancel its replacement.
export async function withdraw(storage,{match,from},changed){
  const item=await storage.get(sent(from));
  if(item&&item.match===match){
    const drop=[];discard(item,drop);
    await commit(storage,{},drop);changed?.(item.to);
  }
}
async function cancelRooms(env,items){
  // The host may already have closed the lobby. Even on an outage, revoking
  // the invitation locally prevents release of the other reserved seat.
  await Promise.allSettled(items.map(item=>room(env,item.code,'cancel',{match:item.match})));
}
async function erase(storage,env,id,me,permanent,changed){
  const drop=[user(id)],rooms=[];
  if(me){
    drop.push(index(me.name));
    await clearShares(storage,id,drop);
    for(const [key,link] of await storage.list({prefix:edge(id)})){
      const peer=key.slice(edge(id).length);
      drop.push(key,link.kind==='blocked'?blocker(peer,id):edge(peer,id));
    }
    for(const key of (await storage.list({prefix:blocker(id)})).keys()){
      drop.push(key,edge(key.slice(blocker(id).length),id));
    }
    const own=await storage.get(sent(id));
    if(own)rooms.push(own);
    for(const item of (await storage.list({prefix:invite(id)})).values())rooms.push(item);
    for(const item of rooms)discard(item,drop);
  }
  if(permanent){
    // Reject a verified request that was already in transit before deletion.
    const until=Date.now()+DAY;
    await commit(storage,{[removed(id)]:until},drop,until,[removed(id)]);
  }else if(me)await commit(storage,{},drop);
  if(me){
    changed?.(id,true);
    for(const peer of new Set(drop.filter(k=>k.startsWith('edge:')).map(k=>k.split(':')[1]))){
      if(peer!==id)changed?.(peer);
    }
  }
  await cancelRooms(env,rooms);
  return {profile:null};
}

async function reserve(env,players){
  for(let i=0;i<3;i++){
    const item={code:code(),match:crypto.randomUUID(),from:players[0].id,to:players[1].id,until:Date.now()+TTL};
    const tokens=[token(),token()];
    const status=await room(env,item.code,'reserve',{tokens,match:item.match,players});
    if(status===200)return {item,tokens};
    if(status!==409)break;
  }
  return null;
}

// Issued by the bound account session only. An upgrade consumes the ticket
// under the same directory lock used for issuing, erasing and expiring it.
async function watch(storage,id,me){
  if(!me)return {profile:null};
  const ticket=token(),key='watch:'+ticket,until=Date.now()+30000;
  await commit(storage,{[key]:{id,until,generation:me.key}},[],until,[key]);
  return {profile:null,ticket};
}
export async function consumeWatch(storage,ticket){
  if(!/^[a-f0-9]{32}$/.test(ticket))return null;
  const key='watch:'+ticket,entry=await storage.get(key);
  if(!entry)return null;
  await commit(storage,{},[key,expiry(entry.until,key)]);
  if(entry.until<=Date.now()||(await storage.get(user(entry.id)))?.key!==entry.generation)return null;
  return entry.id;
}

export async function social(storage,env,{id,action,name,shareId,kind,payload,title,...extra},changed){
  if(!validId(id))return {profile:null,problem:'invalid'};
  let me=await storage.get(user(id));
  if(action==='delete'||action==='erase')return erase(storage,env,id,me,action==='delete',changed);
  if(await storage.get(removed(id))>Date.now())return {profile:null,problem:'unavailable'};
  const reply=async(problem,seat)=>({profile:await profile(storage,id,me),...(problem?{problem}:{}),...(seat?{seat}:{})});
  if(action==='list')return reply();
  if(action==='watch')return watch(storage,id,me);
  if(action==='inbox')return inbox(storage,id,me);
  if(action==='reviewShare'||action==='finishShare')return readShare(storage,id,shareId,action,changed);
  if(!handle(name))return reply('invalid');
  const peer=await storage.get(index(name));
  if(action==='claim'){
    if(me)return reply(peer===id?null:'invalid');
    if(peer)return reply('taken');
    me={key:crypto.randomUUID(),name,stats:stats()};
    await commit(storage,{[user(id)]:me,[index(name)]:id});changed?.(id);
    return reply();
  }
  if(action==='sendShare'){
    if(shareId!==undefined||Object.keys(extra).length||title!==undefined&&!validShareTitle(kind,title))
      return {problem:'invalid'};
    if(!me||!peer||peer===id||!await mutual(storage,{sender:id,to:peer,from:me.name}))return {problem:'missing'};
    return sendShare(storage,id,me.name,peer,kind,payload,title,changed);
  }
  if(!me||peer===id)return reply('invalid');
  const other=peer&&await storage.get(user(peer));
  if(!other)return reply('missing');
  const a=edge(id,peer),b=edge(peer,id);
  const left=(await storage.get(a))?.kind,right=(await storage.get(b))?.kind;
  if(right==='blocked')return reply('missing');
  const list=['request','accept','block'].includes(action)?await profile(storage,id,me):null;
  const link=(mine,theirs)=>commit(storage,{[a]:{kind:mine,name:other.name},[b]:{kind:theirs,name:me.name}});
  const friends=left==='friends'&&right==='friends';
  if(action==='request'){
    if(left||right)return reply('invalid');
    if(list.outgoing.length>=10||list.friends.length>=50||(await profile(storage,peer,other)).incoming.length>=20)return reply('limit');
    await link('outgoing','incoming');
  }else if(action==='accept'){
    if(left!=='incoming'||right!=='outgoing')return reply('invalid');
    if(list.friends.length>=50||(await profile(storage,peer,other)).friends.length>=50)return reply('limit');
    await link('friends','friends');
  }else if(action==='decline'||action==='cancel'){
    if(left!==(action==='cancel'?'outgoing':'incoming'))return reply('invalid');
    await commit(storage,{},[a,b]);
  }else if(action==='unblock'){
    if(left!=='blocked')return reply('invalid');
    await commit(storage,{},[a,blocker(peer,id)]);
  }else if(action==='remove'||action==='block'){
    if(action==='remove'&&!friends)return reply('invalid');
    if(action==='block'&&list.blocked.length>=100)return reply('limit');
    const drop=[a,b],rooms=[];
    await clearShares(storage,id,drop,peer);
    for(const key of [invite(id,peer),invite(peer,id)]){
      const item=await storage.get(key);
      if(item){discard(item,drop);rooms.push(item)}
    }
    const rows=action==='block'?{[a]:{kind:'blocked',name:other.name},[blocker(peer,id)]:true}:{};
    await commit(storage,rows,drop);
    await cancelRooms(env,rooms);
  }else if(action==='invite'){
    if(!friends)return reply('invalid');
    const previous=await storage.get(sent(id));
    const players=[{id,key:me.key,name:me.name},{id:peer,key:other.key,name:other.name}];
    const reservation=await reserve(env,players);
    if(!reservation)return reply('unavailable');
    const {item,tokens}=reservation,drop=[];
    if(previous)discard(previous,drop);
    const key=invite(peer,id);
    await commit(storage,{[sent(id)]:item,[key]:{...item,name:me.name,token:tokens[1]}},drop,item.until,[sent(id),key]);
    changed?.(peer);
    if(previous){
      if(previous.to!==peer)changed?.(previous.to);
      await cancelRooms(env,[previous]);
    }
    return reply(null,{code:item.code,token:tokens[0],op:'resume'});
  }else if(action==='join'||action==='dismiss'){
    if(!friends)return reply('invalid');
    const item=await storage.get(invite(id,peer));
    if(!item)return reply('expired');
    const drop=[];
    discard(item,drop);
    if(action==='dismiss'){
      await commit(storage,{},drop);
      await cancelRooms(env,[item]);
    }else{
      const status=item.until>Date.now()?await room(env,item.code,'check',{match:item.match}):410;
      if(status!==200&&status!==410)return reply('unavailable');
      await commit(storage,{},drop);
      changed?.(id);
      if(status===410)return reply('expired');
      return reply(null,{code:item.code,token:item.token,op:'join'});
    }
  }else return reply('invalid');
  changed?.(id);
  if(!['unblock','dismiss'].includes(action)&&(action!=='block'||right))changed?.(peer);
  return reply();
}

// Only the private game-room outbox calls this. A profile's random generation
// changes on erase/recreate, even if the same account reclaims the same name.
export async function recordResult(storage,{match,round,players,scores,winner,reason},changed){
  if(typeof match!=='string'||!/^[a-f0-9-]{36}$/.test(match)||!Number.isSafeInteger(round)||round<1||
    !Array.isArray(players)||players.length!==2||!players.every(p=>validId(p?.id))||players[0].id===players[1].id||
    !Array.isArray(scores)||scores.length!==2||!scores.every(n=>Number.isInteger(n)&&n>=0&&n<=84)||
    ![-1,0,1].includes(winner)||!['score','left','timeout'].includes(reason))return false;
  if(reason==='score'?(winner!==(scores[0]===scores[1]?-1:scores[0]>scores[1]?0:1)):winner===-1)return false;
  const receipt='result:'+match+':'+round;
  if(await storage.get(receipt))return false;
  const until=Date.now()+7*DAY,rows={[receipt]:until};
  for(const [seat,{id,key}] of players.entries()){
    const player=await storage.get(user(id));
    if(!player||player.key!==key)continue;
    const s=player.stats;
    s[winner===seat?'wins':winner===-1?'draws':'losses']++;
    s.streak=winner===seat?s.streak+1:0;
    s.bestStreak=Math.max(s.bestStreak,s.streak);
    s.points+=scores[seat];
    s.bestScore=Math.max(s.bestScore,scores[seat]);
    rows[user(id)]=player;
  }
  await commit(storage,rows,[],until,[receipt]);
  for(const {id} of players)if(rows[user(id)])changed?.(id);
  return true;
}
