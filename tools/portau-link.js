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
    // The event channel is separate from the room socket. Only the relay
    // receives the one-use ticket. Re-read the list after every handshake
    // so an event between ticket creation and subscription cannot be missed.
    let watching=false,epoch=0,feed,grant,timer,failures=0;
    const signal=state=>port.postMessage({socialUpdate:state});
    function disconnect(){
      epoch++;clearTimeout(timer);grant?.close();grant=null;
      if(feed){feed.onclose=null;feed.close();feed=null}
    }
    function eligible(){
      return account&&watching&&active&&!conn.saved&&!document.hidden&&navigator.onLine!==false;
    }
    function retry(){
      disconnect();
      if(!eligible())return;
      if(!failures)signal('offline');
      // No periodic account reads. Only retry an interrupted connection.
      if(failures<6)timer=setTimeout(listen,Math.min(30000,700*2**failures++)+Math.random()*400);
    }
    function listen(){
      disconnect();
      if(!eligible())return;
      const serial=epoch,request=new MessageChannel();
      grant=request.port1;
      timer=setTimeout(retry,16000);
      grant.onmessage=({data})=>{
        if(serial!==epoch)return;
        clearTimeout(timer);grant.close();grant=null;
        if(!eligible())return;
        if(data?.problem){retry();return}
        if(!data?.ticket){signal('empty');return}
        try{
          const base=document.querySelector('meta[name="portau-endpoint"]').content;
          const ws=feed=new WebSocket(base.replace(/^http/,'ws')+'/events',['portau-events',data.ticket]);
          timer=setTimeout(retry,10000);
          ws.onmessage=event=>{
            if(serial!==epoch||!eligible())return;
            if(event.data==='ready'){
              clearTimeout(timer);failures=0;signal('ready');
            }else if(event.data==='changed')signal('changed');
          };
          ws.onerror=()=>{};
          ws.onclose=event=>{
            if(serial!==epoch)return;
            if(event.code===4003){disconnect();signal('empty')}
            else retry();
          };
        }catch{retry()}
      };
      account.postMessage({action:'watch'},[request.port2]);
    }
    function restart(){
      failures=0;listen();
    }
    document.addEventListener('visibilitychange',restart);
    window.addEventListener('offline',disconnect);
    window.addEventListener('online',restart);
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
          if(started){generation++;disconnect()}
          else if(!problem&&action==='claim')restart();
          else if(action==='list'&&profile&&!feed&&!grant&&failures>=6)restart();
          reply.postMessage({profile,started,problem:seat&&!started?'unavailable':problem});
        }else reply.postMessage({problem:'unavailable'});
        reply.close();
      };
      account.postMessage({action,name},[request.port2]);
    }
    port.onmessage=async({data,ports})=>{
      if(['create','join','pause','clear'].includes(data?.op)){generation++;disconnect()}
      switch(data?.op){
        case 'listen': watching=data.enabled===true;restart();break;
        case 'social': social(data,ports[0]);break;
        case 'available': port.postMessage({available:await conn.available()});break;
        case 'resume': active=true;conn.resume();if(watching&&!feed&&!grant)restart();break;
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
    window.addEventListener('pagehide',event=>{
      active=false;disconnect();conn.pause();
      if(!event.persisted){port.close();account?.close()}
    });
    port.postMessage({ready:true});
  }
  window.addEventListener('message',connect);
})();
