import assert from 'node:assert/strict';
import {command,expire,lobby,move,playable,points,rank,start,TURN_MS,view} from '../portau-server/game.mjs';
import '../tools/portau-bot.js';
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
