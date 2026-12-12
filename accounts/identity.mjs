// Only the Worker and its private Durable Objects import this module.
export const encode = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)))
  .replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
export const random = () => encode(crypto.getRandomValues(new Uint8Array(32)));
const buffer = value => new TextEncoder().encode(value);
export const digest = async value => encode(await crypto.subtle.digest('SHA-256',buffer(value)));
const minute = 60000;
export const lifetime = 7*24*60*60;
export const aliasPattern = /^[a-z0-9_]{3,24}$/;
export const emailPattern = /^[^\s@]{1,64}@[^\s@]{1,180}\.[^\s@]{2,40}$/;
const passwordOK = password => typeof password==='string' && password.length>=12 && buffer(password).length<=72;
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
const failed = {status:401};
const unavailable = {status:503};

async function api(env,path,method,body,token) {
  const headers={apikey:env.SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'};
  if(token) headers.Authorization='Bearer '+token;
  if(path.startsWith('rest/')) headers.Prefer='return=representation';
  const result=await fetch(env.SUPABASE_URL+'/'+path,{
    method,headers,body:body===undefined?undefined:JSON.stringify(body),
    redirect:'error',signal:AbortSignal.timeout(6500),cache:'no-store'
  });
  if(result.status===429) return {status:429};
  if(result.status>=500) return unavailable;
  if(!result.ok) return {status:result.status};
  return {status:200,value:result.status===204?null:await result.json()};
}
const auth=(env,path,body,token,method='POST')=>api(env,'auth/v1/'+path,method,body,token);
const grant=(env,type,body)=>auth(env,'token?grant_type='+type,body);
const reject = result => [429,503].includes(result.status)?{status:result.status}:failed;

// One private, atomic two-way directory. Only opt-in username logins have an entry.
// Bind the encrypted address to the exact alias and subject. Never tell clients
// which email went with an alias, even on successful sign-in.
async function address(env,alias,uid,value) {
  const key=await crypto.subtle.importKey('raw',Uint8Array.from(atob(env.ALIAS_KEY),c=>c.charCodeAt(0)),
    'AES-GCM',false,['encrypt','decrypt']);
  const iv=typeof value==='string'?crypto.getRandomValues(new Uint8Array(12)):value.iv;
  const options={name:'AES-GCM',iv,additionalData:buffer(alias+'|'+uid)};
  if(typeof value==='string') return {iv,data:await crypto.subtle.encrypt(options,key,buffer(value))};
  return new TextDecoder().decode(await crypto.subtle.decrypt(options,key,value.data));
}
export async function directory(store,env,{action,alias,uid,email}) {
  const owner='owner:'+uid, name='alias:'+alias;
  if(action==='invalidate') {
    await store.put('revoked:'+uid,Date.now());
    return;
  }
  if(action==='since') return (await store.get('revoked:'+uid))||0;
  if(action==='lookup') {
    const entry=await store.get(name);
    if(!entry) return null;
    return {uid:entry.uid,email:await address(env,alias,entry.uid,entry.cipher)};
  }
  const previous=await store.get(owner);
  if(action==='read') return previous||'';
  if(action!=='change' || !uuid.test(uid) || (alias!=='' && !aliasPattern.test(alias))) return {status:400};
  const entry=await store.get(name);
  if(entry && entry.uid!==uid) return {status:409};
  const cipher=alias?await address(env,alias,uid,email):null;
  await store.transaction(async tx=>{
    if(previous) await tx.delete('alias:'+previous);
    if(!alias) await tx.delete(owner);
    else await tx.put({[owner]:alias,[name]:{uid,cipher}});
  });
  return {status:200};
}
const names=(env,input)=>env.VAULT.getByName('directory').names(input);
const revoke=async (env,token)=>{
  try { await auth(env,'logout?scope=local',undefined,token); } catch { /* Local session already destroyed. */ }
};
export async function login(env,op,body) {
  const started=Date.now();
  const id=typeof body.id==='string'?body.id.trim().toLowerCase():'';
  const email=emailPattern.test(id) && id.length<=254;
  const otp=typeof body.otp==='string' && /^\d{6,10}$/.test(body.otp);
  if(op==='signup'||op==='forgot') {
    if(!email || (op==='signup' && !passwordOK(body.password))) return {status:400};
    const r=await auth(env,op==='signup'?'signup':'recover',op==='signup'?{email:id,password:body.password}:{email:id});
    // A misconfigured project with email confirmation off must never sign in here.
    if(r.value?.access_token) {await revoke(env,r.value.access_token);return unavailable}
    return r.status>=429?{status:r.status}:{status:202};
  }
  if(op==='reset') {
    if(!email || !otp || !passwordOK(body.password)) return {status:400};
    const r=await auth(env,'verify',{email:id,token:body.otp,type:'recovery'});
    if(!r.value?.access_token || !uuid.test(r.value.user?.id)) return reject(r);
    const token=r.value.access_token;
    try {
      const updated=await auth(env,'user',{password:body.password},token,'PUT');
      if(updated.status!==200) return reject(updated);
      // Also invalidate other Worker sessions immediately, including their
      // still-unexpired access tokens, even if remote sign-out is interrupted.
      await names(env,{action:'invalidate',uid:r.value.user.id});
      const result=await auth(env,'logout?scope=global',undefined,token);
      return {status:result.status===200?200:503};
    } finally {await revoke(env,token)}
  }
  let response,expected;
  if(op==='callback') {
    response=await grant(env,'pkce',{auth_code:body.code,code_verifier:body.verifier});
  } else if(op==='verify' && email && otp) {
    response=await auth(env,'verify',{email:id,token:body.otp,type:'email'});
  } else if(op==='login' && passwordOK(body.password) && (email || aliasPattern.test(id))) {
    const match=email?null:await names(env,{action:'lookup',alias:id});
    expected=match?.uid;
    if(!email && !match) return failed;
    response=await grant(env,'password',{email:match?.email||id,password:body.password});
  } else return failed;
  const tokens=response.value;
  if(!tokens?.access_token || !tokens.refresh_token) return reject(response);
  const {value:user}=await auth(env,'user',undefined,tokens.access_token,'GET');
  if(!user?.email_confirmed_at || !uuid.test(user.id) || !user.email || user.is_anonymous ||
     (expected && expected!==user.id)) {
    await revoke(env,tokens.access_token);
    return failed;
  }
  return {status:200,record:{uid:user.id,started,binding:random(),until:Date.now()+lifetime*1000,
    token:tokens.access_token,refresh:tokens.refresh_token,expires:Date.now()+tokens.expires_in*1000}};
}

const table='rest/v1/calculator_settings?select=revision,preferences';
async function preferences(env,record,op,body) {
  const path=table+'&user_id=eq.'+record.uid;
  if(op==='save' && body.revision!==null && !uuid.test(body.revision)) return {status:400};
  const r=op==='load'?await api(env,path,'GET',undefined,record.token):
    body.revision===null?await api(env,table,'POST',{preferences:body.prefs},record.token):
    await api(env,path+'&revision=eq.'+body.revision,'PATCH',
      {preferences:body.prefs,revision:crypto.randomUUID()},record.token);
  if(r.status===409 || (r.status===200 && op==='save' && !r.value.length)) return {status:409};
  if(r.status!==200) return [401,403].includes(r.status)?failed:unavailable;
  const row=r.value[0];
  return {status:200,prefs:row?.preferences||{},revision:row?.revision||null,binding:record.binding};
}

// Called serially per opaque session to avoid a refresh-token race.
export async function session(store,env,op,body) {
  const record=await store.get('session');
  if(!record || record.until<=Date.now()) {await store.deleteAll();return failed}
  if(op!=='load' && record.binding!==body.binding) return failed;
  if(op==='logout') {
    await store.deleteAll();
    await revoke(env,record.token);
    return {status:200};
  }
  if(!(record.started>await names(env,{action:'since',uid:record.uid}))) {
    await store.deleteAll();return failed;
  }
  if(!(record.expires>Date.now()+minute)) {
    const next=await grant(env,'refresh_token',{refresh_token:record.refresh});
    if(!next.value?.access_token || next.value.user?.id!==record.uid) {
      if([400,401,403].includes(next.status)) await store.deleteAll();
      return reject(next);
    }
    record.token=next.value.access_token;
    record.refresh=next.value.refresh_token;
    record.expires=Date.now()+next.value.expires_in*1000;
    await store.put('session',record);
  }
  // Supabase can invalidate a session before its signed access token expires.
  const user=await auth(env,'user',undefined,record.token,'GET');
  if(!user.value?.email_confirmed_at || user.value.id!==record.uid) return reject(user);
  if(op==='alias') {
    return names(env,{action:'change',uid:record.uid,alias:body.alias,email:user.value.email});
  }
  const data=await preferences(env,record,op,body);
  if(op==='load' && data.status===200) data.alias=await names(env,{action:'read',uid:record.uid});
  return data;
}
