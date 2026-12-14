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
const signed=new Map();
async function authorization(aud,identity){
  const now=Math.floor(Date.now()/1000),cached=signed.get(aud);
  if(cached?.publicKey===identity.publicKey&&cached.exp>now+300)return cached.header;
  const claims={aud,exp:now+3600,sub:'https://unified-codex.github.io/Codex-Calculators/'};
  const message=encode(utf('{"typ":"JWT","alg":"ES256"}'))+'.'+encode(utf(JSON.stringify(claims)));
  const key=await subtle.importKey('jwk',identity.secret,curve,false,['sign']);
  const signature=await subtle.sign({name:'ECDSA',hash:'SHA-256'},key,utf(message));
  const header='vapid t='+message+'.'+encode(signature)+', k='+identity.publicKey;
  if(signed.size>=20)signed.clear();
  signed.set(aud,{publicKey:identity.publicKey,exp:claims.exp,header});
  return header;
}
export async function deliver(identity,sub,message){
  const aud=destination(sub.endpoint);
  const [body,auth]=await Promise.all([encrypt(sub.keys,message),authorization(aud,identity)]);
  const ttl=Math.min(300,Math.floor((message.end-Date.now())/1000));
  if(ttl<=0)return 204;
  const res=await fetch(sub.endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(6000),
    headers:{Authorization:auth,'Content-Type':'application/octet-stream','Content-Encoding':'aes128gcm',
      TTL:String(ttl),Urgency:'high',Topic:message.tag.slice(-32)},body});
  await res.body?.cancel().catch(()=>{});
  return res.status;
}
