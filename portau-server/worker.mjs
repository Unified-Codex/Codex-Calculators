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
    if(url.pathname==='/health' && request.method==='GET')return json({service:'portau'},200,headers);
    if(!allowed)return json({error:'denied'},403,headers);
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

export class PortauRoom {
  constructor(ctx){this.ctx=ctx;this.storage=ctx.storage}
  async save(room){
    const when=room.expires || room.game.deadline;
    await Promise.all([this.storage.put('room',room),this.storage.setAlarm(when)]);
  }
  send(socket,room,seat,problem){
    try{socket.send(JSON.stringify({state:view(room,seat),now:Date.now(),error:problem}))}catch{}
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
      await Promise.all([this.storage.delete('room'),this.storage.deleteAlarm()]);
      return null;
    }
    if(expire(room,now)){await this.save(room);this.broadcast(room)}
    return room;
  }
  fetch(request){
    return this.ctx.blockConcurrencyWhile(async()=>{
      const op=new URL(request.url).pathname.split('/').pop();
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
        if(room.tokens[1])return error('full',409);
        room.tokens[1]=token;seat=1;start(room,Date.now());await this.save(room);this.broadcast(room);
      }
      if(seat<0)return error('denied',403);
      if(op!=='connect')return json({state:view(room,seat),now:Date.now()});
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
      const {seat,active}=socket.deserializeAttachment();
      if(!active)return;
      if(typeof raw!=='string'||raw.length>512){socket.close(1008,'invalid message');return}
      let cmd;
      try{cmd=JSON.parse(raw)}catch{}
      const room=await this.current();
      if(!room)return;
      if(!cmd||typeof cmd!=='object'||!command(room,seat,cmd,Date.now())){
        this.send(socket,room,seat,'invalid');return;
      }
      await this.save(room);this.broadcast(room);
    });
  }
  webSocketClose(socket,code){try{socket.close(code===1000?1000:1001)}catch{}}
  webSocketError(socket){try{socket.close(1011)}catch{}}
  alarm(){return this.ctx.blockConcurrencyWhile(()=>this.current())}
}
