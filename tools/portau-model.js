(() => {
'use strict';
const TURN_MS=60000;
const LOBBY_MS=30*60000;
const END_MS=15*60000;
const rank=id=>id<52?id%13:13;
const pick=n=>Math.floor(crypto.getRandomValues(new Uint32Array(1))[0]/4294967296*n);
function shuffle(cards){
  for(let i=cards.length-1;i>0;i--){
    const j=pick(i+1);
    [cards[i],cards[j]]=[cards[j],cards[i]];
  }
  return cards;
}
function draw(g){
  if(!g.pile.length)g.pile=shuffle(g.discard.splice(0));
  return g.pile.pop();
}
function newGame(now){
  const pile=shuffle(Array.from({length:56},(_,i)=>i));
  const g={pile,discard:[],board:Array(13).fill(null),hands:[[],[]],scores:[0,0],
    trades:[4,4],fresh:[],turn:pick(2),deadline:now+TURN_MS,winner:null,reason:null};
  const opening=pile.splice(pile.findIndex(card=>rank(card)<13),1)[0];
  g.board[rank(opening)]=opening;
  for(let i=0;i<4;i++)for(const hand of g.hands)hand.push(draw(g));
  return g;
}
function points(board,slot){
  let left=slot-1,right=slot+1;
  while(left>=0&&board[left]===null)left--;
  while(right<13&&board[right]===null)right++;
  if(left<0||right===13)return 2;
  return slot-left===right-slot?7:4;
}
function playable(board,card){
  const r=rank(card);
  return r===13?board.includes(null):board[r]===null||rank(board[r])===13;
}
function finish(g,winner,reason){
  g.winner=winner;g.reason=reason;g.deadline=0;
}
function endTurn(g,now){
  g.turn=1-g.turn;g.fresh=[];g.deadline=now+TURN_MS;
}
// Invalid commands leave the state untouched. The room checks the round and revision first.
function move(g,seat,cmd,now){
  if(g.reason||seat!==g.turn||now>=g.deadline)return false;
  const hand=g.hands[seat],index=hand.indexOf(cmd.card);
  if(cmd.type==='tradeAll'){
    if(hand.some(card=>playable(g.board,card)))return false;
    g.discard.push(...hand.splice(0));
    for(let i=0;i<4;i++)hand.push(draw(g));
    endTurn(g,now);return true;
  }
  if(index<0)return false;
  if(cmd.type==='trade'){
    if(g.trades[seat]<=0||g.scores[seat]<1||g.fresh.includes(cmd.card))return false;
    const replacement=draw(g);g.discard.push(cmd.card);hand[index]=replacement;
    g.fresh.push(replacement);g.scores[seat]--;g.trades[seat]--;return true;
  }
  const slot=cmd.slot,r=rank(cmd.card);
  if(cmd.type!=='play'||!Number.isInteger(slot)||slot<0||slot>12||(r!==13&&r!==slot))return false;
  const prev=g.board[slot];
  if(prev!==null&&(r===13||rank(prev)!==13))return false;
  if(prev===null){
    g.scores[seat]+=points(g.board,slot);
    hand[index]=draw(g);
  }else hand[index]=prev;
  g.board[slot]=cmd.card;
  if(g.board.every(card=>card!==null)){
    const [a,b]=g.scores;
    finish(g,a===b?-1:a>b?0:1,'score');
  }else endTurn(g,now);
  return true;
}
function lobby(token,now){
  return {tokens:[token,null],round:0,revision:0,game:null,ready:[false,false],expires:now+LOBBY_MS,closed:false};
}
function start(room,now){
  room.round++;room.revision++;room.game=newGame(now);room.ready=[false,false];room.expires=0;
}
function expire(room,now){
  if(room?.game&&!room.game.reason&&now>=room.game.deadline){
    finish(room.game,1-room.game.turn,'timeout');room.revision++;room.expires=now+END_MS;
    return true;
  }
  return false;
}
function command(room,seat,cmd,now){
  const g=room.game;
  if(room.closed||cmd.round!==room.round)return false;
  if(cmd.type==='leave'){
    if(g&&!g.reason)finish(g,1-seat,'left');
    room.closed=true;room.revision++;room.expires=now+END_MS;return true;
  }
  if(!g)return false;
  if(cmd.type==='rematch'){
    if(!g.reason||room.ready[seat])return false;
    room.ready[seat]=true;
    if(room.ready.every(Boolean))start(room,now);else room.revision++;
    return true;
  }
  if(cmd.revision!==room.revision||!move(g,seat,cmd,now))return false;
  room.revision++;
  if(g.reason)room.expires=now+END_MS;
  return true;
}
function view(room,seat){
  const {round,revision,closed,ready}=room,g=room.game;
  return {round,revision,closed,ready,seat,game:g&&{
    board:g.board,hands:g.hands,scores:g.scores,turn:g.turn,trades:g.trades,
    fresh:g.turn===seat?g.fresh:[],deadline:g.deadline,winner:g.winner,reason:g.reason
  }};
}
Object.freeze(globalThis.portauGame = {TURN_MS, LOBBY_MS, END_MS, rank, points, playable, move, lobby, start, expire, command, view});
})();
