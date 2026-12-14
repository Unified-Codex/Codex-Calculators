// Bound as globalOutbound by runtime-test.capnp. Native fetch reaches this
// in-process service; its own outbound network is denied. No live endpoints,
// private subscriptions, signing keys or response contents are logged.
let mode='direct';
const counters=()=>({pushes:0,verified:0,primary:0,backup:0,redirectTargets:0,unknown:0});
let stats=counters();
const assert=(value,message)=>{if(!value)throw Error(message)};
const decode=value=>Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
const redirect=status=>new Response('{"reason":"BadJwtToken"}',{status,
  headers:{Location:'https://redirect-target.invalid/never-follow','Content-Type':'application/json'}});
const fissures=()=>[{id:'native-runtime-fissure',node:'Hepit (Void)',tier:'Lith',missionType:'Capture',
  isStorm:false,isHard:false,activation:new Date(Date.now()-1000).toISOString(),
  expiry:new Date(Date.now()+600000).toISOString()}];

export default {async fetch(request){
  const url=new URL(request.url);
  if(url.hostname==='fixture.internal'){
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
    const status=Number(/-redirect-(\d+)$/.exec(url.pathname)?.[1]);
    return status?redirect(status):new Response(null,{status:201});
  }
  const primary=request.url==='https://api.warframestat.us/pc/fissures';
  const backup=request.url==='https://codex-accounts.unified-codex.workers.dev/api/rotations';
  if(primary||backup){
    assert(request.method==='GET'&&!request.headers.has('Authorization'),'feed request carried credentials');
    assert((await request.arrayBuffer()).byteLength===0,'feed request carried a body');
    stats[primary?'primary':'backup']++;
    if(mode==='all-redirect'||mode==='primary-redirect'&&primary)return redirect(302);
    return Response.json(primary?fissures():{fissures:fissures()});
  }
  stats.unknown++;
  return new Response('unrecognized local fixture destination',{status:403});
}};
