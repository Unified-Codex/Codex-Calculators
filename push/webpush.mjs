// RFC 8291 / 8188 and RFC 8292. No endpoints or private key material leave this module
// except for the single encrypted POST to a validated browser push service.
const subtle=crypto.subtle, utf=s=>new TextEncoder().encode(s);
export const encode=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
export const decode=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
const join=(...bytes)=>new Uint8Array(bytes.flatMap(b=>[...b]));
const curve={name:'ECDSA',namedCurve:'P-256'},dh={...curve,name:'ECDH'};
export async function identity(){
  const pair=await subtle.generateKey(curve,true,['sign','verify']);
  return {publicKey:encode(await subtle.exportKey('raw',pair.publicKey)),secret:await subtle.exportKey('jwk',pair.privateKey)};
}
export async function hash(s){return encode(await subtle.digest('SHA-256',utf(s)))}
export function destination(endpoint){
  if(typeof endpoint!=='string'||endpoint.length>2048||!/^https:\/\/[a-z0-9.-]+\/[A-Za-z0-9_:./~=%?&+-]{12,}$/.test(endpoint))throw Error('endpoint');
  const url=new URL(endpoint);
  if(url.href!==endpoint||url.username||url.password||url.port||url.hash)throw Error('url');
  const {hostname:h,pathname:p}=url;
  if(h==='fcm.googleapis.com'&&/^\/(fcm\/send|wp)\//.test(p)||
     /^(?:[a-z0-9-]+\.)*push\.apple\.com$/.test(h)&&p.length>=13||
     h==='updates.push.services.mozilla.com'&&p.startsWith('/wpush/')||
     h.endsWith('.notify.windows.com')&&p.startsWith('/w/'))return url.origin;
  throw Error('provider');
}
export async function validate({endpoint,keys}){
  destination(endpoint);
  if(!/^[\w-]{22}$/.test(keys?.auth)||!/^B[\w-]{86}$/.test(keys?.p256dh))throw Error('keys');
  await subtle.importKey('raw',decode(keys.p256dh),dh,false,[]);
  return {endpoint,keys:{auth:keys.auth,p256dh:keys.p256dh}};
}
async function derive(raw,salt,info,bits){
  const base=await subtle.importKey('raw',raw,'HKDF',false,['deriveBits']);
  return new Uint8Array(await subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt,info},base,bits));
}
async function encrypt(keys,data){
  const ua=decode(keys.p256dh),auth=decode(keys.auth);
  const peer=await subtle.importKey('raw',ua,dh,false,[]);
  const ephemeral=await subtle.generateKey(dh,true,['deriveBits']);
  const pub=new Uint8Array(await subtle.exportKey('raw',ephemeral.publicKey));
  const shared=await subtle.deriveBits({name:'ECDH',public:peer},ephemeral.privateKey,256);
  const ikm=await derive(shared,auth,join(utf('WebPush: info\0'),ua,pub),256);
  const salt=crypto.getRandomValues(new Uint8Array(16));
  const [key,iv]=await Promise.all([derive(ikm,salt,utf('Content-Encoding: aes128gcm\0'),128),
    derive(ikm,salt,utf('Content-Encoding: nonce\0'),96)]);
  const aes=await subtle.importKey('raw',key,'AES-GCM',false,['encrypt']);
  const plain=utf(JSON.stringify(data));
  if(plain.length>3800)throw Error('size');
  const body=await subtle.encrypt({name:'AES-GCM',iv},aes,join(plain,[2]));
  return join(salt,[0,0,16,0,65],pub,new Uint8Array(body));
}
const signed=new Map(),signing=new Map();
async function authorization(aud,identity,cache){
  const id=aud+' '+identity.publicKey;
  if(!signing.has(id)){
    const job=(async()=>{
      const now=Math.floor(Date.now()/1000),cached=cache?await cache.get(aud):signed.get(id);
      // Apple asks senders to reuse a JWT for at least an hour. A longer
      // expiry leaves clock-skew room without forcing a refresh at 55 minutes.
      if(cached?.publicKey===identity.publicKey&&Number.isSafeInteger(cached.issued)&&
         cached.issued<=now&&now-cached.issued<3600&&cached.exp>now+300&&
         typeof cached.header==='string'&&cached.header.length<2048&&
         cached.header.startsWith('vapid t=')&&cached.header.endsWith(', k='+identity.publicKey))return cached.header;
      const claims={aud,exp:now+12*3600,sub:'https://unified-codex.github.io/Codex-Calculators/'};
      const message=encode(utf('{"typ":"JWT","alg":"ES256"}'))+'.'+encode(utf(JSON.stringify(claims)));
      const key=await subtle.importKey('jwk',identity.secret,curve,false,['sign']);
      const signature=await subtle.sign({name:'ECDSA',hash:'SHA-256'},key,utf(message));
      const header='vapid t='+message+'.'+encode(signature)+', k='+identity.publicKey;
      const entry={publicKey:identity.publicKey,issued:now,exp:claims.exp,header};
      // The Durable Object supplies a private persistent cache. The default
      // cache keeps standalone callers compatible; neither is a device record.
      if(cache)await cache.put(aud,entry);
      else{
        for(const [name,value] of signed)
          if(!Number.isSafeInteger(value.issued)||now-value.issued>=3600)signed.delete(name);
        // Never evict a young JWT and mint a replacement within Apple's hour.
        // Refuse admission before fetching the provider when every slot is young.
        if(!signed.has(id)&&signed.size>=20)throw Error('Authorization cache full');
        signed.set(id,entry);
      }
      return header;
    })().finally(()=>signing.delete(id));
    signing.set(id,job);
  }
  return signing.get(id);
}
const reasons={
  BadTtl:'payload',BadUrgency:'payload',BadWebPushRequest:'payload',BadWebPushTopic:'payload',
  VapidPkHashMismatch:'vapid',BadAuthorizationHeader:'vapid',BadJwtToken:'vapid',BadVapidPublicKey:'vapid',
  BadPath:'provider',MethodNotAllowed:'payload',PayloadTooLarge:'payload',TooManyRequests:'limit',
  IdleTimeout:'unavailable',InternalServerError:'unavailable',ServiceUnavailable:'unavailable',Shutdown:'unavailable'
};
// These reasons describe our own send boundary, not a provider response body.
const senderReasons=new Set(['SenderPrepare','ProviderTransport']);
async function providerReason(res){
  const reader=res.body?.getReader();
  if(!reader)return;
  let text='',size=0;
  const decoder=new TextDecoder('utf-8',{fatal:true});
  try{
    for(;;){
      const {value,done}=await reader.read();
      if(done)break;
      size+=value.byteLength;
      if(size>1024)return;
      text+=decoder.decode(value,{stream:true});
    }
    const reason=JSON.parse(text+decoder.decode())?.reason;
    if(typeof reason==='string'&&Object.hasOwn(reasons,reason))return reason;
  }catch{}
  finally{await reader.cancel().catch(()=>{})}
}
export function failure(status,reason){
  if(status===0)return {code:'unavailable',...(senderReasons.has(reason)?{reason}:{})};
  const known=typeof reason==='string'&&Object.hasOwn(reasons,reason);
  const code=status===404||status===410?'subscription':status===429?'limit':
    known?reasons[reason]:status===401||status===403?'vapid':status===413?'payload':
    !status||status>=500?'unavailable':'provider';
  return {code,...(known?{reason}:{})};
}
export async function deliver(identity,sub,message,{cache,details=false}={}){
  let reason='SenderPrepare';
  try{
    const aud=destination(sub.endpoint);
    const [body,auth]=await Promise.all([encrypt(sub.keys,message),authorization(aud,identity,cache)]);
    const ttl=Math.min(300,Math.floor((message.end-Date.now())/1000));
    // No provider was contacted. Never count this as a successful response.
    if(ttl<=0)return details?{status:0,expired:true}:204;
    // This Worker's compatibility date supports manual, not error. Never
    // follow a redirect with the VAPID header or encrypted subscription data.
    const options={method:'POST',redirect:'manual',signal:AbortSignal.timeout(6000),
      headers:{Authorization:auth,'Content-Type':'application/octet-stream','Content-Encoding':'aes128gcm',
        TTL:String(ttl),Urgency:'high',Topic:message.tag.slice(-32)},body};
    reason='ProviderTransport';
    const res=await fetch(sub.endpoint,options);
    if(res.status>=300&&res.status<400){
      await res.body?.cancel().catch(()=>{});
      return details?{status:res.status,code:'provider'}:res.status;
    }
    let result={status:res.status};
    if(details&&!(res.status>=200&&res.status<300))result={...result,...failure(res.status,await providerReason(res))};
    else await res.body?.cancel().catch(()=>{});
    return details?result:res.status;
  }catch(error){
    if(!details)throw error;
    return {status:0,...failure(0,reason)};
  }
}
