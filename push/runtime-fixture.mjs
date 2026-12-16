// Bound as globalOutbound by runtime-test.capnp. Native fetch reaches this
// in-process service; its own outbound network is denied. No live endpoints,
// private subscriptions, signing keys or response contents are logged.
let mode='direct',alarmFeed;
const alarmURLs={teshin:null,arbitrations:'https://browse.wf/arbys.txt',fissures:'https://api.warframestat.us/pc/fissures',
  world:'https://api.warframestat.us/pc/syndicateMissions'};
const counters=()=>({pushes:0,verified:0,primary:0,backup:0,redirectTargets:0,unknown:0,feedReads:0,decrypted:0,messages:[]});
let stats=counters();
const assert=(value,message)=>{if(!value)throw Error(message)};
const decode=value=>Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
const encode=value=>btoa(String.fromCharCode(...new Uint8Array(value))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const utf=value=>new TextEncoder().encode(value),join=(...bytes)=>new Uint8Array(bytes.flatMap(value=>[...value]));
const target=Date.UTC(2026,11,14,12);
let receiver;
async function derive(raw,salt,info,bits){
  const key=await crypto.subtle.importKey('raw',raw,'HKDF',false,['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt,info},key,bits));
}
async function decrypt(body){
  assert(receiver,'disposable receiver must be initialized');
  const salt=body.slice(0,16),ephemeral=body.slice(21,86);
  const peer=await crypto.subtle.importKey('raw',ephemeral,{name:'ECDH',namedCurve:'P-256'},false,[]);
  const shared=await crypto.subtle.deriveBits({name:'ECDH',public:peer},receiver.key.privateKey,256);
  const ikm=await derive(shared,receiver.auth,join(utf('WebPush: info\0'),receiver.publicKey,ephemeral),256);
  const [raw,iv]=await Promise.all([derive(ikm,salt,utf('Content-Encoding: aes128gcm\0'),128),
    derive(ikm,salt,utf('Content-Encoding: nonce\0'),96)]);
  const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']);
  const plain=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv},key,body.slice(86)));
  assert(plain.at(-1)===2,'native final-record delimiter');
  return JSON.parse(new TextDecoder().decode(plain.slice(0,-1)));
}
const redirect=status=>new Response('{"reason":"BadJwtToken"}',{status,
  headers:{Location:'https://redirect-target.invalid/never-follow','Content-Type':'application/json'}});
// A sparse rotation now asks for a second opinion. Keep the direct-feed
// fixture healthy, with exactly one mission matching the test subscriber.
const rotation=first=>[first,...['Ukko','Ani','Mot'].map(node=>({...first,id:node,node:node+' (Void)'}))];
const fissures=()=>rotation({id:'native-runtime-fissure',node:'Hepit (Void)',tier:'Lith',missionType:'Capture',
  isStorm:false,isHard:false,activation:new Date(Date.now()-1000).toISOString(),
  expiry:new Date(Date.now()+600000).toISOString()});

