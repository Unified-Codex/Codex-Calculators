import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.mjs';

// Every fetch is replaced before the Worker runs. These placeholders do not
// name a real channel, identity, challenge, or deployment.
const pages='https://unified-codex.github.io',root='https://unified-tools.com';
const service='https://feedback.invalid/';
const challenge='https://challenges.cloudflare.com/turnstile/v0/siteverify';
const webhook='https://discord.com/api/webhooks/0/synthetic-test-only';
const form={category:'general',message:'  Feedback test  ',website:'',turnstileToken:'dummy-widget-answer'};
function fixture(t){
  const log=[];
  const env={DISCORD_WEBHOOK_URL:webhook,TURNSTILE_SECRET:'synthetic-challenge-only',
    get FEEDBACK_COOLDOWNS(){assert.fail('No KV access')}};
  const controls={verify:()=>Response.json({success:true,hostname:'unified-tools.com'}),
    deliver:()=>Response.json({id:'42'}),env,log};
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    log.push({url,init});
    return url===challenge?controls.verify(init):controls.deliver(init);
  });
  controls.call=async({source=root,path='',method='POST',input=form,raw,headers={}}={})=>{
    const req=new Request(service+path,{method,headers:{...(source?{Origin:source}:{}),
      'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.4',Cookie:'fixture=local',...headers},
      ...(method==='POST'?{body:raw??JSON.stringify(input),duplex:'half'}:{})});
    const response=await worker.fetch(req,env);
    assert.equal(response.headers.get('cache-control'),'no-store');
    assert.equal(response.headers.get('vary'),'Origin');
    assert.equal(response.headers.get('access-control-allow-origin'),[root,pages].includes(source)?source:null);
    if(response.status!==204)assert.deepEqual(await response.json(),{success:response.status===200});
    return response;
  };
  return controls;
}

test('only canonical sites can use CORS and submit to the existing endpoint',async t=>{
  const h=fixture(t);
  for(const source of [null,'null',pages+'/',root+'/',root+':8443',root+'.invalid',
    'https://www.unified-tools.com','http://unified-tools.com','https://preview.unified-codex.workers.dev']){
    for(const method of ['POST','OPTIONS'])assert.equal((await h.call({source,method})).status,403);
  }
  for(const source of [pages,root]){
    const preflight=await h.call({source,method:'OPTIONS'});
    assert.equal(preflight.status,204);
    assert.equal(preflight.headers.get('access-control-allow-methods'),'POST, OPTIONS');
    assert.equal(preflight.headers.get('access-control-allow-headers'),'Content-Type');
    assert.equal(preflight.headers.get('access-control-expose-headers'),'Retry-After');
    assert.equal((await h.call({source,method:'GET'})).status,405);
    assert.equal((await h.call({source,path:'other'})).status,404);
    assert.equal((await h.call({source,path:'?message=no'})).status,404);
  }
  assert.equal(h.log.length,0);
});

test('verify first, then send only the submitted text and fixed embed fields with mentions disabled',async t=>{
  const h=fixture(t);
  for(const source of [pages,root]){
    h.verify=()=>Response.json({success:true,hostname:new URL(source).hostname});
    for(const [category,title] of [['general','General Feedback'],['bug','Bug Report'],['feature','Feature Suggestion']]){
      const message='  中文 test @everyone\nsecond line  ';
      assert.equal((await h.call({source,input:{...form,category,message,other:'ignored'}})).status,200);
      const [first,last]=h.log.splice(0);
      assert.equal(first.url,challenge);
      assert.deepEqual(JSON.parse(first.init.body),{secret:h.env.TURNSTILE_SECRET,response:form.turnstileToken});
      assert.equal(last.url,webhook+'?wait=true');
      assert.deepEqual(JSON.parse(last.init.body),{username:'Codex Feedback',allowed_mentions:{parse:[]},
        embeds:[{title,description:message.trim(),color:0x9575cd,footer:{text:'Codex Calculators'}}]});
      for(const {init} of [first,last]){
        assert.equal(init.method,'POST');assert.equal(init.redirect,'manual');
        assert.deepEqual(init.headers,{'Content-Type':'application/json'});
        assert(init.signal instanceof AbortSignal);
      }
    }
  }
  h.env.DISCORD_WEBHOOK_URL=webhook.replace('discord.com/api/','discordapp.com/api/v10/')+'?thread_id=1&wait=false';
  assert.equal((await h.call({input:{...form,message:'abcde'}})).status,200);
  assert(h.log.at(-1).url.endsWith('?thread_id=1&wait=true'));
  assert.equal((await h.call({input:{...form,message:'a'+'界'.repeat(1499),turnstileToken:'x'.repeat(2048)},
    headers:{'Content-Type':'application/json; charset=UTF-8'}})).status,200);
});

