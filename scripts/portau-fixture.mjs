// Private, in-memory bindings for exercising the real directory and room logic.
import {PortauRoom} from '../portau-server/worker.mjs';
function memory(){
  const data=new Map();
  let alarm=null;
  return {
    get:key=>structuredClone(data.get(key)),
    put(key,value){
      if(typeof key==='string')data.set(key,structuredClone(value));
      else for(const [k,v] of Object.entries(key))this.put(k,v);
    },
    delete(keys){for(const key of [keys].flat())data.delete(key)},
    list:({prefix,limit=Infinity})=>new Map([...data.keys()].sort().filter(k=>k.startsWith(prefix))
      .slice(0,limit).map(k=>[k,structuredClone(data.get(k))])),
    getAlarm:()=>alarm,setAlarm:t=>{alarm=t},deleteAlarm:()=>{alarm=null},
    transaction(fn){return fn(this)}
  };
}
export function bindings(){
  const rooms=new Map();
  const namespace={idFromName:name=>name,getByName:get,get};
  function get(name){
    if(!rooms.has(name)){
      const sockets=[];
      const ctx={storage:memory(),blockConcurrencyWhile:fn=>fn(),getWebSockets:()=>sockets};
      rooms.set(name,new PortauRoom(ctx,{ROOMS:namespace}));
    }
    return rooms.get(name);
  }
  return namespace;
}

export async function wireGame(context,site,rooms){
  const seats=new Map(),host='codex-portau.unified-codex.workers.dev';
  const headers={'access-control-allow-origin':site,
    'access-control-allow-methods':'GET, POST, OPTIONS','access-control-allow-headers':'Authorization'};
  await context.route('https://'+host+'/health',r=>r.fulfill({headers,json:{service:'portau'}}));
  await context.route('https://'+host+'/rooms/*/{resume,join}',async route=>{
    const req=route.request();
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
    const code=new URL(req.url()).pathname.split('/')[2];
    const res=await rooms.get(code).fetch(new Request(req.url(),{method:'POST',headers:req.headers()}));
    const json=await res.json();
    if(res.ok)seats.set(code,json.state.seat);
    await route.fulfill({status:res.status,headers,json});
  });
  await context.routeWebSocket('wss://'+host+'/rooms/*/connect',async ws=>{
    const code=new URL(ws.url()).pathname.split('/')[2],room=rooms.get(code),seat=seats.get(code);
    const socket={deserializeAttachment:()=>({active:true,seat}),send:message=>ws.send(message)};
    room.ctx.getWebSockets().push(socket);
    ws.onMessage(async raw=>{
      await room.webSocketMessage(socket,raw);
      if(room.storage.get('room')?.results?.length)await room.alarm();
    });
    room.send(socket,await room.current(),seat);
  });
}
