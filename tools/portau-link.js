// Runs only on the dedicated Pages document. The account shell passes a
// private game channel to the calculator, never its own settings channel.
(()=>{
  if(parent===window)return;
  function connect(event){
    if(event.source!==parent||![location.origin,'https://codex-accounts.unified-codex.workers.dev'].includes(event.origin)||
       ![1,2].includes(event.ports.length)||!/^[0-9a-f-]{36}$/.test(event.data?.game))return;
    window.removeEventListener('message',connect);
    const [port,account]=event.ports;
    let generation=0,active=false;
    const conn=window.portauConnection(change=>port.postMessage({change,saved:conn.saved}),
      'codex-portau-tab-'+event.data.game);
    function social({action,name},reply){
      if(!reply)return;
      const serial=generation;
      const valid=()=>active&&!conn.saved&&serial===generation;
      if(!account||!valid()){reply.postMessage({problem:'unavailable'});reply.close();return}
      const request=new MessageChannel();
      const timeout=setTimeout(()=>{request.port1.close();reply.close()},16000);
      request.port1.onmessage=({data})=>{
        clearTimeout(timeout);request.port1.close();
        if(valid()){
          // Reserved tokens stay in the relay. Project only display data back.
          const {profile,problem,seat}=data;
          const started=!!seat&&['invite','join'].includes(action)&&conn.reserved(seat);
          if(started)generation++;
          reply.postMessage({profile,started,problem:seat&&!started?'unavailable':problem});
        }else reply.postMessage({problem:'unavailable'});
        reply.close();
      };
      account.postMessage({action,name},[request.port2]);
    }
    port.onmessage=async({data,ports})=>{
      if(['create','join','pause','clear'].includes(data?.op))generation++;
      switch(data?.op){
        case 'social': social(data,ports[0]);break;
        case 'available': port.postMessage({available:await conn.available()});break;
        case 'resume': active=true;conn.resume();break;
        case 'pause': active=false;conn.pause();break;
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
    window.addEventListener('pagehide',()=>{active=false;conn.pause();port.close();account?.close()},{once:true});
    port.postMessage({ready:true});
  }
  window.addEventListener('message',connect);
})();
