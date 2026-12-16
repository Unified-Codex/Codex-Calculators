// A Monday UTC reset changes both the week seed and the meaning of the three input slots.
window.invigorationsModel=(()=>{
  const {frames,values,codex}=window.invigorationsData;
  const week=604800000,monday=Date.UTC(1970,0,5),anchor=Date.parse(codex.monday+'T00:00:00Z');
  const start=ms=>monday+Math.floor((ms-monday)/week)*week;
  const names=new Map(Object.entries(frames).map(([name,id])=>[id,name]));
  const valid=slots=>Array.isArray(slots)&&slots.length===3&&new Set(slots).size===3&&
    slots.every(n=>typeof n==='string'&&Object.hasOwn(frames,n));
  // browse.wf/platform-suffix maps platforms to the visible #NNN discriminator.
  // Its profile viewer also recognizes U+E000 plus the platform ID in exported names.
  const platforms={pc:'PC',ps:'PlayStation',xbox:'Xbox',switch:'Nintendo Switch',ios:'iOS',android:'Android'};
  const ids=Object.keys(platforms);
  const clean=value=>value.split('#')[0].trim().replace(/[\uE000-\uE005]$/,'').trim();
  function discriminator(name,platform){
    let crc=-1;
    const lower=name.replace(/[A-Z]/g,c=>c.toLowerCase());
    for(const byte of new TextEncoder().encode(lower+'595')){
      crc^=byte;
      for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
    }
    const offset=[753,639,247,37,60,161][ids.indexOf(platform)];
    return String(((~crc>>>0)+offset)%1000).padStart(3,'0');
  }
  function detect(value){
    const text=value.trim(),suffix=/#(\d{3})$/.exec(text);
    if(suffix)return ids.find(id=>discriminator(clean(text),id)===suffix[1]);
    return ids[text.charCodeAt(text.length-1)-0xE000];
  }
  function aliases(name,platform){
    if(!Object.hasOwn(platforms,platform))throw Error('Invalid platform');
    return {plain:name,tag:name+'#'+discriminator(name,platform),
      profile:name+String.fromCharCode(0xE000+ids.indexOf(platform))};
  }
  // The Oracle normally uses just the case-sensitive alias. Never assume that
  // a platform tag changes the draw. Test other formats only on explicit request.
  async function matchBuffs({name,platform,prior,buffs,signal,format:active,offers:shown}){
    const names=aliases(name,platform),formats=Object.keys(names);
    const checks=await Promise.all(formats.map(async format=>{
      const sample=format===active&&shown.every(([,a,b])=>a&&b)
        ?null:await lookup(names[format],prior,false,signal);
      const offers=sample?.offers??shown;
      const matches=buffs.length===3&&offers.every(([,a,b],i)=>a&&b&&a===buffs[i][0]&&b===buffs[i][1]);
      return matches?{format,sample}:null;
    }));
    const matches=checks.filter(Boolean);
    return matches.length===1?matches[0]:null;
  }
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
  async function predict({name,platform='pc',format='plain',mode,slots,now,signal,sample}){
    const names=aliases(name,platform);
    if(!Object.hasOwn(names,format))throw Error('Invalid name format');
    const seed=names[format];
    const useCodex=platform==='pc'&&format==='plain'&&name===codex.name&&mode==='auto';
    const verified=useCodex&&now===anchor;
    const previous=mode==='previous'?slots:useCodex&&now===anchor+week?suitNames(codex.confirmed):
      useCodex&&now===anchor+2*week?suitNames(codex.forecast):[];
    const prior=previous.map(n=>frames[n]);
    const identity={name,platform,format,prior,now};
    if(mode==='current'){
      const [current,next]=await Promise.allSettled([
        sample??lookup(seed,[],false,signal),lookup(seed,slots.map(n=>frames[n]),true,signal)
      ]);
      if(signal?.aborted||current.status==='rejected'&&next.status==='rejected')throw Error('Oracle unavailable');
      const buffs=current.value?.offers;
      return {...identity,offers:slots.map((frame,i)=>[frame,buffs?.[i][1]??null,buffs?.[i][2]??null]),
        next:next.value?.offers??null,source:'entered'};
    }
    let current,ids;
    try{
      if(verified)current=codex.confirmed;
      else ({offers:current,ids}=sample??await lookup(seed,prior,false,signal));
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
      next=(await lookup(seed,historyIds,true,signal)).offers;
    }catch{
      if(verified)next=codex.forecast;
    }
    return {...identity,offers,next,source:verified?'verified':previous.length?'forecast':'estimate'};
  }
  return {start,week,anchor,clean,valid,history,parse,predict,suitNames,platforms,aliases,detect,matchBuffs};
})();
