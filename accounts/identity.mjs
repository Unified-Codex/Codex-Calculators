import {audioKey,purchaseKey,honorsKey,fissureKey,groupKey} from './preferences.mjs';
// Only the Worker and its private Durable Objects import this module.
export const encode = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)))
  .replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
export const random = () => encode(crypto.getRandomValues(new Uint8Array(32)));
const buffer = value => new TextEncoder().encode(value);
export const digest = async value => encode(await crypto.subtle.digest('SHA-256',buffer(value)));
const minute = 60000;
// A slow read can finish inside the last minute. Arm the next foreground
// action even then. Zero is reserved for an absent or disabled client hint.
const renewAfter=record=>Math.max(1,Math.ceil(record.expires-Date.now()-minute));
const day = 24*60*60;
export const lifetime = 7*day; // Legacy same-origin sessions.
export const deviceLifetime = 400*day;
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
// One move, one comparison. The proof cannot be exchanged for a session.
export const moveOwner=async(record,challenge)=>typeof challenge==='string'&&uuid.test(challenge)?
  digest(record.uid+':move:'+record.provider+':'+challenge):null;
const failed = {status:401};
const unavailable = {status:503};

async function api(env,path,method,body,token,stop) {
  const headers={apikey:env.SUPABASE_PUBLISHABLE_KEY};
  if(token) headers.Authorization='Bearer '+token;
  if(method!=='GET'){
    headers['Content-Type']='application/json';
    if(path.startsWith('rest/v1/calculator_settings')) headers.Prefer='return=representation';
  }
  const timeout=AbortSignal.timeout(6500);
  const result=await fetch(env.SUPABASE_URL+'/'+path,{
    method,headers,body:body===undefined?undefined:JSON.stringify(body),
    // This Worker compatibility date supports manual redirects. Never follow
    // a Location header with the project key or a user's authorization.
    redirect:'manual',signal:stop?AbortSignal.any([timeout,stop]):timeout,cache:'no-store'
  });
  if(!result.ok){
    // Do not buffer or forward provider errors, even on manual redirects.
    result.body?.cancel().catch(()=>{});
    if(result.status>=300&&result.status<400||result.status>=500)return unavailable;
    return {status:result.status};
  }
  return {status:200,value:result.status===204?null:await result.json()};
}
const auth=(env,path,body,token,method='POST')=>api(env,'auth/v1/'+path,method,body,token);
const grant=(env,type,body)=>auth(env,'token?grant_type='+type,body);
const reject = result => [429,503].includes(result.status)?{status:result.status}:failed;

const revoke=async (env,token)=>{
  try { await auth(env,'logout?scope=local',undefined,token); } catch { /* Local session already destroyed. */ }
};
// Use only identities returned by Supabase Auth, never user-editable metadata.
function verified(user,provider) {
  return user?.email_confirmed_at && uuid.test(user.id) && !user.is_anonymous &&
    ['google','discord'].includes(provider) && user.identities?.some(i=>i.provider===provider);
}
export async function exchange(env,code,{provider,verifier}) {
  const response=await grant(env,'pkce',{auth_code:code,code_verifier:verifier});
  const tokens=response.value;
  if(!tokens?.access_token || !tokens.refresh_token || !(tokens.expires_in>0)) return reject(response);
  const {value:user}=await auth(env,'user',undefined,tokens.access_token,'GET');
  if(!verified(user,provider) || user.id!==tokens.user?.id) {
    await revoke(env,tokens.access_token);
    return failed;
  }
  const signedAt=Date.now();
  return {status:200,record:{uid:user.id,provider,binding:random(),signedAt,until:signedAt+lifetime*1000,
    token:tokens.access_token,refresh:tokens.refresh_token,expires:Date.now()+tokens.expires_in*1000}};
}

export async function totalAccounts(env) {
  const {value}=await api(env,'rest/v1/rpc/total_accounts_created','POST',{});
  return Number.isSafeInteger(value)&&value>=0?value:null;
}

