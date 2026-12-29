// In-process test doubles. No network, real credentials, provider logins or stored secrets.
import fs from 'node:fs';
import {random,digest,session} from './identity.mjs';
import {handle} from './routes.mjs';
import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';

// Realistic UTF-8 names plus ASCII padding to exercise exact byte boundaries.
export function sizedSetups(prefs,bytes){
  const key='riven-calculator-saved-setups-v1';
  const rows=Array.from({length:540},(_,i)=>({name:'Preset '+(i+1)+' '+'裝備'.repeat(33),
    rank:8,w:0,weaponCategory:'Rifle',c:0,d:1,sel:[-1,-1],bow:false,weaponName:'Torid',savedAt:1800000000000}));
  const size=()=>Buffer.byteLength(JSON.stringify({...prefs,[key]:JSON.stringify(rows)}));
  while(size()>bytes&&rows.length)rows.pop();
  let remaining=bytes-size();
  for(const row of rows){
    if(!remaining)break;
    const n=Math.min(80-row.name.length,remaining);
    row.name+='Z'.repeat(n);remaining-=n;
  }
  assert.equal(size(),bytes);
  return JSON.stringify(rows);
}

function memory(){
  const data=new Map();
  return {get:k=>data.get(k),put:(k,v)=>data.set(k,v),deleteAll:()=>data.clear(),
    setAlarm:time=>data.set('alarm',time),deleteAlarm:()=>data.delete('alarm')};
}
export function fake(delays={}){
  const origin='https://accounts.invalid';
  let registrations=0;
  const stores=new Map(),users=new Map(),rows=new Map(),issued=new Map();
  const key=random(),codes=new Map(),refresh=new Map();
  const env={
    ORIGIN:origin,ENABLED:'yes',PROVIDERS:'google,discord',
    SUPABASE_URL:'https://'+crypto.randomUUID().replaceAll('-','').slice(0,20)+'.supabase.co',
    SUPABASE_PUBLISHABLE_KEY:'sb_publishable_'+key,
    LOGIN:{limit:()=>({success:true})},TRAFFIC:{limit:()=>({success:true})},
    VAULT:{getByName(name){
      if(!stores.has(name))stores.set(name,memory());
      const store=stores.get(name);
      return {save:(k,v,time)=>{store.setAlarm(time);store.put(k,v)},consume:()=>{const flow=store.get('flow');store.deleteAll();return flow?.until>Date.now()?flow:null},
        run:(op,body,fromPages)=>session(store,env,op,body,fromPages)};
    }},
    ASSETS:{fetch:req=>{
      const path=new URL(req.url).pathname;
      if(!/^\/[\w./-]+$/.test(path)||path.includes('..'))throw Error();
      const url=new URL('./public'+path,import.meta.url);
      const type={js:'text/javascript',mjs:'text/javascript',css:'text/css',html:'text/html',json:'application/json',png:'image/png',webp:'image/webp'};
      return fs.existsSync(url)?new Response(fs.readFileSync(url),{headers:{'Content-Type':type[path.split('.').pop()]}}):new Response(null,{status:404});
    }}
  };
  function authorize(url,id,identity,confirmed=true){
    const u=new URL(url),p=u.searchParams;
    assert.equal(u.origin,env.SUPABASE_URL);
    assert.equal(u.pathname,'/auth/v1/authorize');
    assert.equal(p.get('redirect_to'),env.ORIGIN+'/callback');
    assert.equal(p.get('code_challenge_method'),'s256');
    assert.ok(!p.has('code_verifier'));
    const provider=identity||p.get('provider');
    if(!users.has(id))registrations++;
    if(!users.has(id))users.set(id,{id:crypto.randomUUID(),email_confirmed_at:confirmed?new Date().toISOString():null,
      email:random()+'@example.invalid',identities:[{provider}]});
    const code=random();
    codes.set(code,{challenge:p.get('code_challenge'),user:users.get(id)});
    return p.get('redirect_to')+'?code='+code;
  }
  globalThis.fetch=async(input,opts)=>{
    const url=new URL(input);
    assert.equal(url.origin,env.SUPABASE_URL);
    assert.equal(opts.redirect,'manual');
    assert.equal(opts.cache,'no-store');
    assert.ok(opts.headers.apikey===env.SUPABASE_PUBLISHABLE_KEY);
    const path=url.pathname,body=JSON.parse(opts.body||'{}');
    const token=opts.headers.Authorization?.slice(7);
    const user=issued.get(token);
    const fail=()=>Response.json({message:key},{status:400});
    if(path==='/auth/v1/token'){
      let u;
      const type=url.searchParams.get('grant_type');
      if(type==='pkce'){
        const entry=codes.get(body.auth_code);
        codes.delete(body.auth_code);
        if(!entry || entry.challenge!==await digest(body.code_verifier))return fail();
        u=entry.user;
      }else if(type==='refresh_token'){
        if(delays.refresh)await wait(delays.refresh);
        u=refresh.get(body.refresh_token);
        refresh.delete(body.refresh_token);
      }
      if(!u)return fail();
      const access_token=random(),refresh_token=random();
      issued.set(access_token,u);refresh.set(refresh_token,u);
      return Response.json({user:u,access_token,refresh_token,expires_in:3600});
    }
    if(path==='/rest/v1/rpc/total_accounts_created'){
      assert.equal(token,undefined);
      return Response.json(registrations);
    }
    if(!user)return fail();
    if(path==='/rest/v1/rpc/delete_my_calculator_account'){
      assert.deepEqual(body,{confirmation:'DELETE'});
      for(const map of [issued,refresh,users])for(const [k,v] of map)if(v===user)map.delete(k);
      rows.delete(user.id);
      return Response.json(true);
    }
    if(path==='/auth/v1/user'){
      if(delays.identity)await wait(delays.identity);
      return Response.json(user);
    }
    if(path==='/auth/v1/logout'){issued.delete(token);return new Response(null,{status:204})}
    if(path==='/rest/v1/calculator_settings'){
      const old=rows.get(user.id);
      if(opts.method==='GET'){
        if(delays.settings)await wait(delays.settings);
        return Response.json(old?[old]:[]);
      }
      if(opts.method==='POST' && old)return Response.json({},{status:409});
      if(opts.method==='PATCH' && url.searchParams.get('revision')!=='eq.'+old.revision)return Response.json([]);
      const row={revision:body.revision||crypto.randomUUID(),preferences:body.preferences};
      rows.set(user.id,row);return Response.json([row]);
    }
    return fail();
  };
  const api=(op,body={},cookie='',extra={})=>handle(new Request(origin+'/api/'+op,{method:'POST',
    headers:{'X-Codex':'1','Content-Type':'application/json',Origin:origin,Cookie:cookie,...extra},body:JSON.stringify(body)}),env);
  const callback=(url,cookie)=>handle(new Request(url,{headers:{cookie}}),env);
  async function sign(id,provider='google'){
    const start=await api('oauth',{provider});
    return callback(authorize((await start.json()).url,id),start.headers.get('set-cookie').split(';')[0]);
  }
  return {api,env,origin,rows,issued,stores,authorize,callback,sign,users,refresh};
}
