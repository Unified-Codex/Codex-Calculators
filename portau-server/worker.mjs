import {social,recordResult,purgeSocial,withdraw,consumeWatch} from './social.mjs';
import {command, expire, lobby, start, view} from './game.mjs';

const sites = new Set(['https://unified-codex.github.io','https://unified-tools.com']);
const roomPath = /^\/rooms\/([A-HJ-NP-Z2-9]{8})\/(create|join|resume|connect)$/;
const validToken = /^[0-9a-f]{32}$/;
const json = (data, status=200, headers={}) =>
  Response.json(data, {status, headers:{'Cache-Control':'no-store', ...headers}});
const error = (key, status) => json({error:key}, status);
const localhost = host => ['localhost','127.0.0.1','[::1]'].includes(host);

export default {
  async fetch(request, env) {
    const url = new URL(request.url), origin = request.headers.get('Origin');
    let local = false;
    if(localhost(url.hostname)){
      try{local = !origin || localhost(new URL(origin).hostname)}catch{}
    }
    const allowed = sites.has(origin)||local;
    const headers = {Vary:'Origin',...(allowed&&origin?{'Access-Control-Allow-Origin':origin}:{})};
    if(url.pathname==='/health' && request.method==='GET')return json({service:'portau',inbox:true},200,headers);
    if(!allowed)return json({error:'denied'},403,headers);
    if(url.pathname==='/events'){
      if(!local&&origin!=='https://unified-tools.com')return error('denied',403);
      const protocols=(request.headers.get('Sec-WebSocket-Protocol')||'').split(',').map(p=>p.trim());
      if(request.method!=='GET'||request.headers.get('Upgrade')?.toLowerCase()!=='websocket'||
        url.search||protocols.length!==2||protocols[0]!=='portau-events'||!validToken.test(protocols[1]))
        return error('invalid',400);
      return env.ROOMS.get(env.ROOMS.idFromName('social:v1')).fetch(request);
    }
    const path = url.pathname.match(roomPath);
    if(!path)return json({error:'missing'},404,headers);
    if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{...headers,
      'Access-Control-Allow-Methods':'POST, GET, OPTIONS','Access-Control-Allow-Headers':'Authorization'}});
    const socket = path[2]==='connect';
    if(socket ? request.method!=='GET'||request.headers.get('Upgrade')?.toLowerCase()!=='websocket' : request.method!=='POST')
      return json({error:'invalid'},405,headers);
    const protocols = (request.headers.get('Sec-WebSocket-Protocol')||'').split(',').map(p=>p.trim());
    const token = socket ? (protocols[0]==='portau' && protocols[1]) : request.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];
    if(!validToken.test(token||''))return json({error:'denied'},403,headers);
    const stub=env.ROOMS.get(env.ROOMS.idFromName(path[1]));
    const res=await stub.fetch(request);
    if(res.status===101)return res;
    return new Response(res.body,{status:res.status,headers:{...Object.fromEntries(res.headers),...headers}});
  }
};

