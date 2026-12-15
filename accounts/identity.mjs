import {audioKey} from './preferences.mjs';
// Only the Worker and its private Durable Objects import this module.
export const encode = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)))
  .replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
export const random = () => encode(crypto.getRandomValues(new Uint8Array(32)));
const buffer = value => new TextEncoder().encode(value);
export const digest = async value => encode(await crypto.subtle.digest('SHA-256',buffer(value)));
const minute = 60000;
const day = 24*60*60;
export const lifetime = 7*day; // Legacy same-origin sessions.
export const deviceLifetime = 400*day;
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
// One move, one comparison. The proof cannot be exchanged for a session.
export const moveOwner=async(record,challenge)=>typeof challenge==='string'&&uuid.test(challenge)?
  digest(record.uid+':move:'+record.provider+':'+challenge):null;
const failed = {status:401};
const unavailable = {status:503};

async function api(env,path,method,body,token) {
  const headers={apikey:env.SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'};
  if(token) headers.Authorization='Bearer '+token;
  if(path.startsWith('rest/v1/calculator_settings')) headers.Prefer='return=representation';
  const result=await fetch(env.SUPABASE_URL+'/'+path,{
    method,headers,body:body===undefined?undefined:JSON.stringify(body),
    // This Worker compatibility date supports manual redirects. Never follow
    // a Location header with the project key or a user's authorization.
    redirect:'manual',signal:AbortSignal.timeout(6500),cache:'no-store'
  });
  if(result.status>=300 && result.status<400) return unavailable;
  if(result.status===429) return {status:429};
  if(result.status>=500) return unavailable;
  if(!result.ok) return {status:result.status};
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

// The existing database allowlist has one Bounty key. Store the two independent
// client preferences together there, and still accept legacy list-only rows.
const bountyKey='codex-bounties-v1';
function pack(prefs){
  if(!Object.hasOwn(prefs,audioKey))return prefs;
  const {[audioKey]:audio,...stored}=prefs;
  stored[bountyKey]=JSON.stringify({rules:stored[bountyKey],audio});
  return stored;
}
function unpack(stored){
  if(!stored[bountyKey])return stored;
  try{
    const packed=JSON.parse(stored[bountyKey]);
    if(!packed||typeof packed.audio!=='string')return stored;
    const prefs={...stored,[audioKey]:packed.audio};
    if(packed.rules===undefined)delete prefs[bountyKey];else prefs[bountyKey]=packed.rules;
    return prefs;
  }catch{return stored}
}
const table='rest/v1/calculator_settings?select=revision,preferences';
async function preferences(env,record,op,body) {
  const path=table+'&user_id=eq.'+record.uid;
  if(op==='save' && body.revision!==null && (typeof body.revision!=='string'||!uuid.test(body.revision))) return {status:400};
  const stored=op==='save'?pack(body.prefs):null;
  const r=op==='load'?await api(env,path,'GET',undefined,record.token):
    body.revision===null?await api(env,table,'POST',{preferences:stored},record.token):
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
  // Compare re-authentication with a fresh per-tab challenge. Never send a user ID.
  const owner=op==='load'&&typeof body.challenge==='string'&&uuid.test(body.challenge)?
    await digest(record.uid+':'+body.challenge):undefined;
  const move=owner&&body.moving===true?
    {provider:record.provider,identity:await moveOwner(record,body.moveChallenge??body.challenge)}:undefined;
  return {status:200,prefs:row?unpack(row.preferences):{},revision:row?row.revision:null,binding:record.binding,owner,move};
}

// Only the private game binding receives this stable, purpose-specific digest.
// Never forward a cookie, a provider token, the account UUID or a browser-supplied ID.
const playerId=uid=>digest('portau:v1:'+uid);
async function portau(env,id,action,name){
  try{
    const room=env.PORTAU.getByName('social:v1');
    const response=await room.fetch(new Request('https://private/social',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({id,action,name}),signal:AbortSignal.timeout(5000)
    }));
    if(response.status!==200)return null;
    const data=await response.json();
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
  const record=await store.get('session');
  // A stale tab cannot read or clear a pending account deletion.
  if(record?.portauCleanup)return failed;
  if(!record || record.until<=Date.now()) {await store.deleteAll();return failed}
  // Legacy records predate the second client. They must never establish a root login.
  if(record.client?record.client!==fromPages:fromPages==='root')return failed;
  if(op!=='load' && record.binding!==body.binding) return failed;
  // Migrate an existing seven-day session without making an old login look recent.
  record.signedAt??=record.until-lifetime*1000;
  if(op==='logout') {
    await store.deleteAll();
    await revoke(env,record.token);
    return {status:200};
  }
  if(!(record.expires>Date.now()+minute)) {
    const next=await grant(env,'refresh_token',{refresh_token:record.refresh});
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
  const loading=op==='load'?preferences(env,record,op,body).catch(()=>unavailable):null;
  // Supabase can invalidate a session before its signed access token expires.
  const user=await auth(env,'user',undefined,record.token,'GET');
  if(user.status!==200){
    if([401,403,404].includes(user.status))await store.deleteAll();
    return reject(user);
  }
  if(!verified(user.value,record.provider) || user.value.id!==record.uid){
    await store.deleteAll();return failed;
  }
  if(op==='portau'){
    if(fromPages!=='root')return failed;
    const social=await portau(env,await playerId(record.uid),body.action,body.name);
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
  return result;
}
