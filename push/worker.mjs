import {DurableObject} from 'cloudflare:workers';
import {Dispatch} from './store.mjs';

const origin='https://unified-codex.github.io';
const headers={'Cache-Control':'no-store','Access-Control-Allow-Origin':origin,
  'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'content-type',
  'Access-Control-Max-Age':'86400','X-Content-Type-Options':'nosniff'};
export class MissionPush extends DurableObject {
  constructor(ctx,env){super(ctx,env);this.engine=new Dispatch(ctx.storage,env)}
  async handle(data){return this.engine.api(data)}
  async alarm(){await this.engine.run()}
}
export default {
  async fetch(req,env){
    const path=new URL(req.url).pathname;
    const reply=(status,data={})=>Response.json(data,{status,headers});
    if(path==='/health'&&req.method==='GET')return reply(200,{version:1,enabled:env.PAUSED!=='yes',delayedTests:true});
    if(path!=='/v1'||req.headers.get('origin')!==origin)return reply(403);
    if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
    if(!['GET','POST'].includes(req.method))return reply(405);
    try{
      if(!(await env.ENROLL.limit({key:req.headers.get('CF-Connecting-IP')||'unknown'})).success)return reply(429);
      let data={op:'key'};
      if(req.method==='POST'){
        if(req.headers.get('content-type')!=='application/json'||!Number(req.headers.get('content-length'))||
           Number(req.headers.get('content-length'))>49152)return reply(400);
        data=await req.json().catch(()=>null);
        if(!data||!['save','off','test'].includes(data.op))return reply(400);
      }
      const result=await env.PUSH.getByName('missions-v1').handle(data);
      return reply(result.status||200,result);
    }catch{return reply(503)}
  }
};
