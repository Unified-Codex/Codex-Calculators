import './check-portau-social.mjs';
import {bindings} from './portau-fixture.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {command,expire,lobby,move,playable,points,rank,start,TURN_MS,view} from '../portau-server/game.mjs';
import worker,{PortauRoom} from '../portau-server/worker.mjs';
import '../tools/portau-bot.js';
{
  const pages='https://unified-codex.github.io',root='https://unified-tools.com';
  const storage=new Map(),bindings=[];
  const isolated=new PortauRoom({blockConcurrencyWhile:fn=>fn(),getWebSockets:()=>[],
    storage:{get:key=>structuredClone(storage.get(key)),put:(key,value)=>storage.set(key,structuredClone(value)),setAlarm(){}}});
  const env={ROOMS:{idFromName:name=>name,get(name){
    bindings.push(name);
    return {fetch:req=>req.headers.has('Upgrade')?new Response('socket accepted'):isolated.fetch(req)};
  }}};
  const request=(origin,op,token='a'.repeat(32),method=op==='connect'?'GET':'POST')=>
    worker.fetch(new Request('https://fixture.invalid/rooms/ABCD2345/'+op,{method,
      headers:{...(origin?{Origin:origin}:{}),...(op==='connect'?
        {Upgrade:'websocket','Sec-WebSocket-Protocol':'portau, '+token}:{Authorization:'Bearer '+token})}}),env);
  for(const origin of [undefined,'null','http://localhost:8799',root+'/',root+'.invalid',root+':8443',
    'http://unified-tools.com','https://www.unified-tools.com','https://preview.unified-codex.workers.dev']){
    for(const [op,method] of [['create','OPTIONS'],['join','POST'],['connect','GET']]){
      const denied=await request(origin,op,undefined,method);
      assert.equal(denied.status,403);assert.equal(denied.headers.get('Access-Control-Allow-Origin'),null);
    }
  }
  for(const origin of [pages,root]){
    const preflight=await request(origin,'join',undefined,'OPTIONS');
    assert.equal(preflight.status,204);assert.equal(preflight.headers.get('Access-Control-Allow-Origin'),origin);
    assert.equal(preflight.headers.get('Vary'),'Origin');
    assert.equal((await request(origin,'connect','invalid')).status,403);
  }
  assert.equal(bindings.length,0);
  for(const [origin,op,token] of [[pages,'create','a'],[root,'join','b'],[pages,'resume','a'],[root,'resume','b'],
    [pages,'connect','a'],[root,'connect','b']]){
    const response=await request(origin,op,token.repeat(32));
    assert.equal(response.status,200);assert.equal(response.headers.get('Access-Control-Allow-Origin'),origin);
    if(op!=='connect')assert((await response.json()).state);
  }
  assert.deepEqual(bindings,Array(6).fill('ABCD2345'));
  assert.equal((await request(root,'resume','c'.repeat(32))).status,403,'Origins cannot replace seat credentials');
  console.log('Portau cross-site play, room isolation and origin checks passed.');
}
const board=Array(13).fill(null);
board[2]=2;board[8]=8;
assert.deepEqual([0,4,5,10].map(slot=>points(board,slot)),[2,4,7,2]);
const room=lobby('a',0);room.tokens[1]='b';start(room,0);
const g=room.game,seat=g.turn;
g.board=board.slice();g.hands[seat]=[5,52,8,9];g.scores[seat]=2;
const act=(action)=>command(room,seat,{round:room.round,revision:room.revision,...action},0);
assert(!act({type:'play',card:5,slot:6}));
assert(!act({type:'tradeAll'}));
assert(act({type:'trade',card:9}));
const fresh=g.fresh[0];assert(!act({type:'trade',card:fresh}));
assert.equal(g.scores[seat],1);assert.equal(g.trades[seat],3);
assert(act({type:'play',card:5,slot:5}));
assert.equal(g.scores[seat],8);
g.board[4]=52;g.hands[g.turn][0]=4;
const other=g.turn,before=g.scores[other];
assert(move(g,other,{type:'play',card:4,slot:4},0));
assert.equal(g.hands[other][0],52);assert.equal(g.scores[other],before);
assert(!expire(room,TURN_MS-1));assert(expire(room,TURN_MS));assert.equal(g.reason,'timeout');
assert(!('tokens' in view(room,0)));assert(!('pile' in view(room,0).game));
function vote(who,round=room.round){return command(room,who,{type:'rematch',round},TURN_MS)}
assert(vote(0));assert(!vote(0));assert(vote(1));assert(!vote(0,1));assert.equal(room.round,2);
assert.deepEqual(room.game.scores,[0,0]);
for(let round=0;round<150;round++){
  const r=lobby('a',0);start(r,0);let turns=0;
  while(!r.game.reason){
    const g=r.game,s=g.turn,rev=r.revision;
    assert(++turns<300,'game must finish');
    const cards=[...g.pile,...g.discard,...g.board.filter(x=>x!==null),...g.hands.flat()];
    assert.equal(cards.length,56);assert.equal(new Set(cards).size,56);
    const cmd={...globalThis.portauBot(view(r,s).game,s),round:r.round,revision:rev};
    if(cmd.type==='tradeAll')assert(!g.hands[s].some(c=>playable(g.board,c)));
    assert(!command(r,1-s,cmd,0));assert(command(r,s,cmd,0));assert(!command(r,s,cmd,0));
  }
  assert(r.game.board.every((card,i)=>rank(card)===i||rank(card)===13));
}
console.log('Portau scoring, trades, joker recovery, timer, rematches and 150 computer matches passed.');

