(() => {
  if(window.codexMemory)return;
  const base=document.querySelector('meta[name="portau-endpoint"]').content;
  const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const valid=/^[A-HJ-NP-Z2-9]{8}$/;
  const randomBytes=n=>crypto.getRandomValues(new Uint8Array(n));
  const code=()=>Array.from(randomBytes(8),n=>alphabet[n%32]).join('');
  const token=()=>Array.from(randomBytes(16),n=>n.toString(16).padStart(2,'0')).join('');
  window.portauConnection=function(update,key='codex-portau-seat-v1'){
    function saved(){
      try{const v=JSON.parse(sessionStorage.getItem(key));return valid.test(v?.code)&&/^[a-f0-9]{32}$/.test(v.token)?v:null}catch{return null}
    }
    function store(v){
      try{if(v)sessionStorage.setItem(key,JSON.stringify(v));else sessionStorage.removeItem(key)}catch{}
    }
    let seat=saved(),socket=null,timer,gen=0,delay=600,attempts=0,active=false;
    function stop(){
      gen++;clearTimeout(timer);
      if(socket){socket.onclose=null;socket.close();socket=null}
    }
    function clear(){stop();seat=null;store(null);active=false;attempts=0;delay=600}
    function retry(){
      if(!active||!seat)return;
      if(seat.op && ++attempts>=3){clear();update({reset:true,status:'failed'});return}
      update({status:'reconnect',online:false});
      clearTimeout(timer);timer=setTimeout(()=>open(seat.op||'resume'),delay);
      delay=Math.min(delay*2,8000);
    }
    // Only wait while the server owes us state. Resume the same seat on a
    // silent socket and never replay a command that may already have landed.
    function awaitState(){
      clearTimeout(timer);
      timer=setTimeout(()=>{stop();retry()},10000);
    }
    async function open(op){
      stop();active=true;
      const mine=gen;
      update({status:op==='resume'?'reconnect':'connecting',online:false});
      try{
        const url=base+'/rooms/'+seat.code+'/';
        const response=await fetch(url+op,{method:'POST',headers:{Authorization:'Bearer '+seat.token},
          cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000)});
        const data=await response.json();
        if(gen!==mine)return;
        if(!response.ok){
          if(op==='create' && data.error==='exists'){seat.code=code();store(seat);open(op);return}
          if(response.status>=500)throw Error();
          clear();update({reset:true,status:['missing','full','closed'].includes(data.error)?data.error:'missing'});return;
        }
        delete seat.op;store(seat);
        update({state:data.state,code:seat.code,now:data.now,status:'connecting',online:false});
        const ws=socket=new WebSocket(url.replace(/^http/,'ws')+'connect',['portau',seat.token]);
        awaitState();
        ws.onmessage=e=>{
          if(gen!==mine)return;
          let data;try{data=JSON.parse(e.data)}catch{return}
          if(!data.state)return;
          clearTimeout(timer);
          delay=600;attempts=0;update({state:data.state,now:data.now,code:seat.code,status:data.error||'',online:true});
        };
        ws.onerror=()=>{};
        ws.onclose=e=>{
          if(gen!==mine)return;
          if([4001,4004].includes(e.code)){clear();update({reset:true,status:e.code===4004?'missing':'closed'});return}
          retry();
        };
      }catch{if(gen===mine)retry()}
    }
    return {
      get saved(){return !!seat},
      async available(){
        try{
          const response=await fetch(base+'/health',{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(4500)});
          return response.ok && (await response.json()).service==='portau';
        }catch{return false}
      },
      connect(op,input){clear();seat={code:op==='create'?code():input,token:token(),op};store(seat);open(op)},
      reserved(value){
        if(seat||!valid.test(value?.code)||!/^[a-f0-9]{32}$/.test(value.token)||
           !['join','resume'].includes(value.op))return false;
        clear();seat={code:value.code,token:value.token,op:value.op};store(seat);open(value.op);
        return true;
      },
      resume(){if(seat&&!active)open(seat.op||'resume')},
      pause(){active=false;stop()},
      clear,
      send(cmd){
        if(socket?.readyState!==WebSocket.OPEN)return false;
        socket.send(JSON.stringify(cmd));awaitState();return true;
      }
    };
  };
})();
