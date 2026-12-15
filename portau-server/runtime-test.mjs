// This entry point runs only in the network-disabled workerd test service.
import worker from './worker.mjs';
export {PortauRoom} from './worker.mjs';

const check=(condition,message)=>{if(!condition)throw Error(message)};
export default {async test(_controller,env){
  const send=async(letter,action,name)=>{
    const response=await env.ROOMS.getByName('social:v1').fetch(new Request('https://private/social',{
      method:'POST',body:JSON.stringify({id:letter.repeat(43),action,name})
    }));
    const data=await response.json();
    check(response.ok&&!data.problem,action+' failed');
    return data;
  };
  const play=(seat,op=seat.op)=>worker.fetch(new Request('https://game.example/rooms/'+seat.code+'/'+op,{
    method:op==='connect'?'GET':'POST',
    headers:{Origin:'https://unified-tools.com',...(op==='connect'?
      {Upgrade:'websocket','Sec-WebSocket-Protocol':'portau, '+seat.token}:{Authorization:'Bearer '+seat.token})}
  }),env);
  await send('a','claim','Nova_14');await send('b','claim','Ember_07');
  await send('a','request','ember_07');await send('b','accept','Nova_14');
  const {seat:host}=await send('a','invite','Ember_07');
  check((await play(host)).ok,'host could not resume the reserved seat');
  check((await play({...host,token:'0'.repeat(32)},'join')).status===409,'reserved seat was open');
  const {seat:friend}=await send('b','join','Nova_14');
  const {state}=await (await play(friend)).json();
  check(state.game&&state.players[1]==='Ember_07','friend could not start match');
  const {webSocket}=await play(host,'connect');
  check(webSocket,'missing game socket');
  webSocket.accept();
  webSocket.send(JSON.stringify({type:'leave',revision:state.revision,round:state.round}));
  let stats;
  for(let i=0;i<16;i++){
    await new Promise(resolve=>setTimeout(resolve,250));
    stats=(await send('b','list')).profile.stats;
    if(stats.wins)break;
  }
  webSocket.close(1000,'done');
  check(stats.wins===1&&stats.streak===1,'room alarm did not deliver the verified win');
  await send('a','delete');
  check(!(await send('b','list')).profile.friends.length,'friend link survived account deletion');
  console.log('Native Portau reservations, private bindings, SQLite, socket, result alarm and deletion passed.');
}};