// Internal endpoints can only be called through a Durable Object binding.
// The public Worker admits only game routes and a ticketed read-only event socket.
const snapshot=(room,seat)=>({
  ...view(room,seat),...(room.players?{players:room.players.map(p=>p.name)}:{})
});
export class PortauRoom {
  constructor(ctx,env){this.ctx=ctx;this.storage=ctx.storage;this.env=env}
  async save(room){
    let when=room.expires || room.game.deadline;
    const g=room.game;
    if(room.players&&g?.reason&&room.reported!==room.round){
      // Store the outcome in the same write as the move. Alarms deliver in
      // order, even if both players leave or immediately start a rematch.
      room.reported=room.round;
      (room.results??=[]).push({match:room.match,round:room.round,players:room.players,
        scores:g.scores.slice(),winner:g.winner,reason:g.reason});
    }
    if(room.results?.length)when=Math.min(when,room.retryAt||Date.now());
    else if(room.retiring){
      await Promise.all([this.storage.delete('room'),this.storage.deleteAlarm()]);return;
    }
    await Promise.all([this.storage.put('room',room),this.storage.setAlarm(when)]);
  }
  async flush(room){
    const next=room.results?.[0];
    if(!next||room.retryAt>Date.now())return;
    try{
      const directory=this.env.ROOMS.get(this.env.ROOMS.idFromName('social:v1'));
      const res=await directory.fetch(new Request('https://private/'+(next.withdraw?'withdraw':'result'),{
        method:'POST',body:JSON.stringify(next),signal:AbortSignal.timeout(4000)
      }));
      if(!res.ok)throw Error();
      room.results.shift();room.retryAt=0;room.failures=0;
    }catch{
      room.failures=Math.min(6,(room.failures||0)+1);
      room.retryAt=Date.now()+1000*2**room.failures;
    }
    await this.save(room);
  }
  // No friend names, requests, credentials or scores travel over this socket.
  // A change only tells the signed-in client to do an authenticated read.
  changed=(id,removed=false)=>{
    for(const socket of this.ctx.getWebSockets('player:'+id)){
      try{
        if(removed)socket.close(4003,'profile removed');
        else socket.send('changed');
      }catch{}
    }
  };
  async events(request){
    const ticket=request.headers.get('Sec-WebSocket-Protocol')?.split(',')[1]?.trim();
    const id=await consumeWatch(this.storage,ticket);
    if(!id)return error('denied',403);
    const pair=new WebSocketPair(),server=pair[1];
    this.ctx.acceptWebSocket(server,['player:'+id]);
    server.serializeAttachment({events:true});
    server.send('ready');
    return new Response(null,{status:101,webSocket:pair[0],headers:{'Sec-WebSocket-Protocol':'portau-events'}});
  }
  async internal(request,op){
    const data=await request.json();
    if(op==='social'||op==='result'||op==='withdraw'){
      if(op==='withdraw'){await withdraw(this.storage,data,this.changed);return json({})}
      if(!await this.storage.get('directory'))await this.storage.put('directory',true);
      if(op==='result'){
        await recordResult(this.storage,data,this.changed);
        return json({});
      }
      return json(await social(this.storage,this.env,data,this.changed));
    }
    const room=await this.current();
    if(op==='reserve'){
      if(room)return error('exists',409);
      const next=lobby(data.tokens[0],Date.now());
      next.players=data.players;next.match=data.match;next.invited=data.tokens[1];
      await this.save(next);return json({});
    }
    const waiting=room?.invited&&room.match===data.match&&!room.closed&&!room.game;
    if(op==='check')return waiting?json({}):error('expired',410);
    if(op==='cancel'){
      if(waiting){
        room.closed=true;room.revision++;room.expires=Date.now()+60000;
        await this.save(room);this.broadcast(room);
      }
      return json({});
    }
    return error('missing',404);
  }
  send(socket,room,seat,problem){
    try{socket.send(JSON.stringify({state:snapshot(room,seat),now:Date.now(),error:problem}))}catch{}
  }
  broadcast(room){
    for(const socket of this.ctx.getWebSockets()){
      const {seat,active}=socket.deserializeAttachment();
      if(active)this.send(socket,room,seat);
    }
  }
  async current(){
    const room=await this.storage.get('room'),now=Date.now();
    if(!room)return null;
    if(room.expires && now>=room.expires){
      for(const s of this.ctx.getWebSockets())try{s.close(4004,'expired')}catch{}
      // Expire seats, names and cards on schedule. During an outage retain only
      // the unacknowledged reports and pseudonymous player keys for one day.
      if(!room.retiring&&room.results?.length){
        const results=room.results.map(report=>report.withdraw?report:{
          ...report,players:report.players.map(({id,key})=>({id,key}))
        });
        const retired={tokens:[],closed:true,retiring:true,expires:now+86400000,results};
        await this.save(retired);return retired;
      }
      await Promise.all([this.storage.delete('room'),this.storage.deleteAlarm()]);
      return null;
    }
    if(expire(room,now)){await this.save(room);this.broadcast(room)}
    return room;
  }
  fetch(request){
    return this.ctx.blockConcurrencyWhile(async()=>{
      const url=new URL(request.url),op=url.pathname.split('/').pop();
      if(url.pathname==='/events')return this.events(request);
      if(url.hostname==='private'&&url.pathname==='/'+op&&request.method==='POST')
        return this.internal(request,op);
      const token=op==='connect'?request.headers.get('Sec-WebSocket-Protocol').split(',')[1].trim():
        request.headers.get('Authorization').slice(7);
      let room=await this.current();
      let seat=room?.tokens.indexOf(token)??-1;
      if(op==='create' && !room){
        room=lobby(token,Date.now());seat=0;await this.save(room);
      }else if(!room)return error('missing',404);
      else if(op==='create' && seat!==0)return error('exists',409);
      else if(op==='join' && seat===-1){
        if(room.closed)return error('closed',410);
        if(room.tokens[1]||(room.invited&&room.invited!==token))return error('full',409);
        delete room.invited;
        room.tokens[1]=token;seat=1;start(room,Date.now());await this.save(room);this.broadcast(room);
      }
      if(seat<0)return error('denied',403);
      if(op!=='connect')return json({state:snapshot(room,seat),now:Date.now()});
      const pair=new WebSocketPair(),server=pair[1];
      for(const old of this.ctx.getWebSockets(String(seat))){
        old.serializeAttachment({seat,active:false});
        try{old.close(4001,'seat reconnected')}catch{}
      }
      this.ctx.acceptWebSocket(server,[String(seat)]);
      server.serializeAttachment({seat,active:true});
      this.send(server,room,seat);
      return new Response(null,{status:101,webSocket:pair[0],headers:{'Sec-WebSocket-Protocol':'portau'}});
    });
  }
  webSocketMessage(socket,raw){
    return this.ctx.blockConcurrencyWhile(async()=>{
      const {seat,active,events}=socket.deserializeAttachment();
      if(events){socket.close(1008,'read only');return}
      if(!active)return;
      if(typeof raw!=='string'||raw.length>512){socket.close(1008,'invalid message');return}
      let cmd;
      try{cmd=JSON.parse(raw)}catch{}
      const room=await this.current();
      if(!room)return;
      if(!cmd||typeof cmd!=='object'||!command(room,seat,cmd,Date.now())){
        this.send(socket,room,seat,'invalid');return;
      }
      if(room.closed&&room.invited&&!room.game){
        room.results=[{withdraw:true,match:room.match,from:room.players[0].id}];
        delete room.invited;
      }
      await this.save(room);this.broadcast(room);
    });
  }
  webSocketClose(socket,code){try{socket.close(code===1000?1000:1001)}catch{}}
  webSocketError(socket){try{socket.close(1011)}catch{}}
  alarm(){
    return this.ctx.blockConcurrencyWhile(async()=>{
      if(await this.storage.get('directory'))return purgeSocial(this.storage,this.changed);
      const room=await this.current();
      if(room?.results?.length)await this.flush(room);
    });
  }
}
