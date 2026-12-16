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
  function crc32(text){
    let crc=-1;
    for(const byte of new TextEncoder().encode(text)){
      crc^=byte;
      for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
    }
    return ~crc>>>0;
  }
  function discriminator(name,platform){
    const lower=name.replace(/[A-Z]/g,c=>c.toLowerCase());
    const offset=[753,639,247,37,60,161][ids.indexOf(platform)];
    return String((crc32(lower+'595')+offset)%1000).padStart(3,'0');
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
  const offense=['PowerStrength','PowerRange','PowerDuration','MeleeDamage','PrimaryDamage',
    'SecondaryDamage','PrimaryCritChance','SecondaryCritChance','MeleeCritChance'];
  const utility=['PowerEfficiency','MovementSpeed','ParkourSpeed','Health','Energy',
    'StatusResistance','ReloadSpeed','HealthRegen','Armor','Jumps','EnergyRegen'];
  const excludesEnergy=slots=>slots.includes('Hildryn')||slots.includes('Lavos');
  // A current-frame correction may change the utility pool for the entire trio.
  // Reproduce only the buff draws, never the export-dependent frame selection.
  // Reference: github.com/calamity-inc/wf.browse.oracle/blob/afb0f4b/invigorations.pluto
  function correctedUtilities(seed,now,raw,restricted){
    if(!valid(suitNames(raw))||!Number.isSafeInteger(now)||start(now)!==now)return null;
    let state=BigInt((now-Date.UTC(2014,1,10))/week);
    function draw(){
      state=BigInt.asUintN(64,state*0x5851f42d4c957f2dn+0x14057b7ef767814fn);
      return Number(state>>32n);
    }
    const salt=1+(draw()&0x3fffffff)%1000000;
    state=BigInt(Math.fround(Math.fround(crc32(seed))+salt));
    // Three suits, then three offensive and three utility draws without replacement.
    for(let i=0;i<3;i++)draw();
    const rolls=Array.from({length:6},()=>((draw()>>>6)&0xffffff)/0x1000000);
    const pick=(pool,offset)=>rolls.slice(offset,offset+3).map(r=>pool.splice(Math.floor(r*pool.length),1)[0]);
    const utilities=limited=>pick(utility.filter(k=>!limited||k!=='Energy'&&k!=='EnergyRegen'),3);
    const atk=pick([...offense],0),def=utilities(excludesEnergy(suitNames(raw)));
    // Fail closed if the service has changed its seed, pool or week.
    return raw.every(([,a,b],i)=>a===atk[i]&&b===def[i])?utilities(restricted):null;
  }
  function enteredOffers(seed,now,slots,raw){
    const restricted=excludesEnergy(slots);
    let buffs=raw?.map(row=>row[2]);
    if(raw&&restricted!==excludesEnergy(suitNames(raw)))buffs=correctedUtilities(seed,now,raw,restricted);
    return slots.map((frame,i)=>[frame,raw?.[i][1]??null,buffs?.[i]??null]);
  }
  // The Oracle normally uses just the case-sensitive alias. Never assume that
  // a platform tag changes the draw. Test other formats only on explicit request.
  async function matchBuffs({name,platform,prior,buffs,signal,format:active,offers:shown,source,now}){
    const names=aliases(name,platform),formats=Object.keys(names);
    const checks=await Promise.all(formats.map(async format=>{
      const sample=format===active&&shown.every(([,a,b])=>a&&b)
        ?null:await lookup(names[format],prior,false,signal);
      const offers=sample&&source==='entered'
        ?enteredOffers(names[format],now,suitNames(shown),sample.offers):sample?.offers??shown;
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
  class FrameHistoryError extends Error {}
  const issue=error=>error instanceof FrameHistoryError?'rejected':'error';
  async function lookup(name,slots,next,signal){
    const query=encodeURIComponent(JSON.stringify({n:name,s:slots,p:next}));
    const task=new AbortController(),stop=()=>task.abort();
    if(signal?.aborted)stop();
    signal?.addEventListener('abort',stop,{once:true});
    const timer=setTimeout(stop,12000);
    try{
      const response=await fetch('https://oracle.browse.wf/invigorations?'+query,
        {credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:task.signal});
      const body=await response.text();
      if(slots.length&&body.trim()==='bad request')throw new FrameHistoryError('Frame history rejected');
      if(!response.ok)throw Error('Oracle unavailable');
      const data=JSON.parse(body);
      return {offers:parse(data),ids:data.suits};
    }finally{clearTimeout(timer);signal?.removeEventListener('abort',stop)}
  }
  // Exclude the last visit, even if the player skipped one or more resets.
  function history(saved,now){
    if(typeof saved?.name!=='string'||!valid(saved.slots)||!['previous','current'].includes(saved.mode)||
      !Number.isSafeInteger(saved.week)||saved.week>now||start(saved.week)!==saved.week)return null;
    return saved.week===now?saved:{...saved,mode:'previous'};
  }
  async function predict({name,platform='pc',format='plain',mode,slots,now,signal,sample,publicView=false}){
    const names=aliases(name,platform);
    if(!Object.hasOwn(names,format))throw Error('Invalid name format');
    const seed=names[format];
    const useCodex=publicView&&platform==='pc'&&format==='plain'&&name===codex.name&&mode==='auto';
    const verified=useCodex&&now===anchor;
    const previous=mode==='previous'?slots:useCodex&&now===anchor+week?suitNames(codex.confirmed):[];
    const prior=previous.map(n=>frames[n]);
    const identity={name,platform,format,prior,now};
    if(mode==='current'){
      const [current,next]=await Promise.allSettled([
        sample??lookup(seed,[],false,signal),lookup(seed,slots.map(n=>frames[n]),true,signal)
      ]);
      if(signal?.aborted)throw Error('Oracle unavailable');
      if(current.status==='rejected'&&next.status==='rejected')throw next.reason;
      return {...identity,offers:enteredOffers(seed,now,slots,current.value?.offers),
        next:next.value?.offers??null,nextError:next.reason&&issue(next.reason),source:'entered'};
    }
    const {offers,ids}=verified?{offers:codex.confirmed}:sample??await lookup(seed,prior,false,signal);
    let next=null,nextError;
    try{
      // Preserve new suit IDs in the forecast even before the name catalog catches up.
      const historyIds=!ids?suitNames(offers).map(n=>frames[n]):ids;
      next=(await lookup(seed,historyIds,true,signal)).offers;
    }catch(error){nextError=issue(error)}
    return {...identity,offers,next,nextError,source:verified?'verified':previous.length?'forecast':'estimate'};
  }
  return {start,week,anchor,clean,valid,history,parse,predict,issue,suitNames,platforms,aliases,detect,matchBuffs,offense,utility};
})();
