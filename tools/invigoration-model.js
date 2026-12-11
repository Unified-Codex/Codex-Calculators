// A Monday UTC reset changes both the week seed and the meaning of the three input slots.
window.invigorationsModel=(()=>{
  const {frames,values,codex}=window.invigorationsData;
  const week=604800000,monday=Date.UTC(1970,0,5),anchor=Date.parse(codex.monday+'T00:00:00Z');
  const start=ms=>monday+Math.floor((ms-monday)/week)*week;
  const names=new Map(Object.entries(frames).map(([name,id])=>[id,name]));
  const valid=slots=>Array.isArray(slots)&&slots.length===3&&new Set(slots).size===3&&
    slots.every(n=>typeof n==='string'&&Object.hasOwn(frames,n));
  const clean=value=>value.split('#')[0].trim();
  const suitNames=offers=>offers.map(row=>row[0]);
  function parse(data){
    const upgrade=(path,type)=>{
      const prefix='/Lotus/Upgrades/Invigorations/'+type+'/'+type+'Invigoration';
      const id=typeof path==='string'&&path.startsWith(prefix)&&path.slice(prefix.length);
      if(!id||!/^\w+$/.test(id))throw Error('Invalid upgrade');
      return Object.hasOwn(values,id)?id:null;
    };
    const {suits,offensiveUpgrades:off,defensiveUpgrades:utility}=data;
    if(![suits,off,utility].every(list=>Array.isArray(list)&&list.length===3)||
       new Set(suits).size!==3||!suits.every(id=>typeof id==='string'&&/^\/Lotus\/Powersuits\/\w+\/\w+$/.test(id)))throw Error('Invalid offers');
    return suits.map((id,i)=>[names.get(id)??null,upgrade(off[i],'Offensive'),upgrade(utility[i],'Utility')]);
  }
  async function lookup(name,slots,next,signal){
    const query=encodeURIComponent(JSON.stringify({n:name,s:slots,p:next}));
    const task=new AbortController(),stop=()=>task.abort();
    if(signal?.aborted)stop();
    signal?.addEventListener('abort',stop,{once:true});
    const timer=setTimeout(stop,12000);
    try{
    const response=await fetch('https://oracle.browse.wf/invigorations?'+query,
      {credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:task.signal});
    if(!response.ok)throw Error('Oracle unavailable');
    const data=await response.json();
    return {offers:parse(data),ids:data.suits};
    }finally{clearTimeout(timer);signal?.removeEventListener('abort',stop)}
  }
  // Carry history forward only one reset. An older forecast is never a confirmed visit.
  function history(saved,now){
    if(!saved||typeof saved.name!=='string'||!valid(saved.slots))return null;
    if(saved.week===now&&['previous','current'].includes(saved.mode))return saved;
    if(saved.week===now-week&&saved.mode==='current')return {...saved,mode:'previous'};
    return null;
  }
  async function predict({name,mode,slots,now,signal}){
    const useCodex=name===codex.name&&mode==='auto';
    const verified=useCodex&&now===anchor;
    const previous=mode==='previous'?slots:useCodex&&now===anchor+week?suitNames(codex.confirmed):
      useCodex&&now===anchor+2*week?suitNames(codex.forecast):[];
    if(mode==='current'){
      const [current,next]=await Promise.allSettled([
        lookup(name,[],false,signal),lookup(name,slots.map(n=>frames[n]),true,signal)
      ]);
      if(signal?.aborted||current.status==='rejected'&&next.status==='rejected')throw Error('Oracle unavailable');
      const buffs=current.value?.offers;
      return {name,now,offers:slots.map((frame,i)=>[frame,buffs?.[i][1]??null,buffs?.[i][2]??null]),
        next:next.value?.offers??null,source:'entered'};
    }
    let current,ids;
    try{
      if(verified)current=codex.confirmed;
      else ({offers:current,ids}=await lookup(name,previous.map(n=>frames[n]),false,signal));
    }catch(error){
      if(!useCodex||now!==anchor+week||signal?.aborted)throw error;
      current=codex.forecast;
    }
    // The three buff pairs belong to slots. A frame correction replaces only the names.
    const offers=current;
    let next=null;
    try{
      // Preserve new suit IDs in the forecast even before the name catalog catches up.
      const historyIds=!ids?suitNames(offers).map(n=>frames[n]):ids;
      next=(await lookup(name,historyIds,true,signal)).offers;
    }catch{
      if(verified)next=codex.forecast;
    }
    return {name,now,offers,next,source:verified?'verified':previous.length?'forecast':'estimate'};
  }
  return {start,week,anchor,clean,valid,history,parse,predict,suitNames};
})();