export default {async fetch(request){
  const url=new URL(request.url);
  if(url.hostname==='fixture.internal'){
    if(url.pathname==='/alarms'&&request.method==='POST'){
      alarmFeed=(await request.json()).feed;assert(Object.hasOwn(alarmURLs,alarmFeed),'known alarm fixture feed');
      mode='alarms';stats=counters();
      const key=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
      receiver={key,auth:crypto.getRandomValues(new Uint8Array(16)),
        publicKey:new Uint8Array(await crypto.subtle.exportKey('raw',key.publicKey))};
      return Response.json({auth:encode(receiver.auth),p256dh:encode(receiver.publicKey)});
    }
    if(url.pathname==='/control'){
      mode=(await request.json()).mode;stats=counters();return new Response(null,{status:204});
    }
    if(url.pathname==='/report')return Response.json(stats);
  }
  if(url.hostname==='redirect-target.invalid'){
    stats.redirectTargets++;return new Response('redirect blocked',{status:403});
  }
  const provider=url.hostname==='web.push.apple.com'&&url.pathname.startsWith('/disposable-runtime-')||
    url.hostname==='fcm.googleapis.com'&&url.pathname.startsWith('/fcm/send/disposable-runtime-');
  if(provider){
    stats.pushes++;
    assert(request.method==='POST','provider fixture requires POST');
    const body=new Uint8Array(await request.arrayBuffer());
    assert(body.length>102&&body[20]===65&&body[21]===4&&
      new DataView(body.buffer,body.byteOffset,body.byteLength).getUint32(16)===4096,
    'native encrypted payload is malformed');
    assert(request.headers.get('Content-Encoding')==='aes128gcm'&&request.headers.get('Urgency')==='high',
      'native push headers are missing');
    const ttl=Number(request.headers.get('TTL'));
    assert(ttl>0&&ttl<=300,'native push lifetime is invalid');
    const auth=/^vapid t=([\w.-]+), k=([\w-]+)$/.exec(request.headers.get('Authorization')||'');
    assert(auth,'native VAPID authorization is missing');
    const [head,payload,signature]=auth[1].split('.');
    const claims=JSON.parse(new TextDecoder().decode(decode(payload)));
    assert(claims.aud===url.origin,'native VAPID audience is invalid');
    const key=await crypto.subtle.importKey('raw',decode(auth[2]),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
    assert(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,decode(signature),
      new TextEncoder().encode(head+'.'+payload)),'native VAPID signature is invalid');
    stats.verified++;
    if(url.pathname==='/disposable-runtime-alarm'){
      const message=await decrypt(body);
      assert(message.tool===(alarmFeed==='world'?'bounties':alarmFeed)&&message.end>target,'native mission payload');
      stats.decrypted++;stats.messages.push({tag:message.tag,tool:message.tool,body:message.body,end:message.end});
    }
    const status=Number(/-redirect-(\d+)$/.exec(url.pathname)?.[1]);
    return status?redirect(status):new Response(null,{status:201});
  }
  if(mode==='alarms'&&request.url===alarmURLs[alarmFeed]){
    assert(request.method==='GET'&&!request.headers.has('Authorization'),'schedule request carried credentials');
    assert((await request.arrayBuffer()).byteLength===0,'schedule request carried a body');
    stats.feedReads++;
    if(alarmFeed==='arbitrations')return new Response(Array.from({length:48},(_,i)=>{
      // Keep fixture dates stable even when the bundled snapshot moves forward.
      const time=target/1000-3600+i*3600,id=['ClanNode17','SolNode81','SolNode412'][i]||'SolNode25';
      return time+','+id;
    }).join('\n'));
    const timing={activation:new Date(target).toISOString(),expiry:new Date(target+3600000).toISOString()};
    return Response.json(alarmFeed==='fissures'?rotation({...timing,id:'native-first-fissure',node:'Hepit (Void)',tier:'Lith',
      missionType:'Capture',isStorm:false,isHard:false}):['Cetus','Solaris','Entrati'].map(board=>({
      ...timing,id:board+'Syndicate',jobs:[{id:'CaptureBountyCapTwo'+(target+3600000),type:'Capture',enemyLevels:[5,15]}]})));
  }
  const primary=request.url==='https://api.warframestat.us/pc/fissures';
  const backup=request.url==='https://codex-accounts.unified-codex.workers.dev/api/rotations';
  if(mode!=='alarms'&&(primary||backup)){
    assert(request.method==='GET'&&!request.headers.has('Authorization'),'feed request carried credentials');
    assert((await request.arrayBuffer()).byteLength===0,'feed request carried a body');
    stats[primary?'primary':'backup']++;
    if(mode==='all-redirect'||mode==='primary-redirect'&&primary)return redirect(302);
    return Response.json(primary?fissures():{time:Date.now(),fissures:fissures()});
  }
  stats.unknown++;
  return new Response('unrecognized local fixture destination',{status:403});
}};
