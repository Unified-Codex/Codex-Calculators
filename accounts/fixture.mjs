// In-process test doubles. No network, real credentials, provider logins or stored secrets.
import fs from 'node:fs';
import {random,directory,session} from './identity.mjs';
import {handle} from './routes.mjs';
import assert from 'node:assert/strict';

function memory(){
  const data=new Map();
  return {get:k=>data.get(k),put:(k,v)=>typeof k==='string'?data.set(k,v):Object.entries(k).forEach(([s,t])=>data.set(s,t)),
    delete:k=>data.delete(k),deleteAll:()=>data.clear(),transaction:fn=>fn(memoryAPI())};
  function memoryAPI(){return {delete:k=>data.delete(k),put:items=>Object.entries(items).forEach(([k,v])=>data.set(k,v))}}
}
export function fake(){
  const origin='https://accounts.invalid';
  const stores=new Map(),users=new Map(),rows=new Map(),issued=new Map();
  const key=random(),password=random(),email=random().toLowerCase()+'@example.invalid';
  let current=email;
  const env={
    ORIGIN:origin,ENABLED:'yes',PROVIDERS:'password,google,discord',
    SUPABASE_URL:'https://'+crypto.randomUUID().replaceAll('-','').slice(0,20)+'.supabase.co',
    SUPABASE_PUBLISHABLE_KEY:'sb_publishable_'+key,
    ALIAS_KEY:btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))),
    LOGIN:{limit:()=>({success:true})},TRAFFIC:{limit:()=>({success:true})},
    VAULT:{getByName(name){
      if(!stores.has(name))stores.set(name,memory());
      const store=stores.get(name);
      return {save:(k,v)=>store.put(k,v),consume:()=>{const flow=store.get('flow');store.deleteAll();return flow},
        run:(op,body)=>session(store,env,op,body),names:args=>directory(store,env,args)};
    }},
    ASSETS:{fetch:req=>{
      const path=new URL(req.url).pathname;
      if(!/^\/[\w./-]+$/.test(path)||path.includes('..'))throw Error();
      const url=new URL('./public'+path,import.meta.url);
      const type={js:'text/javascript',mjs:'text/javascript',css:'text/css',html:'text/html',json:'application/json',png:'image/png',webp:'image/webp'};
      return fs.existsSync(url)?new Response(fs.readFileSync(url),{headers:{'Content-Type':type[path.split('.').pop()]}}):new Response(null,{status:404});
    }}
  };
  globalThis.fetch=async(input,opts)=>{
    const url=new URL(input);
    assert.equal(url.origin,env.SUPABASE_URL);
    assert.ok(opts.headers.apikey===env.SUPABASE_PUBLISHABLE_KEY);
    const path=url.pathname,body=JSON.parse(opts.body||'{}');
    const token=opts.headers.Authorization?.slice(7);
    const user=issued.get(token);
    const fail=()=>Response.json({message:password},{status:400});
    if(path==='/auth/v1/token'||path==='/auth/v1/verify'){
      if(url.searchParams.get('grant_type')==='password' && body.password!==password)return fail();
      current=body.email||current;
      if(!users.has(current))users.set(current,{id:crypto.randomUUID(),email:current,email_confirmed_at:new Date().toISOString()});
      const u=users.get(current),access_token=random();
      issued.set(access_token,u);
      return Response.json({user:u,access_token,refresh_token:random(),expires_in:3600});
    }
    if(path==='/auth/v1/signup'||path==='/auth/v1/recover')return Response.json({email:body.email});
    if(!user)return fail();
    if(path==='/auth/v1/user')return Response.json(user);
    if(path==='/auth/v1/logout'){issued.delete(token);return new Response(null,{status:204})}
    if(path==='/rest/v1/calculator_settings'){
      const old=rows.get(user.id);
      if(opts.method==='GET')return Response.json(old?[old]:[]);
      if(opts.method==='POST' && old)return Response.json({},{status:409});
      if(opts.method==='PATCH' && url.searchParams.get('revision')!=='eq.'+old.revision)return Response.json([]);
      const row={revision:body.revision||crypto.randomUUID(),preferences:body.preferences};
      rows.set(user.id,row);return Response.json([row]);
    }
    return fail();
  };
  const api=(op,body={},cookie='',extra={})=>handle(new Request(origin+'/api/'+op,{method:'POST',
    headers:{'X-Codex':'1','Content-Type':'application/json',Origin:origin,Cookie:cookie,...extra},body:JSON.stringify(body)}),env);
  return {api,env,origin,email,password,rows,issued,stores};
}
