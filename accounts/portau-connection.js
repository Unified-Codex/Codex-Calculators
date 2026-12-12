// The UI, solo game and router stay in the calculator. Only multiplayer
// goes through a dedicated channel to the existing Pages game client.
window.portauConnection=function(update){
  let port,ready=false,saved=false,online=false,probe;
  function send(op,fields){port?.postMessage({op,...fields})}
  function attach(){
    port=window.codexPortauLink();
    port.onmessage=({data})=>{
      if(data.ready)ready=true;
      if(typeof data.saved==='boolean')saved=data.saved;
      if(typeof data.available==='boolean')probe?.(data.available);
      if(data.change){
        online=!!data.change.online;
        update(data.change);
      }
    };
  }
  return {
    get saved(){return saved},
    available(){
      if(!port){attach();send('resume')}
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
    connect(op,code){saved=true;send(op,{code})},
    resume(){if(!port)attach();send('resume')},
    pause(){online=false;send('pause')},
    clear(){online=false;saved=false;send('clear')},
    send(cmd){if(!online)return false;send('send',{cmd});return true}
  };
};
