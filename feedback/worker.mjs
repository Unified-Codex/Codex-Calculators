// Standalone Worker for the existing feedback service. Keep both secrets in
// Worker bindings. Do not forward request headers or record submissions here.
const sites=new Set(['https://unified-codex.github.io','https://unified-tools.com']);
const verify='https://challenges.cloudflare.com/turnstile/v0/siteverify';
const titles={general:'General Feedback',bug:'Bug Report',feature:'Feature Suggestion'};
const media=/^application\/json(?:\s*;\s*charset\s*=\s*(?:"utf-8"|utf-8))?$/i;

function webhook(value){
  const url=new URL(value);
  if(url.protocol!=='https:'||!['discord.com','discordapp.com'].includes(url.host)||
    url.username||url.password||url.hash||
    !/^\/api(?:\/v\d{1,2})?\/webhooks\/\d{1,22}\/[\w.-]+\/?$/.test(url.pathname))throw Error('configuration');
  // Discord can silently drop an unconfirmed webhook. Ask for a receipt.
  url.searchParams.set('wait','true');
  return url.href;
}

// Each phase has a bounded lifetime. Leave room within the client's 15 s
// timeout and never retry an ambiguous webhook response.
async function timed(ms,operation){
  const controller=new AbortController();
  let timer;
  try{
    const timeout=new Promise((_,reject)=>{
      timer=setTimeout(()=>{controller.abort();reject(Error('timeout'))},ms);
    });
    return await Promise.race([timeout,operation(controller.signal)]);
  }finally{clearTimeout(timer)}
}

async function readJSON(input,limit,signal){
  const length=input.headers.get('Content-Length');
  if(!input.body||signal.aborted||!media.test(input.headers.get('Content-Type')||'')||
    length!==null&&(!/^[0-9]+$/.test(length)||Number(length)<1||Number(length)>limit)){
    void input.body?.cancel().catch(()=>{});
    return null;
  }
  const reader=input.body.getReader(),bytes=new Uint8Array(limit);
  const cancel=()=>{void reader.cancel().catch(()=>{})};
  signal.addEventListener('abort',cancel,{once:true});
  let size=0;
  try{
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      if(size+value.byteLength>limit){cancel();return null}
      bytes.set(value,size);size+=value.byteLength;
    }
  }finally{
    signal.removeEventListener('abort',cancel);
    reader.releaseLock();
  }
  if(signal.aborted)return null;
  const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,size)));
  return data&&typeof data==='object'&&!Array.isArray(data)?data:null;
}
async function post(url,data,signal){
  const response=await fetch(url,{method:'POST',redirect:'manual',signal,
    headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  if(response.status!==200){
    void response.body?.cancel().catch(()=>{});
    return {status:response.status,retry:response.headers.get('Retry-After')};
  }
  return {status:200,data:await readJSON(response,32768,signal)};
}

export default {
  async fetch(req,env){
    const origin=req.headers.get('Origin'),allowed=sites.has(origin);
    const headers={'Cache-Control':'no-store','Vary':'Origin','X-Content-Type-Options':'nosniff',
      'X-Robots-Tag':'noindex',...(allowed?{'Access-Control-Allow-Origin':origin,
        'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type',
        'Access-Control-Expose-Headers':'Retry-After','Access-Control-Max-Age':'86400'}:{})};
    const reply=status=>Response.json({success:status===200},{status,headers});
    const failure=({status,retry})=>{
      if(status!==429)return reply(502);
      const delay=Number(retry);
      headers['Retry-After']=String(Number.isFinite(delay)&&delay>0?Math.min(3600,Math.ceil(delay)):600);
      return reply(429);
    };
    if(!allowed)return reply(403);
    const url=new URL(req.url);
    if(url.pathname!=='/'||url.search)return reply(404);
    if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
    if(req.method!=='POST')return reply(405);
    let input;
    try{input=await timed(3000,signal=>readJSON(req,16384,signal))}catch{return reply(400)}
    if(!input)return reply(400);
    const {category,website,turnstileToken:token}=input;
    if(typeof website==='string'&&website)return reply(200);
    const message=typeof input.message==='string'?input.message.trim():'';
    if(website!==undefined&&website!==''||typeof category!=='string'||!Object.hasOwn(titles,category)||
      message.length<5||message.length>1500||!/[\p{L}\p{N}]/u.test(message)||/^(.)\1{4,}$/su.test(message)||
      typeof token!=='string'||!token||token.length>2048||/\s/.test(token))return reply(400);

    let destination;
    if(typeof env.TURNSTILE_SECRET!=='string'||!env.TURNSTILE_SECRET.trim())return reply(503);
    try{destination=webhook(env.DISCORD_WEBHOOK_URL)}catch{return reply(503)}
    try{
      const check=await timed(4500,signal=>post(verify,{secret:env.TURNSTILE_SECRET,response:token},signal));
      if(check.status!==200||!check.data)return failure(check);
      if(check.data.success!==true||check.data.hostname!==new URL(origin).hostname)return reply(403);
      const result=await timed(5500,signal=>post(destination,{
        username:'Codex Feedback',allowed_mentions:{parse:[]},
        embeds:[{title:titles[category],description:message,color:0x9575cd,footer:{text:'Codex Calculators'}}]
      },signal));
      if(result.status!==200||typeof result.data?.id!=='string'||!/^\d{1,22}$/.test(result.data.id))return failure(result);
      return reply(200);
    }catch{return reply(502)}
  }
};
