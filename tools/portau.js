(() => {
  'use strict';
  const $=id=>document.getElementById('pt'+id);
  const model=window.portauGame, names=['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
  const suits=['♠','♥','♦','♣'];
  const resultDialog=$('ResultDialog'),rulesDialog=$('RulesDialog');
  let resultDismissed=false;
  let words,solo=null,state=null,online=false,pending=false,leaving=false,notice='',roomCode='',chosen=null,clockOffset=0,botTimer;
  const visible=()=>document.documentElement.dataset.calculatorView==='portau';
  let availability='checking',probe=null;
  async function checkLobbies(){
    if(!visible()||state||conn.saved||probe)return;
    availability='checking';notice='';render();
    probe=conn.available();
    availability=await probe?'ready':'unavailable';probe=null;render();
  }
  const conn=window.portauConnection(change=>{
    if(change.reset){reset();if(change.status==='failed')availability='unavailable';notice=change.status;render();return}
    if(change.state){
      if(change.state.revision!==state?.revision)chosen=null;
      state=change.state;pending=false;
      if(leaving&&state.closed){reset();render();return}
    }
    if(change.now)clockOffset=change.now-Date.now();
    if(change.code&&change.code!==roomCode){clearCopy();roomCode=change.code}
    online=change.online;notice=change.status;
    render();
  });
  function reset(){
    clearCopy();
    clearTimeout(botTimer);conn.clear();solo=null;state=null;online=false;
    pending=false;leaving=false;roomCode='';chosen=null;notice='';
    if(availability==='checking'&&!probe)queueMicrotask(checkLobbies);
  }
  function cardText(card){return card>=52?words.joker:names[card%13]+' '+suits[Math.floor(card/13)]}
  function allowed(card,slot,board){
    if(card===null)return false;
    const rank=model.rank(card);
    return (rank===13||rank===slot)&&(board[slot]===null||(rank!==13&&model.rank(board[slot])===13));
  }
  function clock(){
    clearTimeout(clockTimer);
    const deadline=!solo&&state?.game?.deadline;
    const remaining=deadline?Math.max(0,deadline-Date.now()-clockOffset):0;
    const text=deadline?Math.ceil(remaining/1000)+' s':'';
    if($('Clock').textContent!==text)$('Clock').textContent=text;
    // A solo match, idle lobby or hidden tab needs no countdown.
    if(remaining&&visible()&&!document.hidden)clockTimer=setTimeout(clock,remaining%1000||1000);
  }
  function hand(host,cards,mine,turn){
    host.replaceChildren();
    for(const card of cards){
      const el=document.createElement(mine?'button':'span');
      el.className='pt-face';el.textContent=cardText(card);
      if(mine){
        el.type='button';el.dataset.card=card;el.disabled=!turn;
        el.setAttribute('aria-pressed',String(card===chosen));
        el.onclick=()=>{chosen=card;render();$('Hand').querySelector('[data-card="'+card+'"]')?.focus()};
      }
      host.append(el);
    }
  }
  function board(g,turn){
    const host=$('Board');host.replaceChildren();
    g.board.forEach((card,slot)=>{
      const el=document.createElement('button'),caption=document.createElement('small');
      el.type='button';el.dataset.slot=slot;caption.textContent=names[slot];
      const value=document.createElement('span');
      value.className='pt-value';
      if(card!==null&&model.rank(card)===13)value.classList.add('pt-joker');
      value.textContent=card===null?'·':cardText(card);
      el.append(caption,value);
      el.disabled=!turn||!allowed(chosen,slot,g.board);
      el.classList.toggle('pt-empty',card===null);el.classList.toggle('pt-target',!el.disabled);
      el.onclick=()=>act({type:'play',card:chosen,slot});host.append(el);
    });
  }
  function renderResult(g,seat){
    $('ViewResult').hidden=!g?.reason;
    if(!g?.reason)resultDismissed=false;
    if(!g?.reason||!visible()){
      if(resultDialog.open)resultDialog.close();
      return;
    }
    const again=$('Again'),requested=state.ready[seat];
    const invited=!solo&&!state.closed&&!requested&&state.ready[1-seat];
    $('ResultTitle').textContent=words[g.winner===-1?'draw':g.winner===seat?'win':'lose'];
    $('ResultMine').textContent=g.scores[seat];
    $('ResultOther').textContent=g.scores[1-seat];
    $('ResultOpponent').textContent=words[solo?'cpu':'opponent'];
    const reason=g.reason==='timeout'||g.reason==='left'?words[g.reason]:'';
    $('ResultReason').textContent=reason;
    $('ResultReason').hidden=!reason;
    const status=state.closed?words.closed:!solo&&!online?words[notice]:requested?words.rematchWait:invited?words.wants:'';
    $('ResultStatus').textContent=status||'';
    $('ResultLeave').disabled=pending&&online;
    again.disabled=state.closed||pending||(!solo&&!online)||requested;
    again.classList.toggle('pt-rematch-requested',invited&&!again.disabled);
    if(invited){
      again.title=words.wants;
      again.setAttribute('aria-describedby','ptResultStatus');
    }else{
      again.removeAttribute('title');
      again.removeAttribute('aria-describedby');
    }
    if(!resultDialog.open&&!resultDismissed){
      if(rulesDialog.open)rulesDialog.close();
      resultDialog.showModal();
    }
  }
  function render(){
    const language=window.portauWords[window.codexResolvedLanguage?.()]||window.portauWords.en;
    if(language!==words){
      words=language;
      document.querySelectorAll('#portauApp [data-pt]').forEach(el=>el.textContent=words[el.dataset.pt]);
    }
    const inRoom=!!(state||conn.saved),g=state?.game,seat=state?.seat??0;
    $('Menu').hidden=inRoom;$('Room').hidden=!inRoom;$('Table').hidden=!g;
    $('Create').hidden=$('Join').hidden=availability!=='ready';
    $('Retry').hidden=availability!=='unavailable';
    $('RoomName').textContent=solo?words.single:roomCode?words.code+' · '+roomCode:'';
    if(g)$('RoomName').textContent+=' · '+words.round+' '+state.round;
    $('Copy').hidden=!roomCode||!!solo;
    $('Leave').disabled=pending&&online;
    $('Leave').textContent=words[state?.closed||!state?'menu':'leave'];
    $('Status').textContent=words[notice]||(!inRoom?words[availability]||'':!g&&state?words[state.closed?'closed':'waiting']:'');
    renderResult(g,seat);clock();
    if(!g)return;
    const myTurn=(!!solo||online)&&!pending&&!g.reason&&g.turn===seat;
    $('Opponent').textContent=words[solo?'cpu':'opponent'];
    $('OtherScore').textContent=g.scores[1-seat];$('MyScore').textContent=g.scores[seat];
    $('Turn').textContent=g.reason?words[g.winner===-1?'draw':g.winner===seat?'win':'lose']:words[g.turn===seat?'mine':'theirs'];
    hand($('OtherHand'),g.hands[1-seat],false,false);
    hand($('Hand'),g.hands[seat],true,myTurn);board(g,myTurn);
    $('Hint').textContent=g.reason?words[g.reason==='timeout'?'timeout':g.reason==='left'?'left':'']||'':myTurn?words.hint:'';
    $('Trade').hidden=!!g.reason;$('Trade').textContent=words.trade+' · '+g.trades[seat];
    $('Trade').disabled=!myTurn||chosen===null||g.trades[seat]===0||g.scores[seat]===0||g.fresh.includes(chosen);
    $('TradeAll').hidden=!myTurn||g.hands[seat].some(card=>model.playable(g.board,card));
  }
  function soloState(){
    state=model.view(solo,0);chosen=null;notice='';render();scheduleBot();
  }
  function scheduleBot(){
    clearTimeout(botTimer);
    if(!visible()||!solo||solo.game.reason||solo.game.turn!==1)return;
    botTimer=setTimeout(()=>{
      const cmd=window.portauBot(model.view(solo,1).game,1);
      model.command(solo,1,{...cmd,round:solo.round,revision:solo.revision},0);
      soloState();
    },450);
  }
  function act(action){
    if(!state||pending)return;
    const cmd={...action,round:state.round,revision:state.revision};
    if(solo){
      if(model.command(solo,0,cmd,0)&&action.type==='rematch')
        model.command(solo,1,cmd,0);
      soloState();return;
    }
    if(conn.send(cmd)){pending=true;render()}
  }
  $('Solo').onclick=()=>{
    reset();solo=model.lobby('human',0);solo.tokens[1]='computer';model.start(solo,0);soloState();
  };
  $('Create').onclick=()=>conn.connect('create');
  $('Retry').onclick=checkLobbies;
  $('Rules').onclick=()=>rulesDialog.showModal();
  $('Rules').hidden=false;
  $('CloseRules').onclick=()=>rulesDialog.close();
  $('ViewResult').onclick=()=>{resultDismissed=false;render()};
  resultDialog.addEventListener('cancel',event=>{
    event.preventDefault();resultDismissed=true;resultDialog.close();$('ViewResult').focus();
  });
  // The isolated calculator does not permit form submissions.
  $('Code').onkeydown=e=>{
    if(e.key==='Enter'&&!e.isComposing&&!e.repeat){e.preventDefault();$('JoinButton').click()}
  };
  $('JoinButton').onclick=()=>{
    const code=$('Code').value.trim().toUpperCase();
    if(!/^[A-HJ-NP-Z2-9]{8}$/.test(code)){notice='badCode';render();$('Code').focus();return}
    conn.connect('join',code);
  };
  let copyTimer,copyAttempt=0;
  function clearCopy(){
    copyAttempt++;
    clearTimeout(copyTimer);
    $('Manual').hidden=true;
    $('ManualCode').value='';
    if(words)$('Copy').textContent=words.copy;
  }
  $('ManualCode').onclick=()=> $('ManualCode').select();
  $('Copy').onclick=async()=>{
    if(!roomCode||solo)return;
    clearCopy();
    const attempt=copyAttempt;
    try{
      await window.codexCopyText(roomCode);
      if(attempt!==copyAttempt)return;
      $('Copy').textContent=words.copied;
      copyTimer=setTimeout(clearCopy,2000);
    }catch{
      if(attempt!==copyAttempt)return;
      $('Manual').hidden=false;
      const field=$('ManualCode');
      field.value=roomCode;
      field.focus();field.select();
    }
  };
  function leave(){
    if(!solo&&state&&!state.closed&&online){
      leaving=true;act({type:'leave'});
    }else{reset();render()}
  }
  $('Leave').onclick=$('ResultLeave').onclick=leave;
  $('Trade').onclick=()=>act({type:'trade',card:chosen});
  $('TradeAll').onclick=()=>act({type:'tradeAll'});
  $('Again').onclick=()=>act({type:'rematch'});
  let clockTimer;
  function watch(){
    if(visible()){if(!solo)conn.resume();checkLobbies();scheduleBot()}
    else{if(rulesDialog.open)rulesDialog.close();conn.pause();clearTimeout(botTimer);online=false}
    render();
  }
  document.addEventListener('codex-language-changed',render);
  document.addEventListener('calculator-view-change',watch);
  document.addEventListener('visibilitychange',clock);
  window.addEventListener('pagehide',()=>{conn.pause();clearTimeout(botTimer);clearTimeout(clockTimer)});
  window.addEventListener('pageshow',watch);
  window.addEventListener('online',checkLobbies);
  watch();
})();