// Reuse the existing database slots without coupling edits to the same tool.
// Preserve legacy rows and exact client strings for revision comparisons.
const pairs=[
  ['codex-bounties-v1',audioKey,'rules','audio'],
  [fissureKey,groupKey,'tracker','favoriteGroups'],
  [purchaseKey,honorsKey,'purchase','honors']
];
function pack(prefs){
  const stored={...prefs};
  for(const [key,extra,base,field] of pairs)if(Object.hasOwn(prefs,extra)){
    const pair={[base]:prefs[key],[field]:prefs[extra]};
    // Preserve the two legacy encodings. A native JSONB object for groups
    // avoids escaping large, already serialized lists a second time.
    stored[key]=extra===groupKey?pair:JSON.stringify(pair);
    delete stored[extra];
  }
  return stored;
}
function unpack(stored){
  const prefs={...stored};
  for(const [key,extra,base,field] of pairs)if(stored[key]){
    let packed;
    if(extra===groupKey){
      // A plain string is a legacy fissure tracker. Leave malformed
      // envelopes untouched so the account validator rejects the row.
      packed=stored[key];
      if(typeof packed!=='object'||Array.isArray(packed)||
        Object.keys(packed).some(k=>![base,field].includes(k)||typeof packed[k]!=='string'))continue;
    }else try{packed=JSON.parse(stored[key])}catch{continue}
    if(typeof packed?.[field]!=='string')continue;
    prefs[extra]=packed[field];
    if(packed[base]===undefined)delete prefs[key];else prefs[key]=packed[base];
  }
  return prefs;
}
const table='rest/v1/calculator_settings?select=revision,preferences';
async function preferences(env,record,op,body,stop) {
  const path=table+'&user_id=eq.'+record.uid;
  if(op==='save' && body.revision!==null && (typeof body.revision!=='string'||!uuid.test(body.revision))) return {status:400};
  const stored=op==='save'?pack(body.prefs):null;
  // Derive this tab's proof during the authenticated read. It is still
  // specific to the challenge and never returned before live verification.
  let r,owner;
  if(op==='load'){
    const prove=typeof body.challenge==='string'&&uuid.test(body.challenge);
    [r,owner]=await Promise.all([
      api(env,path,'GET',undefined,record.token,stop),
      prove?digest(record.uid+':'+body.challenge):undefined
    ]);
  }else r=body.revision===null?await api(env,table,'POST',{preferences:stored},record.token):
    await api(env,path+'&revision=eq.'+body.revision,'PATCH',
      {preferences:stored,revision:crypto.randomUUID()},record.token);
  if(r.status===409)return {status:409};
  if(r.status!==200) return [401,403].includes(r.status)?failed:unavailable;
  // PostgREST returns an array of at most one row. Only an empty array
  // means a new account. A damaged existing row must never become defaults.
  if(!Array.isArray(r.value)||r.value.length>1)return unavailable;
  if(op==='save'&&!r.value.length)return {status:409};
  const row=r.value[0];
  if(r.value.length&&(!row||typeof row.revision!=='string'||!uuid.test(row.revision)||
    !row.preferences||typeof row.preferences!=='object'||Array.isArray(row.preferences)))return unavailable;
  const move=owner&&body.moving===true?
    {provider:record.provider,identity:await moveOwner(record,body.moveChallenge??body.challenge)}:undefined;
  return {status:200,prefs:row?unpack(row.preferences):{},revision:row?row.revision:null,binding:record.binding,owner,move};
}

// Only the private game binding receives this stable, purpose-specific digest.
// Never forward a cookie, a provider token, the account UUID or a browser-supplied ID.
const playerId=uid=>digest('portau:v1:'+uid);
async function portau(env,id,action,name,body={}){
  try{
    const room=env.PORTAU.getByName('social:v1');
    // A public transfer UUID can never replace the authenticated player ID.
    const command={id,action,name};
    if(action==='sendShare'){
      command.kind=body.kind;command.payload=body.payload;
      if(body.title!==undefined)command.title=body.title;
    }
    if(action==='reviewShare'||action==='finishShare')command.shareId=body.id;
    const response=await room.fetch(new Request('https://private/social',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(command),signal:AbortSignal.timeout(5000)
    }));
    if(response.status!==200)return null;
    const data=await response.json();
    if(['inbox','sendShare','reviewShare','finishShare'].includes(action)){
      if(['invalid','missing','limit','unavailable'].includes(data?.problem))return {problem:data.problem};
      const summary=({id,from,kind,created,title})=>({id,from,kind,created,...(title?{title}:{})});
      if(action==='inbox'&&Array.isArray(data?.inbox)&&data.inbox.length<=32)return {inbox:data.inbox.map(summary)};
      if(action==='reviewShare'&&data?.share?.id===body.id&&typeof data.share.payload==='string')
        return {share:{...summary(data.share),payload:data.share.payload}};
      if((action==='sendShare'||action==='finishShare')&&data?.ok===true)return {ok:true};
      return null;
    }
    if(data&&typeof data==='object'&&!Array.isArray(data)&&
       (Object.hasOwn(data,'profile')||typeof data.problem==='string'))return data;
  }catch{}
  return null;
}

// A deleted account's vault retains only its cleanup address until the game
// service confirms deletion. Arm the next attempt before crossing services.
export async function cleanPortau(store,env,portauCleanup,attempt=0){
  const delay=Math.min(60*minute,minute*2**attempt);
  await Promise.all([
    store.put('session',{portauCleanup,attempt:Math.min(6,attempt+1)}),
    store.setAlarm(Date.now()+delay)
  ]);
  const data=await portau(env,portauCleanup,'delete');
  if(data&&data.profile===null&&!data.problem){
    await store.deleteAll();
    await store.deleteAlarm();
  }
}

