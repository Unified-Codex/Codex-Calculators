// This entry point runs only in the network-disabled workerd test service.
import worker from './worker.mjs';
export {PortauRoom} from './worker.mjs';

const check=(condition,message)=>{if(!condition)throw Error(message)};
export default {async test(_controller,env){
  const send=async(letter,action,name,fields={})=>{
    const response=await env.ROOMS.getByName('social:v1').fetch(new Request('https://private/social',{
      method:'POST',body:JSON.stringify({id:letter.repeat(43),action,name,...fields})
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
  await send('c','claim','Third_Player');
  const events=(ticket,origin='https://unified-tools.com')=>worker.fetch(new Request('https://game.example/events',{
    headers:{Origin:origin,Upgrade:'websocket','Sec-WebSocket-Protocol':'portau-events, '+ticket}
  }),env);
  const connect=async letter=>{
    const {ticket}=await send(letter,'watch');
    check((await events(ticket,'https://unified-codex.github.io')).status===403,'old site accessed subscriptions');
    const {webSocket:socket}=await events(ticket);
    check(socket,'missing event socket');
    const messages=[];
    socket.addEventListener('message',e=>{messages.push(e.data)});
    socket.accept();
    check((await events(ticket)).status===403,'ticket replay');
    return {socket,messages};
  };
  const waitFor=async(sub,count)=>{
    for(let i=0;i<60&&sub.messages.length<count;i++)await new Promise(resolve=>setTimeout(resolve,25));
    check(sub.messages.length===count&&sub.messages[0]==='ready'&&
      sub.messages.slice(1).every(item=>item==='changed'),'unexpected or missing Portau event');
  };
  const a=await connect('a'),b=await connect('b'),c=await connect('c');
  await waitFor(b,1);
  await send('a','request','ember_07');await waitFor(b,2);
  await send('b','accept','Nova_14');await waitFor(a,3);
  const {seat:host}=await send('a','invite','Ember_07');
  await waitFor(b,4);
  const payload='RV1-OCyCnlNvbWEgUHJpbWU1PQ';
  await send('a','sendShare','Ember_07',{kind:'riven',payload});
  await waitFor(b,5);
  const {inbox}=await send('b','inbox');
  check(inbox.length===1&&inbox[0].from==='Nova_14'&&!('payload' in inbox[0]),'unexpected inbox');
  const ref={shareId:inbox[0].id};
  const {share}=await send('b','reviewShare',undefined,ref);
  check(share.payload===payload&&share.from==='Nova_14','private share preview failed');
  check((await send('c','inbox')).inbox.length===0,'unrelated profile received a share');
  await send('b','finishShare',undefined,ref);
  await waitFor(b,6);
  check((await send('b','inbox')).inbox.length===0,'accepted share stayed pending');
  console.log('Friend inbox delivery, preview and acknowledgement passed.');
  await waitFor(c,1);
  for(const sub of [a,b,c])sub.socket.close(1000,'done');
  console.log('Live request, acceptance and invite signals passed. Single-use tickets and unrelated account isolation passed.');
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