test('honeypot is silent, malformed input is rejected, actual bytes are bounded even without Content-Length',async t=>{
  const h=fixture(t);
  assert.equal((await h.call({input:{website:'filled'}})).status,200);
  for(const change of [{message:'abcd'},{message:'!!!!?'},{message:'aaaaa'},{message:null},{message:'a'+'界'.repeat(1500)},
    {category:'__proto__'},{category:'unknown'},{category:['bug']},{website:42},{turnstileToken:[]},
    {turnstileToken:''},{turnstileToken:'x'.repeat(2049)}]){
    assert.equal((await h.call({input:{...form,...change}})).status,400);
  }
  for(const raw of ['','null','{}','not json','[]',new Uint8Array([255])])assert.equal((await h.call({raw})).status,400);
  for(const headers of [{'Content-Type':'text/plain'},{'Content-Type':'application/json;charset="utf-8'},
    {'Content-Length':'0'},{'Content-Length':'17000'},{'Content-Length':'invalid'}]){
    assert.equal((await h.call({headers})).status,400);
  }
  for(const headers of [{},{'Content-Length':'1'}]){
    let canceled=false;
    const raw=new ReadableStream({start(c){c.enqueue(new Uint8Array(16384));c.enqueue(new Uint8Array(1))},
      cancel(){canceled=true}});
    assert.equal((await h.call({raw,headers})).status,400);assert(canceled);
  }
  assert.equal(h.log.length,0);
});

test('missing or unusable secret bindings fail before verification or delivery',async t=>{
  const h=fixture(t);
  for(const value of [undefined,'','https://example.invalid/api/webhooks/0/dummy','https://discord.com/other',
    webhook.replace('https:','http:'),webhook.replace('discord.com','discord.com.invalid')]){
    h.env.DISCORD_WEBHOOK_URL=value;
    assert.equal((await h.call()).status,503);
  }
  h.env.DISCORD_WEBHOOK_URL=webhook;h.env.TURNSTILE_SECRET='';
  assert.equal((await h.call()).status,503);assert.equal(h.log.length,0);
});

test('a failed verification or valid challenge from a different host never reaches Discord',async t=>{
  const h=fixture(t);
  for(const answer of [{success:true,hostname:'unified-codex.github.io'},{success:true,hostname:'unified-tools.com.invalid'},
    {success:true},{success:'true',hostname:'unified-tools.com'},{success:false,'error-codes':['timeout-or-duplicate']}]){
    h.verify=()=>Response.json(answer);
    assert.equal((await h.call()).status,403);
    assert.deepEqual(h.log.splice(0).map(call=>call.url),[challenge]);
  }
});

test('a webhook reply without a confirmed message never reports success or sends twice',async t=>{
  const h=fixture(t);
  for(const answer of [{},{success:true},{id:42},{id:'not an ID'}]){
    h.deliver=()=>Response.json(answer);
    assert.equal((await h.call()).status,502);assert.equal(h.log.splice(0).length,2);
  }
});

for(const phase of ['verify','deliver']){
  test(phase+' rejects redirects, errors and malformed replies without leaking details or retrying',async t=>{
    const h=fixture(t),count=phase==='verify'?1:2;
    for(const respond of [()=>{throw Error('hidden fixture detail')},()=>Response.redirect('https://other.invalid/'),
      ()=>new Response(null,{status:204}),()=>Response.json({error:'private upstream data'},{status:500}),
      ()=>new Response('not JSON',{headers:{'Content-Type':'application/json'}}),
      ()=>Response.json({id:'42',success:true,hostname:'unified-tools.com',excess:'a'.repeat(33000)})]){
      h[phase]=respond;
      assert.equal((await h.call()).status,502);
      assert.equal(h.log.splice(0).length,count);
    }
    for(const [retry,seconds] of [['1.1','2'],['-1','600'],['0','600'],['99999','3600'],['oops','600']]){
      h[phase]=()=>Response.json({error:'ignored'},{status:429,headers:{'Retry-After':retry}});
      const response=await h.call();
      assert.equal(response.status,429);assert.equal(response.headers.get('retry-after'),seconds);
      assert.equal(h.log.splice(0).length,count);
    }
  });
  test(phase+' cancels stalled upstream requests and body reads',async t=>{
    const h=fixture(t),count=phase==='verify'?1:2,delay=phase==='verify'?4500:5500;
    const original=setTimeout;
    t.mock.method(globalThis,'setTimeout',(fn,ms)=>original(fn,ms===delay?0:ms));
    let canceled=false;
    for(const respond of [()=>new Promise(()=>{}),()=>new Response(new ReadableStream({cancel(){canceled=true}}),
      {headers:{'Content-Type':'application/json'}})]){
      h[phase]=respond;
      assert.equal((await h.call()).status,502);
      assert.equal(h.log.length,count);assert(h.log.at(-1).init.signal.aborted);
      h.log.length=0;
    }
    assert(canceled);
  });
}

test('a stalled client cannot consume a challenge or send any message',async t=>{
  const h=fixture(t),original=setTimeout;
  t.mock.method(globalThis,'setTimeout',fn=>original(fn,0));
  let canceled=false;
  assert.equal((await h.call({raw:new ReadableStream({cancel(){canceled=true}})})).status,400);
  assert(canceled);assert.equal(h.log.length,0);
});