// Called serially per opaque session to avoid a refresh-token race.
export async function session(store,env,op,body,fromPages=false) {
  const entered=performance.now();
  const record=await store.get('session');
  // A stale tab cannot read or clear a pending account deletion.
  if(record?.portauCleanup)return failed;
  if(!record || record.until<=Date.now()) {await store.deleteAll();return failed}
  // Legacy records predate the second client. They must never establish a root login.
  if(record.client?record.client!==fromPages:fromPages==='root')return failed;
  if(op!=='load' && record.binding!==body.binding) return failed;
  if(op==='renew'&&fromPages!=='root')return failed;
  // Migrate an existing seven-day session without making an old login look recent.
  record.signedAt??=record.until-lifetime*1000;
  if(op==='logout') {
    await store.deleteAll();
    await revoke(env,record.token);
    return {status:200};
  }
  // Per-request elapsed I/O only. Never store timings in the session or prefs.
  const timing=op==='load'?{refresh:0}:null;
  if(!(record.expires>Date.now()+minute)) {
    const start=performance.now();
    const next=await grant(env,'refresh_token',{refresh_token:record.refresh});
    if(timing)timing.refresh=Math.round(performance.now()-start);
    if(!next.value?.access_token || !next.value.refresh_token || !(next.value.expires_in>0) || next.value.user?.id!==record.uid) {
      if([400,401,403].includes(next.status)) await store.deleteAll();
      return reject(next);
    }
    record.token=next.value.access_token;
    record.refresh=next.value.refresh_token;
    record.expires=Date.now()+next.value.expires_in*1000;
    await store.put('session',record);
  }
  // Overlap the two read-only requests on launch, after any token refresh.
  // Never return these preferences until Auth verifies the current identity;
  // saves and deletion must still wait for verification before touching data.
  // Handle a speculative read failure even when Auth rejects first.
  const start=performance.now();
  const read=timing?new AbortController():null;
  const loading=read?preferences(env,record,op,body,read.signal).then(result=>{
    timing.settings=Math.round(performance.now()-start);
    return result;
  },()=>unavailable):null;
  // Supabase can invalidate a session before its signed access token expires.
  let accepted=false;
  try {
    const user=await auth(env,'user',undefined,record.token,'GET');
    if(timing)timing.identity=Math.round(performance.now()-start);
    if(user.status!==200){
      if([401,403,404].includes(user.status))await store.deleteAll();
      return reject(user);
    }
    if(!verified(user.value,record.provider) || user.value.id!==record.uid){
      await store.deleteAll();return failed;
    }
    accepted=true;
  } finally {
    // An invalid or unreachable identity service makes a pending read
    // unusable. Release its connection on every rejection or exception.
    if(!accepted)read?.abort();
  }
  // A visible tab can get the last-minute grant out of the next navigation's
  // way. Recheck the deadline inside this vault's serial gate on every call.
  // This operation never reads settings, extends the login or resets signedAt.
  if(op==='renew')return {status:200,renewAfter:renewAfter(record)};
  if(op==='portau'){
    if(fromPages!=='root')return failed;
    const social=await portau(env,await playerId(record.uid),body.action,body.name,body);
    if(!social&&['inbox','sendShare','reviewShare','finishShare'].includes(body.action))
      return {status:200,social:{problem:'unavailable'}};
    return social?{status:200,social}:unavailable;
  }
  if(op==='delete') {
    if(body.confirmation!=='DELETE')return {status:400};
    if(!Number.isFinite(record.signedAt)||Date.now()>=record.signedAt+10*minute)return {status:412};
    const id=await playerId(record.uid);
    const r=await api(env,'rest/v1/rpc/delete_my_calculator_account','POST',{confirmation:body.confirmation},record.token);
    if(r.value===false)return {status:412};
    if(r.value!==true)return r.status===401?failed:unavailable;
    await cleanPortau(store,env,id);
    return {status:200};
  }
  const result=await (loading||preferences(env,record,op,body));
  // Renew only on an authenticated load or save, at most once per day.
  const until=Date.now()+deviceLifetime*1000;
  if(fromPages&&result.status===200&&until-record.until>=day*1000){
    record.until=until;
    await store.setAlarm(until);
    await store.put('session',record);
    result.renew=true;
  }
  if(result.status===200){
    if(fromPages==='root')result.renewAfter=renewAfter(record);
    if(timing)result.timing={...timing,service:Math.round(performance.now()-entered)};
  }
  return result;
}
