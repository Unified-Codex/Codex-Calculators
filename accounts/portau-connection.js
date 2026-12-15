// The UI, solo game and router stay in the calculator. Only multiplayer
// goes through a dedicated channel to the existing Pages game client.
window.portauConnection=function(update){
  let port,ready=false,saved=false,online=false,receiving=false,probe;
  let listener;
  function send(op,fields){port?.postMessage({op,...fields})}
  function attach(){
    port=window.codexPortauLink();
    if(listener)send('listen',{enabled:true});
    port.onmessage=({data})=>{
      if(data.ready)ready=true;
      if(data.socialUpdate)listener?.(data.socialUpdate);
      if(typeof data.available==='boolean')probe?.(data.available);
      // A delayed reconnect must never replace a solo game or a closed lobby.
      if(receiving&&data.change){
        saved=data.saved;
        online=!!data.change.online;
        update(data.change);
      }
    };
  }
  return {
    get saved(){return saved},
    listen(callback){
      listener=callback;
      send('listen',{enabled:!!callback});
    },
    social:window.codexPortauFriends?function(action,name){
      if(saved||!port)return Promise.resolve({problem:'unavailable'});
      if(action==='invite'||action==='join')receiving=true;
      return new Promise(resolve=>{
        const channel=new MessageChannel();
        function finish(value){clearTimeout(timer);channel.port1.close();resolve(value)}
        const timer=setTimeout(()=>finish({problem:'unavailable'}),16500);
        channel.port1.onmessage=({data})=>finish(data);
        port.postMessage({op:'social',action,name},[channel.port2]);
      });
    }:undefined,
    available(){
      if(!port){attach();receiving=true;send('resume')}
      return new Promise(resolve=>{
        // Slow or blocked third-party frames must never block single player.
        const timer=setTimeout(()=>{
          if(!ready){port.close();port=null}
          probe(false);
        },9000);
        probe=value=>{clearTimeout(timer);probe=null;resolve(value)};
        send('available');
      });
    },
    connect(op,code){receiving=true;saved=true;send(op,{code})},
    resume(){receiving=true;if(!port)attach();send('resume')},
    pause(){receiving=false;online=false;send('pause')},
    clear(){receiving=false;online=false;saved=false;send('clear')},
    send(cmd){if(!online)return false;send('send',{cmd});return true}
  };
};