// A mobile connection can stop carrying messages without closing its socket.
// Simulate a silent handshake and an unacknowledged play without real network I/O.
{
  const requests=[],sockets=[],changes=[],timers=new Set(),storage=new Map();
  class Socket {
    static OPEN=1;
    readyState=1;
    sent=[];
    constructor(){sockets.push(this)}
    send(msg){this.sent.push(msg)}
    close(){this.readyState=3}
    state(revision){this.onmessage({data:JSON.stringify({state:{revision}})})}
  }
  const window={};
  runInNewContext(readFileSync(new URL('../tools/portau-connection.js',import.meta.url),'utf8'),{
    window,document:{querySelector:()=>({content:'https://fixture.invalid'})},WebSocket:Socket,
    sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
    crypto,AbortSignal,setTimeout:(fn,ms)=>{const t={fn,ms};timers.add(t);return t},
    clearTimeout:t=>timers.delete(t),
    fetch:async url=>{requests.push(url.split('/').at(-1));return {ok:true,json:()=>({state:{revision:1}})}}
  });
  async function tick(){
    assert.equal(timers.size,1,'Exactly one recovery timer expected');
    const [timer]=timers;
    assert(timer.ms>0&&timer.ms<TURN_MS);
    timers.delete(timer);await timer.fn();
  }
  const conn=window.portauConnection(change=>changes.push(change));
  conn.connect('join','ABCD2345');
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(sockets.length,1);
  await tick();
  assert.equal(sockets[0].readyState,3);
  await tick();
  sockets[1].state(1);
  assert.equal(timers.size,0,'No idle polling');
  assert(conn.send({type:'play',card:1,slot:1,round:1,revision:1}));
  await tick();
  assert.equal(changes.at(-1).online,false);
  await tick();
  sockets[2].state(2);
  sockets[1].state(1);
  assert.equal(changes.at(-1).state.revision,2,'Late messages from the old socket must be ignored');
  assert.deepEqual(requests,['join','resume','resume']);
  assert.equal(sockets.flatMap(s=>s.sent).length,1,'A lost acknowledgement must not replay a move');
  assert(conn.send({type:'leave',round:1,revision:2}));
  conn.pause();
  assert.equal(timers.size,0);
  assert(conn.saved);
  conn.resume();
  await new Promise(resolve=>setImmediate(resolve));
  sockets[3].state(3);
  sockets[3].onclose({code:4004});
  assert(!conn.saved&&changes.at(-1).reset);
  assert.equal(timers.size,0);
  console.log('Portau stalled handshake, lost acknowledgement, pause, resume and expiry passed.');
}

