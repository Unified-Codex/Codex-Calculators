// Runs only on the dedicated Pages document. The account shell passes a
// private game channel to the calculator, never its own settings channel.
(()=>{
  if(parent===window)return;
  function connect(event){
    if(event.source!==parent||![location.origin,'https://codex-accounts.unified-codex.workers.dev'].includes(event.origin)||
       event.ports.length!==1||!/^[0-9a-f-]{36}$/.test(event.data?.game))return;
    window.removeEventListener('message',connect);
    const [port]=event.ports;
    const conn=window.portauConnection(change=>port.postMessage({change,saved:conn.saved}),
      'codex-portau-tab-'+event.data.game);
    port.onmessage=async({data})=>{
      switch(data?.op){
        case 'available': port.postMessage({available:await conn.available()});break;
        case 'resume': conn.resume();break;
        case 'pause': conn.pause();break;
        case 'clear': conn.clear();break;
        case 'create': conn.connect('create');break;
        case 'join': if(/^[A-HJ-NP-Z2-9]{8}$/.test(data.code))conn.connect('join',data.code);break;
        case 'send': {
          const {type,card,slot,revision,round}=data.cmd||{};
          if(!['play','trade','tradeAll','rematch','leave'].includes(type)||
             !Number.isInteger(revision)||!Number.isInteger(round)||
             (card!=null&&!Number.isInteger(card))||(slot!=null&&!Number.isInteger(slot)))return;
          conn.send({type,card,slot,revision,round});break;
        }
      }
    };
    window.addEventListener('pagehide',()=>{conn.pause();port.close()},{once:true});
    port.postMessage({ready:true});
  }
  window.addEventListener('message',connect);
})();
