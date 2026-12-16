import {DurableObject} from 'cloudflare:workers';
import {Dispatch} from './store.mjs';
import {readJSON} from './http.mjs';

const sites=new Set(['https://unified-codex.github.io','https://unified-tools.com']);
const common={'Cache-Control':'no-store','Vary':'Origin',
  'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'content-type',
  'Access-Control-Expose-Headers':'Retry-After','Access-Control-Max-Age':'86400','X-Content-Type-Options':'nosniff'};
export class MissionPush extends DurableObject {
  constructor(ctx,env){super(ctx,env);this.engine=new Dispatch(ctx.storage,env)}
  async handle(data){return this.engine.api(data)}
  async alarm(){await this.engine.run()}
}
export default {
  async fetch(req,env){
    const path=new URL(req.url).pathname,origin=req.headers.get('origin');
    const headers=sites.has(origin)?{...common,'Access-Control-Allow-Origin':origin}:common;
    const reply=(status,data={})=>Response.json(data,{status,headers:{...headers,
      ...(status===429&&Number.isInteger(data.retryAfter)&&data.retryAfter>=1&&data.retryAfter<=86400?
        {'Retry-After':String(data.retryAfter)}:{})}});
    if(path==='/health'&&req.method==='GET')return reply(200,{version:3,enabled:env.PAUSED!=='yes',delayedTests:true,testStatus:true,teshin:true});
    if(path!=='/v1'||!sites.has(origin))return reply(403);
    if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
    if(!['GET','POST'].includes(req.method))return reply(405);
    let reason='Dispatch';
    try{
      let data={op:'key'},invalid=false;
      if(req.method==='POST'){
        if(req.headers.get('content-type')!=='application/json')invalid=true;
        else data=await readJSON(req);
        if(!data||!['save','off','test','testStatus'].includes(data.op))invalid=true;
      }
      // Status reads cannot consume mutation capacity, and stopping alerts has
      // its own bounded bucket even after a burst of setup or test requests.
      const bucket=invalid?'write':['key','testStatus'].includes(data.op)?'read':data.op==='off'?'off':'write';
      reason='ApiLimiter';
      const allowed=(await env.ENROLL.limit({key:bucket+':'+(req.headers.get('CF-Connecting-IP')||'unknown')})).success;
      reason='Dispatch';
      if(!allowed)
        return reply(429,{status:429,code:'limit',reason:'api',retryAfter:60});
      if(invalid)return reply(400);
      const result=await env.PUSH.getByName('missions-v1').handle(data);
      return reply(result.status||200,result);
    }catch(error){return reply(503,{code:'unavailable',
      reason:reason==='Dispatch'&&error?.overloaded===true?'DispatchOverloaded':reason})}
  }
};