{
  const rooms=bindings(),dir=rooms.get('social:v1');
  const call=async(letter,action,name)=>(await dir.fetch(new Request('https://private/social',{
    method:'POST',body:JSON.stringify({id:letter.repeat(43),action,name})
  }))).json();
  const first=(action,name)=>call('a',action,name),second=(action,name)=>call('b',action,name);
  await first('claim','Alice');await second('claim','Bruce');
  await first('request','Bruce');await second('accept','Alice');
  const {seat:abandoned}=await first('invite','Bruce');
  const waiting=rooms.get(abandoned.code);
  await waiting.webSocketMessage({deserializeAttachment:()=>({seat:0,active:true})},
    JSON.stringify({type:'leave',round:0,revision:0}));
  await waiting.alarm();
  assert.deepEqual((await second('list')).profile.invites,[]);
  const {seat:a}=await first('invite','Bruce');
  const room=rooms.get(a.code);
  const enter=(token,op='join')=>worker.fetch(new Request('https://game.example/rooms/'+a.code+'/'+op,{
    method:'POST',headers:{Authorization:'Bearer '+token,Origin:'https://unified-tools.com'}
  }),{ROOMS:rooms});
  assert.equal((await enter('e'.repeat(32))).status,409);
  assert.equal((await enter(a.token,a.op)).status,200);
  for(const path of ['social','reserve','check','cancel','result']){
    const response=await worker.fetch(new Request('https://game.example/'+path,{
      method:'POST',headers:{Origin:'https://unified-tools.com'}
    }),{ROOMS:rooms});
    assert.equal(response.status,404);
  }
  const {seat:b}=await second('join','Alice');
  const {state}=await (await enter(b.token,b.op)).json();
  assert.deepEqual(state.players,['Alice','Bruce']);
  assert(!JSON.stringify(state).includes(a.token));
  assert(!JSON.stringify(state).includes('b'.repeat(43)));
  // A rematch, a duplicate alarm and a forfeit must credit exactly two rounds.
  const send=async(seat,cmd)=>room.webSocketMessage({deserializeAttachment:()=>({seat,active:true})},
    JSON.stringify({...cmd,round:room.storage.get('room').round,revision:room.storage.get('room').revision}));
  let turns=0;
  while(!room.storage.get('room').game.reason){
    assert(++turns<200);
    const {game}=room.storage.get('room');
    await send(game.turn,globalThis.portauBot(game,game.turn));
  }
  const finished=room.storage.get('room').game;
  await send(0,{type:'rematch'});await send(1,{type:'rematch'});
  await send(1,{type:'leave'});
  const fetch=dir.fetch.bind(dir);
  dir.fetch=async req=>{await fetch(req);throw Error('lost reply')};
  await room.alarm();dir.fetch=fetch;
  const retry=room.storage.get('room');
  assert(retry.retryAt);retry.expires=Date.now()-1;room.storage.put('room',retry);
  await room.alarm();
  assert(room.storage.get('room').retiring);
  assert.equal((await enter(a.token,'resume')).status,403);
  await room.alarm();await room.alarm();
  assert.equal(room.storage.get('room'),undefined);
  const result=(await first('list')).profile.stats;
  assert.equal(result.points,finished.scores[0]);
  assert.equal(result.wins+result.losses+result.draws,2);
  assert.equal(result.streak,finished.winner===0?2:1);
  assert.equal((await second('list')).profile.stats.streak,0);
  console.log('Private reservations, verified scores, lost result replies and win streaks passed.');
}
