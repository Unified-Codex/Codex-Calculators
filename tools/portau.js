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
    availability=await probe?'ready':'unavailable';probe=null;
    if(!state)render();
  }
  const conn=window.portauConnection(change=>{
    if(change.reset){reset();if(change.status==='failed')availability='unavailable';notice=change.status;render();return}
    if(change.state){
      if(change.state.revision!==state?.revision)chosen=null;
      if(change.state.closed&&!state?.closed)clearCopy();
      state=change.state;pending=false;
      if(leaving&&state.closed){reset();render();return}
    }
    if(change.now)clockOffset=change.now-Date.now();
    if(change.code&&change.code!==roomCode){clearCopy();roomCode=change.code}
    online=change.online;notice=change.status;
    render();
  });
  const friends=window.portauSocial($('Social'),conn);
  const opponent=()=>state?.players?.[1-state.seat]||words[solo?'cpu':'opponent'];
  function reset(){
    clearEffects();lastFrame=null;botReady=0;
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
    $('Clock').classList.toggle('pt-urgent',!!deadline&&remaining<=10000);
    if($('Clock').textContent!==text)$('Clock').textContent=text;
    // A solo match, idle lobby or hidden tab needs no countdown.
    if(remaining&&visible()&&!document.hidden)clockTimer=setTimeout(clock,remaining%1000||1000);
  }
  function hand(host,cards,mine,turn){
    host.replaceChildren();
    for(const card of cards){
      const el=document.createElement(mine?'button':'span');
      el.dataset.card=card;el.className='pt-face';el.textContent=cardText(card);
      if(mine){
        el.type='button';el.disabled=!turn;
        el.setAttribute('aria-pressed',String(card===chosen));
        el.onclick=e=>{
          if(drag||e.detail&&skipClick===el)return;
          chosen=card;render();$('Hand').querySelector('[data-card="'+card+'"]')?.focus();
        };
      }
      host.append(el);
    }
  }
  // Pointer capture keeps a drag attached to the original button. A short press
  // still reaches its normal click handler, including keyboard activation.
  let drag,skipClick,drop;
  const handArea=$('Hand'),boardArea=$('Board');
  handArea.addEventListener('pointerdown',e=>{
    const button=e.target.closest('button[data-card]:enabled');
    if(!button||drag||!e.isPrimary||e.button!==0)return;
    skipClick=null;
    button.setPointerCapture(e.pointerId);
    drag={button,card:Number(button.dataset.card),id:e.pointerId,x:e.clientX,y:e.clientY};
  });
  function liftCard(d,touch){
    const rect=d.button.getBoundingClientRect(),card=document.createElement('span');
    card.className='pt-floating';
    card.setAttribute('aria-hidden','true');
    card.textContent=d.button.textContent;
    card.style.width=rect.width+'px';card.style.height=rect.height+'px';
    card.style.fontSize=getComputedStyle(d.button).fontSize;
    document.getElementById('portauApp').append(card);
    d.preview=card;d.dx=rect.width/2;d.dy=touch?rect.height+12:rect.height/2;
    skipClick=d.button;
    d.button.classList.add('pt-picked');
    for(const cell of boardArea.children){
      cell.classList.toggle('pt-target',allowed(d.card,Number(cell.dataset.slot),state.game.board));
    }
  }
  function aim(d){
    const cell=document.elementFromPoint(d.x,d.y)?.closest('#ptBoard .pt-target');
    if(cell!==d.target){
      d.target?.classList.remove('pt-drop');
      d.target=cell;
      cell?.classList.add('pt-drop');
    }
  }
  function scrollBoard(d){
    d.frame=0;
    if(d!==drag)return;
    const edge=Math.min(56,innerHeight/6);
    if(d.y>=edge&&d.y<=innerHeight-edge)return;
    const board=boardArea.getBoundingClientRect();
    const dy=d.y<edge?Math.max(-12,Math.min(0,board.top)):Math.min(12,Math.max(0,board.bottom-innerHeight));
    if(!dy)return;
    const old=scrollY;
    window.scrollBy({top:dy,behavior:'instant'});
    if(old===scrollY)return;
    aim(d);
    d.frame=requestAnimationFrame(()=>scrollBoard(d));
  }
  function follow(d,e){
    d.x=e.clientX;d.y=e.clientY;
    d.preview.style.transform='translate3d('+(d.x-d.dx)+'px,'+(d.y-d.dy)+'px,0)';
    aim(d);
  }
  handArea.addEventListener('pointermove',e=>{
    const d=drag;
    if(!d||e.pointerId!==d.id)return;
    if(!d.preview){
      if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<7)return;
      liftCard(d,e.pointerType==='touch');
    }
    follow(d,e);
    if(!d.frame&&(d.y<56||d.y>innerHeight-56))d.frame=requestAnimationFrame(()=>scrollBoard(d));
  });
  function cancelDrag(snap=false){
    const d=drag;
    if(!d)return;
    drag=null;
    if(d.frame)cancelAnimationFrame(d.frame);
    if(d.button.hasPointerCapture(d.id))d.button.releasePointerCapture(d.id);
    if(!d.preview)return;
    d.button.classList.remove('pt-picked');
    d.target?.classList.remove('pt-drop');
    for(const cell of boardArea.children)cell.classList.toggle('pt-target',!cell.disabled);
    if(snap&&!reduced.matches&&d.preview.animate){
      const rect=d.button.getBoundingClientRect();
      const back=d.preview.animate([{transform:d.preview.style.transform},
        {transform:'translate('+rect.left+'px,'+rect.top+'px)',opacity:.3}],{duration:145,easing:'ease-out'});
      back.oncancel=back.onfinish=()=>d.preview.remove();
    }else d.preview.remove();
  }
  handArea.addEventListener('pointerup',e=>{
    const d=drag;
    if(!d||d.id!==e.pointerId)return;
    if(!d.preview){cancelDrag();return}
    follow(d,e);
    const slot=Number(d.target?.dataset.slot);
    if(!d.target||d.button.disabled||!allowed(d.card,slot,state.game.board)){cancelDrag(true);return}
    const origin=d.preview.getBoundingClientRect();
    cancelDrag();
    act({type:'play',card:d.card,slot},origin);
  });
  for(const event of ['pointercancel','lostpointercapture']){
    handArea.addEventListener(event,e=>{if(drag?.id===e.pointerId)cancelDrag()});
  }
  handArea.addEventListener('contextmenu',e=>{if(drag)e.preventDefault()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&drag)cancelDrag(true)});
  window.addEventListener('blur',()=>cancelDrag());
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
  // Solo views share mutable model arrays. Remember what was actually displayed,
  // and only fly a card after the next authoritative revision confirms it.
  let lastFrame,landing,resultTimer,botReady=0;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function placement(g,seat){
    const prev=lastFrame;
    lastFrame=g&&visible()&&!document.hidden&&(solo||online)?{
      round:state.round,revision:state.revision,seat,turn:g.turn,board:g.board.slice(),
      score:g.scores[g.turn],ended:!!g.reason
    }:null;
    if(!prev||!lastFrame||prev.ended||prev.seat!==seat||prev.round!==state.round||
      prev.revision+1!==state.revision||notice==='invalid')return;
    const slot=g.board.findIndex((id,i)=>id!==prev.board[i]);
    if(slot<0||g.board[slot]===null)return;
    const hand=prev.turn===seat?'Hand':'OtherHand';
    const source=$(hand).querySelector('[data-card="'+g.board[slot]+'"]');
    if(!source)return;
    const dragged=prev.turn===seat&&drop?.revision===prev.revision&&drop.round===prev.round&&
      drop.slot===slot&&drop.card===g.board[slot];
    const origin=dragged?(drop.parked?boardArea.children[slot].getBoundingClientRect():drop.origin):source.getBoundingClientRect();
    return {slot,source:origin,dragged,gain:g.scores[prev.turn]-prev.score};
  }
  function clearEffects(){
    clearTimeout(resultTimer);resultTimer=0;
    landing?.classList.remove('pt-landing','pt-hit');landing=null;
    $('Effects').replaceChildren();
  }
  function endEffects(){
    const waiting=resultTimer;
    clearEffects();
    if(waiting&&state?.game?.reason)renderResult(state.game,state.seat);
  }
  function showMove({slot,source,gain,dragged}){
    const cell=$('Board').children[slot],layer=$('Effects'),to=cell.getBoundingClientRect();
    if(!to.width||!source.width)return;
    const area=layer.getBoundingClientRect(),x=to.left-area.left,y=to.top-area.top;
    const cx=x+to.width/2,cy=y+to.height/2,perfect=gain===7;
    const motion=!reduced.matches&&typeof cell.animate==='function';
    const duration=motion?(dragged?(perfect?290:125):(perfect?395:255)):0;
    const effect=(name,left,top,width,height)=>{
      const el=document.createElement('span');el.className=name;
      el.style.left=left+'px';el.style.top=top+'px';
      if(width)el.style.width=width+'px';
      if(height)el.style.height=height+'px';
      layer.append(el);return el;
    };
    const fade=(el,frames,ms)=>{
      const anim=el.animate(frames,{duration:ms,easing:'ease-out',fill:'forwards'});
      anim.onfinish=()=>el.remove();
    };
    landing=cell;
    function land(){
      if(landing!==cell)return;
      cell.classList.remove('pt-landing');
      if(perfect){
        cell.classList.add('pt-hit');
        if(motion){
          cell.animate([{transform:'scale(.9)'},{transform:'scale(1.055)'},{transform:'none'}],{duration:190});
          const size=Math.min(to.width,to.height);
          const ring=effect('pt-burst',cx-size/2,cy-size/2,size,size);
          fade(ring,[{transform:'scale(.65)'},{transform:'scale(2.65)',opacity:0}],420);
          for(let i=0;i<12;i++){
            const spark=effect('pt-spark',cx-2,cy-6),angle='rotate('+i*30+'deg) ';
            fade(spark,[{transform:angle+'translateY(-12px)'},
              {transform:angle+'translateY(-'+(size*.74+20+i%2*17)+'px) scale(.25)',opacity:0}],360+i%3*50);
          }
        }
      }
      if(gain<=0)return;
      const badge=effect('pt-gain'+(perfect?' pt-perfect':''),cx,y);
      badge.textContent=(perfect?words.perfect+'  ':'')+'+'+gain;
      const half=badge.offsetWidth/2;
      badge.style.left=Math.max(half,Math.min(area.width-half,cx))+'px';
      const position='translate(-50%,-100%)';
      if(motion)fade(badge,[{transform:position+' scale(.8)'},{transform:position,offset:.2},
        {transform:position,opacity:1,offset:.68},{transform:'translate(-50%,-135%)',opacity:0}],perfect?760:520);
      else{badge.style.transform=position;setTimeout(()=>badge.remove(),750)}
    }
    if(!duration){land();return}
    const card=effect('pt-flight'+(perfect?' pt-perfect':''),x,y,to.width,to.height);
    card.textContent=cell.querySelector('.pt-value').textContent;
    card.style.fontSize=getComputedStyle(cell.querySelector('.pt-value')).fontSize;
    const dx=source.left+source.width/2-to.left-to.width/2;
    const dy=source.top+source.height/2-to.top-to.height/2;
    const start='translate('+dx+'px,'+dy+'px) scale('+source.width/to.width+','+source.height/to.height+')';
    const lift='translate('+dx*.38+'px,'+(dy*.38-18)+'px) rotate('+(dx>0?-4:4)+'deg)';
    cell.classList.add('pt-landing');
    const flight=card.animate([
      {transform:start,easing:'cubic-bezier(.24,.5,.47,.85)'},
      ...(dragged?[]:[{transform:lift+' scale(1.12)',offset:perfect ? .43 : .5,easing:'ease-out'}]),
      ...(perfect?[{transform:'translateY(-22px) scale(1.38)',offset:.77,easing:'cubic-bezier(.6,0,1,.5)'}]:[]),
      {transform:'none'}
    ],{duration,fill:'both'});
    flight.onfinish=()=>{card.remove();land()};
    flight.oncancel=()=>{card.remove();cell.classList.remove('pt-landing')};
    if(solo)botReady=Date.now()+duration+320;
    if(state.game.reason)resultTimer=setTimeout(()=>{
      resultTimer=0;renderResult(state.game,state.seat);
    },duration+(perfect?485:180));
  }
  function turnOrder(g,seat){
    const side=g.reason?'end':!solo&&!online?'offline':pending?'pending':g.turn===seat?'home':'away';
    $('Table').dataset.turn=side;
    for(const id of ['Home','Away']){
      const active=side===id.toLowerCase();
      $(id).setAttribute('aria-current',String(active));
      $(id+'Order').textContent=side==='home'||side==='away'?words[active?'now':'next']:'';
    }
    const key=g.reason?(g.winner===-1?'draw':g.winner===seat?'win':'lose'):
      side==='offline'?(notice||'reconnect'):side==='pending'?'playing':
      side==='home'?'mine':solo?'cpuTurn':'theirs';
    if($('Turn').textContent!==words[key])$('Turn').textContent=words[key];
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
    $('ResultOpponent').textContent=opponent();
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
    cancelDrag();skipClick=null;
    const language=window.portauWords[window.codexResolvedLanguage?.()]||window.portauWords.en;
    if(language!==words){
      words=language;
      document.querySelectorAll('#portauApp [data-pt]').forEach(el=>el.textContent=words[el.dataset.pt]);
    }
    const inRoom=!!(state||conn.saved),g=state?.game,seat=state?.seat??0;
    friends.show(visible()&&!inRoom);
    $('Menu').hidden=inRoom;$('Room').hidden=!inRoom;$('Table').hidden=!g;
    $('Create').hidden=$('Join').hidden=availability!=='ready';
    $('Retry').hidden=availability!=='unavailable';
    $('RoomName').textContent=solo?words.single:roomCode?words.code+' · '+roomCode:'';
    if(state?.players)$('RoomName').textContent=state.players[seat]+' · '+opponent();
    if(g)$('RoomName').textContent+=' · '+words.round+' '+state.round;
    const closed=!!state?.closed;
    $('Copy').hidden=closed||!roomCode||!!solo||!!state?.players;
    $('Closed').hidden=!closed;
    $('ResultStatus').classList.toggle('pt-closed-note',closed);
    $('Status').classList.toggle('pt-closed-note',!closed&&notice==='closed');
    for(const [exit,label] of [[$('Leave'),'ptClosed'],[$('ResultLeave'),'ptResultStatus']]){
      exit.classList.toggle('pt-closed-exit',closed);
      if(closed)exit.setAttribute('aria-describedby',label);
      else exit.removeAttribute('aria-describedby');
    }
    $('Leave').disabled=pending&&online;
    $('Leave').textContent=words[state?.closed||!state?'menu':'leave'];
    $('Status').textContent=closed?'':words[notice]||(!inRoom?words[availability]||'':!g&&state?words.waiting:'');
    const move=placement(g,seat);
    if(!pending||!online||!g||!visible())drop=null;
    clearEffects();clock();
    if(!g)renderResult(g,seat);
    if(!g)return;
    const myTurn=(!!solo||online)&&!pending&&!g.reason&&g.turn===seat;
    $('Opponent').textContent=opponent();
    $('OtherScore').textContent=g.scores[1-seat];$('MyScore').textContent=g.scores[seat];
    turnOrder(g,seat);
    hand($('OtherHand'),g.hands[1-seat],false,false);
    hand(handArea,g.hands[seat],true,myTurn);board(g,myTurn);
    // Hold the card over the slot until the server confirms this exact move.
    if(drop){
      drop.parked=true;
      boardArea.children[drop.slot].dataset.queued=cardText(drop.card);
      handArea.querySelector('[data-card="'+drop.card+'"]')?.classList.add('pt-picked');
    }
    $('Hint').textContent=g.reason?words[g.reason==='timeout'?'timeout':g.reason==='left'?'left':'']||'':myTurn?words.hint:'';
    $('Trade').hidden=!!g.reason;$('Trade').textContent=words.trade+' · '+g.trades[seat];
    $('Trade').disabled=!myTurn||chosen===null||g.trades[seat]===0||g.scores[seat]===0||g.fresh.includes(chosen);
    $('TradeAll').hidden=!myTurn||g.hands[seat].some(card=>model.playable(g.board,card));
    if(move)showMove(move);
    if(!resultTimer)renderResult(g,seat);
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
    },Math.max(450,botReady-Date.now()));
  }
  function act(action,origin){
    if(!state||pending||drag)return;
    const cmd={...action,round:state.round,revision:state.revision};
    drop=origin?{...cmd,origin}:null;
    if(solo){
      if(model.command(solo,0,cmd,0)&&action.type==='rematch')
        model.command(solo,1,cmd,0);
      soloState();return;
    }
    if(conn.send(cmd)){pending=true;render()}else drop=null;
  }
  $('Solo').onclick=()=>{
    reset();solo=model.lobby('human',0);solo.tokens[1]='computer';model.start(solo,0);soloState();
  };
  $('Create').onclick=()=>conn.connect('create');
  $('Retry').onclick=checkLobbies;
  $('Rules').onclick=()=>{cancelDrag();rulesDialog.showModal()};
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
    if(!roomCode||solo||state?.closed)return;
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
    cancelDrag();
    if(!solo&&state&&!state.closed&&online){
      leaving=true;act({type:'leave'});
    }else{
      // The relay was paused if we navigated away during solo play.
      const resume=solo&&visible();
      reset();
      if(resume)conn.resume();
      render();
    }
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
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){cancelDrag();lastFrame=null;endEffects()}
    else if(visible()&&state?.game)placement(state.game,state.seat);
    clock();
  });
  window.addEventListener('resize',()=>{cancelDrag();endEffects()});
  reduced.addEventListener('change',endEffects);
  window.addEventListener('pagehide',()=>{cancelDrag();conn.pause();clearTimeout(botTimer);clearTimeout(clockTimer)});
  window.addEventListener('pageshow',watch);
  window.addEventListener('online',checkLobbies);
  watch();
})();
