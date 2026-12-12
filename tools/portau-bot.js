(() => {
  'use strict';
  const {rank,points}=globalThis.portauGame;
  function options(board,hand){
    const plays=[];
    for(const card of hand){
      const r=rank(card);
      for(let slot=0;slot<board.length;slot++){
        if(r!==13 && r!==slot)continue;
        const occupied=board[slot];
        if(occupied!==null && (r===13 || rank(occupied)!==13))continue;
        plays.push({card,slot,gain:occupied===null?points(board,slot):0});
      }
    }
    return plays;
  }
  // Evaluate the reply from the visible opposing hand, as a human player can.
  globalThis.portauBot=function(game,seat){
    let best=-Infinity,choice=null;
    for(const play of options(game.board,game.hands[seat])){
      const board=game.board.slice();
      const steal=board[play.slot]!==null;
      board[play.slot]=play.card;
      const reply=options(board,game.hands[1-seat]);
      const value=play.gain-.65*Math.max(0,...reply.map(p=>p.gain))+(steal?1:0)-(rank(play.card)===13?.25:0);
      if(value>best){best=value;choice={type:'play',card:play.card,slot:play.slot}}
    }
    return choice||{type:'tradeAll'};
  };
})();
